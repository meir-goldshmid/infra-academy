window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// Data track: streaming, CDC, lakehouse formats, data contracts, data quality (order 40-44)

INFRA.lessons.push({
  id: "data-stream-processing",
  track: "data",
  order: 40,
  icon: "🌊",
  level: 3,
  minutes: 18,
  title: { en: "Stream Processing: Flink, Kafka Streams, Spark", he: "Stream Processing: Flink, Kafka Streams ו-Spark" },
  tldr: {
    en: "A stream processor is a stateful program that never ends: it groups events by event time into windows, uses watermarks to decide when a window is complete, keeps state in RocksDB, and snapshots that state plus the Kafka offsets into consistent checkpoints so a crash replays exactly what is needed.",
    he: "Stream processor הוא תוכנית עם state שלא נגמרת אף פעם: הוא מקבץ events לפי event time לתוך חלונות, משתמש ב-watermarks כדי להחליט מתי חלון הושלם, שומר state ב-RocksDB, ומצלם את ה-state יחד עם ה-offsets של Kafka ל-checkpoint עקבי, כך שאחרי קריסה הוא משחזר בדיוק את מה שצריך."
  },
  intro: {
    en: `<p>The fraud team has one request: "tell us when a card makes more than 10 payments in 5 minutes". On a table it's a <code>GROUP BY</code> you'd finish before coffee. But the payments arrive on a Kafka topic, 40 thousand a second, and they never stop. Some come late, because a phone was in a tunnel. And your program will be restarted in the middle of a count.</p>
<p>So when is a 5-minute window finished? Where does the count live between events, and what happens to it in a crash? Stream processors exist to answer these questions. By the end of this lesson you'll be able to choose an engine, write the fraud query, estimate its memory and latency, and know where to look when it goes quiet.</p>`,
    he: `<p>לצוות ההונאות יש בקשה אחת: "תגידו לנו כשכרטיס עושה יותר מ-10 תשלומים ב-5 דקות". על טבלה זה <code>GROUP BY</code> שגומרים לפני הקפה. אבל התשלומים מגיעים ב-topic של Kafka, 40 אלף בשנייה, והם לא נגמרים אף פעם. חלק מגיעים באיחור, כי הטלפון היה במנהרה. והתוכנית שלך תעבור restart באמצע הספירה.</p>
<p>אז מתי חלון של 5 דקות נגמר? איפה הספירה נשמרת בין event ל-event, ומה קורה לה בקריסה? בשביל השאלות האלה קיימים stream processors. בסוף השיעור תדע לבחור מנוע, לכתוב את השאילתה של ההונאות, להעריך כמה זיכרון ו-latency היא תעלה, ולדעת איפה לחפש כשהיא משתתקת.</p>`
  },
  analogy: {
    en: "A toll-road accountant gets receipts by mail. Receipts are stamped with the time the car passed (event time), but the mail arrives late and out of order (processing time). He keeps one envelope per car per 5-minute slot (windows and state). He closes the 10:00-10:05 envelope only once the postman says \"nothing older than 10:05 is still on the way\" (the watermark). Every hour he photocopies all open envelopes together with the page number of the mail log he reached (a checkpoint), so if his office burns he restarts from the copy and re-reads the mail from that page.",
    he: "רואה חשבון של כביש אגרה מקבל קבלות בדואר. על כל קבלה חותמת הזמן שבו הרכב עבר (event time), אבל הדואר מגיע באיחור ולא לפי הסדר (processing time). הוא מחזיק מעטפה אחת לכל רכב לכל משבצת של 5 דקות (חלונות ו-state). הוא סוגר את המעטפה של 10:00-10:05 רק כשהדוור אומר \"שום דבר ישן מ-10:05 כבר לא בדרך\" (ה-watermark). כל שעה הוא מצלם את כל המעטפות הפתוחות יחד עם מספר העמוד ביומן הדואר שאליו הגיע (checkpoint), כך שאם המשרד נשרף הוא מתחיל מהצילום וקורא שוב את הדואר מאותו עמוד."
  },
  sections: [
    {
      h: { en: "Three engines: which one fits?", he: "שלושה מנועים: איזה מתאים לך?" },
      body: {
        en: `<p>Three engines come up in almost every discussion, and they differ first of all in what they are: Flink is a cluster you run, Kafka Streams is a library inside your own service, and Spark is a batch engine that works in very small batches. Read the first row of the table and most of the others will follow from it.</p>
<table>
<tr><th></th><th>Apache Flink</th><th>Kafka Streams</th><th>Spark Structured Streaming</th></tr>
<tr><td>What it is</td><td>A cluster (JobManager + TaskManagers), true record-at-a-time</td><td>A Java library inside your app; no cluster</td><td>Micro-batches on a Spark cluster (default trigger: next batch as soon as the previous ends)</td></tr>
<tr><td>Latency</td><td>ms</td><td>ms</td><td>~100 ms – seconds; milliseconds in Real-time Mode (Spark 4.1+)</td></tr>
<tr><td>Sources/sinks</td><td>Kafka, Kinesis, Pulsar, files, CDC, JDBC, Iceberg…</td><td>Kafka in, Kafka out only</td><td>Kafka, Kinesis, files, Delta/Iceberg</td></tr>
<tr><td>State</td><td>Heap or RocksDB, checkpoints to S3</td><td>RocksDB + changelog topic in Kafka</td><td>HDFS-backed or RocksDB state store in the checkpoint dir</td></tr>
<tr><td>Scale unit</td><td>Parallelism (≤ maxParallelism key groups)</td><td>Input partitions (max instances = partitions)</td><td>Spark executors / shuffle partitions</td></tr>
<tr><td>Exactly-once</td><td>Checkpoints + 2-phase-commit sinks</td><td><code>processing.guarantee=exactly_once_v2</code></td><td>Replayable source + checkpointed offsets + idempotent/transactional sink</td></tr>
</table>
<p>That gives a rule of thumb. Choose <strong>Kafka Streams</strong> when everything goes from Kafka to Kafka and you want to ship a normal microservice that scales like any Deployment. Choose <strong>Flink</strong> when you have many sources, huge state (TBs), complex event time, or analysts who want Flink SQL. Choose <strong>Spark</strong> when the team already lives in Spark or Databricks and seconds of latency are fine.</p>
<blockquote>💡 Real world: managed services remove most of the cluster pain: Amazon Managed Service for Apache Flink, Confluent Cloud for Flink (Flink SQL over Confluent topics), Databricks for Spark. Self-hosted Flink on Kubernetes almost always means the <strong>Flink Kubernetes Operator</strong> (<code>FlinkDeployment</code> CRD).</blockquote>
<p>Our examples use Flink SQL, because it shows the ideas most directly. The first idea is time.</p>`,
        he: `<p>שלושה מנועים עולים כמעט בכל דיון, וההבדל הראשון ביניהם הוא מה הם בכלל: Flink הוא קלאסטר שאתה מריץ, Kafka Streams היא ספרייה בתוך השירות שלך, ו-Spark הוא מנוע batch שעובד במנות קטנות מאוד. קרא את השורה הראשונה בטבלה, ורוב השאר ינבעו ממנה.</p>
<table>
<tr><th></th><th>Apache Flink</th><th>Kafka Streams</th><th>Spark Structured Streaming</th></tr>
<tr><td>מה זה</td><td>קלאסטר (JobManager + TaskManagers), עיבוד אמיתי רשומה-אחר-רשומה</td><td>ספריית Java בתוך האפליקציה שלך; אין קלאסטר</td><td>Micro-batches על קלאסטר Spark (ברירת מחדל: batch הבא מיד כשהקודם נגמר)</td></tr>
<tr><td>Latency</td><td>ms</td><td>ms</td><td>~100 ms עד שניות; אלפיות שנייה ב-Real-time Mode (מ-Spark 4.1)</td></tr>
<tr><td>Sources/sinks</td><td>Kafka, Kinesis, Pulsar, קבצים, CDC, JDBC, Iceberg…</td><td>רק Kafka פנימה ו-Kafka החוצה</td><td>Kafka, Kinesis, קבצים, Delta/Iceberg</td></tr>
<tr><td>State</td><td>Heap או RocksDB, checkpoints ל-S3</td><td>RocksDB + changelog topic ב-Kafka</td><td>State store מבוסס HDFS או RocksDB בתיקיית ה-checkpoint</td></tr>
<tr><td>יחידת סקייל</td><td>Parallelism (עד maxParallelism של key groups)</td><td>Partitions של הקלט (מקסימום instances = מספר ה-partitions)</td><td>Executors של Spark ו-shuffle partitions</td></tr>
<tr><td>Exactly-once</td><td>Checkpoints + sinks עם 2-phase commit</td><td><code>processing.guarantee=exactly_once_v2</code></td><td>מקור שאפשר לנגן מחדש + offsets ב-checkpoint + sink אידמפוטנטי או טרנזקציוני</td></tr>
</table>
<p>מכאן יוצא כלל אצבע. בחר <strong>Kafka Streams</strong> כשהכול עובר מ-Kafka ל-Kafka ואתה רוצה לשחרר מיקרו-סרוויס רגיל, שעושה סקייל כמו כל Deployment. בחר <strong>Flink</strong> כשיש הרבה מקורות, state ענק (TBs), טיפול מורכב ב-event time, או אנליסטים שרוצים Flink SQL. בחר <strong>Spark</strong> כשהצוות כבר חי ב-Spark או ב-Databricks, ושניות של latency זה בסדר.</p>
<blockquote>💡 מהשטח: שירותים מנוהלים מורידים את רוב הכאב של הקלאסטר: Amazon Managed Service for Apache Flink, Confluent Cloud for Flink (Flink SQL מעל topics של Confluent), ו-Databricks בשביל Spark. כשמנהלים Flink לבד על Kubernetes, זה כמעט תמיד עם <strong>Flink Kubernetes Operator</strong> (ה-CRD <code>FlinkDeployment</code>).</blockquote>
<p>הדוגמאות שלנו כתובות ב-Flink SQL, כי הוא מראה את הרעיונות בצורה הכי ישירה. הרעיון הראשון הוא זמן.</p>`
      }
    },
    {
      h: { en: "When is a window finished? Event time and watermarks", he: "מתי חלון נגמר? Event time ו-watermarks" },
      body: {
        en: `<p>Every event has two times. <strong>Processing time</strong> is the clock of the machine at the moment it handles the event. <strong>Event time</strong> is the timestamp inside the event: when the card was swiped. The phone from the tunnel sends a 10:02 payment at 10:09. If you group by processing time, the count for 10:00-10:05 changes with every lag or replay. If you group by event time, the answer is always the same.</p>
<p>A <strong>window</strong> is the slice of time you count in. There are three common kinds:</p>
<ul>
<li><strong>Tumbling:</strong> fixed and not overlapping, [10:00,10:05) and then [10:05,10:10). Every event is in exactly one window.</li>
<li><strong>Sliding (hop):</strong> with a size of 5 minutes and a slide of 1 minute, each event lands in 5 windows, so state and output grow ×5.</li>
<li><strong>Session:</strong> per key, closed after a gap of inactivity (e.g. 30 min). The data decides how long it is.</li>
</ul>
<p>With event time, the engine can't look at the clock to know that a window is complete. It uses a <strong>watermark</strong>: a claim that no more events with event time ≤ t will arrive. It is usually <code>max event time seen − allowed out-of-orderness</code>. When the watermark passes the end of a window, the window fires, meaning it emits its result.</p>
<p>In Flink SQL you declare it on the source table. Look for the <code>WATERMARK</code> line:</p>
<pre>-- Flink SQL: watermark declared on the source table
CREATE TABLE payments (
  card_id  STRING,
  amount   DECIMAL(10,2),
  country  STRING,
  ts       TIMESTAMP(3),
  WATERMARK FOR ts AS ts - INTERVAL '30' SECOND
) WITH (
  'connector' = 'kafka',
  'topic' = 'payments',
  'properties.bootstrap.servers' = 'kafka:9092',
  'properties.group.id' = 'fraud-detector',
  'scan.startup.mode' = 'group-offsets',
  'format' = 'avro-confluent',
  'avro-confluent.url' = 'http://schema-registry:8081'
);</pre>
<p>That line says "I'm willing to wait 30 seconds for stragglers". An event that arrives after its window fired is <strong>late data</strong>. It is dropped by default. In the DataStream API you can keep it with <code>allowedLateness</code>, which fires the window again with an update, or send it to a side output.</p>
<blockquote>⚠️ Production tip: watermarks advance per source partition, and the operator takes the <strong>minimum</strong>. One Kafka partition with no events freezes the watermark, and no window ever fires. Set <code>'scan.watermark.idle-timeout' = '1 min'</code> (or <code>table.exec.source.idle-timeout</code>) so idle partitions are ignored.</blockquote>
<p>Until the watermark arrives, the counts have to wait somewhere, and they have to survive a crash.</p>`,
        he: `<p>לכל event יש שני זמנים. <strong>Processing time</strong> הוא השעון של המכונה ברגע שהיא מטפלת ב-event. <strong>Event time</strong> הוא ה-timestamp שבתוך ה-event: מתי העבירו את הכרטיס. הטלפון מהמנהרה שולח ב-10:09 תשלום של 10:02. אם תקבץ לפי processing time, הספירה של 10:00-10:05 תשתנה בכל lag ובכל replay. אם תקבץ לפי event time, התשובה תהיה תמיד אותה תשובה.</p>
<p><strong>חלון</strong> הוא פרוסת הזמן שבתוכה סופרים. יש שלושה סוגים נפוצים:</p>
<ul>
<li><strong>Tumbling:</strong> חלונות קבועים שלא חופפים, <code>[10:00,10:05)</code> ואחריו <code>[10:05,10:10)</code>. כל event נמצא בחלון אחד בדיוק.</li>
<li><strong>Sliding (hop):</strong> בגודל של 5 דקות ובקפיצה של דקה, כל event נכנס ל-5 חלונות, ולכן ה-state וה-output גדלים פי 5.</li>
<li><strong>Session:</strong> חלון לכל key, שנסגר אחרי פער של חוסר פעילות (למשל 30 דקות). הנתונים קובעים את האורך שלו.</li>
</ul>
<p>כשעובדים לפי event time, המנוע לא יכול להסתכל בשעון כדי לדעת שחלון הושלם. הוא משתמש ב-<strong>watermark</strong>: הצהרה שלא יגיעו יותר events עם event time ≤ t. בדרך כלל זה <code>max event time seen − allowed out-of-orderness</code>. כשה-watermark עובר את סוף החלון, החלון נורה (fires), כלומר מוציא את התוצאה שלו.</p>
<p>ב-Flink SQL מצהירים עליו בטבלת המקור. חפש את השורה <code>WATERMARK</code>:</p>
<pre>-- Flink SQL: watermark declared on the source table
CREATE TABLE payments (
  card_id  STRING,
  amount   DECIMAL(10,2),
  country  STRING,
  ts       TIMESTAMP(3),
  WATERMARK FOR ts AS ts - INTERVAL '30' SECOND
) WITH (
  'connector' = 'kafka',
  'topic' = 'payments',
  'properties.bootstrap.servers' = 'kafka:9092',
  'properties.group.id' = 'fraud-detector',
  'scan.startup.mode' = 'group-offsets',
  'format' = 'avro-confluent',
  'avro-confluent.url' = 'http://schema-registry:8081'
);</pre>
<p>השורה הזאת אומרת "אני מוכן לחכות 30 שניות למאחרים". event שמגיע אחרי שהחלון שלו נורה הוא <strong>late data</strong>, וכברירת מחדל הוא נזרק. ב-DataStream API אפשר לשמור אותו עם <code>allowedLateness</code>, ואז החלון נורה שוב עם עדכון, או לנתב אותו ל-side output.</p>
<blockquote>⚠️ טיפ לפרודקשן: watermarks מתקדמים בנפרד לכל partition של המקור, וה-operator לוקח את <strong>המינימום</strong>. partition אחד של Kafka שאין בו events מקפיא את ה-watermark, ואף חלון לא נורה. הגדר <code>'scan.watermark.idle-timeout' = '1 min'</code> (או <code>table.exec.source.idle-timeout</code>) כדי שהמנוע יתעלם מ-partitions שקטים.</blockquote>
<p>עד שה-watermark מגיע, הספירות צריכות לחכות איפשהו, והן צריכות לשרוד קריסה.</p>`
      }
    },
    {
      h: { en: "Where the counts live, and how they survive a crash", he: "איפה הספירות נשמרות, ואיך הן שורדות קריסה" },
      body: {
        en: `<p>What the engine remembers between events is called <strong>state</strong>. In our case it is a count per card per window. In Flink you choose where it lives, and two backends cover most jobs. <code>HashMapStateBackend</code> keeps objects on the JVM heap: fast, but limited by RAM, with GC pain above ~10 GB. <code>EmbeddedRocksDBStateBackend</code> keeps state on a local SSD, limited only by the disk. It also supports <strong>incremental checkpoints</strong>, which upload only new SST files. (Flink 2.x adds a third, <code>ForStStateBackend</code>, which can keep state on remote storage.)</p>
<p>To survive a crash, Flink takes a <strong>checkpoint</strong> every so often. The JobManager injects a marker called a barrier into every source. The sources record their Kafka offsets, and each operator that has seen the barrier on all its inputs snapshots its state. The result is the offsets and all the state at one consistent moment (this is asynchronous barrier snapshotting, a variant of Chandy-Lamport). After a failure, Flink restores the last completed checkpoint and rewinds Kafka to the same offsets.</p>
<p>A <strong>savepoint</strong> is the same thing triggered by hand, in a portable format, for upgrades and rescaling. This configuration turns all of it on. Look at the interval, because it will come back as latency:</p>
<pre># config.yaml (key names of Flink 1.20 and later)
state.backend.type: rocksdb
execution.checkpointing.incremental: true
execution.checkpointing.interval: 60s
execution.checkpointing.mode: EXACTLY_ONCE
execution.checkpointing.min-pause: 30s
execution.checkpointing.timeout: 10min
execution.checkpointing.dir: s3://flink-state/fraud/checkpoints
execution.checkpointing.savepoint-dir: s3://flink-state/fraud/savepoints
execution.checkpointing.externalized-checkpoint-retention: RETAIN_ON_CANCELLATION</pre>
<p>With this, the count inside Flink is exactly right after a restore. But the <strong>outside world</strong> already saw the results that are now produced a second time. For exactly-once from end to end, the sink has to cooperate, in one of two ways. An <strong>idempotent</strong> sink writes by key (an upsert into Postgres or Iceberg), so a repeat changes nothing.</p>
<p>A <strong>transactional</strong> sink hides the results until they are final. Flink's <code>KafkaSink</code> with <code>DeliveryGuarantee.EXACTLY_ONCE</code> opens a Kafka transaction per checkpoint and commits it only when the checkpoint completes (two-phase commit). Consumers must read with <code>isolation.level=read_committed</code>, and they see results once per checkpoint interval. That is the latency you pay.</p>
<blockquote>⚠️ Production tip: the producer's <code>transaction.timeout.ms</code> must be larger than the checkpoint interval plus the longest downtime you expect, but the broker caps it with <code>transaction.max.timeout.ms</code> (default 15 min). If it's too short, the broker aborts transactions during a long restart: silent data loss in the output topic.</blockquote>
<p>Now the job is correct. What happens when it can't keep up?</p>`,
        he: `<p>מה שהמנוע זוכר בין event ל-event נקרא <strong>state</strong>. אצלנו זו ספירה לכל כרטיס בכל חלון. ב-Flink אתה בוחר איפה הוא יושב, ושני backends מכסים את רוב ה-jobs. <code>HashMapStateBackend</code> מחזיק אובייקטים על ה-heap של ה-JVM: מהיר, אבל מוגבל ב-RAM, עם כאב ראש של GC מעל ~10 GB. <code>EmbeddedRocksDBStateBackend</code> מחזיק את ה-state על SSD מקומי, ומוגבל רק בדיסק. הוא גם תומך ב-<strong>incremental checkpoints</strong>, שמעלים רק קבצי SST חדשים. (ב-Flink 2.x נוסף backend שלישי, <code>ForStStateBackend</code>, שיכול להחזיק state על אחסון מרוחק.)</p>
<p>כדי לשרוד קריסה, Flink לוקח <strong>checkpoint</strong> כל כמה זמן. ה-JobManager מזריק לכל source סמן שנקרא barrier. ה-sources רושמים את ה-offsets שלהם ב-Kafka, וכל operator שראה את ה-barrier בכל הכניסות שלו מצלם את ה-state שלו. מתקבלים ה-offsets וכל ה-state ברגע עקבי אחד (השיטה נקראת asynchronous barrier snapshotting, גרסה של Chandy-Lamport). אחרי כשל, Flink משחזר את ה-checkpoint האחרון שהושלם ומחזיר את הקריאה מ-Kafka לאותם offsets.</p>
<p><strong>Savepoint</strong> הוא אותו דבר, רק שמפעילים אותו ידנית ובפורמט נייד, בשביל שדרוגים ו-rescaling. הקונפיגורציה הזאת מדליקה את הכול. שים לב ל-interval, כי הוא יחזור אלינו בתור latency:</p>
<pre># config.yaml (key names of Flink 1.20 and later)
state.backend.type: rocksdb
execution.checkpointing.incremental: true
execution.checkpointing.interval: 60s
execution.checkpointing.mode: EXACTLY_ONCE
execution.checkpointing.min-pause: 30s
execution.checkpointing.timeout: 10min
execution.checkpointing.dir: s3://flink-state/fraud/checkpoints
execution.checkpointing.savepoint-dir: s3://flink-state/fraud/savepoints
execution.checkpointing.externalized-checkpoint-retention: RETAIN_ON_CANCELLATION</pre>
<p>עכשיו הספירה בתוך Flink מדויקת גם אחרי שחזור. אבל <strong>העולם החיצוני</strong> כבר ראה את התוצאות שמיוצרות עכשיו בפעם השנייה. כדי לקבל exactly-once מקצה לקצה, ה-sink צריך לשתף פעולה, באחת משתי דרכים. sink <strong>אידמפוטנטי</strong> כותב לפי key (upsert לתוך Postgres או Iceberg), ולכן כתיבה חוזרת לא משנה כלום.</p>
<p>sink <strong>טרנזקציוני</strong> מסתיר את התוצאות עד שהן סופיות. ה-<code>KafkaSink</code> של Flink עם <code>DeliveryGuarantee.EXACTLY_ONCE</code> פותח טרנזקציה ב-Kafka לכל checkpoint, ועושה לה commit רק כשה-checkpoint מסתיים (two-phase commit). הצרכנים חייבים לקרוא עם <code>isolation.level=read_committed</code>, והם רואים תוצאות פעם אחת בכל checkpoint interval. זה ה-latency שאתה משלם.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-<code>transaction.timeout.ms</code> של ה-producer חייב להיות גדול מה-checkpoint interval ועוד זמן ההשבתה הארוך ביותר שאתה מצפה לו, אבל ה-broker חוסם אותו עם <code>transaction.max.timeout.ms</code> (ברירת מחדל 15 דקות). אם הוא קצר מדי, ה-broker יבטל טרנזקציות בזמן restart ארוך: איבוד נתונים שקט ב-output topic.</blockquote>
<p>עכשיו ה-job נכון. מה קורה כשהוא לא עומד בקצב?</p>`
      }
    },
    {
      h: { en: "When the job can't keep up: backpressure and rescaling", he: "כשה-job לא עומד בקצב: backpressure ו-rescaling" },
      body: {
        en: `<p>Say the sink is a slow Elasticsearch. Flink stops sending it buffers, the operators before it fill up, and in the end the source simply reads Kafka more slowly. This is <strong>backpressure</strong>. Nothing crashes, but the <strong>consumer lag grows</strong>.</p>
<p>The danger is in the checkpoints. The barriers wait in line behind full buffers, checkpoints time out, and after several failures the job restarts and has even more to replay. Two settings help: <strong>unaligned checkpoints</strong> (<code>execution.checkpointing.unaligned.enabled: true</code>), where barriers overtake the buffers, and <strong>buffer debloating</strong>, which keeps less data in them.</p>
<p>They only buy time, so find the bottleneck in the Flink UI: the first operator that is <em>busy</em> (busyTimeMsPerSecond near 1000) while the one before it is <em>backpressured</em>. Fix that operator, with more parallelism, async I/O or batching. The source is only the messenger.</p>
<p>More parallelism means splitting the state again. Flink hashes each key into one of <code>maxParallelism</code> <strong>key groups</strong>, and rescaling moves whole groups between tasks. That number is fixed for the life of the state, and you can't scale past it without losing state. The default is derived from the parallelism (at least 128), so set it yourself at the start, e.g. to 720 or 1024.</p>
<p>Here is a rescale to 16 tasks in Flink, and the same need in Kafka Streams:</p>
<pre># Flink: rescale with a savepoint
flink stop --savepointPath s3://flink-state/fraud/savepoints 3f2a9c1e...
flink run -s s3://flink-state/fraud/savepoints/savepoint-3f2a9c-8b1d -p 16 fraud.jar

# Kafka Streams: scaling = more instances, but never more than input partitions
kubectl scale deploy/fraud-streams --replicas=12   # topic has 12 partitions -&gt; max useful</pre>
<p>In Flink you stop with a savepoint and start from it with <code>-p 16</code>. In Kafka Streams you only add instances, but the input partitions are the ceiling: pod number 13 would have nothing to do.</p>
<blockquote>💡 Real world: a new Kafka Streams instance must first restore its RocksDB from the changelog topic, and tens of GBs can take many minutes. Set <code>num.standby.replicas=1</code> to keep a warm copy elsewhere, and use a StatefulSet with persistent volumes so restarts keep the local state.</blockquote>
<p>We now have all the parts. Let's build what the fraud team asked for.</p>`,
        he: `<p>נניח שה-sink הוא Elasticsearch איטי. Flink מפסיק לשלוח לו buffers, ה-operators שלפניו מתמלאים, ובסוף ה-source פשוט קורא מ-Kafka לאט יותר. זה <strong>backpressure</strong>. שום דבר לא קורס, אבל <strong>ה-consumer lag גדל</strong>.</p>
<p>הסכנה היא ב-checkpoints. ה-barriers עומדים בתור מאחורי buffers מלאים, ה-checkpoints נכשלים ב-timeout, ואחרי כמה כישלונות ה-job עושה restart ויש לו עוד יותר לנגן מחדש. שתי הגדרות עוזרות: <strong>unaligned checkpoints</strong> (<code>execution.checkpointing.unaligned.enabled: true</code>), שבהם ה-barriers עוקפים את ה-buffers, ו-<strong>buffer debloating</strong>, שמחזיק בהם פחות נתונים.</p>
<p>הן רק קונות זמן, אז מצא את צוואר הבקבוק ב-UI של Flink: ה-operator הראשון שהוא <em>busy</em> (busyTimeMsPerSecond קרוב ל-1000) בזמן שזה שלפניו <em>backpressured</em>. תקן את ה-operator הזה, עם יותר parallelism, עם async I/O או עם batching. ה-source הוא רק השליח.</p>
<p>יותר parallelism אומר לחלק מחדש את ה-state. Flink עושה hash לכל key לתוך אחת מ-<code>maxParallelism</code> <strong>key groups</strong>, וב-rescaling קבוצות שלמות עוברות בין tasks. המספר הזה קבוע לכל חיי ה-state, ואי אפשר לגדול מעבר לו בלי לאבד state. ברירת המחדל נגזרת מה-parallelism (לפחות 128), אז קבע אותו בעצמך כבר בהתחלה, למשל 720 או 1024.</p>
<p>הנה rescale ל-16 tasks ב-Flink, ואותו צורך ב-Kafka Streams:</p>
<pre># Flink: rescale with a savepoint
flink stop --savepointPath s3://flink-state/fraud/savepoints 3f2a9c1e...
flink run -s s3://flink-state/fraud/savepoints/savepoint-3f2a9c-8b1d -p 16 fraud.jar

# Kafka Streams: scaling = more instances, but never more than input partitions
kubectl scale deploy/fraud-streams --replicas=12   # topic has 12 partitions -&gt; max useful</pre>
<p>ב-Flink עוצרים עם savepoint ומתחילים ממנו עם <code>-p 16</code>. ב-Kafka Streams רק מוסיפים instances, אבל ה-partitions של הקלט הם התקרה: ל-pod מספר 13 לא יהיה מה לעשות.</p>
<blockquote>💡 מהשטח: instance חדש של Kafka Streams חייב קודם לשחזר את ה-RocksDB שלו מה-changelog topic, ועשרות GB יכולים לקחת הרבה דקות. הגדר <code>num.standby.replicas=1</code> כדי שיהיה עותק חם במקום אחר, והשתמש ב-StatefulSet עם persistent volumes כדי ש-restart ישמור את ה-state המקומי.</blockquote>
<p>עכשיו יש לנו את כל החלקים. בוא נבנה את מה שצוות ההונאות ביקש.</p>`
      }
    },
    {
      h: { en: "Back to the fraud team: the full job", he: "חזרה לצוות ההונאות: ה-job המלא" },
      body: {
        en: `<p>The full requirement: flag a card that makes more than 10 payments, or pays from more than 2 countries, within 5 minutes. The input is 40k payments/s on a topic called <code>payments</code>, with 48 partitions and <code>card_id</code> as the key. Notice how much of the query is a plain <code>GROUP BY</code>:</p>
<pre>-- Flink SQL, window table-valued function (TVF)
INSERT INTO fraud_alerts
SELECT card_id, window_start, window_end,
       COUNT(*)                AS tx_count,
       SUM(amount)             AS total,
       COUNT(DISTINCT country) AS countries
FROM TABLE(
  TUMBLE(TABLE payments, DESCRIPTOR(ts), INTERVAL '5' MINUTES))
GROUP BY card_id, window_start, window_end
HAVING COUNT(*) &gt; 10 OR COUNT(DISTINCT country) &gt; 2;

-- Sliding version (catches bursts that straddle a boundary): 5 min windows every 1 min
-- FROM TABLE(HOP(TABLE payments, DESCRIPTOR(ts), INTERVAL '1' MINUTES, INTERVAL '5' MINUTES))</pre>
<p>The only new part is <code>TUMBLE</code>, which adds the window to each row. The commented <code>HOP</code> version also catches a burst that falls on both sides of a boundary, where a tumbling window would see two small counts.</p>
<p>How much state is that? About 3M active cards per 5 minutes, times ~100 bytes (count, sum and a small set of countries), is ≈ 300 MB per window. Tumbling keeps 1-2 windows alive, the current one and the one waiting for its watermark, so the heap is enough. HOP keeps 5 overlapping windows: ~1.5 GB, still fine. A 24-hour session window per card would be many GBs, and then you'd choose RocksDB.</p>
<p>How late is the alert? The 30 seconds you wait for stragglers, plus the rest of the window. A burst at 10:00:10 is reported at about 10:05:30 with tumbling, and at best around 10:01:30 with hop. With the transactional sink, add up to one checkpoint interval.</p>
<p>If the business needs to block within 2 seconds, windows are the wrong tool. Use a keyed process function with per-event state and timers, or a rule engine at authorization time, and keep the windows for reporting.</p>
<blockquote>💡 Real world: what to do with late data is a business decision. A fraudulent payment that arrives 10 minutes late is still interesting, so route late events to a side output topic that a second job scores, instead of silently dropping them.</blockquote>
<p>If you remember one thing, let it be the order of the questions: which time, which window, when is it complete, and what is saved together with the offsets. When a job goes quiet without errors, start with the watermark. From here, go deeper into the guarantees in <a href="#/lesson/staff-exactly-once">exactly-once</a>, or see how to turn a database into a stream like this in <a href="#/lesson/data-cdc-debezium">CDC with Debezium</a>.</p>`,
        he: `<p>הדרישה המלאה: לסמן כרטיס שעושה יותר מ-10 תשלומים, או משלם מיותר מ-2 מדינות, בתוך 5 דקות. הקלט הוא 40k תשלומים בשנייה על topic בשם <code>payments</code>, עם 48 partitions ו-<code>card_id</code> בתור key. שים לב כמה מהשאילתה הוא <code>GROUP BY</code> רגיל:</p>
<pre>-- Flink SQL, window table-valued function (TVF)
INSERT INTO fraud_alerts
SELECT card_id, window_start, window_end,
       COUNT(*)                AS tx_count,
       SUM(amount)             AS total,
       COUNT(DISTINCT country) AS countries
FROM TABLE(
  TUMBLE(TABLE payments, DESCRIPTOR(ts), INTERVAL '5' MINUTES))
GROUP BY card_id, window_start, window_end
HAVING COUNT(*) &gt; 10 OR COUNT(DISTINCT country) &gt; 2;

-- Sliding version (catches bursts that straddle a boundary): 5 min windows every 1 min
-- FROM TABLE(HOP(TABLE payments, DESCRIPTOR(ts), INTERVAL '1' MINUTES, INTERVAL '5' MINUTES))</pre>
<p>החלק החדש היחיד הוא <code>TUMBLE</code>, שמוסיף לכל שורה את החלון שלה. גרסת ה-<code>HOP</code> שבהערה תופסת גם התפרצות שנופלת משני צדי הגבול, במקום שבו tumbling window יראה שתי ספירות קטנות.</p>
<p>כמה state זה? בערך 3M כרטיסים פעילים ב-5 דקות, כפול ~100 bytes (count, sum וקבוצה קטנה של מדינות), זה ≈ 300 MB לחלון. Tumbling מחזיק 1-2 חלונות בחיים, הנוכחי וזה שמחכה ל-watermark שלו, ולכן ה-heap מספיק. HOP מחזיק 5 חלונות חופפים: ~1.5 GB, עדיין בסדר. session window של 24 שעות לכל כרטיס כבר יהיה הרבה GB, ואז תבחר ב-RocksDB.</p>
<p>בכמה זמן ההתראה מאחרת? 30 השניות שאתה מחכה למאחרים, ועוד מה שנשאר מהחלון. התפרצות ב-10:00:10 תדווח בערך ב-10:05:30 עם tumbling, ובמקרה הטוב בסביבות 10:01:30 עם hop. עם sink טרנזקציוני, הוסף עד checkpoint interval אחד.</p>
<p>אם הביזנס צריך לחסום תוך 2 שניות, חלונות הם הכלי הלא נכון. השתמש ב-keyed process function עם state ו-timers לכל event, או ב-rule engine בזמן ה-authorization, והשאר את החלונות לדיווח.</p>
<blockquote>💡 מהשטח: מה עושים עם late data זו החלטה עסקית. תשלום חשוד שמגיע באיחור של 10 דקות עדיין מעניין, אז נתב late events ל-side output topic ש-job שני נותן להם ציון, במקום לזרוק אותם בשקט.</blockquote>
<p>אם תזכור דבר אחד, שיהיה סדר השאלות: איזה זמן, איזה חלון, מתי הוא הושלם, ומה נשמר יחד עם ה-offsets. כש-job משתתק בלי שגיאות, התחל מה-watermark. מכאן אפשר להעמיק בהבטחות בשיעור על <a href="#/lesson/staff-exactly-once">exactly-once</a>, או לראות איך הופכים דאטהבייס ל-stream כזה בשיעור על <a href="#/lesson/data-cdc-debezium">CDC עם Debezium</a>.</p>`
      }
    }
  ],
  diagram: "Kafka payments (48 partitions)\n   | offsets + watermark (max ts - 30s)\n   v\n[source x48] -> keyBy(card_id) -> [5-min TUMBLE window, state in RocksDB] -> [KafkaSink EXACTLY_ONCE] -> fraud_alerts\n                         ^ barrier every 60s                         |\n                         +---- checkpoint: offsets + state -> s3://flink-state",
  handsOn: [
    { cmd: "kubectl get flinkdeployment -n streaming && kubectl describe flinkdeployment fraud-detector -n streaming", what: { en: "Check job status, last checkpoint and savepoint info with the Flink Kubernetes Operator.", he: "בדוק סטטוס job, checkpoint ו-savepoint אחרונים עם ה-Flink Kubernetes Operator." } },
    { cmd: "curl -s http://flink-jobmanager:8081/jobs/<job-id>/checkpoints | jq '.latest.completed | {id, state_size, end_to_end_duration}'", what: { en: "Read checkpoint size and duration from the REST API; a duration creeping toward the timeout is an early backpressure signal.", he: "קרא גודל ומשך של checkpoint מה-REST API; משך שזוחל לכיוון ה-timeout הוא סימן מוקדם ל-backpressure." } },
    { cmd: "kafka-consumer-groups.sh --bootstrap-server kafka:9092 --describe --group fraud-detector", what: { en: "Consumer lag per partition. Note: Flink commits offsets to Kafka only for monitoring, on checkpoint; the truth lives in the checkpoint.", he: "Consumer lag לכל partition. שים לב: Flink עושה commit ל-offsets ב-Kafka רק לניטור, בזמן checkpoint; האמת נמצאת ב-checkpoint." } },
    { cmd: "flink stop --savepointPath s3://flink-state/fraud/savepoints <job-id>", what: { en: "Graceful stop with a savepoint before any upgrade or rescale.", he: "עצירה מסודרת עם savepoint לפני כל שדרוג או rescale." } }
  ],
  mnemonic: { en: "\"Stamp, Slot, Shout, Snapshot\": event-time Stamp, window Slot, watermark Shouts \"done\", checkpoint Snapshots offsets + state together.", he: "\"חותמת, משבצת, צעקה, צילום\": חותמת event time, משבצת של חלון, ה-watermark צועק \"סיימנו\", וה-checkpoint מצלם offsets ו-state ביחד." },
  pitfalls: [
    { en: "Windowing by processing time: results change on every replay and backfill, so you can't reproduce yesterday's numbers.", he: "חלונות לפי processing time: התוצאות משתנות בכל replay ו-backfill, ואי אפשר לשחזר את המספרים של אתמול." },
    { en: "One idle partition freezing the watermark: no window fires, dashboards go flat, nobody gets an error. Configure an idle timeout.", he: "partition אחד ריק שמקפיא את ה-watermark: אף חלון לא נורה, הדשבורדים שטוחים, ואף אחד לא מקבל שגיאה. הגדר idle timeout." },
    { en: "Unbounded state: a GROUP BY or join without a window or state TTL grows forever until checkpoints take 20 minutes. Set table.exec.state.ttl or use windowed joins.", he: "State בלי גבול: GROUP BY או join בלי חלון או state TTL גדל לנצח עד ש-checkpoint לוקח 20 דקות. הגדר table.exec.state.ttl או השתמש ב-joins עם חלונות." },
    { en: "Changing operator code without stable uid()s: the savepoint can't map old state to the new operators and the job refuses to start (or you drop state with --allowNonRestoredState).", he: "לשנות קוד של operators בלי uid() קבועים: ה-savepoint לא יודע למפות את ה-state הישן ל-operators החדשים וה-job מסרב לעלות (או שאתה זורק state עם --allowNonRestoredState)." }
  ],
  interview: [
    { q: { en: "How does Flink achieve exactly-once into Kafka, and what does it cost?", he: "איך Flink משיג exactly-once לתוך Kafka, ומה המחיר?" },
      a: { en: "Checkpoint barriers give a consistent cut of source offsets and operator state. The KafkaSink writes inside a Kafka transaction per checkpoint and commits in the notify-checkpoint-complete phase (two-phase commit). Consumers reading read_committed see output only after commit, so latency is at least the checkpoint interval; transaction timeouts must outlive restarts.", he: "ה-barriers של ה-checkpoint נותנים חתך עקבי של offsets ו-state. ה-KafkaSink כותב בתוך טרנזקציה של Kafka לכל checkpoint ועושה commit בשלב ה-notify-checkpoint-complete (two-phase commit). צרכנים עם read_committed רואים output רק אחרי commit, אז ה-latency הוא לפחות ה-checkpoint interval, וה-transaction timeout חייב לשרוד restarts." } },
    { q: { en: "Your windowed job shows no output for an hour but has no errors. What do you check?", he: "ה-job עם החלונות לא מוציא output כבר שעה, אבל אין שגיאות. מה אתה בודק?" },
      a: { en: "The watermark. In the UI, check the current watermark per subtask: an idle or empty partition holds the min watermark back; or events carry a bad future/past timestamp. Fix with source idle-timeout, timestamp sanity filtering, and alert on watermark lag (now - watermark).", he: "את ה-watermark. ב-UI בודקים את ה-watermark הנוכחי לכל subtask: partition ריק או idle מעכב את המינימום; או ש-events מגיעים עם timestamp שגוי בעתיד או בעבר. מתקנים עם idle-timeout ב-source, סינון timestamps לא הגיוניים, ו-alert על watermark lag (now פחות ה-watermark)." } }
  ],
  quiz: [
    { q: { en: "A sliding window of size 10 min with slide 2 min. How many windows does each event belong to?", he: "Sliding window בגודל 10 דקות עם קפיצה של 2 דקות. לכמה חלונות כל event שייך?" },
      options: [ { en: "1", he: "1" }, { en: "2", he: "2" }, { en: "5", he: "5" }, { en: "10", he: "10" } ],
      answer: 2,
      explain: { en: "size / slide = 10 / 2 = 5 overlapping windows, so state and output are 5× a tumbling window.", he: "size / slide = 10 / 2 = 5 חלונות חופפים, אז ה-state וה-output פי 5 מ-tumbling window." } },
    { q: { en: "What does a watermark of 10:05:00 tell the engine?", he: "מה watermark של 10:05:00 אומר למנוע?" },
      options: [ { en: "The wall clock is 10:05:00", he: "השעון של המכונה מראה 10:05:00" }, { en: "No more events with event time ≤ 10:05:00 are expected, so windows ending by then can fire", he: "לא צפויים יותר events עם event time ≤ 10:05:00, אז חלונות שמסתיימים עד אז יכולים לירות" }, { en: "The last checkpoint completed at 10:05:00", he: "ה-checkpoint האחרון הסתיים ב-10:05:00" }, { en: "Kafka retention starts at 10:05:00", he: "ה-retention של Kafka מתחיל ב-10:05:00" } ],
      answer: 1,
      explain: { en: "A watermark is a statement about event-time completeness, not about wall-clock time or checkpoints.", he: "Watermark הוא הצהרה על שלמות לפי event time, לא על שעון הקיר או checkpoints." } },
    { q: { en: "A Kafka Streams app reads a 12-partition topic. You scale it from 12 to 20 pods. What happens?", he: "אפליקציית Kafka Streams קוראת topic עם 12 partitions. אתה מגדיל מ-12 ל-20 pods. מה קורה?" },
      options: [ { en: "Throughput grows ~66%", he: "ה-throughput גדל בכ-66%" }, { en: "8 pods sit idle (they can only be standbys); throughput doesn't grow", he: "8 pods יושבים בלי עבודה (הם יכולים להיות רק standbys); ה-throughput לא גדל" }, { en: "Kafka automatically adds 8 partitions", he: "Kafka מוסיף אוטומטית 8 partitions" }, { en: "The app crashes", he: "האפליקציה קורסת" } ],
      answer: 1,
      explain: { en: "Tasks map to input partitions; with 12 partitions there are 12 active tasks at most. Extra instances only host standby replicas.", he: "Tasks ממופים ל-partitions של הקלט; עם 12 partitions יש לכל היותר 12 tasks פעילים. instances נוספים מחזיקים רק standby replicas." } },
    { q: { en: "Why is RocksDB preferred over heap state for a 2 TB keyed state?", he: "למה מעדיפים RocksDB על פני heap state בשביל keyed state של 2 TB?" },
      options: [ { en: "It's faster per access than the heap", he: "הוא מהיר יותר בכל גישה מה-heap" }, { en: "State lives on local disk (not limited by RAM/GC) and supports incremental checkpoints", he: "ה-state יושב על דיסק מקומי (לא מוגבל ב-RAM או GC) ותומך ב-incremental checkpoints" }, { en: "It removes the need for checkpoints", he: "הוא מבטל את הצורך ב-checkpoints" }, { en: "It replicates state to Kafka automatically", he: "הוא משכפל state ל-Kafka אוטומטית" } ],
      answer: 1,
      explain: { en: "Per access RocksDB is slower (serialization + disk), but it scales past RAM and only uploads changed SST files on each checkpoint.", he: "בכל גישה RocksDB דווקא איטי יותר (serialization ודיסק), אבל הוא עובר את גבול ה-RAM ומעלה רק קבצי SST שהשתנו בכל checkpoint." } }
  ],
  playground: "queue",
  related: ["pr-big-data", "staff-kafka-deep", "staff-exactly-once", "data-cdc-debezium", "data-contracts-schema-registry"]
});

