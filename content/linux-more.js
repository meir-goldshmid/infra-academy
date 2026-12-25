window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Linux, deeper: filesystems & RAID, kernel tuning, boot & rescue, hardening
   ========================================================================= */

/* ============================== FILESYSTEMS, RAID & LVM ============================== */
INFRA.lessons.push({
  id: "fs-filesystems-raid",
  track: "foundations",
  order: 20,
  icon: "🗄️",
  level: 2,
  minutes: 18,
  title: { en: "Filesystems, RAID & LVM", he: "Filesystems, RAID ו-LVM" },
  tldr: {
    en: "A filesystem turns raw blocks into files (inodes + journal + extents), RAID trades capacity for survival and speed, LVM lets you resize without downtime — and none of them is a backup.",
    he: "ה-filesystem הופך בלוקים גולמיים לקבצים (inodes + journal + extents), RAID מחליף נפח בשרידות ומהירות, LVM נותן לך לשנות גודל בלי downtime — ואף אחד מהם הוא לא גיבוי."
  },
  intro: {
    en: `<p>An order was paid, the customer got a confirmation, and thirty seconds later the server lost power. After the reboot, the database is healthy and the order isn't there. The application had written it, and the write had returned success. So where was it?</p>
<p>It was in RAM. Between "the program wrote it" and "it's on the disk" there are several layers, and each one makes its own promise: the page cache, the filesystem, the volume, the RAID array, and the disk itself.</p>
<p>In this lesson we'll go through those layers from the inside out. By the end you'll be able to say when a write is really safe, choose a filesystem and a RAID level with numbers, and grow a full cloud disk with no downtime.</p>`,
    he: `<p>הזמנה שולמה, הלקוח קיבל אישור, ושלושים שניות אחר כך נפל החשמל בשרת. אחרי ה-reboot ה-database בריא, וההזמנה לא שם. האפליקציה כתבה אותה, והכתיבה חזרה בהצלחה. אז איפה היא הייתה?</p>
<p>היא הייתה ב-RAM. בין "התוכנה כתבה" לבין "זה על הדיסק" יש כמה שכבות, וכל אחת מבטיחה משהו אחר: ה-page cache, ה-filesystem, ה-volume, מערך ה-RAID והדיסק עצמו.</p>
<p>בשיעור הזה נעבור על השכבות האלה מבפנים החוצה. בסוף תדע להגיד מתי כתיבה באמת בטוחה, לבחור filesystem ו-RAID level עם מספרים, ולהגדיל דיסק מלא בענן בלי downtime.</p>`
  },
  analogy: {
    en: "The disk is a huge warehouse of numbered shelves. The filesystem is the warehouse manager: an index card (inode) per item saying which shelves it sits on, and a logbook (journal) where he writes 'about to move X' before moving it, so a power cut never leaves the index half-updated. RAID is building several warehouses that mirror or share the load. LVM is movable walls: you can make a room bigger on a Tuesday afternoon without emptying it.",
    he: "הדיסק הוא מחסן ענק עם מדפים ממוספרים. ה-filesystem הוא מנהל המחסן: כרטיס (inode) לכל פריט שאומר על אילו מדפים הוא יושב, ויומן (journal) שבו הוא כותב 'עומד להזיז את X' לפני שהוא מזיז, כך שהפסקת חשמל אף פעם לא משאירה את האינדקס חצי מעודכן. RAID זה לבנות כמה מחסנים שמשקפים אחד את השני או מחלקים עומס. LVM זה קירות ניידים: אפשר להגדיל חדר ביום שלישי אחר הצהריים בלי לרוקן אותו."
  },
  sections: [
    {
      h: { en: "How blocks become files: inodes, extents and the journal", he: "איך בלוקים הופכים לקבצים: inodes, extents ו-journal" },
      body: {
        en: `<p>A block device is just an array of 4 KiB blocks. It doesn't know what a file is. The filesystem adds that idea with three structures.</p>
<p>The first is the <strong>inode</strong>, a small record for each file: the owner, the mode, the timestamps, the size, and <em>where the data lives</em>. One thing is missing from it on purpose: the file name. The name lives in the directory entry, which points to the inode number. That's why hard links work: two names, one inode.</p>
<p>The second is the <strong>extent</strong>. The old ext2/ext3 kept a list of every single block of the file (indirect blocks). ext4 and XFS store ranges instead: "blocks 1,000,000–1,032,767". One ext4 extent covers up to 128 MiB, so a 1 GB file needs about 8 entries instead of 262,144 block pointers. That means less metadata and less fragmentation.</p>
<p>The third is the <strong>journal</strong>, a write-ahead log for the metadata. Before the filesystem changes the inode table or the bitmaps, it writes what it's about to do. After a crash it replays the journal in seconds, instead of running a full <code>fsck</code> that took hours on big disks. The ext4 default is <code>data=ordered</code>: only the metadata goes through the journal, and the data blocks are written before the metadata that points at them.</p>
<p>You can see all three on a live machine:</p>
<pre>$ stat /var/log/syslog
  File: /var/log/syslog
  Size: 1849302     Blocks: 3616   IO Block: 4096  regular file
Device: 259,1   Inode: 262201   Links: 1
$ sudo filefrag -v /var/lib/mysql/ibdata1 | tail -2
   2:   65536..  98303:   1802240..  1835007:  32768:
ibdata1: 3 extents found
$ sudo dumpe2fs -h /dev/nvme0n1p1 | grep -E 'features|Journal size'
Filesystem features:      has_journal ext_attr resize_inode dir_index extent ...
Journal size:             64M</pre>
<p><code>stat</code> prints the inode number and the link count. <code>filefrag</code> says the whole MySQL file is made of 3 extents, so it's barely fragmented. <code>dumpe2fs</code> confirms that the filesystem has a journal (<code>has_journal</code>) and uses extents.</p>
<p>Notice what the journal protects: the structure of the filesystem, not the last thing your application wrote. For that we need to see where a write waits.</p>`,
        he: `<p>block device הוא בסך הכול מערך של בלוקים של 4 KiB. הוא לא יודע מה זה קובץ. את הרעיון הזה מוסיף ה-filesystem, עם שלושה מבנים.</p>
<p>הראשון הוא ה-<strong>inode</strong>, רשומה קטנה לכל קובץ: הבעלים, ההרשאות, הזמנים, הגודל ו<em>איפה הדאטה יושב</em>. דבר אחד חסר בה בכוונה: שם הקובץ. השם נמצא ב-directory entry, שמצביע על מספר ה-inode. שני שמות יכולים להצביע על אותו inode, וזה כל הסוד של hard link.</p>
<p>השני הוא ה-<strong>extent</strong>. המערכות הישנות, ext2/ext3, החזיקו רשימה של כל בלוק ובלוק בקובץ (indirect blocks). ב-ext4 וב-XFS שומרים במקום זה טווחים: "בלוקים 1,000,000–1,032,767". extent אחד ב-ext4 מכסה עד 128 MiB, ולכן לקובץ של 1GB מספיקות בערך 8 רשומות במקום 262,144 מצביעים. התוצאה היא פחות metadata ופחות פרגמנטציה.</p>
<p>השלישי הוא ה-<strong>journal</strong>, שהוא write-ahead log ל-metadata. לפני שה-filesystem משנה את טבלת ה-inodes או את ה-bitmaps, הוא רושם מה הוא עומד לעשות. אחרי קריסה הוא עושה replay ל-journal בשניות, במקום להריץ <code>fsck</code> מלא שלקח שעות על דיסקים גדולים. ברירת המחדל ב-ext4 היא <code>data=ordered</code>: רק ה-metadata עובר דרך ה-journal, ובלוקי הדאטה נכתבים לפני ה-metadata שמצביע עליהם.</p>
<p>את שלושתם אפשר לראות על מכונה חיה:</p>
<pre>$ stat /var/log/syslog
  File: /var/log/syslog
  Size: 1849302     Blocks: 3616   IO Block: 4096  regular file
Device: 259,1   Inode: 262201   Links: 1
$ sudo filefrag -v /var/lib/mysql/ibdata1 | tail -2
   2:   65536..  98303:   1802240..  1835007:  32768:
ibdata1: 3 extents found
$ sudo dumpe2fs -h /dev/nvme0n1p1 | grep -E 'features|Journal size'
Filesystem features:      has_journal ext_attr resize_inode dir_index extent ...
Journal size:             64M</pre>
<p>הפקודה <code>stat</code> מדפיסה את מספר ה-inode ואת מספר ה-links. לפי <code>filefrag</code>, כל הקובץ של MySQL בנוי מ-3 extents, כלומר הוא כמעט לא מפורגמנט. ו-<code>dumpe2fs</code> מאשר שיש journal (<code>has_journal</code>) ושמשתמשים ב-extents.</p>
<p>שים לב על מה ה-journal מגן: על המבנה של ה-filesystem, לא על הדבר האחרון שהאפליקציה שלך כתבה. בשביל זה צריך לראות איפה כתיבה מחכה.</p>`
      }
    },
    {
      h: { en: "\"Written\" is not \"saved\": choosing a filesystem, the page cache and fsync", he: "\"נכתב\" זה לא \"נשמר\": בחירת filesystem, ה-page cache ו-fsync" },
      body: {
        en: `<p>First, which filesystem are you standing on? These are the ones you'll meet:</p>
<table>
<tr><th>FS</th><th>Strengths</th><th>Watch out</th></tr>
<tr><td>ext4</td><td>Default on Ubuntu/Debian, rock solid, can shrink (offline)</td><td>Inode count fixed at mkfs; max 16 TiB file</td></tr>
<tr><td>XFS</td><td>Default on RHEL/Amazon Linux, great with big files and parallel IO, dynamic inodes</td><td><strong>Cannot shrink</strong>, ever</td></tr>
<tr><td>btrfs / ZFS</td><td>Copy-on-write, checksums on every block (detects bit rot), cheap snapshots, built-in RAID &amp; compression</td><td>More RAM/CPU (ZFS ARC), CoW fragments DB files; btrfs RAID5/6 still not recommended</td></tr>
</table>
<p>For most servers the default of your distribution is the right answer. Just don't put XFS on a volume you may want to make smaller.</p>
<p><strong>The page cache.</strong> All of them share the same behaviour on writes. <code>write()</code> returns as soon as the data is copied into RAM, as a "dirty page". The kernel flushes it later: when the page is older than ~30s (<code>vm.dirty_expire_centisecs=3000</code>), or when dirty memory crosses <code>vm.dirty_ratio</code>. If the power goes out before that, the "written" data is gone. That's our lost order.</p>
<p>To get a real promise, a program calls <code>fsync(fd)</code>, which blocks until the data and the metadata are on stable storage. Databases fsync their WAL on every commit for exactly this reason. It also means that the fsync latency caps your commit rate: about 0.1 ms on local NVMe, about 0.5–2 ms on network disks.</p>
<p><strong>O_DIRECT</strong> bypasses the page cache entirely. A database with its own buffer pool uses it so that each page isn't cached twice; in MySQL it's <code>innodb_flush_method=O_DIRECT</code>. PostgreSQL does the opposite and leans on the page cache: <code>shared_buffers</code> is about 25% of RAM, and the OS caches the rest.</p>
<p><strong>Mount options</strong> are the last small choice. By default Linux uses <code>relatime</code>, which updates the access time of a file at most once a day. <code>noatime</code> removes this write-on-read entirely, a free win for data volumes. You'll also meet <code>nofail</code> (don't block the boot if the disk is missing), <code>discard</code> (online TRIM; many prefer a weekly <code>fstrim.timer</code>), and <code>nodev,nosuid,noexec</code> for <code>/tmp</code>.</p>
<blockquote>💡 Real world: a team ran Kafka on btrfs with the default CoW and saw throughput collapse as the segment files fragmented. Moving to XFS + <code>noatime</code> fixed it. For databases and log-structured systems, XFS or ext4 is the boring, correct default.</blockquote>
<p>With fsync, the data reached the disk. But a disk can die too.</p>`,
        he: `<p>קודם כול, על איזה filesystem אתה עומד? אלה שתפגוש:</p>
<table>
<tr><th>FS</th><th>חוזקות</th><th>שים לב</th></tr>
<tr><td>ext4</td><td>ברירת מחדל ב-Ubuntu/Debian, יציב כמו סלע, אפשר להקטין (offline)</td><td>מספר ה-inodes קבוע ב-mkfs; קובץ מקסימלי 16 TiB</td></tr>
<tr><td>XFS</td><td>ברירת מחדל ב-RHEL/Amazon Linux, מצוין לקבצים גדולים ו-IO מקבילי, inodes דינמיים</td><td><strong>אי אפשר להקטין</strong>, אף פעם</td></tr>
<tr><td>btrfs / ZFS</td><td>Copy-on-write, checksum לכל בלוק (מזהה bit rot), snapshots זולים, RAID ודחיסה מובנים</td><td>יותר RAM/CPU (ה-ARC של ZFS), CoW מפרגמנט קבצי DB; RAID5/6 ב-btrfs עדיין לא מומלץ</td></tr>
</table>
<p>ברוב השרתים התשובה הנכונה היא ברירת המחדל של ההפצה. רק אל תשים XFS על volume שאולי תרצה להקטין.</p>
<p><strong>ה-page cache.</strong> בכתיבה כולם מתנהגים אותו דבר. <code>write()</code> חוזר ברגע שהדאטה הועתק ל-RAM, בתור "dirty page". ה-kernel עושה לו flush מאוחר יותר: כשהדף בן יותר מ-30 שניות בערך (<code>vm.dirty_expire_centisecs=3000</code>), או כשהזיכרון המלוכלך עובר את <code>vm.dirty_ratio</code>. אם החשמל נופל לפני זה, הדאטה ש"נכתב" נעלם. זו ההזמנה האבודה שלנו.</p>
<p>כדי לקבל הבטחה אמיתית, התוכנה קוראת ל-<code>fsync(fd)</code>, שחוסם עד שהדאטה וה-metadata נמצאים על אחסון יציב. בדיוק בגלל זה databases עושים fsync ל-WAL בכל commit. מכאן גם שה-latency של fsync מגביל את קצב ה-commits: בערך 0.1ms על NVMe מקומי, ובערך 0.5–2ms על דיסק רשת.</p>
<p><strong>O_DIRECT</strong> עוקף את ה-page cache לגמרי. database עם buffer pool משלו משתמש בו כדי לא לשמור כל דף פעמיים; ב-MySQL זה <code>innodb_flush_method=O_DIRECT</code>. לעומתו PostgreSQL עושה הפוך ונשען על ה-page cache: ה-<code>shared_buffers</code> הוא בערך 25% מה-RAM, ואת השאר מחזיקה מערכת ההפעלה.</p>
<p><strong>Mount options</strong> הן הבחירה הקטנה האחרונה. כברירת מחדל לינוקס משתמש ב-<code>relatime</code>, שמעדכן את זמן הגישה לקובץ לכל היותר פעם ביום. עם <code>noatime</code> הכתיבה-בזמן-קריאה הזו נעלמת לגמרי, וזה רווח חינם ל-data volumes. תפגוש גם את <code>nofail</code> (לא לחסום את ה-boot אם הדיסק חסר), את <code>discard</code> (TRIM אונליין; רבים מעדיפים <code>fstrim.timer</code> שבועי) ואת <code>nodev,nosuid,noexec</code> בשביל <code>/tmp</code>.</p>
<blockquote>💡 מהשטח: צוות הריץ Kafka על btrfs עם ה-CoW של ברירת המחדל וראה את ה-throughput קורס ככל שקבצי ה-segment התפרגמנטו. מעבר ל-XFS עם <code>noatime</code> פתר את זה. ל-databases ולמערכות log-structured, הבחירה המשעממת והנכונה היא XFS או ext4.</blockquote>
<p>עם fsync הדאטה הגיע לדיסק. אבל גם דיסק יכול למות.</p>`
      }
    },
    {
      h: { en: "When a disk dies: RAID levels, the write penalty and the rebuild", he: "כשדיסק מת: רמות RAID, ה-write penalty וה-rebuild" },
      body: {
        en: `<p>RAID combines several disks into one, and every level makes a different deal between capacity, speed and survival. To compare them, take one array: <strong>6 × 4 TB disks, ~200 random IOPS each</strong> (HDD), which is 1,200 raw IOPS.</p>
<table>
<tr><th>Level</th><th>Usable</th><th>Survives</th><th>Write penalty</th><th>100% random-write IOPS</th></tr>
<tr><td>RAID 0 (stripe)</td><td>24 TB (n)</td><td>0 disks — one dies, all data dies</td><td>1</td><td>1,200</td></tr>
<tr><td>RAID 1 (mirror, 2 disks)</td><td>4 TB (n/2)</td><td>1 of 2</td><td>2</td><td>—</td></tr>
<tr><td>RAID 5 (1 parity)</td><td>20 TB (n-1)</td><td>1 disk</td><td>4</td><td>300</td></tr>
<tr><td>RAID 6 (2 parity)</td><td>16 TB (n-2)</td><td>any 2 disks</td><td>6</td><td>200</td></tr>
<tr><td>RAID 10 (mirrored stripes)</td><td>12 TB (n/2)</td><td>1 per mirror pair (up to 3 if lucky)</td><td>2</td><td>600</td></tr>
</table>
<p>Look at the last column: the same six disks give 1,200 write IOPS or 200, depending only on the level.</p>
<p><strong>Why is there a penalty?</strong> A small write in RAID 5 has to keep the parity correct, so it reads the old data and the old parity, then writes the new data and the new parity: 4 IOs. RAID 6 has two parities, so 6 IOs. RAID 10 just writes to both mirrors: 2.</p>
<p><strong>The rebuild is the dangerous part.</strong> When a 16 TB disk dies in RAID 5, the rebuild reads every other disk from end to end. That's often 24+ hours of heavy load, on disks of the same age and the same batch. If a second disk fails in that window, or a sector can't be read (the spec for HDDs is about 1 error per 10<sup>14</sup>–10<sup>15</sup> bits), the array is lost. That's why large HDD arrays use RAID 6 or RAID 10, never RAID 5.</p>
<p>In Linux, software RAID is managed with <code>mdadm</code>. Here we build a RAID 10 from four disks and watch it synchronize:</p>
<pre>$ sudo mdadm --create /dev/md0 --level=10 --raid-devices=4 /dev/nvme{1..4}n1
$ cat /proc/mdstat
md0 : active raid10 nvme4n1[3] nvme3n1[2] nvme2n1[1] nvme1n1[0]
      3750481920 blocks super 1.2 512K chunks 2 near-copies [4/4] [UUUU]
      [=====&gt;...............]  resync = 27.4% (1027.../3750...) finish=41.2min
$ sudo mdadm --detail /dev/md0 | grep -E 'State|Failed'</pre>
<p>In <code>/proc/mdstat</code>, <code>[4/4] [UUUU]</code> means that all four disks are up. A failed disk appears as an underscore instead of a <code>U</code>, and that's what you should alert on. The <code>resync</code> line shows the progress; the array is already usable while it runs.</p>
<blockquote>⚠️ Production tip: <strong>RAID is not a backup.</strong> It protects you from a disk dying. An <code>rm -rf</code>, ransomware, a bad migration or filesystem corruption is copied faithfully to every disk, instantly. A backup is a separate copy, in a separate account or location, with a restore that you've tested.</blockquote>
<p>RAID decides how disks survive. It doesn't help when you simply run out of space.</p>`,
        he: `<p>RAID מחבר כמה דיסקים לאחד, וכל level עושה עסקה אחרת בין נפח, מהירות ושרידות. כדי להשוות, קח מערך אחד: <strong>6 דיסקים × 4TB, בערך 200 random IOPS כל אחד</strong> (HDD), כלומר 1,200 IOPS גולמיים.</p>
<table>
<tr><th>Level</th><th>נפח שמיש</th><th>שורד</th><th>Write penalty</th><th>IOPS ב-100% כתיבה רנדומלית</th></tr>
<tr><td>RAID 0 (stripe)</td><td>24TB (n)</td><td>0 דיסקים — אחד מת, כל הדאטה מת</td><td>1</td><td>1,200</td></tr>
<tr><td>RAID 1 (mirror, 2 דיסקים)</td><td>4TB (n/2)</td><td>1 מתוך 2</td><td>2</td><td>—</td></tr>
<tr><td>RAID 5 (parity אחד)</td><td>20TB (n-1)</td><td>דיסק 1</td><td>4</td><td>300</td></tr>
<tr><td>RAID 6 (שני parity)</td><td>16TB (n-2)</td><td>כל 2 דיסקים</td><td>6</td><td>200</td></tr>
<tr><td>RAID 10 (stripe של mirrors)</td><td>12TB (n/2)</td><td>1 בכל זוג mirror (עד 3 אם יש מזל)</td><td>2</td><td>600</td></tr>
</table>
<p>הסתכל על העמודה האחרונה: אותם שישה דיסקים נותנים 1,200 IOPS בכתיבה או 200, ומה שקובע הוא רק ה-level.</p>
<p><strong>למה יש penalty?</strong> כתיבה קטנה ב-RAID 5 חייבת לשמור על parity נכון, ולכן היא קוראת את הדאטה הישן ואת ה-parity הישן, ואז כותבת את הדאטה החדש ואת ה-parity החדש: 4 פעולות IO. ב-RAID 6 יש שני parity, ולכן 6. ב-RAID 10 פשוט כותבים לשני ה-mirrors: 2.</p>
<p><strong>החלק המסוכן הוא ה-rebuild.</strong> כשדיסק של 16TB מת ב-RAID 5, ה-rebuild קורא כל דיסק אחר מתחילתו ועד סופו. לרוב אלה 24+ שעות של עומס כבד, על דיסקים באותו גיל ומאותה סדרת ייצור. אם בחלון הזה נופל דיסק שני, או שיש סקטור שאי אפשר לקרוא (לפי ה-spec של HDD, בערך שגיאה אחת ל-<bdi dir="ltr">10<sup>14</sup>–10<sup>15</sup></bdi> ביטים), המערך אבוד. לכן מערכי HDD גדולים רצים על RAID 6 או RAID 10, אף פעם לא על RAID 5.</p>
<p>בלינוקס מנהלים software RAID עם <code>mdadm</code>. כאן בונים RAID 10 מארבעה דיסקים ומסתכלים עליו מסתנכרן:</p>
<pre>$ sudo mdadm --create /dev/md0 --level=10 --raid-devices=4 /dev/nvme{1..4}n1
$ cat /proc/mdstat
md0 : active raid10 nvme4n1[3] nvme3n1[2] nvme2n1[1] nvme1n1[0]
      3750481920 blocks super 1.2 512K chunks 2 near-copies [4/4] [UUUU]
      [=====&gt;...............]  resync = 27.4% (1027.../3750...) finish=41.2min
$ sudo mdadm --detail /dev/md0 | grep -E 'State|Failed'</pre>
<p>בתוך <code>/proc/mdstat</code>, הסימון <code>[4/4] [UUUU]</code> אומר שכל ארבעת הדיסקים למעלה. דיסק שנפל מופיע כקו תחתון במקום <code>U</code>, ועל זה כדאי להתריע. שורת ה-<code>resync</code> מראה את ההתקדמות; במערך אפשר להשתמש כבר בזמן שהיא רצה.</p>
<blockquote>⚠️ טיפ לפרודקשן: <strong>RAID זה לא גיבוי.</strong> הוא מגן עליך מדיסק שמת. את <code>rm -rf</code>, את ה-ransomware, את המיגרציה הגרועה ואת ה-corruption של ה-filesystem הוא משכפל בנאמנות לכל הדיסקים, מיד. גיבוי הוא עותק נפרד, ב-account או במיקום נפרד, עם restore שבדקת.</blockquote>
<p>RAID קובע איך דיסקים שורדים. הוא לא עוזר כשפשוט נגמר המקום.</p>`
      }
    },
    {
      h: { en: "Movable walls: LVM, from PV to VG to LV", he: "קירות ניידים: LVM, מ-PV ל-VG ול-LV" },
      body: {
        en: `<p>LVM adds a layer between the disks and the filesystems. Disks or partitions become <strong>Physical Volumes</strong>. These are pooled into a <strong>Volume Group</strong>, and from the pool you carve <strong>Logical Volumes</strong>, which you format and mount like any disk. When space runs out, you add a disk to the pool and grow any LV, online.</p>
<p>Here a Postgres volume is created and grown, gets another disk, and is snapshotted before an upgrade.</p>
<pre>$ sudo pvcreate /dev/nvme1n1 /dev/nvme2n1
$ sudo vgcreate data /dev/nvme1n1 /dev/nvme2n1
$ sudo lvcreate -n pg -L 300G data
$ sudo mkfs.xfs /dev/data/pg &amp;&amp; sudo mount /dev/data/pg /var/lib/postgresql
$ sudo vgs
  VG   #PV #LV #SN Attr   VSize   VFree
  data   2   1   0 wz--n- 399.99g 99.99g
# Running out? Grow LV + filesystem in one go, no unmount:
$ sudo lvextend -r -L +50G /dev/data/pg
# New disk arrived:
$ sudo pvcreate /dev/nvme3n1 &amp;&amp; sudo vgextend data /dev/nvme3n1
# Snapshot (copy-on-write) before a risky upgrade:
$ sudo lvcreate -s -n pg-pre-upgrade -L 20G /dev/data/pg
$ sudo lvs   # watch Data% of the snapshot</pre>
<p>In the output of <code>vgs</code>, look at <code>VFree</code>: the pool has 99.99g that no LV uses yet. That's why <code>lvextend</code> can add 50G on the spot. The <code>-r</code> flag (<code>--resizefs</code>) also grows the filesystem, by calling <code>resize2fs</code> or <code>xfs_growfs</code> for you.</p>
<p>A snapshot needs more care. It stores only the blocks that changed since it was taken (copy-on-write), in the space that you reserved: 20G here. If that space fills up, the snapshot becomes <strong>invalid</strong>. So size it for the rate of change, watch <code>Data%</code>, and delete it soon, because writes to the original volume are slower as long as it exists.</p>
<blockquote>💡 Real world: in the cloud you often don't need LVM for a single disk, because EBS, PD and Managed Disks resize online and have their own snapshots. LVM still shines when you stripe several volumes together (<code>lvcreate -i 4</code>) to multiply IOPS and throughput, and on bare metal.</blockquote>
<p>So how do you grow a disk in the cloud, without LVM?</p>`,
        he: `<p>LVM מוסיף שכבה בין הדיסקים ל-filesystems. דיסקים או מחיצות הופכים ל-<strong>Physical Volumes</strong>. אותם מאגדים ל-<strong>Volume Group</strong>, ומה-pool הזה חותכים <strong>Logical Volumes</strong>, שמפרמטים ועושים להם mount כמו לכל דיסק. כשנגמר המקום, מוסיפים דיסק ל-pool ומגדילים כל LV, אונליין.</p>
<p>כאן יוצרים volume ל-Postgres, מגדילים אותו, מוסיפים דיסק, ולוקחים snapshot לפני שדרוג.</p>
<pre>$ sudo pvcreate /dev/nvme1n1 /dev/nvme2n1
$ sudo vgcreate data /dev/nvme1n1 /dev/nvme2n1
$ sudo lvcreate -n pg -L 300G data
$ sudo mkfs.xfs /dev/data/pg &amp;&amp; sudo mount /dev/data/pg /var/lib/postgresql
$ sudo vgs
  VG   #PV #LV #SN Attr   VSize   VFree
  data   2   1   0 wz--n- 399.99g 99.99g
# Running out? Grow LV + filesystem in one go, no unmount:
$ sudo lvextend -r -L +50G /dev/data/pg
# New disk arrived:
$ sudo pvcreate /dev/nvme3n1 &amp;&amp; sudo vgextend data /dev/nvme3n1
# Snapshot (copy-on-write) before a risky upgrade:
$ sudo lvcreate -s -n pg-pre-upgrade -L 20G /dev/data/pg
$ sudo lvs   # watch Data% of the snapshot</pre>
<p>בפלט של <code>vgs</code> הסתכל על <code>VFree</code>: ב-pool יש 99.99g שאף LV עוד לא משתמש בהם. לכן <code>lvextend</code> יכול להוסיף 50G במקום. הדגל <code>-r</code> (או <code>--resizefs</code>) מגדיל גם את ה-filesystem, וקורא בשבילך ל-<code>resize2fs</code> או ל-<code>xfs_growfs</code>.</p>
<p>עם snapshot צריך יותר זהירות. הוא שומר רק את הבלוקים שהשתנו מאז שנלקח (copy-on-write), בתוך המקום ששמרת לו: כאן 20G. אם המקום מתמלא, ה-snapshot הופך ל-<strong>invalid</strong>. לכן קבע לו גודל לפי קצב השינויים, עקוב אחרי <code>Data%</code>, ומחק אותו מהר, כי הכתיבות ל-volume המקורי איטיות יותר כל עוד הוא קיים.</p>
<blockquote>💡 מהשטח: בענן לרוב אין צורך ב-LVM לדיסק בודד, כי EBS, PD ו-Managed Disks גדלים אונליין ויש להם snapshots משלהם. LVM עדיין מצוין כשעושים striping לכמה volumes יחד (<code>lvcreate -i 4</code>) כדי להכפיל IOPS ו-throughput, וב-bare metal.</blockquote>
<p>אז איך מגדילים דיסק בענן, בלי LVM?</p>`
      }
    },
    {
      h: { en: "Growing a full cloud disk, and the disk that forgets", he: "להגדיל דיסק מלא בענן, והדיסק ששוכח" },
      body: {
        en: `<p>The root disk of an EC2 instance is at 95%, and downtime isn't allowed. Three layers have to grow, in this order: the <strong>volume</strong>, the <strong>partition</strong>, and the <strong>filesystem</strong>.</p>
<pre># 1. Volume (from your laptop / IaC). No reboot needed on Nitro.
$ aws ec2 modify-volume --volume-id vol-0abc123 --size 200
$ aws ec2 describe-volumes-modifications --volume-ids vol-0abc123 \\
    --query 'VolumesModifications[0].ModificationState'
"optimizing"        # already usable at this point
# 2. Partition (on the instance)
$ lsblk /dev/nvme0n1
nvme0n1       259:0  0  200G  0 disk
└─nvme0n1p1   259:1  0   50G  0 part /
$ sudo growpart /dev/nvme0n1 1          # note the SPACE before 1
CHANGED: partition=1 start=4096 old: size=104853471 new: size=419426271
# 3. Filesystem
$ df -hT /  → ext4?  sudo resize2fs /dev/nvme0n1p1
            → xfs?   sudo xfs_growfs -d /        # XFS takes the MOUNT POINT
$ df -h /
/dev/nvme0n1p1  197G   48G  149G  25% /</pre>
<p>After step 1, <code>lsblk</code> tells the story: the disk is 200G, but the partition on it is still 50G. <code>growpart</code> fixes the partition, and the last command fixes the filesystem. If you stop after step 1, <code>df</code> keeps showing the old size, and that's the most common mistake here.</p>
<p>A few limits to know in advance. You can grow an EBS volume but <strong>never shrink</strong> it. You can modify the same volume up to four times in a rolling 24 hours, and each modification has to complete before the next one. A data disk with no partition table skips step 2. In Azure and GCP the same 3 steps apply (<code>az disk update --size-gb</code>, <code>gcloud compute disks resize</code>).</p>
<p>All this assumed a network disk. Many instances also have a local NVMe disk, and it follows other rules:</p>
<table>
<tr><th></th><th>Local / ephemeral NVMe (instance store, i4i, Lsv3)</th><th>Network block storage (EBS gp3/io2, PD, Managed Disk)</th></tr>
<tr><td>Latency</td><td>~50–100 µs</td><td>~0.5–1 ms (io2 Block Express sub-ms)</td></tr>
<tr><td>IOPS</td><td>Hundreds of thousands to millions, included in price</td><td>gp3: 3,000 baseline → 80,000 provisioned; io2: up to 256,000 (paid)</td></tr>
<tr><td>Durability</td><td><strong>Gone</strong> on stop, terminate, host failure (survives reboot)</td><td>Survives instance death, snapshots, re-attach elsewhere</td></tr>
<tr><td>Use for</td><td>Caches, scratch, replicated DBs (Cassandra, Kafka, Elasticsearch with replicas)</td><td>Anything that must survive the VM</td></tr>
</table>
<blockquote>⚠️ Production tip: if you put data on instance store, the replication <em>is</em> your durability. A single-node Postgres on ephemeral NVMe is a data-loss incident waiting for the next instance stop.</blockquote>
<p>Back to the lost order. The write returned success from the page cache, and nobody called fsync. No RAID level would have saved it, because the data never left RAM.</p>
<p>Remember: written is safe only after fsync, RAID survives disks and not people, and growing means volume, then partition, then filesystem. Next, see how to find what fills a disk in <a href="#/lesson/linux-disks-storage">disks and storage</a>, or what the IOPS numbers mean in <a href="#/lesson/storage-io">storage and IO</a>.</p>`,
        he: `<p>דיסק ה-root של EC2 instance ב-95%, ואסור downtime. שלוש שכבות צריכות לגדול, לפי הסדר: ה-<strong>volume</strong>, ה-<strong>partition</strong> וה-<strong>filesystem</strong>.</p>
<pre># 1. Volume (from your laptop / IaC). No reboot needed on Nitro.
$ aws ec2 modify-volume --volume-id vol-0abc123 --size 200
$ aws ec2 describe-volumes-modifications --volume-ids vol-0abc123 \\
    --query 'VolumesModifications[0].ModificationState'
"optimizing"        # already usable at this point
# 2. Partition (on the instance)
$ lsblk /dev/nvme0n1
nvme0n1       259:0  0  200G  0 disk
└─nvme0n1p1   259:1  0   50G  0 part /
$ sudo growpart /dev/nvme0n1 1          # note the SPACE before 1
CHANGED: partition=1 start=4096 old: size=104853471 new: size=419426271
# 3. Filesystem
$ df -hT /  → ext4?  sudo resize2fs /dev/nvme0n1p1
            → xfs?   sudo xfs_growfs -d /        # XFS takes the MOUNT POINT
$ df -h /
/dev/nvme0n1p1  197G   48G  149G  25% /</pre>
<p>אחרי שלב 1, הפלט של <code>lsblk</code> מספר הכול: הדיסק כבר 200G, אבל המחיצה שעליו עדיין 50G. את המחיצה מתקן <code>growpart</code>, ואת ה-filesystem מתקנת הפקודה האחרונה. אם תעצור אחרי שלב 1, <code>df</code> ימשיך להראות את הגודל הישן, וזו הטעות הכי נפוצה כאן.</p>
<p>כמה מגבלות שכדאי להכיר מראש. אפשר להגדיל EBS volume אבל <strong>אף פעם לא להקטין</strong>. את אותו volume אפשר לשנות עד ארבע פעמים בחלון נע של 24 שעות, וכל שינוי צריך להסתיים לפני הבא. דיסק דאטה בלי partition table מדלג על שלב 2. ב-Azure וב-GCP אלה אותם 3 שלבים (<code>az disk update --size-gb</code>, <code>gcloud compute disks resize</code>).</p>
<p>כל זה היה על דיסק רשת. להרבה instances יש גם דיסק NVMe מקומי, והוא משחק לפי כללים אחרים:</p>
<table>
<tr><th></th><th>NVMe מקומי / אפמרלי (instance store, i4i, Lsv3)</th><th>אחסון block ברשת (EBS gp3/io2, PD, Managed Disk)</th></tr>
<tr><td>Latency</td><td>~50–100 µs</td><td>~0.5–1ms (io2 Block Express מתחת למילישנייה)</td></tr>
<tr><td>IOPS</td><td>מאות אלפים עד מיליונים, כלול במחיר</td><td>gp3: 3,000 בסיס ← 80,000 בהקצאה; io2: עד 256,000 (בתשלום)</td></tr>
<tr><td>שרידות</td><td><strong>נעלם</strong> ב-stop, terminate, כשל של ה-host (שורד reboot)</td><td>שורד מוות של ה-instance, snapshots, אפשר לחבר למכונה אחרת</td></tr>
<tr><td>מתאים ל</td><td>Caches, scratch, דאטאבייסים משוכפלים (Cassandra, Kafka, Elasticsearch עם replicas)</td><td>כל מה שחייב לשרוד את ה-VM</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: אם שמת דאטה על instance store, ה-replication <em>הוא</em> השרידות שלך. Postgres בודד על NVMe אפמרלי הוא תקלת איבוד דאטה שמחכה ל-stop הבא של ה-instance.</blockquote>
<p>נחזור להזמנה האבודה. הכתיבה חזרה בהצלחה מה-page cache, ואף אחד לא קרא ל-fsync. שום RAID לא היה מציל אותה, כי הדאטה מעולם לא יצא מה-RAM.</p>
<p>זכור: כתיבה בטוחה רק אחרי fsync, RAID שורד דיסקים ולא אנשים, ומגדילים volume, אחר כך partition, אחר כך filesystem. מכאן אפשר להמשיך לשיעור על <a href="#/lesson/linux-disks-storage">דיסקים ואחסון בלינוקס</a>, שמראה איך מוצאים מה ממלא דיסק, או לשיעור על <a href="#/lesson/storage-io">storage ו-IO</a>, שמסביר מה אומרים מספרי ה-IOPS.</p>`
      }
    }
  ],
  diagram: "disks:  [nvme1] [nvme2] [nvme3]          RAID 10 write: data -> mirror A + mirror B (2 IOs)\n            \\      |      /                  RAID 5  write: read D, read P, write D', write P' (4 IOs)\n   LVM:   PV      PV     PV\n             \\    |    /\n              VG 'data' (pool)\n             /          \\\n        LV pg 300G   LV logs 50G\n            |              |\n          XFS            ext4      <- filesystem: inodes + extents + journal\n            |              |\n  /var/lib/postgresql   /var/log   <- mount (noatime,nofail)\n\napp write() -> page cache (dirty, RAM) --fsync()/writeback ~30s--> disk",
  handsOn: [
    { cmd: "lsblk -f && df -hT && findmnt -o TARGET,SOURCE,FSTYPE,OPTIONS", what: { en: "Map disks → partitions → filesystems → mount points and their options.", he: "למפות דיסקים ← מחיצות ← filesystems ← נקודות mount וה-options שלהן." } },
    { cmd: "grep -E 'Dirty|Writeback' /proc/meminfo; sync; grep Dirty /proc/meminfo", what: { en: "See dirty page-cache data waiting to hit disk, then force it out with sync.", he: "לראות דאטה מלוכלך ב-page cache שמחכה לדיסק, ואז להכריח flush עם sync." } },
    { cmd: "truncate -s 1G /tmp/d1 /tmp/d2 && sudo losetup -f --show /tmp/d1 && sudo losetup -f --show /tmp/d2", what: { en: "Create two loop 'disks' to safely practice mdadm or pvcreate/vgcreate/lvcreate on any VM.", he: "ליצור שני 'דיסקי' loop כדי לתרגל בבטחה mdadm או pvcreate/vgcreate/lvcreate על כל VM." } },
    { cmd: "sudo pvs; sudo vgs; sudo lvs -o +devices", what: { en: "Inspect LVM layout: which disks back which logical volumes and how much is free.", he: "לבדוק את מבנה ה-LVM: אילו דיסקים מאחורי אילו logical volumes וכמה מקום פנוי." } },
    { cmd: "sudo growpart --dry-run /dev/nvme0n1 1", what: { en: "Preview how growpart would extend the partition after you resize the cloud volume.", he: "לראות מראש איך growpart יגדיל את המחיצה אחרי שהגדלת את ה-volume בענן." } }
  ],
  mnemonic: {
    en: "Volume → Partition → Filesystem: grow all three, in that order. RAID survives disks, not humans.",
    he: "Volume ← Partition ← Filesystem: מגדילים את שלושתם, בסדר הזה. RAID שורד דיסקים, לא בני אדם."
  },
  pitfalls: [
    { en: "Resizing the EBS volume and stopping there — df still shows the old size because the partition and filesystem were never grown.", he: "להגדיל את ה-EBS volume ולעצור שם — df עדיין מראה את הגודל הישן כי לא הגדלת את המחיצה ואת ה-filesystem." },
    { en: "Choosing XFS for a volume you might need to shrink later. XFS can only grow; shrinking means new volume + copy.", he: "לבחור XFS ל-volume שאולי תצטרך להקטין. XFS רק גדל; הקטנה = volume חדש + העתקה." },
    { en: "Treating RAID (or replication) as backup. Deletes and corruption replicate instantly.", he: "להתייחס ל-RAID (או replication) כגיבוי. מחיקות ו-corruption משתכפלים מיידית." },
    { en: "Disabling fsync (or using a disk with a volatile write cache without power-loss protection) for a benchmark win, then losing committed transactions on a crash.", he: "לכבות fsync (או להשתמש בדיסק עם write cache נדיף בלי הגנה מנפילת חשמל) בשביל ניצחון ב-benchmark, ואז לאבד טרנזקציות שעשו commit בקריסה." }
  ],
  interview: [
    {
      q: { en: "You have 8 disks and a write-heavy database. RAID 5 or RAID 10?", he: "יש לך 8 דיסקים ודאטאבייס עם הרבה כתיבות. RAID 5 או RAID 10?" },
      a: { en: "RAID 10. Write penalty 2 vs 4, so roughly double the random-write IOPS; rebuilds copy one mirror instead of reading all disks, so the risk window is shorter and lighter. You pay with 50% capacity (vs 87.5%). RAID 5/6 fits read-heavy, capacity-driven storage like archives.", he: "RAID 10. write penalty של 2 מול 4, אז בערך פי 2 random-write IOPS; ה-rebuild מעתיק mirror אחד במקום לקרוא את כל הדיסקים, אז חלון הסיכון קצר וקל יותר. המחיר: 50% נפח (מול 87.5%). RAID 5/6 מתאים לאחסון שרובו קריאה ומונע ע\"י נפח, כמו ארכיון." }
    },
    {
      q: { en: "write() returned success. Is the data on disk?", he: "write() החזיר הצלחה. הדאטה על הדיסק?" },
      a: { en: "No — it's in the page cache as dirty pages. It reaches stable storage on writeback (~30s or memory pressure) or when the app calls fsync/fdatasync, or uses O_SYNC/O_DIRECT (O_DIRECT still needs fsync for metadata and the device cache). Databases fsync the WAL at commit for exactly this reason.", he: "לא — הוא ב-page cache כ-dirty pages. הוא מגיע לאחסון יציב ב-writeback (~30 שניות או לחץ זיכרון) או כשהאפליקציה קוראת ל-fsync/fdatasync, או משתמשת ב-O_SYNC/O_DIRECT (גם O_DIRECT צריך fsync בשביל ה-metadata וה-cache של ההתקן). בדיוק בגלל זה דאטאבייסים עושים fsync ל-WAL ב-commit." }
    },
    {
      q: { en: "Walk me through growing a full root disk on a running cloud VM.", he: "תסביר איך מגדילים דיסק root מלא על VM שרץ בענן." },
      a: { en: "Snapshot first. Resize the volume via API (modify-volume / az disk update / gcloud disks resize). On the VM: lsblk to confirm the new size, growpart /dev/nvme0n1 1 to extend the partition, then resize2fs /dev/nvme0n1p1 for ext4 or xfs_growfs / for XFS. Verify with df -h. No reboot or unmount needed on modern kernels.", he: "קודם snapshot. מגדילים את ה-volume דרך ה-API (modify-volume / az disk update / gcloud disks resize). על ה-VM: lsblk לוודא את הגודל החדש, growpart /dev/nvme0n1 1 להגדלת המחיצה, ואז resize2fs /dev/nvme0n1p1 ל-ext4 או xfs_growfs / ל-XFS. מוודאים עם df -h. בלי reboot ובלי unmount ב-kernels מודרניים." }
    }
  ],
  quiz: [
    {
      q: { en: "6 × 4 TB disks in RAID 6. Usable capacity and failure tolerance?", he: "6 דיסקים × 4TB ב-RAID 6. נפח שמיש ועמידות לכשלים?" },
      options: [
        { en: "20 TB, survives 1 disk", he: "20TB, שורד דיסק 1" },
        { en: "16 TB, survives any 2 disks", he: "16TB, שורד כל 2 דיסקים" },
        { en: "12 TB, survives 1 disk per pair", he: "12TB, שורד דיסק 1 בכל זוג" },
        { en: "24 TB, survives 2 disks", he: "24TB, שורד 2 דיסקים" }
      ],
      answer: 1,
      explain: { en: "RAID 6 spends two disks' worth on parity: (6-2) × 4 = 16 TB, and any two disks can fail.", he: "RAID 6 מקדיש נפח של שני דיסקים ל-parity: (6-2) × 4 = 16TB, וכל שני דיסקים יכולים ליפול." }
    },
    {
      q: { en: "You ran modify-volume to 200G, but df -h / still shows 50G. What's missing?", he: "הרצת modify-volume ל-200G, אבל df -h / עדיין מראה 50G. מה חסר?" },
      options: [
        { en: "A reboot", he: "reboot" },
        { en: "growpart on the partition, then resize2fs / xfs_growfs on the filesystem", he: "growpart למחיצה, ואז resize2fs / xfs_growfs ל-filesystem" },
        { en: "mkfs on the new space", he: "mkfs על המקום החדש" },
        { en: "Detaching and re-attaching the volume", he: "לנתק ולחבר מחדש את ה-volume" }
      ],
      answer: 1,
      explain: { en: "The volume grew, but the partition and filesystem on it didn't. growpart then the FS-specific grow command — online, no reboot. mkfs would wipe data.", he: "ה-volume גדל, אבל המחיצה וה-filesystem שעליו לא. growpart ואז פקודת ההגדלה של ה-FS — אונליין, בלי reboot. mkfs היה מוחק את הדאטה." }
    },
    {
      q: { en: "Why does MySQL InnoDB commonly use innodb_flush_method=O_DIRECT?", he: "למה MySQL InnoDB משתמש בדרך כלל ב-innodb_flush_method=O_DIRECT?" },
      options: [
        { en: "It makes fsync unnecessary", he: "זה מייתר את ה-fsync" },
        { en: "To avoid double-caching pages in both its buffer pool and the OS page cache", he: "כדי לא לשמור דפים פעמיים — גם ב-buffer pool שלו וגם ב-page cache של מערכת ההפעלה" },
        { en: "Because ext4 doesn't support buffered IO", he: "כי ext4 לא תומך ב-buffered IO" },
        { en: "To enable RAID striping", he: "כדי לאפשר striping של RAID" }
      ],
      answer: 1,
      explain: { en: "InnoDB has its own buffer pool; caching the same pages again in the page cache wastes RAM. O_DIRECT bypasses the page cache. Durability still relies on fsync.", he: "ל-InnoDB יש buffer pool משלו; לשמור את אותם דפים שוב ב-page cache מבזבז RAM. O_DIRECT עוקף את ה-page cache. השרידות עדיין נשענת על fsync." }
    },
    {
      q: { en: "Which storage is lost when an EC2 instance is stopped?", he: "איזה אחסון הולך לאיבוד כשעושים stop ל-EC2 instance?" },
      options: [
        { en: "gp3 EBS root volume", he: "EBS gp3 של ה-root" },
        { en: "io2 EBS data volume", he: "EBS io2 של דאטה" },
        { en: "Instance store (local NVMe)", he: "Instance store (NVMe מקומי)" },
        { en: "EBS snapshots", he: "EBS snapshots" }
      ],
      answer: 2,
      explain: { en: "Instance store is physically attached to the host; stop/terminate moves you off that host and the data is wiped. It survives a reboot only.", he: "Instance store מחובר פיזית ל-host; stop/terminate מעביר אותך מה-host והדאטה נמחק. הוא שורד רק reboot." }
    }
  ],
  playground: "terminal",
  related: ["storage-io", "linux-disks-storage", "linux-boot-rescue", "vms"]
});

