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
  intro: t(
`<p>The order service publishes an "order placed" event, and the billing service charges the card. In the test environment it works. In production the charge takes three minutes on a bad day, and on those days some customers are charged twice. Nobody published the event twice. The logs show the same message arriving at two workers.</p>
<p>This is Pub/Sub doing what it promises, and the fix is in settings and code that belong to you. In this lesson we'll follow one message from the publisher to the ack, see why it can come back, build a subscription that handles failures, and learn to replay history after a bad release. By the end you'll be able to explain the double charge and stop it.</p>`,
`<p>שירות ההזמנות מפרסם אירוע "הזמנה בוצעה", ושירות ה-billing מחייב את כרטיס האשראי. בסביבת הבדיקות זה עובד. בפרודקשן החיוב לוקח ביום רע שלוש דקות, ובימים כאלה חלק מהלקוחות מחויבים פעמיים. אף אחד לא פרסם את האירוע פעמיים. בלוגים רואים את אותה הודעה מגיעה לשני workers.</p>
<p>זה Pub/Sub שעושה בדיוק מה שהוא מבטיח, והתיקון נמצא בהגדרות ובקוד שלך. בשיעור הזה נלווה הודעה אחת מה-publisher ועד ה-ack, נראה למה היא יכולה לחזור, נבנה subscription שיודע להתמודד עם כשלים, ונלמד להריץ היסטוריה מחדש אחרי release גרוע. בסוף תדע להסביר את החיוב הכפול ולעצור אותו.</p>`
  ),
  analogy: t(
    "Pub/Sub is a newspaper printing house with a subscription desk. The publisher prints one edition (publishes to a topic); each subscriber (subscription) gets its own copy delivered, independent of the others. A courier hands you the paper and waits at the door for your signature (ack) for a fixed time; if you don't sign, he comes back later with the same paper. Sign too slowly and you get two copies. After 5 failed deliveries the paper goes to the returns office (dead-letter topic), and the archive (retention + seek) lets you ask for last Tuesday's edition again.",
    "Pub/Sub הוא בית דפוס של עיתון עם דלפק מנויים. המוציא לאור מדפיס מהדורה אחת (publish ל-topic), וכל מנוי (subscription) מקבל עותק משלו, בלי קשר לאחרים. שליח מוסר לך את העיתון ומחכה בדלת לחתימה שלך (ack) זמן קבוע; אם לא חתמת, הוא חוזר אחר כך עם אותו עיתון. חותם לאט מדי? תקבל שני עותקים. אחרי 5 מסירות שנכשלו העיתון הולך למחלקת ההחזרות (dead-letter topic), והארכיון (retention ו-seek) נותן לך לבקש שוב את המהדורה של יום שלישי שעבר."
  ),
  sections: [
    {
      h: t("One service that is both a queue and a topic", "שירות אחד שהוא גם queue וגם topic"),
      body: t(
`<p>In many systems a queue and a topic are two products. In Pub/Sub they are <strong>one service</strong>, and the difference is only how many subscriptions you attach. A topic with one subscription and many workers pulling from it is a work queue. A topic with N subscriptions is fan-out: every subscription gets its own copy, with its own backlog, ack state and retry policy. In our story billing is one subscription, and email and analytics can be two more that never affect it.</p>
<p>There are no partitions or brokers to size. Throughput grows with the number of publishers and subscriber streams, and you pay per byte.</p>
<p>That makes it a good fit for decoupling services ("order placed" → billing, email, analytics), and for absorbing spikes in front of Cloud Run or GKE workers. It can also stream events into BigQuery or Cloud Storage without code, and because topics are global, it can collect telemetry from many regions.</p>
<p>It's a poor fit for request/response RPC, for scheduling a single message ("run this at 14:05"), or for a log that many consumers re-read from arbitrary offsets for months. For three needs that sound similar, Google has another service. Find yours in the left column:</p>
<table>
<tr><th>Need</th><th>Pick instead</th></tr>
<tr><td>Dispatch HTTP tasks with per-task scheduling, rate limits and dedup by task name</td><td>Cloud Tasks</td></tr>
<tr><td>Route Google Cloud events (GCS object finalize, audit logs) to Cloud Run as CloudEvents</td><td>Eventarc (it uses Pub/Sub under the hood)</td></tr>
<tr><td>Kafka API, partitions and offsets, long retention, existing Kafka Connect / Streams code</td><td>Managed Service for Apache Kafka</td></tr>
</table>
<p>The comparison with SQS, SNS, Service Bus and Event Grid is in <a href="#/lesson/cloud-event-services">Cloud Eventing Services</a>. Here we stay with Pub/Sub and look at it the way its operator does. So what happens to a message after it's published?</p>`,
`<p>בהרבה מערכות queue ו-topic הם שני מוצרים. ב-Pub/Sub זה <strong>שירות אחד</strong>, וההבדל הוא רק כמה subscriptions חיברת. Topic עם subscription אחד והרבה workers שמושכים ממנו הוא work queue. Topic עם N subscriptions הוא fan-out: כל subscription מקבל עותק משלו, עם backlog, מצב ack ו-retry policy משלו. בסיפור שלנו billing הוא subscription אחד, והמיילים וה-analytics יכולים להיות עוד שניים שאף פעם לא משפיעים עליו.</p>
<p>אין partitions ואין brokers שצריך לתכנן להם גודל. ה-throughput גדל עם מספר ה-publishers וה-streams של ה-subscribers, ומשלמים לפי byte.</p>
<p>לכן הוא מתאים לניתוק בין שירותים (אירוע "הזמנה בוצעה" ← billing, מיילים, analytics), ולספיגת קפיצות לפני workers ב-Cloud Run או ב-GKE. הוא יכול גם להזרים events ל-BigQuery או ל-Cloud Storage בלי קוד, ומכיוון שה-topics גלובליים, הוא יכול לאסוף טלמטריה מהרבה regions.</p>
<p>הוא פחות מתאים ל-RPC של בקשה ותשובה, לתזמון של הודעה בודדת ("תריץ את זה ב-14:05"), או ל-log שהרבה צרכנים קוראים מחדש מ-offsets שרירותיים לאורך חודשים. לשלושה צרכים שנשמעים דומים יש ל-Google שירות אחר. חפש את שלך בעמודה הראשונה:</p>
<table>
<tr><th>צורך</th><th>מה לבחור במקום</th></tr>
<tr><td>לשגר משימות HTTP עם תזמון לכל משימה, rate limits ו-dedup לפי שם המשימה</td><td>Cloud Tasks</td></tr>
<tr><td>לנתב events של Google Cloud (object finalize ב-GCS, audit logs) ל-Cloud Run בפורמט CloudEvents</td><td>Eventarc (מתחת למכסה הוא משתמש ב-Pub/Sub)</td></tr>
<tr><td>Kafka API, partitions ו-offsets, retention ארוך, קוד קיים של Kafka Connect או Kafka Streams</td><td>Managed Service for Apache Kafka</td></tr>
</table>
<p>ההשוואה ל-SQS, ל-SNS, ל-Service Bus ול-Event Grid נמצאת בשיעור <a href="#/lesson/cloud-event-services">שירותי ה-eventing בענן</a>. כאן נישאר עם Pub/Sub ונסתכל עליו כמו מי שמתפעל אותו. אז מה קורה להודעה אחרי שפרסמו אותה?</p>`
      )
    },
    {
      h: t("Why the same message can arrive twice", "למה אותה הודעה יכולה להגיע פעמיים"),
      body: t(
`<p>First it has to reach a consumer, and the subscription type decides how. There are three types, and all of them get every message that passes their filter:</p>
<ul>
<li><strong>Pull / StreamingPull</strong>: your workers open a long-lived gRPC stream and the client library leases messages. It's the default, the most efficient, and the only type that supports exactly-once.</li>
<li><strong>Push</strong>: Pub/Sub sends each message as a POST to an HTTPS endpoint (Cloud Run, a GKE ingress) with an OIDC token. A 2xx answer is the ack. Anything else, or a timeout, is a nack.</li>
<li><strong>Export subscriptions</strong>: BigQuery, Cloud Storage (and Bigtable) subscriptions write messages straight to the destination. There's no consumer code, and you pay per TiB on top of the normal throughput.</li>
</ul>
<p>Delivery is not the end. The subscriber only holds a <strong>lease</strong> on the message, and it has until the <strong>ack deadline</strong> (10 s by default, 10-600 s allowed) to say "done", which is the <strong>ack</strong>. While your callback runs, the client library keeps extending the lease with <code>modifyAckDeadline</code>. That's how a 3-minute job avoids being redelivered at second 11. If the lease isn't extended, or the worker crashes, or it sends a nack, the message is delivered again, possibly to another worker. This is where our double charge comes from: the lease ended before the charge did.</p>
<p>The default guarantee is therefore <strong>at-least-once</strong>, and duplicates are normal. Make the handler idempotent, so that a second run changes nothing: remember the <code>message_id</code>, or a business key such as the order number, and skip what you've already done.</p>
<p>You can ask for more with <strong>exactly-once</strong> (<code>--enable-exactly-once-delivery</code>). Then there's no redelivery after a <em>successful</em> ack, and the ack call returns an error that you must check. It works only with Pull and StreamingPull, not with push or export, and only when the subscribers connect to the same region. It costs latency and has its own regional quota.</p>
<p><strong>Ordering</strong> is also something you request. Enable message ordering on the subscription and publish with an <code>ordering_key</code>. Order is kept per key, for messages published in the same region. Each key can take about 1 MBps of publish throughput, and a failed publish blocks that key until you call <code>resume_publish</code>.</p>
<p>These are the limits behind all of this. When you design a consumer, look first at the ack deadline, the retention and the StreamingPull row:</p>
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
<p>Two defaults in the table surprise people. A failed message is retried immediately unless you set a backoff, and a subscription with no activity is deleted after 31 days.</p>
<p>You may also find Pub/Sub Lite in old designs. It was the zonal version with capacity you provision, and it's <strong>deprecated and turns down on January 31, 2027</strong>. Don't start anything on it. Existing systems should move to Pub/Sub or Managed Kafka.</p>
<p>Now let's turn these rules into a real subscription.</p>`,
`<p>קודם היא צריכה להגיע לצרכן, וסוג ה-subscription קובע איך. יש שלושה סוגים, וכולם מקבלים כל הודעה שעוברת את ה-filter שלהם:</p>
<ul>
<li><strong>Pull / StreamingPull</strong>: ה-workers שלך פותחים stream ארוך של gRPC, וה-client library מחכיר להם הודעות (lease). זאת ברירת המחדל, הסוג הכי יעיל, והיחיד שתומך ב-exactly-once.</li>
<li><strong>Push</strong>: כל הודעה נשלחת כ-POST ל-endpoint של HTTPS (Cloud Run, ingress של GKE) עם OIDC token. תשובת 2xx היא ה-ack. כל תשובה אחרת, או timeout, היא nack.</li>
<li><strong>Export subscriptions</strong>: כאן ה-subscription כותב את ההודעות ישר ליעד: BigQuery, Cloud Storage (וגם Bigtable). אין קוד צרכן, ומשלמים לפי TiB מעבר ל-throughput הרגיל.</li>
</ul>
<p>המסירה היא לא הסוף. ה-subscriber רק מחזיק <strong>lease</strong> על ההודעה, ויש לו זמן עד ה-<strong>ack deadline</strong> (10 שניות כברירת מחדל, ואפשר להגדיר בין 10 ל-600 שניות) להגיד "סיימתי". זה ה-<strong>ack</strong>. בזמן שה-callback שלך רץ, ה-client library ממשיכה להאריך את ה-lease עם <code>modifyAckDeadline</code>. ככה job של 3 דקות לא נמסר שוב בשנייה ה-11. אם ה-lease לא מוארך, או שה-worker קורס, או שהוא שולח nack, ההודעה נמסרת שוב, אולי ל-worker אחר. מכאן מגיע החיוב הכפול שלנו: ה-lease נגמר לפני שהחיוב נגמר.</p>
<p>לכן הבטחת ברירת המחדל היא <strong>at-least-once</strong>, וכפילויות הן מצב רגיל. כתוב handler אידמפוטנטי, כזה שהרצה שנייה שלו לא משנה כלום: זכור את ה-<code>message_id</code>, או מפתח עסקי כמו מספר ההזמנה, ודלג על מה שכבר בוצע.</p>
<p>אפשר לבקש יותר עם <strong>exactly-once</strong> (<code>--enable-exactly-once-delivery</code>). אז אין מסירה חוזרת אחרי ack <em>שהצליח</em>, וקריאת ה-ack מחזירה שגיאה שחובה לבדוק. זה עובד רק ב-Pull וב-StreamingPull, לא ב-push ולא ב-export, ורק כשה-subscribers מתחברים לאותו region. זה עולה ב-latency, ויש לזה quota אזורי משלו.</p>
<p>גם <strong>סדר</strong> הוא משהו שמבקשים. מדליקים message ordering על ה-subscription ומפרסמים עם <code>ordering_key</code>. הסדר נשמר לכל key, להודעות שפורסמו באותו region. כל key יכול לקבל בערך 1 MBps של publish, ו-publish שנכשל חוסם את ה-key עד שקוראים ל-<code>resume_publish</code>.</p>
<p>אלה המגבלות שמאחורי כל זה. כשאתה מתכנן צרכן, הסתכל קודם על ה-ack deadline, על ה-retention ועל השורה של StreamingPull:</p>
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
<p>שתי ברירות מחדל בטבלה מפתיעות אנשים. הודעה שנכשלה נשלחת שוב מיד אם לא הגדרת backoff, ו-subscription בלי פעילות נמחק אחרי 31 יום.</p>
<p>בתכנונים ישנים תוכל לפגוש גם את Pub/Sub Lite. זאת הייתה הגרסה ברמת zone, עם קיבולת שמזמינים מראש, והיא <strong>deprecated ונסגרת ב-31 בינואר 2027</strong>. אל תתחיל עליה שום דבר חדש. מערכות קיימות צריכות לעבור ל-Pub/Sub או ל-Managed Kafka.</p>
<p>עכשיו נהפוך את הכללים האלה ל-subscription אמיתי.</p>`
      )
    },
    {
      h: t("A subscription that survives failures", "subscription ששורד כשלים"),
      body: t(
`<p>We'll give billing a subscription with a longer deadline, a backoff between retries, and a <strong>dead-letter topic</strong> (DLQ): a side topic for messages that keep failing, so that one bad message doesn't come back forever. Read the comments first. They describe three stages: create, try, replay.</p>
<pre># topic with 7 days of retention so new subscribers can replay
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
<p>The last three commands are your undo button. A snapshot remembers which messages were acked at that moment, and <code>seek</code> returns the subscription to it, or to a point in time. The topic keeps 7 days, so even a new subscriber can go back.</p>
<p>One thing here fails silently. Dead-lettering works only if the Pub/Sub service agent (<code>service-PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com</code>) can publish to the DLQ topic and subscribe to the source subscription. The console grants this for you. Terraform and gcloud don't.</p>
<p>Here is the same setup in Terraform. Notice that the values are the ones we just used, plus exactly-once:</p>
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
<p>The empty <code>ttl</code> at the bottom means "never expire", the protection against the 31-day default.</p>
<p>The last piece is the consumer. Look for two things: the check before the charge, and the <code>FlowControl</code> limits:</p>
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
<p>The check makes a repeated message harmless, and that's what stops the double charge. Flow control is the backpressure setting. Without it a fast topic fills the memory of one pod, and each leased message waits in RAM while its lease keeps getting extended. The client defaults are 1,000 messages and 100 MiB per subscriber client.</p>
<p>The subscription now handles failure. It should also refuse strangers.</p>`,
`<p>ניתן ל-billing subscription עם deadline ארוך יותר, backoff בין ניסיונות, ו-<strong>dead-letter topic</strong> (DLQ): topic צדדי להודעות שנכשלות שוב ושוב, כדי שהודעה אחת גרועה לא תחזור לנצח. קרא קודם את ההערות. הן מתארות שלושה שלבים: יצירה, ניסיון והרצה מחדש.</p>
<pre># topic with 7 days of retention so new subscribers can replay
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
<p>שלוש הפקודות האחרונות הן כפתור ה-undo שלך. Snapshot זוכר אילו הודעות קיבלו ack באותו רגע, ו-<code>seek</code> מחזיר את ה-subscription אליו, או לנקודת זמן. ה-topic שומר 7 ימים, ולכן גם subscriber חדש יכול לחזור אחורה.</p>
<p>דבר אחד כאן נכשל בשקט. ה-DLQ עובד רק אם ל-service agent של Pub/Sub (<code>service-PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com</code>) יש הרשאה לעשות publish ל-topic של ה-DLQ ו-subscribe ל-subscription המקורי. ה-console נותן את ההרשאות בעצמו. Terraform ו-gcloud לא.</p>
<p>הנה אותה הגדרה ב-Terraform. שים לב שהערכים הם אלה שהשתמשנו בהם עכשיו, ובנוסף exactly-once:</p>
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
<p>ה-<code>ttl</code> הריק בסוף אומר "אף פעם לא פג", וזאת ההגנה מפני ברירת המחדל של 31 יום.</p>
<p>החלק האחרון הוא הצרכן. חפש שני דברים: הבדיקה לפני החיוב, והמגבלות של <code>FlowControl</code>:</p>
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
<p>הבדיקה הופכת הודעה חוזרת ללא מזיקה, וזה מה שעוצר את החיוב הכפול. Flow control הוא ההגדרה של backpressure. בלעדיו topic מהיר ממלא את הזיכרון של Pod אחד, וכל הודעה שהוחכרה מחכה ב-RAM בזמן שה-lease שלה ממשיך להתארך. ברירות המחדל של ה-client הן 1,000 הודעות ו-100 MiB לכל subscriber client.</p>
<p>ה-subscription כבר יודע להתמודד עם כשלים. הוא צריך גם לסרב לזרים.</p>`
      )
    },
    {
      h: t("Who may publish, and who may read?", "מי רשאי לפרסם, ומי רשאי לקרוא?"),
      body: t(
`<p>Start with identity. Each workload uses a service account: Workload Identity on GKE, or the service's own account on Cloud Run. Give the order service <code>roles/pubsub.publisher</code> on the <em>topic</em> and billing <code>roles/pubsub.subscriber</code> on the <em>subscription</em>, and avoid a project-wide <code>roles/pubsub.editor</code>. Pub/Sub clients never need a downloaded JSON key.</p>
<p>Push subscriptions need one more step, because there Pub/Sub calls you. Set <code>--push-auth-service-account</code> so that every request carries an OIDC token, and have the endpoint verify the token's audience. On Cloud Run, keep the service private and grant that account <code>roles/run.invoker</code>.</p>
<blockquote>⚠️ Production tip: the classic misconfiguration is a push endpoint that is public and doesn't check the token, so anyone who guesses the URL can inject "payment succeeded" messages.</blockquote>
<p>On the network side Pub/Sub is a Google API. VMs without public IPs reach it through Private Google Access or a Private Service Connect endpoint. If you worry about data leaving the company, put the project inside a <strong>VPC Service Controls</strong> perimeter. A stolen token then can't publish to a topic in another project.</p>
<p>Data is encrypted at rest by default. Use <strong>CMEK</strong> (<code>--topic-encryption-key</code>) when policy requires your own Cloud KMS key, and a <strong>message storage policy</strong> (<code>--message-storage-policy-allowed-regions</code>) when messages must stay in certain regions, for example in the EU.</p>
<p>Finally, protect consumers from bad data. Attach an Avro or Protocol Buffer <strong>schema</strong> to the topic, and Pub/Sub rejects a message that doesn't match when it's published. That's cheaper than a poison message (one that no consumer can process) reaching 12 consumers.</p>
<p>What's left is to keep it running, and to know what it costs.</p>`,
`<p>נתחיל מזהות. כל workload משתמש ב-service account: ב-GKE דרך Workload Identity, וב-Cloud Run דרך החשבון של השירות עצמו. תן לשירות ההזמנות <code>roles/pubsub.publisher</code> על ה-<em>topic</em> ול-billing את <code>roles/pubsub.subscriber</code> על ה-<em>subscription</em>, והימנע מ-<code>roles/pubsub.editor</code> על כל הפרויקט. Clients של Pub/Sub אף פעם לא צריכים JSON key שהורדת.</p>
<p>ב-push subscriptions יש עוד צעד, כי שם Pub/Sub הוא שפונה אליך. הגדר <code>--push-auth-service-account</code> כדי שכל בקשה תגיע עם OIDC token, ודאג שה-endpoint יבדוק את ה-audience של ה-token. ב-Cloud Run השאר את השירות פרטי ותן לחשבון הזה <code>roles/run.invoker</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-misconfiguration הקלאסי הוא push endpoint ציבורי שלא בודק את ה-token, ואז כל מי שמנחש את ה-URL יכול להזריק הודעות של "התשלום הצליח".</blockquote>
<p>מצד הרשת, Pub/Sub הוא Google API. מכונות בלי IP ציבורי מגיעות אליו דרך Private Google Access או דרך endpoint של Private Service Connect. אם אתה חושש ממידע שיוצא מהחברה, שים את הפרויקט בתוך perimeter של <strong>VPC Service Controls</strong>. Token שנגנב לא יוכל אז לעשות publish ל-topic בפרויקט אחר.</p>
<p>המידע מוצפן at rest כברירת מחדל. השתמש ב-<strong>CMEK</strong> (<code>--topic-encryption-key</code>) כשהמדיניות דורשת מפתח Cloud KMS משלך, וב-<strong>message storage policy</strong> (<code>--message-storage-policy-allowed-regions</code>) כשההודעות חייבות להישאר ב-regions מסוימים, למשל באיחוד האירופי.</p>
<p>ולבסוף, הגן על הצרכנים ממידע פגום. חבר ל-topic <strong>schema</strong> של Avro או Protocol Buffer, ו-Pub/Sub ידחה הודעה לא מתאימה כבר ברגע הפרסום. זה זול יותר מ-poison message (הודעה שאף צרכן לא מצליח לעבד) שמגיעה ל-12 צרכנים.</p>
<p>נשאר להחזיק את זה באוויר, ולדעת כמה זה עולה.</p>`
      )
    },
    {
      h: t("The backlog, the bill and the alerts", "ה-backlog, החשבון וההתראות"),
      body: t(
`<p>The service side scales by itself. Your side is the number of subscriber streams and workers, and the right signal for them is the backlog, not CPU: a worker that waits for a payment provider uses almost no CPU while messages pile up. KEDA or Cloud Run can scale on <code>num_undelivered_messages</code> of each subscription.</p>
<p>Topics are global, but each message is stored in the region where it was published, synchronously in at least two zones. If a region fails, publishers in other regions keep working, and the messages stored in the failed region wait until it recovers. The failure you'll meet more often is your own bad release. With <strong>snapshots before deploys</strong> and topic retention, it ends in a <code>seek</code> and not in lost data.</p>
<p><strong>The price (as of 2026)</strong> is $40 per TiB of throughput after the first 10 GiB each month. It's counted on publish <em>and again</em> on every subscription that delivers the message. BigQuery and Cloud Storage subscriptions cost $50 per TiB. A publish request is billed as at least 1 KB, so send small messages in batches. Storage is $0.27 per GiB-month, for topic retention, for acked messages you keep, and for unacked backlog older than 24 hours. Delivery across regions adds data transfer.</p>
<p>Counting every subscription is what surprises people. A 1 MB message published once and read by 8 subscriptions is billed as 9 MB. A forgotten subscription that nobody reads is worse, because its 7-day backlog also adds storage charges.</p>
<p>These alerts catch most problems early. If you can set up only one, take the first:</p>
<table>
<tr><th>Alert on</th><th>Why</th></tr>
<tr><td><code>subscription/oldest_unacked_message_age</code></td><td>The best "consumers are stuck" signal; alert when it passes your SLO (for example 5 minutes)</td></tr>
<tr><td><code>subscription/num_undelivered_messages</code></td><td>Backlog size, also the autoscaling input</td></tr>
<tr><td>Messages in the dead-letter subscription</td><td>Any growth means a poison message or a consumer bug</td></tr>
<tr><td><code>subscription/push_request_count</code> by response class</td><td>A wave of 5xx means push retries are hammering your service</td></tr>
<tr><td><code>topic/send_request_count</code> with error codes</td><td>Publish failures, quota exceeded</td></tr>
</table>
<p>The age of the oldest message is better than the count, because a large backlog may be draining quickly, while an old message means that somebody is stuck.</p>`,
`<p>הצד של השירות גדל לבד. הצד שלך הוא מספר ה-streams וה-workers של ה-subscribers, והסיגנל הנכון בשבילם הוא ה-backlog ולא ה-CPU: worker שמחכה לספק התשלומים כמעט לא צורך CPU בזמן שההודעות נערמות. KEDA או Cloud Run יכולים לעשות scale לפי <code>num_undelivered_messages</code> של כל subscription.</p>
<p>ה-topics גלובליים, אבל כל הודעה נשמרת ב-region שבו היא פורסמה, באופן סינכרוני בלפחות שני zones. אם region נופל, publishers ב-regions אחרים ממשיכים לעבוד, וההודעות שנשמרו ב-region שנפל מחכות עד שהוא חוזר. את הכשל השני תפגוש יותר: release גרוע שלך. עם <strong>snapshots לפני deploy</strong> ו-retention על ה-topic, הוא נגמר ב-<code>seek</code> ולא באובדן מידע.</p>
<p><strong>המחיר (נכון ל-2026)</strong> הוא $40 לכל TiB של throughput, אחרי 10 GiB הראשונים בכל חודש. הוא נספר ב-publish <em>ושוב</em> בכל subscription שמוסר את ההודעה. Subscriptions של BigQuery ו-Cloud Storage עולים $50 לכל TiB. בקשת publish מחויבת כלפחות 1 KB, ולכן שלח הודעות קטנות ב-batches. האחסון עולה $0.27 לכל GiB לחודש, על retention של ה-topic, על הודעות עם ack שבחרת לשמור, ועל backlog בלי ack שעברו עליו 24 שעות. מסירה בין regions מוסיפה data transfer.</p>
<p>מה שמפתיע הוא הספירה בכל subscription. הודעה של 1 MB שפורסמה פעם אחת ונקראה ע"י 8 subscriptions מחויבת כ-9 MB. Subscription שנשכח ואף אחד לא קורא ממנו גרוע יותר, כי ה-backlog שלו, של 7 ימים, מוסיף גם חיובי אחסון.</p>
<p>ההתראות האלה תופסות מוקדם את רוב הבעיות. אם אתה יכול להגדיר רק אחת, קח את הראשונה:</p>
<table>
<tr><th>להתריע על</th><th>למה</th></tr>
<tr><td><code>subscription/oldest_unacked_message_age</code></td><td>הסיגנל הכי טוב ל"הצרכנים תקועים"; להתריע כשהוא עובר את ה-SLO (למשל 5 דקות)</td></tr>
<tr><td><code>subscription/num_undelivered_messages</code></td><td>גודל ה-backlog, וגם הקלט ל-autoscaling</td></tr>
<tr><td>הודעות ב-subscription של ה-dead letter</td><td>כל עלייה פירושה poison message או באג בצרכן</td></tr>
<tr><td><code>subscription/push_request_count</code> לפי סוג תשובה</td><td>גל של 5xx אומר שה-retries של push מפציצים את השירות שלך</td></tr>
<tr><td><code>topic/send_request_count</code> עם קודי שגיאה</td><td>כשלים ב-publish, חריגה מ-quota</td></tr>
</table>
<p>הגיל של ההודעה הכי ישנה טוב יותר מהכמות, כי backlog גדול אולי מתרוקן מהר, ואילו הודעה ישנה אומרת שמישהו תקוע.</p>`
      )
    },
    {
      h: t("The same ideas in AWS and Azure", "אותם רעיונות ב-AWS וב-Azure"),
      body: t(
`<p>If you come from another cloud, you already know most of this under other names. The last column holds what doesn't translate one to one:</p>
<table>
<tr><th>GCP</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Pub/Sub topic + subscriptions</td><td>SNS topic fanning out to SQS queues</td><td>Service Bus topic + subscriptions</td><td>Pub/Sub is one service and one bill; on AWS you wire two services and an SQS policy</td></tr>
<tr><td>Pub/Sub pull subscription as a queue</td><td>SQS Standard</td><td>Service Bus queue / Storage Queues</td><td>SQS has visibility timeout (up to 12 h) and per-message delay; Pub/Sub has ack deadline up to 600 s with lease extension</td></tr>
<tr><td>Ordering keys</td><td>SQS FIFO message group ID</td><td>Service Bus sessions</td><td>SQS FIFO has throughput limits per queue; Pub/Sub limits about 1 MBps per key</td></tr>
<tr><td>Managed Service for Apache Kafka</td><td>MSK</td><td>Event Hubs (Kafka endpoint)</td><td>Partitions and offsets, consumers manage their own position</td></tr>
<tr><td>Eventarc</td><td>EventBridge</td><td>Event Grid</td><td>Routing of cloud events by type and attributes, not a work queue</td></tr>
</table>
<p>The first row is the one to remember. The fan-out that is one service here is two services with a policy between them on AWS.</p>
<p><strong>Migrating from Kafka</strong> changes the model more. There are no partitions, so order per partition becomes order per ordering key, and consumer offsets become ack state plus <code>seek</code>. Retention of months and log compaction have no equivalent in Pub/Sub. Keep Kafka (Managed Kafka) for those.</p>
<p><strong>Migrating from SQS</strong> is easier. The visibility timeout maps to the ack deadline, and the redrive policy to the dead-letter policy. Only <code>DelaySeconds</code> per message has no equivalent, and Cloud Tasks fills that gap.</p>
<p>Back to the customers who were charged twice. The charge took longer than the lease, so the message was delivered again. The fix has two parts: let the client library extend the lease beyond the longest job, and make the handler idempotent, because at-least-once allows duplicates even when everything is healthy. Remember that second part even with exactly-once turned on.</p>
<p>To continue, read <a href="#/lesson/arch-queues">how queues handle delivery, acks and DLQs</a> in general, or see <a href="#/lesson/gcp-bigquery">where BigQuery takes the events</a> that a subscription writes to it.</p>`,
`<p>אם אתה מגיע מענן אחר, את רוב זה אתה כבר מכיר בשמות אחרים. בעמודה האחרונה נמצא מה שלא מתורגם אחד לאחד:</p>
<table>
<tr><th>GCP</th><th>AWS</th><th>Azure</th><th>ההבדל העיקרי</th></tr>
<tr><td>Pub/Sub topic + subscriptions</td><td>SNS topic שעושה fan-out ל-SQS queues</td><td>Service Bus topic + subscriptions</td><td>Pub/Sub הוא שירות אחד וחשבון אחד; ב-AWS מחברים שני שירותים ו-policy של SQS</td></tr>
<tr><td>Pull subscription של Pub/Sub כ-queue</td><td>SQS Standard</td><td>Service Bus queue או Storage Queues</td><td>ל-SQS יש visibility timeout (עד 12 שעות) ו-delay לכל הודעה; ל-Pub/Sub יש ack deadline של עד 600 שניות עם הארכת lease</td></tr>
<tr><td>Ordering keys</td><td>Message group ID ב-SQS FIFO</td><td>Sessions ב-Service Bus</td><td>ל-SQS FIFO יש מגבלות throughput לכל queue; ב-Pub/Sub המגבלה היא בערך 1 MBps לכל key</td></tr>
<tr><td>Managed Service for Apache Kafka</td><td>MSK</td><td>Event Hubs (endpoint של Kafka)</td><td>Partitions ו-offsets, והצרכנים מנהלים את המיקום שלהם</td></tr>
<tr><td>Eventarc</td><td>EventBridge</td><td>Event Grid</td><td>ניתוב events של הענן לפי סוג ו-attributes, לא work queue</td></tr>
</table>
<p>השורה הראשונה היא זאת שכדאי לזכור. ה-fan-out, שכאן הוא שירות אחד, הוא ב-AWS שני שירותים עם policy ביניהם.</p>
<p><strong>מעבר מ-Kafka</strong> משנה יותר את המודל. אין partitions, ולכן סדר לכל partition הופך לסדר לכל ordering key, ו-offsets של צרכנים הופכים למצב ack ועוד <code>seek</code>. ל-retention של חודשים ול-log compaction אין מקבילה ב-Pub/Sub. בשבילם השאר את Kafka (או Managed Kafka).</p>
<p><strong>מעבר מ-SQS</strong> קל יותר. ה-visibility timeout הופך ל-ack deadline, וה-redrive policy ל-dead-letter policy. רק ל-<code>DelaySeconds</code> של הודעה בודדת אין מקבילה, ואת החסר הזה משלים Cloud Tasks.</p>
<p>נחזור ללקוחות שחויבו פעמיים. החיוב לקח יותר זמן מה-lease, ולכן ההודעה נמסרה שוב. לתיקון יש שני חלקים: לתת ל-client library להאריך את ה-lease מעבר ל-job הכי ארוך, ולכתוב handler אידמפוטנטי, כי at-least-once מרשה כפילויות גם כשהכול תקין. את החלק השני זכור גם כש-exactly-once דלוק.</p>
<p>להמשך, קרא <a href="#/lesson/arch-queues">איך תורים מטפלים במסירה, ב-ack וב-DLQ</a> באופן כללי, או ראה <a href="#/lesson/gcp-bigquery">מה BigQuery עושה עם ה-events</a> ש-subscription כותב אליו.</p>`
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
  intro: t(
`<p>Your team is about to launch a product where customers upload invoices. You're asked to "just create a bucket", and the form in the console starts asking questions: which location, which class, who may see the files, what happens when somebody deletes one. The defaults look fine, so it's tempting to click through all of it.</p>
<p>One of these answers is very hard to change later, one decides whether a script that deletes everything is a bad hour or a bad year, and one decides whether an invoice can end up on the public internet. In this lesson we'll go through the choices in order and build the bucket properly. By the end you'll be able to explain each setting, and to read the bill it creates.</p>`,
`<p>הצוות שלך עומד להשיק מוצר שבו לקוחות מעלים חשבוניות. מבקשים ממך "רק ליצור bucket", והטופס ב-console מתחיל לשאול שאלות: איזה location, איזה class, מי רשאי לראות את הקבצים, ומה קורה כשמישהו מוחק אחד. ברירות המחדל נראות סבירות, ומפתה פשוט ללחוץ "הבא" עד הסוף.</p>
<p>תשובה אחת כאן קשה מאוד לשנות אחר כך, אחרת קובעת אם סקריפט שמוחק הכול הוא שעה רעה או שנה רעה, ועוד אחת קובעת אם חשבונית יכולה להגיע לאינטרנט הפתוח. בשיעור הזה נעבור על הבחירות לפי הסדר ונבנה את ה-bucket כמו שצריך. בסוף תדע להסביר כל הגדרה, ולקרוא את החשבון שהיא יוצרת.</p>`
  ),
  analogy: t(
    "GCS is a chain of self-storage warehouses. When you rent a unit you pick the city for good: one city (region), two named cities with a truck between them (dual-region; turbo replication is the express truck that leaves every 15 minutes), or 'somewhere on this continent' (multi-region). Inside, boxes go on shelves priced by how often you visit: the front shelf (Standard) or the back rooms with a minimum stay and a fetch fee (Nearline, Coldline, Archive). The recycling bin by the door (soft delete) holds thrown-out boxes for a week, and a lock on the unit (Bucket Lock) means even the owner can't empty it until the date on the lock.",
    "GCS הוא רשת של מחסני אחסון בהשכרה. כששוכרים יחידה בוחרים עיר לתמיד: עיר אחת (region), שתי ערים מוגדרות עם משאית ביניהן (dual-region; turbo replication היא המשאית המהירה שיוצאת כל 15 דקות), או \"איפשהו ביבשת\" (multi-region). בפנים הקרטונים עומדים על מדפים שהמחיר שלהם תלוי בכמה פעמים אתה מגיע: המדף הקדמי (Standard) או החדרים האחוריים עם זמן מינימום ודמי שליפה (Nearline, Coldline, Archive). פח המחזור ליד הדלת (soft delete) שומר קרטונים שזרקת לשבוע, ומנעול על היחידה (Bucket Lock) אומר שאפילו הבעלים לא יכול לרוקן אותה עד התאריך שעל המנעול."
  ),
  sections: [
    {
      h: t("What a bucket really stores", "מה bucket באמת שומר"),
      body: t(
`<p>Cloud Storage keeps <strong>objects</strong> in <strong>buckets</strong>. An object is bytes plus metadata, up to 5 TiB, and it's immutable: you replace it, you don't edit it in place. A bucket has a globally unique name and one location, chosen when you create it. Reads and writes are strongly consistent, so an object you've just written appears in the next listing.</p>
<p>There are no real folders. <code>logs/2026/12/app.log</code> is one flat key that the console draws as a path. If you do need folders, enable <strong>hierarchical namespace</strong>. It gives real ones, with atomic rename, which helps analytics and AI workloads.</p>
<p>This model suits many things: user uploads like our invoices, static assets behind Cloud CDN, data lake files (Parquet, Iceberg) that BigQuery and Dataproc read, ML datasets and checkpoints, backups and archives, and a landing zone for Pub/Sub or Storage Transfer.</p>
<p>It doesn't suit a database, because there are no queries and one object name accepts 1 write per second. An application that locks files and edits them in place needs a POSIX file system, so give it Filestore (when it needs NFS semantics) or Parallelstore. A VM boot disk belongs on Persistent Disk or Hyperdisk. And when GPUs or TPUs need very low latency and high throughput from storage in their own zone, look at <strong>Rapid storage</strong>, which uses zonal buckets.</p>
<p>For the general picture, see <a href="#/lesson/cloud-storage">object, block and file storage</a>. If you know AWS, <a href="#/lesson/s3-deep">S3 in Depth</a> is the twin of this lesson. Now to the form, and to the question you can't easily take back.</p>`,
`<p>Cloud Storage שומר <strong>אובייקטים</strong> בתוך <strong>buckets</strong>. אובייקט הוא bytes ועוד metadata, עד 5 TiB, והוא לא משתנה: מחליפים אותו, לא עורכים אותו במקום. ל-bucket יש שם ייחודי בכל העולם ו-location אחד, שנבחר ביצירה. הקריאות והכתיבות הן strongly consistent, ולכן אובייקט שכתבת עכשיו יופיע כבר ב-listing הבא.</p>
<p>אין תיקיות אמיתיות. <code>logs/2026/12/app.log</code> הוא key שטוח אחד שה-console מצייר כמו נתיב. אם אתה באמת צריך תיקיות, הדלק <strong>hierarchical namespace</strong>. הוא נותן תיקיות אמיתיות עם rename אטומי, וזה עוזר ל-workloads של analytics ו-AI.</p>
<p>המודל הזה מתאים להרבה דברים: העלאות של משתמשים כמו החשבוניות שלנו, קבצים סטטיים מאחורי Cloud CDN, קבצי data lake (Parquet, Iceberg) ש-BigQuery ו-Dataproc קוראים, datasets ו-checkpoints של ML, גיבויים וארכיונים, ואזור נחיתה ל-Pub/Sub או ל-Storage Transfer.</p>
<p>הוא לא מתאים כ-database, כי אין queries ושם אובייקט אחד מקבל כתיבה אחת בשנייה. אפליקציה שנועלת קבצים ועורכת אותם במקום צריכה מערכת קבצים של POSIX, ולכן תן לה Filestore (כשהיא צריכה סמנטיקה של NFS) או Parallelstore. דיסק boot של VM שייך ל-Persistent Disk או ל-Hyperdisk. וכש-GPUs או TPUs צריכים latency נמוך מאוד ו-throughput גבוה מאחסון באותו zone, בדוק את <strong>Rapid storage</strong>, שעובד עם zonal buckets.</p>
<p>לתמונה הכללית יש את השיעור על <a href="#/lesson/cloud-storage">אחסון object, block ו-file</a>. אם אתה מכיר AWS, השיעור <a href="#/lesson/s3-deep">S3 לעומק</a> הוא התאום של השיעור הזה. עכשיו נעבור לטופס, ולשאלה שקשה לחזור ממנה.</p>`
      )
    },
    {
      h: t("Three choices: where, which class, how protected", "שלוש בחירות: איפה, איזה class ואיזו הגנה"),
      body: t(
`<p><strong>Where</strong> comes first. There are three kinds of location, and they differ in what happens when a whole region fails:</p>
<table>
<tr><th>Location type</th><th>Where the data lives</th><th>When</th></tr>
<tr><td>Region (<code>europe-west1</code>)</td><td>Multiple zones in one region</td><td>Default; compute in the same region, lowest cost, data residency</td></tr>
<tr><td>Dual-region (<code>EUR4</code>, or configurable pair)</td><td>Two specific regions, one bucket name</td><td>Regional DR with active-active reads; optional <strong>turbo replication</strong>: 100% of new objects in both regions within a 15-minute RPO (default: 100% within 12 hours)</td></tr>
<tr><td>Multi-region (<code>US</code>, <code>EU</code>, <code>ASIA</code>)</td><td>Two or more regions on a continent, Google picks</td><td>Content served to a whole continent; you don't control which regions</td></tr>
</table>
<p>The number to notice is 12 hours. In a dual-region bucket, that's how long a new object may exist in only one region, unless you pay for turbo replication. And the location can't simply be edited later. Moving means a new bucket and a copy, or the newer bucket relocation feature, so decide on day one.</p>
<p><strong>Which class</strong> is a choice per object, and it's a trade: cheaper storage in return for a minimum duration and a fee to read. In the table, look at the last column:</p>
<table>
<tr><th>Class</th><th>Minimum storage duration</th><th>Retrieval fee</th></tr>
<tr><td>Standard</td><td>none</td><td>none</td></tr>
<tr><td>Nearline</td><td>30 days</td><td>yes</td></tr>
<tr><td>Coldline</td><td>90 days</td><td>yes</td></tr>
<tr><td>Archive</td><td>365 days</td><td>yes (still millisecond access, unlike S3 Glacier Deep Archive)</td></tr>
</table>
<p>If you know how your data ages, write <a href="#/lesson/cloud-storage-lifecycle">lifecycle rules</a>. If you don't, let <strong>Autoclass</strong> decide. It moves idle objects down to Nearline (and optionally to Archive), and any read brings them back to Standard. There are no retrieval or early-deletion fees, but you pay a management fee of $0.0025 per 1,000 objects per month. Objects under 128 KiB stay in Standard and aren't counted.</p>
<p><strong>How protected</strong> is a set of layers, from "oops" to "the regulator is asking":</p>
<ul>
<li><strong>Soft delete</strong> is on by default for new buckets, for 7 days. You can set 7-90 days, or 0 to disable it. Deleted and overwritten objects can be restored during the window, and you pay for storing them meanwhile.</li>
<li><strong>Object Versioning</strong> keeps the old (noncurrent) versions until a lifecycle rule removes them. Always pair it with a rule on <code>numNewerVersions</code> or <code>daysSinceNoncurrentTime</code>.</li>
<li><strong>A retention policy</strong> prevents deleting or replacing an object before it reaches a certain age. <strong>Bucket Lock</strong> makes that policy permanent, for write-once (WORM) rules such as those of the SEC and FINRA. It can't be removed or shortened, and the bucket can't be deleted while it holds objects.</li>
<li><strong>Object holds</strong> (event-based or temporary) and a retention lock per object serve legal holds.</li>
</ul>
<p>For the invoices, soft delete and versioning are a sensible start. Lock a policy only when a law asks for it, because there's no way back.</p>
<p>Finally, the limits. Most applications never meet them. The ones that do usually meet the second row or the fifth:</p>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Max object size</td><td>5 TiB</td></tr>
<tr><td>Writes to the same object name</td><td>1 per second</td></tr>
<tr><td>Bucket metadata updates</td><td>1 per second per bucket</td></tr>
<tr><td>Bucket create/delete</td><td>about 1 request every 2 seconds per project</td></tr>
<tr><td>Initial bucket IO capacity</td><td>about 1,000 object writes/s and 5,000 reads/s, then autoscaling</td></tr>
<tr><td>XML multipart upload</td><td>up to 10,000 parts</td></tr>
<tr><td>Signed URL (V4) max lifetime</td><td>7 days</td></tr>
</table>
<p>Now we can create the bucket.</p>`,
`<p><strong>איפה</strong> זאת השאלה הראשונה. יש שלושה סוגי location, וההבדל ביניהם הוא מה קורה כש-region שלם נופל:</p>
<table>
<tr><th>סוג location</th><th>איפה המידע יושב</th><th>מתי</th></tr>
<tr><td>Region (<code>europe-west1</code>)</td><td>כמה zones ב-region אחד</td><td>ברירת המחדל; compute באותו region, העלות הכי נמוכה, data residency</td></tr>
<tr><td>Dual-region (<code>EUR4</code>, או זוג שמגדירים)</td><td>שני regions מוגדרים, שם bucket אחד</td><td>DR אזורי עם קריאות active-active; turbo replication אופציונלי: 100% מהאובייקטים החדשים בשני ה-regions עם RPO של 15 דקות (ברירת המחדל: 100% תוך 12 שעות)</td></tr>
<tr><td>Multi-region (<code>US</code>, <code>EU</code>, <code>ASIA</code>)</td><td>שני regions או יותר ביבשת, ו-Google בוחר</td><td>תוכן שמוגש ליבשת שלמה; אין לך שליטה על ה-regions</td></tr>
</table>
<p>המספר ששווה לשים לב אליו הוא 12 שעות. ב-bucket מסוג dual-region זה הזמן שאובייקט חדש עלול להתקיים רק ב-region אחד, אלא אם משלמים על turbo replication. ואת ה-location אי אפשר פשוט לערוך אחר כך. מעבר פירושו bucket חדש והעתקה, או הפיצ'ר החדש יותר של bucket relocation, ולכן החלט כבר ביום הראשון.</p>
<p><strong>איזה class</strong> נקבע לכל אובייקט, וזאת עסקה: אחסון זול יותר בתמורה לזמן מינימלי ולתשלום על קריאה. בטבלה, הסתכל על העמודה האחרונה:</p>
<table>
<tr><th>Class</th><th>זמן אחסון מינימלי</th><th>דמי שליפה</th></tr>
<tr><td>Standard</td><td>אין</td><td>אין</td></tr>
<tr><td>Nearline</td><td>30 יום</td><td>יש</td></tr>
<tr><td>Coldline</td><td>90 יום</td><td>יש</td></tr>
<tr><td>Archive</td><td>365 יום</td><td>יש (ועדיין גישה במילישניות, לא כמו S3 Glacier Deep Archive)</td></tr>
</table>
<p>אם אתה יודע איך המידע שלך מתיישן, כתוב <a href="#/lesson/cloud-storage-lifecycle">חוקי lifecycle</a>. אם לא, תן ל-<strong>Autoclass</strong> להחליט. הוא מוריד אובייקטים שלא נגעו בהם ל-Nearline (ואם רוצים, גם ל-Archive), וכל קריאה מחזירה אותם ל-Standard. אין דמי שליפה או מחיקה מוקדמת, אבל יש דמי ניהול של $0.0025 לכל 1,000 אובייקטים בחודש. אובייקטים מתחת ל-128 KiB נשארים ב-Standard ולא נספרים.</p>
<p><strong>איזו הגנה</strong> היא בעצם כמה שכבות, מ"אופס" ועד "הרגולטור שואל":</p>
<ul>
<li><strong>Soft delete</strong> דלוק כברירת מחדל ב-buckets חדשים, ל-7 ימים. אפשר להגדיר בין 7 ל-90 יום, או 0 כדי לכבות. אובייקטים שנמחקו או נדרסו ניתנים לשחזור בתוך החלון, ובינתיים משלמים על האחסון שלהם.</li>
<li><strong>Object Versioning</strong> שומר את הגרסאות הישנות (noncurrent) עד שחוק lifecycle מסיר אותן. הצמד אליו תמיד חוק על <code>numNewerVersions</code> או על <code>daysSinceNoncurrentTime</code>.</li>
<li><strong>Retention policy</strong> מונע מחיקה או החלפה של אובייקט לפני שהגיע לגיל מסוים. <strong>Bucket Lock</strong> הופך את ה-policy לקבוע, בשביל כללי write-once (WORM) כמו אלה של SEC ושל FINRA. אי אפשר להסיר אותו או לקצר אותו, ואי אפשר למחוק את ה-bucket כל עוד יש בו אובייקטים.</li>
<li><strong>Object holds</strong> (לפי אירוע או זמניים) ו-retention lock לאובייקט בודד משמשים להקפאה משפטית.</li>
</ul>
<p>לחשבוניות שלנו, soft delete ו-versioning הם התחלה טובה. נעל policy רק כשחוק דורש את זה, כי אין דרך חזרה.</p>
<p>ולבסוף, המגבלות. רוב האפליקציות אף פעם לא פוגשות אותן. מי שכן, פוגש בדרך כלל את השורה השנייה או החמישית:</p>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל אובייקט מקסימלי</td><td>5 TiB</td></tr>
<tr><td>כתיבות לאותו שם אובייקט</td><td>1 בשנייה</td></tr>
<tr><td>עדכוני metadata של bucket</td><td>1 בשנייה לכל bucket</td></tr>
<tr><td>יצירה ומחיקה של buckets</td><td>בערך בקשה אחת כל 2 שניות לפרויקט</td></tr>
<tr><td>קיבולת IO התחלתית של bucket</td><td>בערך 1,000 כתיבות ו-5,000 קריאות של אובייקטים בשנייה, ואז autoscaling</td></tr>
<tr><td>XML multipart upload</td><td>עד 10,000 חלקים</td></tr>
<tr><td>תוקף מקסימלי של Signed URL (V4)</td><td>7 ימים</td></tr>
</table>
<p>עכשיו אפשר ליצור את ה-bucket.</p>`
      )
    },
    {
      h: t("Building the bucket, and getting files in and out", "בונים את ה-bucket, ומכניסים ומוציאים קבצים"),
      body: t(
`<p>We'll use <code>gcloud storage</code>. The older <code>gsutil</code> still works, but it's legacy: new flags and features arrive in <code>gcloud storage</code>, which is also much faster on large copies. In the first command, find the choices from the previous section:</p>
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
<p>Every choice became one flag. The first bucket is regional, closed to the public, and keeps deleted files for 14 days. The second shows how a dual-region bucket with a 15-minute RPO looks. The last two blocks are the ones to practise before you need them: restoring a deleted invoice, where the number after <code>#</code> is the generation (the exact version) of the object, and creating a link that works for 15 minutes.</p>
<p>The same bucket in Terraform adds two lifecycle rules. Look at what they delete:</p>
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
<p>The first rule removes old versions 30 days after they were replaced, so versioning doesn't grow forever. The second cleans up multipart uploads that never finished, which you'd otherwise keep paying for.</p>
<p>How do customers upload? If the files pass through your server, it carries every byte. The better way is for your server to sign a short URL and for the browser to upload straight to the bucket. In this Python code, notice that there's no key file anywhere:</p>
<pre># Python: browser uploads straight to GCS with a V4 signed PUT URL (Cloud Run, no key file)
import datetime, google.auth
from google.auth.transport.requests import Request
from google.cloud import storage

creds, _ = google.auth.default(); creds.refresh(Request())
blob = storage.Client().bucket("acme-prod-uploads").blob(f"u/{user_id}/{uuid4()}.jpg")
url = blob.generate_signed_url(version="v4", method="PUT",
        expiration=datetime.timedelta(minutes=5), content_type="image/jpeg",
        service_account_email=creds.service_account_email, access_token=creds.token)</pre>
<p>The URL allows one method (<code>PUT</code>), one object name and one content type, for five minutes. Cloud Run signs it with its own identity, through IAM.</p>
<p>Moving a lot of existing data is a different job. For S3 or Azure to GCS, file servers in your own data center, or a scheduled sync, use <strong>Storage Transfer Service</strong> and not a VM that runs <code>rsync</code>: it's managed, works in parallel and retries. For hundreds of TB behind a slow uplink, Transfer Appliance is a physical device that you ship.</p>
<p>We've used public access prevention, uniform access and signed URLs without really explaining them. They decide who sees the invoices.</p>`,
`<p>נעבוד עם <code>gcloud storage</code>. הכלי הישן <code>gsutil</code> עדיין עובד, אבל הוא legacy: דגלים ופיצ'רים חדשים מגיעים ל-<code>gcloud storage</code>, שגם מהיר הרבה יותר בהעתקות גדולות. בפקודה הראשונה, מצא את הבחירות מהחלק הקודם:</p>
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
<p>כל בחירה הפכה לדגל אחד. ה-bucket הראשון הוא אזורי, סגור לציבור, ושומר קבצים שנמחקו 14 יום. השני מראה איך נראה bucket מסוג dual-region עם RPO של 15 דקות. את שני הבלוקים האחרונים כדאי לתרגל לפני שצריך אותם: שחזור של חשבונית שנמחקה, שבו המספר אחרי <code>#</code> הוא ה-generation (הגרסה המדויקת) של האובייקט, ויצירת קישור שעובד 15 דקות.</p>
<p>אותו bucket ב-Terraform מוסיף שני חוקי lifecycle. שים לב מה הם מוחקים:</p>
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
<p>החוק הראשון מסיר גרסאות ישנות 30 יום אחרי שהוחלפו, כדי ש-versioning לא יגדל לנצח. השני מנקה multipart uploads שאף פעם לא הסתיימו, ושאחרת היית ממשיך לשלם עליהם.</p>
<p>איך הלקוחות מעלים קבצים? אם הקבצים עוברים דרך השרת שלך, הוא סוחב כל byte. עדיף שהשרת יחתום על URL קצר, והדפדפן יעלה ישר ל-bucket. בקוד ה-Python הזה, שים לב שאין בשום מקום קובץ key:</p>
<pre># Python: browser uploads straight to GCS with a V4 signed PUT URL (Cloud Run, no key file)
import datetime, google.auth
from google.auth.transport.requests import Request
from google.cloud import storage

creds, _ = google.auth.default(); creds.refresh(Request())
blob = storage.Client().bucket("acme-prod-uploads").blob(f"u/{user_id}/{uuid4()}.jpg")
url = blob.generate_signed_url(version="v4", method="PUT",
        expiration=datetime.timedelta(minutes=5), content_type="image/jpeg",
        service_account_email=creds.service_account_email, access_token=creds.token)</pre>
<p>ה-URL מרשה method אחד (<code>PUT</code>), שם אובייקט אחד ו-content type אחד, לחמש דקות. Cloud Run חותם עליו עם הזהות שלו, דרך IAM.</p>
<p>העברה של הרבה מידע קיים היא עבודה אחרת. מ-S3 או מ-Azure ל-GCS, משרתי קבצים אצלך ב-data center, או לסנכרון קבוע, השתמש ב-<strong>Storage Transfer Service</strong> ולא ב-VM שמריץ <code>rsync</code>: הוא מנוהל, עובד במקביל ועושה retries. למאות TB מאחורי קו איטי יש את Transfer Appliance, מכשיר פיזי ששולחים.</p>
<p>השתמשנו ב-public access prevention, ב-uniform access וב-signed URLs בלי להסביר אותם באמת. הם קובעים מי רואה את החשבוניות.</p>`
      )
    },
    {
      h: t("Who can open the file?", "מי יכול לפתוח את הקובץ?"),
      body: t(
`<p>Old buckets have two permission systems, IAM on the bucket and an ACL on each object, and leaks hide in the second one. <strong>Uniform bucket-level access (UBLA)</strong> turns ACLs off, so that IAM is the only answer: roles on the bucket, IAM Conditions on object-name prefixes, or managed folders for a grant per folder. You can go back within 90 days. After that it's permanent. The org policy <code>storage.uniformBucketLevelAccess</code> enforces it for the whole organization.</p>
<p><strong>Public access prevention (PAP)</strong> is the second lock. When it's <code>enforced</code>, nobody can grant access to <code>allUsers</code> or <code>allAuthenticatedUsers</code>, even by mistake. Set the org policy <code>storage.publicAccessPrevention</code>, and allow exceptions per project for sites that are really public. Even there, Cloud CDN in front of a private bucket is better.</p>
<blockquote>⚠️ Production tip: "Fine-grained" (ACL) buckets created years ago are where leaks hide: one object with an <code>allUsers</code> ACL in a private bucket. Find them with <code>gcloud storage buckets list --format="table(name,uniform_bucket_level_access,public_access_prevention)"</code>, then turn on UBLA and PAP.</blockquote>
<p>Then decide how each reader gets in. Your own workloads and people use IAM, with <code>roles/storage.objectViewer</code>, <code>objectCreator</code> or <code>objectUser</code> on the bucket, and never <code>storage.admin</code> for an application. A customer has no Google identity, so a customer gets a <strong>signed URL</strong>. It's a bearer token: whoever holds the link can use it. Keep it to one object, one method, and minutes rather than days. Sign it with <code>signBlob</code> through the service account, which needs <code>roles/iam.serviceAccountTokenCreator</code> on itself, and not with a downloaded key.</p>
<p><strong>HMAC keys</strong> also exist, for S3-compatible tools that use the XML API. Treat them like AWS access keys: tie them to a dedicated service account and rotate them.</p>
<p><strong>Encryption</strong> is on by default with keys that Google manages. With <strong>CMEK</strong> you use a Cloud KMS key in the same location (<code>--default-encryption-key</code>), and the Cloud Storage service agent needs <code>cryptoKeyEncrypterDecrypter</code> on that key. With CSEK you send the key on every request. It's rare, and it's an easy way to lose data.</p>
<p>On the <strong>network</strong> side, private VMs reach the bucket through Private Google Access or Private Service Connect for Google APIs. A <strong>VPC Service Controls</strong> perimeter stops somebody with valid credentials from copying your data to a bucket in another project.</p>
<p>The bucket is safe. Will it hold on launch day, and what will it cost?</p>`,
`<p>ב-buckets ישנים יש שתי מערכות הרשאה, IAM על ה-bucket ו-ACL על כל אובייקט, והדליפות מסתתרות בשנייה. <strong>Uniform bucket-level access (UBLA)</strong> מכבה את ה-ACLs, כך ש-IAM הוא התשובה היחידה: roles על ה-bucket, IAM Conditions על prefixes של שמות, או managed folders להרשאה לכל תיקייה. אפשר לחזור אחורה בתוך 90 יום. אחרי זה זה קבוע. ה-org policy בשם <code>storage.uniformBucketLevelAccess</code> אוכף את זה בכל הארגון.</p>
<p><strong>Public access prevention (PAP)</strong> הוא המנעול השני. כשהוא במצב <code>enforced</code>, אף אחד לא יכול לתת גישה ל-<code>allUsers</code> או ל-<code>allAuthenticatedUsers</code>, גם לא בטעות. הגדר את ה-org policy בשם <code>storage.publicAccessPrevention</code>, ואשר חריגות לכל פרויקט לאתרים שבאמת ציבוריים. גם שם עדיף Cloud CDN לפני bucket פרטי.</p>
<blockquote>⚠️ טיפ לפרודקשן: buckets מסוג "Fine-grained" (עם ACLs) שנוצרו לפני שנים הם המקום שבו מסתתרות דליפות: אובייקט אחד עם ACL של <code>allUsers</code> בתוך bucket פרטי. מוצאים אותם עם <code>gcloud storage buckets list --format="table(name,uniform_bucket_level_access,public_access_prevention)"</code>, ואז מדליקים UBLA ו-PAP.</blockquote>
<p>אחר כך החלט איך כל קורא נכנס. ה-workloads והאנשים שלך משתמשים ב-IAM, עם <code>roles/storage.objectViewer</code>, <code>objectCreator</code> או <code>objectUser</code> על ה-bucket, ואף פעם לא <code>storage.admin</code> לאפליקציה. ללקוח אין זהות של Google, ולכן הוא מקבל <strong>signed URL</strong>. זה bearer token: מי שמחזיק בקישור יכול להשתמש בו. הגבל אותו לאובייקט אחד, ל-method אחד ולדקות, לא לימים. חתום עליו עם <code>signBlob</code> דרך ה-service account, שצריך <code>roles/iam.serviceAccountTokenCreator</code> על עצמו, ולא עם key שהורדת.</p>
<p>קיימים גם <strong>HMAC keys</strong>, לכלים תואמי S3 שעובדים עם ה-XML API. התייחס אליהם כמו ל-access keys של AWS: קשור אותם ל-service account ייעודי והחלף אותם מדי פעם.</p>
<p><strong>הצפנה</strong> דלוקה כברירת מחדל, עם מפתחות ש-Google מנהל. עם <strong>CMEK</strong> משתמשים במפתח Cloud KMS באותו location (<code>--default-encryption-key</code>), וה-service agent של Cloud Storage צריך <code>cryptoKeyEncrypterDecrypter</code> על המפתח. עם CSEK שולחים את המפתח בכל בקשה. זה נדיר, וזאת דרך קלה לאבד מידע.</p>
<p>מצד ה<strong>רשת</strong>, מכונות פרטיות מגיעות ל-bucket דרך Private Google Access או Private Service Connect ל-Google APIs. Perimeter של <strong>VPC Service Controls</strong> מונע ממי שמחזיק credentials תקפים להעתיק את המידע שלך ל-bucket בפרויקט אחר.</p>
<p>ה-bucket בטוח. האם הוא יחזיק ביום ההשקה, וכמה הוא יעלה?</p>`
      )
    },
    {
      h: t("Launch day and the first bill", "יום ההשקה והחשבון הראשון"),
      body: t(
`<p>A new bucket starts at about 1,000 writes/s and 5,000 reads/s. It grows by splitting the range of object names between more servers, and splitting takes time. So above that rate, <strong>ramp up gradually and double at most every 20 minutes</strong>. If you jump, you get 429 and 503 errors, which you should retry with exponential backoff. The names matter too. Sequential ones, such as timestamps or <code>000001.jpg</code>, send all the writes to one range. A short hash prefix spreads them.</p>
<p>Every location gives 11 nines of durability, but durability isn't availability. A regional bucket survives the loss of a zone. A dual-region or multi-region bucket keeps serving when a whole region fails, though the objects of the last minutes may not have been copied yet. That gap is your RPO: up to 12 hours by default, 15 minutes with turbo replication.</p>
<p><strong>The bill (as of 2026)</strong> has four parts, and only the first is about size:</p>
<ul>
<li><strong>Storage</strong>, per GiB-month, by class and location type. Dual-region and multi-region cost more than region.</li>
<li><strong>Operations</strong>. Class A is writes, lists and metadata changes, and Class B is reads. For Standard in a region that's $0.005 per 1,000 Class A and $0.0004 per 1,000 Class B. Class A in Archive costs 10× that, $0.05. A lifecycle transition is a Class A operation of the destination class.</li>
<li><strong>Retrieval</strong>, per GiB, for Nearline, Coldline and Archive, plus an <strong>early deletion</strong> charge for the rest of the minimum duration.</li>
<li><strong>Network</strong>, per GiB: internet egress, reads across regions and dual-region replication. Reads by compute in the same region are free.</li>
</ul>
<p>The surprises come from the last three. A lifecycle rule moves millions of tiny files to Archive, and the operations cost more than the storage saved in a year. A public dataset or an image that other sites link to drives internet egress. A VM in <code>us-central1</code> reads a bucket in <code>europe-west1</code> all day. Or a job rewrites the same 50 TB every day, and soft delete keeps 7 days of overwritten copies.</p>
<p>Four signals show these problems before the invoice does:</p>
<table>
<tr><th>Alert on</th><th>Why</th></tr>
<tr><td><code>api/request_count</code> with 429 / 503 response codes</td><td>Hot-spotting or ramping too fast</td></tr>
<tr><td><code>network/sent_bytes_count</code></td><td>Egress spikes are the expensive surprise</td></tr>
<tr><td><code>storage/total_bytes</code> (and soft-deleted bytes) per bucket</td><td>Runaway growth, versioning or soft delete leaks</td></tr>
<tr><td>Admin Activity audit logs on <code>SetIamPolicy</code> and bucket updates</td><td>Someone made a bucket public or disabled protection</td></tr>
</table>
<p>The first one is about speed, the next two about money, and the last one about somebody weakening the protection you set up.</p>`,
`<p>Bucket חדש מתחיל בערך עם 1,000 כתיבות ו-5,000 קריאות בשנייה. הוא גדל ע"י פיצול של טווח השמות בין יותר שרתים, ופיצול לוקח זמן. לכן מעל הקצב הזה <strong>העלה את העומס בהדרגה, והכפל לכל היותר פעם ב-20 דקות</strong>. אם תקפוץ, תקבל שגיאות 429 ו-503, ועליהן צריך לעשות retry עם exponential backoff. גם השמות חשובים. שמות רציפים, כמו timestamps או <code>000001.jpg</code>, שולחים את כל הכתיבות לטווח אחד. Prefix קצר של hash מפזר אותן.</p>
<p>כל location נותן 11 תשיעיות של durability, אבל durability היא לא זמינות. Bucket אזורי שורד אובדן של zone. Bucket מסוג dual-region או multi-region ממשיך לשרת גם כש-region שלם נופל, אבל ייתכן שהאובייקטים של הדקות האחרונות עוד לא הועתקו. הפער הזה הוא ה-RPO שלך: עד 12 שעות כברירת מחדל, ו-15 דקות עם turbo replication.</p>
<p><strong>בחשבון (נכון ל-2026)</strong> יש ארבעה חלקים, ורק הראשון קשור לגודל:</p>
<ul>
<li><strong>אחסון</strong>, לכל GiB בחודש, לפי class וסוג location. Dual-region ו-multi-region יקרים יותר מ-region.</li>
<li><strong>פעולות</strong>. Class A הן כתיבות, listing ושינויי metadata, ו-Class B הן קריאות. ב-Standard בתוך region זה $0.005 לכל 1,000 פעולות Class A ו-$0.0004 לכל 1,000 פעולות Class B. פעולת Class A ב-Archive עולה פי 10, כלומר $0.05. מעבר של lifecycle הוא פעולת Class A של ה-class שאליו עוברים.</li>
<li><strong>שליפה</strong>, לכל GiB, ב-Nearline, ב-Coldline וב-Archive, ובנוסף חיוב על <strong>מחיקה מוקדמת</strong> על מה שנשאר מהזמן המינימלי.</li>
<li><strong>רשת</strong>, לכל GiB: egress לאינטרנט, קריאות בין regions ורפליקציה של dual-region. קריאות מ-compute באותו region הן בחינם.</li>
</ul>
<p>ההפתעות מגיעות משלושת האחרונים. חוק lifecycle מעביר מיליוני קבצים זעירים ל-Archive, והפעולות עולות יותר ממה שנחסך באחסון בשנה. Dataset ציבורי, או תמונה שאתרים אחרים מקשרים אליה, מייצרים egress לאינטרנט. VM ב-<code>us-central1</code> קורא כל היום מ-bucket ב-<code>europe-west1</code>. או ש-job כותב מחדש את אותם 50 TB בכל יום, ו-soft delete שומר 7 ימים של עותקים שנדרסו.</p>
<p>ארבעה סיגנלים מראים את הבעיות האלה לפני שהחשבונית מגיעה:</p>
<table>
<tr><th>להתריע על</th><th>למה</th></tr>
<tr><td><code>api/request_count</code> עם קודי תשובה 429 ו-503</td><td>Hot-spotting או ramp-up מהיר מדי</td></tr>
<tr><td><code>network/sent_bytes_count</code></td><td>קפיצות ב-egress הן ההפתעה היקרה</td></tr>
<tr><td><code>storage/total_bytes</code> (וגם bytes ב-soft delete) לכל bucket</td><td>גדילה שיצאה משליטה, דליפה של versioning או soft delete</td></tr>
<tr><td>Admin Activity audit logs על <code>SetIamPolicy</code> ועל עדכוני bucket</td><td>מישהו הפך bucket לציבורי או כיבה הגנה</td></tr>
</table>
<p>הראשון הוא על מהירות, השניים הבאים על כסף, והאחרון על מישהו שמחליש את ההגנות שהגדרת.</p>`
      )
    },
    {
      h: t("The same bucket in S3 and Azure", "אותו bucket ב-S3 וב-Azure"),
      body: t(
`<p>The ideas carry over well between clouds, and the names don't. As you read the table, look for the two rows where the default behaviour differs, dual-region and soft delete:</p>
<table>
<tr><th>GCS</th><th>AWS S3</th><th>Azure Blob Storage</th><th>Key difference</th></tr>
<tr><td>Dual-region / multi-region bucket</td><td>Cross-Region Replication to a second bucket</td><td>GRS / GZRS on the Storage Account</td><td>GCS: one bucket name in two regions; S3: two buckets and a replication rule</td></tr>
<tr><td>Standard / Nearline / Coldline / Archive</td><td>Standard / Standard-IA / Glacier Instant / Glacier Deep Archive</td><td>Hot / Cool / Cold / Archive</td><td>GCS Archive is online (ms reads); Azure Archive needs hours of rehydration</td></tr>
<tr><td>Autoclass</td><td>Intelligent-Tiering</td><td>Lifecycle on last access time</td><td>Per-object management fee in both GCS and S3</td></tr>
<tr><td>Soft delete (default on)</td><td>Versioning (no soft delete)</td><td>Blob soft delete</td><td>GCS and Azure keep deleted data for a window; S3 needs versioning</td></tr>
<tr><td>UBLA + public access prevention</td><td>Object Ownership enforced + Block Public Access</td><td>Disable shared key + no anonymous access</td><td>Same idea: identity-based only, no public by accident</td></tr>
<tr><td>Bucket Lock</td><td>S3 Object Lock (compliance mode)</td><td>Immutable storage (locked policy)</td><td>WORM for regulators</td></tr>
<tr><td>Signed URL</td><td>Presigned URL</td><td>SAS token (prefer user delegation SAS)</td><td>All are bearer tokens</td></tr>
</table>
<p>On S3, two regions means two buckets and a replication rule, so the application must know both names. In GCS it's one name. And S3 has no soft delete, so without versioning a deleted object is gone.</p>
<p><strong>Migrating from S3</strong> is mostly a mapping exercise. Storage Transfer Service with an S3 source handles listing, parallelism and retries. Bucket policies become IAM bindings (with IAM Conditions for prefixes), presigned URLs become V4 signed URLs, and S3 event notifications become Pub/Sub notifications or Eventarc. Plan a budget for the egress, because AWS bills you for the transfer. <a href="#/lesson/cloud-data-transfer-costs">The hidden bill of data transfer</a> explains how to estimate it.</p>
<p>So here is how to fill in the form for the invoices. The location is the hardest to change, so choose it by asking how much data you may lose if a region fails. The class can wait for real usage, or for Autoclass. Soft delete stays on, versioning gets a cleanup rule, UBLA and PAP are both on, and customers receive signed URLs that live for minutes. Then ramp up gently on launch day.</p>
<p>The next useful step is <a href="#/lesson/cloud-iam-security">identity and permissions in the cloud</a>, because every safe bucket depends on them.</p>`,
`<p>הרעיונות עוברים היטב בין עננים, והשמות לא. כשאתה קורא את הטבלה, חפש את שתי השורות שבהן התנהגות ברירת המחדל שונה, dual-region ו-soft delete:</p>
<table>
<tr><th>GCS</th><th>AWS S3</th><th>Azure Blob Storage</th><th>ההבדל העיקרי</th></tr>
<tr><td>Bucket מסוג dual-region או multi-region</td><td>Cross-Region Replication ל-bucket שני</td><td>GRS או GZRS על ה-Storage Account</td><td>ב-GCS: שם bucket אחד בשני regions; ב-S3: שני buckets ו-replication rule</td></tr>
<tr><td>Standard / Nearline / Coldline / Archive</td><td>Standard / Standard-IA / Glacier Instant / Glacier Deep Archive</td><td>Hot / Cool / Cold / Archive</td><td>Archive של GCS הוא online (קריאות במילישניות); Archive של Azure דורש שעות של rehydration</td></tr>
<tr><td>Autoclass</td><td>Intelligent-Tiering</td><td>Lifecycle לפי last access time</td><td>יש management fee לכל אובייקט גם ב-GCS וגם ב-S3</td></tr>
<tr><td>Soft delete (דלוק כברירת מחדל)</td><td>Versioning (אין soft delete)</td><td>Blob soft delete</td><td>GCS ו-Azure שומרים מידע שנמחק לחלון זמן; ב-S3 צריך versioning</td></tr>
<tr><td>UBLA ו-public access prevention</td><td>Object Ownership enforced ו-Block Public Access</td><td>לכבות shared key ולחסום גישה אנונימית</td><td>אותו רעיון: רק לפי זהות, בלי ציבורי בטעות</td></tr>
<tr><td>Bucket Lock</td><td>S3 Object Lock (compliance mode)</td><td>Immutable storage (policy נעול)</td><td>WORM בשביל רגולטורים</td></tr>
<tr><td>Signed URL</td><td>Presigned URL</td><td>SAS token (עדיף user delegation SAS)</td><td>כולם bearer tokens</td></tr>
</table>
<p>ב-S3 שני regions פירושם שני buckets ו-replication rule, ולכן האפליקציה צריכה להכיר שני שמות. ב-GCS זה שם אחד. וב-S3 אין soft delete, כך שבלי versioning אובייקט שנמחק פשוט איננו.</p>
<p><strong>מעבר מ-S3</strong> הוא בעיקר תרגיל של התאמה. Storage Transfer Service עם מקור S3 מטפל ב-listing, במקביליות וב-retries. Bucket policies הופכים ל-IAM bindings (עם IAM Conditions ל-prefixes), presigned URLs הופכים ל-V4 signed URLs, ו-S3 event notifications הופכים ל-Pub/Sub notifications או ל-Eventarc. תכנן תקציב ל-egress, כי AWS מחייב אותך על ההעברה. השיעור על <a href="#/lesson/cloud-data-transfer-costs">החשבון הנסתר של data transfer</a> מסביר איך להעריך אותו.</p>
<p>אז ככה ממלאים את הטופס של החשבוניות. ה-location הוא הכי קשה לשינוי, ולכן בחר אותו לפי השאלה כמה מידע מותר לך לאבד אם region נופל. ה-class יכול לחכות לשימוש אמיתי, או ל-Autoclass. Soft delete נשאר דלוק, versioning מקבל חוק ניקוי, UBLA ו-PAP דלוקים שניהם, והלקוחות מקבלים signed URLs שחיים דקות. וביום ההשקה מעלים את העומס בעדינות.</p>
<p>הצעד הבא ששווה לעשות הוא <a href="#/lesson/cloud-iam-security">זהויות והרשאות בענן</a>, כי כל bucket בטוח נשען עליהן.</p>`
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
  intro: t(
`<p>It's the second week of the new analytics dashboard, and finance forwards you an alert: BigQuery costs thousands of dollars a day. Nobody added data and nobody added users. The dashboard refreshes every five minutes, and its query starts with <code>SELECT *</code>.</p>
<p>BigQuery has no server to resize, so the usual reflexes don't help. What you control is how much data each query reads. In this lesson we'll see what a query really costs, bring that dashboard from $62.50 a refresh to 18 cents, and add guards so that it can't happen again. By the end you'll be able to estimate a query's price before you run it, load data cheaply, and recover a table that somebody broke.</p>`,
`<p>השבוע השני של ה-dashboard החדש, והכספים מעבירים אליך התראה: BigQuery עולה אלפי דולרים ביום. אף אחד לא הוסיף מידע ואף אחד לא הוסיף משתמשים. ה-dashboard מתרענן כל חמש דקות, וה-query שלו מתחיל ב-<code>SELECT *</code>.</p>
<p>ב-BigQuery אין שרת להקטין, ולכן הרפלקסים הרגילים לא עוזרים. מה שבשליטתך הוא כמה מידע כל query קורא. בשיעור הזה נראה כמה query באמת עולה, נוריד את ה-dashboard הזה מ-$62.50 לרענון ל-18 סנט, ונוסיף הגנות כדי שזה לא יקרה שוב. בסוף תדע להעריך מחיר של query לפני ההרצה, לטעון מידע בזול, ולשחזר טבלה שמישהו קלקל.</p>`
  ),
  analogy: t(
    "BigQuery is a giant library where every book is shelved by column, not by row: all the dates on one shelf, all the prices on another. A question only sends librarians (slots) to the shelves it mentions, and on-demand pricing charges you by how many meters of shelf they walked. SELECT * sends them down every aisle. Partitioning puts each day in its own room so they skip the other 364 rooms; clustering sorts each room by customer so they stop at the right shelf. A dry run is asking at the desk 'how far would they walk?' before you pay for the trip.",
    "BigQuery היא ספרייה ענקית שבה כל ספר מסודר לפי עמודה ולא לפי שורה: כל התאריכים על מדף אחד, כל המחירים על מדף אחר. שאלה שולחת ספרנים (slots) רק למדפים שהיא מזכירה, ובתמחור on-demand משלמים לפי כמה מטרים של מדפים הם הלכו. SELECT * שולח אותם לכל המעברים. Partitioning שם כל יום בחדר משלו, כך שהם מדלגים על 364 החדרים האחרים; clustering ממיין כל חדר לפי לקוח, כך שהם עוצרים במדף הנכון. Dry run זה לשאול בדלפק \"כמה הם יצטרכו ללכת?\" לפני שמשלמים על הסיבוב."
  ),
  sections: [
    {
      h: t("A warehouse without a server", "warehouse בלי שרת"),
      body: t(
`<p>BigQuery keeps storage and compute apart. <strong>Storage</strong> is columnar (a format called Capacitor, on Google's Colossus file system), compressed and replicated. A query that needs three columns reads only those three. <strong>Compute</strong> is measured in <strong>slots</strong>. A slot is a unit of CPU, memory and shuffle, which is the exchange of data between workers. BigQuery splits a query into stages and hands them to many workers, so more slots means more work in parallel. The reasons columnar storage wins for analytics are in <a href="#/lesson/db-olap-columnar">OLAP & Columnar Warehouses</a>.</p>
<p>Your data is arranged in three levels: <strong>project</strong> → <strong>dataset</strong> → <strong>tables</strong>, along with views, materialized views, routines and models. The dataset is where you set the location (such as <code>US</code> or <code>europe-west1</code>), access control and defaults. Think about the location early, because one query can't join datasets in different locations.</p>
<p>It's a good home for the company warehouse, for event and log analytics over TBs to PBs, for ELT with dbt or Dataform, for BI dashboards and BigQuery ML, and for querying data lake files through BigLake.</p>
<p>It's the wrong tool when you need one row in milliseconds. Transactions belong in Cloud SQL, <strong>AlloyDB</strong> or <strong>Spanner</strong>. Millions of key lookups per second belong in <strong>Bigtable</strong>. For sub-second analytics that users see, at high QPS on fresh events, consider ClickHouse or Bigtable.</p>
<p>Back to the alert. If there's no server, what exactly are we paying for?</p>`,
`<p>BigQuery מפריד בין אחסון ל-compute. <strong>האחסון</strong> הוא עמודתי (פורמט בשם Capacitor, על מערכת הקבצים Colossus של Google), דחוס ומשוכפל. Query שצריך שלוש עמודות קורא רק אותן. <strong>ה-compute</strong> נמדד ב-<strong>slots</strong>. Slot הוא יחידה של CPU, זיכרון ו-shuffle, שהוא החלפת מידע בין workers. BigQuery מפצל query לשלבים ומחלק אותם להרבה workers, ולכן יותר slots פירושם יותר עבודה במקביל. למה אחסון עמודתי מנצח ב-analytics מוסבר בשיעור <a href="#/lesson/db-olap-columnar">OLAP ו-warehouses עמודתיים</a>.</p>
<p>המידע מסודר בשלוש רמות: בתוך <strong>project</strong> יש <strong>dataset</strong>, ובתוך ה-dataset יש <strong>טבלאות</strong>, ולצידן views, materialized views, routines ו-models. ב-dataset מגדירים את ה-location (למשל <code>US</code> או <code>europe-west1</code>), את הרשאות הגישה ואת ברירות המחדל. חשוב על ה-location מוקדם, כי query אחד לא יכול לעשות join בין datasets שנמצאים ב-locations שונים.</p>
<p>זה בית טוב ל-warehouse של החברה, ל-analytics של events ו-logs מ-TBs ועד PBs, ל-ELT עם dbt או Dataform, ל-dashboards של BI ול-BigQuery ML, ולתשאול של קבצי data lake דרך BigLake.</p>
<p>זה הכלי הלא נכון כשצריך שורה אחת במילישניות. טרנזקציות שייכות ל-Cloud SQL, ל-<strong>AlloyDB</strong> או ל-<strong>Spanner</strong>. מיליוני חיפושים לפי key בשנייה שייכים ל-<strong>Bigtable</strong>. ל-analytics שהמשתמשים רואים, בפחות משנייה וב-QPS גבוה על events טריים, שקול ClickHouse או Bigtable.</p>
<p>נחזור להתראה. אם אין שרת, על מה בדיוק אנחנו משלמים?</p>`
      )
    },
    {
      h: t("What a query costs, and how to read less", "כמה query עולה, ואיך לקרוא פחות"),
      body: t(
`<p>There are two ways to pay for queries: by the data they read (on-demand), or by the slots they use over time (capacity, sold as "editions"). The first two rows of this table are the ones that matter most:</p>
<table>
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
<p><strong>On-demand</strong> is simple and works well for small teams with irregular use. But the cost follows the bytes, so one bad query can cost hundreds of dollars. With <strong>editions</strong> the cost follows compute time. A steady workload of 500 slots on Enterprise at $0.06 is about $21,900 a month pay-as-you-go. It becomes the better deal once you'd scan more than roughly 3.4 PiB a month on-demand.</p>
<p>Now our dashboard. Its table, <code>events</code>, holds 365 days and 10 TiB in 20 columns of similar width. The dashboard needs 3 columns, for the last 7 days, for one tenant. Watch what each line removes:</p>
<pre>SELECT *  over the whole table            → 10 TiB            → $62.50
3 named columns, no partitioning          → 10 TiB × 3/20     = 1.5 TiB  → $9.38
+ PARTITION BY DATE(ts), last 7 days      → 1.5 TiB × 7/365   ≈ 29.5 GiB → $0.18
+ CLUSTER BY tenant_id (1 of 500 tenants) → block pruning cuts it further (often to a few GiB)

Same dashboard refreshing every 5 minutes (288 runs/day):
  SELECT * version   → 288 × $62.50 ≈ $18,000 per day
  pruned version     → 288 × $0.18  ≈ $52 per day</pre>
<p>Same answer on the screen, about $18,000 a day or about $52. Nothing became faster or smarter. We only stopped reading data that nobody asked for.</p>
<p>Naming the columns is up to whoever writes the query. The other two steps belong to the table. <strong>Partitioning</strong> divides it by ingestion time, by a DATE or TIMESTAMP column, or by a range of integers, and lets BigQuery skip whole partitions. <strong>Clustering</strong> sorts the data inside each partition into blocks and records the minimum and maximum of each block, so a filter on <code>tenant_id</code> skips the blocks that can't match.</p>
<p>You can check the effect before paying, with a <strong>dry run</strong> that reports how many bytes a query would read. For partitions it's exact. For clustered tables it's an upper bound, and the real bill is often lower.</p>
<p>Two traps remain. <code>LIMIT</code> doesn't reduce the bytes on a table that isn't clustered. And one forgotten date filter scans the whole year, unless you set <code>require_partition_filter = TRUE</code>, which makes such a query fail.</p>
<p>Let's build the table that way from the start.</p>`,
`<p>יש שתי דרכים לשלם על queries: לפי המידע שהם קוראים (on-demand), או לפי ה-slots שהם צורכים לאורך זמן (capacity, שנמכר בתור "editions"). שתי השורות הראשונות בטבלה הן החשובות ביותר:</p>
<table>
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
<p><strong>On-demand</strong> הוא פשוט, ומתאים לצוותים קטנים עם שימוש לא סדיר. אבל העלות הולכת אחרי ה-bytes, ולכן query גרוע אחד יכול לעלות מאות דולרים. ב-<strong>editions</strong> העלות הולכת אחרי זמן ה-compute. עומס קבוע של 500 slots ב-Enterprise, במחיר $0.06, עולה בערך $21,900 בחודש ב-pay-as-you-go. הוא נהיה משתלם יותר כשב-on-demand היית סורק מעל 3.4 PiB בחודש, בערך.</p>
<p>עכשיו ה-dashboard שלנו. הטבלה שלו, <code>events</code>, מחזיקה 365 ימים ו-10 TiB ב-20 עמודות ברוחב דומה. ה-dashboard צריך 3 עמודות, של 7 הימים האחרונים, ל-tenant אחד. שים לב מה כל שורה מורידה:</p>
<pre>SELECT *  over the whole table            → 10 TiB            → $62.50
3 named columns, no partitioning          → 10 TiB × 3/20     = 1.5 TiB  → $9.38
+ PARTITION BY DATE(ts), last 7 days      → 1.5 TiB × 7/365   ≈ 29.5 GiB → $0.18
+ CLUSTER BY tenant_id (1 of 500 tenants) → block pruning cuts it further (often to a few GiB)

Same dashboard refreshing every 5 minutes (288 runs/day):
  SELECT * version   → 288 × $62.50 ≈ $18,000 per day
  pruned version     → 288 × $0.18  ≈ $52 per day</pre>
<p>אותה תשובה על המסך, בערך $18,000 ביום או בערך $52. שום דבר לא נהיה מהיר או חכם יותר. רק הפסקנו לקרוא מידע שאף אחד לא ביקש.</p>
<p>לבחור עמודות זה התפקיד של מי שכותב את ה-query. שני הצעדים האחרים שייכים לטבלה. <strong>Partitioning</strong> מחלק אותה לפי זמן הכניסה, לפי עמודת DATE או TIMESTAMP, או לפי טווח של מספרים שלמים, ומאפשר ל-BigQuery לדלג על partitions שלמים. <strong>Clustering</strong> ממיין את המידע בתוך כל partition לבלוקים ורושם את המינימום והמקסימום של כל בלוק, כך שסינון על <code>tenant_id</code> מדלג על בלוקים שלא יכולים להתאים.</p>
<p>את ההשפעה אפשר לבדוק לפני שמשלמים, עם <strong>dry run</strong> שמדווח כמה bytes ה-query יקרא. ל-partitions המספר מדויק. לטבלאות עם clustering הוא חסם עליון, והחשבון האמיתי לרוב נמוך יותר.</p>
<p>נשארו שתי מלכודות. <code>LIMIT</code> לא מקטין את ה-bytes בטבלה בלי clustering. ופילטר תאריך אחד ששכחו סורק את כל השנה, אלא אם הגדרת <code>require_partition_filter = TRUE</code>, שגורם ל-query כזה להיכשל.</p>
<p>נבנה את הטבלה ככה מההתחלה.</p>`
      )
    },
    {
      h: t("A table that defends itself", "טבלה שמגינה על עצמה"),
      body: t(
`<p>The first sample goes from an empty dataset to a guarded query. Look at the <code>OPTIONS</code> line, and at the two commands at the end:</p>
<pre># dataset in the EU, tables expire after 400 days by default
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
<p>The table refuses queries without a date filter, and rows disappear after 400 days. The dry run says 31,672,348,672 bytes, about 29.5 GiB, and that's the 18 cents from our calculation. The last command adds a hard cap: if the estimate is above 50 GB, the query fails and costs nothing.</p>
<p>If you already have a costly project, start from the other side and ask who is spending. <code>INFORMATION_SCHEMA.JOBS</code> records every query, so this one returns the 20 most expensive of the week:</p>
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
<p>In most projects a few lines at the top explain most of the bill. Our dashboard would be there again and again, with the same <code>query_start</code>.</p>
<p>The same table in Terraform, so that the guards go through code review:</p>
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
<p>And when an application runs queries that users write, it should do both checks by itself, first the estimate and then the cap:</p>
<pre># Python: always dry-run and cap user-supplied queries
from google.cloud import bigquery
client = bigquery.Client()
dry = client.query(sql, job_config=bigquery.QueryJobConfig(dry_run=True, use_query_cache=False))
print(f"would scan {dry.total_bytes_processed / 2**30:.1f} GiB")
rows = client.query(sql, job_config=bigquery.QueryJobConfig(
           maximum_bytes_billed=50 * 2**30)).result()</pre>
<p>The data also has to get in, and the ways differ mostly in price and delay:</p>
<ul>
<li><strong>Batch load jobs</strong> are free. They load files from GCS and fit hourly or daily data.</li>
<li><strong>Storage Write API</strong> streams rows that you can query within seconds. It's cheaper than the old API, and gives exactly-once with committed streams and offsets.</li>
<li><strong>Pub/Sub BigQuery subscriptions</strong> need no code at all.</li>
<li>The legacy <code>insertAll</code> API still exists. Avoid it in new code.</li>
</ul>
<p>Two features help a dashboard that asks the same thing all day. <strong>Materialized views</strong> keep aggregates up to date incrementally, and the optimizer rewrites queries to use them. <strong>BI Engine</strong> is an in-memory reservation that speeds up dashboard queries.</p>
<p>Now the bill is under control. The next request will be about who may see what.</p>`,
`<p>הדוגמה הראשונה הולכת מ-dataset ריק ועד query מוגן. הסתכל על שורת ה-<code>OPTIONS</code>, ועל שתי הפקודות בסוף:</p>
<pre># dataset in the EU, tables expire after 400 days by default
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
<p>הטבלה מסרבת ל-queries בלי פילטר תאריך, והשורות נמחקות אחרי 400 יום. ה-dry run אומר 31,672,348,672 bytes, בערך 29.5 GiB, ואלה 18 הסנט מהחישוב שלנו. הפקודה האחרונה מוסיפה תקרה קשיחה: אם ההערכה מעל 50 GB, ה-query נכשל ולא עולה כלום.</p>
<p>אם כבר יש לך פרויקט יקר, התחל מהצד השני ושאל מי מוציא. <code>INFORMATION_SCHEMA.JOBS</code> רושם כל query, ולכן ה-query הזה מחזיר את 20 היקרים של השבוע:</p>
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
<p>ברוב הפרויקטים כמה שורות למעלה מסבירות את רוב החשבון. ה-dashboard שלנו היה מופיע שם שוב ושוב, עם אותו <code>query_start</code>.</p>
<p>אותה טבלה ב-Terraform, כדי שההגנות יעברו code review:</p>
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
<p>וכשאפליקציה מריצה queries שמשתמשים כותבים, היא צריכה לעשות את שתי הבדיקות בעצמה, קודם ההערכה ואז התקרה:</p>
<pre># Python: always dry-run and cap user-supplied queries
from google.cloud import bigquery
client = bigquery.Client()
dry = client.query(sql, job_config=bigquery.QueryJobConfig(dry_run=True, use_query_cache=False))
print(f"would scan {dry.total_bytes_processed / 2**30:.1f} GiB")
rows = client.query(sql, job_config=bigquery.QueryJobConfig(
           maximum_bytes_billed=50 * 2**30)).result()</pre>
<p>המידע גם צריך להיכנס, והדרכים נבדלות בעיקר במחיר ובהשהיה:</p>
<ul>
<li><strong>Batch load jobs</strong> הם בחינם. הם טוענים קבצים מ-GCS ומתאימים למידע שעתי או יומי.</li>
<li><strong>Storage Write API</strong> מזרים שורות שאפשר לתשאל תוך שניות. הוא זול מה-API הישן, ונותן exactly-once עם committed streams ו-offsets.</li>
<li><strong>BigQuery subscriptions של Pub/Sub</strong> לא דורשים קוד בכלל.</li>
<li>ה-API הישן <code>insertAll</code> עדיין קיים. הימנע ממנו בקוד חדש.</li>
</ul>
<p>שני פיצ'רים עוזרים ל-dashboard ששואל את אותו הדבר כל היום. <strong>Materialized views</strong> מעדכנים aggregates באופן הדרגתי, וה-optimizer משכתב queries כדי להשתמש בהם. <strong>BI Engine</strong> הוא reservation בזיכרון שמאיץ queries של dashboards.</p>
<p>עכשיו החשבון בשליטה. הבקשה הבאה תהיה על מי רשאי לראות מה.</p>`
      )
    },
    {
      h: t("Who sees which rows, and how to undo a mistake", "מי רואה אילו שורות, ואיך מבטלים טעות"),
      body: t(
`<p>Two IAM roles are needed for one query, on purpose. <code>roles/bigquery.jobUser</code> is given on the project that <em>runs and pays for</em> queries, and <code>roles/bigquery.dataViewer</code> on the <em>dataset</em> (or table) that holds the data. Separating them lets a team pay for its own queries while it reads shared data.</p>
<p>Often a team should see only part of the data. An <strong>authorized view</strong> is the classic way: analysts get a view in dataset B that reads the raw dataset A, with no access to A itself. The view can filter, aggregate or remove identifying details. An authorized dataset does the same for all the views in it.</p>
<p>You can also put the rule on the table. <strong>Row-level security</strong> filters rows by who is asking: <code>CREATE ROW ACCESS POLICY eu_only ON analytics.orders GRANT TO ("group:eu-analysts@example.com") FILTER USING (region = "EU")</code>. <strong>Column-level security</strong> puts policy tags on sensitive columns such as an email or a card number. Only principals with the Fine-Grained Reader role see them, and <strong>dynamic data masking</strong> can show everyone else a hash or null.</p>
<blockquote>⚠️ Production tip: a dry run against a table with row-level security returns 0 bytes, by design (to avoid side channels), so cost guards based on dry runs miss those tables. Rely on maximum bytes billed and custom quotas too.</blockquote>
<p>Outside the tables, a <strong>VPC Service Controls</strong> perimeter around BigQuery and GCS stops <code>bq extract</code> or <code>CREATE TABLE ... AS</code> into a project outside it. CMEK with Cloud KMS is available per dataset or table.</p>
<p>Data can also stay where it is. External tables read GCS, Drive or Bigtable in place. <strong>BigLake</strong> tables add fine-grained security and caching over Parquet or Iceberg in GCS (and with Omni, in S3 or Azure). They use a connection's service account, so users never need access to the bucket.</p>
<p>Sooner or later somebody with full permission runs a bad <code>UPDATE</code>. <strong>Time travel</strong> keeps changed and deleted data for 2-7 days (7 by default, set per dataset), and you read it with <code>FOR SYSTEM_TIME AS OF</code>. This statement replaces the table with its own version from half an hour ago:</p>
<pre>-- undo a bad UPDATE from 30 minutes ago
CREATE OR REPLACE TABLE analytics.orders AS
SELECT * FROM analytics.orders
  FOR SYSTEM_TIME AS OF TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 MINUTE);</pre>
<p>A dropped table can be restored in the same window. After it, <strong>fail-safe</strong> keeps the data 7 more days, but only for emergency recovery, and you can't query or configure it. If you chose physical storage billing, you pay for the bytes of both.</p>
<p>The data is safe and shared correctly. What happens as usage grows?</p>`,
`<p>ל-query אחד צריך שני IAM roles, וזה בכוונה. את <code>roles/bigquery.jobUser</code> נותנים על הפרויקט ש<em>מריץ ומשלם</em> על ה-queries, ואת <code>roles/bigquery.dataViewer</code> על ה-<em>dataset</em> (או הטבלה) שמחזיק את המידע. ההפרדה מאפשרת לצוות לשלם על ה-queries שלו בזמן שהוא קורא מידע משותף.</p>
<p>לא פעם צוות צריך לראות רק חלק מהמידע. <strong>Authorized view</strong> היא הדרך הקלאסית: האנליסטים מקבלים view ב-dataset B שקורא את המידע הגולמי ב-dataset A, בלי גישה ל-A עצמו. ה-view יכול לסנן, לסכם או להסיר פרטים מזהים. Authorized dataset עושה את אותו הדבר לכל ה-views שבתוכו.</p>
<p>אפשר גם לשים את הכלל על הטבלה עצמה. <strong>Row-level security</strong> מסנן שורות לפי מי ששואל: <code>CREATE ROW ACCESS POLICY eu_only ON analytics.orders GRANT TO ("group:eu-analysts@example.com") FILTER USING (region = "EU")</code>. <strong>Column-level security</strong> שם policy tags על עמודות רגישות כמו מייל או מספר כרטיס. רק מי שיש לו את ה-role בשם Fine-Grained Reader רואה אותן, ו-<strong>dynamic data masking</strong> יכול להראות לכל השאר hash או null.</p>
<blockquote>⚠️ טיפ לפרודקשן: dry run על טבלה עם row-level security מחזיר 0 bytes, בכוונה (כדי למנוע side channels), אז הגנות עלות שמבוססות על dry run מפספסות את הטבלאות האלה. תסמוך גם על maximum bytes billed ועל custom quotas.</blockquote>
<p>מחוץ לטבלאות, perimeter של <strong>VPC Service Controls</strong> סביב BigQuery ו-GCS עוצר <code>bq extract</code> או <code>CREATE TABLE ... AS</code> לפרויקט שמחוץ לו. CMEK עם Cloud KMS זמין לכל dataset או טבלה.</p>
<p>המידע יכול גם להישאר במקומו. External tables קוראות את GCS, את Drive או את Bigtable בלי להעתיק. טבלאות <strong>BigLake</strong> מוסיפות אבטחה מדויקת ו-caching מעל Parquet או Iceberg ב-GCS (ועם Omni, גם ב-S3 או ב-Azure). הן עובדות עם ה-service account של connection, ולכן המשתמשים אף פעם לא צריכים גישה ל-bucket.</p>
<p>במוקדם או במאוחר מישהו עם הרשאה מלאה יריץ <code>UPDATE</code> גרוע. <strong>Time travel</strong> שומר מידע שהשתנה או נמחק בין יומיים ל-7 ימים (7 כברירת מחדל, מוגדר לכל dataset), וקוראים אותו עם <code>FOR SYSTEM_TIME AS OF</code>. הפקודה הזאת מחליפה את הטבלה בגרסה שלה מלפני חצי שעה:</p>
<pre>-- undo a bad UPDATE from 30 minutes ago
CREATE OR REPLACE TABLE analytics.orders AS
SELECT * FROM analytics.orders
  FOR SYSTEM_TIME AS OF TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 MINUTE);</pre>
<p>באותו חלון אפשר לשחזר גם טבלה שנמחקה. אחריו <strong>fail-safe</strong> שומר את המידע עוד 7 ימים, אבל רק לשחזור חירום, ואי אפשר לתשאל או להגדיר אותו. אם בחרת בחיוב לפי אחסון פיזי, אתה משלם על ה-bytes של שניהם.</p>
<p>המידע בטוח ומשותף נכון. מה קורה כשהשימוש גדל?</p>`
      )
    },
    {
      h: t("Keeping the bill flat while usage grows", "לשמור על החשבון כשהשימוש גדל"),
      body: t(
`<p>On-demand projects share a large pool, up to about 2,000 concurrent slots per project, with bursts. Editions reservations give you a baseline plus an autoscaling maximum, which you assign to projects or folders. When a query is slow, it's tempting to add slots. Usually the query does too much work: a JOIN on a skewed key that causes a huge shuffle, or <code>ORDER BY</code> without <code>LIMIT</code> on billions of rows. The execution graph in the console shows which stage is slow.</p>
<p>On reliability there's one misunderstanding to avoid. Data is replicated across zones in its region, but even a multi-region dataset (<code>US</code>, <code>EU</code>) lives in one region of that location. It isn't cross-region DR by itself. For failover between regions use <strong>managed disaster recovery</strong> (Enterprise Plus) or cross-region dataset replicas, or copy datasets on a schedule.</p>
<p>For cost, these are the controls, ordered by how much they usually save:</p>
<ol>
<li>Partition and cluster big tables, and set <code>require_partition_filter</code> on anything over a few TB.</li>
<li>Set <strong>custom quotas</strong>, "query usage per day" per project and per user, so that a runaway script stops at, for example, 10 TiB a day.</li>
<li>Put <code>maximum_bytes_billed</code> in every scheduled query, BI connection and application.</li>
<li>Aggregate dashboard data in advance, with materialized views or dbt marts, and let BI Engine and the result cache absorb the refreshes.</li>
<li>Move steady heavy workloads to editions and leave ad-hoc work on-demand, or put the two in separate projects.</li>
<li>Set expiration on staging and raw data. Long-term storage halves the price of the rest automatically.</li>
</ol>
<p>Our dashboard broke the first four. Three more stories end with the same kind of bill: a Looker or Data Studio dashboard with no partition filter, the legacy streaming API with many tiny rows (each counts as at least 1 KB), and a reservation with a high autoscaling maximum that climbs to 1,000 slots for one badly written query.</p>
<p>To notice such things in a day and not at the end of the month, watch these:</p>
<table>
<tr><th>Watch</th><th>Where</th></tr>
<tr><td>Bytes billed per day, per user and per project</td><td><code>INFORMATION_SCHEMA.JOBS</code>, billing export to BigQuery, budget alerts</td></tr>
<tr><td>Slot usage vs reservation and autoscale max</td><td><code>INFORMATION_SCHEMA.JOBS_TIMELINE</code>, admin resource charts</td></tr>
<tr><td>Queries without partition pruning</td><td>JOBS where <code>total_bytes_processed</code> ≈ table size</td></tr>
<tr><td>Failed jobs, quota errors (<code>quotaExceeded</code>, <code>rateLimitExceeded</code>)</td><td>Cloud Monitoring and audit logs</td></tr>
<tr><td>Storage growth and time-travel bytes</td><td><code>INFORMATION_SCHEMA.TABLE_STORAGE</code></td></tr>
</table>
<p>The first row alone would have caught our dashboard on its first day. How does all this compare with the warehouse you may already know?</p>`,
`<p>פרויקטים ב-on-demand חולקים pool גדול, עד בערך 2,000 slots במקביל לפרויקט, עם bursts. Reservations של editions נותנים baseline ועוד מקסימום ל-autoscaling, ומשייכים אותם לפרויקטים או ל-folders. כש-query איטי, מפתה להוסיף slots. בדרך כלל ה-query פשוט עושה יותר מדי עבודה: JOIN על key לא מאוזן שגורם ל-shuffle ענק, או <code>ORDER BY</code> בלי <code>LIMIT</code> על מיליארדי שורות. ה-execution graph ב-console מראה איזה שלב איטי.</p>
<p>באמינות יש אי-הבנה אחת שכדאי למנוע. המידע משוכפל בין zones בתוך ה-region שלו, אבל גם dataset מסוג multi-region (<code>US</code>, <code>EU</code>) יושב ב-region אחד מתוך ה-location. זה לא DR בין regions בפני עצמו. ל-failover בין regions השתמש ב-<strong>managed disaster recovery</strong> (ב-Enterprise Plus) או ב-cross-region dataset replicas, או העתק datasets לפי לוח זמנים.</p>
<p>לעלות, אלה הבקרות, מסודרות לפי כמה הן בדרך כלל חוסכות:</p>
<ol>
<li>לעשות partition ו-cluster לטבלאות גדולות, ולהגדיר <code>require_partition_filter</code> על כל מה שמעל כמה TB.</li>
<li>להגדיר <strong>custom quotas</strong>, כלומר "query usage per day" לכל פרויקט ולכל משתמש, כדי שסקריפט שיצא משליטה ייעצר למשל ב-10 TiB ביום.</li>
<li>לשים <code>maximum_bytes_billed</code> בכל scheduled query, חיבור BI ואפליקציה.</li>
<li>לסכם מראש את המידע של ה-dashboards, עם materialized views או dbt marts, ולתת ל-BI Engine ול-result cache לספוג את הרענונים.</li>
<li>להעביר עומסים כבדים וקבועים ל-editions ולהשאיר עבודה ad-hoc ב-on-demand, או לשים אותם בפרויקטים נפרדים.</li>
<li>להגדיר תפוגה ל-staging ולמידע גולמי. אחסון long-term מוזיל את השאר בחצי באופן אוטומטי.</li>
</ol>
<p>ה-dashboard שלנו הפר את ארבע הראשונות. עוד שלושה סיפורים נגמרים באותו סוג של חשבון: dashboard של Looker או Data Studio בלי פילטר על ה-partition, ה-streaming API הישן עם הרבה שורות זעירות (כל אחת נספרת כלפחות 1 KB), ו-reservation עם מקסימום autoscaling גבוה שמטפס ל-1,000 slots בגלל query אחד כתוב רע.</p>
<p>כדי לשים לב לדברים כאלה תוך יום ולא בסוף החודש, עקוב אחרי אלה:</p>
<table>
<tr><th>מה לנטר</th><th>איפה</th></tr>
<tr><td>Bytes billed ליום, לכל משתמש ולכל פרויקט</td><td><code>INFORMATION_SCHEMA.JOBS</code>, billing export ל-BigQuery, budget alerts</td></tr>
<tr><td>שימוש ב-slots מול ה-reservation והמקסימום של ה-autoscale</td><td><code>INFORMATION_SCHEMA.JOBS_TIMELINE</code>, הגרפים של admin resource</td></tr>
<tr><td>Queries בלי partition pruning</td><td>ב-JOBS, כש-<code>total_bytes_processed</code> קרוב לגודל הטבלה</td></tr>
<tr><td>Jobs שנכשלו, שגיאות quota (<code>quotaExceeded</code>, <code>rateLimitExceeded</code>)</td><td>Cloud Monitoring ו-audit logs</td></tr>
<tr><td>גדילת האחסון וה-bytes של time travel</td><td><code>INFORMATION_SCHEMA.TABLE_STORAGE</code></td></tr>
</table>
<p>השורה הראשונה לבדה הייתה תופסת את ה-dashboard שלנו כבר ביום הראשון. איך כל זה נראה מול ה-warehouse שאולי אתה כבר מכיר?</p>`
      )
    },
    {
      h: t("Coming from Redshift, Snowflake or Athena", "אם אתה מגיע מ-Redshift, מ-Snowflake או מ-Athena"),
      body: t(
`<p>Other clouds split the same job differently. In the table, compare who manages the storage and who sizes the cluster:</p>
<table>
<tr><th>BigQuery</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>On-demand (per TiB scanned)</td><td>Athena (per TB scanned over S3)</td><td>Synapse serverless SQL pool (per TB processed)</td><td>BigQuery also manages the storage; Athena and Synapse serverless query your lake files</td></tr>
<tr><td>Editions (slots, autoscaling)</td><td>Redshift Serverless (RPU-hours) or provisioned RA3</td><td>Fabric Warehouse (capacity units) / Synapse dedicated pools</td><td>BigQuery has no cluster to size or pause</td></tr>
<tr><td>Partitioning + clustering</td><td>Redshift sort keys and dist keys</td><td>Fabric / Synapse distribution and partitioning</td><td>No distribution key in BigQuery: the shuffle is managed</td></tr>
<tr><td>BigLake / external tables</td><td>Redshift Spectrum, Lake Formation</td><td>OneLake shortcuts</td><td>Governance over open formats (Iceberg, Parquet)</td></tr>
<tr><td>Time travel 2-7 days + fail-safe 7 days</td><td>Redshift snapshots</td><td>Fabric Warehouse time travel</td><td>Snowflake has the same two-tier idea (Time Travel + Fail-safe)</td></tr>
</table>
<p>In short, BigQuery combines the pay-per-scan model of Athena with managed storage, and gives you no cluster to size or pause.</p>
<p><strong>Migrating from Redshift or Snowflake</strong> has tools: BigQuery Migration Service translates the SQL and the Data Transfer Service copies the data. The habits take more work. Stop thinking about DISTKEY, because the shuffle is managed. Replace SORTKEY with partition and cluster columns, and "a warehouse per team" with reservations and assignments per project. Set custom quotas before the first analyst gets access, because on-demand billing punishes habits that were free on a cluster of fixed size.</p>
<p>That's also what happened to our dashboard. <code>SELECT *</code> on a cluster you already pay for costs nothing extra. Here it read 10 TiB, 288 times a day. The fix was to name the columns, filter the partition, cluster by tenant, and cap whatever remains. If you remember one habit, make it the dry run.</p>
<p>Next, <a href="#/lesson/db-partitioning">Table Partitioning</a> explains how to choose the partition key, and <a href="#/lesson/cloud-finops">FinOps</a> shows how to follow a cloud bill to its cause.</p>`,
`<p>עננים אחרים מחלקים את אותה עבודה אחרת. בטבלה, השווה מי מנהל את האחסון ומי קובע את גודל ה-cluster:</p>
<table>
<tr><th>BigQuery</th><th>AWS</th><th>Azure</th><th>ההבדל העיקרי</th></tr>
<tr><td>On-demand (לפי TiB שנסרק)</td><td>Athena (לפי TB שנסרק מעל S3)</td><td>Synapse serverless SQL pool (לפי TB שעובד)</td><td>BigQuery מנהל גם את האחסון; Athena ו-Synapse serverless מתשאלים את קבצי ה-lake שלך</td></tr>
<tr><td>Editions (slots, autoscaling)</td><td>Redshift Serverless (RPU-hours) או RA3 שמקצים מראש</td><td>Fabric Warehouse (capacity units) או Synapse dedicated pools</td><td>ב-BigQuery אין cluster לתכנן או להשהות</td></tr>
<tr><td>Partitioning ו-clustering</td><td>Sort keys ו-dist keys ב-Redshift</td><td>Distribution ו-partitioning ב-Fabric או ב-Synapse</td><td>ב-BigQuery אין distribution key: ה-shuffle מנוהל</td></tr>
<tr><td>BigLake ו-external tables</td><td>Redshift Spectrum, Lake Formation</td><td>OneLake shortcuts</td><td>Governance מעל פורמטים פתוחים (Iceberg, Parquet)</td></tr>
<tr><td>Time travel של 2-7 ימים ועוד fail-safe של 7 ימים</td><td>Snapshots של Redshift</td><td>Time travel של Fabric Warehouse</td><td>ב-Snowflake יש אותו רעיון דו-שכבתי (Time Travel ו-Fail-safe)</td></tr>
</table>
<p>בקיצור, BigQuery משלב את מודל התשלום לפי סריקה של Athena עם אחסון מנוהל, ולא משאיר לך cluster לתכנן או להשהות.</p>
<p><strong>למעבר מ-Redshift או מ-Snowflake</strong> יש כלים: BigQuery Migration Service מתרגם את ה-SQL, ו-Data Transfer Service מעתיק את המידע. ההרגלים דורשים יותר עבודה. הפסק לחשוב על DISTKEY, כי ה-shuffle מנוהל. החלף את SORTKEY בעמודות של partition ו-cluster, ואת "warehouse לכל צוות" ב-reservations וב-assignments לכל פרויקט. הגדר custom quotas לפני שהאנליסט הראשון מקבל גישה, כי חיוב on-demand מעניש הרגלים שהיו בחינם על cluster בגודל קבוע.</p>
<p>זה גם מה שקרה ל-dashboard שלנו. <code>SELECT *</code> על cluster שכבר משלמים עליו לא מוסיף עלות. כאן הוא קרא 10 TiB, ו-288 פעמים ביום. התיקון היה לבחור עמודות, לסנן לפי partition, לעשות cluster לפי tenant, ולשים תקרה על מה שנשאר. אם תזכור הרגל אחד, שיהיה ה-dry run.</p>
<p>להמשך, השיעור על <a href="#/lesson/db-partitioning">partitioning של טבלאות</a> מסביר איך בוחרים את ה-partition key, והשיעור על <a href="#/lesson/cloud-finops">FinOps</a> מראה איך עוקבים אחרי חשבון ענן עד הסיבה.</p>`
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
