window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Principal Engineer Playbook — integration: idempotency, connecting systems, queue kinds, rate limiters, 3rd-party dependencies */

INFRA.lessons.push({
  id: "pr-idempotency",
  track: "principal",
  order: 20,
  icon: "🔁",
  level: 3,
  minutes: 15,
  title: { en: "Idempotency: Making Retries Safe", he: "אידמפוטנטיות: איך הופכים retries לבטוחים" },
  tldr: {
    en: "Networks force you to retry, and retries duplicate work — so every operation that changes state must be safe to run twice: same key, same effect, same answer.",
    he: "הרשת מכריחה אותך לעשות retry, ו-retry משכפל עבודה — לכן כל פעולה שמשנה state חייבת להיות בטוחה להרצה כפולה: אותו key, אותה השפעה, אותה תשובה."
  },
  intro: {
    en: `<p>A customer writes to support: "I paid once and was charged twice." You open the logs and find two <code>POST /payments</code> requests, two seconds apart, both successful. Nobody clicked twice. The first response got lost on the way back, the mobile app saw a timeout, and its HTTP library did what it was built to do: it tried again.</p>
<p>You can't forbid retries, because without them every network hiccup becomes a failed purchase. What you can do is make the second request harmless. In this lesson we build that protection step by step: a key that travels with the request, a table that remembers it, operations that need no key at all, and a client that retries politely. By the end you'll be able to design the idempotency layer of a payments API and explain every status code it returns.</p>`,
    he: `<p>לקוח כותב לתמיכה: "שילמתי פעם אחת וחויבתי פעמיים". אתה פותח את הלוגים ומוצא שתי בקשות <code>POST /payments</code> בהפרש של שתי שניות, ושתיהן הצליחו. אף אחד לא לחץ פעמיים. התשובה הראשונה הלכה לאיבוד בדרך חזרה, אפליקציית המובייל ראתה timeout, וספריית ה-HTTP שלה עשתה בדיוק מה שהיא אמורה לעשות: ניסתה שוב.</p>
<p>אי אפשר לאסור על retries, כי בלעדיהם כל גיהוק של הרשת הופך לקנייה שנכשלה. מה שאפשר הוא להפוך את הבקשה השנייה ללא מזיקה. בשיעור הזה נבנה את ההגנה הזאת צעד אחר צעד: key שנוסע עם הבקשה, טבלה שזוכרת אותו, פעולות שלא צריכות key בכלל, ו-client שמנסה שוב בנימוס. בסוף תוכל לתכנן את שכבת האידמפוטנטיות של API לתשלומים, ולהסביר כל קוד סטטוס שהיא מחזירה.</p>`
  },
  analogy: {
    en: "An elevator button is idempotent: press it once or ten times, one elevator comes. A vending machine is not: press 'buy' twice and you get two cans and pay twice. Idempotency engineering is turning every vending machine in your system into an elevator button — usually by writing a receipt number on each request, so the machine says 'I already served receipt #8812, here's the same can again' instead of charging you twice.",
    he: "כפתור מעלית הוא אידמפוטנטי: לוחצים פעם אחת או עשר פעמים — מגיעה מעלית אחת. מכונת שתייה היא לא: לוחצים 'קנה' פעמיים ומקבלים שתי פחיות ומשלמים פעמיים. הנדסת אידמפוטנטיות זה להפוך כל מכונת שתייה במערכת לכפתור מעלית — בדרך כלל ע\"י מספר קבלה על כל בקשה, כך שהמכונה אומרת 'כבר טיפלתי בקבלה 8812, הנה אותה פחית שוב' במקום לחייב פעמיים."
  },
  sections: [
    {
      h: { en: "What \"idempotent\" really means, and why retries make it mandatory", he: "מה זה באמת אידמפוטנטי, ולמה retries הופכים את זה לחובה" },
      body: {
        en: `<p>The word comes from mathematics. A function <code>f</code> is idempotent if applying it twice gives the same result as applying it once: <code>f(f(x)) = f(x)</code>. <code>abs()</code>, <code>max(x, 5)</code> and "set to 7" behave this way. "Add 1", "append" and "send" don't.</p>
<p>In systems we say it like this: <strong>executing a request N ≥ 1 times leaves the same server state as executing it once</strong>. The response may differ (a second DELETE may return 404), but what is stored on the server must not.</p>
<p>HTTP already takes a position on this. In the table, look at the third column, and especially at the last two rows:</p>
<table>
<tr><th>HTTP method</th><th>Safe (no state change)</th><th>Idempotent by spec</th><th>Example</th></tr>
<tr><td>GET / HEAD / OPTIONS</td><td>✅</td><td>✅</td><td>read an order</td></tr>
<tr><td>PUT</td><td>❌</td><td>✅</td><td>replace order 81 with this full body</td></tr>
<tr><td>DELETE</td><td>❌</td><td>✅</td><td>delete order 81</td></tr>
<tr><td>POST</td><td>❌</td><td>❌</td><td>create a payment</td></tr>
<tr><td>PATCH</td><td>❌</td><td>❌ (depends)</td><td><code>{"op":"increment"}</code> is not; <code>{"status":"PAID"}</code> is</td></tr>
</table>
<p>PUT and DELETE describe a final state, so repeating them is fine. Creating a payment is a POST, and POST has no such promise.</p>
<p>Now back to our customer. The client sent <code>POST /payments</code>, the server charged the card, and the response was lost because of a timeout, an LB reset or a killed pod. The client <em>cannot know</em> whether it worked. This is the "two generals" problem. The client is left with two options: give up and maybe lose the sale, or retry and maybe charge twice. Idempotency is what makes the retry the safe answer.</p>
<p>And it isn't only your client that retries. Browsers do it, and so do SDKs, load balancers and service meshes (Envoy retries 5xx when you configure it to). Kafka consumers read messages again after a rebalance, Lambda runs again after an error, and SQS redelivers after the visibility timeout. If you didn't design for duplicates, you already have them.</p>
<blockquote>💡 Real world: at-least-once delivery + idempotent processing = <strong>effectively-once</strong>. That's how every serious payment, ledger and messaging system works, because true exactly-once delivery across a network doesn't exist. The full story is in <a href="#/lesson/staff-exactly-once">the lesson on exactly-once</a>.</blockquote>
<p>So how do we protect a POST, which is not idempotent by nature?</p>`,
        he: `<p>המילה מגיעה ממתמטיקה. פונקציה <code>f</code> היא אידמפוטנטית אם הפעלה כפולה שלה נותנת אותה תוצאה כמו הפעלה אחת: <code>f(f(x)) = f(x)</code>. ככה מתנהגים <code>abs()</code>, <code>max(x, 5)</code> ו"קבע ל-7". הפעולות "הוסף 1", "append" ו"שלח" לא מתנהגות ככה.</p>
<p>במערכות אומרים את זה כך: <strong>הרצת בקשה N ≥ 1 פעמים משאירה את השרת באותו state כמו הרצה אחת</strong>. התשובה יכולה להיות שונה (DELETE שני יכול להחזיר 404), אבל מה ששמור בשרת לא.</p>
<p>ב-HTTP כבר יש עמדה בנושא. בטבלה, הסתכל על העמודה השלישית, ובמיוחד על שתי השורות האחרונות:</p>
<table>
<tr><th>HTTP method</th><th>Safe (בלי שינוי state)</th><th>אידמפוטנטי לפי ה-spec</th><th>דוגמה</th></tr>
<tr><td>GET / HEAD / OPTIONS</td><td>✅</td><td>✅</td><td>קריאת הזמנה</td></tr>
<tr><td>PUT</td><td>❌</td><td>✅</td><td>להחליף את הזמנה 81 בגוף המלא הזה</td></tr>
<tr><td>DELETE</td><td>❌</td><td>✅</td><td>למחוק את הזמנה 81</td></tr>
<tr><td>POST</td><td>❌</td><td>❌</td><td>ליצור תשלום</td></tr>
<tr><td>PATCH</td><td>❌</td><td>❌ (תלוי)</td><td><code>{"op":"increment"}</code> לא; <code>{"status":"PAID"}</code> כן</td></tr>
</table>
<p>הפעולות PUT ו-DELETE מתארות מצב סופי, ולכן מותר לחזור עליהן. יצירת תשלום היא POST, ול-POST אין הבטחה כזאת.</p>
<p>נחזור ללקוח שלנו. ה-client שלח <code>POST /payments</code>, השרת חייב את הכרטיס, והתשובה הלכה לאיבוד בגלל timeout, reset ב-LB או pod שנהרג. ה-client <em>לא יכול לדעת</em> אם זה הצליח. זאת בעיית "שני הגנרלים". נשארות לו שתי אפשרויות: לוותר ואולי להפסיד את המכירה, או לנסות שוב ואולי לחייב פעמיים. אידמפוטנטיות היא מה שהופך את ה-retry לתשובה הבטוחה.</p>
<p>ולא רק ה-client שלך עושה retry. גם דפדפנים עושים, וגם SDKs, load balancers ו-service mesh (Envoy מנסה שוב על 5xx אם הגדרת לו). Kafka consumers קוראים הודעות שוב אחרי rebalance, Lambda רצה שוב אחרי שגיאה, ו-SQS מוסר מחדש אחרי ה-visibility timeout. אם לא תכננת לכפילויות, כבר יש לך אותן.</p>
<blockquote>💡 מהשטח: at-least-once delivery ביחד עם עיבוד אידמפוטנטי נותנים <strong>effectively-once</strong>. ככה עובדת כל מערכת תשלומים, ledger או messaging רצינית, כי exactly-once delivery אמיתי על פני רשת לא קיים. הסיפור המלא נמצא <a href="#/lesson/staff-exactly-once">בשיעור על exactly-once</a>.</blockquote>
<p>אז איך מגינים על POST, שמטבעו לא אידמפוטנטי?</p>`
      }
    },
    {
      h: { en: "Idempotency keys: the Stripe pattern, end to end", he: "Idempotency keys: התבנית של Stripe, מקצה לקצה" },
      body: {
        en: `<p>We give the operation a name. The <strong>client</strong> generates a unique key (UUIDv4/v7) for each <em>logical</em> operation, "pay for this cart", and sends the same key on every retry: <code>Idempotency-Key: 7b3f...</code>. The server records the key together with the outcome. When it sees the key again, it returns the stored response and doesn't execute anything.</p>
<p>The server needs a table for that. Look at the primary key, and at the two columns that aren't obvious: <code>request_hash</code> and <code>locked_until</code>.</p>
<pre>CREATE TABLE idempotency_keys (
  account_id    bigint      NOT NULL,
  idem_key      text        NOT NULL,
  request_hash  text        NOT NULL,          -- sha256 of method+path+body
  status        text        NOT NULL,          -- 'in_progress' | 'completed'
  response_code int,
  response_body jsonb,
  locked_until  timestamptz,                   -- crash recovery for in_progress
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, idem_key)           -- scope keys per tenant!
);
CREATE INDEX ON idempotency_keys (created_at); -- for TTL cleanup (e.g. 24h)</pre>
<p>The primary key does most of the work: the database itself refuses a second row for the same account and key, so two requests can't both think that they came first. The hash catches a client that reuses a key for a different request. <code>locked_until</code> is for the day a worker dies in the middle.</p>
<p>With the table in place, this is what the server does for every request:</p>
<ol>
<li>Try to claim the key: <code>INSERT ... (status='in_progress', locked_until=now()+30s) ON CONFLICT DO NOTHING RETURNING *</code>.</li>
<li>If a row was inserted, the key is yours. Do the work, and in the <em>same DB transaction</em> as the business write update the row to <code>completed</code> with the response. Return it.</li>
<li>If there was a conflict, read the existing row and decide:
  <ul><li><code>request_hash</code> differs → <strong>422</strong> "key reused with a different body". This is a client bug.</li>
  <li><code>completed</code> → replay the stored code and body, with the header <code>Idempotent-Replayed: true</code>.</li>
  <li><code>in_progress</code> and the lock has not expired → <strong>409 Conflict</strong> "request in flight, retry later". This is a concurrent duplicate, for example a double-click.</li>
  <li><code>in_progress</code> and the lock has expired → the previous worker crashed. Take over with <code>UPDATE ... WHERE locked_until &lt; now()</code>.</li></ul></li>
</ol>
<p>One hop is still open. If the work calls an external system such as a card network, pass the key <em>downstream</em> too (Stripe, Adyen and PayPal all accept one). Your idempotency is only as strong as the weakest hop.</p>
<blockquote>⚠️ Production tip: think before you store a failure. A <strong>4xx</strong> validation error is deterministic, so storing it is fine. A <strong>5xx</strong> or a timeout is usually not final: roll back and release the key, so that a retry can really retry. (Stripe's API v1 chose differently and replays a saved 500 too, so read your provider's rules.) Stripe keeps v1 keys for at least 24h. Pick a TTL longer than your clients' maximum retry window.</blockquote>
<p>This works for any operation, but it costs a table, an extra write and a cleanup job. Sometimes you can avoid all three.</p>`,
        he: `<p>נותנים לפעולה שם. ה-<strong>client</strong> מייצר key ייחודי (UUIDv4/v7) לכל פעולה <em>לוגית</em>, למשל "לשלם על העגלה הזאת", ושולח את אותו key בכל retry: <code>Idempotency-Key: 7b3f...</code>. השרת שומר את ה-key יחד עם התוצאה. כשהוא רואה את ה-key שוב, הוא מחזיר את התשובה השמורה ולא מריץ כלום.</p>
<p>בשביל זה השרת צריך טבלה. הסתכל על ה-primary key ועל שתי עמודות שהתפקיד שלהן פחות ברור: <code>request_hash</code> ו-<code>locked_until</code>.</p>
<pre>CREATE TABLE idempotency_keys (
  account_id    bigint      NOT NULL,
  idem_key      text        NOT NULL,
  request_hash  text        NOT NULL,          -- sha256 of method+path+body
  status        text        NOT NULL,          -- 'in_progress' | 'completed'
  response_code int,
  response_body jsonb,
  locked_until  timestamptz,                   -- crash recovery for in_progress
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, idem_key)           -- scope keys per tenant!
);
CREATE INDEX ON idempotency_keys (created_at); -- for TTL cleanup (e.g. 24h)</pre>
<p>רוב העבודה נעשית ב-primary key: ה-database עצמו מסרב לשורה שנייה עם אותו חשבון ואותו key, ולכן שתי בקשות לא יכולות לחשוב שתיהן שהן הראשונות. ה-hash תופס client שמשתמש ב-key ישן לבקשה אחרת. העמודה <code>locked_until</code> נועדה ליום שבו worker מת באמצע.</p>
<p>כשיש טבלה, זה מה שהשרת עושה בכל בקשה:</p>
<ol>
<li>מנסה לתפוס את ה-key: <code>INSERT ... (status='in_progress', locked_until=now()+30s) ON CONFLICT DO NOTHING RETURNING *</code>.</li>
<li>אם נכנסה שורה, ה-key שלך. מבצעים את העבודה, ו<em>באותה טרנזקציה</em> של הכתיבה העסקית מעדכנים את השורה ל-<code>completed</code> עם התשובה. מחזירים אותה.</li>
<li>אם היה conflict, קוראים את השורה הקיימת ומחליטים:
  <ul><li><code>request_hash</code> שונה ← <strong>422</strong> "ה-key כבר שימש עם body אחר". זה באג אצל ה-client.</li>
  <li><code>completed</code> ← מחזירים את הקוד וה-body השמורים, עם ה-header <code>Idempotent-Replayed: true</code>.</li>
  <li><code>in_progress</code> וה-lock עוד בתוקף ← <strong>409 Conflict</strong> "הבקשה בטיפול, נסה שוב". זאת כפילות במקביל, למשל double-click.</li>
  <li><code>in_progress</code> וה-lock פג ← ה-worker הקודם קרס. משתלטים עם <code>UPDATE ... WHERE locked_until &lt; now()</code>.</li></ul></li>
</ol>
<p>נשאר hop אחד פתוח. אם העבודה קוראת למערכת חיצונית, כמו רשת כרטיסי אשראי, העבר את ה-key גם <em>הלאה</em> (כך עובדים מול Stripe, Adyen וגם PayPal). האידמפוטנטיות שלך חזקה רק כמו ה-hop החלש ביותר.</p>
<blockquote>⚠️ טיפ לפרודקשן: חשוב לפני שאתה שומר כישלון. שגיאת ולידציה מסוג <strong>4xx</strong> היא דטרמיניסטית, ולכן מותר לשמור אותה. לעומת זאת <strong>5xx</strong> או timeout הם בדרך כלל לא סופיים: עושים rollback ומשחררים את ה-key, כדי ש-retry באמת ינסה שוב. (ב-API v1 של Stripe בחרו אחרת, ומחזירים שוב גם 500 שנשמר, אז קרא את הכללים של הספק שלך.) ב-Stripe שומרים keys של v1 לפחות 24 שעות. בחר TTL ארוך יותר מחלון ה-retry המקסימלי של ה-clients שלך.</blockquote>
<p>זה עובד לכל פעולה, אבל זה עולה בטבלה, בכתיבה נוספת וב-job ניקוי. לפעמים אפשר לוותר על שלושתם.</p>`
      }
    },
    {
      h: { en: "Natural idempotency: design it in instead of bolting it on", he: "אידמפוטנטיות טבעית: לתכנן אותה מראש במקום להדביק אחר כך" },
      body: {
        en: `<p>The cheapest idempotency has no key table at all. The operation itself is shaped so that repeating it changes nothing.</p>
<ul>
<li><strong>Set, don't increment.</strong> <code>UPDATE accounts SET balance = 70</code> is idempotent, and <code>balance = balance - 30</code> is not. When you do need a counter, record each <em>event</em> with a unique id and derive the sum from the events.</li>
<li><strong>Upsert with a business key.</strong> <code>INSERT INTO orders (order_ref, ...) VALUES ('web-2026-11-13-8812', ...) ON CONFLICT (order_ref) DO NOTHING</code>. Let the client choose the id (a UUID also works), so that a retry hits the same row.</li>
<li><strong>Conditional writes (optimistic concurrency).</strong> "Write only if nothing changed since I read." In HTTP you send <code>If-Match: "v7"</code> and get <code>412 Precondition Failed</code> if it changed. In SQL it's <code>UPDATE ... SET status='SHIPPED', version=8 WHERE id=81 AND version=7</code>. DynamoDB has <code>ConditionExpression</code>, and S3 has <code>If-None-Match: *</code> for create-only.</li>
<li><strong>State machines.</strong> A transition is idempotent if you check the current state first: "mark PAID" on an order that is already PAID does nothing and returns 200.</li>
<li><strong>Deterministic ids for side effects.</strong> If the id of an email is <code>hash(user_id, "welcome")</code>, the mail queue can drop the second one. Kafka does something similar inside the broker: a producer with <code>enable.idempotence=true</code> is deduplicated by producer, partition and sequence number.</li>
</ul>
<p>When none of these fits a message consumer, the common solution is an "inbox": a table of event ids that were already handled. Look at what sits between <code>BEGIN</code> and <code>COMMIT</code>:</p>
<pre>-- consumer-side dedupe ("inbox"): side effect + dedupe in ONE transaction
BEGIN;
INSERT INTO processed_events (consumer, event_id) VALUES ('billing', '6f1c...')
  ON CONFLICT DO NOTHING;           -- 0 rows inserted =&gt; duplicate =&gt; ROLLBACK &amp; ack
UPDATE invoices SET status='PAID' WHERE id = 'inv-9';
COMMIT;                             -- then ack the message</pre>
<p>The dedupe row and the business change are in one transaction, so either both exist or neither does. If the consumer crashes after the <code>COMMIT</code> but before the ack, the message arrives again, the insert returns 0 rows, and we just ack.</p>
<blockquote>💡 Real world: anyone who receives webhooks (from Stripe, GitHub or Twilio) must assume duplicates. Stripe, for example, retries for up to 3 days, and on GitHub a person or a script can redeliver an event. Store the provider's event id (<code>evt_1N...</code>) with a unique constraint, and return 200 quickly on repeats.</blockquote>
<p>The server is now safe against retries. That doesn't mean that the client may retry however it likes.</p>`,
        he: `<p>האידמפוטנטיות הכי זולה היא בלי טבלת keys בכלל. הפעולה עצמה בנויה כך שחזרה עליה לא משנה כלום.</p>
<ul>
<li><strong>לקבוע ערך, לא להוסיף.</strong> <code>UPDATE accounts SET balance = 70</code> הוא אידמפוטנטי, ו-<code>balance = balance - 30</code> לא. כשבאמת צריך מונה, רושמים כל <em>event</em> עם id ייחודי וגוזרים את הסכום מה-events.</li>
<li><strong>Upsert עם business key.</strong> <code>INSERT INTO orders (order_ref, ...) VALUES ('web-2026-11-13-8812', ...) ON CONFLICT (order_ref) DO NOTHING</code>. תן ל-client לבחור את ה-id (גם UUID מתאים), כדי ש-retry יפגע באותה שורה.</li>
<li><strong>Conditional writes (optimistic concurrency).</strong> "כתוב רק אם שום דבר לא השתנה מאז שקראתי". ב-HTTP שולחים <code>If-Match: "v7"</code> ומקבלים <code>412 Precondition Failed</code> אם היה שינוי. ב-SQL זה <code>UPDATE ... SET status='SHIPPED', version=8 WHERE id=81 AND version=7</code>. ב-DynamoDB יש <code>ConditionExpression</code>, וב-S3 יש <code>If-None-Match: *</code> ליצירה בלבד.</li>
<li><strong>State machines.</strong> מעבר בין מצבים הוא אידמפוטנטי אם בודקים קודם את המצב הנוכחי: "סמן PAID" על הזמנה שכבר במצב PAID לא עושה כלום ומחזיר 200.</li>
<li><strong>IDs דטרמיניסטיים ל-side effects.</strong> אם המזהה של מייל הוא <code>hash(user_id, "welcome")</code>, תור המיילים יכול לזרוק את השני. Kafka עושה משהו דומה בתוך ה-broker: producer עם <code>enable.idempotence=true</code> עובר dedupe לפי producer, partition ומספר סידורי.</li>
</ul>
<p>כשאף אחת מהצורות האלה לא מתאימה ל-consumer של הודעות, הפתרון המקובל הוא "inbox": טבלה של מזהי events שכבר טופלו. הסתכל מה יושב בין <code>BEGIN</code> ל-<code>COMMIT</code>:</p>
<pre>-- consumer-side dedupe ("inbox"): side effect + dedupe in ONE transaction
BEGIN;
INSERT INTO processed_events (consumer, event_id) VALUES ('billing', '6f1c...')
  ON CONFLICT DO NOTHING;           -- 0 rows inserted =&gt; duplicate =&gt; ROLLBACK &amp; ack
UPDATE invoices SET status='PAID' WHERE id = 'inv-9';
COMMIT;                             -- then ack the message</pre>
<p>שורת ה-dedupe והשינוי העסקי נמצאים בטרנזקציה אחת, ולכן או ששניהם קיימים או שאף אחד מהם לא. אם ה-consumer קורס אחרי ה-<code>COMMIT</code> ולפני ה-ack, ההודעה מגיעה שוב, ה-insert מחזיר 0 שורות, ואנחנו רק עושים ack.</p>
<blockquote>💡 מהשטח: כל מי שמקבל webhooks (מ-Stripe, מ-GitHub או מ-Twilio) חייב להניח שיהיו כפילויות. Stripe, למשל, מנסים שוב עד 3 ימים, וב-GitHub אדם או script יכולים לשלוח event מחדש. שמור את ה-event id של הספק (<code>evt_1N...</code>) עם unique constraint, והחזר 200 מהר על חזרות.</blockquote>
<p>השרת כבר מוגן מפני retries. זה לא אומר שה-client יכול לנסות שוב איך שבא לו.</p>`
      }
    },
    {
      h: { en: "Retrying politely: backoff, jitter, budgets", he: "לנסות שוב בנימוס: backoff, jitter ו-budgets" },
      body: {
        en: `<p>Idempotency makes retries <em>safe</em>, and backoff makes them <em>polite</em>. If every client retries immediately, a one-second blip turns into a DDoS that you launched against yourself. This is called a retry storm, and four rules prevent it:</p>
<ul>
<li><strong>Retry only transient errors:</strong> timeouts, connection reset, 429, 502/503/504. Never retry 400/401/403/404/422, because the answer won't change.</li>
<li><strong>Use exponential backoff with full jitter:</strong> <code>sleep = random(0, min(cap, base × 2^attempt))</code>. The random part spreads the clients, so that they don't all come back at the same moment.</li>
<li><strong>Set limits:</strong> cap the attempts (3–5) and the total time (a deadline), and honor <code>Retry-After</code>.</li>
<li><strong>Retry in one layer only.</strong> With 3 retries at each of 4 layers, the bottom service gets 4^4 = 256 calls for one click. A retry budget helps too: in Envoy or Finagle, retries may be at most 10–20% of the requests.</li>
</ul>
<p>Here are those rules in one client function. Find the line where the key is created:</p>
<pre>import random, time, uuid, requests

def create_payment(body, max_attempts=5, base=0.2, cap=5.0):
    key = str(uuid.uuid4())                  # ONE key for all attempts of this logical op
    for attempt in range(max_attempts):
        try:
            r = requests.post("https://api.example.com/v1/payments", json=body,
                              headers={"Idempotency-Key": key}, timeout=(1, 5))
            if r.status_code &lt; 500 and r.status_code not in (409, 429):
                return r                     # success or permanent error
            retry_after = float(r.headers.get("Retry-After", 0))
        except (requests.ConnectionError, requests.Timeout):
            retry_after = 0
        sleep = max(retry_after, random.uniform(0, min(cap, base * 2 ** attempt)))
        time.sleep(sleep)
    raise RuntimeError("gave up; safe to retry later with key " + key)</pre>
<p>The key is created <em>before</em> the loop, so all five attempts carry the same one. A 409 (our "in flight" answer) and a 429 are retried, like 5xx, and any other status is returned to the caller. The wait is random and grows with each attempt, unless the server asked for more. When everything fails, the exception includes the key, so that somebody can safely continue later.</p>
<blockquote>⚠️ Production tip: the most common idempotency bug is generating the key <em>inside</em> the retry loop. A new key per attempt is no protection at all. The second is generating it on the server. The key must be born where the user's intent is born: in the client, or in the message id of the upstream system.</blockquote>
<p>We have all the parts. What does each kind of operation in a real system need?</p>`,
        he: `<p>אידמפוטנטיות הופכת retries ל<em>בטוחים</em>, ו-backoff הופך אותם ל<em>מנומסים</em>. אם כל ה-clients מנסים שוב מיד, תקלה של שנייה אחת הופכת ל-DDoS שהפעלת על עצמך. לזה קוראים retry storm, וארבעה כללים מונעים אותו:</p>
<ul>
<li><strong>לנסות שוב רק בשגיאות זמניות:</strong> timeouts, connection reset, 429, 502/503/504. אף פעם לא ב-400/401/403/404/422, כי התשובה לא תשתנה.</li>
<li><strong>Exponential backoff עם full jitter:</strong> <code>sleep = random(0, min(cap, base × 2^attempt))</code>. החלק האקראי מפזר את ה-clients, כדי שלא יחזרו כולם באותו רגע.</li>
<li><strong>להציב גבולות:</strong> להגביל את מספר הניסיונות (3–5) ואת הזמן הכולל (deadline), ולכבד <code>Retry-After</code>.</li>
<li><strong>לעשות retry בשכבה אחת בלבד.</strong> עם 3 retries בכל אחת מ-4 שכבות, השירות התחתון מקבל 4^4 = 256 קריאות על לחיצה אחת. גם retry budget עוזר: ב-Envoy או ב-Finagle מגבילים את ה-retries ל-10–20% מהבקשות לכל היותר.</li>
</ul>
<p>הנה הכללים האלה בפונקציה אחת של client. מצא את השורה שבה נוצר ה-key:</p>
<pre>import random, time, uuid, requests

def create_payment(body, max_attempts=5, base=0.2, cap=5.0):
    key = str(uuid.uuid4())                  # ONE key for all attempts of this logical op
    for attempt in range(max_attempts):
        try:
            r = requests.post("https://api.example.com/v1/payments", json=body,
                              headers={"Idempotency-Key": key}, timeout=(1, 5))
            if r.status_code &lt; 500 and r.status_code not in (409, 429):
                return r                     # success or permanent error
            retry_after = float(r.headers.get("Retry-After", 0))
        except (requests.ConnectionError, requests.Timeout):
            retry_after = 0
        sleep = max(retry_after, random.uniform(0, min(cap, base * 2 ** attempt)))
        time.sleep(sleep)
    raise RuntimeError("gave up; safe to retry later with key " + key)</pre>
<p>ה-key נוצר <em>לפני</em> הלולאה, ולכן כל חמשת הניסיונות נושאים אותו key. על 409 (התשובה "בטיפול" שלנו) ועל 429 מנסים שוב, כמו על 5xx, וכל סטטוס אחר חוזר לקורא. ההמתנה אקראית וגדלה מניסיון לניסיון, אלא אם השרת ביקש יותר. כשהכול נכשל, ה-exception כולל את ה-key, כדי שאפשר יהיה להמשיך בבטחה אחר כך.</p>
<blockquote>⚠️ טיפ לפרודקשן: באג האידמפוטנטיות הכי נפוץ הוא לייצר את ה-key <em>בתוך</em> לולאת ה-retry. key חדש בכל ניסיון הוא אפס הגנה. הבאג השני הוא לייצר אותו בשרת. ה-key חייב להיוולד במקום שבו נולדת כוונת המשתמש: ב-client, או ב-message id של מערכת ה-upstream.</blockquote>
<p>יש לנו את כל החלקים. מה צריך כל סוג של פעולה במערכת אמיתית?</p>`
      }
    },
    {
      h: { en: "Which technique for which operation: payments, emails, jobs", he: "איזו טכניקה לאיזו פעולה: תשלומים, מיילים, jobs" },
      body: {
        en: `<p>Start from the damage. Ask what happens if this runs twice, and then pick the cheapest technique that prevents it. Here are six operations you'll meet, from a duplicate that costs money to one that changes nothing:</p>
<table>
<tr><th>Operation</th><th>Duplicate hurts how?</th><th>Idempotency technique</th></tr>
<tr><td>Charge a card</td><td>Double charge, chargebacks, angry users</td><td>Client Idempotency-Key + pass key to PSP + unique (order_id) on payments</td></tr>
<tr><td>Send welcome email</td><td>Annoying, spam complaints</td><td>Deterministic message id <code>welcome:{user_id}</code> + unique constraint in <code>sent_emails</code></td></tr>
<tr><td>Kafka consumer updates balance</td><td>Wrong money</td><td>Inbox table keyed by event id in the same transaction</td></tr>
<tr><td>Nightly report job</td><td>Two files, double cost</td><td>Job key <code>report:2026-11-13</code> + lock/lease; output path is deterministic (overwrite)</td></tr>
<tr><td>Provision a VM</td><td>Orphan VMs and cost</td><td>Client token (AWS <code>ClientToken</code> on RunInstances) + tag-based reconciliation</td></tr>
<tr><td>Terraform / k8s apply</td><td>—</td><td>Declarative desired state is idempotent by design: apply twice, nothing changes</td></tr>
</table>
<p>Three of the rows use the same idea in different clothes: a deterministic name (<code>welcome:{user_id}</code>, <code>report:2026-11-13</code>, an event id) with a uniqueness rule behind it. The last row is different. Terraform and Kubernetes need no key, because you don't tell them what to do, only what should exist.</p>
<blockquote>💡 Real world: this is the deepest lesson of Kubernetes and Terraform: <strong>declarative + reconcile loops are idempotent by construction</strong>. When you design a control plane, prefer "make it so" (desired state) over "do this" (imperative commands).</blockquote>
<p>And the customer who paid twice? The fix is the first row. The app creates a key when the user taps "Pay" and sends it with every attempt, the server claims it with a unique constraint, the same key continues to the payment provider, and a unique <code>order_id</code> on the payments table is the last line of defense. The second request still arrives, and gets the first answer back.</p>
<p>Remember it as "same key, same effect, same answer". From here, continue to <a href="#/lesson/pr-queue-kinds">the kinds of queues</a>, where duplicates are part of the contract, or to <a href="#/lesson/pr-third-party-deps">depending on third-party providers</a>, where a timeout leaves a charge in an unknown state.</p>`,
        he: `<p>מתחילים מהנזק. שאל מה קורה אם זה רץ פעמיים, ואז בחר את הטכניקה הזולה ביותר שמונעת את זה. הנה שש פעולות שתפגוש, מכפילות שעולה כסף ועד כפילות שלא משנה כלום:</p>
<table>
<tr><th>פעולה</th><th>מה כפילות עושה?</th><th>טכניקת אידמפוטנטיות</th></tr>
<tr><td>חיוב כרטיס</td><td>חיוב כפול, chargebacks, משתמשים כועסים</td><td>Idempotency-Key מה-client + העברת ה-key ל-PSP + unique (order_id) בטבלת payments</td></tr>
<tr><td>מייל ברוכים הבאים</td><td>מעצבן, תלונות spam</td><td>message id דטרמיניסטי <code>welcome:{user_id}</code> + unique constraint ב-<code>sent_emails</code></td></tr>
<tr><td>Kafka consumer מעדכן יתרה</td><td>כסף שגוי</td><td>טבלת inbox לפי event id באותה טרנזקציה</td></tr>
<tr><td>Job דוח לילי</td><td>שני קבצים, עלות כפולה</td><td>Job key <code>report:2026-11-13</code> + lock/lease; נתיב פלט דטרמיניסטי (overwrite)</td></tr>
<tr><td>הקמת VM</td><td>VMs יתומים ועלות</td><td>Client token (ב-AWS: <code>ClientToken</code> ב-RunInstances) + reconciliation לפי tags</td></tr>
<tr><td>Terraform / k8s apply</td><td>—</td><td>Desired state דקלרטיבי אידמפוטנטי מעצם הגדרתו: apply פעמיים, שום דבר לא משתנה</td></tr>
</table>
<p>שלוש מהשורות משתמשות באותו רעיון בלבוש אחר: שם דטרמיניסטי (<code>welcome:{user_id}</code>, <code>report:2026-11-13</code>, או event id) שמאחוריו יש כלל של ייחודיות. השורה האחרונה שונה. Terraform ו-Kubernetes לא צריכים key, כי אתה לא אומר להם מה לעשות, רק מה צריך להיות קיים.</p>
<blockquote>💡 מהשטח: זה השיעור הכי עמוק של Kubernetes ו-Terraform: <strong>מערכת דקלרטיבית עם reconcile loops היא אידמפוטנטית מעצם המבנה שלה</strong>. כשאתה מתכנן control plane, העדף "תדאג שזה יהיה ככה" (desired state) על פני "תעשה את זה" (פקודות אימפרטיביות).</blockquote>
<p>ומה עם הלקוח ששילם פעמיים? התיקון הוא השורה הראשונה. האפליקציה יוצרת key ברגע שהמשתמש לוחץ "שלם" ושולחת אותו בכל ניסיון, השרת תופס אותו עם unique constraint, אותו key ממשיך לספק התשלומים, ו-<code>order_id</code> ייחודי בטבלת התשלומים הוא קו ההגנה האחרון. הבקשה השנייה עדיין מגיעה. היא פשוט מקבלת בחזרה את התשובה הראשונה.</p>
<p>זכור את זה כ"אותו key, אותה השפעה, אותה תשובה". מכאן אפשר להמשיך אל <a href="#/lesson/pr-queue-kinds">סוגי התורים</a>, ששם כפילויות הן חלק מהחוזה, או אל <a href="#/lesson/pr-third-party-deps">תלות בספקים חיצוניים</a>, ששם timeout משאיר חיוב במצב לא ידוע.</p>`
      }
    }
  ],
  diagram: `client ──POST /payments  Idempotency-Key: K──▶ API
                                              │
                    INSERT key K (in_progress) ON CONFLICT?
                         │ new                      │ exists
                         ▼                          ▼
              charge PSP (pass K) ─▶ save    completed? ─▶ replay stored 201
              UPDATE K = completed+resp     in_progress? ─▶ 409 retry later
                         │                  body differs? ─▶ 422
                         ▼
                  201 {payment_id}   ✖ response lost ─▶ client retries with SAME K`,
  handsOn: [
    { cmd: `curl -X POST https://api.stripe.com/v1/payment_intents -u sk_test_xxx: -H "Idempotency-Key: 3f0c6e5a-2d7b-4f7e-9a51-1b2c3d4e5f60" -d amount=2000 -d currency=usd`,
      what: { en: "Run it twice with the same key against Stripe's test mode: the second response is identical (same id) and carries the header Idempotent-Replayed: true.", he: "הרץ פעמיים עם אותו key מול ה-test mode של Stripe: התשובה השנייה זהה (אותו id) ומגיעה עם header Idempotent-Replayed: true." } },
    { cmd: `psql -c "INSERT INTO idempotency_keys(account_id,idem_key,request_hash,status) VALUES (1,'k1','h','in_progress') ON CONFLICT DO NOTHING RETURNING idem_key;"`,
      what: { en: "Run twice: first returns the row (you own it), second returns 0 rows (duplicate). That one line is the heart of the pattern.", he: "הרץ פעמיים: הראשונה מחזירה את השורה (היא שלך), השנייה מחזירה 0 שורות (כפילות). השורה הזאת היא לב התבנית." } },
    { cmd: `redis-cli SET idem:acct1:k1 in_progress NX EX 86400`,
      what: { en: "Redis variant: SET NX returns OK only for the first caller, (nil) for duplicates; EX gives a 24h TTL. Good for dedupe, but not transactional with your DB write.", he: "גרסת Redis: SET NX מחזיר OK רק לקורא הראשון, ו-(nil) לכפילויות; EX נותן TTL של 24 שעות. טוב ל-dedupe, אבל לא טרנזקציוני יחד עם הכתיבה ל-DB." } },
    { cmd: `curl -i -X PUT https://httpbin.org/put -H 'If-Match: "v7"' -d '{"status":"SHIPPED"}'`,
      what: { en: "Shape of a conditional write: real APIs (S3, GCS, Kubernetes resourceVersion, Azure Blob) return 412 if the ETag changed — optimistic concurrency.", he: "הצורה של conditional write: APIs אמיתיים (S3, GCS, resourceVersion של Kubernetes, Azure Blob) מחזירים 412 אם ה-ETag השתנה — optimistic concurrency." } }
  ],
  mnemonic: { en: "\"Same key, same effect, same answer\" — and the key is born with the intent, not with the attempt.", he: "\"אותו key, אותה השפעה, אותה תשובה\" — וה-key נולד עם הכוונה, לא עם הניסיון." },
  pitfalls: [
    { en: "New idempotency key per retry attempt — generated inside the loop or by a middleware. Zero protection; the duplicates look like distinct requests.", he: "Idempotency key חדש בכל ניסיון — שנוצר בתוך הלולאה או ע\"י middleware. אפס הגנה; הכפילויות נראות כמו בקשות שונות." },
    { en: "Checking the dedupe table and doing the side effect in separate transactions (check-then-act race): two concurrent duplicates both see 'not found' and both charge. Use a unique constraint / INSERT ... ON CONFLICT as the lock.", he: "בדיקה בטבלת ה-dedupe וביצוע ה-side effect בטרנזקציות נפרדות (race של check-then-act): שתי כפילויות במקביל רואות 'לא נמצא' ושתיהן מחייבות. השתמש ב-unique constraint / INSERT ... ON CONFLICT בתור ה-lock." },
    { en: "Caching a 500 or timeout as the final answer for the key — the client can never succeed again with that key.", he: "לשמור 500 או timeout כתשובה הסופית של ה-key — ה-client לא יוכל להצליח עם ה-key הזה לעולם." },
    { en: "Global (unscoped) keys: tenant A's key collides with tenant B's, and A gets B's stored response — a data leak. Scope keys by account.", he: "Keys גלובליים (לא מוגבלים ל-tenant): ה-key של לקוח A מתנגש בשל לקוח B, ו-A מקבל את התשובה השמורה של B — דליפת מידע. מגבילים keys לפי חשבון." }
  ],
  interview: [
    { q: { en: "Design the idempotency layer for a payments API.", he: "תכנן את שכבת האידמפוטנטיות ל-API של תשלומים." },
      a: { en: "Client sends Idempotency-Key per logical payment. Table keyed by (account_id, key) with request hash, status, stored response, lock expiry, 24h TTL. INSERT ON CONFLICT to claim; on conflict replay completed, 409 in-progress, 422 on body mismatch, take over expired locks. Business write + key completion in one transaction. Pass the key to the PSP. Don't persist 5xx as final. Plus a unique constraint on order_id as defense in depth, and reconciliation against the PSP's settlement file nightly.", he: "ה-client שולח Idempotency-Key לכל תשלום לוגי. טבלה לפי (account_id, key) עם hash של הבקשה, סטטוס, תשובה שמורה, תוקף lock ו-TTL של 24 שעות. INSERT ON CONFLICT כדי לתפוס; ב-conflict — replay אם completed, 409 אם in-progress, 422 אם ה-body שונה, השתלטות על locks שפגו. הכתיבה העסקית וסגירת ה-key בטרנזקציה אחת. מעבירים את ה-key ל-PSP. לא שומרים 5xx כסופי. בנוסף unique constraint על order_id כהגנה נוספת, ו-reconciliation לילי מול קובץ ה-settlement של ה-PSP." } },
    { q: { en: "Is DELETE idempotent if the second call returns 404?", he: "האם DELETE אידמפוטנטי אם הקריאה השנייה מחזירה 404?" },
      a: { en: "Yes. Idempotency is about server state, not the response code. After one or many DELETEs, the resource is gone. Many APIs return 204 for both to make client logic simpler.", he: "כן. אידמפוטנטיות מתייחסת ל-state בשרת, לא לקוד התשובה. אחרי DELETE אחד או הרבה — המשאב לא קיים. הרבה APIs מחזירים 204 בשני המקרים כדי לפשט את הלוגיקה אצל ה-client." } },
    { q: { en: "Your Kafka consumer sends emails. How do you avoid duplicates after rebalances?", he: "ה-Kafka consumer שלך שולח מיילים. איך נמנעים מכפילויות אחרי rebalance?" },
      a: { en: "Accept at-least-once. Derive a deterministic email id from the event id; record it with a unique constraint before/with sending (outbox to the mail provider) and pass it as the provider's idempotency key/message-id. Commit offsets after processing. Duplicates then become no-ops.", he: "מקבלים at-least-once. גוזרים email id דטרמיניסטי מה-event id; רושמים אותו עם unique constraint לפני/יחד עם השליחה (outbox לספק המייל) ומעבירים אותו כ-idempotency key/message-id לספק. עושים commit ל-offsets אחרי העיבוד. ככה כפילויות הופכות ל-no-ops." } }
  ],
  quiz: [
    { q: { en: "Which HTTP methods are idempotent by specification?", he: "אילו HTTP methods אידמפוטנטיים לפי ה-spec?" },
      options: [ { en: "POST and PATCH", he: "POST ו-PATCH" }, { en: "GET, PUT, DELETE (and HEAD/OPTIONS)", he: "GET, PUT, DELETE (ו-HEAD/OPTIONS)" }, { en: "Only GET", he: "רק GET" }, { en: "All of them", he: "כולם" } ],
      answer: 1, explain: { en: "GET/HEAD/OPTIONS are safe and idempotent; PUT and DELETE change state but are idempotent; POST and PATCH are not guaranteed.", he: "GET/HEAD/OPTIONS בטוחים ואידמפוטנטיים; PUT ו-DELETE משנים state אבל אידמפוטנטיים; POST ו-PATCH לא מובטחים." } },
    { q: { en: "Where should an idempotency key be generated?", he: "איפה צריך לייצר idempotency key?" },
      options: [ { en: "By the server on each request", he: "בשרת בכל בקשה" }, { en: "Inside the client's retry loop, per attempt", he: "בתוך לולאת ה-retry של ה-client, לכל ניסיון" }, { en: "By the client once per logical operation, reused for every retry", he: "ב-client פעם אחת לכל פעולה לוגית, ומשומש בכל retry" }, { en: "By the load balancer", he: "ב-load balancer" } ],
      answer: 2, explain: { en: "The key represents the user's intent; it must stay the same across retries or the server can't recognize duplicates.", he: "ה-key מייצג את כוונת המשתמש; הוא חייב להישאר זהה בין retries, אחרת השרת לא יזהה כפילויות." } },
    { q: { en: "Two identical requests with the same key arrive 5 ms apart while the first is still processing. Best response to the second?", he: "שתי בקשות זהות עם אותו key מגיעות בהפרש 5ms בזמן שהראשונה עוד בעיבוד. מה התשובה הטובה לשנייה?" },
      options: [ { en: "Process it too", he: "לעבד גם אותה" }, { en: "409 Conflict — in flight, retry later", he: "409 Conflict — בטיפול, נסה שוב אחר כך" }, { en: "200 with empty body", he: "200 עם body ריק" }, { en: "500", he: "500" } ],
      answer: 1, explain: { en: "The key row is in_progress with a valid lock; telling the client to retry later avoids double execution and gives it the real result shortly.", he: "שורת ה-key במצב in_progress עם lock בתוקף; להגיד ל-client לנסות שוב מונע ביצוע כפול ונותן לו את התוצאה האמיתית בקרוב." } },
    { q: { en: "Which update is naturally idempotent?", he: "איזה עדכון אידמפוטנטי באופן טבעי?" },
      options: [ { en: "UPDATE stock SET qty = qty - 1", he: "UPDATE stock SET qty = qty - 1" }, { en: "INSERT INTO log VALUES (...) without a key", he: "INSERT INTO log VALUES (...) בלי key" }, { en: "UPDATE orders SET status='PAID' WHERE id=81", he: "UPDATE orders SET status='PAID' WHERE id=81" }, { en: "Sending an SMS", he: "שליחת SMS" } ],
      answer: 2, explain: { en: "Setting an absolute value lands in the same state no matter how many times it runs; decrementing and appending accumulate.", he: "קביעת ערך מוחלט מגיעה לאותו state לא משנה כמה פעמים רצה; הורדה ו-append מצטברים." } }
  ],
  related: ["staff-exactly-once", "arch-resilience", "arch-event-driven", "pr-queue-kinds", "pr-third-party-deps", "pr-integration-styles"]
});

