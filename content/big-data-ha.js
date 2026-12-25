/* Big data in depth (Hadoop, Spark, Airflow, Trino) and high availability in practice (every layer, VIP failover, HA Kubernetes).
   Plus two on-call scenarios and two learning paths. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track, lesson, def: b(en, he) }, aliases ? { aliases } : {}));

// ================================================================== Hadoop
INFRA.lessons.push({
  id: "hadoop-in-production", track: "data", order: 38, icon: "🐘", level: 3, minutes: 14,
  title: b("Hadoop in Production: HDFS, YARN and NameNode HA", "Hadoop בפרודקשן: HDFS, YARN ו-NameNode HA"),
  tldr: b("HDFS keeps three copies of every block, and one NameNode knows where they all are. So disks and DataNodes may die freely, and the NameNode needs real high availability: an active, a standby, a quorum of JournalNodes and automatic failover. YARN shares the same machines between jobs. New platforms usually choose object storage instead.",
          "HDFS שומר שלושה עותקים של כל block, ו-NameNode אחד יודע איפה כולם נמצאים. לכן דיסקים ו-DataNodes יכולים ליפול בלי דרמה, וה-NameNode צריך זמינות גבוהה אמיתית: active, standby, קבוצה של JournalNodes ומעבר אוטומטי. YARN מחלק את אותן מכונות בין jobs. פלטפורמות חדשות בוחרות בדרך כלל ב-object storage."),
  intro: b(`<p>On Monday one machine in the company's Hadoop cluster dies, and nobody even opens a ticket. On Thursday another one starts to act up, and three people jump out of their chairs.</p>
<p>The second machine was the NameNode. We'll follow one block through HDFS to see why most failures there are boring, how to make that one boring too, and whether to stay on Hadoop at all.</p>`,
           `<p>ביום שני מכונה אחת ב-cluster של Hadoop מתה, ואף אחד לא פותח אפילו ticket. ביום חמישי מכונה אחרת מגמגמת, ושלושה אנשים קופצים.</p>
<p>המכונה השנייה הייתה ה-NameNode. נעקוב אחרי block אחד בתוך HDFS כדי להבין למה רוב התקלות שם משעממות, איך הופכים גם אותה למשעממת, ואם בכלל כדאי להישאר עם Hadoop.</p>`),
  analogy: b("A warehouse with a thousand shelves and one catalogue. Every box exists on three shelves, so a broken shelf is routine. But if the catalogue burns, you still own every box and can find none of them.",
             "מחסן עם אלף מדפים וקטלוג אחד. כל ארגז נמצא על שלושה מדפים, ולכן מדף שבור הוא שגרה. אבל אם הקטלוג נשרף, כל הארגזים עדיין אצלך ואי אפשר למצוא אף אחד."),
  sections: [
    sec("What happens when you write a file", "מה קורה כשכותבים קובץ",
      `<p>HDFS cuts files into blocks of 128 MB and spreads them over machines called DataNodes. One more machine, the <strong>NameNode</strong>, remembers which block is where. Here is a write, then a read:</p>
<ol><li>The client asks the NameNode where to put a block.</li><li>It gets three DataNodes. By default: one near the writer, and two in a different rack.</li><li>The client sends data to the first, which passes it to the second, which passes it to the third.</li><li>On a read, the NameNode returns locations and the client reads straight from the nearest DataNode.</li></ol>
<p>File data never goes through the NameNode. It holds only metadata, all in RAM. Compare the last row with the others:</p>
<table><tr><th>Failure</th><th>What happens</th></tr><tr><td>One disk</td><td>Its blocks are copied again from the other replicas</td></tr><tr><td>One DataNode</td><td>Declared dead after about 10.5 minutes without a heartbeat, and then its blocks are re-replicated</td></tr><tr><td>One rack</td><td>At least one copy lives elsewhere, if rack awareness is configured</td></tr><tr><td>The only NameNode</td><td>Everything stops</td></tr></table>
<p>Three copies make the first three routine. The catalogue has no copy, unless we build one.</p>`,
      `<p>HDFS חותך קבצים ל-blocks של 128 MB ומפזר אותם על מכונות שנקראות DataNodes. מכונה אחת נוספת, ה-<strong>NameNode</strong>, זוכרת איזה block נמצא איפה. ככה נראית כתיבה, ואחריה קריאה:</p>
<ol><li>הלקוח שואל את ה-NameNode איפה לשים block.</li><li>הוא מקבל שלושה DataNodes. כברירת מחדל: אחד קרוב לכותב, ושניים ב-rack אחר.</li><li>הלקוח שולח את הנתונים לראשון, הראשון מעביר לשני, והשני לשלישי.</li><li>בקריאה ה-NameNode מחזיר מיקומים, והלקוח קורא ישירות מה-DataNode הקרוב.</li></ol>
<p>תוכן הקבצים אף פעם לא עובר דרך ה-NameNode. הוא מחזיק רק metadata, וכולו ב-RAM. עכשיו השווה בין השורה האחרונה לאחרות:</p>
<table><tr><th>תקלה</th><th>מה קורה</th></tr><tr><td>דיסק אחד</td><td>ה-blocks שלו מועתקים שוב מהעותקים האחרים</td></tr><tr><td>DataNode אחד</td><td>מוכרז כמת אחרי בערך 10.5 דקות בלי heartbeat, ואז ה-blocks שלו משוכפלים מחדש</td></tr><tr><td>rack שלם</td><td>לפחות עותק אחד נמצא במקום אחר, אם הוגדר rack awareness</td></tr><tr><td>ה-NameNode היחיד</td><td>הכול נעצר</td></tr></table>
<p>שלושה עותקים הופכים את שלוש התקלות הראשונות לשגרה. לקטלוג אין עותק, אלא אם בונים אותו.</p>`),
    sec("Giving the NameNode a stand-in", "מחליף ל-NameNode",
      `<p>So we keep a second NameNode, a <strong>standby</strong>, beside the active one. DataNodes report to both, so the standby already knows every block location. Changes such as new files reach it through <strong>JournalNodes</strong>, three or five of them: the active writes each change to a majority, and the standby reads it from there.</p>
<p><strong>ZKFC</strong> notices that the active died. This small process beside each NameNode checks health and holds a lock in ZooKeeper. If the lock is lost, the other side takes over.</p>
<p><strong>Fencing</strong> covers an active that is only slow, not dead: it must not act any more. JournalNodes accept only one writer, and a method such as SSH and kill also stops the old one from serving stale reads.</p>
<p>The standby also does <strong>checkpointing</strong>: it merges the edit log into a new image. If that stops, a restart has to replay weeks of edits and can take hours, so alert on the checkpoint's age.</p>
<p>The NameNode now survives a crash. It can still run out of memory.</p>`,
      `<p>לכן מחזיקים NameNode שני, ה-<strong>standby</strong>, לצד ה-active. ה-DataNodes מדווחים לשניהם, ולכן ה-standby כבר מכיר את המיקום של כל block. שינויים, כמו קבצים חדשים, מגיעים אליו דרך <strong>JournalNodes</strong>, שלושה או חמישה: ה-active כותב כל שינוי לרוב מהם, וה-standby קורא משם.</p>
<p><strong>ZKFC</strong> מגלה שה-active מת. התהליך הקטן הזה רץ ליד כל NameNode, בודק תקינות ומחזיק lock ב-ZooKeeper. כשה-lock אובד, הצד השני לוקח פיקוד.</p>
<p><strong>Fencing</strong> מטפל ב-active שרק איטי, ולא מת: אסור לו להמשיך לפעול. ה-JournalNodes מקבלים רק כותב אחד, ושיטה כמו SSH ו-kill גם מונעת מהישן להגיש קריאות לא עדכניות.</p>
<p>ה-standby גם עושה <strong>checkpoint</strong>: הוא ממזג את יומן השינויים ל-image חדש. אם זה מפסיק, restart צריך להריץ שבועות של שינויים ויכול לקחת שעות, ולכן מגדירים התראה על גיל ה-checkpoint.</p>
<p>עכשיו ה-NameNode שורד קריסה, אבל הזיכרון שלו יכול להיגמר.</p>`),
    sec("Small files and erasure coding, with numbers", "קבצים קטנים ו-erasure coding, במספרים",
      `<p>Each file and each block costs about 150 bytes of NameNode memory. This is a rule of thumb. Here is one petabyte stored in two ways:</p>
${pre(`
1 PB in 128 MB files:   8 M files  -> 16 M objects  x 150 B =  2.4 GB of heap
1 PB in 1 MB files:     1 B files  ->  2 B objects  x 150 B =  300 GB of heap`)}
<p>Same data, 125 times more memory, and each small file is also one more task to start. Merge small files on the way in.</p>
<p>Three copies also fill disks. <strong>Erasure coding</strong> stores 6 data parts and 3 parity parts, and computes a lost part from the others:</p>
<table><tr><th>Protection</th><th>Disk per 1 TB</th><th>Survives</th><th>Price</th></tr><tr><td>3 replicas</td><td>3 TB</td><td>2 losses</td><td>Simple, local reads</td></tr><tr><td>Erasure coding RS-6-3</td><td>1.5 TB</td><td>3 losses</td><td>Needs 9 nodes or more, and repair reads 6 blocks to rebuild 1</td></tr></table>
<p>So use replicas for hot data and erasure coding for cold, large files. The same machines also have CPU and memory to share.</p>`,
      `<p>כל קובץ וכל block עולים בערך 150 בייט בזיכרון של ה-NameNode. זה כלל אצבע. הנה petabyte אחד, שמור בשתי דרכים:</p>
${pre(`
1 PB in 128 MB files:   8 M files  -> 16 M objects  x 150 B =  2.4 GB of heap
1 PB in 1 MB files:     1 B files  ->  2 B objects  x 150 B =  300 GB of heap`)}
<p>אותם נתונים, פי 125 זיכרון, וכל קובץ קטן הוא גם עוד task שצריך להפעיל. ממזגים קבצים קטנים כבר בכניסה.</p>
<p>שלושה עותקים גם ממלאים דיסקים. <strong>Erasure coding</strong> שומר 6 חלקי נתונים ו-3 חלקי parity, ומחשב חלק שאבד מתוך האחרים:</p>
<table><tr><th>הגנה</th><th>דיסק לכל 1 TB</th><th>שורד</th><th>מחיר</th></tr><tr><td>3 עותקים</td><td>3 TB</td><td>2 אובדנים</td><td>פשוט, קריאה מקומית</td></tr><tr><td>Erasure coding RS-6-3</td><td>1.5 TB</td><td>3 אובדנים</td><td>צריך לפחות 9 nodes, ותיקון קורא 6 blocks כדי לשחזר אחד</td></tr></table>
<p>לכן: עותקים לנתונים חמים, ו-erasure coding לקבצים גדולים וקרים. לאותן מכונות יש גם CPU וזיכרון שצריך לחלק.</p>`),
    sec("YARN: sharing the cluster", "YARN: לחלק את ה-cluster",
      `<p>YARN shares them. The <strong>ResourceManager</strong> gives out containers (memory and vcores), and a <strong>NodeManager</strong> runs them on each machine. Each job has its own <strong>ApplicationMaster</strong> that asks for containers and replaces failed ones.</p>
<p>Queues divide the capacity between teams: for example 60% for production, 30% for analytics and 10% for ad-hoc work. A queue may borrow idle capacity, and preemption returns it. Set a maximum too, or one big query borrows everything just before the nightly run.</p>
<p>The ResourceManager has its own active and standby pair, with state in ZooKeeper. Is all this worth operating?</p>`,
      `<p>זה התפקיד של YARN. ה-<strong>ResourceManager</strong> מחלק containers (זיכרון ו-vcores), ו-<strong>NodeManager</strong> מריץ אותם על כל מכונה. לכל job יש <strong>ApplicationMaster</strong> משלו, שמבקש containers ומחליף את אלה שנכשלו.</p>
<p>תורים מחלקים את הקיבולת בין הצוותים: למשל 60% לפרודקשן, 30% לאנליטיקה ו-10% לעבודה חופשית. תור יכול לשאול קיבולת פנויה, ו-preemption מחזיר אותה. מגדירים גם מקסימום, אחרת שאילתה אחת שואלת הכול רגע לפני הריצה הלילית.</p>
<p>גם ל-ResourceManager יש זוג של active ו-standby, עם state ב-ZooKeeper. האם כל התפעול הזה שווה?</p>`),
    sec("Stay or move to object storage?", "להישאר או לעבור ל-object storage?",
      `<p>With object storage, somebody else runs the catalogue. The last row is the short answer:</p>
<table><tr><th></th><th>HDFS</th><th>Object storage (S3, GCS, ADLS)</th></tr><tr><td>Compute and storage</td><td>Grow together</td><td>Grow separately, and compute can shut down</td></tr><tr><td>Operations</td><td>You run NameNodes, disks and upgrades</td><td>The provider does</td></tr><tr><td>Rename</td><td>Atomic and instant</td><td>Usually a copy and a delete, so use a table format such as Iceberg to commit</td></tr><tr><td>Latency</td><td>Low, local disk</td><td>Tens of milliseconds for the first byte</td></tr><tr><td>Fits</td><td>On-premises, large steady load, data that may not leave</td><td>Almost everything new in the cloud</td></tr></table>
<p>If you move, go in this order: copy with <code>distcp</code>, switch tables to Iceberg or Delta, move jobs one by one, compare results on both sides, and only then turn HDFS off.</p>
<p>Monday's machine was a DataNode, with two more copies of everything on it. Thursday's held the only catalogue. Remember: the blocks look after themselves, and you look after the NameNode. Next: <a href="#/lesson/spark-performance">Spark in depth</a> and <a href="#/lesson/data-lakehouse-formats">lakehouse table formats</a>.</p>`,
      `<p>עם object storage, מישהו אחר מתפעל את הקטלוג. השורה האחרונה בטבלה היא התשובה הקצרה:</p>
<table><tr><th></th><th>HDFS</th><th>Object storage (S3, GCS, ADLS)</th></tr><tr><td>חישוב ואחסון</td><td>גדלים ביחד</td><td>גדלים בנפרד, ואפשר לכבות את החישוב</td></tr><tr><td>תפעול</td><td>אתה מנהל NameNodes, דיסקים ושדרוגים</td><td>הספק מנהל</td></tr><tr><td>Rename</td><td>אטומי ומיידי</td><td>בדרך כלל העתקה ומחיקה, ולכן עושים commit עם table format כמו Iceberg</td></tr><tr><td>Latency</td><td>נמוך, דיסק מקומי</td><td>עשרות אלפיות שנייה לבייט הראשון</td></tr><tr><td>מתאים ל</td><td>On-premises, עומס גדול וקבוע, נתונים שאסור להוציא</td><td>כמעט כל דבר חדש בענן</td></tr></table>
<p>אם עוברים, זה הסדר: מעתיקים עם <code>distcp</code>, מעבירים טבלאות ל-Iceberg או Delta, מעבירים jobs אחד אחד, משווים תוצאות בשני הצדדים, ורק אז מכבים את HDFS.</p>
<p>המכונה של יום שני הייתה DataNode, ולכל מה שהיה עליה היו עוד שני עותקים. המכונה של יום חמישי החזיקה את הקטלוג היחיד. אם אתה נשאר, זכור: ה-blocks דואגים לעצמם, ואתה דואג ל-NameNode. מכאן המשך אל <a href="#/lesson/spark-performance">Spark לעומק</a> או אל <a href="#/lesson/data-lakehouse-formats">הפורמטים של lakehouse</a>.</p>`)
  ],
  diagram: "            ZooKeeper (3)\n             /         \\\n        ZKFC             ZKFC\n          |                |\n   NameNode ACTIVE   NameNode STANDBY\n          \\                ^\n     writes to majority    | reads edits\n            v              |\n     JournalNode x3 -------+\n\nDataNodes send heartbeats and block reports to BOTH NameNodes",
  handsOn: [
    { cmd: "hdfs dfsadmin -report | head -20", what: b("Capacity, live and dead DataNodes, under-replicated blocks.", "קיבולת, DataNodes חיים ומתים, ו-blocks שחסרים להם עותקים.") },
    { cmd: "hdfs haadmin -getAllServiceState", what: b("Which NameNode is active and which is standby.", "איזה NameNode הוא active ואיזה standby.") },
    { cmd: "hdfs fsck /data -files -blocks | tail -25", what: b("Missing or corrupt blocks, and the average block size. A small average reveals the small-files problem.", "blocks חסרים או פגומים, וגודל block ממוצע. ממוצע קטן חושף את בעיית הקבצים הקטנים.") },
    { cmd: "yarn queue -status root.prod", what: b("How much of its capacity a queue uses.", "כמה מהקיבולת שלו התור מנצל.") }
  ],
  mnemonic: b("Blocks are cheap, the catalogue is precious.", "ה-blocks זולים, הקטלוג יקר."),
  pitfalls: [
    b("Calling the Secondary NameNode a backup. It only creates checkpoints and can't take over. HA needs a standby.", "לחשוב ש-Secondary NameNode הוא גיבוי. הוא רק יוצר checkpoints ולא יכול להחליף. ל-HA צריך standby."),
    b("Treating three replicas as a backup. <code>hdfs dfs -rm -r -skipTrash</code> deletes all three. Use snapshots and a copy in another cluster.", "להתייחס לשלושה עותקים כגיבוי. הפקודה <code>hdfs dfs -rm -r -skipTrash</code> מוחקת את שלושתם. צריך snapshots ועותק ב-cluster אחר."),
    b("No rack awareness: all three copies may sit in one rack, behind one switch.", "בלי rack awareness: שלושת העותקים יכולים לשבת באותו rack, מאחורי אותו switch."),
    b("Filling HDFS above about 80%. There is no room to re-replicate after a node dies, and jobs fail on temporary space.", "למלא את HDFS מעל 80% בערך. אין מקום לשכפל מחדש אחרי ש-node נופל, ו-jobs נכשלים על מקום זמני.")
  ],
  interview: [
    { q: b("How does HDFS avoid split brain between two NameNodes?", "איך HDFS נמנע מ-split brain בין שני NameNodes?"), a: b("Only the holder of the ZooKeeper lock may be active. The JournalNodes accept writes from one writer at a time, using an epoch number, so an old active can't change metadata. Fencing then stops the old process, so it can't serve stale reads either.", "רק מי שמחזיק ב-lock של ZooKeeper יכול להיות active. ה-JournalNodes מקבלים כתיבה מכותב אחד בכל רגע, לפי מספר epoch, ולכן active ישן לא יכול לשנות metadata. ה-fencing עוצר את התהליך הישן, כך שהוא גם לא מגיש קריאות ישנות.") },
    { q: b("Would you build a new Hadoop cluster today?", "היית מקים היום cluster חדש של Hadoop?"), a: b("In the cloud, rarely: object storage with Spark or Trino and Iceberg is cheaper to run, and compute scales on its own. On-premises with steady load or data that can't leave, HDFS is still reasonable, and I'd also compare an S3-compatible store.", "בענן, לעיתים רחוקות: object storage עם Spark או Trino ו-Iceberg זול יותר לתפעול, והחישוב גדל לבד. ב-on-premises עם עומס קבוע או נתונים שאסור להוציא, HDFS עדיין סביר, והייתי משווה גם לאחסון תואם S3.") }
  ],
  quiz: [
    { q: b("What do JournalNodes store?", "מה שומרים ה-JournalNodes?"), options: [b("File blocks", "blocks של קבצים"), b("The log of metadata changes", "את יומן שינויי ה-metadata"), b("YARN queues", "תורים של YARN"), b("User passwords", "סיסמאות")], answer: 1, explain: b("The active writes edits to a majority, and the standby reads them.", "ה-active כותב את השינויים לרוב מהם, וה-standby קורא אותם.") },
    { q: b("Why do a billion small files hurt HDFS?", "למה מיליארד קבצים קטנים מזיקים ל-HDFS?"), options: [b("They fill the disks", "הם ממלאים את הדיסקים"), b("They can't be replicated", "אי אפשר לשכפל אותם"), b("Their metadata must fit in one NameNode's memory", "ה-metadata שלהם צריך להיכנס לזיכרון של NameNode אחד"), b("They break ZooKeeper", "הם שוברים את ZooKeeper")], answer: 2, explain: b("Roughly 150 bytes for each file and each block.", "בערך 150 בייט לכל קובץ ולכל block.") },
    { q: b("RS-6-3 erasure coding of 12 TB uses how much disk?", "כמה דיסק צורכים 12 TB עם erasure coding מסוג RS-6-3?"), options: [b("18 TB", "18 TB"), b("12 TB", "12 TB"), b("24 TB", "24 TB"), b("36 TB", "36 TB")], answer: 0, explain: b("6 data parts plus 3 parity parts is 1.5 times. Three replicas would need 36 TB.", "6 חלקי נתונים ועוד 3 חלקי parity הם פי 1.5. שלושה עותקים היו דורשים 36 TB.") }
  ],
  related: ["pr-big-data", "spark-performance", "data-lakehouse-formats", "math-durability", "pr-clusters"]
});

// ================================================================== Spark
INFRA.lessons.push({
  id: "spark-performance", track: "data", order: 39, icon: "⚡", level: 3, minutes: 15,
  title: b("Spark in Depth: Shuffle, Skew, Memory and Reading the UI", "Spark לעומק: shuffle, skew, זיכרון וקריאת ה-UI"),
  tldr: b("A Spark job is cut into stages at every shuffle, and a stage ends only when its slowest task ends. So slow jobs usually have one of four causes: too much data read, too much shuffled, one huge partition (skew), or tasks that don't fit in memory. The Spark UI tells you which.",
          "job של Spark נחתך ל-stages בכל shuffle, ו-stage מסתיים רק כשה-task האיטי ביותר מסתיים. לכן ל-job איטי יש בדרך כלל אחת מארבע סיבות: קוראים יותר מדי, מעבירים יותר מדי ברשת, partition אחד ענק (skew), או tasks שלא נכנסים בזיכרון. ה-Spark UI אומר איזו."),
  intro: b(`<p>The nightly job used to take 40 minutes. Tonight it's in its fourth hour. Somebody doubled the executors, and it didn't help. The progress bar has said "199 of 200 tasks" for a long time.</p>
<p>Slow Spark jobs have only a few causes. We'll go through them one at a time, and finish with a five-minute reading of the UI that would have solved tonight's problem.</p>`,
           `<p>ה-job הלילי לקח תמיד 40 דקות. הלילה הוא כבר בשעה הרביעית. מישהו הכפיל את ה-executors, וזה לא עזר. לפי סרגל ההתקדמות 199 מתוך 200 tasks הסתיימו, וככה זה כבר הרבה זמן.</p>
<p>ל-job איטי ב-Spark יש רק כמה סיבות אפשריות. נעבור עליהן אחת אחת, ונסיים בקריאה של ה-UI בחמש דקות, שהייתה פותרת את הבעיה של הלילה.</p>`),
  analogy: b("Moving house with 200 friends, one box each. It ends when the last friend arrives. If one of them got the piano, more friends won't help. Split the piano.",
             "מעבר דירה עם 200 חברים, ארגז לכל אחד. זה נגמר כשהחבר האחרון מגיע. אם אחד מהם קיבל את הפסנתר, עוד חברים לא יעזרו. צריך לפרק את הפסנתר."),
  sections: [
    sec("How Spark cuts a job into pieces", "איך Spark מחלק job לחתיכות",
      `<p>When you write <code>filter</code> or <code>join</code>, nothing runs yet. These transformations only build a plan. An <strong>action</strong> such as <code>write</code> or <code>count</code> runs it. These are the four words you'll meet in the UI:</p>
<table><tr><th>Word</th><th>Meaning</th></tr><tr><td>Job</td><td>One action</td></tr><tr><td>Stage</td><td>Everything that can run without moving data between machines</td></tr><tr><td>Task</td><td>One stage on one partition, on one core</td></tr><tr><td>Shuffle</td><td>The boundary: data is regrouped by key over the network</td></tr></table>
<p>Narrow operations (<code>filter</code>, <code>select</code>) work on each partition alone and stay in the stage. Wide ones (<code>groupBy</code>, <code>join</code>, <code>distinct</code>, <code>orderBy</code>) need all rows of a key together, so they shuffle.</p>
<p>Now you can estimate a run. Reading 100 GB in 128 MB pieces is 800 tasks. On 100 cores that is 8 waves. At 20 seconds each, the stage takes about 160 seconds, if all tasks take the same time.</p>
<p>Shuffles are the expensive part. Can we avoid some?</p>`,
      `<p>כשאתה כותב <code>filter</code> או <code>join</code>, עדיין לא רץ כלום. הפעולות האלה רק בונות תוכנית. <strong>action</strong> כמו <code>write</code> או <code>count</code> מריץ אותה. אלה ארבע המילים שתפגוש ב-UI:</p>
<table><tr><th>מונח</th><th>משמעות</th></tr><tr><td>Job</td><td>action אחד</td></tr><tr><td>Stage</td><td>כל מה שאפשר להריץ בלי להעביר נתונים בין מכונות</td></tr><tr><td>Task</td><td>stage אחד על partition אחד, בליבה אחת</td></tr><tr><td>Shuffle</td><td>הגבול: הנתונים מקובצים מחדש לפי מפתח דרך הרשת</td></tr></table>
<p>פעולות צרות (<code>filter</code>, <code>select</code>) עובדות על כל partition לבד ונשארות ב-stage. פעולות רחבות (<code>groupBy</code>, <code>join</code>, <code>distinct</code>, <code>orderBy</code>) צריכות את כל השורות של מפתח במקום אחד, ולכן עושות shuffle.</p>
<p>זה כבר מספיק כדי להעריך ריצה. קריאה של 100 GB בחתיכות של 128 MB היא 800 tasks. על 100 ליבות אלה 8 סבבים. אם כל סבב לוקח 20 שניות, ה-stage לוקח בערך 160 שניות, בתנאי שכל ה-tasks לוקחים אותו זמן.</p>
<p>shuffle הוא החלק היקר. אפשר להימנע מחלק מהם?</p>`),
    sec("Joins: the biggest win", "Joins: הרווח הגדול ביותר",
      `<p>Often, yes, by choosing how the join is done:</p>
<table><tr><th>Join</th><th>How</th><th>When</th></tr><tr><td><strong>Broadcast</strong></td><td>The small table is copied to every executor. The large one doesn't move.</td><td>One side is small. Automatic up to 10 MB estimated, or ask with a hint.</td></tr><tr><td><strong>Sort-merge</strong></td><td>Both sides are shuffled and sorted by key</td><td>Two large tables</td></tr></table>
<p>Here <code>orders</code> is huge and <code>countries</code> tiny. Which lines save work?</p>
${pre(`
from pyspark.sql.functions import broadcast, col

orders = spark.read.parquet("s3://lake/orders").where(col("day") == "2026-12-01")
result = (orders.select("country_id", "amount")          # only needed columns
          .join(broadcast(countries), "country_id")      # no shuffle of orders
          .groupBy("country_name").sum("amount"))
result.explain("formatted")   # look for BroadcastHashJoin and PushedFilters`)}
<p>The <code>where</code> on the partition column and the short <code>select</code> let Parquet skip whole files and columns, and that often helps more than any setting. The <code>broadcast</code> hint keeps <code>orders</code> where it is, and the last line lets you check.</p>
<p>A join of two large tables still shuffles. That's where tonight's job is stuck.</p>`,
      `<p>הרבה פעמים כן, אם בוחרים נכון איך ה-join מתבצע:</p>
<table><tr><th>Join</th><th>איך</th><th>מתי</th></tr><tr><td><strong>Broadcast</strong></td><td>הטבלה הקטנה מועתקת לכל executor. הגדולה לא זזה.</td><td>צד אחד קטן. אוטומטי עד הערכה של 10 MB, או לפי hint.</td></tr><tr><td><strong>Sort-merge</strong></td><td>שני הצדדים עוברים shuffle ומיון לפי המפתח</td><td>שתי טבלאות גדולות</td></tr></table>
<p>בקוד הבא <code>orders</code> ענקית ו-<code>countries</code> זעירה. נסה למצוא את השורות שחוסכות עבודה לפני שאתה קורא את ההערות:</p>
${pre(`
from pyspark.sql.functions import broadcast, col

orders = spark.read.parquet("s3://lake/orders").where(col("day") == "2026-12-01")
result = (orders.select("country_id", "amount")          # only needed columns
          .join(broadcast(countries), "country_id")      # no shuffle of orders
          .groupBy("country_name").sum("amount"))
result.explain("formatted")   # look for BroadcastHashJoin and PushedFilters`)}
<p>ה-<code>where</code> על עמודת ה-partition וה-<code>select</code> הקצר נותנים ל-Parquet לדלג על קבצים ועמודות שלמים, וזה עוזר לעיתים קרובות יותר מכל הגדרה. ה-hint של <code>broadcast</code> משאיר את <code>orders</code> במקום, והשורה האחרונה מאפשרת לבדוק את זה.</p>
<p>join של שתי טבלאות גדולות עדיין עושה shuffle, ושם נתקע ה-job של הלילה.</p>`),
    sec("Skew: one task runs for an hour", "Skew: task אחד רץ שעה",
      `<p>199 tasks finish in 30 seconds and one runs for an hour. After a shuffle, all rows of a key are in one partition. If one key is far more common (a null, a bot, or your biggest customer), one task gets most of the work. This is <strong>skew</strong>. More executors don't help, because a task runs on one core.</p>
<p>Fix it in this order:</p>
<ol><li><strong>Look at the key:</strong> <code>groupBy(key).count().orderBy(desc("count"))</code>.</li><li><strong>Remove it</strong> if it is junk. Null keys never match in an inner join.</li><li><strong>Broadcast</strong> the other side if it is small enough.</li><li><strong>Let AQE do it.</strong> Adaptive Query Execution is on by default. It splits a join partition that is more than 5 times the median and above 256 MB, and merges tiny partitions.</li><li><strong>Salt the key:</strong> add a random number from 0 to 15 to the big side, and copy the small side 16 times. One heavy key becomes 16 lighter ones.</li></ol>
<p>AQE's skew handling works for joins. A skewed <code>groupBy</code> that collects lists still has to be handled by you.</p>
<p>A huge partition can also kill the task.</p>`,
      `<p>199 tasks מסתיימים ב-30 שניות, ואחד רץ שעה. אחרי shuffle, כל השורות של מפתח נמצאות ב-partition אחד. אם מפתח אחד נפוץ הרבה יותר מהשאר (null, בוט, או הלקוח הגדול ביותר שלך), task אחד מקבל את רוב העבודה. לזה קוראים <strong>skew</strong>, ועוד executors לא עוזרים, כי task רץ על ליבה אחת.</p>
<p>מתקנים בסדר הזה:</p>
<ol><li><strong>מסתכלים על המפתח:</strong> <code>groupBy(key).count().orderBy(desc("count"))</code>.</li><li><strong>מסירים אותו</strong> אם הוא זבל. מפתחות null אף פעם לא מתאימים ב-inner join.</li><li><strong>עושים broadcast</strong> לצד השני, אם הוא קטן מספיק.</li><li><strong>נותנים ל-AQE לעבוד.</strong> המנגנון Adaptive Query Execution פעיל כברירת מחדל. הוא מפצל partition של join שגדול פי 5 מהחציון ועובר 256 MB, וממזג partitions זעירים.</li><li><strong>מוסיפים salt למפתח:</strong> מספר אקראי בין 0 ל-15 בצד הגדול, ו-16 עותקים של הצד הקטן. מפתח כבד אחד הופך ל-16 קלים יותר.</li></ol>
<p>הטיפול של AQE ב-skew עובד על joins. ב-<code>groupBy</code> לא מאוזן שאוסף רשימות עדיין צריך לטפל לבד.</p>
<p>partition ענק יכול גם להרוג את ה-task.</p>`),
    sec("Memory: where 8 GB goes", "זיכרון: לאן הולכים 8 GB",
      `<p>You asked for 8 GB. Follow the number as it shrinks:</p>
${pre(`
--executor-memory 8g --executor-cores 4

container asked from Kubernetes / YARN = 8 GB + 10% overhead      = 8.8 GB
unified memory (execution + cache)     = (8192 - 300) x 0.6       = 4.6 GB
per running task                       = 4.6 GB / 4 cores         = 1.15 GB`)}
<p>Each of the four tasks really has about 1.15 GB. If that isn't enough, the symptom says which memory ran out:</p>
<ul><li><strong>Spill:</strong> the task doesn't fit, so Spark writes to disk. Slow, not broken. Use more and smaller partitions.</li><li><strong>Java heap OOM:</strong> one partition or one record is too big. Check for skew before adding memory.</li><li><strong>Container killed, exit 137:</strong> memory outside the heap, often Python workers. Raise <code>spark.executor.memoryOverhead</code>.</li><li><strong>Driver OOM:</strong> somebody called <code>collect()</code> or <code>toPandas()</code> on a large result.</li></ul>
<p>About 4 or 5 cores for each executor is a good start. Set shuffle partitions so that each holds roughly 100 to 200 MB: a 100 GB shuffle needs about 700, not the default 200.</p>
<p>Which of these causes is yours?</p>`,
      `<p>ביקשת 8 GB. עקוב אחרי המספר שהולך וקטן:</p>
${pre(`
--executor-memory 8g --executor-cores 4

container asked from Kubernetes / YARN = 8 GB + 10% overhead      = 8.8 GB
unified memory (execution + cache)     = (8192 - 300) x 0.6       = 4.6 GB
per running task                       = 4.6 GB / 4 cores         = 1.15 GB`)}
<p>לכל אחד מארבעת ה-tasks יש בפועל בערך 1.15 GB. כשזה לא מספיק, הסימפטום אומר איזה זיכרון נגמר:</p>
<ul><li><strong>Spill:</strong> ה-task לא נכנס בזיכרון, ולכן Spark כותב לדיסק. זה איטי, לא שבור. משתמשים ביותר partitions קטנים.</li><li><strong>Java heap OOM:</strong> partition או רשומה אחת גדולים מדי. בודקים skew לפני שמוסיפים זיכרון.</li><li><strong>ה-container נהרג עם קוד 137:</strong> זיכרון מחוץ ל-heap, לרוב תהליכי Python. מעלים את <code>spark.executor.memoryOverhead</code>.</li><li><strong>Driver OOM:</strong> מישהו קרא ל-<code>collect()</code> או ל-<code>toPandas()</code> על תוצאה גדולה.</li></ul>
<p>בערך 4 או 5 ליבות לכל executor הן התחלה טובה. את מספר ה-shuffle partitions קובעים כך שכל אחד יחזיק בערך 100 עד 200 MB: ל-shuffle של 100 GB צריך בערך 700, ולא את ברירת המחדל של 200.</p>
<p>איך יודעים איזו מהסיבות היא שלך?</p>`),
    sec("Read the UI in five minutes", "לקרוא את ה-UI בחמש דקות",
      `<p>Open the Spark UI and go through it in this order:</p>
<ol><li><strong>SQL:</strong> the plan with real row counts. Did the filter reach the scan? Which join was chosen?</li><li><strong>Stages:</strong> sort by duration. One usually takes most of the time.</li><li><strong>Inside it, the summary:</strong> compare the median with the max. A max 50 times higher is skew. If everything is slow, it's volume.</li><li><strong>Spill columns:</strong> anything above zero means partitions are too big.</li><li><strong>GC time:</strong> above 10% of task time means memory pressure.</li></ol>
<p>The UI disappears with the job, so turn on event logs and a History Server.</p>
<blockquote>💡 Running on spot machines? Losing an executor also loses its shuffle files, and stages run again. Keep the driver on demand, and enable decommissioning so that blocks move before the machine goes.</blockquote>
<p>Now tonight's job is easy to read. One task far above the median is skew, so the extra executors only waited. Remember: read less, move less, then split what's too heavy. Next: <a href="#/lesson/data-lakehouse-formats">lakehouse table formats</a> and <a href="#/lesson/airflow-orchestration">Airflow</a>.</p>`,
      `<p>פתח את ה-Spark UI ועבור עליו בסדר הזה:</p>
<ol><li><strong>לשונית SQL:</strong> התוכנית עם מספרי שורות אמיתיים. האם הסינון הגיע לקריאה? איזה join נבחר?</li><li><strong>Stages:</strong> ממיינים לפי זמן. בדרך כלל stage אחד לוקח את רוב הזמן.</li><li><strong>בתוכו, הסיכום:</strong> משווים בין החציון למקסימום. מקסימום גבוה פי 50 הוא skew. אם הכול איטי, זו כמות.</li><li><strong>עמודות Spill:</strong> כל ערך מעל אפס אומר שה-partitions גדולים מדי.</li><li><strong>זמן GC:</strong> מעל 10% מזמן ה-task אומר לחץ על הזיכרון.</li></ol>
<p>ה-UI נעלם יחד עם ה-job, ולכן מפעילים event logs ו-History Server.</p>
<blockquote>💡 רצים על מכונות spot? כש-executor הולך לאיבוד, גם קובצי ה-shuffle שלו הולכים, ו-stages רצים שוב. משאירים את ה-driver על on-demand, ומפעילים decommissioning כדי שה-blocks יעברו לפני שהמכונה נעלמת.</blockquote>
<p>עכשיו קל לקרוא את ה-job של הלילה. task אחד שרחוק מאוד מהחציון הוא skew, וה-executors שנוספו רק חיכו. זכור את הסדר: לקרוא פחות, להעביר פחות, ואז לפצל את מה שכבד מדי. מכאן המשך אל <a href="#/lesson/data-lakehouse-formats">הפורמטים של lakehouse</a> או אל <a href="#/lesson/airflow-orchestration">Airflow ותזמור</a>.</p>`)
  ],
  handsOn: [
    { cmd: "spark-submit --conf spark.sql.shuffle.partitions=700 --conf spark.eventLog.enabled=true --executor-memory 8g --executor-cores 4 job.py", what: b("Submit with a sensible shuffle size and event logs.", "הרצה עם גודל shuffle סביר ועם event logs.") },
    { cmd: "df.explain(\"formatted\")", what: b("Print the plan before running. Every Exchange line is a shuffle.", "הדפסת התוכנית לפני הרצה. כל שורת Exchange היא shuffle.") },
    { cmd: "df.groupBy(spark_partition_id()).count().orderBy(\"count\", ascending=False).show(5)", what: b("Are rows spread evenly between partitions?", "האם השורות מפוזרות באופן אחיד בין ה-partitions?") }
  ],
  mnemonic: b("Read less, move less, split the piano.", "לקרוא פחות, להעביר פחות, לפרק את הפסנתר."),
  pitfalls: [
    b("Adding executors to a skewed job. One task still runs on one core, and you pay for 99 idle ones.", "להוסיף executors ל-job עם skew. task אחד עדיין רץ על ליבה אחת, ואתה משלם על 99 שמחכות."),
    b("Writing 700 tiny files for each day. The next job pays. Use <code>coalesce</code> or <code>repartition</code>, or let the table format compact.", "לכתוב 700 קבצים זעירים לכל יום. ה-job הבא משלם. משתמשים ב-<code>coalesce</code> או <code>repartition</code>, או נותנים ל-table format לעשות compaction."),
    b("A Python UDF for something Spark already has. Every row travels to Python and back. Prefer built-in functions, or a pandas UDF.", "Python UDF למשהו שכבר קיים ב-Spark. כל שורה נוסעת ל-Python וחזרה. עדיף פונקציות מובנות, או pandas UDF."),
    b("Upgrading to Spark 4 without testing. ANSI SQL mode is on by default, so a bad cast fails the job where it used to return null.", "שדרוג ל-Spark 4 בלי בדיקה. מצב ANSI SQL פעיל כברירת מחדל, ולכן cast לא תקין מכשיל את ה-job במקום להחזיר null.")
  ],
  interview: [
    { q: b("A nightly job went from 40 minutes to 4 hours. How do you investigate?", "job לילי עלה מ-40 דקות ל-4 שעות. איך חוקרים?"), a: b("Compare two runs in the History Server: input size first, then the plan, then the longest stage. If a broadcast join became sort-merge, a table passed the threshold. If max is far above the median, it's skew. If all tasks are slow, I look at input growth, small files, spill and the machines.", "משווים שתי ריצות ב-History Server: קודם גודל הקלט, אחר כך התוכנית, ואז ה-stage הארוך ביותר. אם broadcast join הפך ל-sort-merge, טבלה עברה את הסף. אם המקסימום רחוק מהחציון, זה skew. אם כל ה-tasks איטיים, בודקים גידול בקלט, קבצים קטנים, spill ואת המכונות.") },
    { q: b("repartition or coalesce?", "repartition או coalesce?"), a: b("<code>repartition(n)</code> does a full shuffle and gives even partitions. <code>coalesce(n)</code> only merges existing ones, with no shuffle, so it is cheap but may be uneven. It can also reduce the parallelism of the step before it.", "הפעולה <code>repartition(n)</code> עושה shuffle מלא ונותנת partitions אחידים. הפעולה <code>coalesce(n)</code> רק ממזגת קיימים בלי shuffle, ולכן היא זולה, אבל עלולה להיות לא אחידה. היא גם יכולה להוריד את המקביליות של השלב שלפניה.") }
  ],
  quiz: [
    { q: b("What ends a stage?", "מה מסיים stage?"), options: [b("A filter", "filter"), b("A shuffle", "shuffle"), b("A new column", "עמודה חדשה"), b("A comment in the code", "הערה בקוד")], answer: 1, explain: b("Data must be regrouped over the network before going on.", "צריך לקבץ מחדש את הנתונים דרך הרשת לפני שממשיכים.") },
    { q: b("Median task 20 s, max 55 min. What is it?", "חציון של 20 שניות, מקסימום של 55 דקות. מה זה?"), options: [b("Slow network", "רשת איטית"), b("Too few executors", "מעט מדי executors"), b("Skew", "skew"), b("A cold cache", "cache קר")], answer: 2, explain: b("One partition holds much more data than the others.", "ב-partition אחד יש הרבה יותר נתונים מבאחרים.") },
    { q: b("Joining a 2 TB table with a 5 MB table. What do you want to see in the plan?", "join בין טבלה של 2 TB לטבלה של 5 MB. מה רוצים לראות בתוכנית?"), options: [b("BroadcastHashJoin", "BroadcastHashJoin"), b("SortMergeJoin", "SortMergeJoin"), b("CartesianProduct", "CartesianProduct"), b("Two Exchange steps", "שני שלבי Exchange")], answer: 0, explain: b("The small table is copied to every executor, and 2 TB stay in place.", "הטבלה הקטנה מועתקת לכל executor, ו-2 TB נשארים במקום.") }
  ],
  related: ["pr-big-data", "lang-scala-essentials", "data-lakehouse-formats", "data-stream-processing", "hadoop-in-production"]
});

// ================================================================== Airflow
INFRA.lessons.push({
  id: "airflow-orchestration", track: "data", order: 45, icon: "🌬️", level: 2, minutes: 13,
  title: b("Airflow and Orchestration: DAGs, Retries and Backfills", "Airflow ותזמור: DAGs, ניסיונות חוזרים ו-backfill"),
  tldr: b("An orchestrator decides what runs, when, in what order and what happens on failure. It shouldn't do the heavy work itself. The property that matters most is yours to build: a task that can run twice for the same date and leave the same result. With it, retries and backfills are boring.",
          "orchestrator מחליט מה רץ, מתי, באיזה סדר ומה קורה בכישלון. הוא לא אמור לעשות את העבודה הכבדה בעצמו. התכונה הכי חשובה היא באחריותך: task שאפשר להריץ פעמיים לאותו תאריך ולקבל אותה תוצאה. כשהיא קיימת, ניסיונות חוזרים ו-backfill הם משעממים."),
  intro: b(`<p>Finance asks why last night's report is half empty. Nothing failed: every command ran on time. But loading the orders took longer than usual, and the report started before it finished.</p>
<p>We'll replace the guess with a real dependency, write a pipeline that can safely run twice, and recompute three months without hurting tonight's run.</p>`,
           `<p>מחלקת הכספים שואלת למה הדוח של אתמול חצי ריק. שום דבר לא נכשל, וכל פקודה רצה בזמן. אבל טעינת ההזמנות לקחה יותר מהרגיל, והדוח התחיל לפני שהיא הסתיימה.</p>
<p>נחליף את הניחוש לגבי השעה בתלות אמיתית, נכתוב pipeline שבטוח להריץ פעמיים, ונחשב איתו מחדש שלושה חודשים בלי לפגוע בריצה של הלילה.</p>`),
  analogy: b("A conductor plays no instrument. The conductor gives the cue, waits for the strings before bringing in the brass, and restarts from bar 40 when someone makes a mistake.",
             "מנצח לא מנגן בשום כלי. הוא נותן את הסימן, מחכה לכלי המיתר לפני שהוא מכניס את כלי הנשיפה, וחוזר לתיבה 40 כשמישהו טועה."),
  sections: [
    sec("Why not cron?", "למה לא cron?",
      `<p>Cron starts a command at a time, and that's all it knows. At 02:00 it loads orders, and at 03:00 it builds the report. One night the load takes 90 minutes, the report runs on half the data, and nobody knows. An <strong>orchestrator</strong> knows what depends on what:</p>
<table><tr><th>Need</th><th>cron</th><th>Orchestrator</th></tr><tr><td>B only after A succeeded</td><td>guess the time</td><td>a dependency</td></tr><tr><td>Retry with a delay</td><td>write it yourself</td><td>one parameter</td></tr><tr><td>Run last March again</td><td>a manual script</td><td>a backfill</td></tr><tr><td>What ran, how long, which log</td><td>search servers</td><td>a screen</td></tr></table>
<p>One independent nightly command is still fine in cron or a Kubernetes CronJob. Our report isn't independent, so let's write it properly.</p>`,
      `<p>cron מפעיל פקודה בשעה מסוימת, וזה כל מה שהוא יודע. ב-02:00 טוענים הזמנות, וב-03:00 בונים דוח. לילה אחד הטעינה לוקחת 90 דקות, הדוח רץ על חצי מהנתונים, ואף אחד לא יודע. <strong>Orchestrator</strong> יודע מה תלוי במה:</p>
<table><tr><th>צורך</th><th>cron</th><th>Orchestrator</th></tr><tr><td>להריץ B רק אחרי ש-A הצליח</td><td>לנחש שעה</td><td>תלות</td></tr><tr><td>ניסיון חוזר עם השהיה</td><td>לכתוב לבד</td><td>פרמטר אחד</td></tr><tr><td>להריץ שוב את מרץ</td><td>script ידני</td><td>backfill</td></tr><tr><td>מה רץ, כמה זמן ואיפה הלוג</td><td>לחפש בשרתים</td><td>מסך אחד</td></tr></table>
<p>פקודה לילית אחת שלא תלויה בכלום עדיין מתאימה ל-cron או ל-CronJob של Kubernetes. הדוח שלנו כן תלוי, אז נכתוב אותו כמו שצריך.</p>`),
    sec("A DAG you can run twice", "DAG שאפשר להריץ פעמיים",
      `<p>In Airflow a pipeline is a <strong>DAG</strong>: Python code that lists tasks and their order. Follow the variable <code>ds</code>, and the last lines, where the order is set:</p>
${pre(`
from datetime import datetime, timedelta
from airflow.sdk import dag, task

@dag(schedule="0 2 * * *", start_date=datetime(2026, 1, 1), catchup=False,
     max_active_runs=1,
     default_args={"retries": 3, "retry_delay": timedelta(minutes=5),
                   "execution_timeout": timedelta(hours=1)})
def daily_orders():
    @task
    def load(ds=None):                       # ds = the date this run is about
        path = f"s3://lake/orders/day={ds}/"
        overwrite_partition(path, read_orders(day=ds))
        return path                          # a small value, not the data

    @task
    def check(path):
        if count_rows(path) == 0:
            raise ValueError(f"no rows in {path}")

    check(load())

daily_orders()`)}
<p><code>check(load())</code> is the dependency that cron couldn't express. The retries can run <code>load</code> again at any moment, and three rules make that safe:</p>
<ul><li><strong>Use the run's date, never <code>now()</code>.</strong> A rerun in June for March must read March.</li><li><strong>Overwrite one partition</strong>, or MERGE by key. Never a plain append: a retry would double the rows.</li><li><strong>Pass paths between tasks, not data.</strong> Returned values are kept in the metadata database.</li></ul>
<p>That database is one of several parts that somebody has to run.</p>`,
      `<p>ב-Airflow, pipeline הוא <strong>DAG</strong>: קוד Python שמפרט tasks ואת הסדר ביניהם. עקוב אחרי המשתנה <code>ds</code>, ואחרי השורות האחרונות, שקובעות את הסדר:</p>
${pre(`
from datetime import datetime, timedelta
from airflow.sdk import dag, task

@dag(schedule="0 2 * * *", start_date=datetime(2026, 1, 1), catchup=False,
     max_active_runs=1,
     default_args={"retries": 3, "retry_delay": timedelta(minutes=5),
                   "execution_timeout": timedelta(hours=1)})
def daily_orders():
    @task
    def load(ds=None):                       # ds = the date this run is about
        path = f"s3://lake/orders/day={ds}/"
        overwrite_partition(path, read_orders(day=ds))
        return path                          # a small value, not the data

    @task
    def check(path):
        if count_rows(path) == 0:
            raise ValueError(f"no rows in {path}")

    check(load())

daily_orders()`)}
<p>השורה <code>check(load())</code> היא התלות ש-cron לא ידע לבטא. ניסיון חוזר יכול להריץ שוב את <code>load</code> בכל רגע, ושלושה כללים הופכים את זה לבטוח:</p>
<ul><li><strong>משתמשים בתאריך של הריצה, אף פעם לא ב-<code>now()</code>.</strong> הרצה חוזרת ביוני עבור מרץ חייבת לקרוא את מרץ.</li><li><strong>דורסים partition אחד</strong>, או עושים MERGE לפי מפתח. לא append רגיל: ניסיון חוזר היה מכפיל את השורות.</li><li><strong>מעבירים בין tasks נתיבים ולא נתונים.</strong> ערכים מוחזרים נשמרים ב-DB של ה-metadata.</li></ul>
<p>ה-DB הזה הוא אחד מכמה חלקים שמישהו צריך לתפעל.</p>`),
    sec("The parts you operate", "החלקים שמתפעלים",
      `<p>Read the last column first. It tells you what users would notice:</p>
<table><tr><th>Part</th><th>Job</th><th>If it dies</th></tr><tr><td>Scheduler</td><td>Decides which tasks are ready</td><td>Nothing new starts. Run two.</td></tr><tr><td>DAG processor</td><td>Parses your Python files</td><td>Changes don't appear</td></tr><tr><td>API server</td><td>The UI, and the interface workers talk to</td><td>No UI, and workers can't report</td></tr><tr><td>Triggerer</td><td>Waits for thousands of external events cheaply</td><td>Deferred tasks stay waiting</td></tr><tr><td>Workers or pods</td><td>Run the tasks</td><td>Tasks fail and are retried</td></tr><tr><td>Metadata DB (Postgres)</td><td>All state</td><td>Everything stops. Back it up and make it highly available.</td></tr></table>
<p>In Airflow 3 tasks talk to the API server and no longer directly to the database. You also choose where they run. The <strong>KubernetesExecutor</strong> starts a pod for each task: good isolation, and some seconds of startup. The <strong>CeleryExecutor</strong> keeps warm workers, which is better for many short tasks.</p>
<p>Now the DAG runs every night. What about the nights that already ran with a bug?</p>`,
      `<p>קרא קודם את העמודה האחרונה. היא אומרת מה המשתמשים ירגישו:</p>
<table><tr><th>חלק</th><th>תפקיד</th><th>אם הוא נופל</th></tr><tr><td>Scheduler</td><td>מחליט אילו tasks מוכנים</td><td>שום דבר חדש לא מתחיל. מריצים שניים.</td></tr><tr><td>DAG processor</td><td>קורא את קובצי ה-Python</td><td>שינויים לא מופיעים</td></tr><tr><td>API server</td><td>ה-UI, והממשק שה-workers מדברים איתו</td><td>אין UI, וה-workers לא יכולים לדווח</td></tr><tr><td>Triggerer</td><td>מחכה בזול לאלפי אירועים חיצוניים</td><td>tasks מסוג deferred נשארים בהמתנה</td></tr><tr><td>Workers או pods</td><td>מריצים את ה-tasks</td><td>ה-tasks נכשלים ומנסים שוב</td></tr><tr><td>Metadata DB (Postgres)</td><td>כל ה-state</td><td>הכול נעצר. מגבים אותו ודואגים לו ל-HA.</td></tr></table>
<p>ב-Airflow 3 ה-tasks מדברים עם ה-API server ולא ישירות עם ה-DB. אתה גם בוחר איפה הם רצים. ה-<strong>KubernetesExecutor</strong> מפעיל pod לכל task: בידוד טוב, וכמה שניות עלייה. ה-<strong>CeleryExecutor</strong> מחזיק workers חמים, ועדיף להרבה tasks קצרים.</p>
<p>עכשיו ה-DAG רץ כל לילה. ומה עם הלילות שכבר רצו עם באג?</p>`),
    sec("Backfill without hurting production", "backfill בלי לפגוע בפרודקשן",
      `<p>You fixed the bug and need to recompute 90 days. This is a <strong>backfill</strong>. Started all at once, 90 Spark jobs take the cluster from tonight's run, so go slowly:</p>
<ol><li>Run one day, and compare it with the old result.</li><li>Run the rest with a limit, for example 3 at a time, in a <strong>pool</strong> with low priority.</li><li>Write to a new table or branch, validate it, and swap.</li><li>Tell whoever reads the table that numbers will change.</li></ol>
<p>The limit is the last flag here:</p>
${pre(`airflow backfill create --dag-id daily_orders \\
  --from-date 2026-09-01 --to-date 2026-11-30 --max-active-runs 3`)}
<p>Finally, alert on the result being <strong>late</strong>, not only on failure. "The table is ready by 06:00" is what users feel, and it also catches a scheduler that stopped.</p>`,
      `<p>תיקנת את הבאג וצריך לחשב מחדש 90 ימים. לזה קוראים <strong>backfill</strong>. אם מפעילים הכול ביחד, 90 jobs של Spark לוקחים את ה-cluster מהריצה של הלילה, ולכן מתקדמים לאט:</p>
<ol><li>מריצים יום אחד ומשווים לתוצאה הישנה.</li><li>מריצים את השאר עם מגבלה, למשל 3 במקביל, בתוך <strong>pool</strong> עם priority נמוך.</li><li>כותבים לטבלה חדשה או ל-branch, בודקים, ואז מחליפים.</li><li>מודיעים למי שקורא את הטבלה שהמספרים ישתנו.</li></ol>
<p>המגבלה היא ה-flag האחרון כאן:</p>
${pre(`airflow backfill create --dag-id daily_orders \\
  --from-date 2026-09-01 --to-date 2026-11-30 --max-active-runs 3`)}
<p>ולבסוף, מגדירים התראה על תוצאה <strong>מאחרת</strong>, ולא רק על כישלון. "הטבלה מוכנה עד 06:00" זה מה שהמשתמשים מרגישים, וזה תופס גם scheduler שנעצר.</p>`),
    sec("Which orchestrator?", "איזה orchestrator?",
      `<p>Airflow isn't the only one. Look for the row that describes your work:</p>
<table><tr><th>Tool</th><th>Good for</th></tr><tr><td>Airflow</td><td>The common choice: many integrations, many people who know it, managed versions in the big clouds</td></tr><tr><td>Dagster</td><td>Thinking in data assets, local development and tests</td></tr><tr><td>Prefect</td><td>Python flows with little ceremony</td></tr><tr><td>Argo Workflows</td><td>Containers on Kubernetes, not only data</td></tr><tr><td>Temporal</td><td>Long business processes in application code, not nightly data</td></tr><tr><td>Step Functions, Workflows</td><td>A few steps inside one cloud, with nothing to run</td></tr></table>
<p>With any of them, last night's report would have waited for the orders. The tool gives you order and retries. You build the rest: a task that gives the same result each time it runs for a date. Next: <a href="#/lesson/pr-idempotency">idempotency</a> and <a href="#/lesson/data-quality-observability">data quality</a>.</p>`,
      `<p>Airflow הוא לא הכלי היחיד שעושה את זה. חפש את השורה שמתארת את העבודה שלך:</p>
<table><tr><th>כלי</th><th>מתאים ל</th></tr><tr><td>Airflow</td><td>הבחירה הנפוצה: הרבה אינטגרציות, הרבה אנשים שמכירים, וגרסאות מנוהלות בעננים הגדולים</td></tr><tr><td>Dagster</td><td>חשיבה במונחי נכסי נתונים, פיתוח מקומי וטסטים</td></tr><tr><td>Prefect</td><td>תהליכי Python עם מעט טקסיות</td></tr><tr><td>Argo Workflows</td><td>קונטיינרים על Kubernetes, לא רק נתונים</td></tr><tr><td>Temporal</td><td>תהליכים עסקיים ארוכים בקוד האפליקציה, לא נתונים ליליים</td></tr><tr><td>Step Functions, Workflows</td><td>כמה צעדים בתוך ענן אחד, בלי לתפעל כלום</td></tr></table>
<p>עם כל אחד מהם, הדוח של אתמול היה מחכה להזמנות. הכלי נותן לך סדר וניסיונות חוזרים. את החלק החשוב אתה בונה: task שנותן אותה תוצאה בכל פעם שהוא רץ לאותו תאריך. על זה תוכל לקרוא בשיעור על <a href="#/lesson/pr-idempotency">idempotency</a>, ועל טבלאות חצי ריקות בשיעור על <a href="#/lesson/data-quality-observability">איכות נתונים</a>.</p>`)
  ],
  handsOn: [
    { cmd: "airflow dags test daily_orders 2026-12-01", what: b("Run the whole DAG once for one date, locally.", "הרצה מקומית של כל ה-DAG לתאריך אחד.") },
    { cmd: "airflow dags list-import-errors", what: b("A DAG is missing from the UI? A Python import error is the usual reason.", "DAG חסר ב-UI? בדרך כלל הסיבה היא שגיאת import ב-Python.") },
    { cmd: "airflow pools set backfill 3 'low priority recompute'", what: b("A pool with 3 slots, so a backfill can't take everything.", "pool עם 3 מקומות, כדי ש-backfill לא ייקח הכול.") }
  ],
  mnemonic: b("The conductor doesn't play. Same date in, same result out.", "המנצח לא מנגן. אותו תאריך נכנס, אותה תוצאה יוצאת."),
  pitfalls: [
    b("A database query at the top level of a DAG file. It runs each time the file is parsed, all day long. Put it inside a task.", "שאילתה ל-DB ברמה העליונה של קובץ ה-DAG. היא רצה בכל פעם שהקובץ נקרא, כל היום. מכניסים אותה לתוך task."),
    b("Processing large data with pandas in an Airflow worker. It takes memory from every other task. Send the work to Spark or the warehouse.", "עיבוד נתונים גדולים עם pandas בתוך worker של Airflow. זה לוקח זיכרון מכל שאר ה-tasks. שולחים את העבודה ל-Spark או למחסן הנתונים."),
    b("Hundreds of sensors that each hold a worker while waiting. Use deferrable operators, or schedule on assets.", "מאות sensors שכל אחד מהם תופס worker בזמן ההמתנה. משתמשים ב-deferrable operators, או מתזמנים לפי assets."),
    b("Retries on a task that isn't idempotent, such as sending invoices. Three retries are three invoices.", "ניסיונות חוזרים על task שאינו idempotent, כמו שליחת חשבוניות. שלושה ניסיונות הם שלוש חשבוניות.")
  ],
  interview: [
    { q: b("How do you make a daily pipeline safe to rerun?", "איך הופכים pipeline יומי לבטוח להרצה חוזרת?"), a: b("Each run handles a fixed date interval that it gets as a parameter. It overwrites exactly that partition in one atomic commit, or merges by key. External side effects get an idempotency key derived from the date. Then retry, clear and backfill are the same operation.", "כל ריצה מטפלת בטווח תאריכים קבוע שמתקבל כפרמטר. היא דורסת בדיוק את ה-partition הזה ב-commit אטומי אחד, או עושה merge לפי מפתח. פעולות החוצה מקבלות idempotency key שנגזר מהתאריך. ואז ניסיון חוזר, clear ו-backfill הם אותה פעולה.") }
  ],
  quiz: [
    { q: b("What should a task return to the next one?", "מה task צריך להחזיר ל-task הבא?"), options: [b("The whole DataFrame", "את כל ה-DataFrame"), b("Nothing, ever", "אף פעם כלום"), b("A path or an id", "נתיב או מזהה"), b("A database connection", "חיבור ל-DB")], answer: 2, explain: b("Return values are stored in the metadata database. Large data belongs in storage.", "הערכים המוחזרים נשמרים ב-DB של ה-metadata. נתונים גדולים שייכים לאחסון.") },
    { q: b("Why is append dangerous with retries?", "למה append מסוכן עם ניסיונות חוזרים?"), options: [b("It is slow", "הוא איטי"), b("A second run adds the same rows again", "ריצה שנייה מוסיפה שוב את אותן שורות"), b("Airflow forbids it", "Airflow אוסר עליו"), b("It locks the scheduler", "הוא נועל את ה-scheduler")], answer: 1, explain: b("Overwrite the partition or merge by key.", "דורסים את ה-partition או עושים merge לפי מפתח.") },
    { q: b("Which alert catches a scheduler that stopped?", "איזו התראה תופסת scheduler שנעצר?"), options: [b("Table not updated by 06:00", "הטבלה לא עודכנה עד 06:00"), b("Task failed", "task נכשל"), b("Worker CPU is high", "CPU גבוה ב-worker"), b("Too many retries", "יותר מדי ניסיונות")], answer: 0, explain: b("A stopped scheduler fails no task. Only freshness shows it.", "scheduler שנעצר לא מכשיל שום task. רק טריות הנתונים מגלה את זה.") }
  ],
  related: ["data-quality-observability", "spark-performance", "k8s-jobs-cronjobs", "mlops-training-pipelines", "pr-idempotency"]
});

// ================================================================== Trino
INFRA.lessons.push({
  id: "trino-query-engines", track: "data", order: 46, icon: "🔱", level: 3, minutes: 11,
  title: b("SQL on the Lake: Trino, Pruning and Choosing an Engine", "SQL על ה-lake: Trino, דילוג על קבצים ובחירת מנוע"),
  tldr: b("Trino is a query engine without storage: it reads files in your lake and tables in other databases, joins them in memory and returns rows in seconds. Speed comes mostly from files it never opens. So partitioning, file size and statistics matter more than adding workers.",
          "Trino הוא מנוע שאילתות בלי אחסון: הוא קורא קבצים ב-lake וטבלאות ב-DBs אחרים, מחבר אותם בזיכרון ומחזיר שורות בשניות. המהירות באה בעיקר מקבצים שהוא בכלל לא פותח. לכן partitioning, גודל קובץ וסטטיסטיקות חשובים יותר מהוספת workers."),
  intro: b(`<p>An analyst asks for the number of purchases on one day in December. The query runs for minutes and reads three years of events. The team's first idea is to double the workers.</p>
<p>That would only read the same data faster. We'll see how Trino runs a query, how to make it skip almost everything, and when to pick a different engine.</p>`,
           `<p>אנליסט מבקש את מספר הרכישות ביום אחד בדצמבר. השאילתה רצה דקות וקוראת שלוש שנים של אירועים. הרעיון הראשון בצוות הוא להכפיל את ה-workers.</p>
<p>זה רק היה קורא את אותם נתונים מהר יותר. נראה איך Trino מריץ שאילתה, איך גורמים לו לדלג כמעט על הכול, ומתי לבחור מנוע אחר.</p>`),
  analogy: b("A research assistant with a hundred interns. If the books are catalogued, they open three. If they aren't, a hundred interns read the entire library, and quickly, and you pay for all of it.",
             "עוזר מחקר עם מאה מתמחים. אם הספרים מקוטלגים, הם פותחים שלושה. אם לא, מאה מתמחים קוראים את כל הספרייה, מהר, ואתה משלם על הכול."),
  sections: [
    sec("How a query runs", "איך שאילתה רצה",
      `<p>Trino stores nothing. It reads files that are already in the lake:</p>
<ol><li>The <strong>coordinator</strong> parses the SQL, reads table metadata from the catalog (Glue, Hive Metastore, an Iceberg REST catalog) and makes a plan.</li><li>It divides the files into <strong>splits</strong> and hands them to <strong>workers</strong>.</li><li>Workers read, filter and exchange data in memory, streaming from stage to stage without waiting for a full stage to end.</li></ol>
<p>This is why it answers in seconds, and also why a worker that dies normally fails the query. For long ETL, turn on <strong>fault-tolerant execution</strong> (<code>retry-policy=TASK</code>), which stores intermediate data in object storage, or use Spark.</p>
<p>A cluster has one coordinator, so it's a single point of failure. Run two clusters behind a gateway if analysts can't wait.</p>
<p>Our slow query was lost already in step 1, where the plan decides which files to read.</p>`,
      `<p>Trino לא שומר כלום. הוא קורא קבצים שכבר נמצאים ב-lake:</p>
<ol><li>ה-<strong>coordinator</strong> מפרש את ה-SQL, קורא metadata מה-catalog (Glue, Hive Metastore או Iceberg REST catalog) ובונה תוכנית.</li><li>הוא מחלק את הקבצים ל-<strong>splits</strong> ונותן אותם ל-<strong>workers</strong>.</li><li>ה-workers קוראים, מסננים ומחליפים נתונים בזיכרון, בזרימה משלב לשלב, בלי לחכות ששלב יסתיים.</li></ol>
<p>לכן הוא עונה בשניות, ולכן גם worker שנופל בדרך כלל מכשיל את השאילתה. ל-ETL ארוך מפעילים <strong>fault-tolerant execution</strong> (<code>retry-policy=TASK</code>), ששומר נתוני ביניים ב-object storage, או משתמשים ב-Spark.</p>
<p>לכל cluster יש coordinator אחד, ולכן הוא SPOF. אם האנליסטים לא יכולים לחכות, מריצים שני clusters מאחורי gateway.</p>
<p>השאילתה האיטית שלנו הפסידה כבר בצעד הראשון: התוכנית קובעת אילו קבצים נקראים.</p>`),
    sec("The fastest byte is the one you don't read", "הבייט המהיר ביותר הוא זה שלא קוראים",
      `<p>Our table has 3 years of events: 50 TB in Parquet. The query asks for one day and 3 columns out of 60. Watch the last column shrink:</p>
<table><tr><th>Layer</th><th>Skips</th><th>Left to read</th></tr><tr><td>Partition by day</td><td>1,094 days out of 1,095</td><td>about 46 GB</td></tr><tr><td>Columnar format</td><td>57 columns</td><td>about 2.3 GB, if the columns are similar in size</td></tr><tr><td>Min/max statistics, with data sorted by customer</td><td>Most row groups</td><td>perhaps 100 MB</td></tr></table>
<p>So why did the analyst's query read everything? The common mistake is to hide the partition column in a function:</p>
${pre(`
-- may read everything: the engine can't always match the function to the partition
WHERE date_format(event_time, '%Y-%m-%d') = '2026-12-01'

-- reads one day
WHERE event_time >= TIMESTAMP '2026-12-01' AND event_time < TIMESTAMP '2026-12-02'`)}
<p>The second gives the engine a plain range to compare with the partitions.</p>
<p>File size matters too: aim for 128 MB to 1 GB. Ten thousand files of 1 MB can be slower than ten of 1 GB, as every file is a separate request.</p>
<p>Even then, Trino isn't right for every question.</p>`,
      `<p>בטבלה שלנו יש 3 שנים של אירועים: 50 TB ב-Parquet. השאילתה מבקשת יום אחד ו-3 עמודות מתוך 60. ראה איך העמודה האחרונה מתכווצת:</p>
<table><tr><th>שכבה</th><th>על מה מדלגים</th><th>מה נשאר לקרוא</th></tr><tr><td>חלוקה ל-partitions לפי יום</td><td>1,094 ימים מתוך 1,095</td><td>בערך 46 GB</td></tr><tr><td>פורמט עמודתי</td><td>57 עמודות</td><td>בערך 2.3 GB, אם העמודות בגודל דומה</td></tr><tr><td>סטטיסטיקות min/max, כשהנתונים ממוינים לפי לקוח</td><td>רוב ה-row groups</td><td>אולי 100 MB</td></tr></table>
<p>אז למה השאילתה של האנליסט קראה הכול? הטעות הנפוצה היא להסתיר את עמודת ה-partition בתוך פונקציה:</p>
${pre(`
-- may read everything: the engine can't always match the function to the partition
WHERE date_format(event_time, '%Y-%m-%d') = '2026-12-01'

-- reads one day
WHERE event_time >= TIMESTAMP '2026-12-01' AND event_time < TIMESTAMP '2026-12-02'`)}
<p>הצורה השנייה נותנת למנוע טווח פשוט, שאפשר להשוות ל-partitions.</p>
<p>גם גודל הקובץ חשוב. שואפים ל-128 MB עד 1 GB. עשרת אלפים קבצים של 1 MB יכולים להיות איטיים יותר מעשרה קבצים של 1 GB, כי כל קובץ הוא בקשה נפרדת.</p>
<p>וגם אז, Trino לא מתאים לכל שאלה.</p>`),
    sec("Pick the engine by the question", "בוחרים מנוע לפי השאלה",
      `<p>Start from who is asking and how long they can wait:</p>
<table><tr><th>Question</th><th>Engine</th></tr><tr><td>Analysts exploring the lake, joins across sources</td><td>Trino, or Athena, which is based on it and managed</td></tr><tr><td>Heavy transformations for hours</td><td>Spark</td></tr><tr><td>Dashboards for customers, under 100 ms, many users</td><td>ClickHouse, Druid or Pinot</td></tr><tr><td>One company warehouse with nothing to run</td><td>BigQuery, Snowflake, Redshift</td></tr><tr><td>A few hundred GB on one machine</td><td>DuckDB</td></tr><tr><td>One order by its id</td><td>The operational database</td></tr></table>
<p>With an open table format such as Iceberg, several engines read the same table, so you can change the engine and keep the data.</p>
<p>If you chose Trino, many people share it.</p>`,
      `<p>מתחילים ממי ששואל, ומכמה זמן הוא יכול לחכות:</p>
<table><tr><th>שאלה</th><th>מנוע</th></tr><tr><td>אנליסטים שחוקרים את ה-lake, עם joins בין מקורות</td><td>Trino, או Athena שמבוסס עליו ומנוהל</td></tr><tr><td>טרנספורמציות כבדות של שעות</td><td>Spark</td></tr><tr><td>דשבורדים ללקוחות, מתחת ל-100 ms, הרבה משתמשים</td><td>ClickHouse, Druid או Pinot</td></tr><tr><td>מחסן אחד לכל החברה, בלי תפעול</td><td>BigQuery, Snowflake, Redshift</td></tr><tr><td>כמה מאות GB על מכונה אחת</td><td>DuckDB</td></tr><tr><td>הזמנה אחת לפי id</td><td>ה-DB התפעולי</td></tr></table>
<p>עם table format פתוח כמו Iceberg, כמה מנועים קוראים את אותה טבלה, ולכן אפשר להחליף מנוע ולהשאיר את הנתונים.</p>
<p>אם בחרת ב-Trino, הרבה אנשים חולקים עכשיו cluster אחד.</p>`),
    sec("Keep one query from hurting everyone", "ששאילתה אחת לא תפגע בכולם",
      `<p>One careless query can take the memory of all the others, unless you set these up:</p>
<ul><li><strong>Resource groups:</strong> limits on concurrency and memory for each team.</li><li><strong>Limits for each query:</strong> <code>query.max-memory</code>, <code>query.max-execution-time</code> and scanned bytes.</li><li><strong>Separate clusters</strong> for dashboards and for free exploration.</li><li><strong>Statistics:</strong> run <code>ANALYZE</code>, or the optimizer may build the hash table from the large side of a join.</li></ul>
<p><strong>Federation</strong>, such as joining the lake with production Postgres, is handy, but it sends real load to that database. Point it at a read replica.</p>
<p>As for our analyst: a plain date range, and the cluster stays the same size. First skip, then add workers. Next: <a href="#/lesson/data-lakehouse-formats">lakehouse table formats</a> and <a href="#/lesson/db-olap-columnar">columnar databases</a>.</p>`,
      `<p>שאילתה לא זהירה אחת יכולה לקחת את הזיכרון של כל האחרות. אלה ההגנות:</p>
<ul><li><strong>Resource groups:</strong> מגבלות מקביליות וזיכרון לכל צוות.</li><li><strong>מגבלות לכל שאילתה:</strong> <code>query.max-memory</code>, <code>query.max-execution-time</code> וכמות הבייטים שנסרקים.</li><li><strong>Clusters נפרדים</strong> לדשבורדים ולחקירה חופשית.</li><li><strong>סטטיסטיקות:</strong> מריצים <code>ANALYZE</code>, אחרת ה-optimizer עלול לבנות את טבלת ה-hash מהצד הגדול של ה-join.</li></ul>
<p><strong>Federation</strong>, למשל join בין ה-lake לבין Postgres בפרודקשן, הוא נוח, אבל הוא שולח עומס אמיתי ל-DB הזה. מכוונים אותו ל-read replica.</p>
<p>ומה עם האנליסט שלנו? טווח תאריכים פשוט, וה-cluster נשאר באותו גודל. קודם מדלגים, ורק אז מוסיפים workers. מכאן המשך אל <a href="#/lesson/data-lakehouse-formats">הפורמטים של lakehouse</a> או אל <a href="#/lesson/db-olap-columnar">DBs עמודתיים</a>.</p>`)
  ],
  handsOn: [
    { cmd: "EXPLAIN ANALYZE SELECT count(*) FROM lake.events WHERE event_time >= TIMESTAMP '2026-12-01';", what: b("Runs the query and shows how many rows and bytes were really read.", "מריץ את השאילתה ומראה כמה שורות ובייטים נקראו באמת.") },
    { cmd: "SELECT count(*), avg(file_size_in_bytes)/1048576 AS avg_mb FROM lake.\"events$files\";", what: b("Iceberg metadata: is there a small-files problem?", "ה-metadata של Iceberg: האם יש בעיית קבצים קטנים?") },
    { cmd: "ALTER TABLE lake.events EXECUTE optimize(file_size_threshold => '128MB');", what: b("Merge small files.", "מיזוג קבצים קטנים.") }
  ],
  mnemonic: b("Skip days, skip columns, skip blocks. Then add workers.", "מדלגים על ימים, על עמודות, על blocks. ורק אז מוסיפים workers."),
  pitfalls: [
    b("Partitioning by <code>user_id</code>. A million users means a million folders with tiny files. Partition by day, and sort or bucket by user.", "partition לפי <code>user_id</code>. מיליון משתמשים הם מיליון תיקיות עם קבצים זעירים. עושים partition לפי יום, וממיינים או עושים bucket לפי משתמש."),
    b("<code>SELECT *</code> on a wide table. It cancels the advantage of columns and you pay for every byte.", "<code>SELECT *</code> על טבלה רחבה. זה מבטל את היתרון של העמודות, ומשלמים על כל בייט."),
    b("A service that uses the lake for single-row lookups. It works in the demo and fails at 50 requests per second.", "שירות שמשתמש ב-lake לשליפה של שורה אחת. זה עובד בהדגמה ונופל ב-50 בקשות לשנייה.")
  ],
  interview: [
    { q: b("Trino or Spark?", "Trino או Spark?"), a: b("Trino streams in memory, so it's great for interactive SQL and normally restarts the query on failure. Spark writes shuffle data to disk and retries tasks, so it suits long, heavy transformations. Many platforms run both over the same Iceberg tables.", "Trino מזרים בזיכרון, ולכן הוא מצוין ל-SQL אינטראקטיבי, ובכישלון בדרך כלל מתחילים את השאילתה מחדש. Spark כותב את נתוני ה-shuffle לדיסק ומנסה שוב tasks, ולכן הוא מתאים לטרנספורמציות ארוכות וכבדות. הרבה פלטפורמות מריצות את שניהם על אותן טבלאות Iceberg.") }
  ],
  quiz: [
    { q: b("What is stored in Trino?", "מה נשמר ב-Trino?"), options: [b("All tables", "כל הטבלאות"), b("The last 7 days", "7 הימים האחרונים"), b("Only indexes", "רק אינדקסים"), b("No table data: it reads other systems", "שום נתוני טבלאות: הוא קורא ממערכות אחרות")], answer: 3, explain: b("It is an engine. Data stays in the lake or the source databases.", "הוא מנוע. הנתונים נשארים ב-lake או ב-DBs של המקור.") },
    { q: b("A daily-partitioned query reads the whole table. First suspect?", "שאילתה על טבלה עם partition יומי קוראת את כל הטבלה. מה החשוד הראשון?"), options: [b("Too few workers", "מעט מדי workers"), b("The partition column is missing from the filter or wrapped in a function", "עמודת ה-partition חסרה בסינון או עטופה בפונקציה"), b("Parquet is slow", "Parquet איטי"), b("The coordinator is full", "ה-coordinator מלא")], answer: 1, explain: b("Without a plain range on the partition column, the engine can't skip.", "בלי טווח פשוט על עמודת ה-partition, המנוע לא יכול לדלג.") },
    { q: b("What normally happens when a Trino worker dies in the middle of a query?", "מה קורה בדרך כלל כש-worker של Trino נופל באמצע שאילתה?"), options: [b("The query fails", "השאילתה נכשלת"), b("Nothing", "כלום"), b("Data is lost from the lake", "נתונים אובדים מה-lake"), b("The coordinator takes over its work", "ה-coordinator לוקח את העבודה שלו")], answer: 0, explain: b("Unless fault-tolerant execution is on.", "אלא אם הופעל fault-tolerant execution.") }
  ],
  related: ["data-lakehouse-formats", "db-olap-columnar", "spark-performance", "gcp-bigquery"]
});

// ================================================================== Redundancy at every layer
INFRA.lessons.push({
  id: "ha-every-layer", track: "reliability", order: 9, icon: "🧅", level: 2, minutes: 13,
  title: b("Redundancy at Every Layer: From Power to DNS", "יתירות בכל שכבה: מהחשמל ועד ה-DNS"),
  tldr: b("A system is as available as its weakest layer that has no second copy. Walk the request from DNS down to the power socket and ask three questions at each stop: what is the second one, what moves traffic to it, and when did we last test it. Two of something behind one shared thing is still one.",
          "מערכת זמינה כמו השכבה החלשה ביותר שאין לה עותק שני. עוברים על הדרך של הבקשה מה-DNS ועד השקע בקיר, ושואלים בכל תחנה שלוש שאלות: מה העותק השני, מה מעביר אליו את התעבורה, ומתי בדקנו את זה לאחרונה. שניים שתלויים בדבר אחד משותף הם עדיין אחד."),
  intro: b(`<p>"We have two of everything", says the diagram on the wall. Then one power strip fails, and both servers go dark together. They were plugged into the same strip.</p>
<p>A box drawn twice isn't redundancy. We'll walk from DNS down to the wall socket, and at each stop ask: what is the second one, what moves traffic to it, and when was it last tested?</p>`,
           `<p>"יש לנו שניים מכל דבר", אומרת הדיאגרמה על הקיר. ואז מפצל חשמל אחד נשרף, ושני השרתים נכבים ביחד. שניהם היו מחוברים אליו.</p>
<p>קופסה שמצוירת פעמיים היא לא יתירות. בשיעור הזה נרד מה-DNS ועד השקע בקיר, ונשאל בכל תחנה שלוש שאלות: מה העותק השני, מה מעביר אליו את התעבורה, ומתי בדקו את זה לאחרונה.</p>`),
  analogy: b("Two parachutes packed by the same person with the same wrong fold are one parachute. Redundancy counts only when the copies fail for different reasons.",
             "שני מצנחים שאותו אדם קיפל באותה טעות הם מצנח אחד. יתירות נחשבת רק כשהעותקים נכשלים מסיבות שונות."),
  sections: [
    sec("The walk: ten stops", "הסיור: עשר תחנות",
      `<p>A request depends on all of these layers, so the system is as available as the weakest one. People often forget the third column:</p>
<table><tr><th>Layer</th><th>Second copy</th><th>What switches</th></tr><tr><td>DNS</td><td>Two providers, or one with many sites</td><td>Resolvers try another name server</td></tr><tr><td>Internet link</td><td>Two carriers, two cable routes</td><td>BGP</td></tr><tr><td>Router, firewall</td><td>An active/standby pair</td><td>VRRP, usually 1 to 4 seconds</td></tr><tr><td>Switch and cable</td><td>Two switches, two network cards</td><td>LACP bond with MLAG</td></tr><tr><td>Load balancer</td><td>A pair, or the cloud's across zones</td><td>VIP, or DNS</td></tr><tr><td>App</td><td>N+1 across three zones</td><td>Health checks</td></tr><tr><td>Cache, queue</td><td>Replicas, quorum</td><td>Sentinel, leader election</td></tr><tr><td>Database</td><td>A synchronous standby</td><td>Patroni, or the managed service</td></tr><tr><td>Disk</td><td>RAID, or replicated volumes</td><td>The controller</td></tr><tr><td>Power</td><td>Two feeds, UPS, generator</td><td>A dual-supply server keeps running</td></tr></table>
<p>Try it on a system you know. A row with no second copy is a <strong>single point of failure</strong> (SPOF). A copy with nothing that switches means a person who wakes up at night.</p>
<p>How many copies do we need, and what does each kind cost?</p>`,
      `<p>כל בקשה תלויה בכל השכבות האלה, ולכן המערכת זמינה כמו החלשה שבהן. את העמודה השלישית שוכחים הרבה פעמים:</p>
<table><tr><th>שכבה</th><th>העותק השני</th><th>מה מעביר</th></tr><tr><td>DNS</td><td>שני ספקים, או ספק אחד עם הרבה אתרים</td><td>ה-resolvers מנסים name server אחר</td></tr><tr><td>קו לאינטרנט</td><td>שני ספקים, שני תוואי כבלים</td><td>BGP</td></tr><tr><td>נתב, firewall</td><td>זוג של active/standby</td><td>VRRP, בדרך כלל 1 עד 4 שניות</td></tr><tr><td>switch וכבל</td><td>שני switches, שני כרטיסי רשת</td><td>LACP bond עם MLAG</td></tr><tr><td>Load balancer</td><td>זוג, או של הענן בכמה zones</td><td>VIP או DNS</td></tr><tr><td>אפליקציה</td><td>N+1 בשלושה zones</td><td>Health checks</td></tr><tr><td>Cache, תור</td><td>Replicas, quorum</td><td>Sentinel, בחירת leader</td></tr><tr><td>DB</td><td>Standby סינכרוני</td><td>Patroni או השירות המנוהל</td></tr><tr><td>דיסק</td><td>RAID או volumes משוכפלים</td><td>ה-controller</td></tr><tr><td>חשמל</td><td>שתי הזנות, UPS, גנרטור</td><td>שרת עם שני ספקי כוח ממשיך לעבוד</td></tr></table>
<p>נסה את זה על מערכת שאתה מכיר. שורה בלי עותק שני היא <strong>SPOF</strong>, נקודת כשל יחידה. שורה שיש בה עותק אבל אין מה שיעביר אליו פירושה אדם שמתעורר בלילה.</p>
<p>כמה עותקים צריך, וכמה עולה כל סוג?</p>`),
    sec("Kinds of redundancy", "סוגי יתירות",
      `<p>These are the common arrangements:</p>
<table><tr><th>Kind</th><th>Means</th><th>Cost</th></tr><tr><td><strong>N+1</strong></td><td>Enough units, plus one</td><td>Cheap with many units: 10+1 is 10% extra</td></tr><tr><td><strong>2N</strong></td><td>A full second system</td><td>100% extra. Power and network in serious data centres.</td></tr><tr><td><strong>Active-active</strong></td><td>All serve traffic</td><td>No waste, but each must be able to carry a lost partner's share</td></tr><tr><td><strong>Active-standby</strong></td><td>One waits</td><td>Simple for state. The standby may be broken without anyone knowing.</td></tr></table>
<p>Active-active hides <strong>the trap of two</strong>. Two active servers at 70% each look healthy. One dies, and the other gets 140%. The rule is short, where <code>n</code> is the number of units:</p>
${pre(`safe load per unit = (n - 1) / n     2 -> 50%    3 -> 66%    5 -> 80%`)}
<p>With two, stay under 50%. With three zones, stay under 66%. More units waste less.</p>
<p>All of this assumes that the copies don't fail at the same moment.</p>`,
      `<p>אלה הסידורים הנפוצים:</p>
<table><tr><th>סוג</th><th>משמעות</th><th>מחיר</th></tr><tr><td><strong>N+1</strong></td><td>מספיק יחידות, ועוד אחת</td><td>זול כשיש הרבה: 10+1 הם תוספת של 10%</td></tr><tr><td><strong>2N</strong></td><td>מערכת שנייה מלאה</td><td>תוספת של 100%. חשמל ורשת ב-data centers רציניים.</td></tr><tr><td><strong>Active-active</strong></td><td>כולם מגישים תעבורה</td><td>אין בזבוז, אבל כל אחד חייב לשאת את החלק של שותף שנפל</td></tr><tr><td><strong>Active-standby</strong></td><td>אחד מחכה</td><td>פשוט כשיש state. ה-standby יכול להיות שבור בלי שאף אחד יודע.</td></tr></table>
<p>ב-active-active מסתתרת <strong>המלכודת של שניים</strong>. שני שרתים פעילים ב-70% כל אחד נראים תקינים. אחד נופל, והשני מקבל 140%. הכלל קצר, כש-<code>n</code> הוא מספר היחידות:</p>
${pre(`safe load per unit = (n - 1) / n     2 -> 50%    3 -> 66%    5 -> 80%`)}
<p>עם שניים נשארים מתחת ל-50%. עם שלושה zones נשארים מתחת ל-66%. ככל שיש יותר יחידות, מבזבזים פחות.</p>
<p>כל זה מניח שהעותקים לא נופלים באותו רגע.</p>`),
    sec("Shared fate: the copies that fail together", "גורל משותף: עותקים שנופלים ביחד",
      `<p>They often do. Most outages of "redundant" systems come from something both copies share:</p>
<ul><li><strong>Place:</strong> both power supplies plugged into one strip. Both VMs on one host.</li><li><strong>Config:</strong> one wrong change pushed to both load balancers in the same minute.</li><li><strong>Software:</strong> the same bug, the same certificate that expires tonight.</li><li><strong>A hidden dependency:</strong> three zones of app servers, one NAT gateway, one identity provider.</li><li><strong>Load:</strong> the survivor can't carry the traffic, and falls too.</li></ul>
<p>So change one side at a time, wait, and only then the other. Place copies apart by rule: anti-affinity, zone spreading, racks. List the dependencies of the failover itself. If switching needs the same login system that is down, there is no failover.</p>
<p>If the second copy is healthy, how long until it takes over?</p>`,
      `<p>הרבה פעמים הם דווקא כן. רוב ההשבתות של מערכות "יתירות" באות ממשהו ששני העותקים חולקים:</p>
<ul><li><strong>מקום:</strong> שני ספקי הכוח מחוברים לאותו מפצל. שני ה-VMs על אותו host.</li><li><strong>תצורה:</strong> שינוי שגוי אחד שנדחף לשני ה-load balancers באותה דקה.</li><li><strong>תוכנה:</strong> אותו באג, אותו certificate שפג הלילה.</li><li><strong>תלות נסתרת:</strong> שרתי אפליקציה בשלושה zones, NAT gateway אחד וספק זהויות אחד.</li><li><strong>עומס:</strong> מי ששרד לא עומד בתעבורה ונופל גם הוא.</li></ul>
<p>לכן משנים צד אחד בכל פעם, מחכים, ורק אז את השני. מפרידים עותקים לפי כלל: anti-affinity, פיזור בין zones, racks נפרדים. וגם רושמים במה תלוי המעבר עצמו. אם כדי לעבור צריך את מערכת ההתחברות שנפלה, אין מעבר.</p>
<p>נניח שהעותק השני תקין. כמה זמן עובר עד שהוא לוקח פיקוד?</p>`),
    sec("Detection: the part everyone forgets", "זיהוי: החלק שכולם שוכחים",
      `<p>Longer than the switch itself. Find the line where the address moves:</p>
${pre(`downtime = time to detect + time to decide + time to switch + time to warm up

health check every 5 s, 3 failures      15 s
decide (automatic)                       1 s
move the VIP / promote                   5 s
clients reconnect, caches warm          20 s
                                       ------
                                        41 s`)}
<p>It takes 5 seconds out of 41. Most of the rest is noticing and recovering, so it's tempting to make the check stricter. Three checks that go wrong:</p>
<ul><li>A check every second with one failure switches on every hiccup. This is <strong>flapping</strong>.</li><li>A check that tests only "is the port open" passes while the app returns errors.</li><li>A check that tests the database from every app server takes all of them out together when the database is slow.</li></ul>
<p>Automate what is safe to undo, such as removing an app server. For a database failover, be sure the old primary is stopped before the new one starts.</p>`,
      `<p>יותר מהמעבר עצמו. מצא את השורה שבה הכתובת עוברת:</p>
${pre(`downtime = time to detect + time to decide + time to switch + time to warm up

health check every 5 s, 3 failures      15 s
decide (automatic)                       1 s
move the VIP / promote                   5 s
clients reconnect, caches warm          20 s
                                       ------
                                        41 s`)}
<p>היא לוקחת 5 שניות מתוך 41. רוב השאר הוא לגלות ולהתאושש, ולכן מפתה להקשיח את הבדיקה. הנה שלוש בדיקות שמשתבשות:</p>
<ul><li>בדיקה כל שנייה עם כישלון אחד גורמת למעבר בכל גמגום. לזה קוראים <strong>flapping</strong>.</li><li>בדיקה ששואלת רק "האם ה-port פתוח" עוברת גם כשהאפליקציה מחזירה שגיאות.</li><li>בדיקה שבודקת את ה-DB מכל שרת אפליקציה מוציאה את כולם ביחד כשה-DB איטי.</li></ul>
<p>עושים אוטומציה למה שבטוח לבטל, כמו הוצאת שרת אפליקציה. ב-failover של DB מוודאים שה-primary הישן נעצר לפני שהחדש מתחיל.</p>`),
    sec("How much is enough?", "כמה זה מספיק?",
      `<p>That depends on what an hour of downtime costs you. Find your target, and see what the next row would ask of you:</p>
<table><tr><th>Target</th><th>Downtime a year</th><th>Usually needs</th></tr><tr><td>99%</td><td>3.65 days</td><td>One server, good backups</td></tr><tr><td>99.9%</td><td>8.8 hours</td><td>Two of each in one site, automatic restart</td></tr><tr><td>99.95%</td><td>4.4 hours</td><td>Three zones, automatic database failover</td></tr><tr><td>99.99%</td><td>53 minutes</td><td>The same, with safe deploys and no manual steps in recovery</td></tr><tr><td>99.999%</td><td>5.3 minutes</td><td>Several regions, active-active, and a team for it</td></tr></table>
<p>More isn't always better, because every copy adds parts that can break. A pair with a complicated failover that nobody tested is often less available than one simple server.</p>
<p>The diagram on the wall was wrong because nobody had pulled the plug. Do it on purpose, every quarter. Next, build a pair yourself with <a href="#/lesson/ha-vip-keepalived">HAProxy and Keepalived</a>, or read about <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`,
      `<p>תלוי כמה עולה לך שעה של השבתה. מצא את היעד שלך, וראה מה השורה הבאה הייתה דורשת ממך:</p>
<table><tr><th>יעד</th><th>השבתה בשנה</th><th>מה צריך בדרך כלל</th></tr><tr><td>99%</td><td>3.65 ימים</td><td>שרת אחד וגיבויים טובים</td></tr><tr><td>99.9%</td><td>8.8 שעות</td><td>שניים מכל דבר באתר אחד, restart אוטומטי</td></tr><tr><td>99.95%</td><td>4.4 שעות</td><td>שלושה zones, מעבר אוטומטי של ה-DB</td></tr><tr><td>99.99%</td><td>53 דקות</td><td>אותו דבר, עם deploys בטוחים ובלי צעדים ידניים בהתאוששות</td></tr><tr><td>99.999%</td><td>5.3 דקות</td><td>כמה regions במצב active-active, וצוות שמתעסק בזה</td></tr></table>
<p>יותר זה לא תמיד טוב יותר, כי כל עותק מוסיף חלקים שיכולים להישבר. זוג עם מנגנון מעבר מסובך שאף אחד לא בדק זמין לעיתים פחות משרת אחד פשוט.</p>
<p>זו הייתה הבעיה עם הדיאגרמה על הקיר: אף אחד לא ניתק את התקע. עשה את זה בכוונה, פעם ברבעון. כדי לבנות זוג כזה בעצמך, המשך אל <a href="#/lesson/ha-vip-keepalived">HAProxy ו-Keepalived</a>. כדי לשבור דברים בבטחה, קרא על <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`)
  ],
  handsOn: [
    { cmd: "cat /proc/net/bonding/bond0 | grep -E 'Mode|MII Status|Slave Interface'", what: b("Are both network cards in the bond up? A bond on one leg looks fine from outside.", "האם שני כרטיסי הרשת ב-bond עובדים? bond על רגל אחת נראה תקין מבחוץ.") },
    { cmd: "ipmitool sdr type 'Power Supply'", what: b("Both power supplies present and fed?", "האם שני ספקי הכוח קיימים ומקבלים חשמל?") },
    { cmd: "dig +short NS example.com", what: b("How many name servers, and are they all from one provider?", "כמה name servers יש, והאם כולם מאותו ספק?") },
    { cmd: "kubectl get pods -o wide -l app=api --sort-by=.spec.nodeName", what: b("Are all replicas on one node?", "האם כל ה-replicas על אותו node?") }
  ],
  mnemonic: b("What's the second one? What switches? When did we test?", "מה העותק השני? מה מעביר? מתי בדקנו?"),
  pitfalls: [
    b("Monitoring only the service. When one of two dies, users notice nothing, so nobody fixes it. Alert on <strong>lost redundancy</strong>.", "לנטר רק את השירות. כשאחד משניים נופל, המשתמשים לא מרגישים ואף אחד לא מתקן. מגדירים התראה על <strong>אובדן יתירות</strong>."),
    b("Counting replicas as backup. A wrong DELETE reaches every replica in milliseconds.", "לספור replicas כגיבוי. DELETE שגוי מגיע לכל replica באלפיות שנייה."),
    b("A standby with an old configuration or too little disk. It is found on the day you need it.", "standby עם תצורה ישנה או דיסק קטן מדי. מגלים את זה ביום שצריך אותו.")
  ],
  interview: [
    { q: b("How do you find single points of failure in an existing system?", "איך מוצאים SPOF במערכת קיימת?"), a: b("I follow one real request and write every component it touches, including DNS, NAT, identity, certificates and the deploy system. At each one I ask what happens if it disappears. Then I check what the copies share. Finally I test the top few on purpose, since diagrams are optimistic.", "עוקבים אחרי בקשה אמיתית אחת ורושמים כל רכיב שהיא נוגעת בו, כולל DNS, NAT, זהויות, certificates ומערכת ה-deploy. בכל אחד שואלים מה קורה אם הוא נעלם. אחר כך בודקים מה העותקים חולקים. ובסוף בודקים את החשובים בכוונה, כי דיאגרמות הן אופטימיות.") },
    { q: b("Two nodes or three?", "שני nodes או שלושה?"), a: b("For stateless work two can be enough if each stays under half load. For anything that elects a leader I want three: with two, neither side of a broken link has a majority, so you either stop or risk split brain. A small witness can be the third vote.", "לעבודה stateless שניים יכולים להספיק, אם כל אחד נשאר מתחת לחצי עומס. לכל דבר שבוחר leader רוצים שלושה: עם שניים, לאף צד של קישור שבור אין רוב, ולכן או שעוצרים או שמסתכנים ב-split brain. גם witness קטן יכול להיות הקול השלישי.") }
  ],
  quiz: [
    { q: b("Three zones share the load equally. What is the most each can carry safely if one zone is lost?", "שלושה zones חולקים את העומס שווה בשווה. מה המקסימום הבטוח לכל אחד, אם zone אחד נופל?"), options: [b("33%", "33%"), b("50%", "50%"), b("66%", "66%"), b("90%", "90%")], answer: 2, explain: b("Three times 66% is about 200%, which two zones can carry.", "שלוש פעמים 66% הם בערך 200%, ושני zones יכולים לשאת את זה.") },
    { q: b("Which pair is really redundant?", "איזה זוג הוא באמת יתיר?"), options: [b("Two VMs on one host", "שני VMs על אותו host"), b("Two power supplies on two feeds", "שני ספקי כוח על שתי הזנות"), b("Two links in one cable duct", "שני קווים באותה תעלה"), b("Two app servers behind one NAT", "שני שרתים מאחורי NAT אחד")], answer: 1, explain: b("The others share one thing that can take both down.", "האחרים חולקים דבר אחד שיכול להפיל את שניהם.") },
    { q: b("One of two load balancers died a month ago and nobody knew. What was missing?", "אחד משני load balancers נפל לפני חודש ואף אחד לא ידע. מה היה חסר?"), options: [b("A third load balancer", "load balancer שלישי"), b("A faster failover", "מעבר מהיר יותר"), b("A bigger server", "שרת גדול יותר"), b("An alert on lost redundancy", "התראה על אובדן יתירות")], answer: 3, explain: b("The service was fine, so only a check on the pair itself would show it.", "השירות עבד, ולכן רק בדיקה של הזוג עצמו הייתה מגלה.") }
  ],
  related: ["rel-ha", "math-availability-nines", "ha-vip-keepalived", "k8s-ha-cluster", "rel-chaos-engineering", "datacenter-bare-metal"]
});

// ================================================================== VIP / keepalived
const KEEPALIVED = pre(`
# /etc/keepalived/keepalived.conf   (node A; on node B: priority 100)
global_defs {
    enable_script_security
    script_user keepalived_script
}
vrrp_script chk_haproxy {
    script "/usr/bin/curl -sf -m 1 http://127.0.0.1:8404/healthz"
    interval 2
    fall 3          # 3 failures = down
    rise 2
                    # no weight: a failed check = FAULT, the VIP is released
}
vrrp_instance WEB {
    state BACKUP            # BACKUP on both, needed for nopreempt
    nopreempt               # don't jump back when A returns
    interface eth0
    virtual_router_id 51    # the same on both, unique on this network
    priority 150
    advert_int 1
    unicast_src_ip 10.0.0.11
    unicast_peer { 10.0.0.12 }
    virtual_ipaddress { 10.0.0.10/24 }
    track_script { chk_haproxy }
    notify "/usr/local/bin/vrrp-alert.sh"
}`);
INFRA.lessons.push({
  id: "ha-vip-keepalived", track: "reliability", order: 10, icon: "🔁", level: 3, minutes: 12,
  title: b("Hands-On Failover: HAProxy, Keepalived and a Virtual IP", "Failover בידיים: HAProxy, Keepalived ו-IP וירטואלי"),
  tldr: b("Two load balancers share one address. Keepalived on each speaks VRRP: the active one announces itself every second, and when the announcements stop, the other takes the address in about 3 to 4 seconds. It's simple and proven on your own network. In a public cloud you normally use the provider's load balancer instead.",
          "שני load balancers חולקים כתובת אחת. Keepalived על כל אחד מדבר VRRP: הפעיל מכריז על עצמו כל שנייה, וכשההכרזות נפסקות, השני לוקח את הכתובת תוך 3 עד 4 שניות. זה פשוט ומוכח ברשת שלך. בענן ציבורי משתמשים בדרך כלל ב-load balancer של הספק."),
  intro: b(`<p>Your web servers are redundant, but all the traffic enters through one HAProxy machine. You add a second one. Which address goes in DNS now? If it's the first machine's, the second never gets a request.</p>
<p>The answer is an address that belongs to neither. We'll build it, count the seconds of a failover, and see where this trick must not be used.</p>`,
           `<p>שרתי ה-web שלך יתירים, אבל כל התעבורה נכנסת דרך מכונת HAProxy אחת. אתה מוסיף מכונה שנייה. איזו כתובת תכתוב עכשיו ב-DNS? אם זו הכתובת של הראשונה, השנייה לא תקבל אף בקשה.</p>
<p>התשובה היא כתובת שלא שייכת לאף אחת מהן. ניתן לשתי מכונות לחלוק IP אחד, נספור את השניות של ה-failover, ונראה איפה אסור להשתמש בטריק הזה.</p>`),
  analogy: b("Two receptionists and one phone number. The first says 'I'm here' every second. When it goes quiet for three seconds, the second picks up the phone, and callers keep dialling the same number.",
             "שני פקידי קבלה ומספר טלפון אחד. הראשון אומר 'אני כאן' כל שנייה. כששקט במשך שלוש שניות, השני מרים את השפופרת, והמתקשרים ממשיכים לחייג לאותו מספר."),
  sections: [
    sec("What happens in those seconds", "מה קורה בשניות האלה",
      `<p>The shared address is called a <strong>virtual IP</strong> (VIP), and the two machines agree on its owner with a small protocol called VRRP:</p>
<ol><li>The active node holds the VIP and sends a VRRP advertisement every second.</li><li>It dies. The backup waits three missed advertisements plus a small extra that depends on its priority.</li><li>The backup adds the VIP to its interface and sends a <strong>gratuitous ARP</strong>: "this address is now at my MAC".</li><li>Switches and neighbours update their tables, and packets arrive at the new node.</li></ol>
<p>Step 2 takes most of the time, and you can calculate it:</p>
${pre(`
wait = 3 x advert_int + (256 - priority) / 256
priority 100, advert 1 s:   3 + 0.61 = 3.61 s`)}
<p>Open TCP connections through the old node break, as the new one doesn't know them. Clients must reconnect, so retries matter even with perfect failover.</p>`,
      `<p>הכתובת המשותפת נקראת <strong>IP וירטואלי</strong> (VIP), ושתי המכונות מסכימות מי מחזיק בה בעזרת פרוטוקול קטן בשם VRRP:</p>
<ol><li>ה-node הפעיל מחזיק את ה-VIP ושולח הכרזת VRRP כל שנייה.</li><li>הוא נופל. הגיבוי מחכה לשלוש הכרזות שלא הגיעו, ועוד תוספת קטנה שתלויה ב-priority שלו.</li><li>הגיבוי מוסיף את ה-VIP לממשק הרשת שלו ושולח <strong>gratuitous ARP</strong>: "הכתובת הזו נמצאת עכשיו ב-MAC שלי".</li><li>ה-switches והשכנים מעדכנים את הטבלאות, והחבילות מגיעות ל-node החדש.</li></ol>
<p>הצעד השני לוקח את רוב הזמן, ואפשר לחשב אותו:</p>
${pre(`
wait = 3 x advert_int + (256 - priority) / 256
priority 100, advert 1 s:   3 + 0.61 = 3.61 s`)}
<p>חיבורי TCP פתוחים דרך ה-node הישן נשברים, כי החדש לא מכיר אותם. הלקוחות חייבים להתחבר מחדש, ולכן retries חשובים גם עם failover מושלם.</p>`),
    sec("Two machines, one address", "שתי מכונות, כתובת אחת",
      `<p>Keepalived is the program that speaks VRRP. Look for the health check and for <code>nopreempt</code>. On node B the two unicast addresses are swapped as well:</p>
${KEEPALIVED}
<p>The health check tests HAProxy itself, because a server whose HAProxy crashed still sends perfect VRRP. And with <code>nopreempt</code> the address doesn't jump back when the first node returns, which saves a second cut.</p>
<p>Now something has to answer on the VIP.</p>`,
      `<p>Keepalived היא התוכנה שמדברת VRRP. חפש את ה-health check ואת <code>nopreempt</code>. ב-node השני גם שתי כתובות ה-unicast מתחלפות:</p>
${KEEPALIVED}
<p>ה-health check בודק את HAProxy עצמו, כי שרת שה-HAProxy שלו קרס עדיין שולח VRRP מושלם. ועם <code>nopreempt</code> הכתובת לא קופצת חזרה כשה-node הראשון חוזר, וכך חוסכים ניתוק שני.</p>
<p>ה-VIP כבר עובר. עכשיו משהו צריך לענות עליו.</p>`),
    sec("HAProxy behind it", "ה-HAProxy שמאחוריו",
      `<p><code>frontend web</code> binds the VIP, and <code>/healthz</code> is the page our health check asks for:</p>
${pre(`
# /etc/haproxy/haproxy.cfg (identical on both nodes)
defaults
    mode http
    timeout connect 3s
    timeout client 30s
    timeout server 30s
frontend web
    bind 10.0.0.10:80
    default_backend app
frontend health
    bind 127.0.0.1:8404
    monitor-uri /healthz
backend app
    balance leastconn
    option httpchk GET /ready
    server app1 10.0.1.21:8080 check inter 2s fall 3 rise 2
    server app2 10.0.1.22:8080 check inter 2s fall 3 rise 2`)}
<p>The standby must be able to bind an address it doesn't hold yet, so run on both nodes: <code>sysctl -w net.ipv4.ip_nonlocal_bind=1</code>. Without it HAProxy on the standby doesn't start, and you find out during the failover.</p>
<p>So far one node was dead. What if both are alive, and only the link between them is broken?</p>`,
      `<p>שים לב ש-<code>frontend web</code> מאזין על ה-VIP, וש-<code>/healthz</code> הוא הדף שה-health check שלנו מבקש:</p>
${pre(`
# /etc/haproxy/haproxy.cfg (identical on both nodes)
defaults
    mode http
    timeout connect 3s
    timeout client 30s
    timeout server 30s
frontend web
    bind 10.0.0.10:80
    default_backend app
frontend health
    bind 127.0.0.1:8404
    monitor-uri /healthz
backend app
    balance leastconn
    option httpchk GET /ready
    server app1 10.0.1.21:8080 check inter 2s fall 3 rise 2
    server app2 10.0.1.22:8080 check inter 2s fall 3 rise 2`)}
<p>ה-standby צריך להאזין לכתובת שעדיין לא אצלו, ולכן מריצים בשני ה-nodes: <code>sysctl -w net.ipv4.ip_nonlocal_bind=1</code>. בלי זה ה-HAProxy ב-standby לא עולה, ומגלים את זה בזמן ה-failover.</p>
<p>עד כאן node אחד היה מת. מה אם שניהם חיים, ורק הקשר ביניהם נותק?</p>`),
    sec("Split brain, and why it's milder here", "split brain, ולמה כאן הוא עדין יותר",
      `<p>Then each one believes that the other is dead, and both take the VIP. This is <strong>split brain</strong>. Traffic goes to whichever sent the last ARP, and flaps. Usual reasons: a firewall that blocks VRRP (IP protocol 112, not TCP or UDP), different <code>virtual_router_id</code> values, or an <code>advert_int</code> that doesn't match.</p>
<p>For stateless load balancers this is annoying and not dangerous, since both send to the same backends. For a <strong>database</strong> it's a disaster: two primaries accept different writes. Never put a VIP on a database with VRRP alone. Use something with a quorum, such as Patroni with etcd, and let it decide who holds the address.</p>`,
      `<p>אז כל אחד בטוח שהשני מת, ושניהם לוקחים את ה-VIP. לזה קוראים <strong>split brain</strong>. התעבורה הולכת למי ששלח את ה-ARP האחרון, וקופצת ביניהם. הסיבות הרגילות: firewall שחוסם VRRP (פרוטוקול IP מספר 112, לא TCP ולא UDP), ערכי <code>virtual_router_id</code> שונים, או <code>advert_int</code> לא תואם.</p>
<p>ב-load balancers שהם stateless זה מציק ולא מסוכן, כי שניהם שולחים לאותם backends. ב-<strong>DB</strong> זה אסון: שני primaries מקבלים כתיבות שונות. אף פעם לא שמים VIP על DB רק עם VRRP. משתמשים במשהו עם quorum, כמו Patroni עם etcd, ונותנים לו להחליט מי מחזיק את הכתובת.</p>`),
    sec("In the cloud, and when to choose something else", "בענן, ומתי לבחור משהו אחר",
      `<p>The whole trick rests on ARP, so it works only where ARP does. Find your network in the table:</p>
<table><tr><th>Where</th><th>Use</th></tr><tr><td>Own network, one L2 segment</td><td>Keepalived with a VIP</td></tr><tr><td>AWS, Azure, GCP</td><td>The managed load balancer. ARP tricks don't work there, because the network is software and ignores a gratuitous ARP. A VIP would need an API call to move the address.</td></tr><tr><td>Bare-metal Kubernetes</td><td>MetalLB or kube-vip</td></tr><tr><td>Both nodes should work</td><td>Two VIPs, each active on a different node, or BGP with ECMP</td></tr><tr><td>Two sites</td><td>DNS or anycast, because a VIP doesn't cross networks</td></tr></table>
<p>So on your own network DNS gets the VIP, and it never changes. Remember: three missed hellos, one ARP, same address. Next: <a href="#/lesson/db-postgres-ha-patroni">Postgres HA with Patroni</a> and <a href="#/lesson/ha-every-layer">redundancy at every layer</a>.</p>`,
      `<p>כל הטריק נשען על ARP, ולכן הוא עובד רק איפה ש-ARP עובד. מצא את הרשת שלך בטבלה:</p>
<table><tr><th>איפה</th><th>במה משתמשים</th></tr><tr><td>רשת משלך, מקטע L2 אחד</td><td>Keepalived עם VIP</td></tr><tr><td>AWS, Azure, GCP</td><td>ה-load balancer המנוהל. טריקים של ARP לא עובדים שם, כי הרשת היא תוכנה ומתעלמת מ-gratuitous ARP. כדי להעביר VIP צריך קריאת API.</td></tr><tr><td>Kubernetes על bare metal</td><td>MetalLB או kube-vip</td></tr><tr><td>רוצים ששני ה-nodes יעבדו</td><td>שני VIPs, כל אחד פעיל על node אחר, או BGP עם ECMP</td></tr><tr><td>שני אתרים</td><td>DNS או anycast, כי VIP לא עובר בין רשתות</td></tr></table>
<p>אז ברשת שלך, ב-DNS כותבים את ה-VIP, והוא לא משתנה. זכור: שלוש הכרזות שלא הגיעו, ARP אחד, אותה כתובת. ל-DBs המשך אל <a href="#/lesson/db-postgres-ha-patroni">Postgres HA עם Patroni</a>, ולשאר השכבות אל <a href="#/lesson/ha-every-layer">יתירות בכל שכבה</a>.</p>`)
  ],
  handsOn: [
    { cmd: "ip -br addr show eth0", what: b("Who holds the VIP? Run it on both nodes. Exactly one should show 10.0.0.10.", "מי מחזיק את ה-VIP? מריצים בשני ה-nodes. בדיוק אחד צריך להציג 10.0.0.10.") },
    { cmd: "sudo tcpdump -ni eth0 'ip proto 112'", what: b("Watch VRRP. One sender is healthy, and two senders mean split brain.", "צפייה ב-VRRP. שולח אחד זה תקין, שני שולחים אומרים split brain.") },
    { cmd: "while true; do curl -s -o /dev/null -m 1 -w '%{http_code} ' http://10.0.0.10/; sleep 0.5; done", what: b("Leave this running, stop HAProxy on the active node, and count the failures.", "משאירים את זה רץ, עוצרים את HAProxy ב-node הפעיל וסופרים את הכישלונות.") },
    { cmd: "haproxy -c -f /etc/haproxy/haproxy.cfg && sudo systemctl reload haproxy", what: b("Check the config before every reload, and change one node at a time.", "בודקים את התצורה לפני כל reload, ומשנים node אחד בכל פעם.") }
  ],
  mnemonic: b("Three missed hellos, one ARP, same address.", "שלוש הכרזות שלא הגיעו, ARP אחד, אותה כתובת."),
  pitfalls: [
    b("No check on the HAProxy process. The machine is alive, VRRP is fine, and nobody serves port 80.", "אין בדיקה על תהליך ה-HAProxy. המכונה חיה, ה-VRRP תקין, ואף אחד לא מגיש את port 80."),
    b("Another pair on the same network with the same <code>virtual_router_id</code>. The two pairs disturb each other.", "זוג נוסף באותה רשת עם אותו <code>virtual_router_id</code>. שני הזוגות מפריעים זה לזה."),
    b("Certificates or config updated only on the active node. It works until the day of the failover.", "certificates או תצורה שעודכנו רק ב-node הפעיל. זה עובד עד יום ה-failover.")
  ],
  interview: [
    { q: b("What exactly does a user see when the active load balancer dies?", "מה בדיוק המשתמש רואה כשה-load balancer הפעיל נופל?"), a: b("For about 3 to 4 seconds new connections hang or fail. Open connections are lost and must be opened again. A client with a short timeout and a retry sees one slow request. After that everything goes through the second node at the same address, with no DNS change.", "במשך 3 עד 4 שניות חיבורים חדשים נתקעים או נכשלים. חיבורים פתוחים אובדים וצריך לפתוח אותם מחדש. לקוח עם timeout קצר ו-retry רואה בקשה איטית אחת. אחר כך הכול עובר דרך ה-node השני באותה כתובת, בלי שינוי DNS.") }
  ],
  quiz: [
    { q: b("What tells the network that the VIP moved?", "מה אומר לרשת שה-VIP עבר?"), options: [b("A DNS update", "עדכון DNS"), b("A TCP reset", "TCP reset"), b("A gratuitous ARP", "gratuitous ARP"), b("A certificate", "certificate")], answer: 2, explain: b("It updates the IP-to-MAC mapping at neighbours and switches.", "הוא מעדכן את המיפוי בין IP ל-MAC אצל השכנים וה-switches.") },
    { q: b("Both nodes show the VIP. Most likely?", "שני ה-nodes מציגים את ה-VIP. מה הסיבה הסבירה?"), options: [b("VRRP is blocked between them", "VRRP חסום ביניהם"), b("DNS is cached", "DNS שמור ב-cache"), b("HAProxy crashed", "ה-HAProxy קרס"), b("Too many clients", "יותר מדי לקוחות")], answer: 0, explain: b("Each believes that the other is dead.", "כל אחד חושב שהשני מת.") },
    { q: b("Why not the same trick for Postgres?", "למה לא לעשות את אותו טריק ל-Postgres?"), options: [b("Postgres can't use IPs", "Postgres לא עובד עם IP"), b("A split brain gives two primaries with different data", "split brain יוצר שני primaries עם נתונים שונים"), b("It is too slow", "זה איטי מדי"), b("VRRP needs HTTP", "VRRP צריך HTTP")], answer: 1, explain: b("State needs a quorum and fencing, not just silence for three seconds.", "כשיש state צריך quorum ו-fencing, ולא רק שקט של שלוש שניות.") }
  ],
  related: ["ha-every-layer", "net-load-balancing", "db-postgres-ha-patroni", "net-l2-switching", "pr-clusters"]
});
// ================================================================== HA Kubernetes
INFRA.lessons.push({
  id: "k8s-ha-cluster", track: "kubernetes", order: 35, icon: "🏰", level: 3, minutes: 13,
  title: b("A Kubernetes Cluster That Survives a Zone", "Kubernetes cluster ששורד נפילה של zone"),
  tldr: b("Two separate jobs: keep the control plane alive (three etcd members and three API servers in three zones), and keep your app alive (replicas spread by rule, spare capacity, storage that can move). If the control plane falls, running pods keep serving. If a zone falls, Kubernetes needs minutes to react, so the surviving replicas must already be enough.",
          "שתי משימות נפרדות: לשמור על ה-control plane (שלושה חברי etcd ושלושה API servers בשלושה zones), ולשמור על האפליקציה (replicas שמפוזרים לפי כלל, קיבולת פנויה ואחסון שיכול לזוז). אם ה-control plane נופל, pods שרצים ממשיכים לעבוד. אם zone נופל, ל-Kubernetes לוקח דקות להגיב, ולכן ה-replicas ששרדו חייבים להספיק כבר עכשיו."),
  intro: b(`<p>The team is proud: the cluster runs in two zones, and every service has several replicas. In a meeting, somebody asks what happens if one zone loses power. "Kubernetes moves everything." "In how long?" Silence.</p>
<p>There are two jobs here: keep the control plane alive, and keep your app alive. By the end you'll be able to draw the timeline of a zone failure, and say what must be ready before it.</p>`,
           `<p>הצוות גאה: ה-cluster רץ בשני zones, ולכל service יש כמה replicas. ואז מישהו שואל בישיבה מה קורה אם zone אחד מאבד חשמל בצהריים. "Kubernetes מעביר הכול", אומר אחד. "תוך כמה זמן?", שואל אחר. שקט.</p>
<p>יש כאן שתי משימות: לשמור על ה-control plane, ולשמור על האפליקציה. בסוף תוכל לצייר את ציר הזמן של נפילת zone, ולומר מה חייב להיות מוכן לפניה.</p>`),
  analogy: b("A shipping company. The control plane is the dispatch office, and the pods are drivers on the road. If the office loses power, drivers finish their routes. If a depot burns down, only the trucks parked elsewhere can help tonight.",
             "חברת משלוחים. ה-control plane הוא המוקד, וה-pods הם הנהגים בכביש. אם במוקד אין חשמל, הנהגים מסיימים את המסלול. אם מחסן נשרף, רק המשאיות שחונות במקום אחר יכולות לעזור הלילה."),
  sections: [
    sec("The control plane needs three zones", "ה-control plane צריך שלושה zones",
      `<p>The control plane decides what runs where. Its parts are redundant in different ways:</p>
<table><tr><th>Part</th><th>How it is redundant</th></tr><tr><td>API server</td><td>Active-active behind a load balancer</td></tr><tr><td>etcd</td><td>Raft quorum: 3 members survive 1 loss, 5 survive 2</td></tr><tr><td>Scheduler, controller manager</td><td>One leader, the others wait</td></tr></table>
<p>The etcd row is why <strong>two zones aren't enough</strong>. With etcd split 2 and 1, losing the zone with 2 members loses the majority, and the cluster becomes read-only at best. You need three zones, and the third may be small.</p>
<p>Where does etcd run? <strong>Stacked</strong> etcd shares the control-plane nodes: three machines, the usual choice. <strong>External</strong> etcd has its own: more isolation, and six machines to run. This is the stacked setup with kubeadm. Look at the endpoint:</p>
${pre(`
kubeadm init --control-plane-endpoint k8s-api.internal:6443 --upload-certs
# on the second and third control-plane nodes:
kubeadm join k8s-api.internal:6443 --control-plane --certificate-key ... --token ...`)}
<p>It's the name of a load balancer, never the IP of the first node, and you can't easily change it later. EKS, GKE regional clusters and AKS with zones do this part for you.</p>
<p>Your pods are still your job.</p>`,
      `<p>ה-control plane מחליט מה רץ איפה. כל חלק שלו יתיר בדרך אחרת:</p>
<table><tr><th>חלק</th><th>איך הוא יתיר</th></tr><tr><td>API server</td><td>Active-active מאחורי load balancer</td></tr><tr><td>etcd</td><td>quorum של Raft: 3 חברים שורדים אובדן אחד, 5 שורדים שניים</td></tr><tr><td>Scheduler ו-controller manager</td><td>leader אחד, והאחרים מחכים</td></tr></table>
<p>בגלל השורה של etcd <strong>שני zones לא מספיקים</strong>. כש-etcd מחולק 2 ו-1, נפילה של ה-zone עם שני החברים מאבדת את הרוב, וה-cluster הופך במקרה הטוב לקריאה בלבד. צריך שלושה zones, והשלישי יכול להיות קטן.</p>
<p>איפה etcd רץ? במצב <strong>stacked</strong> הוא יושב על ה-nodes של ה-control plane: שלוש מכונות, הבחירה הרגילה. במצב <strong>external</strong> יש לו מכונות משלו: יותר בידוד, ושש מכונות לתפעל. ככה מקימים stacked עם kubeadm. הסתכל על ה-endpoint:</p>
${pre(`
kubeadm init --control-plane-endpoint k8s-api.internal:6443 --upload-certs
# on the second and third control-plane nodes:
kubeadm join k8s-api.internal:6443 --control-plane --certificate-key ... --token ...`)}
<p>זה שם של load balancer, אף פעם לא ה-IP של ה-node הראשון, וקשה לשנות אותו אחר כך. ב-EKS, ב-GKE regional וב-AKS עם zones החלק הזה נעשה בשבילך.</p>
<p>ה-pods עדיין באחריותך.</p>`),
    sec("A zone dies: the timeline", "zone נופל: ציר הזמן",
      `<p>This is the answer that was missing in the meeting. Before you read it, guess: when does Kubernetes start to replace the lost pods?</p>
${pre(`
00:00  zone B loses power. A third of your pods are gone.
00:10  load balancer health checks fail, traffic moves to A and C
00:50  nodes marked NotReady, pods removed from Service endpoints
05:50  pods get evicted (default toleration: 300 s)
06:00  replacements are Pending if A and C are full -> new nodes
07:30  new nodes join, images pull, pods become ready`)}
<p>Only after almost 6 minutes. Traffic moves away in seconds, but for about 7 minutes you live on what is left. With three zones, each must run under 66% of its capacity, or have a warm reserve.</p>
<p>You can shorten the 300 seconds for stateless apps with a toleration for <code>node.kubernetes.io/unreachable</code>. Don't go to zero: a short network problem would move everything for nothing.</p>
<p>"A third of your pods" also assumes that they were spread evenly. Were they?</p>`,
      `<p>זו התשובה שהייתה חסרה בישיבה. לפני שאתה קורא, נחש: מתי Kubernetes מתחיל להחליף את ה-pods שאבדו?</p>
${pre(`
00:00  zone B loses power. A third of your pods are gone.
00:10  load balancer health checks fail, traffic moves to A and C
00:50  nodes marked NotReady, pods removed from Service endpoints
05:50  pods get evicted (default toleration: 300 s)
06:00  replacements are Pending if A and C are full -> new nodes
07:30  new nodes join, images pull, pods become ready`)}
<p>רק אחרי כמעט 6 דקות. התעבורה עוברת תוך שניות, אבל בערך 7 דקות חיים על מה שנשאר. עם שלושה zones, כל אחד חייב לרוץ מתחת ל-66% מהקיבולת שלו, או שתהיה רזרבה חמה.</p>
<p>אפשר לקצר את 300 השניות לאפליקציות stateless עם toleration ל-<code>node.kubernetes.io/unreachable</code>. לא מורידים לאפס: בעיית רשת קצרה הייתה מזיזה הכול לחינם.</p>
<p>ציר הזמן מניח שאבד רק שליש מה-pods, כלומר שהם היו מפוזרים שווה בשווה. האם הם היו?</p>`),
    sec("Spread your replicas by rule", "לפזר replicas לפי כלל",
      `<p>Not unless you asked. Here are two spreading rules, a hard one between zones and a soft one between nodes, and a second object below them:</p>
${pre(`
spec:
  replicas: 6
  template:
    spec:
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule      # hard rule between zones
          labelSelector: { matchLabels: { app: api } }
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway     # soft rule between nodes
          labelSelector: { matchLabels: { app: api } }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: api }
spec:
  maxUnavailable: 1
  selector: { matchLabels: { app: api } }`)}
<p>With 6 replicas and <code>maxSkew: 1</code>, each of three zones gets two. The rule applies only when pods are scheduled. After a zone returns, pods don't move back by themselves. A rollout, or the descheduler, balances them again.</p>
<p>The second object, a PodDisruptionBudget, protects from <em>planned</em> work, such as draining a node. It does nothing against a power failure.</p>
<p>All this works for pods that can start anywhere. Some can't.</p>`,
      `<p>לא בהכרח, צריך לבקש את זה. הנה שני כללי פיזור, קשיח בין zones ורך בין nodes, ומתחתיהם אובייקט נוסף:</p>
${pre(`
spec:
  replicas: 6
  template:
    spec:
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule      # hard rule between zones
          labelSelector: { matchLabels: { app: api } }
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway     # soft rule between nodes
          labelSelector: { matchLabels: { app: api } }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: api }
spec:
  maxUnavailable: 1
  selector: { matchLabels: { app: api } }`)}
<p>עם 6 replicas ו-<code>maxSkew: 1</code>, כל אחד משלושה zones מקבל שניים. הכלל פועל רק בזמן השיבוץ. אחרי ש-zone חוזר, ה-pods לא חוזרים אליו לבד. rollout או ה-descheduler מאזנים אותם שוב.</p>
<p>האובייקט השני, PodDisruptionBudget, מגן מפני עבודה <em>מתוכננת</em>, כמו ריקון node. הוא לא עושה כלום מול הפסקת חשמל.</p>
<p>כל זה עובד ל-pods שיכולים לעלות בכל מקום. יש כאלה שלא.</p>`),
    sec("Stateful pods: the hard part", "pods עם state: החלק הקשה",
      `<p><strong>The disk stays in its zone.</strong> An EBS volume or a zonal disk can't attach in another zone, so a single-replica database there is down until the zone returns. Replicate in the <strong>application</strong> instead: one Postgres or Kafka replica in each zone, with an operator that promotes. Or use regional disks, where they exist.</p>
<p><strong>StatefulSet pods stick.</strong> When a node disappears, Kubernetes can't know that the old pod is really dead, so it doesn't start a second one with the same identity. If you are sure the machine is off, say so:</p>
${pre(`kubectl taint nodes node-7 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute`)}
<p>One setting to check today: a StorageClass with <code>volumeBindingMode: WaitForFirstConsumer</code>. Otherwise the disk may be created in a zone where the pod can't run.</p>`,
      `<p><strong>הדיסק נשאר ב-zone שלו.</strong> volume של EBS או דיסק של zone אחד לא יכול להתחבר ב-zone אחר, ולכן DB עם replica אחד שם מושבת עד שה-zone חוזר. במקום זה משכפלים ברמת ה-<strong>אפליקציה</strong>: replica אחד של Postgres או Kafka בכל zone, עם operator שמקדם אחד מהם. או משתמשים בדיסקים אזוריים, איפה שיש.</p>
<p><strong>pods של StatefulSet נתקעים.</strong> כש-node נעלם, Kubernetes לא יכול לדעת שה-pod הישן באמת מת, ולכן הוא לא מפעיל שני עם אותה זהות. אם אתה בטוח שהמכונה כבויה, אומרים לו:</p>
${pre(`kubectl taint nodes node-7 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute`)}
<p>הגדרה אחת שכדאי לבדוק היום: StorageClass עם <code>volumeBindingMode: WaitForFirstConsumer</code>. אחרת הדיסק עלול להיווצר ב-zone שה-pod לא יכול לרוץ בו.</p>`),
    sec("The things around the cluster", "הדברים שמסביב ל-cluster",
      `<p>The cluster can be perfect and still go down with a zone, because of something beside it. Go over this list with your own cluster open:</p>
<table><tr><th>Check</th><th>Common mistake</th></tr><tr><td>NAT gateway</td><td>One, in zone A. When A dies, B and C lose the internet.</td></tr><tr><td>CoreDNS</td><td>Both replicas on one node</td></tr><tr><td>Ingress controller</td><td>One replica, or no spreading rule</td></tr><tr><td>Image registry</td><td>New nodes can't pull images while it is down</td></tr><tr><td>Admission webhooks</td><td><code>failurePolicy: Fail</code> with one replica: no pod can start</td></tr><tr><td>etcd backup</td><td>Never restored in a test</td></tr></table>
<p>Then test it: cordon and drain a whole zone in staging, and once you trust it, in production during working hours.</p>
<p>Now the meeting has its answer: traffic moves in seconds, pods in minutes, and a disk not at all. Remember: three zones for etcd, 66% for the rest, and data replicated in advance. Next: <a href="#/lesson/k8s-etcd-apf">etcd in depth</a> and <a href="#/lesson/k8s-scaling-together">scaling pods and nodes together</a>.</p>`,
      `<p>ה-cluster יכול להיות מושלם ועדיין ליפול עם zone אחד, בגלל משהו שנמצא לידו. עבור על הרשימה כשה-cluster שלך פתוח מולך:</p>
<table><tr><th>בדיקה</th><th>טעות נפוצה</th></tr><tr><td>NAT gateway</td><td>אחד, ב-zone A. כש-A נופל, ל-B ול-C אין אינטרנט.</td></tr><tr><td>CoreDNS</td><td>שני ה-replicas על אותו node</td></tr><tr><td>Ingress controller</td><td>replica אחד, או בלי כלל פיזור</td></tr><tr><td>Image registry</td><td>nodes חדשים לא יכולים למשוך images כשהוא למטה</td></tr><tr><td>Admission webhooks</td><td><code>failurePolicy: Fail</code> עם replica אחד: שום pod לא יכול לעלות</td></tr><tr><td>גיבוי etcd</td><td>אף פעם לא שוחזר בבדיקה</td></tr></table>
<p>ואז בודקים: עושים cordon ו-drain ל-zone שלם ב-staging, וכשסומכים על זה, גם בפרודקשן בשעות העבודה.</p>
<p>עכשיו יש תשובה לשאלה מהישיבה: תעבורה עוברת תוך שניות, pods תוך דקות, ודיסק לא עובר בכלל. לכן זכור: שלושה zones ל-etcd, עד 66% עומס לכל השאר, ונתונים שמשוכפלים מראש. מכאן המשך אל <a href="#/lesson/k8s-etcd-apf">etcd לעומק</a> או אל <a href="#/lesson/k8s-scaling-together">scaling של pods ו-nodes ביחד</a>.</p>`)
  ],
  handsOn: [
    { cmd: "kubectl get nodes -L topology.kubernetes.io/zone", what: b("How many nodes in each zone?", "כמה nodes יש בכל zone?") },
    { cmd: "kubectl get pods -A -o json | jq -r '.items[] | select(.spec.nodeName==\"node-7\") | .metadata.namespace+\"/\"+.metadata.name'", what: b("What would be lost with this node?", "מה היה אובד עם ה-node הזה?") },
    { cmd: "kubectl get lease -n kube-system", what: b("Who is the leader of the scheduler and the controller manager.", "מי ה-leader של ה-scheduler ושל ה-controller manager.") },
    { cmd: "kubectl drain -l topology.kubernetes.io/zone=eu-west-1b --ignore-daemonsets --delete-emptydir-data", what: b("A zone-loss drill. Staging first!", "תרגול של נפילת zone. קודם ב-staging!") }
  ],
  mnemonic: b("Three for the brain, 66% for the body, and disks don't travel.", "שלושה למוח, 66% לגוף, ודיסקים לא נוסעים."),
  pitfalls: [
    b("Counting on the autoscaler to save you. Everyone else in the region is asking for the same machines in the same minute.", "לסמוך על ה-autoscaler שיציל אותך. כל שאר הלקוחות ב-region מבקשים את אותן מכונות באותה דקה."),
    b("Four etcd members. Quorum is three, so four survive one loss, just like three, and cost more.", "ארבעה חברי etcd. ה-quorum הוא שלושה, ולכן ארבעה שורדים אובדן אחד, בדיוק כמו שלושה, ועולים יותר."),
    b("<code>DoNotSchedule</code> with a lost zone. If its nodes are still listed, the rule can keep replacements Pending. Test this case.", "<code>DoNotSchedule</code> כש-zone נפל. אם ה-nodes שלו עדיין רשומים, הכלל יכול להשאיר את המחליפים ב-Pending. בודקים את המקרה הזה.")
  ],
  interview: [
    { q: b("The API server is down for 20 minutes. What happens to users?", "ה-API server למטה 20 דקות. מה קורה למשתמשים?"), a: b("Usually nothing at first. Pods run, and kube-proxy rules stay in place. What stops is change: no scheduling, no scaling, no rollouts, no endpoint updates. So a pod or node that dies in that time isn't replaced, and may keep getting traffic.", "בדרך כלל בהתחלה כלום. ה-pods רצים, והכללים של kube-proxy נשארים. מה שנעצר הוא שינוי: אין שיבוץ, אין scaling, אין rollouts ואין עדכון endpoints. לכן pod או node שנופל בזמן הזה לא מוחלף, ועלול להמשיך לקבל תעבורה.") },
    { q: b("One cluster in three zones, or a cluster in each zone?", "cluster אחד בשלושה zones, או cluster בכל zone?"), a: b("One regional cluster is simpler and handles a zone loss. It doesn't handle a bad upgrade or a broken CNI, which takes all zones at once. For the most critical systems I'd run two clusters behind a global load balancer, and accept double the operations.", "cluster אזורי אחד פשוט יותר ומתמודד עם נפילת zone. הוא לא מתמודד עם שדרוג גרוע או CNI שבור, שמפילים את כל ה-zones ביחד. למערכות הכי קריטיות הייתי מריץ שני clusters מאחורי load balancer גלובלי, ומקבל כפל תפעול.") }
  ],
  quiz: [
    { q: b("etcd has 5 members. How many can fail?", "ב-etcd יש 5 חברים. כמה יכולים ליפול?"), options: [b("1", "1"), b("2", "2"), b("3", "3"), b("4", "4")], answer: 1, explain: b("Three of five are a majority.", "שלושה מתוך חמישה הם רוב.") },
    { q: b("What does a PodDisruptionBudget protect from?", "ממה PodDisruptionBudget מגן?"), options: [b("Power failure", "הפסקת חשמל"), b("OOMKilled", "OOMKilled"), b("Too many pods removed in a drain", "הורדה של יותר מדי pods בזמן drain"), b("A bad image", "image גרוע")], answer: 2, explain: b("Only voluntary disruptions go through the eviction API.", "רק הפרעות מתוכננות עוברות דרך ה-eviction API.") },
    { q: b("A StatefulSet pod was on a node that burned. Why is there no replacement?", "pod של StatefulSet היה על node שנשרף. למה אין מחליף?"), options: [b("The image is missing", "ה-image חסר"), b("The HPA is off", "ה-HPA כבוי"), b("The namespace was deleted", "ה-namespace נמחק"), b("Kubernetes can't be sure that the old one stopped", "Kubernetes לא יכול להיות בטוח שהישן נעצר")], answer: 3, explain: b("Two pods with one identity could corrupt data. The out-of-service taint confirms that the node is off.", "שני pods עם אותה זהות יכולים להשחית נתונים. ה-taint מסוג out-of-service מאשר שה-node כבוי.") }
  ],
  related: ["k8s-etcd-apf", "ha-every-layer", "k8s-scaling-together", "rel-ha", "staff-consensus-consistency"]
});

// ================================================================== scenarios
INFRA.scenarios.push({
  id: "spark-skew-nightly", icon: "🎹",
  title: b("The nightly Spark job is stuck at 199 of 200", "ה-job הלילי של Spark תקוע ב-199 מתוך 200"),
  start: "s1",
  steps: {
    s1: { text: b("<p>05:10. The revenue table should be ready by 06:00. The job usually takes 40 minutes and has been running for three hours.</p>", "<p>05:10. טבלת ההכנסות צריכה להיות מוכנה ב-06:00. ה-job לוקח בדרך כלל 40 דקות, והוא רץ כבר שלוש שעות.</p>"),
      data: "Stage 7 (join orders + customers)   199/200 tasks\n  duration   median 21 s    max 2 h 38 min (running)\n  shuffle read median 140 MB  max 96 GB",
      choices: [
        { label: b("Add 50 executors", "להוסיף 50 executors"), next: "s1b", score: -5, feedback: b("One task uses one core. Fifty machines will watch it.", "task אחד משתמש בליבה אחת. חמישים מכונות יסתכלו עליו.") },
        { label: b("Find which key fills that partition", "לבדוק איזה מפתח ממלא את ה-partition הזה"), next: "s2", score: 15, feedback: b("Right. A max 700 times the median is skew.", "נכון. מקסימום גדול פי 700 מהחציון הוא skew.") },
        { label: b("Kill it and run it again", "להרוג אותו ולהריץ שוב"), next: "s1b", score: -10, feedback: b("The data is the same, so you lose three hours and get here again.", "הנתונים אותם נתונים, ולכן מאבדים שלוש שעות וחוזרים לאותו מקום.") } ] },
    s1b: { text: b("<p>05:25. Still 199 of 200.</p>", "<p>05:25. עדיין 199 מתוך 200.</p>"), choices: [{ label: b("Look at the keys", "להסתכל על המפתחות"), next: "s2", score: 5, feedback: b("Good.", "טוב.") }] },
    s2: { text: b("<p>You count rows by key.</p>", "<p>אתה סופר שורות לפי מפתח.</p>"), data: "customer_id   count\nNULL          812,440,113\n88120           2,901,554\n10233             310,200",
      choices: [
        { label: b("Salt all keys with 16 random values", "להוסיף salt של 16 ערכים אקראיים לכל המפתחות"), next: "s3", score: 3, feedback: b("It works, but it does a lot of work for rows that never match.", "זה עובד, אבל זו הרבה עבודה בשביל שורות שאף פעם לא מתאימות.") },
        { label: b("Handle rows with a null key separately and join the rest", "לטפל בנפרד בשורות עם מפתח null, ולעשות join לשאר"), next: "s3", score: 15, feedback: b("Right. Null matches nothing, so those rows don't need the join at all.", "נכון. null לא מתאים לכלום, ולכן השורות האלה לא צריכות join בכלל.") },
        { label: b("Double the executor memory", "להכפיל את הזיכרון של ה-executor"), next: "s2", score: -5, feedback: b("It might finish one day, and 96 GB still go through one core.", "אולי הוא יסתיים יום אחד, ועדיין 96 GB עוברים דרך ליבה אחת.") } ] },
    s3: { text: b("<p>The job finishes in 24 minutes, at 05:58. Yesterday there were only 40,000 nulls. What now?</p>", "<p>ה-job מסתיים תוך 24 דקות, ב-05:58. אתמול היו רק 40,000 ערכי null. מה עכשיו?</p>"),
      choices: [
        { label: b("Close the incident, it's green", "לסגור את האירוע, הכול ירוק"), next: "lose", score: -10, feedback: b("800 million orders without a customer are a bug in the source.", "800 מיליון הזמנות בלי לקוח הן באג במקור.") },
        { label: b("Open a bug with the producing team, and add a check on the null rate before the join", "לפתוח באג לצוות שמייצר את הנתונים, ולהוסיף בדיקה של אחוז ה-null לפני ה-join"), next: "win", score: 15, feedback: b("Right. The slow job was a symptom of bad data.", "נכון. ה-job האיטי היה סימפטום של נתונים לא תקינים.") } ] },
    win: { text: b("<p>A release yesterday stopped sending customer_id from the mobile app. The check now stops the pipeline when nulls pass 1%, and an alert fires at 45 minutes and not after three hours.</p>", "<p>גרסה מאתמול הפסיקה לשלוח customer_id מאפליקציית המובייל. עכשיו הבדיקה עוצרת את ה-pipeline כשאחוז ה-null עובר 1%, וההתראה יוצאת אחרי 45 דקות ולא אחרי שלוש שעות.</p>"), end: "win" },
    lose: { text: b("<p>At 10:00 finance reports that revenue by customer is missing most of yesterday. The job was fast, and the table was wrong.</p>", "<p>ב-10:00 מחלקת הכספים מדווחת שבהכנסות לפי לקוח חסר רוב היום של אתמול. ה-job היה מהיר, והטבלה הייתה שגויה.</p>"), end: "lose" }
  },
  lessons: ["spark-performance", "data-quality-observability", "airflow-orchestration"]
});
INFRA.scenarios.push({
  id: "vip-split-brain", icon: "👯",
  title: b("Every second request fails: two nodes hold one VIP", "כל בקשה שנייה נכשלת: שני nodes מחזיקים VIP אחד"),
  start: "s1",
  steps: {
    s1: { text: b("<p>14:20. After a network change, about half of the connections to the internal API reset. Both load balancers are up.</p>", "<p>14:20. אחרי שינוי ברשת, בערך חצי מהחיבורים ל-API הפנימי מתנתקים. שני ה-load balancers עובדים.</p>"),
      data: "lb1$ ip -br addr   eth0 UP 10.0.0.11/24 10.0.0.10/24\nlb2$ ip -br addr   eth0 UP 10.0.0.12/24 10.0.0.10/24",
      choices: [
        { label: b("Restart HAProxy on both", "לעשות restart ל-HAProxy בשניהם"), next: "s1", score: -5, feedback: b("HAProxy is fine. Look at who holds 10.0.0.10.", "ה-HAProxy תקין. תסתכל מי מחזיק את 10.0.0.10.") },
        { label: b("Stop keepalived on lb2, so that one node holds the VIP", "לעצור את keepalived ב-lb2, כדי ש-node אחד יחזיק את ה-VIP"), next: "s2", score: 15, feedback: b("Right. First back to one owner. You have no redundancy now, but users are served.", "נכון. קודם חוזרים לבעלים אחד. כרגע אין יתירות, אבל המשתמשים מקבלים שירות.") },
        { label: b("Change the DNS record to lb1's own address", "לשנות את רשומת ה-DNS לכתובת של lb1"), next: "s2", score: -2, feedback: b("It helps slowly, as caches expire, and it leaves the VIP broken.", "זה עוזר לאט, כשה-caches פגים, ומשאיר את ה-VIP שבור.") } ] },
    s2: { text: b("<p>Errors are gone. Why did both take the address?</p>", "<p>השגיאות נעלמו. למה שניהם לקחו את הכתובת?</p>"), data: "lb1$ tcpdump -ni eth0 'ip proto 112'\n10.0.0.11 > 10.0.0.12: VRRPv2, Advertisement, vrid 51, prio 150\n(nothing from lb2, and lb2 sees nothing from lb1)\n\nchange 14:15: \"default deny between hosts in the LB subnet, allow tcp/80, tcp/443, icmp\"",
      choices: [
        { label: b("The new rule blocks VRRP, allow IP protocol 112 between the two", "הכלל החדש חוסם VRRP, לאפשר פרוטוקול IP מספר 112 בין השניים"), next: "s3", score: 15, feedback: b("Right. VRRP isn't TCP or UDP, so it's easy to forget.", "נכון. VRRP הוא לא TCP ולא UDP, ולכן קל לשכוח אותו.") },
        { label: b("Open tcp/112", "לפתוח tcp/112"), next: "s2", score: -5, feedback: b("112 is an IP protocol number and not a port.", "112 הוא מספר של פרוטוקול IP ולא port.") },
        { label: b("Raise the priority on lb1", "להעלות את ה-priority ב-lb1"), next: "s2", score: -5, feedback: b("Priority only helps when they can hear each other.", "priority עוזר רק כשהם שומעים זה את זה.") } ] },
    s3: { text: b("<p>The rule is fixed. How do you return lb2?</p>", "<p>הכלל תוקן. איך מחזירים את lb2?</p>"),
      choices: [
        { label: b("Start keepalived and go back to work", "להפעיל keepalived ולחזור לעבודה"), next: "lose", score: -8, feedback: b("You didn't check that it hears lb1.", "לא בדקת שהוא שומע את lb1.") },
        { label: b("Check that lb2 sees lb1's adverts, start it, and test a failover on purpose", "לוודא ש-lb2 רואה את ההכרזות של lb1, להפעיל, ולבדוק failover בכוונה"), next: "win", score: 15, feedback: b("Right. Redundancy that wasn't tested doesn't count.", "נכון. יתירות שלא נבדקה לא נחשבת.") } ] },
    win: { text: b("<p>Failover takes 3.6 seconds and comes back clean. You add an alert for two things: two owners of the VIP, and only one node alive.</p>", "<p>ה-failover לוקח 3.6 שניות ועובד נקי. אתה מוסיף התראה על שני דברים: שני בעלים ל-VIP, ורק node אחד חי.</p>"), end: "win" },
    lose: { text: b("<p>The rule was fixed in one direction only. Both hold the VIP again, and the incident reopens at 14:50.</p>", "<p>הכלל תוקן רק בכיוון אחד. שניהם שוב מחזיקים את ה-VIP, והאירוע נפתח מחדש ב-14:50.</p>"), end: "lose" }
  },
  lessons: ["ha-vip-keepalived", "ha-every-layer", "net-l2-switching"]
});

// ================================================================== paths
INFRA.paths = INFRA.paths || [];
const s = (lesson, en, he) => ({ lesson, why: b(en, he) });
const st = (tEn, tHe, iEn, iHe, steps) => ({ title: b(tEn, tHe), intro: b(iEn, iHe), steps });
INFRA.paths.push({
  id: "big-data-platform", icon: "🐘", color: "#b3204f",
  title: b("Big Data Platform, Step by Step", "פלטפורמת Big Data, צעד אחר צעד"),
  blurb: b("From 'is this even big data?' to running Kafka, Spark, Airflow and a lakehouse that people trust.", "מ'זה בכלל big data?' ועד הפעלה של Kafka, Spark, Airflow ו-lakehouse שסומכים עליו."),
  audience: b("Infra and backend engineers who were asked to run or design a data platform. Basic SQL is enough.", "מהנדסי תשתיות ו-backend שהתבקשו להפעיל או לתכנן פלטפורמת נתונים. מספיק SQL בסיסי."),
  stages: [
    st("Stage 1 · The map", "שלב 1 · המפה", "Know the parts, and when you need none of them.", "להכיר את החלקים, ומתי לא צריך אף אחד מהם.", [
      s("pr-big-data", "The whole field in one lesson, including when one machine is enough.", "כל התחום בשיעור אחד, כולל מתי מכונה אחת מספיקה."),
      s("db-olap-columnar", "Why columns make analytics fast.", "למה עמודות הופכות אנליטיקה למהירה."),
      s("hadoop-in-production", "Where it all came from, and how it stays available.", "מאיפה הכול התחיל, ואיך זה נשאר זמין.")]),
    st("Stage 2 · Moving data", "שלב 2 · להזיז נתונים", "Events and changes, as they happen.", "אירועים ושינויים, בזמן שהם קורים.", [
      s("staff-kafka-deep", "The log that everything is built on.", "ה-log שעליו הכול בנוי."),
      s("data-cdc-debezium", "Every change in the database, as an event.", "כל שינוי ב-DB, כאירוע."),
      s("data-stream-processing", "Windows, late events and state.", "חלונות, אירועים מאחרים ו-state.")]),
    st("Stage 3 · Storing and computing", "שלב 3 · לאחסן ולחשב", "Files that act like tables, and engines that read them.", "קבצים שמתנהגים כמו טבלאות, ומנועים שקוראים אותם.", [
      s("data-lakehouse-formats", "Iceberg, Delta and Hudi.", "Iceberg, Delta ו-Hudi."),
      s("spark-performance", "Why jobs are slow, and how the UI tells you.", "למה jobs איטיים, ואיך ה-UI מגלה."),
      s("trino-query-engines", "Interactive SQL on the same files.", "SQL אינטראקטיבי על אותם קבצים.")]),
    st("Stage 4 · Trust", "שלב 4 · אמון", "A platform that's fast and wrong is worse than none.", "פלטפורמה מהירה ושגויה גרועה יותר מכלום.", [
      s("airflow-orchestration", "Order, retries and safe backfills.", "סדר, ניסיונות חוזרים ו-backfill בטוח."),
      s("data-contracts-schema-registry", "Producers can't break consumers by surprise.", "מי שמייצר נתונים לא שובר בהפתעה את מי שצורך אותם."),
      s("data-quality-observability", "Find bad data before finance does.", "למצוא נתונים שגויים לפני מחלקת הכספים.")])
  ]
});
INFRA.paths.push({
  id: "high-availability-steps", icon: "🛟", color: "#2b7a2f",
  title: b("Redundancy & High Availability, Step by Step", "יתירות וזמינות גבוהה, צעד אחר צעד"),
  blurb: b("Find every single point of failure, remove the ones that matter, and prove it by switching things off.", "למצוא כל SPOF, להסיר את אלה שחשובים, ולהוכיח את זה על ידי כיבוי בכוונה."),
  audience: b("Anyone responsible for a system that must stay up. You should know what a load balancer and a replica are.", "כל מי שאחראי למערכת שחייבת לעבוד. צריך לדעת מה זה load balancer ומה זה replica."),
  stages: [
    st("Stage 1 · The ideas and the numbers", "שלב 1 · הרעיונות והמספרים", "How much availability do you need, and what does a second copy give?", "כמה זמינות צריך, ומה נותן עותק שני?", [
      s("rel-ha", "The vocabulary: SPOF, N+1, active-active.", "אוצר המילים: SPOF, N+1, active-active."),
      s("math-availability-nines", "Chains multiply and copies help, with real numbers.", "שרשראות מוכפלות ועותקים עוזרים, עם מספרים אמיתיים."),
      s("ha-every-layer", "Walk from DNS to the power socket.", "סיור מה-DNS ועד השקע.")]),
    st("Stage 2 · Traffic", "שלב 2 · תעבורה", "Something has to notice the failure and move users.", "משהו צריך לשים לב לתקלה ולהעביר את המשתמשים.", [
      s("net-load-balancing", "Health checks and algorithms.", "health checks ואלגוריתמים."),
      s("ha-vip-keepalived", "Build a failover yourself and measure it.", "לבנות failover לבד ולמדוד אותו."),
      s("dns-failover-in-practice", "Between sites, and why it's slower than you think.", "בין אתרים, ולמה זה איטי ממה שחושבים.")]),
    st("Stage 3 · State", "שלב 3 · state", "The hard part: two copies that must agree.", "החלק הקשה: שני עותקים שחייבים להסכים.", [
      s("pr-clusters", "Quorum, split brain and fencing.", "quorum, split brain ו-fencing."),
      s("db-postgres-ha-patroni", "Automatic database failover that doesn't lose data.", "failover אוטומטי ל-DB בלי לאבד נתונים."),
      s("k8s-ha-cluster", "A cluster that survives a zone.", "cluster ששורד נפילת zone."),
      s("staff-multi-region-data", "When one region isn't enough.", "כש-region אחד לא מספיק.")]),
    st("Stage 4 · Proof", "שלב 4 · הוכחה", "Until you test it, it's a diagram.", "עד שלא בודקים, זו רק דיאגרמה.", [
      s("rel-chaos-engineering", "Break things on purpose, safely.", "לשבור דברים בכוונה ובבטחה."),
      s("rel-bcdr", "When everything in one place is gone.", "כשכל מה שבמקום אחד נעלם."),
      s("rel-dr-drills", "Run the drill, with a clock.", "להריץ את התרגיל, עם שעון.")])
  ]
});

G("NameNode", "data", "hadoop-in-production", "The HDFS server that knows every file and where its blocks are. It keeps all of it in memory.", "השרת ב-HDFS שמכיר כל קובץ ויודע איפה ה-blocks שלו. הוא מחזיק הכול בזיכרון.");
G("YARN", "data", "hadoop-in-production", "Hadoop's resource manager: shares the memory and CPU of the cluster between jobs.", "מנהל המשאבים של Hadoop: מחלק את הזיכרון וה-CPU של ה-cluster בין jobs.");
G("Shuffle (Spark)", "data", "spark-performance", "Regrouping data by key between machines over the network. Usually the most expensive part of a job.", "קיבוץ מחדש של נתונים לפי מפתח בין מכונות דרך הרשת. בדרך כלל החלק היקר ביותר ב-job.");
G("Data skew", "data", "spark-performance", "One key has far more rows than others, so one task runs long after the rest are done.", "למפתח אחד יש הרבה יותר שורות מלאחרים, ולכן task אחד רץ הרבה אחרי שכולם סיימו.");
G("Broadcast join", "data", "spark-performance", "The small table is copied to every worker, so the large one doesn't have to move.", "הטבלה הקטנה מועתקת לכל worker, ולכן הגדולה לא צריכה לזוז.");
G("DAG (orchestration)", "data", "airflow-orchestration", "Tasks with dependencies and no loops: what runs after what.", "tasks עם תלויות ובלי מעגלים: מה רץ אחרי מה.");
G("Shared fate", "reliability", "ha-every-layer", "Two copies that depend on the same thing and fail together.", "שני עותקים שתלויים באותו דבר, ולכן נופלים ביחד.");
G("Virtual IP (VIP)", "reliability", "ha-vip-keepalived", "An address that moves between machines, so that clients never change it.", "כתובת שעוברת בין מכונות, כך שהלקוחות אף פעם לא משנים אותה.");
G("VRRP", "reliability", "ha-vip-keepalived", "The protocol that routers and keepalived use to decide who holds a virtual IP.", "הפרוטוקול שבו נתבים ו-keepalived מחליטים מי מחזיק IP וירטואלי.");
})();
