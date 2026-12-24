window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
/* =========================================================================
   Google Cloud resources (track "gcp"), part 1: Pub/Sub, Cloud Storage, BigQuery.
   One deep, practical lesson per service. Limits and prices checked against
   cloud.google.com docs in December 2026.
   ========================================================================= */
(function () {
const t = (en, he) => ({ en, he });

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-pubsub",
  track: "gcp",
  order: 1,
  icon: "📣",
  level: 2,
  minutes: 16,
  title: t("Pub/Sub in Depth: Subscriptions, Acks, Ordering, Dead Letters, Replay", "Pub/Sub לעומק: subscriptions, ack, ordering, dead letter ו-replay"),
  tldr: t(
    "Pub/Sub is Google's serverless, global message bus: publishers write to a topic, every subscription gets its own copy, and each message must be acked before its ack deadline or it comes back. Delivery is at-least-once unless you turn on exactly-once (pull only, one region); order is guaranteed only per ordering key; failures go to a dead-letter topic after 5-100 attempts; and seek to a time or snapshot replays history. Messages up to 10 MB, retention up to 31 days.",
    "Pub/Sub הוא ה-message bus הגלובלי וה-serverless של Google: publishers כותבים ל-topic, כל subscription מקבל עותק משלו, וכל הודעה צריכה ack לפני שה-ack deadline נגמר, אחרת היא חוזרת. המסירה היא at-least-once, אלא אם מדליקים exactly-once (רק ב-pull ובתוך region אחד); סדר מובטח רק לכל ordering key; הודעות שנכשלות עוברות ל-dead-letter topic אחרי 5 עד 100 ניסיונות; ו-seek לזמן או ל-snapshot מריץ היסטוריה מחדש. הודעות עד 10 MB, retention עד 31 יום."
  ),
  analogy: t(
    "Pub/Sub is a newspaper printing house with a subscription desk. The publisher prints one edition (publishes to a topic); each subscriber (subscription) gets its own copy delivered, independent of the others. A courier hands you the paper and waits at the door for your signature (ack) for a fixed time; if you don't sign, he comes back later with the same paper. Sign too slowly and you get two copies. After 5 failed deliveries the paper goes to the returns office (dead-letter topic), and the archive (retention + seek) lets you ask for last Tuesday's edition again.",
    "Pub/Sub הוא בית דפוס של עיתון עם דלפק מנויים. המוציא לאור מדפיס מהדורה אחת (publish ל-topic), וכל מנוי (subscription) מקבל עותק משלו, בלי קשר לאחרים. שליח מוסר לך את העיתון ומחכה בדלת לחתימה שלך (ack) זמן קבוע; אם לא חתמת, הוא חוזר אחר כך עם אותו עיתון. חותם לאט מדי? תקבל שני עותקים. אחרי 5 מסירות שנכשלו העיתון הולך למחלקת ההחזרות (dead-letter topic), והארכיון (retention ו-seek) נותן לך לבקש שוב את המהדורה של יום שלישי שעבר."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>cloud-event-services</strong> placed Pub/Sub next to SQS, SNS, Service Bus and Event Grid. This lesson is the operator's view: the knobs, the numbers and the failure modes.</p>
<p>Pub/Sub is <strong>one service that is both queue and topic</strong>. A topic with one subscription and many workers pulling from it is a work queue; a topic with N subscriptions is fan-out, each subscription with its own backlog, ack state and retry policy. There are no partitions or brokers to size: throughput scales with the number of publishers and subscriber streams, and you pay per byte.</p>
<ul>
<li><strong>Use it for</strong>: decoupling services ("order placed" ← billing, email, analytics), buffering spikes in front of Cloud Run or GKE workers, streaming events into BigQuery or Cloud Storage without code, and fan-in of telemetry from many regions (topics are global).</li>
<li><strong>Don't use it for</strong>: request/response RPC, per-message scheduled delivery ("run this at 14:05"), or a log that many consumers re-read from arbitrary offsets for months.</li>
</ul>
<table>
<tr><th>Need</th><th>Pick instead</th></tr>
<tr><td>Dispatch HTTP tasks with per-task scheduling, rate limits and dedup by task name</td><td>Cloud Tasks</td></tr>
<tr><td>Route Google Cloud events (GCS object finalize, audit logs) to Cloud Run as CloudEvents</td><td>Eventarc (it uses Pub/Sub under the hood)</td></tr>
<tr><td>Kafka API, partitions and offsets, long retention, existing Kafka Connect / Streams code</td><td>Managed Service for Apache Kafka</td></tr>
</table>`,
`<p>השיעור <strong>cloud-event-services</strong> שם את Pub/Sub ליד SQS, SNS, Service Bus ו-Event Grid. השיעור הזה הוא המבט של מי שמתפעל: הכפתורים, המספרים ואיך זה נשבר.</p>
<p>Pub/Sub הוא <strong>שירות אחד שהוא גם queue וגם topic</strong>. Topic עם subscription אחד והרבה workers שמושכים ממנו הוא work queue; topic עם N subscriptions הוא fan-out, ולכל subscription יש backlog, מצב ack ו-retry policy משלו. אין partitions ואין brokers לתכנן: ה-throughput גדל עם מספר ה-publishers וה-streams של ה-subscribers, ומשלמים לפי byte.</p>
<ul>
<li><strong>מתאים ל</strong>: ניתוק בין שירותים (אירוע "הזמנה בוצעה" ← billing, מיילים, analytics), ספיגת קפיצות לפני workers ב-Cloud Run או ב-GKE, הזרמת events ל-BigQuery או ל-Cloud Storage בלי קוד, ואיסוף טלמטריה מהרבה regions (ה-topics גלובליים).</li>
<li><strong>לא מתאים ל</strong>: RPC של בקשה ותשובה, מסירה מתוזמנת להודעה בודדת ("תריץ את זה ב-14:05"), או log שהרבה צרכנים קוראים מחדש מ-offsets שרירותיים לאורך חודשים.</li>
</ul>
<table>
<tr><th>צורך</th><th>מה לבחור במקום</th></tr>
<tr><td>לשגר משימות HTTP עם תזמון לכל משימה, rate limits ו-dedup לפי שם המשימה</td><td>Cloud Tasks</td></tr>
<tr><td>לנתב events של Google Cloud (object finalize ב-GCS, audit logs) ל-Cloud Run בפורמט CloudEvents</td><td>Eventarc (מתחת למכסה הוא משתמש ב-Pub/Sub)</td></tr>
<tr><td>Kafka API, partitions ו-offsets, retention ארוך, קוד קיים של Kafka Connect או Kafka Streams</td><td>Managed Service for Apache Kafka</td></tr>
</table>`
      )
    },
    {
      h: t("The core model: subscriptions, acks, delivery guarantees, limits", "המודל: subscriptions, ack, הבטחות מסירה ומגבלות"),
      body: t(
`<p><strong>Subscription types</strong> (all attached to one topic, each gets every message that matches its filter):</p>
<ul>
<li><strong>Pull / StreamingPull</strong>: your workers open a long-lived gRPC stream and the client library leases messages. The default and the most efficient. The only type that supports exactly-once.</li>
<li><strong>Push</strong>: Pub/Sub POSTs each message to an HTTPS endpoint (Cloud Run, GKE ingress) with an OIDC token. A 2xx is the ack; anything else or a timeout is a nack.</li>
<li><strong>Export subscriptions</strong>: BigQuery, Cloud Storage (and Bigtable) subscriptions write messages straight to the sink. No consumer code, priced per TiB on top of normal throughput.</li>
</ul>
<p><strong>Lease and ack</strong>: after delivery, the subscriber has the <strong>ack deadline</strong> (default 10 s, range 10-600 s) to ack. The client libraries keep extending it with <code>modifyAckDeadline</code> while your callback runs (lease management), so a 3-minute job doesn't get redelivered at second 11. A nack, a crash or an expired lease means redelivery, possibly to another worker.</p>
<p><strong>Delivery guarantees</strong>:</p>
<ul>
<li><strong>At-least-once</strong> (default): duplicates happen. Make handlers idempotent (dedup on <code>message_id</code> or a business key).</li>
<li><strong>Exactly-once</strong> (<code>--enable-exactly-once-delivery</code>): no redelivery after a <em>successful</em> ack, and the ack call returns an error you must check. Pull and StreamingPull only (not push or export), and the guarantee holds only when subscribers connect to the same region. It costs latency and has its own regional quota.</li>
<li><strong>Ordering</strong>: enable message ordering on the subscription and publish with an <code>ordering_key</code>. Order is per key, for messages published in the same region; each key is limited to about 1 MBps of publish throughput, and a failed publish blocks that key until you call <code>resume_publish</code>.</li>
</ul>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Message size (data field)</td><td>10 MB; publish request 10 MB / 1,000 messages</td></tr>
<tr><td>Attributes</td><td>100 per message, key 256 bytes, value 1,024 bytes</td></tr>
<tr><td>Ack deadline</td><td>10 s default, 10-600 s</td></tr>
<tr><td>Subscription retention</td><td>7 days default, 10 minutes to 31 days (optionally keep acked messages)</td></tr>
<tr><td>Topic retention</td><td>off by default, up to 31 days (lets new subscriptions seek into the past)</td></tr>
<tr><td>Dead-letter max delivery attempts</td><td>5-100 (default 5)</td></tr>
<tr><td>Retry policy backoff</td><td>immediate by default; exponential with min/max between 0 and 600 s</td></tr>
<tr><td>Inactive subscription expiry</td><td>31 days default (set "never expire" for low-traffic subs)</td></tr>
<tr><td>Exactly-once consume quota</td><td>regional, e.g. 1,000,000 messages/min in us-central1, 180,000/min in small regions</td></tr>
<tr><td>StreamingPull</td><td>10 MBps per open stream: scale by adding streams/workers</td></tr>
</table>
<p>Pub/Sub Lite (zonal, capacity-provisioned) is <strong>deprecated and turns down on January 31, 2027</strong>. Don't start anything on it; migrate to Pub/Sub or Managed Kafka.</p>`,
`<p><strong>סוגי subscriptions</strong> (כולם מחוברים ל-topic אחד, וכל אחד מקבל כל הודעה שעוברת את ה-filter שלו):</p>
<ul>
<li><strong>Pull / StreamingPull</strong>: ה-workers שלך פותחים stream ארוך של gRPC וה-client library מחכיר (lease) הודעות. ברירת המחדל והכי יעיל. הסוג היחיד שתומך ב-exactly-once.</li>
<li><strong>Push</strong>: Pub/Sub שולח POST עם כל הודעה ל-endpoint של HTTPS (Cloud Run, ingress של GKE) עם OIDC token. תשובת 2xx היא ה-ack; כל דבר אחר או timeout הוא nack.</li>
<li><strong>Export subscriptions</strong>: subscriptions מסוג BigQuery, Cloud Storage (וגם Bigtable) כותבים את ההודעות ישר ליעד. בלי קוד צרכן, ומשלמים לפי TiB מעבר ל-throughput הרגיל.</li>
</ul>
<p><strong>Lease ו-ack</strong>: אחרי המסירה יש ל-subscriber את ה-<strong>ack deadline</strong> (ברירת מחדל 10 שניות, טווח של 10 עד 600 שניות) כדי לעשות ack. ה-client libraries מאריכות אותו כל הזמן עם <code>modifyAckDeadline</code> בזמן שה-callback שלך רץ (lease management), כך ש-job של 3 דקות לא נמסר שוב בשנייה ה-11. Nack, קריסה או lease שפג אומרים מסירה חוזרת, אולי ל-worker אחר.</p>
<p><strong>הבטחות מסירה</strong>:</p>
<ul>
<li><strong>At-least-once</strong> (ברירת מחדל): כפילויות קורות. תכתוב handlers אידמפוטנטיים (dedup לפי <code>message_id</code> או מפתח עסקי).</li>
<li><strong>Exactly-once</strong> (<code>--enable-exactly-once-delivery</code>): אין מסירה חוזרת אחרי ack <em>שהצליח</em>, וקריאת ה-ack מחזירה שגיאה שחובה לבדוק. רק ב-Pull וב-StreamingPull (לא ב-push ולא ב-export), וההבטחה תקפה רק כשה-subscribers מתחברים לאותו region. זה עולה ב-latency ויש לזה quota אזורי משלו.</li>
<li><strong>Ordering</strong>: מדליקים message ordering על ה-subscription ומפרסמים עם <code>ordering_key</code>. הסדר נשמר לכל key, להודעות שפורסמו באותו region; כל key מוגבל לבערך 1 MBps של publish, ו-publish שנכשל חוסם את ה-key עד שקוראים ל-<code>resume_publish</code>.</li>
</ul>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל הודעה (שדה ה-data)</td><td>10 MB; בקשת publish עד 10 MB או 1,000 הודעות</td></tr>
<tr><td>Attributes</td><td>100 להודעה, key עד 256 bytes, value עד 1,024 bytes</td></tr>
<tr><td>Ack deadline</td><td>ברירת מחדל 10 שניות, טווח 10-600 שניות</td></tr>
<tr><td>Retention של subscription</td><td>ברירת מחדל 7 ימים, מ-10 דקות ועד 31 יום (אפשר לשמור גם הודעות שקיבלו ack)</td></tr>
<tr><td>Retention של topic</td><td>כבוי כברירת מחדל, עד 31 יום (מאפשר ל-subscriptions חדשים לעשות seek אחורה)</td></tr>
<tr><td>Max delivery attempts ל-dead letter</td><td>5-100 (ברירת מחדל 5)</td></tr>
<tr><td>Backoff של retry policy</td><td>מיידי כברירת מחדל; exponential עם min/max בין 0 ל-600 שניות</td></tr>
<tr><td>תפוגה של subscription לא פעיל</td><td>31 יום כברירת מחדל (להגדיר "never expire" ל-subscriptions עם מעט תנועה)</td></tr>
<tr><td>Quota של exactly-once</td><td>אזורי, למשל 1,000,000 הודעות לדקה ב-us-central1 ו-180,000 לדקה ב-regions קטנים</td></tr>
<tr><td>StreamingPull</td><td>10 MBps לכל stream פתוח: מגדילים עם עוד streams ועוד workers</td></tr>
</table>
<p>Pub/Sub Lite (אזורי, עם קיבולת שמזמינים מראש) <strong>deprecated ונסגר ב-31 בינואר 2027</strong>. אל תתחיל עליו שום דבר חדש; תעבור ל-Pub/Sub או ל-Managed Kafka.</p>`
      )
    },
    {
      h: t("Hands-on: create, publish, consume, replay", "Hands-on: ליצור, לפרסם, לצרוך ולהריץ מחדש"),
      body: t(
`<pre># topic with 7 days of retention so new subscribers can replay
gcloud pubsub topics create orders --message-retention-duration=7d
gcloud pubsub topics create orders-dlq

# pull subscription: 60 s ack deadline, DLQ after 5 tries, backoff 10 s..600 s,
# only EU orders, never expire
gcloud pubsub subscriptions create billing-sub --topic=orders \\
  --ack-deadline=60 --dead-letter-topic=orders-dlq --max-delivery-attempts=5 \\
  --min-retry-delay=10s --max-retry-delay=600s \\
  --message-filter='attributes.region = "eu"' --expiration-period=never
gcloud pubsub subscriptions create orders-dlq-sub --topic=orders-dlq

gcloud pubsub topics publish orders --message='{"id":42}' --attribute=region=eu
gcloud pubsub subscriptions pull billing-sub --auto-ack --limit=5

# replay: snapshot before a risky deploy, seek back if the new code corrupts data
gcloud pubsub snapshots create pre-deploy --subscription=billing-sub
gcloud pubsub subscriptions seek billing-sub --snapshot=pre-deploy
gcloud pubsub subscriptions seek billing-sub --time=2026-12-01T08:00:00Z</pre>
<p>The DLQ only works if the Pub/Sub service agent (<code>service-PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com</code>) can publish to the DLQ topic and subscribe to the source subscription. The console grants it; Terraform and gcloud don't.</p>
<pre>resource "google_pubsub_topic" "orders" {
  name                       = "orders"
  message_retention_duration = "604800s"
}
resource "google_pubsub_subscription" "billing" {
  name                       = "billing-sub"
  topic                      = google_pubsub_topic.orders.id
  ack_deadline_seconds       = 60
  enable_exactly_once_delivery = true
  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.orders_dlq.id
    max_delivery_attempts = 5
  }
  retry_policy {
    minimum_backoff = "10s"
    maximum_backoff = "600s"
  }
  expiration_policy { ttl = "" }   # never expire
}</pre>
<pre># Python subscriber with flow control: at most 100 messages / 50 MiB in memory
from google.cloud import pubsub_v1
sub = pubsub_v1.SubscriberClient()
path = sub.subscription_path("acme-prod", "billing-sub")
flow = pubsub_v1.types.FlowControl(max_messages=100, max_bytes=50 * 1024 * 1024)

def handle(msg):
    if already_processed(msg.message_id):   # idempotency
        msg.ack(); return
    charge(msg.data)
    msg.ack()           # with exactly-once: msg.ack_with_response().result()

future = sub.subscribe(path, callback=handle, flow_control=flow)
future.result()</pre>
<p>Flow control is the backpressure knob: without it a fast topic floods one pod's memory and every leased message waits in RAM while its lease keeps getting extended. The client defaults are 1,000 messages and 100 MiB per subscriber client.</p>`,
`<pre># topic with 7 days of retention so new subscribers can replay
gcloud pubsub topics create orders --message-retention-duration=7d
gcloud pubsub topics create orders-dlq

# pull subscription: 60 s ack deadline, DLQ after 5 tries, backoff 10 s..600 s,
# only EU orders, never expire
gcloud pubsub subscriptions create billing-sub --topic=orders \\
  --ack-deadline=60 --dead-letter-topic=orders-dlq --max-delivery-attempts=5 \\
  --min-retry-delay=10s --max-retry-delay=600s \\
  --message-filter='attributes.region = "eu"' --expiration-period=never
gcloud pubsub subscriptions create orders-dlq-sub --topic=orders-dlq

gcloud pubsub topics publish orders --message='{"id":42}' --attribute=region=eu
gcloud pubsub subscriptions pull billing-sub --auto-ack --limit=5

# replay: snapshot before a risky deploy, seek back if the new code corrupts data
gcloud pubsub snapshots create pre-deploy --subscription=billing-sub
gcloud pubsub subscriptions seek billing-sub --snapshot=pre-deploy
gcloud pubsub subscriptions seek billing-sub --time=2026-12-01T08:00:00Z</pre>
<p>ה-DLQ עובד רק אם ל-service agent של Pub/Sub (<code>service-PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com</code>) יש הרשאה לעשות publish ל-topic של ה-DLQ ו-subscribe ל-subscription המקורי. ה-console נותן את ההרשאות לבד; Terraform ו-gcloud לא.</p>
<pre>resource "google_pubsub_topic" "orders" {
  name                       = "orders"
  message_retention_duration = "604800s"
}
resource "google_pubsub_subscription" "billing" {
  name                       = "billing-sub"
  topic                      = google_pubsub_topic.orders.id
  ack_deadline_seconds       = 60
  enable_exactly_once_delivery = true
  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.orders_dlq.id
    max_delivery_attempts = 5
  }
  retry_policy {
    minimum_backoff = "10s"
    maximum_backoff = "600s"
  }
  expiration_policy { ttl = "" }   # never expire
}</pre>
<pre># Python subscriber with flow control: at most 100 messages / 50 MiB in memory
from google.cloud import pubsub_v1
sub = pubsub_v1.SubscriberClient()
path = sub.subscription_path("acme-prod", "billing-sub")
flow = pubsub_v1.types.FlowControl(max_messages=100, max_bytes=50 * 1024 * 1024)

def handle(msg):
    if already_processed(msg.message_id):   # idempotency
        msg.ack(); return
    charge(msg.data)
    msg.ack()           # with exactly-once: msg.ack_with_response().result()

future = sub.subscribe(path, callback=handle, flow_control=flow)
future.result()</pre>
<p>Flow control הוא הכפתור של backpressure: בלעדיו topic מהיר מציף את הזיכרון של Pod אחד, וכל הודעה שהוחכרה מחכה ב-RAM בזמן שה-lease שלה ממשיך להתארך. ברירות המחדל של ה-client הן 1,000 הודעות ו-100 MiB לכל subscriber client.</p>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Identity</strong>: workloads use a service account (Workload Identity on GKE, the service's own SA on Cloud Run). Grant <code>roles/pubsub.publisher</code> on the <em>topic</em> and <code>roles/pubsub.subscriber</code> on the <em>subscription</em>, not project-wide <code>roles/pubsub.editor</code>. No keys: never download SA JSON keys for Pub/Sub clients.</li>
<li><strong>Push auth</strong>: configure the push subscription with <code>--push-auth-service-account</code> so every request carries an OIDC token, and have the endpoint verify the audience. On Cloud Run, keep the service private and grant that SA <code>roles/run.invoker</code>.</li>
<li><strong>Network</strong>: Pub/Sub is a Google API, reached through Private Google Access or a Private Service Connect endpoint for Google APIs from VMs without public IPs. To stop data exfiltration, put the project in a <strong>VPC Service Controls</strong> perimeter: a stolen token then can't publish to a topic in another project.</li>
<li><strong>Encryption and residency</strong>: encrypted at rest by default; use <strong>CMEK</strong> (<code>--topic-encryption-key</code>) when policy requires your own Cloud KMS key, and a <strong>message storage policy</strong> (<code>--message-storage-policy-allowed-regions</code>) to keep messages in, for example, EU regions.</li>
<li><strong>Schemas</strong>: attach an Avro or Protocol Buffer schema to a topic and Pub/Sub rejects messages that don't match at publish time, which is cheaper than a poison message reaching 12 consumers.</li>
</ul>
<blockquote>⚠️ Production tip: the classic misconfiguration is a push endpoint that is public and doesn't check the token, so anyone who guesses the URL can inject "payment succeeded" messages.</blockquote>`,
`<ul>
<li><strong>זהות</strong>: workloads משתמשים ב-service account (ב-GKE דרך Workload Identity, ב-Cloud Run דרך ה-SA של השירות). תן <code>roles/pubsub.publisher</code> על ה-<em>topic</em> ו-<code>roles/pubsub.subscriber</code> על ה-<em>subscription</em>, ולא <code>roles/pubsub.editor</code> על כל הפרויקט. בלי keys: אף פעם לא מורידים JSON key של SA בשביל clients של Pub/Sub.</li>
<li><strong>Auth ב-push</strong>: מגדירים ל-push subscription את <code>--push-auth-service-account</code> כדי שכל בקשה תגיע עם OIDC token, וה-endpoint בודק את ה-audience. ב-Cloud Run משאירים את השירות פרטי ונותנים ל-SA הזה <code>roles/run.invoker</code>.</li>
<li><strong>רשת</strong>: Pub/Sub הוא Google API, ומגיעים אליו דרך Private Google Access או endpoint של Private Service Connect ל-Google APIs ממכונות בלי IP ציבורי. כדי לעצור הוצאת מידע שמים את הפרויקט בתוך perimeter של <strong>VPC Service Controls</strong>: token שנגנב לא יוכל לעשות publish ל-topic בפרויקט אחר.</li>
<li><strong>הצפנה ו-residency</strong>: מוצפן at rest כברירת מחדל; משתמשים ב-<strong>CMEK</strong> (<code>--topic-encryption-key</code>) כשהמדיניות דורשת מפתח Cloud KMS משלך, וב-<strong>message storage policy</strong> (<code>--message-storage-policy-allowed-regions</code>) כדי להשאיר הודעות, למשל, ב-regions של האיחוד האירופי.</li>
<li><strong>Schemas</strong>: מחברים schema של Avro או Protocol Buffer ל-topic, ו-Pub/Sub דוחה כבר ב-publish הודעות שלא מתאימות. זה זול יותר מ-poison message שמגיע ל-12 צרכנים.</li>
</ul>
<blockquote>⚠️ Production tip: ה-misconfiguration הקלאסי הוא push endpoint ציבורי שלא בודק את ה-token, ואז כל מי שמנחש את ה-URL יכול להזריק הודעות של "התשלום הצליח".</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>Scaling</strong> is automatic on the service side; your side is the number of subscriber streams and workers. Scale workers on backlog, not CPU: KEDA or Cloud Run use <code>num_undelivered_messages</code> per subscription.</p>
<p><strong>Reliability</strong>: topics are global and messages are stored in the publishing region (synchronously in at least two zones). If a region fails, publishers in other regions keep working; messages already stored in the failed region wait until it recovers. Use <strong>snapshots before deploys</strong> and topic retention so a bad consumer release is a <code>seek</code>, not a data loss.</p>
<p><strong>Pricing (as of 2026)</strong>: throughput is $40 per TiB beyond the first 10 GiB per month, counted on publish <em>and</em> on every subscription that delivers it; BigQuery and Cloud Storage subscriptions cost $50 per TiB. Each publish request is billed at least 1 KB, so batch small messages. Message storage costs $0.27 per GiB-month for topic retention, retained acked messages, and unacked backlog older than 24 hours. Cross-region delivery adds data transfer.</p>
<p>The classic surprise bill: a 1 MB message published once and read by 8 subscriptions is billed as 9 MB. Add a dead subscription nobody reads and its 7-day backlog grows storage charges silently.</p>
<table>
<tr><th>Alert on</th><th>Why</th></tr>
<tr><td><code>subscription/oldest_unacked_message_age</code></td><td>The best "consumers are stuck" signal; alert when it passes your SLO (for example 5 minutes)</td></tr>
<tr><td><code>subscription/num_undelivered_messages</code></td><td>Backlog size, also the autoscaling input</td></tr>
<tr><td>Messages in the dead-letter subscription</td><td>Any growth means a poison message or a consumer bug</td></tr>
<tr><td><code>subscription/push_request_count</code> by response class</td><td>A wave of 5xx means push retries are hammering your service</td></tr>
<tr><td><code>topic/send_request_count</code> with error codes</td><td>Publish failures, quota exceeded</td></tr>
</table>`,
`<p><strong>Scaling</strong> בצד השירות הוא אוטומטי; הצד שלך הוא מספר ה-streams וה-workers של ה-subscribers. מגדילים workers לפי backlog, לא לפי CPU: KEDA או Cloud Run משתמשים ב-<code>num_undelivered_messages</code> של כל subscription.</p>
<p><strong>אמינות</strong>: ה-topics גלובליים וההודעות נשמרות ב-region שבו פורסמו (באופן סינכרוני בלפחות שני zones). אם region נופל, publishers ב-regions אחרים ממשיכים לעבוד; הודעות שכבר נשמרו ב-region שנפל מחכות עד שהוא חוזר. תעשה <strong>snapshots לפני deploy</strong> ותדליק retention על ה-topic, כדי ש-release רע של צרכן יהיה <code>seek</code> ולא אובדן מידע.</p>
<p><strong>תמחור (נכון ל-2026)</strong>: throughput עולה $40 לכל TiB אחרי 10 GiB הראשונים בחודש, ונספר גם ב-publish <em>וגם</em> בכל subscription שמוסר את ההודעה; subscriptions של BigQuery ו-Cloud Storage עולים $50 לכל TiB. כל בקשת publish מחויבת לפחות כ-1 KB, אז תעשה batch להודעות קטנות. אחסון הודעות עולה $0.27 לכל GiB לחודש: על retention של topic, על הודעות ששומרים אחרי ack ועל backlog שלא קיבל ack ותקוע יותר מ-24 שעות. מסירה בין regions מוסיפה עלות של data transfer.</p>
<p>החשבון המפתיע הקלאסי: הודעה של 1 MB שפורסמה פעם אחת ונקראת ע"י 8 subscriptions מחויבת כמו 9 MB. תוסיף subscription מת שאף אחד לא קורא, וה-backlog שלו של 7 ימים מגדיל את עלויות האחסון בשקט.</p>
<table>
<tr><th>להתריע על</th><th>למה</th></tr>
<tr><td><code>subscription/oldest_unacked_message_age</code></td><td>הסיגנל הכי טוב ל"הצרכנים תקועים"; להתריע כשהוא עובר את ה-SLO (למשל 5 דקות)</td></tr>
<tr><td><code>subscription/num_undelivered_messages</code></td><td>גודל ה-backlog, וגם הקלט ל-autoscaling</td></tr>
<tr><td>הודעות ב-subscription של ה-dead letter</td><td>כל עלייה פירושה poison message או באג בצרכן</td></tr>
<tr><td><code>subscription/push_request_count</code> לפי סוג תשובה</td><td>גל של 5xx אומר שה-retries של push מפציצים את השירות שלך</td></tr>
<tr><td><code>topic/send_request_count</code> עם קודי שגיאה</td><td>כשלים ב-publish, חריגה מ-quota</td></tr>
</table>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים אחרים"),
      body: t(
`<table>
<tr><th>GCP</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Pub/Sub topic + subscriptions</td><td>SNS topic fanning out to SQS queues</td><td>Service Bus topic + subscriptions</td><td>Pub/Sub is one service and one bill; on AWS you wire two services and an SQS policy</td></tr>
<tr><td>Pub/Sub pull subscription as a queue</td><td>SQS Standard</td><td>Service Bus queue / Storage Queues</td><td>SQS has visibility timeout (up to 12 h) and per-message delay; Pub/Sub has ack deadline up to 600 s with lease extension</td></tr>
<tr><td>Ordering keys</td><td>SQS FIFO message group ID</td><td>Service Bus sessions</td><td>SQS FIFO has throughput limits per queue; Pub/Sub limits about 1 MBps per key</td></tr>
<tr><td>Managed Service for Apache Kafka</td><td>MSK</td><td>Event Hubs (Kafka endpoint)</td><td>Partitions and offsets, consumers manage their own position</td></tr>
<tr><td>Eventarc</td><td>EventBridge</td><td>Event Grid</td><td>Routing of cloud events by type and attributes, not a work queue</td></tr>
</table>
<p><strong>Migrating from Kafka</strong>: there are no partitions, so per-partition order becomes per-ordering-key order, and consumer offsets become ack state plus <code>seek</code>. Long retention (months) and log compaction have no Pub/Sub equivalent: keep Kafka (Managed Kafka) for those. <strong>From SQS</strong>: visibility timeout maps to ack deadline, redrive policy to the dead-letter policy, and per-message <code>DelaySeconds</code> has no equivalent (use Cloud Tasks).</p>`,
`<table>
<tr><th>GCP</th><th>AWS</th><th>Azure</th><th>ההבדל העיקרי</th></tr>
<tr><td>Pub/Sub topic + subscriptions</td><td>SNS topic שעושה fan-out ל-SQS queues</td><td>Service Bus topic + subscriptions</td><td>Pub/Sub הוא שירות אחד וחשבון אחד; ב-AWS מחברים שני שירותים ו-policy של SQS</td></tr>
<tr><td>Pull subscription של Pub/Sub כ-queue</td><td>SQS Standard</td><td>Service Bus queue או Storage Queues</td><td>ל-SQS יש visibility timeout (עד 12 שעות) ו-delay לכל הודעה; ל-Pub/Sub יש ack deadline של עד 600 שניות עם הארכת lease</td></tr>
<tr><td>Ordering keys</td><td>Message group ID ב-SQS FIFO</td><td>Sessions ב-Service Bus</td><td>ל-SQS FIFO יש מגבלות throughput לכל queue; ב-Pub/Sub המגבלה היא בערך 1 MBps לכל key</td></tr>
<tr><td>Managed Service for Apache Kafka</td><td>MSK</td><td>Event Hubs (endpoint של Kafka)</td><td>Partitions ו-offsets, והצרכנים מנהלים את המיקום שלהם</td></tr>
<tr><td>Eventarc</td><td>EventBridge</td><td>Event Grid</td><td>ניתוב events של הענן לפי סוג ו-attributes, לא work queue</td></tr>
</table>
<p><strong>מעבר מ-Kafka</strong>: אין partitions, אז סדר לכל partition הופך לסדר לכל ordering key, וה-offsets של הצרכנים הופכים למצב ack ועוד <code>seek</code>. ל-retention ארוך (חודשים) ול-log compaction אין מקבילה ב-Pub/Sub: בשבילם תשאיר Kafka (Managed Kafka). <strong>מעבר מ-SQS</strong>: ה-visibility timeout הופך ל-ack deadline, ה-redrive policy הופך ל-dead-letter policy, ול-<code>DelaySeconds</code> לכל הודעה אין מקבילה (משתמשים ב-Cloud Tasks).</p>`
      )
    }
  ],
  diagram:
`publisher ──publish──▶ topic "orders" (global, retention 7d)
                          │
        ┌─────────────────┼──────────────────────┐
        ▼                 ▼                      ▼
 billing-sub (pull)  email-sub (push → Cloud Run)  bq-sub (BigQuery export)
   │ lease + ack 60s      │ 2xx = ack                  │ writes rows
   │ 5 failed attempts    │
   ▼                      ▼
 orders-dlq topic ──▶ orders-dlq-sub (inspect, fix, republish)

 snapshot "pre-deploy" ── seek ──▶ replay billing-sub from that point`,
  handsOn: [
    { cmd: "gcloud pubsub subscriptions describe billing-sub --format='yaml(ackDeadlineSeconds,messageRetentionDuration,deadLetterPolicy,retryPolicy,enableExactlyOnceDelivery,expirationPolicy)'", what: { en: "Audit one subscription's delivery settings: ack deadline, retention, DLQ, backoff, exactly-once and expiry.", he: "לבדוק את הגדרות המסירה של subscription אחד: ack deadline, retention, DLQ, backoff, exactly-once ותפוגה." } },
    { cmd: "gcloud pubsub subscriptions list --format='table(name.basename(),topic.basename(),expirationPolicy.ttl,deadLetterPolicy.deadLetterTopic.basename())'", what: { en: "Find subscriptions that will expire after 31 idle days or have no dead-letter topic.", he: "למצוא subscriptions שיפוגו אחרי 31 יום בלי פעילות או שאין להם dead-letter topic." } },
    { cmd: "gcloud pubsub snapshots create pre-deploy --subscription=billing-sub && gcloud pubsub subscriptions seek billing-sub --snapshot=pre-deploy", what: { en: "Take a snapshot before a consumer deploy and roll the subscription back to it if the new code misbehaves.", he: "לצלם snapshot לפני deploy של צרכן ולהחזיר אליו את ה-subscription אם הקוד החדש מתנהג לא טוב." } },
    { cmd: "gcloud pubsub topics publish orders --message='{\"id\":42}' --attribute=region=eu --ordering-key=customer-17", what: { en: "Publish a test message with an attribute (for filters) and an ordering key.", he: "לפרסם הודעת בדיקה עם attribute (בשביל filters) ועם ordering key." } },
    { cmd: "gcloud pubsub subscriptions pull orders-dlq-sub --limit=10 --format='table(message.messageId,message.attributes,message.data.decode(base64))'", what: { en: "Read what landed in the dead-letter queue, without acking it, to find the poison message.", he: "לקרוא מה נחת ב-dead-letter queue, בלי ack, כדי למצוא את ה-poison message." } }
  ],
  mnemonic: t(
    "LEAD: Lease (ack deadline, auto-extended), Exactly-once only in pull and one region, Attempts 5-100 then DLQ, Deadline to replay = retention (31 days max) + seek.",
    "LEAD: Lease (ack deadline שמתארך לבד), Exactly-once רק ב-pull ובתוך region אחד, Attempts בין 5 ל-100 ואז DLQ, Deadline ל-replay הוא ה-retention (עד 31 יום) ועוד seek."
  ),
  pitfalls: [
    t("Assuming exactly-once makes the handler safe: it covers redelivery after a successful ack in one region, not your side effects (a charge that succeeded before the crash). Keep handlers idempotent anyway.", "להניח ש-exactly-once הופך את ה-handler לבטוח: הוא מכסה מסירה חוזרת אחרי ack שהצליח בתוך region אחד, לא את ה-side effects שלך (חיוב שהצליח לפני הקריסה). תמשיך לכתוב handlers אידמפוטנטיים."),
    t("Creating the DLQ with Terraform but not granting the Pub/Sub service agent publisher on the DLQ topic and subscriber on the source subscription: messages never move, and the poison message retries until retention expires.", "ליצור את ה-DLQ עם Terraform בלי לתת ל-service agent של Pub/Sub הרשאת publisher על ה-topic של ה-DLQ והרשאת subscriber על ה-subscription המקורי: ההודעות אף פעם לא עוברות, וה-poison message ממשיך לנסות שוב עד שה-retention נגמר."),
    t("Leaving the default 31-day expiration on a subscription for a monthly job: after 31 days without activity it is deleted, and messages published meanwhile are lost for that consumer.", "להשאיר את התפוגה של 31 יום (ברירת המחדל) על subscription של job חודשי: אחרי 31 יום בלי פעילות הוא נמחק, וההודעות שפורסמו בינתיים אבודות לצרכן הזה."),
    t("No flow control on subscribers: one pod leases thousands of messages, runs out of memory, and every leased message is redelivered at once to the next pod, which then crashes too.", "בלי flow control ב-subscribers: Pod אחד מחכיר אלפי הודעות, נגמר לו הזיכרון, וכל ההודעות שהוחכרו נמסרות בבת אחת ל-Pod הבא, שקורס גם הוא.")
  ],
  interview: [
    {
      q: t("A Pub/Sub consumer processes each message in about 3 minutes and you see many duplicates. Why, and how do you fix it?", "צרכן של Pub/Sub מעבד כל הודעה בערך 3 דקות ואתה רואה הרבה כפילויות. למה, ואיך מתקנים?"),
      a: t("Messages are redelivered when the lease expires before the ack. Either the client isn't extending the deadline (custom pull loop, or a max extension shorter than the job), or flow control lets the worker lease more than it can finish, so leases expire in the queue. Fix: use the client library's lease management with a max lease extension above the job time, set the ack deadline up to 600 s, limit outstanding messages with flow control, and make the handler idempotent because at-least-once still allows duplicates.", "הודעות נמסרות שוב כשה-lease פג לפני ה-ack. או שה-client לא מאריך את ה-deadline (לולאת pull שכתבת לבד, או max extension קצר מזמן ה-job), או שה-flow control נותן ל-worker להחכיר יותר ממה שהוא מספיק, וה-leases פגים בתור. התיקון: להשתמש ב-lease management של ה-client library עם max lease extension מעל זמן ה-job, להעלות את ה-ack deadline עד 600 שניות, להגביל את ההודעות הפתוחות עם flow control, ולכתוב handler אידמפוטנטי, כי at-least-once עדיין מאפשר כפילויות.")
    },
    {
      q: t("A bad consumer release corrupted 2 hours of processing. How do you reprocess those messages with Pub/Sub?", "Release רע של צרכן השחית שעתיים של עיבוד. איך מעבדים מחדש את ההודעות האלה ב-Pub/Sub?"),
      a: t("Acked messages are normally gone, so it depends on preparation: if the subscription retains acked messages or the topic has message retention, roll back the code and seek the subscription to a timestamp before the release (or to a snapshot taken before the deploy). Everything after that point is redelivered. Without retention you replay from the source of truth instead. The lesson: snapshot before every consumer deploy and keep topic retention on critical topics.", "הודעות שקיבלו ack בדרך כלל נעלמות, אז זה תלוי בהכנה: אם ה-subscription שומר הודעות אחרי ack או שיש retention על ה-topic, מחזירים את הקוד אחורה ועושים seek ל-subscription לזמן שלפני ה-release (או ל-snapshot שצולם לפני ה-deploy). כל מה שאחרי הנקודה הזו נמסר מחדש. בלי retention צריך להריץ מחדש ממקור האמת. המסקנה: snapshot לפני כל deploy של צרכן, ו-retention על topics קריטיים.")
    },
    {
      q: t("When would you choose Managed Service for Apache Kafka over Pub/Sub?", "מתי תבחר Managed Service for Apache Kafka במקום Pub/Sub?"),
      a: t("When you need the Kafka API and ecosystem (Connect, Streams, existing clients), consumer-controlled offsets across many readers, retention longer than 31 days or log compaction, or strict per-partition ordering at high throughput per key. Pub/Sub wins when you want zero capacity planning, per-message acks, push delivery to serverless, built-in DLQ and exports to BigQuery or Cloud Storage.", "כשצריך את ה-Kafka API והאקוסיסטם (Connect, Streams, clients קיימים), offsets שהצרכנים שולטים בהם על פני הרבה קוראים, retention ארוך מ-31 יום או log compaction, או סדר קפדני לכל partition עם throughput גבוה לכל key. Pub/Sub מנצח כשרוצים אפס תכנון קיבולת, ack לכל הודעה, מסירת push ל-serverless, DLQ מובנה ו-exports ל-BigQuery או ל-Cloud Storage.")
    }
  ],
  quiz: [
    {
      q: t("Which subscription type supports exactly-once delivery?", "איזה סוג subscription תומך ב-exactly-once delivery?"),
      options: [t("Push", "Push"), t("Pull and StreamingPull", "Pull ו-StreamingPull"), t("BigQuery subscriptions", "BigQuery subscriptions"), t("All types", "כל הסוגים")],
      answer: 1,
      explain: t("Exactly-once is supported on pull and StreamingPull only, and only when subscribers connect in the same region. Push and export subscriptions don't support it.", "Exactly-once נתמך רק ב-pull וב-StreamingPull, ורק כשה-subscribers מתחברים באותו region. Push ו-export subscriptions לא תומכים בזה.")
    },
    {
      q: t("A message has failed delivery 5 times on a subscription with a dead-letter policy of max 5 attempts, but nothing appears in the DLQ topic. Most likely cause?", "הודעה נכשלה 5 פעמים ב-subscription עם dead-letter policy של עד 5 ניסיונות, אבל שום דבר לא מופיע ב-topic של ה-DLQ. מה הסיבה הסבירה?"),
      options: [t("Pub/Sub only dead-letters after 100 attempts", "Pub/Sub מעביר ל-dead letter רק אחרי 100 ניסיונות"), t("The DLQ topic needs ordering enabled", "צריך להדליק ordering על ה-topic של ה-DLQ"), t("Dead lettering only works on push subscriptions", "Dead lettering עובד רק ב-push subscriptions"), t("The Pub/Sub service agent lacks publisher/subscriber permissions, or the DLQ topic has no subscription", "ל-service agent של Pub/Sub חסרות הרשאות publisher/subscriber, או שאין subscription על ה-topic של ה-DLQ")],
      answer: 3,
      explain: t("The service agent must be able to publish to the DLQ topic and subscribe to the source subscription, and a topic with no subscription drops messages. Max attempts range is 5-100.", "ה-service agent צריך הרשאה לעשות publish ל-topic של ה-DLQ ו-subscribe ל-subscription המקורי, ו-topic בלי subscription זורק הודעות. טווח ה-max attempts הוא 5-100.")
    },
    {
      q: t("What is the maximum message retention you can configure on a subscription (as of 2026)?", "מה ה-retention המקסימלי שאפשר להגדיר על subscription (נכון ל-2026)?"),
      options: [t("31 days", "31 יום"), t("7 days", "7 ימים"), t("24 hours", "24 שעות"), t("Unlimited", "ללא הגבלה")],
      answer: 0,
      explain: t("The default is 7 days, configurable from 10 minutes to 31 days. Topic retention also goes up to 31 days.", "ברירת המחדל היא 7 ימים, וניתן להגדיר מ-10 דקות ועד 31 יום. גם retention של topic מגיע עד 31 יום.")
    },
    {
      q: t("You publish 100 GiB per month to a topic with 4 pull subscriptions. Roughly how much throughput is billed?", "אתה מפרסם 100 GiB בחודש ל-topic עם 4 pull subscriptions. בערך כמה throughput מחויב?"),
      options: [t("100 GiB: only publish is billed", "100 GiB: רק ה-publish מחויב"), t("400 GiB: only deliveries are billed", "400 GiB: רק המסירות מחויבות"), t("500 GiB: publish plus each subscription's delivery", "500 GiB: ה-publish ועוד המסירה של כל subscription"), t("Nothing: Pub/Sub is billed per message count", "כלום: Pub/Sub מחויב לפי מספר הודעות")],
      answer: 2,
      explain: t("Throughput is counted on publish and on every subscription that receives the data: <code>100 + 4 × 100 = 500 GiB</code>, minus the 10 GiB monthly free tier, at $40 per TiB.", "ה-throughput נספר ב-publish ובכל subscription שמקבל את המידע: <code>100 + 4 × 100 = 500 GiB</code>, פחות 10 GiB חינם בחודש, ב-$40 לכל TiB.")
    }
  ],
  related: ["cloud-event-services", "arch-queues", "arch-brokers", "arch-event-driven", "data-contracts-schema-registry", "data-stream-processing", "gcp-cloud-storage", "gcp-bigquery"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-cloud-storage",
  track: "gcp",
  order: 2,
  icon: "🪣",
  level: 2,
  minutes: 16,
  title: t("Cloud Storage (GCS): Locations, Classes, Protection, Access, Cost", "Cloud Storage (GCS): locations, classes, הגנה על מידע, הרשאות ועלות"),
  tldr: t(
    "A GCS bucket is a flat namespace of immutable objects with strong consistency and 11 nines of durability. You choose the location once (region, dual-region with optional 15-minute turbo replication, or multi-region), the class per object (Standard, Nearline 30d, Coldline 90d, Archive 365d, or let Autoclass decide), protect data with soft delete (on by default, 7 days), versioning and retention locks, and control access with IAM only: uniform bucket-level access, public access prevention, and short signed URLs for outsiders.",
    "Bucket ב-GCS הוא namespace שטוח של אובייקטים שלא משתנים, עם strong consistency ו-11 תשיעיות של durability. את ה-location בוחרים פעם אחת (region, dual-region עם turbo replication אופציונלי של 15 דקות, או multi-region), את ה-class לכל אובייקט (Standard, Nearline ל-30 יום, Coldline ל-90, Archive ל-365, או לתת ל-Autoclass להחליט), מגינים על המידע עם soft delete (דלוק כברירת מחדל, 7 ימים), versioning ו-retention locks, ושולטים בגישה רק דרך IAM: uniform bucket-level access, public access prevention ו-signed URLs קצרים לגורמים מבחוץ."
  ),
  analogy: t(
    "GCS is a chain of self-storage warehouses. When you rent a unit you pick the city for good: one city (region), two named cities with a truck between them (dual-region; turbo replication is the express truck that leaves every 15 minutes), or 'somewhere on this continent' (multi-region). Inside, boxes go on shelves priced by how often you visit: the front shelf (Standard) or the back rooms with a minimum stay and a fetch fee (Nearline, Coldline, Archive). The recycling bin by the door (soft delete) holds thrown-out boxes for a week, and a lock on the unit (Bucket Lock) means even the owner can't empty it until the date on the lock.",
    "GCS הוא רשת של מחסני אחסון בהשכרה. כששוכרים יחידה בוחרים עיר לתמיד: עיר אחת (region), שתי ערים מוגדרות עם משאית ביניהן (dual-region; turbo replication היא המשאית המהירה שיוצאת כל 15 דקות), או \"איפשהו ביבשת\" (multi-region). בפנים הקרטונים עומדים על מדפים שהמחיר שלהם תלוי בכמה פעמים אתה מגיע: המדף הקדמי (Standard) או החדרים האחוריים עם זמן מינימום ודמי שליפה (Nearline, Coldline, Archive). פח המחזור ליד הדלת (soft delete) שומר קרטונים שזרקת לשבוע, ומנעול על היחידה (Bucket Lock) אומר שאפילו הבעלים לא יכול לרוקן אותה עד התאריך שעל המנעול."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>cloud-storage</strong> compared object, block and file storage, and <strong>cloud-storage-lifecycle</strong> covered storage classes, lifecycle rules and versioning across the three clouds. This lesson is the GCS-specific operator's view; <strong>s3-deep</strong> is the AWS twin.</p>
<p>Cloud Storage stores <strong>objects</strong> (bytes + metadata, immutable, up to 5 TiB each) in <strong>buckets</strong> (globally unique names, one location chosen at creation). Reads and writes are strongly consistent, including listing after a write. Names like <code>logs/2026/12/app.log</code> are flat keys; "folders" are a display trick, unless you enable <strong>hierarchical namespace</strong>, which gives real folders with atomic rename for analytics and AI workloads.</p>
<ul>
<li><strong>Use it for</strong>: user uploads, static assets behind Cloud CDN, data lake files (Parquet, Iceberg) read by BigQuery and Dataproc, ML datasets and checkpoints, backups and archives, and Pub/Sub or Storage Transfer landing zones.</li>
<li><strong>Don't use it for</strong>: a database (no queries, 1 write per second to the same object name), POSIX file workloads with locks and in-place edits (pick Filestore or Parallelstore), or a VM boot disk (Persistent Disk / Hyperdisk).</li>
</ul>
<p>Pick <strong>Filestore</strong> instead when the app needs NFS semantics; pick <strong>Rapid storage</strong> (zonal buckets) when GPUs or TPUs need very low latency and high throughput from storage in the same zone.</p>`,
`<p>השיעור <strong>cloud-storage</strong> השווה בין object, block ו-file storage, ו-<strong>cloud-storage-lifecycle</strong> כיסה storage classes, lifecycle rules ו-versioning בשלושת העננים. השיעור הזה הוא המבט של מי שמתפעל GCS; <strong>s3-deep</strong> הוא התאום שלו ב-AWS.</p>
<p>Cloud Storage שומר <strong>אובייקטים</strong> (bytes ועוד metadata, לא משתנים, עד 5 TiB כל אחד) בתוך <strong>buckets</strong> (שמות ייחודיים גלובלית, ו-location אחד שנבחר ביצירה). קריאות וכתיבות הן strongly consistent, כולל listing אחרי כתיבה. שמות כמו <code>logs/2026/12/app.log</code> הם keys שטוחים; "תיקיות" הן רק טריק תצוגה, אלא אם מדליקים <strong>hierarchical namespace</strong>, שנותן תיקיות אמיתיות עם rename אטומי לעומסי analytics ו-AI.</p>
<ul>
<li><strong>מתאים ל</strong>: העלאות של משתמשים, static assets מאחורי Cloud CDN, קבצי data lake (Parquet, Iceberg) ש-BigQuery ו-Dataproc קוראים, datasets ו-checkpoints של ML, גיבויים וארכיון, ואזורי נחיתה של Pub/Sub או Storage Transfer.</li>
<li><strong>לא מתאים ל</strong>: מסד נתונים (אין queries, וכתיבה אחת בשנייה לאותו שם אובייקט), עומסי קבצים של POSIX עם locks ועריכה במקום (בשביל זה Filestore או Parallelstore), או דיסק boot של VM (Persistent Disk או Hyperdisk).</li>
</ul>
<p>תבחר <strong>Filestore</strong> כשהאפליקציה צריכה סמנטיקה של NFS; תבחר <strong>Rapid storage</strong> (zonal buckets) כש-GPUs או TPUs צריכים latency נמוך מאוד ו-throughput גבוה מאחסון באותו zone.</p>`
      )
    },
    {
      h: t("The core model: locations, classes, protection, limits", "המודל: locations, classes, הגנה ומגבלות"),
      body: t(
`<table>
<tr><th>Location type</th><th>Where the data lives</th><th>When</th></tr>
<tr><td>Region (<code>europe-west1</code>)</td><td>Multiple zones in one region</td><td>Default; compute in the same region, lowest cost, data residency</td></tr>
<tr><td>Dual-region (<code>EUR4</code>, or configurable pair)</td><td>Two specific regions, one bucket name</td><td>Regional DR with active-active reads; optional <strong>turbo replication</strong>: 100% of new objects in both regions within a 15-minute RPO (default: 100% within 12 hours)</td></tr>
<tr><td>Multi-region (<code>US</code>, <code>EU</code>, <code>ASIA</code>)</td><td>Two or more regions on a continent, Google picks</td><td>Content served to a whole continent; you don't control which regions</td></tr>
</table>
<p>The location can't be changed later (moving means a new bucket and a copy, or the newer bucket relocation feature), so pick it on day one.</p>
<table>
<tr><th>Class</th><th>Minimum storage duration</th><th>Retrieval fee</th></tr>
<tr><td>Standard</td><td>none</td><td>none</td></tr>
<tr><td>Nearline</td><td>30 days</td><td>yes</td></tr>
<tr><td>Coldline</td><td>90 days</td><td>yes</td></tr>
<tr><td>Archive</td><td>365 days</td><td>yes (still millisecond access, unlike S3 Glacier Deep Archive)</td></tr>
</table>
<p><strong>Autoclass</strong> moves each object between classes by its access: idle objects drift down to Nearline (optionally to Archive), and any read moves them back to Standard. No retrieval or early-deletion fees, but a management fee of $0.0025 per 1,000 objects per month; objects under 128 KiB stay in Standard and aren't counted. Use lifecycle rules (see cloud-storage-lifecycle) when you know the pattern, Autoclass when you don't.</p>
<p><strong>Protection layers</strong>, from "oops" to "regulator":</p>
<ul>
<li><strong>Soft delete</strong>: on by default for new buckets, 7 days, configurable 7-90 days or 0 to disable. Deleted and overwritten objects can be restored during the window, and you pay storage for them meanwhile.</li>
<li><strong>Object Versioning</strong>: keeps noncurrent versions until a lifecycle rule removes them. Pair it with <code>numNewerVersions</code> or <code>daysSinceNoncurrentTime</code> rules.</li>
<li><strong>Retention policy</strong>: objects can't be deleted or replaced until they reach an age. <strong>Bucket Lock</strong> makes the policy permanent (WORM for SEC/FINRA-style rules): it can't be removed or shortened, and the bucket can't be deleted while it holds objects.</li>
<li><strong>Object holds</strong> (event-based or temporary) and per-object retention lock for legal holds.</li>
</ul>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Max object size</td><td>5 TiB</td></tr>
<tr><td>Writes to the same object name</td><td>1 per second</td></tr>
<tr><td>Bucket metadata updates</td><td>1 per second per bucket</td></tr>
<tr><td>Bucket create/delete</td><td>about 1 request every 2 seconds per project</td></tr>
<tr><td>Initial bucket IO capacity</td><td>about 1,000 object writes/s and 5,000 reads/s, then autoscaling</td></tr>
<tr><td>XML multipart upload</td><td>up to 10,000 parts</td></tr>
<tr><td>Signed URL (V4) max lifetime</td><td>7 days</td></tr>
</table>`,
`<table>
<tr><th>סוג location</th><th>איפה המידע יושב</th><th>מתי</th></tr>
<tr><td>Region (<code>europe-west1</code>)</td><td>כמה zones ב-region אחד</td><td>ברירת המחדל; compute באותו region, העלות הכי נמוכה, data residency</td></tr>
<tr><td>Dual-region (<code>EUR4</code>, או זוג שמגדירים)</td><td>שני regions מוגדרים, שם bucket אחד</td><td>DR אזורי עם קריאות active-active; turbo replication אופציונלי: 100% מהאובייקטים החדשים בשני ה-regions עם RPO של 15 דקות (ברירת המחדל: 100% תוך 12 שעות)</td></tr>
<tr><td>Multi-region (<code>US</code>, <code>EU</code>, <code>ASIA</code>)</td><td>שני regions או יותר ביבשת, ו-Google בוחר</td><td>תוכן שמוגש ליבשת שלמה; אין לך שליטה על ה-regions</td></tr>
</table>
<p>אי אפשר לשנות את ה-location אחר כך (מעבר אומר bucket חדש והעתקה, או פיצ'ר ה-bucket relocation החדש יותר), אז בוחרים אותו ביום הראשון.</p>
<table>
<tr><th>Class</th><th>זמן אחסון מינימלי</th><th>דמי שליפה</th></tr>
<tr><td>Standard</td><td>אין</td><td>אין</td></tr>
<tr><td>Nearline</td><td>30 יום</td><td>יש</td></tr>
<tr><td>Coldline</td><td>90 יום</td><td>יש</td></tr>
<tr><td>Archive</td><td>365 יום</td><td>יש (ועדיין גישה במילישניות, לא כמו S3 Glacier Deep Archive)</td></tr>
</table>
<p><strong>Autoclass</strong> מעביר כל אובייקט בין classes לפי הגישה אליו: אובייקטים שלא נוגעים בהם יורדים ל-Nearline (ואם מגדירים, עד Archive), וכל קריאה מחזירה אותם ל-Standard. אין דמי שליפה ואין קנס על מחיקה מוקדמת, אבל יש management fee של $0.0025 לכל 1,000 אובייקטים לחודש; אובייקטים מתחת ל-128 KiB נשארים ב-Standard ולא נספרים. משתמשים ב-lifecycle rules (ראה cloud-storage-lifecycle) כשמכירים את הדפוס, וב-Autoclass כשלא.</p>
<p><strong>שכבות ההגנה</strong>, מ"אופס" ועד "רגולטור":</p>
<ul>
<li><strong>Soft delete</strong>: דלוק כברירת מחדל ב-buckets חדשים, 7 ימים, אפשר להגדיר בין 7 ל-90 יום או 0 כדי לכבות. אובייקטים שנמחקו או נדרסו אפשר לשחזר בתוך החלון, ובינתיים משלמים עליהם אחסון.</li>
<li><strong>Object Versioning</strong>: שומר גרסאות noncurrent עד ש-lifecycle rule מוחק אותן. תמיד בזוג עם rules של <code>numNewerVersions</code> או <code>daysSinceNoncurrentTime</code>.</li>
<li><strong>Retention policy</strong>: אי אפשר למחוק או לדרוס אובייקטים עד שהם מגיעים לגיל מסוים. <strong>Bucket Lock</strong> הופך את ה-policy לקבוע (WORM לכללים בסגנון SEC/FINRA): אי אפשר להסיר או לקצר אותו, ואי אפשר למחוק את ה-bucket כל עוד יש בו אובייקטים.</li>
<li><strong>Object holds</strong> (event-based או temporary) ו-retention lock לכל אובייקט, בשביל legal hold.</li>
</ul>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל אובייקט מקסימלי</td><td>5 TiB</td></tr>
<tr><td>כתיבות לאותו שם אובייקט</td><td>1 בשנייה</td></tr>
<tr><td>עדכוני metadata של bucket</td><td>1 בשנייה לכל bucket</td></tr>
<tr><td>יצירה ומחיקה של buckets</td><td>בערך בקשה אחת כל 2 שניות לפרויקט</td></tr>
<tr><td>קיבולת IO התחלתית של bucket</td><td>בערך 1,000 כתיבות ו-5,000 קריאות של אובייקטים בשנייה, ואז autoscaling</td></tr>
<tr><td>XML multipart upload</td><td>עד 10,000 חלקים</td></tr>
<tr><td>תוקף מקסימלי של Signed URL (V4)</td><td>7 ימים</td></tr>
</table>`
      )
    },
    {
      h: t("Hands-on: create, protect, move data, sign URLs", "Hands-on: ליצור, להגן, להעביר מידע ולחתום URLs"),
      body: t(
`<p><code>gcloud storage</code> is the current CLI; <code>gsutil</code> is legacy (it still works, but new flags and features land in <code>gcloud storage</code>, which is also much faster on large copies).</p>
<pre># regional bucket, IAM-only, never public, 14 days of soft delete, versioning
gcloud storage buckets create gs://acme-prod-uploads --location=europe-west1 \\
  --uniform-bucket-level-access --public-access-prevention \\
  --soft-delete-duration=14d
gcloud storage buckets update gs://acme-prod-uploads --versioning

# dual-region with turbo replication (RPO 15 min)
gcloud storage buckets create gs://acme-prod-dr --location=EU \\
  --placement=europe-west1,europe-west4 --rpo=ASYNC_TURBO

gcloud storage cp -r ./build gs://acme-prod-uploads/site/
gcloud storage rsync -r --delete-unmatched-destination-objects ./build gs://acme-prod-uploads/site/
gcloud storage du -s --readable-sizes gs://acme-prod-uploads

# restore something deleted 2 days ago
gcloud storage ls --soft-deleted gs://acme-prod-uploads/invoices/**
gcloud storage restore gs://acme-prod-uploads/invoices/inv-42.pdf#1733900000000000

# 15-minute download link, signed by a service account (no key file)
gcloud storage sign-url gs://acme-prod-uploads/invoices/inv-42.pdf --duration=15m \\
  --impersonate-service-account=signer@acme-prod.iam.gserviceaccount.com</pre>
<pre>resource "google_storage_bucket" "uploads" {
  name                        = "acme-prod-uploads"
  location                    = "europe-west1"
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  versioning { enabled = true }
  soft_delete_policy { retention_duration_seconds = 1209600 }   # 14 days
  lifecycle_rule {
    condition { days_since_noncurrent_time = 30 }
    action    { type = "Delete" }
  }
  lifecycle_rule {
    condition { age = 1 }
    action    { type = "AbortIncompleteMultipartUpload" }
  }
}</pre>
<pre># Python: browser uploads straight to GCS with a V4 signed PUT URL (Cloud Run, no key file)
import datetime, google.auth
from google.auth.transport.requests import Request
from google.cloud import storage

creds, _ = google.auth.default(); creds.refresh(Request())
blob = storage.Client().bucket("acme-prod-uploads").blob(f"u/{user_id}/{uuid4()}.jpg")
url = blob.generate_signed_url(version="v4", method="PUT",
        expiration=datetime.timedelta(minutes=5), content_type="image/jpeg",
        service_account_email=creds.service_account_email, access_token=creds.token)</pre>
<p>For bulk moves (S3 or Azure to GCS, on-prem file servers, scheduled syncs), use <strong>Storage Transfer Service</strong> instead of a VM running <code>rsync</code>: it is managed, parallel, retries, and can run on a schedule. For hundreds of TB with a slow uplink, Transfer Appliance ships a physical device.</p>`,
`<p><code>gcloud storage</code> הוא ה-CLI הנוכחי; <code>gsutil</code> הוא legacy (עדיין עובד, אבל flags ופיצ'רים חדשים נכנסים ל-<code>gcloud storage</code>, שגם הרבה יותר מהיר בהעתקות גדולות).</p>
<pre># regional bucket, IAM-only, never public, 14 days of soft delete, versioning
gcloud storage buckets create gs://acme-prod-uploads --location=europe-west1 \\
  --uniform-bucket-level-access --public-access-prevention \\
  --soft-delete-duration=14d
gcloud storage buckets update gs://acme-prod-uploads --versioning

# dual-region with turbo replication (RPO 15 min)
gcloud storage buckets create gs://acme-prod-dr --location=EU \\
  --placement=europe-west1,europe-west4 --rpo=ASYNC_TURBO

gcloud storage cp -r ./build gs://acme-prod-uploads/site/
gcloud storage rsync -r --delete-unmatched-destination-objects ./build gs://acme-prod-uploads/site/
gcloud storage du -s --readable-sizes gs://acme-prod-uploads

# restore something deleted 2 days ago
gcloud storage ls --soft-deleted gs://acme-prod-uploads/invoices/**
gcloud storage restore gs://acme-prod-uploads/invoices/inv-42.pdf#1733900000000000

# 15-minute download link, signed by a service account (no key file)
gcloud storage sign-url gs://acme-prod-uploads/invoices/inv-42.pdf --duration=15m \\
  --impersonate-service-account=signer@acme-prod.iam.gserviceaccount.com</pre>
<pre>resource "google_storage_bucket" "uploads" {
  name                        = "acme-prod-uploads"
  location                    = "europe-west1"
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  versioning { enabled = true }
  soft_delete_policy { retention_duration_seconds = 1209600 }   # 14 days
  lifecycle_rule {
    condition { days_since_noncurrent_time = 30 }
    action    { type = "Delete" }
  }
  lifecycle_rule {
    condition { age = 1 }
    action    { type = "AbortIncompleteMultipartUpload" }
  }
}</pre>
<pre># Python: browser uploads straight to GCS with a V4 signed PUT URL (Cloud Run, no key file)
import datetime, google.auth
from google.auth.transport.requests import Request
from google.cloud import storage

creds, _ = google.auth.default(); creds.refresh(Request())
blob = storage.Client().bucket("acme-prod-uploads").blob(f"u/{user_id}/{uuid4()}.jpg")
url = blob.generate_signed_url(version="v4", method="PUT",
        expiration=datetime.timedelta(minutes=5), content_type="image/jpeg",
        service_account_email=creds.service_account_email, access_token=creds.token)</pre>
<p>להעברות גדולות (מ-S3 או מ-Azure ל-GCS, שרתי קבצים on-prem, סנכרון מתוזמן) משתמשים ב-<strong>Storage Transfer Service</strong> ולא ב-VM שמריץ <code>rsync</code>: הוא מנוהל, מקבילי, עושה retries ויכול לרוץ לפי לוח זמנים. למאות TB עם uplink איטי, Transfer Appliance שולח אליך מכשיר פיזי.</p>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Uniform bucket-level access (UBLA)</strong>: turns off ACLs so access is IAM only (bucket-level roles, IAM Conditions on object-name prefixes, or managed folders for per-folder grants). You can revert within 90 days; after that it is permanent. Enforce it org-wide with the <code>storage.uniformBucketLevelAccess</code> org policy.</li>
<li><strong>Public access prevention (PAP)</strong>: <code>enforced</code> blocks <code>allUsers</code> and <code>allAuthenticatedUsers</code> grants. Set the <code>storage.publicAccessPrevention</code> org policy and allow exceptions per project for real public sites (better: Cloud CDN with a private bucket).</li>
<li><strong>Signed URLs vs IAM</strong>: IAM is for your workloads and people (<code>roles/storage.objectViewer</code>, <code>objectCreator</code>, <code>objectUser</code> on the bucket, never <code>storage.admin</code> for apps). Signed URLs are bearer tokens for someone without a Google identity: one object, one method, minutes not days. Sign with <code>signBlob</code> through the service account (needs <code>roles/iam.serviceAccountTokenCreator</code> on itself), not with a downloaded key.</li>
<li><strong>HMAC keys</strong> exist for S3-compatible tools on the XML API. Treat them like AWS access keys: tie them to a dedicated service account and rotate.</li>
<li><strong>Encryption</strong>: Google-managed by default; <strong>CMEK</strong> with a Cloud KMS key in the same location (<code>--default-encryption-key</code>), or CSEK where you send the key on every request (rare, easy to lose data). The Cloud Storage service agent needs <code>cryptoKeyEncrypterDecrypter</code> on the key.</li>
<li><strong>Network</strong>: Private Google Access or Private Service Connect for Google APIs from private VMs, and a <strong>VPC Service Controls</strong> perimeter so data can't be copied to a bucket in someone else's project even with valid credentials.</li>
</ul>
<blockquote>⚠️ Production tip: "Fine-grained" (ACL) buckets created years ago are where leaks hide: one object with an <code>allUsers</code> ACL in a private bucket. Find them with <code>gcloud storage buckets list --format="table(name,uniform_bucket_level_access,public_access_prevention)"</code>, then turn on UBLA and PAP.</blockquote>`,
`<ul>
<li><strong>Uniform bucket-level access (UBLA)</strong>: מכבה את ה-ACLs כך שהגישה היא רק דרך IAM (roles ברמת ה-bucket, IAM Conditions על prefix של שם האובייקט, או managed folders להרשאות לכל תיקייה). אפשר לחזור אחורה תוך 90 יום; אחרי זה זה קבוע. אוכפים את זה בכל הארגון עם ה-org policy של <code>storage.uniformBucketLevelAccess</code>.</li>
<li><strong>Public access prevention (PAP)</strong>: <code>enforced</code> חוסם הרשאות ל-<code>allUsers</code> ול-<code>allAuthenticatedUsers</code>. מגדירים את ה-org policy של <code>storage.publicAccessPrevention</code> ונותנים חריגות לפי פרויקט לאתרים ציבוריים אמיתיים (עדיף: Cloud CDN מול bucket פרטי).</li>
<li><strong>Signed URLs מול IAM</strong>: IAM הוא בשביל ה-workloads והאנשים שלך (<code>roles/storage.objectViewer</code>, <code>objectCreator</code>, <code>objectUser</code> על ה-bucket, ואף פעם לא <code>storage.admin</code> לאפליקציות). Signed URLs הם bearer tokens למי שאין לו זהות של Google: אובייקט אחד, method אחד, דקות ולא ימים. חותמים עם <code>signBlob</code> דרך ה-service account (צריך <code>roles/iam.serviceAccountTokenCreator</code> על עצמו), לא עם key שהורד.</li>
<li><strong>HMAC keys</strong> קיימים בשביל כלים שתואמים ל-S3 ועובדים מול ה-XML API. תתייחס אליהם כמו ל-access keys של AWS: לקשור ל-service account ייעודי ולעשות rotation.</li>
<li><strong>הצפנה</strong>: מנוהלת ע"י Google כברירת מחדל; <strong>CMEK</strong> עם מפתח Cloud KMS באותו location (<code>--default-encryption-key</code>), או CSEK שבו שולחים את המפתח בכל בקשה (נדיר, וקל לאבד מידע). ה-service agent של Cloud Storage צריך <code>cryptoKeyEncrypterDecrypter</code> על המפתח.</li>
<li><strong>רשת</strong>: Private Google Access או Private Service Connect ל-Google APIs ממכונות פרטיות, ו-perimeter של <strong>VPC Service Controls</strong> כדי שאי אפשר יהיה להעתיק מידע ל-bucket בפרויקט של מישהו אחר, גם עם credentials תקפים.</li>
</ul>
<blockquote>⚠️ Production tip: buckets מסוג "Fine-grained" (עם ACLs) שנוצרו לפני שנים הם המקום שבו מסתתרות דליפות: אובייקט אחד עם ACL של <code>allUsers</code> בתוך bucket פרטי. מוצאים אותם עם <code>gcloud storage buckets list --format="table(name,uniform_bucket_level_access,public_access_prevention)"</code>, ואז מדליקים UBLA ו-PAP.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>Request rate and ramp-up</strong>: a bucket starts at about 1,000 writes/s and 5,000 reads/s and autoscales by splitting key ranges. Above that, <strong>ramp up gradually: double the rate at most every 20 minutes</strong>, or you get 429 and 503 errors (retry with exponential backoff). Sequential names (timestamps, <code>000001.jpg</code>) send all writes to one key range: add a short hash prefix so load spreads.</p>
<p><strong>Reliability</strong>: all locations give 11 nines of durability. A regional bucket survives a zone loss; a dual-region or multi-region bucket keeps serving if a region fails, but objects written in the last minutes may not have replicated yet. That window is your RPO: up to 12 hours by default, 15 minutes with turbo replication.</p>
<p><strong>Pricing levers (as of 2026)</strong>:</p>
<ul>
<li><strong>Storage</strong> per GiB-month by class and location type (dual- and multi-region cost more than region).</li>
<li><strong>Operations</strong>: Class A (writes, lists, metadata changes) and Class B (reads). In a region, Standard is $0.005 per 1,000 Class A and $0.0004 per 1,000 Class B; Archive Class A is 10× that, $0.05. Lifecycle transitions are Class A operations of the destination class.</li>
<li><strong>Retrieval</strong> per GiB for Nearline, Coldline, Archive, plus <strong>early deletion</strong> charges for the rest of the minimum duration.</li>
<li><strong>Network</strong>: internet egress, cross-region reads, and dual-region replication are billed per GiB; reads by compute in the same region are free.</li>
</ul>
<p>Classic surprise bills: millions of tiny files moved to Archive by a lifecycle rule (the transition ops cost more than a year of storage saved); a public dataset or a hot-linked image driving internet egress; a VM in <code>us-central1</code> reading a bucket in <code>europe-west1</code> all day; soft delete on a bucket where a job rewrites the same 50 TB every day (you pay for 7 days of overwritten copies).</p>
<table>
<tr><th>Alert on</th><th>Why</th></tr>
<tr><td><code>api/request_count</code> with 429 / 503 response codes</td><td>Hot-spotting or ramping too fast</td></tr>
<tr><td><code>network/sent_bytes_count</code></td><td>Egress spikes are the expensive surprise</td></tr>
<tr><td><code>storage/total_bytes</code> (and soft-deleted bytes) per bucket</td><td>Runaway growth, versioning or soft delete leaks</td></tr>
<tr><td>Admin Activity audit logs on <code>SetIamPolicy</code> and bucket updates</td><td>Someone made a bucket public or disabled protection</td></tr>
</table>`,
`<p><strong>קצב בקשות ו-ramp-up</strong>: bucket מתחיל בבערך 1,000 כתיבות ו-5,000 קריאות בשנייה, ועושה autoscaling ע"י פיצול טווחי keys. מעל זה <strong>מעלים את הקצב בהדרגה: לכל היותר להכפיל כל 20 דקות</strong>, אחרת מקבלים שגיאות 429 ו-503 (עושים retry עם exponential backoff). שמות עוקבים (timestamps, <code>000001.jpg</code>) שולחים את כל הכתיבות לטווח keys אחד: תוסיף prefix קצר של hash כדי לפזר את העומס.</p>
<p><strong>אמינות</strong>: בכל סוגי ה-locations יש 11 תשיעיות של durability. Bucket אזורי שורד נפילה של zone; bucket מסוג dual-region או multi-region ממשיך לשרת כש-region נופל, אבל אובייקטים שנכתבו בדקות האחרונות אולי עוד לא שוכפלו. החלון הזה הוא ה-RPO שלך: עד 12 שעות כברירת מחדל, ו-15 דקות עם turbo replication.</p>
<p><strong>כפתורי המחיר (נכון ל-2026)</strong>:</p>
<ul>
<li><strong>אחסון</strong> לפי GiB לחודש, לפי class וסוג location (dual-region ו-multi-region יקרים יותר מ-region).</li>
<li><strong>פעולות</strong>: Class A (כתיבות, listing, שינויי metadata) ו-Class B (קריאות). ב-region, ב-Standard זה $0.005 לכל 1,000 פעולות Class A ו-$0.0004 לכל 1,000 פעולות Class B; ב-Archive פעולת Class A יקרה פי 10, $0.05. מעברי lifecycle נספרים כפעולות Class A של ה-class שאליו עוברים.</li>
<li><strong>שליפה</strong> לפי GiB ב-Nearline, Coldline ו-Archive, ועוד <strong>early deletion</strong> על יתרת זמן המינימום.</li>
<li><strong>רשת</strong>: egress לאינטרנט, קריאות בין regions ו-replication של dual-region מחויבים לפי GiB; קריאות מ-compute באותו region בחינם.</li>
</ul>
<p>החשבונות המפתיעים הקלאסיים: מיליוני קבצים זעירים שעברו ל-Archive ב-lifecycle rule (פעולות המעבר עולות יותר משנה של אחסון שנחסך); dataset ציבורי או תמונה שמקשרים אליה מבחוץ ומייצרים egress לאינטרנט; VM ב-<code>us-central1</code> שקורא כל היום מ-bucket ב-<code>europe-west1</code>; soft delete על bucket שבו job דורס כל יום את אותם 50 TB (משלמים על 7 ימים של עותקים שנדרסו).</p>
<table>
<tr><th>להתריע על</th><th>למה</th></tr>
<tr><td><code>api/request_count</code> עם קודי תשובה 429 ו-503</td><td>Hot-spotting או ramp-up מהיר מדי</td></tr>
<tr><td><code>network/sent_bytes_count</code></td><td>קפיצות ב-egress הן ההפתעה היקרה</td></tr>
<tr><td><code>storage/total_bytes</code> (וגם bytes ב-soft delete) לכל bucket</td><td>גדילה שיצאה משליטה, דליפה של versioning או soft delete</td></tr>
<tr><td>Admin Activity audit logs על <code>SetIamPolicy</code> ועל עדכוני bucket</td><td>מישהו הפך bucket לציבורי או כיבה הגנה</td></tr>
</table>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים אחרים"),
      body: t(
`<table>
<tr><th>GCS</th><th>AWS S3</th><th>Azure Blob Storage</th><th>Key difference</th></tr>
<tr><td>Dual-region / multi-region bucket</td><td>Cross-Region Replication to a second bucket</td><td>GRS / GZRS on the Storage Account</td><td>GCS: one bucket name in two regions; S3: two buckets and a replication rule</td></tr>
<tr><td>Standard / Nearline / Coldline / Archive</td><td>Standard / Standard-IA / Glacier Instant / Glacier Deep Archive</td><td>Hot / Cool / Cold / Archive</td><td>GCS Archive is online (ms reads); Azure Archive needs hours of rehydration</td></tr>
<tr><td>Autoclass</td><td>Intelligent-Tiering</td><td>Lifecycle on last access time</td><td>Per-object management fee in both GCS and S3</td></tr>
<tr><td>Soft delete (default on)</td><td>Versioning (no soft delete)</td><td>Blob soft delete</td><td>GCS and Azure keep deleted data for a window; S3 needs versioning</td></tr>
<tr><td>UBLA + public access prevention</td><td>Object Ownership enforced + Block Public Access</td><td>Disable shared key + no anonymous access</td><td>Same idea: identity-based only, no public by accident</td></tr>
<tr><td>Bucket Lock</td><td>S3 Object Lock (compliance mode)</td><td>Immutable storage (locked policy)</td><td>WORM for regulators</td></tr>
<tr><td>Signed URL</td><td>Presigned URL</td><td>SAS token (prefer user delegation SAS)</td><td>All are bearer tokens</td></tr>
</table>
<p><strong>Migrating from S3</strong>: run Storage Transfer Service with an S3 source (it handles listing, parallelism and retries), map bucket policies to IAM bindings (plus IAM Conditions for prefixes), presigned URLs to V4 signed URLs, and S3 event notifications to Pub/Sub notifications or Eventarc. Budget for S3 egress: the transfer is billed by AWS.</p>`,
`<table>
<tr><th>GCS</th><th>AWS S3</th><th>Azure Blob Storage</th><th>ההבדל העיקרי</th></tr>
<tr><td>Bucket מסוג dual-region או multi-region</td><td>Cross-Region Replication ל-bucket שני</td><td>GRS או GZRS על ה-Storage Account</td><td>ב-GCS: שם bucket אחד בשני regions; ב-S3: שני buckets ו-replication rule</td></tr>
<tr><td>Standard / Nearline / Coldline / Archive</td><td>Standard / Standard-IA / Glacier Instant / Glacier Deep Archive</td><td>Hot / Cool / Cold / Archive</td><td>Archive של GCS הוא online (קריאות במילישניות); Archive של Azure דורש שעות של rehydration</td></tr>
<tr><td>Autoclass</td><td>Intelligent-Tiering</td><td>Lifecycle לפי last access time</td><td>יש management fee לכל אובייקט גם ב-GCS וגם ב-S3</td></tr>
<tr><td>Soft delete (דלוק כברירת מחדל)</td><td>Versioning (אין soft delete)</td><td>Blob soft delete</td><td>GCS ו-Azure שומרים מידע שנמחק לחלון זמן; ב-S3 צריך versioning</td></tr>
<tr><td>UBLA ו-public access prevention</td><td>Object Ownership enforced ו-Block Public Access</td><td>לכבות shared key ולחסום גישה אנונימית</td><td>אותו רעיון: רק לפי זהות, בלי ציבורי בטעות</td></tr>
<tr><td>Bucket Lock</td><td>S3 Object Lock (compliance mode)</td><td>Immutable storage (policy נעול)</td><td>WORM בשביל רגולטורים</td></tr>
<tr><td>Signed URL</td><td>Presigned URL</td><td>SAS token (עדיף user delegation SAS)</td><td>כולם bearer tokens</td></tr>
</table>
<p><strong>מעבר מ-S3</strong>: מריצים Storage Transfer Service עם מקור S3 (הוא מטפל ב-listing, במקביליות וב-retries), ממפים bucket policies ל-IAM bindings (ועוד IAM Conditions בשביל prefixes), presigned URLs ל-signed URLs מסוג V4, ו-event notifications של S3 ל-Pub/Sub notifications או ל-Eventarc. תתקצב את ה-egress מ-S3: AWS מחייבים על ההעברה.</p>`
      )
    }
  ],
  diagram:
`gs://acme-prod-uploads  (location fixed at creation: region | dual-region | multi-region)
  object  invoices/inv-42.pdf   class: STANDARD → NEARLINE(30d) → COLDLINE(90d) → ARCHIVE(365d)
     │ overwrite/delete
     ▼
  noncurrent version (versioning)  ──lifecycle daysSinceNoncurrentTime──▶ deleted
     │ hard delete
     ▼
  soft-deleted (7d default, 7-90d)  ── gcloud storage restore ──▶ back

  access: IAM only (UBLA) · PAP enforced · signed URL (≤7d) for outsiders · VPC-SC perimeter`,
  handsOn: [
    { cmd: "gcloud storage buckets describe gs://acme-prod-uploads --format='yaml(location,location_type,default_storage_class,uniform_bucket_level_access,public_access_prevention,soft_delete_policy,versioning_enabled,autoclass)'", what: { en: "Audit one bucket: location, class, UBLA, PAP, soft delete, versioning and Autoclass in one call.", he: "לבדוק bucket אחד: location, class, UBLA, PAP, soft delete, versioning ו-Autoclass בקריאה אחת." } },
    { cmd: "gcloud storage buckets list --format='table(name,location,uniform_bucket_level_access,public_access_prevention)'", what: { en: "Find buckets that still allow ACLs or could be made public.", he: "למצוא buckets שעדיין מאפשרים ACLs או שאפשר להפוך לציבוריים." } },
    { cmd: "gcloud storage ls --soft-deleted gs://acme-prod-uploads/** | head", what: { en: "List soft-deleted objects you can still restore (and are still paying for).", he: "לראות אובייקטים ב-soft delete שעוד אפשר לשחזר (ושעדיין משלמים עליהם)." } },
    { cmd: "gcloud storage sign-url gs://acme-prod-uploads/report.pdf --duration=10m --impersonate-service-account=signer@acme-prod.iam.gserviceaccount.com", what: { en: "Create a 10-minute download link signed through IAM, without a key file.", he: "ליצור קישור הורדה ל-10 דקות שנחתם דרך IAM, בלי קובץ key." } },
    { cmd: "gcloud storage du -s --readable-sizes gs://acme-prod-uploads", what: { en: "See the total size of a bucket before choosing a class or lifecycle rule.", he: "לראות את הגודל הכולל של bucket לפני שבוחרים class או lifecycle rule." } }
  ],
  mnemonic: t(
    "Location once, Class per object, Protect in layers (soft delete ← versioning ← lock), Access by IAM only. And ramp by doubling every 20 minutes.",
    "Location פעם אחת, Class לכל אובייקט, הגנה בשכבות (soft delete ← versioning ← lock), גישה רק דרך IAM. ו-ramp-up בהכפלה כל 20 דקות."
  ),
  pitfalls: [
    t("Locking a retention policy (Bucket Lock) to test it: it is irreversible, and the bucket can't be deleted until every object ages out. Test on a scratch bucket with an unlocked policy.", "לנעול retention policy (Bucket Lock) כדי לבדוק אותו: זה בלתי הפיך, ואי אפשר למחוק את ה-bucket עד שכל אובייקט מגיע לגיל. בודקים על bucket זמני עם policy לא נעול."),
    t("Sending a sudden 50,000 writes/s to a new bucket with timestamp-named objects: 429/503 errors while it splits. Ramp up gradually and add a hash prefix to the names.", "לשלוח פתאום 50,000 כתיבות בשנייה ל-bucket חדש עם אובייקטים שהשם שלהם הוא timestamp: שגיאות 429 ו-503 בזמן שהוא מתפצל. מעלים את הקצב בהדרגה ומוסיפים לשמות prefix של hash."),
    t("Turning on versioning without a noncurrent-version lifecycle rule, then wondering why storage doubled. Soft delete adds another 7 days of every overwritten byte on top.", "להדליק versioning בלי lifecycle rule לגרסאות noncurrent, ואז לתהות למה האחסון הוכפל. Soft delete מוסיף מעל זה עוד 7 ימים של כל byte שנדרס."),
    t("Signing URLs with a downloaded service-account JSON key baked into the image: the key outlives the URL by years. Sign through IAM (<code>signBlob</code>) with the runtime identity.", "לחתום URLs עם JSON key של service account שנאפה לתוך ה-image: ה-key חי שנים אחרי ה-URL. חותמים דרך IAM (<code>signBlob</code>) עם הזהות של ה-runtime.")
  ],
  interview: [
    {
      q: t("Design storage for user uploads that must survive a regional outage with at most 15 minutes of data loss. What do you configure?", "תכנן אחסון להעלאות של משתמשים שצריך לשרוד נפילה של region עם אובדן של 15 דקות לכל היותר. מה מגדירים?"),
      a: t("A dual-region bucket (two named regions, one bucket name) with turbo replication, which targets 100% of new objects in both regions within 15 minutes; the default is 100% within 12 hours. Add UBLA, public access prevention, soft delete and versioning with a noncurrent lifecycle rule, upload through short V4 signed PUT URLs, and alert on replication and 5xx metrics. The app keeps using the same <code>gs://</code> name after a failover, so there is no DNS or config change.", "Bucket מסוג dual-region (שני regions מוגדרים ושם bucket אחד) עם turbo replication, שמכוון ל-100% מהאובייקטים החדשים בשני ה-regions תוך 15 דקות; ברירת המחדל היא 100% תוך 12 שעות. מוסיפים UBLA, public access prevention, soft delete ו-versioning עם lifecycle rule לגרסאות noncurrent, מעלים דרך signed URLs קצרים מסוג V4 ל-PUT, ומתריעים על מדדי replication ו-5xx. האפליקציה ממשיכה להשתמש באותו שם <code>gs://</code> אחרי failover, כך שאין שינוי DNS או קונפיגורציה.")
    },
    {
      q: t("Someone ran a script that deleted 2 million objects an hour ago. How do you recover on GCS?", "מישהו הריץ סקריפט שמחק 2 מיליון אובייקטים לפני שעה. איך משחזרים ב-GCS?"),
      a: t("Soft delete is on by default (7 days), so list the soft-deleted objects with <code>gcloud storage ls --soft-deleted</code> and restore them (<code>gcloud storage restore</code>, or a bulk restore through storage batch operations for millions). If versioning is on and the objects were overwritten rather than deleted, copy the noncurrent generation back. Then fix the cause: least-privilege roles (<code>objectCreator</code>, not <code>objectAdmin</code>), and a retention policy on buckets that must never lose data.", "Soft delete דלוק כברירת מחדל (7 ימים), אז מציגים את האובייקטים שנמחקו עם <code>gcloud storage ls --soft-deleted</code> ומשחזרים אותם (<code>gcloud storage restore</code>, או שחזור המוני דרך storage batch operations כשמדובר במיליונים). אם versioning דלוק והאובייקטים נדרסו ולא נמחקו, מעתיקים בחזרה את ה-generation הקודם. ואז מתקנים את הסיבה: roles מינימליים (<code>objectCreator</code> ולא <code>objectAdmin</code>), ו-retention policy על buckets שאסור להם לאבד מידע.")
    }
  ],
  quiz: [
    {
      q: t("What is the default soft delete retention on a new GCS bucket (as of 2026)?", "מה ה-retention של soft delete כברירת מחדל ב-bucket חדש ב-GCS (נכון ל-2026)?"),
      options: [t("Off", "כבוי"), t("24 hours", "24 שעות"), t("7 days", "7 ימים"), t("30 days", "30 יום")],
      answer: 2,
      explain: t("Soft delete is on by default with 7 days, configurable from 7 to 90 days, or 0 to disable.", "Soft delete דלוק כברירת מחדל עם 7 ימים, ואפשר להגדיר בין 7 ל-90 יום, או 0 כדי לכבות.")
    },
    {
      q: t("You need an RPO of 15 minutes for objects across two regions in one bucket. What do you use?", "צריך RPO של 15 דקות לאובייקטים בשני regions בתוך bucket אחד. במה משתמשים?"),
      options: [t("Dual-region bucket with turbo replication", "Bucket מסוג dual-region עם turbo replication"), t("Regional bucket with versioning", "Bucket אזורי עם versioning"), t("Multi-region bucket with Autoclass", "Bucket מסוג multi-region עם Autoclass"), t("Bucket Lock", "Bucket Lock")],
      answer: 0,
      explain: t("Turbo replication on a dual-region bucket targets 100% of new objects in both regions within 15 minutes. Default replication targets 100% within 12 hours.", "Turbo replication על bucket מסוג dual-region מכוון ל-100% מהאובייקטים החדשים בשני ה-regions תוך 15 דקות. ה-replication הרגיל מכוון ל-100% תוך 12 שעות.")
    },
    {
      q: t("A new bucket will receive 20,000 writes per second at launch. What does Google's guidance say?", "Bucket חדש יקבל 20,000 כתיבות בשנייה ביום ההשקה. מה ההנחיה של Google?"),
      options: [t("Nothing: GCS has no request limits", "כלום: ל-GCS אין מגבלות בקשות"), t("Open a quota increase for writes", "לבקש הגדלת quota לכתיבות"), t("Use a multi-region bucket, which has 10× the rate", "להשתמש ב-bucket מסוג multi-region, שיש לו פי 10 קצב"), t("Start near 1,000 writes/s and double at most every 20 minutes, with well-distributed object names", "להתחיל בסביבות 1,000 כתיבות בשנייה ולהכפיל לכל היותר כל 20 דקות, עם שמות אובייקטים מפוזרים")],
      answer: 3,
      explain: t("Buckets start with about 1,000 writes/s and 5,000 reads/s and autoscale; ramp up gradually by doubling no faster than every 20 minutes, and avoid sequential names.", "Buckets מתחילים בבערך 1,000 כתיבות ו-5,000 קריאות בשנייה ועושים autoscaling; מעלים בהדרגה בהכפלה לא מהר יותר מכל 20 דקות, ונמנעים משמות עוקבים.")
    },
    {
      q: t("Which statement about uniform bucket-level access is true?", "איזו טענה על uniform bucket-level access נכונה?"),
      options: [t("It encrypts objects with a customer key", "הוא מצפין אובייקטים עם מפתח של הלקוח"), t("It disables ACLs so access is IAM only, and becomes permanent after 90 days", "הוא מכבה ACLs כך שהגישה רק דרך IAM, והופך לקבוע אחרי 90 יום"), t("It blocks signed URLs", "הוא חוסם signed URLs"), t("It makes every object public", "הוא הופך כל אובייקט לציבורי")],
      answer: 1,
      explain: t("UBLA turns off object ACLs; you can disable it within 90 days, after that it can't be turned off. Signed URLs still work.", "UBLA מכבה ACLs של אובייקטים; אפשר לכבות אותו בתוך 90 יום, ואחרי זה כבר לא. Signed URLs ממשיכים לעבוד.")
    }
  ],
  related: ["cloud-storage", "cloud-storage-lifecycle", "s3-deep", "cloud-data-transfer-costs", "cloud-iam-security", "gcp-pubsub", "gcp-bigquery", "cloud-big3-services-compare"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-bigquery",
  track: "gcp",
  order: 3,
  icon: "🔎",
  level: 3,
  minutes: 18,
  title: t("BigQuery in Depth: Slots, Pricing, Partitioning, Ingestion, Governance", "BigQuery לעומק: slots, תמחור, partitioning, ingestion ו-governance"),
  tldr: t(
    "BigQuery is a serverless columnar warehouse: storage and compute are separate, queries run on slots, and you pay either per TiB scanned ($6.25 on-demand) or per slot-hour (editions with autoscaling). Cost is controlled by scanning less: name columns instead of SELECT *, partition by date, cluster by filter columns, dry-run before running, and cap every query with maximum bytes billed. Load with free batch loads or the Storage Write API, recover with 7 days of time travel, and find the expensive queries in INFORMATION_SCHEMA.JOBS.",
    "BigQuery הוא warehouse עמודתי ו-serverless: האחסון וה-compute נפרדים, ה-queries רצים על slots, ומשלמים או לפי TiB שנסרק ($6.25 ב-on-demand) או לפי slot-hour (editions עם autoscaling). שולטים בעלות ע\"י סריקה של פחות: לבחור עמודות במקום SELECT *, לעשות partition לפי תאריך, cluster לפי עמודות הסינון, dry run לפני הרצה, ותקרה של maximum bytes billed על כל query. טוענים מידע עם batch loads בחינם או עם Storage Write API, משחזרים עם 7 ימים של time travel, ומוצאים ב-INFORMATION_SCHEMA.JOBS את ה-queries היקרים."
  ),
  analogy: t(
    "BigQuery is a giant library where every book is shelved by column, not by row: all the dates on one shelf, all the prices on another. A question only sends librarians (slots) to the shelves it mentions, and on-demand pricing charges you by how many meters of shelf they walked. SELECT * sends them down every aisle. Partitioning puts each day in its own room so they skip the other 364 rooms; clustering sorts each room by customer so they stop at the right shelf. A dry run is asking at the desk 'how far would they walk?' before you pay for the trip.",
    "BigQuery היא ספרייה ענקית שבה כל ספר מסודר לפי עמודה ולא לפי שורה: כל התאריכים על מדף אחד, כל המחירים על מדף אחר. שאלה שולחת ספרנים (slots) רק למדפים שהיא מזכירה, ובתמחור on-demand משלמים לפי כמה מטרים של מדפים הם הלכו. SELECT * שולח אותם לכל המעברים. Partitioning שם כל יום בחדר משלו, כך שהם מדלגים על 364 החדרים האחרים; clustering ממיין כל חדר לפי לקוח, כך שהם עוצרים במדף הנכון. Dry run זה לשאול בדלפק \"כמה הם יצטרכו ללכת?\" לפני שמשלמים על הסיבוב."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>db-olap-columnar</strong> explained why columnar warehouses win and compared BigQuery, Snowflake and Redshift. This lesson goes inside BigQuery: how you're billed, how to cut the bill, and how to load, protect and govern data.</p>
<ul>
<li><strong>Project</strong> ← <strong>dataset</strong> (a location, such as <code>US</code> or <code>europe-west1</code>, plus access control and defaults) ← <strong>tables</strong>, views, materialized views, routines, models. Queries can't join datasets in different locations.</li>
<li><strong>Storage</strong> is columnar (Capacitor format) on Colossus, compressed and replicated, separate from compute. <strong>Compute</strong> is measured in <strong>slots</strong>: a slot is a unit of CPU, memory and shuffle. A query is split into stages and workers; more slots means more parallel work.</li>
<li><strong>Use it for</strong>: the company warehouse, event and log analytics over TBs to PBs, ELT with dbt or Dataform, BI dashboards, BigQuery ML, and querying data lake files (BigLake).</li>
<li><strong>Don't use it for</strong>: OLTP (single-row reads and updates in milliseconds: use Cloud SQL, AlloyDB, Spanner), sub-second user-facing analytics at high QPS on fresh events (consider ClickHouse or Bigtable), or as a key-value store.</li>
</ul>
<p>Pick <strong>Spanner</strong> or <strong>AlloyDB</strong> when the workload is transactional; pick <strong>Bigtable</strong> when it is millions of key lookups per second.</p>`,
`<p>השיעור <strong>db-olap-columnar</strong> הסביר למה warehouses עמודתיים מנצחים והשווה בין BigQuery, Snowflake ו-Redshift. השיעור הזה נכנס לתוך BigQuery: איך מחייבים אותך, איך מורידים את החשבון, ואיך טוענים, מגינים ומנהלים את המידע.</p>
<ul>
<li><strong>Project</strong> ← <strong>dataset</strong> (location, כמו <code>US</code> או <code>europe-west1</code>, ועוד הרשאות וברירות מחדל) ← <strong>tables</strong>, views, materialized views, routines ו-models. Queries לא יכולים לעשות join בין datasets ב-locations שונים.</li>
<li><strong>האחסון</strong> עמודתי (פורמט Capacitor) על Colossus, דחוס ומשוכפל, ונפרד מה-compute. <strong>ה-compute</strong> נמדד ב-<strong>slots</strong>: slot הוא יחידה של CPU, זיכרון ו-shuffle. Query מתפרק ל-stages ול-workers; יותר slots זה יותר עבודה במקביל.</li>
<li><strong>מתאים ל</strong>: ה-warehouse של החברה, analytics על events ו-logs בהיקף של TBs עד PBs, ELT עם dbt או Dataform, dashboards של BI, BigQuery ML, ו-queries על קבצי data lake (BigLake).</li>
<li><strong>לא מתאים ל</strong>: OLTP (קריאה ועדכון של שורה בודדת במילישניות: בשביל זה Cloud SQL, AlloyDB או Spanner), analytics מול משתמשים בפחות משנייה עם QPS גבוה על events טריים (שווה לבדוק ClickHouse או Bigtable), או key-value store.</li>
</ul>
<p>תבחר <strong>Spanner</strong> או <strong>AlloyDB</strong> כשהעומס טרנזקציוני; תבחר <strong>Bigtable</strong> כשמדובר במיליוני שליפות לפי key בשנייה.</p>`
      )
    },
    {
      h: t("The core model: pricing, partitioning, clustering, with a worked example", "המודל: תמחור, partitioning ו-clustering, עם דוגמה מחושבת"),
      body: t(
`<table>
<tr><th>Pricing (as of 2026, us-central1)</th><th>Value</th></tr>
<tr><td>On-demand queries</td><td>$6.25 per TiB processed; first 1 TiB per month free; minimum 10 MB per table referenced; cached results and failed queries are free</td></tr>
<tr><td>Capacity (editions), pay as you go</td><td>Standard $0.04, Enterprise $0.06, Enterprise Plus $0.10 per slot-hour; autoscaling in 50-slot steps, billed per second with a 1-minute minimum; 1- and 3-year commitments are cheaper</td></tr>
<tr><td>Standard edition</td><td>autoscaling only (no baseline), max 1,600 slots per reservation, no advanced security features</td></tr>
<tr><td>Storage</td><td>about $0.02 per GiB-month active logical; about half after a table or partition is unmodified for 90 days (long-term); first 10 GiB free. Physical (compressed) billing is an option per dataset.</td></tr>
<tr><td>Batch load jobs</td><td>free on the shared pool</td></tr>
<tr><td>Storage Write API</td><td>$0.025 per GiB, first 2 TiB per month free</td></tr>
<tr><td>Legacy streaming inserts</td><td>$0.01 per 200 MiB, each row counted as at least 1 KB</td></tr>
<tr><td>Partitions per table</td><td>10,000; up to 4 clustering columns</td></tr>
</table>
<p><strong>On-demand vs editions</strong>: on-demand is simple and great for spiky, small teams, but cost follows bytes scanned and one bad query can cost hundreds of dollars. Editions make cost follow compute time; a steady 500-slot workload on Enterprise at $0.06 is about $21,900 a month pay-as-you-go, which wins once you scan more than roughly 3.4 PiB a month on-demand.</p>
<p><strong>Worked example</strong>: table <code>events</code> holds 365 days, 10 TiB, 20 columns of similar width. A dashboard asks for 3 columns of the last 7 days for one tenant.</p>
<pre>SELECT *  over the whole table            → 10 TiB            → $62.50
3 named columns, no partitioning          → 10 TiB × 3/20     = 1.5 TiB  → $9.38
+ PARTITION BY DATE(ts), last 7 days      → 1.5 TiB × 7/365   ≈ 29.5 GiB → $0.18
+ CLUSTER BY tenant_id (1 of 500 tenants) → block pruning cuts it further (often to a few GiB)

Same dashboard refreshing every 5 minutes (288 runs/day):
  SELECT * version   → 288 × $62.50 ≈ $18,000 per day
  pruned version     → 288 × $0.18  ≈ $52 per day</pre>
<p>Partitioning (by ingestion time, a DATE/TIMESTAMP column, or an integer range) lets BigQuery skip whole partitions, and the dry run shows it exactly. Clustering sorts data inside partitions into blocks with min/max metadata, so filters on <code>tenant_id</code> skip blocks; the dry run shows only an upper bound for clustered tables, and the real bill is often lower. <code>LIMIT</code> doesn't reduce bytes on a non-clustered table. Set <code>require_partition_filter = TRUE</code> so a query without a date filter fails instead of scanning the year.</p>`,
`<table>
<tr><th>תמחור (נכון ל-2026, us-central1)</th><th>ערך</th></tr>
<tr><td>Queries ב-on-demand</td><td>$6.25 לכל TiB שעובד; 1 TiB ראשון בחודש בחינם; מינימום 10 MB לכל טבלה שמופיעה ב-query; תוצאות מה-cache ו-queries שנכשלו בחינם</td></tr>
<tr><td>Capacity (editions), pay as you go</td><td>Standard ב-$0.04, Enterprise ב-$0.06, Enterprise Plus ב-$0.10 לכל slot-hour; autoscaling בצעדים של 50 slots, חיוב לפי שנייה עם מינימום של דקה; התחייבות לשנה או ל-3 שנים זולה יותר</td></tr>
<tr><td>Standard edition</td><td>רק autoscaling (בלי baseline), עד 1,600 slots ל-reservation, בלי פיצ'רי האבטחה המתקדמים</td></tr>
<tr><td>אחסון</td><td>בערך $0.02 לכל GiB לחודש ב-active logical; בערך חצי מזה כשטבלה או partition לא השתנו 90 יום (long-term); 10 GiB ראשונים בחינם. חיוב לפי אחסון פיזי (דחוס) הוא אופציה לכל dataset.</td></tr>
<tr><td>Batch load jobs</td><td>בחינם על ה-pool המשותף</td></tr>
<tr><td>Storage Write API</td><td>$0.025 לכל GiB, 2 TiB ראשונים בחודש בחינם</td></tr>
<tr><td>Streaming inserts (legacy)</td><td>$0.01 לכל 200 MiB, וכל שורה נספרת כלפחות 1 KB</td></tr>
<tr><td>Partitions לטבלה</td><td>10,000; עד 4 עמודות clustering</td></tr>
</table>
<p><strong>On-demand מול editions</strong>: on-demand פשוט ומעולה לעומסים קופצניים ולצוותים קטנים, אבל העלות הולכת אחרי ה-bytes שנסרקו, ו-query רע אחד יכול לעלות מאות דולרים. ב-editions העלות הולכת אחרי זמן compute; עומס קבוע של 500 slots ב-Enterprise ב-$0.06 עולה בערך $21,900 לחודש ב-pay as you go, וזה משתלם ברגע שסורקים יותר מבערך 3.4 PiB בחודש ב-on-demand.</p>
<p><strong>דוגמה מחושבת</strong>: בטבלה <code>events</code> יש 365 יום, 10 TiB ו-20 עמודות ברוחב דומה. Dashboard מבקש 3 עמודות של 7 הימים האחרונים ל-tenant אחד.</p>
<pre>SELECT *  over the whole table            → 10 TiB            → $62.50
3 named columns, no partitioning          → 10 TiB × 3/20     = 1.5 TiB  → $9.38
+ PARTITION BY DATE(ts), last 7 days      → 1.5 TiB × 7/365   ≈ 29.5 GiB → $0.18
+ CLUSTER BY tenant_id (1 of 500 tenants) → block pruning cuts it further (often to a few GiB)

Same dashboard refreshing every 5 minutes (288 runs/day):
  SELECT * version   → 288 × $62.50 ≈ $18,000 per day
  pruned version     → 288 × $0.18  ≈ $52 per day</pre>
<p>Partitioning (לפי זמן ה-ingestion, לפי עמודת DATE או TIMESTAMP, או לפי טווח של מספרים שלמים) נותן ל-BigQuery לדלג על partitions שלמים, וה-dry run מראה את זה בדיוק. Clustering ממיין את המידע בתוך כל partition לבלוקים עם metadata של min/max, כך שסינון לפי <code>tenant_id</code> מדלג על בלוקים; בטבלאות עם clustering ה-dry run מראה רק חסם עליון, והחשבון האמיתי לרוב נמוך יותר. <code>LIMIT</code> לא מוריד bytes בטבלה בלי clustering. תגדיר <code>require_partition_filter = TRUE</code> כדי ש-query בלי סינון תאריך ייכשל במקום לסרוק שנה שלמה.</p>`
      )
    },
    {
      h: t("Hands-on: create, guard, load, query", "Hands-on: ליצור, לשמור, לטעון ולתשאל"),
      body: t(
`<pre># dataset in the EU, tables expire after 400 days by default
bq --location=EU mk --dataset --default_table_expiration=34560000 acme-prod:analytics

# partitioned + clustered table that refuses unfiltered queries
bq query --use_legacy_sql=false '
CREATE TABLE analytics.events (
  ts TIMESTAMP, tenant_id STRING, event_type STRING, user_id STRING, payload JSON)
PARTITION BY DATE(ts)
CLUSTER BY tenant_id, event_type
OPTIONS (require_partition_filter = TRUE, partition_expiration_days = 400)'

# free batch load from GCS
bq load --source_format=PARQUET analytics.events "gs://acme-lake/events/dt=2026-12-12/*.parquet"

# 1) how much would it scan?  2) run it with a hard cap of 50 GB
bq query --use_legacy_sql=false --dry_run \\
  'SELECT tenant_id, COUNT(*) FROM analytics.events WHERE DATE(ts) &gt;= "2026-12-06" GROUP BY 1'
Query successfully validated. Assuming the tables are not modified, running this query will process 31672348672 bytes of data.
bq query --use_legacy_sql=false --maximum_bytes_billed=50000000000 '...same query...'</pre>
<pre># the 20 most expensive queries of the last 7 days
SELECT user_email, job_id,
       ROUND(total_bytes_billed / POW(1024, 4), 2)        AS tib_billed,
       ROUND(total_bytes_billed / POW(1024, 4) * 6.25, 2) AS approx_usd,
       ROUND(total_slot_ms / 3600000, 1)                  AS slot_hours,
       LEFT(query, 100)                                   AS query_start
FROM \`region-eu\`.INFORMATION_SCHEMA.JOBS
WHERE creation_time &gt; TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
  AND job_type = 'QUERY' AND state = 'DONE'
ORDER BY total_bytes_billed DESC
LIMIT 20;</pre>
<pre>resource "google_bigquery_table" "events" {
  dataset_id               = google_bigquery_dataset.analytics.dataset_id
  table_id                 = "events"
  require_partition_filter = true
  time_partitioning {
    type  = "DAY"
    field = "ts"
  }
  clustering = ["tenant_id", "event_type"]
  schema     = file("schemas/events.json")
}</pre>
<pre># Python: always dry-run and cap user-supplied queries
from google.cloud import bigquery
client = bigquery.Client()
dry = client.query(sql, job_config=bigquery.QueryJobConfig(dry_run=True, use_query_cache=False))
print(f"would scan {dry.total_bytes_processed / 2**30:.1f} GiB")
rows = client.query(sql, job_config=bigquery.QueryJobConfig(
           maximum_bytes_billed=50 * 2**30)).result()</pre>
<p><strong>Ingestion choices</strong>: <strong>batch load jobs</strong> (free, files from GCS, best for hourly or daily) · <strong>Storage Write API</strong> (streaming, cheaper than legacy, exactly-once with committed streams and offsets, data queryable within seconds) · <strong>legacy <code>insertAll</code></strong> (avoid in new code) · <strong>Pub/Sub BigQuery subscriptions</strong> (no code at all). Also <strong>materialized views</strong> (incrementally maintained aggregates, and the optimizer rewrites queries to use them) and <strong>BI Engine</strong> (an in-memory reservation that speeds up dashboard queries).</p>`,
`<pre># dataset in the EU, tables expire after 400 days by default
bq --location=EU mk --dataset --default_table_expiration=34560000 acme-prod:analytics

# partitioned + clustered table that refuses unfiltered queries
bq query --use_legacy_sql=false '
CREATE TABLE analytics.events (
  ts TIMESTAMP, tenant_id STRING, event_type STRING, user_id STRING, payload JSON)
PARTITION BY DATE(ts)
CLUSTER BY tenant_id, event_type
OPTIONS (require_partition_filter = TRUE, partition_expiration_days = 400)'

# free batch load from GCS
bq load --source_format=PARQUET analytics.events "gs://acme-lake/events/dt=2026-12-12/*.parquet"

# 1) how much would it scan?  2) run it with a hard cap of 50 GB
bq query --use_legacy_sql=false --dry_run \\
  'SELECT tenant_id, COUNT(*) FROM analytics.events WHERE DATE(ts) &gt;= "2026-12-06" GROUP BY 1'
Query successfully validated. Assuming the tables are not modified, running this query will process 31672348672 bytes of data.
bq query --use_legacy_sql=false --maximum_bytes_billed=50000000000 '...same query...'</pre>
<pre># the 20 most expensive queries of the last 7 days
SELECT user_email, job_id,
       ROUND(total_bytes_billed / POW(1024, 4), 2)        AS tib_billed,
       ROUND(total_bytes_billed / POW(1024, 4) * 6.25, 2) AS approx_usd,
       ROUND(total_slot_ms / 3600000, 1)                  AS slot_hours,
       LEFT(query, 100)                                   AS query_start
FROM \`region-eu\`.INFORMATION_SCHEMA.JOBS
WHERE creation_time &gt; TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
  AND job_type = 'QUERY' AND state = 'DONE'
ORDER BY total_bytes_billed DESC
LIMIT 20;</pre>
<pre>resource "google_bigquery_table" "events" {
  dataset_id               = google_bigquery_dataset.analytics.dataset_id
  table_id                 = "events"
  require_partition_filter = true
  time_partitioning {
    type  = "DAY"
    field = "ts"
  }
  clustering = ["tenant_id", "event_type"]
  schema     = file("schemas/events.json")
}</pre>
<pre># Python: always dry-run and cap user-supplied queries
from google.cloud import bigquery
client = bigquery.Client()
dry = client.query(sql, job_config=bigquery.QueryJobConfig(dry_run=True, use_query_cache=False))
print(f"would scan {dry.total_bytes_processed / 2**30:.1f} GiB")
rows = client.query(sql, job_config=bigquery.QueryJobConfig(
           maximum_bytes_billed=50 * 2**30)).result()</pre>
<p><strong>אפשרויות ingestion</strong>: <strong>batch load jobs</strong> (בחינם, קבצים מ-GCS, הכי טוב לטעינה שעתית או יומית) · <strong>Storage Write API</strong> (streaming, זול יותר מה-legacy, exactly-once עם committed streams ו-offsets, והמידע זמין ל-queries תוך שניות) · <strong><code>insertAll</code> הישן</strong> (להימנע בקוד חדש) · <strong>BigQuery subscriptions של Pub/Sub</strong> (בלי קוד בכלל). יש גם <strong>materialized views</strong> (אגרגציות שמתעדכנות באופן אינקרמנטלי, וה-optimizer משכתב queries כדי להשתמש בהן) ו-<strong>BI Engine</strong> (reservation בזיכרון שמאיץ queries של dashboards).</p>`
      )
    },
    {
      h: t("Security, governance and recovery", "אבטחה, governance ושחזור"),
      body: t(
`<ul>
<li><strong>IAM layers</strong>: <code>roles/bigquery.jobUser</code> on the project that <em>runs and pays for</em> queries, and <code>roles/bigquery.dataViewer</code> on the <em>dataset</em> (or table) that holds data. Separating the two is how you bill a team's queries to its own project while reading shared data.</li>
<li><strong>Authorized views and datasets</strong>: give analysts access to a view in dataset B that reads raw dataset A, without access to A itself. The classic way to expose a filtered, aggregated or de-identified slice.</li>
<li><strong>Row-level security</strong>: <code>CREATE ROW ACCESS POLICY eu_only ON analytics.orders GRANT TO ("group:eu-analysts@example.com") FILTER USING (region = "EU")</code>.</li>
<li><strong>Column-level security</strong>: policy tags from a taxonomy on sensitive columns (email, card number); only principals with Fine-Grained Reader see them, and <strong>dynamic data masking</strong> can show a hash or null to everyone else.</li>
<li><strong>Network and encryption</strong>: VPC Service Controls perimeter around BigQuery and GCS stops <code>bq extract</code> or <code>CREATE TABLE ... AS</code> into a project outside the perimeter; CMEK per dataset or table with Cloud KMS.</li>
<li><strong>External data</strong>: external tables read GCS, Drive or Bigtable in place; <strong>BigLake</strong> tables add fine-grained security and caching over Parquet or Iceberg in GCS (and with Omni, in S3 or Azure) through a connection's service account, so users never need bucket access.</li>
</ul>
<p><strong>Recovery</strong>: <strong>time travel</strong> keeps changed and deleted data for a window of 2-7 days (default 7, set per dataset); query it with <code>FOR SYSTEM_TIME AS OF</code> or restore a dropped table. After that, <strong>fail-safe</strong> keeps it 7 more days for emergency recovery only; it isn't configurable or queryable. Under physical storage billing you pay for time-travel and fail-safe bytes.</p>
<pre>-- undo a bad UPDATE from 30 minutes ago
CREATE OR REPLACE TABLE analytics.orders AS
SELECT * FROM analytics.orders
  FOR SYSTEM_TIME AS OF TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 MINUTE);</pre>
<blockquote>⚠️ Production tip: a dry run against a table with row-level security returns 0 bytes, by design (to avoid side channels), so cost guards based on dry runs miss those tables. Rely on maximum bytes billed and custom quotas too.</blockquote>`,
`<ul>
<li><strong>שכבות IAM</strong>: <code>roles/bigquery.jobUser</code> על הפרויקט ש<em>מריץ ומשלם</em> על ה-queries, ו-<code>roles/bigquery.dataViewer</code> על ה-<em>dataset</em> (או הטבלה) שמחזיק את המידע. ההפרדה הזו היא הדרך לחייב את ה-queries של צוות בפרויקט שלו בזמן שהוא קורא מידע משותף.</li>
<li><strong>Authorized views ו-authorized datasets</strong>: נותנים לאנליסטים גישה ל-view ב-dataset B שקורא את ה-dataset הגולמי A, בלי גישה ל-A עצמו. הדרך הקלאסית לחשוף פרוסה מסוננת, מאוגרגת או בלי מידע מזהה.</li>
<li><strong>Row-level security</strong>: <code>CREATE ROW ACCESS POLICY eu_only ON analytics.orders GRANT TO ("group:eu-analysts@example.com") FILTER USING (region = "EU")</code>.</li>
<li><strong>Column-level security</strong>: policy tags מתוך taxonomy על עמודות רגישות (אימייל, מספר כרטיס); רק מי שיש לו Fine-Grained Reader רואה אותן, ו-<strong>dynamic data masking</strong> יכול להציג לכל השאר hash או null.</li>
<li><strong>רשת והצפנה</strong>: perimeter של VPC Service Controls סביב BigQuery ו-GCS עוצר <code>bq extract</code> או <code>CREATE TABLE ... AS</code> לפרויקט שמחוץ ל-perimeter; CMEK לכל dataset או טבלה עם Cloud KMS.</li>
<li><strong>מידע חיצוני</strong>: external tables קוראים מ-GCS, מ-Drive או מ-Bigtable במקום; טבלאות <strong>BigLake</strong> מוסיפות אבטחה ברמת שורה ועמודה ו-caching מעל Parquet או Iceberg ב-GCS (ועם Omni גם ב-S3 או ב-Azure) דרך ה-service account של connection, כך שהמשתמשים לא צריכים גישה ל-bucket.</li>
</ul>
<p><strong>שחזור</strong>: <strong>time travel</strong> שומר מידע שהשתנה או נמחק בחלון של 2 עד 7 ימים (ברירת מחדל 7, מוגדר לכל dataset); מתשאלים אותו עם <code>FOR SYSTEM_TIME AS OF</code> או משחזרים טבלה שנמחקה. אחרי זה <strong>fail-safe</strong> שומר את המידע עוד 7 ימים רק לשחזור חירום; אי אפשר להגדיר אותו או לתשאל אותו. בחיוב לפי אחסון פיזי משלמים גם על ה-bytes של time travel ו-fail-safe.</p>
<pre>-- undo a bad UPDATE from 30 minutes ago
CREATE OR REPLACE TABLE analytics.orders AS
SELECT * FROM analytics.orders
  FOR SYSTEM_TIME AS OF TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 MINUTE);</pre>
<blockquote>⚠️ Production tip: dry run על טבלה עם row-level security מחזיר 0 bytes, בכוונה (כדי למנוע side channels), אז הגנות עלות שמבוססות על dry run מפספסות את הטבלאות האלה. תסמוך גם על maximum bytes billed ועל custom quotas.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>Scale</strong>: on-demand projects share a large slot pool (up to about 2,000 concurrent slots per project, with bursts); editions reservations give you a baseline plus an autoscaling max, assigned to projects or folders. Long queries are usually not short of slots but doing too much work: a huge shuffle from a JOIN on a skewed key, or <code>ORDER BY</code> without <code>LIMIT</code> on billions of rows. The execution graph in the console shows which stage is slow.</p>
<p><strong>Reliability</strong>: data is replicated across zones in its region. Even a multi-region (<code>US</code>, <code>EU</code>) dataset lives in one region of that location, so it is not cross-region DR by itself. For regional DR with failover, use <strong>managed disaster recovery</strong> (Enterprise Plus) or cross-region dataset replicas; otherwise copy datasets on a schedule.</p>
<p><strong>Cost controls, in order of impact</strong>:</p>
<ol>
<li>Partition and cluster big tables; <code>require_partition_filter</code> on anything over a few TB.</li>
<li><strong>Custom quotas</strong>: "query usage per day" per project and per user, so one runaway script stops at, for example, 10 TiB a day.</li>
<li><code>maximum_bytes_billed</code> in every scheduled query, BI tool connection and app.</li>
<li>Pre-aggregate dashboard data with materialized views or dbt marts; let BI Engine and the result cache absorb refreshes.</li>
<li>Move steady heavy workloads to editions; leave ad-hoc on-demand, or put both in separate projects.</li>
<li>Table and partition expiration on staging and raw data; long-term storage halves price automatically.</li>
</ol>
<p>Classic surprise bills: <code>SELECT *</code> on a wide table in a scheduled query every 5 minutes; a Looker or Data Studio dashboard with no partition filter; the legacy streaming API for high-volume tiny rows (1 KB minimum per row); an autoscaling reservation with a high max and no baseline tuning that scales to 1,000 slots for one badly written query.</p>
<table>
<tr><th>Watch</th><th>Where</th></tr>
<tr><td>Bytes billed per day, per user and per project</td><td><code>INFORMATION_SCHEMA.JOBS</code>, billing export to BigQuery, budget alerts</td></tr>
<tr><td>Slot usage vs reservation and autoscale max</td><td><code>INFORMATION_SCHEMA.JOBS_TIMELINE</code>, admin resource charts</td></tr>
<tr><td>Queries without partition pruning</td><td>JOBS where <code>total_bytes_processed</code> ≈ table size</td></tr>
<tr><td>Failed jobs, quota errors (<code>quotaExceeded</code>, <code>rateLimitExceeded</code>)</td><td>Cloud Monitoring and audit logs</td></tr>
<tr><td>Storage growth and time-travel bytes</td><td><code>INFORMATION_SCHEMA.TABLE_STORAGE</code></td></tr>
</table>`,
`<p><strong>Scale</strong>: פרויקטים ב-on-demand חולקים pool גדול של slots (עד בערך 2,000 slots במקביל לפרויקט, עם קפיצות); reservations של editions נותנים baseline ועוד מקסימום ל-autoscaling, ומשייכים אותם לפרויקטים או לתיקיות. Queries ארוכים בדרך כלל לא סובלים ממחסור ב-slots, אלא עושים יותר מדי עבודה: shuffle ענק מ-JOIN על key עם skew, או <code>ORDER BY</code> בלי <code>LIMIT</code> על מיליארדי שורות. ה-execution graph ב-console מראה איזה stage איטי.</p>
<p><strong>אמינות</strong>: המידע משוכפל בין zones בתוך ה-region שלו. גם dataset מסוג multi-region (<code>US</code>, <code>EU</code>) יושב ב-region אחד בתוך ה-location, אז הוא לא DR בין regions בפני עצמו. בשביל DR אזורי עם failover משתמשים ב-<strong>managed disaster recovery</strong> (Enterprise Plus) או ב-replicas של dataset בין regions; אחרת מעתיקים datasets לפי לוח זמנים.</p>
<p><strong>בקרת עלויות, לפי סדר ההשפעה</strong>:</p>
<ol>
<li>Partition ו-cluster לטבלאות גדולות; <code>require_partition_filter</code> על כל טבלה מעל כמה TB.</li>
<li><strong>Custom quotas</strong>: "query usage per day" לכל פרויקט ולכל משתמש, כדי שסקריפט שיצא משליטה ייעצר, למשל, ב-10 TiB ביום.</li>
<li><code>maximum_bytes_billed</code> בכל scheduled query, בכל חיבור של כלי BI ובכל אפליקציה.</li>
<li>אגרגציה מראש של מידע ל-dashboards עם materialized views או marts של dbt; לתת ל-BI Engine ול-result cache לספוג את הרענונים.</li>
<li>להעביר עומסים כבדים וקבועים ל-editions ולהשאיר את ה-ad-hoc ב-on-demand, או לשים כל אחד בפרויקט נפרד.</li>
<li>Expiration לטבלאות ול-partitions של staging ומידע גולמי; long-term storage מוריד את המחיר בחצי לבד.</li>
</ol>
<p>החשבונות המפתיעים הקלאסיים: <code>SELECT *</code> על טבלה רחבה ב-scheduled query כל 5 דקות; dashboard של Looker או Data Studio בלי סינון partition; ה-streaming API הישן לכמות גדולה של שורות קטנטנות (מינימום 1 KB לשורה); reservation עם autoscaling ומקסימום גבוה, בלי כיוונון של baseline, שגדל ל-1,000 slots בגלל query אחד שנכתב רע.</p>
<table>
<tr><th>מה לנטר</th><th>איפה</th></tr>
<tr><td>Bytes billed ליום, לכל משתמש ולכל פרויקט</td><td><code>INFORMATION_SCHEMA.JOBS</code>, billing export ל-BigQuery, budget alerts</td></tr>
<tr><td>שימוש ב-slots מול ה-reservation והמקסימום של ה-autoscale</td><td><code>INFORMATION_SCHEMA.JOBS_TIMELINE</code>, הגרפים של admin resource</td></tr>
<tr><td>Queries בלי partition pruning</td><td>ב-JOBS, כש-<code>total_bytes_processed</code> קרוב לגודל הטבלה</td></tr>
<tr><td>Jobs שנכשלו, שגיאות quota (<code>quotaExceeded</code>, <code>rateLimitExceeded</code>)</td><td>Cloud Monitoring ו-audit logs</td></tr>
<tr><td>גדילת האחסון וה-bytes של time travel</td><td><code>INFORMATION_SCHEMA.TABLE_STORAGE</code></td></tr>
</table>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים אחרים"),
      body: t(
`<table>
<tr><th>BigQuery</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>On-demand (per TiB scanned)</td><td>Athena (per TB scanned over S3)</td><td>Synapse serverless SQL pool (per TB processed)</td><td>BigQuery also manages the storage; Athena and Synapse serverless query your lake files</td></tr>
<tr><td>Editions (slots, autoscaling)</td><td>Redshift Serverless (RPU-hours) or provisioned RA3</td><td>Fabric Warehouse (capacity units) / Synapse dedicated pools</td><td>BigQuery has no cluster to size or pause</td></tr>
<tr><td>Partitioning + clustering</td><td>Redshift sort keys and dist keys</td><td>Fabric / Synapse distribution and partitioning</td><td>No distribution key in BigQuery: the shuffle is managed</td></tr>
<tr><td>BigLake / external tables</td><td>Redshift Spectrum, Lake Formation</td><td>OneLake shortcuts</td><td>Governance over open formats (Iceberg, Parquet)</td></tr>
<tr><td>Time travel 2-7 days + fail-safe 7 days</td><td>Redshift snapshots</td><td>Fabric Warehouse time travel</td><td>Snowflake has the same two-tier idea (Time Travel + Fail-safe)</td></tr>
</table>
<p><strong>Migrating from Redshift or Snowflake</strong>: BigQuery Migration Service translates SQL and the Data Transfer Service copies data. Drop DISTKEY thinking; replace SORTKEY with partition + cluster columns; replace "warehouse per team" with reservations and assignments per project; and set custom quotas before the first analyst gets access, because on-demand billing punishes habits that were free on a fixed-size cluster.</p>`,
`<table>
<tr><th>BigQuery</th><th>AWS</th><th>Azure</th><th>ההבדל העיקרי</th></tr>
<tr><td>On-demand (לפי TiB שנסרק)</td><td>Athena (לפי TB שנסרק מעל S3)</td><td>Synapse serverless SQL pool (לפי TB שעובד)</td><td>BigQuery מנהל גם את האחסון; Athena ו-Synapse serverless מתשאלים את קבצי ה-lake שלך</td></tr>
<tr><td>Editions (slots, autoscaling)</td><td>Redshift Serverless (RPU-hours) או RA3 שמקצים מראש</td><td>Fabric Warehouse (capacity units) או Synapse dedicated pools</td><td>ב-BigQuery אין cluster לתכנן או להשהות</td></tr>
<tr><td>Partitioning ו-clustering</td><td>Sort keys ו-dist keys ב-Redshift</td><td>Distribution ו-partitioning ב-Fabric או ב-Synapse</td><td>ב-BigQuery אין distribution key: ה-shuffle מנוהל</td></tr>
<tr><td>BigLake ו-external tables</td><td>Redshift Spectrum, Lake Formation</td><td>OneLake shortcuts</td><td>Governance מעל פורמטים פתוחים (Iceberg, Parquet)</td></tr>
<tr><td>Time travel של 2-7 ימים ועוד fail-safe של 7 ימים</td><td>Snapshots של Redshift</td><td>Time travel של Fabric Warehouse</td><td>ב-Snowflake יש אותו רעיון דו-שכבתי (Time Travel ו-Fail-safe)</td></tr>
</table>
<p><strong>מעבר מ-Redshift או מ-Snowflake</strong>: BigQuery Migration Service מתרגם SQL ו-Data Transfer Service מעתיק את המידע. תשכח מחשיבה של DISTKEY; תחליף SORTKEY בעמודות partition ו-cluster; תחליף "warehouse לכל צוות" ב-reservations ו-assignments לכל פרויקט; ותגדיר custom quotas לפני שהאנליסט הראשון מקבל גישה, כי חיוב on-demand מעניש הרגלים שהיו בחינם על cluster בגודל קבוע.</p>`
      )
    }
  ],
  diagram:
`query ─▶ dry run: "will process 29.5 GiB"  ── over maximum_bytes_billed? ──▶ fail, $0
   │
   ▼
 slots (on-demand pool  |  editions reservation: baseline + autoscale)
   │ reads only named columns
   ▼
 table events  PARTITION BY DATE(ts)            CLUSTER BY tenant_id, event_type
   [2026-12-06] [2026-12-07] ... [2026-12-12]   ← partitions read
   [2025-12-13 ... 2026-12-05]                  ← pruned, never billed
     inside each partition: blocks sorted by tenant_id → skip blocks

 ingest: load jobs (free) | Storage Write API | Pub/Sub BigQuery subscription
 recover: time travel 2-7d → fail-safe 7d`,
  handsOn: [
    { cmd: "bq query --use_legacy_sql=false --dry_run 'SELECT tenant_id, COUNT(*) FROM analytics.events WHERE DATE(ts) >= \"2026-12-06\" GROUP BY 1'", what: { en: "See how many bytes a query would process before you pay for it.", he: "לראות כמה bytes query יעבד לפני שמשלמים עליו." } },
    { cmd: "bq query --use_legacy_sql=false --maximum_bytes_billed=50000000000 'SELECT ...'", what: { en: "Run a query with a hard cap: if the estimate is above 50 GB it fails without a charge.", he: "להריץ query עם תקרה קשיחה: אם ההערכה מעל 50 GB הוא נכשל בלי חיוב." } },
    { cmd: "bq query --use_legacy_sql=false 'SELECT user_email, SUM(total_bytes_billed)/POW(1024,4) AS tib FROM `region-eu`.INFORMATION_SCHEMA.JOBS WHERE creation_time > TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY) GROUP BY 1 ORDER BY 2 DESC LIMIT 10'", what: { en: "Find the 10 users who scanned the most in the last 30 days.", he: "למצוא את 10 המשתמשים שסרקו הכי הרבה ב-30 הימים האחרונים." } },
    { cmd: "bq show --format=prettyjson analytics.events | grep -E 'timePartitioning|clustering|requirePartitionFilter' -A3", what: { en: "Check whether a big table is partitioned, clustered and protected against unfiltered scans.", he: "לבדוק אם טבלה גדולה עשויה partition ו-cluster ומוגנת מפני סריקות בלי סינון." } },
    { cmd: "bq cp analytics.orders@-1800000 analytics.orders_restored", what: { en: "Restore the table as it was 30 minutes ago (time travel snapshot decorator in milliseconds).", he: "לשחזר את הטבלה כפי שהייתה לפני 30 דקות (snapshot decorator של time travel במילישניות)." } }
  ],
  mnemonic: t(
    "Columns, Partitions, Clusters, Cap: name the Columns, filter the Partition, sort by Cluster, and Cap every query with maximum bytes billed. Dry run first, JOBS after.",
    "Columns, Partitions, Clusters, Cap: לבחור עמודות בשם, לסנן לפי partition, למיין לפי cluster, ולשים תקרה עם maximum bytes billed על כל query. Dry run לפני, JOBS אחרי."
  ),
  pitfalls: [
    t("Filtering on a function of the partition column that BigQuery can't prune (for example a subquery or a value from another table): the dry run shows the full table. Filter with constants or parameters, and check the dry run.", "לסנן לפי ביטוי על עמודת ה-partition ש-BigQuery לא יכול לעשות עליו pruning (למשל subquery או ערך מטבלה אחרת): ה-dry run מראה את כל הטבלה. מסננים עם קבועים או פרמטרים, ובודקים את ה-dry run."),
    t("Trusting LIMIT to save money: on a non-clustered table, <code>SELECT * ... LIMIT 10</code> bills the full scan. Use the table preview or select named columns with a partition filter.", "לסמוך על LIMIT שיחסוך כסף: בטבלה בלי clustering, <code>SELECT * ... LIMIT 10</code> מחויב על כל הסריקה. משתמשים ב-preview של הטבלה או בוחרים עמודות בשם עם סינון partition."),
    t("Partitioning by a column with too many values or partitioning small tables: thousands of tiny partitions (limit 10,000) slow metadata and planning. Partition by day or month for tables over about 1 GB per partition, and cluster for the rest.", "לעשות partition לפי עמודה עם יותר מדי ערכים, או partition לטבלאות קטנות: אלפי partitions זעירים (המגבלה 10,000) מאטים את ה-metadata ואת התכנון. עושים partition לפי יום או חודש בטבלאות שמגיעות לבערך 1 GB ל-partition ומעלה, ו-cluster לשאר."),
    t("Switching to editions and forgetting the autoscale max: a reservation without a sensible max lets one heavy job scale to hundreds of slots for hours.", "לעבור ל-editions ולשכוח את המקסימום של ה-autoscale: reservation בלי מקסימום הגיוני נותן ל-job כבד אחד לגדול למאות slots לשעות.")
  ],
  interview: [
    {
      q: t("The BigQuery bill tripled this month. Walk me through finding and fixing the cause.", "החשבון של BigQuery שולש החודש. תעבור איתי על איך מוצאים ומתקנים את הסיבה."),
      a: t("Split the bill by SKU in the billing export: analysis (queries), storage or streaming. For queries, group <code>INFORMATION_SCHEMA.JOBS</code> by user, project and query hash over the month, ordered by <code>total_bytes_billed</code>: usually a few scheduled queries or one dashboard dominate. Look for <code>SELECT *</code>, missing partition filters and high refresh rates. Fix with partitioning and clustering, <code>require_partition_filter</code>, materialized views for the dashboard, <code>maximum_bytes_billed</code> on scheduled queries, and custom per-user daily quotas. If the remaining load is steady, compare against an editions reservation.", "מפרקים את החשבון לפי SKU ב-billing export: analysis (queries), storage או streaming. ל-queries, מקבצים את <code>INFORMATION_SCHEMA.JOBS</code> לפי משתמש, פרויקט ו-hash של query לאורך החודש, וממיינים לפי <code>total_bytes_billed</code>: בדרך כלל כמה scheduled queries או dashboard אחד שולטים. מחפשים <code>SELECT *</code>, סינוני partition חסרים וקצב רענון גבוה. מתקנים עם partitioning ו-clustering, <code>require_partition_filter</code>, materialized views ל-dashboard, <code>maximum_bytes_billed</code> על scheduled queries, ו-custom quotas יומיים לכל משתמש. אם העומס שנשאר קבוע, משווים מול reservation של editions.")
    },
    {
      q: t("How do you get events from your services into BigQuery in near real time, and what are the trade-offs?", "איך מכניסים events מהשירותים שלך ל-BigQuery כמעט ב-real time, ומה ה-trade-offs?"),
      a: t("Simplest: publish to Pub/Sub and attach a BigQuery subscription (no code, $50/TiB, schema must match). For control: the Storage Write API from a Dataflow job or service, with the default stream for at-least-once or committed streams with offsets for exactly-once, at $0.025/GiB with 2 TiB free. If minutes of latency are fine, write files to GCS and run free batch load jobs every few minutes. Avoid the legacy insertAll API for new work. In all cases, ingest into a partitioned table and dedupe downstream by event id.", "הכי פשוט: לעשות publish ל-Pub/Sub ולחבר BigQuery subscription (בלי קוד, $50 לכל TiB, וה-schema חייב להתאים). בשביל שליטה: Storage Write API מתוך job של Dataflow או מתוך שירות, עם ה-default stream ל-at-least-once או committed streams עם offsets ל-exactly-once, ב-$0.025 לכל GiB עם 2 TiB חינם. אם latency של דקות מספיק, כותבים קבצים ל-GCS ומריצים batch load jobs בחינם כל כמה דקות. בעבודה חדשה נמנעים מה-insertAll הישן. בכל המקרים טוענים לטבלה עם partitions ועושים dedup בהמשך לפי מזהה ה-event.")
    },
    {
      q: t("Analysts in the EU team must see only EU rows and never see customer emails. How do you do it in BigQuery?", "האנליסטים בצוות של אירופה צריכים לראות רק שורות של אירופה ואף פעם לא את האימיילים של הלקוחות. איך עושים את זה ב-BigQuery?"),
      a: t("A row access policy on the table filtering <code>region = 'EU'</code> granted to the EU analysts group, and a policy tag on the email column with dynamic data masking (hash or null) for everyone without Fine-Grained Reader. Alternatively, an authorized view in a separate dataset that selects only EU rows and excludes email, with analysts granted only the view's dataset. Add a VPC Service Controls perimeter so the data can't be exported to another project.", "Row access policy על הטבלה עם סינון <code>region = 'EU'</code> שניתן לקבוצת האנליסטים של אירופה, ו-policy tag על עמודת האימייל עם dynamic data masking (hash או null) לכל מי שאין לו Fine-Grained Reader. אלטרנטיבה: authorized view ב-dataset נפרד שבוחר רק שורות של אירופה ובלי האימייל, והאנליסטים מקבלים גישה רק ל-dataset של ה-view. מוסיפים perimeter של VPC Service Controls כדי שאי אפשר יהיה לייצא את המידע לפרויקט אחר.")
    }
  ],
  quiz: [
    {
      q: t("A 10 TiB table holds 365 days in daily partitions. A query reads 2 of 20 equal-width columns for the last 30 days. About how much is billed on-demand?", "בטבלה של 10 TiB יש 365 יום ב-partitions יומיים. Query קורא 2 מתוך 20 עמודות ברוחב שווה של 30 הימים האחרונים. בערך כמה מחויב ב-on-demand?"),
      options: [t("10 TiB, about $62.50", "10 TiB, בערך $62.50"), t("1 TiB, about $6.25", "1 TiB, בערך $6.25"), t("About 84 GiB, about $0.51", "בערך 84 GiB, בערך $0.51"), t("Nothing: partitioned queries are free", "כלום: queries על partitions בחינם")],
      answer: 2,
      explain: t("Columns: <code>10 TiB × 2/20 = 1 TiB</code>. Partitions: <code>1 TiB × 30/365 ≈ 84 GiB</code>. Price: <code>84/1024 × $6.25 ≈ $0.51</code>.", "עמודות: <code>10 TiB × 2/20 = 1 TiB</code>. Partitions: <code>1 TiB × 30/365 ≈ 84 GiB</code>. מחיר: <code>84/1024 × $6.25 ≈ $0.51</code>.")
    },
    {
      q: t("What does setting maximum bytes billed on a query do?", "מה עושה הגדרת maximum bytes billed על query?"),
      options: [t("Stops the query halfway when it reaches the limit and bills the partial scan", "עוצר את ה-query באמצע כשהוא מגיע לגבול ומחייב על הסריקה החלקית"), t("Fails the query before it runs, without charge, if the estimate exceeds the limit", "מכשיל את ה-query לפני שהוא רץ, בלי חיוב, אם ההערכה עוברת את הגבול"), t("Moves the query to a cheaper edition", "מעביר את ה-query ל-edition זול יותר"), t("Samples the table to stay under the limit", "דוגם את הטבלה כדי להישאר מתחת לגבול")],
      answer: 1,
      explain: t("The bytes are estimated before execution; over the limit, the query fails with no charge. On clustered tables the estimate is an upper bound, so a query that would really be cheaper can still be rejected.", "ה-bytes מוערכים לפני ההרצה; מעל הגבול ה-query נכשל בלי חיוב. בטבלאות עם clustering ההערכה היא חסם עליון, אז query שבפועל היה זול יותר עדיין יכול להידחות.")
    },
    {
      q: t("Someone dropped a production table 3 days ago. The dataset uses the default settings. What can you do?", "מישהו מחק טבלת production לפני 3 ימים. ה-dataset בהגדרות ברירת המחדל. מה אפשר לעשות?"),
      options: [t("Restore it with time travel: the default window is 7 days", "לשחזר עם time travel: חלון ברירת המחדל הוא 7 ימים"), t("Nothing: dropped tables are gone immediately", "כלום: טבלאות שנמחקו נעלמות מיד"), t("Only fail-safe can help, through a support case", "רק fail-safe יכול לעזור, דרך פנייה לתמיכה"), t("Restore it from the BigQuery recycle bin in GCS", "לשחזר אותה מסל המחזור של BigQuery ב-GCS")],
      answer: 0,
      explain: t("Time travel defaults to 7 days (configurable 2-7), so a table dropped 3 days ago can be restored, for example with <code>bq cp table@&lt;timestamp&gt;</code>. Fail-safe adds 7 more days for emergency recovery.", "ה-time travel הוא 7 ימים כברירת מחדל (אפשר להגדיר 2-7), אז טבלה שנמחקה לפני 3 ימים אפשר לשחזר, למשל עם <code>bq cp table@&lt;timestamp&gt;</code>. Fail-safe מוסיף עוד 7 ימים לשחזור חירום.")
    },
    {
      q: t("Which ingestion path is free for the ingestion itself?", "איזה מסלול ingestion בחינם על ה-ingestion עצמו?"),
      options: [t("Legacy streaming inserts", "Streaming inserts הישן"), t("Storage Write API above 2 TiB per month", "Storage Write API מעל 2 TiB בחודש"), t("Pub/Sub BigQuery subscriptions", "BigQuery subscriptions של Pub/Sub"), t("Batch load jobs from Cloud Storage on the shared slot pool", "Batch load jobs מ-Cloud Storage על ה-pool המשותף של slots")],
      answer: 3,
      explain: t("Batch loads on the shared pool are free (you pay storage afterwards). Storage Write API is $0.025/GiB after 2 TiB free, legacy streaming $0.01 per 200 MiB, and BigQuery subscriptions $50/TiB in Pub/Sub.", "Batch loads על ה-pool המשותף בחינם (משלמים אחר כך על אחסון). Storage Write API עולה $0.025 לכל GiB אחרי 2 TiB חינם, streaming ישן $0.01 לכל 200 MiB, ו-BigQuery subscriptions עולים $50 לכל TiB ב-Pub/Sub.")
    }
  ],
  related: ["db-olap-columnar", "db-partitioning", "data-lakehouse-formats", "cloud-finops", "gcp-pubsub", "gcp-cloud-storage", "cloud-iam-security", "cloud-big3-services-compare"]
});

})();