INFRA.lessons.push({
  id: "pr-integration-styles",
  track: "principal",
  order: 21,
  icon: "🔌",
  level: 3,
  minutes: 16,
  title: { en: "Connecting Systems: Integration Styles, Contracts & Versioning", he: "חיבור בין מערכות: סגנונות אינטגרציה, חוזים וגרסאות" },
  tldr: {
    en: "Every link between two systems is a choice of coupling: in time (sync vs async), in data (shared DB vs contract) and in change (who can deploy without asking whom) — pick it on purpose and write the contract down.",
    he: "כל קישור בין שתי מערכות הוא בחירה של צימוד: בזמן (sync מול async), בנתונים (DB משותף מול חוזה) ובשינוי (מי יכול לעשות deploy בלי לשאול את מי) — בוחרים בכוונה ורושמים את החוזה."
  },
  intro: {
    en: `<p>The orders team needs three things by the end of the quarter: check stock while the user waits, tell billing that an order was placed, and give the BI team fresh data for a report. In the planning meeting somebody says "let's just read their tables", somebody else says "Kafka", and a third person asks why not a simple REST call for everything.</p>
<p>All three can work, and each one ties the two systems together in a different way. That tie is called <strong>coupling</strong>, and it's what you'll pay for later: when the other side is down, when it changes a column, when it wants to deploy on its own. In this lesson we go over the ways to connect systems, from direct calls through webhooks to shared data, see what each one costs, and finish with a table that lets you answer that meeting in a few minutes.</p>`,
    he: `<p>צוות ההזמנות צריך שלושה דברים עד סוף הרבעון: לבדוק מלאי בזמן שהמשתמש מחכה, להודיע ל-billing שנוצרה הזמנה, ולתת לצוות ה-BI נתונים טריים לדוח. בישיבת התכנון מישהו אומר "בואו פשוט נקרא מהטבלאות שלהם", מישהו אחר אומר "Kafka", ואדם שלישי שואל למה לא קריאת REST פשוטה לכל דבר.</p>
<p>שלוש ההצעות יכולות לעבוד, וכל אחת קושרת את שתי המערכות בצורה אחרת. לקשר הזה קוראים <strong>צימוד</strong> (coupling), ועליו תשלם אחר כך: כשהצד השני למטה, כשהוא משנה עמודה, כשהוא רוצה לעשות deploy לבד. בשיעור הזה נעבור על הדרכים לחבר מערכות, מקריאות ישירות דרך webhooks ועד נתונים משותפים, נראה כמה כל אחת עולה, ונסיים בטבלה שמאפשרת לך לענות לישיבה הזאת בכמה דקות.</p>`
  },
  analogy: {
    en: "A phone call (REST/gRPC) needs both people available right now. A letter (queue) waits in the mailbox until you read it. A newsletter subscription (pub/sub, webhooks) arrives without you asking. Checking the mailbox every 5 minutes is polling. Letting your neighbor walk into your kitchen and take what they need is a shared database — convenient until you rearrange the kitchen and they can't find anything. A translator at the border who converts the old country's forms into yours is an anti-corruption layer.",
    he: "שיחת טלפון (REST/gRPC) דורשת ששני הצדדים יהיו זמינים עכשיו. מכתב (תור) מחכה בתיבה עד שתקרא. מנוי לניוזלטר (pub/sub, webhooks) מגיע בלי שתבקש. לבדוק את תיבת הדואר כל 5 דקות זה polling. לתת לשכן להיכנס למטבח ולקחת מה שהוא צריך זה DB משותף — נוח עד שמסדרים מחדש את המטבח והוא לא מוצא כלום. מתורגמן בגבול שממיר את הטפסים של המדינה הישנה לשלך זה anti-corruption layer."
  },
  sections: [
    {
      h: { en: "Ask and wait: REST vs gRPC vs GraphQL", he: "לשאול ולחכות: REST מול gRPC מול GraphQL" },
      body: {
        en: `<p>Start with the stock check. The user is waiting, so we need an answer now, and that means a synchronous call: send a request, wait for the response. There are three common ways to do it. Read the table by its first row, "Best for", and then look at the last one, because that's where each choice hurts:</p>
<table>
<tr><th></th><th>REST (JSON over HTTP)</th><th>gRPC (Protobuf over HTTP/2)</th><th>GraphQL</th></tr>
<tr><td>Best for</td><td>Public APIs, CRUD, broad compatibility</td><td>Internal service-to-service, low latency, streaming</td><td>UI clients aggregating many entities</td></tr>
<tr><td>Contract</td><td>OpenAPI (optional, often drifts)</td><td><code>.proto</code> (mandatory, codegen)</td><td>Schema SDL (mandatory, introspectable)</td></tr>
<tr><td>Payload</td><td>Text JSON, verbose</td><td>Binary, 3–10× smaller, faster parse</td><td>JSON, exactly the fields asked</td></tr>
<tr><td>Streaming</td><td>No (use SSE/WebSockets)</td><td>Client, server and bidi streams</td><td>Subscriptions (via WS)</td></tr>
<tr><td>Caching</td><td>Native HTTP caching / CDN</td><td>Hard</td><td>Hard (single POST endpoint)</td></tr>
<tr><td>Browser</td><td>Native</td><td>Needs gRPC-Web proxy</td><td>Native</td></tr>
<tr><td>Pitfalls</td><td>Over/under-fetching, chatty</td><td>Opaque on the wire, LB needs L7 (HTTP/2 multiplexing)</td><td>N+1 resolvers, expensive queries → need depth/cost limits</td></tr>
</table>
<p>REST is the one that everybody can call. gRPC is fast and has a strict contract, but you can't read it on the wire, and it needs a load balancer that understands HTTP/2. GraphQL lets a screen ask for exactly what it needs, and in return you have to protect yourself from expensive queries.</p>
<p>What they share matters more than the differences. A synchronous call couples you <strong>in time</strong>: if the other side is down or slow, so are you. Availability multiplies, so a request that synchronously touches 5 services at 99.9% each is at most 99.5% available. Latency adds up too (or equals the slowest call, if you make them in parallel).</p>
<p>So use sync for <em>queries</em>, when the user waits for the answer. Use async for <em>commands</em> whose effect can happen a little later.</p>
<blockquote>💡 Real world: a common combination is REST/JSON at the edge (public API, partners), gRPC between internal services, GraphQL or a BFF for the web and mobile UI, and events for everything that "should happen after".</blockquote>
<p>But what if you're the one waiting for news from the other side, and you don't know when it will come?</p>`,
        he: `<p>נתחיל מבדיקת המלאי. המשתמש מחכה, ולכן צריך תשובה עכשיו, וזה אומר קריאה סינכרונית: שולחים בקשה ומחכים לתשובה. יש לזה שלוש דרכים נפוצות. קרא בטבלה קודם את השורה הראשונה, "הכי טוב ל", ואז את האחרונה, כי שם רואים איפה כל בחירה כואבת:</p>
<table>
<tr><th></th><th>REST (JSON על HTTP)</th><th>gRPC (Protobuf על HTTP/2)</th><th>GraphQL</th></tr>
<tr><td>הכי טוב ל</td><td>APIs ציבוריים, CRUD, תאימות רחבה</td><td>service-to-service פנימי, latency נמוך, streaming</td><td>UI שמרכז הרבה ישויות</td></tr>
<tr><td>חוזה</td><td>OpenAPI (אופציונלי, לרוב מתיישן)</td><td><code>.proto</code> (חובה, codegen)</td><td>Schema SDL (חובה, introspectable)</td></tr>
<tr><td>Payload</td><td>JSON טקסטואלי, מנופח</td><td>בינארי, קטן פי 3–10, parse מהיר</td><td>JSON, בדיוק השדות שביקשו</td></tr>
<tr><td>Streaming</td><td>לא (משתמשים ב-SSE/WebSockets)</td><td>streams של client, server ו-bidi</td><td>Subscriptions (על WS)</td></tr>
<tr><td>Caching</td><td>HTTP caching / CDN מובנה</td><td>קשה</td><td>קשה (endpoint POST יחיד)</td></tr>
<tr><td>דפדפן</td><td>מובנה</td><td>צריך proxy של gRPC-Web</td><td>מובנה</td></tr>
<tr><td>מלכודות</td><td>Over/under-fetching, הרבה קריאות</td><td>לא קריא על הרשת, LB חייב L7 (multiplexing של HTTP/2)</td><td>N+1 ב-resolvers, queries יקרות ← צריך מגבלות depth/cost</td></tr>
</table>
<p>REST היא זאת שכולם יודעים לקרוא לה. gRPC מהיר ויש לו חוזה קשיח, אבל אי אפשר לקרוא אותו על הרשת, והוא צריך load balancer שמבין HTTP/2. GraphQL מאפשר למסך לבקש בדיוק מה שהוא צריך, ובתמורה אתה צריך להתגונן מפני queries יקרות.</p>
<p>מה שמשותף לשלושתן חשוב יותר מההבדלים. קריאה סינכרונית מצמידה אותך <strong>בזמן</strong>: אם הצד השני למטה או איטי, גם אתה. הזמינות מוכפלת, ולכן בקשה שנוגעת באופן סינכרוני ב-5 שירותים של 99.9% כל אחד זמינה לכל היותר ב-99.5% מהזמן. גם ה-latency מצטבר (או שווה לקריאה האיטית ביותר, אם קוראים במקביל).</p>
<p>לכן השתמש ב-sync בשביל <em>queries</em>, כשהמשתמש מחכה לתשובה. השתמש ב-async בשביל <em>commands</em> שההשפעה שלהם יכולה לקרות קצת אחר כך.</p>
<blockquote>💡 מהשטח: שילוב נפוץ הוא REST/JSON בקצה (API ציבורי, שותפים), gRPC בין שירותים פנימיים, GraphQL או BFF ל-UI של web ומובייל, ו-events לכל מה ש"צריך לקרות אחרי".</blockquote>
<p>ומה אם אתה זה שמחכה לחדשות מהצד השני, ואתה לא יודע מתי הן יגיעו?</p>`
      }
    },
    {
      h: { en: "Waiting for news: polling, long polling, webhooks", he: "לחכות לחדשות: polling, long polling ו-webhooks" },
      body: {
        en: `<p>You sent a payment to a provider, and it will finish in a second or in an hour. There are three ways to find out, and they differ in who starts the conversation:</p>
<ul>
<li><strong>Polling:</strong> you ask again and again, for example <code>GET /jobs/42</code> every 5 s. It's simple and firewall-friendly, but 99% of the calls return "nothing new", and on average you hear about a change half an interval late. Make it cheap with <code>ETag</code>/<code>If-None-Match</code>, which returns <code>304</code>, and use <code>?since=cursor</code> for change feeds.</li>
<li><strong>Long polling:</strong> you ask once, and the server holds the request open (for example 30 s) until there is data. It's close to real time over plain HTTP. SQS does it with <code>WaitTimeSeconds=20</code> and Consul with blocking queries. The Kubernetes <code>watch</code> is a close relative: one long request over which changes keep streaming.</li>
<li><strong>Webhooks:</strong> the provider calls <em>your</em> URL when something happens (Stripe sends <code>payment_intent.succeeded</code>, GitHub sends <code>push</code>). It's fast and efficient, but now you run a public endpoint that must be secure, fast and idempotent.</li>
</ul>
<p>Anyone on the internet can POST to that URL. That's why the provider signs each event with a secret that only the two of you know, and you check the signature. In this function look at two details: what exactly is signed, and how the comparison is done.</p>
<pre># verify an HMAC-SHA256 signature over "timestamp.body"
import hmac, hashlib, time
def verify(secret: bytes, body: bytes, header_sig: str, ts: int) -&gt; bool:
    if abs(time.time() - ts) &gt; 300:                 # reject replays older than 5 min
        return False
    signed = str(ts).encode() + b"." + body
    expected = "sha256=" + hmac.new(secret, signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header_sig) # constant-time compare</pre>
<p>The timestamp is part of what was signed, so an attacker can't take an old event and send it again with a new time. <code>compare_digest</code> takes the same time whether the first character is wrong or the last one, so response time gives nothing away.</p>
<p>The signature is only the first item on the checklist of a good receiver:</p>
<ol>
<li>Verify the signature on the <strong>raw</strong> body bytes, because JSON that was parsed and serialized again breaks it. Add a timestamp tolerance against replay.</li>
<li>Persist the event, dedupe on the provider's event id, and return <strong>2xx within ~1–3 s</strong>. Do the real processing asynchronously, from a queue.</li>
<li>Assume duplicates and out-of-order delivery. If order matters, fetch the latest state from the provider's API.</li>
<li>Run a reconciliation poll, for example "list events since" once an hour. Webhooks <em>will</em> be missed during your outages.</li>
</ol>
<blockquote>⚠️ Production tip: if <em>you</em> are the one sending webhooks, sign them, give each event an id, retry with exponential backoff for ~24–72 h, offer a "resend" button and a delivery log, and disable endpoints that fail for days. Stripe retries for up to three days. GitHub doesn't redeliver failed deliveries automatically and leaves it to you, which is one more reason for the reconciliation poll.</blockquote>
<p>So far two systems were talking. The suggestion in the meeting was to skip the talking and go straight to the data.</p>`,
        he: `<p>שלחת תשלום לספק, והוא יסתיים בעוד שנייה או בעוד שעה. יש שלוש דרכים לגלות את זה, וההבדל ביניהן הוא מי פותח בשיחה:</p>
<ul>
<li><strong>Polling:</strong> אתה שואל שוב ושוב, למשל <code>GET /jobs/42</code> כל 5 שניות. זה פשוט וידידותי ל-firewalls, אבל 99% מהקריאות מחזירות "אין חדש", ובממוצע אתה שומע על שינוי באיחור של חצי אינטרוול. אפשר להוזיל את זה עם <code>ETag</code> ועם <code>If-None-Match</code>, שמחזירים <code>304</code>, ולהשתמש ב-<code>?since=cursor</code> ל-change feeds.</li>
<li><strong>Long polling:</strong> אתה שואל פעם אחת, והשרת מחזיק את הבקשה פתוחה (למשל 30 שניות) עד שיש מידע. זה כמעט real-time על HTTP רגיל. ככה עובדים SQS עם <code>WaitTimeSeconds=20</code> ו-Consul עם blocking queries. ה-<code>watch</code> של Kubernetes הוא קרוב משפחה: בקשה ארוכה אחת שהשינויים ממשיכים לזרום עליה.</li>
<li><strong>Webhooks:</strong> הספק קורא ל-URL <em>שלך</em> כשמשהו קורה (Stripe שולחים <code>payment_intent.succeeded</code>, ומ-GitHub מגיע <code>push</code>). זה מהיר ויעיל, אבל עכשיו אתה מריץ endpoint ציבורי שחייב להיות מאובטח, מהיר ואידמפוטנטי.</li>
</ul>
<p>כל אחד באינטרנט יכול לשלוח POST ל-URL הזה. לכן הספק חותם על כל event עם secret שרק שניכם מכירים, ואתה בודק את החתימה. בפונקציה הזאת הסתכל על שני פרטים: על מה בדיוק חותמים, ואיך עושים את ההשוואה.</p>
<pre># verify an HMAC-SHA256 signature over "timestamp.body"
import hmac, hashlib, time
def verify(secret: bytes, body: bytes, header_sig: str, ts: int) -&gt; bool:
    if abs(time.time() - ts) &gt; 300:                 # reject replays older than 5 min
        return False
    signed = str(ts).encode() + b"." + body
    expected = "sha256=" + hmac.new(secret, signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header_sig) # constant-time compare</pre>
<p>ה-timestamp הוא חלק ממה שנחתם, ולכן תוקף לא יכול לקחת event ישן ולשלוח אותו שוב עם זמן חדש. הפונקציה <code>compare_digest</code> לוקחת אותו זמן כשהתו הראשון שגוי וכשהאחרון שגוי, ולכן זמן התגובה לא מגלה כלום.</p>
<p>החתימה היא רק הסעיף הראשון בצ'קליסט של מקבל webhooks טוב:</p>
<ol>
<li>לאמת את החתימה על ה-body ה<strong>גולמי</strong>, כי JSON שעבר parse ואז serialize מחדש שובר אותה. להוסיף סבילות timestamp נגד replay.</li>
<li>לשמור את ה-event, לעשות dedupe לפי ה-event id של הספק, ולהחזיר <strong>2xx תוך 1–3 שניות</strong> בערך. את העיבוד האמיתי עושים async, מתוך תור.</li>
<li>להניח שיהיו כפילויות ושהסדר לא יישמר. אם הסדר חשוב, מושכים את ה-state העדכני מה-API של הספק.</li>
<li>להריץ reconciliation poll, למשל "list events since" פעם בשעה. webhooks <em>יתפספסו</em> בזמן התקלות שלך.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: אם <em>אתה</em> זה ששולח webhooks, חתום עליהם, תן id לכל event, נסה שוב עם exponential backoff במשך 24–72 שעות בערך, הצע כפתור "שלח שוב" ו-delivery log, ונטרל endpoints שנכשלים כמה ימים. ב-Stripe מנסים שוב עד שלושה ימים. ב-GitHub לא שולחים מחדש באופן אוטומטי מסירות שנכשלו ומשאירים את זה לך, וזאת עוד סיבה ל-reconciliation poll.</blockquote>
<p>עד כאן שתי מערכות דיברו ביניהן. ההצעה בישיבה הייתה לוותר על הדיבורים וללכת ישר לנתונים.</p>`
      }
    },
    {
      h: { en: "\"Let's just read their tables\": shared DB, CDC, files", he: "\"בואו פשוט נקרא מהטבלאות שלהם\": DB משותף, CDC וקבצים" },
      body: {
        en: `<p>A <strong>shared database</strong>, where service B reads the tables of service A, is the fastest integration to build and the most expensive to own. From that day the schema of A is the API of B, and nobody agreed to it. A renames a column, and B breaks in production. A can no longer change indexes, partitioning or the DB engine freely, and heavy queries and locks from B slow A down.</p>
<p>The rule that prevents this is <em>one owner per table</em>. Everyone else goes through an API, through events, or through a read replica or view that was explicitly published as a contract.</p>
<p>But the BI team does need the data, and it needs all of it. That's what <strong>Change Data Capture (CDC)</strong> is for. A database already writes every change to its own log (the WAL in Postgres, the binlog in MySQL), and CDC streams that log to a bus without touching the application code. Debezium, for example, reads the logical replication of Postgres and emits one Kafka event for each row that changed. Look at which tables this connector reads:</p>
<pre># Debezium Postgres connector (Kafka Connect), trimmed
{ "name": "orders-cdc",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "database.hostname": "orders-db", "database.dbname": "orders",
    "plugin.name": "pgoutput", "slot.name": "debezium_orders",
    "table.include.list": "public.orders,public.outbox",
    "topic.prefix": "orders" } }</pre>
<p>It follows <code>public.orders</code> and <code>public.outbox</code>, through a replication slot named <code>debezium_orders</code>, and the topics get the prefix <code>orders</code>. This is a great way to feed search indexes, caches and data warehouses, or to move off a monolith gradually.</p>
<blockquote>⚠️ Production tip: raw CDC events expose your internal schema just like a shared DB does. For consumers outside your team, prefer CDC of an <strong>outbox</strong> table, to which you write events that you designed and versioned. CDC of raw tables is fine for your own derived stores.</blockquote>
<p>There is one more way, old and very much alive: <strong>file or batch transfer</strong> (SFTP, S3 "drop zones", a nightly CSV or Parquet). Banks, insurers, governments and many partners still work this way. It's reliable if you do four things. Write to a temporary name and rename at the end (or add a <code>_SUCCESS</code> marker), so nobody reads half a file. Attach a manifest with row counts and checksums. Make the load idempotent by file name. And alert on "the file did not arrive by 06:00", because a missing file makes no noise.</p>
<p>All of these, from REST to a CSV, share one danger: one day the format has to change.</p>`,
        he: `<p><strong>DB משותף</strong>, שבו שירות B קורא את הטבלאות של שירות A, הוא האינטגרציה הכי מהירה לבנות והכי יקרה להחזיק. מאותו יום ה-schema של A הוא ה-API של B, ואף אחד לא הסכים לזה. A משנה שם של עמודה, ו-B נשבר בפרודקשן. A כבר לא יכול לשנות בחופשיות אינדקסים, partitioning או מנוע DB, ו-queries כבדות ו-locks של B מאטים את A.</p>
<p>הכלל שמונע את זה הוא <em>בעלים אחד לכל טבלה</em>. כל השאר עוברים דרך API, דרך events, או דרך read replica או view שפורסמו במפורש כחוזה.</p>
<p>אבל צוות ה-BI באמת צריך את הנתונים, ואת כולם. בשביל זה יש <strong>Change Data Capture (CDC)</strong>. ה-database ממילא כותב כל שינוי ללוג שלו (WAL ב-Postgres, ו-binlog ב-MySQL), ו-CDC מזרים את הלוג הזה ל-bus בלי לגעת בקוד האפליקציה. Debezium, למשל, קורא את ה-logical replication של Postgres ומוציא event ל-Kafka על כל שורה שהשתנתה. הסתכל אילו טבלאות ה-connector הזה קורא:</p>
<pre># Debezium Postgres connector (Kafka Connect), trimmed
{ "name": "orders-cdc",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "database.hostname": "orders-db", "database.dbname": "orders",
    "plugin.name": "pgoutput", "slot.name": "debezium_orders",
    "table.include.list": "public.orders,public.outbox",
    "topic.prefix": "orders" } }</pre>
<p>הוא עוקב אחרי <code>public.orders</code> ואחרי <code>public.outbox</code>, דרך replication slot בשם <code>debezium_orders</code>, וה-topics מקבלים את הקידומת <code>orders</code>. זאת דרך מצוינת להזין search indexes, caches ו-data warehouses, או לצאת מ-monolith בהדרגה.</p>
<blockquote>⚠️ טיפ לפרודקשן: events גולמיים של CDC חושפים את ה-schema הפנימי שלך בדיוק כמו DB משותף. לצרכנים מחוץ לצוות עדיף CDC של טבלת <strong>outbox</strong>, שאליה אתה כותב events שתכננת ונתת להם גרסה. CDC על טבלאות גולמיות מתאים ל-stores נגזרים שלך.</blockquote>
<p>יש עוד דרך אחת, ישנה וחיה מאוד: <strong>העברת קבצים או batch</strong> (SFTP, "drop zones" ב-S3, קובץ CSV או Parquet לילי). בנקים, חברות ביטוח, ממשלות והרבה שותפים עדיין עובדים ככה. זה אמין אם עושים ארבעה דברים. כותבים לשם זמני ומשנים את השם בסוף (או מוסיפים סמן <code>_SUCCESS</code>), כדי שאף אחד לא יקרא חצי קובץ. מצרפים manifest עם ספירת שורות ו-checksums. עושים את הטעינה אידמפוטנטית לפי שם הקובץ. ומתריעים על "הקובץ לא הגיע עד 06:00", כי קובץ חסר לא עושה רעש.</p>
<p>לכל הדרכים האלה, מ-REST ועד CSV, יש סכנה משותפת: יום אחד הפורמט חייב להשתנות.</p>`
      }
    },
    {
      h: { en: "Contracts and versioning: change without breaking anyone", he: "חוזים וגרסאות: לשנות בלי לשבור אף אחד" },
      body: {
        en: `<p>An integration is a <strong>contract</strong>, even if nobody wrote it down, so write it down: OpenAPI, <code>.proto</code>, GraphQL SDL, or Avro/JSON Schema for events. Write it before the code (contract-first), generate the clients from it, and let CI guard it. For HTTP there are consumer-driven contract tests with Pact, for protobuf there is <code>buf breaking</code>, and for events the schema registry checks compatibility.</p>
<p>A <strong>safe</strong> change only adds: an optional field, an endpoint, a wider range of accepted input, or an enum value <em>if the clients tolerate values they don't know</em>. A <strong>breaking</strong> change takes away or changes meaning: removing or renaming a field, changing a type, a default or an error code, making an optional field required, tightening validation. The other half of the deal belongs to the clients. They must be "tolerant readers" and ignore fields they don't recognize.</p>
<p>Sometimes you have to break anyway. Then you need two versions side by side, and there are four usual ways to mark them:</p>
<table>
<tr><th>Versioning style</th><th>Example</th><th>Notes</th></tr>
<tr><td>URL path</td><td><code>/v2/orders</code></td><td>Most visible, easy routing &amp; caching; most common for public APIs</td></tr>
<tr><td>Header / media type</td><td><code>Accept: application/vnd.acme.v2+json</code></td><td>Clean URLs, harder to test in a browser</td></tr>
<tr><td>Date-based</td><td><code>Stripe-Version: 2024-06-20</code></td><td>Account pinned to a version; server transforms responses — gold standard for public APIs</td></tr>
<tr><td>Protobuf</td><td>package <code>orders.v1</code></td><td>Never reuse field numbers; <code>reserved 4;</code> for removed fields</td></tr>
</table>
<p>For most APIs the first row is enough. The third is the most comfortable for customers and the most work for you.</p>
<p>A new version is only half the work, because the old one has to leave. The order is always the same, expand → migrate → contract: ship the new field next to the old one, move the consumers, and only then remove. In practice the removal, <strong>deprecation</strong>, is a process. Announce it, add the <code>Deprecation</code> and <code>Sunset</code> headers, measure who still calls the old version (metrics per client!) and contact them. Before you turn it off, do a brown-out: fail 1% of the calls for an hour, and see who wakes up.</p>
<blockquote>💡 Real world: Google's API guide (AIP) and Stripe's versioning are the best public references. Internally, remember that you can't avoid breaking consumers you don't know about, so every client must identify itself, with a service name header or an mTLS identity.</blockquote>
<p>We have calls, events, files and contracts. What stands between them, and how do we choose?</p>`,
        he: `<p>אינטגרציה היא <strong>חוזה</strong>, גם אם אף אחד לא כתב אותו, אז כתוב אותו: OpenAPI, קובץ <code>.proto</code>, GraphQL SDL, או Avro/JSON Schema בשביל events. כותבים אותו לפני הקוד (contract-first), מייצרים ממנו את ה-clients, ונותנים ל-CI לשמור עליו. ל-HTTP יש consumer-driven contract tests עם Pact, ל-protobuf יש <code>buf breaking</code>, ול-events בודק ה-schema registry את התאימות.</p>
<p>שינוי <strong>בטוח</strong> רק מוסיף: שדה אופציונלי, endpoint, טווח קלט רחב יותר, או ערך ב-enum <em>אם ה-clients סובלניים לערכים שהם לא מכירים</em>. שינוי <strong>שובר</strong> מוריד משהו או משנה משמעות: להסיר שדה או לשנות את שמו, לשנות טיפוס, default או קוד שגיאה, להפוך שדה אופציונלי לחובה, להחמיר ולידציה. החצי השני של העסקה שייך ל-clients. הם חייבים להיות "tolerant readers", כלומר להתעלם משדות שהם לא מזהים.</p>
<p>לפעמים אין ברירה ושוברים. אז צריך שתי גרסאות זו לצד זו, ויש ארבע דרכים מקובלות לסמן אותן:</p>
<table>
<tr><th>סגנון גרסאות</th><th>דוגמה</th><th>הערות</th></tr>
<tr><td>בנתיב ה-URL</td><td><code>/v2/orders</code></td><td>הכי גלוי, routing ו-caching קלים; הכי נפוץ ב-APIs ציבוריים</td></tr>
<tr><td>Header / media type</td><td><code>Accept: application/vnd.acme.v2+json</code></td><td>URLs נקיים, קשה יותר לבדוק בדפדפן</td></tr>
<tr><td>לפי תאריך</td><td><code>Stripe-Version: 2024-06-20</code></td><td>החשבון מקובע לגרסה; השרת ממיר תשובות — ה-gold standard ל-APIs ציבוריים</td></tr>
<tr><td>Protobuf</td><td>package <code>orders.v1</code></td><td>אף פעם לא ממחזרים מספרי שדות; <code>reserved 4;</code> לשדות שהוסרו</td></tr>
</table>
<p>לרוב ה-APIs השורה הראשונה מספיקה. השלישית היא הנוחה ביותר ללקוחות, והכי הרבה עבודה בשבילך.</p>
<p>גרסה חדשה היא רק חצי מהעבודה, כי הישנה צריכה לצאת. הסדר תמיד זהה, expand ← migrate ← contract: משחררים את השדה החדש לצד הישן, מעבירים את הצרכנים, ורק אז מסירים. בפועל ההסרה, <strong>deprecation</strong>, היא תהליך. מכריזים, מוסיפים את ה-headers <code>Deprecation</code> ו-<code>Sunset</code>, מודדים מי עוד קורא לגרסה הישנה (metrics לפי client!) ופונים אליו. לפני שמכבים עושים brown-out: מכשילים 1% מהקריאות למשך שעה, ורואים מי מתעורר.</p>
<blockquote>💡 מהשטח: מדריך ה-API של Google (AIP) וה-versioning של Stripe הם המקורות הציבוריים הכי טובים. בתוך הארגון, זכור שאי אפשר להימנע משבירה של צרכנים שאתה לא מכיר, ולכן כל client חייב להזדהות, עם header של שם השירות או עם זהות mTLS.</blockquote>
<p>יש לנו קריאות, events, קבצים וחוזים. מה עומד ביניהם, ואיך בוחרים?</p>`
      }
    },
    {
      h: { en: "Who stands in the middle, and how to choose", he: "מי עומד באמצע, ואיך בוחרים" },
      body: {
        en: `<p>Between two systems there is often a third component, and its whole job is to keep them apart. You'll meet three kinds:</p>
<ul>
<li>An <strong>API gateway</strong> is one front door for auth, rate limits, routing, TLS and request ids. It has <a href="#/lesson/arch-api-gateway">a lesson of its own</a>.</li>
<li>A <strong>BFF (Backend for Frontend)</strong> is a thin service for each client type (web, iOS, partner). It collects internal calls and shapes the response for that screen, so a phone on a 3G link doesn't make 12 calls. The frontend team owns it.</li>
<li>An <strong>anti-corruption layer (ACL)</strong> translates between your clean model and the model of a legacy system or a vendor (SOAP, mainframe COBOL copybooks, SAP IDocs). Strange concepts such as <code>CUST_STAT_CD='Q'</code> stay inside it and never reach your domain. When the vendor is replaced, one place changes.</li>
</ul>
<p>Now we can choose. Find your need in the left column, and check in the right one what you're tying yourself to:</p>
<table>
<tr><th>Need</th><th>Pick</th><th>Coupling</th></tr>
<tr><td>User waits for an answer, &lt;300 ms</td><td>Sync REST/gRPC (+cache)</td><td>Time + contract</td></tr>
<tr><td>"Do this eventually", must not be lost</td><td>Queue (command)</td><td>Contract only</td></tr>
<tr><td>"This happened", many interested parties</td><td>Pub/sub event (+outbox)</td><td>Event schema only</td></tr>
<tr><td>External SaaS tells you about changes</td><td>Webhooks + reconciliation poll</td><td>Provider's schema</td></tr>
<tr><td>Keep a copy of another team's data fresh</td><td>CDC / outbox events</td><td>Event schema</td></tr>
<tr><td>Partner bank, millions of rows nightly</td><td>File transfer with manifest</td><td>File format + schedule</td></tr>
<tr><td>Legacy system you can't change</td><td>ACL in front of it</td><td>Isolated in the ACL</td></tr>
</table>
<p>Take this table to the meeting. The stock check is the first row, a sync call with a cache. Telling billing about an order is the second row or the third: a queue if billing must do something, an event if others will want to know too. Fresh data for BI is the fifth row, CDC or outbox events.</p>
<blockquote>💡 Real world: a principal doesn't ask "REST or Kafka?" but "what happens to <em>my</em> system when <em>theirs</em> is down for an hour, slow for a day, or changes its schema next quarter?". The answer picks the integration style for you.</blockquote>
<p>What to remember is one question with three parts: are we coupled in time, in data or in change? Next, read about <a href="#/lesson/pr-queue-kinds">the kinds of queues</a>, if your answer was async, and about <a href="#/lesson/pr-idempotency">idempotency</a>, because webhooks, queues and files all deliver twice sooner or later.</p>`,
        he: `<p>בין שתי מערכות יש לעתים קרובות רכיב שלישי, וכל התפקיד שלו הוא לשמור על הפרדה ביניהן. תפגוש שלושה סוגים:</p>
<ul>
<li><strong>API gateway</strong> הוא דלת כניסה אחת ל-auth, rate limits, routing, TLS ו-request ids. יש לו <a href="#/lesson/arch-api-gateway">שיעור משלו</a>.</li>
<li><strong>BFF (Backend for Frontend)</strong> הוא שירות דק לכל סוג client (web, iOS, שותף). הוא מרכז קריאות פנימיות ומעצב את התשובה למסך הספציפי, כך שטלפון על חיבור 3G לא עושה 12 קריאות. צוות ה-frontend הוא הבעלים שלו.</li>
<li><strong>Anti-corruption layer (ACL)</strong> מתרגם בין המודל הנקי שלך למודל של מערכת legacy או של ספק (SOAP, COBOL copybooks ב-mainframe, IDocs של SAP). מושגים מוזרים כמו <code>CUST_STAT_CD='Q'</code> נשארים בתוכו ולא מגיעים לדומיין שלך. כשמחליפים ספק, משתנה מקום אחד.</li>
</ul>
<p>עכשיו אפשר לבחור. מצא את הצורך שלך בעמודה הראשונה, ובדוק באחרונה למה אתה קושר את עצמך:</p>
<table>
<tr><th>צורך</th><th>בחירה</th><th>צימוד</th></tr>
<tr><td>משתמש מחכה לתשובה, &lt;300 ms</td><td>Sync REST/gRPC (+cache)</td><td>זמן + חוזה</td></tr>
<tr><td>"תעשה את זה בסוף", אסור שילך לאיבוד</td><td>תור (command)</td><td>חוזה בלבד</td></tr>
<tr><td>"זה קרה", הרבה גורמים מתעניינים</td><td>Pub/sub event (+outbox)</td><td>Event schema בלבד</td></tr>
<tr><td>SaaS חיצוני מודיע על שינויים</td><td>Webhooks + reconciliation poll</td><td>ה-schema של הספק</td></tr>
<tr><td>להחזיק עותק טרי של נתונים של צוות אחר</td><td>CDC / outbox events</td><td>Event schema</td></tr>
<tr><td>בנק שותף, מיליוני שורות בלילה</td><td>העברת קבצים עם manifest</td><td>פורמט קובץ + לוח זמנים</td></tr>
<tr><td>מערכת legacy שאי אפשר לשנות</td><td>ACL לפניה</td><td>מבודד בתוך ה-ACL</td></tr>
</table>
<p>קח את הטבלה הזאת לישיבה. בדיקת המלאי היא השורה הראשונה, קריאת sync עם cache. ההודעה ל-billing על הזמנה היא השורה השנייה או השלישית: תור אם billing חייב לעשות משהו, event אם גם אחרים ירצו לדעת. נתונים טריים ל-BI הם השורה החמישית, CDC או outbox events.</p>
<blockquote>💡 מהשטח: מהנדס principal לא שואל "REST או Kafka?" אלא "מה קורה למערכת <em>שלי</em> כשהמערכת <em>שלהם</em> למטה לשעה, איטית ליום, או משנה schema ברבעון הבא?". התשובה בוחרת בשבילך את סגנון האינטגרציה.</blockquote>
<p>מה שצריך לזכור הוא שאלה אחת עם שלושה חלקים: אנחנו מצומדים בזמן, בנתונים או בשינוי? מכאן המשך אל <a href="#/lesson/pr-queue-kinds">סוגי התורים</a>, אם התשובה שלך הייתה async, ואל <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>, כי webhooks, תורים וקבצים כולם מגיעים פעמיים במוקדם או במאוחר.</p>`
      }
    }
  ],
  diagram: `              ┌──────── sync (REST/gRPC) ────────▶ Inventory API     coupled in TIME
  Orders ─────┼──────── command queue ───────────▶ Billing worker    coupled to CONTRACT
  service     ├──────── outbox ─▶ Kafka topic ───▶ Search, Email, BI decoupled (events)
              └──────── NEVER: SELECT * FROM billing.invoices ✖     coupled to SCHEMA
  Stripe ──webhook (HMAC)──▶ /hooks/stripe ─▶ queue ─▶ processor   (+ hourly reconcile poll)
  Legacy ERP ◀── ACL (translate CUST_STAT_CD) ◀── Orders           legacy stays outside
  Bank ──SFTP nightly csv + manifest──▶ loader (idempotent by filename)`,
  handsOn: [
    { cmd: "grpcurl -plaintext localhost:50051 list",
      what: { en: "Explore a gRPC server via reflection: list its services, then call a method with grpcurl -d '{...}' host service/Method.", he: "חקירת שרת gRPC דרך reflection: רשימת ה-services, ואז קריאה לשיטה עם grpcurl -d." } },
    { cmd: "curl -s -o /dev/null -D - https://api.github.com/repos/torvalds/linux | grep -i etag",
      what: { en: "Cheap polling: grab the ETag, then send it back with -H 'If-None-Match: \"...\"' and you get 304 Not Modified (on GitHub, an authenticated request that gets a 304 doesn't count against your rate limit).", he: "Polling זול: לוקחים את ה-ETag, שולחים אותו חזרה עם If-None-Match ומקבלים 304 Not Modified (ב-GitHub, בקשה עם Authorization שמקבלת 304 לא נספרת ב-rate limit)." } },
    { cmd: "stripe listen --forward-to localhost:8080/hooks/stripe",
      what: { en: "Develop a webhook receiver locally with real signed events; in another terminal run 'stripe trigger payment_intent.succeeded', then resend the same event to test your dedupe.", he: "פיתוח מקבל webhooks מקומית עם events חתומים אמיתיים; בטרמינל אחר מריצים stripe trigger, ואז שולחים שוב את אותו event כדי לבדוק dedupe." } },
    { cmd: "buf breaking --against '.git#branch=main'",
      what: { en: "Fail CI when a .proto change breaks wire/source compatibility (removed field, changed type, reused number).", he: "להכשיל את ה-CI כשהשינוי ב-.proto שובר תאימות (שדה שהוסר, טיפוס שהשתנה, מספר שמוחזר)." } }
  ],
  mnemonic: { en: "\"Coupled in TIME, DATA or CHANGE?\" — sync couples time, shared DB couples data, missing contracts couple change.", he: "\"צימוד בזמן, בנתונים או בשינוי?\" — sync מצמיד זמן, DB משותף מצמיד נתונים, היעדר חוזים מצמיד שינוי." },
  pitfalls: [
    { en: "Integrating through another team's database 'just for this report' — six months later five services depend on its schema and it can never change.", he: "להתממשק דרך ה-DB של צוות אחר 'רק בשביל הדוח הזה' — חצי שנה אחר כך חמישה שירותים תלויים ב-schema שלו והוא לא יכול להשתנות לעולם." },
    { en: "Webhook handlers that do the slow work inline: the provider times out at 10–30 s, sends the event again, and you process the same event three times in parallel.", he: "Webhook handlers שעושים את העבודה האיטית inline: הספק מגיע ל-timeout אחרי 10–30 שניות, שולח את ה-event שוב, ואתה מעבד את אותו event שלוש פעמים במקביל." },
    { en: "Adding a new enum value and calling it 'non-breaking' — strict clients with exhaustive switches crash on the unknown value.", he: "להוסיף ערך חדש ל-enum ולקרוא לזה 'לא שובר' — clients קשוחים עם switch מלא קורסים על הערך הלא מוכר." },
    { en: "Long synchronous call chains (A→B→C→D→E): latency adds up, availability multiplies down, and one slow leaf stalls everything.", he: "שרשראות קריאות סינכרוניות ארוכות (A←B←C←D←E): ה-latency מצטבר, הזמינות מוכפלת כלפי מטה, ועלה איטי אחד תוקע הכול." }
  ],
  interview: [
    { q: { en: "When would you choose gRPC over REST, and what infrastructure changes does it require?", he: "מתי תבחר gRPC על פני REST, ואילו שינויי תשתית זה דורש?" },
      a: { en: "Internal, high-QPS, latency-sensitive service-to-service calls, polyglot codegen, streaming. Needs L7 load balancing that understands HTTP/2 (long-lived connections defeat L4 LBs — one pod gets all traffic), gRPC health checks, a proto registry with breaking-change checks, gRPC-Web or a REST transcoding gateway for browsers, and tooling like grpcurl for debugging.", he: "קריאות פנימיות service-to-service עם QPS גבוה ורגישות ל-latency, codegen לכמה שפות, streaming. דורש load balancing ב-L7 שמבין HTTP/2 (חיבורים ארוכים שוברים LB ב-L4 — pod אחד מקבל את כל התעבורה), health checks של gRPC, proto registry עם בדיקות breaking-change, gRPC-Web או gateway שמתרגם ל-REST לדפדפנים, וכלים כמו grpcurl לדיבאג." } },
    { q: { en: "A team wants to read your service's tables directly for analytics. What do you offer instead?", he: "צוות רוצה לקרוא ישירות את הטבלאות של השירות שלך לאנליטיקה. מה תציע במקום?" },
      a: { en: "A published data contract: CDC (Debezium) or outbox events into Kafka/the warehouse, or a versioned read-only view on a replica. They get fresh data, I keep the freedom to change my schema, and their heavy queries never touch my primary.", he: "חוזה נתונים מפורסם: CDC (Debezium) או outbox events ל-Kafka/ל-warehouse, או view קריאה-בלבד עם גרסה על replica. הם מקבלים נתונים טריים, אני שומר על החופש לשנות את ה-schema, וה-queries הכבדות שלהם לא נוגעות ב-primary שלי." } },
    { q: { en: "How do you remove a field from a public API used by hundreds of customers?", he: "איך מסירים שדה מ-API ציבורי שמשמש מאות לקוחות?" },
      a: { en: "Expand-migrate-contract: introduce the replacement, mark the old field deprecated in docs and with Deprecation/Sunset headers, measure usage per API key, contact the remaining callers, brown-out, then remove it in a new version (or date-version) while old pinned versions keep working via response transformation.", he: "Expand-migrate-contract: מוסיפים תחליף, מסמנים את השדה הישן כ-deprecated בתיעוד וב-headers של Deprecation/Sunset, מודדים שימוש לפי API key, פונים למי שנשאר, עושים brown-out, ומסירים בגרסה חדשה (או גרסת תאריך) כשגרסאות ישנות מקובעות ממשיכות לעבוד דרך המרת התשובות." } }
  ],
  quiz: [
    { q: { en: "Why is integrating through a shared database considered an anti-pattern?", he: "למה אינטגרציה דרך DB משותף נחשבת anti-pattern?" },
      options: [ { en: "Databases are slow", he: "DBs איטיים" }, { en: "The owner's internal schema silently becomes a public contract it can no longer change", he: "ה-schema הפנימי של הבעלים הופך בשקט לחוזה ציבורי שאי אפשר לשנות" }, { en: "SQL can't join across services", he: "SQL לא יכול לעשות join בין שירותים" }, { en: "It requires Kafka", he: "זה דורש Kafka" } ],
      answer: 1, explain: { en: "Schema, indexes, engine and load are all coupled to consumers nobody tracks.", he: "ה-schema, האינדקסים, המנוע והעומס כולם מצומדים לצרכנים שאף אחד לא עוקב אחריהם." } },
    { q: { en: "Best first action of a webhook receiver after verifying the signature?", he: "מה הפעולה הראשונה הכי נכונה של מקבל webhook אחרי אימות החתימה?" },
      options: [ { en: "Do all the business processing, then return 200", he: "לבצע את כל העיבוד העסקי ואז להחזיר 200" }, { en: "Persist/enqueue the event (dedupe by id) and return 2xx fast", he: "לשמור/להכניס לתור את ה-event (dedupe לפי id) ולהחזיר 2xx מהר" }, { en: "Return 500 so the provider retries later", he: "להחזיר 500 כדי שהספק ינסה שוב" }, { en: "Call the provider back synchronously for every field", he: "לקרוא חזרה לספק באופן סינכרוני על כל שדה" } ],
      answer: 1, explain: { en: "Fast ack prevents provider timeouts and duplicate deliveries; processing happens asynchronously and idempotently.", he: "אישור מהיר מונע timeouts אצל הספק ומסירות כפולות; העיבוד קורה async ובאופן אידמפוטנטי." } },
    { q: { en: "Which change is backward-compatible for a JSON REST response?", he: "איזה שינוי תואם לאחור בתשובת REST ב-JSON?" },
      options: [ { en: "Renaming 'total' to 'amount'", he: "לשנות את 'total' ל-'amount'" }, { en: "Changing 'price' from number to string", he: "לשנות את 'price' ממספר למחרוזת" }, { en: "Adding a new optional field 'currency'", he: "להוסיף שדה אופציונלי חדש 'currency'" }, { en: "Making 'coupon' required in requests", he: "להפוך את 'coupon' לשדה חובה בבקשות" } ],
      answer: 2, explain: { en: "Additive optional fields are safe for tolerant readers; renames, type changes and new requirements break clients.", he: "שדות אופציונליים חדשים בטוחים ל-tolerant readers; שינויי שם, טיפוס ודרישות חדשות שוברים clients." } },
    { q: { en: "What's the main purpose of an anti-corruption layer?", he: "מה המטרה העיקרית של anti-corruption layer?" },
      options: [ { en: "Encrypting traffic to legacy systems", he: "הצפנת תעבורה למערכות legacy" }, { en: "Translating a legacy/vendor model so its concepts don't leak into your domain", he: "תרגום מודל legacy/ספק כדי שהמושגים שלו לא ידלפו לדומיין שלך" }, { en: "Rate limiting partners", he: "Rate limiting לשותפים" }, { en: "Detecting data corruption on disk", he: "גילוי השחתת נתונים בדיסק" } ],
      answer: 1, explain: { en: "The ACL isolates foreign models in one place, so your model stays clean and the vendor is replaceable.", he: "ה-ACL מבודד מודלים זרים במקום אחד, כך שהמודל שלך נשאר נקי ואפשר להחליף את הספק." } }
  ],
  related: ["arch-sync-vs-async", "arch-api-gateway", "arch-event-driven", "arch-monolith-vs-microservices", "pr-idempotency", "pr-queue-kinds", "pr-http-versions", "pr-realtime-protocols"]
});

