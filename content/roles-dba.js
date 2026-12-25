window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// DBA role lessons: PostgreSQL tuning and upgrades, database security, MySQL and SQL Server operations.

INFRA.lessons.push({
  id: "dba-postgres-config-tuning",
  track: "data",
  order: 100,
  icon: "🎛",
  level: 3,
  minutes: 18,
  title: { en: "PostgreSQL Configuration & Memory Tuning", he: "כיוונון הגדרות וזיכרון ב-PostgreSQL" },
  tldr: {
    en: "Know where a setting comes from and whether it needs a reload or a restart (pg_settings.context), size memory with arithmetic not hope (shared_buffers ~25% of RAM, work_mem × sort nodes × connections must fit), stretch checkpoints so they are timed not forced, tune autovacuum per big table, and put timeouts on every role as safety rails.",
    he: "דע מאיפה מגיעה כל הגדרה והאם היא צריכה reload או restart (לפי pg_settings.context), חשב זיכרון במתמטיקה ולא בתקווה (shared_buffers בערך 25% מה-RAM, ו-work_mem כפול nodes כפול connections חייב להיכנס), מתח את ה-checkpoints כך שיהיו לפי זמן ולא מאולצים, כוונן autovacuum לכל טבלה גדולה בנפרד, ושים timeouts על כל role כמעקות בטיחות."
  },
  intro: {
    en: `<p>You've just been handed a PostgreSQL server with 64 GB of RAM, and three complaints come with it. A monthly report is slow and writes temporary files to disk. Writes freeze for a few seconds every few minutes. And one big table keeps growing although its row count doesn't. Somebody already has a suggestion: "just set <code>work_mem</code> to 256MB".</p>
<p>That one line can fix the report on Monday and take the whole server down on Friday, when traffic peaks. PostgreSQL has hundreds of settings, but only a small group decides how it behaves under load, and each of them follows from simple arithmetic.</p>
<p>By the end you'll be able to say where a setting came from, calculate what it may cost in memory or disk, and explain every line of a sensible starting config.</p>`,
    he: `<p>קיבלת לידיים שרת PostgreSQL עם 64 GB זיכרון, ויחד איתו שלוש תלונות. דוח חודשי איטי וכותב קבצים זמניים לדיסק. הכתיבות קופאות לכמה שניות כל כמה דקות. וטבלה גדולה אחת ממשיכה לתפוח, למרות שמספר השורות בה לא משתנה. למישהו בצוות כבר יש הצעה: "פשוט תעלה את <code>work_mem</code> ל-256MB".</p>
<p>השורה הזאת יכולה לתקן את הדוח ביום שני ולהפיל את כל השרת ביום שישי, כשהתנועה בשיא. ל-PostgreSQL יש מאות הגדרות, אבל רק קבוצה קטנה מהן קובעת איך הוא מתנהג תחת עומס, וכל אחת מהן נגזרת מחשבון פשוט.</p>
<p>בסוף השיעור תדע להגיד מאיפה הגיעה כל הגדרה, לחשב כמה זיכרון או דיסק היא עלולה לעלות, ולהסביר כל שורה בקונפיגורציה התחלתית הגיונית.</p>`
  },
  analogy: {
    en: "Tuning PostgreSQL is like setting up a restaurant kitchen. shared_buffers is the shared fridge everyone uses; the OS page cache is the walk-in cold room behind it. work_mem is the cutting board each cook gets for each dish, and a busy night means 200 cooks × 3 boards each. Checkpoints are the dishwasher: run it calmly every 15 minutes and nobody notices, wait until the sink overflows and the whole kitchen stops to wash. Autovacuum is the cleaner, and a cleaner who only comes once 20% of the floor is dirty never finishes the big hall.",
    he: "כיוונון PostgreSQL דומה לארגון מטבח של מסעדה. shared_buffers הוא המקרר המשותף שכולם משתמשים בו; ה-page cache של מערכת ההפעלה הוא חדר הקירור שמאחוריו. work_mem הוא קרש החיתוך שכל טבח מקבל לכל מנה, וערב עמוס זה 200 טבחים כפול 3 קרשים כל אחד. ה-checkpoints הם המדיח: מפעילים אותו ברוגע כל רבע שעה ואף אחד לא שם לב, מחכים עד שהכיור עולה על גדותיו וכל המטבח עוצר לשטוף. ה-autovacuum הוא המנקה, ומנקה שמגיע רק כש-20% מהרצפה מלוכלכת לא יסיים אף פעם את האולם הגדול."
  },
  sections: [
    {
      h: { en: "Where did this value come from? Layers, reload and restart", he: "מאיפה הגיע הערך הזה? שכבות, reload ו-restart" },
      body: {
        en: `<p>Before you change a setting, find out who set it last. A value can come from five layers, and the later one wins: <code>postgresql.conf</code> → <code>postgresql.auto.conf</code> (written by <code>ALTER SYSTEM</code>; never edit it by hand) → <code>ALTER DATABASE … SET</code> → <code>ALTER ROLE … SET</code> (also for one role inside one database) → <code>SET</code> in the session. Flags on the server's command line beat the files too. This is why you can edit the file, reload, and see nothing change: another layer is on top of it.</p>
<p>So don't read the file, ask the server. This query shows the value it uses and <strong>where it got it</strong>. Look at the last three columns:</p>
<pre>SELECT name, setting, unit, context, source, pending_restart
FROM pg_settings
WHERE name IN ('shared_buffers','work_mem','max_wal_size','random_page_cost');

       name       | setting | unit |  context   |       source       | pending_restart
------------------+---------+------+------------+--------------------+-----------------
 max_wal_size     | 1024    | MB   | sighup     | default            | f
 random_page_cost | 4       |      | user       | default            | f
 shared_buffers   | 16384   | 8kB  | postmaster | configuration file | t
 work_mem         | 4096    | kB   | user       | default            | f</pre>
<p>Three of the four values are still defaults. <code>shared_buffers</code> came from the file, and its number looks strange until you read the unit: <code>16384</code> pages of 8 kB are 128 MB, which is the default size. Its <code>pending_restart = t</code> means that somebody edited the file and nobody has restarted since. That change is waiting for the next maintenance, or for the next failover, to surprise you.</p>
<p>The <code>context</code> column tells you the price of a change:</p>
<table><tr><th>context</th><th>How it takes effect</th><th>Examples</th></tr>
<tr><td>postmaster</td><td>Full restart only</td><td>shared_buffers, max_connections, shared_preload_libraries, huge_pages</td></tr>
<tr><td>sighup</td><td>Reload: <code>SELECT pg_reload_conf();</code></td><td>max_wal_size, autovacuum_*, checkpoint_timeout</td></tr>
<tr><td>superuser / user</td><td>Also per session, role or database</td><td>work_mem, statement_timeout, random_page_cost</td></tr></table>
<p>After every edit, check the file before you trust it: <code>SELECT * FROM pg_file_settings WHERE error IS NOT NULL;</code>. A misspelled setting name or a syntax error makes the reload reject the <em>whole</em> file, and a bad value is skipped alone. In both cases the server keeps running quietly with the old values.</p>
<blockquote>💡 Real world: on RDS, Aurora and Cloud SQL you have no <code>postgresql.conf</code>; you get parameter groups or database flags. The same split exists there: "dynamic" parameters apply at once, "static" ones show <em>pending-reboot</em>. Keep your custom parameter group in Terraform. RDS defaults are often formulas of the instance's memory, as <a href="#/lesson/db-managed-cloud">managed databases</a> explains.</blockquote>
<p>Now you can change a value and know that it took effect. The first ones worth changing are the memory settings, and there a mistake costs the most.</p>`,
        he: `<p>לפני שמשנים הגדרה, מבררים מי קבע אותה אחרון. ערך יכול להגיע מחמש שכבות, והמאוחרת מנצחת. הראשונה היא <code>postgresql.conf</code>, ומעליה <code>postgresql.auto.conf</code> (הקובץ ש-<code>ALTER SYSTEM</code> כותב, ואף פעם לא עורכים אותו ידנית). אחריהן באות <code>ALTER DATABASE … SET</code>, ואז <code>ALTER ROLE … SET</code> (אפשר גם ל-role אחד בתוך database אחד), ובסוף <code>SET</code> בתוך ה-session. גם דגלים בשורת הפקודה של השרת גוברים על הקבצים. לכן קורה שערכת את הקובץ, עשית reload, ושום דבר לא השתנה: שכבה אחרת יושבת מעליו.</p>
<p>אז לא קוראים את הקובץ, שואלים את השרת. ה-query הזה מראה באיזה ערך הוא משתמש ו<strong>מאיפה הוא קיבל אותו</strong>. הסתכל על שלוש העמודות האחרונות:</p>
<pre>SELECT name, setting, unit, context, source, pending_restart
FROM pg_settings
WHERE name IN ('shared_buffers','work_mem','max_wal_size','random_page_cost');

       name       | setting | unit |  context   |       source       | pending_restart
------------------+---------+------+------------+--------------------+-----------------
 max_wal_size     | 1024    | MB   | sighup     | default            | f
 random_page_cost | 4       |      | user       | default            | f
 shared_buffers   | 16384   | 8kB  | postmaster | configuration file | t
 work_mem         | 4096    | kB   | user       | default            | f</pre>
<p>שלושה מתוך ארבעת הערכים הם עדיין ברירת מחדל. הערך של <code>shared_buffers</code> הגיע מהקובץ, והמספר שלו נראה מוזר עד שקוראים את היחידה: <code>16384</code> דפים של 8 kB הם 128 MB, שזה גודל ברירת המחדל. הסימון <code>pending_restart = t</code> אומר שמישהו ערך את הקובץ, ומאז אף אחד לא עשה restart. השינוי הזה מחכה לתחזוקה הבאה, או ל-failover הבא, כדי להפתיע אותך.</p>
<p>העמודה <code>context</code> אומרת כמה עולה שינוי:</p>
<table><tr><th>context</th><th>איך זה נכנס לתוקף</th><th>דוגמאות</th></tr>
<tr><td>postmaster</td><td>רק ב-restart מלא</td><td>shared_buffers, max_connections, shared_preload_libraries, huge_pages</td></tr>
<tr><td>sighup</td><td>reload עם <code>SELECT pg_reload_conf();</code></td><td>max_wal_size, autovacuum_*, checkpoint_timeout</td></tr>
<tr><td>superuser / user</td><td>גם לכל session, role או database</td><td>work_mem, statement_timeout, random_page_cost</td></tr></table>
<p>אחרי כל עריכה בודקים את הקובץ לפני שסומכים עליו: <code>SELECT * FROM pg_file_settings WHERE error IS NOT NULL;</code>. שם הגדרה עם שגיאת כתיב או שגיאת תחביר גורמים ל-reload לדחות את הקובץ <em>כולו</em>, וערך לא חוקי נדחה לבדו. בשני המקרים השרת ממשיך לרוץ בשקט עם הערכים הישנים.</p>
<blockquote>💡 מהשטח: ב-RDS, ב-Aurora וב-Cloud SQL אין לך <code>postgresql.conf</code>, ובמקומו יש parameter groups או database flags. אותה חלוקה קיימת גם שם: פרמטרים מסוג dynamic נכנסים מיד, ופרמטרים מסוג static מראים <em>pending-reboot</em>. שמור את ה-parameter group שלך ב-Terraform. ברירות המחדל של RDS הן הרבה פעמים נוסחה של זיכרון ה-instance, כמו שמוסבר בשיעור על <a href="#/lesson/db-managed-cloud">databases מנוהלים</a>.</blockquote>
<p>עכשיו אתה יודע לשנות ערך ולוודא שהוא נכנס לתוקף. הראשונות ששווה לשנות הן הגדרות הזיכרון, ושם גם הטעות הכי יקרה.</p>`
      }
    },
    {
      h: { en: "Memory: do the arithmetic before you raise work_mem", he: "זיכרון: עושים חשבון לפני שמעלים work_mem" },
      body: {
        en: `<p>PostgreSQL caches data twice: in its own <strong>shared_buffers</strong>, and again in the Linux page cache under it. That's why it doesn't want 80% of the RAM the way InnoDB does. Two settings describe these caches, and two others decide how much memory the work itself takes:</p>
<ul><li><strong>shared_buffers</strong>: start at ~25% of RAM (16 GB on our 64 GB server). Going past ~40% rarely helps and makes checkpoints heavier. Watch the hit ratio in <code>pg_stat_database</code> (<code>blks_hit / (blks_hit + blks_read)</code>) and aim for 99%+ on OLTP, meaning many short transactions.</li>
<li><strong>effective_cache_size</strong>: allocates nothing. It only tells the planner how much cache exists overall (shared_buffers plus page cache), so that it isn't afraid of index scans. Set ~50-75% of RAM.</li>
<li><strong>work_mem</strong> (default 4 MB): memory for <em>each</em> sort or hash node, in <em>each</em> query, in <em>each</em> parallel worker. Hash nodes may take more, up to <code>work_mem × hash_mem_multiplier</code> (2.0 by default since PG 15).</li>
<li><strong>maintenance_work_mem</strong>: for <code>CREATE INDEX</code> and <code>VACUUM</code>. 1-2 GB is fine, because few of them run at once. <code>autovacuum_work_mem</code> applies to each autovacuum worker, and its default of <code>-1</code> means "same as maintenance_work_mem".</li></ul>
<p>The word "each" in the third item is the dangerous one. Here is the calculation to do before raising <code>work_mem</code>. Compare the two last lines:</p>
<pre>RAM 64 GB
- shared_buffers                      16 GB
- OS + page cache you want to keep    ~16 GB
= left for query memory               ~32 GB

max_connections = 400, a reporting query has 3 sort/hash nodes
worst case = 400 × 3 × work_mem
work_mem = 64MB  → 400 × 3 × 64 MB = 75 GB   → OOM killer
work_mem = 16MB  → 400 × 3 × 16 MB = 19 GB   → fits</pre>
<p>There is room for about 32 GB of query memory. At 64MB the worst case is 75 GB, so a busy hour ends with the Linux OOM killer choosing a process. At 16MB the worst case fits. And 256MB for everyone, the suggestion from the opening, isn't even close.</p>
<p>The report still needs its memory, so give it to the report alone: <code>ALTER ROLE reporting SET work_mem = '256MB';</code>. To find who spills to disk, set <code>log_temp_files = 0</code> (logs every temporary file) or watch <code>temp_bytes</code> in <code>pg_stat_database</code>. The other factor in the product is the number of connections: put a pooler in front and lower <code>max_connections</code> (see <a href="#/lesson/db-workers-threads-pools">workers inside databases</a>).</p>
<p>One more saving comes with a large shared_buffers. With 16 GB, ordinary 4 kB pages mean millions of page-table entries for every backend, the process that serves one connection. <strong>Huge pages</strong> shrink that. Set <code>huge_pages = on</code> (the default is <code>try</code>), get the count from <code>postgres -D $PGDATA -C shared_memory_size_in_huge_pages</code> (PG 15+), put it in <code>vm.nr_hugepages</code>, and disable Transparent Huge Pages.</p>
<blockquote>⚠️ Production tip: on dedicated Linux DB hosts also set <code>vm.overcommit_memory = 2</code>. Otherwise the OOM killer may pick one backend, and PostgreSQL then resets every connection and runs crash recovery.</blockquote>
<p>That takes care of the report. The writes that freeze every few minutes have nothing to do with query memory. They come from the way changed pages reach the disk.</p>`,
        he: `<p>PostgreSQL שומר data ב-cache פעמיים: ב-<strong>shared_buffers</strong> שלו, ושוב ב-page cache של Linux שמתחתיו. לכן הוא לא רוצה 80% מה-RAM כמו InnoDB. שתי הגדרות מתארות את ה-caches האלה, ושתיים אחרות קובעות כמה זיכרון לוקחת העבודה עצמה:</p>
<ul><li><strong>shared_buffers</strong>: מתחילים מבערך 25% מה-RAM (16 GB בשרת שלנו, שיש בו 64 GB). מעבר לבערך 40% זה כמעט אף פעם לא עוזר, ומכביד על ה-checkpoints. עקוב אחרי ה-hit ratio ב-<code>pg_stat_database</code> (<code>blks_hit / (blks_hit + blks_read)</code>). ב-OLTP, כלומר הרבה טרנזקציות קצרות, מכוונים ל-99% ומעלה.</li>
<li><strong>effective_cache_size</strong>: לא מקצה כלום. הוא רק מספר ל-planner כמה cache יש בסך הכול (shared_buffers ועוד page cache), כדי שלא יפחד מ-index scans. מגדירים בין 50% ל-75% מה-RAM.</li>
<li><strong>work_mem</strong> (ברירת מחדל 4 MB): זיכרון ל<em>כל</em> node של sort או hash, ב<em>כל</em> query, ב<em>כל</em> parallel worker. לפעולת hash מותר לקחת יותר, עד <code>work_mem × hash_mem_multiplier</code> (המכפיל הוא 2.0 כברירת מחדל מאז PG 15).</li>
<li><strong>maintenance_work_mem</strong>: עבור <code>CREATE INDEX</code> ו-<code>VACUUM</code>. ערך של 1 או 2 GB הוא בסדר, כי מעטים מהם רצים במקביל. ההגדרה <code>autovacuum_work_mem</code> חלה על כל worker של autovacuum, וברירת המחדל שלה, <code>-1</code>, אומרת "אותו ערך כמו maintenance_work_mem".</li></ul>
<p>המילה "כל" בסעיף השלישי היא המסוכנת. זה החישוב שעושים לפני שמעלים את <code>work_mem</code>. השווה בין שתי השורות האחרונות:</p>
<pre>RAM 64 GB
- shared_buffers                      16 GB
- OS + page cache you want to keep    ~16 GB
= left for query memory               ~32 GB

max_connections = 400, a reporting query has 3 sort/hash nodes
worst case = 400 × 3 × work_mem
work_mem = 64MB  → 400 × 3 × 64 MB = 75 GB   → OOM killer
work_mem = 16MB  → 400 × 3 × 16 MB = 19 GB   → fits</pre>
<p>יש מקום לבערך 32 GB של זיכרון ל-queries. עם 64MB המקרה הגרוע הוא 75 GB, ולכן שעה עמוסה נגמרת בזה שה-OOM killer של Linux בוחר process להרוג. עם 16MB המקרה הגרוע נכנס. ו-256MB לכולם, ההצעה מתחילת השיעור, אפילו לא קרוב.</p>
<p>הדוח עדיין צריך את הזיכרון שלו, אז נותנים אותו רק לדוח: <code>ALTER ROLE reporting SET work_mem = '256MB';</code>. כדי לגלות מי גולש לדיסק, מגדירים <code>log_temp_files = 0</code> (כל קובץ זמני נכתב ללוג) או עוקבים אחרי <code>temp_bytes</code> ב-<code>pg_stat_database</code>. הגורם השני במכפלה הוא מספר ה-connections: שמים pooler מלפנים ומורידים את <code>max_connections</code> (ראה את השיעור על <a href="#/lesson/db-workers-threads-pools">workers בתוך databases</a>).</p>
<p>עוד חיסכון מגיע יחד עם shared_buffers גדול. עם 16 GB, דפים רגילים של 4 kB הם מיליוני רשומות page table לכל backend, כלומר לכל process שמשרת connection אחד. <strong>Huge pages</strong> מקטינים את זה. מגדירים <code>huge_pages = on</code> (ברירת המחדל היא <code>try</code>), מקבלים את הכמות עם <code>postgres -D $PGDATA -C shared_memory_size_in_huge_pages</code> (מגרסה PG 15), מכניסים אותה ל-<code>vm.nr_hugepages</code>, ומכבים את Transparent Huge Pages.</p>
<blockquote>⚠️ טיפ לפרודקשן: בשרתי DB ייעודיים על Linux הגדר גם <code>vm.overcommit_memory = 2</code>. אחרת ה-OOM killer עלול לבחור backend אחד, ואז PostgreSQL מנתק את כל ה-connections ועושה crash recovery.</blockquote>
<p>בזה סיימנו עם הדוח. הכתיבות שקופאות כל כמה דקות לא קשורות לזיכרון של queries. הן קשורות לדרך שבה דפים שהשתנו מגיעים לדיסק.</p>`
      }
    },
    {
      h: { en: "Writes that freeze like clockwork: checkpoints and WAL", he: "כתיבות שקופאות כמו שעון: checkpoints ו-WAL" },
      body: {
        en: `<p>When you commit, PostgreSQL writes the change to the WAL, its write-ahead log, and leaves the changed page in shared_buffers. Every so often a <strong>checkpoint</strong> flushes all those dirty pages to the data files, so that recovery after a crash can start from there. Two things trigger one: <code>checkpoint_timeout</code> has passed (default 5 min), or <code>max_wal_size</code> of WAL has been written (default 1 GB).</p>
<p>On a busy server 1 GB of WAL goes by in a minute, so checkpoints are <em>requested</em>, meaning forced, all the time. That hurts twice. First there is the burst of writes to disk. Then, right after every checkpoint, the first change to each page writes the full 8 kB page into the WAL (<code>full_page_writes</code>), so the WAL volume jumps too. This query tells you which kind you have:</p>
<pre>-- PostgreSQL 17 and later
SELECT num_timed, num_requested, write_time, sync_time, buffers_written
FROM pg_stat_checkpointer;
-- PostgreSQL 16 and earlier
SELECT checkpoints_timed, checkpoints_req FROM pg_stat_bgwriter;

 num_timed | num_requested
-----------+---------------
       112 |          2380      ← 95% forced: max_wal_size is too small</pre>
<p>Out of about 2,500 checkpoints, only 112 came by the clock. That's the server in our story. The usual fix for write-heavy OLTP is to make checkpoints rarer and to spread their writes:</p>
<pre>checkpoint_timeout = 15min
max_wal_size = 16GB                  # big enough that the timeout fires first
min_wal_size = 2GB
checkpoint_completion_target = 0.9   # default since PG 14: spread writes over 90% of the interval
wal_compression = lz4                # PG 15+: smaller full-page images
log_checkpoints = on                 # default on since PG 15</pre>
<p>Now the timeout fires first, and the writes are spread over most of the 15 minutes. You pay in two places. Crash recovery takes longer, because replaying up to 15 minutes of WAL takes a few minutes, and <code>max_wal_size</code> is disk space that <code>pg_wal</code> really has to have. Check also that WAL archiving and replication slots are healthy: a failing <code>archive_command</code> or a dead slot keeps WAL forever and fills the disk, whatever <code>max_wal_size</code> says.</p>
<blockquote>💡 Real world: "latency spikes every 5 minutes, like a clock" on a write-heavy database is very often checkpoints. Read the <code>log_checkpoints</code> lines (<code>checkpoint complete: wrote 412000 buffers (39.3%)… write=268 s</code>) and the requested/timed ratio before blaming the app.</blockquote>
<p>Two complaints down. The third one, the table that grows without gaining rows, belongs to another background process.</p>`,
        he: `<p>כשאתה עושה commit, PostgreSQL כותב את השינוי ל-WAL, שהוא ה-write-ahead log שלו, ומשאיר את הדף שהשתנה ב-shared_buffers. מדי פעם <strong>checkpoint</strong> כותב את כל הדפים המלוכלכים האלה לקבצי ה-data, כדי שהתאוששות אחרי crash תוכל להתחיל משם. שני דברים מפעילים אותו: עבר הזמן של <code>checkpoint_timeout</code> (ברירת מחדל 5 דקות), או שנכתב WAL בגודל <code>max_wal_size</code> (ברירת מחדל 1 GB).</p>
<p>בשרת עמוס 1 GB של WAL נכתב בדקה, ולכן ה-checkpoints הם <em>requested</em>, כלומר מאולצים, כל הזמן. זה כואב פעמיים. קודם מגיע פרץ הכתיבות לדיסק. ואז, מיד אחרי כל checkpoint, השינוי הראשון בכל דף כותב ל-WAL את הדף המלא, 8 kB (<code>full_page_writes</code>), כך שגם נפח ה-WAL קופץ. ה-query הזה מגלה איזה סוג יש לך:</p>
<pre>-- PostgreSQL 17 and later
SELECT num_timed, num_requested, write_time, sync_time, buffers_written
FROM pg_stat_checkpointer;
-- PostgreSQL 16 and earlier
SELECT checkpoints_timed, checkpoints_req FROM pg_stat_bgwriter;

 num_timed | num_requested
-----------+---------------
       112 |          2380      ← 95% forced: max_wal_size is too small</pre>
<p>מתוך בערך 2,500 checkpoints, רק 112 הגיעו לפי השעון. זה השרת מהסיפור שלנו. התיקון הרגיל ל-OLTP עם הרבה כתיבות הוא checkpoints נדירים יותר, שהכתיבות שלהם פרוסות על פני זמן:</p>
<pre>checkpoint_timeout = 15min
max_wal_size = 16GB                  # big enough that the timeout fires first
min_wal_size = 2GB
checkpoint_completion_target = 0.9   # default since PG 14: spread writes over 90% of the interval
wal_compression = lz4                # PG 15+: smaller full-page images
log_checkpoints = on                 # default on since PG 15</pre>
<p>עכשיו ה-timeout מגיע ראשון, והכתיבות נפרסות על רוב 15 הדקות. משלמים בשני מקומות. ה-crash recovery ארוך יותר, כי הרצה מחדש של עד 15 דקות WAL לוקחת כמה דקות, ו-<code>max_wal_size</code> הוא מקום בדיסק שבאמת חייב להיות ב-<code>pg_wal</code>. בדוק גם ש-WAL archiving ו-replication slots תקינים: <code>archive_command</code> שנכשל או slot מת שומרים WAL לנצח וממלאים את הדיסק, בלי קשר ל-<code>max_wal_size</code>.</p>
<blockquote>💡 מהשטח: "קפיצות latency כל 5 דקות, כמו שעון" ב-database עם הרבה כתיבות הן מאוד הרבה פעמים checkpoints. קרא את השורות ש-<code>log_checkpoints</code> כותב (<code>checkpoint complete: wrote 412000 buffers (39.3%)… write=268 s</code>) ואת היחס בין requested ל-timed, לפני שאתה מאשים את האפליקציה.</blockquote>
<p>שתי תלונות מאחורינו. השלישית, הטבלה שגדלה בלי שנוספו לה שורות, שייכת לתהליך רקע אחר.</p>`
      }
    },
    {
      h: { en: "Autovacuum: big tables need their own settings", he: "ה-autovacuum: לטבלאות גדולות מגיעות הגדרות משלהן" },
      body: {
        en: `<p>An <code>UPDATE</code> or <code>DELETE</code> in PostgreSQL leaves the old version of the row, a dead tuple, inside the table. Autovacuum cleans them in the background. Why it works this way is covered in <a href="#/lesson/staff-postgres-at-scale">PostgreSQL at scale</a>; here we turn the knobs. The first question is when a table gets its turn. Compare the small table with the big one:</p>
<pre>autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples
            50              +          0.2                    × rows

10k-row table   →  2,050 dead rows            (fine)
500M-row table  →  100,000,050 dead rows      (way too late)</pre>
<p>The default waits until 20% of the table is dead. For ten thousand rows that's nothing. For 500 million it means 100 million dead rows before anybody starts to clean, and that's the table that keeps growing. PostgreSQL 18 added a ceiling, <code>autovacuum_vacuum_max_threshold</code> (default 100M), but big hot tables still get settings of their own:</p>
<pre>ALTER TABLE orders SET (
  autovacuum_vacuum_scale_factor  = 0.01,    -- 1% instead of 20%
  autovacuum_vacuum_threshold     = 10000,
  autovacuum_analyze_scale_factor = 0.005,   -- fresher planner stats
  autovacuum_vacuum_cost_limit    = 2000     -- let this table's vacuum work faster
);
-- insert-only tables (logs, events) need vacuum too, for the visibility map (PG 13+):
ALTER TABLE events SET (autovacuum_vacuum_insert_scale_factor = 0.01);</pre>
<p>Now cleaning starts at about 1%, and each run is shorter. The next question is how fast a worker is allowed to clean. The speed limit works like a budget: workers spend <code>vacuum_cost_limit</code> (200) "credits", then sleep for <code>autovacuum_vacuum_cost_delay</code> (2 ms since PG 12). The budget is <em>shared</em> by all workers, so raising only <code>autovacuum_max_workers</code> (3) splits the same money between more hands. On SSDs a global <code>autovacuum_vacuum_cost_limit</code> of 1000-2000 is common.</p>
<p>To see which tables need attention, and what is being cleaned right now:</p>
<pre>-- who needs vacuum, and is it keeping up?
SELECT relname, n_live_tup, n_dead_tup,
       round(100.0*n_dead_tup/nullif(n_live_tup,0),1) AS dead_pct,
       last_autovacuum, autovacuum_count
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;
SELECT * FROM pg_stat_progress_vacuum;   -- what is running right now</pre>
<p>A high <code>dead_pct</code> with an old <code>last_autovacuum</code> means that the table waits too long for its turn, and the settings above help. There is one case in which they don't.</p>
<blockquote>⚠️ Production tip: if <code>n_dead_tup</code> keeps growing while autovacuum runs constantly, tuning is not the problem. Something prevents it from removing the rows, because somebody may still need to see them: a long transaction, an idle-in-transaction session, a stale replication slot, or <code>hot_standby_feedback</code> from a replica running a 3-hour report.</blockquote>
<p>A forgotten transaction can defeat any amount of tuning. So it's better not to let one live for hours in the first place.</p>`,
        he: `<p>פקודת <code>UPDATE</code> או <code>DELETE</code> ב-PostgreSQL משאירה את הגרסה הישנה של השורה, שנקראת dead tuple, בתוך הטבלה. autovacuum מנקה אותן ברקע. למה זה עובד ככה מוסבר בשיעור על <a href="#/lesson/staff-postgres-at-scale">PostgreSQL בקנה מידה גדול</a>, וכאן אנחנו מסובבים את הכפתורים. השאלה הראשונה היא מתי מגיע תורה של טבלה. השווה בין הטבלה הקטנה לגדולה:</p>
<pre>autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples
            50              +          0.2                    × rows

10k-row table   →  2,050 dead rows            (fine)
500M-row table  →  100,000,050 dead rows      (way too late)</pre>
<p>ברירת המחדל מחכה עד ש-20% מהטבלה מתים. בטבלה של עשרת אלפים שורות זה כלום. בטבלה של 500 מיליון זה אומר 100 מיליון שורות מתות לפני שמישהו מתחיל לנקות, וזאת הטבלה שממשיכה לתפוח. ב-PostgreSQL 18 נוספה תקרה, <code>autovacuum_vacuum_max_threshold</code> (ברירת מחדל 100 מיליון), אבל טבלאות גדולות וחמות עדיין מקבלות הגדרות משלהן:</p>
<pre>ALTER TABLE orders SET (
  autovacuum_vacuum_scale_factor  = 0.01,    -- 1% instead of 20%
  autovacuum_vacuum_threshold     = 10000,
  autovacuum_analyze_scale_factor = 0.005,   -- fresher planner stats
  autovacuum_vacuum_cost_limit    = 2000     -- let this table's vacuum work faster
);
-- insert-only tables (logs, events) need vacuum too, for the visibility map (PG 13+):
ALTER TABLE events SET (autovacuum_vacuum_insert_scale_factor = 0.01);</pre>
<p>עכשיו הניקוי מתחיל בסביבות 1%, וכל ריצה קצרה יותר. השאלה הבאה היא כמה מהר מותר ל-worker לנקות. מגבלת המהירות עובדת כמו תקציב: ה-workers מוציאים <code>vacuum_cost_limit</code> (200) "נקודות", ואז ישנים <code>autovacuum_vacuum_cost_delay</code> (2 ms מאז PG 12). התקציב <em>משותף</em> לכולם, ולכן מי שמעלה רק את <code>autovacuum_max_workers</code> (3) מחלק את אותו כסף בין יותר ידיים. על SSD נפוץ לקבוע גלובלית <code>autovacuum_vacuum_cost_limit</code> בין 1000 ל-2000.</p>
<p>כדי לראות אילו טבלאות צריכות טיפול, ומה מתנקה ברגע זה:</p>
<pre>-- who needs vacuum, and is it keeping up?
SELECT relname, n_live_tup, n_dead_tup,
       round(100.0*n_dead_tup/nullif(n_live_tup,0),1) AS dead_pct,
       last_autovacuum, autovacuum_count
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;
SELECT * FROM pg_stat_progress_vacuum;   -- what is running right now</pre>
<p>ערך <code>dead_pct</code> גבוה יחד עם <code>last_autovacuum</code> ישן אומר שהטבלה מחכה יותר מדי זמן לתורה, וההגדרות שלמעלה יעזרו. יש מקרה אחד שבו הן לא יעזרו.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם <code>n_dead_tup</code> ממשיך לגדול בזמן ש-autovacuum רץ בלי הפסקה, הכיוונון הוא לא הבעיה. משהו מונע ממנו למחוק את השורות, כי אולי מישהו עוד צריך לראות אותן: טרנזקציה ארוכה, session במצב idle in transaction, replication slot ישן, או <code>hot_standby_feedback</code> מ-replica שמריץ דוח של 3 שעות.</blockquote>
<p>טרנזקציה אחת שנשכחה מנצחת כל כיוונון. לכן עדיף לא לתת לה לחיות שעות מלכתחילה.</p>`
      }
    },
    {
      h: { en: "Planner costs, and timeouts as safety rails", he: "עלויות ה-planner, ו-timeouts בתור מעקות בטיחות" },
      body: {
        en: `<p>PostgreSQL has limits for exactly this, and most of them are off by default. Set them <strong>per role</strong>, so that the app, the migrations and the humans each get a limit that fits. As you read, notice how different the numbers are:</p>
<pre>ALTER ROLE app_rw   SET statement_timeout = '5s';
ALTER ROLE app_rw   SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app_rw   SET lock_timeout = '2s';
ALTER ROLE migrator SET lock_timeout = '3s';        -- DDL gives up instead of queuing everyone
ALTER ROLE analyst  SET statement_timeout = '15min';
ALTER ROLE analyst  SET transaction_timeout = '30min';   -- PG 17+
-- server-wide visibility (postgresql.conf)
log_min_duration_statement = 500ms
log_lock_waits = on            # logs waits longer than deadlock_timeout (1 s)</pre>
<p>The app gets 5 seconds and an analyst gets 15 minutes. A single global <code>statement_timeout = 5s</code> would kill your nightly <code>pg_dump</code> and every <code>CREATE INDEX CONCURRENTLY</code>. The second line, <code>idle_in_transaction_session_timeout</code>, ends the classic outage in which a forgotten <code>BEGIN</code> holds a lock (see <a href="#/lesson/db-query-debugging">debugging slow queries and locks</a>). Be careful with <code>idle_session_timeout</code>, which sounds similar: poolers keep idle connections open on purpose.</p>
<p>The other small group of settings worth a look tells the planner what the disk costs. <strong>random_page_cost</strong> (default 4.0) says that a random read costs 4× a sequential one, which was true for spinning disks. On SSD/NVMe and cloud block storage set it to <strong>1.1</strong>, otherwise the planner avoids good index scans. With the asynchronous I/O of PG 18 (<code>io_method = worker</code> by default), <code>effective_io_concurrency</code> (now 16 by default) also matters more, for bitmap scans and for vacuum. Change one cost at a time, and compare <code>EXPLAIN</code> on your top queries before and after.</p>
<blockquote>💡 Real world: a good first week as a new DBA on a cluster: dump <code>SELECT name, setting, source FROM pg_settings WHERE source NOT IN ('default','override')</code>, ask why each value was changed, and write the answers into the repo next to the config. Nobody remembers half of them.</blockquote>
<p>We've now touched about fifteen settings. What does the whole config look like, and how do you know that it's better than the old one?</p>`,
        he: `<p>ל-PostgreSQL יש מגבלות בדיוק בשביל זה, ורובן כבויות כברירת מחדל. מגדירים אותן <strong>לכל role בנפרד</strong>, כדי שהאפליקציה, ה-migrations ובני האדם יקבלו כל אחד גבול שמתאים לו. בזמן הקריאה שים לב כמה המספרים שונים זה מזה:</p>
<pre>ALTER ROLE app_rw   SET statement_timeout = '5s';
ALTER ROLE app_rw   SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app_rw   SET lock_timeout = '2s';
ALTER ROLE migrator SET lock_timeout = '3s';        -- DDL gives up instead of queuing everyone
ALTER ROLE analyst  SET statement_timeout = '15min';
ALTER ROLE analyst  SET transaction_timeout = '30min';   -- PG 17+
-- server-wide visibility (postgresql.conf)
log_min_duration_statement = 500ms
log_lock_waits = on            # logs waits longer than deadlock_timeout (1 s)</pre>
<p>האפליקציה מקבלת 5 שניות, ואנליסט מקבל 15 דקות. ערך גלובלי אחד של <code>statement_timeout = 5s</code> היה הורג לך את ה-<code>pg_dump</code> של הלילה וכל <code>CREATE INDEX CONCURRENTLY</code>. השורה השנייה, <code>idle_in_transaction_session_timeout</code>, מסיימת את התקלה הקלאסית שבה <code>BEGIN</code> שנשכח מחזיק lock (ראה את השיעור על <a href="#/lesson/db-query-debugging">דיבאג של queries איטיים ו-locks</a>). זהירות עם <code>idle_session_timeout</code>, ששמו דומה: ה-poolers מחזיקים connections פתוחים ורדומים בכוונה.</p>
<p>הקבוצה הקטנה השנייה ששווה מבט מספרת ל-planner כמה עולה הדיסק. לפי <strong>random_page_cost</strong> (ברירת מחדל 4.0), קריאה אקראית עולה פי 4 מקריאה רציפה, וזה היה נכון לדיסקים מסתובבים. על SSD, על NVMe ועל block storage בענן מגדירים <strong>1.1</strong>, אחרת ה-planner נמנע מ-index scans טובים. עם ה-I/O האסינכרוני של PG 18 (<code>io_method = worker</code> כברירת מחדל) גם ל-<code>effective_io_concurrency</code> (עכשיו 16 כברירת מחדל) יש יותר משקל, ב-bitmap scans וב-vacuum. משנים עלות אחת בכל פעם, ומשווים <code>EXPLAIN</code> של ה-queries המובילים לפני ואחרי.</p>
<blockquote>💡 מהשטח: שבוע ראשון טוב כ-DBA חדש על cluster: שולפים <code>SELECT name, setting, source FROM pg_settings WHERE source NOT IN ('default','override')</code>, שואלים למה כל ערך שונה, וכותבים את התשובות ב-repo ליד הקונפיגורציה. על חצי מהם אף אחד כבר לא זוכר.</blockquote>
<p>עברנו כבר על בערך חמש עשרה הגדרות. איך נראית הקונפיגורציה השלמה, ואיך יודעים שהיא טובה מהקודמת?</p>`
      }
    },
    {
      h: { en: "Putting it together: a starter config and a way to test it", he: "מחברים הכול: קונפיגורציה להתחלה ודרך לבדוק אותה" },
      body: {
        en: `<p>Tuning is a loop, not a list of magic numbers: <strong>measure → change one thing → measure again → write down why</strong>. Most "slow database" problems are queries, indexes and connections. Settings matter at the edges, which are the ones you've just seen: memory sizing, checkpoints, vacuum speed and timeouts.</p>
<p>Here is a sane starting point for a dedicated OLTP server with 16 vCPU, 64 GB and NVMe, on PostgreSQL 17-18. Go over it line by line and check that you can say why each value is there:</p>
<pre>max_connections = 200                 # with PgBouncer in front
shared_buffers = 16GB
effective_cache_size = 48GB
work_mem = 16MB                       # raise per role, not globally
maintenance_work_mem = 2GB
huge_pages = on
max_wal_size = 16GB
checkpoint_timeout = 15min
random_page_cost = 1.1
autovacuum_vacuum_cost_limit = 2000
autovacuum_max_workers = 5
max_parallel_workers_per_gather = 2
shared_preload_libraries = 'pg_stat_statements,auto_explain'
log_min_duration_statement = 500ms</pre>
<p>The memory lines are the arithmetic from the second section, now with only 200 connections because PgBouncer stands in front. The WAL lines make checkpoints timed. The last two are for you rather than for the server: <code>pg_stat_statements</code> and the slow log are how you'll measure the next change.</p>
<p>Tools like PGTune give similar numbers. Treat them as a first draft too, and validate with your own workload: pgbench or a replay of production traffic, before and after, on the same data size.</p>
<blockquote>⚠️ Production tip: after resizing an instance, re-check every value that is a fixed number. A config written for 64 GB, on a server that was resized down to 16 GB, is exactly how <code>shared_buffers = 16GB</code> stops PostgreSQL from starting.</blockquote>
<p>Back to the three complaints. The report got its own <code>work_mem</code> on its own role. The freezing writes got a larger <code>max_wal_size</code>. The growing table got a lower scale factor, after you checked that no old transaction was holding the cleaning back. And nobody set 256MB for everyone.</p>
<p>What to remember: ask <code>pg_settings</code> first, multiply before you raise memory, and put limits on roles. When the slow part turns out to be a query and not a setting, continue with <a href="#/lesson/db-query-debugging">debugging slow queries and locks</a>. When the server is well tuned and still isn't enough, read <a href="#/lesson/staff-postgres-at-scale">PostgreSQL at scale</a>.</p>`,
        he: `<p>כיוונון הוא לולאה, לא רשימה של מספרי קסם: <strong>מודדים ← משנים דבר אחד ← מודדים שוב ← כותבים למה</strong>. רוב הבעיות של "ה-database איטי" הן queries, index-ים ו-connections. ההגדרות חשובות בקצוות, ואלה בדיוק הקצוות שראית עכשיו: גודל הזיכרון, checkpoints, מהירות ה-vacuum ו-timeouts.</p>
<p>זו נקודת התחלה הגיונית לשרת OLTP ייעודי עם 16 vCPU, זיכרון של 64 GB ודיסק NVMe, על PostgreSQL בגרסה 17 או 18. עבור עליה שורה אחרי שורה, ובדוק שאתה יודע להגיד למה כל ערך נמצא שם:</p>
<pre>max_connections = 200                 # with PgBouncer in front
shared_buffers = 16GB
effective_cache_size = 48GB
work_mem = 16MB                       # raise per role, not globally
maintenance_work_mem = 2GB
huge_pages = on
max_wal_size = 16GB
checkpoint_timeout = 15min
random_page_cost = 1.1
autovacuum_vacuum_cost_limit = 2000
autovacuum_max_workers = 5
max_parallel_workers_per_gather = 2
shared_preload_libraries = 'pg_stat_statements,auto_explain'
log_min_duration_statement = 500ms</pre>
<p>שורות הזיכרון הן החשבון מהחלק השני, והפעם עם 200 connections בלבד, כי PgBouncer עומד מלפנים. שורות ה-WAL גורמות ל-checkpoints להגיע לפי השעון. שתי האחרונות הן בשבילך ולא בשביל השרת: <code>pg_stat_statements</code> והלוג של queries איטיים הם הדרך שבה תמדוד את השינוי הבא.</p>
<p>כלים כמו PGTune נותנים מספרים דומים. התייחס גם אליהם כטיוטה ראשונה, ואמת מול ה-workload שלך: pgbench או הרצה חוזרת של traffic מפרודקשן, לפני ואחרי, על אותו גודל data.</p>
<blockquote>⚠️ טיפ לפרודקשן: אחרי שינוי גודל של instance, בדוק מחדש כל ערך שהוא מספר קבוע. קונפיגורציה שנכתבה ל-64 GB, על שרת שהוקטן ל-16 GB, היא בדיוק המצב שבו <code>shared_buffers = 16GB</code> מונע מ-PostgreSQL לעלות.</blockquote>
<p>נחזור לשלוש התלונות. הדוח קיבל <code>work_mem</code> משלו, על role משלו. הכתיבות שקפאו קיבלו <code>max_wal_size</code> גדול יותר. הטבלה שתפחה קיבלה scale factor נמוך יותר, אחרי שבדקת שאין טרנזקציה ישנה שעוצרת את הניקוי. ואף אחד לא הגדיר 256MB לכולם.</p>
<p>מה לזכור: קודם שואלים את <code>pg_settings</code>, עושים כפל לפני שמעלים זיכרון, ושמים גבולות על roles. כשמתברר שהחלק האיטי הוא query ולא הגדרה, המשך לשיעור על <a href="#/lesson/db-query-debugging">דיבאג של queries איטיים ו-locks</a>. כשהשרת מכוונן היטב ועדיין לא מספיק, קרא על <a href="#/lesson/staff-postgres-at-scale">PostgreSQL בקנה מידה גדול</a>.</p>`
      }
    }
  ],
  diagram: `RAM 64 GB
+----------------------+----------------------------------------+
| shared_buffers 16 GB | query memory: conns x nodes x work_mem |
| (postmaster/restart) | (user context, set per role)           |
+----------------------+----------------------------------------+
| OS page cache (the rest)  -> effective_cache_size = 48 GB     |
+---------------------------------------------------------------+

writes -> WAL -> checkpoint when checkpoint_timeout passes  (timed: good)
                 or when max_wal_size of WAL is written     (requested: tune)`,
  handsOn: [
    { cmd: "psql -c \"SELECT name, setting, unit, context, source FROM pg_settings WHERE source <> 'default' ORDER BY name;\"", what: { en: "List every setting that differs from the default, and where it came from.", he: "רשימה של כל הגדרה ששונתה מברירת המחדל, ומאיפה היא הגיעה." } },
    { cmd: "psql -c \"ALTER SYSTEM SET max_wal_size = '16GB';\" -c \"SELECT pg_reload_conf();\" -c \"SHOW max_wal_size;\"", what: { en: "Change a sighup setting with ALTER SYSTEM and a reload; no restart needed.", he: "שינוי הגדרה מסוג sighup עם ALTER SYSTEM ו-reload, בלי restart." } },
    { cmd: "psql -c \"SELECT num_timed, num_requested FROM pg_stat_checkpointer;\"", what: { en: "PG 17+: are checkpoints timed or forced? (On PG 16 and older, use pg_stat_bgwriter.)", he: "מ-PG 17: האם ה-checkpoints לפי זמן או מאולצים? (ב-PG 16 ומטה משתמשים ב-pg_stat_bgwriter.)" } },
    { cmd: "psql -c \"SELECT relname, n_dead_tup, last_autovacuum FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;\"", what: { en: "Find the tables where autovacuum is falling behind.", he: "מציאת הטבלאות שבהן autovacuum מפגר." } },
    { cmd: "postgres -D $PGDATA -C shared_memory_size_in_huge_pages", what: { en: "PG 15+: how many huge pages to reserve in vm.nr_hugepages for this config.", he: "מ-PG 15: כמה huge pages לשריין ב-vm.nr_hugepages עבור הקונפיגורציה הזו." } }
  ],
  mnemonic: {
    en: "A quarter for the buffers, arithmetic for work_mem, checkpoints by the clock, vacuum per table, timeouts per role.",
    he: "רבע ל-buffers, חשבון ל-work_mem, checkpoints לפי השעון, vacuum לכל טבלה, timeouts לכל role."
  },
  pitfalls: [
    { en: "Raising work_mem globally to fix one slow report. It is per sort/hash node per connection, so a traffic spike turns it into an OOM kill of the whole server. Raise it per role or per session.", he: "להעלות work_mem גלובלית כדי לתקן דוח איטי אחד. הוא לכל node של sort/hash ולכל connection, אז קפיצת traffic הופכת את זה ל-OOM שמפיל את כל השרת. מעלים אותו לכל role או לכל session." },
    { en: "Editing postgresql.conf and forgetting the restart. pending_restart = t sits unnoticed until a failover months later brings up a server with surprise settings.", he: "לערוך את postgresql.conf ולשכוח restart. הדגל pending_restart יושב בלי שאף אחד שם לב, עד ש-failover אחרי כמה חודשים מעלה שרת עם הגדרות מפתיעות." },
    { en: "Pushing autovacuum harder when the real cause is a long transaction or a stale replication slot holding back the xmin horizon; no number of workers can remove rows someone can still see.", he: "להגביר את autovacuum כשהסיבה האמיתית היא טרנזקציה ארוכה או replication slot ישן שמחזיק את אופק ה-xmin; שום כמות של workers לא תמחק שורות שמישהו עדיין רואה." },
    { en: "A global statement_timeout that also kills backups, index builds and migrations. Put timeouts on roles.", he: "להגדיר statement_timeout גלובלי שהורג גם גיבויים, בניית index-ים ו-migrations. שמים timeouts על roles." }
  ],
  interview: [
    { q: { en: "(Junior) How do you know whether changing a PostgreSQL setting needs a restart?", he: "(Junior) איך יודעים אם שינוי הגדרה ב-PostgreSQL דורש restart?" },
      a: { en: "Look at pg_settings.context. postmaster means a full restart (shared_buffers, max_connections, shared_preload_libraries). sighup means a reload with pg_reload_conf(). user/superuser settings can even be set per role, database or session. After editing, pending_restart shows a change that is still waiting for a restart.", he: "מסתכלים על העמודה context ב-pg_settings. הערך postmaster אומר restart מלא (shared_buffers, max_connections, shared_preload_libraries). הערך sighup אומר reload עם <code>pg_reload_conf()</code>. הגדרות מסוג user או superuser אפשר אפילו לקבוע לכל role, database או session. אחרי עריכה, העמודה pending_restart מראה שינוי שעדיין מחכה ל-restart." } },
    { q: { en: "(Mid) The app team wants work_mem = 256MB because a report spills to disk. What do you answer?", he: "(Mid) צוות האפליקציה מבקש work_mem של 256MB כי דוח גולש לדיסק. מה אתה עונה?" },
      a: { en: "Not globally. work_mem applies per sort/hash node, per connection and per parallel worker, so 300 connections × 3 nodes × 256 MB is 225 GB in the worst case. I'd set it on the reporting role (ALTER ROLE reporting SET work_mem = '256MB') or with SET LOCAL in that transaction, confirm with temp_bytes and log_temp_files that the spill stopped, and check whether an index that provides the sort order removes the sort entirely.", he: "לא גלובלית. work_mem חל לכל node של sort/hash, לכל connection ולכל parallel worker, אז 300 connections כפול 3 nodes כפול 256 MB זה 225 GB במקרה הגרוע. הייתי קובע אותו על ה-role של הדוחות (<code>ALTER ROLE reporting SET work_mem = '256MB'</code>) או עם SET LOCAL בתוך אותה טרנזקציה, מוודא עם temp_bytes ו-log_temp_files שהגלישה הפסיקה, ובודק אם index שנותן את סדר המיון מבטל את ה-sort לגמרי." } },
    { q: { en: "(Senior) Write latency spikes every few minutes on a busy primary. How do you investigate and fix it?", he: "(Senior) ה-latency של כתיבות קופץ כל כמה דקות על primary עמוס. איך אתה חוקר ומתקן?" },
      a: { en: "Suspect checkpoints. Compare num_requested with num_timed (pg_stat_checkpointer on 17+, checkpoints_req vs checkpoints_timed in pg_stat_bgwriter before), read the log_checkpoints lines for buffers written and write/sync time, and correlate with disk IOPS. If most are requested, raise max_wal_size so checkpoint_timeout fires first (and lengthen it to 15 min), keep completion_target at 0.9, enable wal_compression. State the trade-off: longer crash recovery and more pg_wal disk. Also check that the disk is not at its IOPS cap and that the full-page-write WAL bursts are not choking replication.", he: "חושדים ב-checkpoints. משווים את num_requested ל-num_timed (ב-pg_stat_checkpointer מגרסה 17, ולפני זה checkpoints_req מול checkpoints_timed ב-pg_stat_bgwriter), קוראים את שורות log_checkpoints כדי לראות כמה buffers נכתבו ומה זמני ה-write וה-sync, ומצליבים עם IOPS של הדיסק. אם רובם requested, מעלים את max_wal_size כדי ש-checkpoint_timeout יופעל קודם (ומאריכים אותו ל-15 דקות), משאירים את completion_target על 0.9 ומפעילים wal_compression. אומרים את המחיר: crash recovery ארוך יותר ויותר דיסק ל-pg_wal. בודקים גם שהדיסק לא בתקרת ה-IOPS, ושפרצי ה-WAL של full page writes לא חונקים את ה-replication." } },
    { q: { en: "(Principal) You run 300 PostgreSQL clusters. How do you manage their configuration so it stays correct?", he: "(Principal) אתה מריץ 300 clusters של PostgreSQL. איך מנהלים את הקונפיגורציה שלהם כך שתישאר נכונה?" },
      a: { en: "Config as code: a few versioned profiles (OLTP small/large, analytics) expressed as formulas of instance size, applied through Terraform parameter groups or the operator (Patroni, CloudNativePG), never by hand. Drift detection: a job compares pg_settings (source <> 'default') against the profile and flags pending_restart. The safety rails (timeouts per role) are part of the baseline. Changes roll out as a canary: a few clusters, compare p99 latency, checkpoints and temp spills, then the fleet. Every override has a ticket or comment explaining why, so the knowledge survives people leaving.", he: "קונפיגורציה כקוד: כמה פרופילים עם גרסאות (OLTP קטן וגדול, analytics) שמוגדרים כנוסחה של גודל ה-instance, ומוחלים דרך parameter groups ב-Terraform או דרך ה-operator (כמו Patroni או CloudNativePG), אף פעם לא ידנית. זיהוי drift: job משווה את pg_settings (כל מה שה-source שלו אינו default) לפרופיל, ומסמן pending_restart. מעקות הבטיחות (timeouts לכל role) הם חלק מה-baseline. שינויים יוצאים ב-canary: כמה clusters, משווים p99 latency, checkpoints וגלישות temp, ורק אז לכל הצי. לכל חריגה יש ticket או הערה שמסבירה למה, כדי שהידע לא ייעלם כשאנשים עוזבים." } }
  ],
  quiz: [
    { q: { en: "What does effective_cache_size do?", he: "מה עושה effective_cache_size?" },
      options: [
        { en: "Allocates a second cache on top of shared_buffers", he: "מקצה cache שני מעל shared_buffers" },
        { en: "Only tells the planner how much data is likely cached, which influences index scan choices", he: "רק מספר ל-planner כמה data כנראה נמצא ב-cache, וזה משפיע על בחירת index scans" },
        { en: "Limits the Linux page cache used by PostgreSQL", he: "מגביל את ה-page cache של Linux ש-PostgreSQL משתמש בו" },
        { en: "Sets the memory for each sort operation", he: "קובע את הזיכרון לכל פעולת sort" }
      ], answer: 1,
      explain: { en: "It allocates nothing. It is a hint for the planner's cost model; sort memory is work_mem.", he: "הוא לא מקצה כלום. זה רמז למודל העלויות של ה-planner; זיכרון ה-sort הוא work_mem." } },
    { q: { en: "pg_stat_checkpointer shows num_requested much higher than num_timed. What is the usual fix?", he: "ה-view pg_stat_checkpointer מראה num_requested הרבה יותר גבוה מ-num_timed. מה התיקון הרגיל?" },
      options: [
        { en: "Lower checkpoint_timeout to 1 minute", he: "להוריד את checkpoint_timeout לדקה אחת" },
        { en: "Turn off full_page_writes", he: "לכבות את full_page_writes" },
        { en: "Raise max_wal_size so checkpoints are triggered by time, not WAL volume", he: "להעלות את max_wal_size כדי שה-checkpoints יופעלו לפי זמן ולא לפי נפח WAL" },
        { en: "Raise shared_buffers to 75% of RAM", he: "להעלות את shared_buffers ל-75% מה-RAM" }
      ], answer: 2,
      explain: { en: "Requested checkpoints mean max_wal_size fills before the timeout. Turning off full_page_writes risks corruption after a crash.", he: "checkpoints מאולצים אומרים ש-max_wal_size מתמלא לפני ה-timeout. כיבוי full_page_writes מסכן ב-corruption אחרי crash." } },
    { q: { en: "A 400M-row table with default autovacuum settings: roughly how many dead rows pile up before autovacuum vacuums it (ignoring PG 18's max threshold)?", he: "טבלה של 400 מיליון שורות עם הגדרות autovacuum ברירת מחדל: בערך כמה dead rows יצטברו לפני ש-autovacuum יטפל בה (בלי תקרת ה-max threshold של PG 18)?" },
      options: [
        { en: "50", he: "50" },
        { en: "About 4 million (1%)", he: "בערך 4 מיליון (1%)" },
        { en: "About 80 million (20%)", he: "בערך 80 מיליון (20%)" },
        { en: "None; it vacuums every minute regardless", he: "אף אחת; הוא עושה vacuum כל דקה בלי קשר" }
      ], answer: 2,
      explain: { en: "Threshold 50 + scale_factor 0.2 × 400M ≈ 80M. That is why big tables get a per-table scale_factor like 0.01.", he: "סף של 50 ועוד scale_factor של 0.2 כפול 400 מיליון זה בערך 80 מיליון. בגלל זה טבלאות גדולות מקבלות scale_factor משלהן, כמו 0.01." } },
    { q: { en: "Where should statement_timeout usually be set?", he: "איפה בדרך כלל כדאי לקבוע statement_timeout?" },
      options: [
        { en: "Globally in postgresql.conf, at 5 seconds", he: "גלובלית ב-postgresql.conf, על 5 שניות" },
        { en: "Per role: short for the app, longer for analysts, none for backups", he: "לכל role: קצר לאפליקציה, ארוך יותר לאנליסטים, ובלי בכלל לגיבויים" },
        { en: "Nowhere; timeouts hide problems", he: "בשום מקום; timeouts מסתירים בעיות" },
        { en: "Only in the connection pooler", he: "רק ב-connection pooler" }
      ], answer: 1,
      explain: { en: "Different workloads need different limits; a short global timeout breaks pg_dump and index builds.", he: "workloads שונים צריכים מגבלות שונות; timeout קצר וגלובלי שובר את pg_dump ואת בניית ה-index-ים." } }
  ],
  related: ["staff-postgres-at-scale", "db-query-debugging", "db-workers-threads-pools", "db-managed-cloud", "db-operations"]
});

