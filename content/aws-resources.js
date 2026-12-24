window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   AWS Resources track, part 1: DynamoDB, SQS + SNS, Kinesis Data Streams + Firehose.
   One deep, practical lesson per service. Limits and prices verified against
   the official AWS docs and price list in December 2026.
   ========================================================================= */
(function () {
  function t(en, he) { return { en: en, he: he }; }

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "aws-dynamodb",
  track: "aws",
  order: 10,
  icon: "🧮",
  level: 3,
  minutes: 22,
  title: t("DynamoDB in Depth: Keys, Indexes, Capacity Math and the Surprise Bill", "DynamoDB לעומק: keys, אינדקסים, חשבון capacity והחשבונית המפתיעה"),
  tldr: t(
    "DynamoDB is a key-value store that is fast only along the keys you designed: list the access patterns first, then pick partition key, sort key and GSIs to serve them. Reads cost 1 RCU per 4 KB (half for eventually consistent), writes 1 WCU per 1 KB, transactions double it, each partition tops out at 3,000 RCU / 1,000 WCU, and a Scan reads (and bills) the whole table.",
    "DynamoDB הוא key-value store שמהיר רק לאורך ה-keys שתכננת: קודם כותבים את ה-access patterns, ורק אז בוחרים partition key, sort key ו-GSI-ים שישרתו אותם. קריאה עולה RCU אחד לכל 4 KB (חצי ל-eventually consistent), כתיבה WCU אחד לכל 1 KB, טרנזקציה מכפילה, כל partition נעצר ב-3,000 RCU ו-1,000 WCU, ו-Scan קורא (ומחייב) את כל הטבלה."
  ),
  analogy: t(
    "DynamoDB is a giant warehouse of numbered shelves run by robots. You give the robot a shelf number (partition key) and optionally a position on the shelf (sort key), and it fetches in milliseconds no matter how big the warehouse gets. Ask it for 'all red boxes' and it has to walk every aisle, and you pay for every step. Each shelf also has a forklift with a fixed speed: if everyone wants shelf 42, the line forms there while the rest of the warehouse sits idle.",
    "DynamoDB הוא מחסן ענק של מדפים ממוספרים שמופעל על ידי רובוטים. אתה נותן לרובוט מספר מדף (partition key) ואם תרצה גם מיקום על המדף (sort key), והוא מביא תוך מילישניות לא משנה כמה המחסן גדל. תבקש ממנו 'את כל הקופסאות האדומות' והוא יצטרך ללכת בכל המעברים, ואתה משלם על כל צעד. לכל מדף יש גם מלגזה עם מהירות קבועה: אם כולם רוצים את מדף 42, התור נוצר שם בזמן ששאר המחסן עומד בטל."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>db-sql-vs-nosql</strong> placed DynamoDB among the database families. This lesson is the working manual: how to model, size, secure and pay for it.</p>
<p>DynamoDB is a fully managed, serverless key-value and document database: no instances, no patching, no connection pools, single-digit millisecond latency at any size, and an HTTPS API (<code>GetItem</code>, <code>Query</code>, <code>PutItem</code>...) instead of SQL connections. That last part is why it fits Lambda so well: no connection storms.</p>
<p><strong>Use it when:</strong> the access patterns are known and key-shaped (get the user, list the user's orders by date, look up a session), traffic is spiky or huge, and you want zero servers. Typical: sessions, carts, user profiles, idempotency keys, IoT device state, leaderboards with a GSI, metadata for S3 objects.</p>
<p><strong>Don't use it when:</strong> you need ad-hoc queries, joins, reporting, or the access patterns are still unknown. Every new screen that filters by a non-key attribute becomes a Scan or a new index.</p>
<blockquote>💡 Pick <strong>Aurora/RDS (Postgres)</strong> instead when the product is still finding its queries or needs joins and reporting; pick <strong>ElastiCache/Redis</strong> when you need sub-millisecond reads and can lose data; pick <strong>OpenSearch</strong> for full-text search (fed from DynamoDB Streams).</blockquote>`,
`<p>השיעור <strong>db-sql-vs-nosql</strong> מיקם את DynamoDB בין משפחות מסדי הנתונים. השיעור הזה הוא המדריך המעשי: איך ממדלים, מתכננים גודל, מאבטחים ומשלמים.</p>
<p>DynamoDB הוא מסד key-value ו-document מנוהל לגמרי ו-serverless: אין instances, אין patching, אין connection pools, latency של מילישניות בודדות בכל גודל, ו-API של HTTPS (<code>GetItem</code>, <code>Query</code>, <code>PutItem</code>...) במקום חיבורי SQL. החלק האחרון הוא הסיבה שהוא מתאים כל כך ל-Lambda: אין סערות חיבורים.</p>
<p><strong>משתמשים בו כש:</strong> ה-access patterns ידועים ובנויים סביב key (שלוף את המשתמש, הצג את ההזמנות שלו לפי תאריך, חפש session), התנועה קופצנית או ענקית, ואתה רוצה אפס שרתים. דוגמאות: sessions, עגלות קניות, פרופילי משתמש, idempotency keys, מצב של מכשירי IoT, טבלאות ניקוד עם GSI, metadata לאובייקטים ב-S3.</p>
<p><strong>לא משתמשים בו כש:</strong> צריך שאילתות אד-הוק, joins או דוחות, או שה-access patterns עוד לא ידועים. כל מסך חדש שמסנן לפי שדה שאינו key הופך ל-Scan או לאינדקס חדש.</p>
<blockquote>💡 בחר <strong>Aurora/RDS (Postgres)</strong> כשהמוצר עדיין מחפש את השאילתות שלו או צריך joins ודוחות; בחר <strong>ElastiCache/Redis</strong> כשצריך קריאות מתחת למילישנייה ומותר לאבד מידע; בחר <strong>OpenSearch</strong> לחיפוש טקסט חופשי (שמוזן מ-DynamoDB Streams).</blockquote>`
      )
    },
    {
      h: t("The core model: keys, indexes, capacity units and limits", "המודל: keys, אינדקסים, יחידות capacity ומגבלות"),
      body: t(
`<ul>
<li><strong>Table</strong> = items (rows) with flexible attributes. Only the primary key is fixed.</li>
<li><strong>Partition key (PK)</strong>: hashed to pick the physical partition. <strong>Sort key (SK)</strong>, optional: orders items inside one partition key, so <code>Query</code> can do ranges (<code>begins_with</code>, <code>between</code>, newest first).</li>
<li><strong>Item collection</strong>: all items that share one PK. A <code>Query</code> reads one collection; a <code>Scan</code> reads the whole table.</li>
<li><strong>GSI</strong> (global secondary index): a different PK/SK over the same data, kept in sync <em>asynchronously</em>, so GSI reads are always eventually consistent. Add or drop any time. It has its own capacity, and every base-table write that touches it costs extra WCUs.</li>
<li><strong>LSI</strong> (local secondary index): same PK, different SK. Supports strongly consistent reads, but <em>must be defined when the table is created</em>, and it caps each item collection at 10 GB. Most teams avoid LSIs.</li>
</ul>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Max item size (all attribute names + values)</td><td>400 KB</td></tr>
<tr><td>Per partition</td><td>3,000 read units/s and 1,000 write units/s</td></tr>
<tr><td>Default per-table throughput</td><td>40,000 RCU and 40,000 WCU (adjustable)</td></tr>
<tr><td>GSIs / LSIs per table</td><td>20 (adjustable) / 5 (fixed)</td></tr>
<tr><td>Query / Scan page</td><td>1 MB of data read per call, then paginate</td></tr>
<tr><td>Tables per region</td><td>2,500 initial quota</td></tr>
</table>
<p><strong>Capacity math</strong> (the part every interview and every bill tests):</p>
<ul>
<li>1 <strong>RCU</strong> = one strongly consistent read of up to 4 KB per second, or two eventually consistent reads. Transactional read = 2 RCUs per 4 KB.</li>
<li>1 <strong>WCU</strong> = one write of up to 1 KB per second. Transactional write = 2 WCUs per 1 KB.</li>
<li>Sizes round <em>up</em> per item: a 6 KB item costs 2 RCU strong, 1 RCU eventual, 4 RCU transactional. A 2.5 KB write costs 3 WCU, or 6 inside a transaction.</li>
<li><code>Query</code> sums the sizes of all items it read and rounds up once, so 100 items of 400 bytes = 40 KB = 10 RCU strong. A <code>FilterExpression</code> runs <em>after</em> the read: you pay for what was read, not what was returned.</li>
</ul>
<p><strong>Capacity modes:</strong> <strong>on-demand</strong> bills per request (as of 2026 in us-east-1: $0.125 per million read request units, $0.625 per million write request units) and scales instantly up to about double the previous peak; you can cap it with a maximum throughput setting. <strong>Provisioned</strong> bills per RCU/WCU-hour whether used or not, plus Application Auto Scaling on a target utilization (70% is typical); it reacts in minutes, not seconds, and you can lower capacity only a limited number of times per day. Rule of thumb: start on-demand, move steady and predictable tables to provisioned (plus reserved capacity) once you know the curve.</p>`,
`<ul>
<li><strong>Table</strong> = אוסף items (שורות) עם attributes גמישים. רק ה-primary key קבוע.</li>
<li><strong>Partition key (PK)</strong>: עובר hash כדי לבחור את ה-partition הפיזי. <strong>Sort key (SK)</strong>, אופציונלי: מסדר items בתוך אותו partition key, כך ש-<code>Query</code> יכול לעשות טווחים (<code>begins_with</code>, <code>between</code>, החדש ביותר קודם).</li>
<li><strong>Item collection</strong>: כל ה-items שחולקים PK אחד. <code>Query</code> קורא collection אחד; <code>Scan</code> קורא את כל הטבלה.</li>
<li><strong>GSI</strong> (global secondary index): PK/SK אחרים על אותו מידע, שמסונכרן <em>באופן אסינכרוני</em>, ולכן קריאה מ-GSI היא תמיד eventually consistent. מוסיפים ומורידים מתי שרוצים. יש לו capacity משלו, וכל כתיבה לטבלה שנוגעת בו עולה WCU-ים נוספים.</li>
<li><strong>LSI</strong> (local secondary index): אותו PK, SK אחר. תומך בקריאות strongly consistent, אבל <em>חייבים להגדיר אותו ביצירת הטבלה</em>, והוא מגביל כל item collection ל-10 GB. רוב הצוותים נמנעים מ-LSI.</li>
</ul>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל item מקסימלי (שמות ה-attributes והערכים יחד)</td><td>400 KB</td></tr>
<tr><td>לכל partition</td><td>3,000 read units ו-1,000 write units בשנייה</td></tr>
<tr><td>Throughput ברירת מחדל לטבלה</td><td>40,000 RCU ו-40,000 WCU (ניתן להגדלה)</td></tr>
<tr><td>GSI-ים / LSI-ים לטבלה</td><td>20 (ניתן להגדלה) / 5 (קבוע)</td></tr>
<tr><td>עמוד של Query / Scan</td><td>1 MB של מידע שנקרא בכל קריאה, ואז pagination</td></tr>
<tr><td>טבלאות ל-region</td><td>מכסה התחלתית של 2,500</td></tr>
</table>
<p><strong>חשבון capacity</strong> (החלק שכל ראיון וכל חשבונית בודקים):</p>
<ul>
<li>RCU אחד = קריאה strongly consistent אחת של עד 4 KB בשנייה, או שתי קריאות eventually consistent. קריאה בטרנזקציה = 2 RCU לכל 4 KB.</li>
<li>WCU אחד = כתיבה אחת של עד 1 KB בשנייה. כתיבה בטרנזקציה = 2 WCU לכל 1 KB.</li>
<li>הגודל מעוגל <em>למעלה</em> לכל item: item של 6 KB עולה 2 RCU ב-strong, RCU אחד ב-eventual ו-4 RCU בטרנזקציה. כתיבה של 2.5 KB עולה 3 WCU, או 6 בתוך טרנזקציה.</li>
<li><code>Query</code> סוכם את הגודל של כל ה-items שקרא ומעגל פעם אחת, כך ש-100 items של 400 bytes = 40 KB = 10 RCU ב-strong. <code>FilterExpression</code> רץ <em>אחרי</em> הקריאה: משלמים על מה שנקרא, לא על מה שהוחזר.</li>
</ul>
<p><strong>מצבי capacity:</strong> <strong>on-demand</strong> מחייב לפי בקשה (נכון ל-2026 ב-us-east-1: $0.125 למיליון read request units ו-$0.625 למיליון write request units) וגדל מיד עד בערך פי שניים מה-peak הקודם; אפשר לשים לו תקרה עם הגדרת maximum throughput. <strong>Provisioned</strong> מחייב לכל RCU/WCU לשעה בין אם השתמשת ובין אם לא, ועובד עם Application Auto Scaling על יעד ניצולת (70% זה מקובל); הוא מגיב בדקות ולא בשניות, ומותר להוריד capacity רק מספר מוגבל של פעמים ביום. כלל אצבע: מתחילים ב-on-demand, ומעבירים טבלאות יציבות וצפויות ל-provisioned (עם reserved capacity) כשמכירים את העקומה.</p>`
      )
    },
    {
      h: t("Hands-on: model by access pattern, then create and use it", "Hands-on: ממדלים לפי access pattern, ואז יוצרים ומשתמשים"),
      body: t(
`<p><strong>Access-pattern-first, single-table design.</strong> Write the list before the schema: (1) get customer by id, (2) list a customer's orders newest first, (3) get an order with its line items, (4) list open orders by status. Then overload generic keys so one <code>Query</code> answers each pattern:</p>
<table>
<tr><th>PK</th><th>SK</th><th>Item</th><th>GSI1PK / GSI1SK</th></tr>
<tr><td>CUST#42</td><td>PROFILE</td><td>customer</td><td></td></tr>
<tr><td>CUST#42</td><td>ORDER#2026-11-30#981</td><td>order summary</td><td>STATUS#OPEN / 2026-11-30</td></tr>
<tr><td>ORDER#981</td><td>ITEM#001</td><td>line item</td><td></td></tr>
</table>
<p>Pattern 2 = <code>Query PK=CUST#42, begins_with(SK, "ORDER#")</code>, descending. Pattern 4 = Query the GSI with <code>GSI1PK=STATUS#OPEN</code>. Single-table is not mandatory: one table per entity is fine when entities are never fetched together. What matters is that every pattern is a <code>GetItem</code> or a <code>Query</code>, never a Scan.</p>
<pre>$ aws dynamodb create-table --table-name app-orders \\
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
        AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
    --global-secondary-indexes '[{"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}]' \\
    --billing-mode PAY_PER_REQUEST --deletion-protection-enabled

$ aws dynamodb query --table-name app-orders \\
    --key-condition-expression "PK = :pk AND begins_with(SK, :o)" \\
    --expression-attribute-values '{":pk":{"S":"CUST#42"},":o":{"S":"ORDER#"}}' \\
    --no-scan-index-forward --limit 20 --return-consumed-capacity TOTAL
...
"Count": 20, "ScannedCount": 20,
"ConsumedCapacity": { "TableName": "app-orders", "CapacityUnits": 2.0 }</pre>
<p><code>ScannedCount</code> equal to <code>Count</code> means you paid only for what you used. If ScannedCount is 50,000 and Count is 3, your filter is doing the work an index should do.</p>
<p><strong>Terraform</strong> (TTL, PITR and a stream included):</p>
<pre>resource "aws_dynamodb_table" "orders" {
  name                        = "app-orders"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "PK"
  range_key                   = "SK"
  deletion_protection_enabled = true
  stream_enabled              = true
  stream_view_type            = "NEW_AND_OLD_IMAGES"

  attribute { name = "PK"     type = "S" }
  attribute { name = "SK"     type = "S" }
  attribute { name = "GSI1PK" type = "S" }
  attribute { name = "GSI1SK" type = "S" }

  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "KEYS_ONLY"
  }
  ttl { attribute_name = "expiresAt"  enabled = true }
  point_in_time_recovery { enabled = true }
  server_side_encryption { enabled = true  kms_key_arn = aws_kms_key.ddb.arn }
}</pre>
<p><strong>Conditional write + optimistic locking</strong> (Python, boto3): read the item with its <code>version</code>, write only if nobody changed it in between.</p>
<pre>import boto3
from botocore.exceptions import ClientError
table = boto3.resource("dynamodb").Table("app-orders")

def set_status(order_pk, order_sk, new_status, expected_version):
    try:
        table.update_item(
            Key={"PK": order_pk, "SK": order_sk},
            UpdateExpression="SET #s = :s, version = :next",
            ConditionExpression="version = :v",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":s": new_status, ":v": expected_version,
                                       ":next": expected_version + 1})
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise RuntimeError("someone else updated this order, re-read and retry")
        raise</pre>
<p>Same trick for idempotency: <code>PutItem</code> with <code>attribute_not_exists(PK)</code> on the request id makes a retried request a no-op.</p>`,
`<p><strong>קודם access patterns, ואז single-table design.</strong> כותבים את הרשימה לפני ה-schema: (1) שלוף לקוח לפי id, (2) הצג את ההזמנות של לקוח מהחדשה לישנה, (3) שלוף הזמנה עם השורות שלה, (4) הצג הזמנות פתוחות לפי סטטוס. ואז מעמיסים משמעות על keys גנריים כך ש-<code>Query</code> אחד עונה על כל pattern:</p>
<table>
<tr><th>PK</th><th>SK</th><th>Item</th><th>GSI1PK / GSI1SK</th></tr>
<tr><td>CUST#42</td><td>PROFILE</td><td>לקוח</td><td></td></tr>
<tr><td>CUST#42</td><td>ORDER#2026-11-30#981</td><td>תקציר הזמנה</td><td>STATUS#OPEN / 2026-11-30</td></tr>
<tr><td>ORDER#981</td><td>ITEM#001</td><td>שורת הזמנה</td><td></td></tr>
</table>
<p>Pattern 2 הוא <code>Query PK=CUST#42, begins_with(SK, "ORDER#")</code> בסדר יורד. Pattern 4 הוא Query על ה-GSI עם <code>GSI1PK=STATUS#OPEN</code>. Single-table זו לא חובה: טבלה לכל ישות זה בסדר כשאף פעם לא שולפים אותן יחד. מה שחשוב הוא שכל pattern יהיה <code>GetItem</code> או <code>Query</code>, אף פעם לא Scan.</p>
<pre>$ aws dynamodb create-table --table-name app-orders \\
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
        AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
    --global-secondary-indexes '[{"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}]' \\
    --billing-mode PAY_PER_REQUEST --deletion-protection-enabled

$ aws dynamodb query --table-name app-orders \\
    --key-condition-expression "PK = :pk AND begins_with(SK, :o)" \\
    --expression-attribute-values '{":pk":{"S":"CUST#42"},":o":{"S":"ORDER#"}}' \\
    --no-scan-index-forward --limit 20 --return-consumed-capacity TOTAL
...
"Count": 20, "ScannedCount": 20,
"ConsumedCapacity": { "TableName": "app-orders", "CapacityUnits": 2.0 }</pre>
<p>כש-<code>ScannedCount</code> שווה ל-<code>Count</code>, שילמת רק על מה שהשתמשת. אם ScannedCount הוא 50,000 ו-Count הוא 3, ה-filter שלך עושה את העבודה שאינדקס היה צריך לעשות.</p>
<p><strong>Terraform</strong> (כולל TTL, PITR ו-stream):</p>
<pre>resource "aws_dynamodb_table" "orders" {
  name                        = "app-orders"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "PK"
  range_key                   = "SK"
  deletion_protection_enabled = true
  stream_enabled              = true
  stream_view_type            = "NEW_AND_OLD_IMAGES"

  attribute { name = "PK"     type = "S" }
  attribute { name = "SK"     type = "S" }
  attribute { name = "GSI1PK" type = "S" }
  attribute { name = "GSI1SK" type = "S" }

  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "KEYS_ONLY"
  }
  ttl { attribute_name = "expiresAt"  enabled = true }
  point_in_time_recovery { enabled = true }
  server_side_encryption { enabled = true  kms_key_arn = aws_kms_key.ddb.arn }
}</pre>
<p><strong>Conditional write ו-optimistic locking</strong> (Python עם boto3): קוראים את ה-item עם ה-<code>version</code> שלו, וכותבים רק אם אף אחד לא שינה אותו בינתיים.</p>
<pre>import boto3
from botocore.exceptions import ClientError
table = boto3.resource("dynamodb").Table("app-orders")

def set_status(order_pk, order_sk, new_status, expected_version):
    try:
        table.update_item(
            Key={"PK": order_pk, "SK": order_sk},
            UpdateExpression="SET #s = :s, version = :next",
            ConditionExpression="version = :v",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":s": new_status, ":v": expected_version,
                                       ":next": expected_version + 1})
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise RuntimeError("someone else updated this order, re-read and retry")
        raise</pre>