INFRA.lessons.push({
  id: "pr-queue-kinds",
  track: "principal",
  order: 22,
  icon: "📬",
  level: 3,
  minutes: 16,
  title: { en: "Kinds of Queues: Work Queues, Pub/Sub, Logs, Priority, Delay, FIFO & DLQ", he: "סוגי תורים: work queues, pub/sub, לוגים, עדיפות, השהיה, FIFO ו-DLQ" },
  tldr: {
    en: "\"Queue\" is six different tools: a to-do list (work queue), a megaphone (pub/sub), a tape recorder (log/stream), a triage desk (priority), an alarm clock (delay) and a hospital for sick messages (DLQ) — pick by delivery, ordering, replay and fan-out needs.",
    he: "\"תור\" זה שישה כלים שונים: רשימת משימות (work queue), רמקול (pub/sub), טייפ מקליט (log/stream), עמדת מיון (priority), שעון מעורר (delay) ובית חולים להודעות חולות (DLQ) — בוחרים לפי צורכי delivery, סדר, replay ו-fan-out."
  },
  intro: {
    en: `<p>The shop has an "order placed" event, and three teams want it. The email team has to send one confirmation per order. The warehouse needs its own copy. And the analytics team, which will only join next month, asks to read everything from the last seven days. Somebody opens a ticket: "Add a queue."</p>
<p>That ticket has at least three different answers. "Queue" is a family of tools that look alike from the outside: you put a message in, and somebody takes it out. The differences show up later, when a message has to reach two teams, when the order matters, when a worker crashes in the middle, or when someone wants to go back in time. In this lesson you'll learn the three basic shapes, the special-purpose variants and what happens to a message between send and ack, and at the end you'll be able to choose a product and explain why.</p>`,
    he: `<p>לחנות יש event של "נוצרה הזמנה", ושלושה צוותים רוצים אותו. צוות המיילים צריך לשלוח אישור אחד לכל הזמנה. המחסן צריך עותק משלו. וצוות האנליטיקה, שיצטרף רק בחודש הבא, מבקש לקרוא את כל מה שהיה בשבעת הימים האחרונים. מישהו פותח טיקט: "להוסיף תור".</p>
<p>לטיקט הזה יש לפחות שלוש תשובות שונות. "תור" הוא משפחה של כלים שנראים דומה מבחוץ: שמים הודעה, ומישהו לוקח אותה. ההבדלים מתגלים אחר כך, כשהודעה צריכה להגיע לשני צוותים, כשהסדר חשוב, כש-worker קורס באמצע, או כשמישהו רוצה לחזור אחורה בזמן. בשיעור הזה תכיר את שלוש הצורות הבסיסיות, את התורים לשימוש מיוחד ואת מה שקורה להודעה בין השליחה ל-ack, ובסוף תוכל לבחור מוצר ולהסביר למה.</p>`
  },
  analogy: {
    en: "A work queue is the ticket rail in a restaurant kitchen: each order is taken by exactly one cook, and once cooked the ticket is gone. Pub/sub is the PA system: one announcement, everyone who's listening hears it — if you weren't in the building, you missed it. A log (Kafka) is a security camera recording: anyone can rewind and watch from any point, and many people can watch the same tape at different speeds. A priority queue is the ER triage nurse. A delay queue is a 'remind me in 15 minutes' alarm. The DLQ is the shelf for orders the kitchen couldn't make — someone must look at it, or it just rots.",
    he: "Work queue זה המסילה של הפתקים במטבח מסעדה: כל הזמנה נלקחת ע\"י טבח אחד בדיוק, ואחרי שבושלה הפתק נעלם. Pub/sub זו מערכת הכריזה: הודעה אחת, כל מי שמקשיב שומע — מי שלא היה בבניין פספס. Log (Kafka) זו הקלטה של מצלמת אבטחה: כל אחד יכול להריץ אחורה ולצפות מכל נקודה, והרבה אנשים יכולים לצפות באותה הקלטה בקצבים שונים. Priority queue זו אחות המיון. Delay queue זה 'תזכיר לי בעוד רבע שעה'. DLQ זה המדף להזמנות שהמטבח לא הצליח להכין — מישהו חייב להסתכל עליו, אחרת הן פשוט נרקבות."
  },
  sections: [
    {
      h: { en: "One gets it, everyone gets it, or everyone can rewind", he: "אחד מקבל, כולם מקבלים, או שכולם יכולים להריץ אחורה" },
      body: {
        en: `<p>Two questions tell queues apart: who gets a message, and what happens to it afterwards. Follow those two columns in the table:</p>
<table>
<tr><th>Shape</th><th>Who gets a message</th><th>After consumption</th><th>Replay?</th><th>Examples</th></tr>
<tr><td><strong>Work queue</strong> (point-to-point)</td><td>Exactly one of N competing consumers</td><td>Deleted on ack</td><td>No</td><td>SQS, RabbitMQ queue, Celery, Sidekiq, Azure Service Bus queue</td></tr>
<tr><td><strong>Pub/sub</strong> (fan-out)</td><td>Every subscription gets a copy</td><td>Each subscription's copy deleted on ack</td><td>Usually no (only from now on)</td><td>SNS, RabbitMQ fanout/topic exchange, Google Pub/Sub, Service Bus topics, Redis PUB/SUB (fire-and-forget!)</td></tr>
<tr><td><strong>Log / stream</strong></td><td>Every consumer <em>group</em> reads everything; inside a group, partitions split work</td><td>Kept by retention (7 days, forever)</td><td>Yes — reset offsets</td><td>Kafka, Kinesis, Redis Streams, Pulsar, Event Hubs, NATS JetStream</td></tr>
</table>
<p>Now match the teams from our ticket. Sending a confirmation is a task for one worker, so it's a <strong>work queue</strong>. A copy for the warehouse is <strong>pub/sub</strong>. And analytics, which joins later and wants the past, needs a <strong>log</strong>, because in the first two shapes the message is usually gone by then. (There are exceptions. Google Pub/Sub, for example, can keep acknowledged messages and seek back to a point in time, if you configured it in advance.)</p>
<p><strong>SNS → N × SQS</strong> is a durable fan-out: each subscriber gets its own work queue, with its own retries and DLQ. Kafka gives both with one topic and consumer groups. Every group reads everything, and inside a group the partitions divide the work, so the maximum parallelism of a consumer group is the number of partitions.</p>
<blockquote>💡 Real world: the deciding question is "do I need to <strong>re-read history</strong>?": to rebuild a search index, to onboard a consumer that needs the last 7 days, to reprocess after a bug fix. If yes, take a log. If messages are tasks to be done once, take a work queue. What happens inside each broker is in <a href="#/lesson/arch-brokers">the lesson on brokers</a>.</blockquote>
<p>The basic shape is chosen. Then come the special requests: "this one is urgent", "this one only in ten minutes", "these must stay in order".</p>`,
        he: `<p>שתי שאלות מבדילות בין סוגי תורים: מי מקבל הודעה, ומה קורה לה אחר כך. עקוב אחרי שתי העמודות האלה בטבלה:</p>
<table>
<tr><th>צורה</th><th>מי מקבל הודעה</th><th>אחרי צריכה</th><th>Replay?</th><th>דוגמאות</th></tr>
<tr><td><strong>Work queue</strong> (point-to-point)</td><td>בדיוק אחד מתוך N consumers מתחרים</td><td>נמחקת ב-ack</td><td>לא</td><td>SQS, תור RabbitMQ, Celery, Sidekiq, תור Azure Service Bus</td></tr>
<tr><td><strong>Pub/sub</strong> (fan-out)</td><td>כל subscription מקבלת עותק</td><td>העותק של כל subscription נמחק ב-ack</td><td>בדרך כלל לא (רק מעכשיו)</td><td>SNS, fanout/topic exchange ב-RabbitMQ, Google Pub/Sub, topics ב-Service Bus, Redis PUB/SUB (שגר ושכח!)</td></tr>
<tr><td><strong>Log / stream</strong></td><td>כל consumer <em>group</em> קורא הכול; בתוך group, ה-partitions מחלקים את העבודה</td><td>נשמר לפי retention (7 ימים, לנצח)</td><td>כן — מאפסים offsets</td><td>Kafka, Kinesis, Redis Streams, Pulsar, Event Hubs, NATS JetStream</td></tr>
</table>
<p>עכשיו נתאים את הצוותים מהטיקט. שליחת אישור היא משימה ל-worker אחד, ולכן זה <strong>work queue</strong>. עותק למחסן הוא <strong>pub/sub</strong>. וצוות האנליטיקה, שמצטרף מאוחר ורוצה את העבר, צריך <strong>log</strong>, כי בשתי הצורות הראשונות ההודעה בדרך כלל כבר לא קיימת. (יש יוצאים מן הכלל. Google Pub/Sub, למשל, יכול לשמור הודעות שכבר קיבלו ack ולחזור לנקודה בזמן, אם הגדרת את זה מראש.)</p>
<p>בפועל משלבים בין הצורות. השילוב של topic אחד ב-<strong>SNS</strong> עם כמה תורי <strong>SQS</strong> הוא fan-out עמיד: כל subscriber מקבל work queue משלו, עם retries ו-DLQ משלו. Kafka נותן את שניהם עם topic אחד ו-consumer groups. כל group קורא הכול, ובתוך group ה-partitions מחלקים את העבודה, ולכן המקביליות המקסימלית של consumer group היא מספר ה-partitions.</p>
<blockquote>💡 מהשטח: השאלה המכריעה היא "האם אני צריך <strong>לקרוא שוב היסטוריה</strong>?": כדי לבנות מחדש search index, לצרף consumer שצריך את 7 הימים האחרונים, או לעבד מחדש אחרי תיקון באג. אם כן, קח log. אם ההודעות הן משימות שמבצעים פעם אחת, קח work queue. מה שקורה בתוך כל broker נמצא <a href="#/lesson/arch-brokers">בשיעור על brokers</a>.</blockquote>
<p>הצורה הבסיסית נבחרה. ואז מגיעות הבקשות המיוחדות: "זה דחוף", "את זה רק בעוד עשר דקות", "אלה חייבות להישאר בסדר".</p>`
      }
    },
    {
      h: { en: "Urgent, later, in order: queues for special needs", he: "דחוף, אחר כך, לפי הסדר: תורים לצרכים מיוחדים" },
      body: {
        en: `<p><strong>Urgent.</strong> A password-reset email shouldn't wait behind 200,000 newsletters. In a <strong>priority queue</strong> the important messages jump ahead. In RabbitMQ, classic queues support it with <code>x-max-priority</code> (the documentation recommends 2 to 4 levels), and quorum queues have had strict priorities since version 4.3. SQS and Kafka don't have priorities, so there you use <strong>separate queues per priority</strong>, and give the urgent one more consumers or poll it first. Watch the low queue, because it can starve.</p>
<p><strong>Later.</strong> A <strong>delay queue</strong> delivers a message no earlier than time T. SQS has <code>DelaySeconds</code>, up to 15 min, and Azure Service Bus has <code>ScheduledEnqueueTimeUtc</code>. RabbitMQ quorum queues support delayed delivery natively since 4.4. In older versions people use TTL plus dead-lettering, or the delayed-message plugin, which is no longer maintained. In Redis you can build one from a sorted set, where the score is the due time (<code>ZADD</code>, and polling with <code>ZRANGEBYSCORE</code>). For hours or days, take a scheduler or a durable timer instead, such as Temporal or EventBridge Scheduler.</p>
<p><strong>In order.</strong> SQS standard has nearly unlimited throughput, but delivery is at-least-once and the order is only best-effort. SQS <strong>FIFO</strong> keeps strict order inside each <code>MessageGroupId</code> and drops duplicates in a 5-minute window by <code>MessageDeduplicationId</code>. You pay in throughput: 300 msg/s, or 3,000 with batching, and more in high-throughput mode. A strict global order kills throughput, and almost always you need order <em>per key</em>: per customer, or per order.</p>
<p>Kafka is built exactly on that idea. In the example, look at the text before the first colon, which is the key:</p>
<pre># per-key ordering in Kafka: same key -&gt; same partition -&gt; ordered
kafka-console-producer --bootstrap-server localhost:9092 --topic orders \\
  --reader-property parse.key=true --reader-property key.separator=:
order-81:{"type":"Created"}
order-81:{"type":"Paid"}       # guaranteed after Created for order-81
order-99:{"type":"Created"}    # may interleave freely with order-81</pre>
<p>Both messages of <code>order-81</code> have the same key, so they go to the same partition and stay in order. <code>order-99</code> may land in another partition, and nobody waits for it. (Before Kafka 4.2 the flag was called <code>--property</code>.)</p>
<p><strong>With an answer.</strong> In <strong>request-reply</strong> over queues, the request carries <code>reply_to</code> and <code>correlation_id</code>, and the responder publishes the answer to that queue. It's useful for RPC over RabbitMQ or across network zones, but plan for timeouts and orphaned replies.</p>
<blockquote>⚠️ Production tip: ordering and retries fight each other. If message 2 of a key fails and you move on to message 3, you've broken the order. If you stop and wait, one bad message stalls the whole partition. Decide per use case: block and alert, or park all the messages of that key together in a retry topic.</blockquote>
<p>That tip already assumes that messages fail. What exactly happens to a message when a worker takes it and dies?</p>`,
        he: `<p><strong>דחוף.</strong> מייל לאיפוס סיסמה לא אמור לחכות מאחורי 200,000 ניוזלטרים. ב-<strong>priority queue</strong> ההודעות החשובות עוקפות. ב-RabbitMQ, תורים מסוג classic תומכים בזה עם <code>x-max-priority</code> (התיעוד ממליץ על 2 עד 4 רמות), ול-quorum queues יש עדיפויות קשיחות מגרסה 4.3. ב-SQS וב-Kafka אין עדיפויות, ולכן שם משתמשים ב<strong>תורים נפרדים לכל עדיפות</strong>, ונותנים לתור הדחוף יותר consumers או קוראים ממנו קודם. שים עין על התור הנמוך, כי הוא עלול לסבול מ-starvation.</p>
<p><strong>אחר כך.</strong> מתור מסוג <strong>delay queue</strong> הודעה נמסרת לא לפני זמן T. ב-SQS יש <code>DelaySeconds</code>, עד 15 דקות, וב-Azure Service Bus יש <code>ScheduledEnqueueTimeUtc</code>. ב-RabbitMQ, quorum queues תומכים במסירה מושהית באופן מובנה מגרסה 4.4. בגרסאות ישנות יותר משתמשים ב-TTL עם dead-lettering, או ב-delayed-message plugin, שכבר לא מתוחזק. ב-Redis אפשר לבנות תור כזה מ-sorted set שבו ה-score הוא זמן היעד (<code>ZADD</code>, ו-poll עם <code>ZRANGEBYSCORE</code>). לשעות או לימים קח במקום זה scheduler או טיימר עמיד, כמו Temporal או EventBridge Scheduler.</p>
<p><strong>לפי הסדר.</strong> ל-SQS standard יש throughput כמעט בלי הגבלה, אבל המסירה היא at-least-once והסדר הוא רק best-effort. תור SQS מסוג <strong>FIFO</strong> שומר על סדר קשיח בתוך כל <code>MessageGroupId</code>, וזורק כפילויות בחלון של 5 דקות לפי <code>MessageDeduplicationId</code>. המחיר הוא ב-throughput: 300 הודעות בשנייה, או 3,000 עם batching, ויותר ב-high-throughput mode. סדר גלובלי קשיח הורג throughput, וכמעט תמיד צריך סדר <em>לכל key</em>: לכל לקוח, או לכל הזמנה.</p>
<p>Kafka בנוי בדיוק על הרעיון הזה. בדוגמה, הסתכל על הטקסט שלפני הנקודתיים הראשונות, שהוא ה-key:</p>
<pre># per-key ordering in Kafka: same key -&gt; same partition -&gt; ordered
kafka-console-producer --bootstrap-server localhost:9092 --topic orders \\
  --reader-property parse.key=true --reader-property key.separator=:
order-81:{"type":"Created"}
order-81:{"type":"Paid"}       # guaranteed after Created for order-81
order-99:{"type":"Created"}    # may interleave freely with order-81</pre>
<p>לשתי ההודעות של <code>order-81</code> יש אותו key, ולכן הן מגיעות לאותו partition ונשארות בסדר. ההודעה של <code>order-99</code> יכולה לנחות ב-partition אחר, ואף אחד לא מחכה לה. (לפני Kafka 4.2 הדגל נקרא <code>--property</code>.)</p>
<p><strong>עם תשובה.</strong> ב-<strong>request-reply</strong> מעל תורים, הבקשה נושאת <code>reply_to</code> ו-<code>correlation_id</code>, והמגיב מפרסם את התשובה לתור הזה. זה שימושי ל-RPC על RabbitMQ או כשחוצים אזורי רשת, אבל תכנן מה קורה ב-timeout ועם תשובות יתומות.</p>
<blockquote>⚠️ טיפ לפרודקשן: סדר ו-retries נלחמים זה בזה. אם הודעה 2 של key נכשלת ואתה ממשיך להודעה 3, שברת את הסדר. אם אתה עוצר ומחכה, הודעה בעייתית אחת תוקעת את כל ה-partition. החלט לפי ה-use case: לחסום ולהתריע, או להחנות את כל ההודעות של ה-key הזה יחד ב-retry topic.</blockquote>
<p>הטיפ הזה כבר מניח שהודעות נכשלות. מה בדיוק קורה להודעה כש-worker לוקח אותה ומת?</p>`
      }
    },
    {
      h: { en: "Between receive and ack: what happens when a worker dies", he: "בין הקבלה ל-ack: מה קורה כש-worker מת" },
      body: {
        en: `<p>It depends on when the worker said "done". This signal is the <strong>ack</strong>. If it is sent on receive (auto-ack), delivery is <em>at-most-once</em>: a crash in the middle of processing loses the message. If it is sent after processing, delivery is <em>at-least-once</em>: a crash before the ack brings the message back, sometimes after the work was already done. In Kafka it's the same decision, made by committing offsets after processing. Most systems prefer a duplicate to a loss, so consumers must be <a href="#/lesson/pr-idempotency">idempotent</a>.</p>
<p>How does the queue know that a worker died? SQS doesn't. It uses a timer, the <strong>visibility timeout</strong> (default 30 s, max 12 h). A message that was received is hidden from the others, and if it isn't deleted in time it reappears. If your processing is longer than the timer, a second worker starts on the same message <em>while the first is still working</em>. Set the timer to about 6× your p99 processing time, and extend it with <code>ChangeMessageVisibility</code> during long jobs.</p>
<p>Who sets the pace? With <strong>push</strong> (<code>basic.consume</code> in RabbitMQ, or Pub/Sub push to HTTPS) messages arrive fast, but you need <code>prefetch</code> or flow control so the consumers aren't flooded. With <strong>pull</strong> (SQS, Kafka) each consumer takes what it can handle, and backpressure comes for free.</p>
<p>And some messages fail every time, no matter who takes them. These are <strong>poison messages</strong>, and without a limit they circle forever and burn CPU. After N failed attempts they should move to a <strong>dead-letter queue (DLQ)</strong>. The limit is <code>maxReceiveCount</code> in SQS and <code>MaxDeliveryCount</code> (10 by default) in Service Bus. In RabbitMQ the destination is set with <code>x-dead-letter-exchange</code>.</p>
<p>In these commands, find the visibility timeout, the long polling and the DLQ:</p>
<pre># SQS: main queue with DLQ after 5 receives
aws sqs create-queue --queue-name orders-dlq
aws sqs create-queue --queue-name orders --attributes '{
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:123456789012:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"
}'
# after fixing the bug: move messages back
aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:123456789012:orders-dlq</pre>
<p>A message has 180 seconds to be processed. <code>ReceiveMessageWaitTimeSeconds</code> makes an empty poll wait up to 20 seconds instead of returning at once. After five receives without a delete, the message moves to <code>orders-dlq</code>. The last command is the one people forget: a <strong>redrive</strong>, which returns the messages after the bug is fixed. A DLQ with no alarm and no redrive procedure is a silent bin for lost data.</p>
<p>One failure remains that no setting solves. A queue absorbs bursts, but if the consumers are slower than the producers <em>on average</em>, the backlog grows forever. Watch the <em>age of the oldest message</em> and not only the depth, scale consumers by lag (for example with <a href="#/lesson/k8s-keda">KEDA</a>), and cap the queue or shed load at the producer before you're hours behind.</p>
<p>Now to the product names.</p>`,
        he: `<p>זה תלוי מתי ה-worker אמר "סיימתי". הסימן הזה הוא ה-<strong>ack</strong>. אם הוא נשלח בזמן הקבלה (auto-ack), המסירה היא <em>at-most-once</em>: קריסה באמצע העיבוד מאבדת את ההודעה. אם הוא נשלח אחרי העיבוד, המסירה היא <em>at-least-once</em>: קריסה לפני ה-ack מחזירה את ההודעה, לפעמים אחרי שהעבודה כבר נעשתה. ב-Kafka זאת אותה החלטה, ומממשים אותה ב-commit ל-offsets אחרי העיבוד. רוב המערכות מעדיפות כפילות על פני אובדן, ולכן consumers חייבים להיות <a href="#/lesson/pr-idempotency">אידמפוטנטיים</a>.</p>
<p>איך התור יודע ש-worker מת? SQS לא יודע. הוא משתמש בטיימר, ה-<strong>visibility timeout</strong> (ברירת מחדל 30 שניות, מקסימום 12 שעות). הודעה שהתקבלה מוסתרת מהאחרים, ואם היא לא נמחקת בזמן היא מופיעה שוב. אם העיבוד שלך ארוך מהטיימר, worker שני מתחיל לעבד את אותה הודעה <em>בזמן שהראשון עוד עובד</em>. קבע את הטיימר לבערך פי 6 מזמן העיבוד ב-p99, והארך אותו עם <code>ChangeMessageVisibility</code> ב-jobs ארוכים.</p>
<p>מי קובע את הקצב? ב-<strong>push</strong> (<code>basic.consume</code> ב-RabbitMQ, או Pub/Sub push ל-HTTPS) ההודעות מגיעות מהר, אבל צריך <code>prefetch</code> או flow control כדי לא להציף את ה-consumers. ב-<strong>pull</strong> (כמו ב-SQS וב-Kafka) כל consumer לוקח כמה שהוא מסוגל, וה-backpressure מגיע בחינם.</p>
<p>ויש הודעות שנכשלות בכל פעם, לא משנה מי לוקח אותן. אלה <strong>הודעות poison</strong>, ובלי הגבלה הן מסתובבות לנצח ושורפות CPU. אחרי N ניסיונות כושלים הן צריכות לעבור ל-<strong>dead-letter queue (DLQ)</strong>. המגבלה היא <code>maxReceiveCount</code> ב-SQS ו-<code>MaxDeliveryCount</code> (ברירת המחדל היא 10) ב-Service Bus. ב-RabbitMQ מגדירים את היעד עם <code>x-dead-letter-exchange</code>.</p>
<p>בפקודות האלה, מצא את ה-visibility timeout, את ה-long polling ואת ה-DLQ:</p>
<pre># SQS: main queue with DLQ after 5 receives
aws sqs create-queue --queue-name orders-dlq
aws sqs create-queue --queue-name orders --attributes '{
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:123456789012:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"
}'
# after fixing the bug: move messages back
aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:123456789012:orders-dlq</pre>
<p>לכל הודעה יש 180 שניות לעיבוד. ההגדרה <code>ReceiveMessageWaitTimeSeconds</code> גורמת ל-poll ריק לחכות עד 20 שניות במקום לחזור מיד. אחרי חמש קבלות בלי מחיקה, ההודעה עוברת ל-<code>orders-dlq</code>. הפקודה האחרונה היא זאת ששוכחים: <strong>redrive</strong>, שמחזיר את ההודעות אחרי שהבאג תוקן. DLQ בלי התראה ובלי נוהל redrive הוא פח שקט לנתונים אבודים.</p>
<p>נשאר כשל אחד ששום הגדרה לא פותרת. תור סופג פיקים, אבל אם ה-consumers איטיים מה-producers <em>בממוצע</em>, ה-backlog גדל לנצח. עקוב אחרי <em>הגיל של ההודעה הכי ישנה</em> ולא רק אחרי העומק, הגדל את מספר ה-consumers לפי ה-lag (למשל עם <a href="#/lesson/k8s-keda">KEDA</a>), והגבל את התור או עשה load shedding אצל ה-producer לפני שאתה בפיגור של שעות.</p>
<p>עכשיו לשמות של המוצרים.</p>`
      }
    },
    {
      h: { en: "Which product for which job", he: "איזה מוצר לאיזו עבודה" },
      body: {
        en: `<p>Each product is one of the three shapes with its own strengths. Don't read the whole table. Start from the "Sweet spot" column, find two candidates, and compare their "Watch out" cells:</p>
<table>
<tr><th>Product</th><th>Model</th><th>Ordering</th><th>Replay</th><th>Sweet spot</th><th>Watch out</th></tr>
<tr><td>AWS SQS</td><td>Work queue (pull)</td><td>Standard: none; FIFO: per group</td><td>No</td><td>Zero-ops task queues on AWS</td><td>1 MiB max message, 15 min max delay, no fan-out alone</td></tr>
<tr><td>AWS SNS</td><td>Pub/sub (push)</td><td>FIFO topics per group</td><td>No (archive in FIFO)</td><td>Fan-out to SQS, Lambda, HTTP, SMS, email</td><td>Not durable for slow subscribers → pair with SQS</td></tr>
<tr><td>RabbitMQ</td><td>Exchanges → queues (push), streams</td><td>Per queue</td><td>Streams only</td><td>Flexible routing, priorities, RPC, on-prem</td><td>Large backlogs hurt; use quorum queues for HA</td></tr>
<tr><td>Apache Kafka</td><td>Partitioned log (pull)</td><td>Per partition (key)</td><td>Yes, by retention</td><td>Event streaming, CDC, high throughput, many consumers</td><td>Ops-heavy; partitions cap a consumer group's parallelism; no per-message delay, and per-message ack only in share groups (4.2+)</td></tr>
<tr><td>NATS / JetStream</td><td>Pub/sub core + persistent streams</td><td>Per stream/subject</td><td>JetStream yes</td><td>Low-latency, edge/IoT, lightweight, request-reply</td><td>Core NATS is at-most-once</td></tr>
<tr><td>Redis Streams</td><td>Log + consumer groups</td><td>Per stream</td><td>Yes (memory-bound)</td><td>Already have Redis, modest volume</td><td>Memory = retention; persistence/HA caveats</td></tr>
<tr><td>Google Pub/Sub</td><td>Pub/sub with subscriptions</td><td>Ordering keys (opt-in)</td><td>Seek to time/snapshot</td><td>Serverless global fan-out on GCP</td><td>At-least-once by default</td></tr>
<tr><td>Azure Service Bus</td><td>Queues + topics/subscriptions</td><td>Sessions (per key)</td><td>No</td><td>Enterprise messaging: sessions, scheduled, DLQ, transactions</td><td>Premium tier for predictable perf</td></tr>
</table>
<p>Kafka is also moving closer to the first shape. Since version 4.2 it has <strong>share groups</strong>, whose consumers share partitions and acknowledge each record separately, like in a work queue. They give up ordering in return, so for ordered streams the partition limit still applies.</p>
<blockquote>💡 Real world: a principal's default on a cloud is a managed work queue (SQS, Service Bus, Pub/Sub) for tasks, and a managed Kafka (MSK, Confluent, Event Hubs) only when there's a need for replay, many consumer groups or CDC. Don't run Kafka for 50 messages per second of background jobs.</blockquote>
<p>Back to the ticket. If only the email team and the warehouse existed, SNS with an SQS queue for each would be enough, with almost nothing to operate. Analytics changes the answer, because it wants last week. Now a log earns its place: one topic keyed by order id, one consumer group per team, and at least 7 days of retention.</p>
<p>So "add a queue" is never a full requirement. Ask who gets the message, in what order, whether anyone will want it again, and what happens when it fails. To see how a partitioned log behaves under load, continue to <a href="#/lesson/staff-kafka-deep">Kafka in depth</a>. To protect whatever stands behind your consumers, read about <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`,
        he: `<p>כל מוצר הוא אחת משלוש הצורות, עם החוזקות שלו. אל תקרא את כל הטבלה. התחל מהעמודה "הכי מתאים ל", מצא שני מועמדים, והשווה את התאים שלהם בעמודה "שים לב":</p>
<table>
<tr><th>מוצר</th><th>מודל</th><th>סדר</th><th>Replay</th><th>הכי מתאים ל</th><th>שים לב</th></tr>
<tr><td>AWS SQS</td><td>Work queue (pull)</td><td>Standard: אין; FIFO: לכל group</td><td>לא</td><td>תורי משימות בלי תפעול ב-AWS</td><td>הודעה עד 1 MiB, השהיה עד 15 דקות, אין fan-out לבד</td></tr>
<tr><td>AWS SNS</td><td>Pub/sub (push)</td><td>FIFO topics לכל group</td><td>לא (archive ב-FIFO)</td><td>Fan-out ל-SQS, Lambda, HTTP, SMS, email</td><td>לא עמיד ל-subscribers איטיים ← לצרף SQS</td></tr>
<tr><td>RabbitMQ</td><td>Exchanges שמפנים ל-queues (push), וגם streams</td><td>לכל תור</td><td>רק streams</td><td>Routing גמיש, עדיפויות, RPC, on-prem</td><td>Backlogs גדולים מזיקים; quorum queues ל-HA</td></tr>
<tr><td>Apache Kafka</td><td>Log עם partitions (pull)</td><td>לכל partition (key)</td><td>כן, לפי retention</td><td>Event streaming, CDC, throughput גבוה, הרבה consumers</td><td>כבד לתפעול; partitions מגבילים את המקביליות של consumer group; אין delay להודעה בודדת, ו-ack להודעה בודדת קיים רק ב-share groups (מגרסה 4.2)</td></tr>
<tr><td>NATS / JetStream</td><td>Pub/sub בליבה + streams עמידים</td><td>לכל stream/subject</td><td>ב-JetStream כן</td><td>Latency נמוך, edge/IoT, קל משקל, request-reply</td><td>Core NATS הוא at-most-once</td></tr>
<tr><td>Redis Streams</td><td>Log + consumer groups</td><td>לכל stream</td><td>כן (מוגבל בזיכרון)</td><td>כבר יש Redis, נפח צנוע</td><td>זיכרון = retention; הסתייגויות persistence/HA</td></tr>
<tr><td>Google Pub/Sub</td><td>Pub/sub עם subscriptions</td><td>Ordering keys (opt-in)</td><td>Seek לזמן/snapshot</td><td>Fan-out גלובלי serverless ב-GCP</td><td>At-least-once כברירת מחדל</td></tr>
<tr><td>Azure Service Bus</td><td>Queues + topics/subscriptions</td><td>Sessions (לכל key)</td><td>לא</td><td>Messaging ארגוני: sessions, תזמון, DLQ, טרנזקציות</td><td>Premium tier לביצועים צפויים</td></tr>
</table>
<p>גם Kafka מתקרב לצורה הראשונה. מגרסה 4.2 יש בו <strong>share groups</strong>, שה-consumers שלהם חולקים partitions ועושים ack לכל רשומה בנפרד, כמו ב-work queue. בתמורה הם מוותרים על הסדר, ולכן ל-streams מסודרים מגבלת ה-partitions עדיין קיימת.</p>
<blockquote>💡 מהשטח: ברירת המחדל של מהנדס principal בענן היא work queue מנוהל (SQS, Service Bus, Pub/Sub) למשימות, ו-Kafka מנוהל (MSK, Confluent, Event Hubs) רק כשצריך replay, הרבה consumer groups או CDC. לא מריצים Kafka בשביל 50 הודעות בשנייה של background jobs.</blockquote>
<p>נחזור לטיקט. אם היו רק צוות המיילים והמחסן, SNS עם תור SQS לכל אחד היה מספיק, כמעט בלי תפעול. האנליטיקה משנה את התשובה, כי היא רוצה את השבוע שעבר. עכשיו ל-log יש הצדקה: topic אחד שה-key שלו הוא מזהה ההזמנה, consumer group לכל צוות, ו-retention של 7 ימים לפחות.</p>
<p>לכן "להוסיף תור" אף פעם לא דרישה שלמה. שאל מי מקבל את ההודעה, באיזה סדר, האם מישהו ירצה אותה שוב, ומה קורה כשהיא נכשלת. כדי לראות איך log עם partitions מתנהג תחת עומס, המשך אל <a href="#/lesson/staff-kafka-deep">Kafka לעומק</a>. כדי להגן על מה שעומד מאחורי ה-consumers שלך, קרא על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`
      }
    }
  ],
  diagram: `WORK QUEUE            PUB/SUB                    LOG / STREAM (Kafka)
producer              publisher                  producer ─▶ [p0|0 1 2 3 4 5 ...]
   │                      │                                  [p1|0 1 2 3 ...    ]
[ m3 m2 m1 ]          ( topic )                  group A (search):  offset p0=5 p1=3
  │   │   │          ╱    │    ╲                 group B (billing): offset p0=2 p1=1
  c1  c2  c3       subA  subB  subC              new group C: start from earliest ⟲
 each msg → ONE    each sub → a COPY             each group reads ALL, replayable
        ✖ fails 5x ──▶ [ DLQ ] ──alarm──▶ fix ──▶ redrive`,
  handsOn: [
    { cmd: "docker run -d --name rmq -p 5672:5672 -p 15672:15672 rabbitmq:4-management",
      what: { en: "Start RabbitMQ with the management UI on :15672 (guest/guest); create a fanout exchange bound to two queues and watch one publish land in both.", he: "מריצים RabbitMQ עם ממשק ניהול ב-15672 (guest/guest); יוצרים fanout exchange שמחובר לשני תורים ורואים פרסום אחד נוחת בשניהם." } },
    { cmd: "kafka-consumer-groups --bootstrap-server localhost:9092 --group search --reset-offsets --to-datetime 2026-11-12T00:00:00.000 --topic orders --execute",
      what: { en: "Replay: rewind a consumer group to yesterday midnight — the superpower a work queue doesn't have (stop the group first).", he: "Replay: מחזירים consumer group לחצות של אתמול — כוח-על שאין ל-work queue (קודם עוצרים את ה-group)." } },
    { cmd: "aws sqs get-queue-attributes --queue-url $QURL --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible",
      what: { en: "Depth vs in-flight. Pair with the CloudWatch metric ApproximateAgeOfOldestMessage — the real SLO signal for a queue.", he: "עומק מול in-flight. משלבים עם ה-metric ApproximateAgeOfOldestMessage ב-CloudWatch — סיגנל ה-SLO האמיתי של תור." } },
    { cmd: "redis-cli ZADD delayed 1763035200 job:42 && redis-cli ZRANGEBYSCORE delayed -inf $(date +%s) LIMIT 0 100",
      what: { en: "A delay queue in two commands: score = due time; a poller moves due items to the work queue (use a Lua script to pop atomically).", he: "Delay queue בשתי פקודות: score = זמן היעד; poller מעביר פריטים שהגיע זמנם לתור העבודה (Lua script כדי לשלוף אטומית)." } }
  ],
  mnemonic: { en: "\"One gets it, all get it, or all can rewind it\" — work queue, pub/sub, log. Then add: priority jumps, delay waits, FIFO orders per key, DLQ quarantines.", he: "\"אחד מקבל, כולם מקבלים, או כולם יכולים להריץ אחורה\" — work queue, pub/sub, log. ואז: priority עוקף, delay מחכה, FIFO מסדר לפי key, DLQ מבודד." },
  pitfalls: [
    { en: "Using Redis PUB/SUB (or core NATS) for events that must not be lost — subscribers that are down or slow simply miss them.", he: "להשתמש ב-Redis PUB/SUB (או core NATS) ל-events שאסור לאבד — subscribers שלמטה או איטיים פשוט מפספסים אותם." },
    { en: "Visibility timeout shorter than processing time: the message reappears and a second worker processes it while the first is still running.", he: "Visibility timeout קצר מזמן העיבוד: ההודעה חוזרת ו-worker שני מעבד אותה בזמן שהראשון עוד רץ." },
    { en: "A DLQ nobody monitors — failed orders accumulate silently for weeks until a customer complains.", he: "DLQ שאף אחד לא מנטר — הזמנות שנכשלו מצטברות בשקט שבועות עד שלקוח מתלונן." },
    { en: "Demanding global FIFO 'to be safe' — throughput collapses to one consumer. You almost always need order per entity, not global.", he: "לדרוש FIFO גלובלי 'ליתר ביטחון' — ה-throughput קורס ל-consumer אחד. כמעט תמיד צריך סדר לכל ישות, לא גלובלי." }
  ],
  interview: [
    { q: { en: "SQS or Kafka for a new order-processing pipeline? Walk through the decision.", he: "SQS או Kafka ל-pipeline חדש של עיבוד הזמנות? עבור על ההחלטה." },
      a: { en: "Ask: how many independent consumers now and later? Need replay/backfill? Throughput? Per-message delay/retry/DLQ? Team ops capacity? If it's tasks with 1–3 consumers, per-message retries and no replay → SNS+SQS (zero ops, DLQ built in). If many teams will consume the same order events, need replay for new projections/CDC, or 100k+ msg/s → Kafka (managed), keyed by order_id for per-order ordering, with retry topics and DLQ built by hand.", he: "שואלים: כמה consumers עצמאיים עכשיו ובעתיד? צריך replay/backfill? throughput? השהיה/retry/DLQ לכל הודעה? יכולת תפעול של הצוות? אם אלה משימות עם 1–3 consumers, retries לכל הודעה ובלי replay ← SNS+SQS (בלי תפעול, DLQ מובנה). אם הרבה צוותים יצרכו את אותם events, צריך replay ל-projections חדשים/CDC, או 100k+ הודעות בשנייה ← Kafka (מנוהל), עם key לפי order_id לסדר לכל הזמנה, ו-retry topics ו-DLQ שבונים לבד." } },
    { q: { en: "How do you implement retries with delay in Kafka, which has no per-message delay?", he: "איך מממשים retries עם השהיה ב-Kafka, שאין בו delay להודעה?" },
      a: { en: "Retry topics: on failure publish to orders.retry.1m (then .10m, .1h) with attempt count in headers; a consumer on each retry topic pauses until the message's due time before processing; after the last tier → orders.dlq. Commit the original offset so the main partition isn't blocked. (Spring Kafka and Uber's pattern work this way.) Note it breaks per-key ordering.", he: "Retry topics: בכשל מפרסמים ל-orders.retry.1m (ואחר כך .10m, .1h) עם מספר הניסיון ב-headers; consumer על כל retry topic ממתין עד זמן היעד של ההודעה לפני העיבוד; אחרי השלב האחרון ← orders.dlq. עושים commit ל-offset המקורי כדי שה-partition הראשי לא ייחסם. (Spring Kafka והתבנית של Uber עובדים ככה.) שים לב שזה שובר סדר לכל key." } }
  ],
  quiz: [
    { q: { en: "You need a new analytics service to process the last 7 days of order events. Which kind fits?", he: "צריך ששירות אנליטיקה חדש יעבד את 7 הימים האחרונים של events הזמנות. איזה סוג מתאים?" },
      options: [ { en: "Work queue (SQS standard)", he: "Work queue (SQS standard)" }, { en: "Log/stream with retention (Kafka)", he: "Log/stream עם retention (Kafka)" }, { en: "Redis PUB/SUB", he: "Redis PUB/SUB" }, { en: "Priority queue", he: "Priority queue" } ],
      answer: 1, explain: { en: "Only a retained log lets a new consumer group start from an older offset/time.", he: "רק log עם retention מאפשר ל-consumer group חדש להתחיל מ-offset/זמן ישן." } },
    { q: { en: "What happens if an SQS consumer takes longer than the visibility timeout?", he: "מה קורה אם consumer של SQS לוקח יותר זמן מה-visibility timeout?" },
      options: [ { en: "The message is deleted", he: "ההודעה נמחקת" }, { en: "The message becomes visible again and may be processed concurrently by another consumer", he: "ההודעה חוזרת להיות גלויה ועלולה להיות מעובדת במקביל ע\"י consumer אחר" }, { en: "SQS extends it automatically", he: "SQS מאריך אוטומטית" }, { en: "It goes straight to the DLQ", he: "היא עוברת ישר ל-DLQ" } ],
      answer: 1, explain: { en: "SQS doesn't know you're still working; extend visibility or size the timeout to ~6× p99.", he: "SQS לא יודע שאתה עוד עובד; מאריכים את ה-visibility או קובעים timeout של בערך פי 6 מ-p99." } },
    { q: { en: "How do you get strict ordering for each customer while keeping high parallelism?", he: "איך מקבלים סדר קשיח לכל לקוח ועדיין מקביליות גבוהה?" },
      options: [ { en: "Single partition / single consumer", he: "Partition אחד / consumer אחד" }, { en: "Use customer_id as the partition key / MessageGroupId", he: "להשתמש ב-customer_id כ-partition key / MessageGroupId" }, { en: "Random keys", he: "Keys אקראיים" }, { en: "Priority queue", he: "Priority queue" } ],
      answer: 1, explain: { en: "Same key → same partition/group → ordered; different customers spread across partitions in parallel.", he: "אותו key ← אותו partition/group ← מסודר; לקוחות שונים מתפזרים על partitions במקביל." } },
    { q: { en: "Which is the most important metric to alert on for a work queue?", he: "על איזה metric הכי חשוב להתריע בתור עבודה?" },
      options: [ { en: "Number of producers", he: "מספר ה-producers" }, { en: "Age of the oldest message (plus DLQ depth > 0)", he: "הגיל של ההודעה הכי ישנה (ועוד DLQ depth > 0)" }, { en: "Message size", he: "גודל ההודעה" }, { en: "Broker CPU only", he: "רק CPU של ה-broker" } ],
      answer: 1, explain: { en: "Age directly measures how late work is (user impact); depth alone depends on throughput.", he: "הגיל מודד ישירות כמה העבודה מאחרת (השפעה על המשתמש); עומק לבד תלוי ב-throughput." } }
  ],
  playground: "queue",
  related: ["arch-queues", "arch-brokers", "staff-kafka-deep", "k8s-keda", "pr-idempotency", "pr-integration-styles", "pr-rate-limiters"]
});

