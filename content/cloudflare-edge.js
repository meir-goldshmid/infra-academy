window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Track: cloud — Cloudflare R2 in depth, and building on the Cloudflare
   edge stack (Workers, KV, D1, Durable Objects, Queues, Hyperdrive).
   Lessons: cloudflare-r2-deep, cloudflare-workers-edge-stack
   Scenario: r2-public-bucket-exposure
   ========================================================================= */
(function () {
  const T = (en, he) => ({ en, he });

  /* ------------------------------------------------------------------ */
  INFRA.lessons.push({
    id: "cloudflare-r2-deep",
    track: "cloud",
    order: 163,
    icon: "🪣",
    level: 2,
    minutes: 16,
    title: T("Cloudflare R2 in Depth: S3 API, Zero Egress, Public Access, Migration", "Cloudflare R2 לעומק: S3 API, בלי egress, גישה ציבורית ומיגרציה"),
    tldr: T(
      "R2 is S3-compatible object storage that bills storage and operations (Class A writes/lists, Class B reads) but never egress. That flips the economics of anything download-heavy. You pay for it with a smaller S3 feature set: no versioning, no bucket policies, no ACLs, no object tags; bucket locks, lifecycle rules, CORS and event notifications to Queues are there.",
      "R2 הוא object storage תואם S3 שגובה על אחסון ועל פעולות (Class A לכתיבות ו-list, Class B לקריאות), אבל אף פעם לא על egress. זה הופך את הכלכלה של כל workload שמוריד הרבה. המחיר הוא סט יכולות S3 קטן יותר: אין versioning, אין bucket policies, אין ACLs ואין object tags. יש bucket locks, lifecycle rules, CORS ו-event notifications ל-Queues."
    ),
    analogy: T(
      "S3 is a warehouse that charges you a toll every time a truck leaves the gate. R2 is a warehouse that charges for shelf space and for every time a clerk walks to a shelf, but the gate is free. If your trucks leave all day (downloads, media, datasets), the free gate wins. If you need the warehouse's fancy services (custody records of every old version, per-shelf access rules), the old warehouse still has more of them.",
      "S3 הוא מחסן שגובה ממך אגרה בכל פעם שמשאית יוצאת מהשער. R2 הוא מחסן שגובה על מקום במדפים ועל כל פעם שעובד הולך למדף, אבל השער חינם. אם המשאיות שלך יוצאות כל היום (הורדות, מדיה, datasets), השער החינמי מנצח. אם אתה צריך את השירותים המתקדמים של המחסן הישן (תיעוד של כל גרסה ישנה, חוקי גישה לכל מדף), אצלו עדיין יש יותר מהם."
    ),
    sections: [
      {
        h: T("The S3 API, pointed somewhere else", "ה-S3 API, רק עם כתובת אחרת"),
        body: T(
`<p>R2 speaks the S3 API at <code>https://&lt;ACCOUNT_ID&gt;.r2.cloudflarestorage.com</code> with region <code>auto</code> (an empty region or <code>us-east-1</code> also map to <code>auto</code>). Create an R2 API token (Object Read &amp; Write, scoped to specific buckets); it gives you an Access Key ID and Secret Access Key that any S3 SDK accepts. Writes are strongly consistent: a successful PUT is visible to the next GET and LIST everywhere.</p>
<pre># aws CLI: a profile just for R2
aws configure --profile r2        # paste the R2 access key + secret, region: auto
export R2=https://$ACCOUNT_ID.r2.cloudflarestorage.com
aws s3 ls --endpoint-url $R2 --profile r2
aws s3 cp ./report.csv s3://exports/2026/12/report.csv --endpoint-url $R2 --profile r2

# boto3
import boto3
s3 = boto3.client("s3", endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
                  aws_access_key_id=key_id, aws_secret_access_key=secret, region_name="auto")</pre>
<table>
<tr><th>Supported</th><th>Not supported (late 2026, per the S3 compatibility page)</th></tr>
<tr><td>Get/Put/Head/Delete/Copy object, DeleteObjects, ListObjectsV2, multipart upload, presigned URLs (GET/HEAD/PUT/DELETE), CORS, lifecycle (the <code>...Configuration</code> calls), SSE-C, conditional writes (<code>If-None-Match: *</code> is atomic), storage classes STANDARD and STANDARD_IA</td><td>Versioning, Object Lock API (R2 has its own bucket locks instead), bucket policies, ACLs, public access block, object and bucket tagging, SSE-KMS, website hosting, replication, S3 event notifications API (R2 has its own), presigned POST</td></tr>
</table>
<blockquote>⚠️ The most common migration break: code that calls <code>PutObjectAcl</code>, sets <code>x-amz-acl: public-read</code>, or relies on <code>GetBucketVersioning</code>. Grep your code for <code>acl</code>, <code>Tagging</code> and <code>Versioning</code> before moving. Public access in R2 is a bucket setting, not a per-object ACL.</blockquote>`,
`<p>R2 מדבר S3 API בכתובת <code>https://&lt;ACCOUNT_ID&gt;.r2.cloudflarestorage.com</code> עם region בשם <code>auto</code> (גם region ריק או <code>us-east-1</code> ממופים ל-<code>auto</code>). יוצרים R2 API token (הרשאת Object Read &amp; Write, מוגבלת ל-buckets מסוימים), ומקבלים Access Key ID ו-Secret Access Key שכל SDK של S3 מקבל. הכתיבות הן strongly consistent: PUT שהצליח נראה מיד ב-GET וב-LIST הבאים, מכל מקום.</p>
<pre># aws CLI: a profile just for R2
aws configure --profile r2        # paste the R2 access key + secret, region: auto
export R2=https://$ACCOUNT_ID.r2.cloudflarestorage.com
aws s3 ls --endpoint-url $R2 --profile r2
aws s3 cp ./report.csv s3://exports/2026/12/report.csv --endpoint-url $R2 --profile r2

# boto3
import boto3
s3 = boto3.client("s3", endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
                  aws_access_key_id=key_id, aws_secret_access_key=secret, region_name="auto")</pre>
<table>
<tr><th>נתמך</th><th>לא נתמך (סוף 2026, לפי דף התאימות ל-S3)</th></tr>
<tr><td>Get/Put/Head/Delete/Copy של אובייקט, DeleteObjects, ListObjectsV2, multipart upload, presigned URLs (GET/HEAD/PUT/DELETE), CORS, lifecycle (הקריאות של <code>...Configuration</code>), SSE-C, כתיבות מותנות (<code>If-None-Match: *</code> אטומי), storage classes מסוג STANDARD ו-STANDARD_IA</td><td>Versioning, ה-API של Object Lock (ל-R2 יש במקום זה bucket locks משלו), bucket policies, ACLs, public access block, tagging של אובייקטים ו-buckets, SSE-KMS, website hosting, replication, ה-API של S3 event notifications (ל-R2 יש מנגנון משלו), presigned POST</td></tr>
</table>
<blockquote>⚠️ השבירה הכי נפוצה במיגרציה: קוד שקורא ל-<code>PutObjectAcl</code>, שולח <code>x-amz-acl: public-read</code> או מסתמך על <code>GetBucketVersioning</code>. לפני המעבר תעשה grep בקוד על <code>acl</code>, <code>Tagging</code> ו-<code>Versioning</code>. ב-R2 גישה ציבורית היא הגדרה של ה-bucket, לא ACL לכל אובייקט.</blockquote>`
        )
      },
      {
        h: T("Pricing: operations, not egress", "תמחור: משלמים על פעולות, לא על egress"),
        body: T(
`<p>Three meters, no egress line. Numbers from the R2 pricing page in December 2026; <strong>check the pricing page</strong> before you quote them.</p>
<table>
<tr><th></th><th>Standard</th><th>Infrequent Access</th></tr>
<tr><td>Storage</td><td>$0.015/GB-month for existing subscriptions; the page lists $0.0185 for subscriptions started from Jan 1, 2027</td><td>$0.01/GB-month</td></tr>
<tr><td>Class A (PutObject, CopyObject, ListObjects, multipart parts, CORS/lifecycle changes)</td><td>$4.50 / million</td><td>$9.00 / million</td></tr>
<tr><td>Class B (GetObject, HeadObject)</td><td>$0.36 / million</td><td>$0.90 / million</td></tr>
<tr><td>Data retrieval</td><td>none</td><td>$0.01/GB</td></tr>
<tr><td>Minimum storage duration</td><td>none</td><td>30 days</td></tr>
<tr><td>Egress to the internet</td><td>free</td><td>free</td></tr>
</table>
<p>DeleteObject and AbortMultipartUpload are free. Free tier (Standard only): 10 GB-month, 1M Class A, 10M Class B per month.</p>
<p><strong>What actually drives the bill:</strong> LIST is Class A, the expensive class. A sync tool that lists the whole bucket every minute, or an app that lists to "check if a file exists" (use HEAD, Class B), can cost more than the storage. Small objects are expensive per byte: 1 billion 2 KB thumbnails is 2 TB (about $30 of storage) but $4,500 just to upload them. Multipart uploads charge one Class A per part, so 5 MB parts on a 5 GB file means about 1,000 Class A operations.</p>
<blockquote>💡 Infrequent Access fits backups and old exports that are read rarely. It is wrong for anything served publicly: every read pays $0.01/GB retrieval, which is exactly the egress-style bill you came to R2 to avoid.</blockquote>`,
`<p>שלושה מונים, ואין שורה של egress. המספרים מדף התמחור של R2 בדצמבר 2026; <strong>תבדוק בדף התמחור</strong> לפני שאתה מצטט אותם.</p>
<table>
<tr><th></th><th>Standard</th><th>Infrequent Access</th></tr>
<tr><td>אחסון</td><td>$0.015 ל-GB לחודש למנויים קיימים; הדף מציין $0.0185 למנויים שמתחילים מ-1 בינואר 2027</td><td>$0.01 ל-GB לחודש</td></tr>
<tr><td>Class A (PutObject, CopyObject, ListObjects, חלקים של multipart, שינויי CORS ו-lifecycle)</td><td>$4.50 למיליון</td><td>$9.00 למיליון</td></tr>
<tr><td>Class B (GetObject, HeadObject)</td><td>$0.36 למיליון</td><td>$0.90 למיליון</td></tr>
<tr><td>שליפת data</td><td>אין</td><td>$0.01 ל-GB</td></tr>
<tr><td>זמן אחסון מינימלי</td><td>אין</td><td>30 יום</td></tr>
<tr><td>Egress לאינטרנט</td><td>חינם</td><td>חינם</td></tr>
</table>
<p>DeleteObject ו-AbortMultipartUpload חינם. ה-free tier (רק ב-Standard): 10 GB לחודש, מיליון Class A ו-10 מיליון Class B בחודש.</p>
<p><strong>מה באמת מזיז את החשבון:</strong> LIST הוא Class A, המחלקה היקרה. כלי סנכרון שעושה list לכל ה-bucket כל דקה, או אפליקציה שעושה list כדי "לבדוק אם קובץ קיים" (בשביל זה יש HEAD, שהוא Class B), יכולים לעלות יותר מהאחסון. אובייקטים קטנים יקרים לכל byte: מיליארד thumbnails של 2 KB הם 2 TB (בערך $30 אחסון), אבל $4,500 רק כדי להעלות אותם. ב-multipart משלמים Class A על כל חלק, אז קובץ של 5 GB בחלקים של 5 MB הוא בערך 1,000 פעולות Class A.</p>
<blockquote>💡 Infrequent Access מתאים לגיבויים ול-exports ישנים שכמעט לא קוראים. הוא לא מתאים לשום דבר שמוגש לציבור: כל קריאה משלמת $0.01 ל-GB על שליפה, וזה בדיוק חשבון בסגנון egress שבגללו עברת ל-R2.</blockquote>`
        )
      },
      {
        h: T("Public access, presigned URLs and CORS", "גישה ציבורית, presigned URLs ו-CORS"),
        body: T(
`<p>Buckets are private by default. There are three ways out, and they behave very differently:</p>
<table>
<tr><th>Path</th><th>What you get</th><th>Use it for</th></tr>
<tr><td><code>pub-&lt;hash&gt;.r2.dev</code> dev URL</td><td>Public, rate-limited, <strong>no caching, no WAF, no Access</strong>. A CNAME to it is unsupported.</td><td>Testing only</td></tr>
<tr><td>Custom domain (zone in the same Cloudflare account)</td><td>Public through the Cloudflare edge: cache (only some file types by default; a Cache Rule to cache everything), WAF, rate limiting, bot rules, analytics</td><td>Public assets in production</td></tr>
<tr><td>Presigned URL on the S3 endpoint</td><td>One object, one method, 1 s to 7 days, signed with an R2 API key. Does <strong>not</strong> work on custom domains.</td><td>Private downloads and direct browser uploads</td></tr>
</table>
<pre>npx wrangler r2 bucket dev-url get assets           # is r2.dev on?
npx wrangler r2 bucket dev-url disable assets
npx wrangler r2 bucket domain add assets --domain cdn.shop.example --zone-id $ZONE_ID

# presigned GET, 15 minutes (aws CLI presign only does GET; use an SDK for PUT)
aws s3 presign s3://exports/2026/12/report.csv --expires-in 900 --endpoint-url $R2 --profile r2

# CORS for direct browser uploads with presigned PUT (wrangler format)
cat &gt; cors.json &lt;&lt;'EOF'
{ "rules": [ { "allowed": { "origins": ["https://app.shop.example"],
                            "methods": ["PUT", "GET"], "headers": ["content-type"] },
               "exposeHeaders": ["ETag"], "maxAgeSeconds": 3600 } ] }
EOF
npx wrangler r2 bucket cors set uploads --file cors.json</pre>
<p>Disabling one path does not disable the others: turning off r2.dev leaves the custom domain public, and putting WAF or Cloudflare Access on the custom domain does nothing if r2.dev is still on. A presigned URL is a bearer token until it expires; to revoke all of them early, delete or roll the API token that signed them. Workers bindings cannot create presigned URLs; use <code>aws4fetch</code> or the AWS SDK v3 inside the Worker.</p>
<blockquote>⚠️ Public buckets cannot list their root, but that is not privacy: anyone who learns or guesses a key (sequential invoice numbers, dates) downloads it. Never mix public assets and private files in one bucket.</blockquote>`,
`<p>Buckets פרטיים כברירת מחדל. יש שלוש דרכים החוצה, וכל אחת מתנהגת אחרת לגמרי:</p>
<table>
<tr><th>דרך</th><th>מה מקבלים</th><th>למה זה מתאים</th></tr>
<tr><td>כתובת dev בצורה <code>pub-&lt;hash&gt;.r2.dev</code></td><td>ציבורי, עם rate limit, <strong>בלי cache, בלי WAF ובלי Access</strong>. CNAME אליה לא נתמך.</td><td>רק לבדיקות</td></tr>
<tr><td>Custom domain (zone באותו חשבון Cloudflare)</td><td>ציבורי דרך ה-edge של Cloudflare: cache (רק לחלק מסוגי הקבצים כברירת מחדל; Cache Rule כדי לשמור הכל), WAF, rate limiting, חוקי bots ו-analytics</td><td>נכסים ציבוריים בפרודקשן</td></tr>
<tr><td>Presigned URL על ה-endpoint של S3</td><td>אובייקט אחד, method אחד, משנייה ועד 7 ימים, חתום עם מפתח R2 API. <strong>לא</strong> עובד על custom domains.</td><td>הורדות פרטיות והעלאה ישירה מהדפדפן</td></tr>
</table>
<pre>npx wrangler r2 bucket dev-url get assets           # is r2.dev on?
npx wrangler r2 bucket dev-url disable assets
npx wrangler r2 bucket domain add assets --domain cdn.shop.example --zone-id $ZONE_ID

# presigned GET, 15 minutes (aws CLI presign only does GET; use an SDK for PUT)
aws s3 presign s3://exports/2026/12/report.csv --expires-in 900 --endpoint-url $R2 --profile r2

# CORS for direct browser uploads with presigned PUT (wrangler format)
cat &gt; cors.json &lt;&lt;'EOF'
{ "rules": [ { "allowed": { "origins": ["https://app.shop.example"],
                            "methods": ["PUT", "GET"], "headers": ["content-type"] },
               "exposeHeaders": ["ETag"], "maxAgeSeconds": 3600 } ] }
EOF
npx wrangler r2 bucket cors set uploads --file cors.json</pre>
<p>כיבוי של דרך אחת לא מכבה את האחרות: כיבוי של r2.dev משאיר את ה-custom domain ציבורי, ו-WAF או Cloudflare Access על ה-custom domain לא עוזרים בכלום אם r2.dev עדיין פתוח. Presigned URL הוא bearer token עד שהוא פג. כדי לבטל את כולם מוקדם, מוחקים או מחליפים את ה-API token שחתם עליהם. Bindings של Workers לא יודעים ליצור presigned URLs, אז בתוך ה-Worker משתמשים ב-<code>aws4fetch</code> או ב-AWS SDK v3.</p>
<blockquote>⚠️ Bucket ציבורי לא מציג list של השורש, אבל זו לא פרטיות: מי שיודע או מנחש key (מספרי חשבוניות רצים, תאריכים) מוריד אותו. אף פעם אל תערבב נכסים ציבוריים וקבצים פרטיים באותו bucket.</blockquote>`
        )
      },
      {
        h: T("Lifecycle, bucket locks, events and location", "Lifecycle, bucket locks, events ומיקום"),
        body: T(
`<p><strong>Lifecycle rules</strong> expire objects, move them to Infrequent Access, and abort stale multipart uploads (always add that one). <strong>Versioning does not exist</strong>: an overwrite or delete is final. For immutability R2 has <strong>bucket locks</strong>: rules per prefix that block delete and overwrite for N days, until a date, or indefinitely (up to 1,000 rules; the strictest wins; locks beat lifecycle). They do not block new keys, so ransomware-style "write a new encrypted copy" is still possible; locks protect what is already there.</p>
<pre>npx wrangler r2 bucket lifecycle add exports expire-exports exports/ --expire-days 30
npx wrangler r2 bucket lifecycle add backups to-ia db/ --ia-transition-days 30
npx wrangler r2 bucket lifecycle add uploads abort-mpu --abort-multipart-days 1
npx wrangler r2 bucket lock add backups keep-90d db/ --retention-days 90

# event notifications go to a Cloudflare Queue (at-least-once, consumed by a Worker or HTTP pull)
npx wrangler queues create uploads-events
npx wrangler r2 bucket notification create uploads --event-types object-create --queue uploads-events --suffix .jpg</pre>
<p>A notification message carries <code>account</code>, <code>bucket</code>, <code>action</code> (PutObject, CopyObject, CompleteMultipartUpload, DeleteObject, LifecycleDeletion), <code>object.key/size/eTag</code> and <code>eventTime</code>. Up to 100 rules per bucket and 5,000 messages/s per queue.</p>
<p><strong>Where the bytes live.</strong> A <em>location hint</em> (<code>wnam</code>, <code>enam</code>, <code>weur</code>, <code>eeur</code>, <code>apac</code>, <code>oc</code>) is best effort. A <em>jurisdiction</em> (<code>eu</code>, <code>us</code>, <code>fedramp</code>) is a guarantee, cannot be changed after creation, and has its own endpoint: <code>https://&lt;ACCOUNT_ID&gt;.eu.r2.cloudflarestorage.com</code>. Every wrangler command for that bucket needs <code>--jurisdiction eu</code>, or it says the bucket does not exist.</p>
<pre>npx wrangler r2 bucket create invoices-eu --jurisdiction eu
npx wrangler r2 bucket create media --location weur</pre>
<blockquote>💡 R2 stores each object in one region (with durability inside it) and serves reads globally through Cloudflare's network. There is no cross-region replication feature to switch on; if you need a second copy elsewhere, you copy it yourself (event notification + Worker, or a second provider).</blockquote>`,
`<p><strong>Lifecycle rules</strong> מוחקים אובייקטים, מעבירים אותם ל-Infrequent Access ומבטלים multipart uploads תקועים (את האחרון תמיד תוסיף). <strong>Versioning לא קיים</strong>: דריסה או מחיקה הן סופיות. בשביל immutability יש ל-R2 את <strong>bucket locks</strong>: חוקים לפי prefix שחוסמים מחיקה ודריסה ל-N ימים, עד תאריך, או לתמיד (עד 1,000 חוקים; החמור ביותר מנצח; lock גובר על lifecycle). הם לא חוסמים keys חדשים, כך שמתקפה בסגנון ransomware שכותבת עותק מוצפן חדש עדיין אפשרית; ה-locks מגינים על מה שכבר קיים.</p>
<pre>npx wrangler r2 bucket lifecycle add exports expire-exports exports/ --expire-days 30
npx wrangler r2 bucket lifecycle add backups to-ia db/ --ia-transition-days 30
npx wrangler r2 bucket lifecycle add uploads abort-mpu --abort-multipart-days 1
npx wrangler r2 bucket lock add backups keep-90d db/ --retention-days 90

# event notifications go to a Cloudflare Queue (at-least-once, consumed by a Worker or HTTP pull)
npx wrangler queues create uploads-events
npx wrangler r2 bucket notification create uploads --event-types object-create --queue uploads-events --suffix .jpg</pre>
<p>הודעת notification מכילה <code>account</code>, <code>bucket</code>, <code>action</code> (PutObject, CopyObject, CompleteMultipartUpload, DeleteObject, LifecycleDeletion), את <code>object.key/size/eTag</code> ואת <code>eventTime</code>. עד 100 חוקים ל-bucket ו-5,000 הודעות בשנייה לכל queue.</p>
<p><strong>איפה ה-bytes יושבים.</strong> <em>Location hint</em> (<code>wnam</code>, <code>enam</code>, <code>weur</code>, <code>eeur</code>, <code>apac</code>, <code>oc</code>) הוא best effort. <em>Jurisdiction</em> (<code>eu</code>, <code>us</code>, <code>fedramp</code>) הוא התחייבות, אי אפשר לשנות אותו אחרי היצירה, ויש לו endpoint משלו: <code>https://&lt;ACCOUNT_ID&gt;.eu.r2.cloudflarestorage.com</code>. כל פקודת wrangler על bucket כזה צריכה <code>--jurisdiction eu</code>, אחרת היא תגיד שה-bucket לא קיים.</p>
<pre>npx wrangler r2 bucket create invoices-eu --jurisdiction eu
npx wrangler r2 bucket create media --location weur</pre>
<blockquote>💡 R2 שומר כל אובייקט ב-region אחד (עם שרידות בתוכו) ומגיש קריאות לכל העולם דרך הרשת של Cloudflare. אין יכולת replication בין regions שאפשר פשוט להדליק. אם אתה צריך עותק שני במקום אחר, אתה מעתיק בעצמך (event notification עם Worker, או ספק נוסף).</blockquote>`
        )
      },
      {
        h: T("Migrating in: Super Slurper and Sippy", "מיגרציה פנימה: Super Slurper ו-Sippy"),
        body: T(
`<p>Two tools, two strategies. Both are free tools, but you still pay the <em>source</em> provider's egress and request fees, and R2 Class A operations for the writes.</p>
<table>
<tr><th></th><th>Super Slurper</th><th>Sippy</th></tr>
<tr><td>Model</td><td>Bulk copy job, all at once</td><td>Copy on read: a GET for a key missing in R2 is served from the source and copied into R2</td></tr>
<tr><td>Sources</td><td>S3, GCS, R2, S3-compatible (B2, Wasabi, Spaces...)</td><td>S3, GCS, Azure Blob, S3-compatible</td></tr>
<tr><td>Egress cost</td><td>Pay source egress for everything, once</td><td>Pay source egress only for objects actually requested, on requests you were paying for anyway</td></tr>
<tr><td>Catches</td><td>Objects over 1 TB and Glacier/Deep Archive tiers are skipped; default is overwrite</td><td>HEAD does not copy; later changes in the source are not re-copied; a key deleted in R2 is copied back on the next GET</td></tr>
</table>
<pre># Sippy: point the app at R2, let traffic pull the hot set over
npx wrangler r2 bucket sippy enable media     # interactive: provider, source bucket, credentials
npx wrangler r2 bucket sippy get media</pre>
<p>The usual production recipe: enable Sippy, switch writes and reads to R2 (so new objects land only in R2), let a few weeks of traffic copy the hot objects, then run Super Slurper with <em>skip existing</em> for the long tail, verify counts, and disable Sippy. Write a short-lived freeze on deletes during the switch, or a delete in R2 resurrects from the source.</p>`,
`<p>שני כלים, שתי אסטרטגיות. שניהם חינמיים, אבל עדיין משלמים ל<em>ספק המקור</em> על egress ועל requests, ול-R2 על פעולות Class A של הכתיבה.</p>
<table>
<tr><th></th><th>Super Slurper</th><th>Sippy</th></tr>
<tr><td>מודל</td><td>Job של העתקה גורפת, הכל בבת אחת</td><td>העתקה בקריאה: GET ל-key שחסר ב-R2 מוגש מהמקור ומועתק ל-R2</td></tr>
<tr><td>מקורות</td><td>S3, GCS, R2, תואמי S3 (B2, Wasabi, Spaces...)</td><td>S3, GCS, Azure Blob, תואמי S3</td></tr>
<tr><td>עלות egress</td><td>משלמים egress של המקור על הכל, פעם אחת</td><td>משלמים egress של המקור רק על אובייקטים שבאמת נקראו, בבקשות שעליהן שילמת בכל מקרה</td></tr>
<tr><td>מלכודות</td><td>אובייקטים מעל 1 TB ו-tiers של Glacier ו-Deep Archive מדולגים; ברירת המחדל היא דריסה</td><td>HEAD לא מעתיק; שינויים מאוחרים במקור לא מועתקים שוב; key שנמחק ב-R2 חוזר מהמקור ב-GET הבא</td></tr>
</table>
<pre># Sippy: point the app at R2, let traffic pull the hot set over
npx wrangler r2 bucket sippy enable media     # interactive: provider, source bucket, credentials
npx wrangler r2 bucket sippy get media</pre>
<p>המתכון המקובל בפרודקשן: מדליקים Sippy, מעבירים את הכתיבות והקריאות ל-R2 (כך שאובייקטים חדשים נוחתים רק ב-R2), נותנים לכמה שבועות של traffic להעתיק את האובייקטים החמים, ואז מריצים Super Slurper עם <em>skip existing</em> בשביל הזנב הארוך, מאמתים ספירות ומכבים את Sippy. בזמן המעבר תקפיא מחיקות לזמן קצר, אחרת מחיקה ב-R2 קמה לתחייה מהמקור.</p>`
        )
      },
      {
        h: T("Worked example: an egress-heavy workload", "דוגמה מחושבת: workload עם הרבה egress"),
        body: T(
`<p>A download site: 5 TB stored, 50 TB/month served to the internet, 100M downloads (GETs), 1M uploads. Illustrative list prices in USD, US/EU regions, December 2026; <strong>check each pricing page</strong>, and remember committed-use discounts and flat-rate CDN plans change the picture.</p>
<table>
<tr><th>Line</th><th>R2 + custom domain</th><th>S3 + CloudFront</th><th>Azure Blob Hot (direct)</th></tr>
<tr><td>Storage 5 TB</td><td>~$75</td><td>~$115 ($0.023/GB)</td><td>~$90-105</td></tr>
<tr><td>Egress 50 TB</td><td>$0</td><td>~$4,000 (tiered ~$0.085 then ~$0.080/GB)</td><td>~$4,200 (~$0.087 then ~$0.083/GB)</td></tr>
<tr><td>Read requests 100M</td><td>≤ $36 (Class B; cache hits cost nothing)</td><td>~$100 CloudFront HTTPS requests</td><td>~$45</td></tr>
<tr><td>Writes 1M</td><td>$4.50</td><td>~$5</td><td>~$6</td></tr>
<tr><td><strong>Total / month</strong></td><td><strong>~$115</strong></td><td><strong>~$4,200</strong></td><td><strong>~$4,350</strong></td></tr>
</table>
<p>The gap is almost all egress. Flip the workload and the gap closes: 50 TB stored and read 1 TB/month by a compute cluster in the same AWS region costs nearly nothing in S3 egress (same-region transfer is free), while R2 would add internet latency and Class B fees from inside AWS. See <em>cloud-data-transfer-costs</em> for where egress hides in the big three.</p>
<blockquote>💡 Rule of thumb: R2 wins when bytes leave to users or to <em>other</em> clouds. S3/Blob win when the readers sit in the same region and you need the richer feature set (versioning, policies, replication, analytics integrations).</blockquote>`,
`<p>אתר הורדות: 5 TB באחסון, 50 TB בחודש שמוגשים לאינטרנט, 100 מיליון הורדות (GET-ים) ומיליון העלאות. מחירי מחירון להמחשה בדולרים, regions בארה"ב ובאירופה, דצמבר 2026. <strong>תבדוק כל דף תמחור</strong>, ותזכור שהנחות על התחייבות ותוכניות CDN במחיר קבוע משנות את התמונה.</p>
<table>
<tr><th>שורה</th><th>R2 עם custom domain</th><th>S3 עם CloudFront</th><th>Azure Blob Hot (ישיר)</th></tr>
<tr><td>אחסון 5 TB</td><td>~$75</td><td>~$115 ($0.023 ל-GB)</td><td>~$90-105</td></tr>
<tr><td>Egress של 50 TB</td><td>$0</td><td>~$4,000 (מדורג: ~$0.085 ואז ~$0.080 ל-GB)</td><td>~$4,200 (~$0.087 ואז ~$0.083 ל-GB)</td></tr>
<tr><td>100 מיליון קריאות</td><td>עד $36 (Class B; cache hits לא עולים כלום)</td><td>~$100 על HTTPS requests של CloudFront</td><td>~$45</td></tr>
<tr><td>מיליון כתיבות</td><td>$4.50</td><td>~$5</td><td>~$6</td></tr>
<tr><td><strong>סה"כ לחודש</strong></td><td><strong>~$115</strong></td><td><strong>~$4,200</strong></td><td><strong>~$4,350</strong></td></tr>
</table>
<p>כמעט כל הפער הוא egress. תהפוך את ה-workload והפער נסגר: 50 TB באחסון שקלאסטר compute באותו region של AWS קורא מהם 1 TB בחודש עולים כמעט אפס egress ב-S3 (העברה באותו region חינם), בעוד ש-R2 יוסיף latency של אינטרנט ועלויות Class B מתוך AWS. בשיעור <em>cloud-data-transfer-costs</em> תמצא איפה ה-egress מתחבא אצל שלושת הגדולים.</p>
<blockquote>💡 כלל אצבע: R2 מנצח כשה-bytes יוצאים למשתמשים או לעננים <em>אחרים</em>. S3 ו-Blob מנצחים כשהקוראים יושבים באותו region ואתה צריך את סט היכולות העשיר (versioning, policies, replication, אינטגרציות analytics).</blockquote>`
        )
      }
    ],
    diagram:
`             PUT / LIST (Class A)        GET / HEAD (Class B)
  app/CI ───────────────────────►  R2 bucket  ◄──────────────── Worker binding (env.FILES)
  (S3 API, region=auto)            (one region,
                                    strong consistency)
                                        │
          ┌─────────────────────────────┼──────────────────────────────┐
          ▼                             ▼                              ▼
  pub-<hash>.r2.dev            cdn.shop.example                 <acct>.r2.cloudflarestorage.com
  dev only: no cache,          custom domain: cache,            presigned URL: one object,
  no WAF, rate-limited         WAF, rate limits, logs           one method, <= 7 days
          │                             │                              │
          └──────────── egress to the internet: $0 on every path ──────┘

  events: object-create / object-delete ──► Queue ──► consumer Worker (thumbnails, indexing)`,
    handsOn: [
      { cmd: "npx wrangler r2 bucket create demo-r2 --location weur && npx wrangler r2 object put demo-r2/hello.txt --file ./hello.txt --remote", what: T("Create a bucket with a location hint and upload a file. Pass <code>--remote</code>: Wrangler 4 object commands otherwise act on the local dev store.", "ליצור bucket עם location hint ולהעלות קובץ. תעביר <code>--remote</code>: אחרת פקודות האובייקטים של Wrangler 4 עובדות על ה-store המקומי של dev.") },
      { cmd: "aws s3 ls s3://demo-r2 --endpoint-url https://$ACCOUNT_ID.r2.cloudflarestorage.com --profile r2", what: T("Read the same bucket with the plain aws CLI through the S3 endpoint, using an R2 API token as the access key.", "לקרוא את אותו bucket עם aws CLI רגיל דרך ה-endpoint של S3, עם R2 API token בתור access key.") },
      { cmd: "aws s3 presign s3://demo-r2/hello.txt --expires-in 300 --endpoint-url https://$ACCOUNT_ID.r2.cloudflarestorage.com --profile r2 | xargs curl -s", what: T("Generate a 5-minute presigned GET and fetch it. Change one character in the URL and watch it fail with SignatureDoesNotMatch.", "ליצור presigned GET ל-5 דקות ולמשוך אותו. תשנה תו אחד ב-URL ותראה שזה נכשל עם SignatureDoesNotMatch.") },
      { cmd: "npx wrangler r2 bucket lifecycle add demo-r2 abort-mpu --abort-multipart-days 1 && npx wrangler r2 bucket lifecycle list demo-r2", what: T("Add the lifecycle rule every bucket should have, and list the rules (new buckets come with a default multipart-abort rule; compare).", "להוסיף את חוק ה-lifecycle שכל bucket צריך, ולהציג את החוקים (buckets חדשים מגיעים עם חוק ברירת מחדל לביטול multipart; תשווה).") },
      { cmd: "npx wrangler r2 bucket dev-url get demo-r2 && npx wrangler r2 bucket domain list demo-r2", what: T("Audit every public path of a bucket: the r2.dev URL and each custom domain. Run this on every bucket that holds private data.", "לבדוק את כל הדרכים הציבוריות של bucket: כתובת ה-r2.dev וכל custom domain. תריץ את זה על כל bucket שמחזיק data פרטי.") }
    ],
    mnemonic: T(
      "R2 = Reads and Room cost money, Roads out are free. A for Add (writes, lists), B for Bring (reads).",
      "ב-R2 משלמים על מדפים ועל הליכה למדף, השער החוצה חינם. A זה כתיבה ו-list, B זה קריאה."
    ),
    pitfalls: [
      T("Leaving the r2.dev URL on after adding a custom domain with WAF or Access. The bucket stays fully public through r2.dev, bypassing every rule you set on the domain.", "להשאיר את כתובת ה-r2.dev פתוחה אחרי שהוספת custom domain עם WAF או Access. ה-bucket נשאר ציבורי לגמרי דרך r2.dev ועוקף כל חוק שהגדרת על ה-domain."),
      T("Assuming versioning protects you. R2 has none: an overwrite or a bad lifecycle rule deletes for good. Use bucket locks for backups and keep a second copy elsewhere for anything you cannot lose.", "להניח ש-versioning מגן עליך. ב-R2 אין versioning: דריסה או lifecycle rule שגוי מוחקים לתמיד. תשתמש ב-bucket locks לגיבויים ותשמור עותק נוסף במקום אחר לכל דבר שאסור לאבד."),
      T("Paying Class A for LIST in a hot loop: sync tools and 'does it exist?' checks that list instead of HEAD can cost more than storage and egress combined.", "לשלם Class A על LIST בלולאה חמה: כלי סנכרון ובדיקות של 'האם זה קיים' שעושים list במקום HEAD יכולים לעלות יותר מהאחסון וה-egress ביחד."),
      T("Putting publicly served content in Infrequent Access. Every read pays $0.01/GB retrieval plus a minimum 30-day storage charge, which brings back the egress bill in another name.", "לשים תוכן שמוגש לציבור ב-Infrequent Access. כל קריאה משלמת $0.01 ל-GB על שליפה, ועוד חיוב מינימלי של 30 יום אחסון, וזה מחזיר את חשבון ה-egress בשם אחר.")
    ],
    interview: [
      {
        q: T("A team wants to move a 200 TB media library from S3 to R2 without downtime and without paying 200 TB of egress up front. How?", "צוות רוצה להעביר ספריית מדיה של 200 TB מ-S3 ל-R2 בלי downtime ובלי לשלם מראש על 200 TB של egress. איך?"),
        a: T("Enable Sippy on the R2 bucket with S3 as the source, switch the app's reads and writes to R2 (new uploads go only to R2). Hot objects get copied on first read, on requests whose egress you were paying anyway. After a few weeks run Super Slurper with skip-existing for the cold tail (that part does pay S3 egress once), check object counts and sizes, then disable Sippy. Freeze deletes during the window, because a key deleted in R2 is copied back from S3 on the next GET. Grep the code for ACLs, tagging and versioning calls first; those fail on R2.", "מדליקים Sippy על ה-bucket ב-R2 עם S3 כמקור, ומעבירים את הקריאות והכתיבות של האפליקציה ל-R2 (העלאות חדשות הולכות רק ל-R2). אובייקטים חמים מועתקים בקריאה הראשונה, בבקשות שעל ה-egress שלהן שילמת בכל מקרה. אחרי כמה שבועות מריצים Super Slurper עם skip existing בשביל הזנב הקר (על החלק הזה כן משלמים egress של S3 פעם אחת), בודקים ספירת אובייקטים וגדלים, ומכבים את Sippy. בזמן החלון מקפיאים מחיקות, כי key שנמחק ב-R2 מועתק חזרה מ-S3 ב-GET הבא. לפני הכל עושים grep בקוד על קריאות ACL, tagging ו-versioning, כי הן נכשלות ב-R2.")
      },
      {
        q: T("How do you serve private invoices from R2 to logged-in users, and why not the custom domain?", "איך מגישים חשבוניות פרטיות מ-R2 למשתמשים מחוברים, ולמה לא דרך ה-custom domain?"),
        a: T("Keep invoices in a bucket with no public access at all. After the app checks the session and ownership, it returns a presigned GET URL for that one key with a short expiry (minutes), signed by an API token scoped to that bucket, or a Worker with an R2 binding streams the object after its own auth check. Presigned URLs do not work on custom domains, and a public custom domain would expose every key to anyone who guesses it; protecting it needs WAF HMAC token validation or Access, which is more moving parts than a presigned URL.", "שומרים את החשבוניות ב-bucket בלי שום גישה ציבורית. אחרי שהאפליקציה בודקת session ובעלות, היא מחזירה presigned GET URL ל-key הזה בלבד עם תפוגה קצרה (דקות), חתום ב-API token שמוגבל ל-bucket הזה. לחלופין, Worker עם R2 binding מזרים את האובייקט אחרי בדיקת הרשאה משלו. Presigned URLs לא עובדים על custom domains, ו-custom domain ציבורי היה חושף כל key למי שמנחש אותו. כדי להגן עליו צריך אימות HMAC token ב-WAF או Access, וזה יותר חלקים זזים מ-presigned URL.")
      }
    ],
    quiz: [
      {
        q: T("Which operation is billed as Class A on R2?", "איזו פעולה מחויבת כ-Class A ב-R2?"),
        options: [T("GetObject", "GetObject"), T("HeadObject", "HeadObject"), T("ListObjectsV2", "ListObjectsV2"), T("DeleteObject", "DeleteObject")],
        answer: 2,
        explain: T("LIST is Class A (with PUT, COPY and multipart calls). GET and HEAD are Class B, and DeleteObject is free.", "LIST הוא Class A (יחד עם PUT, COPY וקריאות multipart). GET ו-HEAD הם Class B, ו-DeleteObject חינם.")
      },
      {
        q: T("You added WAF rules and Cloudflare Access to the bucket's custom domain. What can still expose the files?", "הוספת חוקי WAF ו-Cloudflare Access ל-custom domain של ה-bucket. מה עדיין יכול לחשוף את הקבצים?"),
        options: [T("The S3 endpoint, which is public by default", "ה-endpoint של S3, שהוא ציבורי כברירת מחדל"), T("The r2.dev development URL, if it is still enabled", "כתובת ה-dev של r2.dev, אם היא עדיין פתוחה"), T("Event notifications", "Event notifications"), T("Lifecycle rules", "Lifecycle rules")],
        answer: 1,
        explain: T("Each public path is independent. r2.dev has no WAF, cache or Access, so if it stays on it bypasses everything on the domain. The S3 endpoint always requires a signature.", "כל דרך ציבורית עצמאית. ל-r2.dev אין WAF, cache או Access, אז אם היא נשארת פתוחה היא עוקפת את כל מה שעל ה-domain. ה-endpoint של S3 תמיד דורש חתימה.")
      },
      {
        q: T("During a Sippy migration someone deletes a bad object from R2 but not from the S3 source. What happens on the next GET?", "באמצע מיגרציה עם Sippy מישהו מוחק אובייקט פגום מ-R2 אבל לא מה-S3 של המקור. מה קורה ב-GET הבא?"),
        options: [T("404, the object is gone", "404, האובייקט נעלם"), T("R2 returns the deleted version from its version history", "R2 מחזיר את הגרסה שנמחקה מה-version history שלו"), T("Sippy serves it from S3 and copies it back into R2", "Sippy מגיש אותו מ-S3 ומעתיק אותו חזרה ל-R2"), T("The GET fails with a conflict error", "ה-GET נכשל עם שגיאת conflict")],
        answer: 2,
        explain: T("Sippy copies on read any key missing from R2, so the deleted object comes back from the source. Delete it in both places, or freeze deletes until the migration ends.", "Sippy מעתיק בקריאה כל key שחסר ב-R2, אז האובייקט שנמחק חוזר מהמקור. צריך למחוק בשני המקומות, או להקפיא מחיקות עד סוף המיגרציה.")
      },
      {
        q: T("A bucket must keep EU customer files inside the EU, guaranteed. What do you set?", "Bucket חייב להשאיר קבצים של לקוחות מה-EU בתוך ה-EU, עם התחייבות. מה מגדירים?"),
        options: [T("Jurisdiction eu at creation time", "Jurisdiction מסוג eu בזמן היצירה"), T("Location hint weur", "Location hint מסוג weur"), T("A lifecycle rule that moves objects to EU storage", "Lifecycle rule שמעביר אובייקטים לאחסון באירופה"), T("A custom domain on a .eu zone", "Custom domain על zone עם סיומת eu")],
        answer: 0,
        explain: T("Only a jurisdiction is a guarantee, and it is fixed at creation with its own endpoint. A location hint is best effort.", "רק jurisdiction הוא התחייבות, והוא נקבע ביצירה עם endpoint משלו. Location hint הוא best effort.")
      }
    ],
    related: ["s3-deep", "cloud-storage-lifecycle", "cloud-data-transfer-costs", "cdn-production", "static-site-hosting", "cloudflare-workers-edge-stack", "cloudflare-pages-deep", "static-platforms-compare"]
  });

  /* ------------------------------------------------------------------ */
  INFRA.lessons.push({
    id: "cloudflare-workers-edge-stack",
    track: "cloud",
    order: 164,
    icon: "⚡",
    level: 3,
    minutes: 18,
    title: T("Building on the Edge: Workers, KV, D1, Durable Objects, Queues, Hyperdrive", "לבנות על ה-edge: Workers, KV, D1, Durable Objects, Queues ו-Hyperdrive"),
    tldr: T(
      "A Worker is your code in a V8 isolate in every Cloudflare city, billed by CPU time, not wall time. Bindings give it state, and each binding has a different consistency contract: KV is eventually consistent (up to ~60 s), D1 is SQLite with a primary and optional read replicas, Durable Objects are single-threaded and strongly consistent per object, R2 is strongly consistent blobs. Pick by contract, and keep heavy or regulated work in a regional core behind the edge.",
      "Worker הוא הקוד שלך ב-V8 isolate בכל עיר של Cloudflare, ומשלמים עליו לפי זמן CPU, לא לפי זמן שעון. Bindings נותנים לו state, ולכל binding יש חוזה consistency אחר: KV הוא eventually consistent (עד ~60 שניות), D1 הוא SQLite עם primary ו-read replicas אופציונליים, Durable Objects הם single-threaded ו-strongly consistent לכל אובייקט, ו-R2 הוא blobs עם strong consistency. בוחרים לפי החוזה, ומשאירים עבודה כבדה או מפוקחת ב-core אזורי מאחורי ה-edge."
    ),
    analogy: T(
      "A chain of tiny kiosks in every neighbourhood. Each kiosk (a Worker) answers instantly but has a small counter and no kitchen. The menu board (KV) is reprinted centrally and reaches every kiosk within a minute or so. The order book (D1) lives at head office with photocopies in a few cities. A ticket machine for one specific concert (a Durable Object) sits in exactly one place, and everyone queues at it, so no seat is sold twice. For a banquet you still call the central kitchen (your regional database through Hyperdrive).",
      "רשת של קיוסקים קטנים בכל שכונה. כל קיוסק (Worker) עונה מיד, אבל יש לו דלפק קטן ואין לו מטבח. לוח התפריט (KV) מודפס במרכז ומגיע לכל קיוסק תוך דקה בערך. ספר ההזמנות (D1) יושב במשרד הראשי עם צילומים בכמה ערים. מכונת כרטיסים להופעה אחת מסוימת (Durable Object) עומדת במקום אחד בלבד, וכולם עומדים בתור אליה, כך שאף כיסא לא נמכר פעמיים. לאירוע גדול עדיין מתקשרים למטבח המרכזי (ה-database האזורי שלך דרך Hyperdrive)."
    ),
    sections: [
      {
        h: T("Workers: isolates, CPU time and the real limits", "Workers: isolates, זמן CPU והמגבלות האמיתיות"),
        body: T(
`<p>A Worker is not a container or a microVM. It is a <strong>V8 isolate</strong>: a separate heap inside a shared runtime process, started in milliseconds, often while the TLS handshake is still running. That is why there is no cold start in the Lambda sense (see <em>arch-wasm-edge</em> for the isolate vs Wasm vs Lambda@Edge comparison). The price is a constrained runtime: Web-standard APIs (<code>fetch</code>, <code>Request</code>, <code>Response</code>, Web Crypto, streams), Node APIs only through <code>nodejs_compat</code>, no filesystem, no raw TCP except through <code>connect()</code>.</p>
<table>
<tr><th>Limit (December 2026, check the limits page)</th><th>Free</th><th>Paid ($5/month base)</th></tr>
<tr><td>CPU time per HTTP request</td><td>10 ms</td><td>30 s default, up to 5 min via <code>limits.cpu_ms</code></td></tr>
<tr><td>Wall-clock duration</td><td colspan="2">No limit while the client stays connected; <code>waitUntil()</code> up to 30 s after the response; Cron, Queue consumers, DO alarms: 15 min</td></tr>
<tr><td>Memory per isolate</td><td colspan="2">128 MB</td></tr>
<tr><td>Subrequests per request</td><td>50</td><td>10,000 by default</td></tr>
<tr><td>Open outgoing connections waiting for headers</td><td colspan="2">6 at a time</td></tr>
<tr><td>Startup time</td><td colspan="2">1 s (global scope must be cheap)</td></tr>
<tr><td>Request body size</td><td colspan="2">By zone plan: 100 MB Free/Pro, 200 MB Business, more on Enterprise</td></tr>
</table>
<p><strong>CPU time is not wall time.</strong> A request that waits 2 s on <code>fetch()</code> to an API uses maybe 3 ms of CPU. Paid pricing is $0.30 per million requests and $0.02 per million CPU-ms beyond 10M requests and 30M CPU-ms included (check the pricing page). Requests that hit static assets are free.</p>
<blockquote>⚠️ 128 MB is per isolate, and one isolate handles many concurrent requests. Buffering a 60 MB upload with <code>await req.arrayBuffer()</code> twice at once is an out-of-memory crash. Stream bodies (<code>req.body</code> straight into <code>env.FILES.put()</code>) instead.</blockquote>`,
`<p>Worker הוא לא container ולא microVM. הוא <strong>V8 isolate</strong>: heap נפרד בתוך process משותף של runtime, שעולה תוך מילי-שניות, הרבה פעמים עוד לפני שה-TLS handshake נגמר. בגלל זה אין cold start במובן של Lambda (בשיעור <em>arch-wasm-edge</em> יש השוואה של isolates מול Wasm מול Lambda@Edge). המחיר הוא runtime מוגבל: APIs בסטנדרט Web (<code>fetch</code>, <code>Request</code>, <code>Response</code>, Web Crypto, streams), APIs של Node רק דרך <code>nodejs_compat</code>, אין filesystem, ואין TCP גולמי חוץ מדרך <code>connect()</code>.</p>
<table>
<tr><th>מגבלה (דצמבר 2026, תבדוק בדף המגבלות)</th><th>Free</th><th>Paid (בסיס של $5 לחודש)</th></tr>
<tr><td>זמן CPU לבקשת HTTP</td><td>10 ms</td><td>30 שניות כברירת מחדל, עד 5 דקות דרך <code>limits.cpu_ms</code></td></tr>
<tr><td>זמן שעון</td><td colspan="2">בלי הגבלה כל עוד ה-client מחובר; <code>waitUntil()</code> עד 30 שניות אחרי התשובה; Cron, צרכני Queue ו-alarms של DO עד 15 דקות</td></tr>
<tr><td>זיכרון ל-isolate</td><td colspan="2">128 MB</td></tr>
<tr><td>Subrequests לבקשה</td><td>50</td><td>10,000 כברירת מחדל</td></tr>
<tr><td>חיבורים יוצאים שמחכים ל-headers</td><td colspan="2">6 בו זמנית</td></tr>
<tr><td>זמן עלייה</td><td colspan="2">שנייה אחת (ה-global scope חייב להיות זול)</td></tr>
<tr><td>גודל body של בקשה</td><td colspan="2">לפי תוכנית ה-zone: 100 MB ב-Free וב-Pro, 200 MB ב-Business, יותר ב-Enterprise</td></tr>
</table>
<p><strong>זמן CPU הוא לא זמן שעון.</strong> בקשה שמחכה 2 שניות ל-<code>fetch()</code> מול API משתמשת אולי ב-3 ms של CPU. ב-Paid משלמים $0.30 למיליון בקשות ו-$0.02 למיליון CPU-ms מעבר ל-10 מיליון בקשות ו-30 מיליון CPU-ms שכלולים (תבדוק בדף התמחור). בקשות שפוגעות ב-static assets חינם.</p>
<blockquote>⚠️ ה-128 MB הם ל-isolate, ו-isolate אחד מטפל בהרבה בקשות במקביל. לעשות buffer להעלאה של 60 MB עם <code>await req.arrayBuffer()</code> פעמיים במקביל זו קריסה על זיכרון. במקום זה תזרים את ה-body (<code>req.body</code> ישר לתוך <code>env.FILES.put()</code>).</blockquote>`
        )
      },
      {
        h: T("Bindings and their consistency contracts", "Bindings וחוזי ה-consistency שלהם"),
        body: T(
`<p>A binding is a typed handle on <code>env</code>, injected by the platform: no connection strings, no credentials in code. The question that decides which one to use is <em>"what happens if two cities read right after one writes?"</em></p>
<table>
<tr><th>Binding</th><th>Model</th><th>Consistency</th><th>Key limits (check docs)</th><th>Good for</th></tr>
<tr><td>Workers KV</td><td>Global key-value, cached at the edge</td><td>Eventually consistent: writes can take 60 s or more to show elsewhere; even read-your-writes is not guaranteed</td><td>1 write/s per key, 25 MiB values, <code>cacheTtl</code> ≥ 30 s</td><td>Config, feature flags, redirects, sessions that tolerate staleness</td></tr>
<tr><td>R2</td><td>Object storage</td><td>Strong (read-after-write, list-after-write)</td><td>See <em>cloudflare-r2-deep</em></td><td>Files, uploads, exports</td></tr>
<tr><td>D1</td><td>Managed SQLite, one primary</td><td>Strong on the primary; with read replication, <em>sequential</em> per session via the Sessions API</td><td>10 GB per database (500 MB Free), 30 s per query, 100 bound params</td><td>Per-tenant or modest relational data</td></tr>
<tr><td>Durable Objects</td><td>One addressable object = one single-threaded instance with private SQLite storage</td><td>Strong and serialized per object</td><td>~1,000 req/s soft limit per object, 10 GB storage per object</td><td>Counters, rate limits, carts, chat rooms, WebSockets, coordination</td></tr>
<tr><td>Queues</td><td>Producer/consumer messaging</td><td>At-least-once delivery, batches</td><td>Consumer runs up to 15 min</td><td>Async work, R2 events, retries</td></tr>
<tr><td>Hyperdrive</td><td>Pooled, optionally cached connection to your Postgres/MySQL</td><td>Whatever your database gives; cached reads can be stale for <code>max_age</code></td><td>Transaction-mode pooling</td><td>Reaching a regional database from the edge</td></tr>
</table>
<p><strong>D1 read replication</strong> puts read-only replicas in each D1 region (ENAM, WNAM, WEUR, EEUR, APAC, OC) at no extra cost. It only kicks in through <code>env.DB.withSession()</code>: <code>"first-unconstrained"</code> lets the first query hit any replica, <code>"first-primary"</code> forces fresh data, and a bookmark you hand back (for example in an <code>x-d1-bookmark</code> header) gives a user read-your-own-writes across requests.</p>
<blockquote>💡 A Durable Object is the edge's answer to "I need a lock". Route every request for cart 42 to <code>idFromName("cart-42")</code>, and they all run one at a time in one place. That is strong consistency by construction, and also a throughput ceiling: one hot object is one CPU.</blockquote>`,
`<p>Binding הוא handle עם טיפוס על <code>env</code>, שהפלטפורמה מזריקה: בלי connection strings ובלי credentials בקוד. השאלה שמכריעה באיזה להשתמש היא <em>"מה קורה אם שתי ערים קוראות מיד אחרי שאחת כתבה?"</em></p>
<table>
<tr><th>Binding</th><th>מודל</th><th>Consistency</th><th>מגבלות עיקריות (תבדוק ב-docs)</th><th>מתאים בשביל</th></tr>
<tr><td>Workers KV</td><td>Key-value גלובלי עם cache ב-edge</td><td>Eventually consistent: כתיבה יכולה לקחת 60 שניות או יותר עד שהיא נראית במקום אחר; אפילו read-your-writes לא מובטח</td><td>כתיבה אחת בשנייה ל-key, ערכים עד 25 MiB, <code>cacheTtl</code> לפחות 30 שניות</td><td>Config, feature flags, redirects, sessions שמסתדרים עם data ישן</td></tr>
<tr><td>R2</td><td>Object storage</td><td>Strong (קריאה וגם list מיד אחרי כתיבה)</td><td>ראה <em>cloudflare-r2-deep</em></td><td>קבצים, העלאות, exports</td></tr>
<tr><td>D1</td><td>SQLite מנוהל, primary אחד</td><td>Strong על ה-primary; עם read replication, consistency מסוג <em>sequential</em> לכל session דרך ה-Sessions API</td><td>10 GB ל-database (500 MB ב-Free), 30 שניות לשאילתה, 100 פרמטרים</td><td>Data רלציוני צנוע או database לכל tenant</td></tr>
<tr><td>Durable Objects</td><td>אובייקט עם כתובת = instance אחד single-threaded עם אחסון SQLite פרטי</td><td>Strong ובטור, לכל אובייקט</td><td>מגבלה רכה של ~1,000 בקשות בשנייה לאובייקט, 10 GB אחסון לאובייקט</td><td>Counters, rate limits, עגלות, חדרי chat, WebSockets, תיאום</td></tr>
<tr><td>Queues</td><td>הודעות producer/consumer</td><td>At-least-once, ב-batches</td><td>Consumer רץ עד 15 דקות</td><td>עבודה אסינכרונית, events של R2, retries</td></tr>
<tr><td>Hyperdrive</td><td>חיבור מנוהל ב-pool, עם cache אופציונלי, ל-Postgres או MySQL שלך</td><td>מה שה-database שלך נותן; קריאות מה-cache יכולות להיות ישנות עד <code>max_age</code></td><td>Pooling במצב transaction</td><td>להגיע ל-database אזורי מה-edge</td></tr>
</table>
<p><strong>Read replication ב-D1</strong> שם replicas לקריאה בלבד בכל region של D1 (ENAM, WNAM, WEUR, EEUR, APAC, OC) בלי עלות נוספת. הוא עובד רק דרך <code>env.DB.withSession()</code>: עם <code>"first-unconstrained"</code> השאילתה הראשונה יכולה ללכת לכל replica, עם <code>"first-primary"</code> מכריחים data טרי, ו-bookmark שמחזירים ל-client (למשל ב-header בשם <code>x-d1-bookmark</code>) נותן למשתמש לקרוא את מה שהוא עצמו כתב גם בין בקשות.</p>
<blockquote>💡 Durable Object הוא התשובה של ה-edge ל"אני צריך lock". מנתבים כל בקשה של עגלה 42 ל-<code>idFromName("cart-42")</code>, וכולן רצות אחת אחרי השנייה במקום אחד. זה strong consistency מעצם המבנה, וגם תקרת throughput: אובייקט חם אחד הוא CPU אחד.</blockquote>`
        )
      },
      {
        h: T("Config: wrangler.jsonc with every binding", "Config: קובץ wrangler.jsonc עם כל ה-bindings"),
        body: T(
`<p>One file describes the Worker, its static assets and its bindings. Create the resources first, paste the ids, then run <code>npx wrangler types</code> to generate the <code>Env</code> interface from this file.</p>
<pre>npx wrangler d1 create shop                       # prints database_id
npx wrangler kv namespace create CONFIG           # prints id
npx wrangler r2 bucket create shop-files
npx wrangler queues create shop-jobs
npx wrangler hyperdrive create core-pg --connection-string="postgres://app:$PW@db.internal.example:5432/core"</pre>
<pre>// wrangler.jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "shop-edge",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "observability": { "enabled": true, "head_sampling_rate": 1 },
  "placement": { "mode": "smart" },            // run near the DB if most time is spent there
  "limits": { "cpu_ms": 50 },                   // Paid only: fail fast instead of burning 30 s
  "assets": { "directory": "./public", "binding": "ASSETS",
              "not_found_handling": "single-page-application",
              "run_worker_first": ["/api/*", "/files/*"] },
  "kv_namespaces": [ { "binding": "CONFIG", "id": "&lt;KV_ID&gt;" } ],
  "d1_databases":  [ { "binding": "DB", "database_name": "shop", "database_id": "&lt;D1_ID&gt;",
                       "migrations_dir": "migrations" } ],
  "r2_buckets":    [ { "binding": "FILES", "bucket_name": "shop-files" } ],
  "durable_objects": { "bindings": [ { "name": "CART", "class_name": "Cart" } ] },
  "migrations":    [ { "tag": "v1", "new_sqlite_classes": ["Cart"] } ],
  "queues": { "producers": [ { "binding": "JOBS", "queue": "shop-jobs" } ],
              "consumers": [ { "queue": "shop-jobs", "max_batch_size": 10, "max_retries": 5,
                               "dead_letter_queue": "shop-jobs-dlq" } ] },
  "hyperdrive":    [ { "binding": "CORE_PG", "id": "&lt;HYPERDRIVE_ID&gt;" } ]
}</pre>
<p>Requests for files in <code>./public</code> are served straight from the edge without running the Worker (and without billing a request); <code>run_worker_first</code> sends <code>/api/*</code> and <code>/files/*</code> to your code. Secrets go in with <code>npx wrangler secret put STRIPE_KEY</code>, never in this file. A private database reached through Hyperdrive usually sits behind a Cloudflare Tunnel rather than a public IP.</p>`,
`<p>קובץ אחד מתאר את ה-Worker, את ה-static assets שלו ואת ה-bindings. קודם יוצרים את המשאבים ומדביקים את ה-ids, ואז מריצים <code>npx wrangler types</code> כדי לייצר מהקובץ את ה-interface בשם <code>Env</code>.</p>
<pre>npx wrangler d1 create shop                       # prints database_id
npx wrangler kv namespace create CONFIG           # prints id
npx wrangler r2 bucket create shop-files
npx wrangler queues create shop-jobs
npx wrangler hyperdrive create core-pg --connection-string="postgres://app:$PW@db.internal.example:5432/core"</pre>
<pre>// wrangler.jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "shop-edge",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "observability": { "enabled": true, "head_sampling_rate": 1 },
  "placement": { "mode": "smart" },            // run near the DB if most time is spent there
  "limits": { "cpu_ms": 50 },                   // Paid only: fail fast instead of burning 30 s
  "assets": { "directory": "./public", "binding": "ASSETS",
              "not_found_handling": "single-page-application",
              "run_worker_first": ["/api/*", "/files/*"] },
  "kv_namespaces": [ { "binding": "CONFIG", "id": "&lt;KV_ID&gt;" } ],
  "d1_databases":  [ { "binding": "DB", "database_name": "shop", "database_id": "&lt;D1_ID&gt;",
                       "migrations_dir": "migrations" } ],
  "r2_buckets":    [ { "binding": "FILES", "bucket_name": "shop-files" } ],
  "durable_objects": { "bindings": [ { "name": "CART", "class_name": "Cart" } ] },
  "migrations":    [ { "tag": "v1", "new_sqlite_classes": ["Cart"] } ],
  "queues": { "producers": [ { "binding": "JOBS", "queue": "shop-jobs" } ],
              "consumers": [ { "queue": "shop-jobs", "max_batch_size": 10, "max_retries": 5,
                               "dead_letter_queue": "shop-jobs-dlq" } ] },
  "hyperdrive":    [ { "binding": "CORE_PG", "id": "&lt;HYPERDRIVE_ID&gt;" } ]
}</pre>
<p>בקשות לקבצים שב-<code>./public</code> מוגשות ישר מה-edge בלי להריץ את ה-Worker (ובלי חיוב על בקשה); <code>run_worker_first</code> שולח את <code>/api/*</code> ואת <code>/files/*</code> לקוד שלך. Secrets נכנסים עם <code>npx wrangler secret put STRIPE_KEY</code>, אף פעם לא בקובץ הזה. Database פרטי שמגיעים אליו דרך Hyperdrive יושב בדרך כלל מאחורי Cloudflare Tunnel ולא על IP ציבורי.</p>`
        )
      },
      {
        h: T("The code: a JSON API from D1, files from R2", "הקוד: JSON API מ-D1 וקבצים מ-R2"),
        body: T(
`<pre>// src/index.ts
import { DurableObject } from "cloudflare:workers";

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise&lt;Response&gt; {
    const url = new URL(req.url);

    if (req.method === "GET" &amp;&amp; url.pathname === "/api/products") {
      // replica-friendly read; the bookmark gives this user read-your-writes next time
      const session = env.DB.withSession(req.headers.get("x-d1-bookmark") ?? "first-unconstrained");
      const { results, meta } = await session
        .prepare("SELECT id, name, price_cents FROM products WHERE active = ?1 ORDER BY id LIMIT 50")
        .bind(1)
        .all();
      return Response.json(results, {
        headers: { "x-d1-bookmark": session.getBookmark() ?? "", "x-served-by": String(meta.served_by_region) },
      });
    }

    if (req.method === "GET" &amp;&amp; url.pathname.startsWith("/files/")) {
      const key = decodeURIComponent(url.pathname.slice("/files/".length));
      const obj = await env.FILES.get(key, { onlyIf: req.headers, range: req.headers });
      if (obj === null) return new Response("not found", { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);              // content-type, cache-control from upload
      headers.set("etag", obj.httpEtag);
      if (!("body" in obj)) return new Response(null, { status: 304, headers });
      return new Response(obj.body, { headers });  // streamed, never buffered
    }

    if (req.method === "POST" &amp;&amp; url.pathname.startsWith("/api/cart/")) {
      const stub = env.CART.getByName(url.pathname.split("/")[3]);  // one object per cart id
      const total = await stub.add(await req.json());              // RPC, serialized per cart
      ctx.waitUntil(env.JOBS.send({ type: "cart-updated", total })); // async, after the response
      return Response.json({ total });
    }

    return new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler&lt;Env&gt;;

export class Cart extends DurableObject&lt;Env&gt; {
  async add(item: { sku: string; qty: number }): Promise&lt;number&gt; {
    const sql = this.ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS items (sku TEXT PRIMARY KEY, qty INTEGER)");
    sql.exec("INSERT INTO items VALUES (?, ?) ON CONFLICT(sku) DO UPDATE SET qty = qty + excluded.qty",
             item.sku, item.qty);
    return sql.exec("SELECT SUM(qty) AS n FROM items").one().n as number;
  }
}</pre>
<p>Every query uses bound parameters (D1 allows up to 100 per query). <code>writeHttpMetadata</code> replays the content type and cache headers stored at upload time. <code>getByName</code> is a recent shortcut for <code>get(idFromName(...))</code>; on an older runtime, use the long form.</p>
<blockquote>⚠️ D1 is a single-writer SQLite database: every write goes to the primary, wherever it lives. A write-heavy global API on one D1 database feels like a database in one region, because it is one. Shard by tenant (one database per customer is a normal D1 pattern) or move the writes to a Durable Object per entity.</blockquote>`,
`<pre>// src/index.ts
import { DurableObject } from "cloudflare:workers";

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise&lt;Response&gt; {
    const url = new URL(req.url);

    if (req.method === "GET" &amp;&amp; url.pathname === "/api/products") {
      // replica-friendly read; the bookmark gives this user read-your-writes next time
      const session = env.DB.withSession(req.headers.get("x-d1-bookmark") ?? "first-unconstrained");
      const { results, meta } = await session
        .prepare("SELECT id, name, price_cents FROM products WHERE active = ?1 ORDER BY id LIMIT 50")
        .bind(1)
        .all();
      return Response.json(results, {
        headers: { "x-d1-bookmark": session.getBookmark() ?? "", "x-served-by": String(meta.served_by_region) },
      });
    }

    if (req.method === "GET" &amp;&amp; url.pathname.startsWith("/files/")) {
      const key = decodeURIComponent(url.pathname.slice("/files/".length));
      const obj = await env.FILES.get(key, { onlyIf: req.headers, range: req.headers });
      if (obj === null) return new Response("not found", { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);              // content-type, cache-control from upload
      headers.set("etag", obj.httpEtag);
      if (!("body" in obj)) return new Response(null, { status: 304, headers });
      return new Response(obj.body, { headers });  // streamed, never buffered
    }

    if (req.method === "POST" &amp;&amp; url.pathname.startsWith("/api/cart/")) {
      const stub = env.CART.getByName(url.pathname.split("/")[3]);  // one object per cart id
      const total = await stub.add(await req.json());              // RPC, serialized per cart
      ctx.waitUntil(env.JOBS.send({ type: "cart-updated", total })); // async, after the response
      return Response.json({ total });
    }

    return new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler&lt;Env&gt;;

export class Cart extends DurableObject&lt;Env&gt; {
  async add(item: { sku: string; qty: number }): Promise&lt;number&gt; {
    const sql = this.ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS items (sku TEXT PRIMARY KEY, qty INTEGER)");
    sql.exec("INSERT INTO items VALUES (?, ?) ON CONFLICT(sku) DO UPDATE SET qty = qty + excluded.qty",
             item.sku, item.qty);
    return sql.exec("SELECT SUM(qty) AS n FROM items").one().n as number;
  }
}</pre>
<p>כל שאילתה משתמשת בפרמטרים קשורים (ב-D1 עד 100 לשאילתה). <code>writeHttpMetadata</code> מחזיר את ה-content type וה-cache headers שנשמרו בזמן ההעלאה. <code>getByName</code> הוא קיצור חדש יחסית ל-<code>get(idFromName(...))</code>; ב-runtime ישן יותר תשתמש בצורה הארוכה.</p>
<blockquote>⚠️ D1 הוא database של SQLite עם כותב יחיד: כל כתיבה הולכת ל-primary, איפה שהוא לא יושב. API גלובלי עם הרבה כתיבות על database אחד של D1 מרגיש כמו database ב-region אחד, כי זה מה שהוא. תעשה sharding לפי tenant (database לכל לקוח הוא דפוס רגיל ב-D1) או תעביר את הכתיבות ל-Durable Object לכל ישות.</blockquote>`
        )
      },
      {
        h: T("Dev, deploy, gradual rollout, rollback, logs", "Dev, deploy, rollout הדרגתי, rollback ו-logs"),
        body: T(
`<pre>npx wrangler dev                                  # local runtime (workerd) with local D1/KV/R2
npx wrangler dev --remote                         # run on Cloudflare against the real bindings
npx wrangler d1 migrations apply shop --remote    # schema first, backward compatible
npx wrangler deploy --message "v42: product API"  # 100% immediately

# gradual: upload without serving, then split traffic
npx wrangler versions upload --message "v43"
npx wrangler versions deploy 3f9c...@10% 8a1d...@90% -y
npx wrangler versions deploy 3f9c...@100% -y       # promote
npx wrangler rollback                             # back to the previous version, 100%

npx wrangler tail shop-edge --status error --format pretty   # live logs of failing requests</pre>
<p>Rollback covers <strong>code only</strong>: KV values, D1 rows and R2 objects are not rolled back, and Wrangler refuses a rollback if a bound resource was deleted or a Durable Object class changed in between. So D1 migrations follow expand/contract: add columns first, deploy code that writes both, drop later. Durable Objects run a single version at a time, so a gradual deployment does not split traffic inside one object; ship DO changes backward compatible. With <code>observability.enabled</code>, <code>console.log</code> output and invocation metadata are stored and searchable in the dashboard; <code>wrangler tail</code> is the live stream; Logpush exports to your own sink for retention.</p>
<blockquote>💡 Watch the error rate and p99 CPU time per version during a 10% split. A version that suddenly uses 40 ms of CPU instead of 4 ms is a cost and timeout problem long before it is an outage.</blockquote>`,
`<pre>npx wrangler dev                                  # local runtime (workerd) with local D1/KV/R2
npx wrangler dev --remote                         # run on Cloudflare against the real bindings
npx wrangler d1 migrations apply shop --remote    # schema first, backward compatible
npx wrangler deploy --message "v42: product API"  # 100% immediately

# gradual: upload without serving, then split traffic
npx wrangler versions upload --message "v43"
npx wrangler versions deploy 3f9c...@10% 8a1d...@90% -y
npx wrangler versions deploy 3f9c...@100% -y       # promote
npx wrangler rollback                             # back to the previous version, 100%

npx wrangler tail shop-edge --status error --format pretty   # live logs of failing requests</pre>
<p>Rollback מחזיר <strong>רק קוד</strong>: ערכי KV, שורות ב-D1 ואובייקטים ב-R2 לא חוזרים אחורה, ו-Wrangler מסרב ל-rollback אם משאב מקושר נמחק או אם class של Durable Object השתנה בינתיים. לכן migrations של D1 הולכים לפי expand/contract: קודם מוסיפים עמודות, עושים deploy לקוד שכותב לשתיהן, ומוחקים אחר כך. Durable Objects רצים בגרסה אחת בכל רגע, כך ש-deployment הדרגתי לא מפצל traffic בתוך אובייקט אחד, ולכן שינויים ב-DO חייבים להיות backward compatible. עם <code>observability.enabled</code>, הפלט של <code>console.log</code> והמטא-data של כל הרצה נשמרים וניתנים לחיפוש ב-dashboard; <code>wrangler tail</code> הוא הזרם החי; Logpush מייצא ל-sink שלך בשביל שמירה ארוכה.</p>
<blockquote>💡 בזמן פיצול של 10% תעקוב אחרי שיעור השגיאות ואחרי p99 של זמן CPU לכל גרסה. גרסה שפתאום משתמשת ב-40 ms של CPU במקום 4 ms היא בעיית עלות ו-timeouts הרבה לפני שהיא outage.</blockquote>`
        )
      },
      {
        h: T("When the edge stops being enough: the hybrid pattern", "כשה-edge כבר לא מספיק: הדפוס ההיברידי"),
        body: T(
`<table>
<tr><th>Signal</th><th>Why the edge struggles</th><th>Where it goes</th></tr>
<tr><td>Heavy compute (video transcode, ML on CPU, big PDFs)</td><td>128 MB memory, CPU billed per ms, no GPUs in Workers</td><td>Containers / VMs / GPU service in a region, fed by a Queue</td></tr>
<tr><td>Large relational data, cross-entity transactions, heavy writes</td><td>D1 tops out at 10 GB per database with one writer</td><td>Regional Postgres, reached through Hyperdrive</td></tr>
<tr><td>Long jobs (hours)</td><td>15 min for Queue consumers and Cron</td><td>Workflows / batch in a region, or a durable-execution engine</td></tr>
<tr><td>Strict data residency</td><td>Code runs in every city; storage placement varies per product</td><td>Jurisdiction-restricted R2, a regional core, or Cloudflare's regional services (check per product)</td></tr>
<tr><td>Lock-in worries</td><td>KV, D1 sessions, Durable Objects and bindings are Cloudflare-only APIs</td><td>Keep business logic in plain TypeScript behind a thin adapter; Web-standard handlers (Hono) port to Node/Bun/Deno</td></tr>
</table>
<pre>user ──► Worker (auth, routing, cache, rate limit via DO, static assets)
            ├── KV: flags/config     ├── R2: files     ├── D1: per-tenant small data
            ├── Queue ──► regional workers (heavy jobs)
            └── Hyperdrive ──► Postgres in eu-west (the system of record)</pre>
<p>This <strong>hybrid</strong> is the common production shape: the edge does what is latency-sensitive and stateless or per-key (auth, A/B, personalization, caching, uploads to R2, WebSocket fan-out), and a regional core keeps the source of truth. Enable Smart Placement when a Worker makes several sequential queries to that core; otherwise each round trip from a far city adds 100+ ms.</p>`,
`<table>
<tr><th>סימן</th><th>למה ה-edge מתקשה</th><th>לאן זה הולך</th></tr>
<tr><td>Compute כבד (transcode של וידאו, ML על CPU, קבצי PDF גדולים)</td><td>128 MB זיכרון, CPU בחיוב לפי ms, אין GPU ב-Workers</td><td>Containers, VMs או שירות GPU ב-region, שמקבלים עבודה מ-Queue</td></tr>
<tr><td>Data רלציוני גדול, טרנזקציות בין ישויות, הרבה כתיבות</td><td>D1 נעצר ב-10 GB ל-database עם כותב אחד</td><td>Postgres אזורי, דרך Hyperdrive</td></tr>
<tr><td>Jobs ארוכים (שעות)</td><td>15 דקות לצרכני Queue ול-Cron</td><td>Workflows או batch ב-region, או מנוע durable execution</td></tr>
<tr><td>דרישות data residency מחמירות</td><td>הקוד רץ בכל עיר; מיקום האחסון משתנה לפי מוצר</td><td>R2 עם jurisdiction, core אזורי, או השירותים האזוריים של Cloudflare (תבדוק לכל מוצר)</td></tr>
<tr><td>חשש מ-lock-in</td><td>KV, sessions של D1, Durable Objects וה-bindings הם APIs של Cloudflare בלבד</td><td>להשאיר את הלוגיקה העסקית ב-TypeScript רגיל מאחורי adapter דק; handlers בסטנדרט Web (Hono) עוברים ל-Node, Bun ו-Deno</td></tr>
</table>
<pre>user ──► Worker (auth, routing, cache, rate limit via DO, static assets)
            ├── KV: flags/config     ├── R2: files     ├── D1: per-tenant small data
            ├── Queue ──► regional workers (heavy jobs)
            └── Hyperdrive ──► Postgres in eu-west (the system of record)</pre>
<p>הדפוס <strong>ההיברידי</strong> הזה הוא הצורה הנפוצה בפרודקשן: ה-edge עושה את מה שרגיש ל-latency ו-stateless או לפי key (auth, A/B, התאמה אישית, caching, העלאות ל-R2, fan-out של WebSockets), ו-core אזורי מחזיק את מקור האמת. תדליק Smart Placement כש-Worker מריץ כמה שאילתות ברצף מול ה-core, אחרת כל round trip מעיר רחוקה מוסיף 100 ms ויותר.</p>`
        )
      }
    ],
    diagram:
`  browser ──► nearest Cloudflare city
               │
               ├─ static asset match? ──► served from edge (no Worker run, free)
               │
               └─ /api/*, /files/* ──► Worker (V8 isolate, CPU-time billed)
                     │ env.CONFIG  KV ............ eventual, ~60 s to propagate
                     │ env.FILES   R2 ............ strong, one region per bucket
                     │ env.DB      D1 ............ primary + replicas, Sessions API
                     │ env.CART    Durable Object  one instance per id, serialized
                     │ env.JOBS    Queue ......... at-least-once ──► consumer (<= 15 min)
                     └ env.CORE_PG Hyperdrive .... pooled ──► Postgres (regional core)`,
    handsOn: [
      { cmd: "npm create cloudflare@latest edge-demo -- --type hello-world --lang ts && cd edge-demo && npx wrangler dev", what: T("Scaffold a TypeScript Worker and run it locally on workerd, the same runtime that runs in production.", "ליצור שלד של Worker ב-TypeScript ולהריץ אותו מקומית על workerd, אותו runtime שרץ בפרודקשן.") },
      { cmd: "npx wrangler d1 create edge-demo && npx wrangler d1 execute edge-demo --remote --command \"CREATE TABLE products(id INTEGER PRIMARY KEY, name TEXT, price_cents INT, active INT)\"", what: T("Create a D1 database and a table on the remote primary (without <code>--remote</code> it runs on the local copy).", "ליצור database של D1 וטבלה על ה-primary המרוחק (בלי <code>--remote</code> זה רץ על העותק המקומי).") },
      { cmd: "npx wrangler kv key put --binding CONFIG flag:new-checkout on --remote && npx wrangler kv key get --binding CONFIG flag:new-checkout --remote", what: T("Write and read a KV key. Then read it from a Worker in another region right away and note it may still return the old value.", "לכתוב ולקרוא key ב-KV. אחר כך תקרא אותו מיד מ-Worker ב-region אחר ותשים לב שהוא עוד יכול להחזיר את הערך הישן.") },
      { cmd: "npx wrangler versions upload && npx wrangler versions list", what: T("Upload a version without serving it, list versions, then split traffic with <code>versions deploy &lt;id&gt;@10%</code>.", "להעלות גרסה בלי להגיש אותה, להציג את הגרסאות, ואז לפצל traffic עם <code>versions deploy &lt;id&gt;@10%</code>.") },
      { cmd: "npx wrangler tail --format pretty --status error", what: T("Stream live logs of failing invocations: exceptions, CPU-limit kills and console output.", "לראות logs חיים של הרצות שנכשלו: exceptions, הריגות על מגבלת CPU ופלט console.") }
    ],
    mnemonic: T(
      "KV Kinda eventually, D1 Database with one writer, DO Does one thing at a time, R2 Really consistent, Queue = at least once, Hyperdrive = a pipe Home.",
      "KV מגיע בסוף, D1 עם כותב אחד, DO עושה דבר אחד בכל פעם, R2 עקבי באמת, Queue לפחות פעם אחת, Hyperdrive הוא הצינור הביתה."
    ),
    pitfalls: [
      T("Using KV for anything that must be read right after it is written (inventory, balances, 'did the user just pay?'). Writes can take 60 s or more to show in other cities, and the 1 write/s per key limit throttles counters. Use a Durable Object or D1.", "להשתמש ב-KV לכל דבר שחייב להיקרא מיד אחרי כתיבה (מלאי, יתרות, 'המשתמש בדיוק שילם?'). כתיבה יכולה לקחת 60 שניות או יותר עד שהיא נראית בערים אחרות, והמגבלה של כתיבה אחת בשנייה ל-key חונקת counters. תשתמש ב-Durable Object או ב-D1."),
      T("One global Durable Object (a single 'counter' or 'rate-limiter' id) for all traffic. It runs one request at a time in one place, so it becomes a ~1,000 req/s bottleneck with cross-world latency. Shard by user, tenant or key.", "Durable Object גלובלי אחד (id יחיד של 'counter' או 'rate-limiter') לכל ה-traffic. הוא מריץ בקשה אחת בכל פעם במקום אחד, אז הוא הופך לצוואר בקבוק של ~1,000 בקשות בשנייה עם latency מכל העולם. תעשה sharding לפי משתמש, tenant או key."),
      T("Expecting rollback to undo a bad D1 migration or KV write. Rollback only swaps code; data changes stay. Ship backward-compatible schema changes first.", "לצפות ש-rollback יבטל migration גרוע של D1 או כתיבה ל-KV. Rollback מחליף רק קוד, ושינויי data נשארים. קודם תעשה deploy לשינויי schema שהם backward compatible."),
      T("Calling a regional database from a Worker with a fresh TCP connection per request, sequentially, from every city. Use Hyperdrive for pooling and Smart Placement so the Worker runs near the database.", "לקרוא ל-database אזורי מ-Worker עם חיבור TCP חדש לכל בקשה, ברצף, מכל עיר. תשתמש ב-Hyperdrive בשביל pooling וב-Smart Placement כדי שה-Worker ירוץ קרוב ל-database.")
    ],
    interview: [
      {
        q: T("Design a global rate limiter of 100 requests per minute per API key on Workers. Which storage and why?", "תכנן rate limiter גלובלי של 100 בקשות לדקה לכל API key על Workers. איזה אחסון ולמה?"),
        a: T("A Durable Object per API key (idFromName(apiKey)). Each object is single-threaded with strongly consistent storage, so the count is exact even when requests come from many cities at once, and each key's load is isolated. KV would be wrong: eventual consistency lets every city count separately, and 1 write/s per key cannot track 100 req/min accurately. For coarse limits, Cloudflare's built-in rate limiting binding or WAF rate limiting is cheaper; the DO pays off when the rule is custom.", "Durable Object לכל API key (idFromName(apiKey)). כל אובייקט הוא single-threaded עם אחסון strongly consistent, אז הספירה מדויקת גם כשבקשות מגיעות מהרבה ערים בבת אחת, והעומס של כל key מבודד. KV היה טעות: ב-eventual consistency כל עיר סופרת לבד, וכתיבה אחת בשנייה ל-key לא מספיקה כדי לעקוב במדויק אחרי 100 בקשות לדקה. בשביל מגבלות גסות, ה-rate limiting binding המובנה של Cloudflare או rate limiting ב-WAF זולים יותר; ה-DO משתלם כשהחוק מותאם אישית.")
      },
      {
        q: T("Your Worker reads user data from Postgres in Frankfurt. Users in Sydney see 900 ms responses. What do you change?", "ה-Worker שלך קורא data של משתמשים מ-Postgres בפרנקפורט. משתמשים בסידני רואים תשובות של 900 ms. מה אתה משנה?"),
        a: T("First count round trips: if the handler runs 3-4 sequential queries, each crosses ~280 ms Sydney-Frankfurt. Put Hyperdrive in front for pooled connections (no TCP+TLS+auth setup per request) and query caching for safe reads; enable Smart Placement so the Worker itself runs near Frankfurt and only one long hop remains (user to Worker). Batch the queries or move them into one. If reads dominate and staleness is fine, cache the response at the edge or replicate the hot data to D1/KV; writes stay in the regional core.", "קודם סופרים round trips: אם ה-handler מריץ 3-4 שאילתות ברצף, כל אחת חוצה ~280 ms בין סידני לפרנקפורט. שמים Hyperdrive מקדימה בשביל חיבורים ב-pool (בלי הקמת TCP, TLS ו-auth בכל בקשה) ו-query caching לקריאות בטוחות; מדליקים Smart Placement כדי שה-Worker עצמו ירוץ ליד פרנקפורט ויישאר רק קפיצה ארוכה אחת (מהמשתמש ל-Worker). מאחדים שאילתות או מעבירים אותן לשאילתה אחת. אם רוב העבודה היא קריאות ו-data קצת ישן זה בסדר, שומרים את התשובה ב-cache ב-edge או משכפלים את ה-data החם ל-D1 או ל-KV; הכתיבות נשארות ב-core האזורי.")
      }
    ],
    quiz: [
      {
        q: T("A Worker on the Paid plan spends 2.5 s awaiting a slow upstream fetch and 4 ms running JavaScript. What counts against its CPU-time limit and bill?", "Worker בתוכנית Paid מחכה 2.5 שניות ל-fetch איטי ומריץ JavaScript במשך 4 ms. מה נספר מול מגבלת זמן ה-CPU ובחשבון?"),
        options: [T("2.5 s", "2.5 שניות"), T("About 4 ms", "בערך 4 ms"), T("2.504 s", "2.504 שניות"), T("Nothing; I/O-bound Workers are free", "כלום; Workers שמחכים ל-I/O חינם")],
        answer: 1,
        explain: T("Workers bill and limit CPU time. Waiting on I/O is wall time, which has no limit while the client is connected.", "ב-Workers החיוב והמגבלה הם על זמן CPU. המתנה ל-I/O היא זמן שעון, ואין לו מגבלה כל עוד ה-client מחובר.")
      },
      {
        q: T("Which binding gives strongly consistent, serialized access to the state of one cart, from any city?", "איזה binding נותן גישה strongly consistent ובטור ל-state של עגלה אחת, מכל עיר?"),
        options: [T("Workers KV with cacheTtl 30", "Workers KV עם cacheTtl של 30"), T("D1 with read replication and first-unconstrained", "D1 עם read replication ו-first-unconstrained"), T("A Durable Object addressed by the cart id", "Durable Object שהכתובת שלו היא ה-id של העגלה"), T("Hyperdrive with query caching", "Hyperdrive עם query caching")],
        answer: 2,
        explain: T("All requests for one Durable Object id run in one single-threaded instance with transactional storage. KV is eventual; an unconstrained D1 session may read a lagging replica; Hyperdrive caching can serve stale reads.", "כל הבקשות ל-id אחד של Durable Object רצות ב-instance אחד single-threaded עם אחסון טרנזקציוני. KV הוא eventual; session לא מוגבל של D1 יכול לקרוא replica שמפגר; ה-cache של Hyperdrive יכול להחזיר קריאות ישנות.")
      },
      {
        q: T("You roll back a Worker after a bad deploy that also ran a D1 migration dropping a column. What happens?", "אתה עושה rollback ל-Worker אחרי deploy גרוע שגם הריץ migration ב-D1 שמחק עמודה. מה קורה?"),
        options: [T("Code and schema both return to the previous version", "גם הקוד וגם ה-schema חוזרים לגרסה הקודמת"), T("Only the code is rolled back; the old code may fail against the new schema", "רק הקוד חוזר; הקוד הישן עלול להיכשל מול ה-schema החדש"), T("D1 restores the column from its version history automatically", "D1 משחזר את העמודה אוטומטית מה-version history"), T("Rollback is impossible after any D1 change", "Rollback בלתי אפשרי אחרי כל שינוי ב-D1")],
        answer: 1,
        explain: T("Rollback swaps code only; bound data is untouched. That is why schema changes go expand/contract (D1 Time Travel can restore a database to a point in time, but that is a separate, deliberate action).", "Rollback מחליף רק קוד, וה-data המקושר לא משתנה. בגלל זה שינויי schema הולכים לפי expand/contract (Time Travel של D1 יכול לשחזר database לנקודת זמן, אבל זו פעולה נפרדת ומכוונת).")
      },
      {
        q: T("Which workload is the weakest fit for running entirely on Workers + D1?", "איזה workload הכי פחות מתאים לרוץ כולו על Workers ו-D1?"),
        options: [T("Feature flags and redirects for a global site", "Feature flags ו-redirects לאתר גלובלי"), T("Auth and routing in front of a regional API", "Auth וניתוב לפני API אזורי"), T("A 400 GB order ledger with heavy concurrent writes and multi-table transactions", "Ledger הזמנות של 400 GB עם הרבה כתיבות במקביל וטרנזקציות בין טבלאות"), T("Image uploads straight to R2", "העלאת תמונות ישר ל-R2")],
        answer: 2,
        explain: T("D1 caps at 10 GB per database with a single writer. A large, write-heavy, transactional ledger belongs in a regional Postgres reached through Hyperdrive; the edge stays in front.", "D1 מוגבל ל-10 GB ל-database עם כותב יחיד. Ledger גדול, עם הרבה כתיבות וטרנזקציות, שייך ל-Postgres אזורי דרך Hyperdrive, וה-edge נשאר מקדימה.")
      }
    ],
    related: ["arch-wasm-edge", "faas-vs-container-serverless", "cdn-production", "cloudflare-r2-deep", "net-proxies-cdn", "static-site-hosting", "cloudflare-pages-deep", "static-platforms-compare"]
  });

  /* ------------------------------------------------------------------ */
  INFRA.glossary.push(
    { term: "R2", track: "cloud", aliases: ["Cloudflare R2"], def: T("Cloudflare's S3-compatible object storage. Bills storage plus Class A/B operations and charges no egress; no versioning, ACLs or bucket policies.", "ה-object storage של Cloudflare, תואם S3. גובה על אחסון ועל פעולות Class A ו-Class B, בלי חיוב על egress; אין versioning, ACLs או bucket policies."), lesson: "cloudflare-r2-deep" },
    { term: "Class A operation", track: "cloud", aliases: ["Class B operation", "Class A operations", "Class B operations"], def: T("R2 billing classes: Class A is state-changing or listing calls (PUT, COPY, LIST, multipart parts), the expensive class; Class B is reads (GET, HEAD).", "מחלקות החיוב של R2: Class A הן קריאות שמשנות state או עושות list (PUT, COPY, LIST, חלקים של multipart), המחלקה היקרה; Class B הן קריאות (GET, HEAD)."), lesson: "cloudflare-r2-deep" },
    { term: "Sippy", track: "cloud", def: T("R2 incremental migration: a GET for a key missing in R2 is served from the source bucket (S3, GCS, Azure Blob) and copied into R2 on the way.", "מיגרציה הדרגתית ל-R2: GET ל-key שחסר ב-R2 מוגש מה-bucket של המקור (S3, GCS, Azure Blob) ומועתק ל-R2 בדרך."), lesson: "cloudflare-r2-deep" },
    { term: "Workers KV", track: "cloud", def: T("Cloudflare's global, edge-cached key-value store. Eventually consistent (writes can take 60 s or more to propagate), 1 write/s per key.", "ה-key-value store הגלובלי של Cloudflare עם cache ב-edge. Eventually consistent (כתיבה יכולה לקחת 60 שניות או יותר להתפשט), כתיבה אחת בשנייה ל-key."), lesson: "cloudflare-workers-edge-stack" },
    { term: "D1", track: "cloud", aliases: ["Cloudflare D1"], def: T("Cloudflare's managed SQLite database for Workers: one primary for writes, optional read replicas used through the Sessions API, up to 10 GB per database.", "ה-database המנוהל של Cloudflare מבוסס SQLite ל-Workers: primary אחד לכתיבות, read replicas אופציונליים דרך ה-Sessions API, עד 10 GB ל-database."), lesson: "cloudflare-workers-edge-stack" },
    { term: "Durable Object", track: "cloud", aliases: ["Durable Objects"], def: T("A named, single-threaded instance of a class with its own strongly consistent storage, running in one place. All requests for the same id are serialized through it.", "instance עם שם של class, single-threaded, עם אחסון strongly consistent משלו, שרץ במקום אחד. כל הבקשות לאותו id עוברות דרכו בטור."), lesson: "cloudflare-workers-edge-stack" },
    { term: "Hyperdrive", track: "cloud", def: T("Cloudflare service that pools (and optionally caches) connections from Workers to an existing Postgres or MySQL database, so edge code can use a regional database without per-request connection setup.", "שירות של Cloudflare שמחזיק pool (ואופציונלית cache) של חיבורים מ-Workers ל-database קיים של Postgres או MySQL, כך שקוד ב-edge משתמש ב-database אזורי בלי להקים חיבור בכל בקשה."), lesson: "cloudflare-workers-edge-stack" }
  );

  /* ------------------------------------------------------------------ */
  INFRA.scenarios.push({
    id: "r2-public-bucket-exposure",
    icon: "🪣",
    title: T("Private exports in a public R2 bucket", "Exports פרטיים ב-bucket ציבורי של R2"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "Tuesday 10:20. Support forwards a customer email: a search engine shows a CSV export of their orders, hosted on a pub-...r2.dev address. The bucket is shop-files: it holds public product images and, under exports/, the CSV reports customers download from the app. The R2 metrics graph for the bucket shows Class B reads 30x higher than normal since Saturday.",
          "יום שלישי, 10:20. התמיכה מעבירה מייל של לקוח: מנוע חיפוש מציג export בפורמט CSV של ההזמנות שלו, שמתארח בכתובת pub-...r2.dev. ה-bucket הוא shop-files: יש בו תמונות מוצרים ציבוריות, ותחת exports/ את דוחות ה-CSV שלקוחות מורידים מהאפליקציה. גרף המדדים של ה-bucket ב-R2 מראה קריאות Class B פי 30 מהרגיל מאז שבת."
        ),
        data: `$ npx wrangler r2 bucket dev-url get shop-files
Public access via the r2.dev URL is enabled at https://pub-7c1e...9a.r2.dev

R2 metrics (shop-files, hourly, Class B ops)
  Fri  avg   1.2k/h
  Sat  avg  31.0k/h   (starts 03:00 UTC)
  Sun  avg  36.4k/h
  Mon  avg  38.9k/h
  top user agents (custom domain only): Googlebot, GPTBot, python-requests/2.32`,
        choices: [
          { label: T("Disable the r2.dev URL now, then keep investigating", "לכבות עכשיו את כתובת ה-r2.dev, ואז להמשיך לחקור"), next: "s2", score: 15,
            feedback: T("Right: stop the bleeding first. Disabling r2.dev takes seconds and does not touch the data or the evidence.", "נכון: קודם עוצרים את הדימום. כיבוי של r2.dev לוקח שניות ולא נוגע ב-data או בראיות.") },
          { label: T("Delete the whole bucket so nothing can be downloaded", "למחוק את כל ה-bucket כדי שאי אפשר יהיה להוריד כלום"), next: "lose", score: -20,
            feedback: T("R2 has no versioning: deleting the bucket destroys customer data, breaks every product image on the site, and wipes the object list you need to know who was exposed.", "ב-R2 אין versioning: מחיקת ה-bucket הורסת data של לקוחות, שוברת כל תמונת מוצר באתר ומוחקת את רשימת האובייקטים שאתה צריך כדי לדעת מי נחשף.") },
          { label: T("Open a ticket and wait for the weekly security review", "לפתוח ticket ולחכות ל-review האבטחה השבועי"), next: "s2", score: -10,
            feedback: T("Every hour you wait, crawlers download more exports. Contain first; review later.", "בכל שעה שאתה מחכה, crawlers מורידים עוד exports. קודם בולמים, אחר כך עושים review.") }
        ]
      },
      s2: {
        text: T(
          "r2.dev is off. But the bucket also has a custom domain, files.shop.example, used for product images, and the exports were linked through it too. Some exports are also cached at the edge.",
          "ה-r2.dev כבוי. אבל ל-bucket יש גם custom domain בשם files.shop.example שמשמש לתמונות מוצרים, וה-exports קושרו גם דרכו. חלק מה-exports גם שמורים ב-cache ב-edge."
        ),
        data: `$ npx wrangler r2 bucket domain list shop-files
domain:            files.shop.example
enabled:           Yes
ownership_status:  active
ssl_status:        active
min_tls_version:   1.2

$ curl -sI https://files.shop.example/exports/2026/12/orders-48211.csv | head -3
HTTP/2 200
content-type: text/csv
cf-cache-status: HIT`,
        choices: [
          { label: T("Add a WAF custom rule that blocks /exports/* on files.shop.example, then purge the cache for that prefix", "להוסיף חוק WAF מותאם שחוסם את /exports/* על files.shop.example, ואז לעשות purge ל-cache של ה-prefix הזה"), next: "s3", score: 15,
            feedback: T("Good balance: the exports are blocked at the edge before the cache answers, product images keep working, and the purge removes cached copies.", "איזון טוב: ה-exports נחסמים ב-edge לפני שה-cache עונה, תמונות המוצרים ממשיכות לעבוד, וה-purge מוריד את העותקים השמורים.") },
          { label: T("Disable the custom domain entirely", "לכבות לגמרי את ה-custom domain"), next: "s3", score: 5,
            feedback: T("It contains the leak, but every product image on the site breaks. Acceptable if you cannot write a WAF rule fast; a prefix block is more precise.", "זה בולם את הדליפה, אבל כל תמונות המוצרים באתר נשברות. סביר אם אתה לא יכול לכתוב חוק WAF מהר; חסימה לפי prefix מדויקת יותר.") },
          { label: T("Nothing more: the r2.dev URL was the one in the search results", "כלום: כתובת ה-r2.dev היא זו שהופיעה בתוצאות החיפוש"), next: "lose", score: -15,
            feedback: T("Each public path is independent. The custom domain still serves every export, from cache even.", "כל דרך ציבורית עצמאית. ה-custom domain עדיין מגיש כל export, ואפילו מה-cache.") }
        ]
      },
      s3: {
        text: T(
          "Exposure is contained. Legal asks: which files, whose data, since when, and who turned public access on?",
          "החשיפה נבלמה. המחלקה המשפטית שואלת: אילו קבצים, של מי, ממתי, ומי הדליק את הגישה הציבורית?"
        ),
        data: `Audit log (account)
  2026-12-05 02:51 UTC  user: ci-bot token "r2-admin-ci"  action: R2 bucket dev-url enable  bucket: shop-files

Zone HTTP logs (Logpush, files.shop.example, path starts with /exports/)
  requests: 18,402   unique paths: 3,117   2xx: 17,950
  first seen: 2026-12-05 03:04 UTC

$ aws s3 ls s3://shop-files/exports/ --recursive --endpoint-url $R2 | wc -l
4,920`,
        choices: [
          { label: T("Treat all 4,920 exports as exposed for the r2.dev window, use zone logs to confirm the 3,117 fetched via the domain, map keys to customers and start the notification process", "להתייחס לכל 4,920 ה-exports כחשופים בחלון של r2.dev, להשתמש ב-logs של ה-zone כדי לאשר את 3,117 שנמשכו דרך ה-domain, למפות keys ללקוחות ולהתחיל את תהליך ההודעה"), next: "s4", score: 15,
            feedback: T("Correct scoping: r2.dev traffic does not appear in your zone logs, so for that window you cannot prove a file was not read. The audit log answers who and when.", "הגדרת היקף נכונה: traffic של r2.dev לא מופיע ב-logs של ה-zone, אז לחלון הזה אי אפשר להוכיח שקובץ לא נקרא. ה-audit log עונה על מי ומתי.") },
          { label: T("Report only the 3,117 files seen in the zone logs", "לדווח רק על 3,117 הקבצים שנראו ב-logs של ה-zone"), next: "s4", score: -5,
            feedback: T("Under-reporting: the r2.dev URL was public too, and it has no per-request logs in your zone. You would have to correct the report later.", "דיווח חסר: גם כתובת ה-r2.dev הייתה ציבורית, ואין לה logs לכל בקשה ב-zone שלך. תצטרך לתקן את הדיווח אחר כך.") }
        ]
      },
      s4: {
        text: T(
          "The audit log shows a CI token with admin rights on all R2 buckets enabled the dev URL during a 'debug image upload' job. The same token signs the 7-day presigned links in export emails.",
          "ה-audit log מראה ש-token של CI עם הרשאות admin על כל ה-buckets של R2 הדליק את כתובת ה-dev במהלך job של 'debug image upload'. אותו token חותם גם על הקישורים ה-presigned ל-7 ימים במיילים של ה-exports."
        ),
        choices: [
          { label: T("Roll the token now (this invalidates every presigned URL it signed), replace it with two scoped tokens: object read/write on images only for CI, and a separate signer for exports", "להחליף את ה-token עכשיו (זה מבטל כל presigned URL שהוא חתם), ולהחליף אותו בשני tokens מוגבלים: קריאה וכתיבה רק על התמונות ל-CI, ו-signer נפרד ל-exports"), next: "s5", score: 15,
            feedback: T("Right. Rolling the signing key is the only way to revoke outstanding presigned URLs early, and least privilege stops a CI job from changing bucket settings.", "נכון. החלפת מפתח החתימה היא הדרך היחידה לבטל מוקדם presigned URLs שכבר יצאו, ו-least privilege מונע מ-job של CI לשנות הגדרות של bucket.") },
          { label: T("Keep the token; links expire in 7 days anyway", "להשאיר את ה-token; הקישורים פגים בכל מקרה תוך 7 ימים"), next: "s5", score: -10,
            feedback: T("Links that leaked with the exports stay valid for up to a week, and an over-privileged CI token is how this started.", "קישורים שדלפו יחד עם ה-exports נשארים תקפים עד שבוע, ו-token של CI עם יותר מדי הרשאות הוא בדיוק איך זה התחיל.") }
        ]
      },
      s5: {
        text: T(
          "Now the structural fix. How should exports be stored and delivered from now on?",
          "עכשיו התיקון המבני. איך צריך לאחסן ולהגיש exports מעכשיו?"
        ),
        choices: [
          { label: T("Split buckets: shop-public-assets (custom domain, cached) and shop-exports (no public access at all). The app checks the session and returns a 10-minute presigned GET; a lifecycle rule expires exports after 7 days", "לפצל buckets: shop-public-assets (custom domain עם cache) ו-shop-exports (בלי שום גישה ציבורית). האפליקציה בודקת session ומחזירה presigned GET ל-10 דקות; lifecycle rule מוחק exports אחרי 7 ימים"), next: "s6", score: 15,
            feedback: T("This removes the whole class of mistake: no public path can ever reach the private bucket, links are short-lived, and old exports do not pile up.", "זה מעלים את כל סוג הטעות: אף דרך ציבורית לא יכולה להגיע ל-bucket הפרטי, הקישורים קצרי חיים, ו-exports ישנים לא נערמים.") },
          { label: T("Keep one bucket and give exports long random key names", "להשאיר bucket אחד ולתת ל-exports שמות key ארוכים ואקראיים"), next: "s6", score: -10,
            feedback: T("Obscurity is not access control: keys leak through emails, browser history, referrers and logs, and the next public toggle exposes everything again.", "הסתרה היא לא בקרת גישה: keys דולפים דרך מיילים, היסטוריית דפדפן, referrers ו-logs, והדלקה ציבורית הבאה תחשוף שוב הכל.") },
          { label: T("Keep one bucket and rely on the WAF rule permanently", "להשאיר bucket אחד ולסמוך על חוק ה-WAF לתמיד"), next: "s6", score: 0,
            feedback: T("It works until someone re-enables r2.dev, which bypasses the WAF entirely. Fine as a stopgap, weak as the design.", "זה עובד עד שמישהו ידליק שוב את r2.dev, שעוקף את ה-WAF לגמרי. בסדר כפתרון ביניים, חלש כתכנון.") }
        ]
      },
      s6: {
        text: T(
          "Last step: how do you make sure nobody repeats this in six months?",
          "צעד אחרון: איך מוודאים שאף אחד לא יחזור על זה בעוד חצי שנה?"
        ),
        choices: [
          { label: T("Manage buckets, domains and tokens in Terraform; add a scheduled CI check that fails if dev-url get or domain list returns anything for buckets tagged private; alert on dev-url enable events in the audit log", "לנהל buckets, domains ו-tokens ב-Terraform; להוסיף בדיקה מתוזמנת ב-CI שנכשלת אם dev-url get או domain list מחזירים משהו על buckets שמסומנים כפרטיים; להתריע על אירועי dev-url enable ב-audit log"), next: "win", score: 15,
            feedback: T("A guardrail that runs on its own, plus detection when it is bypassed. That is what turns an incident into a fixed class of bug.", "Guardrail שרץ לבד, ועוד זיהוי כשעוקפים אותו. זה מה שהופך incident לסוג באג שתוקן.") },
          { label: T("Write a wiki page asking people not to enable public access", "לכתוב דף wiki שמבקש מאנשים לא להדליק גישה ציבורית"), next: "lose", score: -5,
            feedback: T("Docs help, but a CI bot made this change at 03:00. Without an automatic check the same toggle will flip again.", "תיעוד עוזר, אבל bot של CI עשה את השינוי הזה ב-03:00. בלי בדיקה אוטומטית אותו מתג יתהפך שוב.") }
        ]
      },
      win: {
        text: T(
          "Contained in minutes, scoped honestly, signing keys rolled, private data moved to a bucket with no public path, presigned links of 10 minutes, and a guardrail that alerts before a crawler does. The postmortem is about least privilege and bucket design, not luck.",
          "נבלם תוך דקות, ההיקף הוגדר ביושר, מפתחות החתימה הוחלפו, ה-data הפרטי עבר ל-bucket בלי שום דרך ציבורית, קישורים presigned ל-10 דקות, ו-guardrail שמתריע לפני ש-crawler מגיע. ה-postmortem עוסק ב-least privilege ובתכנון buckets, לא במזל."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The leak continued or came back: either a public path stayed open, data was destroyed along with the evidence, or nothing prevents the next toggle. Remember: every public path (r2.dev, each custom domain) is independent, presigned URLs are bearer tokens until the signing key is rolled, and private files never share a bucket with public ones.",
          "הדליפה נמשכה או חזרה: או שדרך ציבורית נשארה פתוחה, או שה-data נהרס יחד עם הראיות, או ששום דבר לא מונע את ההדלקה הבאה. תזכור: כל דרך ציבורית (r2.dev, כל custom domain) עצמאית, presigned URLs הם bearer tokens עד שמחליפים את מפתח החתימה, וקבצים פרטיים אף פעם לא חולקים bucket עם קבצים ציבוריים."
        ),
        end: "lose"
      }
    },
    lessons: ["cloudflare-r2-deep", "cloud-storage-lifecycle", "s3-deep"]
  });
})();