INFRA.lessons.push({
  id: "dba-postgres-major-upgrades",
  track: "data",
  order: 101,
  icon: "⏫",
  level: 3,
  minutes: 18,
  title: { en: "PostgreSQL Major Version Upgrades", he: "שדרוג גרסה ראשית ב-PostgreSQL" },
  tldr: {
    en: "A minor upgrade is a binary swap and a restart; a major upgrade changes the catalog, so you need pg_upgrade (minutes of downtime, --check first, --link for speed) or logical replication into a new cluster (seconds of downtime, more moving parts). Either way: rebuild planner statistics before traffic hits, upgrade extensions, rehearse on production-sized data, and decide your rollback before you start.",
    he: "שדרוג minor הוא החלפת binaries ו-restart; שדרוג major משנה את ה-catalog, ולכן צריך pg_upgrade (דקות של downtime, קודם הרצת בדיקה, ואז מצב link בשביל מהירות) או logical replication ל-cluster חדש (שניות של downtime, יותר חלקים זזים). בשתי הדרכים: בונים מחדש את הסטטיסטיקות של ה-planner לפני שה-traffic מגיע, משדרגים extensions, עושים חזרה גנרלית על data בגודל של פרודקשן, ומחליטים על ה-rollback לפני שמתחילים."
  },
  intro: {
    en: `<p>A letter from your cloud provider: your PostgreSQL version has reached end of life, and from next month you'll pay extra for "extended support". The database is a few terabytes, checkout depends on it, and the last person who upgraded it left two years ago. Your manager asks one question: how long will we be down?</p>
<p>The honest answer is "it depends on the method we choose, and on what we prepare". One method takes minutes, another takes seconds and more work, and in both of them the dangerous part comes after the upgrade itself has succeeded.</p>
<p>By the end you'll be able to choose a method, run it, avoid the classic slow morning after, and write a runbook with a way back.</p>`,
    he: `<p>הגיע מכתב מספק הענן: גרסת ה-PostgreSQL שלכם הגיעה ל-end of life, ומהחודש הבא תשלמו תוספת על "extended support". ה-database שוקל כמה טרה-בייט, ה-checkout תלוי בו, ומי ששדרג אותו בפעם הקודמת עזב לפני שנתיים. המנהל שלך שואל שאלה אחת: כמה זמן נהיה למטה?</p>
<p>התשובה הכנה היא "תלוי באיזו שיטה נבחר ומה נכין מראש". שיטה אחת לוקחת דקות, אחרת לוקחת שניות ודורשת יותר עבודה, ובשתיהן החלק המסוכן מגיע אחרי שהשדרוג עצמו הצליח.</p>
<p>בסוף השיעור תדע לבחור שיטה, להריץ אותה, להימנע מהבוקר האיטי הקלאסי שאחרי, ולכתוב runbook שיש בו גם דרך חזרה.</p>`
  },
  analogy: {
    en: "A minor upgrade is changing the tyres: same car, back on the road in minutes. A major upgrade is moving house. pg_upgrade is the moving company that carries the furniture overnight while you are locked out; it is fast, but on the first morning you don't know where anything is (no statistics). Logical replication is building the new house next door, furnishing it while you still live in the old one, and walking over when it is ready, as long as you remember the things that do not move by themselves (sequences, schema changes).",
    he: "שדרוג minor הוא החלפת צמיגים: אותה מכונית, חוזרים לכביש תוך דקות. שדרוג major הוא מעבר דירה. pg_upgrade הוא חברת ההובלה שמעבירה את הרהיטים בלילה כשאתה נעול בחוץ; זה מהיר, אבל בבוקר הראשון אתה לא יודע איפה שום דבר נמצא (אין סטטיסטיקות). logical replication הוא לבנות את הבית החדש ליד, לרהט אותו בזמן שאתה עוד גר בישן, ולעבור כשהוא מוכן, בתנאי שאתה זוכר את הדברים שלא עוברים לבד (sequences ושינויי schema)."
  },
  sections: [
    {
      h: { en: "Minor or major: a restart or a project", he: "שדרוג minor או major: פעם restart ופעם פרויקט" },
      body: {
        en: `<p>First, check which kind of upgrade this is. PostgreSQL versions are <code>MAJOR.MINOR</code>, for example 17.6 or 18.1. <strong>Minor</strong> releases come every quarter, fix only bugs and security issues, and never change the format on disk. You install new binaries and restart, which takes seconds, or do a switchover on an HA cluster. The real risk is skipping them. Do read the release notes, and look for lines such as "after upgrading, REINDEX…".</p>
<p><strong>Major</strong> releases come every autumn, and may change the system catalogs (PostgreSQL's own tables about your tables), the internal format of some data types and indexes, and behaviour. So the binaries of version 18 can't open a data directory of version 16, and something has to convert it. Each major is supported for 5 years: PostgreSQL 13 reached end of life in November 2025 and 14 in November 2026. After that the cloud providers charge for "extended support", which is how many teams discover that they have an upgrade project.</p>
<p>There are three ways to do the conversion. The column to compare is the downtime, and what it grows with:</p>
<table><tr><th>Method</th><th>Downtime</th><th>Best for</th></tr>
<tr><td><code>pg_dump</code> + <code>pg_restore</code></td><td>Hours (scales with data size)</td><td>Small databases, or changing platform or encoding</td></tr>
<tr><td><code>pg_upgrade --link</code></td><td>Minutes (scales with number of objects, not data size)</td><td>Most self-managed upgrades</td></tr>
<tr><td>Logical replication (blue/green)</td><td>Seconds at the switchover</td><td>Large, critical databases; also cross-platform moves</td></tr></table>
<p>For our few terabytes the first row is out, because hours of downtime aren't acceptable. The choice is between minutes with little work and seconds with a lot of it.</p>
<blockquote>💡 Real world: you may skip versions. Going 13 → 18 in one pg_upgrade is supported and common. You still read the release notes of every major in between, looking for incompatibilities: removed functions, changed defaults, the PG 15 change to the privileges on the public schema.</blockquote>
<p>Let's start with the way most self-managed upgrades go. How can a tool convert terabytes in minutes?</p>`,
        he: `<p>קודם בודקים איזה סוג של שדרוג זה. גרסאות PostgreSQL נראות כמו <code>MAJOR.MINOR</code>, למשל 17.6 או 18.1. גרסאות <strong>minor</strong> יוצאות כל רבעון, מתקנות רק באגים ובעיות אבטחה, ואף פעם לא משנות את הפורמט בדיסק. מתקינים binaries חדשים ועושים restart, וזה לוקח שניות, או עושים switchover ב-cluster עם HA. הסיכון האמיתי הוא לדלג עליהן. כן קוראים את ה-release notes, ומחפשים שורות כמו "after upgrading, REINDEX…".</p>
<p>גרסאות <strong>major</strong> יוצאות כל סתיו, ויכולות לשנות את ה-system catalogs (הטבלאות שבהן PostgreSQL שומר מידע על הטבלאות שלך), את הפורמט הפנימי של חלק מסוגי ה-data וה-index-ים, ואת ההתנהגות. לכן ה-binaries של גרסה 18 לא יכולים לפתוח data directory של גרסה 16, ומישהו צריך להמיר אותו. כל major נתמכת 5 שנים: גרסה 13 הגיעה ל-end of life בנובמבר 2025, וגרסה 14 בנובמבר 2026. אחרי זה ספקי הענן גובים כסף על "extended support", וכך הרבה צוותים מגלים שיש להם פרויקט שדרוג.</p>
<p>יש שלוש דרכים לעשות את ההמרה. העמודה שכדאי להשוות היא ה-downtime, ולפי מה הוא גדל:</p>
<table><tr><th>שיטה</th><th>Downtime</th><th>מתאים ל</th></tr>
<tr><td><code>pg_dump</code> + <code>pg_restore</code></td><td>שעות (גדל עם כמות ה-data)</td><td>databases קטנים, או מעבר פלטפורמה או encoding</td></tr>
<tr><td><code>pg_upgrade --link</code></td><td>דקות (גדל עם מספר האובייקטים, לא עם גודל ה-data)</td><td>רוב השדרוגים בניהול עצמי</td></tr>
<tr><td>Logical replication (blue/green)</td><td>שניות ברגע ה-switchover</td><td>databases גדולים וקריטיים; גם מעבר בין פלטפורמות</td></tr></table>
<p>בשביל כמה הטרה-בייטים שלנו השורה הראשונה נופלת, כי שעות של downtime לא באות בחשבון. הבחירה היא בין דקות עם מעט עבודה לבין שניות עם הרבה עבודה.</p>
<blockquote>💡 מהשטח: מותר לדלג על גרסאות. מעבר מ-13 ל-18 ב-pg_upgrade אחד נתמך ונפוץ. עדיין קוראים את ה-release notes של כל major בדרך ומחפשים חוסר תאימות: פונקציות שהוסרו, ברירות מחדל שהשתנו, והשינוי של PG 15 בהרשאות על ה-public schema.</blockquote>
<p>נתחיל בדרך שבה נעשים רוב השדרוגים בניהול עצמי. איך כלי אחד ממיר טרה-בייטים בדקות?</p>`
      }
    },
    {
      h: { en: "pg_upgrade: how terabytes take minutes, and what you give up", he: "הכלי pg_upgrade: איך טרה-בייטים לוקחים דקות, ועל מה מוותרים" },
      body: {
        en: `<p>The trick is that <code>pg_upgrade</code> doesn't convert your rows. It takes an empty new cluster, dumps only the <em>schema</em> from the old one, restores it into the new one, and then brings the data files across unchanged. The slow part is the schema, so the time depends on the number of tables and indexes. How the files come across is up to you:</p>
<ul><li><code>--copy</code> (default): copies every file. It's safe and the old cluster stays usable, but it needs 2× the disk and time that grows with the size.</li>
<li><code>--link</code>: makes hard links, in seconds for any size. After the new cluster has started, the old one must <strong>never</strong> be started again, because both point at the same files.</li>
<li><code>--clone</code>: makes reflinks on XFS, Btrfs or APFS, with the speed of link and the safety of copy. <code>--swap</code> (PG 18) moves whole directories. It's the fastest mode, and it too leaves the old cluster unusable.</li></ul>
<p>Whatever you choose, the first run is a rehearsal: <code>--check</code> compares the two clusters and changes nothing, even while the old server is working. Look for the line that isn't <code>ok</code>:</p>
<pre># both versions installed side by side; old server stopped for the real run
/usr/lib/postgresql/18/bin/pg_upgrade \\
  --old-bindir=/usr/lib/postgresql/16/bin --new-bindir=/usr/lib/postgresql/18/bin \\
  --old-datadir=/var/lib/postgresql/16/main --new-datadir=/var/lib/postgresql/18/main \\
  --link --jobs=8 --check          # 1) dry run while the old server is still up

Performing Consistency Checks on Old Live Server
Checking cluster versions                                   ok
Checking for incompatible "aclitem" data type               ok
Checking for presence of required libraries                 fatal
Your installation references loadable libraries that are missing from the
new installation.  ... loadable_libraries.txt

# 2) install the missing extension packages for 18, re-run --check until clean
# 3) stop old, run without --check (typically 1-10 min), start new</pre>
<p>This check failed because an extension's library isn't installed for version 18, and the file it names says which one. Better to learn it now than at 02:00, so run <code>--check</code> days before. Other common failures are user tables with <code>reg*</code> column types such as <code>regproc</code>, and unlogged tables or replication slots that need special handling. One thing it won't remind you of: pg_upgrade doesn't copy <code>pg_hba.conf</code> and <code>postgresql.conf</code>, so carry them over yourself.</p>
<p>Your streaming replicas aren't upgraded either. You can rebuild them from the new primary, which is simple and slow for big data. Or you can use the documented <code>rsync --hard-links</code> procedure while the standbys are stopped, which is fast and easy to get wrong. Clusters managed by <a href="#/lesson/db-postgres-ha-patroni">Patroni</a> follow the same idea with their own runbook.</p>
<blockquote>⚠️ Production tip: with <code>--link</code>, your rollback is no longer "start the old cluster". It's a restore from backup, or a failover to a standby that you deliberately left on the old version. Take a fresh base backup right before, and know how long restoring it takes.</blockquote>
<p>Four minutes later the new server is up and answers queries. It's tempting to open the doors. Don't, not yet.</p>`,
        he: `<p>הטריק הוא ש-<code>pg_upgrade</code> לא ממיר את השורות שלך. הוא לוקח cluster חדש וריק, עושה dump רק ל-<em>schema</em> מהישן, משחזר אותו בחדש, ואז מעביר את קבצי ה-data כמו שהם. החלק האיטי הוא ה-schema, ולכן הזמן תלוי במספר הטבלאות וה-index-ים. איך הקבצים עוברים, זו בחירה שלך:</p>
<ul><li><code>--copy</code> (ברירת מחדל): מעתיק כל קובץ. זה בטוח וה-cluster הישן נשאר שמיש, אבל צריך פי 2 דיסק, והזמן גדל עם הגודל.</li>
<li><code>--link</code>: יוצר hard links, תוך שניות לכל גודל. אחרי שה-cluster החדש עלה, את הישן <strong>אסור</strong> להפעיל שוב, כי שניהם מצביעים על אותם קבצים.</li>
<li><code>--clone</code>: יוצר reflinks על XFS, על Btrfs או על APFS, במהירות של link ובבטיחות של copy. האפשרות <code>--swap</code> (מ-PG 18) מזיזה תיקיות שלמות. זה ה-mode המהיר ביותר, וגם הוא משאיר את ה-cluster הישן לא שמיש.</li></ul>
<p>בכל mode שתבחר, הריצה הראשונה היא חזרה: <code>--check</code> משווה בין שני ה-clusters ולא משנה כלום, אפילו בזמן שהשרת הישן עובד. חפש את השורה שלא כתוב בה <code>ok</code>:</p>
<pre># both versions installed side by side; old server stopped for the real run
/usr/lib/postgresql/18/bin/pg_upgrade \\
  --old-bindir=/usr/lib/postgresql/16/bin --new-bindir=/usr/lib/postgresql/18/bin \\
  --old-datadir=/var/lib/postgresql/16/main --new-datadir=/var/lib/postgresql/18/main \\
  --link --jobs=8 --check          # 1) dry run while the old server is still up

Performing Consistency Checks on Old Live Server
Checking cluster versions                                   ok
Checking for incompatible "aclitem" data type               ok
Checking for presence of required libraries                 fatal
Your installation references loadable libraries that are missing from the
new installation.  ... loadable_libraries.txt

# 2) install the missing extension packages for 18, re-run --check until clean
# 3) stop old, run without --check (typically 1-10 min), start new</pre>
<p>הבדיקה נכשלה כי הספרייה של extension מסוים לא מותקנת לגרסה 18, והקובץ שמופיע בפלט אומר איזו. עדיף לגלות את זה עכשיו ולא ב-02:00 בלילה, אז מריצים <code>--check</code> כמה ימים לפני. כשלונות נפוצים אחרים הם טבלאות משתמש עם עמודות מסוג <code>reg*</code> כמו <code>regproc</code>, ו-unlogged tables או replication slots שצריכים טיפול מיוחד. דבר אחד הוא לא יזכיר לך: pg_upgrade לא מעתיק את <code>pg_hba.conf</code> ואת <code>postgresql.conf</code>, אז תעביר אותם בעצמך.</p>
<p>גם ה-streaming replicas שלך לא משודרגים. אפשר לבנות אותם מחדש מה-primary החדש, וזה פשוט ואיטי כשיש הרבה data. ואפשר להשתמש בתהליך המתועד של <code>rsync --hard-links</code> בזמן שה-standbys עצורים, וזה מהיר וקל לטעות בו. ב-clusters שמנוהלים ב-<a href="#/lesson/db-postgres-ha-patroni">Patroni</a> עובדים לפי אותו רעיון, עם runbook משלהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם <code>--link</code>, ה-rollback שלך הוא כבר לא "מפעילים את ה-cluster הישן". הוא שחזור מגיבוי, או failover ל-standby שהשארת בכוונה על הגרסה הישנה. קח base backup טרי ממש לפני, ודע כמה זמן לוקח לשחזר אותו.</blockquote>
<p>אחרי ארבע דקות השרת החדש למעלה ועונה ל-queries. מפתה לפתוח את הדלתות. עוד לא.</p>`
      }
    },
    {
      h: { en: "The slow morning after: statistics, extensions, collations", he: "הבוקר האיטי שאחרי: סטטיסטיקות, extensions ו-collations" },
      body: {
        en: `<p>The most common outage after an upgrade isn't a crash. It's <strong>missing planner statistics</strong>. The planner decides how to run a query by estimating how many rows match, and those estimates come from <code>pg_statistic</code>. Until PostgreSQL 18, pg_upgrade didn't carry that table over. The new cluster started without a clue, picked nested loops over millions of rows, and fell over when the morning traffic came. So this runs before you open the doors. Pick the part that fits your target version:</p>
<pre># up to PG 17 as the target: build stats in 3 passes (rough → full), usable within minutes
vacuumdb --all --analyze-in-stages --jobs=8

# PG 18 as the target: optimizer stats are carried over, but extended statistics
# (CREATE STATISTICS) and some extension stats are not, so fill only the gaps:
vacuumdb --all --analyze-in-stages --missing-stats-only --jobs=8
vacuumdb --all --analyze-only --jobs=8     # then refresh everything, so autovacuum counters are right

# check: tables never analyzed since the upgrade
SELECT relname, n_live_tup, last_analyze, last_autoanalyze
FROM pg_stat_user_tables
WHERE last_analyze IS NULL AND last_autoanalyze IS NULL
ORDER BY n_live_tup DESC LIMIT 20;</pre>
<p>The three passes of the first command go from rough to full, so the server is usable within minutes and gets better after that. On 18 and later most statistics do travel with you, and you only fill the gaps. The last query is your proof: large tables shouldn't appear in it.</p>
<p><strong>Extensions</strong> come next. The new binaries need the package that was built for the new major (PostGIS, pg_cron, TimescaleDB, pgvector…), and some have an order of their own: TimescaleDB must first be on a version that supports both majors. After the upgrade run <code>ALTER EXTENSION name UPDATE;</code>, and find the ones left behind with <code>SELECT * FROM pg_available_extensions WHERE installed_version &lt;&gt; default_version;</code>.</p>
<p><strong>Collations</strong> are the quiet one. A collation is the rule for sorting text, and by default it comes from the operating system. If the upgrade also moves you to a newer glibc, as in the famous glibc 2.28 change, the order may change, and every B-tree index on text silently becomes wrong. Plan a <code>REINDEX</code> of text indexes, and check them with <code>bt_index_check</code> from <code>amcheck</code>. For the future, the <code>builtin</code> provider with C.UTF-8 (PG 17+) sorts the same way whatever the OS does. ICU frees you from glibc as well, but it has library versions of its own to watch.</p>
<blockquote>💡 Real world: the upgrade itself took 4 minutes. The incident was the next 40 minutes of slow checkout, because ANALYZE was "a step for the morning". Make statistics a gate of the runbook, not a follow-up task.</blockquote>
<p>All of this, together with the upgrade, is still minutes of downtime. What if minutes are too much?</p>`,
        he: `<p>התקלה הנפוצה ביותר אחרי שדרוג היא לא crash. היא <strong>סטטיסטיקות חסרות ל-planner</strong>. ה-planner מחליט איך להריץ query לפי הערכה של כמה שורות מתאימות, וההערכות האלה מגיעות מ-<code>pg_statistic</code>. עד PostgreSQL 18, הכלי pg_upgrade לא העביר את הטבלה הזאת. ה-cluster החדש עלה בלי מושג, בחר nested loops על מיליוני שורות, וקרס כשהגיע ה-traffic של הבוקר. לכן מריצים את זה לפני שפותחים את הדלתות. בחר את החלק שמתאים לגרסת היעד שלך:</p>
<pre># up to PG 17 as the target: build stats in 3 passes (rough → full), usable within minutes
vacuumdb --all --analyze-in-stages --jobs=8

# PG 18 as the target: optimizer stats are carried over, but extended statistics
# (CREATE STATISTICS) and some extension stats are not, so fill only the gaps:
vacuumdb --all --analyze-in-stages --missing-stats-only --jobs=8
vacuumdb --all --analyze-only --jobs=8     # then refresh everything, so autovacuum counters are right

# check: tables never analyzed since the upgrade
SELECT relname, n_live_tup, last_analyze, last_autoanalyze
FROM pg_stat_user_tables
WHERE last_analyze IS NULL AND last_autoanalyze IS NULL
ORDER BY n_live_tup DESC LIMIT 20;</pre>
<p>שלושת הסבבים של הפקודה הראשונה הולכים מגס למלא, אז השרת שמיש תוך דקות ומשתפר אחר כך. מגרסה 18 רוב הסטטיסטיקות כן עוברות איתך, ורק משלימים את החסר. ה-query האחרון הוא ההוכחה: טבלאות גדולות לא אמורות להופיע בו.</p>
<p>אחר כך באים ה-<strong>extensions</strong>. ה-binaries החדשים צריכים את החבילה שנבנתה ל-major החדשה (PostGIS, pg_cron, TimescaleDB, pgvector…), ולחלק מהם יש סדר משלהם: TimescaleDB חייב להיות קודם בגרסה שתומכת בשתי ה-majors. אחרי השדרוג מריצים <code>ALTER EXTENSION name UPDATE;</code>, ומוצאים את אלה שנשארו מאחור עם <code>SELECT * FROM pg_available_extensions WHERE installed_version &lt;&gt; default_version;</code>.</p>
<p>הבעיה השקטה היא ה-<strong>collations</strong>. collation הוא הכלל שלפיו ממיינים טקסט, וכברירת מחדל הוא מגיע ממערכת ההפעלה. אם השדרוג מעביר אותך גם ל-glibc חדש יותר, כמו בשינוי המפורסם של glibc 2.28, הסדר עלול להשתנות, וכל B-tree index על טקסט הופך לשגוי בשקט. מתכננים <code>REINDEX</code> ל-index-ים על טקסט, ובודקים אותם עם <code>bt_index_check</code> מתוך <code>amcheck</code>. לעתיד, ה-provider בשם <code>builtin</code> עם C.UTF-8 (מגרסה PG 17) ממיין אותו דבר, לא משנה מה קורה במערכת ההפעלה. גם ICU משחרר אותך מ-glibc, אבל יש לו גרסאות ספרייה משלו שצריך לעקוב אחריהן.</p>
<blockquote>💡 מהשטח: השדרוג עצמו לקח 4 דקות. התקלה הייתה 40 הדקות שאחריו של checkout איטי, כי ה-ANALYZE היה "משימה לבוקר". הפוך את הסטטיסטיקות לשער ב-runbook, לא למשימת המשך.</blockquote>
<p>כל זה, יחד עם השדרוג, הוא עדיין דקות של downtime. ומה אם גם דקות זה יותר מדי?</p>`
      }
    },
    {
      h: { en: "Down to seconds: blue/green with logical replication", he: "יורדים לשניות: blue/green עם logical replication" },
      body: {
        en: `<p>Then you build the new cluster while the old one is still working. Ordinary streaming replication can't do it, because it ships WAL bytes and both sides must be the same major. <strong>Logical replication</strong> sends <em>row changes</em>, so the receiving side may run another version. The old cluster is called blue and the new one green. Follow which command runs on which side:</p>
<pre>-- on blue (old, e.g. 14): wal_level = logical (needs a restart, plan it early)
CREATE PUBLICATION upg FOR ALL TABLES;

-- on green (new, 18): schema first, logical replication does not copy DDL
pg_dump --schema-only -d app -h blue | psql -d app -h green
CREATE SUBSCRIPTION upg CONNECTION 'host=blue dbname=app user=repl'
  PUBLICATION upg;        -- initial copy of every table, then streaming changes

-- watch the lag
SELECT subname, received_lsn, latest_end_lsn, latest_end_time FROM pg_stat_subscription;</pre>
<p>Blue publishes its tables. Green got an empty schema, copies every table, and then keeps receiving the changes. When the last query shows that it has caught up, you have two live copies on two versions. But they aren't identical. These things <strong>don't</strong> replicate, and will bite you at the cutover:</p>
<ul><li><strong>DDL</strong>: freeze schema changes for the whole window, or apply each one on both sides.</li>
<li><strong>Sequences</strong>: green's sequences still start at 1. At the cutover copy them with <code>setval()</code>, plus a safety gap, or the first insert fails with a duplicate key. PostgreSQL 19 can synchronize sequences, but only when the old side is already on 19.</li>
<li><strong>UPDATE and DELETE on tables without a primary key</strong> fail on blue, unless you add a key or set <code>REPLICA IDENTITY FULL</code> (slow). Find these tables before you start.</li>
<li>Large objects, and in older versions also TRUNCATE and partitioned tables: check what your source version supports.</li></ul>
<p>The cutover itself is short. Stop the writes (pause the pooler, or make the app read-only), wait until the lag is 0, copy the sequences, run ANALYZE if you haven't, point the pooler or DNS at green, and resume. With <code>PAUSE</code> and <code>RESUME</code> in PgBouncer it's often under 30 seconds. For a way back, create a reverse subscription (green → blue) <em>before</em> the cutover, so that blue keeps receiving the new writes for a few days.</p>
<blockquote>💡 Real world: AWS packages this as <strong>RDS Blue/Green Deployments</strong>. It uses logical replication under the hood for PostgreSQL major upgrades, the switchover usually takes under a minute, and guardrails abort it if the lag is too high. Cloud SQL offers an in-place major upgrade with an automatic backup before it. The commands are in <a href="#/lesson/db-managed-cloud">managed databases</a>, and the same warnings about DDL and tables without keys apply.</blockquote>
<p>Both methods work. What separates a boring night from a bad one is what you did in the weeks before it.</p>`,
        he: `<p>אז בונים את ה-cluster החדש בזמן שהישן עדיין עובד. streaming replication רגיל לא מתאים לזה, כי הוא שולח bytes של WAL ושני הצדדים חייבים להיות באותה major. שכפול לוגי, <strong>logical replication</strong>, שולח <em>שינויי שורות</em>, ולכן הצד המקבל יכול לרוץ בגרסה אחרת. ל-cluster הישן קוראים blue ולחדש green. עקוב איזו פקודה רצה באיזה צד:</p>
<pre>-- on blue (old, e.g. 14): wal_level = logical (needs a restart, plan it early)
CREATE PUBLICATION upg FOR ALL TABLES;

-- on green (new, 18): schema first, logical replication does not copy DDL
pg_dump --schema-only -d app -h blue | psql -d app -h green
CREATE SUBSCRIPTION upg CONNECTION 'host=blue dbname=app user=repl'
  PUBLICATION upg;        -- initial copy of every table, then streaming changes

-- watch the lag
SELECT subname, received_lsn, latest_end_lsn, latest_end_time FROM pg_stat_subscription;</pre>
<p>ה-blue מפרסם את הטבלאות שלו. ה-green קיבל schema ריק, מעתיק כל טבלה, ואז ממשיך לקבל את השינויים. כשה-query האחרון מראה שהוא הדביק את הפער, יש לך שני עותקים חיים בשתי גרסאות. אבל הם לא זהים. הדברים האלה <strong>לא</strong> משוכפלים, ויכאבו לך ברגע המעבר:</p>
<ul><li><strong>DDL</strong>: מקפיאים שינויי schema לכל החלון, או מריצים כל שינוי בשני הצדדים.</li>
<li><strong>Sequences</strong>: ה-sequences ב-green עדיין מתחילים מ-1. ברגע המעבר מעתיקים אותם עם <code>setval()</code>, ועוד מרווח ביטחון, אחרת ה-insert הראשון נכשל על duplicate key. ב-PostgreSQL 19 אפשר לסנכרן sequences, אבל רק כשגם הצד הישן כבר על גרסה 19.</li>
<li><strong>UPDATE ו-DELETE על טבלאות בלי primary key</strong> נכשלים ב-blue, אלא אם מוסיפים מפתח או מגדירים <code>REPLICA IDENTITY FULL</code> (איטי). מוצאים את הטבלאות האלה לפני שמתחילים.</li>
<li>Large objects, ובגרסאות ישנות גם TRUNCATE וטבלאות עם partitions: בודקים מה גרסת המקור שלך תומכת.</li></ul>
<p>המעבר עצמו קצר. עוצרים את הכתיבות (עושים pause ל-pooler או מעבירים את האפליקציה ל-read-only), מחכים שה-lag יגיע ל-0, מעתיקים את ה-sequences, מריצים ANALYZE אם עוד לא, מפנים את ה-pooler או את ה-DNS ל-green, וממשיכים. עם <code>PAUSE</code> ו-<code>RESUME</code> של PgBouncer זה הרבה פעמים פחות מ-30 שניות. בשביל דרך חזרה יוצרים subscription הפוך (מ-green ל-blue) <em>לפני</em> המעבר, כך ש-blue ממשיך לקבל את הכתיבות החדשות עוד כמה ימים.</p>
<blockquote>💡 מהשטח: ב-AWS זה ארוז בתור <strong>RDS Blue/Green Deployments</strong>. מאחורי הקלעים זה logical replication בשדרוגי major של PostgreSQL, ה-switchover לוקח בדרך כלל פחות מדקה, ויש מעקות שמבטלים אותו אם ה-lag גבוה מדי. Cloud SQL מציע שדרוג major במקום, עם גיבוי אוטומטי לפניו. הפקודות נמצאות בשיעור על <a href="#/lesson/db-managed-cloud">databases מנוהלים</a>, ואותן אזהרות לגבי DDL וטבלאות בלי מפתח חלות גם שם.</blockquote>
<p>שתי השיטות עובדות. מה שמבדיל לילה משעמם מלילה רע הוא מה שעשית בשבועות שלפניו.</p>`
      }
    },
    {
      h: { en: "The runbook: rehearse, set gates, decide the way back first", he: "ה-runbook: חזרה גנרלית, שערים, והחלטה מראש על דרך חזרה" },
      body: {
        en: `<p>A major upgrade fails in the preparation, not at 02:00. This is an order that works, and each step answers a question you don't want to meet at night:</p>
<ol><li><strong>Take inventory</strong>: the current and target versions, extensions and their versions, tables without primary keys, data size, object count (the time of pg_upgrade grows with it), replicas, logical slots, and CDC consumers. <a href="#/lesson/data-cdc-debezium">Debezium</a>, for example, must be re-pointed after the move.</li>
<li><strong>Read the release notes</strong> of every major you cross. Search your code for removed functions and changed defaults, and run your test suite against the new version in CI.</li>
<li><strong>Rehearse on a production-sized clone</strong>, restored from last night's backup. Time every step. Run your top 50 queries from <code>pg_stat_statements</code> on the old and the new, and compare plans and latency.</li>
<li><strong>Decide on rollback before you start</strong>: copy mode (start the old cluster), a standby left on the old version, or the reverse logical subscription. Write into the plan where the point of no return is.</li>
<li><strong>Put gates on the night itself</strong>: <code>--check</code> clean → upgrade → statistics done → smoke tests → top queries within 20% of the baseline → open traffic. Any red gate means rollback, with no debate at 03:00.</li>
<li><strong>Follow up</strong>: watch <code>pg_stat_statements</code> for a week for new entries at the top, re-enable what you paused (cron jobs, CDC), rebuild replicas, and remove the old binaries only when you're sure.</li></ol>
<blockquote>⚠️ Production tip: freeze schema migrations from the day the rehearsal starts until the old cluster is gone. One "small" migration that ran only on blue is how a blue/green cutover breaks the app.</blockquote>
<p>Now you can answer your manager. With <code>pg_upgrade --link</code> we're down for minutes, plus the time for statistics, and the rehearsal will give us the exact number. With logical replication it's seconds, and it costs weeks of preparation and a schema freeze. Checkout decides which one is worth it.</p>
<p>What to remember: the upgrade is the easy part, statistics are part of the upgrade, and the way back is chosen before the start. To keep the freeze short, learn how to change a schema without locking everyone in <a href="#/lesson/staff-zero-downtime-migrations">zero-downtime migrations</a>. And once the new version is running, go over its settings with <a href="#/lesson/dba-postgres-config-tuning">configuration and memory tuning</a>.</p>`,
        he: `<p>שדרוג major נכשל בהכנה, לא ב-02:00 בלילה. זה סדר שעובד, וכל שלב בו עונה על שאלה שאתה לא רוצה לפגוש בלילה:</p>
<ol><li><strong>עושים מלאי</strong>: הגרסה הנוכחית והיעד, ה-extensions והגרסאות שלהם, טבלאות בלי primary key, גודל ה-data, מספר האובייקטים (זמן הריצה של pg_upgrade גדל איתו), replicas, logical slots ו-consumers של CDC. את <a href="#/lesson/data-cdc-debezium">Debezium</a>, למשל, צריך לכוון מחדש אחרי המעבר.</li>
<li><strong>קוראים את ה-release notes</strong> של כל major שעוברים דרכה. מחפשים בקוד פונקציות שהוסרו וברירות מחדל שהשתנו, ומריצים את ה-tests מול הגרסה החדשה ב-CI.</li>
<li><strong>עושים חזרה גנרלית על עותק בגודל של פרודקשן</strong>, משוחזר מהגיבוי של הלילה. מודדים זמן לכל שלב. מריצים את 50 ה-queries המובילים מ-<code>pg_stat_statements</code> על הישן ועל החדש, ומשווים plans ו-latency.</li>
<li><strong>מחליטים על rollback לפני שמתחילים</strong>: copy mode (מפעילים את ה-cluster הישן), standby שנשאר על הגרסה הישנה, או ה-subscription ההפוך. כותבים בתוכנית איפה נקודת האל-חזור.</li>
<li><strong>שמים שערים בלילה עצמו</strong>: <code>--check</code> נקי ← שדרוג ← סטטיסטיקות מוכנות ← smoke tests ← ה-queries המובילים בטווח של 20% מה-baseline ← פותחים traffic. כל שער אדום אומר rollback, בלי ויכוחים ב-03:00.</li>
<li><strong>עוקבים אחר כך</strong>: שבוע שלם מחפשים רשומות חדשות בראש <code>pg_stat_statements</code>, מחזירים את מה שעצרת (cron jobs, CDC), בונים מחדש replicas, ומוחקים את ה-binaries הישנים רק כשאתה בטוח.</li></ol>
<blockquote>⚠️ טיפ לפרודקשן: הקפא schema migrations מהיום שבו מתחילה החזרה הגנרלית ועד שה-cluster הישן נעלם. migration "קטן" אחד שרץ רק על blue הוא בדיוק הדרך שבה מעבר blue/green שובר את האפליקציה.</blockquote>
<p>עכשיו אפשר לענות למנהל. עם <code>pg_upgrade --link</code> נהיה למטה דקות, ועוד הזמן של הסטטיסטיקות, והחזרה הגנרלית תיתן לנו מספר מדויק. עם logical replication אלה שניות, במחיר של שבועות הכנה והקפאה של ה-schema. ה-checkout הוא שמחליט איזו מהן שווה את זה.</p>
<p>מה לזכור: השדרוג הוא החלק הקל, הסטטיסטיקות הן חלק מהשדרוג, ואת דרך החזרה בוחרים לפני ההתחלה. כדי שההקפאה תהיה קצרה, למד איך משנים schema בלי לנעול את כולם בשיעור על <a href="#/lesson/staff-zero-downtime-migrations">migrations בלי downtime</a>. וכשהגרסה החדשה רצה, עבור על ההגדרות שלה בעזרת השיעור על <a href="#/lesson/dba-postgres-config-tuning">כיוונון הגדרות וזיכרון</a>.</p>`
      }
    }
  ],
  diagram: `pg_upgrade (minutes of downtime)
  old v16 --stop--> pg_upgrade --link --> new v18 --> ANALYZE --> open traffic
                     (schema dump + hard links)       (gate!)

logical replication blue/green (seconds of downtime)
  app --> pooler --> BLUE v16 ==publication==> GREEN v18 (subscription, catching up)
                       |                          ^
  cutover: pause writes, lag=0, setval(sequences), ANALYZE, repoint pooler
  rollback: reverse subscription GREEN ==> BLUE created before cutover`,
  handsOn: [
    { cmd: "pg_upgrade -b /usr/lib/postgresql/16/bin -B /usr/lib/postgresql/18/bin -d /var/lib/postgresql/16/main -D /var/lib/postgresql/18/main --link --check", what: { en: "Dry-run compatibility checks while the old server is still running.", he: "בדיקות תאימות יבשות בזמן שהשרת הישן עדיין רץ." } },
    { cmd: "vacuumdb --all --analyze-in-stages --jobs=8", what: { en: "Rebuild planner statistics in three passes right after the upgrade (add --missing-stats-only on PG 18).", he: "בניית סטטיסטיקות ל-planner בשלושה סבבים מיד אחרי השדרוג (ב-PG 18 מוסיפים גם את האפשרות missing-stats-only)." } },
    { cmd: "psql -c \"SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname NOT IN ('pg_catalog','information_schema') AND NOT EXISTS (SELECT 1 FROM pg_constraint p WHERE p.conrelid=c.oid AND p.contype='p');\"", what: { en: "Find tables without a primary key before a logical-replication upgrade.", he: "מציאת טבלאות בלי primary key לפני שדרוג עם logical replication." } },
    { cmd: "psql -c \"SELECT name, installed_version, default_version FROM pg_available_extensions WHERE installed_version IS NOT NULL;\"", what: { en: "List installed extensions and whether an update is available.", he: "רשימת ה-extensions המותקנים, והאם יש להם עדכון." } }
  ],
  mnemonic: {
    en: "Check, Link, Analyze, Extensions, Rollback decided: CLEAR to upgrade.",
    he: "בודקים, מקשרים, עושים ANALYZE, מעדכנים extensions, ו-rollback מוחלט מראש: רק אז משדרגים."
  },
  pitfalls: [
    { en: "Opening traffic before statistics exist. The planner guesses, picks nested loops over millions of rows, and the first busy hour looks like an outage.", he: "לפתוח traffic לפני שיש סטטיסטיקות. ה-planner מנחש, בוחר nested loops על מיליוני שורות, והשעה העמוסה הראשונה נראית כמו תקלה." },
    { en: "Using --link and then planning to 'just start the old cluster' as rollback. Once the new cluster has started, the old one is unusable.", he: "להשתמש במצב link ואז לתכנן rollback של 'פשוט נפעיל את ה-cluster הישן'. אחרי שה-cluster החדש עלה, הישן כבר לא שמיש." },
    { en: "Forgetting sequences in a logical-replication cutover: the first INSERT on green hits a duplicate key.", he: "לשכוח את ה-sequences במעבר עם logical replication: ה-INSERT הראשון על green נתקל ב-duplicate key." },
    { en: "Upgrading the OS (glibc) together with PostgreSQL without reindexing text indexes, which silently corrupts lookups.", he: "לשדרג את מערכת ההפעלה (glibc) יחד עם PostgreSQL בלי REINDEX ל-index-ים על טקסט, מה שמשבש חיפושים בשקט." }
  ],
  interview: [
    { q: { en: "(Junior) What is the difference between a minor and a major PostgreSQL upgrade?", he: "(Junior) מה ההבדל בין שדרוג minor לשדרוג major ב-PostgreSQL?" },
      a: { en: "Minor (17.5 → 17.6) is bug and security fixes with the same on-disk format: install binaries, restart, seconds. Major (16 → 18) can change catalogs and formats, so the data directory must be converted with pg_upgrade, dump/restore, or replicated logically into a new cluster.", he: "שדרוג minor (מ-17.5 ל-17.6) הוא תיקוני באגים ואבטחה עם אותו פורמט בדיסק: מתקינים binaries, עושים restart, שניות. major (מ-16 ל-18) יכול לשנות catalogs ופורמטים, ולכן צריך להמיר את ה-data directory עם pg_upgrade, לעשות dump/restore, או לשכפל ב-logical replication ל-cluster חדש." } },
    { q: { en: "(Mid) Why is pg_upgrade --link fast, and what does it cost you?", he: "(Mid) למה pg_upgrade במצב link מהיר, ומה הוא עולה לך?" },
      a: { en: "It only migrates the schema and hard-links the data files instead of copying them, so time depends on object count, not data size. The cost: after the new cluster starts, the old data directory can't be used, so rollback means a backup restore or a standby kept on the old version.", he: "הוא מעביר רק את ה-schema ועושה hard link לקבצי ה-data במקום להעתיק אותם, ולכן הזמן תלוי במספר האובייקטים ולא בגודל ה-data. המחיר: אחרי שה-cluster החדש עלה, אי אפשר להשתמש ב-data directory הישן, אז rollback הוא שחזור מגיבוי או standby שהשארת על הגרסה הישנה." } },
    { q: { en: "(Senior) After an upgrade, queries are 50× slower. What happened and how do you fix it fast?", he: "(Senior) אחרי שדרוג, queries איטיים פי 50. מה קרה ואיך מתקנים מהר?" },
      a: { en: "Most likely missing statistics: pg_upgrade before 18 doesn't carry them, and even on 18 extended statistics are not carried. Confirm with pg_stat_user_tables (last_analyze and last_autoanalyze null) and EXPLAIN showing estimates like rows=1 against thousands of actual rows. Fix: vacuumdb --analyze-in-stages --jobs on the biggest, hottest tables first; it gives usable stats in minutes. Rollback is a last resort because it costs more downtime than ANALYZE.", he: "כנראה סטטיסטיקות חסרות: pg_upgrade לפני 18 לא מעביר אותן, וגם ב-18 extended statistics לא עוברות. מאמתים ב-pg_stat_user_tables (last_analyze ו-last_autoanalyze ריקים) וב-EXPLAIN שמראה הערכות כמו rows=1 מול אלפי שורות בפועל. התיקון: להריץ vacuumdb בשלבים ובמקביל (<code>--analyze-in-stages --jobs</code>), קודם על הטבלאות הגדולות והחמות; זה נותן סטטיסטיקות שמישות תוך דקות. rollback הוא מוצא אחרון, כי הוא עולה יותר downtime מ-ANALYZE." } },
    { q: { en: "(Senior) Walk me through a near-zero-downtime major upgrade of a 5 TB database.", he: "(Senior) תסביר איך עושים שדרוג major כמעט בלי downtime ל-database של 5 TB." },
      a: { en: "Logical replication blue/green: set wal_level=logical early, add primary keys or replica identity where missing, create the schema on the new cluster, publication on old, subscription on new, wait for the initial copy and lag near zero, analyze green, run read-only tests against it. Freeze DDL. Cutover: pause writes at the pooler, lag 0, setval all sequences, repoint, resume. Keep a reverse subscription for rollback, re-point CDC consumers, and watch the slot on the old side so it does not fill the disk.", he: "שיטת blue/green עם logical replication: מגדירים wal_level=logical מוקדם, מוסיפים primary keys או replica identity איפה שחסר, יוצרים את ה-schema ב-cluster החדש, publication בישן ו-subscription בחדש, מחכים להעתקה הראשונית ול-lag קרוב לאפס, עושים ANALYZE ל-green ומריצים עליו tests של קריאה. מקפיאים DDL. מעבר: pause לכתיבות ב-pooler, lag 0, setval לכל ה-sequences, מכוונים מחדש וממשיכים. שומרים subscription הפוך בשביל rollback, מכוונים מחדש את ה-consumers של CDC, ועוקבים אחרי ה-slot בצד הישן כדי שלא ימלא את הדיסק." } },
    { q: { en: "(Principal) You have 120 databases on versions 12 to 16 and extended support fees are coming. How do you run the program?", he: "(Principal) יש לך 120 databases בגרסאות 12 עד 16, ודמי extended support מתקרבים. איך אתה מריץ את התוכנית?" },
      a: { en: "Treat it as a fleet program, not 120 projects. Classify by size, criticality and blockers (tables without keys, extensions, OS changes). Pick two paths: in-place pg_upgrade/managed in-place for small and tolerant ones, blue/green for critical ones. Build automation and a standard runbook with gates (check, stats, plan comparison, rollback), pilot on low-risk databases, then waves with a calendar the product teams see. Target the latest major to buy 5 years, and make upgrades routine (one major per year) so the next round is boring. Track cost avoided and incidents.", he: "מתייחסים לזה כתוכנית לצי, לא כ-120 פרויקטים. מסווגים לפי גודל, קריטיות וחסמים (טבלאות בלי מפתח, extensions, שינויי מערכת הפעלה). בוחרים שני מסלולים: pg_upgrade במקום או שדרוג מנוהל במקום לקטנים והסלחניים, ו-blue/green לקריטיים. בונים אוטומציה ו-runbook אחיד עם שערים (בדיקה, סטטיסטיקות, השוואת plans, rollback), עושים pilot על databases בסיכון נמוך, ואז גלים לפי לוח זמנים שצוותי המוצר רואים. מכוונים לגרסה הכי חדשה כדי לקנות 5 שנים, והופכים שדרוגים לשגרה (major אחת בשנה) כדי שהסבב הבא יהיה משעמם. מודדים עלות שנחסכה ותקלות." } }
  ],
  quiz: [
    { q: { en: "Which pg_upgrade mode makes the old cluster unusable once the new one has started?", he: "איזה mode של pg_upgrade הופך את ה-cluster הישן ללא שמיש אחרי שהחדש עלה?" },
      options: [
        { en: "--copy", he: "--copy" },
        { en: "--link", he: "--link" },
        { en: "--check", he: "--check" },
        { en: "--jobs", he: "--jobs" }
      ], answer: 1,
      explain: { en: "--link hard-links the same data files into the new cluster; once the new server writes to them, the old one can't safely start.", he: "--link מקשר את אותם קבצי data ל-cluster החדש; אחרי שהשרת החדש כותב אליהם, הישן לא יכול לעלות בבטחה." } },
    { q: { en: "In a logical-replication upgrade, which of these is NOT replicated automatically?", he: "בשדרוג עם logical replication, מה מאלה לא משוכפל אוטומטית?" },
      options: [
        { en: "INSERTs into tables with a primary key", he: "פעולות INSERT לטבלאות עם primary key" },
        { en: "UPDATEs on tables with a primary key", he: "פעולות UPDATE על טבלאות עם primary key" },
        { en: "Sequence values and DDL", he: "ערכי sequences ו-DDL" },
        { en: "The initial table contents", he: "התוכן ההתחלתי של הטבלאות" }
      ], answer: 2,
      explain: { en: "Row changes and the initial copy are replicated; DDL and sequence positions are not, so you freeze DDL and setval() at cutover.", he: "שינויי שורות וההעתקה הראשונית משוכפלים; DDL ומיקום ה-sequences לא, ולכן מקפיאים DDL ועושים setval() במעבר." } },
    { q: { en: "What does pg_upgrade's run time mostly depend on in --link mode?", he: "במה תלוי בעיקר זמן הריצה של pg_upgrade במצב link?" },
      options: [
        { en: "Total data size in TB", he: "גודל ה-data הכולל ב-TB" },
        { en: "Number of objects (tables, indexes) in the schema", he: "מספר האובייקטים (טבלאות, index-ים) ב-schema" },
        { en: "Network bandwidth to the replicas", he: "רוחב הפס לרשת של ה-replicas" },
        { en: "The value of shared_buffers", he: "הערך של shared_buffers" }
      ], answer: 1,
      explain: { en: "Data files are linked, not copied; the schema dump and restore is the slow part, so tens of thousands of objects take longer.", he: "קבצי ה-data מקושרים ולא מועתקים; ה-dump והשחזור של ה-schema הם החלק האיטי, ולכן עשרות אלפי אובייקטים לוקחים יותר זמן." } }
  ],
  related: ["db-query-debugging", "db-managed-cloud", "staff-zero-downtime-migrations", "db-postgres-ha-patroni", "data-cdc-debezium", "dba-postgres-config-tuning"]
});