INFRA.lessons.push({
  id: "data-cdc-debezium",
  track: "data",
  order: 41,
  icon: "🔁",
  level: 3,
  minutes: 18,
  title: { en: "CDC with Debezium in Production", he: "CDC עם Debezium בפרודקשן" },
  tldr: {
    en: "Debezium tails the database's own replication log (Postgres WAL via a logical replication slot, MySQL binlog in ROW format) and turns every committed insert/update/delete into a Kafka event — but an abandoned replication slot will keep WAL forever and fill your primary's disk.",
    he: "Debezium קורא את לוג השכפול של הדאטהבייס עצמו (ה-WAL של Postgres דרך logical replication slot, ה-binlog של MySQL בפורמט ROW) והופך כל insert/update/delete שעבר commit ל-event ב-Kafka — אבל replication slot נטוש ישמור WAL לנצח וימלא את הדיסק של ה-primary."
  },
  intro: {
    en: `<p>The orders service saves an order to Postgres and then publishes an event to Kafka. Most days that works. Then the process crashes between the two steps, and the warehouse never hears about an order the customer already paid for. Someone suggests: "the database already writes every change to a log. Can't we just read the log?"</p>
<p>You can. That is <strong>change data capture</strong> (CDC), and Debezium is the common open source tool for it. In this lesson we'll connect it to Postgres and MySQL, load the data that already exists, and publish clean events. We'll also look closely at the way it can take down the database it reads from, because that is the part you'll meet on-call.</p>`,
    he: `<p>שירות ההזמנות שומר הזמנה ב-Postgres ואז מפרסם event ל-Kafka. ברוב הימים זה עובד. ואז התהליך קורס בין שני הצעדים, והמחסן לא שומע אף פעם על הזמנה שהלקוח כבר שילם עליה. מישהו מציע: "הדאטהבייס ממילא כותב כל שינוי ללוג. אי אפשר פשוט לקרוא את הלוג?"</p>
<p>אפשר. קוראים לזה <strong>change data capture</strong> (CDC), ו-Debezium הוא כלי ה-open source הנפוץ לזה. בשיעור הזה נחבר אותו ל-Postgres ול-MySQL, נטען את הנתונים שכבר קיימים, ונפרסם events נקיים. נסתכל מקרוב גם על הדרך שבה הוא יכול להפיל את הדאטהבייס שממנו הוא קורא, כי את החלק הזה תפגוש ב-on-call.</p>`
  },
  analogy: {
    en: "A court stenographer already writes down every word said in the courtroom (the WAL/binlog). Instead of asking each witness to call the newspapers after testifying (dual writes), the newspaper just gets a copy of the stenographer's tape. The catch: the stenographer keeps every tape until the newspaper confirms it has read it. If the newspaper goes bankrupt without telling anyone, tapes pile up until the courtroom is full.",
    he: "קצרנית בבית משפט כבר רושמת כל מילה שנאמרת באולם (ה-WAL או ה-binlog). במקום לבקש מכל עד להתקשר לעיתונים אחרי העדות (dual writes), העיתון פשוט מקבל עותק של הקלטות של הקצרנית. המלכודת: הקצרנית שומרת כל קלטת עד שהעיתון מאשר שקרא אותה. אם העיתון פושט רגל בלי להגיד לאף אחד, הקלטות נערמות עד שהאולם מתמלא."
  },
  sections: [
    {
      h: { en: "Reading the Postgres log: slots and publications", he: "לקרוא את הלוג של Postgres: slots ו-publications" },
      body: {
        en: `<p>Postgres writes every change to its <strong>WAL</strong> (write-ahead log) before anything else. With <code>wal_level = logical</code>, the WAL holds enough information to turn it back into row changes, which is called <strong>logical decoding</strong>. Three objects take part:</p>
<ul>
<li><strong>Output plugin:</strong> the translator. Use <code>pgoutput</code>, built in since PG 10, which works on RDS, Aurora and Cloud SQL without extra extensions.</li>
<li><strong>Publication:</strong> which tables are streamed, e.g. <code>CREATE PUBLICATION dbz_pub FOR TABLE orders, customers;</code></li>
<li><strong>Replication slot:</strong> a durable bookmark on the server. It remembers how far the consumer confirmed (<code>confirmed_flush_lsn</code>), and Postgres <strong>will not delete WAL newer than the slot's restart_lsn</strong>, even if the consumer has been gone for a week.</li>
</ul>
<p>Keep that last sentence in mind, we'll come back to it. Here is the server side of the setup. The last line matters to anyone who needs old values:</p>
<pre># postgresql.conf (RDS: parameter group rds.logical_replication = 1)
wal_level = logical
max_replication_slots = 10
max_wal_senders = 10
max_slot_wal_keep_size = 50GB      # PG 13+: safety valve, see below

-- the user Debezium connects as
CREATE ROLE debezium WITH LOGIN REPLICATION PASSWORD '...';
GRANT SELECT ON orders, customers TO debezium;
ALTER TABLE orders REPLICA IDENTITY FULL;   -- full "before" image on UPDATE/DELETE (default: only PK)</pre>
<p>With <code>REPLICA IDENTITY FULL</code>, an update or a delete carries the whole old row. With the default you get only the primary key.</p>
<p>What comes out is one event per changed row. <code>op</code> says what happened (<code>c</code> create, <code>u</code> update, <code>d</code> delete, <code>r</code> snapshot read), <code>before</code> and <code>after</code> hold the row, and <code>source</code> holds the LSN (the position in the WAL), txId, table and <code>ts_ms</code>. Only <strong>committed</strong> transactions are emitted, in commit order. So our crash can no longer lose an event: if the order was committed, it is in the log.</p>
<blockquote>⚠️ Production tip: logical slots used to live only on the primary, so after a failover the slot was gone and Debezium had to re-snapshot. PG 17 adds failover slots (<code>failover = true</code> on the slot, which Debezium requests with <code>slot.failover</code>, plus <code>sync_replication_slots</code> on the standby). Aurora and some managed services have their own variants. Check this before you trust CDC through a failover.</blockquote>
<p>That is Postgres. MySQL has a log too, but treats its readers differently.</p>`,
        he: `<p>Postgres כותב כל שינוי ל-<strong>WAL</strong> (write-ahead log) לפני כל דבר אחר. עם <code>wal_level = logical</code>, יש ב-WAL מספיק מידע כדי להפוך אותו חזרה לשינויי שורות, וזה נקרא <strong>logical decoding</strong>. שלושה אובייקטים משתתפים:</p>
<ul>
<li><strong>Output plugin:</strong> המתרגם. השתמש ב-<code>pgoutput</code>, שמובנה מאז PG 10 ועובד על RDS, על Aurora ועל Cloud SQL בלי extensions נוספים.</li>
<li><strong>Publication:</strong> אילו טבלאות מוזרמות, למשל <code>CREATE PUBLICATION dbz_pub FOR TABLE orders, customers;</code></li>
<li><strong>Replication slot:</strong> סימנייה עמידה על השרת. היא זוכרת עד איפה הצרכן אישר (<code>confirmed_flush_lsn</code>), ו-Postgres <strong>לא ימחק WAL שחדש יותר מה-restart_lsn של ה-slot</strong>, גם אם הצרכן נעלם לשבוע.</li>
</ul>
<p>זכור את המשפט האחרון, עוד נחזור אליו. הנה ההגדרות בצד השרת. השורה האחרונה חשובה לכל מי שצריך ערכים ישנים:</p>
<pre># postgresql.conf (RDS: parameter group rds.logical_replication = 1)
wal_level = logical
max_replication_slots = 10
max_wal_senders = 10
max_slot_wal_keep_size = 50GB      # PG 13+: safety valve, see below

-- the user Debezium connects as
CREATE ROLE debezium WITH LOGIN REPLICATION PASSWORD '...';
GRANT SELECT ON orders, customers TO debezium;
ALTER TABLE orders REPLICA IDENTITY FULL;   -- full "before" image on UPDATE/DELETE (default: only PK)</pre>
<p>עם <code>REPLICA IDENTITY FULL</code>, עדכון או מחיקה מביאים איתם את כל השורה הישנה. עם ברירת המחדל מקבלים רק את ה-primary key.</p>
<p>מה שיוצא הוא event אחד לכל שורה שהשתנתה. השדה <code>op</code> אומר מה קרה (<code>c</code> יצירה, <code>u</code> עדכון, <code>d</code> מחיקה, <code>r</code> קריאה מה-snapshot), <code>before</code> ו-<code>after</code> מחזיקים את השורה, ו-<code>source</code> מחזיק את ה-LSN (המיקום ב-WAL), את ה-txId, את הטבלה ואת <code>ts_ms</code>. רק טרנזקציות שעברו <strong>commit</strong> נשלחות, לפי סדר ה-commit. לכן הקריסה שלנו כבר לא יכולה לאבד event: אם ההזמנה עברה commit, היא בלוג.</p>
<blockquote>⚠️ טיפ לפרודקשן: פעם logical slots חיו רק על ה-primary, ולכן אחרי failover ה-slot נעלם ו-Debezium היה צריך snapshot מחדש. PG 17 מוסיף failover slots (<code>failover = true</code> על ה-slot, ש-Debezium מבקש עם <code>slot.failover</code>, ועוד <code>sync_replication_slots</code> על ה-standby). ל-Aurora ולחלק מהשירותים המנוהלים יש גרסאות משלהם. בדוק את זה לפני שאתה סומך על CDC דרך failover.</blockquote>
<p>זה Postgres. גם ל-MySQL יש לוג, אבל הוא מתייחס אחרת למי שקורא אותו.</p>`
      }
    },
    {
      h: { en: "MySQL, and where Debezium itself runs", he: "MySQL, ואיפה Debezium עצמו רץ" },
      body: {
        en: `<p>MySQL's log is the binlog. Debezium needs it with <code>binlog_format=ROW</code> and <code>binlog_row_image=FULL</code>, because a statement-based binlog contains SQL text and not row values. Turn on GTIDs too (<code>gtid_mode=ON</code>), so the connector can resume after a failover to a replica.</p>
<p>The big difference: MySQL does <em>not</em> hold binlogs for a slow reader. If the connector is down longer than the retention (<code>binlog_expire_logs_seconds</code>, e.g. 7 days), its position is gone and you must re-snapshot. Debezium also keeps the history of the DDL in a <strong>schema history topic</strong>. That topic must have infinite retention and 1 partition, or the connector can't restart.</p>
<p>Debezium itself usually runs inside <strong>Kafka Connect</strong>, a cluster of workers that keeps its own state in three compacted Kafka topics. They are the <code>storage.topic</code> lines here:</p>
<pre># connect-distributed.properties
group.id=connect-cdc
config.storage.topic=_connect-configs
offset.storage.topic=_connect-offsets     # source offsets: LSN / binlog file+pos / GTID
status.storage.topic=_connect-status
key.converter=io.confluent.connect.avro.AvroConverter
value.converter=io.confluent.connect.avro.AvroConverter
key.converter.schema.registry.url=http://schema-registry:8081
value.converter.schema.registry.url=http://schema-registry:8081</pre>
<p>The offsets topic is what lets a connector continue from the right place on another worker. With the cluster up, you create a connector by sending it a JSON configuration. Find the slot and the publication from the previous section, and the two heartbeat lines:</p>
<pre>curl -X PUT http://connect:8083/connectors/orders-pg/config \\
  -H 'Content-Type: application/json' -d '{
  "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
  "database.hostname": "orders-db.internal",
  "database.port": "5432",
  "database.user": "debezium",
  "database.password": "\${file:/secrets/pg.properties:password}",
  "database.dbname": "orders",
  "topic.prefix": "orders",
  "plugin.name": "pgoutput",
  "slot.name": "debezium_orders",
  "publication.name": "dbz_pub",
  "publication.autocreate.mode": "filtered",
  "table.include.list": "public.orders,public.customers",
  "snapshot.mode": "initial",
  "heartbeat.interval.ms": "10000",
  "heartbeat.action.query": "UPDATE debezium_heartbeat SET ts = now()",
  "signal.data.collection": "public.debezium_signal",
  "tombstones.on.delete": "true"
}'</pre>
<p>The connector starts with a snapshot (<code>snapshot.mode</code>), reads through <code>debezium_orders</code>, and creates topics named <code>&lt;topic.prefix&gt;.&lt;schema&gt;.&lt;table&gt;</code>, here <code>orders.public.orders</code>. The heartbeat has a job that will become clear when we talk about disks.</p>
<p>Plan for the throughput: a Postgres or MySQL connector always runs <strong>one task</strong>, because there is one log to read. Typically that gives 5k-50k rows/s per database, depending on row size and converters.</p>
<p>The log tells you about changes. What about the millions of rows that were there before you connected?</p>`,
        he: `<p>הלוג של MySQL הוא ה-binlog. Debezium צריך אותו עם <code>binlog_format=ROW</code> ו-<code>binlog_row_image=FULL</code>, כי binlog מבוסס statement מכיל טקסט SQL ולא ערכי שורות. הדלק גם GTIDs (<code>gtid_mode=ON</code>), כדי שה-connector יוכל להמשיך אחרי failover ל-replica.</p>
<p>ההבדל הגדול: MySQL <em>לא</em> שומר binlogs בשביל קורא איטי. אם ה-connector למטה יותר זמן מה-retention (<code>binlog_expire_logs_seconds</code>, למשל 7 ימים), המיקום שלו אבד וצריך snapshot מחדש. Debezium גם שומר את היסטוריית ה-DDL ב-<strong>schema history topic</strong>. ה-topic הזה חייב retention אינסופי ו-partition אחד, אחרת ה-connector לא יוכל לעלות מחדש.</p>
<p>Debezium עצמו רץ בדרך כלל בתוך <strong>Kafka Connect</strong>, קלאסטר של workers ששומר את ה-state שלו בשלושה topics עם compaction ב-Kafka. אלה שורות ה-<code>storage.topic</code> כאן:</p>
<pre># connect-distributed.properties
group.id=connect-cdc
config.storage.topic=_connect-configs
offset.storage.topic=_connect-offsets     # source offsets: LSN / binlog file+pos / GTID
status.storage.topic=_connect-status
key.converter=io.confluent.connect.avro.AvroConverter
value.converter=io.confluent.connect.avro.AvroConverter
key.converter.schema.registry.url=http://schema-registry:8081
value.converter.schema.registry.url=http://schema-registry:8081</pre>
<p>בזכות ה-topic של ה-offsets, connector יכול להמשיך מהמקום הנכון על worker אחר. כשהקלאסטר למעלה, יוצרים connector על ידי שליחת קונפיגורציה ב-JSON. חפש את ה-slot ואת ה-publication מהחלק הקודם, ואת שתי שורות ה-heartbeat:</p>
<pre>curl -X PUT http://connect:8083/connectors/orders-pg/config \\
  -H 'Content-Type: application/json' -d '{
  "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
  "database.hostname": "orders-db.internal",
  "database.port": "5432",
  "database.user": "debezium",
  "database.password": "\${file:/secrets/pg.properties:password}",
  "database.dbname": "orders",
  "topic.prefix": "orders",
  "plugin.name": "pgoutput",
  "slot.name": "debezium_orders",
  "publication.name": "dbz_pub",
  "publication.autocreate.mode": "filtered",
  "table.include.list": "public.orders,public.customers",
  "snapshot.mode": "initial",
  "heartbeat.interval.ms": "10000",
  "heartbeat.action.query": "UPDATE debezium_heartbeat SET ts = now()",
  "signal.data.collection": "public.debezium_signal",
  "tombstones.on.delete": "true"
}'</pre>
<p>ה-connector מתחיל ב-snapshot (לפי <code>snapshot.mode</code>), קורא דרך <code>debezium_orders</code>, ויוצר topics בשמות מהצורה <code>&lt;topic.prefix&gt;.&lt;schema&gt;.&lt;table&gt;</code>, וכאן <code>orders.public.orders</code>. ל-heartbeat יש תפקיד שיתבהר כשנדבר על דיסקים.</p>
<p>תכנן את ה-throughput: connector של Postgres או של MySQL מריץ תמיד <strong>task אחד</strong>, כי יש לוג אחד לקרוא. בדרך כלל זה נותן 5k-50k שורות בשנייה לכל דאטהבייס, תלוי בגודל השורה וב-converters.</p>
<p>הלוג מספר לך על שינויים. ומה עם מיליוני השורות שהיו שם לפני שהתחברת?</p>`
      }
    },
    {
      h: { en: "The rows that already exist, and the schema that changes", he: "השורות שכבר קיימות, והסכמה שמשתנה" },
      body: {
        en: `<p>The WAL holds only recent changes, so a new connector starts with an <strong>initial snapshot</strong> (<code>snapshot.mode=initial</code>). Debezium creates the slot, which marks a consistent LSN, and runs <code>SELECT *</code> on each table in a repeatable-read transaction. Each row goes out as an <code>op=r</code> event, and then streaming starts from the slot's LSN. For a 2 TB database that is hours of reading, and all that time the slot retains every byte of new WAL. Size the disk for it.</p>
<p>Next month you want to add one table, and you don't want to start over. That is what an <strong>incremental snapshot</strong> is for. Debezium reads the table in primary-key chunks (1024 rows by default) <em>while streaming continues</em>, and removes chunk rows that a concurrent change has already replaced (the watermark method from the DBLog paper). You can pause and resume it. You ask for one by inserting a row into the signal table:</p>
<pre>INSERT INTO debezium_signal (id, type, data) VALUES (
  gen_random_uuid()::text, 'execute-snapshot',
  '{"data-collections": ["public.invoices"], "type": "incremental"}');</pre>
<p>The same trick re-syncs a single table that has drifted.</p>
<p><strong>Schema changes</strong> are the other thing that happens next month. In Postgres, pgoutput sends the new columns, Debezium updates the event schema, and with Avro a new version is registered in Schema Registry. Postgres does <em>not</em> emit the DDL itself. MySQL's binlog does, and that is what fills the schema history topic.</p>
<p>A new nullable column flows through quietly. <strong>Dropping or renaming a column, or changing its type, breaks every consumer</strong>, so handle it like a change to a public API: expand → migrate → contract.</p>
<blockquote>💡 Real world: never call it "just a column rename". A rename upstream broke 14 downstream dbt models at one company. The fix was a contract on the CDC topic plus a CI check that runs the DB migration against Schema Registry compatibility.</blockquote>
<p>So far the risk was to the consumers. The next one is to the database itself.</p>`,
        he: `<p>ב-WAL יש רק שינויים אחרונים, ולכן connector חדש מתחיל ב-<strong>initial snapshot</strong> (<code>snapshot.mode=initial</code>). Debezium יוצר את ה-slot, שמסמן LSN עקבי, ומריץ <code>SELECT *</code> על כל טבלה בטרנזקציה של repeatable read. כל שורה יוצאת כ-event עם <code>op=r</code>, ואז ה-streaming מתחיל מה-LSN של ה-slot. בדאטהבייס של 2 TB אלה שעות של קריאה, וכל הזמן הזה ה-slot שומר כל byte של WAL חדש. תכנן את הדיסק בהתאם.</p>
<p>בחודש הבא תרצה להוסיף טבלה אחת, בלי להתחיל הכול מחדש. בשביל זה יש <strong>incremental snapshot</strong>. Debezium קורא את הטבלה בחתיכות לפי primary key (1024 שורות כברירת מחדל) <em>בזמן שה-streaming ממשיך</em>, ומסיר מהחתיכה שורות ששינוי מקביל כבר החליף (שיטת ה-watermarks מהמאמר על DBLog). אפשר לעצור אותו ולהמשיך. מבקשים אותו על ידי הכנסת שורה לטבלת ה-signal:</p>
<pre>INSERT INTO debezium_signal (id, type, data) VALUES (
  gen_random_uuid()::text, 'execute-snapshot',
  '{"data-collections": ["public.invoices"], "type": "incremental"}');</pre>
<p>באותה דרך מסנכרנים מחדש טבלה אחת שיצאה מסנכרון.</p>
<p><strong>שינויי סכמה</strong> הם הדבר השני שיקרה בחודש הבא. ב-Postgres, ה-pgoutput שולח את העמודות החדשות, Debezium מעדכן את הסכמה של ה-event, ועם Avro נרשמת גרסה חדשה ב-Schema Registry. את ה-DDL עצמו Postgres <em>לא</em> שולח. ה-binlog של MySQL כן, וזה מה שממלא את ה-schema history topic.</p>
<p>עמודה חדשה שהיא nullable עוברת בשקט. <strong>מחיקה של עמודה, שינוי השם שלה או שינוי הטיפוס שוברים כל צרכן</strong>, אז טפל בזה כמו בשינוי ב-API ציבורי: expand ← migrate ← contract.</p>
<blockquote>💡 מהשטח: אף פעם אל תגיד "זה רק rename לעמודה". rename אחד למעלה שבר 14 מודלים של dbt למטה בחברה אחת. התיקון היה contract על ה-CDC topic, ובדיקת CI שמריצה את המיגרציה מול ה-compatibility של Schema Registry.</blockquote>
<p>עד כאן הסיכון היה לצרכנים. הסיכון הבא הוא לדאטהבייס עצמו.</p>`
      }
    },
    {
      h: { en: "The slot that fills your disk", he: "ה-slot שממלא לך את הדיסק" },
      body: {
        en: `<p>This is the #1 Debezium incident. The connector stops, because a task failed, the credentials broke or somebody deleted it, but the <strong>slot stays</strong>. Postgres keeps its promise and retains every WAL segment since the slot's <code>restart_lsn</code>. A primary that writes 30 GB of WAL an hour fills a 500 GB volume in well under a day. And a Postgres that can't write WAL <strong>stops accepting writes</strong> (PANIC: could not write to file "pg_wal/...").</p>
<p>There is a quieter version. The connector is healthy, but its tables are idle while other databases on the same instance write heavily. Debezium has nothing to confirm, so the slot never moves. This is what the heartbeat lines in the configuration are for: <code>heartbeat.action.query</code> makes a small change every few seconds, so there is always something to confirm.</p>
<p>One query shows both cases. Which of these two slots would you worry about?</p>
<pre>SELECT slot_name, plugin, active,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn))         AS retained_wal,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn)) AS consumer_lag,
       wal_status, safe_wal_size
FROM pg_replication_slots
ORDER BY pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) DESC;

    slot_name    |  plugin  | active | retained_wal | consumer_lag | wal_status | safe_wal_size
-----------------+----------+--------+--------------+--------------+------------+--------------
 debezium_orders | pgoutput | f      | 42 GB        | 42 GB        | extended   | 8589934592
 debezium_crm    | pgoutput | t      | 96 MB        | 12 kB        | reserved   | 53586690048</pre>
<p><code>debezium_orders</code>: nobody is connected (<code>active = f</code>) and 42 GB of WAL is waiting. <code>safe_wal_size</code> says how much more can be written before the slot is cut off, 8 GB here, because we set a limit of 50 GB. Three guardrails keep you out of this state:</p>
<ul>
<li><strong>Alert</strong> on <code>active = false</code> for &gt; 10 min, and on retained WAL above, e.g., 20% of the disk. postgres_exporter exposes <code>pg_replication_slots</code>; on RDS use the CloudWatch metrics <code>OldestReplicationSlotLag</code> and <code>TransactionLogsDiskUsage</code>.</li>
<li><strong>Cap</strong> with <code>max_slot_wal_keep_size</code> (PG 13+). Beyond it the slot is invalidated (<code>wal_status = lost</code>) and Debezium must re-snapshot. That's painful, but your primary survives.</li>
<li><strong>Drop</strong> abandoned slots on purpose, with <code>SELECT pg_drop_replication_slot('debezium_orders')</code>. It works only when the slot is inactive, and the consumer will need a new snapshot.</li>
</ul>
<blockquote>⚠️ Production tip: treat each slot as production infrastructure with an owner. Every slot must map to a living connector in Git, and a weekly job lists slots with no matching connector.</blockquote>
<p>The database is safe. One question is left: what exactly do we publish to everybody else?</p>`,
        he: `<p>זה האינסידנט מספר 1 של Debezium. ה-connector נעצר, כי task נכשל, ה-credentials נשברו או שמישהו מחק אותו, אבל ה-<strong>slot נשאר</strong>. Postgres מקיים את ההבטחה שלו ושומר כל WAL segment מאז ה-<code>restart_lsn</code> של ה-slot. primary שכותב 30 GB של WAL בשעה ממלא volume של 500 GB בהרבה פחות מיום. ו-Postgres שלא יכול לכתוב WAL <strong>מפסיק לקבל כתיבות</strong> (בלוג תראה <code>PANIC: could not write to file "pg_wal/..."</code>).</p>
<p>יש גם גרסה שקטה יותר. ה-connector בריא, אבל הטבלאות שלו שקטות בזמן שדאטהבייסים אחרים על אותו instance כותבים הרבה. ל-Debezium אין מה לאשר, ולכן ה-slot לא זז אף פעם. בשביל זה יש את שורות ה-heartbeat בקונפיגורציה: <code>heartbeat.action.query</code> עושה שינוי קטן כל כמה שניות, כך שתמיד יש מה לאשר.</p>
<p>שאילתה אחת מראה את שני המקרים. איזה משני ה-slots האלה היה מדאיג אותך?</p>
<pre>SELECT slot_name, plugin, active,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn))         AS retained_wal,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn)) AS consumer_lag,
       wal_status, safe_wal_size
FROM pg_replication_slots
ORDER BY pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) DESC;

    slot_name    |  plugin  | active | retained_wal | consumer_lag | wal_status | safe_wal_size
-----------------+----------+--------+--------------+--------------+------------+--------------
 debezium_orders | pgoutput | f      | 42 GB        | 42 GB        | extended   | 8589934592
 debezium_crm    | pgoutput | t      | 96 MB        | 12 kB        | reserved   | 53586690048</pre>
<p>ה-slot בשם <code>debezium_orders</code>: אף אחד לא מחובר אליו (<code>active = f</code>), ו-42 GB של WAL מחכים. העמודה <code>safe_wal_size</code> אומרת כמה עוד אפשר לכתוב לפני שה-slot נחתך, וכאן נשארו 8 GB, כי הגדרנו גבול של 50 GB. שלושה guardrails שומרים אותך מחוץ למצב הזה:</p>
<ul>
<li><strong>התראה</strong> על <code>active = false</code> יותר מ-10 דקות, ועל WAL שמור מעל, נגיד, 20% מהדיסק. ה-postgres_exporter חושף את <code>pg_replication_slots</code>, וב-RDS משתמשים במטריקות <code>OldestReplicationSlotLag</code> ו-<code>TransactionLogsDiskUsage</code> של CloudWatch.</li>
<li><strong>תקרה</strong> עם <code>max_slot_wal_keep_size</code> (מ-PG 13). מעבר לה ה-slot מבוטל (<code>wal_status = lost</code>) ו-Debezium צריך snapshot מחדש. זה כואב, אבל ה-primary שורד.</li>
<li><strong>מחיקה</strong> מכוונת של slots נטושים, עם <code>SELECT pg_drop_replication_slot('debezium_orders')</code>. זה עובד רק כשה-slot לא פעיל, והצרכן יצטרך snapshot חדש.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: התייחס לכל slot כמו לתשתית פרודקשן עם בעלים. כל slot חייב להתאים ל-connector חי ב-Git, ו-job שבועי מוציא רשימה של slots בלי connector תואם.</blockquote>
<p>הדאטהבייס בטוח. נשארה שאלה אחת: מה בדיוק מפרסמים לכל האחרים?</p>`
      }
    },
    {
      h: { en: "What to publish: the outbox, keys and deletes", he: "מה לפרסם: ה-outbox, ה-keys והמחיקות" },
      body: {
        en: `<p>If you stream the raw <code>orders</code> table, your internal schema becomes everyone's API. The <strong>transactional outbox</strong> avoids that. The service writes the business row and a row in an <code>outbox</code> table in the same transaction, so they succeed or fail together. Debezium captures only the outbox, and a transform (SMT, single message transform) called <strong>Outbox Event Router</strong> turns each row into a clean domain event. Follow <code>aggregatetype</code> and <code>aggregateid</code> from the table to Kafka:</p>
<pre>CREATE TABLE outbox (
  id            uuid PRIMARY KEY,
  aggregatetype text  NOT NULL,   -- "order"   -&gt; topic outbox.event.order
  aggregateid   text  NOT NULL,   -- "o-1042"  -&gt; Kafka message key
  type          text  NOT NULL,   -- "OrderPaid"
  payload       jsonb NOT NULL
);

"transforms": "outbox",
"transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter",
"transforms.outbox.route.by.field": "aggregatetype",
"transforms.outbox.table.expand.json.payload": "true"</pre>
<p>The first chose the topic and the second became the message key. You can delete the outbox row right after the insert, or in a cleanup job: Debezium has it from the WAL.</p>
<p>The <strong>key</strong> matters because Kafka keeps order only within a partition. Table events are keyed by primary key and outbox events by <code>aggregateid</code>, so all the changes to order o-1042 land in the same partition, in commit order. If you repartition by another field downstream, you lose that.</p>
<p><strong>Deletes</strong> produce two records: the <code>d</code> event, and then a <strong>tombstone</strong>, the same key with a <code>null</code> value. On a compacted topic the tombstone lets Kafka eventually remove every message with that key. You need that for GDPR deletes, and to keep compacted topics small.</p>
<p>At the other end is a <strong>sink</strong>. Debezium's JDBC sink (<code>insert.mode=upsert</code>, <code>primary.key.mode=record_key</code>, <code>delete.enabled=true</code>) replicates into another database, and the Iceberg or S3 sinks feed the lakehouse. Most non-Debezium sinks want a flat row, so add the <code>ExtractNewRecordState</code> SMT (<code>io.debezium.transforms.ExtractNewRecordState</code>), which unwraps <code>after</code>. Delivery is at-least-once, so sinks must upsert by key and not blindly append.</p>
<blockquote>💡 Real world: Debezium Server (no Kafka; sends to Kinesis, Pub/Sub, Redis Streams or HTTP) and managed services (AWS DMS, Confluent's managed Debezium connectors, Google Datastream) are valid choices. The slot and WAL rules above are identical.</blockquote>
<p>Back to the order the warehouse never heard about. With an outbox and Debezium, the event exists exactly when the order exists, whatever crashes in between. The price is a slot that must never be forgotten: give it an owner, an alert and a cap. Next, see how consumers handle an event that arrives twice in <a href="#/lesson/staff-exactly-once">exactly-once</a>, and how to stop a rename from breaking them in <a href="#/lesson/data-contracts-schema-registry">data contracts</a>.</p>`,
        he: `<p>אם תזרים את הטבלה <code>orders</code> כמו שהיא, הסכמה הפנימית שלך תהפוך ל-API של כולם. ה-<strong>transactional outbox</strong> מונע את זה. השירות כותב את שורת הביזנס ושורה בטבלת <code>outbox</code> באותה טרנזקציה, כך ששתיהן מצליחות או נכשלות יחד. Debezium קורא רק את ה-outbox, ו-transform (שנקרא SMT, קיצור של single message transform) בשם <strong>Outbox Event Router</strong> הופך כל שורה ל-domain event נקי. עקוב אחרי <code>aggregatetype</code> ואחרי <code>aggregateid</code> מהטבלה עד Kafka:</p>
<pre>CREATE TABLE outbox (
  id            uuid PRIMARY KEY,
  aggregatetype text  NOT NULL,   -- "order"   -&gt; topic outbox.event.order
  aggregateid   text  NOT NULL,   -- "o-1042"  -&gt; Kafka message key
  type          text  NOT NULL,   -- "OrderPaid"
  payload       jsonb NOT NULL
);

"transforms": "outbox",
"transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter",
"transforms.outbox.route.by.field": "aggregatetype",
"transforms.outbox.table.expand.json.payload": "true"</pre>
<p>הראשון בחר את ה-topic, והשני הפך ל-key של ההודעה. את שורת ה-outbox אפשר למחוק מיד אחרי ה-insert, או ב-job ניקוי: ל-Debezium היא כבר מגיעה מה-WAL.</p>
<p>ה-<strong>key</strong> חשוב כי Kafka שומר סדר רק בתוך partition. ב-events של טבלה ה-key הוא ה-primary key, וב-events של outbox הוא <code>aggregateid</code>, ולכן כל השינויים של הזמנה o-1042 נוחתים באותו partition לפי סדר ה-commit. אם תעשה repartition לפי שדה אחר בהמשך הדרך, תאבד את זה.</p>
<p><strong>מחיקות</strong> מייצרות שתי רשומות: ה-event עם <code>d</code>, ואחריו <strong>tombstone</strong>, כלומר אותו key עם ערך <code>null</code>. ב-topic עם compaction, ה-tombstone מאפשר ל-Kafka להסיר בסוף כל הודעה עם ה-key הזה. צריך את זה למחיקות של GDPR, וכדי ש-topics כאלה יישארו קטנים.</p>
<p>בקצה השני נמצא <strong>sink</strong>. ה-JDBC sink של Debezium (<code>insert.mode=upsert</code>, <code>primary.key.mode=record_key</code>, <code>delete.enabled=true</code>) משכפל לדאטהבייס אחר, וה-sinks של Iceberg ושל S3 מזינים את ה-lakehouse. רוב ה-sinks שאינם של Debezium רוצים שורה שטוחה, אז הוסף את ה-SMT בשם <code>ExtractNewRecordState</code> (<code>io.debezium.transforms.ExtractNewRecordState</code>), שמחלץ את <code>after</code>. ה-delivery הוא at-least-once, ולכן sinks חייבים לעשות upsert לפי key ולא append עיוור.</p>
<blockquote>💡 מהשטח: Debezium Server (בלי Kafka, שולח ל-Kinesis, ל-Pub/Sub, ל-Redis Streams או ל-HTTP) ושירותים מנוהלים (AWS DMS, ה-connectors המנוהלים של Debezium ב-Confluent, Google Datastream) הם בחירות לגיטימיות. הכללים של ה-slot וה-WAL נשארים אותם כללים.</blockquote>
<p>נחזור להזמנה שהמחסן לא שמע עליה. עם outbox ו-Debezium, ה-event קיים בדיוק כשההזמנה קיימת, לא משנה מה קורס באמצע. המחיר הוא slot שאסור לשכוח: תן לו בעלים, התראה ותקרה. מכאן, ראה איך צרכנים מטפלים ב-event שמגיע פעמיים בשיעור על <a href="#/lesson/staff-exactly-once">exactly-once</a>, ואיך מונעים מ-rename לשבור אותם בשיעור על <a href="#/lesson/data-contracts-schema-registry">data contracts</a>.</p>`
      }
    }
  ],
  diagram: "app --tx--> [orders + outbox] --WAL--> replication slot (restart_lsn)\n                                               |\n                                               v\n                       Kafka Connect: Debezium PostgresConnector (1 task) --SMT EventRouter-->\n                       topics: orders.public.orders / outbox.event.order  (key = PK / aggregateid)\n                                               |\n                     +-------------------------+-------------------------+\n                     v                         v                         v\n              JDBC sink (upsert)        Iceberg sink (lake)        Flink / services",
  handsOn: [
    { cmd: "psql -c \"SELECT slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained, wal_status FROM pg_replication_slots;\"", what: { en: "The single most important CDC health check: inactive slots and retained WAL.", he: "בדיקת הבריאות הכי חשובה של CDC: slots לא פעילים ו-WAL שמור." } },
    { cmd: "curl -s http://connect:8083/connectors/orders-pg/status | jq", what: { en: "Connector and task state (RUNNING / FAILED with stack trace). A FAILED task does not restart by itself.", he: "מצב ה-connector וה-task (RUNNING או FAILED עם stack trace). task שנכשל לא עולה מחדש לבד." } },
    { cmd: "curl -X POST 'http://connect:8083/connectors/orders-pg/restart?includeTasks=true&onlyFailed=true'", what: { en: "Restart only failed tasks after fixing the cause (Kafka 3.0+ API).", he: "להפעיל מחדש רק tasks שנכשלו אחרי שתיקנת את הסיבה (API של Kafka 3.0+)." } },
    { cmd: "kcat -b kafka:9092 -t orders.public.orders -C -o -5 -e -s value=avro -r http://schema-registry:8081 | jq '{op, before, after}'", what: { en: "Read the last 5 change events and inspect op/before/after.", he: "קרא את 5 ה-change events האחרונים ובדוק את op, before ו-after." } }
  ],
  mnemonic: { en: "\"A slot is a promise to remember\": Postgres keeps every WAL byte until someone confirms — so every slot needs an owner and an alarm.", he: "\"slot הוא הבטחה לזכור\": Postgres שומר כל byte של WAL עד שמישהו מאשר — אז לכל slot צריך בעלים ואזעקה." },
  pitfalls: [
    { en: "Deleting a connector but not its replication slot: the slot keeps WAL forever and the primary's disk fills.", he: "למחוק connector בלי למחוק את ה-replication slot שלו: ה-slot שומר WAL לנצח והדיסק של ה-primary מתמלא." },
    { en: "Low-traffic captured tables on a busy instance without heartbeats: the slot never advances even though the connector is 'healthy'.", he: "טבלאות שקטות על instance עמוס בלי heartbeats: ה-slot לא מתקדם אף פעם, למרות שה-connector נראה 'בריא'." },
    { en: "Default REPLICA IDENTITY: UPDATE/DELETE events have only the PK in 'before', so consumers that need old values silently get nulls.", he: "REPLICA IDENTITY ברירת מחדל: ב-events של UPDATE ו-DELETE יש רק את ה-PK ב-'before', וצרכנים שצריכים ערכים ישנים מקבלים nulls בשקט." },
    { en: "MySQL binlog retention shorter than the longest connector outage: position lost, full re-snapshot of a multi-TB database.", he: "Retention של binlog ב-MySQL קצר מההשבתה הארוכה ביותר של ה-connector: המיקום אבד, ו-snapshot מלא מחדש של דאטהבייס של כמה TB." }
  ],
  interview: [
    { q: { en: "Why use CDC + outbox instead of having the service publish to Kafka after committing?", he: "למה להשתמש ב-CDC עם outbox במקום שהסרוויס יפרסם ל-Kafka אחרי ה-commit?" },
      a: { en: "Dual writes aren't atomic: the process can crash between DB commit and Kafka publish (lost event) or publish then roll back (phantom event). With the outbox, the event is part of the DB transaction; Debezium reads the committed WAL, so the event exists iff the business change exists. Delivery is at-least-once, so consumers dedupe by event id.", he: "Dual writes הם לא אטומיים: התהליך יכול לקרוס בין ה-commit ב-DB לפרסום ב-Kafka (event אבד) או לפרסם ואז לעשות rollback (event רפאים). עם outbox, ה-event הוא חלק מהטרנזקציה ב-DB; Debezium קורא את ה-WAL שעבר commit, אז ה-event קיים אם ורק אם השינוי העסקי קיים. ה-delivery הוא at-least-once, אז הצרכנים עושים dedup לפי event id." } },
    { q: { en: "The CDC connector was down for 6 hours. What happened on the database, and how do you recover?", he: "ה-connector של CDC היה למטה 6 שעות. מה קרה בדאטהבייס, ואיך מתאוששים?" },
      a: { en: "Postgres retained 6 hours of WAL behind the slot (check retained_wal vs free disk). Fix the cause, restart the task; Debezium resumes from the stored offset/confirmed LSN, consumers see a burst, no data lost. If the slot was invalidated by max_slot_wal_keep_size (wal_status=lost), recreate it and run a new (incremental) snapshot.", he: "Postgres שמר 6 שעות של WAL מאחורי ה-slot (בדוק retained_wal מול הדיסק הפנוי). מתקנים את הסיבה ומפעילים מחדש את ה-task; Debezium ממשיך מה-offset השמור או מה-LSN שאושר, הצרכנים רואים פרץ, ושום דבר לא אבד. אם ה-slot בוטל בגלל max_slot_wal_keep_size (wal_status=lost), יוצרים אותו מחדש ומריצים snapshot חדש (incremental)." } }
  ],
  quiz: [
    { q: { en: "Debezium's connector has been deleted, but nobody dropped the Postgres slot. What happens?", he: "ה-connector של Debezium נמחק, אבל אף אחד לא מחק את ה-slot ב-Postgres. מה קורה?" },
      options: [ { en: "Postgres drops the slot automatically after 1 hour", he: "Postgres מוחק את ה-slot אוטומטית אחרי שעה" }, { en: "WAL accumulates behind the slot until disk fills (or max_slot_wal_keep_size invalidates it)", he: "WAL מצטבר מאחורי ה-slot עד שהדיסק מתמלא (או ש-max_slot_wal_keep_size מבטל אותו)" }, { en: "Nothing; slots don't retain WAL", he: "כלום; slots לא שומרים WAL" }, { en: "Writes fail immediately", he: "כתיבות נכשלות מיד" } ],
      answer: 1,
      explain: { en: "A slot is a server-side promise to keep WAL from restart_lsn on. Without a cap it grows until the disk is full and Postgres stops accepting writes.", he: "slot הוא הבטחה בצד השרת לשמור WAL מה-restart_lsn והלאה. בלי תקרה הוא גדל עד שהדיסק מלא ו-Postgres מפסיק לקבל כתיבות." } },
    { q: { en: "Which MySQL setting is mandatory for Debezium?", he: "איזו הגדרה של MySQL היא חובה בשביל Debezium?" },
      options: [ { en: "binlog_format=STATEMENT", he: "binlog_format=STATEMENT" }, { en: "binlog_format=ROW", he: "binlog_format=ROW" }, { en: "innodb_flush_log_at_trx_commit=0", he: "innodb_flush_log_at_trx_commit=0" }, { en: "query_cache_type=1", he: "query_cache_type=1" } ],
      answer: 1,
      explain: { en: "Row-based binlog contains actual row values (before/after); statement format contains only SQL text, which can't be decoded into row changes.", he: "binlog מבוסס ROW מכיל את ערכי השורות עצמם (before/after); פורמט statement מכיל רק טקסט SQL, שאי אפשר לפענח לשינויי שורות." } },
    { q: { en: "Why does Debezium emit a tombstone (null value) after a delete event?", he: "למה Debezium שולח tombstone (ערך null) אחרי event של מחיקה?" },
      options: [ { en: "To signal the end of a transaction", he: "כדי לסמן סוף טרנזקציה" }, { en: "So log compaction can eventually remove all records with that key", he: "כדי ש-log compaction יוכל בסוף להסיר את כל הרשומות עם ה-key הזה" }, { en: "To trigger a new snapshot", he: "כדי להפעיל snapshot חדש" }, { en: "Because Avro can't encode deletes", he: "כי Avro לא יודע לקודד מחיקות" } ],
      answer: 1,
      explain: { en: "Compaction keeps the latest value per key; a null latest value marks the key for removal after delete.retention.ms.", he: "Compaction שומר את הערך האחרון לכל key; ערך אחרון null מסמן את ה-key להסרה אחרי delete.retention.ms." } },
    { q: { en: "You need to add one new table to a running connector without stopping streaming. Best option?", he: "צריך להוסיף טבלה חדשה ל-connector שרץ בלי לעצור את ה-streaming. מה הכי טוב?" },
      options: [ { en: "Delete the connector and recreate it with snapshot.mode=initial", he: "למחוק את ה-connector וליצור אותו מחדש עם snapshot.mode=initial" }, { en: "Add it to the include list and send an execute-snapshot signal (incremental snapshot)", he: "להוסיף אותה ל-include list ולשלוח signal של execute-snapshot (incremental snapshot)" }, { en: "pg_dump the table into Kafka by hand", he: "לעשות pg_dump לטבלה ולדחוף ל-Kafka ידנית" }, { en: "Restart Postgres", he: "לעשות restart ל-Postgres" } ],
      answer: 1,
      explain: { en: "Incremental snapshots read the table in PK chunks while streaming continues, deduplicating against concurrent changes.", he: "Incremental snapshots קוראים את הטבלה בחתיכות לפי PK בזמן שה-streaming ממשיך, ועושים dedup מול שינויים מקבילים." } }
  ],
  related: ["staff-exactly-once", "staff-kafka-deep", "db-replication", "staff-postgres-at-scale", "data-stream-processing", "data-contracts-schema-registry"]
});

