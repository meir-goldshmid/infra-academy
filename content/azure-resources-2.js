window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Azure Resources track, part 2: the messaging trio in depth.
   Event Hubs (order 4), Event Grid (order 5), Service Bus (order 6).
   The family comparison lives in azure-iot-hub-vs-event-hubs-vs-event-grid.
   Limits verified against learn.microsoft.com, December 2026.
   ========================================================================= */
(function () {
const t = (en, he) => ({ en, he });

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "azure-event-hubs",
  track: "azure",
  order: 4,
  icon: "📨",
  level: 3,
  minutes: 18,
  title: t(
    "Azure Event Hubs in Depth: Partitions, Consumer Groups, Checkpoints, Tiers and Capture",
    "Azure Event Hubs לעומק: partitions, consumer groups, checkpoints, שכבות ו-Capture"
  ),
  tldr: t(
    "Event Hubs is a managed, partitioned, append-only log that speaks Kafka: producers write with a partition key, every consumer group reads every partition at its own pace and saves its position as a checkpoint in Blob Storage. You buy capacity per namespace (TUs on Standard at 1 MB/s in and 2 MB/s out each, PUs on Premium, CUs on Dedicated), partitions cap your parallelism and can only be added on Premium and Dedicated, retention is 1 to 90 days, and Capture archives the stream to Blob or ADLS.",
    "Event Hubs הוא log מנוהל ומחולק ל-partitions שרק מוסיפים לו, והוא מדבר Kafka: ה-producers כותבים עם partition key, וכל consumer group קורא כל partition בקצב שלו ושומר את המיקום שלו כ-checkpoint ב-Blob Storage. קונים קיבולת לכל namespace: ב-Standard יחידות TU של 1 MB/s בכניסה ו-2 MB/s ביציאה כל אחת, ב-Premium יחידות PU וב-Dedicated יחידות CU. מספר ה-partitions קובע את המקביליות ואפשר להוסיף partitions רק ב-Premium וב-Dedicated, ה-retention הוא בין יום אחד ל-90 ימים, ו-Capture מארכב את הזרם ל-Blob או ל-ADLS."
  ),
  analogy: t(
    "Picture a recording room with 16 tape recorders running side by side. Every incoming call (event) is recorded on one tape, picked by the caller's ID, so the same caller always lands on the same tape, in order. Several teams (consumer groups) listen to all the tapes independently, and each team keeps its own bookmark on every tape (the checkpoint). Tapes are wiped after the retention period, and Capture is the intern who copies every tape to the archive every few minutes. You pay for the size of the room (TUs or PUs), not for the number of tapes.",
    "תחשוב על חדר הקלטות עם 16 רשמקולים שרצים במקביל. כל שיחה נכנסת (event) מוקלטת על קלטת אחת, שנבחרת לפי המזהה של המתקשר, כך שאותו מתקשר תמיד נוחת על אותה קלטת ולפי הסדר. כמה צוותים (consumer groups) מאזינים לכל הקלטות בנפרד, ולכל צוות יש סימנייה משלו על כל קלטת (ה-checkpoint). הקלטות נמחקות בסוף תקופת ה-retention, ו-Capture הוא המתמחה שמעתיק כל כמה דקות את כל הקלטות לארכיון. אתה משלם על גודל החדר (TUs או PUs), לא על מספר הקלטות."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בו"),
      body: t(
`<p>The family comparison (IoT Hub vs Event Hubs vs Event Grid vs Service Bus) is in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">Azure's Messaging Family</a>. This lesson goes deep on Event Hubs only.</p>
<p>Event Hubs is a big-data ingestion service built as a <strong>partitioned, append-only log</strong>. Readers never delete events; events simply age out at the end of the retention period. Every reader keeps its own position, so it can stop, restart, or rewind and read the same data again.</p>
<ul>
<li><strong>Use it for:</strong> telemetry and clickstreams, fan-in of application and audit logs, CDC streams, IoT data after IoT Hub, feeding Stream Analytics, Fabric, Databricks or Azure Data Explorer, and any workload where you'd run Kafka but don't want to operate brokers.</li>
<li><strong>Don't use it for:</strong> work items that need a per-message ack, retry and dead-letter queue (that's Service Bus), "something happened" notifications pushed to a handler (Event Grid), talking back to devices (IoT Hub), or long-term storage (retention tops out at 90 days, so archive with Capture).</li>
</ul>
<blockquote>💡 Pick Event Hubs when the value is in the stream and several readers need it at their own pace. Pick <a href="#/lesson/azure-service-bus">Service Bus</a> instead when each message is a job that one worker must finish exactly once.</blockquote>`,
`<p>ההשוואה בין בני המשפחה (IoT Hub מול Event Hubs מול Event Grid מול Service Bus) נמצאת בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">משפחת ה-messaging של Azure</a>. השיעור הזה צולל רק ל-Event Hubs.</p>
<p>Event Hubs הוא שירות קליטה של big data שבנוי כ-<strong>log מחולק ל-partitions שרק מוסיפים לו</strong>. קוראים אף פעם לא מוחקים events; ה-events פשוט פגים בסוף תקופת ה-retention. כל קורא שומר את המיקום שלו, אז הוא יכול לעצור, לעלות מחדש או לחזור אחורה ולקרוא שוב את אותו דאטה.</p>
<ul>
<li><strong>מתי כן:</strong> טלמטריה ו-clickstreams, איסוף של לוגים אפליקטיביים ולוגי audit למקום אחד, זרמי CDC, דאטה של IoT אחרי IoT Hub, הזנה של Stream Analytics, Fabric, Databricks או Azure Data Explorer, וכל עומס שבו היית מריץ Kafka אבל לא רוצה לתחזק brokers.</li>
<li><strong>מתי לא:</strong> משימות שצריכות ack, retry ו-dead-letter queue לכל הודעה (בשביל זה יש Service Bus), התראות של "משהו קרה" שנדחפות ל-handler (זה Event Grid), דיבור חזרה למכשירים (IoT Hub), ואחסון לטווח ארוך (ה-retention נעצר ב-90 ימים, אז מארכבים עם Capture).</li>
</ul>
<blockquote>💡 בוחרים Event Hubs כשהערך נמצא בזרם וכמה קוראים צריכים אותו כל אחד בקצב שלו. בוחרים <a href="#/lesson/azure-service-bus">Service Bus</a> כשכל הודעה היא משימה ש-worker אחד צריך לסיים פעם אחת בדיוק.</blockquote>`
      )
    },
    {
      h: t("The core model: namespace, event hub, partitions, consumer groups, checkpoints", "מודל הליבה: namespace, event hub, partitions, consumer groups, checkpoints"),
      body: t(
`<ul>
<li><strong>Namespace</strong> (<code>evh-contoso.servicebus.windows.net</code>): the unit you buy capacity for, the network and identity boundary, and the Kafka "cluster" endpoint.</li>
<li><strong>Event hub</strong>: a Kafka topic. Holds N <strong>partitions</strong>, each an ordered sequence where every event gets an offset and a sequence number. The producer sets a <strong>partition key</strong>; a static hash maps it to a partition, so all events of <code>device-42</code> stay together and in order. No key means round-robin.</li>
<li><strong>Consumer group</strong>: an independent view of the whole hub (a Kafka consumer group). Inside one group, each partition is owned by one reader at a time, so <em>partitions = max parallel readers per group</em>. Every app gets its own group.</li>
<li><strong>Checkpoint</strong>: the reader's saved position. With the AMQP SDKs the <em>client</em> writes it to a Blob container (the service doesn't track it); Kafka clients commit offsets to Event Hubs itself.</li>
</ul>
<p>Limits that matter, as of 2026:</p>
<table><tr><th></th><th>Basic</th><th>Standard</th><th>Premium</th><th>Dedicated</th></tr>
<tr><td>Capacity unit</td><td>TU</td><td>TU</td><td>PU (isolated CPU/memory)</td><td>CU (single tenant)</td></tr>
<tr><td>Per unit</td><td colspan="2">In: 1 MB/s or 1,000 events/s. Out: 2 MB/s or 4,096 events/s</td><td>No fixed limit (about 5-10 MB/s in per PU)</td><td>No fixed limit</td></tr>
<tr><td>Max units</td><td>40 TUs</td><td>40 TUs</td><td>16 PUs</td><td>10 CUs (more on request)</td></tr>
<tr><td>Max event or batch</td><td>256 KB</td><td>1 MB</td><td>1 MB</td><td>20 MB</td></tr>
<tr><td>Retention</td><td>1 day</td><td>7 days</td><td>90 days</td><td>90 days</td></tr>
<tr><td>Partitions per hub</td><td>32</td><td>32</td><td>100 (200 per PU per namespace)</td><td>1,024</td></tr>
<tr><td>Add partitions later</td><td>No</td><td>No</td><td>Yes, never remove</td><td>Yes, never remove</td></tr>
<tr><td>Consumer groups per hub</td><td>1</td><td>20</td><td>100</td><td>1,000</td></tr>
<tr><td>Kafka, Schema Registry</td><td>No</td><td>Yes</td><td>Yes</td><td>Yes</td></tr>
<tr><td>Capture</td><td>No</td><td>Extra charge</td><td>Included</td><td>Included</td></tr>
<tr><td>Private link, CMK</td><td>No, No</td><td>Yes, No</td><td>Yes, Yes</td><td>Yes, Yes</td></tr></table>
<p><strong>Choosing the partition count:</strong> on Standard it's permanent, so size for peak. Microsoft's starting point is about 1 MB/s in and 2 MB/s out <em>per partition</em> on Standard. Take <code>max(ingress MB/s ÷ 1, egress MB/s ÷ 2, peak reader instances)</code> and round up. Partitions don't cost anything on Standard (you pay per TU), but more partitions mean more checkpoints and more rebalancing. On Premium you can add partitions later, but that changes the key-to-partition mapping, so per-key order breaks across the change.</p>`,
`<ul>
<li><strong>Namespace</strong> (<code>evh-contoso.servicebus.windows.net</code>): היחידה שעליה קונים קיבולת, גבול הרשת והזהות, וה-endpoint של "ה-cluster" מבחינת Kafka.</li>
<li><strong>Event hub</strong>: המקביל ל-topic ב-Kafka. מחזיק N <strong>partitions</strong>, כל אחד רצף מסודר שבו כל event מקבל offset ו-sequence number. ה-producer קובע <strong>partition key</strong>, ו-hash קבוע ממפה אותו ל-partition, כך שכל ה-events של <code>device-42</code> נשארים יחד ולפי הסדר. בלי key החלוקה היא round-robin.</li>
<li><strong>Consumer group</strong>: מבט עצמאי על כל ה-hub (כמו consumer group ב-Kafka). בתוך group אחד, כל partition שייך לקורא אחד בכל רגע, ולכן <em>מספר ה-partitions הוא מספר הקוראים המקבילים המקסימלי לכל group</em>. לכל אפליקציה group משלה.</li>
<li><strong>Checkpoint</strong>: המיקום השמור של הקורא. עם ה-SDKs של AMQP ה-<em>client</em> כותב אותו ל-container ב-Blob (השירות לא עוקב אחריו), ו-clients של Kafka עושים commit ל-offsets ב-Event Hubs עצמו.</li>
</ul>
<p>המגבלות שחשובות, נכון ל-2026:</p>
<table><tr><th></th><th>Basic</th><th>Standard</th><th>Premium</th><th>Dedicated</th></tr>
<tr><td>יחידת קיבולת</td><td>TU</td><td>TU</td><td>PU (CPU וזיכרון מבודדים)</td><td>CU (single tenant)</td></tr>
<tr><td>ליחידה</td><td colspan="2">כניסה: 1 MB/s או 1,000 events/s. יציאה: 2 MB/s או 4,096 events/s</td><td>בלי מגבלה קבועה (בערך 5-10 MB/s כניסה ל-PU)</td><td>בלי מגבלה קבועה</td></tr>
<tr><td>מקסימום יחידות</td><td>40 TUs</td><td>40 TUs</td><td>16 PUs</td><td>10 CUs (יותר בבקשה)</td></tr>
<tr><td>גודל event או batch</td><td>256 KB</td><td>1 MB</td><td>1 MB</td><td>20 MB</td></tr>
<tr><td>Retention</td><td>יום אחד</td><td>7 ימים</td><td>90 ימים</td><td>90 ימים</td></tr>
<tr><td>Partitions ל-hub</td><td>32</td><td>32</td><td>100 (ו-200 לכל PU ברמת ה-namespace)</td><td>1,024</td></tr>
<tr><td>הוספת partitions אחר כך</td><td>לא</td><td>לא</td><td>כן, אף פעם לא הורדה</td><td>כן, אף פעם לא הורדה</td></tr>
<tr><td>Consumer groups ל-hub</td><td>1</td><td>20</td><td>100</td><td>1,000</td></tr>
<tr><td>Kafka ו-Schema Registry</td><td>לא</td><td>כן</td><td>כן</td><td>כן</td></tr>
<tr><td>Capture</td><td>לא</td><td>בתשלום נוסף</td><td>כלול</td><td>כלול</td></tr>
<tr><td>Private link ו-CMK</td><td>לא, לא</td><td>כן, לא</td><td>כן, כן</td><td>כן, כן</td></tr></table>
<p><strong>בחירת מספר ה-partitions:</strong> ב-Standard זה קבוע לתמיד, אז מתכננים לשיא. נקודת ההתחלה של Microsoft היא בערך 1 MB/s כניסה ו-2 MB/s יציאה <em>לכל partition</em> ב-Standard. לוקחים את <code>max(ingress MB/s ÷ 1, egress MB/s ÷ 2, peak reader instances)</code> ומעגלים למעלה. ב-Standard ה-partitions לא עולים כסף (משלמים לפי TU), אבל יותר partitions זה יותר checkpoints ויותר rebalancing. ב-Premium אפשר להוסיף partitions בהמשך, אבל זה משנה את המיפוי של key ל-partition, ולכן הסדר לכל key נשבר סביב השינוי.</p>`
      )
    },
    {
      h: t("Hands-on: create it, produce, consume with checkpoints, Kafka and Capture", "Hands-on: יצירה, כתיבה, קריאה עם checkpoints, Kafka ו-Capture"),
      body: t(
`<pre>az eventhubs namespace create -g rg-telemetry -n evh-contoso-telemetry -l westeurope \\
  --sku Standard --capacity 2 --enable-auto-inflate true --maximum-throughput-units 10 \\
  --disable-local-auth true
az eventhubs eventhub create -g rg-telemetry --namespace-name evh-contoso-telemetry \\
  -n telemetry --partition-count 16 --cleanup-policy Delete --retention-time-in-hours 72
az eventhubs eventhub consumer-group create -g rg-telemetry \\
  --namespace-name evh-contoso-telemetry --eventhub-name telemetry -n analytics</pre>
<p>The same thing in Bicep:</p>
<pre>resource ns 'Microsoft.EventHub/namespaces@2024-01-01' = {
  name: 'evh-contoso-telemetry'
  location: location
  sku: { name: 'Standard', tier: 'Standard', capacity: 2 }
  properties: {
    isAutoInflateEnabled: true
    maximumThroughputUnits: 10
    disableLocalAuth: true          // Entra ID only, no SAS keys
    minimumTlsVersion: '1.2'
  }
}
resource hub 'Microsoft.EventHub/namespaces/eventhubs@2024-01-01' = {
  parent: ns
  name: 'telemetry'
  properties: {
    partitionCount: 16
    retentionDescription: { cleanupPolicy: 'Delete', retentionTimeInHours: 72 }
  }
}
resource cg 'Microsoft.EventHub/namespaces/eventhubs/consumergroups@2024-01-01' = {
  parent: hub
  name: 'analytics'
}</pre>
<p>Produce with a partition key, consume with a Blob checkpoint store (Python, <code>azure-eventhub</code> + <code>azure-eventhub-checkpointstoreblob-aio</code>):</p>
<pre>from azure.eventhub import EventHubProducerClient, EventData
from azure.identity import DefaultAzureCredential

producer = EventHubProducerClient(
    fully_qualified_namespace="evh-contoso-telemetry.servicebus.windows.net",
    eventhub_name="telemetry", credential=DefaultAzureCredential())
with producer:
    batch = producer.create_batch(partition_key="device-42")   # same key = same partition, in order
    batch.add(EventData('{"temp": 21.5}'))
    producer.send_batch(batch)

# consumer.py (async)
from azure.eventhub.aio import EventHubConsumerClient
from azure.eventhub.extensions.checkpointstoreblobaio import BlobCheckpointStore
from azure.identity.aio import DefaultAzureCredential

cred = DefaultAzureCredential()
store = BlobCheckpointStore("https://stcontosockpt.blob.core.windows.net", "checkpoints", credential=cred)
client = EventHubConsumerClient("evh-contoso-telemetry.servicebus.windows.net", "analytics",
                                eventhub_name="telemetry", credential=cred, checkpoint_store=store)
seen = 0
async def on_event(ctx, event):
    global seen
    handle(event.body_as_json())            # must be idempotent: replays happen
    seen += 1
    if seen % 100 == 0:                     # checkpoint every N events, AFTER processing
        await ctx.update_checkpoint(event)

async with client:
    await client.receive(on_event=on_event, starting_position="-1")</pre>
<ul>
<li><strong>Load balancing:</strong> the processor (<code>EventProcessorClient</code> in .NET/Java, the consumer client with a checkpoint store in Python/JS) writes ownership records into the same container and spreads partitions across running instances. Start a fourth instance and it takes partitions from the others; with more instances than partitions the extras sit idle.</li>
<li><strong>Delivery is at-least-once:</strong> after a crash a new owner resumes from the last checkpoint and re-reads everything after it. Checkpoint after processing, never before, and make the handler idempotent.</li>
<li><strong>Ordering</strong> exists only inside a partition. Don't send to a fixed partition ID: if that partition is unavailable, sends fail, while key-based sends keep working.</li>
<li><strong>Kafka endpoint:</strong> point any Kafka 1.0+ client at <code>evh-contoso-telemetry.servicebus.windows.net:9093</code> with <code>security.protocol=SASL_SSL</code>. Use <code>sasl.mechanism=OAUTHBEARER</code> with an Entra token callback; the <code>PLAIN</code> + <code>$ConnectionString</code> form only works when SAS is enabled. An event hub is a topic; no brokers or ZooKeeper to run.</li>
<li><strong>Schema Registry</strong> (Standard and up) stores Avro or JSON schemas in schema groups inside the namespace, so producers send a schema ID instead of the schema.</li>
<li><strong>Capture</strong> writes each partition to Blob or ADLS Gen2 as Avro files on a time-or-size window (whichever fills first), at <code>{Namespace}/{EventHub}/{PartitionId}/{Year}/{Month}/{Day}/{Hour}/{Minute}/{Second}</code>. It reads from internal storage, so it doesn't eat your egress. For Parquet, use the Stream Analytics no-code editor. It only captures events that arrive after you turn it on, and it writes empty files when idle unless you disable that.</li>
</ul>`,
`<pre>az eventhubs namespace create -g rg-telemetry -n evh-contoso-telemetry -l westeurope \\
  --sku Standard --capacity 2 --enable-auto-inflate true --maximum-throughput-units 10 \\
  --disable-local-auth true
az eventhubs eventhub create -g rg-telemetry --namespace-name evh-contoso-telemetry \\
  -n telemetry --partition-count 16 --cleanup-policy Delete --retention-time-in-hours 72
az eventhubs eventhub consumer-group create -g rg-telemetry \\
  --namespace-name evh-contoso-telemetry --eventhub-name telemetry -n analytics</pre>
<p>אותו דבר ב-Bicep:</p>
<pre>resource ns 'Microsoft.EventHub/namespaces@2024-01-01' = {
  name: 'evh-contoso-telemetry'
  location: location
  sku: { name: 'Standard', tier: 'Standard', capacity: 2 }
  properties: {
    isAutoInflateEnabled: true
    maximumThroughputUnits: 10
    disableLocalAuth: true          // Entra ID only, no SAS keys
    minimumTlsVersion: '1.2'
  }
}
resource hub 'Microsoft.EventHub/namespaces/eventhubs@2024-01-01' = {
  parent: ns
  name: 'telemetry'
  properties: {
    partitionCount: 16
    retentionDescription: { cleanupPolicy: 'Delete', retentionTimeInHours: 72 }
  }
}
resource cg 'Microsoft.EventHub/namespaces/eventhubs/consumergroups@2024-01-01' = {
  parent: hub
  name: 'analytics'
}</pre>
<p>כותבים עם partition key וקוראים עם checkpoint store ב-Blob (Python, עם <code>azure-eventhub</code> ו-<code>azure-eventhub-checkpointstoreblob-aio</code>):</p>
<pre>from azure.eventhub import EventHubProducerClient, EventData
from azure.identity import DefaultAzureCredential

producer = EventHubProducerClient(
    fully_qualified_namespace="evh-contoso-telemetry.servicebus.windows.net",
    eventhub_name="telemetry", credential=DefaultAzureCredential())
with producer:
    batch = producer.create_batch(partition_key="device-42")   # same key = same partition, in order
    batch.add(EventData('{"temp": 21.5}'))
    producer.send_batch(batch)

# consumer.py (async)
from azure.eventhub.aio import EventHubConsumerClient
from azure.eventhub.extensions.checkpointstoreblobaio import BlobCheckpointStore
from azure.identity.aio import DefaultAzureCredential

cred = DefaultAzureCredential()
store = BlobCheckpointStore("https://stcontosockpt.blob.core.windows.net", "checkpoints", credential=cred)
client = EventHubConsumerClient("evh-contoso-telemetry.servicebus.windows.net", "analytics",
                                eventhub_name="telemetry", credential=cred, checkpoint_store=store)
seen = 0
async def on_event(ctx, event):
    global seen
    handle(event.body_as_json())            # must be idempotent: replays happen
    seen += 1
    if seen % 100 == 0:                     # checkpoint every N events, AFTER processing
        await ctx.update_checkpoint(event)

async with client:
    await client.receive(on_event=on_event, starting_position="-1")</pre>
<ul>
<li><strong>חלוקת עומס:</strong> ה-processor (<code>EventProcessorClient</code> ב-.NET וב-Java, וה-consumer client עם checkpoint store ב-Python וב-JS) כותב רשומות בעלות לאותו container ומפזר את ה-partitions בין ה-instances שרצים. מעלים instance רביעי והוא לוקח partitions מהאחרים. כשיש יותר instances מ-partitions, העודפים יושבים בטל.</li>
<li><strong>המסירה היא at-least-once:</strong> אחרי קריסה, הבעלים החדש ממשיך מה-checkpoint האחרון וקורא שוב את כל מה שאחריו. עושים checkpoint אחרי העיבוד ולא לפניו, ובונים handler שהוא idempotent.</li>
<li><strong>סדר</strong> קיים רק בתוך partition. אל תשלח ל-partition ID קבוע: אם ה-partition הזה לא זמין, השליחות נכשלות, ושליחה לפי key ממשיכה לעבוד.</li>
<li><strong>Endpoint של Kafka:</strong> מכוונים כל client של Kafka 1.0 ומעלה ל-<code>evh-contoso-telemetry.servicebus.windows.net:9093</code> עם <code>security.protocol=SASL_SSL</code>. משתמשים ב-<code>sasl.mechanism=OAUTHBEARER</code> עם callback שמביא token של Entra. הצורה של <code>PLAIN</code> עם <code>$ConnectionString</code> עובדת רק כש-SAS פעיל. כל event hub הוא topic, ואין brokers או ZooKeeper להריץ.</li>
<li><strong>Schema Registry</strong> (מ-Standard ומעלה) שומר סכמות Avro או JSON ב-schema groups בתוך ה-namespace, כך שה-producers שולחים מזהה סכמה במקום את הסכמה עצמה.</li>
<li><strong>Capture</strong> כותב כל partition ל-Blob או ל-ADLS Gen2 כקבצי Avro לפי חלון של זמן או גודל (מה שמתמלא קודם), בנתיב <code>{Namespace}/{EventHub}/{PartitionId}/{Year}/{Month}/{Day}/{Hour}/{Minute}/{Second}</code>. הוא קורא מהאחסון הפנימי, אז הוא לא אוכל לך egress. בשביל Parquet משתמשים ב-no-code editor של Stream Analytics. הוא תופס רק events שמגיעים אחרי שהפעלת אותו, וכותב קבצים ריקים כשאין תנועה, אלא אם כיבית את זה.</li>
</ul>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Identity first:</strong> give apps a managed identity and data-plane roles: <code>Azure Event Hubs Data Sender</code> for producers, <code>Azure Event Hubs Data Receiver</code> for consumers, scoped to the single event hub, not the namespace. Then set <code>disableLocalAuth: true</code> so SAS keys and connection strings stop working. The consumer's identity also needs <code>Storage Blob Data Contributor</code> on the checkpoint container.</li>
<li><strong>If you must use SAS:</strong> create a Send-only policy on the event hub. The namespace's <code>RootManageSharedAccessKey</code> can manage everything, and it's the key that leaks into app settings and Git.</li>
<li><strong>Network:</strong> private endpoints on Standard and above (not Basic), with the private DNS zone <code>privatelink.servicebus.windows.net</code>, then <code>publicNetworkAccess: Disabled</code>. Ports: AMQP 5671, AMQP over WebSockets and HTTPS 443, Kafka 9093. Behind a strict firewall, AMQP over WebSockets on 443 is often the only thing that gets out.</li>
<li><strong>Encryption:</strong> always on at rest with Microsoft-managed keys; customer-managed keys only on Premium and Dedicated. Enforce TLS 1.2 with <code>minimumTlsVersion</code>.</li>
<li><strong>Capture identity:</strong> with a managed identity, Capture can write to a storage account in another subscription. It needs data-plane write on the container (Storage Blob Data Owner is the documented role).</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: a connection string with the root key in a Function app setting; a Basic namespace in production (no private link, 1 consumer group); two different apps sharing the <code>$Default</code> consumer group and stealing partitions from each other; a geo-DR secondary with no RBAC assignments (they aren't replicated).</blockquote>`,
`<ul>
<li><strong>קודם כל זהות:</strong> נותנים לאפליקציות managed identity ותפקידי data-plane: <code>Azure Event Hubs Data Sender</code> ל-producers ו-<code>Azure Event Hubs Data Receiver</code> לצרכנים, בהיקף של ה-event hub הבודד ולא של כל ה-namespace. אחר כך מגדירים <code>disableLocalAuth: true</code>, ומפתחות SAS ו-connection strings מפסיקים לעבוד. הזהות של הצרכן צריכה גם <code>Storage Blob Data Contributor</code> על ה-container של ה-checkpoints.</li>
<li><strong>אם חייבים SAS:</strong> יוצרים policy של Send בלבד על ה-event hub. ה-<code>RootManageSharedAccessKey</code> של ה-namespace יכול לנהל הכל, וזה בדיוק המפתח שדולף ל-app settings ול-Git.</li>
<li><strong>רשת:</strong> private endpoints זמינים מ-Standard ומעלה (לא ב-Basic), עם private DNS zone בשם <code>privatelink.servicebus.windows.net</code>, ואחר כך <code>publicNetworkAccess: Disabled</code>. הפורטים: AMQP על 5671, AMQP over WebSockets ו-HTTPS על 443, ו-Kafka על 9093. מאחורי firewall קשוח, AMQP over WebSockets על 443 הוא לפעמים הדבר היחיד שיוצא החוצה.</li>
<li><strong>הצפנה:</strong> תמיד דלוקה at rest עם מפתחות של Microsoft. מפתחות של הלקוח (CMK) רק ב-Premium וב-Dedicated. אוכפים TLS 1.2 עם <code>minimumTlsVersion</code>.</li>
<li><strong>הזהות של Capture:</strong> עם managed identity, Capture יכול לכתוב ל-storage account ב-subscription אחר. הוא צריך הרשאת כתיבה ב-data-plane על ה-container (התפקיד המתועד הוא Storage Blob Data Owner).</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: connection string עם מפתח ה-root ב-app setting של Function; namespace ב-Basic ב-production (בלי private link ועם consumer group אחד); שתי אפליקציות שונות שחולקות את ה-consumer group בשם <code>$Default</code> וגונבות partitions אחת מהשנייה; secondary של geo-DR בלי RBAC (הוא לא משוכפל).</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "סקייל, אמינות ועלות"),
      body: t(
`<p><strong>Throttling:</strong> go over your TUs on ingress and sends fail with <code>ServerBusy</code> (an <code>EventHubsException</code> with reason <code>ServiceBusy</code>). Egress doesn't throw; readers just can't go faster. The <code>ThrottledRequests</code> metric tells you. Fixes: more TUs, auto-inflate (it scales up, but never back down, so lower it yourself), batching, or Premium. A single hot partition key can't go faster than one partition, however many TUs you buy. Other ceilings: 5 non-epoch readers per partition per consumer group, 5,000 concurrent receive requests per hub, 5,000 connections per Standard namespace.</p>
<p><strong>High availability and DR:</strong></p>
<table><tr><th></th><th>Availability zones</th><th>Geo-disaster recovery</th><th>Geo-replication</th></tr>
<tr><td>Tiers</td><td>All</td><td>Standard, Premium, Dedicated</td><td>Premium, Dedicated</td></tr>
<tr><td>Replicates</td><td>Data across zones in the region</td><td>Metadata only (hubs, consumer groups), via an alias</td><td>Metadata, events and consumer offsets</td></tr>
<tr><td>Failover</td><td>Automatic</td><td>Manual, one-way; the pairing breaks</td><td>Manual promotion; sync (RPO 0) or async (max lag you set)</td></tr>
<tr><td>After failover</td><td>Nothing to do</td><td>Empty hubs: start from latest or a timestamp</td><td>Keep reading; the AMQP checkpoint store must be reachable too</td></tr></table>
<p><strong>Cost levers:</strong> Standard bills TU-hours, ingress per million events, and Capture per TU. Premium bills PU-hours with ingress and Capture included; Dedicated bills CU-hours. Partition count is free. The classic surprise bills:</p>
<ul>
<li>Auto-inflate jumped to 20 TUs during a backfill and stayed there for a month.</li>
<li>Geo-replication on Premium means the same PUs again in the secondary region, plus per-GB replication.</li>
<li>Checkpointing after every event: millions of Blob writes a day, and the Storage bill beats the Event Hubs bill.</li>
</ul>
<p><strong>Alert on:</strong> <code>ThrottledRequests</code> &gt; 0; consumer lag per partition (last enqueued sequence number minus the checkpoint, from the SDK or Kafka lag tools, because there's no native AMQP lag metric); <code>IncomingMessages</code> vs <code>OutgoingMessages</code> drifting apart; <code>ServerErrors</code> and <code>UserErrors</code>; <code>CaptureBacklog</code>. Scale consumers on lag with <a href="#/lesson/k8s-keda">KEDA</a>'s Event Hubs scaler.</p>`,
`<p><strong>Throttling:</strong> עוברים את ה-TUs בכניסה והשליחות נכשלות עם <code>ServerBusy</code> (<code>EventHubsException</code> עם reason בשם <code>ServiceBusy</code>). ביציאה אין exception; הקוראים פשוט לא מצליחים לרוץ מהר יותר. המדד <code>ThrottledRequests</code> מספר לך. הפתרונות: עוד TUs, auto-inflate (הוא מעלה ואף פעם לא מוריד, אז תוריד בעצמך), batching, או Premium. partition key חם אחד לא ירוץ מהר יותר מ-partition אחד, לא משנה כמה TUs תקנה. תקרות נוספות: 5 קוראים שאינם epoch לכל partition בכל consumer group, 5,000 בקשות receive במקביל לכל hub, ו-5,000 חיבורים ל-namespace ב-Standard.</p>
<p><strong>זמינות גבוהה ו-DR:</strong></p>
<table><tr><th></th><th>Availability zones</th><th>Geo-disaster recovery</th><th>Geo-replication</th></tr>
<tr><td>שכבות</td><td>כולן</td><td>Standard, Premium, Dedicated</td><td>Premium, Dedicated</td></tr>
<tr><td>מה משוכפל</td><td>הדאטה בין zones באותו region</td><td>רק metadata (hubs ו-consumer groups), דרך alias</td><td>metadata, events ו-offsets של הצרכנים</td></tr>
<tr><td>Failover</td><td>אוטומטי</td><td>ידני וחד-כיווני, וה-pairing נשבר</td><td>promotion ידני; סינכרוני (RPO 0) או אסינכרוני (עם lag מקסימלי שאתה קובע)</td></tr>
<tr><td>אחרי ה-failover</td><td>אין מה לעשות</td><td>hubs ריקים: מתחילים מהסוף או מנקודת זמן</td><td>ממשיכים לקרוא; גם ה-checkpoint store של AMQP צריך להיות זמין</td></tr></table>
<p><strong>מנופי עלות:</strong> ב-Standard משלמים על שעות TU, על events בכניסה לפי מיליון, ועל Capture לפי TU. ב-Premium משלמים על שעות PU, והכניסה ו-Capture כלולים. ב-Dedicated משלמים על שעות CU. מספר ה-partitions בחינם. החשבונות המפתיעים הקלאסיים:</p>
<ul>
<li>Auto-inflate קפץ ל-20 TUs בזמן backfill ונשאר שם חודש שלם.</li>
<li>Geo-replication ב-Premium אומר את אותם PUs שוב ב-region המשני, ועוד חיוב לכל GB משוכפל.</li>
<li>Checkpoint אחרי כל event: מיליוני כתיבות ל-Blob ביום, וחשבון ה-Storage עוקף את חשבון ה-Event Hubs.</li>
</ul>
<p><strong>התראות על:</strong> <code>ThrottledRequests</code> גדול מ-0; consumer lag לכל partition (ה-sequence number האחרון שנכנס פחות ה-checkpoint, מה-SDK או מכלי lag של Kafka, כי אין מדד lag מובנה ל-AMQP); פער שנפתח בין <code>IncomingMessages</code> ל-<code>OutgoingMessages</code>; <code>ServerErrors</code> ו-<code>UserErrors</code>; <code>CaptureBacklog</code>. את הצרכנים מגדילים לפי lag עם ה-scaler של Event Hubs ב-<a href="#/lesson/k8s-keda">KEDA</a>.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים האחרים"),
      body: t(
`<table><tr><th>Cloud</th><th>Service</th><th>Key difference from Event Hubs</th></tr>
<tr><td>AWS</td><td>Kinesis Data Streams</td><td>Shards instead of partitions, and you can split or merge shards later. KCL keeps leases and checkpoints in a DynamoDB table instead of Blob.</td></tr>
<tr><td>AWS</td><td>Amazon MSK</td><td>Real Apache Kafka brokers in your VPC: full Kafka feature set, but you size brokers and storage.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>No partitions to manage and per-message acks; ordering keys for per-key order; replay with seek to a timestamp or snapshot.</td></tr>
<tr><td>GCP</td><td>Managed Service for Apache Kafka</td><td>Managed Kafka clusters; closer to MSK than to Event Hubs.</td></tr>
<tr><td>Anywhere</td><td>Self-hosted Kafka, Confluent Cloud</td><td>Compaction, transactions and Kafka Streams with no compatibility gaps, at the price of running it or paying a vendor.</td></tr></table>
<p><strong>Migrating from Kafka:</strong> change the bootstrap server and auth, create the event hubs with the partition counts you need (on Standard they're fixed), and check the Kafka feature-support page for configs that behave differently. <strong>From Kinesis:</strong> a shard maps to a partition, the KCL lease table maps to the Blob checkpoint store, and resharding becomes "choose enough partitions up front". The Kafka mechanics themselves (lag, rebalancing, consumer groups) are in <a href="#/lesson/staff-kafka-deep">Kafka Deep Dive</a>.</p>`,
`<table><tr><th>ענן</th><th>שירות</th><th>ההבדל המרכזי מ-Event Hubs</th></tr>
<tr><td>AWS</td><td>Kinesis Data Streams</td><td>Shards במקום partitions, ואפשר לפצל או לאחד shards בהמשך. ה-KCL שומר leases ו-checkpoints בטבלת DynamoDB ולא ב-Blob.</td></tr>
<tr><td>AWS</td><td>Amazon MSK</td><td>brokers אמיתיים של Apache Kafka בתוך ה-VPC שלך: כל הפיצ'רים של Kafka, אבל אתה קובע את גודל ה-brokers והאחסון.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>אין partitions לנהל, ויש ack לכל הודעה; ordering keys לסדר לפי key; replay עם seek לנקודת זמן או ל-snapshot.</td></tr>
<tr><td>GCP</td><td>Managed Service for Apache Kafka</td><td>clusters מנוהלים של Kafka, יותר קרוב ל-MSK מאשר ל-Event Hubs.</td></tr>
<tr><td>בכל מקום</td><td>Kafka בניהול עצמי, Confluent Cloud</td><td>compaction, טרנזקציות ו-Kafka Streams בלי פערי תאימות, במחיר של להריץ את זה בעצמך או לשלם לספק.</td></tr></table>
<p><strong>מעבר מ-Kafka:</strong> מחליפים את ה-bootstrap server ואת האימות, יוצרים event hubs עם מספר ה-partitions שצריך (ב-Standard הוא קבוע), ובודקים בעמוד התאימות של Kafka אילו הגדרות מתנהגות אחרת. <strong>מעבר מ-Kinesis:</strong> כל shard הופך ל-partition, טבלת ה-leases של KCL הופכת ל-checkpoint store ב-Blob, ו-resharding הופך ל"תבחר מספיק partitions מראש". המכניקה של Kafka עצמה (lag, rebalancing, consumer groups) מוסברת בשיעור <a href="#/lesson/staff-kafka-deep">Kafka לעומק</a>.</p>`
      )
    }
  ],
  diagram:
`producers --partition key hash--> event hub "telemetry" (16 partitions)
                                   P0  | e0 e1 e2 e3 e4 ...
                                   P1  | e0 e1 e2 ...
                                   ...
                                   P15 | e0 e1 ...
consumer group "analytics":  inst-A owns P0-P7   inst-B owns P8-P15
                             checkpoints + ownership -> blob container "checkpoints"
consumer group "alerts":     reads the same events, own checkpoints
Capture: every 5 min or 300 MB -> ADLS Gen2 /ns/telemetry/P/yyyy/MM/dd/HH/mm/ss.avro`,
  handsOn: [
    { cmd: "az eventhubs namespace create -g rg-telemetry -n evh-contoso-telemetry -l westeurope --sku Standard --capacity 2 --enable-auto-inflate true --maximum-throughput-units 10 --disable-local-auth true",
      what: t("Create a Standard namespace with 2 TUs, auto-inflate up to 10, and SAS keys disabled from day one.", "יוצרים namespace ב-Standard עם 2 TUs, auto-inflate עד 10, ומפתחות SAS כבויים מהיום הראשון.") },
    { cmd: "az eventhubs eventhub create -g rg-telemetry --namespace-name evh-contoso-telemetry -n telemetry --partition-count 16 --cleanup-policy Delete --retention-time-in-hours 72",
      what: t("Create the hub. On Standard the 16 is permanent, so size it for peak readers and throughput.", "יוצרים את ה-hub. ב-Standard המספר 16 קבוע לתמיד, אז מתכננים אותו לשיא של קוראים ושל throughput.") },
    { cmd: "az role assignment create --assignee $APP_MI --role \"Azure Event Hubs Data Receiver\" --scope $NS_ID/eventhubs/telemetry",
      what: t("Grant a consumer's managed identity read access to one hub only, instead of handing out a connection string.", "נותנים ל-managed identity של צרכן הרשאת קריאה ל-hub אחד בלבד, במקום לחלק connection string.") },
    { cmd: "az eventhubs eventhub show -g rg-telemetry --namespace-name evh-contoso-telemetry -n telemetry --query \"{partitions:partitionIds, retention:retentionDescription}\"",
      what: t("Check partition IDs and retention before you size consumers or promise a replay window.", "בודקים את ה-partition IDs ואת ה-retention לפני שקובעים כמה צרכנים להריץ או מבטיחים חלון replay.") },
    { cmd: "az monitor metrics list --resource $NS_ID --metric ThrottledRequests IncomingMessages OutgoingMessages --interval PT1M --aggregation Total -o table",
      what: t("See throttling and in-vs-out per minute. Throttled requests above 0 mean you need more TUs or a better key spread.", "רואים throttling ואת היחס בין כניסה ליציאה בכל דקה. אם ThrottledRequests גדול מ-0, צריך עוד TUs או פיזור keys טוב יותר.") }
  ],
  mnemonic: t(
    "The namespace buys the speed, partitions set the lanes, consumer groups are the readers, checkpoints are their bookmarks.",
    "ה-namespace קונה את המהירות, ה-partitions קובעים את הנתיבים, ה-consumer groups הם הקוראים, וה-checkpoints הם הסימניות שלהם."
  ),
  pitfalls: [
    t("Creating a Standard hub with 4 partitions 'to start small'. You can't add partitions on Standard, so when you need 12 readers you'll be creating a new hub and moving every producer and consumer.",
      "ליצור hub ב-Standard עם 4 partitions \"כדי להתחיל בקטן\". ב-Standard אי אפשר להוסיף partitions, אז כשתצטרך 12 קוראים תיצור hub חדש ותעביר אליו כל producer וכל צרכן."),
    t("Checkpointing before processing (an event is lost if you crash) or after every single event (huge Blob transaction bill and slower reads). Checkpoint after processing, every N events or every few seconds.",
      "לעשות checkpoint לפני העיבוד (event הולך לאיבוד אם קורסים) או אחרי כל event (חשבון ענק על טרנזקציות Blob וקריאה איטית יותר). עושים checkpoint אחרי העיבוד, כל N events או כל כמה שניות."),
    t("Two different applications reading with the same consumer group. They fight over partition ownership and each one sees only part of the stream. One consumer group per application.",
      "שתי אפליקציות שונות שקוראות עם אותו consumer group. הן נלחמות על הבעלות על ה-partitions, וכל אחת רואה רק חלק מהזרם. consumer group אחד לכל אפליקציה."),
    t("Assuming geo-disaster recovery protects the data. It copies metadata only; after failover the hubs are empty and old offsets are meaningless. For data you need geo-replication (Premium or Dedicated) or your own replication.",
      "להניח ש-geo-disaster recovery מגן על הדאטה. הוא מעתיק רק metadata; אחרי failover ה-hubs ריקים וה-offsets הישנים חסרי משמעות. בשביל דאטה צריך geo-replication (ב-Premium או ב-Dedicated) או שכפול משלך.")
  ],
  interview: [
    { q: t("How do you choose the number of partitions for a new event hub?", "איך אתה בוחר מספר partitions ל-event hub חדש?"),
      a: t("Start from peak load: about 1 MB/s in and 2 MB/s out per partition on Standard, so partitions ≥ <code>max(ingress ÷ 1, egress ÷ 2)</code>. Then partitions ≥ the most consumer instances I'll run in one group, because extra instances sit idle. Check per-key ordering: one hot key can't go faster than one partition. On Standard the number is permanent, so I round up; on Premium I can add later but the key mapping changes. Throughput is bought separately in TUs or PUs.",
         "מתחילים מהעומס בשיא: בערך 1 MB/s כניסה ו-2 MB/s יציאה לכל partition ב-Standard, ולכן מספר ה-partitions צריך להיות לפחות <code>max(ingress ÷ 1, egress ÷ 2)</code>. אחר כך לפחות כמו מספר ה-instances הכי גדול שאריץ ב-group אחד, כי instances עודפים יושבים בטל. בודקים סדר לפי key: key חם אחד לא ירוץ מהר יותר מ-partition אחד. ב-Standard המספר קבוע לתמיד, אז מעגלים למעלה; ב-Premium אפשר להוסיף בהמשך, אבל המיפוי של ה-keys משתנה. את ה-throughput קונים בנפרד, ב-TUs או ב-PUs.") },
    { q: t("Producers get ServerBusy and consumers fall behind. Walk me through it.", "ה-producers מקבלים ServerBusy והצרכנים מפגרים. תעבור איתי על זה."),
      a: t("ServerBusy is ingress throttling: compare IncomingBytes per minute with TUs × 1 MB/s and check ThrottledRequests. Raise TUs or enable auto-inflate, batch sends, and look for a hot partition key. For lag, compare last enqueued sequence numbers with checkpoints per partition. If one partition lags, it's a hot key or a slow instance; if all lag, add instances (up to the partition count) or speed up the handler. Egress is capped too (2 MB/s per TU), and every consumer group shares it.",
         "ServerBusy זה throttling בכניסה: משווים את IncomingBytes לדקה מול TUs כפול 1 MB/s ובודקים את ThrottledRequests. מעלים TUs או מפעילים auto-inflate, שולחים ב-batches, ומחפשים partition key חם. בשביל ה-lag משווים לכל partition את ה-sequence number האחרון שנכנס מול ה-checkpoint. אם partition אחד מפגר, זה key חם או instance איטי; אם כולם מפגרים, מוסיפים instances (עד מספר ה-partitions) או מאיצים את ה-handler. גם היציאה מוגבלת (2 MB/s לכל TU), וכל ה-consumer groups חולקים אותה.") },
    { q: t("What's the difference between Event Hubs geo-disaster recovery and geo-replication?", "מה ההבדל בין geo-disaster recovery ל-geo-replication ב-Event Hubs?"),
      a: t("Geo-DR (Standard and up) pairs two namespaces behind an alias and replicates only metadata; failover is one-way, breaks the pairing, and consumers restart from latest or a timestamp on empty hubs. Geo-replication (Premium and Dedicated) extends one namespace to a second region and replicates metadata, events and consumer offsets, synchronously (RPO 0, higher latency, depends on both regions) or asynchronously with a max lag. Promotion is customer-initiated, and the AMQP checkpoint store has to survive the region loss too.",
         "Geo-DR (מ-Standard ומעלה) מחבר שני namespaces מאחורי alias ומשכפל רק metadata. ה-failover חד-כיווני, שובר את ה-pairing, והצרכנים מתחילים מחדש מהסוף או מנקודת זמן על hubs ריקים. Geo-replication (ב-Premium וב-Dedicated) פורש namespace אחד על region נוסף ומשכפל metadata, events ו-offsets של הצרכנים, באופן סינכרוני (RPO 0, latency גבוה יותר ותלות בשני ה-regions) או אסינכרוני עם lag מקסימלי. ה-promotion נעשה על ידי הלקוח, וגם ה-checkpoint store של AMQP צריך לשרוד את נפילת ה-region.") }
  ],
  quiz: [
    { q: t("How much ingress does one throughput unit give you on the Standard tier?", "כמה כניסה נותן throughput unit אחד בשכבת Standard?"),
      options: [
        t("10 MB/s or 10,000 events/s", "10 MB/s או 10,000 events/s"),
        t("256 KB/s, matching the Basic event size", "256 KB/s, כמו גודל ה-event ב-Basic"),
        t("1 MB/s or 1,000 events/s, whichever comes first", "1 MB/s או 1,000 events/s, מה שמגיע קודם"),
        t("Unlimited; you pay per event instead", "בלי הגבלה; משלמים לפי event במקום")
      ],
      answer: 2,
      explain: t("One TU = 1 MB/s or 1,000 events/s in, and 2 MB/s or 4,096 events/s out. Above that, sends are throttled with ServerBusy.", "TU אחד שווה 1 MB/s או 1,000 events/s בכניסה, ו-2 MB/s או 4,096 events/s ביציאה. מעבר לזה השליחות מקבלות throttling עם ServerBusy.") },
    { q: t("Your Standard-tier event hub has 4 partitions and you now need 12 parallel readers. What do you do?", "ל-event hub שלך ב-Standard יש 4 partitions, ועכשיו אתה צריך 12 קוראים במקביל. מה עושים?"),
      options: [
        t("Create a new event hub with more partitions and migrate producers and consumers", "יוצרים event hub חדש עם יותר partitions ומעבירים אליו את ה-producers והצרכנים"),
        t("Run 12 instances; the processor splits each partition three ways", "מריצים 12 instances; ה-processor מחלק כל partition לשלושה"),
        t("Raise the partition count with az eventhubs eventhub update", "מעלים את מספר ה-partitions עם az eventhubs eventhub update"),
        t("Add 8 more consumer groups", "מוסיפים עוד 8 consumer groups")
      ],
      answer: 0,
      explain: t("Partition count can't change on Basic or Standard (only Premium and Dedicated can add). One partition has one active reader per group, and extra consumer groups each read everything again; they don't split work.", "ב-Basic וב-Standard אי אפשר לשנות את מספר ה-partitions (רק ב-Premium וב-Dedicated אפשר להוסיף). לכל partition יש קורא פעיל אחד בכל group, ו-consumer groups נוספים קוראים כל אחד את הכל מחדש ולא מחלקים עבודה.") },
    { q: t("You run 12 processor instances in one consumer group against a hub with 8 partitions. What happens?", "אתה מריץ 12 instances של processor ב-consumer group אחד מול hub עם 8 partitions. מה קורה?"),
      options: [
        t("Each partition is read by 1.5 instances on average", "כל partition נקרא בממוצע על ידי 1.5 instances"),
        t("The service rejects the extra 4 connections with ServerBusy", "השירות דוחה את 4 החיבורים העודפים עם ServerBusy"),
        t("All 12 receive every event, so each event is processed 12 times", "כל ה-12 מקבלים כל event, וכל event מעובד 12 פעמים"),
        t("8 instances own one partition each, and 4 sit idle until a partition frees up", "8 instances מחזיקים partition אחד כל אחד, ו-4 יושבים בטל עד שמתפנה partition")
      ],
      answer: 3,
      explain: t("Within a consumer group a partition has one owner at a time. Extra instances get nothing until a rebalance frees a partition, which makes them handy as hot standbys but useless for throughput.", "בתוך consumer group לכל partition יש בעלים אחד בכל רגע. instances עודפים לא מקבלים כלום עד ש-rebalance משחרר partition. הם שימושיים כ-hot standby, אבל לא מוסיפים throughput.") },
    { q: t("What does Event Hubs geo-disaster recovery (the alias feature) replicate to the secondary namespace?", "מה geo-disaster recovery של Event Hubs (הפיצ'ר עם ה-alias) משכפל ל-namespace המשני?"),
      options: [
        t("Events and consumer checkpoints, synchronously", "events ו-checkpoints של צרכנים, באופן סינכרוני"),
        t("Metadata only: event hubs, consumer groups and their settings", "רק metadata: event hubs, consumer groups וההגדרות שלהם"),
        t("Everything, including RBAC role assignments", "הכל, כולל הקצאות RBAC"),
        t("Only the Capture files in Blob Storage", "רק קבצי Capture ב-Blob Storage")
      ],
      answer: 1,
      explain: t("Geo-DR is metadata-only and doesn't copy RBAC assignments either. Replicating events and offsets is the separate geo-replication feature on Premium and Dedicated.", "Geo-DR משכפל רק metadata, וגם לא מעתיק הקצאות RBAC. שכפול של events ו-offsets הוא פיצ'ר נפרד בשם geo-replication, ב-Premium וב-Dedicated.") }
  ],
  related: ["azure-iot-hub-vs-event-hubs-vs-event-grid", "azure-event-grid", "azure-service-bus", "azure-iot-hub", "staff-kafka-deep", "data-stream-processing", "data-contracts-schema-registry", "cloud-event-services", "k8s-keda", "rel-bcdr"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "azure-event-grid",
  track: "azure",
  order: 5,
  icon: "🕸️",
  level: 2,
  minutes: 16,
  title: t(
    "Azure Event Grid in Depth: Topics, Filters, Push and Pull Delivery, Retries and Dead-Lettering",
    "Azure Event Grid לעומק: topics, filters, push ו-pull, retries ו-dead-lettering"
  ),
  tldr: t(
    "Event Grid is a serverless pub/sub router for small discrete events. The Basic tier pushes events from system topics (Azure services), custom topics, domains and partner topics to webhooks, Functions, queues and Event Hubs, with filtering, at-least-once delivery, retries for up to 24 hours and optional dead-lettering to Blob. The Standard tier (namespaces) adds an MQTT broker and pull delivery with queue-like acks. Events are up to 1 MB, billed in 64 KB chunks, may arrive twice or out of order, so handlers must be idempotent.",
    "Event Grid הוא נתב pub/sub שהוא serverless, בשביל events קטנים ובודדים. שכבת Basic דוחפת events מ-system topics (שירותי Azure), custom topics, domains ו-partner topics אל webhooks, Functions, תורים ו-Event Hubs, עם סינון, מסירה at-least-once, ניסיונות חוזרים עד 24 שעות ו-dead-lettering אופציונלי ל-Blob. שכבת Standard (namespaces) מוסיפה MQTT broker ו-pull delivery עם ack כמו בתור. כל event עד 1 MB, החיוב לפי יחידות של 64 KB, ו-events יכולים להגיע פעמיים או לא לפי הסדר, אז ה-handlers חייבים להיות idempotent."
  ),
  analogy: t(
    "Event Grid is a building's mailroom for notices, not parcels. Departments (sources) drop short notes like 'invoice 42 was created'. The mailroom has a list of who wants which kind of note, filtered by type and by the first words of the subject, and walks each copy to the recipient's desk. If nobody answers, it tries again: after 10 seconds, 30 seconds, a minute, then hours apart, for up to a day. Notes it can never deliver go into a 'returned' box (the dead-letter container) if you gave it one, otherwise into the bin. It never keeps a copy, so if you want history, keep it yourself.",
    "Event Grid הוא חדר הדואר של בניין, בשביל הודעות ולא בשביל חבילות. מחלקות (מקורות) משאירות פתקים קצרים כמו \"נוצרה חשבונית 42\". לחדר הדואר יש רשימה של מי רוצה איזה סוג פתק, מסוננת לפי סוג ולפי המילים הראשונות של הנושא, והוא מביא כל עותק לשולחן של הנמען. אם אף אחד לא עונה, הוא מנסה שוב: אחרי 10 שניות, 30 שניות, דקה, ואחר כך במרווחים של שעות, עד יממה. פתקים שאי אפשר למסור הולכים לקופסת \"הוחזר לשולח\" (ה-dead-letter container) אם נתת לו כזאת, ואחרת לפח. הוא אף פעם לא שומר עותק, אז אם אתה רוצה היסטוריה, תשמור אותה בעצמך."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בו"),
      body: t(
`<p>Where Event Grid sits next to Event Hubs, Service Bus and IoT Hub is covered in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">Azure's Messaging Family</a>. Here we go deep on Event Grid itself.</p>
<p>Event Grid is a <strong>router, not a store</strong>. A publisher announces a fact ("blob created", "resource deleted", "order placed"), Event Grid matches it against event subscriptions and delivers a copy to each matching handler. Event Grid has two tiers, and the difference matters:</p>
<ul>
<li><strong>Basic tier (push):</strong> <em>system topics</em> (events Azure services emit: Storage, Resource groups, Key Vault, Container Registry, IoT Hub...), <em>custom topics</em> (your app's events), <em>domains</em> (up to 100,000 topics behind one endpoint, one per tenant or customer), and <em>partner topics</em> (events from SaaS partners). Delivery is push only.</li>
<li><strong>Standard tier (namespaces):</strong> <em>namespace topics</em> for your own events with <strong>pull delivery</strong> (receive, then acknowledge, release or reject, like a queue) or push to webhooks and Event Hubs, plus an <strong>MQTT broker</strong> (MQTT 3.1.1 and 5.0, also over WebSockets). Namespaces can't host system or partner topics.</li>
</ul>
<p><strong>Use it for:</strong> reacting to Azure resource changes, blob-upload pipelines, fanning out business events to several services, SaaS webhooks into Azure, lightweight device pub/sub over MQTT. <strong>Don't use it for:</strong> high-volume streams you need to replay (that's <a href="#/lesson/azure-event-hubs">Event Hubs</a>), commands that need ordered, exactly-once processing (that's <a href="#/lesson/azure-service-bus">Service Bus</a>), or anything that needs order: Event Grid doesn't guarantee it.</p>
<blockquote>💡 Pick Event Grid when you want "tell whoever cares that X happened" with zero infrastructure. Pick Service Bus instead when the message is a job and losing order or getting it twice is expensive.</blockquote>`,
`<p>איפה Event Grid עומד ליד Event Hubs, Service Bus ו-IoT Hub מוסבר בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">משפחת ה-messaging של Azure</a>. כאן צוללים ל-Event Grid עצמו.</p>
<p>Event Grid הוא <strong>נתב, לא מאגר</strong>. מפרסם מכריז על עובדה ("נוצר blob", "משאב נמחק", "בוצעה הזמנה"), ו-Event Grid מתאים אותה ל-event subscriptions ומוסר עותק לכל handler שמתאים. ל-Event Grid יש שתי שכבות, וההבדל ביניהן חשוב:</p>
<ul>
<li><strong>שכבת Basic (push):</strong> <em>system topics</em> (אירועים ששירותי Azure מפרסמים: Storage, Resource groups, Key Vault, Container Registry, IoT Hub ועוד), <em>custom topics</em> (האירועים של האפליקציה שלך), <em>domains</em> (עד 100,000 topics מאחורי endpoint אחד, אחד לכל tenant או לקוח), ו-<em>partner topics</em> (אירועים משותפי SaaS). המסירה היא push בלבד.</li>
<li><strong>שכבת Standard (namespaces):</strong> <em>namespace topics</em> לאירועים שלך, עם <strong>pull delivery</strong> (מקבלים ואז עושים acknowledge, release או reject, כמו בתור) או push ל-webhooks ול-Event Hubs, ועוד <strong>MQTT broker</strong> (MQTT 3.1.1 ו-5.0, גם מעל WebSockets). Namespaces לא יכולים להחזיק system topics או partner topics.</li>
</ul>
<p><strong>מתי כן:</strong> תגובה לשינויים במשאבי Azure, pipelines של העלאת blobs, פיזור אירועים עסקיים לכמה שירותים, webhooks של SaaS לתוך Azure, ו-pub/sub קליל למכשירים מעל MQTT. <strong>מתי לא:</strong> זרמים בנפח גבוה שצריך לקרוא שוב (בשביל זה יש <a href="#/lesson/azure-event-hubs">Event Hubs</a>), פקודות שצריכות עיבוד מסודר ופעם אחת בדיוק (בשביל זה יש <a href="#/lesson/azure-service-bus">Service Bus</a>), וכל דבר שצריך סדר: Event Grid לא מבטיח אותו.</p>
<blockquote>💡 בוחרים Event Grid כשרוצים "תגיד לכל מי שזה מעניין ש-X קרה" בלי שום תשתית. בוחרים Service Bus כשההודעה היא משימה, ואיבוד הסדר או קבלה כפולה עולים ביוקר.</blockquote>`
      )
    },
    {
      h: t("The core model: topics, subscriptions, schemas, filters and limits", "מודל הליבה: topics, subscriptions, סכמות, filters ומגבלות"),
      body: t(
`<p>A <strong>topic</strong> is where events are published; an <strong>event subscription</strong> on it says which events go where (handler, filter, retry policy, dead-letter destination, schema). Each subscription gets its own copy.</p>
<p><strong>Schemas:</strong> the Event Grid schema (<code>id</code>, <code>topic</code>, <code>subject</code>, <code>eventType</code>, <code>eventTime</code>, <code>data</code>) or <strong>CloudEvents 1.0</strong> (<code>id</code>, <code>source</code>, <code>subject</code>, <code>type</code>, <code>time</code>, <code>data</code>). A custom topic has an input schema, and each subscription can choose its delivery schema. Namespace topics are CloudEvents only. Prefer CloudEvents for new work: it's portable to other brokers and clouds.</p>
<p><strong>Filtering</strong>, all on the subscription:</p>
<ul>
<li><strong>Event types:</strong> <code>includedEventTypes: ["Microsoft.Storage.BlobCreated"]</code>.</li>
<li><strong>Subject:</strong> <code>subjectBeginsWith</code> and <code>subjectEndsWith</code>, e.g. <code>/blobServices/default/containers/uploads/</code> and <code>.jpg</code>. Design your own subjects as paths (<code>/tenants/42/orders/1001</code>) so subscribers can filter by prefix.</li>
<li><strong>Advanced filters</strong> on any field, including <code>data.*</code>: <code>NumberIn</code>, <code>NumberGreaterThan</code>, <code>NumberInRange</code>, <code>BoolEquals</code>, <code>StringIn</code>, <code>StringBeginsWith</code>, <code>StringContains</code>, their <code>Not</code> versions, <code>IsNullOrUndefined</code> and <code>IsNotNull</code>. Several values in one filter are OR; several filters are AND. String comparisons ignore case.</li>
</ul>
<p>Limits, as of 2026:</p>
<table><tr><th>Limit</th><th>Basic (custom, system, partner topics, domains)</th><th>Standard (namespace topics)</th></tr>
<tr><td>Max event size</td><td>1 MB, counted in 64 KB chunks for limits and billing</td><td>1 MB</td></tr>
<tr><td>Publish rate</td><td>5,000 events or 5 MB per second per topic or domain</td><td>1,000 events or 1 MB per second per TU</td></tr>
<tr><td>Retention</td><td>1 day (only while retrying)</td><td>7 days</td></tr>
<tr><td>Subscriptions per topic</td><td>500</td><td>500</td></tr>
<tr><td>Quotas per Azure subscription and region</td><td>100 custom topics, 100 domains (100,000 topics each)</td><td>50 namespaces, up to 40 TUs each</td></tr>
<tr><td>Advanced filters</td><td>25 filters and 25 values per subscription, 512 characters per string</td><td>Same idea</td></tr>
<tr><td>Private endpoints</td><td>64 per topic, for publishing</td><td>Pull delivery works over private link</td></tr></table>`,
`<p><strong>Topic</strong> הוא המקום שאליו מפרסמים events. <strong>Event subscription</strong> עליו קובע אילו events הולכים לאן (handler, filter, מדיניות retry, יעד dead-letter וסכמה). כל subscription מקבל עותק משלו.</p>
<p><strong>סכמות:</strong> הסכמה של Event Grid (<code>id</code>, <code>topic</code>, <code>subject</code>, <code>eventType</code>, <code>eventTime</code>, <code>data</code>) או <strong>CloudEvents 1.0</strong> (<code>id</code>, <code>source</code>, <code>subject</code>, <code>type</code>, <code>time</code>, <code>data</code>). ל-custom topic יש סכמת קלט, וכל subscription יכול לבחור את סכמת המסירה שלו. Namespace topics תומכים רק ב-CloudEvents. בעבודה חדשה עדיף CloudEvents: הוא נייד ל-brokers ולעננים אחרים.</p>
<p><strong>סינון</strong>, הכל ברמת ה-subscription:</p>
<ul>
<li><strong>סוגי אירועים:</strong> <code>includedEventTypes: ["Microsoft.Storage.BlobCreated"]</code>.</li>
<li><strong>Subject:</strong> <code>subjectBeginsWith</code> ו-<code>subjectEndsWith</code>, למשל <code>/blobServices/default/containers/uploads/</code> ו-<code>.jpg</code>. תבנה את ה-subjects שלך כנתיבים (<code>/tenants/42/orders/1001</code>), כדי שמנויים יוכלו לסנן לפי prefix.</li>
<li><strong>Advanced filters</strong> על כל שדה, כולל <code>data.*</code>: <code>NumberIn</code>, <code>NumberGreaterThan</code>, <code>NumberInRange</code>, <code>BoolEquals</code>, <code>StringIn</code>, <code>StringBeginsWith</code>, <code>StringContains</code>, הגרסאות שלהם עם <code>Not</code>, ו-<code>IsNullOrUndefined</code> ו-<code>IsNotNull</code>. כמה ערכים בפילטר אחד הם OR, וכמה פילטרים הם AND. השוואות מחרוזות לא רגישות לאותיות גדולות וקטנות.</li>
</ul>
<p>המגבלות, נכון ל-2026:</p>
<table><tr><th>מגבלה</th><th>Basic (custom, system, partner topics ו-domains)</th><th>Standard (namespace topics)</th></tr>
<tr><td>גודל event מקסימלי</td><td>1 MB, נספר ביחידות של 64 KB למגבלות ולחיוב</td><td>1 MB</td></tr>
<tr><td>קצב פרסום</td><td>5,000 events או 5 MB בשנייה לכל topic או domain</td><td>1,000 events או 1 MB בשנייה לכל TU</td></tr>
<tr><td>Retention</td><td>יום אחד (רק בזמן ניסיונות חוזרים)</td><td>7 ימים</td></tr>
<tr><td>Subscriptions ל-topic</td><td>500</td><td>500</td></tr>
<tr><td>מכסות לכל Azure subscription ו-region</td><td>100 custom topics ו-100 domains (עם 100,000 topics כל אחד)</td><td>50 namespaces, עד 40 TUs כל אחד</td></tr>
<tr><td>Advanced filters</td><td>25 פילטרים ו-25 ערכים לכל subscription, ו-512 תווים למחרוזת</td><td>אותו רעיון</td></tr>
<tr><td>Private endpoints</td><td>64 לכל topic, לפרסום</td><td>Pull delivery עובד מעל private link</td></tr></table>`
      )
    },
    {
      h: t("Hands-on: the classic BlobCreated pipeline, a custom topic and a webhook handler", "Hands-on: ה-pipeline הקלאסי של BlobCreated, custom topic ו-webhook handler"),
      body: t(
`<p>The most common Event Grid setup in production: an image lands in <code>uploads/</code> and a worker makes a thumbnail. Route the event to a Storage queue (durable, and workers pull at their own pace) rather than straight to a webhook.</p>
<pre>az eventgrid system-topic create -g rg-media -n st-uploads-events -l westeurope \\
  --topic-type Microsoft.Storage.StorageAccounts --source $ST_ID
az eventgrid system-topic event-subscription create -g rg-media \\
  --system-topic-name st-uploads-events -n thumbnails \\
  --endpoint-type storagequeue --endpoint $ST_ID/queueservices/default/queues/thumbnail-jobs \\
  --included-event-types Microsoft.Storage.BlobCreated \\
  --subject-begins-with /blobServices/default/containers/uploads/ --subject-ends-with .jpg \\
  --max-delivery-attempts 10 --event-ttl 1440 \\
  --deadletter-endpoint $ST_ID/blobServices/default/containers/eg-deadletter</pre>
<p>In Bicep, with the system topic's managed identity doing both the delivery and the dead-lettering (no keys):</p>
<pre>resource sysTopic 'Microsoft.EventGrid/systemTopics@2022-06-15' = {
  name: 'st-uploads-events'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: { source: st.id, topicType: 'Microsoft.Storage.StorageAccounts' }
}
resource sub 'Microsoft.EventGrid/systemTopics/eventSubscriptions@2022-06-15' = {
  parent: sysTopic
  name: 'thumbnails'
  properties: {
    eventDeliverySchema: 'CloudEventSchemaV1_0'
    deliveryWithResourceIdentity: {
      identity: { type: 'SystemAssigned' }
      destination: { endpointType: 'StorageQueue', properties: { resourceId: st.id, queueName: 'thumbnail-jobs' } }
    }
    filter: {
      includedEventTypes: [ 'Microsoft.Storage.BlobCreated' ]
      subjectBeginsWith: '/blobServices/default/containers/uploads/'
      subjectEndsWith: '.jpg'
      advancedFilters: [ { operatorType: 'StringIn', key: 'data.api', values: [ 'PutBlob', 'PutBlockList' ] } ]
    }
    retryPolicy: { maxDeliveryAttempts: 10, eventTimeToLiveInMinutes: 1440 }
    deadLetterWithResourceIdentity: {
      identity: { type: 'SystemAssigned' }
      deadLetterDestination: { endpointType: 'StorageBlob', properties: { resourceId: st.id, blobContainerName: 'eg-deadletter' } }
    }
  }
}
// plus role assignments for the topic identity: Storage Queue Data Message Sender, Storage Blob Data Contributor</pre>
<p>The <code>data.api</code> filter keeps only finished uploads (<code>PutBlob</code>, <code>PutBlockList</code>) and drops the noise from copies and ADLS flushes. Publish your own events to a custom topic with CloudEvents (Python, <code>azure-eventgrid</code>):</p>
<pre>from azure.eventgrid import EventGridPublisherClient
from azure.core.messaging import CloudEvent
from azure.identity import DefaultAzureCredential

client = EventGridPublisherClient("https://evgt-orders.westeurope-1.eventgrid.azure.net/api/events",
                                  DefaultAzureCredential())          # role: EventGrid Data Sender
client.send(CloudEvent(source="/contoso/orders", type="Contoso.Orders.OrderPlaced",
                       subject="/tenants/42/orders/1001", data={"orderId": "1001", "total": 129.9}))</pre>
<p><strong>The webhook validation handshake.</strong> Before Event Grid delivers to a webhook, the endpoint must prove it wants the traffic (Functions with the Event Grid trigger and Logic Apps do this for you):</p>
<ul>
<li><strong>Event Grid schema:</strong> Event Grid POSTs a <code>Microsoft.EventGrid.SubscriptionValidationEvent</code> (header <code>aeg-event-type: SubscriptionValidation</code>). Return HTTP 200 with <code>{"validationResponse": "&lt;validationCode&gt;"}</code> within 30 seconds (202 doesn't count). Or GET the <code>validationUrl</code> within 10 minutes (it uses port 553).</li>
<li><strong>CloudEvents schema:</strong> Event Grid sends an HTTP <code>OPTIONS</code> with <code>WebHook-Request-Origin</code>; answer with <code>WebHook-Allowed-Origin</code> set to that value (or <code>*</code>).</li>
</ul>
<pre># CloudEvents delivery: answer the OPTIONS abuse-protection handshake
@app.route("/events", methods=["OPTIONS"])
def handshake():
    origin = request.headers.get("WebHook-Request-Origin", "")
    return "", 200, {"WebHook-Allowed-Origin": origin, "WebHook-Allowed-Rate": "*"}

# Event Grid schema delivery: the body is always an array of events
@app.route("/events", methods=["POST"])
def events():
    for e in request.get_json():
        if e["eventType"] == "Microsoft.EventGrid.SubscriptionValidationEvent":
            return {"validationResponse": e["data"]["validationCode"]}
        if already_processed(e["id"]):              # at-least-once: dedupe on event id
            continue
        enqueue_work(e)                               # answer fast; do heavy work elsewhere
    return "", 200</pre>`,
`<p>ה-setup הנפוץ ביותר של Event Grid ב-production: תמונה נוחתת ב-<code>uploads/</code> ו-worker מכין thumbnail. מנתבים את ה-event לתור של Storage (עמיד, וה-workers מושכים בקצב שלהם) ולא ישר ל-webhook.</p>
<pre>az eventgrid system-topic create -g rg-media -n st-uploads-events -l westeurope \\
  --topic-type Microsoft.Storage.StorageAccounts --source $ST_ID
az eventgrid system-topic event-subscription create -g rg-media \\
  --system-topic-name st-uploads-events -n thumbnails \\
  --endpoint-type storagequeue --endpoint $ST_ID/queueservices/default/queues/thumbnail-jobs \\
  --included-event-types Microsoft.Storage.BlobCreated \\
  --subject-begins-with /blobServices/default/containers/uploads/ --subject-ends-with .jpg \\
  --max-delivery-attempts 10 --event-ttl 1440 \\
  --deadletter-endpoint $ST_ID/blobServices/default/containers/eg-deadletter</pre>
<p>ב-Bicep, כשה-managed identity של ה-system topic עושה גם את המסירה וגם את ה-dead-lettering (בלי מפתחות):</p>
<pre>resource sysTopic 'Microsoft.EventGrid/systemTopics@2022-06-15' = {
  name: 'st-uploads-events'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: { source: st.id, topicType: 'Microsoft.Storage.StorageAccounts' }
}
resource sub 'Microsoft.EventGrid/systemTopics/eventSubscriptions@2022-06-15' = {
  parent: sysTopic
  name: 'thumbnails'
  properties: {
    eventDeliverySchema: 'CloudEventSchemaV1_0'
    deliveryWithResourceIdentity: {
      identity: { type: 'SystemAssigned' }
      destination: { endpointType: 'StorageQueue', properties: { resourceId: st.id, queueName: 'thumbnail-jobs' } }
    }
    filter: {
      includedEventTypes: [ 'Microsoft.Storage.BlobCreated' ]
      subjectBeginsWith: '/blobServices/default/containers/uploads/'
      subjectEndsWith: '.jpg'
      advancedFilters: [ { operatorType: 'StringIn', key: 'data.api', values: [ 'PutBlob', 'PutBlockList' ] } ]
    }
    retryPolicy: { maxDeliveryAttempts: 10, eventTimeToLiveInMinutes: 1440 }
    deadLetterWithResourceIdentity: {
      identity: { type: 'SystemAssigned' }
      deadLetterDestination: { endpointType: 'StorageBlob', properties: { resourceId: st.id, blobContainerName: 'eg-deadletter' } }
    }
  }
}
// plus role assignments for the topic identity: Storage Queue Data Message Sender, Storage Blob Data Contributor</pre>
<p>הפילטר על <code>data.api</code> משאיר רק העלאות שהסתיימו (<code>PutBlob</code> ו-<code>PutBlockList</code>) וזורק את הרעש של העתקות ושל flush ב-ADLS. את האירועים שלך מפרסמים ל-custom topic עם CloudEvents (Python, עם <code>azure-eventgrid</code>):</p>
<pre>from azure.eventgrid import EventGridPublisherClient
from azure.core.messaging import CloudEvent
from azure.identity import DefaultAzureCredential

client = EventGridPublisherClient("https://evgt-orders.westeurope-1.eventgrid.azure.net/api/events",
                                  DefaultAzureCredential())          # role: EventGrid Data Sender
client.send(CloudEvent(source="/contoso/orders", type="Contoso.Orders.OrderPlaced",
                       subject="/tenants/42/orders/1001", data={"orderId": "1001", "total": 129.9}))</pre>
<p><strong>לחיצת היד של אימות ה-webhook.</strong> לפני ש-Event Grid מוסר ל-webhook, ה-endpoint צריך להוכיח שהוא רוצה את התנועה (Functions עם Event Grid trigger ו-Logic Apps עושים את זה בשבילך):</p>
<ul>
<li><strong>בסכמה של Event Grid:</strong> Event Grid שולח POST עם <code>Microsoft.EventGrid.SubscriptionValidationEvent</code> (ועם header בשם <code>aeg-event-type: SubscriptionValidation</code>). מחזירים HTTP 200 עם <code>{"validationResponse": "&lt;validationCode&gt;"}</code> בתוך 30 שניות (202 לא נחשב). או ששולחים GET ל-<code>validationUrl</code> בתוך 10 דקות (הוא משתמש בפורט 553).</li>
<li><strong>בסכמת CloudEvents:</strong> Event Grid שולח בקשת HTTP מסוג <code>OPTIONS</code> עם <code>WebHook-Request-Origin</code>, ועונים עם <code>WebHook-Allowed-Origin</code> שמכיל את אותו ערך (או <code>*</code>).</li>
</ul>
<pre># CloudEvents delivery: answer the OPTIONS abuse-protection handshake
@app.route("/events", methods=["OPTIONS"])
def handshake():
    origin = request.headers.get("WebHook-Request-Origin", "")
    return "", 200, {"WebHook-Allowed-Origin": origin, "WebHook-Allowed-Rate": "*"}

# Event Grid schema delivery: the body is always an array of events
@app.route("/events", methods=["POST"])
def events():
    for e in request.get_json():
        if e["eventType"] == "Microsoft.EventGrid.SubscriptionValidationEvent":
            return {"validationResponse": e["data"]["validationCode"]}
        if already_processed(e["id"]):              # at-least-once: dedupe on event id
            continue
        enqueue_work(e)                               # answer fast; do heavy work elsewhere
    return "", 200</pre>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Publishing:</strong> use Entra ID with the <code>EventGrid Data Sender</code> role on the topic, then set <code>disableLocalAuth: true</code> so topic access keys and SAS tokens stop working. A topic key in a front-end or a mobile app lets anyone publish fake events.</li>
<li><strong>Delivering to Azure services:</strong> give the topic a managed identity, grant it the data role on the destination (Service Bus Data Sender, Event Hubs Data Sender, Storage Queue Data Message Sender), and use <code>deliveryWithResourceIdentity</code>. With "allow trusted Microsoft services" on the destination, this works even when it has a firewall.</li>
<li><strong>Delivering to webhooks:</strong> push comes from Event Grid's public IPs, so a webhook must be reachable from the internet. Protect it with Entra authentication (Event Grid gets a token for your app registration), check the <code>aeg-subscription-name</code> header, and validate the handshake only for subscriptions you created. If the consumer must stay private, use pull delivery on a namespace over private link, or push to a queue it reads privately.</li>
<li><strong>Ingress network:</strong> private endpoints for custom topics and domains (up to 64 per topic), public network access disabled, IP firewall rules (128 per topic).</li>
<li><strong>MQTT broker:</strong> clients authenticate with X.509 certificates, Entra ID, OAuth 2.0 JWTs or a custom webhook. Topic spaces and permission bindings decide who may publish or subscribe where.</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: no dead-letter destination, so failed events silently vanish after 24 hours; a subject filter without the trailing slash (<code>/containers/uploads</code> also matches <code>uploads-archive</code>); a Function that writes its output into the same container that triggers it, creating an infinite event loop.</blockquote>`,
`<ul>
<li><strong>פרסום:</strong> משתמשים ב-Entra ID עם התפקיד <code>EventGrid Data Sender</code> על ה-topic, ואחר כך מגדירים <code>disableLocalAuth: true</code> כדי שמפתחות ה-topic ו-SAS tokens יפסיקו לעבוד. מפתח של topic ב-frontend או באפליקציית מובייל מאפשר לכל אחד לפרסם events מזויפים.</li>
<li><strong>מסירה לשירותי Azure:</strong> נותנים ל-topic זהות managed identity, מקצים לה את תפקיד הדאטה על היעד (Service Bus Data Sender, Event Hubs Data Sender, Storage Queue Data Message Sender), ומשתמשים ב-<code>deliveryWithResourceIdentity</code>. כשביעד מסומן "allow trusted Microsoft services", זה עובד גם כשיש עליו firewall.</li>
<li><strong>מסירה ל-webhooks:</strong> ה-push מגיע מכתובות IP ציבוריות של Event Grid, ולכן webhook חייב להיות נגיש מהאינטרנט. מגינים עליו עם אימות Entra (Event Grid מקבל token בשביל ה-app registration שלך), בודקים את ה-header בשם <code>aeg-subscription-name</code>, ומאשרים את לחיצת היד רק ל-subscriptions שאתה יצרת. אם הצרכן חייב להישאר פרטי, משתמשים ב-pull delivery על namespace מעל private link, או דוחפים לתור שהוא קורא ממנו באופן פרטי.</li>
<li><strong>רשת בכניסה:</strong> private endpoints ל-custom topics ול-domains (עד 64 לכל topic), גישה ציבורית כבויה, וחוקי IP firewall (128 לכל topic).</li>
<li><strong>MQTT broker:</strong> ה-clients מזדהים עם תעודות X.509, עם Entra ID, עם OAuth 2.0 JWT או עם webhook מותאם. Topic spaces ו-permission bindings קובעים מי מפרסם ומי נרשם לאן.</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: אין יעד dead-letter, ולכן events שנכשלו נעלמים בשקט אחרי 24 שעות; פילטר subject בלי slash בסוף (<code>/containers/uploads</code> תופס גם את <code>uploads-archive</code>); Function שכותבת את הפלט שלה לאותו container שמפעיל אותה, וכך נוצרת לולאת events אינסופית.</blockquote>`
      )
    },
    {
      h: t("Delivery, retries, reliability and cost", "מסירה, retries, אמינות ועלות"),
      body: t(
`<p><strong>Push delivery semantics (Basic tier):</strong> at-least-once, <em>no ordering guarantee</em>, one event per request by default (optional batching up to 5,000 events or 1,024 KB, all-or-nothing). Only HTTP 200-204 counts as success. Event Grid waits 30 seconds for a response, then retries on a schedule of 10 s, 30 s, 1 min, 5 min, 10 min, 30 min, 1 h, 3 h, 6 h, then every 12 h, with jitter, until the retry policy runs out: by default <strong>30 attempts or 1,440 minutes (24 h)</strong>, whichever comes first. 400 and 413 (plus 401 and 403 for webhooks) aren't retried. An endpoint that keeps failing gets "delayed delivery": Event Grid holds back retries <em>and</em> new events for it, sometimes for hours.</p>
<p><strong>Dead-lettering</strong> is off by default. When you configure a Blob container, undeliverable events land there with <code>deadLetterReason</code> and <code>lastDeliveryOutcome</code>, about 5 minutes after the last attempt. If the container itself is unreachable for 4 hours, the event is dropped. Subscribe to <code>BlobCreated</code> on the dead-letter container to get alerted and replay.</p>
<p><strong>Pull delivery (namespaces):</strong> a receive call waits up to 60 seconds for events and returns lock tokens. Then you <code>acknowledge</code> (done), <code>release</code> (retry later, optionally with a delay), <code>reject</code> (to dead-letter) or renew the lock. It's queue semantics with a 7-day retention.</p>
<p><strong>Idempotent handlers are mandatory:</strong> duplicates happen on retries, on timeouts after you already processed, and after failovers. Deduplicate on the event <code>id</code> (or on a business key) in a store with a TTL, and keep side effects idempotent. See <a href="#/lesson/pr-idempotency">Idempotency</a>.</p>
<p><strong>HA:</strong> resources are zone-redundant automatically in regions with zones. Custom topics, domains and system topics also get Microsoft-managed <em>metadata</em> geo-DR to the paired region. It's best-effort, Microsoft decides when to fail over (expect an hour or more), and events in flight aren't replicated. Namespaces have no geo-DR: for real multi-region, run topics in two regions and fail over on the client side.</p>
<p><strong>Cost:</strong> Basic bills per operation, where every 64 KB chunk counts (a 130 KB event = 3). Publishes and delivery attempts both count, so a broken endpoint plus 30 retries multiplies the bill. Standard bills per throughput unit. <strong>Alert on:</strong> <code>DeadLetteredCount</code>, <code>DroppedEventCount</code>, <code>DeliveryAttemptFailCount</code>, <code>PublishFailCount</code>, <code>MatchedEventCount</code> falling to 0 (a broken filter), and <code>DestinationProcessingDurationInMs</code>.</p>`,
`<p><strong>הסמנטיקה של push (שכבת Basic):</strong> at-least-once, <em>בלי הבטחת סדר</em>, ו-event אחד בכל בקשה כברירת מחדל (batching אופציונלי עד 5,000 events או 1,024 KB, הכל או כלום). רק HTTP 200 עד 204 נחשב הצלחה. Event Grid מחכה 30 שניות לתשובה, ואז מנסה שוב לפי לוח הזמנים: 10 שניות, 30 שניות, דקה, 5 דקות, 10 דקות, 30 דקות, שעה, 3 שעות, 6 שעות, ואז כל 12 שעות, עם jitter, עד שמדיניות ה-retry נגמרת: כברירת מחדל <strong>30 ניסיונות או 1,440 דקות (24 שעות)</strong>, מה שמגיע קודם. על 400 ו-413 (ועל 401 ו-403 ב-webhooks) אין ניסיון חוזר. endpoint שממשיך להיכשל מקבל "delayed delivery": Event Grid מעכב בשבילו גם retries <em>וגם</em> events חדשים, לפעמים לשעות.</p>
<p><strong>Dead-lettering</strong> כבוי כברירת מחדל. כשמגדירים container של Blob, events שאי אפשר למסור נוחתים שם עם <code>deadLetterReason</code> ו-<code>lastDeliveryOutcome</code>, בערך 5 דקות אחרי הניסיון האחרון. אם ה-container עצמו לא נגיש במשך 4 שעות, ה-event נזרק. תירשם ל-<code>BlobCreated</code> על ה-container של ה-dead-letter כדי לקבל התראה ולעשות replay.</p>
<p><strong>Pull delivery (namespaces):</strong> קריאת receive מחכה עד 60 שניות ל-events ומחזירה lock tokens. אחר כך עושים <code>acknowledge</code> (סיימתי), <code>release</code> (נסה שוב אחר כך, אפשר עם השהיה), <code>reject</code> (ל-dead-letter), או מחדשים את הנעילה. זו סמנטיקה של תור עם retention של 7 ימים.</p>
<p><strong>Handlers שהם idempotent זו חובה:</strong> כפילויות קורות בניסיונות חוזרים, ב-timeouts אחרי שכבר עיבדת, ואחרי failovers. עושים dedupe לפי ה-<code>id</code> של ה-event (או לפי מפתח עסקי) במאגר עם TTL, ושומרים על תופעות לוואי שהן idempotent. ראה <a href="#/lesson/pr-idempotency">Idempotency</a>.</p>
<p><strong>HA:</strong> המשאבים הם zone-redundant באופן אוטומטי ב-regions שיש בהם zones. ל-custom topics, ל-domains ול-system topics יש גם geo-DR של <em>metadata</em> ל-region המזווג, בניהול Microsoft. זה best-effort, Microsoft מחליטה מתי לעשות failover (תצפה לשעה ויותר), ו-events שבדרך לא משוכפלים. ל-namespaces אין geo-DR: בשביל multi-region אמיתי מריצים topics בשני regions ועושים failover בצד ה-client.</p>
<p><strong>עלות:</strong> ב-Basic משלמים לפי operation, וכל יחידה של 64 KB נספרת (event של 130 KB שווה 3). גם פרסומים וגם ניסיונות מסירה נספרים, אז endpoint שבור עם 30 retries מכפיל את החשבון. ב-Standard משלמים לפי throughput unit. <strong>התראות על:</strong> <code>DeadLetteredCount</code>, <code>DroppedEventCount</code>, <code>DeliveryAttemptFailCount</code>, <code>PublishFailCount</code>, ירידה של <code>MatchedEventCount</code> ל-0 (פילטר שבור), ו-<code>DestinationProcessingDurationInMs</code>.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים האחרים"),
      body: t(
`<table><tr><th>Cloud</th><th>Service</th><th>Key difference from Event Grid</th></tr>
<tr><td>AWS</td><td>EventBridge</td><td>Event buses with rules that match JSON patterns; has <strong>archive and replay</strong>, a schema registry, API destinations and Pipes. Event Grid Basic keeps nothing after delivery.</td></tr>
<tr><td>AWS</td><td>SNS</td><td>Simple push fan-out with filter policies; usually paired with SQS for durability, like Event Grid to a Storage queue.</td></tr>
<tr><td>AWS</td><td>IoT Core</td><td>The MQTT broker equivalent, with device shadows that the Event Grid MQTT broker doesn't have.</td></tr>
<tr><td>GCP</td><td>Eventarc</td><td>CloudEvents-native routing of Google service and Audit Log events to Cloud Run, Functions and Workflows, carried over Pub/Sub.</td></tr>
<tr><td>GCP</td><td>Pub/Sub push subscriptions</td><td>Push to HTTPS endpoints with retained messages and replay; closer to Event Grid namespaces with retention.</td></tr></table>
<p><strong>Migrating from EventBridge:</strong> rules become event subscriptions with filters, but there's no archive or replay, so add Capture-style storage yourself (route a copy to Event Hubs or Blob). <strong>From SNS + SQS:</strong> map it to Event Grid pushing into a Storage or Service Bus queue. The cross-cloud overview is in <a href="#/lesson/cloud-event-services">Cloud Eventing Services</a>.</p>`,
`<table><tr><th>ענן</th><th>שירות</th><th>ההבדל המרכזי מ-Event Grid</th></tr>
<tr><td>AWS</td><td>EventBridge</td><td>Event buses עם rules שמתאימים תבניות JSON. יש לו <strong>archive ו-replay</strong>, schema registry, API destinations ו-Pipes. Event Grid Basic לא שומר כלום אחרי המסירה.</td></tr>
<tr><td>AWS</td><td>SNS</td><td>פיזור push פשוט עם filter policies. בדרך כלל מצמידים לו SQS בשביל עמידות, כמו Event Grid לתור של Storage.</td></tr>
<tr><td>AWS</td><td>IoT Core</td><td>המקביל ל-MQTT broker, עם device shadows שאין ב-MQTT broker של Event Grid.</td></tr>
<tr><td>GCP</td><td>Eventarc</td><td>ניתוב שבנוי על CloudEvents, של אירועי שירותי Google ו-Audit Logs אל Cloud Run, Functions ו-Workflows, מעל Pub/Sub.</td></tr>
<tr><td>GCP</td><td>Pub/Sub push subscriptions</td><td>Push ל-endpoints של HTTPS עם הודעות שנשמרות ואפשרות replay. קרוב יותר ל-namespaces של Event Grid עם retention.</td></tr></table>
<p><strong>מעבר מ-EventBridge:</strong> ה-rules הופכים ל-event subscriptions עם filters, אבל אין archive או replay, אז מוסיפים אחסון בעצמך (מנתבים עותק ל-Event Hubs או ל-Blob). <strong>מעבר מ-SNS ו-SQS:</strong> ממפים ל-Event Grid שדוחף לתור של Storage או של Service Bus. הסקירה בין העננים נמצאת בשיעור <a href="#/lesson/cloud-event-services">שירותי Eventing בענן</a>.</p>`
      )
    }
  ],
  diagram:
`Storage account (StorageV2)          your app -- CloudEvent --> custom topic "evgt-orders"
   | Microsoft.Storage.BlobCreated                                  |
   v                                                                 v
system topic "st-uploads-events"                          subs: billing (webhook), crm (Service Bus)
   | filter: type=BlobCreated, subject begins /containers/uploads/, ends .jpg, data.api in [PutBlob, PutBlockList]
   v
push --> Storage queue "thumbnail-jobs" --> workers (KEDA scales on queue length)
   | fails? retry 10s, 30s, 1m, 5m, 10m, 30m, 1h, 3h, 6h, 12h... (30 attempts / 24h default)
   v
dead-letter --> blob container "eg-deadletter" (+5 min) --> alert + replay`,
  handsOn: [
    { cmd: "az eventgrid topic-type list --query \"[].name\" -o tsv",
      what: t("List every Azure service that can publish system events, before you write polling code for something that already emits events.", "מציגים את כל שירותי Azure שיכולים לפרסם system events, לפני שאתה כותב קוד polling למשהו שכבר מפרסם אירועים.") },
    { cmd: "az eventgrid system-topic create -g rg-media -n st-uploads-events -l westeurope --topic-type Microsoft.Storage.StorageAccounts --source $ST_ID",
      what: t("Create the system topic for a storage account explicitly, so you own its name, identity and lifecycle in IaC.", "יוצרים במפורש את ה-system topic של ה-storage account, כדי שהשם, הזהות ומחזור החיים שלו יהיו שלך ב-IaC.") },
    { cmd: "az eventgrid system-topic event-subscription create -g rg-media --system-topic-name st-uploads-events -n thumbnails --endpoint-type storagequeue --endpoint $ST_ID/queueservices/default/queues/thumbnail-jobs --included-event-types Microsoft.Storage.BlobCreated --subject-begins-with /blobServices/default/containers/uploads/ --deadletter-endpoint $ST_ID/blobServices/default/containers/eg-deadletter",
      what: t("Subscribe with a filter and a dead-letter container. Without one, events that fail all retries are simply deleted.", "נרשמים עם פילטר ועם container ל-dead-letter. בלעדיו, events שנכשלו בכל הניסיונות פשוט נמחקים.") },
    { cmd: "az eventgrid topic create -g rg-orders -n evgt-orders -l westeurope --input-schema cloudeventschemav1_0",
      what: t("Create a custom topic for your own events in the CloudEvents schema, portable to other brokers.", "יוצרים custom topic לאירועים שלך בסכמת CloudEvents, שניידת ל-brokers אחרים.") },
    { cmd: "az monitor metrics list --resource $TOPIC_ID --metric DeliveryAttemptFailCount DeadLetteredCount DroppedEventCount MatchedEventCount --interval PT5M --aggregation Total -o table",
      what: t("Check delivery health. Dropped events above 0 mean data loss; matched events at 0 usually mean a broken filter.", "בודקים את בריאות המסירה. DroppedEventCount גדול מ-0 אומר שאבד דאטה, ו-MatchedEventCount שעומד על 0 אומר בדרך כלל שהפילטר שבור.") }
  ],
  mnemonic: t(
    "Grid routes, it doesn't remember: filter it, dead-letter it, dedupe it.",
    "Grid מנתב ולא זוכר: תסנן, תגדיר dead-letter, ותעשה dedupe."
  ),
  pitfalls: [
    t("Not configuring a dead-letter destination. After 30 attempts or 24 hours (or immediately on a 400), the event is dropped and nothing tells you, unless you watch DroppedEventCount.",
      "לא להגדיר יעד dead-letter. אחרי 30 ניסיונות או 24 שעות (או מיד על 400), ה-event נזרק ואף אחד לא מספר לך, אלא אם אתה עוקב אחרי DroppedEventCount."),
    t("Assuming order. BlobCreated for v2 of a file can arrive before v1, and retries reorder everything. Use the blob's ETag, a sequencer field or a version, and ignore stale events.",
      "להניח סדר. BlobCreated של גרסה 2 של קובץ יכול להגיע לפני גרסה 1, ו-retries משנים את כל הסדר. משתמשים ב-ETag של ה-blob, בשדה sequencer או בגרסה, ומתעלמים מאירועים ישנים."),
    t("Doing slow work inside the webhook. Event Grid waits 30 seconds, then counts a failure and retries, so the same event runs twice in parallel. Acknowledge fast and hand the work to a queue.",
      "לעשות עבודה איטית בתוך ה-webhook. Event Grid מחכה 30 שניות, סופר כישלון ומנסה שוב, ואז אותו event רץ פעמיים במקביל. עונים מהר ומעבירים את העבודה לתור."),
    t("Writing a Function's output into the container that triggers it. Every output creates a new BlobCreated event and the loop runs until someone notices the bill. Filter by prefix or write elsewhere.",
      "לכתוב את הפלט של Function לאותו container שמפעיל אותה. כל פלט יוצר event חדש של BlobCreated, והלולאה רצה עד שמישהו שם לב לחשבון. מסננים לפי prefix או כותבים למקום אחר.")
  ],
  interview: [
    { q: t("Design a reliable 'user uploads an image, we create thumbnails' pipeline on Azure.", "תתכנן pipeline אמין של \"משתמש מעלה תמונה ואנחנו מכינים thumbnails\" ב-Azure."),
      a: t("Client uploads straight to Blob with a short-lived user-delegation SAS. A system topic on the storage account with a subscription filtered to BlobCreated, subject prefix /containers/uploads/, suffix .jpg, and data.api in PutBlob/PutBlockList. Deliver to a Storage or Service Bus queue with managed identity, so workers pull at their own pace and scale with KEDA. Dead-letter to a Blob container with an alert. Workers are idempotent (output name derived from input name and ETag) and write to a different container to avoid loops.",
         "ה-client מעלה ישר ל-Blob עם user-delegation SAS קצר חיים. system topic על ה-storage account, ו-subscription שמסונן ל-BlobCreated, עם prefix של /containers/uploads/ ב-subject, סיומת .jpg, ו-data.api שהוא PutBlob או PutBlockList. המסירה לתור של Storage או של Service Bus עם managed identity, כך שה-workers מושכים בקצב שלהם וגדלים עם KEDA. Dead-letter ל-container של Blob עם התראה. ה-workers הם idempotent (שם הפלט נגזר משם הקלט ומה-ETag) וכותבים ל-container אחר כדי למנוע לולאות.") },
    { q: t("What delivery guarantees does Event Grid give, and what does that mean for your handler?", "אילו הבטחות מסירה Event Grid נותן, ומה זה אומר על ה-handler שלך?"),
      a: t("At-least-once, no ordering. Push retries on a backoff schedule up to 30 attempts or 24 hours by default, and success is only HTTP 200-204 within 30 seconds. So the handler must return fast, dedupe on event id or a business key, tolerate out-of-order events (check versions or ETags), and you need a dead-letter destination plus alerts on dropped and dead-lettered counts. With pull delivery on namespaces you ack explicitly, but duplicates are still possible after lock expiry.",
         "At-least-once, בלי סדר. ה-push מנסה שוב לפי לוח backoff, עד 30 ניסיונות או 24 שעות כברירת מחדל, והצלחה היא רק HTTP 200 עד 204 בתוך 30 שניות. לכן ה-handler צריך לענות מהר, לעשות dedupe לפי event id או מפתח עסקי, ולסבול אירועים שמגיעים לא לפי הסדר (בודקים גרסאות או ETags). צריך גם יעד dead-letter והתראות על events שנזרקו ועל dead-lettered. ב-pull delivery על namespaces עושים ack במפורש, אבל עדיין יכולות להיות כפילויות אחרי שנעילה פגה.") },
    { q: t("Why does Event Grid require a validation handshake for webhooks?", "למה Event Grid דורש לחיצת יד של אימות ל-webhooks?"),
      a: t("Without it, anyone could create a subscription pointing at your URL and use Event Grid to flood it, turning it into a DoS amplifier. The endpoint proves consent: echo validationCode in a 200 response (Event Grid schema) or answer the CloudEvents OPTIONS request with WebHook-Allowed-Origin. Consent isn't authentication, though, so also secure the webhook with Entra auth and check aeg-subscription-name.",
         "בלעדיה, כל אחד היה יכול ליצור subscription שמצביע על ה-URL שלך ולהשתמש ב-Event Grid כדי להציף אותו, כלומר להפוך אותו למגבר DoS. ה-endpoint מוכיח הסכמה: מחזיר את validationCode בתשובת 200 (בסכמה של Event Grid), או עונה לבקשת ה-OPTIONS של CloudEvents עם WebHook-Allowed-Origin. הסכמה היא לא אימות זהות, אז מגינים על ה-webhook גם עם אימות Entra ובודקים את aeg-subscription-name.") }
  ],
  quiz: [
    { q: t("Your webhook returns HTTP 400 for an event. What does Event Grid do?", "ה-webhook שלך מחזיר HTTP 400 על event. מה Event Grid עושה?"),
      options: [
        t("Retries with exponential backoff for 24 hours", "מנסה שוב עם exponential backoff במשך 24 שעות"),
        t("Puts the subscription on hold until you fix it, then redelivers", "מקפיא את ה-subscription עד שתתקן, ואז מוסר מחדש"),
        t("Retries once after 10 seconds, then drops it", "מנסה שוב פעם אחת אחרי 10 שניות, ואז זורק"),
        t("Doesn't retry: dead-letters it if configured, otherwise drops it", "לא מנסה שוב: שולח ל-dead-letter אם הוגדר, ואחרת זורק")
      ],
      answer: 3,
      explain: t("400 and 413 (and 401 and 403 for webhooks) mean retrying won't help, so the event goes straight to dead-letter, or is dropped if none is configured.", "400 ו-413 (ו-401 ו-403 ב-webhooks) אומרים שניסיון חוזר לא יעזור, ולכן ה-event הולך ישר ל-dead-letter, או נזרק אם לא הוגדר כזה.") },
    { q: t("What is Event Grid's default retry policy for push delivery?", "מהי מדיניות ה-retry של Event Grid כברירת מחדל ב-push?"),
      options: [
        t("Up to 30 attempts or 24 hours, whichever comes first", "עד 30 ניסיונות או 24 שעות, מה שמגיע קודם"),
        t("10 attempts within 1 hour", "10 ניסיונות בתוך שעה"),
        t("Unlimited retries for 7 days", "ניסיונות ללא הגבלה במשך 7 ימים"),
        t("3 attempts, then dead-letter", "3 ניסיונות, ואז dead-letter")
      ],
      answer: 0,
      explain: t("Defaults: max 30 delivery attempts and an event TTL of 1,440 minutes. You can lower either per subscription; the first one reached ends delivery.", "ברירות המחדל: עד 30 ניסיונות מסירה ו-TTL של 1,440 דקות ל-event. אפשר להוריד כל אחד מהם בכל subscription, ומה שמגיע קודם מסיים את המסירה.") },
    { q: t("On the Basic tier, how many operations does publishing one 130 KB event count as?", "בשכבת Basic, כמה operations נספר פרסום של event אחד בגודל 130 KB?"),
      options: [
        t("1", "1"),
        t("2", "2"),
        t("3", "3"),
        t("It's rejected; the limit is 64 KB", "הוא נדחה; המגבלה היא 64 KB")
      ],
      answer: 2,
      explain: t("Events can be up to 1 MB but are counted in 64 KB chunks for limits and billing: 130 KB rounds up to 3 chunks.", "events יכולים להגיע עד 1 MB, אבל נספרים ביחידות של 64 KB למגבלות ולחיוב: 130 KB מתעגל ל-3 יחידות.") },
    { q: t("A consumer can't expose any public endpoint and must receive events over a private network. Which option fits?", "צרכן לא יכול לחשוף שום endpoint ציבורי וחייב לקבל events ברשת פרטית. איזו אפשרות מתאימה?"),
      options: [
        t("A custom topic pushing to a webhook with a private IP", "custom topic שדוחף ל-webhook עם IP פרטי"),
        t("An Event Grid namespace topic with pull delivery over a private endpoint", "namespace topic של Event Grid עם pull delivery מעל private endpoint"),
        t("A system topic with advanced filters", "system topic עם advanced filters"),
        t("An event domain with 100,000 topics", "event domain עם 100,000 topics")
      ],
      answer: 1,
      explain: t("Push comes from Event Grid to a reachable endpoint. Pull delivery on namespace topics lets the consumer connect out and receive over private link (or push to a queue the consumer reads privately).", "ה-push מגיע מ-Event Grid ל-endpoint נגיש. Pull delivery על namespace topics מאפשר לצרכן להתחבר החוצה ולקבל מעל private link (או לדחוף לתור שהצרכן קורא ממנו באופן פרטי).") }
  ],
  related: ["azure-iot-hub-vs-event-hubs-vs-event-grid", "azure-event-hubs", "azure-service-bus", "azure-storage-account", "azure-functions-app-service", "cloud-event-services", "arch-event-driven", "pr-idempotency", "cloud-serverless", "flow-event-pipeline", "saas-private-connectivity"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "azure-service-bus",
  track: "azure",
  order: 6,
  icon: "🚌",
  level: 3,
  minutes: 18,
  title: t(
    "Azure Service Bus in Depth: Queues, Topics, Locks, Sessions, Dead-Letter and Premium",
    "Azure Service Bus לעומק: queues, topics, נעילות, sessions, dead-letter ו-Premium"
  ),
  tldr: t(
    "Service Bus is Azure's enterprise message broker: queues for competing consumers, topics with filtered subscriptions for pub/sub. Receivers peek-lock a message (lock 1 minute by default, 5 at most, renewable), then complete, abandon, defer or dead-letter it; after MaxDeliveryCount (default 10) it moves to the DLQ. Sessions give FIFO per key, duplicate detection drops repeated MessageIds within a window, and you also get scheduled messages, transactions and auto-forwarding. Standard is shared and pay-per-operation with 256 KB messages; Premium gives isolated messaging units, up to 100 MB messages, private endpoints and geo-replication.",
    "Service Bus הוא ה-message broker הארגוני של Azure: queues בשביל צרכנים מתחרים, ו-topics עם subscriptions מסוננים בשביל pub/sub. הצרכן עושה peek-lock להודעה (נעילה של דקה כברירת מחדל, עד 5 דקות, עם אפשרות לחדש), ואז complete, abandon, defer או dead-letter. אחרי MaxDeliveryCount (ברירת מחדל 10) היא עוברת ל-DLQ. Sessions נותנים FIFO לכל key, ו-duplicate detection זורק MessageId שחוזר בתוך חלון זמן. יש גם הודעות מתוזמנות, טרנזקציות ו-auto-forwarding. Standard משותף, משלמים לפי operation וההודעות עד 256 KB. Premium נותן messaging units מבודדים, הודעות עד 100 MB, private endpoints ו-geo-replication."
  ),
  analogy: t(
    "Service Bus is a registered-mail office. Each parcel (message) is signed out to exactly one courier, who has a minute to deliver it or come back and extend. If the courier vanishes, the parcel returns to the shelf and someone else takes it, and after ten failed rounds it goes to the 'undeliverable' room (the dead-letter queue) instead of looping forever. Parcels for the same customer can be bundled under one customer number (a session) so one courier delivers them in order. The office stamps every tracking number, so a parcel sent twice by mistake is quietly shredded (duplicate detection). You can hand in a parcel today marked 'deliver Monday 9:00' (scheduled).",
    "Service Bus הוא סניף דואר רשום. כל חבילה (הודעה) נמסרת בחתימה לשליח אחד בדיוק, ויש לו דקה למסור אותה או לחזור ולבקש הארכה. אם השליח נעלם, החבילה חוזרת למדף ומישהו אחר לוקח אותה, ואחרי עשרה סבבים כושלים היא הולכת לחדר \"לא ניתן למסירה\" (ה-dead-letter queue) במקום להסתובב לנצח. חבילות של אותו לקוח אפשר לאגד תחת מספר לקוח אחד (session), כדי ששליח אחד ימסור אותן לפי הסדר. הסניף מחתים כל מספר מעקב, כך שחבילה שנשלחה פעמיים בטעות נגרסת בשקט (duplicate detection). ואפשר למסור היום חבילה עם הוראה \"למסור ביום שני ב-9:00\" (scheduled)."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בו"),
      body: t(
`<p>The family-level comparison is in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">Azure's Messaging Family</a>; queue theory in general is in <a href="#/lesson/arch-queues">Queues</a> and <a href="#/lesson/pr-queue-kinds">Kinds of Queues</a>. This lesson is Service Bus only.</p>
<p>Service Bus is a <strong>broker for work and business messages</strong>: each message is a job or a command ("charge order 1001", "provision tenant 42") that must be handled once, carefully, with retries, poison handling and often ordering.</p>
<ul>
<li><strong>Queue:</strong> one message goes to one of many competing receivers. Use it for work distribution and load leveling.</li>
<li><strong>Topic + subscriptions:</strong> each subscription is its own queue that gets a copy of every message matching its filter. Use it for "order placed" going to billing, shipping and fraud, each with its own pace, retries and DLQ.</li>
</ul>
<p><strong>Pick something else when:</strong></p>
<ul>
<li>It's a high-volume stream that several readers replay: <a href="#/lesson/azure-event-hubs">Event Hubs</a>.</li>
<li>It's a lightweight "X happened" notification from an Azure service: <a href="#/lesson/azure-event-grid">Event Grid</a> (it can push straight into a Service Bus queue).</li>
<li>It's a simple background job queue with no ordering, sessions, topics or transactions, and you want it nearly free: Storage Queues (64 KB messages, part of a Storage account).</li>
</ul>
<blockquote>💡 Pick Service Bus when losing, duplicating or reordering a message costs real money. Pick Event Hubs instead when you need throughput and replay more than per-message care.</blockquote>`,
`<p>ההשוואה ברמת המשפחה נמצאת בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">משפחת ה-messaging של Azure</a>, והתאוריה הכללית של תורים בשיעורים <a href="#/lesson/arch-queues">Queues</a> ו-<a href="#/lesson/pr-queue-kinds">סוגי תורים</a>. השיעור הזה עוסק רק ב-Service Bus.</p>
<p>Service Bus הוא <strong>broker לעבודה ולהודעות עסקיות</strong>: כל הודעה היא משימה או פקודה ("תחייב את הזמנה 1001", "תקים את tenant 42") שצריך לטפל בה פעם אחת ובזהירות, עם retries, טיפול ב-poison messages ולעתים קרובות גם סדר.</p>
<ul>
<li><strong>Queue:</strong> כל הודעה הולכת לאחד מתוך הרבה צרכנים מתחרים. משתמשים בו לחלוקת עבודה ולהחלקת עומסים.</li>
<li><strong>Topic עם subscriptions:</strong> כל subscription הוא תור משלו שמקבל עותק של כל הודעה שעוברת את הפילטר שלו. משתמשים בו כשאירוע "בוצעה הזמנה" הולך לחיוב, למשלוחים ולמניעת הונאות, כל אחד בקצב שלו, עם retries ו-DLQ משלו.</li>
</ul>
<p><strong>בוחרים משהו אחר כש:</strong></p>
<ul>
<li>זה זרם בנפח גבוה שכמה קוראים קוראים שוב: <a href="#/lesson/azure-event-hubs">Event Hubs</a>.</li>
<li>זו התראה קלה של "X קרה" משירות Azure: <a href="#/lesson/azure-event-grid">Event Grid</a> (הוא יכול לדחוף ישר לתור של Service Bus).</li>
<li>זה תור פשוט של jobs ברקע, בלי סדר, sessions, topics או טרנזקציות, ואתה רוצה אותו כמעט בחינם: Storage Queues (הודעות עד 64 KB, חלק מ-Storage account).</li>
</ul>
<blockquote>💡 בוחרים Service Bus כשאיבוד, שכפול או שינוי סדר של הודעה עולים כסף אמיתי. בוחרים Event Hubs כשצריך throughput ו-replay יותר מאשר טיפול זהיר בכל הודעה.</blockquote>`
      )
    },
    {
      h: t("The core model: tiers, locks, settlement, DLQ, sessions and duplicates", "מודל הליבה: שכבות, נעילות, settlement, DLQ, sessions וכפילויות"),
      body: t(
`<table><tr><th>As of 2026</th><th>Basic</th><th>Standard</th><th>Premium</th></tr>
<tr><td>Entities</td><td>Queues only</td><td>Queues and topics</td><td>Queues and topics</td></tr>
<tr><td>Sessions, transactions, duplicate detection, auto-forward</td><td>No</td><td>Yes</td><td>Yes</td></tr>
<tr><td>Capacity</td><td>Shared</td><td>Shared, credit-based throttling around 1,000 ops/s</td><td>1, 2, 4, 8 or 16 messaging units (isolated CPU and memory)</td></tr>
<tr><td>Max message</td><td>256 KB</td><td>256 KB</td><td>1 MB by default, up to 100 MB per entity over AMQP (1 MB over HTTP and per batch)</td></tr>
<tr><td>Queue or topic size</td><td>1-5 GB (80 GB partitioned)</td><td>1-5 GB (80 GB partitioned)</td><td>80 GB; 1 TB per MU per namespace</td></tr>
<tr><td>Private endpoints, CMK, JMS 2.0</td><td>No</td><td>No</td><td>Yes</td></tr>
<tr><td>Geo-DR and geo-replication</td><td>No</td><td>No</td><td>Yes</td></tr>
<tr><td>Billing</td><td colspan="2">Per operation (+ base charge on Standard)</td><td>Per MU-hour</td></tr></table>
<p><strong>Receive modes:</strong> <em>receive-and-delete</em> removes the message as soon as it's sent to you, so a crash loses it (only for low-value data). <em>Peek-lock</em> hides the message under a lock while you work. Then you settle it:</p>
<ul>
<li><code>complete</code>: done, delete it. <code>abandon</code>: release the lock now for another try. <code>defer</code>: set it aside and fetch it later by sequence number. <code>dead-letter</code>: give up, with a reason.</li>
<li><strong>Lock duration</strong> is 1 minute by default and 5 minutes at most. For longer work, renew the lock (the SDKs' auto lock renewer does it in the background). If the lock expires, the message reappears and its <code>DeliveryCount</code> goes up. A lock lost to a dropped connection doesn't raise the count.</li>
<li><strong>MaxDeliveryCount</strong> (default 10): past it, the message moves to the entity's <strong>dead-letter queue</strong> (<code>orders/$deadletterqueue</code>) with reason <code>MaxDeliveryCountExceeded</code>. Expired messages go there too (<code>TTLExpiredException</code>) if you enable dead-lettering on expiration. The DLQ has no TTL and no auto-cleanup: someone has to drain it.</li>
<li><strong>Sessions:</strong> set <code>SessionId</code> (a customer or order ID) on a session-enabled queue or subscription. One receiver at a time holds a session lock and gets that session's messages in FIFO order. You get ordering per key and parallelism across keys, plus session state (a small blob per session for workflow progress).</li>
<li><strong>Duplicate detection:</strong> Service Bus remembers every <code>MessageId</code> for a window (default 10 minutes, from 20 seconds to 7 days) and silently drops repeats, so a sender can safely retry after a timeout. Use a business ID (<code>order-1001-charge</code>), not a random GUID per retry.</li>
</ul>`,
`<table><tr><th>נכון ל-2026</th><th>Basic</th><th>Standard</th><th>Premium</th></tr>
<tr><td>ישויות</td><td>רק queues</td><td>Queues ו-topics</td><td>Queues ו-topics</td></tr>
<tr><td>Sessions, טרנזקציות, duplicate detection, auto-forward</td><td>לא</td><td>כן</td><td>כן</td></tr>
<tr><td>קיבולת</td><td>משותפת</td><td>משותפת, throttling מבוסס credits בסביבות 1,000 ops/s</td><td>1, 2, 4, 8 או 16 messaging units (CPU וזיכרון מבודדים)</td></tr>
<tr><td>הודעה מקסימלית</td><td>256 KB</td><td>256 KB</td><td>1 MB כברירת מחדל, עד 100 MB לכל ישות מעל AMQP (1 MB מעל HTTP ולכל batch)</td></tr>
<tr><td>גודל queue או topic</td><td>1-5 GB (80 GB עם partitioning)</td><td>1-5 GB (80 GB עם partitioning)</td><td>80 GB, ו-1 TB לכל MU ברמת ה-namespace</td></tr>
<tr><td>Private endpoints, CMK, JMS 2.0</td><td>לא</td><td>לא</td><td>כן</td></tr>
<tr><td>Geo-DR ו-geo-replication</td><td>לא</td><td>לא</td><td>כן</td></tr>
<tr><td>חיוב</td><td colspan="2">לפי operation (ועוד תשלום בסיס ב-Standard)</td><td>לפי שעת MU</td></tr></table>
<p><strong>מצבי קבלה:</strong> ב-<em>receive-and-delete</em> ההודעה נמחקת ברגע שהיא נשלחת אליך, כך שקריסה מאבדת אותה (רק לדאטה בעל ערך נמוך). ב-<em>peek-lock</em> ההודעה מוסתרת תחת נעילה בזמן שאתה עובד, ואז עושים לה settlement:</p>
<ul>
<li><code>complete</code>: סיימתי, תמחק. <code>abandon</code>: תשחרר את הנעילה עכשיו לניסיון נוסף. <code>defer</code>: תשים בצד, ואשלוף אותה אחר כך לפי sequence number. <code>dead-letter</code>: מוותרים, עם סיבה.</li>
<li><strong>משך הנעילה</strong> הוא דקה כברירת מחדל ו-5 דקות לכל היותר. לעבודה ארוכה יותר מחדשים את הנעילה (ה-auto lock renewer של ה-SDKs עושה את זה ברקע). אם הנעילה פגה, ההודעה חוזרת וה-<code>DeliveryCount</code> שלה עולה. נעילה שאבדה בגלל חיבור שנפל לא מעלה את המונה.</li>
<li><strong>MaxDeliveryCount</strong> (ברירת מחדל 10): אחרי שעוברים אותו, ההודעה עוברת ל-<strong>dead-letter queue</strong> של הישות (<code>orders/$deadletterqueue</code>) עם הסיבה <code>MaxDeliveryCountExceeded</code>. גם הודעות שפג תוקפן מגיעות לשם (<code>TTLExpiredException</code>) אם הפעלת dead-lettering on expiration. ל-DLQ אין TTL ואין ניקוי אוטומטי: מישהו צריך לרוקן אותו.</li>
<li><strong>Sessions:</strong> מגדירים <code>SessionId</code> (מזהה לקוח או הזמנה) על queue או subscription שתומכים ב-sessions. רק צרכן אחד בכל רגע מחזיק נעילה על session ומקבל את ההודעות שלו לפי FIFO. מקבלים סדר לכל key ומקביליות בין keys, ועוד session state (blob קטן לכל session בשביל התקדמות של workflow).</li>
<li><strong>Duplicate detection:</strong> ה-Service Bus זוכר כל <code>MessageId</code> לאורך חלון זמן (ברירת מחדל 10 דקות, מ-20 שניות ועד 7 ימים) וזורק חזרות בשקט, כך ששולח יכול לנסות שוב בבטחה אחרי timeout. משתמשים במזהה עסקי (<code>order-1001-charge</code>), לא ב-GUID אקראי שמתחלף בכל ניסיון.</li>
</ul>`
      )
    },
    {
      h: t("Hands-on: queues, topics with filters, and the workflow features", "Hands-on: queues, topics עם filters, והפיצ'רים של ה-workflow"),
      body: t(
`<pre>az servicebus namespace create -g rg-orders -n sb-contoso-orders -l westeurope --sku Premium --capacity 1
az servicebus queue create -g rg-orders --namespace-name sb-contoso-orders -n orders \\
  --lock-duration PT1M --max-delivery-count 5 --enable-session true \\
  --enable-duplicate-detection true --duplicate-detection-history-time-window PT10M \\
  --enable-dead-lettering-on-message-expiration true
az servicebus topic create -g rg-orders --namespace-name sb-contoso-orders -n order-events
az servicebus topic subscription create -g rg-orders --namespace-name sb-contoso-orders \\
  --topic-name order-events -n eu-fraud-review
az servicebus topic subscription rule create -g rg-orders --namespace-name sb-contoso-orders \\
  --topic-name order-events --subscription-name eu-fraud-review -n eu-big \\
  --filter-sql-expression "region = 'EU' AND amount &gt; 1000"
az servicebus topic subscription rule delete -g rg-orders --namespace-name sb-contoso-orders \\
  --topic-name order-events --subscription-name eu-fraud-review -n '$Default'</pre>
<p>That last line matters: every new subscription gets a <code>$Default</code> rule that matches everything, so until you delete it your filter adds nothing. In Bicep:</p>
<pre>resource sb 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: 'sb-contoso-orders'
  location: location
  sku: { name: 'Premium', tier: 'Premium', capacity: 1 }
  properties: { disableLocalAuth: true, minimumTlsVersion: '1.2', publicNetworkAccess: 'Disabled' }
}
resource orders 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {
  parent: sb
  name: 'orders'
  properties: {
    lockDuration: 'PT1M'
    maxDeliveryCount: 5
    requiresSession: true
    requiresDuplicateDetection: true
    duplicateDetectionHistoryTimeWindow: 'PT10M'
    deadLetteringOnMessageExpiration: true
    defaultMessageTimeToLive: 'P14D'
  }
}</pre>
<p>Send and receive with sessions, auto lock renewal and explicit settlement (Python, <code>azure-servicebus</code>):</p>
<pre>from azure.servicebus import ServiceBusClient, ServiceBusMessage, AutoLockRenewer, NEXT_AVAILABLE_SESSION
from azure.identity import DefaultAzureCredential

client = ServiceBusClient("sb-contoso-orders.servicebus.windows.net", DefaultAzureCredential())
with client:
    with client.get_queue_sender("orders") as sender:
        sender.send_messages(ServiceBusMessage(body, message_id="order-1001-charge",   # dedupe key
                                               session_id="customer-42"))             # FIFO per customer
    renewer = AutoLockRenewer(max_lock_renewal_duration=600)                          # keep locks for up to 10 min
    with client.get_queue_receiver("orders", session_id=NEXT_AVAILABLE_SESSION,
                                   auto_lock_renewer=renewer, max_wait_time=30) as receiver:
        for msg in receiver:
            try:
                charge(msg)                                  # idempotent on message_id
                receiver.complete_message(msg)
            except TransientError:
                receiver.abandon_message(msg)                # DeliveryCount += 1, retried
            except BadPayload as e:
                receiver.dead_letter_message(msg, reason="BadPayload", error_description=str(e))</pre>
<ul>
<li><strong>Scheduled messages:</strong> <code>sender.schedule_messages(msg, run_at)</code> returns sequence numbers you can cancel with <code>cancel_scheduled_messages</code>. Good for reminders and delayed retries.</li>
<li><strong>Deferral:</strong> <code>receiver.defer_message(msg)</code> for a message that arrived before its prerequisite; store the sequence number and fetch it later with <code>receive_deferred_messages</code>. Deferred messages don't expire into the DLQ, so don't lose the number.</li>
<li><strong>Transactions:</strong> complete an incoming message and send its outgoing messages atomically (up to 100 messages per transaction). Use send-via in .NET or Java; the Python SDK doesn't support transactions.</li>
<li><strong>Auto-forwarding:</strong> <code>--forward-to</code> chains a queue or subscription into another entity in the same namespace, up to 4 hops. Each forward is billed as an operation, and a session-enabled entity can't be a source.</li>
<li><strong>Filters:</strong> SQL filters (up to 1,024 characters, 2,000 per topic) are flexible; correlation filters (exact match on <code>Subject</code>, <code>CorrelationId</code> or properties, 100,000 per topic) are much cheaper to evaluate. Rules can also run an action that sets properties.</li>
</ul>`,
`<pre>az servicebus namespace create -g rg-orders -n sb-contoso-orders -l westeurope --sku Premium --capacity 1
az servicebus queue create -g rg-orders --namespace-name sb-contoso-orders -n orders \\
  --lock-duration PT1M --max-delivery-count 5 --enable-session true \\
  --enable-duplicate-detection true --duplicate-detection-history-time-window PT10M \\
  --enable-dead-lettering-on-message-expiration true
az servicebus topic create -g rg-orders --namespace-name sb-contoso-orders -n order-events
az servicebus topic subscription create -g rg-orders --namespace-name sb-contoso-orders \\
  --topic-name order-events -n eu-fraud-review
az servicebus topic subscription rule create -g rg-orders --namespace-name sb-contoso-orders \\
  --topic-name order-events --subscription-name eu-fraud-review -n eu-big \\
  --filter-sql-expression "region = 'EU' AND amount &gt; 1000"
az servicebus topic subscription rule delete -g rg-orders --namespace-name sb-contoso-orders \\
  --topic-name order-events --subscription-name eu-fraud-review -n '$Default'</pre>
<p>השורה האחרונה חשובה: כל subscription חדש מקבל rule בשם <code>$Default</code> שמתאים לכל הודעה, ולכן עד שלא מוחקים אותו, הפילטר שלך לא מוסיף כלום. ב-Bicep:</p>
<pre>resource sb 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: 'sb-contoso-orders'
  location: location
  sku: { name: 'Premium', tier: 'Premium', capacity: 1 }
  properties: { disableLocalAuth: true, minimumTlsVersion: '1.2', publicNetworkAccess: 'Disabled' }
}
resource orders 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {
  parent: sb
  name: 'orders'
  properties: {
    lockDuration: 'PT1M'
    maxDeliveryCount: 5
    requiresSession: true
    requiresDuplicateDetection: true
    duplicateDetectionHistoryTimeWindow: 'PT10M'
    deadLetteringOnMessageExpiration: true
    defaultMessageTimeToLive: 'P14D'
  }
}</pre>
<p>שליחה וקבלה עם sessions, חידוש נעילה אוטומטי ו-settlement מפורש (Python, עם <code>azure-servicebus</code>):</p>
<pre>from azure.servicebus import ServiceBusClient, ServiceBusMessage, AutoLockRenewer, NEXT_AVAILABLE_SESSION
from azure.identity import DefaultAzureCredential

client = ServiceBusClient("sb-contoso-orders.servicebus.windows.net", DefaultAzureCredential())
with client:
    with client.get_queue_sender("orders") as sender:
        sender.send_messages(ServiceBusMessage(body, message_id="order-1001-charge",   # dedupe key
                                               session_id="customer-42"))             # FIFO per customer
    renewer = AutoLockRenewer(max_lock_renewal_duration=600)                          # keep locks for up to 10 min
    with client.get_queue_receiver("orders", session_id=NEXT_AVAILABLE_SESSION,
                                   auto_lock_renewer=renewer, max_wait_time=30) as receiver:
        for msg in receiver:
            try:
                charge(msg)                                  # idempotent on message_id
                receiver.complete_message(msg)
            except TransientError:
                receiver.abandon_message(msg)                # DeliveryCount += 1, retried
            except BadPayload as e:
                receiver.dead_letter_message(msg, reason="BadPayload", error_description=str(e))</pre>
<ul>
<li><strong>הודעות מתוזמנות:</strong> <code>sender.schedule_messages(msg, run_at)</code> מחזיר sequence numbers שאפשר לבטל עם <code>cancel_scheduled_messages</code>. מתאים לתזכורות ול-retries מושהים.</li>
<li><strong>Deferral:</strong> <code>receiver.defer_message(msg)</code> בשביל הודעה שהגיעה לפני התנאי המקדים שלה. שומרים את ה-sequence number ושולפים אותה אחר כך עם <code>receive_deferred_messages</code>. הודעות ב-defer לא פגות ל-DLQ, אז אל תאבד את המספר.</li>
<li><strong>טרנזקציות:</strong> עושים complete להודעה נכנסת ושולחים את ההודעות היוצאות שלה באופן אטומי (עד 100 הודעות לטרנזקציה). משתמשים ב-send-via ב-.NET או ב-Java; ה-SDK של Python לא תומך בטרנזקציות.</li>
<li><strong>Auto-forwarding:</strong> <code>--forward-to</code> משרשר queue או subscription לישות אחרת באותו namespace, עד 4 קפיצות. כל העברה מחויבת כ-operation, וישות עם sessions לא יכולה להיות מקור.</li>
<li><strong>Filters:</strong> פילטרים של SQL (עד 1,024 תווים, ו-2,000 לכל topic) גמישים. Correlation filters (התאמה מדויקת על <code>Subject</code>, על <code>CorrelationId</code> או על properties, ועד 100,000 לכל topic) זולים הרבה יותר להערכה. Rule יכול גם להריץ action שמגדיר properties.</li>
</ul>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Identity:</strong> managed identity plus <code>Azure Service Bus Data Sender</code> or <code>Azure Service Bus Data Receiver</code>, scoped to a single queue or topic. Then <code>disableLocalAuth: true</code> retires SAS keys. Keep <code>Azure Service Bus Data Owner</code> and management rights for pipelines, not apps.</li>
<li><strong>A subtle one:</strong> anyone who can <em>manage</em> a queue or subscription can set auto-forward on it and redirect its messages to an entity they can read, even without receive rights on the source. Treat entity management permissions as read access to the data.</li>
<li><strong>Network:</strong> private endpoints, service endpoints and the portal IP firewall are Premium-only. On Standard you're on the public endpoint (IP rules are possible only through ARM, CLI or REST). Use the private DNS zone <code>privatelink.servicebus.windows.net</code> and set public network access to disabled. Ports: AMQP 5671, AMQP over WebSockets 443.</li>
<li><strong>Encryption:</strong> always at rest with Microsoft keys; customer-managed keys on Premium. Enforce <code>minimumTlsVersion: '1.2'</code>.</li>
<li><strong>DR side effects:</strong> geo-DR doesn't replicate RBAC assignments, network rules, private endpoints, CMK settings or <code>disableLocalAuth</code>. Your secondary might be wide open, or nobody can reach it. Rebuild those with IaC in both regions.</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: the namespace <code>RootManageSharedAccessKey</code> connection string in every microservice; Standard tier picked for a workload that later needs private endpoints (moving to Premium is a migration); dead-letter queues nobody monitors, quietly holding thousands of failed orders.</blockquote>`,
`<ul>
<li><strong>זהות:</strong> managed identity עם <code>Azure Service Bus Data Sender</code> או <code>Azure Service Bus Data Receiver</code>, בהיקף של queue או topic בודד. אחר כך <code>disableLocalAuth: true</code> מוציא את מפתחות ה-SAS לפנסיה. את <code>Azure Service Bus Data Owner</code> ואת הרשאות הניהול משאירים ל-pipelines, לא לאפליקציות.</li>
<li><strong>עניין עדין:</strong> מי שיכול <em>לנהל</em> queue או subscription יכול להגדיר עליו auto-forward ולהפנות את ההודעות שלו לישות שהוא יכול לקרוא ממנה, גם בלי הרשאת קבלה על המקור. תתייחס להרשאות ניהול של ישויות כאל גישת קריאה לדאטה.</li>
<li><strong>רשת:</strong> private endpoints, service endpoints וה-IP firewall בפורטל זמינים רק ב-Premium. ב-Standard אתה על ה-endpoint הציבורי (חוקי IP אפשריים רק דרך ARM, CLI או REST). משתמשים ב-private DNS zone בשם <code>privatelink.servicebus.windows.net</code> ומכבים את הגישה הציבורית. הפורטים: AMQP על 5671, ו-AMQP over WebSockets על 443.</li>
<li><strong>הצפנה:</strong> תמיד at rest עם מפתחות של Microsoft, ו-CMK ב-Premium. אוכפים <code>minimumTlsVersion: '1.2'</code>.</li>
<li><strong>תופעות לוואי של DR:</strong> geo-DR לא משכפל הקצאות RBAC, חוקי רשת, private endpoints, הגדרות CMK או <code>disableLocalAuth</code>. ה-secondary שלך יכול להיות פתוח לגמרי, או שאף אחד לא יגיע אליו. בונים את כל אלה עם IaC בשני ה-regions.</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: ה-connection string של <code>RootManageSharedAccessKey</code> ברמת ה-namespace בכל microservice; בחירה ב-Standard לעומס שאחר כך צריך private endpoints (המעבר ל-Premium הוא מיגרציה); dead-letter queues שאף אחד לא מנטר, ושומרים בשקט אלפי הזמנות שנכשלו.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "סקייל, אמינות ועלות"),
      body: t(
`<p><strong>Scaling:</strong> Standard throttles with a credit system (about 1,000 operations per second, with management operations and filter evaluations costing more), visible as <code>ThrottledRequests</code>. Premium has no fixed ops limit; it's bounded by MUs. Microsoft's guidance: add MUs above 75% CPU or 60% memory, remove below 25% CPU. MUs can autoscale, and billing takes the highest MU count in each hour. Premium partitioning (1, 2 or 4 partitions) is set at namespace creation and MUs must be a multiple of it. Consumer-side: scale receivers on queue length with <a href="#/lesson/k8s-keda">KEDA</a>, and use prefetch for small fast messages.</p>
<p><strong>HA and DR (Premium):</strong></p>
<table><tr><th></th><th>Geo-Disaster Recovery</th><th>Geo-Replication</th></tr>
<tr><td>Replicates</td><td>Metadata only (queues, topics, subscriptions, rules)</td><td>Metadata, messages, and every state change (locks, completes, deferrals)</td></tr>
<tr><td>How clients connect</td><td>An alias FQDN that points at the active namespace</td><td>The same namespace hostname, which follows the primary</td></tr>
<tr><td>Failover</td><td>One-way; the pairing breaks, and in-flight messages stay in the old primary</td><td>Planned (catches up first) or forced (possible loss or duplicates); sync (RPO 0) or async with a max lag</td></tr>
<tr><td>Limits</td><td>Pairs need matching partitioning</td><td>One secondary region; large messages not supported yet; can't combine with geo-DR</td></tr></table>
<p>Availability zones are built in where the region has them. Neither DR option replicates RBAC or network config.</p>
<p><strong>Cost:</strong> Standard charges a base fee plus operations: every send, receive, complete, and also every empty poll, so use long-polling receives (<code>max_wait_time</code>) instead of tight loops. Topics bill each copy, and auto-forwarding bills each hop (a message to a topic with 20 forwarding subscriptions = 21 operations). Premium is MU-hours; geo-replication runs the same MUs in the secondary and adds per-GB transfer. The surprise bill on Standard is usually a fleet of idle consumers polling empty queues all month.</p>
<p><strong>Alert on:</strong> <code>DeadletteredMessages</code> &gt; 0 (per entity); <code>ActiveMessages</code> growing for N minutes (consumers can't keep up), together with the age of the oldest message from your app; <code>ThrottledRequests</code>; <code>ServerErrors</code>; <code>NamespaceCpuUsage</code> and <code>NamespaceMemoryUsage</code> on Premium; <code>Size</code> against the entity's max size (a full queue rejects sends). With geo-replication, also <code>ReplicationLagDuration</code>.</p>`,
`<p><strong>סקייל:</strong> ב-Standard יש throttling לפי מערכת credits (בערך 1,000 operations בשנייה, כשפעולות ניהול והערכת פילטרים עולות יותר), והוא נראה במדד <code>ThrottledRequests</code>. ב-Premium אין מגבלת ops קבועה, והתקרה היא ה-MUs. ההנחיה של Microsoft: מוסיפים MUs מעל 75% CPU או 60% זיכרון, ומורידים מתחת ל-25% CPU. ה-MUs יכולים לגדול אוטומטית, והחיוב לוקח את מספר ה-MUs הגבוה בכל שעה. ה-partitioning של Premium (1, 2 או 4 partitions) נקבע ביצירת ה-namespace, ומספר ה-MUs חייב להיות כפולה שלו. בצד הצרכנים: מגדילים צרכנים לפי אורך התור עם <a href="#/lesson/k8s-keda">KEDA</a>, ומשתמשים ב-prefetch להודעות קטנות ומהירות.</p>
<p><strong>HA ו-DR (ב-Premium):</strong></p>
<table><tr><th></th><th>Geo-Disaster Recovery</th><th>Geo-Replication</th></tr>
<tr><td>מה משוכפל</td><td>רק metadata (queues, topics, subscriptions, rules)</td><td>metadata, הודעות וכל שינוי מצב (נעילות, complete, deferral)</td></tr>
<tr><td>איך ה-clients מתחברים</td><td>FQDN של alias שמצביע על ה-namespace הפעיל</td><td>אותו hostname של ה-namespace, שעוקב אחרי ה-primary</td></tr>
<tr><td>Failover</td><td>חד-כיווני; ה-pairing נשבר, והודעות שבדרך נשארות ב-primary הישן</td><td>מתוכנן (משלים פערים קודם) או כפוי (אפשר איבוד או כפילויות); סינכרוני (RPO 0) או אסינכרוני עם lag מקסימלי</td></tr>
<tr><td>מגבלות</td><td>הזוג צריך partitioning תואם</td><td>region משני אחד; הודעות גדולות עוד לא נתמכות; אי אפשר לשלב עם geo-DR</td></tr></table>
<p>Availability zones מובנים כשיש אותם ב-region. אף אחת משתי אפשרויות ה-DR לא משכפלת RBAC או הגדרות רשת.</p>
<p><strong>עלות:</strong> ב-Standard משלמים תשלום בסיס ועוד operations: כל send, receive, complete, וגם כל poll ריק, אז משתמשים ב-receive עם long-polling (<code>max_wait_time</code>) ולא בלולאות צפופות. Topics מחייבים כל עותק, ו-auto-forwarding מחייב כל קפיצה (הודעה ל-topic עם 20 subscriptions שמעבירים הלאה שווה 21 operations). ב-Premium משלמים שעות MU, ו-geo-replication מריץ את אותם MUs גם ב-secondary ומוסיף חיוב לכל GB שעובר. החשבון המפתיע ב-Standard הוא בדרך כלל צי של צרכנים בטלים שעושים poll לתורים ריקים כל החודש.</p>
<p><strong>התראות על:</strong> <code>DeadletteredMessages</code> גדול מ-0 (לכל ישות); <code>ActiveMessages</code> שגדל במשך N דקות (הצרכנים לא עומדים בקצב), יחד עם הגיל של ההודעה הכי ישנה מהאפליקציה שלך; <code>ThrottledRequests</code>; <code>ServerErrors</code>; <code>NamespaceCpuUsage</code> ו-<code>NamespaceMemoryUsage</code> ב-Premium; <code>Size</code> מול הגודל המקסימלי של הישות (תור מלא דוחה שליחות). עם geo-replication, גם <code>ReplicationLagDuration</code>.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים האחרים"),
      body: t(
`<table><tr><th>Cloud</th><th>Service</th><th>Maps to</th><th>Key difference</th></tr>
<tr><td>AWS</td><td>SQS (Standard and FIFO)</td><td>Queues</td><td>Visibility timeout ≈ lock (up to 12 hours, no 5-minute cap); redrive policy <code>maxReceiveCount</code> ≈ MaxDeliveryCount; FIFO <code>MessageGroupId</code> ≈ SessionId; FIFO dedup uses a fixed 5-minute window.</td></tr>
<tr><td>AWS</td><td>SNS + SQS</td><td>Topics + subscriptions</td><td>SNS filter policies ≈ correlation/SQL filters, but each "subscription" is a separate SQS queue you own.</td></tr>
<tr><td>AWS</td><td>Amazon MQ</td><td>Premium with JMS</td><td>Managed ActiveMQ or RabbitMQ brokers for lift-and-shift of JMS or AMQP 0-9-1 apps.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>Topics + subscriptions</td><td>Ack deadline ≈ lock, ordering keys ≈ sessions, dead-letter topics, optional exactly-once delivery; no transactions or scheduled messages.</td></tr>
<tr><td>GCP</td><td>Cloud Tasks</td><td>Scheduled messages</td><td>Delayed, rate-limited HTTP task dispatch; nearer to "scheduled message to a worker".</td></tr></table>
<p><strong>Migrating from RabbitMQ:</strong> exchanges and bindings become topics and subscription rules, but RabbitMQ speaks AMQP 0-9-1 and Service Bus speaks AMQP 1.0, so client code changes. <strong>From SQS:</strong> watch the 5-minute lock cap (renew instead of setting a 2-hour visibility timeout) and switch FIFO groups to sessions. The exactly-once theory behind duplicate detection and idempotent consumers is in <a href="#/lesson/staff-exactly-once">Exactly-Once</a>.</p>`,
`<table><tr><th>ענן</th><th>שירות</th><th>ממופה ל-</th><th>ההבדל המרכזי</th></tr>
<tr><td>AWS</td><td>SQS (Standard ו-FIFO)</td><td>Queues</td><td>Visibility timeout מקביל לנעילה (עד 12 שעות, בלי תקרה של 5 דקות); redrive policy עם <code>maxReceiveCount</code> מקביל ל-MaxDeliveryCount; ה-<code>MessageGroupId</code> של FIFO מקביל ל-SessionId; ה-dedup של FIFO עובד עם חלון קבוע של 5 דקות.</td></tr>
<tr><td>AWS</td><td>SNS ו-SQS</td><td>Topics ו-subscriptions</td><td>Filter policies של SNS מקבילים לפילטרים של correlation או SQL, אבל כל "subscription" הוא תור SQS נפרד שאתה מנהל.</td></tr>
<tr><td>AWS</td><td>Amazon MQ</td><td>Premium עם JMS</td><td>brokers מנוהלים של ActiveMQ או RabbitMQ, להעברה כמו שהן של אפליקציות JMS או AMQP 0-9-1.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>Topics ו-subscriptions</td><td>Ack deadline מקביל לנעילה, ordering keys מקבילים ל-sessions, יש dead-letter topics ו-exactly-once delivery אופציונלי; אין טרנזקציות ואין הודעות מתוזמנות.</td></tr>
<tr><td>GCP</td><td>Cloud Tasks</td><td>הודעות מתוזמנות</td><td>שיגור משימות HTTP מושהה ומוגבל קצב; קרוב יותר ל"הודעה מתוזמנת ל-worker".</td></tr></table>
<p><strong>מעבר מ-RabbitMQ:</strong> exchanges ו-bindings הופכים ל-topics ול-rules של subscriptions, אבל RabbitMQ מדבר AMQP 0-9-1 ו-Service Bus מדבר AMQP 1.0, אז קוד ה-client משתנה. <strong>מעבר מ-SQS:</strong> שים לב לתקרת הנעילה של 5 דקות (מחדשים נעילה במקום להגדיר visibility timeout של שעתיים) ותעביר את קבוצות ה-FIFO ל-sessions. התאוריה של exactly-once שמאחורי duplicate detection וצרכנים idempotent נמצאת בשיעור <a href="#/lesson/staff-exactly-once">Exactly-Once</a>.</p>`
      )
    }
  ],
  diagram:
`sender --MessageId=order-1001-charge, SessionId=customer-42--> topic "order-events"
   (duplicate within 10 min? dropped)
      |-- sub "billing"         rule $Default (all)                       -> billing workers
      |-- sub "eu-fraud-review" rule SQL: region='EU' AND amount>1000     -> fraud team
      '-- sub "audit"           correlation: Subject='OrderPlaced' --forward-to--> queue "audit"
each queue/subscription:  active | scheduled | deferred | $deadletterqueue
peek-lock (1 min, renewable) -> complete       => deleted
                             -> abandon/expire => DeliveryCount++ -> > MaxDeliveryCount => DLQ
                             -> dead-letter    => DLQ (reason, description)`,
  handsOn: [
    { cmd: "az servicebus queue create -g rg-orders --namespace-name sb-contoso-orders -n orders --lock-duration PT1M --max-delivery-count 5 --enable-session true --enable-duplicate-detection true --duplicate-detection-history-time-window PT10M --enable-dead-lettering-on-message-expiration true",
      what: t("Create a queue with sessions, duplicate detection and dead-lettering on expiry: the settings that matter for business messages.", "יוצרים queue עם sessions, duplicate detection ו-dead-lettering כשפג תוקף: ההגדרות שחשובות להודעות עסקיות.") },
    { cmd: "az servicebus queue show -g rg-orders --namespace-name sb-contoso-orders -n orders --query countDetails",
      what: t("See active, dead-letter, scheduled and transfer counts in one call. The first thing to run when 'messages are stuck'.", "רואים בקריאה אחת את מספר ההודעות הפעילות, ב-dead-letter, המתוזמנות וב-transfer. הדבר הראשון להריץ כש\"הודעות תקועות\".") },
    { cmd: "az servicebus topic subscription rule create -g rg-orders --namespace-name sb-contoso-orders --topic-name order-events --subscription-name eu-fraud-review -n eu-big --filter-sql-expression \"region = 'EU' AND amount > 1000\"",
      what: t("Add a SQL filter rule, then delete the $Default rule, or the subscription keeps receiving everything.", "מוסיפים rule עם פילטר SQL, ואז מוחקים את ה-rule בשם $Default, אחרת ה-subscription ימשיך לקבל הכל.") },
    { cmd: "az role assignment create --assignee $APP_MI --role \"Azure Service Bus Data Receiver\" --scope $SB_ID/queues/orders",
      what: t("Grant one app receive rights on one queue only, instead of sharing a namespace connection string.", "נותנים לאפליקציה אחת הרשאת קבלה על queue אחד בלבד, במקום לשתף connection string של ה-namespace.") },
    { cmd: "az monitor metrics list --resource $SB_ID --metric DeadletteredMessages ActiveMessages ThrottledRequests --filter \"EntityName eq 'orders'\" --interval PT5M -o table",
      what: t("Watch the DLQ and the backlog per entity. Dead-lettered messages above 0 should page someone, since nothing drains a DLQ by itself.", "עוקבים אחרי ה-DLQ ואחרי ה-backlog לכל ישות. DeadletteredMessages מעל 0 צריך להעיר מישהו, כי שום דבר לא מרוקן DLQ לבד.") }
  ],
  mnemonic: t(
    "Lock it, settle it, or it comes back; ten strikes and it's in the DLQ. Same key? Session. Same ID? Dropped.",
    "נועלים, עושים settlement, אחרת זה חוזר; עשר פסילות וזה ב-DLQ. אותו key? session. אותו ID? נזרק."
  ),
  pitfalls: [
    t("Processing longer than the lock (1 minute default, 5 maximum) without renewing. The lock expires, another consumer gets the same message, both process it, and after enough rounds a perfectly good message lands in the DLQ.",
      "לעבד יותר זמן מהנעילה (דקה כברירת מחדל, 5 דקות לכל היותר) בלי לחדש אותה. הנעילה פגה, צרכן אחר מקבל את אותה הודעה, שניהם מעבדים אותה, ואחרי מספיק סבבים הודעה תקינה לגמרי נוחתת ב-DLQ."),
    t("Never draining the dead-letter queue. DLQ messages don't expire and aren't retried, so failed orders pile up silently until the entity hits its size limit and rejects new sends.",
      "לא לרוקן אף פעם את ה-dead-letter queue. הודעות ב-DLQ לא פגות ולא מקבלות ניסיון חוזר, אז הזמנות שנכשלו מצטברות בשקט, עד שהישות מגיעה לגודל המקסימלי ומתחילה לדחות שליחות."),
    t("Using a fresh GUID as MessageId on every retry. Duplicate detection only works if the retried send carries the same business ID; otherwise every retry is a 'new' message.",
      "להשתמש ב-GUID חדש כ-MessageId בכל ניסיון חוזר. Duplicate detection עובד רק אם השליחה החוזרת נושאת את אותו מזהה עסקי. אחרת כל ניסיון הוא הודעה \"חדשה\"."),
    t("Creating a topic subscription with a filter but leaving the $Default rule in place. Rules are OR-ed, and $Default matches everything, so the subscription still gets every message.",
      "ליצור subscription על topic עם פילטר ולהשאיר את ה-rule בשם $Default. בין ה-rules יש OR, ו-$Default מתאים לכל הודעה, ולכן ה-subscription עדיין מקבל הכל.")
  ],
  interview: [
    { q: t("How do you guarantee per-customer ordering while still processing many customers in parallel on Service Bus?", "איך מבטיחים סדר לכל לקוח ב-Service Bus ועדיין מעבדים הרבה לקוחות במקביל?"),
      a: t("Enable sessions on the queue or subscription and set SessionId to the customer ID. A receiver locks one session at a time and gets its messages in FIFO order, while other receivers take other sessions, so you get parallelism across customers. Use session state to track workflow progress, keep handlers idempotent, and watch for hot sessions, since one busy customer is processed serially.",
         "מפעילים sessions על ה-queue או ה-subscription ומגדירים SessionId למזהה הלקוח. צרכן נועל session אחד בכל רגע ומקבל את ההודעות שלו לפי FIFO, וצרכנים אחרים לוקחים sessions אחרים, אז יש מקביליות בין לקוחות. משתמשים ב-session state כדי לעקוב אחרי ההתקדמות ב-workflow, שומרים על handlers שהם idempotent, ושמים לב ל-sessions חמים, כי לקוח עמוס אחד מעובד באופן סדרתי.") },
    { q: t("A message keeps ending up in the dead-letter queue. How do you investigate?", "הודעה נוחתת שוב ושוב ב-dead-letter queue. איך אתה חוקר?"),
      a: t("Peek the DLQ (Service Bus Explorer or a receiver on SubQueue.DeadLetter) and read DeadLetterReason and the description. MaxDeliveryCountExceeded means the handler threw, the lock expired during long work, or the receiver closed before settling; check logs for lock-lost errors and processing time against lock duration. TTLExpiredException means consumers are too slow. Session ID is null means a sender bug. Fix the cause, then resubmit from the DLQ, idempotently, and alert on DeadletteredMessages going forward.",
         "עושים peek ל-DLQ (עם Service Bus Explorer או עם receiver על SubQueue.DeadLetter) וקוראים את DeadLetterReason ואת התיאור. MaxDeliveryCountExceeded אומר שה-handler זרק שגיאה, שהנעילה פגה בזמן עבודה ארוכה, או שה-receiver נסגר לפני ה-settlement. בודקים בלוגים שגיאות של נעילה שאבדה, ומשווים את זמן העיבוד למשך הנעילה. TTLExpiredException אומר שהצרכנים איטיים מדי. Session ID is null זה באג אצל השולח. מתקנים את הסיבה, שולחים מחדש מה-DLQ באופן idempotent, ומעכשיו שמים התראה על DeadletteredMessages.") },
    { q: t("Service Bus Standard vs Premium: how do you decide?", "Service Bus Standard מול Premium: איך מחליטים?"),
      a: t("Standard is shared, pay-per-operation, 256 KB messages and a public endpoint only. Fine for dev and modest, non-regulated workloads. Premium gives isolated messaging units with predictable latency, messages up to 100 MB, private endpoints, CMK, JMS 2.0, and geo-DR or geo-replication. Any production workload that needs private networking, compliance or regional DR needs Premium. Size it from 1-2 MUs and scale on CPU (above 75%) and memory (above 60%).",
         "Standard משותף, משלמים לפי operation, הודעות עד 256 KB ורק endpoint ציבורי. מתאים ל-dev ולעומסים צנועים שאינם תחת רגולציה. Premium נותן messaging units מבודדים עם latency צפוי, הודעות עד 100 MB, private endpoints, CMK, JMS 2.0, ו-geo-DR או geo-replication. כל עומס production שצריך רשת פרטית, עמידה ברגולציה או DR בין regions צריך Premium. מתחילים מ-1 או 2 MUs ומגדילים לפי CPU (מעל 75%) וזיכרון (מעל 60%).") }
  ],
  quiz: [
    { q: t("What is the maximum lock duration you can set on a Service Bus queue?", "מהו משך הנעילה המקסימלי שאפשר להגדיר על queue ב-Service Bus?"),
      options: [
        t("30 seconds", "30 שניות"),
        t("5 minutes; renew the lock for longer work", "5 דקות; לעבודה ארוכה יותר מחדשים את הנעילה"),
        t("12 hours", "12 שעות"),
        t("Unlimited", "ללא הגבלה")
      ],
      answer: 1,
      explain: t("Default 1 minute, maximum 5 minutes. For longer processing, renew the lock (the SDKs' auto lock renewer does this).", "ברירת המחדל היא דקה והמקסימום 5 דקות. לעיבוד ארוך יותר מחדשים את הנעילה (ה-auto lock renewer של ה-SDKs עושה את זה).") },
    { q: t("A message is abandoned or its lock expires 10 times with the default settings. What happens?", "הודעה מקבלת abandon או שהנעילה שלה פגה 10 פעמים, עם הגדרות ברירת המחדל. מה קורה?"),
      options: [
        t("It's deleted", "היא נמחקת"),
        t("It's retried forever with backoff", "היא מקבלת ניסיונות חוזרים לנצח עם backoff"),
        t("It's returned to the sender", "היא חוזרת לשולח"),
        t("It moves to the dead-letter queue with reason MaxDeliveryCountExceeded", "היא עוברת ל-dead-letter queue עם הסיבה MaxDeliveryCountExceeded")
      ],
      answer: 3,
      explain: t("MaxDeliveryCount defaults to 10. When the delivery count exceeds it, Service Bus moves the message to the entity's DLQ; this can't be disabled, only raised.", "ברירת המחדל של MaxDeliveryCount היא 10. כשמונה המסירות עובר אותה, Service Bus מעביר את ההודעה ל-DLQ של הישות. אי אפשר לכבות את זה, רק להעלות את הערך.") },
    { q: t("You need strict ordering per customer and parallel processing across customers. Which feature?", "אתה צריך סדר קשיח לכל לקוח ועיבוד מקבילי בין לקוחות. איזה פיצ'ר?"),
      options: [
        t("Sessions, with SessionId set to the customer ID", "Sessions, עם SessionId שמוגדר למזהה הלקוח"),
        t("Duplicate detection on MessageId", "Duplicate detection לפי MessageId"),
        t("Partitioning with 16 partitions", "Partitioning עם 16 partitions"),
        t("Auto-forwarding to one queue per customer", "Auto-forwarding לתור נפרד לכל לקוח")
      ],
      answer: 0,
      explain: t("A session is locked by one receiver at a time and delivered FIFO, while different sessions are processed in parallel by different receivers.", "session ננעל על ידי צרכן אחד בכל רגע ונמסר לפי FIFO, ו-sessions שונים מעובדים במקביל על ידי צרכנים שונים.") },
    { q: t("What does Service Bus Geo-Replication add over Geo-Disaster Recovery?", "מה Geo-Replication של Service Bus מוסיף על Geo-Disaster Recovery?"),
      options: [
        t("It works on the Standard tier", "הוא עובד בשכבת Standard"),
        t("It replicates RBAC assignments and private endpoints", "הוא משכפל הקצאות RBAC ו-private endpoints"),
        t("It replicates the messages and their state changes, not just the metadata", "הוא משכפל את ההודעות ואת שינויי המצב שלהן, ולא רק את ה-metadata"),
        t("Failover is automatic and Microsoft-initiated", "ה-failover אוטומטי ונעשה על ידי Microsoft")
      ],
      answer: 2,
      explain: t("Geo-DR copies only entities and settings behind an alias. Geo-replication (Premium) also replicates message data and state changes, sync or async. Both are customer-initiated, and neither copies RBAC or network config.", "Geo-DR מעתיק רק ישויות והגדרות מאחורי alias. Geo-replication (ב-Premium) משכפל גם את דאטה ההודעות ושינויי המצב, סינכרוני או אסינכרוני. בשניהם ה-failover נעשה על ידי הלקוח, ואף אחד מהם לא מעתיק RBAC או הגדרות רשת.") }
  ],
  related: ["azure-iot-hub-vs-event-hubs-vs-event-grid", "azure-event-hubs", "azure-event-grid", "arch-queues", "arch-brokers", "pr-queue-kinds", "staff-exactly-once", "pr-idempotency", "k8s-keda", "db-native-queues-service-broker", "rel-bcdr"]
});

})();
