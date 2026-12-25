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
  intro: {
    en: `<p>A fleet of devices sends temperature readings, and a small service writes them to a database. It works. Then the analytics team asks for the same readings, the alerts team wants them too, and on Thursday somebody finds a bug in the calculation and asks: "can we run the last three days again?" With a queue the answer is no, because a message that was read is gone.</p>
<p>What all of them need is a recording that several readers can play, each at its own speed, and rewind. In Azure that's Event Hubs. In this lesson we'll create one, write to it and read from it in Python, survive a crash without losing events, and see which number you must get right on the first day, because it can't be changed later.</p>`,
    he: `<p>צי של מכשירים שולח קריאות טמפרטורה, ושירות קטן כותב אותן לבסיס נתונים. זה עובד. ואז צוות האנליטיקה מבקש את אותן קריאות, גם צוות ההתראות רוצה אותן, וביום חמישי מישהו מוצא באג בחישוב ושואל: "אפשר להריץ שוב את שלושת הימים האחרונים?". עם תור התשובה היא לא, כי הודעה שנקראה כבר לא קיימת.</p>
<p>מה שכולם צריכים הוא הקלטה שכמה קוראים יכולים לנגן, כל אחד בקצב שלו, וגם להריץ אחורה. ב-Azure זה Event Hubs. בשיעור הזה נקים אחד, נכתוב אליו ונקרא ממנו ב-Python, נשרוד קריסה בלי לאבד events, ונראה איזה מספר חייבים לבחור נכון ביום הראשון, כי אי אפשר לשנות אותו אחר כך.</p>`
  },
  analogy: t(
    "Picture a recording room with 16 tape recorders running side by side. Every incoming call (event) is recorded on one tape, picked by the caller's ID, so the same caller always lands on the same tape, in order. Several teams (consumer groups) listen to all the tapes independently, and each team keeps its own bookmark on every tape (the checkpoint). Tapes are wiped after the retention period, and Capture is the intern who copies every tape to the archive every few minutes. You pay for the size of the room (TUs or PUs), not for the number of tapes.",
    "תחשוב על חדר הקלטות עם 16 רשמקולים שרצים במקביל. כל שיחה נכנסת (event) מוקלטת על קלטת אחת, שנבחרת לפי המזהה של המתקשר, כך שאותו מתקשר תמיד נוחת על אותה קלטת ולפי הסדר. כמה צוותים (consumer groups) מאזינים לכל הקלטות בנפרד, ולכל צוות יש סימנייה משלו על כל קלטת (ה-checkpoint). הקלטות נמחקות בסוף תקופת ה-retention, ו-Capture הוא המתמחה שמעתיק כל כמה דקות את כל הקלטות לארכיון. אתה משלם על גודל החדר (TUs או PUs), לא על מספר הקלטות."
  ),
  sections: [
    {
      h: t("A recording, not a queue", "הקלטה, לא תור"),
      body: t(
`<p>Event Hubs is a service for taking in large streams of data, built as a <strong>partitioned, append-only log</strong>. "Append-only" is the important word. Readers never delete events. The events simply age out at the end of the retention period, whether anybody read them or not.</p>
<p>Because nothing is deleted on reading, every reader keeps its own position. It can stop, restart, or go back and read the same data again. That answers both requests from the opening: more teams are just more positions, and "the last three days again" is a position moved back.</p>
<p>It fits these jobs well:</p>
<ul>
<li>telemetry and clickstreams, and IoT data after IoT Hub;</li>
<li>collecting application and audit logs into one place, and CDC streams;</li>
<li>feeding Stream Analytics, Fabric, Databricks or Azure Data Explorer;</li>
<li>anything you'd run Kafka for, if you don't want to operate brokers.</li>
</ul>
<p>And it's the wrong tool for these. Work items that need an ack, a retry and a dead-letter queue per message belong in Service Bus. "Something happened" notifications that are pushed to a handler are Event Grid. Talking back to devices is IoT Hub. Long-term storage isn't its job either: retention tops out at 90 days, so you archive with Capture.</p>
<blockquote>💡 Pick Event Hubs when the value is in the stream and several readers need it at their own pace. Pick <a href="#/lesson/azure-service-bus">Service Bus</a> when each message is a job that one worker must finish. The full comparison of the family is in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">Azure's Messaging Family</a>.</blockquote>
<p>So where does the reader's position live, and what does "partitioned" mean?</p>`,
`<p>Event Hubs הוא שירות לקליטה של זרמי דאטה גדולים, שבנוי כ-<strong>log מחולק ל-partitions שרק מוסיפים לו</strong>. "רק מוסיפים" הן המילים החשובות. קוראים אף פעם לא מוחקים events. ה-events פשוט פגים בסוף תקופת ה-retention, בין אם מישהו קרא אותם ובין אם לא.</p>
<p>מכיוון ששום דבר לא נמחק בקריאה, כל קורא שומר את המיקום שלו. הוא יכול לעצור, לעלות מחדש, או לחזור אחורה ולקרוא שוב את אותו דאטה. זה עונה על שתי הבקשות מהפתיחה: עוד צוותים הם פשוט עוד מיקומים, ו"שוב את שלושת הימים האחרונים" הוא מיקום שזז אחורה.</p>
<p>הוא מתאים היטב לעבודות האלה:</p>
<ul>
<li>טלמטריה ו-clickstreams, ודאטה של IoT אחרי IoT Hub.</li>
<li>איסוף של לוגים אפליקטיביים ולוגי audit למקום אחד, וזרמי CDC.</li>
<li>הזנה של Stream Analytics, Fabric, Databricks או Azure Data Explorer.</li>
<li>כל דבר שבשבילו היית מריץ Kafka, אם אתה לא רוצה לתחזק brokers.</li>
</ul>
<p>ולעבודות האלה הוא הכלי הלא נכון. משימות שצריכות ack, retry ו-dead-letter queue לכל הודעה שייכות ל-Service Bus. התראות של "משהו קרה" שנדחפות ל-handler הן Event Grid. דיבור חזרה למכשירים הוא IoT Hub. גם אחסון לטווח ארוך הוא לא התפקיד שלו: ה-retention נעצר ב-90 ימים, ולכן מארכבים עם Capture.</p>
<blockquote>💡 בחר Event Hubs כשהערך נמצא בזרם וכמה קוראים צריכים אותו, כל אחד בקצב שלו. בחר <a href="#/lesson/azure-service-bus">Service Bus</a> כשכל הודעה היא משימה ש-worker אחד צריך לסיים. ההשוואה המלאה של המשפחה נמצאת בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">משפחת ה-messaging של Azure</a>.</blockquote>
<p>אז איפה נשמר המיקום של הקורא, ומה זה "מחולק ל-partitions"?</p>`
      )
    },
    {
      h: t("Lanes, readers and bookmarks", "מסלולים, קוראים וסימניות"),
      body: t(
`<p>Four terms describe the whole service. We'll go from the outside in.</p>
<ul>
<li>The <strong>namespace</strong> (<code>evh-contoso.servicebus.windows.net</code>) is what you buy capacity for. It's also the network and identity boundary, and to a Kafka client it looks like the "cluster".</li>
<li>An <strong>event hub</strong> is a stream inside it, what Kafka calls a topic. It holds N <strong>partitions</strong>. Each partition is an ordered sequence, and every event in it gets an offset and a sequence number.</li>
<li>A <strong>consumer group</strong> is an independent view of the whole hub, one per application. Analytics gets one and alerts gets another.</li>
<li>A <strong>checkpoint</strong> is a reader's saved position, its bookmark. With the AMQP SDKs the <em>client</em> writes it to a Blob container, and the service doesn't track it. Kafka clients commit their offsets to Event Hubs itself.</li>
</ul>
<p>Which partition does an event go to? The producer sets a <strong>partition key</strong>, and a static hash maps it to a partition. All the events of <code>device-42</code> therefore stay together and in order. Without a key, events are spread round-robin.</p>
<p>And who reads which partition? Inside one consumer group, each partition belongs to one reader at a time. So <em>the number of partitions is the maximum number of parallel readers per group</em>. Keep that sentence in mind when you look at the limits, as of 2026. Compare especially the partition rows between Standard and Premium:</p>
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
<p>There is the number from the opening. On Standard you can't add partitions later, so size for the peak. Microsoft's starting point there is about 1 MB/s in and 2 MB/s out <em>per partition</em>. Take <code>max(ingress MB/s ÷ 1, egress MB/s ÷ 2, peak reader instances)</code> and round up.</p>
<p>Rounding up is cheap. Partitions cost nothing on Standard, where you pay per TU (throughput unit), though more of them mean more checkpoints and more rebalancing. On Premium you can add partitions later, but that changes which key goes to which partition, so the order per key breaks around the change.</p>
<p>Say we expect up to a dozen readers one day, and choose 16. Let's build it.</p>`,
`<p>ארבעה מושגים מתארים את כל השירות. נלך מבחוץ פנימה.</p>
<ul>
<li>ה-<strong>namespace</strong> (<code>evh-contoso.servicebus.windows.net</code>) הוא מה שקונים בשבילו קיבולת. הוא גם גבול הרשת והזהות, ומבחינת client של Kafka הוא נראה כמו "ה-cluster".</li>
<li><strong>Event hub</strong> הוא זרם בתוכו, מה שב-Kafka נקרא topic. הוא מחזיק N <strong>partitions</strong>. כל partition הוא רצף מסודר, וכל event בו מקבל offset ו-sequence number.</li>
<li><strong>Consumer group</strong> הוא מבט עצמאי על כל ה-hub, אחד לכל אפליקציה. האנליטיקה מקבלת אחד וההתראות מקבלות אחר.</li>
<li><strong>Checkpoint</strong> הוא המיקום השמור של הקורא, הסימנייה שלו. עם ה-SDKs של AMQP ה-<em>client</em> כותב אותו ל-container ב-Blob, והשירות לא עוקב אחריו. clients של Kafka עושים commit ל-offsets שלהם ב-Event Hubs עצמו.</li>
</ul>
<p>לאיזה partition הולך event? ה-producer קובע <strong>partition key</strong>, ו-hash קבוע ממפה אותו ל-partition. לכן כל ה-events של <code>device-42</code> נשארים יחד ולפי הסדר. בלי key, ה-events מתפזרים ב-round-robin.</p>
<p>ומי קורא איזה partition? בתוך consumer group אחד, כל partition שייך לקורא אחד בכל רגע. לכן <em>מספר ה-partitions הוא מספר הקוראים המקבילים המקסימלי לכל group</em>. זכור את המשפט הזה כשאתה מסתכל על המגבלות, נכון ל-2026. השווה במיוחד את השורות של ה-partitions בין Standard ל-Premium:</p>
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
<p>הנה המספר מהפתיחה. ב-Standard אי אפשר להוסיף partitions אחר כך, אז מתכננים לשיא. נקודת ההתחלה של Microsoft שם היא בערך 1 MB/s כניסה ו-2 MB/s יציאה <em>לכל partition</em>. קח את <code>max(ingress MB/s ÷ 1, egress MB/s ÷ 2, peak reader instances)</code> ועגל למעלה.</p>
<p>לעגל למעלה זה זול. ב-Standard ה-partitions לא עולים כסף, כי משלמים לפי TU (יחידת throughput), אבל יותר partitions אומרים יותר checkpoints ויותר rebalancing. ב-Premium אפשר להוסיף partitions בהמשך, אבל זה משנה איזה key הולך לאיזה partition, ולכן הסדר לכל key נשבר סביב השינוי.</p>
<p>נניח שיום אחד יהיו לנו עד תריסר קוראים, ונבחר 16. עכשיו נבנה את זה.</p>`
      )
    },
    {
      h: t("Write, read, crash, continue", "לכתוב, לקרוא, לקרוס ולהמשיך"),
      body: t(
`<p>Three commands create the namespace, the hub and a consumer group for analytics. Look for the permanent number, and for the retention in hours:</p>
<pre>az eventhubs namespace create -g rg-telemetry -n evh-contoso-telemetry -l westeurope \\
  --sku Standard --capacity 2 --enable-auto-inflate true --maximum-throughput-units 10 \\
  --disable-local-auth true
az eventhubs eventhub create -g rg-telemetry --namespace-name evh-contoso-telemetry \\
  -n telemetry --partition-count 16 --cleanup-policy Delete --retention-time-in-hours 72
az eventhubs eventhub consumer-group create -g rg-telemetry \\
  --namespace-name evh-contoso-telemetry --eventhub-name telemetry -n analytics</pre>
<p>The hub has 16 partitions and keeps events for 72 hours, exactly the three days somebody asked for. The namespace starts with 2 TUs and may grow by itself up to 10. SAS keys are off from the start. The same thing in Bicep:</p>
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
<p>Now the code. The first half is the producer and the second is the consumer (packages <code>azure-eventhub</code> and <code>azure-eventhub-checkpointstoreblob-aio</code>). Find two things: where the partition key is set, and what happens before <code>update_checkpoint</code>:</p>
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
<p>The producer sends with <code>partition_key="device-42"</code>, so this device keeps its order. The consumer handles each event, and only then, once every 100 events, saves its position. The last two lines run inside an async function in your program.</p>
<p>Now crash it. A new owner takes the partition, starts from the last checkpoint, and reads everything after it again, up to 99 events that were already handled. This is <strong>at-least-once delivery</strong>. It's why the checkpoint comes after the processing and never before it, and why the handler must be idempotent, meaning that handling the same event twice does no harm.</p>
<p>Who decides that the new owner takes over? The processor does (<code>EventProcessorClient</code> in .NET/Java, the consumer client with a checkpoint store in Python/JS). It writes ownership records into the same Blob container and spreads the partitions over the running instances. Start a fourth instance and it takes partitions from the others. With more instances than partitions, the extra ones sit idle.</p>
<p>One warning about order. It exists only inside a partition, so it's tempting to send to a fixed partition ID. Don't: if that partition is unavailable your sends fail, while sends by key keep working.</p>
<p>If you already have <strong>Kafka</strong> clients, you may not need this SDK at all. Point any Kafka 1.0+ client at <code>evh-contoso-telemetry.servicebus.windows.net:9093</code> with <code>security.protocol=SASL_SSL</code> and <code>sasl.mechanism=OAUTHBEARER</code>, with a callback that gets an Entra token. (The form with <code>PLAIN</code> + <code>$ConnectionString</code> works only when SAS is enabled.) An event hub is a topic, and there are no brokers or ZooKeeper to run.</p>
<p>Two more features are worth knowing. <strong>Schema Registry</strong> (Standard and up) stores Avro or JSON schemas in the namespace, so producers send a schema ID instead of the whole schema.</p>
<p><strong>Capture</strong> is the archive. It writes each partition to Blob or ADLS Gen2 as Avro files, whenever a time or size window fills up, under <code>{Namespace}/{EventHub}/{PartitionId}/{Year}/{Month}/{Day}/{Hour}/{Minute}/{Second}</code>. It reads from internal storage, so it doesn't use your egress. It sees only events that arrive after you turn it on, and when there's no traffic it writes empty files unless you disable that. For Parquet, use the no-code editor of Stream Analytics.</p>
<p>The stream works. Next, who is allowed to write to it?</p>`,
`<p>שלוש פקודות יוצרות את ה-namespace, את ה-hub ואת ה-consumer group של האנליטיקה. חפש את המספר הקבוע, ואת ה-retention בשעות:</p>
<pre>az eventhubs namespace create -g rg-telemetry -n evh-contoso-telemetry -l westeurope \\
  --sku Standard --capacity 2 --enable-auto-inflate true --maximum-throughput-units 10 \\
  --disable-local-auth true
az eventhubs eventhub create -g rg-telemetry --namespace-name evh-contoso-telemetry \\
  -n telemetry --partition-count 16 --cleanup-policy Delete --retention-time-in-hours 72
az eventhubs eventhub consumer-group create -g rg-telemetry \\
  --namespace-name evh-contoso-telemetry --eventhub-name telemetry -n analytics</pre>
<p>ל-hub יש 16 partitions והוא שומר events למשך 72 שעות, בדיוק שלושת הימים שמישהו ביקש. ה-namespace מתחיל עם 2 TUs ויכול לגדול לבד עד 10. מפתחות SAS כבויים מההתחלה. אותו דבר ב-Bicep:</p>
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
<p>עכשיו הקוד. החצי הראשון הוא ה-producer והשני הוא הצרכן (החבילות הן <code>azure-eventhub</code> ו-<code>azure-eventhub-checkpointstoreblob-aio</code>). מצא שני דברים: איפה נקבע ה-partition key, ומה קורה לפני <code>update_checkpoint</code>:</p>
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
<p>ה-producer שולח עם <code>partition_key="device-42"</code>, ולכן המכשיר הזה שומר על הסדר. הצרכן מטפל בכל event, ורק אחר כך, פעם ב-100 events, שומר את המיקום שלו. שתי השורות האחרונות רצות בתוך פונקציית async בתוכנית שלך.</p>
<p>עכשיו תפיל אותו. בעלים חדש לוקח את ה-partition, מתחיל מה-checkpoint האחרון, וקורא שוב את כל מה שאחריו, עד 99 events שכבר טופלו. זו <strong>מסירת at-least-once</strong>. בגללה ה-checkpoint בא אחרי העיבוד ואף פעם לא לפניו, ובגללה ה-handler חייב להיות idempotent, כלומר שטיפול כפול באותו event לא מזיק.</p>
<p>מי מחליט שהבעלים החדש נכנס? ה-processor (<code>EventProcessorClient</code> ב-.NET וב-Java, וה-consumer client עם checkpoint store ב-Python וב-JS). הוא כותב רשומות בעלות לאותו container ב-Blob, ומפזר את ה-partitions בין ה-instances שרצים. הפעל instance רביעי והוא ייקח partitions מהאחרים. כשיש יותר instances מ-partitions, העודפים יושבים בטל.</p>
<p>אזהרה אחת על סדר. הוא קיים רק בתוך partition, ולכן מפתה לשלוח ל-partition ID קבוע. אל תעשה את זה: אם ה-partition הזה לא זמין השליחות נכשלות, ושליחה לפי key ממשיכה לעבוד.</p>
<p>אם כבר יש לך clients של <strong>Kafka</strong>, אולי אתה לא צריך את ה-SDK הזה בכלל. כוון כל client של Kafka 1.0 ומעלה ל-<code>evh-contoso-telemetry.servicebus.windows.net:9093</code> עם <code>security.protocol=SASL_SSL</code> ועם <code>sasl.mechanism=OAUTHBEARER</code>, ועם callback שמביא token של Entra. (הצורה של <code>PLAIN</code> עם <code>$ConnectionString</code> עובדת רק כש-SAS פעיל.) כל event hub הוא topic, ואין brokers או ZooKeeper להריץ.</p>
<p>כדאי להכיר עוד שתי יכולות. ה-<strong>Schema Registry</strong> (מ-Standard ומעלה) שומר סכמות Avro או JSON בתוך ה-namespace, כך שה-producers שולחים מזהה סכמה במקום את הסכמה כולה.</p>
<p><strong>Capture</strong> הוא הארכיון. הוא כותב כל partition ל-Blob או ל-ADLS Gen2 כקבצי Avro, בכל פעם שחלון של זמן או גודל מתמלא, בנתיב <code>{Namespace}/{EventHub}/{PartitionId}/{Year}/{Month}/{Day}/{Hour}/{Minute}/{Second}</code>. הוא קורא מהאחסון הפנימי, אז הוא לא אוכל לך egress. הוא רואה רק events שמגיעים אחרי שהפעלת אותו, וכשאין תנועה הוא כותב קבצים ריקים, אלא אם כיבית את זה. בשביל Parquet השתמש ב-no-code editor של Stream Analytics.</p>
<p>הזרם עובד. עכשיו, למי מותר לכתוב אליו?</p>`
      )
    },
    {
      h: t("Who may write, who may read", "מי רשאי לכתוב, מי רשאי לקרוא"),
      body: t(
`<p>Give each app a managed identity and the narrowest data-plane role: <code>Azure Event Hubs Data Sender</code> for producers, <code>Azure Event Hubs Data Receiver</code> for consumers. Scope the role to the single event hub, not to the namespace. The consumer needs one more role that people forget, <code>Storage Blob Data Contributor</code> on the checkpoint container, because it writes its own bookmarks there.</p>
<p>Once everybody has an identity, set <code>disableLocalAuth: true</code>, and SAS keys and connection strings stop working. If some old producer must use SAS, create a Send-only policy on the event hub. Never hand out <code>RootManageSharedAccessKey</code>, the namespace's own key. It can manage everything, and it's the one that leaks into app settings and Git.</p>
<p>For the <strong>network</strong>, private endpoints are available from Standard and above. Use the private DNS zone <code>privatelink.servicebus.windows.net</code>, and then set <code>publicNetworkAccess: Disabled</code>. The ports to open are 5671 for AMQP, 9093 for Kafka, and 443 for HTTPS and for AMQP over WebSockets. Behind a strict firewall, that last one is often the only thing that gets out.</p>
<p><strong>Encryption</strong> at rest is always on with Microsoft-managed keys, and customer-managed keys need Premium or Dedicated. Enforce TLS 1.2 with <code>minimumTlsVersion</code>. Capture can use a managed identity too, and then it can write even to a storage account in another subscription. It needs data-plane write on the container; the documented role is Storage Blob Data Owner.</p>
<blockquote>⚠️ Classic misconfigurations: a connection string with the root key in a Function app setting. A Basic namespace in production, with no private link and 1 consumer group. Two different apps sharing the <code>$Default</code> consumer group and stealing partitions from each other. A geo-DR secondary with no RBAC assignments, because they aren't replicated.</blockquote>
<p>That last one hints at the next subject: what happens when traffic grows, or when a whole region goes away.</p>`,
`<p>תן לכל אפליקציה managed identity ואת תפקיד ה-data-plane הצר ביותר: <code>Azure Event Hubs Data Sender</code> ל-producers, ו-<code>Azure Event Hubs Data Receiver</code> לצרכנים. הגבל את התפקיד ל-event hub הבודד, לא לכל ה-namespace. הצרכן צריך עוד תפקיד אחד ששוכחים, <code>Storage Blob Data Contributor</code> על ה-container של ה-checkpoints, כי לשם הוא כותב את הסימניות שלו.</p>
<p>אחרי שלכולם יש זהות, הגדר <code>disableLocalAuth: true</code>, ומפתחות SAS ו-connection strings מפסיקים לעבוד. אם יש producer ישן שחייב SAS, צור policy של Send בלבד על ה-event hub. אף פעם אל תחלק את <code>RootManageSharedAccessKey</code>, המפתח של ה-namespace עצמו. הוא יכול לנהל הכול, והוא זה שדולף ל-app settings ול-Git.</p>
<p>בצד ה<strong>רשת</strong>, private endpoints זמינים מ-Standard ומעלה. השתמש ב-private DNS zone בשם <code>privatelink.servicebus.windows.net</code>, ואז הגדר <code>publicNetworkAccess: Disabled</code>. הפורטים לפתיחה הם 5671 ל-AMQP, אחר כך 9093 ל-Kafka, וגם 443 ל-HTTPS ול-AMQP over WebSockets. מאחורי firewall קשוח, האחרון הוא לא פעם הדבר היחיד שיוצא החוצה.</p>
<p><strong>הצפנה</strong> at rest תמיד פעילה עם מפתחות של Microsoft, ומפתחות של הלקוח (CMK) דורשים Premium או Dedicated. אכוף TLS 1.2 עם <code>minimumTlsVersion</code>. גם Capture יכול להשתמש ב-managed identity, ואז הוא יכול לכתוב אפילו ל-storage account ב-subscription אחר. הוא צריך הרשאת כתיבה ב-data-plane על ה-container, והתפקיד המתועד הוא Storage Blob Data Owner.</p>
<blockquote>⚠️ טעויות הגדרה קלאסיות: connection string עם מפתח ה-root ב-app setting של Function. namespace ב-Basic ב-production, בלי private link ועם consumer group אחד. שתי אפליקציות שונות שחולקות את ה-consumer group בשם <code>$Default</code> וגונבות partitions אחת מהשנייה. secondary של geo-DR בלי הקצאות RBAC, כי הן לא משוכפלות.</blockquote>
<p>הטעות האחרונה רומזת על הנושא הבא: מה קורה כשהתנועה גדלה, או כש-region שלם נעלם.</p>`
      )
    },
    {
      h: t("When traffic grows, and when a region disappears", "כשהתנועה גדלה, וכש-region נעלם"),
      body: t(
`<p>The two directions fail differently. Go over your TUs on the way <em>in</em>, and sends fail with <code>ServerBusy</code> (an <code>EventHubsException</code> with reason <code>ServiceBusy</code>). On the way <em>out</em> there is no exception; the readers just can't go faster. The <code>ThrottledRequests</code> metric shows you when it happens.</p>
<p>You can add TUs, batch your sends, or move to Premium. You can also turn on auto-inflate, but it only scales up and never back down, so lower it yourself. None of these helps with a hot partition key: a single key can't go faster than one partition, however many TUs you buy.</p>
<p>A few other ceilings appear in bigger systems: 5 non-epoch readers per partition per consumer group, 5,000 concurrent receive requests per hub, and 5,000 connections per Standard namespace.</p>
<p>Now the bigger failure. Three features protect you, and their names are easy to confuse. The row to compare is the second, what is actually replicated:</p>
<table><tr><th></th><th>Availability zones</th><th>Geo-disaster recovery</th><th>Geo-replication</th></tr>
<tr><td>Tiers</td><td>All</td><td>Standard, Premium, Dedicated</td><td>Premium, Dedicated</td></tr>
<tr><td>Replicates</td><td>Data across zones in the region</td><td>Metadata only (hubs, consumer groups), via an alias</td><td>Metadata, events and consumer offsets</td></tr>
<tr><td>Failover</td><td>Automatic</td><td>Manual, one-way; the pairing breaks</td><td>Manual promotion; sync (RPO 0) or async (max lag you set)</td></tr>
<tr><td>After failover</td><td>Nothing to do</td><td>Empty hubs: start from latest or a timestamp</td><td>Keep reading; the AMQP checkpoint store must be reachable too</td></tr></table>
<p>The middle column is the one that surprises people. Geo-disaster recovery copies the <em>names</em> of your hubs but not a single event. If the data itself must survive the loss of a region, you need geo-replication, and that means Premium or Dedicated.</p>
<p>What you pay for depends on the tier. Standard bills TU-hours, ingress per million events, and Capture per TU. Premium bills PU-hours, with ingress and Capture included. Dedicated bills CU-hours. The number of partitions is free. These are the bills that surprise:</p>
<ul>
<li>Auto-inflate jumped to 20 TUs during a backfill and stayed there for a month.</li>
<li>Geo-replication on Premium means the same PUs again in the secondary region, plus a charge per replicated GB.</li>
<li>A checkpoint after every event means millions of Blob writes a day, and the Storage bill beats the Event Hubs bill.</li>
</ul>
<p>The most important alert is <strong>consumer lag</strong> per partition: the last enqueued sequence number minus the checkpoint. AMQP has no native lag metric, so take it from the SDK or from Kafka lag tools. Alert also on <code>ThrottledRequests</code> &gt; 0, on <code>IncomingMessages</code> and <code>OutgoingMessages</code> drifting apart, on <code>ServerErrors</code> and <code>UserErrors</code>, and on <code>CaptureBacklog</code>. To add consumers automatically by lag, use the Event Hubs scaler of <a href="#/lesson/k8s-keda">KEDA</a>.</p>
<p>If you know Kinesis or Kafka, most of this lesson had another name in your head. Let's match them.</p>`,
`<p>שני הכיוונים נכשלים אחרת. עוברים את ה-TUs בדרך <em>פנימה</em>, והשליחות נכשלות עם <code>ServerBusy</code> (<code>EventHubsException</code> עם reason בשם <code>ServiceBusy</code>). בדרך <em>החוצה</em> אין exception; הקוראים פשוט לא מצליחים לרוץ מהר יותר. המטריקה <code>ThrottledRequests</code> מראה לך מתי זה קורה.</p>
<p>אפשר להוסיף TUs, לשלוח ב-batches, או לעבור ל-Premium. אפשר גם להפעיל auto-inflate, אבל הוא רק מעלה ואף פעם לא מוריד, אז הורד בעצמך. אף אחד מאלה לא עוזר עם partition key חם: key אחד לא ירוץ מהר יותר מ-partition אחד, לא משנה כמה TUs תקנה.</p>
<p>במערכות גדולות מופיעות עוד כמה תקרות: 5 קוראים שאינם epoch לכל partition בכל consumer group, 5,000 בקשות receive במקביל לכל hub, ו-5,000 חיבורים ל-namespace ב-Standard.</p>
<p>ועכשיו הכשל הגדול יותר. שלוש יכולות מגינות עליך, וקל לבלבל בין השמות שלהן. השורה להשוואה היא השנייה, מה באמת משוכפל:</p>
<table><tr><th></th><th>Availability zones</th><th>Geo-disaster recovery</th><th>Geo-replication</th></tr>
<tr><td>שכבות</td><td>כולן</td><td>Standard, Premium, Dedicated</td><td>Premium, Dedicated</td></tr>
<tr><td>מה משוכפל</td><td>הדאטה בין zones באותו region</td><td>רק metadata (hubs ו-consumer groups), דרך alias</td><td>metadata, events ו-offsets של הצרכנים</td></tr>
<tr><td>Failover</td><td>אוטומטי</td><td>ידני וחד-כיווני, וה-pairing נשבר</td><td>promotion ידני; סינכרוני (RPO 0) או אסינכרוני (עם lag מקסימלי שאתה קובע)</td></tr>
<tr><td>אחרי ה-failover</td><td>אין מה לעשות</td><td>hubs ריקים: מתחילים מהסוף או מנקודת זמן</td><td>ממשיכים לקרוא; גם ה-checkpoint store של AMQP צריך להיות זמין</td></tr></table>
<p>העמודה האמצעית היא זו שמפתיעה אנשים. Geo-disaster recovery מעתיק את <em>השמות</em> של ה-hubs שלך, ולא אף event. אם הדאטה עצמו חייב לשרוד אובדן של region, אתה צריך geo-replication, וזה אומר Premium או Dedicated.</p>
<p>על מה משלמים תלוי בשכבה. ב-Standard משלמים על שעות TU, על events בכניסה לפי מיליון, ועל Capture לפי TU. ב-Premium משלמים על שעות PU, והכניסה ו-Capture כלולים. ב-Dedicated משלמים על שעות CU. מספר ה-partitions בחינם. אלה החשבונות שמפתיעים:</p>
<ul>
<li>Auto-inflate קפץ ל-20 TUs בזמן backfill ונשאר שם חודש שלם.</li>
<li>Geo-replication ב-Premium אומר את אותם PUs שוב ב-region המשני, ועוד חיוב לכל GB משוכפל.</li>
<li>Checkpoint אחרי כל event אומר מיליוני כתיבות ל-Blob ביום, וחשבון ה-Storage עוקף את חשבון ה-Event Hubs.</li>
</ul>
<p>ההתראה החשובה ביותר היא על <strong>consumer lag</strong> לכל partition: ה-sequence number האחרון שנכנס, פחות ה-checkpoint. ל-AMQP אין מדד lag מובנה, אז קח אותו מה-SDK או מכלי lag של Kafka. הגדר התראות גם על <code>ThrottledRequests</code> גדול מ-0, על פער שנפתח בין <code>IncomingMessages</code> ל-<code>OutgoingMessages</code>, על <code>ServerErrors</code> ו-<code>UserErrors</code>, ועל <code>CaptureBacklog</code>. כדי להוסיף צרכנים אוטומטית לפי lag, השתמש ב-scaler של Event Hubs ב-<a href="#/lesson/k8s-keda">KEDA</a>.</p>
<p>אם אתה מכיר Kinesis או Kafka, לרוב השיעור הזה היה בראש שלך שם אחר. נתאים ביניהם.</p>`
      )
    },
    {
      h: t("What it's called elsewhere, and what changes when you move", "איך קוראים לזה במקומות אחרים, ומה משתנה כשעוברים"),
      body: t(
`<p>The nearest relatives are Kinesis in AWS and Pub/Sub in GCP. The last column says what you'll miss, or gain:</p>
<table><tr><th>Cloud</th><th>Service</th><th>Key difference from Event Hubs</th></tr>
<tr><td>AWS</td><td>Kinesis Data Streams</td><td>Shards instead of partitions, and you can split or merge shards later. KCL keeps leases and checkpoints in a DynamoDB table instead of Blob.</td></tr>
<tr><td>AWS</td><td>Amazon MSK</td><td>Real Apache Kafka brokers in your VPC: full Kafka feature set, but you size brokers and storage.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>No partitions to manage and per-message acks; ordering keys for per-key order; replay with seek to a timestamp or snapshot.</td></tr>
<tr><td>GCP</td><td>Managed Service for Apache Kafka</td><td>Managed Kafka clusters; closer to MSK than to Event Hubs.</td></tr>
<tr><td>Anywhere</td><td>Self-hosted Kafka, Confluent Cloud</td><td>Compaction, transactions and Kafka Streams with no compatibility gaps, at the price of running it or paying a vendor.</td></tr></table>
<p>Moving <strong>from Kafka</strong> is mostly configuration. Change the bootstrap server and the authentication, and create the event hubs with the partition counts you need (on Standard they're fixed). Then check the Kafka feature-support page for settings that behave differently.</p>
<p>Moving <strong>from Kinesis</strong> changes the code too. A shard maps to a partition, and the KCL lease table maps to the Blob checkpoint store. Resharding has no equivalent on Standard; it becomes "choose enough partitions up front".</p>
<p>And the three teams from the opening? Each has its own consumer group on the same hub and doesn't notice the others. When Thursday's bug is fixed, the calculation goes back 72 hours and runs again, and because its handler is idempotent, nothing is counted twice.</p>
<blockquote>💡 What to remember: the namespace buys the speed, the partitions set the number of lanes, each application is a consumer group, and the checkpoint comes after the work. On Standard, choose the partitions for the peak, because you choose once.</blockquote>
<p>For how lag, rebalancing and consumer groups work inside, continue with <a href="#/lesson/staff-kafka-deep">Kafka Deep Dive</a>. If your events are really notifications that should wake somebody up, go to <a href="#/lesson/azure-event-grid">Azure Event Grid</a>.</p>`,
`<p>הקרובים ביותר הם Kinesis ב-AWS ו-Pub/Sub ב-GCP. העמודה האחרונה אומרת מה יחסר לך, או מה תרוויח:</p>
<table><tr><th>ענן</th><th>שירות</th><th>ההבדל המרכזי מ-Event Hubs</th></tr>
<tr><td>AWS</td><td>Kinesis Data Streams</td><td>Shards במקום partitions, ואפשר לפצל או לאחד shards בהמשך. ה-KCL שומר leases ו-checkpoints בטבלת DynamoDB ולא ב-Blob.</td></tr>
<tr><td>AWS</td><td>Amazon MSK</td><td>brokers אמיתיים של Apache Kafka בתוך ה-VPC שלך: כל הפיצ'רים של Kafka, אבל אתה קובע את גודל ה-brokers והאחסון.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>אין partitions לנהל, ויש ack לכל הודעה; ordering keys לסדר לפי key; replay עם seek לנקודת זמן או ל-snapshot.</td></tr>
<tr><td>GCP</td><td>Managed Service for Apache Kafka</td><td>clusters מנוהלים של Kafka, יותר קרוב ל-MSK מאשר ל-Event Hubs.</td></tr>
<tr><td>בכל מקום</td><td>Kafka בניהול עצמי, Confluent Cloud</td><td>compaction, טרנזקציות ו-Kafka Streams בלי פערי תאימות, במחיר של להריץ את זה בעצמך או לשלם לספק.</td></tr></table>
<p>מעבר <strong>מ-Kafka</strong> הוא בעיקר קונפיגורציה. החלף את ה-bootstrap server ואת האימות, וצור event hubs עם מספר ה-partitions שאתה צריך (ב-Standard הוא קבוע). אחר כך בדוק בעמוד התאימות של Kafka אילו הגדרות מתנהגות אחרת.</p>
<p>מעבר <strong>מ-Kinesis</strong> משנה גם את הקוד. כל shard הופך ל-partition, וטבלת ה-leases של KCL הופכת ל-checkpoint store ב-Blob. ל-resharding אין מקבילה ב-Standard, והוא הופך ל"תבחר מספיק partitions מראש".</p>
<p>ומה עם שלושת הצוותים מהפתיחה? לכל אחד יש consumer group משלו על אותו hub, והוא לא מרגיש את האחרים. כשהבאג של יום חמישי מתוקן, החישוב חוזר 72 שעות אחורה ורץ שוב, ומכיוון שה-handler שלו idempotent, שום דבר לא נספר פעמיים.</p>
<blockquote>💡 מה לזכור: ה-namespace קונה את המהירות, ה-partitions קובעים את מספר המסלולים, כל אפליקציה היא consumer group, וה-checkpoint בא אחרי העבודה. ב-Standard בחר את מספר ה-partitions לפי השיא, כי בוחרים פעם אחת.</blockquote>
<p>כדי להבין איך lag, rebalancing ו-consumer groups עובדים מבפנים, המשך אל <a href="#/lesson/staff-kafka-deep">Kafka לעומק</a>. אם ה-events שלך הם בעצם הודעות שצריכות להעיר מישהו, עבור אל <a href="#/lesson/azure-event-grid">Azure Event Grid</a>.</p>`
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
  intro: {
    en: `<p>Users upload photos, and each photo needs a thumbnail. The first version of the code is a timer: every minute it lists the storage container and looks for files it hasn't seen. It works with a hundred photos. With a million, the listing takes longer than the minute between runs, and users stare at an empty square.</p>
<p>The storage service knew about each file at the moment it arrived. It would be much simpler if it told us. That's what Event Grid does: it carries short notices, "this just happened", from whoever knows to whoever cares. In this lesson we'll replace the timer with an event, and then deal with the questions that come with it: what if nobody answers, what if a notice arrives twice, and where do the lost ones go?</p>`,
    he: `<p>משתמשים מעלים תמונות, וכל תמונה צריכה thumbnail. הגרסה הראשונה של הקוד היא טיימר: כל דקה הוא עובר על רשימת הקבצים ב-container ומחפש כאלה שעוד לא ראה. זה עובד עם מאה תמונות. עם מיליון, המעבר על הרשימה לוקח יותר מהדקה שבין הריצות, והמשתמשים בוהים בריבוע ריק.</p>
<p>שירות האחסון ידע על כל קובץ ברגע שהוא הגיע. היה הרבה יותר פשוט אם הוא היה אומר לנו. זה מה ש-Event Grid עושה: הוא מעביר הודעות קצרות, "זה קרה עכשיו", ממי שיודע למי שזה מעניין אותו. בשיעור הזה נחליף את הטיימר ב-event, ואז נטפל בשאלות שמגיעות יחד איתו: מה אם אף אחד לא עונה, מה אם הודעה מגיעה פעמיים, ולאן הולכות אלה שאבדו?</p>`
  },
  analogy: t(
    "Event Grid is a building's mailroom for notices, not parcels. Departments (sources) drop short notes like 'invoice 42 was created'. The mailroom has a list of who wants which kind of note, filtered by type and by the first words of the subject, and walks each copy to the recipient's desk. If nobody answers, it tries again: after 10 seconds, 30 seconds, a minute, then hours apart, for up to a day. Notes it can never deliver go into a 'returned' box (the dead-letter container) if you gave it one, otherwise into the bin. It never keeps a copy, so if you want history, keep it yourself.",
    "Event Grid הוא חדר הדואר של בניין, בשביל הודעות ולא בשביל חבילות. מחלקות (מקורות) משאירות פתקים קצרים כמו \"נוצרה חשבונית 42\". לחדר הדואר יש רשימה של מי רוצה איזה סוג פתק, מסוננת לפי סוג ולפי המילים הראשונות של הנושא, והוא מביא כל עותק לשולחן של הנמען. אם אף אחד לא עונה, הוא מנסה שוב: אחרי 10 שניות, 30 שניות, דקה, ואחר כך במרווחים של שעות, עד יממה. פתקים שאי אפשר למסור הולכים לקופסת \"הוחזר לשולח\" (ה-dead-letter container) אם נתת לו כזאת, ואחרת לפח. הוא אף פעם לא שומר עותק, אז אם אתה רוצה היסטוריה, תשמור אותה בעצמך."
  ),
  sections: [
    {
      h: t("A router that forgets", "נתב ששוכח"),
      body: t(
`<p>Event Grid is a <strong>router, not a store</strong>. A publisher announces a fact: "blob created", "resource deleted", "order placed". Event Grid compares it with the list of event subscriptions and delivers a copy to each handler that matches. After that, it keeps nothing.</p>
<p>It comes in two tiers, and they are almost two products. The <strong>Basic tier</strong> pushes events to you. It has four kinds of sources:</p>
<ul>
<li><em>System topics</em>: events that Azure services emit, such as Storage, Resource groups, Key Vault, Container Registry and IoT Hub. This is what our thumbnails need.</li>
<li><em>Custom topics</em>: your own app's events.</li>
<li><em>Domains</em>: up to 100,000 topics behind one endpoint, usually one per tenant or customer.</li>
<li><em>Partner topics</em>: events from SaaS partners.</li>
</ul>
<p>The <strong>Standard tier</strong> works with <em>namespaces</em>. A namespace topic carries your own events, and it can push them (to webhooks and Event Hubs) or let consumers use <strong>pull delivery</strong>: receive an event, then acknowledge, release or reject it, like with a queue. A namespace also contains an <strong>MQTT broker</strong> for devices (MQTT 3.1.1 and 5.0, also over WebSockets). It can't host system or partner topics.</p>
<p>So Event Grid fits reactions to changes in Azure resources, pipelines that start from an upload, business events that several services want, SaaS webhooks into Azure, and light pub/sub for devices. It doesn't fit streams of high volume that you need to replay (that's <a href="#/lesson/azure-event-hubs">Event Hubs</a>) or commands that must be processed in order and exactly once (that's <a href="#/lesson/azure-service-bus">Service Bus</a>). In general, if you need order, look elsewhere: Event Grid doesn't guarantee it.</p>
<blockquote>💡 Pick Event Grid when you want "tell whoever cares that X happened" with zero infrastructure. Pick Service Bus when the message is a job, and losing the order or getting it twice is expensive. All four services are compared in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">Azure's Messaging Family</a>.</blockquote>
<p>A busy storage account emits a lot of events. How do we get only the photos?</p>`,
`<p>Event Grid הוא <strong>נתב, לא מאגר</strong>. מפרסם מכריז על עובדה: "נוצר blob", "משאב נמחק", "בוצעה הזמנה". Event Grid משווה אותה לרשימת ה-event subscriptions, ומוסר עותק לכל handler שמתאים. אחרי זה הוא לא שומר כלום.</p>
<p>יש לו שתי שכבות, והן כמעט שני מוצרים. <strong>שכבת Basic</strong> דוחפת אליך events. יש בה ארבעה סוגי מקורות:</p>
<ul>
<li><em>System topics</em>: אירועים ששירותי Azure מפרסמים, למשל Storage, Resource groups, Key Vault, Container Registry ו-IoT Hub. זה מה שה-thumbnails שלנו צריכים.</li>
<li><em>Custom topics</em>: האירועים של האפליקציה שלך.</li>
<li><em>Domains</em>: עד 100,000 topics מאחורי endpoint אחד, בדרך כלל אחד לכל tenant או לקוח.</li>
<li><em>Partner topics</em>: אירועים משותפי SaaS.</li>
</ul>
<p><strong>שכבת Standard</strong> עובדת עם <em>namespaces</em>. ה-topic של namespace מעביר אירועים שלך, והוא יכול לדחוף אותם (ל-webhooks ול-Event Hubs) או לאפשר לצרכנים <strong>pull delivery</strong>: מקבלים event, ואז עושים acknowledge, release או reject, כמו בתור. ב-namespace יש גם <strong>MQTT broker</strong> למכשירים (MQTT 3.1.1 ו-5.0, גם מעל WebSockets). הוא לא יכול להחזיק system topics או partner topics.</p>
<p>אז Event Grid מתאים לתגובה על שינויים במשאבי Azure, ל-pipelines שמתחילים מהעלאה, לאירועים עסקיים שכמה שירותים רוצים, ל-webhooks של SaaS לתוך Azure, ול-pub/sub קליל למכשירים. הוא לא מתאים לזרמים בנפח גבוה שצריך לקרוא שוב (בשביל זה יש <a href="#/lesson/azure-event-hubs">Event Hubs</a>), וגם לא לפקודות שצריך לעבד לפי הסדר ופעם אחת בדיוק (בשביל זה יש <a href="#/lesson/azure-service-bus">Service Bus</a>). באופן כללי, אם אתה צריך סדר, חפש במקום אחר: Event Grid לא מבטיח אותו.</p>
<blockquote>💡 בחר Event Grid כשאתה רוצה "תגיד לכל מי שזה מעניין ש-X קרה" בלי שום תשתית. בחר Service Bus כשההודעה היא משימה, ואיבוד הסדר או קבלה כפולה עולים ביוקר. ההשוואה בין כל ארבעת השירותים נמצאת בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">משפחת ה-messaging של Azure</a>.</blockquote>
<p>storage account עמוס מפרסם הרבה events. איך מקבלים רק את התמונות?</p>`
      )
    },
    {
      h: t("Subscribing to exactly what you need", "להירשם בדיוק למה שצריך"),
      body: t(
`<p>A <strong>topic</strong> is where events are published. An <strong>event subscription</strong> on it says which events go where: the handler, the filter, the retry policy, the dead-letter destination and the schema. Each subscription gets its own copy, so one more consumer never disturbs the others.</p>
<p>The <strong>schema</strong> is the envelope around the event. There are two. The older one is the Event Grid schema (<code>id</code>, <code>topic</code>, <code>subject</code>, <code>eventType</code>, <code>eventTime</code>, <code>data</code>), and the other is the open standard <strong>CloudEvents 1.0</strong> (<code>id</code>, <code>source</code>, <code>subject</code>, <code>type</code>, <code>time</code>, <code>data</code>). A custom topic has an input schema, and each subscription can choose the one it receives. Namespace topics accept CloudEvents only. For new work prefer CloudEvents, because other brokers and clouds understand it.</p>
<p>The <strong>filter</strong> answers our question, and it sits on the subscription. You can filter by three things:</p>
<ul>
<li><strong>Event type</strong>, for example <code>includedEventTypes: ["Microsoft.Storage.BlobCreated"]</code>.</li>
<li><strong>Subject</strong>, with <code>subjectBeginsWith</code> and <code>subjectEndsWith</code>. For us that's <code>/blobServices/default/containers/uploads/</code> and <code>.jpg</code>. Design your own subjects as paths too (<code>/tenants/42/orders/1001</code>), so that subscribers can filter by prefix.</li>
<li><strong>Any other field</strong>, including <code>data.*</code>, with advanced filters: <code>NumberIn</code>, <code>NumberGreaterThan</code>, <code>NumberInRange</code>, <code>BoolEquals</code>, <code>StringIn</code>, <code>StringBeginsWith</code>, <code>StringContains</code>, their <code>Not</code> versions, <code>IsNullOrUndefined</code> and <code>IsNotNull</code>.</li>
</ul>
<p>When you combine them, several values in one filter mean OR, and several filters mean AND. String comparisons ignore case.</p>
<p>Before you design around it, check the limits, as of 2026. Look at the event size and at the retention:</p>
<table><tr><th>Limit</th><th>Basic (custom, system, partner topics, domains)</th><th>Standard (namespace topics)</th></tr>
<tr><td>Max event size</td><td>1 MB, counted in 64 KB chunks for limits and billing</td><td>1 MB</td></tr>
<tr><td>Publish rate</td><td>5,000 events or 5 MB per second per topic or domain</td><td>1,000 events or 1 MB per second per TU</td></tr>
<tr><td>Retention</td><td>1 day (only while retrying)</td><td>7 days</td></tr>
<tr><td>Subscriptions per topic</td><td>500</td><td>500</td></tr>
<tr><td>Quotas per Azure subscription and region</td><td>100 custom topics, 100 domains (100,000 topics each)</td><td>50 namespaces, up to 40 TUs each</td></tr>
<tr><td>Advanced filters</td><td>25 filters and 25 values per subscription, 512 characters per string</td><td>Same idea</td></tr>
<tr><td>Private endpoints</td><td>64 per topic, for publishing</td><td>Pull delivery works over private link</td></tr></table>
<p>Two rows shape most designs. An event is a notice and not a parcel, so send the address of the photo and not the photo. And in Basic the retention is one day, only while Event Grid is still trying to deliver. If you want history, you store it yourself.</p>
<p>We know the source, the filter and the limits. Let's connect them.</p>`,
`<p><strong>Topic</strong> הוא המקום שאליו מפרסמים events. <strong>Event subscription</strong> עליו קובע אילו events הולכים לאן: ה-handler, הפילטר, מדיניות ה-retry, יעד ה-dead-letter והסכמה. כל subscription מקבל עותק משלו, כך שעוד צרכן אף פעם לא מפריע לאחרים.</p>
<p>ה<strong>סכמה</strong> היא המעטפה שסביב ה-event. יש שתיים. הוותיקה היא הסכמה של Event Grid (<code>id</code>, <code>topic</code>, <code>subject</code>, <code>eventType</code>, <code>eventTime</code>, <code>data</code>), והשנייה היא התקן הפתוח <strong>CloudEvents 1.0</strong> (<code>id</code>, <code>source</code>, <code>subject</code>, <code>type</code>, <code>time</code>, <code>data</code>). ל-custom topic יש סכמת קלט, וכל subscription יכול לבחור איזו סכמה הוא מקבל. ה-topics של namespace מקבלים רק CloudEvents. בעבודה חדשה העדף CloudEvents, כי גם brokers ועננים אחרים מבינים אותו.</p>
<p>ה<strong>פילטר</strong> עונה על השאלה שלנו, והוא יושב על ה-subscription. אפשר לסנן לפי שלושה דברים:</p>
<ul>
<li><strong>סוג האירוע</strong>, למשל <code>includedEventTypes: ["Microsoft.Storage.BlobCreated"]</code>.</li>
<li><strong>Subject</strong>, עם <code>subjectBeginsWith</code> ו-<code>subjectEndsWith</code>. אצלנו אלה <code>/blobServices/default/containers/uploads/</code> ו-<code>.jpg</code>. בנה גם את ה-subjects שלך כנתיבים (<code>/tenants/42/orders/1001</code>), כדי שמנויים יוכלו לסנן לפי prefix.</li>
<li><strong>כל שדה אחר</strong>, כולל <code>data.*</code>, עם advanced filters: <code>NumberIn</code>, <code>NumberGreaterThan</code>, <code>NumberInRange</code>, <code>BoolEquals</code>, <code>StringIn</code>, <code>StringBeginsWith</code>, <code>StringContains</code>, הגרסאות שלהם עם <code>Not</code>, וגם <code>IsNullOrUndefined</code> ו-<code>IsNotNull</code>.</li>
</ul>
<p>כשמשלבים אותם, כמה ערכים בפילטר אחד הם OR, וכמה פילטרים הם AND. השוואות של מחרוזות לא רגישות לאותיות גדולות וקטנות.</p>
<p>לפני שמתכננים סביב זה, בדוק את המגבלות, נכון ל-2026. הסתכל על גודל ה-event ועל ה-retention:</p>
<table><tr><th>מגבלה</th><th>Basic (custom, system, partner topics ו-domains)</th><th>Standard (namespace topics)</th></tr>
<tr><td>גודל event מקסימלי</td><td>1 MB, נספר ביחידות של 64 KB למגבלות ולחיוב</td><td>1 MB</td></tr>
<tr><td>קצב פרסום</td><td>5,000 events או 5 MB בשנייה לכל topic או domain</td><td>1,000 events או 1 MB בשנייה לכל TU</td></tr>
<tr><td>Retention</td><td>יום אחד (רק בזמן ניסיונות חוזרים)</td><td>7 ימים</td></tr>
<tr><td>Subscriptions ל-topic</td><td>500</td><td>500</td></tr>
<tr><td>מכסות לכל Azure subscription ו-region</td><td>100 custom topics ו-100 domains (עם 100,000 topics כל אחד)</td><td>50 namespaces, עד 40 TUs כל אחד</td></tr>
<tr><td>Advanced filters</td><td>25 פילטרים ו-25 ערכים לכל subscription, ו-512 תווים למחרוזת</td><td>אותו רעיון</td></tr>
<tr><td>Private endpoints</td><td>64 לכל topic, לפרסום</td><td>Pull delivery עובד מעל private link</td></tr></table>
<p>שתי שורות מעצבות את רוב התכנונים. event הוא הודעה ולא חבילה, אז שלח את הכתובת של התמונה ולא את התמונה. וב-Basic ה-retention הוא יום אחד, ורק כל עוד Event Grid עדיין מנסה למסור. אם אתה רוצה היסטוריה, שמור אותה בעצמך.</p>
<p>המקור, הפילטר והמגבלות ידועים. עכשיו נחבר ביניהם.</p>`
      )
    },
    {
      h: t("Replacing the timer: from upload to thumbnail", "מחליפים את הטיימר: מהעלאה ל-thumbnail"),
      body: t(
`<p>This is the most common Event Grid setup in production: an image lands in <code>uploads/</code>, and a worker makes a thumbnail. We could push the event straight to the worker's webhook. A Storage queue in the middle is better, because it's durable and the workers pull at their own pace. Look for the filter, and for the last line:</p>
<pre>az eventgrid system-topic create -g rg-media -n st-uploads-events -l westeurope \\
  --topic-type Microsoft.Storage.StorageAccounts --source $ST_ID
az eventgrid system-topic event-subscription create -g rg-media \\
  --system-topic-name st-uploads-events -n thumbnails \\
  --endpoint-type storagequeue --endpoint $ST_ID/queueservices/default/queues/thumbnail-jobs \\
  --included-event-types Microsoft.Storage.BlobCreated \\
  --subject-begins-with /blobServices/default/containers/uploads/ --subject-ends-with .jpg \\
  --max-delivery-attempts 10 --event-ttl 1440 \\
  --deadletter-endpoint $ST_ID/blobServices/default/containers/eg-deadletter</pre>
<p>The first command turns the storage account into a source of events. The second subscribes to <code>BlobCreated</code> events of <code>.jpg</code> files under <code>uploads/</code> and sends them to the queue <code>thumbnail-jobs</code>. If 10 attempts within a day fail, the event goes to the container <code>eg-deadletter</code> instead of disappearing.</p>
<p>In Bicep, the topic's managed identity does both the delivery and the dead-lettering, so there are no keys. There is also one more filter here, at the end of the <code>filter</code> block:</p>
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
<p>That <code>data.api</code> filter keeps only finished uploads (<code>PutBlob</code>, <code>PutBlockList</code>) and drops the noise from copies and ADLS flushes. The comment on the last line matters too: without the two role assignments, the topic has an identity that isn't allowed to do anything.</p>
<p>What about events of your own? Publish them to a custom topic, with CloudEvents. In Python (<code>azure-eventgrid</code>) it takes one object:</p>
<pre>from azure.eventgrid import EventGridPublisherClient
from azure.core.messaging import CloudEvent
from azure.identity import DefaultAzureCredential

client = EventGridPublisherClient("https://evgt-orders.westeurope-1.eventgrid.azure.net/api/events",
                                  DefaultAzureCredential())          # role: EventGrid Data Sender
client.send(CloudEvent(source="/contoso/orders", type="Contoso.Orders.OrderPlaced",
                       subject="/tenants/42/orders/1001", data={"orderId": "1001", "total": 129.9}))</pre>
<p>Notice that <code>subject</code> is a path. Tomorrow someone can subscribe to all the orders of tenant 42 without any change in your code.</p>
<p>Not every consumer has a queue. If the handler is a webhook, it must first prove that it wants the traffic; otherwise anybody could aim Event Grid at a URL that isn't theirs. This is the <strong>validation handshake</strong>. Functions with the Event Grid trigger and Logic Apps do it for you. In your own endpoint it depends on the schema:</p>
<ul>
<li><strong>Event Grid schema:</strong> you get a POST with <code>Microsoft.EventGrid.SubscriptionValidationEvent</code> (header <code>aeg-event-type: SubscriptionValidation</code>). Return HTTP 200 with <code>{"validationResponse": "&lt;validationCode&gt;"}</code> within 30 seconds; 202 doesn't count. The alternative is to GET the <code>validationUrl</code> within 10 minutes (it uses port 553).</li>
<li><strong>CloudEvents schema:</strong> you get an HTTP <code>OPTIONS</code> with <code>WebHook-Request-Origin</code>. Answer with <code>WebHook-Allowed-Origin</code> set to that value (or <code>*</code>).</li>
</ul>
<p>Here are both, in Flask. After the handshake, look at what the second handler does with a real event:</p>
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
    return "", 200</pre>
<p>It checks if it has already seen this <code>id</code>, puts the work in a queue, and answers at once. Those two habits aren't decoration. We'll soon see what happens without them.</p>
<p>First, though: we've just opened an endpoint. Who else can send to it?</p>`,
`<p>זה ה-setup הנפוץ ביותר של Event Grid ב-production: תמונה נוחתת ב-<code>uploads/</code>, ו-worker מכין thumbnail. אפשר לדחוף את ה-event ישר ל-webhook של ה-worker. תור של Storage באמצע עדיף, כי הוא עמיד וה-workers מושכים ממנו בקצב שלהם. חפש את הפילטר, ואת השורה האחרונה:</p>
<pre>az eventgrid system-topic create -g rg-media -n st-uploads-events -l westeurope \\
  --topic-type Microsoft.Storage.StorageAccounts --source $ST_ID
az eventgrid system-topic event-subscription create -g rg-media \\
  --system-topic-name st-uploads-events -n thumbnails \\
  --endpoint-type storagequeue --endpoint $ST_ID/queueservices/default/queues/thumbnail-jobs \\
  --included-event-types Microsoft.Storage.BlobCreated \\
  --subject-begins-with /blobServices/default/containers/uploads/ --subject-ends-with .jpg \\
  --max-delivery-attempts 10 --event-ttl 1440 \\
  --deadletter-endpoint $ST_ID/blobServices/default/containers/eg-deadletter</pre>
<p>הפקודה הראשונה הופכת את ה-storage account למקור של events. השנייה נרשמת לאירועי <code>BlobCreated</code> של קובצי <code>.jpg</code> תחת <code>uploads/</code>, ושולחת אותם לתור <code>thumbnail-jobs</code>. אם 10 ניסיונות במשך יום נכשלים, ה-event הולך ל-container בשם <code>eg-deadletter</code> במקום להיעלם.</p>
<p>ב-Bicep, ה-managed identity של ה-topic עושה גם את המסירה וגם את ה-dead-lettering, ולכן אין מפתחות. יש כאן גם פילטר נוסף, בסוף הבלוק של <code>filter</code>:</p>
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
<p>הפילטר הזה על <code>data.api</code> משאיר רק העלאות שהסתיימו (<code>PutBlob</code> ו-<code>PutBlockList</code>), וזורק את הרעש של העתקות ושל flush ב-ADLS. גם ההערה בשורה האחרונה חשובה: בלי שתי הקצאות התפקיד, ל-topic יש זהות שלא מותר לה לעשות כלום.</p>
<p>ומה עם events משלך? פרסם אותם ל-custom topic, עם CloudEvents. ב-Python (עם <code>azure-eventgrid</code>) זה אובייקט אחד:</p>
<pre>from azure.eventgrid import EventGridPublisherClient
from azure.core.messaging import CloudEvent
from azure.identity import DefaultAzureCredential

client = EventGridPublisherClient("https://evgt-orders.westeurope-1.eventgrid.azure.net/api/events",
                                  DefaultAzureCredential())          # role: EventGrid Data Sender
client.send(CloudEvent(source="/contoso/orders", type="Contoso.Orders.OrderPlaced",
                       subject="/tenants/42/orders/1001", data={"orderId": "1001", "total": 129.9}))</pre>
<p>שים לב שה-<code>subject</code> הוא נתיב. מחר מישהו יכול להירשם לכל ההזמנות של tenant 42 בלי שום שינוי בקוד שלך.</p>
<p>לא לכל צרכן יש תור. אם ה-handler הוא webhook, הוא חייב קודם להוכיח שהוא רוצה את התנועה, אחרת כל אחד יכול לכוון את Event Grid ל-URL שלא שייך לו. זו <strong>לחיצת היד של האימות</strong>. Functions עם Event Grid trigger ו-Logic Apps עושים אותה בשבילך. ב-endpoint שלך זה תלוי בסכמה:</p>
<ul>
<li><strong>בסכמה של Event Grid:</strong> אתה מקבל POST עם <code>Microsoft.EventGrid.SubscriptionValidationEvent</code> (ועם header בשם <code>aeg-event-type: SubscriptionValidation</code>). החזר HTTP 200 עם <code>{"validationResponse": "&lt;validationCode&gt;"}</code> בתוך 30 שניות; 202 לא נחשב. החלופה היא לשלוח GET ל-<code>validationUrl</code> בתוך 10 דקות (הוא משתמש בפורט 553).</li>
<li><strong>בסכמת CloudEvents:</strong> אתה מקבל בקשת HTTP מסוג <code>OPTIONS</code> עם <code>WebHook-Request-Origin</code>. ענה עם <code>WebHook-Allowed-Origin</code> שמכיל את אותו ערך (או <code>*</code>).</li>
</ul>
<p>הנה שתיהן, ב-Flask. אחרי לחיצת היד, הסתכל מה ה-handler השני עושה עם event אמיתי:</p>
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
    return "", 200</pre>
<p>הוא בודק אם כבר ראה את ה-<code>id</code> הזה, שם את העבודה בתור, ועונה מיד. שני ההרגלים האלה הם לא קישוט. עוד מעט נראה מה קורה בלעדיהם.</p>
<p>אבל קודם: הרגע פתחנו endpoint. מי עוד יכול לשלוח אליו?</p>`
      )
    },
    {
      h: t("Trust in both directions", "אמון בשני הכיוונים"),
      body: t(
`<p>There are two connections to protect: from the publisher to the topic, and from the topic to the handler.</p>
<p>To <strong>publish</strong>, use Entra ID with the <code>EventGrid Data Sender</code> role on the topic, and then set <code>disableLocalAuth: true</code> so that topic access keys and SAS tokens stop working. A topic key inside a front-end or a mobile app lets anyone publish fake events. On the network side, custom topics and domains support private endpoints (up to 64 per topic), and you can disable public access or set IP firewall rules (128 per topic).</p>
<p>To <strong>deliver to Azure services</strong>, give the topic a managed identity. Grant it the data role on the destination (Service Bus Data Sender, Event Hubs Data Sender, Storage Queue Data Message Sender) and use <code>deliveryWithResourceIdentity</code>, as in our Bicep. If the destination has a firewall, this still works, as long as "allow trusted Microsoft services" is on.</p>
<p>To <strong>deliver to a webhook</strong> is harder, because push comes from Event Grid's public IPs, so the webhook must be reachable from the internet. The handshake proves only that the endpoint agreed, not who is calling. So protect it with Entra authentication (Event Grid gets a token for your app registration), check the <code>aeg-subscription-name</code> header, and approve handshakes only for subscriptions that you created.</p>
<p>And if the consumer must stay private? Then push isn't for it. Use pull delivery on a namespace over private link, or push to a queue that the consumer reads privately.</p>
<p>The <strong>MQTT broker</strong> has its own rules. Clients authenticate with X.509 certificates, Entra ID, OAuth 2.0 JWTs or a custom webhook, and topic spaces with permission bindings decide who may publish or subscribe where.</p>
<blockquote>⚠️ Classic misconfigurations: no dead-letter destination, so failed events silently vanish after 24 hours. A subject filter without the trailing slash, so <code>/containers/uploads</code> also matches <code>uploads-archive</code>. A Function that writes its output into the same container that triggers it, creating an infinite event loop.</blockquote>
<p>The third one is waiting for our thumbnails, so write them to a different container. The first one deserves a closer look.</p>`,
`<p>יש שני חיבורים להגן עליהם: מהמפרסם ל-topic, ומה-topic ל-handler.</p>
<p>כדי <strong>לפרסם</strong>, השתמש ב-Entra ID עם התפקיד <code>EventGrid Data Sender</code> על ה-topic, ואז הגדר <code>disableLocalAuth: true</code> כדי שמפתחות ה-topic ו-SAS tokens יפסיקו לעבוד. מפתח של topic בתוך frontend או אפליקציית מובייל מאפשר לכל אחד לפרסם events מזויפים. בצד הרשת, custom topics ו-domains תומכים ב-private endpoints (עד 64 לכל topic), ואפשר לכבות את הגישה הציבורית או להגדיר חוקי IP firewall (עד 128 לכל topic).</p>
<p>כדי <strong>למסור לשירותי Azure</strong>, תן ל-topic זהות מסוג managed identity. הקצה לה את תפקיד הדאטה על היעד (Service Bus Data Sender, Event Hubs Data Sender, Storage Queue Data Message Sender), והשתמש ב-<code>deliveryWithResourceIdentity</code>, כמו ב-Bicep שלנו. אם יש ליעד firewall זה עדיין עובד, כל עוד מסומן בו "allow trusted Microsoft services".</p>
<p><strong>למסור ל-webhook</strong> קשה יותר, כי ה-push מגיע מכתובות IP ציבוריות של Event Grid, ולכן ה-webhook חייב להיות נגיש מהאינטרנט. לחיצת היד מוכיחה רק שה-endpoint הסכים, ולא מי קורא לו. לכן הגן עליו עם אימות Entra (Event Grid מקבל token בשביל ה-app registration שלך), בדוק את ה-header בשם <code>aeg-subscription-name</code>, ואשר לחיצות יד רק ל-subscriptions שאתה יצרת.</p>
<p>ואם הצרכן חייב להישאר פרטי? אז push הוא לא בשבילו. השתמש ב-pull delivery על namespace מעל private link, או דחוף לתור שהצרכן קורא ממנו באופן פרטי.</p>
<p>ל-<strong>MQTT broker</strong> יש חוקים משלו. ה-clients מזדהים עם תעודות X.509, עם Entra ID, עם OAuth 2.0 JWT או עם webhook מותאם, ו-topic spaces יחד עם permission bindings קובעים מי רשאי לפרסם או להירשם לאן.</p>
<blockquote>⚠️ טעויות הגדרה קלאסיות: אין יעד dead-letter, ולכן events שנכשלו נעלמים בשקט אחרי 24 שעות. פילטר subject בלי slash בסוף, ואז <code>/containers/uploads</code> תופס גם את <code>uploads-archive</code>. Function שכותבת את הפלט שלה לאותו container שמפעיל אותה, וכך נוצרת לולאת events אינסופית.</blockquote>
<p>הטעות השלישית מחכה ל-thumbnails שלנו, אז כתוב אותם ל-container אחר. הראשונה מצדיקה מבט קרוב יותר.</p>`
      )
    },
    {
      h: t("What if nobody answers?", "מה אם אף אחד לא עונה?"),
      body: t(
`<p>Push delivery in the Basic tier is at-least-once, with <em>no ordering guarantee</em>. By default each request carries one event. (Batching is optional, up to 5,000 events or 1,024 KB, and a batch succeeds or fails as a whole.) Only HTTP 200-204 counts as success, and Event Grid waits 30 seconds for it.</p>
<p>If the answer doesn't come, it tries again after 10 s, 30 s, 1 min, 5 min, 10 min, 30 min, 1 h, 3 h, 6 h, and then every 12 h, with jitter. It stops at <strong>30 attempts or 1,440 minutes (24 h)</strong>, whichever comes first, unless you set other values. Some errors aren't retried at all, because trying again won't help: 400 and 413, plus 401 and 403 for webhooks. An endpoint that keeps failing gets "delayed delivery", where Event Grid holds back the retries <em>and</em> new events for it, sometimes for hours.</p>
<p>What happens after the last attempt is up to you. <strong>Dead-lettering is off by default</strong>, and then the event is simply gone. With a Blob container configured, it lands there about 5 minutes after the last attempt, with <code>deadLetterReason</code> and <code>lastDeliveryOutcome</code>. (If the container itself is unreachable for 4 hours, the event is dropped.) Subscribe to <code>BlobCreated</code> on that container, and you get an alert and a chance to replay.</p>
<p>Now you can see why the handler checked the <code>id</code>. Say your code made the thumbnail but answered after 31 seconds. Event Grid saw a failure and sends the event again. Duplicates also come after failovers. So <strong>handlers must be idempotent</strong>: deduplicate on the event <code>id</code> or on a business key, in a store with a TTL, and make side effects safe to repeat. See <a href="#/lesson/pr-idempotency">Idempotency</a>.</p>
<p><strong>Pull delivery</strong> in namespaces feels more like a queue. A receive call waits up to 60 seconds for events and returns lock tokens. Then you <code>acknowledge</code> (done), <code>release</code> (retry later, optionally with a delay), <code>reject</code> (to dead-letter), or renew the lock. Events wait for up to 7 days.</p>
<p>What if the whole region has a problem? Resources are zone-redundant automatically in regions with zones. Custom topics, domains and system topics also get geo-DR to the paired region, but only of <em>metadata</em>, and events in flight aren't replicated. It's best-effort and Microsoft decides when to fail over, so expect an hour or more. Namespaces have no geo-DR. For real multi-region, run topics in two regions and fail over on the client side.</p>
<p>Finally, the <strong>cost</strong>. Basic bills per operation, and every 64 KB chunk counts, so an event of 130 KB is 3 operations. Publishes and delivery attempts both count, which means that a broken endpoint with 30 retries multiplies the bill. Standard bills per throughput unit.</p>
<p>Alert on <code>DeadLetteredCount</code>, <code>DroppedEventCount</code>, <code>DeliveryAttemptFailCount</code>, <code>PublishFailCount</code> and <code>DestinationProcessingDurationInMs</code>. Add one that looks strange, <code>MatchedEventCount</code> falling to 0. It means that events arrive and nobody matches them, usually because somebody broke a filter.</p>
<p>Other clouds have routers too, and one of them does remember.</p>`,
`<p>מסירת push בשכבת Basic היא at-least-once, <em>בלי הבטחת סדר</em>. כברירת מחדל כל בקשה נושאת event אחד. (batching הוא אופציונלי, עד 5,000 events או 1,024 KB, וכל ה-batch מצליח או נכשל ביחד.) רק HTTP 200 עד 204 נחשב הצלחה, ו-Event Grid מחכה לו 30 שניות.</p>
<p>אם התשובה לא מגיעה, הוא מנסה שוב אחרי 10 שניות, 30 שניות, דקה, 5 דקות, 10 דקות, 30 דקות, שעה, 3 שעות, 6 שעות, ואז כל 12 שעות, עם jitter. הוא עוצר אחרי <strong>30 ניסיונות או 1,440 דקות (24 שעות)</strong>, מה שמגיע קודם, אלא אם הגדרת ערכים אחרים. על חלק מהשגיאות הוא לא מנסה שוב בכלל, כי זה לא יעזור: 400 ו-413, וב-webhooks גם 401 ו-403. endpoint שממשיך להיכשל מקבל "delayed delivery", שבו Event Grid מעכב בשבילו גם את ה-retries <em>וגם</em> events חדשים, לפעמים לשעות.</p>
<p>מה קורה אחרי הניסיון האחרון תלוי בך. <strong>Dead-lettering כבוי כברירת מחדל</strong>, ואז ה-event פשוט נעלם. אם הגדרת container של Blob, הוא נוחת שם בערך 5 דקות אחרי הניסיון האחרון, עם <code>deadLetterReason</code> ו-<code>lastDeliveryOutcome</code>. (אם ה-container עצמו לא נגיש במשך 4 שעות, ה-event נזרק.) הירשם ל-<code>BlobCreated</code> על ה-container הזה, ותקבל התראה והזדמנות לעשות replay.</p>
<p>עכשיו ברור למה ה-handler בדק את ה-<code>id</code>. נניח שהקוד שלך הכין את ה-thumbnail אבל ענה אחרי 31 שניות. Event Grid ראה כישלון, ושולח את ה-event שוב. כפילויות מגיעות גם אחרי failovers. לכן <strong>handlers חייבים להיות idempotent</strong>: עשה dedupe לפי ה-<code>id</code> של ה-event או לפי מפתח עסקי, במאגר עם TTL, וודא שבטוח לחזור על תופעות הלוואי. ראה <a href="#/lesson/pr-idempotency">Idempotency</a>.</p>
<p><strong>Pull delivery</strong> ב-namespaces מרגיש יותר כמו תור. קריאת receive מחכה עד 60 שניות ל-events ומחזירה lock tokens. אחר כך עושים <code>acknowledge</code> (סיימתי), <code>release</code> (נסה שוב אחר כך, אפשר עם השהיה), <code>reject</code> (ל-dead-letter), או מחדשים את הנעילה. ה-events מחכים עד 7 ימים.</p>
<p>ומה אם יש בעיה ב-region כולו? המשאבים הם zone-redundant אוטומטית ב-regions שיש בהם zones. ל-custom topics, ל-domains ול-system topics יש גם geo-DR ל-region המזווג, אבל רק של <em>metadata</em>, ו-events שבדרך לא משוכפלים. זה best-effort ו-Microsoft מחליטה מתי לעשות failover, אז צפה לשעה ויותר. ל-namespaces אין geo-DR. בשביל multi-region אמיתי, הרץ topics בשני regions ועשה failover בצד ה-client.</p>
<p>ולבסוף <strong>העלות</strong>. ב-Basic משלמים לפי operation, וכל יחידה של 64 KB נספרת, כך ש-event של 130 KB הוא 3 operations. גם פרסומים וגם ניסיונות מסירה נספרים, ולכן endpoint שבור עם 30 retries מכפיל את החשבון. ב-Standard משלמים לפי throughput unit.</p>
<p>הגדר התראות על <code>DeadLetteredCount</code>, על <code>DroppedEventCount</code>, על <code>DeliveryAttemptFailCount</code>, על <code>PublishFailCount</code> ועל <code>DestinationProcessingDurationInMs</code>. הוסף אחת שנראית מוזרה, ירידה של <code>MatchedEventCount</code> ל-0. היא אומרת ש-events מגיעים ואף subscription לא מתאים להם, בדרך כלל כי מישהו שבר פילטר.</p>
<p>גם בעננים האחרים יש נתבים, ואחד מהם דווקא זוכר.</p>`
      )
    },
    {
      h: t("The same idea in AWS and GCP", "אותו רעיון ב-AWS וב-GCP"),
      body: t(
`<p>The closest relative is EventBridge, in the first row. Notice the words in bold, because they are the biggest difference:</p>
<table><tr><th>Cloud</th><th>Service</th><th>Key difference from Event Grid</th></tr>
<tr><td>AWS</td><td>EventBridge</td><td>Event buses with rules that match JSON patterns; has <strong>archive and replay</strong>, a schema registry, API destinations and Pipes. Event Grid Basic keeps nothing after delivery.</td></tr>
<tr><td>AWS</td><td>SNS</td><td>Simple push fan-out with filter policies; usually paired with SQS for durability, like Event Grid to a Storage queue.</td></tr>
<tr><td>AWS</td><td>IoT Core</td><td>The MQTT broker equivalent, with device shadows that the Event Grid MQTT broker doesn't have.</td></tr>
<tr><td>GCP</td><td>Eventarc</td><td>CloudEvents-native routing of Google service and Audit Log events to Cloud Run, Functions and Workflows, carried over Pub/Sub.</td></tr>
<tr><td>GCP</td><td>Pub/Sub push subscriptions</td><td>Push to HTTPS endpoints with retained messages and replay; closer to Event Grid namespaces with retention.</td></tr></table>
<p>If you move <strong>from EventBridge</strong>, rules become event subscriptions with filters. There is no archive and no replay, so route a copy to Event Hubs or Blob if you relied on them. The common pair of <strong>SNS + SQS</strong> becomes Event Grid pushing into a Storage or Service Bus queue, which is exactly what we built. The overview of all the clouds is in <a href="#/lesson/cloud-event-services">Cloud Eventing Services</a>.</p>
<p>And our photos? The timer is gone. Storage announces each upload, a filter picks the <code>.jpg</code> files, the event waits in a queue until a worker is free, and the thumbnail goes to another container. The number of photos in the container no longer matters, because nobody lists it.</p>
<blockquote>💡 What to remember: Event Grid routes and forgets. Filter on the subscription, always configure a dead-letter container, answer within 30 seconds, and assume that every event may arrive twice and out of order.</blockquote>
<p>If your messages are jobs that must not be lost or done twice, continue with <a href="#/lesson/azure-service-bus">Azure Service Bus</a>. To see a whole pipeline of this kind from end to end, read <a href="#/lesson/flow-event-pipeline">the event pipeline flow</a>.</p>`,
`<p>הקרוב ביותר הוא EventBridge, בשורה הראשונה. שים לב למילים המודגשות, כי הן ההבדל הגדול ביותר:</p>
<table><tr><th>ענן</th><th>שירות</th><th>ההבדל המרכזי מ-Event Grid</th></tr>
<tr><td>AWS</td><td>EventBridge</td><td>Event buses עם rules שמתאימים תבניות JSON. יש לו <strong>archive ו-replay</strong>, schema registry, API destinations ו-Pipes. Event Grid Basic לא שומר כלום אחרי המסירה.</td></tr>
<tr><td>AWS</td><td>SNS</td><td>פיזור push פשוט עם filter policies. בדרך כלל מצמידים לו SQS בשביל עמידות, כמו Event Grid לתור של Storage.</td></tr>
<tr><td>AWS</td><td>IoT Core</td><td>המקביל ל-MQTT broker, עם device shadows שאין ב-MQTT broker של Event Grid.</td></tr>
<tr><td>GCP</td><td>Eventarc</td><td>ניתוב שבנוי על CloudEvents, של אירועי שירותי Google ו-Audit Logs אל Cloud Run, Functions ו-Workflows, מעל Pub/Sub.</td></tr>
<tr><td>GCP</td><td>Pub/Sub push subscriptions</td><td>Push ל-endpoints של HTTPS עם הודעות שנשמרות ואפשרות replay. קרוב יותר ל-namespaces של Event Grid עם retention.</td></tr></table>
<p>אם אתה עובר <strong>מ-EventBridge</strong>, ה-rules הופכים ל-event subscriptions עם פילטרים. אין archive ואין replay, אז אם הסתמכת עליהם, נתב עותק ל-Event Hubs או ל-Blob. הצמד הנפוץ <strong>SNS עם SQS</strong> הופך ל-Event Grid שדוחף לתור של Storage או של Service Bus, וזה בדיוק מה שבנינו. הסקירה של כל העננים נמצאת בשיעור <a href="#/lesson/cloud-event-services">שירותי Eventing בענן</a>.</p>
<p>ומה עם התמונות שלנו? הטיימר איננו. Storage מכריז על כל העלאה, פילטר בוחר את קובצי ה-<code>.jpg</code>, ה-event מחכה בתור עד ש-worker מתפנה, וה-thumbnail הולך ל-container אחר. מספר התמונות ב-container כבר לא משנה, כי אף אחד לא עובר על הרשימה.</p>
<blockquote>💡 מה לזכור: Event Grid מנתב ושוכח. סנן ב-subscription, הגדר תמיד container ל-dead-letter, ענה בתוך 30 שניות, והנח שכל event יכול להגיע פעמיים ולא לפי הסדר.</blockquote>
<p>אם ההודעות שלך הן משימות שאסור לאבד או לבצע פעמיים, המשך אל <a href="#/lesson/azure-service-bus">Azure Service Bus</a>. כדי לראות pipeline שלם כזה מקצה לקצה, קרא את <a href="#/lesson/flow-event-pipeline">ה-flow של event pipeline</a>.</p>`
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
  intro: {
    en: `<p>A customer calls: she bought one pair of shoes and paid for two. You look at the logs. The orders service called the payments service over HTTP, the answer was slow, the call timed out, and the code did what good code does: it tried again. Both calls had worked. The week before, payments was down for ten minutes, and the orders of those ten minutes weren't charged at all.</p>
<p>Both bugs have one cause: a job that costs money was sent as a phone call, and somebody had to be on the line. It should have been a registered letter. In this lesson we'll put a broker, Azure Service Bus, between the two services. We'll see how a message is signed for, what happens when the worker crashes in the middle, how the second copy is dropped, and where messages go when nobody can handle them.</p>`,
    he: `<p>לקוחה מתקשרת: היא קנתה זוג נעליים אחד ושילמה על שניים. אתה מסתכל בלוגים. שירות ההזמנות קרא לשירות התשלומים ב-HTTP, התשובה הייתה איטית, הקריאה הגיעה ל-timeout, והקוד עשה מה שקוד טוב עושה: ניסה שוב. שתי הקריאות הצליחו. שבוע קודם שירות התשלומים היה למטה עשר דקות, וההזמנות של עשר הדקות האלה לא חויבו בכלל.</p>
<p>לשני הבאגים סיבה אחת: משימה שעולה כסף נשלחה כמו שיחת טלפון, ומישהו היה חייב להיות על הקו. היא הייתה צריכה להיות מכתב רשום. בשיעור הזה נשים broker, Azure Service Bus, בין שני השירותים. נראה איך חותמים על הודעה, מה קורה כשה-worker קורס באמצע, איך העותק השני נזרק, ולאן הולכות הודעות שאף אחד לא מצליח לטפל בהן.</p>`
  },
  analogy: t(
    "Service Bus is a registered-mail office. Each parcel (message) is signed out to exactly one courier, who has a minute to deliver it or come back and extend. If the courier vanishes, the parcel returns to the shelf and someone else takes it, and after ten failed rounds it goes to the 'undeliverable' room (the dead-letter queue) instead of looping forever. Parcels for the same customer can be bundled under one customer number (a session) so one courier delivers them in order. The office stamps every tracking number, so a parcel sent twice by mistake is quietly shredded (duplicate detection). You can hand in a parcel today marked 'deliver Monday 9:00' (scheduled).",
    "Service Bus הוא סניף דואר רשום. כל חבילה (הודעה) נמסרת בחתימה לשליח אחד בדיוק, ויש לו דקה למסור אותה או לחזור ולבקש הארכה. אם השליח נעלם, החבילה חוזרת למדף ומישהו אחר לוקח אותה, ואחרי עשרה סבבים כושלים היא הולכת לחדר \"לא ניתן למסירה\" (ה-dead-letter queue) במקום להסתובב לנצח. חבילות של אותו לקוח אפשר לאגד תחת מספר לקוח אחד (session), כדי ששליח אחד ימסור אותן לפי הסדר. הסניף מחתים כל מספר מעקב, כך שחבילה שנשלחה פעמיים בטעות נגרסת בשקט (duplicate detection). ואפשר למסור היום חבילה עם הוראה \"למסור ביום שני ב-9:00\" (scheduled)."
  ),
  sections: [
    {
      h: t("Registered mail for work", "דואר רשום בשביל עבודה"),
      body: t(
`<p>Service Bus is a <strong>broker for work and business messages</strong>. Each message is a job or a command, such as "charge order 1001" or "provision tenant 42". It must be handled once and carefully, with retries, a way to deal with poison messages (those that fail every time), and often in order.</p>
<p>There are two ways to hand out the work:</p>
<ul>
<li>With a <strong>queue</strong>, each message goes to one of many competing receivers. This spreads work between workers and absorbs peaks. "Charge the order" belongs here.</li>
<li>With a <strong>topic and subscriptions</strong>, each subscription is a queue of its own, and it gets a copy of every message that matches its filter. "Order placed" can go to billing, shipping and fraud, each with its own pace, retries and dead-letter queue.</li>
</ul>
<p>Both already solve the second bug. If payments is down for ten minutes, the messages wait for it.</p>
<p>Not every message needs this much care. A stream of high volume that several readers replay belongs in <a href="#/lesson/azure-event-hubs">Event Hubs</a>. A light "X happened" notice from an Azure service is <a href="#/lesson/azure-event-grid">Event Grid</a>, which can also push straight into a Service Bus queue. For a simple background queue with no ordering, sessions, topics or transactions, Storage Queues are nearly free (64 KB messages, part of a Storage account).</p>
<blockquote>💡 Pick Service Bus when losing, duplicating or reordering a message costs real money. Pick Event Hubs when you need throughput and replay more than care for each message. The family is compared in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">Azure's Messaging Family</a>, and the general theory is in <a href="#/lesson/arch-queues">Queues</a> and <a href="#/lesson/pr-queue-kinds">Kinds of Queues</a>.</blockquote>
<p>Now, what exactly happens between the moment a worker takes a message and the moment it's gone?</p>`,
`<p>Service Bus הוא <strong>broker לעבודה ולהודעות עסקיות</strong>. כל הודעה היא משימה או פקודה, למשל "תחייב את הזמנה 1001" או "תקים את tenant 42". צריך לטפל בה פעם אחת ובזהירות, עם retries, עם דרך להתמודד עם poison messages (הודעות שנכשלות בכל פעם), ולעתים קרובות גם לפי הסדר.</p>
<p>יש שתי דרכים לחלק את העבודה:</p>
<ul>
<li>ב-<strong>queue</strong>, כל הודעה הולכת לאחד מתוך הרבה צרכנים מתחרים. כך העבודה מתחלקת בין workers ושיאי עומס נספגים. "תחייב את ההזמנה" שייך לכאן.</li>
<li>ב-<strong>topic עם subscriptions</strong>, כל subscription הוא תור משלו, ומקבל עותק של כל הודעה שעוברת את הפילטר שלו. "בוצעה הזמנה" יכול ללכת לחיוב, למשלוחים ולמניעת הונאות, כל אחד בקצב שלו, עם retries ועם dead-letter queue משלו.</li>
</ul>
<p>שתי הדרכים כבר פותרות את הבאג השני. אם שירות התשלומים למטה עשר דקות, ההודעות מחכות לו.</p>
<p>לא כל הודעה צריכה טיפול זהיר כזה. זרם בנפח גבוה שכמה קוראים קוראים שוב שייך ל-<a href="#/lesson/azure-event-hubs">Event Hubs</a>. הודעה קלה של "X קרה" משירות Azure היא <a href="#/lesson/azure-event-grid">Event Grid</a>, שיכול גם לדחוף ישר לתור של Service Bus. ולתור פשוט של עבודות ברקע, בלי סדר, sessions, topics או טרנזקציות, Storage Queues הם כמעט בחינם (הודעות עד 64 KB, חלק מ-Storage account).</p>
<blockquote>💡 בחר Service Bus כשאיבוד, שכפול או שינוי סדר של הודעה עולים כסף אמיתי. בחר Event Hubs כשאתה צריך throughput ו-replay יותר מאשר טיפול זהיר בכל הודעה. ההשוואה בין בני המשפחה נמצאת בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">משפחת ה-messaging של Azure</a>, והתאוריה הכללית בשיעורים <a href="#/lesson/arch-queues">Queues</a> ו-<a href="#/lesson/pr-queue-kinds">סוגי תורים</a>.</blockquote>
<p>אז מה בדיוק קורה בין הרגע ש-worker לוקח הודעה לרגע שהיא נעלמת?</p>`
      )
    },
    {
      h: t("The life of one message: lock, settle, or come back", "החיים של הודעה אחת: לנעול, לסגור, או לחזור"),
      body: t(
`<p>There are two ways to receive. In <em>receive-and-delete</em> the message is removed as soon as it's sent to you, so if you crash it's lost. That's fine only for data of low value. In <em>peek-lock</em> the message stays in the broker, hidden under a lock while you work, and you say how it ended. This is called settling, and there are four answers:</p>
<ul>
<li><code>complete</code>: done, delete it.</li>
<li><code>abandon</code>: release the lock now, so it can be tried again.</li>
<li><code>defer</code>: set it aside; I'll fetch it later by its sequence number.</li>
<li><code>dead-letter</code>: I give up, and here is the reason.</li>
</ul>
<p>And if the worker crashes and says nothing? The <strong>lock duration</strong> answers that. It's 1 minute by default and 5 minutes at most. When it expires, the message reappears for another worker and its <code>DeliveryCount</code> goes up. If your work takes longer, renew the lock; the SDKs have an auto lock renewer that does it in the background. (A lock lost to a dropped connection doesn't raise the count.)</p>
<p>A message that fails every time can't go around forever. After <strong>MaxDeliveryCount</strong> (default 10) it moves to the <strong>dead-letter queue</strong> (DLQ) of the entity, <code>orders/$deadletterqueue</code>, with the reason <code>MaxDeliveryCountExceeded</code>. Expired messages go there too (<code>TTLExpiredException</code>), if you enable dead-lettering on expiration. The DLQ has no TTL and no cleanup of its own, so somebody has to drain it.</p>
<p>Two more features are the reason many teams choose Service Bus. The first is <strong>sessions</strong>, for order. Set a <code>SessionId</code>, such as a customer or an order ID, on a session-enabled queue or subscription. One receiver at a time holds the lock of a session and gets its messages in FIFO order, while other receivers work on other sessions. So you have order for each customer and parallel work across customers. Each session can also keep a small state blob, for the progress of a workflow.</p>
<p>The second is <strong>duplicate detection</strong>, and it's what our customer needed. Service Bus remembers every <code>MessageId</code> for a window of time (10 minutes by default, from 20 seconds to 7 days) and silently drops repeats, so a sender can safely retry after a timeout. It works only if the retry carries the <em>same</em> ID. Use a business ID (<code>order-1001-charge</code>), not a new random GUID on every attempt.</p>
<p>Which of all this you get depends on the tier. Go over the first four rows, and then look at private endpoints:</p>
<table><tr><th>As of 2026</th><th>Basic</th><th>Standard</th><th>Premium</th></tr>
<tr><td>Entities</td><td>Queues only</td><td>Queues and topics</td><td>Queues and topics</td></tr>
<tr><td>Sessions, transactions, duplicate detection, auto-forward</td><td>No</td><td>Yes</td><td>Yes</td></tr>
<tr><td>Capacity</td><td>Shared</td><td>Shared, credit-based throttling around 1,000 ops/s</td><td>1, 2, 4, 8 or 16 messaging units (isolated CPU and memory)</td></tr>
<tr><td>Max message</td><td>256 KB</td><td>256 KB</td><td>1 MB by default, up to 100 MB per entity over AMQP (1 MB over HTTP and per batch)</td></tr>
<tr><td>Queue or topic size</td><td>1-5 GB (80 GB partitioned)</td><td>1-5 GB (80 GB partitioned)</td><td>80 GB; 1 TB per MU per namespace</td></tr>
<tr><td>Private endpoints, CMK, JMS 2.0</td><td>No</td><td>No</td><td>Yes</td></tr>
<tr><td>Geo-DR and geo-replication</td><td>No</td><td>No</td><td>Yes</td></tr>
<tr><td>Billing</td><td colspan="2">Per operation (+ base charge on Standard)</td><td>Per MU-hour</td></tr></table>
<p>Basic has neither topics nor sessions, so for business messages the choice is between Standard and Premium. If you need private networking or recovery in another region, only Premium has them.</p>
<p>We'll take Premium, a queue with sessions and duplicate detection, and see it in code.</p>`,
`<p>יש שתי דרכים לקבל הודעה. ב-<em>receive-and-delete</em> היא נמחקת ברגע שהיא נשלחת אליך, ולכן אם אתה קורס היא אבודה. זה בסדר רק לדאטה בעל ערך נמוך. ב-<em>peek-lock</em> ההודעה נשארת ב-broker, מוסתרת תחת נעילה בזמן שאתה עובד, ואתה אומר איך זה נגמר. לזה קוראים settlement, ויש ארבע תשובות:</p>
<ul>
<li><code>complete</code>: סיימתי, תמחק.</li>
<li><code>abandon</code>: תשחרר את הנעילה עכשיו, כדי שאפשר יהיה לנסות שוב.</li>
<li><code>defer</code>: תשים בצד, ואשלוף אותה אחר כך לפי ה-sequence number שלה.</li>
<li><code>dead-letter</code>: אני מוותר, וזאת הסיבה.</li>
</ul>
<p>ואם ה-worker קורס ולא אומר כלום? על זה עונה <strong>משך הנעילה</strong>. הוא דקה כברירת מחדל ו-5 דקות לכל היותר. כשהנעילה פגה, ההודעה מופיעה שוב בשביל worker אחר, וה-<code>DeliveryCount</code> שלה עולה. אם העבודה שלך לוקחת יותר, חדש את הנעילה; ב-SDKs יש auto lock renewer שעושה את זה ברקע. (נעילה שאבדה בגלל חיבור שנפל לא מעלה את המונה.)</p>
<p>הודעה שנכשלת בכל פעם לא יכולה להסתובב לנצח. אחרי <strong>MaxDeliveryCount</strong> (ברירת מחדל 10) היא עוברת ל-<strong>dead-letter queue</strong> (DLQ) של הישות, <code>orders/$deadletterqueue</code>, עם הסיבה <code>MaxDeliveryCountExceeded</code>. גם הודעות שפג תוקפן מגיעות לשם (<code>TTLExpiredException</code>), אם הפעלת dead-lettering on expiration. ל-DLQ אין TTL ואין ניקוי משלו, ולכן מישהו צריך לרוקן אותו.</p>
<p>עוד שתי יכולות הן הסיבה שהרבה צוותים בוחרים ב-Service Bus. הראשונה היא <strong>sessions</strong>, בשביל סדר. הגדר <code>SessionId</code>, למשל מזהה לקוח או הזמנה, על queue או subscription שתומכים ב-sessions. רק צרכן אחד בכל רגע מחזיק את הנעילה של session ומקבל את ההודעות שלו לפי FIFO, בזמן שצרכנים אחרים עובדים על sessions אחרים. כך יש סדר לכל לקוח, ועבודה מקבילה בין לקוחות. כל session יכול גם לשמור blob קטן של מצב, בשביל התקדמות של workflow.</p>
<p>השנייה היא <strong>duplicate detection</strong>, וזה מה שהלקוחה שלנו הייתה צריכה. Service Bus זוכר כל <code>MessageId</code> לאורך חלון זמן (10 דקות כברירת מחדל, מ-20 שניות ועד 7 ימים) וזורק חזרות בשקט, כך ששולח יכול לנסות שוב בבטחה אחרי timeout. זה עובד רק אם הניסיון החוזר נושא את <em>אותו</em> מזהה. השתמש במזהה עסקי (<code>order-1001-charge</code>), ולא ב-GUID אקראי חדש בכל ניסיון.</p>
<p>מה מכל זה תקבל תלוי בשכבה. עבור על ארבע השורות הראשונות, ואז הסתכל על private endpoints:</p>
<table><tr><th>נכון ל-2026</th><th>Basic</th><th>Standard</th><th>Premium</th></tr>
<tr><td>ישויות</td><td>רק queues</td><td>Queues ו-topics</td><td>Queues ו-topics</td></tr>
<tr><td>Sessions, טרנזקציות, duplicate detection, auto-forward</td><td>לא</td><td>כן</td><td>כן</td></tr>
<tr><td>קיבולת</td><td>משותפת</td><td>משותפת, throttling מבוסס credits בסביבות 1,000 ops/s</td><td>1, 2, 4, 8 או 16 messaging units (CPU וזיכרון מבודדים)</td></tr>
<tr><td>הודעה מקסימלית</td><td>256 KB</td><td>256 KB</td><td>1 MB כברירת מחדל, עד 100 MB לכל ישות מעל AMQP (1 MB מעל HTTP ולכל batch)</td></tr>
<tr><td>גודל queue או topic</td><td>1-5 GB (80 GB עם partitioning)</td><td>1-5 GB (80 GB עם partitioning)</td><td>80 GB, ו-1 TB לכל MU ברמת ה-namespace</td></tr>
<tr><td>Private endpoints, CMK, JMS 2.0</td><td>לא</td><td>לא</td><td>כן</td></tr>
<tr><td>Geo-DR ו-geo-replication</td><td>לא</td><td>לא</td><td>כן</td></tr>
<tr><td>חיוב</td><td colspan="2">לפי operation (ועוד תשלום בסיס ב-Standard)</td><td>לפי שעת MU</td></tr></table>
<p>ב-Basic אין topics ואין sessions, ולכן להודעות עסקיות הבחירה היא בין Standard ל-Premium. אם אתה צריך רשת פרטית או התאוששות ב-region אחר, רק ב-Premium יש אותן.</p>
<p>ניקח Premium, ותור עם sessions ועם duplicate detection, ונראה את זה בקוד.</p>`
      )
    },
    {
      h: t("Charging an order, once", "לחייב הזמנה, פעם אחת"),
      body: t(
`<p>The first commands create the queue <code>orders</code>. The rest create a topic with a subscription for the fraud team, which wants only large orders from the EU. Read the flags of the queue, since each one is a feature from the previous section, and then look at the very last command:</p>
<pre>az servicebus namespace create -g rg-orders -n sb-contoso-orders -l westeurope --sku Premium --capacity 1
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
<p>Why do we delete a rule at the end? Every new subscription gets a rule called <code>$Default</code> that matches everything. Rules are combined with OR, so until you delete it, your filter adds nothing and the fraud team gets every order.</p>
<p>The same queue in Bicep. It also closes the public endpoint and turns off the keys, which we'll explain in the next section:</p>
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
<p>And here is the payment itself, sending and receiving, in Python (<code>azure-servicebus</code>). On the sending side look at the two IDs. On the receiving side, look at how each kind of failure ends:</p>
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
<p>If the sender times out and sends again, the second message carries the same <code>message_id</code> and is dropped. If the worker succeeds, it completes. A temporary error abandons the message, so it will be tried again. A broken message goes straight to the DLQ with a reason, because trying it again won't help. The lock is renewed in the background for up to 10 minutes.</p>
<p>Notice the comment on <code>charge(msg)</code>. The worker may charge and then crash before <code>complete_message</code>, and then the message comes back. Duplicate detection can't help there, because nobody sent it twice. That's why the handler itself must be idempotent.</p>
<p>Once this works, a few more features save you code:</p>
<ul>
<li><strong>Scheduled messages.</strong> <code>sender.schedule_messages(msg, run_at)</code> returns sequence numbers, which you can cancel with <code>cancel_scheduled_messages</code>. Good for reminders and delayed retries.</li>
<li><strong>Deferral.</strong> <code>receiver.defer_message(msg)</code> is for a message that arrived before its prerequisite. Store the sequence number and fetch the message later with <code>receive_deferred_messages</code>. Deferred messages don't expire into the DLQ, so don't lose the number.</li>
<li><strong>Transactions.</strong> Complete an incoming message and send its outgoing messages atomically, up to 100 messages per transaction. Use send-via in .NET or Java; the Python SDK doesn't support transactions.</li>
<li><strong>Auto-forwarding.</strong> <code>--forward-to</code> chains a queue or a subscription into another entity in the same namespace, up to 4 hops. Each forward is billed as an operation, and an entity with sessions can't be the source.</li>
<li><strong>Two kinds of filters.</strong> SQL filters are flexible (up to 1,024 characters, 2,000 per topic). Correlation filters match exact values of <code>Subject</code>, <code>CorrelationId</code> or properties (100,000 per topic) and are much cheaper to evaluate. A rule can also run an action that sets properties.</li>
</ul>
<p>The queue now carries requests to charge people. Who should be able to put one in?</p>`,
`<p>הפקודות הראשונות יוצרות את התור <code>orders</code>. השאר יוצרות topic עם subscription לצוות מניעת ההונאות, שרוצה רק הזמנות גדולות מ-EU. קרא את ה-flags של התור, כי כל אחד מהם הוא יכולת מהחלק הקודם, ואז הסתכל על הפקודה האחרונה:</p>
<pre>az servicebus namespace create -g rg-orders -n sb-contoso-orders -l westeurope --sku Premium --capacity 1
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
<p>למה מוחקים rule בסוף? כל subscription חדש מקבל rule בשם <code>$Default</code> שמתאים לכל הודעה. בין rules יש יחס של OR, ולכן עד שלא מוחקים אותו הפילטר שלך לא מוסיף כלום, וצוות ההונאות מקבל כל הזמנה.</p>
<p>אותו תור ב-Bicep. כאן גם ה-endpoint הציבורי סגור והמפתחות כבויים, ואת זה נסביר בחלק הבא:</p>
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
<p>והנה התשלום עצמו, שליחה וקבלה, ב-Python (עם <code>azure-servicebus</code>). בצד השולח הסתכל על שני המזהים. בצד המקבל, הסתכל איך נגמר כל סוג של כישלון:</p>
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
<p>אם השולח מגיע ל-timeout ושולח שוב, ההודעה השנייה נושאת את אותו <code>message_id</code> ונזרקת. אם ה-worker הצליח, הוא עושה complete. שגיאה זמנית עושה abandon להודעה, כדי שינסו אותה שוב. הודעה שבורה הולכת ישר ל-DLQ עם סיבה, כי ניסיון נוסף לא יעזור. הנעילה מתחדשת ברקע, עד 10 דקות.</p>
<p>שים לב להערה ליד <code>charge(msg)</code>. ה-worker יכול לחייב ואז לקרוס לפני <code>complete_message</code>, ואז ההודעה חוזרת. duplicate detection לא יכול לעזור כאן, כי אף אחד לא שלח אותה פעמיים. לכן ה-handler עצמו חייב להיות idempotent.</p>
<p>אחרי שזה עובד, יש עוד כמה יכולות שחוסכות לך קוד:</p>
<ul>
<li><strong>הודעות מתוזמנות.</strong> <code>sender.schedule_messages(msg, run_at)</code> מחזיר sequence numbers, שאפשר לבטל עם <code>cancel_scheduled_messages</code>. מתאים לתזכורות ול-retries מושהים.</li>
<li><strong>Deferral.</strong> <code>receiver.defer_message(msg)</code> הוא בשביל הודעה שהגיעה לפני התנאי המקדים שלה. שמור את ה-sequence number ושלוף את ההודעה אחר כך עם <code>receive_deferred_messages</code>. הודעות ב-defer לא פגות ל-DLQ, אז אל תאבד את המספר.</li>
<li><strong>טרנזקציות.</strong> עושים complete להודעה נכנסת ושולחים את ההודעות היוצאות שלה באופן אטומי, עד 100 הודעות לטרנזקציה. השתמש ב-send-via ב-.NET או ב-Java; ה-SDK של Python לא תומך בטרנזקציות.</li>
<li><strong>Auto-forwarding.</strong> <code>--forward-to</code> משרשר queue או subscription לישות אחרת באותו namespace, עד 4 קפיצות. כל העברה מחויבת כ-operation, וישות עם sessions לא יכולה להיות המקור.</li>
<li><strong>שני סוגי פילטרים.</strong> פילטרים של SQL גמישים (עד 1,024 תווים, ועד 2,000 לכל topic). correlation filters בודקים התאמה מדויקת של <code>Subject</code>, של <code>CorrelationId</code> או של properties (עד 100,000 לכל topic), וזולים הרבה יותר להערכה. rule יכול גם להריץ action שמגדיר properties.</li>
</ul>
<p>התור נושא עכשיו בקשות לחייב אנשים. מי אמור להיות מסוגל להכניס אליו אחת כזאת?</p>`
      )
    },
    {
      h: t("Who can send, who can read, and who can redirect", "מי יכול לשלוח, מי יכול לקרוא, ומי יכול להפנות"),
      body: t(
`<p>Each app gets a managed identity with <code>Azure Service Bus Data Sender</code> or <code>Azure Service Bus Data Receiver</code>, scoped to a single queue or topic. Orders may only send, and payments may only receive. Then <code>disableLocalAuth: true</code> retires the SAS keys. Keep <code>Azure Service Bus Data Owner</code> and management rights for pipelines, not for apps.</p>
<p>There's a subtle reason for that last rule. Anyone who can <em>manage</em> a queue or a subscription can set auto-forward on it, and redirect its messages to an entity they're allowed to read, even without receive rights on the source. Treat the permission to manage an entity as permission to read its data.</p>
<p>On the <strong>network</strong> side the tier decides. Private endpoints, service endpoints and the IP firewall in the portal are Premium-only. On Standard you're on the public endpoint, and IP rules are possible only through ARM, CLI or REST. In Premium, use the private DNS zone <code>privatelink.servicebus.windows.net</code> and disable public network access. The ports are 5671 for AMQP and 443 for AMQP over WebSockets.</p>
<p><strong>Encryption</strong> at rest is always on with Microsoft keys, and customer-managed keys are available on Premium. Enforce <code>minimumTlsVersion: '1.2'</code>.</p>
<p>One trap waits for the day of a disaster. Geo-DR doesn't replicate RBAC assignments, network rules, private endpoints, CMK settings or <code>disableLocalAuth</code>. Your secondary might be wide open, or nobody might be able to reach it. Build those settings with IaC in both regions, ahead of time.</p>
<blockquote>⚠️ Classic misconfigurations: the namespace <code>RootManageSharedAccessKey</code> connection string in every microservice. Standard tier for a workload that later needs private endpoints, when moving to Premium is a migration. Dead-letter queues that nobody monitors, quietly holding thousands of failed orders.</blockquote>
<p>What does that geo-DR actually copy, and how much traffic can one namespace take?</p>`,
`<p>כל אפליקציה מקבלת managed identity עם <code>Azure Service Bus Data Sender</code> או עם <code>Azure Service Bus Data Receiver</code>, בהיקף של queue או topic בודד. שירות ההזמנות רשאי רק לשלוח, ושירות התשלומים רשאי רק לקבל. אחר כך <code>disableLocalAuth: true</code> מוציא את מפתחות ה-SAS לפנסיה. את <code>Azure Service Bus Data Owner</code> ואת הרשאות הניהול השאר ל-pipelines, לא לאפליקציות.</p>
<p>לכלל האחרון יש סיבה עדינה. מי שיכול <em>לנהל</em> queue או subscription יכול להגדיר עליו auto-forward, ולהפנות את ההודעות שלו לישות שמותר לו לקרוא ממנה, גם בלי הרשאת קבלה על המקור. התייחס להרשאה לנהל ישות כאל הרשאה לקרוא את הדאטה שלה.</p>
<p>בצד ה<strong>רשת</strong> השכבה קובעת. private endpoints, service endpoints וה-IP firewall בפורטל זמינים רק ב-Premium. ב-Standard אתה על ה-endpoint הציבורי, וחוקי IP אפשריים רק דרך ARM, CLI או REST. ב-Premium השתמש ב-private DNS zone בשם <code>privatelink.servicebus.windows.net</code> וכבה את הגישה הציבורית. הפורטים הם 5671 ל-AMQP, ו-443 ל-AMQP over WebSockets.</p>
<p><strong>הצפנה</strong> at rest תמיד פעילה עם מפתחות של Microsoft, ו-CMK זמין ב-Premium. אכוף <code>minimumTlsVersion: '1.2'</code>.</p>
<p>מלכודת אחת מחכה ליום של אסון. geo-DR לא משכפל הקצאות RBAC, חוקי רשת, private endpoints, הגדרות CMK או <code>disableLocalAuth</code>. ה-secondary שלך יכול להיות פתוח לגמרי, או שאף אחד לא יצליח להגיע אליו. בנה את ההגדרות האלה עם IaC בשני ה-regions, מראש.</p>
<blockquote>⚠️ טעויות הגדרה קלאסיות: ה-connection string של <code>RootManageSharedAccessKey</code> ברמת ה-namespace בכל microservice. בחירה ב-Standard לעומס שאחר כך צריך private endpoints, כשהמעבר ל-Premium הוא מיגרציה. dead-letter queues שאף אחד לא מנטר, ושומרים בשקט אלפי הזמנות שנכשלו.</blockquote>
<p>מה geo-DR כזה בעצם מעתיק, וכמה תנועה namespace אחד מסוגל לספוג?</p>`
      )
    },
    {
      h: t("Growing, surviving, and paying for it", "לגדול, לשרוד, ולשלם על זה"),
      body: t(
`<p>Standard is shared with other customers, so it protects itself with a system of credits, about 1,000 operations per second. Management operations and filter evaluations cost more credits. When you run out, you see it in <code>ThrottledRequests</code>.</p>
<p>Premium has no fixed limit of operations; its ceiling is the number of messaging units (MUs). Microsoft's guidance is to add MUs above 75% CPU or 60% memory, and to remove them below 25% CPU. They can autoscale, and each hour is billed by its highest MU count. If you use Premium partitioning (1, 2 or 4 partitions), you set it when you create the namespace, and the number of MUs must be a multiple of it.</p>
<p>On the consumers' side, scale the receivers by queue length with <a href="#/lesson/k8s-keda">KEDA</a>, and use prefetch for small, fast messages.</p>
<p>Availability zones are built in where the region has them. For the loss of a whole region, Premium offers two features with similar names. The first row holds the difference that matters:</p>
<table><tr><th></th><th>Geo-Disaster Recovery</th><th>Geo-Replication</th></tr>
<tr><td>Replicates</td><td>Metadata only (queues, topics, subscriptions, rules)</td><td>Metadata, messages, and every state change (locks, completes, deferrals)</td></tr>
<tr><td>How clients connect</td><td>An alias FQDN that points at the active namespace</td><td>The same namespace hostname, which follows the primary</td></tr>
<tr><td>Failover</td><td>One-way; the pairing breaks, and in-flight messages stay in the old primary</td><td>Planned (catches up first) or forced (possible loss or duplicates); sync (RPO 0) or async with a max lag</td></tr>
<tr><td>Limits</td><td>Pairs need matching partitioning</td><td>One secondary region; large messages not supported yet; can't combine with geo-DR</td></tr></table>
<p>With geo-DR the queues exist on the other side, but they're empty, and the orders that were waiting stay in the old primary. With geo-replication the messages move with you. Neither of them replicates RBAC or the network configuration.</p>
<p>As for the <strong>bill</strong>, Standard charges a base fee plus operations. Every send, receive and complete is an operation, and so is every empty poll. So wait inside the receive call (<code>max_wait_time</code>) instead of looping tightly. The usual surprise on Standard is a fleet of idle consumers that poll empty queues all month.</p>
<p>Topics bill each copy, and auto-forwarding bills each hop, so a message to a topic with 20 forwarding subscriptions is 21 operations. Premium bills MU-hours. Geo-replication runs the same MUs in the secondary as well, and adds a charge per GB transferred.</p>
<p>The first alert to create is <code>DeadletteredMessages</code> &gt; 0, per entity, because each of those may be an order that nobody charged. The second is <code>ActiveMessages</code> growing for N minutes: the consumers can't keep up. Add the age of the oldest message, which your app has to report. Then come <code>ThrottledRequests</code> and <code>ServerErrors</code>, <code>NamespaceCpuUsage</code> and <code>NamespaceMemoryUsage</code> on Premium, and <code>Size</code> against the maximum of the entity, because a full queue rejects sends. With geo-replication, watch <code>ReplicationLagDuration</code> too.</p>
<p>If you've used SQS or RabbitMQ, you already know most of these ideas by other names. Some of the numbers are different, and that's where migrations fail.</p>`,
`<p>Standard משותף עם לקוחות אחרים, ולכן הוא מגן על עצמו עם מערכת credits, בערך 1,000 operations בשנייה. פעולות ניהול והערכה של פילטרים עולות יותר credits. כשהם נגמרים, רואים את זה במטריקה <code>ThrottledRequests</code>.</p>
<p>ל-Premium אין מגבלה קבועה של operations, והתקרה שלו היא מספר ה-messaging units (ובקיצור MUs). ההנחיה של Microsoft היא להוסיף MUs מעל 75% CPU או 60% זיכרון, ולהוריד מתחת ל-25% CPU. הם יכולים לגדול אוטומטית, וכל שעה מחויבת לפי מספר ה-MUs הגבוה ביותר בה. אם אתה משתמש ב-partitioning של Premium (1, 2 או 4 partitions), קובעים אותו ביצירת ה-namespace, ומספר ה-MUs חייב להיות כפולה שלו.</p>
<p>בצד הצרכנים, הגדל את מספרם לפי אורך התור עם <a href="#/lesson/k8s-keda">KEDA</a>, והשתמש ב-prefetch להודעות קטנות ומהירות.</p>
<p>Availability zones מובנים כשיש אותם ב-region. לאובדן של region שלם, Premium מציע שתי יכולות עם שמות דומים. בשורה הראשונה נמצא ההבדל החשוב:</p>
<table><tr><th></th><th>Geo-Disaster Recovery</th><th>Geo-Replication</th></tr>
<tr><td>מה משוכפל</td><td>רק metadata (queues, topics, subscriptions, rules)</td><td>metadata, הודעות וכל שינוי מצב (נעילות, complete, deferral)</td></tr>
<tr><td>איך ה-clients מתחברים</td><td>FQDN של alias שמצביע על ה-namespace הפעיל</td><td>אותו hostname של ה-namespace, שעוקב אחרי ה-primary</td></tr>
<tr><td>Failover</td><td>חד-כיווני; ה-pairing נשבר, והודעות שבדרך נשארות ב-primary הישן</td><td>מתוכנן (משלים פערים קודם) או כפוי (אפשר איבוד או כפילויות); סינכרוני (RPO 0) או אסינכרוני עם lag מקסימלי</td></tr>
<tr><td>מגבלות</td><td>הזוג צריך partitioning תואם</td><td>region משני אחד; הודעות גדולות עוד לא נתמכות; אי אפשר לשלב עם geo-DR</td></tr></table>
<p>עם geo-DR התורים קיימים בצד השני, אבל הם ריקים, וההזמנות שחיכו נשארות ב-primary הישן. עם geo-replication ההודעות עוברות איתך. אף אחת מהשתיים לא משכפלת RBAC או הגדרות רשת.</p>
<p>לגבי <strong>החשבון</strong>, ב-Standard משלמים תשלום בסיס ועוד operations. כל send, כל receive וכל complete הם operation, וגם כל poll ריק. לכן חכה בתוך קריאת ה-receive (<code>max_wait_time</code>) במקום לרוץ בלולאה צפופה. ההפתעה הרגילה ב-Standard היא צי של צרכנים בטלים שעושים poll לתורים ריקים כל החודש.</p>
<p>Topics מחייבים על כל עותק, ו-auto-forwarding מחייב על כל קפיצה, כך שהודעה ל-topic עם 20 subscriptions שמעבירים הלאה היא 21 operations. ב-Premium משלמים שעות MU. geo-replication מריץ את אותם MUs גם ב-secondary, ומוסיף חיוב לכל GB שעובר.</p>
<p>ההתראה הראשונה שכדאי ליצור היא על <code>DeadletteredMessages</code> גדול מ-0, לכל ישות, כי כל הודעה כזאת יכולה להיות הזמנה שאף אחד לא חייב. השנייה היא על <code>ActiveMessages</code> שגדל במשך N דקות: הצרכנים לא עומדים בקצב. הוסף את הגיל של ההודעה הכי ישנה, שהאפליקציה שלך צריכה לדווח עליו. אחר כך <code>ThrottledRequests</code> ו-<code>ServerErrors</code>, ב-Premium גם <code>NamespaceCpuUsage</code> ו-<code>NamespaceMemoryUsage</code>, ו-<code>Size</code> מול המקסימום של הישות, כי תור מלא דוחה שליחות. עם geo-replication, עקוב גם אחרי <code>ReplicationLagDuration</code>.</p>
<p>אם השתמשת ב-SQS או ב-RabbitMQ, אתה כבר מכיר את רוב הרעיונות האלה בשמות אחרים. חלק מהמספרים שונים, ושם נכשלות מיגרציות.</p>`
      )
    },
    {
      h: t("Coming from SQS, Pub/Sub or RabbitMQ", "אם אתה מגיע מ-SQS, מ-Pub/Sub או מ-RabbitMQ"),
      body: t(
`<p>Read the "≈" signs as "the same idea, check the numbers". The first row has the most traps:</p>
<table><tr><th>Cloud</th><th>Service</th><th>Maps to</th><th>Key difference</th></tr>
<tr><td>AWS</td><td>SQS (Standard and FIFO)</td><td>Queues</td><td>Visibility timeout ≈ lock (up to 12 hours, no 5-minute cap); redrive policy <code>maxReceiveCount</code> ≈ MaxDeliveryCount; FIFO <code>MessageGroupId</code> ≈ SessionId; FIFO dedup uses a fixed 5-minute window.</td></tr>
<tr><td>AWS</td><td>SNS + SQS</td><td>Topics + subscriptions</td><td>SNS filter policies ≈ correlation/SQL filters, but each "subscription" is a separate SQS queue you own.</td></tr>
<tr><td>AWS</td><td>Amazon MQ</td><td>Premium with JMS</td><td>Managed ActiveMQ or RabbitMQ brokers for lift-and-shift of JMS or AMQP 0-9-1 apps.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>Topics + subscriptions</td><td>Ack deadline ≈ lock, ordering keys ≈ sessions, dead-letter topics, optional exactly-once delivery; no transactions or scheduled messages.</td></tr>
<tr><td>GCP</td><td>Cloud Tasks</td><td>Scheduled messages</td><td>Delayed, rate-limited HTTP task dispatch; nearer to "scheduled message to a worker".</td></tr></table>
<p>Moving <strong>from SQS</strong>, watch the lock cap of 5 minutes. If you had a visibility timeout of 2 hours, you now renew the lock instead. FIFO groups become sessions. Moving <strong>from RabbitMQ</strong>, exchanges and bindings become topics and subscription rules. RabbitMQ speaks AMQP 0-9-1 and Service Bus speaks AMQP 1.0, so the client code changes too.</p>
<p>Now back to the customer with two charges. The order is a message with the ID <code>order-1001-charge</code>. A retry with the same ID is dropped by the broker, a crash in the middle brings the message back to a handler that checks if it already charged, and ten minutes without payments are just ten minutes of waiting. If all of that fails, the order sits in the DLQ, and an alert tells you about it before she calls.</p>
<blockquote>💡 What to remember: lock it, settle it, or it comes back. The same key needs a session, the same ID is dropped, and after too many attempts the message waits in the DLQ for a human.</blockquote>
<p>The theory behind duplicate detection and idempotent consumers is in <a href="#/lesson/staff-exactly-once">Exactly-Once</a>. For writing a handler that can safely run twice, see <a href="#/lesson/pr-idempotency">Idempotency</a>.</p>`,
`<p>כשכתוב "מקביל ל", קרא את זה בתור "אותו רעיון, בדוק את המספרים". בשורה הראשונה יש הכי הרבה מלכודות:</p>
<table><tr><th>ענן</th><th>שירות</th><th>ממופה ל-</th><th>ההבדל המרכזי</th></tr>
<tr><td>AWS</td><td>SQS (Standard ו-FIFO)</td><td>Queues</td><td>Visibility timeout מקביל לנעילה (עד 12 שעות, בלי תקרה של 5 דקות); redrive policy עם <code>maxReceiveCount</code> מקביל ל-MaxDeliveryCount; ה-<code>MessageGroupId</code> של FIFO מקביל ל-SessionId; ה-dedup של FIFO עובד עם חלון קבוע של 5 דקות.</td></tr>
<tr><td>AWS</td><td>SNS ו-SQS</td><td>Topics ו-subscriptions</td><td>Filter policies של SNS מקבילים לפילטרים של correlation או SQL, אבל כל "subscription" הוא תור SQS נפרד שאתה מנהל.</td></tr>
<tr><td>AWS</td><td>Amazon MQ</td><td>Premium עם JMS</td><td>brokers מנוהלים של ActiveMQ או RabbitMQ, להעברה כמו שהן של אפליקציות JMS או AMQP 0-9-1.</td></tr>
<tr><td>GCP</td><td>Pub/Sub</td><td>Topics ו-subscriptions</td><td>Ack deadline מקביל לנעילה, ordering keys מקבילים ל-sessions, יש dead-letter topics ו-exactly-once delivery אופציונלי; אין טרנזקציות ואין הודעות מתוזמנות.</td></tr>
<tr><td>GCP</td><td>Cloud Tasks</td><td>הודעות מתוזמנות</td><td>שיגור משימות HTTP מושהה ומוגבל קצב; קרוב יותר ל"הודעה מתוזמנת ל-worker".</td></tr></table>
<p>במעבר <strong>מ-SQS</strong>, שים לב לתקרת הנעילה של 5 דקות. אם היה לך visibility timeout של שעתיים, עכשיו אתה מחדש את הנעילה במקום. קבוצות ה-FIFO הופכות ל-sessions. במעבר <strong>מ-RabbitMQ</strong>, ה-exchanges וה-bindings הופכים ל-topics ול-rules של subscriptions. RabbitMQ מדבר AMQP 0-9-1 ו-Service Bus מדבר AMQP 1.0, ולכן גם קוד ה-client משתנה.</p>
<p>נחזור ללקוחה עם שני החיובים. ההזמנה היא הודעה עם המזהה <code>order-1001-charge</code>. ניסיון חוזר עם אותו מזהה נזרק ב-broker, קריסה באמצע מחזירה את ההודעה ל-handler שבודק אם הוא כבר חייב, ועשר דקות בלי שירות התשלומים הן פשוט עשר דקות של המתנה. אם כל זה נכשל, ההזמנה יושבת ב-DLQ, והתראה מספרת לך על זה לפני שהלקוחה מתקשרת.</p>
<blockquote>💡 מה לזכור: נועלים, סוגרים, או שההודעה חוזרת. אותו key צריך session, אותו מזהה נזרק, ואחרי יותר מדי ניסיונות ההודעה מחכה ב-DLQ לבן אדם.</blockquote>
<p>התאוריה שמאחורי duplicate detection וצרכנים idempotent נמצאת בשיעור <a href="#/lesson/staff-exactly-once">Exactly-Once</a>. כדי לכתוב handler שבטוח להריץ פעמיים, קרא את <a href="#/lesson/pr-idempotency">Idempotency</a>.</p>`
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