INFRA.lessons.push({
  id: "pr-rate-limiters",
  track: "principal",
  order: 23,
  icon: "🚦",
  level: 3,
  minutes: 16,
  title: { en: "Rate Limiters: Algorithms, Placement, Distributed Limits & Load Shedding", he: "Rate limiters: אלגוריתמים, מיקום, מגבלות מבוזרות ו-load shedding" },
  tldr: {
    en: "A rate limiter decides who gets served when demand exceeds what you're willing to give — token bucket for bursts, sliding window for fairness, concurrency limits for slow work — enforced at several layers and always answered with 429 + Retry-After.",
    he: "Rate limiter מחליט מי מקבל שירות כשהביקוש גדול ממה שאתה מוכן לתת — token bucket לפיקים, sliding window להוגנות, concurrency limits לעבודה איטית — נאכף בכמה שכבות ותמיד עונה 429 + Retry-After."
  },
  intro: {
    en: `<p>On Sunday morning the API gets slow for everyone. The cause turns out to be one customer, whose nightly import had a bug: a loop without a pause, sending 50,000 requests per second to a database that can handle 5,000. Nobody attacked you. One client asked for more than its share, and your system tried to give it.</p>
<p>What was missing is a component that knows how to say no: a <strong>rate limiter</strong>. In this lesson we choose what to count, compare the algorithms that count it, build a limiter that works across 30 pods, and decide where to put it and what to answer to a client that was refused. At the end we look at the case where counting requests isn't enough. You'll then be able to design limits for a public API, and explain why that import would never have reached the database.</p>`,
    he: `<p>ביום ראשון בבוקר ה-API נהיה איטי לכולם. מתברר שהסיבה היא לקוח אחד, שב-import הלילי שלו היה באג: לולאה בלי הפסקה, ששולחת 50,000 בקשות בשנייה ל-database שמסוגל ל-5,000. אף אחד לא תקף אותך. client אחד ביקש יותר מהחלק שלו, והמערכת שלך ניסתה לתת לו.</p>
<p>מה שהיה חסר הוא רכיב שיודע להגיד לא: <strong>rate limiter</strong>. בשיעור הזה נבחר מה לספור, נשווה בין האלגוריתמים שסופרים, נבנה limiter שעובד על פני 30 pods, ונחליט איפה לשים אותו ומה לענות ל-client שסורב. בסוף נראה מקרה שבו לספור בקשות לא מספיק. אחרי זה תוכל לתכנן מגבלות ל-API ציבורי, ולהסביר למה ה-import ההוא לא היה מגיע אל ה-database בכלל.</p>`
  },
  analogy: {
    en: "A nightclub bouncer. Fixed window: 'max 100 people per hour, counter resets on the hour' — so 100 rush in at 9:59 and another 100 at 10:00. Token bucket: the bouncer gets one wristband every 36 seconds and can hold up to 20 — a group of 20 can enter at once if the bouncer saved wristbands, but the long-run rate is fixed. Leaky bucket: a turnstile that lets exactly one person through every 36 seconds, everyone else lines up. A concurrency limiter: 'max 300 people inside right now' — doesn't matter how fast they arrive, only how many are in. Load shedding: on a packed night, VIPs still get in and everyone else is turned away politely.",
    he: "סלקטור במועדון. Fixed window: 'מקסימום 100 איש לשעה, המונה מתאפס כל שעה עגולה' — אז 100 נכנסים ב-21:59 ועוד 100 ב-22:00. Token bucket: הסלקטור מקבל צמיד אחד כל 36 שניות ויכול להחזיק עד 20 — קבוצה של 20 יכולה להיכנס בבת אחת אם הוא חסך צמידים, אבל הקצב לטווח ארוך קבוע. Leaky bucket: קרוסלה שמכניסה בדיוק אדם אחד כל 36 שניות, כל השאר בתור. Concurrency limiter: 'מקסימום 300 איש בפנים כרגע' — לא משנה כמה מהר מגיעים, רק כמה בפנים. Load shedding: בערב עמוס, ה-VIPs עדיין נכנסים וכל השאר מקבלים סירוב מנומס."
  },
  sections: [
    {
      h: { en: "Why limit at all, and what exactly do we count?", he: "למה להגביל בכלל, ומה בדיוק סופרים?" },
      body: {
        en: `<p>Our story is the first reason, but there are more, and each leads to a different limit:</p>
<ul>
<li><strong>Protect capacity.</strong> The DB handles 5,000 QPS, and one buggy loop that sends 50,000 shouldn't take everyone down.</li>
<li><strong>Fairness.</strong> In a multi-tenant system, a batch import of tenant A must not starve the interactive traffic of tenant B (the "noisy neighbor").</li>
<li><strong>Cost control.</strong> Every LLM call, SMS (≈$0.008–0.05 each) or map lookup costs money, so a limit is also a budget.</li>
<li><strong>Abuse and security.</strong> Think of credential stuffing (limit login attempts per IP <em>and</em> per username), scraping, enumeration, and OTP/SMS pumping fraud.</li>
<li><strong>Commercial tiers.</strong> Free gets 60 req/min and pro gets 1,000. Here the limiter is part of the product.</li>
</ul>
<p>Whatever the reason, you have three decisions to make. The first is the <strong>key</strong>, meaning who is being counted: an API key, a user id, a tenant, an IP, an IP plus a route, or everybody together. The second is the <strong>unit</strong>, meaning what is counted. Usually it's requests, but it can also be bytes, tokens (LLM APIs limit tokens/min) or cost points (GitHub's GraphQL API charges by the complexity of the query). The third is the <strong>window</strong>, the time over which you count.</p>
<p>Two limits with different windows often live side by side. A <strong>quota</strong>, such as 10,000/day, is about billing. A <strong>throttle</strong>, such as 20/s, is about protection. Most APIs need both.</p>
<blockquote>💡 Real world: GitHub's REST API allows 5,000 req/hour per token, Stripe allows 100 requests per second per account in live mode (with lower limits on some endpoints), and OpenAI and Anthropic limit both requests/min and tokens/min per tier. Read your providers' limits before you design, and publish your own.</blockquote>
<p>"100 requests per minute" sounds like one rule. It turns out that there are several ways to count it, and they don't agree.</p>`,
        he: `<p>הסיפור שלנו הוא הסיבה הראשונה, אבל יש עוד, וכל אחת מובילה למגבלה אחרת:</p>
<ul>
<li><strong>הגנה על קיבולת.</strong> ה-DB מחזיק 5,000 QPS, ולולאה באגית אחת ששולחת 50,000 לא אמורה להפיל את כולם.</li>
<li><strong>הוגנות.</strong> במערכת multi-tenant, אסור ש-import של לקוח A ירעיב את התעבורה האינטראקטיבית של לקוח B (ה-"noisy neighbor").</li>
<li><strong>שליטה בעלויות.</strong> כל קריאה ל-LLM, כל SMS (בערך $0.008 עד $0.05) וכל שאילתת מפות עולים כסף, ולכן מגבלה היא גם תקציב.</li>
<li><strong>ניצול לרעה ואבטחה.</strong> למשל credential stuffing (מגבילים ניסיונות login לפי IP <em>וגם</em> לפי שם משתמש), scraping, enumeration והונאות של OTP/SMS pumping.</li>
<li><strong>Tiers מסחריים.</strong> חינם מקבל 60 בקשות לדקה, ו-pro מקבל 1,000. כאן ה-limiter הוא חלק מהמוצר.</li>
</ul>
<p>לא משנה מה הסיבה, יש לך שלוש החלטות. הראשונה היא ה-<strong>key</strong>, כלומר את מי סופרים: API key, מזהה משתמש, tenant, כתובת IP, IP יחד עם route, או את כולם ביחד. השנייה היא ה<strong>יחידה</strong>, כלומר מה סופרים. בדרך כלל סופרים בקשות, אבל אפשר גם bytes, tokens (ב-APIs של LLM מגבילים tokens לדקה) או נקודות עלות (ה-GraphQL API של GitHub גובה לפי מורכבות ה-query). השלישית היא ה<strong>חלון</strong>, הזמן שעליו סופרים.</p>
<p>שתי מגבלות עם חלונות שונים חיות הרבה פעמים זו לצד זו. <strong>Quota</strong>, למשל 10,000 ליום, קשורה לחיוב. <strong>Throttle</strong>, למשל 20 לשנייה, קשור להגנה. רוב ה-APIs צריכים את שתיהן.</p>
<blockquote>💡 מהשטח: ה-REST API של GitHub מאפשר 5,000 בקשות לשעה לכל token, ב-Stripe מותרות 100 בקשות לשנייה לכל חשבון ב-live mode (ויש endpoints עם מגבלה נמוכה יותר), ואצל OpenAI ו-Anthropic מגבילים גם בקשות לדקה וגם tokens לדקה לכל tier. קרא את המגבלות של הספקים לפני שאתה מתכנן, ופרסם את שלך.</blockquote>
<p>"100 בקשות לדקה" נשמע כמו כלל אחד. מתברר שיש כמה דרכים לספור את זה, והן לא מסכימות ביניהן.</p>`
      }
    },
    {
      h: { en: "Six ways to count to 100", he: "שש דרכים לספור עד 100" },
      body: {
        en: `<p>The naive way is a counter that resets every minute. A client sends 100 requests at 0:59 and another 100 at 1:00, and both groups pass. You promised 100 a minute, and 200 arrived within about a second. The other algorithms fix that boundary. In the table, compare the "Bursts" column first:</p>
<table>
<tr><th>Algorithm</th><th>How</th><th>Memory/key</th><th>Bursts</th><th>Weakness</th></tr>
<tr><td><strong>Fixed window</strong></td><td><code>INCR rl:{key}:{minute}</code>, reject if &gt; N</td><td>1 counter</td><td>Up to 2N at window edges</td><td>Boundary spike</td></tr>
<tr><td><strong>Sliding log</strong></td><td>Store each request timestamp (sorted set), count those in last W</td><td>N timestamps</td><td>Exact</td><td>Memory-heavy at high limits</td></tr>
<tr><td><strong>Sliding window counter</strong></td><td><code>prev × (1 − elapsed/W) + curr</code></td><td>2 counters</td><td>Smoothed approximation</td><td>Assumes uniform prev window (0.003% of requests misjudged in Cloudflare's test)</td></tr>
<tr><td><strong>Token bucket</strong></td><td>Bucket of capacity B refills at r/s; each request takes 1 token</td><td>tokens + timestamp</td><td>Allows bursts up to B</td><td>Two knobs to tune</td></tr>
<tr><td><strong>Leaky bucket</strong></td><td>Queue drains at fixed r/s; overflow rejected</td><td>queue</td><td>Smooths to a constant rate</td><td>Adds latency (queuing)</td></tr>
<tr><td><strong>GCRA</strong></td><td>Store one "theoretical arrival time" TAT; allow if now ≥ TAT − burst</td><td>1 timestamp</td><td>Like token bucket</td><td>Less intuitive math</td></tr>
</table>
<p>If you need to choose without thinking for long, take a <strong>token bucket</strong>. It gives a steady rate plus an allowance for short bursts, which is what most APIs want. A leaky bucket fits the opposite case, when whoever is behind you needs a perfectly smooth rate. GCRA gives the behavior of a token bucket for the price of one timestamp per key.</p>
<p>It doesn't even need a timer that adds tokens. In the code, look at what happens at the beginning of <code>allow</code>:</p>
<pre># token bucket, lazily refilled (no background timer needed)
import time
class TokenBucket:
    def __init__(self, rate_per_s: float, capacity: int):
        self.rate, self.cap = rate_per_s, capacity
        self.tokens, self.ts = float(capacity), time.monotonic()
    def allow(self, cost: float = 1.0) -&gt; bool:
        now = time.monotonic()
        self.tokens = min(self.cap, self.tokens + (now - self.ts) * self.rate)
        self.ts = now
        if self.tokens &gt;= cost:
            self.tokens -= cost
            return True
        return False

# sliding window counter estimate
def sliding_allowed(prev_count, curr_count, elapsed_in_window, window, limit):
    est = prev_count * (1 - elapsed_in_window / window) + curr_count
    return est &lt; limit</pre>
<p>The bucket is refilled only when somebody asks. It calculates how much time passed, adds the tokens that would have accumulated, and never goes above the capacity. The <code>cost</code> parameter lets an expensive request take more than one token. The second function is the sliding window counter: 15 seconds into a one-minute window, it still counts 75% of the previous minute, so there is no boundary to abuse.</p>
<blockquote>💡 Real world: AWS API Gateway and most cloud APIs use a token bucket ("rate" + "burst"), and so does Stripe. NGINX <code>limit_req</code> is a leaky bucket, and <code>burst=</code> with <code>nodelay</code> makes it behave much like a token bucket. redis-cell implements GCRA. Cloudflare uses sliding window counters at the edge, and in its own test on 400 million requests only 0.003% were wrongly allowed or limited.</blockquote>
<p>This class keeps its state in the memory of one process. Your API runs in 30 of them.</p>`,
        he: `<p>הדרך הנאיבית היא מונה שמתאפס בכל דקה. client שולח 100 בקשות ב-0:59 ועוד 100 ב-1:00, ושתי הקבוצות עוברות. הבטחת 100 לדקה, והגיעו 200 בתוך שנייה בערך. שאר האלגוריתמים מתקנים את הגבול הזה. בטבלה, השווה קודם את העמודה "פיקים":</p>
<table>
<tr><th>אלגוריתם</th><th>איך</th><th>זיכרון ל-key</th><th>פיקים</th><th>חולשה</th></tr>
<tr><td><strong>Fixed window</strong></td><td><code>INCR rl:{key}:{minute}</code>, דוחים אם &gt; N</td><td>מונה 1</td><td>עד 2N בקצוות החלון</td><td>קפיצה בגבול החלון</td></tr>
<tr><td><strong>Sliding log</strong></td><td>שומרים timestamp לכל בקשה (sorted set), סופרים את אלה שב-W האחרון</td><td>N timestamps</td><td>מדויק</td><td>כבד בזיכרון במגבלות גבוהות</td></tr>
<tr><td><strong>Sliding window counter</strong></td><td><code>prev × (1 − elapsed/W) + curr</code></td><td>2 מונים</td><td>קירוב מוחלק</td><td>מניח חלון קודם אחיד (בבדיקה של Cloudflare רק 0.003% מהבקשות סווגו לא נכון)</td></tr>
<tr><td><strong>Token bucket</strong></td><td>דלי בקיבולת B שמתמלא ב-r לשנייה; כל בקשה לוקחת token</td><td>tokens + timestamp</td><td>מאפשר פיקים עד B</td><td>שני כפתורים לכוונון</td></tr>
<tr><td><strong>Leaky bucket</strong></td><td>תור שמתרוקן בקצב קבוע r; גלישה נדחית</td><td>תור</td><td>מחליק לקצב קבוע</td><td>מוסיף latency (המתנה בתור)</td></tr>
<tr><td><strong>GCRA</strong></td><td>שומרים "זמן הגעה תאורטי" TAT אחד; מאשרים אם now ≥ TAT − burst</td><td>timestamp אחד</td><td>כמו token bucket</td><td>מתמטיקה פחות אינטואיטיבית</td></tr>
</table>
<p>אם צריך לבחור בלי לחשוב הרבה, קח <strong>token bucket</strong>. הוא נותן קצב קבוע ועוד מרווח לפיקים קצרים, וזה מה שרוב ה-APIs רוצים. Leaky bucket מתאים למקרה ההפוך, כשמי שעומד מאחוריך צריך קצב חלק לגמרי. GCRA נותן התנהגות של token bucket במחיר של timestamp אחד לכל key.</p>
<p>הוא אפילו לא צריך טיימר שמוסיף tokens. בקוד, הסתכל מה קורה בתחילת <code>allow</code>:</p>
<pre># token bucket, lazily refilled (no background timer needed)
import time
class TokenBucket:
    def __init__(self, rate_per_s: float, capacity: int):
        self.rate, self.cap = rate_per_s, capacity
        self.tokens, self.ts = float(capacity), time.monotonic()
    def allow(self, cost: float = 1.0) -&gt; bool:
        now = time.monotonic()
        self.tokens = min(self.cap, self.tokens + (now - self.ts) * self.rate)
        self.ts = now
        if self.tokens &gt;= cost:
            self.tokens -= cost
            return True
        return False

# sliding window counter estimate
def sliding_allowed(prev_count, curr_count, elapsed_in_window, window, limit):
    est = prev_count * (1 - elapsed_in_window / window) + curr_count
    return est &lt; limit</pre>
<p>הדלי מתמלא רק כשמישהו שואל. הוא מחשב כמה זמן עבר, מוסיף את ה-tokens שהיו נצברים, ואף פעם לא עובר את הקיבולת. הפרמטר <code>cost</code> מאפשר לבקשה יקרה לקחת יותר מ-token אחד. הפונקציה השנייה היא ה-sliding window counter: כשעברו 15 שניות מחלון של דקה, היא עדיין סופרת 75% מהדקה הקודמת, ולכן אין גבול שאפשר לנצל.</p>
<blockquote>💡 מהשטח: AWS API Gateway ורוב ה-APIs בענן משתמשים ב-token bucket ("rate" ועוד "burst"), וכך גם Stripe. הפקודה <code>limit_req</code> של NGINX היא leaky bucket, ו-<code>burst=</code> עם <code>nodelay</code> גורמים לה להתנהג כמעט כמו token bucket. המודול redis-cell מממש GCRA. אצל Cloudflare משתמשים ב-sliding window counters בקצה, ובבדיקה שלהם על 400 מיליון בקשות רק 0.003% אושרו או נחסמו בטעות.</blockquote>
<p>המחלקה הזאת שומרת את ה-state בזיכרון של process אחד. ה-API שלך רץ ב-30 כאלה.</p>`
      }
    },
    {
      h: { en: "One limit, 30 pods: sharing the count with Redis", he: "מגבלה אחת, 30 pods: לחלוק את הספירה עם Redis" },
      body: {
        en: `<p>If each pod allows 100/s from its own memory, the real limit is 3,000/s, and it changes every time the autoscaler adds a pod. There are three ways to fix that:</p>
<ul>
<li>A <strong>central store</strong>. All pods ask Redis, and a Lua script makes the check atomic. It's one round trip, ~0.3 ms in the same region.</li>
<li>A <strong>local limiter with limit/N</strong>. Each pod gets its share, rebalanced as pods come and go. It's cheap and approximate.</li>
<li>A <strong>hybrid</strong>. Each pod leases a batch of tokens from a central service and spends it locally. This is what you can build with the global rate limit service of Envoy (Lyft's ratelimit).</li>
</ul>
<p>The central store is the common choice. This is the same token bucket as before, but it runs inside Redis:</p>
<pre>-- token_bucket.lua  KEYS[1]=bucket  ARGV: rate_per_s, capacity, now_ms, cost
local rate, cap = tonumber(ARGV[1]), tonumber(ARGV[2])
local now, cost = tonumber(ARGV[3]), tonumber(ARGV[4])
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or cap
local ts     = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)
local allowed = 0
if tokens &gt;= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000) + 1000)
return { allowed, math.floor(tokens) }</pre>
<p>Why Lua, and not a read followed by a write from the application? Because between the read and the write another pod could read the same number, and both would spend the last token. Redis runs a script from start to end with nothing in between. <code>PEXPIRE</code> deletes buckets that nobody uses, once they would be full again anyway.</p>
<p>In the call, the key comes before the comma, and after it the rate, capacity, time and cost:</p>
<pre>redis-cli --eval token_bucket.lua rl:apikey:abc123 , 10 20 1763035200123 1
1) (integer) 1      # allowed
2) (integer) 19     # tokens left</pre>
<p>The first number says that the request is allowed, and the second that 19 tokens of 20 are left.</p>
<p>Before production, three decisions are still open. Whose clock do you use? Take one source consistently, for example Redis <code>TIME</code>, because the clocks of the pods aren't identical. How does it grow? Spread the keys over a Redis Cluster, with hash tags if one script touches several keys. And what happens when Redis is down? For a regular API choose fail-open: keep serving, and accept the risk of overload. For login, SMS and payments, where abuse is expensive, choose fail-closed.</p>
<blockquote>⚠️ Production tip: one giant tenant is a hot key, and it can make a single Redis shard the bottleneck. Filter locally first, split the key into sub-buckets, or let each pod remember "this key is blocked until T" and not ask again.</blockquote>
<p>The limiter works. Where do we put it, and what does the client see when the answer is no?</p>`,
        he: `<p>אם כל pod מאשר 100 לשנייה מהזיכרון שלו, המגבלה האמיתית היא 3,000 לשנייה, והיא משתנה בכל פעם שה-autoscaler מוסיף pod. יש שלוש דרכים לתקן את זה:</p>
<ul>
<li><strong>Store מרכזי.</strong> כל ה-pods שואלים את Redis, ו-Lua script הופך את הבדיקה לאטומית. זה סבב אחד, בערך 0.3 ms באותו region.</li>
<li><strong>Limiter מקומי עם limit/N.</strong> כל pod מקבל את החלק שלו, והחלוקה מתעדכנת כש-pods נוספים או נעלמים. זה זול ומקורב.</li>
<li><strong>היברידי.</strong> כל pod חוכר מנה של tokens משירות מרכזי ומבזבז אותה מקומית. את זה אפשר לבנות עם ה-global rate limit service של Envoy (ה-ratelimit של Lyft).</li>
</ul>
<p>ה-store המרכזי הוא הבחירה הנפוצה. זה אותו token bucket מקודם, אבל הוא רץ בתוך Redis:</p>
<pre>-- token_bucket.lua  KEYS[1]=bucket  ARGV: rate_per_s, capacity, now_ms, cost
local rate, cap = tonumber(ARGV[1]), tonumber(ARGV[2])
local now, cost = tonumber(ARGV[3]), tonumber(ARGV[4])
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or cap
local ts     = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)
local allowed = 0
if tokens &gt;= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000) + 1000)
return { allowed, math.floor(tokens) }</pre>
<p>למה Lua, ולא קריאה ואחריה כתיבה מהאפליקציה? כי בין הקריאה לכתיבה pod אחר יכול לקרוא את אותו מספר, ואז שניהם יבזבזו את ה-token האחרון. Redis מריץ script מההתחלה ועד הסוף בלי שום דבר באמצע. הפקודה <code>PEXPIRE</code> מוחקת דליים שאף אחד לא משתמש בהם, אחרי שהם ממילא היו מתמלאים שוב.</p>
<p>בקריאה, ה-key בא לפני הפסיק, ואחריו הקצב, הקיבולת, הזמן והעלות:</p>
<pre>redis-cli --eval token_bucket.lua rl:apikey:abc123 , 10 20 1763035200123 1
1) (integer) 1      # allowed
2) (integer) 19     # tokens left</pre>
<p>המספר הראשון אומר שהבקשה אושרה, והשני אומר שנשארו 19 מתוך 20 tokens.</p>
<p>לפני פרודקשן נשארו שלוש החלטות. באיזה שעון משתמשים? קח מקור אחד באופן עקבי, למשל <code>TIME</code> של Redis, כי השעונים של ה-pods לא זהים. איך זה גדל? מפזרים את ה-keys על Redis Cluster, עם hash tags אם script אחד נוגע בכמה keys. ומה קורה כש-Redis למטה? ל-API רגיל בחר fail-open: ממשיכים לשרת, ומקבלים את הסיכון לעומס. ל-login, ל-SMS ולתשלומים, ששם ניצול לרעה יקר, בחר fail-closed.</p>
<blockquote>⚠️ טיפ לפרודקשן: tenant ענק אחד הוא hot key, והוא יכול להפוך shard אחד של Redis לצוואר בקבוק. סנן קודם מקומית, פצל את ה-key ל-sub-buckets, או תן לכל pod לזכור "ה-key הזה חסום עד T" ולא לשאול שוב.</blockquote>
<p>ה-limiter עובד. איפה שמים אותו, ומה ה-client רואה כשהתשובה היא לא?</p>`
      }
    },
    {
      h: { en: "Where to stand, and how to say no", he: "איפה לעמוד, ואיך להגיד לא" },
      body: {
        en: `<p>One limiter isn't enough, because each layer knows something different. The edge sees only an IP, the gateway already knows the customer, and only the service knows which endpoint is expensive. Read the table from top to bottom, the way a request travels:</p>
<table>
<tr><th>Layer</th><th>Limits</th><th>Example</th></tr>
<tr><td>Edge / CDN / WAF</td><td>Per-IP floods, bots, L7 DDoS</td><td>Cloudflare rate limiting rules, AWS WAF rate-based rule (5 min window by default)</td></tr>
<tr><td>API gateway / ingress</td><td>Per API key / tenant / plan</td><td>Kong, Apigee, AWS API Gateway usage plans, NGINX <code>limit_req</code></td></tr>
<tr><td>Service</td><td>Per-user business rules, expensive endpoints, concurrency</td><td>"5 password resets/hour", "max 2 concurrent exports per tenant"</td></tr>
<tr><td>Before each dependency</td><td>Protect DB / downstream / vendor quotas</td><td>Client-side limiter to stay under Twilio's 100 msg/s</td></tr>
</table>
<p>The earlier you reject, the cheaper it is, and the later you reject, the more precise you can be. That's why a flood is stopped at the edge and "2 exports per tenant" inside the service. In the last row <em>you</em> are the client, and you limit yourself before the vendor does.</p>
<p>A good refusal tells the client when to come back. Find that line:</p>
<pre>HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Policy: "default";q=100;w=60
RateLimit: "default";r=0;t=12
Content-Type: application/problem+json

{"type":"https://api.example.com/errors/rate-limited","title":"Too many requests",
 "detail":"Limit 100 requests per 60s for key ak_...c123. Retry in 12s."}</pre>
<p><code>Retry-After: 12</code> is the most important line. Without it clients guess, and they usually guess "now". The two <code>RateLimit</code> headers describe the policy (100 requests in 60 seconds) and what is left of it (0, for another 12 seconds). They come from an IETF draft that is meant to replace the older trio <code>X-RateLimit-Limit/Remaining/Reset</code>, which GitHub and many others still send.</p>
<p>Choose the status code by whose problem it is. <strong>429</strong> means that this client exceeded its limit. <strong>503</strong> with Retry-After means that <em>you</em> are overloaded, whoever the client is.</p>
<p>And this is how it looks in NGINX, in one directive that defines the limit and one that uses it:</p>
<pre># NGINX: 10 r/s per IP, burst 20 served immediately, excess -&gt; 429
limit_req_zone $binary_remote_addr zone=perip:10m rate=10r/s;
server {
  location /api/ {
    limit_req zone=perip burst=20 nodelay;
    limit_req_status 429;
  }
}</pre>
<p>Each IP gets 10 requests per second. <code>burst=20 nodelay</code> lets up to 20 extra ones through immediately instead of queueing them, and beyond that the answer is 429 (the NGINX default is 503, which is why we set it).</p>
<p>Until now every request counted as one. That is also the weak point.</p>`,
        he: `<p>limiter אחד לא מספיק, כי כל שכבה יודעת משהו אחר. הקצה רואה רק IP, ה-gateway כבר מכיר את הלקוח, ורק השירות יודע איזה endpoint יקר. קרא את הטבלה מלמעלה למטה, כמו הדרך שהבקשה עושה:</p>
<table>
<tr><th>שכבה</th><th>מה מגבילים</th><th>דוגמה</th></tr>
<tr><td>Edge / CDN / WAF</td><td>הצפות לפי IP, בוטים, DDoS ב-L7</td><td>Cloudflare rate limiting rules, AWS WAF rate-based rule (ברירת המחדל היא חלון של 5 דקות)</td></tr>
<tr><td>API gateway / ingress</td><td>לפי API key / tenant / תוכנית</td><td>Kong, Apigee, usage plans ב-AWS API Gateway, NGINX <code>limit_req</code></td></tr>
<tr><td>Service</td><td>חוקים עסקיים למשתמש, endpoints יקרים, concurrency</td><td>"5 איפוסי סיסמה לשעה", "מקסימום 2 exports במקביל ל-tenant"</td></tr>
<tr><td>לפני כל תלות</td><td>הגנה על DB / downstream / quotas של ספקים</td><td>Limiter בצד ה-client כדי להישאר מתחת ל-100 הודעות לשנייה של Twilio</td></tr>
</table>
<p>ככל שדוחים מוקדם יותר זה זול יותר, וככל שדוחים מאוחר יותר אפשר לדייק יותר. לכן הצפה עוצרים בקצה, ו"2 exports לכל tenant" בודקים בתוך השירות. בשורה האחרונה <em>אתה</em> ה-client, ואתה מגביל את עצמך לפני שהספק עושה את זה.</p>
<p>סירוב טוב אומר ל-client מתי לחזור. מצא את השורה הזאת:</p>
<pre>HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Policy: "default";q=100;w=60
RateLimit: "default";r=0;t=12
Content-Type: application/problem+json

{"type":"https://api.example.com/errors/rate-limited","title":"Too many requests",
 "detail":"Limit 100 requests per 60s for key ak_...c123. Retry in 12s."}</pre>
<p>השורה הכי חשובה היא <code>Retry-After: 12</code>. בלעדיה clients מנחשים, ובדרך כלל הם מנחשים "עכשיו". שני ה-headers של <code>RateLimit</code> מתארים את המדיניות (100 בקשות ב-60 שניות) ואת מה שנשאר ממנה (0, לעוד 12 שניות). הם מגיעים מטיוטה של IETF שאמורה להחליף את השלישייה הישנה <code>X-RateLimit-Limit/Remaining/Reset</code>, ש-GitHub ורבים אחרים עדיין שולחים.</p>
<p>בחר את קוד הסטטוס לפי השאלה של מי הבעיה. <strong>429</strong> אומר שה-client הזה חרג מהמגבלה שלו. <strong>503</strong> עם Retry-After אומר ש<em>אתה</em> בעומס, לא משנה מי ה-client.</p>
<p>וככה זה נראה ב-NGINX, עם directive אחד שמגדיר את המגבלה ואחד שמשתמש בה:</p>
<pre># NGINX: 10 r/s per IP, burst 20 served immediately, excess -&gt; 429
limit_req_zone $binary_remote_addr zone=perip:10m rate=10r/s;
server {
  location /api/ {
    limit_req zone=perip burst=20 nodelay;
    limit_req_status 429;
  }
}</pre>
<p>כל IP מקבל 10 בקשות לשנייה. ההגדרה <code>burst=20 nodelay</code> מעבירה מיד עד 20 בקשות נוספות במקום להכניס אותן לתור, ומעבר לזה התשובה היא 429 (ברירת המחדל של NGINX היא 503, ולכן הגדרנו את זה).</p>
<p>עד עכשיו כל בקשה נספרה כאחת. זאת גם נקודת החולשה.</p>`
      }
    },
    {
      h: { en: "When counting requests isn't enough: concurrency limits and load shedding", he: "כשלספור בקשות לא מספיק: concurrency limits ו-load shedding" },
      body: {
        en: `<p>100 req/s of 5 ms lookups is easy. 100 req/s of 3-second reports melts you. The rate is the same, so when the cost of a request varies, the rate is the wrong unit. What you want to limit is the work that is open <em>right now</em>. This is a <strong>concurrency limit</strong>, implemented with a semaphore (also called a bulkhead). By Little's law, in-flight = throughput × latency. If the latency goes up and the number in flight is fixed, fewer requests get in per second, without anybody changing a setting.</p>
<p>What number do you put there? You can let the system find it. <strong>Adaptive concurrency</strong> (Netflix <code>concurrency-limits</code>, or the adaptive concurrency filter of Envoy) measures latency. As long as it stays near the minimum the limit grows, and when queues start to build it shrinks, in the style of TCP-Vegas/AIMD.</p>
<p>When you're overloaded anyway, choose what to lose. <strong>Load shedding by priority</strong> drops the least important traffic first: background sync &lt; prefetch &lt; browsing &lt; checkout &lt; health checks. Reject early and cheaply, because a rejected request should cost ~1% of a served one. <strong>Deadline propagation</strong> (gRPC deadlines) adds one more saving: if the caller has already given up, drop the work, since nobody is waiting for it.</p>
<p>Now look from the other side, when the limit belongs to somebody else. A good client reads the limit headers and paces itself with its own token bucket, set slightly below the limit. On 429 it backs off with jitter and honors Retry-After. It batches requests, caches responses, and doesn't fire all of its scheduled jobs at :00.</p>
<blockquote>💡 Real world: in the "client-side throttling" of Google SRE, each client tracks its own accept ratio and rejects locally with probability max(0, (requests − K×accepts)/(requests+1)). An overloaded backend stops receiving traffic that it would reject anyway. More on this in <a href="#/lesson/staff-overload-metastable">overload and metastable failures</a>.</blockquote>
<p>So what would have happened on that Sunday? The gateway counts by API key with a token bucket in Redis. The import spends its burst in the first moments, and from then on almost everything it sends gets a 429 with a Retry-After. The other customers don't notice, and the database never sees the 50,000.</p>
<p>Remember it as "bucket for bursts, window for fairness, semaphore for slowness", and always tell the client when to come back. The next lesson to read is <a href="#/lesson/pr-third-party-deps">depending on third-party providers</a>, where you're the client on the other side of someone else's limiter.</p>`,
        he: `<p>100 בקשות לשנייה של lookups שלוקחים 5 ms זה קל. 100 בקשות לשנייה של דוחות שלוקחים 3 שניות ממיס אותך. הקצב זהה, ולכן כשעלות הבקשה משתנה, קצב הוא היחידה הלא נכונה. מה שאתה רוצה להגביל הוא העבודה שפתוחה <em>ברגע זה</em>. לזה קוראים <strong>concurrency limit</strong>, ומממשים אותו עם semaphore (נקרא גם bulkhead). לפי חוק Little, מספר הבקשות באוויר שווה ל-throughput כפול ה-latency. אם ה-latency עולה והמספר באוויר קבוע, פחות בקשות נכנסות בכל שנייה, בלי שאף אחד שינה הגדרה.</p>
<p>איזה מספר שמים שם? אפשר לתת למערכת למצוא אותו. <strong>Adaptive concurrency</strong> (הספרייה <code>concurrency-limits</code> של Netflix, או ה-adaptive concurrency filter של Envoy) מודד latency. כל עוד הוא קרוב למינימום המגבלה גדלה, וכשתורים מתחילים להיבנות היא קטנה, בסגנון TCP-Vegas/AIMD.</p>
<p>כשאתה בעומס בכל זאת, בחר על מה לוותר. <strong>Load shedding לפי עדיפות</strong> זורק קודם את התעבורה הכי פחות חשובה. הסדר, מהראשון שזורקים ועד האחרון: סנכרון ברקע, prefetch, גלישה, checkout, ובסוף health checks. דחה מוקדם ובזול, כי בקשה שנדחתה צריכה לעלות בערך 1% מבקשה שקיבלה שירות. <strong>Deadline propagation</strong> (gRPC deadlines) מוסיף עוד חיסכון: אם ה-caller כבר ויתר, זרוק את העבודה, כי אף אחד לא מחכה לה.</p>
<p>עכשיו הסתכל מהצד השני, כשהמגבלה שייכת למישהו אחר. client טוב קורא את ה-headers של המגבלה ומווסת את עצמו עם token bucket משלו, מעט מתחת למגבלה. על 429 הוא עושה backoff עם jitter ומכבד Retry-After. הוא מאגד בקשות ל-batch, שומר תשובות ב-cache, ולא יורה את כל ה-jobs המתוזמנים שלו בדקה :00.</p>
<blockquote>💡 מהשטח: ב-"client-side throttling" של Google SRE כל client עוקב אחרי יחס הקבלה שלו ודוחה מקומית בהסתברות <code>max(0, (requests − K×accepts)/(requests+1))</code>. כך backend בעומס מפסיק לקבל תעבורה שממילא היה דוחה. עוד על זה בשיעור על <a href="#/lesson/staff-overload-metastable">עומס וכשלים metastable</a>.</blockquote>
<p>אז מה היה קורה ביום ראשון ההוא? ה-gateway סופר לפי API key עם token bucket ב-Redis. ה-import מבזבז את ה-burst שלו ברגעים הראשונים, ומשם כמעט כל מה שהוא שולח מקבל 429 עם Retry-After. שאר הלקוחות לא מרגישים, וה-database לא רואה את ה-50,000.</p>
<p>זכור את זה כ"דלי לפיקים, חלון להוגנות, semaphore לאיטיות", ותמיד תגיד ל-client מתי לחזור. השיעור הבא שכדאי לקרוא הוא <a href="#/lesson/pr-third-party-deps">תלות בספקים חיצוניים</a>, ששם אתה ה-client בצד השני של limiter של מישהו אחר.</p>`
      }
    }
  ],
  diagram: `internet ─▶ [CDN/WAF: per-IP 2000/5min] ─▶ [Gateway: per API key, token bucket r=100/s b=200]
                                                 │  Redis+Lua shared state (fail-open)
                                                 ▼
                         [Service: concurrency limit 64 in-flight, priority shedding]
                                │                          │
                       [limiter 4000 QPS]          [client-side limiter 90/s]
                                ▼                          ▼
                             Postgres              Twilio (limit 100/s)
  reject = 429 + Retry-After (client over limit)   |  503 + Retry-After (we are overloaded)`,
  handsOn: [
    { cmd: "for i in $(seq 1 30); do curl -s -o /dev/null -w '%{http_code} ' http://localhost:8080/api/; done",
      what: { en: "Hammer an NGINX endpoint with limit_req configured: watch 200s turn into 429s once the burst is used up.", he: "מפציצים endpoint של NGINX עם limit_req: רואים איך 200 הופכים ל-429 אחרי שה-burst נגמר." } },
    { cmd: "curl -sI https://api.github.com/rate_limit | grep -i ratelimit",
      what: { en: "See a real provider's limit headers: x-ratelimit-limit, -remaining, -used, -reset (epoch seconds).", he: "רואים את ה-headers של ספק אמיתי: x-ratelimit-limit, -remaining, -used, -reset (שניות epoch)." } },
    { cmd: "redis-cli --eval token_bucket.lua rl:apikey:abc123 , 10 20 $(date +%s%3N) 1",
      what: { en: "Run the Lua token bucket repeatedly; tokens drop by 1 per call and refill at 10/s. Try cost=5 for an expensive endpoint.", he: "מריצים את ה-token bucket ב-Lua שוב ושוב; ה-tokens יורדים ב-1 בכל קריאה ומתמלאים ב-10 לשנייה. נסה cost=5 ל-endpoint יקר." } },
    { cmd: "hey -z 20s -q 50 -c 10 http://localhost:8080/api/orders",
      what: { en: "Load-test at a controlled rate (10 workers × 50 qps) and check the status-code distribution and latency histogram hey prints.", he: "בדיקת עומס בקצב מבוקר (10 workers × 50 qps) ובודקים את התפלגות קודי הסטטוס וה-histogram של ה-latency ש-hey מדפיס." } }
  ],
  mnemonic: { en: "\"Bucket for bursts, window for fairness, semaphore for slowness — answer 429 and say when.\"", he: "\"דלי לפיקים, חלון להוגנות, semaphore לאיטיות — עונים 429 ואומרים מתי.\"" },
  pitfalls: [
    { en: "Per-pod in-memory limits in an autoscaled fleet: the effective limit silently grows with replica count.", he: "מגבלות בזיכרון של כל pod בצי עם autoscaling: המגבלה האפקטיבית גדלה בשקט עם מספר ה-replicas." },
    { en: "Rate-limiting login only per IP: attackers rotate through thousands of residential IPs. Also limit per username/account and per device fingerprint.", he: "להגביל login רק לפי IP: תוקפים מחליפים אלפי IPs ביתיים. מגבילים גם לפי שם משתמש/חשבון ולפי טביעת מכשיר." },
    { en: "Returning 429 without Retry-After — clients guess, retry immediately, and you get a retry storm against an already-limited key.", he: "להחזיר 429 בלי Retry-After — ה-clients מנחשים, עושים retry מיד, ומקבלים retry storm על key שכבר מוגבל." },
    { en: "Limiting only requests/s for endpoints with wildly different cost (search vs export) — use cost-weighted tokens or concurrency limits.", he: "להגביל רק בקשות לשנייה ל-endpoints עם עלות שונה מאוד (חיפוש מול export) — משתמשים ב-tokens משוקללים לפי עלות או ב-concurrency limits." }
  ],
  interview: [
    { q: { en: "Design a rate limiter for a public API with free and paid tiers across 3 regions.", he: "תכנן rate limiter ל-API ציבורי עם tiers חינמי ובתשלום על פני 3 regions." },
      a: { en: "Key = API key; policy from the plan (cached config). Token bucket per key in a regional Redis cluster via Lua (sub-ms), enforced at the gateway. Per-region limits = global/3 or dynamic shares synced every few seconds — exact global counting across regions costs 50–150 ms per request, not worth it. Fail-open on Redis errors with a local fallback limiter. Return 429 + Retry-After + RateLimit headers. Separate daily quotas counted async for billing. Edge WAF per-IP limits against floods, and metrics on rejections per key to spot abuse or customers who need an upgrade.", he: "Key = API key; ה-policy מהתוכנית (config ב-cache). Token bucket לכל key ב-Redis cluster אזורי דרך Lua (פחות ממילישנייה), נאכף ב-gateway. מגבלה לכל region = גלובלי/3 או נתחים דינמיים שמסונכרנים כל כמה שניות — ספירה גלובלית מדויקת בין regions עולה 50–150ms לבקשה, לא שווה. Fail-open בשגיאות Redis עם limiter מקומי כגיבוי. מחזירים 429 + Retry-After + RateLimit headers. Quotas יומיות נפרדות שנספרות async לחיוב. מגבלות WAF לפי IP בקצה נגד הצפות, ו-metrics על דחיות לפי key כדי לזהות ניצול לרעה או לקוחות שצריכים שדרוג." } },
    { q: { en: "Token bucket vs leaky bucket — when would you choose each?", he: "Token bucket מול leaky bucket — מתי תבחר כל אחד?" },
      a: { en: "Token bucket when you want to allow short bursts but cap the average (APIs, user actions). Leaky bucket when the downstream needs a smooth constant rate and you'd rather queue than reject (sending to an SMS provider at exactly 100/s, network traffic shaping).", he: "Token bucket כשרוצים לאפשר פיקים קצרים אבל להגביל את הממוצע (APIs, פעולות משתמש). Leaky bucket כשה-downstream צריך קצב קבוע וחלק ועדיף להכניס לתור מאשר לדחות (שליחה לספק SMS בדיוק 100 לשנייה, traffic shaping ברשת)." } }
  ],
  quiz: [
    { q: { en: "A fixed window limiter allows 100 req/min. What's the worst-case burst?", he: "Fixed window limiter מאפשר 100 בקשות לדקה. מה הפיק הגרוע ביותר?" },
      options: [ { en: "100 in a minute", he: "100 בדקה" }, { en: "~200 within a couple of seconds around the window boundary", he: "~200 תוך כמה שניות סביב גבול החלון" }, { en: "50", he: "50" }, { en: "Unlimited", he: "בלי הגבלה" } ],
      answer: 1, explain: { en: "100 at 0:59 and 100 at 1:00 both pass — the classic boundary problem sliding windows fix.", he: "100 ב-0:59 ו-100 ב-1:00 עוברים שניהם — בעיית הגבול הקלאסית ש-sliding windows פותרים." } },
    { q: { en: "Which algorithm stores only one timestamp per key and behaves like a token bucket?", he: "איזה אלגוריתם שומר רק timestamp אחד ל-key ומתנהג כמו token bucket?" },
      options: [ { en: "Sliding log", he: "Sliding log" }, { en: "GCRA", he: "GCRA" }, { en: "Fixed window", he: "Fixed window" }, { en: "Leaky bucket queue", he: "Leaky bucket queue" } ],
      answer: 1, explain: { en: "GCRA tracks a theoretical arrival time — minimal state, token-bucket semantics.", he: "GCRA עוקב אחרי זמן הגעה תאורטי — state מינימלי, סמנטיקה של token bucket." } },
    { q: { en: "Your Redis used by the limiter is down. What should the login endpoint do?", he: "ה-Redis של ה-limiter נפל. מה ה-endpoint של login צריך לעשות?" },
      options: [ { en: "Fail-open: allow everything", he: "Fail-open: לאשר הכול" }, { en: "Fail-closed or use a strict local fallback limit — abuse here is costly", he: "Fail-closed או מגבלה מקומית קשוחה כגיבוי — ניצול לרעה כאן יקר" }, { en: "Restart the pods", he: "להפעיל מחדש את ה-pods" }, { en: "Disable TLS", he: "לבטל TLS" } ],
      answer: 1, explain: { en: "Security-sensitive endpoints (login, OTP/SMS, payments) should not become unlimited during a limiter outage.", he: "Endpoints רגישים לאבטחה (login, OTP/SMS, תשלומים) לא אמורים להפוך לבלתי מוגבלים בזמן תקלה ב-limiter." } },
    { q: { en: "Why are concurrency limits better than rate limits for an endpoint whose latency varies from 10 ms to 10 s?", he: "למה concurrency limits עדיפים על rate limits ל-endpoint שה-latency שלו נע בין 10ms ל-10 שניות?" },
      options: [ { en: "They are easier to implement in CSS", he: "קל יותר לממש אותם ב-CSS" }, { en: "They cap in-flight work, so admitted throughput automatically drops when latency rises (Little's law)", he: "הם מגבילים עבודה in-flight, אז ה-throughput המתקבל יורד אוטומטית כשה-latency עולה (חוק Little)" }, { en: "They never reject requests", he: "הם אף פעם לא דוחים בקשות" }, { en: "They don't need any state", he: "הם לא צריכים state" } ],
      answer: 1, explain: { en: "In-flight = throughput × latency; capping in-flight bounds resource use regardless of per-request cost.", he: "In-flight = throughput × latency; הגבלת ה-in-flight חוסמת את צריכת המשאבים בלי קשר לעלות של כל בקשה." } }
  ],
  related: ["arch-api-gateway", "arch-resilience", "staff-overload-metastable", "redis-deep", "pr-third-party-deps", "pr-queue-kinds"]
});