/* ============================== KERNEL & LIMITS TUNING ============================== */
INFRA.lessons.push({
  id: "linux-kernel-tuning",
  track: "linux",
  order: 20,
  icon: "🎛️",
  level: 3,
  minutes: 17,
  title: { en: "Kernel & limits tuning: sysctl, ulimits, THP, NUMA", he: "כיוונון kernel ו-limits: sysctl, ulimits, THP, NUMA" },
  tldr: {
    en: "Kernel defaults are tuned for a generic laptop-to-server world; a handful of sysctls and limits matter for busy servers — change them only when a metric proves you hit them, and persist them in /etc/sysctl.d.",
    he: "ברירות המחדל של ה-kernel מכוונות לעולם גנרי מלפטופ עד שרת; קומץ sysctls ו-limits באמת משנים בשרתים עמוסים — תשנה אותם רק כשמטריקה מוכיחה שנתקעת בהם, ותקבע אותם ב-/etc/sysctl.d."
  },
  intro: {
    en: `<p>Someone finds a file called <code>99-tuning.conf</code> on a server. It has forty lines, no comments, and it came from a blog post from 2012. Nobody knows which lines matter. Nobody dares to delete it either, because "it was put there after the big outage".</p>
<p>The kernel defaults are good for most machines. Still, a busy proxy or a database does hit some of them, and then you see strange errors: "Too many open files" with plenty of free memory, or "Cannot assign requested address" on a healthy network.</p>
<p>In this lesson we'll see which few settings really matter and what it looks like when you hit them. By the end you'll be able to write a tuning file in which every line has a reason.</p>`,
    he: `<p>מישהו מוצא על שרת קובץ בשם <code>99-tuning.conf</code>. יש בו ארבעים שורות, אין בו הערות, והוא הועתק מפוסט בבלוג מ-2012. אף אחד לא יודע אילו שורות חשובות, ואף אחד גם לא מעז למחוק אותו, כי "שמו את זה שם אחרי התקלה הגדולה".</p>
<p>ברירות המחדל של ה-kernel טובות לרוב המכונות. ובכל זאת, proxy עמוס או database באמת נתקעים בחלק מהן, ואז רואים שגיאות מוזרות: "Too many open files" כשיש המון זיכרון פנוי, או "Cannot assign requested address" על רשת בריאה.</p>
<p>בשיעור הזה נעבור על קבוצת ההגדרות הקטנה שבאמת משנה, ונראה איך כל אחת נראית כשנתקעים בה. בסוף תדע לכתוב קובץ tuning שבו לכל שורה יש סיבה.</p>`
  },
  analogy: {
    en: "The kernel is a restaurant with house rules set by the franchise: 1,024 tables per waiter, a waiting line of 4,096 people at the door, a policy to move unused food to the freezer (swap) fairly early. For a wedding hall you change some rules — but only after you've seen people turned away at the door, not because a blog post said '65535 is faster'.",
    he: "ה-kernel הוא מסעדה עם כללי בית שהזכיין קבע: 1,024 שולחנות למלצר, תור של 4,096 איש בכניסה, מדיניות להעביר אוכל שלא משתמשים בו למקפיא (swap) די מוקדם. לאולם אירועים משנים חלק מהכללים — אבל רק אחרי שראית אנשים שנדחו בכניסה, לא כי פוסט בבלוג אמר ש-'65535 יותר מהיר'."
  },
  sections: [
    {
      h: { en: "Measure first: reading and setting a sysctl", he: "קודם מודדים: איך קוראים וקובעים sysctl" },
      body: {
        en: `<p>A sysctl is a kernel parameter, and each one is simply a file under <code>/proc/sys</code>: <code>net.core.somaxconn</code> is <code>/proc/sys/net/core/somaxconn</code>. You can change it at runtime with <code>sysctl -w</code>, but that change is lost on reboot. To keep it, write it in a file under <code>/etc/sysctl.d/*.conf</code>.</p>
<p>Here is the full cycle: read, change, persist, reload. Look at the comment inside the file.</p>
<pre>$ sysctl net.core.somaxconn vm.swappiness
net.core.somaxconn = 4096
vm.swappiness = 60
$ sudo sysctl -w net.core.somaxconn=8192          # runtime only
$ cat /etc/sysctl.d/99-api.conf                    # persistent
# Why: ListenOverflows climbing during traffic spikes (INC-4471)
net.core.somaxconn = 8192
net.ipv4.ip_local_port_range = 10240 65535
$ sudo sysctl --system                             # reload all sysctl.d files
$ sudo sysctl -a 2&gt;/dev/null | wc -l
1187</pre>
<p>There are 1187 parameters on this machine, and we changed two. The comment says which symptom led to the change, and in which incident.</p>
<p><strong>The rule:</strong> every line should point to its evidence. Blocks of "ultimate Linux tuning" copied from 2012 (<code>tcp_tw_recycle</code>, giant TCP buffers, <code>swappiness=0</code>) cause more outages than they prevent. So start from a signal: <code>nstat</code>, <code>ss -s</code>, <code>/proc/PID/limits</code>, <code>vmstat 1</code> or dmesg. Then tune, and then check that the metric really moved.</p>
<p>Most people meet these limits first in the network, so let's start there.</p>`,
        he: `<p>sysctl הוא פרמטר של ה-kernel, וכל אחד הוא פשוט קובץ תחת <code>/proc/sys</code>: הפרמטר <code>net.core.somaxconn</code> הוא הקובץ <code>/proc/sys/net/core/somaxconn</code>. אפשר לשנות אותו בזמן ריצה עם <code>sysctl -w</code>, אבל השינוי נעלם ב-reboot. כדי שיישאר, כותבים אותו בקובץ תחת <code>/etc/sysctl.d/*.conf</code>.</p>
<p>הנה כל המחזור: קוראים, משנים, מקבעים, טוענים מחדש. הסתכל על ההערה שבתוך הקובץ.</p>
<pre>$ sysctl net.core.somaxconn vm.swappiness
net.core.somaxconn = 4096
vm.swappiness = 60
$ sudo sysctl -w net.core.somaxconn=8192          # runtime only
$ cat /etc/sysctl.d/99-api.conf                    # persistent
# Why: ListenOverflows climbing during traffic spikes (INC-4471)
net.core.somaxconn = 8192
net.ipv4.ip_local_port_range = 10240 65535
$ sudo sysctl --system                             # reload all sysctl.d files
$ sudo sysctl -a 2&gt;/dev/null | wc -l
1187</pre>
<p>יש 1187 פרמטרים על המכונה הזו, ושינינו שניים. ההערה אומרת איזה סימפטום הביא לשינוי ובאיזו תקלה.</p>
<p><strong>הכלל:</strong> כל שורה צריכה להצביע על הראיה שלה. בלוקים של "ultimate Linux tuning" שהועתקו מ-2012 (<code>tcp_tw_recycle</code>, באפרים ענקיים ל-TCP, <code>swappiness=0</code>) גורמים ליותר תקלות משהם מונעים. לכן מתחילים מסיגנל: <code>nstat</code>, <code>ss -s</code>, <code>/proc/PID/limits</code>, <code>vmstat 1</code> או dmesg. אחר כך מכווננים, ואז בודקים שהמטריקה באמת זזה.</p>
<p>ברשת רוב האנשים פוגשים את המגבלות האלה לראשונה, אז נתחיל שם.</p>`
      }
    },
    {
      h: { en: "The full waiting line and the missing ports: network sysctls", he: "התור המלא והפורטים שנגמרו: ה-sysctls של הרשת" },
      body: {
        en: `<p><strong><code>net.core.somaxconn</code></strong> caps the accept queue: connections that are fully established, but that the app hasn't <code>accept()</code>ed yet. The default is 4096 since kernel 5.4. Before that it was 128, and old distros still bite. The queue you really get is <code>min(app's listen backlog, somaxconn)</code>, so raising the sysctl isn't enough: nginx also needs <code>listen 443 backlog=8192</code>. The evidence is <code>nstat -az TcpExtListenOverflows</code> going up, or a Recv-Q close to Send-Q in <code>ss -lnt</code>.</p>
<p><strong><code>net.ipv4.ip_local_port_range</code></strong> sets the ephemeral ports, which are used for <em>outgoing</em> connections. The default, <code>32768 60999</code>, gives about 28k ports for each (src IP, dst IP, dst port). Think of a proxy that opens short connections to one upstream. Each closed connection stays 60s in TIME_WAIT, so the proxy tops out near 28,000/60 ≈ 470 new connections per second, and then fails with <code>EADDRNOTAVAIL: Cannot assign requested address</code>.</p>
<p>You can widen the range to <code>10240 65535</code>, as long as you reserve the ports that your services listen on (<code>net.ipv4.ip_local_reserved_ports</code>). But the real fix is usually keep-alive or connection pooling, so that you don't need so many ports.</p>
<p><strong><code>net.ipv4.tcp_tw_reuse</code></strong> set to <code>1</code> lets new <em>outgoing</em> connections reuse sockets in TIME_WAIT. It's safe and needs TCP timestamps. Newer kernels default to <code>2</code>, which means loopback only. Don't confuse it with <code>tcp_tw_recycle</code>, which broke clients behind NAT and was <strong>removed in 4.12</strong>. If you find that one in a file, delete it.</p>
<p>The first two problems on a real machine:</p>
<pre>$ nstat -az TcpExtListenOverflows TcpExtListenDrops
TcpExtListenOverflows           18342              0.0
$ ss -lnt 'sport = :8080'
State   Recv-Q  Send-Q   Local Address:Port
LISTEN  4097    4096     0.0.0.0:8080         # queue full: app not accepting fast enough
$ ss -tan state time-wait | wc -l
27911                                          # near the 28k ephemeral range</pre>
<p>18342 connections found the queue full. <code>ss</code> shows it live: for a listening socket, Recv-Q is how many wait now (4097) and Send-Q is the maximum (4096). The last command is a different problem: 27911 sockets in TIME_WAIT, just under the 28k ports of the default range.</p>
<blockquote>💡 Real world: a full accept queue is usually a <em>symptom</em>. The accept loop of the app is starved, by a blocked event loop or by too few workers. Raising somaxconn buys tolerance for bursts, not throughput.</blockquote>
<p>Every one of these connections also costs something else inside the process: a file descriptor.</p>`,
        he: `<p><strong><code>net.core.somaxconn</code></strong> הוא התקרה של ה-accept queue: חיבורים שכבר הושלמו, אבל שהאפליקציה עוד לא עשתה להם <code>accept()</code>. ברירת המחדל היא 4096 מאז kernel 5.4. לפני זה היא הייתה 128, והפצות ישנות עדיין נושכות. התור שתקבל בפועל הוא <code>min(backlog, somaxconn)</code>, כש-<code>backlog</code> הוא הערך שהאפליקציה ביקשה. לכן לא מספיק להעלות את ה-sysctl: גם nginx צריך <code>listen 443 backlog=8192</code>. הראיה היא <code>nstat -az TcpExtListenOverflows</code> שעולה, או Recv-Q שקרוב ל-Send-Q בפלט של <code>ss -lnt</code>.</p>
<p><strong><code>net.ipv4.ip_local_port_range</code></strong> קובע את הפורטים האפמרליים, שמשמשים לחיבורים <em>יוצאים</em>. ברירת המחדל, <code>32768 60999</code>, נותנת בערך 28 אלף פורטים לכל (src IP, dst IP, dst port). דמיין proxy שפותח חיבורים קצרים ל-upstream אחד. כל חיבור שנסגר נשאר 60 שניות ב-TIME_WAIT, ולכן ה-proxy נתקע בסביבות 28,000/60 ≈ 470 חיבורים חדשים בשנייה, ואז נכשל עם <code>EADDRNOTAVAIL: Cannot assign requested address</code>.</p>
<p>אפשר להרחיב את הטווח ל-<code>10240 65535</code>, כל עוד שומרים בצד את הפורטים שהשירותים שלך מאזינים עליהם (<code>net.ipv4.ip_local_reserved_ports</code>). אבל התיקון האמיתי הוא בדרך כלל keep-alive או connection pooling, כדי שלא תצטרך כל כך הרבה פורטים.</p>
<p><strong><code>net.ipv4.tcp_tw_reuse</code></strong> עם הערך <code>1</code> מאפשר לחיבורים <em>יוצאים</em> חדשים למחזר sockets ב-TIME_WAIT. זה בטוח, ודורש TCP timestamps. ב-kernels חדשים ברירת המחדל היא <code>2</code>, כלומר רק loopback. אל תתבלבל עם <code>tcp_tw_recycle</code>, ששבר לקוחות מאחורי NAT ו<strong>הוסר ב-4.12</strong>. אם אתה מוצא אותו בקובץ, מחק אותו.</p>
<p>ככה נראות שתי הבעיות הראשונות על מכונה אמיתית:</p>
<pre>$ nstat -az TcpExtListenOverflows TcpExtListenDrops
TcpExtListenOverflows           18342              0.0
$ ss -lnt 'sport = :8080'
State   Recv-Q  Send-Q   Local Address:Port
LISTEN  4097    4096     0.0.0.0:8080         # queue full: app not accepting fast enough
$ ss -tan state time-wait | wc -l
27911                                          # near the 28k ephemeral range</pre>
<p>18342 חיבורים מצאו את התור מלא. <code>ss</code> מראה את זה בזמן אמת: ב-socket שמאזין, Recv-Q הוא כמה מחכים עכשיו (4097) ו-Send-Q הוא המקסימום (4096). הפקודה האחרונה מראה בעיה אחרת: 27911 sockets ב-TIME_WAIT, ממש מתחת ל-28 אלף הפורטים של טווח ברירת המחדל.</p>
<blockquote>💡 מהשטח: accept queue מלא הוא בדרך כלל <em>סימפטום</em>. לולאת ה-accept של האפליקציה מורעבת, בגלל event loop חסום או מעט מדי workers. הגדלת somaxconn קונה עמידות ל-bursts, לא throughput.</blockquote>
<p>כל אחד מהחיבורים האלה עולה עוד משהו בתוך התהליך: file descriptor.</p>`
      }
    },
    {
      h: { en: "\"Too many open files\": the limit your shell doesn't show", he: "\"Too many open files\": ה-limit שה-shell שלך לא מראה" },
      body: {
        en: `<p>In Linux every open file and every socket is a file descriptor (fd), and there are two ceilings on them. <code>fs.file-max</code> is for the whole system. It's already huge on modern distros, and you can check the usage in <code>/proc/sys/fs/file-nr</code>.</p>
<p>The one that really bites is <strong>per process, <code>RLIMIT_NOFILE</code></strong>, with a default soft limit of 1024. When a process reaches it, you get <code>EMFILE: Too many open files</code>. New connections fail while CPU and memory look fine.</p>
<p>Follow the comments in the middle of this sample, because there's a trap:</p>
<pre>$ cat /proc/$(pgrep -f 'java.*api' | head -1)/limits | grep 'open files'
Max open files            1024                 524288               files
$ ls /proc/4121/fd | wc -l
1021
# The trap: /etc/security/limits.conf applies to PAM login sessions ONLY.
# A systemd service ignores it. Set it in the unit:
$ sudo systemctl edit api.service
[Service]
LimitNOFILE=65536
$ sudo systemctl daemon-reload &amp;&amp; sudo systemctl restart api
$ systemctl show api -p LimitNOFILE
LimitNOFILE=65536</pre>
<p>The process is allowed 1024 files and has 1021 open. The natural reaction is to edit <code>/etc/security/limits.conf</code>, but that file applies only to login sessions that go through PAM. A systemd service never reads it. That's why the limit is set in the unit, with <code>LimitNOFILE</code>.</p>
<p>Containers inherit the limit from the runtime: from <code>LimitNOFILE</code> in the unit of containerd or dockerd, or from <code>docker run --ulimit nofile=65536:65536</code>. To choose a number, take the maximum number of connections you expect × 2, because each proxied request holds one fd for the client and one for the upstream, and add the files.</p>
<blockquote>⚠️ Production tip: verify on the <em>running process</em>, through <code>/proc/PID/limits</code>. Running <code>ulimit -n</code> in your SSH shell shows the limit of your shell, and that says nothing about the service.</blockquote>
<p>Next come the memory settings, where the right value depends on what runs on the machine.</p>`,
        he: `<p>בלינוקס כל קובץ פתוח וכל socket הם file descriptor (או fd), ויש עליהם שתי תקרות. <code>fs.file-max</code> הוא לכל המערכת. בהפצות מודרניות הוא כבר ענק, ואת השימוש אפשר לבדוק ב-<code>/proc/sys/fs/file-nr</code>.</p>
<p>זה שבאמת נושך הוא <strong>ה-limit לכל תהליך, <code>RLIMIT_NOFILE</code></strong>, עם soft limit של 1024 כברירת מחדל. כשתהליך מגיע אליו מקבלים <code>EMFILE: Too many open files</code>. חיבורים חדשים נכשלים, בזמן שה-CPU והזיכרון נראים מצוין.</p>
<p>עכשיו למלכודת. עקוב אחרי ההערות באמצע הדוגמה:</p>
<pre>$ cat /proc/$(pgrep -f 'java.*api' | head -1)/limits | grep 'open files'
Max open files            1024                 524288               files
$ ls /proc/4121/fd | wc -l
1021
# The trap: /etc/security/limits.conf applies to PAM login sessions ONLY.
# A systemd service ignores it. Set it in the unit:
$ sudo systemctl edit api.service
[Service]
LimitNOFILE=65536
$ sudo systemctl daemon-reload &amp;&amp; sudo systemctl restart api
$ systemctl show api -p LimitNOFILE
LimitNOFILE=65536</pre>
<p>לתהליך מותר לפתוח 1024 קבצים, ופתוחים אצלו 1021. התגובה הטבעית היא לערוך את <code>/etc/security/limits.conf</code>, אבל הקובץ הזה חל רק על login sessions שעוברים דרך PAM. שירות של systemd לא קורא אותו אף פעם. לכן קובעים את ה-limit ביוניט, עם <code>LimitNOFILE</code>.</p>
<p>קונטיינרים יורשים את ה-limit מה-runtime: מ-<code>LimitNOFILE</code> ביוניט של containerd או dockerd, או מ-<code>docker run --ulimit nofile=65536:65536</code>. כדי לבחור מספר, קח את מקסימום החיבורים שאתה מצפה לו × 2, כי כל בקשה שעוברת דרך proxy מחזיקה fd אחד ללקוח ואחד ל-upstream, והוסף את הקבצים.</p>
<blockquote>⚠️ טיפ לפרודקשן: ודא על <em>התהליך שרץ</em>, דרך <code>/proc/PID/limits</code>. להריץ <code>ulimit -n</code> ב-shell של ה-SSH שלך מראה את ה-limit של ה-shell, וזה לא אומר כלום על השירות.</blockquote>
<p>אחרי זה באות הגדרות הזיכרון, ובהן הערך הנכון תלוי במה שרץ על המכונה.</p>`
      }
    },
    {
      h: { en: "What Redis, Elasticsearch and Postgres ask of your memory", he: "מה Redis, Elasticsearch ו-Postgres מבקשים מהזיכרון" },
      body: {
        en: `<p>You'll usually meet these four settings because an application asks for them.</p>
<p><strong><code>vm.swappiness</code></strong> (default 60) sets how eagerly the kernel swaps process memory instead of dropping page cache. Database hosts often use <code>1</code>–<code>10</code>, which keeps the heap in RAM and sacrifices the cache first. <code>0</code> doesn't mean "never", and it can trigger the OOM killer earlier. Kubernetes nodes traditionally run with swap off; swap support in the kubelet is newer and opt-in.</p>
<p><strong><code>vm.overcommit_memory</code></strong> decides whether the kernel may promise more memory than it has: <code>0</code> is a heuristic (the default), <code>1</code> always allows, and <code>2</code> is strict (commit limit = swap + RAM × <code>overcommit_ratio</code>%). Redis asks for <code>1</code>, because <code>BGSAVE</code> forks the whole process. If it holds 20 GB, the heuristic may refuse the fork, although copy-on-write means that far less memory will really be touched. Be careful with mode <code>2</code>: it breaks many JVM and Go apps that reserve big virtual ranges.</p>
<p><strong><code>vm.max_map_count</code></strong> (default 65530) is the maximum number of memory-mapped areas per process. Elasticsearch and OpenSearch mmap every Lucene segment, and in production mode they refuse to start below <strong>262144</strong>: <code>max virtual memory areas vm.max_map_count [65530] is too low</code>.</p>
<p><strong>Transparent Huge Pages (THP)</strong> let the kernel promote memory automatically to 2 MiB pages, which saves TLB misses. That's great for big sequential workloads and bad for ones that fork a lot or access memory sparsely. After a fork, a write of 1 byte copies 2 MiB, so Redis suffers latency spikes and memory bloat. It warns about this at startup and recommends <code>never</code>.</p>
<p>The recommendations change, too. MongoDB said "disable THP" for years, but <strong>MongoDB 8.0 reversed it</strong> and recommends enabling THP. Read the docs for your version.</p>
<p>The first command below shows the current THP mode, in square brackets. The last file collects the other three:</p>
<pre>$ cat /sys/kernel/mm/transparent_hugepage/enabled
[always] madvise never
$ echo madvise | sudo tee /sys/kernel/mm/transparent_hugepage/enabled  # runtime
# persist: kernel cmdline transparent_hugepage=madvise, or a oneshot systemd unit
$ cat /etc/sysctl.d/90-data.conf
vm.swappiness = 10            # PG host: keep shared_buffers in RAM
vm.overcommit_memory = 1      # Redis BGSAVE fork
vm.max_map_count = 262144     # Elasticsearch bootstrap check</pre>
<p>Here THP was <code>always</code>, and we changed it to <code>madvise</code>: only programs that ask for huge pages get them. THP isn't a sysctl, so it needs a kernel parameter or a systemd unit to survive a reboot.</p>
<p>So far we treated memory as one big pool. On large servers, it isn't.</p>`,
        he: `<p>את ארבע ההגדרות האלה תפגוש בדרך כלל כי אפליקציה מבקשת אותן.</p>
<p><strong><code>vm.swappiness</code></strong> (ברירת מחדל 60) קובע כמה ה-kernel להוט לעשות swap לזיכרון של תהליכים במקום לזרוק page cache. בשרתי DB נהוג <code>1</code>–<code>10</code>, ששומר את ה-heap ב-RAM ומקריב קודם את ה-cache. הערך <code>0</code> לא אומר "אף פעם", והוא עלול להקדים את ה-OOM killer. nodes של Kubernetes רצים מסורתית עם swap כבוי; התמיכה ב-swap ב-kubelet חדשה יותר ודורשת opt-in.</p>
<p><strong><code>vm.overcommit_memory</code></strong> קובע אם ה-kernel רשאי להבטיח יותר זיכרון ממה שיש לו: <code>0</code> הוא היוריסטיקה (ברירת המחדל), <code>1</code> תמיד מאשר, ו-<code>2</code> קפדני (commit limit = swap + RAM × <code>overcommit_ratio</code>%). את <code>1</code> מבקש Redis, כי <code>BGSAVE</code> עושה fork לכל התהליך. אם הוא מחזיק 20GB, ההיוריסטיקה עלולה לסרב ל-fork, למרות שבזכות copy-on-write ייגעו בפועל בהרבה פחות זיכרון. היזהר ממצב <code>2</code>: הוא שובר הרבה אפליקציות JVM ו-Go ששומרות טווחים וירטואליים גדולים.</p>
<p><strong><code>vm.max_map_count</code></strong> (ברירת מחדל 65530) הוא המספר המקסימלי של אזורי memory-map לתהליך. Elasticsearch ו-OpenSearch עושים mmap לכל segment של Lucene, ובמצב production הם מסרבים לעלות מתחת ל-<strong>262144</strong>: <code>max virtual memory areas vm.max_map_count [65530] is too low</code>.</p>
<p><strong>Transparent Huge Pages (THP)</strong> נותן ל-kernel לקדם זיכרון אוטומטית לדפים של 2 MiB, וזה חוסך TLB misses. זה מצוין לעומסים גדולים וסדרתיים, ורע לעומסים שעושים הרבה fork או ניגשים לזיכרון בדלילות. אחרי fork, כתיבה של בייט 1 מעתיקה 2 MiB, ולכן Redis סובל מקפיצות latency ומניפוח זיכרון. הוא מזהיר מזה כבר בעלייה וממליץ <code>never</code>.</p>
<p>גם ההמלצות משתנות. ב-MongoDB אמרו "תכבו THP" במשך שנים, אבל <strong>MongoDB 8.0 הפכה את ההמלצה</strong> וממליצה להפעיל. קרא את התיעוד של הגרסה שלך.</p>
<p>הפקודה הראשונה כאן מראה את מצב ה-THP הנוכחי, בסוגריים מרובעים. הקובץ בסוף אוסף את שלוש ההגדרות האחרות:</p>
<pre>$ cat /sys/kernel/mm/transparent_hugepage/enabled
[always] madvise never
$ echo madvise | sudo tee /sys/kernel/mm/transparent_hugepage/enabled  # runtime
# persist: kernel cmdline transparent_hugepage=madvise, or a oneshot systemd unit
$ cat /etc/sysctl.d/90-data.conf
vm.swappiness = 10            # PG host: keep shared_buffers in RAM
vm.overcommit_memory = 1      # Redis BGSAVE fork
vm.max_map_count = 262144     # Elasticsearch bootstrap check</pre>
<p>כאן ה-THP היה <code>always</code>, ושינינו אותו ל-<code>madvise</code>: רק תוכנות שמבקשות huge pages מקבלות אותם. THP הוא לא sysctl, ולכן כדי שישרוד reboot צריך פרמטר kernel או יוניט של systemd.</p>
<p>עד עכשיו התייחסנו לזיכרון כאל מאגר אחד גדול. בשרתים גדולים הוא לא כזה.</p>`
      }
    },
    {
      h: { en: "Memory that is far away: NUMA and the CPU governor", he: "הזיכרון שנמצא רחוק: NUMA ו-CPU governor" },
      body: {
        en: `<p>A server with 2 sockets (or a big cloud instance, such as 96+ vCPU) has its memory split. Each part is attached to one CPU socket, and together they form a <strong>NUMA node</strong>. Reaching local memory takes ~80–100 ns. Reaching the memory of the other socket goes through the interconnect and is ~1.5–2× slower.</p>
<p>The problem is quiet: a database whose threads run on node 0 while its memory sits on node 1 loses 20–30% for no visible reason. To see the layout of your machine, and to pin a process to one node:</p>
<pre>$ numactl --hardware
available: 2 nodes (0-1)
node 0 cpus: 0-23 48-71     node 0 size: 192000 MB
node 1 cpus: 24-47 72-95    node 1 size: 192000 MB
node distances:   0   1
  0:  10  21
  1:  21  10
$ numastat -p mysqld          # memory per node for a process
$ numactl --cpunodebind=0 --membind=0 ./redis-server    # pin to one node
$ sysctl vm.zone_reclaim_mode   # keep 0 for most DB/cache workloads</pre>
<p>The table at the bottom of the <code>numactl</code> output is the point: distance 10 to your own node, 21 to the other one. If <code>numastat</code> shows that most of the memory of a process is on the far side, pin it.</p>
<p><strong>The CPU governor.</strong> On bare metal, <code>powersave</code> or <code>ondemand</code> lowers the frequency when the machine is idle, and that adds latency when a burst arrives. Hosts that are sensitive to latency use <code>performance</code>:</p>
<pre>$ cpupower frequency-info | grep governor
$ sudo cpupower frequency-set -g performance</pre>
<p>On most cloud VMs the hypervisor owns the P-states, and <code>cpupower</code> finds nothing to change. That's normal. In Kubernetes you don't pin by hand either: the <strong>CPU Manager (static)</strong> and the <strong>Topology Manager</strong> of the kubelet align NUMA for Guaranteed Pods that ask for integer CPUs.</p>
<p>That brings us to the last question: who is allowed to change all this inside a cluster?</p>`,
        he: `<p>בשרת עם 2 sockets (או ב-instance גדול בענן, כמו 96+ vCPU) הזיכרון מחולק. כל חלק מחובר ל-socket אחד, ויחד הם <strong>NUMA node</strong>. גישה לזיכרון המקומי לוקחת ~80–100ns. גישה לזיכרון של ה-socket השני עוברת דרך ה-interconnect, והיא איטית פי ~1.5–2.</p>
<p>הבעיה שקטה: database שה-threads שלו רצים על node 0 בזמן שהזיכרון שלו יושב על node 1 מפסיד 20–30% בלי שום סיבה נראית לעין. כדי לראות את המבנה של המכונה, ולקבע תהליך ל-node אחד:</p>
<pre>$ numactl --hardware
available: 2 nodes (0-1)
node 0 cpus: 0-23 48-71     node 0 size: 192000 MB
node 1 cpus: 24-47 72-95    node 1 size: 192000 MB
node distances:   0   1
  0:  10  21
  1:  21  10
$ numastat -p mysqld          # memory per node for a process
$ numactl --cpunodebind=0 --membind=0 ./redis-server    # pin to one node
$ sysctl vm.zone_reclaim_mode   # keep 0 for most DB/cache workloads</pre>
<p>העיקר הוא הטבלה בתחתית הפלט של <code>numactl</code>: מרחק 10 ל-node שלך, ו-21 לשני. אם <code>numastat</code> מראה שרוב הזיכרון של תהליך נמצא בצד הרחוק, קבע אותו ל-node.</p>
<p><strong>ה-CPU governor.</strong> ב-bare metal, המצבים <code>powersave</code> ו-<code>ondemand</code> מורידים את התדר כשהמכונה idle, וזה מוסיף latency כשמגיע burst. בשרתים רגישים ל-latency משתמשים ב-<code>performance</code>:</p>
<pre>$ cpupower frequency-info | grep governor
$ sudo cpupower frequency-set -g performance</pre>
<p>ברוב ה-VMs בענן ה-hypervisor שולט ב-P-states, ו-<code>cpupower</code> לא מוצא מה לשנות. זה תקין. גם ב-Kubernetes לא מקבעים ביד: ה-<strong>CPU Manager (static)</strong> וה-<strong>Topology Manager</strong> של ה-kubelet מיישרים את ה-NUMA ל-Pods מסוג Guaranteed שמבקשים CPUs שלמים.</p>
<p>זה מביא אותנו לשאלה האחרונה: מי בכלל רשאי לשנות את כל זה בתוך cluster?</p>`
      }
    },
    {
      h: { en: "One Pod, or the whole node? Sysctls in Kubernetes", he: "Pod אחד או כל ה-node? sysctls ב-Kubernetes" },
      body: {
        en: `<p>Sysctls in Kubernetes come in two kinds. Some are <strong>namespaced</strong>: each network namespace has its own value, so each Pod does. That's most of <code>net.*</code>. Others are <strong>node-wide</strong>, such as all of <code>vm.*</code> and <code>fs.file-max</code>, and one value serves everyone on the node.</p>
<p>The namespaced ones are split again. The <em>safe</em> ones are allowed by default: <code>net.ipv4.ip_local_port_range</code>, <code>net.ipv4.tcp_syncookies</code>, <code>net.ipv4.ping_group_range</code>, <code>net.ipv4.ip_unprivileged_port_start</code>, <code>kernel.shm_rmid_forced</code>, and in newer versions <code>tcp_keepalive_*</code> and <code>ip_local_reserved_ports</code>. Everything else, for example <code>net.core.somaxconn</code>, is <em>unsafe</em>, and the kubelet has to allow it with <code>--allowed-unsafe-sysctls</code>.</p>
<p>This Pod asks for one of each:</p>
<pre>apiVersion: v1
kind: Pod
spec:
  securityContext:
    sysctls:
    - name: net.ipv4.ip_local_port_range      # safe: works everywhere
      value: "10240 65535"
    - name: net.core.somaxconn                # unsafe: Pod is rejected (SysctlForbidden)
      value: "8192"                           # unless kubelet allows it on that node</pre>
<p>The first sysctl works on every cluster. Because of the second, the Pod is rejected with <code>SysctlForbidden</code>, unless it lands on a node whose kubelet allows it.</p>
<p>Node-wide settings, such as <code>vm.max_map_count</code> for Elasticsearch, can't be set per Pod at all. The best option is to bake them into the node image or its bootstrap (Karpenter <code>userData</code>, an EKS launch template, GKE <code>linuxConfig.sysctls</code>, an AKS custom node config). A privileged DaemonSet comes next. The last option is a privileged init container, which is common in examples because it's short:</p>
<pre>initContainers:
- name: sysctl
  image: busybox:1.36
  securityContext: { privileged: true }
  command: ["sysctl", "-w", "vm.max_map_count=262144"]</pre>
<p>It works, but it changes the <em>whole node</em>, for everyone.</p>
<blockquote>⚠️ Production tip: Pod Security at the "restricted" or "baseline" level blocks privileged init containers. Prefer node-level config on a dedicated node pool (with taints) for the workloads that need it. And document it, because the next engineer won't guess why OpenSearch runs only on that pool.</blockquote>
<p>Now go back to the file with the forty lines. For each line you can ask two things: which metric shows that this machine hits the limit, and which application asked for it. A line with no answer is a candidate for removal, one at a time, while you watch the metric.</p>
<p>Remember the order: evidence, change, verify, persist with a comment. To collect the evidence quickly, continue to <a href="#/lesson/linux-performance-60s">Linux performance in 60 seconds</a>. To see how containers get their own CPU and memory limits, go to <a href="#/lesson/linux-cgroups-v2">cgroups v2</a>.</p>`,
        he: `<p>ב-Kubernetes יש שני סוגים של sysctls. חלק הם <strong>namespaced</strong>: לכל network namespace יש ערך משלו, ולכן גם לכל Pod. אלה רוב ה-<code>net.*</code>. אחרים הם <strong>ברמת ה-node</strong>, כמו כל ה-<code>vm.*</code> ו-<code>fs.file-max</code>, וערך אחד משרת את כולם על ה-node.</p>
<p>את ה-namespaced מחלקים שוב. ה-<em>safe</em> מותרים כברירת מחדל: <code>net.ipv4.ip_local_port_range</code>, <code>net.ipv4.tcp_syncookies</code>, <code>net.ipv4.ping_group_range</code>, <code>net.ipv4.ip_unprivileged_port_start</code>, <code>kernel.shm_rmid_forced</code>, ובגרסאות חדשות גם <code>tcp_keepalive_*</code> ו-<code>ip_local_reserved_ports</code>. כל השאר, למשל <code>net.core.somaxconn</code>, הם <em>unsafe</em>, וה-kubelet צריך לאשר אותם עם <code>--allowed-unsafe-sysctls</code>.</p>
<p>ה-Pod הזה מבקש אחד מכל סוג:</p>
<pre>apiVersion: v1
kind: Pod
spec:
  securityContext:
    sysctls:
    - name: net.ipv4.ip_local_port_range      # safe: works everywhere
      value: "10240 65535"
    - name: net.core.somaxconn                # unsafe: Pod is rejected (SysctlForbidden)
      value: "8192"                           # unless kubelet allows it on that node</pre>
<p>ה-sysctl הראשון עובד בכל cluster. בגלל השני ה-Pod נדחה עם <code>SysctlForbidden</code>, אלא אם הוא נוחת על node שה-kubelet שלו מאשר אותו.</p>
<p>הגדרות ברמת ה-node, כמו <code>vm.max_map_count</code> ל-Elasticsearch, אי אפשר לקבוע ל-Pod בודד בכלל. הדרך הטובה ביותר היא לאפות אותן ב-image של ה-node או ב-bootstrap שלו (<code>userData</code> של Karpenter, launch template ב-EKS, <code>linuxConfig.sysctls</code> ב-GKE, custom node config ב-AKS). אחריה בא DaemonSet עם privileged. האפשרות האחרונה היא init container עם privileged, שנפוץ בדוגמאות כי הוא קצר:</p>
<pre>initContainers:
- name: sysctl
  image: busybox:1.36
  securityContext: { privileged: true }
  command: ["sysctl", "-w", "vm.max_map_count=262144"]</pre>
<p>זה עובד, אבל זה משנה את <em>כל ה-node</em>, גם לכל שאר ה-Pods שעליו.</p>
<blockquote>⚠️ טיפ לפרודקשן: Pod Security ברמת "restricted" או "baseline" חוסם init containers עם privileged. עדיף config ברמת ה-node, על node pool ייעודי (עם taints) לעומסים שצריכים אותו. ותעד את זה, כי המהנדס הבא לא ינחש למה OpenSearch רץ רק על ה-pool הזה.</blockquote>
<p>עכשיו חזור לקובץ עם ארבעים השורות. על כל שורה אפשר לשאול שני דברים: איזו מטריקה מראה שהמכונה הזו נתקעת במגבלה, ואיזו אפליקציה ביקשה אותה. שורה בלי תשובה היא מועמדת למחיקה, אחת בכל פעם, עם עין על המטריקה.</p>
<p>זכור את הסדר: ראיה, שינוי, אימות, קיבוע עם הערה. כדי לאסוף ראיות מהר, המשך לשיעור על <a href="#/lesson/linux-performance-60s">ביצועי לינוקס ב-60 שניות</a>. כדי לראות איך קונטיינרים מקבלים מגבלות CPU וזיכרון משלהם, עבור ל-<a href="#/lesson/linux-cgroups-v2">cgroups v2</a>.</p>`
      }
    }
  ],
  diagram: "evidence (nstat, /proc/PID/limits, dmesg, app logs)\n        |\n        v\n  hypothesis: 'accept queue overflows'\n        |\n        v\n  sysctl -w net.core.somaxconn=8192   (runtime, test)\n        |\n        v\n  metric moved?  --no-->  revert, find real bottleneck\n        | yes\n        v\n  /etc/sysctl.d/99-app.conf  + comment + ticket   (or node bootstrap / Pod securityContext in K8s)",
  handsOn: [
    { cmd: "sysctl net.core.somaxconn net.ipv4.ip_local_port_range net.ipv4.tcp_tw_reuse vm.swappiness vm.overcommit_memory vm.max_map_count", what: { en: "Read the current values of the sysctls from this lesson.", he: "לקרוא את הערכים הנוכחיים של ה-sysctls מהשיעור." } },
    { cmd: "nstat -az TcpExtListenOverflows TcpExtListenDrops; ss -lnt", what: { en: "Check for accept-queue overflows and compare Recv-Q to Send-Q per listener.", he: "לבדוק overflows ב-accept queue ולהשוות Recv-Q ל-Send-Q לכל listener." } },
    { cmd: "for p in $(pgrep -f nginx); do grep 'open files' /proc/$p/limits; ls /proc/$p/fd | wc -l; done", what: { en: "Compare a service's real nofile limit with how many fds it has open right now.", he: "להשוות את ה-nofile limit האמיתי של שירות לכמות ה-fds שפתוחים אצלו עכשיו." } },
    { cmd: "cat /sys/kernel/mm/transparent_hugepage/enabled; grep AnonHugePages /proc/meminfo", what: { en: "See the THP mode and how much memory is currently backed by huge pages.", he: "לראות את מצב ה-THP וכמה זיכרון כרגע יושב על huge pages." } },
    { cmd: "numactl --hardware; lscpu | grep -i numa", what: { en: "Find out whether your machine has multiple NUMA nodes and which CPUs belong to each.", he: "לבדוק אם למכונה יש כמה NUMA nodes ואילו CPUs שייכים לכל אחד." } }
  ],
  mnemonic: {
    en: "Evidence, change, verify, persist (with a comment). 'Too many open files' = check /proc/PID/limits, not your shell.",
    he: "ראיה, שינוי, אימות, קיבוע (עם הערה). 'Too many open files' = תבדוק /proc/PID/limits, לא את ה-shell שלך."
  },
  pitfalls: [
    { en: "Setting nofile in /etc/security/limits.conf for a systemd service — it only applies to PAM login sessions. Use LimitNOFILE= in the unit.", he: "לקבוע nofile ב-/etc/security/limits.conf לשירות systemd — זה חל רק על sessions של PAM. תשתמש ב-LimitNOFILE= ביוניט." },
    { en: "Pasting a 2012 tuning blog with tcp_tw_recycle — it was removed in kernel 4.12 and broke NAT clients when it existed.", he: "להדביק בלוג tuning מ-2012 עם tcp_tw_recycle — הוא הוסר ב-kernel 4.12 ושבר לקוחות מאחורי NAT כשהוא עוד היה קיים." },
    { en: "Changing a sysctl with sysctl -w during an incident and never persisting it — the next reboot silently brings the outage back.", he: "לשנות sysctl עם sysctl -w באמצע תקלה ולא לקבע אותו אף פעם — ה-reboot הבא מחזיר את התקלה בשקט." },
    { en: "Using a privileged init container for vm.max_map_count in a shared cluster: it changes the node for every tenant and is blocked by Pod Security standards.", he: "להשתמש ב-init container עם privileged בשביל vm.max_map_count ב-cluster משותף: זה משנה את ה-node לכל ה-tenants ונחסם ע\"י Pod Security standards." }
  ],
  interview: [
    {
      q: { en: "A proxy logs 'Cannot assign requested address' under load. What's happening and how do you fix it?", he: "proxy כותב 'Cannot assign requested address' תחת עומס. מה קורה ואיך מתקנים?" },
      a: { en: "Ephemeral port exhaustion: each outgoing connection to the same upstream IP:port needs a unique local port, and closed ones sit in TIME_WAIT for 60s. ~28k ports / 60s ≈ 470 new conns/s. Fix properly with upstream keep-alive/pooling; mitigate with a wider ip_local_port_range, tcp_tw_reuse=1, or more upstream IPs.", he: "מיצוי פורטים אפמרליים: כל חיבור יוצא לאותו IP:port של upstream צריך פורט מקומי ייחודי, וחיבורים סגורים יושבים 60 שניות ב-TIME_WAIT. ~28 אלף פורטים / 60 שניות ≈ 470 חיבורים חדשים בשנייה. התיקון הנכון: keep-alive/pooling מול ה-upstream; הקלה: ip_local_port_range רחב יותר, tcp_tw_reuse=1, או יותר IPs ל-upstream." }
    },
    {
      q: { en: "Why does Redis want vm.overcommit_memory=1 and THP disabled?", he: "למה Redis רוצה vm.overcommit_memory=1 ו-THP כבוי?" },
      a: { en: "BGSAVE/AOF rewrite fork the whole process. With heuristic overcommit, forking a large process can fail even though CoW means little memory is actually copied; mode 1 lets it succeed. With THP, every write after fork copies a 2 MiB page instead of 4 KiB, causing latency spikes and memory blow-up during the snapshot.", he: "BGSAVE/AOF rewrite עושים fork לכל התהליך. עם overcommit היוריסטי, fork של תהליך גדול יכול להיכשל למרות שבזכות CoW מעט זיכרון מועתק בפועל; מצב 1 נותן לו להצליח. עם THP, כל כתיבה אחרי ה-fork מעתיקה דף של 2 MiB במקום 4 KiB, מה שגורם לקפיצות latency ולניפוח זיכרון בזמן ה-snapshot." }
    },
    {
      q: { en: "How do you set vm.max_map_count for Elasticsearch on Kubernetes?", he: "איך קובעים vm.max_map_count ל-Elasticsearch ב-Kubernetes?" },
      a: { en: "It's node-wide (not namespaced), so Pod securityContext.sysctls can't set it. Best: node bootstrap/image config (GKE linuxConfig, EKS launch template, Karpenter userData) on a dedicated node pool. Alternatives: a privileged DaemonSet or init container running sysctl -w — works, but affects the whole node and violates restricted Pod Security.", he: "זה ברמת node (לא namespaced), אז securityContext.sysctls של Pod לא יכול לקבוע אותו. הכי טוב: config ב-bootstrap/image של ה-node (linuxConfig ב-GKE, launch template ב-EKS, userData ב-Karpenter) על node pool ייעודי. חלופות: DaemonSet או init container עם privileged שמריץ sysctl -w — עובד, אבל משפיע על כל ה-node ומפר Pod Security ברמת restricted." }
    }
  ],
  quiz: [
    {
      q: { en: "A systemd service hits 'Too many open files'. You added 'app soft nofile 65536' to /etc/security/limits.conf and restarted. Still failing. Why?", he: "שירות systemd מקבל 'Too many open files'. הוספת 'app soft nofile 65536' ל-/etc/security/limits.conf ועשית restart. עדיין נכשל. למה?" },
      options: [
        { en: "fs.file-max is too low", he: "fs.file-max נמוך מדי" },
        { en: "limits.conf applies to PAM login sessions; systemd services need LimitNOFILE= in the unit", he: "limits.conf חל על sessions של PAM; שירותי systemd צריכים LimitNOFILE= ביוניט" },
        { en: "You need a reboot for limits.conf", he: "צריך reboot בשביל limits.conf" },
        { en: "nofile can't exceed 1024", he: "nofile לא יכול לעבור 1024" }
      ],
      answer: 1,
      explain: { en: "systemd starts services outside PAM, so limits.conf is ignored. Set LimitNOFILE=65536 (systemctl edit), daemon-reload, restart, and verify in /proc/PID/limits.", he: "systemd מריץ שירותים מחוץ ל-PAM, אז limits.conf לא נלקח בחשבון. קובעים LimitNOFILE=65536 (systemctl edit), daemon-reload, restart, ומוודאים ב-/proc/PID/limits." }
    },
    {
      q: { en: "Which sysctl must be raised for Elasticsearch to pass its bootstrap checks?", he: "איזה sysctl צריך להעלות כדי ש-Elasticsearch יעבור את ה-bootstrap checks?" },
      options: [
        { en: "net.core.somaxconn", he: "net.core.somaxconn" },
        { en: "vm.swappiness", he: "vm.swappiness" },
        { en: "vm.max_map_count to at least 262144", he: "vm.max_map_count לפחות ל-262144" },
        { en: "fs.file-max to 65530", he: "fs.file-max ל-65530" }
      ],
      answer: 2,
      explain: { en: "Lucene memory-maps its segment files; the default 65530 map areas isn't enough, so ES requires vm.max_map_count ≥ 262144.", he: "Lucene עושה memory-map לקבצי ה-segment; ברירת המחדל של 65530 אזורים לא מספיקה, אז ES דורש vm.max_map_count ≥ 262144." }
    },
    {
      q: { en: "In Kubernetes, a Pod sets net.core.somaxconn in securityContext.sysctls and fails with SysctlForbidden. Why?", he: "ב-Kubernetes, Pod קובע net.core.somaxconn ב-securityContext.sysctls ונכשל עם SysctlForbidden. למה?" },
      options: [
        { en: "somaxconn is node-wide and can never be set per Pod", he: "somaxconn הוא ברמת node ואי אפשר לקבוע אותו per Pod אף פעם" },
        { en: "It's namespaced but 'unsafe'; the kubelet must allow it via --allowed-unsafe-sysctls", he: "הוא namespaced אבל 'unsafe'; ה-kubelet צריך לאשר אותו דרך --allowed-unsafe-sysctls" },
        { en: "Sysctls are only allowed in init containers", he: "sysctls מותרים רק ב-init containers" },
        { en: "The value must be a power of two", he: "הערך חייב להיות חזקה של 2" }
      ],
      answer: 1,
      explain: { en: "net.core.somaxconn is per network namespace, but not on the safe list. Enable it per node with --allowed-unsafe-sysctls=net.core.somaxconn and schedule the Pod there.", he: "net.core.somaxconn הוא per network namespace, אבל לא ברשימת ה-safe. מאפשרים אותו per node עם --allowed-unsafe-sysctls=net.core.somaxconn ומתזמנים את ה-Pod לשם." }
    },
    {
      q: { en: "What's the right first step before adding a sysctl to /etc/sysctl.d?", he: "מה הצעד הראשון הנכון לפני שמוסיפים sysctl ל-/etc/sysctl.d?" },
      options: [
        { en: "Copy a well-known tuning guide", he: "להעתיק מדריך tuning מוכר" },
        { en: "Reboot to clear state", he: "reboot כדי לנקות state" },
        { en: "Find a metric showing you hit that limit, change it at runtime, and verify the metric improves", he: "למצוא מטריקה שמראה שנתקעת ב-limit, לשנות בזמן ריצה, ולוודא שהמטריקה השתפרה" },
        { en: "Set every value to its maximum", he: "לקבוע כל ערך למקסימום" }
      ],
      answer: 2,
      explain: { en: "Measure, change, verify, then persist with a comment explaining why. Blind tuning hides the real bottleneck and creates surprises later.", he: "מודדים, משנים, מוודאים, ואז מקבעים עם הערה שמסבירה למה. tuning עיוור מסתיר את צוואר הבקבוק האמיתי ויוצר הפתעות בהמשך." }
    }
  ],
  playground: "terminal",
  related: ["linux-performance-60s", "linux-systemd-logs", "memory", "cpu", "linux-processes"]
});

