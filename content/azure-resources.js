window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// Azure Resources track: Storage Account, Key Vault, Cosmos DB
// Limits verified against learn.microsoft.com in December 2026.

window.INFRA.lessons.push({
  id: "azure-storage-account",
  track: "azure",
  order: 1,
  icon: "🗄️",
  level: 2,
  minutes: 16,
  title: {
    en: "Azure Storage Account in Depth: Kinds, Services, Redundancy, Tiers and Locking It Down",
    he: "Azure Storage Account לעומק: סוגים, שירותים, redundancy, tiers ואבטחה"
  },
  tldr: {
    en: "A Storage Account is one DNS name, one redundancy setting and one security boundary that holds Blob, Files, Queues and Tables. Pick StorageV2 with ZRS or GZRS, turn off shared keys and public access, use Entra ID roles and user delegation SAS, and let lifecycle rules move cold data down the tiers.",
    he: "Storage Account הוא שם DNS אחד, הגדרת redundancy אחת וגבול אבטחה אחד שמחזיק Blob, Files, Queues ו-Tables. בוחרים StorageV2 עם ZRS או GZRS, מכבים shared keys וגישה ציבורית, עובדים עם תפקידי Entra ID ועם user delegation SAS, ונותנים ל-lifecycle rules להוריד דאטה קר במורד ה-tiers."
  },
  intro: {
    en: `<p>Your first task on a new project sounds like five minutes of work: "create a Storage Account for the invoices". You open the portal, type a name, and then the questions start. Which kind? LRS or ZRS? Hot or cool? A colleague offers a shortcut: leave the defaults and copy the connection string into the app, "that's how we did the last one".</p>
<p>That shortcut works today, and it leaves you with a root password in a config file and an address that is open to the internet. In this lesson we'll go through the questions one by one, create the account properly with the CLI, Bicep and Python, and see what it can do under load and what it costs. By the end you'll be able to explain every flag you typed.</p>`,
    he: `<p>המשימה הראשונה שלך בפרויקט חדש נשמעת כמו חמש דקות עבודה: "תקים Storage Account לחשבוניות". אתה פותח את הפורטל, מקליד שם, ואז מתחילות השאלות. איזה סוג? LRS או ZRS? Hot או cool? קולגה מציע קיצור דרך: תשאיר את ברירות המחדל ותעתיק את ה-connection string לאפליקציה, "ככה עשינו את הקודם".</p>
<p>הקיצור הזה עובד היום, ומשאיר אותך עם סיסמת root בקובץ קונפיגורציה ועם כתובת שפתוחה לאינטרנט. בשיעור הזה נעבור על השאלות אחת אחת, נקים את ה-account כמו שצריך עם ה-CLI, עם Bicep ועם Python, ונראה איך הוא מתנהג תחת עומס וכמה הוא עולה. בסוף תוכל להסביר כל flag שהקלדת.</p>`
  },
  analogy: {
    en: "A Storage Account is a self-storage building. The building has one street address (the account name, unique in the whole city), one alarm system and one fence (network rules and auth), and one insurance policy (redundancy: a copy in the same building, in three buildings across town, or also in another city). Inside there are different kinds of rooms: big warehouse halls for boxes (Blob), shared offices with a filing cabinet you can mount like a drive (Files), a mail slot (Queues) and a card index (Tables). Moving boxes to the basement (cool, cold, archive) is cheaper rent, but you pay every time you bring one up, and the basement has a minimum lease.",
    he: "Storage Account הוא בניין של מחסנים להשכרה. לבניין יש כתובת אחת (שם ה-account, ייחודי בכל העיר), מערכת אזעקה וגדר אחת (חוקי רשת והזדהות), ופוליסת ביטוח אחת (redundancy: עותק באותו בניין, בשלושה בניינים ברחבי העיר, או גם בעיר אחרת). בפנים יש סוגים שונים של חדרים: אולמות ענקיים לקרטונים (Blob), משרדים משותפים עם ארון תיקים שאפשר לחבר כמו כונן (Files), תיבת דואר (Queues) וכרטסת (Tables). להעביר קרטונים למרתף (cool, cold, archive) זה שכירות זולה יותר, אבל משלמים בכל פעם שמעלים קרטון למעלה, ולמרתף יש תקופת שכירות מינימלית."
  },
  sections: [
    {
      h: { en: "One account, many services: what you are really creating", he: "account אחד, הרבה שירותים: מה אתה בעצם מקים" },
      body: {
        en: `<p>A <strong>Storage Account</strong> is not a disk and not a bucket. It is a <em>container of services</em> that share one name, one redundancy setting, one network boundary and one set of keys. Everything you create inside it inherits those settings.</p>
<p>So the first design decision comes before any flag: <strong>how many accounts</strong> do you need? Split by environment, by data sensitivity and by redundancy need, not by microservice. The invoices deserve an account of their own if they are more sensitive than the rest, or if they must survive something that the rest doesn't have to.</p>
<p>Next comes the kind. There are four, and the first row is the answer in most cases:</p>
<table><tr><th>Account kind</th><th>What it holds</th><th>Use it for</th></tr>
<tr><td><strong>Standard general-purpose v2</strong> (<code>StorageV2</code>)</td><td>Blob, Files, Queues, Tables, Data Lake Gen2</td><td>The default for almost everything. HDD-backed, all redundancy options, all access tiers.</td></tr>
<tr><td><strong>Premium block blobs</strong> (<code>BlockBlobStorage</code>)</td><td>Block and append blobs only</td><td>Low-latency, high-transaction blob workloads (IoT ingest, analytics scratch, AI training reads). LRS or ZRS only, no tiers.</td></tr>
<tr><td><strong>Premium (SSD) file shares</strong> (<code>FileStorage</code>)</td><td>Azure Files only</td><td>SMB/NFS shares for databases, lift-and-shift apps, AKS volumes that need IOPS.</td></tr>
<tr><td><strong>Premium page blobs</strong></td><td>Page blobs</td><td>Unmanaged VM disks (legacy). Use Managed Disks instead.</td></tr></table>
<p>The premium kinds each hold one type of data and buy you speed. Unless you already know that you need that speed, take <code>StorageV2</code>. These are the services you get inside it:</p>
<ul>
<li><strong>Blob</strong> is object storage: block blobs for files, append blobs for logs, page blobs for disks. The endpoint is <code>https://&lt;account&gt;.blob.core.windows.net</code>. Our invoices will live here.</li>
<li><strong>Data Lake Storage Gen2</strong> is Blob with the <strong>hierarchical namespace</strong> (HNS) turned on, at the endpoint <code>.dfs.core.windows.net</code>. Directories become real objects, so renaming a folder is one atomic operation instead of copying millions of blobs, and you get POSIX-style ACLs. Turn it on for data lakes of Spark, Databricks, Synapse or Fabric. Leave it off for plain app storage, because a few Blob features behave differently with HNS.</li>
<li><strong>Files</strong> gives you managed SMB and NFS shares that you can mount from VMs, from AKS or from on-prem.</li>
<li><strong>Queues</strong> are simple and cheap: 64 KB messages, no ordering, no dead-letter queue (DLQ). <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">The Azure messaging lesson</a> explains when Service Bus is the better pick.</li>
<li><strong>Tables</strong> is a key-value store keyed by <code>PartitionKey</code> + <code>RowKey</code>. It's cheap but has no secondary indexes; <a href="#/lesson/azure-cosmos-db">Cosmos DB for Table</a> is the upgrade path.</li>
</ul>
<p>The name has strict rules because it becomes a public DNS name: <strong>3-24 characters, lowercase letters and numbers only, globally unique</strong>. Container names are more relaxed, 3-63 characters of lowercase letters, numbers and hyphens. Blob names can be up to 1,024 characters, and the <code>/</code> in them is just another character unless HNS is on. In other words, <code>2026/12/inv-1001.pdf</code> looks like a folder path but is one long name.</p>
<p>Sometimes the right answer is another service: Managed Disks for a VM disk, Azure NetApp Files for very high-performance enterprise NFS, Service Bus for a real message broker, Cosmos DB for a NoSQL database you can query. If object, block and file storage are still a blur, start with <a href="#/lesson/cloud-storage">Cloud Storage</a>.</p>
<p>We have a kind and a name. The next question on the form is how many copies of the data to keep, and where.</p>`,
        he: `<p><strong>Storage Account</strong> הוא לא דיסק ולא bucket. הוא <em>מכולה של שירותים</em> שחולקים שם אחד, הגדרת redundancy אחת, גבול רשת אחד וסט אחד של מפתחות. כל מה שיוצרים בתוכו יורש את ההגדרות האלה.</p>
<p>לכן החלטת התכנון הראשונה באה עוד לפני ה-flags: <strong>כמה accounts</strong> צריך? מפצלים לפי סביבה, לפי רגישות הדאטה ולפי דרישת ה-redundancy, ולא לפי microservice. לחשבוניות מגיע account משלהן אם הן רגישות יותר מהשאר, או אם הן חייבות לשרוד משהו שהשאר לא חייבים.</p>
<p>אחר כך בוחרים סוג. יש ארבעה, והשורה הראשונה היא התשובה ברוב המקרים:</p>
<table><tr><th>סוג account</th><th>מה הוא מחזיק</th><th>למה משתמשים בו</th></tr>
<tr><td><strong>Standard general-purpose v2</strong> (<code>StorageV2</code>)</td><td>Blob, Files, Queues, Tables, Data Lake Gen2</td><td>ברירת המחדל כמעט לכל דבר. מבוסס HDD, כל אפשרויות ה-redundancy וכל ה-access tiers.</td></tr>
<tr><td><strong>Premium block blobs</strong> (<code>BlockBlobStorage</code>)</td><td>רק block blobs ו-append blobs</td><td>עומסי blob עם latency נמוך והרבה טרנזקציות (קליטת IoT, scratch לאנליטיקה, קריאות של אימון AI). רק LRS או ZRS, בלי tiers.</td></tr>
<tr><td><strong>Premium (SSD) file shares</strong> (<code>FileStorage</code>)</td><td>רק Azure Files</td><td>שיתופי SMB או NFS לבסיסי נתונים, לאפליקציות שעוברות כמו שהן, ול-volumes ב-AKS שצריכים IOPS.</td></tr>
<tr><td><strong>Premium page blobs</strong></td><td>Page blobs</td><td>דיסקים לא מנוהלים של VM (legacy). היום משתמשים ב-Managed Disks.</td></tr></table>
<p>כל אחד מסוגי ה-premium מחזיק סוג אחד של דאטה וקונה לך מהירות. אם אתה לא יודע מראש שאתה צריך אותה, קח <code>StorageV2</code>. אלה השירותים שתקבל בתוכו:</p>
<ul>
<li><strong>Blob</strong> הוא אחסון אובייקטים: block blobs לקבצים, append blobs ללוגים, page blobs לדיסקים. ה-endpoint הוא <code>https://&lt;account&gt;.blob.core.windows.net</code>. כאן יגורו החשבוניות שלנו.</li>
<li><strong>Data Lake Storage Gen2</strong> הוא Blob עם <strong>hierarchical namespace</strong> (HNS) פעיל, בכתובת <code>.dfs.core.windows.net</code>. תיקיות הופכות לאובייקטים אמיתיים, כך ששינוי שם של תיקייה הוא פעולה אטומית אחת במקום להעתיק מיליוני blobs, ומקבלים ACLs בסגנון POSIX. מפעילים אותו ל-data lake של Spark, Databricks, Synapse או Fabric. לאחסון רגיל של אפליקציה משאירים אותו כבוי, כי כמה יכולות של Blob מתנהגות אחרת עם HNS.</li>
<li><strong>Files</strong> נותן שיתופי SMB ו-NFS מנוהלים, שאפשר לעשות להם mount מ-VMs, מ-AKS או מה-on-prem.</li>
<li><strong>Queues</strong> הם תורים פשוטים וזולים: הודעות של 64 KB, בלי סדר ובלי dead-letter queue (DLQ). מתי Service Bus עדיף מוסבר <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">בשיעור על ה-messaging של Azure</a>.</li>
<li><strong>Tables</strong> הוא מאגר key-value שהמפתח שלו הוא <code>PartitionKey</code> + <code>RowKey</code>. הוא זול, אבל בלי secondary indexes. מסלול השדרוג הוא <a href="#/lesson/azure-cosmos-db">Cosmos DB for Table</a>.</li>
</ul>
<p>לשם יש חוקים נוקשים, כי הוא הופך לשם DNS ציבורי: <strong>3 עד 24 תווים, רק אותיות קטנות ומספרים, וייחודי בכל העולם</strong>. שמות של containers גמישים יותר: 3 עד 63 תווים של אותיות קטנות, מספרים ומקפים. שם של blob יכול להגיע ל-1,024 תווים, וה-<code>/</code> שבו הוא סתם תו, אלא אם HNS פעיל. כלומר <code>2026/12/inv-1001.pdf</code> נראה כמו נתיב של תיקיות, אבל הוא שם אחד ארוך.</p>
<p>לפעמים התשובה הנכונה היא שירות אחר: Managed Disks לדיסק של VM, Azure NetApp Files ל-NFS ארגוני עם ביצועים גבוהים מאוד, Service Bus כשצריך message broker אמיתי, ו-Cosmos DB לבסיס נתונים NoSQL עם שאילתות. אם ההבדל בין object, block ו-file עוד לא ברור לך, התחל מהשיעור <a href="#/lesson/cloud-storage">Cloud Storage</a>.</p>
<p>יש לנו סוג ויש שם. השאלה הבאה בטופס היא כמה עותקים של הדאטה לשמור, ואיפה.</p>`
      }
    },
    {
      h: { en: "How many copies, how warm, and how far it stretches", he: "כמה עותקים, כמה חם, ועד כמה זה נמתח" },
      body: {
        en: `<p>That setting is called <strong>redundancy</strong>. You choose it per account, and it applies to every service inside. Read the last column first and ask what you want to survive:</p>
<table><tr><th>Option</th><th>Copies</th><th>Durability (per year)</th><th>Survives</th></tr>
<tr><td>LRS</td><td>3 in one datacenter</td><td>11 nines</td><td>Disk, server, rack failure</td></tr>
<tr><td>ZRS</td><td>Synchronously across 3+ availability zones</td><td>12 nines</td><td>A whole zone going down, with no failover needed</td></tr>
<tr><td>GRS / RA-GRS</td><td>LRS in primary + async LRS copy in the paired region</td><td>16 nines</td><td>Region loss, after a failover</td></tr>
<tr><td>GZRS / RA-GZRS</td><td>ZRS in primary + async LRS copy in the paired region</td><td>16 nines</td><td>Zone loss with no action, region loss after a failover</td></tr></table>
<p>For most production data the jump that matters is from LRS to ZRS: a zone can disappear and nobody has to do anything. The two options with a G add a copy in another region, and that copy has a few rules of its own.</p>
<p><strong>Geo-replication is asynchronous</strong>, so a regional disaster can lose the last minutes of writes. Geo priority replication gives block blobs an RPO (the amount of data you may lose, measured in time) of 15 minutes or less, as of 2026. The second copy is also invisible until a failover, unless you picked an option with <strong>RA-</strong>. Then you can <em>read</em> from it at any time through <code>&lt;account&gt;-secondary.blob.core.windows.net</code>.</p>
<p>You start the <strong>failover</strong> yourself. A <em>planned</em> one, while the primary is healthy, loses no data and is good for DR drills. An <em>unplanned</em> one, when the primary is down, means accepting the RPO. Either way the DNS name moves to the secondary and your app keeps the same URL. Afterwards, check the redundancy and re-enable geo-replication.</p>
<p>The next setting is about money. <strong>Access tiers</strong>, for block blobs only, trade a lower storage price for a higher access price. The column to notice is the minimum number of days:</p>
<table><tr><th>Tier</th><th>Minimum days (early-deletion charge)</th><th>First byte</th><th>Notes</th></tr>
<tr><td>Hot</td><td>none</td><td>ms</td><td>Default for new GPv2 accounts</td></tr>
<tr><td>Cool</td><td>30</td><td>ms</td><td>Per-GB read charge</td></tr>
<tr><td>Cold</td><td>90</td><td>ms</td><td>Cheaper storage, pricier reads</td></tr>
<tr><td>Archive</td><td>180</td><td>hours (rehydration up to 15 h)</td><td>Offline; only on LRS, GRS, RA-GRS accounts</td></tr></table>
<p>Archive is different from the others: the data is offline, and you wait hours to get it back. It also doesn't exist on ZRS or GZRS accounts, so data that you plan to archive belongs in a separate account.</p>
<p>Nobody moves blobs between tiers by hand. A <strong>lifecycle management</strong> policy moves them down (or deletes them) by days since creation, last modification or last access, filtered by prefix or by blob index tag. It can't bring anything back from archive. A newer <em>smart tier</em> moves data between hot, cool and cold automatically. The general theory and the S3 side are in <a href="#/lesson/cloud-storage-lifecycle">Object Storage at Scale</a>.</p>
<p>Finally, how much can one account take? For standard accounts, as of 2026, the total is rarely the problem. Look at the second and third rows, where the limit is per prefix and per blob:</p>
<table><tr><th>What</th><th>Limit</th></tr>
<tr><td>Account capacity, total ingress, egress, request rate</td><td>No architectural limit; talk to Microsoft above 100 PiB, 1 Tbps or 1 million transactions/s</td></tr>
<tr><td>Writes per partitioned name prefix</td><td>Up to 3,500 requests/s</td></tr>
<tr><td>Reads of one single blob</td><td>Up to 5,500 requests/s</td></tr>
<tr><td>Max block blob</td><td>About 190.7 TiB (50,000 blocks of 4,000 MiB)</td></tr>
<tr><td>Accounts per region per subscription</td><td>250 by default, up to 1,000 by self-service quota request</td></tr>
<tr><td>Private endpoints / IP rules / VNet rules per account</td><td>200 / 400 / 400</td></tr></table>
<p>When you go over a partition's limit you get <code>503 Server Busy</code> or <code>500 Operation Timeout</code>. The answer is to back off exponentially and to spread the names, and we'll see how further on.</p>
<blockquote>⚠️ The docs disagree with each other here. Older pages (and the account overview page, as of late 2026) still list default per-account caps of 5 PiB and 20,000-40,000 requests/s depending on region, while the newer scalability-targets page describes targets per prefix and per blob. If you plan near those numbers, check the current quota page and talk to support.</blockquote>
<p>For the invoices we now have an answer: <code>StorageV2</code>, ZRS, hot. Let's create it.</p>`,
        he: `<p>ההגדרה הזאת נקראת <strong>redundancy</strong>. בוחרים אותה ברמת ה-account, והיא חלה על כל השירותים שבו. קרא קודם את העמודה האחרונה, ושאל את עצמך מה אתה רוצה לשרוד:</p>
<table><tr><th>אפשרות</th><th>עותקים</th><th>Durability (לשנה)</th><th>שורד</th></tr>
<tr><td>LRS</td><td>3 עותקים ב-datacenter אחד</td><td>11 תשיעיות</td><td>תקלה בדיסק, בשרת או ב-rack</td></tr>
<tr><td>ZRS</td><td>סינכרוני על פני 3 availability zones או יותר</td><td>12 תשיעיות</td><td>נפילה של zone שלם, בלי צורך ב-failover</td></tr>
<tr><td>GRS / RA-GRS</td><td>LRS ב-primary ועותק LRS אסינכרוני ב-region המשויך</td><td>16 תשיעיות</td><td>אובדן region, אחרי failover</td></tr>
<tr><td>GZRS / RA-GZRS</td><td>ZRS ב-primary ועותק LRS אסינכרוני ב-region המשויך</td><td>16 תשיעיות</td><td>אובדן zone בלי לעשות כלום, ואובדן region אחרי failover</td></tr></table>
<p>לרוב הדאטה ב-production הקפיצה החשובה היא מ-LRS ל-ZRS: zone שלם יכול להיעלם, ואף אחד לא צריך לעשות כלום. שתי האפשרויות עם האות G מוסיפות עותק ב-region אחר, ולעותק הזה יש כמה חוקים משלו.</p>
<p><strong>ה-geo-replication אסינכרוני</strong>, ולכן אסון אזורי יכול לאבד את הדקות האחרונות של כתיבות. Geo priority replication נותן ל-block blobs נקודת RPO (כמה דאטה מותר לאבד, במונחי זמן) של 15 דקות לכל היותר, נכון ל-2026. העותק השני גם בלתי נראה עד שעושים failover, אלא אם בחרת אפשרות עם <strong>RA-</strong> בשם. אז אפשר <em>לקרוא</em> ממנו בכל רגע, דרך <code>&lt;account&gt;-secondary.blob.core.windows.net</code>.</p>
<p>את ה-<strong>failover</strong> אתה מפעיל בעצמך. failover <em>מתוכנן</em>, כשה-primary תקין, לא מאבד דאטה ומתאים לתרגילי DR. failover <em>לא מתוכנן</em>, כשה-primary נפל, אומר שאתה מקבל את ה-RPO. בשני המקרים שם ה-DNS עובר ל-secondary, והאפליקציה ממשיכה עם אותו URL. אחרי זה בודקים את ה-redundancy ומפעילים מחדש את ה-geo-replication.</p>
<p>ההגדרה הבאה היא עניין של כסף. <strong>Access tiers</strong>, שקיימים רק ל-block blobs, נותנים אחסון זול יותר תמורת גישה יקרה יותר. שים לב לעמודה של מספר הימים המינימלי:</p>
<table><tr><th>Tier</th><th>ימים מינימליים (חיוב על מחיקה מוקדמת)</th><th>בייט ראשון</th><th>הערות</th></tr>
<tr><td>Hot</td><td>אין</td><td>ms</td><td>ברירת המחדל ב-account חדש של GPv2</td></tr>
<tr><td>Cool</td><td>30</td><td>ms</td><td>חיוב לכל GB שנקרא</td></tr>
<tr><td>Cold</td><td>90</td><td>ms</td><td>אחסון זול יותר, קריאות יקרות יותר</td></tr>
<tr><td>Archive</td><td>180</td><td>שעות (rehydration עד 15 שעות)</td><td>Offline. רק ב-accounts של LRS, GRS או RA-GRS</td></tr></table>
<p>Archive שונה מהאחרים: הדאטה offline, ומחכים שעות כדי לקבל אותו בחזרה. הוא גם לא קיים ב-accounts של ZRS או GZRS, ולכן דאטה שמתכננים להעביר לארכיון שייך ל-account נפרד.</p>
<p>אף אחד לא מעביר blobs בין tiers ביד. מדיניות <strong>lifecycle management</strong> מורידה אותם (או מוחקת) לפי ימים מאז היצירה, השינוי האחרון או הגישה האחרונה, עם סינון לפי prefix או לפי blob index tag. להחזיר דאטה מ-archive היא לא יודעת. ה-<em>smart tier</em> החדש יותר מזיז דאטה בין hot, cool ו-cold לבד. התאוריה הכללית והצד של S3 נמצאים בשיעור <a href="#/lesson/cloud-storage-lifecycle">Object Storage בקנה מידה גדול</a>.</p>
<p>ולבסוף, כמה account אחד מסוגל לספוג? ב-accounts מסוג standard, נכון ל-2026, הסך הכולל הוא כמעט אף פעם לא הבעיה. הסתכל על השורה השנייה והשלישית, שבהן המגבלה היא לכל prefix ולכל blob:</p>
<table><tr><th>מה</th><th>מגבלה</th></tr>
<tr><td>קיבולת, ingress ו-egress כוללים, קצב בקשות</td><td>אין מגבלה ארכיטקטונית. מעל 100 PiB, 1 Tbps או מיליון טרנזקציות בשנייה מדברים עם Microsoft</td></tr>
<tr><td>כתיבות לכל prefix של שמות</td><td>עד 3,500 בקשות בשנייה</td></tr>
<tr><td>קריאות של blob בודד</td><td>עד 5,500 בקשות בשנייה</td></tr>
<tr><td>Block blob מקסימלי</td><td>בערך 190.7 TiB (50,000 בלוקים של 4,000 MiB)</td></tr>
<tr><td>Accounts לכל region בכל subscription</td><td>250 כברירת מחדל, עד 1,000 בבקשת quota עצמית</td></tr>
<tr><td>Private endpoints, חוקי IP וחוקי VNet לכל account</td><td>200, 400 ו-400</td></tr></table>
<p>מי שעובר את המגבלה של partition מקבל <code>503 Server Busy</code> או <code>500 Operation Timeout</code>. התשובה היא backoff אקספוננציאלי ופיזור של השמות, ובהמשך נראה איך.</p>
<blockquote>⚠️ המסמכים כאן סותרים זה את זה. דפים ישנים (וגם דף ה-overview של ה-account, נכון לסוף 2026) עדיין מציגים תקרות ברירת מחדל ל-account של 5 PiB ושל 20,000 עד 40,000 בקשות בשנייה, תלוי ב-region. דף ה-scalability targets החדש יותר מתאר יעדים לכל prefix ולכל blob. אם אתה מתכנן להתקרב למספרים האלה, בדוק את דף ה-quota העדכני ודבר עם התמיכה.</blockquote>
<p>לחשבוניות כבר יש לנו תשובה: <code>StorageV2</code>, עם ZRS, ב-hot. עכשיו נקים אותו.</p>`
      }
    },
    {
      h: { en: "Create it hardened, then use it without a key", he: "מקימים אותו מוקשח, ומשתמשים בו בלי מפתח" },
      body: {
        en: `<p>The first command creates the account zone-redundant, with no shared keys, no anonymous blobs, TLS 1.2+ and a firewall that denies by default. The second one is the step people forget, a role that lets <em>you</em> touch the data:</p>
<pre>az storage account create -g rg-data -n stcontosoprod01 -l westeurope \\
  --kind StorageV2 --sku Standard_ZRS --access-tier Hot \\
  --allow-shared-key-access false --allow-blob-public-access false \\
  --min-tls-version TLS1_2 --default-action Deny --bypass AzureServices \\
  --public-network-access Disabled

# data-plane role for your own user (control-plane Owner is NOT enough)
az role assignment create --assignee "$(az ad signed-in-user show --query id -o tsv)" \\
  --role "Storage Blob Data Contributor" \\
  --scope "$(az storage account show -g rg-data -n stcontosoprod01 --query id -o tsv)"

az storage container create --account-name stcontosoprod01 -n invoices --auth-mode login</pre>
<p>Being <code>Owner</code> of the account lets you manage it, not read what's inside. That's why the role assignment comes before the container. Notice also <code>--auth-mode login</code>: the CLI uses your own Entra ID identity, because there is no usable key.</p>
<p>One consequence to expect: with <code>--public-network-access Disabled</code>, the last command works only from inside the network, through a private endpoint. From your laptop it will be refused, and that is what we asked for. The next section shows how to open that private way in.</p>
<p>In a real project this belongs in code. Here is the same account in <strong>Bicep</strong>. Look for two differences, the SKU and the second resource:</p>
<pre>resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stcontosoprod01'
  location: resourceGroup().location
  kind: 'StorageV2'
  sku: { name: 'Standard_GZRS' }
  properties: {
    accessTier: 'Hot'
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}

resource blobSvc 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: sa
  name: 'default'
  properties: {
    isVersioningEnabled: true
    deleteRetentionPolicy: { enabled: true, days: 14 }
    containerDeleteRetentionPolicy: { enabled: true, days: 14 }
  }
}</pre>
<p>This version uses <code>Standard_GZRS</code>, which adds the copy in another region. The <code>blobServices</code> resource turns on versioning and keeps deleted blobs and containers for 14 days, so a wrong delete can be undone.</p>
<p>Now the application, in <strong>Python</strong>. It uploads an invoice with a managed identity, and then gives a browser a link that can only read this one file, for 15 minutes:</p>
<pre>from datetime import datetime, timedelta, timezone
from azure.identity import DefaultAzureCredential
from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions

url = "https://stcontosoprod01.blob.core.windows.net"
svc = BlobServiceClient(url, credential=DefaultAzureCredential())
svc.get_blob_client("invoices", "2026/12/inv-1001.pdf").upload_blob(open("inv.pdf", "rb"), overwrite=True)

now = datetime.now(timezone.utc)
udk = svc.get_user_delegation_key(now, now + timedelta(hours=1))   # max 7 days
sas = generate_blob_sas("stcontosoprod01", "invoices", "2026/12/inv-1001.pdf",
                        user_delegation_key=udk, permission=BlobSasPermissions(read=True),
                        expiry=now + timedelta(minutes=15))
print(f"{url}/invoices/2026/12/inv-1001.pdf?{sas}")</pre>
<p>Search the program for a password: there isn't one. <code>DefaultAzureCredential</code> finds the identity of the machine it runs on. The link is a <strong>SAS</strong> (shared access signature), a URL that carries its own permission, and here it's signed with a key that Entra ID issued for one hour, not with the account key.</p>
<p>So there are several ways to prove who you are. Which of them should you allow?</p>`,
        he: `<p>הפקודה הראשונה יוצרת את ה-account כשהוא zone-redundant, בלי shared keys, בלי blobs אנונימיים, עם TLS 1.2 ומעלה ועם firewall שחוסם כברירת מחדל. השנייה היא הצעד ששוכחים, תפקיד שמאפשר <em>לך</em> לגעת בדאטה:</p>
<pre>az storage account create -g rg-data -n stcontosoprod01 -l westeurope \\
  --kind StorageV2 --sku Standard_ZRS --access-tier Hot \\
  --allow-shared-key-access false --allow-blob-public-access false \\
  --min-tls-version TLS1_2 --default-action Deny --bypass AzureServices \\
  --public-network-access Disabled

# data-plane role for your own user (control-plane Owner is NOT enough)
az role assignment create --assignee "$(az ad signed-in-user show --query id -o tsv)" \\
  --role "Storage Blob Data Contributor" \\
  --scope "$(az storage account show -g rg-data -n stcontosoprod01 --query id -o tsv)"

az storage container create --account-name stcontosoprod01 -n invoices --auth-mode login</pre>
<p>מי שהוא <code>Owner</code> של ה-account יכול לנהל אותו, אבל לא לקרוא את מה שבפנים. לכן הקצאת התפקיד באה לפני ה-container. שים לב גם ל-<code>--auth-mode login</code>: ה-CLI משתמש בזהות Entra ID שלך, כי אין מפתח שאפשר להשתמש בו.</p>
<p>יש לזה תוצאה שכדאי לצפות לה: עם <code>--public-network-access Disabled</code>, הפקודה האחרונה עובדת רק מתוך הרשת, דרך private endpoint. מהלפטופ שלך היא תסורב, וזה בדיוק מה שביקשנו. בחלק הבא נראה איך פותחים את הדרך הפרטית פנימה.</p>
<p>בפרויקט אמיתי זה שייך לקוד. הנה אותו account ב-<strong>Bicep</strong>. חפש שני הבדלים, ה-SKU וה-resource השני:</p>
<pre>resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stcontosoprod01'
  location: resourceGroup().location
  kind: 'StorageV2'
  sku: { name: 'Standard_GZRS' }
  properties: {
    accessTier: 'Hot'
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}

resource blobSvc 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: sa
  name: 'default'
  properties: {
    isVersioningEnabled: true
    deleteRetentionPolicy: { enabled: true, days: 14 }
    containerDeleteRetentionPolicy: { enabled: true, days: 14 }
  }
}</pre>
<p>הגרסה הזאת משתמשת ב-<code>Standard_GZRS</code>, שמוסיף עותק ב-region אחר. ה-resource בשם <code>blobServices</code> מפעיל versioning, ושומר blobs ו-containers שנמחקו למשך 14 ימים, כך שאפשר לבטל מחיקה בטעות.</p>
<p>עכשיו האפליקציה, ב-<strong>Python</strong>. היא מעלה חשבונית עם managed identity, ואז נותנת לדפדפן קישור שמאפשר רק לקרוא את הקובץ הזה, למשך 15 דקות:</p>
<pre>from datetime import datetime, timedelta, timezone
from azure.identity import DefaultAzureCredential
from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions

url = "https://stcontosoprod01.blob.core.windows.net"
svc = BlobServiceClient(url, credential=DefaultAzureCredential())
svc.get_blob_client("invoices", "2026/12/inv-1001.pdf").upload_blob(open("inv.pdf", "rb"), overwrite=True)

now = datetime.now(timezone.utc)
udk = svc.get_user_delegation_key(now, now + timedelta(hours=1))   # max 7 days
sas = generate_blob_sas("stcontosoprod01", "invoices", "2026/12/inv-1001.pdf",
                        user_delegation_key=udk, permission=BlobSasPermissions(read=True),
                        expiry=now + timedelta(minutes=15))
print(f"{url}/invoices/2026/12/inv-1001.pdf?{sas}")</pre>
<p>חפש סיסמה בתוכנית: אין שם אחת. <code>DefaultAzureCredential</code> מוצא את הזהות של המכונה שהוא רץ עליה. הקישור הוא <strong>SAS</strong> (shared access signature), כלומר URL שנושא איתו את ההרשאה, וכאן הוא נחתם במפתח ש-Entra ID הנפיק לשעה אחת, ולא במפתח של ה-account.</p>
<p>אז יש כמה דרכים להוכיח מי אתה. לאילו מהן כדאי להרשות?</p>`
      }
    },
    {
      h: { en: "Closing the doors: identity, network and undo", he: "לסגור את הדלתות: זהות, רשת ודרך חזרה" },
      body: {
        en: `<p>There are three ways to authenticate. Here they are from best to worst:</p>
<ul>
<li><strong>Entra ID + RBAC.</strong> Managed identities and users get <em>data-plane</em> roles such as <code>Storage Blob Data Reader</code>, <code>Storage Blob Data Contributor</code> or <code>Storage Queue Data Message Sender</code>. Every call is tied to an identity and shows up in the logs.</li>
<li><strong>SAS tokens.</strong> A signed URL with permissions and an expiry. A <strong>user delegation SAS</strong>, like the one in our program, is signed with a key obtained via Entra ID (valid up to 7 days, needs the <code>generateUserDelegationKey</code> action), and you cancel it by revoking the delegation keys. <em>Service</em> and <em>account</em> SAS are signed with the account key: you can't revoke one without rotating the key, which breaks every other SAS too.</li>
<li><strong>Account keys (Shared Key).</strong> Two full-power root passwords per account. This is what sits inside the connection string your colleague offered.</li>
</ul>
<p>There is a trap between the first and the last. <code>Owner</code> and <code>Contributor</code> are control-plane roles and don't let you read blobs, but they <em>do</em> let you call <code>listKeys</code>, and with a key you can read everything. The way out is <code>allowSharedKeyAccess=false</code>: neither the keys nor key-signed SAS work any more. Test before you do that on an old account, because some tools and older SDK paths still assume keys (parts of Azure Files over SMB, for example, and some third-party backup tools).</p>
<p>The second door is the network, and by default the account firewall is open to the internet. Set <code>defaultAction: Deny</code>, and then allow only what you need: VNets, IP ranges, <em>resource instance rules</em> (a specific Synapse or Data Factory instance), or the "trusted Azure services" exception.</p>
<p><strong>Private endpoints</strong> go further and give the account a private IP inside your VNet. You need <em>one per sub-resource</em>: <code>blob</code>, <code>dfs</code>, <code>file</code>, <code>queue</code>, <code>table</code>, <code>web</code>. Each also needs its private DNS zone (<code>privatelink.blob.core.windows.net</code> and so on). Without the zone, clients still resolve the public IP and get 403. When it works, set <code>publicNetworkAccess: Disabled</code>. The general pattern is in <a href="#/lesson/iso-5-private-access">private access to cloud services</a>.</p>
<p>One more switch belongs here: <code>allowBlobPublicAccess=false</code> blocks anonymous containers for the whole account, whatever someone sets on a container later.</p>
<p><strong>Encryption</strong> needs no decision from you in most cases. It's always on (AES-256), with keys that Microsoft manages. If you need customer-managed keys (CMK), point the account at a key in <a href="#/lesson/azure-key-vault">Key Vault</a> through a managed identity; the vault must have soft delete and purge protection. If compliance asks for double encryption, add <em>infrastructure encryption</em>.</p>
<p>The last risk is someone who does have permission: a wrong script, or ransomware running with a valid identity. Extra copies don't help, because <strong>redundancy copies your mistakes to every replica</strong>. These are the features that undo them:</p>
<ul>
<li><strong>Soft delete</strong> keeps deleted blobs and containers for 1-365 days.</li>
<li><strong>Versioning</strong> keeps the old version on every overwrite.</li>
<li><strong>Point-in-time restore</strong> takes block blobs back to an earlier moment.</li>
<li><strong>Immutability</strong> policies forbid changes at container or version level, by time (WORM retention) or by legal hold.</li>
<li>A <code>CanNotDelete</code> resource lock protects the account itself.</li>
</ul>
<p>The account is now safe. Will it still be fast, and cheap, when the traffic arrives?</p>`,
        he: `<p>יש שלוש דרכים להזדהות. הנה הן, מהטובה לגרועה:</p>
<ul>
<li><strong>Entra ID + RBAC.</strong> managed identities ומשתמשים מקבלים תפקידי <em>data-plane</em> כמו <code>Storage Blob Data Reader</code>, <code>Storage Blob Data Contributor</code> או <code>Storage Queue Data Message Sender</code>. כל קריאה קשורה לזהות ומופיעה בלוגים.</li>
<li><strong>SAS tokens.</strong> זה URL חתום עם הרשאות ותאריך תפוגה. <strong>User delegation SAS</strong>, כמו זה שבתוכנית שלנו, נחתם במפתח שמתקבל דרך Entra ID (תקף עד 7 ימים, דורש את הפעולה <code>generateUserDelegationKey</code>), ומבטלים אותו על ידי ביטול ה-delegation keys. SAS מסוג <em>service</em> או <em>account</em> נחתם במפתח של ה-account: אי אפשר לבטל אחד כזה בלי לסובב את המפתח, וזה שובר גם את כל שאר ה-SAS.</li>
<li><strong>מפתחות account (Shared Key).</strong> שתי סיסמאות root עם כוח מלא לכל account. זה מה שיושב בתוך ה-connection string שהקולגה הציע לך.</li>
</ul>
<p>בין הדרך הראשונה לאחרונה מסתתרת מלכודת. <code>Owner</code> ו-<code>Contributor</code> הם תפקידי control plane ולא מאפשרים לקרוא blobs, אבל הם <em>כן</em> מאפשרים לקרוא ל-<code>listKeys</code>, ועם מפתח אפשר לקרוא הכול. הפתרון הוא <code>allowSharedKeyAccess=false</code>: לא המפתחות ולא SAS שנחתם בהם עובדים יותר. ב-account ישן בדוק לפני שאתה עושה את זה, כי יש כלים ונתיבים ישנים ב-SDK שעדיין מניחים מפתחות (למשל חלקים מ-Azure Files ב-SMB, וכמה כלי גיבוי של צד שלישי).</p>
<p>הדלת השנייה היא הרשת, וכברירת מחדל ה-firewall של ה-account פתוח לאינטרנט. הגדר <code>defaultAction: Deny</code>, ואז התר רק את מה שצריך: VNets, טווחי IP, <em>resource instance rules</em> (instance מסוים של Synapse או Data Factory), או את החריגה של "שירותי Azure מהימנים".</p>
<p><strong>Private endpoints</strong> הולכים צעד נוסף ונותנים ל-account כתובת IP פרטית בתוך ה-VNet שלך. צריך <em>אחד לכל sub-resource</em>: <code>blob</code>, <code>dfs</code>, <code>file</code>, <code>queue</code>, <code>table</code>, <code>web</code>. כל אחד צריך גם private DNS zone משלו (<code>privatelink.blob.core.windows.net</code> וכן הלאה). בלי ה-zone, ה-clients עדיין מקבלים את ה-IP הציבורי ונכשלים ב-403. כשזה עובד, הגדר <code>publicNetworkAccess: Disabled</code>. התבנית הכללית מוסברת בשיעור <a href="#/lesson/iso-5-private-access">גישה פרטית לשירותי ענן</a>.</p>
<p>עוד מתג אחד שייך לכאן: <code>allowBlobPublicAccess=false</code> חוסם containers אנונימיים בכל ה-account, לא משנה מה מישהו יגדיר על container בהמשך.</p>
<p><strong>הצפנה</strong> לא דורשת ממך החלטה ברוב המקרים. היא תמיד פעילה (AES-256), עם מפתחות ש-Microsoft מנהלת. אם צריך customer-managed keys (CMK), מפנים את ה-account למפתח ב-<a href="#/lesson/azure-key-vault">Key Vault</a> דרך managed identity, וה-vault חייב soft delete ו-purge protection. אם ה-compliance דורש הצפנה כפולה, מוסיפים <em>infrastructure encryption</em>.</p>
<p>הסיכון האחרון הוא מי שדווקא יש לו הרשאה: סקריפט שגוי, או ransomware שרץ עם זהות תקפה. עוד עותקים לא עוזרים כאן, כי <strong>redundancy מעתיק את הטעויות שלך לכל העותקים</strong>. אלה היכולות שמבטלות אותן:</p>
<ul>
<li><strong>Soft delete</strong> שומר blobs ו-containers שנמחקו, למשך 1 עד 365 ימים.</li>
<li><strong>Versioning</strong> שומר את הגרסה הקודמת בכל דריסה.</li>
<li><strong>Point-in-time restore</strong> מחזיר block blobs לרגע מוקדם יותר.</li>
<li>מדיניות <strong>immutability</strong> אוסרת שינויים ברמת container או גרסה, לפי זמן (שמירה מסוג WORM) או לפי legal hold.</li>
<li>resource lock מסוג <code>CanNotDelete</code> מגן על ה-account עצמו.</li>
</ul>
<p>ה-account עכשיו בטוח. האם הוא יישאר גם מהיר וזול כשהתעבורה תגיע?</p>`
      }
    },
    {
      h: { en: "Under load, and on the bill", he: "תחת עומס, ובחשבון" },
      body: {
        en: `<p>Speed depends on something you may not expect: the names. Blobs are spread over index partitions by <em>name</em>. Names that share a prefix (<code>logs/2026-12-13T10:00...</code>) can land in the same partition, so a burst of writes under one prefix hits that prefix's limit while the account as a whole is idle. Spread hot writes across prefixes, with a short hash in front or a prefix per tenant. For high-throughput uploads use large blocks, over 256 KiB.</p>
<p>For reliability the recipe is short. Use ZRS for anything in production in a region that has zones. Use GZRS when a regional disaster must not lose the data, or RA-GZRS if you also want to read during an outage. Then run a <em>planned</em> failover as a drill: measure how long the DNS takes to move, and make sure your app retries in the meantime.</p>
<p>The bill has more lines than people expect. You pay for:</p>
<ul>
<li>capacity, per GB per month, by tier and redundancy;</li>
<li>operations, per 10,000: writes cost more than reads, and cooler tiers cost more per operation;</li>
<li>retrieval per GB from cool, cold and archive, and early-deletion charges;</li>
<li>geo-replication transfer per GB, and egress out of the region.</li>
</ul>
<p>Most surprise bills come from one of these four stories:</p>
<ul>
<li><strong>Versioning or soft delete on data that is overwritten all day.</strong> Every overwrite keeps a full copy. Add a lifecycle rule that deletes old versions after N days.</li>
<li><strong>Lifecycle to archive on billions of tiny blobs.</strong> Moving costs one write operation per blob, and archive has a minimum of 180 days. Pack small files first (tar, Parquet).</li>
<li><strong>Reading cool or cold data often.</strong> The per-GB read charge can cost more than leaving it hot.</li>
<li><strong>Diagnostic logs or backups written to hot storage forever,</strong> with no expiry rule.</li>
</ul>
<p>To see trouble before users or finance do, alert on a small set of metrics. <code>Availability</code> below target is the obvious one. Split <code>Transactions</code> by <code>ResponseType</code>: <code>ServerBusyError</code> means throttling, and <code>AuthorizationError</code> means that somebody has the wrong identity. Compare <code>SuccessE2ELatency</code> with <code>SuccessServerLatency</code>; a big gap means that the client or the network is slow, not the storage. For the money, watch the growth of <code>UsedCapacity</code> and spikes in <code>Egress</code>.</p>
<p>If you come from another cloud, much of this sounds familiar. The names are different, though, and one structural difference trips people up.</p>`,
        he: `<p>המהירות תלויה במשהו שאולי לא ציפית לו: השמות. blobs מפוזרים בין index partitions לפי <em>השם</em>. שמות עם prefix משותף (<code>logs/2026-12-13T10:00...</code>) יכולים לנחות באותו partition, ואז פרץ של כתיבות תחת prefix אחד נתקע במגבלה של ה-prefix בזמן שה-account כולו כמעט לא עובד. פזר כתיבות חמות על כמה prefixes, עם hash קצר בתחילת השם או prefix לכל tenant. כשצריך throughput גבוה, העלה בבלוקים גדולים, מעל 256 KiB.</p>
<p>לאמינות המתכון קצר. השתמש ב-ZRS לכל דבר ב-production, ב-region שיש בו zones. השתמש ב-GZRS כשאסור שאסון אזורי יאבד את הדאטה, או ב-RA-GZRS אם אתה רוצה גם לקרוא בזמן תקלה. אחר כך הרץ failover <em>מתוכנן</em> כתרגיל: מדוד כמה זמן לוקח ל-DNS לזוז, וודא שהאפליקציה עושה retry בינתיים.</p>
<p>בחשבון יש יותר שורות ממה שאנשים מצפים. משלמים על:</p>
<ul>
<li>קיבולת, לכל GB בחודש, לפי tier ו-redundancy.</li>
<li>פעולות, לכל 10,000: כתיבות יקרות מקריאות, וב-tiers קרים כל פעולה יקרה יותר.</li>
<li>שליפה לכל GB מ-cool, cold ו-archive, וגם חיובים על מחיקה מוקדמת.</li>
<li>העברה של geo-replication לכל GB, ו-egress מחוץ ל-region.</li>
</ul>
<p>רוב החשבונות המפתיעים מגיעים מאחד מארבעת הסיפורים האלה:</p>
<ul>
<li><strong>Versioning או soft delete על דאטה שנדרס כל היום.</strong> כל דריסה שומרת עותק מלא. הוסף חוק lifecycle שמוחק גרסאות ישנות אחרי N ימים.</li>
<li><strong>Lifecycle ל-archive על מיליארדי blobs קטנטנים.</strong> כל העברה עולה פעולת כתיבה אחת ל-blob, ול-archive יש מינימום של 180 ימים. קודם ארוז את הקבצים הקטנים (tar, Parquet).</li>
<li><strong>קריאה תכופה של דאטה ב-cool או ב-cold.</strong> החיוב לכל GB שנקרא יכול לעלות יותר מאשר להשאיר אותו ב-hot.</li>
<li><strong>לוגים של diagnostics או גיבויים שנכתבים ל-hot לנצח,</strong> בלי חוק תפוגה.</li>
</ul>
<p>כדי לראות צרות לפני המשתמשים ולפני מחלקת הכספים, הגדר התראות על כמה מטריקות. הברורה מאליה היא <code>Availability</code> מתחת ליעד. את <code>Transactions</code> פצל לפי <code>ResponseType</code>: הערך <code>ServerBusyError</code> אומר throttling, והערך <code>AuthorizationError</code> אומר שמישהו מגיע עם הזהות הלא נכונה. השווה בין <code>SuccessE2ELatency</code> ל-<code>SuccessServerLatency</code>. פער גדול אומר שה-client או הרשת איטיים, ולא ה-storage. בשביל הכסף, עקוב אחרי הגידול ב-<code>UsedCapacity</code> ואחרי קפיצות ב-<code>Egress</code>.</p>
<p>אם אתה מגיע מענן אחר, הרבה מזה נשמע מוכר. השמות שונים, ויש הבדל אחד במבנה שמבלבל אנשים.</p>`
      }
    },
    {
      h: { en: "If you come from AWS or GCP", he: "אם אתה מגיע מ-AWS או מ-GCP" },
      body: {
        en: `<p>The difference is in the first row. In S3 the bucket is the top level; here there is a level above it. The rest of the table is mostly a dictionary:</p>
<table><tr><th>Azure Storage Account piece</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Blob container</td><td>S3 bucket</td><td>Cloud Storage bucket</td><td>In AWS and GCP the bucket is the top-level unit with its own settings; in Azure, redundancy, network and keys live one level up, on the account.</td></tr>
<tr><td>Access tiers + lifecycle</td><td>S3 storage classes + lifecycle, Intelligent-Tiering</td><td>Storage classes + Autoclass</td><td>Same idea and similar minimum durations; Azure archive needs rehydration like Glacier Flexible.</td></tr>
<tr><td>LRS / ZRS / GZRS</td><td>S3 is multi-AZ by default; Cross-Region Replication is opt-in per bucket</td><td>Regional, dual-region, multi-region buckets</td><td>Azure makes you choose; S3 Standard is already zone-redundant.</td></tr>
<tr><td>Data Lake Gen2 (HNS)</td><td>S3 (+ S3 Express / Tables for some cases)</td><td>Cloud Storage with hierarchical namespace</td><td>Real directories and atomic rename.</td></tr>
<tr><td>Azure Files</td><td>EFS (NFS), FSx for Windows (SMB)</td><td>Filestore</td><td>Azure Files does SMB and NFS in one service.</td></tr>
<tr><td>Queues</td><td>SQS</td><td>Pub/Sub, Cloud Tasks</td><td>SQS has DLQs and FIFO; Storage Queues don't.</td></tr>
<tr><td>Tables</td><td>DynamoDB</td><td>Firestore, Bigtable</td><td>DynamoDB has secondary indexes; Tables don't.</td></tr>
<tr><td>User delegation SAS</td><td>S3 presigned URL</td><td>Signed URL</td><td>All three: short-lived, signed links; prefer identity-signed ones.</td></tr></table>
<p>So "make the bucket multi-AZ" isn't a request you can fulfil on a container in Azure. You decide it when you create the account, which is why we spent so long on that form.</p>
<p>When the data itself has to move from S3, AzCopy can copy straight from an S3 bucket URL to a container. The copy runs on the server side, with no local download. Then translate the access rules: bucket policies become RBAC role assignments plus the account firewall, and presigned URLs become user delegation SAS. The S3 side of the same concepts is in <a href="#/lesson/s3-deep">S3 in Depth</a>.</p>
<p>Back to the invoices. You can now fill in the form with reasons: <code>StorageV2</code> because it holds everything, ZRS because a zone may fail, hot with a lifecycle rule because old invoices are rarely read. And you can answer your colleague: no connection string, because the app has an identity of its own.</p>
<blockquote>💡 What to remember: the account decides the name, the copies, the network and the keys for everything inside it. Get those four right at creation, and turn the keys off.</blockquote>
<p>A good next step is <a href="#/lesson/azure-key-vault">Azure Key Vault</a>, for the secrets that an identity can't replace.</p>`,
        he: `<p>ההבדל נמצא בשורה הראשונה. ב-S3 ה-bucket הוא הרמה העליונה, וכאן יש רמה מעליו. שאר הטבלה היא בעיקר מילון:</p>
<table><tr><th>החלק ב-Azure Storage Account</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Blob container</td><td>S3 bucket</td><td>Cloud Storage bucket</td><td>ב-AWS וב-GCP ה-bucket הוא היחידה העליונה עם ההגדרות שלו. ב-Azure, ה-redundancy, הרשת והמפתחות יושבים רמה אחת למעלה, על ה-account.</td></tr>
<tr><td>Access tiers ו-lifecycle</td><td>S3 storage classes ו-lifecycle, Intelligent-Tiering</td><td>Storage classes ו-Autoclass</td><td>אותו רעיון ותקופות מינימום דומות. ה-archive של Azure דורש rehydration, כמו Glacier Flexible.</td></tr>
<tr><td>LRS, ZRS, GZRS</td><td>S3 הוא multi-AZ כברירת מחדל, ו-Cross-Region Replication מופעל לכל bucket</td><td>Buckets מסוג regional, dual-region או multi-region</td><td>ב-Azure חייבים לבחור. S3 Standard כבר zone-redundant.</td></tr>
<tr><td>Data Lake Gen2 (HNS)</td><td>S3 (ובחלק מהמקרים S3 Express או S3 Tables)</td><td>Cloud Storage עם hierarchical namespace</td><td>תיקיות אמיתיות ושינוי שם אטומי.</td></tr>
<tr><td>Azure Files</td><td>EFS (NFS), FSx for Windows (SMB)</td><td>Filestore</td><td>Azure Files נותן SMB ו-NFS בשירות אחד.</td></tr>
<tr><td>Queues</td><td>SQS</td><td>Pub/Sub, Cloud Tasks</td><td>ב-SQS יש DLQ ו-FIFO. ב-Storage Queues אין.</td></tr>
<tr><td>Tables</td><td>DynamoDB</td><td>Firestore, Bigtable</td><td>ב-DynamoDB יש secondary indexes. ב-Tables אין.</td></tr>
<tr><td>User delegation SAS</td><td>S3 presigned URL</td><td>Signed URL</td><td>בשלושתם: קישור חתום וקצר חיים. עדיף כזה שנחתם על ידי זהות.</td></tr></table>
<p>לכן "תהפוך את ה-bucket ל-multi-AZ" היא לא בקשה שאפשר למלא על container ב-Azure. מחליטים על זה כשיוצרים את ה-account, וזאת הסיבה שהתעכבנו כל כך על הטופס ההוא.</p>
<p>כשצריך להעביר את הדאטה עצמו מ-S3, הכלי AzCopy יודע להעתיק ישירות מ-URL של bucket ל-container. ההעתקה רצה בצד השרת, בלי להוריד כלום למחשב שלך. אחר כך מתרגמים את חוקי הגישה: bucket policies הופכים ל-role assignments של RBAC ול-firewall של ה-account, ו-presigned URLs הופכים ל-user delegation SAS. הצד של S3 באותם מושגים נמצא בשיעור <a href="#/lesson/s3-deep">S3 לעומק</a>.</p>
<p>נחזור לחשבוניות. עכשיו אתה יכול למלא את הטופס עם נימוקים: <code>StorageV2</code> כי הוא מחזיק הכול, ZRS כי zone יכול ליפול, ו-hot עם חוק lifecycle כי חשבוניות ישנות כמעט לא נקראות. ויש לך גם תשובה לקולגה: בלי connection string, כי לאפליקציה יש זהות משלה.</p>
<blockquote>💡 מה לזכור: ה-account קובע את השם, את העותקים, את הרשת ואת המפתחות לכל מה שבתוכו. קבע את ארבעתם נכון ביצירה, וכבה את המפתחות.</blockquote>
<p>ההמשך הטבעי הוא <a href="#/lesson/azure-key-vault">Azure Key Vault</a>, בשביל הסודות שזהות לא יכולה להחליף.</p>`
      }
    }
  ],
  diagram: `                 stcontosoprod01  (1 name, 1 redundancy, 1 firewall, 1 key pair)
                 |
   +-------------+--------------+-------------+-------------+
   Blob / ADLS   Files          Queues        Tables
   .blob / .dfs  .file          .queue        .table          <- one private endpoint EACH
   |
   hot --30d--> cool --90d--> cold --180d--> archive   (lifecycle rules; min days per tier)

   ZRS:  zone1 | zone2 | zone3   (sync)   ==async==>   paired region (GZRS)`,
  handsOn: [
    { cmd: "az storage account create -g rg-data -n stcontosoprod01 --kind StorageV2 --sku Standard_ZRS --allow-shared-key-access false --allow-blob-public-access false --min-tls-version TLS1_2", what: { en: "Create a zone-redundant GPv2 account with keys and anonymous access switched off from day one. Retrofitting this later means finding every app that still uses a connection string.", he: "יוצר account מסוג GPv2 עם ZRS, כשהמפתחות והגישה האנונימית כבויים מהיום הראשון. לעשות את זה בדיעבד אומר לחפש כל אפליקציה שעדיין משתמשת ב-connection string." } },
    { cmd: "az storage account show -g rg-data -n stcontosoprod01 --query \"{kind:kind, sku:sku.name, sharedKey:allowSharedKeyAccess, public:allowBlobPublicAccess, net:networkRuleSet.defaultAction, hns:isHnsEnabled}\"", what: { en: "A one-line security review of an existing account: kind, redundancy, whether keys and anonymous blobs are allowed, firewall default and whether it's a Data Lake.", he: "סקירת אבטחה בשורה אחת ל-account קיים: סוג, redundancy, האם מפתחות ו-blobs אנונימיים מותרים, ברירת המחדל של ה-firewall, והאם זה Data Lake." } },
    { cmd: "az storage account management-policy create -g rg-data --account-name stcontosoprod01 --policy @lifecycle.json", what: { en: "Apply a lifecycle policy (JSON rules: tierToCool after 30 days, tierToArchive after 180, delete after 2555, delete old versions after 30). Takes up to 24 hours to start acting.", he: "מחיל מדיניות lifecycle (חוקי JSON: מעבר ל-cool אחרי 30 ימים, ל-archive אחרי 180, מחיקה אחרי 2555, ומחיקת גרסאות ישנות אחרי 30). יכול לקחת עד 24 שעות עד שהיא מתחילה לפעול." } },
    { cmd: "azcopy copy 'https://contoso-bucket.s3.amazonaws.com/exports/*' 'https://stcontosoprod01.blob.core.windows.net/exports' --recursive", what: { en: "Server-side copy from S3 to Blob (set AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY for the source and azcopy login for the destination). Nothing is downloaded to your machine.", he: "העתקה בצד השרת מ-S3 ל-Blob (מגדירים AWS_ACCESS_KEY_ID ו-AWS_SECRET_ACCESS_KEY למקור, ו-azcopy login ליעד). שום דבר לא יורד למחשב שלך." } },
    { cmd: "az monitor metrics list --resource $SA_ID/blobServices/default --metric Transactions --filter \"ResponseType eq '*'\" --interval PT1H", what: { en: "Break transactions down by response type to spot ServerBusyError (throttling) or AuthorizationError (someone still using a disabled key).", he: "מפרק את הטרנזקציות לפי סוג תשובה כדי לזהות ServerBusyError (throttling) או AuthorizationError (מישהו שעדיין משתמש במפתח שכובה)." } }
  ],
  mnemonic: {
    en: "One account = one Name, one Copy plan, one Fence, one Key ring (N-C-F-K). Tiers go Hot, Cool, Cold, Archive with 0, 30, 90, 180 days: double-ish each step.",
    he: "Account אחד = שם אחד, תוכנית עותקים אחת, גדר אחת, צרור מפתחות אחד. ה-tiers הם Hot, Cool, Cold, Archive עם 0, 30, 90 ו-180 ימים: בערך כפול בכל שלב."
  },
  pitfalls: [
    { en: "Giving a pipeline Contributor on the account and thinking it has no data access: Contributor can call listKeys and get root keys. Disable shared key access, and grant data roles instead.", he: "לתת ל-pipeline הרשאת Contributor על ה-account ולחשוב שאין לו גישה לדאטה: Contributor יכול לקרוא ל-listKeys ולקבל את מפתחות ה-root. מכבים shared key access ונותנים תפקידי data במקום." },
    { en: "Creating a private endpoint for blob only, then wondering why Data Lake (dfs) or Azure Files calls fail or go public. Each sub-resource needs its own endpoint and private DNS zone.", he: "ליצור private endpoint רק ל-blob ואז לתהות למה קריאות של Data Lake (dfs) או Azure Files נכשלות או יוצאות לאינטרנט. כל sub-resource צריך endpoint ו-private DNS zone משלו." },
    { en: "Choosing ZRS or GZRS and then planning to archive: the archive tier works only on LRS, GRS and RA-GRS accounts. Put archive data in a separate GRS account.", he: "לבחור ZRS או GZRS ואז לתכנן archive: ה-archive tier עובד רק ב-accounts של LRS, GRS ו-RA-GRS. שמים דאטה לארכיון ב-account נפרד עם GRS." },
    { en: "Treating GRS as a backup. Redundancy replicates deletes and ransomware encryption too. Only soft delete, versioning, immutability and locks protect you from your own mistakes.", he: "להתייחס ל-GRS כגיבוי. Redundancy משכפל גם מחיקות וגם הצפנה של ransomware. רק soft delete, versioning, immutability ו-locks מגנים עליך מהטעויות של עצמך." }
  ],
  interview: [
    {
      q: { en: "An app writes 20,000 small log blobs per second named logs/<timestamp>/<id>.json and gets 503 Server Busy, though the account looks almost idle. What's happening and how do you fix it?", he: "אפליקציה כותבת 20,000 blobs קטנים של לוגים בשנייה עם שמות בפורמט logs/<timestamp>/<id>.json ומקבלת 503 Server Busy, למרות שה-account נראה כמעט בלי עומס. מה קורה ואיך מתקנים?" },
      a: { en: "Blob storage partitions by name, and a timestamp prefix sends every current write to the same partition range, which tops out around 3,500 writes/s per partitioned prefix (as of 2026). Fix the key: put a short hash or a shard number before the timestamp, or batch logs into bigger blobs (append blobs or one file per minute per writer). Add exponential backoff for the remaining 503s, and consider Event Hubs with Capture if this is really a telemetry stream.", he: "Blob storage מחולק לפי שם, ו-prefix של timestamp שולח את כל הכתיבות הנוכחיות לאותו טווח partition, שהתקרה שלו היא בערך 3,500 כתיבות בשנייה לכל prefix (נכון ל-2026). מתקנים את המפתח: hash קצר או מספר shard לפני ה-timestamp, או אוספים לוגים ל-blobs גדולים יותר (append blobs, או קובץ אחד לדקה לכל כותב). מוסיפים backoff אקספוננציאלי ל-503 שנשארים, ושוקלים Event Hubs עם Capture אם זה בעצם זרם טלמטריה." }
    },
    {
      q: { en: "Security asks you to remove all storage account keys from your apps. What's your plan?", he: "צוות האבטחה מבקש להוציא את כל מפתחות ה-storage account מהאפליקציות. מה התוכנית?" },
      a: { en: "1) Give each app a managed identity and the narrowest data role (Storage Blob Data Reader/Contributor, Queue Data Message Sender...) at container or account scope. 2) Switch SDK clients to DefaultAzureCredential. 3) Replace key-signed SAS with user delegation SAS. 4) Watch the metrics and logs for requests that still use Shared Key (filter by authentication type), fix stragglers. 5) Set allowSharedKeyAccess=false, enforce it with Azure Policy, and rotate both keys so any leaked copy is dead.", he: "1) לכל אפליקציה managed identity והתפקיד הצר ביותר ברמת ה-data (Storage Blob Data Reader או Contributor, Queue Data Message Sender וכו') ברמת container או account. 2) מעבירים את ה-clients ב-SDK ל-DefaultAzureCredential. 3) מחליפים SAS שנחתם במפתח ב-user delegation SAS. 4) עוקבים במטריקות ובלוגים אחרי בקשות שעדיין משתמשות ב-Shared Key (סינון לפי סוג ההזדהות) ומתקנים את מי שנשאר. 5) מגדירים allowSharedKeyAccess=false, אוכפים עם Azure Policy, ומסובבים את שני המפתחות כדי שכל עותק שדלף ימות." }
    }
  ],
  quiz: [
    {
      q: { en: "Which redundancy option keeps both reads and writes working through the loss of one availability zone, with no failover, at the lowest cost?", he: "איזו אפשרות redundancy שומרת על קריאה וכתיבה בזמן אובדן של availability zone אחד, בלי failover, ובעלות הנמוכה ביותר?" },
      options: [
        { en: "LRS", he: "LRS" },
        { en: "GRS", he: "GRS" },
        { en: "ZRS", he: "ZRS" },
        { en: "RA-GRS", he: "RA-GRS" }
      ],
      answer: 2,
      explain: { en: "ZRS writes synchronously across 3+ zones, so a zone outage needs no action. GRS keeps LRS (one datacenter) in the primary and needs a regional failover; GZRS also survives a zone but costs more.", he: "ZRS כותב באופן סינכרוני ל-3 zones או יותר, ולכן נפילה של zone לא דורשת שום פעולה. GRS שומר LRS (datacenter אחד) ב-primary וצריך failover אזורי. גם GZRS שורד zone, אבל עולה יותר." }
    },
    {
      q: { en: "You move a blob to archive and delete it after 45 days. What do you pay?", he: "העברת blob ל-archive ומחקת אותו אחרי 45 ימים. על מה תשלם?" },
      options: [
        { en: "Archive storage for 45 days plus an early-deletion charge for the remaining 135 days", he: "אחסון ב-archive ל-45 ימים, ועוד חיוב מחיקה מוקדמת על 135 הימים שנותרו" },
        { en: "Only 45 days of archive storage", he: "רק 45 ימים של אחסון ב-archive" },
        { en: "Nothing extra, if soft delete is off", he: "שום דבר נוסף, אם soft delete כבוי" },
        { en: "A rehydration fee for the whole blob", he: "דמי rehydration על כל ה-blob" }
      ],
      answer: 0,
      explain: { en: "Archive has a 180-day minimum. Deleting earlier is billed as if it stayed 180 days, prorated: 180 - 45 = 135 extra days.", he: "ל-archive יש מינימום של 180 ימים. מחיקה מוקדמת מחויבת כאילו ה-blob נשאר 180 ימים, באופן יחסי: 180 פחות 45 שווה 135 ימים נוספים." }
    },
    {
      q: { en: "Which SAS type can you revoke without rotating the account key?", he: "איזה סוג SAS אפשר לבטל בלי לסובב את המפתח של ה-account?" },
      options: [
        { en: "Account SAS", he: "Account SAS" },
        { en: "Service SAS without a stored access policy", he: "Service SAS בלי stored access policy" },
        { en: "Any SAS, by deleting the container", he: "כל SAS, על ידי מחיקת ה-container" },
        { en: "User delegation SAS", he: "User delegation SAS" }
      ],
      answer: 3,
      explain: { en: "A user delegation SAS is signed with a key obtained through Entra ID; revoking the user delegation keys (or the identity's role) kills it. Key-signed SAS stay valid until expiry unless you rotate the key.", he: "User delegation SAS נחתם במפתח שהתקבל דרך Entra ID. ביטול ה-user delegation keys (או התפקיד של הזהות) הורג אותו. SAS שנחתם במפתח נשאר תקף עד התפוגה, אלא אם מסובבים את המפתח." }
    },
    {
      q: { en: "An analytics team needs atomic directory renames and POSIX ACLs on a data lake. What do you enable?", he: "צוות אנליטיקה צריך שינוי שם אטומי של תיקיות ו-ACLs בסגנון POSIX ב-data lake. מה מפעילים?" },
      options: [
        { en: "Premium block blob account", he: "Account מסוג Premium block blob" },
        { en: "Hierarchical namespace (Data Lake Storage Gen2)", he: "Hierarchical namespace (Data Lake Storage Gen2)" },
        { en: "Azure Files with NFS", he: "Azure Files עם NFS" },
        { en: "Blob versioning", he: "Blob versioning" }
      ],
      answer: 1,
      explain: { en: "HNS turns directories into real objects, so rename is one metadata operation, and adds POSIX-style ACLs. It's what Spark, Databricks and Fabric expect via the dfs endpoint.", he: "HNS הופך תיקיות לאובייקטים אמיתיים, כך ששינוי שם הוא פעולת metadata אחת, ומוסיף ACLs בסגנון POSIX. זה מה ש-Spark, Databricks ו-Fabric מצפים לו דרך ה-endpoint של dfs." }
    }
  ],
  related: ["cloud-storage", "cloud-storage-lifecycle", "s3-deep", "storage-kinds-map", "azure-key-vault", "iso-5-private-access", "cloud-iam-security", "azure-iot-hub-vs-event-hubs-vs-event-grid"]
});

// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "azure-key-vault",
  track: "azure",
  order: 2,
  icon: "🔐",
  level: 2,
  minutes: 15,
  title: {
    en: "Azure Key Vault in Depth: Secrets, Keys, Certificates, RBAC, Soft Delete and Rotation",
    he: "Azure Key Vault לעומק: secrets, keys, certificates, RBAC, soft delete ו-rotation"
  },
  tldr: {
    en: "Key Vault stores three things: secrets you read, keys you use but never see, and certificates it renews for you. Use the RBAC permission model, one vault per app per environment, turn on purge protection, reach it over a private endpoint, cache what you read, and let Event Grid near-expiry events drive rotation.",
    he: "Key Vault שומר שלושה דברים: secrets שקוראים, keys שמשתמשים בהם אבל אף פעם לא רואים, ו-certificates שהוא מחדש בשבילך. עובדים עם מודל ההרשאות של RBAC, vault אחד לכל אפליקציה בכל סביבה, מפעילים purge protection, ניגשים דרך private endpoint, שומרים ב-cache את מה שקוראים, ונותנים לאירועי near-expiry של Event Grid להניע את ה-rotation."
  },
  intro: {
    en: `<p>A scan of your repository finds the password of the orders database in an old config file. "Just change it", someone says. So you start looking for who uses it: an App Service, two Functions, a Pod in AKS, maybe a script on somebody's laptop. Every one of them holds its own copy, and nobody dares to touch it before the weekend.</p>
<p>The problem isn't the password but the copies. In this lesson we'll move it to one place, Azure Key Vault, let each app read it with its own identity, and then replace it without downtime. By the end you'll know how to set up a vault that is hard to misuse, and which of its settings you can never change back.</p>`,
    he: `<p>סריקה של ה-repository שלך מוצאת את הסיסמה של בסיס הנתונים של ההזמנות בקובץ קונפיגורציה ישן. "פשוט תחליף אותה", מישהו אומר. אז אתה מתחיל לחפש מי משתמש בה: App Service אחד, שתי Functions, Pod ב-AKS, ואולי סקריפט על הלפטופ של מישהו. כל אחד מהם מחזיק עותק משלו, ואף אחד לא מעז לגעת בזה לפני סוף השבוע.</p>
<p>הבעיה היא לא הסיסמה אלא העותקים. בשיעור הזה נעביר אותה למקום אחד, Azure Key Vault, ניתן לכל אפליקציה לקרוא אותה עם הזהות שלה, ואז נחליף אותה בלי downtime. בסוף תדע להקים vault שקשה להשתמש בו לא נכון, ואילו מההגדרות שלו אי אפשר להחזיר לאחור.</p>`
  },
  analogy: {
    en: "Key Vault is a bank. Secrets are items in a safe-deposit box: you show ID, take the item out and walk away with it. Keys are the bank's signing stamp: you hand over a document, the clerk stamps it behind the counter and hands it back, but the stamp never leaves the vault. Certificates are a passport service: the bank tracks the expiry date and orders the renewal for you. Soft delete is the bank refusing to shred an emptied box for 90 days, and purge protection means not even the bank manager can override that.",
    he: "Key Vault הוא בנק. Secrets הם חפצים בכספת אישית: אתה מזדהה, מוציא את החפץ ויוצא איתו. Keys הם חותמת החתימה של הבנק: אתה מוסר מסמך, הפקיד מטביע עליו חותמת מאחורי הדלפק ומחזיר לך אותו, אבל החותמת אף פעם לא יוצאת מהכספת. Certificates הם שירות דרכונים: הבנק עוקב אחרי תאריך התפוגה ומזמין בשבילך חידוש. Soft delete הוא הבנק שמסרב לגרוס כספת שהתרוקנה במשך 90 ימים, ו-purge protection אומר שאפילו מנהל הסניף לא יכול לעקוף את זה."
  },
  sections: [
    {
      h: { en: "Three things a vault can hold", he: "שלושה דברים ש-vault יודע להחזיק" },
      body: {
        en: `<p>Key Vault is Azure's managed store for sensitive objects. It holds three kinds, and the difference between them is what your app gets back when it asks:</p>
<ul>
<li><strong>Secrets</strong>: any string up to 25 KB, such as connection strings, API tokens and passwords. Your app <em>reads the value</em>, and Key Vault doesn't know or care what it is. Our database password is one of these.</li>
<li><strong>Keys</strong>: RSA, EC or (on HSM) AES keys. Your app <em>never sees the private key</em>. It sends data and asks Key Vault to <code>sign</code>, <code>verify</code>, <code>wrapKey</code>, <code>unwrapKey</code>, <code>encrypt</code> or <code>decrypt</code>.</li>
<li><strong>Certificates</strong>: X.509 certificates with their whole lifecycle. Behind each one Key Vault creates a key and a secret (the PFX/PEM with the private key). It can renew automatically, self-signed or with integrated CAs (DigiCert, GlobalSign), and App Service, Application Gateway and Front Door can pull the current version.</li>
</ul>
<p>Every object has versions, an enable/disable flag, activation and expiry dates, and tags. The versions and the expiry date will matter a lot when we get to replacing the password.</p>
<p>Keys are also what other Azure services use when you bring your own encryption key (a customer-managed key, CMK). They do it with <strong>envelope encryption</strong>: the service encrypts the data with a data key, and Key Vault only wraps that data key. The data itself never travels to the vault.</p>
<p>How many vaults do you need? The rule is <strong>one per application, per environment, per region</strong>. Vaults are cheap, and the vault is the boundary for both access and throttling. In a shared "company vault" everyone can read everything, and everyone shares one rate limit.</p>
<p>Not everything belongs here. Plain configuration and feature flags fit Azure App Configuration, which can reference Key Vault for the secret parts. Dynamic database credentials need a full secrets engine such as HashiCorp Vault (see <a href="#/lesson/cloud-secrets-management">Secrets Management</a>). Tens of thousands of crypto operations per second call for Managed HSM, dedicated hardware, or for encrypting locally with a data key that Key Vault wraps.</p>
<p>Before you create the vault you have a few choices to make, and some of them are permanent.</p>`,
        he: `<p>Key Vault הוא המאגר המנוהל של Azure לאובייקטים רגישים. הוא מחזיק שלושה סוגים, וההבדל ביניהם הוא מה האפליקציה מקבלת בחזרה כשהיא מבקשת:</p>
<ul>
<li><strong>Secrets</strong>: כל מחרוזת עד 25 KB, למשל connection strings, טוקנים של API וסיסמאות. האפליקציה <em>קוראת את הערך</em>, ול-Key Vault לא משנה מה זה. הסיסמה של בסיס הנתונים שלנו שייכת לכאן.</li>
<li><strong>Keys</strong>: מפתחות RSA, EC או (ב-HSM) AES. האפליקציה <em>אף פעם לא רואה את המפתח הפרטי</em>. היא שולחת דאטה ומבקשת מ-Key Vault לבצע <code>sign</code>, <code>verify</code>, <code>wrapKey</code>, <code>unwrapKey</code>, <code>encrypt</code> או <code>decrypt</code>.</li>
<li><strong>Certificates</strong>: תעודות X.509 עם כל מחזור החיים שלהן. מאחורי כל תעודה ה-Key Vault יוצר key ו-secret (קובץ PFX או PEM עם המפתח הפרטי). הוא יודע לחדש אוטומטית, כ-self-signed או מול CAs משולבים (DigiCert, GlobalSign), ו-App Service, Application Gateway ו-Front Door יודעים למשוך את הגרסה הנוכחית.</li>
</ul>
<p>לכל אובייקט יש גרסאות, דגל enable או disable, תאריכי הפעלה ותפוגה, ו-tags. הגרסאות ותאריך התפוגה יהיו חשובים מאוד כשנגיע להחלפת הסיסמה.</p>
<p>ב-keys משתמשים גם שירותי Azure אחרים, כשאתה מביא מפתח הצפנה משלך (customer-managed key, ובקיצור CMK). הם עושים את זה עם <strong>envelope encryption</strong>: השירות מצפין את הדאטה עם מפתח דאטה, וה-Key Vault רק עוטף את מפתח הדאטה הזה. הדאטה עצמו אף פעם לא נוסע ל-vault.</p>
<p>כמה vaults צריך? החוק הוא <strong>vault אחד לכל אפליקציה, בכל סביבה, בכל region</strong>. Vaults זולים, וה-vault הוא גם גבול ההרשאות וגם גבול ה-throttling. ב-"vault של כל החברה" כולם יכולים לקרוא הכול, וכולם חולקים את אותה מגבלת קצב.</p>
<p>לא הכול שייך לכאן. קונפיגורציה רגילה ו-feature flags מתאימים ל-Azure App Configuration, שיודע להפנות ל-Key Vault בשביל החלקים הסודיים. credentials דינמיים לבסיסי נתונים דורשים מנוע secrets מלא כמו HashiCorp Vault (ראה <a href="#/lesson/cloud-secrets-management">ניהול Secrets</a>). ועשרות אלפי פעולות קריפטו בשנייה מצריכות Managed HSM, שהוא חומרה ייעודית, או הצפנה מקומית עם מפתח דאטה שה-Key Vault עוטף.</p>
<p>לפני שמקימים את ה-vault יש כמה החלטות, וחלקן לתמיד.</p>`
      }
    },
    {
      h: { en: "The choices you make once: tier, permissions and deletion", he: "ההחלטות שעושים פעם אחת: tier, הרשאות ומחיקה" },
      body: {
        en: `<p>The first choice is how the keys are protected. If you only store secrets, as in our case, the first row is enough:</p>
<table><tr><th>Offering</th><th>Key protection</th><th>Tenancy</th><th>Use it for</th></tr>
<tr><td><strong>Standard</strong> vault</td><td>Software-protected keys</td><td>Multi-tenant</td><td>Secrets and certificates; keys where FIPS hardware isn't required</td></tr>
<tr><td><strong>Premium</strong> vault</td><td>Software or HSM-protected keys (<code>-HSM</code> key types)</td><td>Multi-tenant HSMs</td><td>CMK for regulated workloads; same API, HSM keys billed per key per month</td></tr>
<tr><td><strong>Managed HSM</strong></td><td>HSM only, FIPS 140 Level 3 validated</td><td>Single-tenant pool, your own security domain</td><td>Full key custody, high crypto throughput; keys only (no secrets or certificates)</td></tr></table>
<p>The second choice is who decides on access. A vault works with either <strong>Azure RBAC</strong> or the legacy <strong>access policies</strong>, and this one matters for security.</p>
<p>With <strong>RBAC</strong>, access is a role assignment like anywhere else in Azure. There are roles such as <code>Key Vault Secrets User</code> (read secret values), <code>Key Vault Secrets Officer</code>, <code>Key Vault Crypto User</code> and <code>Key Vault Certificates Officer</code>. You assign them on the vault or even on a single secret, and they work with PIM and deny assignments. Only <code>Owner</code> or <code>User Access Administrator</code> can grant access. It's the recommended model, and the default for new vaults starting with API version 2026-02-01.</p>
<p><strong>Access policies</strong> are a list of get/list/set permissions stored on the vault itself, and that is the hole. Anyone who may edit the vault (any role with <code>vaults/write</code>, including <code>Contributor</code> and <code>Key Vault Contributor</code>) can add a policy for themselves and read every secret. If you have such vaults, migrate them.</p>
<p>The third choice is about deletion. <strong>Soft delete</strong> is on for every vault and can't be turned off. A deleted vault, secret, key or certificate stays recoverable for the retention period: <strong>7-90 days, 90 by default, set at creation and never changeable</strong>.</p>
<p>During that window the name is taken. You can't create a vault with the name of a deleted one, or a secret with the name of a deleted secret in the same vault. That's why an IaC stack that "deletes and recreates" the vault fails with a conflict.</p>
<p><strong>Purge protection</strong> closes the last gap: with it nobody, not even an Owner, can purge an object before the retention ends. It's off by default, and once on it can't be turned off. Services that use your key for CMK require it, because a purged key means data that nobody can read again.</p>
<p>One more table before we type anything, because it explains most Key Vault outages. These are the throttling limits per vault per region, <em>per 10 seconds</em>, as of 2026:</p>
<table><tr><th>Operation</th><th>Limit</th></tr>
<tr><td>Secret GET and other secret/vault transactions</td><td>4,000</td></tr>
<tr><td>Create secret + import certificate + import key (combined)</td><td>300</td></tr>
<tr><td>RSA 2048 key operations: software / HSM</td><td>4,000 / 2,000</td></tr>
<tr><td>RSA 4096 key operations: software / HSM</td><td>500 / 250</td></tr>
<tr><td>Create key: software / HSM</td><td>20 / 10</td></tr>
<tr><td>Whole subscription, all types</td><td>5x the per-vault limit</td></tr></table>
<p>Over the limit you get HTTP <code>429</code> with a <code>Retry-After</code> header. The weights add up: one HSM RSA-4096 operation costs as much as eight RSA-2048 ones, which you can see by comparing 250 with 2,000.</p>
<p>So our choices are a standard vault, RBAC, 90 days and purge protection. Now let's create it and get the password to the apps.</p>`,
        he: `<p>ההחלטה הראשונה היא איך המפתחות מוגנים. אם אתה שומר רק secrets, כמו במקרה שלנו, השורה הראשונה מספיקה:</p>
<table><tr><th>הצעה</th><th>הגנה על מפתחות</th><th>Tenancy</th><th>למה משתמשים</th></tr>
<tr><td>Vault מסוג <strong>Standard</strong></td><td>מפתחות שמוגנים בתוכנה</td><td>Multi-tenant</td><td>Secrets ו-certificates, ומפתחות כשלא נדרשת חומרת FIPS</td></tr>
<tr><td>Vault מסוג <strong>Premium</strong></td><td>מפתחות בתוכנה או ב-HSM (סוגי מפתח עם <code>-HSM</code>)</td><td>HSMs משותפים</td><td>CMK לעומסים רגולטוריים. אותו API, ומפתחות HSM מחויבים לכל מפתח בחודש</td></tr>
<tr><td><strong>Managed HSM</strong></td><td>רק HSM, עם אישור FIPS 140 Level 3</td><td>Pool ייעודי עם security domain משלך</td><td>שליטה מלאה במפתחות ו-throughput קריפטוגרפי גבוה. רק keys (בלי secrets ובלי certificates)</td></tr></table>
<p>ההחלטה השנייה היא מי קובע את הגישה. Vault עובד או עם <strong>Azure RBAC</strong> או עם <strong>access policies</strong> הישנים, וההחלטה הזאת חשובה לאבטחה.</p>
<p>עם <strong>RBAC</strong>, גישה היא role assignment כמו בכל מקום אחר ב-Azure. יש תפקידים כמו <code>Key Vault Secrets User</code> (קריאת ערכי secrets), <code>Key Vault Secrets Officer</code>, <code>Key Vault Crypto User</code> ו-<code>Key Vault Certificates Officer</code>. מקצים אותם על ה-vault או אפילו על secret בודד, והם עובדים עם PIM ועם deny assignments. רק <code>Owner</code> או <code>User Access Administrator</code> יכולים לתת גישה. זה המודל המומלץ, וברירת המחדל ל-vaults חדשים החל מגרסת ה-API שמספרה 2026-02-01.</p>
<p><strong>Access policies</strong> הם רשימה של הרשאות get, list ו-set ששמורה על ה-vault עצמו, וזה בדיוק החור. כל מי שמותר לו לערוך את ה-vault (כל תפקיד עם <code>vaults/write</code>, כולל <code>Contributor</code> ו-<code>Key Vault Contributor</code>) יכול להוסיף policy לעצמו ולקרוא כל secret. אם יש לך vaults כאלה, העבר אותם ל-RBAC.</p>
<p>ההחלטה השלישית נוגעת למחיקה. <strong>Soft delete</strong> פעיל בכל vault, ואי אפשר לכבות אותו. Vault, secret, key או certificate שנמחקו נשארים ניתנים לשחזור לאורך תקופת ה-retention: <strong>7 עד 90 ימים, 90 כברירת מחדל, נקבע ביצירה ולא ניתן לשינוי</strong>.</p>
<p>בזמן הזה השם תפוס. אי אפשר ליצור vault בשם של vault שנמחק, או secret בשם של secret שנמחק באותו vault. בגלל זה stack ב-IaC ש"מוחק ויוצר מחדש" את ה-vault נכשל עם conflict.</p>
<p><strong>Purge protection</strong> סוגר את הפרצה האחרונה: כשהוא פעיל, אף אחד, אפילו לא Owner, לא יכול לעשות purge לאובייקט לפני שה-retention נגמר. הוא כבוי כברירת מחדל, ואחרי שהופעל אי אפשר לכבות אותו. שירותים שמשתמשים במפתח שלך ל-CMK דורשים אותו, כי מפתח שנמחק לגמרי אומר דאטה שאף אחד לא יקרא שוב.</p>
<p>עוד טבלה אחת לפני שמקלידים משהו, כי היא מסבירה את רוב התקלות עם Key Vault. אלה מגבלות ה-throttling לכל vault בכל region, <em>לכל 10 שניות</em>, נכון ל-2026:</p>
<table><tr><th>פעולה</th><th>מגבלה</th></tr>
<tr><td>GET של secret ושאר הטרנזקציות של secrets ו-vault</td><td>4,000</td></tr>
<tr><td>יצירת secret, ייבוא certificate וייבוא key (ביחד)</td><td>300</td></tr>
<tr><td>פעולות על מפתח RSA 2048: תוכנה או HSM</td><td>4,000 או 2,000</td></tr>
<tr><td>פעולות על מפתח RSA 4096: תוכנה או HSM</td><td>500 או 250</td></tr>
<tr><td>יצירת key: תוכנה או HSM</td><td>20 או 10</td></tr>
<tr><td>כל ה-subscription, כל הסוגים</td><td>פי 5 מהמגבלה של vault</td></tr></table>
<p>מעל המגבלה מקבלים HTTP <code>429</code> עם header של <code>Retry-After</code>. המשקלים מצטברים: פעולה אחת של RSA 4096 על HSM עולה כמו שמונה פעולות של RSA 2048, וזה היחס בין 250 ל-2,000 שבטבלה.</p>
<p>אז הבחירות שלנו הן vault מסוג standard, עם RBAC, עם 90 ימים ועם purge protection. עכשיו נקים אותו ונביא את הסיסמה לאפליקציות.</p>`
      }
    },
    {
      h: { en: "Moving the password in, and getting it to the apps", he: "מכניסים את הסיסמה, ומביאים אותה לאפליקציות" },
      body: {
        en: `<p>Three commands: create the vault with the choices we made, let the app's identity read secrets, and store the password. Notice the expiry date in the last one, because we'll need it later:</p>
<pre>az keyvault create -g rg-app -n kv-orders-prod-weu -l westeurope \\
  --enable-rbac-authorization true --enable-purge-protection true \\
  --retention-days 90 --public-network-access Disabled

az role assignment create --assignee $APP_MI_PRINCIPAL_ID \\
  --role "Key Vault Secrets User" --scope $KV_ID

az keyvault secret set --vault-name kv-orders-prod-weu -n sql-password \\
  --value "$(openssl rand -base64 32)" --expires 2027-03-31T00:00:00Z</pre>
<p>The app got <code>Key Vault Secrets User</code>, which only reads. To run the last command <em>you</em> need a role that writes, <code>Key Vault Secrets Officer</code>. And since public access is disabled, it works only from inside the network, over a private endpoint.</p>
<p>The same vault in <strong>Bicep</strong>, for the version that goes into Git. All the permanent choices are visible here:</p>
<pre>resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-orders-prod-weu'
  location: resourceGroup().location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}</pre>
<p>Now the apps. If you control the code, read the secret with the SDK. In <strong>Python</strong>, with a managed identity, it's one call:</p>
<pre>from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

client = SecretClient("https://kv-orders-prod-weu.vault.azure.net", DefaultAzureCredential())
password = client.get_secret("sql-password").value   # read once at startup, cache it</pre>
<p>There is no credential in the program, and the comment on the last line is as important as the code. We'll see why in the section on scale.</p>
<p>In <strong>App Service and Functions</strong> you don't have to change the code at all. Put a <strong>Key Vault reference</strong> in the app setting instead of the value. The platform resolves it with the app's managed identity, and the code just reads an environment variable:</p>
<pre>SqlPassword = @Microsoft.KeyVault(SecretUri=https://kv-orders-prod-weu.vault.azure.net/secrets/sql-password/)
# or: @Microsoft.KeyVault(VaultName=kv-orders-prod-weu;SecretName=sql-password)</pre>
<p>There is no version in the first URI, and that's deliberate: without one the app picks up new versions automatically, within about 24 hours or on restart. If the reference can't be resolved, the portal shows the setting with a red status and the app sees the literal string. Then check the identity's role and the network path.</p>
<p><strong>AKS</strong> has its own way, the Secrets Store CSI driver. Enable the <code>azure-keyvault-secrets-provider</code> add-on, give the workload a <strong>workload identity</strong>, and describe what to mount in a <code>SecretProviderClass</code>. The secrets appear as files in the Pod. If the app insists on environment variables, <code>secretObjects</code> also syncs them into a Kubernetes Secret.</p>
<p>The two behave differently when the password changes. With <code>enableSecretRotation</code> the driver polls (every 2 minutes by default) and updates the files, but env vars change only when the Pod restarts. The basics of Kubernetes Secrets are in <a href="#/lesson/k8s-config">ConfigMaps &amp; Secrets</a>, and identity-based access at scale is in <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity &amp; Secrets</a>.</p>
<p>The copies are gone and there is one source. That also makes the vault the most interesting target you own, so let's look at who can reach it.</p>`,
        he: `<p>שלוש פקודות: להקים את ה-vault עם הבחירות שעשינו, לתת לזהות של האפליקציה לקרוא secrets, ולשמור את הסיסמה. שים לב לתאריך התפוגה בפקודה האחרונה, כי נצטרך אותו בהמשך:</p>
<pre>az keyvault create -g rg-app -n kv-orders-prod-weu -l westeurope \\
  --enable-rbac-authorization true --enable-purge-protection true \\
  --retention-days 90 --public-network-access Disabled

az role assignment create --assignee $APP_MI_PRINCIPAL_ID \\
  --role "Key Vault Secrets User" --scope $KV_ID

az keyvault secret set --vault-name kv-orders-prod-weu -n sql-password \\
  --value "$(openssl rand -base64 32)" --expires 2027-03-31T00:00:00Z</pre>
<p>האפליקציה קיבלה את <code>Key Vault Secrets User</code>, שרק קורא. כדי להריץ את הפקודה האחרונה <em>אתה</em> צריך תפקיד שכותב, <code>Key Vault Secrets Officer</code>. ומכיוון שהגישה הציבורית כבויה, הפקודה עובדת רק מתוך הרשת, דרך private endpoint.</p>
<p>אותו vault ב-<strong>Bicep</strong>, לגרסה שנכנסת ל-Git. כל הבחירות שאי אפשר לשנות גלויות כאן:</p>
<pre>resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-orders-prod-weu'
  location: resourceGroup().location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}</pre>
<p>עכשיו האפליקציות. אם הקוד בידיים שלך, קרא את ה-secret עם ה-SDK. ב-<strong>Python</strong>, עם managed identity, זו קריאה אחת:</p>
<pre>from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

client = SecretClient("https://kv-orders-prod-weu.vault.azure.net", DefaultAzureCredential())
password = client.get_secret("sql-password").value   # read once at startup, cache it</pre>
<p>אין שום credential בתוכנית, וההערה בשורה האחרונה חשובה לא פחות מהקוד. נראה למה כשנגיע ל-scale.</p>
<p>ב-<strong>App Service וב-Functions</strong> לא צריך לשנות את הקוד בכלל. ב-app setting שמים <strong>Key Vault reference</strong> במקום הערך. הפלטפורמה פותרת את ההפניה עם ה-managed identity של האפליקציה, והקוד פשוט קורא משתנה סביבה:</p>
<pre>SqlPassword = @Microsoft.KeyVault(SecretUri=https://kv-orders-prod-weu.vault.azure.net/secrets/sql-password/)
# or: @Microsoft.KeyVault(VaultName=kv-orders-prod-weu;SecretName=sql-password)</pre>
<p>ב-URI הראשון אין גרסה, וזה בכוונה: בלי גרסה האפליקציה קולטת גרסאות חדשות אוטומטית, בתוך כ-24 שעות או ב-restart. אם ההפניה לא נפתרת, הפורטל מציג את ההגדרה בסטטוס אדום והאפליקציה מקבלת את המחרוזת עצמה. במקרה כזה בדוק את התפקיד של הזהות ואת נתיב הרשת.</p>
<p>ל-<strong>AKS</strong> יש דרך משלו, ה-CSI driver של Secrets Store. מפעילים את ה-add-on בשם <code>azure-keyvault-secrets-provider</code>, נותנים ל-workload זהות מסוג <strong>workload identity</strong>, ומתארים ב-<code>SecretProviderClass</code> למה לעשות mount. ה-secrets מופיעים כקבצים בתוך ה-Pod. אם האפליקציה מתעקשת על משתני סביבה, <code>secretObjects</code> מסנכרן אותם גם ל-Secret של Kubernetes.</p>
<p>שתי הדרכים מתנהגות אחרת כשהסיסמה מתחלפת. עם <code>enableSecretRotation</code> ה-driver בודק כל כמה זמן (ברירת המחדל היא כל 2 דקות) ומעדכן את הקבצים, אבל משתני סביבה משתנים רק ב-restart של ה-Pod. הבסיס של Secrets ב-Kubernetes נמצא בשיעור <a href="#/lesson/k8s-config">ConfigMaps ו-Secrets</a>, וגישה מבוססת זהות בקנה מידה גדול בשיעור <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity ו-Secrets</a>.</p>
<p>העותקים נעלמו ויש מקור אחד. זה גם הופך את ה-vault ליעד הכי מעניין שיש לך, אז נבדוק מי יכול להגיע אליו.</p>`
      }
    },
    {
      h: { en: "Who can reach the vault, and who will notice", he: "מי יכול להגיע ל-vault, ומי ישים לב" },
      body: {
        en: `<p>Start with <strong>identity</strong>. Workloads in Azure use managed identities, system- or user-assigned. AKS, GitHub Actions and other clouds use workload identity federation. The idea is the same in both: no client secret is needed to reach the place that stores client secrets.</p>
<p>Then give each identity <strong>as little as it needs</strong>. Apps get <code>Key Vault Secrets User</code> or <code>Key Vault Crypto User</code>. People get <code>Secrets Officer</code> through PIM, just in time. Nobody needs <code>Key Vault Administrator</code> day to day. When a shared vault can't be avoided, scope the role to one secret.</p>
<p>On the <strong>network</strong> side, create a <strong>private endpoint</strong> with the private DNS zone <code>privatelink.vaultcore.azure.net</code>, and then set <code>publicNetworkAccess: Disabled</code>. If you must keep the public endpoint, set the firewall to <code>Deny</code> and allow only specific VNets and IPs. The "trusted Microsoft services" bypass lets services such as Storage, SQL and App Service reach the vault for CMK and references.</p>
<p><strong>Logging</strong> is what tells you that all this works. Send the <code>AuditEvent</code> diagnostic category to Log Analytics. Every <code>SecretGet</code> shows the caller's identity, IP and result, so you can alert on reads by an unexpected identity and on bursts of <code>403</code>. It also finally answers the question from the opening: who uses this password?</p>
<p>The vault may also hold a key that other services depend on. Storage, SQL/Managed Instance (TDE), Cosmos DB, managed disks (via a Disk Encryption Set), Service Bus, Event Hubs and AKS (KMS etcd encryption) can all encrypt with your <strong>CMK</strong>, and the pattern is always the same:</p>
<ul>
<li>The managed identity of the service gets <code>Key Vault Crypto Service Encryption User</code>.</li>
<li>The vault has purge protection.</li>
<li>The service tracks the latest key version, so rotating the key needs no redeploy.</li>
</ul>
<p>Revoke that access and the data goes dark. That's the point of a CMK, and it's also its risk.</p>
<p>When you review an existing vault, these are the usual findings:</p>
<ul>
<li>access policies, where every Contributor can grant themselves secrets;</li>
<li>one vault shared by every team;</li>
<li>secrets with no expiry date, so near-expiry alerts never fire;</li>
<li>a vault opened to the internet "temporarily";</li>
<li>diagnostic logs that are off, so a leak can't be traced.</li>
</ul>
<p>The wider picture of secrets is in <a href="#/lesson/cloud-secrets-management">Secrets Management</a>. Here we have two things left: keep the vault alive under load, and finally replace that password.</p>`,
        he: `<p>נתחיל ב-<strong>זהות</strong>. workloads ב-Azure משתמשים ב-managed identities, מסוג system-assigned או user-assigned. AKS, GitHub Actions ועננים אחרים משתמשים ב-workload identity federation. הרעיון זהה: לא צריך client secret כדי להגיע למקום ששומר client secrets.</p>
<p>אחר כך נותנים לכל זהות <strong>את המינימום שהיא צריכה</strong>. אפליקציות מקבלות <code>Key Vault Secrets User</code> או <code>Key Vault Crypto User</code>. בני אדם מקבלים <code>Secrets Officer</code> דרך PIM, רק כשצריך. אף אחד לא צריך <code>Key Vault Administrator</code> ביום-יום. כשאי אפשר להימנע מ-vault משותף, הגבל את התפקיד ל-secret אחד.</p>
<p>בצד ה<strong>רשת</strong>, מקימים <strong>private endpoint</strong> עם private DNS zone בשם <code>privatelink.vaultcore.azure.net</code>, ואז מגדירים <code>publicNetworkAccess: Disabled</code>. אם אתה חייב להשאיר את ה-endpoint הציבורי, הגדר את ה-firewall על <code>Deny</code> והתר רק VNets ו-IPs מסוימים. החריגה של "שירותי Microsoft מהימנים" מאפשרת לשירותים כמו Storage, SQL ו-App Service להגיע ל-vault בשביל CMK ובשביל references.</p>
<p><strong>לוגים</strong> הם מה שמספר לך שכל זה עובד. שלח את קטגוריית ה-diagnostics בשם <code>AuditEvent</code> ל-Log Analytics. כל <code>SecretGet</code> מראה את הזהות של הקורא, את ה-IP ואת התוצאה, ולכן אפשר להתריע על קריאות של זהות לא צפויה ועל פרצים של <code>403</code>. זה גם עונה סוף סוף על השאלה מהפתיחה: מי משתמש בסיסמה הזאת?</p>
<p>ה-vault יכול להחזיק גם מפתח ששירותים אחרים תלויים בו. Storage, SQL ו-Managed Instance (TDE), Cosmos DB, managed disks (דרך Disk Encryption Set), Service Bus, Event Hubs ו-AKS (הצפנת etcd עם KMS) יכולים כולם להצפין עם ה-<strong>CMK</strong> שלך, והתבנית תמיד זהה:</p>
<ul>
<li>ה-managed identity של השירות מקבלת <code>Key Vault Crypto Service Encryption User</code>.</li>
<li>ל-vault יש purge protection.</li>
<li>השירות עוקב אחרי הגרסה האחרונה של המפתח, כך ש-rotation של המפתח לא דורש deploy.</li>
</ul>
<p>אם מבטלים את הגישה הזאת, הדאטה נהיה בלתי קריא. זו המטרה של CMK, וזה גם הסיכון שלו.</p>
<p>כשבודקים vault קיים, אלה הממצאים הרגילים:</p>
<ul>
<li>access policies, שבהם כל Contributor יכול לתת לעצמו גישה ל-secrets.</li>
<li>vault אחד שכל הצוותים חולקים.</li>
<li>secrets בלי תאריך תפוגה, ולכן התראות near-expiry אף פעם לא קופצות.</li>
<li>vault שנפתח לאינטרנט "זמנית".</li>
<li>לוגים של diagnostics כבויים, כך שאי אפשר לעקוב אחרי דליפה.</li>
</ul>
<p>התמונה הרחבה של secrets נמצאת בשיעור <a href="#/lesson/cloud-secrets-management">ניהול Secrets</a>. כאן נשארו לנו שני דברים: להחזיק את ה-vault בחיים תחת עומס, ולהחליף סוף סוף את הסיסמה ההיא.</p>`
      }
    },
    {
      h: { en: "Staying up, and replacing the password without downtime", he: "להישאר באוויר, ולהחליף את הסיסמה בלי downtime" },
      body: {
        en: `<p>The main rule of scale is simple: <strong>don't call the vault on every request</strong>. 4,000 secret reads per 10 seconds sounds like a lot, until 200 Pods restart at once and each reads 30 secrets. That's 6,000 reads, and some of the Pods won't start.</p>
<p>So read at startup and cache for minutes to hours, and add jittered retries that honor <code>Retry-After</code>. For heavy crypto use envelope encryption: ask Key Vault to unwrap a data key once, and then encrypt locally.</p>
<p>As for <strong>reliability</strong>, in regions with zones a vault is zone-redundant automatically, at no extra cost. The contents are also replicated asynchronously to the paired region, where one exists in the same geography. Don't build your plan on that copy, though. The regional failover is <em>Microsoft-managed and best effort</em>, and may come hours into an outage. After it the vault is <strong>read-only</strong>: get/list, sign, verify, wrap and unwrap work, but there are no new secrets and no firewall changes.</p>
<p>Some regions (West US 3, Brazil South/Southeast and any unpaired region) have no cross-region failover at all. So an app that runs in several regions should have one vault in each, with the pipeline deploying the same secrets to all of them.</p>
<p>Now to the password. <strong>Rotation</strong> starts from the expiry date we set. Key Vault publishes the event <code>Microsoft.KeyVault.SecretNearExpiry</code> to Event Grid <strong>30 days before</strong> that date. (There are also <code>SecretExpired</code> and <code>SecretNewVersionCreated</code>, and the same events for keys and certificates.) A Function that subscribes to it does the work in three steps:</p>
<ol>
<li>It creates a new credential at the source, for example by resetting a second database user that is currently inactive, or the inactive one of two storage keys.</li>
<li>It writes the credential as a new version of the secret.</li>
<li>It disables the old one, after the consumers have picked up the new version.</li>
</ol>
<p>The trick is to have <strong>two credentials</strong>, so there is never a moment with no valid secret. Keys and certificates are easier: <strong>keys</strong> have a native rotation policy (rotate every N days, notify N days before expiry), and <strong>certificates</strong> renew themselves at a percentage of their lifetime or some days before expiry.</p>
<p>The <strong>cost</strong> is usually small. Standard and Premium bill per 10,000 operations, with extra charges for HSM keys in Premium (per key version per month) and for renewals from public CAs. There are two surprises. <strong>Managed HSM</strong> bills per pool per hour whether you use it or not, which hurts teams that turned it on "for compliance" with a handful of keys. And a hot loop that reads a secret per request costs money first, and is then throttled.</p>
<p>Alert on <code>ServiceApiResult</code> with status code <code>429</code> (throttling) and <code>401</code>/<code>403</code> (identity or network problems), on <code>Availability</code>, and on <code>SaturationShoebox</code>, the share of the vault's capacity in use. For anything without automatic rotation, alert on the near-expiry events too.</p>
<p>If part of your system runs in AWS or GCP, one question remains: what is this called there?</p>`,
        he: `<p>הכלל המרכזי של scale פשוט: <strong>לא קוראים ל-vault בכל בקשה</strong>. 4,000 קריאות של secrets לכל 10 שניות נשמע הרבה, עד ש-200 Pods עולים מחדש באותו רגע וכל אחד קורא 30 secrets. אלה 6,000 קריאות, וחלק מה-Pods לא יעלו.</p>
<p>לכן קרא ב-startup, שמור ב-cache לדקות או לשעות, והוסף retries עם jitter שמכבדים את <code>Retry-After</code>. לקריפטו כבד השתמש ב-envelope encryption: בקש מ-Key Vault לפתוח מפתח דאטה פעם אחת, ואז הצפן מקומית.</p>
<p>לגבי <strong>אמינות</strong>, ב-regions עם zones ה-vault הוא zone-redundant אוטומטית, בלי עלות נוספת. התוכן משוכפל גם באופן אסינכרוני ל-region המשויך, אם יש כזה באותה geography. ובכל זאת, אל תבנה את התוכנית שלך על העותק הזה. ה-failover האזורי <em>מנוהל על ידי Microsoft ונעשה ב-best effort</em>, והוא יכול להגיע אחרי שעות של תקלה. אחריו ה-vault במצב <strong>קריאה בלבד</strong>: get, list, sign, verify, wrap ו-unwrap עובדים, אבל אין secrets חדשים ואין שינויי firewall.</p>
<p>בחלק מה-regions (West US 3, Brazil South ו-Brazil Southeast, וכל region בלי region משויך) אין failover בין regions בכלל. לכן לאפליקציה שרצה בכמה regions צריך vault אחד בכל אחד מהם, וה-pipeline פורס את אותם secrets לכולם.</p>
<p>ועכשיו לסיסמה. ה-<strong>rotation</strong> מתחיל מתאריך התפוגה שהגדרנו. ה-Key Vault מפרסם ל-Event Grid את האירוע <code>Microsoft.KeyVault.SecretNearExpiry</code> <strong>30 ימים לפני</strong> התאריך הזה. (יש גם <code>SecretExpired</code> ו-<code>SecretNewVersionCreated</code>, ואותם אירועים ל-keys ול-certificates.) Function שרשומה לאירוע עושה את העבודה בשלושה צעדים:</p>
<ol>
<li>היא יוצרת credential חדש במקור, למשל מאפסת סיסמה של משתמש שני בבסיס הנתונים שכרגע לא פעיל, או את המפתח הלא פעיל מבין שני מפתחות ה-storage.</li>
<li>היא כותבת אותו כגרסה חדשה של ה-secret.</li>
<li>היא מכבה את הישן, אחרי שהצרכנים קלטו את הגרסה החדשה.</li>
</ol>
<p>הטריק הוא להחזיק <strong>שני credentials</strong>, וכך אין אף רגע בלי secret תקף. עם מפתחות ותעודות קל יותר: ל-<strong>keys</strong> יש rotation policy מובנית (rotation כל N ימים, התראה N ימים לפני התפוגה), ו-<strong>certificates</strong> מתחדשים לבד לפי אחוז ממשך החיים שלהם או מספר ימים לפני התפוגה.</p>
<p><strong>העלות</strong> לרוב קטנה. Standard ו-Premium מחויבים לכל 10,000 פעולות, עם תוספת על מפתחות HSM ב-Premium (לכל גרסת מפתח בחודש) ועל חידושי תעודות מ-CAs ציבוריים. יש שתי הפתעות. <strong>Managed HSM</strong> מחויב לכל pool לפי שעה, בין אם משתמשים בו ובין אם לא, וזה כואב לצוותים שהפעילו אותו "בשביל compliance" עם קומץ מפתחות. ולולאה חמה שקוראת secret בכל בקשה קודם עולה כסף, ואז נחנקת ב-throttling.</p>
<p>הגדר התראות על <code>ServiceApiResult</code> עם קוד <code>429</code> (throttling) ועם <code>401</code> או <code>403</code> (בעיות זהות או רשת), על <code>Availability</code>, ועל <code>SaturationShoebox</code>, שמראה כמה מהקיבולת של ה-vault בשימוש. לכל מה שאין לו rotation אוטומטי, הוסף התראה גם על אירועי near-expiry.</p>
<p>אם חלק מהמערכת שלך רץ ב-AWS או ב-GCP, נשארה שאלה אחת: איך קוראים לזה שם?</p>`
      }
    },
    {
      h: { en: "The same bank in AWS and GCP", he: "אותו בנק ב-AWS וב-GCP" },
      body: {
        en: `<p>One Key Vault covers what the other clouds split into several services. Read the second and third columns downwards to see it:</p>
<table><tr><th>Key Vault piece</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Secrets</td><td>Secrets Manager (or SSM Parameter Store SecureString)</td><td>Secret Manager</td><td>Secrets Manager has built-in Lambda-based rotation templates for RDS; Key Vault rotation is DIY with Event Grid.</td></tr>
<tr><td>Keys (Standard / Premium)</td><td>KMS</td><td>Cloud KMS (software / HSM protection levels)</td><td>All three do envelope encryption; KMS key policies live on the key, Key Vault uses RBAC.</td></tr>
<tr><td>Managed HSM</td><td>CloudHSM, or KMS custom key store</td><td>Cloud HSM, Cloud External Key Manager</td><td>Single-tenant HSM with your own security domain.</td></tr>
<tr><td>Certificates</td><td>ACM (public certs free, not exportable) + Private CA</td><td>Certificate Manager + CA Service</td><td>Key Vault stores and renews exportable certs you can use anywhere.</td></tr>
<tr><td>Soft delete + purge protection</td><td>KMS key deletion waiting period 7-30 days; Secrets Manager recovery window 7-30 days</td><td>Key versions scheduled for destruction (default 30 days); secrets deleted immediately</td><td>Key Vault makes the window mandatory and can make it unpurgeable.</td></tr>
<tr><td>Key Vault references / CSI driver</td><td>ECS/Lambda secret injection, Secrets Store CSI with the AWS provider</td><td>Cloud Run secret mounts, Secrets Store CSI with the GCP provider</td><td>Same CSI driver, different provider plugin.</td></tr></table>
<p>That difference matters when you migrate from AWS. Secrets Manager, KMS and ACM become one service, but the throttling budget is now shared by all three, so split vaults by workload. KMS key policies become RBAC role assignments, and IAM roles for service accounts become AKS workload identity.</p>
<p>Now go back to the leaked password. It lives in one vault, the App Service, the Functions and the Pod read it with their own identities, and the audit log shows who else does. A second credential is ready, a Function switches between them, and the string in the old config file opens nothing.</p>
<blockquote>💡 What to remember: read once and cache, give every secret an expiry date, and choose RBAC and purge protection on the first day. The retention period you set at creation stays forever.</blockquote>
<p>To see how other tools solve the same problem, continue with <a href="#/lesson/cloud-secrets-management">Secrets Management</a>. If the best secret is one that doesn't exist, read <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity &amp; Secrets</a>.</p>`,
        he: `<p>Key Vault אחד מכסה את מה שבעננים האחרים מחולק לכמה שירותים. קרא את העמודה השנייה והשלישית מלמעלה למטה כדי לראות את זה:</p>
<table><tr><th>החלק ב-Key Vault</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Secrets</td><td>Secrets Manager (או SecureString ב-SSM Parameter Store)</td><td>Secret Manager</td><td>ל-Secrets Manager יש תבניות rotation מובנות מבוססות Lambda ל-RDS. ב-Key Vault בונים rotation לבד עם Event Grid.</td></tr>
<tr><td>Keys (Standard או Premium)</td><td>KMS</td><td>Cloud KMS (רמות הגנה של תוכנה או HSM)</td><td>שלושתם עושים envelope encryption. ב-KMS ה-key policies יושבות על המפתח, וב-Key Vault משתמשים ב-RBAC.</td></tr>
<tr><td>Managed HSM</td><td>CloudHSM, או custom key store של KMS</td><td>Cloud HSM, Cloud External Key Manager</td><td>HSM ייעודי עם security domain משלך.</td></tr>
<tr><td>Certificates</td><td>ACM (תעודות ציבוריות בחינם, לא ניתנות לייצוא) ו-Private CA</td><td>Certificate Manager ו-CA Service</td><td>Key Vault שומר ומחדש תעודות שאפשר לייצא ולהשתמש בהן בכל מקום.</td></tr>
<tr><td>Soft delete ו-purge protection</td><td>תקופת המתנה למחיקת מפתח ב-KMS של 7 עד 30 ימים, וחלון שחזור ב-Secrets Manager של 7 עד 30 ימים</td><td>גרסאות מפתח מתוזמנות להשמדה (ברירת מחדל 30 ימים), ו-secrets נמחקים מיד</td><td>ב-Key Vault החלון חובה, ואפשר להפוך אותו לבלתי ניתן ל-purge.</td></tr>
<tr><td>Key Vault references ו-CSI driver</td><td>הזרקת secrets ב-ECS וב-Lambda, ו-Secrets Store CSI עם ה-provider של AWS</td><td>Mount של secrets ב-Cloud Run, ו-Secrets Store CSI עם ה-provider של GCP</td><td>אותו CSI driver, plugin אחר ל-provider.</td></tr></table>
<p>ההבדל הזה חשוב כשעושים מיגרציה מ-AWS. השירותים Secrets Manager, KMS ו-ACM הופכים לשירות אחד, אבל מגבלת ה-throttling משותפת עכשיו לשלושתם, ולכן מפצלים vaults לפי workload. key policies של KMS הופכים ל-role assignments של RBAC, ו-IAM roles for service accounts הופכים ל-workload identity של AKS.</p>
<p>נחזור לסיסמה שדלפה. היא יושבת ב-vault אחד, ה-App Service, ה-Functions וה-Pod קוראים אותה כל אחד עם הזהות שלו, ולוג ה-audit מראה מי עוד קורא. יש credential שני מוכן, Function מחליפה ביניהם, והמחרוזת שבקובץ הקונפיגורציה הישן כבר לא פותחת כלום.</p>
<blockquote>💡 מה לזכור: קרא פעם אחת ושמור ב-cache, תן לכל secret תאריך תפוגה, ובחר RBAC ו-purge protection כבר ביום הראשון. תקופת ה-retention שהגדרת ביצירה נשארת לתמיד.</blockquote>
<p>כדי לראות איך כלים אחרים פותרים את אותה בעיה, המשך אל <a href="#/lesson/cloud-secrets-management">ניהול Secrets</a>. ואם ה-secret הכי טוב הוא זה שלא קיים, קרא את <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity ו-Secrets</a>.</p>`
      }
    }
  ],
  diagram: `  App Service ---(@Microsoft.KeyVault ref, managed identity)---+
  AKS Pod ---(CSI driver + workload identity)--------------------+--> private endpoint --> kv-orders-prod-weu
  Storage/SQL/Cosmos ---(CMK: wrapKey/unwrapKey)-----------------+       |  secrets | keys | certificates
                                                                          |  RBAC, soft delete 7-90 d, purge protection
                                                                          v
                       Event Grid: SecretNearExpiry (30 d before) --> rotation Function --> new secret version`,
  handsOn: [
    { cmd: "az keyvault create -g rg-app -n kv-orders-prod-weu --enable-rbac-authorization true --enable-purge-protection true --retention-days 90", what: { en: "Create a vault in RBAC mode with purge protection. The retention days are fixed forever once set, so decide now.", he: "יוצר vault במצב RBAC עם purge protection. מספר ימי ה-retention קבוע לתמיד אחרי שנקבע, אז מחליטים עכשיו." } },
    { cmd: "az keyvault list-deleted --query \"[].{name:name, purge:properties.scheduledPurgeDate}\" -o table", what: { en: "See soft-deleted vaults and when they'll be purged. This is why 'vault name already exists' shows up after you deleted a vault.", he: "מציג vaults שנמחקו ב-soft delete ומתי הם יעברו purge. זו הסיבה להודעה שהשם 'כבר קיים' אחרי שמחקת vault." } },
    { cmd: "az keyvault secret set --vault-name kv-orders-prod-weu -n sql-password --file pw.txt --expires 2027-03-31T00:00:00Z", what: { en: "Store a secret with an expiry date. Without one, SecretNearExpiry never fires and rotation has no trigger.", he: "שומר secret עם תאריך תפוגה. בלעדיו, SecretNearExpiry אף פעם לא נשלח, ול-rotation אין טריגר." } },
    { cmd: "az aks addon update -g rg-aks -n aks-prod --addon azure-keyvault-secrets-provider --enable-secret-rotation --rotation-poll-interval 2m", what: { en: "Turn on rotation polling for the Key Vault CSI driver add-on (enable the add-on first with az aks enable-addons). Pair it with workload identity and a SecretProviderClass per app.", he: "מפעיל בדיקת rotation תקופתית ב-add-on של ה-CSI driver של Key Vault (קודם מפעילים את ה-add-on עם az aks enable-addons). משלבים אותו עם workload identity ועם SecretProviderClass לכל אפליקציה." } },
    { cmd: "az eventgrid event-subscription create --name kv-rotate --source-resource-id $KV_ID --endpoint-type azurefunction --endpoint $FUNC_ID --included-event-types Microsoft.KeyVault.SecretNearExpiry", what: { en: "Wire near-expiry events to a rotation Function: 30 days before expiry, the Function creates the next credential and a new secret version.", he: "מחבר אירועי near-expiry ל-Function של rotation: 30 ימים לפני התפוגה, ה-Function יוצרת את ה-credential הבא וגרסה חדשה של ה-secret." } }
  ],
  mnemonic: {
    en: "Secrets you READ, keys you USE, certificates it RENEWS. Delete is soft, purge is protected, the name is taken for the retention days.",
    he: "Secrets קוראים, keys משתמשים, certificates הוא מחדש. המחיקה רכה, ה-purge מוגן, והשם תפוס לאורך ימי ה-retention."
  },
  pitfalls: [
    { en: "Reading secrets from Key Vault on every HTTP request. Under load you hit the 4,000 per 10 s limit, get 429s and take the app down. Read once and cache.", he: "לקרוא secrets מ-Key Vault בכל בקשת HTTP. תחת עומס מגיעים למגבלה של 4,000 לכל 10 שניות, מקבלים 429 ומפילים את האפליקציה. קוראים פעם אחת ושומרים ב-cache." },
    { en: "Leaving a vault on access policies: anyone with Contributor on the resource group can add an access policy for themselves and read every secret.", he: "להשאיר vault על access policies: כל מי שיש לו Contributor על ה-resource group יכול להוסיף לעצמו access policy ולקרוא כל secret." },
    { en: "IaC that deletes and recreates a vault with the same name: the soft-deleted vault still holds the name for up to 90 days, and with purge protection you can't purge it. Recover it instead, or use a new name.", he: "IaC שמוחק ויוצר מחדש vault באותו שם: ה-vault שנמחק ב-soft delete עדיין תופס את השם עד 90 ימים, ועם purge protection אי אפשר לעשות לו purge. משחזרים אותו, או משתמשים בשם חדש." },
    { en: "Expecting env vars from the CSI driver's synced Kubernetes Secret to update after rotation. Mounted files update; env vars need a Pod restart (use a reloader or read from the file).", he: "לצפות שמשתני סביבה שמגיעים מ-Secret של Kubernetes שה-CSI driver מסנכרן יתעדכנו אחרי rotation. קבצים שעשו להם mount מתעדכנים. משתני סביבה צריכים restart ל-Pod (משתמשים ב-reloader, או קוראים מהקובץ)." }
  ],
  interview: [
    {
      q: { en: "A storage account uses a customer-managed key in Key Vault. Someone deletes the key. What happens, and how do you design so it can't become permanent?", he: "Storage account משתמש ב-customer-managed key ב-Key Vault. מישהו מחק את המפתח. מה קורה, ואיך מתכננים כך שזה לא יהפוך לקבוע?" },
      a: { en: "The account can no longer unwrap its data key, so reads and writes fail; the data is effectively locked. Soft delete keeps the key recoverable for the retention period, so you recover it and the account comes back. Purge protection (required for CMK) means nobody can purge it in the meantime. Add RBAC so only a break-glass group can delete keys, a CanNotDelete lock on the vault, alerts on KeyDelete audit events, and a backup of the key to a vault in the same geography.", he: "ה-account כבר לא יכול לפתוח את מפתח הדאטה שלו, אז קריאות וכתיבות נכשלות והדאטה בפועל נעול. Soft delete שומר את המפתח ניתן לשחזור לאורך תקופת ה-retention, אז משחזרים אותו וה-account חוזר לעבוד. Purge protection (חובה ל-CMK) אומר שאף אחד לא יכול לעשות לו purge בינתיים. מוסיפים RBAC כך שרק קבוצת break-glass יכולה למחוק מפתחות, lock מסוג CanNotDelete על ה-vault, התראות על אירועי KeyDelete בלוג, וגיבוי של המפתח ל-vault באותה geography." }
    },
    {
      q: { en: "How would you rotate a database password stored in Key Vault without downtime?", he: "איך היית מבצע rotation לסיסמה של בסיס נתונים ששמורה ב-Key Vault בלי downtime?" },
      a: { en: "Use two credentials (two DB users, or primary/secondary keys). The secret has an expiry; SecretNearExpiry (30 days before) triggers a Function that resets the inactive credential, stores it as a new version of the secret and marks which user is current in tags. Apps use versionless references or the CSI driver with rotation, so they pick up the new version within their refresh window. After that window (and once logs show no use of the old one), the Function disables the old credential. At no point is there no valid password.", he: "משתמשים בשני credentials (שני משתמשי DB, או מפתח ראשי ומשני). ל-secret יש תאריך תפוגה. SecretNearExpiry (30 ימים לפני) מפעיל Function שמאפסת את ה-credential הלא פעיל, שומרת אותו כגרסה חדשה של ה-secret ומסמנת ב-tags איזה משתמש נוכחי. האפליקציות משתמשות ב-references בלי גרסה או ב-CSI driver עם rotation, ולכן קולטות את הגרסה החדשה בתוך חלון הרענון שלהן. אחרי החלון הזה (וכשהלוגים מראים שאין שימוש בישן), ה-Function מכבה את ה-credential הישן. אין אף רגע בלי סיסמה תקפה." }
    }
  ],
  quiz: [
    {
      q: { en: "Which Key Vault object lets an app sign data without ever receiving the private key?", he: "איזה אובייקט ב-Key Vault מאפשר לאפליקציה לחתום על דאטה בלי לקבל אף פעם את המפתח הפרטי?" },
      options: [
        { en: "A secret", he: "Secret" },
        { en: "A key", he: "Key" },
        { en: "A certificate's secret (PFX)", he: "ה-secret של certificate (PFX)" },
        { en: "An access policy", he: "Access policy" }
      ],
      answer: 1,
      explain: { en: "Keys are used through operations (sign, wrapKey, decrypt) that run inside Key Vault. Secrets, including the PFX behind a certificate, return the actual value to the caller.", he: "משתמשים ב-keys דרך פעולות (sign, wrapKey, decrypt) שרצות בתוך ה-Key Vault. Secrets, כולל ה-PFX שמאחורי certificate, מחזירים את הערך עצמו לקורא." }
    },
    {
      q: { en: "You deleted vault kv-app-dev and now 'az keyvault create -n kv-app-dev' fails. Why?", he: "מחקת את ה-vault בשם kv-app-dev ועכשיו יצירה מחדש באותו שם נכשלת. למה?" },
      options: [
        { en: "Vault names are reserved for 24 hours after any delete", he: "שמות של vaults שמורים ל-24 שעות אחרי כל מחיקה" },
        { en: "Your RBAC role was removed with the vault", he: "התפקיד שלך ב-RBAC נמחק יחד עם ה-vault" },
        { en: "Soft delete is off, so the name is locked", he: "Soft delete כבוי, ולכן השם נעול" },
        { en: "The vault is soft-deleted and holds the name until recovered, purged or the retention period ends", he: "ה-vault נמחק ב-soft delete ומחזיק את השם עד שישוחזר, יעבור purge, או שתקופת ה-retention תיגמר" }
      ],
      answer: 3,
      explain: { en: "Soft delete is mandatory; the deleted vault keeps its name (and DNS record) for the retention period of 7-90 days. Recover it, purge it (impossible with purge protection) or pick a new name.", he: "Soft delete הוא חובה. ה-vault שנמחק שומר את השם שלו (ואת רשומת ה-DNS) לאורך תקופת ה-retention של 7 עד 90 ימים. משחזרים אותו, עושים purge (בלתי אפשרי עם purge protection), או בוחרים שם חדש." }
    },
    {
      q: { en: "Why is the access policy model considered a privilege-escalation risk?", he: "למה מודל ה-access policies נחשב לסיכון של הסלמת הרשאות?" },
      options: [
        { en: "Anyone who can write the vault resource (e.g. Contributor) can grant themselves data-plane access", he: "כל מי שיכול לכתוב את משאב ה-vault (למשל Contributor) יכול לתת לעצמו גישה ל-data plane" },
        { en: "Access policies don't support managed identities", he: "Access policies לא תומכים ב-managed identities" },
        { en: "Access policies expire after 90 days", he: "Access policies פגים אחרי 90 ימים" },
        { en: "Access policies are visible to anonymous users", he: "Access policies גלויים למשתמשים אנונימיים" }
      ],
      answer: 0,
      explain: { en: "Access policies are a property of the vault resource, so vaults/write is enough to add yourself. In RBAC mode only Owner or User Access Administrator can grant roles.", he: "Access policies הם מאפיין של משאב ה-vault, ולכן vaults/write מספיק כדי להוסיף את עצמך. במצב RBAC רק Owner או User Access Administrator יכולים לתת תפקידים." }
    },
    {
      q: { en: "When does Key Vault emit Microsoft.KeyVault.SecretNearExpiry?", he: "מתי Key Vault שולח את האירוע Microsoft.KeyVault.SecretNearExpiry?" },
      options: [
        { en: "Every day for the last 7 days", he: "כל יום ב-7 הימים האחרונים" },
        { en: "Only if the secret has no expiry date", he: "רק אם ל-secret אין תאריך תפוגה" },
        { en: "30 days before the current version's expiry date", he: "30 ימים לפני תאריך התפוגה של הגרסה הנוכחית" },
        { en: "When 90% of the soft-delete retention has passed", he: "כש-90% מתקופת ה-retention של soft delete עברו" }
      ],
      answer: 2,
      explain: { en: "SecretNearExpiry and CertificateNearExpiry fire 30 days before expiry (key timing comes from the key rotation policy). A secret with no expiry never triggers it.", he: "SecretNearExpiry ו-CertificateNearExpiry נשלחים 30 ימים לפני התפוגה (התזמון של keys נקבע לפי ה-rotation policy של המפתח). Secret בלי תאריך תפוגה אף פעם לא מפעיל אותו." }
    }
  ],
  related: ["cloud-secrets-management", "staff-zero-trust-secrets", "k8s-config", "cloud-iam-security", "crypto-encryption-practice", "pr-applied-crypto-pki", "azure-storage-account", "iso-5-private-access"]
});

// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "azure-cosmos-db",
  track: "azure",
  order: 3,
  icon: "🪐",
  level: 3,
  minutes: 20,
  title: {
    en: "Azure Cosmos DB in Depth: APIs, Request Units, Partition Keys, Consistency and the Surprise Bill",
    he: "Azure Cosmos DB לעומק: APIs, request units, partition keys, consistency והחשבון המפתיע"
  },
  tldr: {
    en: "Cosmos DB charges every operation in request units (a 1 KB point read = 1 RU) and serves them from partitions that each top out at 10,000 RU/s and 20 GB per logical key. Pick the partition key for your hottest query, choose provisioned, autoscale or serverless by traffic shape, keep Session consistency unless you can prove otherwise, and trim the indexing policy.",
    he: "Cosmos DB מחייב כל פעולה ב-request units (קריאת point של 1 KB = 1 RU) ומשרת אותן מ-partitions שהתקרה של כל אחד מהם היא 10,000 RU/s, ו-20 GB לכל מפתח לוגי. בוחרים partition key לפי השאילתה הכי חמה, בוחרים provisioned, autoscale או serverless לפי צורת התנועה, נשארים עם Session consistency אלא אם אפשר להוכיח אחרת, ומקצצים את ה-indexing policy."
  },
  intro: {
    en: `<p>The orders service has been running on Cosmos DB for three months, and today is the big sale. Customers get errors at checkout, and the log is full of <code>429 Too Many Requests</code>. You open the dashboard, expecting to see a database at its limit, and find it at 35% utilization. Somebody doubles the capacity. The errors stay, and the bill grows.</p>
<p>All of this was decided on the day the container was created, in a field called "partition key" that took a minute to fill in. In this lesson we'll see how Cosmos DB counts work, how it splits data between machines, and why one busy value can fail while the rest of the database rests. By the end you'll be able to choose a partition key, estimate the cost before you deploy, and explain that dashboard.</p>`,
    he: `<p>שירות ההזמנות רץ על Cosmos DB כבר שלושה חודשים, והיום יום המבצעים הגדול. לקוחות מקבלים שגיאות ב-checkout, והלוג מלא ב-<code>429 Too Many Requests</code>. אתה פותח את ה-dashboard, מצפה לראות בסיס נתונים בקצה גבול היכולת, ומוצא ניצולת של 35%. מישהו מכפיל את הקיבולת. השגיאות נשארות, והחשבון גדל.</p>
<p>כל זה נקבע ביום שבו נוצר ה-container, בשדה בשם "partition key" שלקח דקה למלא. בשיעור הזה נראה איך Cosmos DB סופר עבודה, איך הוא מחלק דאטה בין מכונות, ולמה ערך אחד עמוס יכול להיכשל בזמן ששאר בסיס הנתונים נח. בסוף תוכל לבחור partition key, להעריך את העלות לפני ה-deploy, ולהסביר את ה-dashboard ההוא.</p>`
  },
  analogy: {
    en: "Cosmos DB is a chain of post offices with a prepaid stamp budget. Every action costs stamps (RUs): handing over one small letter by its tracking number costs one stamp, searching every shelf for 'all letters from Haifa' costs hundreds. You buy a stamp allowance per second for the whole chain, but each counter (physical partition) can only stamp 10,000 per second, and each sender's pile (logical partition) must fit in one 20 GB bin. If everyone sends through the same sender ID, one counter drowns while the others sit idle, and the clerk starts saying 'come back in 50 ms' (429).",
    he: "Cosmos DB הוא רשת של סניפי דואר עם תקציב בולים משולם מראש. כל פעולה עולה בולים (RUs): למסור מכתב קטן אחד לפי מספר המעקב שלו עולה בול אחד, ולחפש בכל המדפים 'את כל המכתבים מחיפה' עולה מאות. קונים הקצבת בולים לשנייה לכל הרשת, אבל כל דלפק (physical partition) יכול להחתים רק 10,000 בשנייה, והערימה של כל שולח (logical partition) חייבת להיכנס לפח אחד של 20 GB. אם כולם שולחים עם אותו מזהה שולח, דלפק אחד טובע בזמן שהאחרים משועממים, והפקיד מתחיל להגיד 'תחזור בעוד 50 ms' (429)."
  },
  sections: [
    {
      h: { en: "One engine, many APIs: which one are you creating?", he: "מנוע אחד, הרבה APIs: איזה מהם אתה מקים?" },
      body: {
        en: `<p>Cosmos DB is a fully managed database that spreads its data over many machines and can copy it to many regions. It promises single-digit-millisecond latency in its SLA: p99 under 10 ms for point reads and writes inside the region.</p>
<p>The first question it asks is which <strong>API</strong> you want, meaning which language your app will speak to it. Take a moment here, because the API is <strong>chosen per account and can't be changed later</strong>:</p>
<table><tr><th>API</th><th>What it is</th><th>Pick it when</th></tr>
<tr><td><strong>NoSQL</strong></td><td>The native API: JSON documents, SQL-like queries, every new feature lands here first (vector search, hierarchical partition keys, full-text search)</td><td>New apps. The default.</td></tr>
<tr><td><strong>MongoDB (RU)</strong></td><td>The Cosmos engine speaking the MongoDB wire protocol, billed in RUs</td><td>Existing Mongo code that needs Cosmos features (global distribution, multi-region writes, serverless)</td></tr>
<tr><td><strong>MongoDB vCore</strong> (now <strong>Azure DocumentDB</strong>, a separate service)</td><td>Real MongoDB-compatible clusters billed per vCore and storage, no RUs</td><td>Lift-and-shift of MongoDB, heavy aggregation pipelines, predictable cluster pricing</td></tr>
<tr><td><strong>Cassandra</strong></td><td>CQL wire protocol on the Cosmos engine</td><td>Cassandra apps without running Cassandra (or use Managed Instance for Apache Cassandra for full compatibility)</td></tr>
<tr><td><strong>Gremlin</strong></td><td>Graph traversals (TinkerPop)</td><td>Relationship-heavy queries; see <a href="#/lesson/db-graph">Graph Databases</a></td></tr>
<tr><td><strong>Table</strong></td><td>Azure Table Storage API with global distribution and indexing on every property</td><td>Upgrading a Table Storage app that outgrew it</td></tr>
<tr><td><strong>PostgreSQL</strong></td><td>Distributed Postgres (Citus): a different engine, billed per node, no RUs. On a retirement path</td><td>Not for new projects. Use elastic clusters in Azure Database for PostgreSQL instead</td></tr></table>
<p>For a new app the answer is the first row. Most of the other rows exist for code that is already written. Two of them don't run on the Cosmos engine at all: DocumentDB and PostgreSQL are billed per server and have no RUs, the unit we'll meet in a moment. From here on we talk about the APIs that do use RUs, and NoSQL first.</p>
<p>It's also worth knowing when to choose something else. If you need joins between entities and multi-row transactions anywhere, take Azure SQL or PostgreSQL (see <a href="#/lesson/db-managed-cloud">Managed Databases</a>). For big analytical scans, mirror the data into Fabric instead of querying Cosmos. For cheap key-value with low traffic in one region, Table Storage is enough. The general trade-offs are in <a href="#/lesson/db-sql-vs-nosql">SQL vs NoSQL</a>.</p>
<p>Our orders service uses NoSQL. So what does "35% utilization" measure?</p>`,
        he: `<p>Cosmos DB הוא בסיס נתונים מנוהל לגמרי, שמפזר את הדאטה על פני הרבה מכונות ויודע להעתיק אותו להרבה regions. הוא מבטיח ב-SLA latency בספרה אחת של מילישניות: p99 מתחת ל-10 ms לקריאות ולכתיבות point בתוך ה-region.</p>
<p>השאלה הראשונה שלו היא איזה <strong>API</strong> אתה רוצה, כלומר באיזו שפה האפליקציה תדבר איתו. כדאי לעצור כאן לרגע, כי ה-API <strong>נבחר לכל account ואי אפשר לשנות אותו אחר כך</strong>:</p>
<table><tr><th>API</th><th>מה זה</th><th>בוחרים בו כש</th></tr>
<tr><td><strong>NoSQL</strong></td><td>ה-API המקורי: מסמכי JSON, שאילתות בסגנון SQL, וכל יכולת חדשה נוחתת כאן קודם (vector search, hierarchical partition keys, full-text search)</td><td>אפליקציות חדשות. ברירת המחדל.</td></tr>
<tr><td><strong>MongoDB (RU)</strong></td><td>המנוע של Cosmos שמדבר בפרוטוקול של MongoDB, עם חיוב ב-RUs</td><td>קוד Mongo קיים שצריך יכולות של Cosmos (הפצה גלובלית, multi-region writes, serverless)</td></tr>
<tr><td><strong>MongoDB vCore</strong> (היום <strong>Azure DocumentDB</strong>, שירות נפרד)</td><td>Clusters אמיתיים שתואמים ל-MongoDB, עם חיוב לפי vCore ואחסון, בלי RUs</td><td>מעבר של MongoDB כמו שהוא, aggregation pipelines כבדים, ותמחור צפוי של cluster</td></tr>
<tr><td><strong>Cassandra</strong></td><td>פרוטוקול CQL על המנוע של Cosmos</td><td>אפליקציות Cassandra בלי להריץ Cassandra (או Managed Instance for Apache Cassandra לתאימות מלאה)</td></tr>
<tr><td><strong>Gremlin</strong></td><td>מעברים על גרפים (TinkerPop)</td><td>שאילתות עם הרבה קשרים. ראה <a href="#/lesson/db-graph">Graph Databases</a></td></tr>
<tr><td><strong>Table</strong></td><td>ה-API של Azure Table Storage עם הפצה גלובלית ואינדקס על כל שדה</td><td>שדרוג של אפליקציית Table Storage שגדלה מעבר לו</td></tr>
<tr><td><strong>PostgreSQL</strong></td><td>Postgres מבוזר (Citus): מנוע אחר, חיוב לפי node, בלי RUs. בדרך לפרישה</td><td>לא לפרויקטים חדשים. במקומו משתמשים ב-elastic clusters של Azure Database for PostgreSQL</td></tr></table>
<p>לאפליקציה חדשה התשובה היא השורה הראשונה. רוב השורות האחרות קיימות בשביל קוד שכבר כתוב. שתיים מהן בכלל לא רצות על המנוע של Cosmos: ה-DocumentDB וה-PostgreSQL מחויבים לפי שרת, ואין בהם RUs, היחידה שנפגוש עוד רגע. מכאן והלאה נדבר על ה-APIs שכן משתמשים ב-RUs, ובעיקר על NoSQL.</p>
<p>כדאי גם לדעת מתי לבחור משהו אחר. אם אתה צריך joins בין ישויות וטרנזקציות על כמה שורות בכל מקום, קח Azure SQL או PostgreSQL (ראה <a href="#/lesson/db-managed-cloud">Managed Databases</a>). לסריקות אנליטיות גדולות עושים mirror ל-Fabric במקום לשאול את Cosmos. ול-key-value זול עם תנועה נמוכה ב-region אחד מספיק Table Storage. ה-trade-offs הכלליים נמצאים בשיעור <a href="#/lesson/db-sql-vs-nosql">SQL מול NoSQL</a>.</p>
<p>שירות ההזמנות שלנו משתמש ב-NoSQL. אז מה בעצם מודדת "ניצולת של 35%"?</p>`
      }
    },
    {
      h: { en: "Request units: the currency everything is paid in", he: "Request units: המטבע שבו משלמים על הכול" },
      body: {
        en: `<p>It measures <strong>request units</strong> (RUs). Cosmos folds CPU, IO and memory into one currency, and every operation costs some of it. You buy a number of RUs per second, usually for a container. The hierarchy is <strong>account</strong> (API, regions, consistency, keys) → <strong>database</strong> → <strong>container</strong> (partition key, indexing policy, TTL, throughput) → <strong>items</strong>.</p>
<p>A few anchor numbers are enough to estimate almost anything:</p>
<ul>
<li>A <strong>point read</strong> (by <code>id</code> + partition key) of a 1 KB item costs <strong>1 RU</strong>. A point read of 100 KB is about 10 RU.</li>
<li>A <strong>write</strong> of a 1 KB item costs several times more, roughly 5-10 RU with default indexing. It grows with the size and with the number of indexed properties.</li>
<li>A <strong>query</strong> costs by the work it does. Inside one partition, with a good index, it might be 3 RU. A query that scans across partitions can cost thousands.</li>
<li><strong>Strong and bounded staleness reads cost 2x</strong>, because they read two replicas.</li>
</ul>
<p>So multiply the operations per second by the RU of each one, add them up, and leave some headroom. Take 2,000 point reads/s at 1 RU, 300 writes/s at 8 RU and 50 queries/s at 20 RU. That's about 2,000 + 2,400 + 1,000 = <strong>5,400 RU/s</strong>. Notice that the writes, only 300 of them, cost more than all the reads. When the app exists, stop guessing: every response carries its real cost in the <code>x-ms-request-charge</code> header.</p>
<p>Next, how do you want to pay for them? There are three modes, and the shape of your traffic decides:</p>
<table><tr><th>Mode</th><th>How it works</th><th>Fits</th></tr>
<tr><td><strong>Provisioned (manual)</strong></td><td>You set RU/s (min 400 per container), billed per hour whether used or not</td><td>Steady, predictable traffic</td></tr>
<tr><td><strong>Autoscale</strong></td><td>You set a max <code>Tmax</code> (min 1,000); it scales between 0.1 × Tmax and Tmax instantly; each hour billed at the highest RU/s reached (at least 0.1 × Tmax), at a higher rate per RU than manual</td><td>Spiky traffic, many containers with different peaks</td></tr>
<tr><td><strong>Serverless</strong></td><td>Pay per RU consumed plus storage; no minimum; each physical partition serves up to 5,000 RU/s; single region only; no shared-throughput databases</td><td>Dev/test, low or bursty traffic with long idle time (under ~10% average-to-peak)</td></tr></table>
<p>As a rough guide: a flat line fits provisioned, a line with peaks fits autoscale, and a line that is mostly zero fits serverless.</p>
<p>Finally, the limits that shape the design, as of 2026. The first two rows are the ones that matter to our story:</p>
<table><tr><th>What</th><th>Limit</th></tr>
<tr><td>RU/s per partition (physical and logical)</td><td>10,000</td></tr>
<tr><td>Storage per logical partition (one partition key value)</td><td>20 GB</td></tr>
<tr><td>Max item size</td><td>2 MB (MongoDB RU API: up to 16 MB when enabled)</td></tr>
<tr><td>Partition key value length</td><td>2,048 bytes (101 without large partition keys)</td></tr>
<tr><td>RU/s per container or shared database</td><td>1,000,000 by default (raise by support ticket)</td></tr>
<tr><td>Databases + containers per account</td><td>500 (can't be raised); 25 containers per shared-throughput database</td></tr>
<tr><td>One operation / transactional batch</td><td>5 s execution; 100 operations per batch, same partition key</td></tr>
<tr><td>Free tier</td><td>1,000 RU/s and 25 GB free, one account per subscription</td></tr></table>
<p>However many RUs you buy, one partition gives at most 10,000 of them per second. Everything then depends on how the data is divided into partitions.</p>`,
        he: `<p>היא מודדת <strong>request units</strong> (ובקיצור RUs). Cosmos מקפל CPU, IO וזיכרון למטבע אחד, וכל פעולה עולה קצת ממנו. אתה קונה מספר של RUs בשנייה, בדרך כלל ל-container. יש ארבע רמות: ב-<strong>account</strong> נמצאים ה-API, ה-regions, ה-consistency והמפתחות. בתוכו יש <strong>database</strong>, ובתוך ה-database יש <strong>container</strong>, שבו קובעים partition key, indexing policy, TTL ו-throughput. בתוך ה-container נמצאים ה-<strong>items</strong>.</p>
<p>כמה מספרי עוגן מספיקים כדי להעריך כמעט כל דבר:</p>
<ul>
<li><strong>קריאת point</strong> (לפי <code>id</code> ו-partition key) של item בגודל 1 KB עולה <strong>1 RU</strong>. קריאת point של 100 KB עולה בערך 10 RU.</li>
<li><strong>כתיבה</strong> של item בגודל 1 KB עולה פי כמה, בערך 5 עד 10 RU עם indexing ברירת מחדל. העלות גדלה עם הגודל ועם מספר השדות המאונדקסים.</li>
<li><strong>שאילתה</strong> עולה לפי העבודה שהיא עושה. בתוך partition אחד, עם אינדקס טוב, זה יכול להיות 3 RU. שאילתה שסורקת כמה partitions יכולה לעלות אלפים.</li>
<li><strong>קריאות ב-strong וב-bounded staleness עולות פי 2</strong>, כי הן קוראות משני replicas.</li>
</ul>
<p>אז מכפילים את מספר הפעולות בשנייה ב-RU של כל אחת, מסכמים ומשאירים מרווח. קח 2,000 קריאות point בשנייה לפי 1 RU, ועוד 300 כתיבות בשנייה לפי 8 RU, ועוד 50 שאילתות בשנייה לפי 20 RU. זה בערך 2,000 + 2,400 + 1,000 = <strong>5,400 RU/s</strong>. שים לב שהכתיבות, רק 300 מהן, עולות יותר מכל הקריאות ביחד. כשהאפליקציה כבר קיימת, הפסק לנחש: כל תשובה מחזירה את העלות האמיתית שלה ב-header בשם <code>x-ms-request-charge</code>.</p>
<p>עכשיו, איך אתה רוצה לשלם עליהם? יש שלושה מצבים, והצורה של התנועה שלך קובעת:</p>
<table><tr><th>מצב</th><th>איך זה עובד</th><th>מתאים ל</th></tr>
<tr><td><strong>Provisioned (ידני)</strong></td><td>קובעים RU/s (מינימום 400 ל-container), ומשלמים לפי שעה בין אם משתמשים ובין אם לא</td><td>תנועה יציבה וצפויה</td></tr>
<tr><td><strong>Autoscale</strong></td><td>קובעים מקסימום <code>Tmax</code> (מינימום 1,000). הוא זז מיד בין 0.1 × Tmax ל-Tmax, וכל שעה מחויבת לפי ה-RU/s הגבוה ביותר שהגיע אליו (לפחות 0.1 × Tmax), בתעריף ל-RU שגבוה מהידני</td><td>תנועה עם קפיצות, הרבה containers עם שיאים בזמנים שונים</td></tr>
<tr><td><strong>Serverless</strong></td><td>משלמים לכל RU שנצרך ועל האחסון, בלי מינימום. כל physical partition משרת עד 5,000 RU/s, רק region אחד, ובלי databases עם throughput משותף</td><td>Dev ו-test, תנועה נמוכה או בפרצים עם הרבה זמן שקט (יחס ממוצע לשיא מתחת לבערך 10%)</td></tr></table>
<p>ככלל אצבע: קו שטוח מתאים ל-provisioned, קו עם שיאים מתאים ל-autoscale, וקו שרוב הזמן על אפס מתאים ל-serverless.</p>
<p>ולבסוף המגבלות שמעצבות את התכנון, נכון ל-2026. שתי השורות הראשונות הן החשובות לסיפור שלנו:</p>
<table><tr><th>מה</th><th>מגבלה</th></tr>
<tr><td>RU/s לכל partition (פיזי ולוגי)</td><td>10,000</td></tr>
<tr><td>אחסון לכל logical partition (ערך אחד של partition key)</td><td>20 GB</td></tr>
<tr><td>גודל item מקסימלי</td><td>2 MB (ב-API של MongoDB RU: עד 16 MB כשמפעילים)</td></tr>
<tr><td>אורך ערך של partition key</td><td>2,048 בתים (101 בלי large partition keys)</td></tr>
<tr><td>RU/s לכל container או database משותף</td><td>1,000,000 כברירת מחדל (מעלים בפנייה לתמיכה)</td></tr>
<tr><td>Databases ו-containers לכל account</td><td>500 (אי אפשר להעלות). 25 containers ל-database עם throughput משותף</td></tr>
<tr><td>פעולה אחת או transactional batch</td><td>5 שניות ריצה. 100 פעולות ל-batch, עם אותו partition key</td></tr>
<tr><td>Free tier</td><td>1,000 RU/s ו-25 GB בחינם, account אחד לכל subscription</td></tr></table>
<p>לא משנה כמה RUs תקנה, partition אחד נותן לכל היותר 10,000 מהם בשנייה. מכאן שהכול תלוי בשאלה איך הדאטה מתחלק ל-partitions.</p>`
      }
    },
    {
      h: { en: "The partition key: the decision you can't undo", he: "ה-partition key: ההחלטה שאי אפשר לבטל" },
      body: {
        en: `<p>The partition key divides it. Each container has a partition key path, such as <code>/tenantId</code> or <code>/userId</code>, and items with the same value form a <strong>logical partition</strong>. Cosmos packs logical partitions into <strong>physical partitions</strong>, which are the real servers' share, and splits the physical ones as data and RU/s grow. Your provisioned RU/s is divided <em>evenly</em> between the physical partitions.</p>
<p>Now the dashboard makes sense. You provisioned 30,000 RU/s over 3 physical partitions, so each has 10,000. The key is <code>/date</code>, and today's value gets 80% of the writes. (A celebrity user under <code>/userId</code> does the same thing.) Its partition burns its 10,000 RU/s and returns <strong>429</strong>, while the other two are nearly idle. The average of all three is 35%.</p>
<p>This is called a <strong>hot partition</strong>. You recognise it by the <strong>Normalized RU Consumption</strong> metric at 100% for one <code>PartitionKeyRangeId</code>. It also explains why doubling the capacity didn't help: most of the new RU/s went to the partitions that had nothing to do. DynamoDB tells the same story in <a href="#/lesson/db-wide-column-kv">DynamoDB &amp; Cassandra in Practice</a>, and the generic fixes are in <a href="#/lesson/sd-counters-and-hot-keys">Hot Keys</a>.</p>
<p>A good key passes four checks:</p>
<ul>
<li><strong>High cardinality.</strong> It has many distinct values (users, devices, orders), unlike <code>/country</code> or <code>/status</code>.</li>
<li><strong>Even load.</strong> No single value takes a big share of the reads or writes.</li>
<li><strong>It's in the filter of your hottest query.</strong> Then that query goes to a single partition instead of fanning out to all of them.</li>
<li><strong>Each value fits in 20 GB, forever.</strong> One huge tenant under <code>/tenantId</code> reaches the limit of the logical partition, and its writes fail.</li>
</ul>
<p>And if you already chose badly? The key of an existing container can't be changed. You copy the data into a new container, with container copy jobs or the change feed. These are the designs to consider for the new one:</p>
<ul>
<li><strong>A synthetic key.</strong> Combine fields (<code>tenantId_yyyyMM</code>) or add a suffix (<code>deviceId-0..9</code>) to spread the writes. The price is that reads fan out to all the suffixes.</li>
<li><strong>Hierarchical partition keys</strong> (NoSQL API). Up to 3 levels, for example <code>/tenantId</code>, <code>/userId</code>, <code>/sessionId</code>. The real logical partition is the full path, so a big tenant can exceed 20 GB, and still a query on <code>tenantId</code> alone goes only to that tenant's partitions. This is the recommended fix for multi-tenant apps where some tenants are huge.</li>
<li><strong>A model that follows the access.</strong> Embed what you read together and keep items small. For a second access path, duplicate the data in a second container with a different key, kept in sync by the change feed.</li>
</ul>
<p>For our orders, <code>/customerId</code> passes all four checks. The general theory is in <a href="#/lesson/db-sharding">Partitioning &amp; Sharding</a> and <a href="#/lesson/db-partitioning">Table Partitioning (vs Sharding)</a>.</p>
<p>So far we divided the data. Cosmos also copies it, and then two readers may see two different values.</p>`,
        he: `<p>מי שמחלק אותו הוא ה-partition key. לכל container יש נתיב כזה, למשל <code>/tenantId</code> או <code>/userId</code>, וכל ה-items עם אותו ערך יוצרים <strong>logical partition</strong>. Cosmos אורז logical partitions לתוך <strong>physical partitions</strong>, שהם החלק שיושב על שרתים אמיתיים, ומפצל את הפיזיים ככל שהדאטה וה-RU/s גדלים. ה-RU/s שהקצית מתחלק <em>שווה בשווה</em> בין ה-physical partitions.</p>
<p>עכשיו ה-dashboard מובן. הקצית 30,000 RU/s על פני 3 physical partitions, כלומר 10,000 לכל אחד. המפתח הוא <code>/date</code>, והערך של היום מקבל 80% מהכתיבות. (משתמש סלבריטי תחת <code>/userId</code> עושה אותו דבר.) ה-partition שלו שורף את ה-10,000 RU/s שלו ומחזיר <strong>429</strong>, בזמן ששני האחרים כמעט לא עובדים. הממוצע של שלושתם הוא 35%.</p>
<p>לזה קוראים <strong>partition חם</strong>. מזהים אותו לפי המטריקה <strong>Normalized RU Consumption</strong>, שעומדת על 100% עבור <code>PartitionKeyRangeId</code> אחד. זה גם מסביר למה הכפלת הקיבולת לא עזרה: רוב ה-RU/s החדשים הלכו ל-partitions שלא היה להם מה לעשות. DynamoDB מספר את אותו סיפור בשיעור <a href="#/lesson/db-wide-column-kv">DynamoDB ו-Cassandra בפועל</a>, והפתרונות הכלליים נמצאים בשיעור <a href="#/lesson/sd-counters-and-hot-keys">Hot Keys</a>.</p>
<p>מפתח טוב עובר ארבע בדיקות:</p>
<ul>
<li><strong>Cardinality גבוה.</strong> יש לו הרבה ערכים שונים (משתמשים, מכשירים, הזמנות), בניגוד ל-<code>/country</code> או ל-<code>/status</code>.</li>
<li><strong>עומס אחיד.</strong> אף ערך לא לוקח חלק גדול מהקריאות או מהכתיבות.</li>
<li><strong>הוא נמצא בפילטר של השאילתה הכי חמה.</strong> כך השאילתה הולכת ל-partition אחד, ולא עושה fan-out לכולם.</li>
<li><strong>כל ערך נכנס ב-20 GB, לתמיד.</strong> tenant ענק אחד תחת <code>/tenantId</code> מגיע למגבלה של ה-logical partition, והכתיבות שלו נכשלות.</li>
</ul>
<p>ומה אם כבר בחרת לא טוב? את המפתח של container קיים אי אפשר לשנות. מעתיקים את הדאטה ל-container חדש, עם container copy jobs או עם ה-change feed. אלה התכנונים שכדאי לשקול בשביל החדש:</p>
<ul>
<li><strong>מפתח סינתטי.</strong> שלב שדות (<code>tenantId_yyyyMM</code>) או הוסף סיומת (<code>deviceId-0..9</code>) כדי לפזר את הכתיבות. המחיר הוא שהקריאות עושות fan-out לכל הסיומות.</li>
<li><strong>Hierarchical partition keys</strong> (ב-API של NoSQL). עד 3 רמות, למשל <code>/tenantId</code>, <code>/userId</code>, <code>/sessionId</code>. ה-logical partition האמיתי הוא הנתיב המלא, ולכן tenant גדול יכול לעבור את ה-20 GB, ועדיין שאילתה לפי <code>tenantId</code> בלבד הולכת רק ל-partitions של אותו tenant. זה הפתרון המומלץ לאפליקציות multi-tenant שבהן חלק מה-tenants ענקיים.</li>
<li><strong>מודל שהולך אחרי הגישה.</strong> הטמע יחד את מה שקוראים יחד, ושמור על items קטנים. לנתיב גישה שני, שכפל את הדאטה ל-container שני עם מפתח אחר, שמסונכרן דרך ה-change feed.</li>
</ul>
<p>להזמנות שלנו, <code>/customerId</code> עובר את כל ארבע הבדיקות. התאוריה הכללית נמצאת בשיעורים <a href="#/lesson/db-sharding">Partitioning ו-Sharding</a> ו-<a href="#/lesson/db-partitioning">Table Partitioning (מול Sharding)</a>.</p>
<p>עד כאן חילקנו את הדאטה. Cosmos גם מעתיק אותו, ואז שני קוראים יכולים לראות שני ערכים שונים.</p>`
      }
    },
    {
      h: { en: "How fresh is a read? Consistency and several regions", he: "כמה טרייה הקריאה? Consistency וכמה regions" },
      body: {
        en: `<p>Many databases give you two choices, "fresh" or "maybe old". Cosmos gives you five. You set a default on the account, and each request may ask for a weaker level. Within a region, every write goes to a local majority (3 of 4 replicas) at all levels except Strong, which waits for every region.</p>
<p>Read the table from top to bottom, and see how you give up a little freshness each time and get something back for it:</p>
<table><tr><th>Level</th><th>Guarantee</th><th>Cost / trade-off</th></tr>
<tr><td><strong>Strong</strong></td><td>Linearizable: every read sees the latest committed write</td><td>Reads 2x RU; multi-region write latency ≈ 2 × RTT between farthest regions + 10 ms; not allowed with multi-region writes; blocked by default for regions over 8,000 km apart</td></tr>
<tr><td><strong>Bounded staleness</strong></td><td>Reads lag by at most K versions or T time (multi-region minimum: 100,000 writes or 300 s)</td><td>Reads 2x RU; if a region lags past the bound, writes are throttled</td></tr>
<tr><td><strong>Session</strong> (default)</td><td>Read-your-writes and monotonic reads within a session token</td><td>Single-replica reads, eventual-like latency; the most widely used level</td></tr>
<tr><td><strong>Consistent prefix</strong></td><td>Never see writes out of order (transactional batches appear together)</td><td>Single-replica reads</td></tr>
<tr><td><strong>Eventual</strong></td><td>No ordering guarantee; may read older than you read before</td><td>Cheapest; fine for counters, likes, view counts</td></tr></table>
<p>Most apps should stay on Session, the default. A customer who placed an order sees it immediately, and nobody notices if another customer sees it a moment later. But Session works only if the client keeps its <strong>session token</strong>. A new SDK client, or a request that reaches another instance of your app, reads like Eventual unless you pass the token along.</p>
<p>The theory behind this ladder is in <a href="#/lesson/db-cap">CAP, PACELC &amp; Consistency</a> and in <a href="#/lesson/pr-cap-pacelc">choosing per feature</a>.</p>
<p>The levels matter more once you have several regions, and there are two ways to work with them. With a <strong>single write region</strong> plus read regions, reads are local everywhere and writes go to one place. Enable service-managed failover with a priority list. If the write region is lost, the RPO is under 15 minutes with Session or weaker, and 0 with Strong.</p>
<p>With <strong>multi-region writes</strong>, every region accepts writes. You get the lowest write latency and a 99.999% availability SLA, and in return you get <strong>conflicts</strong>, when two regions change the same item. There are three ways to resolve them:</p>
<ul>
<li><strong>Last writer wins</strong>, by <code>_ts</code> (the default) or by a numeric path of your own, such as <code>/version</code>.</li>
<li>A <strong>custom</strong> stored procedure that merges the two versions.</li>
<li>The <em>conflicts feed</em>, where unresolved conflicts wait for your code.</li>
</ul>
<p>The best conflict is one that can't happen, so give each user or tenant a "home" region for writes.</p>
<p>Don't forget the simple case. A single-region account can use availability zones, and should: an account in one region without zones has an RPO of up to 240 minutes in a regional disaster.</p>
<p>We've made all the choices: API, throughput mode, key and consistency. Let's type them.</p>`,
        he: `<p>הרבה בסיסי נתונים נותנים שתי אפשרויות, "טרי" או "אולי ישן". Cosmos נותן חמש. קובעים ברירת מחדל ל-account, וכל בקשה יכולה לבקש רמה חלשה יותר. בתוך region כל כתיבה הולכת לרוב מקומי (3 מתוך 4 replicas) בכל הרמות, חוץ מ-Strong שמחכה לכל ה-regions.</p>
<p>קרא את הטבלה מלמעלה למטה, וראה איך בכל שורה מוותרים על קצת טריות ומקבלים משהו בתמורה:</p>
<table><tr><th>רמה</th><th>הבטחה</th><th>עלות ו-trade-off</th></tr>
<tr><td><strong>Strong</strong></td><td>Linearizable: כל קריאה רואה את הכתיבה האחרונה שאושרה</td><td>קריאות עולות פי 2 ב-RU. ב-multi-region ה-latency של כתיבה הוא בערך פעמיים ה-RTT בין ה-regions הרחוקים ביותר ועוד 10 ms. אסור עם multi-region writes, וחסום כברירת מחדל ל-regions במרחק של יותר מ-8,000 ק"מ</td></tr>
<tr><td><strong>Bounded staleness</strong></td><td>הקריאות מפגרות לכל היותר ב-K גרסאות או בזמן T (מינימום ב-multi-region: 100,000 כתיבות או 300 שניות)</td><td>קריאות עולות פי 2 ב-RU. אם region מפגר מעבר לגבול, הכתיבות מקבלות throttling</td></tr>
<tr><td><strong>Session</strong> (ברירת מחדל)</td><td>Read-your-writes וקריאות מונוטוניות בתוך session token</td><td>קריאות מ-replica אחד, latency כמו eventual. הרמה הנפוצה ביותר</td></tr>
<tr><td><strong>Consistent prefix</strong></td><td>אף פעם לא רואים כתיבות בסדר הפוך (transactional batches מופיעים ביחד)</td><td>קריאות מ-replica אחד</td></tr>
<tr><td><strong>Eventual</strong></td><td>אין הבטחת סדר. אפשר לקרוא ערך ישן יותר ממה שכבר קראת</td><td>הכי זול. מתאים למונים, לייקים וספירת צפיות</td></tr></table>
<p>רוב האפליקציות צריכות להישאר על Session, ברירת המחדל. לקוח שביצע הזמנה רואה אותה מיד, ואף אחד לא שם לב אם לקוח אחר רואה אותה רגע אחר כך. אבל Session עובד רק אם ה-client שומר את ה-<strong>session token</strong> שלו. client חדש של ה-SDK, או בקשה שמגיעה ל-instance אחר של האפליקציה, קוראים כמו Eventual, אלא אם מעבירים את ה-token הלאה.</p>
<p>התאוריה מאחורי הסולם הזה נמצאת בשיעור <a href="#/lesson/db-cap">CAP, PACELC ו-Consistency</a> ובשיעור <a href="#/lesson/pr-cap-pacelc">בחירה לפי פיצ'ר</a>.</p>
<p>הרמות חשובות יותר כשיש כמה regions, ויש שתי דרכים לעבוד איתם. עם <strong>region כתיבה אחד</strong> ועוד regions לקריאה, הקריאות מקומיות בכל מקום והכתיבות הולכות למקום אחד. הפעל service-managed failover עם רשימת עדיפויות. אם מאבדים את region הכתיבה, ה-RPO הוא פחות מ-15 דקות עם Session או עם רמה חלשה ממנו, ו-0 עם Strong.</p>
<p>עם <strong>multi-region writes</strong>, כל region מקבל כתיבות. מקבלים את ה-latency הנמוך ביותר לכתיבה ו-SLA זמינות של 99.999%, ובתמורה מקבלים <strong>קונפליקטים</strong>, כששני regions משנים את אותו item. יש שלוש דרכים לפתור אותם:</p>
<ul>
<li><strong>Last writer wins</strong>, לפי <code>_ts</code> (ברירת המחדל) או לפי נתיב מספרי משלך, כמו <code>/version</code>.</li>
<li>stored procedure <strong>מותאם</strong> שממזג את שתי הגרסאות.</li>
<li>ה-<em>conflicts feed</em>, שבו קונפליקטים שלא נפתרו מחכים לקוד שלך.</li>
</ul>
<p>הקונפליקט הכי טוב הוא זה שלא יכול לקרות, ולכן תן לכל משתמש או tenant region "בית" לכתיבות.</p>
<p>אל תשכח את המקרה הפשוט. account ב-region אחד יכול להשתמש ב-availability zones, וגם כדאי לו: account ב-region אחד בלי zones יכול להגיע ל-RPO של עד 240 דקות באסון אזורי.</p>
<p>עשינו את כל הבחירות: API, מצב throughput, מפתח ו-consistency. עכשיו נקליד אותן.</p>`
      }
    },
    {
      h: { en: "Creating it, and watching what one read costs", he: "מקימים אותו, ורואים כמה עולה קריאה אחת" },
      body: {
        en: `<p>The commands follow the order of our decisions: the account with two regions and Session, then the container with its key, and finally the permission for the app. Look for <code>/customerId</code> and for <code>--max-throughput</code>:</p>
<pre>az cosmosdb create -g rg-data -n cosmos-orders-prod \\
  --kind GlobalDocumentDB --default-consistency-level Session \\
  --locations regionName=westeurope failoverPriority=0 isZoneRedundant=true \\
  --locations regionName=northeurope failoverPriority=1 isZoneRedundant=true \\
  --enable-automatic-failover true --disable-local-auth true

az cosmosdb sql database create -g rg-data -a cosmos-orders-prod -n shop
az cosmosdb sql container create -g rg-data -a cosmos-orders-prod -d shop -n orders \\
  --partition-key-path /customerId --max-throughput 4000 --ttl -1

# data-plane RBAC (Cosmos has its own role system; 000...002 = Built-in Data Contributor)
az cosmosdb sql role assignment create -g rg-data -a cosmos-orders-prod \\
  --role-definition-id 00000000-0000-0000-0000-000000000002 \\
  --principal-id $APP_MI_PRINCIPAL_ID --scope "/"</pre>
<p>The account is NoSQL (<code>GlobalDocumentDB</code>), zone-redundant in both regions, and the container is on autoscale with a maximum of 4,000 RU/s. The last command may surprise you: Cosmos has its own role system for data, separate from the usual Azure roles, and the id that ends in 2 is the Built-in Data Contributor.</p>
<p>The next sample is <strong>Bicep</strong>, for an events container of a multi-tenant app. It shows two things that the CLI commands didn't, a hierarchical key and a trimmed indexing policy:</p>
<pre>resource orders 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: shopDb
  name: 'events'
  properties: {
    resource: {
      id: 'events'
      partitionKey: { paths: [ '/tenantId', '/userId' ], kind: 'MultiHash', version: 2 }
      defaultTtl: 2592000            // 30 days
      indexingPolicy: {
        indexingMode: 'consistent'
        includedPaths: [ { path: '/type/?' }, { path: '/createdAt/?' } ]
        excludedPaths: [ { path: '/*' } ]
      }
    }
    options: { autoscaleSettings: { maxThroughput: 4000 } }
  }
}</pre>
<p>The policy excludes everything (<code>/*</code>) and includes only two paths, the ones we filter on. Each event also disappears after 30 days. We'll see in the next section how much these few lines save.</p>
<p>Now read some data with <strong>Python</strong>. The program does a point read and then a query, and prints the cost of the first:</p>
<pre>from azure.identity import DefaultAzureCredential
from azure.cosmos import CosmosClient

client = CosmosClient("https://cosmos-orders-prod.documents.azure.com", DefaultAzureCredential())
orders = client.get_database_client("shop").get_container_client("orders")

order = orders.read_item(item="ord-1001", partition_key="cust-42")          # ~1 RU for 1 KB
print(orders.client_connection.last_response_headers["x-ms-request-charge"])

recent = orders.query_items(
    "SELECT * FROM c WHERE c.customerId = @c AND c.createdAt &gt; @t",
    parameters=[{"name": "@c", "value": "cust-42"}, {"name": "@t", "value": "2026-12-01"}],
    partition_key="cust-42")                                                 # single-partition query
for o in recent: print(o["id"])</pre>
<p>The point read knows both the <code>id</code> and the partition key, so Cosmos goes straight to the item and charges about 1 RU for 1 KB. The query needs a search, but thanks to <code>partition_key="cust-42"</code> the search stays inside one partition. Remove that argument, and with a filter that has no <code>customerId</code> the same call would visit them all.</p>
<p>A few words on <strong>security</strong>. With <code>disableLocalAuth</code> the account keys stop working, and access goes through Entra ID and the Cosmos <em>data-plane</em> roles (Built-in Data Reader or Contributor), scoped to the account, a database or a container. Add a private endpoint (sub-resource <code>Sql</code>, zone <code>privatelink.documents.azure.com</code>) and disable public network access. Use a CMK from Key Vault if it's required. For backup, prefer continuous backup with point-in-time restore (7 or 30 days) over periodic backups.</p>
<p>The container works. What will happen to it, and to the invoice, over the next year?</p>`,
        he: `<p>הפקודות הולכות לפי סדר ההחלטות שלנו: ה-account עם שני regions ועם Session, אחר כך ה-container עם המפתח שלו, ולבסוף ההרשאה לאפליקציה. חפש את <code>/customerId</code> ואת <code>--max-throughput</code>:</p>
<pre>az cosmosdb create -g rg-data -n cosmos-orders-prod \\
  --kind GlobalDocumentDB --default-consistency-level Session \\
  --locations regionName=westeurope failoverPriority=0 isZoneRedundant=true \\
  --locations regionName=northeurope failoverPriority=1 isZoneRedundant=true \\
  --enable-automatic-failover true --disable-local-auth true

az cosmosdb sql database create -g rg-data -a cosmos-orders-prod -n shop
az cosmosdb sql container create -g rg-data -a cosmos-orders-prod -d shop -n orders \\
  --partition-key-path /customerId --max-throughput 4000 --ttl -1

# data-plane RBAC (Cosmos has its own role system; 000...002 = Built-in Data Contributor)
az cosmosdb sql role assignment create -g rg-data -a cosmos-orders-prod \\
  --role-definition-id 00000000-0000-0000-0000-000000000002 \\
  --principal-id $APP_MI_PRINCIPAL_ID --scope "/"</pre>
<p>ה-account הוא מסוג NoSQL (<code>GlobalDocumentDB</code>), הוא zone-redundant בשני ה-regions, וה-container עובד ב-autoscale עם מקסימום של 4,000 RU/s. הפקודה האחרונה אולי תפתיע אותך: ל-Cosmos יש מערכת תפקידים משלו לדאטה, נפרדת מהתפקידים הרגילים של Azure, וה-id שמסתיים ב-2 הוא Built-in Data Contributor.</p>
<p>הדוגמה הבאה היא ב-<strong>Bicep</strong>, ל-container של אירועים באפליקציית multi-tenant. היא מראה שני דברים שלא היו בפקודות ה-CLI, מפתח היררכי ו-indexing policy מקוצצת:</p>
<pre>resource orders 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: shopDb
  name: 'events'
  properties: {
    resource: {
      id: 'events'
      partitionKey: { paths: [ '/tenantId', '/userId' ], kind: 'MultiHash', version: 2 }
      defaultTtl: 2592000            // 30 days
      indexingPolicy: {
        indexingMode: 'consistent'
        includedPaths: [ { path: '/type/?' }, { path: '/createdAt/?' } ]
        excludedPaths: [ { path: '/*' } ]
      }
    }
    options: { autoscaleSettings: { maxThroughput: 4000 } }
  }
}</pre>
<p>ה-policy מוציאה הכול (<code>/*</code>) ומכניסה רק שני נתיבים, אלה שמסננים לפיהם. כל אירוע גם נעלם אחרי 30 ימים. בחלק הבא נראה כמה השורות האלה חוסכות.</p>
<p>עכשיו נקרא דאטה עם <strong>Python</strong>. התוכנית עושה קריאת point ואחריה שאילתה, ומדפיסה את העלות של הראשונה:</p>
<pre>from azure.identity import DefaultAzureCredential
from azure.cosmos import CosmosClient

client = CosmosClient("https://cosmos-orders-prod.documents.azure.com", DefaultAzureCredential())
orders = client.get_database_client("shop").get_container_client("orders")

order = orders.read_item(item="ord-1001", partition_key="cust-42")          # ~1 RU for 1 KB
print(orders.client_connection.last_response_headers["x-ms-request-charge"])

recent = orders.query_items(
    "SELECT * FROM c WHERE c.customerId = @c AND c.createdAt &gt; @t",
    parameters=[{"name": "@c", "value": "cust-42"}, {"name": "@t", "value": "2026-12-01"}],
    partition_key="cust-42")                                                 # single-partition query
for o in recent: print(o["id"])</pre>
<p>קריאת ה-point מכירה גם את ה-<code>id</code> וגם את ה-partition key, ולכן Cosmos הולך ישר ל-item וגובה בערך 1 RU על 1 KB. השאילתה צריכה לחפש, אבל בזכות <code>partition_key="cust-42"</code> החיפוש נשאר בתוך partition אחד. הסר את הארגומנט הזה, ועם פילטר שאין בו <code>customerId</code> אותה קריאה תבקר בכולם.</p>
<p>כמה מילים על <strong>אבטחה</strong>. עם <code>disableLocalAuth</code> מפתחות ה-account מפסיקים לעבוד, והגישה עוברת דרך Entra ID ודרך תפקידי ה-<em>data-plane</em> של Cosmos (Built-in Data Reader או Contributor), ברמת account, database או container. הוסף private endpoint (ה-sub-resource הוא <code>Sql</code> וה-zone הוא <code>privatelink.documents.azure.com</code>) וכבה את הגישה מהרשת הציבורית. אם נדרש CMK, קח אותו מ-Key Vault. לגיבוי, העדף continuous backup עם point-in-time restore (7 או 30 ימים) על פני גיבויים תקופתיים.</p>
<p>ה-container עובד. מה יקרה לו, ולחשבונית, בשנה הקרובה?</p>`
      }
    },
    {
      h: { en: "A year later: change feed, indexes, 429s and the surprise bill", he: "שנה אחר כך: change feed, אינדקסים, שגיאות 429 והחשבון המפתיע" },
      body: {
        en: `<p>Sooner or later other systems will want your data. The <strong>change feed</strong> is a persistent log of inserts and updates in a container, ordered per partition key. (Deletes appear only in the "all versions and deletes" mode, or if you mark them with a soft-delete flag + TTL.) You read it with the change feed processor or an Azure Functions trigger, and a lease container tracks the progress.</p>
<p>With it you can build materialized views, keep a second container with a different partition key, or push to search or to Event Hubs. It's the Cosmos way to do the outbox/CDC patterns from <a href="#/lesson/staff-exactly-once">Exactly-Once in Practice</a>.</p>
<p>Two settings keep the running cost down. The first is the <strong>indexing policy</strong>. By default <em>every property is indexed</em>, which makes ad-hoc queries cheap and writes expensive. Exclude <code>/*</code>, include only the paths you filter or sort on, and add <strong>composite indexes</strong> for <code>ORDER BY a, b</code> and for multi-field filters. On write-heavy containers this alone often cuts the write RUs by half. Changing the policy starts a background re-index that uses spare RUs.</p>
<p>The second is <strong>TTL</strong>. Set <code>defaultTtl</code> on the container (<code>-1</code> = on, with no default expiry; N seconds = expire) and override it with <code>ttl</code> per item. Expired items are deleted in the background with leftover RUs, so it's free in RU terms. It's ideal for sessions, events and telemetry.</p>
<p>And then there is the error we started with. <code>429 Too Many Requests</code> (substatus 3200) means that a partition used its RU budget for this second. The SDK retries on its own, by default 9 times and up to 30 s, following <code>x-ms-retry-after-ms</code>. A few percent of 429s is normal, and cheaper than overprovisioning. A steady stream means either too few RU/s or a hot partition, so check Normalized RU Consumption per partition key range before you buy more.</p>
<p>There is also a 429 that no amount of RU/s fixes. Creating a new <code>CosmosClient</code> per request hammers the account's <strong>metadata</strong> budget, which is 240 RU/s. Use one singleton client per process.</p>
<p>The bill has its own classic surprises:</p>
<ul>
<li><strong>RUs are billed per region.</strong> 10,000 RU/s across 3 regions is 30,000 RU/s on the invoice, and multi-region writes cost more per RU.</li>
<li><strong>Scaling up for a one-off import and forgetting.</strong> The minimum RU/s becomes the highest value ever set divided by 100 (manual) or by 10 (autoscale). An import at 500,000 RU/s leaves a floor of 5,000 RU/s.</li>
<li><strong>Autoscale with a huge Tmax</strong> "just in case": you pay at least 10% of Tmax every hour, around the clock.</li>
<li><strong>Cross-partition queries and SELECT *</strong> in a hot loop on default indexing: thousands of RU per call.</li>
<li><strong>A database or a container per tenant.</strong> Each has its own minimum of 400 RU/s, and the cap of 500 containers stops you anyway. Use a partition key per tenant, or an account per tenant.</li>
</ul>
<p>To catch these early, alert on <code>TotalRequests</code> with status 429 (as a ratio, not a count), on the maximum of <code>NormalizedRUConsumption</code> per partition, and on the p99 of <code>ServerSideLatency</code>. Watch <code>DataUsage</code> for logical keys that approach 20 GB, <code>ReplicationLatency</code> between regions, and the trend of RUs and cost per container.</p>
<p>If you've worked with DynamoDB, you've recognised most of this. The last section shows where the two really differ.</p>`,
        he: `<p>במוקדם או במאוחר מערכות אחרות ירצו את הדאטה שלך. ה-<strong>change feed</strong> הוא log קבוע של הוספות ועדכונים ב-container, מסודר לפי partition key. (מחיקות מופיעות רק במצב "all versions and deletes", או אם מסמנים אותן בדגל soft delete ועוד TTL.) קוראים אותו עם ה-change feed processor או עם trigger של Azure Functions, ו-container של leases עוקב אחרי ההתקדמות.</p>
<p>איתו אפשר לבנות materialized views, להחזיק container שני עם partition key אחר, או לדחוף ל-search או ל-Event Hubs. זו הדרך של Cosmos לממש את תבניות ה-outbox וה-CDC מהשיעור <a href="#/lesson/staff-exactly-once">Exactly-Once בפועל</a>.</p>
<p>שתי הגדרות שומרות על עלות נמוכה לאורך זמן. הראשונה היא ה-<strong>indexing policy</strong>. כברירת מחדל <em>כל שדה מאונדקס</em>, מה שהופך שאילתות אד-הוק לזולות וכתיבות ליקרות. הוצא את <code>/*</code>, הכנס רק את הנתיבים שאתה מסנן או ממיין לפיהם, והוסף <strong>composite indexes</strong> ל-<code>ORDER BY a, b</code> ולפילטרים על כמה שדות. ב-containers עם הרבה כתיבות זה לבד חותך פעמים רבות את ה-RU של הכתיבות בחצי. שינוי ה-policy מפעיל re-index ברקע, שמשתמש ב-RUs פנויים.</p>
<p>השנייה היא <strong>TTL</strong>. הגדר <code>defaultTtl</code> על ה-container (<code>-1</code> אומר פעיל בלי תפוגה כברירת מחדל, ו-N שניות אומר תפוגה) ודרוס אותו עם <code>ttl</code> ל-item מסוים. items שפגו נמחקים ברקע עם RUs שנשארו, ולכן זה בחינם במונחי RU. זה מושלם ל-sessions, לאירועים ולטלמטריה.</p>
<p>ואז יש את השגיאה שהתחלנו ממנה. <code>429 Too Many Requests</code> (substatus 3200) אומר ש-partition ניצל את תקציב ה-RU שלו לשנייה הזאת. ה-SDK עושה retry לבד, כברירת מחדל 9 פעמים ועד 30 שניות, לפי <code>x-ms-retry-after-ms</code>. כמה אחוזים של 429 זה נורמלי, וזול יותר מהקצאת יתר. זרם קבוע אומר או שאין מספיק RU/s או שיש partition חם, ולכן בדוק את Normalized RU Consumption לכל partition key range לפני שאתה קונה עוד.</p>
<p>יש גם 429 ששום כמות של RU/s לא תפתור. יצירה של <code>CosmosClient</code> חדש בכל בקשה מפציצה את תקציב ה-<strong>metadata</strong> של ה-account, שהוא 240 RU/s. השתמש ב-client אחד מסוג singleton לכל process.</p>
<p>לחשבון יש הפתעות קלאסיות משלו:</p>
<ul>
<li><strong>RUs מחויבים לכל region.</strong> 10,000 RU/s על 3 regions הם 30,000 RU/s בחשבונית, ו-multi-region writes עולים יותר לכל RU.</li>
<li><strong>מגדילים בשביל import חד-פעמי ושוכחים.</strong> המינימום של RU/s הופך לערך הגבוה ביותר שהוגדר אי פעם, חלקי 100 (ידני) או חלקי 10 (autoscale). import עם 500,000 RU/s משאיר רצפה של 5,000 RU/s.</li>
<li><strong>Autoscale עם Tmax ענק</strong> "ליתר ביטחון": משלמים לפחות 10% מ-Tmax כל שעה, מסביב לשעון.</li>
<li><strong>שאילתות שחוצות partitions ו-SELECT *</strong> בתוך לולאה חמה, עם indexing ברירת מחדל: אלפי RU לכל קריאה.</li>
<li><strong>Database או container לכל tenant.</strong> לכל אחד יש מינימום משלו של 400 RU/s, ותקרת ה-500 containers עוצרת אותך בכל מקרה. השתמש ב-partition key לכל tenant, או ב-account לכל tenant.</li>
</ul>
<p>כדי לתפוס את זה מוקדם, הגדר התראות על <code>TotalRequests</code> עם סטטוס 429 (כיחס, לא כמספר), על המקסימום של <code>NormalizedRUConsumption</code> לכל partition, ועל ה-p99 של <code>ServerSideLatency</code>. עקוב אחרי <code>DataUsage</code> של מפתחות לוגיים שמתקרבים ל-20 GB, אחרי <code>ReplicationLatency</code> בין regions, ואחרי מגמת ה-RU והעלות לכל container.</p>
<p>אם עבדת עם DynamoDB, זיהית את רוב הדברים האלה. החלק האחרון מראה איפה השניים באמת שונים.</p>`
      }
    },
    {
      h: { en: "Coming from DynamoDB or Firestore", he: "אם אתה מגיע מ-DynamoDB או מ-Firestore" },
      body: {
        en: `<p>The ideas are close, and the words mislead. Read the last column, where the same idea behaves differently:</p>
<table><tr><th>Cosmos DB concept</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>NoSQL API container</td><td>DynamoDB table</td><td>Firestore (Native mode)</td><td>Cosmos indexes every property by default and has SQL-like queries; DynamoDB needs GSIs/LSIs for other access paths.</td></tr>
<tr><td>Request units (RU/s)</td><td>RCU/WCU (provisioned) or on-demand request units</td><td>Firestore per-operation pricing</td><td>DynamoDB prices reads and writes separately; Cosmos uses one blended unit.</td></tr>
<tr><td>Provisioned / autoscale / serverless</td><td>Provisioned + auto scaling / on-demand</td><td>Firestore is always pay-per-operation</td><td>Similar shapes; Cosmos serverless is single-region.</td></tr>
<tr><td>Five consistency levels</td><td>Eventual or strongly consistent reads (per request)</td><td>Firestore strong; Spanner external consistency</td><td>Cosmos is the only one with the middle levels (bounded, session, prefix).</td></tr>
<tr><td>Multi-region writes</td><td>DynamoDB global tables (LWW; multi-Region strong consistency option)</td><td>Spanner multi-region; Firestore multi-region</td><td>Cosmos lets you pick LWW path or custom conflict resolution.</td></tr>
<tr><td>Change feed</td><td>DynamoDB Streams (24 h retention)</td><td>Firestore listeners, Datastream</td><td>Cosmos change feed has no retention window: it's the container itself.</td></tr>
<tr><td>Cassandra / MongoDB APIs</td><td>Keyspaces, DocumentDB (with MongoDB compatibility)</td><td>Bigtable (no CQL), MongoDB Atlas on GCP</td><td>Wire-compatible, never 100%: test your driver features.</td></tr></table>
<p>When you migrate from DynamoDB, the partition key maps directly. A sort key usually becomes part of <code>id</code>, or the second level of a hierarchical key. A GSI becomes either an indexed property (Cosmos indexes everything) or a second container fed by the change feed.</p>
<p>Measure the cost again, in RUs. A strongly consistent read of 1 KB in DynamoDB is 1 RCU. In Cosmos a point read of 1 KB is 1 RU at Session, but 2 RU at Strong. The DynamoDB side is in <a href="#/lesson/db-wide-column-kv">DynamoDB &amp; Cassandra in Practice</a>.</p>
<p>And now the sale from the beginning. The dashboard showed an average, and the errors came from one partition that held all of today's orders. More RU/s was the wrong fix. The right one is a new container with <code>/customerId</code> as its key, filled by a copy job, and an alert on the hottest partition instead of on the average.</p>
<blockquote>💡 What to remember: 1 KB, 1 RU, one partition key. Each partition gives 10,000 RU/s and each key value holds 20 GB, no matter how much you buy. Choose the key by your hottest query, before the first item is written.</blockquote>
<p>To practise the choice on other databases, go on to <a href="#/lesson/db-sharding">Partitioning &amp; Sharding</a>. For keys that are hot whatever you do, see <a href="#/lesson/sd-counters-and-hot-keys">Hot Keys</a>.</p>`,
        he: `<p>הרעיונות קרובים, והמילים מטעות. קרא את העמודה האחרונה, שבה אותו רעיון מתנהג אחרת:</p>
<table><tr><th>המושג ב-Cosmos DB</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Container של NoSQL API</td><td>טבלה ב-DynamoDB</td><td>Firestore (Native mode)</td><td>Cosmos מאנדקס כל שדה כברירת מחדל ויש לו שאילתות בסגנון SQL. DynamoDB צריך GSIs או LSIs לנתיבי גישה אחרים.</td></tr>
<tr><td>Request units (RU/s)</td><td>RCU ו-WCU (provisioned) או request units של on-demand</td><td>תמחור לכל פעולה ב-Firestore</td><td>DynamoDB מתמחר קריאות וכתיבות בנפרד. Cosmos משתמש ביחידה מאוחדת אחת.</td></tr>
<tr><td>Provisioned, autoscale, serverless</td><td>Provisioned עם auto scaling, או on-demand</td><td>Firestore תמיד משלם לפי פעולה</td><td>צורות דומות. Serverless ב-Cosmos הוא region אחד בלבד.</td></tr>
<tr><td>חמש רמות consistency</td><td>קריאות eventual או strongly consistent (לכל בקשה)</td><td>Firestore הוא strong, ו-Spanner נותן external consistency</td><td>Cosmos הוא היחיד עם רמות הביניים (bounded, session, prefix).</td></tr>
<tr><td>Multi-region writes</td><td>DynamoDB global tables (LWW, ויש אפשרות ל-strong consistency בין regions)</td><td>Spanner multi-region, Firestore multi-region</td><td>ב-Cosmos בוחרים נתיב ל-LWW או פתרון קונפליקטים מותאם.</td></tr>
<tr><td>Change feed</td><td>DynamoDB Streams (retention של 24 שעות)</td><td>Listeners של Firestore, Datastream</td><td>ל-change feed של Cosmos אין חלון retention: הוא ה-container עצמו.</td></tr>
<tr><td>APIs של Cassandra ו-MongoDB</td><td>Keyspaces, DocumentDB (עם תאימות ל-MongoDB)</td><td>Bigtable (בלי CQL), MongoDB Atlas על GCP</td><td>תואם בפרוטוקול, אף פעם לא ב-100%: בודקים את היכולות של ה-driver שלך.</td></tr></table>
<p>כשעושים מיגרציה מ-DynamoDB, ה-partition key עובר ישירות. ה-sort key הופך בדרך כלל לחלק מה-<code>id</code>, או לרמה השנייה ב-hierarchical key. GSI הופך לשדה מאונדקס (Cosmos מאנדקס הכול) או ל-container שני שמוזן מה-change feed.</p>
<p>מדוד מחדש את העלות, ב-RUs. קריאה strongly consistent של 1 KB ב-DynamoDB היא 1 RCU. ב-Cosmos, קריאת point של 1 KB היא 1 RU ב-Session, אבל 2 RU ב-Strong. הצד של DynamoDB נמצא בשיעור <a href="#/lesson/db-wide-column-kv">DynamoDB ו-Cassandra בפועל</a>.</p>
<p>ועכשיו יום המבצעים מההתחלה. ה-dashboard הראה ממוצע, והשגיאות הגיעו מ-partition אחד שהחזיק את כל ההזמנות של היום. עוד RU/s היו התיקון הלא נכון. התיקון הנכון הוא container חדש עם <code>/customerId</code> כמפתח, שמתמלא ב-copy job, והתראה על ה-partition החם ביותר במקום על הממוצע.</p>
<blockquote>💡 מה לזכור: 1 KB, 1 RU, ו-partition key אחד. כל partition נותן 10,000 RU/s וכל ערך של המפתח מחזיק 20 GB, לא משנה כמה תקנה. בחר את המפתח לפי השאילתה הכי חמה, לפני שנכתב ה-item הראשון.</blockquote>
<p>כדי לתרגל את הבחירה בבסיסי נתונים אחרים, המשך אל <a href="#/lesson/db-sharding">Partitioning ו-Sharding</a>. למפתחות שחמים לא משנה מה תעשה, קרא את <a href="#/lesson/sd-counters-and-hot-keys">Hot Keys</a>.</p>`
      }
    }
  ],
  diagram: `  account (API, regions, consistency)
    └─ database
        └─ container  pk=/tenantId,/userId   provisioned 30,000 RU/s
             ├─ physical P0  10,000 RU/s  [ t1/u1  t1/u2  t7/u9 ... ]   each logical pk <= 20 GB
             ├─ physical P1  10,000 RU/s  [ t2/*   t3/* ...         ]
             └─ physical P2  10,000 RU/s  [ HOT t9/u1 -> 429 at 100% ]   account avg: 35%

  1 KB point read = 1 RU | Strong/Bounded read = 2x | write ~5-10 RU | cross-partition query = 100s+`,
  handsOn: [
    { cmd: "az cosmosdb sql container create -g rg-data -a cosmos-orders-prod -d shop -n orders --partition-key-path /customerId --max-throughput 4000 --ttl -1", what: { en: "Create a container with an autoscale max of 4,000 RU/s (it idles at 400 RU/s billing) and TTL turned on with no default expiry.", he: "יוצר container עם מקסימום autoscale של 4,000 RU/s (במנוחה הוא מחויב על 400 RU/s) ועם TTL פעיל בלי תפוגה כברירת מחדל." } },
    { cmd: "az cosmosdb sql container throughput show -g rg-data -a cosmos-orders-prod -d shop -n orders --query \"resource.{rus:throughput, autoscaleMax:autoscaleSettings.maxThroughput, minimum:minimumThroughput}\"", what: { en: "Show current RU/s, the autoscale max and the minimum you can scale down to. A surprisingly high minimum means someone scaled way up once.", he: "מציג את ה-RU/s הנוכחי, את מקסימום ה-autoscale ואת המינימום שאפשר לרדת אליו. מינימום גבוה בהפתעה אומר שמישהו הגדיל מאוד פעם אחת." } },
    { cmd: "az monitor metrics list --resource $COSMOS_ID --metric NormalizedRUConsumption --aggregation Maximum --interval PT5M --filter \"PartitionKeyRangeId eq '*'\"", what: { en: "Per-partition RU saturation: one range at 100% while others are low is a hot partition, not a capacity problem.", he: "רוויית RU לכל partition: טווח אחד ב-100% כשהאחרים נמוכים הוא partition חם, לא בעיית קיבולת." } },
    { cmd: "az cosmosdb update -g rg-data -n cosmos-orders-prod --disable-local-auth true --public-network-access Disabled", what: { en: "Turn off key-based auth and public access on an existing account. Check first that every client uses Entra ID and the private endpoint.", he: "מכבה הזדהות עם מפתחות וגישה ציבורית ב-account קיים. בודקים קודם שכל ה-clients עובדים עם Entra ID ועם ה-private endpoint." } },
    { cmd: "az cosmosdb sql container update -g rg-data -a cosmos-orders-prod -d shop -n orders --idx @indexing.json", what: { en: "Apply a trimmed indexing policy (exclude /*, include only the filtered paths, add composite indexes). Watch the write RU charge drop once re-indexing finishes.", he: "מחיל indexing policy מקוצצת (מוציאים את /*, מכניסים רק את הנתיבים שמסננים לפיהם, ומוסיפים composite indexes). אחרי שה-re-index נגמר רואים את עלות ה-RU של כתיבה יורדת." } }
  ],
  mnemonic: {
    en: "One KB, one RU, one partition key. 10K RU/s and 20 GB per partition; Session by default; index only what you query; one client per process.",
    he: "KB אחד, RU אחד, partition key אחד. 10K RU/s ו-20 GB לכל partition, Session כברירת מחדל, מאנדקסים רק את מה ששואלים, client אחד לכל process."
  },
  pitfalls: [
    { en: "Choosing a low-cardinality or time-based partition key (/status, /date). One value takes all the writes, one partition throttles at 10,000 RU/s and you pay for idle RU/s everywhere else. You can't change the key without copying the container.", he: "לבחור partition key עם cardinality נמוך או מבוסס זמן (/status, /date). ערך אחד מקבל את כל הכתיבות, partition אחד נחנק ב-10,000 RU/s, ומשלמים על RU/s שלא בשימוש בכל השאר. אי אפשר לשנות את המפתח בלי להעתיק את ה-container." },
    { en: "Creating a new CosmosClient per request (common in Functions). It re-fetches metadata and keys, hits the account's 240 RU/s metadata budget, adds latency and causes 429s that more RU/s won't fix.", he: "ליצור CosmosClient חדש בכל בקשה (נפוץ ב-Functions). הוא מושך מחדש metadata ומפתחות, מגיע לתקציב ה-metadata של ה-account שהוא 240 RU/s, מוסיף latency וגורם ל-429 שעוד RU/s לא יפתרו." },
    { en: "Setting Strong consistency 'to be safe': reads cost 2x, multi-region writes become impossible and write latency jumps to 2x the inter-region RTT. Session gives read-your-writes for a user, which is what most apps actually need.", he: "להגדיר Strong consistency 'ליתר ביטחון': קריאות עולות פי 2, multi-region writes הופכים לבלתי אפשריים, וה-latency של כתיבה קופץ לפעמיים ה-RTT בין ה-regions. Session נותן read-your-writes למשתמש, וזה מה שרוב האפליקציות באמת צריכות." },
    { en: "Leaving the default 'index everything' policy on a write-heavy container with large documents. Every write pays for indexing every property. Exclude /* and include only what you query.", he: "להשאיר את ה-policy ברירת המחדל של 'לאנדקס הכל' על container עם הרבה כתיבות ומסמכים גדולים. כל כתיבה משלמת על אינדוקס של כל שדה. מוציאים את /* ומכניסים רק את מה ששואלים." }
  ],
  interview: [
    {
      q: { en: "A container is provisioned at 50,000 RU/s, the portal shows 30% average utilization, yet clients see lots of 429s. Walk through your diagnosis.", he: "Container מוקצה עם 50,000 RU/s, ה-portal מראה ניצולת ממוצעת של 30%, ובכל זאת ה-clients מקבלים הרבה 429. תעבור על האבחון שלך." },
      a: { en: "Average utilization hides per-partition saturation. 50,000 RU/s over, say, 5 physical partitions is 10,000 each. Check NormalizedRUConsumption by PartitionKeyRangeId: one range at 100% means a hot logical key. Then check the diagnostics logs (PartitionKeyRUConsumption) for the top keys. Also rule out metadata 429s from per-request clients and expensive cross-partition queries. Fixes: a better or hierarchical partition key, a synthetic suffix for the hot key, caching hot reads, or moving the hot workload to its own container. Adding RU/s is the last resort, because it only grows the hot partition's share by a fraction.", he: "ניצולת ממוצעת מסתירה רוויה ברמת partition. 50,000 RU/s על, נניח, 5 physical partitions הם 10,000 לכל אחד. בודקים NormalizedRUConsumption לפי PartitionKeyRangeId: טווח אחד ב-100% אומר מפתח לוגי חם. אחר כך בודקים בלוגים של diagnostics (PartitionKeyRUConsumption) מה המפתחות המובילים. פוסלים גם 429 של metadata מ-clients שנוצרים בכל בקשה, ושאילתות יקרות שחוצות partitions. פתרונות: partition key טוב יותר או היררכי, סיומת סינתטית למפתח החם, cache לקריאות חמות, או העברת העומס החם ל-container משלו. הוספת RU/s היא המוצא האחרון, כי היא מגדילה את החלק של ה-partition החם רק בשבר." }
    },
    {
      q: { en: "Design a multi-tenant SaaS on Cosmos DB where most tenants are tiny but a few have hundreds of GB.", he: "תתכנן SaaS מסוג multi-tenant על Cosmos DB, שבו רוב ה-tenants קטנטנים אבל לכמה יש מאות GB." },
      a: { en: "One shared container with hierarchical partition keys /tenantId, /userId (or /entityId): small tenants live in one or few partitions, big tenants spread past 20 GB, and tenant-scoped queries still target only that tenant's partitions. Autoscale on the shared container. For the few enterprise tenants who need isolation, their own CMK, regions or restore, use account-per-tenant. Avoid container-per-tenant (400 RU/s minimum each, 500 containers per account). Enforce tenant isolation in the data layer (every query includes tenantId) and use the change feed for per-tenant exports.", he: "Container משותף אחד עם hierarchical partition keys בנתיב /tenantId, /userId (או /entityId): tenants קטנים יושבים ב-partition אחד או בכמה בודדים, tenants גדולים מתפרסים מעבר ל-20 GB, ושאילתות ברמת tenant עדיין פונות רק ל-partitions של אותו tenant. Autoscale על ה-container המשותף. לכמה tenants ארגוניים שצריכים בידוד, CMK משלהם, regions או restore נפרד, משתמשים ב-account לכל tenant. נמנעים מ-container לכל tenant (מינימום של 400 RU/s לכל אחד, ו-500 containers ל-account). אוכפים בידוד tenants בשכבת הדאטה (כל שאילתה כוללת tenantId), ומשתמשים ב-change feed לייצוא לכל tenant." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the RU cost of reading a 1 KB item by id and partition key at Session consistency?", he: "כמה RU עולה קריאה של item בגודל 1 KB לפי id ו-partition key ב-Session consistency?" },
      options: [
        { en: "About 5 RU", he: "בערך 5 RU" },
        { en: "2 RU", he: "2 RU" },
        { en: "10 RU", he: "10 RU" },
        { en: "1 RU", he: "1 RU" }
      ],
      answer: 3,
      explain: { en: "A 1 KB point read is the definition of 1 RU. At Strong or Bounded staleness it would be 2 RU because two replicas are read.", he: "קריאת point של 1 KB היא ההגדרה של 1 RU. ב-Strong או ב-Bounded staleness היא הייתה עולה 2 RU, כי קוראים משני replicas." }
    },
    {
      q: { en: "A tenant's data under /tenantId reaches 20 GB and writes for it start failing. What's the recommended long-term fix?", he: "הדאטה של tenant תחת /tenantId הגיע ל-20 GB, והכתיבות שלו מתחילות להיכשל. מה הפתרון המומלץ לטווח ארוך?" },
      options: [
        { en: "Raise the container's RU/s", he: "להעלות את ה-RU/s של ה-container" },
        { en: "Move to hierarchical partition keys such as /tenantId, /userId", he: "לעבור ל-hierarchical partition keys כמו /tenantId, /userId" },
        { en: "Switch the account to Strong consistency", he: "להעביר את ה-account ל-Strong consistency" },
        { en: "Enable TTL on the container", he: "להפעיל TTL על ה-container" }
      ],
      answer: 1,
      explain: { en: "20 GB is a per-logical-partition storage limit that RU/s doesn't change. Hierarchical keys make the full path the logical partition, so one tenant can exceed 20 GB while tenant-scoped queries stay targeted. A temporary limit increase exists but drops SLA guarantees.", he: "20 GB הוא מגבלת אחסון לכל logical partition, ו-RU/s לא משנה אותה. מפתחות היררכיים הופכים את הנתיב המלא ל-logical partition, כך ש-tenant אחד יכול לעבור 20 GB בזמן ששאילתות ברמת tenant נשארות ממוקדות. יש הגדלה זמנית של המגבלה, אבל היא מבטלת את הבטחות ה-SLA." }
    },
    {
      q: { en: "Which consistency level can't be used with multi-region writes?", he: "באיזו רמת consistency אי אפשר להשתמש עם multi-region writes?" },
      options: [
        { en: "Session", he: "Session" },
        { en: "Eventual", he: "Eventual" },
        { en: "Strong", he: "Strong" },
        { en: "Consistent prefix", he: "Consistent prefix" }
      ],
      answer: 2,
      explain: { en: "Strong needs a global majority commit; with several write regions that can't deliver RPO 0 and RTO 0 together and gives no latency benefit, so Cosmos disallows it.", he: "Strong דורש commit של רוב גלובלי. עם כמה regions לכתיבה אי אפשר לספק RPO של 0 ו-RTO של 0 ביחד, ואין שום יתרון ב-latency, ולכן Cosmos לא מאפשר את זה." }
    },
    {
      q: { en: "You temporarily scaled a manual-throughput container to 200,000 RU/s for an import. What's the lowest you can now scale it back to (ignoring storage)?", he: "הגדלת זמנית container עם throughput ידני ל-200,000 RU/s בשביל import. מה הכי נמוך שאפשר לרדת אליו עכשיו (בלי להתחשב באחסון)?" },
      options: [
        { en: "2,000 RU/s (highest ever / 100)", he: "2,000 RU/s (הגבוה ביותר אי פעם חלקי 100)" },
        { en: "400 RU/s", he: "400 RU/s" },
        { en: "20,000 RU/s (highest ever / 10)", he: "20,000 RU/s (הגבוה ביותר אי פעם חלקי 10)" },
        { en: "100,000 RU/s", he: "100,000 RU/s" }
      ],
      answer: 0,
      explain: { en: "For manual throughput the minimum is MAX(400, storage GB × 1, highest RU/s ever / 100). For autoscale the divisor is 10, which is why a big one-off spike can raise your bill floor permanently.", he: "ב-throughput ידני המינימום הוא המקסימום מבין 400, ה-GB של האחסון כפול 1, והגבוה ביותר אי פעם חלקי 100. ב-autoscale המחלק הוא 10, ובגלל זה קפיצה חד-פעמית גדולה יכולה להעלות את רצפת החשבון לתמיד." }
    }
  ],
  related: ["db-sql-vs-nosql", "db-wide-column-kv", "db-mongodb", "db-sharding", "db-cap", "pr-cap-pacelc", "db-managed-cloud", "sd-counters-and-hot-keys", "staff-exactly-once", "pr-db-landscape", "azure-key-vault"]
});
