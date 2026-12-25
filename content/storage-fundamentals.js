window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Storage fundamentals: disks inside (HDD/SSD/NVMe), filesystems compared,
   every RAID level, and S3 in depth.
   ========================================================================= */
(function () {
const t = (en, he) => ({ en, he });

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "disks-hdd-ssd-nvme",
  track: "foundations",
  order: 33,
  icon: "💽",
  level: 2,
  minutes: 16,
  title: t("Disks Inside: HDD vs SSD vs NVMe", "דיסקים מבפנים: HDD מול SSD מול NVMe"),
  tldr: t(
    "An HDD is limited by physics (seek + rotation ≈ 8-12 ms per random IO → ~100-200 IOPS), an SSD by its flash translation layer and NAND wear, and the interface decides the ceiling: SATA has 1 queue of 32 commands, NVMe up to 64K queues of 64K commands over PCIe. Measure with fio, watch health with SMART, and know that a cloud disk is a network service with a price tag on every IOPS.",
    "HDD מוגבל בפיזיקה (seek + סיבוב ≈ 8-12 ms לכל IO אקראי ← בערך 100-200 IOPS), SSD מוגבל ב-FTL ובשחיקה של ה-NAND, והממשק קובע את התקרה: ל-SATA יש queue אחד של 32 פקודות, ל-NVMe עד 64K queues של 64K פקודות על PCIe. מודדים עם fio, עוקבים אחרי בריאות עם SMART, וזוכרים שדיסק בענן הוא שירות רשת עם תג מחיר על כל IOPS."
  ),
  intro: t(
    `<p>A team moves its database from an old server to a cloud VM. The new disk is an SSD, so everyone expects it to be faster. In the first busy hour, every write takes about 40 ms, slower than before. The disk is healthy, and the machine is not busy. A colleague says "but it's NVMe, I can see it in the device name", which is true and explains nothing.</p>
<p>To solve this you need to know what a disk really does when you ask it for 4 KB, and what sits between it and you. We will open an HDD and an SSD, look at the cable and protocol that connect them, learn to read their health, and finish with cloud disks and a proper measurement. By the end you will be able to calculate how fast a disk should be, measure how fast it is, and explain the gap.</p>`,
    `<p>צוות מעביר את הדאטאבייס שלו משרת ישן ל-VM בענן. הדיסק החדש הוא SSD, אז כולם מצפים שיהיה מהיר יותר. בשעה העמוסה הראשונה כל כתיבה לוקחת בערך 40 ms, לאט יותר מקודם. הדיסק תקין, והמכונה לא עמוסה. מישהו בצוות אומר "אבל זה NVMe, רואים את זה בשם של ה-device", וזה נכון ולא מסביר כלום.</p>
<p>כדי לפתור את זה צריך לדעת מה דיסק באמת עושה כשמבקשים ממנו 4 KB, ומה נמצא בינו לבינך. נפתח HDD ו-SSD, נסתכל על הכבל והפרוטוקול שמחברים אותם, נלמד לקרוא את הבריאות שלהם, ונסיים בדיסקים בענן ובמדידה כמו שצריך. בסוף תוכל לחשב כמה מהיר דיסק אמור להיות, למדוד כמה הוא מהיר בפועל, ולהסביר את הפער.</p>`
  ),
  analogy: t(
    "An HDD is a librarian on roller skates: every random request means skating to the right shelf (seek) and waiting for the carousel to spin the book in front of him (rotation) — he's quick at reading a whole shelf in order, painfully slow at fetching scattered books. An SSD is a wall of mailboxes with no skating at all, but each mailbox can only be erased in big blocks and wears out after a few thousand rewrites, so a clever clerk (the FTL) keeps shuffling letters around. NVMe is giving that clerk 64,000 service windows instead of the single window SATA had.",
    "HDD הוא ספרן על רולרבליידס: כל בקשה אקראית אומרת להחליק למדף הנכון (seek) ולחכות שהקרוסלה תסובב את הספר מולו (rotation) — הוא מהיר בקריאת מדף שלם לפי הסדר, ואיטי להחריד בהבאת ספרים מפוזרים. SSD הוא קיר של תאי דואר בלי שום החלקה, אבל כל תא אפשר למחוק רק בבלוקים גדולים והוא נשחק אחרי כמה אלפי כתיבות, אז פקיד חכם (ה-FTL) כל הזמן מזיז מכתבים ממקום למקום. NVMe זה לתת לפקיד הזה 64,000 אשנבים במקום האשנב האחד שהיה ב-SATA."
  ),
  sections: [
    {
      h: t("Inside an HDD: why a spinning disk stops at ~150 IOPS", "בתוך HDD: למה דיסק מסתובב נעצר ב-~150 IOPS"),
      body: t(
`<p>Disk speed is usually given in two numbers: MB/s, and <strong>IOPS</strong>, the number of separate read or write requests per second. For databases, which jump between many small pieces, IOPS matters more. The lesson on <a href="#/lesson/storage-io">storage I/O</a> gave the headline numbers. Here is <em>why</em> they are what they are.</p>
<p>An HDD is a stack of magnetic platters that spin at a fixed speed. One arm moves all the read/write heads together, like a record player with many needles. A random read therefore costs three things:</p>
<ul>
<li><strong>Seek time</strong>: moving the arm to the right track (circle), ~4 ms on enterprise disks to ~9 ms on desktop ones, on average.</li>
<li><strong>Rotational latency</strong>: waiting for the right spot to pass under the head, on average half a revolution.</li>
<li><strong>Transfer time</strong>: reading 4-64 KB at ~200 MB/s takes 0.02-0.3 ms, almost free.</li>
</ul>
<p>So almost all the time goes to mechanical movement. Take a 7,200 rpm disk. It makes 7,200 / 60 = 120 revolutions per second, so one takes 1 / 120 = 8.33 ms, and half of that is <strong>4.17 ms</strong>. Add a 4 ms seek and you get 8.2 ms per request, or 1 / 0.0082 ≈ <strong>122 IOPS</strong>. The table repeats this for the common speeds. QD1 means a queue depth of 1: one request at a time.</p>
<table>
<tr><th>Spindle speed</th><th>One revolution</th><th>Avg rotational latency (½ rev)</th><th>Typical avg seek</th><th>Random IOPS at QD1 ≈ 1 / (seek + rot)</th></tr>
<tr><td>5,400 rpm</td><td>11.1 ms</td><td>5.6 ms</td><td>~10 ms</td><td>~65</td></tr>
<tr><td>7,200 rpm</td><td>8.3 ms</td><td><strong>4.2 ms</strong></td><td>~4-8.5 ms</td><td>~80-120</td></tr>
<tr><td>10,000 rpm</td><td>6.0 ms</td><td>3.0 ms</td><td>~4 ms</td><td>~140</td></tr>
<tr><td>15,000 rpm</td><td>4.0 ms</td><td>2.0 ms</td><td>~3.5 ms</td><td>~180</td></tr>
</table>
<p>If many requests are waiting, the drive can sort them to shorten the arm's path (this is called NCQ, or elevator scheduling), and reach ~150-200 IOPS. That is the physical ceiling, and no firmware update moves it.</p>
<p>Reading in order is a different story. There are no seeks, and the head reads the track as it passes, so a modern 20 TB drive streams ~250-280 MB/s on its outer tracks, and about half that on the shorter inner ones. This is why HDDs still hold backups, archives, video and the back end of object storage. They are also much cheaper: very roughly $15/TB against $50-80/TB for an enterprise SSD, though prices move a lot, so check before you plan.</p>
<blockquote>💡 Real world: 15K rpm SAS drives are basically extinct, because a cheap SATA SSD does more than 100× their random IOPS. Today's HDD market is almost entirely high-capacity 7,200 rpm "nearline" drives (20-30 TB) in NAS boxes and in the back end of S3, Azure Blob and GCS.</blockquote>
<p>One detail to check before buying. In <strong>SMR</strong> (shingled) drives the tracks overlap like roof shingles, which adds ~20% capacity, but rewriting one track means rewriting its whole band. That is fine for archives and terrible for random writes: an SMR drive in a ZFS or RAID array can take days to rebuild. Ordinary drives are called CMR. The datasheet says which one you have, even when the box says "NAS".</p>
<p>The obvious way past the mechanical limit is to remove the mechanics.</p>`,
`<p>מהירות של דיסק נמדדת בדרך כלל בשני מספרים: MB/s, וגם <strong>IOPS</strong>, מספר בקשות הקריאה או הכתיבה הנפרדות בשנייה. למסדי נתונים, שקופצים בין הרבה חתיכות קטנות, ה-IOPS חשוב יותר. בשיעור על <a href="#/lesson/storage-io">storage I/O</a> ראינו את המספרים הכלליים. כאן נבין <em>למה</em> הם כאלה.</p>
<p>HDD הוא ערימה של פלטות מגנטיות שמסתובבות במהירות קבועה. זרוע אחת מזיזה את כל ראשי הקריאה והכתיבה יחד, כמו פטיפון עם הרבה מחטים. לכן קריאה אקראית עולה שלושה דברים:</p>
<ul>
<li><strong>Seek time</strong>: הזזת הזרוע ל-track (המעגל) הנכון, בממוצע ~4 ms בדיסקי enterprise ועד ~9 ms בדיסקים ביתיים.</li>
<li><strong>Rotational latency</strong>: המתנה עד שהמקום הנכון עובר מתחת לראש, בממוצע חצי סיבוב.</li>
<li><strong>Transfer time</strong>: קריאה של 4 עד 64 KB בקצב של ~200 MB/s לוקחת בין 0.02 ל-0.3 ms, כמעט בחינם.</li>
</ul>
<p>כלומר כמעט כל הזמן הולך על תנועה מכנית. קח דיסק של 7,200 rpm. הוא עושה 7,200 / 60 = 120 סיבובים בשנייה, ולכן סיבוב אחד לוקח 1 / 120 = 8.33 ms, וחצי ממנו הוא <strong>4.17 ms</strong>. מוסיפים seek של 4 ms ומקבלים 8.2 ms לכל בקשה, כלומר 1 / 0.0082 ≈ <strong>122 IOPS</strong>. הטבלה חוזרת על החישוב למהירויות הנפוצות. QD1 אומר queue depth של 1: בקשה אחת בכל פעם.</p>
<table>
<tr><th>מהירות סיבוב</th><th>סיבוב אחד</th><th>Rotational latency ממוצע (חצי סיבוב)</th><th>Seek ממוצע טיפוסי</th><th>IOPS אקראי ב-QD1 ≈ 1 / (seek + rot)</th></tr>
<tr><td>5,400 rpm</td><td>11.1 ms</td><td>5.6 ms</td><td>~10 ms</td><td>~65</td></tr>
<tr><td>7,200 rpm</td><td>8.3 ms</td><td><strong>4.2 ms</strong></td><td>~4-8.5 ms</td><td>~80-120</td></tr>
<tr><td>10,000 rpm</td><td>6.0 ms</td><td>3.0 ms</td><td>~4 ms</td><td>~140</td></tr>
<tr><td>15,000 rpm</td><td>4.0 ms</td><td>2.0 ms</td><td>~3.5 ms</td><td>~180</td></tr>
</table>
<p>אם הרבה בקשות מחכות, הדיסק יכול לסדר אותן כך שהזרוע תעבור דרך קצרה יותר (זה נקרא NCQ, או elevator scheduling), ולהגיע ל-150 עד 200 IOPS. זו התקרה הפיזיקלית, ושום עדכון firmware לא מזיז אותה.</p>
<p>קריאה לפי הסדר היא סיפור אחר. אין seek, והראש קורא את ה-track בזמן שהוא חולף, ולכן דיסק מודרני של 20 TB מזרים ~250-280 MB/s במעגלים החיצוניים, ובערך חצי מזה בפנימיים, שהם קצרים יותר. בגלל זה HDD עדיין מחזיק גיבויים, ארכיונים, וידאו ואת הבסיס של object storage. הוא גם זול בהרבה: בהערכה גסה מאוד $15 ל-TB לעומת $50-80 ל-TB ב-SSD של enterprise. המחירים משתנים הרבה, אז בדוק לפני שאתה מתכנן.</p>
<blockquote>💡 מהשטח: דיסקי SAS של 15K rpm כמעט נכחדו, כי SSD זול של SATA עושה יותר מפי 100 IOPS אקראיים. שוק ה-HDD היום הוא כמעט כולו דיסקי "nearline" גדולים של 7,200 rpm (בנפח 20 עד 30 TB), בקופסאות NAS ומאחורי הקלעים של S3, של Azure Blob ושל GCS.</blockquote>
<p>פרט אחד לבדוק לפני שקונים. בדיסקי <strong>SMR</strong> (shingled) ה-tracks חופפים זה על זה כמו רעפים. זה מוסיף ~20% נפח, אבל כדי לכתוב מחדש track אחד צריך לכתוב מחדש את כל הרצועה שלו. לארכיון זה בסדר, ולכתיבות אקראיות זה נורא: דיסק SMR במערך ZFS או RAID יכול לעשות rebuild במשך ימים. דיסקים רגילים נקראים CMR. ה-datasheet אומר איזה סוג יש לך, גם כשעל הקופסה כתוב "NAS".</p>
<p>הדרך המתבקשת לעבור את המגבלה המכנית היא לוותר על המכניקה.</p>`
      )
    },
    {
      h: t("Inside an SSD: nothing moves, but nothing can be overwritten", "בתוך SSD: שום דבר לא זז, אבל אי אפשר לדרוס"),
      body: t(
`<p>An SSD stores data as electric charge in <strong>NAND flash</strong> cells. To save money, manufacturers put more than one bit in a cell, which means the controller must tell apart more voltage levels. More bits make the drive cheaper and denser, but slower and quicker to wear out. The column to watch is P/E cycles, how many times a cell can be written and erased:</p>
<table>
<tr><th>Type</th><th>Bits/cell</th><th>Voltage levels</th><th>Typical P/E cycles</th><th>Where you meet it</th></tr>
<tr><td>SLC</td><td>1</td><td>2</td><td>~50,000-100,000</td><td>Industrial, and the "SLC cache" region inside TLC/QLC drives</td></tr>
<tr><td>MLC</td><td>2</td><td>4</td><td>~3,000-10,000</td><td>Older enterprise drives</td></tr>
<tr><td>TLC</td><td>3</td><td>8</td><td>~1,000-3,000</td><td>Almost every laptop, server and cloud SSD today</td></tr>
<tr><td>QLC</td><td>4</td><td>16</td><td>~300-1,000</td><td>Cheap high-capacity (30-122 TB) read-mostly drives</td></tr>
</table>
<p>Two physical rules shape everything else. You <strong>read and write in pages</strong> (~16 KB), but you can only <strong>erase whole blocks</strong> (hundreds of pages, several MB). And a page must be erased before it can be written again. So an SSD can never simply overwrite a piece of data.</p>
<p>A layer in the drive's controller hides this from you: the <strong>Flash Translation Layer (FTL)</strong>. It keeps a map from the address the operating system sees to the physical page. Every update goes to a fresh page, and the old page is marked stale. Later, <strong>garbage collection</strong> picks a block that is mostly stale, copies out the pages that are still valid, and erases it. The FTL also spreads writes evenly, so that no block dies early (<strong>wear leveling</strong>).</p>
<p>Those copies are extra writes you never asked for, and they are called <strong>write amplification</strong>: WAF = bytes written to NAND / bytes written by the host. Sequential writes on an empty drive give WAF ≈ 1. Small random writes on a 95%-full drive commonly give 3-10, and then both speed and lifetime drop. Two things help:</p>
<ul>
<li><strong>TRIM</strong> (called <strong>Deallocate</strong> in NVMe and <strong>UNMAP</strong> in SCSI): the filesystem tells the drive which blocks are free, so garbage collection doesn't copy dead data. On Linux, prefer the weekly <code>fstrim.timer</code> over the <code>discard</code> mount option.</li>
<li><strong>Over-provisioning</strong>: spare NAND that the OS can't see. A 3.84 TB enterprise drive usually has ~4 TB of raw flash or more. "Mixed-use" drives sold as 3.2 TB are the same hardware with more spare area, so they last longer.</li>
</ul>
<p>How long will a drive last? The vendor states its <strong>endurance</strong> as TBW, terabytes you may write to it, or as DWPD, how many times a day you may fill it during the warranty. The first line converts one to the other, and the last lines answer the question for a real workload:</p>
<pre>DWPD = TBW / (capacity_TB × 365 × warranty_years)

Consumer 1 TB, 600 TBW, 5 years:     600 / (1 × 365 × 5)   = 0.33 DWPD
Enterprise 3.84 TB, 1 DWPD, 5 years: 3.84 × 365 × 5        = 7,008 TB ≈ 7 PB TBW
Your DB writes 1.5 TB/day, on the 7 PB drive:
  7,008 / 1.5 ≈ 4,672 days ≈ 12.8 years
  if your WAF is 3× what the rating assumes: 12.8 / 3 ≈ 4.3 years</pre>
<p>TBW counts what your host writes, and the rating assumes some typical write amplification. If your workload amplifies much more than that, divide again, as the last line does.</p>
<blockquote>⚠️ Production tip: SSDs of the same model, bought together and mirrored, receive the same writes and wear out together. Mix batches, or at least watch <code>percentage_used</code>. Also, consumer SSDs without power-loss protection can lose writes they already confirmed when the power is cut. Enterprise drives have capacitors that let them finish, which is also why they answer <code>fsync</code> ("make sure it's really saved") much faster.</blockquote>
<p>A flash chip can serve many requests in parallel. Whether you get to use that depends on how it is connected.</p>`,
`<p>SSD שומר מידע כמטען חשמלי בתאי <strong>NAND flash</strong>. כדי לחסוך כסף, היצרנים שמים יותר מ-bit אחד בתא, ואז הבקר צריך להבחין בין יותר רמות מתח. יותר bits הופכים את הדיסק לזול וצפוף יותר, אבל גם לאיטי יותר ולכזה שנשחק מהר יותר. העמודה לשים לב אליה היא P/E cycles, כמה פעמים אפשר לכתוב תא ולמחוק אותו:</p>
<table>
<tr><th>סוג</th><th>Bits לתא</th><th>רמות מתח</th><th>P/E cycles טיפוסי</th><th>איפה תפגוש אותו</th></tr>
<tr><td>SLC</td><td>1</td><td>2</td><td>~50,000-100,000</td><td>תעשייתי, וגם אזור ה-"SLC cache" בתוך דיסקי TLC/QLC</td></tr>
<tr><td>MLC</td><td>2</td><td>4</td><td>~3,000-10,000</td><td>דיסקי enterprise ישנים</td></tr>
<tr><td>TLC</td><td>3</td><td>8</td><td>~1,000-3,000</td><td>כמעט כל SSD בלפטופ, בשרת ובענן היום</td></tr>
<tr><td>QLC</td><td>4</td><td>16</td><td>~300-1,000</td><td>דיסקים זולים בנפח עצום (30-122 TB), בעיקר לקריאה</td></tr>
</table>
<p>שני חוקים פיזיקליים קובעים את כל השאר. <strong>קוראים וכותבים ב-pages</strong> (של ~16 KB), אבל אפשר <strong>למחוק רק blocks שלמים</strong> (מאות pages, כמה MB). וחייבים למחוק page לפני שכותבים עליו שוב. לכן SSD אף פעם לא יכול פשוט לדרוס מידע.</p>
<p>שכבה בבקר של הדיסק מסתירה את זה ממך: <strong>ה-Flash Translation Layer (FTL)</strong>. היא מחזיקה מפה מהכתובת שמערכת ההפעלה רואה אל ה-page הפיזי. כל עדכון נכתב ל-page חדש, והישן מסומן כ-stale. אחר כך <strong>garbage collection</strong> בוחר block שרובו stale, מעתיק החוצה את ה-pages שעדיין תקפים ומוחק אותו. ה-FTL גם מפזר את הכתיבות באופן שווה, כדי שאף block לא ימות מוקדם (<strong>wear leveling</strong>).</p>
<p>ההעתקות האלה הן כתיבות נוספות שלא ביקשת, והן נקראות <strong>write amplification</strong>: WAF = מספר ה-bytes שנכתבו ל-NAND חלקי מספר ה-bytes שה-host כתב. כתיבה רציפה לדיסק ריק נותנת WAF ≈ 1. כתיבות אקראיות קטנות לדיסק מלא ב-95% נותנות לא פעם בין 3 ל-10, ואז גם המהירות וגם אורך החיים יורדים. שני דברים עוזרים:</p>
<ul>
<li><strong>TRIM</strong> (ב-NVMe הוא נקרא <strong>Deallocate</strong> וב-SCSI הוא נקרא <strong>UNMAP</strong>): ה-filesystem אומר לדיסק אילו blocks פנויים, וה-garbage collection לא מעתיק מידע מת. בלינוקס עדיף <code>fstrim.timer</code> שבועי על פני אפשרות ה-mount בשם <code>discard</code>.</li>
<li><strong>Over-provisioning</strong>: NAND רזרבי שמערכת ההפעלה לא רואה. לדיסק enterprise של 3.84 TB יש בדרך כלל ~4 TB של flash גולמי או יותר. דיסקי "mixed-use" שנמכרים כ-3.2 TB הם אותה חומרה עם יותר שטח רזרבי, ולכן הם מחזיקים יותר זמן.</li>
</ul>
<p>כמה זמן דיסק יחזיק? היצרן מציין את <strong>ה-endurance</strong> שלו כ-TBW, כמה terabytes מותר לכתוב אליו, או כ-DWPD, כמה פעמים ביום מותר למלא אותו במשך האחריות. השורה הראשונה ממירה בין השניים, והאחרונות עונות על השאלה ל-workload אמיתי:</p>
<pre>DWPD = TBW / (capacity_TB × 365 × warranty_years)

Consumer 1 TB, 600 TBW, 5 years:     600 / (1 × 365 × 5)   = 0.33 DWPD
Enterprise 3.84 TB, 1 DWPD, 5 years: 3.84 × 365 × 5        = 7,008 TB ≈ 7 PB TBW
Your DB writes 1.5 TB/day, on the 7 PB drive:
  7,008 / 1.5 ≈ 4,672 days ≈ 12.8 years
  if your WAF is 3× what the rating assumes: 12.8 / 3 ≈ 4.3 years</pre>
<p>TBW סופר את מה שה-host שלך כותב, והדירוג מניח write amplification טיפוסי כלשהו. אם ה-workload שלך מגביר הרבה יותר מזה, חלק שוב, כמו בשורה האחרונה.</p>
<blockquote>⚠️ טיפ לפרודקשן: דיסקי SSD מאותו דגם, שנקנו יחד ויושבים באותו mirror, מקבלים את אותן כתיבות ונשחקים יחד. ערבב סדרות ייצור, או לפחות עקוב אחרי <code>percentage_used</code>. ועוד דבר: SSD צרכני בלי power-loss protection יכול לאבד כתיבות שכבר אישר כשהחשמל נופל. לדיסקי enterprise יש קבלים שנותנים להם לסיים, ובגלל זה הם גם עונים הרבה יותר מהר ל-<code>fsync</code> ("ודא שזה באמת נשמר").</blockquote>
<p>שבבי flash יכולים לשרת הרבה בקשות במקביל. אם תצליח לנצל את זה או לא, תלוי באיך שהם מחוברים.</p>`
      )
    },
    {
      h: t("The connection: SATA, SAS and NVMe", "החיבור: SATA, SAS ו-NVMe"),
      body: t(
`<p>The same flash can sit behind very different plumbing. The protocol decides how many requests can be in flight at once and how much CPU time each one costs. Look first at the row "Command queues":</p>
<table>
<tr><th></th><th>SATA (AHCI)</th><th>SAS</th><th>NVMe</th></tr>
<tr><td>Designed for</td><td>Spinning desktop disks</td><td>Enterprise HDD/SSD, dual-ported</td><td>Flash, from scratch</td></tr>
<tr><td>Link speed</td><td>6 Gb/s → ~550 MB/s real</td><td>12 Gb/s (SAS-3), 22.5 Gb/s (SAS-4 "24G")</td><td>PCIe lanes (usually x4)</td></tr>
<tr><td>Command queues</td><td><strong>1 queue × 32 commands</strong> (NCQ)</td><td>1 queue × ~254 commands per device</td><td><strong>up to 65,535 queues × 65,536 commands</strong></td></tr>
<tr><td>Path</td><td>CPU → HBA/chipset → AHCI → drive</td><td>CPU → SAS HBA/RAID card → drive</td><td>CPU → PCIe → drive (one queue pair per CPU core, no lock)</td></tr>
<tr><td>Typical 4K random read</td><td>~90K IOPS</td><td>~200-400K IOPS (SSD)</td><td>~1-2.5M IOPS (Gen4/Gen5)</td></tr>
<tr><td>Latency added by stack</td><td>~10-20 µs</td><td>~10-20 µs</td><td>~2-5 µs</td></tr>
</table>
<p>SATA was designed for spinning disks, where 32 waiting requests were plenty. <strong>NVMe</strong> was designed for flash, and gives each CPU core its own pair of queues. So 64 cores can send requests in parallel without fighting over one lock. With the queue no longer in the way, the ceiling is <strong>PCIe</strong>, the bus that carries the data. A drive usually gets 4 lanes of it (x4):</p>
<table>
<tr><th>PCIe gen</th><th>Per lane (after encoding)</th><th>x4 drive link</th><th>Real drives (seq. read)</th></tr>
<tr><td>Gen3 (8 GT/s)</td><td>~0.98 GB/s</td><td>~3.9 GB/s</td><td>~3.5 GB/s</td></tr>
<tr><td>Gen4 (16 GT/s)</td><td>~1.97 GB/s</td><td>~7.9 GB/s</td><td>~7 GB/s</td></tr>
<tr><td>Gen5 (32 GT/s)</td><td>~3.94 GB/s</td><td>~15.8 GB/s</td><td>~12-14 GB/s</td></tr>
<tr><td>Gen6 (64 GT/s)</td><td>~7.5 GB/s</td><td>~30 GB/s</td><td>first drives 2026+</td></tr>
</table>
<p>The shape of the drive is a separate question from its protocol. <strong>M.2</strong>, the small stick in laptops, can be SATA <em>or</em> NVMe. <strong>U.2/U.3</strong> and <strong>E1.S/E3.S (EDSFF)</strong> are server NVMe drives you can swap while the machine runs. And <strong>NVMe-oF</strong> carries the same protocol over a network, using RDMA or TCP, which is roughly how cloud block storage reaches modern VMs.</p>
<blockquote>💡 Real world: on AWS Nitro instances <em>every</em> disk, even a network EBS volume, shows up as <code>/dev/nvme1n1</code>. The VM speaks NVMe to the Nitro card, and the card turns it into network traffic to EBS. So "nvme" in <code>lsblk</code> doesn't tell you the disk is local. Run <code>sudo nvme list</code> and read the model: "Amazon Elastic Block Store" or "Amazon EC2 NVMe Instance Storage".</blockquote>
<p>That settles the argument from the opening. But queues also bring in a formula we will need, Little's Law: <strong>IOPS = queue depth / latency</strong>. A disk that answers in 100 µs and gets one request at a time does 10,000 IOPS. To reach 1M IOPS at the same latency, 100 requests must be in flight. This is why copying with a single <code>dd</code> makes an NVMe drive look slow, and why databases send requests from many threads or through <code>io_uring</code>.</p>
<p>Before measuring speed, make sure the disk is healthy.</p>`,
`<p>אותו flash יכול לשבת מאחורי צנרת שונה מאוד. הפרוטוקול קובע כמה בקשות יכולות להיות באוויר במקביל וכמה זמן CPU כל אחת עולה. הסתכל קודם על השורה "Command queues":</p>
<table>
<tr><th></th><th>SATA (AHCI)</th><th>SAS</th><th>NVMe</th></tr>
<tr><td>תוכנן עבור</td><td>דיסקים מסתובבים של desktop</td><td>HDD/SSD של enterprise, dual-ported</td><td>Flash, מאפס</td></tr>
<tr><td>מהירות link</td><td>6 Gb/s ← בפועל ~550 MB/s</td><td>12 Gb/s (SAS-3), 22.5 Gb/s (SAS-4 "24G")</td><td>נתיבי PCIe (בדרך כלל x4)</td></tr>
<tr><td>Command queues</td><td><strong>queue אחד × 32 פקודות</strong> (NCQ)</td><td>queue אחד × ~254 פקודות לדיסק</td><td><strong>עד 65,535 queues × 65,536 פקודות</strong></td></tr>
<tr><td>מסלול</td><td>CPU ← HBA/chipset ← AHCI ← דיסק</td><td>CPU ← SAS HBA/כרטיס RAID ← דיסק</td><td>CPU ← PCIe ← דיסק (זוג queues לכל core, בלי lock)</td></tr>
<tr><td>4K random read טיפוסי</td><td>~90K IOPS</td><td>~200-400K IOPS (SSD)</td><td>~1-2.5M IOPS (Gen4/Gen5)</td></tr>
<tr><td>Latency שה-stack מוסיף</td><td>~10-20 µs</td><td>~10-20 µs</td><td>~2-5 µs</td></tr>
</table>
<p>SATA תוכנן לדיסקים מסתובבים, ושם 32 בקשות ממתינות הספיקו בשפע. <strong>NVMe</strong> תוכנן ל-flash, ונותן לכל core זוג queues משלו. לכן 64 cores יכולים לשלוח בקשות במקביל בלי לריב על lock אחד. כשה-queue כבר לא מפריע, התקרה היא <strong>PCIe</strong>, ה-bus שמעביר את המידע. דיסק מקבל בדרך כלל 4 נתיבים שלו (x4):</p>
<table>
<tr><th>דור PCIe</th><th>לכל lane (אחרי encoding)</th><th>Link של x4</th><th>דיסקים בפועל (קריאה רציפה)</th></tr>
<tr><td>Gen3 (8 GT/s)</td><td>~0.98 GB/s</td><td>~3.9 GB/s</td><td>~3.5 GB/s</td></tr>
<tr><td>Gen4 (16 GT/s)</td><td>~1.97 GB/s</td><td>~7.9 GB/s</td><td>~7 GB/s</td></tr>
<tr><td>Gen5 (32 GT/s)</td><td>~3.94 GB/s</td><td>~15.8 GB/s</td><td>~12-14 GB/s</td></tr>
<tr><td>Gen6 (64 GT/s)</td><td>~7.5 GB/s</td><td>~30 GB/s</td><td>דיסקים ראשונים מ-2026</td></tr>
</table>
<p>הצורה של הדיסק היא שאלה נפרדת מהפרוטוקול. <strong>M.2</strong>, המקל הקטן שבלפטופים, יכול להיות SATA <em>או</em> NVMe. בשרתים משתמשים <strong>ב-U.2/U.3</strong> <strong>וב-E1.S/E3.S (EDSFF)</strong>, דיסקי NVMe שאפשר להחליף בזמן שהמכונה עובדת. <strong>ו-NVMe-oF</strong> מעביר את אותו פרוטוקול ברשת, מעל RDMA או TCP, ובערך ככה block storage בענן מגיע ל-VMs מודרניים.</p>
<blockquote>💡 מהשטח: במכונות Nitro של AWS <em>כל</em> דיסק, גם volume של EBS ברשת, מופיע כ-<code>/dev/nvme1n1</code>. ה-VM מדבר NVMe עם כרטיס ה-Nitro, והכרטיס הופך את זה לתעבורת רשת ל-EBS. לכן "nvme" בפלט של <code>lsblk</code> לא אומר שהדיסק מקומי. הרץ <code>sudo nvme list</code> וקרא את ה-model: "Amazon Elastic Block Store" או "Amazon EC2 NVMe Instance Storage".</blockquote>
<p>זה סוגר את הוויכוח מהפתיחה. אבל queues מביאים איתם גם נוסחה שנצטרך, חוק Little: <strong>IOPS = עומק ה-queue חלקי latency</strong>. דיסק שעונה תוך 100 µs ומקבל בקשה אחת בכל פעם עושה 10,000 IOPS. כדי להגיע ל-1M IOPS באותו latency צריך 100 בקשות באוויר. בגלל זה העתקה עם <code>dd</code> יחיד גורמת ל-NVMe להיראות איטי, ומסדי נתונים שולחים בקשות מהרבה threads או דרך <code>io_uring</code>.</p>
<p>לפני שמודדים מהירות, כדאי לוודא שהדיסק בריא.</p>`
      )
    },
    {
      h: t("SMART: signs that a disk is about to die", "SMART: הסימנים לכך שדיסק עומד למות"),
      body: t(
`<p>Every drive counts its own problems, in a mechanism called S.M.A.R.T. For SATA and SAS you read it with <code>smartctl</code>, from the smartmontools package. For NVMe you can use <code>smartctl</code> or <code>nvme-cli</code>. Here is a healthy HDD. The column that matters is the last one:</p>
<pre>$ sudo smartctl -a /dev/sda
=== START OF INFORMATION SECTION ===
Device Model:     WDC WUH722020BLE6L4
User Capacity:    20,000,588,955,648 bytes [20.0 TB]
Rotation Rate:    7200 rpm
SMART overall-health self-assessment test result: PASSED
ID# ATTRIBUTE_NAME          VALUE WORST THRESH TYPE      RAW_VALUE
  5 Reallocated_Sector_Ct   100   100   005    Pre-fail  0
  9 Power_On_Hours          093   093   000    Old_age   31544
187 Reported_Uncorrect      100   100   000    Old_age   0
194 Temperature_Celsius     062   048   000    Old_age   38
197 Current_Pending_Sector  100   100   000    Old_age   0
198 Offline_Uncorrectable   100   100   000    Old_age   0
199 UDMA_CRC_Error_Count    200   200   000    Old_age   0</pre>
<p>Read the <strong>RAW_VALUE</strong> and don't trust "PASSED". The overall verdict changes only when a value crosses the vendor's threshold, often far too late. Backblaze publishes failure data from hundreds of thousands of drives, and the attributes that really predict failure are these:</p>
<ul>
<li><strong>5</strong>: sectors that were already replaced with spare ones.</li>
<li><strong>187</strong> and <strong>198</strong>: errors the drive could not correct.</li>
<li><strong>188</strong>: commands that timed out.</li>
<li><strong>197</strong>: sectors that failed a read and wait to be rewritten.</li>
</ul>
<p>If one of them is above zero and growing, plan a replacement. A growing <strong>199</strong> is different: it usually means a bad cable or backplane, not a bad disk.</p>
<p>An NVMe drive reports other things, because it dies in other ways. Look at the spare capacity and the wear:</p>
<pre>$ sudo nvme smart-log /dev/nvme0
critical_warning                    : 0
temperature                         : 41 °C
available_spare                     : 100%
available_spare_threshold           : 10%
percentage_used                     : 7%
data_units_written                  : 1,465,000,000
media_errors                        : 0
num_err_log_entries                 : 12
unsafe_shutdowns                    : 9</pre>
<p>Four lines tell the story. <code>critical_warning</code> should be 0. <code>available_spare</code> must stay well above its threshold. <code>percentage_used</code> is the vendor's estimate of how much endurance is gone, and it can pass 100%. <code>media_errors</code> should not grow. You can also compute how much was written: one data unit is 1,000 × 512 bytes, so 1,465,000,000 units are ≈ <strong>750 TB</strong>.</p>
<blockquote>⚠️ Production tip: run <code>smartd</code>, or smartctl_exporter if you use Prometheus. Alert on changes in 5/187/197/198 and on NVMe <code>critical_warning</code>, and schedule a weekly long self-test (<code>smartctl -t long</code>).</blockquote>
<p>Cloud disks don't show you SMART at all. The provider replaces failing drives, and what is left for you to watch is latency and the volume's status checks. So how does a cloud disk behave?</p>`,
`<p>כל דיסק סופר את הבעיות של עצמו, במנגנון שנקרא S.M.A.R.T. ב-SATA וב-SAS קוראים אותו עם <code>smartctl</code>, מהחבילה smartmontools. ב-NVMe אפשר להשתמש ב-<code>smartctl</code> או ב-<code>nvme-cli</code>. הנה HDD בריא. העמודה שחשובה היא האחרונה:</p>
<pre>$ sudo smartctl -a /dev/sda
=== START OF INFORMATION SECTION ===
Device Model:     WDC WUH722020BLE6L4
User Capacity:    20,000,588,955,648 bytes [20.0 TB]
Rotation Rate:    7200 rpm
SMART overall-health self-assessment test result: PASSED
ID# ATTRIBUTE_NAME          VALUE WORST THRESH TYPE      RAW_VALUE
  5 Reallocated_Sector_Ct   100   100   005    Pre-fail  0
  9 Power_On_Hours          093   093   000    Old_age   31544
187 Reported_Uncorrect      100   100   000    Old_age   0
194 Temperature_Celsius     062   048   000    Old_age   38
197 Current_Pending_Sector  100   100   000    Old_age   0
198 Offline_Uncorrectable   100   100   000    Old_age   0
199 UDMA_CRC_Error_Count    200   200   000    Old_age   0</pre>
<p>קרא את <strong>ה-RAW_VALUE</strong> ואל תסמוך על "PASSED". הפסיקה הכללית משתנה רק כשערך חוצה את הסף של היצרן, הרבה פעמים מאוחר מדי. Backblaze מפרסמת נתוני כשלים ממאות אלפי דיסקים, והמדדים שבאמת מנבאים כשל הם אלה:</p>
<ul>
<li><strong>5</strong>: sectors שכבר הוחלפו ב-sectors רזרביים.</li>
<li><strong>187</strong> וגם <strong>198</strong>: שגיאות שהדיסק לא הצליח לתקן.</li>
<li><strong>188</strong>: פקודות שהגיעו ל-timeout.</li>
<li><strong>197</strong>: sectors שנכשלו בקריאה ומחכים לכתיבה מחדש.</li>
</ul>
<p>אם אחד מהם מעל אפס ועולה, תכנן החלפה. <strong>199</strong> שעולה הוא מקרה אחר: זה בדרך כלל כבל או backplane תקולים, לא דיסק תקול.</p>
<p>דיסק NVMe מדווח על דברים אחרים, כי הוא מת בדרכים אחרות. הסתכל על השטח הרזרבי ועל השחיקה:</p>
<pre>$ sudo nvme smart-log /dev/nvme0
critical_warning                    : 0
temperature                         : 41 °C
available_spare                     : 100%
available_spare_threshold           : 10%
percentage_used                     : 7%
data_units_written                  : 1,465,000,000
media_errors                        : 0
num_err_log_entries                 : 12
unsafe_shutdowns                    : 9</pre>
<p>ארבע שורות מספרות את הסיפור. <code>critical_warning</code> צריך להיות 0. <code>available_spare</code> צריך להישאר הרבה מעל הסף שלו. <code>percentage_used</code> הוא הערכת היצרן כמה מה-endurance כבר נגמר, והוא יכול לעבור 100%. <code>media_errors</code> לא אמור לעלות. אפשר גם לחשב כמה נכתב: data unit אחד הוא 1,000 × 512 bytes, ולכן 1,465,000,000 units הם בערך <strong>750 TB</strong>.</p>
<blockquote>⚠️ טיפ לפרודקשן: הרץ <code>smartd</code>, או smartctl_exporter אם אתה עובד עם Prometheus. הגדר התראה על שינוי במדדים 5/187/197/198 ועל <code>critical_warning</code> ב-NVMe, ותזמן בדיקה עצמית ארוכה פעם בשבוע (<code>smartctl -t long</code>).</blockquote>
<p>דיסקים בענן לא מראים לך SMART בכלל. הספק מחליף דיסקים תקולים, ולך נשאר לעקוב אחרי ה-latency ואחרי ה-status checks של ה-volume. אז איך מתנהג דיסק בענן?</p>`
      )
    },
    {
      h: t("Cloud disks, and measuring before you believe", "דיסקים בענן, ולמדוד לפני שמאמינים"),
      body: t(
`<p>Most cloud disks are a network service. The media is fast, but you get the speed you pay for, and beyond it the service makes your requests wait (<strong>throttling</strong>). In the table, the third column matters more than the fourth: what do you get by default, and what makes it grow?</p>
<table>
<tr><th>Offering</th><th>Media</th><th>Performance model</th><th>Max per volume (approx.)</th></tr>
<tr><td>AWS EBS gp3</td><td>SSD, network</td><td>3,000 IOPS / 125 MiB/s baseline at any size, pay to raise</td><td>80,000 IOPS (from 160 GiB up) / 2,000 MiB/s; until 2025 it was 16,000 / 1,000</td></tr>
<tr><td>AWS EBS io2 Block Express</td><td>SSD, network</td><td>Provisioned IOPS (up to 1,000 IOPS per GiB), sub-ms, 99.999% durability</td><td>256,000 IOPS / 4,000 MiB/s, 64 TiB</td></tr>
<tr><td>AWS st1 / sc1</td><td>HDD, network</td><td>Throughput credits, for big sequential scans</td><td>500 / 250 MiB/s</td></tr>
<tr><td>Azure Premium SSD (v1)</td><td>SSD</td><td>Size-based tiers: P30 (1 TiB) = 5,000 IOPS / 200 MB/s</td><td>P80: 20,000 IOPS / 900 MB/s</td></tr>
<tr><td>Azure Premium SSD v2</td><td>SSD</td><td>3,000 IOPS / 125 MB/s free, tune IOPS and MB/s separately</td><td>80,000 IOPS / 2,000 MB/s</td></tr>
<tr><td>Azure Ultra Disk</td><td>SSD</td><td>Provisioned, change live</td><td>400,000 IOPS / 10,000 MB/s</td></tr>
<tr><td>GCP pd-balanced / pd-ssd</td><td>SSD</td><td>IOPS scale with size (6 / 30 IOPS per GB)</td><td>up to ~80,000-100,000 IOPS, capped by VM</td></tr>
<tr><td>GCP Hyperdisk Balanced / Extreme</td><td>SSD</td><td>Provisioned IOPS & throughput, decoupled from size</td><td>Extreme: 350,000 IOPS</td></tr>
<tr><td>Local NVMe (EC2 i4i/i7i, Azure Lsv3, GCP Local SSD)</td><td>NVMe in the host</td><td>Included in the instance price</td><td>Hundreds of thousands to millions of IOPS, ~50-100 µs</td></tr>
</table>
<p>The last row is a real disk inside the host, and by far the fastest. The catch is that it is <strong>ephemeral</strong>: stop the instance, lose the host or get a spot interruption, and the data is gone. Use it for caches, scratch space, temp tables, or for replicas of Kafka, Cassandra or Elasticsearch that rebuild from their peers. Never keep the only copy there.</p>
<p>There is one more limit, and it is easy to miss. The <strong>instance</strong> has its own maximum bandwidth to EBS, so a small instance can't drive a 64,000-IOPS volume.</p>
<p><strong>So measure.</strong> The standard tool is <code>fio</code>. Two things make the test honest: <code>--direct=1</code>, which skips the operating system's cache (otherwise you measure RAM), and a file larger than any cache. This job sends random 4 KB reads from 4 processes, 32 requests each. In the result, find IOPS, avg and the 99.00th percentile:</p>
<pre>$ sudo fio --name=randread --filename=/data/fio.test --size=20G \\
    --rw=randread --bs=4k --ioengine=libaio --direct=1 \\
    --iodepth=32 --numjobs=4 --runtime=60 --time_based --group_reporting

randread: (groupid=0, jobs=4): err= 0: pid=4121
  read: IOPS=412k, BW=1609MiB/s (1687MB/s)(94.3GiB/60001msec)
    clat (usec): min=12, max=4120, avg=306.40, stdev=88.12
    clat percentiles (usec):
     |  1.00th=[  130],  5.00th=[  165], 50.00th=[  297],
     | 90.00th=[  412], 99.00th=[  578], 99.90th=[  848], 99.99th=[ 1450]
  cpu          : usr=12.10%, sys=38.42%
  IO depths    : 32=100.0%</pre>
<p>The disk served <strong>412k IOPS</strong>, and 412k × 4 KiB = 1,609 MiB/s, as the BW field says. <strong>clat</strong> is the time each request took to complete. Half finished within 297 µs, but your database also feels the slow tail, <strong>p99 and p99.9</strong>. Little's Law confirms the result: 4 × 32 = 128 requests in flight, and 128 / 306 µs ≈ 418K IOPS.</p>
<p>Now run the same job on a default gp3 volume. You will get <code>IOPS=3000</code> and an average clat of 128 / 3,000 = ~43 ms. Nothing is broken. The volume allows 3,000 requests per second, and the rest stand in line. For a database, also test the latency of a commit (<code>--rw=randwrite --bs=4k --iodepth=1 --fsync=1</code>), and for large scans the throughput (<code>--rw=read --bs=1M</code>).</p>
<blockquote>⚠️ Production tip: never point a fio write job at a raw device that holds data: <code>--filename=/dev/nvme1n1</code> destroys the filesystem. Test a file, or a fresh volume. Also, an EBS volume restored from a snapshot loads its data from S3 only when you first read it, so first reads are slow. Read every block once in advance, or enable Fast Snapshot Restore.</blockquote>
<p>That 43 ms is the mystery from the opening. The team's new disk was a gp3 volume at its default 3,000 IOPS, and its writes were waiting in a queue. The fix is to provision more IOPS or to send fewer requests, not to replace the disk. Remember the formula, IOPS = requests in flight / latency, because it tells you whether a disk is slow or just full. Next, see how files are organized on top of the disk in <a href="#/lesson/filesystems-compared">filesystems compared</a>, and what to do when one disk is not enough in <a href="#/lesson/raid-levels-deep">RAID levels</a>.</p>`,
`<p>רוב הדיסקים בענן הם שירות רשת. המדיה מהירה, אבל אתה מקבל את המהירות שעליה אתה משלם, ומעבר לה השירות גורם לבקשות שלך לחכות (<strong>throttling</strong>). בטבלה, העמודה השלישית חשובה מהרביעית: מה מקבלים כברירת מחדל, ומה מגדיל את זה?</p>
<table>
<tr><th>שירות</th><th>מדיה</th><th>מודל ביצועים</th><th>מקסימום ל-volume (בקירוב)</th></tr>
<tr><td>AWS EBS gp3</td><td>SSD ברשת</td><td>3,000 IOPS / 125 MiB/s בסיס בכל גודל, משלמים כדי להעלות</td><td>80,000 IOPS (מ-160 GiB ומעלה) עם 2,000 MiB/s; עד 2025 זה היה 16,000 עם 1,000</td></tr>
<tr><td>AWS EBS io2 Block Express</td><td>SSD ברשת</td><td>Provisioned IOPS (עד 1,000 IOPS ל-GiB), פחות מ-ms, durability של 99.999%</td><td>256,000 IOPS / 4,000 MiB/s, 64 TiB</td></tr>
<tr><td>AWS st1 / sc1</td><td>HDD ברשת</td><td>Throughput credits, לסריקות רציפות גדולות</td><td>500 / 250 MiB/s</td></tr>
<tr><td>Azure Premium SSD (v1)</td><td>SSD</td><td>Tiers לפי גודל: P30 (1 TiB) = 5,000 IOPS / 200 MB/s</td><td>P80: 20,000 IOPS / 900 MB/s</td></tr>
<tr><td>Azure Premium SSD v2</td><td>SSD</td><td>3,000 IOPS / 125 MB/s בחינם, מכוונים IOPS ו-MB/s בנפרד</td><td>80,000 IOPS / 2,000 MB/s</td></tr>
<tr><td>Azure Ultra Disk</td><td>SSD</td><td>Provisioned, משנים בזמן ריצה</td><td>400,000 IOPS / 10,000 MB/s</td></tr>
<tr><td>GCP pd-balanced / pd-ssd</td><td>SSD</td><td>IOPS גדלים עם הנפח (6 / 30 IOPS ל-GB)</td><td>עד ~80,000-100,000 IOPS, מוגבל לפי ה-VM</td></tr>
<tr><td>GCP Hyperdisk Balanced / Extreme</td><td>SSD</td><td>IOPS ו-throughput מוקצים, מנותקים מהנפח</td><td>Extreme: 350,000 IOPS</td></tr>
<tr><td>NVMe מקומי (EC2 i4i/i7i, Azure Lsv3, GCP Local SSD)</td><td>NVMe בתוך ה-host</td><td>כלול במחיר ה-instance</td><td>מאות אלפים עד מיליוני IOPS, ~50-100 µs</td></tr>
</table>
<p>השורה האחרונה היא דיסק אמיתי בתוך ה-host, והוא המהיר ביותר בהפרש גדול. הקאץ' הוא שהוא <strong>ephemeral</strong>: עצרת את ה-instance, ה-host מת או קיבלת spot interruption, והמידע נעלם. השתמש בו ל-cache, לשטח scratch, לטבלאות זמניות, או ל-replicas של Kafka, של Cassandra או של Elasticsearch שנבנים מחדש מהשכנים שלהם. אף פעם אל תשמור שם את העותק היחיד.</p>
<p>יש עוד מגבלה אחת, וקל לפספס אותה. גם <strong>ל-instance</strong> יש bandwidth מקסימלי משלו ל-EBS, ולכן instance קטן לא יצליח להזיז volume של 64,000 IOPS.</p>
<p><strong>אז מודדים.</strong> הכלי הסטנדרטי הוא <code>fio</code>. שני דברים הופכים את הבדיקה להוגנת: <code>--direct=1</code>, שעוקף את ה-cache של מערכת ההפעלה (אחרת אתה מודד RAM), וקובץ גדול מכל cache. ה-job הזה שולח קריאות אקראיות של 4 KB מ-4 תהליכים, 32 בקשות לכל אחד. בתוצאה, חפש את ה-IOPS, את avg ואת אחוזון 99.00th:</p>
<pre>$ sudo fio --name=randread --filename=/data/fio.test --size=20G \\
    --rw=randread --bs=4k --ioengine=libaio --direct=1 \\
    --iodepth=32 --numjobs=4 --runtime=60 --time_based --group_reporting

randread: (groupid=0, jobs=4): err= 0: pid=4121
  read: IOPS=412k, BW=1609MiB/s (1687MB/s)(94.3GiB/60001msec)
    clat (usec): min=12, max=4120, avg=306.40, stdev=88.12
    clat percentiles (usec):
     |  1.00th=[  130],  5.00th=[  165], 50.00th=[  297],
     | 90.00th=[  412], 99.00th=[  578], 99.90th=[  848], 99.99th=[ 1450]
  cpu          : usr=12.10%, sys=38.42%
  IO depths    : 32=100.0%</pre>
<p>הדיסק שירת <strong>412k IOPS</strong>, ו-412k × 4 KiB = 1,609 MiB/s, בדיוק כמו בשדה BW. <strong>clat</strong> הוא הזמן שלקח לכל בקשה להסתיים. חצי מהן הסתיימו תוך 297 µs, אבל הדאטאבייס שלך מרגיש גם את הזנב האיטי, <strong>p99 וגם p99.9</strong>. חוק Little מאשר את התוצאה: 4 × 32 = 128 בקשות באוויר, ו-128 חלקי 306 µs הם בערך 418K IOPS.</p>
<p>עכשיו הרץ את אותו job על volume של gp3 בהגדרות ברירת המחדל. תקבל <code>IOPS=3000</code> ו-clat ממוצע של 128 / 3,000 = ~43 ms. שום דבר לא מקולקל. ה-volume מרשה 3,000 בקשות בשנייה, והשאר עומדות בתור. לדאטאבייס כדאי לבדוק גם את ה-latency של commit (עם <code>--rw=randwrite --bs=4k --iodepth=1 --fsync=1</code>), ולסריקות גדולות את ה-throughput (עם <code>--rw=read --bs=1M</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תכוון job של כתיבה ב-fio ל-device גולמי שיש עליו מידע: <code>--filename=/dev/nvme1n1</code> הורס את ה-filesystem. בדוק על קובץ, או על volume חדש. ועוד דבר: volume של EBS ששוחזר מ-snapshot טוען את המידע מ-S3 רק כשקוראים אותו בפעם הראשונה, ולכן הקריאות הראשונות איטיות. קרא כל block פעם אחת מראש, או הפעל Fast Snapshot Restore.</blockquote>
<p>אותן 43 ms הן התעלומה מהפתיחה. הדיסק החדש של הצוות היה volume של gp3 עם 3,000 IOPS, ברירת המחדל, והכתיבות שלו חיכו בתור. התיקון הוא להקצות יותר IOPS או לשלוח פחות בקשות, לא להחליף דיסק. זכור את הנוסחה, IOPS = בקשות באוויר חלקי latency, כי היא אומרת לך אם הדיסק איטי או פשוט מלא. מכאן המשך לדרך שבה קבצים מאורגנים מעל הדיסק, ב<a href="#/lesson/filesystems-compared">השוואת filesystems</a>, ולמה שעושים כשדיסק אחד לא מספיק, ב<a href="#/lesson/raid-levels-deep">רמות RAID</a>.</p>`
      )
    }
  ],
  diagram: `HDD random read:  [arm seek ~4-9 ms] + [wait 1/2 rotation: 4.2 ms @7200rpm] + [transfer ~0.05 ms]  => ~100-200 IOPS

SSD write path:   host LBA 42 --FTL map--> new page P(9,17)   old page P(3,5) = stale
                  block 3 mostly stale --GC--> copy valid pages out --> erase block 3   (WAF = NAND bytes / host bytes)

Interfaces:       SATA/AHCI : CPU ---> [ 1 queue x 32 ] ---> disk           ~550 MB/s
                  NVMe      : core0 -> [SQ/CQ] \\
                              core1 -> [SQ/CQ]  >-- PCIe x4 --> SSD          Gen4 ~7 GB/s, up to 64K queues x 64K
                              coreN -> [SQ/CQ] /

Little's Law:     IOPS = in-flight IOs / latency      128 / 306 us = ~418K IOPS`,
  handsOn: [
    { cmd: "lsblk -d -o NAME,ROTA,TRAN,MODEL,SIZE && sudo nvme list", what: t("ROTA=1 means spinning disk; TRAN shows sata/sas/nvme; nvme list reveals whether an NVMe device is local or EBS.", "ROTA=1 אומר דיסק מסתובב; TRAN מראה sata/sas/nvme; nvme list חושף אם ה-NVMe מקומי או EBS.") },
    { cmd: "sudo smartctl -a /dev/sda | grep -E 'Reallocated|Pending|Uncorrect|CRC|Power_On'", what: t("Pull the SMART attributes that predict failure; any non-zero growing RAW value is a replacement ticket.", "שולף את מדדי ה-SMART שחוזים כשל; כל RAW value שאינו אפס ועולה = טיקט להחלפה.") },
    { cmd: "sudo nvme smart-log /dev/nvme0 | grep -E 'critical|spare|percentage_used|media_errors|data_units_written'", what: t("NVMe health: spare capacity, endurance used and media errors.", "בריאות NVMe: שטח רזרבי, כמה endurance נצרך ושגיאות מדיה.") },
    { cmd: "sudo fio --name=commit --filename=/data/fio.test --size=2G --rw=randwrite --bs=4k --iodepth=1 --fsync=1 --direct=1 --runtime=30 --time_based", what: t("Measure what a database commit feels: 4K write + fsync at queue depth 1. Look at clat p99.", "מודד את מה ש-commit ב-DB מרגיש: כתיבת 4K + fsync ב-queue depth 1. תסתכל על clat p99.") },
    { cmd: "systemctl status fstrim.timer && sudo fstrim -av", what: t("Check that weekly TRIM is enabled and run it once by hand to see how much each filesystem released.", "בודק ש-TRIM שבועי מופעל ומריץ אותו ידנית כדי לראות כמה כל filesystem שחרר.") }
  ],
  mnemonic: t(
    "HDD = Newton (seek + spin), SSD = janitor (FTL + GC + wear), NVMe = many windows (64K queues). IOPS = depth / latency.",
    "HDD = ניוטון (seek + סיבוב), SSD = שרת ניקיון (FTL + GC + שחיקה), NVMe = הרבה אשנבים (64K queues). IOPS = עומק / latency."
  ),
  pitfalls: [
    t("Benchmarking with dd or without --direct=1: you measure the page cache (GB/s from RAM) and size the production disk wrong.", "Benchmark עם dd או בלי --direct=1: אתה מודד את ה-page cache (GB/s מה-RAM) ומתמחר את דיסק הפרודקשן לא נכון."),
    t("Trusting 'SMART PASSED': the overall flag flips late. Alert on raw 5/187/197/198 growth instead.", "לסמוך על 'SMART PASSED': הדגל הכללי מתהפך מאוחר. תתריע על עלייה ב-raw של 5/187/197/198."),
    t("Storing the only copy of data on instance store / local NVMe — a stop or host failure wipes it.", "לשמור את העותק היחיד של המידע על instance store / NVMe מקומי — stop או כשל של ה-host מוחקים אותו."),
    t("Running an SSD at 95% full with no TRIM: write amplification explodes, latency spikes and endurance drains.", "להריץ SSD מלא ב-95% בלי TRIM: ה-write amplification מתפוצץ, ה-latency קופץ וה-endurance נשרף.")
  ],
  interview: [
    { q: t("Why does a 7,200 rpm HDD top out around 100-200 random IOPS?", "למה HDD של 7,200 rpm נעצר בסביבות 100-200 IOPS אקראיים?"),
      a: t("Each random IO pays a seek (~4-9 ms) plus on average half a rotation: 60/7200 = 8.33 ms per revolution, so ~4.2 ms. ~8-12 ms per IO → ~80-120 IOPS at QD1; command reordering with a deep queue pushes it to ~150-200. It's mechanical, so no software fixes it.", "כל IO אקראי משלם seek (~4-9 ms) ועוד בממוצע חצי סיבוב: 60/7200 = 8.33 ms לסיבוב, כלומר ~4.2 ms. ~8-12 ms לכל IO ← ~80-120 IOPS ב-QD1; סידור מחדש של פקודות עם queue עמוק מביא ל-150-200. זה מכני, אז שום תוכנה לא מתקנת את זה.") },
    { q: t("What is write amplification on an SSD and how do you reduce it?", "מה זה write amplification ב-SSD ואיך מקטינים אותו?"),
      a: t("NAND can only be erased in large blocks, so the FTL writes updates to new pages and garbage-collects blocks by copying still-valid pages. WAF = NAND writes / host writes. Reduce it with TRIM/discard so dead data isn't copied, free space / over-provisioning, and larger sequential writes (LSM-style) instead of small random overwrites.", "NAND אפשר למחוק רק בבלוקים גדולים, אז ה-FTL כותב עדכונים ל-pages חדשים ועושה garbage collection ל-blocks ע\"י העתקת ה-pages שעדיין תקפים. WAF = כתיבות NAND חלקי כתיבות host. מקטינים עם TRIM/discard כדי שמידע מת לא יועתק, שטח פנוי / over-provisioning, וכתיבות רציפות גדולות (בסגנון LSM) במקום דריסות אקראיות קטנות.") },
    { q: t("Your gp3-backed Postgres shows 40 ms write latency but %util looks fine on the host. What's going on?", "ל-Postgres שלך על gp3 יש write latency של 40 ms, אבל ה-%util על ה-host נראה בסדר. מה קורה?"),
      a: t("The volume is likely capped at its provisioned 3,000 IOPS / 125 MiB/s (or the instance's EBS bandwidth limit). By Little's Law, with ~128 IOs in flight at 3,000 IOPS each waits ~43 ms. Check CloudWatch VolumeReadOps/WriteOps and throughput against limits, then raise gp3 IOPS, move to io2, or reduce IO (bigger buffer cache, fewer fsyncs).", "כנראה שה-volume מגיע לתקרה המוקצית של 3,000 IOPS / 125 MiB/s (או למגבלת ה-EBS bandwidth של ה-instance). לפי Little's Law, עם ~128 IOs באוויר ב-3,000 IOPS כל אחד מחכה ~43 ms. תבדוק ב-CloudWatch את VolumeReadOps/WriteOps ואת ה-throughput מול המגבלות, ואז תעלה IOPS ב-gp3, תעבור ל-io2, או תקטין IO (buffer cache גדול יותר, פחות fsync).") }
  ],
  quiz: [
    { q: t("What is the average rotational latency of a 7,200 rpm disk?", "מה ה-rotational latency הממוצע של דיסק 7,200 rpm?"),
      options: [t("~0.4 ms", "~0.4 ms"), t("~4.2 ms", "~4.2 ms"), t("~8.3 ms", "~8.3 ms"), t("~12 ms", "~12 ms")],
      answer: 1,
      explain: t("One revolution = 60 / 7,200 s = 8.33 ms; on average you wait half a revolution = 4.17 ms.", "סיבוב אחד = 60 / 7,200 שניות = 8.33 ms; בממוצע מחכים חצי סיבוב = 4.17 ms.") },
    { q: t("Why can NVMe reach millions of IOPS while SATA SSDs stall around ~90K?", "למה NVMe מגיע למיליוני IOPS כש-SSD של SATA נתקע בסביבות 90K?"),
      options: [t("NVMe uses SLC flash only", "NVMe משתמש רק ב-SLC flash"), t("NVMe has up to 64K queues × 64K commands over PCIe vs SATA's single 32-command queue", "ל-NVMe יש עד 64K queues × 64K פקודות על PCIe, מול queue יחיד של 32 פקודות ב-SATA"), t("SATA SSDs have spinning parts", "ב-SSD של SATA יש חלקים מסתובבים"), t("NVMe disables the FTL", "NVMe מבטל את ה-FTL")],
      answer: 1,
      explain: t("The protocol and bus are the bottleneck: AHCI was built for disks with one queue of 32; NVMe gives each core its own queue pair and PCIe gives GB/s per lane.", "הפרוטוקול וה-bus הם צוואר הבקבוק: AHCI נבנה לדיסקים מסתובבים עם queue אחד של 32; NVMe נותן לכל core זוג queues משלו ו-PCIe נותן GB/s לכל lane.") },
    { q: t("A 3.84 TB SSD is rated 1 DWPD for 5 years. Roughly what TBW is that?", "SSD של 3.84 TB מדורג ל-1 DWPD לחמש שנים. בערך כמה TBW זה?"),
      options: [t("~19 TB", "~19 TB"), t("~700 TB", "~700 TB"), t("~7,000 TB (7 PB)", "~7,000 TB (7 PB)"), t("~70 PB", "~70 PB")],
      answer: 2,
      explain: t("TBW = capacity × DWPD × 365 × years = 3.84 × 1 × 365 × 5 ≈ 7,008 TB.", "TBW = נפח × DWPD × 365 × שנים = 3.84 × 1 × 365 × 5 ≈ 7,008 TB.") },
    { q: t("fio reports IOPS=3000 and avg clat ≈ 43 ms at total queue depth 128 on an EBS gp3 volume. Most likely cause?", "fio מראה IOPS=3000 ו-clat ממוצע של ~43 ms ב-queue depth כולל של 128 על volume של gp3. הסיבה הסבירה?"),
      options: [t("The SSD is wearing out", "ה-SSD נשחק"), t("The volume is throttled at its provisioned 3,000 IOPS, so requests queue (128 / 3,000 ≈ 43 ms)", "ה-volume עושה throttling ב-3,000 IOPS המוקצים, אז הבקשות עומדות בתור (128 / 3,000 ≈ 43 ms)"), t("TRIM is disabled", "TRIM כבוי"), t("The page cache is too small", "ה-page cache קטן מדי")],
      answer: 1,
      explain: t("Little's Law: latency = in-flight / IOPS. A provisioned cap turns extra concurrency into queueing delay, not more throughput.", "Little's Law: latency = בקשות באוויר / IOPS. תקרה מוקצית הופכת מקביליות נוספת להמתנה בתור, לא ליותר throughput.") }
  ],
  related: ["storage-io", "fs-filesystems-raid", "linux-disks-storage", "cloud-storage", "filesystems-compared", "raid-levels-deep", "db-storage-engines"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "filesystems-compared",
  track: "foundations",
  order: 34,
  icon: "🗂️",
  level: 2,
  minutes: 16,
  title: t("Filesystems Compared: NTFS, ReFS, FAT32, exFAT, ext4, XFS, btrfs, ZFS, APFS", "השוואת filesystems: NTFS, ReFS, FAT32, exFAT, ext4, XFS, btrfs, ZFS, APFS"),
  tldr: t(
    "A filesystem is a set of trade-offs: journaling (ext4, XFS, NTFS) protects metadata after a crash, copy-on-write (ZFS, btrfs, APFS, ReFS) adds snapshots and checksums, FAT32 is the universal but 4 GiB-per-file relic, and network filesystems (NFS, SMB) add a network round trip and a permission model to every call. Pick by OS, workload and what must survive.",
    "Filesystem הוא אוסף של trade-offs: journaling (ext4, XFS, NTFS) מגן על ה-metadata אחרי קריסה, copy-on-write (ZFS, btrfs, APFS, ReFS) מוסיף snapshots ו-checksums, FAT32 הוא השריד האוניברסלי עם מגבלת 4 GiB לקובץ, ו-filesystems של רשת (NFS, SMB) מוסיפים round trip ומודל הרשאות לכל קריאה. בוחרים לפי מערכת ההפעלה, ה-workload ומה חייב לשרוד."
  ),
  intro: t(
    `<p>You want to hand a colleague a 6 GB installation image. You plug in a USB stick with 50 GB free, start the copy, and get "File too large". The space is there, the stick works, and the same file copied to your laptop without a complaint an hour ago.</p>
<p>The difference is the <strong>filesystem</strong>: the software layer that turns a disk, which is only a long row of numbered blocks, into files, folders, names and permissions. Each one was designed for a different time and purpose, and its limits show up exactly in moments like this. In this lesson we compare the ones you will really meet, on Linux, Windows, Mac, USB sticks and the cloud. At the end you will be able to pick one for a given job and to recognize the typical failures of each.</p>`,
    `<p>אתה רוצה להעביר לקולגה image התקנה של 6 GB. אתה מחבר דיסק און קי עם 50 GB פנויים, מתחיל להעתיק, ומקבל "File too large". המקום קיים, הדיסק עובד, ואותו קובץ בדיוק הועתק ללפטופ שלך לפני שעה בלי שום תלונה.</p>
<p>ההבדל הוא <strong>ה-filesystem</strong>: שכבת התוכנה שהופכת דיסק, שהוא רק שורה ארוכה של blocks ממוספרים, לקבצים, תיקיות, שמות והרשאות. כל אחד תוכנן לתקופה אחרת ולמטרה אחרת, והמגבלות שלו צצות בדיוק ברגעים כאלה. בשיעור הזה נשווה את אלה שבאמת תפגוש, בלינוקס, ב-Windows, ב-Mac, על דיסק און קי ובענן. בסוף תוכל לבחור אחד למשימה נתונה, ולזהות את התקלות האופייניות של כל אחד.</p>`
  ),
  analogy: t(
    "Filesystems are different ways to run a warehouse. FAT32 is a paper ledger: everyone can read it, but no locks, no safety, and no box over 4 GiB fits through the door. ext4/XFS/NTFS keep a logbook of every shelf change so a power cut doesn't leave the inventory confused (journaling). ZFS/btrfs never move a box in place — they put the new version on an empty shelf and flip the label, so you can photograph the whole warehouse at any moment (snapshots) and every box carries a tamper seal (checksums). NFS and SMB are a phone line to a warehouse across town.",
    "Filesystems הם דרכים שונות לנהל מחסן. FAT32 הוא פנקס נייר: כולם יכולים לקרוא אותו, אבל אין מנעולים, אין בטיחות, ושום קרטון מעל 4 GiB לא עובר בדלת. ext4/XFS/NTFS מנהלים יומן של כל שינוי במדפים, כך שהפסקת חשמל לא משאירה את המלאי מבולבל (journaling). ZFS/btrfs אף פעם לא מזיזים קרטון במקום — הם שמים את הגרסה החדשה על מדף ריק ומחליפים את התווית, אז אפשר לצלם את כל המחסן בכל רגע (snapshots) ולכל קרטון יש חותמת נגד זיופים (checksums). NFS ו-SMB הם קו טלפון למחסן בצד השני של העיר."
  ),
  sections: [
    {
      h: t("The map, and the one difference that matters most", "המפה, וההבדל האחד שהכי חשוב"),
      body: t(
`<p>The table below is a reference, so don't read it cell by cell. Start with three columns: "Max file", which already explains the USB stick, "Crash safety", and "Data checksums". How ext4 and XFS work inside is covered in <a href="#/lesson/fs-filesystems-raid">filesystems and RAID</a>.</p>
<table>
<tr><th>FS</th><th>Max file</th><th>Max volume</th><th>Crash safety</th><th>Snapshots</th><th>Data checksums</th><th>Compression</th><th>Case</th><th>Permissions</th><th>Lives on</th></tr>
<tr><td>FAT32</td><td><strong>4 GiB − 1 B</strong></td><td>2 TiB (older Windows tools format only ≤32 GB)</td><td>None</td><td>No</td><td>No</td><td>No</td><td>Insensitive</td><td>None</td><td>USB sticks, SD cards, UEFI ESP</td></tr>
<tr><td>exFAT</td><td>16 EiB (theoretical)</td><td>128 PiB</td><td>None (no journal)</td><td>No</td><td>No</td><td>No</td><td>Insensitive</td><td>None</td><td>Big USB drives, SDXC, cameras, Mac↔Windows disks</td></tr>
<tr><td>NTFS</td><td>= volume limit</td><td>16 TiB @4 KiB clusters → 256 TiB @64 KiB → 8 PiB @2 MiB</td><td>Metadata journal ($LogFile)</td><td>Via VSS (OS service)</td><td>No</td><td>Per file (LZNT1)</td><td>Insensitive (per-dir option)</td><td>NTFS ACLs</td><td>Windows clients &amp; servers</td></tr>
<tr><td>ReFS</td><td>35 PB</td><td>35 PB</td><td>Allocate-on-write metadata</td><td>Block cloning, VSS</td><td>Metadata always; data opt-in (integrity streams)</td><td>Dedup (+compression in newer Server)</td><td>Insensitive</td><td>NTFS ACLs</td><td>Hyper-V, Storage Spaces Direct, backup repos, Dev Drive</td></tr>
<tr><td>ext4</td><td>16 TiB</td><td>1 EiB</td><td>Journal (data=ordered)</td><td>No (use LVM)</td><td>Metadata only (metadata_csum)</td><td>No</td><td>Sensitive (casefold opt.)</td><td>POSIX + ACLs</td><td>Ubuntu/Debian default</td></tr>
<tr><td>XFS</td><td>8 EiB</td><td>8 EiB</td><td>Metadata journal</td><td>No (reflink copies yes)</td><td>Metadata (CRC)</td><td>No</td><td>Sensitive</td><td>POSIX + ACLs</td><td>RHEL/Amazon Linux default, big files</td></tr>
<tr><td>btrfs</td><td>16 EiB</td><td>16 EiB</td><td>Copy-on-write</td><td>Yes, subvolumes</td><td>Yes (crc32c/xxhash/sha256/blake2)</td><td>zstd/lzo/zlib</td><td>Sensitive</td><td>POSIX + ACLs</td><td>openSUSE/Fedora desktop, Synology</td></tr>
<tr><td>ZFS</td><td>16 EiB</td><td>Practically unlimited (128-bit)</td><td>Copy-on-write + ZIL</td><td>Yes, plus clones and send/receive</td><td>Yes, every block (fletcher4/sha256)</td><td>lz4/zstd</td><td>Sensitive (configurable)</td><td>POSIX/NFSv4 ACLs</td><td>TrueNAS, Proxmox, FreeBSD, backup servers</td></tr>
<tr><td>APFS</td><td>8 EiB</td><td>8 EiB</td><td>Copy-on-write</td><td>Yes (Time Machine, OS updates)</td><td>Metadata only</td><td>Transparent per file</td><td>Insensitive by default</td><td>POSIX + ACLs</td><td>macOS, iOS</td></tr>
</table>
<p>The crash column splits the list into two families. Changing a file takes several separate writes to the disk, so what happens if the power fails between them?</p>
<p>A <strong>journaling</strong> filesystem (ext4, XFS, NTFS) overwrites blocks in place, but first writes the planned metadata change into a log. Metadata is the information about files: names, sizes, locations. After a crash it replays the log in seconds, and the structure is consistent again. The <em>contents</em> of a file may still be half-written.</p>
<p>A <strong>copy-on-write</strong> filesystem, or CoW (ZFS, btrfs, APFS), never overwrites live data. It writes the new version to a free place, and then switches a pointer from old to new in one step. The old version is still whole, so a <strong>snapshot</strong>, a frozen view of the filesystem at one moment, is simply "keep the old pointer". It is instant, and takes no space until the data changes.</p>
<p>CoW has a price. Programs that update small pieces inside big files, such as databases and VM images, end up with files scattered all over the disk. This is why people set <code>recordsize=16K</code> on ZFS for MySQL, or <code>chattr +C</code> (nodatacow) on btrfs folders that hold VMs.</p>
<blockquote>💡 Real world: a <strong>checksum</strong> is a short number calculated from the data, to detect changes. A journaling filesystem trusts the disk. If the disk returns wrong bits, because of age, a firmware bug or a bad cable, ext4 passes the garbage to your application. ZFS checks every block it reads, and if it has a second copy (a mirror or RAID-Z) it silently repairs the bad one. <code>zpool status</code> counts these cases in the CKSUM column.</blockquote>
<p>Now let's look closer at the families, starting with the one on most office computers.</p>`,
`<p>הטבלה הבאה היא טבלה לעיון, אז אל תקרא אותה תא אחרי תא. התחל משלוש עמודות: "קובץ מקסימלי", שכבר מסבירה את הדיסק און קי, "הגנה מקריסה" ו"Checksums למידע". איך ext4 ו-XFS עובדים מבפנים מוסבר בשיעור על <a href="#/lesson/fs-filesystems-raid">filesystems ו-RAID</a>.</p>
<table>
<tr><th>FS</th><th>קובץ מקסימלי</th><th>Volume מקסימלי</th><th>הגנה מקריסה</th><th>Snapshots</th><th>Checksums למידע</th><th>דחיסה</th><th>אותיות גדולות/קטנות</th><th>הרשאות</th><th>איפה חי</th></tr>
<tr><td>FAT32</td><td><strong>4 GiB פחות byte</strong></td><td>2 TiB (כלים ישנים של Windows מפרמטים רק עד 32 GB)</td><td>אין</td><td>לא</td><td>לא</td><td>לא</td><td>Insensitive</td><td>אין</td><td>דיסקים און קי, כרטיסי SD, ה-ESP של UEFI</td></tr>
<tr><td>exFAT</td><td>16 EiB (תיאורטי)</td><td>128 PiB</td><td>אין (בלי journal)</td><td>לא</td><td>לא</td><td>לא</td><td>Insensitive</td><td>אין</td><td>דיסקים חיצוניים גדולים, SDXC, מצלמות, דיסק משותף ל-Mac ול-Windows</td></tr>
<tr><td>NTFS</td><td>= מגבלת ה-volume</td><td>16 TiB ב-clusters של 4 KiB ← 256 TiB ב-64 KiB ← 8 PiB ב-2 MiB</td><td>Journal ל-metadata ($LogFile)</td><td>דרך VSS (שירות של ה-OS)</td><td>לא</td><td>לכל קובץ (LZNT1)</td><td>Insensitive (אפשרות לכל תיקייה)</td><td>NTFS ACLs</td><td>לקוחות ושרתי Windows</td></tr>
<tr><td>ReFS</td><td>35 PB</td><td>35 PB</td><td>Metadata ב-allocate-on-write</td><td>Block cloning, VSS</td><td>Metadata תמיד; מידע לפי בחירה (integrity streams)</td><td>Dedup (ודחיסה בגרסאות Server חדשות)</td><td>Insensitive</td><td>NTFS ACLs</td><td>Hyper-V, Storage Spaces Direct, repositories של גיבוי, Dev Drive</td></tr>
<tr><td>ext4</td><td>16 TiB</td><td>1 EiB</td><td>Journal (data=ordered)</td><td>לא (דרך LVM)</td><td>רק metadata (metadata_csum)</td><td>לא</td><td>Sensitive (אפשרות casefold)</td><td>POSIX + ACLs</td><td>ברירת המחדל ב-Ubuntu/Debian</td></tr>
<tr><td>XFS</td><td>8 EiB</td><td>8 EiB</td><td>Journal ל-metadata</td><td>לא (העתקות reflink כן)</td><td>Metadata (CRC)</td><td>לא</td><td>Sensitive</td><td>POSIX + ACLs</td><td>ברירת המחדל ב-RHEL/Amazon Linux, קבצים גדולים</td></tr>
<tr><td>btrfs</td><td>16 EiB</td><td>16 EiB</td><td>Copy-on-write</td><td>כן, subvolumes</td><td>כן (crc32c/xxhash/sha256/blake2)</td><td>zstd/lzo/zlib</td><td>Sensitive</td><td>POSIX + ACLs</td><td>Desktop של openSUSE/Fedora, Synology</td></tr>
<tr><td>ZFS</td><td>16 EiB</td><td>כמעט בלי גבול (128-bit)</td><td>Copy-on-write + ZIL</td><td>כן, ועוד clones ו-send/receive</td><td>כן, כל block (fletcher4/sha256)</td><td>lz4/zstd</td><td>Sensitive (ניתן לשינוי)</td><td>POSIX/NFSv4 ACLs</td><td>TrueNAS, Proxmox, FreeBSD, שרתי גיבוי</td></tr>
<tr><td>APFS</td><td>8 EiB</td><td>8 EiB</td><td>Copy-on-write</td><td>כן (Time Machine, עדכוני OS)</td><td>רק metadata</td><td>שקופה לכל קובץ</td><td>Insensitive כברירת מחדל</td><td>POSIX + ACLs</td><td>macOS, iOS</td></tr>
</table>
<p>עמודת הקריסה מחלקת את הרשימה לשתי משפחות. שינוי של קובץ דורש כמה כתיבות נפרדות לדיסק, אז מה קורה אם החשמל נופל ביניהן?</p>
<p>Filesystem עם <strong>journaling</strong> (כמו ext4, XFS וגם NTFS) דורס blocks במקום, אבל קודם רושם ביומן את השינוי המתוכנן ב-metadata. Metadata הוא המידע על הקבצים: שמות, גדלים, מיקומים. אחרי קריסה הוא מריץ את היומן תוך שניות, והמבנה שוב עקבי. <em>התוכן</em> של קובץ עדיין יכול להיות חצי כתוב.</p>
<p>Filesystem עם <strong>copy-on-write</strong>, בקיצור CoW (כמו ZFS, btrfs וגם APFS), אף פעם לא דורס מידע חי. הוא כותב את הגרסה החדשה למקום פנוי, ואז מחליף מצביע מהישנה לחדשה בצעד אחד. הגרסה הישנה עדיין שלמה, ולכן <strong>snapshot</strong>, תמונה קפואה של ה-filesystem ברגע אחד, הוא פשוט "שמור את המצביע הישן". הוא מיידי, ולא תופס מקום עד שהמידע משתנה.</p>
<p>ל-CoW יש מחיר. תוכנות שמעדכנות חתיכות קטנות בתוך קבצים גדולים, כמו מסדי נתונים ו-images של VMs, נשארות עם קבצים מפוזרים על כל הדיסק. בגלל זה מגדירים <code>recordsize=16K</code> ב-ZFS עבור MySQL, או <code>chattr +C</code> (כלומר nodatacow) על תיקיות של VMs ב-btrfs.</p>
<blockquote>💡 מהשטח: <strong>checksum</strong> הוא מספר קצר שמחושב מהמידע כדי לגלות שינויים. Filesystem עם journal סומך על הדיסק. אם הדיסק מחזיר bits שגויים, בגלל גיל, באג ב-firmware או כבל תקול, ext4 מעביר את הזבל לאפליקציה שלך. ZFS בודק כל block שהוא קורא, ואם יש לו עותק שני (mirror או RAID-Z) הוא מתקן בשקט את הפגום. הפקודה <code>zpool status</code> סופרת את המקרים האלה בעמודה CKSUM.</blockquote>
<p>עכשיו נסתכל מקרוב על המשפחות, ונתחיל מזו שיושבת על רוב המחשבים במשרד.</p>`
      )
    },
    {
      h: t("Windows: what NTFS keeps about your files, and where ReFS fits", "Windows: מה NTFS שומר על הקבצים שלך, ואיפה ReFS נכנס"),
      body: t(
`<p>In NTFS <em>everything</em> is a file, even the filesystem's own records. The center is the <strong>Master File Table ($MFT)</strong>, with one record, usually 1 KiB, for each file or folder: name, times, permissions, and where the data is. If the file is smaller than ~700 bytes, the data itself fits in the record and takes no other space. Larger files are stored in <strong>clusters</strong>, the smallest unit NTFS allocates, and the record lists the ranges (extents). Other system files you may see mentioned are <code>$LogFile</code> (the journal), <code>$Bitmap</code> (free clusters) and <code>$UsnJrnl</code> (a list of changes that backup and antivirus tools read).</p>
<p>The next commands show the basic sizes of a volume, and then something less known. Look at the second line that <code>dir /r</code> prints for one downloaded file:</p>
<pre>C:\\&gt; fsutil fsinfo ntfsinfo C:
NTFS Version   :                  3.1
Bytes Per Cluster :               4096
Bytes Per FileRecord Segment    : 1024
Mft Valid Data Length :           1.25 GB
Mft Zone Size  :                  200.00 MB

C:\\&gt; dir /r C:\\Users\\me\\Downloads\\setup.exe
     2,481,152 setup.exe
            65 setup.exe:Zone.Identifier:$DATA

PS&gt; Get-Content .\\setup.exe -Stream Zone.Identifier
[ZoneTransfer]
ZoneId=3
HostUrl=https://example.com/setup.exe</pre>
<p>That line is an <strong>Alternate Data Stream (ADS)</strong>: extra named data attached to a file, which a normal <code>dir</code> and Explorer don't show. Here Windows uses it to remember that the file came from the internet (<code>ZoneId=3</code>), and this "Mark of the Web" is what triggers the SmartScreen warning. Malware has used the same trick to hide code in streams such as <code>notes.txt:evil.exe</code>. Streams are lost when you copy to FAT32 or exFAT, and with most kinds of upload.</p>
<p><strong>Permissions</strong> are richer than Linux's basic <code>rwx</code> for owner, group and others. Each file or folder has an ACL, a list of allow and deny entries for users and groups, and folders pass their entries down the tree. <code>icacls</code> prints it:</p>
<pre>C:\\&gt; icacls D:\\Shares\\Finance
D:\\Shares\\Finance CORP\\Finance-RW:(OI)(CI)(M)
                  CORP\\Auditors:(OI)(CI)(RX)
                  BUILTIN\\Administrators:(OI)(CI)(F)
C:\\&gt; icacls D:\\Shares\\Finance /grant "CORP\\Interns:(OI)(CI)(RX)"</pre>
<p>Read each entry as "who: how it is inherited, what is allowed". <code>(OI)(CI)</code> means that files and subfolders inherit it, <code>M</code> is modify, <code>RX</code> is read and execute, and <code>F</code> is full control. The last command adds read access for one more group.</p>
<p>When an NTFS volume is damaged, the repair tool is <strong>chkdsk</strong>. It once meant hours offline, but modern Windows can scan while the volume is in use. The comments show how much each option costs you:</p>
<pre>chkdsk C: /scan        &lt;- online scan, volume stays in use
chkdsk C: /spotfix     &lt;- fix the issues found, seconds of downtime
chkdsk D: /f           &lt;- full offline fix (dismounts D:)
chkdsk D: /r           &lt;- /f + scan every sector for bad blocks (hours on big HDDs)</pre>
<p>Start with <code>/scan</code> and go down the list only if you must.</p>
<p><strong>ReFS</strong> (Resilient File System) is Microsoft's answer to ZFS-style safety. It keeps checksums for metadata, and optionally for data (integrity streams), and repairs itself from a Storage Spaces mirror. It also has <strong>block cloning</strong>: a copy of a 1 TB virtual disk, or a full backup built by Veeam, takes seconds because both files share the same blocks. The limits: you can't boot Windows Server from it, and it lacks NTFS features such as EFS encryption and disk quotas. Use it for Hyper-V and Storage Spaces Direct (S2D) volumes and for backup storage, and NTFS for the OS and ordinary file servers.</p>
<blockquote>⚠️ Production tip: an NTFS volume with 4 KiB clusters can't grow past 16 TiB, because it can count only <code>2^32 clusters × 4 KiB</code>. You can't change the cluster size without reformatting. If a file server might grow, choose 64 KiB clusters on the first day.</blockquote>
<p>NTFS is at home on Windows. What do you use when a disk has to travel between systems?</p>`,
`<p>ב-NTFS <em>הכול</em> הוא קובץ, גם הרישומים של ה-filesystem עצמו. המרכז הוא <strong>Master File Table ($MFT)</strong>, עם רשומה אחת, בדרך כלל של 1 KiB, לכל קובץ או תיקייה: שם, זמנים, הרשאות, ואיפה המידע נמצא. אם הקובץ קטן מ-700 bytes בערך, המידע עצמו נכנס לרשומה ולא תופס מקום נוסף. קבצים גדולים יותר נשמרים <strong>ב-clusters</strong>, היחידה הקטנה ביותר ש-NTFS מקצה, והרשומה מחזיקה את רשימת הטווחים (extents). קבצי מערכת נוספים שאולי תראה: <code>$LogFile</code> (ה-journal), <code>$Bitmap</code> (clusters פנויים) וגם <code>$UsnJrnl</code> (יומן שינויים שכלי גיבוי ואנטי-וירוס קוראים).</p>
<p>הפקודות הבאות מראות את הגדלים הבסיסיים של volume, ואחריהם משהו פחות מוכר. הסתכל על השורה השנייה ש-<code>dir /r</code> מדפיס לקובץ אחד שהורד:</p>
<pre>C:\\&gt; fsutil fsinfo ntfsinfo C:
NTFS Version   :                  3.1
Bytes Per Cluster :               4096
Bytes Per FileRecord Segment    : 1024
Mft Valid Data Length :           1.25 GB
Mft Zone Size  :                  200.00 MB

C:\\&gt; dir /r C:\\Users\\me\\Downloads\\setup.exe
     2,481,152 setup.exe
            65 setup.exe:Zone.Identifier:$DATA

PS&gt; Get-Content .\\setup.exe -Stream Zone.Identifier
[ZoneTransfer]
ZoneId=3
HostUrl=https://example.com/setup.exe</pre>
<p>השורה הזאת היא <strong>Alternate Data Stream (ADS)</strong>: מידע נוסף עם שם משלו שמחובר לקובץ, ו-<code>dir</code> רגיל וה-Explorer לא מראים אותו. כאן Windows משתמש בו כדי לזכור שהקובץ הגיע מהאינטרנט (<code>ZoneId=3</code>), וה-"Mark of the Web" הזה הוא מה שמפעיל את האזהרה של SmartScreen. גם malware השתמש בטריק הזה, והחביא קוד ב-streams כמו <code>notes.txt:evil.exe</code>. ה-streams הולכים לאיבוד כשמעתיקים ל-FAT32 או ל-exFAT, וברוב סוגי ההעלאה לרשת.</p>
<p><strong>ההרשאות</strong> עשירות יותר מה-<code>rwx</code> הבסיסי של לינוקס לבעלים, לקבוצה ולאחרים. לכל קובץ או תיקייה יש ACL, רשימה של כניסות allow ו-deny למשתמשים ולקבוצות, ותיקיות מורישות את הכניסות שלהן במורד העץ. הפקודה <code>icacls</code> מדפיסה אותה:</p>
<pre>C:\\&gt; icacls D:\\Shares\\Finance
D:\\Shares\\Finance CORP\\Finance-RW:(OI)(CI)(M)
                  CORP\\Auditors:(OI)(CI)(RX)
                  BUILTIN\\Administrators:(OI)(CI)(F)
C:\\&gt; icacls D:\\Shares\\Finance /grant "CORP\\Interns:(OI)(CI)(RX)"</pre>
<p>קרא כל כניסה כ"מי: איך זה עובר בירושה, ומה מותר". <code>(OI)(CI)</code> אומר שקבצים ותתי-תיקיות יורשים אותה, <code>M</code> הוא modify, <code>RX</code> הוא קריאה והרצה, ו-<code>F</code> הוא שליטה מלאה. הפקודה האחרונה מוסיפה הרשאת קריאה לעוד קבוצה.</p>
<p>כש-volume של NTFS נפגע, כלי התיקון הוא <strong>chkdsk</strong>. פעם הוא דרש שעות של השבתה, אבל Windows מודרני יודע לסרוק בזמן שה-volume בשימוש. ההערות מראות כמה כל אפשרות עולה לך:</p>
<pre>chkdsk C: /scan        &lt;- online scan, volume stays in use
chkdsk C: /spotfix     &lt;- fix the issues found, seconds of downtime
chkdsk D: /f           &lt;- full offline fix (dismounts D:)
chkdsk D: /r           &lt;- /f + scan every sector for bad blocks (hours on big HDDs)</pre>
<p>התחל מ-<code>/scan</code>, ורד ברשימה רק אם אין ברירה.</p>
<p><strong>ReFS</strong> (ראשי תיבות של Resilient File System) היא התשובה של Microsoft לבטיחות בסגנון ZFS. היא שומרת checksums ל-metadata, ואם מפעילים integrity streams גם למידע, ומתקנת את עצמה מתוך mirror של Storage Spaces. יש בה גם <strong>block cloning</strong>: עותק של דיסק וירטואלי של 1 TB, או גיבוי מלא ש-Veeam בונה, לוקחים שניות, כי שני הקבצים חולקים אותם blocks. המגבלות: אי אפשר לעשות boot ל-Windows Server מתוכה, וחסרות בה יכולות של NTFS כמו הצפנת EFS ו-disk quotas. היא מתאימה ל-volumes של Hyper-V ושל Storage Spaces Direct (S2D) ולאחסון גיבויים, ו-NTFS מתאים למערכת ההפעלה ולשרתי קבצים רגילים.</p>
<blockquote>⚠️ טיפ לפרודקשן: volume של NTFS עם clusters של 4 KiB לא יכול לגדול מעבר ל-16 TiB, כי הוא יודע לספור רק <code>2^32 clusters × 4 KiB</code>. אי אפשר לשנות את גודל ה-cluster בלי לפרמט מחדש. אם שרת קבצים עלול לגדול, בחר clusters של 64 KiB מהיום הראשון.</blockquote>
<p>NTFS מרגיש בבית ב-Windows. במה משתמשים כשדיסק צריך לעבור בין מערכות?</p>`
      )
    },
    {
      h: t("The USB stick: FAT32, exFAT, and reading Windows disks on Linux", "הדיסק און קי: FAT32, exFAT, וקריאת דיסקים של Windows בלינוקס"),
      body: t(
`<p><strong>FAT32</strong> is old, and it survives because everything can read it: TVs, car stereos, and the firmware that starts your computer (on UEFI machines the boot partition <em>must</em> be FAT). But it stores each file's size in a 32-bit field. The largest number that fits is 4,294,967,295, so the largest file is <strong>4 GiB − 1 byte</strong>, no matter how much space is free.</p>
<p>That is the error from the opening. Here it is on Linux. Notice <code>vfat</code> in the FSTYPE column, which gives it away before you even try:</p>
<pre>$ lsblk -f /dev/sdb
NAME   FSTYPE LABEL   UUID      MOUNTPOINTS
sdb1   vfat   KINGSTON 1A2B-3C4D /media/me/KINGSTON
$ cp ubuntu-24.04-desktop-amd64.iso /media/me/KINGSTON/
cp: error writing '/media/me/KINGSTON/ubuntu-24.04-desktop-amd64.iso': File too large
$ sudo umount /dev/sdb1 &amp;&amp; sudo mkfs.exfat -L KINGSTON /dev/sdb1</pre>
<p>The last command is the fix: format the stick as <strong>exFAT</strong>, which has no practical limit on file size and works on Windows, macOS and Linux 5.7+. Formatting erases the stick, so copy its contents first. If you can't format it, split the file.</p>
<p>Neither format has a journal or permissions. Pull the stick out in the middle of a write and you can damage the table that says where files are, and anyone who holds it can read everything. That is fine for moving files, and wrong for keeping anything you care about.</p>
<p>Sometimes the disk that arrives is NTFS: a broken Windows machine to rescue, or a colleague's external drive. Linux can mount it. Try the first command, and use the read-only one if the disk is reported as unclean:</p>
<pre># Kernel driver (Linux 5.15+), fast, read-write
$ sudo mount -t ntfs3 -o uid=1000,gid=1000,iocharset=utf8 /dev/sdc2 /mnt/win
# Older systems: FUSE driver
$ sudo mount -t ntfs-3g /dev/sdc2 /mnt/win
# "The disk contains an unclean file system (0, 0)" / "hibernated":
$ sudo mount -t ntfs3 -o ro /dev/sdc2 /mnt/win       # read-only is always safe
$ sudo ntfsfix -d /dev/sdc2                           # clears dirty flag; real repair = chkdsk on Windows</pre>
<p>Why unclean? Windows "Fast Startup" doesn't really shut down, it hibernates, and leaves the volume half open. Writing to it from Linux at that point can corrupt it. Turn Fast Startup off on machines with two systems, or mount read-only.</p>
<blockquote>💡 Real world: upper and lower case also differ between systems. A git repo with both <code>Readme.md</code> and <code>README.md</code> works on Linux, where they are two files. On a default Mac or Windows they are the same name, and one silently replaces the other. The reverse is common too: <code>import "./Utils"</code> works on the Mac and fails in the Linux CI.</blockquote>
<p>Carrying a disk around is one way to share files. The other is to leave them on a server.</p>`,
`<p><strong>FAT32</strong> ישן, והוא שורד כי הכול יודע לקרוא אותו: טלוויזיות, מערכות שמע ברכב, וה-firmware שמעלה את המחשב (במכונות UEFI מחיצת ה-boot <em>חייבת</em> להיות FAT). אבל הוא שומר את הגודל של כל קובץ בשדה של 32 bits. המספר הגדול ביותר שנכנס שם הוא 4,294,967,295, ולכן הקובץ הגדול ביותר הוא <strong>4 GiB פחות byte אחד</strong>, לא משנה כמה מקום פנוי.</p>
<p>זו השגיאה מהפתיחה. הנה היא בלינוקס. שים לב ל-<code>vfat</code> בעמודה FSTYPE, שמגלה את הבעיה עוד לפני שמנסים:</p>
<pre>$ lsblk -f /dev/sdb
NAME   FSTYPE LABEL   UUID      MOUNTPOINTS
sdb1   vfat   KINGSTON 1A2B-3C4D /media/me/KINGSTON
$ cp ubuntu-24.04-desktop-amd64.iso /media/me/KINGSTON/
cp: error writing '/media/me/KINGSTON/ubuntu-24.04-desktop-amd64.iso': File too large
$ sudo umount /dev/sdb1 &amp;&amp; sudo mkfs.exfat -L KINGSTON /dev/sdb1</pre>
<p>הפקודה האחרונה היא התיקון: לפרמט <strong>ל-exFAT</strong>, שאין לו מגבלה מעשית על גודל קובץ והוא עובד ב-Windows, ב-macOS ובלינוקס מגרסה 5.7. הפירמוט מוחק את הדיסק, אז העתק קודם את מה שיש עליו. אם אי אפשר לפרמט, פצל את הקובץ.</p>
<p>לשניהם אין journal ואין הרשאות. שלוף את הדיסק באמצע כתיבה, ואתה עלול לפגוע בטבלה שאומרת איפה הקבצים נמצאים. ומי שמחזיק אותו ביד יכול לקרוא הכול. זה בסדר להעברת קבצים, ולא נכון לשמירה של משהו שחשוב לך.</p>
<p>לפעמים הדיסק שמגיע הוא NTFS: מכונת Windows מקולקלת שצריך לחלץ ממנה מידע, או כונן חיצוני של קולגה. לינוקס יודע לעשות לו mount. נסה את הפקודה הראשונה, והשתמש בזו של קריאה בלבד אם הדיסק מדווח כ-unclean:</p>
<pre># Kernel driver (Linux 5.15+), fast, read-write
$ sudo mount -t ntfs3 -o uid=1000,gid=1000,iocharset=utf8 /dev/sdc2 /mnt/win
# Older systems: FUSE driver
$ sudo mount -t ntfs-3g /dev/sdc2 /mnt/win
# "The disk contains an unclean file system (0, 0)" / "hibernated":
$ sudo mount -t ntfs3 -o ro /dev/sdc2 /mnt/win       # read-only is always safe
$ sudo ntfsfix -d /dev/sdc2                           # clears dirty flag; real repair = chkdsk on Windows</pre>
<p>למה unclean? ה-"Fast Startup" של Windows לא באמת מכבה את המחשב אלא עושה hibernation, ומשאיר את ה-volume חצי פתוח. כתיבה אליו מלינוקס במצב הזה יכולה להשחית אותו. כבה את Fast Startup במכונות עם שתי מערכות, או עשה mount לקריאה בלבד.</p>
<blockquote>💡 מהשטח: גם אותיות גדולות וקטנות מתנהגות אחרת בין מערכות. Repo של git עם <code>Readme.md</code> וגם <code>README.md</code> עובד בלינוקס, כי שם אלה שני קבצים. ב-Mac או ב-Windows בהגדרות רגילות זה אותו שם, ואחד מחליף את השני בשקט. גם ההפך נפוץ: <code>import "./Utils"</code> עובד ב-Mac ונכשל ב-CI של לינוקס.</blockquote>
<p>להסתובב עם דיסק זו דרך אחת לשתף קבצים. הדרך השנייה היא להשאיר אותם על שרת.</p>`
      )
    },
    {
      h: t("Files over the network: NFS, SMB and the cloud services", "קבצים דרך הרשת: NFS, SMB ושירותי הענן"),
      body: t(
`<p>A network filesystem looks like a normal folder, but every operation is a message to a server. Two protocols share this world: <strong>NFS</strong>, which grew up on Unix and Linux, and <strong>SMB</strong>, which grew up on Windows. The row to read carefully is "Auth", how the server knows who you are:</p>
<table>
<tr><th></th><th>NFSv3</th><th>NFSv4.x</th><th>SMB 3.x (CIFS = old SMB1 dialect)</th></tr>
<tr><td>Home turf</td><td>Unix/Linux</td><td>Unix/Linux, cloud file services</td><td>Windows, macOS, NAS; Linux via cifs</td></tr>
<tr><td>State</td><td>Stateless server (locks via separate NLM)</td><td>Stateful: opens, locks, leases, delegations</td><td>Stateful sessions, oplocks/leases</td></tr>
<tr><td>Ports</td><td>2049 + rpcbind 111 + mountd/lockd (dynamic)</td><td>Just TCP 2049</td><td>TCP 445</td></tr>
<tr><td>Auth</td><td>AUTH_SYS: <strong>trusts the client's UID</strong></td><td>AUTH_SYS or Kerberos (krb5/krb5i/krb5p)</td><td>NTLM / Kerberos via Active Directory</td></tr>
<tr><td>Permissions</td><td>POSIX mode bits</td><td>POSIX + NFSv4 ACLs</td><td>NTFS ACLs</td></tr>
<tr><td>Encryption in transit</td><td>No</td><td>krb5p, or TLS (on EFS, through efs-utils)</td><td>SMB 3 encryption (AES-GCM)</td></tr>
</table>
<p>With AUTH_SYS, the common NFS setting, the server believes whatever user number (UID) the client sends. Whoever has root on any machine that can reach the share can pretend to be any user and read their files. Only root itself is stopped, by <code>root_squash</code>, which turns it into <code>nobody</code>. So limit NFS exports to specific subnets, and use Kerberos where it matters. On the Windows side, disable <strong>SMB1</strong> everywhere: EternalBlue and WannaCry (2017) spread through it.</p>
<p>Here is how both are mounted from Linux. In the NFS command look for <code>hard</code>, and in the SMB one see that the password sits in a separate file:</p>
<pre># NFS (EFS-style options)
$ sudo mount -t nfs4 -o nfsvers=4.1,rsize=1048576,wsize=1048576,hard,timeo=600,retrans=2,noresvport \\
    fs-0abc123.efs.eu-west-1.amazonaws.com:/ /mnt/efs
# SMB share from Linux
$ cat /root/.smbcred
username=svc-backup
password=********
domain=CORP
$ sudo mount -t cifs //fs01.corp.local/finance /mnt/finance \\
    -o credentials=/root/.smbcred,vers=3.1.1,seal,uid=1000,gid=1000,file_mode=0640,dir_mode=0750
# /etc/fstab — _netdev waits for network, nofail keeps boot alive
//fs01.corp.local/finance  /mnt/finance  cifs  credentials=/root/.smbcred,vers=3.1.1,_netdev,nofail  0 0</pre>
<p><code>hard</code> decides what happens when the server disappears. Processes wait until it returns, instead of getting an I/O error. This protects your data, but a dead NFS server can freeze even <code>df</code> and your monitoring. The alternative, <code>soft</code>, returns errors, and should never be used for anything that writes. In the last line, <code>nofail</code> lets the machine boot even when the share is missing.</p>
<p>In the cloud you rarely run such a server yourself. Find your need on the left and your provider on top:</p>
<table>
<tr><th>Need</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Linux shared FS (NFS)</td><td>EFS (NFSv4.1, multi-AZ, elastic)</td><td>Azure Files NFS (premium), Azure NetApp Files</td><td>Filestore</td></tr>
<tr><td>Windows shares (SMB + AD)</td><td>FSx for Windows File Server</td><td>Azure Files (SMB)</td><td>Google Cloud NetApp Volumes (SMB)</td></tr>
<tr><td>HPC / ML scratch</td><td>FSx for Lustre</td><td>Azure Managed Lustre</td><td>Managed Lustre / Parallelstore</td></tr>
<tr><td>NFS + SMB + iSCSI, snapshots, enterprise</td><td>FSx for NetApp ONTAP, FSx for OpenZFS</td><td>Azure NetApp Files</td><td>Google Cloud NetApp Volumes</td></tr>
</table>
<blockquote>⚠️ Production tip: network filesystems are slow with many small files, because every <code>stat()</code>, a question about one file, is a round trip. <code>npm install</code>, <code>git status</code> or a PHP application with 50,000 files can be 10-50× slower on EFS than on a local disk. Put code and dependencies in the image and keep NFS for shared data such as uploads and models. For throughput, use larger files and the <code>nconnect=</code> option.</blockquote>
<p>You now know the candidates. How do you choose?</p>`,
`<p>Filesystem ברשת נראה כמו תיקייה רגילה, אבל כל פעולה היא הודעה לשרת. שני פרוטוקולים מתחלקים בעולם הזה: <strong>NFS</strong>, שגדל ב-Unix ובלינוקס, <strong>ו-SMB</strong>, שגדל ב-Windows. השורה שכדאי לקרוא בזהירות היא "אימות", איך השרת יודע מי אתה:</p>
<table>
<tr><th></th><th>NFSv3</th><th>NFSv4.x</th><th>SMB 3.x (CIFS = הדיאלקט הישן SMB1)</th></tr>
<tr><td>מגרש ביתי</td><td>Unix/Linux</td><td>Unix/Linux, שירותי קבצים בענן</td><td>Windows, macOS, NAS; לינוקס דרך cifs</td></tr>
<tr><td>State</td><td>שרת stateless (נעילות דרך NLM נפרד)</td><td>Stateful: opens, locks, leases, delegations</td><td>Sessions עם state, oplocks/leases</td></tr>
<tr><td>פורטים</td><td>2049 ועוד rpcbind 111 ו-mountd/lockd (דינמיים)</td><td>רק TCP 2049</td><td>TCP 445</td></tr>
<tr><td>אימות</td><td>AUTH_SYS: <strong>סומך על ה-UID שהלקוח מצהיר</strong></td><td>AUTH_SYS או Kerberos (krb5/krb5i/krb5p)</td><td>NTLM / Kerberos דרך Active Directory</td></tr>
<tr><td>הרשאות</td><td>POSIX mode bits</td><td>POSIX ועוד NFSv4 ACLs</td><td>NTFS ACLs</td></tr>
<tr><td>הצפנה בתעבורה</td><td>אין</td><td>krb5p, או TLS (ב-EFS, דרך efs-utils)</td><td>הצפנת SMB 3 (AES-GCM)</td></tr>
</table>
<p>עם AUTH_SYS, ההגדרה הנפוצה ב-NFS, השרת מאמין לכל מספר משתמש (UID) שהלקוח שולח. מי שיש לו root על מכונה כלשהי שמגיעה ל-share יכול להתחזות לכל משתמש ולקרוא את הקבצים שלו. רק root עצמו נעצר, על ידי <code>root_squash</code> שהופך אותו ל-<code>nobody</code>. לכן הגבל את ה-exports של NFS ל-subnets מסוימים, והשתמש ב-Kerberos איפה שזה חשוב. בצד של Windows, כבה את <strong>SMB1</strong> בכל מקום: EternalBlue ו-WannaCry (2017) התפשטו דרכו.</p>
<p>ככה עושים mount לשניהם מלינוקס. בפקודה של NFS חפש את <code>hard</code>, ובזו של SMB ראה שהסיסמה יושבת בקובץ נפרד:</p>
<pre># NFS (EFS-style options)
$ sudo mount -t nfs4 -o nfsvers=4.1,rsize=1048576,wsize=1048576,hard,timeo=600,retrans=2,noresvport \\
    fs-0abc123.efs.eu-west-1.amazonaws.com:/ /mnt/efs
# SMB share from Linux
$ cat /root/.smbcred
username=svc-backup
password=********
domain=CORP
$ sudo mount -t cifs //fs01.corp.local/finance /mnt/finance \\
    -o credentials=/root/.smbcred,vers=3.1.1,seal,uid=1000,gid=1000,file_mode=0640,dir_mode=0750
# /etc/fstab — _netdev waits for network, nofail keeps boot alive
//fs01.corp.local/finance  /mnt/finance  cifs  credentials=/root/.smbcred,vers=3.1.1,_netdev,nofail  0 0</pre>
<p><code>hard</code> קובע מה קורה כשהשרת נעלם. תהליכים מחכים עד שהוא חוזר, במקום לקבל שגיאת I/O. זה מגן על המידע שלך, אבל שרת NFS מת יכול להקפיא אפילו את <code>df</code> ואת הניטור. החלופה, <code>soft</code>, מחזירה שגיאות, ואסור להשתמש בה לשום דבר שכותב. בשורה האחרונה, <code>nofail</code> מאפשר למכונה לעלות גם כשה-share חסר.</p>
<p>בענן כמעט לא מריצים שרת כזה לבד. מצא את הצורך שלך בעמודה הראשונה ואת הספק שלך למעלה:</p>
<table>
<tr><th>צורך</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>FS משותף ללינוקס (NFS)</td><td>EFS (NFSv4.1, multi-AZ, אלסטי)</td><td>Azure Files NFS (premium), Azure NetApp Files</td><td>Filestore</td></tr>
<tr><td>Shares של Windows (SMB + AD)</td><td>FSx for Windows File Server</td><td>Azure Files (SMB)</td><td>Google Cloud NetApp Volumes (SMB)</td></tr>
<tr><td>HPC / scratch ל-ML</td><td>FSx for Lustre</td><td>Azure Managed Lustre</td><td>Managed Lustre / Parallelstore</td></tr>
<tr><td>NFS + SMB + iSCSI, snapshots, enterprise</td><td>FSx for NetApp ONTAP, FSx for OpenZFS</td><td>Azure NetApp Files</td><td>Google Cloud NetApp Volumes</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: filesystems ברשת איטיים כשיש הרבה קבצים קטנים, כי כל <code>stat()</code>, שאלה על קובץ אחד, היא round trip. <code>npm install</code>, <code>git status</code> או אפליקציית PHP עם 50,000 קבצים יכולים להיות איטיים על EFS פי 10 עד 50 מאשר על דיסק מקומי. הכנס קוד ו-dependencies לתוך ה-image, והשאר את NFS למידע משותף כמו uploads ומודלים. בשביל throughput השתמש בקבצים גדולים יותר ובאפשרות <code>nconnect=</code>.</blockquote>
<p>עכשיו אתה מכיר את המועמדים. איך בוחרים?</p>`
      )
    },
    {
      h: t("Choosing one, and checking what you already have", "לבחור אחד, ולבדוק מה כבר יש לך"),
      body: t(
`<p>In most cases the operating system's default is the right answer, and you need a reason to change it. The table lists the reasons. Find your situation on the left:</p>
<table>
<tr><th>Situation</th><th>Pick</th><th>Why</th></tr>
<tr><td>Linux server, general purpose, small/medium volumes</td><td>ext4</td><td>Boring, battle-tested, can shrink offline, every tool knows it</td></tr>
<tr><td>Linux, big files, parallel IO, large volumes, RHEL family</td><td>XFS</td><td>Scales with allocation groups, dynamic inodes; just never needs to shrink</td></tr>
<tr><td>Database on Linux</td><td>XFS or ext4 (noatime)</td><td>Predictable latency; the DB does its own checksums and WAL</td></tr>
<tr><td>NAS / backup server / you want snapshots + bit-rot protection</td><td>ZFS (RAID-Z2/mirrors)</td><td>End-to-end checksums, self-heal, snapshots, send/receive replication</td></tr>
<tr><td>Linux desktop with rollback on updates</td><td>btrfs</td><td>Cheap subvolume snapshots (snapper); avoid its RAID 5/6</td></tr>
<tr><td>Windows server / file shares</td><td>NTFS (64 KiB clusters on data volumes)</td><td>ACLs, AD integration, every Windows tool</td></tr>
<tr><td>Hyper-V, S2D, Veeam repository</td><td>ReFS</td><td>Block cloning, integrity streams</td></tr>
<tr><td>USB stick shared across OSes, files &gt; 4 GiB</td><td>exFAT</td><td>Universal, no 4 GiB limit</td></tr>
<tr><td>UEFI boot partition, ancient devices</td><td>FAT32</td><td>Required by the spec / only thing they read</td></tr>
<tr><td>Kubernetes pods sharing files across nodes</td><td>EFS / Azure Files / Filestore via CSI (RWX)</td><td>Block volumes are RWO — one node at a time</td></tr>
</table>
<p>Two notes on it. XFS can't really be shrunk, so choose it when you know the volume will only grow. And in the last row, RWX (many nodes may write) needs a network filesystem, because an ordinary cloud disk is RWO, attached to one node at a time.</p>
<p>On an existing machine, first ask what is there. The Type column of <code>df -Th</code> answers for every mount, and <code>findmnt</code> shows its options:</p>
<pre>$ df -Th
Filesystem     Type   Size  Used Avail Use% Mounted on
/dev/nvme0n1p1 xfs     50G   12G   39G  24% /
/dev/nvme1n1   ext4   492G  201G  266G  44% /var/lib/postgresql
fs-0abc.efs... nfs4   8.0E  1.2T  8.0E   1% /mnt/efs
//fs01/finance cifs   2.0T  1.1T  0.9T  55% /mnt/finance
$ findmnt -no OPTIONS /var/lib/postgresql
rw,noatime,errors=remount-ro
$ sudo zpool status -x
all pools are healthy</pre>
<p>Four mounts and four different filesystems on one server is normal. EFS reports a size of 8.0 EiB because it grows as you write, so an alert on "percent used" means nothing there; alert on its size and cost instead. The option <code>errors=remount-ro</code> on the ext4 volume means that when the kernel finds damage, it makes the filesystem read-only. If your application suddenly can't write, check <code>dmesg</code> for this.</p>
<p>So the USB stick in the opening was never full. It was FAT32, and one look at the type would have told you. That is the habit to keep: when a disk behaves strangely, check which filesystem is on it and recall its limits before you blame the hardware. To go deeper into the disk underneath, read <a href="#/lesson/disks-hdd-ssd-nvme">disks inside</a>, and to protect it from failure, <a href="#/lesson/raid-levels-deep">RAID levels</a>.</p>`,
`<p>ברוב המקרים ברירת המחדל של מערכת ההפעלה היא התשובה הנכונה, וצריך סיבה כדי לשנות אותה. הטבלה מרכזת את הסיבות. מצא את המצב שלך בעמודה הראשונה:</p>
<table>
<tr><th>מצב</th><th>בחירה</th><th>למה</th></tr>
<tr><td>שרת לינוקס, שימוש כללי, volumes קטנים/בינוניים</td><td>ext4</td><td>משעמם, מוכח בקרב, אפשר לכווץ offline, כל כלי מכיר אותו</td></tr>
<tr><td>לינוקס, קבצים גדולים, IO מקבילי, volumes גדולים, משפחת RHEL</td><td>XFS</td><td>גדל עם allocation groups, inodes דינמיים; רק שלעולם לא תצטרך לכווץ</td></tr>
<tr><td>Database על לינוקס</td><td>XFS או ext4 (noatime)</td><td>Latency צפוי; ה-DB עושה checksums ו-WAL בעצמו</td></tr>
<tr><td>NAS / שרת גיבוי / רוצים snapshots והגנה מ-bit rot</td><td>ZFS (RAID-Z2/mirrors)</td><td>Checksums מקצה לקצה, ריפוי עצמי, snapshots, שכפול עם send/receive</td></tr>
<tr><td>Desktop לינוקס עם rollback לעדכונים</td><td>btrfs</td><td>Snapshots זולים של subvolumes (snapper); להתרחק מ-RAID 5/6 שלו</td></tr>
<tr><td>שרת Windows / shares של קבצים</td><td>NTFS (clusters של 64 KiB ב-volumes של מידע)</td><td>ACLs, אינטגרציה עם AD, כל כלי של Windows</td></tr>
<tr><td>Hyper-V, S2D, repository של Veeam</td><td>ReFS</td><td>Block cloning, integrity streams</td></tr>
<tr><td>דיסק און קי שעובר בין מערכות, קבצים מעל 4 GiB</td><td>exFAT</td><td>אוניברסלי, בלי מגבלת 4 GiB</td></tr>
<tr><td>מחיצת boot של UEFI, מכשירים עתיקים</td><td>FAT32</td><td>נדרש לפי התקן / הדבר היחיד שהם קוראים</td></tr>
<tr><td>Pods ב-Kubernetes שחולקים קבצים בין nodes</td><td>EFS / Azure Files / Filestore דרך CSI (RWX)</td><td>Block volumes הם RWO — node אחד בכל פעם</td></tr>
</table>
<p>שתי הערות עליה. את XFS אי אפשר באמת לכווץ, אז בחר בו כשאתה יודע שה-volume רק יגדל. ובשורה האחרונה, RWX (הרבה nodes יכולים לכתוב) דורש filesystem ברשת, כי דיסק רגיל בענן הוא RWO, כלומר מחובר ל-node אחד בכל פעם.</p>
<p>במכונה קיימת, שאל קודם מה יש בה. העמודה Type של <code>df -Th</code> עונה לכל mount, ו-<code>findmnt</code> מראה את האפשרויות שלו:</p>
<pre>$ df -Th
Filesystem     Type   Size  Used Avail Use% Mounted on
/dev/nvme0n1p1 xfs     50G   12G   39G  24% /
/dev/nvme1n1   ext4   492G  201G  266G  44% /var/lib/postgresql
fs-0abc.efs... nfs4   8.0E  1.2T  8.0E   1% /mnt/efs
//fs01/finance cifs   2.0T  1.1T  0.9T  55% /mnt/finance
$ findmnt -no OPTIONS /var/lib/postgresql
rw,noatime,errors=remount-ro
$ sudo zpool status -x
all pools are healthy</pre>
<p>ארבעה mounts וארבעה filesystems שונים על שרת אחד זה מצב רגיל. EFS מדווח על גודל של 8.0 EiB כי הוא גדל תוך כדי כתיבה, ולכן התראה על "אחוז בשימוש" לא אומרת שם כלום; הגדר התראה על הגודל ועל העלות שלו. האפשרות <code>errors=remount-ro</code> ב-volume של ext4 אומרת שכשה-kernel מוצא נזק, הוא מעביר את ה-filesystem לקריאה בלבד. אם האפליקציה פתאום לא מצליחה לכתוב, חפש את זה ב-<code>dmesg</code>.</p>
<p>כלומר הדיסק און קי מהפתיחה אף פעם לא היה מלא. הוא היה FAT32, ומבט אחד על הסוג היה מגלה את זה. זה ההרגל שכדאי לשמור: כשדיסק מתנהג מוזר, בדוק איזה filesystem יש עליו והיזכר במגבלות שלו לפני שאתה מאשים את החומרה. כדי להעמיק בדיסק שמתחת, קרא את <a href="#/lesson/disks-hdd-ssd-nvme">דיסקים מבפנים</a>, וכדי להגן עליו מכשל, את <a href="#/lesson/raid-levels-deep">רמות RAID</a>.</p>`
      )
    }
  ],
  diagram: `JOURNALING (ext4, XFS, NTFS)                 COPY-ON-WRITE (ZFS, btrfs, APFS, ReFS)
 1. write intent -> journal                     1. write new data block D'  (old D untouched)
 2. overwrite blocks in place                   2. write new parent pointing to D'
 3. mark journal entry done                     3. atomically swap root:  root_old -> root_new
 crash? replay journal (seconds)                crash? old root still valid. snapshot = keep root_old

 FAT32 file size field: 32 bits -> max 2^32 - 1 bytes = 4 GiB - 1

 Local FS:   app -> syscall -> FS -> block device                      (~0.1 ms on NVMe)
 Network FS: app -> syscall -> NFS/SMB client -> TCP 2049/445 -> server FS -> disk   (+0.5-5 ms per op)`,
  handsOn: [
    { cmd: "df -Th && lsblk -f", what: t("See every mounted filesystem type, size and UUID on the machine.", "רואה את סוג, גודל ו-UUID של כל filesystem שמחובר למכונה.") },
    { cmd: "truncate -s 5G big.bin && cp big.bin /media/$USER/USBSTICK/", what: t("Reproduce the FAT32 4 GiB limit on a FAT-formatted stick: 'File too large'.", "משחזר את מגבלת ה-4 GiB של FAT32 על דיסק און קי מפורמט FAT: 'File too large'.") },
    { cmd: "Get-Item .\\setup.exe -Stream * ; icacls C:\\Data", what: t("On Windows (PowerShell): list a file's alternate data streams and the folder's ACL.", "ב-Windows (PowerShell): מציג את ה-alternate data streams של קובץ ואת ה-ACL של תיקייה.") },
    { cmd: "sudo mount -t cifs //server/share /mnt/share -o credentials=/root/.smbcred,vers=3.1.1 && findmnt /mnt/share", what: t("Mount an SMB share from Linux with SMB 3.1.1 and check the active mount options.", "עושה mount ל-share של SMB מלינוקס עם SMB 3.1.1 ובודק את אפשרויות ה-mount הפעילות.") },
    { cmd: "nfsstat -m && mountstats /mnt/efs | head -40", what: t("Inspect NFS mount options and per-operation latency (GETATTR/LOOKUP counts show metadata pain).", "בודק אפשרויות mount של NFS ו-latency לכל פעולה (כמויות GETATTR/LOOKUP חושפות את כאב ה-metadata).") }
  ],
  mnemonic: t(
    "Journal = diary before you edit; CoW = never erase, just re-point. FAT32 = 4 GiB door. NFS trusts your UID, SMB trusts your AD.",
    "Journal = יומן לפני שעורכים; CoW = אף פעם לא מוחקים, רק מפנים מחדש. FAT32 = דלת של 4 GiB. NFS סומך על ה-UID שלך, SMB סומך על ה-AD שלך."
  ),
  pitfalls: [
    t("Formatting a big external drive as FAT32 for compatibility, then failing on the first file over 4 GiB. Use exFAT.", "לפרמט דיסק חיצוני גדול ל-FAT32 בשביל תאימות, ואז להיכשל בקובץ הראשון מעל 4 GiB. תשתמש ב-exFAT."),
    t("Creating an NTFS data volume with 4 KiB clusters that later needs to grow beyond 16 TiB — you must reformat.", "ליצור volume מידע של NTFS עם clusters של 4 KiB שאחר כך צריך לגדול מעבר ל-16 TiB — חייבים לפרמט מחדש."),
    t("Exporting NFS with AUTH_SYS to a wide network: any root on any client can impersonate any UID.", "לעשות export של NFS עם AUTH_SYS לרשת רחבה: כל root על כל לקוח יכול להתחזות לכל UID."),
    t("Running a database or node_modules-heavy app on NFS/EFS and blaming the code for slowness — metadata round trips dominate.", "להריץ database או אפליקציה עמוסת node_modules על NFS/EFS ולהאשים את הקוד באיטיות — ה-round trips של ה-metadata שולטים.")
  ],
  interview: [
    { q: t("What's the practical difference between a journaling filesystem and a copy-on-write filesystem?", "מה ההבדל המעשי בין filesystem עם journal ל-filesystem עם copy-on-write?"),
      a: t("Journaling (ext4, XFS, NTFS) overwrites in place but logs metadata changes first, so crash recovery is a fast replay and the structure stays consistent. CoW (ZFS, btrfs, APFS) writes new blocks and atomically swaps a root pointer, giving free snapshots and room for per-block checksums, at the cost of fragmentation under random overwrites and more RAM/CPU.", "Journaling (ext4, XFS, NTFS) דורס במקום אבל קודם רושם את שינויי ה-metadata, כך שהתאוששות מקריסה היא replay מהיר והמבנה נשאר עקבי. CoW (ZFS, btrfs, APFS) כותב blocks חדשים ומחליף אטומית מצביע root, מה שנותן snapshots בחינם ומקום ל-checksums לכל block, במחיר fragmentation בדריסות אקראיות ויותר RAM/CPU.") },
    { q: t("A user can't copy a 5 GB file to a USB stick with 30 GB free. Why, and what do you do?", "משתמש לא מצליח להעתיק קובץ של 5 GB לדיסק און קי עם 30 GB פנויים. למה, ומה עושים?"),
      a: t("The stick is FAT32, whose 32-bit size field caps a file at 4 GiB − 1 byte. Reformat it as exFAT (readable on Windows, macOS, modern Linux) or NTFS if only Windows matters, or split the file.", "הדיסק מפורמט FAT32, ששדה הגודל שלו (32 bits) מגביל קובץ ל-4 GiB פחות byte. מפרמטים ל-exFAT (נקרא ב-Windows, ב-macOS ובלינוקס מודרני) או ל-NTFS אם רק Windows חשוב, או מפצלים את הקובץ.") },
    { q: t("When would you choose SMB over NFS for a shared file system?", "מתי תבחר SMB על פני NFS ל-filesystem משותף?"),
      a: t("When clients are Windows or the org authenticates with Active Directory and needs NTFS ACLs — SMB 3 gives Kerberos/AD auth, per-user ACLs and encryption out of the box (FSx for Windows, Azure Files). NFSv4.1 fits Linux fleets and Kubernetes RWX volumes (EFS, Filestore), ideally with Kerberos or network restrictions.", "כשהלקוחות הם Windows או שהארגון מאמת דרך Active Directory וצריך NTFS ACLs — SMB 3 נותן אימות Kerberos/AD, ACLs לכל משתמש והצפנה מהקופסה (FSx for Windows, Azure Files). NFSv4.1 מתאים לצי של לינוקס ול-volumes מסוג RWX ב-Kubernetes (EFS, Filestore), עדיף עם Kerberos או הגבלות רשת.") }
  ],
  quiz: [
    { q: t("What is the largest single file FAT32 can store?", "מה הקובץ הגדול ביותר ש-FAT32 יכול לשמור?"),
      options: [t("2 GiB", "2 GiB"), t("4 GiB − 1 byte", "4 GiB פחות byte"), t("16 TiB", "16 TiB"), t("No practical limit", "אין מגבלה מעשית")],
      answer: 1,
      explain: t("The directory entry stores file size in 32 bits: 2^32 − 1 = 4,294,967,295 bytes.", "רשומת התיקייה שומרת את גודל הקובץ ב-32 bits: 2^32 פחות 1 = 4,294,967,295 bytes.") },
    { q: t("Which filesystems verify checksums on user data blocks by default?", "אילו filesystems מאמתים checksums על blocks של מידע כברירת מחדל?"),
      options: [t("ext4 and XFS", "ext4 ו-XFS"), t("NTFS and exFAT", "NTFS ו-exFAT"), t("ZFS and btrfs", "ZFS ו-btrfs"), t("APFS and FAT32", "APFS ו-FAT32")],
      answer: 2,
      explain: t("ext4/XFS/APFS checksum metadata only; NTFS/FAT none. ZFS and btrfs checksum every block and can self-heal from redundancy. (ReFS does data only if integrity streams are on.)", "ext4/XFS/APFS עושים checksum רק ל-metadata; ל-NTFS/FAT אין בכלל. ZFS ו-btrfs עושים checksum לכל block ויכולים לרפא את עצמם מיתירות. (ReFS עושה למידע רק אם integrity streams מופעלים.)") },
    { q: t("What does 'setup.exe:Zone.Identifier' in 'dir /r' output represent?", "מה מייצג 'setup.exe:Zone.Identifier' בפלט של 'dir /r'?"),
      options: [t("A hidden shortcut", "קיצור דרך מוסתר"), t("An NTFS alternate data stream holding the Mark of the Web", "Alternate data stream של NTFS שמחזיק את ה-Mark of the Web"), t("A corrupted MFT record", "רשומת MFT פגומה"), t("A shadow copy", "Shadow copy")],
      answer: 1,
      explain: t("NTFS files can have named extra streams; browsers write Zone.Identifier with ZoneId=3 so Windows warns before running downloaded files.", "לקבצי NTFS יכולים להיות streams נוספים עם שם; דפדפנים כותבים Zone.Identifier עם ZoneId=3 כדי ש-Windows יזהיר לפני הרצת קבצים שהורדו.") },
    { q: t("Why is NFSv3 with AUTH_SYS risky on a broad network?", "למה NFSv3 עם AUTH_SYS מסוכן ברשת רחבה?"),
      options: [t("It has no locking at all", "אין בו נעילות בכלל"), t("The server trusts the UID the client claims, so root on any client can act as any user", "השרת סומך על ה-UID שהלקוח טוען, אז root על כל לקוח יכול לפעול בתור כל משתמש"), t("It only works over UDP", "הוא עובד רק על UDP"), t("It stores passwords in plain text on the server", "הוא שומר סיסמאות כטקסט גלוי בשרת")],
      answer: 1,
      explain: t("AUTH_SYS has no real authentication; restrict exports by subnet, use root_squash, or move to NFSv4 with Kerberos.", "ב-AUTH_SYS אין אימות אמיתי; מגבילים exports לפי subnet, משתמשים ב-root_squash, או עוברים ל-NFSv4 עם Kerberos.") }
  ],
  related: ["fs-filesystems-raid", "storage-io", "linux-disks-storage", "disks-hdd-ssd-nvme", "raid-levels-deep", "k8s-storage", "cloud-storage"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "raid-levels-deep",
  track: "foundations",
  order: 35,
  icon: "🧱",
  level: 3,
  minutes: 18,
  title: t("Every RAID Level: 0 to 60, RAID-Z, Rebuilds and URE Math", "כל רמות ה-RAID: מ-0 עד 60, RAID-Z, rebuilds וחשבון URE"),
  tldr: t(
    "RAID trades disks for speed or survival: 0 stripes (no safety), 1/10 mirror (fast writes, half the space), 5/6 add 1/2 parity (more space, write penalty 4/6, long risky rebuilds), 2/3/4 died because one parity disk bottlenecks every write, and ZFS RAID-Z fixes the write hole with copy-on-write. On big disks, a RAID 5 rebuild has to read tens of TB — with a spec URE of 1 in 10^14 bits that alone can kill it. And in the cloud you mostly don't need RAID at all.",
    "RAID מחליף דיסקים במהירות או בשרידות: 0 עושה striping (בלי הגנה), 1/10 עושים mirror (כתיבות מהירות, חצי מהנפח), 5/6 מוסיפים 1/2 parity (יותר נפח, write penalty של 4/6, rebuilds ארוכים ומסוכנים), 2/3/4 מתו כי דיסק parity יחיד חונק כל כתיבה, ו-RAID-Z של ZFS פותר את ה-write hole עם copy-on-write. בדיסקים גדולים rebuild של RAID 5 צריך לקרוא עשרות TB — עם URE לפי מפרט של 1 ל-10^14 bits, זה לבד יכול להרוג אותו. ובענן כמעט לא צריך RAID בכלל."
  ),
  intro: t(
    `<p>It is Tuesday morning and a disk in the storage server has died. Nobody panics: the server has four 12 TB disks in RAID 5, and RAID 5 survives one failure. You put in a new disk, the rebuild starts, and the screen says it will take almost a day. Then a senior colleague asks a question that spoils your coffee: "And what happens if one of the other three can't read a sector before it finishes?"</p>
<p><strong>RAID</strong> joins several disks into one volume, to survive a failure, to go faster, or both. The level numbers look like a scale from worse to better, but they are different trades between space, speed and safety. This lesson goes through all of them with one set of disks, so you can compare. By the end you will be able to calculate what each level gives you, answer that colleague, and say when you don't need RAID at all.</p>`,
    `<p>יום שלישי בבוקר, ודיסק בשרת ה-storage מת. אף אחד לא נלחץ: בשרת יש ארבעה דיסקים של 12 TB ב-RAID 5, ו-RAID 5 שורד כשל אחד. אתה מכניס דיסק חדש, ה-rebuild מתחיל, והמסך אומר שזה ייקח כמעט יממה. ואז קולגה ותיק שואל שאלה שמקלקלת לך את הקפה: "ומה קורה אם אחד משלושת האחרים לא מצליח לקרוא sector לפני שזה נגמר?"</p>
<p><strong>RAID</strong> מחבר כמה דיסקים ל-volume אחד, כדי לשרוד כשל, כדי לעבוד מהר יותר, או גם וגם. מספרי הרמות נראים כמו סולם מהגרוע לטוב, אבל אלה פשרות שונות בין נפח, מהירות ובטיחות. בשיעור נעבור על כולן עם אותה קבוצת דיסקים, כדי שאפשר יהיה להשוות. בסוף תוכל לחשב מה כל רמה נותנת, לענות לקולגה, ולהגיד מתי לא צריך RAID בכלל.</p>`
  ),
  analogy: t(
    "Think of a team copying a giant book. RAID 0 splits the pages between scribes — fast, but if one scribe disappears, the book has holes. RAID 1 has two scribes copy the whole book each. RAID 5 splits pages among scribes and adds a 'checksum page' per chapter, rotating who writes it, so any one lost scribe can be reconstructed. RAID 4 made one poor scribe write every checksum page — he became the bottleneck for the whole team. A rebuild is asking the remaining scribes to re-read the entire book aloud without a single stutter, while customers keep asking them questions.",
    "תחשוב על צוות שמעתיק ספר ענק. RAID 0 מחלק את הדפים בין הסופרים — מהיר, אבל אם סופר אחד נעלם, יש חורים בספר. ב-RAID 1 שני סופרים מעתיקים כל אחד את כל הספר. RAID 5 מחלק דפים בין הסופרים ומוסיף 'דף בדיקה' לכל פרק, ומחליף בכל פעם מי כותב אותו, כך שאפשר לשחזר כל סופר אחד שנעלם. ב-RAID 4 סופר מסכן אחד כתב את כל דפי הבדיקה — והוא הפך לצוואר הבקבוק של כל הצוות. Rebuild זה לבקש מהסופרים שנשארו לקרוא בקול את כל הספר בלי לגמגם אפילו פעם אחת, בזמן שלקוחות ממשיכים לשאול אותם שאלות."
  ),
  sections: [
    {
      h: t("Three ideas, and all the levels built from them", "שלושה רעיונות, וכל הרמות שנבנו מהם"),
      body: t(
`<p>Every RAID level combines three simple ideas. <strong>Striping</strong> cuts the data into pieces and spreads them over the disks, so they work in parallel. <strong>Mirroring</strong> writes the same data to two disks. <strong>Parity</strong> stores one calculated block for a group of data blocks, so that if any one of them is lost, it can be computed from the rest. Mirroring costs half the space, and parity costs only one disk or two.</p>
<p>The lesson on <a href="#/lesson/fs-filesystems-raid">filesystems and RAID</a> introduced the common levels. Here are all of them, on the same <strong>8 disks of 12 TB, ~150 random IOPS each</strong>. C is the size of a disk and n the number of disks. The "write penalty" is how many disk operations one small write costs, and we will calculate it in the next section:</p>
<table>
<tr><th>Level</th><th>How</th><th>Usable formula</th><th>8 × 12 TB</th><th>Survives</th><th>Write penalty</th><th>Status</th></tr>
<tr><td>RAID 0</td><td>Block striping</td><td>n × C</td><td>96 TB</td><td>0 disks</td><td>1</td><td>Scratch / throughput only</td></tr>
<tr><td>RAID 1</td><td>Mirror (2 or 3-way)</td><td>C</td><td>12 TB (2 disks)</td><td>n − 1</td><td>2 (3 for 3-way)</td><td>Boot disks, small DBs</td></tr>
<tr><td>RAID 2</td><td>Bit striping + Hamming ECC disks</td><td>n − ECC disks</td><td>—</td><td>1 (corrects 1 bit)</td><td>—</td><td><strong>Obsolete</strong> (disks have ECC built in)</td></tr>
<tr><td>RAID 3</td><td>Byte striping + dedicated parity disk, synced spindles</td><td>(n − 1) × C</td><td>84 TB</td><td>1</td><td>every IO hits all disks</td><td><strong>Obsolete</strong></td></tr>
<tr><td>RAID 4</td><td>Block striping + dedicated parity disk</td><td>(n − 1) × C</td><td>84 TB</td><td>1</td><td>4, all on one parity disk</td><td><strong>Obsolete</strong> (except NetApp WAFL)</td></tr>
<tr><td>RAID 5</td><td>Blocks + parity rotated across disks</td><td>(n − 1) × C</td><td>84 TB</td><td>1</td><td>4</td><td>OK for small SSD arrays</td></tr>
<tr><td>RAID 6</td><td>Blocks + 2 rotated parities (P, Q)</td><td>(n − 2) × C</td><td>72 TB</td><td>any 2</td><td>6</td><td>Standard for big HDD arrays</td></tr>
<tr><td>RAID 10 (1+0)</td><td>Stripe across mirror pairs</td><td>n × C / 2</td><td>48 TB</td><td>1 guaranteed, up to 4 (one per pair)</td><td>2</td><td>Databases, VMs</td></tr>
<tr><td>RAID 01 (0+1)</td><td>Mirror of two stripes</td><td>n × C / 2</td><td>48 TB</td><td>1 guaranteed</td><td>2</td><td>Avoid — use 10</td></tr>
<tr><td>RAID 50</td><td>Stripe across g RAID 5 groups</td><td>(n − g) × C</td><td>72 TB (2 × 4-disk)</td><td>1 per group</td><td>4</td><td>Large arrays, faster rebuild than one wide RAID 5</td></tr>
<tr><td>RAID 60</td><td>Stripe across g RAID 6 groups</td><td>(n − 2g) × C</td><td>48 TB (2 × 4-disk)</td><td>2 per group</td><td>6</td><td>Very large HDD arrays</td></tr>
<tr><td>RAID-Z1/Z2/Z3</td><td>ZFS variable-width stripes, 1/2/3 parity</td><td>≈ (n − p) × C</td><td>Z2: ≈ 72 TB</td><td>p disks per vdev</td><td>none (full-stripe CoW writes)</td><td>NAS, backup, ZFS everywhere</td></tr>
</table>
<p>The drawing shows where the blocks go. Each column is a disk. Compare the place of the parity blocks (P) in RAID 4 and in RAID 5:</p>
<pre>RAID 0             RAID 1          RAID 4 (dedicated parity)     RAID 5 (rotating parity)
d0  d1  d2  d3     d0   d1         d0  d1  d2  P              d0  d1  d2  d3
A1  A2  A3  A4     A1   A1         A1  A2  A3  Ap             A1  A2  A3  Ap
B1  B2  B3  B4     B1   B1         B1  B2  B3  Bp             B1  B2  Bp  B3
                                               ^ every write  C1  Cp  C2  C3
RAID 10 = stripe(mirror(d0,d1), mirror(d2,d3))  hits this disk  Dp  D1  D2  D3
RAID 6  = like 5, but two parity blocks per stripe: P (XOR) + Q (Reed-Solomon)</pre>
<p><strong>Why did RAID 2, 3 and 4 disappear?</strong> In RAID 4 every small write must also update the one parity disk, so the whole array writes at the speed of a single drive. RAID 5 fixed that by rotating the parity over all the disks. RAID 3 splits data by bytes, so every request moves all the disks, and the array serves one random request at a time. RAID 2 spent whole disks on error correction, which became pointless when every drive got its own. The famous exception is NetApp: its filesystem, WAFL, collects writes into full stripes, so a dedicated parity disk (RAID 4 or RAID-DP) doesn't hold it back.</p>
<p><strong>RAID 10 or RAID 01?</strong> Both use the same disks for the same space, but the odds differ. Take 4 disks, one of them dead. In RAID 10 (mirrored pairs, striped together) only the partner of the dead disk is critical: 1 of the 3 left, 33%. In RAID 01 (two stripes, mirrored) the first failure already took a whole stripe down, so either disk of the other stripe is critical: 2 of 3, 67%. Always choose 1+0.</p>
<p>The table shows space and safety. What about speed?</p>`,
`<p>כל רמת RAID מרכיבה שלושה רעיונות פשוטים. <strong>Striping</strong> חותך את המידע לחתיכות ומפזר אותן על הדיסקים, כך שהם עובדים במקביל. <strong>Mirroring</strong> כותב את אותו מידע לשני דיסקים. <strong>Parity</strong> שומר block מחושב אחד לכל קבוצה של blocks, ואם אחד מהם אבד אפשר לחשב אותו מהשאר. Mirroring עולה חצי מהנפח, ו-parity עולה רק דיסק אחד או שניים.</p>
<p>השיעור על <a href="#/lesson/fs-filesystems-raid">filesystems ו-RAID</a> הציג את הרמות הנפוצות. הנה כולן, על אותם <strong>8 דיסקים של 12 TB, עם ~150 IOPS אקראיים כל אחד</strong>. C הוא גודל דיסק ו-n הוא מספר הדיסקים. ה-write penalty הוא כמה פעולות דיסק עולה כתיבה קטנה אחת, ונחשב אותו בחלק הבא:</p>
<table>
<tr><th>רמה</th><th>איך</th><th>נוסחת נפח שמיש</th><th>8 × 12 TB</th><th>שורד</th><th>Write penalty</th><th>מצב</th></tr>
<tr><td>RAID 0</td><td>Striping של blocks</td><td>n × C</td><td>96 TB</td><td>0 דיסקים</td><td>1</td><td>רק scratch / throughput</td></tr>
<tr><td>RAID 1</td><td>Mirror (של 2 או 3)</td><td>C</td><td>12 TB (2 דיסקים)</td><td>n − 1</td><td>2 (3 ב-3-way)</td><td>דיסקי boot, DB קטנים</td></tr>
<tr><td>RAID 2</td><td>Striping של bits ודיסקי ECC של Hamming</td><td>n פחות דיסקי ECC</td><td>—</td><td>1 (מתקן bit אחד)</td><td>—</td><td><strong>מת</strong> (לדיסקים יש ECC מובנה)</td></tr>
<tr><td>RAID 3</td><td>Striping של bytes ודיסק parity ייעודי, צירים מסונכרנים</td><td>(n − 1) × C</td><td>84 TB</td><td>1</td><td>כל IO נוגע בכל הדיסקים</td><td><strong>מת</strong></td></tr>
<tr><td>RAID 4</td><td>Striping של blocks ודיסק parity ייעודי</td><td>(n − 1) × C</td><td>84 TB</td><td>1</td><td>4, כולם על דיסק parity אחד</td><td><strong>מת</strong> (חוץ מ-WAFL של NetApp)</td></tr>
<tr><td>RAID 5</td><td>Blocks ו-parity שמסתובב בין הדיסקים</td><td>(n − 1) × C</td><td>84 TB</td><td>1</td><td>4</td><td>בסדר למערכי SSD קטנים</td></tr>
<tr><td>RAID 6</td><td>Blocks ושני parities מסתובבים (P, Q)</td><td>(n − 2) × C</td><td>72 TB</td><td>כל 2</td><td>6</td><td>הסטנדרט למערכי HDD גדולים</td></tr>
<tr><td>RAID 10 (1+0)</td><td>Stripe מעל זוגות mirror</td><td>n × C / 2</td><td>48 TB</td><td>1 מובטח, עד 4 (אחד לכל זוג)</td><td>2</td><td>Databases, VM-ים</td></tr>
<tr><td>RAID 01 (0+1)</td><td>Mirror של שני stripes</td><td>n × C / 2</td><td>48 TB</td><td>1 מובטח</td><td>2</td><td>להימנע — להשתמש ב-10</td></tr>
<tr><td>RAID 50</td><td>Stripe מעל g קבוצות RAID 5</td><td>(n − g) × C</td><td>72 TB (2 × 4 דיסקים)</td><td>1 לכל קבוצה</td><td>4</td><td>מערכים גדולים, rebuild מהיר יותר מ-RAID 5 רחב אחד</td></tr>
<tr><td>RAID 60</td><td>Stripe מעל g קבוצות RAID 6</td><td>(n − 2g) × C</td><td>48 TB (2 × 4 דיסקים)</td><td>2 לכל קבוצה</td><td>6</td><td>מערכי HDD ענקיים</td></tr>
<tr><td>RAID-Z1/Z2/Z3</td><td>Stripes ברוחב משתנה של ZFS, 1/2/3 parity</td><td>≈ (n − p) × C</td><td>Z2: ≈ 72 TB</td><td>p דיסקים לכל vdev</td><td>אין (כתיבות CoW של stripe מלא)</td><td>NAS, גיבוי, כל מקום שיש ZFS</td></tr>
</table>
<p>השרטוט מראה לאן ה-blocks הולכים. כל עמודה היא דיסק. השווה את המקום של ה-blocks של ה-parity (האות P) בין RAID 4 ל-RAID 5:</p>
<pre>RAID 0             RAID 1          RAID 4 (dedicated parity)     RAID 5 (rotating parity)
d0  d1  d2  d3     d0   d1         d0  d1  d2  P              d0  d1  d2  d3
A1  A2  A3  A4     A1   A1         A1  A2  A3  Ap             A1  A2  A3  Ap
B1  B2  B3  B4     B1   B1         B1  B2  B3  Bp             B1  B2  Bp  B3
                                               ^ every write  C1  Cp  C2  C3
RAID 10 = stripe(mirror(d0,d1), mirror(d2,d3))  hits this disk  Dp  D1  D2  D3
RAID 6  = like 5, but two parity blocks per stripe: P (XOR) + Q (Reed-Solomon)</pre>
<p><strong>למה RAID 2, וגם 3 ו-4, נעלמו?</strong> ב-RAID 4 כל כתיבה קטנה חייבת לעדכן גם את דיסק ה-parity היחיד, ולכן כל המערך כותב במהירות של דיסק אחד. RAID 5 פתר את זה כשסובב את ה-parity בין כל הדיסקים. RAID 3 מחלק את המידע לפי bytes, ולכן כל בקשה מזיזה את כל הדיסקים, והמערך משרת בקשה אקראית אחת בכל פעם. RAID 2 הקדיש דיסקים שלמים לתיקון שגיאות, וזה נהיה מיותר כשלכל דיסק היה תיקון משלו. החריג המפורסם הוא NetApp: ה-filesystem שלהם, WAFL, אוסף כתיבות ל-stripes מלאים, ולכן דיסק parity ייעודי (RAID 4 או RAID-DP) לא מעכב אותו.</p>
<p><strong>RAID 10 או RAID 01?</strong> שניהם משתמשים באותם דיסקים לאותו נפח, אבל הסיכויים שונים. קח 4 דיסקים שאחד מהם מת. ב-RAID 10 (זוגות mirror, ומעליהם stripe) רק השותף של הדיסק המת קריטי: 1 מתוך 3 שנשארו, 33%. ב-RAID 01 (שני stripes, וביניהם mirror) הכשל הראשון כבר הוריד stripe שלם, ולכן כל אחד משני הדיסקים של ה-stripe השני קריטי: 2 מתוך 3, כלומר 67%. בחר תמיד 1+0.</p>
<p>הטבלה מראה נפח ובטיחות. ומה עם מהירות?</p>`
      )
    },
    {
      h: t("What a small write really costs", "כמה באמת עולה כתיבה קטנה"),
      body: t(
`<p>With parity, changing one block is never just one write, because the parity must stay correct. The controller first reads the old data and the old parity, calculates the new parity, and only then writes both. The block counts the operations for each level:</p>
<pre>RAID 5 small write  = read old data + read old parity
                    + write new data + write new parity          = 4 IOs
                      new_P = old_P XOR old_D XOR new_D
RAID 6 small write  = read D, P, Q + write D, P, Q               = 6 IOs
RAID 1/10 write     = write both mirrors                         = 2 IOs
Full-stripe write   = compute parity from new data, no reads     = n/(n−parity) overhead only</pre>
<p>So a small write costs 4 operations in RAID 5, 6 in RAID 6 and 2 in a mirror. The last line is the good case: if you write a whole stripe at once, there is nothing to read first.</p>
<p>This gives a formula for the whole array: usable IOPS = raw IOPS / (read% + write% × penalty). Our 8 disks give 8 × 150 = <strong>1,200 raw IOPS</strong>. With <strong>70% reads and 30% writes</strong>, typical for a transactional database, we get:</p>
<table>
<tr><th>Level</th><th>Calculation</th><th>Usable random IOPS</th><th>Capacity</th></tr>
<tr><td>RAID 0</td><td>1200 / (0.7 + 0.3 × 1)</td><td>1,200</td><td>96 TB</td></tr>
<tr><td>RAID 10</td><td>1200 / (0.7 + 0.3 × 2)</td><td>~923</td><td>48 TB</td></tr>
<tr><td>RAID 5</td><td>1200 / (0.7 + 0.3 × 4)</td><td>~632</td><td>84 TB</td></tr>
<tr><td>RAID 6</td><td>1200 / (0.7 + 0.3 × 6)</td><td>480</td><td>72 TB</td></tr>
<tr><td>RAID-Z2 (1 vdev)</td><td>≈ one disk's random IOPS per vdev</td><td>~150-250</td><td>≈ 72 TB</td></tr>
</table>
<p>RAID 10 gives about twice the IOPS of RAID 6 for two thirds of the space, and this is why databases usually live on mirrors. Reads are cheap at every level.</p>
<p>The surprise is the last row. <strong>RAID-Z</strong> is the parity RAID of the ZFS filesystem, and it spreads every block over all the disks of its group (called a vdev). A small random read therefore keeps the whole group busy, and the group behaves like one disk. The rule in ZFS is that <strong>IOPS grow with the number of vdevs, not of disks</strong>. For VMs and databases, 4 mirror vdevs from the same 8 disks beat one RAID-Z2.</p>
<blockquote>💡 Real world: hardware RAID cards hide the penalty with a write cache (1-8 GB) protected by a battery or flash. A write is confirmed as soon as it is in the cache, and the card joins small writes into full stripes. When the battery fails, the card stops trusting its cache and waits for the disks (write-through), and RAID 6 latency can jump 10× overnight. It is a classic case of "nothing changed but the DB is slow". Check with <code>storcli /c0/bbu show</code> or <code>ssacli ctrl all show status</code>.</blockquote>
<p>That is the price on an ordinary day. The bigger risk comes on the day a disk dies.</p>`,
`<p>עם parity, שינוי של block אחד הוא אף פעם לא רק כתיבה אחת, כי ה-parity חייב להישאר נכון. הבקר קורא קודם את המידע הישן ואת ה-parity הישן, מחשב parity חדש, ורק אז כותב את שניהם. הבלוק סופר את הפעולות לכל רמה:</p>
<pre>RAID 5 small write  = read old data + read old parity
                    + write new data + write new parity          = 4 IOs
                      new_P = old_P XOR old_D XOR new_D
RAID 6 small write  = read D, P, Q + write D, P, Q               = 6 IOs
RAID 1/10 write     = write both mirrors                         = 2 IOs
Full-stripe write   = compute parity from new data, no reads     = n/(n−parity) overhead only</pre>
<p>כלומר כתיבה קטנה עולה 4 פעולות ב-RAID 5, עולה 6 ב-RAID 6, ו-2 ב-mirror. השורה האחרונה היא המקרה הטוב: אם כותבים stripe שלם בבת אחת, אין מה לקרוא קודם.</p>
<p>מכאן מקבלים נוסחה לכל המערך: IOPS שמישים = IOPS גולמיים חלקי (אחוז הקריאה + אחוז הכתיבה × penalty). 8 הדיסקים שלנו נותנים 8 × 150 = <strong>1,200 IOPS גולמיים</strong>. עם <strong>70% קריאות ו-30% כתיבות</strong>, תמהיל טיפוסי לדאטאבייס של טרנזקציות, מקבלים:</p>
<table>
<tr><th>רמה</th><th>חישוב</th><th>IOPS אקראיים שמישים</th><th>נפח</th></tr>
<tr><td>RAID 0</td><td>1200 / (0.7 + 0.3 × 1)</td><td>1,200</td><td>96 TB</td></tr>
<tr><td>RAID 10</td><td>1200 / (0.7 + 0.3 × 2)</td><td>~923</td><td>48 TB</td></tr>
<tr><td>RAID 5</td><td>1200 / (0.7 + 0.3 × 4)</td><td>~632</td><td>84 TB</td></tr>
<tr><td>RAID 6</td><td>1200 / (0.7 + 0.3 × 6)</td><td>480</td><td>72 TB</td></tr>
<tr><td>RAID-Z2 (vdev אחד)</td><td>≈ IOPS אקראיים של דיסק אחד לכל vdev</td><td>~150-250</td><td>≈ 72 TB</td></tr>
</table>
<p>RAID 10 נותן בערך פי שניים IOPS מ-RAID 6 תמורת שני שלישים מהנפח, ובגלל זה מסדי נתונים יושבים בדרך כלל על mirrors. קריאות זולות בכל הרמות.</p>
<p>ההפתעה היא השורה האחרונה. <strong>RAID-Z</strong> הוא ה-RAID עם parity של ה-filesystem בשם ZFS, והוא מפזר כל block על כל הדיסקים בקבוצה שלו (שנקראת vdev). לכן קריאה אקראית קטנה מעסיקה את כל הקבוצה, והקבוצה מתנהגת כמו דיסק אחד. הכלל ב-ZFS הוא <strong>שה-IOPS גדלים עם מספר ה-vdevs, לא עם מספר הדיסקים</strong>. ל-VMs ולמסדי נתונים, 4 vdevs של mirror מאותם 8 דיסקים מנצחים RAID-Z2 אחד.</p>
<blockquote>💡 מהשטח: כרטיסי RAID בחומרה מסתירים את ה-penalty עם write cache (בגודל 1 עד 8 GB) שמוגן בסוללה או ב-flash. כתיבה מאושרת ברגע שהיא ב-cache, והכרטיס מאחד כתיבות קטנות ל-stripes מלאים. כשהסוללה מתקלקלת, הכרטיס מפסיק לסמוך על ה-cache ומחכה לדיסקים (write-through), וה-latency של RAID 6 יכול לקפוץ פי 10 בן לילה. זה מקרה קלאסי של "שום דבר לא השתנה אבל ה-DB איטי". בודקים עם <code>storcli /c0/bbu show</code> או עם <code>ssacli ctrl all show status</code>.</blockquote>
<p>זה המחיר ביום רגיל. הסיכון הגדול יותר מגיע ביום שבו דיסק מת.</p>`
      )
    },
    {
      h: t("The dangerous hours: rebuilding on big disks", "השעות המסוכנות: rebuild על דיסקים גדולים"),
      body: t(
`<p>After a failure, a parity array keeps working in a <strong>degraded</strong> state. Each read from the missing disk is calculated from all the others, which is slow, and in RAID 5 one more problem means lost data. To get out of this state, the rebuild must read <strong>every sector of every surviving disk</strong>.</p>
<p><strong>How long does that take?</strong> At a best-case 150 MB/s, 12 TB need 12×10^12 / 150×10^6 = 80,000 s ≈ <strong>22 hours</strong>, and only if the array does nothing else. Under production load, where the rebuild gives way to users, 50 MB/s is more realistic: ~67 hours, almost 3 days. Disks keep growing faster than their speed, so each generation makes the dangerous window longer.</p>
<p><strong>Now the colleague's question.</strong> Sometimes a disk simply can't read a sector. This is an Unrecoverable Read Error (<strong>URE</strong>), and datasheets state how often it may happen: up to 1 per 10^14 bits read for consumer drives, and 1 per 10^15 for enterprise and nearline ones. 10^14 bits are only 12.5 TB. Rebuilding our 4 × 12 TB RAID 5 reads 3 × 12 = 36 TB = 2.88 × 10^14 bits. The block turns that into odds:</p>
<pre>expected UREs = 2.88e14 bits × 1e-14 = 2.88
P(no URE)     = e^-2.88 ≈ 0.056   → ~94% chance of at least one URE   (spec 10^14)
with 10^15:     e^-0.288 ≈ 0.75   → ~25% chance                         (enterprise)
RAID 6 degraded by one disk: a URE is just another missing block — Q parity rebuilds it.</pre>
<p>By the consumer datasheet, a clean rebuild is unlikely. With enterprise disks the risk is still 1 in 4. RAID 6 removes most of it, because its second parity can repair the bad sector. Datasheet numbers are worst-case limits and real drives usually do better, but the direction is right.</p>
<p>What a URE does to you depends on the software. Many hardware cards <em>stop the rebuild and fail the whole array</em>. Linux md, the kernel's software RAID, records the bad sector and continues, and you lose that stripe. ZFS tells you exactly which file is damaged (<code>zpool status -v</code>). Add the fact that disks from one batch tend to fail close together, now under full load for days, and you reach the industry rule: <strong>no RAID 5 on HDDs above ~2 TB. Use RAID 6, RAID-Z2 or RAID 10.</strong> Also run a scrub every month, which reads everything and finds bad sectors <em>before</em> you depend on them.</p>
<p>There is one more trap, and it needs no dead disk to start. A stripe update writes data to one disk and parity to another, and the two writes don't happen at the same instant. If the power fails between them, the parity no longer matches. Nobody notices until a disk fails and the rebuild uses that old parity to compute wrong data, silently. This is the <strong>write hole</strong>, and each kind of RAID closes it differently:</p>
<ul>
<li><strong>Hardware RAID</strong>: the protected write cache repeats the unfinished writes when the power returns.</li>
<li><strong>mdadm</strong> (the Linux tool for md): <code>--consistency-policy=ppl</code>, a partial parity log for RAID 5, or a write journal on an SSD, <code>--write-journal /dev/nvme0n1p1</code>. The write-intent <code>bitmap</code> only makes a resync faster. It doesn't close the hole.</li>
<li><strong>ZFS RAID-Z</strong>: every write is a complete new stripe, and the old one stays valid until the pointer switches, so there is no hole. (btrfs RAID 5/6 still has the problem, which is why it isn't recommended.)</li>
</ul>
<blockquote>⚠️ Production tip: RAID is <strong>availability</strong>, not backup. It keeps you online when a disk fails, and it faithfully copies <code>rm -rf</code>, ransomware and a bad migration to every disk. Before you replace a disk in a degraded array, check your last good backup, because the rebuild is the riskiest time in the array's life.</blockquote>
<p>We mentioned three ways to run RAID: a card, mdadm and ZFS. How do they compare, and what does a rebuild look like in practice?</p>`,
`<p>אחרי כשל, מערך עם parity ממשיך לעבוד במצב <strong>degraded</strong>. כל קריאה מהדיסק החסר מחושבת מכל האחרים, וזה איטי, וב-RAID 5 עוד בעיה אחת פירושה אובדן מידע. כדי לצאת מהמצב הזה, ה-rebuild חייב לקרוא <strong>כל sector בכל דיסק ששרד</strong>.</p>
<p><strong>כמה זמן זה לוקח?</strong> בקצב אופטימי של 150 MB/s, דיסק של 12 TB צריך 12×10^12 / 150×10^6 = 80,000 שניות ≈ <strong>22 שעות</strong>, וגם זה רק אם המערך לא עושה שום דבר אחר. תחת עומס פרודקשן, כשה-rebuild מפנה מקום למשתמשים, 50 MB/s מציאותי יותר: ~67 שעות, כמעט 3 ימים. הנפח של דיסקים גדל מהר יותר מהמהירות שלהם, ולכן כל דור מאריך את חלון הסכנה.</p>
<p><strong>ועכשיו השאלה של הקולגה.</strong> לפעמים דיסק פשוט לא מצליח לקרוא sector. זה Unrecoverable Read Error (בקיצור <strong>URE</strong>), וב-datasheet כתוב באיזו תדירות זה יכול לקרות: עד 1 לכל 10^14 bits שנקראו בדיסקים צרכניים, ו-1 לכל 10^15 בדיסקי enterprise ו-nearline. 10^14 bits הם רק 12.5 TB. Rebuild של ה-RAID 5 שלנו, 4 × 12 TB, קורא 3 × 12 = 36 TB = 2.88 × 10^14 bits. הבלוק הופך את זה לסיכויים:</p>
<pre>expected UREs = 2.88e14 bits × 1e-14 = 2.88
P(no URE)     = e^-2.88 ≈ 0.056   → ~94% chance of at least one URE   (spec 10^14)
with 10^15:     e^-0.288 ≈ 0.75   → ~25% chance                         (enterprise)
RAID 6 degraded by one disk: a URE is just another missing block — Q parity rebuilds it.</pre>
<p>לפי ה-datasheet הצרכני, rebuild נקי הוא לא סביר. עם דיסקי enterprise הסיכון הוא עדיין 1 ל-4. RAID 6 מסיר את רובו, כי ה-parity השני שלו יכול לתקן את ה-sector הפגום. המספרים ב-datasheet הם גבול למקרה הגרוע ודיסקים אמיתיים בדרך כלל טובים יותר, אבל הכיוון נכון.</p>
<p>מה URE יעשה לך תלוי בתוכנה. הרבה כרטיסי חומרה <em>עוצרים את ה-rebuild ומפילים את כל המערך</em>. ב-Linux md, ה-RAID בתוכנה של ה-kernel, ה-sector הפגום נרשם והעבודה ממשיכה, ואתה מאבד את ה-stripe הזה. ZFS אומר לך בדיוק איזה קובץ נפגע (<code>zpool status -v</code>). הוסף לזה שדיסקים מאותה סדרת ייצור נוטים למות בסמיכות, ועכשיו הם תחת עומס מלא במשך ימים, והגעת לכלל של התעשייה: <strong>אין RAID 5 על HDD מעל ~2 TB. משתמשים ב-RAID 6, ב-RAID-Z2 או ב-RAID 10.</strong> כדאי גם להריץ scrub פעם בחודש, שקורא הכול ומוצא sectors פגומים <em>לפני</em> שאתה תלוי בהם.</p>
<p>יש עוד מלכודת, והיא לא צריכה דיסק מת כדי להתחיל. עדכון של stripe כותב מידע לדיסק אחד ו-parity לדיסק אחר, ושתי הכתיבות לא קורות באותו רגע. אם החשמל נופל ביניהן, ה-parity כבר לא תואם. אף אחד לא שם לב, עד שדיסק נכשל וה-rebuild משתמש ב-parity הישן ומחשב מידע שגוי, בשקט. זה <strong>ה-write hole</strong>, וכל סוג של RAID סוגר אותו אחרת:</p>
<ul>
<li><strong>RAID בחומרה</strong>: ה-write cache המוגן חוזר על הכתיבות שלא הסתיימו כשהחשמל חוזר.</li>
<li><strong>mdadm</strong> (הכלי של לינוקס ל-md): <code>--consistency-policy=ppl</code>, יומן parity חלקי ל-RAID 5, או write journal על SSD עם <code>--write-journal /dev/nvme0n1p1</code>. ה-<code>bitmap</code> של write-intent רק מאיץ resync. הוא לא סוגר את החור.</li>
<li><strong>RAID-Z של ZFS</strong>: כל כתיבה היא stripe חדש ושלם, והישן נשאר תקף עד שהמצביע מתחלף, ולכן אין חור. (ב-RAID 5/6 של btrfs הבעיה עדיין קיימת, ובגלל זה לא ממליצים עליו.)</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: RAID הוא <strong>זמינות</strong>, לא גיבוי. הוא משאיר אותך באוויר כשדיסק נכשל, והוא מעתיק בנאמנות <code>rm -rf</code>, ransomware ומיגרציה גרועה לכל הדיסקים. לפני שאתה מחליף דיסק במערך degraded, בדוק את הגיבוי הטוב האחרון שלך, כי ה-rebuild הוא הזמן הכי מסוכן בחיי המערך.</blockquote>
<p>הזכרנו שלוש דרכים להריץ RAID: כרטיס, mdadm וגם ZFS. איך הן משתוות, ואיך נראה rebuild בפועל?</p>`
      )
    },
    {
      h: t("Card, mdadm or ZFS, and a rebuild on the screen", "כרטיס, mdadm או ZFS, ו-rebuild על המסך"),
      body: t(
`<p>All three do the same job in different places: on a separate card, in the Linux kernel, or inside the filesystem. For daily work, the rows about bit rot (data that goes bad silently) and about rebuilds matter most:</p>
<table>
<tr><th></th><th>Hardware RAID card</th><th>Linux mdadm</th><th>ZFS (RAID-Z / mirrors)</th></tr>
<tr><td>Where logic runs</td><td>Controller CPU + cache</td><td>Host kernel</td><td>Host kernel, integrated with the FS</td></tr>
<tr><td>Write hole</td><td>Closed by BBU/flash cache</td><td>Open unless PPL/journal</td><td>None (CoW)</td></tr>
<tr><td>Bit-rot detection</td><td>No (parity check only on scrub)</td><td>No (mismatch_cnt, can't tell which copy is right)</td><td>Yes, checksums pick the good copy</td></tr>
<tr><td>Rebuild copies</td><td>Every sector</td><td>Every sector (bitmap helps after short outages)</td><td>Only allocated data (resilver)</td></tr>
<tr><td>Portability</td><td>Need same vendor/controller to read disks</td><td>Any Linux box</td><td>Any OpenZFS box (Linux, FreeBSD)</td></tr>
<tr><td>Visibility</td><td>Vendor CLI (storcli, ssacli, perccli)</td><td>/proc/mdstat, mdadm</td><td>zpool status</td></tr>
</table>
<p>ZFS knows which files exist, so it copies only the space in use, and its checksums tell it which copy is right. The other two see only blocks.</p>
<p>Whichever you choose, add a <strong>hot spare</strong>: an idle disk that the array starts using by itself when a member fails. The rebuild then begins at 03:00, not when someone arrives at the data center. A <em>global</em> spare serves any array on the machine. ZFS <strong>dRAID</strong> goes further and spreads the spare space over all the disks, so a rebuild writes to all of them in parallel and finishes much faster.</p>
<p>Here is that situation with mdadm: a RAID 6 of six disks plus one spare. One disk failed, and the spare has already taken over. Before you read the explanation, try to find the failed disk in the output:</p>
<pre>$ sudo mdadm --create /dev/md0 --level=6 --raid-devices=6 --spare-devices=1 \\
       --bitmap=internal /dev/sd[b-h]
$ cat /proc/mdstat                      # a member died, the spare took over:
md0 : active raid6 sdh[6] sdg[5] sdf[4] sde[3](F) sdd[2] sdc[1] sdb[0]
      31251490816 blocks super 1.2 level 6, 512k chunk, algorithm 2 [6/5] [UUU_UU]
      [====&gt;................]  recovery = 21.7% (1695483904/7812872704) finish=611.4min speed=166752K/sec
      bitmap: 2/59 pages [8KB], 65536KB chunk

$ sudo mdadm --detail /dev/md0 | sed -n '/State :/,$p'
           State : clean, degraded, recovering
  Active Devices : 5
 Working Devices : 6
  Failed Devices : 1
   Spare Devices : 1
  Rebuild Status : 21% complete
    Number   Major   Minor   RaidDevice State
       0       8       16        0      active sync   /dev/sdb
       1       8       32        1      active sync   /dev/sdc
       2       8       48        2      active sync   /dev/sdd
       6       8      112        3      spare rebuilding   /dev/sdh
       4       8       80        4      active sync   /dev/sdf
       5       8       96        5      active sync   /dev/sdg
       3       8       64        -      faulty   /dev/sde</pre>
<p>It is <code>sde</code>, marked <code>(F)</code> for faulty. <code>[6/5]</code> means 6 places, 5 working, and the gap in <code>[UUU_UU]</code> shows which one is missing. A waiting spare would be marked <code>(S)</code>.</p>
<p>The numbers can be checked too. Six disks in RAID 6 hold the data of four: 4 × 7,812,872,704 KiB = 31,251,490,816 KiB ≈ 32 TB. What is left to copy is (7,812,872,704 − 1,695,483,904) KiB, and at 166,752 KiB/s it takes ≈ 611 minutes, just as the kernel says.</p>
<p>These are the commands for the rest of the job: replacing the dead disk, limiting the rebuild speed, scrubbing, and getting an email when something fails. The last three lines do the same in ZFS:</p>
<pre># Swap the dead disk, the new one becomes the next spare
$ sudo mdadm /dev/md0 --remove /dev/sde
$ sudo mdadm /dev/md0 --add /dev/sdi
# Rebuild speed limits (KiB/s per device)
$ sysctl dev.raid.speed_limit_min dev.raid.speed_limit_max
dev.raid.speed_limit_min = 1000
dev.raid.speed_limit_max = 200000
# Monthly scrub: read and verify everything
$ echo check | sudo tee /sys/block/md0/md/sync_action
$ cat /sys/block/md0/md/mismatch_cnt
# Persist and alert
$ sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf
$ echo 'MAILADDR oncall@example.com' | sudo tee -a /etc/mdadm/mdadm.conf
$ sudo update-initramfs -u &amp;&amp; sudo systemctl enable --now mdmonitor

# The ZFS equivalent
$ sudo zpool create tank raidz2 sdb sdc sdd sde sdf sdg spare sdh
$ sudo zpool replace tank sde sdi &amp;&amp; zpool status tank   # "resilver in progress"
$ sudo zpool scrub tank</pre>
<p>The alert is the part people forget. A RAID that lost a disk and told nobody is waiting for the second one.</p>
<blockquote>⚠️ Production tip: never run <code>mdadm --create</code> on the disks of an existing array to "fix" it. It writes new headers and can destroy the layout. To recover, read <code>mdadm --examine</code> on every disk first, then use <code>mdadm --assemble --force</code>, ideally on copies made with <code>ddrescue</code>. And label the drive bays: pulling the <em>healthy</em> disk out of a degraded RAID 5 ends the array.</blockquote>
<p>All of this is about disks you can touch. What changes when the disk is rented from a cloud?</p>`,
`<p>שלושתן עושות את אותה עבודה במקום אחר: על כרטיס נפרד, ב-kernel של לינוקס, או בתוך ה-filesystem. בעבודה היומיומית הכי חשובות השורות על bit rot (מידע שמתקלקל בשקט) ועל ה-rebuild:</p>
<table>
<tr><th></th><th>כרטיס RAID בחומרה</th><th>mdadm של לינוקס</th><th>ZFS (RAID-Z / mirrors)</th></tr>
<tr><td>איפה הלוגיקה רצה</td><td>CPU ו-cache של הבקר</td><td>Kernel של ה-host</td><td>Kernel של ה-host, משולב עם ה-FS</td></tr>
<tr><td>Write hole</td><td>נסגר ע"י cache מגובה BBU/flash</td><td>פתוח אלא אם יש PPL/journal</td><td>אין (CoW)</td></tr>
<tr><td>זיהוי bit rot</td><td>לא (בדיקת parity רק ב-scrub)</td><td>לא (mismatch_cnt, לא יודע איזה עותק נכון)</td><td>כן, ה-checksums בוחרים את העותק התקין</td></tr>
<tr><td>מה ה-rebuild מעתיק</td><td>כל sector</td><td>כל sector (ה-bitmap עוזר אחרי ניתוקים קצרים)</td><td>רק מידע שבשימוש (resilver)</td></tr>
<tr><td>ניידות</td><td>צריך אותו יצרן/בקר כדי לקרוא את הדיסקים</td><td>כל מכונת לינוקס</td><td>כל מכונה עם OpenZFS (לינוקס, FreeBSD)</td></tr>
<tr><td>נראות</td><td>CLI של היצרן (storcli, ssacli, perccli)</td><td>/proc/mdstat, mdadm</td><td>zpool status</td></tr>
</table>
<p>ZFS יודע אילו קבצים קיימים, ולכן הוא מעתיק רק את השטח שבשימוש, וה-checksums אומרים לו איזה עותק נכון. שתי האחרות רואות רק blocks.</p>
<p>מה שלא תבחר, הוסף <strong>hot spare</strong>: דיסק רדום שהמערך מתחיל להשתמש בו לבד כשדיסק נכשל. ה-rebuild מתחיל אז ב-03:00, ולא כשמישהו מגיע ל-data center. Spare <em>גלובלי</em> משרת כל מערך במכונה. <strong>dRAID</strong> של ZFS הולך רחוק יותר ומפזר את שטח ה-spare על כל הדיסקים, ולכן rebuild כותב לכולם במקביל ומסתיים הרבה יותר מהר.</p>
<p>הנה המצב הזה עם mdadm: מערך RAID 6 של שישה דיסקים ועוד spare אחד. דיסק אחד נכשל, וה-spare כבר נכנס במקומו. לפני שאתה קורא את ההסבר, נסה למצוא בפלט את הדיסק שנכשל:</p>
<pre>$ sudo mdadm --create /dev/md0 --level=6 --raid-devices=6 --spare-devices=1 \\
       --bitmap=internal /dev/sd[b-h]
$ cat /proc/mdstat                      # a member died, the spare took over:
md0 : active raid6 sdh[6] sdg[5] sdf[4] sde[3](F) sdd[2] sdc[1] sdb[0]
      31251490816 blocks super 1.2 level 6, 512k chunk, algorithm 2 [6/5] [UUU_UU]
      [====&gt;................]  recovery = 21.7% (1695483904/7812872704) finish=611.4min speed=166752K/sec
      bitmap: 2/59 pages [8KB], 65536KB chunk

$ sudo mdadm --detail /dev/md0 | sed -n '/State :/,$p'
           State : clean, degraded, recovering
  Active Devices : 5
 Working Devices : 6
  Failed Devices : 1
   Spare Devices : 1
  Rebuild Status : 21% complete
    Number   Major   Minor   RaidDevice State
       0       8       16        0      active sync   /dev/sdb
       1       8       32        1      active sync   /dev/sdc
       2       8       48        2      active sync   /dev/sdd
       6       8      112        3      spare rebuilding   /dev/sdh
       4       8       80        4      active sync   /dev/sdf
       5       8       96        5      active sync   /dev/sdg
       3       8       64        -      faulty   /dev/sde</pre>
<p>זה <code>sde</code>, שמסומן ב-<code>(F)</code>, כלומר faulty. <code>[6/5]</code> אומר 6 מקומות ו-5 עובדים, והרווח ב-<code>[UUU_UU]</code> מראה מי חסר. Spare שמחכה היה מסומן ב-<code>(S)</code>.</p>
<p>אפשר לבדוק גם את המספרים. שישה דיסקים ב-RAID 6 מחזיקים מידע של ארבעה: 4 × 7,812,872,704 KiB = 31,251,490,816 KiB ≈ 32 TB. נשאר להעתיק (7,812,872,704 − 1,695,483,904) KiB, ובקצב של 166,752 KiB/s זה לוקח ≈ 611 דקות, בדיוק כמו שה-kernel אומר.</p>
<p>אלה הפקודות לשאר העבודה: החלפת הדיסק המת, הגבלת מהירות ה-rebuild, scrub, וקבלת מייל כשמשהו נכשל. שלוש השורות האחרונות עושות את אותו דבר ב-ZFS:</p>
<pre># Swap the dead disk, the new one becomes the next spare
$ sudo mdadm /dev/md0 --remove /dev/sde
$ sudo mdadm /dev/md0 --add /dev/sdi
# Rebuild speed limits (KiB/s per device)
$ sysctl dev.raid.speed_limit_min dev.raid.speed_limit_max
dev.raid.speed_limit_min = 1000
dev.raid.speed_limit_max = 200000
# Monthly scrub: read and verify everything
$ echo check | sudo tee /sys/block/md0/md/sync_action
$ cat /sys/block/md0/md/mismatch_cnt
# Persist and alert
$ sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf
$ echo 'MAILADDR oncall@example.com' | sudo tee -a /etc/mdadm/mdadm.conf
$ sudo update-initramfs -u &amp;&amp; sudo systemctl enable --now mdmonitor

# The ZFS equivalent
$ sudo zpool create tank raidz2 sdb sdc sdd sde sdf sdg spare sdh
$ sudo zpool replace tank sde sdi &amp;&amp; zpool status tank   # "resilver in progress"
$ sudo zpool scrub tank</pre>
<p>ההתראה היא החלק ששוכחים. RAID שאיבד דיסק ולא סיפר לאף אחד מחכה לשני.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תריץ <code>mdadm --create</code> על הדיסקים של מערך קיים כדי "לתקן" אותו. זה כותב headers חדשים ויכול להרוס את ה-layout. כדי לשחזר, קרא קודם את <code>mdadm --examine</code> על כל דיסק, ואז השתמש ב-<code>mdadm --assemble --force</code>, עדיף על עותקים שנעשו עם <code>ddrescue</code>. וסמן את המקומות של הדיסקים במארז: מי ששולף את הדיסק <em>התקין</em> מ-RAID 5 במצב degraded מסיים את חיי המערך.</blockquote>
<p>כל זה עוסק בדיסקים שאפשר לגעת בהם. מה משתנה כשהדיסק שכור מענן?</p>`
      )
    },
    {
      h: t("RAID in the cloud: usually already done for you", "RAID בענן: בדרך כלל כבר עשו את זה בשבילך"),
      body: t(
`<p>A cloud volume is <em>already</em> kept in several copies. EBS replicates each volume across servers inside its Availability Zone, with ~99.8-99.9% annual durability for gp3 and 99.999% for io2. Azure Managed Disks keep 3 copies in one place (LRS) or spread them across zones (ZRS). GCP Persistent Disk replicates within a zone, and its regional version across two. So a mirror or parity on top protects you from something the provider already handles. Speed is another matter. The table goes case by case:</p>
<table>
<tr><th>Cloud RAID</th><th>Verdict</th><th>Why</th></tr>
<tr><td>RAID 0 across EBS/PD volumes</td><td>✅ Sometimes</td><td>Joins the speed of several volumes: 4 × gp3 at 16,000 IOPS / 1,000 MiB/s = 64,000 IOPS / 4,000 MiB/s, if the instance's EBS bandwidth allows it. One gp3 volume now reaches 80,000 IOPS / 2,000 MiB/s, so check first whether one is enough. One volume lost = array lost, so snapshot all members together (multi-volume crash-consistent snapshots).</td></tr>
<tr><td>RAID 1 across EBS</td><td>❌</td><td>Double the cost and EBS bandwidth for redundancy you already have; doesn't protect against AZ loss (same AZ).</td></tr>
<tr><td>RAID 5/6 across EBS</td><td>❌ AWS explicitly advises against</td><td>Parity writes eat 20-30% of your provisioned IOPS and bandwidth.</td></tr>
<tr><td>RAID 0 on local NVMe (instance store)</td><td>✅ Common</td><td>One fast scratch volume for Spark shuffle, caches, or Kafka/Cassandra data that replicates at the application layer.</td></tr>
<tr><td>Bigger single volume (io2 Block Express, Ultra Disk, Hyperdisk Extreme)</td><td>✅ Usually best</td><td>256K-400K IOPS on one volume, no striping complexity, native snapshots.</td></tr>
</table>
<p>Only RAID 0 survives this list, and for one reason: to join the speed of several volumes when one is not enough. Here is the most common case, four local NVMe disks joined into one fast scratch volume:</p>
<pre># RAID 0 over 4 instance-store NVMe disks (i4i), formatted XFS
$ sudo mdadm --create /dev/md0 --level=0 --raid-devices=4 /dev/nvme{1..4}n1
$ sudo mkfs.xfs /dev/md0 &amp;&amp; sudo mount -o noatime /dev/md0 /scratch</pre>
<p>Remember what RAID 0 means here: lose one disk and everything is gone. For scratch space that is fine.</p>
<blockquote>💡 Real world: in the cloud, redundancy moved <em>up</em> the stack. Instead of RAID under one big server you run 3 database replicas in 3 zones, or Kafka with replication factor 3, or keep the data in S3 with its 11 nines. A disk is allowed to die, and the system goes on.</blockquote>
<p>Back to Tuesday morning. The honest answer to your colleague is "then we may lose data, with odds between 1 in 4 and much worse by the datasheet, so let me check the backup first". Next time, build it as RAID 6 or RAID 10. If you remember one thing, let it be the order of questions: how much can fail, how long does the rebuild take, and only then how much space is left. Because RAID never replaces a backup, continue to <a href="#/lesson/db-backups">database backups</a>, and for the layer above the disks, to <a href="#/lesson/filesystems-compared">filesystems compared</a>.</p>`,
`<p>Volume בענן <em>כבר</em> נשמר בכמה עותקים. EBS משכפל כל volume בין שרתים בתוך ה-Availability Zone שלו, עם durability שנתי של ~99.8-99.9% ב-gp3 ושל 99.999% ב-io2. Azure Managed Disks שומרים 3 עותקים במקום אחד (LRS) או מפזרים אותם בין zones (ZRS). ב-GCP, ה-Persistent Disk משוכפל בתוך zone, והגרסה האזורית שלו בין שניים. לכן mirror או parity מעל זה מגנים עליך ממשהו שהספק כבר מטפל בו. מהירות היא עניין אחר. הטבלה עוברת מקרה מקרה:</p>
<table>
<tr><th>RAID בענן</th><th>שורה תחתונה</th><th>למה</th></tr>
<tr><td>RAID 0 מעל volumes של EBS/PD</td><td>✅ לפעמים</td><td>מחבר את המהירות של כמה volumes: 4 × gp3 ב-16,000 IOPS / 1,000 MiB/s = 64,000 IOPS / 4,000 MiB/s, אם ה-EBS bandwidth של ה-instance מרשה. היום volume אחד של gp3 מגיע ל-80,000 IOPS עם 2,000 MiB/s, אז בדוק קודם אם אחד מספיק. Volume אחד שנעלם = המערך נעלם, אז עושים snapshot לכל החברים יחד (multi-volume crash-consistent snapshots).</td></tr>
<tr><td>RAID 1 מעל EBS</td><td>❌</td><td>כפול עלות וכפול EBS bandwidth בשביל יתירות שכבר יש לך; לא מגן מנפילת AZ (אותו AZ).</td></tr>
<tr><td>RAID 5/6 מעל EBS</td><td>❌ AWS ממליצים במפורש שלא</td><td>כתיבות parity אוכלות 20-30% מה-IOPS וה-bandwidth שהקצית.</td></tr>
<tr><td>RAID 0 על NVMe מקומי (instance store)</td><td>✅ נפוץ</td><td>Volume מהיר אחד ל-scratch: shuffle של Spark, caches, או מידע של Kafka/Cassandra שמשוכפל בשכבת האפליקציה.</td></tr>
<tr><td>Volume בודד גדול יותר (io2 Block Express, Ultra Disk, Hyperdisk Extreme)</td><td>✅ בדרך כלל הכי טוב</td><td>256K-400K IOPS על volume אחד, בלי מורכבות של striping, עם snapshots מובנים.</td></tr>
</table>
<p>רק RAID 0 שורד את הרשימה, ומסיבה אחת: לחבר את המהירות של כמה volumes כשאחד לא מספיק. הנה המקרה הנפוץ ביותר, ארבעה דיסקי NVMe מקומיים שמחוברים ל-volume אחד מהיר של scratch:</p>
<pre># RAID 0 over 4 instance-store NVMe disks (i4i), formatted XFS
$ sudo mdadm --create /dev/md0 --level=0 --raid-devices=4 /dev/nvme{1..4}n1
$ sudo mkfs.xfs /dev/md0 &amp;&amp; sudo mount -o noatime /dev/md0 /scratch</pre>
<p>זכור מה RAID 0 אומר כאן: איבדת דיסק אחד, והכול נעלם. לשטח scratch זה בסדר.</p>
<blockquote>💡 מהשטח: בענן היתירות עברה <em>למעלה</em> ב-stack. במקום RAID מתחת לשרת גדול אחד מריצים 3 replicas של דאטאבייס ב-3 zones, או Kafka עם replication factor של 3, או שומרים את המידע ב-S3 עם 11 התשיעיות שלו. לדיסק מותר למות, והמערכת ממשיכה.</blockquote>
<p>נחזור ליום שלישי בבוקר. התשובה הכנה לקולגה היא "אז אולי נאבד מידע, ולפי ה-datasheet הסיכוי הוא בין 1 ל-4 להרבה יותר גרוע, אז תן לי לבדוק קודם את הגיבוי". בפעם הבאה בונים את זה כ-RAID 6 או כ-RAID 10. אם תזכור דבר אחד, שיהיה זה סדר השאלות: כמה דיסקים יכולים להיכשל, כמה זמן לוקח ה-rebuild, ורק אז כמה נפח נשאר. ומכיוון ש-RAID אף פעם לא מחליף גיבוי, המשך ל<a href="#/lesson/db-backups">גיבויים של מסדי נתונים</a>, ולשכבה שמעל הדיסקים, ב<a href="#/lesson/filesystems-compared">השוואת filesystems</a>.</p>`
      )
    }
  ],
  diagram: `8 x 12 TB, 150 IOPS each, 70% read / 30% write:

 level     usable   survives          IOPS = 1200 / (0.7 + 0.3 x penalty)
 RAID 0    96 TB    0                 1200 / 1.0 = 1200
 RAID 10   48 TB    1 (up to 4)       1200 / 1.3 =  923
 RAID 5    84 TB    1                 1200 / 1.9 =  632
 RAID 6    72 TB    2                 1200 / 2.5 =  480

RAID 5 rebuild, 4 x 12 TB:  read 36 TB = 2.88e14 bits
   URE spec 1e-14  ->  expected 2.88 UREs  ->  P(clean rebuild) = e^-2.88 = ~6%

write hole:  write D' to disk1 ... POWER CUT ... (P' never written)  -> parity stale -> wrong data on next rebuild`,
  handsOn: [
    { cmd: "cat /proc/mdstat && sudo mdadm --detail /dev/md0", what: t("Read array health: [n/m] slots, [UU_U] map, recovery progress and per-disk state.", "קורא את בריאות המערך: מקומות [n/m], מפת [UU_U], התקדמות recovery ומצב כל דיסק.") },
    { cmd: "for f in 1 2 3 4; do truncate -s 1G /tmp/d$f.img; done; for f in 1 2 3 4; do sudo losetup -f /tmp/d$f.img; done; losetup -a", what: t("Build a safe lab: four 1 GiB loop devices you can turn into a throwaway RAID 5 with mdadm --create.", "בונה מעבדה בטוחה: ארבעה loop devices של 1 GiB שאפשר להפוך ל-RAID 5 זמני עם mdadm --create.") },
    { cmd: "sudo mdadm /dev/md127 --fail /dev/loop2 && cat /proc/mdstat", what: t("On the lab array only: simulate a disk failure and watch the array go degraded.", "רק על מערך המעבדה: מדמה כשל דיסק ורואה את המערך עובר ל-degraded.") },
    { cmd: "echo check | sudo tee /sys/block/md0/md/sync_action; watch cat /proc/mdstat", what: t("Run a scrub to find latent bad sectors before a rebuild depends on them.", "מריץ scrub כדי למצוא sectors פגומים רדומים לפני ש-rebuild יהיה תלוי בהם.") },
    { cmd: "zpool status -v", what: t("ZFS: see vdev layout, READ/WRITE/CKSUM error counters and exactly which files are damaged.", "ZFS: רואה את מבנה ה-vdevs, מוני שגיאות READ/WRITE/CKSUM ובדיוק אילו קבצים נפגעו.") }
  ],
  mnemonic: t(
    "0 = speed no seatbelt, 1 = twin, 5 = one spare tire, 6 = two spare tires, 10 = twins in a row. Penalty 1-2-4-6. Big disks + RAID 5 + URE = rebuild roulette.",
    "0 = מהירות בלי חגורה, 1 = תאומים, 5 = גלגל רזרבי אחד, 6 = שני גלגלים רזרביים, 10 = תאומים בשורה. Penalty של 1-2-4-6. דיסקים גדולים + RAID 5 + URE = רולטת rebuild."
  ),
  pitfalls: [
    t("RAID 5 on multi-TB HDDs: the rebuild reads tens of TB under load for a day or more; one URE or second failure loses the array.", "RAID 5 על HDD של כמה TB: ה-rebuild קורא עשרות TB תחת עומס יום ויותר; URE אחד או כשל שני מאבדים את המערך."),
    t("Treating RAID as a backup — deletes, ransomware and corruption replicate to every member instantly.", "להתייחס ל-RAID כגיבוי — מחיקות, ransomware והשחתה משוכפלים לכל החברים מיד."),
    t("Ignoring a failed BBU on a hardware controller: it silently switches to write-through and write latency explodes.", "להתעלם מ-BBU תקול בבקר חומרה: הוא עובר בשקט ל-write-through וה-write latency מתפוצץ."),
    t("Building parity RAID (5/6) across EBS volumes: parity eats 20-30% of provisioned IOPS for redundancy EBS already gives you.", "לבנות RAID עם parity (5/6) מעל volumes של EBS: ה-parity אוכל 20-30% מה-IOPS המוקצים בשביל יתירות ש-EBS כבר נותן.")
  ],
  interview: [
    { q: t("Why is the RAID 5 write penalty 4, and how do controllers hide it?", "למה ה-write penalty של RAID 5 הוא 4, ואיך בקרים מסתירים אותו?"),
      a: t("A partial-stripe write must keep parity consistent: read old data and old parity, compute new parity (old P XOR old D XOR new D), write new data and new parity — 4 IOs. Controllers hide it with a battery/flash-backed cache that acknowledges early and coalesces writes into full stripes, where parity is computed from new data with no reads.", "כתיבה לחלק מ-stripe חייבת לשמור על parity עקבי: לקרוא את המידע הישן ואת ה-parity הישן, לחשב parity חדש (old P XOR old D XOR new D), ולכתוב מידע חדש ו-parity חדש — 4 IOs. בקרים מסתירים את זה עם cache מגובה סוללה/flash שמאשר מוקדם ומאחד כתיבות ל-stripes מלאים, שבהם ה-parity מחושב מהמידע החדש בלי קריאות.") },
    { q: t("Explain the URE argument against RAID 5 on large disks.", "תסביר את הטיעון של URE נגד RAID 5 על דיסקים גדולים."),
      a: t("A rebuild must read every surviving disk end to end with no redundancy left. With a spec URE rate of 1 per 10^14 bits (12.5 TB), rebuilding 4 × 12 TB reads 36 TB ≈ 2.9 expected UREs, so by spec a clean rebuild is unlikely (~6%). Real drives beat the spec, but add long rebuild windows and correlated failures and the risk is unacceptable — use RAID 6/RAID-Z2 or RAID 10, and scrub regularly.", "Rebuild חייב לקרוא כל דיסק ששרד מתחילתו ועד סופו, בלי יתירות שנשארה. עם URE לפי מפרט של 1 ל-10^14 bits (12.5 TB), rebuild של 4 × 12 TB קורא 36 TB ≈ 2.9 UREs צפויים, אז לפי המפרט rebuild נקי לא סביר (~6%). דיסקים אמיתיים טובים מהמפרט, אבל תוסיף חלונות rebuild ארוכים וכשלים מתואמים והסיכון לא קביל — משתמשים ב-RAID 6/RAID-Z2 או RAID 10, ועושים scrub קבוע.") },
    { q: t("You need 60,000 IOPS on AWS for a database. Would you RAID EBS volumes?", "אתה צריך 60,000 IOPS ב-AWS עבור database. היית עושה RAID ל-volumes של EBS?"),
      a: t("First choice: one io2 Block Express volume (up to 256K IOPS) or a high-IOPS gp3 — simpler, native snapshots. If striping is needed, RAID 0 across several gp3 volumes, checking the instance's EBS bandwidth/IOPS limit and using multi-volume snapshots. Never RAID 5/6 (parity eats IOPS) or RAID 1 (EBS is already replicated). For HA, use replicas in another AZ, not disk RAID.", "בחירה ראשונה: volume אחד של io2 Block Express (עד 256K IOPS) או gp3 עם הרבה IOPS — פשוט יותר, עם snapshots מובנים. אם צריך striping, אז RAID 0 מעל כמה volumes של gp3, תוך בדיקת מגבלת ה-EBS bandwidth/IOPS של ה-instance ושימוש ב-multi-volume snapshots. אף פעם לא RAID 5/6 (ה-parity אוכל IOPS) או RAID 1 (EBS כבר משוכפל). ל-HA משתמשים ב-replicas ב-AZ אחר, לא ב-RAID של דיסקים.") }
  ],
  quiz: [
    { q: t("8 × 12 TB disks in RAID 6. Usable capacity?", "8 דיסקים של 12 TB ב-RAID 6. מה הנפח השמיש?"),
      options: [t("96 TB", "96 TB"), t("84 TB", "84 TB"), t("72 TB", "72 TB"), t("48 TB", "48 TB")],
      answer: 2,
      explain: t("RAID 6 = (n − 2) × C = 6 × 12 = 72 TB. 84 TB is RAID 5, 48 TB is RAID 10.", "RAID 6 = (n − 2) × C = 6 × 12 = 72 TB. 84 TB זה RAID 5, 48 TB זה RAID 10.") },
    { q: t("Why did RAID 4 fall out of use while RAID 5 thrived?", "למה RAID 4 יצא משימוש בזמן ש-RAID 5 שגשג?"),
      options: [t("RAID 4 has no parity", "ל-RAID 4 אין parity"), t("RAID 4's dedicated parity disk takes part in every write and becomes the bottleneck", "דיסק ה-parity הייעודי של RAID 4 משתתף בכל כתיבה והופך לצוואר הבקבוק"), t("RAID 4 needs synchronized spindles", "RAID 4 צריך צירים מסונכרנים"), t("RAID 4 can't survive any failure", "RAID 4 לא שורד שום כשל")],
      answer: 1,
      explain: t("Same capacity and protection as RAID 5, but all parity updates hit one disk. RAID 5 rotates parity so writes spread across all disks.", "אותו נפח ואותה הגנה כמו RAID 5, אבל כל עדכוני ה-parity פוגעים בדיסק אחד. RAID 5 מסובב את ה-parity כך שהכתיבות מתפזרות על כל הדיסקים.") },
    { q: t("With 1,200 raw IOPS and a 70/30 read/write mix, roughly how many random IOPS does RAID 5 deliver?", "עם 1,200 IOPS גולמיים ותמהיל של 70/30 קריאה/כתיבה, כמה IOPS אקראיים בערך RAID 5 נותן?"),
      options: [t("~1,200", "~1,200"), t("~923", "~923"), t("~632", "~632"), t("~300", "~300")],
      answer: 2,
      explain: t("1,200 / (0.7 + 0.3 × 4) = 1,200 / 1.9 ≈ 632. RAID 10 would give ~923, RAID 6 480.", "1,200 / (0.7 + 0.3 × 4) = 1,200 / 1.9 ≈ 632. RAID 10 היה נותן ~923, ו-RAID 6 נותן 480.") },
    { q: t("What is the RAID 'write hole' and which design avoids it entirely?", "מה זה ה-'write hole' של RAID ואיזה תכנון נמנע ממנו לגמרי?"),
      options: [t("A gap in striping that wastes space; RAID 0 avoids it", "רווח ב-striping שמבזבז מקום; RAID 0 נמנע ממנו"), t("Power loss between data and parity writes leaves stale parity; ZFS RAID-Z avoids it with copy-on-write full-stripe writes", "נפילת חשמל בין כתיבת המידע לכתיבת ה-parity משאירה parity לא מעודכן; RAID-Z של ZFS נמנע ממנו עם כתיבות CoW של stripe מלא"), t("A missing hot spare; dRAID avoids it", "Hot spare חסר; dRAID נמנע ממנו"), t("A bad sector on the parity disk; RAID 4 avoids it", "Sector פגום בדיסק ה-parity; RAID 4 נמנע ממנו")],
      answer: 1,
      explain: t("Data and parity land on different disks non-atomically. Battery-backed cache or md PPL/journal mitigate it; CoW RAID-Z never overwrites a live stripe, so there's no hole.", "המידע וה-parity נוחתים על דיסקים שונים בלי אטומיות. Cache מגובה סוללה או PPL/journal של md מקטינים את הבעיה; RAID-Z עם CoW אף פעם לא דורס stripe חי, אז אין חור.") }
  ],
  related: ["fs-filesystems-raid", "disks-hdd-ssd-nvme", "filesystems-compared", "storage-io", "db-backups", "pr-backups-strategy", "rel-bcdr"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "s3-deep",
  track: "aws",
  order: 19,
  icon: "🪣",
  level: 3,
  minutes: 18,
  title: t("S3 in Depth: Object Model, Uploads, Access, Encryption, Events", "S3 לעומק: מודל האובייקטים, העלאות, הרשאות, הצפנה ו-events"),
  tldr: t(
    "S3 is a flat key → object store (no real folders) with strong read-after-write consistency and 11 nines of durability. Big files go up in multipart (5 MiB-5 GiB parts, max 10,000), browsers upload through presigned URLs, access is IAM + bucket policy with ACLs disabled and Block Public Access on, every object is encrypted (SSE-S3 by default, SSE-KMS + Bucket Keys for control), and changes flow out as events. Most S3 disasters are a public bucket or an over-privileged role, not a lost disk.",
    "S3 הוא מאגר שטוח של key ← object (בלי תיקיות אמיתיות) עם strong read-after-write consistency ו-11 תשיעיות של durability. קבצים גדולים עולים ב-multipart (חלקים של 5 MiB עד 5 GiB, עד 10,000 חלקים), דפדפנים מעלים דרך presigned URLs, הרשאות הן IAM + bucket policy כש-ACLs כבויים ו-Block Public Access דלוק, כל אובייקט מוצפן (SSE-S3 כברירת מחדל, SSE-KMS עם Bucket Keys לשליטה), ושינויים יוצאים החוצה כ-events. רוב האסונות ב-S3 הם bucket ציבורי או role עם יותר מדי הרשאות, לא דיסק שהלך לאיבוד."
  ),
  intro: t(
    `<p>Your first task in a new team sounds small: "Let users upload videos, and keep them in S3." You create a bucket, which is S3's name for a container of files, and write an API that receives the file and saves it. It works on your laptop. Then the questions arrive. Why does the API fall over when ten people upload at once? Who can open these files? Someone renamed a "folder" and the script has been running for hours. And why is there a line on the bill for files that nobody can find?</p>
<p>All of these come from the same place: S3 looks like a disk, but it isn't one. This lesson builds the right picture step by step: how objects are stored, how large files move, who gets in, how encryption works, and how S3 tells you that something changed. By the end you will be able to design that upload feature properly and avoid the mistakes that put companies in the news.</p>`,
    `<p>המשימה הראשונה שלך בצוות חדש נשמעת קטנה: "תן למשתמשים להעלות סרטונים, ותשמור אותם ב-S3". אתה יוצר bucket, ככה S3 קורא למיכל של קבצים, וכותב API שמקבל את הקובץ ושומר אותו. על הלפטופ זה עובד. ואז מגיעות השאלות. למה ה-API נופל כשעשרה אנשים מעלים בבת אחת? מי יכול לפתוח את הקבצים האלה? מישהו שינה שם ל"תיקייה", והסקריפט רץ כבר שעות. ולמה יש בחשבון שורה על קבצים שאף אחד לא מוצא?</p>
<p>כל אלה מגיעים מאותו מקום: S3 נראה כמו דיסק, אבל הוא לא. השיעור בונה את התמונה הנכונה צעד אחרי צעד: איך אובייקטים נשמרים, איך קבצים גדולים עוברים, מי נכנס, איך עובדת ההצפנה, ואיך S3 מודיע שמשהו השתנה. בסוף תוכל לתכנן את ההעלאה הזאת כמו שצריך, ולהימנע מהטעויות שמכניסות חברות לחדשות.</p>`
  ),
  analogy: t(
    "S3 is a gigantic coat check with infinite hooks. You hand over a coat (object), get a ticket with a unique label (key), and the label can look like 'floor2/row5/coat.jpg' — but there are no floors or rows, only labels sorted alphabetically. The coat check never loses a coat (11 nines), but it gives a coat to anyone holding a valid ticket: a presigned URL is a ticket you print for a guest that expires at midnight, and a public bucket is taping all tickets to the front door.",
    "S3 הוא מלתחה ענקית עם אינסוף ווים. אתה מוסר מעיל (object), מקבל כרטיס עם תווית ייחודית (key), והתווית יכולה להיראות כמו 'floor2/row5/coat.jpg' — אבל אין קומות ואין שורות, רק תוויות שממוינות לפי א-ב. המלתחה אף פעם לא מאבדת מעיל (11 תשיעיות), אבל היא נותנת מעיל לכל מי שמחזיק כרטיס תקף: presigned URL זה כרטיס שאתה מדפיס לאורח ופג בחצות, ו-bucket ציבורי זה להדביק את כל הכרטיסים על דלת הכניסה."
  ),
  sections: [
    {
      h: t("Buckets, keys and objects, and why there are no folders", "Buckets, keys ואובייקטים, ולמה אין תיקיות"),
      body: t(
`<p>S3 is <strong>object storage</strong>: you hand it a whole file with a name, and later ask for it by that name over HTTP. How it differs from disks and file shares is in <a href="#/lesson/cloud-storage">cloud storage</a>, and prices, classes and cleanup rules are in <a href="#/lesson/cloud-storage-lifecycle">the storage lifecycle lesson</a>. Here we care about <em>building</em> on it, and four words are enough to start:</p>
<ul>
<li>A <strong>bucket</strong> is a container that lives in one region. Its name (3-63 characters) must by default be unique among all AWS customers. An account can have 10,000 general purpose buckets by default (it was 100 until late 2024).</li>
<li>A <strong>key</strong> is the object's full name, up to 1,024 bytes of UTF-8.</li>
<li>An <strong>object</strong> is the bytes, plus system metadata (Content-Type, ETag, storage class), up to 2 KB of your own metadata (<code>x-amz-meta-*</code>) and up to 10 tags. It can't be edited: changing one byte means uploading the whole object again.</li>
<li>A <strong>version ID</strong> appears when you turn versioning on. Each PUT then creates a new version, and DELETE only adds a marker that hides the object.</li>
</ul>
<p>The key is where people go wrong. <code>invoices/2026/11/inv-0042.pdf</code> looks like a path, but it is <em>one flat name</em>, and the slash is an ordinary character. When the console shows folders, it calls <code>ListObjectsV2</code> with <code>Prefix=invoices/2026/</code> and <code>Delimiter=/</code>, and S3 groups the longer names into <code>CommonPrefixes</code>. The "Create folder" button just writes an empty object named <code>invoices/</code>.</p>
<p>This explains the script that ran for hours. There is <strong>no rename</strong>, only copy and delete, so "renaming" a folder of 10 million objects is 20 million requests. Listing is slow too, at most 1,000 keys per call. And you can't lock a "folder". You can only write a policy that mentions its prefix.</p>
<p>You can inspect an object without downloading it. Look at the end of the ETag, S3's fingerprint of the content:</p>
<pre>$ aws s3api head-object --bucket acme-media --key videos/launch.mp4
{
    "AcceptRanges": "bytes",
    "LastModified": "2026-11-12T09:41:07+00:00",
    "ContentLength": 734003200,
    "ETag": "\\"9b2cf535f27731c974343645a3985328-88\\"",
    "VersionId": "3HL4kqtJlcpXroDTDmJ.rmSpXd3dIbrH",
    "ContentType": "video/mp4",
    "ServerSideEncryption": "aws:kms",
    "BucketKeyEnabled": true,
    "StorageClass": "STANDARD_IA"
}</pre>
<p>The <code>-88</code> says that the file arrived in 88 parts (700 MiB / 8 MiB = 87.5, rounded up). In that case the ETag is <em>not</em> the file's MD5, so don't use it to check that a file is intact. Use the <code>x-amz-checksum-*</code> headers (SHA-256 or CRC).</p>
<p>How safe is the object now? S3 makes two different promises. <strong>Durability</strong> is about losing data: 11 nines mean a yearly loss probability of 10^-11 per object, so with 10 billion objects you would expect to lose about 0.1 a year. <strong>Availability</strong> is about answering you: S3 Standard is designed for 99.99%, and AWS pays credits only below 99.9%. A request can fail with a 503 while every byte is safe. So write code that retries, and don't plan for lost files.</p>
<p>The file came in 88 parts. Why, and who sent them?</p>`,
`<p>S3 הוא <strong>object storage</strong>: אתה מוסר לו קובץ שלם עם שם, ואחר כך מבקש אותו לפי השם הזה ב-HTTP. ההבדל בינו לבין דיסקים ותיקיות משותפות מוסבר בשיעור על <a href="#/lesson/cloud-storage">אחסון בענן</a>, והמחירים, ה-classes וחוקי הניקוי נמצאים <a href="#/lesson/cloud-storage-lifecycle">בשיעור על ה-lifecycle של אחסון</a>. כאן מעניין אותנו איך <em>בונים</em> עליו, וארבע מילים מספיקות כדי להתחיל:</p>
<ul>
<li><strong>Bucket</strong> הוא מיכל שנמצא ב-region אחד. השם שלו (3 עד 63 תווים) חייב כברירת מחדל להיות ייחודי בין כל לקוחות AWS. ל-account מותר כברירת מחדל 10,000 general purpose buckets (עד סוף 2024 זה היה 100).</li>
<li><strong>Key</strong> הוא השם המלא של האובייקט, עד 1,024 bytes של UTF-8.</li>
<li><strong>Object</strong> הוא ה-bytes עצמם, ועוד metadata של המערכת (Content-Type, ETag, storage class), עד 2 KB של metadata משלך (<code>x-amz-meta-*</code>) ועד 10 tags. אי אפשר לערוך אותו: כדי לשנות byte אחד מעלים שוב את כל האובייקט.</li>
<li><strong>Version ID</strong> מופיע כשמדליקים versioning. כל PUT יוצר אז גרסה חדשה, ו-DELETE רק מוסיף סימון שמסתיר את האובייקט.</li>
</ul>
<p>ב-key אנשים טועים. <code>invoices/2026/11/inv-0042.pdf</code> נראה כמו נתיב, אבל הוא <em>שם שטוח אחד</em>, והלוכסן הוא תו רגיל. כשה-console מראה תיקיות, הוא קורא ל-<code>ListObjectsV2</code> עם <code>Prefix=invoices/2026/</code> ועם <code>Delimiter=/</code>, ו-S3 מקבץ את השמות הארוכים יותר ל-<code>CommonPrefixes</code>. הכפתור "Create folder" פשוט כותב אובייקט ריק בשם <code>invoices/</code>.</p>
<p>זה מסביר את הסקריפט שרץ שעות. <strong>אין rename</strong>, יש רק העתקה ומחיקה, ולכן "שינוי שם" לתיקייה של 10 מיליון אובייקטים הוא 20 מיליון בקשות. גם רשימה היא דבר איטי, לכל היותר 1,000 keys בכל קריאה. ואי אפשר לנעול "תיקייה". אפשר רק לכתוב policy שמזכיר את ה-prefix שלה.</p>
<p>אפשר לבדוק אובייקט בלי להוריד אותו. הסתכל על הסוף של ה-ETag, טביעת האצבע של התוכן ב-S3:</p>
<pre>$ aws s3api head-object --bucket acme-media --key videos/launch.mp4
{
    "AcceptRanges": "bytes",
    "LastModified": "2026-11-12T09:41:07+00:00",
    "ContentLength": 734003200,
    "ETag": "\\"9b2cf535f27731c974343645a3985328-88\\"",
    "VersionId": "3HL4kqtJlcpXroDTDmJ.rmSpXd3dIbrH",
    "ContentType": "video/mp4",
    "ServerSideEncryption": "aws:kms",
    "BucketKeyEnabled": true,
    "StorageClass": "STANDARD_IA"
}</pre>
<p>הסיומת <code>-88</code> אומרת שהקובץ הגיע ב-88 חלקים (700 MiB חלקי 8 MiB הם 87.5, ומעגלים למעלה). במקרה כזה ה-ETag הוא <em>לא</em> ה-MD5 של הקובץ, אז אל תשתמש בו כדי לבדוק שהקובץ שלם. יש בשביל זה את ה-headers של <code>x-amz-checksum-*</code> (עם SHA-256 או CRC).</p>
<p>כמה האובייקט בטוח עכשיו? S3 נותן שתי הבטחות שונות. <strong>Durability</strong> עוסק באובדן מידע: 11 תשיעיות הן הסתברות אובדן שנתית של 10^-11 לכל אובייקט, ולכן עם 10 מיליארד אובייקטים צפוי לך לאבד בערך 0.1 אובייקט בשנה. <strong>Availability</strong> עוסק בשאלה אם עונים לך: S3 Standard מתוכנן ל-99.99%, ו-AWS משלמת זיכויים רק מתחת ל-99.9%. בקשה יכולה להיכשל עם 503 בזמן שכל ה-bytes בטוחים. לכן כתוב קוד שמנסה שוב, ואל תתכנן לפי קבצים שהולכים לאיבוד.</p>
<p>הקובץ הגיע ב-88 חלקים. למה, ומי שלח אותם?</p>`
      )
    },
    {
      h: t("Moving large files, without passing them through your API", "להעביר קבצים גדולים, בלי להעביר אותם דרך ה-API שלך"),
      body: t(
`<p>Sending a large file in one request is fragile, because one network hiccup at 95% sends you back to zero. So S3 offers <strong>multipart upload</strong>: you cut the file into parts, send them in parallel, and repeat only a part that failed. These are the limits:</p>
<table>
<tr><th>Limit</th><th>Value</th></tr>
<tr><td>Single PUT</td><td>up to 5 GiB (use multipart above ~100 MB anyway)</td></tr>
<tr><td>Multipart part size</td><td>5 MiB - 5 GiB (last part may be smaller)</td></tr>
<tr><td>Parts per upload</td><td>10,000</td></tr>
<tr><td>Max object size</td><td>50 TB (it was 5 TB until late 2025)</td></tr>
</table>
<p>It takes three calls: <code>CreateMultipartUpload</code>, then the parts, then <code>CompleteMultipartUpload</code> with the list of part ETags. The limit of 10,000 parts decides the part size. With 8 MiB parts you can't pass ~78 GiB, and a 100 GiB file would need 12,800 parts. A 5 TB object needs parts of ~525 MiB or more. The AWS CLI and SDKs increase the size for you. An uploader you wrote yourself may not.</p>
<p>And here is the strange line on the bill. An upload that started and was never completed or cancelled keeps its parts, <strong>invisible in <code>aws s3 ls</code> but billed</strong>. These commands find such uploads and cancel one:</p>
<pre>$ aws s3api list-multipart-uploads --bucket acme-media \\
    --query 'Uploads[].{Key:Key,Started:Initiated,Id:UploadId}' --output table
$ aws s3api abort-multipart-upload --bucket acme-media --key raw/big.mov --upload-id 2~fYk...</pre>
<p>Don't rely on doing this by hand. Add the lifecycle rule <code>AbortIncompleteMultipartUpload</code> to every bucket, and S3 cleans up by itself.</p>
<p>Now to the API that fell over. The video went from the browser to your server and from there to S3, so your server carried every byte twice. A <strong>presigned URL</strong> removes it from the path. It is a link that lets someone without AWS credentials GET or PUT one specific object, for a limited time. Your backend signs it with its own credentials, without any call to AWS. The sample shows a download link and then code that makes an upload link:</p>
<pre>$ aws s3 presign s3://acme-media/videos/launch.mp4 --expires-in 900
https://acme-media.s3.eu-west-1.amazonaws.com/videos/launch.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256
  &amp;X-Amz-Credential=ASIA...%2F20261114%2Feu-west-1%2Fs3%2Faws4_request&amp;X-Amz-Date=20261114T101500Z
  &amp;X-Amz-Expires=900&amp;X-Amz-Security-Token=...&amp;X-Amz-SignedHeaders=host&amp;X-Amz-Signature=5f1c...

# Python: browser uploads straight to S3, your API never touches the bytes
url = s3.generate_presigned_url("put_object",
        Params={"Bucket": "acme-uploads", "Key": f"u/{user_id}/{uuid4()}.jpg",
                "ContentType": "image/jpeg"}, ExpiresIn=300)</pre>
<p>Look at <code>X-Amz-Expires=900</code> in the link: it is good for 15 minutes. The maximum is 7 days, with one trap. A link signed with temporary credentials dies when those credentials expire. A Lambda function always has temporary ones, so its "7-day link" may stop working after a few hours.</p>
<p>Treat the link like a key: whoever holds it can use it. Keep it short-lived and sign one exact object name. If you also need to limit the file size (<code>content-length-range</code>) or allow a whole prefix, use a <strong>presigned POST</strong>, which supports such conditions.</p>
<p>How much traffic can this take? S3 handles at least 3,500 writes (PUT/COPY/POST/DELETE) and 11,000 reads (GET/HEAD) per second <em>per partitioned prefix</em>. It splits busy prefixes by itself, and may answer <code>503 SlowDown</code> for a while as it does. Ten prefixes give about 110,000 reads per second. If thousands of clients read the same object, put CloudFront, the AWS CDN, in front.</p>
<p>So the link opens a door for one guest. Who controls all the other doors?</p>`,
`<p>לשלוח קובץ גדול בבקשה אחת זה שביר, כי תקלת רשת קטנה ב-95% מחזירה אותך לאפס. לכן ב-S3 יש <strong>multipart upload</strong>: חותכים את הקובץ לחלקים, שולחים אותם במקביל, וחוזרים רק על חלק שנכשל. אלה המגבלות:</p>
<table>
<tr><th>מגבלה</th><th>ערך</th></tr>
<tr><td>PUT בודד</td><td>עד 5 GiB (בכל מקרה עדיף multipart מעל ~100 MB)</td></tr>
<tr><td>גודל חלק ב-multipart</td><td>5 MiB עד 5 GiB (החלק האחרון יכול להיות קטן יותר)</td></tr>
<tr><td>חלקים להעלאה</td><td>10,000</td></tr>
<tr><td>גודל אובייקט מקסימלי</td><td>50 TB (עד סוף 2025 זה היה 5 TB)</td></tr>
</table>
<p>זה דורש שלוש קריאות: <code>CreateMultipartUpload</code>, אחריה החלקים, ואז <code>CompleteMultipartUpload</code> עם רשימת ה-ETags של החלקים. המגבלה של 10,000 חלקים קובעת את גודל החלק. עם חלקים של 8 MiB אי אפשר לעבור ~78 GiB, וקובץ של 100 GiB היה צריך 12,800 חלקים. אובייקט של 5 TB צריך חלקים של ~525 MiB ומעלה. ה-CLI וה-SDKs של AWS מגדילים את החלקים בשבילך. קוד העלאה שכתבת בעצמך אולי לא.</p>
<p>והנה השורה המוזרה בחשבון. העלאה שהתחילה ואף פעם לא הושלמה או בוטלה שומרת את החלקים שלה, <strong>לא רואים אותם ב-<code>aws s3 ls</code> אבל משלמים עליהם</strong>. הפקודות האלה מוצאות העלאות כאלה ומבטלות אחת:</p>
<pre>$ aws s3api list-multipart-uploads --bucket acme-media \\
    --query 'Uploads[].{Key:Key,Started:Initiated,Id:UploadId}' --output table
$ aws s3api abort-multipart-upload --bucket acme-media --key raw/big.mov --upload-id 2~fYk...</pre>
<p>אל תסמוך על ניקוי ידני. הוסף לכל bucket את חוק ה-lifecycle בשם <code>AbortIncompleteMultipartUpload</code>, ו-S3 ינקה לבד.</p>
<p>עכשיו ל-API שנפל. הסרטון עבר מהדפדפן לשרת שלך ומשם ל-S3, כלומר השרת סחב כל byte פעמיים. <strong>Presigned URL</strong> מוציא אותו מהדרך. זה קישור שנותן למי שאין לו credentials של AWS לעשות GET או PUT לאובייקט אחד מסוים, לזמן מוגבל. ה-backend שלך חותם עליו עם ה-credentials שלו, בלי שום קריאה ל-AWS. הדוגמה מראה קישור הורדה, ואחריו קוד שיוצר קישור העלאה:</p>
<pre>$ aws s3 presign s3://acme-media/videos/launch.mp4 --expires-in 900
https://acme-media.s3.eu-west-1.amazonaws.com/videos/launch.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256
  &amp;X-Amz-Credential=ASIA...%2F20261114%2Feu-west-1%2Fs3%2Faws4_request&amp;X-Amz-Date=20261114T101500Z
  &amp;X-Amz-Expires=900&amp;X-Amz-Security-Token=...&amp;X-Amz-SignedHeaders=host&amp;X-Amz-Signature=5f1c...

# Python: browser uploads straight to S3, your API never touches the bytes
url = s3.generate_presigned_url("put_object",
        Params={"Bucket": "acme-uploads", "Key": f"u/{user_id}/{uuid4()}.jpg",
                "ContentType": "image/jpeg"}, ExpiresIn=300)</pre>
<p>הסתכל על <code>X-Amz-Expires=900</code> בתוך הקישור: הוא תקף ל-15 דקות. המקסימום הוא 7 ימים, עם מלכודת אחת. קישור שנחתם עם credentials זמניים מת כשהם פגים. לפונקציית Lambda יש תמיד credentials זמניים, ולכן "קישור ל-7 ימים" שלה יכול להפסיק לעבוד אחרי כמה שעות.</p>
<p>התייחס לקישור כמו למפתח: מי שמחזיק אותו יכול להשתמש בו. תן לו חיים קצרים, וחתום על שם מדויק של אובייקט אחד. אם צריך גם להגביל את גודל הקובץ (<code>content-length-range</code>) או לאשר prefix שלם, השתמש <strong>ב-presigned POST</strong>, שתומך בתנאים כאלה.</p>
<p>כמה תעבורה זה מחזיק? S3 מטפל לפחות ב-3,500 כתיבות (PUT/COPY/POST/DELETE) וב-11,000 קריאות (GET/HEAD) בשנייה <em>לכל prefix מחולק</em>. הוא מפצל prefixes עמוסים לבד, ובזמן הפיצול עלול לענות <code>503 SlowDown</code> לזמן מה. עשרה prefixes נותנים בערך 110,000 קריאות בשנייה. אם אלפי לקוחות קוראים את אותו אובייקט, שים לפניו את CloudFront, ה-CDN של AWS.</p>
<p>הקישור פותח דלת לאורח אחד. מי שולט בכל שאר הדלתות?</p>`
      )
    },
    {
      h: t("Who gets in: IAM, bucket policies and Block Public Access", "מי נכנס: IAM, bucket policies ו-Block Public Access"),
      body: t(
`<p>Permissions can be written in two main places. An <strong>IAM policy</strong> is attached to the caller, a user or a role, and says what it may do. A <strong>bucket policy</strong> is attached to the bucket and says who may enter. One rule comes before everything: <strong>an explicit Deny anywhere wins</strong>. After that, it depends on who is asking:</p>
<table>
<tr><th>Caller</th><th>Needs</th></tr>
<tr><td>Same account</td><td>Allow in the <strong>IAM policy OR</strong> the <strong>bucket policy</strong></td></tr>
<tr><td>Other account</td><td>Allow in the bucket policy <strong>AND</strong> in the caller's own IAM policy</td></tr>
<tr><td>Anonymous</td><td>Public bucket policy — blocked by Block Public Access</td></tr>
<tr><td>Everyone</td><td>Also must pass SCPs/RCPs (Organizations), VPC endpoint policies, and KMS key policy for SSE-KMS objects</td></tr>
</table>
<p>The difference between the first two rows causes many support tickets. Inside one account, one "yes" is enough. Between accounts, both sides must say yes. The last row lists further gates that everybody must pass, such as organization-wide rules (SCPs/RCPs).</p>
<p>Three features are worth knowing by name:</p>
<ul>
<li><strong>ACLs</strong> are the original per-object permissions from 2006. Since April 2023 new buckets have them disabled (<strong>Object Ownership = Bucket owner enforced</strong>), and the bucket owner owns everything inside, including files uploaded by other accounts. Leave it that way.</li>
<li><strong>Block Public Access (BPA)</strong> is a safety net above the policies, with four switches: <code>BlockPublicAcls</code>, <code>IgnorePublicAcls</code>, <code>BlockPublicPolicy</code> and <code>RestrictPublicBuckets</code>. It is on by default for new buckets since April 2023. Turn it on for the whole <strong>account</strong>, so that nobody can open a bucket by mistake. A static website doesn't need a public bucket: put CloudFront in front, with Origin Access Control.</li>
<li><strong>Access points</strong> are extra named entrances to a bucket, each with its own policy, and optionally reachable only from your private network (VPC). Instead of one 400-line bucket policy for 30 teams, each application gets an entrance limited to its prefix.</li>
</ul>
<p>Here is a real bucket policy with three statements. Read the <code>Sid</code> and <code>Effect</code> of each first, and guess what it does:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "DenyNonTLS", "Effect": "Deny", "Principal": "*", "Action": "s3:*",
      "Resource": ["arn:aws:s3:::acme-data", "arn:aws:s3:::acme-data/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } } },
    { "Sid": "OnlyFromOurVpcEndpoint", "Effect": "Deny", "Principal": "*",
      "Action": ["s3:GetObject", "s3:PutObject"], "Resource": "arn:aws:s3:::acme-data/*",
      "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d4e5f" } } },
    { "Sid": "AnalyticsAccountReadReports", "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:role/athena-reader" },
      "Action": "s3:GetObject", "Resource": "arn:aws:s3:::acme-data/reports/*" }
  ]
}</pre>
<p>The first refuses any request without TLS. The second refuses to read or write objects unless the request comes through one VPC endpoint, a private door from your network to S3. The third lets a role in another account read the reports. Remember that the role's own account must allow it too, and that the second statement applies to it as well.</p>
<p>These commands turn on BPA for the account, and then ask AWS whether it considers a bucket public:</p>
<pre>$ aws s3control put-public-access-block --account-id 111122223333 \\
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
$ aws s3api get-bucket-policy-status --bucket acme-data
{ "PolicyStatus": { "IsPublic": false } }</pre>
<blockquote>⚠️ Production tip: a <code>Deny</code> on <code>aws:SourceVpce</code> also blocks the console, your CI and your laptop. Add an exception for an admin role (<code>aws:PrincipalArn</code>) <em>before</em> you apply it, or you may need the root user to delete the policy. IAM Access Analyzer lists buckets shared outside your account or organization, so check it after every policy change.</blockquote>
<p>Policies decide who may read the file. Encryption adds a second lock.</p>`,
`<p>הרשאות נכתבות בשני מקומות עיקריים. <strong>IAM policy</strong> מחובר לקורא, משתמש או role, ואומר מה מותר לו לעשות. <strong>Bucket policy</strong> מחובר ל-bucket ואומר מי רשאי להיכנס. כלל אחד קודם להכול: <strong>Deny מפורש מנצח, בכל מקום שהוא נמצא</strong>. אחרי זה, תלוי מי מבקש:</p>
<table>
<tr><th>מי קורא</th><th>מה צריך</th></tr>
<tr><td>אותו account</td><td>Allow ב-<strong>IAM policy או</strong> ב-<strong>bucket policy</strong></td></tr>
<tr><td>Account אחר</td><td>Allow ב-bucket policy <strong>וגם</strong> ב-IAM policy של הקורא עצמו</td></tr>
<tr><td>אנונימי</td><td>Bucket policy ציבורי — נחסם ע"י Block Public Access</td></tr>
<tr><td>כולם</td><td>חייבים לעבור גם SCPs/RCPs (Organizations), VPC endpoint policies, ו-key policy של KMS לאובייקטים עם SSE-KMS</td></tr>
</table>
<p>ההבדל בין שתי השורות הראשונות אחראי להרבה פניות לתמיכה. בתוך account אחד מספיק "כן" אחד. בין accounts, שני הצדדים צריכים להגיד כן. השורה האחרונה מונה שערים נוספים שכולם חייבים לעבור, כמו חוקים ברמת הארגון (SCPs/RCPs).</p>
<p>שלוש יכולות שכדאי להכיר בשם:</p>
<ul>
<li><strong>ACLs</strong> הן ההרשאות המקוריות לכל אובייקט, מ-2006. מאפריל 2023 הן כבויות ב-buckets חדשים (<strong>Object Ownership = Bucket owner enforced</strong>), ובעל ה-bucket הוא הבעלים של כל מה שבפנים, גם של קבצים שהועלו מ-accounts אחרים. השאר את זה ככה.</li>
<li><strong>Block Public Access (BPA)</strong> הוא רשת ביטחון מעל ה-policies, עם ארבעה מתגים: <code>BlockPublicAcls</code>, <code>IgnorePublicAcls</code>, <code>BlockPublicPolicy</code> וגם <code>RestrictPublicBuckets</code>. הוא דלוק כברירת מחדל ב-buckets חדשים מאפריל 2023. הדלק אותו לכל <strong>ה-account</strong>, כדי שאף אחד לא יפתח bucket בטעות. אתר סטטי לא צריך bucket ציבורי: שים לפניו CloudFront עם Origin Access Control.</li>
<li><strong>Access points</strong> הן כניסות נוספות עם שם ל-bucket, לכל אחת policy משלה, ואפשר להגביל אותן לרשת הפרטית שלך (VPC). במקום bucket policy אחד של 400 שורות ל-30 צוותים, כל אפליקציה מקבלת כניסה שמוגבלת ל-prefix שלה.</li>
</ul>
<p>הנה bucket policy אמיתי עם שלושה סעיפים. קרא קודם את <code>Sid</code> ואת <code>Effect</code> של כל אחד, ונחש מה הוא עושה:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "DenyNonTLS", "Effect": "Deny", "Principal": "*", "Action": "s3:*",
      "Resource": ["arn:aws:s3:::acme-data", "arn:aws:s3:::acme-data/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } } },
    { "Sid": "OnlyFromOurVpcEndpoint", "Effect": "Deny", "Principal": "*",
      "Action": ["s3:GetObject", "s3:PutObject"], "Resource": "arn:aws:s3:::acme-data/*",
      "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d4e5f" } } },
    { "Sid": "AnalyticsAccountReadReports", "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:role/athena-reader" },
      "Action": "s3:GetObject", "Resource": "arn:aws:s3:::acme-data/reports/*" }
  ]
}</pre>
<p>הראשון מסרב לכל בקשה בלי TLS. השני מסרב לקרוא או לכתוב אובייקטים אם הבקשה לא הגיעה דרך VPC endpoint אחד, דלת פרטית מהרשת שלך ל-S3. השלישי מרשה ל-role ב-account אחר לקרוא את הדוחות. זכור שגם ה-account של ה-role צריך להרשות את זה, ושהסעיף השני חל גם עליו.</p>
<p>הפקודות האלה מדליקות BPA לכל ה-account, ואז שואלות את AWS אם היא מחשיבה bucket מסוים כציבורי:</p>
<pre>$ aws s3control put-public-access-block --account-id 111122223333 \\
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
$ aws s3api get-bucket-policy-status --bucket acme-data
{ "PolicyStatus": { "IsPublic": false } }</pre>
<blockquote>⚠️ טיפ לפרודקשן: <code>Deny</code> על <code>aws:SourceVpce</code> חוסם גם את ה-console, את ה-CI ואת הלפטופ שלך. הוסף חריג ל-role של admin (<code>aws:PrincipalArn</code>) <em>לפני</em> שאתה מחיל אותו, אחרת אולי תצטרך את ה-root user כדי למחוק את ה-policy. IAM Access Analyzer מציג buckets שמשותפים מחוץ ל-account או לארגון, אז בדוק אותו אחרי כל שינוי ב-policy.</blockquote>
<p>ה-policies מחליטים מי רשאי לקרוא את הקובץ. הצפנה מוסיפה מנעול שני.</p>`
      )
    },
    {
      h: t("Encryption: the free default, and when you want your own key", "הצפנה: ברירת המחדל בחינם, ומתי תרצה מפתח משלך"),
      body: t(
`<p>Every object in S3 is encrypted on disk, whether you asked for it or not. What you choose is who holds the key, and what that gives you. SSE stands for server-side encryption: S3 encrypts when it writes and decrypts when it reads.</p>
<table>
<tr><th>Mode</th><th>Who holds the key</th><th>What it adds</th><th>Cost / limits</th></tr>
<tr><td><strong>SSE-S3</strong> (AES-256)</td><td>S3, fully managed</td><td>Encryption at rest. <strong>Default for every new object since January 2023.</strong></td><td>Free</td></tr>
<tr><td><strong>SSE-KMS</strong></td><td>AWS KMS key (AWS-managed or your customer-managed key)</td><td>A second permission gate (<code>kms:Decrypt</code>), CloudTrail log of every key use, key rotation, can disable the key = crypto-shred</td><td>$0.03 per 10,000 KMS requests; KMS request quotas (thousands to tens of thousands per second per region, shared)</td></tr>
<tr><td><strong>DSSE-KMS</strong></td><td>KMS, two layers</td><td>Dual-layer encryption for compliance regimes that demand it</td><td>More KMS cost</td></tr>
<tr><td><strong>SSE-C</strong></td><td>You send the key with every request; S3 never stores it</td><td>Key never at rest in AWS</td><td>Lose the key = lose the data; HTTPS required; off by default since April 2026</td></tr>
</table>
<p>If SSE-S3 is free, why use KMS, the AWS key service? Because it turns "may read the bucket" into "may read the bucket <em>and</em> use this key". A leaked role with <code>s3:GetObject</code> but without <code>kms:Decrypt</code> gets <code>AccessDenied</code>. The same lock surprises people between accounts: the key's own policy must allow the other account too, and this is the most common reason for "the bucket policy allows it but I still get AccessDenied".</p>
<p>The price is in the number of requests. Every PUT calls <code>GenerateDataKey</code> and every GET calls <code>Decrypt</code>. At 100 million GETs a month that is 100M / 10,000 × $0.03 = <strong>$300/month</strong> for KMS alone. In a spike you may also hit the KMS request quota, and it shows up as 503 errors from S3 (<code>ThrottlingException</code>).</p>
<p>An <strong>S3 Bucket Key</strong> solves both. S3 gets one short-lived key for the bucket and reuses it for many objects, which cuts KMS calls by up to 99%, here to about $3. Look for <code>BucketKeyEnabled</code> in the command that sets the bucket's default encryption:</p>
<pre>$ aws s3api put-bucket-encryption --bucket acme-data --server-side-encryption-configuration '{
  "Rules": [{ "ApplyServerSideEncryptionByDefault": {
                "SSEAlgorithm": "aws:kms",
                "KMSMasterKeyID": "arn:aws:kms:eu-west-1:111122223333:key/1a2b3c4d-..." },
              "BucketKeyEnabled": true }] }'
$ aws s3 cp report.parquet s3://acme-data/reports/ --sse aws:kms</pre>
<p>From now on, every new object is encrypted with your KMS key, even if the uploader didn't ask for it.</p>
<blockquote>⚠️ Production tip: with SSE-C the customer sends the key, and that can be turned against you. In January 2025 the "Codefinger" ransomware campaign used stolen AWS keys to re-encrypt victims' objects with SSE-C and the attacker's key, then set lifecycle rules to delete them in 7 days. AWS can't decrypt such data for you. Since April 2026 SSE-C is disabled by default on new buckets, and on existing ones in accounts that never used it. On other buckets block it yourself, for example with a bucket policy that denies requests carrying <code>s3:x-amz-server-side-encryption-customer-algorithm</code>. Keep versioning and Object Lock on critical buckets, and avoid long-lived access keys.</blockquote>
<p>The video is now stored, protected and encrypted. Next, something has to process it. How does your code learn that it arrived?</p>`,
`<p>כל אובייקט ב-S3 מוצפן על הדיסק, בין אם ביקשת ובין אם לא. מה שאתה בוחר הוא מי מחזיק את המפתח, ומה זה נותן לך. SSE הוא server-side encryption: S3 מצפין כשהוא כותב ומפענח כשהוא קורא.</p>
<table>
<tr><th>מצב</th><th>מי מחזיק את המפתח</th><th>מה זה מוסיף</th><th>עלות / מגבלות</th></tr>
<tr><td><strong>SSE-S3</strong> (AES-256)</td><td>S3, מנוהל לגמרי</td><td>הצפנה at rest. <strong>ברירת המחדל לכל אובייקט חדש מינואר 2023.</strong></td><td>בחינם</td></tr>
<tr><td><strong>SSE-KMS</strong></td><td>מפתח KMS (AWS-managed או customer-managed שלך)</td><td>שער הרשאות שני (<code>kms:Decrypt</code>), לוג ב-CloudTrail לכל שימוש במפתח, rotation, וכיבוי המפתח = crypto-shred</td><td>$0.03 ל-10,000 בקשות KMS; quotas של KMS (אלפים עד עשרות אלפים בשנייה ל-region, משותפים)</td></tr>
<tr><td><strong>DSSE-KMS</strong></td><td>KMS, שתי שכבות</td><td>הצפנה כפולה לרגולציות שדורשות את זה</td><td>יותר עלות KMS</td></tr>
<tr><td><strong>SSE-C</strong></td><td>אתה שולח את המפתח בכל בקשה; S3 לא שומר אותו</td><td>המפתח אף פעם לא נשמר ב-AWS</td><td>איבדת את המפתח = איבדת את המידע; חובה HTTPS; כבוי כברירת מחדל מאפריל 2026</td></tr>
</table>
<p>אם SSE-S3 בחינם, למה להשתמש ב-KMS, שירות המפתחות של AWS? כי הוא הופך את "רשאי לקרוא את ה-bucket" ל"רשאי לקרוא את ה-bucket <em>וגם</em> להשתמש במפתח הזה". Role שדלף עם <code>s3:GetObject</code> אבל בלי <code>kms:Decrypt</code> מקבל <code>AccessDenied</code>. אותו מנעול מפתיע אנשים בעבודה בין accounts: גם ה-policy של המפתח עצמו צריך להרשות את ה-account השני, וזו הסיבה הנפוצה ביותר ל"ה-bucket policy מרשה ובכל זאת אני מקבל AccessDenied".</p>
<p>המחיר הוא במספר הבקשות. כל PUT קורא ל-<code>GenerateDataKey</code> וכל GET קורא ל-<code>Decrypt</code>. עם 100 מיליון GET בחודש אלה 100M / 10,000 × $0.03 = <strong>$300 לחודש</strong> רק על KMS. בקפיצת עומס אפשר גם להגיע ל-quota של בקשות KMS, וזה מופיע כשגיאות 503 מ-S3 (<code>ThrottlingException</code>).</p>
<p><strong>S3 Bucket Key</strong> פותר את שניהם. S3 מקבל מפתח אחד קצר-חיים ל-bucket ומשתמש בו שוב להרבה אובייקטים, וזה חותך את הקריאות ל-KMS בעד 99%, כאן לבערך $3. חפש את <code>BucketKeyEnabled</code> בפקודה שקובעת את הצפנת ברירת המחדל של ה-bucket:</p>
<pre>$ aws s3api put-bucket-encryption --bucket acme-data --server-side-encryption-configuration '{
  "Rules": [{ "ApplyServerSideEncryptionByDefault": {
                "SSEAlgorithm": "aws:kms",
                "KMSMasterKeyID": "arn:aws:kms:eu-west-1:111122223333:key/1a2b3c4d-..." },
              "BucketKeyEnabled": true }] }'
$ aws s3 cp report.parquet s3://acme-data/reports/ --sse aws:kms</pre>
<p>מעכשיו כל אובייקט חדש מוצפן עם מפתח ה-KMS שלך, גם אם מי שהעלה לא ביקש.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-SSE-C הלקוח שולח את המפתח, ואפשר להפוך את זה נגדך. בינואר 2025 קמפיין ה-ransomware בשם "Codefinger" השתמש במפתחות AWS גנובים כדי להצפין מחדש אובייקטים של קורבנות עם SSE-C ועם המפתח של התוקף, ואז הגדיר חוקי lifecycle שמוחקים אותם תוך 7 ימים. AWS לא יכולה לפענח מידע כזה בשבילך. מאפריל 2026 ה-SSE-C כבוי כברירת מחדל ב-buckets חדשים, וגם בקיימים ב-accounts שאף פעם לא השתמשו בו. ב-buckets אחרים חסום אותו בעצמך, למשל עם bucket policy שדוחה בקשות שיש בהן <code>s3:x-amz-server-side-encryption-customer-algorithm</code>. השאר versioning ו-Object Lock על buckets קריטיים, והימנע מ-access keys ארוכי טווח.</blockquote>
<p>הסרטון כבר שמור, מוגן ומוצפן. עכשיו משהו צריך לעבד אותו. איך הקוד שלך יודע שהוא הגיע?</p>`
      )
    },
    {
      h: t("Events, and what else S3 has learned to do", "Events, ומה עוד S3 למד לעשות"),
      body: t(
`<p>You could list the bucket every minute and look for new files, but that is slow and costs money. Instead, S3 can send an event for each change. There are two ways to receive it. The simple one goes directly to a queue, a topic or a function. The other goes through <strong>EventBridge</strong>, the AWS event router:</p>
<table>
<tr><th></th><th>S3 Event Notifications</th><th>Amazon EventBridge</th></tr>
<tr><td>Targets</td><td>SQS, SNS, Lambda</td><td>20+ targets (Step Functions, API destinations, other accounts/buses…)</td></tr>
<tr><td>Filtering</td><td>Prefix + suffix only</td><td>Rich content filtering (key patterns, size, metadata)</td></tr>
<tr><td>Fan-out</td><td>Overlapping prefix rules for the same event type aren't allowed</td><td>Any number of rules on the same event</td></tr>
<tr><td>Extras</td><td>Simple, cheapest</td><td>Archive &amp; replay, schema registry</td></tr>
</table>
<p>Start with the simple one, and move to EventBridge when several consumers need the same event or when you need better filters. This turns EventBridge on for a bucket and then matches only non-empty files under <code>u/</code>:</p>
<pre>$ aws s3api put-bucket-notification-configuration --bucket acme-uploads \\
    --notification-configuration '{"EventBridgeConfiguration": {}}'
# EventBridge rule pattern:
{ "source": ["aws.s3"], "detail-type": ["Object Created"],
  "detail": { "bucket": { "name": ["acme-uploads"] },
              "object": { "key": [{ "prefix": "u/" }], "size": [{ "numeric": ["&gt;", 0] }] } } }</pre>
<p>With both, prepare for two things. An event is delivered <strong>at least once</strong>, so the same <code>ObjectCreated</code> can come twice. And events come <strong>in no fixed order</strong>, so a DELETE may arrive before the PUT it followed. Use the event's <code>sequencer</code> field, or the version ID, to ignore old events, and make the processing idempotent, meaning that running it twice gives the same result.</p>
<blockquote>⚠️ Production tip: beware of the loop. A Lambda function that runs on <code>uploads/</code> and writes a thumbnail back to <code>uploads/</code> triggers itself, millions of times, and you pay for it. Write results to another bucket, or to a prefix the trigger doesn't match. Lambda now detects and stops some S3 loops, but don't rely on it.</blockquote>
<p>S3 has also grown beyond simple file storage. You don't need these on the first day, but it helps to know they exist:</p>
<ul>
<li><strong>S3 Express One Zone</strong>: "directory buckets" in one Availability Zone you choose (<code>mybucket--euw1-az1--x-s3</code>). Latency is consistently in single-digit milliseconds, up to ~10× faster than Standard. Requests are cheaper, storage costs more, and the data survives only as long as that zone. Good for ML training data, Spark shuffle and temporary results close to the servers.</li>
<li><strong>Conditional writes</strong> (2024): <code>If-None-Match: *</code> creates an object only if it doesn't exist, and <code>If-Match: &lt;etag&gt;</code> replaces it only if nobody changed it. This lets S3 serve as the lock or commit point for table formats and leader election.</li>
<li><strong>S3 Tables</strong>: buckets that hold Apache Iceberg tables and do their maintenance, ready for queries from Athena, Spark or Trino. <strong>S3 Vectors</strong> does the same for embeddings, the number lists that AI search (RAG) uses.</li>
<li><strong>S3 Object Lambda</strong>: changes an object while it is being read, for example to hide personal data. It has been closed to new customers since November 2025, so in a new design put the change behind CloudFront or your own API.</li>
</ul>
<p>Everything so far was AWS. What if your storage is somewhere else?</p>`,
`<p>אפשר לרשום את תוכן ה-bucket כל דקה ולחפש קבצים חדשים, אבל זה איטי ועולה כסף. במקום זה, S3 יכול לשלוח event על כל שינוי. יש שתי דרכים לקבל אותו. הפשוטה הולכת ישר לתור, ל-topic או לפונקציה. השנייה עוברת דרך <strong>EventBridge</strong>, נתב ה-events של AWS:</p>
<table>
<tr><th></th><th>S3 Event Notifications</th><th>Amazon EventBridge</th></tr>
<tr><td>יעדים</td><td>SQS, SNS, Lambda</td><td>יותר מ-20 יעדים (Step Functions, API destinations, accounts/buses אחרים…)</td></tr>
<tr><td>סינון</td><td>רק prefix ו-suffix</td><td>סינון עשיר לפי תוכן (תבניות key, גודל, metadata)</td></tr>
<tr><td>Fan-out</td><td>אסור rules עם prefixes חופפים לאותו סוג event</td><td>כמה rules שרוצים על אותו event</td></tr>
<tr><td>תוספות</td><td>פשוט, הכי זול</td><td>Archive ו-replay, schema registry</td></tr>
</table>
<p>התחל מהפשוטה, ועבור ל-EventBridge כשכמה צרכנים צריכים את אותו event או כשצריך סינון טוב יותר. הבלוק הזה מדליק EventBridge ל-bucket, ואז תופס רק קבצים לא ריקים תחת <code>u/</code>:</p>
<pre>$ aws s3api put-bucket-notification-configuration --bucket acme-uploads \\
    --notification-configuration '{"EventBridgeConfiguration": {}}'
# EventBridge rule pattern:
{ "source": ["aws.s3"], "detail-type": ["Object Created"],
  "detail": { "bucket": { "name": ["acme-uploads"] },
              "object": { "key": [{ "prefix": "u/" }], "size": [{ "numeric": ["&gt;", 0] }] } } }</pre>
<p>בשתי הדרכים, התכונן לשני דברים. Event מגיע <strong>לפחות פעם אחת</strong> (at-least-once), ולכן אותו <code>ObjectCreated</code> יכול להגיע פעמיים. וה-events מגיעים <strong>בלי סדר קבוע</strong>, ולכן DELETE יכול להגיע לפני ה-PUT שבא לפניו. השתמש בשדה <code>sequencer</code> של ה-event, או ב-version ID, כדי להתעלם מ-events ישנים, ותכנן את העיבוד כ-idempotent, כלומר שהרצה כפולה נותנת אותה תוצאה.</p>
<blockquote>⚠️ טיפ לפרודקשן: היזהר מהלולאה. פונקציית Lambda שרצה על <code>uploads/</code> וכותבת thumbnail בחזרה ל-<code>uploads/</code> מפעילה את עצמה, מיליוני פעמים, ואתה משלם. כתוב תוצאות ל-bucket אחר, או ל-prefix שה-trigger לא תופס. היום Lambda מזהה ועוצרת חלק מהלולאות של S3, אבל אל תסמוך על זה.</blockquote>
<p>S3 גם גדל מעבר לאחסון קבצים פשוט. ביום הראשון לא צריך את אלה, אבל טוב לדעת שהם קיימים:</p>
<ul>
<li><strong>S3 Express One Zone</strong>: "directory buckets" ב-Availability Zone אחד שאתה בוחר (<code>mybucket--euw1-az1--x-s3</code>). ה-latency יציב על מילי-שניות בודדות, עד פי ~10 מהר יותר מ-Standard. הבקשות זולות יותר, האחסון יקר יותר, והמידע שורד רק כל עוד ה-zone הזה שורד. מתאים למידע לאימון ML, ל-shuffle של Spark ולתוצאות זמניות קרוב לשרתים.</li>
<li><strong>Conditional writes</strong> (מ-2024): <code>If-None-Match: *</code> יוצר אובייקט רק אם הוא לא קיים, ו-<code>If-Match: &lt;etag&gt;</code> מחליף אותו רק אם אף אחד לא שינה אותו. ככה S3 יכול לשמש כ-lock או כנקודת commit לפורמטים של טבלאות ול-leader election.</li>
<li><strong>S3 Tables</strong>: buckets שמחזיקים טבלאות Apache Iceberg ומבצעים את התחזוקה שלהן, מוכנים לשאילתות מ-Athena, מ-Spark או מ-Trino. <strong>S3 Vectors</strong> עושה אותו דבר ל-embeddings, רשימות המספרים שחיפוש AI (כמו RAG) משתמש בהן.</li>
<li><strong>S3 Object Lambda</strong>: משנה אובייקט תוך כדי קריאה, למשל כדי להסתיר מידע אישי. השירות סגור ללקוחות חדשים מנובמבר 2025, אז בתכנון חדש שים את השינוי מאחורי CloudFront או API משלך.</li>
</ul>
<p>כל מה שראינו עד עכשיו היה AWS. ומה אם האחסון שלך נמצא במקום אחר?</p>`
      )
    },
    {
      h: t("Other clouds, and four incidents worth remembering", "עננים אחרים, וארבע תקריות ששווה לזכור"),
      body: t(
`<p>The S3 API became a common language, and many products speak it. The table shows what stays the same and what doesn't. Look especially at the API row and at egress, the price of data that leaves the cloud:</p>
<table>
<tr><th></th><th>AWS S3</th><th>Google Cloud Storage</th><th>Azure Blob Storage</th><th>Cloudflare R2</th><th>MinIO / Ceph RGW</th></tr>
<tr><td>Hierarchy</td><td>bucket / key</td><td>bucket / object (optional hierarchical namespace)</td><td>storage account / container / blob; ADLS Gen2 = real directories + atomic rename</td><td>bucket / key</td><td>bucket / key</td></tr>
<tr><td>API</td><td>S3</td><td>JSON/XML API; XML is largely S3-compatible (HMAC keys)</td><td>Blob REST API (not S3)</td><td>S3-compatible</td><td>S3-compatible, self-hosted</td></tr>
<tr><td>Temporary access</td><td>Presigned URL</td><td>Signed URL</td><td>SAS token</td><td>Presigned URL</td><td>Presigned URL</td></tr>
<tr><td>Scaling guidance</td><td>3,500 W / 11,000 R per second per prefix</td><td>Start ~1,000 W / 5,000 R per second, ramp up gradually</td><td>No fixed limit per standard account; ramp up gradually</td><td>Managed</td><td>Your hardware</td></tr>
<tr><td>Egress</td><td>~$0.09/GB to internet</td><td>Similar</td><td>Similar</td><td><strong>$0 egress</strong></td><td>Your bandwidth</td></tr>
</table>
<p>"S3-compatible" usually means that the basics work: PUT, GET, LIST, multipart and presigned URLs. Object Lock, event notifications, lifecycle rules, SSE-KMS and bucket policies may be partial or missing, so test what you need. If you want to host it yourself, note a change: MinIO was the default choice for years, but its community repository was archived in April 2026 and is no longer maintained. Ceph RGW, Garage and SeaweedFS are the usual alternatives.</p>
<p>Whichever product you use, the big failures repeat. In this table, notice how many of the four were about lost disks:</p>
<table>
<tr><th>Incident</th><th>What happened</th><th>Lesson</th></tr>
<tr><td>Deep Root Analytics (2017)</td><td>A public bucket exposed ~198 million US voter records</td><td>Account-level Block Public Access; Macie / Access Analyzer scans</td></tr>
<tr><td>Verizon via a partner (2017)</td><td>A vendor's public bucket held ~14 million customer records</td><td>Your data in a third party's bucket is still your breach — audit vendors</td></tr>
<tr><td>Capital One (2019)</td><td>SSRF through a misconfigured WAF → EC2 metadata service (IMDSv1) → role credentials → bulk S3 reads; ~106 million people affected, $80M regulator fine</td><td>IMDSv2, least-privilege instance roles, alert on unusual <code>ListBuckets</code>/GET volume (GuardDuty, CloudTrail data events)</td></tr>
<tr><td>S3 us-east-1 outage (Feb 2017)</td><td>A typo in a playbook command removed more capacity than intended; S3 in us-east-1 was down ~4 hours, taking half the internet with it</td><td>Durability ≠ availability; multi-region for critical paths</td></tr>
</table>
<p>None. Two were open doors, one was a role with too many permissions reached through a hole in the application, and one was a mistyped command. (The hole in the Capital One case, SSRF, means tricking a server into sending a request for you. Here it fetched the server's own credentials.)</p>
<p>Finally, a few commands for daily work: copy a folder to a bucket, measure how much is stored under a prefix, and bring back an old version of a file:</p>
<pre>$ aws s3 sync ./site s3://acme-web --delete --exclude ".git/*" --size-only
$ aws s3 ls s3://acme-logs/app/2026/11/ --recursive --summarize --human-readable | tail -2
Total Objects: 184213
   Total Size: 412.7 GiB
$ aws s3api list-object-versions --bucket acme-data --prefix reports/q3.csv \\
    --query '{V:Versions[].[VersionId,IsLatest,LastModified],D:DeleteMarkers[].[VersionId,IsLatest]}'
$ aws s3api get-object --bucket acme-data --key reports/q3.csv --version-id 3HL4kq... q3-restored.csv</pre>
<p>Be careful with <code>--delete</code> in the first one. It removes from the bucket whatever is missing from your folder. The last two commands are your way back, but only if versioning was on before the mistake.</p>
<p>Now the upload feature can be built properly. The API checks the user and returns a presigned URL, the browser sends the video in parts straight to S3, the bucket is private and encrypted, a lifecycle rule removes abandoned uploads, and an event starts the processing. If you remember one sentence, take this one: S3 will not lose your files, so spend your worry on who can reach them. To go deeper into permissions, continue to <a href="#/lesson/cloud-iam-security">cloud IAM and security</a>, and to see the events in a full system, <a href="#/lesson/flow-event-pipeline">an event pipeline end to end</a>.</p>`,
`<p>ה-API של S3 הפך לשפה משותפת, והרבה מוצרים מדברים אותה. הטבלה מראה מה נשאר זהה ומה לא. שים לב במיוחד לשורת ה-API ולשורת ה-egress, המחיר של מידע שיוצא מהענן:</p>
<table>
<tr><th></th><th>AWS S3</th><th>Google Cloud Storage</th><th>Azure Blob Storage</th><th>Cloudflare R2</th><th>MinIO / Ceph RGW</th></tr>
<tr><td>היררכיה</td><td>bucket / key</td><td>bucket / object (אפשר hierarchical namespace)</td><td>storage account / container / blob; ADLS Gen2 = תיקיות אמיתיות ו-rename אטומי</td><td>bucket / key</td><td>bucket / key</td></tr>
<tr><td>API</td><td>S3</td><td>JSON/XML API; ה-XML ברובו תואם S3 (HMAC keys)</td><td>Blob REST API (לא S3)</td><td>תואם S3</td><td>תואם S3, ב-self-hosting</td></tr>
<tr><td>גישה זמנית</td><td>Presigned URL</td><td>Signed URL</td><td>SAS token</td><td>Presigned URL</td><td>Presigned URL</td></tr>
<tr><td>הנחיות scaling</td><td>3,500 כתיבות ו-11,000 קריאות בשנייה לכל prefix</td><td>מתחילים ב-~1,000 כתיבות ו-5,000 קריאות בשנייה ומעלים בהדרגה</td><td>אין מגבלה קבועה ל-account רגיל; מעלים בהדרגה</td><td>מנוהל</td><td>החומרה שלך</td></tr>
<tr><td>Egress</td><td>~$0.09 ל-GB לאינטרנט</td><td>דומה</td><td>דומה</td><td><strong>$0 egress</strong></td><td>רוחב הפס שלך</td></tr>
</table>
<p>"תואם S3" אומר בדרך כלל שהבסיס עובד: PUT, GET, LIST, וגם multipart ו-presigned URLs. היכולות Object Lock, event notifications, חוקי lifecycle, SSE-KMS ו-bucket policies יכולות להיות חלקיות או חסרות, אז בדוק את מה שאתה צריך. אם אתה רוצה לארח בעצמך, שים לב לשינוי: MinIO היה בחירת ברירת המחדל במשך שנים, אבל ה-repo הקהילתי שלו הועבר לארכיון באפריל 2026 וכבר לא מתוחזק. החלופות הנפוצות הן Ceph RGW, וגם Garage ו-SeaweedFS.</p>
<p>לא משנה באיזה מוצר תשתמש, הכשלים הגדולים חוזרים על עצמם. בטבלה הזאת, שים לב כמה מהארבעה היו בגלל דיסקים שאבדו:</p>
<table>
<tr><th>תקרית</th><th>מה קרה</th><th>הלקח</th></tr>
<tr><td>Deep Root Analytics (2017)</td><td>Bucket ציבורי חשף ~198 מיליון רשומות של בוחרים בארה"ב</td><td>Block Public Access ברמת ה-account; סריקות של Macie / Access Analyzer</td></tr>
<tr><td>Verizon דרך שותף (2017)</td><td>Bucket ציבורי של ספק החזיק ~14 מיליון רשומות לקוחות</td><td>המידע שלך ב-bucket של צד שלישי הוא עדיין הדליפה שלך — תעשה audit לספקים</td></tr>
<tr><td>Capital One (2019)</td><td>SSRF דרך WAF שהוגדר לא נכון ← שירות ה-metadata של EC2 (IMDSv1) ← credentials של role ← קריאה המונית מ-S3; ~106 מיליון אנשים נפגעו, קנס רגולטורי של $80M</td><td>IMDSv2, instance roles עם least privilege, התראה על נפח חריג של <code>ListBuckets</code>/GET (GuardDuty, CloudTrail data events)</td></tr>
<tr><td>נפילת S3 ב-us-east-1 (פברואר 2017)</td><td>טעות הקלדה בפקודה מתוך playbook הסירה יותר קיבולת מהמתוכנן; S3 ב-us-east-1 היה למטה ~4 שעות והפיל איתו חצי אינטרנט</td><td>Durability ≠ availability; multi-region לנתיבים קריטיים</td></tr>
</table>
<p>אף אחד. שניים היו דלתות פתוחות, אחד היה role עם יותר מדי הרשאות שהגיעו אליו דרך חור באפליקציה, ואחד היה פקודה עם טעות הקלדה. (החור במקרה של Capital One, שנקרא SSRF, הוא לגרום לשרת לשלוח בקשה בשבילך. כאן הבקשה הביאה את ה-credentials של השרת עצמו.)</p>
<p>ולסיום, כמה פקודות לעבודה היומיומית: להעתיק תיקייה ל-bucket, למדוד כמה שמור תחת prefix, ולהחזיר גרסה ישנה של קובץ:</p>
<pre>$ aws s3 sync ./site s3://acme-web --delete --exclude ".git/*" --size-only
$ aws s3 ls s3://acme-logs/app/2026/11/ --recursive --summarize --human-readable | tail -2
Total Objects: 184213
   Total Size: 412.7 GiB
$ aws s3api list-object-versions --bucket acme-data --prefix reports/q3.csv \\
    --query '{V:Versions[].[VersionId,IsLatest,LastModified],D:DeleteMarkers[].[VersionId,IsLatest]}'
$ aws s3api get-object --bucket acme-data --key reports/q3.csv --version-id 3HL4kq... q3-restored.csv</pre>
<p>היזהר עם <code>--delete</code> בפקודה הראשונה. היא מוחקת מה-bucket כל מה שחסר בתיקייה שלך. שתי הפקודות האחרונות הן הדרך חזרה, אבל רק אם ה-versioning היה דלוק לפני הטעות.</p>
<p>עכשיו אפשר לבנות את ההעלאה כמו שצריך. ה-API בודק את המשתמש ומחזיר presigned URL, הדפדפן שולח את הסרטון בחלקים ישר ל-S3, ה-bucket פרטי ומוצפן, חוק lifecycle מנקה העלאות שננטשו, ו-event מתחיל את העיבוד. אם תזכור משפט אחד, קח את זה: S3 לא יאבד לך קבצים, אז השקע את הדאגה במי שיכול להגיע אליהם. כדי להעמיק בהרשאות, המשך ל<a href="#/lesson/cloud-iam-security">IAM ואבטחה בענן</a>, וכדי לראות את ה-events בתוך מערכת שלמה, ל<a href="#/lesson/flow-event-pipeline">שיעור על event pipeline מקצה לקצה</a>.</p>`
      )
    }
  ],
  diagram: `PUT s3://acme-media/videos/launch.mp4   (one flat key, '/' is just a character)
        |
   IAM policy OR bucket policy allow?  -- explicit Deny anywhere --> 403
   Block Public Access / SCP / VPC endpoint policy / KMS key policy
        |
   multipart: Create -> UploadPart x N (5 MiB..5 GiB, N <= 10,000, parallel) -> Complete
        |
   encrypt (SSE-S3 default | SSE-KMS + Bucket Key | SSE-C) -> store across >= 3 AZs (11 nines)
        |
   strong read-after-write: next GET/LIST sees it
        |
   event --> SQS / SNS / Lambda   or   EventBridge --> many rules   (at-least-once, unordered)

browser --(1) ask API for upload URL--> backend --(2) sign SigV4, no AWS call--> presigned URL
browser --(3) PUT bytes directly------------------------------------------------> S3`,
  handsOn: [
    { cmd: "aws s3api head-object --bucket <bucket> --key <key>", what: t("Inspect size, ETag (multipart '-N' suffix), version, storage class and encryption of one object.", "בודק גודל, ETag (סיומת '-N' של multipart), גרסה, storage class והצפנה של אובייקט אחד.") },
    { cmd: "aws s3api list-multipart-uploads --bucket <bucket>", what: t("Find invisible, billed incomplete multipart uploads; then add an AbortIncompleteMultipartUpload lifecycle rule.", "מוצא העלאות multipart לא גמורות שלא רואים אבל משלמים עליהן; ואז מוסיף lifecycle rule של AbortIncompleteMultipartUpload.") },
    { cmd: "aws s3 presign s3://<bucket>/<key> --expires-in 300", what: t("Generate a 5-minute download link and open it in a private browser window — then try it after expiry.", "מייצר קישור הורדה ל-5 דקות ופותח אותו בחלון גלישה פרטי — ואז מנסה שוב אחרי שפג תוקפו.") },
    { cmd: "aws s3control get-public-access-block --account-id $(aws sts get-caller-identity --query Account --output text)", what: t("Verify Block Public Access is on for the whole account.", "מוודא ש-Block Public Access דלוק לכל ה-account.") },
    { cmd: "aws s3api get-bucket-encryption --bucket <bucket>", what: t("Check default encryption and whether BucketKeyEnabled is true for SSE-KMS buckets.", "בודק את ה-default encryption והאם BucketKeyEnabled דלוק ב-buckets עם SSE-KMS.") }
  ],
  mnemonic: t(
    "Flat keys, strong reads, eleven nines. Parts 5 MiB-5 GiB × 10,000. Deny wins, ACLs off, BPA on. KMS? Add a Bucket Key.",
    "Keys שטוחים, קריאות חזקות, 11 תשיעיות. חלקים של 5 MiB עד 5 GiB × 10,000. Deny מנצח, ACLs כבויים, BPA דלוק. KMS? תוסיף Bucket Key."
  ),
  pitfalls: [
    t("Treating prefixes as folders: 'renaming' a prefix of millions of objects means millions of COPY + DELETE requests.", "להתייחס ל-prefixes כתיקיות: 'שינוי שם' ל-prefix של מיליוני אובייקטים זה מיליוני בקשות COPY + DELETE."),
    t("No AbortIncompleteMultipartUpload rule: failed uploads leave invisible parts that are billed forever.", "בלי rule של AbortIncompleteMultipartUpload: העלאות שנכשלו משאירות חלקים בלתי נראים שמחויבים לנצח."),
    t("SSE-KMS without Bucket Keys on a high-traffic bucket: KMS costs and throttling show up as S3 503s.", "SSE-KMS בלי Bucket Keys על bucket עם הרבה תעבורה: עלויות KMS ו-throttling מופיעים כ-503 של S3."),
    t("Signing presigned URLs with short-lived role credentials and promising users a 7-day link — it dies when the session expires.", "לחתום presigned URLs עם credentials קצרי-חיים של role ולהבטיח למשתמשים קישור ל-7 ימים — הוא מת כשה-session פג.")
  ],
  interview: [
    { q: t("How would you let users upload 2 GB videos from the browser without routing bytes through your API?", "איך תאפשר למשתמשים להעלות סרטונים של 2 GB מהדפדפן בלי להעביר את ה-bytes דרך ה-API שלך?"),
      a: t("The API authenticates the user and returns presigned URLs: for large files, start a multipart upload server-side and presign each UploadPart (e.g. 64 MiB parts → 32 parts), the browser PUTs parts in parallel and the API completes the upload. Constrain key prefix and size (presigned POST or server-side validation), keep expiry short, add AbortIncompleteMultipartUpload, and trigger processing from an S3 event.", "ה-API מאמת את המשתמש ומחזיר presigned URLs: לקבצים גדולים, מתחילים multipart upload בצד השרת וחותמים כל UploadPart (למשל חלקים של 64 MiB ← 32 חלקים), הדפדפן עושה PUT לחלקים במקביל וה-API משלים את ההעלאה. מגבילים prefix וגודל (presigned POST או ולידציה בשרת), שומרים על תוקף קצר, מוסיפים AbortIncompleteMultipartUpload, ומפעילים עיבוד מ-event של S3.") },
    { q: t("A role in account B gets AccessDenied reading an object in account A, though A's bucket policy allows B. What do you check?", "Role ב-account B מקבל AccessDenied כשהוא קורא אובייקט ב-account A, למרות שה-bucket policy של A מרשה ל-B. מה אתה בודק?"),
      a: t("Cross-account needs both sides: the role's own IAM policy in B must allow s3:GetObject on that ARN. If the object is SSE-KMS, the KMS key policy in A must allow B's role kms:Decrypt (and B's IAM must allow it). Then look for explicit denies: SCPs/RCPs, VPC endpoint policies, aws:SourceVpce conditions, and whether the object was written before Bucket owner enforced (old ACL ownership).", "בין accounts צריך את שני הצדדים: ה-IAM policy של ה-role ב-B חייב לאפשר s3:GetObject על ה-ARN הזה. אם האובייקט מוצפן ב-SSE-KMS, ה-key policy של KMS ב-A חייב לאפשר ל-role של B את kms:Decrypt (וגם ה-IAM של B). אחר כך מחפשים deny מפורש: SCPs/RCPs, VPC endpoint policies, תנאי aws:SourceVpce, והאם האובייקט נכתב לפני Bucket owner enforced (בעלות ישנה של ACL).") },
    { q: t("S3 promises 11 nines of durability. Why do you still need versioning and backups?", "S3 מבטיח 11 תשיעיות durability. למה עדיין צריך versioning וגיבויים?"),
      a: t("Durability protects against hardware loss, not against you: deletes, overwrites, a compromised key encrypting data with SSE-C, or a bad lifecycle rule are executed durably. Versioning plus Object Lock (compliance mode) protects against deletion and ransomware; replication to another account/region protects against account compromise and regional outages.", "Durability מגן מאובדן חומרה, לא ממך: מחיקות, דריסות, מפתח שנפרץ ומצפין מידע עם SSE-C, או lifecycle rule שגוי — כולם מתבצעים בעמידות מלאה. Versioning יחד עם Object Lock (compliance mode) מגנים ממחיקה ומ-ransomware; replication ל-account/region אחר מגן מפריצה ל-account ומנפילות של region.") }
  ],
  quiz: [
    { q: t("What does the '-88' at the end of an S3 ETag indicate?", "מה מציין ה-'-88' בסוף ETag של S3?"),
      options: [t("The object has 88 versions", "לאובייקט יש 88 גרסאות"), t("It was uploaded with multipart in 88 parts, so the ETag isn't the file's MD5", "הוא הועלה ב-multipart ב-88 חלקים, אז ה-ETag הוא לא ה-MD5 של הקובץ"), t("It is stored in 88 AZs", "הוא שמור ב-88 AZs"), t("It is encrypted with KMS key 88", "הוא מוצפן עם מפתח KMS מספר 88")],
      answer: 1,
      explain: t("Multipart ETags are an MD5 of the part MD5s plus '-<part count>'. Use x-amz-checksum headers for integrity.", "ETag של multipart הוא MD5 של ה-MD5-ים של החלקים ועוד '-<מספר חלקים>'. לבדיקת שלמות משתמשים ב-headers של x-amz-checksum.") },
    { q: t("Same account: the IAM policy allows s3:GetObject, the bucket policy says nothing about this role. Result?", "אותו account: ה-IAM policy מרשה s3:GetObject, וה-bucket policy לא אומר כלום על ה-role הזה. מה התוצאה?"),
      options: [t("Denied — the bucket policy must allow it too", "נחסם — גם ה-bucket policy חייב להרשות"), t("Allowed — within one account an allow in either IAM or the bucket policy is enough (absent explicit deny)", "מותר — בתוך account אחד מספיק allow ב-IAM או ב-bucket policy (כשאין deny מפורש)"), t("Allowed only if ACLs are enabled", "מותר רק אם ACLs דלוקים"), t("Denied unless Block Public Access is off", "נחסם אלא אם Block Public Access כבוי")],
      answer: 1,
      explain: t("Same-account access is the union of identity and resource policies. Cross-account needs both. Explicit Deny always wins.", "גישה באותו account היא איחוד של identity policies ו-resource policies. בין accounts צריך את שניהם. Deny מפורש תמיד מנצח.") },
    { q: t("A high-traffic bucket using SSE-KMS starts returning 503s and the KMS bill jumps. Best fix?", "Bucket עמוס תעבורה עם SSE-KMS מתחיל להחזיר 503 וחשבון ה-KMS קופץ. מה התיקון הכי טוב?"),
      options: [t("Switch to SSE-C", "לעבור ל-SSE-C"), t("Enable S3 Bucket Keys to cut KMS requests by up to 99%", "להדליק S3 Bucket Keys כדי לחתוך את בקשות ה-KMS בעד 99%"), t("Disable versioning", "לכבות versioning"), t("Add more prefixes only", "רק להוסיף עוד prefixes")],
      answer: 1,
      explain: t("Without Bucket Keys each GET/PUT is a KMS call, hitting KMS quotas and costing $0.03 per 10,000. Bucket Keys reuse a bucket-level data key.", "בלי Bucket Keys כל GET/PUT זו קריאה ל-KMS, שפוגעת ב-quotas של KMS ועולה $0.03 ל-10,000. Bucket Keys משתמשים מחדש במפתח ברמת ה-bucket.") },
    { q: t("What is the maximum number of parts in one S3 multipart upload, and the minimum non-final part size?", "מה המספר המקסימלי של חלקים בהעלאת multipart אחת ב-S3, ומה גודל החלק המינימלי (לא אחרון)?"),
      options: [t("1,000 parts, 1 MiB", "1,000 חלקים, 1 MiB"), t("10,000 parts, 5 MiB", "10,000 חלקים, 5 MiB"), t("100,000 parts, 5 MiB", "100,000 חלקים, 5 MiB"), t("10,000 parts, 100 MiB", "10,000 חלקים, 100 MiB")],
      answer: 1,
      explain: t("Parts are 5 MiB-5 GiB (last one can be smaller), up to 10,000 per upload — so large files need bigger parts.", "חלקים הם 5 MiB עד 5 GiB (האחרון יכול להיות קטן יותר), עד 10,000 להעלאה — אז קבצים גדולים צריכים חלקים גדולים יותר.") }
  ],
  related: ["cloud-storage", "cloud-storage-lifecycle", "storage-io", "cloud-iam-security", "crypto-encryption-practice", "flow-event-pipeline", "net-proxies-cdn"]
});

/* ------------------------------ glossary ------------------------------ */
INFRA.glossary.push(
  { term: "NVMe", track: "foundations", lesson: "disks-hdd-ssd-nvme",
    def: t("Storage protocol built for flash over PCIe: up to 65,535 queues × 65,536 commands, one queue pair per CPU core, microsecond latency.", "פרוטוקול אחסון שנבנה ל-flash מעל PCIe: עד 65,535 queues × 65,536 פקודות, זוג queues לכל core, latency של מיקרו-שניות.") },
  { term: "TRIM", track: "foundations", lesson: "disks-hdd-ssd-nvme",
    def: t("Command (Deallocate on NVMe, UNMAP on SCSI) telling an SSD which blocks the filesystem freed, so garbage collection stops copying dead data. On Linux: fstrim.timer.", "פקודה (Deallocate ב-NVMe, UNMAP ב-SCSI) שאומרת ל-SSD אילו blocks ה-filesystem שחרר, כדי שה-garbage collection יפסיק להעתיק מידע מת. בלינוקס: fstrim.timer.") },
  { term: "DWPD / TBW", track: "foundations", lesson: "disks-hdd-ssd-nvme",
    def: t("SSD endurance ratings: terabytes written over the warranty, or full drive writes per day. DWPD = TBW / (capacity × 365 × years).", "מדדי endurance של SSD: כמה terabytes אפשר לכתוב לאורך האחריות, או כמה פעמים לכתוב את כל הדיסק ביום. DWPD = TBW / (נפח × 365 × שנים).") },
  { term: "Copy-on-write (CoW) filesystem", track: "foundations", lesson: "filesystems-compared",
    def: t("Filesystem that never overwrites live blocks: it writes new ones and atomically swaps a pointer (ZFS, btrfs, APFS, ReFS) — enabling instant snapshots and per-block checksums.", "Filesystem שאף פעם לא דורס blocks חיים: הוא כותב חדשים ומחליף מצביע אטומית (ZFS, btrfs, APFS, ReFS) — מה שמאפשר snapshots מיידיים ו-checksums לכל block.") },
  { term: "NFS", track: "foundations", lesson: "filesystems-compared",
    def: t("Network File System: Unix shared filesystem over TCP 2049. v3 is stateless and trusts client UIDs; v4.x is stateful with locks, ACLs and optional Kerberos. EFS and Filestore speak it.", "Network File System: filesystem משותף של Unix מעל TCP 2049. v3 הוא stateless וסומך על ה-UID של הלקוח; v4.x הוא stateful עם נעילות, ACLs ו-Kerberos אופציונלי. EFS ו-Filestore מדברים אותו.") },
  { term: "SMB / CIFS", track: "foundations", lesson: "filesystems-compared",
    def: t("Windows file-sharing protocol on TCP 445 with AD/Kerberos auth and NTFS ACLs. Use SMB 3.x (encryption); CIFS/SMB1 is obsolete and was the WannaCry vector.", "פרוטוקול שיתוף הקבצים של Windows על TCP 445 עם אימות AD/Kerberos ו-NTFS ACLs. משתמשים ב-SMB 3.x (עם הצפנה); CIFS/SMB1 מת והיה וקטור ההתפשטות של WannaCry.") },
  { term: "URE (Unrecoverable Read Error)", track: "foundations", lesson: "raid-levels-deep",
    def: t("A sector the disk can't read even after ECC and retries. Spec'd at up to 1 per 10^14 bits (12.5 TB) on consumer HDDs and 1 per 10^15 on nearline/enterprise ones — the reason big RAID 5 rebuilds are risky.", "Sector שהדיסק לא מצליח לקרוא גם אחרי ECC וניסיונות חוזרים. לפי המפרט עד 1 ל-10^14 bits (12.5 TB) ב-HDD צרכני, ו-1 ל-10^15 בדיסקי nearline ו-enterprise — הסיבה ש-rebuilds גדולים של RAID 5 מסוכנים.") },
  { term: "RAID write hole", track: "foundations", lesson: "raid-levels-deep",
    def: t("Power loss between writing data and its parity leaves a stripe inconsistent, silently corrupting a later rebuild. Closed by battery-backed cache, md PPL/journal, or ZFS copy-on-write.", "נפילת חשמל בין כתיבת המידע לכתיבת ה-parity שלו משאירה stripe לא עקבי, שמשחית בשקט rebuild עתידי. נסגר ע\"י cache מגובה סוללה, PPL/journal של md, או copy-on-write של ZFS.") },
  { term: "RAID-Z", track: "foundations", lesson: "raid-levels-deep",
    def: t("ZFS parity RAID (Z1/Z2/Z3 = 1/2/3 parity disks) with variable-width copy-on-write stripes: no write hole, checksummed self-healing, resilvers only used data.", "RAID עם parity של ZFS (Z1/Z2/Z3 = 1/2/3 דיסקי parity) עם stripes ברוחב משתנה ב-copy-on-write: בלי write hole, ריפוי עצמי עם checksums, ו-resilver רק של מידע בשימוש.") },
  { term: "Presigned URL", track: "cloud", lesson: "s3-deep",
    def: t("A URL signed with SigV4 that grants GET/PUT on one object for a limited time (max 7 days, less with temporary credentials). A bearer token — anyone holding it can use it.", "URL שנחתם עם SigV4 ונותן GET/PUT על אובייקט אחד לזמן מוגבל (עד 7 ימים, פחות עם credentials זמניים). זה bearer token — כל מי שמחזיק אותו יכול להשתמש בו.") },
  { term: "S3 Block Public Access", track: "cloud", lesson: "s3-deep",
    def: t("Four account- and bucket-level switches that override any ACL or policy making S3 data public. On by default for new buckets since April 2023; enable at the account level.", "ארבעה מתגים ברמת account וברמת bucket שגוברים על כל ACL או policy שהופכים מידע ב-S3 לציבורי. דלוקים כברירת מחדל ב-buckets חדשים מאפריל 2023; מדליקים ברמת ה-account.") },
  { term: "S3 Bucket Key", track: "cloud", lesson: "s3-deep",
    def: t("SSE-KMS optimization: S3 derives a short-lived bucket-level key from KMS and reuses it for many objects, cutting KMS requests (cost and throttling) by up to 99%.", "אופטימיזציה ל-SSE-KMS: S3 גוזר מ-KMS מפתח קצר-חיים ברמת ה-bucket ומשתמש בו להרבה אובייקטים, וחותך את בקשות ה-KMS (עלות ו-throttling) בעד 99%.") }
);

/* ------------------------------ scenario ------------------------------ */
INFRA.scenarios.push({
  id: "raid5-rebuild-second-failure",
  icon: "💥",
  title: t("RAID 5 Rebuild Meets a Second Failure", "Rebuild של RAID 5 פוגש כשל שני"),
  start: "s1",
  steps: {
    s1: {
      text: t(
        "02:14, Friday. mdmonitor pages you: 'Fail event on /dev/sdd:/dev/md0' on nas-01 — the file server holding /srv/projects for 200 engineers. It's an mdadm RAID 5 of 6 × 8 TB nearline HDDs, about 4 years old, no hot spare. Users are still working (it's daytime in the US office).",
        "02:14, יום שישי. mdmonitor מקפיץ אותך: 'Fail event on /dev/sdd:/dev/md0' על nas-01 — שרת הקבצים שמחזיק את /srv/projects ל-200 מהנדסים. זה RAID 5 של mdadm עם 6 דיסקי HDD מסוג nearline של 8 TB, בני בערך 4 שנים, בלי hot spare. משתמשים עדיין עובדים (בארה\"ב עכשיו יום)."
      ),
      data: `$ cat /proc/mdstat
md0 : active raid5 sdg[5] sdf[4] sde[3] sdd[2](F) sdc[1] sdb[0]
      39062585340 blocks super 1.2 level 5, 512k chunk, algorithm 2 [6/5] [UU_UUU]
      bitmap: 6/59 pages [24KB], 65536KB chunk
unused devices: <none>`,
      choices: [
        { label: t("Before touching anything: check the state of backups and SMART on the five surviving disks.", "לפני שנוגעים במשהו: לבדוק את מצב הגיבויים ואת ה-SMART של חמשת הדיסקים ששרדו."), next: "s2", score: 10,
          feedback: t("Right. A degraded RAID 5 has zero redundancy left, and the rebuild is the riskiest operation it will ever run. Know your safety net first.", "נכון. ל-RAID 5 במצב degraded לא נשארה שום יתירות, וה-rebuild הוא הפעולה הכי מסוכנת שהוא יריץ אי פעם. קודם תכיר את רשת הביטחון שלך.") },
        { label: t("Hot-swap the dead disk and start the rebuild immediately at maximum speed.", "להחליף את הדיסק המת ב-hot-swap ולהתחיל rebuild מיד במהירות מקסימלית."), next: "s3", score: 3,
          feedback: t("Understandable instinct, but you've started reading 40 TB from aging disks without knowing whether a recent backup exists.", "אינסטינקט מובן, אבל התחלת לקרוא 40 TB מדיסקים מזדקנים בלי לדעת אם קיים גיבוי עדכני.") },
        { label: t("Run fsck -y on /dev/md0 to make sure the filesystem is fine.", "להריץ fsck -y על /dev/md0 כדי לוודא שה-filesystem בסדר."), next: "s2", score: 0,
          feedback: t("The filesystem isn't the problem — the array is. fsck -y on a live, degraded array means downtime plus a full read of the weak disks, and '-y' can 'repair' things destructively. Back to basics: backups and SMART.", "ה-filesystem הוא לא הבעיה — המערך כן. fsck -y על מערך חי ו-degraded זה downtime ועוד קריאה מלאה של הדיסקים החלשים, ו-'-y' יכול 'לתקן' דברים בצורה הרסנית. חזרה ליסודות: גיבויים ו-SMART.") }
      ]
    },
    s2: {
      text: t(
        "Two discoveries. The nightly restic backup to S3 has been failing for two days (a password rotation broke it, and nobody alerts on backup jobs). And /dev/sdf, one of the survivors, is far from healthy.",
        "שתי תגליות. הגיבוי הלילי של restic ל-S3 נכשל כבר יומיים (רוטציית סיסמה שברה אותו, ואף אחד לא מתריע על jobs של גיבוי). ו-/dev/sdf, אחד הדיסקים ששרדו, רחוק מלהיות בריא."
      ),
      data: `$ restic snapshots --latest 1
ID        Time                 Host    Paths
a1b2c3d4  2026-11-12 01:00:04  nas-01  /srv
$ journalctl -u restic-backup --since -2d | tail -1
Fatal: wrong password or no key found
$ sudo smartctl -A /dev/sdf | grep -E 'Realloc|Power_On|Pending|Offline'
  5 Reallocated_Sector_Ct   ...  Pre-fail  Always   -   312
  9 Power_On_Hours          ...  Old_age   Always   -   35210
197 Current_Pending_Sector  ...  Old_age   Always   -   48
198 Offline_Uncorrectable   ...  Old_age   Always   -   48`,
      choices: [
        { label: t("Fix the backup credentials, and before any rebuild copy the last two days of changes off the box (find -mtime -3 | rsync to another host / S3). Ask users to pause big writes.", "לתקן את ה-credentials של הגיבוי, ולפני כל rebuild להעתיק את השינויים של היומיים האחרונים מהשרת (find -mtime -3 | rsync לשרת אחר / S3). לבקש מהמשתמשים לעצור כתיבות גדולות."), next: "s3", score: 10,
          feedback: t("Excellent. A small targeted copy reads far less than a full rebuild and closes the gap between your last good backup and now.", "מצוין. העתקה ממוקדת וקטנה קוראת הרבה פחות מ-rebuild מלא וסוגרת את הפער בין הגיבוי הטוב האחרון לבין עכשיו.") },
        { label: t("sdf is dying too — pull it now and replace both disks in one go.", "גם sdf גוסס — לשלוף אותו עכשיו ולהחליף את שני הדיסקים בבת אחת."), next: "lose", score: 0,
          feedback: t("RAID 5 survives exactly one missing disk. Removing a second member of a degraded array takes it offline instantly.", "RAID 5 שורד בדיוק דיסק חסר אחד. להוציא חבר שני ממערך degraded מוריד אותו מיד.") },
        { label: t("Start the rebuild now; deal with the backup job on Monday.", "להתחיל rebuild עכשיו; לטפל ב-job של הגיבוי ביום שני."), next: "s3", score: 3,
          feedback: t("You're betting two days of 200 engineers' work on a disk with 48 pending sectors reading every block for 15+ hours.", "אתה מהמר על יומיים של עבודה של 200 מהנדסים, על דיסק עם 48 pending sectors שיקרא כל block במשך 15+ שעות.") }
      ]
    },
    s3: {
      text: t(
        "A new disk (sdh) is in and the rebuild is running. At 63%, the kernel log lights up and the array status changes. sdf hit unreadable sectors and md kicked it out — with the rebuild unfinished, that's two missing members.",
        "דיסק חדש (sdh) בפנים וה-rebuild רץ. ב-63% ה-log של ה-kernel נדלק ומצב המערך משתנה. sdf נתקל ב-sectors שלא ניתנים לקריאה ו-md העיף אותו — וכשה-rebuild לא הסתיים, אלה שני חברים חסרים."
      ),
      data: `[Fri Nov 14 13:41:12] ata6.00: exception Emask 0x0 SAct 0x4000 SErr 0x0 action 0x0
[Fri Nov 14 13:41:12] blk_update_request: I/O error, dev sdf, sector 9876543210
[Fri Nov 14 13:41:12] md/raid:md0: read error not correctable (sector 9876541168 on sdf).
[Fri Nov 14 13:41:13] md/raid:md0: Disk failure on sdf, disabling device.
$ cat /proc/mdstat
md0 : active raid5 sdh[6](S) sdg[5] sdf[4](F) sde[3] sdc[1] sdb[0]
      39062585340 blocks super 1.2 level 5, 512k chunk, algorithm 2 [6/4] [UU_U_U]`,
      choices: [
        { label: t("Recreate the array with mdadm --create using the same parameters to force it back online.", "ליצור מחדש את המערך עם mdadm --create עם אותם פרמטרים כדי להכריח אותו לחזור לאוויר."), next: "lose", score: 0,
          feedback: t("--create writes fresh superblocks; one wrong device order, chunk size or data offset and the data is scrambled beyond recovery.", "--create כותב superblocks חדשים; סדר דיסקים, chunk size או data offset אחד שגוי — והמידע מעורבב בלי אפשרות שחזור.") },
        { label: t("Stop all IO and unmount. Clone sdf with ddrescue to a fresh disk, then try mdadm --assemble --force read-only using the clone to salvage anything newer than the backup.", "לעצור כל IO ולעשות unmount. לשכפל את sdf עם ddrescue לדיסק חדש, ואז לנסות mdadm --assemble --force לקריאה בלבד עם השכפול, כדי להציל כל מה שחדש מהגיבוי."), next: "s4", score: 10,
          feedback: t("Textbook recovery: work on copies, never write to the failing disk, and assemble read-only.", "שחזור לפי הספר: עובדים על עותקים, לא כותבים לדיסק הכושל אף פעם, ועושים assemble לקריאה בלבד.") },
        { label: t("Declare the array lost and go straight to restoring from the backup.", "להכריז שהמערך אבוד ולעבור ישר לשחזור מהגיבוי."), next: "s5", score: 6,
          feedback: t("Valid and fast if you already copied the recent changes in step 2. If not, you just accepted losing up to two days of work without trying a safe salvage.", "לגיטימי ומהיר אם כבר העתקת את השינויים האחרונים בשלב 2. אם לא, הרגע קיבלת אובדן של עד יומיים עבודה בלי לנסות חילוץ בטוח.") }
      ]
    },
    s4: {
      text: t(
        "ddrescue recovered all but ~196 kB of sdf. A forced, read-only assemble of the four good disks plus the clone works and the filesystem mounts read-only, with a few errors reported by a dry-run check.",
        "ddrescue שחזר את כל sdf חוץ מ-~196 kB. Assemble בכפייה ולקריאה בלבד של ארבעת הדיסקים התקינים ועוד השכפול עובד, וה-filesystem עולה לקריאה בלבד, עם כמה שגיאות שבדיקה יבשה מדווחת."
      ),
      data: `$ sudo ddrescue -f -n /dev/sdf /dev/sdi /root/sdf.map
     rescued:   7999 GB,  bad areas:       31,  bad-sector size:  196608 B
pct rescued:   99.99%,   read errors:       48,  run time:  14h 02m
$ sudo mdadm --assemble --force --readonly /dev/md0 /dev/sd[bcegi]
mdadm: /dev/md0 has been started with 5 drives (out of 6).
$ sudo mount -o ro /dev/md0 /mnt/rescue && sudo e2fsck -n /dev/md0 | tail -2
Inode 48213907 has illegal block(s).
/dev/md0: ********** WARNING: Filesystem still has errors **********`,
      choices: [
        { label: t("Copy everything modified since the last good backup (and anything the step-2 copy missed) to safe storage, verify it, then retire this array entirely.", "להעתיק כל מה שהשתנה מאז הגיבוי הטוב האחרון (וכל מה שההעתקה של שלב 2 פספסה) לאחסון בטוח, לאמת, ואז להוריד את המערך הזה לגמרי."), next: "s5", score: 10,
          feedback: t("Salvage the delta, don't trust the patient. ~196 kB of zeros landed somewhere in the clone — you don't want to run production on that.", "מחלצים את ה-delta, לא סומכים על החולה. בערך 196 kB של אפסים נחתו איפשהו בשכפול — אתה לא רוצה להריץ פרודקשן על זה.") },
        { label: t("Add a new disk, let it rebuild, run fsck -y and put this array back into production.", "להוסיף דיסק חדש, לתת לו לבנות מחדש, להריץ fsck -y ולהחזיר את המערך הזה לפרודקשן."), next: "lose", score: 0,
          feedback: t("The rebuilt array would contain the unreadable regions as zeros — silently corrupted files nobody can identify, on disks from a batch that's failing.", "המערך שנבנה מחדש יכיל את האזורים שלא נקראו כאפסים — קבצים מושחתים בשקט שאף אחד לא יודע לזהות, על דיסקים מ-batch שכבר קורס.") }
      ]
    },
    s5: {
      text: t(
        "Time to rebuild the storage and restore. New disks have arrived (8 × 8 TB). Restic snapshot from 2026-11-12 plus the rescued delta are ready. How do you build the replacement?",
        "הגיע הזמן לבנות מחדש את האחסון ולשחזר. הגיעו דיסקים חדשים (8 × 8 TB). ה-snapshot של restic מ-2026-11-12 ועוד ה-delta שחולץ מוכנים. איך אתה בונה את המחליף?"
      ),
      choices: [
        { label: t("RAID 6 (or ZFS RAID-Z2) with a hot spare, restore the snapshot, overlay the rescued delta, verify with restic check and spot-check files with users.", "RAID 6 (או RAID-Z2 של ZFS) עם hot spare, לשחזר את ה-snapshot, להלביש את ה-delta שחולץ, לאמת עם restic check ולבדוק קבצים מדגמית עם המשתמשים."), next: "s6", score: 10,
          feedback: t("Two-disk tolerance survives a URE during a rebuild; the spare starts rebuilding at 03:00 instead of when someone notices.", "עמידות לשני דיסקים שורדת URE באמצע rebuild; ה-spare מתחיל rebuild ב-03:00 ולא כשמישהו שם לב.") },
        { label: t("RAID 5 again across all 8 disks — maximum capacity, it worked for four years.", "שוב RAID 5 על כל 8 הדיסקים — נפח מקסימלי, זה עבד ארבע שנים."), next: "s6", score: 2,
          feedback: t("A wider RAID 5 of 8 TB disks means a ~56 TB read on the next rebuild — by spec you'd expect several UREs. Same incident, scheduled for later.", "RAID 5 רחב יותר של דיסקים של 8 TB אומר קריאה של ~56 TB ב-rebuild הבא — לפי המפרט צפויים כמה UREs. אותה תקרית, רק בתזמון מאוחר יותר.") }
      ]
    },
    s6: {
      text: t(
        "Service is restored by Saturday evening; the step-2 copy plus ddrescue saved all but a handful of files. Now the postmortem. Which action item matters most?",
        "השירות חזר במוצאי שבת; ההעתקה של שלב 2 יחד עם ddrescue הצילו הכול חוץ מקומץ קבצים. עכשיו ה-postmortem. איזה action item הכי חשוב?"
      ),
      choices: [
        { label: t("Alert on backup job failures and backup age, run a monthly restore test, a monthly RAID scrub, and SMART alerts on 5/187/197/198.", "התראה על כשלי jobs של גיבוי ועל גיל הגיבוי, בדיקת שחזור חודשית, scrub חודשי ל-RAID, והתראות SMART על 5/187/197/198."), next: "win", score: 10,
          feedback: t("These would have turned this into a non-event: the backup gap and sdf's pending sectors were both visible days earlier.", "אלה היו הופכים את זה ללא-אירוע: גם הפער בגיבוי וגם ה-pending sectors של sdf נראו כבר ימים לפני.") },
        { label: t("Buy more expensive enterprise disks.", "לקנות דיסקי enterprise יקרים יותר."), next: "win", score: 3,
          feedback: t("Better UREs help a little, but the root causes were an unmonitored backup and no early warning.", "URE טוב יותר עוזר קצת, אבל שורשי הבעיה היו גיבוי שלא מנוטר והיעדר התרעה מוקדמת.") },
        { label: t("Write up the on-call engineer who started the rebuild.", "לרשום הערה למהנדס ה-on-call שהתחיל את ה-rebuild."), next: "win", score: 0,
          feedback: t("Blameful postmortems hide the next incident. The system let backups fail silently — fix the system.", "Postmortem מאשים מחביא את התקרית הבאה. המערכת נתנה לגיבויים להיכשל בשקט — מתקנים את המערכת.") }
      ]
    },
    win: {
      text: t(
        "Recovered. You treated the degraded array as having zero redundancy, protected the delta before the risky rebuild, recovered from copies instead of the failing disk, and rebuilt on RAID 6 with monitoring that would have caught this days earlier. RAID kept you online; backups kept your data.",
        "התאוששת. התייחסת למערך ה-degraded כמערך בלי שום יתירות, הגנת על ה-delta לפני ה-rebuild המסוכן, שחזרת מעותקים ולא מהדיסק הכושל, ובנית מחדש על RAID 6 עם ניטור שהיה תופס את זה ימים לפני. ה-RAID השאיר אותך באוויר; הגיבויים שמרו על המידע."
      ),
      end: "win"
    },
    lose: {
      text: t(
        "Data lost. The array is gone (or quietly corrupted), and the newest good backup is two days old — 200 engineers just lost two days of work. Lessons: a degraded RAID 5 tolerates zero more failures; never remove a second member or run mdadm --create on a live array; copy the delta and image failing disks before any risky step; and RAID is not a backup.",
        "המידע אבד. המערך נעלם (או הושחת בשקט), והגיבוי הטוב האחרון בן יומיים — 200 מהנדסים איבדו יומיים של עבודה. הלקחים: RAID 5 במצב degraded לא סובל אף כשל נוסף; אף פעם לא מוציאים חבר שני ולא מריצים mdadm --create על מערך חי; מעתיקים את ה-delta ועושים image לדיסקים כושלים לפני כל צעד מסוכן; ו-RAID הוא לא גיבוי."
      ),
      end: "lose"
    }
  },
  lessons: ["raid-levels-deep", "fs-filesystems-raid", "disks-hdd-ssd-nvme", "db-backups", "pr-backups-strategy"]
});

})();