INFRA.lessons.push({
  id: "dba-security-roles-audit",
  track: "data",
  order: 102,
  icon: "🔐",
  level: 2,
  minutes: 16,
  title: { en: "Database Security: Roles, Privileges, Authentication & Audit", he: "אבטחת databases: roles, הרשאות, אימות ו-audit" },
  tldr: {
    en: "Give every workload its own role with only what it needs (owner, migrator, app, read-only), remember that GRANT covers existing objects only and ALTER DEFAULT PRIVILEGES covers future ones, lock the door with pg_hba.conf + SCRAM + TLS verify-full, record who did what with pgaudit, and rotate credentials without downtime by alternating two users or using cloud IAM tokens.",
    he: "תן לכל workload role משלו עם רק מה שהוא צריך (owner, migrator, app, read-only), זכור ש-GRANT חל רק על אובייקטים קיימים ו-ALTER DEFAULT PRIVILEGES על עתידיים, נעל את הדלת עם pg_hba.conf, SCRAM ו-TLS במצב verify-full, תעד מי עשה מה עם pgaudit, והחלף סיסמאות בלי downtime עם שני משתמשים לסירוגין או עם IAM tokens של הענן."
  },
  intro: {
    en: `<p>A security review lands on your desk, and the first finding is one line: "the application connects to the database as <code>postgres</code>". The developers shrug. It has worked like this for four years. The reviewer asks a second question: "and if somebody steals that password tonight, what can they do, and how would you know?"</p>
<p>Today the answers are "everything" and "we wouldn't". To change them you need five things, and they build on each other: separate roles, privileges that also cover tomorrow's tables, a controlled entrance, a record of what was done, and passwords that can be replaced without an outage.</p>
<p>By the end you'll be able to design all five for a real service, and explain to the reviewer what each one stops. The examples are PostgreSQL, with the MySQL equivalent where it differs.</p>`,
    he: `<p>דוח של סקירת אבטחה נוחת על השולחן שלך, והממצא הראשון הוא שורה אחת: "האפליקציה מתחברת ל-database בתור <code>postgres</code>". המפתחים מושכים בכתפיים, ככה זה עובד כבר ארבע שנים. הסוקר שואל שאלה שנייה: "ואם מישהו גונב את הסיסמה הזאת הלילה, מה הוא יכול לעשות, ואיך תדעו?"</p>
<p>היום התשובות הן "הכול" ו"לא נדע". כדי לשנות אותן צריך חמישה דברים, שנבנים אחד על השני: roles נפרדים, הרשאות שמכסות גם את הטבלאות של מחר, כניסה מבוקרת, תיעוד של מה שנעשה, וסיסמאות שאפשר להחליף בלי תקלה.</p>
<p>בסוף השיעור תדע לתכנן את כל החמישה ל-service אמיתי, ולהסביר לסוקר מה כל אחד מהם עוצר. הדוגמאות הן ב-PostgreSQL, עם המקבילה ב-MySQL איפה שהיא שונה.</p>`
  },
  analogy: {
    en: "A database is an office building. Roles are badges: the cleaner's badge opens every floor but no safe; the accountant's badge opens finance only. A badge given to a whole department (a group role) is easier to manage than a badge per person. pg_hba.conf is the guard at the entrance who checks which door you came through and how you prove who you are. TLS is the closed car that brings you there, so nobody reads your badge on the way. And pgaudit is the camera at every door: you hope you never need it, but after an incident it is the only thing that answers 'who opened the safe?'",
    he: "כל database הוא בניין משרדים. roles הם כרטיסי כניסה: הכרטיס של המנקה פותח כל קומה אבל אף כספת; הכרטיס של רואה החשבון פותח רק את הנהלת החשבונות. כרטיס שניתן למחלקה שלמה (group role) קל יותר לניהול מכרטיס לכל אדם. pg_hba.conf הוא השומר בכניסה שבודק מאיזו דלת הגעת ואיך אתה מוכיח מי אתה. TLS היא המכונית הסגורה שמביאה אותך לשם, כדי שאף אחד לא יקרא את הכרטיס שלך בדרך. ו-pgaudit היא המצלמה בכל דלת: אתה מקווה שלא תצטרך אותה, אבל אחרי אירוע היא הדבר היחיד שעונה על 'מי פתח את הכספת?'"
  },
  sections: [
    {
      h: { en: "Four roles instead of one", he: "ארבעה roles במקום אחד" },
      body: {
        en: `<p>Start with what a user is. In PostgreSQL there are only <strong>roles</strong>. A "user" is a role with <code>LOGIN</code>, and a "group" is a role that others are members of. Privileges are granted to roles, and membership passes them on (<code>INHERIT</code>, the default).</p>
<p>Every object also has exactly one <strong>owner</strong>, and the owner can do anything to it, including <code>DROP</code>. That's the problem in the reviewer's finding: an app that owns its tables, or connects as a superuser, can delete them. So we separate the owner from the ones who use the tables. This pattern works for almost every service. Look at who may log in and who may change the structure:</p>
<table><tr><th>Role</th><th>LOGIN?</th><th>Can do</th></tr>
<tr><td>app_owner</td><td>No (NOLOGIN)</td><td>Owns the schema and every table</td></tr>
<tr><td>app_migrator</td><td>Yes</td><td>Member of app_owner; runs DDL from CI only</td></tr>
<tr><td>app_rw</td><td>Yes</td><td>SELECT/INSERT/UPDATE/DELETE, use sequences; no DDL</td></tr>
<tr><td>app_ro</td><td>Yes</td><td>SELECT only (analysts, BI, support tools)</td></tr></table>
<p>The owner can't log in at all, so nobody can steal its password. The app can change rows but not tables. Here is how you create the four:</p>
<pre>CREATE ROLE app_owner NOLOGIN;
CREATE SCHEMA app AUTHORIZATION app_owner;
CREATE ROLE app_migrator LOGIN IN ROLE app_owner;       -- password set via secret manager
CREATE ROLE app_rw LOGIN;
CREATE ROLE app_ro LOGIN;
REVOKE ALL ON DATABASE appdb FROM PUBLIC;                -- nobody connects by default
GRANT CONNECT ON DATABASE appdb TO app_rw, app_ro, app_migrator;</pre>
<p>The <code>REVOKE</code> line matters more than it seems. By default every role may connect to every database, through a pseudo-role called <code>PUBLIC</code>, and now only the three you named can.</p>
<p>When somebody asks for superuser "just for monitoring", offer a predefined role instead: <code>pg_read_all_data</code> / <code>pg_write_all_data</code> (PG 14+), <code>pg_monitor</code> for monitoring agents, <code>pg_signal_backend</code> to cancel queries, or <code>pg_maintain</code> (PG 17+) for VACUUM, ANALYZE and REINDEX without ownership. On managed clouds you never get a real superuser anyway: RDS gives you <code>rds_superuser</code>, and Cloud SQL <code>cloudsqlsuperuser</code>.</p>
<blockquote>💡 Real world: "the app connects as the owner (or as postgres)" is the most common finding in a database security review. It means that one SQL injection can run <code>DROP TABLE</code>. Splitting the owner from the app is a one-day change with a very big payoff.</blockquote>
<p>The roles exist, but so far they can only connect. Giving them privileges looks like one line, and that line has a trap in it.</p>`,
        he: `<p>נתחיל ממה זה בכלל משתמש. ב-PostgreSQL יש רק <strong>roles</strong>. "משתמש" הוא role עם <code>LOGIN</code>, ו"קבוצה" היא role שאחרים חברים בו. הרשאות ניתנות ל-roles, והחברות מעבירה אותן הלאה (<code>INHERIT</code>, ברירת המחדל).</p>
<p>לכל אובייקט יש גם <strong>owner</strong> אחד בדיוק, וה-owner יכול לעשות לו הכול, כולל <code>DROP</code>. זאת הבעיה בממצא של הסוקר: אפליקציה שהיא הבעלים של הטבלאות שלה, או שמתחברת בתור superuser, יכולה למחוק אותן. לכן מפרידים בין הבעלים לבין מי שמשתמש בטבלאות. התבנית הזאת עובדת כמעט לכל service. שים לב מי רשאי להתחבר ומי רשאי לשנות את המבנה:</p>
<table><tr><th>Role</th><th>LOGIN?</th><th>מה מותר</th></tr>
<tr><td>app_owner</td><td>לא (NOLOGIN)</td><td>הבעלים של ה-schema ושל כל הטבלאות</td></tr>
<tr><td>app_migrator</td><td>כן</td><td>חבר ב-app_owner; מריץ DDL רק מ-CI</td></tr>
<tr><td>app_rw</td><td>כן</td><td>SELECT, INSERT, UPDATE, DELETE ושימוש ב-sequences; בלי DDL</td></tr>
<tr><td>app_ro</td><td>כן</td><td>רק SELECT (אנליסטים, BI, כלי תמיכה)</td></tr></table>
<p>ה-owner לא יכול להתחבר בכלל, אז אין סיסמה שאפשר לגנוב. האפליקציה יכולה לשנות שורות אבל לא טבלאות. כך יוצרים את הארבעה:</p>
<pre>CREATE ROLE app_owner NOLOGIN;
CREATE SCHEMA app AUTHORIZATION app_owner;
CREATE ROLE app_migrator LOGIN IN ROLE app_owner;       -- password set via secret manager
CREATE ROLE app_rw LOGIN;
CREATE ROLE app_ro LOGIN;
REVOKE ALL ON DATABASE appdb FROM PUBLIC;                -- nobody connects by default
GRANT CONNECT ON DATABASE appdb TO app_rw, app_ro, app_migrator;</pre>
<p>שורת ה-<code>REVOKE</code> חשובה יותר ממה שנראה. כברירת מחדל כל role רשאי להתחבר לכל database, דרך role מיוחד בשם <code>PUBLIC</code>, ועכשיו רק שלושת אלה שציינת יכולים.</p>
<p>כשמישהו מבקש superuser "רק בשביל ניטור", הצע לו במקום זה predefined role: <code>pg_read_all_data</code> או <code>pg_write_all_data</code> (מגרסה PG 14), <code>pg_monitor</code> לסוכני ניטור, <code>pg_signal_backend</code> כדי לבטל queries, או <code>pg_maintain</code> (מגרסה PG 17) בשביל VACUUM, ANALYZE ו-REINDEX בלי בעלות. בענן המנוהל ממילא אף פעם לא מקבלים superuser אמיתי: RDS נותן <code>rds_superuser</code>, ו-Cloud SQL נותן <code>cloudsqlsuperuser</code>.</p>
<blockquote>💡 מהשטח: "האפליקציה מתחברת כ-owner (או כ-postgres)" הוא הממצא הנפוץ ביותר בסקירת אבטחה של database. זה אומר ש-SQL injection אחד יכול להריץ <code>DROP TABLE</code>. הפרדה בין ה-owner לאפליקציה היא שינוי של יום אחד עם תמורה ענקית.</blockquote>
<p>ה-roles קיימים, אבל בינתיים הם יכולים רק להתחבר. לתת להם הרשאות נראה כמו שורה אחת, ובשורה הזאת יש מלכודת.</p>`
      }
    },
    {
      h: { en: "The grant that breaks next week, and the open public schema", he: "ה-GRANT שנשבר בשבוע הבא, וה-public schema הפתוח" },
      body: {
        en: `<p>You run <code>GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro;</code> and the analysts are happy. Next week a migration creates a new table, and they get <em>permission denied</em>. Nothing broke. <code>GRANT … ON ALL TABLES</code> is a one-time loop over the tables that <strong>exist</strong> right now.</p>
<p>For future tables there is a different command, <code>ALTER DEFAULT PRIVILEGES</code>, and it applies only to objects created <strong>by a specific role</strong>. A complete setup needs both halves:</p>
<pre>-- existing objects
GRANT USAGE ON SCHEMA app TO app_rw, app_ro;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO app_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO app_rw;
GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro;

-- future objects created by app_owner (i.e. by migrations running as it)
ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app
  GRANT USAGE, SELECT ON SEQUENCES TO app_rw;
ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app
  GRANT SELECT ON TABLES TO app_ro;

-- inspect
\\dp app.*        -- table privileges
\\ddp             -- default privileges</pre>
<p>Notice <code>FOR ROLE app_owner</code>. If the migration connects as <code>app_migrator</code> and creates the table under its own name, these defaults don't fire, and the table belongs to the wrong role. So every migration should begin with <code>SET ROLE app_owner;</code>. The two commands at the end show the result.</p>
<p>One more door is open by default in older databases. <strong>Before PostgreSQL 15</strong>, every role could <code>CREATE</code> in the <code>public</code> schema. That's a classic path to privilege escalation: create a function with the same name as one that somebody stronger calls, and wait. Since 15 only the database owner can, and <code>public</code> is owned by <code>pg_database_owner</code>. But a database that was upgraded from an older version keeps the old, open setting, so run <code>REVOKE CREATE ON SCHEMA public FROM PUBLIC;</code> yourself.</p>
<blockquote>⚠️ Production tip: a <code>SECURITY DEFINER</code> function runs with its owner's privileges. Always pin <code>SET search_path = pg_catalog, app, pg_temp</code> on it, with <code>pg_temp</code> last. Otherwise a user can shadow a table, function or operator that it uses, even with a temporary table, and make it act for them with the owner's rights.</blockquote>
<p>Inside the building everyone now has the right badge. Who gets through the front door?</p>`,
        he: `<p>אתה מריץ <code>GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro;</code> והאנליסטים מרוצים. בשבוע הבא migration יוצר טבלה חדשה, והם מקבלים <em>permission denied</em>. שום דבר לא התקלקל. <code>GRANT … ON ALL TABLES</code> הוא לולאה חד-פעמית על הטבלאות ש<strong>קיימות</strong> ברגע זה.</p>
<p>לטבלאות עתידיות יש פקודה אחרת, <code>ALTER DEFAULT PRIVILEGES</code>, והיא חלה רק על אובייקטים שנוצרו <strong>על ידי role מסוים</strong>. התקנה שלמה צריכה את שני החצאים:</p>
<pre>-- existing objects
GRANT USAGE ON SCHEMA app TO app_rw, app_ro;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO app_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO app_rw;
GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro;

-- future objects created by app_owner (i.e. by migrations running as it)
ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app
  GRANT USAGE, SELECT ON SEQUENCES TO app_rw;
ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app
  GRANT SELECT ON TABLES TO app_ro;

-- inspect
\\dp app.*        -- table privileges
\\ddp             -- default privileges</pre>
<p>שים לב ל-<code>FOR ROLE app_owner</code>. אם ה-migration מתחבר בתור <code>app_migrator</code> ויוצר את הטבלה בשם עצמו, ברירות המחדל האלה לא מופעלות, והטבלה שייכת ל-role הלא נכון. לכן כל migration צריך להתחיל ב-<code>SET ROLE app_owner;</code>. שתי הפקודות שבסוף מראות את התוצאה.</p>
<p>עוד דלת אחת פתוחה כברירת מחדל ב-databases ישנים. <strong>לפני PostgreSQL 15</strong> כל role יכול היה לעשות <code>CREATE</code> ב-schema בשם <code>public</code>. זה מסלול קלאסי להסלמת הרשאות: יוצרים פונקציה עם אותו שם כמו פונקציה שמישהו חזק יותר קורא לה, ומחכים. מגרסה 15 רק הבעלים של ה-database יכול, ו-<code>public</code> שייך ל-<code>pg_database_owner</code>. אבל database ששודרג מגרסה ישנה שומר על ההגדרה הישנה והפתוחה, אז הרץ בעצמך <code>REVOKE CREATE ON SCHEMA public FROM PUBLIC;</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: פונקציה עם <code>SECURITY DEFINER</code> רצה עם ההרשאות של הבעלים שלה. תמיד קבע עליה <code>SET search_path = pg_catalog, app, pg_temp</code>, כש-<code>pg_temp</code> אחרון. אחרת משתמש יכול להסתיר טבלה, פונקציה או אופרטור שהיא משתמשת בהם, אפילו בעזרת טבלה זמנית, ולגרום לה לפעול בשבילו עם ההרשאות של הבעלים.</blockquote>
<p>בתוך הבניין לכולם יש עכשיו כרטיס מתאים. מי עובר בדלת הכניסה?</p>`
      }
    },
    {
      h: { en: "The front door: pg_hba.conf, SCRAM and TLS", he: "דלת הכניסה: pg_hba.conf, SCRAM ו-TLS" },
      body: {
        en: `<p><code>pg_hba.conf</code> decides who may connect, from where, and how they prove who they are. It's read <strong>from top to bottom, and the first match wins</strong>. A reload applies it. Read this one as a guard would, and ask what happens to a stranger:</p>
<pre># TYPE    DATABASE  USER          ADDRESS          METHOD
local     all       postgres                       peer           # OS user postgres only
hostssl   appdb     app_rw,app_ro 10.20.0.0/16     scram-sha-256
hostssl   appdb     app_migrator  10.30.5.0/24     scram-sha-256  # CI runners only
hostssl   all       +dba          10.40.0.0/24     cert           # client certs for humans
host      all       all           0.0.0.0/0        reject         # no plaintext, nothing else</pre>
<p>The app can come only from its own network, the migrator only from the CI runners, and humans only with a client certificate. The stranger falls through to the last line and is rejected. Because the first match wins, that line has to be the last one: at the top it would reject everybody.</p>
<p>Two choices in this file do most of the work:</p>
<ul><li><strong>scram-sha-256</strong> is the password method to use (the default of <code>password_encryption</code> since PG 14). <code>md5</code> is deprecated. <code>trust</code> means "no password", and belongs nowhere except your laptop.</li>
<li><strong>hostssl</strong> lines match only TLS connections, so a client that comes in plaintext doesn't match them.</li></ul>
<p>To see what the server really loaded, including lines with errors, run <code>SELECT * FROM pg_hba_file_rules;</code>.</p>
<p>TLS also has a client side, and that's where it usually fails. <code>sslmode=require</code> encrypts but does <strong>not</strong> check who answered, so a man-in-the-middle with any certificate wins. Use <code>sslmode=verify-full</code> with the CA bundle (<code>sslrootcert</code>). RDS and Cloud SQL publish theirs. On the server, <code>ssl_min_protocol_version</code> sets the lowest TLS version you accept: 1.2 by default since PG 13, and you can raise it to 1.3.</p>
<p><strong>In MySQL</strong> the same ideas look different. An account is a <code>'user'@'host'</code> pair, so <code>'app'@'10.20.%'</code> and <code>'app'@'%'</code> are two separate accounts. You enforce TLS for one account with <code>CREATE USER 'app'@'10.20.%' IDENTIFIED BY '…' REQUIRE SSL;</code>, or for everyone with <code>require_secure_transport = ON</code>. MySQL 8.0 added roles (<code>CREATE ROLE</code>, <code>GRANT role TO user</code>, <code>SET DEFAULT ROLE ALL</code>). The default plugin is <code>caching_sha2_password</code>; the old <code>mysql_native_password</code> is disabled by default in 8.4 and removed in 9.0.</p>
<p>That answers half of the reviewer's question. The other half was "how would you know?"</p>`,
        he: `<p><code>pg_hba.conf</code> קובע מי רשאי להתחבר, מאיפה, ואיך הוא מוכיח מי הוא. הוא נקרא <strong>מלמעלה למטה, וההתאמה הראשונה מנצחת</strong>. reload מחיל אותו. קרא את הקובץ הזה כמו שומר, ושאל מה קורה לזר:</p>
<pre># TYPE    DATABASE  USER          ADDRESS          METHOD
local     all       postgres                       peer           # OS user postgres only
hostssl   appdb     app_rw,app_ro 10.20.0.0/16     scram-sha-256
hostssl   appdb     app_migrator  10.30.5.0/24     scram-sha-256  # CI runners only
hostssl   all       +dba          10.40.0.0/24     cert           # client certs for humans
host      all       all           0.0.0.0/0        reject         # no plaintext, nothing else</pre>
<p>האפליקציה יכולה להגיע רק מהרשת שלה, ה-migrator רק מהמכונות של ה-CI, ובני אדם רק עם client certificate. הזר נופל עד השורה האחרונה ונדחה. מכיוון שההתאמה הראשונה מנצחת, השורה הזאת חייבת להיות אחרונה: בראש הקובץ היא הייתה דוחה את כולם.</p>
<p>שתי בחירות בקובץ הזה עושות את רוב העבודה:</p>
<ul><li><strong>scram-sha-256</strong> היא שיטת הסיסמאות שצריך להשתמש בה (ברירת המחדל של <code>password_encryption</code> מאז PG 14). השיטה <code>md5</code> נחשבת deprecated. השיטה <code>trust</code> אומרת "בלי סיסמה", ואין לה מקום חוץ מהמחשב הנייד שלך.</li>
<li>שורות <strong>hostssl</strong> מתאימות רק לחיבורי TLS, ולכן לקוח שמגיע בלי הצפנה לא מתאים להן.</li></ul>
<p>כדי לראות מה השרת באמת טען, כולל שורות עם שגיאות, מריצים <code>SELECT * FROM pg_hba_file_rules;</code>.</p>
<p>ל-TLS יש גם צד של הלקוח, ושם זה בדרך כלל נכשל. <code>sslmode=require</code> מצפין אבל <strong>לא</strong> בודק מי ענה, אז man-in-the-middle עם certificate כלשהו מנצח. השתמש ב-<code>sslmode=verify-full</code> עם ה-CA bundle (<code>sslrootcert</code>). RDS ו-Cloud SQL מפרסמים את שלהם. בצד השרת, <code>ssl_min_protocol_version</code> קובע מה גרסת ה-TLS הנמוכה ביותר שמתקבלת: 1.2 כברירת מחדל מאז PG 13, ואפשר להעלות ל-1.3.</p>
<p><strong>ב-MySQL</strong> אותם רעיונות נראים אחרת. חשבון הוא זוג של <code>'user'@'host'</code>, ולכן <code>'app'@'10.20.%'</code> ו-<code>'app'@'%'</code> הם שני חשבונות נפרדים. אוכפים TLS לחשבון אחד עם <code>CREATE USER 'app'@'10.20.%' IDENTIFIED BY '…' REQUIRE SSL;</code>, או לכולם עם <code>require_secure_transport = ON</code>. ב-MySQL 8.0 נוספו roles (<code>CREATE ROLE</code>, <code>GRANT role TO user</code>, <code>SET DEFAULT ROLE ALL</code>). ה-plugin של ברירת המחדל הוא <code>caching_sha2_password</code>, והישן, <code>mysql_native_password</code>, כבוי כברירת מחדל בגרסה 8.4 והוסר בגרסה 9.0.</p>
<p>זה עונה על חצי מהשאלה של הסוקר. החצי השני היה "איך תדעו?"</p>`
      }
    },
    {
      h: { en: "Who saw which row, and who will know", he: "מי ראה איזו שורה, ומי ידע על זה" },
      body: {
        en: `<p>First, one more limit on what can be seen. A role with <code>SELECT</code> sees every row of the table, including other customers' rows. <strong>Row-Level Security</strong> adds a hidden <code>WHERE</code> to every query, based on a policy: <code>CREATE POLICY tenant_iso ON orders USING (tenant_id = current_setting('app.tenant_id')::int);</code>, switched on with <code>ALTER TABLE orders ENABLE ROW LEVEL SECURITY;</code>.</p>
<p>Two things surprise people here. The table's owner and roles with <code>BYPASSRLS</code> skip the policies, so use <code>FORCE ROW LEVEL SECURITY</code> if the owner should obey them too. And a policy is part of the query, so it changes the plan: put an index on its columns. Whether to separate tenants by row, by schema or by database is a design question, covered in <a href="#/lesson/pr-multi-tenancy">multi-tenancy</a>.</p>
<p>Now the record. <strong>Audit</strong> answers "who read or changed what, and when", and the standard log can't, because it tells you only about errors and slow statements. The <strong>pgaudit</strong> extension (available on RDS, Aurora, Cloud SQL and Azure) writes structured lines. The sample has two kinds of audit; look at the two output lines at the end:</p>
<pre>shared_preload_libraries = 'pgaudit'      # restart
pgaudit.log = 'ddl, role, write'          # DDL, GRANT/REVOKE, data changes; not every SELECT
pgaudit.log_relation = on
pgaudit.log_parameter = off               # parameters may contain personal data

-- object audit: log every SELECT on one sensitive table only
CREATE ROLE auditor NOLOGIN;
SET pgaudit.role = 'auditor';
GRANT SELECT ON app.payment_cards TO auditor;

AUDIT: SESSION,1,1,DDL,ALTER TABLE,TABLE,app.orders,ALTER TABLE app.orders ADD COLUMN …
AUDIT: OBJECT,2,1,READ,SELECT,TABLE,app.payment_cards,SELECT pan FROM app.payment_cards …</pre>
<p>The <code>SESSION</code> line comes from the general setting: everyone's DDL, role changes and writes. The <code>OBJECT</code> line exists because the <code>auditor</code> role has <code>SELECT</code> on the cards table, so each read of that one table is recorded. Nobody logs in as <code>auditor</code>; it only marks what to watch. Note that <code>SET</code> affects the current session only. For production put <code>pgaudit.role</code> in the server's configuration.</p>
<p>Turn on <code>log_connections</code> and <code>log_disconnections</code> too, and ship the logs off the server (CloudWatch, Cloud Logging, a SIEM), to a place where a stolen DBA account can't delete them. In MySQL the tool is an audit log plugin: it comes with Enterprise, Percona Server and MariaDB, and on RDS you add the MariaDB audit plugin as an option. In SQL Server it's SQL Server Audit.</p>
<blockquote>⚠️ Production tip: <code>pgaudit.log = 'all'</code> on a busy OLTP server can write more log than data, and adds real latency. Audit DDL, roles and writes globally, and SELECT only on the few sensitive tables, through object audit.</blockquote>
<p>Now a stolen password can do less and leaves a trace. It still works, though, until somebody replaces it.</p>`,
        he: `<p>קודם עוד הגבלה אחת על מה שאפשר לראות. role עם <code>SELECT</code> רואה כל שורה בטבלה, כולל שורות של לקוחות אחרים. <strong>Row-Level Security</strong> מוסיף <code>WHERE</code> מוסתר לכל query, לפי policy: <code>CREATE POLICY tenant_iso ON orders USING (tenant_id = current_setting('app.tenant_id')::int);</code>, ומפעילים אותו עם <code>ALTER TABLE orders ENABLE ROW LEVEL SECURITY;</code>.</p>
<p>שני דברים מפתיעים כאן אנשים. הבעלים של הטבלה ו-roles עם <code>BYPASSRLS</code> עוקפים את ה-policies, אז משתמשים ב-<code>FORCE ROW LEVEL SECURITY</code> אם גם הבעלים צריך לציית להן. וה-policy היא חלק מה-query, ולכן היא משנה את ה-plan: שים index על העמודות שלה. האם להפריד לקוחות לפי שורה, לפי schema או לפי database היא שאלת תכנון, ועליה מדבר השיעור על <a href="#/lesson/pr-multi-tenancy">multi-tenancy</a>.</p>
<p>עכשיו התיעוד. <strong>Audit</strong> עונה על "מי קרא או שינה מה, ומתי", והלוג הרגיל לא יכול, כי הוא מספר רק על שגיאות ועל statements איטיים. ה-extension בשם <strong>pgaudit</strong> (זמין ב-RDS, ב-Aurora, ב-Cloud SQL וב-Azure) כותב שורות מובנות. בדוגמה יש שני סוגים של audit. הסתכל על שתי שורות הפלט שבסוף:</p>
<pre>shared_preload_libraries = 'pgaudit'      # restart
pgaudit.log = 'ddl, role, write'          # DDL, GRANT/REVOKE, data changes; not every SELECT
pgaudit.log_relation = on
pgaudit.log_parameter = off               # parameters may contain personal data

-- object audit: log every SELECT on one sensitive table only
CREATE ROLE auditor NOLOGIN;
SET pgaudit.role = 'auditor';
GRANT SELECT ON app.payment_cards TO auditor;

AUDIT: SESSION,1,1,DDL,ALTER TABLE,TABLE,app.orders,ALTER TABLE app.orders ADD COLUMN …
AUDIT: OBJECT,2,1,READ,SELECT,TABLE,app.payment_cards,SELECT pan FROM app.payment_cards …</pre>
<p>שורת ה-<code>SESSION</code> מגיעה מההגדרה הכללית: ה-DDL, שינויי ה-roles והכתיבות של כולם. שורת ה-<code>OBJECT</code> קיימת כי ל-role בשם <code>auditor</code> יש <code>SELECT</code> על טבלת הכרטיסים, ולכן כל קריאה מהטבלה הזאת נרשמת. אף אחד לא מתחבר בתור <code>auditor</code>, הוא רק מסמן אחרי מה לעקוב. שים לב ש-<code>SET</code> משפיע רק על ה-session הנוכחי. בפרודקשן שמים את <code>pgaudit.role</code> בקונפיגורציה של השרת.</p>
<p>הפעל גם <code>log_connections</code> ו-<code>log_disconnections</code>, ושלח את הלוגים אל מחוץ לשרת (CloudWatch, Cloud Logging או SIEM), למקום שבו חשבון DBA גנוב לא יכול למחוק אותם. ב-MySQL הכלי הוא audit log plugin: הוא מגיע עם Enterprise, עם Percona Server ועם MariaDB, וב-RDS מוסיפים את ה-MariaDB audit plugin בתור option. ב-SQL Server זה SQL Server Audit.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>pgaudit.log = 'all'</code> על שרת OLTP עמוס יכול לכתוב יותר לוג מ-data, ומוסיף latency אמיתי. עושים audit גלובלי ל-DDL, ל-roles ולכתיבות, ול-SELECT רק על הטבלאות הרגישות המעטות, דרך object audit.</blockquote>
<p>עכשיו סיסמה גנובה יכולה לעשות פחות, והיא משאירה עקבות. אבל היא עדיין עובדת, עד שמישהו מחליף אותה.</p>`
      }
    },
    {
      h: { en: "Passwords that expire, and rotation nobody notices", he: "סיסמאות שפגות, והחלפה שאף אחד לא מרגיש" },
      body: {
        en: `<p>Static passwords leak: into env files, CI logs, screenshots. There are two ways to live with that. One is to stop having a password, and the other is to replace it often.</p>
<p><strong>IAM database authentication</strong> is the first way. On RDS and Aurora you grant the role <code>rds_iam</code> (PostgreSQL) or use the <code>AWSAuthenticationPlugin</code> (MySQL). The app calls <code>aws rds generate-db-auth-token</code> and sends the token as its password over TLS. A token is valid for 15 minutes. Cloud SQL has IAM authentication for users and service accounts, usually through the Cloud SQL Auth Proxy or connectors that refresh the token for you, and Azure has Microsoft Entra authentication.</p>
<p>What you gain: there's no secret to store, removing an IAM permission revokes access, and CloudTrail or Audit Logs record who connected. What it costs: generating tokens is rate limited, so an app that opens connections all the time needs a pooler such as RDS Proxy, and some tools don't support it.</p>
<p>When a password must stay, you need <strong>rotation without downtime</strong>. If the app has one user and you change its password, there's a window in which some pods still hold the old one. The solution is <strong>two users that take turns</strong>. Follow the comment at the end of the sample:</p>
<pre>-- both are members of app_rw and get its privileges
CREATE ROLE app_rw_a LOGIN IN ROLE app_rw PASSWORD '…';
CREATE ROLE app_rw_b LOGIN IN ROLE app_rw PASSWORD '…';
-- rotation N: change b's password → secret now points to b → app rolls over
--             → after all pods use b, a is idle and is next to rotate</pre>
<p>At every moment the password in use is one that nobody is changing. Both users get their privileges from <code>app_rw</code>, so there is nothing to keep in sync. AWS Secrets Manager calls this the "alternating users" strategy. MySQL 8.0.14+ can do it with one user and <strong>dual passwords</strong>: <code>ALTER USER 'app'@'%' IDENTIFIED BY 'new' RETAIN CURRENT PASSWORD;</code>, and then <code>DISCARD OLD PASSWORD</code> when everyone has moved.</p>
<blockquote>💡 Real world: dynamic credentials are the strongest model. Vault's database secrets engine creates a user for each app instance, with a TTL of an hour, for example. But then every pod has its own role, so make sure that those roles get privileges through a group role, and that the ones that expire don't own any objects.</blockquote>
<p>Back to the reviewer. If somebody steals the app's password tonight, they have to come from the app's network. They can change rows but can't drop a table or create a user. Every write is recorded on another server, and so is every read of the sensitive table. And tomorrow the password can be replaced in working hours. It isn't a perfect answer, but it's a very different one from "everything, and we wouldn't know".</p>
<p>What to remember: the app never owns its tables, a GRANT covers today and default privileges cover tomorrow, and encryption without checking who answered isn't enough. For where the passwords themselves should live, continue with <a href="#/lesson/cloud-secrets-management">secrets management</a>, and for the permissions around the database with <a href="#/lesson/cloud-iam-security">cloud IAM</a>.</p>`,
        he: `<p>סיסמאות סטטיות דולפות: לקובצי env, ללוגים של CI, לצילומי מסך. יש שתי דרכים לחיות עם זה. אחת היא להפסיק להחזיק סיסמה, והשנייה היא להחליף אותה לעיתים קרובות.</p>
<p><strong>אימות ל-database עם IAM</strong> הוא הדרך הראשונה. ב-RDS וב-Aurora נותנים ל-role את <code>rds_iam</code> (ב-PostgreSQL) או משתמשים ב-<code>AWSAuthenticationPlugin</code> (ב-MySQL). האפליקציה קוראת ל-<code>aws rds generate-db-auth-token</code> ושולחת את ה-token בתור סיסמה, מעל TLS. כל token תקף ל-15 דקות. ל-Cloud SQL יש אימות IAM למשתמשים ול-service accounts, בדרך כלל דרך Cloud SQL Auth Proxy או connectors שמחדשים את ה-token בשבילך, וב-Azure יש אימות עם Microsoft Entra.</p>
<p>מה מרוויחים: אין secret לשמור, הסרה של הרשאת IAM מבטלת את הגישה, ו-CloudTrail או Audit Logs רושמים מי התחבר. מה זה עולה: יש rate limit על יצירת tokens, אז אפליקציה שפותחת חיבורים בלי הפסקה צריכה pooler כמו RDS Proxy, וחלק מהכלים לא תומכים בזה.</p>
<p>כשהסיסמה חייבת להישאר, צריך <strong>החלפה בלי downtime</strong>. אם לאפליקציה יש משתמש אחד ואתה מחליף לו סיסמה, נוצר חלון שבו חלק מה-Pod-ים עדיין מחזיקים את הישנה. הפתרון הוא <strong>שני משתמשים לסירוגין</strong>. עקוב אחרי ההערה בסוף הדוגמה:</p>
<pre>-- both are members of app_rw and get its privileges
CREATE ROLE app_rw_a LOGIN IN ROLE app_rw PASSWORD '…';
CREATE ROLE app_rw_b LOGIN IN ROLE app_rw PASSWORD '…';
-- rotation N: change b's password → secret now points to b → app rolls over
--             → after all pods use b, a is idle and is next to rotate</pre>
<p>בכל רגע נתון הסיסמה שבשימוש היא זו שאף אחד לא משנה. שני המשתמשים מקבלים את ההרשאות שלהם מ-<code>app_rw</code>, אז אין מה לסנכרן ביניהם. ב-AWS Secrets Manager קוראים לאסטרטגיה הזאת "alternating users". ב-MySQL מגרסה 8.0.14 אפשר לעשות את זה עם משתמש אחד, בעזרת <strong>dual passwords</strong>: מריצים <code>ALTER USER 'app'@'%' IDENTIFIED BY 'new' RETAIN CURRENT PASSWORD;</code>, ואחר כך <code>DISCARD OLD PASSWORD</code> כשכולם עברו.</p>
<blockquote>💡 מהשטח: credentials דינמיים הם המודל החזק ביותר. ה-database secrets engine של Vault יוצר משתמש לכל instance של האפליקציה, למשל עם TTL של שעה. אבל אז לכל Pod יש role משלו, אז דאג שה-roles האלה יקבלו הרשאות דרך group role, ושאלה שפגים לא יהיו הבעלים של שום אובייקט.</blockquote>
<p>נחזור לסוקר. אם מישהו גונב הלילה את הסיסמה של האפליקציה, הוא חייב להגיע מהרשת של האפליקציה. הוא יכול לשנות שורות, אבל לא למחוק טבלה או ליצור משתמש. כל כתיבה נרשמת בשרת אחר, וגם כל קריאה מהטבלה הרגישה. ומחר אפשר להחליף את הסיסמה בשעות העבודה. זו לא תשובה מושלמת, אבל היא שונה מאוד מ"הכול, ולא נדע".</p>
<p>מה לזכור: האפליקציה אף פעם לא הבעלים של הטבלאות שלה, GRANT מכסה את היום ו-default privileges את מחר, והצפנה בלי לבדוק מי ענה היא לא מספיקה. איפה הסיסמאות עצמן צריכות לגור מוסבר בשיעור על <a href="#/lesson/cloud-secrets-management">ניהול secrets</a>, ועל ההרשאות שמסביב ל-database קרא בשיעור על <a href="#/lesson/cloud-iam-security">IAM בענן</a>.</p>`
      }
    }
  ],
  diagram: `client --TLS verify-full--> pg_hba.conf (first match: type/db/user/addr -> method)
                                   |
                              SCRAM / cert / IAM token
                                   |
                          role app_rw_b (LOGIN)
                                   | member of
                          role app_rw ---- GRANTs + DEFAULT PRIVILEGES FOR ROLE app_owner
                                   |
                     schema app (owner: app_owner NOLOGIN) -> tables
                                   |
                     pgaudit -> log shipping -> SIEM (out of the DBA's reach)`,
  handsOn: [
    { cmd: "psql -c \"\\du\" -c \"\\dp app.*\" -c \"\\ddp\"", what: { en: "List roles and memberships, table privileges, and default privileges.", he: "רשימת roles וחברויות, הרשאות על טבלאות, ו-default privileges." } },
    { cmd: "psql -c \"SELECT line_number, type, database, user_name, address, auth_method, error FROM pg_hba_file_rules;\"", what: { en: "See the pg_hba.conf rules the server parsed, including broken lines.", he: "לראות את חוקי pg_hba.conf שהשרת פענח, כולל שורות שבורות." } },
    { cmd: "psql \"host=db.internal dbname=appdb user=app_ro sslmode=verify-full sslrootcert=/etc/ssl/rds-ca.pem\" -c \"SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid();\"", what: { en: "Connect with full certificate verification and confirm the session uses TLS.", he: "התחברות עם אימות certificate מלא, ואישור שה-session משתמש ב-TLS." } },
    { cmd: "aws rds generate-db-auth-token --hostname prod-pg.xxxx.eu-west-1.rds.amazonaws.com --port 5432 --username app_iam --region eu-west-1", what: { en: "Generate a 15-minute IAM auth token to use as the password.", he: "יצירת IAM auth token לרבע שעה, לשימוש בתור סיסמה." } }
  ],
  mnemonic: {
    en: "Own, Migrate, Use, Read: four roles. GRANT for today, DEFAULT for tomorrow. verify-full, not require.",
    he: "בעלים, migrator, אפליקציה, קריאה: ארבעה roles. GRANT להיום, DEFAULT למחר. verify-full, לא require."
  },
  pitfalls: [
    { en: "Granting on ALL TABLES once and forgetting ALTER DEFAULT PRIVILEGES: every new table breaks the read-only users.", he: "לתת GRANT על ALL TABLES פעם אחת ולשכוח ALTER DEFAULT PRIVILEGES: כל טבלה חדשה שוברת את משתמשי ה-read-only." },
    { en: "Default privileges set FOR the wrong role: migrations create tables as app_migrator, so defaults defined for app_owner never apply.", he: "הגדרת default privileges ל-role הלא נכון: ה-migrations יוצרים טבלאות בתור app_migrator, ולכן ה-defaults שהוגדרו ל-app_owner לא חלים אף פעם." },
    { en: "sslmode=require in the connection string and believing it protects against man-in-the-middle. It only encrypts; verify-full also checks the server.", he: "לשים sslmode=require ב-connection string ולחשוב שזה מגן מפני man-in-the-middle. זה רק מצפין; verify-full גם בודק את השרת." },
    { en: "Upgrading from PG 14 to 17 and assuming the PG 15 public-schema lockdown applies. Upgraded databases keep the old open CREATE privilege.", he: "לשדרג מ-PG 14 ל-17 ולהניח שהנעילה של ה-public schema מגרסה 15 חלה. databases ששודרגו שומרים את הרשאת ה-CREATE הפתוחה הישנה." }
  ],
  interview: [
    { q: { en: "(Junior) What is the difference between a user and a role in PostgreSQL?", he: "(Junior) מה ההבדל בין user ל-role ב-PostgreSQL?" },
      a: { en: "There is none at the core: both are roles. A user is a role with LOGIN. Roles can be members of other roles and inherit their privileges, which is how groups work.", he: "בבסיס אין הבדל: שניהם roles. user הוא role עם LOGIN. roles יכולים להיות חברים ב-roles אחרים ולרשת את ההרשאות שלהם, וככה עובדות קבוצות." } },
    { q: { en: "(Mid) Analysts complain they get 'permission denied' on every new table. Why, and what's the fix?", he: "(Mid) אנליסטים מתלוננים שהם מקבלים 'permission denied' על כל טבלה חדשה. למה, ומה התיקון?" },
      a: { en: "Someone ran GRANT SELECT ON ALL TABLES, which only covers existing tables. Add ALTER DEFAULT PRIVILEGES FOR ROLE <the role that creates tables> IN SCHEMA app GRANT SELECT ON TABLES TO app_ro, and make sure migrations really create objects as that role (SET ROLE app_owner). Then backfill with one more GRANT on ALL TABLES.", he: "מישהו הריץ GRANT SELECT ON ALL TABLES, שחל רק על טבלאות קיימות. מוסיפים ALTER DEFAULT PRIVILEGES עבור ה-role שיוצר את הטבלאות, ב-schema הנכון, עם GRANT SELECT ON TABLES ל-app_ro, ומוודאים שה-migrations באמת יוצרים אובייקטים בתור אותו role (SET ROLE app_owner). אחר כך משלימים עם עוד GRANT אחד על ALL TABLES." } },
    { q: { en: "(Senior) Design the database access model for a service with an app, CI migrations, analysts and an on-call DBA.", he: "(Senior) תכנן את מודל הגישה ל-database עבור service עם אפליקציה, migrations מ-CI, אנליסטים ו-DBA ב-on-call." },
      a: { en: "NOLOGIN owner role owns schema and objects. Migrator logs in only from CI network ranges, SET ROLE owner, with lock_timeout. App role has DML only, two alternating login users for rotation, statement and idle timeouts. Read-only role for analysts, ideally on a replica, with long statement_timeout. Humans authenticate with SSO/IAM or client certs, get pg_monitor and pg_signal_backend daily, and break-glass elevation that is logged. pg_hba restricts by network and requires hostssl + SCRAM, clients use verify-full, pgaudit logs DDL/roles/writes to a SIEM.", he: "ה-role של ה-owner, במצב NOLOGIN, הוא הבעלים של ה-schema והאובייקטים. ה-migrator מתחבר רק מטווחי הרשת של ה-CI, עושה SET ROLE ל-owner, עם lock_timeout. ל-role של האפליקציה יש רק DML, שני משתמשי login לסירוגין בשביל רוטציה, ו-timeouts ל-statement ול-idle. role של read-only לאנליסטים, רצוי על replica, עם statement_timeout ארוך. בני אדם מתאמתים עם SSO/IAM או client certificates, מקבלים ביום-יום את pg_monitor ו-pg_signal_backend, והסלמה לחירום (break-glass) נרשמת בלוג. pg_hba מגביל לפי רשת ודורש hostssl ו-SCRAM, הלקוחות משתמשים ב-verify-full, ו-pgaudit כותב DDL, roles וכתיבות ל-SIEM." } },
    { q: { en: "(Senior) How do you rotate the app's database password with zero downtime?", he: "(Senior) איך מחליפים את סיסמת ה-database של האפליקציה בלי downtime?" },
      a: { en: "Two login users that are both members of the app role, alternating: set a new password on the idle one, point the secret at it, roll the app (or let it re-read the secret), confirm no sessions remain for the other user in pg_stat_activity, and it becomes next round's target. MySQL 8.0.14+ can do it with one user via RETAIN CURRENT PASSWORD. Better yet, IAM auth tokens or Vault dynamic credentials remove the long-lived password.", he: "שני משתמשי login, ששניהם חברים ב-role של האפליקציה, לסירוגין: קובעים סיסמה חדשה לזה שלא בשימוש, מכוונים אליו את ה-secret, עושים roll לאפליקציה (או נותנים לה לקרוא את ה-secret מחדש), מוודאים ב-pg_stat_activity שלא נשארו sessions של המשתמש השני, והוא הופך ליעד של הסבב הבא. ב-MySQL מגרסה 8.0.14 אפשר לעשות את זה עם משתמש אחד בעזרת RETAIN CURRENT PASSWORD. עוד יותר טוב: IAM auth tokens או dynamic credentials של Vault מבטלים את הסיסמה ארוכת החיים." } },
    { q: { en: "(Principal) An auditor asks you to prove who accessed customer card data in the last 90 days, across 40 databases. What must already be in place?", he: "(Principal) auditor מבקש שתוכיח מי ניגש לנתוני כרטיסי אשראי של לקוחות ב-90 הימים האחרונים, על פני 40 databases. מה חייב כבר להיות במקום?" },
      a: { en: "Named identities (no shared logins), so every session maps to a person or a workload; object-level audit (pgaudit.role or the engine's equivalent) on the sensitive tables, not 'log everything'; logs shipped off-host to tamper-resistant storage with 90+ days retention and searchable in a SIEM; connection logs with client IPs; and access reviews that show who had the privilege and why. If it isn't in place, you can't build it retroactively, which is the real lesson: audit is a design decision, made per data classification, applied by default to every new database through templates.", he: "זהויות עם שם (בלי משתמשים משותפים), כדי שכל session ימופה לאדם או ל-workload; audit ברמת האובייקט (pgaudit.role או המקבילה של ה-engine) על הטבלאות הרגישות, לא 'לרשום הכול'; לוגים שנשלחים אל מחוץ לשרת לאחסון עמיד לשינויים, עם שמירה של 90 יום ומעלה, וניתנים לחיפוש ב-SIEM; לוגי חיבורים עם כתובות IP של הלקוחות; וסקירות גישה שמראות למי הייתה ההרשאה ולמה. אם זה לא קיים, אי אפשר לבנות את זה בדיעבד, וזה השיעור האמיתי: audit הוא החלטת תכנון לפי סיווג ה-data, שמוחלת כברירת מחדל על כל database חדש דרך templates." } }
  ],
  quiz: [
    { q: { en: "Which statement makes future tables created by app_owner readable by app_ro?", he: "איזו פקודה הופכת טבלאות עתידיות ש-app_owner ייצור לקריאות עבור app_ro?" },
      options: [
        { en: "GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro", he: "GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro" },
        { en: "ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app GRANT SELECT ON TABLES TO app_ro", he: "ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA app GRANT SELECT ON TABLES TO app_ro" },
        { en: "GRANT app_owner TO app_ro", he: "GRANT app_owner TO app_ro" },
        { en: "ALTER ROLE app_ro BYPASSRLS", he: "ALTER ROLE app_ro BYPASSRLS" }
      ], answer: 1,
      explain: { en: "GRANT ON ALL TABLES covers only existing tables. Granting app_owner would give app_ro full ownership powers, including DROP.", he: "GRANT ON ALL TABLES חל רק על טבלאות קיימות. לתת את app_owner ל-app_ro ייתן לו את כל כוחות הבעלים, כולל DROP." } },
    { q: { en: "What does sslmode=require NOT protect against?", he: "מפני מה sslmode=require לא מגן?" },
      options: [
        { en: "Passive sniffing of the traffic", he: "האזנה פסיבית לתעבורה" },
        { en: "A man-in-the-middle presenting its own certificate", he: "man-in-the-middle שמציג certificate משלו" },
        { en: "Plaintext passwords on the wire", he: "סיסמאות גלויות על הקו" },
        { en: "Reading query results in transit", he: "קריאת תוצאות queries בדרך" }
      ], answer: 1,
      explain: { en: "require encrypts but doesn't verify the server's certificate or hostname; verify-full does both.", he: "require מצפין אבל לא מאמת את ה-certificate ואת שם השרת; verify-full עושה את שניהם." } },
    { q: { en: "pg_hba.conf has a 'host all all 0.0.0.0/0 reject' line at the top and a 'hostssl appdb app_rw 10.0.0.0/8 scram-sha-256' line below it. What happens when app_rw connects from 10.1.2.3?", he: "ב-pg_hba.conf יש שורת 'host all all 0.0.0.0/0 reject' למעלה ושורת 'hostssl appdb app_rw 10.0.0.0/8 scram-sha-256' מתחתיה. מה קורה כש-app_rw מתחבר מ-10.1.2.3?" },
      options: [
        { en: "Connects with SCRAM, the more specific line wins", he: "מתחבר עם SCRAM, השורה הספציפית יותר מנצחת" },
        { en: "Rejected: the first matching line wins", he: "נדחה: השורה הראשונה שמתאימה מנצחת" },
        { en: "Connects without a password", he: "מתחבר בלי סיסמה" },
        { en: "The server refuses to start", he: "השרת מסרב לעלות" }
      ], answer: 1,
      explain: { en: "pg_hba.conf is evaluated top-down and the first match decides; 'host' matches both TLS and non-TLS. Put the reject line last.", he: "pg_hba.conf נבדק מלמעלה למטה וההתאמה הראשונה מחליטה; 'host' מתאים גם ל-TLS וגם בלי. שורת ה-reject צריכה להיות אחרונה." } }
  ],
  related: ["pr-multi-tenancy", "cloud-secrets-management", "cloud-iam-security", "aws-rds-aurora", "gcp-cloud-sql", "db-operations"]
});

