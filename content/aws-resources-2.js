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
  analogy: t(
    "EventBridge is the sorting hall of a post office. Letters (events) arrive from everyone: AWS services, your apps, SaaS partners. Clerks (rules) read only the envelope fields they care about (source, type, a few detail fields) and drop a copy into the right outgoing bins (targets). If a recipient's door is closed, the clerk retries for up to a day and then puts the letter in a 'return to sender' box (DLQ). The hall keeps no ordering promise and may occasionally deliver a letter twice, so every recipient checks the letter number before acting.",
    "EventBridge הוא אולם המיון של סניף הדואר. מכתבים (events) מגיעים מכולם: שירותי AWS, האפליקציות שלך ושותפי SaaS. הפקידים (rules) קוראים רק את שדות המעטפה שמעניינים אותם (source, type, כמה שדות מה-detail) ומכניסים עותק לתאים היוצאים הנכונים (targets). אם הדלת של הנמען סגורה, הפקיד מנסה שוב עד יממה ואז שם את המכתב בתיבת 'החזר לשולח' (DLQ). האולם לא מבטיח סדר ולפעמים מוסר מכתב פעמיים, אז כל נמען בודק את מספר המכתב לפני שהוא פועל."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>cloud-event-services</strong> placed EventBridge next to SQS, SNS and Kinesis. This lesson is the operator's manual: how to model buses, write patterns that don't silently miss events, survive target outages, and read the quotas.</p>
<p>EventBridge is a <strong>router</strong>: it evaluates every event against rules and pushes copies to targets. It is not a queue (nothing waits for a consumer to pull) and, on the classic bus, not a log (nothing is kept unless you add an archive).</p>
<table>
<tr><th>Use EventBridge when...</th><th>Pick something else when...</th></tr>
<tr><td>You react to AWS service events (EC2 state change, S3 object created, GuardDuty finding, CodePipeline failed)</td><td>One producer, a few consumers, very high volume, no content routing: <strong>SNS</strong> (cheaper per message, higher throughput)</td></tr>
<tr><td>Many teams publish domain events and each consumer routes by content</td><td>You need ordering per key, replay by offset and MB/s throughput: <strong>Kinesis Data Streams</strong> or <strong>MSK</strong></td></tr>
<tr><td>Cross-account or cross-region event distribution with a resource policy</td><td>Work that must be pulled, rate-limited and retried by the worker: <strong>SQS</strong> (often behind EventBridge)</td></tr>
<tr><td>SaaS events (partner sources) or calling an external HTTP API (API destinations)</td><td>A synchronous request/response path where latency matters: call the service directly</td></tr>
</table>
<p><strong>Two kinds of custom bus as of 2026.</strong> The docs now call the original bus <strong>Custom Event Bus - Classic</strong> (rules and targets, no retention, no ordering) and added a new <strong>Custom Event Bus</strong>: consumers create their own <em>subscribers</em> (filter + one target each), the bus <strong>retains</strong> events for 1-365 days, subscribers can start from a past position, delivery is <strong>FIFO within an event group</strong>, and publishes are deduplicated in a 5-minute window. It has its own CLI (<code>aws eventsv2</code>) but keeps the <code>events:</code> IAM prefix. AWS recommends it for new applications; the default bus (AWS service events) and everything below still apply to Classic, which is what most existing estates run.</p>
<p>One line to remember: <em>pick SNS instead when you only need fan-out, Kinesis instead when you need a replayable ordered stream, SQS instead when you need a buffer.</em></p>`,
`<p>השיעור <strong>cloud-event-services</strong> מיקם את EventBridge ליד SQS, SNS ו-Kinesis. השיעור הזה הוא המדריך למפעיל: איך לתכנן buses, איך לכתוב patterns שלא מפספסים events בשקט, איך לשרוד נפילה של target, ואיך לקרוא את ה-quotas.</p>
<p>EventBridge הוא <strong>router</strong>: הוא בודק כל event מול ה-rules ודוחף עותקים ל-targets. הוא לא queue (אף אחד לא מחכה ש-consumer ימשוך), וב-bus הקלאסי הוא גם לא log (שום דבר לא נשמר אלא אם הוספת archive).</p>
<table>
<tr><th>משתמשים ב-EventBridge כש...</th><th>בוחרים משהו אחר כש...</th></tr>
<tr><td>מגיבים ל-events של שירותי AWS (שינוי מצב של EC2, אובייקט חדש ב-S3, finding של GuardDuty, כשל ב-CodePipeline)</td><td>producer אחד, כמה consumers, נפח גבוה מאוד ובלי ניתוב לפי תוכן: <strong>SNS</strong> (זול יותר להודעה, throughput גבוה יותר)</td></tr>
<tr><td>הרבה צוותים מפרסמים domain events וכל consumer מנתב לפי תוכן</td><td>צריך סדר לפי key, replay לפי offset ו-throughput של MB לשנייה: <strong>Kinesis Data Streams</strong> או <strong>MSK</strong></td></tr>
<tr><td>הפצת events בין accounts או בין regions עם resource policy</td><td>עבודה שה-worker צריך למשוך, להגביל קצב ולנסות שוב: <strong>SQS</strong> (הרבה פעמים מאחורי EventBridge)</td></tr>
<tr><td>events של SaaS (partner sources) או קריאה ל-API חיצוני ב-HTTP (API destinations)</td><td>מסלול סינכרוני של בקשה ותשובה שבו latency קריטי: קוראים לשירות ישירות</td></tr>
</table>
<p><strong>שני סוגים של custom bus נכון ל-2026.</strong> התיעוד קורא היום ל-bus המקורי <strong>Custom Event Bus - Classic</strong> (rules ו-targets, בלי retention ובלי סדר), והוסיף <strong>Custom Event Bus</strong> חדש: כל consumer יוצר <em>subscribers</em> משלו (filter ו-target אחד לכל אחד), ה-bus <strong>שומר</strong> events בין 1 ל-365 ימים, subscriber יכול להתחיל מנקודה בעבר, המסירה היא <strong>FIFO בתוך event group</strong>, ופרסומים כפולים מסוננים בחלון של 5 דקות. יש לו CLI משלו (<code>aws eventsv2</code>) אבל ב-IAM הוא נשאר עם ה-prefix של <code>events:</code>. AWS ממליצים עליו לאפליקציות חדשות; ה-default bus (events של שירותי AWS) וכל מה שבהמשך תקפים ל-Classic, שהוא מה שרוב הסביבות הקיימות מריצות.</p>
<p>שורה אחת לזכור: <em>אם צריך רק fan-out בוחרים SNS, אם צריך stream מסודר שאפשר לנגן מחדש בוחרים Kinesis, ואם צריך buffer בוחרים SQS.</em></p>`
      )
    },
    {
      h: t("The core model: buses, patterns, targets, retries, archive, Pipes, Scheduler", "מודל הליבה: buses, patterns, targets, retries, archive, Pipes ו-Scheduler"),
      body: t(
`<ul>
<li><strong>Buses</strong>: the <code>default</code> bus gets AWS service events for free; <strong>custom</strong> buses carry your domain events (one per domain, e.g. <code>orders</code>, not one per team); <strong>partner</strong> buses receive SaaS events (Datadog, Zendesk, Auth0...).</li>
<li><strong>Event patterns</strong> match on fields; anything you don't mention is ignored. Values in an array are OR, fields are AND. Beyond exact match: <code>prefix</code>, <code>suffix</code>, <code>equals-ignore-case</code>, <code>wildcard</code>, <code>numeric</code> ranges, <code>exists</code>, <code>anything-but</code> (also with prefix/suffix), <code>cidr</code>, and <code>$or</code> across fields.</li>
</ul>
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
<ul>
<li><strong>Targets and input transformers</strong>: up to 5 targets per rule. An input transformer picks fields with JSONPath and builds the payload the target expects, so you don't need a glue Lambda just to reshape JSON.</li>
<li><strong>Retry policy + DLQ per target</strong>: classic targets retry with backoff for up to 24 hours / 185 attempts by default; tune both down for targets where stale events are useless. Errors like missing permissions or a deleted target skip retries and go straight to the DLQ. The DLQ must be a <em>standard</em> SQS queue in the <em>same region</em>; each message carries <code>ERROR_CODE</code>, <code>RULE_ARN</code>, <code>TARGET_ARN</code> and <code>RETRY_ATTEMPTS</code> attributes.</li>
<li><strong>Archive and replay</strong>: archive all events or a filtered subset; replay a time window back onto the bus after fixing a consumer.</li>
<li><strong>Schema registry</strong>: discovery infers schemas from live traffic and generates code bindings (Java, Python, TypeScript, Go).</li>
<li><strong>Pipes</strong>: one source (SQS, Kinesis, DynamoDB Streams, MSK, Amazon MQ...) → filter → optional enrichment (Lambda, Step Functions, API Gateway, API destination) → one target. Filtered-out records are not billed.</li>
<li><strong>Scheduler</strong>: <code>at()</code>, <code>rate()</code> and <code>cron()</code> schedules with time zones, flexible windows and its own retry/DLQ, scaling to millions of schedules. Classic "scheduled rules" still work but count against the 300-rule limit and have no time zone; use Scheduler for anything new.</li>
</ul>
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
<p>Quotas move; check the EventBridge quotas page and Service Quotas before you size anything.</p>`,
`<ul>
<li><strong>Buses</strong>: ה-bus ה-<code>default</code> מקבל events של שירותי AWS בחינם; buses מסוג <strong>custom</strong> נושאים את ה-domain events שלך (אחד לכל domain, למשל <code>orders</code>, לא אחד לכל צוות); buses מסוג <strong>partner</strong> מקבלים events של SaaS (Datadog, Zendesk, Auth0 ועוד).</li>
<li><strong>Event patterns</strong> מתאימים לפי שדות; כל שדה שלא הזכרת לא נבדק. ערכים בתוך מערך הם OR, ושדות שונים הם AND. מעבר להתאמה מדויקת יש <code>prefix</code>, <code>suffix</code>, <code>equals-ignore-case</code>, <code>wildcard</code>, טווחי <code>numeric</code>, <code>exists</code>, <code>anything-but</code> (גם עם prefix או suffix), <code>cidr</code>, ו-<code>$or</code> בין שדות.</li>
</ul>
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
<ul>
<li><strong>Targets ו-input transformers</strong>: עד 5 targets ל-rule. Input transformer בוחר שדות עם JSONPath ובונה את ה-payload שה-target מצפה לו, כך שלא צריך Lambda של "דבק" רק כדי לסדר JSON מחדש.</li>
<li><strong>Retry policy ו-DLQ לכל target</strong>: ב-Classic ה-targets מנסים שוב עם backoff עד 24 שעות או 185 ניסיונות כברירת מחדל; תוריד את שניהם ל-targets שבהם event ישן כבר לא שווה כלום. שגיאות כמו הרשאה חסרה או target שנמחק מדלגות על ה-retries והולכות ישר ל-DLQ. ה-DLQ חייב להיות SQS מסוג <em>standard</em> באותו <em>region</em>; כל הודעה בו נושאת את ה-attributes <code>ERROR_CODE</code>, <code>RULE_ARN</code>, <code>TARGET_ARN</code> ו-<code>RETRY_ATTEMPTS</code>.</li>
<li><strong>Archive ו-replay</strong>: שומרים את כל ה-events או תת-קבוצה מסוננת, ואחרי תיקון של consumer מנגנים חלון זמן בחזרה על ה-bus.</li>
<li><strong>Schema registry</strong>: ה-discovery מסיק schemas מהתעבורה החיה ומייצר code bindings (Java, Python, TypeScript, Go).</li>
<li><strong>Pipes</strong>: מקור אחד (SQS, Kinesis, DynamoDB Streams, MSK, Amazon MQ ועוד) ← filter ← enrichment אופציונלי (Lambda, Step Functions, API Gateway, API destination) ← target אחד. רשומות שסוננו החוצה לא מחויבות.</li>
<li><strong>Scheduler</strong>: schedules מסוג <code>at()</code>, <code>rate()</code> ו-<code>cron()</code> עם time zones, חלונות גמישים ו-retry ו-DLQ משלו, ומגיע למיליוני schedules. ה-"scheduled rules" הקלאסיים עדיין עובדים, אבל נספרים במגבלת 300 ה-rules ואין להם time zone; לכל דבר חדש משתמשים ב-Scheduler.</li>
</ul>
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
<p>ה-quotas זזים; תבדוק בעמוד ה-quotas של EventBridge וב-Service Quotas לפני שאתה מתכנן גודל.</p>`
      )
    },
    {
      h: t("Hands-on: create a bus, a rule with retries and a DLQ, a schedule and a pipe", "Hands-on: יוצרים bus, rule עם retries ו-DLQ, schedule ו-pipe"),
      body: t(
`<pre>aws events create-event-bus --name shop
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
<p>Terraform (the AWS provider still uses the old CloudWatch Events names):</p>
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
<p>Python producer: <code>PutEvents</code> is <strong>partial-success</strong>; a 200 response can still contain failed entries.</p>
<pre>import json, boto3
eb = boto3.client("events")
resp = eb.put_events(Entries=[{
    "EventBusName": "shop", "Source": "shop.orders", "DetailType": "OrderPlaced",
    "Detail": json.dumps({"orderId": "o-981", "total": 1250, "eventKey": "o-981:placed"}),
}])
failed = [e for e in resp["Entries"] if "ErrorCode" in e]
if failed:
    raise RuntimeError(f"retry {len(failed)} entries: {failed}")</pre>
<p>Before deploying a rule, test it: <code>aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json</code> returns <code>{"Result": true}</code> or <code>false</code>.</p>`,
`<pre>aws events create-event-bus --name shop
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
<p>ב-Terraform (ה-provider של AWS עדיין משתמש בשמות הישנים של CloudWatch Events):</p>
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
<p>Producer ב-Python: הקריאה ל-<code>PutEvents</code> היא <strong>partial-success</strong>; גם תשובת 200 יכולה להכיל entries שנכשלו.</p>
<pre>import json, boto3
eb = boto3.client("events")
resp = eb.put_events(Entries=[{
    "EventBusName": "shop", "Source": "shop.orders", "DetailType": "OrderPlaced",
    "Detail": json.dumps({"orderId": "o-981", "total": 1250, "eventKey": "o-981:placed"}),
}])
failed = [e for e in resp["Entries"] if "ErrorCode" in e]
if failed:
    raise RuntimeError(f"retry {len(failed)} entries: {failed}")</pre>
<p>לפני deploy של rule, תבדוק אותו: <code>aws events test-event-pattern --event file://event.json --event-pattern file://pattern.json</code> מחזיר <code>{"Result": true}</code> או <code>false</code>.</p>`
      )
    },
    {
      h: t("Security and networking: who may publish, who may receive", "אבטחה ורשת: מי מורשה לפרסם ומי מורשה לקבל"),
      body: t(
`<ul>
<li><strong>Publishing</strong> needs <code>events:PutEvents</code> on the bus ARN in the producer's IAM policy. Use the <code>events:source</code> and <code>events:detail-type</code> condition keys so the orders service can't publish <code>shop.payments</code> events.</li>
<li><strong>Delivering</strong>: for Lambda, SNS and SQS the target's <em>resource policy</em> must allow <code>events.amazonaws.com</code> (scope it with <code>aws:SourceArn</code> = the rule ARN). For Step Functions, Kinesis, ECS, API destinations and cross-account buses, the target uses an <strong>IAM role</strong> that EventBridge assumes.</li>
<li><strong>Cross-account</strong>: the receiving bus gets a resource policy (<code>aws events put-permission</code> or a full policy) allowing the sender account or your whole AWS Organization (<code>aws:PrincipalOrgID</code>); the sender adds a rule whose target is the other bus ARN plus a role. A common shape is hub and spoke: every account forwards to a central bus, central rules fan out. Events may not hop through a third account or third region; the DLQ error codes <code>THIRD_ACCOUNT_HOP_DETECTED</code> and <code>THIRD_REGION_HOP_DETECTED</code> tell you when you tried.</li>
<li><strong>Cross-region</strong>: a rule can target a bus in another region, which is how you build DR copies and global aggregation. Global endpoints add active/passive failover of PutEvents between two regions, driven by a Route 53 health check.</li>
<li><strong>Private networking</strong>: interface VPC endpoints exist for <code>events</code> (and <code>eventsv2</code> for the new bus), so producers in private subnets don't need a NAT gateway. API destinations can reach private HTTPS endpoints through <em>private connections</em> (VPC Lattice resource configurations; 20 per account by default).</li>
<li><strong>Encryption</strong>: events are encrypted at rest with an AWS owned key by default; you can choose a customer managed KMS key per bus, archive and connection. Do it for buses carrying personal data, and remember the KMS key policy must then allow EventBridge.</li>
<li><strong>API destination credentials</strong> (API key, basic, OAuth client credentials) live in a <em>connection</em>, which stores them in Secrets Manager for you. Never put tokens in an input transformer.</li>
</ul>
<blockquote>⚠️ Production tip: <code>PutEvents</code> to a bus name that doesn't exist returns HTTP 200 with <code>FailedEntryCount: 0</code> and the event is dropped. A typo in <code>EventBusName</code> in one environment looks like "the consumer is broken". Alarm on <code>MatchedEvents</code> per rule dropping to zero.</blockquote>`,
`<ul>
<li><strong>פרסום</strong> דורש <code>events:PutEvents</code> על ה-ARN של ה-bus ב-IAM policy של ה-producer. תשתמש ב-condition keys <code>events:source</code> ו-<code>events:detail-type</code> כדי ששירות ה-orders לא יוכל לפרסם events של <code>shop.payments</code>.</li>
<li><strong>מסירה</strong>: ב-Lambda, SNS ו-SQS ה-<em>resource policy</em> של ה-target חייב לאשר את <code>events.amazonaws.com</code> (ולהגביל עם <code>aws:SourceArn</code> ל-ARN של ה-rule). ב-Step Functions, Kinesis, ECS, API destinations ו-buses ב-account אחר, ה-target משתמש ב-<strong>IAM role</strong> ש-EventBridge מבצע לו assume.</li>
<li><strong>בין accounts</strong>: ה-bus המקבל מקבל resource policy (עם <code>aws events put-permission</code> או policy מלא) שמאשר את ה-account השולח או את כל ה-AWS Organization (<code>aws:PrincipalOrgID</code>); השולח מוסיף rule שה-target שלו הוא ה-ARN של ה-bus השני ו-role. מבנה נפוץ הוא hub and spoke: כל account מעביר ל-bus מרכזי, וה-rules המרכזיים עושים fan-out. אסור ל-event לעבור דרך account שלישי או region שלישי; קודי השגיאה <code>THIRD_ACCOUNT_HOP_DETECTED</code> ו-<code>THIRD_REGION_HOP_DETECTED</code> ב-DLQ יגידו לך שניסית.</li>
<li><strong>בין regions</strong>: rule יכול לשלוח ל-bus ב-region אחר, וכך בונים עותקי DR ואיסוף גלובלי. Global endpoints מוסיפים failover מסוג active/passive של PutEvents בין שני regions, על בסיס health check של Route 53.</li>
<li><strong>רשת פרטית</strong>: יש interface VPC endpoints ל-<code>events</code> (ול-<code>eventsv2</code> של ה-bus החדש), כך ש-producers ב-subnets פרטיים לא צריכים NAT gateway. API destinations יכולים להגיע ל-endpoints פרטיים ב-HTTPS דרך <em>private connections</em> (resource configurations של VPC Lattice; עד 20 ל-account כברירת מחדל).</li>
<li><strong>הצפנה</strong>: events מוצפנים at rest עם AWS owned key כברירת מחדל; אפשר לבחור customer managed KMS key לכל bus, archive ו-connection. תעשה את זה ל-buses שנושאים מידע אישי, ותזכור שה-key policy של KMS צריך אז לאשר את EventBridge.</li>
<li><strong>Credentials של API destination</strong> (API key, basic, OAuth client credentials) יושבים ב-<em>connection</em>, ששומר אותם בשבילך ב-Secrets Manager. אף פעם לא שמים tokens בתוך input transformer.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: <code>PutEvents</code> לשם bus שלא קיים מחזיר HTTP 200 עם <code>FailedEntryCount: 0</code>, וה-event נזרק. טעות הקלדה ב-<code>EventBusName</code> בסביבה אחת נראית כמו "ה-consumer שבור". תגדיר alarm על <code>MatchedEvents</code> של כל rule שיורד לאפס.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>Delivery semantics.</strong> Classic buses are <strong>at-least-once and unordered</strong>. Duplicates happen on internal retries, on producer retries after a timeout, and on every replay. Make consumers idempotent on a business key (<code>orderId</code> + event type, or an <code>eventKey</code> you put in <code>detail</code>), stored in a table with a conditional write; see <strong>pr-idempotency</strong>. If you need order per key, use the new Custom Event Bus with an event group per key, or Kinesis/SQS FIFO.</p>
<p><strong>Latency</strong> is usually well under a second end to end but not guaranteed; the <code>IngestionToInvocationStartLatency</code> metric shows it. Don't put EventBridge in a user-facing synchronous path.</p>
<p><strong>Throttling</strong> happens in two places: PutEvents (the producer gets <code>ThrottlingException</code>, so retry with backoff and batch up to 10 entries) and invocations (deliveries are delayed, then retried, then sent to the DLQ). A Lambda target with low reserved concurrency throttles <em>its own</em> deliveries and burns the retry budget.</p>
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
<p>The classic surprise bill: a 300 KB event is 5 chunks, so it costs 5 events; and a rule whose target publishes back onto the same bus with a pattern that matches its own output creates an infinite loop. Lambda's recursion detection catches loops through custom buses, but only for Lambda in the loop.</p>
<p><strong>Alert on:</strong> <code>FailedInvocations</code> &gt; 0, <code>InvocationsSentToDLQ</code> and the DLQ's <code>ApproximateNumberOfMessagesVisible</code>, <code>InvocationsFailedToBeSentToDLQ</code> (events truly lost), <code>ThrottledRules</code>, and <code>MatchedEvents</code> per critical rule falling to zero.</p>`,
`<p><strong>סמנטיקת מסירה.</strong> buses מסוג Classic הם <strong>at-least-once ובלי סדר</strong>. כפילויות קורות ב-retries פנימיים, ב-retries של ה-producer אחרי timeout, ובכל replay. תעשה את ה-consumers ל-idempotent לפי key עסקי (<code>orderId</code> ועוד סוג ה-event, או <code>eventKey</code> שאתה שם ב-<code>detail</code>), ששמור בטבלה עם conditional write; ראה <strong>pr-idempotency</strong>. אם צריך סדר לפי key, תשתמש ב-Custom Event Bus החדש עם event group לכל key, או ב-Kinesis או SQS FIFO.</p>
<p><strong>Latency</strong> בדרך כלל הרבה מתחת לשנייה מקצה לקצה, אבל לא מובטח; המטריקה <code>IngestionToInvocationStartLatency</code> מראה אותו. לא שמים את EventBridge במסלול סינכרוני מול משתמש.</p>
<p><strong>Throttling</strong> קורה בשני מקומות: ב-PutEvents (ה-producer מקבל <code>ThrottlingException</code>, אז עושים retry עם backoff ומאגדים עד 10 entries לבקשה) וב-invocations (המסירות מתעכבות, אחר כך נשלחות שוב, ובסוף הולכות ל-DLQ). target של Lambda עם reserved concurrency נמוך עושה throttle <em>למסירות של עצמו</em> ושורף את תקציב ה-retries.</p>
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
<p>החשבון המפתיע הקלאסי: event של 300 KB הוא 5 יחידות, אז הוא עולה כמו 5 events; ו-rule שה-target שלו מפרסם בחזרה לאותו bus עם pattern שתופס את הפלט של עצמו יוצר לולאה אינסופית. ה-recursion detection של Lambda תופס לולאות דרך custom buses, אבל רק כש-Lambda נמצאת בתוך הלולאה.</p>
<p><strong>Alerts שכדאי להגדיר:</strong> <code>FailedInvocations</code> מעל 0, <code>InvocationsSentToDLQ</code> ו-<code>ApproximateNumberOfMessagesVisible</code> של ה-DLQ, <code>InvocationsFailedToBeSentToDLQ</code> (events שאבדו באמת), <code>ThrottledRules</code>, ו-<code>MatchedEvents</code> של כל rule קריטי שיורד לאפס.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים אחרים"),
      body: t(
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>EventBridge bus + rules</td><td>Event Grid (system topics, custom topics, namespaces)</td><td>Eventarc (Standard and Advanced)</td><td>Event Grid speaks CloudEvents 1.0 natively and its namespaces add pull delivery and MQTT; Eventarc rides on Pub/Sub and targets Cloud Run, Workflows and GKE first</td></tr>
<tr><td>Retry policy + SQS DLQ per target</td><td>Retry policy + dead-letter to a Blob container</td><td>Pub/Sub retry + dead-letter topic</td><td>Event Grid defaults to 30 attempts within 24 hours</td></tr>
<tr><td>Archive and replay</td><td>No native replay on basic topics (use Event Hubs capture)</td><td>Pub/Sub seek to a timestamp or snapshot</td><td>Pub/Sub replay is per subscription</td></tr>
<tr><td>Pipes</td><td>Logic Apps or a Function</td><td>Eventarc Advanced pipelines</td><td>Pipes needs no code for filter + enrich</td></tr>
<tr><td>Scheduler</td><td>Logic Apps recurrence, Functions timer trigger</td><td>Cloud Scheduler</td><td>EventBridge Scheduler handles millions of one-off <code>at()</code> schedules</td></tr>
</table>
<p><strong>Migrating from Azure Event Grid:</strong> topics map to custom buses and subscriptions with advanced filters map to rules with patterns. Your consumers' CloudEvents parsing must change: EventBridge uses its own envelope (<code>source</code>, <code>detail-type</code>, <code>detail</code>), so either translate with an input transformer or wrap your payload in <code>detail</code>. Webhook validation handshakes disappear; API destinations call your endpoint with credentials from a connection instead.</p>`,
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל המרכזי</th></tr>
<tr><td>EventBridge bus ו-rules</td><td>Event Grid (system topics, custom topics, namespaces)</td><td>Eventarc (Standard ו-Advanced)</td><td>Event Grid מדבר CloudEvents 1.0 באופן טבעי, וה-namespaces שלו מוסיפים pull delivery ו-MQTT; Eventarc רוכב על Pub/Sub ומכוון קודם כל ל-Cloud Run, Workflows ו-GKE</td></tr>
<tr><td>Retry policy ו-SQS DLQ לכל target</td><td>Retry policy ו-dead-letter ל-Blob container</td><td>Retry של Pub/Sub ו-dead-letter topic</td><td>ב-Event Grid ברירת המחדל היא 30 ניסיונות בתוך 24 שעות</td></tr>
<tr><td>Archive ו-replay</td><td>אין replay מובנה ב-topics בסיסיים (משתמשים ב-capture של Event Hubs)</td><td>Seek של Pub/Sub ל-timestamp או snapshot</td><td>ב-Pub/Sub ה-replay הוא לכל subscription</td></tr>
<tr><td>Pipes</td><td>Logic Apps או Function</td><td>Pipelines של Eventarc Advanced</td><td>ב-Pipes לא צריך קוד בשביל filter ו-enrichment</td></tr>
<tr><td>Scheduler</td><td>Recurrence של Logic Apps, timer trigger של Functions</td><td>Cloud Scheduler</td><td>EventBridge Scheduler מחזיק מיליוני schedules חד-פעמיים מסוג <code>at()</code></td></tr>
</table>
<p><strong>מעבר מ-Azure Event Grid:</strong> topics הופכים ל-custom buses, ו-subscriptions עם advanced filters הופכים ל-rules עם patterns. הפענוח של CloudEvents אצל ה-consumers חייב להשתנות: ל-EventBridge יש מעטפה משלו (<code>source</code>, <code>detail-type</code>, <code>detail</code>), אז או שמתרגמים עם input transformer או שעוטפים את ה-payload בתוך <code>detail</code>. ה-handshake של אימות webhook נעלם; במקומו API destinations קוראים ל-endpoint שלך עם credentials מתוך connection.</p>`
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
  analogy: t(
    "Lambda is a hall of identical single-person phone booths that appear on demand. Each caller gets their own booth for the length of one call (one request per environment). If a booth was used a minute ago it's still warm and the caller starts talking immediately; a brand-new booth has to be assembled first (cold start). The hall manager caps how many booths can exist at once (concurrency) and how fast new ones can be built (scaling rate). You pay per call and per minute of booth time, scaled by booth size, and nothing when the hall is empty.",
    "Lambda זה אולם של תאי טלפון זהים לאדם אחד שמופיעים לפי דרישה. כל מתקשר מקבל תא משלו למשך שיחה אחת (בקשה אחת ל-environment). אם התא היה בשימוש לפני דקה הוא עדיין חם והמתקשר מתחיל לדבר מיד; תא חדש לגמרי צריך קודם להרכיב (cold start). מנהל האולם מגביל כמה תאים יכולים להתקיים בבת אחת (concurrency) וכמה מהר אפשר לבנות חדשים (scaling rate). משלמים לפי שיחה ולפי דקת תא, כפול גודל התא, ולא משלמים כלום כשהאולם ריק."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>cloud-serverless</strong> explained FaaS and cold starts across clouds and <strong>faas-vs-container-serverless</strong> compared Lambda with Cloud Run and Fargate. This lesson is how Lambda behaves in production: invocation types, limits, concurrency, networking and the bill.</p>
<p>Use Lambda for event glue and spiky work: S3 uploads, queue consumers, EventBridge targets, API backends with uneven traffic, scheduled jobs, stream processing. Each execution environment handles <strong>one request at a time</strong>, is reused while warm, and is frozen between requests.</p>
<p><strong>The Lambda family in 2026.</strong> The docs now call the classic model <strong>Event Functions</strong>. Next to it: <strong>Lambda Managed Instances</strong> (your functions run on EC2 instances Lambda manages in your account, many concurrent requests per environment, EC2 pricing plus a management fee), <strong>durable functions</strong> (long multi-step executions with checkpoints), and newer HTTP-server and micro-VM compute types. Unless stated otherwise, everything below is about Event Functions.</p>
<table>
<tr><th>Pick Lambda when...</th><th>Pick something else when...</th></tr>
<tr><td>Traffic is bursty or idle most of the day</td><td>Steady high load 24/7: ECS/Fargate, EKS, or Lambda Managed Instances (see <strong>math-cost-arithmetic</strong> for the crossover)</td></tr>
<tr><td>The work is event-driven and finishes in seconds to minutes</td><td>Long-running connections (WebSockets held for hours, gRPC streams): containers</td></tr>
<tr><td>You want zero servers to patch and per-request billing</td><td>You need GPUs, more than 10 GB of memory or local state between requests: containers or Managed Instances</td></tr>
</table>`,
`<p>השיעור <strong>cloud-serverless</strong> הסביר FaaS ו-cold starts בין העננים, ו-<strong>faas-vs-container-serverless</strong> השווה את Lambda ל-Cloud Run ול-Fargate. השיעור הזה עוסק באיך Lambda מתנהגת בפרודקשן: סוגי invocation, מגבלות, concurrency, רשת והחשבון.</p>
<p>משתמשים ב-Lambda בתור "דבק" בין events ולעבודה קופצנית: העלאות ל-S3, consumers של queues, targets של EventBridge, API backends עם תעבורה לא אחידה, jobs מתוזמנים ועיבוד streams. כל execution environment מטפל ב-<strong>בקשה אחת בכל פעם</strong>, עובר שימוש חוזר כל עוד הוא חם, ומוקפא בין בקשות.</p>
<p><strong>המשפחה של Lambda ב-2026.</strong> התיעוד קורא היום למודל הקלאסי <strong>Event Functions</strong>. לידו יש <strong>Lambda Managed Instances</strong> (הפונקציות רצות על EC2 instances ש-Lambda מנהלת בתוך ה-account שלך, הרבה בקשות במקביל לכל environment, מחיר של EC2 ועוד דמי ניהול), <strong>durable functions</strong> (הרצות ארוכות מרובות שלבים עם checkpoints), וסוגי compute חדשים לשרתי HTTP ול-micro-VMs. אלא אם נאמר אחרת, כל מה שבהמשך מתייחס ל-Event Functions.</p>
<table>
<tr><th>בוחרים Lambda כש...</th><th>בוחרים משהו אחר כש...</th></tr>
<tr><td>התעבורה קופצנית או שקטה רוב היום</td><td>עומס גבוה ויציב 24/7: ECS/Fargate, EKS או Lambda Managed Instances (נקודת החיתוך ב-<strong>math-cost-arithmetic</strong>)</td></tr>
<tr><td>העבודה מונעת על ידי events ומסתיימת בשניות עד דקות</td><td>חיבורים ארוכים (WebSockets פתוחים שעות, gRPC streams): קונטיינרים</td></tr>
<tr><td>רוצים אפס שרתים לעדכן וחיוב לפי בקשה</td><td>צריך GPUs, יותר מ-10 GB זיכרון או state מקומי בין בקשות: קונטיינרים או Managed Instances</td></tr>
</table>`
      )
    },
    {
      h: t("The core model: invocation types and the limits that bite", "מודל הליבה: סוגי invocation והמגבלות שכואבות"),
      body: t(
`<table>
<tr><th>Invocation type</th><th>Who</th><th>Retries and failures</th></tr>
<tr><td><strong>Synchronous</strong> (<code>RequestResponse</code>)</td><td>API Gateway, ALB, function URLs, SDK <code>invoke</code>, Cognito</td><td>No Lambda retries; the caller gets the error (or a 429 on throttle) and decides</td></tr>
<tr><td><strong>Asynchronous</strong> (<code>Event</code>)</td><td>S3, SNS, EventBridge, SES, CLI with <code>--invocation-type Event</code></td><td>Lambda queues the event and retries function errors <strong>2 more times</strong> (1 min, then 2 min apart); throttles and 5xx are retried for up to <strong>6 hours</strong>. Then on-failure destination or DLQ, else dropped. Tune with <code>MaximumRetryAttempts</code> (0-2) and <code>MaximumEventAgeInSeconds</code></td></tr>
<tr><td><strong>Event source mapping</strong> (poller)</td><td>SQS, Kinesis, DynamoDB Streams, MSK/Kafka, MQ, DocumentDB</td><td>Lambda polls and sends batches. SQS: a failed batch returns to the queue (visibility timeout, then the queue's redrive DLQ). Streams: retried until success or record expiry, <strong>blocking the shard</strong> unless you set bisect, max retries, max record age and an on-failure destination</td></tr>
</table>
<p>For batches, return <strong>partial batch failures</strong> (<code>ReportBatchItemFailures</code>) so one bad message doesn't make the whole batch of 10 run again.</p>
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
</table>`,
`<table>
<tr><th>סוג invocation</th><th>מי</th><th>Retries וכשלונות</th></tr>
<tr><td><strong>סינכרוני</strong> (<code>RequestResponse</code>)</td><td>API Gateway, ALB, function URLs, <code>invoke</code> מה-SDK, Cognito</td><td>אין retries של Lambda; הקורא מקבל את השגיאה (או 429 ב-throttle) ומחליט</td></tr>
<tr><td><strong>אסינכרוני</strong> (<code>Event</code>)</td><td>S3, SNS, EventBridge, SES, CLI עם <code>--invocation-type Event</code></td><td>Lambda מכניסה את ה-event לתור ומנסה שוב שגיאות של הפונקציה <strong>עוד 2 פעמים</strong> (אחרי דקה ואז אחרי 2 דקות); על throttles ושגיאות 5xx היא מנסה עד <strong>6 שעות</strong>. אחר כך on-failure destination או DLQ, ואחרת ה-event נזרק. מכווננים עם <code>MaximumRetryAttempts</code> (בין 0 ל-2) ו-<code>MaximumEventAgeInSeconds</code></td></tr>
<tr><td><strong>Event source mapping</strong> (poller)</td><td>SQS, Kinesis, DynamoDB Streams, MSK/Kafka, MQ, DocumentDB</td><td>Lambda מושכת ושולחת batches. ב-SQS batch שנכשל חוזר לתור (visibility timeout, ואז ה-DLQ של ה-redrive של התור). ב-streams מנסים שוב עד הצלחה או עד שהרשומה פגה, <strong>וה-shard נחסם</strong> אלא אם הגדרת bisect, מקסימום retries, גיל רשומה מקסימלי ו-on-failure destination</td></tr>
</table>
<p>ב-batches מחזירים <strong>partial batch failures</strong> (<code>ReportBatchItemFailures</code>), כדי שהודעה רעה אחת לא תגרום לכל ה-batch של 10 לרוץ שוב.</p>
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
</table>`
      )
    },
    {
      h: t("Hands-on: create, invoke, wire a queue, set concurrency", "Hands-on: יוצרים, מפעילים, מחברים queue ומגדירים concurrency"),
      body: t(
`<pre>aws lambda create-function --function-name resize-image \\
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
<p>The <code>REPORT</code> line is your profiler: if <code>Max Memory Used</code> is far below <code>Memory Size</code> and the function is CPU-bound, more memory may still be <em>cheaper</em> because it runs faster. Since August 2025 the init phase is billed for on-demand functions too, which is why <code>Billed Duration</code> includes the 413 ms init.</p>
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
<p>Handler with Powertools for AWS Lambda (structured logs, partial batch responses):</p>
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
                                    processor=processor, context=context)</pre>`,
`<pre>aws lambda create-function --function-name resize-image \\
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
<p>שורת ה-<code>REPORT</code> היא ה-profiler שלך: אם <code>Max Memory Used</code> רחוק מתחת ל-<code>Memory Size</code> והפונקציה חסומה על CPU, יותר זיכרון עדיין יכול להיות <em>זול יותר</em> כי היא רצה מהר יותר. מאוגוסט 2025 גם שלב ה-init מחויב בפונקציות on-demand, ולכן ה-<code>Billed Duration</code> כולל את 413 ה-ms של ה-init.</p>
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
<p>Handler עם Powertools for AWS Lambda (לוגים מובנים ו-partial batch responses):</p>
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
                                    processor=processor, context=context)</pre>`
      )
    },
    {
      h: t("Security and networking: roles, VPC, secrets, recursion", "אבטחה ורשת: roles, VPC, secrets ולולאות"),
      body: t(
`<ul>
<li><strong>Two policies, two directions.</strong> The <em>execution role</em> is what your code can do (read S3, write DynamoDB); one role per function, least privilege (see <strong>cloud-aws-iam-deep</strong>). The <em>resource-based policy</em> is who may invoke the function (<code>aws lambda add-permission</code>, scoped with <code>SourceArn</code> and <code>SourceAccount</code>).</li>
<li><strong>Function URLs</strong> with <code>AuthType NONE</code> are public on the internet. Use <code>AWS_IAM</code>, or put API Gateway or CloudFront with origin access control in front.</li>
<li><strong>VPC networking</strong>: attaching a function to a VPC creates <strong>Hyperplane ENIs</strong>, one per unique subnet + security group combination, shared by all environments of functions with that combination and created when you create or update the function (not per invocation, which is why the old 10-second VPC cold starts are gone). The function gets no public IP: to reach the internet it needs a NAT gateway; to reach AWS APIs cheaply use VPC endpoints (S3/DynamoDB gateway endpoints are free). ENIs count against the VPC's ENI quota and take subnet IPs.</li>
<li><strong>Environment variables</strong> are encrypted at rest with the <code>aws/lambda</code> AWS managed key, or a customer managed key via <code>KMSKeyArn</code>. Anyone with <code>lambda:GetFunctionConfiguration</code> sees them in plaintext, so don't put secrets there. Read secrets at init from Secrets Manager or Parameter Store and cache them; the <em>AWS Parameters and Secrets Lambda Extension</em> does the caching over a local HTTP port (see <strong>aws-kms-secrets-manager</strong>).</li>
<li><strong>Recursive loop detection</strong> is on by default: when the same event chain invokes a function about 16 times through SQS, SNS, S3 or EventBridge custom buses (or Lambda-to-Lambda), Lambda stops the next invocation, emits <code>RecursiveInvocationsDropped</code> and emails the account contacts. Loops through DynamoDB or other services are <em>not</em> detected. Opt out only for intentional recursion with <code>put-function-recursion-config --recursive-loop Allow</code>.</li>
<li><strong>Code signing</strong> (Signer profiles) blocks unsigned deployments; <strong>runtime deprecation</strong> blocks updates and then creates on old runtimes, so keep runtimes current.</li>
</ul>
<blockquote>⚠️ Production tip: a Lambda in a VPC that "suddenly can't reach Stripe" almost always lives in a subnet whose route table has no NAT gateway route. Check the route table of every subnet in <code>vpc_config</code>, not just one.</blockquote>`,
`<ul>
<li><strong>שני policies, שני כיוונים.</strong> ה-<em>execution role</em> הוא מה שהקוד שלך יכול לעשות (לקרוא מ-S3, לכתוב ל-DynamoDB); role אחד לכל פונקציה, עם least privilege (ראה <strong>cloud-aws-iam-deep</strong>). ה-<em>resource-based policy</em> קובע מי רשאי להפעיל את הפונקציה (<code>aws lambda add-permission</code>, מוגבל עם <code>SourceArn</code> ו-<code>SourceAccount</code>).</li>
<li><strong>Function URLs</strong> עם <code>AuthType NONE</code> פתוחים לכל האינטרנט. משתמשים ב-<code>AWS_IAM</code>, או שמים מלפנים API Gateway או CloudFront עם origin access control.</li>
<li><strong>רשת ב-VPC</strong>: חיבור פונקציה ל-VPC יוצר <strong>Hyperplane ENIs</strong>, אחד לכל צירוף ייחודי של subnet ו-security group, משותף לכל ה-environments של הפונקציות עם אותו צירוף, ונוצר כשיוצרים או מעדכנים את הפונקציה (לא בכל invocation, ולכן ה-cold starts של 10 שניות ב-VPC נעלמו). לפונקציה אין IP ציבורי: כדי להגיע לאינטרנט היא צריכה NAT gateway, וכדי להגיע ל-APIs של AWS בזול משתמשים ב-VPC endpoints (ה-gateway endpoints של S3 ו-DynamoDB בחינם). ה-ENIs נספרים ב-quota של ה-VPC ותופסים כתובות IP ב-subnet.</li>
<li><strong>משתני סביבה</strong> מוצפנים at rest עם ה-AWS managed key בשם <code>aws/lambda</code>, או עם customer managed key דרך <code>KMSKeyArn</code>. כל מי שיש לו <code>lambda:GetFunctionConfiguration</code> רואה אותם כטקסט גלוי, אז לא שמים שם secrets. קוראים secrets ב-init מ-Secrets Manager או מ-Parameter Store ושומרים ב-cache; ה-<em>AWS Parameters and Secrets Lambda Extension</em> עושה את ה-cache דרך פורט HTTP מקומי (ראה <strong>aws-kms-secrets-manager</strong>).</li>
<li><strong>זיהוי לולאות רקורסיביות</strong> דלוק כברירת מחדל: כשאותה שרשרת events מפעילה פונקציה בערך 16 פעמים דרך SQS, SNS, S3 או custom buses של EventBridge (או Lambda שקוראת ל-Lambda), Lambda עוצרת את ה-invocation הבא, מפיקה <code>RecursiveInvocationsDropped</code> ושולחת מייל לאנשי הקשר של ה-account. לולאות דרך DynamoDB או שירותים אחרים <em>לא</em> מזוהות. מבטלים רק לרקורסיה מכוונת, עם <code>put-function-recursion-config --recursive-loop Allow</code>.</li>
<li><strong>Code signing</strong> (פרופילים של Signer) חוסם deploy של קוד לא חתום; <strong>runtime deprecation</strong> חוסם קודם עדכונים ואחר כך יצירה על runtimes ישנים, אז תשמור את ה-runtimes מעודכנים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: Lambda ב-VPC ש"פתאום לא מגיעה ל-Stripe" כמעט תמיד יושבת ב-subnet שאין ב-route table שלו route ל-NAT gateway. תבדוק את ה-route table של כל subnet ב-<code>vpc_config</code>, לא רק של אחד.</blockquote>`
      )
    },
    {
      h: t("Scale, cold starts, reliability and cost", "Scale, cold starts, אמינות ועלות"),
      body: t(
`<p><strong>Concurrency = requests per second × average duration in seconds.</strong> 2,000 RPS at 250 ms needs 500 concurrent environments. Throttles (429) start when you hit the account limit (shared by every function in the region) or the scaling rate.</p>
<ul>
<li><strong>Reserved concurrency</strong> both guarantees and caps a function's share (free). Use it to protect critical functions from noisy neighbours and to stop a consumer from opening 1,000 DB connections. Setting it to 0 is the emergency "off switch".</li>
<li><strong>Provisioned concurrency</strong> keeps N environments initialized on a version or alias (billed while allocated). Use it for latency-sensitive endpoints with predictable peaks; schedule it with Application Auto Scaling.</li>
<li><strong>SnapStart</strong> snapshots the initialized micro-VM at publish time and resumes from it. Supported on <strong>Java 11+, Python 3.12+ and .NET 8+</strong> (not Node.js or OS-only runtimes); only on published versions; not combinable with provisioned concurrency, EFS or <code>/tmp</code> above 512 MB. Free for Java; Python and .NET pay for snapshot caching and each restore. Anything unique generated at init (random seeds, IDs, credentials) is shared by every restored copy; regenerate it in a runtime hook.</li>
<li><strong>Cold start levers</strong> without paying: smaller packages, lazy imports, arm64, SDK clients created once at init, no heavy frameworks in the handler path.</li>
<li><strong>Layers vs container images</strong>: layers (zip, 250 MB total) share libraries between functions but are a versioning headache; container images (10 GB) suit ML libraries and native dependencies and are cached aggressively, so they don't cold start much slower.</li>
</ul>
<table>
<tr><th>Price (us-east-1, as of 2026)</th><th>Amount</th></tr>
<tr><td>Requests</td><td>$0.20 per million</td></tr>
<tr><td>Duration x86</td><td>$0.0000166667 per GB-second; <strong>arm64 (Graviton) about 20% less</strong> per GB-second and often faster</td></tr>
<tr><td>Free tier</td><td>1 million requests + 400,000 GB-seconds per month</td></tr>
<tr><td>Provisioned concurrency</td><td>$0.0000041667 per GB-second allocated + $0.0000097222 per GB-second of duration</td></tr>
<tr><td><code>/tmp</code> above 512 MB</td><td>$0.0000000309 per GB-second</td></tr>
<tr><td>Lambda Managed Instances</td><td>$0.20 per million requests + EC2 instance price + 15% management fee (Savings Plans apply to the EC2 part)</td></tr>
</table>
<p>Example: 30 million requests/month, 1 GB, 200 ms → 6 million GB-s ≈ $100 + $6 requests. The same load as a steady 24/7 stream is where containers or Managed Instances win; <strong>math-cost-arithmetic</strong> walks through the crossover. The classic surprise bills: a recursive loop, a stream consumer retrying a poison record for days, and CloudWatch Logs ingestion that costs more than the Lambda itself (set log retention and log level).</p>
<p><strong>Alert on:</strong> <code>Throttles</code>, <code>Errors</code> / <code>Invocations</code> ratio, <code>Duration</code> p99 vs timeout, <code>ConcurrentExecutions</code> vs the account limit, <code>IteratorAge</code> for streams, <code>AsyncEventAge</code> and <code>DeadLetterErrors</code> / destination delivery failures, and <code>RecursiveInvocationsDropped</code>.</p>`,
`<p><strong>Concurrency = בקשות בשנייה × משך ממוצע בשניות.</strong> 2,000 RPS ב-250 ms צריכים 500 environments במקביל. Throttles (429) מתחילים כשמגיעים למגבלת ה-account (שמשותפת לכל הפונקציות ב-region) או לקצב ה-scaling.</p>
<ul>
<li><strong>Reserved concurrency</strong> גם מבטיח וגם מגביל את החלק של פונקציה (בחינם). משתמשים בזה כדי להגן על פונקציות קריטיות משכנים רועשים, וכדי למנוע מ-consumer לפתוח 1,000 חיבורי DB. ערך 0 הוא "מתג הכיבוי" לחירום.</li>
<li><strong>Provisioned concurrency</strong> מחזיק N environments מאותחלים על version או alias (מחויב כל זמן שהוא מוקצה). משתמשים בזה ל-endpoints רגישים ל-latency עם שיאים צפויים, ומתזמנים עם Application Auto Scaling.</li>
<li><strong>SnapStart</strong> לוקח snapshot של ה-micro-VM המאותחל בזמן publish וממשיך ממנו. נתמך ב-<strong>Java 11+, Python 3.12+ ו-.NET 8+</strong> (לא ב-Node.js ולא ב-runtimes של OS בלבד); רק על versions שפורסמו; אי אפשר לשלב עם provisioned concurrency, EFS או <code>/tmp</code> מעל 512 MB. ב-Java זה בחינם; ב-Python וב-.NET משלמים על ה-cache של ה-snapshot ועל כל restore. כל דבר ייחודי שנוצר ב-init (random seeds, IDs, credentials) משותף לכל העותקים המשוחזרים, אז מייצרים אותו מחדש ב-runtime hook.</li>
<li><strong>מנופים ל-cold start</strong> בלי לשלם: חבילות קטנות יותר, imports עצלים, arm64, SDK clients שנוצרים פעם אחת ב-init, ובלי frameworks כבדים במסלול של ה-handler.</li>
<li><strong>Layers מול container images</strong>: layers (zip, 250 MB בסך הכל) משתפים ספריות בין פונקציות אבל הם כאב ראש של גרסאות; container images (10 GB) מתאימים לספריות ML ולתלויות native, ונשמרים ב-cache בצורה אגרסיבית, אז ה-cold start שלהם לא הרבה יותר איטי.</li>
</ul>
<table>
<tr><th>מחיר (us-east-1, נכון ל-2026)</th><th>סכום</th></tr>
<tr><td>בקשות</td><td>$0.20 למיליון</td></tr>
<tr><td>Duration ב-x86</td><td>$0.0000166667 ל-GB-second; <strong>arm64 (Graviton) זול בכ-20%</strong> ל-GB-second ולעתים קרובות גם מהיר יותר</td></tr>
<tr><td>Free tier</td><td>מיליון בקשות ועוד 400,000 GB-seconds בחודש</td></tr>
<tr><td>Provisioned concurrency</td><td>$0.0000041667 ל-GB-second מוקצה ועוד $0.0000097222 ל-GB-second של duration</td></tr>
<tr><td><code>/tmp</code> מעל 512 MB</td><td>$0.0000000309 ל-GB-second</td></tr>
<tr><td>Lambda Managed Instances</td><td>$0.20 למיליון בקשות ועוד מחיר ה-EC2 instance ועוד 15% דמי ניהול (Savings Plans חלים על החלק של EC2)</td></tr>
</table>
<p>דוגמה: 30 מיליון בקשות בחודש, 1 GB, 200 ms ← 6 מיליון GB-s, כלומר בערך $100 ועוד $6 על בקשות. אותו עומס כזרם יציב 24/7 הוא בדיוק המקום שבו קונטיינרים או Managed Instances מנצחים; <strong>math-cost-arithmetic</strong> עובר על נקודת החיתוך. החשבונות המפתיעים הקלאסיים: לולאה רקורסיבית, consumer של stream שמנסה רשומה רעילה במשך ימים, ו-ingestion של CloudWatch Logs שעולה יותר מה-Lambda עצמה (תגדיר log retention ו-log level).</p>
<p><strong>Alerts שכדאי להגדיר:</strong> <code>Throttles</code>, היחס בין <code>Errors</code> ל-<code>Invocations</code>, <code>Duration</code> p99 מול ה-timeout, <code>ConcurrentExecutions</code> מול מגבלת ה-account, <code>IteratorAge</code> ב-streams, <code>AsyncEventAge</code> ו-<code>DeadLetterErrors</code> או כשלונות מסירה ל-destination, ו-<code>RecursiveInvocationsDropped</code>.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים אחרים"),
      body: t(
`<table>
<tr><th>AWS Lambda</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Event Functions (1 request per environment)</td><td>Azure Functions, Flex Consumption plan</td><td>Cloud Run functions</td><td>Azure Flex and Cloud Run run many concurrent requests per instance, so fewer cold starts and DB connections per unit of load</td></tr>
<tr><td>Reserved / provisioned concurrency</td><td>Maximum instance count / always-ready instances</td><td><code>max-instances</code> / <code>min-instances</code></td><td>Same ideas, different names</td></tr>
<tr><td>Event source mappings (SQS, Kinesis...)</td><td>Triggers and bindings (Service Bus, Event Hubs...)</td><td>Eventarc triggers, Pub/Sub push</td><td>Azure bindings also write outputs declaratively</td></tr>
<tr><td>Lambda Managed Instances</td><td>Functions on App Service / Premium plans</td><td>Cloud Run with instance-based billing</td><td>Pay for capacity, not per invocation</td></tr>
<tr><td>Step Functions / durable functions</td><td>Durable Functions</td><td>Workflows</td><td>Azure Durable Functions are code-first orchestrations; Step Functions are state machines</td></tr>
</table>
<p><strong>Migrating from Azure Functions:</strong> bindings don't exist in Lambda, so output bindings become explicit SDK calls in your code; a Service Bus trigger becomes an SQS event source mapping with partial batch responses; <code>host.json</code> concurrency settings become reserved concurrency and <code>MaximumConcurrency</code> on the mapping. Expect more environments for the same load because each one handles a single request.</p>`,
`<table>
<tr><th>AWS Lambda</th><th>Azure</th><th>GCP</th><th>ההבדל המרכזי</th></tr>
<tr><td>Event Functions (בקשה אחת ל-environment)</td><td>Azure Functions בתוכנית Flex Consumption</td><td>Cloud Run functions</td><td>ב-Azure Flex וב-Cloud Run כל instance מריץ הרבה בקשות במקביל, אז יש פחות cold starts ופחות חיבורי DB לכל יחידת עומס</td></tr>
<tr><td>Reserved ו-provisioned concurrency</td><td>Maximum instance count ו-always-ready instances</td><td><code>max-instances</code> ו-<code>min-instances</code></td><td>אותם רעיונות, שמות אחרים</td></tr>
<tr><td>Event source mappings (SQS, Kinesis ועוד)</td><td>Triggers ו-bindings (Service Bus, Event Hubs ועוד)</td><td>Eventarc triggers, Pub/Sub push</td><td>ב-Azure ה-bindings גם כותבים פלט בצורה הצהרתית</td></tr>
<tr><td>Lambda Managed Instances</td><td>Functions על App Service או Premium plans</td><td>Cloud Run עם instance-based billing</td><td>משלמים על קיבולת, לא לפי invocation</td></tr>
<tr><td>Step Functions ו-durable functions</td><td>Durable Functions</td><td>Workflows</td><td>Durable Functions של Azure הם orchestrations בקוד; Step Functions הם state machines</td></tr>
</table>
<p><strong>מעבר מ-Azure Functions:</strong> ב-Lambda אין bindings, אז output bindings הופכים לקריאות SDK מפורשות בקוד; trigger של Service Bus הופך ל-event source mapping של SQS עם partial batch responses; הגדרות ה-concurrency ב-<code>host.json</code> הופכות ל-reserved concurrency ול-<code>MaximumConcurrency</code> על ה-mapping. תצפה ליותר environments לאותו עומס, כי כל אחד מטפל בבקשה אחת.</p>`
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
  analogy: t(
    "KMS is a bank vault with a clerk: your master keys never leave the vault; you hand the clerk a small locked box (a data key) to open or seal, and the vault's rulebook on the door (key policy) decides who may ask, before any company badge (IAM) counts. Secrets Manager is the safe-deposit box service that also changes the lock combination on schedule and tells the people who need it. Parameter Store is the office noticeboard with a few locked drawers: perfect for settings, fine for a password or two, but nobody comes round to change the locks.",
    "KMS הוא כספת בנק עם פקיד: ה-master keys שלך אף פעם לא יוצאים מהכספת; אתה נותן לפקיד קופסה קטנה נעולה (data key) לפתוח או לנעול, וספר החוקים שתלוי על דלת הכספת (key policy) קובע מי רשאי לבקש, עוד לפני שתג העובד של החברה (IAM) נחשב. Secrets Manager הוא שירות הכספות האישיות שגם מחליף את הקוד של המנעול לפי לוח זמנים ומעדכן את מי שצריך. Parameter Store הוא לוח המודעות של המשרד עם כמה מגירות נעולות: מושלם להגדרות, בסדר לסיסמה או שתיים, אבל אף אחד לא עובר להחליף מנעולים."
  ),
  sections: [
    {
      h: t("What it is and when to use which", "מה זה ומתי להשתמש במה"),
      body: t(
`<p><strong>cloud-secrets-management</strong> covered the principles (no secrets in Git, short-lived credentials, rotation, vaults across clouds) and <strong>crypto-encryption-practice</strong> the crypto basics. This lesson is the AWS implementation: three services that are often confused.</p>
<table>
<tr><th>Need</th><th>Use</th><th>Why not the others</th></tr>
<tr><td>Encrypt data at rest in S3, EBS, RDS, DynamoDB with keys you control and audit</td><td><strong>KMS</strong> (customer managed key)</td><td>Secrets Manager and Parameter Store store values; they don't encrypt your data</td></tr>
<tr><td>Database passwords, API keys, OAuth client secrets that must rotate or be shared across accounts</td><td><strong>Secrets Manager</strong></td><td>Parameter Store has no rotation and no resource policies</td></tr>
<tr><td>Feature flags, endpoints, config trees per environment, a few static secrets</td><td><strong>Parameter Store</strong> (String, StringList, SecureString)</td><td>Secrets Manager costs $0.40 per secret per month; 300 config values = $120/month for nothing</td></tr>
<tr><td>Sign JWTs, documents or code with a key that never leaves the HSM</td><td><strong>KMS asymmetric key</strong> (RSA, ECC, ML-DSA)</td><td>A private key in a secret can be read and copied</td></tr>
</table>
<p>Rule of thumb: <em>KMS protects data, Secrets Manager protects credentials that change, Parameter Store holds configuration.</em> Both Secrets Manager and Parameter Store SecureString use KMS underneath.</p>`,
`<p>השיעור <strong>cloud-secrets-management</strong> כיסה את העקרונות (בלי secrets ב-Git, credentials קצרי חיים, rotation, vaults בין עננים), ו-<strong>crypto-encryption-practice</strong> כיסה את יסודות הקריפטו. השיעור הזה הוא המימוש ב-AWS: שלושה שירותים שמתבלבלים ביניהם הרבה.</p>
<table>
<tr><th>צורך</th><th>משתמשים ב-</th><th>למה לא באחרים</th></tr>
<tr><td>להצפין מידע at rest ב-S3, EBS, RDS, DynamoDB עם keys שאתה שולט בהם ועושה להם audit</td><td><strong>KMS</strong> (customer managed key)</td><td>Secrets Manager ו-Parameter Store שומרים ערכים; הם לא מצפינים את המידע שלך</td></tr>
<tr><td>סיסמאות DB, API keys, OAuth client secrets שצריכים rotation או שיתוף בין accounts</td><td><strong>Secrets Manager</strong></td><td>ב-Parameter Store אין rotation ואין resource policies</td></tr>
<tr><td>Feature flags, endpoints, עצי config לכל סביבה, כמה secrets סטטיים</td><td><strong>Parameter Store</strong> (String, StringList, SecureString)</td><td>Secrets Manager עולה $0.40 ל-secret לחודש; 300 ערכי config = $120 בחודש על כלום</td></tr>
<tr><td>לחתום JWTs, מסמכים או קוד עם key שאף פעם לא יוצא מה-HSM</td><td><strong>KMS asymmetric key</strong> (RSA, ECC, ML-DSA)</td><td>private key שיושב ב-secret אפשר לקרוא ולהעתיק</td></tr>
</table>
<p>כלל אצבע: <em>KMS מגן על מידע, Secrets Manager מגן על credentials שמשתנים, ו-Parameter Store מחזיק configuration.</em> גם Secrets Manager וגם SecureString של Parameter Store משתמשים ב-KMS מתחת.</p>`
      )
    },
    {
      h: t("KMS core model: key types, envelope encryption, policies, rotation, quotas", "מודל הליבה של KMS: סוגי keys, envelope encryption, policies, rotation ו-quotas"),
      body: t(
`<ul>
<li><strong>Who owns the key</strong>: <em>AWS owned</em> keys (used by services internally, invisible, free, not counted in your quotas); <em>AWS managed</em> keys (<code>aws/s3</code>, <code>aws/ebs</code>..., created per service in your account, rotated yearly by AWS, no storage fee, you can't change their policy or share them cross-account); <em>customer managed</em> keys (you create them, own the policy, rotation, deletion and cross-account sharing).</li>
<li><strong>Key specs</strong>: <code>SYMMETRIC_DEFAULT</code> (AES-256-GCM, the default and what services use), asymmetric RSA and ECC for encrypt/sign/key agreement, post-quantum ML-DSA for signing and ML-KEM for key encapsulation, and HMAC keys for MACs.</li>
<li><strong>Envelope encryption</strong>: <code>Encrypt</code> takes at most 4 KB of plaintext, so for real data you call <code>GenerateDataKey</code>, get a plaintext data key + the same key encrypted under the KMS key, encrypt locally with the plaintext key, throw it away, and store the encrypted data key next to the data. Decrypting = one <code>Decrypt</code> call on the small wrapped key. This is what S3, EBS and DynamoDB do for you; S3 Bucket Keys cut the calls further (see <strong>s3-deep</strong>).</li>
<li><strong>Encryption context</strong>: non-secret key-value pairs bound to the ciphertext (<code>tenant=t-42</code>). Decrypt fails if they don't match, they show up in CloudTrail, and key policies can require them. Free tenant isolation.</li>
<li><strong>Access = key policy first.</strong> Unlike other resources, a KMS key policy doesn't trust the account by default: IAM policies only work if the key policy has the statement allowing <code>arn:aws:iam::ACCOUNT:root</code>. <strong>Grants</strong> are temporary, narrow delegations services create for you (EBS attaching a volume).</li>
<li><strong>Multi-Region keys</strong>: a primary and replicas sharing key material and key ID across regions, so data encrypted in eu-west-1 decrypts in eu-central-1 without a cross-region call. Use for DR and global tables; each replica is billed as a key.</li>
<li><strong>Rotation</strong>: automatic for symmetric keys with KMS-generated material, default every 365 days, configurable 90-2,560 days; on-demand rotation anytime. Old material is kept, so old ciphertext still decrypts. AWS managed keys rotate yearly. Asymmetric, HMAC and custom key store keys rotate manually (new key + alias switch).</li>
<li><strong>Deletion</strong> is scheduled with a 7-30 day waiting period because deleting a key makes everything encrypted under it unrecoverable. Disable first and watch CloudTrail for failures.</li>
</ul>
<table>
<tr><th>KMS (as of 2026)</th><th>Value</th></tr>
<tr><td>Symmetric crypto requests (shared per account per region)</td><td>100,000/s in us-east-1, us-west-2, eu-west-1; 20,000/s in some large regions; 10,000/s elsewhere</td></tr>
<tr><td>RSA / ECC / ML-DSA crypto requests</td><td>1,000/s each (shared per key type)</td></tr>
<tr><td>Price per customer managed key</td><td>$1/month; +$1/month for each of the first two rotations, later rotations free</td></tr>
<tr><td>Requests</td><td>$0.03 per 10,000 symmetric; asymmetric costs more; 20,000 free requests/month</td></tr>
</table>
<p>The quota counts requests that AWS services make <em>on your behalf</em> too: every S3 GET of an SSE-KMS object without Bucket Keys is a <code>Decrypt</code>. Cross-account use counts against the <em>caller's</em> account.</p>`,
`<ul>
<li><strong>של מי ה-key</strong>: keys מסוג <em>AWS owned</em> (שירותים משתמשים בהם פנימית, לא נראים, בחינם, ולא נספרים ב-quotas שלך); <em>AWS managed</em> (<code>aws/s3</code>, <code>aws/ebs</code> ועוד, נוצרים לכל שירות בתוך ה-account שלך, AWS מחליפים אותם כל שנה, בלי דמי אחסון, ואי אפשר לשנות להם policy או לשתף בין accounts); <em>customer managed</em> (אתה יוצר אותם, ושלך ה-policy, ה-rotation, המחיקה והשיתוף בין accounts).</li>
<li><strong>Key specs</strong>: <code>SYMMETRIC_DEFAULT</code> (AES-256-GCM, ברירת המחדל ומה שהשירותים משתמשים בו), RSA ו-ECC אסימטריים להצפנה, חתימה ו-key agreement, ML-DSA הפוסט-קוונטי לחתימות ו-ML-KEM ל-key encapsulation, ו-HMAC keys ל-MACs.</li>
<li><strong>Envelope encryption</strong>: הקריאה ל-<code>Encrypt</code> מקבלת לכל היותר 4 KB של plaintext, אז למידע אמיתי קוראים ל-<code>GenerateDataKey</code>, מקבלים data key גלוי ואת אותו key מוצפן תחת ה-KMS key, מצפינים מקומית עם ה-key הגלוי, זורקים אותו, ושומרים את ה-data key המוצפן ליד המידע. פענוח = קריאת <code>Decrypt</code> אחת על ה-key הקטן העטוף. זה מה ש-S3, EBS ו-DynamoDB עושים בשבילך; Bucket Keys של S3 מורידים עוד יותר את מספר הקריאות (ראה <strong>s3-deep</strong>).</li>
<li><strong>Encryption context</strong>: זוגות key-value לא סודיים שקשורים ל-ciphertext (<code>tenant=t-42</code>). ה-Decrypt נכשל אם הם לא תואמים, הם מופיעים ב-CloudTrail, ו-key policies יכולים לדרוש אותם. הפרדה בין tenants בחינם.</li>
<li><strong>הרשאה = קודם ה-key policy.</strong> בניגוד למשאבים אחרים, key policy של KMS לא סומך על ה-account כברירת מחדל: IAM policies עובדים רק אם ב-key policy יש את ה-statement שמאשר את <code>arn:aws:iam::ACCOUNT:root</code>. <strong>Grants</strong> הם האצלות זמניות וצרות ששירותים יוצרים בשבילך (EBS שמחבר volume).</li>
<li><strong>Multi-Region keys</strong>: primary ו-replicas שחולקים את אותו key material ואותו key ID בין regions, כך שמידע שהוצפן ב-eu-west-1 מתפענח ב-eu-central-1 בלי קריאה בין regions. משתמשים בזה ל-DR ול-global tables; כל replica מחויב כ-key.</li>
<li><strong>Rotation</strong>: אוטומטי ל-keys סימטריים עם material ש-KMS ייצר, כברירת מחדל כל 365 ימים, וניתן להגדיר בין 90 ל-2,560 ימים; rotation לפי דרישה בכל רגע. ה-material הישן נשמר, אז ciphertext ישן עדיין מתפענח. AWS managed keys מתחלפים כל שנה. keys אסימטריים, HMAC ו-custom key store מחליפים ידנית (key חדש והחלפת alias).</li>
<li><strong>מחיקה</strong> מתוזמנת עם תקופת המתנה של 7 עד 30 ימים, כי מחיקת key הופכת את כל מה שהוצפן תחתיו לבלתי ניתן לשחזור. קודם עושים disable ועוקבים ב-CloudTrail אחרי כשלונות.</li>
</ul>
<table>
<tr><th>KMS (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>בקשות קריפטו סימטריות (משותף לכל account ו-region)</td><td>100,000 בשנייה ב-us-east-1, us-west-2, eu-west-1; 20,000 בשנייה בכמה regions גדולים; 10,000 בשנייה בשאר</td></tr>
<tr><td>בקשות קריפטו של RSA, ECC ו-ML-DSA</td><td>1,000 בשנייה לכל אחד (משותף לכל סוג key)</td></tr>
<tr><td>מחיר ל-customer managed key</td><td>$1 לחודש; ועוד $1 לחודש על כל אחד משני ה-rotations הראשונים, וה-rotations שאחריהם בחינם</td></tr>
<tr><td>בקשות</td><td>$0.03 ל-10,000 סימטריות; אסימטריות עולות יותר; 20,000 בקשות בחינם בחודש</td></tr>
</table>
<p>ה-quota סופר גם בקשות ששירותי AWS עושים <em>בשמך</em>: כל GET ב-S3 של אובייקט עם SSE-KMS בלי Bucket Keys הוא <code>Decrypt</code>. שימוש בין accounts נספר ב-account של <em>הקורא</em>.</p>`
      )
    },
    {
      h: t("Secrets Manager and Parameter Store: rotation, caching, tiers", "Secrets Manager ו-Parameter Store: rotation, cache ו-tiers"),
      body: t(
`<p><strong>Secrets Manager</strong> stores a value (usually JSON) with versions tagged by <strong>staging labels</strong>: <code>AWSCURRENT</code> (what apps read), <code>AWSPENDING</code> (being rotated in), <code>AWSPREVIOUS</code> (the last good one, for rollback).</p>
<ul>
<li><strong>Rotation</strong> runs on a <code>rate()</code> or <code>cron()</code> schedule, as often as every 4 hours, within a window of at least 1 hour. Three flavours: <em>managed rotation</em> by the owning service (RDS/Aurora <code>ManageMasterUserPassword</code>, no Lambda), <em>managed external secrets</em> for partner SaaS, and a <em>rotation Lambda</em> for everything else.</li>
<li>A rotation Lambda implements 4 steps, each called separately: <code>createSecret</code> (generate the new value as <code>AWSPENDING</code>), <code>setSecret</code> (change it in the database or service), <code>testSecret</code> (log in with it), <code>finishSecret</code> (move <code>AWSCURRENT</code>). AWS publishes templates for PostgreSQL, MySQL and others.</li>
<li><strong>Single user vs alternating users</strong>: single-user rotation changes the password in place, so connections opened with the old one keep working but new logins briefly race; alternating users keeps two DB users and flips between them, so there's always a valid credential. Use alternating users for high-traffic databases.</li>
<li><strong>Caching</strong>: never call <code>GetSecretValue</code> per request. Use the caching client libraries (Python, Java, Go, .NET) or the <em>Parameters and Secrets Lambda Extension</em>, refresh every few minutes, and on an auth failure refresh once and retry, so rotation is invisible to the app.</li>
</ul>
<table>
<tr><th>Secrets Manager (as of 2026)</th><th>Value</th></tr>
<tr><td>Secret size / secrets per region</td><td>64 KB / 500,000</td></tr>
<tr><td>GetSecretValue / BatchGetSecretValue / DescribeSecret</td><td>10,000/s / 100/s / 40,000/s per region (not adjustable)</td></tr>
<tr><td>Versions per secret</td><td>100 (don't update more than once every 10 minutes)</td></tr>
<tr><td>Price</td><td>$0.40 per secret per month (each replica counts) + $0.05 per 10,000 API calls</td></tr>
</table>
<p><strong>Parameter Store</strong> (part of Systems Manager) is a hierarchical key-value store: <code>/payments/prod/db/host</code>. Types: <code>String</code>, <code>StringList</code>, <code>SecureString</code> (encrypted with <code>aws/ssm</code> or your KMS key). It keeps version history and labels, and <code>GetParametersByPath</code> loads a whole subtree. It can also read a Secrets Manager secret via <code>/aws/reference/secretsmanager/&lt;name&gt;</code>, handy for one code path.</p>
<table>
<tr><th>Parameter Store</th><th>Standard</th><th>Advanced</th></tr>
<tr><td>Parameters per region</td><td>10,000</td><td>100,000</td></tr>
<tr><td>Value size</td><td>4 KB</td><td>8 KB</td></tr>
<tr><td>Parameter policies (expiration, notification)</td><td>No</td><td>Yes</td></tr>
<tr><td>Cross-account sharing (via AWS RAM)</td><td>No</td><td>Yes</td></tr>
<tr><td>Storage price</td><td>Free</td><td>$0.05 per parameter per month (can't downgrade)</td></tr>
</table>
<p>Throughput is a separate setting: <strong>40 TPS shared</strong> by <code>GetParameter</code>, <code>GetParameters</code> and <code>GetParametersByPath</code> by default, or "higher throughput" (10,000 TPS for <code>GetParameter</code>) at $0.05 per 10,000 API interactions. 50 new ECS tasks all reading 10 parameters at start-up is enough to hit 40 TPS.</p>`,
`<p><strong>Secrets Manager</strong> שומר ערך (בדרך כלל JSON) עם גרסאות שמסומנות ב-<strong>staging labels</strong>: <code>AWSCURRENT</code> (מה שהאפליקציות קוראות), <code>AWSPENDING</code> (באמצע rotation), <code>AWSPREVIOUS</code> (האחרון שעבד, ל-rollback).</p>
<ul>
<li><strong>Rotation</strong> רץ לפי schedule של <code>rate()</code> או <code>cron()</code>, לכל היותר כל 4 שעות, בתוך חלון של שעה לפחות. שלושה סוגים: <em>managed rotation</em> על ידי השירות שמחזיק את ה-secret (<code>ManageMasterUserPassword</code> של RDS ו-Aurora, בלי Lambda), <em>managed external secrets</em> לשותפי SaaS, ו-<em>rotation Lambda</em> לכל השאר.</li>
<li>rotation Lambda מממשת 4 שלבים, שכל אחד מהם נקרא בנפרד: <code>createSecret</code> (מייצר את הערך החדש כ-<code>AWSPENDING</code>), <code>setSecret</code> (משנה אותו ב-database או בשירות), <code>testSecret</code> (מתחבר איתו), <code>finishSecret</code> (מעביר את <code>AWSCURRENT</code>). AWS מפרסמים templates ל-PostgreSQL, MySQL ועוד.</li>
<li><strong>Single user מול alternating users</strong>: rotation של משתמש יחיד משנה את הסיסמה במקום, אז חיבורים שנפתחו עם הישנה ממשיכים לעבוד אבל התחברויות חדשות נכנסות לרגע ל-race; alternating users מחזיק שני משתמשי DB ומחליף ביניהם, כך שתמיד יש credential תקף. ב-databases עם הרבה תעבורה משתמשים ב-alternating users.</li>
<li><strong>Cache</strong>: אף פעם לא קוראים ל-<code>GetSecretValue</code> בכל בקשה. משתמשים בספריות ה-caching (Python, Java, Go, .NET) או ב-<em>Parameters and Secrets Lambda Extension</em>, מרעננים כל כמה דקות, ובכשל אימות מרעננים פעם אחת ומנסים שוב, כך שה-rotation שקוף לאפליקציה.</li>
</ul>
<table>
<tr><th>Secrets Manager (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל secret ומספר secrets ל-region</td><td>64 KB ו-500,000</td></tr>
<tr><td>GetSecretValue, BatchGetSecretValue, DescribeSecret</td><td>10,000, 100 ו-40,000 בשנייה ל-region (לא ניתן להגדלה)</td></tr>
<tr><td>גרסאות ל-secret</td><td>100 (לא לעדכן יותר מפעם ב-10 דקות)</td></tr>
<tr><td>מחיר</td><td>$0.40 ל-secret לחודש (כל replica נספר) ועוד $0.05 ל-10,000 קריאות API</td></tr>
</table>
<p><strong>Parameter Store</strong> (חלק מ-Systems Manager) הוא מאגר key-value היררכי: <code>/payments/prod/db/host</code>. סוגים: <code>String</code>, <code>StringList</code>, <code>SecureString</code> (מוצפן עם <code>aws/ssm</code> או עם ה-KMS key שלך). הוא שומר היסטוריית גרסאות ו-labels, ו-<code>GetParametersByPath</code> טוען עץ שלם. הוא יכול גם לקרוא secret של Secrets Manager דרך <code>/aws/reference/secretsmanager/&lt;name&gt;</code>, שימושי כשרוצים מסלול קוד אחד.</p>
<table>
<tr><th>Parameter Store</th><th>Standard</th><th>Advanced</th></tr>
<tr><td>Parameters ל-region</td><td>10,000</td><td>100,000</td></tr>
<tr><td>גודל ערך</td><td>4 KB</td><td>8 KB</td></tr>
<tr><td>Parameter policies (תפוגה, התראה)</td><td>לא</td><td>כן</td></tr>
<tr><td>שיתוף בין accounts (דרך AWS RAM)</td><td>לא</td><td>כן</td></tr>
<tr><td>מחיר אחסון</td><td>חינם</td><td>$0.05 ל-parameter לחודש (אי אפשר לחזור ל-Standard)</td></tr>
</table>
<p>ה-throughput הוא הגדרה נפרדת: <strong>40 TPS משותפים</strong> ל-<code>GetParameter</code>, <code>GetParameters</code> ו-<code>GetParametersByPath</code> כברירת מחדל, או "higher throughput" (10,000 TPS ל-<code>GetParameter</code>) ב-$0.05 ל-10,000 API interactions. 50 ECS tasks חדשים שכל אחד קורא 10 parameters בעלייה מספיקים כדי להגיע ל-40 TPS.</p>`
      )
    },
    {
      h: t("Hands-on: keys, data keys, secrets, parameters", "Hands-on: keys, data keys, secrets ו-parameters"),
      body: t(
`<pre>KEY_ID=$(aws kms create-key --description "payments CMK" --query KeyMetadata.KeyId --output text)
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
<p>Terraform:</p>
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
<p>Python: envelope encryption by hand (to understand it; in production use the AWS Encryption SDK, which also handles framing and key caching) and a cached secret:</p>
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
db = json.loads(cache.get_secret_string("prod/payments/db"))</pre>`,
`<pre>KEY_ID=$(aws kms create-key --description "payments CMK" --query KeyMetadata.KeyId --output text)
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
<p>ב-Terraform:</p>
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
<p>ב-Python: envelope encryption ביד (כדי להבין; בפרודקשן משתמשים ב-AWS Encryption SDK, שמטפל גם ב-framing וב-cache של keys), ו-secret עם cache:</p>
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
db = json.loads(cache.get_secret_string("prod/payments/db"))</pre>`
      )
    },
    {
      h: t("Security and networking: key policies, cross-account, EKS", "אבטחה ורשת: key policies, בין accounts, ו-EKS"),
      body: t(
`<ul>
<li><strong>The lockout trap.</strong> A key policy that names only one role, with no <code>arn:aws:iam::ACCOUNT:root</code> statement, makes the key unmanageable the day that role is deleted: IAM admins can't touch it, and only AWS Support can help. KMS runs a <em>policy lockout safety check</em> that rejects a policy the caller couldn't change later; never pass <code>BypassPolicyLockoutSafetyCheck</code>. Keep the root statement, separate key administrators (manage, can't decrypt) from key users (decrypt, can't manage).</li>
<li><strong>Narrow use with conditions</strong>: <code>kms:ViaService</code> (this key only through <code>secretsmanager.eu-west-1.amazonaws.com</code>), <code>kms:EncryptionContext:tenant</code>, <code>aws:PrincipalOrgID</code>.</li>
<li><strong>Cross-account secrets</strong> need three things: a <em>resource policy</em> on the secret allowing the other account's role, the secret encrypted with a <em>customer managed key</em> whose key policy allows that role <code>kms:Decrypt</code> (the <code>aws/secretsmanager</code> AWS managed key can't be shared, the most common failure), and an IAM policy in the consumer account. Block public sharing with <code>BlockPublicPolicy</code> on <code>put-resource-policy</code>.</li>
<li><strong>Private networking</strong>: interface VPC endpoints for <code>kms</code>, <code>secretsmanager</code> and <code>ssm</code> keep calls off the internet and let you add endpoint policies; required for workloads in subnets without NAT.</li>
<li><strong>Audit</strong>: every <code>Decrypt</code>, <code>GenerateDataKey</code> and <code>GetSecretValue</code> lands in CloudTrail with the caller and encryption context. Alarm on <code>GetSecretValue</code> from unexpected principals and on <code>ScheduleKeyDeletion</code> / <code>DisableKey</code>.</li>
<li><strong>EKS</strong> (see <strong>k8s-config</strong> and <strong>aws-eks-production</strong>): give pods an IAM role with EKS Pod Identity or IRSA, then either the <em>External Secrets Operator</em> (an <code>ExternalSecret</code> syncs a Secrets Manager or Parameter Store value into a Kubernetes Secret on an interval) or the <em>Secrets Store CSI Driver</em> with the AWS provider (mounts secrets as files, optional sync to a Secret). Also turn on EKS envelope encryption of Kubernetes Secrets with a KMS key.</li>
</ul>
<blockquote>⚠️ Production tip: before you change a key policy, run <code>aws kms get-key-policy --key-id ... --policy-name default</code> and keep the output. A bad policy on a key used by RDS or EBS breaks restarts and snapshots in ways that look like storage failures.</blockquote>`,
`<ul>
<li><strong>מלכודת הנעילה.</strong> key policy שמזכיר רק role אחד, בלי statement של <code>arn:aws:iam::ACCOUNT:root</code>, הופך את ה-key לבלתי ניתן לניהול ביום שה-role הזה נמחק: אדמינים של IAM לא יכולים לגעת בו, ורק AWS Support יכולים לעזור. KMS מריץ <em>policy lockout safety check</em> שדוחה policy שהקורא לא יוכל לשנות אחר כך; אף פעם לא מעבירים <code>BypassPolicyLockoutSafetyCheck</code>. שומרים את ה-statement של root, ומפרידים בין key administrators (מנהלים, לא מפענחים) ל-key users (מפענחים, לא מנהלים).</li>
<li><strong>מצמצמים שימוש עם conditions</strong>: <code>kms:ViaService</code> (ה-key הזה רק דרך <code>secretsmanager.eu-west-1.amazonaws.com</code>), <code>kms:EncryptionContext:tenant</code>, <code>aws:PrincipalOrgID</code>.</li>
<li><strong>Secrets בין accounts</strong> צריכים שלושה דברים: <em>resource policy</em> על ה-secret שמאשר את ה-role של ה-account השני, הצפנה של ה-secret עם <em>customer managed key</em> שה-key policy שלו מאשר ל-role הזה <code>kms:Decrypt</code> (את ה-AWS managed key בשם <code>aws/secretsmanager</code> אי אפשר לשתף, וזה הכשל הנפוץ ביותר), ו-IAM policy ב-account הצורך. חוסמים שיתוף ציבורי עם <code>BlockPublicPolicy</code> ב-<code>put-resource-policy</code>.</li>
<li><strong>רשת פרטית</strong>: interface VPC endpoints ל-<code>kms</code>, <code>secretsmanager</code> ו-<code>ssm</code> מוציאים את הקריאות מהאינטרנט ומאפשרים endpoint policies; חובה ל-workloads ב-subnets בלי NAT.</li>
<li><strong>Audit</strong>: כל <code>Decrypt</code>, <code>GenerateDataKey</code> ו-<code>GetSecretValue</code> נרשם ב-CloudTrail עם הקורא וה-encryption context. מגדירים alarm על <code>GetSecretValue</code> מ-principals לא צפויים, ועל <code>ScheduleKeyDeletion</code> ו-<code>DisableKey</code>.</li>
<li><strong>EKS</strong> (ראה <strong>k8s-config</strong> ו-<strong>aws-eks-production</strong>): נותנים ל-pods IAM role עם EKS Pod Identity או IRSA, ואז או <em>External Secrets Operator</em> (<code>ExternalSecret</code> מסנכרן ערך מ-Secrets Manager או מ-Parameter Store ל-Kubernetes Secret כל interval) או <em>Secrets Store CSI Driver</em> עם ה-provider של AWS (מעלה secrets כקבצים, עם סנכרון אופציונלי ל-Secret). בנוסף מדליקים ב-EKS הצפנת envelope של Kubernetes Secrets עם KMS key.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: לפני שמשנים key policy, מריצים <code>aws kms get-key-policy --key-id ... --policy-name default</code> ושומרים את הפלט. policy רע על key ש-RDS או EBS משתמשים בו שובר restarts ו-snapshots בצורה שנראית כמו תקלת אחסון.</blockquote>`
      )
    },
    {
      h: t("Scale, cost and equivalents in other clouds", "Scale, עלות והמקבילות בעננים אחרים"),
      body: t(
`<p><strong>Scale.</strong> KMS throttling (<code>ThrottlingException</code>) is the classic surprise: a busy S3 bucket with SSE-KMS and no Bucket Keys, a Lambda that calls <code>Decrypt</code> per request, or a data pipeline doing <code>GenerateDataKey</code> per record all share one regional quota. Fixes: Bucket Keys, data key caching (Encryption SDK), caching decrypted secrets, and a quota increase backed by the CloudWatch usage metric. For DR, use multi-Region keys and replicate secrets to the DR region (<code>replicate-secret-to-regions</code>); a secret encrypted under a single-region key is useless in the other region.</p>
<p><strong>Cost levers.</strong> 1,000 customer managed keys = $1,000/month before a single request; one key per service or data domain, not per tenant (use encryption context for tenants). 500 secrets = $200/month; config belongs in Parameter Store. The free standard tier of Parameter Store becomes $0.05 per 10,000 calls once you switch on higher throughput.</p>
<p><strong>Alert on:</strong> KMS <code>ThrottlingException</code> counts and the <code>CallCount</code> usage metric vs quota, rotation failures (<code>RotationFailed</code> events from Secrets Manager), secrets not rotated in N days (AWS Config rule <code>secretsmanager-secret-periodic-rotation</code>), and KMS keys pending deletion.</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>KMS</td><td>Key Vault keys / Managed HSM</td><td>Cloud KMS (+ Cloud HSM, EKM)</td><td>GCP has key rings and per-version keys; Azure keeps keys, secrets and certificates in one vault</td></tr>
<tr><td>Secrets Manager</td><td>Key Vault secrets</td><td>Secret Manager</td><td>Only AWS ships rotation Lambdas and managed DB rotation; Azure and GCP emit "near expiry" events and you rotate</td></tr>
<tr><td>Parameter Store</td><td>App Configuration</td><td>No direct equivalent (Secret Manager or Runtime Configurator, deprecated)</td><td>App Configuration adds feature flags and Key Vault references</td></tr>
<tr><td>Key policy + IAM + grants</td><td>Azure RBAC on the vault (or legacy access policies)</td><td>IAM on key ring / key</td><td>Only AWS has a resource policy that can lock out the account</td></tr>
</table>
<p><strong>Migrating from Azure Key Vault:</strong> one vault usually becomes a KMS key + many secrets + Parameter Store paths; Key Vault certificates go to ACM (public) or Private CA. Replace managed identity access with IAM roles, and plan the rotation story explicitly, because Key Vault's rotation policy for keys maps to KMS automatic rotation but secret rotation needs a Lambda or managed rotation.</p>`,
`<p><strong>Scale.</strong> Throttling של KMS (<code>ThrottlingException</code>) הוא ההפתעה הקלאסית: bucket עמוס ב-S3 עם SSE-KMS ובלי Bucket Keys, Lambda שקוראת ל-<code>Decrypt</code> בכל בקשה, או pipeline של מידע שעושה <code>GenerateDataKey</code> לכל רשומה, כולם חולקים quota אחד ל-region. התיקונים: Bucket Keys, cache של data keys (Encryption SDK), cache של secrets מפוענחים, והגדלת quota על בסיס מטריקת ה-usage ב-CloudWatch. ל-DR משתמשים ב-multi-Region keys ומשכפלים secrets ל-region של ה-DR (<code>replicate-secret-to-regions</code>); secret שמוצפן תחת key של region אחד לא שווה כלום ב-region השני.</p>
<p><strong>מנופי עלות.</strong> כל customer managed key עולה $1 בחודש, אז 1,000 keys = $1,000 בחודש לפני בקשה אחת; key אחד לכל שירות או data domain, לא לכל tenant (ל-tenants משתמשים ב-encryption context). 500 secrets = $200 בחודש; config שייך ל-Parameter Store. ה-tier הרגיל והחינמי של Parameter Store הופך ל-$0.05 ל-10,000 קריאות ברגע שמדליקים higher throughput.</p>
<p><strong>Alerts שכדאי להגדיר:</strong> כמות <code>ThrottlingException</code> של KMS ומטריקת ה-usage <code>CallCount</code> מול ה-quota, כשלונות rotation (events מסוג <code>RotationFailed</code> מ-Secrets Manager), secrets שלא עברו rotation N ימים (ה-AWS Config rule <code>secretsmanager-secret-periodic-rotation</code>), ו-KMS keys שממתינים למחיקה.</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל המרכזי</th></tr>
<tr><td>KMS</td><td>Keys של Key Vault ו-Managed HSM</td><td>Cloud KMS (ועוד Cloud HSM ו-EKM)</td><td>ב-GCP יש key rings ו-keys עם גרסאות; Azure מחזיק keys, secrets ו-certificates ב-vault אחד</td></tr>
<tr><td>Secrets Manager</td><td>Secrets של Key Vault</td><td>Secret Manager</td><td>רק AWS מספקים rotation Lambdas ו-rotation מנוהל ל-DB; Azure ו-GCP שולחים event של "קרוב לתפוגה" ואתה מחליף</td></tr>
<tr><td>Parameter Store</td><td>App Configuration</td><td>אין מקבילה ישירה (Secret Manager, או Runtime Configurator שהוצא משימוש)</td><td>App Configuration מוסיף feature flags והפניות ל-Key Vault</td></tr>
<tr><td>Key policy, IAM ו-grants</td><td>Azure RBAC על ה-vault (או access policies הישנים)</td><td>IAM על key ring או key</td><td>רק ב-AWS יש resource policy שיכול לנעול את ה-account בחוץ</td></tr>
</table>
<p><strong>מעבר מ-Azure Key Vault:</strong> vault אחד הופך בדרך כלל ל-KMS key, הרבה secrets ו-paths ב-Parameter Store; certificates של Key Vault עוברים ל-ACM (ציבוריים) או ל-Private CA. מחליפים את הגישה דרך managed identity ב-IAM roles, ומתכננים את סיפור ה-rotation במפורש: ה-rotation policy של keys ב-Key Vault ממופה ל-rotation האוטומטי של KMS, אבל rotation של secrets צריך Lambda או managed rotation.</p>`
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