<p>אותו טריק עובד ל-idempotency: <code>PutItem</code> עם <code>attribute_not_exists(PK)</code> על ה-request id הופך בקשה שנשלחה שוב לפעולה שלא עושה כלום.</p>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Identity:</strong> there are no database users. Access is IAM: the Lambda execution role, the ECS task role, the EKS Pod Identity role. Scope actions to the table ARN <em>and</em> its indexes (<code>arn:...:table/app-orders/index/*</code>). For multi-tenant tables, the <code>dynamodb:LeadingKeys</code> condition limits a role to items whose PK matches the tenant or user id.</li>
<li><strong>Resource-based policies</strong> on tables and streams allow cross-account access without assuming a role. Treat them like bucket policies: review every <code>Principal</code>.</li>
<li><strong>Network:</strong> DynamoDB is a public regional endpoint. From private subnets, add a <strong>gateway VPC endpoint</strong> (free, route-table based) so traffic skips the NAT gateway, or an <strong>interface endpoint</strong> (PrivateLink, hourly + per-GB) when on-premises or another VPC must reach it privately. An endpoint policy plus the <code>aws:SourceVpce</code> condition can deny access from anywhere else.</li>
<li><strong>Encryption at rest</strong> is always on. Choose between the AWS owned key (default, free), the AWS managed key, or a customer managed KMS key (you control rotation and can revoke access; each KMS request costs, mostly cached).</li>
<li><strong>Protect against yourself:</strong> deletion protection on every production table, PITR on, and IAM that denies <code>DeleteTable</code> outside the pipeline role.</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: <code>dynamodb:*</code> on <code>*</code> in an app role; a NAT gateway carrying terabytes of DynamoDB traffic because nobody added the free gateway endpoint; DAX clusters with encryption in transit off; a forgotten resource policy granting another account <code>Scan</code>.</blockquote>`,
`<ul>
<li><strong>זהות:</strong> אין משתמשי מסד נתונים. ההרשאות הן IAM: ה-execution role של ה-Lambda, ה-task role של ECS, ה-role של EKS Pod Identity. מגבילים פעולות ל-ARN של הטבלה <em>וגם</em> לאינדקסים שלה (<code>arn:...:table/app-orders/index/*</code>). בטבלאות multi-tenant, התנאי <code>dynamodb:LeadingKeys</code> מגביל role רק ל-items שה-PK שלהם תואם ל-tenant או ל-user id.</li>
<li><strong>Resource-based policies</strong> על טבלאות ו-streams מאפשרות גישה בין accounts בלי assume role. מתייחסים אליהן כמו ל-bucket policies: בודקים כל <code>Principal</code>.</li>
<li><strong>רשת:</strong> ל-DynamoDB יש endpoint ציבורי אזורי. מ-subnets פרטיים מוסיפים <strong>gateway VPC endpoint</strong> (חינם, מבוסס route table) כדי שהתעבורה לא תעבור דרך ה-NAT gateway, או <strong>interface endpoint</strong> (PrivateLink, תשלום לשעה ולכל GB) כשצריך להגיע אליו באופן פרטי מ-on-premises או מ-VPC אחר. Endpoint policy יחד עם התנאי <code>aws:SourceVpce</code> יכולים לחסום גישה מכל מקום אחר.</li>
<li><strong>הצפנה at rest</strong> תמיד דלוקה. בוחרים בין AWS owned key (ברירת המחדל, חינם), AWS managed key, או customer managed key ב-KMS (אתה שולט ב-rotation ויכול לבטל גישה; כל בקשה ל-KMS עולה כסף, ורובן נשמרות ב-cache).</li>
<li><strong>הגנה מעצמך:</strong> deletion protection על כל טבלת production, PITR דלוק, ו-IAM שחוסם <code>DeleteTable</code> לכל מי שאינו ה-role של ה-pipeline.</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: <code>dynamodb:*</code> על <code>*</code> ב-role של אפליקציה; NAT gateway שמעביר טרה-בייטים של תעבורת DynamoDB כי אף אחד לא הוסיף את ה-gateway endpoint החינמי; DAX cluster עם הצפנה בתעבורה כבויה; resource policy נשכח שנותן ל-account אחר הרשאת <code>Scan</code>.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost: hot keys, streams, global tables, the Scan bill", "Scale, אמינות ועלות: hot keys, streams, global tables, וחשבונית ה-Scan"),
      body: t(
`<p><strong>Partitions and hot keys.</strong> DynamoDB splits data into partitions (roughly 10 GB each) and splits again for heat. <em>Adaptive capacity</em> shifts unused throughput to busy partitions and can isolate a hot item on its own partition; <em>burst capacity</em> keeps up to 300 seconds of unused provisioned capacity. None of that lifts the hard ceiling: <strong>one partition key value can never exceed 3,000 RCU / 1,000 WCU</strong>. A table with 40,000 WCU throttles at 1,000 writes/s if every write goes to <code>PK=COUNTER#global</code>. Fixes: write sharding (<code>COUNTER#global#0..9</code> with a random suffix, sum on read), better key cardinality, or caching hot reads (DAX).</p>
<p><strong>TTL</strong>: set an epoch-seconds attribute and DynamoDB deletes expired items for free, but not instantly (typically within a few days), so filter <code>expiresAt &gt; now</code> on reads. TTL deletes show up in Streams as service deletes, handy for archiving to S3.</p>
<p><strong>Streams</strong>: an ordered (per item) change log kept for 24 hours, consumed by Lambda through an event source mapping. Use it for outbox-style events, search indexing, aggregates and cross-region pipelines. At most 2 concurrent readers per shard, so fan out through Lambda or EventBridge Pipes instead of adding readers.</p>
<p><strong>Global tables</strong> (as of 2026) come in two consistency modes chosen at creation: <strong>MREC</strong> (default) replicates asynchronously, typically within a second, last writer wins per item, RPO greater than zero; <strong>MRSC</strong> (multi-Region strong consistency) replicates synchronously across exactly three regions (three replicas, or two replicas plus a witness), gives RPO zero and strongly consistent reads everywhere, but has higher write latency and no TTL, LSIs or transactions. Availability SLA: 99.999% for global tables vs 99.99% for single-region.</p>
<p><strong>Backups</strong>: PITR restores to any second in a window of up to 35 days (into a <em>new</em> table); on-demand backups stay until you delete them; AWS Backup adds cross-account and cross-region copies. <strong>DAX</strong> is an in-VPC write-through cache with microsecond reads for eventually consistent reads; strongly consistent reads pass through to the table. Only worth it for read-heavy hot items.</p>
<p><strong>The Scan surprise bill.</strong> A 200 GB table, one full eventually consistent Scan: 200 GB / 4 KB × 0.5 ≈ 26 million read units ≈ $3.30 on-demand. Harmless once. Now an analytics job runs it every minute: 1,440 × $3.30 ≈ <strong>$4,700 a day</strong>, plus throttling for real users. Use <em>Export to S3</em> (no table capacity consumed) and query with Athena instead. Other classics: a GSI with <code>ProjectionType=ALL</code> doubling every write, and on-demand tables absorbing a runaway retry loop with no cap.</p>
<p><strong>Alert on:</strong> <code>ThrottledRequests</code> / <code>ReadThrottleEvents</code> / <code>WriteThrottleEvents</code> (per table <em>and</em> GSI), <code>ConsumedRead/WriteCapacityUnits</code> vs provisioned, <code>SuccessfulRequestLatency</code> p99, <code>SystemErrors</code>, <code>ReplicationLatency</code> for MREC global tables, and the Lambda <code>IteratorAge</code> on stream consumers. Turn on CloudWatch Contributor Insights to find the hot keys by name.</p>`,
`<p><strong>Partitions ו-hot keys.</strong> DynamoDB מחלק את המידע ל-partitions (בערך 10 GB כל אחד) ומפצל שוב לפי עומס. <em>Adaptive capacity</em> מעביר throughput לא מנוצל ל-partitions עמוסים ויכול לבודד item חם ב-partition משלו; <em>burst capacity</em> שומר עד 300 שניות של provisioned capacity שלא נוצל. אף אחד מהם לא מרים את התקרה הקשיחה: <strong>ערך אחד של partition key לא יעבור אף פעם 3,000 RCU או 1,000 WCU</strong>. טבלה עם 40,000 WCU תעשה throttle ב-1,000 כתיבות בשנייה אם כל כתיבה הולכת ל-<code>PK=COUNTER#global</code>. פתרונות: write sharding (<code>COUNTER#global#0..9</code> עם סיומת אקראית, וסכימה בקריאה), keys עם cardinality גבוה יותר, או cache לקריאות חמות (DAX).</p>
<p><strong>TTL</strong>: שמים attribute של epoch בשניות ו-DynamoDB מוחק items שפג תוקפם בחינם, אבל לא מיד (בדרך כלל תוך כמה ימים), אז מסננים <code>expiresAt &gt; now</code> בקריאה. מחיקות TTL מופיעות ב-Streams כמחיקות של השירות, וזה שימושי לארכוב ל-S3.</p>
<p><strong>Streams</strong>: יומן שינויים מסודר (לכל item) שנשמר 24 שעות, ונצרך על ידי Lambda דרך event source mapping. משתמשים בו לאירועים בסגנון outbox, לאינדוקס לחיפוש, לצבירות ול-pipelines בין regions. מותרים לכל היותר 2 קוראים במקביל ל-shard, אז מפזרים הלאה דרך Lambda או EventBridge Pipes במקום להוסיף קוראים.</p>
<p><strong>Global tables</strong> (נכון ל-2026) מגיעות בשני מצבי consistency שבוחרים ביצירה: <strong>MREC</strong> (ברירת המחדל) משכפל באופן אסינכרוני, בדרך כלל תוך שנייה, ה-last writer wins לכל item, ו-RPO גדול מאפס; <strong>MRSC</strong> (multi-Region strong consistency) משכפל באופן סינכרוני בין בדיוק שלושה regions (שלושה replicas, או שניים ועוד witness), נותן RPO אפס וקריאות strongly consistent בכל מקום, אבל עם latency כתיבה גבוה יותר ובלי TTL, LSI או טרנזקציות. ה-SLA לזמינות: 99.999% ל-global tables מול 99.99% לטבלה ב-region אחד.</p>
<p><strong>גיבויים</strong>: PITR משחזר לכל שנייה בחלון של עד 35 ימים (לטבלה <em>חדשה</em>); on-demand backups נשמרים עד שמוחקים אותם; AWS Backup מוסיף העתקים ל-account אחר ול-region אחר. <strong>DAX</strong> הוא write-through cache בתוך ה-VPC עם קריאות במיקרו-שניות לקריאות eventually consistent; קריאות strongly consistent עוברות ישר לטבלה. שווה את זה רק ל-items חמים בעומס קריאה כבד.</p>
<p><strong>חשבונית ה-Scan המפתיעה.</strong> טבלה של 200 GB ו-Scan מלא אחד ב-eventually consistent: 200 GB / 4 KB × 0.5 ≈ 26 מיליון read units, כלומר בערך $3.30 ב-on-demand. פעם אחת זה לא מזיק. עכשיו job של אנליטיקה מריץ את זה כל דקה: 1,440 × $3.30 ≈ <strong>$4,700 ביום</strong>, ועוד throttling למשתמשים האמיתיים. משתמשים ב-<em>Export to S3</em> (לא צורך capacity מהטבלה) ושואלים עם Athena. קלאסיקות נוספות: GSI עם <code>ProjectionType=ALL</code> שמכפיל כל כתיבה, וטבלת on-demand שסופגת לולאת retries משתוללת בלי תקרה.</p>
<p><strong>מתריעים על:</strong> <code>ThrottledRequests</code>, <code>ReadThrottleEvents</code> ו-<code>WriteThrottleEvents</code> (לכל טבלה <em>וגם</em> לכל GSI), <code>ConsumedRead/WriteCapacityUnits</code> מול ה-provisioned, p99 של <code>SuccessfulRequestLatency</code>, <code>SystemErrors</code>, <code>ReplicationLatency</code> ל-global tables במצב MREC, ו-<code>IteratorAge</code> של ה-Lambda שצורכת את ה-stream. מדליקים CloudWatch Contributor Insights כדי למצוא את ה-hot keys בשם.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
      body: t(
`<table>
<tr><th>Cloud</th><th>Service</th><th>Key difference</th></tr>
<tr><td>Azure</td><td>Cosmos DB (NoSQL API)</td><td>Request Units (RU/s) instead of RCU/WCU, 2 MB item limit, five consistency levels, every field indexed by default, multi-region writes built in</td></tr>
<tr><td>GCP</td><td>Firestore</td><td>Document DB with automatic single-field indexes and real-time listeners for mobile and web; 1 MiB document limit; billed per document read, write and delete</td></tr>
<tr><td>GCP</td><td>Bigtable</td><td>Wide-column for huge throughput and time series; you pay for nodes, row-key design rules are the same as DynamoDB partition keys</td></tr>
<tr><td>Open source</td><td>Cassandra / ScyllaDB (Amazon Keyspaces)</td><td>Same partition + clustering key idea with CQL; Keyspaces is the serverless AWS flavor</td></tr>
</table>
<p><strong>Migrating from Cosmos DB:</strong> partition key maps to PK, <code>id</code> to SK. You lose automatic indexing, so every query that relied on it needs a GSI or a redesign; items above 400 KB go to S3 with a pointer. <strong>From MongoDB:</strong> list the queries first, there are no aggregation pipelines; run analytics from an S3 export instead.</p>`,
`<table>
<tr><th>ענן</th><th>שירות</th><th>ההבדל העיקרי</th></tr>
<tr><td>Azure</td><td>Cosmos DB (NoSQL API)</td><td>Request Units (RU/s) במקום RCU/WCU, מגבלה של 2 MB ל-item, חמש רמות consistency, כל שדה מאונדקס כברירת מחדל, כתיבה מכמה regions מובנית</td></tr>
<tr><td>GCP</td><td>Firestore</td><td>מסד documents עם אינדקסים אוטומטיים לכל שדה ו-listeners בזמן אמת למובייל ולווב; מגבלה של 1 MiB ל-document; חיוב לכל קריאה, כתיבה ומחיקה של document</td></tr>
<tr><td>GCP</td><td>Bigtable</td><td>Wide-column ל-throughput ענק ול-time series; משלמים על nodes, וכללי תכנון ה-row key זהים לאלה של partition key ב-DynamoDB</td></tr>
<tr><td>קוד פתוח</td><td>Cassandra / ScyllaDB (Amazon Keyspaces)</td><td>אותו רעיון של partition key ו-clustering key עם CQL; Keyspaces היא הגרסה ה-serverless של AWS</td></tr>
</table>
<p><strong>מעבר מ-Cosmos DB:</strong> ה-partition key הופך ל-PK, וה-<code>id</code> ל-SK. מאבדים את האינדוקס האוטומטי, אז כל שאילתה שנשענה עליו צריכה GSI או תכנון מחדש; items מעל 400 KB עוברים ל-S3 עם מצביע. <strong>מעבר מ-MongoDB:</strong> קודם כותבים את השאילתות, כי אין aggregation pipelines; אנליטיקה מריצים מ-export ל-S3.</p>`
      )
    }
  ],
  diagram:
`  app ──Query PK=CUST#42──▶ request router ──hash(PK)──▶ partition 7 (≤3,000 RCU / ≤1,000 WCU)
                                                     ├─ GSI1 (async copy, eventually consistent)
  every write ─▶ table ─▶ DynamoDB Stream (24 h) ─▶ Lambda ─▶ search / events / S3 archive
                   └─▶ global table replica (MREC async | MRSC sync, 3 regions)`,
  handsOn: [
    { cmd: "aws dynamodb describe-table --table-name app-orders --query 'Table.{Mode:BillingModeSummary.BillingMode,Items:ItemCount,Bytes:TableSizeBytes,GSIs:GlobalSecondaryIndexes[].IndexName,Stream:StreamSpecification}'",
      what: t("See the capacity mode, size, indexes and stream settings of a table in one call.", "לראות בקריאה אחת את מצב ה-capacity, הגודל, האינדקסים והגדרות ה-stream של טבלה.") },
    { cmd: "aws dynamodb get-item --table-name app-orders --key '{\"PK\":{\"S\":\"CUST#42\"},\"SK\":{\"S\":\"PROFILE\"}}' --consistent-read --return-consumed-capacity TOTAL",
      what: t("Run the same read with and without --consistent-read and compare CapacityUnits (1.0 vs 0.5 for a small item).", "להריץ את אותה קריאה עם ובלי --consistent-read ולהשוות את CapacityUnits (1.0 מול 0.5 ל-item קטן).") },
    { cmd: "aws dynamodb put-item --table-name app-orders --item '{\"PK\":{\"S\":\"REQ#abc\"},\"SK\":{\"S\":\"REQ\"}}' --condition-expression 'attribute_not_exists(PK)'",
      what: t("Run it twice: the second call fails with ConditionalCheckFailedException. That is an idempotency key in one line.", "להריץ פעמיים: הקריאה השנייה נכשלת עם ConditionalCheckFailedException. זה idempotency key בשורה אחת.") },
    { cmd: "aws dynamodb update-continuous-backups --table-name app-orders --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true",
      what: t("Turn on PITR, then check EarliestRestorableDateTime with describe-continuous-backups.", "להדליק PITR, ואז לבדוק את EarliestRestorableDateTime עם describe-continuous-backups.") },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/DynamoDB --metric-name ThrottledRequests --dimensions Name=TableName,Value=app-orders Name=Operation,Value=PutItem --statistics Sum --period 300 --start-time 2026-12-12T00:00:00Z --end-time 2026-12-13T00:00:00Z",
      what: t("Find throttling over the last day before users report it.", "למצוא throttling ביום האחרון לפני שהמשתמשים מדווחים עליו.") }
  ],
  mnemonic: t(
    "Patterns before tables. 4 KB read, 1 KB write, transactions times two. 3,000 / 1,000 per key. Scan = pay for the whole warehouse.",
    "קודם patterns, אחר כך טבלאות. 4 KB לקריאה, 1 KB לכתיבה, טרנזקציה כפול שניים. 3,000 ו-1,000 לכל key. Scan = משלמים על כל המחסן."
  ),
  pitfalls: [
    t("Designing the table like SQL (one table per entity, ids as keys) and discovering every list screen needs a Scan with a filter. Write the access patterns first.",
      "לתכנן את הטבלה כמו SQL (טבלה לכל ישות, ids בתור keys) ולגלות שכל מסך רשימה צריך Scan עם filter. כותבים את ה-access patterns קודם."),
    t("A low-cardinality partition key (status, date, tenant with one giant customer): the whole table throttles at 1,000 WCU for that key while total capacity looks fine.",
      "Partition key עם cardinality נמוך (status, תאריך, tenant עם לקוח ענק אחד): הטבלה עושה throttle ב-1,000 WCU על ה-key הזה בזמן שה-capacity הכולל נראה תקין."),
    t("Reading from a GSI right after a write and expecting the new item: GSIs are always eventually consistent. Read the base table when you need read-your-writes.",
      "לקרוא מ-GSI מיד אחרי כתיבה ולצפות לראות את ה-item החדש: GSI הוא תמיד eventually consistent. כשצריך read-your-writes קוראים מהטבלה הראשית."),
    t("Trusting TTL as a precise expiry (it can lag by days) or forgetting that a MRSC global table does not support TTL at all.",
      "לסמוך על TTL כתפוגה מדויקת (הוא יכול לאחר בימים) או לשכוח ש-global table במצב MRSC לא תומכת ב-TTL בכלל.")
  ],
  interview: [
    { q: t("Size the capacity: 500 reads/s of 9 KB items strongly consistent, and 200 writes/s of 2.2 KB items. What about eventually consistent reads?",
           "חשב capacity: 500 קריאות בשנייה של items בגודל 9 KB ב-strongly consistent, ו-200 כתיבות בשנייה של items בגודל 2.2 KB. ומה עם קריאות eventually consistent?"),
      a: t("9 KB rounds up to 12 KB = 3 RCU per read, so 1,500 RCU strong, 750 RCU eventually consistent. 2.2 KB rounds up to 3 KB = 3 WCU per write, so 600 WCU (1,200 if the writes are transactional). Then check per-key heat: no single PK may need more than 3,000 RCU / 1,000 WCU.",
           "9 KB מעוגל ל-12 KB = 3 RCU לקריאה, כלומר 1,500 RCU ב-strong ו-750 RCU ב-eventually consistent. 2.2 KB מעוגל ל-3 KB = 3 WCU לכתיבה, כלומר 600 WCU (1,200 אם הכתיבות בטרנזקציה). אחר כך בודקים חום לכל key: אף PK לא יכול לדרוש יותר מ-3,000 RCU או 1,000 WCU.") },
    { q: t("A table is throttling at 15% of its provisioned capacity. How do you diagnose and fix it?",
           "טבלה עושה throttle ב-15% מה-capacity שהוקצה לה. איך מאבחנים ומתקנים?"),
      a: t("Throttling below table capacity means a hot partition key (or a hot GSI key). Turn on Contributor Insights to find the key, check whether a GSI is the one throttling (it back-pressures the base table). Fix the key design: shard the hot key with a suffix, raise cardinality, cache hot reads with DAX, or move a counter to an aggregated pattern. Raising capacity will not help past 1,000 WCU per key.",
           "Throttling מתחת ל-capacity של הטבלה פירושו partition key חם (או key חם ב-GSI). מדליקים Contributor Insights כדי למצוא את ה-key, ובודקים אם GSI הוא זה שעושה throttle (הוא מפעיל back-pressure על הטבלה הראשית). מתקנים את תכנון ה-key: sharding ל-key החם עם סיומת, cardinality גבוה יותר, cache לקריאות חמות עם DAX, או להפוך counter לדפוס מצטבר. הגדלת capacity לא תעזור מעבר ל-1,000 WCU ל-key.") },
    { q: t("When would you choose MRSC global tables over MREC, and what do you give up?",
           "מתי תבחר global tables במצב MRSC במקום MREC, ועל מה אתה מוותר?"),
      a: t("When the business needs RPO zero across regions and strongly consistent reads in any region, for example balances or inventory reservations. You pay with higher write and strong-read latency (cross-region round trips), exactly three regions, an empty table to start, and no TTL, LSIs or transactions. MREC is cheaper and faster but resolves conflicts with last writer wins.",
           "כשהעסק צריך RPO אפס בין regions וקריאות strongly consistent בכל region, למשל יתרות או שריון מלאי. משלמים ב-latency גבוה יותר בכתיבה ובקריאה strong (סבבים בין regions), בדיוק שלושה regions, טבלה ריקה בהתחלה, ובלי TTL, LSI או טרנזקציות. MREC זול ומהיר יותר אבל פותר התנגשויות עם last writer wins.") }
  ],
  quiz: [
    { q: t("How many RCUs does one eventually consistent GetItem of a 10 KB item consume?", "כמה RCU צורך GetItem אחד ב-eventually consistent של item בגודל 10 KB?"),
      options: [t("0.5", "0.5"), t("1.5", "1.5"), t("2.5", "2.5"), t("3", "3")],
      answer: 1,
      explain: t("10 KB rounds up to 12 KB = 3 units of 4 KB. Strongly consistent = 3 RCU; eventually consistent = half = 1.5 RCU.",
                 "10 KB מעוגל ל-12 KB = שלוש יחידות של 4 KB. ב-strongly consistent זה 3 RCU; ב-eventually consistent חצי, כלומר 1.5 RCU.") },
    { q: t("Which index can you NOT add to an existing table?", "איזה אינדקס אי אפשר להוסיף לטבלה קיימת?"),
      options: [t("A Local Secondary Index", "Local Secondary Index"), t("A Global Secondary Index", "Global Secondary Index"), t("A GSI with KEYS_ONLY projection", "GSI עם projection של KEYS_ONLY"), t("A sparse GSI", "Sparse GSI")],
      answer: 0,
      explain: t("LSIs must be defined at table creation. GSIs (sparse or not, any projection) can be added and removed at any time.",
                 "LSI חייב להיות מוגדר ביצירת הטבלה. GSI (sparse או לא, עם כל projection) אפשר להוסיף ולהסיר מתי שרוצים.") },
    { q: t("A table has 40,000 WCU provisioned but throttles at about 1,000 writes/s of small items. Most likely cause?", "לטבלה הוקצו 40,000 WCU אבל היא עושה throttle בערך ב-1,000 כתיבות בשנייה של items קטנים. מה הסיבה הסבירה?"),
      options: [t("The account quota is reached", "הגעת למכסה של ה-account"), t("Auto scaling is too slow", "ה-auto scaling איטי מדי"), t("The items are larger than 400 KB", "ה-items גדולים מ-400 KB"), t("All writes hit one partition key value", "כל הכתיבות הולכות לערך אחד של partition key")],
      answer: 3,
      explain: t("One partition key value can never exceed 1,000 WCU. Adaptive capacity cannot split a single key; you need write sharding or a better key.",
                 "ערך אחד של partition key לא יכול לעבור אף פעם 1,000 WCU. Adaptive capacity לא יכול לפצל key בודד; צריך write sharding או key טוב יותר.") },
    { q: t("Analytics needs a nightly full copy of a 2 TB table. Cheapest safe approach?", "צוות אנליטיקה צריך כל לילה עותק מלא של טבלה בגודל 2 TB. מה הדרך הזולה והבטוחה?"),
      options: [t("A parallel Scan with 64 segments", "Parallel Scan עם 64 segments"), t("Query each partition key in a loop", "Query לכל partition key בלולאה"), t("Export to S3 (full or incremental) and query with Athena", "Export to S3 (מלא או incremental) ושאילתות עם Athena"), t("Read the DynamoDB Stream from the beginning", "לקרוא את ה-DynamoDB Stream מההתחלה")],
      answer: 2,
      explain: t("Export to S3 uses PITR data and consumes no table read capacity. A Scan bills every item and competes with production traffic; Streams only keep 24 hours.",
                 "Export to S3 משתמש במידע של PITR ולא צורך read capacity מהטבלה. Scan מחייב על כל item ומתחרה בתנועת ה-production; Streams שומרים רק 24 שעות.") }
  ],
  related: ["db-sql-vs-nosql", "db-sharding", "pr-idempotency", "arch-caching", "cloud-serverless", "aws-sqs-sns", "aws-kinesis", "s3-deep"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "aws-sqs-sns",
  track: "aws",
  order: 11,
  icon: "📬",
  level: 2,
  minutes: 20,
  title: t("SQS and SNS: Queues, Topics, Fan-out, DLQs and Lambda", "SQS ו-SNS: queues, topics, fan-out, DLQ ו-Lambda"),
  tldr: t(
    "SQS is a pull queue (each message handled by one consumer, at-least-once, up to 14 days); SNS is a push topic (every subscriber gets a copy). Combine them as SNS to SQS fan-out with filter policies, put a DLQ with maxReceiveCount on every queue, set the visibility timeout above your processing time, long-poll, batch, and remember that you pay per 64 KB chunk.",
    "SQS הוא queue שמושכים ממנו (כל הודעה מטופלת על ידי consumer אחד, at-least-once, עד 14 ימים); SNS הוא topic שדוחף (כל subscriber מקבל עותק). משלבים אותם כ-fan-out של SNS ל-SQS עם filter policies, שמים DLQ עם maxReceiveCount על כל queue, מגדירים visibility timeout ארוך מזמן העיבוד, עושים long polling ו-batching, וזוכרים שמשלמים לכל חתיכה של 64 KB."
  ),
  analogy: t(
    "SQS is the ticket rail in a restaurant kitchen: a cook pulls a ticket, and while he is cooking it is hidden from the other cooks (visibility timeout). If he finishes, he spikes it (delete); if he walks away, the ticket reappears on the rail for someone else. After five failed attempts the ticket goes to the manager's tray (DLQ). SNS is the restaurant PA system: one announcement, and every station that is listening hears it, the grill, the bar and the cashier, each with its own rail.",
    "SQS הוא מסילת הבונים במטבח של מסעדה: טבח שולף בון, ובזמן שהוא מבשל הבון מוסתר משאר הטבחים (visibility timeout). אם הוא סיים, הוא נועץ אותו על המסמר (delete); אם הוא הלך, הבון חוזר למסילה בשביל מישהו אחר. אחרי חמישה ניסיונות כושלים הבון עובר למגש של המנהל (DLQ). SNS הוא מערכת הכריזה של המסעדה: הכרזה אחת, וכל עמדה שמקשיבה שומעת אותה, הגריל, הבר והקופה, כל אחת עם מסילה משלה."
  ),
  sections: [
    {
      h: t("What they are and when to use them", "מה הם ומתי להשתמש בהם"),
      body: t(
`<p><strong>cloud-event-services</strong> mapped queue vs topic vs stream vs bus across clouds. This lesson is the AWS operating manual for the first two.</p>
<ul>
<li><strong>SQS</strong>: a fully managed queue. Producers <code>SendMessage</code>, consumers poll with <code>ReceiveMessage</code>, process, then <code>DeleteMessage</code>. Each message goes to one consumer (at a time). Use it to buffer spikes, decouple a slow worker, spread background jobs over a fleet, or protect a database from bursts.</li>
<li><strong>SNS</strong>: a fully managed pub/sub topic that <em>pushes</em> each message to all subscribers: SQS queues, Lambda, HTTPS endpoints, Firehose, email, SMS, mobile push. No storage: if a subscriber is down, SNS retries according to its delivery policy and then drops (or sends to a subscription DLQ).</li>
<li><strong>Together</strong>: SNS to SQS fan-out is the default AWS pattern for "one event, many independent consumers", each with its own queue, retries, DLQ and pace.</li>
</ul>
<blockquote>💡 Pick <strong>EventBridge</strong> instead when you route on rich event content across many services or SaaS sources, need schema discovery or archive and replay of any event; pick <strong>Kinesis or MSK</strong> when consumers must replay history or need ordered high-throughput streams (see aws-kinesis); pick <strong>Step Functions</strong> when the "queue" is really a multi-step workflow with state.</blockquote>`,
`<p>השיעור <strong>cloud-event-services</strong> מיפה queue מול topic מול stream מול bus בכל העננים. השיעור הזה הוא מדריך ההפעלה של AWS לשני הראשונים.</p>
<ul>
<li><strong>SQS</strong>: queue מנוהל לגמרי. Producers שולחים עם <code>SendMessage</code>, ה-consumers מושכים עם <code>ReceiveMessage</code>, מעבדים, ואז מוחקים עם <code>DeleteMessage</code>. כל הודעה הולכת ל-consumer אחד (בכל רגע). משתמשים בו כדי לספוג קפיצות עומס, לנתק worker איטי, לפזר jobs ברקע על צי של workers, או להגן על מסד נתונים מ-bursts.</li>
<li><strong>SNS</strong>: topic של pub/sub מנוהל לגמרי ש<em>דוחף</em> כל הודעה לכל ה-subscribers: SQS queues, Lambda, HTTPS endpoints, Firehose, email, SMS ו-mobile push. אין אחסון: אם subscriber נפל, SNS מנסה שוב לפי ה-delivery policy שלו ואז מוותר (או שולח ל-DLQ של ה-subscription).</li>
<li><strong>ביחד</strong>: fan-out של SNS ל-SQS הוא הדפוס הדיפולטי ב-AWS ל"event אחד, הרבה consumers עצמאיים", כשלכל אחד יש queue משלו, retries משלו, DLQ משלו וקצב משלו.</li>
</ul>
<blockquote>💡 בחר <strong>EventBridge</strong> כשמנתבים לפי תוכן עשיר של ה-event בין הרבה שירותים או מקורות SaaS, או כשצריך schema discovery או archive ו-replay של כל event; בחר <strong>Kinesis או MSK</strong> כשה-consumers צריכים לנגן היסטוריה מחדש או צריכים streams מסודרים עם throughput גבוה (ראה aws-kinesis); בחר <strong>Step Functions</strong> כשה"queue" הוא בעצם workflow של כמה שלבים עם state.</blockquote>`
      )
    },
    {
      h: t("The core model: standard vs FIFO, visibility, polling, limits", "המודל: standard מול FIFO, visibility, polling ומגבלות"),
      body: t(
`<p><strong>Standard queue</strong>: nearly unlimited throughput, at-least-once delivery (rare duplicates), best-effort ordering. <strong>FIFO queue</strong> (name ends in <code>.fifo</code>): strict order <em>within a message group</em> (<code>MessageGroupId</code>) and exactly-once <em>processing</em> through deduplication (a <code>MessageDeduplicationId</code> or content-based hash, remembered for 5 minutes). Different groups are processed in parallel; one group is processed one batch at a time.</p>
<p><strong>Visibility timeout</strong>: after <code>ReceiveMessage</code>, the message is hidden for N seconds. Delete it before N, or it reappears and another consumer gets it (that is your retry). Long job? Call <code>ChangeMessageVisibility</code> as a heartbeat. <strong>Long polling</strong> (<code>WaitTimeSeconds</code> up to 20) waits for messages instead of returning empty at once: fewer empty receives, lower bill, lower latency. <strong>Delay queues</strong> hide new messages for up to 15 minutes (per queue, or per message on standard queues).</p>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Max message size</td><td>1 MiB (raised from 256 KiB in 2025); larger payloads go to S3 through the Extended Client Library (up to 2 GB)</td></tr>
<tr><td>Retention</td><td>60 seconds to 14 days, default 4 days</td></tr>
<tr><td>Visibility timeout</td><td>0 seconds to 12 hours, default 30 seconds</td></tr>
<tr><td>Delay</td><td>0 to 15 minutes</td></tr>
<tr><td>Batch</td><td>10 messages per Send/Receive/Delete call</td></tr>
<tr><td>FIFO throughput</td><td>300 API calls/s per action (3,000 msg/s with batches of 10); high-throughput mode up to 70,000 calls/s (700,000 msg/s batched) in us-east-1, us-west-2 and eu-west-1, lower in other regions</td></tr>
<tr><td>SNS message size</td><td>256 KiB default, up to 1 MiB with the topic's <code>MaximumMessageSize</code> attribute</td></tr>
<tr><td>SNS FIFO topic</td><td>3,000 msg/s or 20 MB/s per topic (300 msg/s per message group), 100 subscriptions per topic</td></tr>
<tr><td>SNS filter policies</td><td>200 per topic, 10,000 per account</td></tr>
</table>
<p><strong>DLQ and redrive</strong>: a redrive policy with <code>maxReceiveCount</code> (3-5 is typical) moves a message that failed that many times into a dead-letter queue. A FIFO queue needs a FIFO DLQ. After fixing the bug, <em>DLQ redrive</em> (<code>StartMessageMoveTask</code>) moves messages back to the source queue. For standard queues the expiry clock keeps the <em>original</em> enqueue time, so give the DLQ a longer retention (14 days) than the source.</p>
<p><strong>SNS filter policies</strong> let each subscription receive only matching messages, on message attributes or (with <code>FilterPolicyScope=MessageBody</code>) on the JSON body: <code>{"eventType":["order.created"],"amount":[{"numeric":["&gt;=",1000]}]}</code>. Filtering happens in SNS, so unmatched messages cost the subscriber nothing. <strong>SNS FIFO</strong> topics keep order per message group and can only deliver to SQS (FIFO or standard) queues; they also support archive and replay.</p>`,
`<p><strong>Standard queue</strong>: throughput כמעט בלתי מוגבל, מסירה at-least-once (כפילויות נדירות), סדר best-effort. <strong>FIFO queue</strong> (השם מסתיים ב-<code>.fifo</code>): סדר קפדני <em>בתוך message group</em> (<code>MessageGroupId</code>) ו<em>עיבוד</em> exactly-once בזכות deduplication (לפי <code>MessageDeduplicationId</code> או hash של התוכן, שנזכר 5 דקות). קבוצות שונות מעובדות במקביל; קבוצה אחת מעובדת batch אחד בכל פעם.</p>
<p><strong>Visibility timeout</strong>: אחרי <code>ReceiveMessage</code> ההודעה מוסתרת ל-N שניות. אם לא מחקת אותה לפני N, היא חוזרת ו-consumer אחר מקבל אותה (זה ה-retry שלך). Job ארוך? קוראים ל-<code>ChangeMessageVisibility</code> בתור heartbeat. <strong>Long polling</strong> (<code>WaitTimeSeconds</code> עד 20) מחכה להודעות במקום לחזור מיד ריק: פחות receives ריקים, חשבונית נמוכה יותר ו-latency נמוך יותר. <strong>Delay queues</strong> מסתירים הודעות חדשות עד 15 דקות (לכל ה-queue, או לכל הודעה ב-standard queues).</p>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל הודעה מקסימלי</td><td>1 MiB (עלה מ-256 KiB ב-2025); payloads גדולים יותר הולכים ל-S3 דרך ה-Extended Client Library (עד 2 GB)</td></tr>
<tr><td>Retention</td><td>60 שניות עד 14 ימים, ברירת מחדל 4 ימים</td></tr>
<tr><td>Visibility timeout</td><td>0 שניות עד 12 שעות, ברירת מחדל 30 שניות</td></tr>
<tr><td>Delay</td><td>0 עד 15 דקות</td></tr>
<tr><td>Batch</td><td>10 הודעות לכל קריאת Send/Receive/Delete</td></tr>
<tr><td>Throughput של FIFO</td><td>300 קריאות API בשנייה לכל פעולה (3,000 הודעות בשנייה עם batches של 10); במצב high-throughput עד 70,000 קריאות בשנייה (700,000 הודעות בשנייה עם batch) ב-us-east-1, us-west-2 ו-eu-west-1, ופחות ב-regions אחרים</td></tr>
<tr><td>גודל הודעה ב-SNS</td><td>256 KiB כברירת מחדל, עד 1 MiB עם ה-attribute <code>MaximumMessageSize</code> של ה-topic</td></tr>
<tr><td>SNS FIFO topic</td><td>3,000 הודעות בשנייה או 20 MB בשנייה ל-topic (300 הודעות בשנייה ל-message group), 100 subscriptions ל-topic</td></tr>
<tr><td>SNS filter policies</td><td>200 ל-topic, 10,000 ל-account</td></tr>
</table>
<p><strong>DLQ ו-redrive</strong>: redrive policy עם <code>maxReceiveCount</code> (בדרך כלל 3-5) מעבירה הודעה שנכשלה כמספר הזה של פעמים ל-dead-letter queue. FIFO queue צריך DLQ מסוג FIFO. אחרי שתיקנת את הבאג, <em>DLQ redrive</em> (<code>StartMessageMoveTask</code>) מחזיר את ההודעות ל-queue המקורי. ב-standard queues שעון התפוגה נשאר לפי זמן ההכנסה <em>המקורי</em>, אז תן ל-DLQ retention ארוך יותר (14 ימים) מזה של ה-queue המקורי.</p>
<p><strong>SNS filter policies</strong> מאפשרות לכל subscription לקבל רק הודעות שמתאימות, לפי message attributes או (עם <code>FilterPolicyScope=MessageBody</code>) לפי גוף ה-JSON: <code>{"eventType":["order.created"],"amount":[{"numeric":["&gt;=",1000]}]}</code>. הסינון קורה בתוך SNS, אז הודעות שלא מתאימות לא עולות ל-subscriber כלום. <strong>SNS FIFO</strong> topics שומרים סדר לכל message group ויכולים למסור רק ל-SQS queues (FIFO או standard); הם גם תומכים ב-archive ו-replay.</p>`
      )
    },
    {
      h: t("Hands-on: fan-out with a DLQ and a Lambda consumer", "Hands-on: fan-out עם DLQ ו-consumer של Lambda"),
      body: t(
`<pre>$ aws sqs create-queue --queue-name billing-dlq --attributes MessageRetentionPeriod=1209600
$ aws sqs create-queue --queue-name billing \\
    --attributes '{"VisibilityTimeout":"180","ReceiveMessageWaitTimeSeconds":"20",
      "RedrivePolicy":"{\"deadLetterTargetArn\":\"arn:aws:sqs:eu-west-1:111122223333:billing-dlq\",\"maxReceiveCount\":\"5\"}"}'
$ aws sns create-topic --name orders
$ aws sns subscribe --topic-arn arn:aws:sns:eu-west-1:111122223333:orders --protocol sqs \\
    --notification-endpoint arn:aws:sqs:eu-west-1:111122223333:billing \\
    --attributes '{"RawMessageDelivery":"true","FilterPolicyScope":"MessageBody",
      "FilterPolicy":"{\"eventType\":[\"order.created\",\"order.refunded\"]}"}'

$ aws sqs get-queue-attributes --queue-url https://sqs.eu-west-1.amazonaws.com/111122223333/billing \\
    --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible
{ "Attributes": { "ApproximateNumberOfMessages": "1824", "ApproximateNumberOfMessagesNotVisible": "40" } }</pre>
<p><code>RawMessageDelivery=true</code> delivers your JSON as-is instead of wrapping it in the SNS envelope. <code>NotVisible</code> = in flight right now.</p>
<p><strong>CloudFormation</strong> for the fan-out pair, including the queue policy that lets only this topic send:</p>
<pre>BillingQueuePolicy:
  Type: AWS::SQS::QueuePolicy
  Properties:
    Queues: [!Ref BillingQueue]
    PolicyDocument:
      Statement:
        - Effect: Allow
          Principal: { Service: sns.amazonaws.com }
          Action: sqs:SendMessage
          Resource: !GetAtt BillingQueue.Arn
          Condition:
            ArnEquals: { aws:SourceArn: !Ref OrdersTopic }
BillingSubscription:
  Type: AWS::SNS::Subscription
  Properties:
    TopicArn: !Ref OrdersTopic
    Protocol: sqs
    Endpoint: !GetAtt BillingQueue.Arn
    RawMessageDelivery: true
    FilterPolicyScope: MessageBody
    FilterPolicy: { eventType: [order.created, order.refunded] }</pre>
<p><strong>Lambda event source mapping</strong>: Lambda polls the queue for you, invokes your function with a batch, and deletes the messages on success. Key settings: <code>BatchSize</code> (up to 10,000 for standard queues with a batching window, 10 for FIFO), <code>MaximumBatchingWindowInSeconds</code> (up to 300), <code>ScalingConfig.MaximumConcurrency</code> (2-1,000, so one queue can't eat the account's concurrency), and <code>FunctionResponseTypes=ReportBatchItemFailures</code> so a single bad message doesn't make the whole batch retry. By default Lambda scales SQS pollers up to 1,250 concurrent invocations per mapping; provisioned mode adds dedicated pollers for faster scaling.</p>
<pre>def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            process(json.loads(record["body"]))      # must be idempotent
        except Exception:
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}         # only these come back</pre>
<p>Set the queue's visibility timeout to at least <strong>6 times the function timeout</strong> (AWS guidance): otherwise throttled or slow batches reappear while still being processed, and you get duplicates.</p>`,
`<pre>$ aws sqs create-queue --queue-name billing-dlq --attributes MessageRetentionPeriod=1209600
$ aws sqs create-queue --queue-name billing \\
    --attributes '{"VisibilityTimeout":"180","ReceiveMessageWaitTimeSeconds":"20",
      "RedrivePolicy":"{\"deadLetterTargetArn\":\"arn:aws:sqs:eu-west-1:111122223333:billing-dlq\",\"maxReceiveCount\":\"5\"}"}'
$ aws sns create-topic --name orders
$ aws sns subscribe --topic-arn arn:aws:sns:eu-west-1:111122223333:orders --protocol sqs \\
    --notification-endpoint arn:aws:sqs:eu-west-1:111122223333:billing \\
    --attributes '{"RawMessageDelivery":"true","FilterPolicyScope":"MessageBody",
      "FilterPolicy":"{\"eventType\":[\"order.created\",\"order.refunded\"]}"}'

$ aws sqs get-queue-attributes --queue-url https://sqs.eu-west-1.amazonaws.com/111122223333/billing \\
    --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible
{ "Attributes": { "ApproximateNumberOfMessages": "1824", "ApproximateNumberOfMessagesNotVisible": "40" } }</pre>
<p><code>RawMessageDelivery=true</code> מוסר את ה-JSON שלך כמו שהוא, בלי לעטוף אותו במעטפה של SNS. <code>NotVisible</code> = הודעות שנמצאות בעיבוד ברגע זה.</p>
<p><strong>CloudFormation</strong> לזוג ה-fan-out, כולל ה-queue policy שמרשה רק ל-topic הזה לשלוח:</p>
<pre>BillingQueuePolicy:
  Type: AWS::SQS::QueuePolicy
  Properties:
    Queues: [!Ref BillingQueue]
    PolicyDocument:
      Statement:
        - Effect: Allow
          Principal: { Service: sns.amazonaws.com }
          Action: sqs:SendMessage
          Resource: !GetAtt BillingQueue.Arn
          Condition:
            ArnEquals: { aws:SourceArn: !Ref OrdersTopic }
BillingSubscription:
  Type: AWS::SNS::Subscription
  Properties:
    TopicArn: !Ref OrdersTopic
    Protocol: sqs
    Endpoint: !GetAtt BillingQueue.Arn
    RawMessageDelivery: true
    FilterPolicyScope: MessageBody
    FilterPolicy: { eventType: [order.created, order.refunded] }</pre>
<p><strong>Lambda event source mapping</strong>: Lambda מושך מה-queue בשבילך, מפעיל את הפונקציה עם batch, ומוחק את ההודעות כשהיא מצליחה. ההגדרות החשובות: <code>BatchSize</code> (עד 10,000 ב-standard queues עם batching window, ו-10 ב-FIFO), <code>MaximumBatchingWindowInSeconds</code> (עד 300), <code>ScalingConfig.MaximumConcurrency</code> (בין 2 ל-1,000, כדי ש-queue אחד לא יאכל את כל ה-concurrency של ה-account), ו-<code>FunctionResponseTypes=ReportBatchItemFailures</code> כדי שהודעה רעה אחת לא תגרום לכל ה-batch לחזור. כברירת מחדל Lambda מגדיל את ה-pollers של SQS עד 1,250 הפעלות במקביל לכל mapping; provisioned mode מוסיף pollers ייעודיים ל-scaling מהיר יותר.</p>
<pre>def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            process(json.loads(record["body"]))      # must be idempotent
        except Exception:
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}         # only these come back</pre>
<p>מגדירים את ה-visibility timeout של ה-queue לפחות <strong>פי 6 מה-timeout של הפונקציה</strong> (ההמלצה של AWS): אחרת batches איטיים או כאלה שעברו throttle חוזרים בזמן שהם עדיין בעיבוד, ומקבלים כפילויות.</p>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Identity:</strong> producers and consumers use IAM roles (<code>sqs:SendMessage</code>, <code>sqs:ReceiveMessage</code>, <code>sqs:DeleteMessage</code>, <code>sqs:ChangeMessageVisibility</code>, <code>sns:Publish</code>) scoped to the queue or topic ARN. Cross-account and service-to-service access goes through the <strong>queue policy</strong> or <strong>topic policy</strong>, always with an <code>aws:SourceArn</code> or <code>aws:SourceAccount</code> condition so no other topic or bucket can write to you (the confused-deputy problem).</li>
<li><strong>Encryption at rest:</strong> new queues get <strong>SSE-SQS</strong> (SQS-managed keys, free, no key policy work). <strong>SSE-KMS</strong> gives you audit in CloudTrail and revocation, but: the producer needs <code>kms:GenerateDataKey</code>, the consumer needs <code>kms:Decrypt</code>, and when SNS, S3 or EventBridge write to the queue, the <em>key policy</em> must allow that service principal. You can't use the AWS managed <code>aws/sqs</code> key for those, because you can't edit its key policy. Tune <code>KmsDataKeyReusePeriodSeconds</code> (default 5 minutes) to cut KMS calls.</li>
<li><strong>In transit:</strong> deny plain HTTP with <code>aws:SecureTransport=false</code> in the queue policy.</li>
<li><strong>Network:</strong> both have public regional endpoints; from private subnets use <strong>interface VPC endpoints</strong> (PrivateLink) for <code>sqs</code> and <code>sns</code>, and add <code>aws:SourceVpce</code> conditions to keep traffic private. SNS to HTTPS subscribers leaves your VPC, so verify message signatures on the receiving side.</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: a queue policy with <code>"Principal": "*"</code> and no condition (anyone on AWS can send); SNS to an SSE-KMS queue with the default key, so deliveries fail silently (watch <code>NumberOfNotificationsFailed</code>); consumers that hold <code>sqs:*</code> and can purge the queue.</blockquote>`,
`<ul>
<li><strong>זהות:</strong> producers ו-consumers משתמשים ב-IAM roles (<code>sqs:SendMessage</code>, <code>sqs:ReceiveMessage</code>, <code>sqs:DeleteMessage</code>, <code>sqs:ChangeMessageVisibility</code>, <code>sns:Publish</code>) מוגבלים ל-ARN של ה-queue או ה-topic. גישה בין accounts ומשירות לשירות עוברת דרך ה-<strong>queue policy</strong> או ה-<strong>topic policy</strong>, תמיד עם תנאי <code>aws:SourceArn</code> או <code>aws:SourceAccount</code>, כדי ששום topic או bucket אחר לא יוכל לכתוב אליך (בעיית ה-confused deputy).</li>
<li><strong>הצפנה at rest:</strong> queues חדשים מקבלים <strong>SSE-SQS</strong> (מפתחות שמנוהלים על ידי SQS, חינם, בלי עבודה על key policy). <strong>SSE-KMS</strong> נותן audit ב-CloudTrail ואפשרות לבטל גישה, אבל: ה-producer צריך <code>kms:GenerateDataKey</code>, ה-consumer צריך <code>kms:Decrypt</code>, וכש-SNS, S3 או EventBridge כותבים ל-queue, ה-<em>key policy</em> חייבת לאפשר ל-service principal שלהם. אי אפשר להשתמש בשביל זה במפתח המנוהל <code>aws/sqs</code>, כי אי אפשר לערוך את ה-key policy שלו. מכווננים את <code>KmsDataKeyReusePeriodSeconds</code> (ברירת מחדל 5 דקות) כדי לחסוך קריאות ל-KMS.</li>
<li><strong>בתעבורה:</strong> חוסמים HTTP לא מוצפן עם <code>aws:SecureTransport=false</code> ב-queue policy.</li>
<li><strong>רשת:</strong> לשניהם יש endpoints ציבוריים אזוריים; מ-subnets פרטיים משתמשים ב-<strong>interface VPC endpoints</strong> (PrivateLink) ל-<code>sqs</code> ול-<code>sns</code>, ומוסיפים תנאי <code>aws:SourceVpce</code> כדי שהתעבורה תישאר פרטית. SNS שמוסר ל-HTTPS subscribers יוצא מה-VPC שלך, אז בצד המקבל מאמתים את החתימה של ההודעה.</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: queue policy עם <code>"Principal": "*"</code> בלי תנאי (כל אחד ב-AWS יכול לשלוח); SNS ל-queue עם SSE-KMS ומפתח ברירת המחדל, כך שהמסירות נכשלות בשקט (עוקבים אחרי <code>NumberOfNotificationsFailed</code>); consumers שמחזיקים <code>sqs:*</code> ויכולים לעשות purge ל-queue.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>Scaling</strong> is the consumer's job: SQS standard absorbs whatever you send; you scale workers on backlog. For ECS or EKS, scale on <em>backlog per worker</em> (<code>ApproximateNumberOfMessagesVisible</code> divided by running tasks, for example KEDA's SQS scaler) rather than CPU. For FIFO, parallelism equals the number of active message groups: one group id for everything = one consumer at a time.</p>
<p><strong>Reliability:</strong> SQS and SNS store messages redundantly across availability zones within a region. They are regional: for a regional failover you publish to a topic in the second region or replicate with EventBridge. Design for at-least-once everywhere: idempotent consumers (pr-idempotency), a DLQ on every queue <em>and</em> on SNS subscriptions to Lambda or HTTPS.</p>
<p><strong>Pricing (as of 2026, us-east-1):</strong> SQS standard $0.40 per million requests, FIFO $0.50 per million (cheaper tiers above 100 billion a month), first million free. Every API call is a request, and every <strong>64 KB chunk</strong> of payload counts as one request, so a 1 MiB message is billed as 16. SNS: $0.50 per million publishes after the free million; deliveries to SQS and Lambda are free, HTTPS deliveries are $0.06 per 100,000. Data transfer inside a region is free.</p>
<p><strong>The classic surprise bill:</strong> short polling. A worker looping <code>ReceiveMessage</code> with <code>WaitTimeSeconds=0</code> and a 100 ms sleep on an empty queue makes about 10 calls a second: 26 million requests a month, roughly $10 per worker per month for nothing, times 200 Pods. With 20-second long polling the same idle worker makes about 130,000 calls a month. Second classic: sending one message per call instead of batches of 10, which multiplies the request count by up to 10.</p>
<p><strong>Alert on:</strong> <code>ApproximateAgeOfOldestMessage</code> (the best "we're falling behind" signal), <code>ApproximateNumberOfMessagesVisible</code> trend, <em>any</em> message in a DLQ (<code>ApproximateNumberOfMessagesVisible &gt; 0</code> on the DLQ), <code>NumberOfMessagesSent</code> dropping to zero (producer broke), and SNS <code>NumberOfNotificationsFailed</code> and <code>NumberOfNotificationsFilteredOut-InvalidAttributes</code>.</p>`,
`<p><strong>Scaling</strong> הוא תפקיד של ה-consumer: SQS standard סופג כל מה ששולחים; מגדילים workers לפי ה-backlog. ב-ECS או EKS עושים scaling לפי <em>backlog לכל worker</em> (<code>ApproximateNumberOfMessagesVisible</code> חלקי מספר ה-tasks שרצים, למשל עם ה-SQS scaler של KEDA) ולא לפי CPU. ב-FIFO, רמת המקביליות שווה למספר ה-message groups הפעילים: group id אחד לכל ההודעות = consumer אחד בכל רגע.</p>
<p><strong>אמינות:</strong> SQS ו-SNS שומרים הודעות בכמה עותקים על פני availability zones בתוך ה-region. הם אזוריים: ל-failover בין regions מפרסמים ל-topic ב-region השני או משכפלים עם EventBridge. מתכננים ל-at-least-once בכל מקום: consumers אידמפוטנטיים (pr-idempotency), DLQ על כל queue <em>וגם</em> על subscriptions של SNS ל-Lambda או ל-HTTPS.</p>
<p><strong>תמחור (נכון ל-2026, us-east-1):</strong> SQS standard עולה $0.40 למיליון בקשות, FIFO עולה $0.50 למיליון (מדרגות זולות יותר מעל 100 מיליארד בחודש), והמיליון הראשון חינם. כל קריאת API היא בקשה, וכל <strong>חתיכה של 64 KB</strong> מה-payload נספרת כבקשה, כך שהודעה של 1 MiB מחויבת כ-16. ב-SNS משלמים $0.50 למיליון publishes אחרי המיליון החינמי; מסירה ל-SQS ול-Lambda חינם, ומסירה ל-HTTPS עולה $0.06 לכל 100,000. העברת מידע בתוך ה-region חינם.</p>
<p><strong>החשבונית המפתיעה הקלאסית:</strong> short polling. Worker שמריץ <code>ReceiveMessage</code> בלולאה עם <code>WaitTimeSeconds=0</code> ו-sleep של 100 ms על queue ריק עושה בערך 10 קריאות בשנייה: 26 מיליון בקשות בחודש, בערך $10 ל-worker לחודש על כלום, כפול 200 Pod-ים. עם long polling של 20 שניות אותו worker בטל עושה בערך 130,000 קריאות בחודש. הקלאסיקה השנייה: לשלוח הודעה אחת בכל קריאה במקום batches של 10, וזה מכפיל את מספר הבקשות עד פי 10.</p>
<p><strong>מתריעים על:</strong> <code>ApproximateAgeOfOldestMessage</code> (הסימן הכי טוב ל"אנחנו מפגרים"), המגמה של <code>ApproximateNumberOfMessagesVisible</code>, <em>כל</em> הודעה ב-DLQ (<code>ApproximateNumberOfMessagesVisible &gt; 0</code> על ה-DLQ), <code>NumberOfMessagesSent</code> שיורד לאפס (ה-producer נשבר), ו-<code>NumberOfNotificationsFailed</code> ו-<code>NumberOfNotificationsFilteredOut-InvalidAttributes</code> של SNS.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
      body: t(
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>SQS standard</td><td>Storage Queues</td><td>Pub/Sub pull subscription, Cloud Tasks</td><td>Storage Queues: 64 KB messages, cheap and simple; Cloud Tasks dispatches HTTP calls with rate limits</td></tr>
<tr><td>SQS FIFO</td><td>Service Bus queues with sessions</td><td>Pub/Sub with ordering keys (+ exactly-once delivery)</td><td>Service Bus adds transactions, scheduled messages and peek-lock; Premium supports up to 100 MB messages</td></tr>
<tr><td>SNS</td><td>Service Bus topics + subscriptions; Event Grid for push</td><td>Pub/Sub topic + push subscriptions</td><td>Pub/Sub subscriptions store messages (7 days by default), so a topic plus subscriptions is both SNS and SQS in one; 10 MB messages</td></tr>
<tr><td>SNS filter policy</td><td>Service Bus SQL/correlation filters</td><td>Pub/Sub subscription filters</td><td>Same idea: filter in the broker, not in the consumer</td></tr>
</table>
<p><strong>Migrating from Service Bus:</strong> peek-lock maps to the visibility timeout, <code>MaxDeliveryCount</code> to <code>maxReceiveCount</code>, sessions to FIFO message groups, topics with subscriptions to SNS to SQS fan-out. There are no broker transactions across queues and no scheduled enqueue beyond 15 minutes, so use EventBridge Scheduler for long delays.</p>`,
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>SQS standard</td><td>Storage Queues</td><td>Pub/Sub pull subscription, Cloud Tasks</td><td>Storage Queues: הודעות של 64 KB, זול ופשוט; Cloud Tasks שולח קריאות HTTP עם rate limits</td></tr>
<tr><td>SQS FIFO</td><td>Service Bus queues עם sessions</td><td>Pub/Sub עם ordering keys (ועם exactly-once delivery)</td><td>Service Bus מוסיף טרנזקציות, הודעות מתוזמנות ו-peek-lock; Premium תומך בהודעות עד 100 MB</td></tr>
<tr><td>SNS</td><td>Service Bus topics עם subscriptions; Event Grid ל-push</td><td>Pub/Sub topic עם push subscriptions</td><td>ב-Pub/Sub ה-subscriptions שומרות הודעות (7 ימים כברירת מחדל), כך ש-topic עם subscriptions הוא SNS ו-SQS ביחד; הודעות עד 10 MB</td></tr>
<tr><td>SNS filter policy</td><td>SQL/correlation filters של Service Bus</td><td>Pub/Sub subscription filters</td><td>אותו רעיון: מסננים ב-broker, לא ב-consumer</td></tr>
</table>
<p><strong>מעבר מ-Service Bus:</strong> peek-lock הופך ל-visibility timeout, <code>MaxDeliveryCount</code> הופך ל-<code>maxReceiveCount</code>, sessions הופכות ל-message groups של FIFO, ו-topics עם subscriptions הופכים ל-fan-out של SNS ל-SQS. אין טרנזקציות של ה-broker בין queues ואין תזמון הכנסה מעבר ל-15 דקות, אז להשהיות ארוכות משתמשים ב-EventBridge Scheduler.</p>`
      )
    }
  ],
  diagram:
`  producer ─Publish─▶ SNS topic "orders"
                        ├─ filter {eventType: order.created|refunded} ─▶ SQS billing ─▶ Lambda (batch, partial failures)
                        │                                                   └─ 5 failed receives ─▶ billing-dlq (14 d)
                        ├─ filter {eventType: order.created} ─────────▶ SQS email   ─▶ ECS workers (long polling)
                        └─ (no filter) ───────────────────────────────▶ Firehose ─▶ S3 archive`,
  handsOn: [
    { cmd: "aws sqs receive-message --queue-url $Q --wait-time-seconds 20 --max-number-of-messages 10 --attribute-names ApproximateReceiveCount",
      what: t("Long-poll up to 10 messages and see how many times each was already received; the count rising toward maxReceiveCount is a poison message.", "לעשות long polling לעד 10 הודעות ולראות כמה פעמים כל אחת כבר התקבלה; מונה שמטפס לכיוון maxReceiveCount מסמן poison message.") },
    { cmd: "aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:111122223333:billing-dlq --max-number-of-messages-per-second 50",
      what: t("Redrive the DLQ back to its source queue at a controlled rate after the fix is deployed.", "להחזיר את ה-DLQ ל-queue המקורי בקצב מבוקר אחרי שהתיקון עלה.") },
    { cmd: "aws sns publish --topic-arn $TOPIC --message '{\"eventType\":\"order.created\",\"orderId\":\"981\"}'",
      what: t("Publish once and check which subscribed queues received it; a queue that didn't is filtered out by its policy.", "לפרסם פעם אחת ולבדוק אילו queues קיבלו; queue שלא קיבל סונן על ידי ה-policy שלו.") },
    { cmd: "aws lambda update-event-source-mapping --uuid $UUID --function-response-types ReportBatchItemFailures --scaling-config '{\"MaximumConcurrency\":20}'",
      what: t("Turn on partial batch responses and cap how much concurrency this queue may use.", "להפעיל partial batch responses ולהגביל כמה concurrency ה-queue הזה יכול לצרוך.") },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/SQS --metric-name ApproximateAgeOfOldestMessage --dimensions Name=QueueName,Value=billing --statistics Maximum --period 60 --start-time 2026-12-13T08:00:00Z --end-time 2026-12-13T09:00:00Z",
      what: t("The one metric that tells you consumers are falling behind, in seconds.", "המדד היחיד שאומר לך בשניות שה-consumers מפגרים.") }
  ],
  mnemonic: t(
    "SQS pulls, SNS pushes. Hide it (visibility), wait for it (long poll), bin it after 5 (DLQ). 64 KB = one request.",
    "SQS מושכים, SNS דוחף. מסתירים (visibility), מחכים (long poll), זורקים אחרי 5 (DLQ). 64 KB = בקשה אחת."
  ),
  pitfalls: [
    t("Visibility timeout shorter than processing time (or shorter than 6x the Lambda timeout): messages reappear mid-processing and are handled twice or more.",
      "Visibility timeout קצר מזמן העיבוד (או קצר מפי 6 מה-timeout של ה-Lambda): הודעות חוזרות באמצע העיבוד ומטופלות פעמיים ויותר."),
    t("No ReportBatchItemFailures on a Lambda consumer: one poison message fails the batch, the good nine are retried with it until all ten land in the DLQ.",
      "בלי ReportBatchItemFailures ב-consumer של Lambda: הודעה רעילה אחת מפילה את ה-batch, תשע הטובות חוזרות איתה עד שכל העשר נוחתות ב-DLQ."),
    t("One MessageGroupId for every FIFO message: ordering is global, so throughput collapses to one batch at a time. Use the entity id (order id, customer id) as the group.",
      "MessageGroupId אחד לכל הודעות ה-FIFO: הסדר הופך גלובלי, וה-throughput קורס ל-batch אחד בכל פעם. משתמשים ב-id של הישות (order id, customer id) בתור ה-group."),
    t("DLQ retention equal to the source queue on a standard queue: messages keep their original enqueue time and can expire in the DLQ before anyone looks.",
      "Retention של ה-DLQ שווה לזה של ה-queue המקורי ב-standard queue: ההודעות שומרות את זמן ההכנסה המקורי ויכולות לפוג ב-DLQ לפני שמישהו מסתכל.")
  ],
  interview: [
    { q: t("How do you get exactly-once processing with SQS?", "איך משיגים עיבוד exactly-once עם SQS?"),
      a: t("You don't get it from the transport alone. Standard is at-least-once; FIFO deduplicates sends within 5 minutes but a consumer can still crash after its side effect and before DeleteMessage. Make the consumer idempotent: a dedup key stored with a conditional write (DynamoDB attribute_not_exists) or a unique constraint, in the same transaction as the side effect where possible.",
           "לא מקבלים את זה מהתשתית לבד. Standard הוא at-least-once; FIFO עושה deduplication לשליחות בתוך 5 דקות, אבל consumer עדיין יכול לקרוס אחרי ה-side effect ולפני DeleteMessage. הופכים את ה-consumer לאידמפוטנטי: dedup key שנשמר עם conditional write (attribute_not_exists ב-DynamoDB) או unique constraint, באותה טרנזקציה של ה-side effect כשאפשר.") },
    { q: t("Why SNS to SQS fan-out instead of SNS straight to each Lambda?", "למה fan-out של SNS ל-SQS במקום SNS ישירות לכל Lambda?"),
      a: t("The queue gives each consumer a buffer, its own retry pace, batching, a DLQ, concurrency control and the ability to pause or redrive. SNS to Lambda directly is async invocation with limited retries; a slow or broken consumer either drops events or gets hammered. The queue isolates consumers from each other.",
           "ה-queue נותן לכל consumer buffer, קצב retries משלו, batching, DLQ, שליטה ב-concurrency ויכולת לעצור או לעשות redrive. SNS ישירות ל-Lambda הוא הפעלה אסינכרונית עם retries מוגבלים; consumer איטי או שבור או מאבד events או מופצץ. ה-queue מבודד את ה-consumers אחד מהשני.") }
  ],
  quiz: [
    { q: t("A Lambda function has a 60-second timeout and consumes an SQS queue. Recommended minimum visibility timeout?", "לפונקציית Lambda יש timeout של 60 שניות והיא צורכת SQS queue. מה ה-visibility timeout המינימלי המומלץ?"),
      options: [t("30 seconds (the default)", "30 שניות (ברירת המחדל)"), t("60 seconds", "60 שניות"), t("6 minutes", "6 דקות"), t("12 hours", "12 שעות")],
      answer: 2,
      explain: t("AWS recommends at least 6 times the function timeout, so throttled and retried batches don't reappear while still in flight.",
                 "AWS ממליצים לפחות פי 6 מה-timeout של הפונקציה, כדי ש-batches שעברו throttle או retry לא יחזרו בזמן שהם עדיין בעיבוד.") },
    { q: t("How many billable SQS requests is one SendMessage with a 200 KB payload?", "כמה בקשות לחיוב ב-SQS זה SendMessage אחד עם payload של 200 KB?"),
      options: [t("4", "4"), t("1", "1"), t("2", "2"), t("200", "200")],
      answer: 0,
      explain: t("Each 64 KB chunk counts as one request: 200 KB / 64 KB = 3.1, rounded up to 4.",
                 "כל חתיכה של 64 KB נספרת כבקשה: 200 KB / 64 KB = 3.1, מעוגל למעלה ל-4.") },
    { q: t("Which statement about SNS FIFO topics is true?", "איזו טענה על SNS FIFO topics נכונה?"),
      options: [t("They can push to HTTPS endpoints in order", "הם יכולים לדחוף ל-HTTPS endpoints לפי הסדר"), t("They deliver only to SQS queues and keep order per message group", "הם מוסרים רק ל-SQS queues ושומרים סדר לכל message group"), t("They have no throughput limit", "אין להם מגבלת throughput"), t("They replace the need for a DLQ", "הם מייתרים את הצורך ב-DLQ")],
      answer: 1,
      explain: t("SNS FIFO subscribers must be SQS queues; order is per message group, with per-topic and per-group throughput limits.",
                 "ה-subscribers של SNS FIFO חייבים להיות SQS queues; הסדר נשמר לכל message group, ויש מגבלות throughput לכל topic ולכל group.") },
    { q: t("SNS publishes fine but the SSE-KMS queue receives nothing. Most likely cause?", "SNS מפרסם בלי בעיה אבל ה-queue עם SSE-KMS לא מקבל כלום. מה הסיבה הסבירה?"),
      options: [t("Long polling is off", "Long polling כבוי"), t("The message is larger than 64 KB", "ההודעה גדולה מ-64 KB"), t("RawMessageDelivery is true", "RawMessageDelivery מוגדר true"), t("The KMS key policy doesn't allow sns.amazonaws.com to use the key", "ה-key policy של KMS לא מרשה ל-sns.amazonaws.com להשתמש במפתח")],
      answer: 3,
      explain: t("SNS must call kms:GenerateDataKey and kms:Decrypt on the queue's key. With the AWS managed aws/sqs key you can't grant that; use SSE-SQS or a customer managed key.",
                 "SNS צריך לקרוא ל-kms:GenerateDataKey ול-kms:Decrypt על המפתח של ה-queue. עם המפתח המנוהל aws/sqs אי אפשר לתת את זה; משתמשים ב-SSE-SQS או ב-customer managed key.") }
  ],
  related: ["cloud-event-services", "arch-queues", "arch-brokers", "pr-queue-kinds", "pr-idempotency", "cloud-serverless", "aws-dynamodb", "aws-kinesis"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "aws-kinesis",
  track: "aws",
  order: 12,
  icon: "🌊",
  level: 3,
  minutes: 20,
  title: t("Kinesis Data Streams and Firehose: Shards, Consumers and Delivery", "Kinesis Data Streams ו-Firehose: shards, consumers ומסירה"),
  tldr: t(
    "Kinesis Data Streams is an ordered, replayable log split into shards: each shard takes 1 MB/s or 1,000 records/s in and serves 2 MB/s out, keeps data 24 hours by default (up to 365 days), and routes records by partition key, so one hot key means one hot shard. Firehose is the no-code pipe that buffers a stream and lands it in S3, Redshift, OpenSearch or Iceberg, optionally as Parquet.",
    "Kinesis Data Streams הוא log מסודר שאפשר לנגן מחדש, מחולק ל-shards: כל shard מקבל 1 MB או 1,000 records בשנייה ומגיש 2 MB בשנייה, שומר מידע 24 שעות כברירת מחדל (עד 365 ימים), ומנתב records לפי partition key, כך ש-key חם אחד הוא shard חם אחד. Firehose הוא הצינור בלי קוד שאוסף stream ל-buffer ומנחית אותו ב-S3, Redshift, OpenSearch או Iceberg, ואם רוצים גם כ-Parquet."
  ),
  analogy: t(
    "A Kinesis stream is a highway with numbered lanes (shards). Each car (record) is assigned a lane by its license plate (partition key), so cars with the same plate stay in order in the same lane. Each lane has a speed limit; if every car has the same plate, one lane jams while the others are empty. Toll cameras record everything for 24 hours or longer, so any team can rewind the footage. Firehose is the shuttle bus at the end of the highway: it waits until it's full or the timer runs out, then drives everyone to the warehouse (S3).",
    "Stream של Kinesis הוא כביש מהיר עם נתיבים ממוספרים (shards). כל מכונית (record) מקבלת נתיב לפי מספר הרישוי שלה (partition key), כך שמכוניות עם אותו מספר נשארות בסדר באותו נתיב. לכל נתיב יש מגבלת מהירות; אם לכל המכוניות יש אותו מספר, נתיב אחד פקוק והשאר ריקים. מצלמות האגרה מקליטות הכל ל-24 שעות או יותר, כך שכל צוות יכול להריץ אחורה. Firehose הוא השאטל בסוף הכביש: הוא מחכה עד שהוא מלא או שהטיימר נגמר, ואז לוקח את כולם למחסן (S3)."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>cloud-event-services</strong> placed streams next to queues and buses, and <strong>data-stream-processing</strong> covered windows and state. This lesson is the AWS operating manual.</p>
<ul>
<li><strong>Kinesis Data Streams (KDS)</strong>: a managed, ordered, replayable log. Producers <code>PutRecord(s)</code>; many independent consumers read the same data at their own position. Records are not deleted when read; they expire after the retention period.</li>
<li><strong>Amazon Data Firehose</strong> (formerly Kinesis Data Firehose): a managed delivery pipe. No consumers to write: it buffers records (from Direct PUT, a KDS stream or MSK), optionally transforms them with Lambda or converts JSON to Parquet/ORC, and delivers to S3, Redshift, OpenSearch, Splunk, Snowflake, Iceberg tables or any HTTP endpoint.</li>
</ul>
<p><strong>Use KDS when:</strong> several consumers need the same events (analytics, fraud, audit), you need per-key ordering, replay after a bug, or real-time clickstream, IoT telemetry, logs and CDC. <strong>Use Firehose when:</strong> the goal is simply "get these events into the lake or the search cluster" with near-real-time latency (seconds to minutes).</p>
<table>
<tr><th>Need</th><th>Pick</th><th>Why</th></tr>
<tr><td>Work queue, per-message ack and retry, no replay</td><td>SQS</td><td>Simplest, pay per request, scales without shards</td></tr>
<tr><td>AWS-native stream, Lambda consumers, little ops</td><td>Kinesis Data Streams</td><td>Serverless, IAM, on-demand mode, tight Lambda and Firehose integration</td></tr>
<tr><td>Kafka API, Kafka Connect / Streams, long retention, portability</td><td>MSK (provisioned, Express or Serverless)</td><td>The Kafka ecosystem and client compatibility; you manage partitions, topics and more knobs</td></tr>
<tr><td>Just land events in S3 / Redshift / OpenSearch</td><td>Firehose (Direct PUT)</td><td>No consumer code at all</td></tr>
</table>`,
`<p>השיעור <strong>cloud-event-services</strong> מיקם streams ליד queues ו-buses, ו-<strong>data-stream-processing</strong> כיסה windows ו-state. השיעור הזה הוא מדריך ההפעלה של AWS.</p>
<ul>
<li><strong>Kinesis Data Streams (KDS)</strong>: log מנוהל, מסודר, שאפשר לנגן מחדש. Producers כותבים עם <code>PutRecord(s)</code>; הרבה consumers עצמאיים קוראים את אותו מידע, כל אחד מהמיקום שלו. Records לא נמחקים כשקוראים אותם; הם פגים אחרי תקופת ה-retention.</li>
<li><strong>Amazon Data Firehose</strong> (לשעבר Kinesis Data Firehose): צינור מסירה מנוהל. אין consumers לכתוב: הוא אוסף records ל-buffer (מ-Direct PUT, מ-stream של KDS או מ-MSK), אפשר להוסיף טרנספורמציה עם Lambda או המרה מ-JSON ל-Parquet/ORC, ומוסר ל-S3, Redshift, OpenSearch, Splunk, Snowflake, טבלאות Iceberg או כל HTTP endpoint.</li>
</ul>
<p><strong>משתמשים ב-KDS כש:</strong> כמה consumers צריכים את אותם events (אנליטיקה, fraud, audit), צריך סדר לכל key, replay אחרי באג, או clickstream בזמן אמת, טלמטריה של IoT, לוגים ו-CDC. <strong>משתמשים ב-Firehose כש:</strong> המטרה היא פשוט "להכניס את ה-events ל-lake או ל-cluster של החיפוש" ב-latency כמעט בזמן אמת (שניות עד דקות).</p>
<table>
<tr><th>צורך</th><th>בחירה</th><th>למה</th></tr>
<tr><td>Work queue, אישור ו-retry לכל הודעה, בלי replay</td><td>SQS</td><td>הכי פשוט, משלמים לפי בקשה, גדל בלי shards</td></tr>
<tr><td>Stream של AWS, consumers של Lambda, מעט תפעול</td><td>Kinesis Data Streams</td><td>Serverless, IAM, מצב on-demand, אינטגרציה הדוקה עם Lambda ו-Firehose</td></tr>
<tr><td>Kafka API, Kafka Connect / Streams, retention ארוך, ניידות</td><td>MSK (provisioned, Express או Serverless)</td><td>האקוסיסטם של Kafka ותאימות ל-clients; אתה מנהל partitions, topics והרבה יותר כפתורים</td></tr>
<tr><td>רק להנחית events ב-S3 / Redshift / OpenSearch</td><td>Firehose (Direct PUT)</td><td>בלי קוד consumer בכלל</td></tr>
</table>`
      )
    },
    {
      h: t("The core model: shards, partition keys, modes and limits", "המודל: shards, partition keys, מצבים ומגבלות"),
      body: t(
`<p>A stream is a set of <strong>shards</strong>. Each shard owns a range of the 128-bit hash space; the MD5 hash of a record's <strong>partition key</strong> picks the shard. Inside a shard, records are strictly ordered by <strong>sequence number</strong>. Same key = same shard = in order. Different keys have no ordering guarantee between them.</p>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Write per shard</td><td>1 MB/s or 1,000 records/s, whichever comes first</td></tr>
<tr><td>Read per shard (shared, GetRecords)</td><td>2 MB/s and 5 GetRecords calls/s, shared by all polling consumers</td></tr>
<tr><td>Read per shard (enhanced fan-out)</td><td>2 MB/s <em>per consumer</em>, pushed over HTTP/2; 20 registered consumers per stream (50 with On-demand Advantage)</td></tr>
<tr><td>Max record size</td><td>10 MiB (raised from 1 MiB in 2025; large records use burst capacity)</td></tr>
<tr><td>PutRecords batch</td><td>500 records per call</td></tr>
<tr><td>Retention</td><td>24 hours default, up to 7 days (extended) or 365 days (long-term)</td></tr>
<tr><td>On-demand stream ceiling</td><td>Starts at 4 MB/s write; scales to 10 GB/s write in the largest regions (200 MB/s elsewhere unless raised)</td></tr>
</table>
<p><strong>Capacity modes:</strong></p>
<ul>
<li><strong>Provisioned</strong>: you set the shard count and reshard with <code>UpdateShardCount</code> or split/merge. Sizing: <code>shards = ceil(max(write_MB_per_s / 1, read_MB_per_s / 2, records_per_s / 1000))</code>. Granular control: you can split exactly the hot shard.</li>
<li><strong>On-demand Standard</strong>: no shard math; pay per GB in and out plus a per-stream hour. It absorbs up to double the peak of the last 30 days; traffic that more than doubles within 15 minutes gets throttled while it scales. It splits shards evenly and does <em>not</em> isolate a single hot key.</li>
<li><strong>On-demand Advantage</strong> (account-level, 2025+): no per-stream charge, much lower per-GB prices, free enhanced fan-out, warm throughput you can pre-set before a launch, but a commitment of 25 MiB/s ingest and 25 MiB/s retrieval across the region's on-demand streams.</li>
</ul>
<p><strong>Hot shards:</strong> a partition key like <code>"eu-west"</code> or a single big tenant sends everything to one shard, which throttles at 1 MB/s (<code>ProvisionedThroughputExceededException</code>) while the stream average looks fine. Use high-cardinality keys (device id, user id, order id), or add a random suffix when you don't need per-key order. Partition key choice is <em>also</em> your ordering and parallelism choice: you can't have both global order and scale.</p>`,
`<p>Stream הוא אוסף של <strong>shards</strong>. כל shard אחראי על טווח במרחב ה-hash של 128 ביט; ה-hash מסוג MD5 של ה-<strong>partition key</strong> של ה-record בוחר את ה-shard. בתוך shard, ה-records מסודרים בקפדנות לפי <strong>sequence number</strong>. אותו key = אותו shard = לפי הסדר. בין keys שונים אין הבטחת סדר.</p>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>כתיבה לכל shard</td><td>1 MB בשנייה או 1,000 records בשנייה, מה שמגיע קודם</td></tr>
<tr><td>קריאה לכל shard (משותפת, GetRecords)</td><td>2 MB בשנייה ו-5 קריאות GetRecords בשנייה, משותפים לכל ה-consumers שעושים polling</td></tr>
<tr><td>קריאה לכל shard (enhanced fan-out)</td><td>2 MB בשנייה <em>לכל consumer</em>, ב-push על HTTP/2; עד 20 consumers רשומים ל-stream (50 עם On-demand Advantage)</td></tr>
<tr><td>גודל record מקסימלי</td><td>10 MiB (עלה מ-1 MiB ב-2025; records גדולים משתמשים ב-burst capacity)</td></tr>
<tr><td>Batch של PutRecords</td><td>500 records לקריאה</td></tr>
<tr><td>Retention</td><td>24 שעות כברירת מחדל, עד 7 ימים (extended) או 365 ימים (long-term)</td></tr>
<tr><td>תקרה ל-stream במצב on-demand</td><td>מתחיל ב-4 MB בשנייה לכתיבה; גדל עד 10 GB בשנייה ב-regions הגדולים (200 MB בשנייה בשאר, אלא אם מגדילים)</td></tr>
</table>
<p><strong>מצבי capacity:</strong></p>
<ul>
<li><strong>Provisioned</strong>: אתה קובע את מספר ה-shards ועושה resharding עם <code>UpdateShardCount</code> או split/merge. חישוב גודל: <code>shards = ceil(max(write_MB_per_s / 1, read_MB_per_s / 2, records_per_s / 1000))</code>. שליטה מדויקת: אפשר לפצל בדיוק את ה-shard החם.</li>
<li><strong>On-demand Standard</strong>: בלי חשבון shards; משלמים לכל GB שנכנס ויוצא ועוד תשלום לשעת stream. הוא סופג עד פי שניים מה-peak של 30 הימים האחרונים; תנועה שיותר מוכפלת תוך 15 דקות עוברת throttling בזמן שהוא גדל. הוא מפצל shards באופן שווה ו<em>לא</em> מבודד key חם בודד.</li>
<li><strong>On-demand Advantage</strong> (הגדרה ברמת ה-account, מ-2025): בלי תשלום לכל stream, מחירים לכל GB נמוכים בהרבה, enhanced fan-out בחינם, ו-warm throughput שאפשר לקבוע מראש לפני השקה, אבל עם התחייבות של 25 MiB בשנייה בכתיבה ו-25 MiB בשנייה בקריאה על פני כל ה-streams במצב on-demand ב-region.</li>
</ul>
<p><strong>Shards חמים:</strong> partition key כמו <code>"eu-west"</code> או tenant גדול אחד שולח הכל ל-shard אחד, שעושה throttle ב-1 MB בשנייה (<code>ProvisionedThroughputExceededException</code>) בזמן שהממוצע של ה-stream נראה תקין. משתמשים ב-keys עם cardinality גבוה (device id, user id, order id), או מוסיפים סיומת אקראית כשלא צריך סדר לכל key. הבחירה של ה-partition key היא <em>גם</em> הבחירה של הסדר והמקביליות: אי אפשר לקבל גם סדר גלובלי וגם scale.</p>`
      )
    },
    {
      h: t("Hands-on: create, produce, consume (KCL and Lambda), deliver with Firehose", "Hands-on: יוצרים, כותבים, צורכים (KCL ו-Lambda) ומוסרים עם Firehose"),
      body: t(
`<pre>$ aws kinesis create-stream --stream-name clicks --stream-mode-details StreamMode=ON_DEMAND
$ aws kinesis put-record --stream-name clicks --partition-key user-42 \\
    --data '{"page":"/checkout","ts":1765612800}' --cli-binary-format raw-in-base64-out
{ "ShardId": "shardId-000000000003", "SequenceNumber": "49657...3554" }
$ aws kinesis describe-stream-summary --stream-name clicks \\
    --query 'StreamDescriptionSummary.{Mode:StreamModeDetails.StreamMode,Shards:OpenShardCount,RetentionH:RetentionPeriodHours,Consumers:ConsumerCount}'
{ "Mode": "ON_DEMAND", "Shards": 4, "RetentionH": 24, "Consumers": 0 }</pre>
<p><strong>Consumers, option 1: KCL</strong> (Kinesis Client Library, Java; other languages through the MultiLangDaemon). It assigns shards to workers through <strong>leases</strong> stored in a <strong>DynamoDB table</strong> named after your application, and <strong>checkpoints</strong> the last processed sequence number there. A worker dies, another takes the lease and resumes from the checkpoint. KCL 3.x adds tables for worker metrics and coordinator state and balances leases by worker CPU. Checkpoint <em>after</em> processing (at-least-once), and remember: renaming the application means a new lease table and starting from the wrong position.</p>
<p><strong>Consumers, option 2: Lambda event source mapping</strong>, which polls each shard (once per second at base rate) or uses an enhanced fan-out consumer:</p>
<pre>resource "aws_lambda_event_source_mapping" "clicks" {
  event_source_arn                   = aws_kinesis_stream.clicks.arn
  function_name                      = aws_lambda_function.enrich.arn
  starting_position                  = "LATEST"
  batch_size                         = 500
  maximum_batching_window_in_seconds = 5
  parallelization_factor             = 4      # 1-10 concurrent batches per shard, order kept per key
  bisect_batch_on_function_error     = true   # split a failing batch to find the poison record
  maximum_retry_attempts             = 3      # default -1 = retry until the record expires
  maximum_record_age_in_seconds      = 3600
  function_response_types            = ["ReportBatchItemFailures"]
  destination_config {
    on_failure { destination_arn = aws_sqs_queue.clicks_failed.arn }
  }
}</pre>
<p><strong>Firehose to S3 as Parquet</strong>, partitioned by date, with buffering hints (bigger buffers = fewer, larger files = cheaper queries):</p>
<pre>$ aws firehose create-delivery-stream --delivery-stream-name clicks-to-lake \\
    --delivery-stream-type KinesisStreamAsSource \\
    --kinesis-stream-source-configuration KinesisStreamARN=arn:aws:kinesis:eu-west-1:111122223333:stream/clicks,RoleARN=arn:aws:iam::111122223333:role/firehose-clicks \\
    --extended-s3-destination-configuration file://s3-dest.json
# s3-dest.json (excerpt)
"BufferingHints": { "SizeInMBs": 128, "IntervalInSeconds": 300 },
"Prefix": "clicks/dt=!{timestamp:yyyy-MM-dd}/",
"ErrorOutputPrefix": "errors/!{firehose:error-output-type}/",
"DataFormatConversionConfiguration": { "Enabled": true,
  "SchemaConfiguration": { "DatabaseName": "lake", "TableName": "clicks", "RoleARN": "..." },
  "OutputFormatConfiguration": { "Serializer": { "ParquetSerDe": {} } } }</pre>
<p><strong>Producer in Python</strong>: batch with <code>put_records</code> and retry only the failed entries, because a 200 response can still contain per-record failures:</p>
<pre>resp = kinesis.put_records(StreamName="clicks", Records=[
    {"Data": json.dumps(e).encode(), "PartitionKey": e["userId"]} for e in batch])
if resp["FailedRecordCount"]:
    retry = [batch[i] for i, r in enumerate(resp["Records"]) if "ErrorCode" in r]
    # back off with jitter, then resend only these</pre>`,
`<pre>$ aws kinesis create-stream --stream-name clicks --stream-mode-details StreamMode=ON_DEMAND
$ aws kinesis put-record --stream-name clicks --partition-key user-42 \\
    --data '{"page":"/checkout","ts":1765612800}' --cli-binary-format raw-in-base64-out
{ "ShardId": "shardId-000000000003", "SequenceNumber": "49657...3554" }
$ aws kinesis describe-stream-summary --stream-name clicks \\
    --query 'StreamDescriptionSummary.{Mode:StreamModeDetails.StreamMode,Shards:OpenShardCount,RetentionH:RetentionPeriodHours,Consumers:ConsumerCount}'
{ "Mode": "ON_DEMAND", "Shards": 4, "RetentionH": 24, "Consumers": 0 }</pre>
<p><strong>Consumers, אפשרות 1: KCL</strong> (Kinesis Client Library ב-Java; שפות אחרות דרך ה-MultiLangDaemon). הוא מחלק shards ל-workers דרך <strong>leases</strong> שנשמרים ב<strong>טבלת DynamoDB</strong> שנקראת על שם האפליקציה, ושומר שם <strong>checkpoint</strong> של ה-sequence number האחרון שעובד. Worker מת, worker אחר לוקח את ה-lease וממשיך מה-checkpoint. KCL 3.x מוסיף טבלאות ל-metrics של ה-workers ול-state של ה-coordinator, ומאזן leases לפי ה-CPU של ה-workers. עושים checkpoint <em>אחרי</em> העיבוד (at-least-once), וזוכרים: לשנות את שם האפליקציה זה טבלת leases חדשה והתחלה מהמיקום הלא נכון.</p>
<p><strong>Consumers, אפשרות 2: Lambda event source mapping</strong>, שעושה polling לכל shard (פעם בשנייה בקצב הבסיסי) או משתמש ב-consumer של enhanced fan-out:</p>
<pre>resource "aws_lambda_event_source_mapping" "clicks" {
  event_source_arn                   = aws_kinesis_stream.clicks.arn
  function_name                      = aws_lambda_function.enrich.arn
  starting_position                  = "LATEST"
  batch_size                         = 500
  maximum_batching_window_in_seconds = 5
  parallelization_factor             = 4      # 1-10 concurrent batches per shard, order kept per key
  bisect_batch_on_function_error     = true   # split a failing batch to find the poison record
  maximum_retry_attempts             = 3      # default -1 = retry until the record expires
  maximum_record_age_in_seconds      = 3600
  function_response_types            = ["ReportBatchItemFailures"]
  destination_config {
    on_failure { destination_arn = aws_sqs_queue.clicks_failed.arn }
  }
}</pre>
<p><strong>Firehose ל-S3 כ-Parquet</strong>, עם חלוקה לפי תאריך ו-buffering hints (buffers גדולים יותר = פחות קבצים וגדולים יותר = שאילתות זולות יותר):</p>
<pre>$ aws firehose create-delivery-stream --delivery-stream-name clicks-to-lake \\
    --delivery-stream-type KinesisStreamAsSource \\
    --kinesis-stream-source-configuration KinesisStreamARN=arn:aws:kinesis:eu-west-1:111122223333:stream/clicks,RoleARN=arn:aws:iam::111122223333:role/firehose-clicks \\
    --extended-s3-destination-configuration file://s3-dest.json
# s3-dest.json (excerpt)
"BufferingHints": { "SizeInMBs": 128, "IntervalInSeconds": 300 },
"Prefix": "clicks/dt=!{timestamp:yyyy-MM-dd}/",
"ErrorOutputPrefix": "errors/!{firehose:error-output-type}/",
"DataFormatConversionConfiguration": { "Enabled": true,
  "SchemaConfiguration": { "DatabaseName": "lake", "TableName": "clicks", "RoleARN": "..." },
  "OutputFormatConfiguration": { "Serializer": { "ParquetSerDe": {} } } }</pre>
<p><strong>Producer ב-Python</strong>: עושים batch עם <code>put_records</code> ומנסים שוב רק את הרשומות שנכשלו, כי גם תשובה 200 יכולה להכיל כישלונות של records בודדים:</p>
<pre>resp = kinesis.put_records(StreamName="clicks", Records=[
    {"Data": json.dumps(e).encode(), "PartitionKey": e["userId"]} for e in batch])
if resp["FailedRecordCount"]:
    retry = [batch[i] for i, r in enumerate(resp["Records"]) if "ErrorCode" in r]
    # back off with jitter, then resend only these</pre>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Identity:</strong> producers get <code>kinesis:PutRecord</code> and <code>kinesis:PutRecords</code> on the stream ARN only; consumers get <code>GetRecords</code>, <code>GetShardIterator</code>, <code>DescribeStreamSummary</code>, <code>ListShards</code> (plus <code>SubscribeToShard</code> and the consumer ARN for enhanced fan-out) and, for KCL, read/write on its DynamoDB lease tables. Cross-account access: a <strong>resource-based policy</strong> on the stream or consumer instead of role chaining.</li>
<li><strong>Encryption:</strong> server-side encryption with KMS (<code>aws/kinesis</code> or a customer managed key). With a customer managed key, every producer and consumer role also needs <code>kms:GenerateDataKey</code> / <code>kms:Decrypt</code>, and the key policy must allow them. Firehose encrypts its S3 output with the bucket's settings or its own KMS key.</li>
<li><strong>Network:</strong> <strong>interface VPC endpoints</strong> exist for Kinesis Data Streams and Firehose, so producers in private subnets don't pay NAT gateway per-GB charges on every event (at scale that is often the biggest line). Firehose writing into a VPC OpenSearch domain needs subnets and security groups configured on the delivery stream.</li>
<li><strong>Firehose role:</strong> one IAM role per delivery stream with exactly: read the source stream, write the bucket prefix, read the Glue table for format conversion, invoke the transform Lambda, write CloudWatch error logs.</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: IoT devices given long-lived access keys with <code>kinesis:*</code> (use IoT Core rules or Cognito / short-lived credentials instead); Firehose errors going to a prefix nobody monitors, so transform failures silently pile up in <code>errors/</code>; streams carrying PII with 365-day retention and no data classification.</blockquote>`,
`<ul>
<li><strong>זהות:</strong> producers מקבלים <code>kinesis:PutRecord</code> ו-<code>kinesis:PutRecords</code> רק על ה-ARN של ה-stream; consumers מקבלים <code>GetRecords</code>, <code>GetShardIterator</code>, <code>DescribeStreamSummary</code> ו-<code>ListShards</code> (ועוד <code>SubscribeToShard</code> וה-ARN של ה-consumer ל-enhanced fan-out), ובשביל KCL גם קריאה וכתיבה לטבלאות ה-lease שלו ב-DynamoDB. גישה בין accounts: <strong>resource-based policy</strong> על ה-stream או ה-consumer במקום שרשור roles.</li>
<li><strong>הצפנה:</strong> server-side encryption עם KMS (<code>aws/kinesis</code> או customer managed key). עם customer managed key, כל role של producer ו-consumer צריך גם <code>kms:GenerateDataKey</code> או <code>kms:Decrypt</code>, וה-key policy צריכה לאפשר להם. Firehose מצפין את הפלט ל-S3 לפי הגדרות ה-bucket או עם מפתח KMS משלו.</li>
<li><strong>רשת:</strong> יש <strong>interface VPC endpoints</strong> ל-Kinesis Data Streams ול-Firehose, כך ש-producers ב-subnets פרטיים לא משלמים ל-NAT gateway לכל GB על כל event (ב-scale זו לרוב השורה הכי גדולה בחשבונית). Firehose שכותב ל-domain של OpenSearch בתוך VPC צריך subnets ו-security groups שמוגדרים על ה-delivery stream.</li>
<li><strong>ה-role של Firehose:</strong> IAM role אחד לכל delivery stream, עם בדיוק: קריאה מה-stream המקורי, כתיבה ל-prefix ב-bucket, קריאה של טבלת ה-Glue להמרת הפורמט, הפעלה של ה-Lambda של הטרנספורמציה, וכתיבת לוגי שגיאות ל-CloudWatch.</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: מכשירי IoT שמקבלים access keys ארוכי טווח עם <code>kinesis:*</code> (משתמשים במקום זה ב-rules של IoT Core או ב-Cognito ו-credentials קצרי טווח); שגיאות של Firehose שהולכות ל-prefix שאף אחד לא מנטר, כך שכישלונות טרנספורמציה נערמים בשקט ב-<code>errors/</code>; streams שמעבירים PII עם retention של 365 ימים ובלי סיווג מידע.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost: shard-hour math", "Scale, אמינות ועלות: חשבון shard-hours"),
      body: t(
`<p><strong>Reliability:</strong> KDS replicates synchronously across three availability zones in the region. It is regional; for DR, replicate with a consumer (Lambda or Flink) into a stream in another region. Consumers are at-least-once: KCL retries from the last checkpoint and Lambda retries batches, so make processing idempotent.</p>
<p><strong>The poison record:</strong> Lambda processes each shard in order, so a record that always fails <em>blocks its shard</em>. With the default <code>maximum_retry_attempts = -1</code> it retries until the record expires (24 hours later), and <code>IteratorAge</code> climbs for the whole time. Always set retries, max record age, bisect on error and an on-failure destination.</p>
<p><strong>Pricing (as of 2026, us-east-1):</strong></p>
<table>
<tr><th>Mode</th><th>Price</th></tr>
<tr><td>Provisioned</td><td>$0.015 per shard-hour + $0.014 per million PUT payload units (25 KB each); extended retention $0.020 per shard-hour; long-term retention $0.023 per GB-month; enhanced fan-out $0.015 per consumer-shard-hour + $0.013 per GB</td></tr>
<tr><td>On-demand Standard</td><td>$0.04 per stream-hour + $0.08 per GB written + $0.04 per GB read</td></tr>
<tr><td>On-demand Advantage</td><td>$0.032 per GB written, $0.016 per GB read, no stream-hour charge, 25 MiB/s commitment</td></tr>
</table>
<p><strong>Worked example:</strong> 10 MB/s of 1 KB clickstream records = 10,000 records/s, so 10 shards (both the MB and the records limit say 10).</p>
<ul>
<li>Shard-hours: 10 × 730 h × $0.015 = <strong>$110</strong>/month.</li>
<li>PUT units: each 1 KB record is one 25 KB unit. 10,000/s × 2.63 million s/month = 26.3 billion units × $0.014 per million = <strong>$368</strong>/month. That's 3x the shards.</li>
<li><strong>Aggregate</strong> (KPL aggregation, or batch events into one record): 25 KB records = 400 records/s, PUT units drop to about $15. Total around $125 instead of $478. Shards stay at 10 because bytes still dominate.</li>
<li>Same traffic on On-demand Standard: about 26,000 GB in × $0.08 + 26,000 GB read once × $0.04 + $29 ≈ <strong>$3,200</strong>/month. On-demand buys you zero capacity planning; at steady, known volume provisioned is several times cheaper.</li>
</ul>
<p><strong>Firehose</strong> bills per GB ingested, with each record rounded up to 5 KB, plus extra for format conversion, dynamic partitioning and VPC delivery. Tiny records cost more than their bytes: batch them.</p>
<p><strong>Alert on:</strong> <code>GetRecords.IteratorAgeMilliseconds</code> (or Lambda <code>IteratorAge</code>) max, the number one "consumers are behind" signal; <code>WriteProvisionedThroughputExceeded</code> and <code>ReadProvisionedThroughputExceeded</code>; <code>PutRecords.FailedRecords</code>; per-shard <code>IncomingBytes</code> with enhanced shard-level metrics to spot the hot shard; for Firehose, <code>DeliveryToS3.DataFreshness</code> and <code>DeliveryToS3.Success</code>.</p>`,
`<p><strong>אמינות:</strong> KDS משכפל באופן סינכרוני על פני שלושה availability zones ב-region. הוא אזורי; ל-DR משכפלים עם consumer (Lambda או Flink) ל-stream ב-region אחר. ה-consumers הם at-least-once: KCL חוזר מה-checkpoint האחרון ו-Lambda מנסה batches שוב, אז העיבוד חייב להיות אידמפוטנטי.</p>
<p><strong>ה-poison record:</strong> Lambda מעבד כל shard לפי הסדר, אז record שתמיד נכשל <em>חוסם את ה-shard שלו</em>. עם ברירת המחדל <code>maximum_retry_attempts = -1</code> הוא מנסה שוב עד שה-record פג (24 שעות אחר כך), ו-<code>IteratorAge</code> מטפס כל הזמן הזה. תמיד מגדירים retries, גיל record מקסימלי, bisect on error ו-on-failure destination.</p>
<p><strong>תמחור (נכון ל-2026, us-east-1):</strong></p>
<table>
<tr><th>מצב</th><th>מחיר</th></tr>
<tr><td>Provisioned</td><td>$0.015 לשעת shard ועוד $0.014 למיליון PUT payload units (25 KB כל אחת); extended retention עולה $0.020 לשעת shard; long-term retention עולה $0.023 ל-GB לחודש; enhanced fan-out עולה $0.015 לשעת consumer-shard ועוד $0.013 ל-GB</td></tr>
<tr><td>On-demand Standard</td><td>$0.04 לשעת stream ועוד $0.08 ל-GB שנכתב ועוד $0.04 ל-GB שנקרא</td></tr>
<tr><td>On-demand Advantage</td><td>$0.032 ל-GB שנכתב, $0.016 ל-GB שנקרא, בלי תשלום לשעת stream, עם התחייבות ל-25 MiB בשנייה</td></tr>
</table>
<p><strong>דוגמה מחושבת:</strong> 10 MB בשנייה של records בגודל 1 KB מ-clickstream = 10,000 records בשנייה, כלומר 10 shards (גם מגבלת ה-MB וגם מגבלת ה-records אומרות 10).</p>
<ul>
<li>שעות shard: 10 × 730 שעות × $0.015 = <strong>$110</strong> לחודש.</li>
<li>PUT units: כל record של 1 KB הוא יחידה אחת של 25 KB. 10,000 בשנייה × 2.63 מיליון שניות בחודש = 26.3 מיליארד יחידות × $0.014 למיליון = <strong>$368</strong> לחודש. פי 3 מה-shards.</li>
<li><strong>Aggregation</strong> (aggregation של KPL, או לאחד events ל-record אחד): records של 25 KB = 400 records בשנייה, וה-PUT units יורדים לבערך $15. סך הכל בערך $125 במקום $478. ה-shards נשארים 10 כי ה-bytes עדיין קובעים.</li>
<li>אותה תנועה ב-On-demand Standard: בערך 26,000 GB נכנסים × $0.08, ועוד 26,000 GB שנקראים פעם אחת × $0.04, ועוד $29, כלומר בערך <strong>$3,200</strong> לחודש. On-demand קונה לך אפס תכנון capacity; בנפח יציב וידוע provisioned זול פי כמה.</li>
</ul>
<p><strong>Firehose</strong> מחייב לכל GB שנכנס, כשכל record מעוגל למעלה ל-5 KB, ועוד תוספת להמרת פורמט, ל-dynamic partitioning ולמסירה לתוך VPC. Records זעירים עולים יותר מה-bytes שלהם: מאחדים אותם ל-batches.</p>
<p><strong>מתריעים על:</strong> המקסימום של <code>GetRecords.IteratorAgeMilliseconds</code> (או <code>IteratorAge</code> של Lambda), הסימן מספר אחת ל"ה-consumers מפגרים"; <code>WriteProvisionedThroughputExceeded</code> ו-<code>ReadProvisionedThroughputExceeded</code>; <code>PutRecords.FailedRecords</code>; <code>IncomingBytes</code> לכל shard עם enhanced shard-level metrics כדי למצוא את ה-shard החם; וב-Firehose את <code>DeliveryToS3.DataFreshness</code> ו-<code>DeliveryToS3.Success</code>.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
      body: t(
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Kinesis Data Streams</td><td>Event Hubs</td><td>Pub/Sub (or Managed Service for Apache Kafka)</td><td>Event Hubs: partitions + throughput units (a Standard TU is also 1 MB/s in, 2 MB/s out) and a Kafka-compatible endpoint. Pub/Sub has no shards to size; ordering is per ordering key and replay is by seek to a timestamp or snapshot</td></tr>
<tr><td>Firehose</td><td>Event Hubs Capture (to Blob / ADLS, Avro or Parquet); Stream Analytics</td><td>Pub/Sub BigQuery and Cloud Storage subscriptions; Dataflow templates</td><td>All three give "stream to lake without consumer code"; Firehose has the widest list of destinations</td></tr>
<tr><td>MSK</td><td>Event Hubs Kafka endpoint, or Confluent on Azure</td><td>Managed Service for Apache Kafka</td><td>Real Kafka brokers vs a Kafka-protocol facade; check feature gaps (transactions, compaction) before migrating</td></tr>
</table>
<p><strong>Migrating from Event Hubs:</strong> partitions map to shards, the partition key stays the partition key, consumer groups map to separate KCL applications or enhanced fan-out consumers, checkpoints in Blob Storage become KCL leases in DynamoDB, and Capture becomes a Firehose delivery stream. Watch retention (Event Hubs Standard keeps up to 7 days; KDS defaults to 24 hours).</p>`,
`<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Kinesis Data Streams</td><td>Event Hubs</td><td>Pub/Sub (או Managed Service for Apache Kafka)</td><td>Event Hubs: partitions ו-throughput units (גם TU של Standard הוא 1 MB בשנייה פנימה ו-2 MB בשנייה החוצה) ו-endpoint תואם Kafka. ב-Pub/Sub אין shards לתכנן; הסדר נשמר לכל ordering key, ו-replay נעשה עם seek לזמן או ל-snapshot</td></tr>
<tr><td>Firehose</td><td>Event Hubs Capture (ל-Blob / ADLS, ב-Avro או Parquet); Stream Analytics</td><td>BigQuery ו-Cloud Storage subscriptions של Pub/Sub; תבניות של Dataflow</td><td>שלושתם נותנים "stream ל-lake בלי קוד consumer"; ל-Firehose יש את רשימת היעדים הרחבה ביותר</td></tr>
<tr><td>MSK</td><td>ה-endpoint של Kafka ב-Event Hubs, או Confluent על Azure</td><td>Managed Service for Apache Kafka</td><td>Brokers אמיתיים של Kafka מול חזית שמדברת בפרוטוקול של Kafka; בודקים פערים בפיצ'רים (טרנזקציות, compaction) לפני מעבר</td></tr>
</table>
<p><strong>מעבר מ-Event Hubs:</strong> partitions הופכים ל-shards, ה-partition key נשאר partition key, consumer groups הופכים לאפליקציות KCL נפרדות או ל-consumers של enhanced fan-out, checkpoints ב-Blob Storage הופכים ל-leases של KCL ב-DynamoDB, ו-Capture הופך ל-delivery stream של Firehose. שים לב ל-retention (ב-Event Hubs Standard עד 7 ימים; ב-KDS ברירת המחדל היא 24 שעות).</p>`
      )
    }
  ],
  diagram:
`  producers ─PutRecords(pk=userId)─▶ KDS "clicks"   hash(pk) ─▶ shard 0 | shard 1 | shard 2 | shard 3
                                        (1 MB/s in, 2 MB/s out per shard, 24 h .. 365 d)
      ├─ KCL app "fraud"   ── leases + checkpoints in DynamoDB
      ├─ Lambda ESM        ── batch 500, parallelization 4, bisect, on-failure ─▶ SQS
      ├─ EFO consumer      ── 2 MB/s per shard each, pushed over HTTP/2
      └─ Firehose ─buffer 128 MB / 300 s─▶ JSON→Parquet ─▶ s3://lake/clicks/dt=2026-12-13/`,
  handsOn: [
    { cmd: "aws kinesis list-shards --stream-name clicks --query 'Shards[].{Id:ShardId,Start:HashKeyRange.StartingHashKey,Parent:ParentShardId}'",
      what: t("See how the hash key space is divided; after a split you see parent and child shards.", "לראות איך מרחב ה-hash מחולק; אחרי split רואים shards של הורה וילד.") },
    { cmd: "SI=$(aws kinesis get-shard-iterator --stream-name clicks --shard-id shardId-000000000000 --shard-iterator-type TRIM_HORIZON --query ShardIterator --output text); aws kinesis get-records --shard-iterator $SI --limit 5",
      what: t("Read the oldest records of one shard: replay in action. The Data field is base64.", "לקרוא את ה-records הכי ישנים של shard אחד: replay בפעולה. השדה Data הוא ב-base64.") },
    { cmd: "aws kinesis increase-stream-retention-period --stream-name clicks --retention-period-hours 168",
      what: t("Extend retention to 7 days before a risky consumer deploy so you can rewind after a bug.", "להאריך retention ל-7 ימים לפני deploy מסוכן של consumer, כדי שאפשר יהיה להריץ אחורה אחרי באג.") },
    { cmd: "aws kinesis enable-enhanced-monitoring --stream-name clicks --shard-level-metrics IncomingBytes IncomingRecords WriteProvisionedThroughputExceeded IteratorAgeMilliseconds",
      what: t("Turn on per-shard metrics to find the hot shard (they cost extra, so turn them off afterwards if not needed).", "להדליק metrics לכל shard כדי למצוא את ה-shard החם (הם עולים כסף, אז לכבות אחר כך אם לא צריך).") },
    { cmd: "aws firehose describe-delivery-stream --delivery-stream-name clicks-to-lake --query 'DeliveryStreamDescription.Destinations[0].ExtendedS3DestinationDescription.{Buffer:BufferingHints,Prefix:Prefix,Errors:ErrorOutputPrefix}'",
      what: t("Check buffering and where errors go before you wonder why the lake is 15 minutes behind.", "לבדוק את ה-buffering ולאן הולכות השגיאות לפני שתתהה למה ה-lake מפגר ב-15 דקות.") }
  ],
  mnemonic: t(
    "One in, two out, a thousand records: per shard. Same key, same lane, same order. Aggregate to 25 KB or pay for air.",
    "אחד נכנס, שניים יוצאים, אלף records: לכל shard. אותו key, אותו נתיב, אותו סדר. מאחדים ל-25 KB או משלמים על אוויר."
  ),
  pitfalls: [
    t("A low-cardinality partition key (region, event type, one huge tenant): one shard throttles at 1 MB/s while adding shards does nothing, and on-demand mode won't isolate that key either.",
      "Partition key עם cardinality נמוך (region, סוג event, tenant ענק אחד): shard אחד עושה throttle ב-1 MB בשנייה, הוספת shards לא עוזרת, וגם מצב on-demand לא יבודד את ה-key הזה."),
    t("Lambda consumer with default retries (-1): one poison record blocks its shard for the whole retention period. Set retries, max record age, bisect on error and an on-failure destination.",
      "Consumer של Lambda עם ברירת המחדל של retries (-1): record רעיל אחד חוסם את ה-shard שלו לכל תקופת ה-retention. מגדירים retries, גיל record מקסימלי, bisect on error ו-on-failure destination."),
    t("Five polling consumers on one stream: they share 2 MB/s and 5 GetRecords calls per shard, so everyone throttles. Beyond one or two consumers, use enhanced fan-out.",
      "חמישה consumers שעושים polling על אותו stream: הם חולקים 2 MB בשנייה ו-5 קריאות GetRecords לכל shard, אז כולם עוברים throttle. מעבר ל-consumer אחד או שניים, משתמשים ב-enhanced fan-out."),
    t("Treating a PutRecords 200 as success: it reports failures per record in FailedRecordCount, and ignoring them silently drops data during throttling.",
      "להתייחס ל-200 מ-PutRecords כהצלחה: הוא מדווח על כישלונות לכל record ב-FailedRecordCount, והתעלמות מהם מאבדת מידע בשקט בזמן throttling.")
  ],
  interview: [
    { q: t("Size a provisioned stream: 3,000 events/s of 2 KB each, read by 3 consumers with shared throughput. Then what changes with enhanced fan-out?",
           "חשב גודל ל-stream במצב provisioned: 3,000 events בשנייה של 2 KB כל אחד, ש-3 consumers קוראים עם throughput משותף. ומה משתנה עם enhanced fan-out?"),
      a: t("Write: 6 MB/s means 6 shards, 3,000 records/s means 3 shards, so 6. Read: 6 MB/s × 3 consumers = 18 MB/s / 2 MB/s per shard = 9 shards, and three pollers also compete for 5 GetRecords/s per shard. So about 9 shards shared, or 6 shards with each consumer on enhanced fan-out (2 MB/s each per shard), plus headroom for spikes and catch-up.",
           "כתיבה: 6 MB בשנייה אומר 6 shards, ו-3,000 records בשנייה אומר 3 shards, אז 6. קריאה: 6 MB בשנייה × 3 consumers = 18 MB בשנייה, חלקי 2 MB בשנייה ל-shard = 9 shards, ושלושה pollers גם מתחרים על 5 קריאות GetRecords בשנייה ל-shard. אז בערך 9 shards עם קריאה משותפת, או 6 shards כשכל consumer עובד עם enhanced fan-out (2 MB בשנייה לכל אחד לכל shard), ועוד מרווח לקפיצות ולהדבקת פיגור.") },
    { q: t("Kinesis Data Streams, MSK or SQS for an order-events backbone used by 6 teams?",
           "Kinesis Data Streams, MSK או SQS בשביל עמוד שדרה של order events ש-6 צוותים משתמשים בו?"),
      a: t("SQS alone fails: no replay and each message goes to one consumer (you'd need SNS fan-out plus a queue per team). KDS fits if the teams are AWS-native, use Lambda/Firehose and retention up to a year is enough; use enhanced fan-out for 6 consumers. MSK fits if teams need the Kafka ecosystem (Connect, Streams, schema registry), compaction, or portability. Key on order id for per-order ordering.",
           "SQS לבד לא מתאים: אין replay וכל הודעה הולכת ל-consumer אחד (היה צריך fan-out של SNS ו-queue לכל צוות). KDS מתאים אם הצוותים native ל-AWS, משתמשים ב-Lambda ו-Firehose ו-retention של עד שנה מספיק; ל-6 consumers משתמשים ב-enhanced fan-out. MSK מתאים אם הצוותים צריכים את האקוסיסטם של Kafka (Connect, Streams, schema registry), compaction או ניידות. ה-key הוא order id כדי לשמור סדר לכל הזמנה.") }
  ],
  quiz: [
    { q: t("What is the write limit of one provisioned shard?", "מה מגבלת הכתיבה של shard אחד במצב provisioned?"),
      options: [t("2 MB/s or 2,000 records/s", "2 MB בשנייה או 2,000 records בשנייה"), t("10 MB/s", "10 MB בשנייה"), t("1 MB/s or 1,000 records/s", "1 MB בשנייה או 1,000 records בשנייה"), t("No limit, it scales automatically", "אין מגבלה, הוא גדל אוטומטית")],
      answer: 2,
      explain: t("1 MB/s or 1,000 records/s in, whichever comes first; reads are 2 MB/s shared (or 2 MB/s per enhanced fan-out consumer).",
                 "1 MB בשנייה או 1,000 records בשנייה פנימה, מה שמגיע קודם; קריאה היא 2 MB בשנייה משותפים (או 2 MB בשנייה לכל consumer של enhanced fan-out).") },
    { q: t("IteratorAge on a Lambda consumer has been climbing for 6 hours on one shard only. Most likely cause?", "ה-IteratorAge של consumer ב-Lambda מטפס כבר 6 שעות, ורק על shard אחד. מה הסיבה הסבירה?"),
      options: [t("A poison record retried forever (default retries) blocking that shard", "Record רעיל שמנסים שוב בלי סוף (ברירת המחדל של retries) וחוסם את ה-shard"), t("The stream is in on-demand mode", "ה-stream במצב on-demand"), t("Retention is 24 hours", "ה-retention הוא 24 שעות"), t("Enhanced fan-out is enabled", "Enhanced fan-out מופעל")],
      answer: 0,
      explain: t("Lambda processes a shard in order; a failing batch is retried until success or expiry by default. Set bisect, retries, max record age and an on-failure destination.",
                 "Lambda מעבד shard לפי הסדר; batch שנכשל מנוסה שוב כברירת מחדל עד הצלחה או תפוגה. מגדירים bisect, retries, גיל record מקסימלי ו-on-failure destination.") },
    { q: t("Your provisioned stream sends 100-byte records. What cuts the PUT payload unit cost most?", "ה-stream שלך במצב provisioned שולח records של 100 bytes. מה יוריד הכי הרבה את עלות ה-PUT payload units?"),
      options: [t("Switch to enhanced fan-out", "לעבור ל-enhanced fan-out"), t("Increase retention", "להגדיל retention"), t("Add more shards", "להוסיף shards"), t("Aggregate many small events into records near 25 KB", "לאחד הרבה events קטנים ל-records של בערך 25 KB")],
      answer: 3,
      explain: t("Each record costs at least one 25 KB unit; a 100-byte record pays for 25 KB. Aggregation (KPL or your own batching) packs ~250 events into one unit.",
                 "כל record עולה לפחות יחידה אחת של 25 KB; record של 100 bytes משלם על 25 KB. Aggregation (KPL או batching משלך) אורז בערך 250 events ביחידה אחת.") },
    { q: t("Where does KCL store shard leases and checkpoints?", "איפה KCL שומר את ה-leases ואת ה-checkpoints של ה-shards?"),
      options: [t("In the Kinesis stream itself", "בתוך ה-stream של Kinesis עצמו"), t("In a DynamoDB table named after the application", "בטבלת DynamoDB שנקראת על שם האפליקציה"), t("In S3", "ב-S3"), t("In local disk on each worker", "בדיסק המקומי של כל worker")],
      answer: 1,
      explain: t("KCL uses a DynamoDB lease table (KCL 3.x adds worker-metrics and coordinator tables). Renaming the app creates a new table and loses the position.",
                 "KCL משתמש בטבלת lease ב-DynamoDB (KCL 3.x מוסיף טבלאות ל-metrics של ה-workers ול-coordinator). שינוי שם האפליקציה יוצר טבלה חדשה ומאבד את המיקום.") }
  ],
  related: ["cloud-event-services", "data-stream-processing", "staff-kafka-deep", "data-cdc-debezium", "flow-event-pipeline", "azure-iot-hub-vs-event-hubs-vs-event-grid", "aws-sqs-sns", "aws-dynamodb", "s3-deep"]
});

})();
