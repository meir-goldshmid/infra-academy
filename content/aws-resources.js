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
  minutes: 25,
  title: t("DynamoDB in Depth: Keys, Indexes, Capacity Math and the Surprise Bill", "DynamoDB לעומק: keys, אינדקסים, חשבון capacity והחשבונית המפתיעה"),
  tldr: t(
    "DynamoDB is a key-value store that is fast only along the keys you designed: list the access patterns first, then pick partition key, sort key and GSIs to serve them. Reads cost 1 RCU per 4 KB (half for eventually consistent), writes 1 WCU per 1 KB, transactions double it, each partition tops out at 3,000 RCU / 1,000 WCU, and a Scan reads (and bills) the whole table.",
    "DynamoDB הוא key-value store שמהיר רק לאורך ה-keys שתכננת: קודם כותבים את ה-access patterns, ורק אז בוחרים partition key, sort key ו-GSI-ים שישרתו אותם. קריאה עולה RCU אחד לכל 4 KB (חצי ל-eventually consistent), כתיבה WCU אחד לכל 1 KB, טרנזקציה מכפילה, כל partition נעצר ב-3,000 RCU ו-1,000 WCU, ו-Scan קורא (ומחייב) את כל הטבלה."
  ),
  intro: t(
`<p>A shop moves its orders from Postgres to DynamoDB. Launch day goes well: every page loads in a few milliseconds and there are no servers to look after. Then someone adds a small admin screen, "open orders by status". It works on the test table with a hundred orders. In production it reads the entire table on every refresh, and at the end of the month the bill has a line nobody can explain.</p>
<p>Nothing broke. DynamoDB did exactly what it was asked to do, and charged for it. It is a database where the design of the keys decides both the speed and the price.</p>
<p>In this lesson we'll build that orders table properly. By the end you'll be able to turn a list of screens into keys and indexes, calculate what a read or a write costs, and find out why a table throttles when most of its capacity is unused.</p>`,
`<p>חנות מעבירה את ההזמנות שלה מ-Postgres ל-DynamoDB. יום ההשקה עובר יפה: כל דף נטען תוך מילישניות, ואין שרתים לתחזק. ואז מישהו מוסיף מסך ניהול קטן, "הזמנות פתוחות לפי סטטוס". על טבלת הבדיקות, עם מאה הזמנות, הוא עובד. ב-production הוא קורא את כל הטבלה בכל רענון, ובסוף החודש מופיעה בחשבונית שורה שאף אחד לא יודע להסביר.</p>
<p>שום דבר לא התקלקל. DynamoDB עשה בדיוק מה שביקשו ממנו, וחייב על זה. זה מסד נתונים שבו תכנון ה-keys קובע גם את המהירות וגם את המחיר.</p>
<p>בשיעור הזה נבנה את טבלת ההזמנות כמו שצריך. בסוף תדע להפוך רשימה של מסכים ל-keys ולאינדקסים, לחשב כמה עולה קריאה או כתיבה, ולהבין למה טבלה עושה throttle כשרוב ה-capacity שלה לא מנוצל.</p>`
  ),
  analogy: t(
    "DynamoDB is a giant warehouse of numbered shelves run by robots. You give the robot a shelf number (partition key) and optionally a position on the shelf (sort key), and it fetches in milliseconds no matter how big the warehouse gets. Ask it for 'all red boxes' and it has to walk every aisle, and you pay for every step. Each shelf also has a forklift with a fixed speed: if everyone wants shelf 42, the line forms there while the rest of the warehouse sits idle.",
    "DynamoDB הוא מחסן ענק של מדפים ממוספרים שמופעל על ידי רובוטים. אתה נותן לרובוט מספר מדף (partition key) ואם תרצה גם מיקום על המדף (sort key), והוא מביא תוך מילישניות לא משנה כמה המחסן גדל. תבקש ממנו 'את כל הקופסאות האדומות' והוא יצטרך ללכת בכל המעברים, ואתה משלם על כל צעד. לכל מדף יש גם מלגזה עם מהירות קבועה: אם כולם רוצים את מדף 42, התור נוצר שם בזמן ששאר המחסן עומד בטל."
  ),
  sections: [
    {
      h: t("What you get, and what you give up", "מה מקבלים, ועל מה מוותרים"),
      body: t(
`<p>The lesson on <a href="#/lesson/db-sql-vs-nosql">SQL vs NoSQL</a> placed DynamoDB among the database families. Here we learn to work with it.</p>
<p>DynamoDB is a fully managed, serverless store for key-value data and documents. There are no instances, no patching and no connection pools, and latency stays in single-digit milliseconds at any size. Your code talks to it through an HTTPS API (<code>GetItem</code>, <code>Query</code>, <code>PutItem</code>...) instead of an SQL connection. That is why it fits Lambda so well: a thousand functions starting at once don't open a thousand database connections.</p>
<p>In return, you give up free-form queries. <strong>It's a good choice when</strong> the access patterns are known and look like a key: get the user, list the user's orders by date, look up a session. Spiky or huge traffic, and a wish for zero servers, are two more reasons. Typical uses are sessions, carts, user profiles, idempotency keys, IoT device state, leaderboards with a GSI, and metadata for S3 objects.</p>
<p><strong>It's a poor choice when</strong> you need ad-hoc queries, joins or reporting, or when nobody knows the access patterns yet. Every new screen that filters by an attribute which isn't a key becomes a Scan or a new index, exactly like our admin screen.</p>
<blockquote>💡 If the product is still finding its queries, or needs joins and reports, start with <strong>Aurora/RDS (Postgres)</strong>. If you need sub-millisecond reads and can afford to lose data, use <strong>ElastiCache/Redis</strong>. For full-text search use <strong>OpenSearch</strong>, fed from DynamoDB Streams.</blockquote>
<p>Our orders shop knows its screens, so DynamoDB can work. To see why the admin screen went wrong, we need to know what a key does.</p>`,
`<p>השיעור על <a href="#/lesson/db-sql-vs-nosql">SQL מול NoSQL</a> מיקם את DynamoDB בין משפחות מסדי הנתונים. כאן נלמד לעבוד איתו.</p>
<p>DynamoDB הוא מסד מנוהל לגמרי ו-serverless, לנתוני key-value ול-documents. אין instances, אין patching ואין connection pools, וה-latency נשאר מילישניות בודדות בכל גודל. הקוד שלך מדבר איתו דרך API של HTTPS (<code>GetItem</code>, <code>Query</code>, <code>PutItem</code>...) ולא דרך חיבור SQL. לכן הוא מתאים כל כך ל-Lambda: אלף פונקציות שעולות בבת אחת לא פותחות אלף חיבורים למסד.</p>
<p>בתמורה אתה מוותר על שאילתות חופשיות. <strong>הוא בחירה טובה כש</strong>ה-access patterns ידועים ונראים כמו key: שלוף את המשתמש, הצג את ההזמנות שלו לפי תאריך, חפש session. תנועה קופצנית או ענקית, ורצון באפס שרתים, הם שתי סיבות נוספות. שימושים נפוצים הם sessions, עגלות קניות, פרופילי משתמש, idempotency keys, מצב של מכשירי IoT, טבלאות ניקוד עם GSI ו-metadata לאובייקטים ב-S3.</p>
<p><strong>הוא בחירה גרועה כש</strong>צריך שאילתות אד-הוק, joins או דוחות, או כשאף אחד עוד לא יודע מה ה-access patterns. כל מסך חדש שמסנן לפי שדה שאינו key הופך ל-Scan או לאינדקס חדש, בדיוק כמו מסך הניהול שלנו.</p>
<blockquote>💡 אם המוצר עדיין מחפש את השאילתות שלו, או צריך joins ודוחות, התחל עם <strong>Aurora/RDS (Postgres)</strong>. אם צריך קריאות מתחת למילישנייה ומותר לאבד מידע, בחר <strong>ElastiCache/Redis</strong>. לחיפוש טקסט חופשי בחר <strong>OpenSearch</strong>, שמוזן מ-DynamoDB Streams.</blockquote>
<p>חנות ההזמנות שלנו מכירה את המסכים שלה, אז DynamoDB יכול להתאים. כדי להבין מה השתבש במסך הניהול, צריך לדעת מה key עושה.</p>`
      )
    },
    {
      h: t("What a key does, and what a read costs", "מה key עושה, וכמה עולה קריאה"),
      body: t(
`<p>A <strong>table</strong> holds items (rows) with flexible attributes. Only the primary key is fixed, and it has one or two parts:</p>
<ul>
<li>The <strong>partition key (PK)</strong> is hashed, and the hash picks the physical partition where the item lives.</li>
<li>The <strong>sort key (SK)</strong> is optional. It orders the items that share one partition key, so a <code>Query</code> can ask for a range: <code>begins_with</code>, <code>between</code>, or newest first.</li>
</ul>
<p>All the items with the same PK are called an <strong>item collection</strong>. A <code>Query</code> reads one collection, and a <code>Scan</code> reads the whole table. The admin screen had no key that starts with a status, so all it could do was Scan.</p>
<p>When you need to look at the same data by another key, you add an index. There are two kinds:</p>
<ul>
<li>A <strong>GSI</strong> (global secondary index) has a different PK and SK over the same data. DynamoDB copies changes into it <em>asynchronously</em>, so reads from a GSI are always eventually consistent. You can add or drop one at any time. It has its own capacity, and every write to the table that touches it costs extra WCUs.</li>
<li>An <strong>LSI</strong> (local secondary index) keeps the PK and changes only the SK. It supports strongly consistent reads, but it <em>must be defined when the table is created</em>, and it limits each item collection to 10 GB. Most teams avoid LSIs.</li>
</ul>
<p>A few limits shape every design. The second row will matter most later on:</p>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Max item size (all attribute names + values)</td><td>400 KB</td></tr>
<tr><td>Per partition</td><td>3,000 read units/s and 1,000 write units/s</td></tr>
<tr><td>Default per-table throughput</td><td>40,000 RCU and 40,000 WCU (adjustable)</td></tr>
<tr><td>GSIs / LSIs per table</td><td>20 (adjustable) / 5 (fixed)</td></tr>
<tr><td>Query / Scan page</td><td>1 MB of data read per call, then paginate</td></tr>
<tr><td>Tables per region</td><td>2,500 initial quota</td></tr>
</table>
<p><strong>Now the capacity math.</strong> DynamoDB counts work in two units:</p>
<ul>
<li>One <strong>RCU</strong> is one strongly consistent read of up to 4 KB per second, or two eventually consistent reads. A transactional read costs 2 RCUs per 4 KB.</li>
<li>One <strong>WCU</strong> is one write of up to 1 KB per second. A transactional write costs 2 WCUs per 1 KB.</li>
</ul>
<p>Sizes are rounded <em>up</em> for each item. A 6 KB item therefore costs 2 RCU with a strong read, 1 RCU with an eventual one, and 4 RCU in a transaction. A write of 2.5 KB costs 3 WCU, or 6 inside a transaction.</p>
<p><code>Query</code> is kinder. It adds up the sizes of all the items it read and rounds once, so 100 items of 400 bytes are 40 KB, which is 10 RCU with strong reads. Be careful with <code>FilterExpression</code>: it runs <em>after</em> the read, so you pay for what was read and not for what was returned.</p>
<p><strong>You can pay for these units in two ways.</strong> With <strong>on-demand</strong> you pay per request (as of 2026 in us-east-1: $0.125 per million read request units and $0.625 per million write request units). It scales instantly up to about double the previous peak, and you can put a ceiling on it with the maximum throughput setting.</p>
<p>With <strong>provisioned</strong> you pay for each RCU and WCU by the hour, used or not. Application Auto Scaling adjusts the number towards a target utilization, typically 70%. It reacts in minutes rather than seconds, and you can lower capacity only a limited number of times per day. A good rule is to start on-demand, and to move steady, predictable tables to provisioned (with reserved capacity) once you know their curve.</p>
<p>We know how keys and prices work. Let's design the table.</p>`,
`<p><strong>טבלה</strong> מחזיקה items (שורות) עם attributes גמישים. רק ה-primary key קבוע, ויש בו חלק אחד או שניים:</p>
<ul>
<li>ה-<strong>partition key (PK)</strong> עובר hash, וה-hash בוחר את ה-partition הפיזי שבו ה-item יושב.</li>
<li>ה-<strong>sort key (SK)</strong> הוא אופציונלי. הוא מסדר את ה-items שחולקים partition key אחד, ולכן <code>Query</code> יכול לבקש טווח: <code>begins_with</code>, <code>between</code>, או מהחדש לישן.</li>
</ul>
<p>כל ה-items עם אותו PK נקראים יחד <strong>item collection</strong>. פעולת <code>Query</code> קוראת collection אחד, ו-<code>Scan</code> קורא את כל הטבלה. למסך הניהול לא היה key שמתחיל בסטטוס, ולכן כל מה שנשאר לו היה Scan.</p>
<p>כשצריך להסתכל על אותו מידע לפי key אחר, מוסיפים אינדקס. יש שני סוגים:</p>
<ul>
<li>ל-<strong>GSI</strong> (global secondary index) יש PK ו-SK אחרים על אותו מידע. DynamoDB מעתיק אליו את השינויים <em>באופן אסינכרוני</em>, ולכן קריאה מ-GSI היא תמיד eventually consistent. אפשר להוסיף ולהסיר אותו בכל רגע. יש לו capacity משלו, וכל כתיבה לטבלה שנוגעת בו עולה WCU-ים נוספים.</li>
<li>ה-<strong>LSI</strong> (local secondary index) משאיר את ה-PK ומחליף רק את ה-SK. הוא תומך בקריאות strongly consistent, אבל <em>חייבים להגדיר אותו ביצירת הטבלה</em>, והוא מגביל כל item collection ל-10 GB. רוב הצוותים נמנעים ממנו.</li>
</ul>
<p>כמה מגבלות מעצבות כל תכנון. השורה השנייה תהיה החשובה ביותר בהמשך:</p>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל item מקסימלי (שמות ה-attributes והערכים יחד)</td><td>400 KB</td></tr>
<tr><td>לכל partition</td><td>3,000 read units ו-1,000 write units בשנייה</td></tr>
<tr><td>Throughput ברירת מחדל לטבלה</td><td>40,000 RCU ו-40,000 WCU (ניתן להגדלה)</td></tr>
<tr><td>GSI-ים / LSI-ים לטבלה</td><td>20 (ניתן להגדלה) / 5 (קבוע)</td></tr>
<tr><td>עמוד של Query / Scan</td><td>1 MB של מידע שנקרא בכל קריאה, ואז pagination</td></tr>
<tr><td>טבלאות ל-region</td><td>מכסה התחלתית של 2,500</td></tr>
</table>
<p><strong>עכשיו לחשבון ה-capacity.</strong> DynamoDB סופר עבודה בשתי יחידות:</p>
<ul>
<li>יחידת <strong>RCU</strong> אחת היא קריאה strongly consistent אחת של עד 4 KB בשנייה, או שתי קריאות eventually consistent. קריאה בטרנזקציה עולה 2 RCU לכל 4 KB.</li>
<li>יחידת <strong>WCU</strong> אחת היא כתיבה אחת של עד 1 KB בשנייה. כתיבה בטרנזקציה עולה 2 WCU לכל 1 KB.</li>
</ul>
<p>הגודל מעוגל <em>למעלה</em> לכל item. לכן item של 6 KB עולה 2 RCU בקריאה strong, 1 RCU בקריאה eventual, ו-4 RCU בטרנזקציה. כתיבה של 2.5 KB עולה 3 WCU, או 6 בתוך טרנזקציה.</p>
<p><code>Query</code> נדיב יותר. הוא סוכם את הגודל של כל ה-items שקרא ומעגל פעם אחת, כך ש-100 items של 400 bytes הם 40 KB, כלומר 10 RCU בקריאה strong. היזהר עם <code>FilterExpression</code>: הוא רץ <em>אחרי</em> הקריאה, ולכן משלמים על מה שנקרא ולא על מה שהוחזר.</p>
<p><strong>אפשר לשלם על היחידות האלה בשתי דרכים.</strong> במצב <strong>on-demand</strong> משלמים לפי בקשה (נכון ל-2026 ב-us-east-1: $0.125 למיליון read request units ו-$0.625 למיליון write request units). הוא גדל מיד עד בערך פי שניים מה-peak הקודם, ואפשר לשים לו תקרה עם ההגדרה maximum throughput.</p>
<p>במצב <strong>provisioned</strong> משלמים על כל RCU ו-WCU לפי שעה, בין אם השתמשת ובין אם לא. Application Auto Scaling מכוון את המספר ליעד ניצולת, בדרך כלל 70%. הוא מגיב תוך דקות ולא שניות, ומותר להוריד capacity רק מספר מוגבל של פעמים ביום. כלל טוב הוא להתחיל ב-on-demand, ולהעביר טבלאות יציבות וצפויות ל-provisioned (עם reserved capacity) כשכבר מכירים את העקומה שלהן.</p>
<p>אנחנו יודעים איך keys ומחירים עובדים. בוא נתכנן את הטבלה.</p>`
      )
    },
    {
      h: t("Building the orders table, starting from the screens", "בונים את טבלת ההזמנות, ומתחילים מהמסכים"),
      body: t(
`<p><strong>With DynamoDB you write the questions before the schema.</strong> Our shop has four: (1) get a customer by id, (2) list a customer's orders, newest first, (3) get an order with its line items, (4) list open orders by status.</p>
<p>Now choose keys so that one <code>Query</code> answers each question. The trick is to give the keys generic names, PK and SK, and to put different kinds of items in the same table. This is called <strong>single-table design</strong>:</p>
<table>
<tr><th>PK</th><th>SK</th><th>Item</th><th>GSI1PK / GSI1SK</th></tr>
<tr><td>CUST#42</td><td>PROFILE</td><td>customer</td><td></td></tr>
<tr><td>CUST#42</td><td>ORDER#2026-11-30#981</td><td>order summary</td><td>STATUS#OPEN / 2026-11-30</td></tr>
<tr><td>ORDER#981</td><td>ITEM#001</td><td>line item</td><td></td></tr>
</table>
<p>Question 2 is now <code>Query PK=CUST#42, begins_with(SK, "ORDER#")</code> in descending order. Question 4, the admin screen, is a Query on the GSI with <code>GSI1PK=STATUS#OPEN</code>. No Scan is left.</p>
<p>You don't have to use a single table. One table per entity is fine when the entities are never fetched together. What matters is that every question becomes a <code>GetItem</code> or a <code>Query</code>, and never a Scan.</p>
<p>These two commands create the table and then ask question 2 for customer 42:</p>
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
<p>Look at the last lines of the output. <code>ScannedCount</code> equals <code>Count</code>, so you paid only for what you used. If ScannedCount were 50,000 and Count were 3, your filter would be doing the work that an index should do.</p>
<p>In a real project the table lives in <strong>Terraform</strong>. This version also turns on TTL, point-in-time recovery (PITR) and a stream, which we'll use shortly:</p>
<pre>resource "aws_dynamodb_table" "orders" {
  name                        = "app-orders"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "PK"
  range_key                   = "SK"
  deletion_protection_enabled = true
  stream_enabled              = true
  stream_view_type            = "NEW_AND_OLD_IMAGES"

  attribute {
    name = "PK"
    type = "S"
  }
  attribute {
    name = "SK"
    type = "S"
  }
  attribute {
    name = "GSI1PK"
    type = "S"
  }
  attribute {
    name = "GSI1SK"
    type = "S"
  }

  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "KEYS_ONLY"
  }
  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }
  point_in_time_recovery { enabled = true }
  server_side_encryption {
    enabled     = true
    kms_key_arn = aws_kms_key.ddb.arn
  }
}</pre>
<p>Notice that the index here is <code>KEYS_ONLY</code>. It holds only the keys and stays cheap to write, while the CLI version copied every attribute with <code>ALL</code>.</p>
<p>The next problem is two people who update the same order. The usual answer is a <strong>conditional write with optimistic locking</strong>: read the item together with its <code>version</code>, and write only if nobody changed it in between. In Python with boto3:</p>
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
<p>If another process got there first, the version no longer matches, and DynamoDB rejects the write with <code>ConditionalCheckFailedException</code>. Your code reads again and retries. The same trick gives you idempotency: a <code>PutItem</code> with <code>attribute_not_exists(PK)</code> on the request id turns a repeated request into one that does nothing.</p>
<p>The table works. Before real customers use it, let's decide who is allowed to touch it.</p>`,
`<p><strong>ב-DynamoDB כותבים את השאלות לפני ה-schema.</strong> לחנות שלנו יש ארבע: (1) שלוף לקוח לפי id, (2) הצג את ההזמנות של לקוח מהחדשה לישנה, (3) שלוף הזמנה עם השורות שלה, (4) הצג הזמנות פתוחות לפי סטטוס.</p>
<p>עכשיו בוחרים keys כך ש-<code>Query</code> אחד יענה על כל שאלה. הטריק הוא לתת ל-keys שמות גנריים, PK ו-SK, ולשים סוגים שונים של items באותה טבלה. לזה קוראים <strong>single-table design</strong>:</p>
<table>
<tr><th>PK</th><th>SK</th><th>Item</th><th>GSI1PK / GSI1SK</th></tr>
<tr><td>CUST#42</td><td>PROFILE</td><td>לקוח</td><td></td></tr>
<tr><td>CUST#42</td><td>ORDER#2026-11-30#981</td><td>תקציר הזמנה</td><td>STATUS#OPEN / 2026-11-30</td></tr>
<tr><td>ORDER#981</td><td>ITEM#001</td><td>שורת הזמנה</td><td></td></tr>
</table>
<p>שאלה 2 היא עכשיו <code>Query PK=CUST#42, begins_with(SK, "ORDER#")</code> בסדר יורד. שאלה 4, מסך הניהול, היא Query על ה-GSI עם <code>GSI1PK=STATUS#OPEN</code>. לא נשאר אף Scan.</p>
<p>לא חייבים טבלה אחת. טבלה לכל ישות זה בסדר גמור כשאף פעם לא שולפים את הישויות יחד. מה שחשוב הוא שכל שאלה תהפוך ל-<code>GetItem</code> או ל-<code>Query</code>, ואף פעם לא ל-Scan.</p>
<p>שתי הפקודות האלה יוצרות את הטבלה, ואז שואלות את שאלה 2 על לקוח 42:</p>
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
<p>הסתכל על השורות האחרונות בפלט. ה-<code>ScannedCount</code> שווה ל-<code>Count</code>, כלומר שילמת רק על מה שהשתמשת בו. אם ScannedCount היה 50,000 ו-Count היה 3, ה-filter שלך היה עושה את העבודה שאינדקס צריך לעשות.</p>
<p>בפרויקט אמיתי הטבלה נמצאת ב-<strong>Terraform</strong>. הגרסה הזאת גם מדליקה TTL, שחזור לנקודת זמן (PITR) ו-stream, שנשתמש בהם עוד מעט:</p>
<pre>resource "aws_dynamodb_table" "orders" {
  name                        = "app-orders"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "PK"
  range_key                   = "SK"
  deletion_protection_enabled = true
  stream_enabled              = true
  stream_view_type            = "NEW_AND_OLD_IMAGES"

  attribute {
    name = "PK"
    type = "S"
  }
  attribute {
    name = "SK"
    type = "S"
  }
  attribute {
    name = "GSI1PK"
    type = "S"
  }
  attribute {
    name = "GSI1SK"
    type = "S"
  }

  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "KEYS_ONLY"
  }
  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }
  point_in_time_recovery { enabled = true }
  server_side_encryption {
    enabled     = true
    kms_key_arn = aws_kms_key.ddb.arn
  }
}</pre>
<p>שים לב שהאינדקס כאן הוא <code>KEYS_ONLY</code>. הוא מחזיק רק את ה-keys והכתיבה אליו נשארת זולה, בעוד שגרסת ה-CLI העתיקה את כל ה-attributes עם <code>ALL</code>.</p>
<p>הבעיה הבאה היא שני אנשים שמעדכנים את אותה הזמנה. הפתרון המקובל הוא <strong>conditional write עם optimistic locking</strong>: קוראים את ה-item יחד עם ה-<code>version</code> שלו, וכותבים רק אם אף אחד לא שינה אותו בינתיים. ב-Python עם boto3 זה נראה כך:</p>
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
<p>אם תהליך אחר הקדים אותך, ה-version כבר לא תואם, ו-DynamoDB דוחה את הכתיבה עם <code>ConditionalCheckFailedException</code>. הקוד שלך קורא שוב ומנסה מחדש. אותו טריק נותן גם idempotency: פעולת <code>PutItem</code> עם <code>attribute_not_exists(PK)</code> על ה-request id הופכת בקשה חוזרת לבקשה שלא עושה כלום.</p>
<p>הטבלה עובדת. לפני שלקוחות אמיתיים משתמשים בה, צריך להחליט למי מותר לגעת בה.</p>`
      )
    },
    {
      h: t("Who may touch the table, and by which road", "למי מותר לגעת בטבלה, ובאיזו דרך"),
      body: t(
`<p>DynamoDB has no database users and no passwords. All access goes through <strong>IAM</strong>: the Lambda execution role, the ECS task role, or the EKS Pod Identity role. Allow only the actions you need, on the ARN of the table <em>and</em> of its indexes (<code>arn:...:table/app-orders/index/*</code>), because a permission on the table alone doesn't cover a Query on the GSI. In a multi-tenant table, the condition <code>dynamodb:LeadingKeys</code> limits a role to items whose PK matches the tenant or user id.</p>
<p><strong>Resource-based policies</strong> on tables and streams let another account in without assuming a role. Treat them like bucket policies, and review every <code>Principal</code>.</p>
<p><strong>The network</strong> needs one decision. DynamoDB is a public regional endpoint, so traffic from a private subnet leaves through the NAT gateway, and you pay for each GB. Add a <strong>gateway VPC endpoint</strong> and it goes directly: it's free and works through the route table. When on-premises machines or another VPC must reach DynamoDB privately, use an <strong>interface endpoint</strong> (PrivateLink), which costs per hour and per GB. An endpoint policy together with the <code>aws:SourceVpce</code> condition can deny access from anywhere else.</p>
<p><strong>Encryption at rest</strong> is always on, and you only choose the key. The AWS owned key is the default and is free. Next comes the AWS managed key. With a customer managed KMS key you control rotation and can revoke access, and you pay for KMS requests, although most of them are cached.</p>
<p>Finally, protect the table from yourself. Turn on deletion protection and PITR for every production table, and use IAM to deny <code>DeleteTable</code> to everyone except the pipeline role.</p>
<blockquote>⚠️ Mistakes we see again and again: <code>dynamodb:*</code> on <code>*</code> in an application role; a NAT gateway carrying terabytes of DynamoDB traffic because nobody added the free gateway endpoint; DAX clusters with encryption in transit turned off; and a forgotten resource policy that gives another account <code>Scan</code>.</blockquote>
<p>The table is modelled and protected. What happens to it when the traffic grows?</p>`,
`<p>ב-DynamoDB אין משתמשי מסד נתונים ואין סיסמאות. כל הגישה עוברת דרך <strong>IAM</strong>: ה-execution role של Lambda, ה-task role של ECS, או ה-role של EKS Pod Identity. אפשר רק את הפעולות שצריך, על ה-ARN של הטבלה <em>וגם</em> של האינדקסים שלה (<code>arn:...:table/app-orders/index/*</code>), כי הרשאה על הטבלה לבדה לא מכסה Query על ה-GSI. בטבלת multi-tenant, התנאי <code>dynamodb:LeadingKeys</code> מגביל role ל-items שה-PK שלהם תואם ל-tenant או ל-user id.</p>
<p><strong>Resource-based policies</strong> על טבלאות ועל streams מכניסות account אחר בלי assume role. התייחס אליהן כמו ל-bucket policies, ובדוק כל <code>Principal</code>.</p>
<p><strong>ברשת</strong> יש החלטה אחת. ל-DynamoDB יש endpoint ציבורי אזורי, ולכן תעבורה מ-subnet פרטי יוצאת דרך ה-NAT gateway, ואתה משלם על כל GB. הוסף <strong>gateway VPC endpoint</strong> והיא תעבור ישירות: הוא חינמי ועובד דרך ה-route table. כשמכונות on-premises או VPC אחר צריכים להגיע ל-DynamoDB באופן פרטי, משתמשים ב-<strong>interface endpoint</strong> (PrivateLink), שעולה לפי שעה ולפי GB. שילוב של endpoint policy עם התנאי <code>aws:SourceVpce</code> יכול לחסום גישה מכל מקום אחר.</p>
<p><strong>הצפנה at rest</strong> תמיד דלוקה, ואתה רק בוחר את המפתח. ה-AWS owned key הוא ברירת המחדל, והוא חינם. אחריו יש AWS managed key. עם customer managed key ב-KMS אתה שולט ב-rotation ויכול לבטל גישה, ומשלם על בקשות ל-KMS, אם כי רובן נשמרות ב-cache.</p>
<p>ולבסוף, הגן על הטבלה מעצמך. הדלק deletion protection ו-PITR בכל טבלת production, וחסום ב-IAM את <code>DeleteTable</code> לכולם חוץ מה-role של ה-pipeline.</p>
<blockquote>⚠️ טעויות שחוזרות שוב ושוב: <code>dynamodb:*</code> על <code>*</code> ב-role של אפליקציה; NAT gateway שמעביר טרה-בייטים של תעבורת DynamoDB כי אף אחד לא הוסיף את ה-gateway endpoint החינמי; DAX cluster עם הצפנה בתעבורה כבויה; ו-resource policy נשכח שנותן ל-account אחר הרשאת <code>Scan</code>.</blockquote>
<p>הטבלה ממודלת ומוגנת. מה קורה לה כשהתנועה גדלה?</p>`
      )
    },
    {
      h: t("When it grows: hot keys, copies, and the Scan bill", "כשזה גדל: hot keys, עותקים וחשבונית ה-Scan"),
      body: t(
`<p><strong>One hot key can stop a big table.</strong> DynamoDB splits the data into partitions of roughly 10 GB each, and splits again when a partition gets busy. <em>Adaptive capacity</em> moves unused throughput to busy partitions, and can isolate a hot item on a partition of its own. <em>Burst capacity</em> keeps up to 300 seconds of unused provisioned capacity.</p>
<p>Neither removes the hard ceiling: <strong>a single partition key value can never exceed 3,000 RCU or 1,000 WCU</strong>. A table with 40,000 WCU will throttle at 1,000 writes a second if every write goes to <code>PK=COUNTER#global</code>. To fix it, spread the writes over several keys (write sharding: <code>COUNTER#global#0..9</code> with a random suffix, and sum them when you read), choose a key with more distinct values, or cache hot reads with DAX.</p>
<p><strong>Old data can delete itself.</strong> With <strong>TTL</strong> you store an expiry time in epoch seconds, and DynamoDB deletes expired items for free. It doesn't do it at once, usually within a few days, so also filter by <code>expiresAt &gt; now</code> when you read. These deletions appear in the stream as deletes by the service, which is handy for archiving to S3.</p>
<p><strong>Every change can become an event.</strong> <strong>Streams</strong> are a change log, ordered per item and kept for 24 hours. Lambda reads it through an event source mapping. Teams use it for outbox-style events, search indexing, aggregates and pipelines between regions. Only 2 readers can read a shard at the same time, so to reach more consumers, fan out from Lambda or EventBridge Pipes instead of adding readers.</p>
<p><strong>Global tables</strong> keep copies in several regions. As of 2026 you choose one of two modes when you create them:</p>
<ul>
<li><strong>MREC</strong>, the default, replicates asynchronously, typically within a second. For each item the last writer wins, so the RPO is greater than zero.</li>
<li><strong>MRSC</strong> (multi-Region strong consistency) replicates synchronously across exactly three regions: three replicas, or two replicas and a witness. You get an RPO of zero and strongly consistent reads everywhere. You pay with higher write latency, and there are no TTL, LSIs or transactions.</li>
</ul>
<p>The availability SLA is 99.999% for global tables, compared with 99.99% for a table in one region.</p>
<p><strong>Copies are not backups</strong>, because a mistaken delete is replicated too. PITR restores the table to any second in a window of up to 35 days, always into a <em>new</em> table. On-demand backups stay until you delete them, and AWS Backup adds copies in other accounts and regions.</p>
<p><strong>DAX</strong> is a write-through cache inside your VPC. It answers eventually consistent reads in microseconds, and passes strongly consistent reads through to the table. It pays off only for a few hot items under a heavy read load.</p>
<p><strong>Back to the surprising bill.</strong> Take a table of 200 GB and one full, eventually consistent Scan: 200 GB / 4 KB × 0.5 ≈ 26 million read units, about $3.30 on-demand. Once, that's harmless. Now imagine an analytics job, or an admin screen that refreshes itself, doing it every minute: 1,440 × $3.30 ≈ <strong>$4,700 a day</strong>, and the real users get throttled as well.</p>
<p>For analytics, use <em>Export to S3</em>, which consumes no capacity from the table, and query the files with Athena. Two other classic surprises are a GSI with <code>ProjectionType=ALL</code> that doubles every write, and an on-demand table without a ceiling that absorbs a runaway retry loop.</p>
<p>To notice these problems early, <strong>alert on</strong>:</p>
<ul>
<li><code>ThrottledRequests</code>, <code>ReadThrottleEvents</code> and <code>WriteThrottleEvents</code>, for each table <em>and</em> each GSI.</li>
<li><code>ConsumedRead/WriteCapacityUnits</code> compared with what you provisioned.</li>
<li><code>SuccessfulRequestLatency</code> at p99, and <code>SystemErrors</code>.</li>
<li><code>ReplicationLatency</code> for MREC global tables, and the Lambda <code>IteratorAge</code> for stream consumers.</li>
</ul>
<p>Also turn on CloudWatch Contributor Insights: it names the hot keys, so you don't have to guess.</p>`,
`<p><strong>מפתח חם אחד יכול לעצור טבלה גדולה.</strong> DynamoDB מחלק את המידע ל-partitions של בערך 10 GB כל אחד, ומפצל שוב כש-partition נהיה עמוס. <em>Adaptive capacity</em> מעביר throughput לא מנוצל ל-partitions עמוסים, ויכול לבודד item חם ב-partition משלו. <em>Burst capacity</em> שומר עד 300 שניות של provisioned capacity שלא נוצל.</p>
<p>אף אחד מהם לא מסיר את התקרה הקשיחה: <strong>ערך אחד של partition key לא יעבור אף פעם 3,000 RCU או 1,000 WCU</strong>. טבלה עם 40,000 WCU תעשה throttle ב-1,000 כתיבות בשנייה אם כל כתיבה הולכת ל-<code>PK=COUNTER#global</code>. כדי לתקן, מפזרים את הכתיבות על כמה keys (write sharding: <code>COUNTER#global#0..9</code> עם סיומת אקראית, וסוכמים בקריאה), בוחרים key עם יותר ערכים שונים, או שמים cache לקריאות חמות עם DAX.</p>
<p><strong>מידע ישן יכול למחוק את עצמו.</strong> עם <strong>TTL</strong> אתה שומר זמן תפוגה ב-epoch בשניות, ו-DynamoDB מוחק בחינם items שפג תוקפם. הוא לא עושה את זה מיד, אלא בדרך כלל תוך כמה ימים, ולכן מסננים גם לפי <code>expiresAt &gt; now</code> בקריאה. המחיקות האלה מופיעות ב-stream כמחיקות של השירות, וזה שימושי לארכוב ל-S3.</p>
<p><strong>כל שינוי יכול להפוך ל-event.</strong> ה-<strong>Streams</strong> הם יומן שינויים, מסודר לכל item ונשמר 24 שעות. Lambda קוראת אותו דרך event source mapping. צוותים משתמשים בו לאירועים בסגנון outbox, לאינדוקס לחיפוש, לצבירות ול-pipelines בין regions. רק 2 קוראים יכולים לקרוא shard במקביל, אז כדי להגיע לעוד consumers מפזרים הלאה מ-Lambda או מ-EventBridge Pipes, ולא מוסיפים קוראים.</p>
<p><strong>Global tables</strong> מחזיקות עותקים בכמה regions. נכון ל-2026 בוחרים ביצירה אחד משני מצבים:</p>
<ul>
<li>מצב <strong>MREC</strong>, ברירת המחדל, משכפל באופן אסינכרוני, בדרך כלל תוך שנייה. בכל item הכותב האחרון מנצח (last writer wins), ולכן ה-RPO גדול מאפס.</li>
<li>מצב <strong>MRSC</strong> (multi-Region strong consistency) משכפל באופן סינכרוני בין בדיוק שלושה regions: שלושה replicas, או שניים ו-witness. מקבלים RPO של אפס וקריאות strongly consistent בכל מקום. משלמים ב-latency גבוה יותר בכתיבה, ואין TTL, LSI או טרנזקציות.</li>
</ul>
<p>ה-SLA לזמינות הוא 99.999% ל-global tables, לעומת 99.99% לטבלה ב-region אחד.</p>
<p><strong>עותקים הם לא גיבוי</strong>, כי גם מחיקה בטעות משוכפלת. PITR משחזר את הטבלה לכל שנייה בחלון של עד 35 ימים, תמיד לטבלה <em>חדשה</em>. גיבויי on-demand נשמרים עד שמוחקים אותם, ו-AWS Backup מוסיף העתקים ב-accounts וב-regions אחרים.</p>
<p><strong>DAX</strong> הוא write-through cache בתוך ה-VPC שלך. הוא עונה על קריאות eventually consistent במיקרו-שניות, ומעביר קריאות strongly consistent ישר לטבלה. כדאי לשלם עליו רק כשכמה items חמים מקבלים עומס קריאה כבד.</p>
<p><strong>בחזרה לחשבונית המפתיעה.</strong> קח טבלה של 200 GB ו-Scan מלא אחד ב-eventually consistent: 200 GB / 4 KB × 0.5 ≈ 26 מיליון read units, בערך $3.30 ב-on-demand. פעם אחת זה לא מזיק. עכשיו דמיין job של אנליטיקה, או מסך ניהול שמרענן את עצמו, שעושה את זה כל דקה: 1,440 × $3.30 ≈ <strong>$4,700 ביום</strong>, וגם המשתמשים האמיתיים מקבלים throttling.</p>
<p>לאנליטיקה משתמשים ב-<em>Export to S3</em>, שלא צורך capacity מהטבלה, ושואלים את הקבצים עם Athena. עוד שתי הפתעות קלאסיות הן GSI עם <code>ProjectionType=ALL</code> שמכפיל כל כתיבה, וטבלת on-demand בלי תקרה שסופגת לולאת retries משתוללת.</p>
<p>כדי לגלות את הבעיות האלה מוקדם, <strong>הגדר התראות</strong> על:</p>
<ul>
<li><code>ThrottledRequests</code>, <code>ReadThrottleEvents</code> ו-<code>WriteThrottleEvents</code>, לכל טבלה <em>וגם</em> לכל GSI.</li>
<li><code>ConsumedRead/WriteCapacityUnits</code> מול מה שהקצית.</li>
<li>ה-p99 של <code>SuccessfulRequestLatency</code>, וגם <code>SystemErrors</code>.</li>
<li><code>ReplicationLatency</code> ל-global tables במצב MREC, ו-<code>IteratorAge</code> של ה-Lambda שצורכת את ה-stream.</li>
</ul>
<p>הדלק גם את CloudWatch Contributor Insights: הוא מראה את ה-hot keys בשמם, ולא צריך לנחש.</p>`
      )
    },
    {
      h: t("The same idea in other clouds", "אותו רעיון בעננים האחרים"),
      body: t(
`<p>Other clouds have close relatives of DynamoDB. The thinking about partition keys carries over, but the units and the defaults don't:</p>
<table>
<tr><th>Cloud</th><th>Service</th><th>Key difference</th></tr>
<tr><td>Azure</td><td>Cosmos DB (NoSQL API)</td><td>Request Units (RU/s) instead of RCU/WCU, 2 MB item limit, five consistency levels, every field indexed by default, multi-region writes built in</td></tr>
<tr><td>GCP</td><td>Firestore</td><td>Document DB with automatic single-field indexes and real-time listeners for mobile and web; 1 MiB document limit; billed per document read, write and delete</td></tr>
<tr><td>GCP</td><td>Bigtable</td><td>Wide-column for huge throughput and time series; you pay for nodes, row-key design rules are the same as DynamoDB partition keys</td></tr>
<tr><td>Open source</td><td>Cassandra / ScyllaDB (Amazon Keyspaces)</td><td>Same partition + clustering key idea with CQL; Keyspaces is the serverless AWS flavor</td></tr>
</table>
<p><strong>If you migrate from Cosmos DB</strong>, the partition key becomes the PK and <code>id</code> becomes the SK. You lose the automatic indexing, so every query that relied on it needs a GSI or a new design. Items above 400 KB move to S3, and the table keeps a pointer. <strong>If you come from MongoDB</strong>, list the queries first, because there are no aggregation pipelines here. Run analytics from an export to S3.</p>
<p>Now return to the admin screen from the beginning. Its author asked a question that no key could answer, and DynamoDB answered it by reading everything. One GSI with the status as its key turns the same screen into a cheap <code>Query</code>.</p>
<blockquote>💡 What to remember: write the questions before the keys. Reads are counted per 4 KB, writes per 1 KB, and transactions cost double. One key value stops at 3,000 RCU and 1,000 WCU however big the table is. And you pay for what was read, not for what came back.</blockquote>
<p>DynamoDB Streams showed how a change becomes an event. To see how events travel between services, continue with <a href="#/lesson/aws-sqs-sns">SQS and SNS</a>. For more on the conditional write we used, read about <a href="#/lesson/pr-idempotency">idempotency</a>.</p>`,
`<p>גם בעננים האחרים יש קרובי משפחה של DynamoDB. דרך החשיבה על partition keys עוברת איתך, אבל היחידות וברירות המחדל לא:</p>
<table>
<tr><th>ענן</th><th>שירות</th><th>ההבדל העיקרי</th></tr>
<tr><td>Azure</td><td>Cosmos DB (NoSQL API)</td><td>Request Units (RU/s) במקום RCU/WCU, מגבלה של 2 MB ל-item, חמש רמות consistency, כל שדה מאונדקס כברירת מחדל, כתיבה מכמה regions מובנית</td></tr>
<tr><td>GCP</td><td>Firestore</td><td>מסד documents עם אינדקסים אוטומטיים לכל שדה ו-listeners בזמן אמת למובייל ולווב; מגבלה של 1 MiB ל-document; חיוב לכל קריאה, כתיבה ומחיקה של document</td></tr>
<tr><td>GCP</td><td>Bigtable</td><td>Wide-column ל-throughput ענק ול-time series; משלמים על nodes, וכללי תכנון ה-row key זהים לאלה של partition key ב-DynamoDB</td></tr>
<tr><td>קוד פתוח</td><td>Cassandra / ScyllaDB (Amazon Keyspaces)</td><td>אותו רעיון של partition key ו-clustering key עם CQL; Keyspaces היא הגרסה ה-serverless של AWS</td></tr>
</table>
<p><strong>אם אתה עובר מ-Cosmos DB</strong>, ה-partition key הופך ל-PK, וה-<code>id</code> הופך ל-SK. האינדוקס האוטומטי נעלם, ולכן כל שאילתה שנשענה עליו צריכה GSI או תכנון חדש. את ה-items שגדולים מ-400 KB מעבירים ל-S3, ובטבלה נשאר מצביע. <strong>אם אתה מגיע מ-MongoDB</strong>, רשום קודם את השאילתות, כי כאן אין aggregation pipelines. אנליטיקה מריצים מ-export ל-S3.</p>
<p>עכשיו חזור למסך הניהול מתחילת השיעור. מי שכתב אותו שאל שאלה שאף key לא יכול לענות עליה, ו-DynamoDB ענה בכך שקרא הכול. GSI אחד שהסטטוס הוא ה-key שלו הופך את אותו מסך ל-<code>Query</code> זול.</p>
<blockquote>💡 מה לזכור: כותבים את השאלות לפני ה-keys. קריאות נספרות לפי 4 KB, כתיבות לפי 1 KB, וטרנזקציות עולות כפול. ערך אחד של key נעצר ב-3,000 RCU וב-1,000 WCU, לא משנה כמה הטבלה גדולה. ומשלמים על מה שנקרא, לא על מה שחזר.</blockquote>
<p>ב-DynamoDB Streams ראינו איך שינוי הופך ל-event. כדי לראות איך events עוברים בין שירותים, המשך אל השיעור על <a href="#/lesson/aws-sqs-sns">SQS ו-SNS</a>. על ה-conditional write שהשתמשנו בו אפשר לקרוא עוד בשיעור על <a href="#/lesson/pr-idempotency">idempotency</a>.</p>`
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
  minutes: 23,
  title: t("SQS and SNS: Queues, Topics, Fan-out, DLQs and Lambda", "SQS ו-SNS: queues, topics, fan-out, DLQ ו-Lambda"),
  tldr: t(
    "SQS is a pull queue (each message handled by one consumer, at-least-once, up to 14 days); SNS is a push topic (every subscriber gets a copy). Combine them as SNS to SQS fan-out with filter policies, put a DLQ with maxReceiveCount on every queue, set the visibility timeout above your processing time, long-poll, batch, and remember that you pay per 64 KB chunk.",
    "SQS הוא queue שמושכים ממנו (כל הודעה מטופלת על ידי consumer אחד, at-least-once, עד 14 ימים); SNS הוא topic שדוחף (כל subscriber מקבל עותק). משלבים אותם כ-fan-out של SNS ל-SQS עם filter policies, שמים DLQ עם maxReceiveCount על כל queue, מגדירים visibility timeout ארוך מזמן העיבוד, עושים long polling ו-batching, וזוכרים שמשלמים לכל חתיכה של 64 KB."
  ),
  intro: t(
`<p>A customer places an order. The checkout service saves it, then calls billing, then the email service, then analytics. One evening the email provider slows down, and suddenly customers can't pay. The order was fine and the card was fine, but checkout was waiting for an email.</p>
<p>Checkout shouldn't have to know who cares about an order, or wait for them. It should announce "order created" and go back to its customer. On AWS two old and simple services do that together: SNS makes the announcement, and SQS keeps a copy for each listener until that listener is ready.</p>
<p>We'll build exactly that for our shop. By the end you'll be able to connect a topic to queues, choose the timeouts that prevent double processing, and find out where a message went when it didn't arrive.</p>`,
`<p>לקוח מבצע הזמנה. שירות ה-checkout שומר אותה, אחר כך קורא ל-billing, אחר כך לשירות המיילים ואחר כך לאנליטיקה. ערב אחד ספק המיילים מאט, ופתאום לקוחות לא מצליחים לשלם. ההזמנה הייתה תקינה וגם הכרטיס, אבל ה-checkout חיכה למייל.</p>
<p>שירות ה-checkout לא אמור לדעת את מי הזמנה מעניינת, ובטח לא לחכות להם. הוא צריך להכריז "נוצרה הזמנה" ולחזור ללקוח שלו. ב-AWS שני שירותים ותיקים ופשוטים עושים את זה יחד: SNS מכריז, ו-SQS שומר עותק לכל מאזין עד שהוא מתפנה.</p>
<p>נבנה בדיוק את זה לחנות שלנו. בסוף תדע לחבר topic ל-queues, לבחור timeouts שמונעים עיבוד כפול, ולמצוא לאן נעלמה הודעה שלא הגיעה.</p>`
  ),
  analogy: t(
    "SQS is the ticket rail in a restaurant kitchen: a cook pulls a ticket, and while he is cooking it is hidden from the other cooks (visibility timeout). If he finishes, he spikes it (delete); if he walks away, the ticket reappears on the rail for someone else. After five failed attempts the ticket goes to the manager's tray (DLQ). SNS is the restaurant PA system: one announcement, and every station that is listening hears it, the grill, the bar and the cashier, each with its own rail.",
    "SQS הוא מסילת הבונים במטבח של מסעדה: טבח שולף בון, ובזמן שהוא מבשל הבון מוסתר משאר הטבחים (visibility timeout). אם הוא סיים, הוא נועץ אותו על המסמר (delete); אם הוא הלך, הבון חוזר למסילה בשביל מישהו אחר. אחרי חמישה ניסיונות כושלים הבון עובר למגש של המנהל (DLQ). SNS הוא מערכת הכריזה של המסעדה: הכרזה אחת, וכל עמדה שמקשיבה שומעת אותה, הגריל, הבר והקופה, כל אחת עם מסילה משלה."
  ),
  sections: [
    {
      h: t("A queue holds work, a topic spreads news", "ה-queue שומר עבודה, ה-topic מפיץ חדשות"),
      body: t(
`<p>The lesson on <a href="#/lesson/cloud-event-services">event services</a> compared queues, topics, streams and buses across the clouds. Here we look closely at the first two on AWS.</p>
<p><strong>SQS</strong> is a fully managed queue, and consumers <em>pull</em> from it. A producer calls <code>SendMessage</code>. A consumer polls with <code>ReceiveMessage</code>, does the work, and calls <code>DeleteMessage</code>. Each message goes to one consumer at a time. Use a queue to absorb spikes, to separate yourself from a slow worker, to spread background jobs over a fleet, or to protect a database from bursts.</p>
<p><strong>SNS</strong> is a fully managed pub/sub topic, and it <em>pushes</em> every message to all its subscribers. A subscriber can be an SQS queue, a Lambda function, an HTTPS endpoint, Firehose, email, SMS or a mobile push. A topic stores nothing. If a subscriber is down, SNS retries according to its delivery policy and then drops the message, or sends it to a DLQ if the subscription has one.</p>
<p><strong>Together</strong> they solve our problem. The topic makes one copy for each queue, and each queue keeps its copy safe. This <em>SNS to SQS fan-out</em> is the default AWS pattern for "one event, many independent consumers": billing and email each get their own queue, retries, DLQ and pace. A slow email provider now fills only the email queue.</p>
<blockquote>💡 Sometimes another service fits better. Pick <strong>EventBridge</strong> to route by rich event content between many services or SaaS sources, or when you need schema discovery or archive and replay. Pick <strong>Kinesis or MSK</strong> when consumers must replay history or need ordered streams with high throughput (see the <a href="#/lesson/aws-kinesis">Kinesis lesson</a>). Pick <strong>Step Functions</strong> when the "queue" is really a workflow of several steps with state.</blockquote>
<p>Pulling from a queue sounds trivial. But what happens when a consumer takes a message and then crashes?</p>`,
`<p>השיעור על <a href="#/lesson/cloud-event-services">שירותי events</a> השווה בין queues, topics, streams ו-buses בכל העננים. כאן נסתכל מקרוב על שני הראשונים ב-AWS.</p>
<p><strong>SQS</strong> הוא queue מנוהל לגמרי, וה-consumers <em>מושכים</em> ממנו. ה-producer קורא ל-<code>SendMessage</code>. ה-consumer מושך עם <code>ReceiveMessage</code>, עושה את העבודה, וקורא ל-<code>DeleteMessage</code>. כל הודעה הולכת ל-consumer אחד בכל רגע. משתמשים ב-queue כדי לספוג קפיצות עומס, להתנתק מ-worker איטי, לפזר jobs ברקע על צי של workers, או להגן על מסד נתונים מ-bursts.</p>
<p><strong>SNS</strong> הוא topic של pub/sub מנוהל לגמרי, והוא <em>דוחף</em> כל הודעה לכל ה-subscribers שלו. ה-subscriber יכול להיות SQS queue, פונקציית Lambda, HTTPS endpoint, Firehose, email, SMS או mobile push. ה-topic לא שומר כלום. אם subscriber נפל, SNS מנסה שוב לפי ה-delivery policy שלו ואז זורק את ההודעה, או שולח אותה ל-DLQ אם הוגדר כזה ל-subscription.</p>
<p><strong>ביחד</strong> הם פותרים את הבעיה שלנו. ה-topic יוצר עותק אחד לכל queue, וכל queue שומר על העותק שלו. ה-<em>fan-out של SNS ל-SQS</em> הוא הדפוס המקובל ב-AWS ל"event אחד, הרבה consumers עצמאיים": גם ל-billing וגם למיילים יש queue, retries, DLQ וקצב משלהם. ספק מיילים איטי ממלא עכשיו רק את ה-queue של המיילים.</p>
<blockquote>💡 לפעמים שירות אחר מתאים יותר. בחר <strong>EventBridge</strong> כדי לנתב לפי תוכן עשיר של ה-event בין הרבה שירותים או מקורות SaaS, או כשצריך schema discovery או archive ו-replay. בחר <strong>Kinesis או MSK</strong> כשה-consumers צריכים לנגן היסטוריה מחדש או צריכים streams מסודרים עם throughput גבוה (ראה את <a href="#/lesson/aws-kinesis">השיעור על Kinesis</a>). בחר <strong>Step Functions</strong> כשה"queue" הוא בעצם workflow של כמה שלבים עם state.</blockquote>
<p>למשוך מ-queue נשמע פשוט. אבל מה קורה כש-consumer לוקח הודעה ואז קורס?</p>`
      )
    },
    {
      h: t("What happens to a message between \"receive\" and \"delete\"", "מה קורה להודעה בין \"קיבלתי\" ל\"מחקתי\""),
      body: t(
`<p><strong>The message isn't removed when you receive it. It's hidden.</strong> After <code>ReceiveMessage</code>, SQS hides it for N seconds, and this time is the <strong>visibility timeout</strong>. If you delete the message before N passes, it's done. If you crashed, it reappears and another consumer gets it, so a retry costs you no code at all. The danger is a job that takes longer than N: the message comes back while you're still working on it, and it runs twice. For long jobs, call <code>ChangeMessageVisibility</code> from time to time as a heartbeat.</p>
<p><strong>When the queue is empty, wait for messages.</strong> With <strong>long polling</strong> (<code>WaitTimeSeconds</code> up to 20) a receive call waits for a message instead of returning empty at once. You make fewer empty calls, pay less, and get messages sooner. The opposite tool is a <strong>delay queue</strong>, which hides new messages for up to 15 minutes. You can set the delay for the whole queue, or per message on standard queues.</p>
<p><strong>There are two kinds of queue</strong>, and the difference is order:</p>
<ul>
<li>A <strong>standard queue</strong> has nearly unlimited throughput. Delivery is at-least-once, so duplicates are rare but possible, and the order is best-effort.</li>
<li>A <strong>FIFO queue</strong> (its name ends in <code>.fifo</code>) keeps strict order <em>within a message group</em>, which you set with <code>MessageGroupId</code>. It also gives exactly-once <em>processing</em> through deduplication: SQS remembers the <code>MessageDeduplicationId</code>, or a hash of the content, for 5 minutes. Different groups are processed in parallel, but one group is processed one batch at a time.</li>
</ul>
<p>Keep these limits next to you when you design:</p>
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
<p><strong>Some messages will never succeed</strong>, and without a limit they return forever. A redrive policy with <code>maxReceiveCount</code> (3-5 is typical) moves a message that failed that many times to a <strong>dead-letter queue (DLQ)</strong>. A FIFO queue needs a FIFO DLQ. After you fix the bug, <em>DLQ redrive</em> (<code>StartMessageMoveTask</code>) sends the messages back to the source queue. One detail catches people: in standard queues the expiry clock keeps the <em>original</em> enqueue time, so give the DLQ a longer retention (14 days) than the source queue.</p>
<p><strong>On the topic side, filter before you deliver.</strong> An SNS <strong>filter policy</strong> lets each subscription receive only the messages that match, by message attributes or (with <code>FilterPolicyScope=MessageBody</code>) by the JSON body. For example: <code>{"eventType":["order.created"],"amount":[{"numeric":["&gt;=",1000]}]}</code>. The filtering happens inside SNS, so messages that don't match cost the subscriber nothing.</p>
<p><strong>SNS FIFO</strong> topics keep the order per message group. They can deliver only to SQS queues (FIFO or standard), and they also support archive and replay.</p>
<p>Now we can build the shop's fan-out.</p>`,
`<p><strong>ההודעה לא נמחקת כשמקבלים אותה. היא מוסתרת.</strong> אחרי <code>ReceiveMessage</code>, ה-SQS מסתיר אותה ל-N שניות, והזמן הזה הוא ה-<strong>visibility timeout</strong>. אם מחקת את ההודעה לפני ש-N עבר, סיימת. אם קרסת, היא חוזרת ו-consumer אחר מקבל אותה, כך שה-retry לא עולה לך שורת קוד. הסכנה היא job שלוקח יותר מ-N: ההודעה חוזרת בזמן שאתה עדיין עובד עליה, והיא רצה פעמיים. ב-jobs ארוכים קוראים מדי פעם ל-<code>ChangeMessageVisibility</code> בתור heartbeat.</p>
<p><strong>כשה-queue ריק, מחכים להודעות.</strong> עם <strong>long polling</strong> (הפרמטר <code>WaitTimeSeconds</code>, עד 20) הקריאה מחכה להודעה במקום לחזור מיד ריקה. יש פחות קריאות ריקות, משלמים פחות, וההודעות מגיעות מהר יותר. הכלי ההפוך הוא <strong>delay queue</strong>, שמסתיר הודעות חדשות עד 15 דקות. את ההשהיה מגדירים לכל ה-queue, או לכל הודעה ב-standard queues.</p>
<p><strong>יש שני סוגים של queue</strong>, וההבדל ביניהם הוא הסדר:</p>
<ul>
<li>ל-<strong>standard queue</strong> יש throughput כמעט בלתי מוגבל. המסירה היא at-least-once, כלומר כפילויות נדירות אבל אפשריות, והסדר הוא best-effort.</li>
<li>ה-<strong>FIFO queue</strong> (השם שלו מסתיים ב-<code>.fifo</code>) שומר על סדר קפדני <em>בתוך message group</em>, שקובעים עם <code>MessageGroupId</code>. הוא גם נותן <em>עיבוד</em> exactly-once בעזרת deduplication: ה-SQS זוכר את ה-<code>MessageDeduplicationId</code>, או hash של התוכן, במשך 5 דקות. קבוצות שונות מעובדות במקביל, אבל קבוצה אחת מעובדת batch אחד בכל פעם.</li>
</ul>
<p>שמור את המגבלות האלה לידך כשאתה מתכנן:</p>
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
<p><strong>יש הודעות שלעולם לא יצליחו</strong>, ובלי הגבלה הן חוזרות לנצח. מדיניות redrive עם <code>maxReceiveCount</code> (בדרך כלל 3-5) מעבירה הודעה שנכשלה כמספר הזה של פעמים ל-<strong>dead-letter queue (DLQ)</strong>. ל-FIFO queue צריך DLQ מסוג FIFO. אחרי שתיקנת את הבאג, <em>DLQ redrive</em> (<code>StartMessageMoveTask</code>) מחזיר את ההודעות ל-queue המקורי. פרט אחד תופס אנשים: ב-standard queues שעון התפוגה ממשיך לפי זמן ההכנסה <em>המקורי</em>, ולכן תן ל-DLQ זמן retention ארוך יותר (14 ימים) מזה של ה-queue המקורי.</p>
<p><strong>בצד של ה-topic, מסננים לפני שמוסרים.</strong> ה-<strong>filter policy</strong> של SNS מאפשר לכל subscription לקבל רק הודעות שמתאימות לו, לפי message attributes או (עם <code>FilterPolicyScope=MessageBody</code>) לפי גוף ה-JSON. לדוגמה: <code>{"eventType":["order.created"],"amount":[{"numeric":["&gt;=",1000]}]}</code>. הסינון קורה בתוך SNS, ולכן הודעות שלא מתאימות לא עולות ל-subscriber כלום.</p>
<p>ה-topics מסוג <strong>SNS FIFO</strong> שומרים סדר לכל message group. הם יכולים למסור רק ל-SQS queues (FIFO או standard), והם תומכים גם ב-archive ו-replay.</p>
<p>עכשיו אפשר לבנות את ה-fan-out של החנות.</p>`
      )
    },
    {
      h: t("Building it: one topic, a billing queue and a Lambda", "בונים: topic אחד, queue ל-billing ו-Lambda"),
      body: t(
`<p>We start with the DLQ, because the billing queue needs its ARN. Then come the queue itself, the topic <code>orders</code>, and a subscription that lets through only the two event types billing cares about:</p>
<pre>$ aws sqs create-queue --queue-name billing-dlq --attributes MessageRetentionPeriod=1209600
$ aws sqs create-queue --queue-name billing \\
    --attributes '{"VisibilityTimeout":"180","ReceiveMessageWaitTimeSeconds":"20",
      "RedrivePolicy":"{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:billing-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"}'
$ aws sns create-topic --name orders
$ aws sns subscribe --topic-arn arn:aws:sns:eu-west-1:111122223333:orders --protocol sqs \\
    --notification-endpoint arn:aws:sqs:eu-west-1:111122223333:billing \\
    --attributes '{"RawMessageDelivery":"true","FilterPolicyScope":"MessageBody",
      "FilterPolicy":"{\\"eventType\\":[\\"order.created\\",\\"order.refunded\\"]}"}'

$ aws sqs get-queue-attributes --queue-url https://sqs.eu-west-1.amazonaws.com/111122223333/billing \\
    --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible
{ "Attributes": { "ApproximateNumberOfMessages": "1824", "ApproximateNumberOfMessagesNotVisible": "40" } }</pre>
<p>The last command is the one you'll run most. It says that 1824 messages are waiting, and 40 are <code>NotVisible</code>, which means that consumers are working on them right now. On the subscription, <code>RawMessageDelivery=true</code> delivers your JSON as it is, without the SNS envelope around it.</p>
<p>If you try this by hand, nothing arrives yet. A queue doesn't accept messages from a topic just because a subscription exists. It needs a queue policy that allows this topic, and only this topic, to send. In <strong>CloudFormation</strong> the policy and the subscription look like this:</p>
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
<p>The line to notice is the <code>Condition</code>. Without it, any topic in AWS could write to your queue.</p>
<p><strong>Now the consumer.</strong> With a <strong>Lambda event source mapping</strong> you don't write a polling loop. Lambda polls the queue, invokes your function with a batch, and deletes the messages when the function succeeds. These settings decide how it behaves under load:</p>
<ul>
<li><code>BatchSize</code> goes up to 10,000 for standard queues with a batching window, and up to 10 for FIFO. <code>MaximumBatchingWindowInSeconds</code> goes up to 300.</li>
<li><code>ScalingConfig.MaximumConcurrency</code> (2-1,000) keeps one queue from using all the concurrency of the account. By default Lambda scales up to 1,250 concurrent invocations per mapping, and provisioned mode adds dedicated pollers for faster scaling.</li>
<li><code>FunctionResponseTypes=ReportBatchItemFailures</code> lets the function report which messages failed. Without it, a single bad message makes the whole batch run again.</li>
</ul>
<p>Here is a function that uses the last setting:</p>
<pre>def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            process(json.loads(record["body"]))      # must be idempotent
        except Exception:
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}         # only these come back</pre>
<p>It returns the ids of the failed messages, and only those go back to the queue. Notice the comment "must be idempotent": SQS may deliver twice, so running <code>process</code> twice must be safe.</p>
<p>One number remains. Set the visibility timeout of the queue to at least <strong>6 times the function timeout</strong>, as AWS recommends. Otherwise slow or throttled batches reappear while they're still being processed, and you create the duplicates yourself.</p>
<p>The fan-out works in our account. Next we make sure that nobody else can write to it.</p>`,
`<p>מתחילים מה-DLQ, כי ה-queue של billing צריך את ה-ARN שלו. אחריו באים ה-queue עצמו, ה-topic בשם <code>orders</code>, ו-subscription שמעביר רק את שני סוגי ה-events שמעניינים את billing:</p>
<pre>$ aws sqs create-queue --queue-name billing-dlq --attributes MessageRetentionPeriod=1209600
$ aws sqs create-queue --queue-name billing \\
    --attributes '{"VisibilityTimeout":"180","ReceiveMessageWaitTimeSeconds":"20",
      "RedrivePolicy":"{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:billing-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"}'
$ aws sns create-topic --name orders
$ aws sns subscribe --topic-arn arn:aws:sns:eu-west-1:111122223333:orders --protocol sqs \\
    --notification-endpoint arn:aws:sqs:eu-west-1:111122223333:billing \\
    --attributes '{"RawMessageDelivery":"true","FilterPolicyScope":"MessageBody",
      "FilterPolicy":"{\\"eventType\\":[\\"order.created\\",\\"order.refunded\\"]}"}'

$ aws sqs get-queue-attributes --queue-url https://sqs.eu-west-1.amazonaws.com/111122223333/billing \\
    --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible
{ "Attributes": { "ApproximateNumberOfMessages": "1824", "ApproximateNumberOfMessagesNotVisible": "40" } }</pre>
<p>את הפקודה האחרונה תריץ הכי הרבה. היא אומרת ש-1824 הודעות מחכות, ו-40 הן <code>NotVisible</code>, כלומר consumers עובדים עליהן ברגע זה. ב-subscription, ההגדרה <code>RawMessageDelivery=true</code> מוסרת את ה-JSON שלך כמו שהוא, בלי המעטפה של SNS מסביב.</p>
<p>אם תנסה את זה ביד, עדיין לא יגיע כלום. ה-queue לא מקבל הודעות מ-topic רק כי קיים subscription. הוא צריך queue policy שמרשה ל-topic הזה, ורק לו, לשלוח. ב-<strong>CloudFormation</strong> ה-policy וה-subscription נראים כך:</p>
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
<p>השורה שחשוב לשים לב אליה היא ה-<code>Condition</code>. בלעדיה כל topic ב-AWS היה יכול לכתוב ל-queue שלך.</p>
<p><strong>עכשיו ה-consumer.</strong> עם <strong>Lambda event source mapping</strong> לא כותבים לולאת polling. Lambda מושכת מה-queue, מפעילה את הפונקציה שלך עם batch, ומוחקת את ההודעות כשהפונקציה מצליחה. ההגדרות האלה קובעות איך זה מתנהג תחת עומס:</p>
<ul>
<li><code>BatchSize</code> מגיע עד 10,000 ב-standard queues עם batching window, ועד 10 ב-FIFO. <code>MaximumBatchingWindowInSeconds</code> מגיע עד 300.</li>
<li><code>ScalingConfig.MaximumConcurrency</code> (בין 2 ל-1,000) מונע מ-queue אחד לצרוך את כל ה-concurrency של ה-account. כברירת מחדל Lambda גדלה עד 1,250 הפעלות במקביל לכל mapping, ו-provisioned mode מוסיף pollers ייעודיים ל-scaling מהיר יותר.</li>
<li><code>FunctionResponseTypes=ReportBatchItemFailures</code> מאפשר לפונקציה לדווח אילו הודעות נכשלו. בלעדיו, הודעה רעה אחת גורמת לכל ה-batch לרוץ שוב.</li>
</ul>
<p>הנה פונקציה שמשתמשת בהגדרה האחרונה:</p>
<pre>def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            process(json.loads(record["body"]))      # must be idempotent
        except Exception:
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}         # only these come back</pre>
<p>היא מחזירה את ה-ids של ההודעות שנכשלו, ורק הן חוזרות ל-queue. שים לב להערה "must be idempotent": ה-SQS יכול למסור פעמיים, ולכן הרצה כפולה של <code>process</code> חייבת להיות בטוחה.</p>
<p>נשאר מספר אחד. הגדר את ה-visibility timeout של ה-queue לפחות ל-<strong>פי 6 מה-timeout של הפונקציה</strong>, כמו ש-AWS ממליצה. אחרת batches איטיים, או כאלה שעברו throttle, חוזרים בזמן שהם עדיין בעיבוד, ואתה יוצר את הכפילויות בעצמך.</p>
<p>ה-fan-out עובד ב-account שלנו. עכשיו נוודא שאף אחד אחר לא יכול לכתוב אליו.</p>`
      )
    },
    {
      h: t("Who may send, who may read, and which key encrypts", "מי רשאי לשלוח, מי רשאי לקרוא, ואיזה מפתח מצפין"),
      body: t(
`<p><strong>Two kinds of policy work together here.</strong> Your producers and consumers use IAM roles, limited to the ARN of the queue or topic: <code>sqs:SendMessage</code>, <code>sqs:ReceiveMessage</code>, <code>sqs:DeleteMessage</code>, <code>sqs:ChangeMessageVisibility</code> and <code>sns:Publish</code>. Access from another account or from an AWS service goes through the <strong>queue policy</strong> or the <strong>topic policy</strong>. Always add an <code>aws:SourceArn</code> or <code>aws:SourceAccount</code> condition there. Without it a stranger's topic or bucket can use the service to write to you, which is known as the confused-deputy problem.</p>
<p><strong>Encryption is where messages disappear.</strong> New queues use <strong>SSE-SQS</strong>: the keys are managed by SQS, free, and need no work. <strong>SSE-KMS</strong> adds an audit trail in CloudTrail and lets you revoke access, but now everybody needs permission on the key as well. The producer needs <code>kms:GenerateDataKey</code> and the consumer needs <code>kms:Decrypt</code>.</p>
<p>When SNS, S3 or EventBridge write to the queue, the <em>key policy</em> must allow that service principal. You can't do this with the AWS managed <code>aws/sqs</code> key, because its policy can't be edited, so you need a customer managed key. To reduce KMS calls, tune <code>KmsDataKeyReusePeriodSeconds</code> (5 minutes by default).</p>
<p><strong>On the network</strong>, start by refusing plain HTTP, with <code>aws:SecureTransport=false</code> in a deny statement of the queue policy. Both services have public regional endpoints. From private subnets use <strong>interface VPC endpoints</strong> (PrivateLink) for <code>sqs</code> and <code>sns</code>, and add <code>aws:SourceVpce</code> conditions to keep the traffic private. When SNS delivers to an HTTPS subscriber the message leaves your VPC, so the receiver should verify its signature.</p>
<blockquote>⚠️ Classic mistakes: a queue policy with <code>"Principal": "*"</code> and no condition, so anyone on AWS can send; SNS delivering to an SSE-KMS queue that uses the default key, so deliveries fail silently (watch <code>NumberOfNotificationsFailed</code>); and consumers with <code>sqs:*</code>, who can purge the whole queue.</blockquote>
<p>Now the messages arrive, and only from us. What happens when there are a lot of them?</p>`,
`<p><strong>שני סוגי policy עובדים כאן יחד.</strong> ה-producers וה-consumers שלך משתמשים ב-IAM roles שמוגבלים ל-ARN של ה-queue או ה-topic: <code>sqs:SendMessage</code>, <code>sqs:ReceiveMessage</code>, <code>sqs:DeleteMessage</code>, <code>sqs:ChangeMessageVisibility</code> ו-<code>sns:Publish</code>. גישה מ-account אחר או משירות של AWS עוברת דרך ה-<strong>queue policy</strong> או ה-<strong>topic policy</strong>. הוסף שם תמיד תנאי <code>aws:SourceArn</code> או <code>aws:SourceAccount</code>. בלעדיו topic או bucket של מישהו זר יכולים להשתמש בשירות כדי לכתוב אליך, וזו בעיית ה-confused deputy.</p>
<p><strong>ההצפנה היא המקום שבו הודעות נעלמות.</strong> ה-queues החדשים משתמשים ב-<strong>SSE-SQS</strong>: המפתחות מנוהלים על ידי SQS, בחינם ובלי עבודה מצדך. <strong>SSE-KMS</strong> מוסיף תיעוד ב-CloudTrail ומאפשר לבטל גישה, אבל עכשיו כולם צריכים הרשאה גם על המפתח. ה-producer צריך <code>kms:GenerateDataKey</code>, וה-consumer צריך <code>kms:Decrypt</code>.</p>
<p>כש-SNS, S3 או EventBridge כותבים ל-queue, ה-<em>key policy</em> חייב לאשר את ה-service principal שלהם. עם המפתח המנוהל <code>aws/sqs</code> אי אפשר לעשות את זה, כי ה-policy שלו לא ניתן לעריכה, ולכן צריך customer managed key. כדי להפחית קריאות ל-KMS, מכווננים את <code>KmsDataKeyReusePeriodSeconds</code> (5 דקות כברירת מחדל).</p>
<p><strong>ברשת</strong>, התחל בחסימה של HTTP לא מוצפן, עם <code>aws:SecureTransport=false</code> ב-statement מסוג deny ב-queue policy. לשני השירותים יש endpoints ציבוריים אזוריים. מ-subnets פרטיים משתמשים ב-<strong>interface VPC endpoints</strong> (PrivateLink) ל-<code>sqs</code> ול-<code>sns</code>, ומוסיפים תנאי <code>aws:SourceVpce</code> כדי שהתעבורה תישאר פרטית. כש-SNS מוסר ל-HTTPS subscriber ההודעה יוצאת מה-VPC שלך, ולכן הצד המקבל צריך לאמת את החתימה שלה.</p>
<blockquote>⚠️ טעויות קלאסיות: queue policy עם <code>"Principal": "*"</code> בלי תנאי, כך שכל אחד ב-AWS יכול לשלוח; SNS שמוסר ל-queue עם SSE-KMS ומפתח ברירת המחדל, כך שהמסירות נכשלות בשקט (עקוב אחרי <code>NumberOfNotificationsFailed</code>); ו-consumers עם <code>sqs:*</code>, שיכולים לעשות purge לכל ה-queue.</blockquote>
<p>עכשיו ההודעות מגיעות, ורק מאיתנו. מה קורה כשיש הרבה מהן?</p>`
      )
    },
    {
      h: t("Under load: scaling the workers and reading the bill", "תחת עומס: מגדילים workers וקוראים את החשבונית"),
      body: t(
`<p><strong>Scaling is the consumer's job.</strong> A standard queue absorbs whatever you send, so the question is only how many workers empty it. On ECS or EKS, scale by <em>backlog per worker</em>: <code>ApproximateNumberOfMessagesVisible</code> divided by the number of running tasks, for example with KEDA's SQS scaler. CPU is a poor signal, because a worker that waits for a slow API looks idle. With FIFO, parallelism equals the number of active message groups, so one group id for everything means one consumer at a time.</p>
<p><strong>Both services survive the loss of an availability zone</strong>, because they store messages redundantly across zones. They are regional, however. For failover to another region you publish to a topic there, or replicate with EventBridge. Plan for at-least-once everywhere: <a href="#/lesson/pr-idempotency">idempotent consumers</a>, a DLQ on every queue, <em>and</em> a DLQ on SNS subscriptions that go to Lambda or HTTPS.</p>
<p><strong>What you pay (as of 2026, us-east-1).</strong> SQS costs $0.40 per million requests for standard queues and $0.50 for FIFO, with cheaper tiers above 100 billion a month, and the first million is free. Every API call is a request, and every <strong>64 KB chunk</strong> of the payload counts as one more, so a message of 1 MiB is billed as 16.</p>
<p>SNS costs $0.50 per million publishes after the free million. Delivery to SQS and Lambda is free, and delivery to HTTPS costs $0.06 per 100,000. Data transfer inside a region is free.</p>
<p><strong>The classic surprise is paying for an empty queue.</strong> A worker calls <code>ReceiveMessage</code> in a loop with <code>WaitTimeSeconds=0</code> and sleeps 100 ms between calls. That is about 10 calls a second, or 26 million requests a month: roughly $10 per worker, for nothing, times 200 Pods. With long polling of 20 seconds the same idle worker makes about 130,000 calls. The second classic is sending one message per call instead of batches of 10, which multiplies the requests by up to 10.</p>
<p><strong>Alert on</strong> these signals:</p>
<ul>
<li><code>ApproximateAgeOfOldestMessage</code> is the best sign that you're falling behind.</li>
<li><em>Any</em> message in a DLQ: <code>ApproximateNumberOfMessagesVisible &gt; 0</code> on the DLQ itself.</li>
<li>The trend of <code>ApproximateNumberOfMessagesVisible</code> on the main queue.</li>
<li><code>NumberOfMessagesSent</code> dropping to zero, which means that the producer broke.</li>
<li>For SNS, <code>NumberOfNotificationsFailed</code> and <code>NumberOfNotificationsFilteredOut-InvalidAttributes</code>.</li>
</ul>`,
`<p><strong>ה-scaling הוא תפקיד של ה-consumer.</strong> ה-standard queue סופג כל מה ששולחים אליו, ולכן השאלה היא רק כמה workers מרוקנים אותו. ב-ECS או EKS עושים scaling לפי <em>backlog לכל worker</em>: מחלקים את <code>ApproximateNumberOfMessagesVisible</code> במספר ה-tasks שרצים, למשל עם ה-SQS scaler של KEDA. ה-CPU הוא סימן גרוע, כי worker שמחכה ל-API איטי נראה בטל. ב-FIFO המקביליות שווה למספר ה-message groups הפעילים, ולכן group id אחד לכל ההודעות פירושו consumer אחד בכל רגע.</p>
<p><strong>שני השירותים שורדים נפילה של availability zone</strong>, כי הם שומרים כל הודעה בכמה עותקים על פני ה-zones. אבל הם אזוריים. ל-failover ל-region אחר מפרסמים ל-topic שנמצא שם, או משכפלים עם EventBridge. תכנן ל-at-least-once בכל מקום: <a href="#/lesson/pr-idempotency">consumers אידמפוטנטיים</a>, DLQ על כל queue, <em>וגם</em> DLQ על subscriptions של SNS שהולכים ל-Lambda או ל-HTTPS.</p>
<p><strong>כמה משלמים (נכון ל-2026, us-east-1).</strong> ב-SQS מיליון בקשות עולות $0.40 ב-standard queue ו-$0.50 ב-FIFO, עם מדרגות זולות יותר מעל 100 מיליארד בחודש, והמיליון הראשון חינם. כל קריאת API היא בקשה, וכל <strong>חתיכה של 64 KB</strong> מה-payload נספרת כבקשה נוספת, כך שהודעה של 1 MiB מחויבת כ-16.</p>
<p>ב-SNS משלמים $0.50 למיליון publishes אחרי המיליון החינמי. מסירה ל-SQS ול-Lambda היא בחינם, ומסירה ל-HTTPS עולה $0.06 לכל 100,000. העברת מידע בתוך region היא בחינם.</p>
<p><strong>ההפתעה הקלאסית היא לשלם על queue ריק.</strong> Worker קורא ל-<code>ReceiveMessage</code> בלולאה עם <code>WaitTimeSeconds=0</code> וישן 100 ms בין קריאות. אלה בערך 10 קריאות בשנייה, או 26 מיליון בקשות בחודש: בערך $10 לכל worker, על כלום, כפול 200 Pod-ים. עם long polling של 20 שניות אותו worker בטל עושה בערך 130,000 קריאות. ההפתעה השנייה היא לשלוח הודעה אחת בכל קריאה במקום batches של 10, וזה מכפיל את הבקשות עד פי 10.</p>
<p><strong>הגדר התראות</strong> על הסימנים האלה:</p>
<ul>
<li><code>ApproximateAgeOfOldestMessage</code> הוא הסימן הטוב ביותר לכך שאתה מפגר.</li>
<li><em>כל</em> הודעה ב-DLQ: <code>ApproximateNumberOfMessagesVisible &gt; 0</code> על ה-DLQ עצמו.</li>
<li>המגמה של <code>ApproximateNumberOfMessagesVisible</code> ב-queue הראשי.</li>
<li><code>NumberOfMessagesSent</code> שיורד לאפס, כלומר ה-producer נשבר.</li>
<li>ב-SNS, המדדים <code>NumberOfNotificationsFailed</code> ו-<code>NumberOfNotificationsFilteredOut-InvalidAttributes</code>.</li>
</ul>`
      )
    },
    {
      h: t("The same pattern in other clouds", "אותו דפוס בעננים האחרים"),
      body: t(
`<p>Every cloud has a queue and a topic, but the line between them is drawn in a different place:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>SQS standard</td><td>Storage Queues</td><td>Pub/Sub pull subscription, Cloud Tasks</td><td>Storage Queues: 64 KB messages, cheap and simple; Cloud Tasks dispatches HTTP calls with rate limits</td></tr>
<tr><td>SQS FIFO</td><td>Service Bus queues with sessions</td><td>Pub/Sub with ordering keys (+ exactly-once delivery)</td><td>Service Bus adds transactions, scheduled messages and peek-lock; Premium supports up to 100 MB messages</td></tr>
<tr><td>SNS</td><td>Service Bus topics + subscriptions; Event Grid for push</td><td>Pub/Sub topic + push subscriptions</td><td>Pub/Sub subscriptions store messages (7 days by default), so a topic plus subscriptions is both SNS and SQS in one; 10 MB messages</td></tr>
<tr><td>SNS filter policy</td><td>Service Bus SQL/correlation filters</td><td>Pub/Sub subscription filters</td><td>Same idea: filter in the broker, not in the consumer</td></tr>
</table>
<p><strong>If you migrate from Service Bus</strong>, most ideas have a direct match. Peek-lock becomes the visibility timeout, <code>MaxDeliveryCount</code> becomes <code>maxReceiveCount</code>, sessions become FIFO message groups, and topics with subscriptions become SNS to SQS fan-out. Two things have no match: broker transactions across queues, and scheduled messages beyond 15 minutes. For long delays use EventBridge Scheduler.</p>
<p>Go back to the evening when the email provider slowed down. Checkout now publishes once and answers its customer. The email queue grows, its age alarm rings for the email team, and billing notices nothing. When the provider recovers, the queue empties by itself.</p>
<blockquote>💡 What to remember: SNS pushes a copy to everyone, and SQS keeps each copy until it's deleted. A visibility timeout that's too short creates duplicates. Give every queue a DLQ, and poll with a 20-second wait.</blockquote>
<p>When consumers need to read the same events again, or in strict order at high volume, a queue isn't enough. That's the subject of <a href="#/lesson/aws-kinesis">Kinesis</a>. To route by the content of the event, continue to <a href="#/lesson/aws-eventbridge">EventBridge</a>.</p>`,
`<p>בכל ענן יש queue ויש topic, אבל הגבול ביניהם עובר במקום אחר:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>SQS standard</td><td>Storage Queues</td><td>Pub/Sub pull subscription, Cloud Tasks</td><td>Storage Queues: הודעות של 64 KB, זול ופשוט; Cloud Tasks שולח קריאות HTTP עם rate limits</td></tr>
<tr><td>SQS FIFO</td><td>Service Bus queues עם sessions</td><td>Pub/Sub עם ordering keys (ועם exactly-once delivery)</td><td>Service Bus מוסיף טרנזקציות, הודעות מתוזמנות ו-peek-lock; Premium תומך בהודעות עד 100 MB</td></tr>
<tr><td>SNS</td><td>Service Bus topics עם subscriptions; Event Grid ל-push</td><td>Pub/Sub topic עם push subscriptions</td><td>ב-Pub/Sub ה-subscriptions שומרות הודעות (7 ימים כברירת מחדל), כך ש-topic עם subscriptions הוא SNS ו-SQS ביחד; הודעות עד 10 MB</td></tr>
<tr><td>SNS filter policy</td><td>SQL/correlation filters של Service Bus</td><td>Pub/Sub subscription filters</td><td>אותו רעיון: מסננים ב-broker, לא ב-consumer</td></tr>
</table>
<p><strong>אם אתה עובר מ-Service Bus</strong>, לרוב הרעיונות יש מקבילה ישירה. Peek-lock הופך ל-visibility timeout, הפרמטר <code>MaxDeliveryCount</code> הופך ל-<code>maxReceiveCount</code>, sessions הופכות ל-message groups של FIFO, ו-topics עם subscriptions הופכים ל-fan-out של SNS ל-SQS. לשני דברים אין מקבילה: טרנזקציות של ה-broker בין queues, והודעות מתוזמנות מעבר ל-15 דקות. להשהיות ארוכות משתמשים ב-EventBridge Scheduler.</p>
<p>חזור לערב שבו ספק המיילים האט. ה-checkout מפרסם עכשיו פעם אחת ועונה ללקוח שלו. ה-queue של המיילים גדל, ההתראה על הגיל שלו מגיעה לצוות המיילים, ו-billing לא מרגיש כלום. כשהספק מתאושש, ה-queue מתרוקן מעצמו.</p>
<blockquote>💡 מה לזכור: SNS דוחף עותק לכולם, ו-SQS שומר כל עותק עד שמוחקים אותו. ערך קצר מדי של visibility timeout יוצר כפילויות. לכל queue מגיע DLQ, ואת ה-polling עושים עם המתנה של 20 שניות.</blockquote>
<p>כש-consumers צריכים לקרוא שוב את אותם events, או לקבל אותם בסדר קפדני ובנפח גבוה, queue לא מספיק. על זה מדבר השיעור על <a href="#/lesson/aws-kinesis">Kinesis</a>. כדי לנתב לפי התוכן של ה-event, המשך אל <a href="#/lesson/aws-eventbridge">EventBridge</a>.</p>`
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
  minutes: 25,
  title: t("Kinesis Data Streams and Firehose: Shards, Consumers and Delivery", "Kinesis Data Streams ו-Firehose: shards, consumers ומסירה"),
  tldr: t(
    "Kinesis Data Streams is an ordered, replayable log split into shards: each shard takes 1 MB/s or 1,000 records/s in and serves 2 MB/s out, keeps data 24 hours by default (up to 365 days), and routes records by partition key, so one hot key means one hot shard. Firehose is the no-code pipe that buffers a stream and lands it in S3, Redshift, OpenSearch or Iceberg, optionally as Parquet.",
    "Kinesis Data Streams הוא log מסודר שאפשר לנגן מחדש, מחולק ל-shards: כל shard מקבל 1 MB או 1,000 records בשנייה ומגיש 2 MB בשנייה, שומר מידע 24 שעות כברירת מחדל (עד 365 ימים), ומנתב records לפי partition key, כך ש-key חם אחד הוא shard חם אחד. Firehose הוא הצינור בלי קוד שאוסף stream ל-buffer ומנחית אותו ב-S3, Redshift, OpenSearch או Iceberg, ואם רוצים גם כ-Parquet."
  ),
  intro: {
    en: `<p>It's the first hour of the big sale. Every click on the site goes into a Kinesis stream, and two teams read it: analytics and fraud. The producers start to log <code>ProvisionedThroughputExceededException</code>, although the graph says the stream is using about a third of its capacity. At the same time the fraud team reports that their consumer stopped moving two hours ago, and nothing crashed.</p>
<p>Both problems have the same root: a stream is not one pipe, it's a set of separate lanes, and one lane can be stuck while the average looks great. By the end of this lesson you'll be able to explain both failures, configure a stream that avoids them, and calculate what it costs.</p>`,
    he: `<p>השעה הראשונה של המבצע הגדול. כל קליק באתר נכנס ל-stream של Kinesis, ושני צוותים קוראים אותו: אנליטיקה ו-fraud. ה-producers מתחילים לכתוב ללוג <code>ProvisionedThroughputExceededException</code>, אף על פי שלפי הגרף ה-stream מנצל בערך שליש מהקיבולת שלו. באותו זמן צוות ה-fraud מדווח שה-consumer שלו לא מתקדם כבר שעתיים, ושום דבר לא קרס.</p>
<p>לשתי הבעיות יש שורש אחד: stream הוא לא צינור אחד אלא אוסף של נתיבים נפרדים, ונתיב אחד יכול להיתקע בזמן שהממוצע נראה מצוין. בסוף השיעור תוכל להסביר את שתי התקלות, להגדיר stream שנמנע מהן, ולחשב כמה הוא עולה.</p>`
  },
  analogy: t(
    "A Kinesis stream is a highway with numbered lanes (shards). Each car (record) is assigned a lane by its license plate (partition key), so cars with the same plate stay in order in the same lane. Each lane has a speed limit; if every car has the same plate, one lane jams while the others are empty. Toll cameras record everything for 24 hours or longer, so any team can rewind the footage. Firehose is the shuttle bus at the end of the highway: it waits until it's full or the timer runs out, then drives everyone to the warehouse (S3).",
    "Stream של Kinesis הוא כביש מהיר עם נתיבים ממוספרים (shards). כל מכונית (record) מקבלת נתיב לפי מספר הרישוי שלה (partition key), כך שמכוניות עם אותו מספר נשארות בסדר באותו נתיב. לכל נתיב יש מגבלת מהירות; אם לכל המכוניות יש אותו מספר, נתיב אחד פקוק והשאר ריקים. מצלמות האגרה מקליטות הכל ל-24 שעות או יותר, כך שכל צוות יכול להריץ אחורה. Firehose הוא השאטל בסוף הכביש: הוא מחכה עד שהוא מלא או שהטיימר נגמר, ואז לוקח את כולם למחסן (S3)."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p>The lesson on <a href="#/lesson/cloud-event-services">cloud event services</a> placed streams next to queues and buses, and <a href="#/lesson/data-stream-processing">stream processing</a> covered windows and state. This lesson is about running streams on AWS, and there are two services with similar names to tell apart.</p>
<p><strong>Kinesis Data Streams (KDS)</strong> is a managed, ordered, replayable log. Producers write with <code>PutRecord(s)</code>, and many independent consumers read the same data, each at its own position. Reading a record doesn't delete it. It expires only when the retention period ends.</p>
<p><strong>Amazon Data Firehose</strong> (formerly Kinesis Data Firehose) is a managed delivery pipe, and you don't write a consumer for it. It buffers records that arrive directly (Direct PUT), from a KDS stream or from MSK. It can transform them with Lambda or convert JSON to Parquet/ORC on the way. Then it delivers them to S3, Redshift, OpenSearch, Splunk, Snowflake, Iceberg tables or any HTTP endpoint.</p>
<p>Use KDS when several consumers need the same events (analytics, fraud, audit), when you need order per key, when you want to replay after a bug, or for real-time clickstream, IoT telemetry, logs and CDC. Use Firehose when the goal is simply "get these events into the lake or the search cluster", and a latency of seconds to minutes is fine. In between there are two more candidates, so start from the need:</p>
<table>
<tr><th>Need</th><th>Pick</th><th>Why</th></tr>
<tr><td>Work queue, per-message ack and retry, no replay</td><td>SQS</td><td>Simplest, pay per request, scales without shards</td></tr>
<tr><td>AWS-native stream, Lambda consumers, little ops</td><td>Kinesis Data Streams</td><td>Serverless, IAM, on-demand mode, tight Lambda and Firehose integration</td></tr>
<tr><td>Kafka API, Kafka Connect / Streams, long retention, portability</td><td>MSK (provisioned, Express or Serverless)</td><td>The Kafka ecosystem and client compatibility; you manage partitions, topics and more knobs</td></tr>
<tr><td>Just land events in S3 / Redshift / OpenSearch</td><td>Firehose (Direct PUT)</td><td>No consumer code at all</td></tr>
</table>
<p>Our site has two teams that read the same clicks, so a queue doesn't fit, and it's KDS. Now we can look at the lanes.</p>`,
`<p>השיעור על <a href="#/lesson/cloud-event-services">שירותי events בענן</a> מיקם streams ליד queues ו-buses, והשיעור על <a href="#/lesson/data-stream-processing">stream processing</a> כיסה windows ו-state. השיעור הזה הוא על הפעלת streams ב-AWS, ויש שם שני שירותים עם שמות דומים שצריך להבדיל ביניהם.</p>
<p><strong>Kinesis Data Streams (KDS)</strong> הוא log מנוהל ומסודר, שאפשר לנגן מחדש. Producers כותבים עם <code>PutRecord(s)</code>, והרבה consumers עצמאיים קוראים את אותו מידע, כל אחד מהמיקום שלו. קריאה של record לא מוחקת אותו. הוא פג רק כשתקופת ה-retention נגמרת.</p>
<p><strong>Amazon Data Firehose</strong> (לשעבר Kinesis Data Firehose) הוא צינור מסירה מנוהל, ולא כותבים לו consumer. הוא אוסף ל-buffer records שמגיעים ישירות (Direct PUT), מ-stream של KDS או מ-MSK. בדרך הוא יכול לעשות להם טרנספורמציה עם Lambda או להמיר JSON ל-Parquet/ORC. אחר כך הוא מוסר אותם ל-S3, Redshift, OpenSearch, Splunk, Snowflake, טבלאות Iceberg או כל HTTP endpoint.</p>
<p>השתמש ב-KDS כשכמה consumers צריכים את אותם events (אנליטיקה, fraud, audit), כשצריך סדר לכל key, כשרוצים replay אחרי באג, או בשביל clickstream בזמן אמת, טלמטריה של IoT, לוגים ו-CDC. השתמש ב-Firehose כשהמטרה היא פשוט "להכניס את ה-events ל-lake או ל-cluster של החיפוש", ו-latency של שניות עד דקות מספיק טוב. באמצע יש עוד שני מועמדים, אז התחל מהצורך:</p>
<table>
<tr><th>צורך</th><th>בחירה</th><th>למה</th></tr>
<tr><td>Work queue, אישור ו-retry לכל הודעה, בלי replay</td><td>SQS</td><td>הכי פשוט, משלמים לפי בקשה, גדל בלי shards</td></tr>
<tr><td>Stream של AWS, consumers של Lambda, מעט תפעול</td><td>Kinesis Data Streams</td><td>Serverless, IAM, מצב on-demand, אינטגרציה הדוקה עם Lambda ו-Firehose</td></tr>
<tr><td>Kafka API, Kafka Connect / Streams, retention ארוך, ניידות</td><td>MSK (provisioned, Express או Serverless)</td><td>האקוסיסטם של Kafka ותאימות ל-clients; אתה מנהל partitions, topics והרבה יותר כפתורים</td></tr>
<tr><td>רק להנחית events ב-S3 / Redshift / OpenSearch</td><td>Firehose (Direct PUT)</td><td>בלי קוד consumer בכלל</td></tr>
</table>
<p>באתר שלנו שני צוותים קוראים את אותם קליקים, ולכן queue לא מתאים, והבחירה היא KDS. עכשיו אפשר להסתכל על הנתיבים.</p>`
      )
    },
    {
      h: t("The core model: shards, partition keys, modes and limits", "המודל: shards, partition keys, מצבים ומגבלות"),
      body: t(
`<p>The lanes are called <strong>shards</strong>. When a record arrives, Kinesis takes its <strong>partition key</strong>, calculates an MD5 hash, and gets a number in a 128-bit space. Each shard owns a range of that space, so the hash picks the shard.</p>
<p>Inside a shard the records are strictly ordered by <strong>sequence number</strong>. So records with the same key go to the same shard and stay in order, and between different keys there is no promise about order.</p>
<p>Almost every limit is per shard, not per stream. Keep that in mind while you read the first three rows:</p>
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
<p>The second row explains many slow consumers: all the consumers that poll share the same 2 MB/s and the same 5 calls. With enhanced fan-out each consumer gets its own 2 MB/s.</p>
<p>Who decides how many shards there are? That depends on the <strong>capacity mode</strong>:</p>
<ul>
<li><strong>Provisioned</strong>: you set the shard count, and reshard with <code>UpdateShardCount</code> or split/merge. The formula is <code>shards = ceil(max(write_MB_per_s / 1, read_MB_per_s / 2, records_per_s / 1000))</code>. You get exact control, so you can split just the hot shard.</li>
<li><strong>On-demand Standard</strong>: no shard math. You pay per GB in and out, plus a per-stream hour. It absorbs up to double the peak of the last 30 days, but traffic that more than doubles within 15 minutes is throttled while it scales. It splits shards evenly and does <em>not</em> isolate a single hot key.</li>
<li><strong>On-demand Advantage</strong> (account-level, 2025+): no per-stream charge, much lower per-GB prices, free enhanced fan-out, and warm throughput that you can set before a launch. In return you commit to 25 MiB/s ingest and 25 MiB/s retrieval across the region's on-demand streams.</li>
</ul>
<p>Now we can explain the first failure. A partition key like <code>"eu-west"</code>, or one big tenant, sends everything to one shard. That shard throttles at 1 MB/s with <code>ProvisionedThroughputExceededException</code>, the others are almost empty, and the average looks fine. This is a <strong>hot shard</strong>, and adding shards doesn't help, because the key still lands on one of them.</p>
<p>The fix is a key with many values (device id, user id, order id), or a random suffix when you don't need order per key. When you choose the partition key you <em>also</em> choose your ordering and your parallelism: you can't have both global order and scale.</p>
<p>With the key chosen, let's build the stream.</p>`,
`<p>לנתיבים קוראים <strong>shards</strong>. כש-record מגיע, Kinesis לוקח את ה-<strong>partition key</strong> שלו, מחשב hash מסוג MD5 ומקבל מספר במרחב של 128 ביט. כל shard אחראי על טווח במרחב הזה, ולכן ה-hash בוחר את ה-shard.</p>
<p>בתוך shard ה-records מסודרים בקפדנות לפי <strong>sequence number</strong>. לכן records עם אותו key מגיעים לאותו shard ונשארים לפי הסדר, ובין keys שונים אין שום הבטחה על סדר.</p>
<p>כמעט כל מגבלה היא לכל shard, לא לכל ה-stream. זכור את זה כשאתה קורא את שלוש השורות הראשונות:</p>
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
<p>השורה השנייה מסבירה הרבה consumers איטיים: כל ה-consumers שעושים polling חולקים את אותם 2 MB בשנייה ואת אותן 5 קריאות. עם enhanced fan-out כל consumer מקבל 2 MB בשנייה משלו.</p>
<p>מי מחליט כמה shards יש? זה תלוי ב-<strong>capacity mode</strong>:</p>
<ul>
<li><strong>Provisioned</strong>: אתה קובע את מספר ה-shards, ועושה resharding עם <code>UpdateShardCount</code> או split/merge. הנוסחה היא <code>shards = ceil(max(write_MB_per_s / 1, read_MB_per_s / 2, records_per_s / 1000))</code>. השליטה מדויקת, ולכן אפשר לפצל רק את ה-shard החם.</li>
<li><strong>On-demand Standard</strong>: בלי חשבון shards. משלמים לכל GB שנכנס ויוצא, ועוד תשלום לשעת stream. הוא סופג עד פי שניים מה-peak של 30 הימים האחרונים, אבל תנועה שגדלה ביותר מפי שניים תוך 15 דקות עוברת throttling בזמן שהוא גדל. הוא מפצל shards באופן שווה, ו<em>לא</em> מבודד key חם בודד.</li>
<li><strong>On-demand Advantage</strong> (הגדרה ברמת ה-account, מ-2025): בלי תשלום לכל stream, מחירים נמוכים בהרבה לכל GB, enhanced fan-out בחינם, ו-warm throughput שאפשר לקבוע לפני השקה. בתמורה אתה מתחייב ל-25 MiB בשנייה בכתיבה ול-25 MiB בשנייה בקריאה, על פני כל ה-streams במצב on-demand ב-region.</li>
</ul>
<p>עכשיו אפשר להסביר את התקלה הראשונה. partition key כמו <code>"eu-west"</code>, או tenant גדול אחד, שולח הכול ל-shard אחד. ה-shard הזה עושה throttle ב-1 MB בשנייה עם <code>ProvisionedThroughputExceededException</code>, האחרים כמעט ריקים, והממוצע נראה תקין. זה <strong>hot shard</strong>, ולהוסיף shards לא עוזר, כי ה-key עדיין נוחת על אחד מהם.</p>
<p>התיקון הוא key עם הרבה ערכים (device id, user id, order id), או סיומת אקראית כשלא צריך סדר לכל key. כשאתה בוחר partition key אתה בוחר <em>גם</em> את הסדר ואת המקביליות: אי אפשר לקבל גם סדר גלובלי וגם scale.</p>
<p>ה-key נבחר, אז בוא נבנה את ה-stream.</p>`
      )
    },
    {
      h: t("Hands-on: create, produce, consume (KCL and Lambda), deliver with Firehose", "Hands-on: יוצרים, כותבים, צורכים (KCL ו-Lambda) ומוסרים עם Firehose"),
      body: t(
`<p>Start from the CLI: create an on-demand stream, write one click, and look at what you got. In the answer to <code>put-record</code>, look for the shard that the key was sent to:</p>
<pre>$ aws kinesis create-stream --stream-name clicks --stream-mode-details StreamMode=ON_DEMAND
$ aws kinesis put-record --stream-name clicks --partition-key user-42 \\
    --data '{"page":"/checkout","ts":1765612800}' --cli-binary-format raw-in-base64-out
{ "ShardId": "shardId-000000000003", "SequenceNumber": "49657...3554" }
$ aws kinesis describe-stream-summary --stream-name clicks \\
    --query 'StreamDescriptionSummary.{Mode:StreamModeDetails.StreamMode,Shards:OpenShardCount,RetentionH:RetentionPeriodHours,Consumers:ConsumerCount}'
{ "Mode": "ON_DEMAND", "Shards": 4, "RetentionH": 24, "Consumers": 0 }</pre>
<p>The key <code>user-42</code> landed in shard 3, and every later click of that user will go there too, until the stream is resharded. The stream started with 4 shards, keeps data for 24 hours, and nobody is registered to read it yet.</p>
<p>There are two common ways to read. The first is the <strong>KCL</strong> (Kinesis Client Library, Java; other languages through the MultiLangDaemon), for consumers that run as your own service. It divides the shards between workers with <strong>leases</strong>, stored in a <strong>DynamoDB table</strong> named after your application. In the same table it saves a <strong>checkpoint</strong>, the last sequence number that was processed. When a worker dies, another one takes the lease and continues from the checkpoint. KCL 3.x adds tables for worker metrics and coordinator state, and balances the leases by worker CPU.</p>
<p>Two rules save trouble here. Checkpoint <em>after</em> processing, which gives you at-least-once. And don't rename the application: a new name means a new lease table, and a start from the wrong position.</p>
<p>The second way is a <strong>Lambda event source mapping</strong>. AWS polls each shard for you (once per second at the base rate), or uses an enhanced fan-out consumer. Most of the settings below exist for the day a record can't be processed. Look at everything from <code>bisect_batch_on_function_error</code> down:</p>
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
<p>If a batch fails, Lambda splits it in two until it finds the bad record, tries 3 times, and then sends the details to an SQS queue and moves on. Remember these lines, because we'll need them for the fraud team.</p>
<p>The analytics team doesn't need code at all. They want files in S3, so they get <strong>Firehose</strong>, writing Parquet and partitioned by date. The <code>BufferingHints</code> decide the file size: bigger buffers mean fewer and larger files, and cheaper queries:</p>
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
<p>Here Firehose writes a file when it has 128 MB or when 300 seconds have passed, whichever comes first. Records that fail go to the <code>errors/</code> prefix.</p>
<p>The last piece is the <strong>producer</strong>. It sends events in batches with <code>put_records</code>, and there is a trap here: a 200 response can still contain records that failed. That's why the code checks <code>FailedRecordCount</code>:</p>
<pre>resp = kinesis.put_records(StreamName="clicks", Records=[
    {"Data": json.dumps(e).encode(), "PartitionKey": e["userId"]} for e in batch])
if resp["FailedRecordCount"]:
    retry = [batch[i] for i, r in enumerate(resp["Records"]) if "ErrorCode" in r]
    # back off with jitter, then resend only these</pre>
<p>Only the failed entries are sent again. A producer without this check loses clicks silently exactly when the shard is throttled.</p>
<p>The data flows. Who else can read it?</p>`,
`<p>נתחיל מה-CLI: ניצור stream במצב on-demand, נכתוב קליק אחד, ונראה מה קיבלנו. בתשובה של <code>put-record</code>, חפש לאיזה shard ה-key נשלח:</p>
<pre>$ aws kinesis create-stream --stream-name clicks --stream-mode-details StreamMode=ON_DEMAND
$ aws kinesis put-record --stream-name clicks --partition-key user-42 \\
    --data '{"page":"/checkout","ts":1765612800}' --cli-binary-format raw-in-base64-out
{ "ShardId": "shardId-000000000003", "SequenceNumber": "49657...3554" }
$ aws kinesis describe-stream-summary --stream-name clicks \\
    --query 'StreamDescriptionSummary.{Mode:StreamModeDetails.StreamMode,Shards:OpenShardCount,RetentionH:RetentionPeriodHours,Consumers:ConsumerCount}'
{ "Mode": "ON_DEMAND", "Shards": 4, "RetentionH": 24, "Consumers": 0 }</pre>
<p>ה-key בשם <code>user-42</code> נחת ב-shard 3, וגם כל קליק עתידי של המשתמש הזה יגיע לשם, עד שה-stream יעבור resharding. ה-stream התחיל עם 4 shards, שומר מידע ל-24 שעות, ועוד אף אחד לא רשום כדי לקרוא אותו.</p>
<p>יש שתי דרכים נפוצות לקרוא. הראשונה היא ה-<strong>KCL</strong> (Kinesis Client Library ב-Java; שפות אחרות דרך ה-MultiLangDaemon), ל-consumers שרצים כשירות משלך. הוא מחלק את ה-shards בין ה-workers בעזרת <strong>leases</strong>, שנשמרים ב<strong>טבלת DynamoDB</strong> שנקראת על שם האפליקציה. באותה טבלה הוא שומר <strong>checkpoint</strong>, כלומר את ה-sequence number האחרון שעובד. כש-worker מת, worker אחר לוקח את ה-lease וממשיך מה-checkpoint. KCL 3.x מוסיף טבלאות ל-metrics של ה-workers ול-state של ה-coordinator, ומאזן את ה-leases לפי ה-CPU של ה-workers.</p>
<p>שני כללים חוסכים כאן צרות. עשה checkpoint <em>אחרי</em> העיבוד, וככה מקבלים at-least-once. ואל תשנה את שם האפליקציה: שם חדש אומר טבלת leases חדשה, והתחלה מהמיקום הלא נכון.</p>
<p>הדרך השנייה היא <strong>Lambda event source mapping</strong>. כאן AWS עושה בשבילך polling לכל shard (פעם בשנייה בקצב הבסיסי), או משתמש ב-consumer של enhanced fan-out. רוב ההגדרות כאן קיימות בשביל היום שבו אי אפשר לעבד record מסוים. הסתכל על כל מה שמתחיל מ-<code>bisect_batch_on_function_error</code> ומטה:</p>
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
<p>אם batch נכשל, Lambda מפצל אותו לשניים עד שהוא מוצא את ה-record הבעייתי, מנסה 3 פעמים, ואז שולח את הפרטים ל-queue של SQS וממשיך הלאה. זכור את השורות האלה, כי נצטרך אותן בשביל צוות ה-fraud.</p>
<p>צוות האנליטיקה לא צריך קוד בכלל. הוא רוצה קבצים ב-S3, ולכן הוא מקבל <strong>Firehose</strong> שכותב Parquet עם חלוקה לפי תאריך. ה-<code>BufferingHints</code> קובעים את גודל הקובץ: buffers גדולים יותר נותנים פחות קבצים, גדולים יותר, ושאילתות זולות יותר:</p>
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
<p>כאן Firehose כותב קובץ כשהצטברו 128 MB או כשעברו 300 שניות, מה שקורה קודם. records שנכשלו הולכים ל-prefix בשם <code>errors/</code>.</p>
<p>החלק האחרון הוא ה-<strong>producer</strong>. הוא שולח events ב-batches עם <code>put_records</code>, ויש כאן מלכודת: גם תשובה 200 יכולה להכיל records שנכשלו. לכן הקוד בודק את <code>FailedRecordCount</code>:</p>
<pre>resp = kinesis.put_records(StreamName="clicks", Records=[
    {"Data": json.dumps(e).encode(), "PartitionKey": e["userId"]} for e in batch])
if resp["FailedRecordCount"]:
    retry = [batch[i] for i, r in enumerate(resp["Records"]) if "ErrorCode" in r]
    # back off with jitter, then resend only these</pre>
<p>רק הרשומות שנכשלו נשלחות שוב. producer בלי הבדיקה הזאת מאבד קליקים בשקט, בדיוק כשה-shard עושה throttling.</p>
<p>המידע זורם. מי עוד יכול לקרוא אותו?</p>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<p>Clicks say a lot about people, so each side of the stream should get only what it needs.</p>
<ul>
<li><strong>Identity:</strong> producers get <code>kinesis:PutRecord</code> and <code>kinesis:PutRecords</code>, on this stream's ARN only. Consumers get <code>GetRecords</code>, <code>GetShardIterator</code>, <code>DescribeStreamSummary</code> and <code>ListShards</code>. Enhanced fan-out also needs <code>SubscribeToShard</code> and the consumer ARN, and KCL needs read/write on its DynamoDB lease tables. For another account, put a <strong>resource-based policy</strong> on the stream or the consumer instead of chaining roles.</li>
<li><strong>Encryption:</strong> server-side encryption uses KMS, with <code>aws/kinesis</code> or a customer managed key. With a customer managed key, every producer and consumer role also needs <code>kms:GenerateDataKey</code> / <code>kms:Decrypt</code>, and the key policy must allow it. Firehose encrypts its S3 output with the bucket's settings or with its own KMS key.</li>
<li><strong>Network:</strong> Kinesis Data Streams and Firehose both have <strong>interface VPC endpoints</strong>. With them, producers in private subnets don't pay the NAT gateway per GB on every event, which at scale is often the biggest line of the bill. When Firehose writes into an OpenSearch domain inside a VPC, configure subnets and security groups on the delivery stream.</li>
<li><strong>Firehose role:</strong> one IAM role per delivery stream, with exactly these: read the source stream, write the bucket prefix, read the Glue table for format conversion, invoke the transform Lambda, write CloudWatch error logs.</li>
</ul>
<blockquote>⚠️ Classic misconfigurations: IoT devices given long-lived access keys with <code>kinesis:*</code> (use IoT Core rules or Cognito / short-lived credentials instead); Firehose errors going to a prefix nobody monitors, so transform failures silently pile up in <code>errors/</code>; streams carrying PII with 365-day retention and no data classification.</blockquote>
<p>The stream is built and closed properly. Now back to the fraud team, whose consumer has been standing still for two hours.</p>`,
`<p>קליקים מספרים הרבה על אנשים, ולכן כל צד של ה-stream צריך לקבל רק את מה שהוא צריך.</p>
<ul>
<li><strong>זהות:</strong> producers מקבלים <code>kinesis:PutRecord</code> ו-<code>kinesis:PutRecords</code>, רק על ה-ARN של ה-stream הזה. consumers מקבלים <code>GetRecords</code>, <code>GetShardIterator</code>, <code>DescribeStreamSummary</code> ו-<code>ListShards</code>. ל-enhanced fan-out צריך גם <code>SubscribeToShard</code> ואת ה-ARN של ה-consumer, ו-KCL צריך קריאה וכתיבה לטבלאות ה-lease שלו ב-DynamoDB. בשביל account אחר, שים <strong>resource-based policy</strong> על ה-stream או על ה-consumer במקום לשרשר roles.</li>
<li><strong>הצפנה:</strong> server-side encryption משתמש ב-KMS, עם <code>aws/kinesis</code> או עם customer managed key. עם customer managed key, כל role של producer ו-consumer צריך גם <code>kms:GenerateDataKey</code> או <code>kms:Decrypt</code>, וה-key policy צריכה לאפשר את זה. Firehose מצפין את הפלט ל-S3 לפי הגדרות ה-bucket או עם מפתח KMS משלו.</li>
<li><strong>רשת:</strong> גם ל-Kinesis Data Streams וגם ל-Firehose יש <strong>interface VPC endpoints</strong>. איתם, producers ב-subnets פרטיים לא משלמים ל-NAT gateway לכל GB על כל event, וב-scale זאת לרוב השורה הכי גדולה בחשבון. כש-Firehose כותב ל-domain של OpenSearch בתוך VPC, הגדר subnets ו-security groups על ה-delivery stream.</li>
<li><strong>ה-role של Firehose:</strong> IAM role אחד לכל delivery stream, עם בדיוק אלה: קריאה מה-stream המקורי, כתיבה ל-prefix ב-bucket, קריאה של טבלת ה-Glue להמרת הפורמט, הפעלה של ה-Lambda של הטרנספורמציה, וכתיבת לוגי שגיאות ל-CloudWatch.</li>
</ul>
<blockquote>⚠️ טעויות הגדרה קלאסיות: מכשירי IoT שמקבלים access keys ארוכי טווח עם <code>kinesis:*</code> (עדיף rules של IoT Core, או Cognito עם credentials קצרי טווח); שגיאות של Firehose שהולכות ל-prefix שאף אחד לא מנטר, כך שכישלונות טרנספורמציה נערמים בשקט ב-<code>errors/</code>; streams שמעבירים PII עם retention של 365 ימים ובלי סיווג מידע.</blockquote>
<p>ה-stream בנוי וסגור כמו שצריך. נחזור לצוות ה-fraud, שה-consumer שלו עומד במקום כבר שעתיים.</p>`
      )
    },
    {
      h: t("Scale, reliability and cost: shard-hour math", "Scale, אמינות ועלות: חשבון shard-hours"),
      body: t(
`<p>Their Lambda met a <strong>poison record</strong>. Lambda processes each shard in order, so a record that always fails <em>blocks its shard</em>. With the default <code>maximum_retry_attempts = -1</code> it tries again until the record expires, 24 hours later, and <code>IteratorAge</code> climbs the whole time. Nothing crashes, so nobody notices. This is what the settings from the previous sample are for: always set retries, a max record age, bisect on error and an on-failure destination.</p>
<p>The stream itself is <strong>reliable</strong>. KDS replicates synchronously across three availability zones, but only inside its region. For DR, a consumer (Lambda or Flink) copies the records into a stream in another region. Consumers are at-least-once: KCL starts again from the last checkpoint and Lambda retries batches, so your processing must be idempotent.</p>
<p>Now the money. These are the prices as of 2026 in us-east-1:</p>
<table>
<tr><th>Mode</th><th>Price</th></tr>
<tr><td>Provisioned</td><td>$0.015 per shard-hour + $0.014 per million PUT payload units (25 KB each); extended retention $0.020 per shard-hour; long-term retention $0.023 per GB-month; enhanced fan-out $0.015 per consumer-shard-hour + $0.013 per GB</td></tr>
<tr><td>On-demand Standard</td><td>$0.04 per stream-hour + $0.08 per GB written + $0.04 per GB read</td></tr>
<tr><td>On-demand Advantage</td><td>$0.032 per GB written, $0.016 per GB read, no stream-hour charge, 25 MiB/s commitment</td></tr>
</table>
<p>Price lists are hard to feel, so let's calculate. We have 10 MB/s of clickstream in 1 KB records. That's 10,000 records/s, so 10 shards; both the MB limit and the records limit say 10. Before you read on, guess which part costs more, the shards or the writes:</p>
<ul>
<li>Shard-hours: 10 × 730 h × $0.015 = <strong>$110</strong>/month.</li>
<li>PUT units: each 1 KB record is one 25 KB unit. 10,000/s × 2.63 million s/month = 26.3 billion units × $0.014 per million = <strong>$368</strong>/month. That's 3x the shards.</li>
<li>With <strong>aggregation</strong> (by KPL, or several events in one record): 25 KB records = 400 records/s, and the PUT units drop to about $15. The total is around $125 instead of $478. You still need 10 shards, because the bytes didn't change.</li>
<li>The same traffic on On-demand Standard: about 26,000 GB in × $0.08 + 26,000 GB read once × $0.04 + $29 ≈ <strong>$3,200</strong>/month.</li>
</ul>
<p>On-demand buys you zero capacity planning. At a steady, known volume, provisioned is several times cheaper, and small records are the most expensive habit. The same is true for <strong>Firehose</strong>: it bills per GB ingested with each record rounded up to 5 KB, plus extra for format conversion, dynamic partitioning and VPC delivery. So batch tiny records there too.</p>
<p>Finally, the <strong>alerts</strong> that would have caught both failures before the sale:</p>
<ul>
<li>The maximum of <code>GetRecords.IteratorAgeMilliseconds</code> (or Lambda <code>IteratorAge</code>), the number one "consumers are behind" signal.</li>
<li><code>WriteProvisionedThroughputExceeded</code>, <code>ReadProvisionedThroughputExceeded</code> and <code>PutRecords.FailedRecords</code>.</li>
<li><code>IncomingBytes</code> per shard, with enhanced shard-level metrics, to find the hot shard that the average hides.</li>
<li>For Firehose, <code>DeliveryToS3.DataFreshness</code> and <code>DeliveryToS3.Success</code>.</li>
</ul>
<p>What if your company runs on more than one cloud?</p>`,
`<p>ה-Lambda שלהם נתקל ב-<strong>poison record</strong>. Lambda מעבד כל shard לפי הסדר, ולכן record שתמיד נכשל <em>חוסם את ה-shard שלו</em>. עם ברירת המחדל <code>maximum_retry_attempts = -1</code> הוא מנסה שוב ושוב עד שה-record פג, 24 שעות אחר כך, ו-<code>IteratorAge</code> מטפס כל הזמן הזה. שום דבר לא קורס, ולכן אף אחד לא שם לב. בשביל זה קיימות ההגדרות מהדוגמה הקודמת: תמיד הגדר retries, גיל record מקסימלי, bisect on error ו-on-failure destination.</p>
<p>ה-stream עצמו <strong>אמין</strong>. KDS משכפל באופן סינכרוני על פני שלושה availability zones, אבל רק בתוך ה-region שלו. בשביל DR מוסיפים consumer (עם Lambda או עם Flink) שמעתיק את ה-records ל-stream ב-region אחר. ה-consumers עובדים בשיטת at-least-once, כלומר ה-KCL מתחיל שוב מה-checkpoint האחרון ו-Lambda מנסה batches שוב, ולכן העיבוד שלך חייב להיות אידמפוטנטי.</p>
<p>עכשיו הכסף. אלה המחירים נכון ל-2026, ב-us-east-1:</p>
<table>
<tr><th>מצב</th><th>מחיר</th></tr>
<tr><td>Provisioned</td><td>$0.015 לשעת shard ועוד $0.014 למיליון PUT payload units (25 KB כל אחת); extended retention עולה $0.020 לשעת shard; long-term retention עולה $0.023 ל-GB לחודש; enhanced fan-out עולה $0.015 לשעת consumer-shard ועוד $0.013 ל-GB</td></tr>
<tr><td>On-demand Standard</td><td>$0.04 לשעת stream ועוד $0.08 ל-GB שנכתב ועוד $0.04 ל-GB שנקרא</td></tr>
<tr><td>On-demand Advantage</td><td>$0.032 ל-GB שנכתב, $0.016 ל-GB שנקרא, בלי תשלום לשעת stream, עם התחייבות ל-25 MiB בשנייה</td></tr>
</table>
<p>קשה להרגיש מחירון, אז בוא נחשב. יש לנו 10 MB בשנייה של clickstream, ב-records של 1 KB. אלה 10,000 records בשנייה, כלומר 10 shards; גם מגבלת ה-MB וגם מגבלת ה-records אומרות 10. לפני שאתה ממשיך, נחש מה עולה יותר, ה-shards או הכתיבות:</p>
<ul>
<li>שעות shard: 10 × 730 שעות × $0.015 = <strong>$110</strong> לחודש.</li>
<li>PUT units: כל record של 1 KB הוא יחידה אחת של 25 KB. 10,000 בשנייה × 2.63 מיליון שניות בחודש = 26.3 מיליארד יחידות × $0.014 למיליון = <strong>$368</strong> לחודש. זה פי 3 מה-shards.</li>
<li>עם <strong>aggregation</strong> (של KPL, או כמה events ב-record אחד): records של 25 KB = 400 records בשנייה, וה-PUT units יורדים לבערך $15. סך הכול בערך $125 במקום $478. עדיין צריך 10 shards, כי כמות ה-bytes לא השתנתה.</li>
<li>אותה תנועה ב-On-demand Standard: בערך 26,000 GB שנכנסים × $0.08, ועוד 26,000 GB שנקראים פעם אחת × $0.04, ועוד $29, כלומר בערך <strong>$3,200</strong> לחודש.</li>
</ul>
<p>מצב on-demand קונה לך אפס תכנון capacity. בנפח יציב וידוע, provisioned זול פי כמה, ו-records קטנים הם ההרגל הכי יקר. זה נכון גם ל-<strong>Firehose</strong>: הוא מחייב לכל GB שנכנס, כשכל record מעוגל למעלה ל-5 KB, ועוד תוספת להמרת פורמט, ל-dynamic partitioning ולמסירה לתוך VPC. לכן גם שם כדאי לאחד records זעירים ל-batches.</p>
<p>ולסיום, ה-<strong>alerts</strong> שהיו תופסים את שתי התקלות עוד לפני המבצע:</p>
<ul>
<li>המקסימום של <code>GetRecords.IteratorAgeMilliseconds</code> (או <code>IteratorAge</code> של Lambda), הסימן מספר אחת לכך שה-consumers מפגרים.</li>
<li><code>WriteProvisionedThroughputExceeded</code>, <code>ReadProvisionedThroughputExceeded</code> ו-<code>PutRecords.FailedRecords</code>.</li>
<li><code>IncomingBytes</code> לכל shard, עם enhanced shard-level metrics, כדי למצוא את ה-shard החם שהממוצע מסתיר.</li>
<li>ב-Firehose, את <code>DeliveryToS3.DataFreshness</code> ואת <code>DeliveryToS3.Success</code>.</li>
</ul>
<p>ומה אם החברה שלך רצה על יותר מענן אחד?</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילות בעננים האחרים"),
      body: t(
`<p>The ideas move with you, and mostly the names change. In this table the last column matters most, because it says where the similarity ends:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>Key difference</th></tr>
<tr><td>Kinesis Data Streams</td><td>Event Hubs</td><td>Pub/Sub (or Managed Service for Apache Kafka)</td><td>Event Hubs: partitions + throughput units (a Standard TU is also 1 MB/s in, 2 MB/s out) and a Kafka-compatible endpoint. Pub/Sub has no shards to size; ordering is per ordering key and replay is by seek to a timestamp or snapshot</td></tr>
<tr><td>Firehose</td><td>Event Hubs Capture (to Blob / ADLS, Avro or Parquet); Stream Analytics</td><td>Pub/Sub BigQuery and Cloud Storage subscriptions; Dataflow templates</td><td>All three give "stream to lake without consumer code"; Firehose has the widest list of destinations</td></tr>
<tr><td>MSK</td><td>Event Hubs Kafka endpoint, or Confluent on Azure</td><td>Managed Service for Apache Kafka</td><td>Real Kafka brokers vs a Kafka-protocol facade; check feature gaps (transactions, compaction) before migrating</td></tr>
</table>
<p>If you're <strong>migrating from Event Hubs</strong>, the mapping is quite direct. Partitions map to shards, and the partition key stays the partition key. Consumer groups map to separate KCL applications or enhanced fan-out consumers. Checkpoints in Blob Storage become KCL leases in DynamoDB, and Capture becomes a Firehose delivery stream. Watch the retention: Event Hubs Standard keeps up to 7 days, and KDS defaults to 24 hours.</p>
<p>So, back to the first hour of the sale. The producers were throttled because one partition key sent most of the clicks to one shard, and the fix is a key with many values. The fraud consumer stood still because of one bad record with endless retries, and the fix is a few lines of configuration. In both cases the average said that everything was fine.</p>
<p>Remember it as one sentence: think per shard, not per stream. When you need a work queue and not a log, read the lesson on <a href="#/lesson/aws-sqs-sns">SQS and SNS</a>. To see the same ideas in Kafka, continue with <a href="#/lesson/staff-kafka-deep">Kafka in depth</a>.</p>`,
`<p>הרעיונות עוברים איתך, ובעיקר השמות משתנים. בטבלה הזאת העמודה האחרונה היא החשובה, כי היא אומרת איפה הדמיון נגמר:</p>
<table>
<tr><th>AWS</th><th>Azure</th><th>GCP</th><th>ההבדל העיקרי</th></tr>
<tr><td>Kinesis Data Streams</td><td>Event Hubs</td><td>Pub/Sub (או Managed Service for Apache Kafka)</td><td>Event Hubs: partitions ו-throughput units (גם TU של Standard הוא 1 MB בשנייה פנימה ו-2 MB בשנייה החוצה) ו-endpoint תואם Kafka. ב-Pub/Sub אין shards לתכנן; הסדר נשמר לכל ordering key, ו-replay נעשה עם seek לזמן או ל-snapshot</td></tr>
<tr><td>Firehose</td><td>Event Hubs Capture (ל-Blob / ADLS, ב-Avro או Parquet); Stream Analytics</td><td>BigQuery ו-Cloud Storage subscriptions של Pub/Sub; תבניות של Dataflow</td><td>שלושתם נותנים "stream ל-lake בלי קוד consumer"; ל-Firehose יש את רשימת היעדים הרחבה ביותר</td></tr>
<tr><td>MSK</td><td>ה-endpoint של Kafka ב-Event Hubs, או Confluent על Azure</td><td>Managed Service for Apache Kafka</td><td>Brokers אמיתיים של Kafka מול חזית שמדברת בפרוטוקול של Kafka; בודקים פערים בפיצ'רים (טרנזקציות, compaction) לפני מעבר</td></tr>
</table>
<p>ב<strong>מעבר מ-Event Hubs</strong> ההתאמה די ישירה. partitions הופכים ל-shards, וה-partition key נשאר partition key. consumer groups הופכים לאפליקציות KCL נפרדות או ל-consumers של enhanced fan-out. checkpoints ב-Blob Storage הופכים ל-leases של KCL ב-DynamoDB, ו-Capture הופך ל-delivery stream של Firehose. שים לב ל-retention: ב-Event Hubs Standard הוא עד 7 ימים, וב-KDS ברירת המחדל היא 24 שעות.</p>
<p>נחזור לשעה הראשונה של המבצע. ה-producers עברו throttling כי partition key אחד שלח את רוב הקליקים ל-shard אחד, והתיקון הוא key עם הרבה ערכים. ה-consumer של ה-fraud עמד במקום בגלל record בעייתי אחד עם retries בלי סוף, והתיקון הוא כמה שורות קונפיגורציה. בשני המקרים הממוצע אמר שהכול בסדר.</p>
<p>זכור את זה במשפט אחד: תחשוב לפי shard, לא לפי stream. כשאתה צריך work queue ולא log, קרא את השיעור על <a href="#/lesson/aws-sqs-sns">SQS ו-SNS</a>. כדי לראות את אותם רעיונות ב-Kafka, המשך אל <a href="#/lesson/staff-kafka-deep">Kafka לעומק</a>.</p>`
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
