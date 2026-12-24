window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Azure Resources track (orders 7-9): IoT Hub, Functions + App Service,
   Azure Monitor / Log Analytics / Azure Data Explorer.
   Builds on azure-iot-hub-vs-event-hubs-vs-event-grid, iot-fleets-ota,
   cloud-serverless, faas-vs-container-serverless and the observability track. */
(function () {
  const T = (en, he) => ({ en, he });

  // -------------------------------------------------------------------------
  // 1. Azure IoT Hub
  INFRA.lessons.push({
    id: "azure-iot-hub",
    track: "azure",
    order: 7,
    icon: "📡",
    level: 3,
    minutes: 18,
    title: T(
      "Azure IoT Hub in Depth: Device Identity, DPS, Routing, Twins and Units",
      "Azure IoT Hub לעומק: זהות מכשירים, DPS, routing, twins ו-units"
    ),
    tldr: T(
      "IoT Hub is a device gateway: every device has its own identity (X.509 or SAS key), DPS enrolls fleets with zero touch, telemetry comes in over MQTT, AMQP or HTTPS and is routed to Event Hubs, Service Bus, Storage or Cosmos DB, and you talk back with C2D messages, direct methods and device twins. Capacity is sold in units (S1 = 400,000 messages a day per unit, metered in 4 KB chunks), and the Basic tier is one-way only.",
      "IoT Hub הוא gateway למכשירים: לכל מכשיר זהות משלו (X.509 או מפתח SAS), DPS רושם צי מכשירים בלי מגע יד, הטלמטריה נכנסת ב-MQTT, AMQP או HTTPS ומנותבת ל-Event Hubs, Service Bus, Storage או Cosmos DB, ובכיוון ההפוך מדברים עם המכשיר דרך הודעות C2D, direct methods ו-device twins. הקיבולת נמכרת ב-units (ב-S1 יש 400,000 הודעות ביום לכל unit, שנספרות ביחידות של 4 KB), ושכבת Basic היא חד-כיוונית בלבד."
    ),
    analogy: T(
      "IoT Hub is the control tower of a big airport. Every aircraft (device) has a registered tail number and its own credentials; the tower knows who is in the air. Planes radio in position reports all the time (telemetry), and the tower forwards them to whoever needs them: the weather office, the airline, the archive (routing). The tower can also talk back: a written notice the pilot reads when ready (C2D message), a direct radio call that must be answered now (direct method), or a flight plan the plane must converge to and confirm (device twin: desired vs reported). DPS is the registration office that assigns a brand-new plane to the right tower the first time it powers on.",
      "IoT Hub הוא מגדל הפיקוח של שדה תעופה גדול. לכל מטוס (מכשיר) יש מספר זנב רשום ותעודות משלו, והמגדל יודע מי באוויר. המטוסים משדרים כל הזמן דיווחי מיקום (טלמטריה), והמגדל מעביר אותם למי שצריך: לשירות המטאורולוגי, לחברת התעופה, לארכיון (routing). המגדל יכול גם לדבר בחזרה: הודעה כתובה שהטייס קורא כשהוא פנוי (הודעת C2D), קריאה בקשר שחייבים לענות עליה עכשיו (direct method), או תוכנית טיסה שהמטוס צריך להגיע אליה ולאשר (device twin: desired מול reported). DPS הוא משרד הרישום ששולח מטוס חדש לגמרי למגדל הנכון בפעם הראשונה שהוא נדלק."
    ),
    sections: [
      {
        h: T("What it is and when to use it", "מה זה ומתי משתמשים בזה"),
        body: T(
`<p>The family overview in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">IoT Hub vs Event Hubs vs Event Grid vs Service Bus</a> placed IoT Hub as the <strong>front door for devices</strong>. This lesson is how you actually build on it. Pick IoT Hub when you have <strong>physical devices that need their own identity</strong> and you must <strong>talk back</strong> to them: change config, call a command, roll out firmware (fleet rollouts are in <a href="#/lesson/iot-fleets-ota">IoT Fleets &amp; OTA Updates</a>).</p>
<ul>
<li><strong>Use it for:</strong> telemetry from thousands to millions of devices, per-device revoke, twins for desired config, direct methods for "reboot now", IoT Edge deployments to gateways.</li>
<li><strong>Don't use it for:</strong> server-to-server events (use Event Hubs or Event Grid), business commands between services (Service Bus), or a general MQTT pub/sub broker where devices talk to each other.</li>
</ul>
<p><strong>Pick something else when:</strong></p>
<ul>
<li>You need a <strong>general MQTT broker</strong> (any topic, device-to-device, MQTT v5 features, retained messages): <strong>Event Grid namespace MQTT broker</strong>. It has no device twins and no direct methods; request/response is a plain MQTT v5 pattern you build yourself.</li>
<li>Only servers or cloud services send events: <strong>Event Hubs</strong>.</li>
<li>Processing must run on a factory floor on Kubernetes: <strong>Azure IoT Operations</strong> (an edge MQTT broker on Arc-enabled Kubernetes) in front, with IoT Hub or Event Grid in the cloud.</li>
</ul>
<blockquote>⚠️ Status as of late 2026: Microsoft announced that <strong>Azure IoT Central</strong> (the SaaS app platform on top of IoT Hub) stops accepting <strong>new applications from September 23, 2026</strong>, and existing apps stop being available after <strong>September 20, 2029</strong>. The recommended path is IoT Hub + DPS, with Microsoft Fabric Real-Time Intelligence for dashboards and analytics. An earlier 2024 retirement notice was withdrawn by Microsoft, so read the current Azure Updates entry before planning. IoT Hub itself is not retiring; it is gaining features (an MQTT v5 connection profile and Azure Device Registry were in preview at the time of writing).</blockquote>`,
`<p>הסקירה של המשפחה בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">IoT Hub מול Event Hubs מול Event Grid מול Service Bus</a> מיקמה את IoT Hub בתור <strong>דלת הכניסה למכשירים</strong>. השיעור הזה מראה איך בונים עליו בפועל. בוחרים IoT Hub כשיש <strong>מכשירים פיזיים שצריכים זהות משלהם</strong> וצריך גם <strong>לדבר איתם בחזרה</strong>: לשנות הגדרות, להפעיל פקודה, לעדכן firmware (פריסה בגלים מוסברת בשיעור <a href="#/lesson/iot-fleets-ota">IoT Fleets ועדכוני OTA</a>).</p>
<ul>
<li><strong>מתאים ל:</strong> טלמטריה מאלפים ועד מיליוני מכשירים, חסימה של מכשיר בודד, twins להגדרות רצויות, direct methods לפקודות כמו "תעשה reboot עכשיו", ופריסות IoT Edge ל-gateways.</li>
<li><strong>לא מתאים ל:</strong> אירועים בין שרתים (בשביל זה יש Event Hubs או Event Grid), פקודות עסקיות בין שירותים (Service Bus), או broker כללי של MQTT שבו מכשירים מדברים זה עם זה.</li>
</ul>
<p><strong>בוחרים משהו אחר כש:</strong></p>
<ul>
<li>צריך <strong>broker כללי של MQTT</strong> (כל topic, מכשיר למכשיר, יכולות של MQTT v5, הודעות retained): ה-<strong>MQTT broker של Event Grid namespace</strong>. אין בו device twins ואין direct methods, ו-request/response הוא דפוס רגיל של MQTT v5 שאתה בונה בעצמך.</li>
<li>רק שרתים או שירותי ענן שולחים אירועים: <strong>Event Hubs</strong>.</li>
<li>העיבוד צריך לרוץ ברצפת המפעל על Kubernetes: <strong>Azure IoT Operations</strong> (broker של MQTT ב-edge, על Kubernetes שמחובר ל-Arc) מקדימה, ו-IoT Hub או Event Grid בענן.</li>
</ul>
<blockquote>⚠️ המצב בסוף 2026: Microsoft הודיעה ש-<strong>Azure IoT Central</strong> (פלטפורמת ה-SaaS שיושבת מעל IoT Hub) מפסיקה לקבל <strong>אפליקציות חדשות החל מ-23 בספטמבר 2026</strong>, ואפליקציות קיימות יפסיקו לעבוד אחרי <strong>20 בספטמבר 2029</strong>. המסלול המומלץ הוא IoT Hub יחד עם DPS, ו-Microsoft Fabric Real-Time Intelligence לדשבורדים ולאנליטיקה. הודעת פרישה קודמת מ-2024 נמשכה על ידי Microsoft, אז כדאי לקרוא את הרשומה העדכנית ב-Azure Updates לפני שמתכננים. IoT Hub עצמו לא פורש, אלא מקבל יכולות חדשות (בזמן הכתיבה היו ב-preview פרופיל חיבור של MQTT v5 ו-Azure Device Registry).</blockquote>`
        )
      },
      {
        h: T("The core model: identities, DPS, protocols, messaging and units", "המודל המרכזי: זהויות, DPS, פרוטוקולים, הודעות ו-units"),
        body: T(
`<p><strong>Identity.</strong> Every device (and every IoT Edge module) is an entry in the hub's identity registry with its own credential:</p>
<ul>
<li><strong>Symmetric key (SAS):</strong> the device signs a short-lived SAS token with its key. Easy for prototypes, but the key sits in device flash.</li>
<li><strong>X.509:</strong> either a self-signed cert registered by thumbprint, or (better at scale) a <strong>CA-signed</strong> cert where the hub trusts your CA and any device cert chaining to it authenticates. Keys can live in a TPM or secure element.</li>
<li><strong>DPS (Device Provisioning Service):</strong> zero-touch onboarding. The factory flashes only the DPS ID scope plus a credential; on first boot the device calls DPS, which checks an <strong>enrollment</strong> (individual or group; attestation by X.509, TPM or symmetric key), creates the identity on the right hub (allocation policy: lowest latency, evenly weighted, static or a custom Function) and returns the hub hostname. Re-provisioning later moves devices between hubs.</li>
</ul>
<p><strong>Protocols (classic connection profile):</strong> MQTT on port 8883, AMQP on 5671, and MQTT over WebSockets, AMQP over WebSockets and HTTPS all on 443. MQTT for single devices, AMQP for gateways that multiplex many device identities over one connection, HTTPS only for devices that can't do anything else (they must poll for C2D, no more than once every 25 minutes).</p>
<p><strong>Four ways to talk:</strong></p>
<ul>
<li><strong>Device-to-cloud (D2C) telemetry:</strong> up to 256 KB per message, lands in the built-in Event Hub-compatible endpoint or goes through routes.</li>
<li><strong>Cloud-to-device (C2D) messages:</strong> a per-device queue, up to 64 KB, at most 50 pending per device. Fire-and-forget with optional feedback.</li>
<li><strong>Direct methods:</strong> a synchronous call with a response and a timeout ("reboot", "open valve"). Fails at once if the device is offline. Payload up to 128 KB each way.</li>
<li><strong>Device twin:</strong> a JSON document per device with <code>tags</code> (back end only), <code>desired</code> (cloud sets) and <code>reported</code> (device sets) properties. Works for offline devices: they sync when they reconnect. Desired and reported are limited to 32 KB each.</li>
</ul>
<p><strong>Tiers and units (as of 2026, classic profile):</strong></p>
<table><tr><th>Edition</th><th>Messages/day per unit</th><th>Max units</th><th>D2C send throttle</th></tr>
<tr><td>Free (F1)</td><td>8,000 (0.5 KB metering)</td><td>1, one free hub per subscription</td><td>Same as S1</td></tr>
<tr><td>B1 / S1</td><td>400,000</td><td>200</td><td>Higher of 100/s or 12/s per unit</td></tr>
<tr><td>B2 / S2</td><td>6,000,000</td><td>200</td><td>120/s per unit</td></tr>
<tr><td>B3 / S3</td><td>300,000,000</td><td>10</td><td>6,000/s per unit</td></tr></table>
<ul>
<li><strong>Basic (B)</strong> = D2C, identity, routing, DPS. <strong>No</strong> C2D, twins, direct methods or IoT Edge. You can upgrade Basic to Standard in place, never the other way.</li>
<li>The daily quota is metered in <strong>4 KB chunks</strong>: a 9 KB message counts as 3.</li>
<li><strong>D2C partitions</strong> (default 4, max 32) are fixed at creation, so size them for your future readers.</li>
<li>You can't mix editions (S1 + S2) in one hub; you change edition or unit count without downtime.</li>
<li>The newer <strong>MQTT v5 connection profile</strong> (preview, S1 only) uses throughput units instead (1 TU = 1,000 msg/s, 1 MB/s, 10,000 connected devices), has no built-in endpoint and no fallback route. Don't mix its numbers with the table above.</li>
</ul>`,
`<p><strong>זהות.</strong> כל מכשיר (וכל module של IoT Edge) הוא רשומה ב-identity registry של ה-hub, עם credential משלו:</p>
<ul>
<li><strong>מפתח סימטרי (SAS):</strong> המכשיר חותם עם המפתח שלו על SAS token קצר-חיים. נוח לאבטיפוס, אבל המפתח יושב ב-flash של המכשיר.</li>
<li><strong>X.509:</strong> או תעודה self-signed שנרשמת לפי thumbprint, או (עדיף בקנה מידה) תעודה <strong>חתומה על ידי CA</strong>: ה-hub סומך על ה-CA שלך, וכל תעודת מכשיר שנחתמה בשרשרת שלו מתאמתת. המפתחות יכולים לשבת ב-TPM או ב-secure element.</li>
<li><strong>DPS (Device Provisioning Service):</strong> רישום בלי מגע יד. במפעל צורבים רק את ה-ID scope של ה-DPS ו-credential. באתחול הראשון המכשיר פונה ל-DPS, וה-DPS בודק <strong>enrollment</strong> (בודד או קבוצתי, עם attestation של X.509, TPM או מפתח סימטרי), יוצר את הזהות ב-hub הנכון (לפי allocation policy: ה-latency הנמוך ביותר, חלוקה שווה, סטטי, או Function משלך) ומחזיר את שם ה-hub. אפשר גם לעשות re-provisioning מאוחר יותר ולהעביר מכשירים בין hubs.</li>
</ul>
<p><strong>פרוטוקולים (בפרופיל החיבור הקלאסי):</strong> MQTT בפורט 8883, AMQP בפורט 5671, ו-MQTT over WebSockets, AMQP over WebSockets ו-HTTPS כולם בפורט 443. MQTT למכשיר בודד, AMQP ל-gateways שמעבירים הרבה זהויות מכשירים על חיבור אחד, ו-HTTPS רק למכשירים שלא יכולים שום דבר אחר (הם צריכים לעשות polling להודעות C2D, לא יותר מפעם ב-25 דקות).</p>
<p><strong>ארבע דרכים לדבר:</strong></p>
<ul>
<li><strong>טלמטריה מהמכשיר לענן (D2C):</strong> עד 256 KB להודעה. נוחתת ב-endpoint המובנה שתואם ל-Event Hubs, או עוברת דרך routes.</li>
<li><strong>הודעות מהענן למכשיר (C2D):</strong> תור נפרד לכל מכשיר, עד 64 KB להודעה ועד 50 הודעות ממתינות למכשיר. שולחים ושוכחים, עם feedback אופציונלי.</li>
<li><strong>Direct methods:</strong> קריאה סינכרונית עם תשובה ו-timeout ("reboot", "תפתח ברז"). נכשלת מיד אם המכשיר לא מחובר. ה-payload עד 128 KB לכל כיוון.</li>
<li><strong>Device twin:</strong> מסמך JSON לכל מכשיר, עם <code>tags</code> (רק לצד השרת), מאפייני <code>desired</code> (הענן קובע) ומאפייני <code>reported</code> (המכשיר מדווח). עובד גם למכשירים מנותקים: הם מסתנכרנים כשהם מתחברים מחדש. כל אחד מ-desired ו-reported מוגבל ל-32 KB.</li>
</ul>
<p><strong>שכבות ו-units (נכון ל-2026, בפרופיל הקלאסי):</strong></p>
<table><tr><th>Edition</th><th>הודעות ביום לכל unit</th><th>מקסימום units</th><th>Throttle לשליחת D2C</th></tr>
<tr><td>Free (F1)</td><td>8,000 (נספר ביחידות של 0.5 KB)</td><td>1, ו-hub חינמי אחד ל-subscription</td><td>כמו S1</td></tr>
<tr><td>B1 / S1</td><td>400,000</td><td>200</td><td>הגבוה מבין 100 בשנייה ל-12 בשנייה לכל unit</td></tr>
<tr><td>B2 / S2</td><td>6,000,000</td><td>200</td><td>120 בשנייה לכל unit</td></tr>
<tr><td>B3 / S3</td><td>300,000,000</td><td>10</td><td>6,000 בשנייה לכל unit</td></tr></table>
<ul>
<li><strong>Basic (B)</strong> כולל D2C, זהויות, routing ו-DPS. <strong>אין</strong> בו C2D, twins, direct methods או IoT Edge. אפשר לשדרג Basic ל-Standard בלי השבתה, אבל אי אפשר לחזור אחורה.</li>
<li>המכסה היומית נספרת ב-<strong>יחידות של 4 KB</strong>: הודעה של 9 KB נספרת כ-3.</li>
<li><strong>מספר ה-partitions של D2C</strong> (ברירת מחדל 4, מקסימום 32) נקבע ביצירה ולא משתנה, אז תתכנן אותו לפי הקוראים העתידיים.</li>
<li>אי אפשר לערבב editions (S1 עם S2) באותו hub. משנים edition או מספר units בלי השבתה.</li>
<li><strong>פרופיל החיבור החדש של MQTT v5</strong> (preview, רק S1) עובד עם throughput units במקום (TU אחד נותן 1,000 הודעות בשנייה, 1 MB בשנייה ו-10,000 מכשירים מחוברים), ואין בו endpoint מובנה ואין fallback route. אל תערבב את המספרים שלו עם הטבלה שלמעלה.</li>
</ul>`
        )
      },
      {
        h: T("Hands-on: create a hub, a device, a route and a twin", "Hands-on: יוצרים hub, מכשיר, route ו-twin"),
        body: T(
`<p>CLI (needs the <code>azure-iot</code> extension: <code>az extension add --name azure-iot</code>):</p>
<pre>az group create -n rg-iot -l westeurope
az iot hub create -g rg-iot -n contoso-iot-hub --sku S1 --unit 1 --partition-count 4

# a device with a symmetric key (prototype) and its connection string
az iot hub device-identity create  --hub-name contoso-iot-hub --device-id pump-017
az iot hub device-identity connection-string show --hub-name contoso-iot-hub --device-id pump-017

# simulate the device and watch telemetry arrive at the built-in endpoint
az iot device simulate -n contoso-iot-hub -d pump-017 --msg-count 20 --data '{"temp":71.5}'
az iot hub monitor-events -n contoso-iot-hub -d pump-017 --properties app sys

# desired property (twin) and a direct method
az iot hub device-twin update -n contoso-iot-hub -d pump-017 --desired '{"telemetryIntervalSec":30}'
az iot hub invoke-device-method -n contoso-iot-hub -d pump-017 --method-name reboot --timeout 30</pre>
<p>Bicep: an S1 hub with a route that sends alarms to a Service Bus queue and keeps everything else on the built-in endpoint:</p>
<pre>resource hub 'Microsoft.Devices/IotHubs@2023-06-30' = {
  name: 'contoso-iot-hub'
  location: resourceGroup().location
  sku: { name: 'S1', capacity: 2 }
  identity: { type: 'SystemAssigned' }
  properties: {
    disableLocalAuth: false          // devices still use SAS/X.509; service side should use Entra ID
    minTlsVersion: '1.2'
    eventHubEndpoints: { events: { partitionCount: 4, retentionTimeInDays: 1 } }
    routing: {
      endpoints: {
        serviceBusQueues: [ {
          name: 'alarms'
          authenticationType: 'identityBased'
          endpointUri: 'sb://contoso-sb.servicebus.windows.net'
          entityPath: 'alarms'
        } ]
      }
      routes: [
        { name: 'alarms', source: 'DeviceMessages', condition: '$body.level = "alarm"', endpointNames: [ 'alarms' ], isEnabled: true }
        { name: 'all-to-builtin', source: 'DeviceMessages', condition: 'true', endpointNames: [ 'events' ], isEnabled: true }
      ]
      fallbackRoute: { name: '$fallback', source: 'DeviceMessages', condition: 'true', endpointNames: [ 'events' ], isEnabled: true }
    }
  }
}</pre>
<p>Device side in Python (<code>pip install azure-iot-device</code>): send telemetry and react to desired properties:</p>
<pre>import json, os
from azure.iot.device import IoTHubDeviceClient, Message

client = IoTHubDeviceClient.create_from_connection_string(os.environ["DEVICE_CONN"])

def on_desired(patch):
    interval = patch.get("telemetryIntervalSec")
    if interval:
        client.patch_twin_reported_properties({"telemetryIntervalSec": interval})

client.on_twin_desired_properties_patch_received = on_desired
msg = Message(json.dumps({"temp": 71.5, "level": "alarm"}))
msg.content_type, msg.content_encoding = "application/json", "utf-8"   # needed for $body routing queries
client.send_message(msg)</pre>`,
`<p>CLI (צריך את ה-extension בשם <code>azure-iot</code>: <code>az extension add --name azure-iot</code>):</p>
<pre>az group create -n rg-iot -l westeurope
az iot hub create -g rg-iot -n contoso-iot-hub --sku S1 --unit 1 --partition-count 4

# a device with a symmetric key (prototype) and its connection string
az iot hub device-identity create  --hub-name contoso-iot-hub --device-id pump-017
az iot hub device-identity connection-string show --hub-name contoso-iot-hub --device-id pump-017

# simulate the device and watch telemetry arrive at the built-in endpoint
az iot device simulate -n contoso-iot-hub -d pump-017 --msg-count 20 --data '{"temp":71.5}'
az iot hub monitor-events -n contoso-iot-hub -d pump-017 --properties app sys

# desired property (twin) and a direct method
az iot hub device-twin update -n contoso-iot-hub -d pump-017 --desired '{"telemetryIntervalSec":30}'
az iot hub invoke-device-method -n contoso-iot-hub -d pump-017 --method-name reboot --timeout 30</pre>
<p>ב-Bicep: hub מסוג S1 עם route ששולח התראות לתור של Service Bus, וכל השאר ממשיך ל-endpoint המובנה:</p>
<pre>resource hub 'Microsoft.Devices/IotHubs@2023-06-30' = {
  name: 'contoso-iot-hub'
  location: resourceGroup().location
  sku: { name: 'S1', capacity: 2 }
  identity: { type: 'SystemAssigned' }
  properties: {
    disableLocalAuth: false          // devices still use SAS/X.509; service side should use Entra ID
    minTlsVersion: '1.2'
    eventHubEndpoints: { events: { partitionCount: 4, retentionTimeInDays: 1 } }
    routing: {
      endpoints: {
        serviceBusQueues: [ {
          name: 'alarms'
          authenticationType: 'identityBased'
          endpointUri: 'sb://contoso-sb.servicebus.windows.net'
          entityPath: 'alarms'
        } ]
      }
      routes: [
        { name: 'alarms', source: 'DeviceMessages', condition: '$body.level = "alarm"', endpointNames: [ 'alarms' ], isEnabled: true }
        { name: 'all-to-builtin', source: 'DeviceMessages', condition: 'true', endpointNames: [ 'events' ], isEnabled: true }
      ]
      fallbackRoute: { name: '$fallback', source: 'DeviceMessages', condition: 'true', endpointNames: [ 'events' ], isEnabled: true }
    }
  }
}</pre>
<p>צד המכשיר ב-Python (<code>pip install azure-iot-device</code>): שולחים טלמטריה ומגיבים לשינוי ב-desired properties:</p>
<pre>import json, os
from azure.iot.device import IoTHubDeviceClient, Message

client = IoTHubDeviceClient.create_from_connection_string(os.environ["DEVICE_CONN"])

def on_desired(patch):
    interval = patch.get("telemetryIntervalSec")
    if interval:
        client.patch_twin_reported_properties({"telemetryIntervalSec": interval})

client.on_twin_desired_properties_patch_received = on_desired
msg = Message(json.dumps({"temp": 71.5, "level": "alarm"}))
msg.content_type, msg.content_encoding = "application/json", "utf-8"   # needed for $body routing queries
client.send_message(msg)</pre>`
        )
      },
      {
        h: T("Security and networking", "אבטחה ורשת"),
        body: T(
`<ul>
<li><strong>Two separate auth worlds.</strong> <em>Devices</em> authenticate with their own SAS key or X.509 cert. <em>Back-end services</em> (your API, Stream Analytics, Functions) should use <strong>Microsoft Entra ID + Azure RBAC</strong> (roles such as <em>IoT Hub Data Contributor</em>, <em>IoT Hub Twin Contributor</em>, <em>IoT Hub Registry Contributor</em>) instead of shared access policies.</li>
<li><strong>Never ship <code>iothubowner</code></strong> (or any hub-level policy) to a device or a front-end app. It can read every device's twin and impersonate any device. A device should only ever hold its own credential.</li>
<li><strong>Prefer X.509 CA-signed certs</strong> with keys in a TPM or secure element for production fleets. Plan certificate rotation (and CA rollover) from day one; register the new CA before the old one expires.</li>
<li><strong>Private endpoint</strong> for inbound traffic from devices and services inside your network (on-prem plants over ExpressRoute or VPN), then set <code>publicNetworkAccess</code> to Disabled or use IP filter rules for the public endpoint.</li>
<li><strong>Egress to routing endpoints</strong> (Event Hubs, Service Bus, Storage, Cosmos DB): use the hub's <strong>managed identity</strong> with an RBAC role on the target and the "trusted Microsoft services" exception on the target's firewall, instead of connection strings.</li>
<li><strong>TLS:</strong> pin <code>minTlsVersion</code> to 1.2 and make sure device firmware trusts the current Azure root CAs (Microsoft has rotated IoT Hub roots before; devices that pinned the old root stopped connecting).</li>
</ul>
<blockquote>⚠️ Classic misconfiguration: a mobile app that "controls the device" ships with a service connection string so it can call direct methods. Put an API in between that checks the user and calls IoT Hub with its managed identity.</blockquote>`,
`<ul>
<li><strong>שני עולמות אימות נפרדים.</strong> <em>מכשירים</em> מתאמתים עם מפתח SAS או תעודת X.509 משלהם. <em>שירותי back-end</em> (ה-API שלך, Stream Analytics, Functions) צריכים להשתמש ב-<strong>Microsoft Entra ID ו-Azure RBAC</strong> (תפקידים כמו <em>IoT Hub Data Contributor</em>, <em>IoT Hub Twin Contributor</em>, <em>IoT Hub Registry Contributor</em>) במקום shared access policies.</li>
<li><strong>אף פעם לא שולחים את <code>iothubowner</code></strong> (או כל policy ברמת ה-hub) למכשיר או לאפליקציית front-end. היא יכולה לקרוא את ה-twin של כל מכשיר ולהתחזות לכל מכשיר. מכשיר מחזיק רק את ה-credential של עצמו.</li>
<li><strong>עדיף תעודות X.509 חתומות על ידי CA</strong>, עם מפתחות ב-TPM או ב-secure element, לצי מכשירים בפרודקשן. מתכננים החלפת תעודות (וגם החלפת CA) מהיום הראשון: רושמים את ה-CA החדש לפני שהישן פג.</li>
<li><strong>Private endpoint</strong> לתעבורה נכנסת ממכשירים ושירותים בתוך הרשת שלך (מפעלים on-prem דרך ExpressRoute או VPN), ואז מגדירים את <code>publicNetworkAccess</code> כ-Disabled, או משתמשים בחוקי IP filter על ה-endpoint הציבורי.</li>
<li><strong>יציאה ל-endpoints של routing</strong> (Event Hubs, Service Bus, Storage, Cosmos DB): משתמשים ב-<strong>managed identity</strong> של ה-hub, עם תפקיד RBAC על היעד ועם החריגה של "trusted Microsoft services" ב-firewall של היעד, במקום connection strings.</li>
<li><strong>TLS:</strong> קובעים <code>minTlsVersion</code> ל-1.2 ומוודאים שה-firmware של המכשירים סומך על ה-root CAs העדכניים של Azure (Microsoft כבר החליפה את ה-roots של IoT Hub בעבר, ומכשירים שקיבעו את ה-root הישן הפסיקו להתחבר).</li>
</ul>
<blockquote>⚠️ טעות הגדרה קלאסית: אפליקציית מובייל ש"שולטת במכשיר" נשלחת עם service connection string כדי לקרוא ל-direct methods. שמים API באמצע, שבודק את המשתמש וקורא ל-IoT Hub עם ה-managed identity שלו.</blockquote>`
        )
      },
      {
        h: T("Scale, reliability and cost", "Scale, אמינות ועלות"),
        body: T(
`<p><strong>How it scales:</strong> add units (or move S1 to S2 to S3) to raise the daily quota and the per-second throttles. Two limits bite separately:</p>
<ul>
<li><strong>Daily quota</strong> (messages per day, resets at 00:00 UTC). Hit it and further D2C sends are rejected until the reset.</li>
<li><strong>Operation throttles</strong> per second: D2C sends, new connections (S1: the higher of 100/s or 12/s per unit), twin reads and updates, direct methods. Over the throttle, IoT Hub first <em>traffic-shapes</em> (queues, latency grows), then returns <strong>429 ThrottlingException</strong>.</li>
<li><strong>Reconnect storms:</strong> on one S1 unit, 100,000 devices reconnecting at 100 connections/s take about 16 minutes. Add jittered exponential backoff in device firmware, and stagger DPS provisioning (DPS has its own quotas).</li>
<li>Up to 1 million registered devices per hub by default, extendable on request; 10 custom endpoints and 100 routes per hub.</li>
</ul>
<p><strong>Reliability:</strong> availability zones in supported regions, Microsoft-initiated failover to the paired region in a regional disaster, and <strong>manual failover</strong> you can trigger (and drill). After failover, the built-in endpoint's Event Hub-compatible name changes, so readers must re-resolve it. For a hot standby, run two hubs and let DPS reassign devices.</p>
<p><strong>Cost levers and the surprise bill:</strong></p>
<ul>
<li>You pay per unit per month, not per message. The trap is <strong>size metering</strong>: 5 KB JSON = 2 messages. Batch small readings, use compact JSON or CBOR, compress.</li>
<li>Over-chatty twins: a device that writes reported properties every second burns quota and the twin-update throttle. Report state on change.</li>
<li>Routing to a downstream service you forgot to scale (Event Hubs TUs, Service Bus queue size) silently drops or delays messages.</li>
</ul>
<p><strong>Alert on:</strong> <code>dailyMessageQuotaUsed</code> (above 80%), <code>connectedDeviceCount</code> (sudden drop), number of throttling errors, <code>d2c.telemetry.egress.dropped</code> and routing latency, and device connect/disconnect events (via Event Grid) for fleet health.</p>`,
`<p><strong>איך זה עושה scale:</strong> מוסיפים units (או עוברים מ-S1 ל-S2 ול-S3) כדי להגדיל את המכסה היומית ואת ה-throttles לשנייה. יש שתי מגבלות שנושכות בנפרד:</p>
<ul>
<li><strong>מכסה יומית</strong> (הודעות ביום, מתאפסת ב-00:00 UTC). מי שמגיע אליה מקבל דחייה על כל שליחת D2C נוספת עד האיפוס.</li>
<li><strong>Throttles לפעולות</strong> בשנייה: שליחות D2C, חיבורים חדשים (ב-S1 הגבוה מבין 100 בשנייה ל-12 בשנייה לכל unit), קריאה ועדכון של twins ו-direct methods. מעבר ל-throttle, ה-IoT Hub קודם עושה <em>traffic shaping</em> (שם בתור, וה-latency עולה), ואחר כך מחזיר <strong>429 ThrottlingException</strong>.</li>
<li><strong>סערות התחברות מחדש:</strong> על unit אחד של S1, חיבור מחדש של 100,000 מכשירים בקצב של 100 חיבורים בשנייה לוקח בערך 16 דקות. מוסיפים ל-firmware של המכשירים exponential backoff עם jitter, ומפזרים גם את ה-provisioning ב-DPS (ל-DPS יש מכסות משלו).</li>
<li>עד מיליון מכשירים רשומים ל-hub כברירת מחדל, ואפשר להגדיל בבקשה. עד 10 custom endpoints ו-100 routes ל-hub.</li>
</ul>
<p><strong>אמינות:</strong> availability zones באזורים שתומכים בזה, failover ש-Microsoft מפעילה לאזור המשויך באסון אזורי, ו-<strong>failover ידני</strong> שאתה יכול להפעיל (ולתרגל). אחרי failover השם התואם ל-Event Hubs של ה-endpoint המובנה משתנה, ולכן הקוראים צריכים לקבל אותו מחדש. בשביל hot standby מריצים שני hubs ונותנים ל-DPS להעביר מכשירים ביניהם.</p>
<p><strong>מנופי עלות והחשבון המפתיע:</strong></p>
<ul>
<li>משלמים לפי unit לחודש, לא לפי הודעה. המלכודת היא <strong>הספירה לפי גודל</strong>: JSON של 5 KB נספר כ-2 הודעות. מקבצים מדידות קטנות, משתמשים ב-JSON תמציתי או ב-CBOR, ודוחסים.</li>
<li>Twins פטפטניים: מכשיר שכותב reported properties כל שנייה שורף מכסה ואת ה-throttle של עדכוני twin. מדווחים מצב רק כשהוא משתנה.</li>
<li>Routing לשירות המשך ששכחת להגדיל (TUs של Event Hubs, גודל תור של Service Bus) מפיל או מעכב הודעות בשקט.</li>
</ul>
<p><strong>מה לנטר ולהתריע עליו:</strong> <code>dailyMessageQuotaUsed</code> (מעל 80%), <code>connectedDeviceCount</code> (ירידה חדה), מספר שגיאות ה-throttling, <code>d2c.telemetry.egress.dropped</code> ו-latency של routing, ואירועי התחברות והתנתקות של מכשירים (דרך Event Grid) כדי לראות את בריאות הצי.</p>`
        )
      },
      {
        h: T("Equivalents in other clouds", "המקבילים בעננים האחרים"),
        body: T(
`<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>IoT Hub</td><td>AWS IoT Core</td><td>No first-party service (Cloud IoT Core was retired in August 2023); partner MQTT brokers + Pub/Sub</td><td>AWS bills per message and connection minute; Azure bills per unit per month</td></tr>
<tr><td>Device twin (desired/reported)</td><td>Device Shadow (desired/reported)</td><td>Your own store (Firestore, Bigtable)</td><td>Very close models; AWS has named shadows per thing</td></tr>
<tr><td>Message routing</td><td>IoT Rules (SQL over MQTT topics)</td><td>Pub/Sub subscriptions + Dataflow</td><td>AWS rules work on topics; Azure routes on properties, body and twin tags</td></tr>
<tr><td>DPS</td><td>Fleet Provisioning / JITP</td><td>Partner</td><td>Both do zero-touch with X.509 claim certs</td></tr>
<tr><td>Direct methods</td><td>MQTT request/response on topics, or Jobs</td><td>Partner</td><td>Azure gives a first-class synchronous call with a timeout</td></tr>
<tr><td>IoT Edge / IoT Operations</td><td>AWS IoT Greengrass</td><td>GDC / Kubernetes at the edge</td><td>IoT Edge runs Docker-compatible modules deployed from the hub</td></tr></table>
<p><strong>Migrating from AWS IoT Core:</strong> map things to device identities, shadows to twins (named shadows become nested twin sections or modules), rules to routes plus an Azure Function for the SQL logic, and the AWS CA to an IoT Hub CA certificate (or DPS enrollment group). The biggest code change is topics: IoT Hub's classic profile uses fixed topics (<code>devices/{id}/messages/events/</code>), not arbitrary ones. If your firmware depends on free-form topics, look at the Event Grid MQTT broker or the IoT Hub MQTT v5 profile instead.</p>`,
`<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>IoT Hub</td><td>AWS IoT Core</td><td>אין שירות של Google (Cloud IoT Core פרש באוגוסט 2023). brokers של MQTT משותפים ו-Pub/Sub</td><td>ב-AWS משלמים לפי הודעה ולפי דקת חיבור, ב-Azure לפי unit לחודש</td></tr>
<tr><td>Device twin (desired ו-reported)</td><td>Device Shadow (desired ו-reported)</td><td>מאגר משלך (Firestore, Bigtable)</td><td>מודלים מאוד דומים. ב-AWS יש named shadows לכל thing</td></tr>
<tr><td>Message routing</td><td>IoT Rules (SQL מעל topics של MQTT)</td><td>Pub/Sub subscriptions ו-Dataflow</td><td>ב-AWS החוקים עובדים על topics, ב-Azure הניתוב לפי properties, body ו-tags של ה-twin</td></tr>
<tr><td>DPS</td><td>Fleet Provisioning או JITP</td><td>שותפים</td><td>שניהם עושים רישום בלי מגע יד עם תעודות X.509 זמניות</td></tr>
<tr><td>Direct methods</td><td>request/response של MQTT על topics, או Jobs</td><td>שותפים</td><td>ב-Azure יש קריאה סינכרונית מובנית עם timeout</td></tr>
<tr><td>IoT Edge או IoT Operations</td><td>AWS IoT Greengrass</td><td>GDC או Kubernetes ב-edge</td><td>IoT Edge מריץ modules תואמי Docker שנפרסים מה-hub</td></tr></table>
<p><strong>מעבר מ-AWS IoT Core:</strong> ממפים things לזהויות מכשירים, shadows ל-twins (named shadows הופכים לחלקים מקוננים ב-twin או ל-modules), rules ל-routes ועוד Azure Function בשביל לוגיקת ה-SQL, ואת ה-CA של AWS לתעודת CA ב-IoT Hub (או ל-enrollment group ב-DPS). השינוי הגדול בקוד הוא ה-topics: הפרופיל הקלאסי של IoT Hub משתמש ב-topics קבועים (<code>devices/{id}/messages/events/</code>) ולא בכל topic שרוצים. אם ה-firmware שלך תלוי ב-topics חופשיים, תסתכל על ה-MQTT broker של Event Grid או על פרופיל MQTT v5 של IoT Hub.</p>`
        )
      }
    ],
    diagram:
`  factory: device --(X.509)--> DPS --assigns--> IoT Hub (S1 x 2 units, 4 partitions)
                                                   |
   device <-- C2D msg / direct method / twin desired-+
   device --> D2C telemetry (MQTT 8883 / AMQP 5671 / 443 WebSockets)
                                                   |
                         routes (query on props, $body, twin tags)
        +-----------------+-----------------+------+-------------+
        v                 v                 v                    v
  built-in endpoint   Event Hubs        Service Bus         Storage / Cosmos DB
  (Event Hub-compat)  (analytics)       (alarms queue)      (archive)
        |
  device lifecycle + connection events --> Event Grid --> Functions / webhooks`,
    handsOn: [
      { cmd: "az iot hub create -g rg-iot -n contoso-iot-hub --sku S1 --unit 1 --partition-count 4", what: T("Create a Standard S1 hub with one unit (400,000 messages a day) and 4 D2C partitions. Partitions can't change later.", "יוצר hub מסוג S1 עם unit אחד (400,000 הודעות ביום) ו-4 partitions של D2C. את ה-partitions אי אפשר לשנות אחר כך.") },
      { cmd: "az iot hub device-identity create --hub-name contoso-iot-hub --device-id pump-017 --auth-method x509_ca", what: T("Register a device that will authenticate with a certificate chained to a CA you uploaded to the hub.", "רושם מכשיר שיתאמת עם תעודה שחתומה בשרשרת של CA שהעלית ל-hub.") },
      { cmd: "az iot hub monitor-events -n contoso-iot-hub -d pump-017 --properties app sys", what: T("Tail D2C telemetry from the built-in endpoint, with system and application properties. Your first debugging tool.", "מציג בזמן אמת את טלמטריית ה-D2C מה-endpoint המובנה, עם ה-properties של המערכת ושל האפליקציה. כלי הדיבוג הראשון שלך.") },
      { cmd: "az iot hub device-twin update -n contoso-iot-hub -d pump-017 --desired '{\"telemetryIntervalSec\":30}'", what: T("Set a desired property; then run <code>az iot hub device-twin show</code> and compare <code>$metadata</code> of desired and reported to see if the device applied it.", "קובע desired property. אחר כך מריצים <code>az iot hub device-twin show</code> ומשווים את ה-<code>$metadata</code> של desired ושל reported כדי לראות אם המכשיר החיל את השינוי.") },
      { cmd: "az iot hub message-route test -n contoso-iot-hub --route-name alarms --body '{\"level\":\"alarm\"}'", what: T("Test a routing query against a sample message before enabling it, so you don't silently stop the flow to the built-in endpoint.", "בודק routing query מול הודעה לדוגמה לפני שמפעילים אותו, כדי לא לעצור בשקט את הזרימה ל-endpoint המובנה.") }
    ],
    mnemonic: T(
      "\"ID, DPS, 4 ways, 4 KB\": every device has its own ID, DPS enrolls it, you talk 4 ways (D2C, C2D, method, twin), and billing counts 4 KB chunks. Basic = one-way.",
      "\"זהות, DPS, 4 דרכים, 4 KB\": לכל מכשיר זהות משלו, DPS רושם אותו, מדברים ב-4 דרכים (D2C, C2D, method, twin), והחיוב סופר יחידות של 4 KB. Basic זה חד-כיווני."
    ),
    pitfalls: [
      T("Adding your first custom route and losing data: once any route exists, messages stop flowing to the built-in endpoint unless you add an explicit route to it (or enable the fallback route, which only catches messages that matched nothing).", "מוסיפים את ה-route הראשון ומאבדים דאטה: ברגע שקיים route כלשהו, ההודעות מפסיקות להגיע ל-endpoint המובנה, אלא אם מוסיפים אליו route מפורש (או מפעילים fallback route, שתופס רק הודעות שלא התאימו לשום route)."),
      T("Routing on $body without setting <code>contentType=application/json</code> and <code>contentEncoding=utf-8</code> on the message: the query can't read the body, so the route never matches.", "Routing לפי $body בלי להגדיר בהודעה <code>contentType=application/json</code> ו-<code>contentEncoding=utf-8</code>: ה-query לא יכול לקרוא את ה-body, וה-route אף פעם לא מתאים."),
      T("Choosing Basic tier to save money and discovering later you need twins or OTA: Basic has no C2D, twins, direct methods or IoT Edge. The upgrade is possible but plan for it.", "בוחרים Basic כדי לחסוך, ומגלים אחר כך שצריך twins או OTA: ב-Basic אין C2D, twins, direct methods או IoT Edge. השדרוג אפשרי, אבל צריך לתכנן אותו."),
      T("Devices with no backoff: after an outage the whole fleet reconnects at once, hits the new-connection throttle and gets 429s, and naive retry loops make it worse.", "מכשירים בלי backoff: אחרי תקלה כל הצי מתחבר מחדש בבת אחת, נתקע ב-throttle של חיבורים חדשים ומקבל 429, ולולאות retry נאיביות רק מחמירות את המצב.")
    ],
    interview: [
      {
        q: T("When do you use a direct method, a C2D message and a desired property?", "מתי משתמשים ב-direct method, בהודעת C2D וב-desired property?"),
        a: T("Direct method: you need an immediate answer from an online device ('reboot now', 'read the sensor') and want to fail fast if it's offline. C2D message: a one-way notification the device can pick up later, with optional delivery feedback; queued per device (max 50). Desired property: long-lived configuration or state the device must converge to, even if it's offline now; the device confirms through reported properties. Rule of thumb: commands = methods, notifications = C2D, state = twins.", "Direct method: צריך תשובה מיידית ממכשיר מחובר ('תעשה reboot עכשיו', 'תקרא את החיישן'), ורוצים להיכשל מהר אם הוא לא מחובר. הודעת C2D: הודעה חד-כיוונית שהמכשיר יכול לאסוף מאוחר יותר, עם feedback אופציונלי על המסירה, בתור נפרד לכל מכשיר (עד 50). Desired property: הגדרה או מצב לטווח ארוך שהמכשיר צריך להגיע אליו, גם אם הוא מנותק עכשיו, והמכשיר מאשר דרך reported properties. כלל אצבע: פקודות הן methods, התראות הן C2D, ומצב הוא twins.")
      },
      {
        q: T("You must onboard 200,000 devices made in a factory that has no internet. How?", "צריך להכניס 200,000 מכשירים שמיוצרים במפעל בלי אינטרנט. איך?"),
        a: T("DPS with an X.509 enrollment group. The factory flashes each device with a unique cert signed by our intermediate CA (keys in a TPM or secure element) plus the DPS global endpoint and ID scope. No per-device registration in advance. On first boot the device calls DPS, DPS validates the chain against the enrollment group, creates the identity on the hub picked by the allocation policy (for example lowest latency across regional hubs), and returns the hub name. Add jittered backoff so a big shipment doesn't hit DPS and hub connection throttles at once, and keep a re-provision policy for moving devices between hubs later.", "DPS עם enrollment group של X.509. המפעל צורב לכל מכשיר תעודה ייחודית שחתומה על ידי ה-intermediate CA שלנו (המפתחות ב-TPM או ב-secure element), ועוד את ה-endpoint הגלובלי של DPS ואת ה-ID scope. אין רישום מראש של כל מכשיר. באתחול הראשון המכשיר פונה ל-DPS, ה-DPS מאמת את השרשרת מול ה-enrollment group, יוצר את הזהות ב-hub שנבחר לפי ה-allocation policy (למשל ה-latency הנמוך ביותר מבין hubs אזוריים) ומחזיר את שם ה-hub. מוסיפים backoff עם jitter כדי שמשלוח גדול לא יפגע בבת אחת ב-throttles של DPS ושל ה-hub, ומגדירים מדיניות re-provisioning כדי שאפשר יהיה להעביר מכשירים בין hubs בהמשך.")
      },
      {
        q: T("Your S1 hub with 3 units has 50,000 devices sending a 6 KB message every minute. Will it fit?", "ב-hub מסוג S1 עם 3 units יש 50,000 מכשירים ששולחים הודעה של 6 KB כל דקה. זה ייכנס?"),
        a: T("No. 6 KB is metered as 2 messages, so 50,000 x 1,440 x 2 = 144 million metered messages a day. 3 S1 units give 1.2 million. Options: batch and compress so each message is under 4 KB and sent less often, or move to S2 (6 million per unit, so about 24 units) or one S3 unit (300 million). Also check the per-second throttle: 50,000 per minute is about 833 sends/s, far above S1's ~100/s for 3 units, so S1 fails on both limits; S3 (6,000/s per unit) fits.", "לא. הודעה של 6 KB נספרת כ-2, אז זה 50,000 כפול 1,440 כפול 2, כלומר 144 מיליון הודעות נספרות ביום. שלושה units של S1 נותנים 1.2 מיליון. האפשרויות: לקבץ ולדחוס כך שכל הודעה תהיה מתחת ל-4 KB ותישלח לעתים רחוקות יותר, או לעבור ל-S2 (6 מיליון לכל unit, כלומר בערך 24 units) או ל-unit אחד של S3 (300 מיליון). צריך לבדוק גם את ה-throttle לשנייה: 50,000 בדקה זה בערך 833 שליחות בשנייה, הרבה מעל בערך 100 בשנייה של S1 עם 3 units. כלומר S1 נכשל בשתי המגבלות, ו-S3 (6,000 בשנייה לכל unit) מתאים.")
      }
    ],
    quiz: [
      {
        q: T("Which feature is NOT available on the IoT Hub Basic tier?", "איזו יכולת לא קיימת בשכבת Basic של IoT Hub?"),
        options: [T("Device-to-cloud telemetry", "טלמטריה מהמכשיר לענן"), T("Message routing", "Message routing"), T("Device twins and direct methods", "Device twins ו-direct methods"), T("DPS provisioning", "Provisioning דרך DPS")],
        answer: 2,
        explain: T("Basic is for one-way D2C solutions: identity, telemetry, routing and DPS. C2D, twins, direct methods and IoT Edge need Standard (or Free).", "Basic מיועד לפתרונות D2C חד-כיווניים: זהויות, טלמטריה, routing ו-DPS. בשביל C2D, twins, direct methods ו-IoT Edge צריך Standard (או Free).")
      },
      {
        q: T("A device sends a 9 KB message to an S1 hub. How many messages does it count against the daily quota?", "מכשיר שולח הודעה של 9 KB ל-hub מסוג S1. כמה הודעות היא נספרת במכסה היומית?"),
        options: [T("3", "3"), T("1", "1"), T("2", "2"), T("9", "9")],
        answer: 0,
        explain: T("Paid tiers meter in 4 KB chunks: 9 KB = 3 chunks (4 + 4 + 1). Free tier meters in 0.5 KB chunks.", "בשכבות בתשלום הספירה ביחידות של 4 KB: הודעה של 9 KB היא 3 יחידות (4 ועוד 4 ועוד 1). בשכבה החינמית הספירה ביחידות של 0.5 KB.")
      },
      {
        q: T("You add a route that sends alarm messages to Service Bus. What happens to the other messages?", "הוספת route ששולח הודעות התראה ל-Service Bus. מה קורה לשאר ההודעות?"),
        options: [T("They keep going to the built-in endpoint automatically", "הן ממשיכות אוטומטית ל-endpoint המובנה"), T("They are sent to Service Bus too", "גם הן נשלחות ל-Service Bus"), T("They are stored in the twin", "הן נשמרות ב-twin"), T("They stop reaching the built-in endpoint unless there's a route to it or the fallback route is on", "הן מפסיקות להגיע ל-endpoint המובנה, אלא אם יש אליו route או שה-fallback route פעיל")],
        answer: 3,
        explain: T("Once any route exists, the built-in endpoint only gets messages from an explicit route or, for unmatched messages, the fallback route. Test routes before enabling them.", "ברגע שקיים route כלשהו, ה-endpoint המובנה מקבל הודעות רק מ-route מפורש או, להודעות שלא התאימו לכלום, מה-fallback route. בודקים routes לפני שמפעילים אותם.")
      },
      {
        q: T("Devices are behind a corporate firewall that only allows outbound 443. Which protocol options still work?", "המכשירים נמצאים מאחורי firewall ארגוני שמאפשר רק יציאה בפורט 443. אילו פרוטוקולים עדיין עובדים?"),
        options: [T("Only MQTT on 8883", "רק MQTT בפורט 8883"), T("MQTT over WebSockets, AMQP over WebSockets, or HTTPS", "MQTT over WebSockets, AMQP over WebSockets או HTTPS"), T("Only AMQP on 5671", "רק AMQP בפורט 5671"), T("None, IoT Hub needs 8883", "אף אחד, IoT Hub חייב 8883")],
        answer: 1,
        explain: T("MQTT uses 8883 and AMQP 5671; their WebSocket variants and HTTPS all use 443. Prefer MQTT over WebSockets so the device keeps server push for C2D.", "MQTT משתמש ב-8883 ו-AMQP ב-5671. הגרסאות שלהם מעל WebSockets ו-HTTPS משתמשות כולן ב-443. עדיף MQTT over WebSockets, כדי שהמכשיר ימשיך לקבל push מהשרת להודעות C2D.")
      }
    ],
    related: ["azure-iot-hub-vs-event-hubs-vs-event-grid", "iot-fleets-ota", "cloud-event-services", "cloud-iam-security", "cloud-secrets-management", "saas-private-connectivity", "staff-kafka-deep"]
  });

  // -------------------------------------------------------------------------
  // 2. Azure Functions and App Service
  INFRA.lessons.push({
    id: "azure-functions-app-service",
    track: "azure",
    order: 8,
    icon: "⚡",
    level: 3,
    minutes: 18,
    title: T(
      "Azure Functions and App Service: Plans, Slots, Networking and Hosting Choices",
      "Azure Functions ו-App Service: plans, slots, רשת ובחירת אירוח"
    ),
    tldr: T(
      "App Service runs web apps on an App Service plan (a set of VMs you pay for whether busy or idle); Functions runs event-driven code, and for new serverless apps the plan to pick is Flex Consumption (the classic Consumption plan is legacy and Linux Consumption is retiring). Use deployment slots for zero-downtime swaps, VNet integration for outbound and a private endpoint for inbound, managed identity plus Key Vault references instead of secrets in App Settings, and move to Container Apps when you want containers.",
      "App Service מריץ אפליקציות web על App Service plan (קבוצת VMs שמשלמים עליה גם כשהיא לא עסוקה). Functions מריץ קוד מונחה אירועים, ולאפליקציות serverless חדשות בוחרים Flex Consumption (ה-Consumption הקלאסי הוא legacy, ו-Linux Consumption פורש). משתמשים ב-deployment slots להחלפה בלי השבתה, ב-VNet integration לתעבורה יוצאת וב-private endpoint לנכנסת, וב-managed identity עם Key Vault references במקום סודות ב-App Settings. כשרוצים קונטיינרים עוברים ל-Container Apps."
    ),
    analogy: T(
      "An App Service plan is renting a floor in an office building: you pay for the floor every month, and every team (app) you put on it shares the desks. Scale up = a bigger floor, scale out = more floors with the same layout. A deployment slot is a fully furnished twin office next door: you set it up, test it, then swap the nameplates on the doors in one move. Functions on Flex Consumption is a coworking day pass: nothing is reserved, you pay for the hours you sit there, and if you want a desk ready the moment you walk in, you pay a little to keep one 'always ready'.",
      "App Service plan זה כמו לשכור קומה בבניין משרדים: משלמים על הקומה כל חודש, וכל הצוותים (אפליקציות) שאתה שם בה חולקים את השולחנות. Scale up זה קומה גדולה יותר, ו-scale out זה עוד קומות באותו מבנה. Deployment slot הוא משרד תאום מרוהט לגמרי בדלת ליד: מכינים אותו, בודקים אותו, ואז מחליפים את השלטים על הדלתות בתנועה אחת. Functions על Flex Consumption הוא כרטיס יומי לחלל עבודה משותף: שום דבר לא שמור לך, משלמים על השעות שישבת, ואם אתה רוצה שולחן מוכן ברגע שאתה נכנס, משלמים קצת כדי להחזיק אחד במצב always ready."
    ),
    sections: [
      {
        h: T("What it is and when to use it", "מה זה ומתי משתמשים בזה"),
        body: T(
`<p>The generic trade-offs of serverless (cold starts, per-ms billing, when a VM is cheaper) are in <a href="#/lesson/cloud-serverless">Serverless</a> and <a href="#/lesson/faas-vs-container-serverless">FaaS vs container serverless</a>. Here is how Azure packages them.</p>
<ul>
<li><strong>App Service</strong> is managed hosting for web apps and APIs (.NET, Java, Node.js, Python, PHP, or a custom container). You get TLS, custom domains, autoscale, deployment slots, built-in auth ("Easy Auth"), and you never patch the OS. It always runs on an <strong>App Service plan</strong>.</li>
<li><strong>Azure Functions</strong> is the event-driven programming model: a function runs when a <strong>trigger</strong> fires (HTTP, timer, queue, Service Bus, Event Hubs, Event Grid, Blob, Cosmos DB change feed...), and <strong>bindings</strong> read and write other services declaratively. It runs on Functions hosting plans, several of which are built on the same App Service infrastructure.</li>
</ul>
<p><strong>Pick something else when:</strong></p>
<ul>
<li>You ship <strong>containers</strong>, run several microservices together, need sidecars, Dapr, KEDA scalers or GPUs: <strong>Azure Container Apps</strong> (it can also host Functions as containers).</li>
<li>You need full Kubernetes control (operators, custom networking, service mesh): <strong>AKS</strong> (see <a href="#/lesson/compute-vm-vs-k8s-vs-serverless">VM vs Kubernetes vs serverless</a>).</li>
<li>A static site with a small API: <strong>Static Web Apps</strong> (see <a href="#/lesson/azure-static-web-apps-deep">Azure Static Web Apps</a>).</li>
<li>Long-running workflows with state, retries and human approvals: <strong>Durable Functions</strong> (below) or a durable execution engine (<a href="#/lesson/arch-durable-execution">Durable execution</a>).</li>
</ul>`,
`<p>השיקולים הכלליים של serverless (cold starts, חיוב לפי מילי-שנייה, מתי VM זול יותר) מוסברים בשיעור <a href="#/lesson/cloud-serverless">Serverless</a> ובשיעור <a href="#/lesson/faas-vs-container-serverless">FaaS מול serverless של קונטיינרים</a>. כאן נראה איך Azure אורזת אותם.</p>
<ul>
<li><strong>App Service</strong> הוא אירוח מנוהל לאפליקציות web ול-APIs (.NET, Java, Node.js, Python, PHP או קונטיינר משלך). מקבלים TLS, דומיינים משלך, autoscale, deployment slots, אימות מובנה ("Easy Auth"), ואף פעם לא עושים patch למערכת ההפעלה. הוא תמיד רץ על <strong>App Service plan</strong>.</li>
<li><strong>Azure Functions</strong> הוא מודל תכנות מונחה אירועים: פונקציה רצה כש-<strong>trigger</strong> נורה (HTTP, timer, queue, Service Bus, Event Hubs, Event Grid, Blob, ה-change feed של Cosmos DB ועוד), ו-<strong>bindings</strong> קוראים וכותבים לשירותים אחרים בצורה הצהרתית. הוא רץ על hosting plans של Functions, שכמה מהם בנויים על אותה תשתית של App Service.</li>
</ul>
<p><strong>בוחרים משהו אחר כש:</strong></p>
<ul>
<li>שולחים <strong>קונטיינרים</strong>, מריצים כמה microservices ביחד, צריכים sidecars, Dapr, scalers של KEDA או GPU: <strong>Azure Container Apps</strong> (הוא יכול גם לארח Functions כקונטיינרים).</li>
<li>צריך שליטה מלאה ב-Kubernetes (operators, רשת מותאמת, service mesh): <strong>AKS</strong> (ראה <a href="#/lesson/compute-vm-vs-k8s-vs-serverless">VM מול Kubernetes מול serverless</a>).</li>
<li>אתר סטטי עם API קטן: <strong>Static Web Apps</strong> (ראה <a href="#/lesson/azure-static-web-apps-deep">Azure Static Web Apps</a>).</li>
<li>תהליכים ארוכים עם state, ניסיונות חוזרים ואישורים של בני אדם: <strong>Durable Functions</strong> (בהמשך) או מנוע durable execution (<a href="#/lesson/arch-durable-execution">Durable execution</a>).</li>
</ul>`
        )
      },
      {
        h: T("The core model: App Service plans, slots and Functions hosting plans", "המודל המרכזי: App Service plans, slots ו-hosting plans של Functions"),
        body: T(
`<p><strong>App Service plan</strong> = OS + region + VM size + instance count. Every app in the plan runs on every instance (unless per-app scaling is on), and slots, WebJobs and diagnostics share those instances too. <strong>Scale up</strong> = change tier or size; <strong>scale out</strong> = more instances (manual, autoscale rules, or automatic scaling on Premium).</p>
<table><tr><th>Tier (as of 2026)</th><th>Compute</th><th>Max instances</th><th>Deployment slots</th><th>Use for</th></tr>
<tr><td>Free, Shared</td><td>Shared VMs, CPU-minute quotas</td><td>1 shared</td><td>None</td><td>Demos only</td></tr>
<tr><td>Basic (B1-B3)</td><td>Dedicated VMs</td><td>3</td><td>Check current limits</td><td>Dev/test, low traffic</td></tr>
<tr><td>Standard (S1-S3)</td><td>Dedicated</td><td>10</td><td>5 per app</td><td>Older production apps</td></tr>
<tr><td>Premium v3 / v4 (P0v3-P5mv4)</td><td>Dedicated, faster CPUs, memory-optimized options, zone redundancy</td><td>30</td><td>20 per app</td><td>The default for production</td></tr>
<tr><td>Isolated v2 (I1v2-I6v2)</td><td>App Service Environment v3 inside your VNet</td><td>100 (more on request)</td><td>20 per app</td><td>Full network isolation, compliance, very large scale</td></tr></table>
<p><strong>Deployment slots</strong> are live apps with their own hostname (<code>contoso-api-staging.azurewebsites.net</code>). Deploy to staging, warm it up, then <strong>swap</strong>: App Service warms the staging instances with production settings, then switches routing, so there is no cold start and no downtime. Settings marked <em>deployment slot setting</em> ("sticky") stay with the slot; everything else moves with the code. Swap back to roll back.</p>
<p><strong>Functions hosting plans:</strong></p>
<table><tr><th>Plan</th><th>Status</th><th>Default / max timeout</th><th>Max scale</th><th>VNet</th><th>Cold start</th></tr>
<tr><td><strong>Flex Consumption</strong></td><td>GA, recommended for new serverless apps (Linux)</td><td>30 min / unbounded</td><td>1,000 instances per function group</td><td>Yes (integration + private endpoint)</td><td>Scales to zero; optional always-ready instances</td></tr>
<tr><td><strong>Premium (EP1-EP3)</strong></td><td>GA</td><td>30 min / unbounded</td><td>100 Windows, 20-100 Linux</td><td>Yes</td><td>None: at least 1 always-ready instance (always billed)</td></tr>
<tr><td><strong>Dedicated</strong> (App Service plan)</td><td>GA</td><td>30 min / unbounded (needs Always On)</td><td>10-30, 100 on ASE</td><td>Yes</td><td>None while Always On</td></tr>
<tr><td><strong>Container Apps</strong></td><td>GA</td><td>30 min / unbounded with min replicas of 1 or more</td><td>Up to 1,000 replicas</td><td>Yes (environment VNet)</td><td>Only when scaled to zero</td></tr>
<tr><td><strong>Consumption</strong></td><td><strong>Legacy</strong>. Windows still supported; Linux Consumption gets no new features or language versions and retires on September 30, 2028</td><td>5 min / 10 min</td><td>200 Windows, 100 Linux</td><td>No</td><td>Yes</td></tr></table>
<p>Whatever the plan, an <strong>HTTP-triggered</strong> function must answer within <strong>230 seconds</strong> (the front-end load balancer's idle timeout). Longer work: return 202 and continue asynchronously (queue + worker, or the Durable Functions async HTTP pattern).</p>`,
`<p><strong>App Service plan</strong> זה מערכת הפעלה, אזור, גודל VM ומספר instances. כל אפליקציה ב-plan רצה על כל ה-instances (אלא אם per-app scaling פעיל), וגם slots, WebJobs ו-diagnostics חולקים את אותם instances. <strong>Scale up</strong> זה להחליף tier או גודל, ו-<strong>scale out</strong> זה עוד instances (ידני, חוקי autoscale, או automatic scaling ב-Premium).</p>
<table><tr><th>Tier (נכון ל-2026)</th><th>Compute</th><th>מקסימום instances</th><th>Deployment slots</th><th>מתאים ל</th></tr>
<tr><td>Free, Shared</td><td>VMs משותפים, מכסות של דקות CPU</td><td>1 משותף</td><td>אין</td><td>הדגמות בלבד</td></tr>
<tr><td>Basic (B1-B3)</td><td>VMs ייעודיים</td><td>3</td><td>תבדוק את המגבלות העדכניות</td><td>Dev ו-test, תעבורה נמוכה</td></tr>
<tr><td>Standard (S1-S3)</td><td>ייעודי</td><td>10</td><td>5 לכל אפליקציה</td><td>אפליקציות פרודקשן ותיקות</td></tr>
<tr><td>Premium v3 / v4 (P0v3-P5mv4)</td><td>ייעודי, מעבדים מהירים יותר, אפשרויות עם הרבה זיכרון, zone redundancy</td><td>30</td><td>20 לכל אפליקציה</td><td>ברירת המחדל לפרודקשן</td></tr>
<tr><td>Isolated v2 (I1v2-I6v2)</td><td>App Service Environment v3 בתוך ה-VNet שלך</td><td>100 (יותר בבקשה)</td><td>20 לכל אפליקציה</td><td>בידוד רשת מלא, רגולציה, scale גדול מאוד</td></tr></table>
<p><strong>Deployment slots</strong> הם אפליקציות חיות עם hostname משלהן (<code>contoso-api-staging.azurewebsites.net</code>). עושים deploy ל-staging, מחממים אותו, ואז עושים <strong>swap</strong>: ה-App Service מחמם את ה-instances של staging עם ההגדרות של פרודקשן ורק אז מחליף את הניתוב, כך שאין cold start ואין השבתה. הגדרות שמסומנות כ-<em>deployment slot setting</em> ("דביקות") נשארות עם ה-slot, וכל השאר זז יחד עם הקוד. Rollback הוא פשוט swap חזרה.</p>
<p><strong>Hosting plans של Functions:</strong></p>
<table><tr><th>Plan</th><th>סטטוס</th><th>Timeout ברירת מחדל ומקסימום</th><th>Scale מקסימלי</th><th>VNet</th><th>Cold start</th></tr>
<tr><td><strong>Flex Consumption</strong></td><td>GA, המומלץ לאפליקציות serverless חדשות (Linux)</td><td>30 דקות, בלי תקרה</td><td>1,000 instances לכל function group</td><td>כן (integration ו-private endpoint)</td><td>יורד לאפס, עם instances אופציונליים במצב always ready</td></tr>
<tr><td><strong>Premium (EP1-EP3)</strong></td><td>GA</td><td>30 דקות, בלי תקרה</td><td>100 ב-Windows, 20 עד 100 ב-Linux</td><td>כן</td><td>אין: לפחות instance אחד תמיד מוכן (ותמיד בחיוב)</td></tr>
<tr><td><strong>Dedicated</strong> (App Service plan)</td><td>GA</td><td>30 דקות, בלי תקרה (צריך Always On)</td><td>10 עד 30, ו-100 ב-ASE</td><td>כן</td><td>אין כל עוד Always On פעיל</td></tr>
<tr><td><strong>Container Apps</strong></td><td>GA</td><td>30 דקות, בלי תקרה כשמינימום ה-replicas הוא 1 ומעלה</td><td>עד 1,000 replicas</td><td>כן (ה-VNet של ה-environment)</td><td>רק כשיורדים לאפס</td></tr>
<tr><td><strong>Consumption</strong></td><td><strong>Legacy</strong>. ב-Windows עדיין נתמך. Linux Consumption לא מקבל יכולות או גרסאות שפה חדשות, ופורש ב-30 בספטמבר 2028</td><td>5 דקות, מקסימום 10</td><td>200 ב-Windows, 100 ב-Linux</td><td>לא</td><td>כן</td></tr></table>
<p>לא משנה באיזה plan, פונקציה עם <strong>HTTP trigger</strong> חייבת לענות תוך <strong>230 שניות</strong> (ה-idle timeout של ה-load balancer שמלפנים). לעבודה ארוכה יותר מחזירים 202 וממשיכים באופן אסינכרוני (תור ו-worker, או דפוס ה-async HTTP של Durable Functions).</p>`
        )
      },
      {
        h: T("Hands-on: triggers, bindings, a slot swap and Bicep", "Hands-on: triggers, bindings, swap של slot ו-Bicep"),
        body: T(
`<p>A Python function app (v2 programming model): an HTTP trigger that drops work on a queue through an <strong>output binding</strong>, and a queue trigger that processes it. No SDK code for the queue: the binding does it.</p>
<pre>import json, logging
import azure.functions as func

app = func.FunctionApp()

@app.route(route="orders", methods=["POST"], auth_level=func.AuthLevel.FUNCTION)
@app.queue_output(arg_name="out", queue_name="orders", connection="Jobs")
def submit(req: func.HttpRequest, out: func.Out[str]) -&gt; func.HttpResponse:
    out.set(req.get_body().decode())
    return func.HttpResponse(status_code=202)       # answer fast, work async

@app.queue_trigger(arg_name="msg", queue_name="orders", connection="Jobs")
def process(msg: func.QueueMessage) -&gt; None:
    order = json.loads(msg.get_body())
    logging.info("processing %s", order["id"])     # throw = retry, then poison queue</pre>
<p>The <code>connection="Jobs"</code> prefix means "read settings that start with <code>Jobs__</code>". With identity-based connections you set <code>Jobs__queueServiceUri</code> and give the app's managed identity <em>Storage Queue Data Contributor</em>: no key anywhere.</p>
<pre># Flex Consumption app with a system-assigned identity
az functionapp create -g rg-app -n contoso-orders-fn --storage-account contosofnstore \\
  --flexconsumption-location westeurope --runtime python --runtime-version 3.12 \\
  --assign-identity [system]
func azure functionapp publish contoso-orders-fn

# App Service: staging slot, deploy, swap, roll back by swapping again
az webapp deployment slot create -g rg-app -n contoso-api --slot staging
az webapp deploy -g rg-app -n contoso-api --slot staging --src-path app.zip --type zip
az webapp deployment slot swap -g rg-app -n contoso-api --slot staging --target-slot production</pre>
<p>Bicep: a Premium v3 plan, a web app with managed identity, VNet integration for outbound, a Key Vault reference in App Settings, and a staging slot:</p>
<pre>resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-contoso-api'
  location: location
  sku: { name: 'P1v3', capacity: 3 }
  kind: 'linux'
  properties: { reserved: true, zoneRedundant: true }
}

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'contoso-api'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    virtualNetworkSubnetId: appSubnetId          // outbound only: VNet integration
    siteConfig: {
      linuxFxVersion: 'PYTHON|3.12'
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      healthCheckPath: '/healthz'
      appSettings: [
        { name: 'DB_PASSWORD', value: '@Microsoft.KeyVault(SecretUri=https://kv-contoso.vault.azure.net/secrets/db-password/)' }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appInsightsConnectionString }
      ]
    }
  }
}

resource staging 'Microsoft.Web/sites/slots@2023-12-01' = {
  parent: app
  name: 'staging'
  location: location
  properties: { serverFarmId: plan.id }
}</pre>`,
`<p>אפליקציית Functions ב-Python (מודל התכנות v2): HTTP trigger שמכניס עבודה לתור דרך <strong>output binding</strong>, ו-queue trigger שמעבד אותה. אין קוד SDK בשביל התור: ה-binding עושה את זה.</p>
<pre>import json, logging
import azure.functions as func

app = func.FunctionApp()

@app.route(route="orders", methods=["POST"], auth_level=func.AuthLevel.FUNCTION)
@app.queue_output(arg_name="out", queue_name="orders", connection="Jobs")
def submit(req: func.HttpRequest, out: func.Out[str]) -&gt; func.HttpResponse:
    out.set(req.get_body().decode())
    return func.HttpResponse(status_code=202)       # answer fast, work async

@app.queue_trigger(arg_name="msg", queue_name="orders", connection="Jobs")
def process(msg: func.QueueMessage) -&gt; None:
    order = json.loads(msg.get_body())
    logging.info("processing %s", order["id"])     # throw = retry, then poison queue</pre>
<p>הקידומת <code>connection="Jobs"</code> אומרת "תקרא הגדרות שמתחילות ב-<code>Jobs__</code>". עם connections מבוססי זהות מגדירים <code>Jobs__queueServiceUri</code> ונותנים ל-managed identity של האפליקציה את התפקיד <em>Storage Queue Data Contributor</em>, ואין מפתח בשום מקום.</p>
<pre># Flex Consumption app with a system-assigned identity
az functionapp create -g rg-app -n contoso-orders-fn --storage-account contosofnstore \\
  --flexconsumption-location westeurope --runtime python --runtime-version 3.12 \\
  --assign-identity [system]
func azure functionapp publish contoso-orders-fn

# App Service: staging slot, deploy, swap, roll back by swapping again
az webapp deployment slot create -g rg-app -n contoso-api --slot staging
az webapp deploy -g rg-app -n contoso-api --slot staging --src-path app.zip --type zip
az webapp deployment slot swap -g rg-app -n contoso-api --slot staging --target-slot production</pre>
<p>ב-Bicep: plan מסוג Premium v3, אפליקציית web עם managed identity, VNet integration לתעבורה יוצאת, Key Vault reference ב-App Settings ו-slot של staging:</p>
<pre>resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-contoso-api'
  location: location
  sku: { name: 'P1v3', capacity: 3 }
  kind: 'linux'
  properties: { reserved: true, zoneRedundant: true }
}

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'contoso-api'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    virtualNetworkSubnetId: appSubnetId          // outbound only: VNet integration
    siteConfig: {
      linuxFxVersion: 'PYTHON|3.12'
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      healthCheckPath: '/healthz'
      appSettings: [
        { name: 'DB_PASSWORD', value: '@Microsoft.KeyVault(SecretUri=https://kv-contoso.vault.azure.net/secrets/db-password/)' }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appInsightsConnectionString }
      ]
    }
  }
}

resource staging 'Microsoft.Web/sites/slots@2023-12-01' = {
  parent: app
  name: 'staging'
  location: location
  properties: { serverFarmId: plan.id }
}</pre>`
        )
      },
      {
        h: T("Security and networking: identity, Key Vault references, inbound vs outbound", "אבטחה ורשת: זהות, Key Vault references, נכנס מול יוצא"),
        body: T(
`<p><strong>The networking rule people get wrong: the two features point in opposite directions.</strong></p>
<table><tr><th></th><th>VNet integration</th><th>Private endpoint</th></tr>
<tr><td>Direction</td><td><strong>Outbound</strong>: the app calls into your VNet (SQL on a private endpoint, an internal API, on-prem over VPN)</td><td><strong>Inbound</strong>: clients in your VNet reach the app on a private IP</td></tr>
<tr><td>Needs</td><td>A dedicated subnet delegated to <code>Microsoft.Web/serverFarms</code> (plan for /26 so scale-out doesn't run out of IPs)</td><td>A subnet for the private endpoint NIC + a <code>privatelink.azurewebsites.net</code> private DNS zone</td></tr>
<tr><td>Does NOT do</td><td>Make the app private: it still has a public hostname</td><td>Route the app's own outbound calls into the VNet</td></tr></table>
<p>A fully private app needs <strong>both</strong>, plus public network access disabled. Remember the deploy path: once the SCM (Kudu) site is private, your CI runner must be inside the network or use a self-hosted agent.</p>
<ul>
<li><strong>Managed identity</strong> (system- or user-assigned) for every call to Azure: Storage, Service Bus, SQL, Key Vault. Functions trigger connections support identity too (the <code>__serviceUri</code> / <code>__fullyQualifiedNamespace</code> settings).</li>
<li><strong>Key Vault references</strong>: an App Setting whose value is <code>@Microsoft.KeyVault(SecretUri=...)</code> is resolved by the platform using the app's identity (it needs <em>Key Vault Secrets User</em>). Leave out the version to pick up rotations automatically (refreshed within 24 hours, or on restart). Your code just reads an environment variable.</li>
<li><strong>App Settings are environment variables</strong>, encrypted at rest, visible to anyone with Contributor on the app. Put secrets in Key Vault and reference them; never in <code>appsettings.json</code> in the repo.</li>
<li><strong>Hardening defaults:</strong> HTTPS only, minimum TLS 1.2, FTP disabled, SCM basic auth disabled, access restrictions on the SCM site, Easy Auth (Entra ID) in front of internal apps, and function keys treated as secrets (prefer Entra auth or API Management in front).</li>
</ul>
<p>More on secrets in <a href="#/lesson/cloud-secrets-management">Secrets management in the cloud</a>.</p>`,
`<p><strong>כלל הרשת שאנשים מפספסים: שתי היכולות מצביעות לכיוונים הפוכים.</strong></p>
<table><tr><th></th><th>VNet integration</th><th>Private endpoint</th></tr>
<tr><td>כיוון</td><td><strong>יוצא</strong>: האפליקציה קוראת לתוך ה-VNet שלך (SQL על private endpoint, API פנימי, on-prem דרך VPN)</td><td><strong>נכנס</strong>: לקוחות בתוך ה-VNet מגיעים לאפליקציה על IP פרטי</td></tr>
<tr><td>צריך</td><td>Subnet ייעודי עם delegation ל-<code>Microsoft.Web/serverFarms</code> (תתכנן /26 כדי ש-scale out לא יגמור את ה-IPs)</td><td>Subnet בשביל ה-NIC של ה-private endpoint, ו-private DNS zone בשם <code>privatelink.azurewebsites.net</code></td></tr>
<tr><td>לא עושה</td><td>לא הופך את האפליקציה לפרטית: עדיין יש לה hostname ציבורי</td><td>לא מנתב את הקריאות היוצאות של האפליקציה לתוך ה-VNet</td></tr></table>
<p>אפליקציה פרטית לגמרי צריכה <strong>את שתיהן</strong>, ועוד כיבוי של הגישה מהרשת הציבורית. תזכור את מסלול ה-deploy: ברגע שאתר ה-SCM (Kudu) פרטי, ה-runner של ה-CI חייב להיות בתוך הרשת או להשתמש ב-self-hosted agent.</p>
<ul>
<li><strong>Managed identity</strong> (system-assigned או user-assigned) לכל קריאה לשירות של Azure: Storage, Service Bus, SQL, Key Vault. גם ה-connections של triggers ב-Functions תומכים בזהות (ההגדרות <code>__serviceUri</code> או <code>__fullyQualifiedNamespace</code>).</li>
<li><strong>Key Vault references</strong>: הגדרה ב-App Settings שהערך שלה הוא <code>@Microsoft.KeyVault(SecretUri=...)</code> נפתרת על ידי הפלטפורמה עם הזהות של האפליקציה (היא צריכה את התפקיד <em>Key Vault Secrets User</em>). בלי מספר גרסה, החלפות של הסוד נקלטות אוטומטית (תוך 24 שעות, או ב-restart). הקוד שלך פשוט קורא משתנה סביבה.</li>
<li><strong>App Settings הם משתני סביבה</strong>, מוצפנים ב-rest, וגלויים לכל מי שיש לו Contributor על האפליקציה. סודות שמים ב-Key Vault ומפנים אליהם, ואף פעם לא ב-<code>appsettings.json</code> בתוך ה-repo.</li>
<li><strong>ברירות מחדל להקשחה:</strong> רק HTTPS, TLS 1.2 לפחות, FTP כבוי, basic auth של SCM כבוי, access restrictions על אתר ה-SCM, Easy Auth (Entra ID) לפני אפליקציות פנימיות, ו-function keys שמתייחסים אליהם כסודות (עדיף אימות של Entra או API Management מלפנים).</li>
</ul>
<p>עוד על סודות בשיעור <a href="#/lesson/cloud-secrets-management">ניהול סודות בענן</a>.</p>`
        )
      },
      {
        h: T("Scale, reliability and cost: cold starts, timeouts, Durable Functions", "Scale, אמינות ועלות: cold starts, timeouts ו-Durable Functions"),
        body: T(
`<ul>
<li><strong>Scaling:</strong> App Service scales the whole plan (autoscale on CPU, memory, HTTP queue length or a schedule). Functions on Flex Consumption scales <em>per function</em>: HTTP triggers scale together, each queue or Event Hubs trigger scales on its own backlog, and you tune per-instance concurrency. Event Hubs triggers can't use more instances than partitions.</li>
<li><strong>Cold starts:</strong> Flex Consumption and Consumption scale to zero; the first request pays for host start and your imports. Fixes: always-ready instances (Flex), Premium (at least one warm instance), Dedicated with Always On, or Container Apps with <code>minReplicas: 1</code>. Keep packages small and move heavy init out of the hot path.</li>
<li><strong>Durable Functions:</strong> orchestrator functions written as normal code (call activity A, fan out to B x 100, wait for an external event or a timer of days) whose state is checkpointed to a storage backend (Azure Storage by default, MSSQL, or the managed <em>Durable Task Scheduler</em>). The orchestrator replays from history, so it must be deterministic: no <code>datetime.now()</code>, no random, no direct I/O inside it. This is how you escape the 230-second HTTP limit and the 10-minute Consumption limit.</li>
<li><strong>Reliability:</strong> zone redundancy on Premium v3/v4 and Isolated v2 plans (at least 2-3 instances, set at creation in most regions), and on Flex Consumption where supported. Multi-region = two apps in two regions behind Front Door or Traffic Manager; App Service has no built-in cross-region failover. Use a <code>healthCheckPath</code> so bad instances are pulled out of rotation.</li>
</ul>
<p><strong>Cost levers:</strong> one plan can host many small apps (density), but a noisy app hurts its neighbours. Slots are free but run on the same instances. Premium Functions bill for the always-ready instance 24/7. The classic surprise bills: an over-provisioned Premium plan left running for a hackathon project, autoscale with no max (a retry storm becomes 30 instances), and a poison message retried forever on a queue trigger.</p>
<p><strong>Alert on:</strong> HTTP 5xx and response time (p95), plan CPU and memory percentage, Functions execution failures and queue/Event Hubs backlog age, and instance count against the plan maximum.</p>`,
`<ul>
<li><strong>Scaling:</strong> App Service מגדיל את כל ה-plan (autoscale לפי CPU, זיכרון, אורך תור ה-HTTP או לפי לוח זמנים). Functions על Flex Consumption עושה scale <em>לכל פונקציה בנפרד</em>: כל ה-HTTP triggers גדלים יחד, כל trigger של queue או של Event Hubs גדל לפי ה-backlog שלו, ואפשר לכוונן את ה-concurrency לכל instance. ב-trigger של Event Hubs אי אפשר להשתמש ביותר instances ממספר ה-partitions.</li>
<li><strong>Cold starts:</strong> Flex Consumption ו-Consumption יורדים לאפס, והבקשה הראשונה משלמת על עליית ה-host ועל ה-imports שלך. הפתרונות: instances במצב always ready (ב-Flex), Premium (לפחות instance חם אחד), Dedicated עם Always On, או Container Apps עם <code>minReplicas: 1</code>. שומרים על חבילות קטנות ומוציאים אתחול כבד מהמסלול החם.</li>
<li><strong>Durable Functions:</strong> פונקציות orchestrator שנכתבות כקוד רגיל (תקרא ל-activity A, תפצל ל-100 קריאות של B, תחכה לאירוע חיצוני או ל-timer של כמה ימים), וה-state שלהן נשמר ב-checkpoints ב-backend של אחסון (Azure Storage כברירת מחדל, MSSQL, או ה-<em>Durable Task Scheduler</em> המנוהל). ה-orchestrator משחזר את עצמו מההיסטוריה, ולכן הוא חייב להיות דטרמיניסטי: בלי <code>datetime.now()</code>, בלי random ובלי I/O ישיר בתוכו. ככה בורחים ממגבלת 230 השניות של HTTP וממגבלת 10 הדקות של Consumption.</li>
<li><strong>אמינות:</strong> zone redundancy ב-plans של Premium v3/v4 ו-Isolated v2 (לפחות 2 עד 3 instances, ברוב האזורים נקבע ביצירה), וב-Flex Consumption איפה שזה נתמך. Multi-region זה שתי אפליקציות בשני אזורים מאחורי Front Door או Traffic Manager. ל-App Service אין failover מובנה בין אזורים. מגדירים <code>healthCheckPath</code> כדי ש-instances בעייתיים יוצאו מהסבב.</li>
</ul>
<p><strong>מנופי עלות:</strong> plan אחד יכול לארח הרבה אפליקציות קטנות (צפיפות), אבל אפליקציה רועשת פוגעת בשכנות. Slots לא עולים כסף, אבל רצים על אותם instances. ב-Premium של Functions משלמים על ה-instance שתמיד מוכן, 24/7. החשבונות המפתיעים הקלאסיים: plan של Premium גדול מדי שנשאר דולק אחרי פרויקט hackathon, autoscale בלי מקסימום (סערת retries הופכת ל-30 instances), והודעת poison שמנסים אותה שוב ושוב בלי סוף ב-queue trigger.</p>
<p><strong>מה לנטר ולהתריע עליו:</strong> שגיאות HTTP 5xx וזמן תגובה (p95), אחוז CPU וזיכרון של ה-plan, כשלונות ריצה ב-Functions וגיל ה-backlog בתור או ב-Event Hubs, ומספר ה-instances ביחס למקסימום של ה-plan.</p>`
        )
      },
      {
        h: T("Equivalents in other clouds", "המקבילים בעננים האחרים"),
        body: T(
`<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>App Service</td><td>Elastic Beanstalk, App Runner</td><td>App Engine, Cloud Run</td><td>App Service bills a plan of VMs that many apps can share; Cloud Run bills per request/instance time</td></tr>
<tr><td>Functions (Flex Consumption)</td><td>Lambda</td><td>Cloud Run functions</td><td>Lambda caps a run at 30 minutes; Flex has no enforced max (but HTTP still answers within 230 s)</td></tr>
<tr><td>Triggers and bindings</td><td>Event source mappings + SDK calls</td><td>Eventarc triggers + SDK calls</td><td>Azure output/input bindings remove client code for common services</td></tr>
<tr><td>Durable Functions</td><td>Step Functions</td><td>Workflows</td><td>Durable is code-first (orchestrator in your language), Step Functions is state-machine JSON first</td></tr>
<tr><td>Deployment slots</td><td>Lambda aliases + weighted versions; Beanstalk blue/green</td><td>Cloud Run traffic splitting by revision</td><td>Slots are full apps with their own hostname and sticky settings</td></tr>
<tr><td>Container Apps</td><td>App Runner, ECS on Fargate</td><td>Cloud Run</td><td>Container Apps adds KEDA scalers and Dapr out of the box</td></tr></table>
<p><strong>Migrating from Lambda:</strong> handler signature becomes a Functions decorator; event source mappings become triggers; IAM execution roles become managed identity + RBAC; Lambda layers become packages in the deployment; provisioned concurrency maps to Flex always-ready instances. The usual surprise: Azure's HTTP 230-second ceiling versus API Gateway's integration timeout, and that Functions shares one host process per instance across many invocations (concurrency per instance is greater than 1 by default), so global state and connection pools behave differently.</p>`,
`<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>App Service</td><td>Elastic Beanstalk, App Runner</td><td>App Engine, Cloud Run</td><td>ב-App Service משלמים על plan של VMs שהרבה אפליקציות חולקות. ב-Cloud Run משלמים לפי זמן בקשה או instance</td></tr>
<tr><td>Functions (Flex Consumption)</td><td>Lambda</td><td>Cloud Run functions</td><td>Lambda מגביל ריצה ל-30 דקות. ב-Flex אין מקסימום שנאכף (אבל HTTP עדיין חייב לענות תוך 230 שניות)</td></tr>
<tr><td>Triggers ו-bindings</td><td>Event source mappings וקריאות SDK</td><td>Triggers של Eventarc וקריאות SDK</td><td>ה-bindings של Azure חוסכים קוד client לשירותים נפוצים</td></tr>
<tr><td>Durable Functions</td><td>Step Functions</td><td>Workflows</td><td>Durable הוא code-first (ה-orchestrator בשפה שלך), ו-Step Functions מתחיל ממכונת מצבים ב-JSON</td></tr>
<tr><td>Deployment slots</td><td>Lambda aliases עם גרסאות משוקללות, blue/green ב-Beanstalk</td><td>פיצול תעבורה לפי revision ב-Cloud Run</td><td>Slots הם אפליקציות מלאות עם hostname משלהן והגדרות דביקות</td></tr>
<tr><td>Container Apps</td><td>App Runner, ECS על Fargate</td><td>Cloud Run</td><td>ב-Container Apps יש scalers של KEDA ו-Dapr מובנים</td></tr></table>
<p><strong>מעבר מ-Lambda:</strong> ה-handler הופך ל-decorator של Functions, event source mappings הופכים ל-triggers, ה-IAM execution roles הופכים ל-managed identity עם RBAC, Lambda layers הופכים לחבילות בתוך ה-deployment, ו-provisioned concurrency מקביל ל-instances במצב always ready ב-Flex. ההפתעה הרגילה: תקרת 230 השניות של HTTP ב-Azure מול ה-integration timeout של API Gateway, וזה שב-Functions תהליך host אחד לכל instance משרת הרבה הפעלות (ה-concurrency לכל instance גדול מ-1 כברירת מחדל), ולכן state גלובלי ו-connection pools מתנהגים אחרת.</p>`
        )
      }
    ],
    diagram:
`            Front Door / App Gateway (WAF)
                        |
                 private endpoint   (INBOUND)
                        v
   +------------ App Service plan P1v3 x 3 (zone redundant) ------------+
   |  contoso-api [production]  <--swap-->  contoso-api [staging]       |
   |      | managed identity                                            |
   +------|-------------------------------------------------------------+
          | VNet integration (OUTBOUND, subnet delegated to Microsoft.Web)
          v
   Key Vault (secret refs)   SQL (private endpoint)   Service Bus
                                                          |
                                         Functions (Flex Consumption)
                                         queue trigger -> output binding`,
    handsOn: [
      { cmd: "az appservice plan create -g rg-app -n plan-contoso-api --sku P1v3 --is-linux --number-of-workers 3 --zone-redundant", what: T("Create a zone-redundant Premium v3 Linux plan with 3 instances: the usual production baseline.", "יוצר plan של Premium v3 ב-Linux עם zone redundancy ו-3 instances: נקודת הפתיחה הרגילה לפרודקשן.") },
      { cmd: "az webapp deployment slot swap -g rg-app -n contoso-api --slot staging --target-slot production", what: T("Swap staging into production after warm-up. Run it again to roll back.", "עושה swap של staging לפרודקשן אחרי החימום. מריצים שוב כדי לעשות rollback.") },
      { cmd: "az webapp vnet-integration add -g rg-app -n contoso-api --vnet vnet-app --subnet snet-appsvc-out", what: T("Give the app outbound access into a VNet. It does not make the app private: add a private endpoint for that.", "נותן לאפליקציה גישה יוצאת לתוך VNet. זה לא הופך את האפליקציה לפרטית: בשביל זה מוסיפים private endpoint.") },
      { cmd: "az functionapp config appsettings set -g rg-app -n contoso-orders-fn --settings \"Jobs__queueServiceUri=https://contosojobs.queue.core.windows.net\"", what: T("Switch a trigger connection to managed identity: no key, just the service URI plus an RBAC role for the app's identity.", "מעביר connection של trigger ל-managed identity: בלי מפתח, רק ה-URI של השירות ותפקיד RBAC לזהות של האפליקציה.") },
      { cmd: "az functionapp list-flexconsumption-locations --output table", what: T("List regions where Flex Consumption is available before you design around it.", "מציג את האזורים שבהם Flex Consumption זמין, לפני שבונים עליו.") }
    ],
    mnemonic: T(
      "\"Plan pays, slot swaps, Flex flexes\": the plan is what you pay for, slots are how you deploy, Flex Consumption is the serverless default. And: integration goes OUT, private endpoint comes IN.",
      "\"ה-plan משלם, ה-slot מחליף, Flex מתגמש\": על ה-plan משלמים, דרך slots עושים deploy, ו-Flex Consumption הוא ברירת המחדל ל-serverless. ועוד: integration זה החוצה, private endpoint זה פנימה."
    ),
    pitfalls: [
      T("Thinking VNet integration makes the app private. It only routes outbound traffic into the VNet; inbound still comes over the public hostname until you add a private endpoint and disable public access.", "לחשוב ש-VNet integration הופך את האפליקציה לפרטית. הוא רק מנתב תעבורה יוצאת לתוך ה-VNet. התעבורה הנכנסת עדיין מגיעה דרך ה-hostname הציבורי, עד שמוסיפים private endpoint ומכבים גישה ציבורית."),
      T("Swapping a slot without marking per-environment settings as slot settings: the staging connection string moves into production with the code.", "לעשות swap בלי לסמן הגדרות של סביבה כ-slot settings: ה-connection string של staging עובר לפרודקשן יחד עם הקוד."),
      T("Building a long HTTP function and hitting the 230-second front-end timeout, even on Premium with an unbounded functionTimeout. Return 202 and continue in a queue or a Durable orchestration.", "לבנות פונקציית HTTP ארוכה ולהיתקע ב-timeout של 230 שניות, גם ב-Premium עם functionTimeout בלי תקרה. מחזירים 202 וממשיכים בתור או ב-orchestration של Durable."),
      T("Starting new apps on the legacy Consumption plan (or Linux Consumption, which is retiring). New serverless apps go on Flex Consumption.", "להתחיל אפליקציות חדשות על Consumption הישן (או על Linux Consumption, שפורש). אפליקציות serverless חדשות הולכות ל-Flex Consumption.")
    ],
    interview: [
      {
        q: T("A web app on App Service must call an Azure SQL database that only has a private endpoint, and must itself be reachable only from the corporate network. What do you configure?", "אפליקציית web ב-App Service צריכה לקרוא ל-Azure SQL שיש לו רק private endpoint, והיא עצמה צריכה להיות נגישה רק מהרשת הארגונית. מה מגדירים?"),
        a: T("Two things, one per direction. Outbound: VNet integration into a subnet delegated to Microsoft.Web/serverFarms, with the privatelink.database.windows.net DNS zone linked to that VNet so the SQL name resolves to the private IP. Inbound: a private endpoint for the app in a VNet peered to the corporate network (or via the hub), the privatelink.azurewebsites.net DNS zone, and public network access disabled. Then make the deploy path work (CI agent inside the network) and use managed identity to SQL instead of a password.", "שני דברים, אחד לכל כיוון. יוצא: VNet integration לתוך subnet עם delegation ל-Microsoft.Web/serverFarms, עם DNS zone בשם privatelink.database.windows.net שמחובר ל-VNet הזה, כדי שהשם של ה-SQL ייפתר ל-IP הפרטי. נכנס: private endpoint לאפליקציה ב-VNet שמחובר ב-peering לרשת הארגונית (או דרך ה-hub), DNS zone בשם privatelink.azurewebsites.net, וכיבוי של הגישה הציבורית. אחר כך מוודאים שמסלול ה-deploy עובד (CI agent בתוך הרשת) ומשתמשים ב-managed identity מול ה-SQL במקום סיסמה.")
      },
      {
        q: T("Flex Consumption, Premium or Container Apps for a new event-driven service?", "Flex Consumption, Premium או Container Apps לשירות חדש מונחה אירועים?"),
        a: T("Flex Consumption by default: scales to zero, per-function scaling up to 1,000 instances, VNet support, always-ready instances if cold starts matter, pay per use. Premium when you need Windows, very steady load where paying for warm instances is cheaper, or several apps sharing pre-warmed capacity. Container Apps when you want a container image, custom OS dependencies, GPUs, Dapr or KEDA scalers, or the service lives next to other containerized microservices. If the team already runs AKS and wants one platform, Functions in containers on AKS with KEDA is also valid.", "Flex Consumption כברירת מחדל: יורד לאפס, scale לכל פונקציה עד 1,000 instances, תמיכה ב-VNet, instances במצב always ready אם cold starts חשובים, ותשלום לפי שימוש. Premium כשצריך Windows, עומס מאוד יציב שבו זול יותר לשלם על instances חמים, או כמה אפליקציות שחולקות קיבולת מחוממת. Container Apps כשרוצים container image, תלויות מותאמות במערכת ההפעלה, GPU, Dapr או scalers של KEDA, או כשהשירות חי ליד microservices אחרים בקונטיינרים. אם הצוות כבר מריץ AKS ורוצה פלטפורמה אחת, גם Functions בקונטיינרים על AKS עם KEDA זו אפשרות טובה.")
      },
      {
        q: T("How does a deployment slot swap avoid downtime, and what can still go wrong?", "איך swap של deployment slot נמנע מהשבתה, ומה עדיין יכול להשתבש?"),
        a: T("The platform applies production's settings to the staging instances, restarts and warms them (you can set a warm-up path), and only then flips the routing rules, so production traffic never hits a cold instance; rollback is another swap. What goes wrong: non-sticky settings move with the code (staging DB string in production), schema changes that aren't backward compatible break the old version after rollback, warm-up that doesn't touch the slow paths, and long-lived connections (WebSockets) that are cut at the switch.", "הפלטפורמה מחילה את ההגדרות של פרודקשן על ה-instances של staging, מאתחלת ומחממת אותם (אפשר להגדיר נתיב warm-up), ורק אז מחליפה את חוקי הניתוב, כך שתעבורת פרודקשן אף פעם לא מגיעה ל-instance קר. Rollback הוא עוד swap. מה משתבש: הגדרות לא דביקות עוברות עם הקוד (ה-connection string של DB של staging מגיע לפרודקשן), שינויי schema שלא תואמים לאחור שוברים את הגרסה הישנה אחרי rollback, warm-up שלא נוגע במסלולים האיטיים, וחיבורים ארוכים (WebSockets) שנחתכים ברגע ההחלפה.")
      }
    ],
    quiz: [
      {
        q: T("Which feature lets an App Service app reach a database on a private IP inside your VNet?", "איזו יכולת מאפשרת לאפליקציה ב-App Service להגיע ל-database על IP פרטי בתוך ה-VNet שלך?"),
        options: [T("Private endpoint on the app", "Private endpoint על האפליקציה"), T("Access restrictions", "Access restrictions"), T("VNet integration", "VNet integration"), T("A deployment slot", "Deployment slot")],
        answer: 2,
        explain: T("VNet integration is for outbound calls from the app into the VNet. A private endpoint on the app is for inbound traffic to the app.", "VNet integration מיועד לקריאות יוצאות מהאפליקציה לתוך ה-VNet. Private endpoint על האפליקציה מיועד לתעבורה נכנסת אליה.")
      },
      {
        q: T("Which Functions hosting plan does Microsoft recommend for new serverless function apps as of 2026?", "איזה hosting plan של Functions ש-Microsoft ממליצה עליו לאפליקציות serverless חדשות, נכון ל-2026?"),
        options: [T("Flex Consumption", "Flex Consumption"), T("Consumption (Linux)", "Consumption (Linux)"), T("Dedicated Free tier", "Dedicated בשכבת Free"), T("Isolated v1", "Isolated v1")],
        answer: 0,
        explain: T("Consumption is a legacy plan; Linux Consumption gets no new features and retires on September 30, 2028. Flex Consumption is the serverless default.", "Consumption הוא plan מסוג legacy. Linux Consumption לא מקבל יכולות חדשות ופורש ב-30 בספטמבר 2028. Flex Consumption הוא ברירת המחדל ל-serverless.")
      },
      {
        q: T("An HTTP-triggered function on a Premium plan with functionTimeout set to unbounded runs for 5 minutes. What does the caller see?", "פונקציה עם HTTP trigger ב-Premium, עם functionTimeout בלי תקרה, רצה 5 דקות. מה הקורא רואה?"),
        options: [T("A normal 200 after 5 minutes", "200 רגיל אחרי 5 דקות"), T("A 202 automatically", "202 אוטומטית"), T("Nothing, the function is killed at 30 seconds", "כלום, הפונקציה נהרגת אחרי 30 שניות"), T("A timeout after about 230 seconds, while the function may keep running", "Timeout אחרי בערך 230 שניות, בזמן שהפונקציה אולי ממשיכה לרוץ")],
        answer: 3,
        explain: T("The front-end load balancer closes HTTP requests after 230 seconds regardless of the plan. Use the async pattern (202 + status endpoint) or a queue.", "ה-load balancer שמלפנים סוגר בקשות HTTP אחרי 230 שניות בלי קשר ל-plan. משתמשים בדפוס האסינכרוני (202 ועוד endpoint של סטטוס) או בתור.")
      },
      {
        q: T("What happens to an App Setting marked as a deployment slot setting during a swap?", "מה קורה ב-swap להגדרה ב-App Settings שמסומנת כ-deployment slot setting?"),
        options: [T("It moves to production with the code", "היא עוברת לפרודקשן עם הקוד"), T("It stays with its slot", "היא נשארת ב-slot שלה"), T("It is deleted", "היא נמחקת"), T("It is copied to every slot", "היא מועתקת לכל ה-slots")],
        answer: 1,
        explain: T("Sticky (slot) settings stay with the slot, so production keeps its own connection strings and flags while the code moves.", "הגדרות דביקות נשארות עם ה-slot, כך שפרודקשן שומר את ה-connection strings וה-flags שלו בזמן שהקוד עובר.")
      }
    ],
    related: ["cloud-serverless", "faas-vs-container-serverless", "compute-vm-vs-k8s-vs-serverless", "arch-durable-execution", "azure-static-web-apps-deep", "cloud-secrets-management", "cloud-iam-security", "saas-private-connectivity", "cloud-cicd"]
  });

  // -------------------------------------------------------------------------
  // 3. Azure Monitor, Log Analytics and Azure Data Explorer
  INFRA.lessons.push({
    id: "azure-monitor-log-analytics",
    track: "azure",
    order: 9,
    icon: "📈",
    level: 3,
    minutes: 20,
    title: T(
      "Azure Monitor, Log Analytics and Azure Data Explorer: Metrics, Logs, KQL and Cost",
      "Azure Monitor, Log Analytics ו-Azure Data Explorer: metrics, לוגים, KQL ועלות"
    ),
    tldr: T(
      "Azure Monitor has two stores: metrics (cheap, near real time, numeric) and logs in a Log Analytics workspace (tables you query with KQL). Data gets in through diagnostic settings (per resource, easy to forget), data collection rules with the Azure Monitor Agent, and Application Insights via OpenTelemetry. You pay mostly per GB ingested, so choose table plans (Analytics, Basic, Auxiliary), filter in DCR transformations and set retention per table. For very high-volume custom telemetry, put it straight into Azure Data Explorer, the Kusto engine underneath.",
      "ל-Azure Monitor יש שני מאגרים: metrics (זולים, כמעט בזמן אמת, מספריים) ולוגים ב-Log Analytics workspace (טבלאות ששואלים עליהן ב-KQL). הדאטה נכנס דרך diagnostic settings (לכל משאב בנפרד, וקל לשכוח), data collection rules עם ה-Azure Monitor Agent, ו-Application Insights דרך OpenTelemetry. משלמים בעיקר לפי GB שנכנס, ולכן בוחרים table plans (Analytics, Basic, Auxiliary), מסננים ב-DCR transformations ומגדירים retention לכל טבלה. טלמטריה מותאמת בנפח גבוה מאוד שמים ישירות ב-Azure Data Explorer, מנוע ה-Kusto שיושב מתחת."
    ),
    analogy: T(
      "Azure Monitor is a hospital's monitoring system. Metrics are the bedside monitors: a few numbers (pulse, blood pressure) updated every minute, cheap to keep and perfect for alarms. Logs are the patient files in the records room (the Log Analytics workspace): every note, test and event, searchable by a skilled clerk who speaks KQL. Diagnostic settings are the forms that tell each ward to send its paperwork to the records room; forget the form and that ward's history never arrives. Table plans are filing choices: the active cabinet by the nurses' desk (Analytics), the basement archive (Basic, Auxiliary). Azure Data Explorer is the research institute next door that runs the same filing system at a scale no single hospital needs.",
      "Azure Monitor הוא מערך הניטור של בית חולים. Metrics הם המוניטורים ליד המיטה: כמה מספרים (דופק, לחץ דם) שמתעדכנים כל דקה, זולים לשמירה ומושלמים להתראות. הלוגים הם התיקים הרפואיים בארכיון (ה-Log Analytics workspace): כל הערה, בדיקה ואירוע, וכל אחד מהם אפשר למצוא דרך פקיד מיומן שמדבר KQL. Diagnostic settings הם הטפסים שאומרים לכל מחלקה לשלוח את הניירת לארכיון. שוכחים את הטופס, וההיסטוריה של המחלקה הזו אף פעם לא מגיעה. Table plans הם החלטות תיוק: הארון הפעיל ליד עמדת האחיות (Analytics), והארכיון במרתף (Basic, Auxiliary). Azure Data Explorer הוא מכון המחקר הסמוך, שמריץ את אותה שיטת תיוק בקנה מידה שאף בית חולים בודד לא צריך."
    ),
    sections: [
      {
        h: T("What it is and when to use it", "מה זה ומתי משתמשים בזה"),
        body: T(
`<p>The theory of metrics, logs and traces is in <a href="#/lesson/obs-metrics">Metrics</a>, <a href="#/lesson/obs-logs">Logs</a> and <a href="#/lesson/obs-traces">Traces</a>, and the vendor landscape in <a href="#/lesson/obs-landscape">The observability landscape</a>. This lesson is Azure's built-in stack.</p>
<ul>
<li><strong>Azure Monitor Metrics:</strong> a time-series store. Platform metrics for every Azure resource are collected automatically, with no setup, at 1-minute granularity and kept for 93 days. Fast, cheap, the right source for most alerts.</li>
<li><strong>Azure Monitor Logs:</strong> a <strong>Log Analytics workspace</strong> holding tables (<code>AzureActivity</code>, <code>AppRequests</code>, <code>ContainerLogV2</code>, <code>Syslog</code>, your own <code>*_CL</code>) queried with <strong>KQL</strong>. Nothing lands here unless you send it.</li>
<li><strong>Application Insights:</strong> APM (requests, dependencies, exceptions, traces, availability tests). Workspace-based only: its data lives in <code>App*</code> tables in a workspace.</li>
<li><strong>Azure Managed Prometheus + Managed Grafana:</strong> for Kubernetes and Prometheus-style metrics (an Azure Monitor workspace, a different resource from a Log Analytics workspace).</li>
<li><strong>Azure Data Explorer (ADX):</strong> the Kusto engine itself as a cluster you run. Same KQL, your own schema, ingestion and retention policies.</li>
</ul>
<p><strong>Use Log Analytics</strong> for Azure resource logs, VM and container logs, security (Microsoft Sentinel runs on a workspace) and app telemetry. <strong>Pick something else when:</strong> you ingest terabytes a day of custom telemetry and need cheap long retention and full control (ADX, or Fabric Eventhouse, which uses the same engine), your org has standardized on Datadog, Grafana Cloud or Elastic (export through diagnostic settings to Event Hubs), or you need metrics only (Prometheus).</p>`,
`<p>התאוריה של metrics, לוגים ו-traces נמצאת בשיעורים <a href="#/lesson/obs-metrics">Metrics</a>, <a href="#/lesson/obs-logs">לוגים</a> ו-<a href="#/lesson/obs-traces">Traces</a>, ומפת הספקים בשיעור <a href="#/lesson/obs-landscape">נוף ה-observability</a>. השיעור הזה עוסק ב-stack המובנה של Azure.</p>
<ul>
<li><strong>Azure Monitor Metrics:</strong> מאגר time-series. ה-platform metrics של כל משאב ב-Azure נאספים אוטומטית, בלי הגדרה, ברזולוציה של דקה, ונשמרים 93 ימים. מהיר, זול, והמקור הנכון לרוב ההתראות.</li>
<li><strong>Azure Monitor Logs:</strong> <strong>Log Analytics workspace</strong> שמחזיק טבלאות (<code>AzureActivity</code>, <code>AppRequests</code>, <code>ContainerLogV2</code>, <code>Syslog</code>, וטבלאות <code>*_CL</code> משלך) ששואלים עליהן ב-<strong>KQL</strong>. שום דבר לא נוחת כאן אם לא שולחים אותו.</li>
<li><strong>Application Insights:</strong> APM (בקשות, dependencies, exceptions, traces, בדיקות זמינות). רק במודל workspace-based: הדאטה שלו יושב בטבלאות <code>App*</code> בתוך workspace.</li>
<li><strong>Azure Managed Prometheus ו-Managed Grafana:</strong> ל-Kubernetes ול-metrics בסגנון Prometheus (משאב בשם Azure Monitor workspace, שהוא לא אותו דבר כמו Log Analytics workspace).</li>
<li><strong>Azure Data Explorer (ADX):</strong> מנוע ה-Kusto עצמו, כ-cluster שאתה מריץ. אותה שפת KQL, עם schema, ingestion ומדיניות retention משלך.</li>
</ul>
<p><strong>משתמשים ב-Log Analytics</strong> ללוגים של משאבי Azure, ללוגים של VMs וקונטיינרים, לאבטחה (Microsoft Sentinel רץ על workspace) ולטלמטריה של אפליקציות. <strong>בוחרים משהו אחר כש:</strong> מכניסים טרה-בייטים ביום של טלמטריה מותאמת וצריכים retention ארוך וזול ושליטה מלאה (ADX, או Fabric Eventhouse שמשתמש באותו מנוע), כשהארגון כבר התיישר על Datadog, Grafana Cloud או Elastic (מייצאים דרך diagnostic settings ל-Event Hubs), או כשצריך רק metrics (Prometheus).</p>`
        )
      },
      {
        h: T("The core model: workspaces, collection paths and table plans", "המודל המרכזי: workspaces, מסלולי איסוף ו-table plans"),
        body: T(
`<p><strong>Four ways data gets into a workspace:</strong></p>
<ul>
<li><strong>Diagnostic settings</strong> (per resource): send a resource's <em>resource logs</em> (Key Vault audit, AKS <code>kube-audit-admin</code>, SQL, Front Door access logs...) and metrics to a workspace, a Storage account or Event Hubs. <strong>Nothing is on by default</strong>, and each resource needs its own setting (up to 5 per resource). Choose <em>resource-specific</em> tables over the old shared <code>AzureDiagnostics</code> table. At scale, enforce them with Azure Policy (<code>DeployIfNotExists</code>).</li>
<li><strong>Azure Monitor Agent (AMA) + data collection rules (DCRs)</strong> for VMs, Arc servers and scale sets: the DCR says what to collect (Syslog facilities, Windows events, perf counters, text logs) and where to send it, and can <strong>transform</strong> with KQL on the way in (drop columns, filter rows, mask data). AMA replaced the legacy Log Analytics agent (MMA/OMS), which was retired in August 2024.</li>
<li><strong>Logs Ingestion API</strong> for your own apps and pipelines, writing to custom <code>*_CL</code> tables through a DCR (the old HTTP Data Collector API is deprecated).</li>
<li><strong>Application Insights</strong> SDKs and the OpenTelemetry distro (below), plus the <strong>Activity log</strong> (subscription-level control-plane events: who deleted what), exported with a subscription diagnostic setting.</li>
</ul>
<p><strong>Table plans and retention (as of 2026):</strong></p>
<table><tr><th></th><th>Analytics</th><th>Basic</th><th>Auxiliary</th></tr>
<tr><td>Best for</td><td>High-value data: dashboards, alerts, investigations</td><td>Troubleshooting data you query now and then</td><td>Verbose, audit and compliance logs you rarely query</td></tr>
<tr><td>Ingestion price</td><td>Standard (31 days of retention included)</td><td>Reduced</td><td>Minimal</td></tr>
<tr><td>Query cost</td><td>Included</td><td>Charged per GB scanned</td><td>Charged per GB scanned, slower</td></tr>
<tr><td>Alerts</td><td>All alert types</td><td>Simple log alerts only</td><td>No</td></tr>
<tr><td>Interactive retention</td><td>30 days default (90 for Sentinel and App Insights tables), up to 2 years</td><td>30 days</td><td>Queryable for its whole total retention</td></tr>
<tr><td>Total retention (long-term)</td><td colspan="3">Up to 12 years, at a low per-GB retention price; older Analytics/Basic data is read with search jobs or restore</td></tr></table>
<p>Workspace design: as few workspaces as you can (one per region and environment is common), because cross-workspace queries and RBAC are harder than one big workspace. Split when data residency, separate billing or very different access requires it.</p>`,
`<p><strong>ארבע דרכים שבהן דאטה נכנס ל-workspace:</strong></p>
<ul>
<li><strong>Diagnostic settings</strong> (לכל משאב): שולחים את ה-<em>resource logs</em> של המשאב (audit של Key Vault, <code>kube-audit-admin</code> של AKS, SQL, לוגי גישה של Front Door ועוד) ואת ה-metrics שלו ל-workspace, ל-Storage account או ל-Event Hubs. <strong>שום דבר לא פעיל כברירת מחדל</strong>, ולכל משאב צריך setting משלו (עד 5 למשאב). בוחרים טבלאות <em>resource-specific</em> ולא את הטבלה המשותפת הישנה <code>AzureDiagnostics</code>. בקנה מידה גדול אוכפים אותם עם Azure Policy (<code>DeployIfNotExists</code>).</li>
<li><strong>Azure Monitor Agent (AMA) ו-data collection rules (DCRs)</strong> ל-VMs, לשרתי Arc ול-scale sets: ה-DCR קובע מה לאסוף (facilities של Syslog, אירועי Windows, perf counters, קבצי לוג טקסט) ולאן לשלוח, ויכול לעשות <strong>transform</strong> ב-KQL בדרך פנימה (להוריד עמודות, לסנן שורות, להסתיר מידע). AMA החליף את ה-Log Analytics agent הישן (MMA או OMS), שפרש באוגוסט 2024.</li>
<li><strong>Logs Ingestion API</strong> לאפליקציות ול-pipelines שלך, שכותבים לטבלאות מותאמות <code>*_CL</code> דרך DCR (ה-HTTP Data Collector API הישן הוא deprecated).</li>
<li><strong>Application Insights</strong> דרך SDKs וה-distro של OpenTelemetry (בהמשך), ועוד ה-<strong>Activity log</strong> (אירועי control plane ברמת ה-subscription: מי מחק מה), שמייצאים עם diagnostic setting של ה-subscription.</li>
</ul>
<p><strong>Table plans ו-retention (נכון ל-2026):</strong></p>
<table><tr><th></th><th>Analytics</th><th>Basic</th><th>Auxiliary</th></tr>
<tr><td>מתאים ל</td><td>דאטה בעל ערך גבוה: דשבורדים, התראות, חקירות</td><td>דאטה לתחקור תקלות ששואלים עליו מדי פעם</td><td>לוגים מפורטים, audit ו-compliance ששואלים עליהם לעתים רחוקות</td></tr>
<tr><td>מחיר ingestion</td><td>רגיל (כולל 31 ימי retention)</td><td>מופחת</td><td>מינימלי</td></tr>
<tr><td>עלות שאילתה</td><td>כלולה</td><td>חיוב לפי GB שנסרק</td><td>חיוב לפי GB שנסרק, ויותר איטי</td></tr>
<tr><td>התראות</td><td>כל סוגי ההתראות</td><td>רק simple log alerts</td><td>אין</td></tr>
<tr><td>Retention אינטראקטיבי</td><td>30 ימים כברירת מחדל (90 לטבלאות של Sentinel ו-App Insights), עד שנתיים</td><td>30 ימים</td><td>אפשר לשאול לאורך כל תקופת ה-retention</td></tr>
<tr><td>Retention כולל (לטווח ארוך)</td><td colspan="3">עד 12 שנים, במחיר retention נמוך לכל GB. דאטה ישן של Analytics ו-Basic קוראים עם search jobs או restore</td></tr></table>
<p>תכנון workspaces: כמה שפחות (אחד לכל אזור וסביבה זה נפוץ), כי שאילתות בין workspaces ו-RBAC קשים יותר מאשר workspace אחד גדול. מפצלים כשדרישות של data residency, חיוב נפרד או הרשאות שונות מאוד מחייבות את זה.</p>`
        )
      },
      {
        h: T("Hands-on: KQL you will actually use, plus CLI, Bicep and SDK", "Hands-on: KQL שבאמת תשתמש בו, ועוד CLI, Bicep ו-SDK"),
        body: T(
`<p>KQL is a pipeline: a table, then operators separated by <code>|</code>. Five queries cover most of on-call:</p>
<pre>// 1. p50/p95/p99 latency per operation, 5-minute bins, as a chart
AppRequests
| where TimeGenerated &gt; ago(6h)
| summarize p50=percentile(DurationMs, 50), p95=percentile(DurationMs, 95),
            p99=percentile(DurationMs, 99) by bin(TimeGenerated, 5m)
| render timechart

// 2. Error rate per cloud role (service)
AppRequests
| where TimeGenerated &gt; ago(1h)
| summarize total=count(), failed=countif(Success == false) by AppRoleName
| extend errorRate = round(100.0 * failed / total, 2)
| order by errorRate desc

// 3. Join failed requests to the exceptions they threw
AppRequests
| where TimeGenerated &gt; ago(30m) and Success == false
| join kind=inner (AppExceptions | where TimeGenerated &gt; ago(30m)) on OperationId
| summarize count() by OperationName, ExceptionType, OuterMessage
| top 10 by count_

// 4. Who deleted resources in the last day (Activity log)
AzureActivity
| where TimeGenerated &gt; ago(1d) and OperationNameValue endswith "/DELETE"
      and ActivityStatusValue == "Success"
| project TimeGenerated, Caller, ResourceGroup, _ResourceId

// 5. What is costing money: billable GB per table, last 30 days
Usage
| where TimeGenerated &gt; ago(30d) and IsBillable == true
| summarize GB = sum(Quantity) / 1024 by DataType
| order by GB desc</pre>
<p>CLI: create a workspace, send a Key Vault's audit logs to it, and move a noisy table to Basic:</p>
<pre>az monitor log-analytics workspace create -g rg-obs -n law-contoso-prod-weu --retention-time 30
az monitor diagnostic-settings create -n to-law --resource "$KV_ID" --workspace "$LAW_ID" \\
  --export-to-resource-specific true --logs '[{"category":"AuditEvent","enabled":true}]'
az monitor log-analytics workspace table update -g rg-obs --workspace-name law-contoso-prod-weu \\
  -n ContainerLogV2 --plan Basic
az monitor log-analytics query -w "$LAW_GUID" --analytics-query "AppRequests | take 5"</pre>
<p>Bicep: workspace + workspace-based Application Insights + a diagnostic setting on an existing Key Vault:</p>
<pre>resource law 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'law-contoso-prod-weu'
  location: location
  properties: { sku: { name: 'PerGB2018' }, retentionInDays: 30, workspaceCapping: { dailyQuotaGb: 50 } }
}

resource appi 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-contoso-api'
  location: location
  kind: 'web'
  properties: { Application_Type: 'web', WorkspaceResourceId: law.id, DisableLocalAuth: true }
}

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: 'kv-contoso' }

resource kvDiag 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-law'
  scope: kv
  properties: {
    workspaceId: law.id
    logAnalyticsDestinationType: 'Dedicated'      // resource-specific tables
    logs: [ { categoryGroup: 'audit', enabled: true } ]
    metrics: [ { category: 'AllMetrics', enabled: true } ]
  }
}</pre>
<p>App telemetry with OpenTelemetry (Python). For new apps Microsoft now points to the <strong>Microsoft OpenTelemetry Distro</strong> (<code>pip install microsoft-opentelemetry</code>); the earlier <em>Azure Monitor OpenTelemetry Distro</em> (<code>azure-monitor-opentelemetry</code>, <code>configure_azure_monitor()</code>) keeps working. Both read <code>APPLICATIONINSIGHTS_CONNECTION_STRING</code>:</p>
<pre>from microsoft.opentelemetry import use_microsoft_opentelemetry
use_microsoft_opentelemetry(enable_azure_monitor=True, logger_name="orders")

# query logs from code with the azure-monitor-query SDK and Entra ID
from datetime import timedelta
from azure.identity import DefaultAzureCredential
from azure.monitor.query import LogsQueryClient
client = LogsQueryClient(DefaultAzureCredential())
res = client.query_workspace(WORKSPACE_ID, "AppRequests | summarize count() by ResultCode",
                             timespan=timedelta(hours=1))</pre>`,
`<p>KQL הוא pipeline: טבלה, ואחריה אופרטורים שמופרדים ב-<code>|</code>. חמש שאילתות מכסות את רוב ה-on-call:</p>
<pre>// 1. p50/p95/p99 latency per operation, 5-minute bins, as a chart
AppRequests
| where TimeGenerated &gt; ago(6h)
| summarize p50=percentile(DurationMs, 50), p95=percentile(DurationMs, 95),
            p99=percentile(DurationMs, 99) by bin(TimeGenerated, 5m)
| render timechart

// 2. Error rate per cloud role (service)
AppRequests
| where TimeGenerated &gt; ago(1h)
| summarize total=count(), failed=countif(Success == false) by AppRoleName
| extend errorRate = round(100.0 * failed / total, 2)
| order by errorRate desc

// 3. Join failed requests to the exceptions they threw
AppRequests
| where TimeGenerated &gt; ago(30m) and Success == false
| join kind=inner (AppExceptions | where TimeGenerated &gt; ago(30m)) on OperationId
| summarize count() by OperationName, ExceptionType, OuterMessage
| top 10 by count_

// 4. Who deleted resources in the last day (Activity log)
AzureActivity
| where TimeGenerated &gt; ago(1d) and OperationNameValue endswith "/DELETE"
      and ActivityStatusValue == "Success"
| project TimeGenerated, Caller, ResourceGroup, _ResourceId

// 5. What is costing money: billable GB per table, last 30 days
Usage
| where TimeGenerated &gt; ago(30d) and IsBillable == true
| summarize GB = sum(Quantity) / 1024 by DataType
| order by GB desc</pre>
<p>ב-CLI: יוצרים workspace, שולחים אליו את לוגי ה-audit של Key Vault, ומעבירים טבלה רועשת ל-Basic:</p>
<pre>az monitor log-analytics workspace create -g rg-obs -n law-contoso-prod-weu --retention-time 30
az monitor diagnostic-settings create -n to-law --resource "$KV_ID" --workspace "$LAW_ID" \\
  --export-to-resource-specific true --logs '[{"category":"AuditEvent","enabled":true}]'
az monitor log-analytics workspace table update -g rg-obs --workspace-name law-contoso-prod-weu \\
  -n ContainerLogV2 --plan Basic
az monitor log-analytics query -w "$LAW_GUID" --analytics-query "AppRequests | take 5"</pre>
<p>ב-Bicep: workspace, Application Insights במודל workspace-based, ו-diagnostic setting על Key Vault קיים:</p>
<pre>resource law 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'law-contoso-prod-weu'
  location: location
  properties: { sku: { name: 'PerGB2018' }, retentionInDays: 30, workspaceCapping: { dailyQuotaGb: 50 } }
}

resource appi 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-contoso-api'
  location: location
  kind: 'web'
  properties: { Application_Type: 'web', WorkspaceResourceId: law.id, DisableLocalAuth: true }
}

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: 'kv-contoso' }

resource kvDiag 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-law'
  scope: kv
  properties: {
    workspaceId: law.id
    logAnalyticsDestinationType: 'Dedicated'      // resource-specific tables
    logs: [ { categoryGroup: 'audit', enabled: true } ]
    metrics: [ { category: 'AllMetrics', enabled: true } ]
  }
}</pre>
<p>טלמטריה של אפליקציה עם OpenTelemetry (ב-Python). לאפליקציות חדשות Microsoft מפנה עכשיו ל-<strong>Microsoft OpenTelemetry Distro</strong> (<code>pip install microsoft-opentelemetry</code>). ה-<em>Azure Monitor OpenTelemetry Distro</em> הקודם (<code>azure-monitor-opentelemetry</code> עם <code>configure_azure_monitor()</code>) ממשיך לעבוד. שניהם קוראים את <code>APPLICATIONINSIGHTS_CONNECTION_STRING</code>:</p>
<pre>from microsoft.opentelemetry import use_microsoft_opentelemetry
use_microsoft_opentelemetry(enable_azure_monitor=True, logger_name="orders")

# query logs from code with the azure-monitor-query SDK and Entra ID
from datetime import timedelta
from azure.identity import DefaultAzureCredential
from azure.monitor.query import LogsQueryClient
client = LogsQueryClient(DefaultAzureCredential())
res = client.query_workspace(WORKSPACE_ID, "AppRequests | summarize count() by ResultCode",
                             timespan=timedelta(hours=1))</pre>`
        )
      },
      {
        h: T("Security and networking", "אבטחה ורשת"),
        body: T(
`<ul>
<li><strong>Access model:</strong> workspace-context (Log Analytics Reader on the workspace sees every table) versus <strong>resource-context</strong> (a team with Reader on its own resource group sees only its resources' rows, with the workspace access mode set to "use resource or workspace permissions"). Add <strong>table-level RBAC</strong> to hide sensitive tables (<code>SigninLogs</code>, security data) from app teams.</li>
<li><strong>Logs contain secrets and PII</strong> (headers, query strings, connection strings in exceptions). Mask or drop them in a DCR transformation before ingestion; once ingested, purging is slow and manual.</li>
<li><strong>Private Link:</strong> an <strong>Azure Monitor Private Link Scope (AMPLS)</strong> groups workspaces and App Insights components behind private endpoints. Its DNS is shared and global-ish: one AMPLS per DNS/network is the safe rule, otherwise one VNet's private DNS breaks ingestion for another. Set ingestion and query access modes to private only when everything is inside.</li>
<li><strong>Entra ID instead of keys:</strong> disable local auth on Application Insights so only identities with <em>Monitoring Metrics Publisher</em> can send telemetry; the AMA uses the VM's managed identity; the Logs Ingestion API uses an app or managed identity with a role on the DCR.</li>
<li><strong>Encryption:</strong> data is encrypted at rest with Microsoft-managed keys; customer-managed keys (and Lockbox) need a <strong>dedicated cluster</strong> with a commitment tier.</li>
<li><strong>Tamper evidence:</strong> export the Activity log and security-relevant resource logs to a separate workspace (or immutable Storage) owned by the security team, so an attacker with Contributor can't delete the evidence.</li>
</ul>`,
`<ul>
<li><strong>מודל הרשאות:</strong> workspace-context (מי שיש לו Log Analytics Reader על ה-workspace רואה כל טבלה) מול <strong>resource-context</strong> (צוות עם Reader על ה-resource group שלו רואה רק את השורות של המשאבים שלו, כשמצב הגישה של ה-workspace הוא "use resource or workspace permissions"). מוסיפים <strong>RBAC ברמת טבלה</strong> כדי להסתיר טבלאות רגישות (<code>SigninLogs</code>, דאטה של אבטחה) מצוותי אפליקציה.</li>
<li><strong>יש בלוגים סודות ו-PII</strong> (headers, query strings, connection strings בתוך exceptions). מסתירים או מורידים אותם ב-DCR transformation לפני ה-ingestion. אחרי שהדאטה נכנס, מחיקה (purge) היא תהליך איטי וידני.</li>
<li><strong>Private Link:</strong> <strong>Azure Monitor Private Link Scope (AMPLS)</strong> מקבץ workspaces ורכיבי App Insights מאחורי private endpoints. ה-DNS שלו משותף וכמעט גלובלי: הכלל הבטוח הוא AMPLS אחד לכל רשת ו-DNS, אחרת ה-private DNS של VNet אחד שובר את ה-ingestion של VNet אחר. מגדירים מצבי גישה פרטיים בלבד ל-ingestion ולשאילתות רק כשהכל בפנים.</li>
<li><strong>Entra ID במקום מפתחות:</strong> מכבים local auth ב-Application Insights, כך שרק זהויות עם התפקיד <em>Monitoring Metrics Publisher</em> יכולות לשלוח טלמטריה. ה-AMA משתמש ב-managed identity של ה-VM, וה-Logs Ingestion API עובד עם זהות של אפליקציה או managed identity שיש לה תפקיד על ה-DCR.</li>
<li><strong>הצפנה:</strong> הדאטה מוצפן ב-rest עם מפתחות ש-Microsoft מנהלת. מפתחות של הלקוח (וגם Lockbox) דורשים <strong>dedicated cluster</strong> עם commitment tier.</li>
<li><strong>הגנה מפני מחיקת ראיות:</strong> מייצאים את ה-Activity log ואת לוגי המשאבים הרלוונטיים לאבטחה ל-workspace נפרד (או ל-Storage שאי אפשר לשנות) שבבעלות צוות האבטחה, כדי שתוקף עם Contributor לא יוכל למחוק את הראיות.</li>
</ul>`
        )
      },
      {
        h: T("Scale, reliability and cost: alerts, the surprise bill and the levers", "Scale, אמינות ועלות: התראות, החשבון המפתיע והמנופים"),
        body: T(
`<p><strong>Alerts:</strong></p>
<ul>
<li><strong>Metric alerts:</strong> evaluated every minute on platform or custom metrics, support dynamic thresholds and multiple resources per rule. Cheapest and fastest: use them first.</li>
<li><strong>Log search alerts:</strong> a KQL query run on a schedule (for example every 5 minutes over the last 15). Flexible (joins, any table), but slower, billed per rule and frequency, and subject to ingestion latency (typically minutes).</li>
<li><strong>Activity log alerts</strong> (resource deleted, Service Health incidents) and <strong>Prometheus rule groups</strong> for AKS.</li>
<li><strong>Action groups</strong> say who and how (email, SMS, push, webhook, Logic App, Function, ITSM, an Event Hub for PagerDuty-style tools). <strong>Alert processing rules</strong> suppress or reroute during maintenance windows. Alerting philosophy (symptoms, not causes) is in <a href="#/lesson/obs-alerting">Alerting</a>.</li>
</ul>
<p><strong>Where the bill comes from:</strong> mostly <strong>GB ingested into Analytics tables</strong>. Classic surprises: AKS <code>kube-audit</code> (every read) instead of <code>kube-audit-admin</code>; container stdout at debug level; Application Insights with no sampling on a busy API; the same logs sent twice (two diagnostic settings, or <code>AzureDiagnostics</code> plus resource-specific); a Function logging every message body.</p>
<p><strong>Levers, in the order to pull them:</strong></p>
<ol>
<li>Find the top tables with the <code>Usage</code> query, then fix the source (log level, categories).</li>
<li>Filter and trim in <strong>DCR transformations</strong> (drop columns and rows before you pay).</li>
<li>Move verbose tables to <strong>Basic</strong> or <strong>Auxiliary</strong>; keep Analytics for what you alert and dashboard on.</li>
<li>Sampling in Application Insights (fixed-rate or rate-limited in OpenTelemetry).</li>
<li>Per-table retention: 30 days interactive plus long-term retention for compliance, instead of 2 years of Analytics everywhere. <strong>Summary rules</strong> keep aggregates cheaply.</li>
<li>A <strong>commitment tier</strong> (starting at 100 GB/day) once volume is steady, and a <strong>daily cap</strong> as a safety net (it stops ingestion, so alert before it hits).</li>
</ol>
<p><strong>Reliability:</strong> a workspace is regional; <strong>workspace replication</strong> (Analytics and Basic tables) gives a secondary region you can switch to. Ingestion is not instant: expect latency of a few minutes, so a log alert on a 5-minute window can miss late data.</p>
<p><strong>Watch the watcher:</strong> alert on daily ingestion GB versus a baseline, the <code>Operation</code> table (ingestion and DCR errors), "daily cap reached", and agent heartbeats (<code>Heartbeat</code> table) from VMs that stopped reporting.</p>`,
`<p><strong>התראות:</strong></p>
<ul>
<li><strong>Metric alerts:</strong> נבדקות כל דקה על platform metrics או custom metrics, תומכות ב-dynamic thresholds ובכמה משאבים לחוק אחד. הכי זולות ומהירות, אז מתחילים בהן.</li>
<li><strong>Log search alerts:</strong> שאילתת KQL שרצה לפי לוח זמנים (למשל כל 5 דקות על 15 הדקות האחרונות). גמישות (joins, כל טבלה), אבל איטיות יותר, מחויבות לפי חוק ותדירות, ותלויות ב-latency של ה-ingestion (בדרך כלל דקות).</li>
<li><strong>Activity log alerts</strong> (משאב נמחק, תקלות ב-Service Health) ו-<strong>Prometheus rule groups</strong> ל-AKS.</li>
<li><strong>Action groups</strong> קובעים למי ואיך (מייל, SMS, push, webhook, Logic App, Function, ITSM, Event Hub לכלים בסגנון PagerDuty). <strong>Alert processing rules</strong> משתיקים או מנתבים מחדש בחלונות תחזוקה. הפילוסופיה של התראות (סימפטומים ולא סיבות) מוסברת בשיעור <a href="#/lesson/obs-alerting">Alerting</a>.</li>
</ul>
<p><strong>מאיפה מגיע החשבון:</strong> בעיקר מ-<strong>GB שנכנס לטבלאות Analytics</strong>. ההפתעות הקלאסיות: <code>kube-audit</code> של AKS (כל קריאה) במקום <code>kube-audit-admin</code>, stdout של קונטיינרים ברמת debug, Application Insights בלי sampling על API עמוס, אותם לוגים שנשלחים פעמיים (שני diagnostic settings, או <code>AzureDiagnostics</code> יחד עם resource-specific), ו-Function שכותבת ללוג את ה-body של כל הודעה.</p>
<p><strong>המנופים, לפי הסדר שבו מושכים בהם:</strong></p>
<ol>
<li>מוצאים את הטבלאות הגדולות עם השאילתה על <code>Usage</code>, ומתקנים במקור (רמת לוג, קטגוריות).</li>
<li>מסננים ומקצצים ב-<strong>DCR transformations</strong> (מורידים עמודות ושורות לפני שמשלמים).</li>
<li>מעבירים טבלאות מפורטות ל-<strong>Basic</strong> או ל-<strong>Auxiliary</strong>, ומשאירים ב-Analytics רק את מה שמתריעים עליו ומציגים בדשבורדים.</li>
<li>Sampling ב-Application Insights (בקצב קבוע, או מוגבל קצב ב-OpenTelemetry).</li>
<li>Retention לכל טבלה: 30 ימים אינטראקטיביים ועוד retention לטווח ארוך בשביל compliance, במקום שנתיים של Analytics בכל מקום. <strong>Summary rules</strong> שומרים סיכומים בזול.</li>
<li><strong>Commitment tier</strong> (מתחיל ב-100 GB ביום) כשהנפח יציב, ו-<strong>daily cap</strong> כרשת ביטחון (הוא עוצר את ה-ingestion, אז מתריעים לפני שמגיעים אליו).</li>
</ol>
<p><strong>אמינות:</strong> workspace הוא אזורי. <strong>Workspace replication</strong> (לטבלאות Analytics ו-Basic) נותן אזור משני שאפשר לעבור אליו. ה-ingestion לא מיידי: צריך לצפות ל-latency של כמה דקות, ולכן log alert על חלון של 5 דקות יכול לפספס דאטה שהגיע באיחור.</p>
<p><strong>לנטר את מי שמנטר:</strong> מתריעים על נפח ה-ingestion היומי ביחס ל-baseline, על טבלת <code>Operation</code> (שגיאות ingestion ו-DCR), על "daily cap reached", ועל heartbeats של agents (טבלת <code>Heartbeat</code>) מ-VMs שהפסיקו לדווח.</p>`
        )
      },
      {
        h: T("Azure Data Explorer, and equivalents in other clouds", "Azure Data Explorer, והמקבילים בעננים האחרים"),
        body: T(
`<p><strong>Azure Data Explorer (ADX)</strong> is the Kusto engine that Log Analytics, Application Insights and Microsoft's security products are built on, offered as your own cluster. A <strong>cluster</strong> (VMs you size, or autoscale) holds up to 10,000 <strong>databases</strong>; tables have strong schemas; data is stored in compressed, indexed column shards called <strong>extents</strong>.</p>
<ul>
<li><strong>Ingestion:</strong> <em>queued</em> (batched, the default, high throughput, seconds to minutes of latency) or <em>streaming</em> (low latency, lower throughput). Data connections pull from Event Hubs, IoT Hub and Event Grid (blob created); SDKs and Kafka connectors push.</li>
<li><strong>Policies you control:</strong> <em>retention</em> (how long data lives) and <em>caching</em> (how much is kept hot on SSD), update policies (transform on ingest into another table), materialized views (continuous aggregates), and continuous export to a data lake.</li>
<li><strong>Cost model:</strong> you pay for cluster compute and storage, not per GB ingested. At high, steady volume that is usually far cheaper than Log Analytics Analytics ingestion.</li>
<li><strong>Same KQL:</strong> queries move over almost unchanged, and Log Analytics can query an ADX cluster with <code>adx("https://contoso.westeurope.kusto.windows.net/Telemetry").Events</code>.</li>
</ul>
<p><strong>When to use ADX directly:</strong> high-volume custom telemetry (device fleets, game or product events, service traces at hundreds of GB to TB per day), long retention with fast queries, your own schema and data model, or analytics shared with data teams. Large telemetry pipelines, including Microsoft's own, commonly land in Kusto for exactly this reason. Keep <strong>Log Analytics</strong> for Azure resource logs, Sentinel, App Insights and anything that needs built-in Azure Monitor alerts and Insights. In Microsoft Fabric the same engine is offered as an <strong>Eventhouse</strong> (KQL database) under Real-Time Intelligence; pick it if your analytics already lives in Fabric.</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Azure Monitor Metrics</td><td>CloudWatch Metrics</td><td>Cloud Monitoring</td><td>All three collect platform metrics for free with similar retention</td></tr>
<tr><td>Log Analytics + KQL</td><td>CloudWatch Logs + Logs Insights</td><td>Cloud Logging + Log Analytics (SQL on BigQuery)</td><td>CloudWatch log groups default to "never expire"; Azure tables to 30 days</td></tr>
<tr><td>Diagnostic settings</td><td>Per-service log delivery (vended logs), CloudTrail</td><td>Audit logs (Admin Activity on by default) + sinks</td><td>GCP audit logs for admin actions are on by default; Azure resource logs are not</td></tr>
<tr><td>Application Insights</td><td>CloudWatch Application Signals, X-Ray</td><td>Cloud Trace + Error Reporting</td><td>All three accept OpenTelemetry now</td></tr>
<tr><td>Azure Data Explorer</td><td>OpenSearch, Timestream, or Redshift</td><td>BigQuery</td><td>ADX is tuned for append-only time-series and logs with KQL</td></tr></table>
<p><strong>Migrating from CloudWatch:</strong> log groups map to tables, metric filters to log search alerts or DCR transformations, subscription filters to diagnostic settings to Event Hubs, and Logs Insights queries rewrite to KQL almost one for one (<code>stats count() by bin(5m)</code> becomes <code>summarize count() by bin(TimeGenerated, 5m)</code>). The AWS view of this mapping is in <a href="#/lesson/aws-for-azure-engineers">AWS for Azure engineers</a>.</p>`,
`<p><strong>Azure Data Explorer (ADX)</strong> הוא מנוע ה-Kusto שעליו בנויים Log Analytics, Application Insights ומוצרי האבטחה של Microsoft, כ-cluster משלך. <strong>Cluster</strong> (VMs שאתה קובע את הגודל שלהם, או autoscale) מחזיק עד 10,000 <strong>databases</strong>. לטבלאות יש schema קשיח, והדאטה נשמר בחתיכות עמודתיות דחוסות ומאונדקסות שנקראות <strong>extents</strong>.</p>
<ul>
<li><strong>Ingestion:</strong> <em>queued</em> (בקבוצות, ברירת המחדל, throughput גבוה, latency של שניות עד דקות) או <em>streaming</em> (latency נמוך, throughput נמוך יותר). Data connections מושכים מ-Event Hubs, מ-IoT Hub ומ-Event Grid (כשנוצר blob), ו-SDKs ו-connectors של Kafka דוחפים.</li>
<li><strong>מדיניות שבשליטתך:</strong> <em>retention</em> (כמה זמן הדאטה חי) ו-<em>caching</em> (כמה ממנו נשמר חם על SSD), update policies (transform בזמן ה-ingestion לטבלה אחרת), materialized views (סיכומים רציפים) ו-continuous export ל-data lake.</li>
<li><strong>מודל עלות:</strong> משלמים על compute ואחסון של ה-cluster, ולא לפי GB שנכנס. בנפח גבוה ויציב זה בדרך כלל הרבה יותר זול מ-ingestion לטבלאות Analytics ב-Log Analytics.</li>
<li><strong>אותה שפת KQL:</strong> שאילתות עוברות כמעט בלי שינוי, ו-Log Analytics יכול לשאול על cluster של ADX עם <code>adx("https://contoso.westeurope.kusto.windows.net/Telemetry").Events</code>.</li>
</ul>
<p><strong>מתי משתמשים ב-ADX ישירות:</strong> טלמטריה מותאמת בנפח גבוה (צי מכשירים, אירועי משחק או מוצר, traces של שירותים במאות GB עד TB ביום), retention ארוך עם שאילתות מהירות, schema ומודל דאטה משלך, או אנליטיקה שמשותפת עם צוותי דאטה. pipelines גדולים של טלמטריה, כולל של Microsoft עצמה, נוחתים הרבה פעמים ב-Kusto בדיוק בגלל זה. את <strong>Log Analytics</strong> משאירים ללוגים של משאבי Azure, ל-Sentinel, ל-App Insights ולכל מה שצריך את ההתראות וה-Insights המובנים של Azure Monitor. ב-Microsoft Fabric אותו מנוע מוצע כ-<strong>Eventhouse</strong> (KQL database) תחת Real-Time Intelligence. בוחרים בו אם האנליטיקה שלך כבר חיה ב-Fabric.</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Azure Monitor Metrics</td><td>CloudWatch Metrics</td><td>Cloud Monitoring</td><td>שלושתם אוספים platform metrics בחינם, עם retention דומה</td></tr>
<tr><td>Log Analytics ו-KQL</td><td>CloudWatch Logs ו-Logs Insights</td><td>Cloud Logging ו-Log Analytics (SQL על BigQuery)</td><td>ב-CloudWatch ה-retention של log group הוא כברירת מחדל "never expire", וב-Azure הטבלאות על 30 ימים</td></tr>
<tr><td>Diagnostic settings</td><td>שליחת לוגים לכל שירות (vended logs), CloudTrail</td><td>Audit logs (ה-Admin Activity פעיל כברירת מחדל) ו-sinks</td><td>ב-GCP ה-audit logs של פעולות ניהול פעילים כברירת מחדל, וב-Azure ה-resource logs לא</td></tr>
<tr><td>Application Insights</td><td>CloudWatch Application Signals, X-Ray</td><td>Cloud Trace ו-Error Reporting</td><td>שלושתם מקבלים היום OpenTelemetry</td></tr>
<tr><td>Azure Data Explorer</td><td>OpenSearch, Timestream או Redshift</td><td>BigQuery</td><td>ADX מכוונן ל-time-series וללוגים שרק מוסיפים להם, עם KQL</td></tr></table>
<p><strong>מעבר מ-CloudWatch:</strong> log groups הופכים לטבלאות, metric filters הופכים ל-log search alerts או ל-DCR transformations, subscription filters הופכים ל-diagnostic settings ששולחים ל-Event Hubs, ושאילתות של Logs Insights נכתבות מחדש ב-KQL כמעט אחת לאחת (<code>stats count() by bin(5m)</code> הופך ל-<code>summarize count() by bin(TimeGenerated, 5m)</code>). המבט מהצד של AWS על המיפוי הזה נמצא בשיעור <a href="#/lesson/aws-for-azure-engineers">AWS למהנדסי Azure</a>.</p>`
        )
      }
    ],
    diagram:
`  Azure resources --(platform metrics, automatic)--> Metrics store (93 days) --> metric alerts
        |
        +--(diagnostic setting, per resource!)--+
  VMs / Arc --(AMA + DCR, KQL transform)--------+--> Log Analytics workspace
  apps --(OpenTelemetry distro)--> App Insights -+      tables: Analytics | Basic | Auxiliary
  pipelines --(Logs Ingestion API + DCR)---------+      retention: 30d .. 2y interactive, up to 12y total
                                                         |
                                     KQL: workbooks, log search alerts --> action groups
  high-volume custom telemetry --> Event Hubs --> Azure Data Explorer cluster (same KQL)
                                                  <-- adx("...") cross-service query`,
    handsOn: [
      { cmd: "az monitor diagnostic-settings categories list --resource \"$KV_ID\" -o table", what: T("List the log categories a resource can send. Every resource type has different ones, and none are on by default.", "מציג את קטגוריות הלוג שמשאב יכול לשלוח. לכל סוג משאב יש קטגוריות אחרות, ואף אחת מהן לא פעילה כברירת מחדל.") },
      { cmd: "az monitor log-analytics query -w \"$LAW_GUID\" --analytics-query \"Usage | where TimeGenerated > ago(30d) and IsBillable | summarize GB=sum(Quantity)/1024 by DataType | top 10 by GB\"", what: T("Find the 10 tables that drive your bill. Start every cost review here.", "מוצא את 10 הטבלאות שמנפחות את החשבון. כל בדיקת עלויות מתחילה כאן.") },
      { cmd: "az monitor log-analytics workspace table update -g rg-obs --workspace-name law-contoso-prod-weu -n ContainerLogV2 --plan Basic --total-retention-time 180", what: T("Move a verbose table to the Basic plan and keep 180 days total for troubleshooting history.", "מעביר טבלה מפורטת ל-plan מסוג Basic ושומר 180 ימים בסך הכל בשביל היסטוריה לתחקור תקלות.") },
      { cmd: "az monitor metrics alert create -g rg-app -n api-5xx --scopes \"$APP_ID\" --condition \"total Http5xx > 20\" --window-size 5m --evaluation-frequency 1m --action ag-oncall", what: T("A metric alert on HTTP 5xx, evaluated every minute: faster and cheaper than the same rule as a log search alert.", "Metric alert על HTTP 5xx שנבדק כל דקה: מהיר וזול יותר מאותו חוק כ-log search alert.") },
      { cmd: "az kusto cluster create -g rg-adx -n contosoadx --sku name=Standard_E8ads_v5 tier=Standard capacity=2 -l westeurope", what: T("Create a small ADX cluster (needs the kusto CLI extension) for high-volume custom telemetry; then add a database and an Event Hubs data connection.", "יוצר cluster קטן של ADX (צריך את ה-extension של kusto ב-CLI) לטלמטריה מותאמת בנפח גבוה. אחר כך מוסיפים database ו-data connection ל-Event Hubs.") }
    ],
    mnemonic: T(
      "\"Metrics are free, logs are sent, GB is the bill\": metrics arrive by themselves, logs only come if you send them (diagnostic setting, DCR, OTel), and every GB in an Analytics table costs. Too big for that? Kusto direct: ADX.",
      "\"Metrics מגיעים לבד, לוגים צריך לשלוח, ה-GB הוא החשבון\": metrics נאספים בעצמם, לוגים מגיעים רק אם שולחים אותם (diagnostic setting, DCR, OTel), וכל GB בטבלת Analytics עולה כסף. גדול מדי בשביל זה? Kusto ישירות: ADX."
    ),
    pitfalls: [
      T("Assuming resource logs are collected. Without a diagnostic setting on each resource (or a policy that deploys them), the Key Vault audit or AKS audit you need in the incident simply doesn't exist.", "להניח שה-resource logs נאספים. בלי diagnostic setting על כל משאב (או policy שפורסת אותם), ה-audit של Key Vault או של AKS שתצטרך באירוע פשוט לא קיים."),
      T("Writing all alerts as log search alerts. They lag by ingestion latency and cost per rule; use metric alerts for anything a metric already measures.", "לכתוב את כל ההתראות כ-log search alerts. הן מתעכבות לפי ה-latency של ה-ingestion ועולות כסף לכל חוק. לכל מה שכבר נמדד ב-metric משתמשים ב-metric alerts."),
      T("Setting a daily cap and forgetting it: when it hits, ingestion stops for the rest of the day, exactly during the incident that caused the spike.", "להגדיר daily cap ולשכוח ממנו: כשמגיעים אליו, ה-ingestion נעצר לשארית היום, בדיוק בזמן האירוע שגרם לקפיצה."),
      T("Moving a table you alert on to Auxiliary: Auxiliary tables don't support alerts and Basic only supports simple log alerts. Check before you change the plan.", "להעביר ל-Auxiliary טבלה שמתריעים עליה: טבלאות Auxiliary לא תומכות בהתראות, ו-Basic תומך רק ב-simple log alerts. בודקים לפני שמשנים plan.")
    ],
    interview: [
      {
        q: T("Your Log Analytics bill doubled this month. Walk me through the investigation.", "החשבון של Log Analytics הוכפל החודש. תעביר אותי בתחקור."),
        a: T("Query the Usage table for billable GB per DataType per day to find which table jumped and when. Then break that table down by _ResourceId (or by Computer, Category, AppRoleName) to find the source. Typical culprits: a diagnostic setting switched to all categories (AKS kube-audit), a deploy that set log level to debug, App Insights sampling turned off, duplicate settings. Fix at the source first, then add a DCR transformation to drop noise, move verbose tables to Basic or Auxiliary, set per-table retention, and add an alert on daily ingestion versus a baseline so the next spike pages someone within a day, not at invoice time.", "שואלים את טבלת Usage על GB בתשלום לכל DataType לכל יום, כדי למצוא איזו טבלה קפצה ומתי. אחר כך מפרקים את הטבלה הזו לפי _ResourceId (או לפי Computer, Category, AppRoleName) כדי למצוא את המקור. החשודים הרגילים: diagnostic setting שהועבר לכל הקטגוריות (kube-audit של AKS), deploy שהעלה את רמת הלוג ל-debug, sampling של App Insights שכובה, והגדרות כפולות. מתקנים קודם במקור, אחר כך מוסיפים DCR transformation שמוריד רעש, מעבירים טבלאות מפורטות ל-Basic או ל-Auxiliary, מגדירים retention לכל טבלה, ומוסיפים התראה על נפח ingestion יומי ביחס ל-baseline, כדי שהקפיצה הבאה תעיר מישהו תוך יום ולא כשמגיעה החשבונית.")
      },
      {
        q: T("When would you send telemetry to Azure Data Explorer instead of Log Analytics?", "מתי היית שולח טלמטריה ל-Azure Data Explorer במקום ל-Log Analytics?"),
        a: T("When it's high-volume custom telemetry (hundreds of GB to TB a day) that I own end to end: device fleets, product events, service traces. ADX bills for cluster compute and storage instead of per GB ingested, gives me control of schema, update policies, materialized views, hot cache versus retention, and handles long retention with fast queries. I'd keep Log Analytics for Azure resource logs, Sentinel and App Insights, because they need the built-in integrations and alerts, and I can still join across both with <code>adx()</code> from Log Analytics. The cost is operating a cluster: sizing, scaling and ingestion monitoring are now mine.", "כשזו טלמטריה מותאמת בנפח גבוה (מאות GB עד TB ביום) שאני אחראי עליה מקצה לקצה: צי מכשירים, אירועי מוצר, traces של שירותים. ב-ADX משלמים על compute ואחסון של ה-cluster ולא לפי GB שנכנס, ויש לי שליטה ב-schema, ב-update policies, ב-materialized views וביחס בין hot cache ל-retention, והוא מחזיק retention ארוך עם שאילתות מהירות. את Log Analytics הייתי משאיר ללוגים של משאבי Azure, ל-Sentinel ול-App Insights, כי הם צריכים את האינטגרציות וההתראות המובנות, ואני עדיין יכול לחבר בין השניים עם <code>adx()</code> מתוך Log Analytics. המחיר הוא להפעיל cluster: גודל, scaling וניטור של ה-ingestion הם עכשיו עליי.")
      },
      {
        q: T("Metric alert or log search alert for 'API error rate above 2% for 5 minutes'?", "Metric alert או log search alert עבור 'שיעור שגיאות ב-API מעל 2% במשך 5 דקות'?"),
        a: T("If the platform or App Insights exposes the numbers as metrics (failed requests and total requests, or Http5xx and Requests on App Service), a metric alert: evaluated every minute, no ingestion lag, cheap, and it can use dynamic thresholds. I'd use a log search alert only if the condition needs log-only detail, such as excluding health checks, a join with another table, or per-customer breakdowns, and then I'd size the window for ingestion latency (for example, a 10-minute window evaluated every 5 minutes) and accept a few minutes of extra delay.", "אם הפלטפורמה או App Insights חושפים את המספרים כ-metrics (בקשות שנכשלו וסך הבקשות, או Http5xx ו-Requests ב-App Service), אז metric alert: נבדק כל דקה, בלי עיכוב של ingestion, זול, ויכול להשתמש ב-dynamic thresholds. הייתי משתמש ב-log search alert רק אם התנאי צריך פרטים שיש רק בלוגים, כמו להוציא health checks, join עם טבלה אחרת או פירוק לפי לקוח. ואז הייתי מתאים את החלון ל-latency של ה-ingestion (למשל חלון של 10 דקות שנבדק כל 5 דקות) ומקבל עיכוב נוסף של כמה דקות.")
      }
    ],
    quiz: [
      {
        q: T("You need Key Vault audit events in Log Analytics. What must you configure?", "צריך את אירועי ה-audit של Key Vault ב-Log Analytics. מה חייבים להגדיר?"),
        options: [T("Nothing, resource logs are collected automatically", "כלום, resource logs נאספים אוטומטית"), T("The Azure Monitor Agent on the Key Vault", "את ה-Azure Monitor Agent על ה-Key Vault"), T("Application Insights", "Application Insights"), T("A diagnostic setting on the Key Vault that sends AuditEvent to the workspace", "Diagnostic setting על ה-Key Vault ששולח את AuditEvent ל-workspace")],
        answer: 3,
        explain: T("Only platform metrics and the Activity log exist without setup. Resource logs need a diagnostic setting per resource (or a policy that deploys it).", "בלי הגדרה קיימים רק platform metrics וה-Activity log. Resource logs צריכים diagnostic setting לכל משאב (או policy שפורסת אותו).")
      },
      {
        q: T("Which table plan does NOT support alert rules at all?", "איזה table plan לא תומך בכלל בחוקי התראה?"),
        options: [T("Analytics", "Analytics"), T("Auxiliary", "Auxiliary"), T("Basic", "Basic"), T("All plans support every alert type", "כל ה-plans תומכים בכל סוגי ההתראות")],
        answer: 1,
        explain: T("Analytics supports all alerts, Basic supports simple log alerts, Auxiliary supports none. Auxiliary is for low-touch audit and verbose data.", "Analytics תומך בכל ההתראות, Basic תומך ב-simple log alerts, ו-Auxiliary לא תומך באף אחת. Auxiliary מיועד לדאטה של audit ולוגים מפורטים שכמעט לא נוגעים בהם.")
      },
      {
        q: T("Which KQL line produces a p95 latency per 5 minutes ready for a time chart?", "איזו שורת KQL מפיקה p95 של latency לכל 5 דקות, מוכן לגרף זמן?"),
        options: [T("<code>summarize percentile(DurationMs, 95) by bin(TimeGenerated, 5m)</code>", "<code>summarize percentile(DurationMs, 95) by bin(TimeGenerated, 5m)</code>"), T("<code>where DurationMs &gt; 95 | count</code>", "<code>where DurationMs &gt; 95 | count</code>"), T("<code>project percentile(DurationMs) every 5m</code>", "<code>project percentile(DurationMs) every 5m</code>"), T("<code>top 95 by DurationMs</code>", "<code>top 95 by DurationMs</code>")],
        answer: 0,
        explain: T("summarize with an aggregation and <code>bin()</code> on the time column groups rows into 5-minute buckets; add <code>| render timechart</code> to draw it.", "האופרטור <code>summarize</code> עם פונקציית צבירה ו-<code>bin()</code> על עמודת הזמן מקבץ שורות לחלונות של 5 דקות. כדי לצייר מוסיפים <code>| render timechart</code> בסוף.")
      },
      {
        q: T("What is the main cost-model difference between Azure Data Explorer and Log Analytics Analytics tables?", "מה ההבדל העיקרי במודל העלות בין Azure Data Explorer לטבלאות Analytics ב-Log Analytics?"),
        options: [T("ADX is free for the first 10 TB", "ADX בחינם ל-10 TB הראשונים"), T("ADX bills per query only", "ADX מחייב רק לפי שאילתה"), T("ADX bills for cluster compute and storage; Analytics tables bill mainly per GB ingested", "ADX מחייב על compute ואחסון של ה-cluster, וטבלאות Analytics מחייבות בעיקר לפי GB שנכנס"), T("They are billed identically", "החיוב זהה")],
        answer: 2,
        explain: T("That's why very high, steady volumes of custom telemetry are usually cheaper in ADX, at the price of operating and sizing a cluster.", "בגלל זה נפחים גבוהים ויציבים מאוד של טלמטריה מותאמת בדרך כלל זולים יותר ב-ADX, במחיר של הפעלה ותכנון גודל של cluster.")
      }
    ],
    related: ["obs-logs", "obs-metrics", "obs-traces", "obs-alerting", "obs-otel-collector", "obs-landscape", "obs-logging-pipeline", "cloud-finops", "aws-for-azure-engineers", "azure-iot-hub"]
  });
})();