INFRA.lessons.push({
  id: "pr-third-party-deps",
  track: "principal",
  order: 24,
  icon: "🧩",
  level: 3,
  minutes: 17,
  title: { en: "Depending on Third-Party Providers: Timeouts, Breakers, Fallbacks & SLA Math", he: "תלות בספקים חיצוניים: timeouts, circuit breakers, fallbacks וחשבון SLA" },
  tldr: {
    en: "Every external provider (payments, SMS, email, maps, LLMs, auth) is a part of your system you don't control: bound how long you wait, how much you retry and how far its failure spreads, decide in advance what you do without it, and do the availability math before you promise an SLA.",
    he: "כל ספק חיצוני (תשלומים, SMS, מייל, מפות, LLMs, auth) הוא חלק מהמערכת שלך שאתה לא שולט בו: מגבילים כמה זמן מחכים, כמה עושים retry ועד כמה הכשל שלו מתפשט, מחליטים מראש מה עושים בלעדיו, ועושים את חשבון הזמינות לפני שמבטיחים SLA."
  },
  intro: {
    en: `<p>Checkout is down, and nothing of yours is broken. The deploy was days ago, the database is calm, the pods are healthy. The maps provider, which only suggests an address while the customer types, started to answer in 60 seconds instead of 100 ms. Your threads are all waiting for it, and none is left to take a payment.</p>
<p>Payments, SMS, email, maps, LLMs and login providers are all parts of your system that you can't fix, deploy or restart. In this lesson you'll learn to live with them. First we calculate what they do to your availability, then limit how long you wait and how far a failure spreads, decide what to do when a provider is gone, and end with the daily operation. By the end you'll be able to take one external call and say what happens to your users when it's slow, wrong or dead.</p>`,
    he: `<p>ה-checkout למטה, ושום דבר שלך לא שבור. ה-deploy האחרון היה לפני כמה ימים, ה-database רגוע וה-pods בריאים. ספק המפות, שרק מציע כתובת בזמן שהלקוח מקליד, התחיל לענות תוך 60 שניות במקום 100 ms. כל ה-threads שלך מחכים לו, ולא נשאר אף אחד שייקח תשלום.</p>
<p>תשלומים, SMS, מייל, מפות, LLMs וספקי login הם כולם חלקים במערכת שלך שאתה לא יכול לתקן, לעשות להם deploy או להפעיל מחדש. בשיעור הזה תלמד לחיות איתם. קודם נחשב מה הם עושים לזמינות שלך, אחר כך נגביל כמה זמן מחכים ועד כמה כשל מתפשט, נחליט מה עושים כשספק נעלם, ונסיים בתפעול היומיומי. בסוף תוכל לקחת קריאה חיצונית אחת ולהגיד מה קורה למשתמשים שלך כשהיא איטית, שגויה או מתה.</p>`
  },
  analogy: {
    en: "A restaurant that depends on suppliers. You don't wait at the door all night for the fish truck (timeout). If the fish supplier failed the last 5 deliveries, you stop calling them for a while and take fish off the menu (circuit breaker + graceful degradation). You keep two vegetable suppliers so one strike doesn't close you (multi-provider). Fish and vegetables come through separate doors, so a fish-truck jam doesn't block the vegetables (bulkhead). And before promising guests 'open every day', you check how reliable all your suppliers are together — because you're only as open as the weakest link.",
    he: "מסעדה שתלויה בספקים. לא מחכים בדלת כל הלילה למשאית הדגים (timeout). אם ספק הדגים פספס את 5 המשלוחים האחרונים, מפסיקים להתקשר אליו לזמן מה ומורידים דגים מהתפריט (circuit breaker + graceful degradation). מחזיקים שני ספקי ירקות כדי ששביתה אחת לא תסגור אותך (multi-provider). דגים וירקות נכנסים בדלתות נפרדות, כך שפקק של משאית הדגים לא חוסם את הירקות (bulkhead). ולפני שמבטיחים לאורחים 'פתוח כל יום', בודקים כמה אמינים כל הספקים יחד — כי אתה פתוח רק כמו החוליה החלשה."
  },
  sections: [
    {
      h: { en: "The math: you inherit your dependencies' failures", he: "החשבון: אתה יורש את הכשלים של התלויות" },
      body: {
        en: `<p>Somebody in sales wants to promise customers 99.95%. Can you? Two formulas answer that. When all parts must work, they are <strong>in series</strong> and the availabilities multiply: A = A₁ × A₂ × … × Aₙ. When any one part is enough and the failures are independent, they are <strong>in parallel</strong>: A = 1 − (1 − A₁)(1 − A₂)…</p>
<p>Here they are on a checkout. Compare the second row with the third, because the only change is which calls the user waits for:</p>
<table>
<tr><th>Setup</th><th>Math</th><th>Availability</th><th>Downtime / month</th></tr>
<tr><td>Your service alone</td><td>0.9995</td><td>99.95%</td><td>~22 min</td></tr>
<tr><td>+ payment PSP (99.95%), SMS (99.9%), maps (99.9%) all synchronous in checkout</td><td>0.9995 × 0.9995 × 0.999 × 0.999</td><td>≈ 99.70%</td><td>~2.2 h</td></tr>
<tr><td>Same, but SMS &amp; maps made async/optional</td><td>0.9995 × 0.9995</td><td>≈ 99.90%</td><td>~43 min</td></tr>
<tr><td>Two PSPs with failover (99.95% each)</td><td>1 − 0.0005²</td><td>≈ 99.99997% (theory)</td><td>seconds — if failover works and failures are independent</td></tr>
</table>
<p>Three things follow. You can't promise a higher SLA than your <em>synchronous critical path</em> allows, so the answer to sales is no. The cheapest way to improve is to <strong>remove dependencies from the critical path</strong>, by making them async, cached or optional. And redundancy helps only when failures are independent: two "different" providers in the same cloud region, or two that resell the same SMS aggregator, fail together.</p>
<blockquote>💡 Real world: a vendor SLA is a <em>refund policy</em>, not an engineering guarantee: "99.9% or 10% service credit". Their status page is often green while your calls fail from your region. Measure the provider yourself (an SLI per dependency), and design for what you observe.</blockquote>
<p>The table counts a provider as up or down. The one in our story was neither: it was slow.</p>`,
        he: `<p>מישהו ב-sales רוצה להבטיח ללקוחות 99.95%. אפשר? שתי נוסחאות עונות על זה. כשכל החלקים חייבים לעבוד, הם מחוברים <strong>בטור</strong> והזמינויות מוכפלות: <code>A = A₁ × A₂ × … × Aₙ</code>. כשמספיק חלק אחד והכשלים בלתי תלויים, הם מחוברים <strong>במקביל</strong>: <code>A = 1 − (1 − A₁)(1 − A₂)…</code></p>
<p>הנה הנוסחאות על checkout. השווה את השורה השנייה לשלישית, כי ההבדל היחיד הוא לאילו קריאות המשתמש מחכה:</p>
<table>
<tr><th>תצורה</th><th>חישוב</th><th>זמינות</th><th>Downtime לחודש</th></tr>
<tr><td>השירות שלך לבד</td><td>0.9995</td><td>99.95%</td><td>~22 דק'</td></tr>
<tr><td>+ PSP לתשלומים (99.95%), SMS (99.9%), מפות (99.9%) כולם סינכרוניים ב-checkout</td><td>0.9995 × 0.9995 × 0.999 × 0.999</td><td>≈ 99.70%</td><td>~2.2 שעות</td></tr>
<tr><td>אותו דבר, אבל SMS ומפות async/אופציונליים</td><td>0.9995 × 0.9995</td><td>≈ 99.90%</td><td>~43 דק'</td></tr>
<tr><td>שני PSPs עם failover (99.95% כל אחד)</td><td>1 − 0.0005²</td><td>≈ 99.99997% (בתיאוריה)</td><td>שניות — אם ה-failover עובד והכשלים בלתי תלויים</td></tr>
</table>
<p>מכאן יוצאים שלושה דברים. אי אפשר להבטיח SLA גבוה ממה שה-<em>critical path הסינכרוני</em> מאפשר, ולכן התשובה ל-sales היא לא. הדרך הזולה ביותר להשתפר היא <strong>להוציא תלויות מה-critical path</strong>: להפוך אותן ל-async, לשים אותן ב-cache או להפוך אותן לאופציונליות. ו-redundancy עוזר רק כשהכשלים בלתי תלויים: שני ספקים "שונים" באותו region בענן, או שניים שמוכרים מחדש את אותו SMS aggregator, נופלים יחד.</p>
<blockquote>💡 מהשטח: SLA של ספק הוא <em>מדיניות החזרים</em>, לא הבטחה הנדסית: "99.9% או 10% זיכוי". דף הסטטוס שלהם ירוק לא פעם בזמן שהקריאות שלך נכשלות מה-region שלך. מדוד את הספק בעצמך (SLI לכל תלות), ותכנן לפי מה שאתה רואה.</blockquote>
<p>הטבלה סופרת ספק כעובד או כמושבת. הספק בסיפור שלנו לא היה אף אחד מהשניים: הוא היה איטי.</p>`
      }
    },
    {
      h: { en: "Timeouts and retries: decide how long you wait", he: "Timeouts ו-retries: להחליט כמה זמן מחכים" },
      body: {
        en: `<p>A slow dependency is worse than a dead one. A dead one returns an error at once and frees the thread. One that hangs keeps threads and connections until you have none. And many HTTP clients will wait <strong>forever</strong> by default: Python <code>requests</code>, Go <code>http.Client{}</code>, and many Java clients, where the default is often 0, meaning no limit.</p>
<p>So the first job is to set limits, and there are four of them:</p>
<ul>
<li><strong>Connect timeout:</strong> short, 0.5–2 s. A healthy endpoint accepts TCP+TLS fast.</li>
<li><strong>Read timeout:</strong> based on the provider's measured p99 plus a margin (p99 = 800 ms → 2 s), not on hope.</li>
<li><strong>Overall deadline:</strong> if the user's request has 3 s and 2.5 s are already spent, don't start a call that may take 2 s. Fail fast or degrade, and pass the remaining time downstream.</li>
<li><strong>Retries:</strong> only for idempotent operations, or with an <a href="#/lesson/pr-idempotency">idempotency key</a>. At most 2–3, with exponential backoff and jitter, honoring 429/Retry-After, within a retry budget. Hedged requests (a second copy after p95) are only for idempotent reads.</li>
</ul>
<p>In code it's one object that you create once per provider. Notice that there are four timeouts here, not one:</p>
<pre># Python (httpx): explicit, separate timeouts + a pooled, bounded client
import httpx
psp = httpx.Client(
    base_url="https://api.psp.example",
    timeout=httpx.Timeout(connect=1.0, read=2.5, write=2.0, pool=0.5),
    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),
)</pre>
<p><code>pool=0.5</code> is the one people miss. It limits how long a request waits for a free connection when all 50 are busy, and that's exactly what happens when the provider hangs.</p>
<blockquote>⚠️ Production tip: payment authorizations are the exception to short timeouts, because a charge that timed out is in an <em>unknown</em> state. Use a generous timeout, an idempotency key, and a way to check ("GET payment by my reference") plus reconciliation. Don't retry blindly, and don't assume that it failed.</blockquote>
<p>With a 2.5 s timeout every request still waits 2.5 s, one after another, for a provider that has been dead for ten minutes. Something has to remember.</p>`,
        he: `<p>תלות איטית גרועה מתלות מתה. המתה מחזירה שגיאה מיד ומשחררת את ה-thread. זאת שנתקעת מחזיקה threads ו-connections עד שלא נשארים לך. והרבה HTTP clients מחכים כברירת מחדל <strong>לנצח</strong>: <code>requests</code> בפייתון, <code>http.Client{}</code> ב-Go, והרבה clients ב-Java, ששם ברירת המחדל היא לא פעם 0, כלומר בלי הגבלה.</p>
<p>לכן קודם כול מציבים גבולות, ויש ארבעה כאלה:</p>
<ul>
<li><strong>Connect timeout:</strong> קצר, 0.5–2 שניות. endpoint בריא מקבל TCP+TLS מהר.</li>
<li><strong>Read timeout:</strong> לפי ה-p99 שמדדת אצל הספק ועוד מרווח (אם ה-p99 הוא 800 ms, קבע 2 שניות), ולא לפי תקווה.</li>
<li><strong>Deadline כולל:</strong> אם לבקשת המשתמש יש 3 שניות ו-2.5 כבר עברו, אל תתחיל קריאה שיכולה לקחת 2 שניות. עדיף להיכשל מהר או לעשות degrade. את הזמן שנשאר מעבירים הלאה ל-downstream.</li>
<li><strong>Retries:</strong> רק לפעולות אידמפוטנטיות, או עם <a href="#/lesson/pr-idempotency">idempotency key</a>. לכל היותר 2–3, עם exponential backoff ו-jitter, תוך כיבוד של 429/Retry-After, ובתוך retry budget. Hedged requests (עותק שני אחרי p95) מתאימים רק לקריאות אידמפוטנטיות.</li>
</ul>
<p>בקוד זה אובייקט אחד שיוצרים פעם אחת לכל ספק. שים לב שיש כאן ארבעה timeouts, לא אחד:</p>
<pre># Python (httpx): explicit, separate timeouts + a pooled, bounded client
import httpx
psp = httpx.Client(
    base_url="https://api.psp.example",
    timeout=httpx.Timeout(connect=1.0, read=2.5, write=2.0, pool=0.5),
    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),
)</pre>
<p>את <code>pool=0.5</code> מפספסים הכי הרבה. הוא מגביל כמה זמן בקשה מחכה ל-connection פנוי כשכל ה-50 תפוסים, וזה בדיוק מה שקורה כשהספק נתקע.</p>
<blockquote>⚠️ טיפ לפרודקשן: אישורי תשלום הם היוצא מן הכלל של timeouts קצרים, כי חיוב שהגיע ל-timeout נמצא במצב <em>לא ידוע</em>. השתמש ב-timeout נדיב, ב-idempotency key, ובדרך לבדוק ("GET payment by my reference") יחד עם reconciliation. אל תעשה retry עיוור, ואל תניח שזה נכשל.</blockquote>
<p>גם עם timeout של 2.5 שניות, כל בקשה עדיין מחכה 2.5 שניות, אחת אחרי השנייה, לספק שמת כבר לפני עשר דקות. מישהו צריך לזכור.</p>`
      }
    },
    {
      h: { en: "Circuit breakers and bulkheads: stop the spread", he: "Circuit breakers ו-bulkheads: לעצור את ההתפשטות" },
      body: {
        en: `<p>A <strong>circuit breaker</strong> is that memory. It watches the calls to one dependency and has three states. While it is <strong>closed</strong>, calls flow and failures are counted. When the rate of failures (or of slow calls) in a window crosses a threshold, it becomes <strong>open</strong>: calls fail immediately, with no waiting and no load on the sick provider, and you run a fallback. After a cool-down it is <strong>half-open</strong> and lets a few trial calls through. If they succeed it closes, and if not it opens again.</p>
<p>This is the configuration for an SMS provider in Java. Look for what opens the breaker, and for how long:</p>
<pre># resilience4j (Spring Boot application.yml)
resilience4j:
  circuitbreaker:
    instances:
      smsProvider:
        slidingWindowType: COUNT_BASED
        slidingWindowSize: 50
        minimumNumberOfCalls: 20
        failureRateThreshold: 50          # % failures to open
        slowCallDurationThreshold: 2s
        slowCallRateThreshold: 60         # % slow calls to open
        waitDurationInOpenState: 30s
        permittedNumberOfCallsInHalfOpenState: 5
  bulkhead:
    instances:
      smsProvider:
        maxConcurrentCalls: 20            # never more than 20 threads stuck on SMS
        maxWaitDuration: 50ms</pre>
<p>If half of the last 50 calls failed, or 60% of them took more than 2 s, the breaker opens for 30 seconds and then tries 5 calls. <code>minimumNumberOfCalls: 20</code> prevents it from opening at night because two calls out of three failed.</p>
<p>The same idea in .NET. Here the order of the lines matters, because the first strategy is the outermost:</p>
<pre>// .NET Polly v8 resilience pipeline
var pipeline = new ResiliencePipelineBuilder&lt;HttpResponseMessage&gt;()
    .AddRetry(new() { MaxRetryAttempts = 2, BackoffType = DelayBackoffType.Exponential, UseJitter = true })
    .AddCircuitBreaker(new() { FailureRatio = 0.5, MinimumThroughput = 20,
                               SamplingDuration = TimeSpan.FromSeconds(30),
                               BreakDuration = TimeSpan.FromSeconds(30) })
    .AddTimeout(TimeSpan.FromSeconds(2))
    .Build();</pre>
<p>Each attempt gets 2 seconds, the breaker counts the attempts, and the retry wraps both. One trap: by default Polly counts only exceptions, so to react to a 5xx response you also have to set <code>ShouldHandle</code>.</p>
<p>The second block of the Java file is a <strong>bulkhead</strong>, named after the walls that divide a ship. Each dependency gets its own limited pool of threads, connections or permits. A maps API that hangs can fill only its own 20 slots, and the payment calls still have theirs. In Kubernetes you can go further, and run the integration in a separate deployment with its own resources.</p>
<blockquote>💡 Real world: Netflix Hystrix made the trio of breaker, bulkhead and fallback popular. Today you'll find it in resilience4j (Java), in Polly (.NET), and at the mesh level, in any language, as outlier detection and circuit breaking in Envoy/Istio. More in <a href="#/lesson/arch-resilience">resilience patterns</a> and <a href="#/lesson/staff-service-mesh">service mesh</a>.</blockquote>
<p>An open breaker answers in a millisecond. But what does it answer?</p>`,
        he: `<p><strong>Circuit breaker</strong> הוא הזיכרון הזה. הוא עוקב אחרי הקריאות לתלות אחת, ויש לו שלושה מצבים. במצב <strong>closed</strong> הקריאות זורמות והכשלים נספרים. כשאחוז הכשלים (או הקריאות האיטיות) בחלון עובר סף, הוא עובר למצב <strong>open</strong>: הקריאות נכשלות מיד, בלי המתנה ובלי עומס על הספק החולה, ואתה מריץ fallback. אחרי זמן צינון הוא במצב <strong>half-open</strong> ומעביר כמה קריאות ניסיון. אם הן מצליחות הוא נסגר, ואם לא הוא נפתח שוב.</p>
<p>זאת ההגדרה לספק SMS ב-Java. חפש מה פותח את ה-breaker, ולכמה זמן:</p>
<pre># resilience4j (Spring Boot application.yml)
resilience4j:
  circuitbreaker:
    instances:
      smsProvider:
        slidingWindowType: COUNT_BASED
        slidingWindowSize: 50
        minimumNumberOfCalls: 20
        failureRateThreshold: 50          # % failures to open
        slowCallDurationThreshold: 2s
        slowCallRateThreshold: 60         # % slow calls to open
        waitDurationInOpenState: 30s
        permittedNumberOfCallsInHalfOpenState: 5
  bulkhead:
    instances:
      smsProvider:
        maxConcurrentCalls: 20            # never more than 20 threads stuck on SMS
        maxWaitDuration: 50ms</pre>
<p>אם חצי מ-50 הקריאות האחרונות נכשלו, או ש-60% מהן לקחו יותר מ-2 שניות, ה-breaker נפתח ל-30 שניות ואז מנסה 5 קריאות. ההגדרה <code>minimumNumberOfCalls: 20</code> מונעת ממנו להיפתח בלילה כי שתי קריאות מתוך שלוש נכשלו.</p>
<p>אותו רעיון ב-.NET. כאן סדר השורות חשוב, כי ה-strategy הראשונה היא החיצונית ביותר:</p>
<pre>// .NET Polly v8 resilience pipeline
var pipeline = new ResiliencePipelineBuilder&lt;HttpResponseMessage&gt;()
    .AddRetry(new() { MaxRetryAttempts = 2, BackoffType = DelayBackoffType.Exponential, UseJitter = true })
    .AddCircuitBreaker(new() { FailureRatio = 0.5, MinimumThroughput = 20,
                               SamplingDuration = TimeSpan.FromSeconds(30),
                               BreakDuration = TimeSpan.FromSeconds(30) })
    .AddTimeout(TimeSpan.FromSeconds(2))
    .Build();</pre>
<p>כל ניסיון מקבל 2 שניות, ה-breaker סופר את הניסיונות, וה-retry עוטף את שניהם. מלכודת אחת: כברירת מחדל Polly סופר רק exceptions, ולכן כדי להגיב לתשובת 5xx צריך להגדיר גם <code>ShouldHandle</code>.</p>
<p>הבלוק השני בקובץ של Java הוא <strong>bulkhead</strong>, על שם הקירות שמחלקים אונייה לתאים. כל תלות מקבלת pool מוגבל משלה של threads, connections או permits. API של מפות שנתקע יכול למלא רק את 20 המקומות שלו, ולקריאות התשלום עדיין יש את שלהן. ב-Kubernetes אפשר ללכת רחוק יותר, ולהריץ את האינטגרציה ב-deployment נפרד עם משאבים משלו.</p>
<blockquote>💡 מהשטח: Hystrix של Netflix הפכה את השלישייה breaker, bulkhead ו-fallback לפופולרית. היום תמצא אותה ב-resilience4j (Java), ב-Polly (.NET), וברמת ה-mesh, בכל שפה, כ-outlier detection וכ-circuit breaking של Envoy/Istio. עוד על זה ב<a href="#/lesson/arch-resilience">תבניות resilience</a> וב-<a href="#/lesson/staff-service-mesh">service mesh</a>.</blockquote>
<p>breaker פתוח עונה תוך מילישנייה. אבל מה הוא עונה?</p>`
      }
    },
    {
      h: { en: "Plan B: fallbacks, async and a second provider", he: "תוכנית ב': fallbacks, async וספק שני" },
      body: {
        en: `<p>That's a business decision, so make it <strong>per dependency, at design time</strong>, together with the product owner. It's a bad thing to invent during an incident. Here are reasonable answers for common dependencies. Notice that very few of them are an error page:</p>
<table>
<tr><th>Dependency down</th><th>Graceful degradation</th></tr>
<tr><td>Recommendations / ML ranking</td><td>Show cached or static "popular items"</td></tr>
<tr><td>Maps / geocoding</td><td>Accept the address as typed, geocode later from a queue</td></tr>
<tr><td>SMS for notifications</td><td>Queue and send later, or fall back to email/push</td></tr>
<tr><td>SMS for OTP login</td><td>Second SMS provider, or voice call / authenticator app</td></tr>
<tr><td>Payment provider</td><td>Route to secondary PSP; or accept order as "pending payment" for trusted customers</td></tr>
<tr><td>LLM API</td><td>Fail over to another model/provider; smaller model; or turn the AI feature off with a banner</td></tr>
<tr><td>Identity provider (SSO)</td><td>Existing sessions keep working (long-lived tokens validated locally via cached JWKS)</td></tr>
</table>
<p>Behind the table there are three techniques. The first is to <strong>go async</strong> whenever the user doesn't need the result now. Put the call behind a queue, and the provider's outage becomes a backlog, not errors. The second is a <strong>cache</strong> for reference data such as exchange rates, geocodes and feature catalogs, with stale-if-error: during an outage you serve the last good value.</p>
<p>The third, and the most expensive, is <strong>multi-provider</strong>: one interface (port/adapter) with two implementations, and routing by health and weights. Send the second provider a constant share, say 90/10, so that it stays warm and tested. Their error codes and webhooks will differ, so normalize them in an anti-corruption layer.</p>
<blockquote>⚠️ Production tip: an untested fallback is a second outage waiting to happen. Exercise it in game days and in chaos experiments that block the provider's hostname, and keep a slice of real traffic on the secondary.</blockquote>
<p>The design is ready for a bad day. What about all the regular ones?</p>`,
        he: `<p>זאת החלטה עסקית, ולכן קבל אותה <strong>לכל תלות, בזמן התכנון</strong>, יחד עם ה-product owner. לא כדאי להמציא אותה באמצע תקלה. הנה תשובות סבירות לתלויות נפוצות. שים לב שכמעט אף אחת מהן היא לא דף שגיאה:</p>
<table>
<tr><th>התלות למטה</th><th>Graceful degradation</th></tr>
<tr><td>המלצות / דירוג ML</td><td>להציג "פריטים פופולריים" מ-cache או סטטיים</td></tr>
<tr><td>מפות / geocoding</td><td>לקבל את הכתובת כפי שהוקלדה ולעשות geocode אחר כך מתור</td></tr>
<tr><td>SMS להתראות</td><td>להכניס לתור ולשלוח אחר כך, או לעבור למייל/push</td></tr>
<tr><td>SMS ל-OTP בכניסה</td><td>ספק SMS שני, או שיחה קולית / אפליקציית authenticator</td></tr>
<tr><td>ספק תשלומים</td><td>ניתוב ל-PSP משני; או לקבל הזמנה כ-"ממתינה לתשלום" ללקוחות אמינים</td></tr>
<tr><td>LLM API</td><td>Failover למודל/ספק אחר; מודל קטן יותר; או לכבות את פיצ'ר ה-AI עם באנר</td></tr>
<tr><td>Identity provider (SSO)</td><td>Sessions קיימים ממשיכים לעבוד (tokens ארוכים שמאומתים מקומית מול JWKS ב-cache)</td></tr>
</table>
<p>מאחורי הטבלה יש שלוש טכניקות. הראשונה היא <strong>לעבור ל-async</strong> בכל פעם שהמשתמש לא צריך את התוצאה עכשיו. שים את הקריאה מאחורי תור, והתקלה של הספק הופכת ל-backlog ולא לשגיאות. השנייה היא <strong>cache</strong> לנתוני ייחוס כמו שערי מטבע, geocodes וקטלוגים, עם stale-if-error: בזמן תקלה מגישים את הערך הטוב האחרון.</p>
<p>השלישית, והיקרה ביותר, היא <strong>multi-provider</strong>: ממשק אחד (port/adapter) עם שני מימושים, ו-routing לפי בריאות ומשקלים. שלח לספק השני נתח קבוע, למשל 90/10, כדי שיישאר חם ובדוק. קודי השגיאה וה-webhooks שלהם יהיו שונים, ולכן נרמל אותם ב-anti-corruption layer.</p>
<blockquote>⚠️ טיפ לפרודקשן: fallback שלא נבדק הוא תקלה שנייה שמחכה לקרות. תרגל אותו ב-game days ובניסויי chaos שחוסמים את ה-hostname של הספק, והשאר נתח מהתעבורה האמיתית על הספק המשני.</blockquote>
<p>התכנון מוכן ליום רע. ומה עם כל הימים הרגילים?</p>`
      }
    },
    {
      h: { en: "Living with a provider: quotas, secrets, tests, monitoring, exit", he: "לחיות עם ספק: quotas, secrets, בדיקות, ניטור ויציאה" },
      body: {
        en: `<p>Most of the work with a provider isn't incidents but upkeep. This is the list to go over for each one:</p>
<ul>
<li><strong>Quotas and limits:</strong> know them (req/s, tokens/min, daily caps, message size), and enforce a client-side limiter slightly below. Alert at 70–80% of the quota. Ask for increases well <em>before</em> Black Friday, because they can take days.</li>
<li><strong>Secrets:</strong> keep API keys in a secret manager (Vault, AWS Secrets Manager, Key Vault), never in code or images. Use one key per environment and per service, support two active keys so that you can <strong>rotate</strong> with zero downtime, and restrict keys by IP or scope where the vendor allows it.</li>
<li><strong>Testing:</strong> unit tests run against a fake behind your interface. Contract tests (Pact, or recorded fixtures validated against the vendor's OpenAPI) catch schema changes. Integration tests against the sandbox run nightly, because sandboxes are flaky. WireMock and Toxiproxy inject latency, 500s and resets.</li>
<li><strong>Exit strategy:</strong> keep the vendor's SDK behind your own interface and the canonical data in your own DB, and know the export path and the termination terms. Lock-in isn't evil. It's a price, so know what you're paying.</li>
<li><strong>Build vs buy:</strong> buy what doesn't differentiate you (email delivery, payments, auth), unless the bill grows larger than a team, compliance forbids it, or the vendor's limits block your product.</li>
</ul>
<p><strong>Monitoring</strong> deserves more than a bullet, because it decides how long the next incident takes. For each dependency collect the RED metrics (rate, errors by code, latency p50/p99), labeled by provider and endpoint, together with the state of the breaker. Add synthetic checks from each region, and connect the vendors' status feeds to your incident channel. The most useful graph is a simple one:</p>
<pre># Prometheus: error ratio per external dependency over 5m
sum by (dependency) (rate(http_client_requests_total{status=~"5..|timeout"}[5m]))
/
sum by (dependency) (rate(http_client_requests_total[5m]))</pre>
<p>It divides the failed calls, 5xx and timeouts, by all calls, separately for each dependency. With one such row per provider, the on-call can say "it's Twilio" in 30 seconds.</p>
<blockquote>💡 Real world: when a major cloud or CDN provider has an outage, a large part of the internet fails at once. The teams whose systems survive decided "what do we do without X?" long before, and practiced it.</blockquote>
<p>Back to the checkout that was down because of maps. A read timeout would have freed the threads after 2 seconds, a bulkhead would have kept the payments apart, and an open breaker would have skipped the suggestion and accepted the address as typed. Nobody would have opened an incident.</p>
<p>The order to remember is Timeout, Retry (bounded), Breaker, Fallback, and then Measure. To map which providers your system really depends on, continue to <a href="#/lesson/rel-dependency-analysis">dependency analysis</a>. If your provider sends you 429s, read <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`,
        he: `<p>רוב העבודה עם ספק היא לא תקלות אלא תחזוקה. זאת הרשימה שעוברים עליה לכל אחד:</p>
<ul>
<li><strong>Quotas ומגבלות:</strong> הכר אותן (בקשות לשנייה, tokens לדקה, תקרות יומיות, גודל הודעה), ואכוף limiter בצד ה-client מעט מתחת. התרע ב-70–80% מה-quota. בקש הגדלה הרבה <em>לפני</em> Black Friday, כי זה יכול לקחת ימים.</li>
<li><strong>Secrets:</strong> שמור API keys ב-secret manager (Vault, AWS Secrets Manager, Key Vault), אף פעם לא בקוד או ב-images. השתמש ב-key נפרד לכל סביבה ולכל שירות, תמוך בשני keys פעילים כדי שתוכל לעשות <strong>rotation</strong> בלי downtime, והגבל keys לפי IP או scope כשהספק מאפשר.</li>
<li><strong>בדיקות:</strong> unit tests רצים מול fake שיושב מאחורי הממשק שלך. Contract tests (Pact, או fixtures מוקלטים שמאומתים מול ה-OpenAPI של הספק) תופסים שינויי schema. Integration tests מול ה-sandbox רצים פעם בלילה, כי sandboxes לא יציבים. WireMock ו-Toxiproxy מזריקים latency, שגיאות 500 ו-resets.</li>
<li><strong>אסטרטגיית יציאה:</strong> שמור את ה-SDK של הספק מאחורי ממשק שלך ואת הנתונים הקנוניים ב-DB שלך, והכר את נתיב ה-export ואת תנאי הסיום בחוזה. Lock-in הוא לא רע. הוא מחיר, אז דע מה אתה משלם.</li>
<li><strong>Build מול buy:</strong> קנה את מה שלא מבדל אותך (שליחת מיילים, תשלומים, auth), אלא אם החשבון גדל מעבר לעלות של צוות, הרגולציה אוסרת, או שהמגבלות של הספק חוסמות את המוצר.</li>
</ul>
<p><strong>ניטור</strong> ראוי ליותר משורה ברשימה, כי הוא קובע כמה זמן תימשך התקלה הבאה. אסוף לכל תלות RED metrics (קצב, שגיאות לפי קוד, latency ב-p50 וב-p99), עם labels של ספק ו-endpoint, יחד עם המצב של ה-breaker. הוסף synthetic checks מכל region, וחבר את ה-status feeds של הספקים לערוץ התקלות שלך. הגרף השימושי ביותר הוא פשוט:</p>
<pre># Prometheus: error ratio per external dependency over 5m
sum by (dependency) (rate(http_client_requests_total{status=~"5..|timeout"}[5m]))
/
sum by (dependency) (rate(http_client_requests_total[5m]))</pre>
<p>הוא מחלק את הקריאות שנכשלו, 5xx ו-timeouts, בכל הקריאות, בנפרד לכל תלות. עם שורה כזאת לכל ספק, ה-on-call יכול להגיד "זה Twilio" תוך 30 שניות.</p>
<blockquote>💡 מהשטח: כשספק ענן או CDN גדול נופל, חלק גדול מהאינטרנט נופל איתו. הצוותים שהמערכות שלהם שורדות החליטו "מה עושים בלי X?" הרבה לפני כן, ותרגלו את זה.</blockquote>
<p>נחזור ל-checkout שנפל בגלל מפות. read timeout היה משחרר את ה-threads אחרי 2 שניות, bulkhead היה שומר את התשלומים בנפרד, ו-breaker פתוח היה מדלג על ההצעה ומקבל את הכתובת כפי שהוקלדה. אף אחד לא היה פותח תקלה.</p>
<p>הסדר שצריך לזכור הוא Timeout, אחריו Retry (מוגבל), Breaker ו-Fallback, ואז Measure. כדי למפות באילו ספקים המערכת שלך באמת תלויה, המשך אל <a href="#/lesson/rel-dependency-analysis">ניתוח תלויות</a>. אם הספק שלך שולח לך 429, קרא על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`
      }
    }
  ],
  diagram: `checkout ──▶ [timeout 2.5s][retry x2 +jitter][breaker][bulkhead 50] ──▶ PSP primary (90%)
     │                                     │ open?                     └─▶ PSP secondary (10%, warm)
     │                                     └─▶ fallback: "pending payment" + reconcile
     ├──▶ queue ──▶ SMS worker ─[limiter 90/s]─▶ Twilio ✖ ─▶ fallback provider / email
     ├──▶ cache (stale-if-error) ◀── maps / FX rates
     └── metrics per dependency: rate · errors · p99 · breaker state · quota used %
  availability (sync path) = 0.9995 (you) × 0.9995 (PSP) ≈ 99.90%   ← async deps don't count`,
  handsOn: [
    { cmd: "python3 -c \"print(f'{0.9995*0.9995*0.999*0.999:.5f}', f'{1-(1-0.9995)**2:.7f}')\"",
      what: { en: "Do the series vs parallel availability math yourself: four sync dependencies vs two redundant providers.", he: "עשה בעצמך את חשבון הזמינות בטור מול במקביל: ארבע תלויות סינכרוניות מול שני ספקים יתירים." } },
    { cmd: "curl -o /dev/null -s -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' --connect-timeout 1 --max-time 3 https://api.stripe.com/healthcheck",
      what: { en: "Measure where a provider's latency goes and practice explicit connect vs total timeouts.", he: "מודדים לאן הולך ה-latency של ספק ומתרגלים timeouts מפורשים ל-connect מול total." } },
    { cmd: "toxiproxy-cli toxic add -t latency -a latency=3000 psp_proxy",
      what: { en: "With Toxiproxy in front of a sandbox provider, inject 3 s latency and verify your timeout, breaker and fallback actually trigger.", he: "עם Toxiproxy לפני ספק ב-sandbox, מזריקים latency של 3 שניות ובודקים שה-timeout, ה-breaker וה-fallback באמת מופעלים." } },
    { cmd: "aws secretsmanager rotate-secret --secret-id prod/sms/api-key",
      what: { en: "Trigger rotation of a provider key (with a rotation Lambda that creates the new key at the vendor, then retires the old one after clients pick it up).", he: "מפעילים rotation ל-key של ספק (עם Lambda של rotation שיוצרת key חדש אצל הספק, ומבטלת את הישן אחרי שה-clients עברו)." } }
  ],
  mnemonic: { en: "\"TRBF-M\": Timeout, Retry (bounded), Breaker, Fallback — then Measure it yourself. And: you're only as available as your synchronous path.", he: "\"TRBF-M\": Timeout, Retry (מוגבל), Breaker, Fallback — ואז Measure בעצמך. וגם: אתה זמין רק כמו הנתיב הסינכרוני שלך." },
  pitfalls: [
    { en: "Default (infinite) HTTP client timeouts: one hanging provider exhausts every worker thread and your whole service stops — not just the feature.", he: "Timeouts ברירת מחדל (אינסופיים) ב-HTTP client: ספק אחד שנתקע ממצה את כל ה-worker threads וכל השירות נעצר — לא רק הפיצ'ר." },
    { en: "Promising customers 99.99% while checkout synchronously calls four 99.9% vendors — the math caps you near 99.6%.", he: "להבטיח ללקוחות 99.99% כשה-checkout קורא באופן סינכרוני לארבעה ספקים של 99.9% — החשבון מגביל אותך לסביבות 99.6%." },
    { en: "A 'backup provider' configured once and never sent traffic — when you fail over, the key is expired or the integration is broken.", he: "'ספק גיבוי' שהוגדר פעם אחת ומעולם לא קיבל תעבורה — כשעושים failover, ה-key פג או שהאינטגרציה שבורה." },
    { en: "Retrying non-idempotent provider calls (charge, send SMS) without an idempotency key — outages turn into double charges and duplicate texts.", he: "Retry לקריאות לא אידמפוטנטיות לספק (חיוב, שליחת SMS) בלי idempotency key — תקלות הופכות לחיובים כפולים ו-SMS כפולים." }
  ],
  interview: [
    { q: { en: "Your checkout depends on a payment provider that had three outages this quarter. What do you do?", he: "ה-checkout שלך תלוי בספק תשלומים שהיו לו שלוש תקלות ברבעון. מה תעשה?" },
      a: { en: "First measure: our own SLI per dependency, failure modes (timeouts vs 5xx vs declines), duration, regions. Short term: correct timeouts, idempotency keys, breaker with clear fallback ('pending payment' + reconciliation), alerting on PSP error ratio. Medium term: a payment abstraction with a second PSP, routing 5–10% steadily to keep it warm, normalized webhooks via an ACL, and token portability (network tokens / vault) so cards work on both. Weigh cost (fees, engineering, PCI scope) against lost revenue per outage hour, and escalate with the vendor using our data.", he: "קודם מודדים: SLI משלנו לכל תלות, סוגי כשלים (timeouts מול 5xx מול declines), משך, regions. בטווח הקצר: timeouts נכונים, idempotency keys, breaker עם fallback ברור ('ממתין לתשלום' + reconciliation), התראה על יחס השגיאות של ה-PSP. בטווח הבינוני: הפשטת תשלומים עם PSP שני, ניתוב קבוע של 5–10% כדי לשמור אותו חם, webhooks מנורמלים דרך ACL, וניידות tokens (network tokens / vault) כדי שכרטיסים יעבדו בשניהם. שוקלים עלות (עמלות, פיתוח, היקף PCI) מול הכנסה שאבדה בכל שעת תקלה, ומסלימים מול הספק עם הנתונים שלנו." } },
    { q: { en: "Explain the three circuit-breaker states and what you'd tune.", he: "הסבר את שלושת המצבים של circuit breaker ומה היית מכוון." },
      a: { en: "Closed (normal, counting failures), Open (fail fast + fallback for a cool-down), Half-open (a few probe calls decide). Tune: window size and minimum calls (avoid opening on 2 failures at night), failure-rate and slow-call thresholds, open duration, number of half-open probes, and what counts as failure (timeouts and 5xx yes; 4xx client errors no). Breakers are per dependency (and often per endpoint), and their state must be a metric.", he: "Closed (רגיל, סופר כשלים), Open (נכשל מהר + fallback לזמן צינון), Half-open (כמה קריאות בדיקה מכריעות). מכוונים: גודל החלון ומינימום קריאות (לא לפתוח על 2 כשלים בלילה), ספי כשל וקריאות איטיות, משך ה-open, מספר קריאות ה-half-open, ומה נחשב כשל (timeouts ו-5xx כן; שגיאות 4xx של ה-client לא). Breakers הם לכל תלות (ולרוב לכל endpoint), והמצב שלהם חייב להיות metric." } }
  ],
  quiz: [
    { q: { en: "Your service (99.95%) synchronously calls two providers at 99.9% each. Max availability?", he: "השירות שלך (99.95%) קורא באופן סינכרוני לשני ספקים של 99.9% כל אחד. מה הזמינות המקסימלית?" },
      options: [ { en: "99.95%", he: "99.95%" }, { en: "≈ 99.75%", he: "≈ 99.75%" }, { en: "99.9%", he: "99.9%" }, { en: "99.99%", he: "99.99%" } ],
      answer: 1, explain: { en: "0.9995 × 0.999 × 0.999 ≈ 0.9975. Series dependencies multiply.", he: "0.9995 × 0.999 × 0.999 ≈ 0.9975. תלויות בטור מוכפלות." } },
    { q: { en: "A circuit breaker is Open. What happens to new calls?", he: "Circuit breaker במצב Open. מה קורה לקריאות חדשות?" },
      options: [ { en: "They wait for the provider", he: "הן מחכות לספק" }, { en: "They fail immediately and the fallback runs, until the cool-down allows half-open probes", he: "הן נכשלות מיד וה-fallback רץ, עד שזמן הצינון מאפשר קריאות בדיקה ב-half-open" }, { en: "They are retried 10 times", he: "עושים להן retry עשר פעמים" }, { en: "They go to a random provider", he: "הן הולכות לספק אקראי" } ],
      answer: 1, explain: { en: "Open = fail fast: protect your threads and give the provider room to recover.", he: "Open = להיכשל מהר: מגנים על ה-threads שלך ונותנים לספק מקום להתאושש." } },
    { q: { en: "Which pattern prevents a hung maps API from consuming all your worker threads?", he: "איזו תבנית מונעת מ-API מפות תקוע לצרוך את כל ה-worker threads?" },
      options: [ { en: "Bulkhead (bounded pool per dependency)", he: "Bulkhead (pool מוגבל לכל תלות)" }, { en: "Sharding", he: "Sharding" }, { en: "CQRS", he: "CQRS" }, { en: "Blue/green deployment", he: "Blue/green deployment" } ],
      answer: 0, explain: { en: "Bulkheads isolate resources per dependency so one failure can't sink the whole ship.", he: "Bulkheads מבודדים משאבים לכל תלות כך שכשל אחד לא מטביע את כל הספינה." } },
    { q: { en: "Why route a small steady share of traffic (e.g. 10%) to a secondary provider?", he: "למה לנתב נתח קטן וקבוע מהתעבורה (למשל 10%) לספק משני?" },
      options: [ { en: "To get volume discounts", he: "כדי לקבל הנחת כמות" }, { en: "To keep the integration, credentials and capacity continuously verified so failover actually works", he: "כדי שהאינטגרציה, ה-credentials והקיבולת ייבדקו כל הזמן וה-failover באמת יעבוד" }, { en: "It's required by HTTP/2", he: "HTTP/2 דורש את זה" }, { en: "To slow down the primary", he: "כדי להאט את הראשי" } ],
      answer: 1, explain: { en: "A cold standby rots; live traffic is the only reliable test of a fallback path.", he: "גיבוי קר נרקב; תעבורה אמיתית היא הבדיקה האמינה היחידה לנתיב fallback." } }
  ],
  related: ["arch-resilience", "rel-sli-slo-sla", "rel-ha", "staff-service-mesh", "rel-chaos-engineering", "cloud-iam-security", "pr-idempotency", "pr-rate-limiters", "pr-integration-styles", "pr-email-sms"]
});