INFRA.lessons.push({
  id: "data-lakehouse-formats",
  track: "data",
  order: 42,
  icon: "🏞️",
  level: 3,
  minutes: 17,
  title: { en: "Lakehouse Table Formats: Iceberg, Delta, Hudi", he: "Table formats ל-Lakehouse: Iceberg, Delta ו-Hudi" },
  tldr: {
    en: "A folder of Parquet files is not a table: there are no atomic commits, no safe concurrent writers and no cheap way to find the right files. Table formats add a metadata layer (snapshots → manifests → data files) and a catalog pointer, giving S3 ACID commits, time travel, schema and partition evolution — and they need regular compaction.",
    he: "תיקייה של קבצי Parquet היא לא טבלה: אין commits אטומיים, אין כותבים מקבילים בטוחים, ואין דרך זולה למצוא את הקבצים הנכונים. Table formats מוסיפים שכבת metadata (snapshots ← manifests ← data files) ומצביע ב-catalog, ונותנים ל-S3 commits עם ACID, time travel, schema evolution ו-partition evolution — והם צריכים compaction קבוע."
  },
  intro: {
    en: `<p>A legal request arrives: delete everything about user 42. Your events live in S3 as Parquet, millions of files in folders by date. The user could be in any of them, a Parquet file can't be edited in place, and while you rewrite folders the analysts keep running queries on them. Somebody asks why this can't be a <code>DELETE</code>, like in a database.</p>
<p>With a table format it can. Iceberg, Delta and Hudi add a thin layer of metadata over the same Parquet files, and the folder starts to behave like a table. We'll see how a commit works on storage that has no transactions, what the layer costs you every night, and how one table serves many engines.</p>`,
    he: `<p>מגיעה בקשה משפטית: למחוק את כל מה שיש על משתמש 42. ה-events שלך יושבים ב-S3 בתור Parquet, מיליוני קבצים בתיקיות לפי תאריך. המשתמש יכול להיות בכל אחד מהם, אי אפשר לערוך קובץ Parquet במקום, ובזמן שאתה משכתב תיקיות האנליסטים ממשיכים להריץ עליהן שאילתות. מישהו שואל למה זה לא יכול להיות <code>DELETE</code>, כמו בדאטהבייס.</p>
<p>עם table format זה יכול. Iceberg, Delta ו-Hudi מוסיפים שכבה דקה של metadata מעל אותם קבצי Parquet, והתיקייה מתחילה להתנהג כמו טבלה. נראה איך עובד commit על אחסון שאין בו טרנזקציות, כמה השכבה הזאת עולה לך בכל לילה, ואיך טבלה אחת משרתת הרבה מנועים.</p>`
  },
  analogy: {
    en: "A warehouse full of boxes (Parquet files) with no inventory system: to find red shirts you open every box, and if two workers restock at the same time, shelves end up half-updated. Iceberg is the inventory ledger at the door: each page (snapshot) lists exactly which boxes make up the stock right now, with notes on what's in each box. Restocking means writing a new page and swapping the bookmark in one move. Want last Tuesday's stock? Read last Tuesday's page.",
    he: "מחסן מלא קופסאות (קבצי Parquet) בלי מערכת מלאי: כדי למצוא חולצות אדומות פותחים כל קופסה, ואם שני עובדים ממלאים מלאי באותו זמן, המדפים נשארים חצי מעודכנים. Iceberg הוא ספר המלאי בכניסה: כל עמוד (snapshot) מפרט בדיוק אילו קופסאות מרכיבות את המלאי עכשיו, עם הערות על מה יש בכל קופסה. למלא מלאי זה לכתוב עמוד חדש ולהזיז את הסימנייה בתנועה אחת. רוצה את המלאי של יום שלישי שעבר? קורא את העמוד של יום שלישי."
  },
  sections: [
    {
      h: { en: "Why a folder of Parquet files isn't a table", he: "למה תיקייה של קבצי Parquet היא לא טבלה" },
      body: {
        en: `<p>The classic data lake, in the style of Hive, was a set of paths such as <code>s3://lake/events/dt=2026-11-14/part-0001.parquet</code>, and a metastore that knew only the partition folders. Nobody recorded which files belong to the table. Most of its problems come from that:</p>
<ul>
<li><strong>No atomicity:</strong> a job that writes 200 files and fails at file 120 leaves a half-written partition, and readers happily query it.</li>
<li><strong>No isolation:</strong> a reader that lists the folder during an overwrite sees a mix of old and new files.</li>
<li><strong>Slow planning:</strong> S3 LIST returns 1,000 keys per call, so a table with 2M files needs 2,000 LIST calls just to plan a query.</li>
<li><strong>Updates and deletes:</strong> our user 42 means rewriting whole partitions by hand.</li>
<li><strong>Schema drift:</strong> a renamed column, or files written with different types, breaks readers.</li>
<li><strong>Partitions leak to users:</strong> forget <code>WHERE dt = ...</code> and you scan the whole table.</li>
</ul>
<p>A <strong>table format</strong> leaves the data in plain Parquet (or ORC/Avro) and adds the missing record: metadata files that say which files form the table at each version, with statistics per column in every file (min/max, null counts). A new version is committed by one atomic operation, swapping one pointer.</p>
<blockquote>💡 Real world: Iceberg was created at Netflix (2017) because their Hive tables had tens of millions of files and S3 listing alone took minutes. Delta Lake came from Databricks. Hudi came from Uber, built for fast upserts of CDC data into the lake.</blockquote>
<p>How can swapping one pointer be enough? Let's follow it in Iceberg.</p>`,
        he: `<p>ה-data lake הקלאסי, בסגנון Hive, היה אוסף של נתיבים כמו <code>s3://lake/events/dt=2026-11-14/part-0001.parquet</code>, ו-metastore שהכיר רק את תיקיות ה-partitions. אף אחד לא רשם אילו קבצים שייכים לטבלה. רוב הבעיות שלו נובעות מזה:</p>
<ul>
<li><strong>אין אטומיות:</strong> job שכותב 200 קבצים ונכשל בקובץ 120 משאיר partition חצי כתוב, והקוראים מתשאלים אותו בשמחה.</li>
<li><strong>אין isolation:</strong> מי שעושה list לתיקייה בזמן overwrite רואה ערבוב של קבצים ישנים וחדשים.</li>
<li><strong>Planning איטי:</strong> S3 LIST מחזיר 1,000 keys בכל קריאה, ולכן טבלה עם 2M קבצים צריכה 2,000 קריאות LIST רק כדי לתכנן שאילתה.</li>
<li><strong>עדכונים ומחיקות:</strong> משתמש 42 שלנו אומר לשכתב partitions שלמים ידנית.</li>
<li><strong>Schema drift:</strong> עמודה שהשם שלה השתנה, או קבצים שנכתבו עם טיפוסים שונים, שוברים את הקוראים.</li>
<li><strong>ה-partitions דולפים למשתמשים:</strong> שכחת <code>WHERE dt = ...</code> וסרקת את כל הטבלה.</li>
</ul>
<p><strong>Table format</strong> משאיר את הנתונים ב-Parquet רגיל (או ORC/Avro) ומוסיף את הרישום החסר: קבצי metadata שאומרים אילו קבצים מרכיבים את הטבלה בכל גרסה, עם סטטיסטיקות לכל עמודה בכל קובץ (min/max, ספירת nulls). גרסה חדשה נכנסת לתוקף בפעולה אטומית אחת: החלפה של מצביע אחד.</p>
<blockquote>💡 מהשטח: Iceberg נוצר ב-Netflix (2017), כי לטבלאות ה-Hive שלהם היו עשרות מיליוני קבצים ורק ה-listing ב-S3 לקח דקות. Delta Lake הגיע מ-Databricks. Hudi הגיע מ-Uber, ונבנה בשביל upserts מהירים של נתוני CDC לתוך ה-lake.</blockquote>
<p>איך החלפה של מצביע אחד יכולה להספיק? נעקוב אחריה ב-Iceberg.</p>`
      }
    },
    {
      h: { en: "Iceberg: a tree of metadata and one pointer", he: "Iceberg: עץ של metadata ומצביע אחד" },
      body: {
        en: `<p>An Iceberg table is a tree. Read it from the top, and notice that every level points to files that never change after they are written:</p>
<pre>catalog:  db.events -&gt; s3://lake/events/metadata/00042-a1b2.metadata.json
                         |  schema(s) with column IDs, partition spec(s), snapshot list
                         v
           snap-8812 manifest list (Avro)  -- one per snapshot
                         |  manifest path + partition ranges per manifest
                         v
           manifest files (Avro)            -- each lists data/delete files
                         |  path, partition, record count, per-column min/max/nulls
                         v
           data files (Parquet)  +  delete files (position / equality / deletion vectors)</pre>
<p>Only the first line can change: the catalog's pointer to the current <code>metadata.json</code>. A <strong>commit</strong> therefore builds from the bottom up. The writer writes new data files, new manifests, a new manifest list and a new <code>metadata.json</code>. Then it asks the catalog to swap the pointer <em>if it still points to the version I started from</em>. If another writer won, it retries on top of the new version (optimistic concurrency). A reader follows the pointer once and always sees one complete version, called a <strong>snapshot</strong>.</p>
<p>The tree also makes planning cheap. The engine reads the manifest list and a few manifests, skips files by partition ranges and column min/max, and never calls S3 LIST. In SQL it all looks like an ordinary table. Look at the <code>PARTITIONED BY</code> line and at the <code>WHERE</code> under it:</p>
<pre>-- Spark SQL
CREATE TABLE lake.db.events (
  event_id STRING, user_id BIGINT, event_ts TIMESTAMP, type STRING, payload STRING)
USING iceberg
PARTITIONED BY (days(event_ts), bucket(16, user_id));     -- hidden partitioning

SELECT count(*) FROM lake.db.events WHERE event_ts &gt;= '2026-11-13';  -- prunes by day, no dt column needed

-- time travel
SELECT * FROM lake.db.events TIMESTAMP AS OF '2026-11-13 08:00:00';
SELECT * FROM lake.db.events VERSION AS OF 8812;
SELECT snapshot_id, committed_at, operation, summary['added-records'] FROM lake.db.events.snapshots;

-- evolution: metadata-only, no data rewrite
ALTER TABLE lake.db.events ADD COLUMN country STRING;
ALTER TABLE lake.db.events RENAME COLUMN type TO event_type;   -- safe: columns are tracked by ID
ALTER TABLE lake.db.events REPLACE PARTITION FIELD days(event_ts) WITH hours(event_ts);  -- new data only</pre>
<p>The query filters on <code>event_ts</code>, a real column, and Iceberg works out the day by itself. This is <strong>hidden partitioning</strong>: the partition value comes from a transform (<code>days</code>, <code>hours</code>, <code>bucket</code>, <code>truncate</code>), so nobody needs to know the layout. Time travel is simply reading an older snapshot.</p>
<p>The last block changes only metadata. A rename is safe because columns are tracked by ID. The new partitioning applies to new data, while old files keep the old one (<strong>partition evolution</strong>).</p>
<p>And our <code>DELETE</code>? There are two ways to do it. <strong>Copy-on-write</strong> rewrites the affected files, so reads stay fast. <strong>Merge-on-read</strong> writes small delete files, so the write is fast and readers do the merging. Version 3 of the Iceberg spec adds deletion vectors, row lineage and new types (variant, geo).</p>
<p>Everything rests on that one pointer, so who keeps it?</p>`,
        he: `<p>טבלת Iceberg היא עץ. קרא אותו מלמעלה, ושים לב שכל רמה מצביעה על קבצים שלא משתנים אחרי שנכתבו:</p>
<pre>catalog:  db.events -&gt; s3://lake/events/metadata/00042-a1b2.metadata.json
                         |  schema(s) with column IDs, partition spec(s), snapshot list
                         v
           snap-8812 manifest list (Avro)  -- one per snapshot
                         |  manifest path + partition ranges per manifest
                         v
           manifest files (Avro)            -- each lists data/delete files
                         |  path, partition, record count, per-column min/max/nulls
                         v
           data files (Parquet)  +  delete files (position / equality / deletion vectors)</pre>
<p>רק השורה הראשונה יכולה להשתנות: המצביע של ה-catalog ל-<code>metadata.json</code> הנוכחי. לכן <strong>commit</strong> נבנה מלמטה למעלה. הכותב כותב data files חדשים, manifests חדשים, manifest list חדש ו-<code>metadata.json</code> חדש. אחר כך הוא מבקש מה-catalog להחליף את המצביע <em>אם הוא עדיין מצביע על הגרסה שממנה התחלתי</em>. אם כותב אחר ניצח, הוא מנסה שוב מעל הגרסה החדשה (optimistic concurrency). מי שקורא עוקב אחרי המצביע פעם אחת, ותמיד רואה גרסה שלמה אחת, שנקראת <strong>snapshot</strong>.</p>
<p>העץ גם הופך את ה-planning לזול. המנוע קורא את ה-manifest list וכמה manifests, מדלג על קבצים לפי טווחי partitions ולפי min/max של עמודות, ולא קורא ל-S3 LIST אף פעם. ב-SQL הכול נראה כמו טבלה רגילה. הסתכל על השורה <code>PARTITIONED BY</code> ועל ה-<code>WHERE</code> שמתחתיה:</p>
<pre>-- Spark SQL
CREATE TABLE lake.db.events (
  event_id STRING, user_id BIGINT, event_ts TIMESTAMP, type STRING, payload STRING)
USING iceberg
PARTITIONED BY (days(event_ts), bucket(16, user_id));     -- hidden partitioning

SELECT count(*) FROM lake.db.events WHERE event_ts &gt;= '2026-11-13';  -- prunes by day, no dt column needed

-- time travel
SELECT * FROM lake.db.events TIMESTAMP AS OF '2026-11-13 08:00:00';
SELECT * FROM lake.db.events VERSION AS OF 8812;
SELECT snapshot_id, committed_at, operation, summary['added-records'] FROM lake.db.events.snapshots;

-- evolution: metadata-only, no data rewrite
ALTER TABLE lake.db.events ADD COLUMN country STRING;
ALTER TABLE lake.db.events RENAME COLUMN type TO event_type;   -- safe: columns are tracked by ID
ALTER TABLE lake.db.events REPLACE PARTITION FIELD days(event_ts) WITH hours(event_ts);  -- new data only</pre>
<p>השאילתה מסננת לפי <code>event_ts</code>, עמודה אמיתית, ו-Iceberg מבין לבד באיזה יום מדובר. זה <strong>hidden partitioning</strong>: ערך ה-partition מגיע מ-transform (<code>days</code>, <code>hours</code>, <code>bucket</code>, <code>truncate</code>), ולכן אף אחד לא צריך להכיר את המבנה. Time travel הוא פשוט קריאה של snapshot ישן יותר.</p>
<p>הבלוק האחרון משנה רק metadata. שינוי שם של עמודה בטוח, כי העמודות מזוהות לפי ID. החלוקה החדשה חלה על נתונים חדשים, וקבצים ישנים נשארים עם הישנה (<strong>partition evolution</strong>).</p>
<p>ומה עם ה-<code>DELETE</code> שלנו? יש שתי דרכים לבצע אותו. <strong>Copy-on-write</strong> משכתב את הקבצים שהושפעו, ולכן הקריאות נשארות מהירות. <strong>Merge-on-read</strong> כותב delete files קטנים, ולכן הכתיבה מהירה והקוראים הם שממזגים. גרסה 3 של ה-spec של Iceberg מוסיפה deletion vectors, row lineage וטיפוסים חדשים (variant ו-geo).</p>
<p>הכול נשען על המצביע האחד הזה. אז מי שומר אותו?</p>`
      }
    },
    {
      h: { en: "The catalog, and how Delta and Hudi differ", he: "ה-catalog, ובמה Delta ו-Hudi שונים" },
      body: {
        en: `<p>First, the two other formats. They solve the same problem, and the row that separates them is how a commit becomes atomic:</p>
<table>
<tr><th></th><th>Iceberg</th><th>Delta Lake</th><th>Hudi</th></tr>
<tr><td>Metadata</td><td>metadata.json → manifest list → manifests</td><td><code>_delta_log/</code> JSON commit per version + Parquet checkpoint every 10 commits</td><td><code>.hoodie/</code> timeline of instants + metadata table</td></tr>
<tr><td>Commit</td><td>Atomic pointer swap in a catalog</td><td>Atomic "create if not exists" of <code>000…N.json</code> (S3 needs conditional writes or a coordinator)</td><td>Timeline instant + locks for multi-writer</td></tr>
<tr><td>Strength</td><td>Engine-neutral, widest ecosystem, hidden partitioning</td><td>Deep Spark/Databricks integration, liquid clustering, OPTIMIZE/ZORDER</td><td>Streaming upserts, record-level index, MOR tables</td></tr>
</table>
<p>The market has converged on Iceberg as the format for exchange. Delta's <strong>UniForm</strong> writes Iceberg metadata alongside its own, and Apache XTable translates between all three.</p>
<p>In Iceberg, the pointer lives in a <strong>catalog</strong>. It makes the commit atomic, and engines ask it where a table is. These are the ones you'll meet:</p>
<ul>
<li><strong>Hive Metastore:</strong> legacy, and still everywhere.</li>
<li><strong>AWS Glue Data Catalog:</strong> the default on AWS, read by Athena, EMR and Redshift Spectrum. It also exposes an Iceberg REST endpoint.</li>
<li><strong>Iceberg REST catalog:</strong> an open HTTP spec (<code>GET /v1/namespaces/db/tables/events</code>) that lets any engine talk to any catalog. Implementations: Apache Polaris, Nessie (Git-like branches), Gravitino, Lakekeeper, Snowflake Open Catalog, S3 Tables, Glue.</li>
<li><strong>Unity Catalog:</strong> the governance catalog of Databricks (open-sourced 2024), for Delta and Iceberg, with permissions and lineage.</li>
</ul>
<blockquote>⚠️ Production tip: the catalog is also your security boundary. An engine that reads <code>s3://lake/</code> directly skips the permissions and can read uncommitted or deleted files. Prefer credential vending, where the REST catalog hands out short-lived S3 credentials for one table, over broad IAM roles on the bucket.</blockquote>
<p>So commits are safe and cheap. Cheap enough that a streaming job makes one every minute, and that creates the next problem.</p>`,
        he: `<p>קודם, שני הפורמטים האחרים. הם פותרים את אותה בעיה, והשורה שמבדילה ביניהם היא איך commit הופך לאטומי:</p>
<table>
<tr><th></th><th>Iceberg</th><th>Delta Lake</th><th>Hudi</th></tr>
<tr><td>Metadata</td><td>metadata.json → manifest list → manifests</td><td><code>_delta_log/</code> JSON commit לכל גרסה ועוד Parquet checkpoint כל 10 commits</td><td><code>.hoodie/</code> timeline של instants ועוד metadata table</td></tr>
<tr><td>Commit</td><td>החלפה אטומית של מצביע ב-catalog</td><td>יצירה אטומית "רק אם לא קיים" של <code>000…N.json</code> (ב-S3 צריך conditional writes או coordinator)</td><td>Instant ב-timeline ועוד locks לכמה כותבים</td></tr>
<tr><td>חוזקה</td><td>ניטרלי למנועים, האקוסיסטם הכי רחב, hidden partitioning</td><td>אינטגרציה עמוקה עם Spark ו-Databricks, liquid clustering, OPTIMIZE/ZORDER</td><td>Upserts בסטרימינג, record-level index, טבלאות MOR</td></tr>
</table>
<p>השוק התכנס ל-Iceberg בתור הפורמט המשותף. ה-<strong>UniForm</strong> של Delta כותב metadata של Iceberg לצד שלו, ו-Apache XTable מתרגם בין שלושתם.</p>
<p>ב-Iceberg, המצביע יושב ב-<strong>catalog</strong>. הוא הופך את ה-commit לאטומי, והמנועים שואלים אותו איפה נמצאת טבלה. אלה שתפגוש:</p>
<ul>
<li><strong>Hive Metastore:</strong> legacy, ועדיין בכל מקום.</li>
<li><strong>AWS Glue Data Catalog:</strong> ברירת המחדל ב-AWS. ממנו קוראים Athena, EMR ו-Redshift Spectrum, והוא חושף גם endpoint של Iceberg REST.</li>
<li><strong>Iceberg REST catalog:</strong> spec פתוח מעל HTTP (<code>GET /v1/namespaces/db/tables/events</code>) שמאפשר לכל מנוע לדבר עם כל catalog. יש לו מימושים רבים: Apache Polaris, Nessie (branches בסגנון Git), Gravitino, Lakekeeper, Snowflake Open Catalog, S3 Tables וגם Glue.</li>
<li><strong>Unity Catalog:</strong> ה-catalog של Databricks לממשל נתונים (קוד פתוח מ-2024), ל-Delta ול-Iceberg, עם הרשאות ו-lineage.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ה-catalog הוא גם גבול האבטחה שלך. מנוע שקורא את <code>s3://lake/</code> ישירות מדלג על ההרשאות, ויכול לקרוא קבצים שלא עברו commit או שנמחקו. העדף credential vending, שבו ה-REST catalog מחלק credentials קצרי-חיים ל-S3 עבור טבלה אחת, על פני IAM roles רחבים על כל ה-bucket.</blockquote>
<p>אז commits הם בטוחים וזולים. כל כך זולים ש-job של סטרימינג עושה אחד בכל דקה, וזה יוצר את הבעיה הבאה.</p>`
      }
    },
    {
      h: { en: "The nightly bill: small files and compaction", he: "החשבון של כל לילה: קבצים קטנים ו-compaction" },
      body: {
        en: `<p>A streaming writer (Flink, Kafka Connect) commits every 1-5 minutes. Do the math for 48 parallel writers and one commit a minute: 48 × 1,440 min = <strong>~70,000 files a day</strong>, each a few MB. Every file costs an S3 GET (~$0.0004 per 1,000 requests, and ~10-50 ms of latency), a manifest entry, and parsing of a Parquet footer. A query that took 4 s now takes 2 minutes.</p>
<p>The cure is <strong>compaction</strong>: rewriting many small files into files of <strong>128-512 MB</strong>. It is one of four maintenance jobs you schedule daily or hourly. Look for what each call cleans up:</p>
<pre>-- Iceberg maintenance (Spark procedures), typically scheduled daily/hourly
CALL lake.system.rewrite_data_files(
  table =&gt; 'db.events',
  strategy =&gt; 'sort', sort_order =&gt; 'user_id',
  where =&gt; 'event_ts &gt;= current_date - INTERVAL 2 DAYS',
  options =&gt; map('target-file-size-bytes','536870912', 'min-input-files','5'));

CALL lake.system.rewrite_manifests('db.events');
CALL lake.system.expire_snapshots(table =&gt; 'db.events',
  older_than =&gt; TIMESTAMP '2026-11-07 00:00:00', retain_last =&gt; 50);
CALL lake.system.remove_orphan_files(table =&gt; 'db.events', older_than =&gt; TIMESTAMP '2026-11-11 00:00:00');

-- Delta equivalents
OPTIMIZE events WHERE event_date &gt;= current_date() - 2 ZORDER BY (user_id);
VACUUM events RETAIN 168 HOURS;</pre>
<p>The first call merges and sorts the data files of the last two days, and the second does the same for manifests. <strong>Expiring snapshots</strong> is what frees storage: until then, deleted rows are still referenced by old snapshots. It also decides how far back time travel works. The last call removes files that no snapshot references, such as those of a writer that crashed.</p>
<p>Two things to watch. Compaction is also a commit, so it can <strong>conflict</strong> with a streaming writer on the same partitions. Compact partitions that are no longer written (yesterday), or enable <code>partial-progress.enabled</code>. And in merge-on-read tables compaction must also apply the delete files, or reads slow down steadily.</p>
<blockquote>💡 Real world: <strong>Amazon S3 Tables</strong> (GA Dec 2024) are "table buckets" that store Iceberg tables with compaction, snapshot expiry and orphan cleanup built in, plus an Iceberg REST endpoint. Other managed options: Glue automatic compaction, Databricks predictive optimization, Snowflake-managed Iceberg tables.</blockquote>
<p>A table that is looked after can now be opened to everyone who wants to read it.</p>`,
        he: `<p>כותב סטרימינג (Flink, Kafka Connect) עושה commit כל 1-5 דקות. חשב את זה ל-48 כותבים במקביל עם commit אחד בדקה: 48 כפול 1,440 דקות זה <strong>~70,000 קבצים ביום</strong>, כל אחד כמה MB. כל קובץ עולה GET של S3 (~$0.0004 לכל 1,000 בקשות, ועוד ~10-50 ms של latency), רשומה ב-manifest, ו-parsing של footer ב-Parquet. שאילתה שלקחה 4 שניות לוקחת עכשיו 2 דקות.</p>
<p>התרופה היא <strong>compaction</strong>: שכתוב של הרבה קבצים קטנים לקבצים של <strong>128-512 MB</strong>. זו אחת מארבע עבודות תחזוקה שמתזמנים פעם ביום או פעם בשעה. חפש מה כל קריאה מנקה:</p>
<pre>-- Iceberg maintenance (Spark procedures), typically scheduled daily/hourly
CALL lake.system.rewrite_data_files(
  table =&gt; 'db.events',
  strategy =&gt; 'sort', sort_order =&gt; 'user_id',
  where =&gt; 'event_ts &gt;= current_date - INTERVAL 2 DAYS',
  options =&gt; map('target-file-size-bytes','536870912', 'min-input-files','5'));

CALL lake.system.rewrite_manifests('db.events');
CALL lake.system.expire_snapshots(table =&gt; 'db.events',
  older_than =&gt; TIMESTAMP '2026-11-07 00:00:00', retain_last =&gt; 50);
CALL lake.system.remove_orphan_files(table =&gt; 'db.events', older_than =&gt; TIMESTAMP '2026-11-11 00:00:00');

-- Delta equivalents
OPTIMIZE events WHERE event_date &gt;= current_date() - 2 ZORDER BY (user_id);
VACUUM events RETAIN 168 HOURS;</pre>
<p>הקריאה הראשונה ממזגת וממיינת את ה-data files של היומיים האחרונים, והשנייה עושה אותו דבר ל-manifests. <strong>Expire של snapshots</strong> הוא מה שמפנה אחסון: עד אז, snapshots ישנים עדיין מחזיקים את השורות שנמחקו. הוא גם קובע כמה אחורה time travel עובד. הקריאה האחרונה מסירה קבצים שאף snapshot לא מצביע עליהם, למשל של כותב שקרס.</p>
<p>יש שני דברים שכדאי לשים לב אליהם. Compaction הוא גם commit, ולכן הוא יכול <strong>להתנגש</strong> עם כותב סטרימינג על אותם partitions. עשה compaction ל-partitions שכבר לא נכתבים (אתמול), או הפעל <code>partial-progress.enabled</code>. ובטבלאות merge-on-read ה-compaction חייב גם להחיל את ה-delete files, אחרת הקריאות הולכות ומאטות.</p>
<blockquote>💡 מהשטח: <strong>Amazon S3 Tables</strong> (GA בדצמבר 2024) הם "table buckets" ששומרים טבלאות Iceberg עם compaction, expire של snapshots וניקוי orphans מובנים, ועוד endpoint של Iceberg REST. יש עוד אפשרויות מנוהלות: automatic compaction של Glue, predictive optimization של Databricks, וטבלאות Iceberg מנוהלות ב-Snowflake.</blockquote>
<p>טבלה שמטפלים בה אפשר לפתוח לכל מי שרוצה לקרוא אותה.</p>`
      }
    },
    {
      h: { en: "One table, many engines, and user 42", he: "טבלה אחת, הרבה מנועים, ומשתמש 42" },
      body: {
        en: `<p>The point of an open format is that storage and compute are separate. The same Iceberg table can be written by Flink and read by five engines, each for what it does well:</p>
<table>
<tr><th>Engine</th><th>Typical role</th></tr>
<tr><td>Spark</td><td>Heavy ETL, MERGE INTO upserts, maintenance procedures</td></tr>
<tr><td>Flink / Kafka Connect</td><td>Streaming ingestion (CDC → Iceberg upserts)</td></tr>
<tr><td>Trino / Starburst</td><td>Interactive SQL across lake + other databases</td></tr>
<tr><td>Athena</td><td>Serverless SQL on AWS, pay $5 per TB scanned</td></tr>
<tr><td>Snowflake, BigQuery, Redshift</td><td>Warehouse engines reading/writing external Iceberg tables</td></tr>
<tr><td>DuckDB</td><td>Single-node analytics on a laptop or Lambda via the <code>iceberg</code> extension</td></tr>
</table>
<p>Here are two of them on our lake. Spark applies a batch of changes that came from Debezium, and DuckDB reads a table from a laptop:</p>
<pre>-- CDC upsert into Iceberg (Spark), from a staged batch of Debezium changes
MERGE INTO lake.db.customers t
USING (SELECT * FROM staged_changes) s
ON t.id = s.id
WHEN MATCHED AND s.op = 'd' THEN DELETE
WHEN MATCHED THEN UPDATE SET *
WHEN NOT MATCHED AND s.op != 'd' THEN INSERT *;

-- DuckDB
INSTALL iceberg; LOAD iceberg;
SELECT type, count(*) FROM iceberg_scan('s3://lake/events/metadata/00042-a1b2.metadata.json') GROUP BY 1;</pre>
<p><code>MERGE INTO</code> handles deletes, updates and inserts in one commit, so readers see all of them or none. DuckDB needs no cluster at all: it gets a <code>metadata.json</code> and follows the tree from there.</p>
<blockquote>⚠️ Production tip: "supports Iceberg" varies a lot. Some engines only read, some can't apply merge-on-read deletes, some lag a spec version. Check the feature matrix of each engine (v2 deletes, v3 types, writes, REST catalog) before you choose table properties like <code>write.delete.mode=merge-on-read</code>.</blockquote>
<p>Now the legal request is one statement, <code>DELETE FROM lake.db.events WHERE user_id = 42</code>, and the analysts keep working on the old snapshot while it runs. But you are not done yet: the rows still exist in old snapshots until <code>expire_snapshots</code> and the orphan cleanup run. Remember it this way: files never change, one pointer moves, and somebody has to clean up at night. To see where the changes come from, continue to <a href="#/lesson/data-cdc-debezium">CDC with Debezium</a>. To know whether the data in the table is right, continue to <a href="#/lesson/data-quality-observability">data quality</a>.</p>`,
        he: `<p>כל הרעיון של פורמט פתוח הוא שהאחסון והחישוב נפרדים. אותה טבלת Iceberg יכולה להיכתב על ידי Flink ולהיקרא על ידי חמישה מנועים, כל אחד למה שהוא עושה טוב:</p>
<table>
<tr><th>מנוע</th><th>תפקיד טיפוסי</th></tr>
<tr><td>Spark</td><td>ETL כבד, upserts עם MERGE INTO, פרוצדורות תחזוקה</td></tr>
<tr><td>Flink / Kafka Connect</td><td>Ingestion בסטרימינג (CDC ← upserts ל-Iceberg)</td></tr>
<tr><td>Trino / Starburst</td><td>SQL אינטראקטיבי על ה-lake ועל דאטהבייסים אחרים</td></tr>
<tr><td>Athena</td><td>SQL בלי שרתים ב-AWS, משלמים $5 לכל TB שנסרק</td></tr>
<tr><td>Snowflake, BigQuery, Redshift</td><td>מנועי warehouse שקוראים וכותבים טבלאות Iceberg חיצוניות</td></tr>
<tr><td>DuckDB</td><td>אנליטיקה על node אחד, בלפטופ או ב-Lambda, עם ה-extension בשם <code>iceberg</code></td></tr>
</table>
<p>הנה שניים מהם על ה-lake שלנו. Spark מחיל קבוצת שינויים שהגיעה מ-Debezium, ו-DuckDB קורא טבלה מהלפטופ:</p>
<pre>-- CDC upsert into Iceberg (Spark), from a staged batch of Debezium changes
MERGE INTO lake.db.customers t
USING (SELECT * FROM staged_changes) s
ON t.id = s.id
WHEN MATCHED AND s.op = 'd' THEN DELETE
WHEN MATCHED THEN UPDATE SET *
WHEN NOT MATCHED AND s.op != 'd' THEN INSERT *;

-- DuckDB
INSTALL iceberg; LOAD iceberg;
SELECT type, count(*) FROM iceberg_scan('s3://lake/events/metadata/00042-a1b2.metadata.json') GROUP BY 1;</pre>
<p>הפקודה <code>MERGE INTO</code> מטפלת במחיקות, בעדכונים ובהוספות ב-commit אחד, ולכן הקוראים רואים את כולם או אף אחד מהם. DuckDB לא צריך קלאסטר בכלל: הוא מקבל <code>metadata.json</code> וממשיך משם במורד העץ.</p>
<blockquote>⚠️ טיפ לפרודקשן: "תומך ב-Iceberg" יכול להגיד הרבה דברים. יש מנועים שרק קוראים, יש שלא יודעים להחיל deletes של merge-on-read, ויש שמפגרים בגרסת spec. בדוק את טבלת הפיצ'רים של כל מנוע (deletes של v2, טיפוסים של v3, כתיבות, REST catalog) לפני שאתה בוחר table properties כמו <code>write.delete.mode=merge-on-read</code>.</blockquote>
<p>עכשיו הבקשה המשפטית היא פקודה אחת, <code>DELETE FROM lake.db.events WHERE user_id = 42</code>, והאנליסטים ממשיכים לעבוד על ה-snapshot הישן בזמן שהיא רצה. אבל עוד לא סיימת: השורות קיימות ב-snapshots ישנים עד ש-<code>expire_snapshots</code> וניקוי ה-orphans רצים. זכור את זה כך: הקבצים לא משתנים, מצביע אחד זז, ומישהו צריך לנקות בלילה. כדי לראות מאיפה מגיעים השינויים, המשך לשיעור על <a href="#/lesson/data-cdc-debezium">CDC עם Debezium</a>. כדי לדעת אם הנתונים בטבלה נכונים, המשך לשיעור על <a href="#/lesson/data-quality-observability">איכות נתונים</a>.</p>`
      }
    }
  ],
  diagram: "Flink/Connect (writes every 1-5 min) --commit--> Catalog (Glue / REST / Unity)\n                                              | pointer -> metadata.json (v42)\n   Spark / Trino / Athena / Snowflake / DuckDB --read snapshot-->  manifest list -> manifests -> Parquet on S3\n   nightly: rewrite_data_files + expire_snapshots + remove_orphan_files",
  handsOn: [
    { cmd: "aws s3 ls s3://lake/events/data/ --recursive --summarize | tail -2", what: { en: "Count objects and total size: average file size below ~32 MB means compaction is overdue.", he: "ספור אובייקטים וגודל כולל: גודל קובץ ממוצע מתחת ל-~32 MB אומר שה-compaction באיחור." } },
    { cmd: "spark-sql -e \"SELECT count(*), avg(file_size_in_bytes)/1048576 AS avg_mb FROM lake.db.events.files\"", what: { en: "Iceberg metadata tables (files, snapshots, manifests, history) let you inspect the table with plain SQL.", he: "ה-metadata tables של Iceberg (files, snapshots, manifests, history) מאפשרים לבדוק את הטבלה עם SQL רגיל." } },
    { cmd: "aws glue get-table --database-name db --name events --query 'Table.Parameters.metadata_location'", what: { en: "See which metadata.json the Glue catalog currently points to.", he: "תראה לאיזה metadata.json ה-catalog של Glue מצביע כרגע." } },
    { cmd: "duckdb -c \"INSTALL iceberg; LOAD iceberg; SELECT count(*) FROM iceberg_scan('s3://lake/events/metadata/00042-a1b2.metadata.json');\"", what: { en: "Query the same table from your laptop with DuckDB, no cluster.", he: "תשאל את אותה טבלה מהלפטופ עם DuckDB, בלי קלאסטר." } }
  ],
  mnemonic: { en: "\"Files are the books, metadata is the library catalog, the catalog pointer is the front desk\" — and someone has to shelve (compact) every night.", he: "\"הקבצים הם הספרים, ה-metadata הוא הקטלוג של הספרייה, והמצביע ב-catalog הוא הדלפק בכניסה\" — ומישהו צריך לסדר את המדפים (compaction) כל לילה." },
  pitfalls: [
    { en: "Streaming into Iceberg without scheduled compaction and snapshot expiry: tens of thousands of tiny files and ever-growing storage.", he: "סטרימינג ל-Iceberg בלי compaction ו-expire של snapshots מתוזמנים: עשרות אלפי קבצים זעירים ואחסון שגדל בלי סוף." },
    { en: "Deleting files with an S3 lifecycle rule or 'aws s3 rm': the metadata still references them and queries fail. Only the table's own maintenance may delete files.", he: "למחוק קבצים עם lifecycle rule של S3 או 'aws s3 rm': ה-metadata עדיין מצביע עליהם והשאילתות נכשלות. רק התחזוקה של הטבלה עצמה רשאית למחוק קבצים." },
    { en: "Over-partitioning (e.g. hours × 1,000 customers): millions of tiny partitions. Partition coarsely and sort/cluster within files.", he: "יותר מדי partitions (למשל שעות × 1,000 לקוחות): מיליוני partitions זעירים. מחלקים גס, וממיינים או עושים clustering בתוך הקבצים." },
    { en: "Assuming GDPR deletes are done after DELETE FROM: old snapshots still hold the rows until expire_snapshots + orphan cleanup run.", he: "להניח שמחיקת GDPR הסתיימה אחרי DELETE FROM: snapshots ישנים עדיין מחזיקים את השורות עד ש-expire_snapshots וניקוי orphans רצים." }
  ],
  interview: [
    { q: { en: "How does Iceberg give ACID on S3, which has no transactions?", he: "איך Iceberg נותן ACID על S3, שאין בו טרנזקציות?" },
      a: { en: "Data and metadata files are immutable and written first; the only mutable thing is the catalog's pointer to the current metadata.json, swapped with compare-and-swap. Readers resolve the pointer once and read an immutable snapshot (isolation); a failed writer leaves only orphan files (atomicity); conflicting writers retry (optimistic concurrency).", he: "קבצי ה-data וה-metadata הם immutable ונכתבים קודם; הדבר היחיד שמשתנה הוא המצביע ב-catalog ל-metadata.json הנוכחי, שמוחלף ב-compare-and-swap. קוראים מפענחים את המצביע פעם אחת וקוראים snapshot שלא משתנה (isolation); כותב שנכשל משאיר רק orphan files (אטומיות); כותבים מתנגשים מנסים שוב (optimistic concurrency)." } },
    { q: { en: "Queries on a streaming-fed Iceberg table got 20× slower over a month. Diagnose.", he: "שאילתות על טבלת Iceberg שמוזנת מסטרימינג נהיו איטיות פי 20 במשך חודש. אבחן." },
      a: { en: "Check the files metadata table: file count and average size (small files), number of manifests, and delete files for MOR tables. Fix with rewrite_data_files (target 512 MB, sorted), rewrite_manifests, expire_snapshots, and schedule them; tune the writer's commit interval.", he: "בודקים את ה-metadata table בשם files: מספר הקבצים והגודל הממוצע (קבצים קטנים), מספר ה-manifests, ו-delete files בטבלאות MOR. מתקנים עם rewrite_data_files (יעד 512 MB, ממוין), rewrite_manifests ו-expire_snapshots, ומתזמנים אותם; מכווננים את ה-commit interval של הכותב." } }
  ],
  quiz: [
    { q: { en: "What makes an Iceberg commit atomic?", he: "מה הופך commit של Iceberg לאטומי?" },
      options: [ { en: "S3 multi-object transactions", he: "טרנזקציות של כמה אובייקטים ב-S3" }, { en: "A compare-and-swap of the table's metadata pointer in the catalog", he: "Compare-and-swap של מצביע ה-metadata של הטבלה ב-catalog" }, { en: "Writing all files into one Parquet file", he: "כתיבת כל הקבצים לקובץ Parquet אחד" }, { en: "A distributed lock held for the whole query", he: "Lock מבוזר שמוחזק לאורך כל השאילתה" } ],
      answer: 1,
      explain: { en: "Everything else is immutable and written beforehand; one atomic pointer swap publishes the new snapshot.", he: "כל השאר immutable ונכתב מראש; החלפה אטומית אחת של מצביע מפרסמת את ה-snapshot החדש." } },
    { q: { en: "With hidden partitioning on days(event_ts), how should users filter?", he: "עם hidden partitioning על days(event_ts), איך משתמשים צריכים לסנן?" },
      options: [ { en: "WHERE event_ts_day = '2026-11-14'", he: "WHERE event_ts_day = '2026-11-14'" }, { en: "WHERE event_ts >= '2026-11-14' — Iceberg derives the partition", he: "WHERE event_ts >= '2026-11-14' — Iceberg גוזר את ה-partition" }, { en: "They must list S3 folders first", he: "הם חייבים לעשות list לתיקיות ב-S3 קודם" }, { en: "Partition filters aren't possible", he: "אי אפשר לסנן לפי partitions" } ],
      answer: 1,
      explain: { en: "The partition value is a transform of a real column, so a filter on the real column is enough for pruning.", he: "ערך ה-partition הוא transform של עמודה אמיתית, אז סינון על העמודה האמיתית מספיק ל-pruning." } },
    { q: { en: "Storage keeps growing even though you delete old rows every day. Most likely cause?", he: "האחסון ממשיך לגדול למרות שאתה מוחק שורות ישנות כל יום. מה הסיבה הכי סבירה?" },
      options: [ { en: "Parquet compression is off", he: "הדחיסה של Parquet כבויה" }, { en: "Snapshots are never expired, so old files are still referenced", he: "אף פעם לא עושים expire ל-snapshots, אז קבצים ישנים עדיין מוחזקים" }, { en: "Too few partitions", he: "מעט מדי partitions" }, { en: "The catalog is Glue", he: "ה-catalog הוא Glue" } ],
      answer: 1,
      explain: { en: "A DELETE creates a new snapshot; the old files remain for time travel until expire_snapshots removes them.", he: "DELETE יוצר snapshot חדש; הקבצים הישנים נשארים בשביל time travel עד ש-expire_snapshots מסיר אותם." } },
    { q: { en: "Which file size should compaction target for analytic scans?", he: "לאיזה גודל קובץ ה-compaction צריך לכוון בשביל סריקות אנליטיות?" },
      options: [ { en: "~1 MB", he: "~1 MB" }, { en: "~8 MB", he: "~8 MB" }, { en: "~128-512 MB", he: "~128-512 MB" }, { en: "~50 GB", he: "~50 GB" } ],
      answer: 2,
      explain: { en: "Large enough to amortize per-file overhead (requests, footers, manifest entries), small enough for parallelism and pruning.", he: "גדול מספיק כדי לפזר את התקורה לכל קובץ (בקשות, footers, רשומות ב-manifest), וקטן מספיק בשביל מקביליות ו-pruning." } }
  ],
  related: ["pr-big-data", "db-olap-columnar", "data-cdc-debezium", "data-stream-processing", "data-quality-observability"]
});

