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
    analogy: t(
      "RDS is renting a house with a twin house next door kept as an exact copy: if yours burns down, you move next door (Multi-AZ instance), but nobody may live in the twin meanwhile. A Multi-AZ DB cluster is three houses where the two neighbours also host guests (readable standbys). Aurora is different: the furniture lives in one big warehouse that keeps six copies of every item in three towns, and the 'houses' are just rooms you attach to the warehouse. Adding a room (replica) takes minutes because nothing has to be moved.",
      "RDS זה לשכור בית עם בית תאום ליד שמוחזק כהעתק מדויק: אם הבית שלך נשרף, אתה עובר לבית הסמוך (Multi-AZ instance), אבל בינתיים אסור לאף אחד לגור בתאום. Multi-AZ DB cluster זה שלושה בתים שבהם שני השכנים גם מארחים אורחים (standbys קריאים). Aurora זה סיפור אחר: הרהיטים נמצאים במחסן ענק אחד ששומר שישה עותקים של כל פריט בשלוש ערים, וה\"בתים\" הם רק חדרים שמחברים למחסן. להוסיף חדר (replica) לוקח דקות, כי לא צריך להעביר שום רהיט."
    ),
    sections: [
      {
        h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
        body: t(
`<p><strong>db-managed-cloud</strong> compared managed Postgres across clouds and explained Aurora's quorum storage, parameter groups, blue/green upgrades and RDS Proxy pinning. This lesson is the AWS operator's view: which knob to pick, which command to run, and what it costs.</p>
<ul>
<li><strong>Amazon RDS</strong>: managed instances of PostgreSQL, MySQL, MariaDB, Oracle, SQL Server and Db2. Your database is a VM plus EBS volumes that AWS patches, backs up and fails over.</li>
<li><strong>Amazon Aurora</strong>: MySQL- and PostgreSQL-compatible engines whose storage is a distributed cluster volume shared by every instance in the cluster. Same SQL, different failure and cost model.</li>
</ul>
<table>
<tr><th>Need</th><th>Pick</th></tr>
<tr><td>Small app, dev/test, one AZ is acceptable</td><td>RDS Single-AZ (or Aurora Serverless with auto-pause)</td></tr>
<tr><td>Production OLTP, standard engine, predictable load</td><td>RDS Multi-AZ instance, or Multi-AZ DB cluster for faster failover and 2 readable standbys</td></tr>
<tr><td>Read-heavy, many replicas, fast failover, storage that grows by itself</td><td>Aurora provisioned</td></tr>
<tr><td>Spiky or idle-most-of-the-day load</td><td>Aurora Serverless (ACU-based, scales in place, can pause at 0 ACU)</td></tr>
<tr><td>Readers in other regions, regional DR with RPO around a second</td><td>Aurora Global Database</td></tr>
<tr><td>Oracle / SQL Server licensing or features</td><td>RDS for Oracle / SQL Server (Aurora doesn't speak them)</td></tr>
</table>
<p><strong>Pick something else when:</strong> access is by key at huge scale with single-digit-ms latency → DynamoDB; you need active-active writes in several regions → Aurora DSQL or a multi-region design (see staff-multi-region-data); the workload is analytics over terabytes → Redshift / Athena, not a bigger RDS instance.</p>`,
`<p>השיעור <strong>db-managed-cloud</strong> השווה Postgres מנוהל בין העננים והסביר את ה-quorum storage של Aurora, parameter groups, שדרוגי blue/green ו-pinning ב-RDS Proxy. השיעור הזה הוא המבט של מי שמפעיל את זה ב-AWS: איזה כפתור לבחור, איזו פקודה להריץ, וכמה זה עולה.</p>
<ul>
<li><strong>Amazon RDS</strong>: instances מנוהלים של PostgreSQL, MySQL, MariaDB, Oracle, SQL Server ו-Db2. ה-database שלך הוא VM ועוד EBS volumes ש-AWS מעדכנת, מגבה ומבצעת להם failover.</li>
<li><strong>Amazon Aurora</strong>: מנועים תואמי MySQL ו-PostgreSQL שה-storage שלהם הוא cluster volume מבוזר, משותף לכל ה-instances ב-cluster. אותו SQL, מודל כשלים ועלויות אחר.</li>
</ul>
<table>
<tr><th>צורך</th><th>בחירה</th></tr>
<tr><td>אפליקציה קטנה, dev/test, AZ אחד מספיק</td><td>RDS Single-AZ (או Aurora Serverless עם auto-pause)</td></tr>
<tr><td>OLTP ב-production, מנוע סטנדרטי, עומס צפוי</td><td>RDS Multi-AZ instance, או Multi-AZ DB cluster בשביל failover מהיר יותר ושני standbys קריאים</td></tr>
<tr><td>הרבה קריאות, הרבה replicas, failover מהיר, storage שגדל לבד</td><td>Aurora provisioned</td></tr>
<tr><td>עומס קופצני, או כזה שרוב היום לא עושה כלום</td><td>Aurora Serverless (לפי ACU, גדל במקום, יכול לעצור ב-0 ACU)</td></tr>
<tr><td>קוראים ב-regions אחרים, DR אזורי עם RPO של בערך שנייה</td><td>Aurora Global Database</td></tr>
<tr><td>רישוי או פיצ'רים של Oracle או SQL Server</td><td>RDS for Oracle או SQL Server (Aurora לא מדבר אותם)</td></tr>
</table>
<p><strong>תבחר משהו אחר כש:</strong> הגישה היא לפי key בסקייל ענק עם latency של מילישניות בודדות ← DynamoDB; צריך כתיבות active-active בכמה regions ← Aurora DSQL או תכנון multi-region (ראה staff-multi-region-data); העומס הוא אנליטיקה על טרה-בייטים ← Redshift או Athena, לא instance גדול יותר של RDS.</p>`
        )
      },
      {
        h: t("The core model: topologies, storage, replicas, serverless, global", "המודל: טופולוגיות, storage, replicas, serverless, global"),
        body: t(
`<p>The single most important decision is the HA topology. As of 2026:</p>
<table>
<tr><th>Topology</th><th>Copies and replication</th><th>Readable standby?</th><th>Typical failover</th></tr>
<tr><td>RDS Single-AZ</td><td>1 instance, EBS replicated inside the AZ</td><td>-</td><td>Minutes (instance recovery or restore)</td></tr>
<tr><td>RDS Multi-AZ <em>instance</em></td><td>1 standby in another AZ, synchronous block-level</td><td>No</td><td>~60-120 s</td></tr>
<tr><td>RDS Multi-AZ <em>DB cluster</em> (MySQL, PostgreSQL)</td><td>Writer + 2 readers in 3 AZs, semi-synchronous (1 reader must ack), local NVMe instance classes (<code>db.r6gd</code>, <code>db.m6gd</code>...)</td><td>Yes, 2</td><td>Typically under 35 s, longer if replica lag is high</td></tr>
<tr><td>Aurora</td><td>Cluster volume: 6 copies across 3 AZs, writes need 4/6; up to 15 replicas share it</td><td>Yes, up to 15</td><td>~30 s</td></tr>
</table>
<p><strong>Read replicas (RDS)</strong> are separate instances fed by the engine's <em>asynchronous</em> replication, each with its own storage, up to 15 per source for MySQL, MariaDB and PostgreSQL, also cross-region. They are not HA by themselves: promotion is manual and anything inside <code>ReplicaLag</code> is lost. RDS doesn't autoscale them; Aurora can (Aurora Auto Scaling on replicas, not on Global Database secondaries). Aurora replicas read the same volume, so <code>AuroraReplicaLag</code> is usually well under 100 ms.</p>
<p><strong>Storage.</strong> RDS uses gp3 (baseline 3,000 IOPS, more bought separately) or io2 for guaranteed IOPS, up to 64 TiB; storage autoscaling grows it but it never shrinks. Aurora's volume grows automatically (up to 256 TiB on recent versions) and, on current versions, shrinks when you drop data. Aurora has two storage configurations: <strong>Standard</strong> (you pay per million I/O requests) and <strong>I/O-Optimized</strong> (no I/O charge, higher instance and storage price; AWS says it wins once I/O is 25% or more of the Aurora bill). You can switch Standard to I/O-Optimized once every 30 days and back at any time.</p>
<p><strong>Aurora Serverless</strong> (AWS now drops the "v2"): capacity in ACUs, each ~2 GiB RAM plus matching CPU and network, scaling in steps as small as 0.5 ACU without dropping connections. Range is 0-256 ACU on recent engines and 0-384 on the newest platform version. <strong>Minimum 0 = auto-pause</strong>: after <code>SecondsUntilAutoPause</code> (300 s default and minimum, max 86,400 s) with no user connections the instance pauses and its compute charge stops; storage is still billed. Resume takes ~15 s, 30 s or more after 24 hours paused. It never pauses if RDS Proxy is attached, if the cluster is in a Global Database, or with logical/binlog replication on. Readers in promotion tier 0-1 follow the writer's size (good failover targets); tiers 2-15 scale on their own.</p>
<p><strong>Aurora Global Database</strong>: one primary region plus up to 10 read-only secondary regions, replicated at the storage layer with lag typically under 1 s. <em>Switchover</em> (planned) moves the primary with no data loss; <em>failover</em> (region outage) promotes a secondary and loses what was inside the lag. A global writer endpoint follows the primary after either.</p>
<p><strong>Backups.</strong> Automated backups keep daily snapshots plus transaction logs for 1-35 days (0 turns them off and kills PITR). Point-in-time restore goes to any second up to <code>LatestRestorableTime</code> (usually a few minutes ago) and <em>always creates a new instance or cluster</em> with a new endpoint. Manual snapshots live until you delete them, even after the database is gone. Use AWS Backup for cross-account and cross-region copies.</p>`,
`<p>ההחלטה הכי חשובה היא טופולוגיית ה-HA. נכון ל-2026:</p>
<table>
<tr><th>טופולוגיה</th><th>עותקים ושכפול</th><th>Standby קריא?</th><th>Failover טיפוסי</th></tr>
<tr><td>RDS Single-AZ</td><td>Instance אחד, EBS משוכפל בתוך ה-AZ</td><td>-</td><td>דקות (שחזור instance או restore)</td></tr>
<tr><td>RDS Multi-AZ <em>instance</em></td><td>Standby אחד ב-AZ אחר, סינכרוני ברמת הבלוק</td><td>לא</td><td>~60-120 s</td></tr>
<tr><td>RDS Multi-AZ <em>DB cluster</em> (MySQL, PostgreSQL)</td><td>Writer ועוד 2 readers ב-3 AZs, חצי-סינכרוני (reader אחד חייב לאשר), instance classes עם NVMe מקומי (<code>db.r6gd</code>, <code>db.m6gd</code>...)</td><td>כן, 2</td><td>בדרך כלל פחות מ-35 s, יותר אם ה-replica lag גבוה</td></tr>
<tr><td>Aurora</td><td>Cluster volume: 6 עותקים ב-3 AZs, כתיבה צריכה 4 מתוך 6; עד 15 replicas חולקים אותו</td><td>כן, עד 15</td><td>~30 s</td></tr>
</table>
<p><strong>Read replicas ב-RDS</strong> הם instances נפרדים שמוזנים בשכפול <em>אסינכרוני</em> של המנוע, כל אחד עם storage משלו, עד 15 לכל מקור ב-MySQL, MariaDB ו-PostgreSQL, גם בין regions. הם לא HA בפני עצמם: ה-promotion ידני, ומה שבתוך ה-<code>ReplicaLag</code> הולך לאיבוד. RDS לא עושה להם autoscaling; Aurora כן (Aurora Auto Scaling על replicas, אבל לא על secondaries של Global Database). Replicas של Aurora קוראים את אותו volume, אז ה-<code>AuroraReplicaLag</code> בדרך כלל הרבה מתחת ל-100 ms.</p>
<p><strong>Storage.</strong> RDS משתמש ב-gp3 (בסיס של 3,000 IOPS, ואת השאר קונים בנפרד) או ב-io2 ל-IOPS מובטח, עד 64 TiB; storage autoscaling מגדיל אותו, אבל הוא אף פעם לא קטן. ה-volume של Aurora גדל לבד (עד 256 TiB בגרסאות חדשות) ובגרסאות עדכניות גם קטן כשמוחקים מידע. ל-Aurora יש שתי תצורות storage: <strong>Standard</strong> (משלמים לכל מיליון בקשות I/O) ו-<strong>I/O-Optimized</strong> (בלי חיוב על I/O, מחיר גבוה יותר ל-instance ול-storage; לפי AWS הוא משתלם כשה-I/O הוא 25% או יותר מחשבון ה-Aurora). אפשר לעבור מ-Standard ל-I/O-Optimized פעם ב-30 ימים, ולחזור בכל זמן.</p>
<p><strong>Aurora Serverless</strong> (AWS כבר מורידה את ה-"v2"): קיבולת ב-ACUs, כל אחד ~2 GiB RAM ועוד CPU ורשת תואמים, ו-scaling בצעדים של עד 0.5 ACU בלי לנתק חיבורים. הטווח הוא 0-256 ACU במנועים חדשים ו-0-384 ב-platform version החדש ביותר. <strong>מינימום 0 = auto-pause</strong>: אחרי <code>SecondsUntilAutoPause</code> (300 s כברירת מחדל וכמינימום, מקסימום 86,400 s) בלי חיבורי משתמשים, ה-instance נעצר והחיוב על ה-compute נעצר; על ה-storage עדיין משלמים. ההתעוררות לוקחת ~15 s, ו-30 s או יותר אחרי 24 שעות בהשהיה. הוא אף פעם לא נעצר אם מחובר RDS Proxy, אם ה-cluster חלק מ-Global Database, או כש-logical/binlog replication דלוק. Readers ב-promotion tier 0-1 עוקבים אחרי הגודל של ה-writer (יעדי failover טובים); tiers 2-15 גדלים וקטנים לבד.</p>
<p><strong>Aurora Global Database</strong>: region ראשי אחד ועוד עד 10 regions משניים לקריאה בלבד, שכפול בשכבת ה-storage עם lag שבדרך כלל מתחת ל-1 s. <em>Switchover</em> (מתוכנן) מעביר את ה-primary בלי אובדן מידע; <em>failover</em> (נפילת region) מקדם secondary ומאבד את מה שהיה בתוך ה-lag. Global writer endpoint עוקב אחרי ה-primary אחרי כל אחד מהם.</p>
<p><strong>גיבויים.</strong> Automated backups שומרים snapshot יומי ועוד transaction logs ל-1-35 ימים (0 מכבה אותם והורג את ה-PITR). Point-in-time restore מחזיר לכל שנייה עד <code>LatestRestorableTime</code> (בדרך כלל לפני כמה דקות) ו<em>תמיד יוצר instance או cluster חדש</em> עם endpoint חדש. Manual snapshots חיים עד שמוחקים אותם, גם אחרי שה-database כבר נמחק. ל-copies בין accounts ובין regions משתמשים ב-AWS Backup.</p>`
        )
      },
      {
        h: t("Hands-on: create, connect, restore", "Hands-on: ליצור, להתחבר, לשחזר"),
        body: t(
`<p>An Aurora PostgreSQL cluster with a Serverless writer that pauses when idle, a password AWS generates and rotates in Secrets Manager, and IAM auth on:</p>
<pre>aws rds create-db-cluster --db-cluster-identifier orders-pg \\
  --engine aurora-postgresql --engine-version 16.6 \\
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
<p>Point-in-time restore creates a <em>new</em> cluster; you then add an instance and repoint the app:</p>
<pre>aws rds restore-db-cluster-to-point-in-time \\
  --source-db-cluster-identifier orders-pg --db-cluster-identifier orders-pg-restored \\
  --restore-to-time 2026-12-10T09:14:00Z \\
  --db-subnet-group-name private-db --vpc-security-group-ids sg-0db1234</pre>
<p>Terraform for the same cluster (instances are separate resources):</p>
<pre>resource "aws_rds_cluster" "orders" {
  cluster_identifier                  = "orders-pg"
  engine                              = "aurora-postgresql"
  engine_version                      = "16.6"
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
<p>Python: connect with a 15-minute IAM token instead of a stored password (the role needs <code>rds-db:connect</code> on <code>arn:aws:rds-db:REGION:ACCOUNT:dbuser:CLUSTER_RESOURCE_ID/app_user</code>, and the DB user needs <code>GRANT rds_iam TO app_user</code>):</p>
<pre>import boto3, psycopg

host = "orders-pg.cluster-abc123.eu-west-1.rds.amazonaws.com"
token = boto3.client("rds").generate_db_auth_token(
    DBHostname=host, Port=5432, DBUsername="app_user", Region="eu-west-1")

with psycopg.connect(host=host, port=5432, user="app_user", password=token,
                     dbname="orders", sslmode="verify-full",
                     sslrootcert="global-bundle.pem", connect_timeout=20) as conn:
    print(conn.execute("select aurora_version(), now()").fetchone())</pre>
<p>Note <code>connect_timeout=20</code>: with auto-pause, the first connection waits ~15 s for the resume.</p>`,
`<p>Cluster של Aurora PostgreSQL עם writer מסוג Serverless שנעצר כשאין עבודה, סיסמה ש-AWS מייצרת ומחליפה ב-Secrets Manager, ו-IAM auth דלוק:</p>
<pre>aws rds create-db-cluster --db-cluster-identifier orders-pg \\
  --engine aurora-postgresql --engine-version 16.6 \\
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
<p>Point-in-time restore יוצר cluster <em>חדש</em>; אחר כך מוסיפים לו instance ומפנים אליו את האפליקציה:</p>
<pre>aws rds restore-db-cluster-to-point-in-time \\
  --source-db-cluster-identifier orders-pg --db-cluster-identifier orders-pg-restored \\
  --restore-to-time 2026-12-10T09:14:00Z \\
  --db-subnet-group-name private-db --vpc-security-group-ids sg-0db1234</pre>
<p>אותו cluster ב-Terraform (ה-instances הם resources נפרדים):</p>
<pre>resource "aws_rds_cluster" "orders" {
  cluster_identifier                  = "orders-pg"
  engine                              = "aurora-postgresql"
  engine_version                      = "16.6"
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
<p>Python: מתחברים עם IAM token של 15 דקות במקום סיסמה שמורה. ה-role צריך <code>rds-db:connect</code> על <code>arn:aws:rds-db:REGION:ACCOUNT:dbuser:CLUSTER_RESOURCE_ID/app_user</code>, ומשתמש ה-DB צריך <code>GRANT rds_iam TO app_user</code>:</p>
<pre>import boto3, psycopg

host = "orders-pg.cluster-abc123.eu-west-1.rds.amazonaws.com"
token = boto3.client("rds").generate_db_auth_token(
    DBHostname=host, Port=5432, DBUsername="app_user", Region="eu-west-1")

with psycopg.connect(host=host, port=5432, user="app_user", password=token,
                     dbname="orders", sslmode="verify-full",
                     sslrootcert="global-bundle.pem", connect_timeout=20) as conn:
    print(conn.execute("select aurora_version(), now()").fetchone())</pre>
<p>שים לב ל-<code>connect_timeout=20</code>: עם auto-pause, החיבור הראשון מחכה ~15 s עד שה-instance מתעורר.</p>`
        )
      },
      {
        h: t("Security and networking", "אבטחה ורשת"),
        body: t(
`<ul>
<li><strong>Network:</strong> a DB subnet group of <em>private</em> subnets in at least 2 AZs, <code>PubliclyAccessible=false</code>, and a security group that allows 5432/3306 only from the app's security group (reference the SG, not a CIDR). Lambda reaches the DB through VPC attachment plus RDS Proxy. RDS Proxy must be in the same VPC and can't be public.</li>
<li><strong>Credentials:</strong> prefer <code>--manage-master-user-password</code>: RDS stores the master password in Secrets Manager and rotates it (every 7 days by default). Apps use their own least-privilege users, either with IAM database authentication (token valid 15 minutes, no secret to leak, AWS recommends it for modest new-connection rates, not thousands per second) or a Secrets Manager secret with a rotation Lambda. Caveat: Secrets Manager integration isn't supported for Aurora Global Database; turn it off before adding a region.</li>
<li><strong>Encryption at rest</strong> with KMS (AWS-managed or your CMK) covers storage, snapshots, replicas and logs. It can only be chosen at creation. To encrypt an existing unencrypted DB: snapshot → copy the snapshot with a KMS key → restore → cut over. Cross-region replicas and snapshot copies need a key in the target region.</li>
<li><strong>In transit:</strong> force TLS (<code>rds.force_ssl=1</code> for PostgreSQL, <code>require_secure_transport=ON</code> for MySQL) and have clients verify the server with the RDS CA bundle (<code>sslmode=verify-full</code>).</li>
<li><strong>Common misconfigurations:</strong> a snapshot shared as <em>public</em> (anyone can restore your data; AWS Config rule <code>rds-snapshots-public-prohibited</code> catches it), <code>0.0.0.0/0</code> on the DB port "temporarily", the app using the master user, deletion protection off, and backups with retention 0 on a "temporary" prod DB.</li>
</ul>`,
`<ul>
<li><strong>רשת:</strong> DB subnet group של subnets <em>פרטיים</em> בלפחות 2 AZs, <code>PubliclyAccessible=false</code>, ו-security group שמתיר 5432/3306 רק מה-security group של האפליקציה (מפנים ל-SG, לא ל-CIDR). Lambda מגיעה ל-DB דרך חיבור ל-VPC ועוד RDS Proxy. RDS Proxy חייב להיות באותו VPC ולא יכול להיות ציבורי.</li>
<li><strong>Credentials:</strong> עדיף <code>--manage-master-user-password</code>: RDS שומר את סיסמת ה-master ב-Secrets Manager ומחליף אותה (כל 7 ימים כברירת מחדל). האפליקציות משתמשות במשתמשים משלהן עם מינימום הרשאות, או עם IAM database authentication (token תקף ל-15 דקות, אין secret שיכול לדלוף, ו-AWS ממליצה עליו לקצב חיבורים חדשים מתון, לא אלפים בשנייה), או עם secret ב-Secrets Manager ו-Lambda של rotation. הסתייגות: האינטגרציה עם Secrets Manager לא נתמכת ב-Aurora Global Database; צריך לכבות אותה לפני שמוסיפים region.</li>
<li><strong>הצפנה at rest</strong> עם KMS (מפתח מנוהל של AWS או CMK שלך) מכסה storage, snapshots, replicas ו-logs. אפשר לבחור אותה רק ביצירה. כדי להצפין DB קיים לא מוצפן: snapshot ← העתקת ה-snapshot עם מפתח KMS ← restore ← מעבר. Replicas בין regions והעתקות snapshot צריכים מפתח ב-region היעד.</li>
<li><strong>In transit:</strong> מחייבים TLS (<code>rds.force_ssl=1</code> ב-PostgreSQL, <code>require_secure_transport=ON</code> ב-MySQL), והלקוחות מאמתים את השרת מול ה-CA bundle של RDS (<code>sslmode=verify-full</code>).</li>
<li><strong>טעויות קונפיגורציה נפוצות:</strong> snapshot ששותף כ<em>ציבורי</em> (כל אחד יכול לשחזר את המידע שלך; ה-rule של AWS Config <code>rds-snapshots-public-prohibited</code> תופס את זה), <code>0.0.0.0/0</code> על פורט ה-DB "רק לרגע", אפליקציה שמשתמשת ב-master user, deletion protection כבוי, וגיבויים עם retention של 0 על DB של prod שהיה "זמני".</li>
</ul>`
        )
      },
      {
        h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
        body: t(
`<p><strong>Scaling:</strong> reads scale out (replicas + the reader endpoint, or custom endpoints for reporting); writes scale up (bigger instance or more ACUs). Connection storms from Lambda or hundreds of pods go through <strong>RDS Proxy</strong> (20 proxies per account by default, attaches only to the writer of an RDS instance, any statement over 16 KB pins the session) or PgBouncer. Major upgrades go through <strong>Blue/Green Deployments</strong>; engine settings live in your own <strong>parameter groups</strong>, never the <code>default.*</code> ones (details in db-managed-cloud).</p>
<p><strong>Performance:</strong> Performance Insights reached end of life on 30 June 2026; its replacement is <strong>CloudWatch Database Insights</strong>. Standard mode (default, free) keeps 7 days of DB-load history; Advanced mode (about $0.0125 per vCPU-hour, $0.003125 per ACU-hour for Serverless) adds 15 months, execution plans and fleet views.</p>
<p><strong>The classic surprise bills:</strong></p>
<table>
<tr><th>Line on the bill</th><th>Why it explodes</th><th>Fix</th></tr>
<tr><td>Aurora I/O (Standard)</td><td>Scans, missing indexes, big batch jobs: millions of I/O requests per hour</td><td>Fix the queries; switch to I/O-Optimized once I/O is ≥25% of Aurora spend</td></tr>
<tr><td>Idle replicas and oversized instances</td><td>A reporting replica nobody uses costs the same as the writer, 24/7</td><td>Delete it, or Serverless reader in tier 2-15 that can pause</td></tr>
<tr><td>Snapshots</td><td>Manual and copied snapshots are billed forever; automated backup storage is free only up to the DB size</td><td>Lifecycle via AWS Backup; delete snapshots of deleted DBs</td></tr>
<tr><td>Serverless floor</td><td><code>MinCapacity=8</code> on a dev cluster = 8 ACU-hours every hour</td><td>Min 0 (auto-pause) or 0.5 for non-prod</td></tr>
<tr><td>Extended Support</td><td>Running a major version past its standard support date adds a per-vCPU-hour fee</td><td>Upgrade on schedule with Blue/Green</td></tr>
<tr><td>Cross-AZ / cross-region traffic</td><td>Apps in another AZ, Global Database replication, cross-region snapshot copies</td><td>Keep chatty clients in the writer's AZ where possible; budget for DR transfer</td></tr>
</table>
<p><strong>Alert on:</strong> <code>CPUUtilization</code> and <code>DBLoad</code> vs vCPUs, <code>FreeableMemory</code>, <code>DatabaseConnections</code> vs <code>max_connections</code>, <code>ReplicaLag</code> / <code>AuroraReplicaLag</code>, <code>FreeStorageSpace</code> (RDS) and, on Serverless, <code>ACUUtilization</code> near 100% (stuck at max).</p>`,
`<p><strong>Scaling:</strong> קריאות גדלות לרוחב (replicas ועוד reader endpoint, או custom endpoints לדוחות); כתיבות גדלות לגובה (instance גדול יותר או יותר ACUs). סערות חיבורים מ-Lambda או ממאות Pods עוברות דרך <strong>RDS Proxy</strong> (20 proxies ל-account כברירת מחדל, מתחבר רק ל-writer של RDS instance, וכל statement מעל 16 KB מצמיד את ה-session) או דרך PgBouncer. שדרוגי major עוברים דרך <strong>Blue/Green Deployments</strong>; הגדרות המנוע יושבות ב-<strong>parameter groups</strong> משלך, אף פעם לא ב-<code>default.*</code> (פרטים ב-db-managed-cloud).</p>
<p><strong>ביצועים:</strong> ל-Performance Insights הגיע end of life ב-30 ביוני 2026; המחליף הוא <strong>CloudWatch Database Insights</strong>. מצב Standard (ברירת מחדל, חינם) שומר 7 ימים של היסטוריית DB load; מצב Advanced (בערך $0.0125 ל-vCPU-hour, ו-$0.003125 ל-ACU-hour ב-Serverless) מוסיף 15 חודשים, execution plans ותצוגת fleet.</p>
<p><strong>החשבונות המפתיעים הקלאסיים:</strong></p>
<table>
<tr><th>שורה בחשבון</th><th>למה היא מתפוצצת</th><th>תיקון</th></tr>
<tr><td>I/O של Aurora (Standard)</td><td>Scans, אינדקסים חסרים, batch jobs גדולים: מיליוני בקשות I/O בשעה</td><td>לתקן את השאילתות; לעבור ל-I/O-Optimized כשה-I/O הוא 25% ומעלה מהוצאות Aurora</td></tr>
<tr><td>Replicas מיותרים ו-instances גדולים מדי</td><td>Replica לדוחות שאף אחד לא משתמש בו עולה כמו ה-writer, 24/7</td><td>למחוק, או reader מסוג Serverless ב-tier 2-15 שיכול לעצור</td></tr>
<tr><td>Snapshots</td><td>Snapshots ידניים ומועתקים מחויבים לנצח; storage של automated backups חינם רק עד גודל ה-DB</td><td>Lifecycle דרך AWS Backup; למחוק snapshots של DBs שכבר נמחקו</td></tr>
<tr><td>הרצפה של Serverless</td><td><code>MinCapacity=8</code> על cluster של dev = 8 ACU-hours בכל שעה</td><td>מינימום 0 (auto-pause) או 0.5 בסביבות שאינן prod</td></tr>
<tr><td>Extended Support</td><td>להריץ major version אחרי תאריך סוף התמיכה הרגילה מוסיף תשלום לכל vCPU-hour</td><td>לשדרג בזמן עם Blue/Green</td></tr>
<tr><td>תעבורה בין AZs ובין regions</td><td>אפליקציות ב-AZ אחר, שכפול של Global Database, העתקות snapshot בין regions</td><td>להשאיר לקוחות פטפטניים ב-AZ של ה-writer כשאפשר; לתקצב תעבורה ל-DR</td></tr>
</table>
<p><strong>להגדיר alerts על:</strong> <code>CPUUtilization</code> ו-<code>DBLoad</code> מול מספר ה-vCPUs, <code>FreeableMemory</code>, <code>DatabaseConnections</code> מול <code>max_connections</code>, <code>ReplicaLag</code> או <code>AuroraReplicaLag</code>, <code>FreeStorageSpace</code> (ב-RDS), וב-Serverless על <code>ACUUtilization</code> קרוב ל-100% (תקוע במקסימום).</p>`
        )
      },
      {
        h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
        body: t(
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>RDS for PostgreSQL / MySQL</td><td>Azure Database for PostgreSQL / MySQL Flexible Server</td><td>Cloud SQL</td><td>All three are "engine on a VM + managed disk"; Azure ships built-in PgBouncer, Cloud SQL has managed connection pooling</td></tr>
<tr><td>Multi-AZ instance / DB cluster</td><td>Zone-redundant HA (one sync standby)</td><td>Cloud SQL HA (regional disk)</td><td>Only AWS's Multi-AZ DB cluster gives two <em>readable</em> standbys</td></tr>
<tr><td>Aurora</td><td>Azure SQL Hyperscale (SQL Server); Azure HorizonDB for PostgreSQL is newer: check status</td><td>AlloyDB for PostgreSQL</td><td>Disaggregated storage; AlloyDB adds a columnar engine for analytics</td></tr>
<tr><td>Aurora Serverless</td><td>Azure SQL Database serverless (auto-pause)</td><td>No exact match (AlloyDB/Cloud SQL scale by resize)</td><td>Aurora scales in 0.5 ACU steps in place</td></tr>
<tr><td>Aurora Global Database</td><td>Geo-replication / failover groups (Azure SQL), cross-region read replicas</td><td>Cross-region replicas; Spanner for multi-region writes</td><td>Storage-level replication, ~1 s lag, managed switchover</td></tr>
<tr><td>RDS Proxy</td><td>Built-in PgBouncer</td><td>Managed connection pooling (Cloud SQL)</td><td>RDS Proxy is billed separately per vCPU/ACU</td></tr>
</table>
<p><strong>Migrating from Azure Flexible Server or Cloud SQL:</strong> for small databases <code>pg_dump</code>/<code>pg_restore</code> in a maintenance window; for near-zero downtime use AWS DMS with CDC, or native logical replication into RDS/Aurora, then switch the app's connection string. Watch extension parity (<code>pg_cron</code>, PostGIS versions), collations, and the fact that the Azure/GCP admin user maps to <code>rds_superuser</code>, not a real superuser.</p>`,
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>RDS for PostgreSQL / MySQL</td><td>Azure Database for PostgreSQL / MySQL Flexible Server</td><td>Cloud SQL</td><td>שלושתם "מנוע על VM ועוד דיסק מנוהל"; ב-Azure יש PgBouncer מובנה, ב-Cloud SQL יש managed connection pooling</td></tr>
<tr><td>Multi-AZ instance / DB cluster</td><td>Zone-redundant HA (standby סינכרוני אחד)</td><td>Cloud SQL HA (regional disk)</td><td>רק ה-Multi-AZ DB cluster של AWS נותן שני standbys <em>קריאים</em></td></tr>
<tr><td>Aurora</td><td>Azure SQL Hyperscale (SQL Server); Azure HorizonDB for PostgreSQL חדש יותר: תבדוק סטטוס</td><td>AlloyDB for PostgreSQL</td><td>Storage מופרד מה-compute; AlloyDB מוסיף columnar engine לאנליטיקה</td></tr>
<tr><td>Aurora Serverless</td><td>Azure SQL Database serverless (auto-pause)</td><td>אין מקבילה מדויקת (ב-AlloyDB וב-Cloud SQL מגדילים ב-resize)</td><td>Aurora גדל במקום בצעדים של 0.5 ACU</td></tr>
<tr><td>Aurora Global Database</td><td>Geo-replication או failover groups (Azure SQL), cross-region read replicas</td><td>Cross-region replicas; Spanner לכתיבות multi-region</td><td>שכפול ברמת ה-storage, lag של ~1 s, switchover מנוהל</td></tr>
<tr><td>RDS Proxy</td><td>PgBouncer מובנה</td><td>Managed connection pooling (Cloud SQL)</td><td>על RDS Proxy משלמים בנפרד לפי vCPU או ACU</td></tr>
</table>
<p><strong>מיגרציה מ-Azure Flexible Server או מ-Cloud SQL:</strong> ל-databases קטנים, <code>pg_dump</code> ו-<code>pg_restore</code> בחלון תחזוקה; ל-downtime כמעט אפסי, AWS DMS עם CDC או logical replication מובנה לתוך RDS או Aurora, ואז מחליפים את ה-connection string באפליקציה. שים לב להתאמת extensions (<code>pg_cron</code>, גרסאות PostGIS), ל-collations, ולכך שמשתמש ה-admin של Azure או GCP הופך ל-<code>rds_superuser</code>, לא ל-superuser אמיתי.</p>`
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
    analogy: t(
      "IoT Core is a post office for a city of tiny houses. Each house gets a personal key card (certificate) that opens only its own mailbox slots (policy). Letters go to addresses like 'building/7/floor/2/temp' (topics) and anyone subscribed to that address gets a copy. The post office also keeps a whiteboard per house with 'what the owner wants' and 'what the house reports' (shadow), so instructions wait even if the house is asleep. A sorting room (rules engine) reads every letter and forwards copies to the warehouse, the archive or the night shift.",
      "IoT Core הוא סניף דואר של עיר שלמה של בתים קטנים. כל בית מקבל כרטיס מפתח אישי (certificate) שפותח רק את תאי הדואר שלו (policy). מכתבים נשלחים לכתובות כמו 'building/7/floor/2/temp' (topics) וכל מי שרשום לכתובת מקבל עותק. הסניף גם מחזיק לוח לכל בית עם \"מה הבעלים רוצה\" ו\"מה הבית מדווח\" (shadow), כך שהוראות מחכות גם כשהבית ישן. חדר מיון (rules engine) קורא כל מכתב ומעביר עותקים למחסן, לארכיון או למשמרת הלילה."
    ),
    sections: [
      {
        h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
        body: t(
`<p><strong>iot-fleets-ota</strong> covered the provider-neutral ideas: per-device identity, MQTT, shadows/twins, offline-first devices and A/B OTA. This lesson is how AWS implements them. IoT Core bundles:</p>
<ul>
<li><strong>Message broker</strong>: MQTT 3.1.1 and MQTT 5 (also MQTT over WebSockets and HTTPS publish), mutual TLS, pub/sub on topics.</li>
<li><strong>Registry</strong>: things, thing types, thing groups, attributes; <strong>fleet indexing</strong> to query "all firmware 2.3 devices offline for 1 hour".</li>
<li><strong>Device Shadow</strong>: a JSON document per thing with <code>desired</code>, <code>reported</code> and a computed <code>delta</code>.</li>
<li><strong>Rules engine</strong>: SQL over messages, actions to 20+ AWS services.</li>
<li><strong>Jobs</strong>: remote operations and OTA with staged rollouts and abort rules. Plus <strong>Device Defender</strong> (security audit and anomaly detection) and <strong>Greengrass</strong> (runtime for edge gateways).</li>
</ul>
<p><strong>Use it when</strong> you have thousands to millions of constrained devices that keep a long-lived connection, need per-device auth and want cloud-to-device commands. <strong>Pick something else when:</strong> a few servers or gateways push batches over HTTPS → API Gateway + Kinesis or SQS; you need a video stream from cameras → Kinesis Video Streams; it's service-to-service event streaming → Kinesis, MSK or EventBridge; you need a full MQTT 5 feature set on-prem or multi-cloud → a self-run broker (EMQX, HiveMQ, Mosquitto).</p>`,
`<p>השיעור <strong>iot-fleets-ota</strong> כיסה את הרעיונות שלא תלויים בספק: זהות לכל מכשיר, MQTT, shadows/twins, מכשירים שעובדים offline ו-OTA בשיטת A/B. השיעור הזה מראה איך AWS מממשת אותם. IoT Core כולל:</p>
<ul>
<li><strong>Message broker</strong>: MQTT 3.1.1 ו-MQTT 5 (וגם MQTT על WebSockets ו-publish ב-HTTPS), mutual TLS, pub/sub על topics.</li>
<li><strong>Registry</strong>: things, thing types, thing groups ו-attributes; <strong>fleet indexing</strong> כדי לשאול "כל המכשירים עם firmware 2.3 שלא מחוברים כבר שעה".</li>
<li><strong>Device Shadow</strong>: מסמך JSON לכל thing עם <code>desired</code>, <code>reported</code> ו-<code>delta</code> מחושב.</li>
<li><strong>Rules engine</strong>: SQL על הודעות, עם actions ליותר מ-20 שירותי AWS.</li>
<li><strong>Jobs</strong>: פעולות מרחוק ו-OTA עם rollout מדורג וחוקי abort. ובנוסף <strong>Device Defender</strong> (audit אבטחה וזיהוי אנומליות) ו-<strong>Greengrass</strong> (runtime ל-gateways בקצה).</li>
</ul>
<p><strong>משתמשים בזה כש</strong>יש אלפים עד מיליונים של מכשירים מוגבלים שמחזיקים חיבור ארוך, צריכים אימות לכל מכשיר ורוצים פקודות מהענן למכשיר. <strong>תבחר משהו אחר כש:</strong> כמה שרתים או gateways דוחפים batches ב-HTTPS ← API Gateway ועוד Kinesis או SQS; צריך וידאו ממצלמות ← Kinesis Video Streams; מדובר ב-event streaming בין שירותים ← Kinesis, MSK או EventBridge; צריך את כל הפיצ'רים של MQTT 5 ב-on-prem או ב-multi-cloud ← broker שאתה מריץ בעצמך (EMQX, HiveMQ, Mosquitto).</p>`
        )
      },
      {
        h: t("The core model: identity, topics, sessions, shadows, rules, limits", "המודל: זהות, topics, sessions, shadows, rules ומגבלות"),
        body: t(
`<p><strong>Identity.</strong> A <em>thing</em> is a registry entry; a <em>certificate</em> is its credential; an <em>IoT policy</em> (not an IAM policy) attached to the certificate says what it may do. Ways to get a certificate onto a device:</p>
<ul>
<li><strong>Per-device certificate at manufacturing</strong>, signed by AWS or by your own CA registered in IoT Core.</li>
<li><strong>Just-in-time provisioning/registration (JITP/JITR)</strong>: devices carry certs from your registered CA; on first connect IoT Core auto-creates the thing, activates the cert and attaches a policy from a template.</li>
<li><strong>Fleet provisioning by claim</strong>: devices ship with a shared low-privilege claim cert that can only call the provisioning MQTT API, get a unique cert, and never use the claim again. Add a pre-provisioning Lambda hook to check serials against an allowlist.</li>
</ul>
<p><strong>Topics and QoS.</strong> Topics are free-form (<code>dt/thermo/eu/thermo-00042/temp</code>), with <code>+</code> and <code>#</code> wildcards in subscriptions. Topics starting with <code>$aws/</code> are reserved (shadows, jobs, Basic Ingest). <strong>Only QoS 0 and 1</strong>: a QoS 2 request gets no PUBACK/SUBACK. QoS 1 means at least once, so handlers must be idempotent. Two connections with the same client ID can't coexist: the new one kicks the old one off.</p>
<p><strong>Persistent sessions</strong> (MQTT 3 <code>cleanSession=0</code>, MQTT 5 <code>Clean Start=0</code> + session expiry &gt; 0): subscriptions and QoS 1 messages are kept while the device is offline (default session expiry 1 hour), and on reconnect stored messages are delivered at up to 10 per second. <strong>Retained messages</strong> (last message per topic) are supported. MQTT 5 brings shared subscriptions (<code>$share/group/topic</code>), message expiry and user properties.</p>
<p><strong>Device Shadow.</strong> The classic (unnamed) shadow plus any number of <strong>named shadows</strong> per thing (e.g. <code>config</code>, <code>firmware</code>). The app writes <code>desired</code>, the device writes <code>reported</code>, IoT Core publishes <code>delta</code> to the device on <code>$aws/things/thermo-00042/shadow/name/config/update/delta</code>. Every update bumps <code>version</code>, so stale writes can be rejected.</p>
<p><strong>Rules engine.</strong> <code>SELECT temp, topic(4) AS device, timestamp() AS ts FROM 'dt/thermo/+/+/temp' WHERE temp &gt; 80</code> → actions: Lambda, Kinesis Data Streams, Firehose, S3, DynamoDB, SQS, SNS, EventBridge-style republish, CloudWatch, Timestream for InfluxDB, and more. Always set an <strong>error action</strong> (e.g. to S3 or SQS) or failed deliveries vanish. (Timestream for LiveAnalytics stopped accepting new customers in June 2025.)</p>
<p>Limits that shape designs, as of 2026 (check the quotas page; several are adjustable):</p>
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
</table>`,
`<p><strong>זהות.</strong> <em>Thing</em> הוא רשומה ב-registry; <em>certificate</em> הוא ה-credential שלו; <em>IoT policy</em> (לא IAM policy) שמחובר ל-certificate קובע מה מותר לו. הדרכים להכניס certificate למכשיר:</p>
<ul>
<li><strong>Certificate לכל מכשיר בייצור</strong>, חתום על ידי AWS או על ידי CA שלך שרשום ב-IoT Core.</li>
<li><strong>Just-in-time provisioning/registration (JITP/JITR)</strong>: המכשירים מגיעים עם certs מה-CA הרשום שלך; בחיבור הראשון IoT Core יוצר את ה-thing אוטומטית, מפעיל את ה-cert ומחבר policy מתוך template.</li>
<li><strong>Fleet provisioning by claim</strong>: המכשירים יוצאים עם claim cert משותף עם הרשאות מינימליות, שיכול רק לקרוא ל-API של provisioning ב-MQTT, לקבל cert ייחודי, ולא להשתמש ב-claim שוב לעולם. מוסיפים Lambda של pre-provisioning hook שבודק את המספר הסידורי מול allowlist.</li>
</ul>
<p><strong>Topics ו-QoS.</strong> ה-topics חופשיים (<code>dt/thermo/eu/thermo-00042/temp</code>), עם wildcards של <code>+</code> ו-<code>#</code> ב-subscriptions. Topics שמתחילים ב-<code>$aws/</code> שמורים (shadows, jobs, Basic Ingest). <strong>רק QoS 0 ו-1</strong>: בקשת QoS 2 לא מקבלת PUBACK או SUBACK. QoS 1 אומר at least once, אז ה-handlers חייבים להיות idempotent. שני חיבורים עם אותו client ID לא יכולים להתקיים יחד: החדש מעיף את הישן.</p>
<p><strong>Persistent sessions</strong> (ב-MQTT 3 <code>cleanSession=0</code>, ב-MQTT 5 <code>Clean Start=0</code> ועוד session expiry גדול מ-0): ה-subscriptions והודעות QoS 1 נשמרים כשהמכשיר offline (session expiry של שעה כברירת מחדל), ובחיבור מחדש ההודעות השמורות נמסרות בקצב של עד 10 בשנייה. <strong>Retained messages</strong> (ההודעה האחרונה לכל topic) נתמכות. MQTT 5 מביא shared subscriptions (<code>$share/group/topic</code>), message expiry ו-user properties.</p>
<p><strong>Device Shadow.</strong> ה-shadow הקלאסי (בלי שם) ועוד <strong>named shadows</strong> לכל thing (למשל <code>config</code>, <code>firmware</code>). האפליקציה כותבת <code>desired</code>, המכשיר כותב <code>reported</code>, ו-IoT Core מפרסם <code>delta</code> למכשיר על <code>$aws/things/thermo-00042/shadow/name/config/update/delta</code>. כל עדכון מעלה את ה-<code>version</code>, כך שאפשר לדחות כתיבות ישנות.</p>
<p><strong>Rules engine.</strong> <code>SELECT temp, topic(4) AS device, timestamp() AS ts FROM 'dt/thermo/+/+/temp' WHERE temp &gt; 80</code> ← actions: Lambda, Kinesis Data Streams, Firehose, S3, DynamoDB, SQS, SNS, republish, CloudWatch, Timestream for InfluxDB ועוד. תמיד תגדיר <strong>error action</strong> (למשל ל-S3 או ל-SQS), אחרת משלוחים שנכשלו נעלמים. (Timestream for LiveAnalytics הפסיק לקבל לקוחות חדשים ביוני 2025.)</p>
<p>המגבלות שמעצבות את התכנון, נכון ל-2026 (תבדוק בדף ה-quotas; חלקן ניתנות להגדלה):</p>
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
</table>`
        )
      },
      {
        h: t("Hands-on: register a device, publish, route, update", "Hands-on: לרשום מכשיר, לפרסם, לנתב, לעדכן"),
        body: t(
`<p>One device by hand (fine for a lab; fleets use JITP or fleet provisioning):</p>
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
<p>The policy that scopes each device to <em>its own</em> client ID and topics, using policy variables (one policy for the whole fleet):</p>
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
<p>A rule with an error action, in Terraform:</p>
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
<p>Backend side: set a desired value in a named shadow (Python, boto3); the device gets the delta:</p>
<pre>import boto3, json
data = boto3.client("iot-data", endpoint_url="https://a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com")
data.update_thing_shadow(thingName="thermo-00042", shadowName="config",
    payload=json.dumps({"state": {"desired": {"setpoint": 21.5, "report_every_s": 60}}}))
print(json.load(data.get_thing_shadow(thingName="thermo-00042", shadowName="config")["payload"])["version"])</pre>
<p>OTA through Jobs with a staged rollout and an abort rule:</p>
<pre>aws iot create-job --job-id fw-2-4-0-wave1 \\
  --targets arn:aws:iot:eu-west-1:111122223333:thinggroup/thermo-eu \\
  --document-source https://fw-bucket.s3.amazonaws.com/jobs/fw-2.4.0.json \\
  --job-executions-rollout-config '{"exponentialRate":{"baseRatePerMinute":10,"incrementFactor":2,"rateIncreaseCriteria":{"numberOfSucceededThings":50}},"maximumPerMinute":500}' \\
  --abort-config '{"criteriaList":[{"failureType":"FAILED","action":"CANCEL","thresholdPercentage":5,"minNumberOfExecutedThings":100}]}' \\
  --timeout-config '{"inProgressTimeoutInMinutes":60}'</pre>`,
`<p>מכשיר אחד ביד (מתאים למעבדה; בצי מכשירים משתמשים ב-JITP או ב-fleet provisioning):</p>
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
<p>ה-policy שמגביל כל מכשיר ל-client ID ול-topics <em>שלו</em>, בעזרת policy variables (policy אחד לכל הצי):</p>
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
<p>Rule עם error action, ב-Terraform:</p>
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
<p>בצד ה-backend: כותבים ערך desired ב-named shadow (Python, boto3), והמכשיר מקבל את ה-delta:</p>
<pre>import boto3, json
data = boto3.client("iot-data", endpoint_url="https://a1b2c3d4e5f6g7-ats.iot.eu-west-1.amazonaws.com")
data.update_thing_shadow(thingName="thermo-00042", shadowName="config",
    payload=json.dumps({"state": {"desired": {"setpoint": 21.5, "report_every_s": 60}}}))
print(json.load(data.get_thing_shadow(thingName="thermo-00042", shadowName="config")["payload"])["version"])</pre>
<p>OTA דרך Jobs עם rollout מדורג וחוק abort:</p>
<pre>aws iot create-job --job-id fw-2-4-0-wave1 \\
  --targets arn:aws:iot:eu-west-1:111122223333:thinggroup/thermo-eu \\
  --document-source https://fw-bucket.s3.amazonaws.com/jobs/fw-2.4.0.json \\
  --job-executions-rollout-config '{"exponentialRate":{"baseRatePerMinute":10,"incrementFactor":2,"rateIncreaseCriteria":{"numberOfSucceededThings":50}},"maximumPerMinute":500}' \\
  --abort-config '{"criteriaList":[{"failureType":"FAILED","action":"CANCEL","thresholdPercentage":5,"minNumberOfExecutedThings":100}]}' \\
  --timeout-config '{"inProgressTimeoutInMinutes":60}'</pre>`
        )
      },
      {
        h: t("Security and networking", "אבטחה ורשת"),
        body: t(
`<ul>
<li><strong>Transport:</strong> mutual TLS on 8883; on networks that only allow 443, MQTT over TLS on 443 using the ALPN value <code>x-amzn-mqtt-ca</code>, or MQTT over WebSockets with SigV4. Use the <code>-ats</code> endpoint and Amazon Root CA certificates.</li>
<li><strong>One certificate per device, key never leaves it:</strong> generate the key in a secure element or TPM and send only a CSR (<code>create-certificate-from-csr</code>). A shared certificate means one teardown compromises the fleet and you can't revoke one device.</li>
<li><strong>Least-privilege policies</strong> with <code>\${iot:Connection.Thing.ThingName}</code>, plus "thing must be attached" (<code>iot:Connection.Thing.IsAttached</code>) so a cert can only connect as its own thing. Without the client ID restriction, any device can connect with another's client ID and knock it offline.</li>
<li><strong>Other auth paths:</strong> custom authorizers (a Lambda validating a token or username/password) for devices that can't do X.509; IAM/SigV4 and Cognito for apps and browsers. Backends call the data plane with IAM roles, never device certs.</li>
<li><strong>Revocation and rotation:</strong> <code>aws iot update-certificate --certificate-id ... --new-status REVOKED</code>; plan rotation before CA or device cert expiry, through a job or re-provisioning.</li>
<li><strong>Private access:</strong> interface VPC endpoints exist for the IoT Core data plane, so gateways in a VPC or on-prem over Direct Connect/VPN don't traverse the internet.</li>
<li><strong>Device Defender:</strong> <em>Audit</em> checks configuration (overly permissive policies, certificates shared by several devices, expiring CAs, logging off); <em>Detect</em> watches behaviour per device (message rates, auth failures, new destination IPs, with ML Detect) and alarms or moves devices into a quarantine thing group.</li>
<li><strong>Common misconfigurations:</strong> <code>iot:*</code> on <code>*</code> copied from a tutorial, a claim certificate allowed to do more than provisioning, logging disabled (turn on IoT Core logs at ERROR or WARN to CloudWatch), and no error action on rules.</li>
</ul>`,
`<ul>
<li><strong>Transport:</strong> mutual TLS על 8883; ברשתות שמאפשרות רק 443, MQTT על TLS ב-443 עם ערך ה-ALPN <code>x-amzn-mqtt-ca</code>, או MQTT על WebSockets עם SigV4. משתמשים ב-endpoint של <code>-ats</code> וב-certificates של Amazon Root CA.</li>
<li><strong>Certificate אחד לכל מכשיר, והמפתח לא יוצא ממנו:</strong> מייצרים את המפתח ב-secure element או ב-TPM ושולחים רק CSR (<code>create-certificate-from-csr</code>). Certificate משותף אומר שפירוק מכשיר אחד חושף את כל הצי ושאי אפשר לבטל מכשיר בודד.</li>
<li><strong>Policies עם מינימום הרשאות</strong> עם <code>\${iot:Connection.Thing.ThingName}</code>, ועוד התנאי שה-thing מחובר (<code>iot:Connection.Thing.IsAttached</code>), כך ש-cert יכול להתחבר רק בתור ה-thing שלו. בלי ההגבלה על ה-client ID, כל מכשיר יכול להתחבר עם ה-client ID של מכשיר אחר ולהעיף אותו.</li>
<li><strong>דרכי אימות נוספות:</strong> custom authorizers (Lambda שבודקת token או username/password) למכשירים שלא יכולים לעבוד עם X.509; IAM/SigV4 ו-Cognito לאפליקציות ולדפדפנים. ה-backends קוראים ל-data plane עם IAM roles, אף פעם לא עם certs של מכשירים.</li>
<li><strong>ביטול והחלפה:</strong> <code>aws iot update-certificate --certificate-id ... --new-status REVOKED</code>; מתכננים החלפה לפני שה-CA או ה-cert של המכשיר פגים, דרך job או provisioning מחדש.</li>
<li><strong>גישה פרטית:</strong> יש interface VPC endpoints ל-data plane של IoT Core, כך ש-gateways בתוך VPC או ב-on-prem דרך Direct Connect או VPN לא עוברים באינטרנט.</li>
<li><strong>Device Defender:</strong> <em>Audit</em> בודק קונפיגורציה (policies פתוחים מדי, certificates שמשותפים לכמה מכשירים, CAs שעומדים לפוג, logging כבוי); <em>Detect</em> עוקב אחרי התנהגות של כל מכשיר (קצב הודעות, כשלי אימות, כתובות IP חדשות, כולל ML Detect) ומתריע או מעביר מכשירים ל-thing group של הסגר.</li>
<li><strong>טעויות קונפיגורציה נפוצות:</strong> <code>iot:*</code> על <code>*</code> שהועתק מ-tutorial, claim certificate שמותר לו יותר מ-provisioning, logging כבוי (תדליק logs של IoT Core ברמת ERROR או WARN ל-CloudWatch), ו-rules בלי error action.</li>
</ul>`
        )
      },
      {
        h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
        body: t(
`<p><strong>Scaling and reliability.</strong> IoT Core is a regional, multi-AZ service; your job is the edges. A regional blip or a bad firmware makes the whole fleet reconnect at once: with 3,000 connects per second per account, 1 million devices need at least ~6 minutes, so devices must use jittered exponential backoff. Respect the 100 publishes per second per connection (gateways multiplexing many sensors hit it first) and the 1 connect per second per client ID. For multi-region DR there is no built-in failover: register devices in two regions (or use configurable endpoints with a custom domain) and switch by DNS. <strong>Greengrass V2</strong> on gateways runs Lambda or containers locally, buffers with stream manager while offline, and syncs shadows when the link returns.</p>
<p><strong>Pricing (us-east-1, as of 2026, check your region):</strong></p>
<table>
<tr><th>Dimension</th><th>Price and metering</th></tr>
<tr><td>Connectivity</td><td>$0.08 per million connection-minutes, metered per minute</td></tr>
<tr><td>Messaging</td><td>About $1 per million at the first tier, cheaper at volume; <strong>metered in 5 KB increments</strong> (a 6 KB message = 2 messages)</td></tr>
<tr><td>Shadow and registry operations</td><td>Per million operations, metered in 1 KB increments</td></tr>
<tr><td>Rules engine</td><td>Per million rules triggered plus per million actions (5 KB increments)</td></tr>
</table>
<p>Napkin math: 1 million devices always connected = 1M × 43,800 min/month ≈ 43.8 billion minutes ≈ <strong>$3,500/month</strong> for connectivity. If each sends one 300-byte message a minute, that's ~43.8 billion messages ≈ <strong>~$35-44k/month</strong> before rules. Cost levers: batch readings into one message up to just under 5 KB, send on change instead of on a timer, and use <strong>Basic Ingest</strong> (publish to <code>$aws/rules/&lt;rule_name&gt;/...</code>): it skips the broker and its messaging charge when the data only goes to a rule, not to other subscribers.</p>
<p><strong>Alert on</strong> (namespace <code>AWS/IoT</code>): <code>Connect.Throttle</code> and <code>Connect.AuthError</code>, <code>PublishIn.Throttle</code>, rule <code>Failure</code> and <code>ErrorActionFailure</code>, <code>RuleMessageThrottled</code>, plus a fleet-indexing query for "connected devices" compared with yesterday.</p>`,
`<p><strong>Scaling ואמינות.</strong> IoT Core הוא שירות אזורי ב-multi-AZ; התפקיד שלך הוא הקצוות. תקלה קצרה ב-region או firmware רע גורמים לכל הצי להתחבר מחדש בבת אחת: עם 3,000 connects בשנייה ל-account, מיליון מכשירים צריכים לפחות ~6 דקות, אז המכשירים חייבים exponential backoff עם jitter. שים לב למגבלה של 100 publishes בשנייה לחיבור (gateways שמרכזים הרבה חיישנים נתקעים בה ראשונים) ול-connect אחד בשנייה לכל client ID. ל-DR בין regions אין failover מובנה: רושמים את המכשירים בשני regions (או משתמשים ב-configurable endpoints עם custom domain) ומחליפים דרך DNS. <strong>Greengrass V2</strong> על gateways מריץ Lambda או containers מקומית, שומר נתונים ב-buffer עם stream manager כשאין חיבור, ומסנכרן shadows כשהקישור חוזר.</p>
<p><strong>תמחור (us-east-1, נכון ל-2026, תבדוק את ה-region שלך):</strong></p>
<table>
<tr><th>רכיב</th><th>מחיר ומדידה</th></tr>
<tr><td>Connectivity</td><td>$0.08 למיליון דקות חיבור, נמדד לפי דקה</td></tr>
<tr><td>Messaging</td><td>בערך $1 למיליון ב-tier הראשון, זול יותר בנפח; <strong>נמדד בחתיכות של 5 KB</strong> (הודעה של 6 KB = 2 הודעות)</td></tr>
<tr><td>פעולות shadow ו-registry</td><td>לכל מיליון פעולות, נמדד בחתיכות של 1 KB</td></tr>
<tr><td>Rules engine</td><td>לכל מיליון rules שהופעלו ועוד לכל מיליון actions (בחתיכות של 5 KB)</td></tr>
</table>
<p>חישוב גס: מיליון מכשירים שמחוברים כל הזמן = 1M × 43,800 דקות בחודש ≈ 43.8 מיליארד דקות ≈ <strong>$3,500 בחודש</strong> על connectivity. אם כל אחד שולח הודעה של 300 bytes בדקה, זה ~43.8 מיליארד הודעות ≈ <strong>~$35-44k בחודש</strong> עוד לפני rules. מנופי עלות: לאחד קריאות להודעה אחת עד קצת מתחת ל-5 KB, לשלוח כשמשהו משתנה ולא לפי טיימר, ולהשתמש ב-<strong>Basic Ingest</strong> (publish ל-<code>$aws/rules/&lt;rule_name&gt;/...</code>): הוא עוקף את ה-broker ואת חיוב ה-messaging כשהמידע הולך רק ל-rule ולא ל-subscribers אחרים.</p>
<p><strong>להגדיר alerts על</strong> (ב-namespace <code>AWS/IoT</code>): <code>Connect.Throttle</code> ו-<code>Connect.AuthError</code>, <code>PublishIn.Throttle</code>, ה-<code>Failure</code> וה-<code>ErrorActionFailure</code> של ה-rules, <code>RuleMessageThrottled</code>, ועוד שאילתת fleet indexing של "מכשירים מחוברים" בהשוואה לאתמול.</p>`
        )
      },
      {
        h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
        body: t(
`<table>
<tr><th>AWS IoT Core</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Message broker + registry</td><td>Azure IoT Hub (+ Event Grid MQTT broker for pure pub/sub)</td><td>None since Cloud IoT Core was retired (16 Aug 2023): partner platforms or a self-run broker (EMQX, HiveMQ) on GKE + Pub/Sub</td><td>IoT Hub is device-to-cloud / cloud-to-device, not free device-to-device pub/sub</td></tr>
<tr><td>Device Shadow (classic + named)</td><td>Device twin (desired / reported, tags)</td><td>-</td><td>Twins have one document per device plus module twins</td></tr>
<tr><td>Fleet provisioning / JITP</td><td>Device Provisioning Service (DPS)</td><td>-</td><td>DPS also assigns devices across several hubs</td></tr>
<tr><td>Rules engine</td><td>Message routing + Event Grid, Stream Analytics</td><td>-</td><td>IoT Core rules use SQL with many direct actions</td></tr>
<tr><td>Jobs</td><td>IoT Hub jobs, Device Update for IoT Hub</td><td>-</td><td>Both support staged OTA</td></tr>
<tr><td>Pricing per minute + 5 KB message</td><td>Units per tier (S1/S2/S3) with daily message quotas, 4 KB metering</td><td>-</td><td>Azure is capacity-based, AWS is pay-per-use</td></tr>
</table>
<p><strong>Migrating from Azure IoT Hub:</strong> devices need new certificates or a re-provisioning flow (DPS → fleet provisioning), new endpoints, and new topic layouts (IoT Hub's <code>devices/{id}/messages/events/</code> becomes your own <code>dt/...</code> scheme). Device twins map to shadows (split large twins into named shadows under 8 KB), routes map to rules. Ship the new endpoint and credentials in a firmware update <em>before</em> the cutover, and keep both clouds accepting connections during the migration window. See azure-iot-hub and azure-iot-hub-vs-event-hubs-vs-event-grid for the Azure side.</p>`,
`<table>
<tr><th>AWS IoT Core</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Message broker ועוד registry</td><td>Azure IoT Hub (ועוד MQTT broker של Event Grid ל-pub/sub נקי)</td><td>אין מאז ש-Cloud IoT Core נסגר (16 באוגוסט 2023): פלטפורמות של שותפים או broker שאתה מריץ (EMQX, HiveMQ) על GKE ועוד Pub/Sub</td><td>IoT Hub הוא device-to-cloud ו-cloud-to-device, לא pub/sub חופשי בין מכשירים</td></tr>
<tr><td>Device Shadow (קלאסי ו-named)</td><td>Device twin (desired / reported, tags)</td><td>-</td><td>ב-twins יש מסמך אחד לכל מכשיר, ועוד module twins</td></tr>
<tr><td>Fleet provisioning / JITP</td><td>Device Provisioning Service (DPS)</td><td>-</td><td>DPS גם מחלק מכשירים בין כמה hubs</td></tr>
<tr><td>Rules engine</td><td>Message routing ועוד Event Grid, Stream Analytics</td><td>-</td><td>ה-rules של IoT Core משתמשים ב-SQL עם הרבה actions ישירים</td></tr>
<tr><td>Jobs</td><td>IoT Hub jobs, Device Update for IoT Hub</td><td>-</td><td>שניהם תומכים ב-OTA מדורג</td></tr>
<tr><td>תמחור לפי דקה ולפי הודעה של 5 KB</td><td>יחידות לפי tier (S1/S2/S3) עם מכסת הודעות יומית, מדידה של 4 KB</td><td>-</td><td>Azure מבוסס קיבולת, AWS מבוסס שימוש</td></tr>
</table>
<p><strong>מיגרציה מ-Azure IoT Hub:</strong> המכשירים צריכים certificates חדשים או תהליך provisioning מחדש (DPS ← fleet provisioning), endpoints חדשים ומבנה topics חדש (ה-<code>devices/{id}/messages/events/</code> של IoT Hub הופך לסכמה <code>dt/...</code> משלך). Device twins הופכים ל-shadows (מפצלים twins גדולים ל-named shadows מתחת ל-8 KB), ו-routes הופכים ל-rules. את ה-endpoint וה-credentials החדשים שולחים בעדכון firmware <em>לפני</em> המעבר, ומשאירים את שני העננים מקבלים חיבורים לאורך חלון המיגרציה. לצד של Azure ראה azure-iot-hub ו-azure-iot-hub-vs-event-hubs-vs-event-grid.</p>`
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
    analogy: t(
      "CloudWatch is a hospital's monitoring floor. Every bed already has a heart-rate monitor (free AWS metrics); you can clip on extra sensors (custom metrics), but each sensor is a monthly rental, and clipping one per visitor instead of per patient bankrupts the ward. The nurses' notes go into binders (log groups) that nobody throws away unless told to. The alarm panel beeps only when a reading stays bad for several checks, and the head nurse's pager (composite alarm) rings only when several panels agree something is really wrong.",
      "CloudWatch הוא קומת הניטור של בית חולים. ליד כל מיטה כבר יש מוניטור דופק (ה-metrics החינמיים של AWS); אפשר לחבר חיישנים נוספים (custom metrics), אבל כל חיישן הוא השכרה חודשית, ולחבר חיישן לכל מבקר במקום לכל מטופל מפשיט את המחלקה. רשימות האחיות נכנסות לקלסרים (log groups) שאף אחד לא זורק אם לא אמרו לו. לוח ההתראות מצפצף רק כשקריאה נשארת רעה לאורך כמה בדיקות, וה-pager של האחות הראשית (composite alarm) מצלצל רק כשכמה לוחות מסכימים שמשהו באמת לא בסדר."
    ),
    sections: [
      {
        h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
        body: t(
`<p>The observability track (obs-metrics, obs-logs, obs-alerting, obs-traces, obs-otel-collector) teaches the concepts. This lesson is how CloudWatch implements them and where it bites. CloudWatch is a family:</p>
<ul>
<li><strong>Metrics</strong>: time series from 100+ AWS services (free basic metrics) plus your custom metrics.</li>
<li><strong>Logs</strong>: log groups and streams, Logs Insights queries, metric filters, subscription filters, Live Tail, anomaly detection.</li>
<li><strong>Alarms</strong>: static thresholds, anomaly detection, metric math, composite alarms; actions to SNS, Auto Scaling, EC2, Systems Manager, Lambda.</li>
<li><strong>Dashboards</strong>, <strong>Synthetics</strong> canaries, <strong>RUM</strong>, <strong>Container Insights</strong>, <strong>Application Signals</strong> (APM with SLOs), <strong>Database Insights</strong>, and <strong>X-Ray</strong> traces (now fed by OpenTelemetry).</li>
</ul>
<p><strong>Use it</strong> as the default for AWS service metrics and alarms (they're there anyway), for Lambda/ECS logs, and for teams that want one AWS-native pane. <strong>Pick something else when:</strong> your platform is Prometheus-first on Kubernetes → Amazon Managed Service for Prometheus + Managed Grafana; you ingest many TB of logs a day for search → OpenSearch, or S3 + Athena with only a short CloudWatch retention; the company already standardised on Datadog, Grafana Cloud or similar (see obs-datadog-victoriametrics), in which case CloudWatch still feeds them AWS metrics and you watch the API bill.</p>`,
`<p>ה-track של observability (obs-metrics, obs-logs, obs-alerting, obs-traces, obs-otel-collector) מלמד את המושגים. השיעור הזה מראה איך CloudWatch מממש אותם ואיפה הוא נושך. CloudWatch הוא משפחה:</p>
<ul>
<li><strong>Metrics</strong>: time series מיותר מ-100 שירותי AWS (basic metrics בחינם) ועוד ה-custom metrics שלך.</li>
<li><strong>Logs</strong>: log groups ו-streams, שאילתות Logs Insights, metric filters, subscription filters, Live Tail וזיהוי אנומליות.</li>
<li><strong>Alarms</strong>: ספים קבועים, anomaly detection, metric math, composite alarms; actions ל-SNS, Auto Scaling, EC2, Systems Manager ו-Lambda.</li>
<li><strong>Dashboards</strong>, canaries של <strong>Synthetics</strong>, <strong>RUM</strong>, <strong>Container Insights</strong>, <strong>Application Signals</strong> (APM עם SLOs), <strong>Database Insights</strong>, ו-traces של <strong>X-Ray</strong> (היום מוזנים מ-OpenTelemetry).</li>
</ul>
<p><strong>משתמשים בזה</strong> כברירת מחדל ל-metrics ול-alarms של שירותי AWS (הם שם בכל מקרה), ל-logs של Lambda ו-ECS, ולצוותים שרוצים מסך אחד native של AWS. <strong>תבחר משהו אחר כש:</strong> הפלטפורמה שלך Prometheus-first על Kubernetes ← Amazon Managed Service for Prometheus ועוד Managed Grafana; אתה מכניס הרבה TB של logs ביום לחיפוש ← OpenSearch, או S3 ועוד Athena עם retention קצר בלבד ב-CloudWatch; החברה כבר סטנדרטיזה על Datadog, Grafana Cloud או דומה (ראה obs-datadog-victoriametrics), ואז CloudWatch עדיין מזין אותם ב-metrics של AWS ואתה שומר עין על חשבון ה-API.</p>`
        )
      },
      {
        h: t("The core model: metrics, logs, alarms and their limits", "המודל: metrics, logs, alarms והמגבלות שלהם"),
        body: t(
`<p><strong>Metrics.</strong> A metric = namespace (<code>AWS/EC2</code>, <code>Shop/Checkout</code>) + name + up to 30 dimensions. <strong>Every unique combination of dimension values is a separate metric</strong>, billed separately, and you can only query the exact combinations you published (no automatic roll-up for custom metrics). Standard resolution is 1 minute; high resolution is 1 second (alarms at 10 s or 30 s cost more). Metrics can't be deleted; they expire 15 months after the last datapoint. Datapoints can be up to 2 weeks in the past. Rollup schedule:</p>
<table>
<tr><th>Period</th><th>Kept for</th></tr>
<tr><td>&lt; 60 s (high resolution)</td><td>3 hours</td></tr>
<tr><td>60 s</td><td>15 days</td></tr>
<tr><td>300 s</td><td>63 days</td></tr>
<tr><td>3600 s</td><td>455 days (15 months)</td></tr>
</table>
<p>Two ways to publish custom metrics: <code>PutMetricData</code> (an API call, also billed), or the <strong>Embedded Metric Format</strong> (EMF): a structured JSON log line that CloudWatch Logs turns into metrics asynchronously. EMF is the default in Lambda (just print it) and keeps the raw event for Logs Insights. CloudWatch also ingests <strong>OpenTelemetry metrics</strong> natively now (labels instead of dimensions, PromQL queries and alarms).</p>
<p><strong>Logs.</strong> Log group (unit of retention, KMS key, permissions, class) → log streams (one per instance/container/Lambda environment) → events. <strong>Default retention is "never expire"</strong>. Two main classes, chosen at creation and never changeable: <strong>Standard</strong> and <strong>Essentials</strong> (renamed from Infrequent Access): about half the ingestion price, same storage price, but no metric filters, subscription filters, Live Tail, anomaly detection, EMF extraction or <code>GetLogEvents</code>/<code>FilterLogEvents</code>; you read it with Logs Insights.</p>
<p><strong>Alarms.</strong> An alarm evaluates a metric (or metric math, or a Metrics Insights query) every <em>period</em>. <strong>Datapoints to alarm M out of N</strong> (e.g. 3 of 5 one-minute periods) filters blips. <strong>Missing data</strong> treatment: <code>missing</code> (default, alarm keeps state / goes INSUFFICIENT_DATA), <code>notBreaching</code> (for error counts that only exist when errors happen), <code>breaching</code> (for heartbeats: no data means dead), <code>ignore</code>. <strong>Anomaly detection</strong> alarms on a learned band (billed as 3 metrics). <strong>Composite alarms</strong> combine others with <code>AND</code>/<code>OR</code>/<code>NOT</code> so only one page fires.</p>
<p>Limits that matter, as of 2026:</p>
<table>
<tr><th>Limit</th><th>Value</th></tr>
<tr><td>Dimensions per metric</td><td>30</td></tr>
<tr><td>Log event size</td><td>1 MB (1,024 KB)</td></tr>
<tr><td><code>PutLogEvents</code> batch</td><td>1 MB; 5,000 requests per second per account per region (adjustable)</td></tr>
<tr><td>Subscription filters per log group</td><td>5</td></tr>
<tr><td>Metric filters per log group</td><td>100</td></tr>
<tr><td>Log groups per account per region</td><td>1,000,000</td></tr>
<tr><td>Live Tail concurrent sessions</td><td>15</td></tr>
</table>`,
`<p><strong>Metrics.</strong> Metric = namespace (<code>AWS/EC2</code>, <code>Shop/Checkout</code>) ועוד שם ועוד עד 30 dimensions. <strong>כל צירוף ייחודי של ערכי dimensions הוא metric נפרד</strong>, עם חיוב נפרד, ואפשר לשאול רק על הצירופים המדויקים שפרסמת (אין roll-up אוטומטי ל-custom metrics). רזולוציה רגילה היא דקה; high resolution היא שנייה (alarms של 10 s או 30 s עולים יותר). אי אפשר למחוק metrics; הם פגים 15 חודשים אחרי ה-datapoint האחרון. Datapoints יכולים להיות עד שבועיים אחורה. לוח ה-rollup:</p>
<table>
<tr><th>Period</th><th>נשמר למשך</th></tr>
<tr><td>&lt; 60 s (high resolution)</td><td>3 שעות</td></tr>
<tr><td>60 s</td><td>15 ימים</td></tr>
<tr><td>300 s</td><td>63 ימים</td></tr>
<tr><td>3600 s</td><td>455 ימים (15 חודשים)</td></tr>
</table>
<p>יש שתי דרכים לפרסם custom metrics: <code>PutMetricData</code> (קריאת API, שגם עליה משלמים), או <strong>Embedded Metric Format</strong> (EMF): שורת log של JSON מובנה ש-CloudWatch Logs הופך ל-metrics באופן אסינכרוני. EMF הוא ברירת המחדל ב-Lambda (פשוט מדפיסים אותו) ושומר את האירוע המקורי ל-Logs Insights. CloudWatch גם קולט היום <strong>OpenTelemetry metrics</strong> באופן native (labels במקום dimensions, שאילתות ו-alarms ב-PromQL).</p>
<p><strong>Logs.</strong> Log group (היחידה של retention, מפתח KMS, הרשאות ו-class) ← log streams (אחד לכל instance, container או סביבת Lambda) ← events. <strong>ה-retention כברירת מחדל הוא "לא פג לעולם"</strong>. שני classes עיקריים, שנבחרים ביצירה ואי אפשר לשנות אחר כך: <strong>Standard</strong> ו-<strong>Essentials</strong> (השם החדש של Infrequent Access): בערך חצי ממחיר ה-ingestion, אותו מחיר storage, אבל בלי metric filters, subscription filters, Live Tail, זיהוי אנומליות, חילוץ EMF או <code>GetLogEvents</code>/<code>FilterLogEvents</code>; קוראים אותו דרך Logs Insights.</p>
<p><strong>Alarms.</strong> Alarm מעריך metric (או metric math, או שאילתת Metrics Insights) בכל <em>period</em>. <strong>Datapoints to alarm של M מתוך N</strong> (למשל 3 מתוך 5 periods של דקה) מסנן קפיצות רגעיות. טיפול ב-<strong>missing data</strong>: <code>missing</code> (ברירת מחדל, ה-alarm שומר מצב או עובר ל-INSUFFICIENT_DATA), <code>notBreaching</code> (ל-error counts שקיימים רק כשיש שגיאות), <code>breaching</code> (ל-heartbeats: אין נתונים = מת), <code>ignore</code>. <strong>Anomaly detection</strong> מתריע על פס נלמד (מחויב כמו 3 metrics). <strong>Composite alarms</strong> משלבים alarms אחרים עם <code>AND</code>/<code>OR</code>/<code>NOT</code> כדי שרק page אחד יצלצל.</p>
<p>המגבלות שחשובות, נכון ל-2026:</p>
<table>
<tr><th>מגבלה</th><th>ערך</th></tr>
<tr><td>Dimensions ל-metric</td><td>30</td></tr>
<tr><td>גודל log event</td><td>1 MB (1,024 KB)</td></tr>
<tr><td>Batch של <code>PutLogEvents</code></td><td>1 MB; 5,000 בקשות בשנייה ל-account ול-region (ניתן להגדלה)</td></tr>
<tr><td>Subscription filters ל-log group</td><td>5</td></tr>
<tr><td>Metric filters ל-log group</td><td>100</td></tr>
<tr><td>Log groups ל-account ול-region</td><td>1,000,000</td></tr>
<tr><td>Sessions של Live Tail במקביל</td><td>15</td></tr>
</table>`
        )
      },
      {
        h: t("Hands-on: publish, query, alarm", "Hands-on: לפרסם, לשאול, להתריע"),
        body: t(
`<pre># set retention on every log group that has none (the #1 cost fix)
aws logs describe-log-groups --query 'logGroups[?!retentionInDays].logGroupName' --output text \\
  | tr '\t' '\n' | xargs -I{} aws logs put-retention-policy --log-group-name {} --retention-in-days 30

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
<p><strong>Logs Insights</strong> queries you'll actually use (run in the console or with <code>aws logs start-query</code>):</p>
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
stats sum(strlen(@message)) / 1024 / 1024 as mb by @logStream
| sort mb desc | limit 10</pre>
<p>Terraform: log group with retention and KMS, plus a composite alarm that pages only when users are actually hurt:</p>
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
<p>EMF from code (Python Lambda): one log line, three metrics, and the high-cardinality <code>orderId</code> stays a <em>property</em>, not a dimension:</p>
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
        "orderId": order_id}))      # searchable in Logs Insights, NOT a billed metric</pre>`,
`<pre># set retention on every log group that has none (the #1 cost fix)
aws logs describe-log-groups --query 'logGroups[?!retentionInDays].logGroupName' --output text \\
  | tr '\t' '\n' | xargs -I{} aws logs put-retention-policy --log-group-name {} --retention-in-days 30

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
<p>שאילתות <strong>Logs Insights</strong> שבאמת תשתמש בהן (ב-console או עם <code>aws logs start-query</code>):</p>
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
stats sum(strlen(@message)) / 1024 / 1024 as mb by @logStream
| sort mb desc | limit 10</pre>
<p>Terraform: log group עם retention ו-KMS, ועוד composite alarm שמזעיק רק כשמשתמשים באמת נפגעים:</p>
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
<p>EMF מהקוד (Lambda ב-Python): שורת log אחת, שלושה metrics, וה-<code>orderId</code> עם ה-cardinality הגבוה נשאר <em>property</em> ולא dimension:</p>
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
        "orderId": order_id}))      # searchable in Logs Insights, NOT a billed metric</pre>`
        )
      },
      {
        h: t("Security and networking", "אבטחה ורשת"),
        body: t(
`<ul>
<li><strong>Identity:</strong> workloads publish with their IAM role (instance profile, ECS task role, IRSA/Pod Identity on EKS, Lambda execution role), never access keys baked into an agent config. <code>cloudwatch:PutMetricData</code> doesn't support resource ARNs; restrict it with the <code>cloudwatch:namespace</code> condition key. Logs permissions are per log group ARN, so give teams <code>logs:StartQuery</code> on their own groups only.</li>
<li><strong>Encryption:</strong> logs are always encrypted; associate a KMS CMK per log group for control and crypto-shredding. The key policy must allow the <code>logs.&lt;region&gt;.amazonaws.com</code> service principal, or writes fail.</li>
<li><strong>Sensitive data:</strong> logs leak secrets and PII more than any database. Use <strong>data protection policies</strong> on log groups to detect and mask emails, card numbers, keys; only principals with <code>logs:Unmask</code> see the raw value. Fix the logger too.</li>
<li><strong>Private networking:</strong> interface VPC endpoints for <code>monitoring</code> (metrics/alarms) and <code>logs</code> let private subnets ship telemetry without a NAT gateway (and its per-GB charge).</li>
<li><strong>Cross-account observability:</strong> link source accounts to a central <em>monitoring account</em> (Observability Access Manager sink + links, usually via Organizations). The monitoring account can search metrics, logs, traces and Application Signals of all linked accounts without copying data.</li>
<li><strong>Common misconfigurations:</strong> retention "never expire" on everything, debug logging left on in prod, broad <code>logs:*</code> for every developer on production groups (logs contain customer data), alarms whose SNS topic has no subscribers, and an SNS topic in another region from the alarm.</li>
</ul>`,
`<ul>
<li><strong>זהות:</strong> workloads מפרסמים עם ה-IAM role שלהם (instance profile, ECS task role, IRSA או Pod Identity ב-EKS, execution role של Lambda), אף פעם לא עם access keys שקבורים בקונפיגורציה של agent. <code>cloudwatch:PutMetricData</code> לא תומך ב-resource ARNs; מגבילים אותו עם ה-condition key <code>cloudwatch:namespace</code>. ההרשאות ב-Logs הן לפי ARN של log group, אז נותנים לצוותים <code>logs:StartQuery</code> רק על ה-groups שלהם.</li>
<li><strong>הצפנה:</strong> logs תמיד מוצפנים; מחברים CMK של KMS לכל log group בשביל שליטה ו-crypto-shredding. ה-key policy חייב להתיר את ה-service principal <code>logs.&lt;region&gt;.amazonaws.com</code>, אחרת הכתיבות נכשלות.</li>
<li><strong>מידע רגיש:</strong> logs מדליפים secrets ו-PII יותר מכל database. משתמשים ב-<strong>data protection policies</strong> על log groups כדי לזהות ולמסך כתובות מייל, מספרי כרטיסים ומפתחות; רק principals עם <code>logs:Unmask</code> רואים את הערך המקורי. ומתקנים גם את ה-logger.</li>
<li><strong>רשת פרטית:</strong> interface VPC endpoints ל-<code>monitoring</code> (metrics ו-alarms) ול-<code>logs</code> מאפשרים ל-subnets פרטיים לשלוח telemetry בלי NAT gateway (ובלי החיוב שלו לכל GB).</li>
<li><strong>Cross-account observability:</strong> מחברים source accounts ל-<em>monitoring account</em> מרכזי (sink ו-links של Observability Access Manager, בדרך כלל דרך Organizations). ה-monitoring account יכול לחפש metrics, logs, traces ו-Application Signals של כל ה-accounts המחוברים בלי להעתיק נתונים.</li>
<li><strong>טעויות קונפיגורציה נפוצות:</strong> retention של "לא פג לעולם" על הכול, debug logging שנשאר דלוק ב-prod, <code>logs:*</code> רחב לכל מפתח על groups של production (ה-logs מכילים מידע של לקוחות), alarms שה-SNS topic שלהם בלי subscribers, ו-SNS topic ב-region אחר מה-alarm.</li>
</ul>`
        )
      },
      {
        h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
        body: t(
`<p><strong>Higher-level features.</strong> <strong>Container Insights</strong> (with enhanced observability on EKS and ECS) collects cluster, node, Pod and container metrics through the CloudWatch agent / observability add-on. <strong>Application Signals</strong> auto-instruments services with OpenTelemetry (ADOT) and gives RED metrics, a service map and SLOs without hand-built dashboards. <strong>Traces:</strong> the X-Ray SDKs and daemon entered maintenance mode on 25 February 2026 (end of support 25 February 2027); new instrumentation should use OpenTelemetry SDKs with the ADOT collector or CloudWatch agent sending to X-Ray.</p>
<p><strong>Reliability notes:</strong> metrics and alarms are regional, so put the alarm in the same region as the metric (and an SNS topic there). Watching a region from inside itself is blind during a regional outage: add a Synthetics canary or external probe from another region. Alarm on <code>AWS/Logs</code> <code>IncomingBytes</code> per log group so a logging explosion pages you before the invoice does.</p>
<p><strong>Pricing (us-east-1, as of 2026, check the pricing page):</strong></p>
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
<p><strong>The classic surprise bills, with numbers:</strong></p>
<ul>
<li><strong>High cardinality:</strong> a developer adds <code>CustomerId</code> as a dimension to 3 metrics. 50,000 customers → 150,000 metrics → 10,000 × $0.30 + 140,000 × $0.10 ≈ <strong>$17,000/month</strong>. Keep IDs as EMF properties and query them in Logs Insights.</li>
<li><strong>Log ingestion:</strong> debug logging at 1 TB/day = ~30 TB/month × $0.50 ≈ <strong>$15,000/month</strong> before storage. VPC Flow Logs and Lambda chatty logs are frequent culprits. Sample, raise levels, use Essentials for audit-style logs, or send bulk logs to S3.</li>
<li><strong>GetMetricData polling:</strong> a third-party tool or a wall of dashboards fetching 20,000 metrics every minute = 20,000 × 43,200 ≈ 864 million metrics/month ≈ <strong>$8,600/month</strong>. Lower the polling interval, scope the integration to used namespaces, or use metric streams.</li>
<li><strong>Never-expire storage</strong> that grows forever, and Logs Insights queries over 30 days of a busy group run by a dashboard widget every refresh.</li>
</ul>
<p>Find the culprit in Cost Explorer by usage type (<code>CW:MetricMonitorUsage</code>, <code>DataProcessing-Bytes</code>, <code>TimedStorage-ByteHrs</code>, <code>CW:GMD-Metrics</code>).</p>`,
`<p><strong>פיצ'רים ברמה גבוהה.</strong> <strong>Container Insights</strong> (עם enhanced observability ב-EKS וב-ECS) אוסף metrics של cluster, node, Pod ו-container דרך ה-CloudWatch agent או ה-observability add-on. <strong>Application Signals</strong> עושה instrumentation אוטומטי לשירותים עם OpenTelemetry (ADOT) ונותן RED metrics, service map ו-SLOs בלי dashboards שבונים ביד. <strong>Traces:</strong> ה-SDKs וה-daemon של X-Ray נכנסו ל-maintenance mode ב-25 בפברואר 2026 (סוף תמיכה ב-25 בפברואר 2027); instrumentation חדש צריך להשתמש ב-SDKs של OpenTelemetry עם ה-collector של ADOT או עם ה-CloudWatch agent ששולחים ל-X-Ray.</p>
<p><strong>הערות אמינות:</strong> metrics ו-alarms הם אזוריים, אז שמים את ה-alarm באותו region של ה-metric (ואת ה-SNS topic שם). לנטר region מתוכו זה עיוור בזמן תקלה אזורית: מוסיפים canary של Synthetics או probe חיצוני מ-region אחר. מגדירים alarm על <code>IncomingBytes</code> של <code>AWS/Logs</code> לכל log group, כדי שפיצוץ של logging יזעיק אותך לפני שהחשבונית מגיעה.</p>
<p><strong>תמחור (us-east-1, נכון ל-2026, תבדוק בדף התמחור):</strong></p>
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
<p><strong>החשבונות המפתיעים הקלאסיים, עם מספרים:</strong></p>
<ul>
<li><strong>Cardinality גבוה:</strong> מפתח מוסיף <code>CustomerId</code> כ-dimension לשלושה metrics. 50,000 לקוחות ← 150,000 metrics ← 10,000 × $0.30 ועוד 140,000 × $0.10 ≈ <strong>$17,000 בחודש</strong>. משאירים מזהים כ-properties ב-EMF ושואלים עליהם ב-Logs Insights.</li>
<li><strong>Ingestion של logs:</strong> debug logging של 1 TB ביום = ~30 TB בחודש × $0.50 ≈ <strong>$15,000 בחודש</strong> עוד לפני storage. VPC Flow Logs ו-Lambdas פטפטניות הן אשמות קבועות. עושים sampling, מעלים את רמת ה-log, משתמשים ב-Essentials ל-logs בסגנון audit, או שולחים logs בכמויות ל-S3.</li>
<li><strong>Polling של GetMetricData:</strong> כלי צד שלישי או קיר של dashboards שמושך 20,000 metrics כל דקה = 20,000 × 43,200 ≈ 864 מיליון metrics בחודש ≈ <strong>$8,600 בחודש</strong>. מורידים את תדירות ה-polling, מצמצמים את האינטגרציה ל-namespaces שבשימוש, או משתמשים ב-metric streams.</li>
<li><strong>Storage שלא פג לעולם</strong> וגדל בלי סוף, ושאילתות Logs Insights על 30 ימים של group עמוס שרצות מ-widget ב-dashboard בכל רענון.</li>
</ul>
<p>מוצאים את האשם ב-Cost Explorer לפי usage type (<code>CW:MetricMonitorUsage</code>, <code>DataProcessing-Bytes</code>, <code>TimedStorage-ByteHrs</code>, <code>CW:GMD-Metrics</code>).</p>`
        )
      },
      {
        h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
        body: t(
`<table>
<tr><th>CloudWatch</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Metrics (namespaces, dimensions)</td><td>Azure Monitor Metrics</td><td>Cloud Monitoring (+ Managed Service for Prometheus)</td><td>GCP bills custom metrics by samples/bytes ingested, AWS per metric per month</td></tr>
<tr><td>Logs + Logs Insights</td><td>Log Analytics workspace + KQL</td><td>Cloud Logging (log buckets, Log Analytics with SQL)</td><td>KQL is richer; GCP's _Default bucket keeps 30 days by default, AWS keeps forever by default</td></tr>
<tr><td>Alarms / composite alarms</td><td>Alert rules + action groups, processing rules</td><td>Alerting policies (multi-condition)</td><td>Similar M-of-N and missing-data concepts with different names</td></tr>
<tr><td>Application Signals / X-Ray</td><td>Application Insights (OpenTelemetry distro)</td><td>Cloud Trace + App Hub</td><td>All three now converge on OpenTelemetry</td></tr>
<tr><td>Container Insights</td><td>Container Insights (Azure Monitor) / managed Prometheus</td><td>GKE observability, Managed Prometheus</td><td>Same name, different products</td></tr>
<tr><td>Cross-account observability</td><td>Workspace per subscription or central workspace</td><td>Metrics scopes, log sinks / log scopes</td><td>AWS links accounts without copying data</td></tr>
</table>
<p><strong>Migrating from Azure Monitor:</strong> translate KQL to Logs Insights QL (or use the OpenSearch PPL/SQL dialects Logs Insights now accepts), rebuild alert rules as alarms with explicit missing-data treatment, and replace Application Insights SDKs with OpenTelemetry so the same instrumentation can export to either cloud. Set retention per log group on day one; Azure's workspace-level retention habits don't carry over.</p>`,
`<table>
<tr><th>CloudWatch</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Metrics (namespaces, dimensions)</td><td>Azure Monitor Metrics</td><td>Cloud Monitoring (ועוד Managed Service for Prometheus)</td><td>ב-GCP משלמים על custom metrics לפי samples או bytes שנקלטו, ב-AWS לפי metric לחודש</td></tr>
<tr><td>Logs ועוד Logs Insights</td><td>Log Analytics workspace ועוד KQL</td><td>Cloud Logging (log buckets, Log Analytics עם SQL)</td><td>KQL עשיר יותר; ה-bucket של _Default ב-GCP שומר 30 ימים כברירת מחדל, AWS שומר לנצח כברירת מחדל</td></tr>
<tr><td>Alarms / composite alarms</td><td>Alert rules ועוד action groups, processing rules</td><td>Alerting policies (עם כמה תנאים)</td><td>מושגים דומים של M-of-N ו-missing data בשמות אחרים</td></tr>
<tr><td>Application Signals / X-Ray</td><td>Application Insights (distro של OpenTelemetry)</td><td>Cloud Trace ועוד App Hub</td><td>שלושתם מתכנסים היום ל-OpenTelemetry</td></tr>
<tr><td>Container Insights</td><td>Container Insights (Azure Monitor) או managed Prometheus</td><td>GKE observability, Managed Prometheus</td><td>אותו שם, מוצרים שונים</td></tr>
<tr><td>Cross-account observability</td><td>Workspace לכל subscription או workspace מרכזי</td><td>Metrics scopes, log sinks או log scopes</td><td>AWS מקשר accounts בלי להעתיק נתונים</td></tr>
</table>
<p><strong>מיגרציה מ-Azure Monitor:</strong> מתרגמים KQL לשפה של Logs Insights (או משתמשים בניבים של OpenSearch PPL/SQL ש-Logs Insights מקבל היום), בונים מחדש alert rules כ-alarms עם טיפול מפורש ב-missing data, ומחליפים את ה-SDKs של Application Insights ב-OpenTelemetry כדי שאותו instrumentation יוכל לייצא לכל אחד מהעננים. מגדירים retention לכל log group מהיום הראשון; ההרגלים של retention ברמת ה-workspace ב-Azure לא עוברים איתך.</p>`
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
