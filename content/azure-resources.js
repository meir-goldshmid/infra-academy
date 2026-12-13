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
  analogy: {
    en: "A Storage Account is a self-storage building. The building has one street address (the account name, unique in the whole city), one alarm system and one fence (network rules and auth), and one insurance policy (redundancy: a copy in the same building, in three buildings across town, or also in another city). Inside there are different kinds of rooms: big warehouse halls for boxes (Blob), shared offices with a filing cabinet you can mount like a drive (Files), a mail slot (Queues) and a card index (Tables). Moving boxes to the basement (cool, cold, archive) is cheaper rent, but you pay every time you bring one up, and the basement has a minimum lease.",
    he: "Storage Account הוא בניין של מחסנים להשכרה. לבניין יש כתובת אחת (שם ה-account, ייחודי בכל העיר), מערכת אזעקה וגדר אחת (חוקי רשת והזדהות), ופוליסת ביטוח אחת (redundancy: עותק באותו בניין, בשלושה בניינים ברחבי העיר, או גם בעיר אחרת). בפנים יש סוגים שונים של חדרים: אולמות ענקיים לקרטונים (Blob), משרדים משותפים עם ארון תיקים שאפשר לחבר כמו כונן (Files), תיבת דואר (Queues) וכרטסת (Tables). להעביר קרטונים למרתף (cool, cold, archive) זה שכירות זולה יותר, אבל משלמים בכל פעם שמעלים קרטון למעלה, ולמרתף יש תקופת שכירות מינימלית."
  },
  sections: [
    {
      h: { en: "What it is and when to use it", he: "מה זה ומתי משתמשים בזה" },
      body: {
        en: `<p>A <strong>Storage Account</strong> is not a disk and not a bucket. It is a <em>container of services</em> that share one name, one redundancy setting, one network boundary and one set of keys. Everything you create inside inherits those settings, so the first design decision is <strong>how many accounts</strong>: split by environment, by data sensitivity and by redundancy need, not by microservice.</p>
<table><tr><th>Account kind</th><th>What it holds</th><th>Use it for</th></tr>
<tr><td><strong>Standard general-purpose v2</strong> (<code>StorageV2</code>)</td><td>Blob, Files, Queues, Tables, Data Lake Gen2</td><td>The default for almost everything. HDD-backed, all redundancy options, all access tiers.</td></tr>
<tr><td><strong>Premium block blobs</strong> (<code>BlockBlobStorage</code>)</td><td>Block and append blobs only</td><td>Low-latency, high-transaction blob workloads (IoT ingest, analytics scratch, AI training reads). LRS or ZRS only, no tiers.</td></tr>
<tr><td><strong>Premium (SSD) file shares</strong> (<code>FileStorage</code>)</td><td>Azure Files only</td><td>SMB/NFS shares for databases, lift-and-shift apps, AKS volumes that need IOPS.</td></tr>
<tr><td><strong>Premium page blobs</strong></td><td>Page blobs</td><td>Unmanaged VM disks (legacy). Use Managed Disks instead.</td></tr></table>
<p><strong>The services inside:</strong></p>
<ul>
<li><strong>Blob</strong>: object storage (block blobs for files, append blobs for logs, page blobs for disks). Endpoint <code>https://&lt;account&gt;.blob.core.windows.net</code>.</li>
<li><strong>Data Lake Storage Gen2</strong>: Blob with the <strong>hierarchical namespace</strong> (HNS) turned on. Directories become real objects, so renaming a folder is one atomic operation instead of copying millions of blobs, and you get POSIX-style ACLs. Endpoint <code>.dfs.core.windows.net</code>. Turn it on for Spark, Databricks, Synapse or Fabric data lakes; leave it off for plain app storage, because a few Blob features behave differently with HNS.</li>
<li><strong>Files</strong>: managed SMB and NFS shares you can mount from VMs, AKS or on-prem.</li>
<li><strong>Queues</strong>: simple, cheap queues (64 KB messages, no ordering, no DLQ). See <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">the Azure messaging lesson</a> for when Service Bus is the better pick.</li>
<li><strong>Tables</strong>: a key-value store keyed by <code>PartitionKey</code> + <code>RowKey</code>. Cheap, but no secondary indexes; <a href="#/lesson/azure-cosmos-db">Cosmos DB for Table</a> is the upgrade path.</li>
</ul>
<p><strong>Naming rules:</strong> the account name is <strong>3-24 characters, lowercase letters and numbers only, globally unique</strong>, because it becomes a public DNS name. Container names are 3-63 characters (lowercase letters, numbers, hyphens); blob names can be up to 1,024 characters and the <code>/</code> in them is just a character unless HNS is on.</p>
<p><strong>Pick something else when:</strong> you need a VM disk (Managed Disks), very high-performance enterprise NFS (Azure NetApp Files), a real message broker (Service Bus) or a queryable NoSQL database (Cosmos DB). The cross-cloud basics of object, block and file storage are in <a href="#/lesson/cloud-storage">Cloud Storage</a>.</p>`,
        he: `<p><strong>Storage Account</strong> הוא לא דיסק ולא bucket. הוא <em>מכולה של שירותים</em> שחולקים שם אחד, הגדרת redundancy אחת, גבול רשת אחד וסט אחד של מפתחות. כל מה שיוצרים בתוכו יורש את ההגדרות האלה, ולכן החלטת התכנון הראשונה היא <strong>כמה accounts</strong>: מפצלים לפי סביבה, לפי רגישות הדאטה ולפי דרישת ה-redundancy, ולא לפי microservice.</p>
<table><tr><th>סוג account</th><th>מה הוא מחזיק</th><th>למה משתמשים בו</th></tr>
<tr><td><strong>Standard general-purpose v2</strong> (<code>StorageV2</code>)</td><td>Blob, Files, Queues, Tables, Data Lake Gen2</td><td>ברירת המחדל כמעט לכל דבר. מבוסס HDD, כל אפשרויות ה-redundancy וכל ה-access tiers.</td></tr>
<tr><td><strong>Premium block blobs</strong> (<code>BlockBlobStorage</code>)</td><td>רק block blobs ו-append blobs</td><td>עומסי blob עם latency נמוך והרבה טרנזקציות (קליטת IoT, scratch לאנליטיקה, קריאות של אימון AI). רק LRS או ZRS, בלי tiers.</td></tr>
<tr><td><strong>Premium (SSD) file shares</strong> (<code>FileStorage</code>)</td><td>רק Azure Files</td><td>שיתופי SMB או NFS לבסיסי נתונים, לאפליקציות שעוברות כמו שהן, ול-volumes ב-AKS שצריכים IOPS.</td></tr>
<tr><td><strong>Premium page blobs</strong></td><td>Page blobs</td><td>דיסקים לא מנוהלים של VM (legacy). היום משתמשים ב-Managed Disks.</td></tr></table>
<p><strong>השירותים שבפנים:</strong></p>
<ul>
<li><strong>Blob</strong>: אחסון אובייקטים (block blobs לקבצים, append blobs ללוגים, page blobs לדיסקים). ה-endpoint הוא <code>https://&lt;account&gt;.blob.core.windows.net</code>.</li>
<li><strong>Data Lake Storage Gen2</strong>: זה Blob עם <strong>hierarchical namespace</strong> (HNS) פעיל. תיקיות הופכות לאובייקטים אמיתיים, כך ששינוי שם של תיקייה הוא פעולה אטומית אחת במקום להעתיק מיליוני blobs, ומקבלים ACLs בסגנון POSIX. ה-endpoint הוא <code>.dfs.core.windows.net</code>. מפעילים אותו ל-data lake של Spark, Databricks, Synapse או Fabric, ומשאירים כבוי לאחסון רגיל של אפליקציה, כי כמה יכולות של Blob מתנהגות אחרת עם HNS.</li>
<li><strong>Files</strong>: שיתופי SMB ו-NFS מנוהלים שאפשר לעשות להם mount מ-VMs, מ-AKS או מה-on-prem.</li>
<li><strong>Queues</strong>: תורים פשוטים וזולים (הודעות של 64 KB, בלי סדר ובלי DLQ). מתי Service Bus עדיף מוסבר <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">בשיעור על ה-messaging של Azure</a>.</li>
<li><strong>Tables</strong>: מאגר key-value שהמפתח שלו הוא <code>PartitionKey</code> + <code>RowKey</code>. זול, אבל בלי secondary indexes. מסלול השדרוג הוא <a href="#/lesson/azure-cosmos-db">Cosmos DB for Table</a>.</li>
</ul>
<p><strong>חוקי שמות:</strong> שם ה-account הוא <strong>3 עד 24 תווים, רק אותיות קטנות ומספרים, וייחודי בכל העולם</strong>, כי הוא הופך לשם DNS ציבורי. שמות containers הם 3 עד 63 תווים (אותיות קטנות, מספרים ומקפים). שם של blob יכול להגיע ל-1,024 תווים, וה-<code>/</code> שבו הוא סתם תו, אלא אם HNS פעיל.</p>
<p><strong>בוחרים משהו אחר כש:</strong> צריך דיסק ל-VM (Managed Disks), NFS ארגוני עם ביצועים גבוהים מאוד (Azure NetApp Files), message broker אמיתי (Service Bus), או בסיס נתונים NoSQL עם שאילתות (Cosmos DB). הבסיס של object, block ו-file בכל העננים נמצא בשיעור <a href="#/lesson/cloud-storage">Cloud Storage</a>.</p>`
      }
    },
    {
      h: { en: "The core model: redundancy, tiers and the limits that matter", he: "המודל: redundancy, tiers והמגבלות שחשובות" },
      body: {
        en: `<p><strong>Redundancy</strong> is set per account and applies to every service in it:</p>
<table><tr><th>Option</th><th>Copies</th><th>Durability (per year)</th><th>Survives</th></tr>
<tr><td>LRS</td><td>3 in one datacenter</td><td>11 nines</td><td>Disk, server, rack failure</td></tr>
<tr><td>ZRS</td><td>Synchronously across 3+ availability zones</td><td>12 nines</td><td>A whole zone going down, with no failover needed</td></tr>
<tr><td>GRS / RA-GRS</td><td>LRS in primary + async LRS copy in the paired region</td><td>16 nines</td><td>Region loss, after a failover</td></tr>
<tr><td>GZRS / RA-GZRS</td><td>ZRS in primary + async LRS copy in the paired region</td><td>16 nines</td><td>Zone loss with no action, region loss after a failover</td></tr></table>
<ul>
<li><strong>RA-</strong> means you can <em>read</em> from the secondary at any time through <code>&lt;account&gt;-secondary.blob.core.windows.net</code>. Without RA, the secondary is invisible until a failover.</li>
<li><strong>Geo-replication is asynchronous.</strong> A regional disaster can lose the last minutes of writes. Geo priority replication gives block blobs an RPO of 15 minutes or less (as of 2026).</li>
<li><strong>Failover</strong> is customer-managed: a <em>planned</em> failover (primary healthy, no data loss, good for DR drills) or an <em>unplanned</em> one (primary down, accept the RPO). The DNS name moves to the secondary; your app keeps the same URL. Check the redundancy afterwards and re-enable geo-replication.</li>
</ul>
<p><strong>Access tiers</strong> (block blobs only) trade storage price for access price:</p>
<table><tr><th>Tier</th><th>Minimum days (early-deletion charge)</th><th>First byte</th><th>Notes</th></tr>
<tr><td>Hot</td><td>none</td><td>ms</td><td>Default for new GPv2 accounts</td></tr>
<tr><td>Cool</td><td>30</td><td>ms</td><td>Per-GB read charge</td></tr>
<tr><td>Cold</td><td>90</td><td>ms</td><td>Cheaper storage, pricier reads</td></tr>
<tr><td>Archive</td><td>180</td><td>hours (rehydration up to 15 h)</td><td>Offline; only on LRS, GRS, RA-GRS accounts</td></tr></table>
<p><strong>Lifecycle management</strong> policies move blobs down the tiers (or delete them) by days since creation, last modification or last access, filtered by prefix or blob index tag. A newer <em>smart tier</em> can move data between hot, cool and cold automatically. Lifecycle rules can't rehydrate from archive. The general theory and the S3 side are in <a href="#/lesson/cloud-storage-lifecycle">Object Storage at Scale</a>.</p>
<p><strong>Limits (standard accounts, as of 2026):</strong></p>
<table><tr><th>What</th><th>Limit</th></tr>
<tr><td>Account capacity, total ingress, egress, request rate</td><td>No architectural limit; talk to Microsoft above 100 PiB, 1 Tbps or 1 million transactions/s</td></tr>
<tr><td>Writes per partitioned name prefix</td><td>Up to 3,500 requests/s</td></tr>
<tr><td>Reads of one single blob</td><td>Up to 5,500 requests/s</td></tr>
<tr><td>Max block blob</td><td>About 190.7 TiB (50,000 blocks of 4,000 MiB)</td></tr>
<tr><td>Accounts per region per subscription</td><td>250 by default, up to 1,000 by self-service quota request</td></tr>
<tr><td>Private endpoints / IP rules / VNet rules per account</td><td>200 / 400 / 400</td></tr></table>
<p>Over a partition's limit you get <code>503 Server Busy</code> or <code>500 Operation Timeout</code>: back off exponentially and spread names. Older docs (and the account overview page, as of late 2026) still list default per-account caps of 5 PiB and 20,000-40,000 requests/s depending on region; the newer scalability-targets page describes per-prefix and per-blob targets instead. If you plan near those numbers, check the current quota page and talk to support.</p>`,
        he: `<p><strong>Redundancy</strong> נקבע ברמת ה-account וחל על כל השירותים שבו:</p>
<table><tr><th>אפשרות</th><th>עותקים</th><th>Durability (לשנה)</th><th>שורד</th></tr>
<tr><td>LRS</td><td>3 עותקים ב-datacenter אחד</td><td>11 תשיעיות</td><td>תקלה בדיסק, בשרת או ב-rack</td></tr>
<tr><td>ZRS</td><td>סינכרוני על פני 3 availability zones או יותר</td><td>12 תשיעיות</td><td>נפילה של zone שלם, בלי צורך ב-failover</td></tr>
<tr><td>GRS / RA-GRS</td><td>LRS ב-primary ועותק LRS אסינכרוני ב-region המשויך</td><td>16 תשיעיות</td><td>אובדן region, אחרי failover</td></tr>
<tr><td>GZRS / RA-GZRS</td><td>ZRS ב-primary ועותק LRS אסינכרוני ב-region המשויך</td><td>16 תשיעיות</td><td>אובדן zone בלי לעשות כלום, ואובדן region אחרי failover</td></tr></table>
<ul>
<li><strong>RA-</strong> אומר שאפשר <em>לקרוא</em> מה-secondary בכל רגע, דרך <code>&lt;account&gt;-secondary.blob.core.windows.net</code>. בלי RA, ה-secondary בלתי נראה עד שעושים failover.</li>
<li><strong>ה-geo-replication אסינכרוני.</strong> אסון אזורי יכול לאבד את הדקות האחרונות של כתיבות. Geo priority replication נותן ל-block blobs נקודת RPO של 15 דקות לכל היותר (נכון ל-2026).</li>
<li><strong>Failover</strong> מנוהל על ידך: failover <em>מתוכנן</em> (ה-primary תקין, בלי אובדן דאטה, מתאים לתרגילי DR) או <em>לא מתוכנן</em> (ה-primary נפל ואתה מקבל את ה-RPO). שם ה-DNS עובר ל-secondary, והאפליקציה ממשיכה עם אותו URL. אחרי זה בודקים את ה-redundancy ומפעילים מחדש geo-replication.</li>
</ul>
<p><strong>Access tiers</strong> (רק ל-block blobs) מחליפים מחיר אחסון במחיר גישה:</p>
<table><tr><th>Tier</th><th>ימים מינימליים (חיוב על מחיקה מוקדמת)</th><th>בייט ראשון</th><th>הערות</th></tr>
<tr><td>Hot</td><td>אין</td><td>ms</td><td>ברירת המחדל ב-account חדש של GPv2</td></tr>
<tr><td>Cool</td><td>30</td><td>ms</td><td>חיוב לכל GB שנקרא</td></tr>
<tr><td>Cold</td><td>90</td><td>ms</td><td>אחסון זול יותר, קריאות יקרות יותר</td></tr>
<tr><td>Archive</td><td>180</td><td>שעות (rehydration עד 15 שעות)</td><td>Offline. רק ב-accounts של LRS, GRS או RA-GRS</td></tr></table>
<p>מדיניות <strong>lifecycle management</strong> מורידה blobs במורד ה-tiers (או מוחקת אותם) לפי ימים מאז היצירה, השינוי האחרון או הגישה האחרונה, עם סינון לפי prefix או לפי blob index tag. ה-<em>smart tier</em> החדש יותר יודע להזיז דאטה בין hot, cool ו-cold לבד. חוקי lifecycle לא יודעים להחזיר דאטה מ-archive. התאוריה הכללית והצד של S3 נמצאים בשיעור <a href="#/lesson/cloud-storage-lifecycle">Object Storage בקנה מידה גדול</a>.</p>
<p><strong>מגבלות (accounts מסוג standard, נכון ל-2026):</strong></p>
<table><tr><th>מה</th><th>מגבלה</th></tr>
<tr><td>קיבולת, ingress ו-egress כוללים, קצב בקשות</td><td>אין מגבלה ארכיטקטונית. מעל 100 PiB, 1 Tbps או מיליון טרנזקציות בשנייה מדברים עם Microsoft</td></tr>
<tr><td>כתיבות לכל prefix של שמות</td><td>עד 3,500 בקשות בשנייה</td></tr>
<tr><td>קריאות של blob בודד</td><td>עד 5,500 בקשות בשנייה</td></tr>
<tr><td>Block blob מקסימלי</td><td>בערך 190.7 TiB (50,000 בלוקים של 4,000 MiB)</td></tr>
<tr><td>Accounts לכל region בכל subscription</td><td>250 כברירת מחדל, עד 1,000 בבקשת quota עצמית</td></tr>
<tr><td>Private endpoints, חוקי IP וחוקי VNet לכל account</td><td>200, 400 ו-400</td></tr></table>
<p>מי שעובר את המגבלה של partition מקבל <code>503 Server Busy</code> או <code>500 Operation Timeout</code>: עושים backoff אקספוננציאלי ומפזרים את השמות. מסמכים ישנים (וגם דף ה-overview של ה-account, נכון לסוף 2026) עדיין מציגים תקרות ברירת מחדל ל-account של 5 PiB ושל 20,000 עד 40,000 בקשות בשנייה, תלוי ב-region. דף ה-scalability targets החדש יותר מתאר במקום זה יעדים לכל prefix ולכל blob. אם מתכננים להתקרב למספרים האלה, בודקים את דף ה-quota העדכני ומדברים עם התמיכה.</p>`
      }
    },
    {
      h: { en: "Hands-on: create and use it", he: "Hands-on: יוצרים ומשתמשים" },
      body: {
        en: `<p>Create a hardened account with the CLI: zone-redundant, no shared keys, no anonymous blobs, TLS 1.2+, deny by default.</p>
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
<p>The same account in <strong>Bicep</strong>, with blob soft delete and versioning:</p>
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
<p><strong>Python</strong>: upload with a managed identity (no keys anywhere), then hand a browser a 15-minute read-only link signed by Entra ID, not by the account key:</p>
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
print(f"{url}/invoices/2026/12/inv-1001.pdf?{sas}")</pre>`,
        he: `<p>יוצרים account מוקשח עם ה-CLI: zone-redundant, בלי shared keys, בלי blobs אנונימיים, TLS 1.2 ומעלה, וחסימה כברירת מחדל.</p>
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
<p>אותו account ב-<strong>Bicep</strong>, עם soft delete ל-blobs ועם versioning:</p>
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
<p><strong>Python</strong>: מעלים קובץ עם managed identity (בלי מפתחות בשום מקום), ואז נותנים לדפדפן קישור לקריאה בלבד ל-15 דקות, שנחתם על ידי Entra ID ולא על ידי המפתח של ה-account:</p>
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
print(f"{url}/invoices/2026/12/inv-1001.pdf?{sas}")</pre>`
      }
    },
    {
      h: { en: "Security and networking", he: "אבטחה ורשת" },
      body: {
        en: `<p><strong>Three ways to authenticate, best first:</strong></p>
<ul>
<li><strong>Entra ID + RBAC</strong>: managed identities and users get <em>data-plane</em> roles such as <code>Storage Blob Data Reader</code>, <code>Storage Blob Data Contributor</code>, <code>Storage Queue Data Message Sender</code>. Every call is tied to an identity and shows up in logs. Note that <code>Owner</code> or <code>Contributor</code> on the account is control plane: it does not let you read blobs, but it <em>does</em> let you call <code>listKeys</code>, which is why keys are dangerous.</li>
<li><strong>SAS tokens</strong>: a signed URL with permissions and an expiry. A <strong>user delegation SAS</strong> is signed with a key obtained via Entra ID (valid up to 7 days, needs the <code>generateUserDelegationKey</code> action) and can be revoked by revoking the delegation keys. <em>Service</em> and <em>account</em> SAS are signed with the account key: you can't revoke one without rotating the key, which breaks every other SAS too.</li>
<li><strong>Account keys (Shared Key)</strong>: two full-power root passwords per account. Set <code>allowSharedKeyAccess=false</code> so neither the keys nor key-signed SAS work. Test first: some tools and older SDK paths still assume keys (for example parts of Azure Files over SMB and some third-party backup tools).</li>
</ul>
<p><strong>Network:</strong></p>
<ul>
<li>The account firewall starts open to the internet. Set <code>defaultAction: Deny</code>, then allow VNets, IP ranges, <em>resource instance rules</em> (a specific Synapse or Data Factory instance) or the "trusted Azure services" exception.</li>
<li><strong>Private endpoints</strong> give the account a private IP in your VNet, <em>one per sub-resource</em>: <code>blob</code>, <code>dfs</code>, <code>file</code>, <code>queue</code>, <code>table</code>, <code>web</code>. Each needs its private DNS zone (<code>privatelink.blob.core.windows.net</code> and so on), or clients still resolve the public IP and get 403. Then set <code>publicNetworkAccess: Disabled</code>. The general pattern is in <a href="#/lesson/iso-5-private-access">private access to cloud services</a>.</li>
<li><code>allowBlobPublicAccess=false</code> blocks anonymous containers at the account level, whatever someone sets on a container later.</li>
</ul>
<p><strong>Encryption:</strong> always on (AES-256) with Microsoft-managed keys. For customer-managed keys (CMK) point the account at a key in <a href="#/lesson/azure-key-vault">Key Vault</a> through a managed identity; the vault must have soft delete and purge protection. Add <em>infrastructure encryption</em> for double encryption if compliance asks.</p>
<p><strong>Protect against deletes and ransomware:</strong> blob and container <strong>soft delete</strong> (1-365 days), <strong>versioning</strong> (every overwrite keeps the old version), <strong>point-in-time restore</strong> for block blobs, <strong>immutability</strong> policies (time-based WORM retention or legal hold, at container or version level) and a <code>CanNotDelete</code> resource lock on the account itself. Remember: redundancy copies your mistakes to every replica; only these features undo them.</p>`,
        he: `<p><strong>שלוש דרכים להזדהות, מהטובה ביותר:</strong></p>
<ul>
<li><strong>Entra ID + RBAC</strong>: managed identities ומשתמשים מקבלים תפקידי <em>data-plane</em> כמו <code>Storage Blob Data Reader</code>, <code>Storage Blob Data Contributor</code>, <code>Storage Queue Data Message Sender</code>. כל קריאה קשורה לזהות ומופיעה בלוגים. שים לב: <code>Owner</code> או <code>Contributor</code> על ה-account הם control plane. הם לא מאפשרים לקרוא blobs, אבל <em>כן</em> מאפשרים לקרוא ל-<code>listKeys</code>, ובגלל זה מפתחות מסוכנים.</li>
<li><strong>SAS tokens</strong>: URL חתום עם הרשאות ותאריך תפוגה. <strong>User delegation SAS</strong> נחתם במפתח שמתקבל דרך Entra ID (תקף עד 7 ימים, דורש את הפעולה <code>generateUserDelegationKey</code>), ואפשר לבטל אותו על ידי ביטול ה-delegation keys. SAS מסוג <em>service</em> או <em>account</em> נחתם במפתח של ה-account: אי אפשר לבטל אחד כזה בלי לסובב את המפתח, וזה שובר גם את כל שאר ה-SAS.</li>
<li><strong>מפתחות account (Shared Key)</strong>: שתי סיסמאות root עם כוח מלא לכל account. מגדירים <code>allowSharedKeyAccess=false</code>, ואז לא המפתחות ולא SAS שנחתם בהם עובדים. בודקים קודם: יש כלים ונתיבים ישנים ב-SDK שעדיין מניחים מפתחות (למשל חלקים מ-Azure Files ב-SMB וכמה כלי גיבוי של צד שלישי).</li>
</ul>
<p><strong>רשת:</strong></p>
<ul>
<li>ה-firewall של ה-account מתחיל פתוח לאינטרנט. מגדירים <code>defaultAction: Deny</code>, ואז מתירים VNets, טווחי IP, <em>resource instance rules</em> (instance מסוים של Synapse או Data Factory) או את החריגה של "שירותי Azure מהימנים".</li>
<li><strong>Private endpoints</strong> נותנים ל-account כתובת IP פרטית ב-VNet שלך, <em>אחד לכל sub-resource</em>: <code>blob</code>, <code>dfs</code>, <code>file</code>, <code>queue</code>, <code>table</code>, <code>web</code>. כל אחד צריך private DNS zone משלו (<code>privatelink.blob.core.windows.net</code> וכן הלאה), אחרת ה-clients עדיין מקבלים את ה-IP הציבורי ונכשלים ב-403. אחרי זה מגדירים <code>publicNetworkAccess: Disabled</code>. התבנית הכללית מוסברת בשיעור <a href="#/lesson/iso-5-private-access">גישה פרטית לשירותי ענן</a>.</li>
<li><code>allowBlobPublicAccess=false</code> חוסם containers אנונימיים ברמת ה-account, לא משנה מה מישהו יגדיר על container בהמשך.</li>
</ul>
<p><strong>הצפנה:</strong> תמיד פעילה (AES-256) עם מפתחות שמנוהלים על ידי Microsoft. ל-customer-managed keys (CMK) מפנים את ה-account למפתח ב-<a href="#/lesson/azure-key-vault">Key Vault</a> דרך managed identity, וה-vault חייב soft delete ו-purge protection. אם ה-compliance דורש, מוסיפים <em>infrastructure encryption</em> להצפנה כפולה.</p>
<p><strong>הגנה ממחיקות ומ-ransomware:</strong> <strong>soft delete</strong> ל-blobs ול-containers (1 עד 365 ימים), <strong>versioning</strong> (כל דריסה שומרת את הגרסה הקודמת), <strong>point-in-time restore</strong> ל-block blobs, מדיניות <strong>immutability</strong> (שמירה מסוג WORM לפי זמן או legal hold, ברמת container או גרסה), ו-resource lock מסוג <code>CanNotDelete</code> על ה-account עצמו. זכור: redundancy מעתיק את הטעויות שלך לכל העותקים. רק היכולות האלה מבטלות אותן.</p>`
      }
    },
    {
      h: { en: "Scale, reliability and cost", he: "Scale, אמינות ועלות" },
      body: {
        en: `<p><strong>How it scales:</strong> blobs are spread over index partitions by <em>name</em>. Names that share a prefix (<code>logs/2026-12-13T10:00...</code>) can land in the same partition, so a burst of writes under one prefix hits that prefix's limit while the account is idle. Spread hot writes across prefixes (a short hash in front, or per-tenant prefixes), and use large blocks (over 256 KiB) for high-throughput uploads.</p>
<p><strong>Reliability recipe:</strong> ZRS for anything production in a zonal region; GZRS (or RA-GZRS if you want to read during an outage) when a regional disaster must not lose the data; run a <em>planned</em> failover as a drill, measure how long DNS takes to move, and make sure your app retries during it.</p>
<p><strong>What you pay for:</strong> capacity per GB per month (by tier and redundancy), operations per 10,000 (writes cost more than reads, and cooler tiers cost more per operation), data retrieval per GB from cool, cold and archive, early-deletion charges, geo-replication transfer per GB, and egress out of the region.</p>
<p><strong>The classic surprise bills:</strong></p>
<ul>
<li><strong>Versioning or soft delete on data that is overwritten all day.</strong> Every overwrite keeps a full copy. Add a lifecycle rule that deletes old versions after N days.</li>
<li><strong>Lifecycle to archive on billions of tiny blobs.</strong> Moving costs one write operation per blob, and archive has 180 days minimum. Pack small files (tar, Parquet) first.</li>
<li><strong>Reading cool or cold data often.</strong> The per-GB read charge can cost more than leaving it hot.</li>
<li><strong>Diagnostic logs or backups written to hot storage forever,</strong> with no expiry rule.</li>
</ul>
<p><strong>Alert on:</strong> <code>Availability</code> below target; <code>Transactions</code> split by <code>ResponseType</code> (watch <code>ServerBusyError</code> and <code>AuthorizationError</code>); <code>SuccessE2ELatency</code> vs <code>SuccessServerLatency</code> (a big gap means the client or network is slow, not storage); <code>UsedCapacity</code> growth; <code>Egress</code> spikes.</p>`,
        he: `<p><strong>איך זה גדל:</strong> blobs מפוזרים בין index partitions לפי <em>השם</em>. שמות עם prefix משותף (<code>logs/2026-12-13T10:00...</code>) יכולים לנחות באותו partition, ואז פרץ של כתיבות תחת prefix אחד נתקע במגבלה של ה-prefix בזמן שה-account כמעט לא עובד. מפזרים כתיבות חמות על כמה prefixes (hash קצר בתחילת השם, או prefix לכל tenant), ומעלים בבלוקים גדולים (מעל 256 KiB) כשצריך throughput גבוה.</p>
<p><strong>מתכון לאמינות:</strong> ZRS לכל דבר ב-production ב-region שיש בו zones. GZRS (או RA-GZRS אם רוצים לקרוא בזמן תקלה) כשאסון אזורי אסור שיאבד את הדאטה. מריצים failover <em>מתוכנן</em> כתרגיל, מודדים כמה זמן לוקח ל-DNS לזוז, ומוודאים שהאפליקציה עושה retry בזמן הזה.</p>
<p><strong>על מה משלמים:</strong> קיבולת לכל GB בחודש (לפי tier ו-redundancy), פעולות לכל 10,000 (כתיבות יקרות מקריאות, וב-tiers קרים כל פעולה יקרה יותר), שליפת דאטה לכל GB מ-cool, cold ו-archive, חיובי מחיקה מוקדמת, העברה של geo-replication לכל GB, ו-egress מחוץ ל-region.</p>
<p><strong>החשבונות המפתיעים הקלאסיים:</strong></p>
<ul>
<li><strong>Versioning או soft delete על דאטה שנדרס כל היום.</strong> כל דריסה שומרת עותק מלא. מוסיפים חוק lifecycle שמוחק גרסאות ישנות אחרי N ימים.</li>
<li><strong>Lifecycle ל-archive על מיליארדי blobs קטנטנים.</strong> כל העברה עולה פעולת כתיבה אחת ל-blob, ול-archive יש מינימום של 180 ימים. קודם אורזים קבצים קטנים (tar, Parquet).</li>
<li><strong>קריאה תכופה של דאטה ב-cool או ב-cold.</strong> החיוב לכל GB שנקרא יכול לעלות יותר מאשר להשאיר אותו ב-hot.</li>
<li><strong>לוגים של diagnostics או גיבויים שנכתבים ל-hot לנצח,</strong> בלי חוק תפוגה.</li>
</ul>
<p><strong>מתריעים על:</strong> <code>Availability</code> מתחת ליעד. <code>Transactions</code> מפוצל לפי <code>ResponseType</code> (שמים עין על <code>ServerBusyError</code> ועל <code>AuthorizationError</code>). <code>SuccessE2ELatency</code> מול <code>SuccessServerLatency</code> (פער גדול אומר שה-client או הרשת איטיים, לא ה-storage). גידול ב-<code>UsedCapacity</code>. קפיצות ב-<code>Egress</code>.</p>`
      }
    },
    {
      h: { en: "Equivalents in other clouds", he: "המקבילות בעננים האחרים" },
      body: {
        en: `<table><tr><th>Azure Storage Account piece</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Blob container</td><td>S3 bucket</td><td>Cloud Storage bucket</td><td>In AWS and GCP the bucket is the top-level unit with its own settings; in Azure, redundancy, network and keys live one level up, on the account.</td></tr>
<tr><td>Access tiers + lifecycle</td><td>S3 storage classes + lifecycle, Intelligent-Tiering</td><td>Storage classes + Autoclass</td><td>Same idea and similar minimum durations; Azure archive needs rehydration like Glacier Flexible.</td></tr>
<tr><td>LRS / ZRS / GZRS</td><td>S3 is multi-AZ by default; Cross-Region Replication is opt-in per bucket</td><td>Regional, dual-region, multi-region buckets</td><td>Azure makes you choose; S3 Standard is already zone-redundant.</td></tr>
<tr><td>Data Lake Gen2 (HNS)</td><td>S3 (+ S3 Express / Tables for some cases)</td><td>Cloud Storage with hierarchical namespace</td><td>Real directories and atomic rename.</td></tr>
<tr><td>Azure Files</td><td>EFS (NFS), FSx for Windows (SMB)</td><td>Filestore</td><td>Azure Files does SMB and NFS in one service.</td></tr>
<tr><td>Queues</td><td>SQS</td><td>Pub/Sub, Cloud Tasks</td><td>SQS has DLQs and FIFO; Storage Queues don't.</td></tr>
<tr><td>Tables</td><td>DynamoDB</td><td>Firestore, Bigtable</td><td>DynamoDB has secondary indexes; Tables don't.</td></tr>
<tr><td>User delegation SAS</td><td>S3 presigned URL</td><td>Signed URL</td><td>All three: short-lived, signed links; prefer identity-signed ones.</td></tr></table>
<p><strong>Migrating from S3:</strong> AzCopy can copy straight from an S3 bucket URL to a container (server-side, no local download). Map bucket policies to RBAC role assignments plus the account firewall, and presigned URLs to user delegation SAS. The S3 side of the same concepts is in <a href="#/lesson/s3-deep">S3 in Depth</a>.</p>`,
        he: `<table><tr><th>החלק ב-Azure Storage Account</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Blob container</td><td>S3 bucket</td><td>Cloud Storage bucket</td><td>ב-AWS וב-GCP ה-bucket הוא היחידה העליונה עם ההגדרות שלו. ב-Azure, ה-redundancy, הרשת והמפתחות יושבים רמה אחת למעלה, על ה-account.</td></tr>
<tr><td>Access tiers ו-lifecycle</td><td>S3 storage classes ו-lifecycle, Intelligent-Tiering</td><td>Storage classes ו-Autoclass</td><td>אותו רעיון ותקופות מינימום דומות. ה-archive של Azure דורש rehydration, כמו Glacier Flexible.</td></tr>
<tr><td>LRS, ZRS, GZRS</td><td>S3 הוא multi-AZ כברירת מחדל, ו-Cross-Region Replication מופעל לכל bucket</td><td>Buckets מסוג regional, dual-region או multi-region</td><td>ב-Azure חייבים לבחור. S3 Standard כבר zone-redundant.</td></tr>
<tr><td>Data Lake Gen2 (HNS)</td><td>S3 (ובחלק מהמקרים S3 Express או S3 Tables)</td><td>Cloud Storage עם hierarchical namespace</td><td>תיקיות אמיתיות ושינוי שם אטומי.</td></tr>
<tr><td>Azure Files</td><td>EFS (NFS), FSx for Windows (SMB)</td><td>Filestore</td><td>Azure Files נותן SMB ו-NFS בשירות אחד.</td></tr>
<tr><td>Queues</td><td>SQS</td><td>Pub/Sub, Cloud Tasks</td><td>ב-SQS יש DLQ ו-FIFO. ב-Storage Queues אין.</td></tr>
<tr><td>Tables</td><td>DynamoDB</td><td>Firestore, Bigtable</td><td>ב-DynamoDB יש secondary indexes. ב-Tables אין.</td></tr>
<tr><td>User delegation SAS</td><td>S3 presigned URL</td><td>Signed URL</td><td>בשלושתם: קישור חתום וקצר חיים. עדיף כזה שנחתם על ידי זהות.</td></tr></table>
<p><strong>מיגרציה מ-S3:</strong> AzCopy יודע להעתיק ישירות מ-URL של bucket ב-S3 ל-container (בצד השרת, בלי להוריד מקומית). ממפים bucket policies ל-role assignments של RBAC ול-firewall של ה-account, ו-presigned URLs ל-user delegation SAS. הצד של S3 באותם מושגים נמצא בשיעור <a href="#/lesson/s3-deep">S3 לעומק</a>.</p>`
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
  analogy: {
    en: "Key Vault is a bank. Secrets are items in a safe-deposit box: you show ID, take the item out and walk away with it. Keys are the bank's signing stamp: you hand over a document, the clerk stamps it behind the counter and hands it back, but the stamp never leaves the vault. Certificates are a passport service: the bank tracks the expiry date and orders the renewal for you. Soft delete is the bank refusing to shred an emptied box for 90 days, and purge protection means not even the bank manager can override that.",
    he: "Key Vault הוא בנק. Secrets הם חפצים בכספת אישית: אתה מזדהה, מוציא את החפץ ויוצא איתו. Keys הם חותמת החתימה של הבנק: אתה מוסר מסמך, הפקיד מטביע עליו חותמת מאחורי הדלפק ומחזיר לך אותו, אבל החותמת אף פעם לא יוצאת מהכספת. Certificates הם שירות דרכונים: הבנק עוקב אחרי תאריך התפוגה ומזמין בשבילך חידוש. Soft delete הוא הבנק שמסרב לגרוס כספת שהתרוקנה במשך 90 ימים, ו-purge protection אומר שאפילו מנהל הסניף לא יכול לעקוף את זה."
  },
  sections: [
    {
      h: { en: "What it is and when to use it", he: "מה זה ומתי משתמשים בזה" },
      body: {
        en: `<p>Key Vault is Azure's managed store for three kinds of objects, each with versions, enable/disable flags, activation and expiry dates, and tags:</p>
<ul>
<li><strong>Secrets</strong>: any string up to 25 KB (connection strings, API tokens, passwords). Your app <em>reads the value</em>. Key Vault doesn't know or care what it is.</li>
<li><strong>Keys</strong>: RSA, EC or (on HSM) AES keys. Your app <em>never sees the private key</em>; it sends data and asks Key Vault to <code>sign</code>, <code>verify</code>, <code>wrapKey</code>, <code>unwrapKey</code>, <code>encrypt</code> or <code>decrypt</code>. This is what other Azure services use for customer-managed keys (envelope encryption: Key Vault wraps the data key, the service encrypts the data).</li>
<li><strong>Certificates</strong>: X.509 certificates with their lifecycle. Behind each certificate Key Vault creates a key and a secret (the PFX/PEM with the private key). It can renew automatically with integrated CAs (DigiCert, GlobalSign) or self-signed, and App Service, Application Gateway and Front Door can pull the current version.</li>
</ul>
<p><strong>Design rule:</strong> one vault per application, per environment, per region. Vaults are cheap; the vault is the access and throttling boundary, so a shared "company vault" means everyone can read everything and everyone shares one rate limit.</p>
<p><strong>Pick something else when:</strong> the value is plain configuration or a feature flag (Azure App Configuration, which can reference Key Vault for the secret parts); you need a full secrets engine with dynamic database credentials (HashiCorp Vault, see <a href="#/lesson/cloud-secrets-management">Secrets Management</a>); or you need tens of thousands of crypto operations per second on dedicated hardware (Managed HSM, or encrypt locally with a data key that Key Vault wraps).</p>`,
        he: `<p>Key Vault הוא המאגר המנוהל של Azure לשלושה סוגי אובייקטים, לכל אחד גרסאות, דגל enable או disable, תאריכי הפעלה ותפוגה, ו-tags:</p>
<ul>
<li><strong>Secrets</strong>: כל מחרוזת עד 25 KB (connection strings, טוקנים של API, סיסמאות). האפליקציה <em>קוראת את הערך</em>. ל-Key Vault לא משנה מה זה.</li>
<li><strong>Keys</strong>: מפתחות RSA, EC או (ב-HSM) AES. האפליקציה <em>אף פעם לא רואה את המפתח הפרטי</em>. היא שולחת דאטה ומבקשת מ-Key Vault לבצע <code>sign</code>, <code>verify</code>, <code>wrapKey</code>, <code>unwrapKey</code>, <code>encrypt</code> או <code>decrypt</code>. בזה משתמשים שירותי Azure אחרים ל-customer-managed keys (envelope encryption: ה-Key Vault עוטף את מפתח הדאטה, והשירות מצפין את הדאטה).</li>
<li><strong>Certificates</strong>: תעודות X.509 עם כל מחזור החיים שלהן. מאחורי כל תעודה ה-Key Vault יוצר key ו-secret (קובץ PFX או PEM עם המפתח הפרטי). הוא יודע לחדש אוטומטית מול CAs משולבים (DigiCert, GlobalSign) או self-signed, ו-App Service, Application Gateway ו-Front Door יודעים למשוך את הגרסה הנוכחית.</li>
</ul>
<p><strong>חוק תכנון:</strong> vault אחד לכל אפליקציה, בכל סביבה, בכל region. Vaults זולים. ה-vault הוא גבול ההרשאות וגבול ה-throttling, ולכן "vault של כל החברה" אומר שכולם יכולים לקרוא הכל, וכולם חולקים את אותה מגבלת קצב.</p>
<p><strong>בוחרים משהו אחר כש:</strong> הערך הוא קונפיגורציה רגילה או feature flag (Azure App Configuration, שיודע להפנות ל-Key Vault בשביל החלקים הסודיים), צריך מנוע secrets מלא עם credentials דינמיים לבסיסי נתונים (HashiCorp Vault, ראה <a href="#/lesson/cloud-secrets-management">ניהול Secrets</a>), או צריך עשרות אלפי פעולות קריפטו בשנייה על חומרה ייעודית (Managed HSM, או הצפנה מקומית עם מפתח דאטה שה-Key Vault עוטף).</p>`
      }
    },
    {
      h: { en: "The core model: tiers, permission models, soft delete and limits", he: "המודל: tiers, מודלים של הרשאות, soft delete ומגבלות" },
      body: {
        en: `<table><tr><th>Offering</th><th>Key protection</th><th>Tenancy</th><th>Use it for</th></tr>
<tr><td><strong>Standard</strong> vault</td><td>Software-protected keys</td><td>Multi-tenant</td><td>Secrets and certificates; keys where FIPS hardware isn't required</td></tr>
<tr><td><strong>Premium</strong> vault</td><td>Software or HSM-protected keys (<code>-HSM</code> key types)</td><td>Multi-tenant HSMs</td><td>CMK for regulated workloads; same API, HSM keys billed per key per month</td></tr>
<tr><td><strong>Managed HSM</strong></td><td>HSM only, FIPS 140 Level 3 validated</td><td>Single-tenant pool, your own security domain</td><td>Full key custody, high crypto throughput; keys only (no secrets or certificates)</td></tr></table>
<p><strong>Permission models.</strong> A vault uses either <strong>Azure RBAC</strong> or legacy <strong>access policies</strong>:</p>
<ul>
<li><strong>RBAC</strong> (recommended, and the default for new vaults starting with API version 2026-02-01): roles like <code>Key Vault Secrets User</code> (read secret values), <code>Key Vault Secrets Officer</code>, <code>Key Vault Crypto User</code>, <code>Key Vault Certificates Officer</code>, assigned at vault or even single-secret scope, with PIM and deny assignments. Only <code>Owner</code> or <code>User Access Administrator</code> can grant access.</li>
<li><strong>Access policies</strong>: per-vault lists of get/list/set permissions. The hole: anyone with <code>Contributor</code> or <code>Key Vault Contributor</code> (any role with <code>vaults/write</code>) can add an access policy for themselves and read every secret. Migrate.</li>
</ul>
<p><strong>Soft delete and purge protection.</strong> Soft delete is on for every vault and can't be turned off. A deleted vault, secret, key or certificate stays recoverable for the retention period: <strong>7-90 days, 90 by default, set at creation and never changeable</strong>. During that window the name is taken: you can't create a vault with the same name, and you can't create a secret with the name of a soft-deleted one in the same vault. That is why redeploying an IaC stack that "deletes and recreates" the vault fails with a conflict. <strong>Purge protection</strong> (off by default, irreversible once on) means nobody, not even an Owner, can purge before the retention ends. Services that use your key for CMK require it, because a purged key means unreadable data.</p>
<p><strong>Throttling limits (per vault per region, per 10 seconds, as of 2026):</strong></p>
<table><tr><th>Operation</th><th>Limit</th></tr>
<tr><td>Secret GET and other secret/vault transactions</td><td>4,000</td></tr>
<tr><td>Create secret + import certificate + import key (combined)</td><td>300</td></tr>
<tr><td>RSA 2048 key operations: software / HSM</td><td>4,000 / 2,000</td></tr>
<tr><td>RSA 4096 key operations: software / HSM</td><td>500 / 250</td></tr>
<tr><td>Create key: software / HSM</td><td>20 / 10</td></tr>
<tr><td>Whole subscription, all types</td><td>5x the per-vault limit</td></tr></table>
<p>Over the limit you get HTTP <code>429</code> with a <code>Retry-After</code> header. The weights add up: one HSM RSA-4096 operation costs as much as eight RSA-2048 ones.</p>`,
        he: `<table><tr><th>הצעה</th><th>הגנה על מפתחות</th><th>Tenancy</th><th>למה משתמשים</th></tr>
<tr><td>Vault מסוג <strong>Standard</strong></td><td>מפתחות שמוגנים בתוכנה</td><td>Multi-tenant</td><td>Secrets ו-certificates, ומפתחות כשלא נדרשת חומרת FIPS</td></tr>
<tr><td>Vault מסוג <strong>Premium</strong></td><td>מפתחות בתוכנה או ב-HSM (סוגי מפתח עם <code>-HSM</code>)</td><td>HSMs משותפים</td><td>CMK לעומסים רגולטוריים. אותו API, ומפתחות HSM מחויבים לכל מפתח בחודש</td></tr>
<tr><td><strong>Managed HSM</strong></td><td>רק HSM, עם אישור FIPS 140 Level 3</td><td>Pool ייעודי עם security domain משלך</td><td>שליטה מלאה במפתחות ו-throughput קריפטוגרפי גבוה. רק keys (בלי secrets ובלי certificates)</td></tr></table>
<p><strong>מודלים של הרשאות.</strong> Vault עובד או עם <strong>Azure RBAC</strong> או עם <strong>access policies</strong> הישנים:</p>
<ul>
<li><strong>RBAC</strong> (מומלץ, וברירת המחדל ל-vaults חדשים החל מגרסת ה-API שמספרה 2026-02-01): תפקידים כמו <code>Key Vault Secrets User</code> (קריאת ערכי secrets), <code>Key Vault Secrets Officer</code>, <code>Key Vault Crypto User</code>, <code>Key Vault Certificates Officer</code>, שמוקצים ברמת ה-vault או אפילו ברמת secret בודד, עם PIM ו-deny assignments. רק <code>Owner</code> או <code>User Access Administrator</code> יכולים לתת גישה.</li>
<li><strong>Access policies</strong>: רשימה לכל vault של הרשאות get, list ו-set. החור: כל מי שיש לו <code>Contributor</code> או <code>Key Vault Contributor</code> (כל תפקיד עם <code>vaults/write</code>) יכול להוסיף לעצמו access policy ולקרוא כל secret. עוברים ל-RBAC.</li>
</ul>
<p><strong>Soft delete ו-purge protection.</strong> Soft delete פעיל בכל vault ואי אפשר לכבות אותו. Vault, secret, key או certificate שנמחקו נשארים ניתנים לשחזור לאורך תקופת ה-retention: <strong>7 עד 90 ימים, 90 כברירת מחדל, נקבע ביצירה ולא ניתן לשינוי</strong>. בזמן הזה השם תפוס: אי אפשר ליצור vault באותו שם, ואי אפשר ליצור secret עם שם של secret שנמחק ב-soft delete באותו vault. בגלל זה deploy מחדש של stack ב-IaC ש"מוחק ויוצר מחדש" את ה-vault נכשל עם conflict. <strong>Purge protection</strong> (כבוי כברירת מחדל, ואי אפשר לבטל אחרי שהופעל) אומר שאף אחד, אפילו לא Owner, לא יכול לעשות purge לפני שה-retention נגמר. שירותים שמשתמשים במפתח שלך ל-CMK דורשים אותו, כי מפתח שנמחק לגמרי אומר דאטה שאי אפשר לקרוא.</p>
<p><strong>מגבלות throttling (לכל vault בכל region, לכל 10 שניות, נכון ל-2026):</strong></p>
<table><tr><th>פעולה</th><th>מגבלה</th></tr>
<tr><td>GET של secret ושאר הטרנזקציות של secrets ו-vault</td><td>4,000</td></tr>
<tr><td>יצירת secret, ייבוא certificate וייבוא key (ביחד)</td><td>300</td></tr>
<tr><td>פעולות על מפתח RSA 2048: תוכנה או HSM</td><td>4,000 או 2,000</td></tr>
<tr><td>פעולות על מפתח RSA 4096: תוכנה או HSM</td><td>500 או 250</td></tr>
<tr><td>יצירת key: תוכנה או HSM</td><td>20 או 10</td></tr>
<tr><td>כל ה-subscription, כל הסוגים</td><td>פי 5 מהמגבלה של vault</td></tr></table>
<p>מעל המגבלה מקבלים HTTP <code>429</code> עם header של <code>Retry-After</code>. המשקלים מצטברים: פעולה אחת של RSA 4096 על HSM עולה כמו שמונה פעולות של RSA 2048.</p>`
      }
    },
    {
      h: { en: "Hands-on: create it and consume it from App Service, Functions and AKS", he: "Hands-on: יוצרים וצורכים מ-App Service, Functions ו-AKS" },
      body: {
        en: `<pre>az keyvault create -g rg-app -n kv-orders-prod-weu -l westeurope \\
  --enable-rbac-authorization true --enable-purge-protection true \\
  --retention-days 90 --public-network-access Disabled

az role assignment create --assignee $APP_MI_PRINCIPAL_ID \\
  --role "Key Vault Secrets User" --scope $KV_ID

az keyvault secret set --vault-name kv-orders-prod-weu -n sql-password \\
  --value "$(openssl rand -base64 32)" --expires 2027-03-31T00:00:00Z</pre>
<p><strong>Bicep</strong>, RBAC mode with purge protection:</p>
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
<p><strong>Python SDK</strong>, with a managed identity:</p>
<pre>from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

client = SecretClient("https://kv-orders-prod-weu.vault.azure.net", DefaultAzureCredential())
password = client.get_secret("sql-password").value   # read once at startup, cache it</pre>
<p><strong>App Service and Functions: Key Vault references.</strong> Set an app setting to a reference instead of a value; the platform resolves it with the app's managed identity and the code just reads an environment variable:</p>
<pre>SqlPassword = @Microsoft.KeyVault(SecretUri=https://kv-orders-prod-weu.vault.azure.net/secrets/sql-password/)
# or: @Microsoft.KeyVault(VaultName=kv-orders-prod-weu;SecretName=sql-password)</pre>
<p>Without a version in the URI the app picks up new versions automatically (within about 24 hours, or on restart). If the reference can't resolve, the portal shows the setting with a red status and the app sees the literal string: check the identity's role and network path.</p>
<p><strong>AKS: the Secrets Store CSI driver.</strong> Enable the <code>azure-keyvault-secrets-provider</code> add-on, give the workload a <strong>workload identity</strong>, and describe what to mount in a <code>SecretProviderClass</code>. Secrets appear as files in the Pod; optionally <code>secretObjects</code> also syncs them into a Kubernetes Secret for env vars. With <code>enableSecretRotation</code> the driver polls (default every 2 minutes) and updates the files; env vars only change on Pod restart. Kubernetes Secret basics are in <a href="#/lesson/k8s-config">ConfigMaps &amp; Secrets</a>; identity-based access at scale in <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity &amp; Secrets</a>.</p>`,
        he: `<pre>az keyvault create -g rg-app -n kv-orders-prod-weu -l westeurope \\
  --enable-rbac-authorization true --enable-purge-protection true \\
  --retention-days 90 --public-network-access Disabled

az role assignment create --assignee $APP_MI_PRINCIPAL_ID \\
  --role "Key Vault Secrets User" --scope $KV_ID

az keyvault secret set --vault-name kv-orders-prod-weu -n sql-password \\
  --value "$(openssl rand -base64 32)" --expires 2027-03-31T00:00:00Z</pre>
<p><strong>Bicep</strong>, במצב RBAC עם purge protection:</p>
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
<p><strong>Python SDK</strong>, עם managed identity:</p>
<pre>from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

client = SecretClient("https://kv-orders-prod-weu.vault.azure.net", DefaultAzureCredential())
password = client.get_secret("sql-password").value   # read once at startup, cache it</pre>
<p><strong>App Service ו-Functions: Key Vault references.</strong> מגדירים app setting כהפניה במקום ערך. הפלטפורמה פותרת אותה עם ה-managed identity של האפליקציה, והקוד פשוט קורא משתנה סביבה:</p>
<pre>SqlPassword = @Microsoft.KeyVault(SecretUri=https://kv-orders-prod-weu.vault.azure.net/secrets/sql-password/)
# or: @Microsoft.KeyVault(VaultName=kv-orders-prod-weu;SecretName=sql-password)</pre>
<p>בלי גרסה ב-URI האפליקציה קולטת גרסאות חדשות אוטומטית (בתוך כ-24 שעות, או ב-restart). אם ההפניה לא נפתרת, ה-portal מציג את ההגדרה בסטטוס אדום והאפליקציה מקבלת את המחרוזת עצמה: בודקים את התפקיד של הזהות ואת נתיב הרשת.</p>
<p><strong>AKS: ה-CSI driver של Secrets Store.</strong> מפעילים את ה-add-on בשם <code>azure-keyvault-secrets-provider</code>, נותנים ל-workload זהות מסוג <strong>workload identity</strong>, ומתארים מה לעשות לו mount ב-<code>SecretProviderClass</code>. ה-secrets מופיעים כקבצים ב-Pod, ואם רוצים, <code>secretObjects</code> מסנכרן אותם גם ל-Secret של Kubernetes בשביל משתני סביבה. עם <code>enableSecretRotation</code> ה-driver בודק כל כמה זמן (ברירת המחדל: כל 2 דקות) ומעדכן את הקבצים. משתני סביבה משתנים רק ב-restart של ה-Pod. הבסיס של Secrets ב-Kubernetes נמצא בשיעור <a href="#/lesson/k8s-config">ConfigMaps ו-Secrets</a>, וגישה מבוססת זהות בקנה מידה גדול בשיעור <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity ו-Secrets</a>.</p>`
      }
    },
    {
      h: { en: "Security and networking", he: "אבטחה ורשת" },
      body: {
        en: `<ul>
<li><strong>Identity:</strong> managed identities (system- or user-assigned) for Azure workloads, workload identity federation for AKS, GitHub Actions and other clouds. No client secrets for reaching the place that stores client secrets.</li>
<li><strong>Least privilege by role:</strong> apps get <code>Key Vault Secrets User</code> (read values) or <code>Key Vault Crypto User</code>; humans get <code>Secrets Officer</code> through PIM, just in time. Nobody needs <code>Key Vault Administrator</code> day to day. Scope a role to one secret when a shared vault can't be avoided.</li>
<li><strong>Network:</strong> a <strong>private endpoint</strong> (private DNS zone <code>privatelink.vaultcore.azure.net</code>), then <code>publicNetworkAccess: Disabled</code>. If you keep the public endpoint, set the firewall to <code>Deny</code> and allow only specific VNets and IPs. The "trusted Microsoft services" bypass lets services such as Storage, SQL and App Service reach the vault for CMK and references.</li>
<li><strong>Logging:</strong> send the <code>AuditEvent</code> diagnostic category to Log Analytics. Every <code>SecretGet</code> shows the caller's identity, IP and result; alert on reads by unexpected principals and on bursts of <code>403</code>.</li>
<li><strong>CMK for other services:</strong> Storage, SQL/Managed Instance (TDE), Cosmos DB, managed disks (via a Disk Encryption Set), Service Bus, Event Hubs and AKS (KMS etcd encryption) can all encrypt with your key. The pattern is the same: the service's managed identity gets <code>Key Vault Crypto Service Encryption User</code>, the vault has purge protection, and the service tracks the latest key version, so rotating the key needs no redeploy. Revoke access and the data goes dark, which is the point and the risk.</li>
</ul>
<p><strong>Common misconfigurations:</strong> access-policy vaults where every Contributor can grant themselves secrets; one vault shared by every team; secrets with no expiry date (so near-expiry alerts never fire); the vault reachable from the internet "temporarily"; and diagnostic logs off, so a leak can't be traced. The wider secrets picture is in <a href="#/lesson/cloud-secrets-management">Secrets Management</a>.</p>`,
        he: `<ul>
<li><strong>זהות:</strong> managed identities (מסוג system או user-assigned) ל-workloads ב-Azure, ו-workload identity federation ל-AKS, ל-GitHub Actions ולעננים אחרים. בלי client secrets כדי להגיע למקום ששומר client secrets.</li>
<li><strong>מינימום הרשאות לפי תפקיד:</strong> אפליקציות מקבלות <code>Key Vault Secrets User</code> (קריאת ערכים) או <code>Key Vault Crypto User</code>. בני אדם מקבלים <code>Secrets Officer</code> דרך PIM, רק כשצריך. אף אחד לא צריך <code>Key Vault Administrator</code> ביום-יום. כשאי אפשר להימנע מ-vault משותף, מגבילים את התפקיד ל-secret אחד.</li>
<li><strong>רשת:</strong> <strong>private endpoint</strong> (עם private DNS zone בשם <code>privatelink.vaultcore.azure.net</code>), ואז <code>publicNetworkAccess: Disabled</code>. אם משאירים את ה-endpoint הציבורי, מגדירים את ה-firewall על <code>Deny</code> ומתירים רק VNets ו-IPs מסוימים. החריגה של "שירותי Microsoft מהימנים" מאפשרת לשירותים כמו Storage, SQL ו-App Service להגיע ל-vault בשביל CMK ו-references.</li>
<li><strong>לוגים:</strong> שולחים את קטגוריית ה-diagnostics בשם <code>AuditEvent</code> ל-Log Analytics. כל <code>SecretGet</code> מראה את הזהות של הקורא, את ה-IP ואת התוצאה. מתריעים על קריאות של זהויות לא צפויות ועל פרצים של <code>403</code>.</li>
<li><strong>CMK לשירותים אחרים:</strong> Storage, SQL ו-Managed Instance (TDE), Cosmos DB, managed disks (דרך Disk Encryption Set), Service Bus, Event Hubs ו-AKS (הצפנת etcd עם KMS) יכולים כולם להצפין עם המפתח שלך. התבנית זהה: ה-managed identity של השירות מקבלת <code>Key Vault Crypto Service Encryption User</code>, ל-vault יש purge protection, והשירות עוקב אחרי הגרסה האחרונה של המפתח, כך ש-rotation של המפתח לא דורש deploy. מבטלים את הגישה והדאטה נהיה בלתי קריא. זו המטרה, וזה גם הסיכון.</li>
</ul>
<p><strong>טעויות הגדרה נפוצות:</strong> vaults עם access policies שבהם כל Contributor יכול לתת לעצמו גישה ל-secrets, vault אחד שכל הצוותים חולקים, secrets בלי תאריך תפוגה (ולכן התראות near-expiry אף פעם לא קופצות), vault שפתוח לאינטרנט "זמנית", ולוגים של diagnostics כבויים, כך שאי אפשר לעקוב אחרי דליפה. התמונה הרחבה של secrets נמצאת בשיעור <a href="#/lesson/cloud-secrets-management">ניהול Secrets</a>.</p>`
      }
    },
    {
      h: { en: "Scale, reliability, rotation and cost", he: "Scale, אמינות, rotation ועלות" },
      body: {
        en: `<p><strong>Scale = don't call it on every request.</strong> 4,000 secret reads per 10 seconds sounds like a lot until 200 Pods restart at once, each reading 30 secrets. Read at startup and cache for minutes to hours, add jittered retries that honor <code>Retry-After</code>, and for heavy crypto do envelope encryption: ask Key Vault to unwrap a data key once, then encrypt locally.</p>
<p><strong>Reliability:</strong> in zonal regions a vault is zone-redundant automatically, at no extra cost. Contents are also replicated asynchronously to the paired region (where one exists in the same geography), but the regional failover is <em>Microsoft-managed and best effort</em>: it may come hours into an outage, and afterwards the vault is <strong>read-only</strong> (get/list, sign, verify, wrap, unwrap; no new secrets, no firewall changes). Some regions (West US 3, Brazil South/Southeast and any unpaired region) have no cross-region failover at all. So for a multi-region app, run one vault per region and deploy the same secrets to each from your pipeline, rather than having every region depend on one vault.</p>
<p><strong>Rotation, event-driven:</strong></p>
<ul>
<li>Give every secret an expiry. Key Vault publishes <code>Microsoft.KeyVault.SecretNearExpiry</code> to Event Grid <strong>30 days before</strong> the expiry date (also <code>SecretExpired</code>, <code>SecretNewVersionCreated</code>, and the same for keys and certificates).</li>
<li>Subscribe a Function to <code>SecretNearExpiry</code>: it creates a new credential at the source (for example regenerates the inactive one of two storage keys or a database password), writes it as a new secret version, then disables the old one after consumers have picked it up. The two-credential pattern means there is never a moment with no valid secret.</li>
<li><strong>Keys</strong> have a native rotation policy (rotate every N days, notify N days before expiry). <strong>Certificates</strong> renew themselves at a lifetime percentage or days before expiry.</li>
</ul>
<p><strong>Cost:</strong> Standard and Premium bill per 10,000 operations (cheap), plus Premium HSM keys per key version per month, plus certificate renewals from public CAs. <strong>Managed HSM</strong> bills per pool per hour whether you use it or not, which is the real surprise bill for teams that turned it on "for compliance" with a handful of keys. The other surprise: a hot loop reading a secret per request, which costs money and then gets throttled.</p>
<p><strong>Alert on:</strong> <code>ServiceApiResult</code> with status code <code>429</code> (throttling) and <code>401</code>/<code>403</code> (identity or network problems), <code>Availability</code>, <code>SaturationShoebox</code> (vault capacity used), and the Event Grid near-expiry events for anything without automatic rotation.</p>`,
        he: `<p><strong>Scale = לא קוראים לו בכל בקשה.</strong> 4,000 קריאות של secrets לכל 10 שניות נשמע הרבה, עד ש-200 Pods עולים מחדש באותו רגע וכל אחד קורא 30 secrets. קוראים ב-startup ושומרים ב-cache לדקות או לשעות, מוסיפים retries עם jitter שמכבדים את <code>Retry-After</code>, ולקריפטו כבד עושים envelope encryption: מבקשים מ-Key Vault לפתוח מפתח דאטה פעם אחת, ואז מצפינים מקומית.</p>
<p><strong>אמינות:</strong> ב-regions עם zones ה-vault הוא zone-redundant אוטומטית, בלי עלות נוספת. התוכן משוכפל גם באופן אסינכרוני ל-region המשויך (אם יש כזה באותה geography), אבל ה-failover האזורי <em>מנוהל על ידי Microsoft ונעשה ב-best effort</em>: הוא יכול להגיע אחרי שעות של תקלה, ואחריו ה-vault במצב <strong>קריאה בלבד</strong> (get ו-list, sign, verify, wrap, unwrap, בלי secrets חדשים ובלי שינויי firewall). בחלק מה-regions (West US 3, Brazil South ו-Brazil Southeast, וכל region בלי region משויך) אין failover בין regions בכלל. לכן באפליקציה שרצה בכמה regions מריצים vault אחד לכל region ופורסים את אותם secrets לכל אחד מה-pipeline, במקום שכל ה-regions יהיו תלויים ב-vault אחד.</p>
<p><strong>Rotation מונע אירועים:</strong></p>
<ul>
<li>לכל secret נותנים תאריך תפוגה. ה-Key Vault מפרסם ל-Event Grid את האירוע <code>Microsoft.KeyVault.SecretNearExpiry</code> <strong>30 ימים לפני</strong> תאריך התפוגה (וגם <code>SecretExpired</code> ו-<code>SecretNewVersionCreated</code>, ואותו דבר ל-keys ול-certificates).</li>
<li>רושמים Function ל-<code>SecretNearExpiry</code>: היא יוצרת credential חדש במקור (למשל מייצרת מחדש את המפתח הלא פעיל מבין שני מפתחות ה-storage, או סיסמה של בסיס נתונים), כותבת אותו כגרסה חדשה של ה-secret, ואז מכבה את הישן אחרי שהצרכנים קלטו את החדש. תבנית שני ה-credentials מבטיחה שאין אף רגע בלי secret תקף.</li>
<li>ל-<strong>keys</strong> יש rotation policy מובנית (rotation כל N ימים, התראה N ימים לפני התפוגה). <strong>Certificates</strong> מתחדשים לבד לפי אחוז מתוך משך החיים או מספר ימים לפני התפוגה.</li>
</ul>
<p><strong>עלות:</strong> Standard ו-Premium מחויבים לכל 10,000 פעולות (זול), ועוד מפתחות HSM ב-Premium לכל גרסת מפתח בחודש, ועוד חידושי תעודות מ-CAs ציבוריים. <strong>Managed HSM</strong> מחויב לכל pool לפי שעה בין אם משתמשים בו ובין אם לא, וזה החשבון המפתיע האמיתי של צוותים שהפעילו אותו "בשביל compliance" עם קומץ מפתחות. ההפתעה השנייה: לולאה חמה שקוראת secret בכל בקשה, שעולה כסף ואז נחנקת ב-throttling.</p>
<p><strong>מתריעים על:</strong> <code>ServiceApiResult</code> עם קוד <code>429</code> (throttling) ועם <code>401</code> או <code>403</code> (בעיות זהות או רשת), <code>Availability</code>, <code>SaturationShoebox</code> (ניצולת הקיבולת של ה-vault), ואירועי near-expiry של Event Grid לכל מה שאין לו rotation אוטומטי.</p>`
      }
    },
    {
      h: { en: "Equivalents in other clouds", he: "המקבילות בעננים האחרים" },
      body: {
        en: `<table><tr><th>Key Vault piece</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Secrets</td><td>Secrets Manager (or SSM Parameter Store SecureString)</td><td>Secret Manager</td><td>Secrets Manager has built-in Lambda-based rotation templates for RDS; Key Vault rotation is DIY with Event Grid.</td></tr>
<tr><td>Keys (Standard / Premium)</td><td>KMS</td><td>Cloud KMS (software / HSM protection levels)</td><td>All three do envelope encryption; KMS key policies live on the key, Key Vault uses RBAC.</td></tr>
<tr><td>Managed HSM</td><td>CloudHSM, or KMS custom key store</td><td>Cloud HSM, Cloud External Key Manager</td><td>Single-tenant HSM with your own security domain.</td></tr>
<tr><td>Certificates</td><td>ACM (public certs free, not exportable) + Private CA</td><td>Certificate Manager + CA Service</td><td>Key Vault stores and renews exportable certs you can use anywhere.</td></tr>
<tr><td>Soft delete + purge protection</td><td>KMS key deletion waiting period 7-30 days; Secrets Manager recovery window 7-30 days</td><td>Key versions scheduled for destruction (default 30 days); secrets deleted immediately</td><td>Key Vault makes the window mandatory and can make it unpurgeable.</td></tr>
<tr><td>Key Vault references / CSI driver</td><td>ECS/Lambda secret injection, Secrets Store CSI with the AWS provider</td><td>Cloud Run secret mounts, Secrets Store CSI with the GCP provider</td><td>Same CSI driver, different provider plugin.</td></tr></table>
<p><strong>Migrating from AWS:</strong> one Key Vault covers what AWS splits across Secrets Manager, KMS and ACM, but its throttling budget is shared across all three, so split vaults by workload. Replace KMS key policies with RBAC role assignments and IAM roles for service accounts with AKS workload identity.</p>`,
        he: `<table><tr><th>החלק ב-Key Vault</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Secrets</td><td>Secrets Manager (או SecureString ב-SSM Parameter Store)</td><td>Secret Manager</td><td>ל-Secrets Manager יש תבניות rotation מובנות מבוססות Lambda ל-RDS. ב-Key Vault בונים rotation לבד עם Event Grid.</td></tr>
<tr><td>Keys (Standard או Premium)</td><td>KMS</td><td>Cloud KMS (רמות הגנה של תוכנה או HSM)</td><td>שלושתם עושים envelope encryption. ב-KMS ה-key policies יושבות על המפתח, וב-Key Vault משתמשים ב-RBAC.</td></tr>
<tr><td>Managed HSM</td><td>CloudHSM, או custom key store של KMS</td><td>Cloud HSM, Cloud External Key Manager</td><td>HSM ייעודי עם security domain משלך.</td></tr>
<tr><td>Certificates</td><td>ACM (תעודות ציבוריות בחינם, לא ניתנות לייצוא) ו-Private CA</td><td>Certificate Manager ו-CA Service</td><td>Key Vault שומר ומחדש תעודות שאפשר לייצא ולהשתמש בהן בכל מקום.</td></tr>
<tr><td>Soft delete ו-purge protection</td><td>תקופת המתנה למחיקת מפתח ב-KMS של 7 עד 30 ימים, וחלון שחזור ב-Secrets Manager של 7 עד 30 ימים</td><td>גרסאות מפתח מתוזמנות להשמדה (ברירת מחדל 30 ימים), ו-secrets נמחקים מיד</td><td>ב-Key Vault החלון חובה, ואפשר להפוך אותו לבלתי ניתן ל-purge.</td></tr>
<tr><td>Key Vault references ו-CSI driver</td><td>הזרקת secrets ב-ECS וב-Lambda, ו-Secrets Store CSI עם ה-provider של AWS</td><td>Mount של secrets ב-Cloud Run, ו-Secrets Store CSI עם ה-provider של GCP</td><td>אותו CSI driver, plugin אחר ל-provider.</td></tr></table>
<p><strong>מיגרציה מ-AWS:</strong> Key Vault אחד מכסה את מה ש-AWS מפצל בין Secrets Manager, KMS ו-ACM, אבל מגבלת ה-throttling משותפת לשלושתם, ולכן מפצלים vaults לפי workload. מחליפים key policies של KMS ב-role assignments של RBAC, ו-IAM roles for service accounts ב-workload identity של AKS.</p>`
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
  analogy: {
    en: "Cosmos DB is a chain of post offices with a prepaid stamp budget. Every action costs stamps (RUs): handing over one small letter by its tracking number costs one stamp, searching every shelf for 'all letters from Haifa' costs hundreds. You buy a stamp allowance per second for the whole chain, but each counter (physical partition) can only stamp 10,000 per second, and each sender's pile (logical partition) must fit in one 20 GB bin. If everyone sends through the same sender ID, one counter drowns while the others sit idle, and the clerk starts saying 'come back in 50 ms' (429).",
    he: "Cosmos DB הוא רשת של סניפי דואר עם תקציב בולים משולם מראש. כל פעולה עולה בולים (RUs): למסור מכתב קטן אחד לפי מספר המעקב שלו עולה בול אחד, ולחפש בכל המדפים 'את כל המכתבים מחיפה' עולה מאות. קונים הקצבת בולים לשנייה לכל הרשת, אבל כל דלפק (physical partition) יכול להחתים רק 10,000 בשנייה, והערימה של כל שולח (logical partition) חייבת להיכנס לפח אחד של 20 GB. אם כולם שולחים עם אותו מזהה שולח, דלפק אחד טובע בזמן שהאחרים משועממים, והפקיד מתחיל להגיד 'תחזור בעוד 50 ms' (429)."
  },
  sections: [
    {
      h: { en: "What it is and when to use it: the APIs", he: "מה זה ומתי משתמשים בזה: ה-APIs" },
      body: {
        en: `<p>Cosmos DB is a fully managed, horizontally partitioned, globally replicated database with single-digit-millisecond latency SLAs (p99 under 10 ms for point reads and writes in-region). The <strong>API is chosen per account and can't be changed later</strong>:</p>
<table><tr><th>API</th><th>What it is</th><th>Pick it when</th></tr>
<tr><td><strong>NoSQL</strong></td><td>The native API: JSON documents, SQL-like queries, every new feature lands here first (vector search, hierarchical partition keys, full-text search)</td><td>New apps. The default.</td></tr>
<tr><td><strong>MongoDB (RU)</strong></td><td>The Cosmos engine speaking the MongoDB wire protocol, billed in RUs</td><td>Existing Mongo code that needs Cosmos features (global distribution, multi-region writes, serverless)</td></tr>
<tr><td><strong>MongoDB vCore</strong> (now <strong>Azure DocumentDB</strong>, a separate service)</td><td>Real MongoDB-compatible clusters billed per vCore and storage, no RUs</td><td>Lift-and-shift of MongoDB, heavy aggregation pipelines, predictable cluster pricing</td></tr>
<tr><td><strong>Cassandra</strong></td><td>CQL wire protocol on the Cosmos engine</td><td>Cassandra apps without running Cassandra (or use Managed Instance for Apache Cassandra for full compatibility)</td></tr>
<tr><td><strong>Gremlin</strong></td><td>Graph traversals (TinkerPop)</td><td>Relationship-heavy queries; see <a href="#/lesson/db-graph">Graph Databases</a></td></tr>
<tr><td><strong>Table</strong></td><td>Azure Table Storage API with global distribution and indexing on every property</td><td>Upgrading a Table Storage app that outgrew it</td></tr>
<tr><td><strong>PostgreSQL</strong></td><td>Distributed Postgres (Citus): a different engine, billed per node, no RUs</td><td>Relational data that must scale out across nodes</td></tr></table>
<p>The rest of this lesson is about the RU-based APIs (NoSQL first). <strong>Pick something else when:</strong> you need cross-entity joins and multi-row transactions anywhere (Azure SQL or PostgreSQL, see <a href="#/lesson/db-managed-cloud">Managed Databases</a>), big analytical scans (mirror into Fabric instead of querying Cosmos), or cheap key-value with low traffic in one region (Table Storage). The general trade-offs are in <a href="#/lesson/db-sql-vs-nosql">SQL vs NoSQL</a>.</p>`,
        he: `<p>Cosmos DB הוא בסיס נתונים מנוהל לגמרי, מחולק אופקית ומשוכפל גלובלית, עם SLA של latency בספרה אחת של מילישניות (p99 מתחת ל-10 ms לקריאות ולכתיבות point בתוך ה-region). <strong>ה-API נבחר לכל account ואי אפשר לשנות אותו אחר כך</strong>:</p>
<table><tr><th>API</th><th>מה זה</th><th>בוחרים בו כש</th></tr>
<tr><td><strong>NoSQL</strong></td><td>ה-API המקורי: מסמכי JSON, שאילתות בסגנון SQL, וכל יכולת חדשה נוחתת כאן קודם (vector search, hierarchical partition keys, full-text search)</td><td>אפליקציות חדשות. ברירת המחדל.</td></tr>
<tr><td><strong>MongoDB (RU)</strong></td><td>המנוע של Cosmos שמדבר בפרוטוקול של MongoDB, עם חיוב ב-RUs</td><td>קוד Mongo קיים שצריך יכולות של Cosmos (הפצה גלובלית, multi-region writes, serverless)</td></tr>
<tr><td><strong>MongoDB vCore</strong> (היום <strong>Azure DocumentDB</strong>, שירות נפרד)</td><td>Clusters אמיתיים שתואמים ל-MongoDB, עם חיוב לפי vCore ואחסון, בלי RUs</td><td>מעבר של MongoDB כמו שהוא, aggregation pipelines כבדים, ותמחור צפוי של cluster</td></tr>
<tr><td><strong>Cassandra</strong></td><td>פרוטוקול CQL על המנוע של Cosmos</td><td>אפליקציות Cassandra בלי להריץ Cassandra (או Managed Instance for Apache Cassandra לתאימות מלאה)</td></tr>
<tr><td><strong>Gremlin</strong></td><td>מעברים על גרפים (TinkerPop)</td><td>שאילתות עם הרבה קשרים. ראה <a href="#/lesson/db-graph">Graph Databases</a></td></tr>
<tr><td><strong>Table</strong></td><td>ה-API של Azure Table Storage עם הפצה גלובלית ואינדקס על כל שדה</td><td>שדרוג של אפליקציית Table Storage שגדלה מעבר לו</td></tr>
<tr><td><strong>PostgreSQL</strong></td><td>Postgres מבוזר (Citus): מנוע אחר, חיוב לפי node, בלי RUs</td><td>דאטה רלציוני שחייב לגדול על פני כמה nodes</td></tr></table>
<p>שאר השיעור עוסק ב-APIs שמבוססים על RUs (בעיקר NoSQL). <strong>בוחרים משהו אחר כש:</strong> צריך joins בין ישויות וטרנזקציות על כמה שורות בכל מקום (Azure SQL או PostgreSQL, ראה <a href="#/lesson/db-managed-cloud">Managed Databases</a>), סריקות אנליטיות גדולות (עושים mirror ל-Fabric במקום לשאול את Cosmos), או key-value זול עם תנועה נמוכה ב-region אחד (Table Storage). ה-trade-offs הכלליים נמצאים בשיעור <a href="#/lesson/db-sql-vs-nosql">SQL מול NoSQL</a>.</p>`
      }
    },
    {
      h: { en: "The core model: request units, throughput modes and limits", he: "המודל: request units, מצבי throughput ומגבלות" },
      body: {
        en: `<p>Hierarchy: <strong>account</strong> (API, regions, consistency, keys) → <strong>database</strong> → <strong>container</strong> (partition key, indexing policy, TTL, throughput) → <strong>items</strong>.</p>
<p><strong>Request units</strong> normalize CPU, IO and memory into one currency. Anchor numbers:</p>
<ul>
<li>A <strong>point read</strong> (by <code>id</code> + partition key) of a 1 KB item = <strong>1 RU</strong>. A 100 KB point read ≈ 10 RU.</li>
<li>A <strong>write</strong> of a 1 KB item costs several times more (roughly 5-10 RU with default indexing), growing with size and the number of indexed properties.</li>
<li>A <strong>query</strong> costs by the work done: an in-partition query with a good index might be 3 RU; a cross-partition query that scans can be thousands.</li>
<li><strong>Strong and bounded staleness reads cost 2x</strong> (they read two replicas).</li>
<li>Every response carries the real cost in the <code>x-ms-request-charge</code> header. Measure, don't guess: estimate = Σ(ops/s × RU per op), plus headroom.</li>
</ul>
<p>Example: 2,000 point reads/s (1 RU) + 300 writes/s (8 RU) + 50 queries/s (20 RU) ≈ 2,000 + 2,400 + 1,000 = <strong>5,400 RU/s</strong>.</p>
<table><tr><th>Mode</th><th>How it works</th><th>Fits</th></tr>
<tr><td><strong>Provisioned (manual)</strong></td><td>You set RU/s (min 400 per container), billed per hour whether used or not</td><td>Steady, predictable traffic</td></tr>
<tr><td><strong>Autoscale</strong></td><td>You set a max <code>Tmax</code> (min 1,000); it scales between 0.1 × Tmax and Tmax instantly; each hour billed at the highest RU/s reached (at least 0.1 × Tmax), at a higher rate per RU than manual</td><td>Spiky traffic, many containers with different peaks</td></tr>
<tr><td><strong>Serverless</strong></td><td>Pay per RU consumed plus storage; no minimum; each physical partition serves up to 5,000 RU/s; single region only; no shared-throughput databases</td><td>Dev/test, low or bursty traffic with long idle time (under ~10% average-to-peak)</td></tr></table>
<p><strong>Limits that shape the design (as of 2026):</strong></p>
<table><tr><th>What</th><th>Limit</th></tr>
<tr><td>RU/s per partition (physical and logical)</td><td>10,000</td></tr>
<tr><td>Storage per logical partition (one partition key value)</td><td>20 GB</td></tr>
<tr><td>Max item size</td><td>2 MB (MongoDB RU API: up to 16 MB when enabled)</td></tr>
<tr><td>Partition key value length</td><td>2,048 bytes (101 without large partition keys)</td></tr>
<tr><td>RU/s per container or shared database</td><td>1,000,000 by default (raise by support ticket)</td></tr>
<tr><td>Databases + containers per account</td><td>500 (can't be raised); 25 containers per shared-throughput database</td></tr>
<tr><td>One operation / transactional batch</td><td>5 s execution; 100 operations per batch, same partition key</td></tr>
<tr><td>Free tier</td><td>1,000 RU/s and 25 GB free, one account per subscription</td></tr></table>`,
        he: `<p>ההיררכיה: <strong>account</strong> (API, regions, consistency, מפתחות) ← <strong>database</strong> ← <strong>container</strong> (partition key, indexing policy, TTL, throughput) ← <strong>items</strong>.</p>
<p><strong>Request units</strong> מנרמלים CPU, IO וזיכרון למטבע אחד. מספרי עוגן:</p>
<ul>
<li><strong>קריאת point</strong> (לפי <code>id</code> ו-partition key) של item בגודל 1 KB היא <strong>1 RU</strong>. קריאת point של 100 KB היא בערך 10 RU.</li>
<li><strong>כתיבה</strong> של item בגודל 1 KB עולה כמה מונים יותר (בערך 5 עד 10 RU עם indexing ברירת מחדל), ועולה עם הגודל ועם מספר השדות המאונדקסים.</li>
<li><strong>שאילתה</strong> עולה לפי העבודה שנעשתה: שאילתה בתוך partition עם אינדקס טוב יכולה לעלות 3 RU. שאילתה שחוצה partitions וסורקת יכולה לעלות אלפים.</li>
<li><strong>קריאות ב-strong וב-bounded staleness עולות פי 2</strong> (הן קוראות משני replicas).</li>
<li>כל תשובה מחזירה את העלות האמיתית ב-header בשם <code>x-ms-request-charge</code>. מודדים, לא מנחשים: ההערכה היא סכום של פעולות בשנייה כפול RU לפעולה, ועוד מרווח.</li>
</ul>
<p>דוגמה: 2,000 קריאות point בשנייה (1 RU), 300 כתיבות בשנייה (8 RU) ו-50 שאילתות בשנייה (20 RU) נותנים בערך 2,000 + 2,400 + 1,000 = <strong>5,400 RU/s</strong>.</p>
<table><tr><th>מצב</th><th>איך זה עובד</th><th>מתאים ל</th></tr>
<tr><td><strong>Provisioned (ידני)</strong></td><td>קובעים RU/s (מינימום 400 ל-container), ומשלמים לפי שעה בין אם משתמשים ובין אם לא</td><td>תנועה יציבה וצפויה</td></tr>
<tr><td><strong>Autoscale</strong></td><td>קובעים מקסימום <code>Tmax</code> (מינימום 1,000). הוא זז מיד בין 0.1 × Tmax ל-Tmax, וכל שעה מחויבת לפי ה-RU/s הגבוה ביותר שהגיע אליו (לפחות 0.1 × Tmax), בתעריף ל-RU שגבוה מהידני</td><td>תנועה עם קפיצות, הרבה containers עם שיאים בזמנים שונים</td></tr>
<tr><td><strong>Serverless</strong></td><td>משלמים לכל RU שנצרך ועל האחסון, בלי מינימום. כל physical partition משרת עד 5,000 RU/s, רק region אחד, ובלי databases עם throughput משותף</td><td>Dev ו-test, תנועה נמוכה או בפרצים עם הרבה זמן שקט (יחס ממוצע לשיא מתחת לבערך 10%)</td></tr></table>
<p><strong>מגבלות שמעצבות את התכנון (נכון ל-2026):</strong></p>
<table><tr><th>מה</th><th>מגבלה</th></tr>
<tr><td>RU/s לכל partition (פיזי ולוגי)</td><td>10,000</td></tr>
<tr><td>אחסון לכל logical partition (ערך אחד של partition key)</td><td>20 GB</td></tr>
<tr><td>גודל item מקסימלי</td><td>2 MB (ב-API של MongoDB RU: עד 16 MB כשמפעילים)</td></tr>
<tr><td>אורך ערך של partition key</td><td>2,048 בתים (101 בלי large partition keys)</td></tr>
<tr><td>RU/s לכל container או database משותף</td><td>1,000,000 כברירת מחדל (מעלים בפנייה לתמיכה)</td></tr>
<tr><td>Databases ו-containers לכל account</td><td>500 (אי אפשר להעלות). 25 containers ל-database עם throughput משותף</td></tr>
<tr><td>פעולה אחת או transactional batch</td><td>5 שניות ריצה. 100 פעולות ל-batch, עם אותו partition key</td></tr>
<tr><td>Free tier</td><td>1,000 RU/s ו-25 GB בחינם, account אחד לכל subscription</td></tr></table>`
      }
    },
    {
      h: { en: "Partition key design: the decision you can't undo", he: "תכנון partition key: ההחלטה שאי אפשר לבטל" },
      body: {
        en: `<p>Each container has a partition key path (<code>/tenantId</code>, <code>/userId</code>...). Items with the same value form a <strong>logical partition</strong>; Cosmos packs logical partitions into <strong>physical partitions</strong> and splits physical ones as data and RU/s grow. Your provisioned RU/s is divided <em>evenly</em> across physical partitions. You can't change the key of an existing container: you copy the data into a new one (container copy jobs or the change feed).</p>
<p><strong>A good key:</strong></p>
<ul>
<li><strong>High cardinality</strong>: many distinct values (users, devices, orders), not <code>/country</code> or <code>/status</code>.</li>
<li><strong>Even load</strong>: no single value takes a big share of reads or writes.</li>
<li><strong>In your hottest query's filter</strong>: so it is a single-partition query, not a fan-out to every partition.</li>
<li><strong>Fits 20 GB per value, forever</strong>: one huge tenant under <code>/tenantId</code> hits the logical partition limit and writes fail.</li>
</ul>
<p><strong>The hot partition.</strong> You provision 30,000 RU/s over 3 physical partitions (10,000 each). One key, say a celebrity user or <code>/date</code> = today, gets 80% of writes. Its partition burns its 10,000 RU/s and returns <strong>429</strong>, while the account dashboard shows 35% utilization. The tell: the <strong>Normalized RU Consumption</strong> metric at 100% for one <code>PartitionKeyRangeId</code>. Throwing more RU/s at it mostly buys idle capacity on the other partitions. The same story for DynamoDB is in <a href="#/lesson/db-wide-column-kv">DynamoDB &amp; Cassandra in Practice</a>, and the generic fixes in <a href="#/lesson/sd-counters-and-hot-keys">Hot Keys</a>.</p>
<p><strong>Fixes:</strong></p>
<ul>
<li><strong>Synthetic key</strong>: combine fields (<code>tenantId_yyyyMM</code>) or add a suffix (<code>deviceId-0..9</code>) to spread writes; reads then fan out to the suffixes.</li>
<li><strong>Hierarchical partition keys</strong> (NoSQL API): up to 3 levels, for example <code>/tenantId</code>, <code>/userId</code>, <code>/sessionId</code>. A big tenant can exceed 20 GB because the real logical partition is the full path, yet queries on <code>tenantId</code> alone still go only to that tenant's partitions. This is the recommended fix for multi-tenant apps where some tenants are huge.</li>
<li><strong>Model for the access pattern</strong>: embed what you read together, duplicate data for a second access path (a second container keyed differently, kept in sync by the change feed), and keep items small.</li>
</ul>
<p>More on the general theory: <a href="#/lesson/db-sharding">Partitioning &amp; Sharding</a> and <a href="#/lesson/db-partitioning">Table Partitioning (vs Sharding)</a>.</p>`,
        he: `<p>לכל container יש נתיב של partition key (<code>/tenantId</code>, <code>/userId</code> וכו'). כל ה-items עם אותו ערך יוצרים <strong>logical partition</strong>. Cosmos אורז logical partitions לתוך <strong>physical partitions</strong> ומפצל את הפיזיים ככל שהדאטה וה-RU/s גדלים. ה-RU/s שהקצית מתחלק <em>שווה בשווה</em> בין ה-physical partitions. אי אפשר לשנות את המפתח של container קיים: מעתיקים את הדאטה ל-container חדש (container copy jobs או ה-change feed).</p>
<p><strong>מפתח טוב:</strong></p>
<ul>
<li><strong>Cardinality גבוה</strong>: הרבה ערכים שונים (משתמשים, מכשירים, הזמנות), ולא <code>/country</code> או <code>/status</code>.</li>
<li><strong>עומס אחיד</strong>: אף ערך לא לוקח חלק גדול מהקריאות או מהכתיבות.</li>
<li><strong>נמצא בפילטר של השאילתה הכי חמה</strong>: כך היא שאילתה ל-partition אחד, ולא fan-out לכל ה-partitions.</li>
<li><strong>נכנס ב-20 GB לכל ערך, לתמיד</strong>: tenant ענק אחד תחת <code>/tenantId</code> מגיע למגבלת ה-logical partition, והכתיבות נכשלות.</li>
</ul>
<p><strong>ה-partition החם.</strong> הקצית 30,000 RU/s על פני 3 physical partitions (10,000 לכל אחד). מפתח אחד, נניח משתמש סלבריטי או <code>/date</code> של היום, מקבל 80% מהכתיבות. ה-partition שלו שורף את ה-10,000 RU/s שלו ומחזיר <strong>429</strong>, בזמן שה-dashboard של ה-account מראה ניצולת של 35%. הסימן המזהה: המטריקה <strong>Normalized RU Consumption</strong> ב-100% עבור <code>PartitionKeyRangeId</code> אחד. להוסיף עוד RU/s קונה בעיקר קיבולת שלא בשימוש ב-partitions האחרים. אותו סיפור ב-DynamoDB נמצא בשיעור <a href="#/lesson/db-wide-column-kv">DynamoDB ו-Cassandra בפועל</a>, והפתרונות הכלליים בשיעור <a href="#/lesson/sd-counters-and-hot-keys">Hot Keys</a>.</p>
<p><strong>פתרונות:</strong></p>
<ul>
<li><strong>מפתח סינתטי</strong>: משלבים שדות (<code>tenantId_yyyyMM</code>) או מוסיפים סיומת (<code>deviceId-0..9</code>) כדי לפזר כתיבות. הקריאות צריכות אז לעשות fan-out לכל הסיומות.</li>
<li><strong>Hierarchical partition keys</strong> (ב-API של NoSQL): עד 3 רמות, למשל <code>/tenantId</code>, <code>/userId</code>, <code>/sessionId</code>. Tenant גדול יכול לעבור את ה-20 GB, כי ה-logical partition האמיתי הוא הנתיב המלא, ובכל זאת שאילתות לפי <code>tenantId</code> בלבד הולכות רק ל-partitions של אותו tenant. זה הפתרון המומלץ לאפליקציות multi-tenant שבהן חלק מה-tenants ענקיים.</li>
<li><strong>מתכננים לפי דפוס הגישה</strong>: מטמיעים יחד את מה שקוראים יחד, משכפלים דאטה בשביל נתיב גישה שני (container שני עם מפתח אחר, שמסונכרן דרך ה-change feed), ושומרים על items קטנים.</li>
</ul>
<p>עוד על התאוריה הכללית: <a href="#/lesson/db-sharding">Partitioning ו-Sharding</a> ו-<a href="#/lesson/db-partitioning">Table Partitioning (מול Sharding)</a>.</p>`
      }
    },
    {
      h: { en: "Consistency, multi-region writes and conflicts", he: "Consistency, multi-region writes וקונפליקטים" },
      body: {
        en: `<p>Cosmos offers five consistency levels, set as an account default and relaxable per request. Within a region every write goes to a local majority (3 of 4 replicas) at all levels except Strong, which waits for every region.</p>
<table><tr><th>Level</th><th>Guarantee</th><th>Cost / trade-off</th></tr>
<tr><td><strong>Strong</strong></td><td>Linearizable: every read sees the latest committed write</td><td>Reads 2x RU; multi-region write latency ≈ 2 × RTT between farthest regions + 10 ms; not allowed with multi-region writes; blocked by default for regions over 8,000 km apart</td></tr>
<tr><td><strong>Bounded staleness</strong></td><td>Reads lag by at most K versions or T time (multi-region minimum: 100,000 writes or 300 s)</td><td>Reads 2x RU; if a region lags past the bound, writes are throttled</td></tr>
<tr><td><strong>Session</strong> (default)</td><td>Read-your-writes and monotonic reads within a session token</td><td>Single-replica reads, eventual-like latency; the most widely used level</td></tr>
<tr><td><strong>Consistent prefix</strong></td><td>Never see writes out of order (transactional batches appear together)</td><td>Single-replica reads</td></tr>
<tr><td><strong>Eventual</strong></td><td>No ordering guarantee; may read older than you read before</td><td>Cheapest; fine for counters, likes, view counts</td></tr></table>
<p>Session works only if the client keeps the <strong>session token</strong>: a new SDK client, or a request routed to another app instance, reads like Eventual unless you pass the token along. The CAP/PACELC theory behind this ladder is in <a href="#/lesson/db-cap">CAP, PACELC &amp; Consistency</a> and <a href="#/lesson/pr-cap-pacelc">choosing per feature</a>.</p>
<p><strong>Multi-region:</strong></p>
<ul>
<li><strong>Single write region + read regions</strong>: reads are local everywhere; writes go to one region. Enable service-managed failover with a priority list. RPO with Session or weaker is under 15 minutes; Strong gives RPO 0.</li>
<li><strong>Multi-region writes</strong>: every region accepts writes (lowest write latency, 99.999% availability SLA), at the cost of <strong>conflicts</strong> when two regions change the same item. Resolution policies: <strong>last writer wins</strong> on <code>_ts</code> (default) or a custom numeric path such as <code>/version</code>; or a <strong>custom</strong> merge stored procedure; or unresolved conflicts land in the <em>conflicts feed</em> for your code. Design to avoid conflicts: route each user or tenant to a "home" region for writes.</li>
<li>Single-region accounts can still use availability zones; any account without zones in one region has RPO up to 240 minutes in a regional disaster.</li>
</ul>`,
        he: `<p>Cosmos מציע חמש רמות consistency, שנקבעות כברירת מחדל ל-account ואפשר להחליש אותן לכל בקשה. בתוך region כל כתיבה הולכת לרוב מקומי (3 מתוך 4 replicas) בכל הרמות, חוץ מ-Strong שמחכה לכל ה-regions.</p>
<table><tr><th>רמה</th><th>הבטחה</th><th>עלות ו-trade-off</th></tr>
<tr><td><strong>Strong</strong></td><td>Linearizable: כל קריאה רואה את הכתיבה האחרונה שאושרה</td><td>קריאות עולות פי 2 ב-RU. ב-multi-region ה-latency של כתיבה הוא בערך פעמיים ה-RTT בין ה-regions הרחוקים ביותר ועוד 10 ms. אסור עם multi-region writes, וחסום כברירת מחדל ל-regions במרחק של יותר מ-8,000 ק"מ</td></tr>
<tr><td><strong>Bounded staleness</strong></td><td>הקריאות מפגרות לכל היותר ב-K גרסאות או בזמן T (מינימום ב-multi-region: 100,000 כתיבות או 300 שניות)</td><td>קריאות עולות פי 2 ב-RU. אם region מפגר מעבר לגבול, הכתיבות מקבלות throttling</td></tr>
<tr><td><strong>Session</strong> (ברירת מחדל)</td><td>Read-your-writes וקריאות מונוטוניות בתוך session token</td><td>קריאות מ-replica אחד, latency כמו eventual. הרמה הנפוצה ביותר</td></tr>
<tr><td><strong>Consistent prefix</strong></td><td>אף פעם לא רואים כתיבות בסדר הפוך (transactional batches מופיעים ביחד)</td><td>קריאות מ-replica אחד</td></tr>
<tr><td><strong>Eventual</strong></td><td>אין הבטחת סדר. אפשר לקרוא ערך ישן יותר ממה שכבר קראת</td><td>הכי זול. מתאים למונים, לייקים וספירת צפיות</td></tr></table>
<p>Session עובד רק אם ה-client שומר את ה-<strong>session token</strong>: client חדש של ה-SDK, או בקשה שמגיעה ל-instance אחר של האפליקציה, קוראים כמו Eventual, אלא אם מעבירים את ה-token הלאה. התאוריה של CAP ו-PACELC מאחורי הסולם הזה נמצאת בשיעור <a href="#/lesson/db-cap">CAP, PACELC ו-Consistency</a> ובשיעור <a href="#/lesson/pr-cap-pacelc">בחירה לפי פיצ'ר</a>.</p>
<p><strong>Multi-region:</strong></p>
<ul>
<li><strong>Region כתיבה אחד ועוד regions לקריאה</strong>: הקריאות מקומיות בכל מקום, והכתיבות הולכות ל-region אחד. מפעילים service-managed failover עם רשימת עדיפויות. ה-RPO עם Session או חלש ממנו הוא פחות מ-15 דקות. Strong נותן RPO של 0.</li>
<li><strong>Multi-region writes</strong>: כל region מקבל כתיבות (ה-latency הנמוך ביותר לכתיבה, ו-SLA זמינות של 99.999%), במחיר של <strong>קונפליקטים</strong> כששני regions משנים את אותו item. מדיניות פתרון: <strong>last writer wins</strong> לפי <code>_ts</code> (ברירת מחדל) או לפי נתיב מספרי משלך כמו <code>/version</code>, או stored procedure מותאם שממזג, או שקונפליקטים שלא נפתרו נוחתים ב-<em>conflicts feed</em> בשביל הקוד שלך. מתכננים כך שלא יהיו קונפליקטים: כל משתמש או tenant מנותב ל-region "בית" לכתיבות.</li>
<li>גם account ב-region אחד יכול להשתמש ב-availability zones. Account ב-region אחד בלי zones יכול להגיע ל-RPO של עד 240 דקות באסון אזורי.</li>
</ul>`
      }
    },
    {
      h: { en: "Hands-on: create and use it", he: "Hands-on: יוצרים ומשתמשים" },
      body: {
        en: `<pre>az cosmosdb create -g rg-data -n cosmos-orders-prod \\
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
<p><strong>Bicep</strong>: a container with hierarchical partition keys, autoscale and a trimmed indexing policy:</p>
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
<p><strong>Python</strong>: a point read vs a query, and reading the RU charge:</p>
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
<p><strong>Security in short:</strong> set <code>disableLocalAuth</code> so account keys stop working and use Entra ID with the Cosmos <em>data-plane</em> roles (Built-in Data Reader / Contributor, scoped to the account, a database or a container). Add a private endpoint (sub-resource <code>Sql</code>, zone <code>privatelink.documents.azure.com</code>) and disable public network access; CMK from Key Vault if required; continuous backup with point-in-time restore (7 or 30 days) instead of periodic backups.</p>`,
        he: `<pre>az cosmosdb create -g rg-data -n cosmos-orders-prod \\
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
<p><strong>Bicep</strong>: container עם hierarchical partition keys, autoscale ו-indexing policy מקוצצת:</p>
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
<p><strong>Python</strong>: קריאת point מול שאילתה, וקריאת עלות ה-RU:</p>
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
<p><strong>אבטחה בקצרה:</strong> מגדירים <code>disableLocalAuth</code> כדי שמפתחות ה-account יפסיקו לעבוד, ועובדים עם Entra ID ועם תפקידי ה-<em>data-plane</em> של Cosmos (Built-in Data Reader או Contributor, ברמת account, database או container). מוסיפים private endpoint (ה-sub-resource הוא <code>Sql</code> וה-zone הוא <code>privatelink.documents.azure.com</code>) ומכבים גישה מרשת ציבורית. CMK מ-Key Vault אם נדרש. Continuous backup עם point-in-time restore (7 או 30 ימים) במקום גיבויים תקופתיים.</p>`
      }
    },
    {
      h: { en: "Scale, reliability and cost: change feed, indexing, TTL, 429s and the surprise bill", he: "Scale, אמינות ועלות: change feed, indexing, TTL, שגיאות 429 והחשבון המפתיע" },
      body: {
        en: `<p><strong>Change feed:</strong> a persistent, ordered-per-partition-key log of inserts and updates in a container (deletes only in "all versions and deletes" mode, or with a soft-delete flag + TTL). Consume it with the change feed processor or an Azure Functions trigger (a lease container tracks progress) to build materialized views, sync a second container with a different partition key, push to search or Event Hubs. It is the Cosmos way to do the outbox/CDC patterns from <a href="#/lesson/staff-exactly-once">Exactly-Once in Practice</a>.</p>
<p><strong>Indexing policy:</strong> by default <em>every property is indexed</em>, which makes ad-hoc queries cheap and writes expensive. Exclude <code>/*</code> and include only the paths you filter or sort on; add <strong>composite indexes</strong> for <code>ORDER BY a, b</code> and multi-field filters. On write-heavy containers this alone often cuts write RUs by half. Changing the policy triggers a background re-index that consumes spare RUs.</p>
<p><strong>TTL:</strong> set <code>defaultTtl</code> on the container (<code>-1</code> = on, no default expiry; N seconds = expire) and override with <code>ttl</code> per item. Expired items are deleted in the background using leftover RUs, for free in RU terms. Ideal for sessions, events and telemetry.</p>
<p><strong>The classic 429:</strong> <code>429 Too Many Requests</code> (substatus 3200) means a partition used its RU budget for this second. The SDK retries automatically (by default 9 times, up to 30 s) using <code>x-ms-retry-after-ms</code>. A few percent of 429s is normal and cheaper than overprovisioning; sustained 429s mean either too few RU/s or a hot partition (check Normalized RU Consumption per partition key range before you buy more). Also watch the <strong>metadata</strong> 429s: creating a new <code>CosmosClient</code> per request hammers the account's 240 RU/s metadata budget. Use one singleton client per process.</p>
<p><strong>The classic surprise bills:</strong></p>
<ul>
<li><strong>RUs are billed per region.</strong> 10,000 RU/s across 3 regions is 30,000 RU/s on the invoice, and multi-region writes cost more per RU.</li>
<li><strong>Scaling up for a one-off import and forgetting.</strong> The new minimum RU/s becomes max/100 (manual) or max/10 (autoscale) of the highest ever set, so a 500,000 RU/s import leaves a 5,000 RU/s floor.</li>
<li><strong>Autoscale with a huge Tmax</strong> "just in case": you pay at least 10% of Tmax every hour, around the clock.</li>
<li><strong>Cross-partition queries and SELECT *</strong> on default indexing in a hot loop: thousands of RU per call.</li>
<li><strong>Database-per-tenant or container-per-tenant</strong>: each one has its own 400 RU/s minimum, and the 500-container cap stops you anyway. Use partition-key-per-tenant or account-per-tenant.</li>
</ul>
<p><strong>Alert on:</strong> <code>TotalRequests</code> with status 429 (ratio, not count), <code>NormalizedRUConsumption</code> max per partition, <code>ServerSideLatency</code> p99, <code>DataUsage</code> per logical key approaching 20 GB, <code>ReplicationLatency</code> between regions, and the RU and cost trend per container.</p>`,
        he: `<p><strong>Change feed:</strong> log קבוע של הוספות ועדכונים ב-container, מסודר לפי partition key (מחיקות מופיעות רק במצב "all versions and deletes", או עם דגל soft delete ועוד TTL). צורכים אותו עם ה-change feed processor או עם trigger של Azure Functions (container של leases עוקב אחרי ההתקדמות), כדי לבנות materialized views, לסנכרן container שני עם partition key אחר, ולדחוף ל-search או ל-Event Hubs. זו הדרך של Cosmos לממש את תבניות ה-outbox וה-CDC מהשיעור <a href="#/lesson/staff-exactly-once">Exactly-Once בפועל</a>.</p>
<p><strong>Indexing policy:</strong> כברירת מחדל <em>כל שדה מאונדקס</em>, מה שהופך שאילתות אד-הוק לזולות וכתיבות ליקרות. מוציאים את <code>/*</code> ומכניסים רק את הנתיבים שמסננים או ממיינים לפיהם, ומוסיפים <strong>composite indexes</strong> ל-<code>ORDER BY a, b</code> ולפילטרים על כמה שדות. ב-containers עם הרבה כתיבות זה לבד חותך פעמים רבות את ה-RU של הכתיבות בחצי. שינוי ה-policy מפעיל re-index ברקע שצורך RUs פנויים.</p>
<p><strong>TTL:</strong> מגדירים <code>defaultTtl</code> על ה-container (<code>-1</code> אומר פעיל בלי תפוגה כברירת מחדל, ו-N שניות אומר תפוגה) ודורסים עם <code>ttl</code> לכל item. Items שפגו נמחקים ברקע עם RUs שנשארו, בלי עלות במונחי RU. מושלם ל-sessions, לאירועים ולטלמטריה.</p>
<p><strong>ה-429 הקלאסי:</strong> <code>429 Too Many Requests</code> (substatus 3200) אומר ש-partition ניצל את תקציב ה-RU שלו לשנייה הזו. ה-SDK עושה retry לבד (כברירת מחדל 9 פעמים, עד 30 שניות) לפי <code>x-ms-retry-after-ms</code>. כמה אחוזים של 429 זה נורמלי וזול יותר מהקצאת יתר. 429 מתמשך אומר או שאין מספיק RU/s או שיש partition חם (בודקים Normalized RU Consumption לכל partition key range לפני שקונים עוד). שים עין גם על 429 של <strong>metadata</strong>: יצירה של <code>CosmosClient</code> חדש בכל בקשה מפציצה את תקציב ה-metadata של ה-account, שהוא 240 RU/s. משתמשים ב-client אחד מסוג singleton לכל process.</p>
<p><strong>החשבונות המפתיעים הקלאסיים:</strong></p>
<ul>
<li><strong>RUs מחויבים לכל region.</strong> 10,000 RU/s על 3 regions הם 30,000 RU/s בחשבונית, ו-multi-region writes עולים יותר לכל RU.</li>
<li><strong>מגדילים בשביל import חד-פעמי ושוכחים.</strong> המינימום החדש של RU/s הופך לגבוה ביותר שהוגדר אי פעם חלקי 100 (ידני) או חלקי 10 (autoscale), כך ש-import עם 500,000 RU/s משאיר רצפה של 5,000 RU/s.</li>
<li><strong>Autoscale עם Tmax ענק</strong> "ליתר ביטחון": משלמים לפחות 10% מ-Tmax כל שעה, מסביב לשעון.</li>
<li><strong>שאילתות שחוצות partitions ו-SELECT *</strong> עם indexing ברירת מחדל בתוך לולאה חמה: אלפי RU לכל קריאה.</li>
<li><strong>Database או container לכל tenant</strong>: לכל אחד מינימום משלו של 400 RU/s, ותקרת ה-500 containers עוצרת אותך בכל מקרה. משתמשים ב-partition key לכל tenant או ב-account לכל tenant.</li>
</ul>
<p><strong>מתריעים על:</strong> <code>TotalRequests</code> עם סטטוס 429 (כיחס, לא כמספר), המקסימום של <code>NormalizedRUConsumption</code> לכל partition, ה-p99 של <code>ServerSideLatency</code>, <code>DataUsage</code> לכל מפתח לוגי שמתקרב ל-20 GB, <code>ReplicationLatency</code> בין regions, ומגמת ה-RU והעלות לכל container.</p>`
      }
    },
    {
      h: { en: "Equivalents in other clouds", he: "המקבילות בעננים האחרים" },
      body: {
        en: `<table><tr><th>Cosmos DB concept</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>NoSQL API container</td><td>DynamoDB table</td><td>Firestore (Native mode)</td><td>Cosmos indexes every property by default and has SQL-like queries; DynamoDB needs GSIs/LSIs for other access paths.</td></tr>
<tr><td>Request units (RU/s)</td><td>RCU/WCU (provisioned) or on-demand request units</td><td>Firestore per-operation pricing</td><td>DynamoDB prices reads and writes separately; Cosmos uses one blended unit.</td></tr>
<tr><td>Provisioned / autoscale / serverless</td><td>Provisioned + auto scaling / on-demand</td><td>Firestore is always pay-per-operation</td><td>Similar shapes; Cosmos serverless is single-region.</td></tr>
<tr><td>Five consistency levels</td><td>Eventual or strongly consistent reads (per request)</td><td>Firestore strong; Spanner external consistency</td><td>Cosmos is the only one with the middle levels (bounded, session, prefix).</td></tr>
<tr><td>Multi-region writes</td><td>DynamoDB global tables (LWW; multi-Region strong consistency option)</td><td>Spanner multi-region; Firestore multi-region</td><td>Cosmos lets you pick LWW path or custom conflict resolution.</td></tr>
<tr><td>Change feed</td><td>DynamoDB Streams (24 h retention)</td><td>Firestore listeners, Datastream</td><td>Cosmos change feed has no retention window: it's the container itself.</td></tr>
<tr><td>Cassandra / MongoDB APIs</td><td>Keyspaces, DocumentDB (with MongoDB compatibility)</td><td>Bigtable (no CQL), MongoDB Atlas on GCP</td><td>Wire-compatible, never 100%: test your driver features.</td></tr></table>
<p><strong>Migrating from DynamoDB:</strong> the partition key maps directly; a DynamoDB sort key usually becomes part of <code>id</code> or a second level of a hierarchical key; GSIs become either an indexed property (Cosmos indexes everything) or a second container fed by the change feed. Re-measure costs in RUs: a DynamoDB 1 KB strongly consistent read is 1 RCU, the Cosmos 1 KB point read is 1 RU at Session but 2 RU at Strong. The DynamoDB side is in <a href="#/lesson/db-wide-column-kv">DynamoDB &amp; Cassandra in Practice</a>.</p>`,
        he: `<table><tr><th>המושג ב-Cosmos DB</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Container של NoSQL API</td><td>טבלה ב-DynamoDB</td><td>Firestore (Native mode)</td><td>Cosmos מאנדקס כל שדה כברירת מחדל ויש לו שאילתות בסגנון SQL. DynamoDB צריך GSIs או LSIs לנתיבי גישה אחרים.</td></tr>
<tr><td>Request units (RU/s)</td><td>RCU ו-WCU (provisioned) או request units של on-demand</td><td>תמחור לכל פעולה ב-Firestore</td><td>DynamoDB מתמחר קריאות וכתיבות בנפרד. Cosmos משתמש ביחידה מאוחדת אחת.</td></tr>
<tr><td>Provisioned, autoscale, serverless</td><td>Provisioned עם auto scaling, או on-demand</td><td>Firestore תמיד משלם לפי פעולה</td><td>צורות דומות. Serverless ב-Cosmos הוא region אחד בלבד.</td></tr>
<tr><td>חמש רמות consistency</td><td>קריאות eventual או strongly consistent (לכל בקשה)</td><td>Firestore הוא strong, ו-Spanner נותן external consistency</td><td>Cosmos הוא היחיד עם רמות הביניים (bounded, session, prefix).</td></tr>
<tr><td>Multi-region writes</td><td>DynamoDB global tables (LWW, ויש אפשרות ל-strong consistency בין regions)</td><td>Spanner multi-region, Firestore multi-region</td><td>ב-Cosmos בוחרים נתיב ל-LWW או פתרון קונפליקטים מותאם.</td></tr>
<tr><td>Change feed</td><td>DynamoDB Streams (retention של 24 שעות)</td><td>Listeners של Firestore, Datastream</td><td>ל-change feed של Cosmos אין חלון retention: הוא ה-container עצמו.</td></tr>
<tr><td>APIs של Cassandra ו-MongoDB</td><td>Keyspaces, DocumentDB (עם תאימות ל-MongoDB)</td><td>Bigtable (בלי CQL), MongoDB Atlas על GCP</td><td>תואם בפרוטוקול, אף פעם לא ב-100%: בודקים את היכולות של ה-driver שלך.</td></tr></table>
<p><strong>מיגרציה מ-DynamoDB:</strong> ה-partition key עובר ישירות. ה-sort key של DynamoDB הופך בדרך כלל לחלק מה-<code>id</code> או לרמה שנייה ב-hierarchical key. GSIs הופכים לשדה מאונדקס (Cosmos מאנדקס הכל) או ל-container שני שמוזן מה-change feed. מודדים מחדש את העלויות ב-RUs: קריאה strongly consistent של 1 KB ב-DynamoDB היא 1 RCU, וקריאת point של 1 KB ב-Cosmos היא 1 RU ב-Session אבל 2 RU ב-Strong. הצד של DynamoDB נמצא בשיעור <a href="#/lesson/db-wide-column-kv">DynamoDB ו-Cassandra בפועל</a>.</p>`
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