INFRA.lessons.push({
  id: "data-contracts-schema-registry",
  track: "data",
  order: 43,
  icon: "📜",
  level: 2,
  minutes: 15,
  title: { en: "Data Contracts & Schema Registry", he: "Data Contracts ו-Schema Registry" },
  tldr: {
    en: "Events are a public API: a schema registry stores every version of every topic's schema and rejects incompatible changes at produce time, and a data contract adds what schemas can't say — owner, meaning, SLAs and quality rules — enforced in CI before the change ships.",
    he: "Events הם API ציבורי: schema registry שומר כל גרסה של הסכמה של כל topic ודוחה שינויים לא תואמים בזמן ה-produce, ו-data contract מוסיף את מה שסכמה לא יודעת להגיד — בעלים, משמעות, SLAs וכללי איכות — ונאכף ב-CI לפני שהשינוי יוצא."
  },
  intro: {
    en: `<p>Monday morning. The revenue dashboard shows a hundred times last week's income, and nobody is celebrating. On Friday the payments team started sending <code>amount</code> in cents instead of whole units. Their tests passed, the deploy was green, and the field is still a number. The analytics team found out from the CEO.</p>
<p>An event that other teams read is a public API, even if nobody called it that. In this lesson we'll build its protection in three layers: a schema in a registry, which rejects changes that readers can't decode; a contract, which says what the numbers mean and who owns them; and a CI check, which stops the change before it ships.</p>`,
    he: `<p>יום ראשון בבוקר. ה-dashboard של ההכנסות מראה פי מאה מהשבוע שעבר, ואף אחד לא חוגג. ביום חמישי צוות התשלומים התחיל לשלוח את <code>amount</code> באגורות במקום בשקלים. הטסטים שלהם עברו, ה-deploy היה ירוק, והשדה הוא עדיין מספר. צוות האנליטיקה גילה את זה מהמנכ"ל.</p>
<p>event שצוותים אחרים קוראים הוא API ציבורי, גם אם אף אחד לא קרא לו ככה. בשיעור הזה נבנה לו הגנה בשלוש שכבות: סכמה ב-registry, שדוחה שינויים שהקוראים לא יכולים לפענח; contract, שאומר מה המספרים אומרים ומי הבעלים שלהם; ובדיקת CI, שעוצרת את השינוי לפני שהוא יוצא.</p>`
  },
  analogy: {
    en: "A power socket standard. The registry is the standards office: you may add a new socket shape only if every existing plug still fits (compatibility). The data contract is the label on the wall: who installed it, 230 V not 110 V, and which electrician to call when it sparks. Without either, every appliance manufacturer finds out about a change when their product catches fire.",
    he: "תקן של שקע חשמל. ה-registry הוא מכון התקנים: מותר להוסיף צורת שקע חדשה רק אם כל תקע קיים עדיין נכנס (compatibility). ה-data contract הוא המדבקה על הקיר: מי התקין, 230 V ולא 110 V, ולאיזה חשמלאי להתקשר כשיש ניצוצות. בלי שניהם, כל יצרן מכשירים מגלה על שינוי כשהמוצר שלו עולה באש."
  },
  sections: [
    {
      h: { en: "The schema, and where a message keeps it", he: "הסכמה, ואיפה ההודעה שומרת אותה" },
      body: {
        en: `<p>A <strong>schema</strong> lists the fields of an event and their types. Three formats are common, and the main difference is how a reader knows which field is which. Look at the "Encoding" row:</p>
<table>
<tr><th></th><th>Avro</th><th>Protobuf</th><th>JSON Schema</th></tr>
<tr><td>Encoding</td><td>Binary, no field names; reader needs the writer's schema</td><td>Binary, fields identified by number tags</td><td>Plain JSON text</td></tr>
<tr><td>Size (typical event)</td><td>~40-60% of JSON</td><td>~40-60% of JSON</td><td>100%</td></tr>
<tr><td>Evolution</td><td>Defaults + resolution rules between writer/reader schemas</td><td>Never reuse tag numbers; unknown fields ignored</td><td>Weakest: <code>additionalProperties</code> makes rules tricky</td></tr>
<tr><td>Sweet spot</td><td>Kafka/CDC (Debezium default with registry), lakes</td><td>Teams already on gRPC, polyglot services</td><td>Low volume, human-readable, browser clients</td></tr>
</table>
<p>We'll use Avro, the usual choice for Kafka. Here is version one of our event. Two details will matter later, the <code>default</code> values and the <code>UNKNOWN</code> symbol:</p>
<pre>{
  "type": "record", "name": "OrderPaid", "namespace": "com.shop.orders",
  "fields": [
    {"name": "order_id",    "type": "string"},
    {"name": "amount_cents","type": "long"},
    {"name": "currency",    "type": {"type": "enum", "name": "Currency",
                                     "symbols": ["ILS","USD","EUR","UNKNOWN"], "default": "UNKNOWN"}},
    {"name": "coupon",      "type": ["null","string"], "default": null},
    {"name": "paid_at",     "type": {"type": "long", "logicalType": "timestamp-millis"}}
  ]
}</pre>
<p>Avro messages carry no field names, so the reader needs the schema they were written with. Sending it with every message would be wasteful. Instead, a <strong>schema registry</strong> stores each version once and gives it an ID. With Confluent-compatible serializers, every Kafka message starts with a 5-byte header: <code>0x00</code> (the magic byte) and a 4-byte <strong>schema ID</strong>. A consumer that meets ID 1187 fetches that schema once, caches it, and decodes.</p>
<p>The de facto API is that of Confluent Schema Registry. Apicurio Registry (Red Hat, open source) is compatible with it. AWS Glue Schema Registry has its own serializers and integrates with MSK and Kinesis, and Azure Event Hubs has a registry too. Versions are kept under a <strong>subject</strong>, named by default after the topic (<code>TopicNameStrategy</code>): <code>orders-value</code>, <code>orders-key</code>.</p>
<p>Since the registry sees every new version before it is used, it can also say no. To what, exactly?</p>`,
        he: `<p><strong>סכמה</strong> מפרטת את השדות של event ואת הטיפוסים שלהם. שלושה פורמטים נפוצים, וההבדל העיקרי הוא איך הקורא יודע איזה שדה הוא איזה. הסתכל על השורה "קידוד":</p>
<table>
<tr><th></th><th>Avro</th><th>Protobuf</th><th>JSON Schema</th></tr>
<tr><td>קידוד</td><td>בינארי, בלי שמות שדות; הקורא צריך את הסכמה של הכותב</td><td>בינארי, שדות מזוהים לפי מספרי tag</td><td>טקסט JSON רגיל</td></tr>
<tr><td>גודל (event טיפוסי)</td><td>~40-60% מ-JSON</td><td>~40-60% מ-JSON</td><td>100%</td></tr>
<tr><td>Evolution</td><td>Defaults וכללי resolution בין סכמת הכותב לסכמת הקורא</td><td>אף פעם לא ממחזרים מספרי tag; שדות לא מוכרים מתעלמים מהם</td><td>הכי חלש: <code>additionalProperties</code> מסבך את הכללים</td></tr>
<tr><td>איפה זה מתאים</td><td>Kafka ו-CDC (ברירת המחדל של Debezium עם registry), lakes</td><td>צוותים שכבר על gRPC, סרוויסים בכמה שפות</td><td>Volume נמוך, קריא לבני אדם, לקוחות דפדפן</td></tr>
</table>
<p>אנחנו נשתמש ב-Avro, הבחירה הרגילה ל-Kafka. הנה הגרסה הראשונה של ה-event שלנו. שני פרטים יהיו חשובים בהמשך, ערכי ה-<code>default</code> וה-symbol בשם <code>UNKNOWN</code>:</p>
<pre>{
  "type": "record", "name": "OrderPaid", "namespace": "com.shop.orders",
  "fields": [
    {"name": "order_id",    "type": "string"},
    {"name": "amount_cents","type": "long"},
    {"name": "currency",    "type": {"type": "enum", "name": "Currency",
                                     "symbols": ["ILS","USD","EUR","UNKNOWN"], "default": "UNKNOWN"}},
    {"name": "coupon",      "type": ["null","string"], "default": null},
    {"name": "paid_at",     "type": {"type": "long", "logicalType": "timestamp-millis"}}
  ]
}</pre>
<p>בהודעות של Avro אין שמות שדות, ולכן הקורא צריך את הסכמה שאיתה הן נכתבו. לשלוח אותה עם כל הודעה זה בזבוז. במקום זה, <strong>schema registry</strong> שומר כל גרסה פעם אחת ונותן לה ID. עם serializers תואמי Confluent, כל הודעה ב-Kafka מתחילה ב-header של 5 bytes: <code>0x00</code> (ה-magic byte) ועוד <strong>schema ID</strong> של 4 bytes. צרכן שפוגש את ID 1187 מביא את הסכמה הזאת פעם אחת, שומר אותה ב-cache ומפענח.</p>
<p>ה-API המקובל בפועל הוא של Confluent Schema Registry. Apicurio Registry (של Red Hat, קוד פתוח) תואם לו. ל-AWS Glue Schema Registry יש serializers משלו ואינטגרציה עם MSK ו-Kinesis, וגם ל-Azure Event Hubs יש registry. הגרסאות נשמרות תחת <strong>subject</strong>, ששמו נגזר כברירת מחדל משם ה-topic (<code>TopicNameStrategy</code>): למשל <code>orders-value</code> או <code>orders-key</code>.</p>
<p>ה-registry רואה כל גרסה חדשה לפני שמשתמשים בה, ולכן הוא גם יכול להגיד לא. למה בדיוק?</p>`
      }
    },
    {
      h: { en: "Which changes are safe?", he: "אילו שינויים בטוחים?" },
      body: {
        en: `<p>The question is always who reads what. After a change there are new readers with old messages, and old readers with new messages. The registry's <strong>compatibility mode</strong> says which of the two must work, and that also decides who deploys first:</p>
<table>
<tr><th>Mode</th><th>Guarantee</th><th>Allowed (Avro)</th><th>Deploy order</th></tr>
<tr><td><strong>BACKWARD</strong> (Confluent default)</td><td>New schema can read data written with the previous one</td><td>Delete a field; add a field <em>with a default</em></td><td>Consumers first, then producers</td></tr>
<tr><td><strong>FORWARD</strong></td><td>Old schema can read data written with the new one</td><td>Add a field; delete a field <em>that had a default</em></td><td>Producers first, then consumers</td></tr>
<tr><td><strong>FULL</strong></td><td>Both</td><td>Add or delete only fields with defaults</td><td>Any order</td></tr>
<tr><td><strong>*_TRANSITIVE</strong></td><td>Same, checked against <em>all</em> previous versions, not just the last</td><td></td><td>Needed when consumers replay old data (Kafka retention, lakes)</td></tr>
<tr><td><strong>NONE</strong></td><td>No checks</td><td>Anything</td><td>Don't, outside dev</td></tr>
</table>
<p>The names are easy to mix up, so say them as a sentence: BACKWARD means the new schema can look back at old data. Now test yourself on the <code>OrderPaid</code> schema. Which of these would you approve?</p>
<ul>
<li>✅ Add <code>{"name":"channel","type":["null","string"],"default":null}</code>. Compatible even under FULL.</li>
<li>❌ Add <code>{"name":"channel","type":"string"}</code> without a default. It breaks BACKWARD: the new reader can't fill the field for old records.</li>
<li>❌ Change <code>amount_cents</code> from <code>long</code> to <code>string</code>. It breaks everything. (<code>int</code> to <code>long</code> is a legal Avro promotion and BACKWARD-safe.)</li>
<li>❌ Rename <code>coupon</code> to <code>promo_code</code>. This is a delete and an add. Use an Avro <code>aliases</code> entry, or treat it as breaking.</li>
<li>⚠️ Add the enum symbol <code>GBP</code>. BACKWARD-safe, but old readers fail on it unless the enum has a <code>default</code>. That is why <code>UNKNOWN</code> is there.</li>
</ul>
<p>In Protobuf the field number is the identity, so never change or reuse one. Delete a field with <code>reserved 4; reserved "coupon";</code>.</p>
<p>You don't have to rely on your memory. Set the mode once, and ask the registry about a candidate schema before you register it:</p>
<pre># set FULL_TRANSITIVE for one subject
curl -X PUT -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
  --data '{"compatibility": "FULL_TRANSITIVE"}' http://schema-registry:8081/config/orders-value

# test a candidate schema without registering it
curl -X POST -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
  --data @order-paid-v8.json \\
  'http://schema-registry:8081/compatibility/subjects/orders-value/versions?verbose=true'
{"is_compatible": false, "messages": ["READER_FIELD_MISSING_DEFAULT_VALUE: channel"]}</pre>
<p>The answer names the rule and the field: <code>channel</code> has no default. It's the second example from the list, caught by a machine.</p>
<blockquote>⚠️ Production tip: set <code>auto.register.schemas=false</code> (and <code>use.latest.version=true</code>) on production producers. Otherwise any service can register a new version on its first send, and the registry becomes a log of accidents instead of a gate.</blockquote>
<p>And our Monday bug? <code>amount</code> was a <code>long</code> on Thursday and a <code>long</code> on Friday. Every mode in the table would have let it through.</p>`,
        he: `<p>השאלה היא תמיד מי קורא מה. אחרי שינוי יש קוראים חדשים עם הודעות ישנות, ויש קוראים ישנים עם הודעות חדשות. <strong>מצב ה-compatibility</strong> של ה-registry אומר איזה משני המקרים חייב לעבוד, וזה גם קובע מי עושה deploy קודם:</p>
<table>
<tr><th>מצב</th><th>הבטחה</th><th>מותר (Avro)</th><th>סדר deploy</th></tr>
<tr><td><strong>BACKWARD</strong> (ברירת המחדל ב-Confluent)</td><td>הסכמה החדשה יכולה לקרוא נתונים שנכתבו עם הקודמת</td><td>למחוק שדה; להוסיף שדה <em>עם default</em></td><td>קודם צרכנים, אחר כך producers</td></tr>
<tr><td><strong>FORWARD</strong></td><td>הסכמה הישנה יכולה לקרוא נתונים שנכתבו עם החדשה</td><td>להוסיף שדה; למחוק שדה <em>שהיה לו default</em></td><td>קודם producers, אחר כך צרכנים</td></tr>
<tr><td><strong>FULL</strong></td><td>שניהם</td><td>להוסיף או למחוק רק שדות עם defaults</td><td>בכל סדר</td></tr>
<tr><td><strong>*_TRANSITIVE</strong></td><td>אותו דבר, נבדק מול <em>כל</em> הגרסאות הקודמות, לא רק האחרונה</td><td></td><td>נדרש כשצרכנים מנגנים נתונים ישנים (retention של Kafka, lakes)</td></tr>
<tr><td><strong>NONE</strong></td><td>אין בדיקות</td><td>הכול</td><td>לא, מחוץ ל-dev</td></tr>
</table>
<p>קל להתבלבל בין השמות, אז אמור אותם כמשפט: ב-BACKWARD הסכמה החדשה יודעת להסתכל אחורה, על נתונים ישנים. עכשיו בחן את עצמך על הסכמה <code>OrderPaid</code>. מה מאלה היית מאשר?</p>
<ul>
<li>✅ להוסיף <code>{"name":"channel","type":["null","string"],"default":null}</code>. תואם אפילו ב-FULL.</li>
<li>❌ להוסיף <code>{"name":"channel","type":"string"}</code> בלי default. זה שובר BACKWARD: הקורא החדש לא יכול למלא את השדה ברשומות ישנות.</li>
<li>❌ לשנות את <code>amount_cents</code> מ-<code>long</code> ל-<code>string</code>. זה שובר הכול. (מעבר מ-<code>int</code> ל-<code>long</code> הוא promotion חוקי ב-Avro, ובטוח ל-BACKWARD.)</li>
<li>❌ לשנות את השם <code>coupon</code> ל-<code>promo_code</code>. זו מחיקה ועוד הוספה. השתמש ב-<code>aliases</code> של Avro, או התייחס לזה כשינוי שובר.</li>
<li>⚠️ להוסיף ל-enum את ה-symbol בשם <code>GBP</code>. בטוח ל-BACKWARD, אבל קוראים ישנים נכשלים עליו אם אין ל-enum ערך <code>default</code>. בשביל זה <code>UNKNOWN</code> נמצא שם.</li>
</ul>
<p>ב-Protobuf מספר השדה הוא הזהות שלו, אז אף פעם אל תשנה מספר ואל תמחזר אותו. מוחקים שדה עם <code>reserved 4; reserved "coupon";</code>.</p>
<p>אתה לא חייב לסמוך על הזיכרון. הגדר את המצב פעם אחת, ושאל את ה-registry על סכמה מועמדת לפני שאתה רושם אותה:</p>
<pre># set FULL_TRANSITIVE for one subject
curl -X PUT -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
  --data '{"compatibility": "FULL_TRANSITIVE"}' http://schema-registry:8081/config/orders-value

# test a candidate schema without registering it
curl -X POST -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
  --data @order-paid-v8.json \\
  'http://schema-registry:8081/compatibility/subjects/orders-value/versions?verbose=true'
{"is_compatible": false, "messages": ["READER_FIELD_MISSING_DEFAULT_VALUE: channel"]}</pre>
<p>התשובה נוקבת בכלל ובשדה: ל-<code>channel</code> אין default. זו הדוגמה השנייה מהרשימה, והפעם מכונה תפסה אותה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר <code>auto.register.schemas=false</code> (ו-<code>use.latest.version=true</code>) ב-producers של פרודקשן. אחרת כל סרוויס יכול לרשום גרסה חדשה בשליחה הראשונה שלו, וה-registry הופך ליומן של תאונות במקום לשער.</blockquote>
<p>ומה עם הבאג של יום ראשון? השדה <code>amount</code> היה <code>long</code> ביום רביעי, ו-<code>long</code> גם ביום חמישי. כל מצב בטבלה היה מעביר אותו.</p>`
      }
    },
    {
      h: { en: "Data contracts: what the schema can't say", he: "Data contracts: מה שהסכמה לא יכולה להגיד" },
      body: {
        en: `<p>The schema says <code>amount_cents</code> is a <code>long</code>. It doesn't say that it's in cents, never negative and includes VAT. It doesn't say that the topic belongs to the payments team, or that 99% of events arrive within 60 s. A <strong>data contract</strong> says exactly these things: it is a versioned, machine-readable agreement between a producer and its consumers.</p>
<p>The common format is the Open Data Contract Standard (ODCS). In this example, look for the owner, the meaning of <code>amount_cents</code>, and the SLAs at the end:</p>
<pre># contracts/orders-paid.yaml  (Open Data Contract Standard, lives next to the producer's code)
apiVersion: v3.1.0
kind: DataContract
id: orders.order-paid
version: 2.1.0
status: active
team: { name: team-payments }   # who gets paged
support:
  - { channel: "#payments-oncall", tool: slack }
schema:
  - name: OrderPaid
    physicalName: orders.order-paid.v2     # Kafka topic
    properties:
      - name: amount_cents
        logicalType: integer
        description: "Total incl. VAT, in minor units of currency"
        classification: confidential       # no card numbers, no PII beyond customer_id
        quality:
          - type: sql
            query: "SELECT count(*) FROM \${table} WHERE amount_cents &lt; 0"
            mustBe: 0
      - name: currency
        logicalType: string
        quality:
          - { type: library, metric: invalidValues, arguments: { validValues: [ILS, USD, EUR, UNKNOWN] }, mustBe: 0 }
slaProperties:
  - property: latency           # event time -&gt; available in topic
    value: 60
    unit: s
  - property: retention
    value: 30
    unit: d
  - property: frequency
    value: continuous</pre>
<p>Anyone can now read what the number means, and a tool can check it: the first <code>quality</code> rule counts negative amounts and expects 0. A rule on the expected range, or on the daily average, is what would catch a jump of a hundred times.</p>
<p>The bigger change is <strong>ownership</strong>. The producing team owns the contract, so breaking it is an incident on their side, not a mystery for the analytics team three weeks later. Consumers register their dependency, so the producer knows whom to notify.</p>
<blockquote>💡 Real world: Confluent Schema Registry can store contract metadata and rules next to the schema (<code>metadata</code> and <code>ruleSet</code>, with data-quality rules in CEL such as <code>message.amount_cents &gt;= 0</code>, and migration rules), and the serializers enforce them. Open tooling: ODCS itself (the Bitol project of the Linux Foundation) and the <code>datacontract</code> CLI.</blockquote>
<p>A contract that nobody runs is documentation. The last layer makes it fail a build.</p>`,
        he: `<p>הסכמה אומרת ש-<code>amount_cents</code> הוא <code>long</code>. היא לא אומרת שהוא באגורות, שהוא אף פעם לא שלילי ושהוא כולל מע"מ. היא לא אומרת שה-topic שייך לצוות התשלומים, או ש-99% מה-events מגיעים תוך 60 שניות. <strong>Data contract</strong> אומר בדיוק את הדברים האלה: הוא הסכם עם גרסאות, שמכונה יכולה לקרוא, בין producer לצרכנים שלו.</p>
<p>הפורמט הנפוץ הוא Open Data Contract Standard (בקיצור ODCS). בדוגמה הזאת חפש את הבעלים, את המשמעות של <code>amount_cents</code>, ואת ה-SLAs בסוף:</p>
<pre># contracts/orders-paid.yaml  (Open Data Contract Standard, lives next to the producer's code)
apiVersion: v3.1.0
kind: DataContract
id: orders.order-paid
version: 2.1.0
status: active
team: { name: team-payments }   # who gets paged
support:
  - { channel: "#payments-oncall", tool: slack }
schema:
  - name: OrderPaid
    physicalName: orders.order-paid.v2     # Kafka topic
    properties:
      - name: amount_cents
        logicalType: integer
        description: "Total incl. VAT, in minor units of currency"
        classification: confidential       # no card numbers, no PII beyond customer_id
        quality:
          - type: sql
            query: "SELECT count(*) FROM \${table} WHERE amount_cents &lt; 0"
            mustBe: 0
      - name: currency
        logicalType: string
        quality:
          - { type: library, metric: invalidValues, arguments: { validValues: [ILS, USD, EUR, UNKNOWN] }, mustBe: 0 }
slaProperties:
  - property: latency           # event time -&gt; available in topic
    value: 60
    unit: s
  - property: retention
    value: 30
    unit: d
  - property: frequency
    value: continuous</pre>
<p>עכשיו כל אחד יכול לקרוא מה המספר אומר, וכלי יכול לבדוק את זה: כלל ה-<code>quality</code> הראשון סופר סכומים שליליים ומצפה ל-0. כלל על הטווח הצפוי, או על הממוצע היומי, הוא מה שהיה תופס קפיצה של פי מאה.</p>
<p>השינוי הגדול יותר הוא <strong>ownership</strong>. הצוות שמייצר הוא הבעלים של ה-contract, ולכן לשבור אותו זה אינסידנט אצלו, ולא תעלומה של צוות האנליטיקה שלושה שבועות אחר כך. הצרכנים רושמים את התלות שלהם, כדי שה-producer יידע את מי לעדכן.</p>
<blockquote>💡 מהשטח: Confluent Schema Registry יכול לשמור metadata וכללים של contract לצד הסכמה (<code>metadata</code> ו-<code>ruleSet</code>, עם כללי data quality ב-CEL כמו <code>message.amount_cents &gt;= 0</code>, וכללי migration), וה-serializers אוכפים אותם. כלים פתוחים: ODCS עצמו (פרויקט Bitol של Linux Foundation) וה-CLI בשם <code>datacontract</code>.</blockquote>
<p>contract שאף אחד לא מריץ הוא תיעוד. השכבה האחרונה גורמת לו להפיל build.</p>`
      }
    },
    {
      h: { en: "Stopping the change in the pull request", he: "לעצור את השינוי כבר ב-pull request" },
      body: {
        en: `<p>When the registry rejects a schema at produce time, the deploy is already live and producing fails. That is a last line of defense. The better place is the pull request: one that changes a schema, or runs a DB migration on a table with CDC, must fail CI. This workflow has two checks, one per layer:</p>
<pre># .github/workflows/contracts.yml
name: data-contracts
on: [pull_request]
jobs:
  compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 0 }     # we need main to compare with
      - name: Schema compatibility vs production registry
        run: |
          for f in schemas/*.avsc; do
            subject="$(basename "$f" .avsc)-value"
            jq -n --rawfile s "$f" '{schema: $s}' &gt; /tmp/req.json
            curl -sf -u "$SR_KEY:$SR_SECRET" -X POST \\
              -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
              --data @/tmp/req.json \\
              "$SR_URL/compatibility/subjects/$subject/versions" \\
              | jq -e '.is_compatible' || { echo "BREAKING: $f"; exit 1; }
          done
      - name: Contract lint + breaking-change check
        run: |
          pip install datacontract-cli
          datacontract lint contracts/orders-paid.yaml
          git show origin/main:contracts/orders-paid.yaml &gt; /tmp/old.yaml
          datacontract breaking /tmp/old.yaml contracts/orders-paid.yaml</pre>
<p>The first step sends every schema in the PR to the production registry, which answers by the compatibility mode of the subject. The second compares the contract in the PR with the one on <code>main</code>. For Protobuf, <code>buf breaking --against '.git#branch=main'</code> does the same job. Register schemas from CI as well: the pipeline is the only identity allowed to write.</p>
<p>Sometimes you <strong>really must break</strong>, for example to change the unit of a field. Then don't change the topic, replace it. Create one with a new major version (<code>orders.order-paid.v2</code>) and publish to both, or bridge v1 → v2 with a small stream job. Move the consumers one by one, using the list in the contract. When the v1 consumer groups have zero lag and stay idle, set a sunset date and delete v1. It's the same expand → migrate → contract rhythm as a database migration.</p>
<blockquote>⚠️ Production tip: never "fix" a bad schema by deleting its version from the registry. Messages already in Kafka still carry that schema ID, and consumers that fetch it later will fail to deserialize. Soft-delete only, and only when no data references it.</blockquote>
<p>Replay that Friday with all three layers. The registry stays silent, because the type didn't change. But the contract says which unit the field is in, so the change needs a new version, and the PR is where payments and analytics talk about it. Remember the split: the schema protects decoding, the contract protects meaning, and CI makes both of them real. Next, see how to catch the bad data that still gets through in <a href="#/lesson/data-quality-observability">data quality</a>, and how the same rhythm works on tables in <a href="#/lesson/staff-zero-downtime-migrations">zero-downtime migrations</a>.</p>`,
        he: `<p>כשה-registry דוחה סכמה בזמן produce, ה-deploy כבר חי וה-produce נכשל. זה קו ההגנה האחרון. המקום הטוב יותר הוא ה-pull request: כל PR שמשנה סכמה, או מריץ מיגרציה של DB על טבלה עם CDC, חייב להיכשל ב-CI. ב-workflow הזה יש שתי בדיקות, אחת לכל שכבה:</p>
<pre># .github/workflows/contracts.yml
name: data-contracts
on: [pull_request]
jobs:
  compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 0 }     # we need main to compare with
      - name: Schema compatibility vs production registry
        run: |
          for f in schemas/*.avsc; do
            subject="$(basename "$f" .avsc)-value"
            jq -n --rawfile s "$f" '{schema: $s}' &gt; /tmp/req.json
            curl -sf -u "$SR_KEY:$SR_SECRET" -X POST \\
              -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
              --data @/tmp/req.json \\
              "$SR_URL/compatibility/subjects/$subject/versions" \\
              | jq -e '.is_compatible' || { echo "BREAKING: $f"; exit 1; }
          done
      - name: Contract lint + breaking-change check
        run: |
          pip install datacontract-cli
          datacontract lint contracts/orders-paid.yaml
          git show origin/main:contracts/orders-paid.yaml &gt; /tmp/old.yaml
          datacontract breaking /tmp/old.yaml contracts/orders-paid.yaml</pre>
<p>הצעד הראשון שולח כל סכמה ב-PR ל-registry של פרודקשן, שעונה לפי מצב ה-compatibility של ה-subject. השני משווה את ה-contract שב-PR לזה שעל <code>main</code>. ב-Protobuf, הפקודה <code>buf breaking --against '.git#branch=main'</code> עושה את אותה עבודה. גם את הסכמות רושמים מה-CI: ה-pipeline הוא הזהות היחידה שמורשית לכתוב.</p>
<p>לפעמים <strong>באמת חייבים לשבור</strong>, למשל כדי להחליף יחידה של שדה. אז לא משנים את ה-topic, מחליפים אותו. צור topic עם major version חדש (<code>orders.order-paid.v2</code>) ופרסם לשניהם, או גשר מ-v1 אל v2 עם stream job קטן. העבר את הצרכנים אחד-אחד, לפי הרשימה ב-contract. כשה-lag של ה-consumer groups על v1 הוא אפס והן נשארות בלי פעילות, קבע תאריך sunset ומחק את v1. זה אותו קצב של expand ← migrate ← contract כמו במיגרציה של דאטהבייס.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל "תתקן" סכמה גרועה על ידי מחיקת הגרסה שלה מה-registry. הודעות שכבר נמצאות ב-Kafka עדיין נושאות את ה-schema ID הזה, וצרכנים שיביאו אותו מאוחר יותר ייכשלו ב-deserialization. רק soft-delete, ורק כשאין נתונים שמפנים אליו.</blockquote>
<p>נריץ שוב את אותו יום חמישי עם שלוש השכבות. ה-registry שותק, כי הטיפוס לא השתנה. אבל ה-contract אומר באיזו יחידה השדה, ולכן השינוי צריך גרסה חדשה, וה-PR הוא המקום שבו התשלומים והאנליטיקה מדברים עליו. זכור את החלוקה: הסכמה שומרת על הפענוח, ה-contract שומר על המשמעות, וה-CI הופך את שניהם לאמיתיים. מכאן, ראה איך תופסים נתונים גרועים שעברו בכל זאת בשיעור על <a href="#/lesson/data-quality-observability">איכות נתונים</a>, ואיך אותו קצב עובד על טבלאות בשיעור על <a href="#/lesson/staff-zero-downtime-migrations">מיגרציות בלי downtime</a>.</p>`
      }
    }
  ],
  diagram: "PR (schema / migration / contract) --CI--> compat check vs registry + datacontract breaking\n        | merge\n        v\nCI registers schema v8 --> Schema Registry (orders-value, FULL_TRANSITIVE)\nproducer (auto.register=false) --[0x00|id=1187|avro bytes]--> Kafka --> consumer fetches id 1187 (cached)",
  handsOn: [
    { cmd: "curl -s http://schema-registry:8081/subjects/orders-value/versions", what: { en: "List all registered versions of a subject.", he: "רשימת כל הגרסאות הרשומות של subject." } },
    { cmd: "curl -s http://schema-registry:8081/config/orders-value?defaultToGlobal=true", what: { en: "See the effective compatibility mode for the subject.", he: "תראה את מצב ה-compatibility שבפועל חל על ה-subject." } },
    { cmd: "kcat -b kafka:9092 -t orders -C -c 1 -f '%s' | head -c 5 | xxd", what: { en: "Look at the 5-byte header: magic byte 00 + 4-byte schema ID.", he: "תסתכל על ה-header של 5 bytes: magic byte 00 ועוד schema ID של 4 bytes." } },
    { cmd: "buf breaking proto --against '.git#branch=main'", what: { en: "Protobuf breaking-change check in CI (field numbers, types, removed fields).", he: "בדיקת breaking changes ל-Protobuf ב-CI (מספרי שדות, טיפוסים, שדות שנמחקו)." } }
  ],
  mnemonic: { en: "\"BACKWARD = new reads old, so upgrade readers first; FORWARD = old reads new, so upgrade writers first.\" And: defaults on everything.", he: "\"BACKWARD = החדש קורא את הישן, אז קודם משדרגים קוראים; FORWARD = הישן קורא את החדש, אז קודם משדרגים כותבים.\" ועוד: defaults על הכול." },
  pitfalls: [
    { en: "auto.register.schemas=true in production: the first deploy of a buggy producer registers the breaking schema itself.", he: "auto.register.schemas=true בפרודקשן: ה-deploy הראשון של producer עם באג רושם בעצמו את הסכמה השוברת." },
    { en: "Using BACKWARD (non-transitive) on topics that are replayed from the beginning: v3 is compatible with v2 but not with v1 data still in the topic or lake.", he: "להשתמש ב-BACKWARD (לא transitive) על topics שמנגנים מההתחלה: v3 תואם ל-v2 אבל לא לנתונים של v1 שעדיין ב-topic או ב-lake." },
    { en: "Treating CDC topics as internal: a DB column rename becomes a breaking change for every consumer of the raw table topic. Put CDC tables under the same contract checks or publish via an outbox.", he: "להתייחס ל-CDC topics כפנימיים: rename של עמודה ב-DB הופך ל-breaking change לכל צרכן של ה-topic של הטבלה הגולמית. שים טבלאות CDC תחת אותן בדיקות contract או פרסם דרך outbox." },
    { en: "Semantic changes that pass every schema check: switching amount from shekels to agorot keeps the type long. Only contracts with semantics + quality rules catch this.", he: "שינויים סמנטיים שעוברים כל בדיקת סכמה: מעבר של amount משקלים לאגורות משאיר את הטיפוס long. רק contracts עם סמנטיקה וכללי איכות תופסים את זה." }
  ],
  interview: [
    { q: { en: "A team wants to add a required field to an event. How do you roll it out?", he: "צוות רוצה להוסיף שדה חובה ל-event. איך מגלגלים את זה?" },
      a: { en: "Add it as optional with a default (compatible under FULL), deploy producers to populate it, verify via a contract quality check that ~100% of new events have it, then move consumers to rely on it. If it truly must be non-null for old data too, that's a new major version topic with a backfill.", he: "מוסיפים אותו כאופציונלי עם default (תואם ב-FULL), עושים deploy ל-producers שימלאו אותו, מוודאים עם בדיקת איכות ב-contract שכ-100% מה-events החדשים מכילים אותו, ואז מעבירים את הצרכנים להסתמך עליו. אם הוא באמת חייב להיות non-null גם לנתונים ישנים, זה topic חדש עם major version ועם backfill." } },
    { q: { en: "What is in a data contract that is not in a schema?", he: "מה יש ב-data contract שאין בסכמה?" },
      a: { en: "Ownership and on-call contact, semantics (units, meaning, PII classification), quality rules (ranges, uniqueness, valid values), SLAs (freshness/latency, availability, retention), versioning and deprecation policy, and the list of consumers.", he: "בעלות ואיש קשר ב-on-call, סמנטיקה (יחידות, משמעות, סיווג PII), כללי איכות (טווחים, ייחודיות, ערכים מותרים), SLAs (freshness או latency, זמינות, retention), מדיניות גרסאות ו-deprecation, ורשימת הצרכנים." } }
  ],
  quiz: [
    { q: { en: "Under BACKWARD compatibility, which change is allowed?", he: "תחת BACKWARD compatibility, איזה שינוי מותר?" },
      options: [ { en: "Add a field without a default", he: "להוסיף שדה בלי default" }, { en: "Add a field with a default", he: "להוסיף שדה עם default" }, { en: "Change a field from long to string", he: "לשנות שדה מ-long ל-string" }, { en: "Reuse a deleted field's name with a different type", he: "למחזר שם של שדה שנמחק עם טיפוס אחר" } ],
      answer: 1,
      explain: { en: "The new reader must decode old records; a default lets it fill the missing field.", he: "הקורא החדש חייב לפענח רשומות ישנות; default מאפשר לו למלא את השדה החסר." } },
    { q: { en: "With BACKWARD compatibility, which side do you deploy first?", he: "עם BACKWARD compatibility, איזה צד עושים לו deploy קודם?" },
      options: [ { en: "Producers", he: "Producers" }, { en: "Consumers", he: "צרכנים" }, { en: "Both at the exact same time", he: "שניהם בדיוק באותו רגע" }, { en: "Order doesn't matter", he: "הסדר לא משנה" } ],
      answer: 1,
      explain: { en: "BACKWARD guarantees new readers handle old data, so upgrade consumers first; old producers keep writing data they can read.", he: "BACKWARD מבטיח שקוראים חדשים מטפלים בנתונים ישנים, אז קודם משדרגים צרכנים; producers ישנים ממשיכים לכתוב נתונים שהם יודעים לקרוא." } },
    { q: { en: "What do the first 5 bytes of a Confluent-serialized Kafka message contain?", he: "מה יש ב-5 ה-bytes הראשונים של הודעת Kafka שעברה serialization של Confluent?" },
      options: [ { en: "The full schema JSON", he: "ה-JSON המלא של הסכמה" }, { en: "Magic byte 0 + 4-byte schema ID", he: "Magic byte 0 ועוד schema ID של 4 bytes" }, { en: "Topic name hash", he: "Hash של שם ה-topic" }, { en: "CRC checksum", he: "CRC checksum" } ],
      answer: 1,
      explain: { en: "Consumers look up the schema by ID in the registry and cache it.", he: "הצרכנים מחפשים את הסכמה לפי ה-ID ב-registry ושומרים אותה ב-cache." } },
    { q: { en: "Why add a default symbol (e.g. UNKNOWN) to an Avro enum?", he: "למה להוסיף symbol ברירת מחדל (למשל UNKNOWN) ל-enum של Avro?" },
      options: [ { en: "It makes messages smaller", he: "זה מקטין את ההודעות" }, { en: "So old readers don't fail when producers add new symbols", he: "כדי שקוראים ישנים לא ייכשלו כש-producers מוסיפים symbols חדשים" }, { en: "Avro requires it", he: "Avro מחייב את זה" }, { en: "It enables compaction", he: "זה מאפשר compaction" } ],
      answer: 1,
      explain: { en: "An unknown symbol resolves to the enum default instead of throwing, which keeps adding symbols forward-compatible.", he: "Symbol לא מוכר מתורגם ל-default של ה-enum במקום לזרוק שגיאה, וכך הוספת symbols נשארת forward-compatible." } }
  ],
  related: ["staff-kafka-deep", "data-cdc-debezium", "data-quality-observability", "data-stream-processing", "staff-zero-downtime-migrations"]
});

