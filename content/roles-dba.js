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
  analogy: {
    en: "Tuning PostgreSQL is like setting up a restaurant kitchen. shared_buffers is the shared fridge everyone uses; the OS page cache is the walk-in cold room behind it. work_mem is the cutting board each cook gets for each dish, and a busy night means 200 cooks × 3 boards each. Checkpoints are the dishwasher: run it calmly every 15 minutes and nobody notices, wait until the sink overflows and the whole kitchen stops to wash. Autovacuum is the cleaner, and a cleaner who only comes once 20% of the floor is dirty never finishes the big hall.",
    he: "כיוונון PostgreSQL דומה לארגון מטבח של מסעדה. shared_buffers הוא המקרר המשותף שכולם משתמשים בו; ה-page cache של מערכת ההפעלה הוא חדר הקירור שמאחוריו. work_mem הוא קרש החיתוך שכל טבח מקבל לכל מנה, וערב עמוס זה 200 טבחים כפול 3 קרשים כל אחד. ה-checkpoints הם המדיח: מפעילים אותו ברוגע כל רבע שעה ואף אחד לא שם לב, מחכים עד שהכיור עולה על גדותיו וכל המטבח עוצר לשטוף. ה-autovacuum הוא המנקה, ומנקה שמגיע רק כש-20% מהרצפה מלוכלכת לא יסיים אף פעם את האולם הגדול."
  },
  sections: [
    {
      h: { en: "Where a setting lives, and reload vs restart", he: "איפה הגדרה חיה, ו-reload מול restart" },
      body: {
        en: `<p>A PostgreSQL setting can come from five layers, and the later one wins: <code>postgresql.conf</code> → <code>postgresql.auto.conf</code> (written by <code>ALTER SYSTEM</code>; never edit it by hand) → <code>ALTER DATABASE … SET</code> → <code>ALTER ROLE … SET</code> (and role-in-database) → <code>SET</code> in the session. Command-line flags of the server also beat the files.</p>
<p>Before changing anything, ask the server what it believes and <strong>where it got it</strong>:</p>
<pre>SELECT name, setting, unit, context, source, pending_restart
FROM pg_settings
WHERE name IN ('shared_buffers','work_mem','max_wal_size','random_page_cost');

       name       | setting | unit |  context   |       source       | pending_restart
------------------+---------+------+------------+--------------------+-----------------
 max_wal_size     | 1024    | MB   | sighup     | default            | f
 random_page_cost | 4       |      | user       | default            | f
 shared_buffers   | 16384   | 8kB  | postmaster | configuration file | t
 work_mem         | 4096    | kB   | user       | default            | f</pre>
<p>The <code>context</code> column tells you the price of a change:</p>
<table><tr><th>context</th><th>How it takes effect</th><th>Examples</th></tr>
<tr><td>postmaster</td><td>Full restart only</td><td>shared_buffers, max_connections, shared_preload_libraries, huge_pages</td></tr>
<tr><td>sighup</td><td>Reload: <code>SELECT pg_reload_conf();</code></td><td>max_wal_size, autovacuum_*, checkpoint_timeout</td></tr>
<tr><td>superuser / user</td><td>Also per session, role or database</td><td>work_mem, statement_timeout, random_page_cost</td></tr></table>
<p>Mind the units: <code>shared_buffers = 16384</code> is in 8 kB pages, so 128 MB (the default). <code>pending_restart = t</code> means somebody edited the file and nobody restarted yet: a time bomb for the next maintenance. After editing, run <code>SELECT * FROM pg_file_settings WHERE error IS NOT NULL;</code> because a typo makes the reload skip the bad line quietly.</p>
<blockquote>💡 Real world: on RDS, Aurora and Cloud SQL you have no <code>postgresql.conf</code>; you get parameter groups or database flags. The same split exists there: "dynamic" parameters apply at once, "static" ones show <em>pending-reboot</em>. Keep your custom parameter group in Terraform, and see the lesson on managed databases for RDS defaults that are formulas of instance memory.</blockquote>`,
        he: `<p>הגדרה ב-PostgreSQL יכולה להגיע מחמש שכבות, והאחרונה מנצחת. הסדר הוא: <code>postgresql.conf</code>, אחריו <code>postgresql.auto.conf</code> (נכתב על ידי <code>ALTER SYSTEM</code>; אף פעם לא עורכים אותו ידנית), אחריו <code>ALTER DATABASE … SET</code>, אחריו <code>ALTER ROLE … SET</code> (וגם role בתוך database), ובסוף <code>SET</code> בתוך ה-session. גם דגלים בשורת הפקודה של השרת גוברים על הקבצים.</p>
<p>לפני שמשנים משהו, שואלים את השרת מה הוא חושב ו<strong>מאיפה הוא קיבל את זה</strong>:</p>
<pre>SELECT name, setting, unit, context, source, pending_restart
FROM pg_settings
WHERE name IN ('shared_buffers','work_mem','max_wal_size','random_page_cost');

       name       | setting | unit |  context   |       source       | pending_restart
------------------+---------+------+------------+--------------------+-----------------
 max_wal_size     | 1024    | MB   | sighup     | default            | f
 random_page_cost | 4       |      | user       | default            | f
 shared_buffers   | 16384   | 8kB  | postmaster | configuration file | t
 work_mem         | 4096    | kB   | user       | default            | f</pre>
<p>העמודה <code>context</code> אומרת לך כמה עולה שינוי:</p>
<table><tr><th>context</th><th>איך זה נכנס לתוקף</th><th>דוגמאות</th></tr>
<tr><td>postmaster</td><td>רק ב-restart מלא</td><td>shared_buffers, max_connections, shared_preload_libraries, huge_pages</td></tr>
<tr><td>sighup</td><td>reload עם <code>SELECT pg_reload_conf();</code></td><td>max_wal_size, autovacuum_*, checkpoint_timeout</td></tr>
<tr><td>superuser / user</td><td>גם לכל session, role או database</td><td>work_mem, statement_timeout, random_page_cost</td></tr></table>
<p>שים לב ליחידות: <code>shared_buffers = 16384</code> נמדד בדפים של 8 kB, כלומר 128 MB (ברירת המחדל). הערך <code>pending_restart = t</code> אומר שמישהו ערך את הקובץ ואף אחד עוד לא עשה restart: פצצה מתקתקת לתחזוקה הבאה. אחרי עריכה הרץ <code>SELECT * FROM pg_file_settings WHERE error IS NOT NULL;</code> כי שגיאת כתיב גורמת ל-reload לדלג על השורה בשקט.</p>
<blockquote>💡 מהשטח: ב-RDS, ב-Aurora וב-Cloud SQL אין לך <code>postgresql.conf</code>; יש parameter groups או database flags. אותה חלוקה קיימת גם שם: פרמטרים dynamic נכנסים מיד, ופרמטרים static מראים <em>pending-reboot</em>. שמור את ה-parameter group שלך ב-Terraform, ועיין בשיעור על databases מנוהלים לגבי ברירות המחדל של RDS, שהן נוסחה של זיכרון ה-instance.</blockquote>`
      }
    },
    {
      h: { en: "Memory: shared_buffers, effective_cache_size and the work_mem math", he: "זיכרון: shared_buffers, effective_cache_size והחשבון של work_mem" },
      body: {
        en: `<p>PostgreSQL caches data twice: in its own <strong>shared_buffers</strong> and in the Linux page cache under it. That is why it does not want 80% of RAM the way InnoDB does.</p>
<ul><li><strong>shared_buffers</strong>: start at ~25% of RAM (16 GB on a 64 GB box). Going past ~40% rarely helps and makes checkpoints heavier. Watch the hit ratio in <code>pg_stat_database</code> (<code>blks_hit / (blks_hit + blks_read)</code>); aim for 99%+ on OLTP.</li>
<li><strong>effective_cache_size</strong>: allocates nothing. It only tells the planner how much cache exists overall (shared_buffers + page cache), so it prefers index scans. Set ~50-75% of RAM.</li>
<li><strong>work_mem</strong> (default 4 MB): memory for <em>each</em> sort or hash node, in <em>each</em> query, in <em>each</em> parallel worker. Hash nodes may use <code>work_mem × hash_mem_multiplier</code> (2.0 by default since PG 15).</li>
<li><strong>maintenance_work_mem</strong>: for <code>CREATE INDEX</code> and <code>VACUUM</code>; 1-2 GB is fine because few run at once. <code>autovacuum_work_mem</code> (-1 means "same") applies per autovacuum worker.</li></ul>
<p>The OOM math every DBA does before raising work_mem:</p>
<pre>RAM 64 GB
- shared_buffers                      16 GB
- OS + page cache you want to keep    ~16 GB
= left for query memory               ~32 GB

max_connections = 400, a reporting query has 3 sort/hash nodes
worst case = 400 × 3 × work_mem
work_mem = 64MB  → 400 × 3 × 64 MB = 75 GB   → OOM killer
work_mem = 16MB  → 400 × 3 × 16 MB = 19 GB   → fits</pre>
<p>So keep the global value modest and raise it where it matters: <code>ALTER ROLE reporting SET work_mem = '256MB';</code>. Find spills with <code>log_temp_files = 0</code> (logs every temp file) or <code>temp_bytes</code> in <code>pg_stat_database</code>. And lower <code>max_connections</code> with a pooler in front (see the lesson on workers inside databases).</p>
<p><strong>Huge pages</strong>: with 16 GB of shared_buffers, normal 4 kB pages mean millions of page-table entries per backend. Set <code>huge_pages = on</code> (default <code>try</code>), get the size with <code>postgres -D $PGDATA -C shared_memory_size_in_huge_pages</code> (PG 15+), set <code>vm.nr_hugepages</code> to it, and disable Transparent Huge Pages.</p>
<blockquote>⚠️ Production tip: on dedicated Linux DB hosts also set <code>vm.overcommit_memory = 2</code>. Otherwise the OOM killer may pick a backend at random, and PostgreSQL then resets every connection and runs crash recovery.</blockquote>`,
        he: `<p>PostgreSQL שומר data ב-cache פעמיים: ב-<strong>shared_buffers</strong> שלו וב-page cache של Linux שמתחתיו. בגלל זה הוא לא רוצה 80% מה-RAM כמו InnoDB.</p>
<ul><li><strong>shared_buffers</strong>: מתחילים מבערך 25% מה-RAM (16 GB במכונה של 64 GB). מעבר לבערך 40% זה כמעט אף פעם לא עוזר, ומכביד על ה-checkpoints. עקוב אחרי ה-hit ratio ב-<code>pg_stat_database</code> (<code>blks_hit / (blks_hit + blks_read)</code>); המטרה ב-OLTP היא 99% ומעלה.</li>
<li><strong>effective_cache_size</strong>: לא מקצה כלום. הוא רק מספר ל-planner כמה cache יש בסך הכול (shared_buffers ועוד page cache), כדי שיעדיף index scans. מגדירים בערך 50%-75% מה-RAM.</li>
<li><strong>work_mem</strong> (ברירת מחדל 4 MB): זיכרון ל<em>כל</em> node של sort או hash, ב<em>כל</em> query, ב<em>כל</em> parallel worker. node-ים של hash יכולים להשתמש ב-<code>work_mem × hash_mem_multiplier</code> (שהוא 2.0 כברירת מחדל מאז PG 15).</li>
<li><strong>maintenance_work_mem</strong>: עבור <code>CREATE INDEX</code> ו-<code>VACUUM</code>; 1-2 GB זה בסדר כי מעטים רצים במקביל. ההגדרה <code>autovacuum_work_mem</code> (הערך <code>-1</code> אומר "אותו דבר") חלה על כל worker של autovacuum.</li></ul>
<p>חשבון ה-OOM שכל DBA עושה לפני שמעלים work_mem:</p>
<pre>RAM 64 GB
- shared_buffers                      16 GB
- OS + page cache you want to keep    ~16 GB
= left for query memory               ~32 GB

max_connections = 400, a reporting query has 3 sort/hash nodes
worst case = 400 × 3 × work_mem
work_mem = 64MB  → 400 × 3 × 64 MB = 75 GB   → OOM killer
work_mem = 16MB  → 400 × 3 × 16 MB = 19 GB   → fits</pre>
<p>לכן שומרים את הערך הגלובלי צנוע ומעלים אותו רק איפה שצריך: <code>ALTER ROLE reporting SET work_mem = '256MB';</code>. מוצאים גלישות לדיסק עם <code>log_temp_files = 0</code> (כותב ללוג כל קובץ זמני) או עם <code>temp_bytes</code> ב-<code>pg_stat_database</code>. ומורידים את <code>max_connections</code> עם pooler מלפנים (ראה את השיעור על workers בתוך databases).</p>
<p><strong>Huge pages</strong>: עם 16 GB של shared_buffers, דפים רגילים של 4 kB הם מיליוני רשומות page table לכל backend. מגדירים <code>huge_pages = on</code> (ברירת המחדל היא <code>try</code>), מקבלים את הגודל עם <code>postgres -D $PGDATA -C shared_memory_size_in_huge_pages</code> (מ-PG 15), מכניסים אותו ל-<code>vm.nr_hugepages</code>, ומכבים Transparent Huge Pages.</p>
<blockquote>⚠️ טיפ לפרודקשן: בשרתי DB ייעודיים על Linux הגדר גם <code>vm.overcommit_memory = 2</code>. אחרת ה-OOM killer עלול לבחור backend אקראי, ואז PostgreSQL מנתק את כל ה-connections ועושה crash recovery.</blockquote>`
      }
    },
    {
      h: { en: "Checkpoints and WAL: timed, not forced", he: "ה-checkpoints וה-WAL: לפי זמן, לא בכפייה" },
      body: {
        en: `<p>A checkpoint flushes every dirty page in shared_buffers to the data files, so crash recovery can start from there. Two things trigger one: <code>checkpoint_timeout</code> passed (default 5 min) or <code>max_wal_size</code> of WAL was written (default 1 GB). On a busy server 1 GB of WAL goes by in a minute, so checkpoints are <em>requested</em> (forced) all the time. That hurts twice: a burst of writes to disk, and right after every checkpoint the first change to each page writes the full 8 kB page into WAL (<code>full_page_writes</code>), so WAL volume jumps too.</p>
<pre>-- PostgreSQL 17 and later
SELECT num_timed, num_requested, write_time, sync_time, buffers_written
FROM pg_stat_checkpointer;
-- PostgreSQL 16 and earlier
SELECT checkpoints_timed, checkpoints_req FROM pg_stat_bgwriter;

 num_timed | num_requested
-----------+---------------
       112 |          2380      ← 95% forced: max_wal_size is too small</pre>
<p>The usual fix for a write-heavy OLTP server:</p>
<pre>checkpoint_timeout = 15min
max_wal_size = 16GB                  # big enough that the timeout fires first
min_wal_size = 2GB
checkpoint_completion_target = 0.9   # default since PG 14: spread writes over 90% of the interval
wal_compression = lz4                # PG 15+: smaller full-page images
log_checkpoints = on                 # default on since PG 15</pre>
<p>The trade-off: longer intervals mean longer crash recovery (replaying up to 15 minutes of WAL takes a few minutes), and <code>max_wal_size</code> is disk you must have in <code>pg_wal</code>. Also check that WAL archiving and replication slots are healthy: a failing <code>archive_command</code> or a dead slot keeps WAL forever and fills the disk regardless of <code>max_wal_size</code>.</p>
<blockquote>💡 Real world: "latency spikes every 5 minutes, like a clock" on a write-heavy database is very often checkpoints. Read the <code>log_checkpoints</code> lines (<code>checkpoint complete: wrote 412000 buffers (39.3%)… write=268 s</code>) and the requested/timed ratio before blaming the app.</blockquote>`,
        he: `<p>ה-checkpoint כותב כל דף מלוכלך מ-shared_buffers לקבצי ה-data, כדי ש-crash recovery יוכל להתחיל משם. שני דברים מפעילים אותו: עבר <code>checkpoint_timeout</code> (ברירת מחדל 5 דקות), או שנכתב WAL בגודל <code>max_wal_size</code> (ברירת מחדל 1 GB). בשרת עמוס 1 GB של WAL נכתב בדקה, ולכן ה-checkpoints <em>מאולצים</em> (requested) כל הזמן. זה כואב פעמיים: פרץ של כתיבות לדיסק, ומיד אחרי כל checkpoint השינוי הראשון בכל דף כותב את כל 8 ה-kB שלו ל-WAL (<code>full_page_writes</code>), כך שגם נפח ה-WAL קופץ.</p>
<pre>-- PostgreSQL 17 and later
SELECT num_timed, num_requested, write_time, sync_time, buffers_written
FROM pg_stat_checkpointer;
-- PostgreSQL 16 and earlier
SELECT checkpoints_timed, checkpoints_req FROM pg_stat_bgwriter;

 num_timed | num_requested
-----------+---------------
       112 |          2380      ← 95% forced: max_wal_size is too small</pre>
<p>התיקון הרגיל לשרת OLTP עם הרבה כתיבות:</p>
<pre>checkpoint_timeout = 15min
max_wal_size = 16GB                  # big enough that the timeout fires first
min_wal_size = 2GB
checkpoint_completion_target = 0.9   # default since PG 14: spread writes over 90% of the interval
wal_compression = lz4                # PG 15+: smaller full-page images
log_checkpoints = on                 # default on since PG 15</pre>
<p>המחיר: מרווח ארוך יותר אומר crash recovery ארוך יותר (הרצה מחדש של עד 15 דקות WAL לוקחת כמה דקות), ו-<code>max_wal_size</code> הוא מקום בדיסק שחייב להיות פנוי ב-<code>pg_wal</code>. בדוק גם ש-WAL archiving ו-replication slots תקינים: <code>archive_command</code> שנכשל או slot מת שומרים WAL לנצח וממלאים את הדיסק בלי קשר ל-<code>max_wal_size</code>.</p>
<blockquote>💡 מהשטח: "קפיצות latency כל 5 דקות, כמו שעון" ב-database עם הרבה כתיבות הן מאוד הרבה פעמים checkpoints. קרא את שורות ה-<code>log_checkpoints</code> (<code>checkpoint complete: wrote 412000 buffers (39.3%)… write=268 s</code>) ואת היחס בין requested ל-timed לפני שמאשימים את האפליקציה.</blockquote>`
      }
    },
    {
      h: { en: "Autovacuum: per-table tuning for big tables", he: "כיוונון autovacuum לכל טבלה גדולה בנפרד" },
      body: {
        en: `<p>Why vacuum exists (MVCC, dead tuples, wraparound) is covered in the lesson on PostgreSQL at scale. Here is the knob work. A table is vacuumed when its dead tuples pass:</p>
<pre>autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples
            50              +          0.2                    × rows

10k-row table   →  2,050 dead rows            (fine)
500M-row table  →  100,000,050 dead rows      (way too late)</pre>
<p>PostgreSQL 18 added <code>autovacuum_vacuum_max_threshold</code> (default 100M) to cap that, but big hot tables still get their own settings:</p>
<pre>ALTER TABLE orders SET (
  autovacuum_vacuum_scale_factor  = 0.01,    -- 1% instead of 20%
  autovacuum_vacuum_threshold     = 10000,
  autovacuum_analyze_scale_factor = 0.005,   -- fresher planner stats
  autovacuum_vacuum_cost_limit    = 2000     -- let this table's vacuum work faster
);
-- insert-only tables (logs, events) need vacuum too, for the visibility map (PG 13+):
ALTER TABLE events SET (autovacuum_vacuum_insert_scale_factor = 0.01);</pre>
<p>The speed limit is cost-based: workers spend <code>vacuum_cost_limit</code> (200) "credits", then sleep <code>autovacuum_vacuum_cost_delay</code> (2 ms since PG 12). The limit is <em>shared</em> by all workers, so raising <code>autovacuum_max_workers</code> (3) alone just splits the same budget. On SSDs a global <code>autovacuum_vacuum_cost_limit</code> of 1000-2000 is common.</p>
<pre>-- who needs vacuum, and is it keeping up?
SELECT relname, n_live_tup, n_dead_tup,
       round(100.0*n_dead_tup/nullif(n_live_tup,0),1) AS dead_pct,
       last_autovacuum, autovacuum_count
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;
SELECT * FROM pg_stat_progress_vacuum;   -- what is running right now</pre>
<blockquote>⚠️ Production tip: if <code>n_dead_tup</code> keeps growing while autovacuum runs constantly, tuning is not the problem. Something holds back the cleanup horizon: a long transaction, an idle-in-transaction session, a stale replication slot, or <code>hot_standby_feedback</code> from a replica running a 3-hour report.</blockquote>`,
        he: `<p>למה vacuum קיים (MVCC, dead tuples, wraparound) מוסבר בשיעור על PostgreSQL בקנה מידה גדול. כאן עובדים על הכפתורים. טבלה עוברת vacuum כשכמות ה-dead tuples שלה עוברת את הסף:</p>
<pre>autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples
            50              +          0.2                    × rows

10k-row table   →  2,050 dead rows            (fine)
500M-row table  →  100,000,050 dead rows      (way too late)</pre>
<p>ב-PostgreSQL 18 נוסף <code>autovacuum_vacuum_max_threshold</code> (ברירת מחדל 100 מיליון) כדי לשים לזה תקרה, אבל טבלאות גדולות וחמות עדיין מקבלות הגדרות משלהן:</p>
<pre>ALTER TABLE orders SET (
  autovacuum_vacuum_scale_factor  = 0.01,    -- 1% instead of 20%
  autovacuum_vacuum_threshold     = 10000,
  autovacuum_analyze_scale_factor = 0.005,   -- fresher planner stats
  autovacuum_vacuum_cost_limit    = 2000     -- let this table's vacuum work faster
);
-- insert-only tables (logs, events) need vacuum too, for the visibility map (PG 13+):
ALTER TABLE events SET (autovacuum_vacuum_insert_scale_factor = 0.01);</pre>
<p>מגבלת המהירות מבוססת עלות: ה-workers מוציאים <code>vacuum_cost_limit</code> (200) "נקודות" ואז ישנים <code>autovacuum_vacuum_cost_delay</code> (2 ms מאז PG 12). המגבלה <em>משותפת</em> לכל ה-workers, אז להעלות רק את <code>autovacuum_max_workers</code> (3) פשוט מחלק את אותו תקציב. על SSD נפוץ לקבוע גלובלית <code>autovacuum_vacuum_cost_limit</code> של 1000-2000.</p>
<pre>-- who needs vacuum, and is it keeping up?
SELECT relname, n_live_tup, n_dead_tup,
       round(100.0*n_dead_tup/nullif(n_live_tup,0),1) AS dead_pct,
       last_autovacuum, autovacuum_count
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;
SELECT * FROM pg_stat_progress_vacuum;   -- what is running right now</pre>
<blockquote>⚠️ טיפ לפרודקשן: אם <code>n_dead_tup</code> ממשיך לגדול בזמן ש-autovacuum רץ כל הזמן, הכיוונון הוא לא הבעיה. משהו עוצר את אופק הניקוי: טרנזקציה ארוכה, session שנמצא idle in transaction, replication slot ישן, או <code>hot_standby_feedback</code> מ-replica שמריץ דוח של 3 שעות.</blockquote>`
      }
    },
    {
      h: { en: "Planner costs and the safety rails", he: "עלויות ה-planner ומעקות הבטיחות" },
      body: {
        en: `<p><strong>random_page_cost</strong> (default 4.0) says a random read costs 4× a sequential one, which was true for spinning disks. On SSD/NVMe and cloud block storage set it to <strong>1.1</strong>; otherwise the planner avoids good index scans. With PG 18's asynchronous I/O (<code>io_method = worker</code> by default), <code>effective_io_concurrency</code> (now 16 by default) matters more for bitmap scans and vacuum. Change planner costs one at a time and compare <code>EXPLAIN</code> on your top queries.</p>
<p>The <strong>safety rails</strong> are the cheapest outage prevention you will ever buy. Set them per role, so the app, migrations and humans each get the right limit:</p>
<pre>ALTER ROLE app_rw   SET statement_timeout = '5s';
ALTER ROLE app_rw   SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app_rw   SET lock_timeout = '2s';
ALTER ROLE migrator SET lock_timeout = '3s';        -- DDL gives up instead of queuing everyone
ALTER ROLE analyst  SET statement_timeout = '15min';
ALTER ROLE analyst  SET transaction_timeout = '30min';   -- PG 17+
-- server-wide visibility (postgresql.conf)
log_min_duration_statement = 500ms
log_lock_waits = on            # logs waits longer than deadlock_timeout (1 s)</pre>
<p>Why per role: a global <code>statement_timeout = 5s</code> kills your nightly <code>pg_dump</code> and <code>CREATE INDEX CONCURRENTLY</code>. And <code>idle_in_transaction_session_timeout</code> ends the classic outage where a forgotten <code>BEGIN</code> holds a lock (see the lesson on debugging slow queries and locks). Be careful with <code>idle_session_timeout</code>: poolers keep idle server connections on purpose.</p>
<blockquote>💡 Real world: a good first week as a new DBA on a cluster: dump <code>SELECT name, setting, source FROM pg_settings WHERE source NOT IN ('default','override')</code>, ask why each one was changed, and write the answers into the repo next to the config. Nobody remembers half of them.</blockquote>`,
        he: `<p><strong>random_page_cost</strong> (ברירת מחדל 4.0) אומר שקריאה אקראית עולה פי 4 מקריאה רציפה, מה שהיה נכון לדיסקים מסתובבים. על SSD/NVMe ועל block storage בענן מגדירים <strong>1.1</strong>; אחרת ה-planner נמנע מ-index scans טובים. עם ה-I/O האסינכרוני של PG 18 (<code>io_method = worker</code> כברירת מחדל), ל-<code>effective_io_concurrency</code> (עכשיו 16 כברירת מחדל) יש יותר משקל ב-bitmap scans וב-vacuum. משנים עלויות של ה-planner אחת בכל פעם ומשווים <code>EXPLAIN</code> על ה-queries המובילים.</p>
<p><strong>מעקות הבטיחות</strong> הם המניעה הכי זולה של תקלות שתקנה אי פעם. מגדירים אותם לכל role, כך שהאפליקציה, ה-migrations ובני האדם מקבלים כל אחד את המגבלה שמתאימה לו:</p>
<pre>ALTER ROLE app_rw   SET statement_timeout = '5s';
ALTER ROLE app_rw   SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app_rw   SET lock_timeout = '2s';
ALTER ROLE migrator SET lock_timeout = '3s';        -- DDL gives up instead of queuing everyone
ALTER ROLE analyst  SET statement_timeout = '15min';
ALTER ROLE analyst  SET transaction_timeout = '30min';   -- PG 17+
-- server-wide visibility (postgresql.conf)
log_min_duration_statement = 500ms
log_lock_waits = on            # logs waits longer than deadlock_timeout (1 s)</pre>
<p>למה לכל role: <code>statement_timeout = 5s</code> גלובלי הורג לך את ה-<code>pg_dump</code> של הלילה ואת <code>CREATE INDEX CONCURRENTLY</code>. וההגדרה <code>idle_in_transaction_session_timeout</code> מסיימת את התקלה הקלאסית שבה <code>BEGIN</code> שנשכח מחזיק lock (ראה את השיעור על דיבאג של queries איטיים ו-locks). זהירות עם <code>idle_session_timeout</code>: ה-poolers משאירים connections פתוחים ורדומים בכוונה.</p>
<blockquote>💡 מהשטח: שבוע ראשון טוב כ-DBA חדש על cluster: שולפים <code>SELECT name, setting, source FROM pg_settings WHERE source NOT IN ('default','override')</code>, שואלים למה כל ערך שונה, וכותבים את התשובות ב-repo ליד הקונפיגורציה. על חצי מהם אף אחד לא זוכר.</blockquote>`
      }
    },
    {
      h: { en: "The tuning method, and a starter config", he: "שיטת הכיוונון, וקונפיגורציה להתחלה" },
      body: {
        en: `<p>Tuning is not a list of magic numbers; it is a loop: <strong>measure → change one thing → measure again → write down why</strong>. Most "slow database" problems are queries, indexes and connections, not settings. Settings matter at the edges: memory sizing, checkpoints, vacuum speed, timeouts. A sane starting point for a dedicated 16 vCPU / 64 GB / NVMe OLTP server on PostgreSQL 17-18:</p>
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
<p>Tools like PGTune give similar numbers. Treat them as a first draft, then validate against your own workload: pgbench or a replay of production traffic, before and after, on the same data size.</p>
<blockquote>⚠️ Production tip: after resizing an instance, re-check every value that is a fixed number. A config written for 64 GB on a box resized down to 16 GB is exactly how <code>shared_buffers = 16GB</code> stops the server from starting.</blockquote>`,
        he: `<p>כיוונון הוא לא רשימה של מספרי קסם; הוא לולאה: <strong>מודדים ← משנים דבר אחד ← מודדים שוב ← כותבים למה</strong>. רוב בעיות ה-"database איטי" הן queries, index-ים ו-connections, לא הגדרות. ההגדרות חשובות בקצוות: גודל זיכרון, checkpoints, מהירות vacuum ו-timeouts. נקודת התחלה הגיונית לשרת OLTP ייעודי עם 16 vCPU, זיכרון של 64 GB ו-NVMe, על PostgreSQL 17-18:</p>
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
<p>כלים כמו PGTune נותנים מספרים דומים. תתייחס אליהם כטיוטה ראשונה, ואז תאמת מול ה-workload שלך: pgbench או הרצה חוזרת של traffic מפרודקשן, לפני ואחרי, על אותו גודל data.</p>
<blockquote>⚠️ טיפ לפרודקשן: אחרי שינוי גודל של instance, בדוק מחדש כל ערך שהוא מספר קבוע. קונפיגורציה שנכתבה ל-64 GB על מכונה שהוקטנה ל-16 GB היא בדיוק המצב שבו <code>shared_buffers = 16GB</code> מונע מהשרת לעלות.</blockquote>`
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
    he: "שדרוג minor הוא החלפת binaries ו-restart; שדרוג major משנה את ה-catalog, ולכן צריך pg_upgrade (דקות של downtime, קודם בדיקה עם <code>--check</code>, ואז <code>--link</code> בשביל מהירות) או logical replication ל-cluster חדש (שניות של downtime, יותר חלקים זזים). בשתי הדרכים: בונים מחדש את הסטטיסטיקות של ה-planner לפני שה-traffic מגיע, משדרגים extensions, עושים חזרה גנרלית על data בגודל של פרודקשן, ומחליטים על ה-rollback לפני שמתחילים."
  },
  analogy: {
    en: "A minor upgrade is changing the tyres: same car, back on the road in minutes. A major upgrade is moving house. pg_upgrade is the moving company that carries the furniture overnight while you are locked out; it is fast, but on the first morning you don't know where anything is (no statistics). Logical replication is building the new house next door, furnishing it while you still live in the old one, and walking over when it is ready, as long as you remember the things that do not move by themselves (sequences, schema changes).",
    he: "שדרוג minor הוא החלפת צמיגים: אותה מכונית, חוזרים לכביש תוך דקות. שדרוג major הוא מעבר דירה. pg_upgrade הוא חברת ההובלה שמעבירה את הרהיטים בלילה כשאתה נעול בחוץ; זה מהיר, אבל בבוקר הראשון אתה לא יודע איפה שום דבר נמצא (אין סטטיסטיקות). logical replication הוא לבנות את הבית החדש ליד, לרהט אותו בזמן שאתה עוד גר בישן, ולעבור כשהוא מוכן, בתנאי שאתה זוכר את הדברים שלא עוברים לבד (sequences ושינויי schema)."
  },
  sections: [
    {
      h: { en: "Minor vs major: why one is a restart and the other a project", he: "ההבדל בין minor ל-major: למה אחד הוא restart והשני פרויקט" },
      body: {
        en: `<p>PostgreSQL versions are <code>MAJOR.MINOR</code>: 17.6, 18.1. <strong>Minor</strong> releases (every quarter) only fix bugs and security issues, never change the on-disk format, and are applied by installing new binaries and restarting: seconds, or a switchover on an HA cluster. Skipping them is the real risk; read the release notes for "after upgrading, REINDEX…" lines.</p>
<p><strong>Major</strong> releases (every autumn) may change the system catalogs, the internal format of some data types and indexes, and behaviour. The data directory of version 16 cannot be opened by version 18 binaries. Each major is supported for 5 years; PostgreSQL 13 reached end of life in November 2025, 14 in November 2026. Cloud providers charge extra for "extended support" after that, which is how many teams discover their upgrade project.</p>
<table><tr><th>Method</th><th>Downtime</th><th>Best for</th></tr>
<tr><td><code>pg_dump</code> + <code>pg_restore</code></td><td>Hours (scales with data size)</td><td>Small databases, or changing platform or encoding</td></tr>
<tr><td><code>pg_upgrade --link</code></td><td>Minutes (scales with number of objects, not data size)</td><td>Most self-managed upgrades</td></tr>
<tr><td>Logical replication (blue/green)</td><td>Seconds at the switchover</td><td>Large, critical databases; also cross-platform moves</td></tr></table>
<blockquote>💡 Real world: you may skip versions. Going 13 → 18 in one pg_upgrade is supported and common; you just read every release note in between for incompatibilities (removed functions, changed defaults, the PG 15 change to the public schema privileges).</blockquote>`,
        he: `<p>גרסאות PostgreSQL הן <code>MAJOR.MINOR</code>, למשל 17.6 או 18.1. גרסאות <strong>minor</strong> (כל רבעון) רק מתקנות באגים ובעיות אבטחה, אף פעם לא משנות את הפורמט בדיסק, ומותקנות על ידי החלפת binaries ו-restart: שניות, או switchover ב-cluster עם HA. לדלג עליהן זה הסיכון האמיתי; קרא את ה-release notes וחפש שורות כמו "after upgrading, REINDEX…".</p>
<p>גרסאות <strong>major</strong> (כל סתיו) יכולות לשנות את ה-system catalogs, את הפורמט הפנימי של חלק מסוגי ה-data וה-index-ים, ואת ההתנהגות. ה-binaries של גרסה 18 לא יכולים לפתוח data directory של גרסה 16. כל major נתמכת 5 שנים; PostgreSQL 13 הגיעה ל-end of life בנובמבר 2025, וגרסה 14 בנובמבר 2026. ספקי הענן גובים תוספת על "extended support" אחרי זה, ובדרך הזו הרבה צוותים מגלים שיש להם פרויקט שדרוג.</p>
<table><tr><th>שיטה</th><th>Downtime</th><th>מתאים ל</th></tr>
<tr><td><code>pg_dump</code> + <code>pg_restore</code></td><td>שעות (גדל עם כמות ה-data)</td><td>databases קטנים, או מעבר פלטפורמה או encoding</td></tr>
<tr><td><code>pg_upgrade --link</code></td><td>דקות (גדל עם מספר האובייקטים, לא עם גודל ה-data)</td><td>רוב השדרוגים בניהול עצמי</td></tr>
<tr><td>Logical replication (blue/green)</td><td>שניות ברגע ה-switchover</td><td>databases גדולים וקריטיים; גם מעבר בין פלטפורמות</td></tr></table>
<blockquote>💡 מהשטח: מותר לדלג על גרסאות. מעבר מ-13 ל-18 ב-pg_upgrade אחד נתמך ונפוץ; רק קוראים כל release notes בדרך כדי למצוא חוסר תאימות (פונקציות שהוסרו, ברירות מחדל שהשתנו, השינוי של PG 15 בהרשאות על ה-public schema).</blockquote>`
      }
    },
    {
      h: { en: "pg_upgrade: check, link, and what you give up", he: "הכלי pg_upgrade: בדיקה, link, ועל מה מוותרים" },
      body: {
        en: `<p><code>pg_upgrade</code> creates an empty new cluster, dumps only the <em>schema</em> from the old one, restores it into the new one, and then moves the data files across unchanged. That is why it takes minutes even for terabytes. The mode decides how files move:</p>
<ul><li><code>--copy</code> (default): copies every file. Safe, the old cluster stays usable, but needs 2× disk and time proportional to size.</li>
<li><code>--link</code>: hard links, seconds for any size. After the new cluster starts, the old one must <strong>never</strong> be started again; both point at the same files.</li>
<li><code>--clone</code>: reflinks on XFS/Btrfs/APFS: link speed, copy safety. <code>--swap</code> (PG 18) moves directories, the fastest mode.</li></ul>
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
<p>Run <code>--check</code> days before, not at 02:00. Common failures: an extension package missing for the new version, <code>reg*</code> data types in user tables, unlogged tables or replication slots that need special handling, and a <code>pg_hba.conf</code>/<code>postgresql.conf</code> you forgot to carry over (pg_upgrade does not copy config files).</p>
<p>Streaming replicas are not upgraded by pg_upgrade. Either rebuild them from the new primary (simple, slow for big data) or use the documented <code>rsync --hard-links</code> procedure on the stopped standbys (fast, easy to get wrong). Patroni-managed clusters follow the same idea with their own runbook.</p>
<blockquote>⚠️ Production tip: with <code>--link</code>, your rollback is no longer "start the old cluster". It is a restore from backup or failing over to a standby you deliberately left on the old version. Take a fresh base backup right before, and know how long its restore takes.</blockquote>`,
        he: `<p><code>pg_upgrade</code> יוצר cluster חדש וריק, עושה dump רק ל-<em>schema</em> מהישן, משחזר אותו בחדש, ואז מעביר את קבצי ה-data כמו שהם. בגלל זה זה לוקח דקות גם לטרה-בייטים. ה-mode קובע איך הקבצים עוברים:</p>
<ul><li><code>--copy</code> (ברירת מחדל): מעתיק כל קובץ. בטוח, ה-cluster הישן נשאר שמיש, אבל צריך פי 2 דיסק וזמן שגדל עם הגודל.</li>
<li><code>--link</code>: hard links, שניות לכל גודל. אחרי שה-cluster החדש עלה, את הישן <strong>אסור</strong> להפעיל שוב; שניהם מצביעים על אותם קבצים.</li>
<li><code>--clone</code>: reflinks על XFS, Btrfs או APFS: מהירות של link ובטיחות של copy. האפשרות <code>--swap</code> (מ-PG 18) מזיזה תיקיות שלמות, וזה ה-mode הכי מהיר.</li></ul>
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
<p>מריצים <code>--check</code> כמה ימים לפני, לא ב-02:00 בלילה. כשלונות נפוצים: חבילת extension שחסרה לגרסה החדשה, טיפוסי <code>reg*</code> בטבלאות של המשתמש, unlogged tables או replication slots שצריכים טיפול מיוחד, וקובצי <code>pg_hba.conf</code> או <code>postgresql.conf</code> ששכחת להעביר (pg_upgrade לא מעתיק קובצי קונפיגורציה).</p>
<p>הכלי pg_upgrade לא משדרג streaming replicas. או שבונים אותם מחדש מה-primary החדש (פשוט, איטי ל-data גדול), או שמשתמשים בתהליך המתועד של <code>rsync --hard-links</code> על ה-standbys כשהם עצורים (מהיר, וקל לטעות בו). ב-clusters שמנוהלים ב-Patroni עובדים באותו רעיון עם runbook משלהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם <code>--link</code>, ה-rollback שלך הוא כבר לא "מפעילים את ה-cluster הישן". הוא שחזור מגיבוי, או failover ל-standby שהשארת בכוונה על הגרסה הישנה. קח base backup טרי ממש לפני, ודע כמה זמן לוקח לשחזר אותו.</blockquote>`
      }
    },
    {
      h: { en: "After the upgrade: statistics, extensions, collations", he: "אחרי השדרוג: סטטיסטיקות, extensions ו-collations" },
      body: {
        en: `<p>The most common post-upgrade outage is not a crash. It is <strong>missing planner statistics</strong>. Until PostgreSQL 18, pg_upgrade did not carry <code>pg_statistic</code> over, so the new cluster starts with no idea how many rows match anything, picks nested loops over millions of rows, and the morning traffic falls over. Run this before you open the doors:</p>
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
<p><strong>Extensions</strong>: the new binaries need the extension package built for the new major (PostGIS, pg_cron, TimescaleDB, pgvector…), and some extensions have their own upgrade order (TimescaleDB must be on a version that supports both majors). After the upgrade, <code>ALTER EXTENSION name UPDATE;</code> and check <code>SELECT * FROM pg_available_extensions WHERE installed_version &lt;&gt; default_version;</code>.</p>
<p><strong>Collations</strong>: if the upgrade also moves the OS (for example to a newer glibc, as in the famous glibc 2.28 change), text sort order may change and every B-tree index on text becomes silently wrong. Plan <code>REINDEX</code> for text indexes or use the ICU/builtin collation provider (the <code>builtin</code> C.UTF-8 provider in PG 17+ never changes under you). Check with <code>amcheck</code>'s <code>bt_index_check</code>.</p>
<blockquote>💡 Real world: the upgrade itself took 4 minutes; the incident was the next 40 minutes of slow checkout because ANALYZE was "a step for the morning". Make statistics a gate of the runbook, not a follow-up task.</blockquote>`,
        he: `<p>התקלה הכי נפוצה אחרי שדרוג היא לא crash. היא <strong>סטטיסטיקות חסרות ל-planner</strong>. עד PostgreSQL 18, pg_upgrade לא העביר את <code>pg_statistic</code>, אז ה-cluster החדש עולה בלי מושג כמה שורות מתאימות לכל תנאי, בוחר nested loops על מיליוני שורות, וה-traffic של הבוקר קורס. מריצים את זה לפני שפותחים את הדלתות:</p>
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
<p><strong>Extensions</strong>: ה-binaries החדשים צריכים את חבילת ה-extension שנבנתה לגרסה החדשה (PostGIS, pg_cron, TimescaleDB, pgvector…), ולחלק מה-extensions יש סדר שדרוג משלהם (TimescaleDB חייב להיות בגרסה שתומכת בשתי ה-majors). אחרי השדרוג מריצים <code>ALTER EXTENSION name UPDATE;</code> ובודקים עם <code>SELECT * FROM pg_available_extensions WHERE installed_version &lt;&gt; default_version;</code>.</p>
<p><strong>Collations</strong>: אם השדרוג מעביר גם את מערכת ההפעלה (למשל ל-glibc חדש יותר, כמו בשינוי המפורסם של glibc 2.28), סדר המיון של טקסט עלול להשתנות, וכל B-tree index על טקסט הופך לשגוי בשקט. מתכננים <code>REINDEX</code> ל-index-ים על טקסט, או עוברים ל-collation provider של ICU או builtin (ה-provider <code>builtin</code> עם C.UTF-8, מ-PG 17, לא משתנה מתחת לרגליים). בודקים עם <code>bt_index_check</code> של <code>amcheck</code>.</p>
<blockquote>💡 מהשטח: השדרוג עצמו לקח 4 דקות; התקלה הייתה 40 הדקות שאחריו של checkout איטי, כי ה-ANALYZE היה "משימה לבוקר". הפוך את הסטטיסטיקות לשער ב-runbook, לא למשימת המשך.</blockquote>`
      }
    },
    {
      h: { en: "Near-zero downtime: blue/green with logical replication", he: "כמעט בלי downtime: blue/green עם logical replication" },
      body: {
        en: `<p>Logical replication sends <em>row changes</em> (not WAL bytes), so the subscriber may run a different major version. You build the new cluster (green), let it catch up while the old one (blue) serves traffic, then switch in seconds.</p>
<pre>-- on blue (old, e.g. 14): wal_level = logical (needs a restart, plan it early)
CREATE PUBLICATION upg FOR ALL TABLES;

-- on green (new, 18): schema first, logical replication does not copy DDL
pg_dump --schema-only -d app -h blue | psql -d app -h green
CREATE SUBSCRIPTION upg CONNECTION 'host=blue dbname=app user=repl'
  PUBLICATION upg;        -- initial copy of every table, then streaming changes

-- watch the lag
SELECT subname, received_lsn, latest_end_lsn, latest_end_time FROM pg_stat_subscription;</pre>
<p>What does <strong>not</strong> replicate, and will bite you at cutover:</p>
<ul><li><strong>DDL</strong>: freeze schema changes for the whole window, or apply each one on both sides.</li>
<li><strong>Sequences</strong>: green's sequences still start at 1. At cutover, copy them with <code>setval()</code> (plus a safety gap), or the first insert fails with a duplicate key.</li>
<li><strong>UPDATE/DELETE on tables without a primary key</strong> fail on the publisher unless you set <code>REPLICA IDENTITY FULL</code> (slow) or add a key. Find them before you start.</li>
<li>Large objects, and in older versions TRUNCATE and partitioned tables, need checks against your source version.</li></ul>
<p>Cutover: stop writes (pause the pooler or set the app read-only), wait until lag is 0, sync sequences, run ANALYZE if not done, point the pooler/DNS at green, resume. With PgBouncer <code>PAUSE</code>/<code>RESUME</code> this is often under 30 seconds. For rollback, create a reverse subscription (green → blue) <em>before</em> cutover, so blue keeps receiving new writes for a few days.</p>
<blockquote>💡 Real world: on AWS this is packaged as <strong>RDS Blue/Green Deployments</strong> (logical replication under the hood for PostgreSQL major upgrades, switchover usually under a minute, with guardrails that abort if lag is too high). Cloud SQL offers in-place major upgrades with an automatic pre-upgrade backup. See the lesson on managed databases for the commands; the same caveats on DDL and tables without keys apply.</blockquote>`,
        he: `<p>שכפול לוגי (logical replication) שולח <em>שינויי שורות</em> (לא bytes של WAL), ולכן ה-subscriber יכול לרוץ בגרסה ראשית אחרת. בונים את ה-cluster החדש (green), נותנים לו להשלים פערים בזמן שהישן (blue) משרת traffic, ואז עוברים בתוך שניות.</p>
<pre>-- on blue (old, e.g. 14): wal_level = logical (needs a restart, plan it early)
CREATE PUBLICATION upg FOR ALL TABLES;

-- on green (new, 18): schema first, logical replication does not copy DDL
pg_dump --schema-only -d app -h blue | psql -d app -h green
CREATE SUBSCRIPTION upg CONNECTION 'host=blue dbname=app user=repl'
  PUBLICATION upg;        -- initial copy of every table, then streaming changes

-- watch the lag
SELECT subname, received_lsn, latest_end_lsn, latest_end_time FROM pg_stat_subscription;</pre>
<p>מה <strong>לא</strong> משוכפל, ויכאב לך ברגע המעבר:</p>
<ul><li><strong>DDL</strong>: מקפיאים שינויי schema לכל החלון, או מריצים כל שינוי בשני הצדדים.</li>
<li><strong>Sequences</strong>: ה-sequences ב-green עדיין מתחילים מ-1. ברגע המעבר מעתיקים אותם עם <code>setval()</code> (ועוד מרווח ביטחון), אחרת ה-insert הראשון ייכשל על duplicate key.</li>
<li><strong>UPDATE או DELETE על טבלאות בלי primary key</strong> נכשלים ב-publisher, אלא אם מגדירים <code>REPLICA IDENTITY FULL</code> (איטי) או מוסיפים מפתח. מוצאים אותן לפני שמתחילים.</li>
<li>Large objects, ובגרסאות ישנות גם TRUNCATE וטבלאות עם partitions, דורשים בדיקה מול גרסת המקור שלך.</li></ul>
<p>המעבר עצמו: עוצרים כתיבות (עושים pause ל-pooler או מעבירים את האפליקציה ל-read-only), מחכים שה-lag יגיע ל-0, מסנכרנים sequences, מריצים ANALYZE אם עוד לא, מפנים את ה-pooler או ה-DNS ל-green וממשיכים. עם <code>PAUSE</code> ו-<code>RESUME</code> של PgBouncer זה הרבה פעמים פחות מ-30 שניות. בשביל rollback יוצרים subscription הפוך (מ-green ל-blue) <em>לפני</em> המעבר, כך ש-blue ממשיך לקבל את הכתיבות החדשות עוד כמה ימים.</p>
<blockquote>💡 מהשטח: ב-AWS זה ארוז בתור <strong>RDS Blue/Green Deployments</strong> (מאחורי הקלעים logical replication בשדרוגי major של PostgreSQL, ה-switchover בדרך כלל פחות מדקה, עם מעקות שמבטלים את המעבר אם ה-lag גבוה מדי). Cloud SQL מציע שדרוג major במקום, עם גיבוי אוטומטי לפני השדרוג. הפקודות נמצאות בשיעור על databases מנוהלים; אותן הסתייגויות לגבי DDL וטבלאות בלי מפתח חלות גם שם.</blockquote>`
      }
    },
    {
      h: { en: "The runbook: rehearse, gate, decide rollback first", he: "ה-runbook: חזרה גנרלית, שערים, ו-rollback שמחליטים עליו מראש" },
      body: {
        en: `<p>A major upgrade fails in the preparation, not at 02:00. A runbook that works:</p>
<ol><li><strong>Inventory</strong>: version now and target, extensions and their versions, tables without primary keys, data size and object count (pg_upgrade time grows with the number of tables and indexes), replicas, logical slots, CDC consumers (Debezium must be re-pointed after the move).</li>
<li><strong>Read the release notes</strong> of every major you cross; grep your code for removed functions and changed defaults. Run your test suite against the new version in CI.</li>
<li><strong>Rehearse on a production-sized clone</strong> (restore last night's backup). Time every step. Run your top 50 queries from <code>pg_stat_statements</code> on old and new, and compare plans and latency.</li>
<li><strong>Decide rollback before starting</strong>: copy mode (start the old cluster), a standby left on the old version, or the reverse logical subscription. Write the point of no return into the plan.</li>
<li><strong>Gates on the night</strong>: <code>--check</code> clean → upgrade → statistics done → smoke tests → top queries within 20% of baseline → open traffic. Any red gate means roll back, no debate at 03:00.</li>
<li><strong>After</strong>: watch <code>pg_stat_statements</code> for new top entries for a week, re-enable things you paused (cron jobs, CDC), rebuild replicas, remove the old binaries only when you are sure.</li></ol>
<blockquote>⚠️ Production tip: freeze schema migrations from the day you start the rehearsal until the old cluster is gone. One "small" migration that ran on blue only is how a blue/green cutover breaks the app.</blockquote>`,
        he: `<p>שדרוג major נכשל בהכנה, לא ב-02:00 בלילה. runbook שעובד:</p>
<ol><li><strong>מלאי</strong>: הגרסה הנוכחית ויעד, extensions והגרסאות שלהם, טבלאות בלי primary key, גודל data ומספר אובייקטים (זמן ה-pg_upgrade גדל עם מספר הטבלאות וה-index-ים), replicas, logical slots, ו-consumers של CDC (צריך לכוון מחדש את Debezium אחרי המעבר).</li>
<li><strong>קוראים את ה-release notes</strong> של כל major שעוברים דרכה; מחפשים בקוד פונקציות שהוסרו וברירות מחדל שהשתנו. מריצים את ה-tests מול הגרסה החדשה ב-CI.</li>
<li><strong>חזרה גנרלית על עותק בגודל של פרודקשן</strong> (משחזרים את הגיבוי של הלילה). מודדים זמן לכל שלב. מריצים את 50 ה-queries המובילים מ-<code>pg_stat_statements</code> על הישן ועל החדש, ומשווים plans ו-latency.</li>
<li><strong>מחליטים על rollback לפני שמתחילים</strong>: copy mode (מפעילים את ה-cluster הישן), standby שנשאר על הגרסה הישנה, או ה-subscription ההפוך. כותבים בתוכנית איפה נקודת האל-חזור.</li>
<li><strong>שערים בלילה עצמו</strong>: <code>--check</code> נקי ← שדרוג ← סטטיסטיקות מוכנות ← smoke tests ← ה-queries המובילים בטווח של 20% מה-baseline ← פותחים traffic. כל שער אדום אומר rollback, בלי ויכוחים ב-03:00.</li>
<li><strong>אחרי</strong>: עוקבים שבוע אחרי רשומות חדשות בראש <code>pg_stat_statements</code>, מחזירים את מה שעצרת (cron jobs, CDC), בונים מחדש replicas, ומוחקים את ה-binaries הישנים רק כשאתה בטוח.</li></ol>
<blockquote>⚠️ טיפ לפרודקשן: הקפא schema migrations מהיום שבו מתחילה החזרה הגנרלית ועד שה-cluster הישן נעלם. migration "קטן" אחד שרץ רק על blue הוא בדיוק הדרך שבה מעבר blue/green שובר את האפליקציה.</blockquote>`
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
  analogy: {
    en: "A database is an office building. Roles are badges: the cleaner's badge opens every floor but no safe; the accountant's badge opens finance only. A badge given to a whole department (a group role) is easier to manage than a badge per person. pg_hba.conf is the guard at the entrance who checks which door you came through and how you prove who you are. TLS is the closed car that brings you there, so nobody reads your badge on the way. And pgaudit is the camera at every door: you hope you never need it, but after an incident it is the only thing that answers 'who opened the safe?'",
    he: "כל database הוא בניין משרדים. roles הם כרטיסי כניסה: הכרטיס של המנקה פותח כל קומה אבל אף כספת; הכרטיס של רואה החשבון פותח רק את הנהלת החשבונות. כרטיס שניתן למחלקה שלמה (group role) קל יותר לניהול מכרטיס לכל אדם. pg_hba.conf הוא השומר בכניסה שבודק מאיזו דלת הגעת ואיך אתה מוכיח מי אתה. TLS היא המכונית הסגורה שמביאה אותך לשם, כדי שאף אחד לא יקרא את הכרטיס שלך בדרך. ו-pgaudit היא המצלמה בכל דלת: אתה מקווה שלא תצטרך אותה, אבל אחרי אירוע היא הדבר היחיד שעונה על 'מי פתח את הכספת?'"
  },
  sections: [
    {
      h: { en: "Roles: users and groups are the same thing", he: "ה-roles: משתמשים וקבוצות הם אותו דבר" },
      body: {
        en: `<p>In PostgreSQL there are only <strong>roles</strong>. A "user" is a role with <code>LOGIN</code>; a "group" is a role others are members of. Privileges are granted to roles, and membership passes them on (<code>INHERIT</code>, the default). Every object has exactly one <strong>owner</strong>, and the owner can do anything to it, including <code>DROP</code>, which is why the app should never own its tables.</p>
<p>The four-role pattern that works for almost every service:</p>
<table><tr><th>Role</th><th>LOGIN?</th><th>Can do</th></tr>
<tr><td>app_owner</td><td>No (NOLOGIN)</td><td>Owns the schema and every table</td></tr>
<tr><td>app_migrator</td><td>Yes</td><td>Member of app_owner; runs DDL from CI only</td></tr>
<tr><td>app_rw</td><td>Yes</td><td>SELECT/INSERT/UPDATE/DELETE, use sequences; no DDL</td></tr>
<tr><td>app_ro</td><td>Yes</td><td>SELECT only (analysts, BI, support tools)</td></tr></table>
<pre>CREATE ROLE app_owner NOLOGIN;
CREATE SCHEMA app AUTHORIZATION app_owner;
CREATE ROLE app_migrator LOGIN IN ROLE app_owner;       -- password set via secret manager
CREATE ROLE app_rw LOGIN;
CREATE ROLE app_ro LOGIN;
REVOKE ALL ON DATABASE appdb FROM PUBLIC;                -- nobody connects by default
GRANT CONNECT ON DATABASE appdb TO app_rw, app_ro, app_migrator;</pre>
<p>Use built-in predefined roles instead of superuser where possible: <code>pg_read_all_data</code> / <code>pg_write_all_data</code> (PG 14+), <code>pg_monitor</code> for monitoring agents, <code>pg_signal_backend</code> to cancel queries, <code>pg_maintain</code> (PG 17+) for VACUUM/ANALYZE/REINDEX without ownership. On managed clouds you never get real superuser anyway: RDS gives <code>rds_superuser</code>, Cloud SQL <code>cloudsqlsuperuser</code>.</p>
<blockquote>💡 Real world: the most common finding in a database security review is "the app connects as the owner (or as postgres)". It means one SQL injection can <code>DROP TABLE</code>. Splitting owner and app roles is a one-day change with a very big payoff.</blockquote>`,
        he: `<p>ב-PostgreSQL יש רק <strong>roles</strong>. "משתמש" הוא role עם <code>LOGIN</code>; "קבוצה" היא role שאחרים חברים בו. הרשאות ניתנות ל-roles, וחברות מעבירה אותן הלאה (<code>INHERIT</code>, ברירת המחדל). לכל אובייקט יש <strong>owner</strong> אחד בדיוק, וה-owner יכול לעשות לו הכול, כולל <code>DROP</code>, ולכן האפליקציה אף פעם לא צריכה להיות הבעלים של הטבלאות שלה.</p>
<p>תבנית ארבעת ה-roles שעובדת כמעט לכל service:</p>
<table><tr><th>Role</th><th>LOGIN?</th><th>מה מותר</th></tr>
<tr><td>app_owner</td><td>לא (NOLOGIN)</td><td>הבעלים של ה-schema ושל כל הטבלאות</td></tr>
<tr><td>app_migrator</td><td>כן</td><td>חבר ב-app_owner; מריץ DDL רק מ-CI</td></tr>
<tr><td>app_rw</td><td>כן</td><td>SELECT, INSERT, UPDATE, DELETE ושימוש ב-sequences; בלי DDL</td></tr>
<tr><td>app_ro</td><td>כן</td><td>רק SELECT (אנליסטים, BI, כלי תמיכה)</td></tr></table>
<pre>CREATE ROLE app_owner NOLOGIN;
CREATE SCHEMA app AUTHORIZATION app_owner;
CREATE ROLE app_migrator LOGIN IN ROLE app_owner;       -- password set via secret manager
CREATE ROLE app_rw LOGIN;
CREATE ROLE app_ro LOGIN;
REVOKE ALL ON DATABASE appdb FROM PUBLIC;                -- nobody connects by default
GRANT CONNECT ON DATABASE appdb TO app_rw, app_ro, app_migrator;</pre>
<p>איפה שאפשר, השתמש ב-predefined roles המובנים במקום superuser: <code>pg_read_all_data</code> ו-<code>pg_write_all_data</code> (מ-PG 14), <code>pg_monitor</code> לסוכני ניטור, <code>pg_signal_backend</code> כדי לבטל queries, ו-<code>pg_maintain</code> (מ-PG 17) בשביל VACUUM, ANALYZE ו-REINDEX בלי בעלות. בענן המנוהל אף פעם לא מקבלים superuser אמיתי בכל מקרה: RDS נותן <code>rds_superuser</code>, ו-Cloud SQL נותן <code>cloudsqlsuperuser</code>.</p>
<blockquote>💡 מהשטח: הממצא הכי נפוץ בסקירת אבטחה של database הוא "האפליקציה מתחברת כ-owner (או כ-postgres)". זה אומר ש-SQL injection אחד יכול לעשות <code>DROP TABLE</code>. הפרדה בין ה-role של ה-owner לזה של האפליקציה היא שינוי של יום אחד עם תמורה ענקית.</blockquote>`
      }
    },
    {
      h: { en: "GRANT vs ALTER DEFAULT PRIVILEGES, and the PG 15 public schema", he: "ההבדל בין GRANT ל-ALTER DEFAULT PRIVILEGES, וה-public schema של PG 15" },
      body: {
        en: `<p>The trap every new DBA falls into: <code>GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro;</code> works today, and next week a migration creates a new table and the read-only users get <em>permission denied</em>. <code>GRANT … ON ALL TABLES</code> is a one-time loop over <strong>existing</strong> tables. For future ones you set default privileges, and they apply to objects created <strong>by a specific role</strong>:</p>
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
<p>Notice <code>FOR ROLE app_owner</code>: if the migration connects as <code>app_migrator</code> and creates the table as itself, the defaults don't fire and the table is owned by the wrong role. Make migrations run <code>SET ROLE app_owner;</code> first.</p>
<p><strong>PostgreSQL 15 changed the public schema</strong>: before, every role could <code>CREATE</code> in <code>public</code> (a classic privilege-escalation path through functions with the same name as built-ins). Since 15, only the database owner can, and <code>public</code> is owned by <code>pg_database_owner</code>. Databases upgraded from older versions keep the old, open setting, so run <code>REVOKE CREATE ON SCHEMA public FROM PUBLIC;</code> yourself.</p>
<blockquote>⚠️ Production tip: a <code>SECURITY DEFINER</code> function runs with its owner's privileges. Always pin <code>SET search_path = pg_catalog, app</code> on it, or a user can shadow a function or operator it calls and run code as the owner.</blockquote>`,
        he: `<p>המלכודת שכל DBA חדש נופל בה: <code>GRANT SELECT ON ALL TABLES IN SCHEMA app TO app_ro;</code> עובד היום, ובשבוע הבא migration יוצר טבלה חדשה והמשתמשים של read-only מקבלים <em>permission denied</em>. <code>GRANT … ON ALL TABLES</code> הוא לולאה חד-פעמית על הטבלאות <strong>הקיימות</strong>. לעתידיות מגדירים default privileges, והן חלות על אובייקטים שנוצרו <strong>על ידי role מסוים</strong>:</p>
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
<p>שים לב ל-<code>FOR ROLE app_owner</code>: אם ה-migration מתחבר כ-<code>app_migrator</code> ויוצר את הטבלה בשם עצמו, ה-defaults לא מופעלים והטבלה שייכת ל-role הלא נכון. דאג שה-migrations יריצו קודם <code>SET ROLE app_owner;</code>.</p>
<p><strong>PostgreSQL 15 שינה את ה-public schema</strong>: לפני כן כל role יכול היה לעשות <code>CREATE</code> ב-<code>public</code> (מסלול קלאסי להסלמת הרשאות דרך פונקציות עם שם זהה לפונקציות מובנות). מגרסה 15 רק הבעלים של ה-database יכול, וה-<code>public</code> שייך ל-<code>pg_database_owner</code>. databases ששודרגו מגרסאות ישנות שומרים על ההגדרה הישנה והפתוחה, אז הרץ בעצמך <code>REVOKE CREATE ON SCHEMA public FROM PUBLIC;</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: פונקציה עם <code>SECURITY DEFINER</code> רצה עם ההרשאות של הבעלים שלה. תמיד קבע עליה <code>SET search_path = pg_catalog, app</code>, אחרת משתמש יכול להסתיר פונקציה או אופרטור שהיא קוראת להם ולהריץ קוד בשם הבעלים.</blockquote>`
      }
    },
    {
      h: { en: "Authentication and transport: pg_hba.conf, SCRAM, TLS", he: "אימות ותעבורה: pg_hba.conf, SCRAM ו-TLS" },
      body: {
        en: `<p><code>pg_hba.conf</code> decides who may connect, from where, and how they prove it. It is read <strong>top to bottom, first match wins</strong>, and a reload applies it:</p>
<pre># TYPE    DATABASE  USER          ADDRESS          METHOD
local     all       postgres                       peer           # OS user postgres only
hostssl   appdb     app_rw,app_ro 10.20.0.0/16     scram-sha-256
hostssl   appdb     app_migrator  10.30.5.0/24     scram-sha-256  # CI runners only
hostssl   all       +dba          10.40.0.0/24     cert           # client certs for humans
host      all       all           0.0.0.0/0        reject         # no plaintext, nothing else</pre>
<ul><li><strong>scram-sha-256</strong> is the password method to use (default <code>password_encryption</code> since PG 14). <code>md5</code> is deprecated; <code>trust</code> means "no password", and belongs nowhere except a laptop.</li>
<li><strong>hostssl</strong> lines only match TLS connections; ending with a <code>reject</code> line makes the policy explicit.</li>
<li>Check what the server actually loaded with <code>SELECT * FROM pg_hba_file_rules;</code>, which also shows lines with errors.</li></ul>
<p>TLS is only as good as the client setting. <code>sslmode=require</code> encrypts but does <strong>not</strong> check who answered, so a man-in-the-middle with any certificate wins. Use <code>sslmode=verify-full</code> with the CA bundle (<code>sslrootcert</code>); RDS and Cloud SQL publish theirs. On the server, PG 18 lets you require TLS 1.3 with <code>ssl_min_protocol_version</code>; TLS 1.2 has been the default minimum since PG 12.</p>
<p><strong>MySQL equivalents</strong>: accounts are <code>'user'@'host'</code> pairs, so <code>'app'@'10.20.%'</code> and <code>'app'@'%'</code> are two different accounts. Enforce TLS per account with <code>CREATE USER 'app'@'10.20.%' IDENTIFIED BY '…' REQUIRE SSL;</code> or globally with <code>require_secure_transport = ON</code>. MySQL 8.0 added roles (<code>CREATE ROLE</code>, <code>GRANT role TO user</code>, <code>SET DEFAULT ROLE ALL</code>); <code>caching_sha2_password</code> is the default plugin, and 8.4 disables <code>mysql_native_password</code> by default.</p>`,
        he: `<p><code>pg_hba.conf</code> קובע מי יכול להתחבר, מאיפה, ואיך הוא מוכיח את זה. הוא נקרא <strong>מלמעלה למטה, וההתאמה הראשונה מנצחת</strong>, ו-reload מחיל אותו:</p>
<pre># TYPE    DATABASE  USER          ADDRESS          METHOD
local     all       postgres                       peer           # OS user postgres only
hostssl   appdb     app_rw,app_ro 10.20.0.0/16     scram-sha-256
hostssl   appdb     app_migrator  10.30.5.0/24     scram-sha-256  # CI runners only
hostssl   all       +dba          10.40.0.0/24     cert           # client certs for humans
host      all       all           0.0.0.0/0        reject         # no plaintext, nothing else</pre>
<ul><li><strong>scram-sha-256</strong> היא שיטת הסיסמאות שצריך להשתמש בה (ברירת המחדל של <code>password_encryption</code> מאז PG 14). השיטה <code>md5</code> יצאה משימוש; <code>trust</code> אומרת "בלי סיסמה", ואין לה מקום חוץ מהמחשב הנייד שלך.</li>
<li>שורות <strong>hostssl</strong> מתאימות רק לחיבורי TLS; שורת <code>reject</code> בסוף הופכת את המדיניות למפורשת.</li>
<li>בודקים מה השרת באמת טען עם <code>SELECT * FROM pg_hba_file_rules;</code>, שמראה גם שורות עם שגיאות.</li></ul>
<p>TLS טוב רק כמו ההגדרה בצד הלקוח. <code>sslmode=require</code> מצפין אבל <strong>לא</strong> בודק מי ענה, אז man-in-the-middle עם כל certificate שהוא מנצח. משתמשים ב-<code>sslmode=verify-full</code> עם ה-CA bundle (<code>sslrootcert</code>); RDS ו-Cloud SQL מפרסמים את שלהם. בצד השרת, PG 18 מאפשר לדרוש TLS 1.3 עם <code>ssl_min_protocol_version</code>; TLS 1.2 הוא המינימום כברירת מחדל מאז PG 12.</p>
<p><strong>המקבילות ב-MySQL</strong>: חשבונות הם זוגות של <code>'user'@'host'</code>, אז <code>'app'@'10.20.%'</code> ו-<code>'app'@'%'</code> הם שני חשבונות שונים. אוכפים TLS לכל חשבון עם <code>CREATE USER 'app'@'10.20.%' IDENTIFIED BY '…' REQUIRE SSL;</code> או גלובלית עם <code>require_secure_transport = ON</code>. ב-MySQL 8.0 נוספו roles (<code>CREATE ROLE</code>, <code>GRANT role TO user</code>, <code>SET DEFAULT ROLE ALL</code>); ה-plugin <code>caching_sha2_password</code> הוא ברירת המחדל, וגרסה 8.4 מכבה את <code>mysql_native_password</code> כברירת מחדל.</p>`
      }
    },
    {
      h: { en: "Row-Level Security and audit logging", he: "אבטחה ברמת השורה (RLS) ותיעוד audit" },
      body: {
        en: `<p><strong>Row-Level Security</strong> adds a hidden <code>WHERE</code> to every query on a table, based on a policy: <code>CREATE POLICY tenant_iso ON orders USING (tenant_id = current_setting('app.tenant_id')::int);</code> plus <code>ALTER TABLE orders ENABLE ROW LEVEL SECURITY;</code>. Two things DBAs must know: the table owner and roles with <code>BYPASSRLS</code> skip policies (use <code>FORCE ROW LEVEL SECURITY</code> to apply them to the owner), and policies change query plans, so index the policy columns. The design side (tenant per row vs schema vs database) is in the lesson on multi-tenancy.</p>
<p><strong>Audit</strong> answers "who read or changed what, and when". The standard log only tells you about errors and slow statements. <strong>pgaudit</strong> (available on RDS, Aurora, Cloud SQL and Azure) writes structured audit lines:</p>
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
<p>Also turn on <code>log_connections</code> and <code>log_disconnections</code>, and ship logs off the server (CloudWatch, Cloud Logging, a SIEM) where a compromised DBA account can't delete them. In MySQL: the audit log plugin (Enterprise, Percona Server, MariaDB, and on RDS the MariaDB audit plugin option). In SQL Server: SQL Server Audit.</p>
<blockquote>⚠️ Production tip: <code>pgaudit.log = 'all'</code> on a busy OLTP server can write more log than data and add real latency. Audit DDL, roles and writes globally, and SELECT only on the few sensitive tables through object audit.</blockquote>`,
        he: `<p><strong>Row-Level Security</strong> מוסיף <code>WHERE</code> מוסתר לכל query על טבלה, לפי policy: <code>CREATE POLICY tenant_iso ON orders USING (tenant_id = current_setting('app.tenant_id')::int);</code> ועוד <code>ALTER TABLE orders ENABLE ROW LEVEL SECURITY;</code>. שני דברים ש-DBA חייב לדעת: הבעלים של הטבלה ו-roles עם <code>BYPASSRLS</code> עוקפים את ה-policies (משתמשים ב-<code>FORCE ROW LEVEL SECURITY</code> כדי להחיל אותן גם על הבעלים), ו-policies משנים את ה-plans, אז שים index על העמודות של ה-policy. צד העיצוב (tenant לפי שורה, לפי schema או לפי database) נמצא בשיעור על multi-tenancy.</p>
<p><strong>Audit</strong> עונה על "מי קרא או שינה מה, ומתי". הלוג הרגיל מספר רק על שגיאות ועל statements איטיים. <strong>pgaudit</strong> (זמין ב-RDS, ב-Aurora, ב-Cloud SQL וב-Azure) כותב שורות audit מובנות:</p>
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
<p>הפעל גם <code>log_connections</code> ו-<code>log_disconnections</code>, ושלח את הלוגים אל מחוץ לשרת (CloudWatch, Cloud Logging, SIEM), למקום שבו חשבון DBA שנפרץ לא יכול למחוק אותם. ב-MySQL: ה-audit log plugin (ב-Enterprise, ב-Percona Server, ב-MariaDB, וב-RDS דרך ה-option של MariaDB audit plugin). ב-SQL Server: SQL Server Audit.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>pgaudit.log = 'all'</code> על שרת OLTP עמוס יכול לכתוב יותר לוג מ-data ולהוסיף latency אמיתי. עושים audit גלובלי ל-DDL, roles וכתיבות, ול-SELECT רק על הטבלאות הרגישות המעטות דרך object audit.</blockquote>`
      }
    },
    {
      h: { en: "Cloud IAM authentication and rotating credentials", he: "אימות עם IAM של הענן והחלפת סיסמאות" },
      body: {
        en: `<p>Static passwords leak: into env files, CI logs, screenshots. Two ways to reduce them:</p>
<p><strong>IAM database authentication.</strong> On RDS/Aurora, grant the role <code>rds_iam</code> (PostgreSQL) or use the <code>AWSAuthenticationPlugin</code> (MySQL); the app calls <code>aws rds generate-db-auth-token</code> and uses the token, valid for 15 minutes, as the password over TLS. Cloud SQL has IAM database authentication for users and service accounts, usually through the Cloud SQL Auth Proxy or connectors with automatic token refresh. Azure has Microsoft Entra authentication. The win: no secret to store, access is revoked by removing an IAM permission, and CloudTrail/Audit Logs record who connected. The limits: token generation rate limits on very high connection churn (use a pooler such as RDS Proxy), and some tools don't support it.</p>
<p><strong>Rotation without downtime.</strong> Changing the password of the one user the app uses creates a window where some pods have the old one. The fix is <strong>two users, alternating</strong>:</p>
<pre>-- both are members of app_rw and get its privileges
CREATE ROLE app_rw_a LOGIN IN ROLE app_rw PASSWORD '…';
CREATE ROLE app_rw_b LOGIN IN ROLE app_rw PASSWORD '…';
-- rotation N: change b's password → secret now points to b → app rolls over
--             → after all pods use b, a is idle and is next to rotate</pre>
<p>AWS Secrets Manager implements this as the "alternating users" rotation strategy. MySQL 8.0.14+ has a built-in alternative: <strong>dual passwords</strong> (<code>ALTER USER 'app'@'%' IDENTIFIED BY 'new' RETAIN CURRENT PASSWORD;</code>, then <code>DISCARD OLD PASSWORD</code> when everyone has moved). For the bigger picture of secret managers and short-lived credentials, see the lesson on secrets management.</p>
<blockquote>💡 Real world: dynamic credentials (Vault's database secrets engine creates a user per app instance with a TTL of an hour) are the strongest model, but every pod then has its own role; make sure those roles get privileges through a group role, and that the ones that expire don't own any objects.</blockquote>`,
        he: `<p>סיסמאות סטטיות דולפות: לקובצי env, ללוגים של CI, לצילומי מסך. שתי דרכים לצמצם אותן:</p>
<p><strong>אימות database עם IAM.</strong> ב-RDS וב-Aurora נותנים ל-role את <code>rds_iam</code> (ב-PostgreSQL) או משתמשים ב-<code>AWSAuthenticationPlugin</code> (ב-MySQL); האפליקציה קוראת ל-<code>aws rds generate-db-auth-token</code> ומשתמשת ב-token, שתקף ל-15 דקות, בתור סיסמה מעל TLS. ל-Cloud SQL יש IAM database authentication למשתמשים ול-service accounts, בדרך כלל דרך Cloud SQL Auth Proxy או connectors שמחדשים את ה-token אוטומטית. ב-Azure יש אימות עם Microsoft Entra. הרווח: אין secret לשמור, מבטלים גישה על ידי הסרת הרשאת IAM, ו-CloudTrail או Audit Logs מתעדים מי התחבר. המגבלות: rate limits על יצירת tokens כשיש הרבה חיבורים חדשים (שים pooler כמו RDS Proxy), וחלק מהכלים לא תומכים בזה.</p>
<p><strong>החלפת סיסמה בלי downtime.</strong> החלפת הסיסמה של המשתמש היחיד שהאפליקציה משתמשת בו יוצרת חלון שבו לחלק מה-Pod-ים עדיין יש את הישנה. הפתרון הוא <strong>שני משתמשים, לסירוגין</strong>:</p>
<pre>-- both are members of app_rw and get its privileges
CREATE ROLE app_rw_a LOGIN IN ROLE app_rw PASSWORD '…';
CREATE ROLE app_rw_b LOGIN IN ROLE app_rw PASSWORD '…';
-- rotation N: change b's password → secret now points to b → app rolls over
--             → after all pods use b, a is idle and is next to rotate</pre>
<p>ב-AWS Secrets Manager זו אסטרטגיית הרוטציה "alternating users". ל-MySQL מגרסה 8.0.14 יש חלופה מובנית: <strong>dual passwords</strong> (<code>ALTER USER 'app'@'%' IDENTIFIED BY 'new' RETAIN CURRENT PASSWORD;</code>, ואז <code>DISCARD OLD PASSWORD</code> כשכולם עברו). לתמונה הרחבה של secret managers ו-credentials קצרי חיים, ראה את השיעור על ניהול secrets.</p>
<blockquote>💡 מהשטח: credentials דינמיים (ה-database secrets engine של Vault יוצר משתמש לכל instance של האפליקציה, עם TTL של שעה) הם המודל הכי חזק, אבל אז לכל Pod יש role משלו; דאג שה-roles האלה יקבלו הרשאות דרך group role, ושאלה שפגים לא יהיו הבעלים של שום אובייקט.</blockquote>`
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
    en: "InnoDB wants most of the RAM for its buffer pool, a redo log big enough to absorb write bursts, and short transactions so purge keeps the history list small (MySQL's version of bloat). Replicate with ROW binlogs and GTIDs, don't trust Seconds_Behind_Source blindly, pick Group Replication/InnoDB Cluster or async + semi-sync with an external failover tool, back up with XtraBackup plus binlogs for PITR, and plan around 8.4 LTS now that 8.0 is end-of-life.",
    he: "המנוע InnoDB רוצה את רוב ה-RAM בשביל ה-buffer pool, redo log גדול מספיק כדי לספוג פרצי כתיבה, וטרנזקציות קצרות כדי שה-purge ישמור את ה-history list קטן (הגרסה של MySQL ל-bloat). משכפלים עם binlog במצב ROW ועם GTID, לא סומכים בעיניים עצומות על Seconds_Behind_Source, בוחרים בין Group Replication/InnoDB Cluster לבין async עם semi-sync וכלי failover חיצוני, מגבים עם XtraBackup ועוד binlogs בשביל PITR, ומתכננים סביב 8.4 LTS עכשיו כש-8.0 הגיעה ל-end of life."
  },
  analogy: {
    en: "InnoDB is a busy warehouse. The buffer pool is the shelving inside: the more of it, the fewer trips to the remote storage yard (disk). The redo log is the clipboard where every move is written first, so a crash can be replayed; a tiny clipboard means stopping work every few minutes to copy it out. Undo logs are the 'before' photos kept for anyone still looking at the old layout; one customer who stays in the aisle for six hours forces you to keep every photo since that customer walked in. The binlog is the shipping manifest that other warehouses (replicas) copy from.",
    he: "המנוע InnoDB הוא מחסן עמוס. ה-buffer pool הוא המדפים בפנים: כמה שיותר מהם, פחות נסיעות למגרש האחסון הרחוק (הדיסק). ה-redo log הוא הלוח שעליו כל הזזה נכתבת קודם, כדי שאחרי crash אפשר יהיה להריץ אותה מחדש; לוח קטן מדי אומר לעצור כל כמה דקות ולהעתיק אותו. ה-undo logs הם תמונות ה'לפני' שנשמרות בשביל מי שעדיין מסתכל על הסידור הישן; לקוח אחד שנשאר במעבר שש שעות מכריח אותך לשמור כל תמונה מאז שהוא נכנס. ה-binlog הוא תעודת המשלוח שמחסנים אחרים (replicas) מעתיקים ממנה."
  },
  sections: [
    {
      h: { en: "Memory and the redo log", he: "זיכרון וה-redo log" },
      body: {
        en: `<p>Unlike PostgreSQL, InnoDB does its own caching and opens files with <code>O_DIRECT</code>, bypassing the OS cache. So on a dedicated server the <strong>buffer pool</strong> gets most of the RAM: 50-75% (more on big boxes), leaving room for per-connection buffers, the OS and temp tables. <code>innodb_dedicated_server = ON</code> sizes it (and the redo log) automatically from RAM. The buffer pool can be resized online in chunks.</p>
<pre>SELECT FORMAT_BYTES(@@innodb_buffer_pool_size) AS bp,
       @@innodb_buffer_pool_instances AS inst,
       FORMAT_BYTES(@@innodb_redo_log_capacity) AS redo;

-- hit ratio: reads from disk vs logical reads
SELECT variable_name, variable_value FROM performance_schema.global_status
WHERE variable_name IN ('Innodb_buffer_pool_reads','Innodb_buffer_pool_read_requests',
                        'Innodb_buffer_pool_pages_dirty','Innodb_buffer_pool_wait_free');</pre>
<p><code>Innodb_buffer_pool_wait_free</code> above zero means threads waited for a free page: the pool is too small or flushing can't keep up.</p>
<p>The <strong>redo log</strong> is InnoDB's WAL. Since 8.0.30 it is one setting, <code>innodb_redo_log_capacity</code> (default 100 MB, resizable online), replacing <code>innodb_log_file_size × innodb_log_files_in_group</code>. When the redo fills, InnoDB must flush dirty pages before accepting more writes (a "sync flush"), which shows up as write stalls. Size it to hold about an hour of peak writes:</p>
<pre>-- redo bytes written per minute at peak
SELECT VARIABLE_VALUE INTO @a FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
DO SLEEP(60);
SELECT FORMAT_BYTES(VARIABLE_VALUE - @a) AS redo_per_min FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
-- 120 MiB/min → capacity ≈ 8 GB
SET GLOBAL innodb_redo_log_capacity = 8*1024*1024*1024;</pre>
<p>Durability lives in two settings that must both be 1 for "no committed transaction lost": <code>innodb_flush_log_at_trx_commit = 1</code> (fsync redo at commit) and <code>sync_binlog = 1</code> (fsync binlog at commit). Setting them to 2/0 buys throughput by risking about a second of transactions on an OS crash.</p>
<blockquote>💡 Real world: MySQL 8.4 changed several InnoDB defaults for modern SSD servers (for example <code>innodb_io_capacity</code> 10000, the change buffer and adaptive hash index off by default). After an upgrade from 8.0, compare <code>SHOW VARIABLES</code> before and after instead of assuming.</blockquote>`,
        he: `<p>בניגוד ל-PostgreSQL, InnoDB עושה caching בעצמו ופותח קבצים עם <code>O_DIRECT</code>, כלומר עוקף את ה-cache של מערכת ההפעלה. לכן בשרת ייעודי ה-<strong>buffer pool</strong> מקבל את רוב ה-RAM: 50%-75% (יותר במכונות גדולות), ומשאירים מקום ל-buffers של כל connection, למערכת ההפעלה ולטבלאות זמניות. ההגדרה <code>innodb_dedicated_server = ON</code> קובעת את הגודל שלו (ושל ה-redo log) אוטומטית לפי ה-RAM. אפשר לשנות את גודל ה-buffer pool בלי restart, ב-chunks.</p>
<pre>SELECT FORMAT_BYTES(@@innodb_buffer_pool_size) AS bp,
       @@innodb_buffer_pool_instances AS inst,
       FORMAT_BYTES(@@innodb_redo_log_capacity) AS redo;

-- hit ratio: reads from disk vs logical reads
SELECT variable_name, variable_value FROM performance_schema.global_status
WHERE variable_name IN ('Innodb_buffer_pool_reads','Innodb_buffer_pool_read_requests',
                        'Innodb_buffer_pool_pages_dirty','Innodb_buffer_pool_wait_free');</pre>
<p>אם <code>Innodb_buffer_pool_wait_free</code> גדול מאפס, threads חיכו לדף פנוי: ה-pool קטן מדי או שה-flushing לא עומד בקצב.</p>
<p>ה-<strong>redo log</strong> הוא ה-WAL של InnoDB. מגרסה 8.0.30 זו הגדרה אחת, <code>innodb_redo_log_capacity</code> (ברירת מחדל 100 MB, ואפשר לשנות בלי restart), שמחליפה את <code>innodb_log_file_size × innodb_log_files_in_group</code>. כשה-redo מתמלא, InnoDB חייב לכתוב דפים מלוכלכים לדיסק לפני שהוא מקבל עוד כתיבות ("sync flush"), וזה נראה כמו תקיעות בכתיבה. קובעים גודל שמחזיק בערך שעה של כתיבות בשיא:</p>
<pre>-- redo bytes written per minute at peak
SELECT VARIABLE_VALUE INTO @a FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
DO SLEEP(60);
SELECT FORMAT_BYTES(VARIABLE_VALUE - @a) AS redo_per_min FROM performance_schema.global_status
 WHERE VARIABLE_NAME='Innodb_redo_log_current_lsn';
-- 120 MiB/min → capacity ≈ 8 GB
SET GLOBAL innodb_redo_log_capacity = 8*1024*1024*1024;</pre>
<p>ה-durability יושבת בשתי הגדרות, ושתיהן חייבות להיות 1 כדי ש"אף טרנזקציה שעשתה commit לא תאבד": <code>innodb_flush_log_at_trx_commit = 1</code> (fsync ל-redo ב-commit) ו-<code>sync_binlog = 1</code> (fsync ל-binlog ב-commit). הגדרה של 2 או 0 קונה throughput תמורת סיכון לאבד בערך שנייה של טרנזקציות ב-crash של מערכת ההפעלה.</p>
<blockquote>💡 מהשטח: MySQL 8.4 שינתה כמה ברירות מחדל של InnoDB לטובת שרתי SSD מודרניים (למשל <code>innodb_io_capacity</code> של 10000, וה-change buffer וה-adaptive hash index כבויים כברירת מחדל). אחרי שדרוג מ-8.0, השווה את <code>SHOW VARIABLES</code> לפני ואחרי במקום להניח.</blockquote>`
      }
    },
    {
      h: { en: "Undo, purge and the history list length", he: "ה-undo, ה-purge ואורך ה-history list" },
      body: {
        en: `<p>InnoDB's MVCC keeps old row versions in <strong>undo logs</strong>, not in the table like PostgreSQL. A background <strong>purge</strong> removes undo records once no open transaction's snapshot can still need them. The backlog is the <strong>history list length</strong> (HLL): the number of committed transactions whose undo has not been purged yet. It is MySQL's version of bloat, and it has the same root cause: one long-open transaction.</p>
<pre>SELECT count FROM information_schema.innodb_metrics WHERE name = 'trx_rseg_history_len';
-- or: SHOW ENGINE INNODB STATUS\\G  →  "History list length 4382910"

-- the culprit: oldest open transactions
SELECT trx_id, trx_started, TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS age_s,
       trx_rows_modified, trx_mysql_thread_id, LEFT(trx_query, 60) AS q
FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5;</pre>
<p>Healthy OLTP shows a HLL in the hundreds or low thousands. Millions means trouble: every read has to walk longer version chains (queries slow down for no visible reason), the undo tablespaces grow, and the server spends I/O on purge when it finally catches up. Typical causes: a reporting query or a <code>mysqldump --single-transaction</code> running for hours on the primary, an app that opens a transaction and waits for an HTTP call, or a session in "Sleep" with an open transaction.</p>
<p>Fixes: kill or move the long transaction (to a replica), put a limit on it (<code>max_execution_time</code> for SELECTs, app-side transaction timeouts), raise <code>innodb_purge_threads</code> on busy servers, and alert on HLL &gt; 100k and on the oldest transaction age. Undo tablespaces grown by an incident can be truncated online (<code>innodb_undo_log_truncate = ON</code>).</p>
<blockquote>⚠️ Production tip: the same long transaction also holds metadata locks. The classic MySQL outage is a long SELECT, then an <code>ALTER TABLE</code> waiting for its metadata lock, then every new query queued behind the ALTER (see the lesson on zero-downtime migrations for <code>lock_wait_timeout</code> and gh-ost).</blockquote>`,
        he: `<p>ה-MVCC של InnoDB שומר גרסאות ישנות של שורות ב-<strong>undo logs</strong>, לא בתוך הטבלה כמו PostgreSQL. תהליך <strong>purge</strong> ברקע מוחק רשומות undo ברגע שאף snapshot של טרנזקציה פתוחה כבר לא יכול להזדקק להן. ה-backlog נקרא <strong>history list length</strong> (HLL): מספר הטרנזקציות שעשו commit וה-undo שלהן עוד לא נוקה. זו הגרסה של MySQL ל-bloat, ויש לה אותה סיבת שורש: טרנזקציה אחת שפתוחה הרבה זמן.</p>
<pre>SELECT count FROM information_schema.innodb_metrics WHERE name = 'trx_rseg_history_len';
-- or: SHOW ENGINE INNODB STATUS\\G  →  "History list length 4382910"

-- the culprit: oldest open transactions
SELECT trx_id, trx_started, TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS age_s,
       trx_rows_modified, trx_mysql_thread_id, LEFT(trx_query, 60) AS q
FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5;</pre>
<p>ב-OLTP בריא ה-HLL הוא במאות או באלפים בודדים. מיליונים זו צרה: כל קריאה צריכה ללכת על שרשראות גרסאות ארוכות יותר (queries מואטים בלי סיבה גלויה), ה-undo tablespaces גדלים, והשרת מוציא I/O על purge כשהוא סוף סוף מדביק את הפער. סיבות טיפוסיות: query של דוח או <code>mysqldump --single-transaction</code> שרץ שעות על ה-primary, אפליקציה שפותחת טרנזקציה ומחכה לקריאת HTTP, או session במצב "Sleep" עם טרנזקציה פתוחה.</p>
<p>תיקונים: להרוג את הטרנזקציה הארוכה או להעביר אותה (ל-replica), לשים לה גבול (<code>max_execution_time</code> ל-SELECT, ו-timeouts לטרנזקציות בצד האפליקציה), להעלות את <code>innodb_purge_threads</code> בשרתים עמוסים, ולהתריע על HLL מעל 100 אלף ועל הגיל של הטרנזקציה הכי ישנה. undo tablespaces שגדלו בגלל אירוע אפשר לקצץ בלי downtime (<code>innodb_undo_log_truncate = ON</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אותה טרנזקציה ארוכה מחזיקה גם metadata locks. התקלה הקלאסית של MySQL היא SELECT ארוך, אחריו <code>ALTER TABLE</code> שמחכה ל-metadata lock שלו, ואחריו כל query חדש בתור מאחורי ה-ALTER (ראה את השיעור על migrations בלי downtime לגבי <code>lock_wait_timeout</code> ו-gh-ost).</blockquote>`
      }
    },
    {
      h: { en: "Binlogs, GTIDs and replicas that lie about lag", he: "ה-binlog, ה-GTID ו-replicas שמשקרים לגבי ה-lag" },
      body: {
        en: `<p>MySQL replication ships the <strong>binary log</strong>, a logical log of changes separate from the redo log. Use <code>binlog_format = ROW</code> (the default since 5.7.7; the option itself is deprecated since 8.0.34 because ROW is the future): statement-based replication breaks on non-deterministic statements like <code>UPDATE … LIMIT</code> or <code>NOW()</code>. <code>binlog_row_image = MINIMAL</code> shrinks it, but CDC tools like Debezium usually want <code>FULL</code>.</p>
<p><strong>GTIDs</strong> (<code>gtid_mode = ON</code>, <code>enforce_gtid_consistency = ON</code>) give every transaction a global id like <code>3E11FA47-…:1-4825</code>. A replica knows exactly which transactions it has, so pointing it at a new source after failover is one command instead of hunting for binlog file and position:</p>
<pre>CHANGE REPLICATION SOURCE TO SOURCE_HOST='db2', SOURCE_AUTO_POSITION=1,
  SOURCE_SSL=1;                                    -- 8.0.23+ syntax
START REPLICA;
SHOW REPLICA STATUS\\G
  Replica_IO_Running: Yes
  Replica_SQL_Running: Yes
  Seconds_Behind_Source: 0          ← don't stop reading here
  Retrieved_Gtid_Set: 3E11FA47-…:1-98211
  Executed_Gtid_Set:  3E11FA47-…:1-91877   ← 6,334 transactions not applied yet</pre>
<p>Why <strong>Seconds_Behind_Source lies</strong>: it compares the timestamp of the event being applied to the replica's clock. It shows 0 when the applier is idle even if the I/O thread is minutes behind fetching; it jumps from 0 to 3,000 when a single big transaction starts applying; and it is NULL when replication is broken (alert on NULL, not just on high values). Measure real lag with a heartbeat table written every second on the source (<code>pt-heartbeat</code>) or with <code>performance_schema.replication_applier_status_by_worker</code> (original commit timestamp vs apply timestamp).</p>
<p>Replica throughput: multi-threaded apply is on by default since 8.0.27 (<code>replica_parallel_workers = 4</code>, <code>replica_preserve_commit_order = ON</code>); raise workers when the replica is CPU-idle but behind. Big single transactions (a <code>DELETE</code> of 50M rows) can't be parallelized: batch them on the source.</p>
<p><strong>Semi-sync</strong> (<code>rpl_semi_sync_source_wait_point = AFTER_SYNC</code>) makes the commit wait until at least one replica has <em>received</em> the transaction, so a failover loses nothing. Watch the timeout (<code>rpl_semi_sync_source_timeout</code>, 10 s by default): when no replica answers in time, the source silently falls back to async.</p>`,
        he: `<p>ה-replication של MySQL שולח את ה-<strong>binary log</strong>, לוג לוגי של שינויים, נפרד מה-redo log. משתמשים ב-<code>binlog_format = ROW</code> (ברירת המחדל מאז 5.7.7; האפשרות עצמה מסומנת deprecated מגרסה 8.0.34, כי ROW הוא העתיד): replication לפי statements נשבר על statements לא דטרמיניסטיים כמו <code>UPDATE … LIMIT</code> או <code>NOW()</code>. ההגדרה <code>binlog_row_image = MINIMAL</code> מקטינה אותו, אבל כלי CDC כמו Debezium בדרך כלל רוצים <code>FULL</code>.</p>
<p><strong>GTID</strong> (<code>gtid_mode = ON</code>, <code>enforce_gtid_consistency = ON</code>) נותן לכל טרנזקציה מזהה גלובלי כמו <code>3E11FA47-…:1-4825</code>. ה-replica יודע בדיוק אילו טרנזקציות יש לו, ולכן לכוון אותו ל-source חדש אחרי failover זו פקודה אחת, במקום לחפש קובץ binlog ומיקום:</p>
<pre>CHANGE REPLICATION SOURCE TO SOURCE_HOST='db2', SOURCE_AUTO_POSITION=1,
  SOURCE_SSL=1;                                    -- 8.0.23+ syntax
START REPLICA;
SHOW REPLICA STATUS\\G
  Replica_IO_Running: Yes
  Replica_SQL_Running: Yes
  Seconds_Behind_Source: 0          ← don't stop reading here
  Retrieved_Gtid_Set: 3E11FA47-…:1-98211
  Executed_Gtid_Set:  3E11FA47-…:1-91877   ← 6,334 transactions not applied yet</pre>
<p>למה <strong>Seconds_Behind_Source משקר</strong>: הוא משווה את ה-timestamp של ה-event שמוחל עכשיו לשעון של ה-replica. הוא מראה 0 כשה-applier לא עסוק, גם אם ה-I/O thread מפגר בדקות בהבאת ה-events; הוא קופץ מ-0 ל-3,000 כשטרנזקציה גדולה אחת מתחילה לרוץ; והוא NULL כשה-replication שבור (תתריע על NULL, לא רק על ערכים גבוהים). מודדים lag אמיתי עם טבלת heartbeat שנכתבת כל שנייה ב-source (<code>pt-heartbeat</code>), או עם <code>performance_schema.replication_applier_status_by_worker</code> (ה-timestamp של ה-commit המקורי מול ה-timestamp של ההחלה).</p>
<p>קצב ה-replica: החלה מקבילית עם כמה threads פועלת כברירת מחדל מאז 8.0.27 (<code>replica_parallel_workers = 4</code>, <code>replica_preserve_commit_order = ON</code>); מעלים את מספר ה-workers כשה-replica מפגר אבל ה-CPU שלו פנוי. טרנזקציות ענקיות בודדות (<code>DELETE</code> של 50 מיליון שורות) אי אפשר להריץ במקביל: מחלקים אותן ל-batches כבר ב-source.</p>
<p><strong>Semi-sync</strong> (<code>rpl_semi_sync_source_wait_point = AFTER_SYNC</code>) גורם ל-commit לחכות עד שלפחות replica אחד <em>קיבל</em> את הטרנזקציה, כך ש-failover לא מאבד כלום. שים לב ל-timeout (<code>rpl_semi_sync_source_timeout</code>, 10 שניות כברירת מחדל): כשאף replica לא עונה בזמן, ה-source חוזר בשקט ל-async.</p>`
      }
    },
    {
      h: { en: "High availability: InnoDB Cluster vs async + failover manager", he: "זמינות גבוהה: InnoDB Cluster מול async עם מנהל failover" },
      body: {
        en: `<p>MySQL has two mainstream HA designs, and the interview question is always "which, and why":</p>
<table><tr><th></th><th>Group Replication / InnoDB Cluster</th><th>Async/semi-sync + failover manager</th></tr>
<tr><td>How</td><td>Members certify each transaction through a Paxos-based group; a majority must agree</td><td>Classic source → replicas; a tool (Orchestrator, MHA-style scripts, a cloud control plane) detects failure and promotes</td></tr>
<tr><td>Size</td><td>3, 5 (max 9) members; single-primary by default</td><td>Any number of replicas, cascades, cross-region</td></tr>
<tr><td>Failover</td><td>Built in, seconds; MySQL Router follows the primary</td><td>External tool; you must handle fencing and re-pointing apps (ProxySQL, DNS, VIP)</td></tr>
<tr><td>Data loss</td><td>None for committed transactions (majority has them)</td><td>None with semi-sync AFTER_SYNC, until it falls back to async</td></tr>
<tr><td>Costs</td><td>Write latency includes a group round trip; sensitive to network jitter; large transactions hurt</td><td>More moving parts to own; split brain is your problem</td></tr></table>
<p><strong>InnoDB Cluster</strong> is the package: Group Replication + MySQL Shell (<code>dba.createCluster()</code>, <code>cluster.status()</code>) + MySQL Router. <strong>InnoDB ClusterSet</strong> adds an async replica cluster in another region for DR. In managed clouds, RDS Multi-AZ (block-level sync to a standby, or the two-readable-standby "Multi-AZ DB cluster"), Aurora MySQL, and Cloud SQL HA do this for you.</p>
<p>Whatever you choose, the application side decides your real downtime: connection pools that retry, DNS TTLs that are short, no caching of the primary's IP, and idempotent writes for the ones in flight during the switch.</p>
<blockquote>💡 Real world: at very large scale (hundreds of shards), teams put Vitess or ProxySQL in front and let the orchestration layer handle failover per shard. For one or two important databases, InnoDB Cluster or the managed offering is less to own.</blockquote>`,
        he: `<p>ל-MySQL יש שני תכנוני HA מרכזיים, ושאלת הראיון היא תמיד "איזה, ולמה":</p>
<table><tr><th></th><th>Group Replication / InnoDB Cluster</th><th>Async/semi-sync עם מנהל failover</th></tr>
<tr><td>איך</td><td>החברים מאשרים (certify) כל טרנזקציה דרך קבוצה מבוססת Paxos; רוב צריך להסכים</td><td>source ו-replicas קלאסי; כלי (Orchestrator, סקריפטים בסגנון MHA, או ה-control plane של הענן) מזהה כשל ומקדם replica</td></tr>
<tr><td>גודל</td><td>3 או 5 חברים (עד 9); single-primary כברירת מחדל</td><td>כמה replicas שרוצים, בשרשור, בין regions</td></tr>
<tr><td>Failover</td><td>מובנה, שניות; MySQL Router עוקב אחרי ה-primary</td><td>כלי חיצוני; אתה אחראי ל-fencing ולכיוון האפליקציות מחדש (ProxySQL, DNS, VIP)</td></tr>
<tr><td>איבוד data</td><td>אין, לטרנזקציות שעשו commit (לרוב יש אותן)</td><td>אין עם semi-sync במצב AFTER_SYNC, עד שהוא חוזר ל-async</td></tr>
<tr><td>מחיר</td><td>ה-latency של כתיבה כולל סבב בקבוצה; רגיש לקפיצות ברשת; טרנזקציות גדולות כואבות</td><td>יותר חלקים שבאחריותך; split brain הוא הבעיה שלך</td></tr></table>
<p><strong>InnoDB Cluster</strong> היא החבילה: Group Replication ועוד MySQL Shell (<code>dba.createCluster()</code>, <code>cluster.status()</code>) ועוד MySQL Router. <strong>InnoDB ClusterSet</strong> מוסיף cluster של replica אסינכרוני ב-region אחר בשביל DR. בעננים המנוהלים, RDS Multi-AZ (סנכרון ברמת הבלוק ל-standby, או "Multi-AZ DB cluster" עם שני standbys קריאים), Aurora MySQL ו-Cloud SQL HA עושים את זה בשבילך.</p>
<p>מה שלא תבחר, הצד של האפליקציה קובע את ה-downtime האמיתי: connection pools שעושים retry, DNS TTL קצר, בלי cache לכתובת ה-IP של ה-primary, וכתיבות idempotent לאלה שהיו באוויר בזמן המעבר.</p>
<blockquote>💡 מהשטח: בקנה מידה ענק (מאות shards) צוותים שמים Vitess או ProxySQL מלפנים, ונותנים לשכבת ה-orchestration לנהל failover לכל shard. בשביל database אחד או שניים חשובים, InnoDB Cluster או השירות המנוהל הם פחות דברים לתחזק.</blockquote>`
      }
    },
    {
      h: { en: "Daily health checks with performance_schema and sys", he: "בדיקות בריאות יומיות עם performance_schema ו-sys" },
      body: {
        en: `<p>The slow log, <code>pt-query-digest</code>, top statements by digest and lock waits are in the lesson on debugging slow queries. As a DBA you also want a daily view of the server's shape. The <code>sys</code> schema wraps <code>performance_schema</code> in readable views:</p>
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
<p>Read <code>Threads_running</code>, not <code>Threads_connected</code>: 2,000 connected and 8 running is fine; 300 running on 16 cores is a pile-up (locks, or a plan gone bad). And remember the counters reset at restart, so "unused index" after a restart yesterday means "unused since yesterday".</p>
<blockquote>⚠️ Production tip: before dropping an index from <code>schema_unused_indexes</code>, check every replica (reports may use it only there) and make it invisible first: <code>ALTER TABLE t ALTER INDEX idx INVISIBLE;</code>. If something gets slow, flip it back in a second instead of rebuilding for an hour.</blockquote>`,
        he: `<p>ה-slow log, <code>pt-query-digest</code>, ה-statements המובילים לפי digest ו-lock waits נמצאים בשיעור על דיבאג של queries איטיים. בתור DBA אתה רוצה גם תמונה יומית של מצב השרת. ה-schema <code>sys</code> עוטף את <code>performance_schema</code> ב-views קריאים:</p>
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
<p>קרא את <code>Threads_running</code>, לא את <code>Threads_connected</code>: 2,000 מחוברים ו-8 רצים זה בסדר; 300 רצים על 16 ליבות זה פקק (locks, או plan שהתקלקל). וזכור שהמונים מתאפסים ב-restart, אז "index שלא בשימוש" אחרי restart אתמול אומר "לא בשימוש מאז אתמול".</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני שמוחקים index מ-<code>schema_unused_indexes</code>, בדוק כל replica (דוחות אולי משתמשים בו רק שם) והפוך אותו קודם ל-invisible: <code>ALTER TABLE t ALTER INDEX idx INVISIBLE;</code>. אם משהו מואט, מחזירים אותו בשנייה במקום לבנות מחדש שעה.</blockquote>`
      }
    },
    {
      h: { en: "Backups, PITR and the version calendar", he: "גיבויים, PITR ולוח הגרסאות" },
      body: {
        en: `<p>Logical dumps (<code>mysqldump</code>, or the much faster parallel <code>util.dumpInstance()</code> in MySQL Shell) are fine up to a few hundred GB. Beyond that you take <strong>physical</strong> backups: <strong>Percona XtraBackup</strong> (open source; use the 8.4 line for MySQL 8.4) or <strong>MySQL Enterprise Backup</strong>. They copy InnoDB files while the server runs and then "prepare" them by applying the redo captured during the copy.</p>
<pre>xtrabackup --backup --target-dir=/backups/full --parallel=8 --user=bkp
xtrabackup --prepare --target-dir=/backups/full      # makes the copy consistent
cat /backups/full/xtrabackup_binlog_info             # binlog file, position, GTID set at the backup point

# PITR: restore the full backup, then replay binlogs up to just before the mistake
mysqlbinlog --start-position=4519 --stop-datetime="2026-12-18 14:31:59" \\
  binlog.000812 binlog.000813 | mysql</pre>
<p>PITR only works if the binlogs survive: keep <code>binlog_expire_logs_seconds</code> (default 30 days) longer than your backup interval and copy binlogs off the server continuously. The full restore runbook is in the lesson on restoring from backup.</p>
<p><strong>The version calendar</strong> matters for planning. MySQL now has two tracks: <strong>LTS</strong> releases (8.4, released April 2024, supported for years with bug and security fixes only) and quarterly <strong>Innovation</strong> releases (9.x) with new features and short support. MySQL 8.0 reached end of life in April 2026, so 8.0 servers are now on borrowed time (or on paid extended support in the cloud). Production usually tracks LTS: 8.0 → 8.4 (supported in-place upgrade between consecutive LTS), and the next LTS from the 9.x line when it ships. Watch the 8.4 traps: <code>mysql_native_password</code> is disabled by default (old clients fail to log in), and terminology changed (<code>SHOW SLAVE STATUS</code> and <code>CHANGE MASTER</code> are gone).</p>`,
        he: `<p>גיבויי dump לוגיים (<code>mysqldump</code>, או <code>util.dumpInstance()</code> של MySQL Shell שהוא מקבילי והרבה יותר מהיר) טובים עד כמה מאות GB. מעבר לזה לוקחים גיבויים <strong>פיזיים</strong>: <strong>Percona XtraBackup</strong> (קוד פתוח; לגרסה 8.4 של MySQL משתמשים בקו 8.4 שלו) או <strong>MySQL Enterprise Backup</strong>. הם מעתיקים את קבצי InnoDB בזמן שהשרת רץ, ואז עושים להם "prepare" על ידי החלת ה-redo שנאסף בזמן ההעתקה.</p>
<pre>xtrabackup --backup --target-dir=/backups/full --parallel=8 --user=bkp
xtrabackup --prepare --target-dir=/backups/full      # makes the copy consistent
cat /backups/full/xtrabackup_binlog_info             # binlog file, position, GTID set at the backup point

# PITR: restore the full backup, then replay binlogs up to just before the mistake
mysqlbinlog --start-position=4519 --stop-datetime="2026-12-18 14:31:59" \\
  binlog.000812 binlog.000813 | mysql</pre>
<p>PITR עובד רק אם ה-binlogs שורדים: שמור את <code>binlog_expire_logs_seconds</code> (ברירת מחדל 30 יום) ארוך יותר מהמרווח בין גיבויים, והעתק binlogs אל מחוץ לשרת באופן רציף. ה-runbook המלא לשחזור נמצא בשיעור על שחזור מגיבוי.</p>
<p><strong>לוח הגרסאות</strong> חשוב לתכנון. ל-MySQL יש היום שני מסלולים: גרסאות <strong>LTS</strong> (8.4, שיצאה באפריל 2024 ונתמכת שנים עם תיקוני באגים ואבטחה בלבד), וגרסאות <strong>Innovation</strong> רבעוניות (9.x) עם פיצ'רים חדשים ותמיכה קצרה. MySQL 8.0 הגיעה ל-end of life באפריל 2026, אז שרתי 8.0 חיים עכשיו על זמן שאול (או על extended support בתשלום בענן). פרודקשן בדרך כלל עוקב אחרי LTS: מעבר מ-8.0 ל-8.4 (שדרוג במקום בין LTS עוקבות נתמך), וה-LTS הבאה מקו 9.x כשתצא. שים לב למלכודות של 8.4: <code>mysql_native_password</code> כבוי כברירת מחדל (לקוחות ישנים לא מצליחים להתחבר), והמונחים השתנו (<code>SHOW SLAVE STATUS</code> ו-<code>CHANGE MASTER</code> הוסרו).</p>`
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
      a: { en: "Risk first: which are internet-facing or hold sensitive data, and what's the exposure without security patches (or the cost of extended support in the cloud). Target 8.4 LTS, not an Innovation release. Inventory blockers: auth plugins (mysql_native_password), removed syntax and replication terminology in scripts and tools, changed InnoDB defaults, client library versions. Standardize the path: upgrade replicas first, test with production traffic replay (pt-upgrade or shadow reads), fail over to the upgraded replica, keep the old primary as a rollback replica briefly. Automate it, run waves, and set a yearly LTS cadence so this never becomes an emergency again.", he: "קודם סיכון: אילו מהם חשופים לאינטרנט או מחזיקים data רגיש, ומה החשיפה בלי תיקוני אבטחה (או העלות של extended support בענן). היעד הוא 8.4 LTS, לא גרסת Innovation. מלאי של חסמים: authentication plugins (mysql_native_password), תחביר שהוסר ומונחי replication בסקריפטים ובכלים, ברירות מחדל של InnoDB שהשתנו, גרסאות של ספריות לקוח. מסלול אחיד: משדרגים קודם replicas, בודקים עם הרצה חוזרת של traffic מפרודקשן (pt-upgrade או shadow reads), עושים failover ל-replica המשודרג, ומשאירים את ה-primary הישן כ-replica ל-rollback לזמן קצר. עושים אוטומציה, מריצים בגלים, וקובעים קצב שנתי של LTS כדי שזה לא יהפוך שוב למצב חירום." } }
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
        { en: "The newest 9.x Innovation release every quarter", he: "גרסת ה-Innovation החדשה ביותר של 9.x כל רבעון" },
        { en: "8.4 LTS (or the next LTS once available)", he: "8.4 LTS (או ה-LTS הבאה כשתהיה זמינה)" },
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
  analogy: {
    en: "The transaction log is a notebook on a ring binder. In SIMPLE mode, pages are torn out and reused as soon as they're written to the book (checkpoint). In FULL mode, a page may only be reused after a photocopy of it is filed away (a log backup). Forget to photocopy, and the binder keeps growing until it fills the shelf: the disk. Availability groups are a second office that receives a copy of every page as it's written; a failover cluster instance is the same office with a spare manager waiting in the hallway, sharing the same filing cabinet.",
    he: "ה-transaction log הוא מחברת בקלסר טבעות. במצב SIMPLE, דפים נתלשים וממוחזרים ברגע שהתוכן שלהם נכתב לספר (checkpoint). במצב FULL, מותר למחזר דף רק אחרי שעותק מצולם שלו נשמר בתיק (גיבוי log). שכחת לצלם, והקלסר ממשיך לגדול עד שהוא ממלא את המדף: הדיסק. availability groups הם משרד שני שמקבל עותק של כל דף ברגע שהוא נכתב; failover cluster instance הוא אותו משרד עם מנהל מחליף שמחכה במסדרון, ושניהם חולקים את אותו ארון תיוק."
  },
  sections: [
    {
      h: { en: "Recovery models, and why the log file grew to 400 GB", he: "ה-recovery models, ולמה קובץ ה-log גדל ל-400 GB" },
      body: {
        en: `<p>Every SQL Server database has a data file (<code>.mdf</code>) and a transaction log (<code>.ldf</code>). The log is circular: space inside it is reused once nothing needs those records anymore. What "needs" them depends on the <strong>recovery model</strong>:</p>
<ul><li><strong>SIMPLE</strong>: the log is reusable after each checkpoint. No log backups, so no point-in-time restore: you can only go back to the last full/differential backup. Fine for dev, staging and rebuildable data.</li>
<li><strong>FULL</strong>: log records stay until a <strong>log backup</strong> copies them. This enables point-in-time restore and is required for availability groups. Without scheduled log backups, the log grows until the disk is full.</li>
<li><strong>BULK_LOGGED</strong>: like FULL but minimally logs bulk operations; rarely used, and it weakens PITR for those intervals.</li></ul>
<p>When a log grows, don't guess; ask the server why it can't reuse space:</p>
<pre>SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;

name      recovery_model_desc  log_reuse_wait_desc
orders    FULL                 LOG_BACKUP            ← log backups not running
billing   FULL                 ACTIVE_TRANSACTION    ← one open transaction holds the log
crm       FULL                 AVAILABILITY_REPLICA  ← a secondary is behind / disconnected

SELECT * FROM sys.dm_db_log_space_usage;   -- used % of the current database's log</pre>
<p>Each answer has its fix: schedule log backups (every 5-15 minutes is common), find and end the open transaction (<code>DBCC OPENTRAN</code>), or fix the lagging replica. <strong>Don't</strong> switch to SIMPLE and shrink as a reflex: it breaks the log backup chain, and your PITR is gone until the next full backup.</p>
<blockquote>⚠️ Production tip: set log autogrowth to a fixed size (for example 8 GB, not 10%) and pre-size the log. Thousands of tiny growths create thousands of virtual log files (VLFs), which slow down recovery and AG failover. <code>SELECT COUNT(*) FROM sys.dm_db_log_info(DB_ID());</code> shows the count.</blockquote>`,
        he: `<p>לכל database ב-SQL Server יש קובץ data (<code>.mdf</code>) ו-transaction log (<code>.ldf</code>). ה-log מעגלי: מקום בתוכו נעשה זמין לשימוש חוזר ברגע שאף אחד כבר לא צריך את הרשומות האלה. מי "צריך" אותן תלוי ב-<strong>recovery model</strong>:</p>
<ul><li><strong>SIMPLE</strong>: ה-log זמין לשימוש חוזר אחרי כל checkpoint. אין גיבויי log, ולכן אין שחזור לנקודת זמן: אפשר לחזור רק לגיבוי ה-full או ה-differential האחרון. מתאים ל-dev, ל-staging ול-data שאפשר לבנות מחדש.</li>
<li><strong>FULL</strong>: רשומות log נשארות עד ש-<strong>גיבוי log</strong> מעתיק אותן. זה מאפשר שחזור לנקודת זמן, וזה חובה בשביל availability groups. בלי גיבויי log מתוזמנים, ה-log גדל עד שהדיסק מתמלא.</li>
<li><strong>BULK_LOGGED</strong>: כמו FULL, אבל רושם פעולות bulk באופן מינימלי; נדיר בשימוש, ומחליש את ה-PITR למרווחים האלה.</li></ul>
<p>כשה-log גדל, לא מנחשים; שואלים את השרת למה הוא לא יכול למחזר מקום:</p>
<pre>SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;

name      recovery_model_desc  log_reuse_wait_desc
orders    FULL                 LOG_BACKUP            ← log backups not running
billing   FULL                 ACTIVE_TRANSACTION    ← one open transaction holds the log
crm       FULL                 AVAILABILITY_REPLICA  ← a secondary is behind / disconnected

SELECT * FROM sys.dm_db_log_space_usage;   -- used % of the current database's log</pre>
<p>לכל תשובה יש תיקון משלה: לתזמן גיבויי log (כל 5-15 דקות זה נפוץ), למצוא ולסיים את הטרנזקציה הפתוחה (<code>DBCC OPENTRAN</code>), או לתקן את ה-replica שמפגר. <strong>לא</strong> עוברים ל-SIMPLE ועושים shrink כרפלקס: זה שובר את שרשרת גיבויי ה-log, וה-PITR שלך נעלם עד גיבוי ה-full הבא.</p>
<blockquote>⚠️ טיפ לפרודקשן: קבע autogrowth של ה-log לגודל קבוע (למשל 8 GB, לא 10%) והקצה ל-log גודל מראש. אלפי הגדלות קטנות יוצרות אלפי virtual log files (VLFs), שמאטים recovery ו-failover של AG. הפקודה <code>SELECT COUNT(*) FROM sys.dm_db_log_info(DB_ID());</code> מראה כמה יש.</blockquote>`
      }
    },
    {
      h: { en: "Backups and the restore sequence", he: "גיבויים וסדר השחזור" },
      body: {
        en: `<p>Three backup types chain together: <strong>full</strong> (everything), <strong>differential</strong> (extents changed since the last full) and <strong>log</strong> (log records since the last log backup). A typical schedule: full weekly, differential nightly, log every 15 minutes, all <code>WITH CHECKSUM, COMPRESSION</code>, to a different storage (URL to Azure Blob or S3-compatible storage is built in since 2022).</p>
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
<p>The rules: every step except the last uses <code>NORECOVERY</code>; once you run <code>RECOVERY</code>, you can't apply more logs. When the original database is still there and damaged, take a <strong>tail-log backup</strong> first (<code>BACKUP LOG … WITH NORECOVERY</code>) so you don't lose the last minutes. Restore next to the original (a new name) and copy back the rows, rather than overwriting production. Test with <code>RESTORE VERIFYONLY</code> daily and a real restore regularly (see the lesson on restore runbooks).</p>
<blockquote>💡 Real world: <code>msdb.dbo.backupset</code> holds the history of every backup. "When was the last successful log backup of each FULL database?" is one query and should be an alert.</blockquote>`,
        he: `<p>שלושה סוגי גיבוי מתחברים לשרשרת: <strong>full</strong> (הכול), <strong>differential</strong> (ה-extents שהשתנו מאז ה-full האחרון) ו-<strong>log</strong> (רשומות log מאז גיבוי ה-log הקודם). לוח זמנים טיפוסי: full פעם בשבוע, differential כל לילה, log כל 15 דקות, כולם עם <code>WITH CHECKSUM, COMPRESSION</code>, לאחסון אחר (גיבוי ל-URL של Azure Blob או של אחסון תואם S3 מובנה מגרסה 2022).</p>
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
<p>הכללים: כל שלב חוץ מהאחרון משתמש ב-<code>NORECOVERY</code>; אחרי שהרצת <code>RECOVERY</code> כבר אי אפשר להחיל עוד logs. כשה-database המקורי עדיין קיים ופגוע, לוקחים קודם <strong>tail-log backup</strong> (<code>BACKUP LOG … WITH NORECOVERY</code>) כדי לא לאבד את הדקות האחרונות. משחזרים ליד המקורי (בשם חדש) ומעתיקים חזרה את השורות, במקום לדרוס את הפרודקשן. בודקים עם <code>RESTORE VERIFYONLY</code> כל יום ועם שחזור אמיתי באופן קבוע (ראה את השיעור על runbook לשחזור).</p>
<blockquote>💡 מהשטח: הטבלה <code>msdb.dbo.backupset</code> מחזיקה את ההיסטוריה של כל גיבוי. "מתי היה גיבוי ה-log המוצלח האחרון של כל database במצב FULL?" זה query אחד, וזה צריך להיות התראה.</blockquote>`
      }
    },
    {
      h: { en: "Always On availability groups vs failover cluster instances", he: "מה ההבדל בין availability groups ל-failover cluster instances?" },
      body: {
        en: `<p>Both are "Always On", which confuses everyone. They protect different things:</p>
<table><tr><th></th><th>Availability group (AG)</th><th>Failover cluster instance (FCI)</th></tr>
<tr><td>Unit</td><td>A group of databases</td><td>The whole instance (logins, jobs, all DBs)</td></tr>
<tr><td>Copies of data</td><td>One per replica (log is shipped and replayed)</td><td>One, on shared storage (SAN, S2D, shared disk)</td></tr>
<tr><td>Protects against</td><td>Server loss, storage loss, site loss (with async DR replica)</td><td>Server/OS loss only; the disk is a single point of failure</td></tr>
<tr><td>Readable secondaries</td><td>Yes (reports, backups, DBCC on secondaries)</td><td>No</td></tr>
<tr><td>Client endpoint</td><td>AG listener (a virtual name and IP)</td><td>The FCI's virtual network name</td></tr></table>
<p>AG replicas run in <strong>synchronous commit</strong> (the primary waits for the secondary to harden the log: no data loss, automatic failover possible, extra commit latency, so keep it within a region) or <strong>asynchronous commit</strong> (no waiting, used for a DR replica in another region; failover there is manual and may lose data). Up to 9 replicas (1 primary + 8 secondaries), up to 5 of them synchronous on SQL Server 2019+. The cluster layer is Windows Server Failover Clustering (or Pacemaker on Linux). Standard edition only has <strong>Basic AGs</strong> (2 replicas, 1 database each, not readable).</p>
<p>What AGs <strong>don't</strong> copy: logins, SQL Agent jobs, linked servers, and anything in <code>master</code>/<code>msdb</code>. After failover, apps fail with "login failed" because the SID differs. Script logins with the same SIDs on every replica, or use <strong>contained AGs</strong> (SQL Server 2022), which carry their own master and msdb.</p>
<blockquote>💡 Real world: point connection strings at the listener with <code>MultiSubnetFailover=True</code>, and use <code>ApplicationIntent=ReadOnly</code> to send reporting traffic to a readable secondary through read-only routing.</blockquote>`,
        he: `<p>לשניהם קוראים "Always On", וזה מבלבל את כולם. הם מגינים על דברים שונים:</p>
<table><tr><th></th><th>Availability group (AG)</th><th>Failover cluster instance (FCI)</th></tr>
<tr><td>היחידה</td><td>קבוצה של databases</td><td>ה-instance כולו (logins, jobs, כל ה-databases)</td></tr>
<tr><td>עותקי data</td><td>אחד לכל replica (ה-log נשלח ומורץ מחדש)</td><td>אחד, על אחסון משותף (SAN, S2D, דיסק משותף)</td></tr>
<tr><td>מגן מפני</td><td>אובדן שרת, אובדן אחסון, אובדן אתר (עם replica אסינכרוני ל-DR)</td><td>רק אובדן שרת או מערכת הפעלה; הדיסק הוא single point of failure</td></tr>
<tr><td>Secondaries קריאים</td><td>כן (דוחות, גיבויים, DBCC על ה-secondaries)</td><td>לא</td></tr>
<tr><td>נקודת חיבור ללקוח</td><td>AG listener (שם ו-IP וירטואליים)</td><td>ה-virtual network name של ה-FCI</td></tr></table>
<p>ה-replicas של AG רצים ב-<strong>synchronous commit</strong> (ה-primary מחכה שה-secondary יכתוב את ה-log לדיסק: בלי איבוד data, failover אוטומטי אפשרי, latency נוסף ל-commit, ולכן משאירים את זה בתוך region) או ב-<strong>asynchronous commit</strong> (בלי המתנה, משמש ל-replica של DR ב-region אחר; ה-failover לשם ידני ויכול לאבד data). עד 9 replicas (primary אחד ועוד 8 secondaries), ועד 5 מהם סינכרוניים מגרסה 2019. שכבת ה-cluster היא Windows Server Failover Clustering (או Pacemaker ב-Linux). ב-Standard edition יש רק <strong>Basic AGs</strong> (שני replicas, database אחד בכל אחד, בלי קריאה מה-secondary).</p>
<p>מה AG <strong>לא</strong> מעתיק: logins, SQL Agent jobs, linked servers, וכל מה שנמצא ב-<code>master</code> או ב-<code>msdb</code>. אחרי failover אפליקציות נכשלות עם "login failed" כי ה-SID שונה. מייצרים את ה-logins עם אותו SID בכל replica, או משתמשים ב-<strong>contained AGs</strong> (מגרסה 2022), שמחזיקים master ו-msdb משלהם.</p>
<blockquote>💡 מהשטח: מכוונים את ה-connection strings ל-listener עם <code>MultiSubnetFailover=True</code>, ומשתמשים ב-<code>ApplicationIntent=ReadOnly</code> כדי לשלוח traffic של דוחות ל-secondary קריא דרך read-only routing.</blockquote>`
      }
    },
    {
      h: { en: "Query Store, plan regressions and parameter sniffing", he: "ה-Query Store, ה-plans שנהיו גרועים ו-parameter sniffing" },
      body: {
        en: `<p>SQL Server compiles a plan the first time it sees a query or procedure, using the <strong>parameter values of that first call</strong>, and caches it. That's <strong>parameter sniffing</strong>: usually great, terrible when data is skewed. If the first call was for a customer with 3 orders, the cached plan uses nested loops and key lookups; the next call for a customer with 3 million orders runs that same plan for minutes.</p>
<p><strong>Query Store</strong> (on by default for new databases since SQL Server 2022, and in Azure SQL) is a flight recorder: it keeps every query's plans and runtime stats per time interval, inside the database, so it survives restarts and failovers.</p>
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
<p>Longer-term fixes for sniffing: <code>OPTION (RECOMPILE)</code> for rare, expensive queries (compiles each time); <code>OPTIMIZE FOR (@id UNKNOWN)</code> for an average plan; splitting the procedure by data shape; and on SQL Server 2022 at compatibility level 160, <strong>Parameter Sensitive Plan optimization</strong> keeps several plans per query for different value ranges. Enterprise and Azure SQL can also do <strong>automatic plan correction</strong> (<code>FORCE_LAST_GOOD_PLAN</code>).</p>
<blockquote>⚠️ Production tip: "it was slow, we restarted SQL Server, now it's fast" is usually parameter sniffing: the restart cleared the plan cache and the next first call happened to sniff a good value. Look at Query Store instead of restarting; a restart also empties the buffer pool.</blockquote>`,
        he: `<p>SQL Server מקמפל plan בפעם הראשונה שהוא רואה query או procedure, לפי <strong>ערכי הפרמטרים של הקריאה הראשונה</strong>, ושומר אותו ב-cache. זה <strong>parameter sniffing</strong>: בדרך כלל מצוין, ונורא כשה-data לא אחיד. אם הקריאה הראשונה הייתה ללקוח עם 3 הזמנות, ה-plan השמור משתמש ב-nested loops וב-key lookups; הקריאה הבאה, ללקוח עם 3 מיליון הזמנות, מריצה את אותו plan במשך דקות.</p>
<p><strong>Query Store</strong> (פעיל כברירת מחדל ב-databases חדשים מאז SQL Server 2022, וגם ב-Azure SQL) הוא קופסה שחורה: הוא שומר את ה-plans ואת סטטיסטיקות הריצה של כל query לפי מרווחי זמן, בתוך ה-database עצמו, כך שהוא שורד restarts ו-failovers.</p>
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
<p>תיקונים לטווח ארוך ל-sniffing: <code>OPTION (RECOMPILE)</code> ל-queries נדירים ויקרים (מקמפל בכל פעם); <code>OPTIMIZE FOR (@id UNKNOWN)</code> בשביל plan ממוצע; פיצול ה-procedure לפי צורת ה-data; וב-SQL Server 2022 ברמת תאימות 160, <strong>Parameter Sensitive Plan optimization</strong> שומר כמה plans לכל query לטווחי ערכים שונים. ב-Enterprise וב-Azure SQL יש גם <strong>automatic plan correction</strong> (<code>FORCE_LAST_GOOD_PLAN</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: "היה איטי, עשינו restart ל-SQL Server, ועכשיו מהיר" הוא בדרך כלל parameter sniffing: ה-restart ניקה את ה-plan cache, והקריאה הראשונה הבאה במקרה רחרחה ערך טוב. תסתכל ב-Query Store במקום לעשות restart; restart גם מרוקן את ה-buffer pool.</blockquote>`
      }
    },
    {
      h: { en: "Waits, DMVs, tempdb and index maintenance myths", he: "ה-waits, ה-DMVs, ה-tempdb והמיתוסים של תחזוקת index-ים" },
      body: {
        en: `<p>SQL Server tells you exactly what sessions are waiting for. Two DMVs answer most "it's slow" questions (how workers and schedulers work is in the lesson on workers inside databases):</p>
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
<table><tr><th>Wait</th><th>Means</th></tr>
<tr><td>PAGEIOLATCH_SH</td><td>Reading data pages from disk: missing index, or memory too small</td></tr>
<tr><td>WRITELOG</td><td>Log flush is slow: log disk latency, or many tiny commits</td></tr>
<tr><td>LCK_M_*</td><td>Blocking: follow <code>blocking_session_id</code> to the head blocker</td></tr>
<tr><td>CXPACKET / CXCONSUMER</td><td>Parallelism; check MAXDOP and cost threshold</td></tr>
<tr><td>RESOURCE_SEMAPHORE</td><td>Queries waiting for memory grants (big sorts/hashes)</td></tr>
<tr><td>HADR_SYNC_COMMIT</td><td>Waiting for a synchronous AG secondary</td></tr></table>
<p><strong>tempdb</strong> is shared by the whole instance: temp tables, sorts that spill, row versions for snapshot isolation. Give it several equal-size data files (one per core up to 8 is the usual start, which setup does for you), put it on fast local storage, and watch it on servers using <code>READ_COMMITTED_SNAPSHOT</code>.</p>
<p><strong>Index maintenance myth</strong>: "rebuild every night when fragmentation &gt; 30%". That rule came from spinning disks. On SSD and SAN storage, logical fragmentation rarely matters; nightly rebuilds burn log, I/O and AG bandwidth. Current Microsoft guidance is to measure the benefit. What usually matters more is <strong>up-to-date statistics</strong> (<code>UPDATE STATISTICS</code> or the stats part of maintenance scripts) and page density (lots of half-empty pages after deletes).</p>`,
        he: `<p>SQL Server אומר לך בדיוק למה sessions מחכים. שני DMVs עונים על רוב שאלות ה-"זה איטי" (איך workers ו-schedulers עובדים מוסבר בשיעור על workers בתוך databases):</p>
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
<table><tr><th>Wait</th><th>משמעות</th></tr>
<tr><td>PAGEIOLATCH_SH</td><td>קריאת דפי data מהדיסק: index חסר, או זיכרון קטן מדי</td></tr>
<tr><td>WRITELOG</td><td>כתיבת ה-log איטית: latency בדיסק של ה-log, או הרבה commits קטנטנים</td></tr>
<tr><td>LCK_M_*</td><td>חסימה: הולכים אחרי <code>blocking_session_id</code> עד החוסם הראשי</td></tr>
<tr><td>CXPACKET / CXCONSUMER</td><td>מקביליות; בודקים MAXDOP ואת ה-cost threshold</td></tr>
<tr><td>RESOURCE_SEMAPHORE</td><td>queries שמחכים להקצאת זיכרון (sorts או hashes גדולים)</td></tr>
<tr><td>HADR_SYNC_COMMIT</td><td>המתנה ל-secondary סינכרוני של AG</td></tr></table>
<p><strong>tempdb</strong> משותף לכל ה-instance: טבלאות זמניות, sorts שגולשים, וגרסאות שורות בשביל snapshot isolation. תן לו כמה קובצי data בגודל שווה (קובץ לכל ליבה, עד 8, זו נקודת ההתחלה הרגילה, וההתקנה עושה את זה בשבילך), שים אותו על אחסון מקומי מהיר, ועקוב אחריו בשרתים שמשתמשים ב-<code>READ_COMMITTED_SNAPSHOT</code>.</p>
<p><strong>המיתוס של תחזוקת index-ים</strong>: "לעשות rebuild כל לילה כשה-fragmentation מעל 30%". הכלל הזה הגיע מדיסקים מסתובבים. על SSD ועל אחסון SAN, fragmentation לוגי כמעט לא משנה; rebuild כל לילה שורף log, I/O ורוחב פס של ה-AG. ההנחיה העדכנית של Microsoft היא למדוד את התועלת. מה שבדרך כלל חשוב יותר הוא <strong>סטטיסטיקות עדכניות</strong> (<code>UPDATE STATISTICS</code> או החלק של הסטטיסטיקות בסקריפטי התחזוקה) וצפיפות הדפים (הרבה דפים חצי ריקים אחרי מחיקות).</p>`
      }
    },
    {
      h: { en: "Azure SQL, Managed Instance and RDS for SQL Server", he: "האפשרויות בענן: Azure SQL, Managed Instance ו-RDS" },
      body: {
        en: `<p>In the cloud, "SQL Server" means one of four things, and they behave differently:</p>
<table><tr><th>Option</th><th>What you get</th><th>Watch out for</th></tr>
<tr><td>Azure SQL Database</td><td>A database, not a server. Backups, HA and patching are managed (Business Critical uses an AG inside); PITR 1-35 days; Hyperscale for very large DBs</td><td>No SQL Agent (use elastic jobs), no cross-database queries, some features missing; always on the latest engine</td></tr>
<tr><td>Azure SQL Managed Instance</td><td>A near-complete instance: SQL Agent, cross-DB queries, CLR, Service Broker</td><td>VNet deployment, slower scaling operations; best for lift-and-shift</td></tr>
<tr><td>Amazon RDS for SQL Server</td><td>Managed instance on AWS; Multi-AZ uses AGs or mirroring; automated backups + PITR</td><td>No sysadmin; native .bak backup/restore through stored procedures (<code>msdb.dbo.rds_backup_database</code>) to S3</td></tr>
<tr><td>SQL Server on a VM</td><td>Full control, any feature, your patching and HA</td><td>Licensing cost (per core; Enterprise is about 4× Standard) dominates the bill</td></tr></table>
<p>Version calendar: SQL Server 2025 is current (released November 2025); 2016 left extended support in July 2026, and 2017 follows in October 2027. Plan upgrades the same way as other engines: test with the new compatibility level, compare Query Store before and after, and raise the compatibility level as a separate, reversible step.</p>
<blockquote>💡 Real world: licensing drives architecture in SQL Server shops. A readable AG secondary used for reports needs a license; a passive secondary used only for failover usually doesn't (with Software Assurance). Ask the licensing question before you design the topology.</blockquote>`,
        he: `<p>בענן, "SQL Server" זה אחד מארבעה דברים, והם מתנהגים אחרת:</p>
<table><tr><th>אפשרות</th><th>מה מקבלים</th><th>למה לשים לב</th></tr>
<tr><td>Azure SQL Database</td><td>database, לא שרת. גיבויים, HA ועדכונים מנוהלים (Business Critical משתמש ב-AG בפנים); PITR של 1-35 ימים; Hyperscale ל-databases ענקיים</td><td>אין SQL Agent (משתמשים ב-elastic jobs), אין queries בין databases, חלק מהפיצ'רים חסרים; תמיד על ה-engine העדכני</td></tr>
<tr><td>Azure SQL Managed Instance</td><td>instance כמעט מלא: SQL Agent, queries בין databases, CLR, Service Broker</td><td>פריסה בתוך VNet, פעולות scaling איטיות; הכי מתאים ל-lift-and-shift</td></tr>
<tr><td>Amazon RDS for SQL Server</td><td>instance מנוהל ב-AWS; Multi-AZ משתמש ב-AGs או ב-mirroring; גיבויים אוטומטיים ו-PITR</td><td>אין sysadmin; גיבוי ושחזור של קובצי .bak דרך stored procedures (<code>msdb.dbo.rds_backup_database</code>) אל S3</td></tr>
<tr><td>SQL Server על VM</td><td>שליטה מלאה, כל פיצ'ר, העדכונים וה-HA באחריותך</td><td>עלות הרישוי (לפי ליבה; Enterprise בערך פי 4 מ-Standard) שולטת בחשבון</td></tr></table>
<p>לוח גרסאות: SQL Server 2025 היא הנוכחית (יצאה בנובמבר 2025); גרסה 2016 יצאה מ-extended support ביולי 2026, וגרסה 2017 תצא באוקטובר 2027. מתכננים שדרוגים כמו בכל engine אחר: בודקים עם רמת התאימות החדשה, משווים את Query Store לפני ואחרי, ומעלים את רמת התאימות כצעד נפרד שאפשר להחזיר.</p>
<blockquote>💡 מהשטח: הרישוי מכתיב ארכיטקטורה בארגונים של SQL Server. secondary קריא של AG שמשמש לדוחות צריך רישיון; secondary פסיבי שמשמש רק ל-failover בדרך כלל לא צריך (עם Software Assurance). שאל את שאלת הרישוי לפני שאתה מתכנן את הטופולוגיה.</blockquote>`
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