INFRA.lessons.push({
  id: "dba-mysql-operations",
  track: "data",
  order: 103,
  icon: "🐬",
  level: 3,
  minutes: 19,
  title: { en: "MySQL & InnoDB Operations for the DBA", he: "תפעול MySQL ו-InnoDB למי שעובד כ-DBA" },
  tldr: {
    en: "InnoDB wants most of the RAM for its buffer pool, a redo log big enough to absorb write bursts, and short transactions so purge keeps the history list small (MySQL's version of bloat). Replicate with ROW binlogs and GTIDs, don't trust Seconds_Behind_Source blindly, pick Group Replication/InnoDB Cluster or async + semi-sync with an external failover tool, back up with XtraBackup plus binlogs for PITR, and plan around the LTS releases (8.4, then 9.7) now that 8.0 is end-of-life.",
    he: "המנוע InnoDB רוצה את רוב ה-RAM בשביל ה-buffer pool, redo log גדול מספיק כדי לספוג פרצי כתיבה, וטרנזקציות קצרות כדי שה-purge ישמור את ה-history list קטן (הגרסה של MySQL ל-bloat). משכפלים עם binlog במצב ROW ועם GTID, לא סומכים בעיניים עצומות על Seconds_Behind_Source, בוחרים בין Group Replication/InnoDB Cluster לבין async עם semi-sync וכלי failover חיצוני, מגבים עם XtraBackup ועוד binlogs בשביל PITR, ומתכננים סביב גרסאות ה-LTS (קודם 8.4 ואחריה 9.7), עכשיו כש-8.0 הגיעה ל-end of life."
  },
  intro: {
    en: `<p>You know PostgreSQL well, and as of this week you also own a MySQL primary with two replicas. By Thursday you have three puzzles. Writes stall for a few seconds at peak. Queries got slower everywhere, with no deploy and with a calm CPU. And a customer sees an old order on the site although the replica reports a lag of zero.</p>
<p>All three are normal MySQL behaviour, once you know where to look. InnoDB, the storage engine under almost every MySQL table, solves the same problems as PostgreSQL in different places: its own cache, its own write-ahead log, and old row versions kept outside the table.</p>
<p>By the end you'll be able to size the memory and the redo log, find the transaction that slows everybody down, measure the real lag, choose an HA design, and plan backups and upgrades.</p>`,
    he: `<p>אתה מכיר היטב PostgreSQL, ומהשבוע באחריותך גם primary של MySQL עם שני replicas. עד יום חמישי הצטברו שלוש חידות. הכתיבות נתקעות לכמה שניות בשעות השיא. ה-queries הואטו בכל מקום, בלי deploy ועם CPU רגוע. ולקוח רואה באתר הזמנה ישנה, למרות שה-replica מדווח על lag של אפס.</p>
<p>שלושתן התנהגות רגילה של MySQL, כשיודעים איפה להסתכל. InnoDB, ה-storage engine שמתחת כמעט לכל טבלה ב-MySQL, פותר את אותן בעיות כמו PostgreSQL במקומות אחרים: cache משלו, write-ahead log משלו, וגרסאות ישנות של שורות שנשמרות מחוץ לטבלה.</p>
<p>בסוף השיעור תדע לקבוע גודל לזיכרון ול-redo log, למצוא את הטרנזקציה שמאטה את כולם, למדוד את ה-lag האמיתי, לבחור תכנון HA, ולתכנן גיבויים ושדרוגים.</p>`
  },
  analogy: {
    en: "InnoDB is a busy warehouse. The buffer pool is the shelving inside: the more of it, the fewer trips to the remote storage yard (disk). The redo log is the clipboard where every move is written first, so a crash can be replayed; a tiny clipboard means stopping work every few minutes to copy it out. Undo logs are the 'before' photos kept for anyone still looking at the old layout; one customer who stays in the aisle for six hours forces you to keep every photo since that customer walked in. The binlog is the shipping manifest that other warehouses (replicas) copy from.",
    he: "המנוע InnoDB הוא מחסן עמוס. ה-buffer pool הוא המדפים בפנים: כמה שיותר מהם, פחות נסיעות למגרש האחסון הרחוק (הדיסק). ה-redo log הוא הלוח שעליו כל הזזה נכתבת קודם, כדי שאחרי crash אפשר יהיה להריץ אותה מחדש; לוח קטן מדי אומר לעצור כל כמה דקות ולהעתיק אותו. ה-undo logs הם תמונות ה'לפני' שנשמרות בשביל מי שעדיין מסתכל על הסידור הישן; לקוח אחד שנשאר במעבר שש שעות מכריח אותך לשמור כל תמונה מאז שהוא נכנס. ה-binlog הוא תעודת המשלוח שמחסנים אחרים (replicas) מעתיקים ממנה."
  },
  sections: [
    {
      h: { en: "The writes that stall: buffer pool and redo log", he: "הכתיבות שנתקעות: buffer pool ו-redo log" },
      body: {
        en: `<p>Start with memory, because here the PostgreSQL habit misleads. InnoDB does its own caching and opens files with <code>O_DIRECT</code>, which bypasses the operating system's cache. So on a dedicated server its cache, the <strong>buffer pool</strong>, gets most of the RAM: 50-75%, and more on big servers. The rest is for connection buffers, temporary tables and the OS. <code>innodb_dedicated_server = ON</code> sizes it (and the redo log) from the RAM for you, and you can also resize it online, in chunks.</p>
<p>These two queries show the sizes you have, and whether the pool keeps up:</p>
<pre>SELECT FORMAT_BYTES(@@innodb_buffer_pool_size) AS bp,
       @@innodb_buffer_pool_instances AS inst,
       FORMAT_BYTES(@@innodb_redo_log_capacity) AS redo;

-- hit ratio: reads from disk vs logical reads
SELECT variable_name, variable_value FROM performance_schema.global_status
WHERE variable_name IN ('Innodb_buffer_pool_reads','Innodb_buffer_pool_read_requests',
                        'Innodb_buffer_pool_pages_dirty','Innodb_buffer_pool_wait_free');</pre>
<p>Compare reads from disk (<code>Innodb_buffer_pool_reads</code>) with all logical reads (<code>Innodb_buffer_pool_read_requests</code>); the first should be a tiny part of the second. And <code>Innodb_buffer_pool_wait_free</code> above zero means that threads waited for a free page: the pool is too small, or flushing can't keep up.</p>
<p>Now the first puzzle. The <strong>redo log</strong> is InnoDB's WAL: every change is written there first, and the changed pages reach the data files later. When the redo log fills up, InnoDB must flush dirty pages before it accepts more writes. That's called a sync flush, and from outside it looks like a stall. Since 8.0.30 the size is one setting, <code>innodb_redo_log_capacity</code> (default 100 MB, resizable online), instead of the old <code>innodb_log_file_size × innodb_log_files_in_group</code>. A good size holds about an hour of writes at peak, so measure one minute of them:</p>
<pre>-- redo bytes written per minute at peak
SELECT VARIABLE_VALUE INTO @a FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
DO SLEEP(60);
SELECT FORMAT_BYTES(VARIABLE_VALUE - @a) AS redo_per_min FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
-- 120 MiB/min → capacity ≈ 8 GB
SET GLOBAL innodb_redo_log_capacity = 8*1024*1024*1024;</pre>
<p>120 MiB a minute is about 7 GB an hour, so 8 GB leaves some room. With the default 100 MB this server fills the log in less than a minute, and there are our stalls.</p>
<p>While you're here, check two settings that decide whether a commit survives a crash. Both must be 1 if no committed transaction may be lost: <code>innodb_flush_log_at_trx_commit = 1</code> (fsync the redo log at commit) and <code>sync_binlog = 1</code> (the same for the binlog, the log that replicas read). Setting them to 2 and 0 buys throughput, and risks about a second of transactions when the operating system crashes.</p>
<blockquote>💡 Real world: MySQL 8.4 changed several InnoDB defaults to fit modern SSD servers. For example, <code>innodb_io_capacity</code> is 10000, and the change buffer and the adaptive hash index are off by default. After an upgrade from 8.0, compare <code>SHOW VARIABLES</code> before and after instead of assuming.</blockquote>
<p>The stalls are explained. The second puzzle, queries that get slower with a calm CPU, isn't about the size of anything. It's about somebody who hasn't finished.</p>`,
        he: `<p>נתחיל בזיכרון, כי כאן ההרגל מ-PostgreSQL מטעה. InnoDB עושה caching בעצמו ופותח קבצים עם <code>O_DIRECT</code>, כלומר עוקף את ה-cache של מערכת ההפעלה. לכן בשרת ייעודי ה-cache שלו, ה-<strong>buffer pool</strong>, מקבל את רוב ה-RAM: בין 50% ל-75%, ויותר בשרתים גדולים. השאר נשאר ל-buffers של ה-connections, לטבלאות זמניות ולמערכת ההפעלה. ההגדרה <code>innodb_dedicated_server = ON</code> קובעת את הגודל (גם של ה-redo log) לפי ה-RAM, ואפשר גם לשנות אותו בלי restart, ב-chunks.</p>
<p>שני ה-queries האלה מראים אילו גדלים יש לך, והאם ה-pool עומד בקצב:</p>
<pre>SELECT FORMAT_BYTES(@@innodb_buffer_pool_size) AS bp,
       @@innodb_buffer_pool_instances AS inst,
       FORMAT_BYTES(@@innodb_redo_log_capacity) AS redo;

-- hit ratio: reads from disk vs logical reads
SELECT variable_name, variable_value FROM performance_schema.global_status
WHERE variable_name IN ('Innodb_buffer_pool_reads','Innodb_buffer_pool_read_requests',
                        'Innodb_buffer_pool_pages_dirty','Innodb_buffer_pool_wait_free');</pre>
<p>השווה בין קריאות מהדיסק (<code>Innodb_buffer_pool_reads</code>) לכל הקריאות הלוגיות (<code>Innodb_buffer_pool_read_requests</code>). הראשון צריך להיות חלק זעיר מהשני. ואם <code>Innodb_buffer_pool_wait_free</code> גדול מאפס, threads חיכו לדף פנוי: ה-pool קטן מדי, או שהכתיבה לדיסק לא עומדת בקצב.</p>
<p>עכשיו החידה הראשונה. ה-<strong>redo log</strong> הוא ה-WAL של InnoDB: כל שינוי נכתב קודם אליו, והדפים שהשתנו מגיעים לקבצי ה-data אחר כך. כשה-redo log מתמלא, InnoDB חייב לכתוב דפים מלוכלכים לדיסק לפני שהוא מקבל עוד כתיבות. לזה קוראים sync flush, ומבחוץ זה נראה כמו תקיעה. מגרסה 8.0.30 הגודל הוא הגדרה אחת, <code>innodb_redo_log_capacity</code> (ברירת מחדל 100 MB, ואפשר לשנות בלי restart), במקום <code>innodb_log_file_size × innodb_log_files_in_group</code> הישן. גודל טוב מחזיק בערך שעה של כתיבות בשיא, אז מודדים דקה אחת מהן:</p>
<pre>-- redo bytes written per minute at peak
SELECT VARIABLE_VALUE INTO @a FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
DO SLEEP(60);
SELECT FORMAT_BYTES(VARIABLE_VALUE - @a) AS redo_per_min FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
-- 120 MiB/min → capacity ≈ 8 GB
SET GLOBAL innodb_redo_log_capacity = 8*1024*1024*1024;</pre>
<p>קצב של 120 MiB בדקה הוא בערך 7 GB בשעה, ולכן 8 GB משאירים קצת מרווח. עם ברירת המחדל של 100 MB השרת הזה ממלא את הלוג בפחות מדקה, והנה התקיעות שלנו.</p>
<p>אם כבר הגעת לכאן, בדוק שתי הגדרות שקובעות אם commit שורד crash. שתיהן חייבות להיות 1 אם אסור לאבד אף טרנזקציה שעשתה commit: <code>innodb_flush_log_at_trx_commit = 1</code> (עושה fsync ל-redo log בזמן ה-commit) ו-<code>sync_binlog = 1</code> (אותו דבר ל-binlog, הלוג שה-replicas קוראים). ערכים של 2 ו-0 קונים throughput, ומסכנים בערך שנייה של טרנזקציות כשמערכת ההפעלה קורסת.</p>
<blockquote>💡 מהשטח: MySQL 8.4 שינתה כמה ברירות מחדל של InnoDB כדי להתאים לשרתי SSD מודרניים. למשל, <code>innodb_io_capacity</code> הוא 10000, וה-change buffer וה-adaptive hash index כבויים כברירת מחדל. אחרי שדרוג מ-8.0, השווה את <code>SHOW VARIABLES</code> לפני ואחרי במקום להניח.</blockquote>
<p>התקיעות מוסברות. החידה השנייה, queries שמאטים בזמן שה-CPU רגוע, לא קשורה לגודל של שום דבר. היא קשורה למישהו שלא סיים.</p>`
      }
    },
    {
      h: { en: "Slow for no visible reason: undo, purge and one open transaction", he: "איטי בלי סיבה גלויה: undo, purge וטרנזקציה פתוחה אחת" },
      body: {
        en: `<p>When a row changes, somebody else may still need to see its old version. PostgreSQL keeps that version inside the table. InnoDB keeps it in <strong>undo logs</strong>, and a background thread called <strong>purge</strong> deletes it once no open transaction can still need it. The work waiting for purge is the <strong>history list length</strong> (HLL): how many committed transactions have undo that wasn't cleaned yet. It's MySQL's version of bloat, with the same root cause: one transaction that stays open for a long time.</p>
<p>Two queries tell the whole story, the size of the backlog and who holds it. Look at <code>age_s</code>:</p>
<pre>SELECT count FROM information_schema.innodb_metrics WHERE name = 'trx_rseg_history_len';
-- or: SHOW ENGINE INNODB STATUS\\G  →  "History list length 4382910"

-- the culprit: oldest open transactions
SELECT trx_id, trx_started, TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS age_s,
       trx_rows_modified, trx_mysql_thread_id, LEFT(trx_query, 60) AS q
FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5;</pre>
<p>A healthy OLTP server shows hundreds or low thousands. The 4.4 million in the comment is trouble. Every read has to walk a longer chain of old versions to find the one it may see, so queries slow down although nothing about them has changed. The undo tablespaces grow, and when purge finally catches up it takes the I/O for itself.</p>
<p>The top row of the second query is usually the culprit. It may be a report or a <code>mysqldump --single-transaction</code> that runs for hours on the primary, an app that opened a transaction and waits for an HTTP call, or a session in "Sleep" that never committed.</p>
<p>To fix it, kill the long transaction or move it to a replica. To prevent the next one, put a limit on it (<code>max_execution_time</code> for SELECTs, a transaction timeout in the app), raise <code>innodb_purge_threads</code> on busy servers, and alert on HLL &gt; 100k and on the age of the oldest transaction. Undo tablespaces that grew during the incident can be truncated online (<code>innodb_undo_log_truncate = ON</code>).</p>
<blockquote>⚠️ Production tip: the same long transaction also holds metadata locks. In the classic MySQL outage a long SELECT runs, an <code>ALTER TABLE</code> waits for its metadata lock, and every new query on the table queues behind the ALTER. <a href="#/lesson/staff-zero-downtime-migrations">Zero-downtime migrations</a> covers <code>lock_wait_timeout</code> and gh-ost.</blockquote>
<p>So long reads belong on a replica. That brings us to the third puzzle: can you believe what the replica says about itself?</p>`,
        he: `<p>כששורה משתנה, אולי מישהו אחר עוד צריך לראות את הגרסה הישנה שלה. PostgreSQL שומר את הגרסה הזאת בתוך הטבלה. InnoDB שומר אותה ב-<strong>undo logs</strong>, ו-thread ברקע בשם <strong>purge</strong> מוחק אותה כשאף טרנזקציה פתוחה כבר לא יכולה להזדקק לה. לעבודה שמחכה ל-purge קוראים <strong>history list length</strong> (HLL): לכמה טרנזקציות שעשו commit יש undo שעוד לא נוקה. זו הגרסה של MySQL ל-bloat, עם אותה סיבת שורש: טרנזקציה אחת שנשארת פתוחה הרבה זמן.</p>
<p>שני queries מספרים את כל הסיפור, גודל הערמה ומי מחזיק אותה. הסתכל על <code>age_s</code>:</p>
<pre>SELECT count FROM information_schema.innodb_metrics WHERE name = 'trx_rseg_history_len';
-- or: SHOW ENGINE INNODB STATUS\\G  →  "History list length 4382910"

-- the culprit: oldest open transactions
SELECT trx_id, trx_started, TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS age_s,
       trx_rows_modified, trx_mysql_thread_id, LEFT(trx_query, 60) AS q
FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5;</pre>
<p>שרת OLTP בריא מראה מאות או אלפים בודדים. ה-4.4 מיליון שבהערה הם צרה. כל קריאה צריכה ללכת על שרשרת ארוכה יותר של גרסאות ישנות עד לגרסה שמותר לה לראות, ולכן ה-queries מאטים למרות ששום דבר בהם לא השתנה. ה-undo tablespaces גדלים, וכשה-purge סוף סוף מדביק את הפער הוא לוקח את ה-I/O לעצמו.</p>
<p>השורה הראשונה ב-query השני היא בדרך כלל האשמה. זה יכול להיות דוח או <code>mysqldump --single-transaction</code> שרץ שעות על ה-primary, אפליקציה שפתחה טרנזקציה ומחכה לקריאת HTTP, או session במצב "Sleep" שאף פעם לא עשה commit.</p>
<p>כדי לתקן, הורגים את הטרנזקציה הארוכה או מעבירים אותה ל-replica. כדי למנוע את הבאה, שמים לה גבול (<code>max_execution_time</code> ל-SELECT, ו-timeout לטרנזקציות באפליקציה), מעלים את <code>innodb_purge_threads</code> בשרתים עמוסים, ומתריעים על HLL מעל 100k ועל הגיל של הטרנזקציה הישנה ביותר. undo tablespaces שגדלו בזמן התקלה אפשר לקצץ בלי downtime (<code>innodb_undo_log_truncate = ON</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אותה טרנזקציה ארוכה מחזיקה גם metadata locks. בתקלה הקלאסית של MySQL רץ SELECT ארוך, <code>ALTER TABLE</code> מחכה ל-metadata lock שלו, וכל query חדש על הטבלה נעמד בתור מאחורי ה-ALTER. השיעור על <a href="#/lesson/staff-zero-downtime-migrations">migrations בלי downtime</a> מסביר על <code>lock_wait_timeout</code> ועל gh-ost.</blockquote>
<p>אז קריאות ארוכות שייכות ל-replica. וזה מביא אותנו לחידה השלישית: האם אפשר להאמין למה שה-replica מספר על עצמו?</p>`
      }
    },
    {
      h: { en: "A lag of zero that isn't: binlogs, GTIDs and replicas", he: "ה-lag של אפס שהוא לא אפס: binlogs, GTID ו-replicas" },
      body: {
        en: `<p>MySQL replicas copy the <strong>binary log</strong>, a log of changes that is separate from the redo log. Keep <code>binlog_format = ROW</code> (the default since 5.7.7; the option itself is deprecated since 8.0.34, because ROW is the future). The old alternative replays the SQL statements, and breaks on ones that may give a different result on the replica, like <code>UPDATE … LIMIT</code> or <code>UUID()</code>. <code>binlog_row_image = MINIMAL</code> makes the log smaller, but CDC tools such as Debezium usually want <code>FULL</code>.</p>
<p>With <strong>GTIDs</strong> (<code>gtid_mode = ON</code>, <code>enforce_gtid_consistency = ON</code>) every transaction gets a global id like <code>3E11FA47-…:1-4825</code>. A replica then knows exactly which transactions it has. After a failover you point it at the new source with one command, instead of hunting for a binlog file and a position. In the output, compare the last two lines with the zero above them:</p>
<pre>CHANGE REPLICATION SOURCE TO SOURCE_HOST='db2', SOURCE_AUTO_POSITION=1,
  SOURCE_SSL=1;                                    -- 8.0.23+ syntax
START REPLICA;
SHOW REPLICA STATUS\\G
  Replica_IO_Running: Yes
  Replica_SQL_Running: Yes
  Seconds_Behind_Source: 0          ← don't stop reading here
  Retrieved_Gtid_Set: 3E11FA47-…:1-98211
  Executed_Gtid_Set:  3E11FA47-…:1-91877   ← 6,334 transactions not applied yet</pre>
<p>The replica has <em>received</em> transactions up to 98211 and has <em>applied</em> only up to 91877. It's 6,334 transactions behind, and it says zero. That's how the customer saw an old order.</p>
<p><strong>Seconds_Behind_Source</strong> isn't broken, it measures something else: the timestamp of the event being applied now, compared to the replica's clock. When the applier has nothing to do it shows 0, even if the I/O thread is minutes behind in fetching. When one big transaction starts it jumps from 0 to 3,000. And when replication is broken it's NULL, so alert on NULL and not only on high values.</p>
<p>To measure real lag, write a row every second on the source and check how old it is on the replica. <code>pt-heartbeat</code> does that. Or read <code>performance_schema.replication_applier_status_by_worker</code>, which has the original commit time next to the apply time.</p>
<p>If the replica really is behind, look at its CPU. Applying in parallel is on by default since 8.0.27 (<code>replica_parallel_workers = 4</code>, <code>replica_preserve_commit_order = ON</code>), and more workers help when the CPU is idle. They don't help with one huge transaction, such as a <code>DELETE</code> of 50M rows, because it can't be split. Break it into batches on the source.</p>
<p>All of this is asynchronous: a commit returns before any replica has it. <strong>Semi-sync</strong> (<code>rpl_semi_sync_source_wait_point = AFTER_SYNC</code>) makes the commit wait until at least one replica has <em>received</em> the transaction, so a failover loses nothing. Watch its timeout (<code>rpl_semi_sync_source_timeout</code>, 10 s by default). When no replica answers in time, the source goes back to async and keeps working, quietly.</p>
<p>We've already said "failover" three times. Who does it?</p>`,
        he: `<p>ה-replicas של MySQL מעתיקים את ה-<strong>binary log</strong>, לוג של שינויים שהוא נפרד מה-redo log. השאר את <code>binlog_format = ROW</code> (ברירת המחדל מאז 5.7.7. האפשרות עצמה מסומנת deprecated מגרסה 8.0.34, כי ROW הוא העתיד). החלופה הישנה מריצה מחדש את פקודות ה-SQL, ונשברת על כאלה שיכולות לתת תוצאה אחרת ב-replica, כמו <code>UPDATE … LIMIT</code> או <code>UUID()</code>. ההגדרה <code>binlog_row_image = MINIMAL</code> מקטינה את הלוג, אבל כלי CDC כמו Debezium רוצים בדרך כלל <code>FULL</code>.</p>
<p>עם <strong>GTID</strong> (<code>gtid_mode = ON</code>, <code>enforce_gtid_consistency = ON</code>) כל טרנזקציה מקבלת מזהה גלובלי כמו <code>3E11FA47-…:1-4825</code>. כך ה-replica יודע בדיוק אילו טרנזקציות יש לו. אחרי failover מכוונים אותו ל-source החדש בפקודה אחת, במקום לחפש קובץ binlog ומיקום. בפלט, השווה את שתי השורות האחרונות לאפס שמעליהן:</p>
<pre>CHANGE REPLICATION SOURCE TO SOURCE_HOST='db2', SOURCE_AUTO_POSITION=1,
  SOURCE_SSL=1;                                    -- 8.0.23+ syntax
START REPLICA;
SHOW REPLICA STATUS\\G
  Replica_IO_Running: Yes
  Replica_SQL_Running: Yes
  Seconds_Behind_Source: 0          ← don't stop reading here
  Retrieved_Gtid_Set: 3E11FA47-…:1-98211
  Executed_Gtid_Set:  3E11FA47-…:1-91877   ← 6,334 transactions not applied yet</pre>
<p>ה-replica <em>קיבל</em> טרנזקציות עד 98211, ו<em>החיל</em> רק עד 91877. הוא מפגר ב-6,334 טרנזקציות, ואומר אפס. ככה הלקוח ראה הזמנה ישנה.</p>
<p><strong>Seconds_Behind_Source</strong> לא מקולקל, הוא פשוט מודד משהו אחר: את ה-timestamp של ה-event שמוחל עכשיו, מול השעון של ה-replica. כשל-applier אין מה לעשות הוא מראה 0, גם אם ה-I/O thread מפגר בדקות בהבאת ה-events. כשטרנזקציה גדולה אחת מתחילה הוא קופץ מ-0 ל-3,000. וכשה-replication שבור הוא NULL, ולכן מתריעים על NULL ולא רק על ערכים גבוהים.</p>
<p>כדי למדוד lag אמיתי, כותבים שורה כל שנייה ב-source ובודקים בת כמה היא ב-replica. את זה עושה <code>pt-heartbeat</code>. אפשר גם לקרוא את <code>performance_schema.replication_applier_status_by_worker</code>, שבה זמן ה-commit המקורי מופיע ליד זמן ההחלה.</p>
<p>אם ה-replica באמת מפגר, הסתכל על ה-CPU שלו. החלה במקביל פועלת כברירת מחדל מאז 8.0.27 (<code>replica_parallel_workers = 4</code>, <code>replica_preserve_commit_order = ON</code>), ויותר workers עוזרים כשה-CPU פנוי. הם לא עוזרים עם טרנזקציה ענקית אחת, כמו <code>DELETE</code> של 50M שורות, כי אי אפשר לפצל אותה. מחלקים אותה ל-batches כבר ב-source.</p>
<p>כל זה אסינכרוני: ה-commit חוזר לפני שיש אותו באיזשהו replica. <strong>Semi-sync</strong> (<code>rpl_semi_sync_source_wait_point = AFTER_SYNC</code>) גורם ל-commit לחכות עד שלפחות replica אחד <em>קיבל</em> את הטרנזקציה, כך ש-failover לא מאבד כלום. עקוב אחרי ה-timeout שלו (<code>rpl_semi_sync_source_timeout</code>, 10 שניות כברירת מחדל). כשאף replica לא עונה בזמן, ה-source חוזר ל-async וממשיך לעבוד, בשקט.</p>
<p>כבר אמרנו "failover" כמה פעמים. מי עושה אותו?</p>`
      }
    },
    {
      h: { en: "Who promotes the replica? Two HA designs", he: "מי מקדם את ה-replica? שני תכנוני HA" },
      body: {
        en: `<p>MySQL has two mainstream answers. In the first, the database servers agree among themselves who the primary is. In the second, ordinary replication runs as you've just seen, and an outside tool watches it and decides. Read the last two rows first, because that's where the choice is usually made:</p>
<table><tr><th></th><th>Group Replication / InnoDB Cluster</th><th>Async/semi-sync + failover manager</th></tr>
<tr><td>How</td><td>Members certify each transaction through a Paxos-based group; a majority must agree</td><td>Classic source → replicas; a tool (Orchestrator, MHA-style scripts, a cloud control plane) detects failure and promotes</td></tr>
<tr><td>Size</td><td>3, 5 (max 9) members; single-primary by default</td><td>Any number of replicas, cascades, cross-region</td></tr>
<tr><td>Failover</td><td>Built in, seconds; MySQL Router follows the primary</td><td>External tool; you must handle fencing and re-pointing apps (ProxySQL, DNS, VIP)</td></tr>
<tr><td>Data loss</td><td>None for committed transactions (majority has them)</td><td>None with semi-sync AFTER_SYNC, until it falls back to async</td></tr>
<tr><td>Costs</td><td>Write latency includes a group round trip; sensitive to network jitter; large transactions hurt</td><td>More moving parts to own; split brain is your problem</td></tr></table>
<p>In short, with a group you pay on every commit, and with a manager you pay in work and in responsibility. Fencing, for example, means making sure that the old primary really stopped accepting writes. In the first design the group handles it, and in the second it's on you. If you go the second way, note that the original Orchestrator repository is archived, and Percona maintains a fork.</p>
<p><strong>InnoDB Cluster</strong> is the packaged form of the first design: Group Replication, MySQL Shell (<code>dba.createCluster()</code>, <code>cluster.status()</code>) and MySQL Router, which sends the apps to the current primary. <strong>InnoDB ClusterSet</strong> adds an asynchronous replica cluster in another region for DR. In the managed clouds somebody has already chosen for you: RDS Multi-AZ (block-level sync to a standby, or the "Multi-AZ DB cluster" with two readable standbys), Aurora MySQL and Cloud SQL HA.</p>
<p>Whatever you choose, the application decides how long the users are really down. It needs connection pools that retry, short DNS TTLs, no caching of the primary's IP, and idempotent writes for the requests that were in flight during the switch.</p>
<blockquote>💡 Real world: at very large scale (hundreds of shards) teams put Vitess or ProxySQL in front, and let the orchestration layer handle failover for each shard. For one or two important databases, InnoDB Cluster or the managed offering is less to own.</blockquote>
<p>Failover handles the dramatic day. Most days are quieter, and that's when problems are cheap to find.</p>`,
        he: `<p>ל-MySQL יש שתי תשובות מקובלות. בראשונה, שרתי ה-database מסכימים ביניהם מי ה-primary. בשנייה, רץ replication רגיל כמו שראית עכשיו, וכלי מבחוץ עוקב ומחליט. קרא קודם את שתי השורות האחרונות, כי שם בדרך כלל נופלת הבחירה:</p>
<table><tr><th></th><th>Group Replication / InnoDB Cluster</th><th>Async/semi-sync עם מנהל failover</th></tr>
<tr><td>איך</td><td>החברים מאשרים (certify) כל טרנזקציה דרך קבוצה מבוססת Paxos; רוב צריך להסכים</td><td>source ו-replicas קלאסי; כלי (Orchestrator, סקריפטים בסגנון MHA, או ה-control plane של הענן) מזהה כשל ומקדם replica</td></tr>
<tr><td>גודל</td><td>3 או 5 חברים (עד 9); single-primary כברירת מחדל</td><td>כמה replicas שרוצים, בשרשור, בין regions</td></tr>
<tr><td>Failover</td><td>מובנה, שניות; MySQL Router עוקב אחרי ה-primary</td><td>כלי חיצוני; אתה אחראי ל-fencing ולכיוון האפליקציות מחדש (ProxySQL, DNS, VIP)</td></tr>
<tr><td>איבוד data</td><td>אין, לטרנזקציות שעשו commit (לרוב יש אותן)</td><td>אין עם semi-sync במצב AFTER_SYNC, עד שהוא חוזר ל-async</td></tr>
<tr><td>מחיר</td><td>ה-latency של כתיבה כולל סבב בקבוצה; רגיש לקפיצות ברשת; טרנזקציות גדולות כואבות</td><td>יותר חלקים שבאחריותך; split brain הוא הבעיה שלך</td></tr></table>
<p>בקיצור, עם קבוצה משלמים בכל commit, ועם מנהל משלמים בעבודה ובאחריות. fencing, למשל, פירושו לוודא שה-primary הישן באמת הפסיק לקבל כתיבות. בתכנון הראשון הקבוצה דואגת לזה, ובשני זה עליך. אם אתה הולך בדרך השנייה, שים לב שה-repository המקורי של Orchestrator נמצא בארכיון, ו-Percona מתחזקת fork שלו.</p>
<p><strong>InnoDB Cluster</strong> היא הצורה הארוזה של התכנון הראשון: Group Replication, ואיתו MySQL Shell (<code>dba.createCluster()</code>, <code>cluster.status()</code>) ו-MySQL Router, ששולח את האפליקציות ל-primary הנוכחי. <strong>InnoDB ClusterSet</strong> מוסיף cluster אסינכרוני של replica ב-region אחר, בשביל DR. בעננים המנוהלים מישהו כבר בחר בשבילך: RDS Multi-AZ (סנכרון ברמת הבלוק ל-standby, או "Multi-AZ DB cluster" עם שני standbys קריאים), Aurora MySQL ו-Cloud SQL HA.</p>
<p>לא משנה במה תבחר, האפליקציה קובעת כמה זמן המשתמשים באמת למטה. היא צריכה connection pools שעושים retry, DNS TTL קצר, בלי cache לכתובת ה-IP של ה-primary, וכתיבות idempotent בשביל הבקשות שהיו באוויר בזמן המעבר.</p>
<blockquote>💡 מהשטח: בקנה מידה ענק (מאות shards) צוותים שמים Vitess או ProxySQL מלפנים, ונותנים לשכבת ה-orchestration לנהל failover לכל shard. בשביל database חשוב אחד או שניים, InnoDB Cluster או השירות המנוהל הם פחות דברים לתחזק.</blockquote>
<p>ה-failover מטפל ביום הדרמטי. רוב הימים שקטים יותר, ואז זול למצוא בעיות.</p>`
      }
    },
    {
      h: { en: "Ten minutes every morning: performance_schema and sys", he: "עשר דקות כל בוקר: performance_schema ו-sys" },
      body: {
        en: `<p>For one slow query you have the slow log, <code>pt-query-digest</code> and lock waits, all covered in <a href="#/lesson/db-query-debugging">debugging slow queries</a>. A DBA also wants to see the shape of the whole server. MySQL records it in <code>performance_schema</code>, and the <code>sys</code> schema wraps that in views a human can read. Each block here answers one question, written in its comment:</p>
<pre>-- which tables do the most I/O and row changes
SELECT table_schema, table_name, rows_fetched, rows_inserted, rows_updated,
       io_read, io_write
FROM sys.schema_table_statistics ORDER BY total_latency DESC LIMIT 10;

-- statements doing full scans, or creating temp tables on disk
SELECT query, exec_count, no_index_used_count FROM sys.statements_with_full_table_scans LIMIT 5;
SELECT query, disk_tmp_tables FROM sys.statements_with_temp_tables ORDER BY disk_tmp_tables DESC LIMIT 5;

-- where memory goes (instrumented by default since 8.0)
SELECT event_name, current_alloc FROM sys.memory_global_by_current_bytes LIMIT 10;

-- indexes nobody used since restart, and duplicates
SELECT * FROM sys.schema_unused_indexes;
SELECT * FROM sys.schema_redundant_indexes;

-- connection pressure
SHOW GLOBAL STATUS WHERE Variable_name IN
 ('Threads_connected','Threads_running','Max_used_connections','Aborted_connects');</pre>
<p>In the last block read <code>Threads_running</code>, not <code>Threads_connected</code>. 2,000 connected and 8 running is fine. 300 running on 16 cores is a pile-up, from locks or from a plan that went bad. And remember that the counters reset at restart: if the server restarted yesterday, "unused index" only means "unused since yesterday".</p>
<blockquote>⚠️ Production tip: before you drop an index from <code>schema_unused_indexes</code>, check every replica, because a report may use it only there. Then make it invisible first: <code>ALTER TABLE t ALTER INDEX idx INVISIBLE;</code>. If something gets slow, you turn it back on in a second instead of rebuilding it for an hour.</blockquote>
<p>One question no view answers: if all of this disappeared, or if somebody ran the wrong DELETE, could you bring it back?</p>`,
        he: `<p>בשביל query איטי אחד יש לך את ה-slow log, את <code>pt-query-digest</code> ואת ה-lock waits, וכולם מוסברים בשיעור על <a href="#/lesson/db-query-debugging">דיבאג של queries איטיים</a>. DBA רוצה לראות גם את הצורה של השרת כולו. MySQL רושם אותה ב-<code>performance_schema</code>, וה-schema בשם <code>sys</code> עוטף אותה ב-views שבן אדם יכול לקרוא. כל בלוק כאן עונה על שאלה אחת, שכתובה בהערה שלו:</p>
<pre>-- which tables do the most I/O and row changes
SELECT table_schema, table_name, rows_fetched, rows_inserted, rows_updated,
       io_read, io_write
FROM sys.schema_table_statistics ORDER BY total_latency DESC LIMIT 10;

-- statements doing full scans, or creating temp tables on disk
SELECT query, exec_count, no_index_used_count FROM sys.statements_with_full_table_scans LIMIT 5;
SELECT query, disk_tmp_tables FROM sys.statements_with_temp_tables ORDER BY disk_tmp_tables DESC LIMIT 5;

-- where memory goes (instrumented by default since 8.0)
SELECT event_name, current_alloc FROM sys.memory_global_by_current_bytes LIMIT 10;

-- indexes nobody used since restart, and duplicates
SELECT * FROM sys.schema_unused_indexes;
SELECT * FROM sys.schema_redundant_indexes;

-- connection pressure
SHOW GLOBAL STATUS WHERE Variable_name IN
 ('Threads_connected','Threads_running','Max_used_connections','Aborted_connects');</pre>
<p>בבלוק האחרון קרא את <code>Threads_running</code>, לא את <code>Threads_connected</code>. 2,000 מחוברים ו-8 רצים זה בסדר. 300 רצים על 16 ליבות זה פקק, בגלל locks או בגלל plan שהתקלקל. וזכור שהמונים מתאפסים ב-restart: אם השרת עשה restart אתמול, "index שלא בשימוש" אומר רק "לא בשימוש מאז אתמול".</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני שאתה מוחק index שמופיע ב-<code>schema_unused_indexes</code>, בדוק כל replica, כי אולי דוח משתמש בו רק שם. אחר כך הפוך אותו קודם ל-invisible: <code>ALTER TABLE t ALTER INDEX idx INVISIBLE;</code>. אם משהו מאט, מחזירים אותו בשנייה, במקום לבנות אותו מחדש שעה.</blockquote>
<p>על שאלה אחת אף view לא עונה: אם כל זה ייעלם, או אם מישהו יריץ את ה-DELETE הלא נכון, תוכל להחזיר את זה?</p>`
      }
    },
    {
      h: { en: "The way back, and the version calendar", he: "הדרך חזרה, ולוח הגרסאות" },
      body: {
        en: `<p>Up to a few hundred GB, a logical dump is enough: <code>mysqldump</code>, or the parallel and much faster <code>util.dumpInstance()</code> in MySQL Shell. Beyond that you copy the files themselves, a <strong>physical</strong> backup, with <strong>Percona XtraBackup</strong> (open source; use the version line that matches your MySQL, such as 8.4) or <strong>MySQL Enterprise Backup</strong>. The files change while they're being copied, so a second step called "prepare" applies the redo that was collected meanwhile. Notice what the third command prints:</p>
<pre>xtrabackup --backup --target-dir=/backups/full --parallel=8 --user=bkp
xtrabackup --prepare --target-dir=/backups/full      # makes the copy consistent
cat /backups/full/xtrabackup_binlog_info             # binlog file, position, GTID set at the backup point

# PITR: restore the full backup, then replay binlogs up to just before the mistake
mysqlbinlog --start-position=4519 --stop-datetime="2026-12-18 14:31:59" \\
  binlog.000812 binlog.000813 | mysql</pre>
<p>It prints where in the binlog the backup was taken. From that point you can replay changes and stop a second before the mistake. This is PITR, point-in-time recovery, and it works only if the binlogs survive. Keep <code>binlog_expire_logs_seconds</code> (default 30 days) longer than the gap between backups, and copy the binlogs off the server continuously. The full procedure is in <a href="#/lesson/db-restore-runbook">restoring from backup</a>.</p>
<p>Last comes <strong>the version calendar</strong>, because it decides your next project. MySQL has two tracks. <strong>LTS</strong> releases get only bug and security fixes for years: 8.4 (April 2024) and 9.7 (April 2026). <strong>Innovation</strong> releases come every quarter with new features and are supported only until the next one. After 9.7 they are named by year and month, such as 26.7. MySQL 8.0 reached end of life in April 2026, so servers on 8.0 live on borrowed time, or on paid extended support in the cloud.</p>
<p>Production usually follows LTS, one step at a time: 8.0 → 8.4 → 9.7. Skipping an LTS isn't supported. Two traps wait on the way. In 8.4 <code>mysql_native_password</code> is disabled by default, and since 9.0 it doesn't exist, so old clients fail to log in. And the old replication commands are gone (<code>SHOW SLAVE STATUS</code>, <code>CHANGE MASTER</code>), so old scripts break.</p>
<p>Back to Thursday's puzzles. The stalls were a redo log that filled in less than a minute. The slow queries were one transaction that nobody closed. And the lag of zero was a number that measures something else. In every case MySQL knew the answer, and you only had to ask the right counter.</p>
<p>What to remember: a big pool, an hour of redo, short transactions, a heartbeat for lag, and binlogs off the server. To see how these mechanisms compare across databases, continue with <a href="#/lesson/db-storage-engines">storage engines</a>, and for what an app should do about stale reads, with <a href="#/lesson/db-replication">replication</a>.</p>`,
        he: `<p>עד כמה מאות GB מספיק dump לוגי: <code>mysqldump</code>, או <code>util.dumpInstance()</code> של MySQL Shell, שהוא מקבילי והרבה יותר מהיר. מעבר לזה מעתיקים את הקבצים עצמם, כלומר גיבוי <strong>פיזי</strong>, עם <strong>Percona XtraBackup</strong> (קוד פתוח. משתמשים בקו הגרסאות שמתאים ל-MySQL שלך, למשל 8.4) או עם <strong>MySQL Enterprise Backup</strong>. הקבצים משתנים בזמן שמעתיקים אותם, ולכן שלב שני בשם "prepare" מחיל את ה-redo שנאסף בינתיים. שים לב מה מדפיסה הפקודה השלישית:</p>
<pre>xtrabackup --backup --target-dir=/backups/full --parallel=8 --user=bkp
xtrabackup --prepare --target-dir=/backups/full      # makes the copy consistent
cat /backups/full/xtrabackup_binlog_info             # binlog file, position, GTID set at the backup point

# PITR: restore the full backup, then replay binlogs up to just before the mistake
mysqlbinlog --start-position=4519 --stop-datetime="2026-12-18 14:31:59" \\
  binlog.000812 binlog.000813 | mysql</pre>
<p>היא מדפיסה באיזו נקודה ב-binlog נלקח הגיבוי. מהנקודה הזאת אפשר להריץ מחדש שינויים ולעצור שנייה לפני הטעות. זה PITR, שחזור לנקודת זמן, והוא עובד רק אם ה-binlogs שורדים. קבע את <code>binlog_expire_logs_seconds</code> (ברירת מחדל 30 יום) לזמן ארוך יותר מהמרווח בין גיבויים, והעתק את ה-binlogs אל מחוץ לשרת באופן רציף. התהליך המלא נמצא בשיעור על <a href="#/lesson/db-restore-runbook">שחזור מגיבוי</a>.</p>
<p>אחרון הוא <strong>לוח הגרסאות</strong>, כי הוא קובע מה הפרויקט הבא שלך. ל-MySQL יש שני מסלולים. גרסאות <strong>LTS</strong> מקבלות שנים רק תיקוני באגים ואבטחה: 8.4 (אפריל 2024) ואחריה 9.7 (אפריל 2026). גרסאות <strong>Innovation</strong> יוצאות כל רבעון עם פיצ'רים חדשים, ונתמכות רק עד הגרסה הבאה. אחרי 9.7 הן נקראות לפי שנה וחודש, למשל 26.7. גרסה 8.0 הגיעה ל-end of life באפריל 2026, אז שרתי 8.0 חיים על זמן שאול, או על extended support בתשלום בענן.</p>
<p>פרודקשן הולך בדרך כלל אחרי LTS, צעד אחד בכל פעם: 8.0 ← 8.4 ← 9.7. דילוג על LTS לא נתמך. שתי מלכודות מחכות בדרך. בגרסה 8.4 ה-plugin <code>mysql_native_password</code> כבוי כברירת מחדל, ומגרסה 9.0 הוא לא קיים, ולכן לקוחות ישנים לא מצליחים להתחבר. ופקודות ה-replication הישנות הוסרו (<code>SHOW SLAVE STATUS</code>, <code>CHANGE MASTER</code>), ולכן סקריפטים ישנים נשברים.</p>
<p>נחזור לחידות של יום חמישי. התקיעות היו redo log שהתמלא בפחות מדקה. ה-queries האיטיים היו טרנזקציה אחת שאף אחד לא סגר. וה-lag של אפס היה מספר שמודד משהו אחר. בכל המקרים MySQL ידע את התשובה, ורק היה צריך לשאול את המונה הנכון.</p>
<p>מה לזכור: pool גדול, שעה של redo, טרנזקציות קצרות, heartbeat בשביל ה-lag, ו-binlogs מחוץ לשרת. כדי לראות איך המנגנונים האלה נראים ב-databases אחרים, המשך לשיעור על <a href="#/lesson/db-storage-engines">storage engines</a>, ועל מה שאפליקציה צריכה לעשות עם קריאות לא עדכניות קרא בשיעור על <a href="#/lesson/db-replication">replication</a>.</p>`
      }
    }
  ],
  diagram: `client COMMIT
   |-> redo log (innodb_redo_log_capacity, fsync if flush_log_at_trx_commit=1)
   |-> binlog (ROW + GTID, fsync if sync_binlog=1) --> replicas (I/O thread -> relay log -> N applier workers)
   |-> buffer pool page changed (dirty) --> flushed later by page cleaners
   '-> old version -> undo log --> purge (history list length = backlog)

HA:  [Group Replication: P + 2 members, majority certifies] <- MySQL Router
 or  [source --semi-sync--> replica(s)] + failover manager + ProxySQL/DNS`,
  handsOn: [
    { cmd: "mysql -e \"SELECT count FROM information_schema.innodb_metrics WHERE name='trx_rseg_history_len';\"", what: { en: "Read the history list length (purge backlog).", he: "קריאת ה-history list length (ה-backlog של ה-purge)." } },
    { cmd: "mysql -e \"SELECT trx_id, trx_started, trx_mysql_thread_id FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5;\"", what: { en: "Find the oldest open transactions holding purge back.", he: "מציאת הטרנזקציות הפתוחות הכי ישנות שעוצרות את ה-purge." } },
    { cmd: "mysql -e \"SHOW REPLICA STATUS\\G\" | grep -E 'Running|Seconds_Behind|Gtid_Set|Last_.*Error'", what: { en: "Check replication threads, lag and the GTID gap between retrieved and executed.", he: "בדיקת ה-threads של ה-replication, ה-lag והפער ב-GTID בין מה שהתקבל למה שבוצע." } },
    { cmd: "pt-heartbeat --update -D percona --create-table -h primary & pt-heartbeat --monitor -D percona -h replica1", what: { en: "Measure true replication lag with a heartbeat row instead of Seconds_Behind_Source.", he: "מדידת replication lag אמיתי עם שורת heartbeat במקום Seconds_Behind_Source." } },
    { cmd: "xtrabackup --backup --target-dir=/backups/$(date +%F) --parallel=8 && xtrabackup --prepare --target-dir=/backups/$(date +%F)", what: { en: "Take and prepare a hot physical backup.", he: "לקיחת גיבוי פיזי חם והכנה שלו לשחזור." } }
  ],
  mnemonic: {
    en: "Pool big, redo for an hour, transactions short, ROW + GTID, don't trust the seconds, binlogs off the box.",
    he: "Pool גדול, redo לשעה, טרנזקציות קצרות, ROW ו-GTID, לא סומכים על השניות, binlogs מחוץ לשרת."
  },
  pitfalls: [
    { en: "Alerting only on Seconds_Behind_Source > N. It shows 0 while the I/O thread is far behind and NULL when replication is broken; alert on NULL and use a heartbeat.", he: "להתריע רק על Seconds_Behind_Source מעל N. הוא מראה 0 כשה-I/O thread מפגר מאוד, ו-NULL כשה-replication שבור; תתריע על NULL ותשתמש ב-heartbeat." },
    { en: "Running long mysqldump --single-transaction or reports on the primary, which blocks purge and lets the history list grow into the millions.", he: "להריץ mysqldump --single-transaction ארוך או דוחות על ה-primary, מה שחוסם את ה-purge ונותן ל-history list לגדול למיליונים." },
    { en: "Relying on semi-sync for zero data loss without watching for its silent fallback to async after rpl_semi_sync_source_timeout.", he: "לסמוך על semi-sync בשביל אפס איבוד data בלי לעקוב אחרי החזרה השקטה שלו ל-async אחרי rpl_semi_sync_source_timeout." },
    { en: "Upgrading clients and servers to 8.4 without checking authentication plugins: apps still using mysql_native_password can no longer log in.", he: "לשדרג לקוחות ושרתים ל-8.4 בלי לבדוק authentication plugins: אפליקציות שעדיין משתמשות ב-mysql_native_password כבר לא מצליחות להתחבר." }
  ],
  interview: [
    { q: { en: "(Junior) Why does InnoDB get 70% of RAM while PostgreSQL's shared_buffers starts at 25%?", he: "(Junior) למה InnoDB מקבל 70% מה-RAM, וה-shared_buffers של PostgreSQL מתחיל ב-25%?" },
      a: { en: "InnoDB uses O_DIRECT and does its own caching, so the OS page cache barely helps it; the buffer pool is the cache. PostgreSQL relies on the OS page cache as a second layer, so giving shared_buffers most of the RAM would double-cache and starve the OS.", he: "המנוע InnoDB משתמש ב-O_DIRECT ועושה caching בעצמו, אז ה-page cache של מערכת ההפעלה כמעט לא עוזר לו; ה-buffer pool הוא ה-cache. PostgreSQL נשען על ה-page cache של מערכת ההפעלה כשכבה שנייה, אז לתת ל-shared_buffers את רוב ה-RAM היה יוצר cache כפול ומרעיב את מערכת ההפעלה." } },
    { q: { en: "(Mid) Queries got slower across the board, no deploy, CPU is fine. SHOW ENGINE INNODB STATUS says History list length 6,000,000. What now?", he: "(Mid) queries הואטו בכל המערכת, בלי deploy, וה-CPU בסדר. SHOW ENGINE INNODB STATUS מראה History list length של 6,000,000. מה עכשיו?" },
      a: { en: "Purge is blocked by a long-open transaction, so reads walk long undo chains. Find it in information_schema.innodb_trx ordered by trx_started, map trx_mysql_thread_id to the processlist to see who it is, and kill it or ask the owner to stop it. Then watch HLL drop. Prevent it: move reports and dumps to replicas, max_execution_time, app transaction timeouts, and alerts on HLL and oldest transaction age.", he: "ה-purge חסום על ידי טרנזקציה שפתוחה הרבה זמן, ולכן קריאות הולכות על שרשראות undo ארוכות. מוצאים אותה ב-information_schema.innodb_trx לפי trx_started, ממפים את trx_mysql_thread_id ל-processlist כדי לראות של מי היא, והורגים אותה או מבקשים מהבעלים לעצור. אחר כך עוקבים שה-HLL יורד. מניעה: להעביר דוחות ו-dumps ל-replicas, max_execution_time, timeouts לטרנזקציות באפליקציה, והתראות על HLL ועל גיל הטרנזקציה הכי ישנה." } },
    { q: { en: "(Senior) Why can Seconds_Behind_Source show 0 while the replica is actually 5 minutes behind?", he: "(Senior) למה Seconds_Behind_Source יכול להראות 0 כשה-replica בעצם מפגר ב-5 דקות?" },
      a: { en: "It's computed from the event currently being applied versus the replica's clock. If the applier has applied everything it received and is idle, it reports 0, even if the I/O thread is slow to fetch (network, source overload). It also jumps when a big transaction starts. Compare Retrieved vs Executed GTID sets and the source's binlog position, and measure end-to-end lag with pt-heartbeat or the performance_schema applier timestamps.", he: "הוא מחושב לפי ה-event שמוחל כרגע מול השעון של ה-replica. אם ה-applier החיל את כל מה שקיבל והוא פנוי, הוא מדווח 0, גם אם ה-I/O thread איטי בהבאה (רשת, source עמוס). הוא גם קופץ כשטרנזקציה גדולה מתחילה. משווים את קבוצות ה-GTID של Retrieved מול Executed ואת מיקום ה-binlog ב-source, ומודדים lag מקצה לקצה עם pt-heartbeat או עם ה-timestamps של ה-applier ב-performance_schema." } },
    { q: { en: "(Senior) Group Replication or async + semi-sync with Orchestrator: how do you choose?", he: "(Senior) Group Replication או async עם semi-sync ו-Orchestrator: איך בוחרים?" },
      a: { en: "Group Replication/InnoDB Cluster: built-in consensus failover, no lost commits, Router handles routing, but every commit pays a group round trip, it's sensitive to network jitter and large transactions, and is limited to 9 members in one region (ClusterSet for DR). Async + semi-sync: lower write latency, any topology and cross-region replicas, but you own failover, fencing and routing, and semi-sync can fall back to async. Choose by write latency budget, team skill, topology needs, and whether a managed service already solves it.", he: "בצד של Group Replication/InnoDB Cluster: failover מובנה מבוסס קונצנזוס, בלי commits שהולכים לאיבוד, ו-Router מטפל בניתוב; אבל כל commit משלם סבב בקבוצה, זה רגיש לקפיצות ברשת ולטרנזקציות גדולות, ומוגבל ל-9 חברים ב-region אחד (ClusterSet בשביל DR). async עם semi-sync: latency כתיבה נמוך יותר, כל טופולוגיה ו-replicas בין regions, אבל ה-failover, ה-fencing והניתוב באחריותך, ו-semi-sync יכול לחזור ל-async. בוחרים לפי תקציב ה-latency לכתיבה, הכישורים של הצוות, צורכי הטופולוגיה, והאם שירות מנוהל כבר פותר את זה." } },
    { q: { en: "(Principal) You inherit 60 MySQL 8.0 servers after its end of life. What is your plan?", he: "(Principal) אתה יורש 60 שרתי MySQL 8.0 אחרי ה-end of life שלה. מה התוכנית שלך?" },
      a: { en: "Risk first: which are internet-facing or hold sensitive data, and what's the exposure without security patches (or the cost of extended support in the cloud). Target LTS, not an Innovation release: 8.4 first, because an LTS can't be skipped, and then 9.7. Inventory blockers: auth plugins (mysql_native_password), removed syntax and replication terminology in scripts and tools, changed InnoDB defaults, client library versions. Standardize the path: upgrade replicas first, test with production traffic replay (pt-upgrade or shadow reads), fail over to the upgraded replica, keep the old primary as a rollback replica briefly. Automate it, run waves, and set a yearly LTS cadence so this never becomes an emergency again.", he: "קודם סיכון: אילו מהם חשופים לאינטרנט או מחזיקים data רגיש, ומה החשיפה בלי תיקוני אבטחה (או העלות של extended support בענן). היעד הוא LTS, לא גרסת Innovation: קודם 8.4, כי אי אפשר לדלג על LTS, ואחר כך 9.7. מלאי של חסמים: authentication plugins (mysql_native_password), תחביר שהוסר ומונחי replication בסקריפטים ובכלים, ברירות מחדל של InnoDB שהשתנו, גרסאות של ספריות לקוח. מסלול אחיד: משדרגים קודם replicas, בודקים עם הרצה חוזרת של traffic מפרודקשן (pt-upgrade או shadow reads), עושים failover ל-replica המשודרג, ומשאירים את ה-primary הישן כ-replica ל-rollback לזמן קצר. עושים אוטומציה, מריצים בגלים, וקובעים קצב שנתי של LTS כדי שזה לא יהפוך שוב למצב חירום." } }
  ],
  quiz: [
    { q: { en: "What does a history list length of several million usually point to?", he: "על מה בדרך כלל מצביע history list length של כמה מיליונים?" },
      options: [
        { en: "The buffer pool is too large", he: "ה-buffer pool גדול מדי" },
        { en: "A long-running open transaction is blocking purge", he: "טרנזקציה פתוחה וארוכה חוסמת את ה-purge" },
        { en: "The binlog format is ROW", he: "פורמט ה-binlog הוא ROW" },
        { en: "Too many replicas", he: "יותר מדי replicas" }
      ], answer: 1,
      explain: { en: "Purge can't remove undo that an open snapshot might still need; find the oldest transaction in innodb_trx.", he: "ה-purge לא יכול למחוק undo ש-snapshot פתוח עוד עשוי להזדקק לו; מוצאים את הטרנזקציה הכי ישנה ב-innodb_trx." } },
    { q: { en: "Which pair of settings is needed so a committed transaction survives an OS crash and is in the binlog?", he: "איזה זוג הגדרות נדרש כדי שטרנזקציה שעשתה commit תשרוד crash של מערכת ההפעלה ותהיה ב-binlog?" },
      options: [
        { en: "innodb_flush_log_at_trx_commit = 2 and sync_binlog = 0", he: "innodb_flush_log_at_trx_commit = 2 ו-sync_binlog = 0" },
        { en: "innodb_flush_log_at_trx_commit = 1 and sync_binlog = 1", he: "innodb_flush_log_at_trx_commit = 1 ו-sync_binlog = 1" },
        { en: "innodb_dedicated_server = ON only", he: "רק innodb_dedicated_server = ON" },
        { en: "binlog_format = STATEMENT", he: "binlog_format = STATEMENT" }
      ], answer: 1,
      explain: { en: "Both logs must be fsynced at commit; 2/0 trade about a second of transactions for throughput.", he: "את שני הלוגים צריך לעשות fsync ב-commit; ההגדרות 2 ו-0 מחליפות בערך שנייה של טרנזקציות ב-throughput." } },
    { q: { en: "Seconds_Behind_Source shows NULL. What does it mean?", he: "Seconds_Behind_Source מראה NULL. מה זה אומר?" },
      options: [
        { en: "The replica is fully caught up", he: "ה-replica עדכני לגמרי" },
        { en: "Replication is not running (a thread stopped or errored)", he: "ה-replication לא רץ (thread נעצר או נכשל)" },
        { en: "Lag is under one second", he: "ה-lag מתחת לשנייה" },
        { en: "GTIDs are disabled", he: "GTID כבוי" }
      ], answer: 1,
      explain: { en: "NULL means the SQL/applier or I/O thread isn't running; check Last_IO_Error and Last_SQL_Error. Alerting only on high values misses it.", he: "NULL אומר שה-applier או ה-I/O thread לא רצים; בודקים Last_IO_Error ו-Last_SQL_Error. התראה רק על ערכים גבוהים מפספסת את זה." } },
    { q: { en: "Which MySQL line should most production fleets target in late 2026?", he: "לאיזה קו של MySQL רוב צי הפרודקשן צריך לכוון בסוף 2026?" },
      options: [
        { en: "8.0, because it's the most tested", he: "8.0, כי היא הכי בדוקה" },
        { en: "The newest Innovation release every quarter", he: "גרסת ה-Innovation החדשה ביותר כל רבעון" },
        { en: "An LTS release: 8.4, and then 9.7", he: "גרסת LTS: קודם 8.4, ואחריה 9.7" },
        { en: "5.7 with extended support", he: "5.7 עם extended support" }
      ], answer: 2,
      explain: { en: "8.0 reached end of life in April 2026; Innovation releases have short support and are meant for testing new features.", he: "8.0 הגיעה ל-end of life באפריל 2026; לגרסאות Innovation יש תמיכה קצרה, והן מיועדות לניסוי פיצ'רים חדשים." } }
  ],
  related: ["db-query-debugging", "db-restore-runbook", "db-replication", "staff-zero-downtime-migrations", "aws-rds-aurora", "db-storage-engines"]
});