INFRA.lessons.push({
  id: "data-quality-observability",
  track: "data",
  order: 44,
  icon: "🔬",
  level: 2,
  minutes: 16,
  title: { en: "Data Quality & Pipeline Observability", he: "Data Quality ו-observability ל-pipelines" },
  tldr: {
    en: "Bad data fails silently: the job is green and the dashboard is wrong. Monitor the data itself (freshness, volume, schema, distribution, lineage), test it where it's produced (dbt tests, Soda/GX), make every pipeline idempotent so retries and backfills are safe, and handle bad data like any other incident.",
    he: "נתונים גרועים נכשלים בשקט: ה-job ירוק והדשבורד שגוי. מנטרים את הנתונים עצמם (freshness, volume, schema, distribution, lineage), בודקים אותם במקום שבו הם נוצרים (dbt tests, Soda או GX), הופכים כל pipeline לאידמפוטנטי כדי ש-retries ו-backfills יהיו בטוחים, ומטפלים בנתונים גרועים כמו בכל אינסידנט אחר."
  },
  intro: {
    en: `<p>At 8:40 the CFO opens the revenue dashboard and sees ₪0 for yesterday. You check the pipeline. Every job is green, and the nightly one even finished faster than usual, in 3 minutes. That is the clue: the export it reads was empty, so it quickly replaced yesterday's good table with nothing, and reported success.</p>
<p>Data fails silently, so watching the jobs isn't enough. In this lesson we'll watch the data itself, stop bad rows before they reach a dashboard, build pipelines that can be run again without fear, and go through a bad-data incident step by step.</p>`,
    he: `<p>ב-8:40 ה-CFO פותח את ה-dashboard של ההכנסות ורואה ₪0 לאתמול. אתה בודק את ה-pipeline. כל ה-jobs ירוקים, וה-job הלילי אפילו הסתיים מהר מהרגיל, תוך 3 דקות. זה הרמז: ה-export שהוא קורא היה ריק, אז הוא החליף מהר את הטבלה הטובה של אתמול בכלום, ודיווח על הצלחה.</p>
<p>נתונים נכשלים בשקט, ולכן לא מספיק להסתכל על ה-jobs. בשיעור הזה נסתכל על הנתונים עצמם, נעצור שורות גרועות לפני שהן מגיעות ל-dashboard, נבנה pipelines שאפשר להריץ שוב בלי פחד, ונעבור צעד אחר צעד על אינסידנט של נתונים גרועים.</p>`
  },
  analogy: {
    en: "A water utility doesn't only check that the pumps are running (job succeeded) — it samples the water: is it arriving on time (freshness), the usual volume, the right pipes (schema), clean (distribution), and if it's contaminated, which reservoir did it come from and which neighborhoods drank it (lineage). And it can flush and refill a section without poisoning the rest (idempotent backfill).",
    he: "תאגיד מים לא בודק רק שהמשאבות עובדות (ה-job הצליח) — הוא לוקח דגימות מהמים: האם הם מגיעים בזמן (freshness), בכמות הרגילה, בצינורות הנכונים (schema), נקיים (distribution), ואם יש זיהום, מאיזה מאגר זה הגיע ואילו שכונות שתו (lineage). והוא יכול לשטוף ולמלא מחדש קטע אחד בלי להרעיל את השאר (backfill אידמפוטנטי)."
  },
  sections: [
    {
      h: { en: "Five questions to ask about any table", he: "חמש שאלות על כל טבלה" },
      body: {
        en: `<p>Duration, success, retries and consumer lag tell you how the pipeline is doing. For the data you need five other signals. As you read the table, look for the one that would have caught our empty export:</p>
<table>
<tr><th>Signal</th><th>Question</th><th>Typical check</th></tr>
<tr><td><strong>Freshness</strong></td><td>Is the latest data recent enough?</td><td><code>now() - max(updated_at) &lt; 2h</code></td></tr>
<tr><td><strong>Volume</strong></td><td>Did we get roughly the expected number of rows?</td><td>Today's rows within ±3σ of the same weekday over 4 weeks</td></tr>
<tr><td><strong>Schema</strong></td><td>Did columns/types change?</td><td>Column added/dropped/retyped vs last run or contract</td></tr>
<tr><td><strong>Distribution</strong></td><td>Are the values sane?</td><td>Null rate, % negative, distinct count, mean/percentiles, accepted values</td></tr>
<tr><td><strong>Lineage</strong></td><td>Where did it come from, who consumes it?</td><td>Upstream/downstream graph to find root cause and blast radius</td></tr>
</table>
<p>It's <strong>volume</strong>: zero rows is far outside the usual range. The schema was fine, and freshness might even have looked fine, depending on which timestamp it reads. Each signal sees something the others miss.</p>
<blockquote>💡 Real world: if you add only one check, make it freshness. In most data teams, the majority of "the dashboard is wrong" tickets are really "the data is stale": a late upstream, a stuck slot, a paused DAG. Alert per critical table, with a threshold that comes from the business SLA and not from a guess.</blockquote>
<p>Now let's turn these questions into code that runs on every load.</p>`,
        he: `<p>משך הריצה, הצלחה, retries ו-consumer lag מספרים לך מה מצב ה-pipeline. על הנתונים צריך חמישה סיגנלים אחרים. בזמן שאתה קורא את הטבלה, חפש את זה שהיה תופס את ה-export הריק שלנו:</p>
<table>
<tr><th>סיגנל</th><th>שאלה</th><th>בדיקה טיפוסית</th></tr>
<tr><td><strong>Freshness</strong></td><td>האם הנתונים האחרונים טריים מספיק?</td><td><code>now() - max(updated_at) &lt; 2h</code></td></tr>
<tr><td><strong>Volume</strong></td><td>האם קיבלנו בערך את מספר השורות הצפוי?</td><td>השורות של היום בטווח ±3σ מאותו יום בשבוע ב-4 השבועות האחרונים</td></tr>
<tr><td><strong>Schema</strong></td><td>האם עמודות או טיפוסים השתנו?</td><td>עמודה שנוספה, נמחקה או שינתה טיפוס מול הריצה הקודמת או ה-contract</td></tr>
<tr><td><strong>Distribution</strong></td><td>האם הערכים הגיוניים?</td><td>אחוז nulls, אחוז שליליים, distinct count, ממוצע ו-percentiles, ערכים מותרים</td></tr>
<tr><td><strong>Lineage</strong></td><td>מאיפה זה הגיע, ומי צורך את זה?</td><td>גרף upstream ו-downstream כדי למצוא root cause ו-blast radius</td></tr>
</table>
<p>זה <strong>volume</strong>: אפס שורות זה רחוק מאוד מהטווח הרגיל. הסכמה הייתה תקינה, וגם freshness אולי נראתה תקינה, תלוי איזה timestamp היא קוראת. כל סיגנל רואה משהו שהאחרים מפספסים.</p>
<blockquote>💡 מהשטח: אם אתה מוסיף רק בדיקה אחת, שתהיה freshness. ברוב צוותי הדאטה, רוב הטיקטים של "ה-dashboard שגוי" הם בעצם "הנתונים לא עדכניים": upstream שאיחר, slot תקוע, DAG מושהה. שים alert לכל טבלה קריטית, עם סף שמגיע מה-SLA העסקי ולא מניחוש.</blockquote>
<p>עכשיו נהפוך את השאלות האלה לקוד שרץ בכל טעינה.</p>`
      }
    },
    {
      h: { en: "Tests that stop bad data", he: "בדיקות שעוצרות נתונים גרועים" },
      body: {
        en: `<p>If your transformations run in dbt, the tests live next to the models. This file has a freshness rule on the source, one on the model, and rules per column. Try to match each one to a signal from the table:</p>
<pre># models/marts/schema.yml  (dbt 1.10.5+; older versions have no "arguments:" level)
sources:
  - name: orders_cdc
    config:
      loaded_at_field: _ingested_at
      freshness:
        warn_after:  {count: 1, period: hour}
        error_after: {count: 3, period: hour}
    tables: [{ name: orders }]

models:
  - name: fct_orders
    data_tests:
      - dbt_utils.recency: {arguments: {datepart: hour, field: created_at, interval: 3}}
    columns:
      - name: order_id
        data_tests: [unique, not_null]
      - name: customer_id
        data_tests:
          - relationships: {arguments: {to: ref('dim_customers'), field: customer_id}}
      - name: status
        data_tests:
          - accepted_values: {arguments: {values: [placed, paid, shipped, refunded]}}
      - name: amount_cents
        data_tests:
          - dbt_utils.accepted_range:
              arguments: {min_value: 0}
              config: {severity: error, store_failures: true}</pre>
<p><code>relationships</code> checks that every order has a customer that exists, and <code>accepted_values</code> catches a status nobody told you about. Two commands run it all:</p>
<pre>dbt source freshness            # writes target/sources.json, non-zero exit on error_after
dbt build --select fct_orders+  # run + test the model and everything downstream, in DAG order</pre>
<p>The important part is what <code>dbt build</code> does on failure. When a test with <code>severity: error</code> fails, it skips the models downstream. This is a <strong>circuit breaker</strong>: the bad data stays behind instead of reaching the dashboard. Use <code>warn</code> for soft signals.</p>
<p>Not every table is built by dbt. <strong>Soda</strong> runs checks against a table from outside, and they read almost like English:</p>
<pre># SodaCL checks.yml (Soda Core v3), runnable against Postgres/Snowflake/BigQuery/Spark
checks for fct_orders:
  - freshness(created_at) &lt; 2h
  - row_count between 80000 and 200000
  - missing_count(customer_id) = 0
  - duplicate_count(order_id) = 0
  - invalid_percent(currency) &lt; 0.1%:
      valid values: [ILS, USD, EUR]
  - anomaly detection for row_count</pre>
<p>The <code>row_count</code> line is the one that would have saved our morning. This is the SodaCL language of Soda Core v3. Version 4 organizes the checks as data contracts in YAML, so look at which version you have before you copy.</p>
<p><strong>Great Expectations (GX)</strong> does the same with Python "expectations" (<code>ExpectColumnValuesToNotBeNull</code>, <code>ExpectColumnValuesToBeBetween</code>), grouped into suites, run by checkpoints, with HTML "data docs". Pick one framework. The value is in covering the critical tables, not in the choice of tool.</p>
<p>One line in the Soda file should bother you, though: between 80,000 and 200,000 rows. Who decided that, and will it be true next year?</p>`,
        he: `<p>אם ה-transformations שלך רצות ב-dbt, הבדיקות יושבות ליד המודלים. בקובץ הזה יש כלל freshness על המקור, כלל אחד על המודל, וכללים לכל עמודה. נסה להתאים כל אחד לסיגנל מהטבלה:</p>
<pre># models/marts/schema.yml  (dbt 1.10.5+; older versions have no "arguments:" level)
sources:
  - name: orders_cdc
    config:
      loaded_at_field: _ingested_at
      freshness:
        warn_after:  {count: 1, period: hour}
        error_after: {count: 3, period: hour}
    tables: [{ name: orders }]

models:
  - name: fct_orders
    data_tests:
      - dbt_utils.recency: {arguments: {datepart: hour, field: created_at, interval: 3}}
    columns:
      - name: order_id
        data_tests: [unique, not_null]
      - name: customer_id
        data_tests:
          - relationships: {arguments: {to: ref('dim_customers'), field: customer_id}}
      - name: status
        data_tests:
          - accepted_values: {arguments: {values: [placed, paid, shipped, refunded]}}
      - name: amount_cents
        data_tests:
          - dbt_utils.accepted_range:
              arguments: {min_value: 0}
              config: {severity: error, store_failures: true}</pre>
<p>הבדיקה <code>relationships</code> מוודאת שלכל הזמנה יש לקוח שקיים, ו-<code>accepted_values</code> תופסת סטטוס שאף אחד לא סיפר לך עליו. שתי פקודות מריצות את הכול:</p>
<pre>dbt source freshness            # writes target/sources.json, non-zero exit on error_after
dbt build --select fct_orders+  # run + test the model and everything downstream, in DAG order</pre>
<p>החלק החשוב הוא מה ש-<code>dbt build</code> עושה בכישלון. כשבדיקה עם <code>severity: error</code> נכשלת, הוא מדלג על המודלים שתלויים בה. זה <strong>circuit breaker</strong>: הנתונים הגרועים נשארים מאחור במקום להגיע ל-dashboard. השתמש ב-<code>warn</code> לסיגנלים רכים.</p>
<p>לא כל טבלה נבנית ב-dbt. <strong>Soda</strong> מריץ בדיקות על טבלה מבחוץ, והן נקראות כמעט כמו אנגלית:</p>
<pre># SodaCL checks.yml (Soda Core v3), runnable against Postgres/Snowflake/BigQuery/Spark
checks for fct_orders:
  - freshness(created_at) &lt; 2h
  - row_count between 80000 and 200000
  - missing_count(customer_id) = 0
  - duplicate_count(order_id) = 0
  - invalid_percent(currency) &lt; 0.1%:
      valid values: [ILS, USD, EUR]
  - anomaly detection for row_count</pre>
<p>שורת ה-<code>row_count</code> היא זו שהייתה מצילה לנו את הבוקר. זו השפה SodaCL של Soda Core v3. גרסה 4 מסדרת את הבדיקות כ-data contracts ב-YAML, אז בדוק איזו גרסה יש לך לפני שאתה מעתיק.</p>
<p><strong>Great Expectations (GX)</strong> עושה אותו דבר עם "expectations" ב-Python (<code>ExpectColumnValuesToNotBeNull</code>, <code>ExpectColumnValuesToBeBetween</code>), שמקובצות ל-suites ורצות דרך checkpoints, עם "data docs" ב-HTML. בחר framework אחד. הערך הוא בכיסוי של הטבלאות הקריטיות, לא בבחירת הכלי.</p>
<p>אבל שורה אחת בקובץ של Soda צריכה להפריע לך: בין 80,000 ל-200,000 שורות. מי החליט את זה, והאם זה יהיה נכון גם בשנה הבאה?</p>`
      }
    },
    {
      h: { en: "Thresholds that learn, and a map of who feeds whom", he: "ספים שלומדים, ומפה של מי מזין את מי" },
      body: {
        en: `<p>Fixed thresholds rot. "row_count &gt; 80,000" is wrong on Saturdays, and wrong again after the business doubles. <strong>Anomaly detection</strong> compares today with history, and with the same kind of day:</p>
<pre>-- volume anomaly: today vs the same weekday over the last 4 weeks
WITH daily AS (
  SELECT date_trunc('day', created_at) AS d, count(*) AS n
  FROM fct_orders WHERE created_at &gt;= current_date - 35 GROUP BY 1)
SELECT t.n AS today, avg(h.n) AS baseline, stddev(h.n) AS sd,
       (t.n - avg(h.n)) / nullif(stddev(h.n), 0) AS z
FROM daily t JOIN daily h
  ON extract(dow FROM h.d) = extract(dow FROM t.d) AND h.d &lt; t.d
WHERE t.d = current_date - 1
GROUP BY t.n;      -- alert if |z| &gt; 3</pre>
<p>The join on <code>dow</code> (day of week) is what makes a Saturday compete only with Saturdays. The result <code>z</code> says how many standard deviations we are from the baseline. Managed tools do this for every table automatically, with models that learn the seasonality: Monte Carlo, Bigeye, Elementary for dbt, Soda Cloud, and Databricks data quality monitoring (formerly Lakehouse Monitoring).</p>
<p>An alert says the revenue table is wrong. Now you need to know which upstream broke, and who else is affected. That map is <strong>lineage</strong>, and <strong>OpenLineage</strong> is its open standard. Every job run emits <code>START</code>, <code>COMPLETE</code> or <code>FAIL</code> events that name its inputs and outputs:</p>
<pre>{
  "eventType": "COMPLETE",
  "eventTime": "2026-11-14T03:12:44Z",
  "run": {"runId": "0193a1c2-7d1e-7c4a-9b1f-1d6e2a9b0f11"},
  "job": {"namespace": "airflow-prod", "name": "daily_revenue.build_fct_orders"},
  "inputs":  [{"namespace": "postgres://orders-db:5432", "name": "orders.public.orders"}],
  "outputs": [{"namespace": "snowflake://acme", "name": "ANALYTICS.MARTS.FCT_ORDERS"}],
  "producer": "https://github.com/OpenLineage/OpenLineage/tree/1.24.0/integration/airflow"
}</pre>
<p>One event says little. Join the <code>outputs</code> of every job to the <code>inputs</code> of the next and you get the whole graph, and optional facets take it down to columns. Airflow (<code>apache-airflow-providers-openlineage</code>), Spark, Flink and dbt (<code>dbt-ol</code>) can emit these events. Marquez is the reference backend, and DataHub, OpenMetadata and cloud catalogs can read them.</p>
<p>So we know what broke and where. Fixing it means running yesterday again, and that is safe only if the pipeline was built for it.</p>`,
        he: `<p>ספים קבועים מתיישנים. "row_count &gt; 80,000" שגוי בשבת, ושגוי שוב אחרי שהביזנס מכפיל את עצמו. <strong>זיהוי אנומליות</strong> משווה את היום להיסטוריה, ולאותו סוג של יום:</p>
<pre>-- volume anomaly: today vs the same weekday over the last 4 weeks
WITH daily AS (
  SELECT date_trunc('day', created_at) AS d, count(*) AS n
  FROM fct_orders WHERE created_at &gt;= current_date - 35 GROUP BY 1)
SELECT t.n AS today, avg(h.n) AS baseline, stddev(h.n) AS sd,
       (t.n - avg(h.n)) / nullif(stddev(h.n), 0) AS z
FROM daily t JOIN daily h
  ON extract(dow FROM h.d) = extract(dow FROM t.d) AND h.d &lt; t.d
WHERE t.d = current_date - 1
GROUP BY t.n;      -- alert if |z| &gt; 3</pre>
<p>בזכות ה-join לפי <code>dow</code> (היום בשבוע), שבת מתחרה רק בשבתות. התוצאה <code>z</code> אומרת כמה סטיות תקן אנחנו מה-baseline. כלים מנוהלים עושים את זה לכל טבלה אוטומטית, עם מודלים שלומדים את העונתיות: Monte Carlo, Bigeye, Elementary ל-dbt, Soda Cloud, ו-data quality monitoring של Databricks (לשעבר Lakehouse Monitoring).</p>
<p>ה-alert אומר שטבלת ההכנסות שגויה. עכשיו צריך לדעת איזה upstream נשבר, ומי עוד מושפע. המפה הזאת היא <strong>lineage</strong>, והסטנדרט הפתוח שלה הוא <strong>OpenLineage</strong>. כל ריצה של job שולחת events של <code>START</code>, <code>COMPLETE</code> או <code>FAIL</code> עם שמות ה-inputs וה-outputs שלה:</p>
<pre>{
  "eventType": "COMPLETE",
  "eventTime": "2026-11-14T03:12:44Z",
  "run": {"runId": "0193a1c2-7d1e-7c4a-9b1f-1d6e2a9b0f11"},
  "job": {"namespace": "airflow-prod", "name": "daily_revenue.build_fct_orders"},
  "inputs":  [{"namespace": "postgres://orders-db:5432", "name": "orders.public.orders"}],
  "outputs": [{"namespace": "snowflake://acme", "name": "ANALYTICS.MARTS.FCT_ORDERS"}],
  "producer": "https://github.com/OpenLineage/OpenLineage/tree/1.24.0/integration/airflow"
}</pre>
<p>event אחד לא אומר הרבה. חבר את ה-<code>outputs</code> של כל job ל-<code>inputs</code> של הבא, וקיבלת את הגרף כולו, ו-facets אופציונליים מורידים אותו עד לרמת העמודות. יודעים לשלוח את ה-events האלה Airflow (דרך <code>apache-airflow-providers-openlineage</code>), Spark, Flink ו-dbt (דרך <code>dbt-ol</code>). Marquez הוא ה-backend הרפרנסי, וגם DataHub, OpenMetadata וה-catalogs של העננים יודעים לקרוא אותם.</p>
<p>אז אנחנו יודעים מה נשבר ואיפה. כדי לתקן צריך להריץ שוב את אתמול, וזה בטוח רק אם ה-pipeline נבנה לזה.</p>`
      }
    },
    {
      h: { en: "Pipelines you can safely run again", he: "Pipelines שאפשר להריץ שוב בלי פחד" },
      body: {
        en: `<p>An orchestrator decides what runs when. <strong>Airflow</strong> schedules DAGs of tasks, and with a data-interval schedule each run owns one slice of time. <strong>Dagster</strong> models <em>assets</em> (tables) with partitions, asset checks and freshness policies built in. Both retry failed tasks, and a retry is safe only if the task is <strong>idempotent</strong>: running it twice for the same interval gives the same result.</p>
<p>Look at what this task does before it inserts, and where its dates come from:</p>
<pre># Airflow 2.x/3.x. In 3.x a plain "@daily" gives an empty interval (start == end) by default
@dag(schedule=CronDataIntervalTimetable("0 0 * * *", timezone="UTC"),
     start_date=pendulum.datetime(2026, 1, 1, tz="UTC"),
     catchup=False, max_active_runs=1,
     default_args={"retries": 3, "retry_delay": timedelta(minutes=5),
                   "retry_exponential_backoff": True,
                   "execution_timeout": timedelta(hours=1)})
def daily_revenue():
    @task
    def build(data_interval_start=None, data_interval_end=None):
        # idempotent: replace exactly this interval's partition, never "append what's new"
        run_sql("""
          DELETE FROM fct_revenue WHERE day = %(day)s;
          INSERT INTO fct_revenue
          SELECT %(day)s, sum(amount_cents) FROM orders
          WHERE paid_at &gt;= %(start)s AND paid_at &lt; %(end)s;""",
          day=data_interval_start.date(), start=data_interval_start, end=data_interval_end)
    build()</pre>
<p>It deletes exactly the day it is about to write, so a second run replaces and doesn't add. The dates come from the interval of the run, not from the clock. Note the schedule: Airflow 3 changed what a cron string means, so we ask for data intervals explicitly.</p>
<p>There are other ways to get the same property: <strong>partition overwrite</strong> (<code>INSERT OVERWRITE</code>, Spark's <code>partitionOverwriteMode=dynamic</code>, Iceberg's <code>overwritePartitions()</code>) and <strong>MERGE on a natural key</strong>. What breaks it is appending without dedup, or a query like <code>INSERT ... SELECT WHERE ts &gt; now() - interval '1 day'</code>, whose result depends on when it runs.</p>
<p>With idempotent tasks you can do a <strong>backfill</strong>, a planned re-run of old dates. Go in this order:</p>
<ol>
<li>Prove that the task is idempotent and uses the interval boundaries, not <code>now()</code>.</li>
<li>Write to a side copy first. With Iceberg that is <strong>Write-Audit-Publish</strong> (WAP): write to a branch, run the tests, then fast-forward <code>main</code>. Without it, use a <code>_backfill</code> table that you swap in.</li>
<li>Limit concurrency (<code>max_active_runs</code>, pools). 365 parallel runs will flatten the source DB and the warehouse budget.</li>
<li>Run from oldest to newest, so cumulative tables (SCD2, running totals) stay correct, and then run the downstream models.</li>
<li>Announce it. Dashboards will move, and consumers should know which dates changed.</li>
</ol>
<pre># Airflow 3
airflow backfill create --dag-id daily_revenue --from-date 2026-10-01 --to-date 2026-10-31 --max-active-runs 4
# Airflow 2
airflow dags backfill -s 2026-10-01 -e 2026-10-31 daily_revenue</pre>
<p>One more thing about lateness. Airflow 2's <code>sla=</code> was removed in Airflow 3, and 3.1 introduced <strong>Deadline Alerts</strong>. Many teams alert on the <em>output</em> instead, with a freshness check on the table. It catches every cause, including "the DAG was paused".</p>
<p>We now have every tool we need to go back to the CFO.</p>`,
        he: `<p>Orchestrator מחליט מה רץ ומתי. <strong>Airflow</strong> מתזמן DAGs של tasks, ובתזמון לפי data interval כל ריצה אחראית על פרוסת זמן אחת. <strong>Dagster</strong> ממדל <em>assets</em> (טבלאות) עם partitions, asset checks ו-freshness policies מובנים. שניהם עושים retry ל-task שנכשל, ו-retry בטוח רק אם ה-task <strong>אידמפוטנטי</strong>: להריץ אותו פעמיים על אותו interval נותן אותה תוצאה.</p>
<p>שים לב מה ה-task הזה עושה לפני שהוא מכניס שורות, ומאיפה מגיעים התאריכים שלו:</p>
<pre># Airflow 2.x/3.x. In 3.x a plain "@daily" gives an empty interval (start == end) by default
@dag(schedule=CronDataIntervalTimetable("0 0 * * *", timezone="UTC"),
     start_date=pendulum.datetime(2026, 1, 1, tz="UTC"),
     catchup=False, max_active_runs=1,
     default_args={"retries": 3, "retry_delay": timedelta(minutes=5),
                   "retry_exponential_backoff": True,
                   "execution_timeout": timedelta(hours=1)})
def daily_revenue():
    @task
    def build(data_interval_start=None, data_interval_end=None):
        # idempotent: replace exactly this interval's partition, never "append what's new"
        run_sql("""
          DELETE FROM fct_revenue WHERE day = %(day)s;
          INSERT INTO fct_revenue
          SELECT %(day)s, sum(amount_cents) FROM orders
          WHERE paid_at &gt;= %(start)s AND paid_at &lt; %(end)s;""",
          day=data_interval_start.date(), start=data_interval_start, end=data_interval_end)
    build()</pre>
<p>הוא מוחק בדיוק את היום שהוא עומד לכתוב, ולכן ריצה שנייה מחליפה ולא מוסיפה. התאריכים מגיעים מה-interval של הריצה, לא מהשעון. שים לב גם ל-schedule: ב-Airflow 3 השתנתה המשמעות של מחרוזת cron, ולכן אנחנו מבקשים data intervals במפורש.</p>
<p>יש עוד דרכים לקבל את אותה תכונה: <strong>partition overwrite</strong> (<code>INSERT OVERWRITE</code>, ב-Spark <code>partitionOverwriteMode=dynamic</code>, ב-Iceberg <code>overwritePartitions()</code>) ו-<strong>MERGE לפי natural key</strong>. מה ששובר אותה הוא append בלי dedup, או שאילתה כמו <code>INSERT ... SELECT WHERE ts &gt; now() - interval '1 day'</code>, שהתוצאה שלה תלויה מתי היא רצה.</p>
<p>כשה-tasks אידמפוטנטיים אפשר לעשות <strong>backfill</strong>, הרצה מתוכננת מחדש של תאריכים ישנים. עבוד לפי הסדר הזה:</p>
<ol>
<li>הוכח שה-task אידמפוטנטי ומשתמש בגבולות ה-interval, לא ב-<code>now()</code>.</li>
<li>כתוב קודם לעותק צדדי. ב-Iceberg זה <strong>Write-Audit-Publish</strong> (בקיצור WAP): כותבים ל-branch, מריצים את הבדיקות, ואז עושים fast-forward ל-<code>main</code>. בלי זה, השתמש בטבלת <code>_backfill</code> שמחליפים אליה.</li>
<li>הגבל את המקביליות (<code>max_active_runs</code>, pools). 365 ריצות במקביל ישטחו את ה-DB של המקור ואת התקציב של ה-warehouse.</li>
<li>הרץ מהישן לחדש, כדי שטבלאות מצטברות (SCD2, סכומים רצים) יישארו נכונות, ואז הרץ את המודלים שתלויים בהן.</li>
<li>הודע על זה. dashboards יזוזו, והצרכנים צריכים לדעת אילו תאריכים השתנו.</li>
</ol>
<pre># Airflow 3
airflow backfill create --dag-id daily_revenue --from-date 2026-10-01 --to-date 2026-10-31 --max-active-runs 4
# Airflow 2
airflow dags backfill -s 2026-10-01 -e 2026-10-31 daily_revenue</pre>
<p>עוד דבר אחד על איחורים. ה-<code>sla=</code> של Airflow 2 הוסר ב-Airflow 3, וגרסה 3.1 הציגה <strong>Deadline Alerts</strong>. הרבה צוותים שמים alert דווקא על ה-<em>output</em>, עם בדיקת freshness על הטבלה. זה תופס כל סיבה, כולל "ה-DAG היה מושהה".</p>
<p>עכשיו יש לנו את כל הכלים כדי לחזור ל-CFO.</p>`
      }
    },
    {
      h: { en: "8:40, revenue is zero: running the incident", he: "8:40, ההכנסות אפס: מנהלים את האינסידנט" },
      body: {
        en: `<p>Treat bad data exactly like a production outage, with a severity, an incident commander and a timeline. The order of the steps matters:</p>
<ol>
<li><strong>Detect and declare.</strong> Open an incident channel. The severity depends on who consumes the data: billing, ML features and regulatory reports come before internal dashboards.</li>
<li><strong>Stop the bleeding.</strong> Pause the downstream DAGs and consumers, so bad rows don't spread into features, emails and invoices. Mark the affected dashboards "data under investigation".</li>
<li><strong>Scope it with lineage.</strong> Which tables, which dates, which consumers? Query an older snapshot with time travel to compare good with bad.</li>
<li><strong>Fix the source.</strong> An upstream bug, a schema change, a duplicate replay, a timezone shift. Add the test that would have caught it <em>before</em> you repair.</li>
<li><strong>Repair the data.</strong> Roll back the table (<code>CALL lake.system.rollback_to_snapshot('db.fct_orders', 8790)</code>, Snowflake <code>UNDROP</code> or Time Travel, Delta <code>RESTORE TABLE ... TO VERSION AS OF</code>). Then run an idempotent backfill of the affected intervals, and then everything downstream.</li>
<li><strong>Notify the consumers.</strong> What was wrong, for which dates, and whether they need to pull again. ML models trained on the bad data may need retraining.</li>
<li><strong>Hold a postmortem.</strong> Blameless, with action items: the missing check, the missing contract, the step that wasn't idempotent.</li>
</ol>
<blockquote>⚠️ Production tip: the most expensive incidents are those that reach <em>external</em> systems: emails sent, invoices issued, ad bids placed, ML models deployed. Put the strongest gates (error-severity tests, WAP) right before every system that acts on data, and not only at ingestion.</blockquote>
<p>In our case the steps are short: roll back to the good snapshot, get a full export, run yesterday again, and add a row-count check on the export so an empty one fails the job. The line to remember is that a green job is not good data. To prevent such changes at the source, read <a href="#/lesson/data-contracts-schema-registry">data contracts</a>. To see where the snapshots come from, read <a href="#/lesson/data-lakehouse-formats">lakehouse table formats</a>.</p>`,
        he: `<p>התייחס לנתונים גרועים בדיוק כמו להשבתה בפרודקשן, עם severity, incident commander ו-timeline. סדר הצעדים חשוב:</p>
<ol>
<li><strong>זהה והכרז.</strong> פתח ערוץ אינסידנט. ה-severity תלוי במי שצורך את הנתונים: חיוב, features של ML ודוחות רגולטוריים קודמים ל-dashboards פנימיים.</li>
<li><strong>עצור את הדימום.</strong> השהה את ה-DAGs ואת הצרכנים שבהמשך, כדי ששורות גרועות לא יתפשטו ל-features, למיילים ולחשבוניות. סמן את ה-dashboards המושפעים "נתונים בבדיקה".</li>
<li><strong>מפה את ההיקף עם lineage.</strong> אילו טבלאות, אילו תאריכים, אילו צרכנים? תשאל snapshot ישן יותר עם time travel כדי להשוות טוב מול גרוע.</li>
<li><strong>תקן את המקור.</strong> באג ב-upstream, שינוי סכמה, replay כפול, הזזה של timezone. הוסף את הבדיקה שהייתה תופסת את זה <em>לפני</em> שאתה מתקן את הנתונים.</li>
<li><strong>תקן את הנתונים.</strong> עשה rollback לטבלה (<code>CALL lake.system.rollback_to_snapshot('db.fct_orders', 8790)</code>, ב-Snowflake <code>UNDROP</code> או Time Travel, ב-Delta <code>RESTORE TABLE ... TO VERSION AS OF</code>). אחר כך הרץ backfill אידמפוטנטי של ה-intervals שהושפעו, ואז את כל מה שתלוי בהם.</li>
<li><strong>עדכן את הצרכנים.</strong> מה היה שגוי, באילו תאריכים, והאם הם צריכים למשוך מחדש. מודלים של ML שאומנו על הנתונים הגרועים אולי צריכים אימון מחדש.</li>
<li><strong>קיים postmortem.</strong> כזה שהוא blameless, עם action items: הבדיקה שחסרה, ה-contract שחסר, השלב שלא היה אידמפוטנטי.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: האינסידנטים הכי יקרים הם אלה שמגיעים למערכות <em>חיצוניות</em>: מיילים שנשלחו, חשבוניות שהונפקו, הצעות מחיר לפרסומות, מודלים של ML שעלו. שים את השערים החזקים ביותר (בדיקות עם severity של error, או WAP) ממש לפני כל מערכת שפועלת על נתונים, ולא רק ב-ingestion.</blockquote>
<p>במקרה שלנו הצעדים קצרים: rollback ל-snapshot הטוב, export מלא, הרצה מחדש של אתמול, ובדיקת מספר שורות על ה-export כדי שקובץ ריק יכשיל את ה-job. המשפט שכדאי לזכור הוא ש-job ירוק זה לא נתונים טובים. כדי למנוע שינויים כאלה במקור, המשך לשיעור על <a href="#/lesson/data-contracts-schema-registry">data contracts</a>. כדי לראות מאיפה מגיעים ה-snapshots, המשך לשיעור על <a href="#/lesson/data-lakehouse-formats">table formats ל-lakehouse</a>.</p>`
      }
    }
  ],
  diagram: "sources --CDC/ELT--> staging --dbt build (tests = circuit breaker)--> marts --> dashboards / ML / invoices\n   |                      |                         |\n   +--- OpenLineage events (START/COMPLETE/FAIL, inputs/outputs) ---> lineage graph (Marquez / DataHub)\n   freshness + volume + schema + distribution checks ---> alerts ---> on-call (bad-data incident playbook)",
  handsOn: [
    { cmd: "dbt source freshness && dbt build --select state:modified+ --defer --state prod-artifacts/", what: { en: "Check source freshness, then build and test only changed models and their downstream (slim CI).", he: "בדוק freshness של המקורות, ואז בנה ובדוק רק מודלים שהשתנו ומה שתלוי בהם (slim CI)." } },
    { cmd: "soda scan -d snowflake_prod -c configuration.yml checks/fct_orders.yml", what: { en: "Run SodaCL checks against a production table (Soda Core v3).", he: "הרץ בדיקות SodaCL מול טבלה בפרודקשן (Soda Core v3)." } },
    { cmd: "airflow tasks test daily_revenue build 2026-11-13", what: { en: "Run one task for a given logical date without recording state — run it twice and compare results to prove idempotency.", he: "הרץ task אחד לתאריך לוגי נתון בלי לשמור state — הרץ פעמיים והשווה תוצאות כדי להוכיח אידמפוטנטיות." } },
    { cmd: "spark-sql -e \"SELECT snapshot_id, committed_at, operation, summary['added-records'], summary['deleted-records'] FROM lake.db.fct_orders.snapshots ORDER BY committed_at DESC LIMIT 10\"", what: { en: "Find the snapshot where the bad write landed, before rolling back.", he: "מצא את ה-snapshot שבו נחתה הכתיבה הגרועה, לפני rollback." } }
  ],
  mnemonic: { en: "\"Fresh, Full, Formed, Fair, Followed\" — freshness, volume, schema, distribution, lineage. And: a green job is not good data.", he: "\"טרי, מלא, מבנה, הגיוני, מקור\" — freshness, volume, schema, distribution, lineage. ועוד: job ירוק זה לא נתונים טובים." },
  pitfalls: [
    { en: "Monitoring only job success: an empty upstream file produces a successful run that overwrites good data with nothing.", he: "לנטר רק הצלחה של jobs: קובץ ריק מלמעלה מייצר ריצה מוצלחת שדורסת נתונים טובים בכלום." },
    { en: "Non-idempotent tasks with retries=3: one network blip triples yesterday's revenue.", he: "Tasks לא אידמפוטנטיים עם retries=3: תקלת רשת אחת משלשת את ההכנסות של אתמול." },
    { en: "Using now() instead of data_interval_start/end: backfills compute today's data 365 times.", he: "להשתמש ב-now() במקום ב-data_interval_start/end: ה-backfill מחשב את הנתונים של היום 365 פעמים." },
    { en: "Hundreds of warn-level tests nobody reads: alert fatigue. Few, owned, error-level tests on critical tables beat 2,000 ignored ones.", he: "מאות בדיקות ברמת warn שאף אחד לא קורא: alert fatigue. מעט בדיקות ברמת error עם בעלים על טבלאות קריטיות עדיפות על 2,000 שמתעלמים מהן." }
  ],
  interview: [
    { q: { en: "What does 'idempotent pipeline' mean concretely, and how do you implement it?", he: "מה זה 'pipeline אידמפוטנטי' בפועל, ואיך מממשים את זה?" },
      a: { en: "Re-running a task for the same data interval yields the same final state. Implement with deterministic inputs (interval boundaries, not now()), and outputs that replace rather than append: partition overwrite, MERGE on a natural key, or delete+insert in one transaction; dedupe streams by event id.", he: "להריץ מחדש task על אותו data interval נותן אותו מצב סופי. מממשים עם קלטים דטרמיניסטיים (גבולות ה-interval, לא now()), ו-outputs שמחליפים במקום להוסיף: partition overwrite, MERGE לפי natural key, או delete+insert בטרנזקציה אחת; ובסטרימים עושים dedup לפי event id." } },
    { q: { en: "The finance dashboard shows a 40% drop yesterday. Walk through your response.", he: "הדשבורד של הכספים מראה ירידה של 40% אתמול. תעבור על התגובה שלך." },
      a: { en: "Check freshness first (is yesterday complete?), then volume per source via lineage to find where rows went missing, compare snapshots with time travel. Pause downstream consumers acting on it, fix the cause (late upstream, stuck CDC slot, filter bug), add the missing check, roll back or idempotently backfill the date range, rerun downstream, notify finance with what changed.", he: "קודם בודקים freshness (האם אתמול שלם?), ואז volume לכל מקור דרך ה-lineage כדי למצוא איפה נעלמו שורות, ומשווים snapshots עם time travel. משהים צרכנים למטה שפועלים על זה, מתקנים את הסיבה (upstream שאיחר, CDC slot תקוע, באג בפילטר), מוסיפים את הבדיקה שחסרה, עושים rollback או backfill אידמפוטנטי לטווח התאריכים, מריצים מחדש את מה שלמטה, ומעדכנים את הכספים מה השתנה." } }
  ],
  quiz: [
    { q: { en: "A daily job succeeds but the output table is empty because the upstream export was empty. Which check catches it first?", he: "job יומי מצליח אבל טבלת ה-output ריקה כי ה-export מלמעלה היה ריק. איזו בדיקה תופסת את זה ראשונה?" },
      options: [ { en: "Job success rate", he: "אחוז הצלחה של jobs" }, { en: "Volume check (row count vs baseline)", he: "בדיקת volume (מספר שורות מול baseline)" }, { en: "Schema check", he: "בדיקת סכמה" }, { en: "CPU usage of the worker", he: "צריכת CPU של ה-worker" } ],
      answer: 1,
      explain: { en: "The job ran fine and the schema didn't change; only the row count reveals that nothing arrived.", he: "ה-job רץ בסדר והסכמה לא השתנתה; רק מספר השורות חושף ששום דבר לא הגיע." } },
    { q: { en: "Which task is idempotent?", he: "איזה task הוא אידמפוטנטי?" },
      options: [ { en: "INSERT INTO t SELECT * FROM src WHERE ts > now() - interval '1 day'", he: "INSERT INTO t SELECT * FROM src WHERE ts > now() - interval '1 day'" }, { en: "Append all new files found in the bucket", he: "להוסיף את כל הקבצים החדשים שנמצאו ב-bucket" }, { en: "Overwrite partition day=D with rows where ts is in [D, D+1)", he: "לדרוס את partition day=D עם שורות שבהן ts בטווח [D, D+1)" }, { en: "Increment a counter table by today's count", he: "להגדיל טבלת מונה בספירה של היום" } ],
      answer: 2,
      explain: { en: "It depends only on the interval and replaces its output; running it twice yields the same table.", he: "הוא תלוי רק ב-interval ומחליף את ה-output שלו; להריץ אותו פעמיים נותן אותה טבלה." } },
    { q: { en: "What is OpenLineage?", he: "מה זה OpenLineage?" },
      options: [ { en: "A dashboard tool", he: "כלי דשבורדים" }, { en: "An open standard for job-run events describing inputs and outputs, used to build lineage graphs", he: "סטנדרט פתוח ל-events של ריצות jobs שמתארים inputs ו-outputs, ומשמש לבניית גרפי lineage" }, { en: "A schema registry", he: "Schema registry" }, { en: "An Airflow executor", he: "Executor של Airflow" } ],
      answer: 1,
      explain: { en: "Integrations in Airflow, Spark, Flink and dbt emit START/COMPLETE/FAIL events; backends like Marquez or DataHub build the graph.", he: "אינטגרציות ב-Airflow, Spark, Flink ו-dbt שולחות events של START, COMPLETE ו-FAIL; backends כמו Marquez או DataHub בונים את הגרף." } },
    { q: { en: "In a bad-data incident, what comes right after declaring it?", he: "באינסידנט של נתונים גרועים, מה בא מיד אחרי ההכרזה?" },
      options: [ { en: "Start a full backfill immediately", he: "להתחיל backfill מלא מיד" }, { en: "Pause downstream consumers so bad data stops spreading", he: "להשהות צרכנים למטה כדי שהנתונים הגרועים יפסיקו להתפשט" }, { en: "Write the postmortem", he: "לכתוב את ה-postmortem" }, { en: "Delete the table", he: "למחוק את הטבלה" } ],
      answer: 1,
      explain: { en: "Stop the bleeding first; backfilling before the cause is fixed just reproduces the bad data.", he: "קודם עוצרים את הדימום; backfill לפני שהסיבה תוקנה רק משחזר את הנתונים הגרועים." } }
  ],
  related: ["db-olap-columnar", "data-lakehouse-formats", "data-contracts-schema-registry", "obs-alerting", "pr-idempotency"]
});