INFRA.glossary.push(
  { term: "Idempotency key", track: "principal", def: { en: "A client-generated unique id sent with a non-idempotent request (e.g. Idempotency-Key header) so the server executes it once and replays the stored result on retries.", he: "מזהה ייחודי שה-client מייצר ושולח עם בקשה לא אידמפוטנטית (למשל header Idempotency-Key) כדי שהשרת יבצע אותה פעם אחת ויחזיר את התוצאה השמורה ב-retries." }, lesson: "pr-idempotency" },
  { term: "Effectively-once", track: "principal", def: { en: "At-least-once delivery combined with idempotent processing, so duplicates have no extra effect.", he: "מסירה at-least-once בשילוב עיבוד אידמפוטנטי, כך שלכפילויות אין השפעה נוספת." }, lesson: "pr-idempotency" },
  { term: "Full jitter", track: "principal", def: { en: "Backoff strategy that sleeps a random time between 0 and the exponential cap, spreading retries so clients don't retry in lockstep.", he: "אסטרטגיית backoff שישנה זמן אקראי בין 0 לתקרה האקספוננציאלית, כדי לפזר retries ושה-clients לא ינסו שוב באותו רגע." }, lesson: "pr-idempotency" },
  { term: "Webhook signature (HMAC)", track: "principal", def: { en: "A hash of the raw request body and timestamp keyed by a shared secret, letting a receiver verify a webhook's origin and reject replays.", he: "Hash של ה-body הגולמי וה-timestamp עם סוד משותף, שמאפשר למקבל לאמת את מקור ה-webhook ולדחות replays." }, lesson: "pr-integration-styles" },
  { term: "Anti-corruption layer", track: "principal", def: { en: "A translation layer that isolates your domain model from a legacy or vendor model so its concepts don't leak in.", he: "שכבת תרגום שמבודדת את מודל הדומיין שלך ממודל legacy או של ספק כדי שהמושגים שלו לא ידלפו פנימה." }, lesson: "pr-integration-styles" },
  { term: "BFF (Backend for Frontend)", track: "principal", def: { en: "A thin backend per client type (web, mobile) that aggregates internal APIs and shapes responses for that UI.", he: "Backend דק לכל סוג client (web, מובייל) שמרכז APIs פנימיים ומעצב תשובות ל-UI הספציפי." }, lesson: "pr-integration-styles" },
  { term: "Visibility timeout", track: "principal", def: { en: "How long a received queue message stays hidden from other consumers; if not deleted in time, it is redelivered.", he: "כמה זמן הודעה שהתקבלה מתור נשארת מוסתרת מ-consumers אחרים; אם לא נמחקה בזמן — היא נמסרת שוב." }, lesson: "pr-queue-kinds" },
  { term: "Poison message", track: "principal", def: { en: "A message that fails processing every time; after N attempts it should go to a DLQ so it stops blocking or burning resources.", he: "הודעה שנכשלת בעיבוד בכל פעם; אחרי N ניסיונות היא צריכה לעבור ל-DLQ כדי שתפסיק לחסום או לשרוף משאבים." }, lesson: "pr-queue-kinds" },
  { term: "GCRA", track: "principal", def: { en: "Generic Cell Rate Algorithm: a rate limiter storing one theoretical arrival time per key, equivalent to a token bucket.", he: "Generic Cell Rate Algorithm: rate limiter ששומר זמן הגעה תאורטי אחד לכל key, שקול ל-token bucket." }, lesson: "pr-rate-limiters" },
  { term: "Load shedding", track: "principal", def: { en: "Deliberately rejecting lower-priority work early and cheaply during overload so critical traffic still succeeds.", he: "דחייה מכוונת, מוקדמת וזולה של עבודה בעדיפות נמוכה בזמן עומס כדי שתעבורה קריטית עדיין תצליח." }, lesson: "pr-rate-limiters" },
  { term: "Bulkhead", track: "principal", def: { en: "Isolating resources (threads, connections, pods) per dependency so one failing dependency can't exhaust everything.", he: "בידוד משאבים (threads, connections, pods) לכל תלות כך שתלות אחת שנכשלת לא תמצה הכול." }, lesson: "pr-third-party-deps" }
);