INFRA.lessons.push({
  id: "dba-sql-server-essentials",
  track: "data",
  order: 104,
  icon: "🗄",
  level: 2,
  minutes: 17,
  title: { en: "SQL Server Essentials for Engineers", he: "מה שמהנדס חייב לדעת על SQL Server" },
  tldr: {
    en: "In SQL Server the transaction log only shrinks back when something lets it (in FULL recovery: log backups), so ask log_reuse_wait_desc before panicking; restores go full → diff → logs with NORECOVERY until the last; Always On availability groups copy databases to replicas while failover cluster instances share one disk; Query Store shows when a plan regressed and lets you force the good one; and waits (sys.dm_os_wait_stats) tell you where the time goes.",
    he: "ב-SQL Server ה-transaction log משתחרר לשימוש חוזר רק כשמשהו מאפשר את זה (ב-FULL recovery: גיבויי log), אז שואלים את log_reuse_wait_desc לפני שנבהלים; שחזור הולך full ← diff ← logs, עם NORECOVERY עד האחרון; Always On availability groups מעתיקים databases ל-replicas, בעוד ש-failover cluster instances חולקים דיסק אחד; Query Store מראה מתי plan נהיה גרוע ומאפשר לכפות את הטוב; וה-waits (ב-sys.dm_os_wait_stats) אומרים לך לאן הולך הזמן."
  },
  intro: {
    en: `<p>You're the infrastructure engineer, not the DBA, but the alert came to you: the log disk of the SQL Server is 95% full. One file, <code>orders_log.ldf</code>, has grown to 400 GB, while the database itself is only 60. The first answer on the internet says "switch to SIMPLE and shrink". Should you?</p>
<p>No, and the reason explains a lot of how SQL Server works. The log is what makes point-in-time restore possible, and it's what the replicas are fed from. Once that's clear, backups, high availability and the daily troubleshooting fall into place.</p>
<p>By the end you'll be able to find out why a log can't shrink, restore to an exact second, tell the two kinds of "Always On" apart, and find out why a query became slow without restarting anything.</p>`,
    he: `<p>אתה מהנדס התשתיות, לא ה-DBA, אבל ההתראה הגיעה אליך: דיסק ה-log של ה-SQL Server מלא ב-95%. קובץ אחד, <code>orders_log.ldf</code>, גדל ל-400 GB, למרות שה-database עצמו הוא רק 60. התשובה הראשונה באינטרנט אומרת "תעבור ל-SIMPLE ותעשה shrink". לעשות את זה?</p>
<p>לא, והסיבה מסבירה הרבה על איך SQL Server עובד. ה-log הוא מה שמאפשר שחזור לנקודת זמן, וממנו גם ה-replicas ניזונים. ברגע שזה ברור, הגיבויים, הזמינות הגבוהה והתחקור היומיומי מסתדרים במקום.</p>
<p>בסוף השיעור תדע לגלות למה log לא מצליח להתפנות, לשחזר לשנייה מדויקת, להבדיל בין שני הסוגים של "Always On", ולמצוא למה query נהיה איטי בלי לעשות restart לכלום.</p>`
  },
  analogy: {
    en: "The transaction log is a notebook on a ring binder. In SIMPLE mode, pages are torn out and reused as soon as they're written to the book (checkpoint). In FULL mode, a page may only be reused after a photocopy of it is filed away (a log backup). Forget to photocopy, and the binder keeps growing until it fills the shelf: the disk. Availability groups are a second office that receives a copy of every page as it's written; a failover cluster instance is the same office with a spare manager waiting in the hallway, sharing the same filing cabinet.",
    he: "ה-transaction log הוא מחברת בקלסר טבעות. במצב SIMPLE, דפים נתלשים וממוחזרים ברגע שהתוכן שלהם נכתב לספר (checkpoint). במצב FULL, מותר למחזר דף רק אחרי שעותק מצולם שלו נשמר בתיק (גיבוי log). שכחת לצלם, והקלסר ממשיך לגדול עד שהוא ממלא את המדף: הדיסק. availability groups הם משרד שני שמקבל עותק של כל דף ברגע שהוא נכתב; failover cluster instance הוא אותו משרד עם מנהל מחליף שמחכה במסדרון, ושניהם חולקים את אותו ארון תיוק."
  },
  sections: [
    {
      h: { en: "The 400 GB log: ask it why before you touch it", he: "ה-log של 400 GB: שואלים אותו למה לפני שנוגעים בו" },
      body: {
        en: `<p>Every SQL Server database has a data file (<code>.mdf</code>) and a transaction log (<code>.ldf</code>). Each change is written to the log first. The log is circular, so the space inside it is used again once nobody needs the old records. Who "needs" them depends on a setting of the database, the <strong>recovery model</strong>:</p>
<ul><li><strong>SIMPLE</strong>: the space is reusable after each checkpoint, when the changes are safely in the data file. There are no log backups, so there's no point-in-time restore. You can go back only to the last full or differential backup. That's fine for dev, staging and data you can rebuild.</li>
<li><strong>FULL</strong>: log records stay until a <strong>log backup</strong> copies them. This is what allows point-in-time restore, and availability groups require it. Without scheduled log backups, the log grows until the disk is full.</li>
<li><strong>BULK_LOGGED</strong>: like FULL, but bulk operations are logged minimally. It's rarely used, and it weakens PITR for those intervals.</li></ul>
<p>So a big log means that something is still waiting for the records. Don't guess what, the server knows. The column to read is the last one:</p>
<pre>SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;

name      recovery_model_desc  log_reuse_wait_desc
orders    FULL                 LOG_BACKUP            ← log backups not running
billing   FULL                 ACTIVE_TRANSACTION    ← one open transaction holds the log
crm       FULL                 AVAILABILITY_REPLICA  ← a secondary is behind / disconnected

SELECT * FROM sys.dm_db_log_space_usage;   -- used % of the current database's log</pre>
<p>Three databases, three different reasons, and each has its own fix. For <code>orders</code>, take a log backup and repair the schedule (every 5-15 minutes is common). For <code>billing</code>, find the open transaction with <code>DBCC OPENTRAN</code> and end it. For <code>crm</code>, fix the replica that fell behind.</p>
<p>Now the advice from the internet. Switching to SIMPLE does free the log, by <strong>throwing away</strong> the chain of log backups. From that moment there's no point-in-time restore until you go back to FULL and take a full or differential backup. If somebody deletes a table in between, there's nothing to do about it.</p>
<blockquote>⚠️ Production tip: size the log in advance, and set autogrowth to a fixed size (for example 8 GB, not 10%). Thousands of tiny growths create thousands of virtual log files (VLFs), which slow down recovery and AG failover. <code>SELECT COUNT(*) FROM sys.dm_db_log_info(DB_ID());</code> shows how many you have.</blockquote>
<p>We protected the backup chain. Let's see what it's good for.</p>`,
        he: `<p>לכל database ב-SQL Server יש קובץ data (<code>.mdf</code>) ו-transaction log (<code>.ldf</code>). כל שינוי נכתב קודם ל-log. ה-log מעגלי, אז המקום שבתוכו חוזר לשימוש כשאף אחד כבר לא צריך את הרשומות הישנות. מי "צריך" אותן תלוי בהגדרה של ה-database, שנקראת <strong>recovery model</strong>:</p>
<ul><li><strong>SIMPLE</strong>: המקום חוזר לשימוש אחרי כל checkpoint, כשהשינויים כבר בטוחים בקובץ ה-data. אין גיבויי log, ולכן אין שחזור לנקודת זמן. אפשר לחזור רק לגיבוי ה-full או ה-differential האחרון. זה מתאים ל-dev, ל-staging ול-data שאפשר לבנות מחדש.</li>
<li><strong>FULL</strong>: רשומות ה-log נשארות עד ש<strong>גיבוי log</strong> מעתיק אותן. זה מה שמאפשר שחזור לנקודת זמן, ו-availability groups דורשים את זה. בלי גיבויי log מתוזמנים, ה-log גדל עד שהדיסק מתמלא.</li>
<li><strong>BULK_LOGGED</strong>: כמו FULL, אבל פעולות bulk נרשמות באופן מינימלי. הוא נדיר בשימוש, ומחליש את ה-PITR במרווחים האלה.</li></ul>
<p>אז log גדול אומר שמשהו עוד מחכה לרשומות. לא מנחשים מה, השרת יודע. העמודה שקוראים היא האחרונה:</p>
<pre>SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;

name      recovery_model_desc  log_reuse_wait_desc
orders    FULL                 LOG_BACKUP            ← log backups not running
billing   FULL                 ACTIVE_TRANSACTION    ← one open transaction holds the log
crm       FULL                 AVAILABILITY_REPLICA  ← a secondary is behind / disconnected

SELECT * FROM sys.dm_db_log_space_usage;   -- used % of the current database's log</pre>
<p>שלושה databases, שלוש סיבות שונות, ולכל אחת תיקון משלה. ל-<code>orders</code> לוקחים גיבוי log ומתקנים את התזמון (נפוץ להריץ כל 5 עד 15 דקות). ב-<code>billing</code> מוצאים את הטרנזקציה הפתוחה עם <code>DBCC OPENTRAN</code> ומסיימים אותה. ב-<code>crm</code> מתקנים את ה-replica שפיגר.</p>
<p>ועכשיו העצה מהאינטרנט. מעבר ל-SIMPLE באמת מפנה את ה-log, על ידי זה שהוא <strong>זורק</strong> את שרשרת גיבויי ה-log. מהרגע הזה אין שחזור לנקודת זמן, עד שחוזרים ל-FULL ולוקחים גיבוי full או differential. אם מישהו מוחק טבלה בינתיים, אין מה לעשות.</p>
<blockquote>⚠️ טיפ לפרודקשן: הקצה ל-log גודל מראש, וקבע autogrowth בגודל קבוע (למשל 8 GB, לא 10%). אלפי הגדלות קטנות יוצרות אלפי virtual log files (VLFs), והם מאטים recovery ו-failover של AG. הפקודה <code>SELECT COUNT(*) FROM sys.dm_db_log_info(DB_ID());</code> מראה כמה יש לך.</blockquote>
<p>שמרנו על שרשרת הגיבויים. בוא נראה בשביל מה היא טובה.</p>`
      }
    },
    {
      h: { en: "Restoring to 14:31:59, one second before the mistake", he: "שחזור ל-14:31:59, שנייה לפני הטעות" },
      body: {
        en: `<p>Three kinds of backup join into a chain: <strong>full</strong> (everything), <strong>differential</strong> (what changed since the last full) and <strong>log</strong> (the log records since the last log backup). A typical schedule is a full weekly, a differential nightly and a log every 15 minutes, all <code>WITH CHECKSUM, COMPRESSION</code> and all to storage outside the server. Backing up to a URL works with Azure Blob, and since SQL Server 2022 also with S3-compatible storage.</p>
<p>Say somebody ran a <code>DELETE</code> without a <code>WHERE</code> at 14:32. In the restore below, follow one word from line to line, <code>NORECOVERY</code>:</p>
<pre>BACKUP DATABASE orders TO URL = 'https://acmebk.blob.core.windows.net/sql/orders_full.bak'
  WITH COMPRESSION, CHECKSUM;
BACKUP LOG orders TO DISK = N'\\\\bk01\\sql\\orders_log_1415.trn' WITH COMPRESSION, CHECKSUM;

-- restore to 14:31:59, just before someone ran DELETE without WHERE
RESTORE DATABASE orders_restore FROM DISK = '…orders_full.bak'
  WITH MOVE 'orders' TO 'D:\\data\\orders_r.mdf', MOVE 'orders_log' TO 'L:\\log\\orders_r.ldf',
  NORECOVERY;                                    -- stay in "restoring", more to come
RESTORE DATABASE orders_restore FROM DISK = '…orders_diff.bak' WITH NORECOVERY;
RESTORE LOG orders_restore FROM DISK = '…orders_log_1415.trn' WITH NORECOVERY;
RESTORE LOG orders_restore FROM DISK = '…orders_log_1430.trn'
  WITH STOPAT = '2026-12-18T14:31:59', RECOVERY;  -- only the last one brings it online</pre>
<p>Every step except the last says <code>NORECOVERY</code>, meaning "stay in the restoring state, more is coming". The last one says <code>RECOVERY</code>, and with <code>STOPAT</code> it stops at the chosen second and brings the database online. After <code>RECOVERY</code> you can't add more backups, so running it too early means starting again from the full.</p>
<p>Two habits save data here. If the original database still exists but is damaged, first take a <strong>tail-log backup</strong> (<code>BACKUP LOG … WITH NORECOVERY</code>), which holds the last minutes that no scheduled backup has caught. And restore next to the original, under a new name as in the sample, then copy back the missing rows instead of overwriting production. Run <code>RESTORE VERIFYONLY</code> daily, and a real restore regularly, as in <a href="#/lesson/db-restore-runbook">the restore runbook</a>.</p>
<blockquote>💡 Real world: <code>msdb.dbo.backupset</code> holds the history of every backup. "When was the last successful log backup of each FULL database?" is one query, and it should be an alert. It would have caught our 400 GB log weeks ago.</blockquote>
<p>A restore takes time, and during that time the application is down. For a server that must not be down that long, you need a second copy that's already running.</p>`,
        he: `<p>שלושה סוגי גיבוי מתחברים לשרשרת: <strong>full</strong> (הכול), <strong>differential</strong> (מה שהשתנה מאז ה-full האחרון) ו-<strong>log</strong> (רשומות ה-log מאז גיבוי ה-log הקודם). לוח זמנים טיפוסי הוא full פעם בשבוע, differential כל לילה ו-log כל 15 דקות, כולם עם <code>WITH CHECKSUM, COMPRESSION</code>, וכולם לאחסון שמחוץ לשרת. גיבוי ל-URL עובד עם Azure Blob, ומגרסה 2022 גם עם אחסון תואם S3.</p>
<p>נניח שמישהו הריץ <code>DELETE</code> בלי <code>WHERE</code> בשעה 14:32. בשחזור הבא, עקוב משורה לשורה אחרי מילה אחת, <code>NORECOVERY</code>:</p>
<pre>BACKUP DATABASE orders TO URL = 'https://acmebk.blob.core.windows.net/sql/orders_full.bak'
  WITH COMPRESSION, CHECKSUM;
BACKUP LOG orders TO DISK = N'\\\\bk01\\sql\\orders_log_1415.trn' WITH COMPRESSION, CHECKSUM;

-- restore to 14:31:59, just before someone ran DELETE without WHERE
RESTORE DATABASE orders_restore FROM DISK = '…orders_full.bak'
  WITH MOVE 'orders' TO 'D:\\data\\orders_r.mdf', MOVE 'orders_log' TO 'L:\\log\\orders_r.ldf',
  NORECOVERY;                                    -- stay in "restoring", more to come
RESTORE DATABASE orders_restore FROM DISK = '…orders_diff.bak' WITH NORECOVERY;
RESTORE LOG orders_restore FROM DISK = '…orders_log_1415.trn' WITH NORECOVERY;
RESTORE LOG orders_restore FROM DISK = '…orders_log_1430.trn'
  WITH STOPAT = '2026-12-18T14:31:59', RECOVERY;  -- only the last one brings it online</pre>
<p>בכל שלב חוץ מהאחרון כתוב <code>NORECOVERY</code>, כלומר "תישאר במצב שחזור, יש עוד". באחרון כתוב <code>RECOVERY</code>, ובעזרת <code>STOPAT</code> הוא עוצר בשנייה שבחרת ומעלה את ה-database לאוויר. אחרי <code>RECOVERY</code> אי אפשר להוסיף עוד גיבויים, ולכן מי שמריץ אותו מוקדם מדי מתחיל שוב מה-full.</p>
<p>שני הרגלים מצילים כאן data. אם ה-database המקורי עדיין קיים אבל פגוע, לוקחים קודם <strong>tail-log backup</strong> (<code>BACKUP LOG … WITH NORECOVERY</code>), שמחזיק את הדקות האחרונות שאף גיבוי מתוזמן לא תפס. ומשחזרים ליד המקורי, בשם חדש כמו בדוגמה, ואז מעתיקים חזרה את השורות החסרות במקום לדרוס את הפרודקשן. מריצים <code>RESTORE VERIFYONLY</code> כל יום, ושחזור אמיתי באופן קבוע, כמו בשיעור על <a href="#/lesson/db-restore-runbook">ה-runbook לשחזור</a>.</p>
<blockquote>💡 מהשטח: הטבלה <code>msdb.dbo.backupset</code> מחזיקה את ההיסטוריה של כל גיבוי. "מתי היה גיבוי ה-log המוצלח האחרון של כל database במצב FULL?" זה query אחד, והוא צריך להיות התראה. היא הייתה תופסת את ה-log של 400 GB שלנו לפני שבועות.</blockquote>
<p>שחזור לוקח זמן, ובזמן הזה האפליקציה למטה. לשרת שאסור לו להיות למטה כל כך הרבה צריך עותק שני שכבר רץ.</p>`
      }
    },
    {
      h: { en: "Two different things called \"Always On\"", he: "שני דברים שונים שנקראים \"Always On\"" },
      body: {
        en: `<p>SQL Server has two ways to do it, and both carry the name "Always On", which confuses everyone. An <strong>availability group</strong> keeps separate copies of chosen databases. A <strong>failover cluster instance</strong> keeps one copy, with a second server ready to take it over. Read the "Copies of data" row first, because the rest follows from it:</p>
<table><tr><th></th><th>Availability group (AG)</th><th>Failover cluster instance (FCI)</th></tr>
<tr><td>Unit</td><td>A group of databases</td><td>The whole instance (logins, jobs, all DBs)</td></tr>
<tr><td>Copies of data</td><td>One per replica (log is shipped and replayed)</td><td>One, on shared storage (SAN, S2D, shared disk)</td></tr>
<tr><td>Protects against</td><td>Server loss, storage loss, site loss (with async DR replica)</td><td>Server/OS loss only; the disk is a single point of failure</td></tr>
<tr><td>Readable secondaries</td><td>Yes (reports, backups, DBCC on secondaries)</td><td>No</td></tr>
<tr><td>Client endpoint</td><td>AG listener (a virtual name and IP)</td><td>The FCI's virtual network name</td></tr></table>
<p>With one shared disk, an FCI survives the death of a server but not of the storage. An AG survives both. It also gives you readable secondaries, so it's the usual choice for a new system.</p>
<p>Each AG replica works in one of two modes. In <strong>synchronous commit</strong> the primary waits until the secondary has written the log to its disk. Nothing is lost, failover can be automatic, and every commit pays the round trip, so keep these replicas within a region. In <strong>asynchronous commit</strong> nobody waits. That suits a DR replica in another region, where failover is manual and may lose data. You can have up to 9 replicas (1 primary and 8 secondaries), and since SQL Server 2019 up to 5 of them synchronous.</p>
<p>Underneath runs Windows Server Failover Clustering, or Pacemaker on Linux. Standard edition has only <strong>Basic AGs</strong>: 2 replicas, 1 database in each group, and a secondary you can't read from.</p>
<p>An AG copies databases, not the server around them. It <strong>doesn't</strong> copy logins, SQL Agent jobs, linked servers, or anything else in <code>master</code> and <code>msdb</code>. That's why apps fail with "login failed" after a perfect failover: a login with the same name exists on the new server, but its internal id, the SID, is different. Create the logins with the same SIDs on every replica, or use <strong>contained AGs</strong> (SQL Server 2022), which carry a master and msdb of their own.</p>
<blockquote>💡 Real world: point connection strings at the listener with <code>MultiSubnetFailover=True</code>. Add <code>ApplicationIntent=ReadOnly</code> for reports, and read-only routing sends them to a readable secondary.</blockquote>
<p>Now the server stays up. It can still be slow, though, and the most confusing kind of slow is a query that was fast yesterday.</p>`,
        he: `<p>ל-SQL Server יש שתי דרכים לעשות את זה, ולשתיהן קוראים "Always On", וזה מבלבל את כולם. <strong>availability group</strong> מחזיק עותקים נפרדים של databases שבחרת. <strong>failover cluster instance</strong> מחזיק עותק אחד, ושרת שני שמוכן לקחת אותו. קרא קודם את השורה "עותקי data", כי כל השאר נובע ממנה:</p>
<table><tr><th></th><th>Availability group (AG)</th><th>Failover cluster instance (FCI)</th></tr>
<tr><td>היחידה</td><td>קבוצה של databases</td><td>ה-instance כולו (logins, jobs, כל ה-databases)</td></tr>
<tr><td>עותקי data</td><td>אחד לכל replica (ה-log נשלח ומורץ מחדש)</td><td>אחד, על אחסון משותף (SAN, S2D, דיסק משותף)</td></tr>
<tr><td>מגן מפני</td><td>אובדן שרת, אובדן אחסון, אובדן אתר (עם replica אסינכרוני ל-DR)</td><td>רק אובדן שרת או מערכת הפעלה; הדיסק הוא single point of failure</td></tr>
<tr><td>Secondaries קריאים</td><td>כן (דוחות, גיבויים, DBCC על ה-secondaries)</td><td>לא</td></tr>
<tr><td>נקודת חיבור ללקוח</td><td>AG listener (שם ו-IP וירטואליים)</td><td>ה-virtual network name של ה-FCI</td></tr></table>
<p>עם דיסק משותף אחד, FCI שורד מוות של שרת אבל לא של האחסון. AG שורד את שניהם. הוא גם נותן secondaries שאפשר לקרוא מהם, ולכן הוא הבחירה הרגילה למערכת חדשה.</p>
<p>כל replica של AG עובד באחד משני מצבים. ב-<strong>synchronous commit</strong> ה-primary מחכה עד שה-secondary כתב את ה-log לדיסק שלו. שום דבר לא הולך לאיבוד, ה-failover יכול להיות אוטומטי, וכל commit משלם את הסבב, ולכן משאירים את ה-replicas האלה בתוך region אחד. ב-<strong>asynchronous commit</strong> אף אחד לא מחכה. זה מתאים ל-replica של DR ב-region אחר, שם ה-failover ידני ויכול לאבד data. אפשר להחזיק עד 9 replicas (primary אחד ועוד 8 secondaries), ומגרסה 2019 עד 5 מהם סינכרוניים.</p>
<p>מתחת לזה רץ Windows Server Failover Clustering, או Pacemaker ב-Linux. ב-Standard edition יש רק <strong>Basic AGs</strong>: שני replicas, database אחד בכל קבוצה, ו-secondary שאי אפשר לקרוא ממנו.</p>
<p>AG מעתיק databases, לא את השרת שמסביבם. הוא <strong>לא</strong> מעתיק logins, SQL Agent jobs, linked servers, או כל דבר אחר שנמצא ב-<code>master</code> וב-<code>msdb</code>. לכן אפליקציות נכשלות עם "login failed" אחרי failover מושלם: בשרת החדש קיים login עם אותו שם, אבל המזהה הפנימי שלו, ה-SID, שונה. יוצרים את ה-logins עם אותו SID בכל replica, או משתמשים ב-<strong>contained AGs</strong> (מגרסה 2022), שמחזיקים master ו-msdb משלהם.</p>
<blockquote>💡 מהשטח: מכוונים את ה-connection strings ל-listener עם <code>MultiSubnetFailover=True</code>. לדוחות מוסיפים <code>ApplicationIntent=ReadOnly</code>, ואז read-only routing שולח אותם ל-secondary קריא.</blockquote>
<p>עכשיו השרת נשאר למעלה. הוא עדיין יכול להיות איטי, והסוג המבלבל ביותר של איטיות הוא query שאתמול היה מהיר.</p>`
      }
    },
    {
      h: { en: "Fast yesterday, slow today: plans, sniffing and Query Store", he: "אתמול מהיר, היום איטי: plans, sniffing ו-Query Store" },
      body: {
        en: `<p>The first time SQL Server sees a query or a procedure, it compiles a plan for it, using the <strong>parameter values of that first call</strong>, and keeps the plan in a cache. This is <strong>parameter sniffing</strong>. It's usually great, and terrible when the data is skewed. If the first call was for a customer with 3 orders, the cached plan uses nested loops and key lookups. The next call, for a customer with 3 million orders, runs that same plan for minutes.</p>
<p>So the query didn't change, the plan did. To prove it you need a history of plans, and that's what <strong>Query Store</strong> is: a flight recorder inside the database, which keeps every query's plans and run times per time interval. It survives restarts and failovers. It's on by default for new databases since SQL Server 2022 and in Azure SQL. The query below lists the queries that have more than one plan. Compare <code>avg_ms</code> between rows with the same <code>query_id</code>:</p>
<pre>ALTER DATABASE orders SET QUERY_STORE = ON (OPERATION_MODE = READ_WRITE);

-- queries with more than one plan, and how each plan performs
SELECT q.query_id, p.plan_id, rs.count_executions,
       rs.avg_duration/1000 AS avg_ms, rs.last_execution_time
FROM sys.query_store_query q
JOIN sys.query_store_plan p          ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats rs ON rs.plan_id = p.plan_id
WHERE q.query_id IN (SELECT query_id FROM sys.query_store_plan
                     GROUP BY query_id HAVING COUNT(*) &gt; 1)
ORDER BY q.query_id, rs.avg_duration DESC;

-- pin the good plan (a stopgap you must revisit)
EXEC sp_query_store_force_plan @query_id = 4711, @plan_id = 902;</pre>
<p>If one plan is much slower than the other, you've found the regression. The last line forces the good one, at once and reversibly. It's first aid, though, so come back to it.</p>
<p>For the lasting fix, choose by the kind of query. <code>OPTION (RECOMPILE)</code> compiles on every call, which suits rare and expensive queries. <code>OPTIMIZE FOR (@id UNKNOWN)</code> asks for an average plan. You can split the procedure into a path for small customers and one for huge ones. And SQL Server 2022 at compatibility level 160 has <strong>Parameter Sensitive Plan optimization</strong>, which keeps several plans per query for different ranges of values. Enterprise and Azure SQL can also go back to the last good plan by themselves, with <strong>automatic plan correction</strong> (<code>FORCE_LAST_GOOD_PLAN</code>).</p>
<blockquote>⚠️ Production tip: "it was slow, we restarted SQL Server, now it's fast" is usually parameter sniffing. The restart cleared the plan cache, and the next first call happened to bring a good value. It also emptied the buffer pool for everyone. Look at Query Store instead.</blockquote>
<p>That works when you know which query is slow. Often all you hear is "the server is slow".</p>`,
        he: `<p>בפעם הראשונה ש-SQL Server רואה query או procedure, הוא מקמפל לו plan לפי <strong>ערכי הפרמטרים של הקריאה הראשונה</strong>, ושומר את ה-plan ב-cache. לזה קוראים <strong>parameter sniffing</strong>. בדרך כלל זה מצוין, וזה נורא כשה-data לא אחיד. אם הקריאה הראשונה הייתה ללקוח עם 3 הזמנות, ה-plan השמור משתמש ב-nested loops וב-key lookups. הקריאה הבאה, ללקוח עם 3 מיליון הזמנות, מריצה את אותו plan במשך דקות.</p>
<p>כלומר ה-query לא השתנה, ה-plan השתנה. כדי להוכיח את זה צריך היסטוריה של plans, וזה בדיוק <strong>Query Store</strong>: קופסה שחורה בתוך ה-database, ששומרת לכל query את ה-plans ואת זמני הריצה שלו לפי מרווחי זמן. היא שורדת restarts ו-failovers. היא פעילה כברירת מחדל ב-databases חדשים מאז SQL Server 2022, וגם ב-Azure SQL. ה-query הבא מציג את מי שיש לו יותר מ-plan אחד. השווה את <code>avg_ms</code> בין שורות עם אותו <code>query_id</code>:</p>
<pre>ALTER DATABASE orders SET QUERY_STORE = ON (OPERATION_MODE = READ_WRITE);

-- queries with more than one plan, and how each plan performs
SELECT q.query_id, p.plan_id, rs.count_executions,
       rs.avg_duration/1000 AS avg_ms, rs.last_execution_time
FROM sys.query_store_query q
JOIN sys.query_store_plan p          ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats rs ON rs.plan_id = p.plan_id
WHERE q.query_id IN (SELECT query_id FROM sys.query_store_plan
                     GROUP BY query_id HAVING COUNT(*) &gt; 1)
ORDER BY q.query_id, rs.avg_duration DESC;

-- pin the good plan (a stopgap you must revisit)
EXEC sp_query_store_force_plan @query_id = 4711, @plan_id = 902;</pre>
<p>אם plan אחד איטי בהרבה מהשני, מצאת את הרגרסיה. השורה האחרונה כופה את הטוב, מיד ובאופן הפיך. אבל זו עזרה ראשונה, אז חוזרים לטפל בזה.</p>
<p>את התיקון הקבוע בוחרים לפי סוג ה-query. <code>OPTION (RECOMPILE)</code> מקמפל בכל קריאה, וזה מתאים ל-queries נדירים ויקרים. <code>OPTIMIZE FOR (@id UNKNOWN)</code> מבקש plan ממוצע. אפשר לפצל את ה-procedure למסלול אחד ללקוחות קטנים ואחד לענקיים. ול-SQL Server 2022 ברמת תאימות 160 יש <strong>Parameter Sensitive Plan optimization</strong>, ששומר כמה plans לכל query לטווחים שונים של ערכים. Enterprise ו-Azure SQL יודעים גם לחזור לבד ל-plan הטוב האחרון, עם <strong>automatic plan correction</strong> (<code>FORCE_LAST_GOOD_PLAN</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: "היה איטי, עשינו restart ל-SQL Server, ועכשיו מהיר" הוא בדרך כלל parameter sniffing. ה-restart ניקה את ה-plan cache, והקריאה הראשונה הבאה הביאה במקרה ערך טוב. הוא גם רוקן את ה-buffer pool לכולם. במקום זה תסתכל ב-Query Store.</blockquote>
<p>זה עובד כשיודעים איזה query איטי. הרבה פעמים כל מה ששומעים הוא "השרת איטי".</p>`
      }
    },
    {
      h: { en: "\"The server is slow\": ask what everyone is waiting for", he: "\"השרת איטי\": שואלים למה כולם מחכים" },
      body: {
        en: `<p>SQL Server records what every session waits for, so you can ask it. These views of its internal state are called DMVs, and two of them answer most "it's slow" questions. The first query shows this moment, the second shows everything since the last restart:</p>
<pre>-- right now: who runs, who waits, who blocks
SELECT r.session_id, r.status, r.wait_type, r.wait_time, r.blocking_session_id,
       r.cpu_time, r.logical_reads, SUBSTRING(t.text, 1, 80) AS sql
FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE r.session_id &gt; 50;

-- since restart: where the server's time goes (filter the benign waits)
SELECT TOP 8 wait_type, wait_time_ms/1000 AS wait_s, waiting_tasks_count
FROM sys.dm_os_wait_stats
WHERE wait_type NOT LIKE 'SLEEP%' AND wait_type NOT IN
  ('BROKER_TASK_STOP','XE_TIMER_EVENT','REQUEST_FOR_DEADLOCK_SEARCH','LAZYWRITER_SLEEP',
   'SQLTRACE_INCREMENTAL_FLUSH_SLEEP','HADR_FILESTREAM_IOMGR_IOCOMPLETION','DIRTY_PAGE_POLL')
ORDER BY wait_time_ms DESC;</pre>
<p>In the first result start from <code>blocking_session_id</code>: many rows that point at one session mean that it is the problem. In the second, look at the top two or three wait types, and translate them with this table:</p>
<table><tr><th>Wait</th><th>Means</th></tr>
<tr><td>PAGEIOLATCH_SH</td><td>Reading data pages from disk: missing index, or memory too small</td></tr>
<tr><td>WRITELOG</td><td>Log flush is slow: log disk latency, or many tiny commits</td></tr>
<tr><td>LCK_M_*</td><td>Blocking: follow <code>blocking_session_id</code> to the head blocker</td></tr>
<tr><td>CXPACKET / CXCONSUMER</td><td>Parallelism; check MAXDOP and cost threshold</td></tr>
<tr><td>RESOURCE_SEMAPHORE</td><td>Queries waiting for memory grants (big sorts/hashes)</td></tr>
<tr><td>HADR_SYNC_COMMIT</td><td>Waiting for a synchronous AG secondary</td></tr></table>
<p>How workers and schedulers produce these waits is explained in <a href="#/lesson/db-workers-threads-pools">workers inside databases</a>. One resource deserves a check of its own. <strong>tempdb</strong> is shared by the whole instance, and holds temporary tables, sorts that spill, and row versions for snapshot isolation. Give it several data files of equal size (one per core up to 8 is the usual start, and setup does it for you) on fast local storage, and watch it on servers that use <code>READ_COMMITTED_SNAPSHOT</code>.</p>
<p>And one habit deserves to be dropped: <strong>"rebuild every index at night when fragmentation &gt; 30%"</strong>. The rule comes from spinning disks. On SSD and SAN storage logical fragmentation rarely matters, while nightly rebuilds burn log, I/O and AG bandwidth. Microsoft's current guidance is to measure the benefit. What usually helps more is <strong>up-to-date statistics</strong> (<code>UPDATE STATISTICS</code>, or the statistics part of your maintenance scripts), and attention to page density after large deletes, which leave many half-empty pages.</p>
<p>So far we've assumed that the server is yours, with its disks and its files. In the cloud that isn't always true.</p>`,
        he: `<p>SQL Server רושם למה כל session מחכה, אז אפשר לשאול אותו. ל-views האלה של המצב הפנימי קוראים DMVs, ושניים מהם עונים על רוב שאלות ה"זה איטי". ה-query הראשון מראה את הרגע הזה, והשני את כל מה שקרה מאז ה-restart האחרון:</p>
<pre>-- right now: who runs, who waits, who blocks
SELECT r.session_id, r.status, r.wait_type, r.wait_time, r.blocking_session_id,
       r.cpu_time, r.logical_reads, SUBSTRING(t.text, 1, 80) AS sql
FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE r.session_id &gt; 50;

-- since restart: where the server's time goes (filter the benign waits)
SELECT TOP 8 wait_type, wait_time_ms/1000 AS wait_s, waiting_tasks_count
FROM sys.dm_os_wait_stats
WHERE wait_type NOT LIKE 'SLEEP%' AND wait_type NOT IN
  ('BROKER_TASK_STOP','XE_TIMER_EVENT','REQUEST_FOR_DEADLOCK_SEARCH','LAZYWRITER_SLEEP',
   'SQLTRACE_INCREMENTAL_FLUSH_SLEEP','HADR_FILESTREAM_IOMGR_IOCOMPLETION','DIRTY_PAGE_POLL')
ORDER BY wait_time_ms DESC;</pre>
<p>בתוצאה הראשונה מתחילים מ-<code>blocking_session_id</code>: הרבה שורות שמצביעות על session אחד אומרות שהוא הבעיה. בשנייה מסתכלים על שניים או שלושה סוגי ה-wait הראשונים, ומתרגמים אותם עם הטבלה הזאת:</p>
<table><tr><th>Wait</th><th>משמעות</th></tr>
<tr><td>PAGEIOLATCH_SH</td><td>קריאת דפי data מהדיסק: index חסר, או זיכרון קטן מדי</td></tr>
<tr><td>WRITELOG</td><td>כתיבת ה-log איטית: latency בדיסק של ה-log, או הרבה commits קטנטנים</td></tr>
<tr><td>LCK_M_*</td><td>חסימה: הולכים אחרי <code>blocking_session_id</code> עד החוסם הראשי</td></tr>
<tr><td>CXPACKET / CXCONSUMER</td><td>מקביליות; בודקים MAXDOP ואת ה-cost threshold</td></tr>
<tr><td>RESOURCE_SEMAPHORE</td><td>queries שמחכים להקצאת זיכרון (sorts או hashes גדולים)</td></tr>
<tr><td>HADR_SYNC_COMMIT</td><td>המתנה ל-secondary סינכרוני של AG</td></tr></table>
<p>איך workers ו-schedulers יוצרים את ההמתנות האלה מוסבר בשיעור על <a href="#/lesson/db-workers-threads-pools">workers בתוך databases</a>. למשאב אחד מגיעה בדיקה משלו. <strong>tempdb</strong> משותף לכל ה-instance, ומחזיק טבלאות זמניות, sorts שגולשים, וגרסאות שורות בשביל snapshot isolation. תן לו כמה קובצי data בגודל שווה (קובץ לכל ליבה, עד 8, זו נקודת ההתחלה הרגילה, וההתקנה עושה את זה בשבילך) על אחסון מקומי מהיר, ועקוב אחריו בשרתים שמשתמשים ב-<code>READ_COMMITTED_SNAPSHOT</code>.</p>
<p>ומהרגל אחד כדאי להיפטר: <strong>"לעשות rebuild לכל index בלילה כשה-fragmentation מעל 30%"</strong>. הכלל הזה מגיע מדיסקים מסתובבים. על SSD ועל אחסון SAN, fragmentation לוגי כמעט לא משנה, ו-rebuild כל לילה שורף log, I/O ורוחב פס של ה-AG. ההנחיה העדכנית של Microsoft היא למדוד את התועלת. מה שעוזר בדרך כלל יותר הוא <strong>סטטיסטיקות עדכניות</strong> (<code>UPDATE STATISTICS</code>, או החלק של הסטטיסטיקות בסקריפטי התחזוקה), ותשומת לב לצפיפות הדפים אחרי מחיקות גדולות, שמשאירות הרבה דפים חצי ריקים.</p>
<p>עד עכשיו הנחנו שהשרת שלך, עם הדיסקים והקבצים שלו. בענן זה לא תמיד נכון.</p>`
      }
    },
    {
      h: { en: "Which \"SQL Server\" do you get in the cloud?", he: "איזה \"SQL Server\" מקבלים בענן?" },
      body: {
        en: `<p>In the cloud the name can mean four different products. The more the provider manages, the fewer of the things in this lesson are in your hands. The third column is the one that decides:</p>
<table><tr><th>Option</th><th>What you get</th><th>Watch out for</th></tr>
<tr><td>Azure SQL Database</td><td>A database, not a server. Backups, HA and patching are managed (Business Critical uses an AG inside); PITR 1-35 days; Hyperscale for very large DBs</td><td>No SQL Agent (use elastic jobs), no cross-database queries, some features missing; always on the latest engine</td></tr>
<tr><td>Azure SQL Managed Instance</td><td>A near-complete instance: SQL Agent, cross-DB queries, CLR, Service Broker</td><td>VNet deployment, slower scaling operations; best for lift-and-shift</td></tr>
<tr><td>Amazon RDS for SQL Server</td><td>Managed instance on AWS; Multi-AZ uses AGs, mirroring or block-level replication; automated backups + PITR</td><td>No sysadmin; native .bak backup/restore through stored procedures (<code>msdb.dbo.rds_backup_database</code>) to S3</td></tr>
<tr><td>SQL Server on a VM</td><td>Full control, any feature, your patching and HA</td><td>Licensing cost (per core; Enterprise is about 4× Standard) dominates the bill</td></tr></table>
<p>A new application with one database fits Azure SQL Database. An old system full of SQL Agent jobs and cross-database queries fits Managed Instance, because less has to be rewritten. A company that lives on AWS looks at RDS first, and a VM is for what doesn't fit anywhere else.</p>
<p>If you manage the version yourself, know the calendar. SQL Server 2025 is the current one (released November 2025). 2016 left extended support in July 2026, and 2017 follows in October 2027. Upgrade in two steps. First move to the new version with the old compatibility level, and compare Query Store before and after. Then raise the compatibility level as a separate step, which you can reverse.</p>
<blockquote>💡 Real world: licensing drives architecture in SQL Server shops. A readable AG secondary that serves reports needs a license. A passive secondary that waits only for failover usually doesn't, with Software Assurance. Ask the licensing question before you design the topology.</blockquote>
<p>And our full disk? <code>log_reuse_wait_desc</code> said <code>LOG_BACKUP</code>. The backup job had stopped weeks ago and nobody got an alert. You ran a log backup, repaired the job, and only then shrank the file once, to a sensible fixed size. The chain is intact, and you can still go back to any second since.</p>
<p>What to remember: SQL Server almost always knows the reason, so ask before you act. Ask the log what it waits for, ask the sessions what they wait for, and ask Query Store what changed. Continue with <a href="#/lesson/db-backups">database backups</a> to turn the chain into a policy, or with <a href="#/lesson/db-query-debugging">debugging slow queries</a> to go deeper into plans and locks.</p>`,
        he: `<p>בענן השם הזה יכול להיות ארבעה מוצרים שונים. ככל שהספק מנהל יותר, פחות דברים מהשיעור הזה נמצאים בידיים שלך. העמודה השלישית היא שמחליטה:</p>
<table><tr><th>אפשרות</th><th>מה מקבלים</th><th>למה לשים לב</th></tr>
<tr><td>Azure SQL Database</td><td>database, לא שרת. גיבויים, HA ועדכונים מנוהלים (Business Critical משתמש ב-AG בפנים); PITR של 1 עד 35 ימים; Hyperscale ל-databases ענקיים</td><td>אין SQL Agent (משתמשים ב-elastic jobs), אין queries בין databases, חלק מהפיצ'רים חסרים; תמיד על ה-engine העדכני</td></tr>
<tr><td>Azure SQL Managed Instance</td><td>instance כמעט מלא: SQL Agent, queries בין databases, CLR, Service Broker</td><td>פריסה בתוך VNet, פעולות scaling איטיות; הכי מתאים ל-lift-and-shift</td></tr>
<tr><td>Amazon RDS for SQL Server</td><td>instance מנוהל ב-AWS; Multi-AZ משתמש ב-AGs, ב-mirroring או בשכפול ברמת הבלוק; גיבויים אוטומטיים ו-PITR</td><td>אין sysadmin; גיבוי ושחזור של קובצי .bak דרך stored procedures (<code>msdb.dbo.rds_backup_database</code>) אל S3</td></tr>
<tr><td>SQL Server על VM</td><td>שליטה מלאה, כל פיצ'ר, העדכונים וה-HA באחריותך</td><td>עלות הרישוי (לפי ליבה; Enterprise בערך פי 4 מ-Standard) שולטת בחשבון</td></tr></table>
<p>אפליקציה חדשה עם database אחד מתאימה ל-Azure SQL Database. מערכת ותיקה מלאה ב-SQL Agent jobs וב-queries בין databases מתאימה ל-Managed Instance, כי צריך לכתוב פחות מחדש. חברה שחיה על AWS מסתכלת קודם על RDS, ו-VM הוא בשביל מה שלא מתאים לשום מקום אחר.</p>
<p>אם אתה מנהל את הגרסה בעצמך, הכר את לוח השנה. SQL Server 2025 היא הנוכחית (יצאה בנובמבר 2025). גרסה 2016 יצאה מ-extended support ביולי 2026, וגרסה 2017 תצא באוקטובר 2027. משדרגים בשני צעדים. קודם עוברים לגרסה החדשה עם רמת התאימות הישנה, ומשווים את Query Store לפני ואחרי. אחר כך מעלים את רמת התאימות בצעד נפרד, שאפשר להחזיר.</p>
<blockquote>💡 מהשטח: הרישוי מכתיב ארכיטקטורה בארגונים של SQL Server. secondary קריא של AG שמשרת דוחות צריך רישיון. secondary פסיבי שרק מחכה ל-failover בדרך כלל לא צריך, עם Software Assurance. שאל את שאלת הרישוי לפני שאתה מתכנן את הטופולוגיה.</blockquote>
<p>ומה עם הדיסק המלא שלנו? ב-<code>log_reuse_wait_desc</code> היה כתוב <code>LOG_BACKUP</code>. ה-job של הגיבוי הפסיק לרוץ לפני שבועות, ואף אחד לא קיבל התראה. הרצת גיבוי log, תיקנת את ה-job, ורק אז הקטנת את הקובץ פעם אחת, לגודל קבוע והגיוני. השרשרת שלמה, ואפשר עדיין לחזור לכל שנייה מאז.</p>
<p>מה לזכור: SQL Server כמעט תמיד יודע את הסיבה, אז שואלים לפני שפועלים. שואלים את ה-log למה הוא מחכה, שואלים את ה-sessions למה הם מחכים, ושואלים את Query Store מה השתנה. כדי להפוך את השרשרת למדיניות, המשך לשיעור על <a href="#/lesson/db-backups">גיבויים של databases</a>. כדי להעמיק ב-plans וב-locks, המשך לשיעור על <a href="#/lesson/db-query-debugging">דיבאג של queries איטיים</a>.</p>`
      }
    }
  ],
  diagram: `FULL recovery:  [full Sun] -> [diff Mon..Sat] -> [log every 15 min] ... (chain)
restore:  full NORECOVERY -> latest diff NORECOVERY -> logs NORECOVERY -> last log STOPAT RECOVERY

Availability group                         Failover cluster instance
 primary --sync--> secondary (same region)   node A --+
    |    \\--async--> DR secondary (region 2)  node B --+--> one shared disk (SPOF)
 listener (virtual name)                      virtual network name`,
  handsOn: [
    { cmd: "sqlcmd -S prod-sql -Q \"SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases\"", what: { en: "See each database's recovery model and why its log can't be reused.", he: "לראות את ה-recovery model של כל database, ולמה ה-log שלו לא ממוחזר." } },
    { cmd: "sqlcmd -S prod-sql -Q \"SELECT database_name, MAX(backup_finish_date) FROM msdb.dbo.backupset WHERE type='L' GROUP BY database_name\"", what: { en: "When did each database last get a log backup? Alert if it's too old.", he: "מתי כל database קיבל לאחרונה גיבוי log? התרעה אם זה ישן מדי." } },
    { cmd: "sqlcmd -S prod-sql -Q \"SELECT session_id, wait_type, blocking_session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0\"", what: { en: "Find blocked sessions and who blocks them.", he: "מציאת sessions חסומים ומי חוסם אותם." } },
    { cmd: "sqlcmd -S prod-sql -d orders -Q \"SELECT actual_state_desc, current_storage_size_mb, max_storage_size_mb FROM sys.database_query_store_options\"", what: { en: "Check that Query Store is on, writable and not full (it turns read-only when full).", he: "לוודא ש-Query Store פעיל, במצב כתיבה ולא מלא (כשהוא מתמלא הוא עובר ל-read-only)." } }
  ],
  mnemonic: {
    en: "Ask the log why (log_reuse_wait_desc), NORECOVERY until the last, AG copies databases / FCI shares a disk, Query Store before restart.",
    he: "שואלים את ה-log למה (log_reuse_wait_desc), NORECOVERY עד האחרון, AG מעתיק databases ו-FCI חולק דיסק, Query Store לפני restart."
  },
  pitfalls: [
    { en: "FULL recovery model with no log backups: the log grows until the disk is full. Then switching to SIMPLE and shrinking breaks the backup chain.", he: "מצב FULL של ה-recovery model בלי גיבויי log: ה-log גדל עד שהדיסק מתמלא. ואז מעבר ל-SIMPLE ו-shrink שוברים את שרשרת הגיבויים." },
    { en: "Running RESTORE … WITH RECOVERY too early: you can't apply further differential or log backups afterwards and must start again.", he: "להריץ RESTORE … WITH RECOVERY מוקדם מדי: אחר כך אי אפשר להחיל עוד גיבויי differential או log, וצריך להתחיל מחדש." },
    { en: "Failing over an AG and discovering that logins, SQL Agent jobs and linked servers were never on the secondary.", he: "לעשות failover ל-AG ולגלות שה-logins, ה-SQL Agent jobs וה-linked servers אף פעם לא היו על ה-secondary." },
    { en: "Restarting the instance to 'fix' a slow query. It hides parameter sniffing until it comes back and empties the buffer pool for everyone.", he: "לעשות restart ל-instance כדי 'לתקן' query איטי. זה מסתיר parameter sniffing עד שהוא חוזר, ומרוקן את ה-buffer pool לכולם." }
  ],
  interview: [
    { q: { en: "(Junior) What is the difference between the SIMPLE and FULL recovery models?", he: "(Junior) מה ההבדל בין recovery model SIMPLE ל-FULL?" },
      a: { en: "SIMPLE reuses log space after checkpoints and has no log backups, so you can only restore to a full or differential backup. FULL keeps log records until a log backup, which allows point-in-time restore and is required for availability groups, but you must schedule log backups or the log grows forever.", he: "מצב SIMPLE ממחזר מקום ב-log אחרי checkpoints ואין בו גיבויי log, אז אפשר לשחזר רק לגיבוי full או differential. FULL שומר רשומות log עד גיבוי log, מה שמאפשר שחזור לנקודת זמן ונדרש בשביל availability groups, אבל חייבים לתזמן גיבויי log, אחרת ה-log גדל לנצח." } },
    { q: { en: "(Mid) The log disk is 95% full on a production SQL Server. Walk me through it.", he: "(Mid) דיסק ה-log מלא ב-95% על SQL Server בפרודקשן. תסביר מה אתה עושה." },
      a: { en: "Check log_reuse_wait_desc. LOG_BACKUP: run a log backup now and fix the job. ACTIVE_TRANSACTION: DBCC OPENTRAN, find the session and its owner, end it if safe. AVAILABILITY_REPLICA: look at the AG dashboard for a disconnected or lagging secondary. Buy time by adding a second log file on another disk if needed. Only after reuse is possible, shrink back to a sensible pre-sized log with fixed autogrowth. Never switch to SIMPLE as a reflex.", he: "בודקים log_reuse_wait_desc. אם זה LOG_BACKUP: מריצים גיבוי log עכשיו ומתקנים את ה-job. אם ACTIVE_TRANSACTION: DBCC OPENTRAN, מוצאים את ה-session ואת הבעלים שלו, ומסיימים אותו אם זה בטוח. אם AVAILABILITY_REPLICA: מסתכלים ב-dashboard של ה-AG על secondary מנותק או מפגר. אם צריך, קונים זמן עם קובץ log נוסף על דיסק אחר. רק אחרי שהמחזור אפשרי, מקטינים חזרה ל-log בגודל הגיוני מראש עם autogrowth קבוע. אף פעם לא עוברים ל-SIMPLE כרפלקס." } },
    { q: { en: "(Senior) A stored procedure is fast for most customers and takes 2 minutes for some. What's going on and how do you fix it properly?", he: "(Senior) stored procedure מהיר לרוב הלקוחות ולוקח 2 דקות לחלק מהם. מה קורה ואיך מתקנים כמו שצריך?" },
      a: { en: "Classic parameter sniffing on skewed data: the cached plan was compiled for a small customer. Confirm in Query Store (multiple plans, one much slower) or by comparing the actual plan with the compiled parameter values. Stopgap: force the plan that works best overall. Real fixes: OPTION (RECOMPILE) if it's not called thousands of times per second, OPTIMIZE FOR UNKNOWN, separate code paths for big tenants, or PSP optimization on SQL Server 2022 compat 160, plus correct statistics on the skewed column.", he: "זה parameter sniffing קלאסי על data לא אחיד: ה-plan השמור קומפל ללקוח קטן. מאמתים ב-Query Store (כמה plans, ואחד איטי בהרבה) או בהשוואה בין ה-plan בפועל לערכי הפרמטרים שאיתם הוא קומפל. פתרון זמני: לכפות את ה-plan שעובד הכי טוב בסך הכול. תיקונים אמיתיים: OPTION (RECOMPILE) אם הוא לא נקרא אלפי פעמים בשנייה, OPTIMIZE FOR UNKNOWN, מסלולי קוד נפרדים ללקוחות גדולים, או PSP optimization ב-SQL Server 2022 ברמת תאימות 160, ועוד סטטיסטיקות נכונות על העמודה הלא אחידה." } },
    { q: { en: "(Senior) Availability group or failover cluster instance for a new critical system?", he: "(Senior) availability group או failover cluster instance למערכת קריטית חדשה?" },
      a: { en: "Usually an AG: it keeps separate copies so storage failure and site failure are covered, secondaries can serve reads and backups, and an async replica gives cross-region DR. FCI protects only the server with one shared disk, but it covers the whole instance (logins, jobs) and suits apps that can't handle per-database failover or editions/licensing that rule out AGs. Some shops combine both. With an AG, plan for syncing logins and jobs (or contained AGs) and for the commit latency of synchronous replicas.", he: "בדרך כלל AG: הוא שומר עותקים נפרדים, אז גם כשל אחסון וגם כשל אתר מכוסים, ה-secondaries יכולים לשרת קריאות וגיבויים, ו-replica אסינכרוני נותן DR בין regions. FCI מגן רק על השרת עם דיסק משותף אחד, אבל מכסה את כל ה-instance (logins, jobs) ומתאים לאפליקציות שלא מסתדרות עם failover לפי database, או למקרים שבהם ה-edition או הרישוי לא מאפשרים AG. יש ארגונים שמשלבים את שניהם. עם AG מתכננים סנכרון של logins ו-jobs (או contained AGs) ואת ה-latency של commit ב-replicas סינכרוניים." } },
    { q: { en: "(Principal) Your company runs 200 SQL Server instances on VMs and leadership asks whether to move to Azure SQL, Managed Instance, or RDS. How do you decide?", he: "(Principal) החברה מריצה 200 instances של SQL Server על VMs, וההנהלה שואלת אם לעבור ל-Azure SQL, ל-Managed Instance או ל-RDS. איך מחליטים?" },
      a: { en: "Segment the estate by feature dependencies (SQL Agent, cross-DB queries, CLR, SSIS, linked servers), size, criticality and where the apps run. Azure SQL Database for new or modernizable single-database apps; Managed Instance for lift-and-shift needing instance features; RDS if the platform is AWS and the features fit; stay on VMs for edge cases (third-party apps certified only on specific versions, OS-level access). Model total cost with licensing included (license mobility, Azure Hybrid Benefit, reserved capacity), the operational work removed (patching, backups, HA), and migration effort. Run assessment tools, pilot a few representative systems, define success metrics, then migrate in waves with rollback paths.", he: "מחלקים את הצי לפי תלויות בפיצ'רים (SQL Agent, queries בין databases, CLR, SSIS, linked servers), גודל, קריטיות ואיפה האפליקציות רצות. Azure SQL Database לאפליקציות חדשות או כאלה שאפשר לחדש, עם database יחיד; Managed Instance ל-lift-and-shift שצריך פיצ'רים ברמת instance; RDS אם הפלטפורמה היא AWS והפיצ'רים מתאימים; ונשארים על VMs למקרי קצה (אפליקציות צד שלישי שמאושרות רק על גרסאות מסוימות, גישה לרמת מערכת ההפעלה). ממדלים עלות כוללת עם רישוי (license mobility, Azure Hybrid Benefit, reserved capacity), את העבודה התפעולית שנחסכת (עדכונים, גיבויים, HA), ואת מאמץ המעבר. מריצים כלי assessment, עושים pilot על כמה מערכות מייצגות, מגדירים מדדי הצלחה, ואז עוברים בגלים עם מסלולי rollback." } }
  ],
  quiz: [
    { q: { en: "log_reuse_wait_desc shows LOG_BACKUP for a FULL-recovery database. What is the right fix?", he: "log_reuse_wait_desc מראה LOG_BACKUP ל-database במצב FULL. מה התיקון הנכון?" },
      options: [
        { en: "Switch to SIMPLE and shrink the log", he: "לעבור ל-SIMPLE ולהקטין את ה-log" },
        { en: "Take a log backup and fix the scheduled log backup job", he: "לקחת גיבוי log ולתקן את ה-job המתוזמן של גיבויי ה-log" },
        { en: "Restart SQL Server", he: "לעשות restart ל-SQL Server" },
        { en: "Rebuild all indexes", he: "לעשות rebuild לכל ה-index-ים" }
      ], answer: 1,
      explain: { en: "In FULL recovery, only a log backup lets the log space be reused. Switching to SIMPLE breaks the backup chain and PITR.", he: "ב-FULL recovery, רק גיבוי log מאפשר למחזר את המקום ב-log. מעבר ל-SIMPLE שובר את שרשרת הגיבויים ואת ה-PITR." } },
    { q: { en: "In a restore sequence of full + diff + 3 log backups, which steps use WITH RECOVERY?", he: "ברצף שחזור של full ועוד diff ועוד 3 גיבויי log, באילו שלבים משתמשים ב-WITH RECOVERY?" },
      options: [
        { en: "Every step", he: "בכל שלב" },
        { en: "Only the full backup", he: "רק בגיבוי ה-full" },
        { en: "Only the last log backup", he: "רק בגיבוי ה-log האחרון" },
        { en: "None; recovery is automatic", he: "באף אחד; ה-recovery אוטומטי" }
      ], answer: 2,
      explain: { en: "All earlier steps use NORECOVERY so more backups can be applied; RECOVERY brings the database online and ends the sequence.", he: "כל השלבים הקודמים משתמשים ב-NORECOVERY כדי שאפשר יהיה להחיל עוד גיבויים; RECOVERY מעלה את ה-database ומסיים את הרצף." } },
    { q: { en: "What does an availability group NOT replicate by itself?", he: "מה availability group לא משכפל בעצמו?" },
      options: [
        { en: "Data changes in its databases", he: "שינויי data ב-databases שלו" },
        { en: "Schema changes in its databases", he: "שינויי schema ב-databases שלו" },
        { en: "Server logins and SQL Agent jobs", he: "logins ברמת השרת ו-SQL Agent jobs" },
        { en: "Index rebuilds", he: "rebuild של index-ים" }
      ], answer: 2,
      explain: { en: "Logins and jobs live in master/msdb, outside the AG databases (unless you use contained AGs in SQL Server 2022).", he: "logins ו-jobs נמצאים ב-master וב-msdb, מחוץ ל-databases של ה-AG (אלא אם משתמשים ב-contained AGs מגרסה 2022)." } },
    { q: { en: "A query got slow overnight; Query Store shows a new plan with 40× the duration of the old one. What is the fastest safe mitigation?", he: "query הואט בלילה; Query Store מראה plan חדש עם משך פי 40 מהישן. מה ההקלה המהירה והבטוחה ביותר?" },
      options: [
        { en: "Restart the instance", he: "לעשות restart ל-instance" },
        { en: "Force the previous good plan with sp_query_store_force_plan, then investigate", he: "לכפות את ה-plan הטוב הקודם עם sp_query_store_force_plan, ואז לחקור" },
        { en: "Drop and recreate the table", he: "למחוק וליצור מחדש את הטבלה" },
        { en: "Turn Query Store off", he: "לכבות את Query Store" }
      ], answer: 1,
      explain: { en: "Forcing the last good plan is instant and reversible; then fix the root cause (statistics, sniffing).", he: "כפיית ה-plan הטוב האחרון מיידית והפיכה; אחר כך מתקנים את סיבת השורש (סטטיסטיקות, sniffing)." } }
  ],
  related: ["db-workers-threads-pools", "db-native-queues-service-broker", "db-restore-runbook", "db-backups", "db-replication", "db-query-debugging"]
});