// ---------- Glossary ----------
INFRA.glossary.push(
  { term: "Event time", track: "data", def: { en: "The timestamp inside an event (when it happened), as opposed to processing time (when a machine handles it); event-time windows give deterministic results on replay.", he: "ה-timestamp שבתוך ה-event (מתי זה קרה), בניגוד ל-processing time (מתי מכונה מטפלת בו); חלונות לפי event time נותנים תוצאות דטרמיניסטיות ב-replay." }, lesson: "data-stream-processing" },
  { term: "Savepoint", track: "data", def: { en: "A manually triggered, portable snapshot of a Flink job's state and source offsets, used to upgrade code or change parallelism without losing state.", he: "צילום נייד שמופעל ידנית של ה-state וה-offsets של job ב-Flink, שמשמש לשדרוג קוד או לשינוי parallelism בלי לאבד state." }, lesson: "data-stream-processing" },
  { term: "Session window", track: "data", def: { en: "A per-key window that stays open while events keep arriving and closes after a gap of inactivity (e.g. 30 min), so its length is driven by the data.", he: "חלון לכל key שנשאר פתוח כל עוד מגיעים events ונסגר אחרי פער של חוסר פעילות (למשל 30 דקות), כך שהאורך שלו נקבע לפי הנתונים." }, lesson: "data-stream-processing" },
  { term: "CDC (Change Data Capture)", track: "data", def: { en: "Streaming every committed insert/update/delete from a database by reading its replication log (Postgres WAL, MySQL binlog), e.g. with Debezium.", he: "הזרמה של כל insert/update/delete שעבר commit מדאטהבייס על ידי קריאת לוג השכפול שלו (ה-WAL של Postgres, ה-binlog של MySQL), למשל עם Debezium." }, lesson: "data-cdc-debezium" },
  { term: "Replication slot", track: "data", def: { en: "A Postgres server-side bookmark for a replication consumer; Postgres retains all WAL after the slot's restart_lsn, so an abandoned slot can fill the disk.", he: "סימנייה בצד השרת של Postgres בשביל צרכן שכפול; Postgres שומר את כל ה-WAL אחרי ה-restart_lsn של ה-slot, אז slot נטוש יכול למלא את הדיסק." }, lesson: "data-cdc-debezium" },
  { term: "Kafka Connect", track: "data", def: { en: "Kafka's framework for running source and sink connectors (e.g. Debezium, JDBC, S3) on a distributed worker cluster that stores configs, offsets and status in Kafka topics.", he: "ה-framework של Kafka להרצת connectors של source ו-sink (למשל Debezium, JDBC, S3) על קלאסטר מבוזר של workers ששומר configs, offsets וסטטוס ב-topics של Kafka." }, lesson: "data-cdc-debezium" },
  { term: "Hidden partitioning", track: "data", def: { en: "Iceberg feature where partition values are derived by transforms (days, hours, bucket, truncate) of real columns, so queries filter on the column and get pruning automatically.", he: "פיצ'ר של Iceberg שבו ערכי ה-partition נגזרים מ-transforms (days, hours, bucket, truncate) של עמודות אמיתיות, כך ששאילתות מסננות לפי העמודה ומקבלות pruning אוטומטית." }, lesson: "data-lakehouse-formats" },
  { term: "Time travel", track: "data", def: { en: "Querying a table as it was at an earlier snapshot or timestamp (Iceberg, Delta, Snowflake), possible until old snapshots are expired.", he: "תשאול טבלה כפי שהייתה ב-snapshot או ב-timestamp קודם (Iceberg, Delta, Snowflake), אפשרי עד שעושים expire ל-snapshots הישנים." }, lesson: "data-lakehouse-formats" },
  { term: "REST catalog", track: "data", def: { en: "The open Iceberg REST catalog API that lets any engine discover tables and commit atomically against any catalog implementation (Polaris, Glue, S3 Tables, Nessie).", he: "ה-API הפתוח של Iceberg REST catalog שמאפשר לכל מנוע לגלות טבלאות ולעשות commit אטומי מול כל מימוש של catalog (Polaris, Glue, S3 Tables, Nessie)." }, lesson: "data-lakehouse-formats" },
  { term: "Schema Registry", track: "data", def: { en: "A service storing versioned schemas per subject (e.g. orders-value) and enforcing compatibility; messages carry a 4-byte schema ID instead of the schema.", he: "שירות ששומר סכמות עם גרסאות לכל subject (למשל orders-value) ואוכף compatibility; ההודעות נושאות schema ID של 4 bytes במקום את הסכמה." }, lesson: "data-contracts-schema-registry" },
  { term: "Backward compatibility (schemas)", track: "data", def: { en: "A new schema version can read data written with the previous one (add fields with defaults, delete fields); deploy consumers before producers.", he: "גרסת סכמה חדשה יכולה לקרוא נתונים שנכתבו עם הקודמת (להוסיף שדות עם defaults, למחוק שדות); עושים deploy לצרכנים לפני ה-producers." }, lesson: "data-contracts-schema-registry" },
  { term: "Data contract", track: "data", def: { en: "A versioned, machine-readable agreement between a data producer and its consumers: schema plus owner, semantics, quality rules and SLAs, enforced in CI.", he: "הסכם עם גרסאות שמכונה יכולה לקרוא, בין producer של נתונים לצרכנים שלו: סכמה ועוד בעלים, סמנטיקה, כללי איכות ו-SLAs, שנאכף ב-CI." }, lesson: "data-contracts-schema-registry" },
  { term: "Data freshness", track: "data", def: { en: "How recent the newest data in a table is (now − max(loaded_at)); the single most valuable data-quality alert.", he: "כמה עדכניים הנתונים הכי חדשים בטבלה (now − max(loaded_at)); ה-alert הבודד הכי שימושי באיכות נתונים." }, lesson: "data-quality-observability" },
  { term: "OpenLineage", track: "data", def: { en: "Open standard for job-run events (START/COMPLETE/FAIL with inputs and outputs) emitted by Airflow, Spark, Flink and dbt to build lineage graphs.", he: "סטנדרט פתוח ל-events של ריצות jobs (START/COMPLETE/FAIL עם inputs ו-outputs) שנשלחים מ-Airflow, Spark, Flink ו-dbt כדי לבנות גרפי lineage." }, lesson: "data-quality-observability" },
  { term: "Write-Audit-Publish (WAP)", track: "data", def: { en: "Pattern of writing new data to a branch or staging table, running quality checks, and only then publishing it atomically to consumers (e.g. Iceberg branches).", he: "דפוס שבו כותבים נתונים חדשים ל-branch או לטבלת staging, מריצים בדיקות איכות, ורק אז מפרסמים אותם באופן אטומי לצרכנים (למשל branches של Iceberg)." }, lesson: "data-quality-observability" }
);

