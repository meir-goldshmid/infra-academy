window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   AWS Resources (2): EventBridge, Lambda, KMS + Secrets Manager + Parameter Store.
   One deep, practical lesson per service. Limits/prices verified against
   docs.aws.amazon.com and aws.amazon.com/<service>/pricing in Dec 2026.
   Wrapped in an IIFE so the local t() helper doesn't clash with other files.
   ========================================================================= */
(function () {
const t = (en, he) => ({ en, he });

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "aws-eventbridge",
  track: "aws",
  order: 13,
  icon: "🌉",
  level: 3,
  minutes: 18,
  title: t("Amazon EventBridge in Depth: Buses, Patterns, Pipes, Scheduler", "Amazon EventBridge לעומק: buses, patterns, Pipes ו-Scheduler"),
  tldr: t(
    "EventBridge is AWS's serverless event router: producers call PutEvents on a bus, rules match JSON patterns and deliver to up to 5 targets each, with a retry policy and a DLQ per target. Delivery is at-least-once and unordered on the classic bus, so consumers must be idempotent. Archive and replay, Pipes for point-to-point, Scheduler for time-based triggers, and since 2026 a new Custom Event Bus with subscribers, retention and ordering. Pick SNS for raw fan-out and Kinesis or MSK for ordered high-throughput streams.",
    "EventBridge הוא ה-router ה-serverless של AWS ל-events: producers קוראים ל-PutEvents על bus, ו-rules מתאימים patterns של JSON ושולחים לעד 5 targets כל אחד, עם retry policy ו-DLQ לכל target. המסירה היא at-least-once ובלי סדר ב-bus הקלאסי, אז ה-consumers חייבים להיות idempotent. יש archive ו-replay, Pipes לחיבור נקודה לנקודה, Scheduler לטריגרים לפי זמן, ומ-2026 גם Custom Event Bus חדש עם subscribers, retention וסדר. ל-fan-out גולמי בוחרים SNS, ול-streams מסודרים עם throughput גבוה בוחרים Kinesis או MSK."
  ),
  intro: { en: `<p>The order service publishes one event, "order placed", and four teams want it: billing, shipping, analytics and the fraud check. In the first version the order service called each of them over HTTP. Then billing was down for twenty minutes, and customers couldn't check out.</p>
<p>So the team put EventBridge in the middle. Checkout stopped depending on billing, but new questions arrived. Where do the events go while billing is down? Why did one customer get two emails? And why does one rule never fire, with no error anywhere?</p>
<p>By the end of this lesson you'll be able to answer all three. You'll know how to lay out buses, write patterns and test them, survive a target that is down, read the quotas, and tell when SNS, SQS or Kinesis is the better choice.</p>`,
    he: `<p>שירות ההזמנות מפרסם event אחד, "בוצעה הזמנה", וארבעה צוותים רוצים אותו: חיוב, משלוחים, אנליטיקה ובדיקת הונאות. בגרסה הראשונה שירות ההזמנות קרא לכל אחד מהם ב-HTTP. ואז שירות החיוב נפל לעשרים דקות, ולקוחות לא הצליחו לסיים קנייה.</p>
<p>אז הצוות שם את EventBridge באמצע. הקנייה כבר לא תלויה בחיוב, אבל הגיעו שאלות חדשות. לאן הולכים ה-events בזמן שהחיוב למטה? למה לקוח אחד קיבל שני מיילים? ולמה יש rule שאף פעם לא מופעל, בלי שום שגיאה?</p>
<p>בסוף השיעור תוכל לענות על שלושתן. תדע איך לחלק buses, איך לכתוב patterns ולבדוק אותם, איך לשרוד target שנפל, איך לקרוא את ה-quotas, ומתי SNS, SQS או Kinesis הם בחירה טובה יותר.</p>` },
  analogy: t(
    "EventBridge is the sorting hall of a post office. Letters (events) arrive from everyone: AWS services, your apps, SaaS partners. Clerks (rules) read only the envelope fields they care about (source, type, a few detail fields) and drop a copy into the right outgoing bins (targets). If a recipient's door is closed, the clerk retries for up to a day and then puts the letter in a 'return to sender' box (DLQ). The hall keeps no ordering promise and may occasionally deliver a letter twice, so every recipient checks the letter number before acting.",
    "EventBridge הוא אולם המיון של סניף הדואר. מכתבים (events) מגיעים מכולם: שירותי AWS, האפליקציות שלך ושותפי SaaS. הפקידים (rules) קוראים רק את שדות המעטפה שמעניינים אותם (source, type, כמה שדות מה-detail) ומכניסים עותק לתאים היוצאים הנכונים (targets). אם הדלת של הנמען סגורה, הפקיד מנסה שוב עד יממה ואז שם את המכתב בתיבת 'החזר לשולח' (DLQ). האולם לא מבטיח סדר ולפעמים מוסר מכתב פעמיים, אז כל נמען בודק את מספר המכתב לפני שהוא פועל."
  ),
  sections: [
    {
      h: t("A router, not a queue and not a log", "router, לא queue ולא log"),
      body: t(
`<p>EventBridge is a <strong>router</strong>. A producer sends an event to a bus, EventBridge checks it against every rule on that bus, and pushes a copy to the targets of each rule that matches. The producer never learns who received it, which is exactly what checkout needed.</p>
<p>It helps to be clear about what it isn't. It is not a queue: nothing waits there for a consumer to pull. And on the classic bus it is not a log either: nothing is kept unless you add an archive. The lesson <a href="#/lesson/cloud-event-services">Cloud Eventing Services</a> places EventBridge next to SQS, SNS and Kinesis. The table below is the short version. Find your case on the left, then check that nothing on the right describes you better.</p>
<table>
<tr><th>Use EventBridge when...</th><th>Pick something else when...</th></tr>
<tr><td>You react to AWS service events (EC2 state change, S3 object created, GuardDuty finding, CodePipeline failed)</td><td>One producer, a few consumers, very high volume, no content routing: <strong>SNS</strong> (cheaper per message, higher throughput)</td></tr>
<tr><td>Many teams publish domain events and each consumer routes by content</td><td>You need ordering per key, replay by offset and MB/s throughput: <strong>Kinesis Data Streams</strong> or <strong>MSK</strong></td></tr>
<tr><td>Cross-account or cross-region event distribution with a resource policy</td><td>Work that must be pulled, rate-limited and retried by the worker: <strong>SQS</strong> (often behind EventBridge)</td></tr>
<tr><td>SaaS events (partner sources) or calling an external HTTP API (API destinations)</td><td>A synchronous request/response path where latency matters: call the service directly</td></tr>
</table>
<p>In one line: pick SNS instead when you only need fan-out, Kinesis when you need an ordered stream you can replay, and SQS when you need a buffer. They also combine well, and a rule that delivers to an SQS queue is one of the most common setups.</p>
<p>Before you open the docs, know that <strong>as of 2026 there are two kinds of custom bus</strong>, with confusingly similar names. The original one is now called <strong>Custom Event Bus - Classic</strong>. It has rules and targets, no retention and no ordering.</p>
<p>The new one is called simply <strong>Custom Event Bus</strong>. Consumers create their own <em>subscribers</em>, each with a filter and one target. The bus <strong>retains</strong> events for 1-365 days, and a subscriber can start from a past position. Delivery is <strong>FIFO within an event group</strong>, and repeated publishes are deduplicated in a 5-minute window. It has its own CLI (<code>aws eventsv2</code>) but keeps the <code>events:</code> prefix in IAM.</p>
<p>AWS recommends the new bus for new applications. This lesson describes Classic, because it is what most existing estates run, and because the default bus, where AWS service events arrive, works the same way. So what exactly happens between publishing an event and delivering it?</p>`,
`<p>EventBridge הוא <strong>router</strong>. ה-producer שולח event ל-bus, EventBridge בודק אותו מול כל ה-rules של אותו bus, ודוחף עותק ל-targets של כל rule שמתאים. ה-producer לא יודע מי קיבל את ה-event, וזה בדיוק מה שהקנייה הייתה צריכה.</p>
<p>כדאי לדייק גם במה שהוא לא. הוא לא queue: שום דבר לא מחכה שם ש-consumer ימשוך אותו. וב-bus הקלאסי הוא גם לא log: שום דבר לא נשמר, אלא אם הוספת archive. השיעור <a href="#/lesson/cloud-event-services">שירותי Eventing בענן</a> ממקם את EventBridge ליד SQS, SNS ו-Kinesis, והטבלה כאן היא הגרסה הקצרה. מצא את המקרה שלך בעמודה הראשונה, ואז בדוק ששום שורה בעמודה השנייה לא מתארת אותך טוב יותר.</p>
<table>
<tr><th>משתמשים ב-EventBridge כש...</th><th>בוחרים משהו אחר כש...</th></tr>
<tr><td>מגיבים ל-events של שירותי AWS (שינוי מצב של EC2, אובייקט חדש ב-S3, finding של GuardDuty, כשל ב-CodePipeline)</td><td>producer אחד, כמה consumers, נפח גבוה מאוד ובלי ניתוב לפי תוכן: <strong>SNS</strong> (זול יותר להודעה, throughput גבוה יותר)</td></tr>
<tr><td>הרבה צוותים מפרסמים domain events וכל consumer מנתב לפי תוכן</td><td>צריך סדר לפי key, replay לפי offset ו-throughput של MB לשנייה: <strong>Kinesis Data Streams</strong> או <strong>MSK</strong></td></tr>
<tr><td>הפצת events בין accounts או בין regions עם resource policy</td><td>עבודה שה-worker צריך למשוך, להגביל קצב ולנסות שוב: <strong>SQS</strong> (הרבה פעמים מאחורי EventBridge)</td></tr>
<tr><td>events של SaaS (partner sources) או קריאה ל-API חיצוני ב-HTTP (API destinations)</td><td>מסלול סינכרוני של בקשה ותשובה שבו latency קריטי: קוראים לשירות ישירות</td></tr>
</table>
<p>במשפט אחד: אם צריך רק fan-out בוחרים SNS, אם צריך stream מסודר שאפשר לנגן מחדש בוחרים Kinesis, ואם צריך buffer בוחרים SQS. הם גם משתלבים יפה, ו-rule שמוסר ל-queue של SQS הוא אחד המבנים הנפוצים ביותר.</p>
<p>לפני שאתה פותח את התיעוד, כדאי לדעת ש<strong>נכון ל-2026 יש שני סוגים של custom bus</strong>, עם שמות דומים מדי. הסוג המקורי נקרא היום <strong>Custom Event Bus - Classic</strong>. יש בו rules ו-targets, בלי retention ובלי סדר.</p>
<p>הסוג החדש נקרא פשוט <strong>Custom Event Bus</strong>. כל consumer יוצר בו <em>subscribers</em> משלו, ולכל אחד יש filter ו-target אחד. ה-bus <strong>שומר</strong> events בין 1 ל-365 ימים, ו-subscriber יכול להתחיל מנקודה בעבר. המסירה היא <strong>FIFO בתוך event group</strong>, ופרסומים כפולים מסוננים בחלון של 5 דקות. יש לו CLI משלו (<code>aws eventsv2</code>), אבל ב-IAM הוא נשאר עם ה-prefix של <code>events:</code>.</p>
<p>AWS ממליצים על ה-bus החדש לאפליקציות חדשות. השיעור הזה מתאר את Classic, כי זה מה שרוב הסביבות הקיימות מריצות, וכי גם ה-default bus, שאליו מגיעים ה-events של שירותי AWS, עובד באותה צורה. אז מה בדיוק קורה בין הפרסום של event לבין המסירה שלו?</p>`
      )
    },
    {
      h: t("From a published event to a delivered one: buses, patterns, retries, Pipes, Scheduler", "מ-event שפורסם ל-event שנמסר: buses, patterns, retries, Pipes ו-Scheduler"),
      body: t(
`<p>Follow one "order placed" event. It first lands on a <strong>bus</strong>, and there are three kinds. The <code>default</code> bus receives AWS service events for free. A <strong>custom</strong> bus carries your own domain events; create one per domain, such as <code>orders</code>, and not one per team. A <strong>partner</strong> bus receives events from SaaS vendors such as Datadog, Zendesk or Auth0.</p>
<p>Next, each rule compares the event with its <strong>event pattern</strong>. A pattern is JSON in the shape of the event, and any field you don't mention is ignored. Several values in one array mean OR, and separate fields mean AND. Read this pattern with those two rules in mind and say out loud which orders pass:</p>
<pre>{
  "source": ["shop.orders"],
  "detail-type": ["OrderPlaced", "OrderUpdated"],
  "detail": {
    "total":    [{ "numeric": ["&gt;", 0, "&lt;=", 5000] }],
    "coupon":   [{ "exists": false }],
    "email":    [{ "suffix": "@contoso.com" }],
    "status":   [{ "anything-but": { "prefix": "TEST_" } }],
    "$or": [ { "country": ["IL", "DE"] }, { "vip": [true] } ]
  }
}</pre>
<p>It accepts new or updated orders from <code>shop.orders</code> with a total above 0 and up to 5,000, with no coupon, a contoso.com email and a status that doesn't start with <code>TEST_</code>. The order must also come from Israel or Germany, or belong to a VIP. Besides the operators here (<code>numeric</code>, <code>exists</code>, <code>suffix</code>, <code>prefix</code>, <code>anything-but</code>, <code>$or</code>) you also have <code>equals-ignore-case</code>, <code>wildcard</code> and <code>cidr</code>.</p>
<p>A rule that matches delivers to its <strong>targets</strong>, up to 5 per rule. If a target expects a different shape, an <strong>input transformer</strong> picks fields with JSONPath and builds the payload, so you don't need a glue Lambda only to rearrange JSON.</p>
<p>What if the target is down? Every target has a <strong>retry policy</strong>: on Classic, by default, retries with backoff for up to 24 hours or 185 attempts. Lower both numbers for targets where an old event is worthless. After the last attempt the event is dropped, unless the target has a <strong>DLQ</strong> (dead-letter queue, a place for messages nobody managed to process). Errors that a retry can't fix, such as a missing permission or a deleted target, skip the retries and go straight there.</p>
<p>The DLQ must be a <em>standard</em> SQS queue in the <em>same region</em> as the rule. Each message arrives with the attributes <code>ERROR_CODE</code>, <code>RULE_ARN</code>, <code>TARGET_ARN</code> and <code>RETRY_ATTEMPTS</code>, which usually tell you what broke.</p>
<p>Around this core there are four more features, each for a different need:</p>
<ul>
<li><strong>Archive and replay</strong>: keep all events, or a filtered part of them, and send a time window back onto the bus after you fix a consumer.</li>
<li><strong>Schema registry</strong>: discovery infers schemas from live traffic and generates code bindings for Java, Python, TypeScript and Go.</li>
<li><strong>Pipes</strong>: a point-to-point connection with one source (SQS, Kinesis, DynamoDB Streams, MSK, Amazon MQ and others), a filter, an optional enrichment (Lambda, Step Functions, API Gateway or an API destination) and one target. Records that the filter removes are not billed.</li>
<li><strong>Scheduler</strong>: <code>at()</code>, <code>rate()</code> and <code>cron()</code> schedules with time zones, flexible windows and their own retry policy and DLQ, up to millions of schedules. The older "scheduled rules" still work, but they count toward the 300 rules and have no time zone, so use Scheduler for anything new.</li>
</ul>
<p>All of this has limits. "Soft" in the table means you can ask AWS to raise the number, "hard" means you can't. Look at the first two rows for your own region, because the difference between regions is large:</p>
<table>
<tr><th>Quota (as of 2026)</th><th>Value</th></tr>
<tr><td>PutEvents per second (soft, per account per region)</td><td>10,000 in us-east-1, us-west-2, eu-west-1; 2,400 in us-east-2, eu-central-1; 400 in the smallest regions</td></tr>
<tr><td>Rule invocations per second (soft)</td><td>18,750 in us-east-1, us-west-2, eu-west-1; down to 750 in the smallest regions. Above it, deliveries are delayed, not dropped</td></tr>
<tr><td>PutEvents request</td><td>Up to 10 entries, total under 1 MB (a single event can use the full 1 MB)</td></tr>
<tr><td>Rules per bus / targets per rule</td><td>300 (soft) / 5 (hard)</td></tr>
<tr><td>Event pattern size</td><td>2,048 characters (soft); 30 rules with wildcards per bus (hard)</td></tr>
<tr><td>API destination rate</td><td>300 invocations/s per destination (soft)</td></tr>
<tr><td>Pipes</td><td>1,000 pipes per account; 1,000-3,000 concurrent executions depending on region</td></tr>
<tr><td>New Custom Event Bus</td><td>5 buses per account (soft), 500,000 events/s per bus, retention 1-365 days, 1 target per subscriber</td></tr>
</table>
<p>The detail that surprises people is what happens above the invocation limit: deliveries are delayed, not dropped. Above the PutEvents limit, the producer itself gets an error. Quotas change, so check the EventBridge quotas page and Service Quotas before you size anything. Now let's build it.</p>`,
`<p>נעקוב אחרי event אחד של "בוצעה הזמנה". קודם הוא נוחת על <strong>bus</strong>, ויש שלושה סוגים. ה-bus שנקרא <code>default</code> מקבל את ה-events של שירותי AWS בחינם. bus מסוג <strong>custom</strong> נושא את ה-domain events שלך. יוצרים אחד לכל domain, למשל <code>orders</code>, ולא אחד לכל צוות. bus מסוג <strong>partner</strong> מקבל events מספקי SaaS כמו Datadog, Zendesk או Auth0.</p>
<p>אחר כך כל rule משווה את ה-event ל-<strong>event pattern</strong> שלו. pattern הוא JSON במבנה של ה-event, וכל שדה שלא הזכרת בו פשוט לא נבדק. כמה ערכים באותו מערך הם OR, ושדות שונים הם AND. קרא את ה-pattern הזה עם שני הכללים האלה בראש, ונסה להגיד אילו הזמנות עוברות:</p>
<pre>{
  "source": ["shop.orders"],
  "detail-type": ["OrderPlaced", "OrderUpdated"],
  "detail": {
    "total":    [{ "numeric": ["&gt;", 0, "&lt;=", 5000] }],
    "coupon":   [{ "exists": false }],
    "email":    [{ "suffix": "@contoso.com" }],
    "status":   [{ "anything-but": { "prefix": "TEST_" } }],
    "$or": [ { "country": ["IL", "DE"] }, { "vip": [true] } ]
  }
}</pre>
<p>הוא מקבל הזמנות חדשות או מעודכנות מ-<code>shop.orders</code>, בסכום גדול מ-0 ועד 5,000, בלי קופון, עם מייל של contoso.com ועם סטטוס שלא מתחיל ב-<code>TEST_</code>. בנוסף, ההזמנה חייבת להגיע מישראל או מגרמניה, או להיות של לקוח VIP. מעבר לאופרטורים שמופיעים כאן (<code>numeric</code>, <code>exists</code>, <code>suffix</code>, <code>prefix</code>, <code>anything-but</code>, <code>$or</code>) יש גם <code>equals-ignore-case</code>, <code>wildcard</code> ו-<code>cidr</code>.</p>
<p>rule שהתאים מוסר ל-<strong>targets</strong> שלו, עד 5 לכל rule. אם target מצפה למבנה אחר, <strong>input transformer</strong> בוחר שדות עם JSONPath ובונה את ה-payload, כך שלא צריך Lambda של "דבק" רק כדי לסדר JSON מחדש.</p>
<p>ומה אם ה-target למטה? לכל target יש <strong>retry policy</strong>: ב-Classic, כברירת מחדל, ניסיונות חוזרים עם backoff במשך עד 24 שעות או 185 ניסיונות. הורד את שני המספרים ב-targets שבהם event ישן כבר לא שווה כלום. אחרי הניסיון האחרון ה-event נזרק, אלא אם ל-target יש <strong>DLQ</strong> (קיצור של dead-letter queue, המקום להודעות שאף אחד לא הצליח לעבד). שגיאות ש-retry לא יתקן, כמו הרשאה חסרה או target שנמחק, מדלגות על הניסיונות והולכות ישר לשם.</p>
<p>ה-DLQ חייב להיות SQS מסוג <em>standard</em>, באותו <em>region</em> של ה-rule. כל הודעה מגיעה עם ה-attributes האלה: <code>ERROR_CODE</code>, <code>RULE_ARN</code>, <code>TARGET_ARN</code> ו-<code>RETRY_ATTEMPTS</code>, ובדרך כלל הם מספיקים כדי להבין מה נשבר.</p>
<p>סביב הליבה הזאת יש עוד ארבע יכולות, כל אחת לצורך אחר:</p>
<ul>
<li><strong>Archive ו-replay</strong>: שומרים את כל ה-events או חלק מסונן מהם, ואחרי תיקון של consumer שולחים חלון זמן בחזרה על ה-bus.</li>
<li><strong>Schema registry</strong>: ה-discovery מסיק schemas מהתעבורה החיה ומייצר code bindings ל-Java, ל-Python, ל-TypeScript ול-Go.</li>
<li><strong>Pipes</strong>: חיבור מנקודה לנקודה, עם מקור אחד (SQS, Kinesis, DynamoDB Streams, MSK, Amazon MQ ועוד), filter, שלב enrichment אופציונלי (Lambda, Step Functions, API Gateway או API destination) ו-target אחד. על רשומות שה-filter הוריד לא משלמים.</li>
<li><strong>Scheduler</strong>: תזמונים מסוג <code>at()</code>, <code>rate()</code> ו-<code>cron()</code> עם time zones, חלונות גמישים ו-retry policy ו-DLQ משלהם, עד מיליוני schedules. ה-"scheduled rules" הישנים עדיין עובדים, אבל הם נספרים ב-300 ה-rules ואין להם time zone, אז לכל דבר חדש משתמשים ב-Scheduler.</li>
</ul>
<p>לכל זה יש מגבלות. בטבלה, soft אומר שאפשר לבקש מ-AWS להגדיל את המספר, ו-hard אומר שאי אפשר. הסתכל בשתי השורות הראשונות לפי ה-region שלך, כי ההבדלים בין regions גדולים:</p>
<table>
<tr><th>Quota (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>PutEvents בשנייה (soft, לכל account ו-region)</td><td>10,000 ב-us-east-1, us-west-2, eu-west-1; 2,400 ב-us-east-2 וב-eu-central-1; 400 ב-regions הקטנים</td></tr>
<tr><td>Invocations של rules בשנייה (soft)</td><td>18,750 ב-us-east-1, us-west-2, eu-west-1; עד 750 ב-regions הקטנים. מעל זה המסירות מתעכבות, לא נזרקות</td></tr>
<tr><td>בקשת PutEvents</td><td>עד 10 entries, סך הכל מתחת ל-1 MB (event בודד יכול לתפוס את כל ה-1 MB)</td></tr>
<tr><td>Rules ל-bus ו-targets ל-rule</td><td>300 (soft) ו-5 (hard)</td></tr>
<tr><td>גודל event pattern</td><td>2,048 תווים (soft); עד 30 rules עם wildcards ל-bus (hard)</td></tr>
<tr><td>קצב API destination</td><td>300 invocations בשנייה לכל destination (soft)</td></tr>
<tr><td>Pipes</td><td>1,000 pipes ל-account; בין 1,000 ל-3,000 הרצות במקביל, לפי ה-region</td></tr>
<tr><td>Custom Event Bus החדש</td><td>5 buses ל-account (soft), 500,000 events בשנייה ל-bus, retention של 1 עד 365 ימים, target אחד לכל subscriber</td></tr>
</table>
<p>מה שמפתיע אנשים הוא מה קורה מעל מגבלת ה-invocations: המסירות מתעכבות, לא נזרקות. מעל המגבלה של PutEvents, לעומת זאת, ה-producer עצמו מקבל שגיאה. ה-quotas משתנים, אז בדוק בעמוד ה-quotas של EventBridge וב-Service Quotas לפני שאתה מתכנן גודל. עכשיו נבנה את זה.</p>`
      )
    },
    {
      h: t("Hands-on: a bus, a rule that survives an outage, a schedule and a pipe", "Hands-on: bus, rule ששורד נפילה, schedule ו-pipe"),
      body: t(
`<p>The script below builds the whole order flow. The part to read slowly is <code>targets.json</code>: it is where billing gets its own retry limits, its own DLQ and a payload in the shape it expects. After it come an archive with a replay, a one-time reminder and a pipe.</p>
<pre>aws events create-event-bus --name shop
aws events put-rule --name big-orders --event-bus-name shop \\
  --event-pattern file://pattern.json
aws events put-targets --rule big-orders --event-bus-name shop --targets file://targets.json

# targets.json
[{
  "Id": "billing-queue",
  "Arn": "arn:aws:sqs:eu-west-1:111122223333:billing",
  "RetryPolicy": { "MaximumRetryAttempts": 20, "MaximumEventAgeInSeconds": 3600 },
  "DeadLetterConfig": { "Arn": "arn:aws:sqs:eu-west-1:111122223333:billing-eb-dlq" },
  "InputTransformer": {
    "InputPathsMap": { "id": "$.detail.orderId", "total": "$.detail.total" },
    "InputTemplate": "{\\"orderId\\": &lt;id&gt;, \\"total\\": &lt;total&gt;, \\"channel\\": \\"billing\\"}"
  }
}]

aws events create-archive --archive-name shop-all --retention-days 30 \\
  --event-source-arn arn:aws:events:eu-west-1:111122223333:event-bus/shop
aws events start-replay --replay-name fix-billing-1213 \\
  --event-source-arn arn:aws:events:eu-west-1:111122223333:event-bus/shop \\
  --event-start-time 2026-12-12T08:00:00Z --event-end-time 2026-12-12T11:00:00Z \\
  --destination '{"Arn":"arn:aws:events:eu-west-1:111122223333:event-bus/shop"}'

# One-off reminder that deletes itself after it fires
aws scheduler create-schedule --name remind-o981 \\
  --schedule-expression "at(2026-12-20T09:00:00)" --schedule-expression-timezone Asia/Jerusalem \\
  --flexible-time-window '{"Mode":"OFF"}' --action-after-completion DELETE \\
  --target '{"Arn":"arn:aws:lambda:eu-west-1:111122223333:function:send-reminder","RoleArn":"arn:aws:iam::111122223333:role/scheduler-invoke"}'

# Pipe: SQS → only PAID → Step Functions (no glue Lambda)
aws pipes create-pipe --name paid-orders --role-arn arn:aws:iam::111122223333:role/pipe-paid \\
  --source arn:aws:sqs:eu-west-1:111122223333:orders \\
  --source-parameters '{"FilterCriteria":{"Filters":[{"Pattern":"{\\"body\\":{\\"status\\":[\\"PAID\\"]}}"}]}}' \\
  --target arn:aws:states:eu-west-1:111122223333:stateMachine:fulfil</pre>
<p>Billing now has one hour and 20 attempts to come back. After that, its events wait in <code>billing-eb-dlq</code> instead of disappearing. The archive keeps 30 days, and the replay sends three hours of events back to the bus. The reminder uses an Israeli time zone and deletes itself after it fires, and the pipe moves only <code>PAID</code> orders to Step Functions without any code.</p>
<p>In Terraform the same bus, rule and target look like this. Don't be confused by the resource names: the AWS provider still uses the old name of the service, CloudWatch Events.</p>
<pre>resource "aws_cloudwatch_event_bus" "shop" {
  name = "shop"
}

resource "aws_cloudwatch_event_rule" "big_orders" {
  name           = "big-orders"
  event_bus_name = aws_cloudwatch_event_bus.shop.name
  event_pattern = jsonencode({
    source        = ["shop.orders"]
    "detail-type" = ["OrderPlaced"]
    detail        = { total = [{ numeric = ["&gt;=", 1000] }] }
  })
}

resource "aws_cloudwatch_event_target" "billing" {
  rule           = aws_cloudwatch_event_rule.big_orders.name
  event_bus_name = aws_cloudwatch_event_bus.shop.name
  arn            = aws_sqs_queue.billing.arn
  retry_policy {
    maximum_retry_attempts       = 20
    maximum_event_age_in_seconds = 3600
  }
  dead_letter_config {
    arn = aws_sqs_queue.billing_dlq.arn
  }
}</pre>
<p>The two blocks <code>retry_policy</code> and <code>dead_letter_config</code> are optional, and nothing warns you when they are missing. Look for them in every code review.</p>
<p>On the producer side there is one trap. <code>PutEvents</code> accepts several events in one call and can <strong>partially succeed</strong>, so a 200 response may still contain entries that failed. Notice that this Python code checks each entry and not only the call:</p>
<pre>import json, boto3
eb = boto3.client("events")
resp = eb.put_events(Entries=[{
    "EventBusName": "shop", "Source": "shop.orders", "DetailType": "OrderPlaced",
    "Detail": json.dumps({"orderId": "o-981", "total": 1250, "eventKey": "o-981:placed"}),
}])
failed = [e for e in resp["Entries"] if "ErrorCode" in e]
if failed:
    raise RuntimeError(f"retry {len(failed)} entries: {failed}")</pre>
<p>In real code you would resend only the failed entries, with backoff. The <code>eventKey</code> field is there for the consumers, and we'll need it when we talk about duplicates.</p>
<p>Finally, test the pattern before you deploy the rule. The command <code>aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json</code> returns <code>{"Result": true}</code> or <code>false</code>. That is the quickest way to find the rule that never fires: usually a number that was sent as a string, or a field one level too deep. The flow works now, so the next question is who is allowed to use it.</p>`,
`<p>הסקריפט הבא בונה את כל זרימת ההזמנות. את <code>targets.json</code> כדאי לקרוא לאט: שם החיוב מקבל מגבלות retry משלו, DLQ משלו ו-payload במבנה שהוא מצפה לו. אחריו מגיעים archive עם replay, תזכורת חד-פעמית ו-pipe.</p>
<pre>aws events create-event-bus --name shop
aws events put-rule --name big-orders --event-bus-name shop \\
  --event-pattern file://pattern.json
aws events put-targets --rule big-orders --event-bus-name shop --targets file://targets.json

# targets.json
[{
  "Id": "billing-queue",
  "Arn": "arn:aws:sqs:eu-west-1:111122223333:billing",
  "RetryPolicy": { "MaximumRetryAttempts": 20, "MaximumEventAgeInSeconds": 3600 },
  "DeadLetterConfig": { "Arn": "arn:aws:sqs:eu-west-1:111122223333:billing-eb-dlq" },
  "InputTransformer": {
    "InputPathsMap": { "id": "$.detail.orderId", "total": "$.detail.total" },
    "InputTemplate": "{\\"orderId\\": &lt;id&gt;, \\"total\\": &lt;total&gt;, \\"channel\\": \\"billing\\"}"
  }
}]

aws events create-archive --archive-name shop-all --retention-days 30 \\
  --event-source-arn arn:aws:events:eu-west-1:111122223333:event-bus/shop
aws events start-replay --replay-name fix-billing-1213 \\
  --event-source-arn arn:aws:events:eu-west-1:111122223333:event-bus/shop \\
  --event-start-time 2026-12-12T08:00:00Z --event-end-time 2026-12-12T11:00:00Z \\
  --destination '{"Arn":"arn:aws:events:eu-west-1:111122223333:event-bus/shop"}'

# One-off reminder that deletes itself after it fires
aws scheduler create-schedule --name remind-o981 \\
  --schedule-expression "at(2026-12-20T09:00:00)" --schedule-expression-timezone Asia/Jerusalem \\
  --flexible-time-window '{"Mode":"OFF"}' --action-after-completion DELETE \\
  --target '{"Arn":"arn:aws:lambda:eu-west-1:111122223333:function:send-reminder","RoleArn":"arn:aws:iam::111122223333:role/scheduler-invoke"}'

# Pipe: SQS → only PAID → Step Functions (no glue Lambda)
aws pipes create-pipe --name paid-orders --role-arn arn:aws:iam::111122223333:role/pipe-paid \\
  --source arn:aws:sqs:eu-west-1:111122223333:orders \\
  --source-parameters '{"FilterCriteria":{"Filters":[{"Pattern":"{\\"body\\":{\\"status\\":[\\"PAID\\"]}}"}]}}' \\
  --target arn:aws:states:eu-west-1:111122223333:stateMachine:fulfil</pre>
<p>לחיוב יש עכשיו שעה אחת ו-20 ניסיונות לחזור לעצמו. אחרי זה ה-events שלו מחכים ב-<code>billing-eb-dlq</code> במקום להיעלם. ה-archive שומר 30 ימים, וה-replay שולח שלוש שעות של events בחזרה ל-bus. התזכורת עובדת לפי שעון ישראל ומוחקת את עצמה אחרי שהיא רצה, וה-pipe מעביר ל-Step Functions רק הזמנות במצב <code>PAID</code>, בלי שורת קוד.</p>
<p>ב-Terraform אותם bus, rule ו-target נראים כך. שלא יבלבלו אותך שמות ה-resources: ה-provider של AWS עדיין משתמש בשם הישן של השירות, CloudWatch Events.</p>
<pre>resource "aws_cloudwatch_event_bus" "shop" {
  name = "shop"
}

resource "aws_cloudwatch_event_rule" "big_orders" {
  name           = "big-orders"
  event_bus_name = aws_cloudwatch_event_bus.shop.name
  event_pattern = jsonencode({
    source        = ["shop.orders"]
    "detail-type" = ["OrderPlaced"]
    detail        = { total = [{ numeric = ["&gt;=", 1000] }] }
  })
}

resource "aws_cloudwatch_event_target" "billing" {
  rule           = aws_cloudwatch_event_rule.big_orders.name
  event_bus_name = aws_cloudwatch_event_bus.shop.name
  arn            = aws_sqs_queue.billing.arn
  retry_policy {
    maximum_retry_attempts       = 20
    maximum_event_age_in_seconds = 3600
  }
  dead_letter_config {
    arn = aws_sqs_queue.billing_dlq.arn
  }
}</pre>
<p>שני הבלוקים <code>retry_policy</code> ו-<code>dead_letter_config</code> הם אופציונליים, ושום דבר לא מזהיר אותך כשהם חסרים. חפש אותם בכל code review.</p>
<p>בצד של ה-producer יש מלכודת אחת. <code>PutEvents</code> מקבל כמה events בקריאה אחת, והקריאה יכולה <strong>להצליח חלקית</strong>, כך שגם תשובת 200 עלולה להכיל entries שנכשלו. שים לב שהקוד הזה ב-Python בודק כל entry, ולא רק את הקריאה:</p>
<pre>import json, boto3
eb = boto3.client("events")
resp = eb.put_events(Entries=[{
    "EventBusName": "shop", "Source": "shop.orders", "DetailType": "OrderPlaced",
    "Detail": json.dumps({"orderId": "o-981", "total": 1250, "eventKey": "o-981:placed"}),
}])
failed = [e for e in resp["Entries"] if "ErrorCode" in e]
if failed:
    raise RuntimeError(f"retry {len(failed)} entries: {failed}")</pre>
<p>בקוד אמיתי שולחים שוב רק את ה-entries שנכשלו, עם backoff. השדה <code>eventKey</code> נמצא שם בשביל ה-consumers, ונצטרך אותו כשנדבר על כפילויות.</p>
<p>ולבסוף, בדוק את ה-pattern לפני שאתה עושה deploy ל-rule. הפקודה <code>aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json</code> מחזירה <code>{"Result": true}</code> או <code>false</code>. זאת הדרך המהירה למצוא את ה-rule שאף פעם לא מופעל: לרוב זה מספר שנשלח כמחרוזת, או שדה שנמצא רמה אחת עמוק מדי. הזרימה עובדת, אז השאלה הבאה היא למי מותר להשתמש בה.</p>`
      )
    },
    {
      h: t("Who may publish, who may receive", "מי רשאי לפרסם ומי רשאי לקבל"),
      body: t(
`<p>There are two permissions to get right, one on each side of the bus.</p>
<p><strong>Publishing</strong> needs <code>events:PutEvents</code> on the ARN of the bus, in the producer's IAM policy. That alone lets the order service publish any event it likes, including fake payments. Add the condition keys <code>events:source</code> and <code>events:detail-type</code>, and it can no longer publish events as <code>shop.payments</code>.</p>
<p><strong>Delivering</strong> works in one of two ways, depending on the target. Lambda, SNS and SQS have a <em>resource policy</em>, which must allow <code>events.amazonaws.com</code>; limit it with <code>aws:SourceArn</code> to the ARN of the rule. For Step Functions, Kinesis, ECS, API destinations and buses in other accounts, EventBridge assumes an <strong>IAM role</strong> that you attach to the target.</p>
<p><strong>Between accounts</strong> you need both sides. The receiving bus gets a resource policy, with <code>aws events put-permission</code> or a full policy document, that allows the sending account or your whole AWS Organization (<code>aws:PrincipalOrgID</code>). The sender adds a rule whose target is the ARN of the other bus, plus a role. A common shape is hub and spoke: every account forwards to a central bus, and rules there fan out. An event can't continue to a third account or a third region. If you try, the DLQ shows <code>THIRD_ACCOUNT_HOP_DETECTED</code> or <code>THIRD_REGION_HOP_DETECTED</code>.</p>
<p><strong>Between regions</strong>, a rule can target a bus in another region, which is how you build copies for DR (disaster recovery) or collect events from the whole world. Global endpoints add active/passive failover of PutEvents between two regions, driven by a Route 53 health check.</p>
<p><strong>Without the internet</strong>, producers in private subnets can use interface VPC endpoints for <code>events</code> (and <code>eventsv2</code> for the new bus), with no NAT gateway. In the other direction, API destinations reach private HTTPS endpoints through <em>private connections</em>, which use VPC Lattice resource configurations; the default is 20 per account.</p>
<p><strong>Encryption at rest</strong> is always on, with a key that AWS owns. For buses that carry personal data choose a customer managed KMS key, which you can set per bus, per archive and per connection. Its key policy must then allow EventBridge. <strong>Credentials for API destinations</strong> (an API key, basic auth or OAuth client credentials) belong in a <em>connection</em>, which stores them in Secrets Manager for you. Never put a token in an input transformer.</p>
<blockquote>⚠️ Production tip: <code>PutEvents</code> to a bus name that doesn't exist returns HTTP 200 with <code>FailedEntryCount: 0</code>, and the event is dropped. A typo in <code>EventBusName</code> in one environment looks like "the consumer is broken". Set an alarm on <code>MatchedEvents</code> of each important rule dropping to zero.</blockquote>
<p>So far each event travelled alone. What changes when there are millions, and when one of them arrives twice?</p>`,
`<p>יש שתי הרשאות שצריך להגדיר נכון, אחת בכל צד של ה-bus.</p>
<p><strong>פרסום</strong> דורש <code>events:PutEvents</code> על ה-ARN של ה-bus, ב-IAM policy של ה-producer. זה לבדו מאפשר לשירות ההזמנות לפרסם כל event שהוא רוצה, כולל תשלומים מזויפים. הוסף את ה-condition keys <code>events:source</code> ו-<code>events:detail-type</code>, והוא כבר לא יוכל לפרסם events בשם <code>shop.payments</code>.</p>
<p><strong>מסירה</strong> עובדת באחת משתי דרכים, לפי ה-target. ל-Lambda, ל-SNS ול-SQS יש <em>resource policy</em>, והוא חייב לאשר את <code>events.amazonaws.com</code>. הגבל אותו עם <code>aws:SourceArn</code> ל-ARN של ה-rule. ב-Step Functions, Kinesis, ECS, API destinations ו-buses ב-account אחר, EventBridge מבצע assume ל-<strong>IAM role</strong> שאתה מצמיד ל-target.</p>
<p><strong>בין accounts</strong> צריך את שני הצדדים. ה-bus המקבל צריך resource policy, עם <code>aws events put-permission</code> או מסמך policy מלא, שמאשר את ה-account השולח או את כל ה-AWS Organization (<code>aws:PrincipalOrgID</code>). השולח מוסיף rule שה-target שלו הוא ה-ARN של ה-bus השני, ועוד role. מבנה נפוץ הוא hub and spoke: כל account מעביר ל-bus מרכזי, וה-rules שם עושים fan-out. event לא יכול להמשיך ל-account שלישי או ל-region שלישי. אם תנסה, ב-DLQ יופיע <code>THIRD_ACCOUNT_HOP_DETECTED</code> או <code>THIRD_REGION_HOP_DETECTED</code>.</p>
<p><strong>בין regions</strong>, rule יכול לשלוח ל-bus ב-region אחר, וכך בונים עותקים ל-DR (התאוששות מאסון) או אוספים events מכל העולם. Global endpoints מוסיפים failover מסוג active/passive של PutEvents בין שני regions, לפי health check של Route 53.</p>
<p><strong>בלי האינטרנט</strong>, producers ב-subnets פרטיים יכולים להשתמש ב-interface VPC endpoints של <code>events</code> (ושל <code>eventsv2</code> ל-bus החדש), בלי NAT gateway. בכיוון ההפוך, API destinations מגיעים ל-endpoints פרטיים ב-HTTPS דרך <em>private connections</em>, שמבוססים על resource configurations של VPC Lattice. ברירת המחדל היא 20 לכל account.</p>
<p><strong>הצפנה at rest</strong> תמיד פעילה, עם key שנמצא בבעלות AWS. ב-buses שנושאים מידע אישי בחר customer managed KMS key, שאפשר להגדיר לכל bus, לכל archive ולכל connection. ה-key policy שלו צריך אז לאשר את EventBridge. <strong>credentials של API destinations</strong> (מסוג API key, basic auth או OAuth client credentials) שייכים ל-<em>connection</em>, ששומר אותם בשבילך ב-Secrets Manager. אף פעם לא שמים token בתוך input transformer.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>PutEvents</code> לשם bus שלא קיים מחזיר HTTP 200 עם <code>FailedEntryCount: 0</code>, וה-event נזרק. טעות הקלדה ב-<code>EventBusName</code> בסביבה אחת נראית כמו "ה-consumer שבור". הגדר alarm על <code>MatchedEvents</code> של כל rule חשוב שיורד לאפס.</blockquote>
<p>עד עכשיו כל event נסע לבד. מה משתנה כשיש מיליונים, וכשאחד מהם מגיע פעמיים?</p>`
      )
    },
    {
      h: t("Two emails to one customer: delivery, load and cost", "שני מיילים ללקוח אחד: מסירה, עומס ועלות"),
      body: t(
`<p>The customer with two emails met the delivery rule of Classic buses: <strong>at least once, and in no particular order</strong>. Duplicates come from internal retries, from a producer that retries after a timeout, and from every replay. You can't prevent them, so the consumer has to be <strong>idempotent</strong>: processing the same event twice must have the same effect as once.</p>
<p>In practice you pick a business key, such as <code>orderId</code> plus the event type, or an <code>eventKey</code> that you put in <code>detail</code>. The consumer writes it to a table with a conditional write, and skips the event if the key already exists. <a href="#/lesson/pr-idempotency">Idempotency: Making Retries Safe</a> shows this step by step. If you need order per key, use the new Custom Event Bus with an event group per key, or Kinesis or SQS FIFO.</p>
<p><strong>Latency</strong> is usually well under a second from end to end, but nobody guarantees it. The metric <code>IngestionToInvocationStartLatency</code> shows yours. Don't put EventBridge in a synchronous path where a user is waiting.</p>
<p><strong>Throttling</strong> happens in two places. In PutEvents the producer gets a <code>ThrottlingException</code>, so retry with backoff and send up to 10 entries per call. In invocations the deliveries are first delayed, then retried, and finally sent to the DLQ. A Lambda target with low reserved concurrency throttles <em>its own</em> deliveries and uses up the retry budget.</p>
<p>Now the bill. In this price table, notice that most rows count in chunks of 64 KB and not simply in events:</p>
<table>
<tr><th>Price (us-east-1, as of 2026)</th><th>Amount</th></tr>
<tr><td>AWS service events on the default bus</td><td>Free</td></tr>
<tr><td>Custom and partner events published (Classic)</td><td>$1.00 per million, billed in 64 KB chunks</td></tr>
<tr><td>Pipes</td><td>$0.40 per million requests (64 KB chunks), after filtering</td></tr>
<tr><td>Scheduler</td><td>$1.00 per million invocations, first 14 million per month free</td></tr>
<tr><td>API destinations</td><td>$0.20 per million invocations + data transfer</td></tr>
<tr><td>Archive / replay</td><td>$0.10 per GB processed + $0.023 per GB-month stored; replayed events billed as new custom events</td></tr>
<tr><td>New Custom Event Bus</td><td>Priced by GB published, GB delivered per subscriber and retained storage</td></tr>
</table>
<p>That is where one surprise comes from: a 300 KB event is 5 chunks, so it costs the same as 5 events. The other one is a loop. If a target publishes back to the same bus, and the rule's pattern matches that output, the events never stop. Lambda's recursion detection catches loops through custom buses, but only when a Lambda function is part of the loop.</p>
<p>To hear about problems before your customers do, set alerts on these:</p>
<ul>
<li><code>FailedInvocations</code> above 0.</li>
<li><code>InvocationsSentToDLQ</code>, and <code>ApproximateNumberOfMessagesVisible</code> of the DLQ itself.</li>
<li><code>InvocationsFailedToBeSentToDLQ</code>: these events are truly lost.</li>
<li><code>ThrottledRules</code>.</li>
<li><code>MatchedEvents</code> of each critical rule falling to zero.</li>
</ul>
<p>All of this is AWS. What if your events live in Azure or in GCP?</p>`,
`<p>הלקוח עם שני המיילים פגש את כלל המסירה של buses מסוג Classic: <strong>לפחות פעם אחת, ובלי סדר מובטח</strong>. כפילויות מגיעות מ-retries פנימיים, מ-producer שמנסה שוב אחרי timeout, ומכל replay. אי אפשר למנוע אותן, ולכן ה-consumer חייב להיות <strong>idempotent</strong>: לעבד את אותו event פעמיים צריך להשפיע בדיוק כמו פעם אחת.</p>
<p>בפועל בוחרים key עסקי, למשל <code>orderId</code> ועוד סוג ה-event, או <code>eventKey</code> שאתה שם בתוך <code>detail</code>. ה-consumer כותב אותו לטבלה עם conditional write, ומדלג על ה-event אם ה-key כבר קיים. השיעור <a href="#/lesson/pr-idempotency">אידמפוטנטיות: איך הופכים retries לבטוחים</a> מראה את זה צעד אחר צעד. אם אתה צריך סדר לפי key, השתמש ב-Custom Event Bus החדש עם event group לכל key, או ב-Kinesis או ב-SQS FIFO.</p>
<p><strong>ה-latency</strong> הוא בדרך כלל הרבה מתחת לשנייה מקצה לקצה, אבל אף אחד לא מבטיח את זה. המטריקה <code>IngestionToInvocationStartLatency</code> מראה מה קורה אצלך. אל תשים את EventBridge במסלול סינכרוני שבו משתמש מחכה.</p>
<p><strong>Throttling</strong> קורה בשני מקומות. ב-PutEvents ה-producer מקבל <code>ThrottlingException</code>, אז מנסים שוב עם backoff ושולחים עד 10 entries בכל קריאה. ב-invocations המסירות קודם מתעכבות, אחר כך נשלחות שוב, ובסוף הולכות ל-DLQ. target של Lambda עם reserved concurrency נמוך חוסם את המסירות <em>של עצמו</em> ושורף את תקציב ה-retries.</p>
<p>ועכשיו החשבון. בטבלת המחירים שים לב שרוב השורות נספרות ביחידות של 64 KB, ולא פשוט לפי events:</p>
<table>
<tr><th>מחיר (us-east-1, נכון ל-2026)</th><th>סכום</th></tr>
<tr><td>events של שירותי AWS על ה-default bus</td><td>חינם</td></tr>
<tr><td>events מסוג custom ו-partner שפורסמו (Classic)</td><td>$1.00 למיליון, מחויב ביחידות של 64 KB</td></tr>
<tr><td>Pipes</td><td>$0.40 למיליון בקשות (יחידות של 64 KB), אחרי הסינון</td></tr>
<tr><td>Scheduler</td><td>$1.00 למיליון invocations, 14 מיליון הראשונים בחודש חינם</td></tr>
<tr><td>API destinations</td><td>$0.20 למיליון invocations ועוד data transfer</td></tr>
<tr><td>Archive ו-replay</td><td>$0.10 ל-GB שעובד ועוד $0.023 ל-GB בחודש באחסון; events שמנוגנים מחדש מחויבים כ-custom events חדשים</td></tr>
<tr><td>Custom Event Bus החדש</td><td>מתומחר לפי GB שפורסם, GB שנמסר לכל subscriber ונפח ה-retention</td></tr>
</table>
<p>מכאן מגיעה הפתעה אחת: event של 300 KB הוא 5 יחידות, ולכן הוא עולה כמו 5 events. ההפתעה השנייה היא לולאה. אם target מפרסם בחזרה לאותו bus, וה-pattern של ה-rule תופס את הפלט הזה, ה-events לא נגמרים. ה-recursion detection של Lambda תופס לולאות דרך custom buses, אבל רק כשפונקציית Lambda היא חלק מהלולאה.</p>
<p>כדי לשמוע על בעיות לפני הלקוחות, הגדר alerts על אלה:</p>
<ul>
<li><code>FailedInvocations</code> מעל 0.</li>
<li><code>InvocationsSentToDLQ</code>, וגם <code>ApproximateNumberOfMessagesVisible</code> של ה-DLQ עצמו.</li>
<li><code>InvocationsFailedToBeSentToDLQ</code>: ה-events האלה אבדו באמת.</li>
<li><code>ThrottledRules</code>.</li>
<li><code>MatchedEvents</code> של כל rule קריטי, כשהוא יורד לאפס.</li>
</ul>
<p>כל זה AWS. ומה אם ה-events שלך חיים ב-Azure או ב-GCP?</p>`
      )
    },
    {
      h: t("The same ideas in Azure and GCP", "אותם רעיונות ב-Azure וב-GCP"),
      body: t(
`<p>The other clouds have a service for each piece, but the pieces are cut in different places. In the table, read the last column first, because that is what will surprise you in a migration:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>EventBridge bus + rules</td><td>Event Grid (system topics, custom topics, namespaces)</td><td>Eventarc (Standard and Advanced)</td><td>Event Grid speaks CloudEvents 1.0 natively and its namespaces add pull delivery and MQTT; Eventarc rides on Pub/Sub and targets Cloud Run, Workflows and GKE first</td></tr>
<tr><td>Retry policy + SQS DLQ per target</td><td>Retry policy + dead-letter to a Blob container</td><td>Pub/Sub retry + dead-letter topic</td><td>Event Grid defaults to 30 attempts within 24 hours</td></tr>
<tr><td>Archive and replay</td><td>No native replay on basic topics (use Event Hubs capture)</td><td>Pub/Sub seek to a timestamp or snapshot</td><td>Pub/Sub replay is per subscription</td></tr>
<tr><td>Pipes</td><td>Logic Apps or a Function</td><td>Eventarc Advanced pipelines</td><td>Pipes needs no code for filter + enrich</td></tr>
<tr><td>Scheduler</td><td>Logic Apps recurrence, Functions timer trigger</td><td>Cloud Scheduler</td><td>EventBridge Scheduler handles millions of one-off <code>at()</code> schedules</td></tr>
</table>
<p>If you are <strong>moving from Azure Event Grid</strong>, topics become custom buses, and subscriptions with advanced filters become rules with patterns. What has to change is how your consumers parse events. EventBridge has its own envelope (<code>source</code>, <code>detail-type</code>, <code>detail</code>) and not CloudEvents, so either translate with an input transformer or put your existing payload inside <code>detail</code>. The webhook validation handshake disappears too: API destinations call your endpoint with credentials from a connection.</p>
<p>Back to the three questions from the start. While billing is down, its events are retried for up to 24 hours and then go to the DLQ, if you configured one. The customer got two emails because delivery is at least once, and the email service didn't check for a key it had already seen. And the silent rule has a pattern that doesn't match, or a typo in the bus name, which <code>test-event-pattern</code> and an alarm on <code>MatchedEvents</code> expose.</p>
<p>If you remember one thing, take this: every target gets a DLQ, and every consumer is idempotent. From here, continue to <a href="#/lesson/aws-lambda">AWS Lambda in Depth</a>, the most common target, or to <a href="#/lesson/aws-sqs-sns">SQS and SNS</a> for the queue that so often sits behind a rule.</p>`,
`<p>גם בעננים האחרים יש שירות לכל חלק, אבל הגבולות בין החלקים עוברים במקומות אחרים. קרא קודם את העמודה האחרונה בטבלה, כי היא מה שיפתיע אותך במעבר:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל המרכזי</th></tr>
<tr><td>EventBridge bus ו-rules</td><td>Event Grid (system topics, custom topics, namespaces)</td><td>Eventarc (Standard ו-Advanced)</td><td>Event Grid מדבר CloudEvents 1.0 באופן טבעי, וה-namespaces שלו מוסיפים pull delivery ו-MQTT; Eventarc רוכב על Pub/Sub ומכוון קודם כל ל-Cloud Run, Workflows ו-GKE</td></tr>
<tr><td>Retry policy ו-SQS DLQ לכל target</td><td>Retry policy ו-dead-letter ל-Blob container</td><td>Retry של Pub/Sub ו-dead-letter topic</td><td>ב-Event Grid ברירת המחדל היא 30 ניסיונות בתוך 24 שעות</td></tr>
<tr><td>Archive ו-replay</td><td>אין replay מובנה ב-topics בסיסיים (משתמשים ב-capture של Event Hubs)</td><td>Seek של Pub/Sub ל-timestamp או snapshot</td><td>ב-Pub/Sub ה-replay הוא לכל subscription</td></tr>
<tr><td>Pipes</td><td>Logic Apps או Function</td><td>Pipelines של Eventarc Advanced</td><td>ב-Pipes לא צריך קוד בשביל filter ו-enrichment</td></tr>
<tr><td>Scheduler</td><td>Recurrence של Logic Apps, timer trigger של Functions</td><td>Cloud Scheduler</td><td>EventBridge Scheduler מחזיק מיליוני schedules חד-פעמיים מסוג <code>at()</code></td></tr>
</table>
<p>אם אתה <strong>עובר מ-Azure Event Grid</strong>, ה-topics הופכים ל-custom buses, ו-subscriptions עם advanced filters הופכים ל-rules עם patterns. מה שחייב להשתנות הוא הפענוח של ה-events אצל ה-consumers. ל-EventBridge יש מעטפה משלו (<code>source</code>, <code>detail-type</code>, <code>detail</code>) ולא CloudEvents, אז או שמתרגמים עם input transformer, או ששמים את ה-payload הקיים בתוך <code>detail</code>. גם ה-handshake של אימות webhook נעלם: API destinations קוראים ל-endpoint שלך עם credentials מתוך connection.</p>
<p>נחזור לשלוש השאלות מההתחלה. בזמן שהחיוב למטה, ה-events שלו נשלחים שוב במשך עד 24 שעות ואז הולכים ל-DLQ, אם הגדרת כזה. הלקוח קיבל שני מיילים כי המסירה היא לפחות פעם אחת, ושירות המיילים לא בדק אם כבר ראה את ה-key. וב-rule השקט יש pattern שלא מתאים, או טעות הקלדה בשם ה-bus. את זה חושפים <code>test-event-pattern</code> ו-alarm על <code>MatchedEvents</code>.</p>
<p>אם תזכור דבר אחד, שיהיה זה: לכל target יש DLQ, וכל consumer הוא idempotent. מכאן אפשר להמשיך ל-<a href="#/lesson/aws-lambda">Lambda לעומק</a>, ה-target הנפוץ ביותר, או ל-<a href="#/lesson/aws-sqs-sns">SQS ו-SNS</a>, כדי להכיר את ה-queue שיושב כל כך הרבה פעמים מאחורי rule.</p>`
      )
    }
  ],
  diagram: "producers --PutEvents--> [bus: shop] --rule big-orders (pattern)--> SQS billing  (retry 20 / 1h, DLQ)\n                                 \\--rule all-orders ---------------> Step Functions\n                                 \\--archive (30d) --start-replay--> back onto the bus\n\nSQS orders --Pipe: filter PAID -> enrich (Lambda) --> Step Functions\nScheduler at(2026-12-20T09:00) --> Lambda send-reminder  (then DELETE)",
  handsOn: [
    { cmd: "aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json", what: t("Unit-test a pattern before deploying the rule; returns true or false.", "Unit test ל-pattern לפני deploy של ה-rule; מחזיר true או false.") },
    { cmd: "aws events list-targets-by-rule --rule big-orders --event-bus-name shop", what: t("Check every target has a RetryPolicy and a DeadLetterConfig.", "תבדוק שלכל target יש RetryPolicy ו-DeadLetterConfig.") },
    { cmd: "aws sqs receive-message --queue-url $DLQ_URL --message-attribute-names All --max-number-of-messages 5", what: t("Read DLQ messages with ERROR_CODE and RETRY_ATTEMPTS to see why delivery failed.", "קורא הודעות מה-DLQ עם ERROR_CODE ו-RETRY_ATTEMPTS כדי להבין למה המסירה נכשלה.") },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/Events --metric-name FailedInvocations --dimensions Name=RuleName,Value=big-orders --statistics Sum --period 300 --start-time 2026-12-13T00:00:00Z --end-time 2026-12-13T12:00:00Z", what: t("Failed deliveries per 5 minutes for one rule.", "מסירות שנכשלו בכל 5 דקות עבור rule אחד.") },
    { cmd: "aws scheduler list-schedules --state ENABLED --max-results 20", what: t("See which schedules exist before migrating old scheduled rules.", "רואים אילו schedules קיימים לפני שמעבירים scheduled rules ישנים.") }
  ],
  mnemonic: t(
    "Bus, Rule, Target, Retry, DLQ: 'Buses Route To Retrying Destinations'. And the law: at-least-once + no order = idempotent consumers.",
    "חמש מילים לזכור: Bus, Rule, Target, Retry, DLQ, כלומר 'Buses Route To Retrying Destinations'. והחוק: at-least-once בלי סדר = consumers שהם idempotent."
  ),
  pitfalls: [
    t("No DLQ on a target: after the retry window (24 h by default) the event is silently dropped. Every production target gets a DLQ and an alarm on it.", "אין DLQ על target: אחרי חלון ה-retries (24 שעות כברירת מחדל) ה-event נזרק בשקט. לכל target בפרודקשן מגיע DLQ ו-alarm עליו."),
    t("Patterns that never match: numbers sent as strings (\"1250\" vs 1250), a field nested one level off, or a typo in detail-type. EventBridge doesn't complain; it just doesn't match. Test with test-event-pattern and real sample events.", "Patterns שאף פעם לא מתאימים: מספרים שנשלחים כמחרוזות (\"1250\" לעומת 1250), שדה שנמצא רמה אחת לא נכונה, או טעות הקלדה ב-detail-type. EventBridge לא מתלונן; הוא פשוט לא מתאים. תבדוק עם test-event-pattern ועם events אמיתיים לדוגמה."),
    t("Assuming order or exactly-once on a classic bus. Two updates to the same order can arrive reversed, and a replay redelivers everything. Use a version field and idempotent writes.", "להניח סדר או exactly-once ב-bus קלאסי. שני עדכונים לאותה הזמנה יכולים להגיע הפוך, ו-replay מוסר הכל מחדש. משתמשים בשדה version ובכתיבות idempotent."),
    t("Using EventBridge as a high-volume pipe: at tens of thousands of events per second you hit the regional PutEvents quota and pay $1 per million per 64 KB. Kinesis or MSK is usually cheaper and gives replay by offset.", "להשתמש ב-EventBridge כצינור לנפח גבוה: בעשרות אלפי events בשנייה נתקעים ב-quota של PutEvents ל-region ומשלמים $1 למיליון לכל 64 KB. Kinesis או MSK בדרך כלל זולים יותר ונותנים replay לפי offset.")
  ],
  interview: [
    { q: t("A consumer had a bug for 3 hours and processed orders wrongly. How do you recover with EventBridge?", "consumer היה עם באג 3 שעות ועיבד הזמנות לא נכון. איך מתאוששים עם EventBridge?"),
      a: t("If the bus has an archive, deploy the fix, then start-replay for that 3-hour window onto the bus, ideally limited to the affected rule (replays can target specific rules). Because replay redelivers to every matching rule, other consumers must be idempotent or the replay must be scoped. Without an archive, rebuild from the source of truth (the orders table) and publish compensating events. Lesson: archive every domain bus from day one; on the new Custom Event Bus, retention plus a subscriber start position does the same job.", "אם ל-bus יש archive, עושים deploy לתיקון ואז start-replay לחלון של 3 השעות על ה-bus, רצוי מוגבל ל-rule שנפגע (אפשר לכוון replay ל-rules ספציפיים). מכיוון ש-replay מוסר מחדש לכל rule שמתאים, שאר ה-consumers חייבים להיות idempotent או שצריך לצמצם את ה-replay. בלי archive, בונים מחדש ממקור האמת (טבלת ההזמנות) ומפרסמים compensating events. הלקח: archive לכל domain bus מהיום הראשון; ב-Custom Event Bus החדש, retention יחד עם נקודת התחלה ל-subscriber עושים את אותה עבודה.") },
    { q: t("When would you choose SNS or Kinesis over EventBridge?", "מתי תבחר SNS או Kinesis במקום EventBridge?"),
      a: t("SNS when it's plain fan-out with simple attribute filtering at high volume, especially SNS → many SQS queues, and you don't need content routing on nested fields, schema discovery or SaaS sources. Kinesis (or MSK) when you need per-key ordering, consumers that read at their own pace and replay by position, and MB/s throughput where per-event pricing would explode. EventBridge wins for AWS service events, cross-account routing by content and low-to-medium volume domain events.", "SNS כשזה fan-out פשוט עם סינון attributes בנפח גבוה, במיוחד SNS ← הרבה SQS queues, ולא צריך ניתוב לפי שדות מקוננים, schema discovery או מקורות SaaS. Kinesis (או MSK) כשצריך סדר לפי key, consumers שקוראים בקצב שלהם ו-replay לפי מיקום, ו-throughput של MB לשנייה שבו תמחור לפי event היה מתפוצץ. EventBridge מנצח ב-events של שירותי AWS, בניתוב לפי תוכן בין accounts וב-domain events בנפח נמוך עד בינוני.") }
  ],
  quiz: [
    { q: t("A rule's Lambda target keeps failing. Defaults, no DLQ. What happens to the events?", "ה-target של rule, שהוא Lambda, נכשל כל הזמן. ברירות מחדל, בלי DLQ. מה קורה ל-events?"),
      options: [t("They stay on the bus until the Lambda recovers", "הם נשארים על ה-bus עד שה-Lambda מתאוששת"), t("They are retried for up to 24 hours / 185 attempts and then dropped", "מנסים שוב עד 24 שעות או 185 ניסיונות ואז הם נזרקים"), t("They are moved to the archive automatically", "הם עוברים ל-archive אוטומטית"), t("PutEvents starts returning errors to the producer", "PutEvents מתחיל להחזיר שגיאות ל-producer")],
      answer: 1, explain: t("The classic bus keeps nothing. Retries run per the target's retry policy and then the event is dropped unless a DLQ is configured.", "ה-bus הקלאסי לא שומר כלום. ה-retries רצים לפי ה-retry policy של ה-target, ואז ה-event נזרק אלא אם הוגדר DLQ.") },
    { q: t("Which pattern matches events whose detail.status does NOT start with TEST_?", "איזה pattern מתאים ל-events שה-detail.status שלהם לא מתחיל ב-TEST_?"),
      options: [t("{\"status\": [{\"prefix\": \"!TEST_\"}]}", "{\"status\": [{\"prefix\": \"!TEST_\"}]}"), t("{\"status\": [{\"exists\": false}]}", "{\"status\": [{\"exists\": false}]}"), t("{\"status\": [{\"wildcard\": \"TEST_*\"}]}", "{\"status\": [{\"wildcard\": \"TEST_*\"}]}"), t("{\"status\": [{\"anything-but\": {\"prefix\": \"TEST_\"}}]}", "{\"status\": [{\"anything-but\": {\"prefix\": \"TEST_\"}}]}")],
      answer: 3, explain: t("anything-but accepts a prefix (or suffix) object. The wildcard version matches the opposite, and there is no '!' syntax.", "anything-but מקבל אובייקט של prefix (או suffix). הגרסה עם wildcard מתאימה בדיוק להפך, ואין תחביר של '!'.") },
    { q: t("Your producer calls PutEvents with EventBusName 'shpo' (typo). What does it see?", "ה-producer שלך קורא ל-PutEvents עם EventBusName בשם 'shpo' (טעות הקלדה). מה הוא רואה?"),
      options: [t("HTTP 200, FailedEntryCount 0, and the event is silently dropped", "HTTP 200, FailedEntryCount 0, וה-event נזרק בשקט"), t("ResourceNotFoundException", "ResourceNotFoundException"), t("The event goes to the default bus", "ה-event הולך ל-default bus"), t("The entry fails with ErrorCode InvalidBus", "ה-entry נכשל עם ErrorCode InvalidBus")],
      answer: 0, explain: t("The docs call this out: no rule matches on a non-existent bus, so the event is dropped while the API reports success. Watch MatchedEvents.", "התיעוד מציין את זה במפורש: על bus שלא קיים אף rule לא מתאים, אז ה-event נזרק בזמן שה-API מדווח הצלחה. עוקבים אחרי MatchedEvents.") },
    { q: t("You need thousands of one-off reminders, each at a different time in the user's time zone. Best tool?", "צריך אלפי תזכורות חד-פעמיות, כל אחת בזמן אחר לפי ה-time zone של המשתמש. מה הכלי הכי מתאים?"),
      options: [t("One scheduled rule per reminder", "scheduled rule אחד לכל תזכורת"), t("A cron Lambda every minute that scans a table", "Lambda עם cron כל דקה שסורקת טבלה"), t("EventBridge Scheduler at() schedules with a time zone and DELETE after completion", "schedules חד-פעמיים של EventBridge Scheduler עם time zone ומחיקה אוטומטית אחרי הביצוע"), t("SQS delay queues", "SQS delay queues")],
      answer: 2, explain: t("Scheduler scales to millions of schedules, supports time zones and can delete one-off schedules after they fire. Rules are capped at 300 per bus and SQS delays max out at 15 minutes.", "Scheduler מגיע למיליוני schedules, תומך ב-time zones ויכול למחוק schedules חד-פעמיים אחרי שהם רצים. rules מוגבלים ל-300 ל-bus, ו-delay ב-SQS מגיע לכל היותר ל-15 דקות.") }
  ],
  related: ["cloud-event-services", "aws-sqs-sns", "aws-kinesis", "aws-lambda", "azure-iot-hub-vs-event-hubs-vs-event-grid", "arch-queues", "pr-idempotency", "staff-kafka-deep"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "aws-lambda",
  track: "aws",
  order: 14,
  icon: "🐑",
  level: 3,
  minutes: 20,
  title: t("AWS Lambda in Depth: Invocations, Concurrency, Cold Starts, Cost", "AWS Lambda לעומק: invocations, concurrency, cold starts ועלות"),
  tldr: t(
    "Lambda runs your code per event in Firecracker micro-VMs: one request per execution environment, 128 MB to 10,240 MB of memory (CPU scales with it), up to 30 minutes per invocation as of 2026. How you're invoked decides who retries: sync callers retry themselves, async invocations retry twice and then go to a destination or DLQ, and event source mappings poll queues and streams for you. Concurrency is the real capacity unit (1,000 per region by default, each function scales by 1,000 environments every 10 s). Cold starts are fought with SnapStart or provisioned concurrency, and you pay per request plus GB-seconds.",
    "Lambda מריצה את הקוד שלך לכל event בתוך micro-VMs של Firecracker: בקשה אחת לכל execution environment, זיכרון בין 128 MB ל-10,240 MB (וה-CPU גדל איתו), ועד 30 דקות ל-invocation נכון ל-2026. סוג ה-invocation קובע מי עושה retry: קורא סינכרוני מנסה שוב בעצמו, invocation אסינכרוני מנסה פעמיים ואז הולך ל-destination או ל-DLQ, ו-event source mappings מושכים בשבילך מ-queues ו-streams. Concurrency היא יחידת הקיבולת האמיתית (1,000 ל-region כברירת מחדל, וכל פונקציה גדלה ב-1,000 environments כל 10 שניות). נלחמים ב-cold starts עם SnapStart או provisioned concurrency, ומשלמים לפי בקשה ועוד GB-seconds."
  ),
  intro: { en: `<p>Users upload photos to S3, and a small Lambda function makes thumbnails. In development it took twenty minutes to write and worked the first time. A week after launch the list of complaints is longer than the function: some thumbnails never appeared, the first request every morning is slow, the database is out of connections, and someone from finance is asking about a line in the bill.</p>
<p>The code is probably fine. What went wrong is everything around it: who retries when the function fails, how many copies run at once, how a copy starts, and what exactly you pay for.</p>
<p>This lesson goes through those four. By the end you'll be able to say where a failed event went, calculate how much concurrency you need, choose a way to deal with cold starts, and estimate the bill before it arrives.</p>`,
    he: `<p>משתמשים מעלים תמונות ל-S3, ופונקציית Lambda קטנה מייצרת מהן thumbnails. בפיתוח לקח עשרים דקות לכתוב אותה, והיא עבדה בפעם הראשונה. שבוע אחרי ההשקה רשימת התלונות ארוכה יותר מהפונקציה: חלק מה-thumbnails לא הופיעו אף פעם, הבקשה הראשונה בכל בוקר איטית, ל-DB נגמרו החיבורים, ומישהו מהכספים שואל על שורה בחשבון.</p>
<p>הקוד כנראה בסדר. מה שהשתבש הוא כל מה שסביבו: מי מנסה שוב כשהפונקציה נכשלת, כמה עותקים רצים במקביל, איך עותק חדש עולה, ועל מה בדיוק משלמים.</p>
<p>השיעור עובר על ארבעת אלה. בסוף תוכל להגיד לאן הלך event שנכשל, לחשב כמה concurrency אתה צריך, לבחור דרך להתמודד עם cold starts, ולהעריך את החשבון לפני שהוא מגיע.</p>` },
  analogy: t(
    "Lambda is a hall of identical single-person phone booths that appear on demand. Each caller gets their own booth for the length of one call (one request per environment). If a booth was used a minute ago it's still warm and the caller starts talking immediately; a brand-new booth has to be assembled first (cold start). The hall manager caps how many booths can exist at once (concurrency) and how fast new ones can be built (scaling rate). You pay per call and per minute of booth time, scaled by booth size, and nothing when the hall is empty.",
    "Lambda זה אולם של תאי טלפון זהים לאדם אחד שמופיעים לפי דרישה. כל מתקשר מקבל תא משלו למשך שיחה אחת (בקשה אחת ל-environment). אם התא היה בשימוש לפני דקה הוא עדיין חם והמתקשר מתחיל לדבר מיד; תא חדש לגמרי צריך קודם להרכיב (cold start). מנהל האולם מגביל כמה תאים יכולים להתקיים בבת אחת (concurrency) וכמה מהר אפשר לבנות חדשים (scaling rate). משלמים לפי שיחה ולפי דקת תא, כפול גודל התא, ולא משלמים כלום כשהאולם ריק."
  ),
  sections: [
    {
      h: t("What Lambda is good at, and when to choose something else", "במה Lambda טובה, ומתי לבחור משהו אחר"),
      body: t(
`<p>Lambda runs your code when an event arrives, in an <strong>execution environment</strong>: a small isolated machine with your code loaded. The rule that explains almost everything later is this one: each environment handles <strong>one request at a time</strong>. While it's warm it is reused for the next request, and between requests it's frozen.</p>
<p>That makes Lambda a good fit for connecting events and for work that comes in bursts: S3 uploads, queue consumers, EventBridge targets, API backends with uneven traffic, scheduled jobs and stream processing. In the table, look for the row on the right that sounds like your system. If you find one, Lambda will cost you more than it saves:</p>
<table>
<tr><th>Pick Lambda when...</th><th>Pick something else when...</th></tr>
<tr><td>Traffic is bursty or idle most of the day</td><td>Steady high load 24/7: ECS/Fargate, EKS, or Lambda Managed Instances (see <strong>math-cost-arithmetic</strong> for the crossover)</td></tr>
<tr><td>The work is event-driven and finishes in seconds to minutes</td><td>Long-running connections (WebSockets held for hours, gRPC streams): containers</td></tr>
<tr><td>You want zero servers to patch and per-request billing</td><td>You need GPUs, more than 10 GB of memory or local state between requests: containers or Managed Instances</td></tr>
</table>
<p>The first row is about money, and <a href="#/lesson/math-cost-arithmetic">the cost arithmetic lesson</a> calculates where the lines cross. If you're still deciding between platforms, start with <a href="#/lesson/cloud-serverless">Serverless</a> and <a href="#/lesson/faas-vs-container-serverless">FaaS vs serverless containers</a>.</p>
<p>One note about names, because <strong>the Lambda family has grown by 2026</strong>. The docs now call the classic model <strong>Event Functions</strong>. Next to it there are <strong>Lambda Managed Instances</strong>, where your functions run on EC2 instances that Lambda manages in your account, with many concurrent requests per environment, at EC2 prices plus a management fee. There are <strong>durable functions</strong>, for long executions with many steps and checkpoints. And there are newer compute types for HTTP servers and micro-VMs. Unless we say otherwise, everything below is about Event Functions.</p>
<p>Now to the first complaint. Some thumbnails never appeared, so who was supposed to try again?</p>`,
`<p>Lambda מריצה את הקוד שלך כשמגיע event, בתוך <strong>execution environment</strong>: מכונה קטנה ומבודדת שהקוד שלך טעון בה. הכלל שמסביר כמעט את כל ההמשך הוא זה: כל environment מטפל ב<strong>בקשה אחת בכל פעם</strong>. כל עוד הוא חם, משתמשים בו שוב לבקשה הבאה, ובין הבקשות הוא מוקפא.</p>
<p>לכן Lambda מתאימה לחיבור בין events ולעבודה שמגיעה בגלים: העלאות ל-S3, consumers של queues, targets של EventBridge, API backends עם תעבורה לא אחידה, jobs מתוזמנים ועיבוד streams. חפש בעמודה השנייה של הטבלה שורה שנשמעת כמו המערכת שלך. אם מצאת, Lambda תעלה לך יותר ממה שהיא תחסוך:</p>
<table>
<tr><th>בוחרים Lambda כש...</th><th>בוחרים משהו אחר כש...</th></tr>
<tr><td>התעבורה קופצנית או שקטה רוב היום</td><td>עומס גבוה ויציב 24/7: ECS/Fargate, EKS או Lambda Managed Instances (נקודת החיתוך ב-<strong>math-cost-arithmetic</strong>)</td></tr>
<tr><td>העבודה מונעת על ידי events ומסתיימת בשניות עד דקות</td><td>חיבורים ארוכים (WebSockets פתוחים שעות, gRPC streams): קונטיינרים</td></tr>
<tr><td>רוצים אפס שרתים לעדכן וחיוב לפי בקשה</td><td>צריך GPUs, יותר מ-10 GB זיכרון או state מקומי בין בקשות: קונטיינרים או Managed Instances</td></tr>
</table>
<p>השורה הראשונה היא עניין של כסף, ו<a href="#/lesson/math-cost-arithmetic">שיעור חשבון העלויות</a> מחשב איפה הקווים נחתכים. אם אתה עוד מתלבט בין פלטפורמות, התחל מ<a href="#/lesson/cloud-serverless">השיעור על Serverless</a> ומ<a href="#/lesson/faas-vs-container-serverless">ההשוואה בין FaaS לקונטיינרים serverless</a>.</p>
<p>הערה אחת על שמות, כי <strong>המשפחה של Lambda גדלה עד 2026</strong>. התיעוד קורא היום למודל הקלאסי <strong>Event Functions</strong>. לידו יש <strong>Lambda Managed Instances</strong>: הפונקציות רצות על EC2 instances ש-Lambda מנהלת בתוך ה-account שלך, עם הרבה בקשות במקביל לכל environment, במחיר של EC2 ועוד דמי ניהול. יש <strong>durable functions</strong>, להרצות ארוכות עם הרבה שלבים ו-checkpoints. ויש סוגי compute חדשים לשרתי HTTP ול-micro-VMs. אלא אם נאמר אחרת, כל מה שבהמשך הוא על Event Functions.</p>
<p>ועכשיו לתלונה הראשונה. חלק מה-thumbnails לא הופיעו, אז מי היה אמור לנסות שוב?</p>`
      )
    },
    {
      h: t("Who retries when it fails? Three ways to be invoked, and the limits", "מי מנסה שוב כשזה נכשל? שלוש דרכי הפעלה, והמגבלות"),
      body: t(
`<p>The answer depends on how the function was invoked, and there are three ways. Find S3 in the middle column, and then read what happens to a failed event on the right:</p>
<table>
<tr><th>Invocation type</th><th>Who</th><th>Retries and failures</th></tr>
<tr><td><strong>Synchronous</strong> (<code>RequestResponse</code>)</td><td>API Gateway, ALB, function URLs, SDK <code>invoke</code>, Cognito</td><td>No Lambda retries; the caller gets the error (or a 429 on throttle) and decides</td></tr>
<tr><td><strong>Asynchronous</strong> (<code>Event</code>)</td><td>S3, SNS, EventBridge, SES, CLI with <code>--invocation-type Event</code></td><td>Lambda queues the event and retries function errors <strong>2 more times</strong> (1 min, then 2 min apart); throttles and 5xx are retried for up to <strong>6 hours</strong>. Then on-failure destination or DLQ, else dropped. Tune with <code>MaximumRetryAttempts</code> (0-2) and <code>MaximumEventAgeInSeconds</code></td></tr>
<tr><td><strong>Event source mapping</strong> (poller)</td><td>SQS, Kinesis, DynamoDB Streams, MSK/Kafka, MQ, DocumentDB</td><td>Lambda polls and sends batches. SQS: a failed batch returns to the queue (visibility timeout, then the queue's redrive DLQ). Streams: retried until success or record expiry, <strong>blocking the shard</strong> unless you set bisect, max retries, max record age and an on-failure destination</td></tr>
</table>
<p>So S3 invokes <strong>asynchronously</strong>. A function that throws an error runs three times in total, and then the event is dropped, unless you configured an on-failure destination or a DLQ. That is where our thumbnails went. With a synchronous call nobody retries for you, and with a poller it's the queue or the stream that decides.</p>
<p>The poller row hides an expensive trap. On a stream, one bad record is retried until it succeeds or expires, and everything behind it in the shard waits. On a queue the problem is milder: one bad message sends the whole batch of 10 back. Return <strong>partial batch failures</strong> (<code>ReportBatchItemFailures</code>) so that only the bad message runs again.</p>
<p>The second thing to know about the model is its limits. Read this table once now, and come back to it when you design something. Look especially at the timeout, because most of what you'll find online is out of date:</p>
<table>
<tr><th>Limit (Event Functions, as of 2026)</th><th>Value</th></tr>
<tr><td>Memory</td><td>128-10,240 MB in 1 MB steps; CPU is proportional (1,769 MB = 1 vCPU, about 6 vCPUs at the top)</td></tr>
<tr><td>Timeout</td><td>Default 3 s, max <strong>1,800 s (30 min)</strong>; it was 15 min for years, so older docs and blogs are wrong</td></tr>
<tr><td><code>/tmp</code></td><td>512 MB (free) up to 10,240 MB</td></tr>
<tr><td>Payload</td><td>6 MB request and 6 MB response (sync); 200 MB streamed response; 1 MB async</td></tr>
<tr><td>Package</td><td>.zip 50 MB upload, 250 MB unzipped incl. layers (5 layers max); container image 10 GB</td></tr>
<tr><td>Environment variables</td><td>4 KB total</td></tr>
<tr><td>Concurrency</td><td>1,000 per account per region by default (raisable to tens of thousands); new accounts start lower</td></tr>
<tr><td>Scaling rate</td><td>Per function: <strong>1,000 new execution environments every 10 seconds</strong>, refilled continuously</td></tr>
<tr><td>Code storage</td><td>300 GB per region for .zip and layers (every published version counts)</td></tr>
<tr><td>Network</td><td>625 Mbps per environment by default</td></tr>
</table>
<p>Two of these limits come back later in the lesson: CPU grows together with memory, so memory is also your speed setting, and concurrency is shared by the whole account in the region. First, let's see the function run.</p>`,
`<p>התשובה תלויה באיך הפעילו את הפונקציה, ויש שלוש דרכים. מצא את S3 בעמודה האמצעית, ואז קרא בעמודה האחרונה מה קורה ל-event שנכשל:</p>
<table>
<tr><th>סוג invocation</th><th>מי</th><th>Retries וכשלונות</th></tr>
<tr><td><strong>סינכרוני</strong> (<code>RequestResponse</code>)</td><td>API Gateway, ALB, function URLs, <code>invoke</code> מה-SDK, Cognito</td><td>אין retries של Lambda; הקורא מקבל את השגיאה (או 429 ב-throttle) ומחליט</td></tr>
<tr><td><strong>אסינכרוני</strong> (<code>Event</code>)</td><td>S3, SNS, EventBridge, SES, CLI עם <code>--invocation-type Event</code></td><td>Lambda מכניסה את ה-event לתור ומנסה שוב שגיאות של הפונקציה <strong>עוד 2 פעמים</strong> (אחרי דקה ואז אחרי 2 דקות); על throttles ושגיאות 5xx היא מנסה עד <strong>6 שעות</strong>. אחר כך on-failure destination או DLQ, ואחרת ה-event נזרק. מכווננים עם <code>MaximumRetryAttempts</code> (בין 0 ל-2) ו-<code>MaximumEventAgeInSeconds</code></td></tr>
<tr><td><strong>Event source mapping</strong> (poller)</td><td>SQS, Kinesis, DynamoDB Streams, MSK/Kafka, MQ, DocumentDB</td><td>Lambda מושכת ושולחת batches. ב-SQS batch שנכשל חוזר לתור (visibility timeout, ואז ה-DLQ של ה-redrive של התור). ב-streams מנסים שוב עד הצלחה או עד שהרשומה פגה, <strong>וה-shard נחסם</strong> אלא אם הגדרת bisect, מקסימום retries, גיל רשומה מקסימלי ו-on-failure destination</td></tr>
</table>
<p>כלומר S3 מפעיל את הפונקציה <strong>באופן אסינכרוני</strong>. פונקציה שזורקת שגיאה רצה שלוש פעמים בסך הכל, ואז ה-event נזרק, אלא אם הגדרת on-failure destination או DLQ. לשם הלכו ה-thumbnails שלנו. בקריאה סינכרונית אף אחד לא מנסה שוב בשבילך, ועם poller מי שמחליט הוא ה-queue או ה-stream.</p>
<p>בשורה של ה-poller מסתתרת מלכודת יקרה. ב-stream, רשומה רעה אחת נשלחת שוב עד שהיא מצליחה או פגה, וכל מה שאחריה באותו shard מחכה. ב-queue הבעיה קטנה יותר: הודעה רעה אחת מחזירה את כל ה-batch של 10. החזר <strong>partial batch failures</strong> (<code>ReportBatchItemFailures</code>), כדי שרק ההודעה הרעה תרוץ שוב.</p>
<p>הדבר השני שצריך להכיר במודל הוא המגבלות. קרא את הטבלה פעם אחת עכשיו, וחזור אליה כשאתה מתכנן משהו. שים לב במיוחד ל-timeout, כי רוב מה שתמצא ברשת עליו כבר לא נכון:</p>
<table>
<tr><th>מגבלה (Event Functions, נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>זיכרון</td><td>128 עד 10,240 MB בקפיצות של 1 MB; ה-CPU פרופורציונלי (1,769 MB = vCPU אחד, ובערך 6 vCPUs בקצה העליון)</td></tr>
<tr><td>Timeout</td><td>ברירת מחדל 3 שניות, מקסימום <strong>1,800 שניות (30 דקות)</strong>; במשך שנים זה היה 15 דקות, אז תיעוד ישן ובלוגים ישנים טועים</td></tr>
<tr><td><code>/tmp</code></td><td>512 MB (חינם) ועד 10,240 MB</td></tr>
<tr><td>Payload</td><td>6 MB לבקשה ו-6 MB לתשובה (סינכרוני); 200 MB בתשובה ב-streaming; 1 MB באסינכרוני</td></tr>
<tr><td>חבילה</td><td>.zip של 50 MB בהעלאה, 250 MB לא דחוס כולל layers (עד 5 layers); container image של 10 GB</td></tr>
<tr><td>משתני סביבה</td><td>4 KB בסך הכל</td></tr>
<tr><td>Concurrency</td><td>1,000 לכל account ו-region כברירת מחדל (אפשר להעלות לעשרות אלפים); accounts חדשים מתחילים נמוך יותר</td></tr>
<tr><td>קצב scaling</td><td>לכל פונקציה: <strong>1,000 execution environments חדשים כל 10 שניות</strong>, שמתמלאים באופן רציף</td></tr>
<tr><td>אחסון קוד</td><td>300 GB ל-region ל-.zip ו-layers (כל גרסה שפורסמה נספרת)</td></tr>
<tr><td>רשת</td><td>625 Mbps לכל environment כברירת מחדל</td></tr>
</table>
<p>שתיים מהמגבלות יחזרו בהמשך: ה-CPU גדל יחד עם הזיכרון, ולכן הזיכרון הוא גם הגדרת המהירות שלך, וה-concurrency משותף לכל ה-account באותו region. קודם נראה את הפונקציה רצה.</p>`
      )
    },
    {
      h: t("Hands-on: create it, read its REPORT line, connect a queue", "Hands-on: יוצרים, קוראים את שורת ה-REPORT ומחברים queue"),
      body: t(
`<p>Here is the thumbnail function from the command line. On the way, look for two things: the <code>REPORT</code> line that every invocation writes to its log, and the destination for failures that our first version didn't have.</p>
<pre>aws lambda create-function --function-name resize-image \\
  --runtime python3.13 --architectures arm64 --handler app.handler \\
  --zip-file fileb://build.zip --role arn:aws:iam::111122223333:role/resize-image-exec \\
  --memory-size 1024 --timeout 30 \\
  --environment 'Variables={BUCKET_OUT=acme-thumbs,POWERTOOLS_SERVICE_NAME=resize}'

aws lambda invoke --function-name resize-image --cli-binary-format raw-in-base64-out \\
  --payload '{"key":"in/a.jpg"}' out.json
# in the function's log group:
REPORT RequestId: 8f5c1d2e-... Duration: 182.41 ms Billed Duration: 596 ms
  Memory Size: 1024 MB Max Memory Used: 211 MB Init Duration: 412.77 ms

# Async: fewer retries, failures to a queue
aws lambda put-function-event-invoke-config --function-name resize-image \\
  --maximum-retry-attempts 1 --maximum-event-age-in-seconds 3600 \\
  --destination-config '{"OnFailure":{"Destination":"arn:aws:sqs:eu-west-1:111122223333:resize-failed"}}'

# SQS consumer with partial batch failures and a concurrency cap
aws lambda create-event-source-mapping --function-name resize-image \\
  --event-source-arn arn:aws:sqs:eu-west-1:111122223333:uploads \\
  --batch-size 10 --maximum-batching-window-in-seconds 5 \\
  --function-response-types ReportBatchItemFailures --scaling-config MaximumConcurrency=50

aws lambda put-function-concurrency --function-name resize-image --reserved-concurrent-executions 100
aws lambda publish-version --function-name resize-image
aws lambda create-alias --function-name resize-image --name live --function-version 7
aws lambda put-provisioned-concurrency-config --function-name resize-image \\
  --qualifier live --provisioned-concurrent-executions 20</pre>
<p>The <code>REPORT</code> line is your profiler. This run used 211 MB out of 1,024, so it's tempting to lower the memory. But if the function is limited by CPU, more memory can be <em>cheaper</em>, because it finishes faster. Try a few sizes and compare. Also notice that <code>Billed Duration</code> is much longer than <code>Duration</code>: since August 2025 the init phase is billed for on-demand functions too, and here it added 413 ms.</p>
<p>The rest of the script answers the complaints. One retry and a <code>resize-failed</code> queue mean that no event disappears quietly. The SQS consumer uses partial batch failures and never runs more than 50 copies. The last commands publish a version, point the alias <code>live</code> at it, and keep 20 environments ready.</p>
<p>The same function in Terraform adds two things to look at, a KMS key for the environment variables and a <code>vpc_config</code>:</p>
<pre>resource "aws_lambda_function" "resize" {
  function_name    = "resize-image"
  role             = aws_iam_role.resize_exec.arn
  runtime          = "python3.13"
  architectures    = ["arm64"]
  handler          = "app.handler"
  filename         = "build.zip"
  source_code_hash = filebase64sha256("build.zip")
  memory_size      = 1024
  timeout          = 30
  publish          = true
  kms_key_arn      = aws_kms_key.lambda_env.arn
  reserved_concurrent_executions = 100

  environment {
    variables = { BUCKET_OUT = "acme-thumbs" }
  }
  vpc_config {
    subnet_ids         = var.private_subnet_ids
    security_group_ids = [aws_security_group.resize.id]
  }
}

resource "aws_lambda_event_source_mapping" "uploads" {
  event_source_arn        = aws_sqs_queue.uploads.arn
  function_name           = aws_lambda_function.resize.arn
  batch_size              = 10
  function_response_types = ["ReportBatchItemFailures"]
  scaling_config {
    maximum_concurrency = 50
  }
}</pre>
<p>We'll get to both in the next section. The last sample is the handler itself, with the library Powertools for AWS Lambda, which provides structured logs and the partial batch response. Look at which code sits outside the handler:</p>
<pre>import boto3
from aws_lambda_powertools import Logger
from aws_lambda_powertools.utilities.batch import BatchProcessor, EventType, process_partial_response

logger = Logger()
processor = BatchProcessor(event_type=EventType.SQS)
s3 = boto3.client("s3")          # init code: runs once per execution environment

def record_handler(record):
    key = record.json_body["key"]
    logger.info("resizing", extra={"key": key})
    ...                           # raise here = only this message is retried

@logger.inject_lambda_context
def handler(event, context):
    return process_partial_response(event=event, record_handler=record_handler,
                                    processor=processor, context=context)</pre>
<p>The S3 client is created outside, in the init code, so it is created once per environment and reused by every request after that. Inside <code>record_handler</code>, raising an exception marks only this one message as failed. The function works. Who else can call it, and what can it reach?</p>`,
`<p>הנה פונקציית ה-thumbnails משורת הפקודה. בדרך חפש שני דברים: את שורת ה-<code>REPORT</code> שכל invocation כותב ללוג, ואת היעד לכשלונות, שלא היה בגרסה הראשונה שלנו.</p>
<pre>aws lambda create-function --function-name resize-image \\
  --runtime python3.13 --architectures arm64 --handler app.handler \\
  --zip-file fileb://build.zip --role arn:aws:iam::111122223333:role/resize-image-exec \\
  --memory-size 1024 --timeout 30 \\
  --environment 'Variables={BUCKET_OUT=acme-thumbs,POWERTOOLS_SERVICE_NAME=resize}'

aws lambda invoke --function-name resize-image --cli-binary-format raw-in-base64-out \\
  --payload '{"key":"in/a.jpg"}' out.json
# in the function's log group:
REPORT RequestId: 8f5c1d2e-... Duration: 182.41 ms Billed Duration: 596 ms
  Memory Size: 1024 MB Max Memory Used: 211 MB Init Duration: 412.77 ms

# Async: fewer retries, failures to a queue
aws lambda put-function-event-invoke-config --function-name resize-image \\
  --maximum-retry-attempts 1 --maximum-event-age-in-seconds 3600 \\
  --destination-config '{"OnFailure":{"Destination":"arn:aws:sqs:eu-west-1:111122223333:resize-failed"}}'

# SQS consumer with partial batch failures and a concurrency cap
aws lambda create-event-source-mapping --function-name resize-image \\
  --event-source-arn arn:aws:sqs:eu-west-1:111122223333:uploads \\
  --batch-size 10 --maximum-batching-window-in-seconds 5 \\
  --function-response-types ReportBatchItemFailures --scaling-config MaximumConcurrency=50

aws lambda put-function-concurrency --function-name resize-image --reserved-concurrent-executions 100
aws lambda publish-version --function-name resize-image
aws lambda create-alias --function-name resize-image --name live --function-version 7
aws lambda put-provisioned-concurrency-config --function-name resize-image \\
  --qualifier live --provisioned-concurrent-executions 20</pre>
<p>שורת ה-<code>REPORT</code> היא ה-profiler שלך. ההרצה הזאת השתמשה ב-211 MB מתוך 1,024, ולכן מפתה להוריד את הזיכרון. אבל אם מה שמגביל את הפונקציה הוא ה-CPU, יותר זיכרון יכול לצאת דווקא <em>זול יותר</em>, כי היא מסיימת מהר יותר. נסה כמה גדלים והשווה. שים לב גם ש-<code>Billed Duration</code> ארוך בהרבה מ-<code>Duration</code>: מאוגוסט 2025 גם שלב ה-init מחויב בפונקציות on-demand, וכאן הוא הוסיף 413 ms.</p>
<p>שאר הסקריפט עונה על התלונות. retry אחד ו-queue בשם <code>resize-failed</code> מבטיחים ששום event לא נעלם בשקט. ה-consumer של SQS משתמש ב-partial batch failures ואף פעם לא מריץ יותר מ-50 עותקים. הפקודות האחרונות מפרסמות version, מכוונות אליו את ה-alias בשם <code>live</code>, ומחזיקות 20 environments מוכנים.</p>
<p>אותה פונקציה ב-Terraform מוסיפה שני דברים שכדאי לראות: KMS key למשתני הסביבה, ו-<code>vpc_config</code>:</p>
<pre>resource "aws_lambda_function" "resize" {
  function_name    = "resize-image"
  role             = aws_iam_role.resize_exec.arn
  runtime          = "python3.13"
  architectures    = ["arm64"]
  handler          = "app.handler"
  filename         = "build.zip"
  source_code_hash = filebase64sha256("build.zip")
  memory_size      = 1024
  timeout          = 30
  publish          = true
  kms_key_arn      = aws_kms_key.lambda_env.arn
  reserved_concurrent_executions = 100

  environment {
    variables = { BUCKET_OUT = "acme-thumbs" }
  }
  vpc_config {
    subnet_ids         = var.private_subnet_ids
    security_group_ids = [aws_security_group.resize.id]
  }
}

resource "aws_lambda_event_source_mapping" "uploads" {
  event_source_arn        = aws_sqs_queue.uploads.arn
  function_name           = aws_lambda_function.resize.arn
  batch_size              = 10
  function_response_types = ["ReportBatchItemFailures"]
  scaling_config {
    maximum_concurrency = 50
  }
}</pre>
<p>לשניהם נגיע בחלק הבא. הדוגמה האחרונה היא ה-handler עצמו, עם הספרייה Powertools for AWS Lambda, שנותנת לוגים מובנים ואת התשובה החלקית ל-batch. הסתכל איזה קוד יושב מחוץ ל-handler:</p>
<pre>import boto3
from aws_lambda_powertools import Logger
from aws_lambda_powertools.utilities.batch import BatchProcessor, EventType, process_partial_response

logger = Logger()
processor = BatchProcessor(event_type=EventType.SQS)
s3 = boto3.client("s3")          # init code: runs once per execution environment

def record_handler(record):
    key = record.json_body["key"]
    logger.info("resizing", extra={"key": key})
    ...                           # raise here = only this message is retried

@logger.inject_lambda_context
def handler(event, context):
    return process_partial_response(event=event, record_handler=record_handler,
                                    processor=processor, context=context)</pre>
<p>ה-client של S3 נוצר בחוץ, בקוד ה-init, ולכן הוא נוצר פעם אחת לכל environment וכל הבקשות הבאות משתמשות בו. בתוך <code>record_handler</code>, זריקת exception מסמנת רק את ההודעה הזאת ככישלון. הפונקציה עובדת. מי עוד יכול לקרוא לה, ולאן היא יכולה להגיע?</p>`
      )
    },
    {
      h: t("Roles, VPC, secrets and loops", "roles, VPC, secrets ולולאות"),
      body: t(
`<p>A function has <strong>two policies that point in two directions</strong>. The <em>execution role</em> says what your code can do, such as read from S3 or write to DynamoDB. Give each function its own role with least privilege; <a href="#/lesson/cloud-aws-iam-deep">the IAM lesson</a> explains how the policies are evaluated. The <em>resource-based policy</em> says who may invoke the function. You add to it with <code>aws lambda add-permission</code>, limited by <code>SourceArn</code> and <code>SourceAccount</code>.</p>
<p>If you give the function a <strong>function URL</strong> with <code>AuthType NONE</code>, it's open to the whole internet. Use <code>AWS_IAM</code>, or put API Gateway or CloudFront with origin access control in front of it.</p>
<p><strong>The network</strong> is where most of the "it worked yesterday" stories come from. When you attach a function to a VPC, Lambda creates <strong>Hyperplane ENIs</strong> (network interfaces), one for each unique combination of subnet and security group. All the environments of functions with that combination share them, and they are created when you create or update the function, not on each invocation. That is why the old 10-second cold starts in a VPC are gone. The ENIs do count toward the VPC's ENI quota and take IP addresses from the subnet.</p>
<p>Inside the VPC the function has no public IP. To reach the internet it needs a NAT gateway. To reach AWS APIs, VPC endpoints are the cheap way, and the gateway endpoints for S3 and DynamoDB are free.</p>
<blockquote>⚠️ Production tip: a Lambda in a VPC that "suddenly can't reach Stripe" almost always lives in a subnet whose route table has no route to a NAT gateway. Check the route table of every subnet in <code>vpc_config</code>, not just one.</blockquote>
<p><strong>Environment variables</strong> are encrypted at rest, with the AWS managed key <code>aws/lambda</code> or with your own key through <code>KMSKeyArn</code>. But anyone with <code>lambda:GetFunctionConfiguration</code> sees them in plaintext, so secrets don't belong there. Read secrets during init from Secrets Manager or Parameter Store, and cache them. The <em>AWS Parameters and Secrets Lambda Extension</em> does the caching for you over a local HTTP port, and <a href="#/lesson/aws-kms-secrets-manager">the KMS and Secrets Manager lesson</a> shows the rest.</p>
<p>What if the function writes its thumbnail back to the bucket that triggers it? <strong>Recursive loop detection</strong> is on by default. When one chain of events invokes a function about 16 times through SQS, SNS, S3, EventBridge custom buses or Lambda itself, Lambda stops the next invocation, emits <code>RecursiveInvocationsDropped</code> and emails the account contacts. Loops through DynamoDB or other services are <em>not</em> detected. Turn it off only for recursion you intended, with <code>put-function-recursion-config --recursive-loop Allow</code>.</p>
<p>Two last protections for the deployment itself. <strong>Code signing</strong>, with Signer profiles, blocks code that wasn't signed. And <strong>runtime deprecation</strong> will at some point block updates on an old runtime and then the creation of new functions, so keep your runtimes current.</p>
<p>Now the function is safe. The complaints about slow mornings and the database are still open.</p>`,
`<p>לפונקציה יש <strong>שני policies, בשני כיוונים</strong>. ה-<em>execution role</em> קובע מה הקוד שלך יכול לעשות, למשל לקרוא מ-S3 או לכתוב ל-DynamoDB. תן לכל פונקציה role משלה, עם least privilege. <a href="#/lesson/cloud-aws-iam-deep">השיעור על IAM</a> מסביר איך AWS מחשבת את ה-policies. ה-<em>resource-based policy</em> קובע מי רשאי להפעיל את הפונקציה. מוסיפים לו עם <code>aws lambda add-permission</code>, ומגבילים עם <code>SourceArn</code> ו-<code>SourceAccount</code>.</p>
<p>אם נתת לפונקציה <strong>function URL</strong> עם <code>AuthType NONE</code>, היא פתוחה לכל האינטרנט. השתמש ב-<code>AWS_IAM</code>, או שים לפניה API Gateway או CloudFront עם origin access control.</p>
<p><strong>מהרשת</strong> מגיעים רוב הסיפורים בסגנון "אתמול זה עבד". כשמחברים פונקציה ל-VPC, המערכת של Lambda יוצרת <strong>Hyperplane ENIs</strong> (כרטיסי רשת וירטואליים), אחד לכל צירוף ייחודי של subnet ו-security group. כל ה-environments של פונקציות עם אותו צירוף חולקים אותם, והם נוצרים כשיוצרים או מעדכנים את הפונקציה, לא בכל invocation. לכן ה-cold starts הישנים של 10 שניות ב-VPC נעלמו. ה-ENIs כן נספרים ב-quota של ה-VPC ותופסים כתובות IP ב-subnet.</p>
<p>בתוך ה-VPC אין לפונקציה IP ציבורי. כדי להגיע לאינטרנט היא צריכה NAT gateway. כדי להגיע ל-APIs של AWS, הדרך הזולה היא VPC endpoints, וה-gateway endpoints של S3 ושל DynamoDB הם בחינם.</p>
<blockquote>⚠️ טיפ לפרודקשן: Lambda ב-VPC ש"פתאום לא מגיעה ל-Stripe" כמעט תמיד יושבת ב-subnet שאין ב-route table שלו route ל-NAT gateway. בדוק את ה-route table של כל subnet ב-<code>vpc_config</code>, לא רק של אחד.</blockquote>
<p><strong>משתני סביבה</strong> מוצפנים at rest, עם ה-AWS managed key בשם <code>aws/lambda</code> או עם key משלך דרך <code>KMSKeyArn</code>. אבל כל מי שיש לו <code>lambda:GetFunctionConfiguration</code> רואה אותם כטקסט גלוי, ולכן secrets לא שייכים לשם. קרא secrets בזמן ה-init מ-Secrets Manager או מ-Parameter Store, ושמור אותם ב-cache. ה-<em>AWS Parameters and Secrets Lambda Extension</em> עושה את ה-cache בשבילך דרך פורט HTTP מקומי, ואת כל השאר תמצא ב<a href="#/lesson/aws-kms-secrets-manager">שיעור על KMS ו-Secrets Manager</a>.</p>
<p>ומה אם הפונקציה כותבת את ה-thumbnail בחזרה לאותו bucket שמפעיל אותה? <strong>זיהוי לולאות רקורסיביות</strong> דלוק כברירת מחדל. כששרשרת אחת של events מפעילה פונקציה בערך 16 פעמים, דרך SQS, SNS, S3, custom buses של EventBridge או Lambda עצמה, ה-invocation הבא נעצר, נרשמת המטריקה <code>RecursiveInvocationsDropped</code> ונשלח מייל לאנשי הקשר של ה-account. לולאות דרך DynamoDB או שירותים אחרים <em>לא</em> מזוהות. בטל את הזיהוי רק לרקורסיה מכוונת, עם <code>put-function-recursion-config --recursive-loop Allow</code>.</p>
<p>ועוד שתי הגנות, על ה-deploy עצמו. <strong>Code signing</strong>, עם פרופילים של Signer, חוסם קוד שלא נחתם. ו-<strong>runtime deprecation</strong> יחסום בשלב מסוים עדכונים על runtime ישן, ואחר כך גם יצירה של פונקציות חדשות, אז שמור את ה-runtimes מעודכנים.</p>
<p>עכשיו הפונקציה מוגנת. התלונות על הבקרים האיטיים ועל ה-DB עדיין פתוחות.</p>`
      )
    },
    {
      h: t("Slow mornings, a tired database and the bill", "בקרים איטיים, DB עמוס והחשבון"),
      body: t(
`<p>All three start from one formula: <strong>concurrency = requests per second × average duration in seconds</strong>. At 2,000 requests per second and 250 ms each, you need 500 environments at the same moment. If every one of them opens a database connection, that is also 500 connections. When you reach the account limit, which all functions in the region share, or the scaling rate, callers get throttled with a 429.</p>
<p>You control the number from two directions. <strong>Reserved concurrency</strong> is free, and it both guarantees and caps a function's share. It protects a critical function from noisy neighbours, and it stops a consumer from opening 1,000 connections to the database. Setting it to 0 is the emergency off switch.</p>
<p><strong>Provisioned concurrency</strong> keeps N environments initialized on a version or an alias, and you pay for as long as they're allocated. It suits latency-sensitive endpoints with a predictable peak, like our mornings, and Application Auto Scaling can turn it on by schedule.</p>
<p>The slow first request is a <strong>cold start</strong>: a new environment has to load your code and run the init. Before paying for anything, make the init shorter. Use smaller packages, import lazily, move to arm64, create SDK clients once, and keep heavy frameworks out of the handler's path.</p>
<p>If that isn't enough, <strong>SnapStart</strong> takes a snapshot of the initialized micro-VM when you publish a version, and resumes from it instead of starting over. It supports <strong>Java 11+, Python 3.12+ and .NET 8+</strong>, but not Node.js or OS-only runtimes. It works only on published versions, and can't be combined with provisioned concurrency, EFS or <code>/tmp</code> above 512 MB. Java gets it for free, while Python and .NET pay for caching the snapshot and for each restore. Be careful with anything unique that is created during init, such as random seeds, IDs or credentials: every restored copy shares it, so create it again in a runtime hook.</p>
<p>How you package the code matters less than people expect. <strong>Layers</strong> (zip, 250 MB in total) share libraries between functions, but keeping their versions in order is a headache. <strong>Container images</strong> (10 GB) suit ML libraries and native dependencies, and they are cached so aggressively that their cold start isn't much slower.</p>
<p>Now the question from finance. In this table the line that usually decides the bill is duration, which is memory multiplied by time:</p>
<table>
<tr><th>Price (us-east-1, as of 2026)</th><th>Amount</th></tr>
<tr><td>Requests</td><td>$0.20 per million</td></tr>
<tr><td>Duration x86</td><td>$0.0000166667 per GB-second; <strong>arm64 (Graviton) about 20% less</strong> per GB-second and often faster</td></tr>
<tr><td>Free tier</td><td>1 million requests + 400,000 GB-seconds per month</td></tr>
<tr><td>Provisioned concurrency</td><td>$0.0000041667 per GB-second allocated + $0.0000097222 per GB-second of duration</td></tr>
<tr><td><code>/tmp</code> above 512 MB</td><td>$0.0000000309 per GB-second</td></tr>
<tr><td>Lambda Managed Instances</td><td>$0.20 per million requests + EC2 instance price + 15% management fee (Savings Plans apply to the EC2 part)</td></tr>
</table>
<p>An example: 30 million requests a month, with 1 GB and 200 ms each, are 6 million GB-seconds. That is about $100, plus $6 for the requests. If the same work arrived as a steady stream 24/7, containers or Managed Instances would win.</p>
<p>Three things cause the bills that surprise people: a recursive loop, a stream consumer that retries one bad record for days, and CloudWatch Logs ingestion that costs more than the function itself. For the last one, set log retention and a log level.</p>
<p><strong>Alert on these</strong>, and most of the complaints reach you before the users write them:</p>
<ul>
<li><code>Throttles</code>, and the ratio between <code>Errors</code> and <code>Invocations</code>.</li>
<li>p99 of <code>Duration</code> compared with the timeout.</li>
<li><code>ConcurrentExecutions</code> compared with the account limit.</li>
<li><code>IteratorAge</code> for streams.</li>
<li><code>AsyncEventAge</code>, <code>DeadLetterErrors</code> and failed deliveries to a destination.</li>
<li><code>RecursiveInvocationsDropped</code>.</li>
</ul>
<p>Before we go back to the thumbnails, one short stop for readers who come from another cloud.</p>`,
`<p>שלושתם מתחילים מנוסחה אחת: <strong>concurrency = בקשות בשנייה × משך ממוצע בשניות</strong>. ב-2,000 בקשות בשנייה, כל אחת 250 ms, צריך 500 environments באותו רגע. אם כל אחד מהם פותח חיבור ל-DB, אלה גם 500 חיבורים. כשמגיעים למגבלת ה-account, שמשותפת לכל הפונקציות ב-region, או לקצב ה-scaling, הקוראים מקבלים throttle עם 429.</p>
<p>אפשר לשלוט במספר הזה משני כיוונים. <strong>Reserved concurrency</strong> הוא בחינם, והוא גם מבטיח וגם מגביל את החלק של פונקציה. הוא מגן על פונקציה קריטית משכנים רועשים, ומונע מ-consumer לפתוח 1,000 חיבורים ל-DB. ערך 0 הוא מתג הכיבוי לשעת חירום.</p>
<p><strong>Provisioned concurrency</strong> מחזיק N environments מאותחלים על version או על alias, ומשלמים כל זמן שהם מוקצים. הוא מתאים ל-endpoints שרגישים ל-latency ויש להם שיא צפוי, כמו הבקרים שלנו, ו-Application Auto Scaling יכול להדליק אותו לפי לוח זמנים.</p>
<p>הבקשה הראשונה האיטית היא <strong>cold start</strong>: environment חדש צריך לטעון את הקוד שלך ולהריץ את ה-init. לפני שמשלמים על משהו, מקצרים את ה-init. חבילות קטנות יותר, imports עצלים, מעבר ל-arm64, SDK clients שנוצרים פעם אחת, ובלי frameworks כבדים במסלול של ה-handler.</p>
<p>אם זה לא מספיק, <strong>SnapStart</strong> לוקח snapshot של ה-micro-VM המאותחל כשאתה מפרסם version, וממשיך ממנו במקום להתחיל מאפס. הוא תומך ב-<strong>Java 11+</strong>, ב-<strong>Python 3.12+</strong> וב-<strong>.NET 8+</strong>, אבל לא ב-Node.js ולא ב-runtimes של OS בלבד. הוא עובד רק על versions שפורסמו, ואי אפשר לשלב אותו עם provisioned concurrency, עם EFS או עם <code>/tmp</code> מעל 512 MB. ב-Java הוא בחינם, וב-Python וב-.NET משלמים על שמירת ה-snapshot ב-cache ועל כל restore. היזהר מכל דבר ייחודי שנוצר ב-init, כמו random seeds, מזהים או credentials: כל העותקים המשוחזרים חולקים אותו, אז צור אותו מחדש ב-runtime hook.</p>
<p>צורת האריזה של הקוד חשובה פחות ממה שנהוג לחשוב. <strong>Layers</strong> (zip, עד 250 MB בסך הכל) משתפים ספריות בין פונקציות, אבל לשמור על סדר בגרסאות שלהם זה כאב ראש. <strong>Container images</strong> (עד 10 GB) מתאימים לספריות ML ולתלויות native, וה-cache שלהם כל כך אגרסיבי שה-cold start לא הרבה יותר איטי.</p>
<p>ועכשיו השאלה מהכספים. בטבלה הזאת, השורה שבדרך כלל קובעת את החשבון היא duration, כלומר זיכרון כפול זמן:</p>
<table>
<tr><th>מחיר (us-east-1, נכון ל-2026)</th><th>סכום</th></tr>
<tr><td>בקשות</td><td>$0.20 למיליון</td></tr>
<tr><td>Duration ב-x86</td><td>$0.0000166667 ל-GB-second; <strong>arm64 (Graviton) זול בכ-20%</strong> ל-GB-second ולעתים קרובות גם מהיר יותר</td></tr>
<tr><td>Free tier</td><td>מיליון בקשות ועוד 400,000 GB-seconds בחודש</td></tr>
<tr><td>Provisioned concurrency</td><td>$0.0000041667 ל-GB-second מוקצה ועוד $0.0000097222 ל-GB-second של duration</td></tr>
<tr><td><code>/tmp</code> מעל 512 MB</td><td>$0.0000000309 ל-GB-second</td></tr>
<tr><td>Lambda Managed Instances</td><td>$0.20 למיליון בקשות ועוד מחיר ה-EC2 instance ועוד 15% דמי ניהול (Savings Plans חלים על החלק של EC2)</td></tr>
</table>
<p>דוגמה: 30 מיליון בקשות בחודש, עם 1 GB ו-200 ms לכל אחת, הן 6 מיליון GB-seconds. זה בערך $100, ועוד $6 על הבקשות. אם אותה עבודה הייתה מגיעה כזרם יציב 24/7, קונטיינרים או Managed Instances היו מנצחים.</p>
<p>שלושה דברים גורמים לחשבונות שמפתיעים אנשים: לולאה רקורסיבית, consumer של stream שמנסה שוב רשומה רעה אחת במשך ימים, ו-ingestion של CloudWatch Logs שעולה יותר מהפונקציה עצמה. בשביל האחרון, הגדר log retention ו-log level.</p>
<p><strong>הגדר alerts על אלה</strong>, ורוב התלונות יגיעו אליך לפני שהמשתמשים יכתבו אותן:</p>
<ul>
<li><code>Throttles</code>, והיחס בין <code>Errors</code> ל-<code>Invocations</code>.</li>
<li>ה-p99 של <code>Duration</code> לעומת ה-timeout.</li>
<li><code>ConcurrentExecutions</code> לעומת מגבלת ה-account.</li>
<li><code>IteratorAge</code> ב-streams.</li>
<li><code>AsyncEventAge</code>, <code>DeadLetterErrors</code> וכשלונות מסירה ל-destination.</li>
<li><code>RecursiveInvocationsDropped</code>.</li>
</ul>
<p>לפני שנחזור ל-thumbnails, תחנה קצרה למי שמגיע מענן אחר.</p>`
      )
    },
    {
      h: t("The same function in Azure and GCP", "אותה פונקציה ב-Azure וב-GCP"),
      body: t(
`<p>Functions exist in every cloud, and the biggest difference is hidden in the first row: how many requests one instance handles at once.</p>
<table>
<tr><th>AWS Lambda</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Event Functions (1 request per environment)</td><td>Azure Functions, Flex Consumption plan</td><td>Cloud Run functions</td><td>Azure Flex and Cloud Run run many concurrent requests per instance, so fewer cold starts and DB connections per unit of load</td></tr>
<tr><td>Reserved / provisioned concurrency</td><td>Maximum instance count / always-ready instances</td><td><code>max-instances</code> / <code>min-instances</code></td><td>Same ideas, different names</td></tr>
<tr><td>Event source mappings (SQS, Kinesis...)</td><td>Triggers and bindings (Service Bus, Event Hubs...)</td><td>Eventarc triggers, Pub/Sub push</td><td>Azure bindings also write outputs declaratively</td></tr>
<tr><td>Lambda Managed Instances</td><td>Functions on App Service / Premium plans</td><td>Cloud Run with instance-based billing</td><td>Pay for capacity, not per invocation</td></tr>
<tr><td>Step Functions / durable functions</td><td>Durable Functions</td><td>Workflows</td><td>Azure Durable Functions are code-first orchestrations; Step Functions are state machines</td></tr>
</table>
<p>If you are <strong>moving from Azure Functions</strong>, plan for three changes. Bindings don't exist in Lambda, so an output binding becomes an explicit SDK call in your code. A Service Bus trigger becomes an SQS event source mapping with partial batch responses. And the concurrency settings in <code>host.json</code> become reserved concurrency, plus <code>MaximumConcurrency</code> on the mapping. Expect more environments for the same load, because each one handles a single request.</p>
<p>Now we can answer the complaints from the first week. The missing thumbnails were async events that failed three times with no destination configured. The slow mornings are cold starts, which you fix with a shorter init, SnapStart or scheduled provisioned concurrency. The database ran out of connections because concurrency had no cap. And the bill is memory × time, plus logs.</p>
<p>Remember two questions for every function you deploy: who retries when it fails, and how many copies can run at once? To go on, <a href="#/lesson/aws-sqs-sns">SQS and SNS</a> covers the queue in front of the function, and <a href="#/lesson/aws-eventbridge">EventBridge in Depth</a> covers the events that trigger it.</p>`,
`<p>פונקציות יש בכל ענן, וההבדל הגדול ביותר מסתתר בשורה הראשונה: בכמה בקשות מטפל instance אחד באותו זמן.</p>
<table>
<tr><th>AWS Lambda</th><th>Azure</th><th>GCP</th><th>ההבדל המרכזי</th></tr>
<tr><td>Event Functions (בקשה אחת ל-environment)</td><td>Azure Functions בתוכנית Flex Consumption</td><td>Cloud Run functions</td><td>ב-Azure Flex וב-Cloud Run כל instance מריץ הרבה בקשות במקביל, אז יש פחות cold starts ופחות חיבורי DB לכל יחידת עומס</td></tr>
<tr><td>Reserved ו-provisioned concurrency</td><td>Maximum instance count ו-always-ready instances</td><td><code>max-instances</code> ו-<code>min-instances</code></td><td>אותם רעיונות, שמות אחרים</td></tr>
<tr><td>Event source mappings (SQS, Kinesis ועוד)</td><td>Triggers ו-bindings (Service Bus, Event Hubs ועוד)</td><td>Eventarc triggers, Pub/Sub push</td><td>ב-Azure ה-bindings גם כותבים פלט בצורה הצהרתית</td></tr>
<tr><td>Lambda Managed Instances</td><td>Functions על App Service או Premium plans</td><td>Cloud Run עם instance-based billing</td><td>משלמים על קיבולת, לא לפי invocation</td></tr>
<tr><td>Step Functions ו-durable functions</td><td>Durable Functions</td><td>Workflows</td><td>Durable Functions של Azure הם orchestrations בקוד; Step Functions הם state machines</td></tr>
</table>
<p>אם אתה <strong>עובר מ-Azure Functions</strong>, תכנן שלושה שינויים. ב-Lambda אין bindings, ולכן output binding הופך לקריאת SDK מפורשת בקוד. trigger של Service Bus הופך ל-event source mapping של SQS עם partial batch responses. והגדרות ה-concurrency ב-<code>host.json</code> הופכות ל-reserved concurrency, ועוד <code>MaximumConcurrency</code> על ה-mapping. צפה ליותר environments לאותו עומס, כי כל אחד מטפל בבקשה אחת.</p>
<p>עכשיו אפשר לענות על התלונות מהשבוע הראשון. ה-thumbnails החסרים היו events אסינכרוניים שנכשלו שלוש פעמים, בלי destination מוגדר. הבקרים האיטיים הם cold starts, ומטפלים בהם עם init קצר יותר, SnapStart או provisioned concurrency מתוזמן. ל-DB נגמרו החיבורים כי ל-concurrency לא הייתה תקרה. והחשבון הוא זיכרון × זמן, ועוד לוגים.</p>
<p>זכור שתי שאלות לכל פונקציה שאתה מעלה: מי מנסה שוב כשהיא נכשלת, וכמה עותקים יכולים לרוץ במקביל? להמשך, השיעור על <a href="#/lesson/aws-sqs-sns">SQS ו-SNS</a> עוסק ב-queue שלפני הפונקציה, והשיעור על <a href="#/lesson/aws-eventbridge">EventBridge לעומק</a> עוסק ב-events שמפעילים אותה.</p>`
      )
    }
  ],
  diagram: "sync:   API GW / ALB / URL --invoke--> [env] -> response (caller retries)\nasync:  S3 / SNS / EventBridge --> Lambda internal queue --(retry x2, <=6h)--> [env]\n                                                     \\--fail--> on-failure destination / DLQ\npoller: SQS / Kinesis / DynamoDB Streams <--poll-- event source mapping --batch--> [env]\n\ncold start: micro-VM -> fetch code -> runtime init -> your init -> handler\nSnapStart:  publish -> init once -> snapshot -> restore on scale-out",
  handsOn: [
    { cmd: "aws lambda get-account-settings --query 'AccountLimit'", what: t("See your concurrency limit and unreserved concurrency in this region.", "רואים את מגבלת ה-concurrency ואת ה-concurrency שלא שוריין ב-region הזה.") },
    { cmd: "aws lambda get-function-configuration --function-name resize-image --query '{mem:MemorySize,timeout:Timeout,arch:Architectures,snap:SnapStart,vpc:VpcConfig.SubnetIds}'", what: t("One-line health check of a function's key settings.", "בדיקה בשורה אחת של ההגדרות המרכזיות של פונקציה.") },
    { cmd: "aws logs tail /aws/lambda/resize-image --since 15m --filter-pattern REPORT", what: t("See duration, billed duration, memory used and init duration per invocation.", "רואים duration, billed duration, זיכרון בשימוש ו-init duration לכל invocation.") },
    { cmd: "aws lambda list-event-source-mappings --function-name resize-image", what: t("Check batch size, state, FunctionResponseTypes and MaximumConcurrency of each mapping.", "בודקים batch size, state, FunctionResponseTypes ו-MaximumConcurrency של כל mapping.") },
    { cmd: "aws lambda put-function-concurrency --function-name resize-image --reserved-concurrent-executions 0", what: t("Emergency stop: throttles every invocation of the function (e.g. during a recursive loop).", "עצירת חירום: עושה throttle לכל ה-invocations של הפונקציה (למשל בזמן לולאה רקורסיבית).") }
  ],
  mnemonic: t(
    "S-A-P: Sync = caller retries, Async = Lambda retries twice then DLQ, Poller = the queue or stream decides. And C = RPS x seconds.",
    "S-A-P: Sync = הקורא מנסה שוב, Async = Lambda מנסה פעמיים ואז DLQ, Poller = ה-queue או ה-stream מחליטים. ו-C = RPS כפול שניות."
  ),
  pitfalls: [
    t("SQS visibility timeout shorter than the function timeout: messages reappear while still being processed and run twice. AWS recommends a visibility timeout of at least 6x the function timeout.", "visibility timeout של SQS קצר מה-timeout של הפונקציה: הודעות חוזרות לתור כשהן עדיין בעיבוד ורצות פעמיים. AWS ממליצים על visibility timeout של לפחות פי 6 מה-timeout של הפונקציה."),
    t("Opening a new DB connection per invocation with 500 concurrent environments: 500 connections, database falls over. Create clients at init, use RDS Proxy, and cap with reserved concurrency or MaximumConcurrency.", "לפתוח חיבור DB חדש בכל invocation עם 500 environments במקביל: 500 חיבורים, ה-database נופל. יוצרים clients ב-init, משתמשים ב-RDS Proxy, ומגבילים עם reserved concurrency או MaximumConcurrency."),
    t("A Kinesis or DynamoDB Streams consumer without bisect, max retries or max record age: one bad record blocks the shard until it expires, and IteratorAge climbs for hours.", "consumer של Kinesis או DynamoDB Streams בלי bisect, בלי מקסימום retries ובלי גיל רשומה מקסימלי: רשומה רעה אחת חוסמת את ה-shard עד שהיא פגה, ו-IteratorAge מטפס במשך שעות."),
    t("Secrets in environment variables: they show in plaintext to anyone with read access to the function config and leak into IaC state. Fetch them from Secrets Manager at init and cache.", "secrets במשתני סביבה: הם מוצגים כטקסט גלוי לכל מי שיכול לקרוא את ה-config של הפונקציה, ודולפים ל-state של ה-IaC. מושכים אותם מ-Secrets Manager ב-init ושומרים ב-cache.")
  ],
  interview: [
    { q: t("Your API's p99 jumps to 3 s every morning at 9:00. What do you check and what do you change?", "ה-p99 של ה-API שלך קופץ ל-3 שניות כל בוקר ב-9:00. מה בודקים ומה משנים?"),
      a: t("Look at Init Duration in REPORT lines and ConcurrentExecutions: a morning ramp creates hundreds of new environments, each paying a cold start. If the runtime supports it, enable SnapStart on a published version behind an alias; otherwise add provisioned concurrency scheduled for 08:45-10:00 with Application Auto Scaling. Also cut init work: lazy imports, smaller package, arm64. Check you're not hitting the scaling rate or account limit (Throttles).", "מסתכלים על Init Duration בשורות REPORT ועל ConcurrentExecutions: עלייה בבוקר יוצרת מאות environments חדשים, וכל אחד משלם cold start. אם ה-runtime תומך, מפעילים SnapStart על version שפורסם מאחורי alias; אחרת מוסיפים provisioned concurrency מתוזמן ל-08:45 עד 10:00 עם Application Auto Scaling. בנוסף מקצצים בעבודת ה-init: imports עצלים, חבילה קטנה יותר, arm64. ובודקים שלא נתקעים בקצב ה-scaling או במגבלת ה-account (Throttles).") },
    { q: t("An S3-triggered Lambda failed for 2 hours. Which events were lost?", "Lambda שמופעלת מ-S3 נכשלה במשך שעתיים. אילו events אבדו?"),
      a: t("S3 invokes asynchronously. Function errors were retried twice (about 3 minutes total) and then dropped unless an on-failure destination or DLQ existed; throttled events were retried for up to 6 hours, so those likely survived. Without a destination, reconcile by listing the bucket for objects created in the window and re-invoking. Going forward: on-failure destination to SQS, alarm on it, and idempotent processing so re-runs are safe.", "S3 מפעיל באופן אסינכרוני. שגיאות של הפונקציה נוסו שוב פעמיים (בערך 3 דקות בסך הכל) ואז נזרקו, אלא אם היה on-failure destination או DLQ; events שקיבלו throttle נוסו שוב עד 6 שעות, אז הם כנראה שרדו. בלי destination, עושים התאמה: מריצים list על ה-bucket לאובייקטים שנוצרו בחלון ומפעילים מחדש. מכאן והלאה: on-failure destination ל-SQS, alarm עליו, ועיבוד idempotent כדי שהרצה חוזרת תהיה בטוחה.") }
  ],
  quiz: [
    { q: t("A function averages 400 ms and must handle 3,000 requests per second. How much concurrency does it need?", "פונקציה רצה בממוצע 400 ms וצריכה לטפל ב-3,000 בקשות בשנייה. כמה concurrency היא צריכה?"),
      options: [t("300", "300"), t("1,200", "1,200"), t("3,000", "3,000"), t("7,500", "7,500")],
      answer: 1, explain: t("Concurrency = RPS x duration = 3,000 x 0.4 = 1,200, above the default 1,000 account limit, so request an increase first.", "Concurrency = RPS כפול duration = 3,000 כפול 0.4 = 1,200, מעל מגבלת ברירת המחדל של 1,000 ל-account, אז קודם מבקשים הגדלה.") },
    { q: t("Which statement about SnapStart is true as of 2026?", "איזו טענה על SnapStart נכונה נכון ל-2026?"),
      options: [t("It works on $LATEST and with provisioned concurrency", "הוא עובד על $LATEST ועם provisioned concurrency"), t("It supports every runtime including Node.js", "הוא תומך בכל runtime כולל Node.js"), t("It supports Java 11+, Python 3.12+ and .NET 8+ on published versions", "הוא תומך ב-Java 11+, Python 3.12+ ו-.NET 8+ על versions שפורסמו"), t("It is free for every runtime", "הוא בחינם לכל runtime")],
      answer: 2, explain: t("SnapStart needs published versions, can't be combined with provisioned concurrency, excludes Node.js, and charges cache + restore for Python and .NET.", "SnapStart דורש versions שפורסמו, לא משתלב עם provisioned concurrency, לא תומך ב-Node.js, ומחייב על cache ועל restore ב-Python וב-.NET.") },
    { q: t("An async invocation fails with a code error. With default settings, how many times does Lambda run it in total?", "invocation אסינכרוני נכשל עם שגיאה בקוד. עם הגדרות ברירת המחדל, כמה פעמים בסך הכל Lambda מריצה אותו?"),
      options: [t("1", "1"), t("2", "2"), t("3", "3"), t("Until the 6-hour max event age", "עד שה-max event age של 6 שעות נגמר")],
      answer: 2, explain: t("One attempt plus 2 retries (1 minute, then 2 minutes apart). The 6-hour window applies to throttles and system errors.", "ניסיון אחד ועוד 2 retries (אחרי דקה ואז אחרי 2 דקות). חלון 6 השעות חל על throttles ושגיאות מערכת.") },
    { q: t("A function writes to the SQS queue that triggers it. What happens by default?", "פונקציה כותבת ל-SQS queue שמפעיל אותה. מה קורה כברירת מחדל?"),
      options: [t("Lambda stops the chain after about 16 invocations and emits RecursiveInvocationsDropped", "Lambda עוצרת את השרשרת אחרי בערך 16 invocations ומפיקה RecursiveInvocationsDropped"), t("It loops forever until the account concurrency is exhausted", "היא רצה בלולאה לנצח עד שה-concurrency של ה-account נגמר"), t("SQS rejects the message", "SQS דוחה את ההודעה"), t("The deployment fails validation", "ה-deploy נכשל בבדיקה")],
      answer: 0, explain: t("Recursive loop detection covers SQS, SNS, S3 and EventBridge custom buses, and is on by default. Loops through other services, like DynamoDB, aren't caught.", "זיהוי לולאות רקורסיביות מכסה SQS, SNS, S3 ו-custom buses של EventBridge, ודלוק כברירת מחדל. לולאות דרך שירותים אחרים, כמו DynamoDB, לא נתפסות.") }
  ],
  related: ["cloud-serverless", "faas-vs-container-serverless", "math-cost-arithmetic", "aws-eventbridge", "aws-sqs-sns", "aws-kms-secrets-manager", "cloud-aws-iam-deep", "azure-functions-app-service", "gcp-cloud-run"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "aws-kms-secrets-manager",
  track: "aws",
  order: 15,
  icon: "🗝️",
  level: 3,
  minutes: 19,
  title: t("AWS KMS, Secrets Manager and Parameter Store in Depth", "AWS KMS, Secrets Manager ו-Parameter Store לעומק"),
  tldr: t(
    "KMS holds keys you never see and does crypto on your behalf: envelope encryption with data keys, access decided by the key policy first, then IAM and grants. It costs $1 per key per month plus requests, and its request quota is shared by everything in the account and region. Secrets Manager stores secrets ($0.40 each per month) with rotation by Lambda or managed rotation, cross-account sharing via resource policy plus a customer managed key, and client-side caching. Parameter Store is free for standard parameters (4 KB, 40 TPS by default) and is enough for config and simple SecureStrings that don't need rotation.",
    "KMS מחזיק keys שאתה אף פעם לא רואה ועושה את הקריפטו בשבילך: envelope encryption עם data keys, וההרשאה נקבעת קודם על ידי ה-key policy ורק אחר כך IAM ו-grants. זה עולה $1 ל-key לחודש ועוד בקשות, וה-quota של הבקשות משותף לכל מה שרץ ב-account וב-region. Secrets Manager שומר secrets ($0.40 לכל אחד בחודש) עם rotation דרך Lambda או managed rotation, שיתוף בין accounts דרך resource policy ו-customer managed key, ו-cache בצד הלקוח. Parameter Store בחינם ל-parameters רגילים (4 KB, 40 TPS כברירת מחדל), ומספיק ל-config ול-SecureStrings פשוטים שלא צריכים rotation."
  ),
  intro: { en: `<p>You inherit an AWS account. The database password sits in an environment variable and hasn't changed in two years. Three hundred feature flags are stored in Secrets Manager, and someone asks why that line costs $120 a month. A teammate wants to "clean up" the policy of a KMS key, and nobody is sure what would happen if they got it wrong.</p>
<p>Three services meet in this story: KMS, Secrets Manager and Parameter Store. People mix them up because all three have something to do with secrets, but each one does a different job.</p>
<p>By the end of this lesson you'll know which one to use for what. You'll understand how a key you never see can encrypt a terabyte, how to rotate a password without downtime, and how to edit a key policy without locking yourself out.</p>`,
    he: `<p>קיבלת בירושה account ב-AWS. הסיסמה של ה-DB יושבת במשתנה סביבה ולא השתנתה כבר שנתיים. שלוש מאות feature flags שמורים ב-Secrets Manager, ומישהו שואל למה השורה הזאת עולה $120 בחודש. חבר לצוות רוצה "לנקות" את ה-policy של KMS key, ואף אחד לא בטוח מה יקרה אם תהיה בו טעות.</p>
<p>שלושה שירותים נפגשים בסיפור הזה: KMS, Secrets Manager ו-Parameter Store. מתבלבלים ביניהם כי לשלושתם יש קשר לסודות, אבל כל אחד עושה עבודה אחרת.</p>
<p>בסוף השיעור תדע במה להשתמש ולאיזה צורך. תבין איך key שאתה אף פעם לא רואה מצפין טרה-בייט, איך להחליף סיסמה בלי downtime, ואיך לערוך key policy בלי לנעול את עצמך בחוץ.</p>` },
  analogy: t(
    "KMS is a bank vault with a clerk: your master keys never leave the vault; you hand the clerk a small locked box (a data key) to open or seal, and the vault's rulebook on the door (key policy) decides who may ask, before any company badge (IAM) counts. Secrets Manager is the safe-deposit box service that also changes the lock combination on schedule and tells the people who need it. Parameter Store is the office noticeboard with a few locked drawers: perfect for settings, fine for a password or two, but nobody comes round to change the locks.",
    "KMS הוא כספת בנק עם פקיד: ה-master keys שלך אף פעם לא יוצאים מהכספת; אתה נותן לפקיד קופסה קטנה נעולה (data key) לפתוח או לנעול, וספר החוקים שתלוי על דלת הכספת (key policy) קובע מי רשאי לבקש, עוד לפני שתג העובד של החברה (IAM) נחשב. Secrets Manager הוא שירות הכספות האישיות שגם מחליף את הקוד של המנעול לפי לוח זמנים ומעדכן את מי שצריך. Parameter Store הוא לוח המודעות של המשרד עם כמה מגירות נעולות: מושלם להגדרות, בסדר לסיסמה או שתיים, אבל אף אחד לא עובר להחליף מנעולים."
  ),
  sections: [
    {
      h: t("Three services, three different jobs", "שלושה שירותים, שלוש עבודות שונות"),
      body: t(
`<p>Here is the short version: <em>KMS protects data, Secrets Manager protects credentials that change, and Parameter Store holds configuration.</em> Both Secrets Manager and the SecureString type of Parameter Store use KMS underneath, which is one reason they look so similar.</p>
<p>Look for each item of our inherited account in the first column of this table. The last column is the interesting one, because it says what goes wrong with the other choice:</p>
<table>
<tr><th>Need</th><th>Use</th><th>Why not the others</th></tr>
<tr><td>Encrypt data at rest in S3, EBS, RDS, DynamoDB with keys you control and audit</td><td><strong>KMS</strong> (customer managed key)</td><td>Secrets Manager and Parameter Store store values; they don't encrypt your data</td></tr>
<tr><td>Database passwords, API keys, OAuth client secrets that must rotate or be shared across accounts</td><td><strong>Secrets Manager</strong></td><td>Parameter Store has no rotation and no resource policies</td></tr>
<tr><td>Feature flags, endpoints, config trees per environment, a few static secrets</td><td><strong>Parameter Store</strong> (String, StringList, SecureString)</td><td>Secrets Manager costs $0.40 per secret per month; 300 config values = $120/month for nothing</td></tr>
<tr><td>Sign JWTs, documents or code with a key that never leaves the HSM</td><td><strong>KMS asymmetric key</strong> (RSA, ECC, ML-DSA)</td><td>A private key in a secret can be read and copied</td></tr>
</table>
<p>So the password belongs in Secrets Manager, and the three hundred flags in Parameter Store, where they cost nothing. The general principles, such as no secrets in Git and short-lived credentials, are in <a href="#/lesson/cloud-secrets-management">Secrets Management</a>, and the crypto basics are in <a href="#/lesson/crypto-encryption-practice">Encryption in Practice</a>.</p>
<p>We'll start from the bottom, with the service that the other two depend on.</p>`,
`<p>הנה הגרסה הקצרה: <em>KMS מגן על מידע, Secrets Manager מגן על credentials שמשתנים, ו-Parameter Store מחזיק configuration.</em> גם Secrets Manager וגם הסוג SecureString של Parameter Store משתמשים ב-KMS מתחת, וזאת אחת הסיבות שהם נראים כל כך דומים.</p>
<p>חפש בעמודה הראשונה של הטבלה כל פריט מה-account שקיבלת. העמודה המעניינת היא האחרונה, כי היא אומרת מה משתבש בבחירה האחרת:</p>
<table>
<tr><th>צורך</th><th>משתמשים ב-</th><th>למה לא באחרים</th></tr>
<tr><td>להצפין מידע at rest ב-S3, EBS, RDS, DynamoDB עם keys שאתה שולט בהם ועושה להם audit</td><td><strong>KMS</strong> (customer managed key)</td><td>Secrets Manager ו-Parameter Store שומרים ערכים; הם לא מצפינים את המידע שלך</td></tr>
<tr><td>סיסמאות DB, API keys, OAuth client secrets שצריכים rotation או שיתוף בין accounts</td><td><strong>Secrets Manager</strong></td><td>ב-Parameter Store אין rotation ואין resource policies</td></tr>
<tr><td>Feature flags, endpoints, עצי config לכל סביבה, כמה secrets סטטיים</td><td><strong>Parameter Store</strong> (String, StringList, SecureString)</td><td>Secrets Manager עולה $0.40 ל-secret לחודש; 300 ערכי config = $120 בחודש על כלום</td></tr>
<tr><td>לחתום JWTs, מסמכים או קוד עם key שאף פעם לא יוצא מה-HSM</td><td><strong>KMS asymmetric key</strong> (RSA, ECC, ML-DSA)</td><td>private key שיושב ב-secret אפשר לקרוא ולהעתיק</td></tr>
</table>
<p>כלומר הסיסמה שייכת ל-Secrets Manager, ושלוש מאות ה-flags ל-Parameter Store, ושם הם לא עולים כלום. את העקרונות הכלליים, כמו בלי secrets ב-Git ו-credentials קצרי חיים, תמצא בשיעור <a href="#/lesson/cloud-secrets-management">ניהול Secrets</a>, ואת יסודות הקריפטו בשיעור <a href="#/lesson/crypto-encryption-practice">הצפנה בפרקטיקה</a>.</p>
<p>נתחיל מלמטה, מהשירות ששני האחרים נשענים עליו.</p>`
      )
    },
    {
      h: t("KMS: how a key you never see encrypts a terabyte", "KMS: איך key שאתה אף פעם לא רואה מצפין טרה-בייט"),
      body: t(
`<p>A KMS key never leaves the hardware it lives in (an HSM, a hardware security module). You can't download it, only ask KMS to use it. But <code>Encrypt</code> accepts at most 4 KB of data, so how do you encrypt a large file?</p>
<p>The answer is <strong>envelope encryption</strong>. You call <code>GenerateDataKey</code> and get the same new data key twice: once in plaintext, and once encrypted under the KMS key. You encrypt the file locally with the plaintext copy, throw that copy away, and store the encrypted copy next to the file. To read the file later, you send only that small wrapped key to <code>Decrypt</code>. S3, EBS and DynamoDB do exactly this for you, and <a href="#/lesson/s3-deep">S3 Bucket Keys</a> reduce the number of calls further.</p>
<p>You can bind extra information to the encryption, called an <strong>encryption context</strong>: pairs that are not secret, such as <code>tenant=t-42</code>. If the pairs don't match, the decrypt fails. They also show up in CloudTrail, and a key policy can require them. That gives you a separation between tenants for free.</p>
<p>Next question: whose key is it? There are three kinds.</p>
<ul>
<li><em>AWS owned</em> keys are used by services internally. You don't see them, they are free, and they don't count toward your quotas.</li>
<li><em>AWS managed</em> keys (<code>aws/s3</code>, <code>aws/ebs</code> and so on) are created in your account per service. AWS rotates them every year and there is no storage fee, but you can't change their policy or share them with another account.</li>
<li><em>Customer managed</em> keys are yours. You create them, and you own the policy, the rotation, the deletion and the sharing.</li>
</ul>
<p>When you create a key you also choose its <strong>spec</strong>. The default, <code>SYMMETRIC_DEFAULT</code>, is AES-256-GCM and it's what AWS services use. For other jobs there are asymmetric RSA and ECC keys (encryption, signatures, key agreement), the post-quantum ML-DSA for signatures and ML-KEM for key encapsulation, and HMAC keys for MACs.</p>
<p>Now the part that surprises people who know IAM: <strong>the key policy comes first</strong>. Unlike most resources, a KMS key doesn't trust its own account by default. IAM policies have an effect only if the key policy contains the statement that allows <code>arn:aws:iam::ACCOUNT:root</code>. Services also use <strong>grants</strong>, which are narrow, temporary delegations, for example when EBS attaches a volume.</p>
<p>Three operations complete the life of a key:</p>
<ul>
<li><strong>Rotation</strong> is automatic for symmetric keys whose material KMS generated: every 365 days by default, or any period between 90 and 2,560 days, and on demand whenever you want. The old material is kept, so old ciphertext still decrypts. Asymmetric keys, HMAC keys and keys in a custom key store are rotated by hand: create a new key and move the alias.</li>
<li><strong>Multi-Region keys</strong> are a primary and replicas that share the key material and key ID, so data encrypted in eu-west-1 decrypts in eu-central-1 without a call between regions. Use them for DR and global tables. Each replica is billed as a key.</li>
<li><strong>Deletion</strong> has a waiting period of 7-30 days, because everything encrypted under a deleted key is lost forever. Disable the key first and watch CloudTrail for failures.</li>
</ul>
<p>Finally, the numbers. In this table look at how much the first row changes between regions:</p>
<table>
<tr><th>KMS (as of 2026)</th><th>Value</th></tr>
<tr><td>Symmetric crypto requests (shared per account per region)</td><td>100,000/s in us-east-1, us-west-2, eu-west-1; 20,000/s in some large regions; 10,000/s elsewhere</td></tr>
<tr><td>RSA / ECC / ML-DSA crypto requests</td><td>1,000/s each (shared per key type)</td></tr>
<tr><td>Price per customer managed key</td><td>$1/month; +$1/month for each of the first two rotations, later rotations free</td></tr>
<tr><td>Requests</td><td>$0.03 per 10,000 symmetric; asymmetric costs more; 20,000 free requests/month</td></tr>
</table>
<p>That first quota also counts requests that AWS services make <em>on your behalf</em>. Every S3 GET of an object with SSE-KMS and no Bucket Keys is a <code>Decrypt</code>. When another account uses your key, the request counts toward the <em>caller's</em> quota. With the keys in place, we can put a password on top of them.</p>`,
`<p>KMS key אף פעם לא יוצא מהחומרה שהוא חי בה (HSM, מודול אבטחה בחומרה). אי אפשר להוריד אותו, רק לבקש מ-KMS להשתמש בו. אבל <code>Encrypt</code> מקבל לכל היותר 4 KB של מידע, אז איך מצפינים קובץ גדול?</p>
<p>התשובה היא <strong>envelope encryption</strong>. אתה קורא ל-<code>GenerateDataKey</code> ומקבל את אותו data key חדש פעמיים: פעם אחת גלוי, ופעם אחת מוצפן תחת ה-KMS key. אתה מצפין את הקובץ מקומית עם העותק הגלוי, זורק את העותק הזה, ושומר את העותק המוצפן ליד הקובץ. כשתרצה לקרוא את הקובץ, תשלח ל-<code>Decrypt</code> רק את ה-key הקטן העטוף. S3, EBS ו-DynamoDB עושים בדיוק את זה בשבילך, ו-<a href="#/lesson/s3-deep">Bucket Keys של S3</a> מורידים עוד יותר את מספר הקריאות.</p>
<p>אפשר לקשור להצפנה מידע נוסף, שנקרא <strong>encryption context</strong>: זוגות לא סודיים כמו <code>tenant=t-42</code>. אם הזוגות לא תואמים, הפענוח נכשל. הם גם מופיעים ב-CloudTrail, ו-key policy יכול לדרוש אותם. כך מקבלים הפרדה בין tenants בחינם.</p>
<p>השאלה הבאה: של מי ה-key? יש שלושה סוגים.</p>
<ul>
<li>keys מסוג <em>AWS owned</em> משמשים שירותים פנימית. אתה לא רואה אותם, הם בחינם, והם לא נספרים ב-quotas שלך.</li>
<li>keys מסוג <em>AWS managed</em> (<code>aws/s3</code>, <code>aws/ebs</code> ועוד) נוצרים ב-account שלך לכל שירות. AWS מחליפים אותם כל שנה ואין דמי אחסון, אבל אי אפשר לשנות להם את ה-policy או לשתף אותם עם account אחר.</li>
<li>keys מסוג <em>customer managed</em> הם שלך. אתה יוצר אותם, ושלך ה-policy, ה-rotation, המחיקה והשיתוף.</li>
</ul>
<p>כשיוצרים key בוחרים גם <strong>spec</strong>. ברירת המחדל, <code>SYMMETRIC_DEFAULT</code>, היא AES-256-GCM, ובה משתמשים שירותי AWS. לעבודות אחרות יש keys אסימטריים מסוג RSA ו-ECC (הצפנה, חתימות ו-key agreement), את ML-DSA הפוסט-קוונטי לחתימות ואת ML-KEM ל-key encapsulation, ו-HMAC keys ל-MACs.</p>
<p>ועכשיו החלק שמפתיע את מי שמכיר IAM: <strong>ה-key policy קודם לכול</strong>. בניגוד לרוב המשאבים, KMS key לא סומך על ה-account שלו כברירת מחדל. ל-IAM policies יש השפעה רק אם ב-key policy נמצא ה-statement שמאשר את <code>arn:aws:iam::ACCOUNT:root</code>. שירותים משתמשים גם ב-<strong>grants</strong>, שהם האצלות צרות וזמניות, למשל כש-EBS מחבר volume.</p>
<p>שלוש פעולות משלימות את החיים של key:</p>
<ul>
<li><strong>Rotation</strong> הוא אוטומטי ל-keys סימטריים ש-KMS ייצר להם את ה-material: כל 365 ימים כברירת מחדל, או כל תקופה בין 90 ל-2,560 ימים, וגם לפי דרישה מתי שרוצים. ה-material הישן נשמר, ולכן ciphertext ישן עדיין מתפענח. keys אסימטריים, HMAC keys ו-keys ב-custom key store מחליפים ידנית: יוצרים key חדש ומעבירים אליו את ה-alias.</li>
<li><strong>Multi-Region keys</strong> הם primary ו-replicas שחולקים את אותו key material ואת אותו key ID, כך שמידע שהוצפן ב-eu-west-1 מתפענח ב-eu-central-1 בלי קריאה בין regions. משתמשים בהם ל-DR ול-global tables. כל replica מחויב כ-key.</li>
<li><strong>מחיקה</strong> מתבצעת אחרי תקופת המתנה של 7 עד 30 ימים, כי כל מה שהוצפן תחת key שנמחק אבוד לתמיד. קודם עושים ל-key disable ועוקבים ב-CloudTrail אחרי כשלונות.</li>
</ul>
<p>ולסיום, המספרים. בטבלה שים לב כמה השורה הראשונה משתנה בין regions:</p>
<table>
<tr><th>KMS (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>בקשות קריפטו סימטריות (משותף לכל account ו-region)</td><td>100,000 בשנייה ב-us-east-1, us-west-2, eu-west-1; 20,000 בשנייה בכמה regions גדולים; 10,000 בשנייה בשאר</td></tr>
<tr><td>בקשות קריפטו של RSA, ECC ו-ML-DSA</td><td>1,000 בשנייה לכל אחד (משותף לכל סוג key)</td></tr>
<tr><td>מחיר ל-customer managed key</td><td>$1 לחודש; ועוד $1 לחודש על כל אחד משני ה-rotations הראשונים, וה-rotations שאחריהם בחינם</td></tr>
<tr><td>בקשות</td><td>$0.03 ל-10,000 סימטריות; אסימטריות עולות יותר; 20,000 בקשות בחינם בחודש</td></tr>
</table>
<p>ה-quota הראשון סופר גם בקשות ששירותי AWS עושים <em>בשמך</em>. כל GET ב-S3 של אובייקט עם SSE-KMS ובלי Bucket Keys הוא <code>Decrypt</code>. וכש-account אחר משתמש ב-key שלך, הבקשה נספרת ב-quota של <em>הקורא</em>. ה-keys במקום, ועכשיו אפשר לשים מעליהם סיסמה.</p>`
      )
    },
    {
      h: t("Changing a password without downtime, and a free place for config", "להחליף סיסמה בלי downtime, ומקום חינמי ל-config"),
      body: t(
`<p><strong>Secrets Manager</strong> stores a value, usually JSON, and keeps several versions of it. Each version is marked by a <strong>staging label</strong>. <code>AWSCURRENT</code> is the one that applications read, <code>AWSPENDING</code> is a new one in the middle of rotation, and <code>AWSPREVIOUS</code> is the last good one, for rollback.</p>
<p><strong>Rotation</strong> means that the service replaces the password for you. It runs on a <code>rate()</code> or <code>cron()</code> schedule, as often as every 4 hours, inside a window of at least 1 hour. There are three flavours. In <em>managed rotation</em> the service that owns the secret does it, such as RDS and Aurora with <code>ManageMasterUserPassword</code>, and you write no Lambda. <em>Managed external secrets</em> cover partner SaaS. For everything else you supply a <em>rotation Lambda</em>.</p>
<p>That Lambda is called once for each of four steps. AWS publishes templates for PostgreSQL, MySQL and others, so you'll mostly read this flow and not write it:</p>
<ol>
<ul>
<li><code>createSecret</code> generates a new value and stores it as <code>AWSPENDING</code>.</li>
<li><code>setSecret</code> changes the password in the database or the service.</li>
<li><code>testSecret</code> logs in with the new password.</li>
<li><code>finishSecret</code> moves <code>AWSCURRENT</code> to the new version.</li>
</ul>
</ol>
<p>Between steps 2 and 4 there is a problem: the database already has the new password, and applications still read the old one. Connections that are already open keep working, but a new login can fail for a moment. This is <strong>single-user</strong> rotation. With <strong>alternating users</strong> you keep two database users and switch between them, so one valid credential always exists. Use it for busy databases.</p>
<p>The application has its part too. Never call <code>GetSecretValue</code> on every request. Use the caching libraries (Python, Java, Go, .NET) or the <em>Parameters and Secrets Lambda Extension</em>, and refresh every few minutes. When a login fails, refresh once and try again, and the application won't notice that a rotation happened. The limits and prices in this table explain why the cache matters:</p>
<table>
<tr><th>Secrets Manager (as of 2026)</th><th>Value</th></tr>
<tr><td>Secret size / secrets per region</td><td>64 KB / 500,000</td></tr>
<tr><td>GetSecretValue / BatchGetSecretValue / DescribeSecret</td><td>10,000/s / 100/s / 40,000/s per region (not adjustable)</td></tr>
<tr><td>Versions per secret</td><td>100 (don't update more than once every 10 minutes)</td></tr>
<tr><td>Price</td><td>$0.40 per secret per month (each replica counts) + $0.05 per 10,000 API calls</td></tr>
</table>
<p><strong>Parameter Store</strong> is part of Systems Manager, and it is simpler: a tree of names and values, such as <code>/payments/prod/db/host</code>. A value is a <code>String</code>, a <code>StringList</code> or a <code>SecureString</code>, which is encrypted with <code>aws/ssm</code> or with your own KMS key. It keeps version history and labels, and <code>GetParametersByPath</code> loads a whole subtree at once. It can even read a Secrets Manager secret through <code>/aws/reference/secretsmanager/&lt;name&gt;</code>, which is handy if you want one code path for both.</p>
<p>Parameters come in two tiers. For ordinary config the left column is enough, so check whether you really need something from the right:</p>
<table>
<tr><th>Parameter Store</th><th>Standard</th><th>Advanced</th></tr>
<tr><td>Parameters per region</td><td>10,000</td><td>100,000</td></tr>
<tr><td>Value size</td><td>4 KB</td><td>8 KB</td></tr>
<tr><td>Parameter policies (expiration, notification)</td><td>No</td><td>Yes</td></tr>
<tr><td>Cross-account sharing (via AWS RAM)</td><td>No</td><td>Yes</td></tr>
<tr><td>Storage price</td><td>Free</td><td>$0.05 per parameter per month (can't downgrade)</td></tr>
</table>
<p>Throughput is a separate setting, and this is where people get hurt. By default <code>GetParameter</code>, <code>GetParameters</code> and <code>GetParametersByPath</code> share <strong>40 TPS</strong>. 50 new ECS tasks that each read 10 parameters at start-up are enough to go over it. You can turn on "higher throughput" (10,000 TPS for <code>GetParameter</code>), but then you pay $0.05 per 10,000 API interactions.</p>
<p>That is the whole model. Now let's type it.</p>`,
`<p><strong>Secrets Manager</strong> שומר ערך, בדרך כלל JSON, ומחזיק ממנו כמה גרסאות. כל גרסה מסומנת ב-<strong>staging label</strong>. את <code>AWSCURRENT</code> קוראות האפליקציות, <code>AWSPENDING</code> היא גרסה חדשה באמצע rotation, ו-<code>AWSPREVIOUS</code> היא האחרונה שעבדה, לצורך rollback.</p>
<p><strong>Rotation</strong> אומר שהשירות מחליף את הסיסמה בשבילך. הוא רץ לפי schedule של <code>rate()</code> או <code>cron()</code>, בתדירות של עד פעם ב-4 שעות, בתוך חלון של שעה 1 לפחות. יש שלושה סוגים. ב-<em>managed rotation</em> עושה את זה השירות שה-secret שייך לו, למשל RDS ו-Aurora עם <code>ManageMasterUserPassword</code>, ואתה לא כותב Lambda. <em>managed external secrets</em> מיועדים לשותפי SaaS. לכל השאר אתה מספק <em>rotation Lambda</em>.</p>
<p>ה-Lambda הזאת נקראת פעם אחת לכל אחד מארבעה שלבים. AWS מפרסמים templates ל-PostgreSQL, ל-MySQL ועוד, כך שלרוב תקרא את הזרימה הזאת ולא תכתוב אותה:</p>
<ol>
<ul>
<li><code>createSecret</code> מייצר ערך חדש ושומר אותו בתור <code>AWSPENDING</code>.</li>
<li><code>setSecret</code> משנה את הסיסמה ב-database או בשירות.</li>
<li><code>testSecret</code> מתחבר עם הסיסמה החדשה.</li>
<li><code>finishSecret</code> מעביר את <code>AWSCURRENT</code> לגרסה החדשה.</li>
</ul>
</ol>
<p>בין שלב 2 לשלב 4 יש בעיה: ב-database כבר מוגדרת הסיסמה החדשה, והאפליקציות עדיין קוראות את הישנה. חיבורים פתוחים ממשיכים לעבוד, אבל התחברות חדשה עלולה להיכשל לרגע. זה rotation מסוג <strong>single user</strong>. ב-<strong>alternating users</strong> מחזיקים שני משתמשי DB ומחליפים ביניהם, כך שתמיד יש credential אחד תקף. השתמש בזה ב-databases עמוסים.</p>
<p>גם לאפליקציה יש חלק. אף פעם לא קוראים ל-<code>GetSecretValue</code> בכל בקשה. השתמש בספריות ה-caching (Python, Java, Go, .NET) או ב-<em>Parameters and Secrets Lambda Extension</em>, ורענן כל כמה דקות. כשהתחברות נכשלת, רענן פעם אחת ונסה שוב, והאפליקציה לא תרגיש שהיה rotation. המגבלות והמחירים בטבלה מסבירים למה ה-cache חשוב:</p>
<table>
<tr><th>Secrets Manager (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל secret ומספר secrets ל-region</td><td>64 KB ו-500,000</td></tr>
<tr><td>GetSecretValue, BatchGetSecretValue, DescribeSecret</td><td>10,000, 100 ו-40,000 בשנייה ל-region (לא ניתן להגדלה)</td></tr>
<tr><td>גרסאות ל-secret</td><td>100 (לא לעדכן יותר מפעם ב-10 דקות)</td></tr>
<tr><td>מחיר</td><td>$0.40 ל-secret לחודש (כל replica נספר) ועוד $0.05 ל-10,000 קריאות API</td></tr>
</table>
<p><strong>Parameter Store</strong> הוא חלק מ-Systems Manager, והוא פשוט יותר: עץ של שמות וערכים, כמו <code>/payments/prod/db/host</code>. ערך הוא <code>String</code>, <code>StringList</code> או <code>SecureString</code>, שמוצפן עם <code>aws/ssm</code> או עם KMS key משלך. הוא שומר היסטוריית גרסאות ו-labels, ו-<code>GetParametersByPath</code> טוען תת-עץ שלם בבת אחת. הוא אפילו יכול לקרוא secret של Secrets Manager דרך <code>/aws/reference/secretsmanager/&lt;name&gt;</code>, וזה נוח כשרוצים מסלול קוד אחד לשניהם.</p>
<p>ל-parameters יש שני tiers. ל-config רגיל מספיק Standard, אז בדוק אם אתה באמת צריך משהו מ-Advanced:</p>
<table>
<tr><th>Parameter Store</th><th>Standard</th><th>Advanced</th></tr>
<tr><td>Parameters ל-region</td><td>10,000</td><td>100,000</td></tr>
<tr><td>גודל ערך</td><td>4 KB</td><td>8 KB</td></tr>
<tr><td>Parameter policies (תפוגה, התראה)</td><td>לא</td><td>כן</td></tr>
<tr><td>שיתוף בין accounts (דרך AWS RAM)</td><td>לא</td><td>כן</td></tr>
<tr><td>מחיר אחסון</td><td>חינם</td><td>$0.05 ל-parameter לחודש (אי אפשר לחזור ל-Standard)</td></tr>
</table>
<p>ה-throughput הוא הגדרה נפרדת, וכאן אנשים נפגעים. כברירת מחדל <code>GetParameter</code>, <code>GetParameters</code> ו-<code>GetParametersByPath</code> חולקים <strong>40 TPS</strong>. מספיק ש-50 ECS tasks חדשים יקראו 10 parameters כל אחד בעלייה כדי לעבור את זה. אפשר להדליק "higher throughput" (10,000 TPS ל-<code>GetParameter</code>), אבל אז משלמים $0.05 ל-10,000 API interactions.</p>
<p>זה כל המודל. עכשיו נקליד אותו.</p>`
      )
    },
    {
      h: t("Hands-on: a key, a data key, a rotating secret and a parameter", "Hands-on: key, data key, secret עם rotation ו-parameter"),
      body: t(
`<p>The commands follow the order of the lesson: first the KMS key, then a data key, a secret with rotation, and two parameters. In the output of <code>generate-data-key</code>, find the two copies of the same key that we talked about.</p>
<pre>KEY_ID=$(aws kms create-key --description "payments CMK" --query KeyMetadata.KeyId --output text)
aws kms create-alias --alias-name alias/payments --target-key-id $KEY_ID
aws kms enable-key-rotation --key-id $KEY_ID --rotation-period-in-days 180
aws kms get-key-rotation-status --key-id $KEY_ID
{ "KeyRotationEnabled": true, "RotationPeriodInDays": 180, "NextRotationDate": "2027-06-11T09:12:40+00:00" }

aws kms generate-data-key --key-id alias/payments --key-spec AES_256 --encryption-context tenant=t-42
{ "CiphertextBlob": "AQIDAHh...", "Plaintext": "q7Zk...=", "KeyId": "arn:aws:kms:eu-west-1:111122223333:key/1b2c..." }

aws secretsmanager create-secret --name prod/payments/db --kms-key-id alias/payments \\
  --secret-string '{"username":"app","password":"change-me","host":"db.internal","port":5432}'
aws secretsmanager rotate-secret --secret-id prod/payments/db \\
  --rotation-lambda-arn arn:aws:lambda:eu-west-1:111122223333:function:rotate-postgres \\
  --rotation-rules '{"ScheduleExpression":"rate(30 days)","Duration":"2h"}'
aws secretsmanager describe-secret --secret-id prod/payments/db --query 'VersionIdsToStages'

aws ssm put-parameter --name /payments/prod/feature-x --type String --value on
aws ssm put-parameter --name /payments/prod/webhook-token --type SecureString --key-id alias/payments --value 'tok_...'
aws ssm get-parameters-by-path --path /payments/prod --recursive --with-decryption</pre>
<p><code>Plaintext</code> is the copy you encrypt with and throw away, and <code>CiphertextBlob</code> is the one you keep. The rotation rule then asks for a new database password every 30 days, inside a two-hour window. The last command loads everything under <code>/payments/prod</code> in one call, and <code>--with-decryption</code> is needed only because one of the parameters is a SecureString.</p>
<p>The same resources in Terraform. Notice <code>deletion_window_in_days</code>, which is your safety net if someone deletes the key by mistake:</p>
<pre>resource "aws_kms_key" "payments" {
  description             = "payments CMK"
  enable_key_rotation     = true
  rotation_period_in_days = 180
  deletion_window_in_days = 30
  policy                  = data.aws_iam_policy_document.payments_key.json
}

resource "aws_kms_alias" "payments" {
  name          = "alias/payments"
  target_key_id = aws_kms_key.payments.key_id
}

resource "aws_secretsmanager_secret" "db" {
  name       = "prod/payments/db"
  kms_key_id = aws_kms_key.payments.arn
}

resource "aws_ssm_parameter" "webhook_token" {
  name   = "/payments/prod/webhook-token"
  type   = "SecureString"
  key_id = aws_kms_key.payments.arn
  value  = var.webhook_token
}</pre>
<p>One warning about this sample: the value of <code>var.webhook_token</code> ends up in the Terraform state, so treat the state itself as a secret.</p>
<p>Finally, envelope encryption by hand in Python, followed by a cached secret. Run it once to understand the flow. In production use the AWS Encryption SDK, which also takes care of framing and key caching.</p>
<pre>import json, os, boto3
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from aws_secretsmanager_caching import SecretCache, SecretCacheConfig

kms = boto3.client("kms")
ctx = {"tenant": "t-42"}
dk = kms.generate_data_key(KeyId="alias/payments", KeySpec="AES_256", EncryptionContext=ctx)
nonce = os.urandom(12)
record = {"wrapped_key": dk["CiphertextBlob"], "nonce": nonce,
          "ct": AESGCM(dk["Plaintext"]).encrypt(nonce, b"card-token-123", None)}
del dk                                   # never store or log the plaintext data key

key = kms.decrypt(CiphertextBlob=record["wrapped_key"], EncryptionContext=ctx)["Plaintext"]
print(AESGCM(key).decrypt(record["nonce"], record["ct"], None))

cache = SecretCache(config=SecretCacheConfig(secret_refresh_interval=300),
                    client=boto3.client("secretsmanager"))
db = json.loads(cache.get_secret_string("prod/payments/db"))</pre>
<p>Follow the two KMS calls. The first one returns the data key, and the second one unwraps it, with the same <code>ctx</code>. Change the tenant in one of them and the decrypt fails. The card token itself never goes to KMS. In the last lines the cache refreshes every 300 seconds, so thousands of requests become one API call.</p>
<p>The code works for you. Now let's make sure it works only for the right people, and doesn't stop working for everyone.</p>`,
`<p>הפקודות הולכות לפי סדר השיעור: קודם KMS key, אחר כך data key, secret עם rotation ושני parameters. בפלט של <code>generate-data-key</code> מצא את שני העותקים של אותו key שדיברנו עליהם.</p>
<pre>KEY_ID=$(aws kms create-key --description "payments CMK" --query KeyMetadata.KeyId --output text)
aws kms create-alias --alias-name alias/payments --target-key-id $KEY_ID
aws kms enable-key-rotation --key-id $KEY_ID --rotation-period-in-days 180
aws kms get-key-rotation-status --key-id $KEY_ID
{ "KeyRotationEnabled": true, "RotationPeriodInDays": 180, "NextRotationDate": "2027-06-11T09:12:40+00:00" }

aws kms generate-data-key --key-id alias/payments --key-spec AES_256 --encryption-context tenant=t-42
{ "CiphertextBlob": "AQIDAHh...", "Plaintext": "q7Zk...=", "KeyId": "arn:aws:kms:eu-west-1:111122223333:key/1b2c..." }

aws secretsmanager create-secret --name prod/payments/db --kms-key-id alias/payments \\
  --secret-string '{"username":"app","password":"change-me","host":"db.internal","port":5432}'
aws secretsmanager rotate-secret --secret-id prod/payments/db \\
  --rotation-lambda-arn arn:aws:lambda:eu-west-1:111122223333:function:rotate-postgres \\
  --rotation-rules '{"ScheduleExpression":"rate(30 days)","Duration":"2h"}'
aws secretsmanager describe-secret --secret-id prod/payments/db --query 'VersionIdsToStages'

aws ssm put-parameter --name /payments/prod/feature-x --type String --value on
aws ssm put-parameter --name /payments/prod/webhook-token --type SecureString --key-id alias/payments --value 'tok_...'
aws ssm get-parameters-by-path --path /payments/prod --recursive --with-decryption</pre>
<p><code>Plaintext</code> הוא העותק שמצפינים איתו וזורקים, ו-<code>CiphertextBlob</code> הוא העותק ששומרים. אחר כך, כלל ה-rotation מבקש סיסמת DB חדשה כל 30 ימים, בתוך חלון של שעתיים. הפקודה האחרונה טוענת בקריאה אחת את כל מה שתחת <code>/payments/prod</code>, ו-<code>--with-decryption</code> נחוץ רק כי אחד ה-parameters הוא SecureString.</p>
<p>אותם resources ב-Terraform. שים לב ל-<code>deletion_window_in_days</code>, שהוא רשת הביטחון שלך אם מישהו מוחק את ה-key בטעות:</p>
<pre>resource "aws_kms_key" "payments" {
  description             = "payments CMK"
  enable_key_rotation     = true
  rotation_period_in_days = 180
  deletion_window_in_days = 30
  policy                  = data.aws_iam_policy_document.payments_key.json
}

resource "aws_kms_alias" "payments" {
  name          = "alias/payments"
  target_key_id = aws_kms_key.payments.key_id
}

resource "aws_secretsmanager_secret" "db" {
  name       = "prod/payments/db"
  kms_key_id = aws_kms_key.payments.arn
}

resource "aws_ssm_parameter" "webhook_token" {
  name   = "/payments/prod/webhook-token"
  type   = "SecureString"
  key_id = aws_kms_key.payments.arn
  value  = var.webhook_token
}</pre>
<p>אזהרה אחת על הדוגמה הזאת: הערך של <code>var.webhook_token</code> מגיע ל-state של Terraform, אז התייחס גם ל-state עצמו כסוד.</p>
<p>ולבסוף, envelope encryption ביד ב-Python, ואחריו secret עם cache. הרץ את זה פעם אחת כדי להבין את הזרימה. בפרודקשן השתמש ב-AWS Encryption SDK, שמטפל גם ב-framing וב-cache של keys.</p>
<pre>import json, os, boto3
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from aws_secretsmanager_caching import SecretCache, SecretCacheConfig

kms = boto3.client("kms")
ctx = {"tenant": "t-42"}
dk = kms.generate_data_key(KeyId="alias/payments", KeySpec="AES_256", EncryptionContext=ctx)
nonce = os.urandom(12)
record = {"wrapped_key": dk["CiphertextBlob"], "nonce": nonce,
          "ct": AESGCM(dk["Plaintext"]).encrypt(nonce, b"card-token-123", None)}
del dk                                   # never store or log the plaintext data key

key = kms.decrypt(CiphertextBlob=record["wrapped_key"], EncryptionContext=ctx)["Plaintext"]
print(AESGCM(key).decrypt(record["nonce"], record["ct"], None))

cache = SecretCache(config=SecretCacheConfig(secret_refresh_interval=300),
                    client=boto3.client("secretsmanager"))
db = json.loads(cache.get_secret_string("prod/payments/db"))</pre>
<p>עקוב אחרי שתי הקריאות ל-KMS. הראשונה מחזירה את ה-data key, והשנייה פותחת את העטיפה שלו, עם אותו <code>ctx</code>. שנה את ה-tenant באחת מהן והפענוח ייכשל. ה-token של הכרטיס עצמו אף פעם לא נשלח ל-KMS. בשורות האחרונות ה-cache מתרענן כל 300 שניות, כך שאלפי בקשות הופכות לקריאת API אחת.</p>
<p>הקוד עובד אצלך. עכשיו נוודא שהוא עובד רק אצל מי שצריך, ולא מפסיק לעבוד אצל כולם.</p>`
      )
    },
    {
      h: t("Don't lock yourself out: key policies, other accounts, EKS", "לא לנעול את עצמך בחוץ: key policies, accounts אחרים ו-EKS"),
      body: t(
`<p>Back to the teammate who wants to clean up the key policy. Suppose they remove the statement with <code>arn:aws:iam::ACCOUNT:root</code>, because "root" sounds dangerous, and leave only one admin role. The day that role is deleted, nobody can manage the key. IAM admins can't touch it, and only AWS Support can help.</p>
<p>KMS tries to protect you with a <em>policy lockout safety check</em>, which rejects a policy that the caller couldn't change later. Never pass <code>BypassPolicyLockoutSafetyCheck</code>. Keep the root statement, and separate two groups: key administrators, who manage but can't decrypt, and key users, who decrypt but can't manage.</p>
<blockquote>⚠️ Production tip: before you change a key policy, run <code>aws kms get-key-policy --key-id ... --policy-name default</code> and keep the output. A bad policy on a key that RDS or EBS uses breaks restarts and snapshots in ways that look like storage failures.</blockquote>
<p>You can also <strong>narrow the use of a key with conditions</strong>. <code>kms:ViaService</code> allows it only through one service, for example <code>secretsmanager.eu-west-1.amazonaws.com</code>. <code>kms:EncryptionContext:tenant</code> ties it to one tenant, and <code>aws:PrincipalOrgID</code> to your organization.</p>
<p><strong>Sharing a secret with another account</strong> needs three things, and people usually forget the second:</p>
<ol>
<ul>
<li>A <em>resource policy</em> on the secret that allows the role in the other account.</li>
<li>Encryption with a <em>customer managed key</em>, whose key policy allows that role <code>kms:Decrypt</code>. The AWS managed key <code>aws/secretsmanager</code> can't be shared, and this is the most common failure.</li>
<li>An IAM policy in the account that reads the secret.</li>
</ul>
</ol>
<p>Add <code>BlockPublicPolicy</code> to <code>put-resource-policy</code>, so that nobody can open the secret to the public by mistake.</p>
<p><strong>On the network side</strong>, interface VPC endpoints for <code>kms</code>, <code>secretsmanager</code> and <code>ssm</code> keep the calls off the internet and let you add endpoint policies. Workloads in subnets without NAT can't do without them. <strong>For audit</strong>, every <code>Decrypt</code>, <code>GenerateDataKey</code> and <code>GetSecretValue</code> is written to CloudTrail, with the caller and the encryption context. Set an alarm on <code>GetSecretValue</code> from principals you don't expect, and on <code>ScheduleKeyDeletion</code> and <code>DisableKey</code>.</p>
<p><strong>In EKS</strong>, first give the pods an IAM role with EKS Pod Identity or IRSA. Then choose one of two ways to bring the secret in. The <em>External Secrets Operator</em> syncs a value from Secrets Manager or Parameter Store into a Kubernetes Secret on an interval, using an object called <code>ExternalSecret</code>. The <em>Secrets Store CSI Driver</em>, with the AWS provider, mounts secrets as files and can also sync them to a Secret. Turn on EKS envelope encryption of Kubernetes Secrets with a KMS key as well. <a href="#/lesson/k8s-config">ConfigMaps and Secrets</a> and <a href="#/lesson/aws-eks-production">EKS in Production</a> cover the cluster side.</p>
<p>What is left is the bill, and what happens when traffic grows.</p>`,
`<p>נחזור לחבר לצוות שרוצה לנקות את ה-key policy. נניח שהוא מוחק את ה-statement עם <code>arn:aws:iam::ACCOUNT:root</code>, כי "root" נשמע מסוכן, ומשאיר רק admin role אחד. ביום שה-role הזה נמחק, אף אחד לא יכול לנהל את ה-key. אדמינים של IAM לא יכולים לגעת בו, ורק AWS Support יכולים לעזור.</p>
<p>KMS מנסה להגן עליך עם <em>policy lockout safety check</em>, שדוחה policy שמי ששלח אותו לא יוכל לשנות אחר כך. אף פעם לא מעבירים <code>BypassPolicyLockoutSafetyCheck</code>. השאר את ה-statement של root, והפרד בין שתי קבוצות: key administrators, שמנהלים אבל לא יכולים לפענח, ו-key users, שמפענחים אבל לא יכולים לנהל.</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני שאתה משנה key policy, הרץ <code>aws kms get-key-policy --key-id ... --policy-name default</code> ושמור את הפלט. policy רע על key ש-RDS או EBS משתמשים בו שובר restarts ו-snapshots בצורה שנראית כמו תקלת אחסון.</blockquote>
<p>אפשר גם <strong>לצמצם את השימוש ב-key עם conditions</strong>. <code>kms:ViaService</code> מאשר אותו רק דרך שירות אחד, למשל <code>secretsmanager.eu-west-1.amazonaws.com</code>. <code>kms:EncryptionContext:tenant</code> קושר אותו ל-tenant אחד, ו-<code>aws:PrincipalOrgID</code> קושר אותו לארגון שלך.</p>
<p><strong>לשתף secret עם account אחר</strong> דורש שלושה דברים, ולרוב שוכחים את השני:</p>
<ol>
<ul>
<li><em>resource policy</em> על ה-secret, שמאשר את ה-role ב-account האחר.</li>
<li>הצפנה עם <em>customer managed key</em>, שה-key policy שלו מאשר ל-role הזה <code>kms:Decrypt</code>. את ה-AWS managed key בשם <code>aws/secretsmanager</code> אי אפשר לשתף, וזה הכשל הנפוץ ביותר.</li>
<li>IAM policy ב-account שקורא את ה-secret.</li>
</ul>
</ol>
<p>הוסף <code>BlockPublicPolicy</code> ל-<code>put-resource-policy</code>, כדי שאף אחד לא יפתח את ה-secret לציבור בטעות.</p>
<p><strong>בצד הרשת</strong>, interface VPC endpoints ל-<code>kms</code>, ל-<code>secretsmanager</code> ול-<code>ssm</code> משאירים את הקריאות מחוץ לאינטרנט ומאפשרים להוסיף endpoint policies. workloads ב-subnets בלי NAT לא יכולים להסתדר בלעדיהם. <strong>בשביל audit</strong>, כל <code>Decrypt</code>, <code>GenerateDataKey</code> ו-<code>GetSecretValue</code> נרשם ב-CloudTrail, עם הקורא ועם ה-encryption context. הגדר alarm על <code>GetSecretValue</code> מ-principals שאתה לא מצפה להם, וגם על <code>ScheduleKeyDeletion</code> ועל <code>DisableKey</code>.</p>
<p><strong>ב-EKS</strong>, קודם נותנים ל-pods IAM role עם EKS Pod Identity או IRSA. אחר כך בוחרים אחת משתי דרכים להביא את ה-secret פנימה. ה-<em>External Secrets Operator</em> מסנכרן ערך מ-Secrets Manager או מ-Parameter Store ל-Kubernetes Secret בכל interval, בעזרת אובייקט בשם <code>ExternalSecret</code>. ה-<em>Secrets Store CSI Driver</em>, עם ה-provider של AWS, מעלה secrets כקבצים ויכול גם לסנכרן אותם ל-Secret. הדלק גם את ה-envelope encryption של EKS ל-Kubernetes Secrets עם KMS key. את הצד של ה-cluster תמצא בשיעורים <a href="#/lesson/k8s-config">ConfigMaps ו-Secrets</a> וגם <a href="#/lesson/aws-eks-production">EKS ב-production</a>.</p>
<p>מה שנשאר הוא החשבון, ומה קורה כשהתעבורה גדלה.</p>`
      )
    },
    {
      h: t("Quotas, cost and the same services in other clouds", "quotas, עלות ואותם שירותים בעננים אחרים"),
      body: t(
`<p>As traffic grows, the first surprise is usually a <code>ThrottlingException</code> from KMS. A busy S3 bucket with SSE-KMS and no Bucket Keys, a Lambda that calls <code>Decrypt</code> on each request, and a data pipeline that calls <code>GenerateDataKey</code> for each record all share one regional quota. The fixes are Bucket Keys, caching data keys (with the Encryption SDK) and caching decrypted secrets. After those, ask for a higher quota and show the CloudWatch usage metric.</p>
<p>If you plan for <strong>another region</strong>, use multi-Region keys and replicate the secrets to the DR region (<code>replicate-secret-to-regions</code>). A secret encrypted under a key that exists in only one region is useless in the other.</p>
<p><strong>The bill</strong> comes from counting things. 1,000 customer managed keys cost $1,000 a month before the first request, so create one key per service or data domain and not per tenant; for tenants you have the encryption context. 500 secrets are $200 a month, and config belongs in Parameter Store. Remember that even its free tier starts to charge $0.05 per 10,000 calls once you turn on higher throughput.</p>
<p><strong>Alert on these:</strong></p>
<ul>
<li>KMS <code>ThrottlingException</code> counts, and the usage metric <code>CallCount</code> compared with the quota.</li>
<li>Rotation failures (<code>RotationFailed</code> events from Secrets Manager).</li>
<li>Secrets that weren't rotated in N days, with the AWS Config rule <code>secretsmanager-secret-periodic-rotation</code>.</li>
<li>KMS keys that are waiting for deletion.</li>
</ul>
<p>In other clouds the same jobs are divided differently. The last column shows where a one-to-one migration breaks:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>KMS</td><td>Key Vault keys / Managed HSM</td><td>Cloud KMS (+ Cloud HSM, EKM)</td><td>GCP has key rings and per-version keys; Azure keeps keys, secrets and certificates in one vault</td></tr>
<tr><td>Secrets Manager</td><td>Key Vault secrets</td><td>Secret Manager</td><td>Only AWS ships rotation Lambdas and managed DB rotation; Azure and GCP emit "near expiry" events and you rotate</td></tr>
<tr><td>Parameter Store</td><td>App Configuration</td><td>No direct equivalent (Secret Manager or Runtime Configurator, deprecated)</td><td>App Configuration adds feature flags and Key Vault references</td></tr>
<tr><td>Key policy + IAM + grants</td><td>Azure RBAC on the vault (or legacy access policies)</td><td>IAM on key ring / key</td><td>Only AWS has a resource policy that can lock out the account</td></tr>
</table>
<p>If you are <strong>moving from Azure Key Vault</strong>, one vault usually becomes a KMS key, many secrets and some Parameter Store paths. Certificates go to ACM if they are public, or to Private CA. IAM roles replace access through a managed identity. Plan rotation explicitly: Key Vault's rotation policy for keys has a match in KMS automatic rotation, but secrets need managed rotation or a Lambda.</p>
<p>Now you can put the inherited account in order. The password moves to Secrets Manager with rotation, and the application reads it through a cache. The flags move to Parameter Store, and the $120 disappears. The key policy keeps its root statement, and you save a copy before anyone edits it.</p>
<p>Remember the rule from the start: KMS protects data, Secrets Manager protects credentials that change, Parameter Store holds configuration. To see where this goes next, <a href="#/lesson/staff-zero-trust-secrets">the zero trust and secrets lesson</a> is about needing fewer long-lived secrets in the first place.</p>`,
`<p>כשהתעבורה גדלה, ההפתעה הראשונה היא לרוב <code>ThrottlingException</code> מ-KMS. bucket עמוס ב-S3 עם SSE-KMS ובלי Bucket Keys, Lambda שקוראת ל-<code>Decrypt</code> בכל בקשה, ו-pipeline של מידע שקורא ל-<code>GenerateDataKey</code> לכל רשומה, כולם חולקים quota אחד ל-region. התיקונים הם Bucket Keys, cache של data keys (עם ה-Encryption SDK) ו-cache של secrets מפוענחים. רק אחריהם בקש quota גבוה יותר, והראה את מטריקת ה-usage מ-CloudWatch.</p>
<p>אם אתה מתכנן <strong>region נוסף</strong>, השתמש ב-multi-Region keys ושכפל את ה-secrets ל-region של ה-DR (<code>replicate-secret-to-regions</code>). secret שמוצפן תחת key שקיים רק ב-region אחד לא שווה כלום ב-region השני.</p>
<p><strong>החשבון</strong> נוצר מספירה של דברים. 1,000 customer managed keys עולים $1,000 בחודש עוד לפני הבקשה הראשונה, אז צור key אחד לכל שירות או data domain ולא לכל tenant. בשביל tenants יש לך encryption context. 500 secrets הם $200 בחודש, ו-config שייך ל-Parameter Store. זכור שגם ה-tier החינמי שלו מתחיל לגבות $0.05 ל-10,000 קריאות ברגע שמדליקים higher throughput.</p>
<p><strong>הגדר alerts על אלה:</strong></p>
<ul>
<li>כמות ה-<code>ThrottlingException</code> של KMS, ומטריקת ה-usage בשם <code>CallCount</code> לעומת ה-quota.</li>
<li>כשלונות rotation (events מסוג <code>RotationFailed</code> מ-Secrets Manager).</li>
<li>secrets שלא עברו rotation במשך N ימים, עם ה-AWS Config rule בשם <code>secretsmanager-secret-periodic-rotation</code>.</li>
<li>KMS keys שממתינים למחיקה.</li>
</ul>
<p>בעננים אחרים אותן עבודות מחולקות אחרת. העמודה האחרונה מראה איפה מעבר של אחד לאחד נשבר:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל המרכזי</th></tr>
<tr><td>KMS</td><td>Keys של Key Vault ו-Managed HSM</td><td>Cloud KMS (ועוד Cloud HSM ו-EKM)</td><td>ב-GCP יש key rings ו-keys עם גרסאות; Azure מחזיק keys, secrets ו-certificates ב-vault אחד</td></tr>
<tr><td>Secrets Manager</td><td>Secrets של Key Vault</td><td>Secret Manager</td><td>רק AWS מספקים rotation Lambdas ו-rotation מנוהל ל-DB; Azure ו-GCP שולחים event של "קרוב לתפוגה" ואתה מחליף</td></tr>
<tr><td>Parameter Store</td><td>App Configuration</td><td>אין מקבילה ישירה (Secret Manager, או Runtime Configurator שהוצא משימוש)</td><td>App Configuration מוסיף feature flags והפניות ל-Key Vault</td></tr>
<tr><td>Key policy, IAM ו-grants</td><td>Azure RBAC על ה-vault (או access policies הישנים)</td><td>IAM על key ring או key</td><td>רק ב-AWS יש resource policy שיכול לנעול את ה-account בחוץ</td></tr>
</table>
<p>אם אתה <strong>עובר מ-Azure Key Vault</strong>, מ-vault אחד נוצרים בדרך כלל KMS key, הרבה secrets וכמה paths ב-Parameter Store. certificates עוברים ל-ACM אם הם ציבוריים, או ל-Private CA. במקום גישה דרך managed identity באים IAM roles. את ה-rotation תכנן במפורש: ל-rotation policy של keys ב-Key Vault יש מקבילה ב-rotation האוטומטי של KMS, אבל secrets צריכים managed rotation או Lambda.</p>
<p>עכשיו אפשר לעשות סדר ב-account שקיבלת. הסיסמה עוברת ל-Secrets Manager עם rotation, והאפליקציה קוראת אותה דרך cache. ה-flags עוברים ל-Parameter Store, וה-$120 נעלמים. ב-key policy נשאר ה-statement של root, ושומרים עותק לפני שמישהו עורך אותו.</p>
<p>זכור את הכלל מההתחלה: KMS מגן על מידע, Secrets Manager מגן על credentials שמשתנים, ו-Parameter Store מחזיק configuration. להמשך, <a href="#/lesson/staff-zero-trust-secrets">השיעור על zero trust ו-secrets</a> עוסק בשאלה איך להזדקק מלכתחילה לפחות סודות ארוכי חיים.</p>`
      )
    }
  ],
  diagram: "encrypt: app --GenerateDataKey(alias/payments, ctx)--> KMS\n         KMS --> { plaintext DK, encrypted DK }\n         app: AES-GCM(data, plaintext DK) -> store { ciphertext, encrypted DK }; drop plaintext DK\ndecrypt: app --Decrypt(encrypted DK, ctx)--> KMS --> plaintext DK -> AES-GCM decrypt\n\nrotation: createSecret(AWSPENDING) -> setSecret(DB) -> testSecret(login) -> finishSecret(AWSCURRENT)\nEKS: Pod (Pod Identity) -> External Secrets Operator -> Secrets Manager -> k8s Secret",
  handsOn: [
    { cmd: "aws kms list-aliases --query 'Aliases[?starts_with(AliasName, `alias/aws/`) == `false`].[AliasName,TargetKeyId]' --output table", what: t("List your customer managed key aliases (skip the aws/ managed ones).", "מציג את ה-aliases של ה-customer managed keys שלך (בלי ה-managed של aws/).") },
    { cmd: "aws kms get-key-policy --key-id alias/payments --policy-name default --output text", what: t("Read a key policy; check the root statement is there before editing.", "קורא key policy; בודקים שה-statement של root קיים לפני שעורכים.") },
    { cmd: "aws kms list-key-rotations --key-id $KEY_ID", what: t("See completed rotations and their dates.", "רואים את ה-rotations שבוצעו ואת התאריכים שלהם.") },
    { cmd: "aws secretsmanager list-secrets --query 'SecretList[].{n:Name,rot:RotationEnabled,last:LastRotatedDate}' --output table", what: t("Which secrets rotate and when they last did.", "אילו secrets עוברים rotation ומתי זה קרה לאחרונה.") },
    { cmd: "aws ssm get-service-setting --setting-id arn:aws:ssm:eu-west-1:111122223333:servicesetting/ssm/parameter-store/high-throughput-enabled", what: t("Check whether Parameter Store higher throughput (and its per-call cost) is on.", "בודקים אם higher throughput של Parameter Store (והעלות שלו לכל קריאה) דלוק.") }
  ],
  mnemonic: t(
    "KMS keeps Keys, Secrets Manager Spins passwords, Parameter Store Parks config. And the KMS law: key policy first, root statement always.",
    "KMS שומר Keys, Secrets Manager מסובב סיסמאות, Parameter Store מחנה config. וחוק ה-KMS: קודם key policy, ותמיד statement של root."
  ),
  pitfalls: [
    t("Sharing a secret cross-account while it's encrypted with the aws/secretsmanager key: the other account gets AccessDenied on Decrypt no matter what the resource policy says. Re-encrypt with a customer managed key first.", "לשתף secret בין accounts כשהוא מוצפן עם ה-key בשם aws/secretsmanager: ה-account השני מקבל AccessDenied על Decrypt, לא משנה מה כתוב ב-resource policy. קודם מצפינים מחדש עם customer managed key."),
    t("Calling GetSecretValue or KMS Decrypt on every request: you pay per call, add latency and hit the regional quota at peak. Cache with a refresh interval.", "לקרוא ל-GetSecretValue או ל-Decrypt של KMS בכל בקשה: משלמים על כל קריאה, מוסיפים latency ונתקעים ב-quota של ה-region בשיא. שומרים ב-cache עם refresh interval."),
    t("Rotating a DB password with single-user rotation on a busy service whose app caches the secret for an hour: new connections fail until the cache refreshes. Use alternating users, or refresh-and-retry on auth errors.", "לעשות rotation לסיסמת DB עם single-user בשירות עמוס שהאפליקציה שלו שומרת את ה-secret ב-cache לשעה: חיבורים חדשים נכשלים עד שה-cache מתרענן. משתמשים ב-alternating users, או ב-refresh ו-retry על שגיאות אימות."),
    t("Scheduling deletion of a 'unused' KMS key: old snapshots, backups or archived objects encrypted under it become unrecoverable after the waiting period. Disable it for weeks and watch CloudTrail first.", "לתזמן מחיקה של KMS key 'שלא בשימוש': snapshots, גיבויים או אובייקטים בארכיון שהוצפנו תחתיו הופכים לבלתי ניתנים לשחזור אחרי תקופת ההמתנה. קודם עושים לו disable לכמה שבועות ועוקבים ב-CloudTrail.")
  ],
  interview: [
    { q: t("Explain envelope encryption and why KMS uses it.", "תסביר envelope encryption ולמה KMS משתמש בזה."),
      a: t("KMS keys never leave the HSMs and Encrypt only takes 4 KB, so instead of sending data to KMS you ask for a data key: KMS returns it in plaintext and encrypted under the KMS key. You encrypt the data locally (AES-GCM), discard the plaintext key and store the wrapped key with the data. To read, you send only the small wrapped key to KMS for Decrypt. Benefits: fast local crypto on any size, one KMS call per object instead of per byte, the KMS key policy still gates every decrypt, and rotating the KMS key doesn't require re-encrypting data.", "KMS keys אף פעם לא יוצאים מה-HSMs, ו-Encrypt מקבל רק 4 KB, אז במקום לשלוח מידע ל-KMS מבקשים data key: KMS מחזיר אותו גלוי וגם מוצפן תחת ה-KMS key. מצפינים את המידע מקומית (AES-GCM), זורקים את ה-key הגלוי ושומרים את ה-key העטוף ליד המידע. כדי לקרוא, שולחים ל-KMS רק את ה-key הקטן העטוף ל-Decrypt. היתרונות: קריפטו מקומי ומהיר בכל גודל, קריאת KMS אחת לאובייקט ולא לכל byte, ה-key policy של KMS עדיין שומר על כל פענוח, ו-rotation של ה-KMS key לא דורש להצפין מחדש את המידע.") },
    { q: t("A team wants all 400 service config values in Secrets Manager. What do you recommend?", "צוות רוצה לשים את כל 400 ערכי ה-config של השירות ב-Secrets Manager. מה תמליץ?"),
      a: t("Split by need. Non-secret config (endpoints, flags, timeouts) goes to Parameter Store standard tier: free, hierarchical, loadable by path. Static secrets that don't rotate can be SecureString parameters with a customer managed key. Only credentials that must rotate, be shared cross-account or replicated to a DR region go to Secrets Manager. That's maybe 10-20 secrets ($4-8/month) instead of $160/month, and cache everything at start-up so you stay under the 40 TPS Parameter Store default.", "מפצלים לפי צורך. config שאינו סודי (endpoints, flags, timeouts) הולך ל-tier הרגיל של Parameter Store: חינם, היררכי, ואפשר לטעון לפי path. secrets סטטיים שלא עוברים rotation יכולים להיות SecureString parameters עם customer managed key. רק credentials שצריכים rotation, שיתוף בין accounts או שכפול ל-region של DR הולכים ל-Secrets Manager. זה בערך 10 עד 20 secrets ($4 עד $8 בחודש) במקום $160 בחודש, ושומרים הכל ב-cache בעלייה כדי להישאר מתחת ל-40 TPS של ברירת המחדל ב-Parameter Store.") }
  ],
  quiz: [
    { q: t("You removed the 'Enable IAM User Permissions' (account root) statement from a key policy and the only listed admin role was deleted. Now what?", "הסרת מה-key policy את ה-statement של 'Enable IAM User Permissions' (ה-root של ה-account), וה-role היחיד שהופיע כאדמין נמחק. מה עכשיו?"),
      options: [t("An IAM admin attaches kms:* to themselves", "אדמין IAM מוסיף לעצמו kms:*"), t("The key is unmanageable; you need AWS Support", "ה-key לא ניתן לניהול; צריך את AWS Support"), t("The root user can edit it through IAM", "ה-root user יכול לערוך אותו דרך IAM"), t("KMS restores the default policy after 30 days", "KMS משחזר את ה-policy הדיפולטי אחרי 30 ימים")],
      answer: 1, explain: t("Without the account principal in the key policy, IAM policies don't grant access to the key. If no listed principal remains, only AWS Support can restore access.", "בלי ה-account principal ב-key policy, IAM policies לא נותנים גישה ל-key. אם לא נשאר אף principal שמופיע בו, רק AWS Support יכולים להחזיר גישה.") },
    { q: t("What is the allowed custom rotation period for a symmetric customer managed key?", "מה טווח ה-rotation period המותר ל-customer managed key סימטרי?"),
      options: [t("30-365 days", "30 עד 365 ימים"), t("Only exactly 365 days", "רק 365 ימים בדיוק"), t("1-3,650 days", "1 עד 3,650 ימים"), t("90-2,560 days", "90 עד 2,560 ימים")],
      answer: 3, explain: t("Default is 365 days; you can set 90-2,560 days, and also trigger on-demand rotation.", "ברירת המחדל היא 365 ימים; אפשר להגדיר בין 90 ל-2,560 ימים, ואפשר גם להפעיל rotation לפי דרישה.") },
    { q: t("50 new containers each read 10 parameters with GetParameter in the same second at start-up. Default settings. What happens?", "50 קונטיינרים חדשים קוראים כל אחד 10 parameters עם GetParameter באותה שנייה בעלייה. הגדרות ברירת מחדל. מה קורה?"),
      options: [t("Throttling: 500 calls vs a 40 TPS shared default", "Throttling: 500 קריאות מול ברירת מחדל משותפת של 40 TPS"), t("Fine: the limit is 10,000 TPS", "בסדר: המגבלה היא 10,000 TPS"), t("Fine: Parameter Store has no rate limit", "בסדר: ל-Parameter Store אין מגבלת קצב"), t("The containers get stale cached values", "הקונטיינרים מקבלים ערכים ישנים מה-cache")],
      answer: 0, explain: t("Standard throughput is 40 TPS shared by GetParameter, GetParameters and GetParametersByPath. Batch with GetParameters/by path, cache, add jitter, or enable higher throughput.", "ה-throughput הרגיל הוא 40 TPS משותפים ל-GetParameter, GetParameters ו-GetParametersByPath. מאגדים עם GetParameters או לפי path, שומרים ב-cache, מוסיפים jitter, או מדליקים higher throughput.") },
    { q: t("Which Secrets Manager staging label do applications normally read?", "איזה staging label של Secrets Manager האפליקציות קוראות בדרך כלל?"),
      options: [t("AWSPENDING", "AWSPENDING"), t("AWSPREVIOUS", "AWSPREVIOUS"), t("AWSCURRENT", "AWSCURRENT"), t("LATEST", "LATEST")],
      answer: 2, explain: t("AWSCURRENT is the active value. AWSPENDING exists during rotation, AWSPREVIOUS keeps the last good value for rollback.", "AWSCURRENT הוא הערך הפעיל. AWSPENDING קיים בזמן rotation, ו-AWSPREVIOUS שומר את הערך האחרון שעבד, ל-rollback.") }
  ],
  related: ["cloud-secrets-management", "crypto-encryption-practice", "cloud-aws-iam-deep", "k8s-config", "aws-eks-production", "s3-deep", "staff-zero-trust-secrets", "azure-key-vault", "gcp-secret-manager-kms", "aws-lambda"]
});

})();