// ---------- Glossary ----------
INFRA.glossary.push(
  { term: "shared_buffers", track: "data", def: { en: "PostgreSQL's own page cache in shared memory; usually sized around 25% of RAM, changes need a restart.", he: "ה-page cache של PostgreSQL עצמו בזיכרון משותף; בדרך כלל בגודל של בערך 25% מה-RAM, ושינוי דורש restart." }, lesson: "dba-postgres-config-tuning" },
  { term: "work_mem", track: "data", def: { en: "PostgreSQL memory limit for each sort or hash node of each query before it spills to disk; multiplied by nodes and connections in the worst case.", he: "מגבלת הזיכרון של PostgreSQL לכל node של sort או hash בכל query לפני גלישה לדיסק; במקרה הגרוע מוכפלת במספר ה-nodes וה-connections." }, lesson: "dba-postgres-config-tuning" },
  { term: "Checkpoint", track: "data", def: { en: "The moment a database flushes all dirty pages to its data files so crash recovery can start from there; too frequent checkpoints cause write and WAL spikes.", he: "הרגע שבו database כותב את כל הדפים המלוכלכים לקבצי ה-data, כדי ש-crash recovery יוכל להתחיל משם; checkpoints תכופים מדי גורמים לקפיצות בכתיבה וב-WAL." }, lesson: "dba-postgres-config-tuning" },
  { term: "Huge pages", track: "data", def: { en: "2 MB (or 1 GB) memory pages instead of 4 kB ones; reduce page-table overhead for large shared memory like shared_buffers.", he: "דפי זיכרון של 2 MB (או 1 GB) במקום 4 kB; מקטינים את התקורה של page tables עבור זיכרון משותף גדול כמו shared_buffers." }, lesson: "dba-postgres-config-tuning" },
  { term: "pg_upgrade", track: "data", def: { en: "PostgreSQL tool for major version upgrades in place: migrates the schema and copies, links or clones the data files; minutes of downtime.", he: "הכלי של PostgreSQL לשדרוג גרסה ראשית במקום: מעביר את ה-schema ומעתיק, מקשר או משכפל את קבצי ה-data; דקות של downtime." }, lesson: "dba-postgres-major-upgrades" },
  { term: "Logical replication", track: "data", def: { en: "Replication of row changes through publications and subscriptions, independent of the physical format, so it works across major versions; DDL and sequences are not replicated.", he: "שכפול של שינויי שורות דרך publications ו-subscriptions, בלי תלות בפורמט הפיזי, ולכן עובד בין גרסאות ראשיות; DDL ו-sequences לא משוכפלים." }, lesson: "dba-postgres-major-upgrades" },
  { term: "Replica identity", track: "data", def: { en: "How PostgreSQL identifies the old row for UPDATE/DELETE in logical replication: the primary key by default, FULL (whole row) for tables without one.", he: "הדרך שבה PostgreSQL מזהה את השורה הישנה ב-UPDATE או DELETE ב-logical replication: ה-primary key כברירת מחדל, או FULL (כל השורה) לטבלאות בלי מפתח." }, lesson: "dba-postgres-major-upgrades" },
  { term: "pg_hba.conf", track: "data", def: { en: "PostgreSQL's host-based authentication file: ordered rules of connection type, database, user, address and auth method; first match wins.", he: "קובץ האימות של PostgreSQL לפי מקור החיבור: חוקים מסודרים של סוג חיבור, database, משתמש, כתובת ושיטת אימות; ההתאמה הראשונה מנצחת." }, lesson: "dba-security-roles-audit" },
  { term: "SCRAM-SHA-256", track: "data", def: { en: "Salted challenge-response password authentication; the PostgreSQL default since 14, replacing md5.", he: "אימות סיסמה מסוג challenge-response עם salt; ברירת המחדל ב-PostgreSQL מגרסה 14, ומחליף את md5." }, lesson: "dba-security-roles-audit" },
  { term: "ALTER DEFAULT PRIVILEGES", track: "data", def: { en: "PostgreSQL command that sets the privileges automatically granted on objects a given role will create in the future.", he: "פקודה ב-PostgreSQL שקובעת אילו הרשאות יינתנו אוטומטית על אובייקטים ש-role מסוים ייצור בעתיד." }, lesson: "dba-security-roles-audit" },
  { term: "pgaudit", track: "data", def: { en: "PostgreSQL extension that writes structured audit log lines for sessions (DDL, writes, roles) or for specific objects.", he: "extension של PostgreSQL שכותב שורות audit מובנות ל-sessions (DDL, כתיבות, roles) או לאובייקטים מסוימים." }, lesson: "dba-security-roles-audit" },
  { term: "IAM database authentication", track: "data", def: { en: "Logging into a managed database with a short-lived token from the cloud IAM instead of a stored password (RDS tokens last 15 minutes).", he: "התחברות ל-database מנוהל עם token קצר חיים מה-IAM של הענן במקום סיסמה שמורה (ב-RDS ה-token תקף ל-15 דקות)." }, lesson: "dba-security-roles-audit" },
  { term: "History list length", track: "data", def: { en: "InnoDB's count of committed transactions whose undo records are not purged yet; grows when a long transaction blocks purge.", he: "המספר ב-InnoDB של טרנזקציות שעשו commit ורשומות ה-undo שלהן עוד לא נוקו; גדל כשטרנזקציה ארוכה חוסמת את ה-purge." }, lesson: "dba-mysql-operations" },
  { term: "Redo log", track: "data", def: { en: "InnoDB's write-ahead log used for crash recovery; sized with innodb_redo_log_capacity since MySQL 8.0.30.", he: "ה-write-ahead log של InnoDB שמשמש ל-crash recovery; הגודל שלו נקבע עם innodb_redo_log_capacity מגרסה 8.0.30." }, lesson: "dba-mysql-operations" },
  { term: "GTID", track: "data", def: { en: "Global Transaction Identifier in MySQL: a unique id per transaction (server UUID:number) that lets replicas auto-position after failover.", he: "Global Transaction Identifier ב-MySQL: מזהה ייחודי לכל טרנזקציה (UUID של השרת ומספר) שמאפשר ל-replicas למצוא את המיקום שלהם אוטומטית אחרי failover." }, lesson: "dba-mysql-operations" },
  { term: "Group Replication", track: "data", def: { en: "MySQL plugin where members certify transactions through a Paxos-based group with majority agreement; the core of InnoDB Cluster.", he: "plugin של MySQL שבו החברים מאשרים טרנזקציות דרך קבוצה מבוססת Paxos עם הסכמת רוב; הלב של InnoDB Cluster." }, lesson: "dba-mysql-operations" },
  { term: "XtraBackup", track: "data", def: { en: "Percona's open-source hot physical backup tool for MySQL/InnoDB; copies files while running, then prepares them with the captured redo.", he: "כלי הגיבוי הפיזי החם והפתוח של Percona ל-MySQL/InnoDB; מעתיק קבצים בזמן ריצה, ואז מכין אותם עם ה-redo שנאסף." }, lesson: "dba-mysql-operations" },
  { term: "Recovery model", track: "data", def: { en: "SQL Server database setting (SIMPLE, FULL, BULK_LOGGED) that decides when log space is reused and whether point-in-time restore is possible.", he: "הגדרה של database ב-SQL Server (SIMPLE, FULL, BULK_LOGGED) שקובעת מתי מקום ב-log ממוחזר והאם אפשר לשחזר לנקודת זמן." }, lesson: "dba-sql-server-essentials" },
  { term: "Availability group", track: "data", def: { en: "SQL Server Always On feature that replicates a set of databases to secondary replicas (sync or async) behind a listener.", he: "פיצ'ר Always On של SQL Server שמשכפל קבוצת databases ל-replicas משניים (סינכרוני או אסינכרוני) מאחורי listener." }, lesson: "dba-sql-server-essentials" },
  { term: "Failover cluster instance", track: "data", def: { en: "SQL Server instance installed on a Windows/Linux cluster with shared storage; one copy of data, the instance moves between nodes.", he: "instance של SQL Server שמותקן על cluster של Windows או Linux עם אחסון משותף; עותק data אחד, וה-instance עובר בין nodes." }, lesson: "dba-sql-server-essentials" },
  { term: "Query Store", track: "data", def: { en: "SQL Server's built-in recorder of query plans and runtime statistics over time; used to find plan regressions and force a good plan.", he: "המקליט המובנה של SQL Server ל-plans ולסטטיסטיקות ריצה לאורך זמן; משמש למציאת plans שהתדרדרו ולכפיית plan טוב." }, lesson: "dba-sql-server-essentials" },
  { term: "Parameter sniffing", track: "data", def: { en: "Compiling and caching a plan based on the first call's parameter values; harmful when later values have very different data distributions.", he: "קימפול ושמירה של plan לפי ערכי הפרמטרים של הקריאה הראשונה; מזיק כשלערכים מאוחרים יותר יש התפלגות data שונה מאוד." }, lesson: "dba-sql-server-essentials" }
);

