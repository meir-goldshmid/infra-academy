window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   AWS Resources (part 3): RDS & Aurora, IoT Core, CloudWatch.
   One deep, practical lesson per service, same skeleton as the other
   aws / azure / gcp resource lessons.
   ========================================================================= */
(function () {
  function t(en, he) { return { en: en, he: he }; }

  /* ---------------------------------------------------------------------- */
  INFRA.lessons.push({
    id: "aws-rds-aurora",
    track: "aws",
    order: 16,
    icon: "🐘",
    level: 3,
    minutes: 20,
    title: t("RDS and Aurora: Topologies, Serverless, Global, Backups and the Bill",
             "RDS ו-Aurora: טופולוגיות, Serverless, Global, גיבויים והחשבון"),
    tldr: t(
      "RDS runs a normal database engine on managed instances and disks; Aurora keeps MySQL or PostgreSQL compute but swaps the disk for a shared 6-copy, 3-AZ storage layer. Pick the topology first (Single-AZ, Multi-AZ instance with a hidden standby, Multi-AZ DB cluster with two readable standbys, or Aurora with up to 15 replicas), then the pricing shape (provisioned, Aurora Serverless with 0 to 384 ACU and auto-pause, I/O-Optimized). Connect through RDS Proxy from Lambda, authenticate with IAM or a Secrets Manager managed password, restore by PITR into a new instance, and watch replica lag, connections and the I/O line on the bill.",
      "RDS מריץ מנוע database רגיל על instances ודיסקים מנוהלים; Aurora משאיר את ה-compute של MySQL או PostgreSQL אבל מחליף את הדיסק בשכבת storage משותפת עם 6 עותקים ב-3 AZs. קודם בוחרים טופולוגיה: Single-AZ, Multi-AZ instance עם standby נסתר, Multi-AZ DB cluster עם שני standbys קריאים, או Aurora עם עד 15 replicas. אחר כך בוחרים צורת תמחור: provisioned, Aurora Serverless מ-0 עד 384 ACU עם auto-pause, או I/O-Optimized. מ-Lambda מתחברים דרך RDS Proxy, מזדהים עם IAM או עם סיסמה מנוהלת ב-Secrets Manager, משחזרים ב-PITR ל-instance חדש, ומסתכלים על replica lag, על מספר החיבורים ועל שורת ה-I/O בחשבון."
    ),
    intro: { en: `<p>It's 09:14, and someone has just run a <code>DELETE</code> without a <code>WHERE</code> on the orders table. You open the console and find a button called "Restore to point in time". Will it roll the database back? Will the application notice? How long will it take? This is a bad moment to find out.</p>
<p>A managed database takes a lot of work off you: AWS patches it, backs it up and fails it over. The decisions stay with you. You choose how many copies there are, who may read from the spare one, how the application logs in, and which line of the bill is going to grow.</p>
<p>This lesson goes through those decisions for RDS and Aurora. By the end you'll be able to choose a topology and defend the choice, create a cluster and restore it, and recognise the bills that surprise people. And you'll know what that button does.</p>`,
      he: `<p>השעה 09:14, ומישהו הריץ כרגע <code>DELETE</code> בלי <code>WHERE</code> על טבלת ההזמנות. אתה פותח את ה-console ומוצא כפתור בשם "Restore to point in time". האם הוא יחזיר את ה-database אחורה? האפליקציה תרגיש? כמה זמן זה ייקח? זה רגע רע לגלות.</p>
<p>database מנוהל מוריד ממך הרבה עבודה: AWS מעדכנת אותו, מגבה אותו ומבצעת לו failover. ההחלטות נשארות אצלך. אתה בוחר כמה עותקים יש, מי רשאי לקרוא מהעותק הרזרבי, איך האפליקציה מתחברת, ואיזו שורה בחשבון הולכת לגדול.</p>
<p>השיעור עובר על ההחלטות האלה ב-RDS וב-Aurora. בסוף תוכל לבחור טופולוגיה ולהגן על הבחירה, ליצור cluster ולשחזר אותו, ולזהות את החשבונות שמפתיעים אנשים. ותדע מה הכפתור הזה עושה.</p>` },
    analogy: t(
      "RDS is renting a house with a twin house next door kept as an exact copy: if yours burns down, you move next door (Multi-AZ instance), but nobody may live in the twin meanwhile. A Multi-AZ DB cluster is three houses where the two neighbours also host guests (readable standbys). Aurora is different: the furniture lives in one big warehouse that keeps six copies of every item in three towns, and the 'houses' are just rooms you attach to the warehouse. Adding a room (replica) takes minutes because nothing has to be moved.",
      "RDS זה לשכור בית עם בית תאום ליד שמוחזק כהעתק מדויק: אם הבית שלך נשרף, אתה עובר לבית הסמוך (Multi-AZ instance), אבל בינתיים אסור לאף אחד לגור בתאום. Multi-AZ DB cluster זה שלושה בתים שבהם שני השכנים גם מארחים אורחים (standbys קריאים). Aurora זה סיפור אחר: הרהיטים נמצאים במחסן ענק אחד ששומר שישה עותקים של כל פריט בשלוש ערים, וה\"בתים\" הם רק חדרים שמחברים למחסן. להוסיף חדר (replica) לוקח דקות, כי לא צריך להעביר שום רהיט."
    ),
    sections: [
      {
        h: t("RDS or Aurora, and when neither", "RDS או Aurora, ומתי אף אחד מהם"),
        body: t(
`<p>Both names cover "a relational database that AWS runs for you", but they are built differently.</p>
<p><strong>Amazon RDS</strong> runs a normal database engine: PostgreSQL, MySQL, MariaDB, Oracle, SQL Server or Db2. Your database is a VM with EBS volumes, and AWS patches it, backs it up and fails it over.</p>
<p><strong>Amazon Aurora</strong> speaks MySQL or PostgreSQL, but the disk is gone. In its place there is a distributed <em>cluster volume</em>, shared by every instance in the cluster. You write the same SQL, and what changes is how it fails and what it costs.</p>
<p>Use the table to make a first choice. Start from your need and not from the product:</p>
<table>
<tr><th>Need</th><th>Pick</th></tr>
<tr><td>Small app, dev/test, one AZ is acceptable</td><td>RDS Single-AZ (or Aurora Serverless with auto-pause)</td></tr>
<tr><td>Production OLTP, standard engine, predictable load</td><td>RDS Multi-AZ instance, or Multi-AZ DB cluster for faster failover and 2 readable standbys</td></tr>
<tr><td>Read-heavy, many replicas, fast failover, storage that grows by itself</td><td>Aurora provisioned</td></tr>
<tr><td>Spiky or idle-most-of-the-day load</td><td>Aurora Serverless (ACU-based, scales in place, can pause at 0 ACU)</td></tr>
<tr><td>Readers in other regions, regional DR with RPO around a second</td><td>Aurora Global Database</td></tr>
<tr><td>Oracle / SQL Server licensing or features</td><td>RDS for Oracle / SQL Server (Aurora doesn't speak them)</td></tr>
</table>
<p><strong>Sometimes the answer is something else.</strong> If you read and write by key at huge scale and need single-digit-millisecond latency, look at DynamoDB. If several regions must accept writes at the same time, look at Aurora DSQL or at a <a href="#/lesson/staff-multi-region-data">multi-region design</a>. And for analytics over terabytes use Redshift or Athena, not a bigger RDS instance.</p>
<p>If you want the wider picture first, <a href="#/lesson/db-managed-cloud">the lesson on managed databases</a> compares managed Postgres across clouds and explains Aurora's storage, parameter groups and blue/green upgrades. Here we stay with the person who operates it on AWS, and the first thing that person must decide is how many copies to keep.</p>`,
`<p>שני השמות מכסים "database רלציוני ש-AWS מריצה בשבילך", אבל הם בנויים אחרת.</p>
<p><strong>Amazon RDS</strong> מריץ מנוע רגיל: PostgreSQL, MySQL, MariaDB, Oracle, SQL Server או Db2. ה-database שלך הוא VM עם EBS volumes, ו-AWS מעדכנת אותו, מגבה אותו ומבצעת לו failover.</p>
<p><strong>Amazon Aurora</strong> מדבר MySQL או PostgreSQL, אבל הדיסק נעלם. במקומו יש <em>cluster volume</em> מבוזר, שכל ה-instances ב-cluster חולקים. אתה כותב אותו SQL, ומה שמשתנה הוא איך זה נכשל וכמה זה עולה.</p>
<p>השתמש בטבלה לבחירה ראשונה. התחל מהצורך שלך, לא מהמוצר:</p>
<table>
<tr><th>צורך</th><th>בחירה</th></tr>
<tr><td>אפליקציה קטנה, dev/test, AZ אחד מספיק</td><td>RDS Single-AZ (או Aurora Serverless עם auto-pause)</td></tr>
<tr><td>OLTP ב-production, מנוע סטנדרטי, עומס צפוי</td><td>RDS Multi-AZ instance, או Multi-AZ DB cluster בשביל failover מהיר יותר ושני standbys קריאים</td></tr>
<tr><td>הרבה קריאות, הרבה replicas, failover מהיר, storage שגדל לבד</td><td>Aurora provisioned</td></tr>
<tr><td>עומס קופצני, או כזה שרוב היום לא עושה כלום</td><td>Aurora Serverless (לפי ACU, גדל במקום, יכול לעצור ב-0 ACU)</td></tr>
<tr><td>קוראים ב-regions אחרים, DR אזורי עם RPO של בערך שנייה</td><td>Aurora Global Database</td></tr>
<tr><td>רישוי או פיצ'רים של Oracle או SQL Server</td><td>RDS for Oracle או SQL Server (Aurora לא מדבר אותם)</td></tr>
</table>
<p><strong>לפעמים התשובה היא משהו אחר.</strong> אם אתה קורא וכותב לפי key בסקייל ענק וצריך latency של מילישניות בודדות, הסתכל על DynamoDB. אם כמה regions חייבים לקבל כתיבות באותו זמן, הסתכל על Aurora DSQL או על <a href="#/lesson/staff-multi-region-data">תכנון multi-region</a>. ולאנליטיקה על טרה-בייטים השתמש ב-Redshift או ב-Athena, לא ב-instance גדול יותר של RDS.</p>
<p>אם אתה רוצה קודם את התמונה הרחבה, <a href="#/lesson/db-managed-cloud">השיעור על databases מנוהלים</a> משווה Postgres מנוהל בין העננים ומסביר את ה-storage של Aurora, parameter groups ושדרוגי blue/green. כאן אנחנו נשארים עם מי שמפעיל את זה ב-AWS, והדבר הראשון שהוא צריך להחליט הוא כמה עותקים להחזיק.</p>`
        )
      },
      {
        h: t("How many copies, and who may read them: topologies, storage and backups", "כמה עותקים, ומי קורא מהם: טופולוגיות, storage וגיבויים"),
        body: t(
`<p>The most important decision is the HA (high availability) topology: what takes over when the main instance dies. These are the four options as of 2026. Compare the last two columns, because that is where they really differ:</p>
<table>
<tr><th>Topology</th><th>Copies and replication</th><th>Readable standby?</th><th>Typical failover</th></tr>
<tr><td>RDS Single-AZ</td><td>1 instance, EBS replicated inside the AZ</td><td>-</td><td>Minutes (instance recovery or restore)</td></tr>
<tr><td>RDS Multi-AZ <em>instance</em></td><td>1 standby in another AZ, synchronous block-level</td><td>No</td><td>~60-120 s</td></tr>
<tr><td>RDS Multi-AZ <em>DB cluster</em> (MySQL, PostgreSQL)</td><td>Writer + 2 readers in 3 AZs, semi-synchronous (1 reader must ack), local NVMe instance classes (<code>db.r6gd</code>, <code>db.m6gd</code>...)</td><td>Yes, 2</td><td>Typically under 35 s, longer if replica lag is high</td></tr>
<tr><td>Aurora</td><td>Cluster volume: 6 copies across 3 AZs, writes need 4/6; up to 15 replicas share it</td><td>Yes, up to 15</td><td>~30 s</td></tr>
</table>
<p>Notice the second row. In a classic Multi-AZ instance you pay for a standby that nobody can read from. It is there only for the bad day.</p>
<p><strong>An RDS read replica is a different thing, and it isn't HA.</strong> It is a separate instance with its own storage, fed by the engine's <em>asynchronous</em> replication. You can have up to 15 per source for MySQL, MariaDB and PostgreSQL, also in other regions. You promote it by hand, and whatever was still inside <code>ReplicaLag</code> is lost. Aurora replicas read the same volume as the writer, so <code>AuroraReplicaLag</code> is usually well under 100 ms. Aurora can also add and remove replicas automatically (except on secondaries of a Global Database), which RDS doesn't do.</p>
<p><strong>Storage</strong> is where the two products part ways. RDS uses gp3 (3,000 IOPS as a baseline, more for extra money) or io2 for guaranteed IOPS, up to 64 TiB. It can grow by itself, but it never shrinks. Aurora's volume grows automatically, up to 256 TiB on recent versions, and on current versions it shrinks when you drop data.</p>
<p>Aurora also asks you how to pay for storage. In <strong>Standard</strong> you pay for every million I/O requests. In <strong>I/O-Optimized</strong> there is no I/O charge, but the instances and the storage cost more. AWS says it wins once I/O is 25% or more of the Aurora bill. You can move from Standard to I/O-Optimized once every 30 days, and back at any time.</p>
<p><strong>Aurora Serverless</strong> (AWS has dropped the "v2") replaces the instance size with a range. Capacity is measured in ACUs, each about 2 GiB of RAM with matching CPU and network. It moves in steps as small as 0.5 ACU without dropping connections. The range is 0-256 ACU on recent engines, and 0-384 on the newest platform version.</p>
<p><strong>A minimum of 0 turns on auto-pause.</strong> After <code>SecondsUntilAutoPause</code> with no user connections (300 seconds by default and at least, 86,400 at most) the instance pauses. You stop paying for compute and still pay for storage. Waking up takes about 15 seconds, or 30 and more after 24 hours of sleep. It never pauses if RDS Proxy is attached, if the cluster is in a Global Database, or if logical or binlog replication is on. Readers in promotion tiers 0-1 follow the size of the writer, which makes them good failover targets, while tiers 2-15 scale on their own.</p>
<p><strong>Aurora Global Database</strong> protects you from losing a whole region. It has one primary region and up to 10 read-only secondary regions, replicated in the storage layer with a lag that is typically under 1 second. A <em>switchover</em> is planned and loses nothing. A <em>failover</em>, after a region outage, loses what was inside the lag. After either one, a global writer endpoint follows the new primary.</p>
<p>All these copies have one weakness: they copy mistakes too. The <code>DELETE</code> from 09:14 reaches the replicas almost immediately, and only <strong>backups</strong> help. Automated backups keep a daily snapshot and the transaction logs for 1-35 days, while 0 turns them off, and point-in-time restore (PITR) with them. You can restore to any second up to <code>LatestRestorableTime</code>, usually a few minutes ago.</p>
<p>And here is what the button does: a restore <em>always creates a new instance or cluster</em>, with a new endpoint. The old one stays as it is. Manual snapshots are kept until you delete them, even after the database itself is gone, and AWS Backup handles copies to other accounts and regions. Let's create a cluster and restore it.</p>`,
`<p>ההחלטה הכי חשובה היא טופולוגיית ה-HA (זמינות גבוהה): מה תופס פיקוד כשה-instance הראשי מת. אלה ארבע האפשרויות נכון ל-2026. השווה את שתי העמודות האחרונות, כי שם ההבדל האמיתי:</p>
<table>
<tr><th>טופולוגיה</th><th>עותקים ושכפול</th><th>Standby קריא?</th><th>Failover טיפוסי</th></tr>
<tr><td>RDS Single-AZ</td><td>Instance אחד, EBS משוכפל בתוך ה-AZ</td><td>-</td><td>דקות (שחזור instance או restore)</td></tr>
<tr><td>RDS Multi-AZ <em>instance</em></td><td>Standby אחד ב-AZ אחר, סינכרוני ברמת הבלוק</td><td>לא</td><td>~60-120 s</td></tr>
<tr><td>RDS Multi-AZ <em>DB cluster</em> (MySQL, PostgreSQL)</td><td>Writer ועוד 2 readers ב-3 AZs, חצי-סינכרוני (reader אחד חייב לאשר), instance classes עם NVMe מקומי (<code>db.r6gd</code>, <code>db.m6gd</code>...)</td><td>כן, 2</td><td>בדרך כלל פחות מ-35 s, יותר אם ה-replica lag גבוה</td></tr>
<tr><td>Aurora</td><td>Cluster volume: 6 עותקים ב-3 AZs, כתיבה צריכה 4 מתוך 6; עד 15 replicas חולקים אותו</td><td>כן, עד 15</td><td>~30 s</td></tr>
</table>
<p>שים לב לשורה השנייה. ב-Multi-AZ instance הקלאסי אתה משלם על standby שאף אחד לא יכול לקרוא ממנו. הוא שם רק בשביל היום הרע.</p>
<p><strong>read replica של RDS הוא דבר אחר, והוא לא HA.</strong> זה instance נפרד עם storage משלו, שמוזן בשכפול <em>אסינכרוני</em> של המנוע. אפשר להחזיק עד 15 לכל מקור ב-MySQL, ב-MariaDB וב-PostgreSQL, גם ב-regions אחרים. את ה-promotion עושים ידנית, ומה שעוד היה בתוך ה-<code>ReplicaLag</code> הולך לאיבוד. replicas של Aurora קוראים מאותו volume של ה-writer, ולכן <code>AuroraReplicaLag</code> הוא בדרך כלל הרבה מתחת ל-100 ms. Aurora גם יודע להוסיף ולהוריד replicas אוטומטית (חוץ מ-secondaries של Global Database), ו-RDS לא עושה את זה.</p>
<p><strong>ב-storage</strong> שני המוצרים נפרדים. RDS משתמש ב-gp3 (בסיס של 3,000 IOPS, ואפשר לקנות עוד) או ב-io2 ל-IOPS מובטח, עד 64 TiB. הוא יכול לגדול לבד, אבל אף פעם לא קטן. ה-volume של Aurora גדל אוטומטית, עד 256 TiB בגרסאות חדשות, ובגרסאות עדכניות גם קטן כשמוחקים מידע.</p>
<p>Aurora גם שואל אותך איך לשלם על ה-storage. ב-<strong>Standard</strong> משלמים על כל מיליון בקשות I/O. ב-<strong>I/O-Optimized</strong> אין חיוב על I/O, אבל ה-instances וה-storage יקרים יותר. לפי AWS הוא משתלם מהרגע שה-I/O הוא 25% או יותר מחשבון ה-Aurora. מ-Standard ל-I/O-Optimized אפשר לעבור פעם ב-30 ימים, ובחזרה בכל זמן.</p>
<p><strong>Aurora Serverless</strong> (AWS כבר הורידה את ה-"v2") מחליף את גודל ה-instance בטווח. הקיבולת נמדדת ב-ACUs, וכל ACU הוא בערך 2 GiB של RAM עם CPU ורשת בהתאם. היא זזה בצעדים קטנים, עד 0.5 ACU, בלי לנתק חיבורים. הטווח הוא 0-256 ACU במנועים חדשים, ו-0-384 ב-platform version החדש ביותר.</p>
<p><strong>מינימום של 0 מדליק auto-pause.</strong> אחרי <code>SecondsUntilAutoPause</code> בלי חיבורי משתמשים (300 שניות כברירת מחדל וכמינימום, ו-86,400 לכל היותר) ה-instance נעצר. מפסיקים לשלם על compute, וממשיכים לשלם על storage. ההתעוררות לוקחת בערך 15 שניות, או 30 ומעלה אחרי 24 שעות של שינה. הוא אף פעם לא נעצר אם מחובר אליו RDS Proxy, אם ה-cluster חלק מ-Global Database, או אם logical replication או binlog replication דלוקים. readers ב-promotion tiers 0-1 עוקבים אחרי הגודל של ה-writer, ולכן הם יעדי failover טובים. ב-tiers 2-15 הם משנים גודל בעצמם.</p>
<p><strong>Aurora Global Database</strong> מגן עליך מאובדן של region שלם. יש בו region ראשי אחד ועד 10 regions משניים לקריאה בלבד, עם שכפול בשכבת ה-storage ו-lag שבדרך כלל קטן משנייה 1. ב-<em>switchover</em>, שהוא מתוכנן, לא הולך לאיבוד כלום. ב-<em>failover</em>, אחרי נפילה של region, מאבדים את מה שהיה בתוך ה-lag. אחרי כל אחד מהם, global writer endpoint עוקב אחרי ה-primary החדש.</p>
<p>לכל העותקים האלה יש חולשה אחת: הם מעתיקים גם טעויות. ה-<code>DELETE</code> של 09:14 מגיע ל-replicas כמעט מיד, ורק <strong>גיבויים</strong> עוזרים. automated backups שומרים snapshot יומי ואת ה-transaction logs ל-1-35 ימים. ערך 0 מכבה אותם, ואיתם את ה-point-in-time restore (בקיצור PITR). אפשר לשחזר לכל שנייה עד <code>LatestRestorableTime</code>, שהוא בדרך כלל לפני כמה דקות.</p>
<p>וזה מה שהכפתור עושה: שחזור <em>תמיד יוצר instance או cluster חדש</em>, עם endpoint חדש. הישן נשאר כמו שהוא. manual snapshots נשמרים עד שמוחקים אותם, גם אחרי שה-database עצמו נמחק, ו-AWS Backup מטפל בהעתקות ל-accounts ול-regions אחרים. בוא ניצור cluster ונשחזר אותו.</p>`
        )
      },
      {
        h: t("Hands-on: create a cluster, restore it, log in without a password", "Hands-on: יוצרים cluster, משחזרים אותו ומתחברים בלי סיסמה"),
        body: t(
`<p>We'll build an Aurora PostgreSQL cluster that sleeps when nobody uses it. Look for three choices in the command: the capacity that starts at 0, a master password that AWS creates and rotates in Secrets Manager, and IAM authentication.</p>
<pre>aws rds create-db-cluster --db-cluster-identifier orders-pg \\
  --engine aurora-postgresql --engine-version 16.8 \\
  --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=16,SecondsUntilAutoPause=900 \\
  --master-username app_admin --manage-master-user-password \\
  --enable-iam-database-authentication --storage-encrypted \\
  --db-subnet-group-name private-db --vpc-security-group-ids sg-0db1234 \\
  --backup-retention-period 14 --deletion-protection

aws rds create-db-instance --db-instance-identifier orders-pg-1 \\
  --db-cluster-identifier orders-pg --engine aurora-postgresql \\
  --db-instance-class db.serverless

# endpoints: writer (cluster) and reader (cluster-ro)
aws rds describe-db-clusters --db-cluster-identifier orders-pg \\
  --query 'DBClusters[0].[Endpoint,ReaderEndpoint,MasterUserSecret.SecretArn]'</pre>
<p>Creating a cluster takes two commands, because the cluster is the storage and the endpoints, and the instance is the compute. The last command prints both endpoints: write to the first, and send reads to the one with <code>cluster-ro</code> in its name.</p>
<p>Now the 09:14 scenario. The restore command names a source, a target and a time:</p>
<pre>aws rds restore-db-cluster-to-point-in-time \\
  --source-db-cluster-identifier orders-pg --db-cluster-identifier orders-pg-restored \\
  --restore-to-time 2026-12-10T09:14:00Z \\
  --db-subnet-group-name private-db --vpc-security-group-ids sg-0db1234</pre>
<p>What you get is a <em>new</em> cluster next to the old one, and it has no instances yet. Add one, and then decide: copy the deleted rows back into production, or point the application to the restored cluster. Practise this once in staging, so that the first time isn't during an incident.</p>
<p>The same cluster in Terraform, where the instances are separate resources. It is configured for production, with a minimum of 0.5 and not 0, and I/O-Optimized storage. The interesting line is <code>promotion_tier</code>:</p>
<pre>resource "aws_rds_cluster" "orders" {
  cluster_identifier                  = "orders-pg"
  engine                              = "aurora-postgresql"
  engine_version                      = "16.8"
  storage_type                        = "aurora-iopt1"   # I/O-Optimized; omit for Standard
  master_username                     = "app_admin"
  manage_master_user_password         = true
  iam_database_authentication_enabled = true
  storage_encrypted                   = true
  kms_key_id                          = aws_kms_key.db.arn
  db_subnet_group_name                = aws_db_subnet_group.private.name
  vpc_security_group_ids              = [aws_security_group.db.id]
  backup_retention_period             = 14
  deletion_protection                 = true
  serverlessv2_scaling_configuration {
    min_capacity = 0.5
    max_capacity = 32
  }
}

resource "aws_rds_cluster_instance" "node" {
  count              = 2                       # writer + 1 reader in another AZ
  identifier         = "orders-pg-\${count.index}"
  cluster_identifier = aws_rds_cluster.orders.id
  instance_class     = "db.serverless"
  engine             = aws_rds_cluster.orders.engine
  promotion_tier     = 1                       # reader follows writer size = ready for failover
}</pre>
<p>With tier 1 the reader always has the size of the writer, so a failover doesn't land on a small instance.</p>
<p>Last, the application. Instead of a stored password, this Python code asks for an IAM token that is valid for 15 minutes. The role needs <code>rds-db:connect</code> on <code>arn:aws:rds-db:REGION:ACCOUNT:dbuser:CLUSTER_RESOURCE_ID/app_user</code>, and the database user needs <code>GRANT rds_iam TO app_user</code>.</p>
<pre>import boto3, psycopg

host = "orders-pg.cluster-abc123.eu-west-1.rds.amazonaws.com"
token = boto3.client("rds").generate_db_auth_token(
    DBHostname=host, Port=5432, DBUsername="app_user", Region="eu-west-1")

with psycopg.connect(host=host, port=5432, user="app_user", password=token,
                     dbname="orders", sslmode="verify-full",
                     sslrootcert="global-bundle.pem", connect_timeout=20) as conn:
    print(conn.execute("select aurora_version(), now()").fetchone())</pre>
<p>There is nothing here to leak and nothing to rotate. Notice <code>connect_timeout=20</code> as well: with auto-pause the first connection waits about 15 seconds for the instance to wake up, and a shorter timeout would report a failure. The login is safe. What about everything around it?</p>`,
`<p>נבנה cluster של Aurora PostgreSQL שישן כשאף אחד לא משתמש בו. חפש בפקודה שלוש בחירות: קיבולת שמתחילה ב-0, סיסמת master ש-AWS יוצרת ומחליפה ב-Secrets Manager, ו-IAM authentication.</p>
<pre>aws rds create-db-cluster --db-cluster-identifier orders-pg \\
  --engine aurora-postgresql --engine-version 16.8 \\
  --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=16,SecondsUntilAutoPause=900 \\
  --master-username app_admin --manage-master-user-password \\
  --enable-iam-database-authentication --storage-encrypted \\
  --db-subnet-group-name private-db --vpc-security-group-ids sg-0db1234 \\
  --backup-retention-period 14 --deletion-protection

aws rds create-db-instance --db-instance-identifier orders-pg-1 \\
  --db-cluster-identifier orders-pg --engine aurora-postgresql \\
  --db-instance-class db.serverless

# endpoints: writer (cluster) and reader (cluster-ro)
aws rds describe-db-clusters --db-cluster-identifier orders-pg \\
  --query 'DBClusters[0].[Endpoint,ReaderEndpoint,MasterUserSecret.SecretArn]'</pre>
<p>צריך שתי פקודות כדי ליצור cluster, כי ה-cluster הוא ה-storage וה-endpoints, וה-instance הוא ה-compute. הפקודה האחרונה מדפיסה את שני ה-endpoints: כותבים לראשון, ואת הקריאות שולחים לזה שיש בשמו <code>cluster-ro</code>.</p>
<p>ועכשיו התרחיש של 09:14. פקודת השחזור מקבלת מקור, יעד וזמן:</p>
<pre>aws rds restore-db-cluster-to-point-in-time \\
  --source-db-cluster-identifier orders-pg --db-cluster-identifier orders-pg-restored \\
  --restore-to-time 2026-12-10T09:14:00Z \\
  --db-subnet-group-name private-db --vpc-security-group-ids sg-0db1234</pre>
<p>מה שמקבלים הוא cluster <em>חדש</em> ליד הישן, ואין בו עדיין instances. הוסף אחד, ואז החלט: להעתיק את השורות שנמחקו בחזרה ל-production, או להפנות את האפליקציה ל-cluster המשוחזר. תרגל את זה פעם אחת ב-staging, כדי שהפעם הראשונה לא תהיה באמצע תקלה.</p>
<p>אותו cluster ב-Terraform, ושם ה-instances הם resources נפרדים. הוא מוגדר ל-production, עם מינימום של 0.5 ולא 0, ועם storage מסוג I/O-Optimized. השורה המעניינת היא <code>promotion_tier</code>:</p>
<pre>resource "aws_rds_cluster" "orders" {
  cluster_identifier                  = "orders-pg"
  engine                              = "aurora-postgresql"
  engine_version                      = "16.8"
  storage_type                        = "aurora-iopt1"   # I/O-Optimized; omit for Standard
  master_username                     = "app_admin"
  manage_master_user_password         = true
  iam_database_authentication_enabled = true
  storage_encrypted                   = true
  kms_key_id                          = aws_kms_key.db.arn
  db_subnet_group_name                = aws_db_subnet_group.private.name
  vpc_security_group_ids              = [aws_security_group.db.id]
  backup_retention_period             = 14
  deletion_protection                 = true
  serverlessv2_scaling_configuration {
    min_capacity = 0.5
    max_capacity = 32
  }
}

resource "aws_rds_cluster_instance" "node" {
  count              = 2                       # writer + 1 reader in another AZ
  identifier         = "orders-pg-\${count.index}"
  cluster_identifier = aws_rds_cluster.orders.id
  instance_class     = "db.serverless"
  engine             = aws_rds_cluster.orders.engine
  promotion_tier     = 1                       # reader follows writer size = ready for failover
}</pre>
<p>עם tier 1 ה-reader תמיד בגודל של ה-writer, ולכן failover לא נוחת על instance קטן.</p>
<p>ולבסוף, האפליקציה. במקום סיסמה שמורה, הקוד הזה ב-Python מבקש IAM token שתקף ל-15 דקות. ה-role צריך <code>rds-db:connect</code> על <code>arn:aws:rds-db:REGION:ACCOUNT:dbuser:CLUSTER_RESOURCE_ID/app_user</code>, ומשתמש ה-DB צריך <code>GRANT rds_iam TO app_user</code>.</p>
<pre>import boto3, psycopg

host = "orders-pg.cluster-abc123.eu-west-1.rds.amazonaws.com"
token = boto3.client("rds").generate_db_auth_token(
    DBHostname=host, Port=5432, DBUsername="app_user", Region="eu-west-1")

with psycopg.connect(host=host, port=5432, user="app_user", password=token,
                     dbname="orders", sslmode="verify-full",
                     sslrootcert="global-bundle.pem", connect_timeout=20) as conn:
    print(conn.execute("select aurora_version(), now()").fetchone())</pre>
<p>אין כאן מה להדליף ואין מה להחליף. שים לב גם ל-<code>connect_timeout=20</code>: עם auto-pause החיבור הראשון מחכה בערך 15 שניות עד שה-instance מתעורר, ו-timeout קצר יותר היה מדווח על כישלון. ההתחברות בטוחה. ומה עם כל מה שמסביב?</p>`
        )
      },
      {
        h: t("Closing the doors: network, credentials, encryption", "לסגור את הדלתות: רשת, credentials והצפנה"),
        body: t(
`<p>Start with <strong>the network</strong>. The database belongs in a DB subnet group of <em>private</em> subnets, in at least 2 AZs, with <code>PubliclyAccessible=false</code>. Its security group allows port 5432 or 3306 only from the application's security group; reference the group itself and not an IP range. A Lambda function gets there by being attached to the VPC, usually with RDS Proxy in the middle. The proxy must be in the same VPC and can't be public.</p>
<p>For <strong>credentials</strong>, let RDS manage the master password with <code>--manage-master-user-password</code>. It is stored in Secrets Manager and rotated every 7 days by default. Applications shouldn't use the master user at all. Give each one its own user with the least privileges it needs.</p>
<p>That user can log in with IAM, as we just did. There is no secret to leak, but AWS recommends it for a modest rate of new connections, not thousands per second. The other option is a Secrets Manager secret with a rotation Lambda. One limitation to know in advance: the managed master password isn't supported in Aurora Global Database, so turn it off before you add a region.</p>
<p><strong>Encryption at rest</strong> uses KMS and covers the storage, snapshots, replicas and logs. New Aurora clusters have been encrypted by default since February 18, 2026, with a key that AWS owns, so you only choose a key if you want your own. You can't switch encryption on for a database that already exists. You create an encrypted copy from it, with a snapshot restore that names a KMS key or with a Blue/Green deployment, and then cut over. Replicas and snapshot copies in another region need a key in that region.</p>
<p><strong>Encryption in transit</strong> has two halves. The server must insist on TLS, with <code>rds.force_ssl=1</code> in PostgreSQL or <code>require_secure_transport=ON</code> in MySQL. The client must also check who it is talking to, with the RDS CA bundle and <code>sslmode=verify-full</code>.</p>
<p>When databases do leak, it is usually through one of these:</p>
<ul>
<li>A snapshot shared as <em>public</em>, so anyone can restore your data. The AWS Config rule <code>rds-snapshots-public-prohibited</code> catches it.</li>
<li><code>0.0.0.0/0</code> on the database port, "only for a moment".</li>
<li>An application that logs in as the master user.</li>
<li>Deletion protection turned off.</li>
<li>A "temporary" database that became production, with backup retention 0.</li>
</ul>
<p>The database is safe now. The next two worries come with growth: speed and money.</p>`,
`<p>נתחיל <strong>מהרשת</strong>. ה-database שייך ל-DB subnet group של subnets <em>פרטיים</em>, בלפחות 2 AZs, עם <code>PubliclyAccessible=false</code>. ה-security group שלו מתיר פורט 5432 או 3306 רק מה-security group של האפליקציה. מפנים ל-group עצמו, לא לטווח כתובות. פונקציית Lambda מגיעה לשם דרך חיבור ל-VPC, בדרך כלל עם RDS Proxy באמצע. ה-proxy חייב להיות באותו VPC ולא יכול להיות ציבורי.</p>
<p>לגבי <strong>credentials</strong>, תן ל-RDS לנהל את סיסמת ה-master עם <code>--manage-master-user-password</code>. היא נשמרת ב-Secrets Manager ומוחלפת כל 7 ימים כברירת מחדל. אפליקציות לא צריכות להשתמש ב-master user בכלל. תן לכל אחת משתמש משלה, עם מינימום ההרשאות שהיא צריכה.</p>
<p>המשתמש הזה יכול להתחבר עם IAM, כמו שעשינו עכשיו. אין secret שיכול לדלוף, אבל AWS ממליצה על זה לקצב מתון של חיבורים חדשים, לא לאלפים בשנייה. האפשרות השנייה היא secret ב-Secrets Manager עם rotation Lambda. מגבלה אחת שכדאי להכיר מראש: סיסמת master מנוהלת לא נתמכת ב-Aurora Global Database, אז כבה אותה לפני שאתה מוסיף region.</p>
<p><strong>הצפנה at rest</strong> משתמשת ב-KMS ומכסה את ה-storage, ה-snapshots, ה-replicas וה-logs. clusters חדשים של Aurora מוצפנים כברירת מחדל מאז 18 בפברואר 2026, עם key ש-AWS מחזיקה, כך שבוחרים key רק אם רוצים אחד משלך. אי אפשר להדליק הצפנה על database שכבר קיים. יוצרים ממנו עותק מוצפן, עם restore מ-snapshot שמציין KMS key או עם Blue/Green deployment, ואז עוברים אליו. replicas והעתקות snapshot ב-region אחר צריכים key באותו region.</p>
<p><strong>להצפנה in transit</strong> יש שני חצאים. השרת צריך לחייב TLS, עם <code>rds.force_ssl=1</code> ב-PostgreSQL או <code>require_secure_transport=ON</code> ב-MySQL. וה-client צריך לבדוק עם מי הוא מדבר, עם ה-CA bundle של RDS ועם <code>sslmode=verify-full</code>.</p>
<p>כש-databases דולפים, זה בדרך כלל דרך אחד מאלה:</p>
<ul>
<li>snapshot ששותף כ<em>ציבורי</em>, כך שכל אחד יכול לשחזר את המידע שלך. ה-rule של AWS Config בשם <code>rds-snapshots-public-prohibited</code> תופס את זה.</li>
<li><code>0.0.0.0/0</code> על פורט ה-database, "רק לרגע".</li>
<li>אפליקציה שמתחברת בתור ה-master user.</li>
<li>deletion protection כבוי.</li>
<li>database "זמני" שהפך ל-production, עם backup retention של 0.</li>
</ul>
<p>ה-database מוגן. שתי הדאגות הבאות מגיעות עם הגדילה: מהירות וכסף.</p>`
        )
      },
      {
        h: t("When it grows: connections, performance and the surprising bill", "כשזה גדל: חיבורים, ביצועים והחשבון המפתיע"),
        body: t(
`<p>Reads and writes grow in different ways. <strong>Reads scale out</strong>: add replicas and send queries to the reader endpoint, or to a custom endpoint for reports. <strong>Writes scale up</strong>: a bigger instance or more ACUs, because there is one writer.</p>
<p>Before you run out of either, you may run out of connections. Hundreds of pods or Lambda copies, each with its own connection, can bring down a database that is otherwise idle. <strong>RDS Proxy</strong> or PgBouncer sits in the middle and shares a small pool among them. For RDS Proxy, know the limits: 20 proxies per account by default, only the writer of an RDS instance, and any statement over 16 KB pins the session, so that connection stops being shared.</p>
<p>Two habits keep operations calm. Do major upgrades with <strong>Blue/Green Deployments</strong>, and keep engine settings in your own <strong>parameter groups</strong>, never in the <code>default.*</code> ones. Both are explained in <a href="#/lesson/db-managed-cloud">the managed databases lesson</a>.</p>
<p>To see what the database is busy with, use <strong>CloudWatch Database Insights</strong>. It replaced Performance Insights, which reached end of life on 30 June 2026. Standard mode is on by default, free, and keeps 7 days of load history. Advanced mode costs about $0.0125 per vCPU-hour ($0.003125 per ACU-hour for Serverless), and adds 15 months of history, execution plans and a view of the whole fleet.</p>
<p>Now the money. These are the lines that surprise people, with the reason and the fix. See if you recognise one from your own bill:</p>
<table>
<tr><th>Line on the bill</th><th>Why it explodes</th><th>Fix</th></tr>
<tr><td>Aurora I/O (Standard)</td><td>Scans, missing indexes, big batch jobs: millions of I/O requests per hour</td><td>Fix the queries; switch to I/O-Optimized once I/O is ≥25% of Aurora spend</td></tr>
<tr><td>Idle replicas and oversized instances</td><td>A reporting replica nobody uses costs the same as the writer, 24/7</td><td>Delete it, or Serverless reader in tier 2-15 that can pause</td></tr>
<tr><td>Snapshots</td><td>Manual and copied snapshots are billed forever; automated backup storage is free only up to the DB size</td><td>Lifecycle via AWS Backup; delete snapshots of deleted DBs</td></tr>
<tr><td>Serverless floor</td><td><code>MinCapacity=8</code> on a dev cluster = 8 ACU-hours every hour</td><td>Min 0 (auto-pause) or 0.5 for non-prod</td></tr>
<tr><td>Extended Support</td><td>Running a major version past its standard support date adds a per-vCPU-hour fee</td><td>Upgrade on schedule with Blue/Green</td></tr>
<tr><td>Cross-AZ / cross-region traffic</td><td>Apps in another AZ, Global Database replication, cross-region snapshot copies</td><td>Keep chatty clients in the writer's AZ where possible; budget for DR transfer</td></tr>
</table>
<p>Most of them share one cause: something was created once and nobody looked at it again.</p>
<p><strong>Alert on these:</strong></p>
<ul>
<li><code>CPUUtilization</code>, and <code>DBLoad</code> compared with the number of vCPUs.</li>
<li><code>FreeableMemory</code>.</li>
<li><code>DatabaseConnections</code> compared with <code>max_connections</code>.</li>
<li><code>ReplicaLag</code> or <code>AuroraReplicaLag</code>.</li>
<li><code>FreeStorageSpace</code> on RDS.</li>
<li><code>ACUUtilization</code> close to 100% on Serverless, which means it is stuck at its maximum.</li>
</ul>
<p>If your company runs in more than one cloud, the next question is what these are called elsewhere.</p>`,
`<p>קריאות וכתיבות גדלות בדרכים שונות. <strong>קריאות גדלות לרוחב</strong>: מוסיפים replicas ושולחים שאילתות ל-reader endpoint, או ל-custom endpoint בשביל דוחות. <strong>כתיבות גדלות לגובה</strong>: instance גדול יותר או יותר ACUs, כי יש רק writer אחד.</p>
<p>לפני שייגמר לך אחד מהם, אולי ייגמרו לך החיבורים. מאות Pods או עותקים של Lambda, כל אחד עם חיבור משלו, יכולים להפיל database שחוץ מזה לא עושה כלום. <strong>RDS Proxy</strong> או PgBouncer יושבים באמצע ומחלקים ביניהם pool קטן. ב-RDS Proxy כדאי להכיר את המגבלות: 20 proxies ל-account כברירת מחדל, רק ה-writer של RDS instance, וכל statement מעל 16 KB מצמיד אליו את ה-session, והחיבור הזה כבר לא משותף.</p>
<p>שני הרגלים שומרים על תפעול רגוע. עשה שדרוגי major עם <strong>Blue/Green Deployments</strong>, ושמור את הגדרות המנוע ב-<strong>parameter groups</strong> משלך, אף פעם לא ב-<code>default.*</code>. שניהם מוסברים ב<a href="#/lesson/db-managed-cloud">שיעור על databases מנוהלים</a>.</p>
<p>כדי לראות במה ה-database עסוק, השתמש ב-<strong>CloudWatch Database Insights</strong>. הוא החליף את Performance Insights, שהגיע ל-end of life ב-30 ביוני 2026. מצב Standard דלוק כברירת מחדל, בחינם, ושומר 7 ימים של היסטוריית עומס. מצב Advanced עולה בערך $0.0125 ל-vCPU-hour (וב-Serverless $0.003125 ל-ACU-hour), ומוסיף 15 חודשים של היסטוריה, execution plans ותצוגה של כל ה-fleet.</p>
<p>ועכשיו הכסף. אלה השורות שמפתיעות אנשים, עם הסיבה והתיקון. בדוק אם אתה מזהה אחת מהחשבון שלך:</p>
<table>
<tr><th>שורה בחשבון</th><th>למה היא מתפוצצת</th><th>תיקון</th></tr>
<tr><td>I/O של Aurora (Standard)</td><td>Scans, אינדקסים חסרים, batch jobs גדולים: מיליוני בקשות I/O בשעה</td><td>לתקן את השאילתות; לעבור ל-I/O-Optimized כשה-I/O הוא 25% ומעלה מהוצאות Aurora</td></tr>
<tr><td>Replicas מיותרים ו-instances גדולים מדי</td><td>Replica לדוחות שאף אחד לא משתמש בו עולה כמו ה-writer, 24/7</td><td>למחוק, או reader מסוג Serverless ב-tier 2-15 שיכול לעצור</td></tr>
<tr><td>Snapshots</td><td>Snapshots ידניים ומועתקים מחויבים לנצח; storage של automated backups חינם רק עד גודל ה-DB</td><td>Lifecycle דרך AWS Backup; למחוק snapshots של DBs שכבר נמחקו</td></tr>
<tr><td>הרצפה של Serverless</td><td><code>MinCapacity=8</code> על cluster של dev = 8 ACU-hours בכל שעה</td><td>מינימום 0 (auto-pause) או 0.5 בסביבות שאינן prod</td></tr>
<tr><td>Extended Support</td><td>להריץ major version אחרי תאריך סוף התמיכה הרגילה מוסיף תשלום לכל vCPU-hour</td><td>לשדרג בזמן עם Blue/Green</td></tr>
<tr><td>תעבורה בין AZs ובין regions</td><td>אפליקציות ב-AZ אחר, שכפול של Global Database, העתקות snapshot בין regions</td><td>להשאיר לקוחות פטפטניים ב-AZ של ה-writer כשאפשר; לתקצב תעבורה ל-DR</td></tr>
</table>
<p>לרובן סיבה משותפת אחת: משהו נוצר פעם, ואף אחד לא הסתכל עליו שוב.</p>
<p><strong>הגדר alerts על אלה:</strong></p>
<ul>
<li><code>CPUUtilization</code>, ו-<code>DBLoad</code> לעומת מספר ה-vCPUs.</li>
<li><code>FreeableMemory</code>.</li>
<li><code>DatabaseConnections</code> לעומת <code>max_connections</code>.</li>
<li><code>ReplicaLag</code> או <code>AuroraReplicaLag</code>.</li>
<li><code>FreeStorageSpace</code> ב-RDS.</li>
<li><code>ACUUtilization</code> קרוב ל-100% ב-Serverless, כלומר הוא תקוע במקסימום.</li>
</ul>
<p>אם החברה שלך רצה ביותר מענן אחד, השאלה הבאה היא איך קוראים לכל זה במקומות אחרים.</p>`
        )
      },
      {
        h: t("The same choices in Azure and GCP, and back to 09:14", "אותן בחירות ב-Azure וב-GCP, ובחזרה ל-09:14"),
        body: t(
`<p>Every cloud has an "engine on a VM" product and a "separate the storage" product. The last column is what to check before you promise that two of them are the same:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>RDS for PostgreSQL / MySQL</td><td>Azure Database for PostgreSQL / MySQL Flexible Server</td><td>Cloud SQL</td><td>All three are "engine on a VM + managed disk"; Azure ships built-in PgBouncer, Cloud SQL has managed connection pooling</td></tr>
<tr><td>Multi-AZ instance / DB cluster</td><td>Zone-redundant HA (one sync standby)</td><td>Cloud SQL HA (regional disk)</td><td>Only AWS's Multi-AZ DB cluster gives two <em>readable</em> standbys</td></tr>
<tr><td>Aurora</td><td>Azure SQL Hyperscale (SQL Server); Azure HorizonDB for PostgreSQL is newer: check status</td><td>AlloyDB for PostgreSQL</td><td>Disaggregated storage; AlloyDB adds a columnar engine for analytics</td></tr>
<tr><td>Aurora Serverless</td><td>Azure SQL Database serverless (auto-pause)</td><td>No exact match (AlloyDB/Cloud SQL scale by resize)</td><td>Aurora scales in 0.5 ACU steps in place</td></tr>
<tr><td>Aurora Global Database</td><td>Geo-replication / failover groups (Azure SQL), cross-region read replicas</td><td>Cross-region replicas; Spanner for multi-region writes</td><td>Storage-level replication, ~1 s lag, managed switchover</td></tr>
<tr><td>RDS Proxy</td><td>Built-in PgBouncer</td><td>Managed connection pooling (Cloud SQL)</td><td>RDS Proxy is billed separately per vCPU/ACU</td></tr>
</table>
<p><strong>Moving from Azure Flexible Server or Cloud SQL</strong> depends on how much downtime you can accept. For a small database, <code>pg_dump</code> and <code>pg_restore</code> in a maintenance window are enough. For almost no downtime, use AWS DMS with CDC (change data capture), or native logical replication into RDS or Aurora, and then switch the connection string.</p>
<p>Check three things before you start: that the extensions you use exist in the same versions (<code>pg_cron</code>, PostGIS), that the collations match, and that your scripts don't need a real superuser. The admin user becomes <code>rds_superuser</code>, which has fewer rights.</p>
<p>Back to 09:14. Now you know that the button doesn't roll anything back. You restore to 09:13 into a new cluster, add an instance, and copy the deleted rows into production. The replicas can't help you, because they deleted the rows too. And it is a calm job only if you've done it before.</p>
<p>Remember the order of the decisions: topology first, then storage, then the pricing shape, and then how the application logs in. To go deeper, read <a href="#/lesson/db-backups">the lesson on backups</a> for the restore plan and <a href="#/lesson/db-replication">the lesson on replication</a> for what happens inside the lag.</p>`,
`<p>בכל ענן יש מוצר של "מנוע על VM" ומוצר של "storage בנפרד". העמודה האחרונה היא מה שצריך לבדוק לפני שמבטיחים ששניים מהם זהים:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>RDS for PostgreSQL / MySQL</td><td>Azure Database for PostgreSQL / MySQL Flexible Server</td><td>Cloud SQL</td><td>שלושתם "מנוע על VM ועוד דיסק מנוהל"; ב-Azure יש PgBouncer מובנה, ב-Cloud SQL יש managed connection pooling</td></tr>
<tr><td>Multi-AZ instance / DB cluster</td><td>Zone-redundant HA (standby סינכרוני אחד)</td><td>Cloud SQL HA (regional disk)</td><td>רק ה-Multi-AZ DB cluster של AWS נותן שני standbys <em>קריאים</em></td></tr>
<tr><td>Aurora</td><td>Azure SQL Hyperscale (SQL Server); Azure HorizonDB for PostgreSQL חדש יותר: תבדוק סטטוס</td><td>AlloyDB for PostgreSQL</td><td>Storage מופרד מה-compute; AlloyDB מוסיף columnar engine לאנליטיקה</td></tr>
<tr><td>Aurora Serverless</td><td>Azure SQL Database serverless (auto-pause)</td><td>אין מקבילה מדויקת (ב-AlloyDB וב-Cloud SQL מגדילים ב-resize)</td><td>Aurora גדל במקום בצעדים של 0.5 ACU</td></tr>
<tr><td>Aurora Global Database</td><td>Geo-replication או failover groups (Azure SQL), cross-region read replicas</td><td>Cross-region replicas; Spanner לכתיבות multi-region</td><td>שכפול ברמת ה-storage, lag של ~1 s, switchover מנוהל</td></tr>
<tr><td>RDS Proxy</td><td>PgBouncer מובנה</td><td>Managed connection pooling (Cloud SQL)</td><td>על RDS Proxy משלמים בנפרד לפי vCPU או ACU</td></tr>
</table>
<p><strong>מעבר מ-Azure Flexible Server או מ-Cloud SQL</strong> תלוי בכמה downtime אתה יכול לספוג. ל-database קטן מספיקים <code>pg_dump</code> ו-<code>pg_restore</code> בחלון תחזוקה. אם אסור שיהיה כמעט downtime, השתמש ב-AWS DMS עם CDC (קליטת שינויים רציפה), או ב-logical replication מובנה לתוך RDS או Aurora, ואז החלף את ה-connection string.</p>
<p>בדוק שלושה דברים לפני שמתחילים: שה-extensions שלך קיימים באותן גרסאות (<code>pg_cron</code>, PostGIS), שה-collations תואמים, ושה-scripts שלך לא צריכים superuser אמיתי. משתמש ה-admin הופך ל-<code>rds_superuser</code>, ויש לו פחות הרשאות.</p>
<p>בחזרה ל-09:14. עכשיו אתה יודע שהכפתור לא מחזיר שום דבר אחורה. אתה משחזר ל-09:13 לתוך cluster חדש, מוסיף instance, ומעתיק את השורות שנמחקו ל-production. ה-replicas לא יכולים לעזור, כי גם הם מחקו את השורות. וזאת עבודה רגועה רק אם כבר עשית אותה פעם.</p>
<p>זכור את סדר ההחלטות: קודם טופולוגיה, אחר כך storage, אחר כך מודל התמחור, ואז איך האפליקציה מתחברת. כדי להעמיק, קרא את <a href="#/lesson/db-backups">השיעור על גיבויים</a> בשביל תוכנית השחזור, ואת <a href="#/lesson/db-replication">השיעור על replication</a> כדי להבין מה קורה בתוך ה-lag.</p>`
        )
      }
    ],
    diagram:
`              app (private subnets, 3 AZs)
                 |  writer endpoint        |  reader endpoint
                 v                         v
   +-------------+-----------+-------------+------------+
   | AZ-a: writer            | AZ-b: reader | AZ-c: reader|   Aurora cluster
   +-------------+-----------+-------------+------------+
                 \\_____________|_____________/
                   cluster volume: 6 copies x 3 AZs (write quorum 4/6)
                              |
                              |  storage-level replication, lag ~1 s
                              v
                 secondary region (read-only, up to 10)  -> switchover / failover`,
    handsOn: [
      { cmd: "aws rds describe-db-clusters --query 'DBClusters[].[DBClusterIdentifier,Engine,EngineVersion,StorageType,ServerlessV2ScalingConfiguration]' --output table",
        what: t("List clusters with engine, storage configuration (aurora vs aurora-iopt1) and Serverless range: the first look at any account.",
                "רשימת clusters עם מנוע, תצורת storage (aurora מול aurora-iopt1) וטווח Serverless: המבט הראשון על כל account.") },
      { cmd: "aws rds describe-db-instances --query 'DBInstances[?PubliclyAccessible==`true`].[DBInstanceIdentifier,Endpoint.Address]' --output text",
        what: t("Find databases reachable from the internet. Each result needs a reason or a fix.",
                "למצוא databases שאפשר להגיע אליהם מהאינטרנט. כל תוצאה צריכה סיבה טובה או תיקון.") },
      { cmd: "aws rds failover-db-cluster --db-cluster-identifier orders-pg --target-db-instance-identifier orders-pg-1",
        what: t("Force an Aurora failover in staging and measure, from the client, how long writes fail. That number is your real RTO.",
                "לכפות failover של Aurora ב-staging ולמדוד מצד הלקוח כמה זמן כתיבות נכשלות. המספר הזה הוא ה-RTO האמיתי שלך.") },
      { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/RDS --metric-name AuroraReplicaLag --dimensions Name=DBInstanceIdentifier,Value=orders-pg-2 --statistics Maximum --period 60 --start-time $(date -u -d '-1 hour' +%FT%TZ) --end-time $(date -u +%FT%TZ)",
        what: t("Check reader lag over the last hour before you send read-after-write traffic to the reader endpoint.",
                "לבדוק את ה-lag של ה-reader בשעה האחרונה לפני ששולחים תעבורת read-after-write ל-reader endpoint.") },
      { cmd: "aws rds describe-db-snapshots --snapshot-type manual --query 'DBSnapshots[].[DBSnapshotIdentifier,AllocatedStorage,SnapshotCreateTime]' --output table",
        what: t("Inventory manual snapshots: they are billed until deleted, including those of databases that no longer exist.",
                "מלאי של snapshots ידניים: משלמים עליהם עד שמוחקים, כולל snapshots של databases שכבר לא קיימים.") }
    ],
    mnemonic: t(
      "Topology, Storage, Shape, Secrets: pick the HA topology, the storage config, the pricing shape (provisioned or ACU), and how the app authenticates. Restores are always a NEW database.",
      "טופולוגיה, storage, צורה, secrets: בוחרים טופולוגיית HA, תצורת storage, צורת תמחור (provisioned או ACU) ואיך האפליקציה מזדהה. Restore תמיד יוצר database חדש."
    ),
    pitfalls: [
      t("Treating an RDS read replica as HA. It is asynchronous and promotion is manual; anything inside the lag is gone. HA is Multi-AZ (instance or DB cluster) or an Aurora replica in another AZ.",
        "להתייחס ל-read replica של RDS כאל HA. הוא אסינכרוני וה-promotion ידני; כל מה שבתוך ה-lag הולך לאיבוד. HA זה Multi-AZ (instance או DB cluster) או replica של Aurora ב-AZ אחר."),
      t("Expecting auto-pause to save money while RDS Proxy, a Global Database or logical replication is attached: the instance never pauses, and you pay the floor all month.",
        "לצפות ש-auto-pause יחסוך כסף כשמחובר RDS Proxy, Global Database או logical replication: ה-instance אף פעם לא נעצר, ומשלמים את הרצפה כל החודש."),
      t("Planning a restore as 'roll the database back'. PITR and snapshot restores create a new instance with a new endpoint, new security groups to attach and no parameter group unless you pass one; rehearse the cutover.",
        "לתכנן restore כאילו \"מחזירים את ה-database אחורה\". PITR ו-restore מ-snapshot יוצרים instance חדש עם endpoint חדש, security groups שצריך לחבר מחדש, ובלי parameter group אם לא העברת אחד; תתאמן על המעבר."),
      t("Leaving an I/O-heavy Aurora cluster on Standard storage: the I/O line can exceed the instance cost. Check Cost Explorer by usage type and switch to I/O-Optimized when I/O is 25% or more.",
        "להשאיר cluster של Aurora עם הרבה I/O על Standard storage: שורת ה-I/O יכולה לעבור את עלות ה-instance. תבדוק ב-Cost Explorer לפי usage type ותעבור ל-I/O-Optimized כשה-I/O הוא 25% או יותר.")
    ],
    interview: [
      { q: t("Multi-AZ instance, Multi-AZ DB cluster or Aurora: how do you choose for a 2 TB PostgreSQL OLTP system?",
             "Multi-AZ instance, Multi-AZ DB cluster או Aurora: איך תבחר עבור מערכת OLTP של PostgreSQL בגודל 2 TB?"),
        a: t("Start from RTO, read scaling and cost. Multi-AZ instance: cheapest HA, hidden standby, failover around 1-2 minutes. Multi-AZ DB cluster: two readable standbys, semi-sync, failover typically under 35 s, needs NVMe instance classes. Aurora: up to 15 replicas on shared storage with tiny lag, ~30 s failover, Global Database for DR, but per-I/O cost on Standard and less engine freedom. For 2 TB with heavy reads and a tight RTO I'd pick Aurora, model I/O cost against I/O-Optimized, and front it with RDS Proxy or smart drivers.",
               "מתחילים מ-RTO, scaling של קריאות ועלות. Multi-AZ instance: HA הכי זול, standby נסתר, failover של בערך 1-2 דקות. Multi-AZ DB cluster: שני standbys קריאים, חצי-סינכרוני, failover בדרך כלל מתחת ל-35 s, דורש instance classes עם NVMe. Aurora: עד 15 replicas על storage משותף עם lag זעיר, failover של ~30 s, Global Database ל-DR, אבל עלות לכל I/O ב-Standard ופחות חופש במנוע. ל-2 TB עם הרבה קריאות ו-RTO הדוק הייתי בוחר Aurora, מחשב עלות I/O מול I/O-Optimized, ושם מלפנים RDS Proxy או smart drivers.") },
      { q: t("A Lambda API exhausts max_connections on Aurora during traffic spikes. What do you do?",
             "API שרץ על Lambda ממצה את max_connections ב-Aurora בזמן קפיצות תעבורה. מה תעשה?"),
        a: t("Each concurrent Lambda opens its own connection, so concurrency becomes connections. Put RDS Proxy in front (pooling and multiplexing, IAM auth, holds connections during failover), watch DatabaseConnectionsCurrentlySessionPinned to make sure pinning doesn't defeat it, open the connection outside the handler, and cap Lambda reserved concurrency to what the DB can take. Note that a proxy prevents Serverless auto-pause.",
               "כל Lambda שרצה במקביל פותחת חיבור משלה, אז concurrency הופך לחיבורים. שמים RDS Proxy מלפנים (pooling ו-multiplexing, IAM auth, מחזיק חיבורים בזמן failover), עוקבים אחרי DatabaseConnectionsCurrentlySessionPinned כדי לוודא ש-pinning לא מבטל את התועלת, פותחים את החיבור מחוץ ל-handler, ומגבילים את ה-reserved concurrency של ה-Lambda למה שה-DB יכול לקבל. שים לב ש-proxy מונע auto-pause ב-Serverless.") },
      { q: t("Someone ran DELETE without WHERE at 09:14. Walk through the recovery.",
             "מישהו הריץ DELETE בלי WHERE ב-09:14. תעבור על השחזור."),
        a: t("Stop the bleeding (revoke the job, maybe block writes). Restore to point in time 09:13 into a NEW cluster, add an instance, and either copy the deleted rows back into production (keeps everything written after 09:14) or cut the app over to the restored cluster (loses later writes). On Aurora MySQL, Backtrack can rewind in place if it was enabled. Afterwards: smaller blast radius (no DELETE rights for humans in prod), and a tested runbook with timings.",
               "עוצרים את הדימום (מבטלים את ה-job, אולי חוסמים כתיבות). עושים restore ל-point in time של 09:13 לתוך cluster חדש, מוסיפים instance, ואז או מעתיקים את השורות שנמחקו חזרה ל-production (שומר את כל מה שנכתב אחרי 09:14), או מעבירים את האפליקציה ל-cluster המשוחזר (מאבדים את הכתיבות המאוחרות). ב-Aurora MySQL אפשר להחזיר אחורה במקום עם Backtrack, אם הוא היה דלוק. אחר כך: להקטין את ה-blast radius (בלי הרשאות DELETE לבני אדם ב-prod) ו-runbook בדוק עם זמנים.") }
    ],
    quiz: [
      { q: t("What does a Multi-AZ DB cluster give you that a Multi-AZ DB instance doesn't?",
             "מה Multi-AZ DB cluster נותן ש-Multi-AZ DB instance לא נותן?"),
        options: [
          t("Storage replicated 6 times across 3 AZs", "Storage שמשוכפל 6 פעמים ב-3 AZs"),
          t("Cross-region failover", "Failover בין regions"),
          t("Two readable standbys in other AZs with semi-synchronous replication", "שני standbys קריאים ב-AZs אחרים עם שכפול חצי-סינכרוני"),
          t("Automatic read-replica autoscaling", "Autoscaling אוטומטי של read replicas")
        ],
        answer: 2,
        explain: t("A Multi-AZ DB cluster is a writer plus two readers in three AZs; a commit needs one reader's ack, and the readers serve reads. 6 copies across 3 AZs is Aurora's storage.",
                   "Multi-AZ DB cluster הוא writer ועוד שני readers בשלושה AZs; commit צריך אישור מ-reader אחד, וה-readers משרתים קריאות. 6 עותקים ב-3 AZs זה ה-storage של Aurora.") },
      { q: t("Your Aurora Serverless dev cluster has MinCapacity=0 but never pauses. Which is the most likely cause?",
             "ל-cluster של dev ב-Aurora Serverless יש MinCapacity=0, אבל הוא אף פעם לא נעצר. מה הסיבה הכי סבירה?"),
        options: [
          t("An RDS Proxy is attached to the cluster", "מחובר ל-cluster RDS Proxy"),
          t("Storage is encrypted with a customer-managed KMS key", "ה-storage מוצפן עם מפתח KMS של הלקוח"),
          t("Backup retention is longer than 7 days", "ה-retention של הגיבויים ארוך מ-7 ימים"),
          t("The cluster uses I/O-Optimized storage", "ה-cluster משתמש ב-I/O-Optimized storage")
        ],
        answer: 0,
        explain: t("RDS Proxy keeps a connection open to every instance, so they never reach zero connections. Global Database membership, logical replication and idle client sessions do the same.",
                   "RDS Proxy מחזיק חיבור פתוח לכל instance, אז הם אף פעם לא מגיעים לאפס חיבורים. חברות ב-Global Database, logical replication ו-sessions פתוחים של לקוחות עושים אותו דבר.") },
      { q: t("You run a point-in-time restore of an RDS instance. What do you get?",
             "אתה מריץ point-in-time restore ל-RDS instance. מה מתקבל?"),
        options: [
          t("The same instance rolled back in place, same endpoint", "אותו instance מוחזר אחורה במקום, אותו endpoint"),
          t("A snapshot you must still restore manually", "Snapshot שעדיין צריך לשחזר ידנית"),
          t("A read replica at the chosen time", "Read replica בזמן שנבחר"),
          t("A new instance with a new endpoint; you repoint or copy data back", "Instance חדש עם endpoint חדש; מפנים אליו או מעתיקים ממנו מידע חזרה")
        ],
        answer: 3,
        explain: t("PITR always creates a new DB instance (or Aurora cluster). Plan the cutover or the data copy-back in the runbook.",
                   "PITR תמיד יוצר DB instance חדש (או cluster חדש ב-Aurora). את המעבר או את העתקת המידע חזרה מתכננים ב-runbook.") },
      { q: t("When does Aurora I/O-Optimized usually lower the bill?",
             "מתי Aurora I/O-Optimized בדרך כלל מוריד את החשבון?"),
        options: [
          t("Always, it is just a newer default", "תמיד, זו פשוט ברירת מחדל חדשה יותר"),
          t("When I/O charges are about 25% or more of total Aurora spend", "כשחיובי ה-I/O הם בערך 25% או יותר מסך הוצאות Aurora"),
          t("Only for Aurora Serverless clusters", "רק ב-clusters של Aurora Serverless"),
          t("When the database is smaller than 100 GB", "כשה-database קטן מ-100 GB")
        ],
        answer: 1,
        explain: t("I/O-Optimized removes per-request I/O charges but raises instance and storage prices; AWS's rule of thumb is that it wins once I/O is 25% or more of Aurora spend.",
                   "I/O-Optimized מבטל את החיוב לכל בקשת I/O אבל מעלה את מחירי ה-instance וה-storage; כלל האצבע של AWS הוא שהוא משתלם כשה-I/O הוא 25% או יותר מהוצאות Aurora.") }
    ],
    related: ["db-managed-cloud", "db-replication", "db-backups", "db-operations", "staff-multi-region-data", "db-workers-threads-pools", "cloud-secrets-management", "aws-cloudwatch"]
  });

  /* ---------------------------------------------------------------------- */
  INFRA.lessons.push({
    id: "aws-iot-core",
    track: "aws",
    order: 17,
    icon: "📶",
    level: 2,
    minutes: 18,
    title: t("AWS IoT Core: Certificates, MQTT, Shadows, Rules and Jobs",
             "AWS IoT Core: certificates, MQTT, shadows, rules ו-jobs"),
    tldr: t(
      "AWS IoT Core is a managed MQTT broker with a device registry: every device is a thing with its own X.509 certificate and a policy scoped to its own topics. Devices publish with QoS 0 or 1 (no QoS 2) in messages up to 128 KB, sync desired and reported state through device shadows, and the rules engine routes messages with SQL to Lambda, Kinesis, S3 or DynamoDB. Jobs push OTA updates in staged rollouts. You pay per connection minute and per message metered in 5 KB chunks, so batching and Basic Ingest matter.",
      "AWS IoT Core הוא MQTT broker מנוהל עם registry של מכשירים: כל מכשיר הוא thing עם X.509 certificate משלו ו-policy שמוגבל ל-topics שלו. מכשירים מפרסמים ב-QoS 0 או 1 (אין QoS 2) בהודעות של עד 128 KB, מסנכרנים מצב desired ו-reported דרך device shadows, וה-rules engine מנתב הודעות עם SQL ל-Lambda, Kinesis, S3 או DynamoDB. Jobs דוחפים עדכוני OTA ב-rollout מדורג. משלמים לפי דקת חיבור ולפי הודעה שנמדדת בחתיכות של 5 KB, אז batching ו-Basic Ingest חשובים."
    ),
    intro: { en: `<p>Your company sells a smart thermostat. The prototype on the desk sends its temperature to the cloud and accepts a new setting from an app, all with one certificate copied from a tutorial. Now the factory asks what to burn into the first hundred thousand units, and the certificate is the first thing you have to answer about.</p>
<p>More questions follow quickly. How does a device that was offline all night receive the setting you changed? Who decides that a reading of 81.5 degrees should wake somebody up? What happens when all the devices reconnect in the same second, or when a firmware update turns out to be bad?</p>
<p>AWS IoT Core has a part for each of these. By the end of this lesson you'll know which part does what, connect a device with its own identity, send a message through a rule, plan an update that stops itself, and estimate what a fleet costs in a month.</p>`,
      he: `<p>החברה שלך מוכרת תרמוסטט חכם. אב הטיפוס על השולחן שולח את הטמפרטורה לענן ומקבל הגדרה חדשה מאפליקציה, והכל עם certificate אחד שהועתק מ-tutorial. עכשיו המפעל שואל מה לצרוב במאה אלף היחידות הראשונות, וה-certificate הוא הדבר הראשון שצריך לתת עליו תשובה.</p>
<p>עוד שאלות מגיעות מהר. איך מכשיר שהיה offline כל הלילה מקבל את ההגדרה ששינית? מי מחליט שמדידה של 81.5 מעלות צריכה להעיר מישהו? מה קורה כשכל המכשירים מתחברים מחדש באותה שנייה, או כשעדכון firmware מתברר כגרוע?</p>
<p>ב-AWS IoT Core יש חלק לכל אחת מהשאלות. בסוף השיעור תדע איזה חלק עושה מה, תחבר מכשיר עם זהות משלו, תעביר הודעה דרך rule, תתכנן עדכון שעוצר את עצמו, ותעריך כמה עולה צי מכשירים בחודש.</p>` },
    analogy: t(
      "IoT Core is a post office for a city of tiny houses. Each house gets a personal key card (certificate) that opens only its own mailbox slots (policy). Letters go to addresses like 'building/7/floor/2/temp' (topics) and anyone subscribed to that address gets a copy. The post office also keeps a whiteboard per house with 'what the owner wants' and 'what the house reports' (shadow), so instructions wait even if the house is asleep. A sorting room (rules engine) reads every letter and forwards copies to the warehouse, the archive or the night shift.",
      "IoT Core הוא סניף דואר של עיר שלמה של בתים קטנים. כל בית מקבל כרטיס מפתח אישי (certificate) שפותח רק את תאי הדואר שלו (policy). מכתבים נשלחים לכתובות כמו 'building/7/floor/2/temp' (topics) וכל מי שרשום לכתובת מקבל עותק. הסניף גם מחזיק לוח לכל בית עם \"מה הבעלים רוצה\" ו\"מה הבית מדווח\" (shadow), כך שהוראות מחכות גם כשהבית ישן. חדר מיון (rules engine) קורא כל מכתב ומעביר עותקים למחסן, לארכיון או למשמרת הלילה."
    ),
    sections: [
      {
        h: t("The parts of IoT Core, and when you don't need them", "החלקים של IoT Core, ומתי לא צריך אותם"),
        body: t(
`<p>Devices are difficult clients. They are small, they lose their connection, they live in places you can't reach, and there are many of them. <a href="#/lesson/iot-fleets-ota">IoT fleets and OTA</a> explains the ideas that help, whoever your provider is: an identity per device, MQTT, shadows and safe updates. IoT Core is how AWS packages them:</p>
<ul>
<li><strong>The message broker</strong> is where devices connect. It speaks MQTT 3.1.1 and MQTT 5, a light publish/subscribe protocol, also over WebSockets, and accepts publishes over HTTPS. Both sides prove who they are with mutual TLS.</li>
<li><strong>The registry</strong> lists the devices, which AWS calls <em>things</em>, with their types, groups and attributes. <strong>Fleet indexing</strong> lets you ask it questions such as "all devices on firmware 2.3 that have been offline for 1 hour".</li>
<li><strong>The Device Shadow</strong> is a JSON document per thing, with the state you want (<code>desired</code>), the state the device has (<code>reported</code>) and the difference (<code>delta</code>).</li>
<li><strong>The rules engine</strong> runs SQL over the messages and sends the results to more than 20 AWS services.</li>
<li><strong>Jobs</strong> run remote operations and OTA (over-the-air) updates, in stages, with rules for stopping.</li>
</ul>
<p>Around it are two more services: <strong>Device Defender</strong>, for security audits and anomaly detection, and <strong>Greengrass</strong>, a runtime for gateways at the edge.</p>
<p>All this pays off when you have thousands to millions of limited devices that keep a long connection, need their own authentication, and receive commands from the cloud. In other cases something simpler fits better:</p>
<ul>
<li>A few servers or gateways that push batches over HTTPS: API Gateway with Kinesis or SQS.</li>
<li>Video from cameras: Kinesis Video Streams.</li>
<li>Events between services: Kinesis, MSK or EventBridge.</li>
<li>The full MQTT 5 feature set on-prem or in several clouds: a broker you run yourself, such as EMQX, HiveMQ or Mosquitto.</li>
</ul>
<p>Our thermostats belong to the first group, so back to the factory's question: what identity does each one get?</p>`,
`<p>מכשירים הם לקוחות קשים. הם קטנים, החיבור שלהם נופל, הם חיים במקומות שאי אפשר להגיע אליהם, ויש הרבה מהם. השיעור <a href="#/lesson/iot-fleets-ota">על צי מכשירים ו-OTA</a> מסביר את הרעיונות שעוזרים, לא משנה מי הספק שלך: זהות לכל מכשיר, MQTT, shadows ועדכונים בטוחים. IoT Core הוא הדרך שבה AWS אורזת אותם:</p>
<ul>
<li><strong>ה-message broker</strong> הוא המקום שאליו המכשירים מתחברים. הוא מדבר MQTT 3.1.1 ו-MQTT 5, פרוטוקול קליל של publish/subscribe, גם מעל WebSockets, ומקבל publish גם ב-HTTPS. שני הצדדים מוכיחים מי הם בעזרת mutual TLS.</li>
<li><strong>ה-registry</strong> מחזיק את רשימת המכשירים, ש-AWS קוראת להם <em>things</em>, עם הסוגים, הקבוצות וה-attributes שלהם. <strong>Fleet indexing</strong> מאפשר לשאול אותו שאלות כמו "כל המכשירים עם firmware 2.3 שלא מחוברים כבר שעה 1".</li>
<li><strong>ה-Device Shadow</strong> הוא מסמך JSON לכל thing, עם המצב שאתה רוצה (<code>desired</code>), המצב שהמכשיר נמצא בו (<code>reported</code>) וההפרש (<code>delta</code>).</li>
<li><strong>ה-rules engine</strong> מריץ SQL על ההודעות ושולח את התוצאות ליותר מ-20 שירותי AWS.</li>
<li><strong>Jobs</strong> מריצים פעולות מרחוק ועדכוני OTA (עדכון דרך הרשת), בשלבים ועם חוקי עצירה.</li>
</ul>
<p>מסביב יש עוד שני שירותים: <strong>Device Defender</strong>, לבדיקות אבטחה ולזיהוי אנומליות, ו-<strong>Greengrass</strong>, שהוא runtime ל-gateways בקצה.</p>
<p>כל זה משתלם כשיש לך אלפים עד מיליונים של מכשירים מוגבלים, שמחזיקים חיבור ארוך, צריכים אימות משלהם ומקבלים פקודות מהענן. במקרים אחרים משהו פשוט יותר מתאים יותר:</p>
<ul>
<li>כמה שרתים או gateways שדוחפים batches ב-HTTPS: משתמשים ב-API Gateway עם Kinesis או SQS.</li>
<li>וידאו ממצלמות: Kinesis Video Streams.</li>
<li>events בין שירותים: Kinesis, MSK או EventBridge.</li>
<li>כל הפיצ'רים של MQTT 5 ב-on-prem או בכמה עננים: broker שאתה מריץ בעצמך, כמו EMQX, HiveMQ או Mosquitto.</li>
</ul>
<p>התרמוסטטים שלנו שייכים לקבוצה הראשונה, אז בחזרה לשאלה של המפעל: איזו זהות מקבל כל אחד מהם?</p>`
        )
      },
      {
        h: t("From identity to action: certificates, topics, shadows and rules", "מזהות לפעולה: certificates, topics, shadows ו-rules"),
        body: t(
`<p><strong>Identity</strong> is made of three objects. A <em>thing</em> is the entry in the registry. A <em>certificate</em> is its credential. An <em>IoT policy</em>, which is not an IAM policy, is attached to the certificate and says what the device may do. Every device needs its own certificate, and there are three ways to put it there:</p>
<ul>
<li><strong>At the factory</strong>, one certificate per device, signed by AWS or by your own CA that you registered in IoT Core.</li>
<li><strong>Just in time (JITP/JITR)</strong>: the devices carry certificates from your registered CA. On the first connection IoT Core creates the thing, activates the certificate and attaches a policy from a template.</li>
<li><strong>Fleet provisioning by claim</strong>: all devices ship with the same weak <em>claim</em> certificate, which can only ask for a real one. Each device gets its unique certificate and never uses the claim again. Add a pre-provisioning Lambda hook that checks the serial number against an allowlist.</li>
</ul>
<p>Once connected, a device publishes to <strong>topics</strong>. You design their names, for example <code>dt/thermo/eu/thermo-00042/temp</code>, and subscriptions can use the wildcards <code>+</code> (one level) and <code>#</code> (everything below). Topics that start with <code>$aws/</code> are reserved for shadows, jobs and Basic Ingest.</p>
<p>How sure are you that a message arrives? MQTT calls this <strong>QoS</strong> (quality of service). IoT Core supports <strong>only QoS 0 and 1</strong>, and a QoS 2 request gets no PUBACK or SUBACK. QoS 1 means at least once, so handlers must be idempotent. One more rule that surprises people while debugging: two connections can't share a client ID, and the new one kicks the old one off.</p>
<p>Now the device that was offline all night. With a <strong>persistent session</strong> (<code>cleanSession=0</code> in MQTT 3, or <code>Clean Start=0</code> with a session expiry above 0 in MQTT 5) the broker keeps its subscriptions and its QoS 1 messages, for 1 hour by default. After the reconnect it delivers them at up to 10 per second. <strong>Retained messages</strong>, the last message of each topic, are supported too. MQTT 5 adds shared subscriptions (<code>$share/group/topic</code>), message expiry and user properties.</p>
<p>One hour doesn't cover a night, and for a setting you don't need every message, only the latest value. That is what the <strong>Device Shadow</strong> is for. The app writes <code>desired</code>, the device writes <code>reported</code>, and IoT Core publishes the <code>delta</code> to the device on <code>$aws/things/thermo-00042/shadow/name/config/update/delta</code>. A thing has one classic shadow without a name, and you can add <strong>named shadows</strong> such as <code>config</code> and <code>firmware</code>. Each update raises <code>version</code>, so an old write can be rejected.</p>
<p>And who wakes somebody up at 81.5 degrees? The <strong>rules engine</strong>. A rule is a query that runs on every matching message:</p>
<pre>SELECT temp, topic(4) AS device, timestamp() AS ts FROM 'dt/thermo/+/+/temp' WHERE temp &gt; 80</pre>
<p>It takes the fourth level of the topic as the device name and passes on only hot readings. The result can go to Lambda, Kinesis Data Streams, Firehose, S3, DynamoDB, SQS, SNS, CloudWatch, Timestream for InfluxDB, back to another topic, and more. (Timestream for LiveAnalytics stopped accepting new customers in June 2025.) Always define an <strong>error action</strong> as well, for example to S3 or SQS, or failed deliveries simply vanish.</p>
<p>All of this fits inside a set of limits that shape the design. These are the defaults as of 2026. "Hard" means that AWS won't raise it, so those are the rows to design around:</p>
<table>
<tr><th>Limit</th><th>Default</th></tr>
<tr><td>Message payload</td><td>128 KB (hard)</td></tr>
<tr><td>Publish rate per connection</td><td>100 per second, in + out (hard)</td></tr>
<tr><td>Connect requests per account</td><td>3,000 per second (adjustable)</td></tr>
<tr><td>Connect per client ID</td><td>1 per second (hard)</td></tr>
<tr><td>Inbound publishes per account</td><td>20,000 per second (adjustable)</td></tr>
<tr><td>Subscriptions per connection</td><td>50 (adjustable)</td></tr>
<tr><td>Topic</td><td>256 bytes, at most 7 slashes (8 levels)</td></tr>
<tr><td>Shadow document</td><td>8 KB, max 8 levels deep in desired/reported</td></tr>
<tr><td>Unacknowledged QoS 1 in flight</td><td>100 per client, each direction</td></tr>
<tr><td>Persistent session expiry</td><td>1 hour default (adjustable)</td></tr>
<tr><td>Rules per account / evaluations</td><td>1,000 rules, 20,000 evaluations per second</td></tr>
</table>
<p>For a thermostat 128 KB is plenty. For a gateway that speaks for hundreds of sensors, the 100 publishes per second arrive quickly. Check the quotas page before you commit, and then let's connect one device.</p>`,
`<p><strong>זהות</strong> מורכבת משלושה אובייקטים. <em>thing</em> הוא הרשומה ב-registry. <em>certificate</em> הוא ה-credential שלו. <em>IoT policy</em>, שהוא לא IAM policy, מחובר ל-certificate וקובע מה מותר למכשיר. כל מכשיר צריך certificate משלו, ויש שלוש דרכים להכניס אותו:</p>
<ul>
<li><strong>במפעל</strong>, certificate אחד לכל מכשיר, חתום על ידי AWS או על ידי CA שלך שרשום ב-IoT Core.</li>
<li><strong>ברגע החיבור (JITP/JITR)</strong>: המכשירים מגיעים עם certificates מה-CA הרשום שלך. בחיבור הראשון IoT Core יוצר את ה-thing, מפעיל את ה-certificate ומחבר policy מתוך template.</li>
<li><strong>Fleet provisioning by claim</strong>: כל המכשירים יוצאים עם אותו <em>claim</em> certificate חלש, שיכול רק לבקש certificate אמיתי. כל מכשיר מקבל certificate ייחודי ולא משתמש ב-claim שוב. הוסף Lambda של pre-provisioning hook, שבודקת את המספר הסידורי מול allowlist.</li>
</ul>
<p>אחרי שהתחבר, המכשיר מפרסם ל-<strong>topics</strong>. את השמות אתה מתכנן, למשל <code>dt/thermo/eu/thermo-00042/temp</code>, וב-subscriptions אפשר להשתמש ב-wildcards: הסימן <code>+</code> מתאים לרמה אחת, והסימן <code>#</code> לכל מה שמתחת. topics שמתחילים ב-<code>$aws/</code> שמורים ל-shadows, ל-jobs ול-Basic Ingest.</p>
<p>כמה אפשר לסמוך על זה שהודעה תגיע? ב-MQTT קוראים לזה <strong>QoS</strong> (איכות שירות). IoT Core תומך <strong>רק ב-QoS 0 וב-QoS 1</strong>, ובקשת QoS 2 לא מקבלת PUBACK או SUBACK. QoS 1 אומר לפחות פעם אחת, ולכן ה-handlers חייבים להיות idempotent. ועוד כלל שמפתיע אנשים באמצע debugging: שני חיבורים לא יכולים לחלוק client ID, והחדש מעיף את הישן.</p>
<p>ועכשיו המכשיר שהיה offline כל הלילה. עם <strong>persistent session</strong> (ב-MQTT 3 זה <code>cleanSession=0</code>, וב-MQTT 5 זה <code>Clean Start=0</code> עם session expiry גדול מ-0) ה-broker שומר את ה-subscriptions ואת הודעות QoS 1 שלו, במשך שעה 1 כברירת מחדל. אחרי החיבור מחדש הוא מוסר אותן בקצב של עד 10 בשנייה. גם <strong>retained messages</strong>, כלומר ההודעה האחרונה של כל topic, נתמכות. MQTT 5 מוסיף shared subscriptions (<code>$share/group/topic</code>), message expiry ו-user properties.</p>
<p>שעה אחת לא מכסה לילה, ובשביל הגדרה לא צריך את כל ההודעות, רק את הערך האחרון. בשביל זה יש <strong>Device Shadow</strong>. האפליקציה כותבת <code>desired</code>, המכשיר כותב <code>reported</code>, ו-IoT Core מפרסם למכשיר את ה-<code>delta</code> על <code>$aws/things/thermo-00042/shadow/name/config/update/delta</code>. לכל thing יש shadow קלאסי אחד בלי שם, ואפשר להוסיף <strong>named shadows</strong> כמו <code>config</code> ו-<code>firmware</code>. כל עדכון מעלה את <code>version</code>, כך שאפשר לדחות כתיבה ישנה.</p>
<p>ומי מעיר מישהו ב-81.5 מעלות? ה-<strong>rules engine</strong>. rule הוא שאילתה שרצה על כל הודעה מתאימה:</p>
<pre>SELECT temp, topic(4) AS device, timestamp() AS ts FROM 'dt/thermo/+/+/temp' WHERE temp &gt; 80</pre>
<p>היא לוקחת את הרמה הרביעית של ה-topic בתור שם המכשיר, ומעבירה הלאה רק מדידות חמות. התוצאה יכולה ללכת ל-Lambda, ל-Kinesis Data Streams, ל-Firehose, ל-S3, ל-DynamoDB, ל-SQS, ל-SNS, ל-CloudWatch, ל-Timestream for InfluxDB, בחזרה ל-topic אחר ועוד. (Timestream for LiveAnalytics הפסיק לקבל לקוחות חדשים ביוני 2025.) הגדר תמיד גם <strong>error action</strong>, למשל ל-S3 או ל-SQS, אחרת מסירות שנכשלו פשוט נעלמות.</p>
<p>כל זה חי בתוך מגבלות שמעצבות את התכנון. אלה ברירות המחדל נכון ל-2026. "קשיח" אומר ש-AWS לא תגדיל, ולכן סביב השורות האלה מתכננים:</p>
<table>
<tr><th>מגבלה</th><th>ברירת מחדל</th></tr>
<tr><td>גודל payload</td><td>128 KB (קשיח)</td></tr>
<tr><td>קצב publish לחיבור</td><td>100 בשנייה, נכנס ויוצא (קשיח)</td></tr>
<tr><td>בקשות connect ל-account</td><td>3,000 בשנייה (ניתן להגדלה)</td></tr>
<tr><td>Connect לכל client ID</td><td>1 בשנייה (קשיח)</td></tr>
<tr><td>Publishes נכנסים ל-account</td><td>20,000 בשנייה (ניתן להגדלה)</td></tr>
<tr><td>Subscriptions לחיבור</td><td>50 (ניתן להגדלה)</td></tr>
<tr><td>Topic</td><td>256 bytes, לכל היותר 7 לוכסנים (8 רמות)</td></tr>
<tr><td>מסמך shadow</td><td>8 KB, עומק של עד 8 רמות ב-desired/reported</td></tr>
<tr><td>QoS 1 שלא אושרו (in flight)</td><td>100 לכל client, בכל כיוון</td></tr>
<tr><td>Persistent session expiry</td><td>שעה כברירת מחדל (ניתן להגדלה)</td></tr>
<tr><td>Rules ל-account והערכות</td><td>1,000 rules, 20,000 הערכות בשנייה</td></tr>
</table>
<p>לתרמוסטט 128 KB זה הרבה. ל-gateway שמדבר בשם מאות חיישנים, 100 publishes בשנייה מגיעים מהר. בדוק בדף ה-quotas לפני שאתה מתחייב, ואז נחבר מכשיר אחד.</p>`
        )
      },
      {
        h: t("Hands-on: one device, one rule, one safe update", "Hands-on: מכשיר אחד, rule אחד ועדכון בטוח אחד"),
        body: t(
`<p>We'll register one thermostat by hand. That is fine for a lab, while a fleet uses JITP or fleet provisioning. Watch the three objects appear one after the other: the thing, the certificate and the policy. The last command publishes a reading as the device itself.</p>
<pre>aws iot create-thing --thing-name thermo-00042 --attribute-payload '{"attributes":{"fw":"2.3.0","site":"eu-1"}}'
aws iot create-keys-and-certificate --set-as-active \\
  --certificate-pem-outfile thermo-00042.crt --private-key-outfile thermo-00042.key \\
  --query certificateArn --output text          # -&gt; arn:aws:iot:eu-west-1:111122223333:cert/9f3c...
aws iot attach-thing-principal --thing-name thermo-00042 --principal $CERT_ARN
aws iot attach-policy --policy-name thermo-device --target $CERT_ARN
aws iot describe-endpoint --endpoint-type iot:Data-ATS
# {"endpointAddress": "a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com"}

mosquitto_pub -h a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com -p 8883 \\
  --cafile AmazonRootCA1.pem --cert thermo-00042.crt --key thermo-00042.key \\
  -i thermo-00042 -q 1 -t dt/thermo/eu/thermo-00042/temp -m '{"temp":81.5}'</pre>
<p>The publish uses the device's private key, port 8883 and a client ID equal to the thing name. That last detail isn't cosmetic. The policy below lets a device connect only under its own name and touch only its own topics, and it's one policy for the whole fleet, thanks to the variable <code>\${iot:Connection.Thing.ThingName}</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "iot:Connect",
      "Resource": "arn:aws:iot:eu-west-1:111122223333:client/\${iot:Connection.Thing.ThingName}" },
    { "Effect": "Allow", "Action": "iot:Publish",
      "Resource": ["arn:aws:iot:eu-west-1:111122223333:topic/dt/thermo/*/\${iot:Connection.Thing.ThingName}/*",
                   "arn:aws:iot:eu-west-1:111122223333:topic/$aws/things/\${iot:Connection.Thing.ThingName}/shadow/*"] },
    { "Effect": "Allow", "Action": "iot:Subscribe",
      "Resource": "arn:aws:iot:eu-west-1:111122223333:topicfilter/$aws/things/\${iot:Connection.Thing.ThingName}/*" },
    { "Effect": "Allow", "Action": "iot:Receive",
      "Resource": "arn:aws:iot:eu-west-1:111122223333:topic/$aws/things/\${iot:Connection.Thing.ThingName}/*" }
  ]
}</pre>
<p>If the certificate of thermo-00042 is stolen, the thief can publish as thermo-00042 and as nobody else. You revoke one certificate, and the rest of the fleet doesn't notice.</p>
<p>Next, the rule from the previous section in Terraform. It has two destinations, and look at what happens when one of them fails:</p>
<pre>resource "aws_iot_topic_rule" "hot" {
  name        = "thermo_overheat"
  enabled     = true
  sql_version = "2016-03-23"
  sql         = "SELECT temp, topic(4) AS device, timestamp() AS ts FROM 'dt/thermo/+/+/temp' WHERE temp &gt; 80"

  lambda { function_arn = aws_lambda_function.alert.arn }
  kinesis {
    stream_name   = aws_kinesis_stream.telemetry.name
    partition_key = "\${topic(4)}"
    role_arn      = aws_iam_role.iot_rules.arn
  }
  error_action {
    s3 {
      bucket_name = aws_s3_bucket.iot_errors.bucket
      key         = "\${ruleName}/\${timestamp()}"
      role_arn    = aws_iam_role.iot_rules.arn
    }
  }
}</pre>
<p>A hot reading goes to a Lambda that alerts, and also to a Kinesis stream. The <code>partition_key</code> is the device name, so the readings of one device stay in order. If a delivery fails, <code>error_action</code> writes the message to S3, where you can find it.</p>
<p>Now the other direction. The backend changes a setting through the shadow named <code>config</code>, and doesn't care whether the device is online:</p>
<pre>import boto3, json
data = boto3.client("iot-data", endpoint_url="https://a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com")
data.update_thing_shadow(thingName="thermo-00042", shadowName="config",
    payload=json.dumps({"state": {"desired": {"setpoint": 21.5, "report_every_s": 60}}}))
print(json.load(data.get_thing_shadow(thingName="thermo-00042", shadowName="config")["payload"])["version"])</pre>
<p>It writes only <code>desired</code>. When the device is connected it receives the delta, applies it and writes <code>reported</code>. The printed number is the version of the document after the change.</p>
<p>Finally, the update that stops itself. In this job read two parts: the rollout configuration and the abort configuration.</p>
<pre>aws iot create-job --job-id fw-2-4-0-wave1 \\
  --targets arn:aws:iot:eu-west-1:111122223333:thinggroup/thermo-eu \\
  --document-source https://fw-bucket.s3.amazonaws.com/jobs/fw-2.4.0.json \\
  --job-executions-rollout-config '{"exponentialRate":{"baseRatePerMinute":10,"incrementFactor":2,"rateIncreaseCriteria":{"numberOfSucceededThings":50}},"maximumPerMinute":500}' \\
  --abort-config '{"criteriaList":[{"failureType":"FAILED","action":"CANCEL","thresholdPercentage":5,"minNumberOfExecutedThings":100}]}' \\
  --timeout-config '{"inProgressTimeoutInMinutes":60}'</pre>
<p>It starts with 10 devices a minute, doubles the rate each time 50 more devices succeed, and never goes over 500 a minute. If at least 100 devices have finished and 5% of them failed, the job is cancelled. A bad firmware hurts a few devices and not all of them. That takes care of accidents. What about people who mean harm?</p>`,
`<p>נרשום תרמוסטט אחד ביד. למעבדה זה בסדר, ובצי משתמשים ב-JITP או ב-fleet provisioning. ראה איך שלושת האובייקטים מופיעים אחד אחרי השני: ה-thing, ה-certificate וה-policy. הפקודה האחרונה מפרסמת מדידה בתור המכשיר עצמו.</p>
<pre>aws iot create-thing --thing-name thermo-00042 --attribute-payload '{"attributes":{"fw":"2.3.0","site":"eu-1"}}'
aws iot create-keys-and-certificate --set-as-active \\
  --certificate-pem-outfile thermo-00042.crt --private-key-outfile thermo-00042.key \\
  --query certificateArn --output text          # -&gt; arn:aws:iot:eu-west-1:111122223333:cert/9f3c...
aws iot attach-thing-principal --thing-name thermo-00042 --principal $CERT_ARN
aws iot attach-policy --policy-name thermo-device --target $CERT_ARN
aws iot describe-endpoint --endpoint-type iot:Data-ATS
# {"endpointAddress": "a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com"}

mosquitto_pub -h a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com -p 8883 \\
  --cafile AmazonRootCA1.pem --cert thermo-00042.crt --key thermo-00042.key \\
  -i thermo-00042 -q 1 -t dt/thermo/eu/thermo-00042/temp -m '{"temp":81.5}'</pre>
<p>ה-publish משתמש במפתח הפרטי של המכשיר, בפורט 8883 וב-client ID ששווה לשם ה-thing. הפרט האחרון הוא לא קוסמטי. ה-policy הבא מרשה למכשיר להתחבר רק בשם שלו ולגעת רק ב-topics שלו, והוא policy אחד לכל הצי, בזכות המשתנה <code>\${iot:Connection.Thing.ThingName}</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "iot:Connect",
      "Resource": "arn:aws:iot:eu-west-1:111122223333:client/\${iot:Connection.Thing.ThingName}" },
    { "Effect": "Allow", "Action": "iot:Publish",
      "Resource": ["arn:aws:iot:eu-west-1:111122223333:topic/dt/thermo/*/\${iot:Connection.Thing.ThingName}/*",
                   "arn:aws:iot:eu-west-1:111122223333:topic/$aws/things/\${iot:Connection.Thing.ThingName}/shadow/*"] },
    { "Effect": "Allow", "Action": "iot:Subscribe",
      "Resource": "arn:aws:iot:eu-west-1:111122223333:topicfilter/$aws/things/\${iot:Connection.Thing.ThingName}/*" },
    { "Effect": "Allow", "Action": "iot:Receive",
      "Resource": "arn:aws:iot:eu-west-1:111122223333:topic/$aws/things/\${iot:Connection.Thing.ThingName}/*" }
  ]
}</pre>
<p>אם ה-certificate של thermo-00042 נגנב, הגנב יכול לפרסם בתור thermo-00042 ולא בתור אף אחד אחר. אתה מבטל certificate אחד, ושאר הצי לא מרגיש.</p>
<p>עכשיו ה-rule מהחלק הקודם, ב-Terraform. יש לו שני יעדים, ושים לב מה קורה כשאחד מהם נכשל:</p>
<pre>resource "aws_iot_topic_rule" "hot" {
  name        = "thermo_overheat"
  enabled     = true
  sql_version = "2016-03-23"
  sql         = "SELECT temp, topic(4) AS device, timestamp() AS ts FROM 'dt/thermo/+/+/temp' WHERE temp &gt; 80"

  lambda { function_arn = aws_lambda_function.alert.arn }
  kinesis {
    stream_name   = aws_kinesis_stream.telemetry.name
    partition_key = "\${topic(4)}"
    role_arn      = aws_iam_role.iot_rules.arn
  }
  error_action {
    s3 {
      bucket_name = aws_s3_bucket.iot_errors.bucket
      key         = "\${ruleName}/\${timestamp()}"
      role_arn    = aws_iam_role.iot_rules.arn
    }
  }
}</pre>
<p>מדידה חמה הולכת ל-Lambda שמתריעה, וגם ל-stream של Kinesis. ה-<code>partition_key</code> הוא שם המכשיר, ולכן המדידות של מכשיר אחד נשארות בסדר הנכון. אם מסירה נכשלת, <code>error_action</code> כותב את ההודעה ל-S3, ושם אפשר למצוא אותה.</p>
<p>ועכשיו הכיוון השני. ה-backend משנה הגדרה דרך ה-shadow בשם <code>config</code>, ולא אכפת לו אם המכשיר מחובר:</p>
<pre>import boto3, json
data = boto3.client("iot-data", endpoint_url="https://a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com")
data.update_thing_shadow(thingName="thermo-00042", shadowName="config",
    payload=json.dumps({"state": {"desired": {"setpoint": 21.5, "report_every_s": 60}}}))
print(json.load(data.get_thing_shadow(thingName="thermo-00042", shadowName="config")["payload"])["version"])</pre>
<p>הוא כותב רק <code>desired</code>. כשהמכשיר מחובר הוא מקבל את ה-delta, מיישם אותו וכותב <code>reported</code>. המספר שמודפס הוא הגרסה של המסמך אחרי השינוי.</p>
<p>ולבסוף, העדכון שעוצר את עצמו. ב-job הזה קרא שני חלקים: הגדרות ה-rollout והגדרות ה-abort.</p>
<pre>aws iot create-job --job-id fw-2-4-0-wave1 \\
  --targets arn:aws:iot:eu-west-1:111122223333:thinggroup/thermo-eu \\
  --document-source https://fw-bucket.s3.amazonaws.com/jobs/fw-2.4.0.json \\
  --job-executions-rollout-config '{"exponentialRate":{"baseRatePerMinute":10,"incrementFactor":2,"rateIncreaseCriteria":{"numberOfSucceededThings":50}},"maximumPerMinute":500}' \\
  --abort-config '{"criteriaList":[{"failureType":"FAILED","action":"CANCEL","thresholdPercentage":5,"minNumberOfExecutedThings":100}]}' \\
  --timeout-config '{"inProgressTimeoutInMinutes":60}'</pre>
<p>הוא מתחיל עם 10 מכשירים בדקה, מכפיל את הקצב בכל פעם שעוד 50 מכשירים הצליחו, ואף פעם לא עובר 500 בדקה. אם לפחות 100 מכשירים סיימו ו-5% מהם נכשלו, ה-job מבוטל. firmware גרוע פוגע בכמה מכשירים ולא בכולם. בזה טיפלנו בתאונות. ומה לגבי אנשים שמתכוונים להזיק?</p>`
        )
      },
      {
        h: t("A device in a stranger's hands: security and networking", "מכשיר בידיים של זר: אבטחה ורשת"),
        body: t(
`<p>Assume that somebody will buy your thermostat and open it. If all the devices share one certificate, as in our prototype, that person now has the key to the whole fleet, and you can't revoke one device without revoking them all.</p>
<p>So the rule is <strong>one certificate per device, with a key that never leaves it</strong>. Generate the key inside a secure element or a TPM, and send out only a CSR, a signing request (<code>create-certificate-from-csr</code>).</p>
<p>Then keep the <strong>policy</strong> narrow. Besides <code>\${iot:Connection.Thing.ThingName}</code>, require that the thing is attached to the certificate (<code>iot:Connection.Thing.IsAttached</code>), so a certificate can connect only as its own thing. Without a limit on the client ID, any device could connect with another's client ID and knock it offline.</p>
<p><strong>The connection</strong> is mutual TLS on port 8883. Some networks allow only 443. There you can use MQTT over TLS on 443 with the ALPN value <code>x-amzn-mqtt-ca</code>, or MQTT over WebSockets with SigV4. Use the <code>-ats</code> endpoint and the Amazon Root CA certificates. Gateways in a VPC, or on-prem over Direct Connect or VPN, can use interface VPC endpoints for the data plane and stay off the internet.</p>
<p><strong>Not every client is a device with a certificate.</strong> For devices that can't do X.509 there are custom authorizers, where a Lambda checks a token or a username and password. Apps and browsers use IAM with SigV4, or Cognito. Backends call the data plane with IAM roles, and never with a device's certificate.</p>
<p>Certificates also <strong>end</strong>, by theft or by date. Revoke one with <code>aws iot update-certificate --certificate-id ... --new-status REVOKED</code>. Plan the replacement before the CA or the device certificates expire, with a job or by provisioning again.</p>
<p>To find the mistakes you've already made, turn on <strong>Device Defender</strong>. <em>Audit</em> checks the configuration: policies that are too open, certificates shared by several devices, a CA about to expire, logging turned off. <em>Detect</em> watches how each device behaves: message rates, failed authentications, new destination IPs, also with ML Detect. It can raise an alarm or move the device to a quarantine group.</p>
<p>These four mistakes come up again and again:</p>
<ul>
<li><code>iot:*</code> on <code>*</code>, copied from a tutorial.</li>
<li>A claim certificate that may do more than provisioning.</li>
<li>Logging turned off. Send IoT Core logs to CloudWatch at the ERROR or WARN level.</li>
<li>Rules without an error action.</li>
</ul>
<p>One device is safe now. A million devices bring a different kind of trouble.</p>`,
`<p>צא מנקודת הנחה שמישהו יקנה את התרמוסטט שלך ויפתח אותו. אם כל המכשירים חולקים certificate אחד, כמו באב הטיפוס שלנו, יש לו עכשיו מפתח לכל הצי, ואי אפשר לבטל מכשיר אחד בלי לבטל את כולם.</p>
<p>לכן הכלל הוא <strong>certificate אחד לכל מכשיר, עם מפתח שלא יוצא ממנו</strong>. צור את המפתח בתוך secure element או TPM, ושלח החוצה רק CSR, בקשת חתימה (<code>create-certificate-from-csr</code>).</p>
<p>אחר כך שמור על <strong>policy</strong> צר. חוץ מ-<code>\${iot:Connection.Thing.ThingName}</code>, דרוש שה-thing יהיה מחובר ל-certificate (<code>iot:Connection.Thing.IsAttached</code>), כך ש-certificate יכול להתחבר רק בתור ה-thing שלו. בלי הגבלה על ה-client ID, כל מכשיר היה יכול להתחבר עם ה-client ID של מכשיר אחר ולנתק אותו.</p>
<p><strong>החיבור</strong> הוא mutual TLS בפורט 8883. יש רשתות שמאפשרות רק 443. שם אפשר להשתמש ב-MQTT מעל TLS בפורט 443 עם ערך ה-ALPN שנקרא <code>x-amzn-mqtt-ca</code>, או ב-MQTT מעל WebSockets עם SigV4. השתמש ב-endpoint של <code>-ats</code> וב-certificates של Amazon Root CA. gateways בתוך VPC, או ב-on-prem דרך Direct Connect או VPN, יכולים להשתמש ב-interface VPC endpoints של ה-data plane ולא לעבור באינטרנט.</p>
<p><strong>לא כל לקוח הוא מכשיר עם certificate.</strong> למכשירים שלא יכולים לעבוד עם X.509 יש custom authorizers, שבהם Lambda בודקת token או שם משתמש וסיסמה. אפליקציות ודפדפנים משתמשים ב-IAM עם SigV4, או ב-Cognito. backends קוראים ל-data plane עם IAM roles, ואף פעם לא עם certificate של מכשיר.</p>
<p>certificates גם <strong>נגמרים</strong>, בגלל גניבה או בגלל תאריך. מבטלים אחד עם <code>aws iot update-certificate --certificate-id ... --new-status REVOKED</code>. תכנן את ההחלפה לפני שה-CA או ה-certificates של המכשירים פגים, עם job או עם provisioning מחדש.</p>
<p>כדי למצוא את הטעויות שכבר עשית, הדלק <strong>Device Defender</strong>. החלק שנקרא <em>Audit</em> בודק את הקונפיגורציה: policies פתוחים מדי, certificates שמשותפים לכמה מכשירים, CA שעומד לפוג, logging כבוי. החלק שנקרא <em>Detect</em> עוקב אחרי ההתנהגות של כל מכשיר: קצב הודעות, אימותים שנכשלו, כתובות IP חדשות, גם בעזרת ML Detect. הוא יכול להתריע או להעביר את המכשיר לקבוצת הסגר.</p>
<p>ארבע הטעויות האלה חוזרות שוב ושוב:</p>
<ul>
<li><code>iot:*</code> על <code>*</code>, שהועתק מ-tutorial.</li>
<li>claim certificate שמותר לו לעשות יותר מ-provisioning.</li>
<li>logging כבוי. שלח את ה-logs של IoT Core ל-CloudWatch ברמת ERROR או WARN.</li>
<li>rules בלי error action.</li>
</ul>
<p>מכשיר אחד מוגן עכשיו. מיליון מכשירים מביאים סוג אחר של צרות.</p>`
        )
      },
      {
        h: t("A million devices reconnect: scale, reliability and cost", "מיליון מכשירים מתחברים מחדש: scale, אמינות ועלות"),
        body: t(
`<p>IoT Core itself is a regional service spread over several AZs. The part that breaks is usually your side, the edge. After a short problem in the region, or a bad firmware, the whole fleet reconnects at once. At 3,000 connects per second per account, 1 million devices need at least about 6 minutes. If they all retry immediately, it takes much longer.</p>
<p>The fix is in the firmware: <strong>exponential backoff with jitter</strong>, so that devices wait longer after each failure and don't wait the same time. Remember the two limits per connection as well: 100 publishes per second, which gateways with many sensors hit first, and 1 connect per second for each client ID.</p>
<p><strong>There is no built-in failover between regions.</strong> You register the devices in two regions, or use configurable endpoints with a custom domain, and switch with DNS. When the link itself is the weak point, <strong>Greengrass V2</strong> on a gateway runs Lambda functions or containers locally, buffers data with stream manager while it's offline, and syncs the shadows when the link returns.</p>
<p>Now the bill. For us-east-1 as of 2026 it has four parts. The bold words in the second row decide most of it:</p>
<table>
<tr><th>Dimension</th><th>Price and metering</th></tr>
<tr><td>Connectivity</td><td>$0.08 per million connection-minutes, metered per minute</td></tr>
<tr><td>Messaging</td><td>About $1 per million at the first tier, cheaper at volume; <strong>metered in 5 KB increments</strong> (a 6 KB message = 2 messages)</td></tr>
<tr><td>Shadow and registry operations</td><td>Per million operations, metered in 1 KB increments</td></tr>
<tr><td>Rules engine</td><td>Per million rules triggered plus per million actions (5 KB increments)</td></tr>
</table>
<p>Let's do the arithmetic for 1 million devices that are always connected. That is 1M × 43,800 minutes in a month ≈ 43.8 billion minutes ≈ <strong>$3,500/month</strong> for connectivity. If each one also sends a 300-byte message every minute, it's about 43.8 billion messages. With the volume tiers ($1.00, then $0.80, then $0.70 per million) that is ≈ <strong>$31,000/month</strong>, before any rules.</p>
<p>So the messages cost much more than the connections, and each 300-byte message is billed as a full 5 KB. That gives you three ways to save. Batch several readings into one message, up to just under 5 KB. Send when a value changes and not on a timer. And use <strong>Basic Ingest</strong>: when the data goes only to a rule, publish to <code>$aws/rules/&lt;rule_name&gt;/...</code>, which skips the broker and its messaging charge. Other devices can't subscribe to those messages.</p>
<p><strong>Alert on these</strong> in the <code>AWS/IoT</code> namespace:</p>
<ul>
<li><code>Connect.Throttle</code> and <code>Connect.AuthError</code>.</li>
<li><code>PublishIn.Throttle</code>.</li>
<li><code>Failure</code> and <code>ErrorActionFailure</code> of your rules, and <code>RuleMessageThrottled</code>.</li>
<li>The number of connected devices from fleet indexing, compared with yesterday.</li>
</ul>
<p>That last one is the simplest and often the first to tell you that something happened. If you are coming from another cloud, one more table is waiting for you.</p>`,
`<p>IoT Core עצמו הוא שירות אזורי שפרוס על כמה AZs. מה שנשבר הוא בדרך כלל הצד שלך, הקצה. אחרי תקלה קצרה ב-region, או firmware גרוע, כל הצי מתחבר מחדש בבת אחת. בקצב של 3,000 connects בשנייה ל-account, מיליון מכשירים צריכים לפחות 6 דקות בערך. אם כולם מנסים שוב מיד, זה לוקח הרבה יותר.</p>
<p>התיקון הוא ב-firmware: <strong>exponential backoff עם jitter</strong>, כך שהמכשירים מחכים יותר אחרי כל כישלון, ולא כולם מחכים אותו זמן. זכור גם את שתי המגבלות לכל חיבור: 100 publishes בשנייה, ש-gateways עם הרבה חיישנים מגיעים אליהם ראשונים, ו-connect אחד (1) בשנייה לכל client ID.</p>
<p><strong>אין failover מובנה בין regions.</strong> רושמים את המכשירים בשני regions, או משתמשים ב-configurable endpoints עם custom domain, ומחליפים דרך DNS. כשהחוליה החלשה היא הקישור עצמו, <strong>Greengrass V2</strong> על gateway מריץ מקומית פונקציות Lambda או containers, שומר נתונים ב-buffer עם stream manager כשאין חיבור, ומסנכרן את ה-shadows כשהקישור חוזר.</p>
<p>ועכשיו החשבון. ב-us-east-1, נכון ל-2026, יש בו ארבעה חלקים. המילים המודגשות בשורה השנייה קובעות את רובו:</p>
<table>
<tr><th>רכיב</th><th>מחיר ומדידה</th></tr>
<tr><td>Connectivity</td><td>$0.08 למיליון דקות חיבור, נמדד לפי דקה</td></tr>
<tr><td>Messaging</td><td>בערך $1 למיליון ב-tier הראשון, זול יותר בנפח; <strong>נמדד בחתיכות של 5 KB</strong> (הודעה של 6 KB = 2 הודעות)</td></tr>
<tr><td>פעולות shadow ו-registry</td><td>לכל מיליון פעולות, נמדד בחתיכות של 1 KB</td></tr>
<tr><td>Rules engine</td><td>לכל מיליון rules שהופעלו ועוד לכל מיליון actions (בחתיכות של 5 KB)</td></tr>
</table>
<p>נעשה את החשבון למיליון מכשירים שמחוברים כל הזמן. זה 1M × 43,800 דקות בחודש ≈ 43.8 מיליארד דקות ≈ <strong>$3,500 בחודש</strong> על connectivity. אם כל אחד גם שולח הודעה של 300 bytes בכל דקה, אלה בערך 43.8 מיליארד הודעות. עם מדרגות הנפח ($1.00, אחר כך $0.80, אחר כך $0.70 למיליון) זה ≈ <strong>$31,000 בחודש</strong>, עוד לפני rules.</p>
<p>כלומר ההודעות עולות הרבה יותר מהחיבורים, וכל הודעה של 300 bytes מחויבת כמו 5 KB מלאים. מכאן שלוש דרכים לחסוך. אחד כמה מדידות להודעה אחת, עד קצת פחות מ-5 KB. שלח כשערך משתנה ולא לפי טיימר. והשתמש ב-<strong>Basic Ingest</strong>: כשהמידע הולך רק ל-rule, פרסם ל-<code>$aws/rules/&lt;rule_name&gt;/...</code>, שעוקף את ה-broker ואת חיוב ה-messaging שלו. מכשירים אחרים לא יכולים לעשות subscribe להודעות האלה.</p>
<p><strong>הגדר alerts על אלה</strong>, ב-namespace בשם <code>AWS/IoT</code>:</p>
<ul>
<li><code>Connect.Throttle</code> ו-<code>Connect.AuthError</code>.</li>
<li><code>PublishIn.Throttle</code>.</li>
<li><code>Failure</code> ו-<code>ErrorActionFailure</code> של ה-rules שלך, ו-<code>RuleMessageThrottled</code>.</li>
<li>מספר המכשירים המחוברים לפי fleet indexing, לעומת אתמול.</li>
</ul>
<p>האחרון הוא הפשוט ביותר, ולעתים קרובות הראשון שמספר לך שקרה משהו. אם אתה מגיע מענן אחר, מחכה לך עוד טבלה אחת.</p>`
        )
      },
      {
        h: t("Azure, GCP, and what to tell the factory", "Azure, GCP, ומה עונים למפעל"),
        body: t(
`<p>Azure has a direct counterpart for almost every part. In GCP most of the cells are empty, because Google retired its service in 2023:</p>
<table>
<tr><th>AWS IoT Core</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Message broker + registry</td><td>Azure IoT Hub (+ Event Grid MQTT broker for pure pub/sub)</td><td>None since Cloud IoT Core was retired (16 Aug 2023): partner platforms or a self-run broker (EMQX, HiveMQ) on GKE + Pub/Sub</td><td>IoT Hub is device-to-cloud / cloud-to-device, not free device-to-device pub/sub</td></tr>
<tr><td>Device Shadow (classic + named)</td><td>Device twin (desired / reported, tags)</td><td>-</td><td>Twins have one document per device plus module twins</td></tr>
<tr><td>Fleet provisioning / JITP</td><td>Device Provisioning Service (DPS)</td><td>-</td><td>DPS also assigns devices across several hubs</td></tr>
<tr><td>Rules engine</td><td>Message routing + Event Grid, Stream Analytics</td><td>-</td><td>IoT Core rules use SQL with many direct actions</td></tr>
<tr><td>Jobs</td><td>IoT Hub jobs, Device Update for IoT Hub</td><td>-</td><td>Both support staged OTA</td></tr>
<tr><td>Pricing per minute + 5 KB message</td><td>Units per tier (S1/S2/S3) with daily message quotas, 4 KB metering</td><td>-</td><td>Azure is capacity-based, AWS is pay-per-use</td></tr>
</table>
<p><strong>Moving from Azure IoT Hub</strong> is mostly a problem of devices and not of the cloud. They need new certificates or a re-provisioning flow (from DPS to fleet provisioning), a new endpoint and new topics: IoT Hub's <code>devices/{id}/messages/events/</code> becomes your own <code>dt/...</code> scheme. Device twins become shadows, and a large twin is split into named shadows under 8 KB each. Routes become rules.</p>
<p>The order matters. Ship the new endpoint and credentials in a firmware update <em>before</em> the cutover, and let both clouds accept connections during the migration window. A device that misses the window has nobody to talk to. The Azure side is in <a href="#/lesson/azure-iot-hub">the IoT Hub lesson</a> and in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">IoT Hub vs Event Hubs vs Event Grid</a>.</p>
<p>So here is the answer for the factory. Each unit gets its own key, created inside the device, and its own certificate, from your CA or through a claim. One policy with the thing name in it serves the whole fleet. The setting that was changed at night waits in the shadow, a rule with an error action watches the temperature, and updates go out as jobs that can stop themselves.</p>
<p>Remember one certificate per device, and jitter on every reconnect: these are the two things that are hardest to fix after the devices have shipped. From here, <a href="#/lesson/aws-kinesis">Kinesis Data Streams and Firehose</a> shows where the readings go after the rule, and <a href="#/lesson/iot-fleets-ota">the fleets and OTA lesson</a> goes deeper into safe updates.</p>`,
`<p>ב-Azure יש מקבילה ישירה כמעט לכל חלק. ב-GCP רוב התאים ריקים, כי Google סגרה את השירות שלה ב-2023:</p>
<table>
<tr><th>AWS IoT Core</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Message broker ועוד registry</td><td>Azure IoT Hub (ועוד MQTT broker של Event Grid ל-pub/sub נקי)</td><td>אין מאז ש-Cloud IoT Core נסגר (16 באוגוסט 2023): פלטפורמות של שותפים או broker שאתה מריץ (EMQX, HiveMQ) על GKE ועוד Pub/Sub</td><td>IoT Hub הוא device-to-cloud ו-cloud-to-device, לא pub/sub חופשי בין מכשירים</td></tr>
<tr><td>Device Shadow (קלאסי ו-named)</td><td>Device twin (desired / reported, tags)</td><td>-</td><td>ב-twins יש מסמך אחד לכל מכשיר, ועוד module twins</td></tr>
<tr><td>Fleet provisioning / JITP</td><td>Device Provisioning Service (DPS)</td><td>-</td><td>DPS גם מחלק מכשירים בין כמה hubs</td></tr>
<tr><td>Rules engine</td><td>Message routing ועוד Event Grid, Stream Analytics</td><td>-</td><td>ה-rules של IoT Core משתמשים ב-SQL עם הרבה actions ישירים</td></tr>
<tr><td>Jobs</td><td>IoT Hub jobs, Device Update for IoT Hub</td><td>-</td><td>שניהם תומכים ב-OTA מדורג</td></tr>
<tr><td>תמחור לפי דקה ולפי הודעה של 5 KB</td><td>יחידות לפי tier (S1/S2/S3) עם מכסת הודעות יומית, מדידה של 4 KB</td><td>-</td><td>Azure מבוסס קיבולת, AWS מבוסס שימוש</td></tr>
</table>
<p><strong>מעבר מ-Azure IoT Hub</strong> הוא בעיקר בעיה של מכשירים ולא של ענן. הם צריכים certificates חדשים או תהליך provisioning מחדש (מ-DPS ל-fleet provisioning), endpoint חדש ו-topics חדשים: ה-<code>devices/{id}/messages/events/</code> של IoT Hub הופך לסכמה <code>dt/...</code> משלך. device twins הופכים ל-shadows, ו-twin גדול מתפצל ל-named shadows של פחות מ-8 KB כל אחד. routes הופכים ל-rules.</p>
<p>הסדר חשוב. שלח את ה-endpoint ואת ה-credentials החדשים בעדכון firmware <em>לפני</em> המעבר, ותן לשני העננים לקבל חיבורים במהלך חלון המיגרציה. למכשיר שמפספס את החלון אין עם מי לדבר. את הצד של Azure תמצא ב<a href="#/lesson/azure-iot-hub">שיעור על IoT Hub</a> וב<a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">השוואה בין IoT Hub, Event Hubs ו-Event Grid</a>.</p>
<p>אז זאת התשובה למפעל. כל יחידה מקבלת מפתח משלה, שנוצר בתוך המכשיר, ו-certificate משלה, מה-CA שלך או דרך claim. policy אחד, עם שם ה-thing בתוכו, משרת את כל הצי. ההגדרה ששינית בלילה מחכה ב-shadow, rule עם error action משגיח על הטמפרטורה, והעדכונים יוצאים כ-jobs שיודעים לעצור את עצמם.</p>
<p>זכור certificate אחד לכל מכשיר, ו-jitter בכל חיבור מחדש: אלה שני הדברים שהכי קשה לתקן אחרי שהמכשירים יצאו מהמפעל. מכאן, השיעור על <a href="#/lesson/aws-kinesis">Kinesis Data Streams ו-Firehose</a> מראה לאן הולכות המדידות אחרי ה-rule, והשיעור <a href="#/lesson/iot-fleets-ota">על צי מכשירים ו-OTA</a> מעמיק בעדכונים בטוחים.</p>`
        )
      }
    ],
    diagram:
`  device (X.509 cert, client ID = thing name)
     |  MQTT/TLS 8883 (or 443 + ALPN)
     v
  +---------------- AWS IoT Core (region) ----------------+
  | auth: cert -> IoT policy (\${iot:Connection.Thing...})  |
  | broker: topics dt/..., QoS 0/1, persistent sessions   |
  | shadows: $aws/things/<name>/shadow/[name/<n>/]update         |
  | rules engine: SELECT ... FROM 'dt/#' WHERE ...        |
  +------+-------------+-------------+-------------+------+
         v             v             v             v
      Lambda     Kinesis/Firehose   S3/DynamoDB   error action -> S3/SQS
  Jobs ---> thing groups (staged OTA, abort on 5% failures)`,
    handsOn: [
      { cmd: "aws iot describe-endpoint --endpoint-type iot:Data-ATS",
        what: t("Get your account's data endpoint; devices connect here on 8883 (or 443 with ALPN).",
                "לקבל את ה-data endpoint של ה-account; המכשירים מתחברים אליו ב-8883 (או ב-443 עם ALPN).") },
      { cmd: "mosquitto_sub -h <endpoint> -p 8883 --cafile AmazonRootCA1.pem --cert dev.crt --key dev.key -i thermo-00042 -t '$aws/things/thermo-00042/shadow/name/config/update/delta' -v",
        what: t("Act as the device and watch shadow deltas arrive when the backend changes 'desired'.",
                "לשחק את המכשיר ולראות את ה-deltas של ה-shadow מגיעים כשה-backend משנה את desired.") },
      { cmd: "aws iot search-index --query-string 'connectivity.connected:false AND attributes.fw:2.3.0' --max-results 50",
        what: t("Fleet indexing: find offline devices on a given firmware (enable thing connectivity indexing first).",
                "Fleet indexing: למצוא מכשירים לא מחוברים עם firmware מסוים (קודם מדליקים thing connectivity indexing).") },
      { cmd: "aws iot update-certificate --certificate-id 9f3c... --new-status REVOKED",
        what: t("Revoke one compromised device without touching the rest of the fleet.",
                "לבטל מכשיר אחד שנפרץ בלי לגעת בשאר הצי.") },
      { cmd: "aws iot describe-job-execution --job-id fw-2-4-0-wave1 --thing-name thermo-00042",
        what: t("See where one device is in an OTA rollout (QUEUED, IN_PROGRESS, SUCCEEDED, FAILED, TIMED_OUT).",
                "לראות איפה מכשיר אחד נמצא ב-rollout של OTA (QUEUED, IN_PROGRESS, SUCCEEDED, FAILED, TIMED_OUT).") }
    ],
    mnemonic: t(
      "Cert, Policy, Topic, Shadow, Rule, Job: one cert per device, a policy with the thing name in it, topics you designed, shadows for state, rules with an error action, jobs that can abort. And 128 KB in, billed by 5 KB.",
      "Cert, Policy, Topic, Shadow, Rule, Job: cert אחד לכל מכשיר, policy עם שם ה-thing בפנים, topics שתכננת, shadows למצב, rules עם error action, ו-jobs שיכולים לעצור. ו-128 KB מקסימום, חיוב לפי 5 KB."
    ),
    pitfalls: [
      t("Expecting QoS 2 or exactly-once. AWS IoT Core supports QoS 0 and 1 only, and even QoS 0 can be delivered more than once. Dedupe by message ID and make consumers idempotent.",
        "לצפות ל-QoS 2 או ל-exactly-once. AWS IoT Core תומך רק ב-QoS 0 ו-1, ואפילו QoS 0 יכול להימסר יותר מפעם אחת. עושים dedupe לפי message ID ומוודאים שה-consumers הם idempotent."),
      t("Two processes using the same client ID (a device plus a debug script, or a restarted container) keep kicking each other off: a reconnect loop that looks like network trouble.",
        "שני תהליכים עם אותו client ID (מכשיר ועוד סקריפט debug, או container שעלה מחדש) מעיפים זה את זה כל הזמן: לולאת reconnect שנראית כמו בעיית רשת."),
      t("Sending tiny messages every second from a million devices: each is billed as a full 5 KB unit. Batch to just under 5 KB, send on change, and use Basic Ingest for data that only feeds rules.",
        "לשלוח הודעות זעירות כל שנייה ממיליון מכשירים: כל אחת מחויבת כיחידה מלאה של 5 KB. מאחדים עד קצת מתחת ל-5 KB, שולחים כשמשהו משתנה, ומשתמשים ב-Basic Ingest למידע שרק מזין rules."),
      t("Rules without an error action. When Lambda throttles or a Kinesis stream is full, messages are silently dropped; route failures to S3 or SQS and alarm on ErrorActionFailure.",
        "Rules בלי error action. כש-Lambda עושה throttle או ש-stream של Kinesis מלא, הודעות נזרקות בשקט; מנתבים כשלים ל-S3 או ל-SQS ומגדירים alarm על ErrorActionFailure.")
    ],
    interview: [
      { q: t("How would you provision 500,000 devices built by a contract manufacturer you only partly trust?",
             "איך תעשה provisioning ל-500,000 מכשירים שמיוצרים אצל קבלן ייצור שאתה סומך עליו רק חלקית?"),
        a: t("Keys are generated inside a secure element and never leave it. Either the chip vendor pre-provisions certs signed by my CA (registered in IoT Core with JITP and a template), or devices ship with a narrow claim cert and use fleet provisioning by claim with a pre-provisioning Lambda that checks the serial against an allowlist I receive separately. One fleet-wide policy using the thing-name variable, Device Defender audit for shared certs, and a revocation path per device.",
               "המפתחות נוצרים בתוך secure element ולא יוצאים ממנו. או שספק השבב עושה pre-provisioning ל-certs שחתומים על ידי ה-CA שלי (רשום ב-IoT Core עם JITP ו-template), או שהמכשירים יוצאים עם claim cert מצומצם ומשתמשים ב-fleet provisioning by claim, עם Lambda של pre-provisioning שבודקת את המספר הסידורי מול allowlist שאני מקבל בערוץ נפרד. Policy אחד לכל הצי עם המשתנה של שם ה-thing, audit של Device Defender על certs משותפים, ודרך לבטל כל מכשיר בנפרד.") },
      { q: t("Shadow or plain MQTT messages: what goes where?",
             "Shadow או הודעות MQTT רגילות: מה הולך לאן?"),
        a: t("Shadows hold small, current state that must survive disconnection: desired config, reported firmware, last known mode. Telemetry streams (temperatures every minute) go as messages to topics and through rules into Kinesis or S3; putting them in the shadow costs a shadow operation per update, hits the 8 KB limit and loses history. Commands that must arrive later go into desired state; fire-and-forget commands can be messages with a persistent session.",
               "Shadows מחזיקים מצב קטן ועדכני שצריך לשרוד ניתוק: קונפיגורציה desired, גרסת firmware ב-reported, המצב האחרון הידוע. Telemetry (טמפרטורות כל דקה) נשלח כהודעות ל-topics ודרך rules ל-Kinesis או ל-S3; לשים אותו ב-shadow עולה פעולת shadow על כל עדכון, נתקע במגבלה של 8 KB ומאבד היסטוריה. פקודות שחייבות להגיע גם מאוחר יותר הולכות ל-desired; פקודות fire-and-forget יכולות להיות הודעות עם persistent session.") },
      { q: t("After a regional incident, 800,000 devices reconnect and IoT Core throttles them. What went wrong and what do you change?",
             "אחרי תקלה אזורית, 800,000 מכשירים מתחברים מחדש ו-IoT Core עושה להם throttle. מה השתבש ומה תשנה?"),
        a: t("The account's connect quota (3,000 per second by default) can't absorb a synchronized herd, and devices retrying immediately make it worse. Fix in firmware: exponential backoff with full jitter and a cap of minutes; keep persistent sessions so they don't all resubscribe and replay. Operationally: request a higher connect quota ahead of time, alarm on Connect.Throttle, and test the reconnect storm in a load test.",
               "מכסת ה-connect של ה-account (3,000 בשנייה כברירת מחדל) לא יכולה לספוג עדר מסונכרן, ומכשירים שמנסים שוב מיד מחמירים את המצב. התיקון ב-firmware: exponential backoff עם full jitter ותקרה של דקות; לשמור persistent sessions כדי שלא כולם יעשו subscribe מחדש ו-replay. מבחינה תפעולית: לבקש מראש מכסת connect גבוהה יותר, alarm על Connect.Throttle, ולבדוק את סערת ה-reconnect ב-load test.") }
    ],
    quiz: [
      { q: t("A device publishes a 12 KB message. How many messages are you billed for?",
             "מכשיר מפרסם הודעה של 12 KB. על כמה הודעות תחויב?"),
        options: [
          t("1", "1"),
          t("2", "2"),
          t("3", "3"),
          t("12", "12")
        ],
        answer: 2,
        explain: t("Messaging is metered in 5 KB increments: 12 KB rounds up to three 5 KB units.",
                   "Messaging נמדד בחתיכות של 5 KB: 12 KB מתעגל למעלה לשלוש יחידות של 5 KB.") },
      { q: t("Which QoS levels does AWS IoT Core support?",
             "באילו רמות QoS תומך AWS IoT Core?"),
        options: [
          t("0, 1 and 2", "0, 1 ו-2"),
          t("Only 1", "רק 1"),
          t("0 and 2", "0 ו-2"),
          t("0 and 1", "0 ו-1")
        ],
        answer: 3,
        explain: t("QoS 0 and 1 only. A QoS 2 publish or subscribe gets no PUBACK/SUBACK.",
                   "רק QoS 0 ו-1. Publish או subscribe עם QoS 2 לא מקבלים PUBACK או SUBACK.") },
      { q: t("How do you stop one device from connecting with another device's client ID?",
             "איך מונעים ממכשיר להתחבר עם ה-client ID של מכשיר אחר?"),
        options: [
          t("Restrict <code>iot:Connect</code> to <code>client/${iot:Connection.Thing.ThingName}</code> and require the thing to be attached", "להגביל את <code>iot:Connect</code> ל-<code>client/${iot:Connection.Thing.ThingName}</code> ולדרוש שה-thing יהיה מחובר ל-cert"),
          t("Use QoS 1 for all publishes", "להשתמש ב-QoS 1 בכל ה-publishes"),
          t("Turn on persistent sessions", "להדליק persistent sessions"),
          t("Use a different topic prefix per device", "להשתמש ב-prefix שונה ל-topic בכל מכשיר")
        ],
        answer: 0,
        explain: t("The policy variable ties the allowed client ID to the thing attached to the certificate, so a device can only connect as itself.",
                   "ה-policy variable קושר את ה-client ID המותר ל-thing שמחובר ל-certificate, כך שמכשיר יכול להתחבר רק בתור עצמו.") },
      { q: t("What does Basic Ingest change?",
             "מה Basic Ingest משנה?"),
        options: [
          t("It raises the payload limit above 128 KB", "הוא מעלה את מגבלת ה-payload מעל 128 KB"),
          t("It sends messages straight to a rule, skipping the broker and its messaging charge", "הוא שולח הודעות ישר ל-rule, עוקף את ה-broker ואת חיוב ה-messaging"),
          t("It enables QoS 2 for rules", "הוא מאפשר QoS 2 ל-rules"),
          t("It stores messages for offline subscribers", "הוא שומר הודעות ל-subscribers שאינם מחוברים")
        ],
        answer: 1,
        explain: t("Publishing to <code>$aws/rules/&lt;rule_name&gt;/...</code> delivers to that rule without pub/sub fan-out and without messaging cost; other devices can't subscribe to it.",
                   "Publish ל-<code>$aws/rules/&lt;rule_name&gt;/...</code> מגיע ל-rule הזה בלי fan-out של pub/sub ובלי עלות messaging; מכשירים אחרים לא יכולים לעשות לו subscribe.") }
    ],
    related: ["iot-fleets-ota", "azure-iot-hub", "azure-iot-hub-vs-event-hubs-vs-event-grid", "pr-realtime-protocols", "cloud-event-services", "cloud-serverless", "cloud-iam-security", "aws-cloudwatch"]
  });

  /* ---------------------------------------------------------------------- */
  INFRA.lessons.push({
    id: "aws-cloudwatch",
    track: "aws",
    order: 18,
    icon: "🔭",
    level: 2,
    minutes: 20,
    title: t("CloudWatch: Metrics, Logs, Alarms, Insights and the Bill",
             "CloudWatch: metrics, logs, alarms, insights והחשבון"),
    tldr: t(
      "CloudWatch is AWS's built-in observability: every service already sends metrics to it, your apps add custom metrics (every unique dimension combination is a billed metric) and logs (log groups that never expire unless you set retention), and alarms watch metrics with M-of-N datapoints, anomaly bands and composite logic. Logs Insights queries logs on demand, Container Insights and Application Signals cover Kubernetes and APM, and traces go through OpenTelemetry into X-Ray. The surprise bills are high-cardinality metrics, log ingestion and dashboards or tools that poll GetMetricData.",
      "CloudWatch הוא ה-observability המובנה של AWS: כל שירות כבר שולח אליו metrics, האפליקציות שלך מוסיפות custom metrics (כל צירוף ייחודי של dimensions הוא metric בתשלום) ו-logs (log groups שלא פגים לעולם אם לא הגדרת retention), ו-alarms עוקבים אחרי metrics עם M-of-N datapoints, פסי anomaly ולוגיקה מורכבת. Logs Insights מריץ שאילתות על logs לפי דרישה, Container Insights ו-Application Signals מכסים Kubernetes ו-APM, ו-traces עוברים דרך OpenTelemetry ל-X-Ray. החשבונות המפתיעים הם metrics עם cardinality גבוה, ingestion של logs, ו-dashboards או כלים שמושכים GetMetricData."
    ),
    intro: { en: `<p>The bill arrives, and CloudWatch, which nobody thinks about, costs more than the servers it watches. In the same week, checkout was down for ten minutes at night and no alarm fired. The alarm existed. It just stayed grey, in a state called INSUFFICIENT_DATA.</p>
<p>Both problems have the same cause. CloudWatch works from the first day without any setup, so nobody learns how it counts. And it counts in ways that are easy to get wrong: what is one metric, how long a log is kept, and what an alarm does when there is no data.</p>
<p>By the end of this lesson you'll be able to publish a metric without multiplying it by accident, query logs, build an alarm that wakes people only for a real problem, and find the line in the bill that grew.</p>`,
      he: `<p>החשבון מגיע, ו-CloudWatch, שאף אחד לא חושב עליו, עולה יותר מהשרתים שהוא משגיח עליהם. באותו שבוע ה-checkout היה למטה עשר דקות בלילה, ואף alarm לא צלצל. ה-alarm היה קיים. הוא פשוט נשאר אפור, במצב שנקרא INSUFFICIENT_DATA.</p>
<p>לשתי הבעיות יש אותה סיבה. CloudWatch עובד מהיום הראשון בלי שום הגדרה, ולכן אף אחד לא לומד איך הוא סופר. והוא סופר בדרכים שקל לטעות בהן: מה נחשב metric אחד, כמה זמן נשמר log, ומה alarm עושה כשאין נתונים.</p>
<p>בסוף השיעור תוכל לפרסם metric בלי להכפיל אותו בטעות, לתשאל logs, לבנות alarm שמעיר אנשים רק על בעיה אמיתית, ולמצוא את השורה בחשבון שגדלה.</p>` },
    analogy: t(
      "CloudWatch is a hospital's monitoring floor. Every bed already has a heart-rate monitor (free AWS metrics); you can clip on extra sensors (custom metrics), but each sensor is a monthly rental, and clipping one per visitor instead of per patient bankrupts the ward. The nurses' notes go into binders (log groups) that nobody throws away unless told to. The alarm panel beeps only when a reading stays bad for several checks, and the head nurse's pager (composite alarm) rings only when several panels agree something is really wrong.",
      "CloudWatch הוא קומת הניטור של בית חולים. ליד כל מיטה כבר יש מוניטור דופק (ה-metrics החינמיים של AWS); אפשר לחבר חיישנים נוספים (custom metrics), אבל כל חיישן הוא השכרה חודשית, ולחבר חיישן לכל מבקר במקום לכל מטופל מפשיט את המחלקה. רשימות האחיות נכנסות לקלסרים (log groups) שאף אחד לא זורק אם לא אמרו לו. לוח ההתראות מצפצף רק כשקריאה נשארת רעה לאורך כמה בדיקות, וה-pager של האחות הראשית (composite alarm) מצלצל רק כשכמה לוחות מסכימים שמשהו באמת לא בסדר."
    ),
    sections: [
      {
        h: t("A family of tools you already have", "משפחה של כלים שכבר יש לך"),
        body: t(
`<p>CloudWatch isn't one tool. It is a family, and four members do most of the work:</p>
<ul>
<li><strong>Metrics</strong> are numbers over time. More than 100 AWS services send basic metrics for free, and you can add custom metrics of your own.</li>
<li><strong>Logs</strong> hold text and JSON lines in log groups. You search them with Logs Insights, watch them with Live Tail, turn them into metrics with metric filters, and forward them with subscription filters. Anomaly detection works on them too.</li>
<li><strong>Alarms</strong> watch metrics, with a fixed threshold, a learned band (anomaly detection), a formula (metric math) or a combination of other alarms. They can notify SNS or act on Auto Scaling, EC2, Systems Manager and Lambda.</li>
<li><strong>Dashboards</strong> show everything on one screen.</li>
</ul>
<p>Around them are more specific tools: <strong>Synthetics</strong> (scripts that visit your site), <strong>RUM</strong> (measurements from real browsers), <strong>Container Insights</strong>, <strong>Application Signals</strong> (application monitoring with SLOs), <strong>Database Insights</strong>, and <strong>X-Ray</strong> for traces, which are now fed by OpenTelemetry.</p>
<p>It's the natural default for metrics and alarms of AWS services, because they're already there, for Lambda and ECS logs, and for a team that wants one native place to look. There are three cases where another tool should lead:</p>
<ul>
<li>Your platform is built around Prometheus on Kubernetes: use Amazon Managed Service for Prometheus with Managed Grafana.</li>
<li>You take in many TB of logs a day and need search: use OpenSearch, or S3 with Athena, and keep only a short retention in CloudWatch.</li>
<li>The company already works with Datadog, Grafana Cloud or something similar. CloudWatch still feeds it the AWS metrics, and you keep an eye on the API bill. <a href="#/lesson/obs-datadog-victoriametrics">This lesson</a> compares the options.</li>
</ul>
<p>If metrics, logs and alerts are new to you as ideas, start with <a href="#/lesson/obs-metrics">metrics</a> and <a href="#/lesson/obs-alerting">alerting</a>, and come back. Here we look at how CloudWatch implements them, starting with the thing it counts.</p>`,
`<p>CloudWatch הוא לא כלי אחד. הוא משפחה, וארבעה מבני המשפחה עושים את רוב העבודה:</p>
<ul>
<li><strong>Metrics</strong> הם מספרים לאורך זמן. יותר מ-100 שירותי AWS שולחים basic metrics בחינם, ואפשר להוסיף custom metrics משלך.</li>
<li><strong>Logs</strong> שומרים שורות טקסט ו-JSON בתוך log groups. מחפשים בהם עם Logs Insights, צופים בהם עם Live Tail, הופכים אותם ל-metrics עם metric filters ומעבירים אותם הלאה עם subscription filters. גם זיהוי אנומליות עובד עליהם.</li>
<li><strong>Alarms</strong> עוקבים אחרי metrics, עם סף קבוע, פס נלמד (anomaly detection), נוסחה (metric math) או שילוב של alarms אחרים. הם יכולים להודיע ל-SNS או לפעול על Auto Scaling, EC2, Systems Manager ו-Lambda.</li>
<li><strong>Dashboards</strong> מציגים הכל במסך אחד.</li>
</ul>
<p>מסביבם יש כלים ממוקדים יותר: <strong>Synthetics</strong> (סקריפטים שמבקרים באתר שלך), <strong>RUM</strong> (מדידות מדפדפנים אמיתיים), <strong>Container Insights</strong>, <strong>Application Signals</strong> (ניטור אפליקציות עם SLOs), <strong>Database Insights</strong>, ו-<strong>X-Ray</strong> בשביל traces, שהיום מגיעים מ-OpenTelemetry.</p>
<p>זאת ברירת המחדל הטבעית ל-metrics ול-alarms של שירותי AWS, כי הם כבר שם, ל-logs של Lambda ושל ECS, ולצוות שרוצה מקום native אחד להסתכל בו. בשלושה מקרים כלי אחר צריך להוביל:</p>
<ul>
<li>הפלטפורמה שלך בנויה סביב Prometheus על Kubernetes: השתמש ב-Amazon Managed Service for Prometheus עם Managed Grafana.</li>
<li>אתה קולט הרבה TB של logs ביום וצריך חיפוש: השתמש ב-OpenSearch, או ב-S3 עם Athena, והשאר ב-CloudWatch רק retention קצר.</li>
<li>החברה כבר עובדת עם Datadog, עם Grafana Cloud או עם משהו דומה. CloudWatch עדיין מזין אותו ב-metrics של AWS, ואתה שומר עין על חשבון ה-API. <a href="#/lesson/obs-datadog-victoriametrics">השיעור הזה</a> משווה בין האפשרויות.</li>
</ul>
<p>אם metrics, logs ו-alerts חדשים לך כרעיונות, התחל מהשיעורים על <a href="#/lesson/obs-metrics">metrics</a> ועל <a href="#/lesson/obs-alerting">alerting</a>, וחזור לכאן. כאן נראה איך CloudWatch מממש אותם, ונתחיל מהדבר שהוא סופר.</p>`
        )
      },
      {
        h: t("What counts as one metric, and when an alarm stays silent", "מה נחשב metric אחד, ומתי alarm שותק"),
        body: t(
`<p>A <strong>metric</strong> has a namespace (<code>AWS/EC2</code>, <code>Shop/Checkout</code>), a name, and up to 30 dimensions, which are labels such as Service or Region. Now the sentence that explains most of the big bills: <strong>every unique combination of dimension values is a separate metric</strong>. Each one is billed on its own. You can also query only the exact combinations you published, because CloudWatch doesn't add up custom metrics for you.</p>
<p>Metrics come at a resolution of 1 minute, or 1 second if you ask for high resolution, and alarms on 10 or 30 seconds cost more. You can send a datapoint that is up to 2 weeks old. You can't delete a metric: it expires 15 months after its last datapoint. Until then CloudWatch keeps less and less detail:</p>
<table>
<tr><th>Period</th><th>Kept for</th></tr>
<tr><td>&lt; 60 s (high resolution)</td><td>3 hours</td></tr>
<tr><td>60 s</td><td>15 days</td></tr>
<tr><td>300 s</td><td>63 days</td></tr>
<tr><td>3600 s</td><td>455 days (15 months)</td></tr>
</table>
<p>So an incident from this morning can be studied second by second, but only for three hours. If you need those details for the review, save them now.</p>
<p>There are two ways to publish a custom metric. <code>PutMetricData</code> is an API call, and you pay for the call too. The other is the <strong>Embedded Metric Format</strong> (EMF): you print a structured JSON log line, and CloudWatch Logs turns it into metrics in the background. In Lambda it is the usual choice, because printing is enough, and the original event stays available to Logs Insights. CloudWatch now also accepts <strong>OpenTelemetry metrics</strong> natively, with labels in place of dimensions, and queries and alarms in PromQL.</p>
<p><strong>Logs</strong> have a simple structure. A log group is where you set retention, the KMS key, permissions and the class. Inside it are log streams, one per instance, container or Lambda environment, and inside those are the events. Remember one default: <strong>retention is "never expire"</strong> until you change it.</p>
<p>The <strong>class</strong> of a log group is chosen when you create it, and can't be changed. <strong>Standard</strong> has everything. <strong>Essentials</strong>, which used to be called Infrequent Access, costs about half to ingest and the same to store. In return you give up metric filters, subscription filters, Live Tail, anomaly detection, EMF extraction and the <code>GetLogEvents</code> and <code>FilterLogEvents</code> calls. You read it through Logs Insights.</p>
<p><strong>Alarms</strong> check a metric, a formula or a Metrics Insights query in every <em>period</em>. Two settings decide whether you'll trust them. The first is <strong>M out of N datapoints</strong>: "3 of 5 one-minute periods" ignores a short spike. The second is what to do about <strong>missing data</strong>, and here is our grey alarm:</p>
<ul>
<li><code>missing</code> is the default. The alarm keeps its state or moves to INSUFFICIENT_DATA, and nobody is called.</li>
<li><code>notBreaching</code> suits error counts, which exist only when there are errors.</li>
<li><code>breaching</code> suits heartbeats: no data means that the thing is dead.</li>
<li><code>ignore</code> keeps the current state.</li>
</ul>
<p>Two more kinds are worth knowing. <strong>Anomaly detection</strong> compares the metric with a band learned from its history, and is billed as 3 metrics. <strong>Composite alarms</strong> combine other alarms with <code>AND</code>, <code>OR</code> and <code>NOT</code>, so that one incident makes one call.</p>
<p>These are the limits you may meet, as of 2026. The one people meet first is the number of subscription filters:</p>
<table>
<tr><th>Limit</th><th>Value</th></tr>
<tr><td>Dimensions per metric</td><td>30</td></tr>
<tr><td>Log event size</td><td>1 MB (1,024 KB)</td></tr>
<tr><td><code>PutLogEvents</code> batch</td><td>1 MB; 5,000 requests per second per account per region (adjustable)</td></tr>
<tr><td>Subscription filters per log group</td><td>5</td></tr>
<tr><td>Metric filters per log group</td><td>100</td></tr>
<tr><td>Log groups per account per region</td><td>1,000,000</td></tr>
<tr><td>Live Tail concurrent sessions</td><td>15</td></tr>
</table>
<p>Enough theory. Let's publish something and break it.</p>`,
`<p>ל-<strong>metric</strong> יש namespace (<code>AWS/EC2</code>, <code>Shop/Checkout</code>), שם, ועד 30 dimensions, שהם תוויות כמו Service או Region. ועכשיו המשפט שמסביר את רוב החשבונות הגדולים: <strong>כל צירוף ייחודי של ערכי dimensions הוא metric נפרד</strong>. על כל אחד משלמים בנפרד. בנוסף, אפשר לשאול רק על הצירופים המדויקים שפרסמת, כי CloudWatch לא מסכם בשבילך custom metrics.</p>
<p>metrics נשמרים ברזולוציה של דקה 1, או של שנייה 1 אם ביקשת high resolution, ו-alarms של 10 או 30 שניות עולים יותר. אפשר לשלוח datapoint בן עד 2 שבועות. אי אפשר למחוק metric: הוא פג 15 חודשים אחרי ה-datapoint האחרון שלו. עד אז CloudWatch שומר פחות ופחות פרטים:</p>
<table>
<tr><th>Period</th><th>נשמר למשך</th></tr>
<tr><td>&lt; 60 s (high resolution)</td><td>3 שעות</td></tr>
<tr><td>60 s</td><td>15 ימים</td></tr>
<tr><td>300 s</td><td>63 ימים</td></tr>
<tr><td>3600 s</td><td>455 ימים (15 חודשים)</td></tr>
</table>
<p>כלומר תקלה מהבוקר אפשר לחקור שנייה אחרי שנייה, אבל רק במשך שלוש שעות. אם אתה צריך את הפרטים האלה לתחקיר, שמור אותם עכשיו.</p>
<p>יש שתי דרכים לפרסם custom metric. <code>PutMetricData</code> היא קריאת API, וגם על הקריאה משלמים. הדרך השנייה היא <strong>Embedded Metric Format</strong> (בקיצור EMF): מדפיסים שורת log של JSON מובנה, ו-CloudWatch Logs הופך אותה ל-metrics ברקע. ב-Lambda זאת הבחירה הרגילה, כי מספיק להדפיס, והאירוע המקורי נשאר זמין ל-Logs Insights. היום CloudWatch מקבל גם <strong>OpenTelemetry metrics</strong> באופן native, עם labels במקום dimensions, ועם שאילתות ו-alarms ב-PromQL.</p>
<p>ל-<strong>logs</strong> יש מבנה פשוט. ב-log group מגדירים retention, KMS key, הרשאות ו-class. בתוכו יש log streams, אחד לכל instance, container או סביבת Lambda, ובתוכם נמצאים ה-events. זכור ברירת מחדל אחת: <strong>ה-retention הוא "לא פג לעולם"</strong>, עד שמשנים אותו.</p>
<p>את ה-<strong>class</strong> של log group בוחרים ביצירה, ואי אפשר לשנות אותו. ב-<strong>Standard</strong> יש הכל. <strong>Essentials</strong>, שנקרא בעבר Infrequent Access, עולה בערך חצי ב-ingestion ואותו דבר ב-storage. בתמורה מוותרים על metric filters, על subscription filters, על Live Tail, על זיהוי אנומליות, על חילוץ EMF ועל הקריאות <code>GetLogEvents</code> ו-<code>FilterLogEvents</code>. קוראים אותו דרך Logs Insights.</p>
<p><strong>Alarms</strong> בודקים metric, נוסחה או שאילתת Metrics Insights בכל <em>period</em>. שתי הגדרות קובעות אם תסמוך עליהם. הראשונה היא <strong>M מתוך N datapoints</strong>: הגדרה של "3 מתוך 5 periods של דקה" מתעלמת מקפיצה קצרה. השנייה היא מה עושים עם <strong>missing data</strong>, וכאן נמצא ה-alarm האפור שלנו:</p>
<ul>
<li><code>missing</code> היא ברירת המחדל. ה-alarm שומר על המצב שלו או עובר ל-INSUFFICIENT_DATA, ואף אחד לא מקבל קריאה.</li>
<li><code>notBreaching</code> מתאים לספירת שגיאות, שקיימת רק כשיש שגיאות.</li>
<li><code>breaching</code> מתאים ל-heartbeats: אם אין נתונים, הדבר מת.</li>
<li><code>ignore</code> משאיר את המצב הנוכחי.</li>
</ul>
<p>כדאי להכיר עוד שני סוגים. <strong>Anomaly detection</strong> משווה את ה-metric לפס שנלמד מההיסטוריה שלו, ומחויב כמו 3 metrics. <strong>Composite alarms</strong> משלבים alarms אחרים עם <code>AND</code>, <code>OR</code> ו-<code>NOT</code>, כך שתקלה אחת מביאה קריאה אחת.</p>
<p>אלה המגבלות שאתה עשוי לפגוש, נכון ל-2026. הראשונה שאנשים פוגשים היא מספר ה-subscription filters:</p>
<table>
<tr><th>מגבלה</th><th>ערך</th></tr>
<tr><td>Dimensions ל-metric</td><td>30</td></tr>
<tr><td>גודל log event</td><td>1 MB (1,024 KB)</td></tr>
<tr><td>Batch של <code>PutLogEvents</code></td><td>1 MB; 5,000 בקשות בשנייה ל-account ול-region (ניתן להגדלה)</td></tr>
<tr><td>Subscription filters ל-log group</td><td>5</td></tr>
<tr><td>Metric filters ל-log group</td><td>100</td></tr>
<tr><td>Log groups ל-account ול-region</td><td>1,000,000</td></tr>
<tr><td>Sessions של Live Tail במקביל</td><td>15</td></tr>
</table>
<p>מספיק תיאוריה. בוא נפרסם משהו ונשבור אותו.</p>`
        )
      },
      {
        h: t("Hands-on: stop the leak, ask the logs, wake one person", "Hands-on: לעצור את הנזילה, לשאול את ה-logs, להעיר אדם אחד"),
        body: t(
`<p>The first command below is the most profitable one in the lesson: it finds every log group with no retention and sets 30 days. Then come a custom metric with two dimensions that have few values, and an alarm. In the alarm, look for the M-of-N setting and the missing-data setting.</p>
<pre># set retention on every log group that has none (the #1 cost fix)
aws logs describe-log-groups --query 'logGroups[?!retentionInDays].logGroupName' --output text \\
  | tr '\\t' '\\n' | xargs -I{} aws logs put-retention-policy --log-group-name {} --retention-in-days 30

# a custom metric with two low-cardinality dimensions
aws cloudwatch put-metric-data --namespace Shop/Checkout --metric-name OrdersFailed \\
  --dimensions Service=checkout,Region=eu-west-1 --value 3 --unit Count

# alarm: p99 latency over 800 ms in 3 of 5 minutes; no data = not breaching
aws cloudwatch put-metric-alarm --alarm-name checkout-p99-high \\
  --namespace AWS/ApplicationELB --metric-name TargetResponseTime \\
  --dimensions Name=LoadBalancer,Value=app/shop-alb/50dc6c495c0c9188 \\
  --extended-statistic p99 --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 \\
  --threshold 0.8 --comparison-operator GreaterThanThreshold \\
  --treat-missing-data notBreaching --alarm-actions arn:aws:sns:eu-west-1:111122223333:oncall</pre>
<p>Before you run the first command on a real account, check that no log group has to be kept longer for legal reasons, because expired logs are gone. The alarm fires when p99 latency is above 0.8 seconds in 3 out of 5 minutes. If nobody visits the site and there is no data, <code>notBreaching</code> keeps it quiet, which is right for latency and would be wrong for a heartbeat.</p>
<p>Next, <strong>Logs Insights</strong>. You can run these four queries in the console or with <code>aws logs start-query</code>. They all have the same shape: choose, filter, then group with <code>stats</code>.</p>
<pre># errors per 5 minutes
fields @timestamp, @message
| filter @message like /ERROR/
| stats count(*) as errors by bin(5m)

# top failing paths in JSON access logs
fields status, path, latency_ms
| filter status &gt;= 500
| stats count(*) as n, avg(latency_ms) as avg_ms, pct(latency_ms, 99) as p99 by path
| sort n desc
| limit 20

# Lambda: cold starts, memory headroom and p99 duration per hour
filter @type = "REPORT"
| stats count(*) as invocations,
        sum(strcontains(@message, "Init Duration")) as cold_starts,
        max(@maxMemoryUsed / 1000 / 1000) as max_mem_mb,
        pct(@duration, 99) as p99_ms by bin(1h)

# which log groups cost the most? (run on a few big groups; billed per GB scanned)
stats sum(strlen(@message)) / 1024 / 1024 as mb by @log
| sort mb desc | limit 10</pre>
<p>The second query is the one to keep: it gives the failing paths, with a count and a p99 for each. The third turns Lambda's REPORT lines into cold starts and memory headroom. The last one tells you which log group fills up fastest, but run it on a few groups and a short time range, because you pay for every GB scanned.</p>
<p>Now the alarm that calls a person. In Terraform, look at <code>alarm_rule</code>:</p>
<pre>resource "aws_cloudwatch_log_group" "checkout" {
  name              = "/ecs/checkout"
  retention_in_days = 30
  kms_key_id        = aws_kms_key.logs.arn
  log_group_class   = "STANDARD"          # or "INFREQUENT_ACCESS" (Essentials), fixed at creation
}

resource "aws_cloudwatch_composite_alarm" "checkout_down" {
  alarm_name    = "checkout-user-impact"
  alarm_rule    = "ALARM(checkout-p99-high) AND ALARM(checkout-5xx-rate)"
  alarm_actions = [aws_sns_topic.oncall.arn]
}</pre>
<p>The pager rings only when latency is high <em>and</em> requests fail. Each of the two alarms still exists and still helps you investigate, but alone it doesn't wake anybody.</p>
<p>Finally, EMF from a Python Lambda. One log line creates two metrics, <code>LatencyMs</code> and <code>Failed</code>. Notice where <code>order_id</code> goes:</p>
<pre>import json, time
def emit(latency_ms, ok, order_id):
    print(json.dumps({
        "_aws": {"Timestamp": int(time.time() * 1000),
                 "CloudWatchMetrics": [{"Namespace": "Shop/Checkout",
                                        "Dimensions": [["Service", "PaymentProvider"]],
                                        "Metrics": [{"Name": "LatencyMs", "Unit": "Milliseconds"},
                                                    {"Name": "Failed", "Unit": "Count"}]}]},
        "Service": "checkout", "PaymentProvider": "cardco",
        "LatencyMs": latency_ms, "Failed": 0 if ok else 1,
        "orderId": order_id}))      # searchable in Logs Insights, NOT a billed metric</pre>
<p>It is outside the <code>CloudWatchMetrics</code> block, so it is a <em>property</em> and not a dimension. You can search for one order in Logs Insights, and you don't pay for a metric per order. Hold on to that difference, because the bill section is built on it. Before the bill, one more question: who may read all these logs?</p>`,
`<p>הפקודה הראשונה כאן היא הרווחית ביותר בשיעור: היא מוצאת כל log group בלי retention ומגדירה לו 30 ימים. אחריה באים custom metric עם שני dimensions שיש להם מעט ערכים, ו-alarm. ב-alarm חפש את ההגדרה של M מתוך N ואת ההגדרה של missing data.</p>
<pre># set retention on every log group that has none (the #1 cost fix)
aws logs describe-log-groups --query 'logGroups[?!retentionInDays].logGroupName' --output text \\
  | tr '\\t' '\\n' | xargs -I{} aws logs put-retention-policy --log-group-name {} --retention-in-days 30

# a custom metric with two low-cardinality dimensions
aws cloudwatch put-metric-data --namespace Shop/Checkout --metric-name OrdersFailed \\
  --dimensions Service=checkout,Region=eu-west-1 --value 3 --unit Count

# alarm: p99 latency over 800 ms in 3 of 5 minutes; no data = not breaching
aws cloudwatch put-metric-alarm --alarm-name checkout-p99-high \\
  --namespace AWS/ApplicationELB --metric-name TargetResponseTime \\
  --dimensions Name=LoadBalancer,Value=app/shop-alb/50dc6c495c0c9188 \\
  --extended-statistic p99 --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 \\
  --threshold 0.8 --comparison-operator GreaterThanThreshold \\
  --treat-missing-data notBreaching --alarm-actions arn:aws:sns:eu-west-1:111122223333:oncall</pre>
<p>לפני שאתה מריץ את הפקודה הראשונה על account אמיתי, בדוק שאין log group שחייבים לשמור יותר זמן מסיבות משפטיות, כי logs שפגו לא חוזרים. ה-alarm מופעל כשה-latency ב-p99 הוא מעל 0.8 שניות ב-3 מתוך 5 דקות. אם אף אחד לא נכנס לאתר ואין נתונים, <code>notBreaching</code> משאיר אותו שקט. זה נכון ל-latency, והיה שגוי ל-heartbeat.</p>
<p>עכשיו <strong>Logs Insights</strong>. את ארבע השאילתות האלה אפשר להריץ ב-console או עם <code>aws logs start-query</code>. לכולן אותו מבנה: בוחרים, מסננים, ואז מקבצים עם <code>stats</code>.</p>
<pre># errors per 5 minutes
fields @timestamp, @message
| filter @message like /ERROR/
| stats count(*) as errors by bin(5m)

# top failing paths in JSON access logs
fields status, path, latency_ms
| filter status &gt;= 500
| stats count(*) as n, avg(latency_ms) as avg_ms, pct(latency_ms, 99) as p99 by path
| sort n desc
| limit 20

# Lambda: cold starts, memory headroom and p99 duration per hour
filter @type = "REPORT"
| stats count(*) as invocations,
        sum(strcontains(@message, "Init Duration")) as cold_starts,
        max(@maxMemoryUsed / 1000 / 1000) as max_mem_mb,
        pct(@duration, 99) as p99_ms by bin(1h)

# which log groups cost the most? (run on a few big groups; billed per GB scanned)
stats sum(strlen(@message)) / 1024 / 1024 as mb by @log
| sort mb desc | limit 10</pre>
<p>את השאילתה השנייה כדאי לשמור: היא נותנת את ה-paths שנכשלים, עם ספירה ו-p99 לכל אחד. השלישית הופכת את שורות ה-REPORT של Lambda ל-cold starts ולמרווח זיכרון. האחרונה מגלה איזה log group מתמלא הכי מהר, אבל הרץ אותה על כמה groups בודדים ועל טווח זמן קצר, כי משלמים על כל GB שנסרק.</p>
<p>ועכשיו ה-alarm שמזעיק אדם. ב-Terraform הסתכל על <code>alarm_rule</code>:</p>
<pre>resource "aws_cloudwatch_log_group" "checkout" {
  name              = "/ecs/checkout"
  retention_in_days = 30
  kms_key_id        = aws_kms_key.logs.arn
  log_group_class   = "STANDARD"          # or "INFREQUENT_ACCESS" (Essentials), fixed at creation
}

resource "aws_cloudwatch_composite_alarm" "checkout_down" {
  alarm_name    = "checkout-user-impact"
  alarm_rule    = "ALARM(checkout-p99-high) AND ALARM(checkout-5xx-rate)"
  alarm_actions = [aws_sns_topic.oncall.arn]
}</pre>
<p>הטלפון מצלצל רק כשה-latency גבוה <em>וגם</em> בקשות נכשלות. כל אחד משני ה-alarms עדיין קיים ועוזר לך לחקור, אבל לבד הוא לא מעיר אף אחד.</p>
<p>ולבסוף, EMF מתוך Lambda ב-Python. שורת log אחת יוצרת שני metrics, את <code>LatencyMs</code> ואת <code>Failed</code>. שים לב לאן הולך <code>order_id</code>:</p>
<pre>import json, time
def emit(latency_ms, ok, order_id):
    print(json.dumps({
        "_aws": {"Timestamp": int(time.time() * 1000),
                 "CloudWatchMetrics": [{"Namespace": "Shop/Checkout",
                                        "Dimensions": [["Service", "PaymentProvider"]],
                                        "Metrics": [{"Name": "LatencyMs", "Unit": "Milliseconds"},
                                                    {"Name": "Failed", "Unit": "Count"}]}]},
        "Service": "checkout", "PaymentProvider": "cardco",
        "LatencyMs": latency_ms, "Failed": 0 if ok else 1,
        "orderId": order_id}))      # searchable in Logs Insights, NOT a billed metric</pre>
<p>הוא נמצא מחוץ לבלוק <code>CloudWatchMetrics</code>, ולכן הוא <em>property</em> ולא dimension. אפשר לחפש הזמנה אחת ב-Logs Insights, ולא משלמים על metric לכל הזמנה. זכור את ההבדל הזה, כי החלק על החשבון בנוי עליו. לפני החשבון, עוד שאלה אחת: מי רשאי לקרוא את כל ה-logs האלה?</p>`
        )
      },
      {
        h: t("Logs know too much: access, encryption, many accounts", "ה-logs יודעים יותר מדי: גישה, הצפנה והרבה accounts"),
        body: t(
`<p>Logs leak more secrets and personal data than databases do, because nobody plans what goes into them. So begin with <strong>sensitive data</strong>. A <strong>data protection policy</strong> on a log group finds and masks emails, card numbers and keys, and only principals with <code>logs:Unmask</code> see the original. That is a safety net; fix the logger as well.</p>
<p><strong>Writing</strong> should use the workload's own IAM role: an instance profile, an ECS task role, IRSA or Pod Identity on EKS, or a Lambda execution role. Never put access keys in an agent's configuration. <code>cloudwatch:PutMetricData</code> doesn't support resource ARNs, so limit it with the condition key <code>cloudwatch:namespace</code>.</p>
<p><strong>Reading</strong> is controlled per log group ARN. Give each team <code>logs:StartQuery</code> on its own groups only.</p>
<p><strong>Encryption</strong> is always on. Attach your own KMS key to a log group if you want control over it, including the option of destroying the key and with it the data (crypto-shredding). The key policy must allow the service principal <code>logs.&lt;region&gt;.amazonaws.com</code>, or writes fail.</p>
<p><strong>In private subnets</strong>, interface VPC endpoints for <code>monitoring</code> (metrics and alarms) and <code>logs</code> let workloads send telemetry without a NAT gateway, and without its charge per GB.</p>
<p><strong>With many accounts</strong>, you don't want to log in to each one during an incident. Cross-account observability links the source accounts to one central <em>monitoring account</em>, with a sink and links of the Observability Access Manager, usually through Organizations. From there you can search the metrics, logs, traces and Application Signals of all the linked accounts, and no data is copied.</p>
<p>When you check an existing account, look for these first:</p>
<ul>
<li>Retention of "never expire" on everything.</li>
<li>Debug logging that was left on in production.</li>
<li><code>logs:*</code> for every developer on production groups, which hold customer data.</li>
<li>Alarms whose SNS topic has no subscribers.</li>
<li>An SNS topic in a different region from its alarm.</li>
</ul>
<p>The first two cost money, and the last two are alarms that never ring. Money is our next stop.</p>`,
`<p>logs מדליפים יותר סודות ומידע אישי מאשר databases, כי אף אחד לא מתכנן מה נכנס אליהם. לכן נתחיל <strong>במידע רגיש</strong>. <strong>data protection policy</strong> על log group מוצא וממסך כתובות מייל, מספרי כרטיסים ומפתחות, ורק principals עם <code>logs:Unmask</code> רואים את המקור. זאת רשת ביטחון, אז תקן גם את ה-logger.</p>
<p><strong>כתיבה</strong> צריכה להשתמש ב-IAM role של ה-workload עצמו: instance profile, ECS task role, IRSA או Pod Identity ב-EKS, או execution role של Lambda. אף פעם לא שמים access keys בקונפיגורציה של agent. <code>cloudwatch:PutMetricData</code> לא תומך ב-resource ARNs, אז הגבל אותו עם ה-condition key שנקרא <code>cloudwatch:namespace</code>.</p>
<p><strong>קריאה</strong> נשלטת לפי ARN של log group. תן לכל צוות <code>logs:StartQuery</code> רק על ה-groups שלו.</p>
<p><strong>הצפנה</strong> תמיד פעילה. חבר KMS key משלך ל-log group אם אתה רוצה שליטה בו, כולל האפשרות להשמיד את ה-key ואיתו את המידע (crypto-shredding). ה-key policy חייב לאשר את ה-service principal בשם <code>logs.&lt;region&gt;.amazonaws.com</code>, אחרת הכתיבות נכשלות.</p>
<p><strong>ב-subnets פרטיים</strong>, interface VPC endpoints של <code>monitoring</code> (metrics ו-alarms) ושל <code>logs</code> מאפשרים ל-workloads לשלוח telemetry בלי NAT gateway, ובלי החיוב שלו על כל GB.</p>
<p><strong>כשיש הרבה accounts</strong>, אתה לא רוצה להתחבר לכל אחד מהם באמצע תקלה. cross-account observability מחבר את ה-source accounts ל-<em>monitoring account</em> מרכזי אחד, בעזרת sink ו-links של Observability Access Manager, בדרך כלל דרך Organizations. משם אפשר לחפש ב-metrics, ב-logs, ב-traces וב-Application Signals של כל ה-accounts המחוברים, ושום מידע לא מועתק.</p>
<p>כשאתה בודק account קיים, חפש קודם את אלה:</p>
<ul>
<li>retention של "לא פג לעולם" על הכל.</li>
<li>debug logging שנשאר דלוק ב-production.</li>
<li>הרשאת <code>logs:*</code> לכל מפתח על groups של production, שיש בהם מידע של לקוחות.</li>
<li>alarms שאין subscribers ל-SNS topic שלהם.</li>
<li>SNS topic שנמצא ב-region אחר מה-alarm שלו.</li>
</ul>
<p>השניים הראשונים עולים כסף, והשניים האחרונים הם alarms שלא מצלצלים. הכסף הוא התחנה הבאה שלנו.</p>`
        )
      },
      {
        h: t("Finding the line in the bill that grew", "למצוא את השורה בחשבון שגדלה"),
        body: t(
`<p>First, two services that save you work, and one that is on its way out. <strong>Container Insights</strong>, with enhanced observability on EKS and ECS, collects metrics of clusters, nodes, pods and containers through the CloudWatch agent or the observability add-on. <strong>Application Signals</strong> instruments your services automatically with OpenTelemetry (ADOT, the AWS distribution of it) and gives you RED metrics (rate, errors, duration), a service map and SLOs without building dashboards by hand.</p>
<p>What is leaving is the X-Ray SDK and daemon. They entered maintenance mode on 25 February 2026, and support ends on 25 February 2027. X-Ray itself stays. For new code, use the OpenTelemetry SDKs, with the ADOT collector or the CloudWatch agent sending the traces to X-Ray.</p>
<p><strong>A word on reliability.</strong> Metrics and alarms are regional, so keep the alarm and its SNS topic in the region of the metric. But a region that watches itself is blind when it goes down. Add a Synthetics canary or an external probe from another region.</p>
<p>Now the prices, for us-east-1 as of 2026. Look at what each row multiplies by: metrics, requests or GB.</p>
<table>
<tr><th>Item</th><th>Price</th></tr>
<tr><td>Custom metrics</td><td>$0.30 per metric/month (first 10k), $0.10 (to 250k), $0.05 above</td></tr>
<tr><td>Metric API: <code>GetMetricData</code></td><td>$0.01 per 1,000 metrics requested (never in the free tier)</td></tr>
<tr><td>Alarms</td><td>$0.10 standard, $0.30 high resolution, anomaly detection = 3 metrics, composite $0.50</td></tr>
<tr><td>Logs ingestion</td><td>~$0.50/GB Standard, ~$0.25/GB Essentials (first tiers)</td></tr>
<tr><td>Logs storage</td><td>$0.03 per GB-month (compressed)</td></tr>
<tr><td>Logs Insights</td><td>Per GB scanned</td></tr>
<tr><td>Free tier</td><td>10 custom metrics, 10 alarms, 3 dashboards (50 metrics each), 5 GB logs</td></tr>
</table>
<p>Small numbers, but the multiplication does the damage. Three calculations show how:</p>
<p><strong>One dimension too many.</strong> A developer adds <code>CustomerId</code> as a dimension to 3 metrics. With 50,000 customers that makes 150,000 metrics: 10,000 × $0.30 plus 140,000 × $0.10 ≈ <strong>$17,000/month</strong>. Keep IDs as EMF properties, as we did with the order, and query them in Logs Insights.</p>
<p><strong>Debug logs.</strong> 1 TB a day is about 30 TB a month, × $0.50 ≈ <strong>$15,000/month</strong> before storage. Common sources are VPC Flow Logs and Lambda functions that write too much. Sample, raise the log level, use Essentials for audit-style logs, or send the bulk to S3.</p>
<p><strong>Tools that ask too often.</strong> An outside tool or a wall of dashboards that fetches 20,000 metrics every minute makes 20,000 × 43,200 ≈ 864 million metric requests a month ≈ <strong>$8,600/month</strong> in <code>GetMetricData</code>. Poll less often, limit the integration to the namespaces you use, or move to metric streams.</p>
<p>Two slower leaks complete the list: storage that never expires, and a dashboard widget that scans 30 days of a busy log group on every refresh.</p>
<p>To find yours, open Cost Explorer and group CloudWatch by usage type. <code>CW:MetricMonitorUsage</code> is custom metrics, <code>DataProcessing-Bytes</code> is log ingestion, <code>TimedStorage-ByteHrs</code> is log storage, and <code>CW:GMD-Metrics</code> is polling. Then set an alarm on <code>IncomingBytes</code> in <code>AWS/Logs</code> per log group, so that the next explosion calls you before the invoice does.</p>`,
`<p>קודם שני שירותים שחוסכים לך עבודה, ואחד שבדרך החוצה. <strong>Container Insights</strong>, עם enhanced observability ב-EKS וב-ECS, אוסף metrics של clusters, nodes, Pods ו-containers דרך ה-CloudWatch agent או ה-observability add-on. <strong>Application Signals</strong> עושה instrumentation אוטומטי לשירותים שלך עם OpenTelemetry (דרך ADOT, ההפצה של AWS), ונותן לך RED metrics (קצב, שגיאות ומשך), service map ו-SLOs בלי לבנות dashboards ביד.</p>
<p>מי שעוזבים הם ה-SDK וה-daemon של X-Ray. הם נכנסו ל-maintenance mode ב-25 בפברואר 2026, והתמיכה מסתיימת ב-25 בפברואר 2027. X-Ray עצמו נשאר. בקוד חדש השתמש ב-SDKs של OpenTelemetry, כשה-collector של ADOT או ה-CloudWatch agent שולחים את ה-traces ל-X-Ray.</p>
<p><strong>מילה על אמינות.</strong> metrics ו-alarms הם אזוריים, אז השאר את ה-alarm ואת ה-SNS topic שלו ב-region של ה-metric. אבל region שמשגיח על עצמו עיוור כשהוא נופל. הוסף canary של Synthetics או probe חיצוני מ-region אחר.</p>
<p>ועכשיו המחירים, ל-us-east-1 נכון ל-2026. שים לב במה כל שורה מוכפלת: ב-metrics, בבקשות או ב-GB.</p>
<table>
<tr><th>פריט</th><th>מחיר</th></tr>
<tr><td>Custom metrics</td><td>$0.30 ל-metric לחודש (10k הראשונים), $0.10 (עד 250k), $0.05 מעל</td></tr>
<tr><td>Metric API: <code>GetMetricData</code></td><td>$0.01 לכל 1,000 metrics שמבקשים (אף פעם לא ב-free tier)</td></tr>
<tr><td>Alarms</td><td>$0.10 רגיל, $0.30 high resolution, anomaly detection = 3 metrics, composite $0.50</td></tr>
<tr><td>Ingestion של logs</td><td>~$0.50 ל-GB ב-Standard, ~$0.25 ל-GB ב-Essentials (ב-tiers הראשונים)</td></tr>
<tr><td>Storage של logs</td><td>$0.03 ל-GB לחודש (דחוס)</td></tr>
<tr><td>Logs Insights</td><td>לפי GB שנסרק</td></tr>
<tr><td>Free tier</td><td>10 custom metrics, 10 alarms, 3 dashboards (50 metrics כל אחד), 5 GB של logs</td></tr>
</table>
<p>אלה מספרים קטנים, אבל הנזק מגיע מהכפל. שלושה חישובים מראים איך:</p>
<p><strong>dimension אחד יותר מדי.</strong> מפתח מוסיף <code>CustomerId</code> כ-dimension ל-3 metrics. עם 50,000 לקוחות נוצרים 150,000 metrics: 10,000 × $0.30 ועוד 140,000 × $0.10 ≈ <strong>$17,000 בחודש</strong>. השאר מזהים כ-properties ב-EMF, כמו שעשינו עם ההזמנה, ושאל עליהם ב-Logs Insights.</p>
<p><strong>logs של debug.</strong> 1 TB ביום הם בערך 30 TB בחודש, × $0.50 ≈ <strong>$15,000 בחודש</strong> עוד לפני storage. מקורות נפוצים הם VPC Flow Logs ופונקציות Lambda שכותבות יותר מדי. עשה sampling, העלה את רמת ה-log, השתמש ב-Essentials ל-logs בסגנון audit, או שלח את הכמויות הגדולות ל-S3.</p>
<p><strong>כלים ששואלים יותר מדי.</strong> כלי חיצוני או קיר של dashboards שמושך 20,000 metrics בכל דקה יוצר 20,000 × 43,200 ≈ 864 מיליון בקשות metric בחודש ≈ <strong>$8,600 בחודש</strong> על <code>GetMetricData</code>. הורד את תדירות ה-polling, הגבל את האינטגרציה ל-namespaces שבשימוש, או עבור ל-metric streams.</p>
<p>שתי נזילות איטיות יותר משלימות את הרשימה: storage שלא פג לעולם, ו-widget ב-dashboard שסורק 30 ימים של log group עמוס בכל רענון.</p>
<p>כדי למצוא את שלך, פתח את Cost Explorer וקבץ את CloudWatch לפי usage type. <code>CW:MetricMonitorUsage</code> הוא custom metrics, <code>DataProcessing-Bytes</code> הוא ingestion של logs, <code>TimedStorage-ByteHrs</code> הוא storage של logs, ו-<code>CW:GMD-Metrics</code> הוא polling. אחר כך הגדר alarm על <code>IncomingBytes</code> ב-<code>AWS/Logs</code> לכל log group, כדי שהפיצוץ הבא יצלצל אליך לפני שהחשבונית מגיעה.</p>`
        )
      },
      {
        h: t("The same tools in Azure and GCP", "אותם כלים ב-Azure וב-GCP"),
        body: t(
`<p>The ideas are the same in every cloud, but the defaults and the billing units are not. The last column holds the differences that will show up in your bill or in your queries:</p>
<table>
<tr><th>CloudWatch</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Metrics (namespaces, dimensions)</td><td>Azure Monitor Metrics</td><td>Cloud Monitoring (+ Managed Service for Prometheus)</td><td>GCP bills custom metrics by samples/bytes ingested, AWS per metric per month</td></tr>
<tr><td>Logs + Logs Insights</td><td>Log Analytics workspace + KQL</td><td>Cloud Logging (log buckets, Log Analytics with SQL)</td><td>KQL is richer; GCP's _Default bucket keeps 30 days by default, AWS keeps forever by default</td></tr>
<tr><td>Alarms / composite alarms</td><td>Alert rules + action groups, processing rules</td><td>Alerting policies (multi-condition)</td><td>Similar M-of-N and missing-data concepts with different names</td></tr>
<tr><td>Application Signals / X-Ray</td><td>Application Insights (OpenTelemetry distro)</td><td>Cloud Trace + App Hub</td><td>All three now converge on OpenTelemetry</td></tr>
<tr><td>Container Insights</td><td>Container Insights (Azure Monitor) / managed Prometheus</td><td>GKE observability, Managed Prometheus</td><td>Same name, different products</td></tr>
<tr><td>Cross-account observability</td><td>Workspace per subscription or central workspace</td><td>Metrics scopes, log sinks / log scopes</td><td>AWS links accounts without copying data</td></tr>
</table>
<p>If you are <strong>moving from Azure Monitor</strong>, translate your KQL queries to the Logs Insights language, or use the OpenSearch PPL and SQL dialects that it now accepts. Rebuild the alert rules as alarms, and choose the missing-data treatment for each one yourself. Replace the Application Insights SDKs with OpenTelemetry, so the same instrumentation can send to either cloud. And set retention on every log group from the first day, because Azure's habit of retention per workspace doesn't come with you.</p>
<p>Back to the week we started with. The night alarm was silent because the metric had stopped arriving, and the default treatment of missing data doesn't call anybody; <code>breaching</code> would have. The bill grew because somebody added a dimension, left debug logging on, or connected a tool that polls every minute, and the usage type tells you which.</p>
<p>Remember three things: dimensions multiply, logs never expire on their own, and asking for data costs money too. To go on, <a href="#/lesson/obs-golden-signals">the golden signals lesson</a> helps you decide what deserves an alarm, and <a href="#/lesson/obs-logging-pipeline">the logging pipeline lesson</a> shows how to send fewer logs without losing the ones you need.</p>`,
`<p>הרעיונות זהים בכל ענן, אבל ברירות המחדל ויחידות החיוב לא. בעמודה האחרונה נמצאים ההבדלים שיופיעו בחשבון או בשאילתות שלך:</p>
<table>
<tr><th>CloudWatch</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Metrics (namespaces, dimensions)</td><td>Azure Monitor Metrics</td><td>Cloud Monitoring (ועוד Managed Service for Prometheus)</td><td>ב-GCP משלמים על custom metrics לפי samples או bytes שנקלטו, ב-AWS לפי metric לחודש</td></tr>
<tr><td>Logs ועוד Logs Insights</td><td>Log Analytics workspace ועוד KQL</td><td>Cloud Logging (log buckets, Log Analytics עם SQL)</td><td>KQL עשיר יותר; ה-bucket של _Default ב-GCP שומר 30 ימים כברירת מחדל, AWS שומר לנצח כברירת מחדל</td></tr>
<tr><td>Alarms / composite alarms</td><td>Alert rules ועוד action groups, processing rules</td><td>Alerting policies (עם כמה תנאים)</td><td>מושגים דומים של M-of-N ו-missing data בשמות אחרים</td></tr>
<tr><td>Application Signals / X-Ray</td><td>Application Insights (distro של OpenTelemetry)</td><td>Cloud Trace ועוד App Hub</td><td>שלושתם מתכנסים היום ל-OpenTelemetry</td></tr>
<tr><td>Container Insights</td><td>Container Insights (Azure Monitor) או managed Prometheus</td><td>GKE observability, Managed Prometheus</td><td>אותו שם, מוצרים שונים</td></tr>
<tr><td>Cross-account observability</td><td>Workspace לכל subscription או workspace מרכזי</td><td>Metrics scopes, log sinks או log scopes</td><td>AWS מקשר accounts בלי להעתיק נתונים</td></tr>
</table>
<p>אם אתה <strong>עובר מ-Azure Monitor</strong>, תרגם את שאילתות ה-KQL לשפה של Logs Insights, או השתמש בניבים PPL ו-SQL של OpenSearch, שהוא מקבל היום. בנה מחדש את ה-alert rules בתור alarms, ובחר בעצמך לכל אחד מה עושים עם missing data. החלף את ה-SDKs של Application Insights ב-OpenTelemetry, כדי שאותו instrumentation יוכל לשלוח לכל אחד מהעננים. והגדר retention לכל log group מהיום הראשון, כי ההרגל של Azure, שבו ה-retention מוגדר לכל workspace, לא עובר איתך.</p>
<p>נחזור לשבוע שבו התחלנו. ה-alarm של הלילה שתק כי ה-metric הפסיק להגיע, וברירת המחדל ל-missing data לא מזעיקה אף אחד. ההגדרה <code>breaching</code> הייתה מזעיקה. החשבון גדל כי מישהו הוסיף dimension, השאיר debug logging דלוק או חיבר כלי ששואל בכל דקה, וה-usage type מגלה מה מהם קרה.</p>
<p>זכור שלושה דברים: dimensions מוכפלים זה בזה, logs לא פגים מעצמם, וגם לבקש נתונים עולה כסף. להמשך, השיעור על <a href="#/lesson/obs-golden-signals">golden signals</a> עוזר להחליט מה ראוי ל-alarm, והשיעור על <a href="#/lesson/obs-logging-pipeline">logging pipeline</a> מראה איך לשלוח פחות logs בלי לאבד את אלה שאתה צריך.</p>`
        )
      }
    ],
    diagram:
`  AWS services --(free basic metrics)--------------------+
  app --PutMetricData / EMF log line--> Metrics ---------+--> Alarms (M of N, missing data,
  app/agent --PutLogEvents--> Log group (retention!)     |      anomaly band) --> SNS / ASG / Lambda
                 |-- metric filter ------> Metrics ------+          \\
                 |-- subscription filter -> Firehose/Lambda/OpenSearch  composite alarm -> page once
                 '-- Logs Insights (per GB scanned)
  OTel SDK --ADOT/CW agent--> X-Ray traces + Application Signals (SLOs)
  source accounts --OAM links--> monitoring account (one pane, no copies)`,
    handsOn: [
      { cmd: "aws logs describe-log-groups --query 'logGroups[?!retentionInDays].[logGroupName,storedBytes]' --output table",
        what: t("List log groups that never expire, with their size: usually the first cost win in any account.",
                "רשימת log groups שלא פגים לעולם, עם הגודל שלהם: בדרך כלל החיסכון הראשון בכל account.") },
      { cmd: "aws cloudwatch list-metrics --namespace Shop/Checkout --query 'length(Metrics)'",
        what: t("Count how many custom metrics a namespace really has; a number in the thousands means a high-cardinality dimension.",
                "לספור כמה custom metrics יש באמת ב-namespace; מספר באלפים אומר שיש dimension עם cardinality גבוה.") },
      { cmd: "aws logs start-query --log-group-name /aws/lambda/checkout --start-time $(date -d '-1 hour' +%s) --end-time $(date +%s) --query-string 'filter @type = \"REPORT\" | stats pct(@duration, 99) by bin(5m)'",
        what: t("Run a Logs Insights query from the CLI, then fetch results with aws logs get-query-results --query-id.",
                "להריץ שאילתת Logs Insights מה-CLI, ואז למשוך את התוצאות עם aws logs get-query-results --query-id.") },
      { cmd: "aws cloudwatch describe-alarms --state-value INSUFFICIENT_DATA --query 'MetricAlarms[].AlarmName'",
        what: t("Find alarms that can't evaluate (wrong dimensions, metric never published): they will never page you.",
                "למצוא alarms שלא מצליחים להעריך (dimensions שגויים, metric שאף פעם לא פורסם): הם אף פעם לא יזעיקו אותך.") },
      { cmd: "aws cloudwatch set-alarm-state --alarm-name checkout-p99-high --state-value ALARM --state-reason 'pager test'",
        what: t("Test the whole paging path (SNS, on-call tool, phone) without breaking anything; the alarm returns to its real state on the next evaluation.",
                "לבדוק את כל מסלול ההזעקה (SNS, כלי ה-on-call, הטלפון) בלי לשבור כלום; ה-alarm חוזר למצב האמיתי שלו בהערכה הבאה.") }
    ],
    mnemonic: t(
      "Dimensions multiply, logs never die, polling isn't free: keep IDs out of dimensions, set retention on day one, and count who calls GetMetricData.",
      "Dimensions מתרבים, logs לא מתים, polling לא בחינם: מזהים לא נכנסים ל-dimensions, retention מגדירים ביום הראשון, וסופרים מי קורא ל-GetMetricData."
    ),
    pitfalls: [
      t("Putting user IDs, request IDs or Pod names into metric dimensions. Each value is a new billed metric and none can be deleted; they stop costing only when you stop sending data to them, and by then the damage is already on that month's bill.",
        "לשים user IDs, request IDs או שמות Pods ב-dimensions של metrics. כל ערך הוא metric חדש בתשלום ואי אפשר למחוק אף אחד; הם מפסיקים לעלות רק כשמפסיקים לשלוח להם נתונים, אבל הנזק כבר בחשבון של אותו חודש."),
      t("Error-count alarms with the default missing-data treatment: when there are no errors the metric has no datapoints, the alarm sits in INSUFFICIENT_DATA, and a heartbeat alarm with notBreaching never fires when the service dies. Choose notBreaching for error counts and breaching for heartbeats.",
        "Alarms על ספירת שגיאות עם טיפול ברירת המחדל ב-missing data: כשאין שגיאות אין ל-metric נקודות, ה-alarm יושב ב-INSUFFICIENT_DATA, ו-alarm של heartbeat עם notBreaching לא יצלצל לעולם כשהשירות מת. בוחרים notBreaching לספירת שגיאות ו-breaching ל-heartbeats."),
      t("Creating log groups in the Essentials (Infrequent Access) class to save money, then discovering metric filters, subscription filters and Live Tail don't work there, and the class can't be changed.",
        "ליצור log groups ב-class של Essentials (Infrequent Access) כדי לחסוך, ואז לגלות ש-metric filters, subscription filters ו-Live Tail לא עובדים שם, ואי אפשר לשנות את ה-class."),
      t("Starting new tracing on the X-Ray SDK or daemon in 2026: they're in maintenance mode with end of support in February 2027. Use OpenTelemetry with ADOT or the CloudWatch agent.",
        "להתחיל tracing חדש עם ה-SDK או ה-daemon של X-Ray ב-2026: הם ב-maintenance mode עם סוף תמיכה בפברואר 2027. משתמשים ב-OpenTelemetry עם ADOT או עם ה-CloudWatch agent.")
    ],
    interview: [
      { q: t("The CloudWatch bill tripled this month. How do you find out why?",
             "חשבון ה-CloudWatch שולש החודש. איך תמצא למה?"),
        a: t("Cost Explorer filtered to CloudWatch, grouped by usage type: MetricMonitorUsage (custom metric count), DataProcessing-Bytes (log ingestion), TimedStorage (log storage), GMD-Metrics (GetMetricData), alarms. Then drill in: list-metrics counts per namespace to find a new high-cardinality dimension; IncomingBytes per log group to find the chatty service; CloudTrail on GetMetricData to find which role (a monitoring vendor, a dashboard) polls. Fix the source, then add a budget alarm and an IncomingBytes alarm so it can't repeat silently.",
               "Cost Explorer מסונן ל-CloudWatch ומקובץ לפי usage type: MetricMonitorUsage (מספר custom metrics), DataProcessing-Bytes (ingestion של logs), TimedStorage (storage של logs), GMD-Metrics (GetMetricData), alarms. אחר כך צוללים: ספירת list-metrics לכל namespace כדי למצוא dimension חדש עם cardinality גבוה; IncomingBytes לכל log group כדי למצוא את השירות הפטפטן; CloudTrail על GetMetricData כדי למצוא איזה role (ספק ניטור, dashboard) עושה polling. מתקנים את המקור, ואז מוסיפים budget alarm ו-alarm על IncomingBytes כדי שזה לא יחזור בשקט.") },
      { q: t("Design alerting for a checkout API so on-call gets one page for a real outage and none for blips.",
             "תתכנן alerting ל-API של checkout כך שה-on-call יקבל page אחד על תקלה אמיתית ואף אחד על קפיצות רגעיות."),
        a: t("Alert on symptoms users feel: 5xx rate (metric math errors/requests) and p99 latency, each with M-of-N (3 of 5 minutes) and the right missing-data treatment. Combine them in a composite alarm that pages, keep the child alarms as non-paging signals, add an external Synthetics canary from another region for full outages, and suppress during deploys with the composite's actions-suppressor. Cause-level alarms (CPU, queue depth) go to a ticket channel, not the pager.",
               "מתריעים על סימפטומים שמשתמשים מרגישים: אחוז 5xx (metric math של errors חלקי requests) ו-p99 latency, כל אחד עם M-of-N (3 מתוך 5 דקות) וטיפול נכון ב-missing data. משלבים אותם ב-composite alarm שמזעיק, משאירים את ה-alarms הבנים כסיגנלים שלא מזעיקים, מוסיפים canary חיצוני של Synthetics מ-region אחר לתקלות מלאות, ומשתיקים בזמן deploys עם ה-actions-suppressor של ה-composite. Alarms ברמת הסיבה (CPU, עומק תור) הולכים לערוץ של tickets, לא ל-pager.") },
      { q: t("You run 40 AWS accounts. How do you give the SRE team one place to look?",
             "יש לך 40 AWS accounts. איך נותנים לצוות ה-SRE מקום אחד להסתכל בו?"),
        a: t("CloudWatch cross-account observability: a monitoring account with an OAM sink, and links from every source account deployed through Organizations (StackSets or the console's org-wide setup), sharing metrics, logs, traces and Application Signals. No data is copied, so there's no extra ingestion cost; dashboards and alarms in the monitoring account can use cross-account metrics. For long-term log analytics, also stream selected log groups to a central S3 bucket via subscription filters and Firehose.",
               "CloudWatch cross-account observability: monitoring account עם OAM sink, ו-links מכל source account שנפרסים דרך Organizations (StackSets או ההגדרה של כל הארגון ב-console), עם שיתוף של metrics, logs, traces ו-Application Signals. שום נתון לא מועתק, אז אין עלות ingestion נוספת; dashboards ו-alarms ב-monitoring account יכולים להשתמש ב-metrics מ-accounts אחרים. לאנליטיקה ארוכת טווח של logs, שולחים בנוסף log groups נבחרים ל-S3 bucket מרכזי דרך subscription filters ו-Firehose.") }
    ],
    quiz: [
      { q: t("You publish one custom metric with dimensions Service (5 values) and Endpoint (40 values), all combinations used. How many billed metrics?",
             "אתה מפרסם custom metric אחד עם dimensions של Service (5 ערכים) ו-Endpoint (40 ערכים), וכל הצירופים בשימוש. על כמה metrics תשלם?"),
        options: [
          t("1", "1"),
          t("45", "45"),
          t("200", "200"),
          t("2", "2")
        ],
        answer: 2,
        explain: t("Each unique dimension combination is a separate metric: 5 × 40 = 200.",
                   "כל צירוף ייחודי של dimensions הוא metric נפרד: 5 × 40 = 200.") },
      { q: t("What is the default retention of a new CloudWatch log group?",
             "מה ה-retention כברירת מחדל של log group חדש ב-CloudWatch?"),
        options: [
          t("Never expire", "לא פג לעולם"),
          t("30 days", "30 ימים"),
          t("15 months", "15 חודשים"),
          t("7 days", "7 ימים")
        ],
        answer: 0,
        explain: t("Log groups keep data forever unless you set retentionInDays; storage then grows every month.",
                   "Log groups שומרים נתונים לנצח אם לא מגדירים retentionInDays; ה-storage ממשיך לגדול כל חודש.") },
      { q: t("A heartbeat metric is published every minute while the job is alive. Which missing-data treatment makes the alarm fire when the job dies?",
             "Metric של heartbeat מתפרסם כל דקה כל עוד ה-job חי. איזה טיפול ב-missing data יגרום ל-alarm לצלצל כשה-job מת?"),
        options: [
          t("notBreaching", "notBreaching"),
          t("ignore", "ignore"),
          t("missing", "missing"),
          t("breaching", "breaching")
        ],
        answer: 3,
        explain: t("With breaching, absent datapoints count as bad, so silence triggers the alarm. notBreaching would hide the outage.",
                   "עם breaching, נקודות חסרות נחשבות רעות, אז שקט מפעיל את ה-alarm. notBreaching היה מסתיר את התקלה.") },
      { q: t("Which feature does NOT work on a log group in the Essentials (formerly Infrequent Access) class?",
             "איזה פיצ'ר לא עובד על log group ב-class של Essentials (לשעבר Infrequent Access)?"),
        options: [
          t("Logs Insights queries", "שאילתות Logs Insights"),
          t("Subscription filters", "Subscription filters"),
          t("KMS encryption", "הצפנה עם KMS"),
          t("Export to S3", "Export ל-S3")
        ],
        answer: 1,
        explain: t("Essentials keeps ingestion, KMS, Logs Insights, export and cross-account features, but drops subscription filters, metric filters, Live Tail, anomaly detection and EMF extraction.",
                   "Essentials שומר על ingestion, KMS, Logs Insights, export ופיצ'רים של cross-account, אבל מוותר על subscription filters, metric filters, Live Tail, זיהוי אנומליות וחילוץ EMF.") }
    ],
    related: ["obs-metrics", "obs-logs", "obs-alerting", "obs-dashboards", "obs-traces", "obs-otel-collector", "obs-logging-pipeline", "obs-golden-signals", "obs-datadog-victoriametrics", "aws-rds-aurora", "aws-iot-core"]
  });
})();
