window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// Cloud track, part 2: managed eventing, managed Kubernetes compared, cloud AI platforms, Well-Architected reviews.

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "cloud-event-services",
  track: "cloud",
  order: 30,
  icon: "📨",
  level: 2,
  minutes: 17,
  title: { en: "Cloud Eventing Services: SQS, SNS, EventBridge, Service Bus, Event Grid, Pub/Sub", he: "שירותי Eventing בענן: SQS, SNS, EventBridge, Service Bus, Event Grid, Pub/Sub" },
  tldr: {
    en: "Every cloud sells four shapes — queue, topic, stream, event bus — under confusing names. Pick by the question 'who consumes, how many times, in what order, and do I need replay?', then design for at-least-once: idempotent consumers, a DLQ on everything, and timeouts that match your processing time.",
    he: "כל ענן מוכר ארבע צורות — queue, topic, stream, event bus — תחת שמות מבלבלים. בוחרים לפי השאלה 'מי צורך, כמה פעמים, באיזה סדר, והאם צריך replay?', ואז מתכננים ל-at-least-once: consumers אידמפוטנטיים, DLQ על כל דבר, ו-timeouts שמתאימים לזמן העיבוד."
  },
  intro: {
    en: `<p>An order is placed, and five services need to know about it: billing, email, analytics, the warehouse and fraud detection. In the design meeting somebody says SQS, somebody else says EventBridge, and a third person asks why not Kinesis. On Azure the same meeting has Service Bus, Event Grid and Event Hubs.</p>
<p>The names are confusing, but behind them there are only four shapes. In this lesson we'll map every service to its shape, learn the settings that decide whether you'll be woken up at night, and finish with a table that answers the question in the meeting. By the end you'll be able to choose a service, and to explain what happens to a message when its consumer fails.</p>`,
    he: `<p>מישהו ביצע הזמנה, וחמישה שירותים צריכים לדעת על זה: billing, מיילים, analytics, המחסן וזיהוי הונאות. בפגישת התכנון אחד אומר SQS, אחר אומר EventBridge, ושלישי שואל למה לא Kinesis. ב-Azure באותה פגישה מדברים על Service Bus, על Event Grid ועל Event Hubs.</p>
<p>השמות מבלבלים, אבל מאחוריהם יש רק ארבע צורות. בשיעור הזה נמפה כל שירות לצורה שלו, נלמד את ההגדרות שקובעות אם יעירו אותך בלילה, ונסיים בטבלה שעונה על השאלה מהפגישה. בסוף תדע לבחור שירות, ולהסביר מה קורה להודעה כשה-consumer שלה נכשל.</p>`
  },
  analogy: {
    en: "A queue is the deli ticket machine: each ticket is served by exactly one clerk. A topic is the PA system: everyone subscribed hears every announcement. A stream is the CCTV recording: anyone can rewind and watch from any point. An event bus is the building's mail room: it reads the envelope and routes each letter to whichever departments asked for that kind of mail.",
    he: "Queue זה מכונת המספרים בדלפק: כל מספר מקבל שירות מפקיד אחד בדיוק. Topic זה מערכת הכריזה: כל מי שמחובר שומע כל הודעה. Stream זה הקלטת מצלמות האבטחה: כל אחד יכול להריץ אחורה ולצפות מכל נקודה. Event bus זה חדר הדואר של הבניין: הוא קורא את המעטפה ומנתב כל מכתב למחלקות שביקשו סוג כזה של דואר."
  },
  sections: [
    {
      h: { en: "Four shapes, many names", he: "ארבע צורות, הרבה שמות" },
      body: {
        en: `<p>The theory of queue, pub/sub and log is covered in <code>arch-brokers</code> (<a href="#/lesson/arch-brokers">read it here</a>). This is the map of the managed services, the things you actually click in the console. Start from the last column, find your situation, and then look for the name in your cloud:</p>
<table>
<tr><th>Shape</th><th>AWS</th><th>Azure</th><th>GCP</th><th>Use when</th></tr>
<tr><td>Queue (work distribution, 1 consumer per msg)</td><td>SQS (Standard / FIFO)</td><td>Service Bus queues (Storage Queues for the cheap/simple case)</td><td>Pub/Sub with one pull subscription (Cloud Tasks for HTTP task dispatch)</td><td>Background jobs, buffering spikes, decoupling a slow worker</td></tr>
<tr><td>Topic (fan-out, every subscriber gets a copy)</td><td>SNS (Standard / FIFO)</td><td>Service Bus topics + subscriptions</td><td>Pub/Sub topic + N subscriptions</td><td>"Order placed" must reach billing, email and analytics independently</td></tr>
<tr><td>Stream (ordered, retained, replayable log)</td><td>Kinesis Data Streams (or MSK = managed Kafka)</td><td>Event Hubs (Kafka-compatible endpoint)</td><td>Pub/Sub with seek, or Managed Service for Apache Kafka</td><td>Clickstream, telemetry, CDC, many readers at their own pace</td></tr>
<tr><td>Event bus (content-based routing of discrete events)</td><td>EventBridge</td><td>Event Grid</td><td>Eventarc</td><td>React to cloud/SaaS events, route by event content, cross-account integration</td></tr>
</table>
<p>Almost all of them give the same delivery guarantee, <strong>at-least-once</strong>. So duplicates will happen, for example when a consumer finishes the work and crashes before the ack. The "exactly-once" features (SQS FIFO dedup, Pub/Sub exactly-once, Service Bus duplicate detection) make this rarer. They don't free you from writing idempotent consumers once the side effects leave the broker: a DB write, an email, a payment.</p>
<blockquote>💡 Real world: the most common production architecture on AWS is still the boring one. An SNS topic fans out to one SQS queue per consuming service, and each queue has its own DLQ. Every team scales, pauses and replays its own queue without touching anyone else.</blockquote>
<p>Since that pair is so common, let's look at it closely.</p>`,
        he: `<p>את התאוריה של queue, pub/sub ו-log מכסה <code>arch-brokers</code> (<a href="#/lesson/arch-brokers">לשיעור</a>). זאת המפה של השירותים המנוהלים, מה שבאמת לוחצים עליו ב-console. התחל מהעמודה האחרונה, מצא את המצב שלך, ואז חפש את השם בענן שלך:</p>
<table>
<tr><th>צורה</th><th>AWS</th><th>Azure</th><th>GCP</th><th>מתי</th></tr>
<tr><td>Queue (חלוקת עבודה, consumer אחד להודעה)</td><td>SQS (Standard / FIFO)</td><td>Service Bus queues (ו-Storage Queues למקרה הזול והפשוט)</td><td>Pub/Sub עם pull subscription אחד (Cloud Tasks ל-dispatch של משימות HTTP)</td><td>Background jobs, ספיגת קפיצות עומס, ניתוק worker איטי</td></tr>
<tr><td>Topic (fan-out, כל subscriber מקבל עותק)</td><td>SNS (Standard / FIFO)</td><td>Service Bus topics + subscriptions</td><td>Pub/Sub topic + N subscriptions</td><td>"הזמנה בוצעה" צריך להגיע ל-billing, למיילים ול-analytics בנפרד</td></tr>
<tr><td>Stream (log מסודר, נשמר, אפשר replay)</td><td>Kinesis Data Streams (או MSK = Kafka מנוהל)</td><td>Event Hubs (עם endpoint תואם Kafka)</td><td>Pub/Sub עם seek, או Managed Service for Apache Kafka</td><td>Clickstream, טלמטריה, CDC, הרבה קוראים כל אחד בקצב שלו</td></tr>
<tr><td>Event bus (ניתוב לפי תוכן של events בודדים)</td><td>EventBridge</td><td>Event Grid</td><td>Eventarc</td><td>תגובה ל-events של הענן או של SaaS, ניתוב לפי תוכן ה-event, אינטגרציה בין accounts</td></tr>
</table>
<p>כמעט כולם נותנים אותה הבטחת מסירה, <strong>at-least-once</strong>. לכן כפילויות יקרו, למשל כש-consumer מסיים את העבודה וקורס לפני ה-ack. יכולות ה-"exactly-once" (dedup ב-SQS FIFO, exactly-once ב-Pub/Sub, duplicate detection ב-Service Bus) הופכות את זה לנדיר יותר. הן לא פוטרות אותך מ-consumers אידמפוטנטיים ברגע שה-side effects יוצאים מה-broker: כתיבה ל-DB, מייל, תשלום.</p>
<blockquote>💡 מהשטח: הארכיטקטורה הנפוצה ביותר ב-production על AWS היא עדיין המשעממת. SNS topic עושה fan-out ל-SQS queue אחד לכל שירות צורך, ולכל queue יש DLQ משלו. כל צוות עושה scale, עוצר ועושה replay ל-queue שלו בלי לגעת באף אחד אחר.</blockquote>
<p>הזוג הזה כל כך נפוץ, שכדאי להסתכל עליו מקרוב.</p>`
      }
    },
    {
      h: { en: "SQS and SNS: the settings behind most incidents", he: "SQS ו-SNS: ההגדרות שמאחורי רוב התקלות" },
      body: {
        en: `<p>SQS comes in two types. Take Standard unless you really need order:</p>
<table>
<tr><th></th><th>SQS Standard</th><th>SQS FIFO</th></tr>
<tr><td>Ordering</td><td>Best effort</td><td>Strict within a <code>MessageGroupId</code></td></tr>
<tr><td>Duplicates</td><td>Possible</td><td>Deduplicated for 5 min (<code>MessageDeduplicationId</code> or content-based)</td></tr>
<tr><td>Throughput</td><td>Nearly unlimited</td><td>300 API calls/s per action (3,000 msg/s with batches of 10); high-throughput mode goes far higher, per region — check current quotas</td></tr>
</table>
<p>Most SQS incidents come from the settings, not from the type. The first one is worth understanding well. When a worker calls <code>ReceiveMessage</code>, the message is hidden, not deleted. If the worker doesn't call <code>DeleteMessage</code> before the <strong>visibility timeout</strong> ends (30 s by default, 12 h at most), the message appears again and another worker takes it. Set it comfortably above your p99 processing time. For Lambda triggers, AWS recommends at least 6x the function timeout.</p>
<p>The rest are shorter:</p>
<ul>
<li><strong>Long polling</strong>: set <code>WaitTimeSeconds</code> to up to 20 s. Short polling returns immediately, often with nothing, and you pay for each request.</li>
<li><strong>Batch</strong>: up to 10 messages in one receive, send or delete call. You pay per request (each 64 KB chunk counts as one), so batching cuts the cost directly.</li>
<li><strong>Message size</strong>: the classic limit was 256 KiB. AWS raised SQS to 1 MiB and EventBridge events to 1 MB, and SNS can be configured up to 1 MiB (256 KiB by default). Check current quotas, and remember that the smallest hop wins. For larger payloads use the claim-check pattern: put the blob in S3 and send its key. The SQS Extended Client Library does this for you.</li>
<li><strong>Retention and delay</strong>: messages are kept for 4 days by default and 14 at most. You can delay them by up to 15 min, per queue or per message (Standard).</li>
<li><strong>DLQ</strong>: with a redrive policy, a message moves to the DLQ after <code>maxReceiveCount</code> receives. Give the DLQ the maximum retention, because on Standard queues the message's age isn't reset when it moves.</li>
</ul>
<p>Here they are together. We create a DLQ with 14 days of retention, connect the main queue to it, and at the end move the messages back once the bug is fixed:</p>
<pre>aws sqs create-queue --queue-name orders-dlq --attributes MessageRetentionPeriod=1209600
aws sqs set-queue-attributes --queue-url $Q --attributes '{
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"
}'
# after fixing the bug, move messages back:
aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:111122223333:orders-dlq</pre>
<p>With these values a message gets 5 attempts of up to 3 minutes each, and then waits in the DLQ for a person.</p>
<p><strong>SNS</strong> pushes each message to every subscription: SQS, Lambda, HTTPS, email, SMS or Firehose. Use <strong>subscription filter policies</strong>, so that each queue receives only what it cares about. Enable <strong>raw message delivery</strong> to SQS as well, so that consumers don't have to unwrap SNS's JSON envelope. SNS FIFO topics fan out to SQS queues and keep the order within each message group.</p>
<blockquote>⚠️ Production tip: with Lambda + SQS, enable <code>ReportBatchItemFailures</code>. Without it, one bad message in a batch of 10 fails the whole batch. All 10 are retried, and the 9 good ones are processed again and again.</blockquote>
<p>SNS filters are fairly simple. When the routing itself becomes the problem, there's another service.</p>`,
        he: `<p>SQS מגיע בשני סוגים. קח Standard, אלא אם אתה באמת צריך סדר:</p>
<table>
<tr><th></th><th>SQS Standard</th><th>SQS FIFO</th></tr>
<tr><td>סדר</td><td>Best effort</td><td>קפדני בתוך <code>MessageGroupId</code></td></tr>
<tr><td>כפילויות</td><td>אפשריות</td><td>Dedup לחלון של 5 דקות (<code>MessageDeduplicationId</code> או לפי תוכן)</td></tr>
<tr><td>Throughput</td><td>כמעט בלי גבול</td><td>300 קריאות API לשנייה לפעולה (3,000 הודעות לשנייה ב-batches של 10); high-throughput mode מגיע להרבה יותר, תלוי region — בדוק quotas עדכניים</td></tr>
</table>
<p>רוב התקלות ב-SQS מגיעות מההגדרות ולא מהסוג. את הראשונה כדאי להבין היטב. כש-worker קורא ל-<code>ReceiveMessage</code>, ההודעה מוסתרת, לא נמחקת. אם ה-worker לא קורא ל-<code>DeleteMessage</code> לפני שה-<strong>visibility timeout</strong> נגמר (30 שניות כברירת מחדל, 12 שעות לכל היותר), ההודעה מופיעה שוב ו-worker אחר לוקח אותה. הגדר אותו ברווח נוח מעל ה-p99 של זמן העיבוד. ל-triggers של Lambda, AWS ממליצים על לפחות פי 6 מה-timeout של הפונקציה.</p>
<p>השאר קצרות יותר:</p>
<ul>
<li><strong>Long polling</strong>: הגדר <code>WaitTimeSeconds</code> עד 20 שניות. Short polling חוזר מיד, הרבה פעמים בלי כלום, ומשלמים על כל request.</li>
<li><strong>Batch</strong>: עד 10 הודעות בקריאת receive, send או delete אחת. משלמים לפי request (כל 64 KB נספרים כאחד), ולכן batching מוריד עלות ישירות.</li>
<li><strong>גודל הודעה</strong>: הגבול הקלאסי היה 256 KiB. ב-AWS העלו את SQS ל-1 MiB ואת ה-events של EventBridge ל-1 MB, וב-SNS אפשר להגדיר עד 1 MiB (ברירת המחדל 256 KiB). בדוק quotas עדכניים, וזכור שה-hop הקטן ביותר קובע. ל-payloads גדולים יותר משתמשים ב-claim-check pattern: שמים את ה-blob ב-S3 ושולחים את ה-key שלו. ה-SQS Extended Client Library עושה את זה בשבילך.</li>
<li><strong>Retention ו-delay</strong>: הודעות נשמרות 4 ימים כברירת מחדל ו-14 לכל היותר. אפשר לעכב אותן עד 15 דקות, לכל queue או לכל הודעה (ב-Standard).</li>
<li><strong>DLQ</strong>: עם redrive policy, הודעה עוברת ל-DLQ אחרי <code>maxReceiveCount</code> קבלות. תן ל-DLQ את ה-retention המקסימלי, כי בתורי Standard גיל ההודעה לא מתאפס כשהיא עוברת.</li>
</ul>
<p>הנה הכול ביחד. יוצרים DLQ עם 14 ימי retention, מחברים אליו את ה-queue הראשי, ובסוף מחזירים את ההודעות אחרי שהבאג תוקן:</p>
<pre>aws sqs create-queue --queue-name orders-dlq --attributes MessageRetentionPeriod=1209600
aws sqs set-queue-attributes --queue-url $Q --attributes '{
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"
}'
# after fixing the bug, move messages back:
aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:111122223333:orders-dlq</pre>
<p>עם הערכים האלה הודעה מקבלת 5 ניסיונות של עד 3 דקות כל אחד, ואז מחכה ב-DLQ לאדם.</p>
<p><strong>SNS</strong> דוחף כל הודעה לכל subscription: SQS, Lambda, HTTPS, מייל, SMS או Firehose. השתמש ב-<strong>subscription filter policies</strong>, כדי שכל queue יקבל רק מה שמעניין אותו. הפעל גם <strong>raw message delivery</strong> ל-SQS, כדי שה-consumers לא יצטרכו לפרק את מעטפת ה-JSON של SNS. SNS FIFO topics עושים fan-out ל-SQS queues ושומרים על הסדר בתוך כל message group.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם Lambda + SQS, הפעל <code>ReportBatchItemFailures</code>. בלי זה, הודעה רעה אחת ב-batch של 10 מכשילה את כל ה-batch. כל ה-10 חוזרות, ו-9 הטובות מעובדות שוב ושוב.</blockquote>
<p>הסינון של SNS די פשוט. כשהניתוב עצמו הופך לבעיה, יש שירות אחר.</p>`
      }
    },
    {
      h: { en: "EventBridge routes, Kinesis remembers", he: "EventBridge מנתב, Kinesis זוכר" },
      body: {
        en: `<p>EventBridge is a router, not a queue. Events arrive on a <strong>bus</strong>. The <code>default</code> bus receives events from AWS services, you create custom buses for the events of your own domain, and partner buses receive events from SaaS such as Zendesk or Datadog. <strong>Rules</strong> match events by a JSON <strong>pattern</strong>, and each rule sends them to up to 5 targets (Lambda, SQS, Step Functions, API destinations, another bus, another account).</p>
<p>This pattern matches expensive orders of gift cards from outside the US:</p>
<pre>{
  "source": ["shop.orders"],
  "detail-type": ["OrderPlaced"],
  "detail": {
    "total":   [{ "numeric": ["&gt;=", 1000] }],
    "country": [{ "anything-but": ["US"] }],
    "sku":     [{ "prefix": "GIFT-" }]
  }
}</pre>
<p>And this is how a service sends an event, and how you test the pattern before you deploy the rule:</p>
<pre>aws events put-events --entries '[{
  "EventBusName": "shop",
  "Source": "shop.orders",
  "DetailType": "OrderPlaced",
  "Detail": "{\\"orderId\\":\\"o-981\\",\\"total\\":1250,\\"country\\":\\"IL\\",\\"sku\\":\\"GIFT-50\\"}"
}]'
aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json</pre>
<p>The event has a total of 1250, the country IL and an SKU that starts with GIFT-, so it matches. All the fields must match, while the values inside one list are alternatives.</p>
<p>A router doesn't keep messages, so the important question is what happens on failure. These are the features to know:</p>
<ul>
<li><strong>Retries</strong>: a failed delivery is retried with backoff for up to 24 h / 185 attempts by default (you can configure both). After that the event is dropped silently, unless you attached a <strong>DLQ (SQS) to the target</strong>.</li>
<li><strong>Archive and replay</strong>: keep all the events on a bus, or a filtered part of them, for as long as you choose. Then replay a time range back onto the bus, for example after you fixed a bug in a consumer. Replayed events carry a <code>replay-name</code> field, and the consumers must be idempotent.</li>
<li><strong>EventBridge Scheduler</strong> is a separate service for one-off (<code>at(...)</code>), <code>rate(...)</code> and <code>cron(...)</code> schedules, with time zones and flexible windows. It scales to millions of schedules, and replaces the older scheduled rules.</li>
<li><strong>Pipes</strong> connect one source to one target: source → filter → optional enrichment (Lambda, Step Functions, API) → target. Sources include SQS, Kinesis, DynamoDB Streams and MSK. A pipe replaces the "glue Lambda" that only reads from a queue and forwards.</li>
<li>The <strong>schema registry</strong> can discover the shapes of your events and generate code bindings.</li>
</ul>
<p>There are limits as well. A <code>PutEvents</code> request can be up to 1 MB, and one event may use all of it (billed in 64 KB chunks). The throughput of <code>PutEvents</code> is a soft quota that depends on the region. Delivery usually takes less than a second, but it isn't guaranteed, so keep EventBridge out of a synchronous path where latency is critical.</p>
<p>If you need history and high volume, the shape is a stream. In <strong>Kinesis Data Streams</strong>, each shard takes in 1 MB/s or 1,000 records/s, and serves 2 MB/s of reads (shared, or 2 MB/s per consumer with enhanced fan-out). Order is kept per partition key. Data is kept for 24 h by default, and up to 365 days. On-demand mode scales the shards for you, and provisioned mode is cheaper when traffic is steady.</p>
<p>What if your company isn't on AWS?</p>`,
        he: `<p>EventBridge הוא router, לא queue. Events מגיעים ל-<strong>bus</strong>. ה-bus בשם <code>default</code> מקבל events של שירותי AWS, אתה יוצר custom buses ל-events של ה-domain שלך, ו-partner buses מקבלים events מ-SaaS כמו Zendesk או Datadog. <strong>Rules</strong> מתאימים events לפי <strong>pattern</strong> ב-JSON, וכל rule שולח אותם לעד 5 targets (Lambda, SQS, Step Functions, API destinations, bus אחר, account אחר).</p>
<p>ה-pattern הזה תופס הזמנות יקרות של כרטיסי מתנה מחוץ לארה"ב:</p>
<pre>{
  "source": ["shop.orders"],
  "detail-type": ["OrderPlaced"],
  "detail": {
    "total":   [{ "numeric": ["&gt;=", 1000] }],
    "country": [{ "anything-but": ["US"] }],
    "sku":     [{ "prefix": "GIFT-" }]
  }
}</pre>
<p>וכך שירות שולח event, וכך בודקים את ה-pattern לפני שעושים deploy ל-rule:</p>
<pre>aws events put-events --entries '[{
  "EventBusName": "shop",
  "Source": "shop.orders",
  "DetailType": "OrderPlaced",
  "Detail": "{\\"orderId\\":\\"o-981\\",\\"total\\":1250,\\"country\\":\\"IL\\",\\"sku\\":\\"GIFT-50\\"}"
}]'
aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json</pre>
<p>ב-event יש total של 1250, מדינה IL ו-SKU שמתחיל ב-GIFT-, ולכן הוא מתאים. כל השדות חייבים להתאים, ואילו הערכים בתוך רשימה אחת הם חלופות.</p>
<p>Router לא שומר הודעות, ולכן השאלה החשובה היא מה קורה בכישלון. אלה היכולות שצריך להכיר:</p>
<ul>
<li><strong>Retries</strong>: מסירה שנכשלה מקבלת retry עם backoff עד 24 שעות / 185 ניסיונות כברירת מחדל (אפשר להגדיר את שניהם). אחר כך ה-event נזרק בשקט, אלא אם הצמדת <strong>DLQ (SQS) ל-target</strong>.</li>
<li><strong>Archive ו-replay</strong>: שומרים את כל ה-events על bus, או חלק מסונן מהם, לכמה זמן שתבחר. אחר כך עושים replay לטווח זמן בחזרה ל-bus, למשל אחרי שתיקנת באג ב-consumer. ל-events כאלה יש שדה <code>replay-name</code>, וה-consumers חייבים להיות אידמפוטנטיים.</li>
<li><strong>EventBridge Scheduler</strong> הוא שירות נפרד ל-schedules חד-פעמיים (<code>at(...)</code>), ל-<code>rate(...)</code> ול-<code>cron(...)</code>, עם time zones וחלונות גמישים. הוא מגיע למיליוני schedules, ומחליף את ה-scheduled rules הישנים.</li>
<li><strong>Pipes</strong> מחברים source אחד ל-target אחד: source ← filter ← enrichment אופציונלי (Lambda, Step Functions, API) ← target. ה-sources כוללים SQS, Kinesis, DynamoDB Streams ו-MSK. Pipe מחליף את "Lambda הדבק" שרק קורא מ-queue ומעביר הלאה.</li>
<li>ה-<strong>schema registry</strong> יודע לגלות את המבנה של ה-events שלך ולייצר code bindings.</li>
</ul>
<p>יש גם גבולות. בקשת <code>PutEvents</code> יכולה להגיע ל-1 MB, ו-event אחד יכול לנצל את כולה (החיוב ביחידות של 64 KB). ה-throughput של <code>PutEvents</code> הוא soft quota שתלוי ב-region. המסירה לוקחת בדרך כלל פחות משנייה, אבל זה לא מובטח, ולכן אל תשים את EventBridge במסלול סינכרוני שבו ה-latency קריטי.</p>
<p>אם צריך היסטוריה ונפח גבוה, הצורה היא stream. ב-<strong>Kinesis Data Streams</strong>, כל shard קולט 1 MB/s או 1,000 records לשנייה, ומגיש 2 MB/s לקריאה (משותף, או 2 MB/s לכל consumer עם enhanced fan-out). הסדר נשמר לפי partition key. הנתונים נשמרים 24 שעות כברירת מחדל, ועד 365 ימים. On-demand mode עושה scale ל-shards בשבילך, ו-provisioned mode זול יותר כשהתעבורה יציבה.</p>
<p>ומה אם החברה שלך לא ב-AWS?</p>`
      }
    },
    {
      h: { en: "The same choice on Azure and GCP", he: "אותה בחירה ב-Azure וב-GCP" },
      body: {
        en: `<p>Azure divides the services by intent. Microsoft describes it as "messages vs events vs event streams", and the row "Payload intent" is the one that decides:</p>
<table>
<tr><th></th><th>Service Bus</th><th>Event Grid</th><th>Event Hubs</th></tr>
<tr><td>Shape</td><td>Queue + topics (enterprise broker)</td><td>Push-based event router</td><td>Partitioned stream (Kafka API)</td></tr>
<tr><td>Payload intent</td><td>"Do this" — a command someone must process</td><td>"This happened" — lightweight notification</td><td>Telemetry firehose</td></tr>
<tr><td>Key features</td><td>Peek-lock, sessions (FIFO per session), duplicate detection, scheduled messages, transactions, built-in DLQ, max delivery count (default 10)</td><td>Filters, CloudEvents 1.0 native, retries up to 24 h (default 30 attempts), dead-letter to Blob storage</td><td>Partitions, consumer groups, Capture to Storage/Data Lake, retention 1-7 days (Standard), longer on Premium/Dedicated</td></tr>
<tr><td>Size/scale</td><td>256 KB msgs on Standard, up to 100 MB on Premium</td><td>1 MB events (billed in 64 KB units)</td><td>1 throughput unit ≈ 1 MB/s in, 2 MB/s out</td></tr>
</table>
<p>They're often used together. Blob Storage emits <code>BlobCreated</code> → Event Grid → a Service Bus queue → a worker. Event Grid brings the event from anywhere, and Service Bus adds durability, retries and backpressure.</p>
<p><strong>GCP Pub/Sub</strong> covers both the queue and the topic. A topic with one subscription is a queue, and with N subscriptions it's a fan-out. A subscription can be pull, push (HTTPS), or a direct write to BigQuery or Cloud Storage with no code. These settings match the ones we saw in SQS:</p>
<ul>
<li>The ack deadline is 10 s by default and 600 s at most. The client libraries extend it automatically.</li>
<li><strong>Ordering keys</strong> keep the order per key and per region. <strong>Exactly-once delivery</strong> works only with pull subscriptions.</li>
<li>A <strong>dead-letter topic</strong> takes a message after 5-100 delivery attempts, and the retry policy uses exponential backoff.</li>
<li>Messages can be up to 10 MB. A subscription keeps them for 7 days by default (up to 31), and <strong>seek</strong> replays from a timestamp or a snapshot.</li>
</ul>
<p>This creates a billing subscription with a dead-letter topic, and the last line rewinds it to 08:00:</p>
<pre>gcloud pubsub topics create orders
gcloud pubsub topics create orders-dlq
gcloud pubsub subscriptions create billing-sub --topic=orders \\
  --ack-deadline=60 --enable-message-ordering \\
  --dead-letter-topic=orders-dlq --max-delivery-attempts=5 \\
  --min-retry-delay=10s --max-retry-delay=600s
gcloud pubsub subscriptions seek billing-sub --time=2026-11-14T08:00:00Z</pre>
<p><strong>Eventarc</strong> is the event bus of GCP. It routes Google Cloud events (direct ones such as a finalized object in Cloud Storage, or almost anything through Cloud Audit Logs), Pub/Sub messages and third-party events. The destinations are Cloud Run, GKE, Workflows or Cloud Functions. Events are delivered as <strong>CloudEvents</strong>, over Pub/Sub under the hood. Eventarc Advanced adds a central message bus with filtering and transformation.</p>
<blockquote>⚠️ Production tip: Pub/Sub push subscriptions retry on any response that isn't 2xx, and on timeouts. If a Cloud Run handler returns 500 for a malformed message, it will be hit again and again. The retries stop at the delivery-attempt limit only if you configured a dead-letter topic. Without one, they continue until the retention expires.</blockquote>
<p>Event Grid and Eventarc both mention CloudEvents. What is it?</p>`,
        he: `<p>Azure מחלק את השירותים לפי כוונה. ב-Microsoft מתארים את זה כ-"messages מול events מול event streams", והשורה "כוונת ה-payload" היא זו שמכריעה:</p>
<table>
<tr><th></th><th>Service Bus</th><th>Event Grid</th><th>Event Hubs</th></tr>
<tr><td>צורה</td><td>Queue + topics (broker ארגוני)</td><td>Event router מבוסס push</td><td>Stream מחולק ל-partitions (Kafka API)</td></tr>
<tr><td>כוונת ה-payload</td><td>"תעשה את זה" — command שמישהו חייב לעבד</td><td>"זה קרה" — התראה קלה</td><td>צינור טלמטריה</td></tr>
<tr><td>יכולות מפתח</td><td>Peek-lock, sessions (FIFO לכל session), duplicate detection, scheduled messages, transactions, DLQ מובנה, max delivery count (ברירת מחדל 10)</td><td>Filters, תמיכה native ב-CloudEvents 1.0, retries עד 24 שעות (ברירת מחדל 30 ניסיונות), dead-letter ל-Blob storage</td><td>Partitions, consumer groups, Capture ל-Storage/Data Lake, retention של 1-7 ימים (Standard), יותר ב-Premium/Dedicated</td></tr>
<tr><td>גודל/scale</td><td>הודעות של 256 KB ב-Standard, עד 100 MB ב-Premium</td><td>Events של 1 MB (חיוב ביחידות של 64 KB)</td><td>Throughput unit אחד ≈ 1 MB/s פנימה, 2 MB/s החוצה</td></tr>
</table>
<p>הרבה פעמים משתמשים בהם ביחד. Blob Storage פולט <code>BlobCreated</code> ← Event Grid ← Service Bus queue ← worker. Event Grid מביא את ה-event מכל מקום, ו-Service Bus מוסיף עמידות, retries ו-backpressure.</p>
<p><strong>GCP Pub/Sub</strong> מכסה גם את ה-queue וגם את ה-topic. Topic עם subscription אחד הוא queue, ועם N subscriptions הוא fan-out. Subscription יכול להיות pull, push (HTTPS), או כתיבה ישירה ל-BigQuery או ל-Cloud Storage בלי קוד. ההגדרות מקבילות לאלה שראינו ב-SQS:</p>
<ul>
<li>ה-ack deadline הוא 10 שניות כברירת מחדל ו-600 לכל היותר. ה-client libraries מאריכים אותו אוטומטית.</li>
<li><strong>Ordering keys</strong> שומרים על סדר לפי key ולפי region. <strong>Exactly-once delivery</strong> עובד רק עם pull subscriptions.</li>
<li><strong>Dead-letter topic</strong> מקבל הודעה אחרי 5-100 ניסיונות מסירה, וה-retry policy משתמש ב-exponential backoff.</li>
<li>הודעה יכולה להגיע ל-10 MB. Subscription שומר הודעות 7 ימים כברירת מחדל (עד 31), ו-<strong>seek</strong> עושה replay מ-timestamp או מ-snapshot.</li>
</ul>
<p>הפקודות האלה יוצרות subscription ל-billing עם dead-letter topic, והשורה האחרונה מחזירה אותו אחורה ל-08:00:</p>
<pre>gcloud pubsub topics create orders
gcloud pubsub topics create orders-dlq
gcloud pubsub subscriptions create billing-sub --topic=orders \\
  --ack-deadline=60 --enable-message-ordering \\
  --dead-letter-topic=orders-dlq --max-delivery-attempts=5 \\
  --min-retry-delay=10s --max-retry-delay=600s
gcloud pubsub subscriptions seek billing-sub --time=2026-11-14T08:00:00Z</pre>
<p><strong>Eventarc</strong> הוא ה-event bus של GCP. הוא מנתב events של Google Cloud (ישירים, כמו object finalize ב-Cloud Storage, או כמעט כל דבר דרך Cloud Audit Logs), הודעות Pub/Sub ו-events של צד שלישי. היעדים הם Cloud Run, GKE, Workflows או Cloud Functions. ה-events נמסרים כ-<strong>CloudEvents</strong>, ומתחת למכסה זה רץ על Pub/Sub. Eventarc Advanced מוסיף message bus מרכזי עם סינון וטרנספורמציה.</p>
<blockquote>⚠️ טיפ לפרודקשן: Pub/Sub push subscriptions עושים retry על כל תשובה שאינה 2xx, וגם על timeouts. אם handler ב-Cloud Run מחזיר 500 על הודעה פגומה, יפנו אליו שוב ושוב. ה-retries נעצרים בגבול ה-delivery attempts רק אם הגדרת dead-letter topic. בלי זה, הם ממשיכים עד שה-retention נגמר.</blockquote>
<p>גם Event Grid וגם Eventarc מזכירים CloudEvents. מה זה?</p>`
      }
    },
    {
      h: { en: "One envelope, and the answer to the meeting", he: "מעטפה אחת, והתשובה לפגישה" },
      body: {
        en: `<p><strong>CloudEvents</strong> (a graduated CNCF project) is a standard envelope for events that doesn't belong to any vendor. It has four required attributes: <code>specversion</code>, <code>id</code>, <code>source</code> and <code>type</code>. The common optional ones are <code>subject</code>, <code>time</code>, <code>datacontenttype</code> and <code>dataschema</code>. This is our order as a CloudEvent:</p>
<pre>{
  "specversion": "1.0",
  "id": "8f2c1a9e-0b7d-4c55-9a51-2f1f8d3b7c10",
  "source": "//shop/orders-service",
  "type": "com.shop.order.placed.v1",
  "subject": "orders/o-981",
  "time": "2026-11-14T09:12:44Z",
  "datacontenttype": "application/json",
  "data": { "orderId": "o-981", "total": 1250 }
}</pre>
<p>Use <code>id</code> + <code>source</code> as the key for deduplication, and put a version in the <code>type</code>. Then idempotency and changes to the schema become boring, which is what you want.</p>
<p>Over HTTP the event is sent in <em>structured</em> mode (everything in a JSON body) or in <em>binary</em> mode (the attributes as <code>ce-*</code> headers, and the payload as the body). Event Grid, Eventarc and Knative speak it natively. EventBridge has its own envelope (<code>source</code>, <code>detail-type</code>, <code>detail</code>), but it maps cleanly.</p>
<p>Now we can go back to the meeting. <strong>Find your requirement in the table</strong>:</p>
<table>
<tr><th>Requirement</th><th>Pick</th></tr>
<tr><td>One worker must do each job; absorb spikes; retries + DLQ</td><td>Queue (SQS, Service Bus queue, Pub/Sub pull sub)</td></tr>
<tr><td>Same message to N independent services</td><td>Topic → queue per consumer (SNS→SQS, Service Bus topic, Pub/Sub subs)</td></tr>
<tr><td>Ordered history, replay from a point, high throughput, many readers</td><td>Stream (Kinesis, Event Hubs, Kafka/MSK)</td></tr>
<tr><td>React to cloud/SaaS events, route by content, cross-account, low volume per type</td><td>Event bus (EventBridge, Event Grid, Eventarc)</td></tr>
<tr><td>Strict order per entity</td><td>FIFO with group IDs / sessions / ordering keys / partition key — and accept lower throughput per key</td></tr>
<tr><td>Run something at a time</td><td>EventBridge Scheduler, Cloud Scheduler, Service Bus scheduled messages</td></tr>
</table>
<p>For our order, the second row fits: five independent services need the same message, so it's a topic with a queue per consumer. If you also need to route by content or between accounts, put EventBridge in front of the queues. If analytics wants to replay a month of history, give it a stream.</p>
<p><strong>Whatever you choose, five things are not optional</strong>:</p>
<ul>
<li>a DLQ, with an alarm on its depth;</li>
<li>idempotent consumers (a dedup table keyed by event id, or conditional writes);</li>
<li>a retry policy with backoff and a cap;</li>
<li>timeouts (visibility, lock or ack deadline) above the p99 processing time;</li>
<li>a runbook for redrive.</li>
</ul>
<p>To practise the failure, open the on-call scenario about a <a href="#/oncall/sqs-poison-message">poison message in SQS</a>. To design the services around the events, continue to <a href="#/lesson/arch-event-driven">event-driven architecture</a>.</p>`,
        he: `<p><strong>CloudEvents</strong> (פרויקט graduated ב-CNCF) היא מעטפה סטנדרטית ל-events שלא שייכת לאף ספק. יש לה ארבעה שדות חובה: <code>specversion</code>, <code>id</code>, <code>source</code> ו-<code>type</code>. האופציונליים הנפוצים הם <code>subject</code>, <code>time</code>, <code>datacontenttype</code> ו-<code>dataschema</code>. זאת ההזמנה שלנו כ-CloudEvent:</p>
<pre>{
  "specversion": "1.0",
  "id": "8f2c1a9e-0b7d-4c55-9a51-2f1f8d3b7c10",
  "source": "//shop/orders-service",
  "type": "com.shop.order.placed.v1",
  "subject": "orders/o-981",
  "time": "2026-11-14T09:12:44Z",
  "datacontenttype": "application/json",
  "data": { "orderId": "o-981", "total": 1250 }
}</pre>
<p>השתמש ב-<code>id</code> + <code>source</code> כמפתח ל-dedup, ושים גרסה בתוך ה-<code>type</code>. כך אידמפוטנטיות ושינויי schema הופכים למשעממים, וזה מה שרוצים.</p>
<p>מעל HTTP ה-event נשלח ב-mode <em>structured</em> (הכול ב-body של JSON) או ב-mode <em>binary</em> (השדות כ-headers של <code>ce-*</code>, וה-payload כ-body). Event Grid, Eventarc ו-Knative מדברים את זה native. ל-EventBridge יש מעטפה משלו (<code>source</code>, <code>detail-type</code>, <code>detail</code>), אבל המיפוי נקי.</p>
<p>עכשיו אפשר לחזור לפגישה. <strong>מצא את הדרישה שלך בטבלה</strong>:</p>
<table>
<tr><th>דרישה</th><th>בחירה</th></tr>
<tr><td>Worker אחד חייב לבצע כל job; לספוג קפיצות; retries + DLQ</td><td>Queue (SQS, Service Bus queue, Pub/Sub pull sub)</td></tr>
<tr><td>אותה הודעה ל-N שירותים בלתי תלויים</td><td>Topic ← queue לכל consumer (SNS←SQS, Service Bus topic, Pub/Sub subs)</td></tr>
<tr><td>היסטוריה מסודרת, replay מנקודה, throughput גבוה, הרבה קוראים</td><td>Stream (Kinesis, Event Hubs, Kafka/MSK)</td></tr>
<tr><td>תגובה ל-events של הענן/SaaS, ניתוב לפי תוכן, בין accounts, נפח נמוך לכל סוג</td><td>Event bus (EventBridge, Event Grid, Eventarc)</td></tr>
<tr><td>סדר קפדני לכל ישות</td><td>FIFO עם group IDs / sessions / ordering keys / partition key — ולקבל throughput נמוך יותר לכל key</td></tr>
<tr><td>להריץ משהו בזמן מסוים</td><td>EventBridge Scheduler, Cloud Scheduler, Service Bus scheduled messages</td></tr>
</table>
<p>להזמנה שלנו מתאימה השורה השנייה: חמישה שירותים בלתי תלויים צריכים אותה הודעה, ולכן זה topic עם queue לכל consumer. אם צריך גם לנתב לפי תוכן או בין accounts, שים את EventBridge לפני ה-queues. אם analytics רוצים replay לחודש של היסטוריה, תן להם stream.</p>
<p><strong>בכל בחירה, על חמישה דברים לא מוותרים</strong>:</p>
<ul>
<li>DLQ, עם alarm על העומק שלו;</li>
<li>consumers אידמפוטנטיים (טבלת dedup לפי event id, או conditional writes);</li>
<li>retry policy עם backoff ותקרה;</li>
<li>timeouts (visibility, lock או ack deadline) מעל ה-p99 של זמן העיבוד;</li>
<li>runbook ל-redrive.</li>
</ul>
<p>כדי להתאמן על הכישלון, פתח את תרחיש ה-on-call על <a href="#/oncall/sqs-poison-message">poison message ב-SQS</a>. כדי לתכנן את השירותים שסביב ה-events, המשך אל <a href="#/lesson/arch-event-driven">ארכיטקטורת event-driven</a>.</p>`
      }
    }
  ],
  diagram: "producer -> SNS topic --filter--> SQS billing  (+DLQ) -> worker\n                      --filter--> SQS email    (+DLQ) -> Lambda\n                      --------->  SQS analytics (+DLQ) -> batch job\n\nAWS service event -> EventBridge bus --rule/pattern--> Step Functions | SQS | API destination\n                                       \\-- archive --> replay",
  handsOn: [
    { cmd: "aws sqs get-queue-attributes --queue-url $Q --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible VisibilityTimeout RedrivePolicy", what: { en: "Backlog (visible), in-flight (not visible) and the two settings that cause most incidents.", he: "Backlog (visible), in-flight (not visible) ושתי ההגדרות שגורמות לרוב התקלות." } },
    { cmd: "aws sqs receive-message --queue-url $Q --wait-time-seconds 20 --max-number-of-messages 10 --attribute-names ApproximateReceiveCount", what: { en: "Long-poll a batch and see how many times each message was already received — a high count smells like a poison message.", he: "Long polling ל-batch ולראות כמה פעמים כל הודעה כבר התקבלה — מספר גבוה מריח כמו poison message." } },
    { cmd: "aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json", what: { en: "Unit-test an EventBridge rule pattern before deploying it.", he: "Unit test ל-pattern של EventBridge rule לפני שעושים לו deploy." } },
    { cmd: "gcloud pubsub subscriptions describe billing-sub --format='yaml(ackDeadlineSeconds,deadLetterPolicy,retryPolicy,enableExactlyOnceDelivery)'", what: { en: "Check the Pub/Sub subscription's delivery settings in one line.", he: "לבדוק את הגדרות המסירה של Pub/Sub subscription בשורה אחת." } }
  ],
  mnemonic: {
    en: "Queue = one eats. Topic = all hear. Stream = rewind. Bus = route by envelope. And everyone delivers twice.",
    he: "Queue = אחד אוכל. Topic = כולם שומעים. Stream = מריצים אחורה. Bus = מנתבים לפי המעטפה. וכולם מוסרים פעמיים."
  },
  pitfalls: [
    { en: "Visibility timeout shorter than processing time: the message reappears mid-processing, a second worker takes it, and you get duplicates plus a growing backlog that looks like 'not enough workers'.", he: "Visibility timeout קצר מזמן העיבוד: ההודעה חוזרת באמצע העיבוד, worker שני לוקח אותה, ומקבלים כפילויות ו-backlog שגדל ונראה כמו 'אין מספיק workers'." },
    { en: "No DLQ (or a DLQ nobody alarms on): one poison message retries forever, or failed EventBridge/Event Grid deliveries are dropped after the retry window with no trace.", he: "אין DLQ (או DLQ שאף אחד לא שם עליו alarm): poison message אחת עושה retry לנצח, או מסירות שנכשלו ב-EventBridge/Event Grid נזרקות אחרי חלון ה-retry בלי זכר." },
    { en: "Using an event bus as a high-throughput data pipe: per-event pricing and soft quotas make EventBridge/Event Grid the wrong tool for millions of telemetry records per second — use a stream.", he: "שימוש ב-event bus כצינור נתונים ב-throughput גבוה: תמחור לפי event ו-soft quotas הופכים את EventBridge/Event Grid לכלי הלא נכון למיליוני רשומות טלמטריה בשנייה — תשתמש ב-stream." },
    { en: "Choosing FIFO with a single group ID 'to be safe': you serialize the whole queue to one consumer at a time and cap throughput. Group by entity (orderId, accountId).", he: "בחירה ב-FIFO עם group ID אחד 'ליתר ביטחון': אתה הופך את כל ה-queue לסדרתי, consumer אחד בכל רגע, ומגביל את ה-throughput. תעשה group לפי ישות (orderId, accountId)." }
  ],
  interview: [
    {
      q: { en: "SNS+SQS, EventBridge or Kinesis for 'order placed' consumed by 5 services?", he: "SNS+SQS, EventBridge או Kinesis עבור 'order placed' שנצרך ע\"י 5 שירותים?" },
      a: { en: "If the volume is moderate and consumers need independent retries/backpressure: EventBridge (content routing, archive/replay, cross-account) or SNS→SQS per consumer — in both cases put an SQS queue in front of each consumer for buffering and DLQ. If it's high-volume, needs ordering per order and consumers want to replay history at their own pace: Kinesis/MSK. Deciding factors: volume, replay needs, ordering, routing complexity, cost per event.", he: "אם הנפח בינוני וה-consumers צריכים retries ו-backpressure עצמאיים: EventBridge (ניתוב לפי תוכן, archive/replay, בין accounts) או SNS←SQS לכל consumer — בשני המקרים שמים SQS queue לפני כל consumer בשביל buffering ו-DLQ. אם הנפח גבוה, צריך סדר לכל הזמנה וה-consumers רוצים replay של היסטוריה בקצב שלהם: Kinesis/MSK. השיקולים: נפח, צורך ב-replay, סדר, מורכבות הניתוב, עלות ל-event." }
    },
    {
      q: { en: "What's the difference between Event Grid and Service Bus?", he: "מה ההבדל בין Event Grid ל-Service Bus?" },
      a: { en: "Event Grid is a push router for lightweight 'something happened' notifications with filtering and fan-out; the publisher doesn't care what consumers do. Service Bus is a durable broker for commands that must be processed: peek-lock, sessions for ordering, transactions, duplicate detection, scheduled delivery. Common pattern: Event Grid routes into a Service Bus queue that a worker drains at its own pace.", he: "Event Grid הוא push router להתראות קלות של 'משהו קרה' עם סינון ו-fan-out; למפרסם לא אכפת מה ה-consumers עושים. Service Bus הוא broker עמיד ל-commands שחייבים להיות מעובדים: peek-lock, sessions לסדר, transactions, duplicate detection, מסירה מתוזמנת. תבנית נפוצה: Event Grid מנתב לתוך Service Bus queue ש-worker מרוקן בקצב שלו." }
    }
  ],
  quiz: [
    {
      q: { en: "A worker takes ~90 s per SQS message; the queue's visibility timeout is 30 s. What happens?", he: "Worker לוקח ~90 שניות להודעת SQS; ה-visibility timeout של ה-queue הוא 30 שניות. מה קורה?" },
      options: [
        { en: "SQS waits for the worker to finish because it's still connected", he: "SQS מחכה שה-worker יסיים כי הוא עדיין מחובר" },
        { en: "The message becomes visible again after 30 s and another worker processes it too — duplicates and inflated receive counts", he: "ההודעה חוזרת להיות visible אחרי 30 שניות ו-worker נוסף מעבד אותה גם — כפילויות ו-receive count מנופח" },
        { en: "The message is deleted after 30 s", he: "ההודעה נמחקת אחרי 30 שניות" },
        { en: "The message goes straight to the DLQ", he: "ההודעה עוברת ישר ל-DLQ" }
      ],
      answer: 1,
      explain: { en: "Receiving only hides the message. Unless it's deleted (or ChangeMessageVisibility extends it) before the timeout, it reappears. After maxReceiveCount such cycles it may even land in the DLQ although nothing was wrong with it.", he: "קבלה רק מסתירה את ההודעה. אם היא לא נמחקת (או מוארכת עם ChangeMessageVisibility) לפני ה-timeout, היא חוזרת. אחרי maxReceiveCount סבבים כאלה היא אפילו עלולה לנחות ב-DLQ למרות שלא היה בה שום דבר לא תקין." }
    },
    {
      q: { en: "You need ordered telemetry from 50k devices, 30-day retention, and three teams reading at their own pace. Which Azure service?", he: "צריך טלמטריה מסודרת מ-50 אלף מכשירים, retention של 30 יום, ושלושה צוותים שקוראים כל אחד בקצב שלו. איזה שירות Azure?" },
      options: [
        { en: "Event Grid", he: "Event Grid" },
        { en: "Service Bus Standard", he: "Service Bus Standard" },
        { en: "Event Hubs (Premium/Dedicated for 30-day retention), one consumer group per team", he: "Event Hubs (Premium/Dedicated בשביל retention של 30 יום), consumer group לכל צוות" },
        { en: "Storage Queues", he: "Storage Queues" }
      ],
      answer: 2,
      explain: { en: "This is a stream: partitioned, retained, replayable, multiple independent readers. Standard tier caps retention at 7 days, so 30 days needs Premium/Dedicated (or Capture to storage).", he: "זה stream: מחולק ל-partitions, נשמר, אפשר replay, כמה קוראים בלתי תלויים. ב-Standard ה-retention מוגבל ל-7 ימים, אז 30 יום דורשים Premium/Dedicated (או Capture ל-storage)." }
    },
    {
      q: { en: "An EventBridge target (an API destination) was down for 2 days. No DLQ was configured. What happened to the events?", he: "Target של EventBridge (API destination) היה למטה יומיים. לא הוגדר DLQ. מה קרה ל-events?" },
      options: [
        { en: "They're waiting on the bus until the target recovers", he: "הם מחכים על ה-bus עד שה-target יחזור" },
        { en: "EventBridge retried for up to 24 h (default) and then dropped them; recover from an archive via replay, if you had one", he: "EventBridge עשה retry עד 24 שעות (ברירת מחדל) ואז זרק אותם; משחזרים מ-archive עם replay, אם היה אחד" },
        { en: "They moved automatically to the default DLQ", he: "הם עברו אוטומטית ל-DLQ ברירת המחדל" },
        { en: "EventBridge disabled the rule", he: "EventBridge השבית את ה-rule" }
      ],
      answer: 1,
      explain: { en: "EventBridge is a router, not a store. After the retry window, undeliverable events are dropped unless a per-target DLQ exists. An archive on the bus is your safety net for replay.", he: "EventBridge הוא router, לא אחסון. אחרי חלון ה-retry, events שלא נמסרו נזרקים אלא אם יש DLQ ל-target. Archive על ה-bus הוא רשת הביטחון שלך ל-replay." }
    },
    {
      q: { en: "Which CloudEvents attributes are required?", he: "אילו שדות של CloudEvents הם חובה?" },
      options: [
        { en: "id, source, type, specversion", he: "id, source, type, specversion" },
        { en: "id, time, data", he: "id, time, data" },
        { en: "type, subject, datacontenttype", he: "type, subject, datacontenttype" },
        { en: "source, detail-type, detail", he: "source, detail-type, detail" }
      ],
      answer: 0,
      explain: { en: "specversion, id, source and type are required; time, subject, datacontenttype, dataschema are optional. source/detail-type/detail is EventBridge's own envelope.", he: "specversion, id, source ו-type הם חובה; time, subject, datacontenttype, dataschema אופציונליים. source/detail-type/detail זו המעטפה של EventBridge עצמו." }
    }
  ],
  playground: "queue",
  related: ["arch-brokers", "arch-queues", "arch-event-driven", "cloud-serverless", "cloud-provider-map", "pr-queue-kinds", "flow-event-pipeline"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "cloud-managed-k8s-compare",
  track: "cloud",
  order: 31,
  icon: "☸️",
  level: 3,
  minutes: 17,
  title: { en: "EKS vs AKS vs GKE: Managed Kubernetes Compared", he: "EKS מול AKS מול GKE: השוואת Kubernetes מנוהל" },
  tldr: {
    en: "All three run the same upstream Kubernetes, but they differ where it hurts: what the control plane costs after a version ages out, how pods get IPs, how pods get cloud credentials, and how much of the node layer you still own. GKE is the most 'managed', EKS the most 'bring your own pieces', AKS sits between with the tightest Entra ID story.",
    he: "שלושתם מריצים אותו Kubernetes upstream, אבל הם שונים איפה שכואב: כמה עולה ה-control plane אחרי שגרסה מתיישנת, איך Pods מקבלים IPs, איך Pods מקבלים credentials לענן, וכמה משכבת ה-nodes עדיין שלך. GKE הוא ה'מנוהל' ביותר, EKS הוא 'תביא את החלקים בעצמך', ו-AKS באמצע עם האינטגרציה הכי הדוקה ל-Entra ID."
  },
  intro: {
    en: `<p>"It's all Kubernetes, so it doesn't matter which cloud." You'll hear this sentence early in most platform discussions. For the YAML it's nearly true. Then the first invoice arrives and the control plane costs six times what you expected, or Pods stop starting because the subnet has no more addresses.</p>
<p>The three managed services run the same upstream Kubernetes, and differ in everything around it. In this lesson we'll compare EKS, AKS and GKE in the places where the difference hurts: price and upgrades, nodes, networking, identity and add-ons. By the end you'll know which questions to ask before you create a cluster, and what to check in the one you already have.</p>`,
    he: `<p>"הכול Kubernetes, אז לא משנה איזה ענן." את המשפט הזה שומעים מוקדם ברוב הדיונים על פלטפורמה. לגבי ה-YAML זה כמעט נכון. ואז מגיעה החשבונית הראשונה וה-control plane עולה פי שישה מהצפוי, או ש-Pods מפסיקים לעלות כי נגמרו הכתובות ב-subnet.</p>
<p>שלושת השירותים המנוהלים מריצים אותו Kubernetes upstream, ונבדלים בכל מה שמסביב. בשיעור הזה נשווה את EKS, AKS ו-GKE במקומות שבהם ההבדל כואב: מחיר ו-upgrades, nodes, רשת, identity ו-add-ons. בסוף תדע אילו שאלות לשאול לפני שיוצרים cluster, ומה לבדוק ב-cluster שכבר יש לך.</p>`
  },
  analogy: {
    en: "Three car leasing companies all give you the same engine (Kubernetes). One (GKE Autopilot) also drives, refuels and services the car. One (AKS) services it and hands you a company badge that opens every door in the office. One (EKS) gives you the engine, a catalogue of parts, and an invoice that quietly multiplies by six if you forget to bring it in for its scheduled service.",
    he: "שלוש חברות ליסינג נותנות לך את אותו מנוע (Kubernetes). אחת (GKE Autopilot) גם נוהגת, מתדלקת ומטפלת ברכב. אחת (AKS) מטפלת בו ונותנת לך תג עובד שפותח כל דלת במשרד. ואחת (EKS) נותנת לך את המנוע, קטלוג חלקים, וחשבונית שמוכפלת בשקט פי שש אם שכחת להביא את הרכב לטיפול התקופתי."
  },
  sections: [
    {
      h: { en: "The control plane, and the price of being late", he: "ה-control plane, והמחיר של לאחר" },
      body: {
        en: `<p>In all three, somebody else runs etcd and the API server for you. Compare what you pay for it, what's promised, and especially the last row, which shows what happens when you don't upgrade:</p>
<table>
<tr><th></th><th>EKS</th><th>AKS</th><th>GKE</th></tr>
<tr><td>Control plane fee</td><td>$0.10/h per cluster (~$73/month)</td><td>Free tier: $0 (no SLA). Standard tier: $0.10/h. Premium: $0.60/h (includes LTS)</td><td>$0.10/h per cluster (Standard and Autopilot); a monthly free-tier credit covers one zonal or Autopilot cluster per billing account</td></tr>
<tr><td>Control plane SLA</td><td>99.95%</td><td>99.95% with availability zones, 99.9% without (Standard/Premium only)</td><td>99.95% regional, 99.5% zonal; Autopilot also has a pod-level SLA</td></tr>
<tr><td>Version support</td><td>14 months standard + 12 months extended</td><td>~12 months per minor (N-2); LTS adds a second year on Premium</td><td>14 months standard; Extended channel up to 24 months</td></tr>
<tr><td>Cost when you fall behind</td><td>Extended support: $0.60/h per cluster — 6x, automatically</td><td>Must be on Premium tier for LTS</td><td>Extended period charged extra (check current pricing)</td></tr>
</table>
<p>The last row surprises people most on EKS. A cluster on an old version enters extended support silently, and its control plane goes from ~$73 to ~$438 a month. Fifty forgotten dev clusters are ~$18k/month for nothing. If you set the cluster's <code>upgradePolicy.supportType</code> to <code>STANDARD</code>, EKS upgrades it automatically at the end of standard support, and doesn't charge you extra.</p>
<p>These commands tell you where you stand: the version and the support policy on EKS, what blocks the upgrade, and the available versions on AKS and GKE:</p>
<pre>aws eks describe-cluster --name prod --query 'cluster.{v:version,support:upgradePolicy.supportType}'
aws eks list-insights --cluster-name prod        # upgrade blockers: deprecated APIs, add-on versions
az aks get-upgrades -g rg-prod -n aks-prod -o table
gcloud container get-server-config --region europe-west1 --format='yaml(channels)'</pre>
<blockquote>💡 Real world: the clouds upgrade differently. GKE upgrades you automatically (release channels, with maintenance windows and exclusions). EKS never upgrades the control plane until the end of support. AKS has auto-upgrade channels that you opt in to (patch, stable, rapid, node-image). So the same "upgrade discipline" looks very different in each cloud. The process itself is in <code>k8s-day2-upgrades</code> (<a href="#/lesson/k8s-day2-upgrades">read it here</a>).</blockquote>
<p>The control plane is theirs. The nodes are a more interesting negotiation.</p>`,
        he: `<p>בשלושתם מישהו אחר מריץ בשבילך את etcd ואת ה-API server. השווה מה משלמים על זה, מה מובטח, ובעיקר את השורה האחרונה, שמראה מה קורה כשלא משדרגים:</p>
<table>
<tr><th></th><th>EKS</th><th>AKS</th><th>GKE</th></tr>
<tr><td>עלות control plane</td><td>$0.10 לשעה ל-cluster (~$73 לחודש)</td><td>Free tier: $0 (בלי SLA). Standard tier: $0.10 לשעה. Premium: $0.60 לשעה (כולל LTS)</td><td>$0.10 לשעה ל-cluster (Standard ו-Autopilot); קרדיט free tier חודשי מכסה cluster zonal או Autopilot אחד לכל billing account</td></tr>
<tr><td>SLA ל-control plane</td><td>99.95%</td><td>99.95% עם availability zones, 99.9% בלי (רק Standard/Premium)</td><td>99.95% ב-regional, 99.5% ב-zonal; ל-Autopilot יש גם SLA ברמת ה-Pod</td></tr>
<tr><td>תמיכה בגרסה</td><td>14 חודשי standard + 12 חודשי extended</td><td>~12 חודשים לכל minor (N-2); LTS מוסיף שנה שנייה ב-Premium</td><td>14 חודשי standard; Extended channel עד 24 חודשים</td></tr>
<tr><td>מחיר כשנשארים מאחור</td><td>Extended support: $0.60 לשעה ל-cluster — פי 6, אוטומטית</td><td>צריך Premium tier בשביל LTS</td><td>תקופת ה-extended בתשלום נוסף (בדוק תמחור עדכני)</td></tr>
</table>
<p>השורה האחרונה מפתיעה אנשים בעיקר ב-EKS. Cluster על גרסה ישנה נכנס בשקט ל-extended support, וה-control plane שלו קופץ מ-~$73 ל-~$438 לחודש. חמישים clusters של dev ששכחו מהם הם ~$18k לחודש על כלום. אם מגדירים ל-cluster את <code>upgradePolicy.supportType</code> ל-<code>STANDARD</code>, ה-EKS משדרג אותו אוטומטית בסוף ה-standard support, ולא מחייב אותך בתוספת.</p>
<p>הפקודות האלה אומרות לך איפה אתה עומד: הגרסה ומדיניות התמיכה ב-EKS, מה חוסם את ה-upgrade, והגרסאות הזמינות ב-AKS וב-GKE:</p>
<pre>aws eks describe-cluster --name prod --query 'cluster.{v:version,support:upgradePolicy.supportType}'
aws eks list-insights --cluster-name prod        # upgrade blockers: deprecated APIs, add-on versions
az aks get-upgrades -g rg-prod -n aks-prod -o table
gcloud container get-server-config --region europe-west1 --format='yaml(channels)'</pre>
<blockquote>💡 מהשטח: כל ענן משדרג אחרת. GKE משדרג אותך אוטומטית (release channels, עם maintenance windows ו-exclusions). EKS אף פעם לא משדרג את ה-control plane עד סוף התמיכה. ב-AKS יש auto-upgrade channels שבוחרים להפעיל (patch, stable, rapid, node-image). לכן אותה "משמעת upgrades" נראית שונה מאוד בכל ענן. התהליך עצמו נמצא ב-<code>k8s-day2-upgrades</code> (<a href="#/lesson/k8s-day2-upgrades">לשיעור</a>).</blockquote>
<p>ה-control plane שלהם. ה-nodes הם משא ומתן מעניין יותר.</p>`
      }
    },
    {
      h: { en: "How much of the nodes do you still own?", he: "כמה מה-nodes עדיין שלך?" },
      body: {
        en: `<p>Each row in this table gives the provider more of the work, from VMs that you patch yourself to no nodes at all:</p>
<table>
<tr><th>Level of management</th><th>EKS</th><th>AKS</th><th>GKE</th></tr>
<tr><td>You manage VMs</td><td>Self-managed node groups (ASG)</td><td>—</td><td>—</td></tr>
<tr><td>Managed pools, you pick sizes</td><td>Managed node groups</td><td>Node pools (VMSS), system vs user pools</td><td>Standard node pools</td></tr>
<tr><td>Autoscaler picks instance types</td><td>Karpenter (you run it) or <strong>EKS Auto Mode</strong> (AWS runs Karpenter, core add-ons and node OS, for a per-instance management fee on top of EC2)</td><td><strong>NAP</strong> (Node Auto Provisioning, Karpenter-based); <strong>AKS Automatic</strong> bundles it with opinionated defaults</td><td>Node auto-provisioning / ComputeClasses</td></tr>
<tr><td>No nodes at all, pay per pod</td><td>Fargate (1 pod per micro-VM, no DaemonSets, no GPUs)</td><td>Virtual nodes (ACI)</td><td><strong>Autopilot</strong>: billed on pod requests; Google owns nodes, security posture, upgrades</td></tr>
</table>
<p>The bottom row changes your design. With Autopilot or Fargate there are no privileged Pods and no access to the host. Requests are mandatory (Autopilot raises them to its minimums), and DaemonSets are limited. That's great for application teams, and a problem if your security agent needs <code>hostPID</code>.</p>
<blockquote>⚠️ Production tip: on AKS, keep a dedicated <strong>system node pool</strong> (with the <code>CriticalAddonsOnly</code> taint) for CoreDNS, metrics-server and konnectivity. If there's only one pool and a user workload starves it, the DNS of the cluster goes down with it.</blockquote>
<p>Whoever owns the node, each Pod on it needs an IP. This is where many clusters hit their first wall.</p>`,
        he: `<p>כל שורה בטבלה מעבירה עוד מהעבודה לספק, מ-VMs שאתה עושה להם patching לבד ועד בלי nodes בכלל:</p>
<table>
<tr><th>רמת ניהול</th><th>EKS</th><th>AKS</th><th>GKE</th></tr>
<tr><td>אתה מנהל VMs</td><td>Self-managed node groups (ASG)</td><td>—</td><td>—</td></tr>
<tr><td>Pools מנוהלים, אתה בוחר גדלים</td><td>Managed node groups</td><td>Node pools (VMSS), system מול user pools</td><td>Standard node pools</td></tr>
<tr><td>ה-autoscaler בוחר instance types</td><td>Karpenter (אתה מריץ) או <strong>EKS Auto Mode</strong> (AWS מריצים את Karpenter, את ה-core add-ons ואת ה-OS של ה-nodes, תמורת management fee לכל instance מעל מחיר ה-EC2)</td><td><strong>NAP</strong> (Node Auto Provisioning, מבוסס Karpenter); <strong>AKS Automatic</strong> אורז את זה עם defaults דעתניים</td><td>Node auto-provisioning / ComputeClasses</td></tr>
<tr><td>בלי nodes בכלל, תשלום לפי Pod</td><td>Fargate (Pod אחד ל-micro-VM, בלי DaemonSets, בלי GPUs)</td><td>Virtual nodes (ACI)</td><td><strong>Autopilot</strong>: חיוב לפי ה-requests של ה-Pods; Google מחזיקים את ה-nodes, ה-security posture וה-upgrades</td></tr>
</table>
<p>השורה התחתונה משנה את התכנון שלך. עם Autopilot או Fargate אין Pods שהם privileged ואין גישה ל-host. Requests הם חובה (Autopilot מעלה אותם למינימום שלו), ו-DaemonSets מוגבלים. זה מעולה לצוותי אפליקציה, ובעיה אם ה-security agent שלך צריך <code>hostPID</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-AKS, החזק <strong>system node pool</strong> ייעודי (עם ה-taint <code>CriticalAddonsOnly</code>) ל-CoreDNS, ל-metrics-server ול-konnectivity. אם יש רק pool אחד ו-workload של משתמש מרעיב אותו, ה-DNS של ה-cluster נופל איתו.</blockquote>
<p>בלי קשר לשאלה של מי ה-node, כל Pod שעליו צריך IP. כאן הרבה clusters נתקעים בפעם הראשונה.</p>`
      }
    },
    {
      h: { en: "Who gives the Pod its IP?", he: "מי נותן ל-Pod את ה-IP?" },
      body: {
        en: `<p>Each cloud answers this differently, and each answer has its own risk:</p>
<table>
<tr><th></th><th>EKS — Amazon VPC CNI</th><th>AKS — Azure CNI Overlay (default today)</th><th>GKE — VPC-native + Dataplane V2</th></tr>
<tr><td>Pod IP from</td><td>The VPC subnet itself (secondary IPs on ENIs)</td><td>A private overlay CIDR, separate from the VNet (flat VNet-IP mode also exists)</td><td>A secondary (alias) range on the subnet</td></tr>
<tr><td>Main risk</td><td>Subnet IP exhaustion; max pods per node limited by ENIs (e.g. ~29 on m5.large without prefix delegation)</td><td>Pods aren't directly routable from on-prem — traffic is SNATed to the node IP</td><td>Pod range sizing: by default a /24 per node (110 pods) — a /20 pod range only fits 16 nodes</td></tr>
<tr><td>Fixes</td><td>Prefix delegation (/28 per ENI slot), custom networking with 100.64.0.0/10 secondary CIDRs</td><td>Plan CIDRs; Azure CNI powered by Cilium for eBPF dataplane &amp; network policy</td><td>Lower max-pods-per-node, add secondary ranges (discontiguous multi-pod CIDR)</td></tr>
<tr><td>NetworkPolicy</td><td>Built into VPC CNI (enable it) or Calico/Cilium</td><td>Cilium or Calico (Azure NPM is being retired)</td><td>Dataplane V2 (Cilium-based eBPF) enforces it natively</td></tr>
</table>
<p>On EKS a Pod takes a real address from your VPC, so a large cluster can empty the subnet. On AKS the addresses come from a private range, so they never run out, but the on-prem network can't reach a Pod directly. On GKE you choose a range in advance, and a small one limits the number of nodes: with a /24 per node, a /20 range is full after 16 nodes.</p>
<p>The fixes are best done when the cluster is created. Here is one for each cloud:</p>
<pre># EKS: turn on prefix delegation (needs Nitro instances)
kubectl set env daemonset aws-node -n kube-system ENABLE_PREFIX_DELEGATION=true
# AKS: overlay + Cilium
az aks create -g rg -n aks --network-plugin azure --network-plugin-mode overlay \\
  --pod-cidr 192.168.0.0/16 --network-dataplane cilium
# GKE: Dataplane V2, smaller per-node pod ranges
gcloud container clusters create prod --region europe-west1 \\
  --enable-dataplane-v2 --enable-ip-alias --default-max-pods-per-node 48</pre>
<blockquote>⚠️ Production tip: AKS <code>kubenet</code> is being retired (March 2028), so migrate to Azure CNI Overlay. Also on AKS, outbound traffic through the default load balancer can run out of SNAT ports at scale. The usual fix is a NAT Gateway on the subnet.</blockquote>
<p>The Pod is running and has an address. Now it wants to read a bucket.</p>`,
        he: `<p>כל ענן עונה על זה אחרת, ולכל תשובה יש סיכון משלה:</p>
<table>
<tr><th></th><th>EKS — Amazon VPC CNI</th><th>AKS — Azure CNI Overlay (ברירת המחדל היום)</th><th>GKE — VPC-native + Dataplane V2</th></tr>
<tr><td>מאיפה ה-IP של ה-Pod</td><td>מה-subnet של ה-VPC עצמו (secondary IPs על ENIs)</td><td>מ-CIDR overlay פרטי, נפרד מה-VNet (קיים גם mode של VNet IPs שטוח)</td><td>מ-range משני (alias) על ה-subnet</td></tr>
<tr><td>הסיכון העיקרי</td><td>מיצוי IPs ב-subnet; מספר Pods מקסימלי ל-node מוגבל לפי ENIs (למשל ~29 ב-m5.large בלי prefix delegation)</td><td>Pods לא ניתנים לניתוב ישיר מ-on-prem — התעבורה עוברת SNAT ל-IP של ה-node</td><td>גודל ה-pod range: כברירת מחדל /24 לכל node (110 Pods) — pod range של /20 מספיק רק ל-16 nodes</td></tr>
<tr><td>פתרונות</td><td>Prefix delegation (/28 לכל slot ב-ENI), custom networking עם secondary CIDRs מ-100.64.0.0/10</td><td>לתכנן CIDRs; Azure CNI powered by Cilium בשביל dataplane של eBPF ו-network policy</td><td>להוריד max-pods-per-node, להוסיף ranges משניים (discontiguous multi-pod CIDR)</td></tr>
<tr><td>NetworkPolicy</td><td>מובנה ב-VPC CNI (צריך להפעיל) או Calico/Cilium</td><td>Cilium או Calico (Azure NPM יוצא משימוש)</td><td>Dataplane V2 (eBPF מבוסס Cilium) אוכף native</td></tr>
</table>
<p>ב-EKS ה-Pod לוקח כתובת אמיתית מה-VPC שלך, ולכן cluster גדול יכול לרוקן את ה-subnet. ב-AKS הכתובות מגיעות מטווח פרטי ולכן לא נגמרות, אבל הרשת ב-on-prem לא יכולה להגיע ל-Pod ישירות. ב-GKE בוחרים טווח מראש, וטווח קטן מגביל את מספר ה-nodes: עם /24 לכל node, טווח של /20 מתמלא אחרי 16 nodes.</p>
<p>את התיקונים הכי טוב לעשות כשיוצרים את ה-cluster. הנה אחד לכל ענן:</p>
<pre># EKS: turn on prefix delegation (needs Nitro instances)
kubectl set env daemonset aws-node -n kube-system ENABLE_PREFIX_DELEGATION=true
# AKS: overlay + Cilium
az aks create -g rg -n aks --network-plugin azure --network-plugin-mode overlay \\
  --pod-cidr 192.168.0.0/16 --network-dataplane cilium
# GKE: Dataplane V2, smaller per-node pod ranges
gcloud container clusters create prod --region europe-west1 \\
  --enable-dataplane-v2 --enable-ip-alias --default-max-pods-per-node 48</pre>
<blockquote>⚠️ טיפ לפרודקשן: ה-<code>kubenet</code> של AKS יוצא משימוש (מרץ 2028), אז עבור ל-Azure CNI Overlay. בנוסף, ב-AKS תעבורה יוצאת דרך ה-load balancer של ברירת המחדל יכולה לגמור את ה-SNAT ports ב-scale. הפתרון הרגיל הוא NAT Gateway על ה-subnet.</blockquote>
<p>ה-Pod רץ ויש לו כתובת. עכשיו הוא רוצה לקרוא bucket.</p>`
      }
    },
    {
      h: { en: "Letting a Pod call the cloud without a key", he: "לתת ל-Pod לקרוא לענן בלי key" },
      body: {
        en: `<p>The requirement is the same everywhere: "this ServiceAccount may read that bucket", with no static key in a Secret. In all three clouds, the Pod's ServiceAccount token is exchanged for short-lived cloud credentials. The details differ:</p>
<table>
<tr><th></th><th>EKS Pod Identity (or IRSA)</th><th>AKS — Microsoft Entra Workload ID</th><th>GKE — Workload Identity Federation for GKE</th></tr>
<tr><td>Mechanism</td><td>Pod Identity agent add-on + an association (cluster, namespace, SA → IAM role). IRSA: OIDC provider + role trust policy + SA annotation</td><td>OIDC issuer on the cluster + federated identity credential on a user-assigned managed identity</td><td>Cluster workload pool <code>PROJECT_ID.svc.id.goog</code>; grant IAM directly to the KSA principal</td></tr>
<tr><td>On the pod</td><td>Nothing (Pod Identity) / <code>eks.amazonaws.com/role-arn</code> annotation (IRSA)</td><td>SA annotation <code>azure.workload.identity/client-id</code> + pod label <code>azure.workload.identity/use: "true"</code></td><td>Nothing for direct grants (older pattern: annotate the KSA to impersonate a GSA)</td></tr>
</table>
<p>Here is the same permission, for the ServiceAccount <code>invoicer</code> in the namespace <code>billing</code>, in each cloud. Notice where the namespace and the ServiceAccount appear in each command:</p>
<pre># EKS Pod Identity
aws eks create-pod-identity-association --cluster-name prod \\
  --namespace billing --service-account invoicer --role-arn arn:aws:iam::111122223333:role/invoicer
# AKS Workload ID
az identity federated-credential create --name invoicer --identity-name id-invoicer -g rg-prod \\
  --issuer "$(az aks show -g rg-prod -n aks-prod --query oidcIssuerProfile.issuerUrl -o tsv)" \\
  --subject system:serviceaccount:billing:invoicer
# GKE: grant a role straight to the Kubernetes SA
gcloud storage buckets add-iam-policy-binding gs://invoices \\
  --role roles/storage.objectViewer \\
  --member "principal://iam.googleapis.com/projects/123456789/locations/global/workloadIdentityPools/my-proj.svc.id.goog/subject/ns/billing/sa/invoicer"</pre>
<p>On a new EKS cluster, prefer Pod Identity over IRSA. There's no OIDC provider to manage for each cluster (IAM limits how many an account can have), the role's trust policy doesn't name a specific cluster, and one role can serve several clusters. IRSA still matters for Fargate and for some older SDKs.</p>
<p>The opposite direction is who may call the Kubernetes API itself. EKS uses <strong>access entries</strong> now, and you no longer edit the <code>aws-auth</code> ConfigMap. AKS integrates with Entra ID and Azure RBAC, and GKE maps Google identities through IAM and RBAC.</p>
<p>What's left is everything that surrounds a cluster on a normal day.</p>`,
        he: `<p>הדרישה זהה בכל מקום: "ה-ServiceAccount הזה רשאי לקרוא את ה-bucket הזה", בלי key סטטי ב-Secret. בשלושת העננים מחליפים את ה-token של ה-ServiceAccount ב-credentials קצרי-חיים לענן. הפרטים שונים:</p>
<table>
<tr><th></th><th>EKS Pod Identity (או IRSA)</th><th>AKS — Microsoft Entra Workload ID</th><th>GKE — Workload Identity Federation for GKE</th></tr>
<tr><td>מנגנון</td><td>Add-on של Pod Identity agent + association (cluster, namespace, SA ← IAM role). IRSA: OIDC provider + trust policy על ה-role + annotation על ה-SA</td><td>OIDC issuer על ה-cluster + federated identity credential על user-assigned managed identity</td><td>Workload pool של ה-cluster <code>PROJECT_ID.svc.id.goog</code>; נותנים IAM ישירות ל-principal של ה-KSA</td></tr>
<tr><td>על ה-Pod</td><td>כלום (Pod Identity) / annotation <code>eks.amazonaws.com/role-arn</code> (IRSA)</td><td>Annotation על ה-SA <code>azure.workload.identity/client-id</code> + label על ה-Pod <code>azure.workload.identity/use: "true"</code></td><td>כלום ב-grant ישיר (התבנית הישנה: annotation על ה-KSA כדי לעשות impersonation ל-GSA)</td></tr>
</table>
<p>הנה אותה הרשאה, ל-ServiceAccount בשם <code>invoicer</code> ב-namespace <code>billing</code>, בכל אחד מהעננים. שים לב איפה ה-namespace וה-ServiceAccount מופיעים בכל פקודה:</p>
<pre># EKS Pod Identity
aws eks create-pod-identity-association --cluster-name prod \\
  --namespace billing --service-account invoicer --role-arn arn:aws:iam::111122223333:role/invoicer
# AKS Workload ID
az identity federated-credential create --name invoicer --identity-name id-invoicer -g rg-prod \\
  --issuer "$(az aks show -g rg-prod -n aks-prod --query oidcIssuerProfile.issuerUrl -o tsv)" \\
  --subject system:serviceaccount:billing:invoicer
# GKE: grant a role straight to the Kubernetes SA
gcloud storage buckets add-iam-policy-binding gs://invoices \\
  --role roles/storage.objectViewer \\
  --member "principal://iam.googleapis.com/projects/123456789/locations/global/workloadIdentityPools/my-proj.svc.id.goog/subject/ns/billing/sa/invoicer"</pre>
<p>ב-cluster חדש של EKS, העדף Pod Identity על פני IRSA. אין OIDC provider לנהל לכל cluster (ל-IAM יש גבול על כמה כאלה ב-account), ה-trust policy של ה-role לא מזכירה cluster מסוים, ו-role אחד יכול לשרת כמה clusters. IRSA עדיין רלוונטי ל-Fargate ולחלק מה-SDKs הישנים.</p>
<p>הכיוון ההפוך הוא מי רשאי לקרוא ל-Kubernetes API עצמו. EKS משתמש היום ב-<strong>access entries</strong>, וכבר לא עורכים את ה-ConfigMap <code>aws-auth</code>. AKS משתלב עם Entra ID ועם Azure RBAC, ו-GKE ממפה זהויות של Google דרך IAM ו-RBAC.</p>
<p>מה שנשאר הוא כל מה שמקיף cluster ביום רגיל.</p>`
      }
    },
    {
      h: { en: "Add-ons, logs, and what bites in each cloud", he: "Add-ons, לוגים, ומה נושך בכל ענן" },
      body: {
        en: `<p>The last comparison is about who installs and upgrades the parts around the cluster. Look at the Logs row, because the defaults are opposite:</p>
<table>
<tr><th></th><th>EKS</th><th>AKS</th><th>GKE</th></tr>
<tr><td>Managed add-ons</td><td>EKS add-ons: vpc-cni, coredns, kube-proxy, ebs-csi, pod-identity-agent, observability agents — <em>you</em> bump their versions (Auto Mode does it for you)</td><td>Extensions &amp; add-ons: KEDA, Istio-based service mesh, app routing (Gateway API; the NGINX version ended in November 2026), Key Vault CSI, Flux GitOps</td><td>Most core components managed and upgraded with the cluster; Gateway API controller, Config Sync, Backup for GKE</td></tr>
<tr><td>Logs</td><td>Control plane logs (api, audit, authenticator, controllerManager, scheduler) are <strong>off by default</strong> → CloudWatch</td><td>Diagnostic settings → Log Analytics (audit logs cost real money at volume)</td><td>Cloud Logging on by default, system + workload logs</td></tr>
<tr><td>Metrics</td><td>CloudWatch Container Insights, Amazon Managed Prometheus/Grafana</td><td>Azure Monitor managed Prometheus + Managed Grafana, Container Insights</td><td>Cloud Monitoring, Managed Service for Prometheus (on by default in new clusters)</td></tr>
</table>
<p>On EKS, nobody recorded the audit log unless somebody turned it on. You usually find that out during an investigation.</p>
<p>Finally, here is what goes wrong most often in each one:</p>
<ul>
<li><strong>EKS</strong>: billing for extended support, and subnets that run out of IPs with the VPC CNI. Add-on versions fall behind because nobody owns them. Manage access to the cluster explicitly with access entries, and don't rely on whoever created it. Traffic between Pods in different AZs costs money.</li>
<li><strong>AKS</strong>: don't edit the <code>MC_*</code> node resource group by hand, because AKS manages it. The Free tier has no SLA, so don't run prod on it. Watch for SNAT exhaustion. In upgrades, a small <code>max-surge</code> is slow, and a big one can exceed your VM quota.</li>
<li><strong>GKE</strong>: upgrades are forced at the end of support, so set maintenance windows and exclusions, or a patch will land on Black Friday. The size of the pod CIDR is hard to change later. Autopilot rejects privileged workloads and rewrites requests. Zonal clusters have a lower SLA, and their control plane is unavailable during its own upgrade.</li>
</ul>
<blockquote>💡 Real world: the "right" choice is usually the cloud where the rest of your systems are. IAM, networking, data gravity and the committed-spend discount matter more than the differences between the managed services. Multi-cloud Kubernetes is a portability tax that you pay every day, for an exit you may never take.</blockquote>
<p>So does it matter which cloud? For the YAML, hardly. For the bill, the subnets, the identities and the upgrades, a lot. If you already have a cluster, check two things today: its support policy, and how many free IPs are left. Then continue to <a href="#/lesson/k8s-day2-upgrades">Kubernetes upgrades</a> and <a href="#/lesson/k8s-cost">Kubernetes cost</a>.</p>`,
        he: `<p>ההשוואה האחרונה היא מי מתקין ומשדרג את החלקים שמסביב ל-cluster. הסתכל על השורה של הלוגים, כי ברירות המחדל הפוכות:</p>
<table>
<tr><th></th><th>EKS</th><th>AKS</th><th>GKE</th></tr>
<tr><td>Add-ons מנוהלים</td><td>EKS add-ons: vpc-cni, coredns, kube-proxy, ebs-csi, pod-identity-agent, agents של observability — <em>אתה</em> מעלה את הגרסאות שלהם (Auto Mode עושה את זה בשבילך)</td><td>Extensions ו-add-ons: KEDA, service mesh מבוסס Istio, app routing (Gateway API; גרסת ה-NGINX הסתיימה בנובמבר 2026), Key Vault CSI, Flux GitOps</td><td>רוב רכיבי הליבה מנוהלים ומשודרגים עם ה-cluster; Gateway API controller, Config Sync, Backup for GKE</td></tr>
<tr><td>Logs</td><td>הלוגים של ה-control plane (api, audit, authenticator, controllerManager, scheduler) <strong>כבויים כברירת מחדל</strong>, היעד הוא CloudWatch</td><td>Diagnostic settings ← Log Analytics (audit logs עולים כסף אמיתי בנפח)</td><td>Cloud Logging פעיל כברירת מחדל, לוגים של המערכת ושל ה-workloads</td></tr>
<tr><td>Metrics</td><td>CloudWatch Container Insights, Amazon Managed Prometheus/Grafana</td><td>Azure Monitor managed Prometheus + Managed Grafana, Container Insights</td><td>Cloud Monitoring, Managed Service for Prometheus (פעיל כברירת מחדל ב-clusters חדשים)</td></tr>
</table>
<p>ב-EKS אף אחד לא שמר את ה-audit log אלא אם מישהו הפעיל אותו. בדרך כלל מגלים את זה באמצע חקירה.</p>
<p>ולבסוף, מה שמשתבש הכי הרבה בכל אחד:</p>
<ul>
<li><strong>EKS</strong>: חיוב על extended support, ו-subnets שנגמרים בהם ה-IPs עם VPC CNI. גרסאות של add-ons נשארות מאחור כי הן לא שייכות לאף אחד. נהל גישה ל-cluster במפורש עם access entries, ואל תסמוך על מי שיצר אותו. תעבורה בין Pods ב-AZs שונים עולה כסף.</li>
<li><strong>AKS</strong>: לא עורכים ידנית את ה-node resource group <code>MC_*</code>, כי AKS מנהל אותו. ב-Free tier אין SLA, אז לא מריצים עליו prod. שים לב ל-SNAT exhaustion. ב-upgrades, <code>max-surge</code> קטן הוא איטי, וגדול יכול לחרוג מה-quota של ה-VMs.</li>
<li><strong>GKE</strong>: ה-upgrades כפויים בסוף התמיכה, אז הגדר maintenance windows ו-exclusions, אחרת patch ינחת ב-Black Friday. קשה לשנות אחר כך את גודל ה-pod CIDR. Autopilot דוחה workloads שהם privileged ומשכתב requests. ל-clusters שהם zonal יש SLA נמוך יותר, וה-control plane שלהם לא זמין בזמן ה-upgrade שלו.</li>
</ul>
<blockquote>💡 מהשטח: הבחירה ה"נכונה" היא בדרך כלל הענן שבו נמצאות שאר המערכות שלך. IAM, רשת, data gravity וההנחה על committed spend חשובים יותר מההבדלים בין השירותים המנוהלים. Kubernetes multi-cloud הוא מס portability שמשלמים כל יום, בשביל יציאה שאולי אף פעם לא תקרה.</blockquote>
<p>אז האם משנה איזה ענן? ל-YAML, כמעט לא. לחשבון, ל-subnets, לזהויות ול-upgrades, מאוד. אם כבר יש לך cluster, בדוק היום שני דברים: את ה-support policy שלו, וכמה IPs פנויים נשארו. אחר כך המשך אל <a href="#/lesson/k8s-day2-upgrades">upgrades ב-Kubernetes</a> ואל <a href="#/lesson/k8s-cost">עלויות ב-Kubernetes</a>.</p>`
      }
    }
  ],
  diagram: "      control plane            nodes                          pod IPs                 pod -> cloud creds\nEKS   $0.10/h (ext. $0.60)     MNG | Karpenter | Auto Mode    VPC subnet (ENI)        Pod Identity / IRSA\nAKS   free | $0.10 | $0.60     VMSS pools | NAP | Automatic   CNI Overlay (+Cilium)   Entra Workload ID\nGKE   $0.10/h (+free credit)   node pools | NAP | Autopilot   alias range (DPv2)      WIF for GKE",
  handsOn: [
    { cmd: "aws eks describe-addon-versions --kubernetes-version 1.33 --addon-name vpc-cni --query 'addons[0].addonVersions[0:3].addonVersion'", what: { en: "List compatible add-on versions before an EKS upgrade.", he: "להציג גרסאות add-on תואמות לפני upgrade ב-EKS." } },
    { cmd: "kubectl get node -o custom-columns=NAME:.metadata.name,PODS:.status.allocatable.pods", what: { en: "See the real max-pods per node — on EKS it reveals the ENI/IP limit.", he: "לראות את ה-max-pods האמיתי לכל node — ב-EKS זה חושף את מגבלת ה-ENI/IP." } },
    { cmd: "az aks show -g rg-prod -n aks-prod --query '{tier:sku.tier,net:networkProfile.networkPluginMode,oidc:oidcIssuerProfile.enabled,wi:securityProfile.workloadIdentity.enabled}'", what: { en: "One-line AKS posture check: tier (SLA), overlay mode, OIDC + Workload ID.", he: "בדיקת posture של AKS בשורה אחת: tier (SLA), overlay mode, OIDC + Workload ID." } },
    { cmd: "gcloud container clusters describe prod --region europe-west1 --format='yaml(releaseChannel,maintenancePolicy,workloadIdentityConfig,networkConfig.datapathProvider)'", what: { en: "GKE: release channel, maintenance windows, workload pool and dataplane.", he: "GKE: release channel, maintenance windows, workload pool ו-dataplane." } }
  ],
  mnemonic: {
    en: "Compare the five that bite — Price, Patching, Pods (nodes), Pod IPs, Pod identity — not the logos.",
    he: "משווים את החמישה שנושכים — Price, Patching, Pods (nodes), Pod IPs, Pod identity — לא את הלוגואים."
  },
  pitfalls: [
    { en: "Forgetting EKS extended support: old clusters cost 6x the control plane fee automatically. Track versions in a dashboard or set the support policy to STANDARD.", he: "לשכוח את ה-extended support של EKS: clusters ישנים עולים פי 6 על ה-control plane, אוטומטית. תעקוב אחרי גרסאות ב-dashboard או תגדיר את ה-support policy ל-STANDARD." },
    { en: "Sizing the subnet/pod range for today: VPC CNI eats a VPC IP per pod, GKE reserves a /24 per node by default. Running out of IPs blocks scale-out exactly at peak.", he: "לתכנן את ה-subnet/pod range לפי היום: VPC CNI אוכל IP של ה-VPC לכל Pod, GKE שומר /24 לכל node כברירת מחדל. כשנגמרים ה-IPs, ה-scale-out נחסם בדיוק בשיא." },
    { en: "Running production on AKS Free tier or a GKE zonal cluster and assuming a 99.95% control plane SLA.", he: "להריץ production על AKS Free tier או על cluster zonal ב-GKE ולהניח שיש SLA של 99.95% ל-control plane." },
    { en: "Still mounting cloud access keys as Kubernetes Secrets when Pod Identity / Workload ID / WIF exist — those keys leak through logs, backups and laptops.", he: "להמשיך להרכיב access keys של הענן כ-Kubernetes Secrets כשיש Pod Identity / Workload ID / WIF — ה-keys האלה דולפים דרך לוגים, גיבויים ולפטופים." }
  ],
  interview: [
    {
      q: { en: "How do pods get cloud credentials on EKS, AKS and GKE, and why not just use a Secret?", he: "איך Pods מקבלים credentials לענן ב-EKS, AKS ו-GKE, ולמה לא פשוט Secret?" },
      a: { en: "All three exchange the pod's projected ServiceAccount token for short-lived cloud credentials: EKS Pod Identity (agent + association) or IRSA (OIDC + AssumeRoleWithWebIdentity); AKS Entra Workload ID (federated credential on a managed identity); GKE Workload Identity Federation (IAM granted directly to the KSA principal). A static key in a Secret never expires, is readable by anyone with Secret access in the namespace, and ends up in backups — short-lived federated tokens remove the thing to steal.", he: "שלושתם מחליפים את ה-ServiceAccount token המוקרן של ה-Pod ב-credentials קצרי חיים לענן: EKS Pod Identity (agent + association) או IRSA (OIDC + AssumeRoleWithWebIdentity); AKS Entra Workload ID (federated credential על managed identity); GKE Workload Identity Federation (IAM ישירות ל-principal של ה-KSA). Key סטטי ב-Secret לא פג אף פעם, קריא לכל מי שיש לו גישה ל-Secrets ב-namespace, ונגמר בגיבויים — tokens קצרי חיים מעלימים את הדבר שאפשר לגנוב." }
    },
    {
      q: { en: "Your EKS bill jumped by ~$365/month per cluster for a dozen clusters. What happened?", he: "חשבון ה-EKS קפץ ב-~$365 לחודש לכל cluster, בתריסר clusters. מה קרה?" },
      a: { en: "Those clusters passed end of standard support (14 months after the version's EKS release) and entered extended support at $0.60/h instead of $0.10/h. Fix: upgrade them (check EKS upgrade insights for deprecated APIs and add-on compatibility first), delete the abandoned ones, and set the upgrade policy to STANDARD for non-prod so they auto-upgrade instead of billing.", he: "ה-clusters האלה עברו את סוף ה-standard support (14 חודשים אחרי שחרור הגרסה ב-EKS) ונכנסו ל-extended support ב-$0.60 לשעה במקום $0.10. התיקון: לשדרג אותם (קודם לבדוק ב-EKS upgrade insights APIs שהוצאו משימוש ותאימות add-ons), למחוק את הנטושים, ולהגדיר upgrade policy של STANDARD ל-non-prod כדי שישודרגו אוטומטית במקום לחייב." }
    }
  ],
  quiz: [
    {
      q: { en: "Which AKS tier has no financially backed control plane SLA?", he: "באיזה tier של AKS אין SLA מגובה כספית ל-control plane?" },
      options: [
        { en: "Premium", he: "Premium" },
        { en: "Standard", he: "Standard" },
        { en: "Free", he: "Free" },
        { en: "All tiers have the same SLA", he: "לכל ה-tiers יש אותו SLA" }
      ],
      answer: 2,
      explain: { en: "Free tier is fine for dev/test; Standard ($0.10/h) gives 99.95% with AZs (99.9% without); Premium adds LTS.", he: "Free tier בסדר ל-dev/test; Standard ($0.10 לשעה) נותן 99.95% עם AZs (99.9% בלי); Premium מוסיף LTS." }
    },
    {
      q: { en: "An EKS cluster can't start new pods even though nodes have free CPU/memory; pods fail with 'failed to assign an IP address'. Most likely cause?", he: "Cluster של EKS לא מצליח להפעיל Pods חדשים למרות שיש CPU/זיכרון פנויים; Pods נכשלים עם 'failed to assign an IP address'. הסיבה הסבירה?" },
      options: [
        { en: "CoreDNS is down", he: "CoreDNS למטה" },
        { en: "VPC CNI ran out of subnet IPs or ENI slots — enable prefix delegation or add subnets/secondary CIDRs", he: "ל-VPC CNI נגמרו IPs ב-subnet או slots ב-ENI — להפעיל prefix delegation או להוסיף subnets/secondary CIDRs" },
        { en: "The control plane is in extended support", he: "ה-control plane ב-extended support" },
        { en: "The Pod Identity agent is missing", he: "חסר Pod Identity agent" }
      ],
      answer: 1,
      explain: { en: "With VPC CNI every pod consumes a real VPC IP, and per-node capacity is bounded by ENIs × IPs per ENI. Prefix delegation hands out /28 blocks per slot, multiplying density.", he: "עם VPC CNI כל Pod צורך IP אמיתי של ה-VPC, והקיבולת לכל node חסומה ב-ENIs × IPs לכל ENI. Prefix delegation מחלק בלוקים של /28 לכל slot ומכפיל את הצפיפות." }
    },
    {
      q: { en: "What does GKE Autopilot bill you for?", he: "על מה GKE Autopilot מחייב אותך?" },
      options: [
        { en: "The VMs you choose, like Standard mode", he: "ה-VMs שאתה בוחר, כמו ב-Standard mode" },
        { en: "Pod resource requests (plus the cluster management fee), with Google managing the nodes", he: "ה-resource requests של ה-Pods (ועוד ה-cluster management fee), כש-Google מנהלים את ה-nodes" },
        { en: "Only network egress", he: "רק network egress" },
        { en: "Nothing — Autopilot is free", he: "כלום — Autopilot חינמי" }
      ],
      answer: 1,
      explain: { en: "Autopilot charges for what pods request (some compute classes bill by node), so oversized requests directly cost money — rightsizing matters even more than on Standard.", he: "Autopilot מחייב לפי מה שה-Pods מבקשים (חלק מה-compute classes מחויבים לפי node), אז requests מנופחים עולים כסף ישירות — rightsizing חשוב אפילו יותר מאשר ב-Standard." }
    },
    {
      q: { en: "Why do new EKS designs prefer Pod Identity over IRSA?", he: "למה תכנונים חדשים ב-EKS מעדיפים Pod Identity על פני IRSA?" },
      options: [
        { en: "IRSA doesn't work with IAM roles", he: "IRSA לא עובד עם IAM roles" },
        { en: "No per-cluster OIDC provider and no cluster-specific trust policy, so one role is reusable across clusters", he: "אין OIDC provider לכל cluster ואין trust policy ספציפית ל-cluster, אז role אחד ניתן לשימוש חוזר בין clusters" },
        { en: "Pod Identity gives pods permanent access keys", he: "Pod Identity נותן ל-Pods access keys קבועים" },
        { en: "IRSA is only for Windows nodes", he: "IRSA הוא רק ל-Windows nodes" }
      ],
      answer: 1,
      explain: { en: "Both issue short-lived credentials; Pod Identity simplifies operations at scale. IRSA is still needed in a few cases (e.g. Fargate).", he: "שניהם מנפיקים credentials קצרי חיים; Pod Identity מפשט את התפעול ב-scale. IRSA עדיין נדרש בכמה מקרים (למשל Fargate)." }
    }
  ],
  playground: "scheduler",
  related: ["k8s-architecture", "k8s-day2-upgrades", "k8s-node-autoprovisioning", "k8s-cost", "cloud-iam-security", "cloud-provider-map", "k8s-security-policy"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "cloud-ai-platforms",
  track: "cloud",
  order: 32,
  icon: "🤖",
  level: 3,
  minutes: 17,
  title: { en: "Cloud AI Platforms: Bedrock, Azure AI Foundry / Azure OpenAI, Vertex AI", he: "פלטפורמות AI בענן: Bedrock, Azure AI Foundry / Azure OpenAI, Vertex AI" },
  tldr: {
    en: "The cloud AI platforms sell frontier models behind your cloud's IAM, network and bill. The infra work is the same on all three: get quota (TPM/RPM) before launch, choose on-demand vs provisioned vs batch per workload, keep traffic private, pin the data region, and add guardrails and cost alarms — the model call itself is the easy part.",
    he: "פלטפורמות ה-AI של העננים מוכרות מודלים מובילים מאחורי ה-IAM, הרשת והחשבונית של הענן שלך. העבודה התשתיתית זהה בשלושתם: להשיג quota (TPM/RPM) לפני ה-launch, לבחור on-demand מול provisioned מול batch לכל workload, לשמור על תעבורה פרטית, לקבע את ה-region של הנתונים, ולהוסיף guardrails ו-alarms על עלות — הקריאה למודל עצמה היא החלק הקל."
  },
  intro: {
    en: `<p>The demo of the new AI feature went well. One API call, a good answer, and the product manager has already set a launch date. Then marketing sends the first email, forty requests a second arrive, and most of the users get a 429.</p>
<p>Calling the model was the easy part. What's missing is infrastructure work that you already know from other services: quotas, capacity, a private network path, data location and cost control. In this lesson we'll go through it on the platforms of AWS, Azure and Google, where it's almost the same. By the end you'll be able to calculate the quota a launch needs, and to choose how to pay for it.</p>`,
    he: `<p>ה-demo של פיצ'ר ה-AI החדש הלך מצוין. קריאת API אחת, תשובה טובה, ומנהל המוצר כבר קבע תאריך launch. ואז השיווק שולח את המייל הראשון, מגיעות ארבעים בקשות בשנייה, ורוב המשתמשים מקבלים 429.</p>
<p>הקריאה למודל הייתה החלק הקל. מה שחסר הוא עבודת תשתית שאתה כבר מכיר משירותים אחרים: quotas, קיבולת, נתיב רשת פרטי, מיקום הנתונים ושליטה בעלות. בשיעור הזה נעבור עליה בפלטפורמות של AWS, של Azure ושל Google, ובשלושתן היא כמעט זהה. בסוף תדע לחשב את ה-quota ש-launch צריך, ולבחור איך לשלם עליו.</p>`
  },
  analogy: {
    en: "Calling a model provider directly is ordering from a restaurant's own website. A cloud AI platform is the same food through your company cafeteria contract: it's on the company card, it arrives through the staff entrance (private networking), legal already signed the contract, and there's a daily meal limit (quota) you must raise before the whole department shows up at once.",
    he: "לקרוא לספק מודל ישירות זה להזמין מהאתר של המסעדה עצמה. פלטפורמת AI בענן זה אותו אוכל דרך חוזה חדר האוכל של החברה: זה על הכרטיס של החברה, זה מגיע דרך כניסת העובדים (private networking), המחלקה המשפטית כבר חתמה, ויש מכסת ארוחות יומית (quota) שצריך להגדיל לפני שכל המחלקה מגיעה ביחד."
  },
  sections: [
    {
      h: { en: "Three platforms, one job", he: "שלוש פלטפורמות, תפקיד אחד" },
      body: {
        en: `<p>All three do the same thing: they put models from several vendors behind your cloud's IAM, network and bill. The table shows what each piece is called. If you're new to this, read the first three rows and come back to the others when you need them:</p>
<table>
<tr><th></th><th>Amazon Bedrock</th><th>Azure AI Foundry + Azure OpenAI</th><th>Google Vertex AI</th></tr>
<tr><td>Flagship models</td><td>Anthropic Claude, Amazon Nova, Meta Llama, Mistral, Cohere, DeepSeek, OpenAI open-weight and more</td><td>OpenAI GPT and reasoning models (Azure OpenAI), plus a large Foundry catalog (Llama, Mistral, DeepSeek, Grok, and others)</td><td>Gemini, plus Model Garden (Claude, Llama, Mistral, open models you deploy on endpoints)</td></tr>
<tr><td>Unit of deployment</td><td>Call a model ID or an <em>inference profile</em> (cross-region: <code>us.</code>/<code>eu.</code>/<code>global.</code> prefixes)</td><td>You create a named <em>deployment</em> of a model in a resource, with a deployment type</td><td>Call a publisher model on a regional or global endpoint; self-deploy open models to an endpoint</td></tr>
<tr><td>Capacity options</td><td>On-demand, cross-region inference, Provisioned Throughput (model units), batch</td><td>Standard / Global Standard / Data Zone Standard, Provisioned (PTU: global, data zone, regional), Global/Data Zone Batch</td><td>Pay-as-you-go (dynamic shared quota for Gemini), Provisioned Throughput (GSUs), batch prediction</td></tr>
<tr><td>Managed RAG</td><td>Knowledge Bases (vector store: OpenSearch Serverless, Aurora pgvector, S3 Vectors, Pinecone…)</td><td>Azure AI Search ("on your data"), Foundry knowledge tools</td><td>Vertex AI RAG Engine, Vertex AI Search</td></tr>
<tr><td>Agents</td><td>AgentCore (runtime, memory, gateway, identity); the older Bedrock Agents is closed to new customers</td><td>Foundry Agent Service</td><td>Vertex AI Agent Engine, Agent Development Kit (ADK)</td></tr>
<tr><td>Safety layer</td><td>Guardrails (content filters, denied topics, PII redaction, contextual grounding checks)</td><td>Content filters (on by default), Prompt Shields, groundedness detection</td><td>Safety settings, Model Armor</td></tr>
</table>
<p>The names and catalogs change every quarter, so check the docs before you rely on one. Azure AI Foundry is now called Microsoft Foundry, for example, and Google's documentation now presents Vertex AI under the Gemini platform. The infrastructure checklist below doesn't change.</p>
<p>The first item on it is the one that failed our launch.</p>`,
        he: `<p>שלושתן עושות אותו דבר: הן שמות מודלים של כמה ספקים מאחורי ה-IAM, הרשת והחשבונית של הענן שלך. הטבלה מראה איך קוראים לכל חלק. אם זה חדש לך, קרא את שלוש השורות הראשונות וחזור לשאר כשתצטרך:</p>
<table>
<tr><th></th><th>Amazon Bedrock</th><th>Azure AI Foundry + Azure OpenAI</th><th>Google Vertex AI</th></tr>
<tr><td>מודלים מובילים</td><td>Anthropic Claude, Amazon Nova, Meta Llama, Mistral, Cohere, DeepSeek, מודלי open-weight של OpenAI ועוד</td><td>מודלי GPT ו-reasoning של OpenAI (Azure OpenAI), ועוד catalog גדול ב-Foundry (Llama, Mistral, DeepSeek, Grok ואחרים)</td><td>Gemini, ועוד Model Garden (Claude, Llama, Mistral, מודלים פתוחים שעושים להם deploy על endpoints)</td></tr>
<tr><td>יחידת ה-deployment</td><td>קוראים ל-model ID או ל-<em>inference profile</em> (cross-region: prefixes של <code>us.</code>/<code>eu.</code>/<code>global.</code>)</td><td>יוצרים <em>deployment</em> עם שם למודל בתוך resource, עם deployment type</td><td>קוראים למודל של publisher על endpoint אזורי או גלובלי; מודלים פתוחים מעלים ל-endpoint בעצמך</td></tr>
<tr><td>אפשרויות קיבולת</td><td>On-demand, cross-region inference, Provisioned Throughput (model units), batch</td><td>Standard / Global Standard / Data Zone Standard, Provisioned (PTU: global, data zone, regional), Global/Data Zone Batch</td><td>Pay-as-you-go (dynamic shared quota ל-Gemini), Provisioned Throughput (GSUs), batch prediction</td></tr>
<tr><td>RAG מנוהל</td><td>Knowledge Bases (vector store: OpenSearch Serverless, Aurora pgvector, S3 Vectors, Pinecone…)</td><td>Azure AI Search ("on your data"), כלי knowledge של Foundry</td><td>Vertex AI RAG Engine, Vertex AI Search</td></tr>
<tr><td>Agents</td><td>AgentCore (runtime, memory, gateway, identity); ה-Bedrock Agents הישן סגור ללקוחות חדשים</td><td>Foundry Agent Service</td><td>Vertex AI Agent Engine, Agent Development Kit (ADK)</td></tr>
<tr><td>שכבת בטיחות</td><td>Guardrails (content filters, denied topics, PII redaction, contextual grounding checks)</td><td>Content filters (פעילים כברירת מחדל), Prompt Shields, groundedness detection</td><td>Safety settings, Model Armor</td></tr>
</table>
<p>השמות וה-catalogs משתנים כל רבעון, אז בדוק ב-docs לפני שאתה מסתמך עליהם. למשל, Azure AI Foundry נקרא היום Microsoft Foundry, והתיעוד של Google מציג היום את Vertex AI תחת Gemini platform. ה-checklist התשתיתי שבהמשך לא משתנה.</p>
<p>הפריט הראשון בו הוא זה שהפיל את ה-launch שלנו.</p>`
      }
    },
    {
      h: { en: "The 429 on launch day", he: "ה-429 ביום ה-launch" },
      body: {
        en: `<p>Every platform counts two things. <strong>TPM</strong> is tokens per minute, input + output, and <code>max_tokens</code> is often counted against the limit already when the request arrives. <strong>RPM</strong> is requests per minute. Both are per model, per region and per account, subscription or project. If you exceed either of them you get <code>429 ThrottlingException</code>, <code>429 Too Many Requests</code> or <code>RESOURCE_EXHAUSTED</code>, depending on the cloud.</p>
<p>Where the limit is set, and how you raise it, differs:</p>
<ul>
<li><strong>Bedrock</strong>: the quotas are in Service Quotas, per model and region, with separate ones for cross-region profiles. Request an increase there or through support. New accounts often start low, and a big increase can take days.</li>
<li><strong>Azure OpenAI</strong>: TPM is assigned per model, region and subscription, and you divide it between your deployments. RPM is derived from TPM (~6 RPM per 1,000 TPM for many chat models). You ask for more with the quota request form.</li>
<li><strong>Vertex AI</strong>: newer Gemini models use a <strong>dynamic shared quota</strong>. There's no limit per project, but you can get a 429 when the shared pool is busy, and only Provisioned Throughput is a guarantee. Other models still have quotas per project in the console.</li>
</ul>
<p>The first two commands show what you have today. The last line is the calculation that should have been done before the email:</p>
<pre># AWS: what can I actually use?
aws service-quotas list-service-quotas --service-code bedrock \\
  --query "Quotas[?contains(QuotaName,'tokens per minute')].[QuotaName,Value]" --output table
# Azure: how much quota is left per model in a region
az cognitiveservices usage list --location swedencentral -o table
# Size it: 40 req/s peak × (1,500 in + 500 out tokens) × 60 = 4.8M TPM  ← request this BEFORE launch</pre>
<p>Forty requests a second look small. They come to 4.8 million tokens a minute, and a new account may have a small part of that.</p>
<blockquote>⚠️ Production tip: retries in the client with exponential backoff and jitter are mandatory, but they don't create capacity. Before a launch, calculate peak RPS × tokens per request × 60, compare it to the quota, and request the difference weeks ahead. Spread the load with cross-region inference or Global deployments, where your data-residency rules allow it.</blockquote>
<p>A quota is only permission to use capacity. The next decision is how you buy it.</p>`,
        he: `<p>כל פלטפורמה סופרת שני דברים. <strong>TPM</strong> הוא tokens לדקה, input + output, והרבה פעמים <code>max_tokens</code> נספר מול הגבול כבר כשהבקשה מגיעה. <strong>RPM</strong> הוא בקשות לדקה. שניהם נמדדים לכל מודל, לכל region ולכל account, subscription או project. אם חורגים מאחד מהם מקבלים <code>429 ThrottlingException</code>, <code>429 Too Many Requests</code> או <code>RESOURCE_EXHAUSTED</code>, תלוי בענן.</p>
<p>המקום שבו הגבול מוגדר, והדרך להעלות אותו, שונים:</p>
<ul>
<li><strong>Bedrock</strong>: ה-quotas נמצאים ב-Service Quotas, לכל מודל ו-region, ונפרדים ל-cross-region profiles. מבקשים הגדלה שם או דרך support. Accounts חדשים מתחילים הרבה פעמים נמוך, והגדלה משמעותית יכולה לקחת ימים.</li>
<li><strong>Azure OpenAI</strong>: ה-TPM מוקצה לכל מודל, region ו-subscription, ואתה מחלק אותו בין ה-deployments שלך. ה-RPM נגזר מה-TPM (~6 RPM לכל 1,000 TPM בהרבה מודלי chat). מבקשים עוד בטופס בקשת quota.</li>
<li><strong>Vertex AI</strong>: מודלי Gemini חדשים משתמשים ב-<strong>dynamic shared quota</strong>. אין גבול לכל project, אבל אפשר לקבל 429 כשה-pool המשותף עמוס, ורק Provisioned Throughput הוא הבטחה. למודלים אחרים עדיין יש quotas לכל project ב-console.</li>
</ul>
<p>שתי הפקודות הראשונות מראות מה יש לך היום. השורה האחרונה היא החישוב שהיה צריך לעשות לפני המייל:</p>
<pre># AWS: what can I actually use?
aws service-quotas list-service-quotas --service-code bedrock \\
  --query "Quotas[?contains(QuotaName,'tokens per minute')].[QuotaName,Value]" --output table
# Azure: how much quota is left per model in a region
az cognitiveservices usage list --location swedencentral -o table
# Size it: 40 req/s peak × (1,500 in + 500 out tokens) × 60 = 4.8M TPM  ← request this BEFORE launch</pre>
<p>ארבעים בקשות בשנייה נראות מעט. הן מגיעות ל-4.8 מיליון tokens לדקה, ול-account חדש יש אולי חלק קטן מזה.</p>
<blockquote>⚠️ טיפ לפרודקשן: retries בצד ה-client עם exponential backoff ו-jitter הם חובה, אבל הם לא יוצרים קיבולת. לפני launch, חשב peak RPS × tokens לבקשה × 60, השווה ל-quota, ובקש את ההפרש שבועות מראש. פזר את העומס עם cross-region inference או Global deployments, איפה שכללי ה-data residency שלך מאפשרים.</blockquote>
<p>Quota היא רק רשות להשתמש בקיבולת. ההחלטה הבאה היא איך קונים אותה.</p>`
      }
    },
    {
      h: { en: "On-demand, reserved or overnight?", he: "On-demand, שמור, או בלילה?" },
      body: {
        en: `<p>There are four ways to pay, and one product usually needs more than one of them:</p>
<table>
<tr><th>Mode</th><th>You pay</th><th>Good for</th><th>Watch out</th></tr>
<tr><td>On-demand / pay-as-you-go</td><td>Per input/output token (output is typically several times pricier)</td><td>Spiky or unknown traffic, prototypes</td><td>Throttling at peak; no latency guarantee</td></tr>
<tr><td>Provisioned throughput (Bedrock model units, Azure PTUs, Vertex GSUs)</td><td>Per unit per hour, usually with a term commitment (Azure PTU reservations monthly/yearly; Bedrock 1 or 6 months; Vertex from 1 week up)</td><td>Steady high volume, predictable latency, custom/fine-tuned models</td><td>You pay when idle; sizing in units is model-specific — use the vendor's capacity calculator</td></tr>
<tr><td>Batch</td><td>Typically ~50% off on-demand</td><td>Evals, backfills, document enrichment, embeddings of a corpus</td><td>Async: results within a window (often up to 24 h), not for users waiting</td></tr>
<tr><td>Prompt caching</td><td>Cached input tokens billed at a steep discount</td><td>Long, repeated system prompts / documents</td><td>Needs a stable prefix; check per-model support</td></tr>
</table>
<p>To choose, ask whether a person is waiting for the answer. If nobody is, use batch and pay about half. If somebody is, start on-demand, and add provisioned capacity only for the part of the load that is always there. Prompt caching helps in both cases when the start of the prompt repeats.</p>
<blockquote>💡 Real world: a common mix is chat on on-demand with a small provisioned floor for the busiest model, nightly enrichment on batch at half the price, and prompt caching on the 6k-token system prompt. It routinely cuts the bill by 40-60% compared to everything on on-demand.</blockquote>
<p>If you <strong>host a model yourself or fine-tune one</strong>, you have to find the GPUs, and that's a separate market:</p>
<ul>
<li><strong>AWS</strong>: On-Demand Capacity Reservations, <strong>EC2 Capacity Blocks for ML</strong> (GPU instances reserved for a fixed window in the future), Savings Plans and Spot.</li>
<li><strong>Azure</strong>: on-demand capacity reservations, reserved instances and Spot VMs.</li>
<li><strong>GCP</strong>: reservations, committed use discounts, Spot VMs, and the Dynamic Workload Scheduler (flex-start and calendar mode).</li>
</ul>
<p>Spot is great for batch and for training with checkpoints, and terrible for inference that is sensitive to latency. High-end GPUs are often short in a given region, so reserve them before you promise a date.</p>
<p>Now the capacity is there. Next the security team asks where the prompts go.</p>`,
        he: `<p>יש ארבע דרכים לשלם, ומוצר אחד בדרך כלל צריך יותר מאחת:</p>
<table>
<tr><th>Mode</th><th>משלמים</th><th>מתאים ל</th><th>להיזהר</th></tr>
<tr><td>On-demand / pay-as-you-go</td><td>לכל token של input/output (output בדרך כלל יקר כמה מונים)</td><td>תעבורה קופצנית או לא ידועה, prototypes</td><td>Throttling בשיא; אין הבטחת latency</td></tr>
<tr><td>Provisioned throughput (model units ב-Bedrock, PTUs ב-Azure, GSUs ב-Vertex)</td><td>לכל יחידה לשעה, בדרך כלל עם התחייבות לתקופה (reservations של PTU ב-Azure חודשיות/שנתיות; Bedrock חודש או 6 חודשים; Vertex משבוע ומעלה)</td><td>נפח גבוה ויציב, latency צפוי, מודלים custom/fine-tuned</td><td>משלמים גם כשזה idle; ה-sizing ביחידות תלוי מודל — תשתמש ב-capacity calculator של הספק</td></tr>
<tr><td>Batch</td><td>בדרך כלל ~50% הנחה מ-on-demand</td><td>Evals, backfills, העשרת מסמכים, embeddings ל-corpus</td><td>אסינכרוני: תוצאות בתוך חלון (הרבה פעמים עד 24 שעות), לא למשתמשים שמחכים</td></tr>
<tr><td>Prompt caching</td><td>Input tokens שב-cache מחויבים בהנחה גדולה</td><td>System prompts / מסמכים ארוכים שחוזרים</td><td>צריך prefix יציב; תבדוק תמיכה לכל מודל</td></tr>
</table>
<p>כדי לבחור, שאל אם אדם מחכה לתשובה. אם אף אחד לא מחכה, השתמש ב-batch ושלם בערך חצי. אם מישהו מחכה, התחל ב-on-demand, והוסף provisioned רק לחלק של העומס שקיים תמיד. Prompt caching עוזר בשני המקרים כשתחילת ה-prompt חוזרת על עצמה.</p>
<blockquote>💡 מהשטח: תמהיל נפוץ הוא chat על on-demand עם רצפת provisioned קטנה למודל העמוס ביותר, העשרה לילית על batch בחצי מחיר, ו-prompt caching על ה-system prompt של 6k tokens. הוא מוריד באופן קבוע 40-60% מהחשבון לעומת הכול ב-on-demand.</blockquote>
<p>אם אתה <strong>מריץ מודל בעצמך או עושה fine-tuning</strong>, צריך למצוא GPUs, וזה שוק נפרד:</p>
<ul>
<li><strong>AWS</strong>: On-Demand Capacity Reservations, <strong>EC2 Capacity Blocks for ML</strong> (שריון GPU instances לחלון קבוע בעתיד), Savings Plans ו-Spot.</li>
<li><strong>Azure</strong>: on-demand capacity reservations, reserved instances ו-Spot VMs.</li>
<li><strong>GCP</strong>: reservations, committed use discounts, Spot VMs וה-Dynamic Workload Scheduler (flex-start ו-calendar mode).</li>
</ul>
<p>Spot מעולה ל-batch ול-training עם checkpoints, ונורא ל-inference שרגיש ל-latency. GPUs מהשורה הראשונה חסרים הרבה פעמים ב-region מסוים, אז שריין אותם לפני שאתה מבטיח תאריך.</p>
<p>הקיבולת כבר שם. עכשיו צוות האבטחה שואל לאן ה-prompts הולכים.</p>`
      }
    },
    {
      h: { en: "Where do the prompts go?", he: "לאן ה-prompts הולכים?" },
      body: {
        en: `<p>All three platforms promise that <strong>your prompts and completions aren't used to train the foundation models</strong>, and that the model's vendor doesn't get your data. The details below the headline are what your compliance team needs:</p>
<ul>
<li><strong>Residency</strong>: a regional deployment processes the data in its region. <em>Global</em> routing (Bedrock <code>global.</code> profiles, Azure Global Standard, the Vertex global endpoint) may process it anywhere. In between there are geographic options (Bedrock <code>eu.</code>/<code>us.</code> profiles, Azure Data Zone). Choose for each workload. PII from the EU usually means an option that stays in a geography.</li>
<li><strong>Retention</strong>: Azure OpenAI may store prompts for abuse monitoring, unless you were approved for modified abuse monitoring. In Vertex AI, zero data retention requires turning off specific caching and logging features. Bedrock doesn't store prompts by default, but <em>your own</em> model invocation logging (to S3 or CloudWatch) does. Protect that log like production data.</li>
<li><strong>Private networking</strong>: in AWS, an interface VPC endpoint (PrivateLink) for <code>bedrock-runtime</code>. In Azure, a private endpoint on the AI resource with <code>publicNetworkAccess: Disabled</code>. In GCP, Private Service Connect with a VPC Service Controls perimeter that stops data exfiltration.</li>
<li><strong>Identity</strong>: use IAM roles, managed identities or service accounts, and not API keys. Where the platform allows it, disable keys completely (in Azure, <code>disableLocalAuth</code>).</li>
</ul>
<p>Here is the private path for Bedrock in Terraform. The comment at the end is the part that enforces it:</p>
<pre>resource "aws_vpc_endpoint" "bedrock_runtime" {
  vpc_id              = aws_vpc.main.id
  service_name        = "com.amazonaws.eu-central-1.bedrock-runtime"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = aws_subnet.private[*].id
  security_group_ids  = [aws_security_group.bedrock_ep.id]
  private_dns_enabled = true
}
# IAM: allow only specific models + only via the endpoint
# "Condition": { "StringEquals": { "aws:sourceVpce": "vpce-0abc123" } }</pre>
<p>With <code>private_dns_enabled</code>, the application's code doesn't change: the same hostname now resolves to private addresses in your subnets. The IAM condition then rejects any call that didn't come through this endpoint.</p>
<p>One question is still open. Do you need such a platform at all?</p>`,
        he: `<p>שלוש הפלטפורמות מבטיחות ש<strong>ה-prompts וה-completions שלך לא משמשים לאימון ה-foundation models</strong>, ושספק המודל לא מקבל את הנתונים שלך. צוות ה-compliance שלך צריך את הפרטים שמתחת לכותרת:</p>
<ul>
<li><strong>Residency</strong>: deployment אזורי מעבד את הנתונים ב-region שלו. ניתוב <em>global</em> (profiles של <code>global.</code> ב-Bedrock, Global Standard ב-Azure, ה-global endpoint ב-Vertex) יכול לעבד אותם בכל מקום. באמצע יש אפשרויות גיאוגרפיות (profiles של <code>eu.</code>/<code>us.</code> ב-Bedrock, Data Zone ב-Azure). בוחרים לכל workload. PII מאירופה בדרך כלל דורש אפשרות שנשארת באזור הגיאוגרפי.</li>
<li><strong>Retention</strong>: Azure OpenAI עשוי לשמור prompts בשביל abuse monitoring, אלא אם אושרת ל-modified abuse monitoring. ב-Vertex AI, zero data retention דורש לכבות פיצ'רים מסוימים של caching ושל logging. Bedrock לא שומר prompts כברירת מחדל, אבל ה-model invocation logging <em>שלך</em> (ל-S3 או ל-CloudWatch) כן. הגן על הלוג הזה כמו על נתוני production.</li>
<li><strong>Private networking</strong>: ב-AWS, interface VPC endpoint (PrivateLink) ל-<code>bedrock-runtime</code>. ב-Azure, private endpoint על ה-AI resource עם <code>publicNetworkAccess: Disabled</code>. ב-GCP, Private Service Connect עם perimeter של VPC Service Controls שעוצר exfiltration של נתונים.</li>
<li><strong>Identity</strong>: משתמשים ב-IAM roles, ב-managed identities או ב-service accounts, ולא ב-API keys. איפה שהפלטפורמה מאפשרת, מבטלים keys לגמרי (ב-Azure, <code>disableLocalAuth</code>).</li>
</ul>
<p>הנה הנתיב הפרטי ל-Bedrock ב-Terraform. ההערה בסוף היא החלק שאוכף אותו:</p>
<pre>resource "aws_vpc_endpoint" "bedrock_runtime" {
  vpc_id              = aws_vpc.main.id
  service_name        = "com.amazonaws.eu-central-1.bedrock-runtime"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = aws_subnet.private[*].id
  security_group_ids  = [aws_security_group.bedrock_ep.id]
  private_dns_enabled = true
}
# IAM: allow only specific models + only via the endpoint
# "Condition": { "StringEquals": { "aws:sourceVpce": "vpce-0abc123" } }</pre>
<p>עם <code>private_dns_enabled</code>, קוד האפליקציה לא משתנה: אותו hostname מתורגם עכשיו לכתובות פרטיות ב-subnets שלך. תנאי ה-IAM דוחה אחר כך כל קריאה שלא הגיעה דרך ה-endpoint הזה.</p>
<p>נשארה שאלה פתוחה אחת. האם בכלל צריך פלטפורמה כזאת?</p>`
      }
    },
    {
      h: { en: "Platform, direct API or your own GPUs?", he: "פלטפורמה, API ישיר או GPUs משלך?" },
      body: {
        en: `<p>There are two alternatives: call the model's vendor directly, or run an open model yourself. Each is right in a different situation:</p>
<table>
<tr><th></th><th>Cloud AI platform</th><th>Direct model-provider API</th><th>Self-host open models (vLLM on K8s/VMs)</th></tr>
<tr><td>Choose when</td><td>Enterprise controls: existing cloud IAM, private networking, residency, consolidated bill / committed-spend drawdown, multiple model vendors behind one API</td><td>You want the newest models and features first, the vendor's own SDK/tooling, simplest setup</td><td>Very high steady volume, strict air-gap/sovereignty, custom/fine-tuned open models, latency control</td></tr>
<tr><td>Trade-off</td><td>New models/features can lag; quotas per region; per-platform API differences</td><td>Another vendor contract, data leaves your cloud boundary over the internet (unless private connectivity is offered)</td><td>You own GPUs, scaling, upgrades, evals and on-call; idle GPUs burn money</td></tr>
</table>
<p>You don't have to choose only one. Many teams end up with a thin <strong>AI gateway</strong> in front of all of them. It handles routing, retries and failover between regions or providers, quotas per team, token metering, and logging with redaction. The application's code doesn't care which option served the request.</p>
<blockquote>⚠️ Production tip: treat model IDs like dependencies. Pin exact versions, follow the deprecation dates (platforms retire model versions on a schedule), and keep an eval suite, so that replacing a model is a measured change and not a gut feeling.</blockquote>
<p>Let's plan our launch again. Three weeks before the date, we multiply 40 requests by the tokens and by 60, compare the result to the quota, and request the difference. Chat runs on-demand with a small provisioned floor, the offline work moves to batch, and the calls go through a private endpoint in a region we chose. Then marketing can send the email. To see what happens inside such a request, continue to <a href="#/lesson/flow-llm-request">the path of an LLM request</a>, and if you're considering your own GPUs, to <a href="#/lesson/k8s-gpu-inference">GPU inference on Kubernetes</a>.</p>`,
        he: `<p>יש שתי חלופות: לקרוא ישירות לספק המודל, או להריץ מודל פתוח בעצמך. כל אחת נכונה במצב אחר:</p>
<table>
<tr><th></th><th>פלטפורמת AI בענן</th><th>API ישיר של ספק המודל</th><th>Self-host למודלים פתוחים (vLLM על K8s/VMs)</th></tr>
<tr><td>בוחרים כש</td><td>צריך בקרות ארגוניות: ה-IAM הקיים בענן, private networking, residency, חשבונית אחת / ניצול committed spend, כמה ספקי מודלים מאחורי API אחד</td><td>רוצים את המודלים והפיצ'רים הכי חדשים קודם, את ה-SDK והכלים של הספק עצמו, setup הכי פשוט</td><td>נפח יציב גבוה מאוד, air-gap/ריבונות קפדניים, מודלים פתוחים custom/fine-tuned, שליטה ב-latency</td></tr>
<tr><td>המחיר</td><td>מודלים ופיצ'רים חדשים יכולים לפגר; quotas לכל region; הבדלי API בין פלטפורמות</td><td>עוד חוזה ספק, הנתונים יוצאים מגבולות הענן שלך דרך האינטרנט (אלא אם מוצעת קישוריות פרטית)</td><td>ה-GPUs, ה-scaling, ה-upgrades, ה-evals וה-on-call שלך; GPUs ב-idle שורפים כסף</td></tr>
</table>
<p>לא חייבים לבחור רק אחת. הרבה צוותים מגיעים בסוף ל-<strong>AI gateway</strong> דק מול כולן. הוא מטפל ב-routing, ב-retries וב-failover בין regions או ספקים, ב-quotas לכל צוות, במדידת tokens וב-logging עם redaction. לקוד של האפליקציה לא אכפת איזו אפשרות שירתה את הבקשה.</p>
<blockquote>⚠️ טיפ לפרודקשן: התייחס ל-model IDs כמו ל-dependencies. קבע גרסאות מדויקות, עקוב אחרי תאריכי ה-deprecation (הפלטפורמות מוציאות גרסאות משימוש לפי לוח זמנים), והחזק eval suite, כדי שהחלפת מודל תהיה שינוי מדוד ולא תחושת בטן.</blockquote>
<p>נתכנן שוב את ה-launch שלנו. שלושה שבועות לפני התאריך מכפילים 40 בקשות ב-tokens וב-60, משווים את התוצאה ל-quota, ומבקשים את ההפרש. ה-chat רץ על on-demand עם רצפת provisioned קטנה, העבודה שלא דחופה עוברת ל-batch, והקריאות עוברות דרך private endpoint ב-region שבחרנו. עכשיו השיווק יכול לשלוח את המייל. כדי לראות מה קורה בתוך בקשה כזאת, המשך אל <a href="#/lesson/flow-llm-request">המסלול של בקשת LLM</a>, ואם אתה שוקל GPUs משלך, אל <a href="#/lesson/k8s-gpu-inference">GPU inference על Kubernetes</a>.</p>`
      }
    }
  ],
  diagram: "app (IAM role) -> AI gateway (quotas, retries, metering, redaction)\n                 |-> Bedrock      via VPC endpoint (PrivateLink)  [on-demand | provisioned | batch]\n                 |-> Azure OpenAI via private endpoint            [Standard | Data Zone | PTU | Batch]\n                 |-> Vertex AI    via PSC + VPC-SC                [PAYG/DSQ | Provisioned | batch]\n                 \\-> self-hosted vLLM on GPU nodes (reservations / capacity blocks / spot)",
  handsOn: [
    { cmd: "aws bedrock list-inference-profiles --query 'inferenceProfileSummaries[].inferenceProfileId' --output text", what: { en: "See which cross-region inference profiles (us./eu./global.) you can call.", he: "לראות לאילו cross-region inference profiles (us./eu./global.) אפשר לקרוא." } },
    { cmd: "aws service-quotas list-service-quotas --service-code bedrock --query \"Quotas[?contains(QuotaName,'tokens per minute')].[QuotaName,Value]\" --output table", what: { en: "Your real Bedrock TPM limits per model — compare to your peak math before launch.", he: "ה-TPM האמיתיים שלך ב-Bedrock לכל מודל — להשוות לחישוב השיא לפני launch." } },
    { cmd: "az cognitiveservices account deployment list -g rg-ai -n aoai-prod --query '[].{name:name,model:properties.model.name,sku:sku.name,cap:sku.capacity}' -o table", what: { en: "Azure OpenAI deployments with their type (Standard, GlobalStandard, ProvisionedManaged…) and capacity.", he: "ה-deployments של Azure OpenAI עם הסוג שלהם (Standard, GlobalStandard, ProvisionedManaged…) והקיבולת." } },
    { cmd: "gcloud ai models list --region=europe-west4", what: { en: "List models uploaded to Vertex AI in a region (your self-deployed or tuned ones).", he: "להציג מודלים שהועלו ל-Vertex AI ב-region (אלה שעשית להם deploy או tuning)." } }
  ],
  mnemonic: {
    en: "Q-C-P-R-G: Quota before launch, Capacity mode per workload, Private path, Region pinned, Guardrails on.",
    he: "Q-C-P-R-G: Quota לפני launch, Capacity mode לכל workload, Private path, Region מקובע, Guardrails דלוקים."
  },
  pitfalls: [
    { en: "Launching on default quotas: the first marketing email turns into a wall of 429s. Do the TPM math and request increases weeks ahead.", he: "לעשות launch על ה-quotas ברירת המחדל: המייל השיווקי הראשון הופך לקיר של 429. תעשה את חישוב ה-TPM ותבקש הגדלות שבועות מראש." },
    { en: "Using global routing for regulated data because it had more capacity — you may have just moved EU PII processing out of the EU.", he: "להשתמש בניתוב global לנתונים רגולטוריים כי היה בו יותר קיבולת — ייתכן שהרגע הוצאת עיבוד של PII אירופאי מאירופה." },
    { en: "Buying provisioned throughput for spiky traffic: you pay for the units 24/7 while they sit idle at night. Provision the floor, burst on-demand.", he: "לקנות provisioned throughput לתעבורה קופצנית: משלמים על היחידות 24/7 כשהן עומדות idle בלילה. תעשה provision לרצפה, ו-burst על on-demand." },
    { en: "Leaving invocation logs (full prompts and outputs) in a bucket with broad access — that's now your most sensitive dataset.", he: "להשאיר invocation logs (prompts ו-outputs מלאים) ב-bucket עם גישה רחבה — זה עכשיו ה-dataset הכי רגיש שלך." }
  ],
  interview: [
    {
      q: { en: "You're launching an LLM feature expected to peak at 30 req/s with ~2,500 tokens per request. Walk through the platform readiness.", he: "אתה עושה launch לפיצ'ר LLM שצפוי להגיע לשיא של 30 req/s עם ~2,500 tokens לבקשה. תעבור על המוכנות של הפלטפורמה." },
      a: { en: "TPM = 30 × 2,500 × 60 = 4.5M; RPM = 1,800. Compare to the per-region quota and request the gap early; decide residency (regional vs geo vs global profile) and use cross-region capacity if allowed. Consider a provisioned floor for latency, on-demand for burst, batch for offline jobs. Private endpoint + IAM roles, no keys. Guardrails and PII redaction, invocation logs in a locked-down bucket. Client backoff with jitter, a fallback model/region in the gateway, cost alarms per team, and load-test against the real endpoint.", he: "TPM = 30 × 2,500 × 60 = 4.5M; RPM = 1,800. משווים ל-quota לכל region ומבקשים את הפער מוקדם; מחליטים על residency (profile אזורי מול גיאוגרפי מול global) ומשתמשים בקיבולת cross-region אם מותר. שוקלים רצפת provisioned בשביל latency, on-demand ל-burst, batch ל-jobs אופליין. Private endpoint + IAM roles, בלי keys. Guardrails ו-PII redaction, invocation logs ב-bucket נעול. Backoff עם jitter בצד ה-client, מודל/region חלופי ב-gateway, alarms על עלות לכל צוות, ו-load test מול ה-endpoint האמיתי." }
    },
    {
      q: { en: "When would you self-host an open model instead of using Bedrock/Vertex/Azure?", he: "מתי תעשה self-host למודל פתוח במקום Bedrock/Vertex/Azure?" },
      a: { en: "When steady utilization is high enough that owned/reserved GPUs beat per-token pricing, when you need an air-gapped or sovereign deployment, when you run a fine-tuned open model with custom serving (LoRA adapters, speculative decoding), or need tight latency control. Otherwise the platform wins on ops cost: no GPU capacity hunting, no serving stack upgrades, no on-call for inference servers.", he: "כשהניצולת היציבה גבוהה מספיק ש-GPUs בבעלות/בשריון מנצחים תמחור לפי token, כשצריך deployment מנותק או ריבוני, כשמריצים מודל פתוח fine-tuned עם serving מותאם (LoRA adapters, speculative decoding), או כשצריך שליטה הדוקה ב-latency. אחרת הפלטפורמה מנצחת בעלות התפעול: בלי לצוד קיבולת GPU, בלי upgrades ל-serving stack, בלי on-call לשרתי inference." }
    }
  ],
  quiz: [
    {
      q: { en: "Your app gets 429s from Azure OpenAI at peak although average load is low. The first infra fix?", he: "האפליקציה מקבלת 429 מ-Azure OpenAI בשיא למרות שהעומס הממוצע נמוך. התיקון התשתיתי הראשון?" },
      options: [
        { en: "Increase the VM size of the app", he: "להגדיל את גודל ה-VM של האפליקציה" },
        { en: "Check TPM/RPM assigned to the deployment vs peak demand (including max_tokens), raise quota or add deployments/regions, and back off with jitter", he: "לבדוק TPM/RPM שהוקצו ל-deployment מול הביקוש בשיא (כולל max_tokens), להגדיל quota או להוסיף deployments/regions, ולעשות backoff עם jitter" },
        { en: "Disable content filters", he: "לכבות את ה-content filters" },
        { en: "Switch to batch for all traffic", he: "להעביר את כל התעבורה ל-batch" }
      ],
      answer: 1,
      explain: { en: "429 = rate limit on the deployment's quota, which is per minute — averages hide peaks. Batch is async and unsuitable for interactive traffic.", he: "429 = rate limit על ה-quota של ה-deployment, שהוא לדקה — ממוצעים מסתירים שיאים. Batch אסינכרוני ולא מתאים לתעבורה אינטראקטיבית." }
    },
    {
      q: { en: "Nightly enrichment of 2M documents, results needed by morning. Cheapest fitting mode?", he: "העשרה לילית של 2M מסמכים, התוצאות צריכות להיות מוכנות עד הבוקר. ה-mode הזול ביותר שמתאים?" },
      options: [
        { en: "Provisioned throughput with a 1-year term", he: "Provisioned throughput עם התחייבות לשנה" },
        { en: "On-demand with high concurrency", he: "On-demand עם concurrency גבוה" },
        { en: "Batch inference (~50% discount, async window)", he: "Batch inference (~50% הנחה, חלון אסינכרוני)" },
        { en: "Self-host on Spot GPUs without checkpoints", he: "Self-host על Spot GPUs בלי checkpoints" }
      ],
      answer: 2,
      explain: { en: "Batch is built for exactly this: large offline jobs with a completion window, at roughly half price, and it doesn't consume your interactive quota the same way.", he: "Batch נבנה בדיוק לזה: jobs אופליין גדולים עם חלון סיום, בערך בחצי מחיר, והוא לא צורך את ה-quota האינטראקטיבי שלך באותה צורה." }
    },
    {
      q: { en: "Which setup keeps Bedrock traffic off the public internet from your VPC?", he: "איזה setup מחזיק את תעבורת Bedrock מחוץ לאינטרנט הציבורי מתוך ה-VPC שלך?" },
      options: [
        { en: "A NAT Gateway", he: "NAT Gateway" },
        { en: "An interface VPC endpoint (PrivateLink) for bedrock-runtime with private DNS, plus IAM conditions on aws:sourceVpce", he: "Interface VPC endpoint (PrivateLink) ל-bedrock-runtime עם private DNS, ועוד IAM conditions על aws:sourceVpce" },
        { en: "A Global inference profile", he: "Global inference profile" },
        { en: "An API key stored in Secrets Manager", he: "API key ששמור ב-Secrets Manager" }
      ],
      answer: 1,
      explain: { en: "A NAT Gateway still exits to the public endpoint. The interface endpoint resolves the service name to private IPs in your subnets; IAM conditions can enforce that calls only come through it.", he: "NAT Gateway עדיין יוצא ל-endpoint הציבורי. ה-interface endpoint מתרגם את שם השירות ל-IPs פרטיים ב-subnets שלך; IAM conditions יכולים לאכוף שקריאות מגיעות רק דרכו." }
    },
    {
      q: { en: "What does 'global' routing (e.g., a global inference profile or Global Standard deployment) trade away?", he: "על מה מוותרים בניתוב 'global' (למשל global inference profile או Global Standard deployment)?" },
      options: [
        { en: "Model quality", he: "איכות המודל" },
        { en: "Encryption in transit", he: "הצפנה בתעבורה" },
        { en: "Guaranteed in-region/in-geo data processing — in exchange for more capacity and availability", he: "עיבוד נתונים מובטח בתוך ה-region/האזור הגיאוגרפי — בתמורה ליותר קיבולת וזמינות" },
        { en: "IAM authentication", he: "אימות IAM" }
      ],
      answer: 2,
      explain: { en: "Global routing can process requests in any region the provider chooses. Great for capacity, but check it against data-residency requirements; geo-bounded options (eu./us. profiles, Data Zone) are the middle ground.", he: "ניתוב global יכול לעבד בקשות בכל region שהספק בוחר. מעולה לקיבולת, אבל צריך לבדוק מול דרישות data residency; אופציות תחומות גיאוגרפית (profiles של eu./us., Data Zone) הן דרך האמצע." }
    }
  ],
  related: ["ai-agent-infra-mcp", "k8s-gpu-inference", "pr-ai-systems-design", "flow-llm-request", "cloud-finops", "cloud-iam-security", "cloud-airgapped"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "cloud-well-architected",
  track: "cloud",
  order: 33,
  icon: "🏛️",
  level: 2,
  minutes: 15,
  title: { en: "Well-Architected Reviews: Pillars, Process, Findings", he: "Well-Architected Reviews: עמודי תווך, תהליך, ממצאים" },
  tldr: {
    en: "A Well-Architected review is a structured health check of a real workload against six pillars — operational excellence, security, reliability, performance efficiency, cost optimization, sustainability. The value isn't the questionnaire; it's a short, prioritized list of high-risk issues with owners and dates, re-checked every few months.",
    he: "Well-Architected review זה בדיקת בריאות מובנית של workload אמיתי מול שישה עמודי תווך — operational excellence, security, reliability, performance efficiency, cost optimization, sustainability. הערך הוא לא השאלון; הוא רשימה קצרה ומתועדפת של high-risk issues עם בעלים ותאריכים, שנבדקת מחדש כל כמה חודשים."
  },
  intro: {
    en: `<p>You join a team, and after a week your manager asks: "So, how good is our system?" There are dashboards, there are backups, and people say it's fine. But is it? What would you check first, and how would you turn "it's fine" into something you can prove?</p>
<p>A Well-Architected review is a ready-made way to ask. It's a fixed set of questions about one real system, and its result is a short list of things to fix. In this lesson we'll go through the questions, run a review from preparation to tickets, and see a full example with seven findings. By the end you'll be able to lead one yourself, in about half a day of meetings.</p>`,
    he: `<p>הצטרפת לצוות, ואחרי שבוע המנהל שלך שואל: "נו, כמה המערכת שלנו טובה?" יש dashboards, יש גיבויים, ואנשים אומרים שזה בסדר. אבל האם זה באמת בסדר? מה היית בודק קודם, ואיך הופכים "זה בסדר" למשהו שאפשר להוכיח?</p>
<p>Well-Architected review היא דרך מוכנה לשאול. זה סט קבוע של שאלות על מערכת אמיתית אחת, והתוצאה שלו היא רשימה קצרה של דברים לתקן. בשיעור הזה נעבור על השאלות, נריץ review מההכנה ועד ה-tickets, ונראה דוגמה מלאה עם שבעה ממצאים. בסוף תוכל להוביל אחד בעצמך, בערך בחצי יום של פגישות.</p>`
  },
  analogy: {
    en: "It's the annual vehicle inspection (טסט) for your system. The inspector doesn't redesign your car; they check brakes, lights, tires and emissions against a fixed list, flag what's dangerous today, and you come back next year. Nobody fails for an old radio — you fail for brakes. Same here: one untested backup outweighs ten 'nice-to-haves'.",
    he: "זה הטסט השנתי של המערכת שלך. הבוחן לא מתכנן לך את הרכב מחדש; הוא בודק בלמים, אורות, צמיגים ופליטה מול רשימה קבועה, מסמן מה מסוכן היום, וחוזרים בשנה הבאה. אף אחד לא נכשל בגלל רדיו ישן — נכשלים על בלמים. אותו דבר כאן: גיבוי אחד שלא נבדק שוקל יותר מעשרה 'nice-to-haves'."
  },
  sections: [
    {
      h: { en: "Six questions about your system", he: "שש שאלות על המערכת שלך" },
      body: {
        en: `<p>The framework divides quality into pillars. Each pillar is really one question, and the third column shows the evidence that answers it. Try to answer the second column for a system you know:</p>
<table>
<tr><th>Pillar</th><th>Core question</th><th>Typical evidence</th></tr>
<tr><td>Operational excellence</td><td>Can we deploy, observe and recover safely and repeatably?</td><td>IaC, CI/CD with rollback, runbooks, SLOs and alerts, post-incident reviews</td></tr>
<tr><td>Security</td><td>Who can do what, and would we know if they did?</td><td>SSO + MFA, least-privilege roles, no long-lived keys, encryption, audit logs, patching, guardrail policies</td></tr>
<tr><td>Reliability</td><td>What happens when a component, AZ or region fails?</td><td>Multi-AZ, health checks, autoscaling, tested backups/restores, defined RPO/RTO, quotas monitored</td></tr>
<tr><td>Performance efficiency</td><td>Are we using the right resource types and scaling with demand?</td><td>Load tests, right instance families, caching, managed services where they fit</td></tr>
<tr><td>Cost optimization</td><td>Do we know what we spend, per team/feature, and is it justified?</td><td>Tags, budgets + anomaly alerts, rightsizing, commitments, lifecycle policies</td></tr>
<tr><td>Sustainability</td><td>Are we minimizing resources (and energy) per unit of work?</td><td>High utilization, Graviton/efficient instances, data lifecycle, region choice</td></tr>
</table>
<p>Each cloud has its own version of this list, with its own tool:</p>
<ul>
<li><strong>AWS Well-Architected Framework</strong> has all six pillars (sustainability was added in 2021). The free <strong>Well-Architected Tool</strong> in the console has lenses for specific kinds of systems (Serverless, SaaS, Machine Learning, Generative AI and more). It records your answers and flags <strong>HRIs</strong> (high-risk issues) and MRIs (medium).</li>
<li><strong>Azure Well-Architected Framework</strong> has five: reliability, security, cost optimization, operational excellence and performance efficiency. Sustainability is covered by separate guidance. You run the <strong>Well-Architected Review</strong> assessment, and <strong>Azure Advisor</strong> scores your live resources per pillar.</li>
<li><strong>Google Cloud Well-Architected Framework</strong> (formerly the Architecture Framework) has operational excellence; security, privacy and compliance; reliability; cost optimization; performance optimization; and sustainability. Active Assist and Recommender show concrete findings.</li>
</ul>
<p>Why hold a review if a tool can scan the account?</p>
<blockquote>💡 Real world: the automated advisors (Trusted Advisor, Azure Advisor, Recommender, Security Hub / Defender for Cloud / Security Command Center) find problems <em>in resources</em>. A review finds problems <em>in the process</em>, which they can't see: "nobody has ever restored this DB", "only Dana knows how to deploy".</blockquote>
<p>You find those by talking to people, so let's see how to run the conversation.</p>`,
        he: `<p>ה-framework מחלק את האיכות לעמודי תווך. כל עמוד הוא בעצם שאלה אחת, והעמודה השלישית מראה את הראיות שעונות עליה. נסה לענות על העמודה השנייה לגבי מערכת שאתה מכיר:</p>
<table>
<tr><th>עמוד תווך</th><th>שאלת הליבה</th><th>ראיות טיפוסיות</th></tr>
<tr><td>Operational excellence</td><td>האם אפשר לעשות deploy, לצפות ולהתאושש בבטחה ובאופן חוזר?</td><td>IaC, CI/CD עם rollback, runbooks, SLOs ו-alerts, תחקירי incidents</td></tr>
<tr><td>Security</td><td>מי יכול לעשות מה, והאם נדע אם עשה?</td><td>SSO + MFA, roles עם least privilege, בלי keys ארוכי חיים, הצפנה, audit logs, patching, guardrail policies</td></tr>
<tr><td>Reliability</td><td>מה קורה כשרכיב, AZ או region נופלים?</td><td>Multi-AZ, health checks, autoscaling, גיבויים ושחזורים שנבדקו, RPO/RTO מוגדרים, ניטור quotas</td></tr>
<tr><td>Performance efficiency</td><td>האם משתמשים בסוגי משאבים נכונים ועושים scale לפי הביקוש?</td><td>Load tests, משפחות instances נכונות, caching, שירותים מנוהלים איפה שמתאים</td></tr>
<tr><td>Cost optimization</td><td>האם אנחנו יודעים כמה מוציאים, לכל צוות/פיצ'ר, והאם זה מוצדק?</td><td>Tags, budgets + anomaly alerts, rightsizing, commitments, lifecycle policies</td></tr>
<tr><td>Sustainability</td><td>האם אנחנו ממזערים משאבים (ואנרגיה) ליחידת עבודה?</td><td>ניצולת גבוהה, Graviton/instances יעילים, lifecycle לנתונים, בחירת region</td></tr>
</table>
<p>לכל ענן יש גרסה משלו לרשימה הזאת, עם כלי משלו:</p>
<ul>
<li>ב-<strong>AWS Well-Architected Framework</strong> יש את כל ששת עמודי התווך (sustainability נוסף ב-2021). ל-<strong>Well-Architected Tool</strong> החינמי ב-console יש lenses לסוגי מערכות מסוימים (Serverless, SaaS, Machine Learning, Generative AI ועוד). הוא שומר את התשובות שלך ומסמן <strong>HRIs</strong> (high-risk issues) ו-MRIs (medium).</li>
<li>ב-<strong>Azure Well-Architected Framework</strong> יש חמישה: reliability, security, cost optimization, operational excellence ו-performance efficiency. Sustainability מכוסה בהנחיות נפרדות. מריצים את ה-assessment של <strong>Well-Architected Review</strong>, ו-<strong>Azure Advisor</strong> נותן ציון למשאבים החיים שלך לפי עמוד תווך.</li>
<li>ב-<strong>Google Cloud Well-Architected Framework</strong> (לשעבר Architecture Framework) יש operational excellence; security, privacy and compliance; reliability; cost optimization; performance optimization; ו-sustainability. Active Assist ו-Recommender מציגים ממצאים קונקרטיים.</li>
</ul>
<p>למה לעשות review אם כלי יכול לסרוק את ה-account?</p>
<blockquote>💡 מהשטח: ה-advisors האוטומטיים (Trusted Advisor, Azure Advisor, Recommender, Security Hub / Defender for Cloud / Security Command Center) מוצאים בעיות <em>במשאבים</em>. Review מוצא בעיות <em>בתהליך</em>, שהם לא יכולים לראות: "אף אחד אף פעם לא שחזר את ה-DB הזה", "רק דנה יודעת לעשות deploy".</blockquote>
<p>את אלה מוצאים בשיחה עם אנשים, אז נראה איך מנהלים אותה.</p>`
      }
    },
    {
      h: { en: "Running the review: ask for evidence", he: "מריצים את ה-review: מבקשים ראיות" },
      body: {
        en: `<p>The process has five steps, and the first one decides whether it will work:</p>
<ol>
<li><strong>Choose one workload</strong>, such as "the checkout API, its DB and its queues", and not "our AWS". Name the business owner and how critical it is (revenue per hour of downtime).</li>
<li><strong>Prepare (1-2 days).</strong> Collect the architecture diagram, the IaC repo, the SLOs, the last 3 incident reports, the monthly cost and the account structure. Run the automated tools first (Trusted Advisor, Advisor, Security Hub), so that the meeting isn't spent on discovering public buckets.</li>
<li><strong>Hold the workshop (2-4 h)</strong> with the people who run the system: the dev lead, on-call, security and FinOps. Go pillar by pillar, and ask for <em>evidence</em> ("show me the last restore test"), not for opinions.</li>
<li><strong>Rate each finding</strong> as an HRI (it could soon cause a major outage, a breach or a cost explosion), an MRI or an improvement. Estimate the effort (S/M/L).</li>
<li><strong>Write the output</strong>: the top 5-10 HRIs as backlog tickets, each with an owner and a date. Set a milestone in the WA Tool, and schedule the next review in 6-12 months or after a major change.</li>
</ol>
<p>The questions make the difference in step 3. <strong>These find real problems</strong>, and most of them can't be answered with "yes":</p>
<ul>
<li><strong>Ops</strong>: How do you roll back a bad deploy, and how long does it take? Which alert would wake someone if checkout broke at 3 a.m.? Is anything changed by hand in the console?</li>
<li><strong>Security</strong>: Who has admin, and with MFA? Are there access keys of IAM users older than 90 days? Is CloudTrail, Activity Log or Audit Log on in every account and region, and stored where an attacker can't delete it?</li>
<li><strong>Reliability</strong>: What happens if one AZ disappears? When did you last restore a backup <em>and verify the data</em>? What are the RPO and RTO, and who agreed to them? Which quotas would you hit at 3x traffic?</li>
<li><strong>Performance</strong>: When was the last load test, and what broke first? What's the p99 latency compared to the SLO?</li>
<li><strong>Cost</strong>: Is there a budget with alerts? What percentage of the spend has no tags? What does a month with 2x traffic cost?</li>
<li><strong>Sustainability</strong>: What's the average CPU utilization of the fleet? Do old snapshots and logs expire?</li>
</ul>
<p>Let's see what such a meeting produces.</p>`,
        he: `<p>בתהליך יש חמישה צעדים, והראשון קובע אם זה יעבוד:</p>
<ol>
<li><strong>בוחרים workload אחד</strong>, למשל "ה-checkout API, ה-DB שלו וה-queues שלו", ולא "ה-AWS שלנו". קובעים מי הבעלים העסקי וכמה זה קריטי (הכנסה לשעת downtime).</li>
<li><strong>מתכוננים (1-2 ימים).</strong> אוספים את דיאגרמת הארכיטקטורה, את ה-repo של ה-IaC, את ה-SLOs, את 3 דוחות ה-incidents האחרונים, את העלות החודשית ואת מבנה ה-accounts. מריצים קודם את הכלים האוטומטיים (Trusted Advisor, Advisor, Security Hub), כדי שהפגישה לא תתבזבז על גילוי buckets ציבוריים.</li>
<li><strong>עושים workshop (2-4 שעות)</strong> עם האנשים שמתפעלים את המערכת: ה-dev lead, ה-on-call, security ו-FinOps. עוברים עמוד אחרי עמוד, ומבקשים <em>ראיות</em> ("תראה לי את בדיקת השחזור האחרונה"), לא דעות.</li>
<li><strong>מדרגים כל ממצא</strong> כ-HRI (עלול לגרום בקרוב ל-outage גדול, לפריצה או לפיצוץ עלויות), כ-MRI או כשיפור. מעריכים מאמץ (S/M/L).</li>
<li><strong>כותבים את התוצר</strong>: 5-10 ה-HRIs המובילים כ-tickets ב-backlog, לכל אחד בעלים ותאריך. קובעים milestone ב-WA Tool, ומתאמים את ה-review הבא בעוד 6-12 חודשים או אחרי שינוי גדול.</li>
</ol>
<p>בצעד 3 השאלות עושות את ההבדל. <strong>אלה מוצאות בעיות אמיתיות</strong>, ועל רובן אי אפשר לענות "כן":</p>
<ul>
<li><strong>Ops</strong>: איך עושים rollback ל-deploy רע, וכמה זמן זה לוקח? איזה alert יעיר מישהו אם ה-checkout נשבר ב-3 בלילה? יש משהו שמשנים ידנית ב-console?</li>
<li><strong>Security</strong>: למי יש admin, ועם MFA? יש access keys של IAM users שגילם מעל 90 יום? האם CloudTrail, Activity Log או Audit Log פעילים בכל account ו-region, ונשמרים במקום שתוקף לא יכול למחוק?</li>
<li><strong>Reliability</strong>: מה קורה אם AZ אחד נעלם? מתי לאחרונה שחזרת גיבוי <em>ואימתת את הנתונים</em>? מה ה-RPO וה-RTO, ומי הסכים להם? באילו quotas תיתקל ב-3x תעבורה?</li>
<li><strong>Performance</strong>: מתי היה ה-load test האחרון, ומה נשבר ראשון? מה ה-p99 latency לעומת ה-SLO?</li>
<li><strong>Cost</strong>: יש budget עם alerts? כמה אחוז מההוצאה בלי tags? כמה עולה חודש עם פי 2 תעבורה?</li>
<li><strong>Sustainability</strong>: מה ניצולת ה-CPU הממוצעת של ה-fleet? האם snapshots ולוגים ישנים נמחקים בזמן?</li>
</ul>
<p>נראה מה יוצא מפגישה כזאת.</p>`
      }
    },
    {
      h: { en: "A full example: seven findings", he: "דוגמה מלאה: שבעה ממצאים" },
      body: {
        en: `<p>The workload is the "orders" service of a B2B SaaS on AWS: ALB → ECS Fargate → RDS PostgreSQL, with SQS for async jobs. It costs ~$38k/month and has an SLO of 99.9%. These are the findings after a workshop of half a day. Before you read on, choose which one you'd fix first:</p>
<table>
<tr><th>#</th><th>Finding</th><th>Pillar</th><th>Risk</th><th>Fix</th><th>Effort</th></tr>
<tr><td>1</td><td>RDS is single-AZ; ECS tasks pinned to one subnet</td><td>Reliability</td><td>HRI</td><td>Enable Multi-AZ on RDS; spread tasks across 3 AZ subnets</td><td>S</td></tr>
<tr><td>2</td><td>Automated snapshots exist, but no restore was ever tested; RTO unknown</td><td>Reliability</td><td>HRI</td><td>Quarterly scripted restore to a scratch account with a data check; record actual RTO</td><td>M</td></tr>
<tr><td>3</td><td>CI uses an IAM user access key (2 years old) with AdministratorAccess</td><td>Security</td><td>HRI</td><td>OIDC federation from CI to a scoped deploy role; delete the key</td><td>S</td></tr>
<tr><td>4</td><td>No budget or cost anomaly alerts; 31% of spend untagged</td><td>Cost</td><td>HRI</td><td>AWS Budgets + Cost Anomaly Detection to the team channel; tag policy enforced in IaC</td><td>S</td></tr>
<tr><td>5</td><td>SQS queue has no DLQ; worker errors retry forever</td><td>Reliability / Ops</td><td>MRI</td><td>Redrive policy (maxReceiveCount 5) + alarm on DLQ depth</td><td>S</td></tr>
<tr><td>6</td><td>Alerts on CPU only, none on 5xx rate or latency SLO</td><td>Ops</td><td>MRI</td><td>SLO-based burn-rate alerts on ALB 5xx and p99</td><td>M</td></tr>
<tr><td>7</td><td>Fargate tasks average 12% CPU</td><td>Cost / Sustainability</td><td>Improve</td><td>Rightsize task sizes; consider Graviton (ARM) images</td><td>M</td></tr>
</table>
<p>We prioritize by <strong>risk × ease</strong>. Items 1, 3 and 4 are HRIs <em>and</em> small, so they go into this sprint. Item 2 is the most important finding, because backups you can't restore aren't backups, but it needs a plan. Schedule the first restore drill within 30 days. Items 5-7 go into the regular backlog, with dates.</p>
<p>On AWS you can record all this in the Well-Architected Tool, so that the next review has something to compare to:</p>
<pre>aws wellarchitected create-workload --workload-name orders-prod --environment PRODUCTION \\
  --aws-regions eu-west-1 --lenses wellarchitected --review-owner platform@example.com \\
  --description "Orders service review" --pillar-priorities reliability security costOptimization
aws wellarchitected create-milestone --workload-id $WID --milestone-name "2026-Q4 baseline"
aws wellarchitected get-lens-review --workload-id $WID --lens-alias wellarchitected \\
  --query 'LensReview.RiskCounts'      # {"HIGH": 4, "MEDIUM": 2, "NONE": ..., "UNANSWERED": ...}</pre>
<p>The last command returns the number of open risks at each level. We start with 4 high ones, and after this sprint there should be 1.</p>
<p>These seven findings weren't chosen at random. You'll see most of them again in other systems.</p>`,
        he: `<p>ה-workload הוא שירות "orders" של B2B SaaS על AWS: ALB ← ECS Fargate ← RDS PostgreSQL, עם SQS ל-jobs אסינכרוניים. הוא עולה ~$38k לחודש, ויש לו SLO של 99.9%. אלה הממצאים אחרי workshop של חצי יום. לפני שתמשיך, בחר איזה מהם היית מתקן ראשון:</p>
<table>
<tr><th>#</th><th>ממצא</th><th>עמוד תווך</th><th>סיכון</th><th>תיקון</th><th>מאמץ</th></tr>
<tr><td>1</td><td>RDS ב-AZ יחיד; ה-tasks של ECS מקובעים ל-subnet אחד</td><td>Reliability</td><td>HRI</td><td>להפעיל Multi-AZ ב-RDS; לפזר tasks על subnets ב-3 AZs</td><td>S</td></tr>
<tr><td>2</td><td>יש snapshots אוטומטיים, אבל אף פעם לא נבדק שחזור; ה-RTO לא ידוע</td><td>Reliability</td><td>HRI</td><td>שחזור רבעוני עם script ל-account נפרד עם בדיקת נתונים; לתעד RTO בפועל</td><td>M</td></tr>
<tr><td>3</td><td>ה-CI משתמש ב-access key של IAM user (בן שנתיים) עם AdministratorAccess</td><td>Security</td><td>HRI</td><td>OIDC federation מה-CI ל-deploy role מצומצם; למחוק את ה-key</td><td>S</td></tr>
<tr><td>4</td><td>אין budget ואין anomaly alerts על עלות; 31% מההוצאה בלי tags</td><td>Cost</td><td>HRI</td><td>AWS Budgets + Cost Anomaly Detection לערוץ של הצוות; tag policy שנאכפת ב-IaC</td><td>S</td></tr>
<tr><td>5</td><td>ל-SQS queue אין DLQ; שגיאות ב-worker עושות retry לנצח</td><td>Reliability / Ops</td><td>MRI</td><td>Redrive policy (maxReceiveCount 5) + alarm על עומק ה-DLQ</td><td>S</td></tr>
<tr><td>6</td><td>Alerts רק על CPU, אין על שיעור 5xx או על ה-SLO של latency</td><td>Ops</td><td>MRI</td><td>Burn-rate alerts מבוססי SLO על 5xx ב-ALB ועל p99</td><td>M</td></tr>
<tr><td>7</td><td>ה-tasks ב-Fargate בממוצע 12% CPU</td><td>Cost / Sustainability</td><td>שיפור</td><td>Rightsizing לגודל ה-tasks; לשקול images של Graviton (ARM)</td><td>M</td></tr>
</table>
<p>מתעדפים לפי <strong>סיכון × קלות</strong>. סעיפים 1, 3 ו-4 הם HRIs <em>וגם</em> קטנים, ולכן הם נכנסים לספרינט הזה. סעיף 2 הוא הממצא החשוב ביותר, כי גיבויים שאי אפשר לשחזר הם לא גיבויים, אבל הוא צריך תוכנית. קבע את תרגיל השחזור הראשון בתוך 30 יום. סעיפים 5-7 נכנסים ל-backlog הרגיל, עם תאריכים.</p>
<p>ב-AWS אפשר לתעד את כל זה ב-Well-Architected Tool, כדי של-review הבא יהיה למה להשוות:</p>
<pre>aws wellarchitected create-workload --workload-name orders-prod --environment PRODUCTION \\
  --aws-regions eu-west-1 --lenses wellarchitected --review-owner platform@example.com \\
  --description "Orders service review" --pillar-priorities reliability security costOptimization
aws wellarchitected create-milestone --workload-id $WID --milestone-name "2026-Q4 baseline"
aws wellarchitected get-lens-review --workload-id $WID --lens-alias wellarchitected \\
  --query 'LensReview.RiskCounts'      # {"HIGH": 4, "MEDIUM": 2, "NONE": ..., "UNANSWERED": ...}</pre>
<p>הפקודה האחרונה מחזירה את מספר הסיכונים הפתוחים בכל רמה. מתחילים עם 4 גבוהים, ואחרי הספרינט הזה אמור להישאר 1.</p>
<p>שבעת הממצאים האלה לא נבחרו במקרה. את רובם תפגוש שוב במערכות אחרות.</p>`
      }
    },
    {
      h: { en: "What you'll find almost every time", he: "מה תמצא כמעט כל פעם" },
      body: {
        en: `<p>If you have only an hour, go straight to this list. These high-risk issues appear in almost every review:</p>
<ul>
<li><strong>A single AZ</strong> somewhere critical: the DB, one NAT Gateway for all the AZs, a self-managed Redis, or a "multi-AZ" ASG with a minimum of 1.</li>
<li><strong>Backups that were never restored</strong>: the snapshots exist, and nobody knows the real RTO. Or the backups are in the same account, where an attacker (or a bad script) can wipe them, with no cross-account copy and no immutability.</li>
<li><strong>Admin keys</strong>: long-lived access keys with admin, a root account without MFA or with access keys, and shared break-glass passwords in a wiki.</li>
<li><strong>No budgets or alerts</strong>: the first sign of a cost problem is the invoice. There's no anomaly detection, and no team can see its own spend.</li>
<li><strong>Alerts on causes, not on symptoms</strong>: CPU alerts everywhere, nothing on error rate or latency, and no on-call rotation.</li>
<li><strong>Click-ops and drift</strong>: production was changed in the console, the IaC is out of date, and there's no way to rebuild the environment.</li>
<li><strong>Quotas that nobody checks</strong> (vCPU, IPs, Lambda concurrency, AI TPM), which would block a scale-out at 2-3x traffic.</li>
<li><strong>No DLQs, or retries without a limit</strong>, on queues and event targets.</li>
</ul>
<blockquote>⚠️ Production tip: write the result as tickets in the team's normal backlog, with the pillar as a label, and not as a PDF. A PDF of findings has a half-life of about two weeks. A ticket with an owner and a due date gets done. Track "open HRIs per workload" as a KPI of the platform.</blockquote>
<p>Now you can answer your manager. Not "it's fine", but "we have four high-risk issues, three will be closed this sprint, and the restore drill is on the calendar". That's a much better answer, and in half a year you can show the difference. Most of the fixes have a lesson of their own. Start with <a href="#/lesson/rel-bcdr">disaster recovery</a> and <a href="#/lesson/rel-ha">high availability</a>.</p>`,
        he: `<p>אם יש לך רק שעה, לך ישר לרשימה הזאת. ה-high-risk issues האלה מופיעים כמעט בכל review:</p>
<ul>
<li><strong>AZ יחיד</strong> במקום קריטי: ה-DB, NAT Gateway אחד לכל ה-AZs, Redis בניהול עצמי, או ASG "multi-AZ" עם מינימום של 1.</li>
<li><strong>גיבויים שאף פעם לא שוחזרו</strong>: יש snapshots, ואף אחד לא יודע את ה-RTO האמיתי. או שהגיבויים נמצאים באותו account, ותוקף (או script רע) יכול למחוק אותם, בלי עותק ב-account אחר ובלי immutability.</li>
<li><strong>Admin keys</strong>: access keys ארוכי-חיים עם admin, root account בלי MFA או עם access keys, וסיסמאות break-glass משותפות ב-wiki.</li>
<li><strong>אין budgets או alerts</strong>: הסימן הראשון לבעיית עלות הוא החשבונית. אין anomaly detection, ואף צוות לא רואה את ההוצאה שלו.</li>
<li><strong>Alerts על סיבות ולא על סימפטומים</strong>: alerts על CPU בכל מקום, כלום על שיעור שגיאות או על latency, ואין on-call rotation.</li>
<li><strong>Click-ops ו-drift</strong>: ה-production שונה ב-console, ה-IaC לא מעודכן, ואין דרך לבנות את הסביבה מחדש.</li>
<li><strong>Quotas שאף אחד לא בודק</strong> (vCPU, IPs, Lambda concurrency, TPM של AI), שיחסמו scale-out בפי 2-3 תעבורה.</li>
<li><strong>אין DLQs, או retries בלי גבול</strong>, על queues ועל event targets.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: כתוב את התוצאה כ-tickets ב-backlog הרגיל של הצוות, עם עמוד התווך כ-label, ולא כ-PDF. ל-PDF של ממצאים יש זמן מחצית חיים של שבועיים בערך. Ticket עם בעלים ותאריך יעד נסגר. עקוב אחרי "HRIs פתוחים לכל workload" כ-KPI של הפלטפורמה.</blockquote>
<p>עכשיו אפשר לענות למנהל שלך. לא "זה בסדר", אלא "יש לנו ארבעה סיכונים גבוהים, שלושה ייסגרו בספרינט הזה, ותרגיל השחזור כבר ביומן". זאת תשובה הרבה יותר טובה, ובעוד חצי שנה תוכל להראות את ההבדל. לרוב התיקונים יש שיעור משלהם. התחל עם <a href="#/lesson/rel-bcdr">disaster recovery</a> ועם <a href="#/lesson/rel-ha">זמינות גבוהה</a>.</p>`
      }
    }
  ],
  diagram: "scope workload -> prep (diagram, IaC, SLOs, incidents, advisor findings)\n   -> workshop (6 pillars, evidence not opinions)\n   -> rate: HRI | MRI | improvement  x  effort S/M/L\n   -> backlog tickets (owner + date) -> milestone -> re-review in 6-12 months",
  handsOn: [
    { cmd: "aws wellarchitected list-workloads --query 'WorkloadSummaries[].[WorkloadName,RiskCounts.HIGH,UpdatedAt]' --output table", what: { en: "See every reviewed workload and its open high-risk count.", he: "לראות כל workload שעבר review ואת מספר ה-high-risk הפתוחים שלו." } },
    { cmd: "aws iam generate-credential-report && aws iam get-credential-report --query Content --output text | base64 -d | cut -d, -f1,4,9,10,11", what: { en: "Find IAM users, MFA status and access-key age — the classic 'admin keys' HRI.", he: "למצוא IAM users, מצב MFA וגיל access keys — ה-HRI הקלאסי של 'admin keys'." } },
    { cmd: "aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,MultiAZ,BackupRetentionPeriod]' --output table", what: { en: "Spot single-AZ databases and missing backup retention in one table.", he: "לזהות מסדי נתונים ב-AZ יחיד ו-backup retention חסר בטבלה אחת." } },
    { cmd: "az advisor recommendation list --category HighAvailability -o table", what: { en: "Azure Advisor's reliability findings for the subscription.", he: "ממצאי ה-reliability של Azure Advisor ל-subscription." } }
  ],
  mnemonic: {
    en: "\"OSRPCS\" — Ops, Security, Reliability, Performance, Cost, Sustainability. Ask for evidence, rank by risk × ease, ship tickets not PDFs.",
    he: "\"OSRPCS\" — Ops, Security, Reliability, Performance, Cost, Sustainability. מבקשים ראיות, מדרגים לפי סיכון × קלות, מוציאים tickets ולא PDFs."
  },
  pitfalls: [
    { en: "Reviewing 'the whole cloud account' instead of one workload — the answers become 'it depends' and nothing actionable comes out.", he: "לעשות review ל'כל ה-account' במקום ל-workload אחד — התשובות הופכות ל'תלוי' ושום דבר שאפשר לבצע לא יוצא." },
    { en: "Accepting 'yes, we have backups' without asking for the last successful restore and its duration.", he: "לקבל 'כן, יש לנו גיבויים' בלי לבקש את השחזור המוצלח האחרון וכמה זמן הוא לקח." },
    { en: "Producing 80 findings with equal weight. Teams fix the easy cosmetic ones and the three HRIs stay open.", he: "להוציא 80 ממצאים באותו משקל. הצוותים מתקנים את הקלים והקוסמטיים ושלושת ה-HRIs נשארים פתוחים." },
    { en: "Treating it as an audit run by outsiders: the operating team must be in the room, or you get a theoretical architecture instead of the real one.", he: "להתייחס לזה כמו ל-audit שמריצים אנשים מבחוץ: הצוות המתפעל חייב להיות בחדר, אחרת מקבלים ארכיטקטורה תיאורטית במקום האמיתית." }
  ],
  interview: [
    {
      q: { en: "You have one week to assess a new team's production system. How do you approach it?", he: "יש לך שבוע להעריך מערכת production של צוות חדש. איך אתה ניגש?" },
      a: { en: "Scope one critical workload; collect the diagram, IaC, SLOs, recent incidents and cost; run automated advisors first. Then a workshop pillar by pillar asking for evidence: last restore, rollback time, who has admin, what alerts on user pain, quotas at 3x. Rate findings HRI/MRI with effort, and deliver the top 5-10 HRIs as tickets with owners, quick wins first (Multi-AZ, kill admin keys, budgets), the hard but critical ones (restore drill) scheduled, and a re-review date.", he: "מגדירים workload קריטי אחד; אוספים דיאגרמה, IaC, SLOs, incidents אחרונים ועלות; מריצים קודם advisors אוטומטיים. אחר כך workshop לפי עמודי תווך עם בקשת ראיות: השחזור האחרון, זמן rollback, למי יש admin, מה מתריע על כאב של משתמשים, quotas בפי 3. מדרגים ממצאים HRI/MRI עם מאמץ, ומוסרים את 5-10 ה-HRIs המובילים כ-tickets עם בעלים, quick wins קודם (Multi-AZ, להעיף admin keys, budgets), הקשים אבל הקריטיים (תרגיל שחזור) בלוח זמנים, ותאריך re-review." }
    },
    {
      q: { en: "How do Trusted Advisor / Azure Advisor differ from a Well-Architected review?", he: "במה Trusted Advisor / Azure Advisor שונים מ-Well-Architected review?" },
      a: { en: "Advisors scan live resources for configuration issues (open security groups, idle instances, single-AZ databases). A review covers process and design they can't see: tested restores, deploy/rollback practice, ownership, on-call, RPO/RTO agreement, threat model. Use advisors as input to the review, not as a replacement.", he: "ה-advisors סורקים משאבים חיים ומחפשים בעיות קונפיגורציה (security groups פתוחים, instances ב-idle, מסדי נתונים ב-AZ יחיד). Review מכסה תהליך ותכנון שהם לא רואים: שחזורים שנבדקו, נוהלי deploy/rollback, בעלות, on-call, הסכמה על RPO/RTO, threat model. משתמשים ב-advisors כקלט ל-review, לא כתחליף." }
    }
  ],
  quiz: [
    {
      q: { en: "Which pillar is in the AWS framework but not one of Azure's five core pillars?", he: "איזה עמוד תווך קיים ב-framework של AWS אבל לא בין חמשת עמודי הליבה של Azure?" },
      options: [
        { en: "Reliability", he: "Reliability" },
        { en: "Sustainability", he: "Sustainability" },
        { en: "Cost optimization", he: "Cost optimization" },
        { en: "Security", he: "Security" }
      ],
      answer: 1,
      explain: { en: "AWS added sustainability as a sixth pillar in 2021; Azure keeps five pillars and covers sustainability as separate workload guidance. Google's framework also includes sustainability.", he: "AWS הוסיפו sustainability כעמוד תווך שישי ב-2021; Azure נשארו עם חמישה וכיסו sustainability כהנחיות workload נפרדות. גם ה-framework של Google כולל sustainability." }
    },
    {
      q: { en: "A review finds 25 items. Which should be done first?", he: "Review מצא 25 פריטים. מה עושים קודם?" },
      options: [
        { en: "The ones the team finds most interesting", he: "אלה שהצוות מוצא הכי מעניינים" },
        { en: "Alphabetically by pillar", he: "לפי סדר אלפביתי של עמודי התווך" },
        { en: "High-risk issues that are also low effort (e.g., enable Multi-AZ, remove admin keys, add budgets), then critical-but-bigger HRIs with a date", he: "High-risk issues שהם גם במאמץ נמוך (למשל להפעיל Multi-AZ, להסיר admin keys, להוסיף budgets), ואז HRIs קריטיים וגדולים יותר עם תאריך" },
        { en: "All cost items, since they save money immediately", he: "כל פריטי העלות, כי הם חוסכים כסף מיד" }
      ],
      answer: 2,
      explain: { en: "Prioritize by risk × ease. Quick HRI wins reduce exposure in days; larger HRIs like restore drills get scheduled with owners rather than postponed indefinitely.", he: "מתעדפים לפי סיכון × קלות. Quick wins של HRI מורידים חשיפה בתוך ימים; HRIs גדולים כמו תרגילי שחזור נקבעים בלוח זמנים עם בעלים במקום להידחות לנצח." }
    },
    {
      q: { en: "'We have daily snapshots' — what's the reviewer's best follow-up?", he: "'יש לנו snapshots יומיים' — מה שאלת ההמשך הכי טובה של ה-reviewer?" },
      options: [
        { en: "Which storage class are they in?", he: "באיזה storage class הם?" },
        { en: "When did you last restore one, verify the data, and how long did it take?", he: "מתי לאחרונה שחזרתם אחד, אימתתם את הנתונים, וכמה זמן זה לקח?" },
        { en: "Are they encrypted with AES-128?", he: "האם הם מוצפנים ב-AES-128?" },
        { en: "How many snapshots do you keep?", he: "כמה snapshots אתם שומרים?" }
      ],
      answer: 1,
      explain: { en: "An untested backup is a hope, not a control. The restore test proves recoverability and gives you the real RTO; also ask whether a copy lives in a separate account/immutable store.", he: "גיבוי שלא נבדק הוא תקווה, לא בקרה. בדיקת השחזור מוכיחה שאפשר להתאושש ונותנת את ה-RTO האמיתי; כדאי לשאול גם אם יש עותק ב-account נפרד או באחסון immutable." }
    }
  ],
  playground: "dr",
  related: ["rel-ha", "rel-bcdr", "cloud-iam-security", "cloud-finops", "cloud-regions-azs", "db-backups", "cloud-iac"]
});

/* ------------------------------------------------------------------ */
[
  ["Long polling", "cloud",
   "A receive call that waits (SQS: up to 20 s via WaitTimeSeconds) until a message arrives instead of returning empty immediately — fewer empty responses, lower cost and latency.",
   "קריאת receive שמחכה (ב-SQS: עד 20 שניות עם WaitTimeSeconds) עד שמגיעה הודעה במקום לחזור ריקה מיד — פחות תשובות ריקות, עלות ו-latency נמוכים יותר.",
   "cloud-event-services"],
  ["CloudEvents", "cloud",
   "CNCF specification for a vendor-neutral event envelope: required attributes specversion, id, source and type; used natively by Event Grid, Eventarc and Knative.",
   "מפרט של CNCF למעטפת event ניטרלית-לספק: שדות החובה specversion, id, source ו-type; נתמך native ב-Event Grid, Eventarc ו-Knative.",
   "cloud-event-services"],
  ["Event bus", "cloud",
   "A managed router (EventBridge, Event Grid, Eventarc) that matches discrete events against rules/filters and delivers them to targets — routing by content, not a durable work queue.",
   "Router מנוהל (EventBridge, Event Grid, Eventarc) שמתאים events בודדים מול rules/filters ומוסר אותם ל-targets — ניתוב לפי תוכן, לא queue עמיד לעבודה.",
   "cloud-event-services"],
  ["EKS Pod Identity", "cloud",
   "EKS mechanism that maps a namespace/ServiceAccount to an IAM role via an association and a node agent, giving pods short-lived AWS credentials without per-cluster OIDC setup.",
   "מנגנון של EKS שממפה namespace/ServiceAccount ל-IAM role דרך association ו-agent על ה-node, ונותן ל-Pods credentials קצרי חיים ל-AWS בלי הגדרת OIDC לכל cluster.",
   "cloud-managed-k8s-compare"],
  ["Extended support (Kubernetes)", "cloud",
   "Paid support for a Kubernetes minor version after standard support ends — on EKS the control plane fee rises from $0.10/h to $0.60/h per cluster.",
   "תמיכה בתשלום לגרסת minor של Kubernetes אחרי שה-standard support נגמר — ב-EKS עלות ה-control plane עולה מ-$0.10 ל-$0.60 לשעה לכל cluster.",
   "cloud-managed-k8s-compare"],
  ["Azure CNI Overlay", "cloud",
   "AKS networking mode where pods get IPs from a private overlay CIDR separate from the VNet (traffic leaving the cluster is SNATed to the node IP), avoiding VNet IP exhaustion.",
   "Mode רשת ב-AKS שבו Pods מקבלים IPs מ-CIDR overlay פרטי נפרד מה-VNet (תעבורה שיוצאת מה-cluster עוברת SNAT ל-IP של ה-node), כדי להימנע ממיצוי IPs ב-VNet.",
   "cloud-managed-k8s-compare"],
  ["Provisioned throughput", "cloud",
   "Reserved model-inference capacity bought per unit per hour (Bedrock model units, Azure PTUs, Vertex GSUs), usually with a term commitment, for predictable throughput and latency.",
   "קיבולת inference שמורה למודל שנקנית לפי יחידה לשעה (model units ב-Bedrock, PTUs ב-Azure, GSUs ב-Vertex), בדרך כלל עם התחייבות לתקופה, בשביל throughput ו-latency צפויים.",
   "cloud-ai-platforms"],
  ["TPM / RPM", "cloud",
   "Tokens per minute and requests per minute — the per-model, per-region quotas on cloud AI platforms; exceeding either returns HTTP 429.",
   "Tokens per minute ו-requests per minute — ה-quotas לכל מודל ולכל region בפלטפורמות AI בענן; חריגה מאחד מהם מחזירה HTTP 429.",
   "cloud-ai-platforms"],
  ["Batch inference", "cloud",
   "Asynchronous submission of many model requests processed within a time window (often up to 24 h) at a discount (typically ~50%) — for evals, backfills and enrichment.",
   "שליחה אסינכרונית של הרבה בקשות למודל שמעובדות בתוך חלון זמן (הרבה פעמים עד 24 שעות) בהנחה (בדרך כלל ~50%) — ל-evals, backfills והעשרה.",
   "cloud-ai-platforms"],
  ["Well-Architected Framework", "cloud",
   "Cloud providers' best-practice framework for reviewing workloads against pillars: operational excellence, security, reliability, performance, cost and (AWS/GCP) sustainability.",
   "ה-framework של ספקי הענן ל-best practices לבחינת workloads מול עמודי תווך: operational excellence, security, reliability, performance, cost ו-(ב-AWS/GCP) sustainability.",
   "cloud-well-architected"],
  ["HRI (High-Risk Issue)", "cloud",
   "A Well-Architected review finding that could soon cause a major outage, breach or cost blow-up (e.g. single-AZ DB, untested backups, admin access keys) — fix first.",
   "ממצא של Well-Architected review שעלול לגרום בקרוב ל-outage גדול, לפריצה או לפיצוץ עלויות (למשל DB ב-AZ יחיד, גיבויים שלא נבדקו, admin access keys) — מתקנים קודם.",
   "cloud-well-architected"]
].forEach(([term, track, en, he, lesson]) => INFRA.glossary.push({ term, track, def: { en, he }, lesson }));

/* ------------------------------------------------------------------ */
INFRA.scenarios.push({
  id: "sqs-poison-message",
  icon: "☠️",
  title: { en: "SQS backlog exploding: the message that never dies", he: "Backlog ב-SQS מתפוצץ: ההודעה שלא מתה" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "02:40. PagerDuty: 'orders-jobs ApproximateAgeOfOldestMessage &gt; 900 s'. The invoice-worker Lambda consumes this SQS queue (batch size 10). Customers report invoices not arriving. Here's CloudWatch:",
        he: "02:40. PagerDuty: 'orders-jobs ApproximateAgeOfOldestMessage &gt; 900 s'. ה-Lambda של invoice-worker צורך את ה-SQS queue הזה (batch size 10). לקוחות מדווחים שחשבוניות לא מגיעות. הנה CloudWatch:"
      },
      data: "Queue: orders-jobs (Standard)  VisibilityTimeout=60s  RedrivePolicy=none\n\ntime   Visible  NotVisible  AgeOfOldest  NumberOfMessagesReceived  NumberOfMessagesDeleted\n02:00     120        40         35s           2,400                    2,380\n02:15   1,950       90        410s           6,900                    1,120\n02:30   8,700       90        880s          11,400                      310\n02:40  14,200       90      1,480s          12,100                      120\n\nLambda invoice-worker: Errors 98%  Duration p99 3.1s  ConcurrentExecutions 9",
      choices: [
        { label: { en: "Raise Lambda reserved concurrency to 200 to drain the backlog faster", he: "להעלות את ה-reserved concurrency של ה-Lambda ל-200 כדי לרוקן את ה-backlog מהר יותר" }, next: "s2bad", score: 0,
          feedback: { en: "98% errors means more workers just fail faster — and hammer downstream services. Received is high, Deleted near zero: it's a processing failure, not a capacity problem.", he: "98% שגיאות אומר שעוד workers פשוט ייכשלו מהר יותר — ויפציצו שירותים במורד הזרם. Received גבוה, Deleted כמעט אפס: זו בעיית עיבוד, לא בעיית קיבולת." } },
        { label: { en: "Look at the Lambda error logs and the ApproximateReceiveCount of messages", he: "להסתכל על לוגי השגיאות של ה-Lambda ועל ה-ApproximateReceiveCount של ההודעות" }, next: "s2", score: 10,
          feedback: { en: "Right: Received ≫ Deleted with 98% errors says messages are being retried, not processed. Find out why.", he: "נכון: Received ≫ Deleted עם 98% שגיאות אומר שהודעות חוזרות על עצמן, לא מעובדות. צריך להבין למה." } }
      ]
    },
    s2bad: {
      text: { en: "Concurrency jumps to 200. Errors stay at 98%, the billing API you call starts returning 429 to <em>other</em> services, and the backlog keeps growing. Your lead asks what the error actually is.", he: "ה-concurrency קופץ ל-200. השגיאות נשארות על 98%, ה-billing API שאתה קורא לו מתחיל להחזיר 429 לשירותים <em>אחרים</em>, וה-backlog ממשיך לגדול. ה-lead שלך שואל מה השגיאה בעצם." },
      choices: [
        { label: { en: "Roll concurrency back and read the logs", he: "להחזיר את ה-concurrency לאחור ולקרוא את הלוגים" }, next: "s2", score: 3,
          feedback: { en: "Good recovery — diagnose before scaling.", he: "התאוששות טובה — מאבחנים לפני שעושים scale." } }
      ]
    },
    s2: {
      text: { en: "Logs show the same error over and over. Sampling the queue shows a handful of messages with huge receive counts.", he: "הלוגים מראים את אותה שגיאה שוב ושוב. דגימה של ה-queue מראה כמה הודעות עם receive count עצום." },
      data: "[ERROR] KeyError: 'currency'  orderId=o-77812  (schema v3 message from new checkout release 01:55)\n[ERROR] Batch failed: 1 of 10 records raised; function returned error → whole batch returned to queue\n\n$ aws sqs receive-message --queue-url $Q --attribute-names ApproximateReceiveCount --max-number-of-messages 10\n  o-77812  ApproximateReceiveCount=214\n  o-77830  ApproximateReceiveCount=198\n  o-12001  ApproximateReceiveCount=37   (valid v2 message)\n  ...",
      choices: [
        { label: { en: "Purge the queue to stop the bleeding", he: "לעשות purge ל-queue כדי לעצור את הדימום" }, next: "lose", score: 0,
          feedback: { en: "Purge deletes ~14k valid orders' invoice jobs along with the bad ones. Irreversible data loss for a problem caused by a few messages.", he: "Purge מוחק ~14 אלף jobs של חשבוניות להזמנות תקינות יחד עם הרעות. אובדן נתונים בלתי הפיך בגלל בעיה שגרמו כמה הודעות." } },
        { label: { en: "Add a DLQ with a redrive policy (maxReceiveCount 5) and enable ReportBatchItemFailures on the event source mapping", he: "להוסיף DLQ עם redrive policy (maxReceiveCount 5) ולהפעיל ReportBatchItemFailures על ה-event source mapping" }, next: "s3", score: 10,
          feedback: { en: "Exactly. Poison messages get quarantined after 5 tries, and good messages in the same batch stop being retried with them.", he: "בדיוק. Poison messages מועברות להסגר אחרי 5 ניסיונות, והודעות טובות באותו batch מפסיקות לחזור יחד איתן." } },
        { label: { en: "Increase the visibility timeout to 12 hours so the bad messages stay hidden", he: "להגדיל את ה-visibility timeout ל-12 שעות כדי שההודעות הרעות יישארו מוסתרות" }, next: "s3meh", score: 2,
          feedback: { en: "It hides the symptom and also delays every legitimate retry by 12 h. The poison messages will be back.", he: "זה מסתיר את הסימפטום וגם מעכב כל retry לגיטימי ב-12 שעות. ה-poison messages יחזרו." } }
      ]
    },
    s3meh: {
      text: { en: "The backlog drains a bit, but the first transient DB error now delays those invoices by 12 hours, and at 14:40 the poison messages reappear. You need a real fix.", he: "ה-backlog מתרוקן קצת, אבל שגיאת DB חולפת ראשונה מעכבת עכשיו את החשבוניות האלה ב-12 שעות, וב-14:40 ה-poison messages חוזרות. צריך תיקון אמיתי." },
      choices: [
        { label: { en: "Revert the timeout; add a DLQ + ReportBatchItemFailures", he: "להחזיר את ה-timeout; להוסיף DLQ + ReportBatchItemFailures" }, next: "s3", score: 4,
          feedback: { en: "Now you're on the right path.", he: "עכשיו אתה בדרך הנכונה." } }
      ]
    },
    s3: {
      text: { en: "With the DLQ and partial batch responses in place, metrics recover within 20 minutes. The DLQ now holds 312 messages — all schema v3 from the new checkout release.", he: "עם ה-DLQ וה-partial batch responses, ה-metrics מתאוששים בתוך 20 דקות. ב-DLQ יש עכשיו 312 הודעות — כולן schema v3 מה-release החדש של ה-checkout." },
      data: "03:05  Visible 14,100  Deleted/min 3,900  Errors 2%\n03:25  Visible     40  AgeOfOldest 12s\norders-jobs-dlq: ApproximateNumberOfMessagesVisible = 312",
      choices: [
        { label: { en: "Redrive the DLQ back to the main queue right away", he: "לעשות redrive ל-DLQ בחזרה ל-queue הראשי מיד" }, next: "s4bad", score: 0,
          feedback: { en: "The worker still can't parse v3 — they'll fail 5 more times and come straight back to the DLQ.", he: "ה-worker עדיין לא יודע לפרסר v3 — הן ייכשלו עוד 5 פעמים ויחזרו ישר ל-DLQ." } },
        { label: { en: "Ship a worker fix that handles v3 (default currency from the order record), add a DLQ-depth alarm, then redrive", he: "לעשות deploy לתיקון ב-worker שמטפל ב-v3 (currency ברירת מחדל מרשומת ההזמנה), להוסיף alarm על עומק ה-DLQ, ואז redrive" }, next: "s4", score: 10,
          feedback: { en: "Fix first, then redrive — and make sure the next poison message pages someone.", he: "קודם תיקון, אחר כך redrive — ולוודא שה-poison message הבא יעיר מישהו." } }
      ]
    },
    s4bad: {
      text: { en: "312 messages bounce back to the DLQ within minutes. Nothing lost, but nothing gained either.", he: "312 הודעות חוזרות ל-DLQ בתוך דקות. שום דבר לא אבד, אבל גם לא הרווחת כלום." },
      choices: [
        { label: { en: "Fix the worker first, then redrive", he: "לתקן קודם את ה-worker, ואז redrive" }, next: "s4", score: 3,
          feedback: { en: "Correct order.", he: "הסדר הנכון." } }
      ]
    },
    s4: {
      text: { en: "The fix is deployed. You run the redrive and verify idempotency: invoice creation uses orderId as an idempotency key, so the messages that partially ran earlier won't double-bill.", he: "התיקון ב-deploy. אתה מריץ redrive ומוודא אידמפוטנטיות: יצירת חשבונית משתמשת ב-orderId כ-idempotency key, אז הודעות שרצו חלקית קודם לא יחייבו פעמיים." },
      data: "$ aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:111122223333:orders-jobs-dlq\n{ \"TaskHandle\": \"eyJ0YXNr...\" }\n$ aws sqs list-message-move-tasks --source-arn arn:aws:sqs:eu-west-1:111122223333:orders-jobs-dlq\n  Status: COMPLETED  ApproximateNumberOfMessagesMoved: 312\norders-jobs-dlq visible: 0   invoice-worker Errors: 0%",
      choices: [
        { label: { en: "Close the incident and write the post-incident review: schema contract tests between checkout and worker, DLQ on every queue, DLQ alarms", he: "לסגור את ה-incident ולכתוב post-incident review: contract tests ל-schema בין ה-checkout ל-worker, DLQ על כל queue, alarms על DLQs" }, next: "win", score: 10,
          feedback: { en: "That closes the loop on the root cause (an unversioned schema change) and on the missing safety net.", he: "זה סוגר את המעגל גם על שורש הבעיה (שינוי schema בלי versioning) וגם על רשת הביטחון שחסרה." } },
        { label: { en: "Close the incident; it's fixed", he: "לסגור את ה-incident; זה תוקן" }, next: "win", score: 5,
          feedback: { en: "Fixed for now — but without contract tests the next schema change does it again.", he: "תוקן לעכשיו — אבל בלי contract tests שינוי ה-schema הבא יעשה את זה שוב." } }
      ]
    },
    win: {
      text: { en: "Invoices are flowing, no order was lost or double-billed, and every queue now has a DLQ with an alarm. A poison message is a quarantine problem, not a scaling problem.", he: "החשבוניות זורמות, אף הזמנה לא אבדה או חויבה פעמיים, ולכל queue יש עכשיו DLQ עם alarm. Poison message זו בעיית הסגר, לא בעיית scaling." },
      end: "win"
    },
    lose: {
      text: { en: "The purge wiped 14,200 jobs. Finance spends two days rebuilding invoices from the orders DB, and the poison messages return with the next checkout publish because nothing was fixed. Lesson: quarantine with a DLQ, never purge a queue holding valid work.", he: "ה-purge מחק 14,200 jobs. הכספים מבזבזים יומיים על בנייה מחדש של חשבוניות מה-DB של ההזמנות, וה-poison messages חוזרות עם ה-publish הבא של ה-checkout כי שום דבר לא תוקן. הלקח: להעביר להסגר עם DLQ, אף פעם לא לעשות purge ל-queue שמחזיק עבודה תקינה." },
      end: "lose"
    }
  },
  lessons: ["cloud-event-services", "arch-queues", "cloud-serverless"]
});