// ---------- Scenario ----------
INFRA.scenarios.push({
  id: "replication-slot-disk-full",
  icon: "💽",
  title: { en: "The Debezium slot that ate the primary", he: "ה-slot של Debezium שאכל את ה-primary" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "03:40. PagerDuty: orders-db primary disk at 91% and climbing ~4%/hour. Write latency is normal for now. Nothing was deployed tonight. The data team decommissioned the old 'orders-cdc' Kafka Connect cluster last week.",
        he: "03:40. PagerDuty: הדיסק של ה-primary של orders-db ב-91% ועולה בכ-4% בשעה. ה-latency של כתיבות כרגע תקין. לא היה deploy הלילה. צוות הדאטה פירק בשבוע שעבר את קלאסטר ה-Kafka Connect הישן בשם 'orders-cdc'."
      },
      data: "$ df -h /var/lib/postgresql\nFilesystem      Size  Used Avail Use%\n/dev/nvme1n1    1.0T  912G   88G  91%\n\n$ du -sh /var/lib/postgresql/16/main/{base,pg_wal}\n402G  base\n498G  pg_wal",
      choices: [
        { label: { en: "pg_wal is bigger than the data. Check replication slots", he: "ה-pg_wal גדול מהנתונים. בדוק replication slots" }, next: "s2", score: 10,
          feedback: { en: "Right instinct: huge pg_wal almost always means something is preventing WAL recycling — a slot, failing archiving, or a huge max_wal_size.", he: "אינסטינקט נכון: pg_wal ענק כמעט תמיד אומר שמשהו מונע מיחזור של WAL — slot, archiving שנכשל, או max_wal_size ענק." } },
        { label: { en: "Delete old files in pg_wal to free space quickly", he: "למחוק קבצים ישנים ב-pg_wal כדי לפנות מקום מהר" }, next: "lose", score: -20,
          feedback: { en: "Never delete WAL by hand. Postgres may still need those segments for crash recovery; you can corrupt the cluster.", he: "אף פעם לא מוחקים WAL ידנית. Postgres אולי עדיין צריך את ה-segments האלה ל-crash recovery; אתה יכול להשחית את הקלאסטר." } },
        { label: { en: "Run VACUUM FULL on the biggest tables", he: "להריץ VACUUM FULL על הטבלאות הכי גדולות" }, next: "s2", score: -5,
          feedback: { en: "VACUUM FULL rewrites tables, needs extra space and writes even more WAL. Wrong direction; you lost 20 minutes.", he: "VACUUM FULL משכתב טבלאות, צריך מקום נוסף וכותב עוד יותר WAL. כיוון לא נכון; הפסדת 20 דקות." } }
      ]
    },
    s2: {
      text: {
        en: "You query pg_replication_slots.",
        he: "אתה מתשאל את pg_replication_slots."
      },
      data: "    slot_name     |  plugin  | slot_type | active | retained_wal | wal_status\n------------------+----------+-----------+--------+--------------+-----------\n debezium_orders  | pgoutput | logical   | f      | 471 GB       | extended\n debezium_billing | pgoutput | logical   | t      | 64 MB        | reserved\n replica_az_b     |          | physical  | t      | 16 MB        | reserved\n\n$ psql -c 'SHOW max_slot_wal_keep_size'\n -1",
      choices: [
        { label: { en: "Confirm debezium_orders has no living consumer before touching it", he: "לוודא של-debezium_orders אין צרכן חי לפני שנוגעים בו" }, next: "s3", score: 10,
          feedback: { en: "Good: dropping a slot that someone still uses forces a full re-snapshot for them. Thirty seconds of checking is cheap.", he: "טוב: מחיקה של slot שמישהו עדיין משתמש בו מכריחה אותו ל-snapshot מלא מחדש. 30 שניות של בדיקה זה זול." } },
        { label: { en: "Drop all logical slots to be safe", he: "למחוק את כל ה-logical slots ליתר ביטחון" }, next: "s3", score: -10,
          feedback: { en: "You also killed debezium_billing, which was healthy. Billing CDC now needs a full re-snapshot of a 300 GB database tomorrow.", he: "הרגת גם את debezium_billing, שהיה בריא. ה-CDC של billing צריך עכשיו snapshot מלא מחדש לדאטהבייס של 300 GB מחר." } }
      ]
    },
    s3: {
      text: {
        en: "The connectors API on the new Connect cluster shows only 'billing-pg'. The data team's migration doc says orders CDC was moved to an outbox-based connector with a new slot, 'dbz_orders_outbox' — which doesn't exist on this server. Disk is now 93%.",
        he: "ה-API של ה-connectors בקלאסטר ה-Connect החדש מראה רק את 'billing-pg'. מסמך המיגרציה של צוות הדאטה אומר שה-CDC של orders עבר ל-connector מבוסס outbox עם slot חדש בשם 'dbz_orders_outbox' — שלא קיים על השרת הזה. הדיסק עכשיו ב-93%."
      },
      data: "$ curl -s http://connect-v2:8083/connectors\n[\"billing-pg\"]\n\n$ curl -s http://connect-v2:8083/connectors/billing-pg/status | jq -r .connector.state\nRUNNING",
      choices: [
        { label: { en: "Page the data team's on-call, and meanwhile drop the abandoned slot: SELECT pg_drop_replication_slot('debezium_orders')", he: "להעיר את ה-on-call של צוות הדאטה, ובינתיים למחוק את ה-slot הנטוש: SELECT pg_drop_replication_slot('debezium_orders')" }, next: "s4", score: 15,
          feedback: { en: "The slot is inactive and its connector no longer exists. At 4%/hour you have ~1.5 hours; dropping it is the right call, and the data team must know their orders CDC was never actually cut over.", he: "ה-slot לא פעיל וה-connector שלו כבר לא קיים. ב-4% לשעה יש לך בערך שעה וחצי; למחוק אותו זו ההחלטה הנכונה, וצוות הדאטה חייב לדעת שה-CDC של orders בעצם אף פעם לא עבר." } },
        { label: { en: "Wait until the data team wakes up at 09:00 to decide", he: "לחכות שצוות הדאטה יתעורר ב-09:00 כדי שיחליטו" }, next: "lose", score: -20,
          feedback: { en: "At 4%/hour the disk fills around 05:30. Postgres PANICs on WAL write failure and every order write fails.", he: "ב-4% לשעה הדיסק מתמלא בערך ב-05:30. Postgres נכנס ל-PANIC כשכתיבת WAL נכשלת וכל כתיבה של הזמנה נכשלת." } },
        { label: { en: "Grow the EBS volume to 2 TB and go back to sleep", he: "להגדיל את ה-EBS volume ל-2 TB ולחזור לישון" }, next: "s4", score: 0,
          feedback: { en: "Buys time (and online resize works), but the slot will fill 2 TB too, and EBS volumes can't shrink back. It's a mitigation, not a fix.", he: "קונה זמן (וה-resize אונליין עובד), אבל ה-slot ימלא גם 2 TB, ואי אפשר להקטין EBS volume בחזרה. זה mitigation, לא תיקון." } }
      ]
    },
    s4: {
      text: {
        en: "The slot is gone. Within a few minutes, the next checkpoints recycle old WAL. Disk drops to 41%. The data team on-call confirms: the new outbox connector was never deployed to production — orders CDC has been silently missing for 8 days.",
        he: "ה-slot נמחק. תוך כמה דקות, ה-checkpoints הבאים ממחזרים WAL ישן. הדיסק יורד ל-41%. ה-on-call של צוות הדאטה מאשר: ה-connector החדש של outbox אף פעם לא עלה לפרודקשן — ה-CDC של orders חסר בשקט כבר 8 ימים."
      },
      data: "$ df -h /var/lib/postgresql\n/dev/nvme1n1    1.0T  418G  606G  41%\n\nlake.db.orders: max(_ingested_at) = 2026-11-06 22:14:03",
      choices: [
        { label: { en: "Deploy the outbox connector with snapshot.mode=initial for orders and an incremental snapshot for the gap; open a data incident for 8 days of missing orders downstream", he: "לעשות deploy ל-connector של outbox עם snapshot.mode=initial ל-orders ו-incremental snapshot לפער; לפתוח אינסידנט נתונים על 8 ימים של הזמנות חסרות למטה" }, next: "s5", score: 10,
          feedback: { en: "Snapshots rebuild the missing state; the data incident makes sure downstream dashboards and models are told and backfilled.", he: "ה-snapshots בונים מחדש את ה-state החסר; אינסידנט הנתונים דואג שהדשבורדים והמודלים למטה יעודכנו ויקבלו backfill." } },
        { label: { en: "Recreate the old slot so the old connector can resume where it stopped", he: "ליצור מחדש את ה-slot הישן כדי שה-connector הישן ימשיך מאיפה שעצר" }, next: "s5", score: -5,
          feedback: { en: "A new slot starts at the current LSN; the 8 days of WAL are gone. Resuming 'where it stopped' is impossible — you still need a snapshot.", he: "slot חדש מתחיל מה-LSN הנוכחי; 8 הימים של ה-WAL נעלמו. להמשיך 'מאיפה שעצר' זה בלתי אפשרי — עדיין צריך snapshot." } }
      ]
    },
    s5: {
      text: {
        en: "CDC is flowing again. What guardrails do you put in the postmortem so this never happens silently again?",
        he: "ה-CDC זורם שוב. אילו guardrails אתה מכניס ל-postmortem כדי שזה לא יקרה שוב בשקט?"
      },
      choices: [
        { label: { en: "max_slot_wal_keep_size=100GB, alerts on inactive slots >10 min and retained WAL >20% of disk, heartbeats on connectors, freshness checks on lake.db.orders, and a decommission checklist that includes dropping slots", he: "max_slot_wal_keep_size=100GB, alerts על slots לא פעילים מעל 10 דקות ועל WAL שמור מעל 20% מהדיסק, heartbeats ב-connectors, בדיקות freshness על lake.db.orders, ו-checklist לפירוק שכולל מחיקת slots" }, next: "win", score: 15,
          feedback: { en: "Database protected by a cap, the slot watched directly, and the data watched downstream: the 8-day silent gap would have been an alert within 3 hours.", he: "הדאטהבייס מוגן בתקרה, ה-slot מנוטר ישירות, והנתונים מנוטרים למטה: הפער השקט של 8 ימים היה הופך ל-alert תוך 3 שעות." } },
        { label: { en: "Just add a disk-usage alert at 80%", he: "רק להוסיף alert על שימוש בדיסק ב-80%" }, next: "win", score: 0,
          feedback: { en: "Better than nothing, but it fires late, at night, and says nothing about the 8 days of missing data downstream.", he: "עדיף מכלום, אבל הוא יורה מאוחר, בלילה, ולא אומר כלום על 8 הימים של נתונים חסרים למטה." } }
      ]
    },
    win: {
      text: {
        en: "Primary saved with ~1 hour to spare, zero write downtime, and an 8-day silent data gap turned into a tracked incident with a backfill. The slot is now a monitored, owned piece of infrastructure.",
        he: "ה-primary ניצל עם בערך שעה רזרבה, אפס השבתה של כתיבות, ופער נתונים שקט של 8 ימים הפך לאינסידנט מנוהל עם backfill. ה-slot הוא עכשיו תשתית מנוטרת עם בעלים."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "05:31: 'PANIC: could not write to file \"pg_wal/xlogtemp.4121\": No space left on device'. The primary is down, order writes fail for 50 minutes while you resize the volume and recover. The root cause was one forgotten replication slot.",
        he: "05:31: 'PANIC: could not write to file \"pg_wal/xlogtemp.4121\": No space left on device'. ה-primary למטה, כתיבות של הזמנות נכשלות 50 דקות בזמן שאתה מגדיל את ה-volume ומשחזר. ה-root cause היה replication slot אחד שנשכח."
      },
      end: "lose"
    }
  },
  lessons: ["data-cdc-debezium", "data-quality-observability", "staff-postgres-at-scale"]
});