// ---------- On-call scenario ----------
INFRA.scenarios.push({
  id: "pg-upgrade-slow-no-stats",
  icon: "🐢",
  title: { en: "The upgrade went fine at 02:00. At 08:00 checkout is crawling", he: "השדרוג עבר חלק ב-02:00. ב-08:00 ה-checkout זוחל" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Last night the team upgraded the main PostgreSQL cluster from 15 to 17 with pg_upgrade --link. It took 6 minutes, smoke tests passed, everyone went to sleep. The runbook line 'run ANALYZE' was marked 'autovacuum will handle it'. Now it's 08:05, morning traffic is ramping up, and you get paged: checkout p99 is 4.2 s (normally 80 ms) and database CPU is at 96%.",
        he: "אתמול בלילה הצוות שדרג את ה-cluster הראשי של PostgreSQL מ-15 ל-17 עם pg_upgrade במצב link. זה לקח 6 דקות, ה-smoke tests עברו, וכולם הלכו לישון. השורה ב-runbook שאומרת 'להריץ ANALYZE' סומנה 'autovacuum יטפל בזה'. עכשיו 08:05, ה-traffic של הבוקר עולה, ומעירים אותך: ה-p99 של ה-checkout הוא 4.2 s (בדרך כלל 80 ms), וה-CPU של ה-database על 96%."
      },
      data: "pg_stat_statements (since 02:10), top by total_exec_time:\n total_s | calls  | mean_ms | query\n---------+--------+---------+------------------------------------------------\n    9120 |  31022 |   294.0 | SELECT o.* FROM orders o JOIN order_items i ...\n    4410 |  12877 |   342.5 | SELECT * FROM carts WHERE user_id = $1 AND ...\n     980 | 402110 |     2.4 | UPDATE inventory SET qty = qty - $1 WHERE ...\n\nCloud monitor: CPU 96%, ReadIOPS 3x yesterday, no deploy since 18:00 yesterday",
      choices: [
        { label: { en: "Check whether the planner has statistics: pg_stat_user_tables and EXPLAIN on the top query", he: "לבדוק אם ל-planner יש סטטיסטיקות: pg_stat_user_tables ו-EXPLAIN על ה-query המוביל" }, next: "s2", score: 20,
          feedback: { en: "Right instinct. A fresh pg_upgrade target before PG 18 has no planner statistics, and 'slow everywhere, no deploy, right after an upgrade' points straight at it.", he: "אינסטינקט נכון. cluster חדש אחרי pg_upgrade, לפני PG 18, מגיע בלי סטטיסטיקות ל-planner, ו'איטי בכל מקום, בלי deploy, מיד אחרי שדרוג' מצביע ישר לשם." } },
        { label: { en: "Scale the instance up to double the CPU, now", he: "להגדיל מיד את ה-instance כך שיהיו לו פי 2 ליבות CPU" }, next: "s1b", score: 0,
          feedback: { en: "Throwing hardware at a bad plan buys a little and costs a failover. You haven't diagnosed anything yet.", he: "לזרוק חומרה על plan גרוע קונה מעט ועולה failover. עוד לא אבחנת כלום." } },
        { label: { en: "Roll back: start the old PostgreSQL 15 cluster", he: "לעשות rollback: להפעיל את ה-cluster הישן של PostgreSQL 15" }, next: "lose", score: 0,
          feedback: { en: "With --link, the old cluster shares the data files with the new one, which has been writing for 6 hours. It can't be started safely; rollback now means a restore from backup and hours of downtime.", he: "במצב link, ה-cluster הישן חולק את קבצי ה-data עם החדש, שכותב אליהם כבר 6 שעות. אי אפשר להפעיל אותו בבטחה; rollback עכשיו אומר שחזור מגיבוי ושעות של downtime." } },
        { label: { en: "The app team suggests adding an index on orders(status, created_at); do it", he: "צוות האפליקציה מציע להוסיף index חדש לטבלה orders, על העמודות status ו-created_at; לעשות את זה" }, next: "s1c", score: 5,
          feedback: { en: "Yesterday the same queries were fast with the same indexes. A new index treats a symptom you haven't confirmed.", he: "אתמול אותם queries היו מהירים עם אותם index-ים. index חדש מטפל בסימפטום שעוד לא אימתת." } }
      ]
    },
    s1b: {
      text: {
        en: "The resize took 11 minutes including a failover that dropped connections. CPU is now 71%, p99 is 2.9 s. Better, still terrible, and the bill doubled.",
        he: "שינוי הגודל לקח 11 דקות, כולל failover שניתק connections. ה-CPU עכשיו על 71%, וה-p99 הוא 2.9 s. קצת יותר טוב, עדיין נורא, והחשבון הוכפל."
      },
      choices: [
        { label: { en: "Stop guessing and look at the plans and the statistics", he: "להפסיק לנחש ולהסתכל על ה-plans ועל הסטטיסטיקות" }, next: "s2", score: 5,
          feedback: { en: "Good recovery. Diagnose before acting.", he: "התאוששות טובה. מאבחנים לפני שפועלים." } },
        { label: { en: "Scale up again, to 4× the original", he: "להגדיל שוב, לפי 4 מהמקור" }, next: "lose", score: 0,
          feedback: { en: "Another failover, another 10 minutes of errors, and the plans are still wrong. Hardware can't fix a planner that thinks a table has 1 row.", he: "עוד failover, עוד 10 דקות של שגיאות, וה-plans עדיין שגויים. חומרה לא מתקנת planner שחושב שיש בטבלה שורה אחת." } }
      ]
    },
    s1c: {
      text: {
        en: "CREATE INDEX CONCURRENTLY took 14 minutes on the busy table and added I/O. EXPLAIN shows the planner ignores the new index too: it still estimates rows=1 everywhere.",
        he: "CREATE INDEX CONCURRENTLY לקח 14 דקות על הטבלה העמוסה והוסיף I/O. EXPLAIN מראה שה-planner מתעלם גם מה-index החדש: הוא עדיין מעריך rows=1 בכל מקום."
      },
      choices: [
        { label: { en: "That estimate is suspicious; check the statistics", he: "ההערכה הזו חשודה; לבדוק את הסטטיסטיקות" }, next: "s2", score: 5,
          feedback: { en: "Yes. rows=1 on a 90M-row table is the planner admitting it knows nothing.", he: "כן. rows=1 על טבלה של 90 מיליון שורות זה ה-planner שמודה שהוא לא יודע כלום." } }
      ]
    },
    s2: {
      text: {
        en: "The evidence is clear: the big tables have never been analyzed since the upgrade, and autovacuum's analyze threshold (10% of rows changed) won't trigger for hours on tables this size. EXPLAIN shows estimates of 1 row against 48,000 real ones, and nested loops everywhere.",
        he: "הראיות ברורות: הטבלאות הגדולות לא עברו analyze מאז השדרוג, והסף של autovacuum ל-analyze (שינוי של 10% מהשורות) לא יופעל עוד שעות בטבלאות בגודל הזה. EXPLAIN מראה הערכה של שורה אחת מול 48,000 בפועל, ו-nested loops בכל מקום."
      },
      data: "SELECT relname, n_live_tup, last_analyze, last_autoanalyze FROM pg_stat_user_tables\nORDER BY n_live_tup DESC LIMIT 4;\n   relname   | n_live_tup | last_analyze | last_autoanalyze\n-------------+------------+--------------+------------------\n order_items |  412000000 |              |\n orders      |   91000000 |              |\n carts       |   23000000 |              |\n inventory   |     180000 |              | 2026-12-18 06:12\n\nNested Loop  (cost=1.1..16.4 rows=1) (actual time=0.04..2911.2 rows=48210 loops=1)\n  ->  Index Scan using orders_status_idx on orders o (rows=1) (actual rows=48210)",
      choices: [
        { label: { en: "Run vacuumdb --analyze-in-stages --jobs=8, hottest database first, and watch latency", he: "להריץ vacuumdb עם analyze-in-stages ו-jobs=8, קודם על ה-database החם, ולעקוב אחרי ה-latency" }, next: "s3", score: 20,
          feedback: { en: "Exactly the tool for this: stage 1 gives rough statistics within minutes, later stages refine them, and parallel jobs use the spare cores.", he: "בדיוק הכלי לזה: שלב 1 נותן סטטיסטיקות גסות תוך דקות, השלבים הבאים מדייקים אותן, וה-jobs המקביליים מנצלים את הליבות הפנויות." } },
        { label: { en: "Run a plain ANALYZE on orders, order_items and carts right now, then the rest", he: "להריץ עכשיו ANALYZE רגיל על orders, order_items ו-carts, ואז על השאר" }, next: "s3", score: 15,
          feedback: { en: "Also works: ANALYZE samples ~30,000 rows per table and doesn't block reads or writes. Targeting the hot tables first is smart; vacuumdb would have parallelized it.", he: "גם עובד: ANALYZE דוגם בערך 30,000 שורות לטבלה ולא חוסם קריאות או כתיבות. להתחיל מהטבלאות החמות זה חכם; vacuumdb היה מריץ את זה במקביל." } },
        { label: { en: "Run VACUUM FULL on the big tables to 'reset' them", he: "להריץ VACUUM FULL על הטבלאות הגדולות כדי 'לאפס' אותן" }, next: "lose", score: 0,
          feedback: { en: "VACUUM FULL rewrites the table under an ACCESS EXCLUSIVE lock. On a 412M-row table that's a full outage for an hour or more, and it doesn't even build statistics.", he: "VACUUM FULL כותב מחדש את הטבלה תחת lock מסוג ACCESS EXCLUSIVE. בטבלה של 412 מיליון שורות זו השבתה מלאה של שעה ויותר, והוא אפילו לא בונה סטטיסטיקות." } },
        { label: { en: "Lower autovacuum_analyze_scale_factor and wait for autovacuum", he: "להוריד את autovacuum_analyze_scale_factor ולחכות ל-autovacuum" }, next: "s2b", score: 5,
          feedback: { en: "Right direction for the long term, too slow for now: workers are busy and you are waiting during peak.", he: "כיוון נכון לטווח הארוך, איטי מדי לעכשיו: ה-workers עסוקים, ואתה מחכה בזמן השיא." } }
      ]
    },
    s2b: {
      text: {
        en: "Twenty minutes later autovacuum has analyzed two small tables. order_items is still waiting in line. Checkout errors are now hitting the status page.",
        he: "עשרים דקות אחר כך autovacuum עשה analyze לשתי טבלאות קטנות. order_items עדיין מחכה בתור. השגיאות ב-checkout כבר מופיעות ב-status page."
      },
      choices: [
        { label: { en: "Stop waiting: run ANALYZE on the big tables manually", he: "להפסיק לחכות: להריץ ANALYZE ידני על הטבלאות הגדולות" }, next: "s3", score: 5,
          feedback: { en: "Better late than never. During an incident, do the fix yourself.", he: "מוטב מאוחר מאשר לעולם לא. בזמן תקלה, מבצעים את התיקון בעצמך." } }
      ]
    },
    s3: {
      text: {
        en: "08:31. After the first pass, p99 drops to 420 ms and CPU to 55%. Most plans flipped back to hash joins. One report query on orders is still slow: it filters on status and region together, and the old cluster had a CREATE STATISTICS object on those columns.",
        he: "08:31. אחרי הסבב הראשון ה-p99 יורד ל-420 ms וה-CPU ל-55%. רוב ה-plans חזרו ל-hash joins. query אחד של דוח על orders עדיין איטי: הוא מסנן לפי status ו-region יחד, וב-cluster הישן היה אובייקט CREATE STATISTICS על העמודות האלה."
      },
      choices: [
        { label: { en: "Let the stages finish, and make sure the extended statistics object gets analyzed (ANALYZE orders); keep watching pg_stat_statements", he: "לתת לשלבים להסתיים, ולוודא שאובייקט ה-extended statistics עובר analyze (ANALYZE orders); להמשיך לעקוב ב-pg_stat_statements" }, next: "s4", score: 20,
          feedback: { en: "Correct. The definition survives pg_upgrade but its data is empty until ANALYZE runs on the table. Stage 3 with full statistics targets fixes the rest.", he: "נכון. ההגדרה שורדת את pg_upgrade, אבל ה-data שלה ריק עד שמריצים ANALYZE על הטבלה. שלב 3, עם יעדי סטטיסטיקה מלאים, מתקן את השאר." } },
        { label: { en: "Declare the incident resolved, latency is 'good enough'", he: "להכריז שהתקלה נפתרה, ה-latency 'מספיק טוב'" }, next: "s3b", score: 5,
          feedback: { en: "420 ms is 5× the normal p99, and stage 1 statistics are deliberately rough. Not done yet.", he: "420 ms זה פי 5 מה-p99 הרגיל, והסטטיסטיקות של שלב 1 גסות בכוונה. עוד לא סיימנו." } },
        { label: { en: "Restart PostgreSQL to clear any bad cached plans", he: "לעשות restart ל-PostgreSQL כדי לנקות plans רעים מה-cache" }, next: "lose", score: 0,
          feedback: { en: "PostgreSQL re-plans after ANALYZE anyway. A restart drops every connection, empties shared_buffers and puts you back into a cold-cache peak.", he: "PostgreSQL מתכנן מחדש אחרי ANALYZE בכל מקרה. restart מנתק כל connection, מרוקן את shared_buffers ומחזיר אותך לשיא עם cache קר." } }
      ]
    },
    s3b: {
      text: {
        en: "Fifteen minutes later the report query starts timing out again at the top of the hour and support tickets arrive. You reopen the incident.",
        he: "רבע שעה אחר כך ה-query של הדוח מתחיל שוב לקבל timeout בתחילת השעה, ומגיעות קריאות לתמיכה. אתה פותח מחדש את התקלה."
      },
      choices: [
        { label: { en: "Finish the job: complete the analyze stages and analyze orders for its extended statistics", he: "לסיים את העבודה: להשלים את שלבי ה-analyze ולהריץ ANALYZE על orders בשביל ה-extended statistics שלה" }, next: "s4", score: 5,
          feedback: { en: "Now it's really fixed. Close incidents on metrics back at baseline, not on 'better'.", he: "עכשיו זה באמת מתוקן. סוגרים תקלה כשהמדדים חזרו ל-baseline, לא כשזה 'יותר טוב'." } }
      ]
    },
    s4: {
      text: {
        en: "09:05. p99 is back to 85 ms, CPU at 38%, all large tables have last_analyze set. Time to make sure this never happens again.",
        he: "09:05. ה-p99 חזר ל-85 ms, ה-CPU על 38%, ולכל הטבלאות הגדולות יש last_analyze. הגיע הזמן לוודא שזה לא יקרה שוב."
      },
      choices: [
        { label: { en: "Postmortem: make 'statistics complete' a gate in the upgrade runbook, rehearse it on a production-sized clone with timing, and alert on big tables with no analyze in 24 h", he: "postmortem: להפוך את 'הסטטיסטיקות הושלמו' לשער ב-runbook של השדרוג, לתרגל אותו על עותק בגודל פרודקשן עם מדידת זמנים, ולהתריע על טבלאות גדולות בלי analyze ב-24 שעות" }, next: "win", score: 20,
          feedback: { en: "This fixes the process, not just the night. On PG 18 targets, add --missing-stats-only so the gate is minutes.", he: "זה מתקן את התהליך, לא רק את הלילה הזה. כשהיעד הוא PG 18, מוסיפים את האפשרות missing-stats-only, והשער לוקח דקות." } },
        { label: { en: "Raise autovacuum workers globally and move on", he: "להעלות את מספר ה-workers של autovacuum גלובלית ולהמשיך הלאה" }, next: "win", score: 0,
          feedback: { en: "It won't help next time: autovacuum's thresholds, not its worker count, left the tables unanalyzed. The runbook gap is still open.", he: "זה לא יעזור בפעם הבאה: הספים של autovacuum, ולא מספר ה-workers שלו, השאירו את הטבלאות בלי analyze. החור ב-runbook עדיין פתוח." } }
      ]
    },
    win: {
      text: {
        en: "Resolved. The lesson: after pg_upgrade (before PG 18), the new cluster has no planner statistics. ANALYZE is part of the upgrade, not a follow-up, and a rollback plan has to account for --link.",
        he: "נפתר. השיעור: אחרי pg_upgrade (לפני PG 18), ל-cluster החדש אין סטטיסטיקות ל-planner. ANALYZE הוא חלק מהשדרוג, לא משימת המשך, ותוכנית rollback חייבת לקחת בחשבון את מצב ה-link."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The outage got longer and wider. The cause was missing planner statistics after the upgrade; a few minutes of ANALYZE would have fixed it without a restart, a resize or a rollback.",
        he: "ההשבתה התארכה והתרחבה. הסיבה הייתה סטטיסטיקות חסרות ל-planner אחרי השדרוג; כמה דקות של ANALYZE היו מתקנות את זה בלי restart, בלי שינוי גודל ובלי rollback."
      },
      end: "lose"
    }
  },
  lessons: ["dba-postgres-major-upgrades", "db-query-debugging"]
});