/* ============================== BOOT PROCESS & RESCUE ============================== */
INFRA.lessons.push({
  id: "linux-boot-rescue",
  track: "linux",
  order: 21,
  icon: "🛟",
  level: 3,
  minutes: 16,
  title: { en: "Boot process & rescue: GRUB, initramfs, systemd, serial consoles", he: "תהליך ה-boot וחילוץ: GRUB, initramfs, systemd, serial console" },
  tldr: {
    en: "Firmware → GRUB → kernel + initramfs → systemd → targets: know where in that chain it died (the serial console tells you), and you'll know whether to fix fstab, the kernel cmdline, or detach the disk to a helper VM.",
    he: "Firmware ← GRUB ← kernel + initramfs ← systemd ← targets: תדע איפה בשרשרת זה מת (ה-serial console יגיד לך), ותדע אם לתקן את ה-fstab, את ה-cmdline של ה-kernel, או לנתק את הדיסק ל-VM עזר."
  },
  intro: {
    en: `<p>A routine kernel update, a reboot, and the VM doesn't come back. The cloud console says "running", so the machine has power. But SSH times out, and there's no screen to look at. Is it the disk? The network? Is it still booting?</p>
<p>Booting is a chain of programs, and each one loads the next. A machine that "won't boot" stopped at one link of that chain, and it usually printed exactly why. The message is waiting on the serial console.</p>
<p>In this lesson we'll follow the chain, learn to recognize where it broke by the last line on the screen, and fix the common failures. At the end we'll rescue a VM that nobody can log in to.</p>`,
    he: `<p>עדכון kernel שגרתי, reboot, וה-VM לא חוזר. הקונסולה של הענן אומרת "running", כלומר למכונה יש חשמל. אבל SSH עושה timeout, ואין מסך להסתכל בו. זה הדיסק? הרשת? או שהיא עדיין עולה?</p>
<p>boot הוא שרשרת של תוכנות, וכל אחת טוענת את הבאה. מכונה ש"לא עולה" נעצרה בחוליה אחת בשרשרת, ובדרך כלל היא גם הדפיסה בדיוק למה. ההודעה מחכה ב-serial console.</p>
<p>בשיעור הזה נעקוב אחרי השרשרת, נלמד לזהות לפי השורה האחרונה על המסך איפה היא נשברה, ונתקן את הכשלים הנפוצים. בסוף נחלץ VM שאף אחד לא יכול להתחבר אליו.</p>`
  },
  analogy: {
    en: "Booting is a relay race. The firmware hands the baton to GRUB, GRUB to the kernel, the kernel uses a tiny backpack (initramfs) with just enough tools to reach the real root disk, then hands off to systemd, who wakes up every service. When a VM 'won't boot', your first job is to find which runner dropped the baton — and in the cloud, the serial console is the only camera on the track.",
    he: "boot זה מרוץ שליחים. ה-firmware מעביר את המקל ל-GRUB, GRUB ל-kernel, ה-kernel משתמש בתרמיל קטן (initramfs) עם בדיוק מספיק כלים כדי להגיע לדיסק ה-root האמיתי, ואז מעביר ל-systemd, שמעיר את כל השירותים. כש-VM 'לא עולה', העבודה הראשונה שלך היא למצוא איזה רץ הפיל את המקל — ובענן, ה-serial console הוא המצלמה היחידה על המסלול."
  },
  sections: [
    {
      h: { en: "Four programs, each loading the next", he: "ארבע תוכנות, וכל אחת טוענת את הבאה" },
      body: {
        en: `<p>From power-on to a login prompt, four programs run in order:</p>
<ol>
<li><strong>Firmware.</strong> An old BIOS reads the first 512 bytes of the disk (the MBR). UEFI reads a bootloader file from a FAT32 partition, the <strong>EFI System Partition</strong> (<code>/boot/efi/EFI/ubuntu/shimx64.efi</code>), and Secure Boot can verify its signature.</li>
<li><strong>GRUB.</strong> It reads <code>/boot/grub/grub.cfg</code>, which <code>update-grub</code> or <code>grub2-mkconfig</code> generates from <code>/etc/default/grub</code>. It shows the menu, loads <code>vmlinuz</code> and the <code>initramfs</code> into RAM, and passes the <strong>kernel command line</strong>: <code>root=UUID=... ro console=ttyS0,115200</code>.</li>
<li><strong>The kernel.</strong> It initializes the CPU, the memory and the devices. Then it has a chicken-and-egg problem: the drivers for the root disk are on the root disk. The <strong>initramfs</strong> solves it. It's a small root filesystem in RAM with just the drivers and tools needed to find the real one (NVMe/virtio drivers, LVM, LUKS, RAID). It mounts the real root and moves into it with <code>switch_root</code>.</li>
<li><strong>systemd (PID 1).</strong> It reads the units, mounts what's in <code>/etc/fstab</code>, and starts services in parallel, by their dependencies, until it reaches the default <strong>target</strong>: <code>multi-user.target</code> on servers, <code>graphical.target</code> on desktops.</li>
</ol>
<p>On a machine that did boot, you can look back at this process:</p>
<pre>$ cat /proc/cmdline
BOOT_IMAGE=/boot/vmlinuz-6.8.0-1015-aws root=PARTUUID=4f1c... ro console=tty1 console=ttyS0 nvme_core.io_timeout=4294967295
$ systemctl get-default
multi-user.target
$ systemd-analyze
Startup finished in 2.1s (kernel) + 9.8s (userspace) = 11.9s
$ systemd-analyze blame | head -3
6.211s cloud-init.service
2.003s systemd-networkd-wait-online.service
 812ms docker.service
$ systemd-analyze critical-chain docker.service</pre>
<p><code>/proc/cmdline</code> is what GRUB passed to the kernel. Notice <code>console=ttyS0</code>, which we'll need soon. <code>systemd-analyze</code> says that this boot took 11.9s, most of it in userspace, and <code>blame</code> shows that <code>cloud-init</code> took more than half of the time.</p>
<p>Now that you know the links, the error messages start to make sense.</p>`,
        he: `<p>מההדלקה ועד login prompt רצות ארבע תוכנות, לפי הסדר:</p>
<ol>
<li><strong>Firmware.</strong> ב-BIOS ישן קוראים את 512 הבייטים הראשונים בדיסק (ה-MBR). ב-UEFI קוראים קובץ bootloader ממחיצת FAT32 שנקראת <strong>EFI System Partition</strong> (<code>/boot/efi/EFI/ubuntu/shimx64.efi</code>), ו-Secure Boot יכול לאמת את החתימה שלו.</li>
<li><strong>GRUB.</strong> הוא קורא את <code>/boot/grub/grub.cfg</code>, קובץ ש-<code>update-grub</code> או <code>grub2-mkconfig</code> מייצרים מ-<code>/etc/default/grub</code>. הוא מציג תפריט, טוען את <code>vmlinuz</code> ואת ה-<code>initramfs</code> ל-RAM, ומעביר את <strong>ה-command line של ה-kernel</strong>: <code>root=UUID=... ro console=ttyS0,115200</code>.</li>
<li><strong>ה-kernel.</strong> הוא מאתחל את ה-CPU, הזיכרון וההתקנים. ואז יש לו בעיה של ביצה ותרנגולת: ה-drivers של דיסק ה-root נמצאים על דיסק ה-root. את זה פותר ה-<strong>initramfs</strong>, שהוא root filesystem קטן ב-RAM עם בדיוק ה-drivers והכלים שצריך כדי למצוא את האמיתי (drivers של NVMe/virtio, LVM, LUKS, RAID). הוא עושה mount ל-root האמיתי ועובר אליו עם <code>switch_root</code>.</li>
<li><strong>systemd (PID 1).</strong> הוא קורא את ה-units, עושה mount למה שכתוב ב-<code>/etc/fstab</code>, ומעלה שירותים במקביל לפי התלויות שלהם, עד שהוא מגיע ל-<strong>target</strong> ברירת המחדל: <code>multi-user.target</code> בשרתים, <code>graphical.target</code> בדסקטופ.</li>
</ol>
<p>על מכונה שכן עלתה, אפשר להסתכל אחורה על התהליך:</p>
<pre>$ cat /proc/cmdline
BOOT_IMAGE=/boot/vmlinuz-6.8.0-1015-aws root=PARTUUID=4f1c... ro console=tty1 console=ttyS0 nvme_core.io_timeout=4294967295
$ systemctl get-default
multi-user.target
$ systemd-analyze
Startup finished in 2.1s (kernel) + 9.8s (userspace) = 11.9s
$ systemd-analyze blame | head -3
6.211s cloud-init.service
2.003s systemd-networkd-wait-online.service
 812ms docker.service
$ systemd-analyze critical-chain docker.service</pre>
<p>הקובץ <code>/proc/cmdline</code> מראה מה GRUB העביר ל-kernel. שים לב ל-<code>console=ttyS0</code>, שנצטרך עוד מעט. לפי <code>systemd-analyze</code> ה-boot הזה לקח 11.9 שניות, רובן ב-userspace, ו-<code>blame</code> מראה ש-<code>cloud-init</code> לקח יותר מחצי מהזמן.</p>
<p>עכשיו, כשאתה מכיר את החוליות, הודעות השגיאה מתחילות להיות הגיוניות.</p>`
      }
    },
    {
      h: { en: "The last line on the screen tells you which link broke", he: "השורה האחרונה על המסך אומרת איזו חוליה נשברה" },
      body: {
        en: `<p>Each stage fails in its own words. Find the last thing that was printed, and you know where to look:</p>
<table>
<tr><th>Last thing you see</th><th>Stage</th><th>Usual cause</th></tr>
<tr><td><code>grub rescue&gt;</code> / <code>error: no such partition</code></td><td>GRUB</td><td>Partition table changed, /boot deleted, wrong disk order</td></tr>
<tr><td><code>Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)</code></td><td>Kernel/initramfs</td><td>Missing/broken initramfs, missing storage driver (e.g. changed instance type to Nitro without the NVMe driver), wrong <code>root=</code></td></tr>
<tr><td><code>dracut-initqueue timeout ... /dev/disk/by-uuid/... does not exist</code> → dracut shell</td><td>initramfs</td><td>Root UUID changed, LVM VG renamed</td></tr>
<tr><td><code>You are in emergency mode</code></td><td>systemd</td><td>A non-<code>nofail</code> fstab entry failed to mount, or fsck failed</td></tr>
<tr><td>Boots, but no SSH</td><td>Userspace</td><td>Network config, sshd failed, firewall, disk full, cloud-init failure</td></tr>
</table>
<p>Notice how the table moves along the chain: the later the failure, the more of the system you already have to work with.</p>
<p>A <strong>kernel panic</strong> means that the kernel hit an error it can't recover from, and stopped. By default the machine then hangs forever, so set <code>kernel.panic = 10</code> to make it reboot after 10s, and use <strong>kdump</strong> to capture a crash dump for the root-cause analysis. A panic in the middle of normal work, and not at boot, is usually hardware, a buggy driver or module, or an OOM with <code>panic_on_oom</code>.</p>
<p>If the machine did come back, ask it what happened last time:</p>
<pre>$ journalctl -b -1 -p err          # errors from the PREVIOUS boot
$ journalctl --list-boots | tail -3
$ systemctl --failed
  UNIT          LOAD   ACTIVE SUB    DESCRIPTION
● data.mount    loaded failed failed /data</pre>
<p>The flag <code>-b -1</code> means "the previous boot", which is where the evidence is. Here <code>systemctl --failed</code> points at <code>data.mount</code>: a data disk that didn't mount. That's the most common failure of all, so let's fix it.</p>`,
        he: `<p>כל שלב נכשל במילים שלו. מצא את הדבר האחרון שהודפס, ותדע איפה לחפש:</p>
<table>
<tr><th>הדבר האחרון שאתה רואה</th><th>שלב</th><th>סיבה נפוצה</th></tr>
<tr><td><code>grub rescue&gt;</code> / <code>error: no such partition</code></td><td>GRUB</td><td>טבלת המחיצות השתנתה, /boot נמחק, סדר דיסקים שגוי</td></tr>
<tr><td><code>Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)</code></td><td>Kernel/initramfs</td><td>initramfs חסר/שבור, driver אחסון חסר (למשל שינית instance type ל-Nitro בלי driver של NVMe), <code>root=</code> שגוי</td></tr>
<tr><td><code>dracut-initqueue timeout ... /dev/disk/by-uuid/... does not exist</code> ← shell של dracut</td><td>initramfs</td><td>ה-UUID של root השתנה, VG של LVM שונה שם</td></tr>
<tr><td><code>You are in emergency mode</code></td><td>systemd</td><td>רשומה ב-fstab בלי <code>nofail</code> נכשלה ב-mount, או ש-fsck נכשל</td></tr>
<tr><td>עולה, אבל אין SSH</td><td>Userspace</td><td>config רשת, sshd נפל, firewall, דיסק מלא, כשל של cloud-init</td></tr>
</table>
<p>שים לב שהטבלה מתקדמת לאורך השרשרת: ככל שהכשל מאוחר יותר, כבר יש לך יותר מערכת לעבוד איתה.</p>
<p><strong>Kernel panic</strong> אומר שה-kernel נתקל בשגיאה שאי אפשר להתאושש ממנה, ועצר. כברירת מחדל המכונה נתקעת ככה לנצח, ולכן קבע <code>kernel.panic = 10</code> כדי שתעשה reboot אחרי 10 שניות, והשתמש ב-<strong>kdump</strong> כדי לאסוף crash dump לניתוח ה-root cause. panic באמצע עבודה רגילה, ולא ב-boot, הוא בדרך כלל חומרה, driver או module באגי, או OOM עם <code>panic_on_oom</code>.</p>
<p>אם המכונה כן חזרה, שאל אותה מה קרה בפעם הקודמת:</p>
<pre>$ journalctl -b -1 -p err          # errors from the PREVIOUS boot
$ journalctl --list-boots | tail -3
$ systemctl --failed
  UNIT          LOAD   ACTIVE SUB    DESCRIPTION
● data.mount    loaded failed failed /data</pre>
<p>הדגל <code>-b -1</code> אומר "ה-boot הקודם", ושם נמצאות הראיות. כאן <code>systemctl --failed</code> מצביע על <code>data.mount</code>, כלומר דיסק דאטה שלא עלה. זה הכשל הכי נפוץ מכולם, אז בוא נתקן אותו.</p>`
      }
    },
    {
      h: { en: "Getting in when nothing works: rescue mode, fstab and a lost password", he: "להיכנס כששום דבר לא עובד: rescue mode, fstab וסיסמה שאבדה" },
      body: {
        en: `<p>You can ask GRUB for a smaller system. In the menu press <code>e</code>, go to the line that starts with <code>linux</code>, add a parameter at the end, and boot with <code>Ctrl+X</code>. There are four useful ones:</p>
<ul>
<li><code>systemd.unit=rescue.target</code> is single-user mode: the root fs is mounted and basic services run, with no network. It asks for the root password.</li>
<li><code>systemd.unit=emergency.target</code> is even less: root is mounted <strong>read-only</strong> and almost nothing else runs. It also asks for the root password.</li>
<li><code>rd.break</code> (RHEL/dracut) stops inside the initramfs, before the switch to the real root. It needs <strong>no password</strong>, so this is how you reset one.</li>
<li><code>init=/bin/bash</code> makes the kernel run bash as PID 1 instead of systemd. No password, and no services.</li>
</ul>
<p><strong>Fixing a bad fstab</strong> is the #1 repair after a reboot that failed. A line in <code>/etc/fstab</code> points to a disk that isn't there, and systemd refuses to go on without it. It drops you here:</p>
<pre>You are in emergency mode. After logging in, type "journalctl -xb" to view
system logs, "systemctl reboot" to reboot, "systemctl default" or "exit"
to boot into default mode.
Give root password for maintenance
(or press Control-D to continue):
# mount -o remount,rw /
# vi /etc/fstab
UUID=5e7a...-c901  /data  xfs  defaults,nofail,x-systemd.device-timeout=10s  0 2
# mount -a &amp;&amp; systemctl daemon-reload &amp;&amp; reboot</pre>
<p>Root is read-only, so the first command makes it writable. The important change is in the fstab line: <code>nofail</code> lets the boot continue without this disk, and <code>x-systemd.device-timeout=10s</code> stops it from waiting too long. <code>mount -a</code> tests the file before the reboot does.</p>
<p><strong>Resetting the root password (RHEL family).</strong> Boot with <code>rd.break</code>, and then:</p>
<pre>switch_root:/# mount -o remount,rw /sysroot
switch_root:/# chroot /sysroot
sh-5.1# passwd root
sh-5.1# touch /.autorelabel        # SELinux: relabel on next boot, or login breaks
sh-5.1# exit; exit</pre>
<p>The real root is mounted at <code>/sysroot</code>, so you enter it with <code>chroot</code> and change the password there. Don't skip <code>touch /.autorelabel</code>: without it the password file gets a wrong SELinux label, and nobody can log in. On Debian/Ubuntu, boot with <code>init=/bin/bash</code> and run <code>mount -o remount,rw /</code>, <code>passwd</code>, <code>sync</code>, <code>reboot -f</code>.</p>
<blockquote>⚠️ Production tip: physical or console access means root. That's why the cloud puts the serial console behind IAM, and why disk encryption matters for anything that can be stolen.</blockquote>
<p>All this assumed a keyboard and a screen. Our VM has neither.</p>`,
        he: `<p>אפשר לבקש מ-GRUB מערכת קטנה יותר. בתפריט לוחצים <code>e</code>, הולכים לשורה שמתחילה ב-<code>linux</code>, מוסיפים פרמטר בסוף, ועושים boot עם <code>Ctrl+X</code>. יש ארבעה שימושיים:</p>
<ul>
<li><code>systemd.unit=rescue.target</code> הוא single-user mode: ה-root fs עולה, רצים שירותים בסיסיים, ואין רשת. הוא מבקש סיסמת root.</li>
<li><code>systemd.unit=emergency.target</code> הוא עוד פחות: ה-root עולה <strong>read-only</strong> וכמעט שום דבר אחר לא רץ. גם הוא מבקש סיסמת root.</li>
<li><code>rd.break</code> (ב-RHEL/dracut) עוצר בתוך ה-initramfs, לפני המעבר ל-root האמיתי. הוא עובד <strong>בלי סיסמה</strong>, ולכן ככה מאפסים אחת.</li>
<li><code>init=/bin/bash</code> גורם ל-kernel להריץ bash בתור PID 1 במקום systemd. אין סיסמה, ואין שירותים.</li>
</ul>
<p><strong>תיקון fstab שבור</strong> הוא התיקון מספר 1 אחרי reboot שנכשל. שורה ב-<code>/etc/fstab</code> מצביעה על דיסק שלא קיים, ו-systemd מסרב להמשיך בלעדיו. אתה מוצא את עצמך כאן:</p>
<pre>You are in emergency mode. After logging in, type "journalctl -xb" to view
system logs, "systemctl reboot" to reboot, "systemctl default" or "exit"
to boot into default mode.
Give root password for maintenance
(or press Control-D to continue):
# mount -o remount,rw /
# vi /etc/fstab
UUID=5e7a...-c901  /data  xfs  defaults,nofail,x-systemd.device-timeout=10s  0 2
# mount -a &amp;&amp; systemctl daemon-reload &amp;&amp; reboot</pre>
<p>ה-root הוא read-only, ולכן הפקודה הראשונה פותחת אותו לכתיבה. השינוי החשוב הוא בשורת ה-fstab: <code>nofail</code> נותן ל-boot להמשיך בלי הדיסק הזה, ו-<code>x-systemd.device-timeout=10s</code> מגביל את ההמתנה. הפקודה <code>mount -a</code> בודקת את הקובץ לפני שה-reboot יבדוק אותו.</p>
<p><strong>איפוס סיסמת root (משפחת RHEL).</strong> עושים boot עם <code>rd.break</code>, ואז:</p>
<pre>switch_root:/# mount -o remount,rw /sysroot
switch_root:/# chroot /sysroot
sh-5.1# passwd root
sh-5.1# touch /.autorelabel        # SELinux: relabel on next boot, or login breaks
sh-5.1# exit; exit</pre>
<p>ה-root האמיתי נמצא ב-<code>/sysroot</code>, ולכן נכנסים אליו עם <code>chroot</code> ומחליפים שם את הסיסמה. אל תדלג על <code>touch /.autorelabel</code>: בלעדיו קובץ הסיסמאות מקבל label שגוי של SELinux, ואף אחד לא יכול להתחבר. ב-Debian/Ubuntu עולים עם <code>init=/bin/bash</code> ומריצים <code>mount -o remount,rw /</code>, <code>passwd</code>, <code>sync</code>, <code>reboot -f</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: גישה פיזית או גישה לקונסולה פירושה root. בגלל זה הענן שם את ה-serial console מאחורי IAM, ובגלל זה הצפנת דיסק חשובה לכל דבר שאפשר לגנוב.</blockquote>
<p>כל זה הניח שיש מקלדת ומסך. ל-VM שלנו אין לא את זה ולא את זה.</p>`
      }
    },
    {
      h: { en: "A screen for a machine without a screen: serial consoles and cloud-init", he: "מסך למכונה בלי מסך: serial consoles ו-cloud-init" },
      body: {
        en: `<p>In the cloud, the kernel and systemd write to the serial port (that's the <code>console=ttyS0</code> we saw), and every cloud lets you read it. This is the first thing to open when a VM doesn't come back:</p>
<table>
<tr><th>Cloud</th><th>Read-only output</th><th>Interactive console</th></tr>
<tr><td>AWS</td><td><code>aws ec2 get-console-output --instance-id i-0abc --latest</code>, <code>get-console-screenshot</code></td><td>EC2 Serial Console (Nitro): <code>aws ec2 enable-serial-console-access</code> once per region, then connect from the console or <code>ec2-instance-connect send-serial-console-ssh-public-key</code></td></tr>
<tr><td>Azure</td><td>Boot diagnostics (screenshot + serial log)</td><td>Serial Console in the portal — requires boot diagnostics enabled</td></tr>
<tr><td>GCP</td><td><code>gcloud compute instances get-serial-port-output vm-1</code></td><td><code>gcloud compute connect-to-serial-port vm-1</code> after metadata <code>serial-port-enable=TRUE</code></td></tr>
</table>
<p>There's a catch in the right column. An interactive console still asks for a <strong>local user with a password</strong>, and cloud images come only with users that log in by key. So plan ahead: keep a break-glass user whose password is in a vault, or accept that a rescue means a helper VM.</p>
<p>Sometimes the VM did boot, but it isn't <em>your</em> VM: no user, no packages, wrong hostname. That's the job of <strong>cloud-init</strong>, which turns a generic image into your machine on the first boot. It sets the hostname, injects SSH keys, writes files and runs the <code>user-data</code>, in four stages: <code>init-local</code> → <code>init</code> (network) → <code>modules:config</code> → <code>modules:final</code> (your <code>runcmd</code> scripts).</p>
<p>By default the user-data runs <strong>once per instance</strong>. Editing it and rebooting does nothing, and that surprises almost everyone. To see what happened on the first boot:</p>
<pre>$ cloud-init status --long
status: error
detail: ('scripts_user', RuntimeError('Runparts: 1 failures (part-001) in /var/lib/cloud/instance/scripts'))
$ sudo tail -50 /var/log/cloud-init-output.log     # stdout/stderr of your scripts
$ sudo grep -i error /var/log/cloud-init.log       # cloud-init's own log
$ cloud-init analyze blame | head -3
$ sudo cloud-init clean --logs &amp;&amp; sudo reboot      # re-run as if first boot (testing only)</pre>
<p>The status is <code>error</code>, and the detail names <code>scripts_user</code>: your own script failed, not cloud-init. Its output is in <code>cloud-init-output.log</code>, so read that file first. The last command makes the VM behave as if it never booted, so keep it for tests.</p>
<p>If the console shows an emergency prompt and you have no password, one way is left.</p>`,
        he: `<p>בענן, ה-kernel ו-systemd כותבים לפורט הסריאלי (זה ה-<code>console=ttyS0</code> שראינו), וכל ענן נותן לך לקרוא אותו. זה הדבר הראשון לפתוח כש-VM לא חוזר:</p>
<table>
<tr><th>ענן</th><th>פלט לקריאה בלבד</th><th>קונסולה אינטראקטיבית</th></tr>
<tr><td>AWS</td><td><code>aws ec2 get-console-output --instance-id i-0abc --latest</code>, <code>get-console-screenshot</code></td><td>EC2 Serial Console (Nitro): <code>aws ec2 enable-serial-console-access</code> פעם אחת לכל region, ואז מתחברים מהקונסולה או עם <code>ec2-instance-connect send-serial-console-ssh-public-key</code></td></tr>
<tr><td>Azure</td><td>Boot diagnostics (צילום מסך + serial log)</td><td>Serial Console בפורטל — דורש boot diagnostics פעיל</td></tr>
<tr><td>GCP</td><td><code>gcloud compute instances get-serial-port-output vm-1</code></td><td><code>gcloud compute connect-to-serial-port vm-1</code> אחרי metadata <code>serial-port-enable=TRUE</code></td></tr>
</table>
<p>בעמודה האחרונה יש מלכודת. קונסולה אינטראקטיבית עדיין מבקשת <strong>משתמש מקומי עם סיסמה</strong>, וה-images בענן מגיעים רק עם משתמשים שמתחברים עם מפתח. לכן תכנן מראש: החזק משתמש break-glass שהסיסמה שלו בכספת, או קבל את זה שחילוץ פירושו VM עזר.</p>
<p>לפעמים ה-VM דווקא עלה, אבל הוא לא ה-VM <em>שלך</em>: אין משתמש, אין חבילות, וה-hostname שגוי. זו העבודה של <strong>cloud-init</strong>, שהופך image גנרי למכונה שלך ב-boot הראשון. הוא קובע hostname, מזריק מפתחות SSH, כותב קבצים ומריץ את ה-<code>user-data</code>, בארבעה שלבים: <code>init-local</code> ← <code>init</code> (רשת) ← <code>modules:config</code> ← <code>modules:final</code> (סקריפטי ה-<code>runcmd</code> שלך).</p>
<p>כברירת מחדל ה-user-data רץ <strong>פעם אחת לכל instance</strong>. לערוך אותו ולעשות reboot לא עושה כלום, וזה מפתיע כמעט את כולם. כדי לראות מה קרה ב-boot הראשון:</p>
<pre>$ cloud-init status --long
status: error
detail: ('scripts_user', RuntimeError('Runparts: 1 failures (part-001) in /var/lib/cloud/instance/scripts'))
$ sudo tail -50 /var/log/cloud-init-output.log     # stdout/stderr of your scripts
$ sudo grep -i error /var/log/cloud-init.log       # cloud-init's own log
$ cloud-init analyze blame | head -3
$ sudo cloud-init clean --logs &amp;&amp; sudo reboot      # re-run as if first boot (testing only)</pre>
<p>הסטטוס הוא <code>error</code>, והפירוט מזכיר את <code>scripts_user</code>: הסקריפט שלך נכשל, לא cloud-init. הפלט שלו נמצא ב-<code>cloud-init-output.log</code>, אז קרא קודם את הקובץ הזה. הפקודה האחרונה גורמת ל-VM להתנהג כאילו מעולם לא עלה, אז שמור אותה לבדיקות.</p>
<p>אם הקונסולה מראה emergency prompt ואין לך סיסמה, נשארה דרך אחת.</p>`
      }
    },
    {
      h: { en: "Operating from outside: the broken disk on a helper VM", he: "לנתח מבחוץ: הדיסק השבור על VM עזר" },
      body: {
        en: `<p>A disk is just a disk. If its own machine can't use it, attach it to a machine that can, fix the file, and bring it back. Go over the steps before you run anything, and notice that the first one is a snapshot:</p>
<pre># 0. Snapshot the broken root volume first. Always.
$ aws ec2 create-snapshot --volume-id vol-0broken --description "pre-rescue"
# 1. Stop the instance (stop, NOT terminate — DeleteOnTermination may be true)
$ aws ec2 stop-instances --instance-ids i-0broken
$ aws ec2 detach-volume --volume-id vol-0broken
# 2. Attach to a helper VM in the SAME AZ, same OS family
$ aws ec2 attach-volume --volume-id vol-0broken --instance-id i-0helper --device /dev/sdf
# 3. On the helper
$ lsblk
nvme0n1      259:0  0  20G  0 disk
└─nvme0n1p1  259:1  0  20G  0 part /
nvme1n1      259:2  0  50G  0 disk          &lt;- the broken root
└─nvme1n1p1  259:3  0  50G  0 part
$ sudo mount -o nouuid /dev/nvme1n1p1 /mnt   # XFS from same AMI = duplicate UUID
$ sudo vi /mnt/etc/fstab                     # or: chroot /mnt to rebuild initramfs / grub
$ sudo umount /mnt
# 4. Re-attach as the ROOT device name and start
$ aws ec2 detach-volume --volume-id vol-0broken
$ aws ec2 attach-volume --volume-id vol-0broken --instance-id i-0broken --device /dev/xvda
$ aws ec2 start-instances --instance-ids i-0broken</pre>
<p>Three details save a lot of time. Stop the instance and don't terminate it, because a terminate may delete the root volume. The helper has to be in the same AZ, since an EBS volume can't leave it. And if both machines came from the same AMI, their XFS filesystems have the same UUID, so the mount fails until you add <code>-o nouuid</code>. The disk is fine.</p>
<p>If the problem is the initramfs or GRUB and not a text file, enter the broken system with <code>for d in dev proc sys; do mount --bind /$d /mnt/$d; done; chroot /mnt</code>, and rebuild from inside: <code>dracut -f --kver 6.x</code>, <code>update-initramfs -u</code> or <code>grub2-install</code>.</p>
<p>The other clouds offer the same path. Azure automates it with <code>az vm repair create</code> and <code>az vm repair restore</code>. AWS has EC2Rescue and the AWSSupport-ExecuteEC2Rescue automation. In GCP you detach and attach by hand, with <code>gcloud compute instances detach-disk / attach-disk</code>.</p>
<blockquote>💡 Real world: the best rescue is one you don't need. Cattle, not pets: if the VM is stateless and built from an image + IaC, replacing it is faster than rescuing it. Rescue is for the pets you still have, such as the old database box or the license server.</blockquote>
<p>So, back to the VM that says "running" and doesn't answer. You no longer have to guess. Open the serial console, find the last line, match it to a link in the chain, and choose the fix: fstab, the kernel command line, or the helper VM.</p>
<p>Remember to add <code>nofail</code> to every mount that isn't root, today, while everything still works. To go deeper into the last link, continue to <a href="#/lesson/linux-systemd-logs">systemd and logs</a>. For the disks behind fstab, see <a href="#/lesson/linux-disks-storage">disks and storage</a>.</p>`,
        he: `<p>דיסק הוא בסך הכול דיסק. אם המכונה שלו לא מצליחה להשתמש בו, חבר אותו למכונה שכן, תקן את הקובץ והחזר אותו. עבור על השלבים לפני שאתה מריץ משהו, ושים לב שהראשון הוא snapshot:</p>
<pre># 0. Snapshot the broken root volume first. Always.
$ aws ec2 create-snapshot --volume-id vol-0broken --description "pre-rescue"
# 1. Stop the instance (stop, NOT terminate — DeleteOnTermination may be true)
$ aws ec2 stop-instances --instance-ids i-0broken
$ aws ec2 detach-volume --volume-id vol-0broken
# 2. Attach to a helper VM in the SAME AZ, same OS family
$ aws ec2 attach-volume --volume-id vol-0broken --instance-id i-0helper --device /dev/sdf
# 3. On the helper
$ lsblk
nvme0n1      259:0  0  20G  0 disk
└─nvme0n1p1  259:1  0  20G  0 part /
nvme1n1      259:2  0  50G  0 disk          &lt;- the broken root
└─nvme1n1p1  259:3  0  50G  0 part
$ sudo mount -o nouuid /dev/nvme1n1p1 /mnt   # XFS from same AMI = duplicate UUID
$ sudo vi /mnt/etc/fstab                     # or: chroot /mnt to rebuild initramfs / grub
$ sudo umount /mnt
# 4. Re-attach as the ROOT device name and start
$ aws ec2 detach-volume --volume-id vol-0broken
$ aws ec2 attach-volume --volume-id vol-0broken --instance-id i-0broken --device /dev/xvda
$ aws ec2 start-instances --instance-ids i-0broken</pre>
<p>שלושה פרטים חוסכים כאן הרבה זמן. עשה stop ל-instance ולא terminate, כי terminate עלול למחוק את ה-root volume. ה-VM העזר חייב להיות באותו AZ, כי EBS volume לא יכול לצאת ממנו. ואם שתי המכונות נוצרו מאותו AMI, ל-XFS שלהן יש אותו UUID, ולכן ה-mount נכשל עד שמוסיפים <code>-o nouuid</code>. הדיסק עצמו תקין.</p>
<p>אם הבעיה היא ב-initramfs או ב-GRUB ולא בקובץ טקסט, היכנס למערכת השבורה עם <code>for d in dev proc sys; do mount --bind /$d /mnt/$d; done; chroot /mnt</code>, ובנה מחדש מבפנים: <code>dracut -f --kver 6.x</code>, <code>update-initramfs -u</code> או <code>grub2-install</code>.</p>
<p>העננים האחרים מציעים אותו מסלול. ב-Azure יש לו אוטומציה, עם <code>az vm repair create</code> ו-<code>az vm repair restore</code>. ב-AWS יש EC2Rescue ואת ה-automation בשם AWSSupport-ExecuteEC2Rescue. ב-GCP מנתקים ומחברים ביד, עם <code>gcloud compute instances detach-disk / attach-disk</code>.</p>
<blockquote>💡 מהשטח: החילוץ הכי טוב הוא זה שלא צריך. Cattle, not pets: אם ה-VM הוא stateless ונבנה מ-image + IaC, להחליף אותו מהיר יותר מלחלץ אותו. חילוץ הוא בשביל ה-pets שעוד נשארו לך, כמו קופסת ה-database הישנה או שרת הרישיונות.</blockquote>
<p>נחזור ל-VM שאומר "running" ולא עונה. אתה כבר לא צריך לנחש. פתח את ה-serial console, מצא את השורה האחרונה, התאם אותה לחוליה בשרשרת, ובחר את התיקון: ה-fstab, ה-command line של ה-kernel, או VM עזר.</p>
<p>זכור להוסיף <code>nofail</code> לכל mount שהוא לא root, עוד היום, כשהכול עדיין עובד. כדי להעמיק בחוליה האחרונה, המשך לשיעור על <a href="#/lesson/linux-systemd-logs">systemd ולוגים</a>. על הדיסקים שמאחורי ה-fstab, קרא בשיעור על <a href="#/lesson/linux-disks-storage">דיסקים ואחסון</a>.</p>`
      }
    }
  ],
  diagram: "power on\n   |\nUEFI/BIOS --(ESP / MBR)--> GRUB --(vmlinuz + initramfs + cmdline)--> kernel\n                              |  'e' to edit: rd.break | systemd.unit=rescue.target | init=/bin/bash\n                                                                     |\n                                   initramfs: load nvme/lvm drivers, find root=UUID, switch_root\n                                                                     |\n                                   systemd (PID 1): fstab mounts -> services -> multi-user.target\n                                                                     |\n                                   cloud-init: hostname, ssh keys, user-data (once per instance)\n\nwhere it died?  serial console output -> GRUB | kernel panic | dracut shell | emergency mode | no SSH",
  handsOn: [
    { cmd: "systemd-analyze && systemd-analyze blame | head -10 && systemd-analyze critical-chain", what: { en: "See how long boot took and which units are on the critical path.", he: "לראות כמה זמן לקח ה-boot ואילו units על ה-critical path." } },
    { cmd: "cat /proc/cmdline; ls -lh /boot", what: { en: "Inspect the kernel command line and the installed kernels and initramfs images.", he: "לבדוק את ה-command line של ה-kernel ואת ה-kernels וה-initramfs המותקנים." } },
    { cmd: "journalctl --list-boots | tail -3; journalctl -b -1 -p err --no-pager | tail -20", what: { en: "Read errors from the previous boot — the first stop after an unexpected reboot.", he: "לקרוא שגיאות מה-boot הקודם — העצירה הראשונה אחרי reboot לא צפוי." } },
    { cmd: "aws ec2 get-console-output --instance-id i-0abc --latest --output text | tail -40", what: { en: "Read the serial console of an EC2 instance that doesn't answer SSH.", he: "לקרוא את ה-serial console של EC2 instance שלא עונה ל-SSH." } },
    { cmd: "cloud-init status --long; sudo tail -30 /var/log/cloud-init-output.log", what: { en: "Check whether first-boot provisioning (user-data) succeeded and see its output.", he: "לבדוק אם ה-provisioning של ה-boot הראשון (user-data) הצליח ולראות את הפלט שלו." } }
  ],
  mnemonic: {
    en: "F-G-K-I-S: Firmware, GRUB, Kernel, Initramfs, Systemd. Find the runner who dropped the baton — then nofail every non-root mount.",
    he: "F-G-K-I-S: Firmware, GRUB, Kernel, Initramfs, Systemd. תמצא את הרץ שהפיל את המקל — ותשים nofail על כל mount שהוא לא root."
  },
  pitfalls: [
    { en: "Adding a data volume to /etc/fstab without nofail — if the volume is detached or renamed, the VM drops to emergency mode and SSH never starts.", he: "להוסיף data volume ל-/etc/fstab בלי nofail — אם ה-volume מנותק או שונה שם, ה-VM נופל ל-emergency mode ו-SSH לא עולה בכלל." },
    { en: "Terminating a broken instance to 'start fresh' — with DeleteOnTermination=true the root volume and whatever was on it is gone. Stop, snapshot, then rescue.", he: "לעשות terminate ל-instance שבור כדי 'להתחיל מחדש' — עם DeleteOnTermination=true ה-root volume וכל מה שהיה עליו נעלמים. stop, snapshot, ואז rescue." },
    { en: "Expecting the serial console to save you on images with key-only users — you'll see the emergency prompt but can't log in. Plan a break-glass user or the helper-VM path ahead of time.", he: "לצפות שה-serial console יציל אותך ב-images עם משתמשי key בלבד — תראה את ה-prompt של emergency אבל לא תוכל להתחבר. תתכנן מראש משתמש break-glass או את מסלול ה-VM העזר." },
    { en: "Forgetting touch /.autorelabel after resetting a password via rd.break on SELinux systems — the shadow file gets a wrong label and nobody can log in.", he: "לשכוח touch /.autorelabel אחרי איפוס סיסמה דרך rd.break במערכות עם SELinux — קובץ ה-shadow מקבל label שגוי ואף אחד לא יכול להתחבר." }
  ],
  interview: [
    {
      q: { en: "Describe the Linux boot process from power-on to a login prompt.", he: "תתאר את תהליך ה-boot של לינוקס מהדלקה ועד prompt של login." },
      a: { en: "Firmware (UEFI reads the bootloader from the ESP; BIOS reads the MBR) → GRUB loads the kernel and initramfs with a command line → kernel initializes hardware and runs the initramfs, which loads storage drivers, finds root=UUID, and switch_roots → systemd as PID 1 mounts fstab, starts units by dependency until the default target (multi-user.target) → getty/sshd. In cloud, cloud-init runs during that systemd phase to apply user-data.", he: "Firmware (UEFI קורא את ה-bootloader מה-ESP; BIOS קורא את ה-MBR) ← GRUB טוען kernel ו-initramfs עם command line ← ה-kernel מאתחל חומרה ומריץ את ה-initramfs, שטוען drivers של אחסון, מוצא root=UUID ועושה switch_root ← systemd כ-PID 1 עושה mount ל-fstab ומעלה units לפי תלויות עד ה-target ברירת המחדל (multi-user.target) ← getty/sshd. בענן, cloud-init רץ בשלב ה-systemd כדי להחיל את ה-user-data." }
    },
    {
      q: { en: "An EC2 instance fails its instance status check after a reboot and SSH times out. What do you do?", he: "EC2 instance נכשל ב-instance status check אחרי reboot ו-SSH עושה timeout. מה אתה עושה?" },
      a: { en: "Read get-console-output / screenshot to find the failing stage. Emergency mode from fstab is the classic. If a password user exists, use EC2 Serial Console to fix fstab live. Otherwise snapshot, stop, detach the root volume, attach to a helper in the same AZ, mount (nouuid for XFS), fix (add nofail / correct UUID), reattach as /dev/xvda, start. Then fix the root cause fleet-wide.", he: "לקרוא get-console-output / צילום מסך כדי למצוא את השלב שנכשל. emergency mode בגלל fstab זה הקלאסיקה. אם יש משתמש עם סיסמה, להשתמש ב-EC2 Serial Console ולתקן את ה-fstab בזמן אמת. אחרת snapshot, stop, לנתק את ה-root volume, לחבר ל-VM עזר באותו AZ, mount (nouuid ל-XFS), לתקן (להוסיף nofail / לתקן UUID), לחבר בחזרה כ-/dev/xvda, start. ואז לתקן את ה-root cause בכל הצי." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the job of the initramfs?", he: "מה התפקיד של ה-initramfs?" },
      options: [
        { en: "Store the GRUB menu", he: "לשמור את התפריט של GRUB" },
        { en: "Provide the drivers and tools needed to find and mount the real root filesystem", he: "לספק את ה-drivers והכלים שצריך כדי למצוא ולעשות mount ל-root filesystem האמיתי" },
        { en: "Run cloud-init user-data", he: "להריץ את ה-user-data של cloud-init" },
        { en: "Hold swap space during boot", he: "להחזיק swap בזמן ה-boot" }
      ],
      answer: 1,
      explain: { en: "The kernel can't mount root if root needs NVMe/LVM/LUKS modules that live on root. The initramfs is a tiny RAM filesystem carrying them; after mounting root it switch_roots to it.", he: "ה-kernel לא יכול לעשות mount ל-root אם ה-root צריך מודולים של NVMe/LVM/LUKS שיושבים על ה-root. ה-initramfs הוא filesystem קטן ב-RAM שנושא אותם; אחרי ה-mount ל-root הוא עושה switch_root אליו." }
    },
    {
      q: { en: "After a reboot, the console shows 'You are in emergency mode' and a timeout waiting for a /data device. Best permanent fix?", he: "אחרי reboot, הקונסולה מראה 'You are in emergency mode' ו-timeout בהמתנה ל-device של /data. מה התיקון הקבוע הכי טוב?" },
      options: [
        { en: "Reinstall GRUB", he: "להתקין מחדש את GRUB" },
        { en: "Fix the fstab entry (correct UUID) and add nofail so a missing data volume never blocks boot", he: "לתקן את רשומת ה-fstab (UUID נכון) ולהוסיף nofail כדי ש-volume דאטה חסר לא יחסום boot אף פעם" },
        { en: "Rebuild the initramfs", he: "לבנות מחדש את ה-initramfs" },
        { en: "Disable systemd", he: "לכבות את systemd" }
      ],
      answer: 1,
      explain: { en: "Emergency mode on a failed mount is systemd refusing to continue without a required filesystem. nofail (and ideally x-systemd.device-timeout) makes data mounts optional for boot.", he: "emergency mode בגלל mount שנכשל זה systemd שמסרב להמשיך בלי filesystem שמוגדר כחובה. nofail (ורצוי גם x-systemd.device-timeout) הופך mounts של דאטה לאופציונליים ל-boot." }
    },
    {
      q: { en: "Which kernel parameter lets you reset a forgotten root password on RHEL without knowing any password?", he: "איזה פרמטר kernel מאפשר לאפס סיסמת root שנשכחה ב-RHEL בלי לדעת אף סיסמה?" },
      options: [
        { en: "systemd.unit=rescue.target", he: "systemd.unit=rescue.target" },
        { en: "systemd.unit=emergency.target", he: "systemd.unit=emergency.target" },
        { en: "rd.break", he: "rd.break" },
        { en: "console=ttyS0", he: "console=ttyS0" }
      ],
      answer: 2,
      explain: { en: "rescue and emergency targets both ask for the root password. rd.break stops in the initramfs shell before sulogin; you remount /sysroot rw, chroot, passwd, and touch /.autorelabel.", he: "גם rescue וגם emergency מבקשים סיסמת root. rd.break עוצר ב-shell של ה-initramfs לפני sulogin; עושים remount ל-/sysroot כ-rw, chroot, passwd, ו-touch /.autorelabel." }
    },
    {
      q: { en: "Mounting the broken root volume on a helper VM fails with a duplicate UUID error (XFS). Why and what's the fix?", he: "mount לדיסק ה-root השבור על VM עזר נכשל עם שגיאת duplicate UUID (XFS). למה ומה התיקון?" },
      options: [
        { en: "The disk is corrupted; run xfs_repair -L", he: "הדיסק פגום; להריץ xfs_repair -L" },
        { en: "Both VMs came from the same image so their root filesystems share a UUID; mount with -o nouuid", he: "שני ה-VMs נבנו מאותו image ולכן ל-root filesystems שלהם אותו UUID; לעשות mount עם -o nouuid" },
        { en: "The volume is in another AZ", he: "ה-volume ב-AZ אחר" },
        { en: "You must format it first", he: "צריך לפרמט אותו קודם" }
      ],
      answer: 1,
      explain: { en: "XFS refuses to mount two filesystems with the same UUID. -o nouuid skips the check. xfs_repair -L zeroes the log and can lose data — never your first move.", he: "XFS מסרב לעשות mount לשני filesystems עם אותו UUID. -o nouuid מדלג על הבדיקה. xfs_repair -L מאפס את ה-log ויכול לאבד דאטה — אף פעם לא המהלך הראשון." }
    }
  ],
  playground: "terminal",
  related: ["linux-systemd-logs", "linux-disks-storage", "vms", "linux-ssh-remote"]
});

/* ============================== LINUX HARDENING ============================== */
INFRA.lessons.push({
  id: "linux-hardening",
  track: "linux",
  order: 22,
  icon: "🛡️",
  level: 3,
  minutes: 18,
  title: { en: "Linux hardening: SSH, firewall, SELinux/AppArmor, auditing", he: "Hardening ללינוקס: SSH, firewall, SELinux/AppArmor, auditing" },
  tldr: {
    en: "Hardening is shrinking the attack surface layer by layer: keys-only SSH (or no SSH), default-deny firewall, SELinux/AppArmor left ON, auto security patches, least-privilege sudo, audit logs — measured against CIS, and ideally on an immutable minimal OS.",
    he: "Hardening זה לצמצם את משטח התקיפה שכבה אחרי שכבה: SSH עם מפתחות בלבד (או בלי SSH בכלל), firewall עם default-deny, SELinux/AppArmor נשארים דלוקים, עדכוני אבטחה אוטומטיים, sudo עם least privilege, לוגים של audit — נמדד מול CIS, ובאידיאל על OS מינימלי ו-immutable."
  },
  intro: {
    en: `<p>You start a new VM with a public IP and go to make coffee. When you come back, the SSH log already has hundreds of failed logins: root, admin, test, ubuntu. Nobody chose you. Scanners go over the whole internet all day, and your address was next.</p>
<p>No single setting makes a server safe. Hardening means adding layers, so that when one of them fails (a leaked key, a bug in nginx), the next one still stands in the way. Most of the layers are already installed on your machine, and some of them are turned off by the people who should be using them.</p>
<p>In this lesson we'll go through the layers from the outside in: SSH, the firewall, SELinux or AppArmor, auditing and patching. By the end you'll know what to do on a fresh server, how to measure the result, and why the best answer may be a server that nobody logs in to.</p>`,
    he: `<p>אתה מרים VM חדש עם IP ציבורי והולך להכין קפה. כשאתה חוזר, בלוג של SSH כבר יש מאות ניסיונות כניסה שנכשלו: root, admin, test, ubuntu. אף אחד לא בחר דווקא בך. סורקים עוברים על כל האינטרנט כל היום, והכתובת שלך הייתה הבאה בתור.</p>
<p>אין הגדרה אחת שהופכת שרת לבטוח. hardening פירושו להוסיף שכבות, כך שכשאחת מהן נופלת (מפתח שדלף, באג ב-nginx), הבאה עדיין עומדת בדרך. רוב השכבות כבר מותקנות על המכונה שלך, וחלק מהן מכובות על ידי מי שאמור להשתמש בהן.</p>
<p>בשיעור הזה נעבור על השכבות מבחוץ פנימה: SSH, ה-firewall, ה-SELinux או AppArmor, ה-auditing והעדכונים. בסוף תדע מה לעשות על שרת חדש, איך למדוד את התוצאה, ולמה התשובה הטובה ביותר היא אולי שרת שאף אחד לא מתחבר אליו.</p>`
  },
  analogy: {
    en: "A hardened server is a bank branch, not a single big lock. A guarded entrance that only accepts badges (SSH keys), a door policy of 'closed unless listed' (default-deny firewall), staff who can only enter their own rooms even with a valid badge (SELinux/AppArmor), cameras recording who opened the vault (auditd), a guard who bans someone after 5 wrong badges (fail2ban), and the best branches have no back door at all (no SSH, immutable OS).",
    he: "שרת מוקשח הוא סניף בנק, לא מנעול גדול אחד. כניסה מאובטחת שמקבלת רק תגים (מפתחות SSH), מדיניות דלת של 'סגור אלא אם ברשימה' (firewall עם default-deny), עובדים שיכולים להיכנס רק לחדרים שלהם גם עם תג תקף (SELinux/AppArmor), מצלמות שמתעדות מי פתח את הכספת (auditd), שומר שחוסם מישהו אחרי 5 תגים שגויים (fail2ban), ובסניפים הכי טובים — אין דלת אחורית בכלל (בלי SSH, OS immutable)."
  },
  sections: [
    {
      h: { en: "The front door: SSH with keys only, or no SSH", he: "דלת הכניסה: SSH עם מפתחות בלבד, או בלי SSH" },
      body: {
        en: `<p>A port 22 that faces the internet gets thousands of password guesses per day, starting within minutes of the boot. The answer is to have no passwords to guess. Put your policy in a drop-in file, so that a package upgrade doesn't overwrite it:</p>
<pre>$ sudo tee /etc/ssh/sshd_config.d/10-hardening.conf &lt;&lt;'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowGroups ssh-users
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
AllowAgentForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
EOF
$ sudo sshd -t &amp;&amp; sudo systemctl reload ssh     # sshd on RHEL
$ sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication'
permitrootlogin no
passwordauthentication no</pre>
<p>Three lines do most of the work: no root login, no passwords, and only members of <code>ssh-users</code> may enter. <code>sshd -t</code> checks the syntax before the reload. <code>sshd -T</code> prints the configuration that's really in effect, after all the files were merged, and that's the only output to trust.</p>
<p>For the keys themselves, prefer <strong>ed25519</strong>. For a fleet, use <strong>SSH certificates</strong>, which are short-lived and signed by a CA (<code>TrustedUserCAKeys</code>), instead of copying public keys to every server.</p>
<p>Better still, remove inbound SSH completely. <strong>AWS SSM Session Manager</strong>, <strong>GCP IAP TCP forwarding</strong> and <strong>Azure Bastion</strong> authenticate through IAM and log every session, while port 22 stays closed.</p>
<blockquote>⚠️ Production tip: keep your current session open. Test the new config with <code>sshd -t</code> and with a <em>second</em> login before you close it. Locking yourself out of a VM is how you end up in the boot-rescue lesson.</blockquote>
<p>SSH is only one door. What else is open?</p>`,
        he: `<p>פורט 22 שפונה לאינטרנט מקבל אלפי ניחושי סיסמה ביום, תוך דקות מה-boot. התשובה היא שלא יהיו סיסמאות לנחש. שים את המדיניות בקובץ drop-in, כדי שעדכון חבילה לא ידרוס אותה:</p>
<pre>$ sudo tee /etc/ssh/sshd_config.d/10-hardening.conf &lt;&lt;'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowGroups ssh-users
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
AllowAgentForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
EOF
$ sudo sshd -t &amp;&amp; sudo systemctl reload ssh     # sshd on RHEL
$ sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication'
permitrootlogin no
passwordauthentication no</pre>
<p>שלוש שורות עושות את רוב העבודה: בלי login של root, בלי סיסמאות, ורק חברים בקבוצת <code>ssh-users</code> נכנסים. הפקודה <code>sshd -t</code> בודקת את ה-syntax לפני ה-reload. לעומתה <code>sshd -T</code> מדפיסה את ה-config שבאמת בתוקף, אחרי שכל הקבצים אוחדו, וזה הפלט היחיד שכדאי לסמוך עליו.</p>
<p>למפתחות עצמם, העדף <strong>ed25519</strong>. לצי של שרתים, השתמש ב-<strong>SSH certificates</strong>, קצרי חיים וחתומים על ידי CA (<code>TrustedUserCAKeys</code>), במקום להעתיק public keys לכל שרת.</p>
<p>עוד יותר טוב הוא להסיר לגמרי SSH נכנס. <strong>AWS SSM Session Manager</strong>, <strong>GCP IAP TCP forwarding</strong> ו-<strong>Azure Bastion</strong> מאמתים דרך IAM ורושמים כל session, ופורט 22 נשאר סגור.</p>
<blockquote>⚠️ טיפ לפרודקשן: השאר את ה-session הנוכחי פתוח. בדוק את ה-config החדש עם <code>sshd -t</code> ועם login <em>שני</em> לפני שאתה סוגר אותו. לנעול את עצמך מחוץ ל-VM זו הדרך להגיע לשיעור על boot rescue.</blockquote>
<p>SSH הוא רק דלת אחת. מה עוד פתוח?</p>`
      }
    },
    {
      h: { en: "Closed unless listed: the host firewall", he: "סגור אלא אם ברשימה: ה-firewall על ה-host" },
      body: {
        en: `<p>Before you write a single rule, see what's really listening, with <code>ss -tulpn</code>. Every listener that you can remove is better than a rule that blocks it.</p>
<p>In the cloud, security groups already filter traffic at the hypervisor. A firewall on the host is defense in depth, and on bare metal it's the only filter. Modern Linux uses <strong>nftables</strong>, and the iptables commands are often a compatibility layer on top of it. <code>ufw</code> (Ubuntu) and <code>firewalld</code> (RHEL) are friendlier front-ends.</p>
<p>The same policy, "drop everything except what's listed", in all three:</p>
<pre>$ cat /etc/nftables.conf
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    ct state invalid drop
    iif "lo" accept
    ip protocol icmp accept
    meta l4proto ipv6-icmp accept
    tcp dport 22 ip saddr 10.0.0.0/8 accept        # SSH only from the VPC
    tcp dport { 80, 443 } accept
    counter limit rate 5/minute log prefix "nft-drop: "
  }
}
$ sudo nft -c -f /etc/nftables.conf &amp;&amp; sudo systemctl enable --now nftables

# ufw equivalent
$ sudo ufw default deny incoming &amp;&amp; sudo ufw default allow outgoing
$ sudo ufw allow from 10.0.0.0/8 to any port 22 proto tcp
$ sudo ufw allow 443/tcp &amp;&amp; sudo ufw enable
# firewalld equivalent
$ sudo firewall-cmd --permanent --add-service=https
$ sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/8 service name=ssh accept'
$ sudo firewall-cmd --permanent --remove-service=ssh &amp;&amp; sudo firewall-cmd --reload</pre>
<p>The key is <code>policy drop</code> in the first lines: a packet that matches no rule is dropped. The <code>established,related</code> rule lets the answers to your own connections come back. SSH is accepted only from <code>10.0.0.0/8</code>, which is the internal network, while 80 and 443 are open to all. <code>nft -c</code> checks the file without loading it.</p>
<blockquote>💡 Real world: Docker inserts its own nat/filter rules for published ports (<code>-p 8080:80</code>), and they're evaluated before ufw's chains. A port that you "blocked" is still reachable from the internet. Bind to <code>127.0.0.1:8080:80</code>, or filter in the <code>DOCKER-USER</code> chain.</blockquote>
<p>But port 443 has to stay open. What if the attacker comes in through nginx itself?</p>`,
        he: `<p>לפני שאתה כותב חוק אחד, בדוק מה באמת מאזין, עם <code>ss -tulpn</code>. כל listener שאפשר להסיר עדיף על חוק שחוסם אותו.</p>
<p>בענן, security groups כבר מסננים תעבורה ברמת ה-hypervisor. ה-firewall על ה-host הוא defense in depth, וב-bare metal הוא המסנן היחיד. לינוקס מודרני משתמש ב-<strong>nftables</strong>, ופקודות iptables הן לרוב שכבת תאימות מעליו. <code>ufw</code> (ב-Ubuntu) ו-<code>firewalld</code> (ב-RHEL) הם ממשקים ידידותיים יותר.</p>
<p>אותה מדיניות, "חסום הכול חוץ ממה שברשימה", בשלושתם:</p>
<pre>$ cat /etc/nftables.conf
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    ct state invalid drop
    iif "lo" accept
    ip protocol icmp accept
    meta l4proto ipv6-icmp accept
    tcp dport 22 ip saddr 10.0.0.0/8 accept        # SSH only from the VPC
    tcp dport { 80, 443 } accept
    counter limit rate 5/minute log prefix "nft-drop: "
  }
}
$ sudo nft -c -f /etc/nftables.conf &amp;&amp; sudo systemctl enable --now nftables

# ufw equivalent
$ sudo ufw default deny incoming &amp;&amp; sudo ufw default allow outgoing
$ sudo ufw allow from 10.0.0.0/8 to any port 22 proto tcp
$ sudo ufw allow 443/tcp &amp;&amp; sudo ufw enable
# firewalld equivalent
$ sudo firewall-cmd --permanent --add-service=https
$ sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/8 service name=ssh accept'
$ sudo firewall-cmd --permanent --remove-service=ssh &amp;&amp; sudo firewall-cmd --reload</pre>
<p>המפתח הוא <code>policy drop</code> בשורות הראשונות: packet שלא מתאים לאף חוק נזרק. החוק <code>established,related</code> נותן לתשובות של החיבורים שלך לחזור. SSH מתקבל רק מ-<code>10.0.0.0/8</code>, כלומר מהרשת הפנימית, ופורטים 80 ו-443 פתוחים לכולם. הפקודה <code>nft -c</code> בודקת את הקובץ בלי לטעון אותו.</p>
<blockquote>💡 מהשטח: Docker מכניס חוקי nat/filter משלו לפורטים שעושים להם publish (<code>-p 8080:80</code>), והם נבדקים לפני ה-chains של ufw. פורט ש"חסמת" עדיין נגיש מהאינטרנט. עשה bind ל-<code>127.0.0.1:8080:80</code>, או סנן ב-chain של <code>DOCKER-USER</code>.</blockquote>
<p>אבל פורט 443 חייב להישאר פתוח. מה אם התוקף נכנס דרך nginx עצמו?</p>`
      }
    },
    {
      h: { en: "SELinux and AppArmor: read the denial, don't turn it off", he: "SELinux ו-AppArmor: קרא את ה-denial, אל תכבה" },
      body: {
        en: `<p>This is the layer for exactly that case. SELinux and AppArmor are <strong>Mandatory Access Control</strong>: even a process that runs as root can do only what its policy allows. If someone exploits nginx, it still can't read <code>/etc/shadow</code> or open outbound connections, whatever the Unix permissions say.</p>
<table>
<tr><th></th><th>SELinux (RHEL, Fedora, Amazon Linux, Android)</th><th>AppArmor (Ubuntu, Debian, SUSE)</th></tr>
<tr><td>Model</td><td>Labels on every file/process/port (<code>httpd_t</code>, <code>httpd_sys_content_t</code>)</td><td>Path-based profiles per program</td></tr>
<tr><td>Modes</td><td>enforcing / permissive / disabled</td><td>enforce / complain per profile</td></tr>
<tr><td>Status</td><td><code>getenforce</code>, <code>sestatus</code></td><td><code>aa-status</code></td></tr>
<tr><td>Denials in</td><td><code>/var/log/audit/audit.log</code> (type=AVC)</td><td>journal / dmesg (<code>apparmor="DENIED"</code>)</td></tr>
</table>
<p>Many people meet SELinux through the same small puzzle. You move the web root to <code>/srv/www</code>, the permissions look right, and nginx returns 403. Don't guess, ask for the denial:</p>
<pre>$ sudo ausearch -m AVC -ts recent
type=AVC msg=audit(1731580000.123:812): avc:  denied  { read } for  pid=2211 comm="nginx"
  name="index.html" scontext=system_u:system_r:httpd_t:s0
  tcontext=unconfined_u:object_r:var_t:s0 tclass=file permissive=0
$ sudo ausearch -m AVC -ts recent | audit2why
  Was caused by: Missing type enforcement (TE) allow rule.
$ ls -Z /srv/www/index.html
unconfined_u:object_r:var_t:s0 /srv/www/index.html        # wrong label
# Fix the LABEL, persistently:
$ sudo semanage fcontext -a -t httpd_sys_content_t "/srv/www(/.*)?"
$ sudo restorecon -Rv /srv/www
# App must call an upstream? There's a boolean for that:
$ sudo setsebool -P httpd_can_network_connect on</pre>
<p>Read the first denial slowly. A process of type <code>httpd_t</code> tried to <code>read</code> a file of type <code>var_t</code>, and that isn't allowed. The file just carries the wrong label. <code>semanage fcontext</code> records the correct label for this path, and <code>restorecon</code> applies it to the files. If the problem is a known behaviour, like calling an upstream, there's often a boolean for it.</p>
<p>Try the fixes from the narrowest to the widest: <code>restorecon</code> (a wrong label, for example after <code>mv</code>) → <code>semanage fcontext</code> or <code>semanage port</code> → <code>setsebool</code> → and only then a custom module with <code>audit2allow -M</code>, reviewed like code. If you need time to debug one service, <code>semanage permissive -a httpd_t</code> relaxes only that domain and not the whole machine.</p>
<blockquote>⚠️ Production tip: <code>setenforce 0</code> "to make it work" is the Linux version of disconnecting the smoke detector because the toast set it off. Real container escapes were blocked by SELinux on hosts that kept it enforcing.</blockquote>
<p>These layers block. You also need to know what happened, and to keep the layers up to date.</p>`,
        he: `<p>זו השכבה בדיוק למקרה הזה. SELinux ו-AppArmor הם <strong>Mandatory Access Control</strong>: גם תהליך שרץ כ-root יכול לעשות רק מה שה-policy שלו מתירה. אם מישהו פרץ ל-nginx, הוא עדיין לא יכול לקרוא את <code>/etc/shadow</code> או לפתוח חיבורים החוצה, בלי קשר להרשאות Unix.</p>
<table>
<tr><th></th><th>SELinux (RHEL, Fedora, Amazon Linux, Android)</th><th>AppArmor (Ubuntu, Debian, SUSE)</th></tr>
<tr><td>מודל</td><td>Labels על כל קובץ/תהליך/פורט (<code>httpd_t</code>, <code>httpd_sys_content_t</code>)</td><td>Profiles מבוססי path לכל תוכנה</td></tr>
<tr><td>מצבים</td><td>enforcing / permissive / disabled</td><td>enforce / complain לכל profile</td></tr>
<tr><td>סטטוס</td><td><code>getenforce</code>, <code>sestatus</code></td><td><code>aa-status</code></td></tr>
<tr><td>Denials ב-</td><td><code>/var/log/audit/audit.log</code> (type=AVC)</td><td>journal / dmesg (<code>apparmor="DENIED"</code>)</td></tr>
</table>
<p>הרבה אנשים פוגשים את SELinux דרך אותה חידה קטנה. אתה מעביר את ה-web root ל-<code>/srv/www</code>, ההרשאות נראות תקינות, ו-nginx מחזיר 403. אל תנחש, בקש לראות את ה-denial:</p>
<pre>$ sudo ausearch -m AVC -ts recent
type=AVC msg=audit(1731580000.123:812): avc:  denied  { read } for  pid=2211 comm="nginx"
  name="index.html" scontext=system_u:system_r:httpd_t:s0
  tcontext=unconfined_u:object_r:var_t:s0 tclass=file permissive=0
$ sudo ausearch -m AVC -ts recent | audit2why
  Was caused by: Missing type enforcement (TE) allow rule.
$ ls -Z /srv/www/index.html
unconfined_u:object_r:var_t:s0 /srv/www/index.html        # wrong label
# Fix the LABEL, persistently:
$ sudo semanage fcontext -a -t httpd_sys_content_t "/srv/www(/.*)?"
$ sudo restorecon -Rv /srv/www
# App must call an upstream? There's a boolean for that:
$ sudo setsebool -P httpd_can_network_connect on</pre>
<p>קרא לאט את ה-denial הראשון. תהליך מסוג <code>httpd_t</code> ניסה לעשות <code>read</code> לקובץ מסוג <code>var_t</code>, וזה אסור. לקובץ פשוט יש label שגוי. <code>semanage fcontext</code> רושם את ה-label הנכון לנתיב הזה, ו-<code>restorecon</code> מחיל אותו על הקבצים. אם מדובר בהתנהגות מוכרת, כמו פנייה ל-upstream, יש לה לעתים קרובות boolean מוכן.</p>
<p>נסה את התיקונים מהצר לרחב: <code>restorecon</code> (label שגוי, למשל אחרי <code>mv</code>) ← <code>semanage fcontext</code> או <code>semanage port</code> ← <code>setsebool</code> ← ורק אז module מותאם עם <code>audit2allow -M</code>, שעובר review כמו קוד. אם אתה צריך זמן לדבג שירות אחד, <code>semanage permissive -a httpd_t</code> משחרר רק את ה-domain הזה ולא את כל המכונה.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>setenforce 0</code> "כדי שזה יעבוד" הוא הגרסה הלינוקסית של לנתק את גלאי העשן כי הטוסט הפעיל אותו. בריחות אמיתיות מקונטיינרים נחסמו על ידי SELinux, בשרתים שהשאירו אותו ב-enforcing.</blockquote>
<p>השכבות האלה חוסמות. צריך גם לדעת מה קרה, ולשמור על השכבות מעודכנות.</p>`
      }
    },
    {
      h: { en: "The daily routine: auditing, bans, patches and narrow sudo", he: "השגרה: auditing, חסימות, עדכונים ו-sudo צר" },
      body: {
        en: `<p>Four tools cover the routine. Here are their configurations, one after the other:</p>
<pre># auditd: who touched what (kernel-level, survives log tampering by apps)
$ cat /etc/audit/rules.d/50-identity.rules
-w /etc/passwd -p wa -k identity
-w /etc/sudoers -p wa -k sudoers
-w /etc/sudoers.d/ -p wa -k sudoers
-a always,exit -F arch=b64 -S execve -F euid=0 -F auid&gt;=1000 -F auid!=4294967295 -k root-cmds
$ sudo augenrules --load
$ sudo ausearch -k sudoers -i | tail -5

# fail2ban: ban IPs after repeated failures
$ cat /etc/fail2ban/jail.local
[sshd]
enabled  = true
maxretry = 5
findtime = 10m
bantime  = 1h
$ sudo fail2ban-client status sshd

# Automatic security updates
$ sudo apt install unattended-upgrades &amp;&amp; sudo dpkg-reconfigure -plow unattended-upgrades
$ sudo dnf install dnf-automatic &amp;&amp; sudo systemctl enable --now dnf-automatic-install.timer
$ needs-restarting -r   # RHEL: reboot needed for new kernel/glibc?

# Least-privilege sudo: exact commands, validated with visudo
$ sudo visudo -f /etc/sudoers.d/deploy
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart api.service, /usr/bin/journalctl -u api.service
$ sudo visudo -c</pre>
<p>The <strong>auditd</strong> rules record two things: writes to the files that define users and sudo, and every command that a real person ran as root (<code>auid&gt;=1000</code> is the user who logged in, even after sudo). The events come from the kernel, so an application can't tamper with them. The key after <code>-k</code> is what you search by later.</p>
<p>The other tools need some judgment:</p>
<ul>
<li><strong>fail2ban</strong> reduces noise. If SSH accepts only keys, the real protection is already there. It's worth more for web logins and mail.</li>
<li><strong>Patching</strong> isn't done when the package is installed. A new kernel or glibc isn't active until a reboot, or a livepatch (Ubuntu Pro Livepatch, kpatch). Track "reboot required" as a metric.</li>
<li><strong>sudo</strong> rules should allow exact commands. Never grant editors, pagers, <code>find</code>, <code>tar</code> or interpreters, because each can open a root shell (<code>vim</code> → <code>:!sh</code>). Check GTFOBins before you allow a binary.</li>
<li><strong>File integrity</strong>: AIDE builds a database of hashes of the system files (<code>aide --init</code>) and reports changes (<code>aide --check</code>). Run it from cron, and it tells you when someone replaced <code>/usr/bin/ssh</code>.</li>
<li><strong>Minimal packages</strong>: no compilers, no telnet/ftp, no daemons that nobody uses. Count them with <code>dnf list installed | wc -l</code>. Every package is a CVE you'll have to patch one day.</li>
</ul>
<p>That's a long list to do by hand, on every server. How do you know that you didn't miss anything?</p>`,
        he: `<p>ארבעה כלים מכסים את השגרה. הנה ה-configs שלהם, אחד אחרי השני:</p>
<pre># auditd: who touched what (kernel-level, survives log tampering by apps)
$ cat /etc/audit/rules.d/50-identity.rules
-w /etc/passwd -p wa -k identity
-w /etc/sudoers -p wa -k sudoers
-w /etc/sudoers.d/ -p wa -k sudoers
-a always,exit -F arch=b64 -S execve -F euid=0 -F auid&gt;=1000 -F auid!=4294967295 -k root-cmds
$ sudo augenrules --load
$ sudo ausearch -k sudoers -i | tail -5

# fail2ban: ban IPs after repeated failures
$ cat /etc/fail2ban/jail.local
[sshd]
enabled  = true
maxretry = 5
findtime = 10m
bantime  = 1h
$ sudo fail2ban-client status sshd

# Automatic security updates
$ sudo apt install unattended-upgrades &amp;&amp; sudo dpkg-reconfigure -plow unattended-upgrades
$ sudo dnf install dnf-automatic &amp;&amp; sudo systemctl enable --now dnf-automatic-install.timer
$ needs-restarting -r   # RHEL: reboot needed for new kernel/glibc?

# Least-privilege sudo: exact commands, validated with visudo
$ sudo visudo -f /etc/sudoers.d/deploy
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart api.service, /usr/bin/journalctl -u api.service
$ sudo visudo -c</pre>
<p>החוקים של <strong>auditd</strong> רושמים שני דברים: כתיבות לקבצים שמגדירים משתמשים ו-sudo, וכל פקודה שאדם אמיתי הריץ כ-root (<code>auid&gt;=1000</code> הוא המשתמש שהתחבר, גם אחרי sudo). האירועים מגיעים מה-kernel, ולכן אפליקציה לא יכולה לזייף אותם. לפי המפתח שאחרי <code>-k</code> מחפשים אותם אחר כך.</p>
<p>שאר הכלים דורשים קצת שיקול דעת:</p>
<ul>
<li><strong>fail2ban</strong> מפחית רעש. אם SSH מקבל רק מפתחות, ההגנה האמיתית כבר שם. הוא שווה יותר ל-logins של אתרים ולמייל.</li>
<li><strong>Patching</strong> לא נגמר כשהחבילה הותקנה. kernel או glibc חדשים לא פעילים עד reboot, או livepatch (Ubuntu Pro Livepatch, kpatch). עקוב אחרי "reboot required" כמטריקה.</li>
<li><strong>חוקי sudo</strong> צריכים לאשר פקודות מדויקות. אף פעם אל תיתן עורכים, pagers, <code>find</code>, <code>tar</code> או interpreters, כי כל אחד מהם יכול לפתוח shell של root (<code>vim</code> ← <code>:!sh</code>). בדוק ב-GTFOBins לפני שאתה מאשר binary.</li>
<li><strong>File integrity</strong>: הכלי AIDE בונה מסד hashes של קבצי המערכת (<code>aide --init</code>) ומדווח על שינויים (<code>aide --check</code>). הרץ אותו מ-cron, והוא יגיד לך כשמישהו החליף את <code>/usr/bin/ssh</code>.</li>
<li><strong>מינימום חבילות</strong>: בלי compilers, בלי telnet/ftp, בלי daemons שאף אחד לא משתמש בהם. ספור אותן עם <code>dnf list installed | wc -l</code>. כל חבילה היא CVE שתצטרך יום אחד לעשות לו patch.</li>
</ul>
<p>זו רשימה ארוכה לביצוע ידני, על כל שרת. איך תדע שלא פספסת משהו?</p>`
      }
    },
    {
      h: { en: "Measure it, and then ask why anyone logs in at all", he: "למדוד, ואז לשאול למה בכלל מתחברים" },
      body: {
        en: `<p><strong>CIS Benchmarks</strong> are agreed hardening checklists for each OS. Level 1 is a safe baseline, and Level 2 is stricter and may break things. Auditors ask for them (SOC 2, PCI). Nobody applies 300 controls by hand, so use CIS-hardened images from the AWS/Azure/GCP marketplaces, Ansible roles, or OpenSCAP. To find out where you stand:</p>
<pre>$ sudo lynis audit system --quick
  Hardening index : 64 [############        ]
  Tests performed : 262
  Suggestions (38):
  * Disable root login via SSH [SSH-7408]
  * Install a file integrity tool [FINT-4350]
$ sudo oscap xccdf eval --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \\
    --report /tmp/cis.html /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml</pre>
<p>Lynis gives a score (64 here) and, more usefully, a list of what to fix, starting with the root login we closed in the first section. OpenSCAP checks the machine against the CIS profile and writes a report that you can hand to an auditor.</p>
<p>There's also a completely different approach: <strong>don't harden a general-purpose OS, run one with nothing to harden.</strong></p>
<table>
<tr><th>OS</th><th>Idea</th></tr>
<tr><td><strong>Bottlerocket</strong> (AWS)</td><td>Container-only host. Read-only root verified by dm-verity, A/B partition atomic updates, no SSH and no package manager by default — access via an admin container through SSM. SELinux enforcing.</td></tr>
<tr><td><strong>Talos Linux</strong></td><td>Kubernetes-only. No SSH, no shell at all — managed entirely through a gRPC API (<code>talosctl</code>). Config is a YAML document.</td></tr>
<tr><td><strong>Flatcar Container Linux</strong></td><td>CoreOS successor. Immutable <code>/usr</code>, A/B auto-updates, provisioned by Ignition on first boot.</td></tr>
</table>
<p>Fewer binaries mean fewer CVEs. Nothing can be changed by hand, so there's no configuration drift. And an attacker who gets in finds no shell, no curl and no package manager. You replace the nodes instead of patching them.</p>
<blockquote>💡 Real world: the most effective hardening program that most teams can run is "golden image + IaC + no SSH + replace weekly". Every node is freshly patched and identical, and drift can't accumulate because nothing lives long enough.</blockquote>
<p>Think again about the VM from the beginning. With keys only, or with port 22 closed, those hundreds of guesses are just noise. If something does get in through the application, SELinux holds it in place, and auditd tells you about it.</p>
<p>Remember: remove what you don't need, close the rest by default, and never turn a layer off to make an error go away. Continue to <a href="#/lesson/linux-permissions-users">permissions and users</a> for the base of all this, or to <a href="#/lesson/container-security">container security</a> to apply the same thinking to images.</p>`,
        he: `<p><strong>CIS Benchmarks</strong> הם רשימות hardening מוסכמות לכל OS. ב-Level 1 יש בסיס בטוח, ו-Level 2 קפדני יותר ועלול לשבור דברים. אודיטורים מבקשים אותם (SOC 2, PCI). אף אחד לא מחיל 300 בקרות ביד, ולכן השתמש ב-images מוקשחים לפי CIS מה-marketplaces של AWS/Azure/GCP, ב-Ansible roles או ב-OpenSCAP. כדי לדעת איפה אתה עומד:</p>
<pre>$ sudo lynis audit system --quick
  Hardening index : 64 [############        ]
  Tests performed : 262
  Suggestions (38):
  * Disable root login via SSH [SSH-7408]
  * Install a file integrity tool [FINT-4350]
$ sudo oscap xccdf eval --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \\
    --report /tmp/cis.html /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml</pre>
<p>Lynis נותן ציון (כאן 64), וחשוב מזה, רשימה של מה לתקן, שמתחילה ב-login של root שסגרנו בסעיף הראשון. OpenSCAP בודק את המכונה מול ה-profile של CIS וכותב דוח שאפשר לתת לאודיטור.</p>
<p>יש גם גישה אחרת לגמרי: <strong>לא להקשיח OS כללי, אלא להריץ OS שאין בו מה להקשיח.</strong></p>
<table>
<tr><th>OS</th><th>הרעיון</th></tr>
<tr><td><strong>Bottlerocket</strong> (AWS)</td><td>host לקונטיינרים בלבד. root לקריאה בלבד שמאומת ע"י dm-verity, עדכונים אטומיים עם מחיצות A/B, בלי SSH ובלי package manager כברירת מחדל — גישה דרך admin container ב-SSM. SELinux ב-enforcing.</td></tr>
<tr><td><strong>Talos Linux</strong></td><td>Kubernetes בלבד. בלי SSH, בלי shell בכלל — מנוהל כולו דרך gRPC API (<code>talosctl</code>). ה-config הוא מסמך YAML.</td></tr>
<tr><td><strong>Flatcar Container Linux</strong></td><td>היורש של CoreOS. <code>/usr</code> immutable, עדכונים אוטומטיים A/B, provisioning עם Ignition ב-boot הראשון.</td></tr>
</table>
<p>פחות binaries פירושם פחות CVEs. אי אפשר לשנות כלום ביד, ולכן אין configuration drift. ותוקף שנכנס לא מוצא shell, לא curl ולא package manager. מחליפים את ה-nodes במקום לעשות להם patch.</p>
<blockquote>💡 מהשטח: תוכנית ה-hardening הכי אפקטיבית שרוב הצוותים יכולים להריץ היא "golden image + IaC + בלי SSH + החלפה שבועית". כל node מעודכן וזהה לאחרים, ו-drift לא מצטבר כי שום דבר לא חי מספיק זמן.</blockquote>
<p>חשוב שוב על ה-VM מההתחלה. עם מפתחות בלבד, או עם פורט 22 סגור, מאות הניחושים האלה הם סתם רעש. אם משהו בכל זאת נכנס דרך האפליקציה, SELinux מחזיק אותו במקום, ו-auditd מספר לך על זה.</p>
<p>זכור: הסר מה שלא צריך, סגור את השאר כברירת מחדל, ואף פעם אל תכבה שכבה כדי ששגיאה תיעלם. המשך לשיעור על <a href="#/lesson/linux-permissions-users">הרשאות ומשתמשים</a>, שהוא הבסיס לכל זה, או לשיעור על <a href="#/lesson/container-security">אבטחת קונטיינרים</a>, שמחיל את אותה חשיבה על images.</p>`
      }
    }
  ],
  diagram: "internet\n   |\n[cloud SG / NACL]          <- only 443 open, 22 closed (SSM / IAP / Bastion instead)\n   |\n[host firewall: nftables policy drop]\n   |\n[sshd: keys only, no root, AllowGroups]   [fail2ban]\n   |\n[process: nginx as user 'www-data']\n   |\n[SELinux / AppArmor: httpd_t may read httpd_sys_content_t only]\n   |\n[auditd: execve as root, writes to /etc/sudoers -> SIEM]\n\nmeasure: Lynis / OpenSCAP vs CIS L1     endgame: Bottlerocket / Talos / Flatcar (no shell, read-only root)",
  handsOn: [
    { cmd: "sudo sshd -T | grep -Ei 'permitrootlogin|passwordauthentication|pubkeyauthentication|allowgroups'", what: { en: "Print the effective SSH server config (after all drop-ins) for the settings that matter.", he: "להדפיס את ה-config האפקטיבי של שרת ה-SSH (אחרי כל ה-drop-ins) להגדרות החשובות." } },
    { cmd: "sudo ss -tulpn", what: { en: "List every listening port and the process behind it — the attack surface before any firewall.", he: "להציג כל פורט שמאזין ואת התהליך שמאחוריו — משטח התקיפה לפני כל firewall." } },
    { cmd: "getenforce 2>/dev/null || sudo aa-status | head -5", what: { en: "Check whether SELinux or AppArmor is active and in which mode.", he: "לבדוק אם SELinux או AppArmor פעילים ובאיזה מצב." } },
    { cmd: "sudo ausearch -m AVC -ts today | audit2why", what: { en: "Explain today's SELinux denials instead of guessing (RHEL family).", he: "להסביר את ה-denials של SELinux מהיום במקום לנחש (משפחת RHEL)." } },
    { cmd: "sudo lynis audit system --quick | tail -30", what: { en: "Run a quick hardening audit and read the top suggestions and the hardening index.", he: "להריץ audit מהיר של hardening ולקרוא את ההמלצות המובילות ואת ה-hardening index." } }
  ],
  mnemonic: {
    en: "Keys, Walls, Labels, Cameras, Patches — and the best door is no door (no SSH, immutable OS).",
    he: "מפתחות, חומות, labels, מצלמות, patches — והדלת הכי טובה היא שאין דלת (בלי SSH, OS immutable)."
  },
  pitfalls: [
    { en: "Running setenforce 0 or disabling AppArmor to 'fix' a 403 — the real fix is usually one restorecon or semanage command found via ausearch | audit2why.", he: "להריץ setenforce 0 או לכבות AppArmor כדי 'לתקן' 403 — התיקון האמיתי הוא לרוב פקודת restorecon או semanage אחת שמוצאים עם ausearch | audit2why." },
    { en: "Editing /etc/ssh/sshd_config and reloading without sshd -t and a second test session — one typo and you're locked out.", he: "לערוך את /etc/ssh/sshd_config ולעשות reload בלי sshd -t ובלי session בדיקה שני — שגיאת הקלדה אחת ואתה נעול בחוץ." },
    { en: "Trusting ufw to block Docker-published ports — Docker's iptables rules bypass ufw chains. Bind to 127.0.0.1 or use DOCKER-USER.", he: "לסמוך על ufw שיחסום פורטים ש-Docker עושה להם publish — חוקי ה-iptables של Docker עוקפים את ה-chains של ufw. תעשה bind ל-127.0.0.1 או תשתמש ב-DOCKER-USER." },
    { en: "Granting sudo for vim, less, find or python 'just for that one task' — each can spawn a root shell. Allow exact commands with exact arguments.", he: "לתת sudo ל-vim, less, find או python 'רק בשביל המשימה הזו' — כל אחד מהם יכול לפתוח shell של root. תאשר פקודות מדויקות עם ארגומנטים מדויקים." }
  ],
  interview: [
    {
      q: { en: "You're handed a fresh Linux VM that will face the internet. What are your first hardening steps?", he: "קיבלת VM לינוקס חדש שיהיה חשוף לאינטרנט. מה צעדי ה-hardening הראשונים שלך?" },
      a: { en: "Patch and enable automatic security updates; SSH keys-only, no root login, restricted to a group — or close 22 and use SSM/IAP; default-deny firewall at the cloud SG and host level, open only what's needed; check ss -tulpn and remove unneeded services/packages; keep SELinux/AppArmor enforcing; least-privilege sudo; auditd + ship logs off-box; then scan with Lynis/OpenSCAP against CIS L1. Ideally all of this lives in the golden image, not done by hand.", he: "patch והפעלת עדכוני אבטחה אוטומטיים; SSH עם מפתחות בלבד, בלי root, מוגבל לקבוצה — או לסגור את 22 ולהשתמש ב-SSM/IAP; firewall עם default-deny ברמת ה-SG בענן וברמת ה-host, לפתוח רק מה שצריך; לבדוק ss -tulpn ולהסיר שירותים/חבילות מיותרים; להשאיר SELinux/AppArmor ב-enforcing; sudo עם least privilege; auditd + לשלוח לוגים מחוץ למכונה; ואז סריקה עם Lynis/OpenSCAP מול CIS L1. באידיאל כל זה חי ב-golden image, לא נעשה ביד." }
    },
    {
      q: { en: "A developer says 'SELinux is breaking my app, I'm disabling it'. How do you respond?", he: "מפתח אומר 'SELinux שובר לי את האפליקציה, אני מכבה אותו'. מה אתה עונה?" },
      a: { en: "Let's read the denial: ausearch -m AVC -ts recent | audit2why. Usually it's a wrong file label (restorecon / semanage fcontext), a non-standard port (semanage port -a -t http_port_t -p tcp 8081), or a boolean (httpd_can_network_connect). If we need time, make only that domain permissive (semanage permissive -a httpd_t) — never the whole host. Disabling it removes the layer that contains an exploited process.", he: "בוא נקרא את ה-denial: ausearch -m AVC -ts recent | audit2why. לרוב זה label שגוי על קובץ (restorecon / semanage fcontext), פורט לא סטנדרטי (semanage port -a -t http_port_t -p tcp 8081), או boolean (httpd_can_network_connect). אם צריך זמן, הופכים רק את ה-domain הזה ל-permissive (semanage permissive -a httpd_t) — אף פעם לא את כל ה-host. לכבות אותו מסיר את השכבה שבולמת תהליך שנפרץ." }
    }
  ],
  quiz: [
    {
      q: { en: "nginx returns 403 after you moved the web root to /srv/www. Permissions are 755/644. SELinux is enforcing. Best fix?", he: "nginx מחזיר 403 אחרי שהעברת את ה-web root ל-/srv/www. ההרשאות 755/644. SELinux ב-enforcing. מה התיקון הכי טוב?" },
      options: [
        { en: "setenforce 0", he: "setenforce 0" },
        { en: "chmod -R 777 /srv/www", he: "chmod -R 777 /srv/www" },
        { en: "semanage fcontext -a -t httpd_sys_content_t \"/srv/www(/.*)?\" then restorecon -Rv /srv/www", he: "semanage fcontext -a -t httpd_sys_content_t \"/srv/www(/.*)?\" ואז restorecon -Rv /srv/www" },
        { en: "Run nginx as root", he: "להריץ את nginx כ-root" }
      ],
      answer: 2,
      explain: { en: "The files carry the wrong SELinux type (var_t). Registering the path's context and relabeling fixes it persistently while keeping MAC protection.", he: "לקבצים יש type שגוי של SELinux (var_t). רישום ה-context של ה-path ועשיית relabel מתקנים את זה לתמיד, ומשאירים את הגנת ה-MAC." }
    },
    {
      q: { en: "Which sshd_config pair blocks password guessing and direct root login?", he: "איזה זוג הגדרות ב-sshd_config חוסם ניחוש סיסמאות ו-login ישיר של root?" },
      options: [
        { en: "PasswordAuthentication no + PermitRootLogin no", he: "PasswordAuthentication no + PermitRootLogin no" },
        { en: "X11Forwarding no + MaxSessions 1", he: "X11Forwarding no + MaxSessions 1" },
        { en: "Port 2222 + UseDNS no", he: "Port 2222 + UseDNS no" },
        { en: "PubkeyAuthentication no + PermitRootLogin yes", he: "PubkeyAuthentication no + PermitRootLogin yes" }
      ],
      answer: 0,
      explain: { en: "No passwords means nothing to guess; no root login means attackers must also know a valid username and escalate. Changing the port only reduces log noise.", he: "בלי סיסמאות אין מה לנחש; בלי login של root התוקף צריך גם שם משתמש תקף וגם הסלמת הרשאות. שינוי פורט רק מפחית רעש בלוגים." }
    },
    {
      q: { en: "Why is a sudoers rule 'deploy ALL=(root) NOPASSWD: /usr/bin/vim' dangerous?", he: "למה חוק sudoers כמו 'deploy ALL=(root) NOPASSWD: /usr/bin/vim' מסוכן?" },
      options: [
        { en: "vim is slow as root", he: "vim איטי כ-root" },
        { en: "vim can spawn a shell (:!sh), giving full root", he: "vim יכול לפתוח shell (:!sh), מה שנותן root מלא" },
        { en: "NOPASSWD is not valid syntax", he: "NOPASSWD זה לא syntax תקין" },
        { en: "It only works on Ubuntu", he: "זה עובד רק ב-Ubuntu" }
      ],
      answer: 1,
      explain: { en: "Editors, pagers, find, tar and interpreters can execute commands. Granting them via sudo equals granting a root shell. Use sudoedit for file edits, or allow only exact commands.", he: "עורכים, pagers, find, tar ו-interpreters יכולים להריץ פקודות. לתת אותם דרך sudo שווה לתת shell של root. תשתמש ב-sudoedit לעריכת קבצים, או תאשר רק פקודות מדויקות." }
    },
    {
      q: { en: "What makes Bottlerocket/Talos-style OSes more secure than a hardened Ubuntu?", he: "מה הופך מערכות כמו Bottlerocket/Talos לבטוחות יותר מ-Ubuntu מוקשח?" },
      options: [
        { en: "They run a different kernel that has no CVEs", he: "הן מריצות kernel אחר שאין בו CVEs" },
        { en: "Minimal read-only image, no shell/SSH/package manager by default, atomic image updates — little attack surface and no drift", he: "image מינימלי לקריאה בלבד, בלי shell/SSH/package manager כברירת מחדל, עדכוני image אטומיים — משטח תקיפה קטן ובלי drift" },
        { en: "They disable networking", he: "הן מכבות רשת" },
        { en: "They are only usable on-prem", he: "אפשר להשתמש בהן רק on-prem" }
      ],
      answer: 1,
      explain: { en: "Same Linux kernel, but far fewer binaries, an immutable verified root, and API-driven management. Nodes are replaced/updated as a whole image instead of mutated by hand.", he: "אותו kernel של לינוקס, אבל הרבה פחות binaries, root מאומת ו-immutable, וניהול דרך API. מחליפים/מעדכנים nodes כ-image שלם במקום לשנות אותם ביד." }
    }
  ],
  playground: "firewall",
  related: ["linux-ssh-remote", "net-firewalls", "linux-permissions-users", "container-security", "cloud-iam-security", "pr-security-ops"]
});

/* ============================== GLOSSARY ============================== */
INFRA.glossary.push(
  { term: "RAID", track: "foundations", def: { en: "Combining disks for speed and/or redundancy (0 stripe, 1 mirror, 5/6 parity, 10 mirrored stripes). Survives disk failures, not deletions — not a backup.", he: "שילוב דיסקים למהירות ו/או שרידות (0 stripe, 1 mirror, 5/6 parity, 10 stripe של mirrors). שורד כשל דיסקים, לא מחיקות — זה לא גיבוי." }, lesson: "fs-filesystems-raid" },
  { term: "LVM", track: "foundations", def: { en: "Logical Volume Manager: pools disks (PVs) into volume groups and carves resizable logical volumes, with online extend and CoW snapshots.", he: "Logical Volume Manager: מאגד דיסקים (PVs) ל-volume groups וחותך מהם logical volumes שאפשר לשנות להם גודל, עם הגדלה אונליין ו-snapshots מסוג CoW." }, lesson: "fs-filesystems-raid" },
  { term: "fsync", track: "foundations", def: { en: "System call that blocks until a file's dirty data and metadata reach stable storage. Databases call it on commit; its latency caps commit rate.", he: "System call שחוסם עד שהדאטה המלוכלך וה-metadata של קובץ מגיעים לאחסון יציב. דאטאבייסים קוראים לו ב-commit; ה-latency שלו מגביל את קצב ה-commits." }, lesson: "fs-filesystems-raid" },
  { term: "sysctl", track: "linux", def: { en: "Interface to read and set kernel parameters at runtime (/proc/sys). Persist in /etc/sysctl.d/*.conf and apply with sysctl --system.", he: "ממשק לקריאה וקביעה של פרמטרים של ה-kernel בזמן ריצה (/proc/sys). מקבעים ב-/etc/sysctl.d/*.conf ומחילים עם sysctl --system." }, lesson: "linux-kernel-tuning" },
  { term: "Transparent Huge Pages", track: "linux", def: { en: "Kernel feature that auto-backs memory with 2 MiB pages to cut TLB misses; can cause latency spikes and bloat for fork-heavy apps like Redis.", he: "פיצ'ר של ה-kernel שמגבה זיכרון אוטומטית בדפים של 2 MiB כדי לחסוך TLB misses; יכול לגרום לקפיצות latency וניפוח זיכרון באפליקציות עם הרבה fork כמו Redis." }, lesson: "linux-kernel-tuning" },
  { term: "NUMA", track: "foundations", def: { en: "Non-Uniform Memory Access: on multi-socket machines each CPU has local memory; remote access is ~1.5–2× slower, so pinning matters for databases.", he: "Non-Uniform Memory Access: במכונות עם כמה sockets לכל CPU יש זיכרון מקומי; גישה מרוחקת איטית פי ~1.5–2, אז pinning חשוב לדאטאבייסים." }, lesson: "linux-kernel-tuning" },
  { term: "initramfs", track: "linux", def: { en: "Small RAM filesystem loaded with the kernel that holds the drivers/tools to find and mount the real root filesystem, then switch_roots into it.", he: "filesystem קטן ב-RAM שנטען עם ה-kernel ומחזיק את ה-drivers/כלים למציאת ה-root filesystem האמיתי ול-mount שלו, ואז עושה switch_root אליו." }, lesson: "linux-boot-rescue" },
  { term: "Serial console", track: "linux", def: { en: "Text console over the VM's serial port (ttyS0); in the cloud it's the only way to see boot output or log in when the network or SSH is down.", he: "קונסולת טקסט דרך הפורט הסריאלי של ה-VM (ttyS0); בענן זו הדרך היחידה לראות את פלט ה-boot או להתחבר כשהרשת או SSH למטה." }, lesson: "linux-boot-rescue" },
  { term: "cloud-init", track: "cloud", def: { en: "First-boot agent in cloud images that sets hostname, SSH keys and runs user-data; logs in /var/log/cloud-init*.log, runs once per instance by default.", he: "agent של boot ראשון ב-images של ענן שקובע hostname, מפתחות SSH ומריץ user-data; לוגים ב-/var/log/cloud-init*.log, רץ פעם אחת לכל instance כברירת מחדל." }, lesson: "linux-boot-rescue" },
  { term: "SELinux", track: "linux", def: { en: "Label-based Mandatory Access Control in the kernel (RHEL family): confines even root processes; debug denials with ausearch and audit2why instead of disabling.", he: "Mandatory Access Control מבוסס labels ב-kernel (משפחת RHEL): מגביל גם תהליכי root; מדבגים denials עם ausearch ו-audit2why במקום לכבות." }, lesson: "linux-hardening" },
  { term: "AppArmor", track: "linux", def: { en: "Path-based Mandatory Access Control (Ubuntu/Debian/SUSE) with per-program profiles in enforce or complain mode.", he: "Mandatory Access Control מבוסס path (Ubuntu/Debian/SUSE) עם profiles לכל תוכנה במצב enforce או complain." }, lesson: "linux-hardening" },
  { term: "CIS Benchmark", track: "linux", def: { en: "Consensus security configuration checklist per OS/platform (Level 1 baseline, Level 2 strict); audited with tools like OpenSCAP and Lynis.", he: "רשימת בדיקה מוסכמת לקונפיגורציית אבטחה לכל OS/פלטפורמה (Level 1 בסיס, Level 2 קפדני); נבדקת עם כלים כמו OpenSCAP ו-Lynis." }, lesson: "linux-hardening" }
);

/* ============================== SCENARIO: VM WON'T BOOT ============================== */
INFRA.scenarios.push({
  id: "vm-wont-boot",
  icon: "🧊",
  title: { en: "The VM that didn't come back after a reboot", he: "ה-VM שלא חזר אחרי reboot" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Sunday 07:40. Scheduled kernel patching rebooted 'billing-legacy-01', a long-lived EC2 instance (yes, a pet: it runs the nightly invoicing job). It never came back. SSH times out. The invoicing run starts at 10:00.",
        he: "יום ראשון 07:40. patching מתוזמן של ה-kernel עשה reboot ל-'billing-legacy-01', EC2 instance ותיק (כן, pet: הוא מריץ את ג'וב החשבוניות הלילי). הוא לא חזר. SSH עושה timeout. ריצת החשבוניות מתחילה ב-10:00."
      },
      data: "$ aws ec2 describe-instance-status --instance-ids i-0b1ll1ng\n  InstanceState:  running\n  SystemStatus:   ok\n  InstanceStatus: impaired   (reachability check failed since 07:31)\n$ ssh ec2-user@10.20.4.17\nssh: connect to host 10.20.4.17 port 22: Connection timed out",
      choices: [
        { label: { en: "Read the serial console output first", he: "לקרוא קודם את הפלט של ה-serial console" }, next: "s2", score: 15,
          feedback: { en: "System check OK + instance check failed = the hypervisor is fine, the OS inside isn't. The console tells you which boot stage died.", he: "System check תקין + instance check נכשל = ה-hypervisor בסדר, מערכת ההפעלה בפנים לא. הקונסולה תגיד לך באיזה שלב ה-boot מת." } },
        { label: { en: "Reboot it again, maybe it was a fluke", he: "לעשות לו reboot שוב, אולי זה היה מקרי" }, next: "s1b", score: -5,
          feedback: { en: "A deterministic boot failure fails the same way every time. You burned 5 minutes and learned nothing.", he: "כשל boot דטרמיניסטי נכשל באותה צורה כל פעם. שרפת 5 דקות ולא למדת כלום." } },
        { label: { en: "Terminate it and launch a new one from the base AMI", he: "לעשות terminate ולהרים חדש מה-AMI הבסיסי" }, next: "lose", score: -30,
          feedback: { en: "This is a pet with years of hand-made state on its root volume — and DeleteOnTermination was true.", he: "זה pet עם שנים של state שנבנה ביד על ה-root volume — ו-DeleteOnTermination היה true." } }
      ]
    },
    s1b: {
      text: { en: "Same result: running, instance check impaired, SSH timeout. Time is 07:50.", he: "אותה תוצאה: running, instance check במצב impaired, SSH timeout. השעה 07:50." },
      choices: [
        { label: { en: "OK — read the serial console output", he: "טוב — לקרוא את הפלט של ה-serial console" }, next: "s2", score: 5,
          feedback: { en: "Evidence before actions.", he: "ראיות לפני פעולות." } }
      ]
    },
    s2: {
      text: { en: "The console output is clear about where it stopped.", he: "הפלט של הקונסולה ברור לגבי איפה זה נעצר." },
      data: "$ aws ec2 get-console-output --instance-id i-0b1ll1ng --latest --output text | tail -12\n[  OK  ] Reached target Local File Systems (Pre).\n[ TIME ] Timed out waiting for device dev-disk-by\\x2duuid-7c2e9a41\\x2d...\\x2d3f10.device.\n[DEPEND] Dependency failed for /data/invoices.\n[DEPEND] Dependency failed for Local File Systems.\n[  OK  ] Started Emergency Shell.\nYou are in emergency mode. After logging in, type \"journalctl -xb\" to view\nsystem logs, \"systemctl reboot\" to reboot, \"systemctl default\" or \"exit\"\nto boot into default mode.\nCannot open access to console, the root account is locked.\nSee sulogin(8) man page for more details.\nPress Enter to continue.",
      choices: [
        { label: { en: "Use EC2 Serial Console to log in and fix fstab", he: "להשתמש ב-EC2 Serial Console כדי להתחבר ולתקן את ה-fstab" }, next: "s3", score: 0,
          feedback: { en: "Reasonable idea — but read the last lines again: the root account is locked.", he: "רעיון סביר — אבל תקרא שוב את השורות האחרונות: חשבון ה-root נעול." } },
        { label: { en: "Snapshot, stop, detach the root volume and attach it to a helper VM", he: "snapshot, stop, לנתק את ה-root volume ולחבר אותו ל-VM עזר" }, next: "s4", score: 15,
          feedback: { en: "Right call: no password user means no console login. Snapshot first so every next step is reversible.", he: "החלטה נכונה: אין משתמש עם סיסמה = אין login בקונסולה. snapshot קודם כדי שכל צעד הבא יהיה הפיך." } },
        { label: { en: "Detach the missing data volume's entry by deleting the volume", he: "להיפטר מהרשומה של ה-volume החסר ע\"י מחיקת ה-volume" }, next: "lose", score: -30,
          feedback: { en: "The volume isn't missing because it's bad — and you just deleted the invoices volume. That's not in the runbook for a reason.", he: "ה-volume לא חסר כי הוא תקול — ועכשיו מחקת את volume החשבוניות. יש סיבה שזה לא ב-runbook." } }
      ]
    },
    s3: {
      text: { en: "The serial console connects and shows the same emergency prompt — 'root account is locked'. The image only has key-based users. No way in from here.", he: "ה-serial console מתחבר ומראה את אותו prompt של emergency — 'root account is locked'. ב-image יש רק משתמשים עם מפתחות. אין דרך להיכנס מכאן." },
      data: "Cannot open access to console, the root account is locked.\nSee sulogin(8) man page for more details.\nPress Enter to continue.",
      choices: [
        { label: { en: "Go the helper-VM route: snapshot, stop, detach, attach elsewhere", he: "ללכת על מסלול ה-VM העזר: snapshot, stop, לנתק, לחבר למכונה אחרת" }, next: "s4", score: 5,
          feedback: { en: "Yes. Note for the postmortem: a vaulted break-glass user would have made this a 2-minute fix.", he: "כן. הערה ל-postmortem: משתמש break-glass עם סיסמה בכספת היה הופך את זה לתיקון של 2 דקות." } }
      ]
    },
    s4: {
      text: { en: "Snapshot taken, instance stopped, root volume attached to a helper VM in the same AZ. You try to mount it.", he: "snapshot נלקח, ה-instance עצור, ה-root volume מחובר ל-VM עזר באותו AZ. אתה מנסה לעשות mount." },
      data: "$ lsblk -f\nnvme0n1     xfs   1f3a...   /\nnvme1n1\n└─nvme1n1p1 xfs   1f3a...          <- broken root (same AMI lineage)\n$ sudo mount /dev/nvme1n1p1 /mnt\nmount: /mnt: wrong fs type, bad option, bad superblock on /dev/nvme1n1p1, missing codepage or helper program, or other error.\n$ sudo dmesg | tail -1\nXFS (nvme1n1p1): Filesystem has duplicate UUID 1f3a... - can't mount",
      choices: [
        { label: { en: "mount -o nouuid /dev/nvme1n1p1 /mnt", he: "mount -o nouuid /dev/nvme1n1p1 /mnt" }, next: "s5", score: 15,
          feedback: { en: "Exactly. Both disks come from the same image, so XFS sees the same UUID. nouuid skips the check — nothing is wrong with the disk.", he: "בדיוק. שני הדיסקים מגיעים מאותו image, אז XFS רואה אותו UUID. nouuid מדלג על הבדיקה — אין שום בעיה בדיסק." } },
        { label: { en: "xfs_repair -L /dev/nvme1n1p1 — the superblock must be corrupted", he: "xfs_repair -L /dev/nvme1n1p1 — ה-superblock כנראה פגום" }, next: "s4b", score: -15,
          feedback: { en: "-L zeroes the journal and can throw away metadata changes. Running it on a healthy filesystem because of a misread error is how you create real damage. Good thing you snapshotted.", he: "-L מאפס את ה-journal ויכול לזרוק שינויי metadata. להריץ את זה על filesystem תקין בגלל שגיאה שקראת לא נכון זו הדרך לייצר נזק אמיתי. טוב שעשית snapshot." } }
      ]
    },
    s4b: {
      text: { en: "xfs_repair complained loudly, cleared the log and 'fixed' a few inodes. You restore a fresh volume from the pre-rescue snapshot (10 minutes lost) and read dmesg properly this time.", he: "xfs_repair התלונן בקול, ניקה את ה-log ו'תיקן' כמה inodes. אתה משחזר volume חדש מה-snapshot שלפני החילוץ (10 דקות הלכו) והפעם קורא את dmesg כמו שצריך." },
      choices: [
        { label: { en: "Mount the restored volume with -o nouuid", he: "לעשות mount ל-volume המשוחזר עם -o nouuid" }, next: "s5", score: 0,
          feedback: { en: "Back on track. The snapshot just paid for itself.", he: "חזרת למסלול. ה-snapshot החזיר את ההשקעה." } }
      ]
    },
    s5: {
      text: { en: "Mounted. fstab has the culprit: last week someone replaced the invoices volume with one restored from a snapshot-copy — new volume, new filesystem UUID — and only updated the app config, not fstab. The entry has no nofail.", he: "עשית mount. ב-fstab נמצא האשם: בשבוע שעבר מישהו החליף את volume החשבוניות ב-volume שהוא שחזר מעותק snapshot — volume חדש, UUID חדש ל-filesystem — ועדכן רק את ה-config של האפליקציה, לא את ה-fstab. לרשומה אין nofail." },
      data: "$ cat /mnt/etc/fstab\nUUID=1f3a...                                /              xfs  defaults,noatime         0 0\nUUID=7c2e9a41-...-3f10                      /data/invoices xfs  defaults                 0 2\n$ aws ec2 describe-volumes --filters Name=attachment.instance-id,Values=i-0b1ll1ng --query 'Volumes[].VolumeId'\n[\"vol-0root...\", \"vol-0inv2026...\"]     # helper: blkid on vol-0inv2026 -> UUID=a90d17c3-...-55e2",
      choices: [
        { label: { en: "Fix the UUID to a90d17c3-... and add nofail,x-systemd.device-timeout=10s", he: "לתקן את ה-UUID ל-a90d17c3-... ולהוסיף nofail,x-systemd.device-timeout=10s" }, next: "s6", score: 15,
          feedback: { en: "Fixes the cause and makes the next mistake non-fatal for boot.", he: "מתקן את הסיבה והופך את הטעות הבאה ללא-קטלנית ל-boot." } },
        { label: { en: "Comment out the /data/invoices line and deal with it later", he: "להפוך את שורת /data/invoices להערה ולטפל בזה אחר כך" }, next: "s6", score: 0,
          feedback: { en: "It will boot — but the 10:00 invoicing job will write into an empty /data/invoices directory on the root disk. Silent data in the wrong place.", he: "זה יעלה — אבל ג'וב החשבוניות של 10:00 יכתוב לתיקייה ריקה /data/invoices על דיסק ה-root. דאטה שקט במקום הלא נכון." } }
      ]
    },
    s6: {
      text: { en: "Unmounted, volume re-attached to the original instance as /dev/xvda, started. 08:35: status checks 2/2, SSH works, /data/invoices is mounted. What do you do before closing the incident?", he: "unmount, ה-volume חובר בחזרה ל-instance המקורי כ-/dev/xvda, start. 08:35: status checks 2/2, SSH עובד, /data/invoices עושה mount. מה אתה עושה לפני שאתה סוגר את התקלה?" },
      data: "$ findmnt /data/invoices\nTARGET          SOURCE          FSTYPE OPTIONS\n/data/invoices  /dev/nvme1n1    xfs    rw,relatime,attr2,inode64\n$ systemctl --failed\n0 loaded units listed.",
      choices: [
        { label: { en: "Add an fstab check (findmnt --verify + nofail on non-root mounts) to the fleet, a break-glass console user, and a ticket to make this box replaceable", he: "להוסיף בדיקת fstab (findmnt --verify + nofail על mounts שאינם root) לכל הצי, משתמש break-glass לקונסולה, וטיקט להפוך את הקופסה הזו לברת-החלפה" }, next: "win", score: 15,
          feedback: { en: "That's the difference between fixing an incident and fixing a class of incidents.", he: "זה ההבדל בין לתקן תקלה לבין לתקן סוג של תקלות." } },
        { label: { en: "Close the ticket — it works now", he: "לסגור את הטיקט — זה עובד עכשיו" }, next: "win", score: 0,
          feedback: { en: "It works — until the next volume swap on any other box without nofail.", he: "זה עובד — עד ההחלפה הבאה של volume בכל קופסה אחרת בלי nofail." } }
      ]
    },
    win: {
      text: { en: "Invoicing ran at 10:00 on time. Postmortem: fstab drift after a manual volume swap + no nofail + no console access. Action items shipped the same week.", he: "החשבוניות רצו ב-10:00 בזמן. Postmortem: drift ב-fstab אחרי החלפת volume ידנית + בלי nofail + בלי גישה לקונסולה. ה-action items נסגרו באותו שבוע." },
      end: "win"
    },
    lose: {
      text: { en: "The invoicing data and years of hand-tuned config are gone. The 10:00 run fails, finance escalates, and the restore from last month's backup takes two days. Lesson: stop, snapshot, read the console — then act.", he: "דאטה החשבוניות ושנים של config שכוונן ביד נעלמו. הריצה של 10:00 נכשלת, הכספים מסלימים, והשחזור מהגיבוי של החודש שעבר לוקח יומיים. השיעור: stop, snapshot, לקרוא את הקונסולה — ורק אז לפעול." },
      end: "lose"
    }
  },
  lessons: ["linux-boot-rescue", "fs-filesystems-raid", "linux-disks-storage"]
});
