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
    intro: {
      en: `<p>Your company makes water pumps, and each pump sends its temperature to the cloud. The first version was quick: one key for an event stream, copied into the firmware of every pump. Then one pump is stolen from a site. You want to block it, and you discover that the only way is to change the key, which blocks all the others too. On the same day a technician calls: "pump 17 is stuck, can you restart it from there?" You can't. The pumps talk, but nobody can answer them.</p>
<p>A device in a field isn't a server. It needs an identity of its own, and a connection that works in both directions. In this lesson we'll give pump 17 both with Azure IoT Hub: we'll register it, receive its readings, route its alarms, restart it from a terminal, and see how a whole fleet gets connected without anybody typing keys.</p>`,
      he: `<p>החברה שלך מייצרת משאבות מים, וכל משאבה שולחת את הטמפרטורה שלה לענן. הגרסה הראשונה הייתה מהירה: מפתח אחד לזרם של events, שהועתק ל-firmware של כל המשאבות. ואז משאבה אחת נגנבת מהאתר. אתה רוצה לחסום אותה, ומגלה שהדרך היחידה היא להחליף את המפתח, וזה חוסם גם את כל האחרות. באותו יום מתקשר טכנאי: "משאבה 17 תקועה, אפשר להפעיל אותה מחדש משם?". אי אפשר. המשאבות מדברות, אבל אף אחד לא יכול לענות להן.</p>
<p>מכשיר בשטח הוא לא שרת. הוא צריך זהות משלו, וחיבור שעובד בשני הכיוונים. בשיעור הזה ניתן למשאבה 17 את שניהם עם Azure IoT Hub: נרשום אותה, נקבל את המדידות שלה, ננתב את ההתראות, נפעיל אותה מחדש מהטרמינל, ונראה איך מחברים צי שלם בלי שמישהו יקליד מפתחות.</p>`
    },
    analogy: T(
      "IoT Hub is the control tower of a big airport. Every aircraft (device) has a registered tail number and its own credentials; the tower knows who is in the air. Planes radio in position reports all the time (telemetry), and the tower forwards them to whoever needs them: the weather office, the airline, the archive (routing). The tower can also talk back: a written notice the pilot reads when ready (C2D message), a direct radio call that must be answered now (direct method), or a flight plan the plane must converge to and confirm (device twin: desired vs reported). DPS is the registration office that assigns a brand-new plane to the right tower the first time it powers on.",
      "IoT Hub הוא מגדל הפיקוח של שדה תעופה גדול. לכל מטוס (מכשיר) יש מספר זנב רשום ותעודות משלו, והמגדל יודע מי באוויר. המטוסים משדרים כל הזמן דיווחי מיקום (טלמטריה), והמגדל מעביר אותם למי שצריך: לשירות המטאורולוגי, לחברת התעופה, לארכיון (routing). המגדל יכול גם לדבר בחזרה: הודעה כתובה שהטייס קורא כשהוא פנוי (הודעת C2D), קריאה בקשר שחייבים לענות עליה עכשיו (direct method), או תוכנית טיסה שהמטוס צריך להגיע אליה ולאשר (device twin: desired מול reported). DPS הוא משרד הרישום ששולח מטוס חדש לגמרי למגדל הנכון בפעם הראשונה שהוא נדלק."
    ),
    sections: [
      {
        h: T("A front door made for devices", "דלת כניסה שנבנתה למכשירים"),
        body: T(
`<p>IoT Hub is the <strong>front door for devices</strong> in Azure. Choose it when two things are true: you have <strong>physical devices that need their own identity</strong>, and you must be able to <strong>talk back</strong> to them, to change a setting, call a command or roll out firmware. That's exactly our pumps.</p>
<p>It handles telemetry from thousands to millions of devices, blocking of a single device, desired configuration, commands such as "reboot now", and deployments of IoT Edge to gateways. (Rolling out firmware to a fleet in waves has its own lesson, <a href="#/lesson/iot-fleets-ota">IoT Fleets &amp; OTA Updates</a>.)</p>
<p>If one of the two conditions is missing, another service fits better:</p>
<ul>
<li>Only servers send events: <strong>Event Hubs</strong> or Event Grid. Business commands between services belong in Service Bus.</li>
<li>You need a <strong>general MQTT broker</strong>, with any topic you like, messages between devices, MQTT v5 features and retained messages: the <strong>MQTT broker of an Event Grid namespace</strong>. It has no device twins and no direct methods, two features we'll meet soon. Request/response is a plain MQTT v5 pattern that you build yourself.</li>
<li>The processing must run on the factory floor, on Kubernetes: <strong>Azure IoT Operations</strong>, an edge MQTT broker on Arc-enabled Kubernetes, with IoT Hub or Event Grid behind it in the cloud.</li>
</ul>
<p>The whole family is compared in <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">IoT Hub vs Event Hubs vs Event Grid vs Service Bus</a>.</p>
<blockquote>⚠️ Status as of late 2026: Microsoft announced that <strong>Azure IoT Central</strong>, the SaaS platform on top of IoT Hub, stops accepting <strong>new applications from September 23, 2026</strong>, and that existing apps stop being available after <strong>September 20, 2029</strong>. The recommended path is IoT Hub + DPS, with Microsoft Fabric Real-Time Intelligence for dashboards and analytics. An earlier notice from 2024 was withdrawn, so read the current Azure Updates entry before you plan. IoT Hub itself is not retiring. It's gaining features: an MQTT v5 connection profile and Azure Device Registry were in preview at the time of writing.</blockquote>
<p>So what does the hub know about pump 17, and what can the two say to each other?</p>`,
`<p>IoT Hub הוא <strong>דלת הכניסה למכשירים</strong> ב-Azure. בחר בו כששני דברים נכונים: יש לך <strong>מכשירים פיזיים שצריכים זהות משלהם</strong>, ואתה חייב להיות מסוגל <strong>לדבר איתם בחזרה</strong>, כדי לשנות הגדרה, להפעיל פקודה או לעדכן firmware. אלה בדיוק המשאבות שלנו.</p>
<p>הוא מטפל בטלמטריה מאלפים ועד מיליוני מכשירים, בחסימה של מכשיר בודד, בהגדרות רצויות, בפקודות כמו "תעשה reboot עכשיו", ובפריסות של IoT Edge ל-gateways. (לעדכון firmware של צי שלם בגלים יש שיעור משלו, <a href="#/lesson/iot-fleets-ota">IoT Fleets ועדכוני OTA</a>.)</p>
<p>אם אחד משני התנאים חסר, שירות אחר מתאים יותר:</p>
<ul>
<li>רק שרתים שולחים אירועים: <strong>Event Hubs</strong> או Event Grid. פקודות עסקיות בין שירותים שייכות ל-Service Bus.</li>
<li>צריך <strong>broker כללי של MQTT</strong>, עם כל topic שתרצה, הודעות בין מכשירים, יכולות של MQTT v5 והודעות retained: ה-<strong>MQTT broker של Event Grid namespace</strong>. אין בו device twins ואין direct methods, שתי יכולות שנפגוש עוד מעט. request/response הוא דפוס רגיל של MQTT v5 שאתה בונה בעצמך.</li>
<li>העיבוד חייב לרוץ ברצפת המפעל, על Kubernetes: <strong>Azure IoT Operations</strong>, שהוא broker של MQTT ב-edge על Kubernetes שמחובר ל-Arc, ומאחוריו IoT Hub או Event Grid בענן.</li>
</ul>
<p>ההשוואה של כל המשפחה נמצאת בשיעור <a href="#/lesson/azure-iot-hub-vs-event-hubs-vs-event-grid">IoT Hub מול Event Hubs מול Event Grid מול Service Bus</a>.</p>
<blockquote>⚠️ המצב בסוף 2026: Microsoft הודיעה ש-<strong>Azure IoT Central</strong>, פלטפורמת ה-SaaS שיושבת מעל IoT Hub, מפסיקה לקבל <strong>אפליקציות חדשות החל מ-23 בספטמבר 2026</strong>, ושאפליקציות קיימות יפסיקו להיות זמינות אחרי <strong>20 בספטמבר 2029</strong>. המסלול המומלץ הוא IoT Hub יחד עם DPS, ו-Microsoft Fabric Real-Time Intelligence לדשבורדים ולאנליטיקה. הודעה קודמת מ-2024 בוטלה, אז קרא את הרשומה העדכנית ב-Azure Updates לפני שאתה מתכנן. IoT Hub עצמו לא פורש. הוא מקבל יכולות חדשות: בזמן הכתיבה היו ב-preview פרופיל חיבור של MQTT v5 ו-Azure Device Registry.</blockquote>
<p>אז מה ה-hub יודע על משאבה 17, ומה השניים יכולים לומר זה לזה?</p>`
        )
      },
      {
        h: T("An identity, a way in, and four ways to talk", "זהות, דרך כניסה, וארבע דרכים לדבר"),
        body: T(
`<p>The hub keeps an <strong>identity registry</strong>. Every device, and every IoT Edge module, is an entry in it with a credential of its own. Block one entry, and only that pump is blocked. The credential comes in two kinds:</p>
<ul>
<li><strong>Symmetric key (SAS):</strong> the device signs a short-lived token with its key. It's easy for a prototype, but the key sits in the device's flash.</li>
<li><strong>X.509 certificate:</strong> either self-signed and registered by its thumbprint, or, better at scale, <strong>signed by a CA</strong>. Then the hub trusts your CA, and any device certificate that chains to it is accepted. The private keys can live in a TPM or a secure element.</li>
</ul>
<p>Who registers thousands of pumps? Nobody. The <strong>Device Provisioning Service (DPS)</strong> does it on the first boot. The factory writes only the DPS ID scope and a credential into each device. When the pump wakes up it calls DPS, which checks its <strong>enrollment</strong> (individual or group, proven by X.509, TPM or a symmetric key). DPS creates the identity on the right hub and returns that hub's address. The hub is chosen by an allocation policy: lowest latency, evenly weighted, static, or a Function of yours. Provisioning again later can move devices between hubs.</p>
<p>Then the device connects. In the classic connection profile, MQTT uses port 8883 and AMQP uses 5671. HTTPS, and both protocols over WebSockets, use 443. Use MQTT for a single device, and AMQP for a gateway that carries many device identities on one connection. Keep HTTPS for devices that can do nothing else, since they have to poll for messages, no more than once every 25 minutes.</p>
<p>Once it's connected, there are four ways to talk. The first goes up to the cloud, and the other three come down:</p>
<ul>
<li><strong>Device-to-cloud (D2C) telemetry:</strong> the readings, up to 256 KB per message. They land in the built-in endpoint, which Event Hubs clients can read, or go through routes.</li>
<li><strong>Cloud-to-device (C2D) message:</strong> a queue per device, up to 64 KB per message and at most 50 pending. Send and forget, with optional feedback.</li>
<li><strong>Direct method:</strong> a synchronous call with a response and a timeout, such as "reboot" or "open valve", with a payload of up to 128 KB each way. It fails at once if the device is offline.</li>
<li><strong>Device twin:</strong> a JSON document per device. It has <code>tags</code> (for the back end only), <code>desired</code> properties that the cloud sets, and <code>reported</code> properties that the device sets, up to 32 KB for each of the last two. It works for offline devices too, because they sync when they reconnect.</li>
</ul>
<p>To choose between the last three, ask what you need. An answer now: a direct method. A notice that can wait: a C2D message. A state that the device should reach and keep: the twin.</p>
<p>How much of this you can use depends on what you buy. Capacity comes in units, and each edition has its own size. These are the numbers for the classic profile, as of 2026:</p>
<table><tr><th>Edition</th><th>Messages/day per unit</th><th>Max units</th><th>D2C send throttle</th></tr>
<tr><td>Free (F1)</td><td>8,000 (0.5 KB metering)</td><td>1, one free hub per subscription</td><td>Same as S1</td></tr>
<tr><td>B1 / S1</td><td>400,000</td><td>200</td><td>Higher of 100/s or 12/s per unit</td></tr>
<tr><td>B2 / S2</td><td>6,000,000</td><td>200</td><td>120/s per unit</td></tr>
<tr><td>B3 / S3</td><td>300,000,000</td><td>10</td><td>6,000/s per unit</td></tr></table>
<p>The letter matters more than the number. <strong>Basic (B)</strong> gives you D2C, identity, routing and DPS, but <strong>no</strong> C2D, twins, direct methods or IoT Edge. It would leave us where we started, unable to answer. You can upgrade Basic to Standard in place, never the other way.</p>
<p>Three more rules before you create one. The daily quota is counted in <strong>4 KB chunks</strong>, so a 9 KB message counts as 3. The number of <strong>D2C partitions</strong> (default 4, at most 32) is fixed at creation, so size it for your future readers. And one hub can't mix editions (S1 with S2), though you can change the edition or the number of units without downtime.</p>
<p>The newer <strong>MQTT v5 connection profile</strong> (in preview, S1 only) is counted differently. It uses throughput units, where 1 TU is 1,000 msg/s, 1 MB/s and 10,000 connected devices, and it has no built-in endpoint and no fallback route. Don't mix its numbers with the table above.</p>
<p>For our pumps, one S1 unit is enough to begin with. Let's connect number 17.</p>`,
`<p>ה-hub מחזיק <strong>identity registry</strong>. כל מכשיר, וכל module של IoT Edge, הוא רשומה בו עם credential משלו. חסום רשומה אחת, ורק המשאבה הזאת נחסמת. יש שני סוגים של credential:</p>
<ul>
<li><strong>מפתח סימטרי (SAS):</strong> המכשיר חותם עם המפתח שלו על token קצר-חיים. זה נוח לאבטיפוס, אבל המפתח יושב ב-flash של המכשיר.</li>
<li><strong>תעודת X.509:</strong> או self-signed שנרשמת לפי ה-thumbprint שלה, או, עדיף בקנה מידה גדול, <strong>חתומה על ידי CA</strong>. אז ה-hub סומך על ה-CA שלך, וכל תעודת מכשיר שנחתמה בשרשרת שלו מתקבלת. המפתחות הפרטיים יכולים לשבת ב-TPM או ב-secure element.</li>
</ul>
<p>מי רושם אלפי משאבות? אף אחד. ה-<strong>Device Provisioning Service</strong> (ובקיצור DPS) עושה את זה באתחול הראשון. במפעל כותבים לכל מכשיר רק את ה-ID scope של ה-DPS ו-credential. כשהמשאבה מתעוררת היא פונה ל-DPS, והוא בודק את ה-<strong>enrollment</strong> שלה (בודד או קבוצתי, עם הוכחה של X.509, TPM או מפתח סימטרי). ה-DPS יוצר את הזהות ב-hub הנכון ומחזיר את הכתובת של ה-hub. את ה-hub בוחרת allocation policy: ה-latency הנמוך ביותר, חלוקה שווה, סטטי, או Function משלך. provisioning חוזר בהמשך יכול להעביר מכשירים בין hubs.</p>
<p>אחר כך המכשיר מתחבר. בפרופיל החיבור הקלאסי, MQTT משתמש בפורט 8883 ו-AMQP משתמש בפורט 5671. HTTPS, וגם שני הפרוטוקולים מעל WebSockets, משתמשים בפורט 443. השתמש ב-MQTT למכשיר בודד, וב-AMQP ל-gateway שמעביר הרבה זהויות של מכשירים על חיבור אחד. שמור את HTTPS למכשירים שלא יכולים שום דבר אחר, כי הם צריכים לעשות polling להודעות, לא יותר מפעם ב-25 דקות.</p>
<p>אחרי שהוא מחובר, יש ארבע דרכים לדבר. הראשונה עולה לענן, ושלוש האחרות יורדות ממנו:</p>
<ul>
<li><strong>טלמטריה מהמכשיר לענן (D2C):</strong> המדידות, עד 256 KB להודעה. הן נוחתות ב-endpoint המובנה, ש-clients של Event Hubs יודעים לקרוא, או עוברות דרך routes.</li>
<li><strong>הודעה מהענן למכשיר (C2D):</strong> תור לכל מכשיר, עד 64 KB להודעה ועד 50 הודעות ממתינות. שולחים ושוכחים, עם feedback אופציונלי.</li>
<li><strong>Direct method:</strong> קריאה סינכרונית עם תשובה ו-timeout, למשל "reboot" או "תפתח ברז", עם payload של עד 128 KB לכל כיוון. היא נכשלת מיד אם המכשיר לא מחובר.</li>
<li><strong>Device twin:</strong> מסמך JSON לכל מכשיר. יש בו <code>tags</code> (רק לצד השרת), מאפייני <code>desired</code> שהענן קובע, ומאפייני <code>reported</code> שהמכשיר מדווח, עד 32 KB לכל אחד משני האחרונים. הוא עובד גם למכשירים מנותקים, כי הם מסתנכרנים כשהם מתחברים מחדש.</li>
</ul>
<p>כדי לבחור בין שלוש האחרונות, שאל מה אתה צריך. תשובה עכשיו: direct method. הודעה שיכולה לחכות: C2D. מצב שהמכשיר צריך להגיע אליו ולהישאר בו: ה-twin.</p>
<p>בכמה מזה תוכל להשתמש תלוי במה שקנית. הקיבולת נמכרת ב-units, ולכל edition יש גודל משלו. אלה המספרים של הפרופיל הקלאסי, נכון ל-2026:</p>
<table><tr><th>Edition</th><th>הודעות ביום לכל unit</th><th>מקסימום units</th><th>Throttle לשליחת D2C</th></tr>
<tr><td>Free (F1)</td><td>8,000 (נספר ביחידות של 0.5 KB)</td><td>1, ו-hub חינמי אחד ל-subscription</td><td>כמו S1</td></tr>
<tr><td>B1 / S1</td><td>400,000</td><td>200</td><td>הגבוה מבין 100 בשנייה ל-12 בשנייה לכל unit</td></tr>
<tr><td>B2 / S2</td><td>6,000,000</td><td>200</td><td>120 בשנייה לכל unit</td></tr>
<tr><td>B3 / S3</td><td>300,000,000</td><td>10</td><td>6,000 בשנייה לכל unit</td></tr></table>
<p>האות חשובה יותר מהמספר. <strong>Basic (B)</strong> נותן D2C, זהויות, routing ו-DPS, אבל <strong>אין</strong> בו C2D, twins, direct methods או IoT Edge. הוא היה משאיר אותנו במקום שהתחלנו ממנו, בלי יכולת לענות. אפשר לשדרג Basic ל-Standard במקום, אבל אי אפשר לחזור אחורה.</p>
<p>עוד שלושה כללים לפני שיוצרים אחד. המכסה היומית נספרת ב-<strong>יחידות של 4 KB</strong>, כך שהודעה של 9 KB נספרת כ-3. מספר ה-<strong>partitions של D2C</strong> (ברירת מחדל 4, לכל היותר 32) נקבע ביצירה ולא משתנה, אז תכנן אותו לפי הקוראים העתידיים שלך. ו-hub אחד לא יכול לערבב editions (S1 עם S2), אבל אפשר להחליף edition או לשנות את מספר ה-units בלי השבתה.</p>
<p><strong>פרופיל החיבור החדש של MQTT v5</strong> (ב-preview, רק ב-S1) נספר אחרת. הוא עובד עם throughput units, כש-TU אחד נותן 1,000 הודעות בשנייה, 1 MB בשנייה ו-10,000 מכשירים מחוברים, ואין בו endpoint מובנה ואין fallback route. אל תערבב את המספרים שלו עם הטבלה שלמעלה.</p>
<p>למשאבות שלנו unit אחד של S1 מספיק בהתחלה. עכשיו נחבר את מספר 17.</p>`
        )
      },
      {
        h: T("Connecting pump 17", "מחברים את משאבה 17"),
        body: T(
`<p>You need the <code>azure-iot</code> extension of the CLI (<code>az extension add --name azure-iot</code>). The commands follow the pump's life: create the hub, register the device, send and watch telemetry, and at the end the two commands that talk <em>back</em>:</p>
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
<p>The simulator plays the pump and sends 20 messages, and <code>monitor-events</code> shows them arriving. (Run those two in separate terminals.) The next command asks the pump to report every 30 seconds, through its twin. The last one is the answer to the technician: it calls <code>reboot</code> on the pump and waits up to 30 seconds for a reply.</p>
<p>In production the readings also have to get somewhere. That's the job of <strong>routes</strong>. In this Bicep, alarms go to a Service Bus queue and everything goes to the built-in endpoint. Read the two <code>routes</code> and then the <code>fallbackRoute</code>:</p>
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
<p>The second route looks unnecessary, and it's the most important line here. As soon as a hub has any route, messages stop flowing to the built-in endpoint by themselves. The fallback route catches only messages that matched nothing. Without <code>all-to-builtin</code>, an alarm would reach the queue and be missing from the regular stream.</p>
<p>Now the code inside the pump, in Python (<code>pip install azure-iot-device</code>). It does two things: it answers a change in the twin, and it sends a reading:</p>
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
client.send_message(msg)</pre>
<p>When the cloud changes the desired interval, <code>on_desired</code> writes the same value back as <em>reported</em>. That's how you know that the pump applied it, rather than only received it. And look at the line that sets the content type and encoding. Without it the hub can't read the message body, so the condition <code>$body.level = "alarm"</code> never matches, and the alarm goes nowhere special. Nothing reports an error.</p>
<p>This pump used a connection string with a key, which is fine on a desk. What should the real ones carry?</p>`,
`<p>צריך את ה-extension בשם <code>azure-iot</code> של ה-CLI (<code>az extension add --name azure-iot</code>). הפקודות הולכות לפי החיים של המשאבה: ליצור את ה-hub, לרשום את המכשיר, לשלוח טלמטריה ולצפות בה, ובסוף שתי הפקודות שמדברות <em>בחזרה</em>:</p>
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
<p>הסימולטור משחק את המשאבה ושולח 20 הודעות, ו-<code>monitor-events</code> מראה אותן מגיעות. (הרץ את שתי הפקודות האלה בטרמינלים נפרדים.) הפקודה הבאה מבקשת מהמשאבה לדווח כל 30 שניות, דרך ה-twin שלה. האחרונה היא התשובה לטכנאי: היא קוראת ל-<code>reboot</code> על המשאבה ומחכה עד 30 שניות לתשובה.</p>
<p>ב-production המדידות גם צריכות להגיע לאנשהו. זה התפקיד של ה-<strong>routes</strong>. ב-Bicep הזה התראות הולכות לתור של Service Bus, והכול הולך ל-endpoint המובנה. קרא את שני ה-<code>routes</code>, ואחריהם את ה-<code>fallbackRoute</code>:</p>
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
<p>ה-route השני נראה מיותר, והוא השורה החשובה ביותר כאן. ברגע שיש ב-hub route כלשהו, הודעות מפסיקות לזרום לבד ל-endpoint המובנה. ה-fallback route תופס רק הודעות שלא התאימו לכלום. בלי <code>all-to-builtin</code>, התראה הייתה מגיעה לתור וחסרה בזרם הרגיל.</p>
<p>עכשיו הקוד שבתוך המשאבה, ב-Python (<code>pip install azure-iot-device</code>). הוא עושה שני דברים: עונה על שינוי ב-twin, ושולח מדידה:</p>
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
client.send_message(msg)</pre>
<p>כשהענן משנה את ה-interval הרצוי, <code>on_desired</code> כותב את אותו ערך בחזרה בתור <em>reported</em>. ככה אתה יודע שהמשאבה יישמה את השינוי, ולא רק קיבלה אותו. והסתכל על השורה שקובעת את ה-content type ואת ה-encoding. בלעדיה ה-hub לא יכול לקרוא את גוף ההודעה, ולכן התנאי <code>$body.level = "alarm"</code> אף פעם לא מתקיים, וההתראה לא הולכת לשום מקום מיוחד. שום דבר לא מדווח על שגיאה.</p>
<p>המשאבה הזאת השתמשה ב-connection string עם מפתח, וזה בסדר על שולחן העבודה. מה המשאבות האמיתיות צריכות לשאת?</p>`
        )
      },
      {
        h: T("Keys in the field, keys in the back office", "מפתחות בשטח, מפתחות במשרד"),
        body: T(
`<p>There are two separate worlds of authentication here, and mixing them is the big mistake. <em>Devices</em> prove who they are with their own SAS key or X.509 certificate. <em>Back-end services</em>, such as your API, Stream Analytics and Functions, should use <strong>Microsoft Entra ID + Azure RBAC</strong>, with roles such as <em>IoT Hub Data Contributor</em>, <em>IoT Hub Twin Contributor</em> or <em>IoT Hub Registry Contributor</em>, instead of shared access policies.</p>
<p>So <strong>never ship <code>iothubowner</code></strong>, or any other policy of the whole hub, inside a device or a front-end app. It can read every twin and impersonate any device. Compare that with our stolen pump: if it carries only its own credential, the thief gets one pump.</p>
<p>For a production fleet, prefer certificates signed by a CA, with the keys in a TPM or a secure element. Plan how you'll replace the certificates, and the CA itself, from the first day. The new CA must be registered before the old one expires.</p>
<p>The same thinking applies to <strong>TLS</strong>. Set <code>minTlsVersion</code> to 1.2, and make sure the firmware trusts the current Azure root CAs. Microsoft has changed the roots of IoT Hub before, and devices that had pinned the old one stopped connecting.</p>
<p>On the network side there are two directions. For traffic <strong>coming in</strong> from devices and services inside your network (for example plants connected by ExpressRoute or VPN), use a private endpoint, and then disable <code>publicNetworkAccess</code> or limit it with IP filter rules. For traffic <strong>going out</strong> to routing endpoints (Event Hubs, Service Bus, Storage, Cosmos DB), use the hub's managed identity with a role on the target and the "trusted Microsoft services" exception in the target's firewall, instead of connection strings.</p>
<blockquote>⚠️ Classic misconfiguration: a mobile app that "controls the device" ships with a service connection string, so that it can call direct methods. Put an API in between that checks the user and calls IoT Hub with its managed identity.</blockquote>
<p>One pump is connected and safe. What changes when there are a hundred thousand?</p>`,
`<p>יש כאן שני עולמות אימות נפרדים, והטעות הגדולה היא לערבב ביניהם. <em>מכשירים</em> מוכיחים מי הם עם מפתח SAS או תעודת X.509 משלהם. <em>שירותי back-end</em>, כמו ה-API שלך, Stream Analytics ו-Functions, צריכים להשתמש ב-<strong>Microsoft Entra ID וב-Azure RBAC</strong>, עם תפקידים כמו <em>IoT Hub Data Contributor</em>, <em>IoT Hub Twin Contributor</em> או <em>IoT Hub Registry Contributor</em>, במקום shared access policies.</p>
<p>לכן <strong>אף פעם אל תשלח את <code>iothubowner</code></strong>, או כל policy אחרת של ה-hub כולו, בתוך מכשיר או אפליקציית front-end. היא יכולה לקרוא כל twin ולהתחזות לכל מכשיר. השווה את זה למשאבה הגנובה שלנו: אם היא נושאת רק את ה-credential של עצמה, הגנב מקבל משאבה אחת.</p>
<p>לצי ב-production העדף תעודות שחתומות על ידי CA, עם המפתחות ב-TPM או ב-secure element. תכנן כבר מהיום הראשון איך תחליף את התעודות, וגם את ה-CA עצמו. ה-CA החדש חייב להיות רשום לפני שהישן פג.</p>
<p>אותה חשיבה נכונה גם ל-<strong>TLS</strong>. הגדר <code>minTlsVersion</code> ל-1.2, וודא שה-firmware סומך על ה-root CAs העדכניים של Azure. Microsoft כבר החליפה בעבר את ה-roots של IoT Hub, ומכשירים שקיבעו את הישן הפסיקו להתחבר.</p>
<p>בצד הרשת יש שני כיוונים. לתעבורה <strong>שנכנסת</strong> ממכשירים ומשירותים בתוך הרשת שלך (למשל מפעלים שמחוברים ב-ExpressRoute או ב-VPN), השתמש ב-private endpoint, ואז כבה את <code>publicNetworkAccess</code> או הגבל אותו בחוקי IP filter. לתעבורה <strong>שיוצאת</strong> ל-endpoints של routing (Event Hubs, Service Bus, Storage, Cosmos DB), השתמש ב-managed identity של ה-hub, עם תפקיד על היעד ועם החריגה של "trusted Microsoft services" ב-firewall שלו, במקום connection strings.</p>
<blockquote>⚠️ טעות הגדרה קלאסית: אפליקציית מובייל ש"שולטת במכשיר" נשלחת עם service connection string, כדי שתוכל לקרוא ל-direct methods. שים API באמצע, שבודק את המשתמש וקורא ל-IoT Hub עם ה-managed identity שלו.</blockquote>
<p>משאבה אחת מחוברת ובטוחה. מה משתנה כשיש מאה אלף?</p>`
        )
      },
      {
        h: T("A hundred thousand pumps wake up together", "מאה אלף משאבות מתעוררות ביחד"),
        body: T(
`<p>To grow, you add units, or move from S1 to S2 and S3. That raises two different limits, and each can stop you separately.</p>
<p>The first is the <strong>daily quota</strong>, messages per day, which resets at 00:00 UTC. When it's used up, further D2C sends are rejected until the reset. The second is the <strong>throttle</strong> per second, on each kind of operation: D2C sends, new connections (on S1, the higher of 100/s or 12/s per unit), twin reads and updates, and direct methods. When you go over it, the hub first queues the requests, which is called <em>traffic shaping</em>, and you see the latency grow. Then it returns <strong>429 ThrottlingException</strong>.</p>
<p>Now imagine that the network was down for an hour and came back. All the devices reconnect at the same moment. On one S1 unit, 100,000 devices at 100 connections per second take about 16 minutes. If each device also retries at once after every failure, it takes longer. So put exponential backoff with jitter into the firmware, and spread the DPS provisioning too, because DPS has its own quotas.</p>
<p>The other ceilings are 1 million registered devices per hub by default (more on request), and 10 custom endpoints and 100 routes per hub.</p>
<p>For <strong>reliability</strong> you have availability zones in regions that support them, a failover to the paired region that Microsoft starts in a regional disaster, and a <strong>manual failover</strong> that you can start yourself, and should practise. After a failover the Event Hub-compatible name of the built-in endpoint changes, so readers must look it up again. For a hot standby, run two hubs and let DPS move devices between them.</p>
<p>The <strong>bill</strong> is per unit per month, not per message, so it looks predictable. What makes it grow is the 4 KB counting: a JSON of 5 KB is 2 messages. Batch small readings, use compact JSON or CBOR, and compress. Twins can also be too chatty. A pump that writes its reported properties every second burns the quota and the twin throttle, so report a state only when it changes.</p>
<p>Alert on <code>dailyMessageQuotaUsed</code> above 80%, on a sudden drop in <code>connectedDeviceCount</code>, and on the number of throttling errors. Watch <code>d2c.telemetry.egress.dropped</code> and the routing latency too, because a target that you forgot to scale (Event Hubs TUs, the size of a Service Bus queue) drops or delays messages silently. Connect and disconnect events, through Event Grid, show the health of the fleet.</p>
<p>If your devices live in AWS today, how much of this carries over?</p>`,
`<p>כדי לגדול מוסיפים units, או עוברים מ-S1 ל-S2 ול-S3. זה מעלה שתי מגבלות שונות, וכל אחת מהן יכולה לעצור אותך בנפרד.</p>
<p>הראשונה היא <strong>המכסה היומית</strong>, הודעות ביום, שמתאפסת ב-00:00 UTC. כשהיא נגמרת, כל שליחת D2C נוספת נדחית עד האיפוס. השנייה היא ה-<strong>throttle</strong> לשנייה, על כל סוג של פעולה: שליחות D2C, חיבורים חדשים (ב-S1 הערך הגבוה מבין השניים: 100 בשנייה, או 12 בשנייה לכל unit), קריאה ועדכון של twins, ו-direct methods. כשעוברים אותו, ה-hub קודם שם את הבקשות בתור, מה שנקרא <em>traffic shaping</em>, ואתה רואה את ה-latency עולה. אחר כך הוא מחזיר <strong>429 ThrottlingException</strong>.</p>
<p>עכשיו דמיין שהרשת הייתה למטה שעה וחזרה. כל המכשירים מתחברים מחדש באותו רגע. על unit אחד של S1, חיבור של 100,000 מכשירים בקצב של 100 חיבורים בשנייה לוקח בערך 16 דקות. אם כל מכשיר גם מנסה שוב מיד אחרי כל כישלון, זה לוקח יותר. לכן שים ב-firmware מנגנון exponential backoff עם jitter, ופזר גם את ה-provisioning ב-DPS, כי ל-DPS יש מכסות משלו.</p>
<p>התקרות האחרות הן מיליון מכשירים רשומים ל-hub כברירת מחדל (אפשר לבקש יותר), וגם 10 custom endpoints ו-100 routes לכל hub.</p>
<p>בשביל <strong>אמינות</strong> יש availability zones ב-regions שתומכים בהם, failover ל-region המשויך ש-Microsoft מפעילה באסון אזורי, ו-<strong>failover ידני</strong> שאתה יכול להפעיל בעצמך, וכדאי לתרגל. אחרי failover השם התואם ל-Event Hubs של ה-endpoint המובנה משתנה, ולכן הקוראים צריכים לברר אותו מחדש. בשביל hot standby הרץ שני hubs, ותן ל-DPS להעביר מכשירים ביניהם.</p>
<p><strong>החשבון</strong> הוא לפי unit לחודש, לא לפי הודעה, ולכן הוא נראה צפוי. מה שמגדיל אותו הוא הספירה ביחידות של 4 KB: מסמך JSON של 5 KB הוא 2 הודעות. קבץ מדידות קטנות, השתמש ב-JSON תמציתי או ב-CBOR, ודחוס. גם twins יכולים להיות פטפטניים מדי. משאבה שכותבת את ה-reported properties שלה כל שנייה שורפת את המכסה ואת ה-throttle של ה-twins, אז דווח על מצב רק כשהוא משתנה.</p>
<p>הגדר התראות על <code>dailyMessageQuotaUsed</code> מעל 80%, על ירידה חדה ב-<code>connectedDeviceCount</code>, ועל מספר שגיאות ה-throttling. עקוב גם אחרי <code>d2c.telemetry.egress.dropped</code> ואחרי ה-latency של ה-routing, כי יעד ששכחת להגדיל (TUs של Event Hubs, גודל התור ב-Service Bus) מפיל או מעכב הודעות בשקט. אירועי התחברות והתנתקות, דרך Event Grid, מראים את בריאות הצי.</p>
<p>אם המכשירים שלך חיים היום ב-AWS, כמה מכל זה עובר איתך?</p>`
        )
      },
      {
        h: T("Coming from AWS IoT Core", "אם אתה מגיע מ-AWS IoT Core"),
        body: T(
`<p>Quite a lot. The models are close, and the biggest differences are in the first row and in the third:</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>IoT Hub</td><td>AWS IoT Core</td><td>No first-party service (Cloud IoT Core was retired in August 2023); partner MQTT brokers + Pub/Sub</td><td>AWS bills per message and connection minute; Azure bills per unit per month</td></tr>
<tr><td>Device twin (desired/reported)</td><td>Device Shadow (desired/reported)</td><td>Your own store (Firestore, Bigtable)</td><td>Very close models; AWS has named shadows per thing</td></tr>
<tr><td>Message routing</td><td>IoT Rules (SQL over MQTT topics)</td><td>Pub/Sub subscriptions + Dataflow</td><td>AWS rules work on topics; Azure routes on properties, body and twin tags</td></tr>
<tr><td>DPS</td><td>Fleet Provisioning / JITP</td><td>Partner</td><td>Both do zero-touch with X.509 claim certs</td></tr>
<tr><td>Direct methods</td><td>MQTT request/response on topics, or Jobs</td><td>Partner</td><td>Azure gives a first-class synchronous call with a timeout</td></tr>
<tr><td>IoT Edge / IoT Operations</td><td>AWS IoT Greengrass</td><td>GDC / Kubernetes at the edge</td><td>IoT Edge runs Docker-compatible modules deployed from the hub</td></tr></table>
<p>In a migration, things become device identities and shadows become twins (named shadows turn into nested sections of the twin, or into modules). Rules become routes, plus an Azure Function for the SQL logic. The AWS CA becomes a CA certificate in IoT Hub, or a DPS enrollment group.</p>
<p>The biggest change in code is the topics. The classic profile of IoT Hub uses fixed ones (<code>devices/{id}/messages/events/</code>), not any topic you like. If your firmware depends on free topics, look at the MQTT broker of Event Grid, or at the MQTT v5 profile of IoT Hub.</p>
<p>And our two problems? The stolen pump is one entry in the registry, and you disable it without touching the others. Pump 17 restarts with one direct method, and the technician hears about it on the phone. New pumps leave the factory with a certificate, and find their hub on their own.</p>
<blockquote>💡 What to remember: every device has its own identity, DPS enrolls it, you talk in four ways (telemetry, C2D message, direct method, twin), and the bill counts chunks of 4 KB. Basic can only listen.</blockquote>
<p>With the connection in place, the next question is how to update the software in all of these devices safely: <a href="#/lesson/iot-fleets-ota">IoT Fleets &amp; OTA Updates</a>. For reading the stream of telemetry at scale, see <a href="#/lesson/azure-event-hubs">Azure Event Hubs</a>.</p>`,
`<p>לא מעט. המודלים קרובים, וההבדלים הגדולים ביותר הם בשורה הראשונה ובשלישית:</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>IoT Hub</td><td>AWS IoT Core</td><td>אין שירות של Google (Cloud IoT Core פרש באוגוסט 2023). brokers של MQTT משותפים ו-Pub/Sub</td><td>ב-AWS משלמים לפי הודעה ולפי דקת חיבור, ב-Azure לפי unit לחודש</td></tr>
<tr><td>Device twin (desired ו-reported)</td><td>Device Shadow (desired ו-reported)</td><td>מאגר משלך (Firestore, Bigtable)</td><td>מודלים מאוד דומים. ב-AWS יש named shadows לכל thing</td></tr>
<tr><td>Message routing</td><td>IoT Rules (SQL מעל topics של MQTT)</td><td>Pub/Sub subscriptions ו-Dataflow</td><td>ב-AWS החוקים עובדים על topics, ב-Azure הניתוב לפי properties, body ו-tags של ה-twin</td></tr>
<tr><td>DPS</td><td>Fleet Provisioning או JITP</td><td>שותפים</td><td>שניהם עושים רישום בלי מגע יד עם תעודות X.509 זמניות</td></tr>
<tr><td>Direct methods</td><td>request/response של MQTT על topics, או Jobs</td><td>שותפים</td><td>ב-Azure יש קריאה סינכרונית מובנית עם timeout</td></tr>
<tr><td>IoT Edge או IoT Operations</td><td>AWS IoT Greengrass</td><td>GDC או Kubernetes ב-edge</td><td>IoT Edge מריץ modules תואמי Docker שנפרסים מה-hub</td></tr></table>
<p>במיגרציה, things הופכים לזהויות של מכשירים ו-shadows הופכים ל-twins (named shadows הופכים לחלקים מקוננים ב-twin, או ל-modules). rules הופכים ל-routes, ועוד Azure Function בשביל לוגיקת ה-SQL. ה-CA של AWS הופך לתעודת CA ב-IoT Hub, או ל-enrollment group ב-DPS.</p>
<p>השינוי הגדול בקוד הוא ה-topics. הפרופיל הקלאסי של IoT Hub משתמש ב-topics קבועים (<code>devices/{id}/messages/events/</code>), ולא בכל topic שתרצה. אם ה-firmware שלך תלוי ב-topics חופשיים, הסתכל על ה-MQTT broker של Event Grid, או על פרופיל MQTT v5 של IoT Hub.</p>
<p>ומה עם שתי הבעיות שלנו? המשאבה הגנובה היא רשומה אחת ב-registry, ואתה משבית אותה בלי לגעת באחרות. משאבה 17 מופעלת מחדש עם direct method אחד, והטכנאי שומע על זה עוד בטלפון. משאבות חדשות יוצאות מהמפעל עם תעודה, ומוצאות לבד את ה-hub שלהן.</p>
<blockquote>💡 מה לזכור: לכל מכשיר יש זהות משלו, DPS רושם אותו, מדברים בארבע דרכים (טלמטריה, הודעת C2D, direct method ו-twin), והחשבון סופר יחידות של 4 KB. שכבת Basic יודעת רק להקשיב.</blockquote>
<p>עכשיו כשיש חיבור, השאלה הבאה היא איך מעדכנים בבטחה את התוכנה בכל המכשירים האלה: <a href="#/lesson/iot-fleets-ota">IoT Fleets ועדכוני OTA</a>. כדי לקרוא את זרם הטלמטריה בקנה מידה גדול, עבור אל <a href="#/lesson/azure-event-hubs">Azure Event Hubs</a>.</p>`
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
    intro: {
      en: `<p>At noon you deploy a small fix to the orders API, straight to production. For almost a minute customers get errors, and then everything is fine again. "It's just the restart", somebody says. In the afternoon a second problem comes up. A function that builds a monthly report fails after a bit less than four minutes, every time, although you've already raised its timeout to unlimited.</p>
<p>The code is fine in both cases. What's missing is an understanding of the platform it runs on: what you rent, what happens during a deployment, and which clock is really ticking. In this lesson we'll choose a place to run the API and a place to run the function, deploy without anybody noticing, connect to a private database, and find out who killed the report.</p>`,
      he: `<p>בצהריים אתה עושה deploy לתיקון קטן ב-API של ההזמנות, ישר ל-production. כמעט דקה שלמה הלקוחות מקבלים שגיאות, ואז הכול חוזר לעבוד. "זה רק ה-restart", מישהו אומר. אחר הצהריים צצה בעיה שנייה. פונקציה שבונה דוח חודשי נכשלת אחרי קצת פחות מארבע דקות, בכל פעם, למרות שכבר העלית את ה-timeout שלה לבלי הגבלה.</p>
<p>הקוד תקין בשני המקרים. מה שחסר הוא הבנה של הפלטפורמה שהוא רץ עליה: מה אתה שוכר, מה קורה בזמן deploy, ואיזה שעון באמת מתקתק. בשיעור הזה נבחר מקום להריץ בו את ה-API ומקום להריץ בו את הפונקציה, נעשה deploy בלי שאף אחד ירגיש, נתחבר לבסיס נתונים פרטי, ונגלה מי הרג את הדוח.</p>`
    },
    analogy: T(
      "An App Service plan is renting a floor in an office building: you pay for the floor every month, and every team (app) you put on it shares the desks. Scale up = a bigger floor, scale out = more floors with the same layout. A deployment slot is a fully furnished twin office next door: you set it up, test it, then swap the nameplates on the doors in one move. Functions on Flex Consumption is a coworking day pass: nothing is reserved, you pay for the hours you sit there, and if you want a desk ready the moment you walk in, you pay a little to keep one 'always ready'.",
      "App Service plan זה כמו לשכור קומה בבניין משרדים: משלמים על הקומה כל חודש, וכל הצוותים (אפליקציות) שאתה שם בה חולקים את השולחנות. Scale up זה קומה גדולה יותר, ו-scale out זה עוד קומות באותו מבנה. Deployment slot הוא משרד תאום מרוהט לגמרי בדלת ליד: מכינים אותו, בודקים אותו, ואז מחליפים את השלטים על הדלתות בתנועה אחת. Functions על Flex Consumption הוא כרטיס יומי לחלל עבודה משותף: שום דבר לא שמור לך, משלמים על השעות שישבת, ואם אתה רוצה שולחן מוכן ברגע שאתה נכנס, משלמים קצת כדי להחזיק אחד במצב always ready."
    ),
    sections: [
      {
        h: T("Two ways to run code without managing servers", "שתי דרכים להריץ קוד בלי לנהל שרתים"),
        body: T(
`<p>Our two programs are different in nature. The API waits for requests all day. The report runs once in a while, when something asks for it. Azure has a service for each.</p>
<p><strong>App Service</strong> is managed hosting for web apps and APIs, in .NET, Java, Node.js, Python, PHP or a container of your own. You get TLS, custom domains, autoscale, deployment slots and built-in authentication ("Easy Auth"), and you never patch the operating system. It always runs on an <strong>App Service plan</strong>, which is what you really pay for.</p>
<p><strong>Azure Functions</strong> is a programming model for code that reacts to events. A function runs when its <strong>trigger</strong> fires: an HTTP request, a timer, a queue message, Service Bus, Event Hubs, Event Grid, a blob, the Cosmos DB change feed and more. <strong>Bindings</strong> read from other services and write to them, by declaration instead of code. Functions have hosting plans of their own, and several of them are built on the same infrastructure as App Service.</p>
<p>Neither is right for everything. Look elsewhere in these cases:</p>
<ul>
<li>You ship <strong>containers</strong>, run several microservices together, or need sidecars, Dapr, KEDA scalers or GPUs: <strong>Azure Container Apps</strong>. It can also host Functions as containers.</li>
<li>You need full control of Kubernetes (operators, custom networking, a service mesh): <strong>AKS</strong>. See <a href="#/lesson/compute-vm-vs-k8s-vs-serverless">VM vs Kubernetes vs serverless</a>.</li>
<li>You have a static site with a small API: <strong>Static Web Apps</strong>. See <a href="#/lesson/azure-static-web-apps-deep">Azure Static Web Apps</a>.</li>
<li>You have long workflows with state, retries and human approvals: <strong>Durable Functions</strong>, which we'll meet below, or a <a href="#/lesson/arch-durable-execution">durable execution</a> engine.</li>
</ul>
<p>The general trade-offs of serverless, such as cold starts and when a VM is cheaper, are in <a href="#/lesson/cloud-serverless">Serverless</a> and <a href="#/lesson/faas-vs-container-serverless">FaaS vs container serverless</a>. Here we ask a more practical question: what exactly do you rent?</p>`,
`<p>שתי התוכניות שלנו שונות באופי. ה-API מחכה לבקשות כל היום. הדוח רץ מדי פעם, כשמשהו מבקש אותו. ל-Azure יש שירות לכל אחת.</p>
<p><strong>App Service</strong> הוא אירוח מנוהל לאפליקציות web ול-APIs, ב-.NET, ב-Java, ב-Node.js, ב-Python, ב-PHP או בקונטיינר משלך. אתה מקבל TLS, דומיינים משלך, autoscale, deployment slots ואימות מובנה ("Easy Auth"), ואף פעם לא עושה patch למערכת ההפעלה. הוא תמיד רץ על <strong>App Service plan</strong>, ועליו אתה באמת משלם.</p>
<p><strong>Azure Functions</strong> הוא מודל תכנות לקוד שמגיב לאירועים. פונקציה רצה כשה-<strong>trigger</strong> שלה נורה: בקשת HTTP, timer, הודעה בתור, Service Bus, Event Hubs, Event Grid, blob, ה-change feed של Cosmos DB ועוד. <strong>Bindings</strong> קוראים משירותים אחרים וכותבים אליהם, בהצהרה במקום בקוד. ל-Functions יש hosting plans משלהן, וכמה מהם בנויים על אותה תשתית של App Service.</p>
<p>אף אחד מהשניים לא מתאים לכול. חפש במקום אחר במקרים האלה:</p>
<ul>
<li>אתה שולח <strong>קונטיינרים</strong>, מריץ כמה microservices ביחד, או צריך sidecars, Dapr, scalers של KEDA או GPU: <strong>Azure Container Apps</strong>. הוא יכול גם לארח Functions כקונטיינרים.</li>
<li>אתה צריך שליטה מלאה ב-Kubernetes (operators, רשת מותאמת, service mesh): <strong>AKS</strong>. ראה <a href="#/lesson/compute-vm-vs-k8s-vs-serverless">VM מול Kubernetes מול serverless</a>.</li>
<li>יש לך אתר סטטי עם API קטן: <strong>Static Web Apps</strong>. ראה <a href="#/lesson/azure-static-web-apps-deep">Azure Static Web Apps</a>.</li>
<li>יש לך תהליכים ארוכים עם state, ניסיונות חוזרים ואישורים של בני אדם: <strong>Durable Functions</strong>, שנפגוש בהמשך, או מנוע <a href="#/lesson/arch-durable-execution">durable execution</a>.</li>
</ul>
<p>השיקולים הכלליים של serverless, כמו cold starts ומתי VM זול יותר, נמצאים בשיעורים <a href="#/lesson/cloud-serverless">Serverless</a> ו-<a href="#/lesson/faas-vs-container-serverless">FaaS מול serverless של קונטיינרים</a>. כאן נשאל שאלה מעשית יותר: מה בדיוק אתה שוכר?</p>`
        )
      },
      {
        h: T("The plan you rent, the slot you swap, the clock you can't change", "ה-plan ששוכרים, ה-slot שמחליפים, והשעון שאי אפשר לשנות"),
        body: T(
`<p>For App Service you rent a <strong>plan</strong>: an operating system, a region, a VM size and a number of instances. Every app in the plan runs on every instance, unless per-app scaling is on, and slots, WebJobs and diagnostics share those instances too. <strong>Scale up</strong> means a bigger tier or size. <strong>Scale out</strong> means more instances: by hand, by autoscale rules, or by automatic scaling on Premium.</p>
<p>The tier also decides which features you have. Look at the column of deployment slots:</p>
<table><tr><th>Tier (as of 2026)</th><th>Compute</th><th>Max instances</th><th>Deployment slots</th><th>Use for</th></tr>
<tr><td>Free, Shared</td><td>Shared VMs, CPU-minute quotas</td><td>1 shared</td><td>None</td><td>Demos only</td></tr>
<tr><td>Basic (B1-B3)</td><td>Dedicated VMs</td><td>3</td><td>None</td><td>Dev/test, low traffic</td></tr>
<tr><td>Standard (S1-S3)</td><td>Dedicated</td><td>10</td><td>5 per app</td><td>Older production apps</td></tr>
<tr><td>Premium v3 / v4 (P0v3-P5mv4)</td><td>Dedicated, faster CPUs, memory-optimized options, zone redundancy</td><td>30</td><td>20 per app</td><td>The default for production</td></tr>
<tr><td>Isolated v2 (I1v2-I6v2)</td><td>App Service Environment v3 inside your VNet</td><td>100 (more on request)</td><td>20 per app</td><td>Full network isolation, compliance, very large scale</td></tr></table>
<p>Slots start at Standard, and Premium is the usual choice for production. What are they good for? A <strong>deployment slot</strong> is a live copy of your app with its own hostname (<code>contoso-api-staging.azurewebsites.net</code>). You deploy the new version there, and customers don't see it. Then you <strong>swap</strong>. App Service warms the staging instances with the production settings, and only when they're ready does it switch the routing.</p>
<p>That solves our noon problem: there's no restart in front of customers, and no cold start. If the new version is bad, swap back. One thing to know is which settings move. A setting marked as a <em>deployment slot setting</em> ("sticky") stays with its slot, and everything else moves with the code.</p>
<p>For <strong>Functions</strong> you choose a hosting plan. The columns that matter to our report are the timeout and the cold start:</p>
<table><tr><th>Plan</th><th>Status</th><th>Default / max timeout</th><th>Max scale</th><th>VNet</th><th>Cold start</th></tr>
<tr><td><strong>Flex Consumption</strong></td><td>GA, recommended for new serverless apps (Linux)</td><td>30 min / unbounded</td><td>1,000 instances per function group</td><td>Yes (integration + private endpoint)</td><td>Scales to zero; optional always-ready instances</td></tr>
<tr><td><strong>Premium (EP1-EP3)</strong></td><td>GA</td><td>30 min / unbounded</td><td>100 Windows, 20-100 Linux</td><td>Yes</td><td>None: at least 1 always-ready instance (always billed)</td></tr>
<tr><td><strong>Dedicated</strong> (App Service plan)</td><td>GA</td><td>30 min / unbounded (needs Always On)</td><td>10-30, 100 on ASE</td><td>Yes</td><td>None while Always On</td></tr>
<tr><td><strong>Container Apps</strong></td><td>GA</td><td>30 min / unbounded with min replicas of 1 or more</td><td>Up to 1,000 replicas</td><td>Yes (environment VNet)</td><td>Only when scaled to zero</td></tr>
<tr><td><strong>Consumption</strong></td><td><strong>Legacy</strong>. Windows still supported; Linux Consumption gets no new features or language versions and retires on September 30, 2028</td><td>5 min / 10 min</td><td>200 Windows, 100 Linux</td><td>No</td><td>Yes</td></tr></table>
<p>For a new serverless app the choice is <strong>Flex Consumption</strong>. Older articles say "Consumption", but that plan is now legacy, and on Linux it's on its way out. Premium and Dedicated are for work that is steady enough to justify paying for instances that are always on.</p>
<p>And who killed the report? It isn't in the table. Whatever the plan and whatever its timeout, a function with an <strong>HTTP trigger</strong> must answer within <strong>230 seconds</strong>, because that's the idle timeout of the load balancer in front of it. You raised one clock, and another one was ticking. For longer work, return 202 at once and continue in the background: with a queue and a worker, or with the async HTTP pattern of Durable Functions.</p>
<p>Let's write exactly that.</p>`,
`<p>ב-App Service אתה שוכר <strong>plan</strong>: מערכת הפעלה, region, גודל VM ומספר instances. כל אפליקציה ב-plan רצה על כל ה-instances, אלא אם per-app scaling פעיל, וגם slots, WebJobs ו-diagnostics חולקים את אותם instances. <strong>Scale up</strong> אומר tier או גודל גדולים יותר. <strong>Scale out</strong> אומר עוד instances: ידנית, לפי חוקי autoscale, או עם automatic scaling ב-Premium.</p>
<p>ה-tier קובע גם אילו יכולות יש לך. הסתכל על העמודה של ה-deployment slots:</p>
<table><tr><th>Tier (נכון ל-2026)</th><th>Compute</th><th>מקסימום instances</th><th>Deployment slots</th><th>מתאים ל</th></tr>
<tr><td>Free, Shared</td><td>VMs משותפים, מכסות של דקות CPU</td><td>1 משותף</td><td>אין</td><td>הדגמות בלבד</td></tr>
<tr><td>Basic (B1-B3)</td><td>VMs ייעודיים</td><td>3</td><td>אין</td><td>Dev ו-test, תעבורה נמוכה</td></tr>
<tr><td>Standard (S1-S3)</td><td>ייעודי</td><td>10</td><td>5 לכל אפליקציה</td><td>אפליקציות פרודקשן ותיקות</td></tr>
<tr><td>Premium v3 / v4 (P0v3-P5mv4)</td><td>ייעודי, מעבדים מהירים יותר, אפשרויות עם הרבה זיכרון, zone redundancy</td><td>30</td><td>20 לכל אפליקציה</td><td>ברירת המחדל לפרודקשן</td></tr>
<tr><td>Isolated v2 (I1v2-I6v2)</td><td>App Service Environment v3 בתוך ה-VNet שלך</td><td>100 (יותר בבקשה)</td><td>20 לכל אפליקציה</td><td>בידוד רשת מלא, רגולציה, scale גדול מאוד</td></tr></table>
<p>Slots מתחילים מ-Standard, ו-Premium הוא הבחירה הרגילה ל-production. למה הם טובים? <strong>Deployment slot</strong> הוא עותק חי של האפליקציה שלך עם hostname משלו (<code>contoso-api-staging.azurewebsites.net</code>). אתה עושה לשם deploy לגרסה החדשה, והלקוחות לא רואים אותה. אחר כך אתה עושה <strong>swap</strong>. App Service מחמם את ה-instances של staging עם ההגדרות של production, ורק כשהם מוכנים הוא מחליף את הניתוב.</p>
<p>זה פותר את הבעיה מהצהריים: אין restart מול הלקוחות, ואין cold start. אם הגרסה החדשה לא טובה, עושים swap חזרה. כדאי לדעת אילו הגדרות זזות. הגדרה שמסומנת כ-<em>deployment slot setting</em> ("דביקה") נשארת עם ה-slot שלה, וכל השאר זז יחד עם הקוד.</p>
<p>ל-<strong>Functions</strong> בוחרים hosting plan. העמודות החשובות לדוח שלנו הן ה-timeout וה-cold start:</p>
<table><tr><th>Plan</th><th>סטטוס</th><th>Timeout ברירת מחדל ומקסימום</th><th>Scale מקסימלי</th><th>VNet</th><th>Cold start</th></tr>
<tr><td><strong>Flex Consumption</strong></td><td>GA, המומלץ לאפליקציות serverless חדשות (Linux)</td><td>30 דקות, בלי תקרה</td><td>1,000 instances לכל function group</td><td>כן (integration ו-private endpoint)</td><td>יורד לאפס, עם instances אופציונליים במצב always ready</td></tr>
<tr><td><strong>Premium (EP1-EP3)</strong></td><td>GA</td><td>30 דקות, בלי תקרה</td><td>100 ב-Windows, 20 עד 100 ב-Linux</td><td>כן</td><td>אין: לפחות instance אחד תמיד מוכן (ותמיד בחיוב)</td></tr>
<tr><td><strong>Dedicated</strong> (App Service plan)</td><td>GA</td><td>30 דקות, בלי תקרה (צריך Always On)</td><td>10 עד 30, ו-100 ב-ASE</td><td>כן</td><td>אין כל עוד Always On פעיל</td></tr>
<tr><td><strong>Container Apps</strong></td><td>GA</td><td>30 דקות, בלי תקרה כשמינימום ה-replicas הוא 1 ומעלה</td><td>עד 1,000 replicas</td><td>כן (ה-VNet של ה-environment)</td><td>רק כשיורדים לאפס</td></tr>
<tr><td><strong>Consumption</strong></td><td><strong>Legacy</strong>. ב-Windows עדיין נתמך. Linux Consumption לא מקבל יכולות או גרסאות שפה חדשות, ופורש ב-30 בספטמבר 2028</td><td>5 דקות, מקסימום 10</td><td>200 ב-Windows, 100 ב-Linux</td><td>לא</td><td>כן</td></tr></table>
<p>לאפליקציית serverless חדשה הבחירה היא <strong>Flex Consumption</strong>. במאמרים ישנים כתוב "Consumption", אבל ה-plan הזה הוא היום legacy, וב-Linux הוא בדרך החוצה. Premium ו-Dedicated מתאימים לעבודה יציבה מספיק כדי להצדיק תשלום על instances שתמיד דולקים.</p>
<p>ומי הרג את הדוח? זה לא כתוב בטבלה. לא משנה מה ה-plan ומה ה-timeout שלו, פונקציה עם <strong>HTTP trigger</strong> חייבת לענות בתוך <strong>230 שניות</strong>, כי זה ה-idle timeout של ה-load balancer שעומד לפניה. הארכת שעון אחד, ושעון אחר תקתק. לעבודה ארוכה יותר, החזר 202 מיד והמשך ברקע: עם תור ו-worker, או עם דפוס ה-async HTTP של Durable Functions.</p>
<p>בוא נכתוב בדיוק את זה.</p>`
        )
      },
      {
        h: T("Answer fast, work later, and swap", "לענות מהר, לעבוד אחר כך, ולעשות swap"),
        body: T(
`<p>This is a function app in Python (the v2 programming model) with two functions. The first takes an HTTP request and drops the work on a queue. The second wakes up for each message on that queue. While you read, look for the code that connects to the queue:</p>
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
<p>There isn't any. The <strong>output binding</strong> writes to the queue when you call <code>out.set</code>, and the trigger reads from it. The caller gets its 202 in a moment, and <code>process</code> can run far longer than 230 seconds. If it throws an exception the message is tried again, and after enough failures it goes to a poison queue.</p>
<p>How does the binding know which queue account to use, and with what key? <code>connection="Jobs"</code> means "read the settings that start with <code>Jobs__</code>". Set <code>Jobs__queueServiceUri</code>, give the app's managed identity the role <em>Storage Queue Data Contributor</em>, and there is no key anywhere.</p>
<p>Next, the commands. The first part creates the function app on Flex Consumption and publishes it. The second is the deployment of the API that should have happened at noon:</p>
<pre># Flex Consumption app with a system-assigned identity
az functionapp create -g rg-app -n contoso-orders-fn --storage-account contosofnstore \\
  --flexconsumption-location westeurope --runtime python --runtime-version 3.12 \\
  --assign-identity [system]
func azure functionapp publish contoso-orders-fn

# App Service: staging slot, deploy, swap, roll back by swapping again
az webapp deployment slot create -g rg-app -n contoso-api --slot staging
az webapp deploy -g rg-app -n contoso-api --slot staging --src-path app.zip --type zip
az webapp deployment slot swap -g rg-app -n contoso-api --slot staging --target-slot production</pre>
<p>The new version goes to <code>staging</code>. You check it there, on its own address, and then the last line makes it production. To roll back, run that line again.</p>
<p>And here is the API's infrastructure in Bicep. Look for four things: three instances across zones, an identity, a password that isn't written, and the staging slot at the end:</p>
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
}</pre>
<p>The value of <code>DB_PASSWORD</code> is only a pointer to a Key Vault. The platform fetches the secret, and the code reads an ordinary environment variable. <code>healthCheckPath</code> tells App Service how to find a sick instance. The comment next to <code>virtualNetworkSubnetId</code> says "outbound only", and that's a detail many people get wrong. Let's see why.</p>`,
`<p>זו אפליקציית Functions ב-Python (מודל התכנות v2) עם שתי פונקציות. הראשונה מקבלת בקשת HTTP ומניחה את העבודה בתור. השנייה מתעוררת על כל הודעה בתור הזה. תוך כדי קריאה, חפש את הקוד שמתחבר לתור:</p>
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
<p>אין כזה. ה-<strong>output binding</strong> כותב לתור כשאתה קורא ל-<code>out.set</code>, וה-trigger קורא ממנו. מי שקרא מקבל 202 תוך רגע, ו-<code>process</code> יכולה לרוץ הרבה יותר מ-230 שניות. אם היא זורקת exception ההודעה מנוסה שוב, ואחרי מספיק כישלונות היא עוברת ל-poison queue.</p>
<p>איך ה-binding יודע באיזה חשבון של תורים להשתמש, ועם איזה מפתח? <code>connection="Jobs"</code> אומר "קרא את ההגדרות שמתחילות ב-<code>Jobs__</code>". הגדר את <code>Jobs__queueServiceUri</code>, תן ל-managed identity של האפליקציה את התפקיד <em>Storage Queue Data Contributor</em>, ואין מפתח בשום מקום.</p>
<p>עכשיו הפקודות. החלק הראשון יוצר את אפליקציית ה-Functions על Flex Consumption ומפרסם אותה. השני הוא ה-deploy של ה-API שהיה צריך לקרות בצהריים:</p>
<pre># Flex Consumption app with a system-assigned identity
az functionapp create -g rg-app -n contoso-orders-fn --storage-account contosofnstore \\
  --flexconsumption-location westeurope --runtime python --runtime-version 3.12 \\
  --assign-identity [system]
func azure functionapp publish contoso-orders-fn

# App Service: staging slot, deploy, swap, roll back by swapping again
az webapp deployment slot create -g rg-app -n contoso-api --slot staging
az webapp deploy -g rg-app -n contoso-api --slot staging --src-path app.zip --type zip
az webapp deployment slot swap -g rg-app -n contoso-api --slot staging --target-slot production</pre>
<p>הגרסה החדשה הולכת ל-<code>staging</code>. אתה בודק אותה שם, בכתובת משלה, ואז השורה האחרונה הופכת אותה ל-production. כדי לחזור אחורה, הרץ את השורה הזאת שוב.</p>
<p>והנה התשתית של ה-API ב-Bicep. חפש ארבעה דברים: שלושה instances על פני zones, זהות, סיסמה שלא כתובה, ואת ה-slot של staging בסוף:</p>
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
}</pre>
<p>הערך של <code>DB_PASSWORD</code> הוא רק הפניה ל-Key Vault. הפלטפורמה מביאה את הסוד, והקוד קורא משתנה סביבה רגיל. <code>healthCheckPath</code> אומר ל-App Service איך למצוא instance חולה. ההערה ליד <code>virtualNetworkSubnetId</code> אומרת "outbound only", וזה פרט שהרבה אנשים מפספסים. נראה למה.</p>`
        )
      },
      {
        h: T("In is not out: networking, identity and secrets", "פנימה זה לא החוצה: רשת, זהות וסודות"),
        body: T(
`<p>Our API has to reach a SQL database that has only a private address. The API itself should be open only to the company network. These sound like one requirement, "make it private", but they are two features that <strong>point in opposite directions</strong>. The last row says what each one does <em>not</em> do:</p>
<table><tr><th></th><th>VNet integration</th><th>Private endpoint</th></tr>
<tr><td>Direction</td><td><strong>Outbound</strong>: the app calls into your VNet (SQL on a private endpoint, an internal API, on-prem over VPN)</td><td><strong>Inbound</strong>: clients in your VNet reach the app on a private IP</td></tr>
<tr><td>Needs</td><td>A dedicated subnet delegated to <code>Microsoft.Web/serverFarms</code> (plan for /26 so scale-out doesn't run out of IPs)</td><td>A subnet for the private endpoint NIC + a <code>privatelink.azurewebsites.net</code> private DNS zone</td></tr>
<tr><td>Does NOT do</td><td>Make the app private: it still has a public hostname</td><td>Route the app's own outbound calls into the VNet</td></tr></table>
<p>So the database needs VNet integration, and the company network needs a private endpoint. A fully private app has <strong>both</strong>, with public network access disabled. Before you close the door, think of your own way in: the deployment site of the app (SCM, also called Kudu) becomes private too, so the CI runner must be inside the network, or be a self-hosted agent.</p>
<p>With the network in place, use a <strong>managed identity</strong> (system- or user-assigned) for every call to Azure: Storage, Service Bus, SQL, Key Vault. Trigger connections in Functions support it too, through the <code>__serviceUri</code> and <code>__fullyQualifiedNamespace</code> settings.</p>
<p>Some secrets remain, such as the key of an outside API. <strong>App Settings</strong> become environment variables. They're encrypted at rest, but visible to anyone with Contributor on the app. So keep the secret in Key Vault and put a <strong>Key Vault reference</strong> in the setting, <code>@Microsoft.KeyVault(SecretUri=...)</code>. The app's identity needs the role <em>Key Vault Secrets User</em>. Leave the version out of the URI, and rotations are picked up automatically, within 24 hours or on restart. Never put secrets in <code>appsettings.json</code> in the repo.</p>
<p>Finally, a short list of settings to turn on in every app:</p>
<ul>
<li>HTTPS only, with TLS 1.2 as the minimum;</li>
<li>FTP disabled, and basic auth on SCM disabled;</li>
<li>access restrictions on the SCM site;</li>
<li>Easy Auth (Entra ID) in front of internal apps;</li>
<li>function keys treated as secrets, and preferably Entra auth or API Management in front.</li>
</ul>
<p>More about secrets is in <a href="#/lesson/cloud-secrets-management">Secrets management in the cloud</a>. The app is now private and deploys quietly. What will it do when traffic jumps?</p>`,
`<p>ה-API שלנו צריך להגיע לבסיס נתונים של SQL שיש לו רק כתובת פרטית. ה-API עצמו צריך להיות פתוח רק לרשת של החברה. זה נשמע כמו דרישה אחת, "תעשה את זה פרטי", אבל אלה שתי יכולות <strong>שמצביעות לכיוונים הפוכים</strong>. השורה האחרונה אומרת מה כל אחת <em>לא</em> עושה:</p>
<table><tr><th></th><th>VNet integration</th><th>Private endpoint</th></tr>
<tr><td>כיוון</td><td><strong>יוצא</strong>: האפליקציה קוראת לתוך ה-VNet שלך (SQL על private endpoint, API פנימי, on-prem דרך VPN)</td><td><strong>נכנס</strong>: לקוחות בתוך ה-VNet מגיעים לאפליקציה על IP פרטי</td></tr>
<tr><td>צריך</td><td>Subnet ייעודי עם delegation ל-<code>Microsoft.Web/serverFarms</code> (תתכנן /26 כדי ש-scale out לא יגמור את ה-IPs)</td><td>Subnet בשביל ה-NIC של ה-private endpoint, ו-private DNS zone בשם <code>privatelink.azurewebsites.net</code></td></tr>
<tr><td>לא עושה</td><td>לא הופך את האפליקציה לפרטית: עדיין יש לה hostname ציבורי</td><td>לא מנתב את הקריאות היוצאות של האפליקציה לתוך ה-VNet</td></tr></table>
<p>אז בסיס הנתונים צריך VNet integration, ורשת החברה צריכה private endpoint. לאפליקציה פרטית לגמרי יש <strong>את שניהם</strong>, והגישה מהרשת הציבורית כבויה. לפני שאתה סוגר את הדלת, חשוב על הדרך שלך פנימה: גם אתר ה-deploy של האפליקציה (SCM, שנקרא גם Kudu) הופך לפרטי, ולכן ה-runner של ה-CI חייב להיות בתוך הרשת, או להיות self-hosted agent.</p>
<p>אחרי שהרשת במקום, השתמש ב-<strong>managed identity</strong> (system-assigned או user-assigned) לכל קריאה ל-Azure: Storage, Service Bus, SQL ו-Key Vault. גם ה-connections של triggers ב-Functions תומכים בזה, דרך ההגדרות <code>__serviceUri</code> ו-<code>__fullyQualifiedNamespace</code>.</p>
<p>נשארים כמה סודות, למשל מפתח של API חיצוני. <strong>App Settings</strong> הופכים למשתני סביבה. הם מוצפנים ב-rest, אבל גלויים לכל מי שיש לו Contributor על האפליקציה. לכן שמור את הסוד ב-Key Vault, ובהגדרה שים <strong>Key Vault reference</strong>, <code>@Microsoft.KeyVault(SecretUri=...)</code>. הזהות של האפליקציה צריכה את התפקיד <em>Key Vault Secrets User</em>. אל תכתוב גרסה ב-URI, והחלפות של הסוד ייקלטו אוטומטית, בתוך 24 שעות או ב-restart. אף פעם אל תשים סודות ב-<code>appsettings.json</code> בתוך ה-repo.</p>
<p>ולסיום, רשימה קצרה של הגדרות שכדאי להפעיל בכל אפליקציה:</p>
<ul>
<li>רק HTTPS, עם TLS 1.2 כמינימום.</li>
<li>FTP כבוי, וגם basic auth של SCM כבוי.</li>
<li>access restrictions על אתר ה-SCM.</li>
<li>Easy Auth (Entra ID) לפני אפליקציות פנימיות.</li>
<li>function keys שמתייחסים אליהם כסודות, ועדיף אימות של Entra או API Management מלפנים.</li>
</ul>
<p>עוד על סודות בשיעור <a href="#/lesson/cloud-secrets-management">ניהול סודות בענן</a>. האפליקציה עכשיו פרטית ועושה deploy בשקט. מה היא תעשה כשהתעבורה תקפוץ?</p>`
        )
      },
      {
        h: T("Traffic peaks, long jobs and the monthly bill", "שיאי תעבורה, עבודות ארוכות והחשבון החודשי"),
        body: T(
`<p>The two services grow differently. <strong>App Service</strong> scales the whole plan, by CPU, memory, the length of the HTTP queue, or a schedule. <strong>Functions on Flex Consumption</strong> scale <em>per function</em>. HTTP triggers scale together, each queue or Event Hubs trigger scales by its own backlog, and you can tune how many calls one instance handles at the same time. With Event Hubs there is a ceiling: you can't use more instances than partitions.</p>
<p>The price of scaling down to zero is the <strong>cold start</strong>. On Flex Consumption and Consumption, the first request waits for the host to start and for your imports. If that hurts, keep instances always ready (on Flex), use Premium, which has at least one warm instance, use Dedicated with Always On, or Container Apps with <code>minReplicas: 1</code>. Small packages help everywhere, and so does moving heavy initialization out of the hot path.</p>
<p>For work with many steps there is <strong>Durable Functions</strong>. You write an orchestrator as normal code: call activity A, run B 100 times in parallel, wait for an approval or for a timer of several days. The state is saved in checkpoints to a storage backend: Azure Storage by default, MSSQL, or the managed <em>Durable Task Scheduler</em>. So the orchestration survives restarts, the 230 seconds of HTTP and the 10 minutes of Consumption.</p>
<p>It has one strict rule. The orchestrator is replayed from its history, so it must be deterministic: no <code>datetime.now()</code>, no random and no direct I/O inside it. Those belong in activities.</p>
<p>For <strong>reliability</strong>, use zone redundancy on Premium v3/v4 and Isolated v2 plans. It needs at least 2-3 instances, and in most regions you set it at creation. Flex Consumption has it where supported. App Service has no built-in failover between regions, so multi-region means two apps in two regions behind Front Door or Traffic Manager. And set <code>healthCheckPath</code>, so that bad instances are taken out of rotation.</p>
<p>What about <strong>cost</strong>? One plan can host many small apps, which saves money until one noisy app disturbs its neighbours. Slots are free, but they run on the same instances. Premium Functions bill for the always-ready instance 24/7. The surprise bills are usually one of these:</p>
<ul>
<li>a big Premium plan that was left on after a hackathon;</li>
<li>autoscale with no maximum, where a storm of retries becomes 30 instances;</li>
<li>a poison message on a queue trigger that is retried forever.</li>
</ul>
<p>Alert on HTTP 5xx and on the p95 of the response time, on the plan's CPU and memory percentage, on failed function executions, on the age of the backlog in your queues or Event Hubs, and on the number of instances against the maximum of the plan.</p>
<p>That's the Azure picture. If you know Lambda or Cloud Run, here is how it maps.</p>`,
`<p>שני השירותים גדלים אחרת. <strong>App Service</strong> מגדיל את כל ה-plan, לפי CPU, זיכרון, אורך תור ה-HTTP או לוח זמנים. <strong>Functions על Flex Consumption</strong> גדלות <em>לכל פונקציה בנפרד</em>. כל ה-HTTP triggers גדלים יחד, כל trigger של queue או של Event Hubs גדל לפי ה-backlog שלו, ואפשר לכוונן בכמה קריאות instance אחד מטפל באותו זמן. עם Event Hubs יש תקרה: אי אפשר להשתמש ביותר instances ממספר ה-partitions.</p>
<p>המחיר של ירידה לאפס הוא ה-<strong>cold start</strong>. ב-Flex Consumption וב-Consumption, הבקשה הראשונה מחכה לעליית ה-host ול-imports שלך. אם זה כואב, השאר instances במצב always ready (ב-Flex), השתמש ב-Premium שיש בו לפחות instance חם אחד, ב-Dedicated עם Always On, או ב-Container Apps עם <code>minReplicas: 1</code>. חבילות קטנות עוזרות בכל מקום, וגם הוצאה של אתחול כבד מהמסלול החם.</p>
<p>לעבודה עם הרבה שלבים יש <strong>Durable Functions</strong>. אתה כותב orchestrator כקוד רגיל: קרא ל-activity A, הרץ את B במקביל 100 פעמים, חכה לאישור או ל-timer של כמה ימים. ה-state נשמר ב-checkpoints ב-backend של אחסון: Azure Storage כברירת מחדל, MSSQL, או ה-<em>Durable Task Scheduler</em> המנוהל. כך התהליך שורד restarts, את 230 השניות של HTTP ואת 10 הדקות של Consumption.</p>
<p>יש לו כלל קשוח אחד. ה-orchestrator משוחזר מההיסטוריה שלו, ולכן הוא חייב להיות דטרמיניסטי: בלי <code>datetime.now()</code>, בלי random ובלי I/O ישיר בתוכו. כל אלה שייכים ל-activities.</p>
<p>בשביל <strong>אמינות</strong>, השתמש ב-zone redundancy ב-plans של Premium v3 או v4 ושל Isolated v2. צריך לפחות 2 עד 3 instances, וברוב ה-regions קובעים את זה ביצירה. ב-Flex Consumption זה קיים איפה שזה נתמך. ל-App Service אין failover מובנה בין regions, ולכן multi-region אומר שתי אפליקציות בשני regions מאחורי Front Door או Traffic Manager. והגדר <code>healthCheckPath</code>, כדי ש-instances בעייתיים יוצאו מהסבב.</p>
<p>ומה עם <strong>העלות</strong>? plan אחד יכול לארח הרבה אפליקציות קטנות, וזה חוסך כסף עד שאפליקציה רועשת אחת מפריעה לשכנות. slots לא עולים כסף, אבל רצים על אותם instances. ב-Premium של Functions משלמים על ה-instance שתמיד מוכן, 24/7. החשבונות המפתיעים הם בדרך כלל אחד מאלה:</p>
<ul>
<li>plan גדול של Premium שנשאר דולק אחרי hackathon.</li>
<li>autoscale בלי מקסימום, וסערת retries הופכת ל-30 instances.</li>
<li>הודעת poison ב-queue trigger, שמנסים אותה שוב ושוב בלי סוף.</li>
</ul>
<p>הגדר התראות על שגיאות HTTP 5xx ועל ה-p95 של זמן התגובה, על אחוז ה-CPU והזיכרון של ה-plan, על ריצות שנכשלו ב-Functions, על גיל ה-backlog בתורים או ב-Event Hubs, ועל מספר ה-instances ביחס למקסימום של ה-plan.</p>
<p>זו התמונה ב-Azure. אם אתה מכיר Lambda או Cloud Run, הנה איך זה ממופה.</p>`
        )
      },
      {
        h: T("Coming from Lambda or Cloud Run", "אם אתה מגיע מ-Lambda או מ-Cloud Run"),
        body: T(
`<p>The names line up well. The differences in the last column are mostly about what you pay for and where the limits are:</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>App Service</td><td>Elastic Beanstalk (App Runner is closed to new customers)</td><td>App Engine, Cloud Run</td><td>App Service bills a plan of VMs that many apps can share; Cloud Run bills per request/instance time</td></tr>
<tr><td>Functions (Flex Consumption)</td><td>Lambda</td><td>Cloud Run functions</td><td>Lambda caps a run at 30 minutes; Flex has no enforced max (but HTTP still answers within 230 s)</td></tr>
<tr><td>Triggers and bindings</td><td>Event source mappings + SDK calls</td><td>Eventarc triggers + SDK calls</td><td>Azure output/input bindings remove client code for common services</td></tr>
<tr><td>Durable Functions</td><td>Step Functions</td><td>Workflows</td><td>Durable is code-first (orchestrator in your language), Step Functions is state-machine JSON first</td></tr>
<tr><td>Deployment slots</td><td>Lambda aliases + weighted versions; Beanstalk blue/green</td><td>Cloud Run traffic splitting by revision</td><td>Slots are full apps with their own hostname and sticky settings</td></tr>
<tr><td>Container Apps</td><td>ECS on Fargate, or ECS Express Mode as the simple path</td><td>Cloud Run</td><td>Container Apps adds KEDA scalers and Dapr out of the box</td></tr></table>
<p>When you move a Lambda function, the handler becomes a decorated function and event source mappings become triggers. The IAM execution role becomes a managed identity with RBAC roles, Lambda layers become packages in the deployment, and provisioned concurrency maps to always-ready instances on Flex.</p>
<p>Two things surprise people. One you've already met: the 230 seconds of HTTP, instead of API Gateway's integration timeout. The other is that in Functions one host process serves many calls at the same time, with a concurrency per instance greater than 1 by default. Global state and connection pools therefore behave differently from Lambda, and code that assumed "one request per process" can break.</p>
<p>Back to that day. The noon deployment now goes to a staging slot and is swapped in warm, so nobody sees a restart. The report returns 202, runs behind a queue, and no longer cares about the load balancer. Neither of them needed a change in business logic.</p>
<blockquote>💡 What to remember: the plan is what you pay for, a slot is how you deploy, and Flex Consumption is the serverless default. VNet integration goes out, a private endpoint comes in. And HTTP has 230 seconds, whatever you configure.</blockquote>
<p>To decide between functions and containers for your next service, read <a href="#/lesson/faas-vs-container-serverless">FaaS vs container serverless</a>. For workflows that last hours or days, continue with <a href="#/lesson/arch-durable-execution">Durable execution</a>.</p>`,
`<p>השמות מתאימים זה לזה יפה. ההבדלים בעמודה האחרונה הם בעיקר על מה משלמים ואיפה המגבלות:</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>App Service</td><td>Elastic Beanstalk (App Runner סגור ללקוחות חדשים)</td><td>App Engine, Cloud Run</td><td>ב-App Service משלמים על plan של VMs שהרבה אפליקציות חולקות. ב-Cloud Run משלמים לפי זמן בקשה או instance</td></tr>
<tr><td>Functions (Flex Consumption)</td><td>Lambda</td><td>Cloud Run functions</td><td>Lambda מגביל ריצה ל-30 דקות. ב-Flex אין מקסימום שנאכף (אבל HTTP עדיין חייב לענות תוך 230 שניות)</td></tr>
<tr><td>Triggers ו-bindings</td><td>Event source mappings וקריאות SDK</td><td>Triggers של Eventarc וקריאות SDK</td><td>ה-bindings של Azure חוסכים קוד client לשירותים נפוצים</td></tr>
<tr><td>Durable Functions</td><td>Step Functions</td><td>Workflows</td><td>Durable הוא code-first (ה-orchestrator בשפה שלך), ו-Step Functions מתחיל ממכונת מצבים ב-JSON</td></tr>
<tr><td>Deployment slots</td><td>Lambda aliases עם גרסאות משוקללות, blue/green ב-Beanstalk</td><td>פיצול תעבורה לפי revision ב-Cloud Run</td><td>Slots הם אפליקציות מלאות עם hostname משלהן והגדרות דביקות</td></tr>
<tr><td>Container Apps</td><td>ECS על Fargate, או ECS Express Mode כמסלול הפשוט</td><td>Cloud Run</td><td>ב-Container Apps יש scalers של KEDA ו-Dapr מובנים</td></tr></table>
<p>כשמעבירים פונקציית Lambda, ה-handler הופך לפונקציה עם decorator, ו-event source mappings הופכים ל-triggers. ה-IAM execution role הופך ל-managed identity עם תפקידי RBAC, ה-Lambda layers הופכים לחבילות בתוך ה-deployment, ו-provisioned concurrency מקביל ל-instances במצב always ready ב-Flex.</p>
<p>שני דברים מפתיעים אנשים. אחד כבר פגשת: 230 השניות של HTTP, במקום ה-integration timeout של API Gateway. השני הוא שב-Functions תהליך host אחד משרת הרבה קריאות באותו זמן, עם concurrency לכל instance שגדול מ-1 כברירת מחדל. לכן state גלובלי ו-connection pools מתנהגים אחרת מאשר ב-Lambda, וקוד שהניח "בקשה אחת לכל תהליך" יכול להישבר.</p>
<p>נחזור ליום ההוא. ה-deploy של הצהריים הולך עכשיו ל-slot של staging ונכנס חם ב-swap, כך שאף אחד לא רואה restart. הדוח מחזיר 202, רץ מאחורי תור, וכבר לא אכפת לו מה-load balancer. אף אחד מהשניים לא דרש שינוי בלוגיקה העסקית.</p>
<blockquote>💡 מה לזכור: ה-plan הוא מה שמשלמים עליו, slot הוא הדרך לעשות deploy, ו-Flex Consumption הוא ברירת המחדל של serverless. VNet integration יוצא החוצה, private endpoint נכנס פנימה. ול-HTTP יש 230 שניות, לא משנה מה תגדיר.</blockquote>
<p>כדי להחליט בין פונקציות לקונטיינרים בשירות הבא שלך, קרא את <a href="#/lesson/faas-vs-container-serverless">FaaS מול serverless של קונטיינרים</a>. לתהליכים שנמשכים שעות או ימים, המשך אל <a href="#/lesson/arch-durable-execution">Durable execution</a>.</p>`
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
    intro: {
      en: `<p>At two in the morning the payments service can't start, because a secret is missing from Key Vault. Somebody deleted it. "Who, and when?" is an easy question for an audit log, so you open the portal and search. There are no results. The log isn't empty because nothing happened. It's empty because nobody ever told that vault to send its logs anywhere.</p>
<p>The next month everyone has learned the lesson, and every log of every resource is switched on. Then the invoice arrives, and the monitoring line has doubled.</p>
<p>Between "we have no logs" and "we pay for all of them" there is a sensible middle. In this lesson we'll find it: what Azure collects on its own and what it doesn't, how to ask questions with KQL, which alert to use when, and how to bring the bill down without going blind again.</p>`,
      he: `<p>בשתיים בלילה שירות התשלומים לא עולה, כי חסר סוד ב-Key Vault. מישהו מחק אותו. "מי, ומתי?" זו שאלה קלה ל-audit log, אז אתה פותח את הפורטל ומחפש. אין תוצאות. הלוג לא ריק כי לא קרה כלום. הוא ריק כי אף אחד לא אמר ל-vault הזה לשלוח את הלוגים שלו לאנשהו.</p>
<p>בחודש הבא כולם כבר למדו את הלקח, וכל לוג של כל משאב מופעל. ואז מגיעה החשבונית, והשורה של הניטור הוכפלה.</p>
<p>בין "אין לנו לוגים" לבין "אנחנו משלמים על כולם" יש אמצע הגיוני. בשיעור הזה נמצא אותו: מה Azure אוסף לבד ומה לא, איך שואלים שאלות ב-KQL, באיזו התראה משתמשים ומתי, ואיך מורידים את החשבון בלי להתעוור שוב.</p>`
    },
    analogy: T(
      "Azure Monitor is a hospital's monitoring system. Metrics are the bedside monitors: a few numbers (pulse, blood pressure) updated every minute, cheap to keep and perfect for alarms. Logs are the patient files in the records room (the Log Analytics workspace): every note, test and event, searchable by a skilled clerk who speaks KQL. Diagnostic settings are the forms that tell each ward to send its paperwork to the records room; forget the form and that ward's history never arrives. Table plans are filing choices: the active cabinet by the nurses' desk (Analytics), the basement archive (Basic, Auxiliary). Azure Data Explorer is the research institute next door that runs the same filing system at a scale no single hospital needs.",
      "Azure Monitor הוא מערך הניטור של בית חולים. Metrics הם המוניטורים ליד המיטה: כמה מספרים (דופק, לחץ דם) שמתעדכנים כל דקה, זולים לשמירה ומושלמים להתראות. הלוגים הם התיקים הרפואיים בארכיון (ה-Log Analytics workspace): כל הערה, בדיקה ואירוע, וכל אחד מהם אפשר למצוא דרך פקיד מיומן שמדבר KQL. Diagnostic settings הם הטפסים שאומרים לכל מחלקה לשלוח את הניירת לארכיון. שוכחים את הטופס, וההיסטוריה של המחלקה הזו אף פעם לא מגיעה. Table plans הם החלטות תיוק: הארון הפעיל ליד עמדת האחיות (Analytics), והארכיון במרתף (Basic, Auxiliary). Azure Data Explorer הוא מכון המחקר הסמוך, שמריץ את אותה שיטת תיוק בקנה מידה שאף בית חולים בודד לא צריך."
    ),
    sections: [
      {
        h: T("What arrives by itself, and what doesn't", "מה מגיע לבד, ומה לא"),
        body: T(
`<p>The empty search has a simple explanation. Azure Monitor isn't one store but several, and only one of them fills up without your help. (The ideas behind metrics, logs and traces are in <a href="#/lesson/obs-metrics">Metrics</a>, <a href="#/lesson/obs-logs">Logs</a> and <a href="#/lesson/obs-traces">Traces</a>, and the vendors are in <a href="#/lesson/obs-landscape">The observability landscape</a>. Here we stay with what's built into Azure.)</p>
<ul>
<li><strong>Azure Monitor Metrics</strong> is a time-series store. The platform metrics of every Azure resource are collected automatically, with no setup, at 1-minute granularity, and kept for 93 days. It's fast and cheap, and the right source for most alerts.</li>
<li><strong>Azure Monitor Logs</strong> is a <strong>Log Analytics workspace</strong> that holds tables (<code>AzureActivity</code>, <code>AppRequests</code>, <code>ContainerLogV2</code>, <code>Syslog</code>, your own <code>*_CL</code>). You query them with <strong>KQL</strong>. Nothing lands here unless you send it, and this is where our audit log should have been.</li>
<li><strong>Application Insights</strong> follows your application: requests, dependencies, exceptions, traces and availability tests. It's workspace-based only, so its data lives in <code>App*</code> tables in a workspace.</li>
<li><strong>Azure Managed Prometheus and Managed Grafana</strong> are for Kubernetes and Prometheus-style metrics. They use an <em>Azure Monitor workspace</em>, which is a different resource from a Log Analytics workspace despite the name.</li>
<li><strong>Azure Data Explorer (ADX)</strong> is the Kusto engine itself, as a cluster you run. The language is the same KQL, but the schema, ingestion and retention policies are yours.</li>
</ul>
<p><strong>Log Analytics</strong> is the natural home for the logs of Azure resources, VMs and containers, for application telemetry, and for security, since Microsoft Sentinel runs on a workspace. Three situations point elsewhere. If you ingest terabytes a day of custom telemetry and need cheap long retention and full control, look at ADX, or at Fabric Eventhouse, which uses the same engine. If your organization has standardized on Datadog, Grafana Cloud or Elastic, export to it through diagnostic settings to Event Hubs. And if you need only metrics, Prometheus is enough.</p>
<p>So logs come only when they're sent. Who sends them?</p>`,
`<p>לחיפוש הריק יש הסבר פשוט. Azure Monitor הוא לא מאגר אחד אלא כמה, ורק אחד מהם מתמלא בלי העזרה שלך. (הרעיונות שמאחורי metrics, לוגים ו-traces נמצאים בשיעורים <a href="#/lesson/obs-metrics">Metrics</a>, <a href="#/lesson/obs-logs">לוגים</a> ו-<a href="#/lesson/obs-traces">Traces</a>, והספקים בשיעור <a href="#/lesson/obs-landscape">נוף ה-observability</a>. כאן נישאר עם מה שמובנה ב-Azure.)</p>
<ul>
<li><strong>Azure Monitor Metrics</strong> הוא מאגר time-series. ה-platform metrics של כל משאב ב-Azure נאספים אוטומטית, בלי הגדרה, ברזולוציה של דקה, ונשמרים 93 ימים. הוא מהיר וזול, והמקור הנכון לרוב ההתראות.</li>
<li><strong>Azure Monitor Logs</strong> הוא <strong>Log Analytics workspace</strong> שמחזיק טבלאות (<code>AzureActivity</code>, <code>AppRequests</code>, <code>ContainerLogV2</code>, <code>Syslog</code>, וטבלאות <code>*_CL</code> משלך). שואלים עליהן ב-<strong>KQL</strong>. שום דבר לא נוחת כאן אם לא שולחים אותו, וכאן ה-audit log שלנו היה צריך להיות.</li>
<li><strong>Application Insights</strong> עוקב אחרי האפליקציה שלך: בקשות, dependencies, exceptions, traces ובדיקות זמינות. הוא קיים רק במודל workspace-based, ולכן הדאטה שלו יושב בטבלאות <code>App*</code> בתוך workspace.</li>
<li><strong>Azure Managed Prometheus ו-Managed Grafana</strong> מיועדים ל-Kubernetes ול-metrics בסגנון Prometheus. הם משתמשים ב-<em>Azure Monitor workspace</em>, שלמרות השם הוא משאב אחר מ-Log Analytics workspace.</li>
<li><strong>Azure Data Explorer (ADX)</strong> הוא מנוע ה-Kusto עצמו, כ-cluster שאתה מריץ. השפה היא אותה KQL, אבל ה-schema, ה-ingestion ומדיניות ה-retention הם שלך.</li>
</ul>
<p><strong>Log Analytics</strong> הוא הבית הטבעי ללוגים של משאבי Azure, של VMs ושל קונטיינרים, לטלמטריה של אפליקציות, וגם לאבטחה, כי Microsoft Sentinel רץ על workspace. שלושה מצבים מכוונים למקום אחר. אם אתה מכניס טרה-בייטים ביום של טלמטריה מותאמת וצריך retention ארוך וזול ושליטה מלאה, הסתכל על ADX, או על Fabric Eventhouse שמשתמש באותו מנוע. אם הארגון שלך כבר התיישר על Datadog, Grafana Cloud או Elastic, ייצא לשם דרך diagnostic settings ל-Event Hubs. ואם אתה צריך רק metrics, גם Prometheus מספיק.</p>
<p>אז לוגים מגיעים רק כששולחים אותם. מי שולח?</p>`
        )
      },
      {
        h: T("Four ways in, and three prices for a table", "ארבע דרכים פנימה, ושלושה מחירים לטבלה"),
        body: T(
`<p>Data gets into a workspace in four ways, and the right one depends on where the data is born:</p>
<ul>
<li><strong>Azure resources: diagnostic settings.</strong> A setting sends the <em>resource logs</em> of one resource (Key Vault audit, AKS <code>kube-audit-admin</code>, SQL, Front Door access logs and so on) and its metrics to a workspace, a Storage account or Event Hubs. <strong>Nothing is on by default</strong>, and each resource needs its own setting, up to 5 per resource.</li>
<li><strong>VMs, Arc servers and scale sets: the Azure Monitor Agent (AMA) with data collection rules (DCRs).</strong> A DCR says what to collect (Syslog facilities, Windows events, perf counters, text logs) and where to send it. It can also <strong>transform</strong> the data with KQL on the way in: drop columns, filter rows, mask values. AMA replaced the old Log Analytics agent (MMA/OMS), which was retired in August 2024.</li>
<li><strong>Your own programs and pipelines: the Logs Ingestion API.</strong> It writes to custom <code>*_CL</code> tables through a DCR. The old HTTP Data Collector API is deprecated.</li>
<li><strong>Your applications: Application Insights</strong>, through its SDKs and the OpenTelemetry distro, which we'll use below.</li>
</ul>
<p>One more source belongs here, the <strong>Activity log</strong>. It records control-plane events of the subscription, such as who deleted which resource, and you export it with a diagnostic setting on the subscription. It wouldn't have helped us with the secret, though. Deleting a <em>vault</em> is a control-plane event, but deleting a secret <em>inside</em> it appears only in the vault's own audit log.</p>
<p>Two habits prevent our night from happening again. Choose <em>resource-specific</em> tables rather than the old shared <code>AzureDiagnostics</code> table. And don't rely on people remembering: enforce the settings with Azure Policy (<code>DeployIfNotExists</code>).</p>
<p>Once data arrives, each table has a <strong>plan</strong>, and the plan sets its price. Compare the row of query cost with the row of alerts (as of 2026):</p>
<table><tr><th></th><th>Analytics</th><th>Basic</th><th>Auxiliary</th></tr>
<tr><td>Best for</td><td>High-value data: dashboards, alerts, investigations</td><td>Troubleshooting data you query now and then</td><td>Verbose, audit and compliance logs you rarely query</td></tr>
<tr><td>Ingestion price</td><td>Standard (31 days of retention included)</td><td>Reduced</td><td>Minimal</td></tr>
<tr><td>Query cost</td><td>Included</td><td>Charged per GB scanned</td><td>Charged per GB scanned, slower</td></tr>
<tr><td>Alerts</td><td>All alert types</td><td>Simple log alerts only</td><td>No</td></tr>
<tr><td>Interactive retention</td><td>30 days default (90 for Sentinel and App Insights tables), up to 2 years</td><td>30 days</td><td>Queryable for its whole total retention</td></tr>
<tr><td>Total retention (long-term)</td><td colspan="3">Up to 12 years, at a low per-GB retention price; older Analytics/Basic data is read with search jobs or restore</td></tr></table>
<p>The trade is clear: the less you pay to store a table, the less you can do with it. Analytics is for what you look at and alert on. Basic is for what you search during a problem. Auxiliary is for what you must keep but hope not to read.</p>
<p>How many workspaces should there be? As few as you can. One per region and environment is common, because queries and RBAC across workspaces are harder than in one big workspace. Split when data residency, separate billing or very different access requires it.</p>
<p>Now that the data is there, let's ask it something.</p>`,
`<p>דאטה נכנס ל-workspace בארבע דרכים, והדרך הנכונה תלויה במקום שבו הדאטה נולד:</p>
<ul>
<li><strong>משאבי Azure: diagnostic settings.</strong> setting אחד שולח את ה-<em>resource logs</em> של משאב אחד (audit של Key Vault, <code>kube-audit-admin</code> של AKS, SQL, לוגי גישה של Front Door ועוד) ואת ה-metrics שלו ל-workspace, ל-Storage account או ל-Event Hubs. <strong>שום דבר לא פעיל כברירת מחדל</strong>, ולכל משאב צריך setting משלו, עד 5 למשאב.</li>
<li><strong>VMs, שרתי Arc ו-scale sets: ה-Azure Monitor Agent (AMA) עם data collection rules (DCRs).</strong> ה-DCR קובע מה לאסוף (facilities של Syslog, אירועי Windows, perf counters, קבצי לוג טקסט) ולאן לשלוח. הוא יכול גם לעשות <strong>transform</strong> לדאטה ב-KQL בדרך פנימה: להוריד עמודות, לסנן שורות, להסתיר ערכים. AMA החליף את ה-Log Analytics agent הישן (MMA או OMS), שפרש באוגוסט 2024.</li>
<li><strong>תוכניות ו-pipelines משלך: ה-Logs Ingestion API.</strong> הוא כותב לטבלאות מותאמות <code>*_CL</code> דרך DCR. ה-HTTP Data Collector API הישן הוא deprecated.</li>
<li><strong>האפליקציות שלך: Application Insights</strong>, דרך ה-SDKs שלו וה-distro של OpenTelemetry, שנשתמש בו בהמשך.</li>
</ul>
<p>עוד מקור אחד שייך לכאן, ה-<strong>Activity log</strong>. הוא רושם אירועי control plane של ה-subscription, למשל מי מחק איזה משאב, ומייצאים אותו עם diagnostic setting על ה-subscription. אבל הוא לא היה עוזר לנו עם הסוד. מחיקה של <em>vault</em> היא אירוע control plane, ואילו מחיקה של סוד <em>בתוכו</em> מופיעה רק ב-audit log של ה-vault עצמו.</p>
<p>שני הרגלים מונעים מהלילה שלנו לחזור. בחר טבלאות <em>resource-specific</em> ולא את הטבלה המשותפת הישנה <code>AzureDiagnostics</code>. ואל תסמוך על זה שאנשים יזכרו: אכוף את ההגדרות עם Azure Policy (<code>DeployIfNotExists</code>).</p>
<p>אחרי שהדאטה הגיע, לכל טבלה יש <strong>plan</strong>, וה-plan קובע את המחיר שלה. השווה בין השורה של עלות השאילתה לשורה של ההתראות (נכון ל-2026):</p>
<table><tr><th></th><th>Analytics</th><th>Basic</th><th>Auxiliary</th></tr>
<tr><td>מתאים ל</td><td>דאטה בעל ערך גבוה: דשבורדים, התראות, חקירות</td><td>דאטה לתחקור תקלות ששואלים עליו מדי פעם</td><td>לוגים מפורטים, audit ו-compliance ששואלים עליהם לעתים רחוקות</td></tr>
<tr><td>מחיר ingestion</td><td>רגיל (כולל 31 ימי retention)</td><td>מופחת</td><td>מינימלי</td></tr>
<tr><td>עלות שאילתה</td><td>כלולה</td><td>חיוב לפי GB שנסרק</td><td>חיוב לפי GB שנסרק, ויותר איטי</td></tr>
<tr><td>התראות</td><td>כל סוגי ההתראות</td><td>רק simple log alerts</td><td>אין</td></tr>
<tr><td>Retention אינטראקטיבי</td><td>30 ימים כברירת מחדל (90 לטבלאות של Sentinel ו-App Insights), עד שנתיים</td><td>30 ימים</td><td>אפשר לשאול לאורך כל תקופת ה-retention</td></tr>
<tr><td>Retention כולל (לטווח ארוך)</td><td colspan="3">עד 12 שנים, במחיר retention נמוך לכל GB. דאטה ישן של Analytics ו-Basic קוראים עם search jobs או restore</td></tr></table>
<p>העסקה ברורה: ככל שאתה משלם פחות על אחסון של טבלה, אתה יכול לעשות איתה פחות. Analytics מיועד למה שמסתכלים עליו ומתריעים עליו. Basic מיועד למה שמחפשים בו בזמן תקלה. Auxiliary מיועד למה שחייבים לשמור אבל מקווים לא לקרוא.</p>
<p>כמה workspaces צריך? כמה שפחות. אחד לכל region וסביבה זה נפוץ, כי שאילתות ו-RBAC בין כמה workspaces קשים יותר מאשר ב-workspace אחד גדול. פצל כשדרישות של data residency, חיוב נפרד או הרשאות שונות מאוד מחייבות את זה.</p>
<p>עכשיו כשהדאטה שם, בוא נשאל אותו משהו.</p>`
        )
      },
      {
        h: T("Asking questions in KQL, and switching the logs on", "שואלים שאלות ב-KQL, ומפעילים את הלוגים"),
        body: T(
`<p>KQL reads from top to bottom like a pipeline: a table, and then operators separated by <code>|</code>, each working on the result of the one before. Five queries cover most of on-call. Start with the first one, and read it as a sentence: take the requests of the last 6 hours, compute three percentiles for every 5 minutes, and draw them:</p>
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
<p>The second finds the service with the highest error rate, and the third connects failed requests to the exceptions they threw, through the shared <code>OperationId</code>. The fourth is the "who deleted it?" question for resources. The fifth shows what you're paying for, and we'll come back to it.</p>
<p>Now let's fix the vault. These commands create a workspace, send the Key Vault's audit logs to it, move a noisy container table to Basic, and run a query from the terminal:</p>
<pre>az monitor log-analytics workspace create -g rg-obs -n law-contoso-prod-weu --retention-time 30
az monitor diagnostic-settings create -n to-law --resource "$KV_ID" --workspace "$LAW_ID" \\
  --export-to-resource-specific true --logs '[{"category":"AuditEvent","enabled":true}]'
az monitor log-analytics workspace table update -g rg-obs --workspace-name law-contoso-prod-weu \\
  -n ContainerLogV2 --plan Basic
az monitor log-analytics query -w "$LAW_GUID" --analytics-query "AppRequests | take 5"</pre>
<p>The second command is the one that was missing that night. It's also not retroactive: events from before the setting existed are gone.</p>
<p>Commands are fine once, but the setting should live next to the vault in your infrastructure code. In Bicep that's a workspace, a workspace-based Application Insights, and a diagnostic setting on an existing Key Vault:</p>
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
<p><code>'Dedicated'</code> is what selects the resource-specific tables. <code>DisableLocalAuth</code> means that an instrumentation key alone can't send telemetry, and <code>dailyQuotaGb</code> is a safety cap that deserves a warning of its own later.</p>
<p>What's left is the application itself, with OpenTelemetry, in Python here. For new apps Microsoft now points to the <strong>Microsoft OpenTelemetry Distro</strong> (<code>pip install microsoft-opentelemetry</code>). The earlier <em>Azure Monitor OpenTelemetry Distro</em> (<code>azure-monitor-opentelemetry</code>, <code>configure_azure_monitor()</code>) keeps working. Both read <code>APPLICATIONINSIGHTS_CONNECTION_STRING</code>:</p>
<pre>from microsoft.opentelemetry import use_microsoft_opentelemetry
use_microsoft_opentelemetry(enable_azure_monitor=True, logger_name="orders")

# query logs from code with the azure-monitor-query SDK and Entra ID
from datetime import timedelta
from azure.identity import DefaultAzureCredential
from azure.monitor.query import LogsQueryClient
client = LogsQueryClient(DefaultAzureCredential())
res = client.query_workspace(WORKSPACE_ID, "AppRequests | summarize count() by ResultCode",
                             timespan=timedelta(hours=1))</pre>
<p>The first two lines send telemetry, and the rest shows the other direction: a program that runs KQL with an Entra ID identity, useful for a report or a bot. Before all of this data piles up, ask who will be able to read it.</p>`,
`<p>קוראים KQL מלמעלה למטה כמו pipeline: טבלה, ואחריה אופרטורים שמופרדים ב-<code>|</code>, וכל אחד עובד על התוצאה של הקודם. חמש שאילתות מכסות את רוב ה-on-call. התחל מהראשונה, וקרא אותה כמשפט: קח את הבקשות של 6 השעות האחרונות, חשב שלושה אחוזונים לכל 5 דקות, וצייר אותם:</p>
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
<p>השנייה מוצאת את השירות עם שיעור השגיאות הגבוה ביותר, והשלישית מחברת בקשות שנכשלו ל-exceptions שהן זרקו, דרך ה-<code>OperationId</code> המשותף. הרביעית היא השאלה "מי מחק את זה?" עבור משאבים. החמישית מראה על מה אתה משלם, ועוד נחזור אליה.</p>
<p>עכשיו נתקן את ה-vault. הפקודות האלה יוצרות workspace, שולחות אליו את לוגי ה-audit של ה-Key Vault, מעבירות טבלת קונטיינרים רועשת ל-Basic, ומריצות שאילתה מהטרמינל:</p>
<pre>az monitor log-analytics workspace create -g rg-obs -n law-contoso-prod-weu --retention-time 30
az monitor diagnostic-settings create -n to-law --resource "$KV_ID" --workspace "$LAW_ID" \\
  --export-to-resource-specific true --logs '[{"category":"AuditEvent","enabled":true}]'
az monitor log-analytics workspace table update -g rg-obs --workspace-name law-contoso-prod-weu \\
  -n ContainerLogV2 --plan Basic
az monitor log-analytics query -w "$LAW_GUID" --analytics-query "AppRequests | take 5"</pre>
<p>הפקודה השנייה היא זו שהייתה חסרה באותו לילה. היא גם לא פועלת לאחור: אירועים מלפני שה-setting היה קיים אבודים.</p>
<p>פקודות מתאימות לפעם אחת, אבל ה-setting צריך לחיות ליד ה-vault בקוד התשתית שלך. ב-Bicep אלה workspace, Application Insights במודל workspace-based, ו-diagnostic setting על Key Vault קיים:</p>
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
<p>הערך <code>'Dedicated'</code> הוא מה שבוחר את הטבלאות ה-resource-specific. <code>DisableLocalAuth</code> אומר שמפתח instrumentation לבדו לא יכול לשלוח טלמטריה, ו-<code>dailyQuotaGb</code> הוא תקרת ביטחון שמגיעה לה אזהרה משלה בהמשך.</p>
<p>נשארה האפליקציה עצמה, עם OpenTelemetry, וכאן ב-Python. לאפליקציות חדשות Microsoft מפנה עכשיו ל-<strong>Microsoft OpenTelemetry Distro</strong> (<code>pip install microsoft-opentelemetry</code>). ה-<em>Azure Monitor OpenTelemetry Distro</em> הקודם (<code>azure-monitor-opentelemetry</code> עם <code>configure_azure_monitor()</code>) ממשיך לעבוד. שניהם קוראים את <code>APPLICATIONINSIGHTS_CONNECTION_STRING</code>:</p>
<pre>from microsoft.opentelemetry import use_microsoft_opentelemetry
use_microsoft_opentelemetry(enable_azure_monitor=True, logger_name="orders")

# query logs from code with the azure-monitor-query SDK and Entra ID
from datetime import timedelta
from azure.identity import DefaultAzureCredential
from azure.monitor.query import LogsQueryClient
client = LogsQueryClient(DefaultAzureCredential())
res = client.query_workspace(WORKSPACE_ID, "AppRequests | summarize count() by ResultCode",
                             timespan=timedelta(hours=1))</pre>
<p>שתי השורות הראשונות שולחות טלמטריה, והשאר מראה את הכיוון השני: תוכנית שמריצה KQL עם זהות של Entra ID, שימושי לדוח או לבוט. לפני שכל הדאטה הזה נערם, שאל מי יוכל לקרוא אותו.</p>`
        )
      },
      {
        h: T("Who may read the logs, and who could erase them", "מי רשאי לקרוא את הלוגים, ומי יכול למחוק אותם"),
        body: T(
`<p>There are two ways to give access. In <strong>workspace-context</strong>, whoever has Log Analytics Reader on the workspace sees every table. In <strong>resource-context</strong>, a team with Reader on its own resource group sees only the rows of its own resources. That needs the workspace's access mode set to "use resource or workspace permissions". Add <strong>table-level RBAC</strong> to hide sensitive tables (<code>SigninLogs</code>, security data) from application teams.</p>
<p>Access matters because <strong>logs contain secrets and PII</strong>: headers, query strings, connection strings inside exceptions. Mask or drop them in a DCR transformation, before ingestion. Once they're in, purging is slow and manual.</p>
<p>The senders need an identity too, and Entra ID is better than keys. Disable local auth on Application Insights, and only identities with <em>Monitoring Metrics Publisher</em> can send telemetry. The AMA uses the managed identity of its VM. The Logs Ingestion API uses an app or a managed identity with a role on the DCR.</p>
<p>For private networks there is the <strong>Azure Monitor Private Link Scope (AMPLS)</strong>, which groups workspaces and App Insights components behind private endpoints. Be careful with it. Its DNS is shared and almost global, so the safe rule is one AMPLS per network and DNS. Otherwise the private DNS of one VNet breaks ingestion for another. Set the ingestion and query access modes to private only when everything is already inside.</p>
<p>Data is encrypted at rest with keys that Microsoft manages. Customer-managed keys (and Lockbox) need a <strong>dedicated cluster</strong> with a commitment tier.</p>
<p>Finally, think again of whoever deleted the secret, and assume it was an attacker with Contributor. Deleting the logs would be the next step. So export the Activity log and the security-relevant resource logs to a <strong>separate workspace</strong>, or to immutable Storage, owned by the security team.</p>
<p>The data is now flowing and protected. It's time to let it wake people up, and to look at the invoice.</p>`,
`<p>יש שתי דרכים לתת גישה. ב-<strong>workspace-context</strong>, מי שיש לו Log Analytics Reader על ה-workspace רואה כל טבלה. ב-<strong>resource-context</strong>, צוות עם Reader על ה-resource group שלו רואה רק את השורות של המשאבים שלו. בשביל זה מצב הגישה של ה-workspace צריך להיות "use resource or workspace permissions". הוסף <strong>RBAC ברמת טבלה</strong> כדי להסתיר טבלאות רגישות (<code>SigninLogs</code>, דאטה של אבטחה) מצוותי אפליקציה.</p>
<p>הגישה חשובה כי <strong>יש בלוגים סודות ו-PII</strong>: headers, query strings, connection strings בתוך exceptions. הסתר או הורד אותם ב-DCR transformation, לפני ה-ingestion. אחרי שהם בפנים, מחיקה (purge) היא תהליך איטי וידני.</p>
<p>גם מי ששולח צריך זהות, ו-Entra ID עדיף על מפתחות. כבה local auth ב-Application Insights, ורק זהויות עם התפקיד <em>Monitoring Metrics Publisher</em> יוכלו לשלוח טלמטריה. ה-AMA משתמש ב-managed identity של ה-VM שלו. ה-Logs Ingestion API עובד עם זהות של אפליקציה או managed identity שיש לה תפקיד על ה-DCR.</p>
<p>לרשתות פרטיות יש את <strong>Azure Monitor Private Link Scope</strong> (ובקיצור AMPLS), שמקבץ workspaces ורכיבי App Insights מאחורי private endpoints. היזהר איתו. ה-DNS שלו משותף וכמעט גלובלי, ולכן הכלל הבטוח הוא AMPLS אחד לכל רשת ו-DNS. אחרת ה-private DNS של VNet אחד שובר את ה-ingestion של VNet אחר. הגדר מצבי גישה פרטיים בלבד ל-ingestion ולשאילתות רק כשהכול כבר בפנים.</p>
<p>הדאטה מוצפן ב-rest עם מפתחות ש-Microsoft מנהלת. מפתחות של הלקוח (וגם Lockbox) דורשים <strong>dedicated cluster</strong> עם commitment tier.</p>
<p>ולסיום, חשוב שוב על מי שמחק את הסוד, והנח שזה היה תוקף עם Contributor. מחיקת הלוגים הייתה הצעד הבא. לכן ייצא את ה-Activity log ואת לוגי המשאבים הרלוונטיים לאבטחה ל-<strong>workspace נפרד</strong>, או ל-Storage שאי אפשר לשנות, בבעלות צוות האבטחה.</p>
<p>הדאטה זורם עכשיו ומוגן. הגיע הזמן לתת לו להעיר אנשים, ולהסתכל על החשבונית.</p>`
        )
      },
      {
        h: T("Alerts that fire in time, and a bill that comes down", "התראות שמגיעות בזמן, וחשבון שיורד"),
        body: T(
`<p>Which alert to use depends on where the signal lives. Go through these in order, and stop at the first that fits:</p>
<ul>
<li><strong>Metric alerts</strong> are evaluated every minute on platform or custom metrics. They support dynamic thresholds and several resources per rule. They're the cheapest and fastest, so use them first.</li>
<li><strong>Log search alerts</strong> run a KQL query on a schedule, for example every 5 minutes over the last 15. They're flexible (joins, any table), but slower, billed per rule and frequency, and they depend on ingestion latency, typically minutes.</li>
<li><strong>Activity log alerts</strong> cover a deleted resource or a Service Health incident, and <strong>Prometheus rule groups</strong> cover AKS.</li>
</ul>
<p>An <strong>action group</strong> says who is told and how: email, SMS, push, webhook, Logic App, Function, ITSM, or an Event Hub for PagerDuty-style tools. <strong>Alert processing rules</strong> silence or reroute alerts during maintenance windows. What deserves an alert at all (symptoms, not causes) is in <a href="#/lesson/obs-alerting">Alerting</a>.</p>
<p>Now the invoice that doubled. Most of the bill is <strong>GB ingested into Analytics tables</strong>, and the reasons repeat themselves:</p>
<ul>
<li>AKS <code>kube-audit</code>, which records every read, instead of <code>kube-audit-admin</code>;</li>
<li>container stdout at debug level;</li>
<li>Application Insights with no sampling on a busy API;</li>
<li>the same logs sent twice, by two diagnostic settings or by <code>AzureDiagnostics</code> plus resource-specific tables;</li>
<li>a Function that logs the body of every message.</li>
</ul>
<p>To bring it down, work in this order. The first steps get rid of data that nobody needs, and only the last ones change what you pay for the rest:</p>
<ol>
<li>Find the biggest tables with the <code>Usage</code> query (the fifth one above), and fix the source: the log level, the categories.</li>
<li>Filter and trim in <strong>DCR transformations</strong>, so columns and rows are dropped before you pay for them.</li>
<li>Move verbose tables to <strong>Basic</strong> or <strong>Auxiliary</strong>. Keep Analytics for what you alert on and show in dashboards.</li>
<li>Turn on sampling in Application Insights (fixed-rate, or rate-limited in OpenTelemetry).</li>
<li>Set retention per table: 30 days interactive plus long-term retention for compliance, instead of 2 years of Analytics everywhere. <strong>Summary rules</strong> keep aggregates cheaply.</li>
<li>Take a <strong>commitment tier</strong> (from 100 GB/day) once the volume is steady, and set a <strong>daily cap</strong> as a safety net.</li>
</ol>
<p>Here is the promised warning about the cap: when it's reached, ingestion stops. You could be back at the empty search from the beginning, in the middle of an incident. So alert before it hits.</p>
<p>Two points about <strong>reliability</strong>. A workspace belongs to one region, and <strong>workspace replication</strong> (for Analytics and Basic tables) gives you a secondary region to switch to. Ingestion also isn't instant. Expect a few minutes of latency, so a log alert on a 5-minute window can miss data that came late.</p>
<p>And somebody has to watch the watcher. Alert on daily ingestion in GB against a baseline, on errors in the <code>Operation</code> table (ingestion and DCR), on "daily cap reached", and on VMs that stopped sending to the <code>Heartbeat</code> table.</p>
<p>Sometimes all of these steps aren't enough, because the volume is simply huge and you need all of it. Then it's time for the engine underneath.</p>`,
`<p>באיזו התראה להשתמש תלוי במקום שבו הסימן נמצא. עבור עליהן לפי הסדר, ועצור בראשונה שמתאימה:</p>
<ul>
<li><strong>Metric alerts</strong> נבדקות כל דקה על platform metrics או custom metrics. הן תומכות ב-dynamic thresholds ובכמה משאבים לחוק אחד. הן הכי זולות והכי מהירות, אז התחל בהן.</li>
<li><strong>Log search alerts</strong> מריצות שאילתת KQL לפי לוח זמנים, למשל כל 5 דקות על 15 הדקות האחרונות. הן גמישות (joins, כל טבלה), אבל איטיות יותר, מחויבות לפי חוק ותדירות, ותלויות ב-latency של ה-ingestion, בדרך כלל דקות.</li>
<li><strong>Activity log alerts</strong> מכסות משאב שנמחק או תקלה ב-Service Health, ו-<strong>Prometheus rule groups</strong> מכסים את AKS.</li>
</ul>
<p>ה-<strong>action group</strong> קובע למי מודיעים ואיך: מייל, SMS, push, webhook, Logic App, Function, ITSM, או Event Hub לכלים בסגנון PagerDuty. <strong>Alert processing rules</strong> משתיקים או מנתבים מחדש התראות בחלונות תחזוקה. מה בכלל מצדיק התראה (סימפטומים ולא סיבות) מוסבר בשיעור <a href="#/lesson/obs-alerting">Alerting</a>.</p>
<p>ועכשיו לחשבונית שהוכפלה. רוב החשבון הוא <strong>GB שנכנסים לטבלאות Analytics</strong>, והסיבות חוזרות על עצמן:</p>
<ul>
<li><code>kube-audit</code> של AKS, שרושם כל קריאה, במקום <code>kube-audit-admin</code>.</li>
<li>stdout של קונטיינרים ברמת debug.</li>
<li>Application Insights בלי sampling על API עמוס.</li>
<li>אותם לוגים שנשלחים פעמיים, משני diagnostic settings או מ-<code>AzureDiagnostics</code> יחד עם טבלאות resource-specific.</li>
<li>Function שכותבת ללוג את ה-body של כל הודעה.</li>
</ul>
<p>כדי להוריד אותו, עבוד לפי הסדר הזה. הצעדים הראשונים נפטרים מדאטה שאף אחד לא צריך, ורק האחרונים משנים כמה משלמים על השאר:</p>
<ol>
<li>מצא את הטבלאות הגדולות עם השאילתה על <code>Usage</code> (החמישית למעלה), ותקן במקור: רמת הלוג, הקטגוריות.</li>
<li>סנן וקצץ ב-<strong>DCR transformations</strong>, כך שעמודות ושורות יורדות לפני שאתה משלם עליהן.</li>
<li>העבר טבלאות מפורטות ל-<strong>Basic</strong> או ל-<strong>Auxiliary</strong>. השאר ב-Analytics את מה שמתריעים עליו ומציגים בדשבורדים.</li>
<li>הפעל sampling ב-Application Insights (בקצב קבוע, או מוגבל קצב ב-OpenTelemetry).</li>
<li>הגדר retention לכל טבלה: 30 ימים אינטראקטיביים ועוד retention לטווח ארוך בשביל compliance, במקום שנתיים של Analytics בכל מקום. <strong>Summary rules</strong> שומרים סיכומים בזול.</li>
<li>קח <strong>commitment tier</strong> (מ-100 GB ביום) כשהנפח יציב, והגדר <strong>daily cap</strong> כרשת ביטחון.</li>
</ol>
<p>והנה האזהרה שהבטחתי על ה-cap: כשמגיעים אליו, ה-ingestion נעצר. אתה עלול לחזור לחיפוש הריק מההתחלה, באמצע תקלה. לכן הגדר התראה לפני שמגיעים אליו.</p>
<p>שתי נקודות על <strong>אמינות</strong>. workspace שייך ל-region אחד, ו-<strong>workspace replication</strong> (לטבלאות Analytics ו-Basic) נותן לך region משני לעבור אליו. ה-ingestion גם לא מיידי. צפה ל-latency של כמה דקות, ולכן log alert על חלון של 5 דקות יכול לפספס דאטה שהגיע באיחור.</p>
<p>ומישהו צריך לנטר את מי שמנטר. הגדר התראות על נפח ה-ingestion היומי ב-GB ביחס ל-baseline, על שגיאות בטבלת <code>Operation</code> (של ingestion ושל DCR), על "daily cap reached", ועל VMs שהפסיקו לשלוח לטבלת <code>Heartbeat</code>.</p>
<p>לפעמים כל הצעדים האלה לא מספיקים, כי הנפח פשוט עצום ואתה צריך את כולו. אז הגיע הזמן למנוע שנמצא מתחת.</p>`
        )
      },
      {
        h: T("When it's too much for a workspace: Azure Data Explorer", "כשזה יותר מדי ל-workspace: Azure Data Explorer"),
        body: T(
`<p><strong>Azure Data Explorer (ADX)</strong> is the Kusto engine that Log Analytics, Application Insights and Microsoft's security products are built on, offered as a cluster of your own. A <strong>cluster</strong> (VMs that you size, or autoscale) holds up to 10,000 <strong>databases</strong>. Tables have strong schemas, and the data is stored in compressed, indexed column shards called <strong>extents</strong>.</p>
<p>What changes compared with a workspace?</p>
<ul>
<li><strong>How you pay:</strong> for the cluster's compute and storage, not per GB ingested. At a high, steady volume that's usually far cheaper than ingestion into Analytics tables.</li>
<li><strong>How data gets in:</strong> <em>queued</em> ingestion (batched, the default, high throughput, seconds to minutes of latency) or <em>streaming</em> (low latency, lower throughput). Data connections pull from Event Hubs, IoT Hub and Event Grid (when a blob is created). SDKs and Kafka connectors push.</li>
<li><strong>What you control:</strong> <em>retention</em> (how long data lives), <em>caching</em> (how much stays hot on SSD), update policies (transform on ingestion into another table), materialized views (continuous aggregates), and continuous export to a data lake.</li>
<li><strong>What stays the same:</strong> KQL. Queries move over almost unchanged, and Log Analytics can query an ADX cluster with <code>adx("https://contoso.westeurope.kusto.windows.net/Telemetry").Events</code>.</li>
</ul>
<p>Use ADX directly for high-volume custom telemetry (device fleets, game or product events, service traces at hundreds of GB to TB per day), for long retention with fast queries, when you need your own schema and data model, or when data teams share the analytics. Large telemetry pipelines, including Microsoft's own, commonly land in Kusto for this reason. Keep <strong>Log Analytics</strong> for Azure resource logs, Sentinel, App Insights and anything that needs the built-in alerts and Insights of Azure Monitor. In Microsoft Fabric the same engine is called an <strong>Eventhouse</strong> (KQL database), under Real-Time Intelligence. Pick it if your analytics already lives in Fabric.</p>
<p>If you come from another cloud, this is the map. The last column holds the surprises:</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Azure Monitor Metrics</td><td>CloudWatch Metrics</td><td>Cloud Monitoring</td><td>All three collect platform metrics for free with similar retention</td></tr>
<tr><td>Log Analytics + KQL</td><td>CloudWatch Logs + Logs Insights</td><td>Cloud Logging + Log Analytics (SQL on BigQuery)</td><td>CloudWatch log groups default to "never expire"; Azure tables to 30 days</td></tr>
<tr><td>Diagnostic settings</td><td>Per-service log delivery (vended logs), CloudTrail</td><td>Audit logs (Admin Activity on by default) + sinks</td><td>GCP audit logs for admin actions are on by default; Azure resource logs are not</td></tr>
<tr><td>Application Insights</td><td>CloudWatch Application Signals, X-Ray</td><td>Cloud Trace + Error Reporting</td><td>All three accept OpenTelemetry now</td></tr>
<tr><td>Azure Data Explorer</td><td>OpenSearch, Timestream, or Redshift</td><td>BigQuery</td><td>ADX is tuned for append-only time-series and logs with KQL</td></tr></table>
<p>The row of diagnostic settings is our two o'clock story again. When you move from CloudWatch, log groups map to tables, metric filters to log search alerts or DCR transformations, and subscription filters to diagnostic settings that send to Event Hubs. Logs Insights queries become KQL almost one for one: <code>stats count() by bin(5m)</code> becomes <code>summarize count() by bin(TimeGenerated, 5m)</code>.</p>
<p>So how does that night look now? The vault has a diagnostic setting, deployed by a policy, so the audit query answers "who, and when" in one line. The noisy tables are on Basic, the debug logs never leave the source, and an alert on daily ingestion tells you about the next jump long before the invoice does.</p>
<blockquote>💡 What to remember: metrics arrive by themselves, logs come only if you send them, and every GB in an Analytics table costs. Switch on the audit logs before you need them, and fix volume at the source.</blockquote>
<p>To decide which signals should wake somebody, continue with <a href="#/lesson/obs-alerting">Alerting</a>. For the same mapping seen from the AWS side, read <a href="#/lesson/aws-for-azure-engineers">AWS for Azure engineers</a>.</p>`,
`<p><strong>Azure Data Explorer (ADX)</strong> הוא מנוע ה-Kusto שעליו בנויים Log Analytics, Application Insights ומוצרי האבטחה של Microsoft, והוא מוצע כ-cluster משלך. <strong>Cluster</strong> (VMs שאתה קובע את הגודל שלהם, או autoscale) מחזיק עד 10,000 <strong>databases</strong>. לטבלאות יש schema קשיח, והדאטה נשמר בחתיכות עמודתיות דחוסות ומאונדקסות שנקראות <strong>extents</strong>.</p>
<p>מה משתנה לעומת workspace?</p>
<ul>
<li><strong>איך משלמים:</strong> על ה-compute והאחסון של ה-cluster, ולא לפי GB שנכנס. בנפח גבוה ויציב זה בדרך כלל הרבה יותר זול מ-ingestion לטבלאות Analytics.</li>
<li><strong>איך דאטה נכנס:</strong> ב-ingestion מסוג <em>queued</em> (בקבוצות, ברירת המחדל, throughput גבוה, latency של שניות עד דקות) או <em>streaming</em> (latency נמוך, throughput נמוך יותר). Data connections מושכים מ-Event Hubs, מ-IoT Hub ומ-Event Grid (כשנוצר blob). SDKs ו-connectors של Kafka דוחפים.</li>
<li><strong>במה אתה שולט:</strong> <em>retention</em> (כמה זמן הדאטה חי), <em>caching</em> (כמה ממנו נשאר חם על SSD), update policies (transform בזמן ה-ingestion לטבלה אחרת), materialized views (סיכומים רציפים) ו-continuous export ל-data lake.</li>
<li><strong>מה נשאר אותו דבר:</strong> KQL. שאילתות עוברות כמעט בלי שינוי, ו-Log Analytics יכול לשאול על cluster של ADX עם <code>adx("https://contoso.westeurope.kusto.windows.net/Telemetry").Events</code>.</li>
</ul>
<p>השתמש ב-ADX ישירות לטלמטריה מותאמת בנפח גבוה (צי מכשירים, אירועי משחק או מוצר, traces של שירותים במאות GB עד TB ביום), ל-retention ארוך עם שאילתות מהירות, כשאתה צריך schema ומודל דאטה משלך, או כשצוותי דאטה שותפים לאנליטיקה. pipelines גדולים של טלמטריה, כולל של Microsoft עצמה, נוחתים הרבה פעמים ב-Kusto מהסיבה הזאת. השאר את <strong>Log Analytics</strong> ללוגים של משאבי Azure, ל-Sentinel, ל-App Insights ולכל מה שצריך את ההתראות וה-Insights המובנים של Azure Monitor. ב-Microsoft Fabric אותו מנוע נקרא <strong>Eventhouse</strong> (KQL database), תחת Real-Time Intelligence. בחר בו אם האנליטיקה שלך כבר חיה ב-Fabric.</p>
<p>אם אתה מגיע מענן אחר, זו המפה. ההפתעות נמצאות בעמודה האחרונה:</p>
<table><tr><th>Azure</th><th>AWS</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Azure Monitor Metrics</td><td>CloudWatch Metrics</td><td>Cloud Monitoring</td><td>שלושתם אוספים platform metrics בחינם, עם retention דומה</td></tr>
<tr><td>Log Analytics ו-KQL</td><td>CloudWatch Logs ו-Logs Insights</td><td>Cloud Logging ו-Log Analytics (SQL על BigQuery)</td><td>ב-CloudWatch ה-retention של log group הוא כברירת מחדל "never expire", וב-Azure הטבלאות על 30 ימים</td></tr>
<tr><td>Diagnostic settings</td><td>שליחת לוגים לכל שירות (vended logs), CloudTrail</td><td>Audit logs (ה-Admin Activity פעיל כברירת מחדל) ו-sinks</td><td>ב-GCP ה-audit logs של פעולות ניהול פעילים כברירת מחדל, וב-Azure ה-resource logs לא</td></tr>
<tr><td>Application Insights</td><td>CloudWatch Application Signals, X-Ray</td><td>Cloud Trace ו-Error Reporting</td><td>שלושתם מקבלים היום OpenTelemetry</td></tr>
<tr><td>Azure Data Explorer</td><td>OpenSearch, Timestream או Redshift</td><td>BigQuery</td><td>ADX מכוונן ל-time-series וללוגים שרק מוסיפים להם, עם KQL</td></tr></table>
<p>השורה של diagnostic settings היא שוב הסיפור שלנו משתיים בלילה. כשעוברים מ-CloudWatch, ה-log groups הופכים לטבלאות, metric filters הופכים ל-log search alerts או ל-DCR transformations, ו-subscription filters הופכים ל-diagnostic settings ששולחים ל-Event Hubs. שאילתות של Logs Insights הופכות ל-KQL כמעט אחת לאחת: <code>stats count() by bin(5m)</code> הופך ל-<code>summarize count() by bin(TimeGenerated, 5m)</code>.</p>
<p>אז איך הלילה ההוא נראה עכשיו? ל-vault יש diagnostic setting שנפרס על ידי policy, ולכן שאילתת ה-audit עונה על "מי, ומתי" בשורה אחת. הטבלאות הרועשות נמצאות ב-Basic, לוגי ה-debug בכלל לא עוזבים את המקור, והתראה על ה-ingestion היומי מספרת לך על הקפיצה הבאה הרבה לפני החשבונית.</p>
<blockquote>💡 מה לזכור: metrics מגיעים לבד, לוגים מגיעים רק אם שולחים אותם, וכל GB בטבלת Analytics עולה כסף. הפעל את לוגי ה-audit לפני שאתה צריך אותם, וטפל בנפח במקור.</blockquote>
<p>כדי להחליט אילו סימנים צריכים להעיר מישהו, המשך אל <a href="#/lesson/obs-alerting">Alerting</a>. לאותו מיפוי מהצד של AWS, קרא את <a href="#/lesson/aws-for-azure-engineers">AWS למהנדסי Azure</a>.</p>`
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
