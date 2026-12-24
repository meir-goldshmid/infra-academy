/* How applications are put together: API vs REST, controllers / services / models, MVC and its family,
   Vue in depth, and React vs Vue vs Angular on the same screen.
   Written as tutorial articles: see "Voice" in CONTENT_SCHEMA.md. Samples that start with "Look at:" run as they are. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

// ---------- 1. API vs REST ----------
const A_ROUTER = pre(`
// Look at: one address per thing, and the method says what to do with it
type Order = { id: number; item: string };
type Reply = { status: number; body?: unknown };

const orders = new Map<number, Order>([[41, { id: 41, item: "mug" }]]);
let nextId = 42;

function handle(method: string, path: string, body?: { item: string }): Reply {
  if (path === "/orders") {
    if (method === "GET") return { status: 200, body: [...orders.values()] };
    if (method === "POST" && body) {
      const order = { id: nextId++, item: body.item };
      orders.set(order.id, order);
      return { status: 201, body: order };          // 201: created
    }
    return { status: 405 };                         // no such method here
  }
  const id = Number(path.split("/")[2]);
  const order = orders.get(id);
  if (!order) return { status: 404 };               // no such thing
  if (method === "GET") return { status: 200, body: order };
  if (method === "DELETE") { orders.delete(id); return { status: 204 }; }
  return { status: 405 };
}

function call(method: string, path: string, body?: { item: string }) {
  const r = handle(method, path, body);
  console.log(method.padEnd(6), path.padEnd(11), r.status, r.body ? JSON.stringify(r.body) : "");
}

call("GET", "/orders");
call("POST", "/orders", { item: "lamp" });
call("GET", "/orders/42");
call("DELETE", "/orders/42");
call("GET", "/orders/42");`);

const A_RETRY = pre(`
// Look at: the reply gets lost, the client tries again, and only one of the two is safe
const orders = new Map<string, string>();
let n = 0;

function post(item: string) { orders.set("order-" + ++n, item); }     // the server picks the address
function put(id: string, item: string) { orders.set(id, item); }      // the client picks the address

function withRetry(send: () => void) {
  send();        // it worked, but the reply never came back
  send();        // so the client sends the same request again
}

withRetry(() => post("mug"));
console.log("after POST twice:", orders.size, "orders");

orders.clear();
withRetry(() => put("order-7", "mug"));
console.log("after PUT twice: ", orders.size, "order");`);

const A_STYLES = pre(`
# REST: a thing with an address
GET /orders/42?include=customer

# RPC: call a function on another machine (gRPC, JSON-RPC, tRPC)
orders.GetOrder({ id: 42 })

# GraphQL: one address, and the client writes the question
POST /graphql    { order(id: 42) { status customer { name } } }

# SOAP: an XML envelope and a strict contract file (WSDL)
POST /OrderService    <soap:Envelope>...<GetOrder><Id>42</Id></GetOrder>...

# Webhook: don't ask, the other side calls you
POST https://your-app/hooks/orders    { "event": "order.paid", "id": 42 }`);

INFRA.lessons.push({
  id: "api-vs-rest", track: "web", order: 0.5, icon: "🔌", level: 1, minutes: 13,
  title: b("API vs REST: What Is the Difference?", "API מול REST: מה ההבדל?"),
  tldr: b("An API is any contract that lets one piece of code use another. REST is one style of designing such a contract over HTTP: things have addresses, and standard methods act on them. Every REST API is an API. Most APIs are not REST.",
          "API הוא כל חוזה שמאפשר לקוד אחד להשתמש בקוד אחר. REST הוא סגנון אחד לתכנון חוזה כזה מעל HTTP: לכל דבר יש כתובת, ומתודות סטנדרטיות פועלות עליו. כל REST API הוא API. רוב ה-APIs הם לא REST."),
  intro: b(`<p>Picture a planning meeting. The product manager asks, "Can partners connect to our system?" One developer answers, "Sure, we have an API." Another one frowns: "Yes, but it isn't really REST." The product manager looks from one to the other and writes down: <em>API: yes? no?</em></p><p>Both developers are right, because they are answering different questions. In this lesson we'll separate the two words, build a tiny REST API that you can run right here, and finish with a simple way to choose between REST and its alternatives.</p>`,
           `<p>דמיין ישיבת תכנון. מנהלת המוצר שואלת: "שותפים יכולים להתחבר למערכת שלנו?" מפתח אחד עונה: "בטח, יש לנו API". מפתחת אחרת מתערבת: "כן, אבל הוא לא באמת REST". מנהלת המוצר מסתכלת על שניהם ורושמת לעצמה: <em>API: יש? אין?</em></p><p>שני המפתחים צודקים, כי הם עונים על שאלות שונות. בשיעור הזה נפריד בין שתי המילים, נבנה REST API קטן שאפשר להריץ ממש כאן, ונסיים בדרך פשוטה לבחור בין REST לבין החלופות שלו.</p>`),
  analogy: b("An API is a restaurant's menu: it tells you what you can order without letting you into the kitchen. REST is one way to run the ordering: every table has a number, and everyone uses the same few words (bring, change, cancel). Other restaurants use a waiter, a tablet or a phone line. They all have a menu, but not the same way of ordering.",
             "API הוא התפריט של המסעדה: הוא אומר מה אפשר להזמין, בלי להכניס אותך למטבח. REST הוא דרך אחת לנהל את ההזמנות: לכל שולחן יש מספר, וכולם משתמשים באותן מילים בודדות (להביא, לשנות, לבטל). במסעדות אחרות מזמינים דרך מלצר, טאבלט או טלפון. לכולן יש תפריט, אבל לא אותה דרך להזמין."),
  sections: [
    sec("You already use APIs all day", "אתה כבר משתמש ב-APIs כל היום",
      `<p>Let's start with the bigger word. API stands for Application Programming Interface, and the important part is <strong>interface</strong>: the side of the code that other code is allowed to touch.</p><p>When you write <code>names.sort()</code>, you are using an API. You don't know which sorting algorithm runs, and you don't need to. You know what to give it, what you get back, and what can go wrong. Those three things together are the contract, and that contract is the API.</p><p>Notice that there was no network in that example. A web API is only one member of a large family:</p><table><tr><th>API of...</th><th>Example</th><th>How you call it</th></tr><tr><td>a library</td><td><code>names.sort()</code>, <code>json.loads()</code></td><td>a function call</td></tr><tr><td>an operating system</td><td><code>open()</code>, <code>fork()</code></td><td>a system call</td></tr><tr><td>a browser</td><td><code>document.querySelector()</code></td><td>JavaScript</td></tr><tr><td>a service on the network</td><td>payments, weather, Kubernetes</td><td>usually HTTP</td></tr></table><p>In daily conversation people say "API" and mean the last row. That's fine, as long as you remember that the word itself promises nothing about HTTP, JSON or REST.</p>`,
      `<p>נתחיל מהמילה הגדולה יותר. API הם ראשי התיבות של Application Programming Interface, והחלק החשוב הוא <strong>interface</strong>: הצד של הקוד שלקוד אחר מותר לגעת בו.</p><p>כשאתה כותב <code>names.sort()</code>, אתה משתמש ב-API. אתה לא יודע איזה אלגוריתם מיון רץ שם, וגם לא צריך לדעת. אתה יודע מה לתת לו, מה תקבל בחזרה ומה יכול להשתבש. שלושת הדברים האלה ביחד הם החוזה, והחוזה הזה הוא ה-API.</p><p>שים לב שלא הייתה שום רשת בדוגמה. web API הוא רק בן משפחה אחד מתוך משפחה גדולה:</p><table><tr><th>ה-API של...</th><th>דוגמה</th><th>איך קוראים לו</th></tr><tr><td>ספרייה</td><td><code>names.sort()</code>, <code>json.loads()</code></td><td>קריאה לפונקציה</td></tr><tr><td>מערכת הפעלה</td><td><code>open()</code>, <code>fork()</code></td><td>system call</td></tr><tr><td>דפדפן</td><td><code>document.querySelector()</code></td><td>JavaScript</td></tr><tr><td>שירות ברשת</td><td>תשלומים, מזג אוויר, Kubernetes</td><td>בדרך כלל HTTP</td></tr></table><p>בשיחה יומיומית אומרים "API" ומתכוונים לשורה האחרונה. זה בסדר גמור, כל עוד זוכרים שהמילה עצמה לא מבטיחה כלום לגבי HTTP, JSON או REST.</p>`),
    sec("So what does REST add?", "אז מה REST מוסיף?",
      `<p>Suppose you want to offer orders over HTTP. You need names for the operations, and there are endless ways to choose them: <code>/getOrder</code>, <code>/order_fetch</code>, <code>/deleteOrderById</code>. Every team invents its own, and every client has to learn it from scratch.</p><p>REST suggests a simpler deal. Give every <strong>thing</strong> an address, and use the small set of verbs that HTTP already has. <code>/orders/42</code> is an order. <code>GET</code> reads it, <code>DELETE</code> removes it. Once you know how one resource works, you can guess the rest.</p><p>Here is the whole idea in one function. Run it, and read the output from top to bottom like a conversation:</p>${A_ROUTER}<p>What just happened? We never created an address called "delete". The address stayed the same and the method changed. The answer also has a standard part: <code>201</code> means created, <code>204</code> means done with nothing to show, and the last <code>404</code> says the order is gone. A client, a proxy and a monitoring tool all understand these numbers without reading your documentation.</p><p>Try it yourself: add a <code>PATCH</code> that changes the item, and decide what it should return when the order doesn't exist.</p>`,
      `<p>נניח שאתה רוצה להציע הזמנות דרך HTTP. צריך לתת שמות לפעולות, ויש אינסוף אפשרויות: <code>/getOrder</code>, <code>/order_fetch</code>, <code>/deleteOrderById</code>. כל צוות ממציא משהו אחר, וכל לקוח צריך ללמוד הכול מההתחלה.</p><p>REST מציע עסקה פשוטה יותר. תן לכל <strong>דבר</strong> כתובת, והשתמש בקבוצה הקטנה של פעלים שכבר קיימת ב-HTTP. הכתובת <code>/orders/42</code> היא הזמנה. <code>GET</code> קורא אותה ו-<code>DELETE</code> מוחק אותה. אחרי שהבנת איך עובד משאב אחד, אפשר לנחש את השאר.</p><p>הנה כל הרעיון בפונקציה אחת. הרץ אותה וקרא את הפלט מלמעלה למטה, כמו שיחה:</p>${A_ROUTER}<p>מה קרה כאן? לא יצרנו שום כתובת בשם "delete". הכתובת נשארה אותו דבר, ורק המתודה השתנתה. גם לתשובה יש חלק סטנדרטי: <code>201</code> אומר שנוצר משהו, <code>204</code> אומר שהפעולה בוצעה ואין מה להציג, וה-<code>404</code> האחרון אומר שההזמנה כבר לא קיימת. לקוח, proxy וכלי ניטור מבינים את המספרים האלה בלי לקרוא את התיעוד שלך.</p><p>נסה בעצמך: הוסף <code>PATCH</code> שמשנה את הפריט, והחלט מה הוא צריך להחזיר כשההזמנה לא קיימת.</p>`),
    sec("The methods are promises, not decoration", "המתודות הן הבטחות, לא קישוט",
      `<p>At this point many people ask: does it really matter if I use <code>POST</code> for everything? It works, after all.</p><p>It works until something fails halfway. Imagine that the client sends an order, the server saves it, and then the connection drops before the reply arrives. From the client's side it looks like nothing happened, so it sends the request again. Let's see what each method does in that situation:</p>${A_RETRY}<p>The customer who used <code>POST</code> now has two mugs. The one who used <code>PUT</code> has one, because sending the same thing to the same address twice leaves the world in the same state. This property is called <strong>idempotent</strong>, and HTTP defines it per method:</p><table><tr><th>Method</th><th>Changes data?</th><th>Safe to send twice?</th></tr><tr><td><code>GET</code></td><td>no</td><td>yes</td></tr><tr><td><code>PUT</code>, <code>DELETE</code></td><td>yes</td><td>yes</td></tr><tr><td><code>POST</code>, <code>PATCH</code></td><td>yes</td><td>not guaranteed</td></tr></table><blockquote>⚠️ Other software relies on these promises. Browsers, proxies and SDKs may repeat a <code>GET</code> on their own, and crawlers follow links. If <code>GET /orders/42/delete</code> deletes something, sooner or later a machine will "visit" it.</blockquote><p>When you must use <code>POST</code>, for example for payments, you add the promise yourself with an idempotency key. There is a <a href="#/lesson/pr-idempotency">full lesson about that</a>.</p>`,
      `<p>בשלב הזה הרבה אנשים שואלים: זה באמת משנה אם אשתמש ב-<code>POST</code> לכל דבר? הרי זה עובד.</p><p>זה עובד עד שמשהו נכשל באמצע. דמיין שהלקוח שולח הזמנה, השרת שומר אותה, ואז החיבור נופל לפני שהתשובה מגיעה. מהצד של הלקוח נראה שלא קרה כלום, ולכן הוא שולח את הבקשה שוב. בוא נראה מה כל מתודה עושה במצב כזה:</p>${A_RETRY}<p>הלקוח שהשתמש ב-<code>POST</code> קיבל שני ספלים. זה שהשתמש ב-<code>PUT</code> קיבל אחד, כי לשלוח את אותו דבר לאותה כתובת פעמיים משאיר את העולם באותו מצב. לתכונה הזו קוראים <strong>idempotent</strong>, ו-HTTP מגדיר אותה לכל מתודה:</p><table><tr><th>מתודה</th><th>משנה נתונים?</th><th>בטוח לשלוח פעמיים?</th></tr><tr><td><code>GET</code></td><td>לא</td><td>כן</td></tr><tr><td><code>PUT</code>, <code>DELETE</code></td><td>כן</td><td>כן</td></tr><tr><td><code>POST</code>, <code>PATCH</code></td><td>כן</td><td>לא מובטח</td></tr></table><blockquote>⚠️ תוכנות אחרות סומכות על ההבטחות האלה. דפדפנים, proxies ו-SDKs עלולים לחזור על <code>GET</code> מיוזמתם, ו-crawlers עוקבים אחרי קישורים. אם <code>GET /orders/42/delete</code> מוחק משהו, במוקדם או במאוחר איזו מכונה "תבקר" שם.</blockquote><p>כשחייבים להשתמש ב-<code>POST</code>, למשל בתשלומים, מוסיפים את ההבטחה בעצמנו עם idempotency key. יש על זה <a href="#/lesson/pr-idempotency">שיעור שלם</a>.</p>`),
    sec("\"It isn't really REST\"", "\"זה לא באמת REST\"",
      `<p>Now we can return to the developer from the meeting. What did she mean?</p><p>REST was described by Roy Fielding in his doctoral dissertation in 2000, and his definition is stricter than the way the word is used today. A popular way to see the distance is the Richardson maturity model, which works like a ladder:</p><ol><li><strong>Level 0:</strong> one address, and everything is a <code>POST</code> to it.</li><li><strong>Level 1:</strong> every thing has its own address.</li><li><strong>Level 2:</strong> HTTP methods and status codes are used as intended. Our small example is here.</li><li><strong>Level 3:</strong> replies contain links to the next possible actions, so a client can discover them. This is known as HATEOAS.</li></ol><p>By Fielding's definition, only the top step is REST. In practice, the great majority of APIs that call themselves REST stop at level 2, and they serve their users very well. Few clients would know what to do with the links anyway.</p><p>So when someone says "it isn't really REST", ask which part they mean. If they miss the links, you can usually relax. If they mean that errors come back as <code>200 OK</code> with <code>{"error": true}</code> inside, that's a real problem: your monitoring will show a healthy service while customers fail.</p>`,
      `<p>עכשיו אפשר לחזור למפתחת מהישיבה. למה היא התכוונה?</p><p>את REST תיאר Roy Fielding בעבודת הדוקטורט שלו בשנת 2000, וההגדרה שלו מחמירה יותר מהשימוש במילה היום. דרך נפוצה לראות את המרחק היא מודל הבגרות של Richardson, שבנוי כמו סולם:</p><ol><li><strong>רמה 0:</strong> כתובת אחת, וכל דבר הוא <code>POST</code> אליה.</li><li><strong>רמה 1:</strong> לכל דבר יש כתובת משלו.</li><li><strong>רמה 2:</strong> משתמשים במתודות ובקודי הסטטוס של HTTP כמו שהתכוונו. הדוגמה הקטנה שלנו נמצאת כאן.</li><li><strong>רמה 3:</strong> התשובות כוללות קישורים לפעולות הבאות האפשריות, כך שהלקוח יכול לגלות אותן. לזה קוראים HATEOAS.</li></ol><p>לפי ההגדרה של Fielding, רק המדרגה העליונה היא REST. בפועל, הרוב הגדול של ה-APIs שקוראים לעצמם REST נעצרים ברמה 2, והם משרתים את המשתמשים שלהם מצוין. ממילא מעט לקוחות היו יודעים מה לעשות עם הקישורים.</p><p>אז כשמישהו אומר "זה לא באמת REST", שאל לאיזה חלק הוא מתכוון. אם חסרים לו הקישורים, בדרך כלל אפשר להירגע. אם הוא מתכוון לזה ששגיאות חוזרות כ-<code>200 OK</code> עם <code>{"error": true}</code> בפנים, זו בעיה אמיתית: הניטור יראה שירות בריא בזמן שלקוחות נכשלים.</p>`),
    sec("The same question in five styles", "אותה שאלה בחמישה סגנונות",
      `<p>REST has neighbours, and you will meet all of them. The easiest way to feel the difference is to ask the same question, "what is the status of order 42 and who is the customer?", in each style:</p>${A_STYLES}<p>Look at who holds the power in each one. In REST the server decides what an order looks like. In GraphQL the client decides which fields it wants, which is great for a mobile screen and harder to cache and protect. RPC doesn't pretend there are "things" at all: it's a function call that happens to cross the network. A webhook turns the direction around, so you don't have to keep asking.</p><table><tr><th>Your situation</th><th>A good first choice</th><th>Why</th></tr><tr><td>Public API for partners</td><td>REST</td><td>everyone can call it, even with curl</td></tr><tr><td>Many internal services talking fast</td><td>gRPC</td><td>strict contract, generated code, small messages</td></tr><tr><td>Many screens, each needs different fields</td><td>GraphQL</td><td>the client asks for exactly what it shows</td></tr><tr><td>"Tell me when it happens"</td><td>webhook</td><td>no polling</td></tr><tr><td>Banks, government, old enterprise systems</td><td>SOAP</td><td>you don't choose it, it's already there</td></tr></table><p>These are not rivals in a cage. A normal company offers REST to partners, uses gRPC inside and sends webhooks for events, all at the same time.</p>`,
      `<p>ל-REST יש שכנים, ואתה תפגוש את כולם. הדרך הקלה להרגיש את ההבדל היא לשאול את אותה שאלה, "מה הסטטוס של הזמנה 42 ומי הלקוח?", בכל אחד מהסגנונות:</p>${A_STYLES}<p>שים לב מי מחזיק בכוח בכל סגנון. ב-REST השרת מחליט איך נראית הזמנה. ב-GraphQL הלקוח מחליט אילו שדות הוא רוצה, וזה מצוין למסך במובייל אבל קשה יותר ל-cache ולהגנה. RPC בכלל לא מעמיד פנים שיש "דברים": זו קריאה לפונקציה שבמקרה עוברת ברשת. webhook הופך את הכיוון, כך שלא צריך לשאול שוב ושוב.</p><table><tr><th>המצב שלך</th><th>בחירה ראשונה טובה</th><th>למה</th></tr><tr><td>API ציבורי לשותפים</td><td>REST</td><td>כל אחד יכול לקרוא לו, אפילו עם curl</td></tr><tr><td>הרבה שירותים פנימיים שמדברים מהר</td><td>gRPC</td><td>חוזה קשיח, קוד שנוצר אוטומטית, הודעות קטנות</td></tr><tr><td>הרבה מסכים, וכל אחד צריך שדות אחרים</td><td>GraphQL</td><td>הלקוח מבקש בדיוק את מה שהוא מציג</td></tr><tr><td>"תודיע לי כשזה קורה"</td><td>webhook</td><td>לא צריך לשאול כל הזמן</td></tr><tr><td>בנקים, ממשלה, מערכות ארגוניות ותיקות</td><td>SOAP</td><td>לא אתה בוחר, הוא כבר שם</td></tr></table><p>אלה לא יריבים בזירה. חברה רגילה מציעה REST לשותפים, משתמשת ב-gRPC בפנים ושולחת webhooks על אירועים, הכול במקביל.</p>`),
    sec("What to remember, and where to go next", "מה לזכור, ולאן ממשיכים",
      `<p>Let's go back to the meeting one last time. "Can partners connect to our system?" is a question about an <strong>API</strong>: is there a contract they can use? "Is it REST?" is a question about <strong>style</strong>: will it behave the way they expect from HTTP?</p><p>If you keep only three things from this lesson, keep these. An API is a contract. REST gives things addresses and lets standard methods act on them. And the methods carry promises that other software relies on, so use them honestly.</p><p>From here, two directions are natural. To design an API that survives years of clients, continue to <a href="#/lesson/pr-api-design">API design review</a>. To see what stands behind the address, how the code of such a service is arranged, continue to <a href="#/lesson/app-layers">controllers, services and models</a>.</p>`,
      `<p>נחזור לישיבה בפעם האחרונה. "שותפים יכולים להתחבר למערכת שלנו?" זו שאלה על <strong>API</strong>: האם יש חוזה שאפשר להשתמש בו? "זה REST?" זו שאלה על <strong>סגנון</strong>: האם הוא יתנהג כמו שמצפים מ-HTTP?</p><p>אם תיקח מהשיעור רק שלושה דברים, קח את אלה. API הוא חוזה. REST נותן לדברים כתובות ומאפשר למתודות סטנדרטיות לפעול עליהם. והמתודות נושאות הבטחות שתוכנות אחרות סומכות עליהן, אז השתמש בהן ביושר.</p><p>מכאן יש שני כיוונים טבעיים. כדי לתכנן API שישרוד שנים של לקוחות, המשך אל <a href="#/lesson/pr-api-design">סקירת תכנון של API</a>. כדי לראות מה עומד מאחורי הכתובת, ואיך מסודר הקוד של שירות כזה, המשך אל <a href="#/lesson/app-layers">controllers, services ו-models</a>.</p>`)
  ],
  handsOn: [
    { cmd: "curl -i https://api.github.com/repos/kubernetes/kubernetes", what: b("Call a real REST API. The first line is the status, then come the headers, then the thing itself as JSON.", "לקרוא ל-REST API אמיתי. השורה הראשונה היא הסטטוס, אחריה ה-headers, ואז הדבר עצמו כ-JSON.") },
    { cmd: "curl -i https://api.github.com/repos/kubernetes/no-such-repo", what: b("Ask for something that doesn't exist and find the 404. The body explains, but the number is enough for a machine.", "לבקש משהו שלא קיים ולמצוא את ה-404. ה-body מסביר, אבל למכונה מספיק המספר.") },
    { cmd: "curl -s https://api.github.com | head -20", what: b("The root returns a list of links to other resources: a small taste of level 3.", "הכתובת הראשית מחזירה רשימת קישורים למשאבים אחרים: טעימה קטנה מרמה 3.") }
  ],
  mnemonic: b("API is the menu. REST is one way to order: nouns in the address, verbs in the method.", "API הוא התפריט. REST הוא דרך אחת להזמין: שמות עצם בכתובת, פעלים במתודה."),
  pitfalls: [
    b("Putting verbs in addresses, like <code>POST /createOrder</code>. It works, but every client has to learn your private vocabulary.", "פעלים בתוך הכתובת, כמו <code>POST /createOrder</code>. זה עובד, אבל כל לקוח צריך ללמוד את המילון הפרטי שלך."),
    b("Returning <code>200 OK</code> with an error inside. Dashboards, retries and alerts all look at the status code first.", "להחזיר <code>200 OK</code> עם שגיאה בפנים. דשבורדים, ניסיונות חוזרים והתראות מסתכלים קודם על קוד הסטטוס."),
    b("Choosing GraphQL or gRPC because it's newer. Choose by who the client is and what it needs.", "לבחור GraphQL או gRPC כי זה חדש יותר. בוחרים לפי מי הלקוח ומה הוא צריך.")
  ],
  interview: [
    { q: b("What is the difference between an API and a REST API?", "מה ההבדל בין API לבין REST API?"),
      a: b("An API is any contract between two pieces of code: a library, an operating system, a service. REST is an architectural style for APIs over the network: resources with addresses, a uniform set of methods, stateless requests. So REST API is a subset. I'd add that most so-called REST APIs use resources, methods and status codes properly but skip hypermedia links, and that is usually a reasonable choice.", "API הוא כל חוזה בין שני קטעי קוד: ספרייה, מערכת הפעלה, שירות. REST הוא סגנון ארכיטקטורה ל-APIs ברשת: משאבים עם כתובות, קבוצה אחידה של מתודות ובקשות stateless. כלומר REST API הוא תת-קבוצה. הייתי מוסיף שרוב מה שמכונה REST API משתמש נכון במשאבים, במתודות ובקודי סטטוס אבל מדלג על קישורי hypermedia, ובדרך כלל זו בחירה סבירה.") },
    { q: b("Why does it matter that PUT is idempotent and POST is not?", "למה חשוב ש-PUT הוא idempotent ו-POST לא?"),
      a: b("Because networks lose replies. A client that got no answer can't know if the action happened. With an idempotent method it can simply send it again. With POST a retry may create a second order or a second charge, so I add an idempotency key that the server remembers.", "כי רשתות מאבדות תשובות. לקוח שלא קיבל תשובה לא יכול לדעת אם הפעולה קרתה. עם מתודה שהיא idempotent הוא פשוט שולח שוב. עם POST ניסיון חוזר עלול ליצור הזמנה שנייה או חיוב שני, ולכן אני מוסיף idempotency key שהשרת זוכר.") }
  ],
  quiz: [
    { q: b("Which sentence is correct?", "איזה משפט נכון?"),
      options: [b("API and REST are two names for the same thing", "API ו-REST הם שני שמות לאותו דבר"), b("Every REST API is an API, but not the other way around", "כל REST API הוא API, אבל לא להפך"), b("An API must use HTTP", "API חייב להשתמש ב-HTTP"), b("REST is a protocol that replaces HTTP", "REST הוא פרוטוקול שמחליף את HTTP")], answer: 1,
      explain: b("API is the general idea of a contract. REST is one style of it, and it's a style, not a protocol.", "API הוא הרעיון הכללי של חוזה. REST הוא סגנון אחד שלו, והוא סגנון ולא פרוטוקול.") },
    { q: b("A client didn't get a reply and sends the same request again. Which one is risky?", "לקוח לא קיבל תשובה ושולח שוב את אותה בקשה. איזו מהן מסוכנת?"),
      options: [b("GET /orders/42", "GET /orders/42"), b("PUT /orders/42", "PUT /orders/42"), b("POST /orders", "POST /orders"), b("DELETE /orders/42", "DELETE /orders/42")], answer: 2,
      explain: b("POST to a collection creates a new thing every time. The other three leave the same state when repeated.", "POST לאוסף יוצר דבר חדש בכל פעם. שלוש האחרות משאירות אותו מצב גם כשחוזרים עליהן.") },
    { q: b("A mobile screen needs five fields from three resources, and every screen needs different ones. Which style was made for this?", "מסך במובייל צריך חמישה שדות משלושה משאבים, וכל מסך צריך שדות אחרים. איזה סגנון נוצר בשביל זה?"),
      options: [b("SOAP", "SOAP"), b("Webhook", "Webhook"), b("GraphQL", "GraphQL"), b("Level 0 HTTP", "HTTP ברמה 0")], answer: 2,
      explain: b("In GraphQL the client writes the question, so one call returns exactly those fields.", "ב-GraphQL הלקוח כותב את השאלה, ולכן קריאה אחת מחזירה בדיוק את השדות האלה.") }
  ],
  related: ["pr-api-design", "pr-integration-styles", "pr-idempotency", "arch-graphql-production", "app-layers"]
});
G("API", "web", "api-vs-rest", "A contract that lets one piece of code use another: what you may ask, what you get, what can go wrong.", "חוזה שמאפשר לקוד אחד להשתמש בקוד אחר: מה אפשר לבקש, מה מקבלים ומה יכול להשתבש.");
G("REST", "web", "api-vs-rest", "A style for APIs over HTTP: every thing has an address, and standard methods act on it.", "סגנון ל-APIs מעל HTTP: לכל דבר יש כתובת, ומתודות סטנדרטיות פועלות עליו.", ["RESTful"]);
G("HATEOAS", "web", "api-vs-rest", "Replies that include links to the next possible actions. The top step of REST, rarely used in practice.", "תשובות שכוללות קישורים לפעולות הבאות האפשריות. המדרגה העליונה של REST, ונדירה בפועל.");

// ---------- 2. Controllers, services, models ----------
const B_FAT = pre(`
// Look at: one handler that reads HTTP, decides about money and talks to the database
const db = { orders: new Map([[42, { id: 42, total: 200, status: "paid", daysAgo: 3 }]]) };

function cancelOrder(req: { params: { id: string } }) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return { status: 400, body: "bad id" };    // HTTP
  const order = db.orders.get(id);                                      // storage
  if (!order) return { status: 404, body: "no such order" };            // HTTP
  if (order.status === "shipped") return { status: 409, body: "already shipped" };
  const refund = order.daysAgo <= 14 ? order.total : order.total / 2;   // a business rule!
  order.status = "cancelled";                                           // storage
  return { status: 200, body: { refund } };                             // HTTP
}

console.log(cancelOrder({ params: { id: "42" } }));
console.log(cancelOrder({ params: { id: "abc" } }));`);

const B_LAYERS = pre(`
// Look at: the same rule serves a web request and a nightly job, and it knows about neither
// --- model: what an order is
type Order = { id: number; total: number; status: "paid" | "shipped" | "cancelled"; daysAgo: number };

// --- repository: where orders live
class OrderRepository {
  private rows = new Map<number, Order>([
    [42, { id: 42, total: 200, status: "paid", daysAgo: 3 }],
    [43, { id: 43, total: 80, status: "shipped", daysAgo: 1 }],
    [44, { id: 44, total: 100, status: "paid", daysAgo: 30 }],
  ]);
  find(id: number) { return this.rows.get(id); }
  save(o: Order) { this.rows.set(o.id, o); }
}

// --- service: what the business allows
class OrderService {
  private repo: OrderRepository;
  constructor(repo: OrderRepository) { this.repo = repo; }
  cancel(id: number): { refund: number } {
    const order = this.repo.find(id);
    if (!order) throw new Error("NOT_FOUND");
    if (order.status === "shipped") throw new Error("ALREADY_SHIPPED");
    const refund = order.daysAgo <= 14 ? order.total : order.total / 2;
    this.repo.save({ ...order, status: "cancelled" });
    return { refund };
  }
}

// --- controller: translate HTTP to a call, and the result back to HTTP
const STATUS: Record<string, number> = { NOT_FOUND: 404, ALREADY_SHIPPED: 409 };
class OrderController {
  private service: OrderService;
  constructor(service: OrderService) { this.service = service; }
  cancel(params: { id: string }) {
    const id = Number(params.id);
    if (!Number.isInteger(id)) return { status: 400, body: "bad id" };
    try { return { status: 200, body: this.service.cancel(id) }; }
    catch (e) {
      const code = (e as Error).message;
      return { status: STATUS[code] ?? 500, body: code };
    }
  }
}

const service = new OrderService(new OrderRepository());
const http = new OrderController(service);
console.log("web:", http.cancel({ id: "42" }));
console.log("web:", http.cancel({ id: "43" }));
console.log("job:", service.cancel(44));          // no HTTP anywhere`);

const B_DTO = pre(`
// Look at: one new column in the table, and it is already on the internet
type UserRow = { id: number; email: string; passwordHash: string };       // how we store it
const row: UserRow = { id: 7, email: "dev@example.com", passwordHash: "$argon2id$v=19$..." };

const careless = JSON.stringify(row);             // return the row as it is

type UserDto = { id: number; email: string };     // what we promise to clients
const toDto = (u: UserRow): UserDto => ({ id: u.id, email: u.email });

console.log("row: ", careless);
console.log("dto: ", JSON.stringify(toDto(row)));`);

INFRA.lessons.push({
  id: "app-layers", track: "codedesign", order: 13, icon: "🍰", level: 1, minutes: 15,
  title: b("Controllers, Services and Models: Who Does What?", "Controllers, services ו-models: מי עושה מה?"),
  tldr: b("The controller translates between HTTP and your code. The service decides what the business allows. The model describes the things you work with. Keep each question in its own place, and you can change one without breaking the others.",
          "ה-controller מתרגם בין HTTP לקוד שלך. ה-service מחליט מה העסק מרשה. ה-model מתאר את הדברים שעובדים איתם. כשכל שאלה נשארת במקום שלה, אפשר לשנות אחת בלי לשבור את האחרות."),
  intro: b(`<p>You join a new project, open the code and find three folders: <code>controllers</code>, <code>services</code>, <code>models</code>. Your first task sounds small: "customers who cancel after 14 days should get half of their money back". Where do you write it?</p><p>If you have ever stood in front of those folders and guessed, this lesson is for you. We'll start with one function that does everything, feel exactly where it hurts, and then take it apart. By the end you'll have a short list of questions that tells you where almost any line belongs.</p>`,
           `<p>הצטרפת לפרויקט חדש, פתחת את הקוד ומצאת שלוש תיקיות: <code>controllers</code>, <code>services</code>, <code>models</code>. המשימה הראשונה שלך נשמעת קטנה: "לקוחות שמבטלים אחרי 14 יום יקבלו חצי מהכסף בחזרה". איפה כותבים את זה?</p><p>אם אי פעם עמדת מול התיקיות האלה וניחשת, השיעור הזה בשבילך. נתחיל מפונקציה אחת שעושה הכול, נרגיש בדיוק איפה זה כואב, ואז נפרק אותה. בסוף תהיה לך רשימה קצרה של שאלות שאומרת לאן שייכת כמעט כל שורה.</p>`),
  analogy: b("In a restaurant, the waiter speaks with the guests, the chef decides how the dish is made, and the pantry keeps the ingredients. The waiter doesn't cook, and the chef doesn't care whether the order came from a table or from a delivery app. That's exactly why the restaurant could add deliveries without changing a single recipe.",
             "במסעדה המלצר מדבר עם האורחים, השף מחליט איך מכינים את המנה, והמזווה שומר את המצרכים. המלצר לא מבשל, ולשף לא משנה אם ההזמנה הגיעה משולחן או מאפליקציית משלוחים. בדיוק בגלל זה המסעדה הוסיפה משלוחים בלי לשנות אף מתכון."),
  diagram: "HTTP request -> [controller] -> [service] -> [repository] -> database\n                                    ^\nnightly job, queue, CLI ------------+      the model travels between them",
  sections: [
    sec("It starts with one innocent function", "זה מתחיל מפונקציה אחת תמימה",
      `<p>Nobody plans a mess. The first version of a feature is usually one function, and it looks perfectly reasonable:</p>${B_FAT}<p>Run it. It works, it's short, and for a weekend project I would leave it exactly like this.</p><p>But look at the comments on the right. In twelve lines we moved between three worlds: HTTP (status codes, parameters), storage (the <code>db</code>) and business (who gets how much money back). They live together happily until the next request arrives.</p><p>And it does arrive. Operations want a nightly job that cancels orders nobody paid for. The refund rule is just what they need, but it's locked inside a function that expects a web request. So someone copies the line. Now the rule exists twice, and in six months, when it changes, only one of the copies will be updated.</p>`,
      `<p>אף אחד לא מתכנן בלגן. הגרסה הראשונה של פיצ'ר היא בדרך כלל פונקציה אחת, והיא נראית הגיונית לגמרי:</p>${B_FAT}<p>הרץ אותה. היא עובדת, היא קצרה, ובפרויקט של סוף שבוע הייתי משאיר אותה בדיוק ככה.</p><p>אבל תסתכל על ההערות מימין. בתריסר שורות עברנו בין שלושה עולמות: HTTP (קודי סטטוס, פרמטרים), אחסון (ה-<code>db</code>) ועסק (מי מקבל כמה כסף בחזרה). הם חיים ביחד בשלום עד שמגיעה הבקשה הבאה.</p><p>והיא מגיעה. בתפעול רוצים משימה לילית שמבטלת הזמנות שאף אחד לא שילם עליהן. כלל ההחזר הוא בדיוק מה שהם צריכים, אבל הוא נעול בתוך פונקציה שמצפה לבקשת web. אז מישהו מעתיק את השורה. עכשיו הכלל קיים פעמיים, וכשהוא ישתנה בעוד חצי שנה, רק אחד העותקים יתעדכן.</p>`),
    sec("Three jobs, three homes", "שלושה תפקידים, שלושה בתים",
      `<p>The way out is to notice that each line in that function answers a different question. Once you see the questions, the folders make sense:</p><table><tr><th>Layer</th><th>The question it answers</th><th>Knows about</th></tr><tr><td><strong>Controller</strong></td><td>What did the caller ask, and how do I phrase the answer?</td><td>HTTP</td></tr><tr><td><strong>Service</strong></td><td>Is this allowed, and what should happen?</td><td>the business</td></tr><tr><td><strong>Repository</strong></td><td>Where is it stored, and how do I get it?</td><td>the database</td></tr><tr><td><strong>Model</strong></td><td>What is an order?</td><td>only itself</td></tr></table><p>The repository isn't always a separate folder. In many projects the ORM plays that role. But the question is always there, so it helps to have a name for it.</p><p>There is one rule about direction: <strong>calls go down, never up</strong>. A controller calls a service. A service never touches a request or a status code. If you see <code>res.status(404)</code> inside a service, the waiter has walked into the kitchen.</p>`,
      `<p>הדרך החוצה היא לשים לב שכל שורה בפונקציה הזו עונה על שאלה אחרת. ברגע שרואים את השאלות, התיקיות נעשות ברורות:</p><table><tr><th>שכבה</th><th>השאלה שהיא עונה עליה</th><th>מה היא מכירה</th></tr><tr><td><strong>Controller</strong></td><td>מה הקורא ביקש, ואיך לנסח את התשובה?</td><td>HTTP</td></tr><tr><td><strong>Service</strong></td><td>האם זה מותר, ומה צריך לקרות?</td><td>את העסק</td></tr><tr><td><strong>Repository</strong></td><td>איפה זה שמור, ואיך מביאים את זה?</td><td>את ה-database</td></tr><tr><td><strong>Model</strong></td><td>מהי הזמנה?</td><td>רק את עצמו</td></tr></table><p>ה-repository הוא לא תמיד תיקייה נפרדת. בהרבה פרויקטים ה-ORM ממלא את התפקיד. אבל השאלה תמיד קיימת, ולכן נוח שיש לה שם.</p><p>יש כלל אחד לגבי הכיוון: <strong>הקריאות יורדות, ואף פעם לא עולות</strong>. controller קורא ל-service. ה-service אף פעם לא נוגע ב-request או בקוד סטטוס. אם אתה רואה <code>res.status(404)</code> בתוך service, המלצר נכנס למטבח.</p>`),
    sec("Let's take the function apart", "בוא נפרק את הפונקציה",
      `<p>Here is the same feature again, split by those questions. It's longer, so don't read it line by line. Read the four headings first, then the last three lines:</p>${B_LAYERS}<p>The last line is the reason we did all this. The nightly job calls <code>service.cancel(44)</code> and gets the 14-day rule for free. There is one copy of the rule, and it sits in the place where you would look for it.</p><p>Look also at how errors travel. The service throws <code>ALREADY_SHIPPED</code>, which is a fact about the business. Only the controller knows that on the web this fact is called <code>409</code>. A command-line tool would print a sentence instead, and the service wouldn't notice the difference.</p><p>There is a second gift here: testing. To check the refund rule you create a service with a fake repository and call one method. No server, no database, and it runs in milliseconds.</p>`,
      `<p>הנה אותו פיצ'ר שוב, מחולק לפי השאלות האלה. הוא ארוך יותר, אז אל תקרא אותו שורה אחרי שורה. קרא קודם את ארבע הכותרות, ואז את שלוש השורות האחרונות:</p>${B_LAYERS}<p>השורה האחרונה היא הסיבה שעשינו את כל זה. המשימה הלילית קוראת ל-<code>service.cancel(44)</code> ומקבלת את כלל ה-14 יום בחינם. יש עותק אחד של הכלל, והוא יושב במקום שבו היית מחפש אותו.</p><p>שים לב גם איך שגיאות עוברות. ה-service זורק <code>ALREADY_SHIPPED</code>, וזו עובדה על העסק. רק ה-controller יודע שב-web קוראים לעובדה הזו <code>409</code>. כלי של שורת פקודה היה מדפיס משפט במקום זה, וה-service לא היה מרגיש בהבדל.</p><p>יש כאן מתנה שנייה: טסטים. כדי לבדוק את כלל ההחזר יוצרים service עם repository מזויף וקוראים ל-method אחת. בלי שרת, בלי database, וזה רץ במילישניות.</p>`),
    sec("Why does everyone mean something else by \"model\"?", "למה כל אחד מתכוון למשהו אחר כשהוא אומר \"model\"?",
      `<p>Controllers and services are fairly clear. "Model" is the word that causes arguments, because people use it for at least three different things:</p><ul><li>the <strong>entity</strong>: the shape of a row, as the database knows it;</li><li>the <strong>domain model</strong>: the thing as the business sees it, sometimes with behaviour of its own;</li><li>the <strong>DTO</strong> (data transfer object): the shape you promise to the outside world.</li></ul><p>In a small app one class plays all three roles, and that feels efficient. Here is the day it stops being efficient:</p>${B_DTO}<p>Nobody decided to publish password hashes. Someone added a column, and the API returned "the user". A separate DTO turns this around: a new column stays private until someone adds it on purpose.</p><p>It also protects you in the other direction. When you rename a column in the database, the DTO keeps its old field name, and the mobile app that was installed two years ago still works.</p>`,
      `<p>controllers ו-services די ברורים. "model" היא המילה שגורמת לוויכוחים, כי משתמשים בה לפחות לשלושה דברים שונים:</p><ul><li><strong>entity</strong>: הצורה של שורה, כמו שה-database מכיר אותה;</li><li><strong>domain model</strong>: הדבר כמו שהעסק רואה אותו, לפעמים עם התנהגות משלו;</li><li><strong>DTO</strong> (data transfer object): הצורה שמבטיחים לעולם החיצון.</li></ul><p>באפליקציה קטנה class אחת ממלאת את שלושת התפקידים, וזה מרגיש יעיל. הנה היום שבו זה מפסיק להיות יעיל:</p>${B_DTO}<p>אף אחד לא החליט לפרסם hash של סיסמאות. מישהו הוסיף עמודה, וה-API החזיר "את המשתמש". DTO נפרד הופך את המצב: עמודה חדשה נשארת פרטית עד שמישהו מוסיף אותה בכוונה.</p><p>הוא מגן גם בכיוון השני. כשאתה משנה שם של עמודה ב-database, ה-DTO שומר על שם השדה הישן, והאפליקציה שהותקנה לפני שנתיים ממשיכה לעבוד.</p>`),
    sec("\"Where does this line go?\"", "\"לאן שייכת השורה הזו?\"",
      `<p>This is the part to keep open next to you in the first weeks. When you are not sure, ask: <em>if tomorrow the same action came from a queue instead of a browser, would I still need this line?</em> If yes, it belongs in the service or below. If no, it belongs in the controller.</p><table><tr><th>The line</th><th>Its home</th><th>Why</th></tr><tr><td>"<code>id</code> must be a number"</td><td>controller</td><td>it's about the format of the request</td></tr><tr><td>"you can't cancel a shipped order"</td><td>service</td><td>true for every caller</td></tr><tr><td>Who is this user? (reading the token)</td><td>middleware, before the controller</td><td>same for all routes</td></tr><tr><td>May this user cancel <em>this</em> order?</td><td>service</td><td>it needs the order to answer</td></tr><tr><td>Start and commit a transaction</td><td>service</td><td>it knows which changes belong together</td></tr><tr><td>The SQL query</td><td>repository</td><td>the only place that knows the tables</td></tr><tr><td>Turning an error into 404 or 409</td><td>controller, or one shared error handler</td><td>it's HTTP language</td></tr></table><p>So where does "half the money after 14 days" go? By now you can probably answer: the service. It's true no matter who asks.</p>`,
      `<p>את החלק הזה כדאי להשאיר פתוח לידך בשבועות הראשונים. כשאתה לא בטוח, שאל: <em>אם מחר אותה פעולה תגיע מתור ולא מדפדפן, האם עדיין אצטרך את השורה הזו?</em> אם כן, היא שייכת ל-service או מתחתיו. אם לא, היא שייכת ל-controller.</p><table><tr><th>השורה</th><th>הבית שלה</th><th>למה</th></tr><tr><td>"<code>id</code> חייב להיות מספר"</td><td>controller</td><td>זה עניין של פורמט הבקשה</td></tr><tr><td>"אי אפשר לבטל הזמנה שנשלחה"</td><td>service</td><td>נכון לכל מי שקורא</td></tr><tr><td>מי המשתמש הזה? (קריאת ה-token)</td><td>middleware, לפני ה-controller</td><td>אותו דבר בכל הנתיבים</td></tr><tr><td>מותר למשתמש הזה לבטל את ההזמנה <em>הזו</em>?</td><td>service</td><td>צריך את ההזמנה כדי לענות</td></tr><tr><td>לפתוח ולסגור transaction</td><td>service</td><td>הוא יודע אילו שינויים שייכים יחד</td></tr><tr><td>שאילתת ה-SQL</td><td>repository</td><td>המקום היחיד שמכיר את הטבלאות</td></tr><tr><td>להפוך שגיאה ל-404 או 409</td><td>controller, או error handler משותף אחד</td><td>זו השפה של HTTP</td></tr></table><p>אז לאן שייך "חצי מהכסף אחרי 14 יום"? כנראה שכבר אפשר לענות לבד: ל-service. זה נכון בלי קשר למי ששואל.</p>`),
    sec("The same layers in your framework, and when to skip them", "אותן שכבות ב-framework שלך, ומתי לוותר עליהן",
      `<p>Every framework has its own words for this, but after this lesson you'll recognise the characters:</p><table><tr><th>Framework</th><th>Controller</th><th>Service</th><th>Storage and model</th></tr><tr><td>Spring Boot</td><td><code>@RestController</code></td><td><code>@Service</code></td><td><code>@Repository</code>, <code>@Entity</code></td></tr><tr><td>ASP.NET Core</td><td><code>ControllerBase</code> or minimal API</td><td>a class you register in DI</td><td><code>DbContext</code> and entities</td></tr><tr><td>NestJS</td><td><code>@Controller</code></td><td><code>@Injectable</code> provider</td><td>depends on the ORM</td></tr><tr><td>Django</td><td>the <em>view</em> (yes, really)</td><td>no built-in home, teams add one</td><td><code>models.Model</code></td></tr><tr><td>Express</td><td>a route handler</td><td>a plain module</td><td>whatever you choose</td></tr></table><p>One honest warning before you go and add layers everywhere. A service whose methods only call the repository with the same name adds a file and no value:</p><pre>getUser(id) { return this.repo.getUser(id); }</pre><p>In a small CRUD tool it's fine for a controller to use the ORM directly. Add the service when the first real rule appears, or when a second caller needs the same action. Layers are there to separate decisions. Where there is no decision, there is nothing to separate.</p><p>Next: where the names come from and why the frontend uses other letters, in <a href="#/lesson/mvc-mvvm">MVC, MVP and MVVM</a>.</p>`,
      `<p>לכל framework יש מילים משלו, אבל אחרי השיעור הזה תזהה את הדמויות:</p><table><tr><th>Framework</th><th>Controller</th><th>Service</th><th>אחסון ו-model</th></tr><tr><td>Spring Boot</td><td><code>@RestController</code></td><td><code>@Service</code></td><td><code>@Repository</code>, <code>@Entity</code></td></tr><tr><td>ASP.NET Core</td><td><code>ControllerBase</code> או minimal API</td><td>class שרושמים ב-DI</td><td><code>DbContext</code> ו-entities</td></tr><tr><td>NestJS</td><td><code>@Controller</code></td><td>provider עם <code>@Injectable</code></td><td>תלוי ב-ORM</td></tr><tr><td>Django</td><td>דווקא ה-<em>view</em></td><td>אין בית מובנה, וצוותים מוסיפים אחד</td><td><code>models.Model</code></td></tr><tr><td>Express</td><td>route handler</td><td>מודול רגיל</td><td>מה שתבחר</td></tr></table><p>אזהרה כנה אחת לפני שאתה מוסיף שכבות בכל מקום. service שכל method שלו רק קוראת ל-repository באותו שם מוסיף קובץ ולא מוסיף ערך:</p><pre>getUser(id) { return this.repo.getUser(id); }</pre><p>בכלי CRUD קטן זה בסדר ש-controller ישתמש ישירות ב-ORM. הוסף service כשמופיע הכלל האמיתי הראשון, או כשעוד מישהו צריך את אותה פעולה. שכבות נועדו להפריד בין החלטות. איפה שאין החלטה, אין מה להפריד.</p><p>השיעור הבא: מאיפה הגיעו השמות, ולמה ב-frontend משתמשים באותיות אחרות, ב-<a href="#/lesson/mvc-mvvm">MVC, MVP ו-MVVM</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE 'res\\.status|HttpStatus|StatusCode' src/services/", what: b("Is HTTP leaking into your services? Every match is a waiter in the kitchen.", "האם HTTP דולף לתוך ה-services? כל תוצאה היא מלצר במטבח.") },
    { cmd: "wc -l src/controllers/* | sort -n | tail -5", what: b("The longest controllers are the first place to look for rules that should move to a service.", "ה-controllers הארוכים ביותר הם המקום הראשון לחפש כללים שצריכים לעבור ל-service.") },
    { cmd: "grep -rnE 'SELECT|INSERT|UPDATE' src/controllers/", what: b("SQL in a controller means that the storage question is answered in the wrong place.", "SQL בתוך controller אומר שעונים על שאלת האחסון במקום הלא נכון.") }
  ],
  mnemonic: b("Controller translates, service decides, model describes, repository remembers.", "ה-controller מתרגם, ה-service מחליט, ה-model מתאר, ה-repository זוכר."),
  pitfalls: [
    b("Business rules in the controller. The next caller (a job, a queue, a CLI) can't reach them, so they get copied.", "כללים עסקיים ב-controller. הקורא הבא (משימה, תור, CLI) לא יכול להגיע אליהם, ולכן מעתיקים אותם."),
    b("Returning database entities from the API. Every new column becomes public by accident.", "להחזיר entities של ה-database מה-API. כל עמודה חדשה נעשית ציבורית בטעות."),
    b("One <code>OrderService</code> with 60 methods. Split it by use case (cancel, checkout, reports) before it becomes the new mess.", "<code>OrderService</code> אחד עם 60 methods. פצל לפי מקרי שימוש (ביטול, checkout, דוחות) לפני שהוא נעשה הבלגן החדש."),
    b("Adding all the layers to a tiny tool on day one. Empty layers hide the code that matters.", "להוסיף את כל השכבות לכלי קטן כבר ביום הראשון. שכבות ריקות מסתירות את הקוד שחשוב.")
  ],
  interview: [
    { q: b("What belongs in a controller and what belongs in a service?", "מה שייך ל-controller ומה שייך ל-service?"),
      a: b("The controller handles the transport: it parses and checks the format of the request, calls one service method and turns the result or error into a response. The service holds the rules, permissions that depend on the data, and the transaction. My test is to imagine the same action coming from a queue: whatever is still needed belongs in the service.", "ה-controller מטפל בתעבורה: מפענח את הבקשה ובודק את הפורמט שלה, קורא ל-method אחת של service והופך את התוצאה או השגיאה לתשובה. ה-service מחזיק את הכללים, את ההרשאות שתלויות בנתונים ואת ה-transaction. המבחן שלי הוא לדמיין את אותה פעולה מגיעה מתור: מה שעדיין צריך שייך ל-service.") },
    { q: b("Why not return the ORM entity directly from the API?", "למה לא להחזיר ישירות את ה-entity של ה-ORM מה-API?"),
      a: b("Because then the database schema becomes the public contract. New columns leak, sometimes sensitive ones, renames break clients, and lazy loading can trigger extra queries during serialization. A DTO makes the contract explicit. In an internal CRUD tool I may accept the shortcut, but I say it out loud.", "כי אז ה-schema של ה-database הופכת לחוזה הציבורי. עמודות חדשות דולפות, לפעמים רגישות, שינויי שם שוברים לקוחות, ו-lazy loading עלול להפעיל שאילתות נוספות בזמן ה-serialization. DTO הופך את החוזה למפורש. בכלי CRUD פנימי אולי אקבל את קיצור הדרך, אבל אגיד את זה בקול.") }
  ],
  quiz: [
    { q: b("\"A customer may have at most three open orders.\" Where does this check go?", "\"ללקוח יכולות להיות לכל היותר שלוש הזמנות פתוחות.\" לאן שייכת הבדיקה?"),
      options: [b("The controller, with the other validations", "ל-controller, עם שאר הבדיקות"), b("The service", "ל-service"), b("The DTO", "ל-DTO"), b("The router", "ל-router")], answer: 1,
      explain: b("It's a business rule. It must hold also for orders that arrive from a job or an import.", "זה כלל עסקי. הוא חייב להתקיים גם בהזמנות שמגיעות ממשימה או מ-import.") },
    { q: b("A service method needs to say \"not found\". What is the cleanest way?", "method של service צריכה להגיד \"לא נמצא\". מה הדרך הנקייה ביותר?"),
      options: [b("Set the response status to 404", "לקבוע בתשובה סטטוס 404"), b("Return an HTML error page", "להחזיר עמוד שגיאה ב-HTML"), b("Signal it in business terms and let the controller choose 404", "לסמן את זה במונחים עסקיים, וה-controller יבחר 404"), b("Print to the log and return nothing", "לכתוב ללוג ולא להחזיר כלום")], answer: 2,
      explain: b("The service doesn't know that HTTP exists, so a job or a CLI can use it too.", "ה-service לא יודע ש-HTTP קיים, ולכן גם משימה או CLI יכולים להשתמש בו.") },
    { q: b("What does a DTO protect you from?", "ממה DTO מגן עליך?"),
      options: [b("Slow queries", "משאילתות איטיות"), b("SQL injection", "מ-SQL injection"), b("Internal fields and renames reaching clients", "משדות פנימיים ושינויי שם שמגיעים ללקוחות"), b("Lost transactions", "מ-transactions שהלכו לאיבוד")], answer: 2,
      explain: b("The DTO is the public shape. The table can change behind it.", "ה-DTO הוא הצורה הציבורית. הטבלה יכולה להשתנות מאחוריו.") }
  ],
  related: ["mvc-mvvm", "solid-srp-ocp", "solid-dip-di", "pr-design-patterns", "api-vs-rest"]
});
G("Controller", "codedesign", "app-layers", "The layer that translates a request into a call and the result into a response. No business rules.", "השכבה שמתרגמת בקשה לקריאה ואת התוצאה לתשובה. בלי כללים עסקיים.");
G("Service layer", "codedesign", "app-layers", "The layer that holds the business rules, for every caller: web, jobs, queues.", "השכבה שמחזיקה את הכללים העסקיים, לכל מי שקורא: web, משימות, תורים.");
G("DTO", "codedesign", "app-layers", "Data transfer object: the shape you promise to the outside, separate from how you store it.", "Data transfer object: הצורה שמבטיחים כלפי חוץ, בנפרד מהדרך שבה שומרים.", ["data transfer object", "DTOs"]);

// ---------- 3. MVC, MVP, MVVM ----------
const C_MVVM = pre(`
// Look at: the screen logic is tested with no screen
class LoginViewModel {
  email = "";
  password = "";
  busy = false;
  get canSubmit() {                      // the view only shows this, it doesn't decide
    return this.email.includes("@") && this.password.length >= 8 && !this.busy;
  }
  get buttonText() { return this.busy ? "Signing in..." : "Sign in"; }
}

const vm = new LoginViewModel();
console.log("empty form:   ", vm.canSubmit);
vm.email = "dev@example.com";
vm.password = "correct-horse";
console.log("filled form:  ", vm.canSubmit);
vm.busy = true;
console.log("while sending:", vm.canSubmit, "/", vm.buttonText);`);

const C_FLOW = pre(`
// Look at: every change goes through one function, so the history explains the screen
type State = { items: string[]; error: string | null };
type Action = { type: "added"; item: string } | { type: "failed"; why: string };

function reduce(s: State, a: Action): State {
  switch (a.type) {
    case "added":  return { items: [...s.items, a.item], error: null };
    case "failed": return { ...s, error: a.why };
  }
}
const view = (s: State) => "[" + s.items.join(", ") + "]" + (s.error ? "  !" + s.error : "");

let state: State = { items: [], error: null };
const history: Action[] = [
  { type: "added", item: "mug" },
  { type: "failed", why: "out of stock" },
  { type: "added", item: "lamp" },
];
for (const action of history) {
  state = reduce(state, action);
  console.log(action.type.padEnd(7), view(state));
}`);

INFRA.lessons.push({
  id: "mvc-mvvm", track: "codedesign", order: 14, icon: "🪞", level: 2, minutes: 13,
  title: b("MVC, MVP, MVVM: One Idea, Many Letters", "MVC, MVP, MVVM: רעיון אחד, הרבה אותיות"),
  tldr: b("All of these patterns separate what you show from what is true. They differ in one thing: who carries changes between the two. In MVC it's a controller, in MVVM it's data binding, and in component frameworks data flows down and events flow up.",
          "כל התבניות האלה מפרידות בין מה שמציגים לבין מה שנכון. הן נבדלות בדבר אחד: מי מעביר את השינויים בין השניים. ב-MVC זה controller, ב-MVVM זה data binding, וב-frameworks של components הנתונים יורדים והאירועים עולים."),
  intro: b(`<p>Search for "MVC vs MVVM" and you'll find a hundred diagrams. Each has three boxes and some arrows, and no two of them agree. After the fifth one it's natural to think the problem is you.</p><p>It isn't. The patterns were invented decades apart, for different kinds of programs, and then the names were reused. So instead of memorising arrows, we'll follow the story in order. At each step we'll ask one question: <strong>when the data changes, who updates the screen?</strong></p>`,
           `<p>אם תחפש "MVC vs MVVM" תמצא מאה תרשימים. בכל אחד יש שלוש קופסאות וכמה חיצים, ואין שניים שמסכימים ביניהם. אחרי החמישי טבעי לחשוב שהבעיה אצלך.</p><p>היא לא אצלך. התבניות הומצאו בהפרש של עשרות שנים, לסוגים שונים של תוכנות, ואז השתמשו בשמות מחדש. אז במקום לשנן חיצים, נלך לפי הסיפור, מההתחלה. בכל תחנה נשאל שאלה אחת: <strong>כשהנתונים משתנים, מי מעדכן את המסך?</strong></p>`),
  analogy: b("Think of a scoreboard at a football match. The score is the truth (model) and the board shows it (view). In MVC, a person watches the game and changes the numbers. In MVVM, the board is wired to the referee's button and updates by itself. In React, someone prints a whole new board after every goal, so quickly that you only notice the digit that changed.",
             "חשוב על לוח תוצאות במשחק כדורגל. התוצאה היא האמת (model) והלוח מציג אותה (view). ב-MVC אדם צופה במשחק ומחליף את המספרים. ב-MVVM הלוח מחובר לכפתור של השופט ומתעדכן לבד. ב-React מדפיסים לוח חדש שלם אחרי כל גול, כל כך מהר שרואים רק את הספרה שהשתנתה."),
  sections: [
    sec("1979: the truth and its pictures", "1979: האמת והתמונות שלה",
      `<p>The story begins at Xerox PARC, where Trygve Reenskaug was thinking about programs with windows, a new thing at the time. He had one set of data and wanted to show it as a table <em>and</em> as a chart. If the table owns the data, the chart is always a step behind.</p><p>His answer, from 1979, was to take the data out of the windows altogether:</p><ul><li>The <strong>model</strong> holds the truth, and doesn't know that any window exists.</li><li>A <strong>view</strong> shows the model. There can be many.</li><li>A <strong>controller</strong> handles input, such as the mouse and the keyboard, and passes it on.</li></ul><p>And who updates the screen? In this original version, the views watch the model and refresh themselves when it changes. Keep that in mind, because the web is about to throw this part away.</p>`,
      `<p>הסיפור מתחיל ב-Xerox PARC, שם Trygve Reenskaug חשב על תוכנות עם חלונות, דבר חדש באותה תקופה. היה לו אוסף נתונים אחד, והוא רצה להציג אותו גם כטבלה <em>וגם</em> כגרף. אם הטבלה היא הבעלים של הנתונים, הגרף תמיד מפגר בצעד.</p><p>התשובה שלו, משנת 1979, הייתה להוציא את הנתונים לגמרי מהחלונות:</p><ul><li>ה-<strong>model</strong> מחזיק את האמת, ולא יודע בכלל שיש חלונות.</li><li><strong>view</strong> מציג את ה-model. אפשר שיהיו הרבה כאלה.</li><li><strong>controller</strong> מטפל בקלט, כמו עכבר ומקלדת, ומעביר אותו הלאה.</li></ul><p>ומי מעדכן את המסך? בגרסה המקורית הזו, ה-views עוקבים אחרי ה-model ומרעננים את עצמם כשהוא משתנה. זכור את זה, כי ה-web עומד לזרוק בדיוק את החלק הזה.</p>`),
    sec("MVC moves to the server", "MVC עובר לשרת",
      `<p>Then came web frameworks: Rails, Spring MVC, Django, ASP.NET MVC. They borrowed the three names, but the world was different. A browser sends a request, gets a page, and the conversation is over. No view stays alive on the server to watch anything.</p><p>So in web MVC the flow became a straight line:</p><pre>request -&gt; controller -&gt; model (load, change)
                    |
                    +--&gt; view (template) -&gt; HTML -&gt; browser</pre><p>Who updates the screen now? Nobody. The user asks again and gets a whole new page. It sounds primitive, yet it's a strength: there is no old screen that can be out of date.</p><p>This explains most of the contradicting diagrams. Some draw the 1979 version with arrows from model to view, others draw the web version without them. Both are called MVC. When a Django developer tells you that their "view" is what you call a controller, that's one more naming accident. Django calls it model, template, view.</p><p>And if your server returns JSON for a separate frontend, the view has almost disappeared: it's the function that turns an object into JSON.</p>`,
      `<p>אחר כך הגיעו frameworks ל-web: Rails, Spring MVC, Django, ASP.NET MVC. הם שאלו את שלושת השמות, אבל העולם היה אחר. דפדפן שולח בקשה, מקבל עמוד, והשיחה נגמרת. אף view לא נשאר חי בשרת כדי לעקוב אחרי משהו.</p><p>לכן ב-web MVC הזרימה הפכה לקו ישר:</p><pre>request -&gt; controller -&gt; model (load, change)
                    |
                    +--&gt; view (template) -&gt; HTML -&gt; browser</pre><p>מי מעדכן את המסך עכשיו? אף אחד. המשתמש מבקש שוב ומקבל עמוד חדש שלם. זה נשמע פרימיטיבי, אבל זו חוזקה: אין מסך ישן שיכול להיות לא מעודכן.</p><p>זה מסביר את רוב התרשימים הסותרים. חלק מציירים את הגרסה של 1979 עם חץ מה-model ל-view, ואחרים מציירים את גרסת ה-web בלעדיו. לשתיהן קוראים MVC. כשמפתח Django אומר שה-"view" שלו הוא מה שאתה מכנה controller, זו עוד תאונת שמות. ב-Django קוראים לזה model, template, view.</p><p>ואם השרת שלך מחזיר JSON ל-frontend נפרד, ה-view כמעט נעלם: הוא הפונקציה שהופכת אובייקט ל-JSON.</p>`),
    sec("MVVM: let the screen follow by itself", "MVVM: שהמסך יעקוב לבד",
      `<p>Meanwhile, desktop and mobile apps had the opposite problem. Their screens live for hours. Every field, spinner and disabled button must be updated by hand, and forgetting one is the most common bug in the book: the request finished, but the button is still grey.</p><p>One step on the way was <strong>MVP</strong>: a presenter tells the view exactly what to show, through an interface. It's easy to test, but you still write every update yourself.</p><p>In 2005 Microsoft's WPF team described <strong>MVVM</strong>. You build an object that represents the <em>state of the screen</em>, the view model, and the framework keeps the two in sync. This is called data binding. Here is such an object, without any screen attached:</p>${C_MVVM}<p>Read the three output lines as three screenshots. We checked that the button is disabled while sending, and we never opened a window. That is the real prize of MVVM: the logic of the screen becomes an ordinary object that you can test.</p><p>So who updates the screen? The binding does. You change <code>busy</code>, and the button follows. You'll meet this in WPF, .NET MAUI, Android (where the class is literally called <code>ViewModel</code>) and, in spirit, in Vue.</p>`,
      `<p>בינתיים, לאפליקציות desktop ומובייל הייתה הבעיה ההפוכה. המסכים שלהן חיים שעות. כל שדה, spinner וכפתור מושבת צריכים עדכון ידני, ולשכוח אחד מהם זה הבאג הנפוץ ביותר: הבקשה הסתיימה, והכפתור עדיין אפור.</p><p>תחנה אחת בדרך הייתה <strong>MVP</strong>: ה-presenter אומר ל-view בדיוק מה להציג, דרך interface. קל לבדוק את זה, אבל עדיין כותבים כל עדכון ביד.</p><p>בשנת 2005 תיארו בצוות WPF של Microsoft את <strong>MVVM</strong>. בונים אובייקט שמייצג את <em>המצב של המסך</em>, ה-view model, וה-framework שומר על שניהם מסונכרנים. לזה קוראים data binding. הנה אובייקט כזה, בלי שום מסך מחובר:</p>${C_MVVM}<p>קרא את שלוש שורות הפלט כאילו הן שלושה צילומי מסך. בדקנו שהכפתור מושבת בזמן השליחה, ולא פתחנו אף חלון. זה הפרס האמיתי של MVVM: הלוגיקה של המסך הופכת לאובייקט רגיל שאפשר לבדוק.</p><p>אז מי מעדכן את המסך? ה-binding. אתה משנה את <code>busy</code>, והכפתור עוקב. תפגוש את זה ב-WPF, ב-.NET MAUI, ב-Android (שם ל-class ממש קוראים <code>ViewModel</code>), וברוח הדברים גם ב-Vue.</p>`),
    sec("Components: down goes data, up go events", "Components: הנתונים יורדים, האירועים עולים",
      `<p>Binding is lovely on one screen. On a large one it can get confusing: a field changes a model, which changes another field, which changes the model again. You look at a wrong number and can't tell who wrote it.</p><p>Facebook's team ran into this and in 2014 presented Flux, the idea that later became popular through Redux. The rule is strict: <strong>data flows down, events flow up</strong>, and state changes in one place only. Follow the output line by line:</p>${C_FLOW}<p>Each line is one action and the screen that came out of it. If the screen is wrong, you find the first line where it went wrong. That's a kind of debugging that two-way binding makes hard.</p><p>Notice also that <code>view</code> is just a function: state in, picture out. That's the heart of React, and it answers our question in a new way. Nobody "updates" the screen. You describe how it should look now, and the framework works out the difference.</p>`,
      `<p>binding הוא נהדר במסך אחד. במסך גדול הוא יכול לבלבל: שדה משנה model, שמשנה שדה אחר, שמשנה שוב את ה-model. אתה מסתכל על מספר שגוי ולא יודע מי כתב אותו.</p><p>הצוות של Facebook נתקל בזה, ובשנת 2014 הציג את Flux, הרעיון שהתפרסם אחר כך דרך Redux. הכלל קפדני: <strong>הנתונים יורדים, האירועים עולים</strong>, וה-state משתנה במקום אחד בלבד. עקוב אחרי הפלט שורה אחרי שורה:</p>${C_FLOW}<p>כל שורה היא פעולה אחת והמסך שיצא ממנה. אם המסך שגוי, מחפשים את השורה הראשונה שבה הוא השתבש. two-way binding מקשה על debugging כזה.</p><p>שים לב גם ש-<code>view</code> היא פשוט פונקציה: state נכנס, תמונה יוצאת. זה הלב של React, והוא עונה על השאלה שלנו בדרך חדשה. אף אחד לא "מעדכן" את המסך. אתה מתאר איך הוא צריך להיראות עכשיו, וה-framework מחשב את ההבדל.</p>`),
    sec("Reading the map, and choosing", "לקרוא את המפה, ולבחור",
      `<p>Here is the whole story in one table. The last column is the only one you need to remember:</p><table><tr><th>Pattern</th><th>Where you meet it</th><th>Who updates the screen?</th></tr><tr><td>Classic MVC</td><td>Smalltalk, early desktop</td><td>the view watches the model</td></tr><tr><td>Web MVC</td><td>Rails, Spring MVC, Django, ASP.NET Core MVC</td><td>nobody: you get a new page</td></tr><tr><td>MVP</td><td>WinForms, older Android</td><td>the presenter, by hand</td></tr><tr><td>MVVM</td><td>WPF, MAUI, Android</td><td>data binding</td></tr><tr><td>Components, one-way data</td><td>React, Vue, Angular, SwiftUI, Compose</td><td>the framework, from your state</td></tr></table><p>In practice you rarely choose from this list. You choose a framework, and the pattern comes with it. What you do choose, every day, is whether to respect the separation behind it. The question for a code review is short: <em>can I test this decision without opening a screen or sending a request?</em> If you can, the pattern is doing its job, whatever its letters are.</p><p>Ready to see how three popular frameworks handle the same screen? Continue to <a href="#/lesson/web-framework-choice">React vs Vue vs Angular</a>.</p>`,
      `<p>הנה כל הסיפור בטבלה אחת. העמודה האחרונה היא היחידה שצריך לזכור:</p><table><tr><th>תבנית</th><th>איפה פוגשים אותה</th><th>מי מעדכן את המסך?</th></tr><tr><td>MVC קלאסי</td><td>Smalltalk, תוכנות desktop מוקדמות</td><td>ה-view עוקב אחרי ה-model</td></tr><tr><td>Web MVC</td><td>Rails, Spring MVC, Django, ASP.NET Core MVC</td><td>אף אחד: מקבלים עמוד חדש</td></tr><tr><td>MVP</td><td>WinForms, Android ישן</td><td>ה-presenter, ביד</td></tr><tr><td>MVVM</td><td>WPF, MAUI, Android</td><td>data binding</td></tr><tr><td>Components, נתונים בכיוון אחד</td><td>React, Vue, Angular, SwiftUI, Compose</td><td>ה-framework, לפי ה-state שלך</td></tr></table><p>בפועל כמעט לא בוחרים מהרשימה הזו. בוחרים framework, והתבנית מגיעה איתו. מה שכן בוחרים, כל יום, הוא אם לכבד את ההפרדה שמאחוריה. השאלה ל-code review קצרה: <em>אפשר לבדוק את ההחלטה הזו בלי לפתוח מסך ובלי לשלוח בקשה?</em> אם כן, התבנית עושה את העבודה שלה, לא משנה מה האותיות.</p><p>רוצה לראות איך שלושה frameworks פופולריים מטפלים באותו מסך? המשך אל <a href="#/lesson/web-framework-choice">React מול Vue מול Angular</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE 'document\\.|window\\.' src/viewmodels src/store", what: b("Logic that touches the screen directly can't be tested without one. Zero matches is the goal.", "אי אפשר לבדוק לוגיקה שנוגעת ישירות במסך בלי מסך. המטרה היא אפס תוצאות.") },
    { cmd: "npx create-vite@latest mvc-demo -- --template vanilla-ts", what: b("Start an empty project and build a counter with a model, a view function and one place that changes the state. No framework needed.", "להתחיל פרויקט ריק ולבנות מונה עם model, פונקציית view ומקום אחד שמשנה את ה-state. לא צריך framework.") }
  ],
  mnemonic: b("Don't memorise the arrows. Ask: when the truth changes, who tells the picture?", "אל תשנן את החיצים. שאל: כשהאמת משתנה, מי מספר לתמונה?"),
  pitfalls: [
    b("Arguing about MVC without saying which one. The desktop and the web versions have different arrows.", "להתווכח על MVC בלי להגיד על איזה. לגרסת ה-desktop ולגרסת ה-web יש חיצים שונים."),
    b("A view model that knows about buttons and dialogs. Then you need a screen to test it again.", "view model שמכיר כפתורים וחלונות. אז שוב צריך מסך כדי לבדוק אותו."),
    b("Keeping the same fact in two states, for example <code>items</code> and <code>itemCount</code>. Sooner or later they disagree. Calculate one from the other.", "לשמור את אותה עובדה בשני מקומות ב-state, למשל <code>items</code> ו-<code>itemCount</code>. מתישהו הם לא יסכימו. חשב אחד מתוך השני.")
  ],
  interview: [
    { q: b("What is the difference between MVC and MVVM?", "מה ההבדל בין MVC ל-MVVM?"),
      a: b("Both separate data from presentation. In web MVC a controller handles each request, picks a model and renders a view, and then it's over. In MVVM there is a long-living screen, so a view model holds its state and data binding keeps the view in sync in both directions. The practical gain is that screen logic can be tested without a UI.", "שתיהן מפרידות נתונים מתצוגה. ב-web MVC ה-controller מטפל בכל בקשה, בוחר model ומרנדר view, ובזה זה נגמר. ב-MVVM יש מסך שחי לאורך זמן, ולכן view model מחזיק את המצב שלו ו-data binding שומר על סנכרון לשני הכיוונים. הרווח המעשי הוא שאפשר לבדוק לוגיקה של מסך בלי UI.") },
    { q: b("Is React MVC?", "האם React הוא MVC?"),
      a: b("Not really. It started by calling itself the V, but a component mixes markup and view logic, and the data flows one way: state goes down as props and events come up. The separation still exists, only on another line: components that show, and hooks or stores that hold state and rules.", "לא ממש. בהתחלה הוא קרא לעצמו ה-V, אבל component מערבב markup ולוגיקה של תצוגה, והנתונים זורמים בכיוון אחד: ה-state יורד כ-props והאירועים עולים. ההפרדה עדיין קיימת, רק בקו אחר: components שמציגים, ו-hooks או stores שמחזיקים state וכללים.") }
  ],
  quiz: [
    { q: b("In server-side web MVC, what refreshes an old page when the data changes?", "ב-web MVC בצד השרת, מה מרענן עמוד ישן כשהנתונים משתנים?"),
      options: [b("The model notifies the view", "ה-model מודיע ל-view"), b("Nothing, until the user makes another request", "שום דבר, עד שהמשתמש שולח בקשה נוספת"), b("Data binding", "data binding"), b("The template engine polls", "מנוע ה-templates שואל שוב ושוב")], answer: 1,
      explain: b("The server forgets the page after sending it. That's the big difference from the 1979 version.", "השרת שוכח את העמוד אחרי ששלח אותו. זה ההבדל הגדול מהגרסה של 1979.") },
    { q: b("What makes a view model easy to test?", "מה הופך view model לקל לבדיקה?"),
      options: [b("It's written in a separate file", "הוא כתוב בקובץ נפרד"), b("It's a plain object with no reference to the screen", "הוא אובייקט רגיל בלי הפניה למסך"), b("It uses two-way binding", "הוא משתמש ב-two-way binding"), b("It inherits from the view", "הוא יורש מה-view")], answer: 1,
      explain: b("You set fields and read results, as in the login example. The binding happens elsewhere.", "קובעים שדות וקוראים תוצאות, כמו בדוגמת ה-login. ה-binding קורה במקום אחר.") },
    { q: b("What does \"data down, events up\" make easier?", "מה הכלל \"נתונים יורדים, אירועים עולים\" מקל?"),
      options: [b("Finding which change broke the screen", "למצוא איזה שינוי שבר את המסך"), b("Writing less code", "לכתוב פחות קוד"), b("Working without state", "לעבוד בלי state"), b("Faster network calls", "קריאות רשת מהירות יותר")], answer: 0,
      explain: b("All changes pass through one place, so you can follow them in order. It usually costs a little more code, not less.", "כל השינויים עוברים במקום אחד, ולכן אפשר לעקוב אחריהם לפי הסדר. בדרך כלל זה עולה קצת יותר קוד, לא פחות.") }
  ],
  related: ["app-layers", "web-framework-choice", "react-deep", "web-frontend-state-data", "oop-domain-modeling"]
});
G("MVC", "codedesign", "mvc-mvvm", "Model, view, controller: separate the truth, its picture, and the code that handles input.", "Model, view, controller: להפריד בין האמת, התמונה שלה והקוד שמטפל בקלט.");
G("MVVM", "codedesign", "mvc-mvvm", "Model, view, view model: an object holds the state of the screen, and data binding keeps the screen in sync.", "Model, view, view model: אובייקט מחזיק את מצב המסך, ו-data binding שומר על המסך מסונכרן.");
G("Data binding", "codedesign", "mvc-mvvm", "The framework copies changes between state and screen, so you don't update elements by hand.", "ה-framework מעתיק שינויים בין ה-state למסך, ולכן לא מעדכנים אלמנטים ביד.");

// ---------- 4. React vs Vue vs Angular ----------
const E_REACT = pre(`
// React
import { useState } from "react";

export function Hosts({ hosts }) {
  const [query, setQuery] = useState("");
  const shown = hosts.filter(h => h.name.includes(query));

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <ul>{shown.map(h => <li key={h.id}>{h.name}</li>)}</ul>
    </>
  );
}`);
const E_VUE = pre(`
<!-- Vue -->
<script setup>
import { ref, computed } from "vue";
const props = defineProps(["hosts"]);
const query = ref("");
const shown = computed(() => props.hosts.filter(h => h.name.includes(query.value)));
</script>

<template>
  <input v-model="query" />
  <ul><li v-for="h in shown" :key="h.id">{{ h.name }}</li></ul>
</template>`);
const E_NG = pre(`
// Angular
import { Component, computed, input, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";

@Component({
  selector: "app-hosts",
  imports: [FormsModule],
  template: \`
    <input [(ngModel)]="query" />
    <ul>
      @for (h of shown(); track h.id) { <li>{{ h.name }}</li> }
    </ul>\`,
})
export class Hosts {
  hosts = input.required<{ id: number; name: string }[]>();
  query = signal("");
  shown = computed(() => this.hosts().filter(h => h.name.includes(this.query())));
}`);
const E_COUNT = pre(`
// Look at: which functions run again when only the clock changes
const log: string[] = [];
const hosts = ["web-1", "web-2", "db-1"];
let query = "web", clock = 0;

// Style 1: call the component again, then compare the pictures (React without memoization)
function Component() {
  log.push("filter");
  const shown = hosts.filter(h => h.includes(query));
  log.push("clock");
  return shown.join() + " @" + clock;
}

// Style 2: every value knows who reads it (Vue, Angular signals)
type Effect = () => void;
let reader: Effect | null = null;
function signal<T>(value: T) {
  const readers = new Set<Effect>();
  return {
    get() { if (reader) readers.add(reader); return value; },
    set(v: T) { value = v; for (const r of [...readers]) r(); },
  };
}
function effect(fn: Effect) { reader = fn; fn(); reader = null; }

Component();
log.length = 0;
clock++; Component();
console.log("component style ran:", log.join(" + "));

const q = signal("web"), time = signal(0);
effect(() => { hosts.filter(h => h.includes(q.get())); log.push("filter"); });
effect(() => { time.get(); log.push("clock"); });
log.length = 0;
time.set(1);
console.log("signal style ran:   ", log.join(" + "));`);

INFRA.lessons.push({
  id: "web-framework-choice", track: "web", order: 3.5, icon: "🥊", level: 2, minutes: 15,
  title: b("React vs Vue vs Angular: The Same Screen Three Times", "React מול Vue מול Angular: אותו מסך שלוש פעמים"),
  tldr: b("All three can build your app. React is a library and you choose the rest. Vue gives you a gentle, complete default. Angular gives a whole organisation one way to work. Choose by your team and by how long the code will live, not by benchmarks.",
          "עם שלושתם אפשר לבנות את האפליקציה שלך. React הוא ספרייה, ואת השאר אתה בוחר. Vue נותן ברירת מחדל נוחה ושלמה. Angular נותן לארגון שלם דרך עבודה אחת. בחר לפי הצוות ולפי כמה זמן הקוד יחיה, לא לפי benchmarks."),
  intro: b(`<p>Ask on any forum which framework to learn, and you'll get three confident answers and one argument. The trouble is that most comparisons begin with a feature table, and a table can't show you what it feels like to work with each one.</p><p>So let's do it differently. We'll build one small screen, a list of servers with a search box, in all three. Then we'll look at what each one does behind the scenes when you type a letter, what you get in the box, and how to decide for a real team.</p><p>The code here fits the versions that are current in December 2026: React 19.3, Vue 3.5 and Angular 22.</p>`,
           `<p>שאל בכל פורום איזה framework ללמוד, ותקבל שלוש תשובות בטוחות וויכוח אחד. הבעיה היא שרוב ההשוואות מתחילות בטבלת תכונות, וטבלה לא מראה איך זה מרגיש לעבוד עם כל אחד מהם.</p><p>אז נעשה את זה אחרת. נבנה מסך אחד קטן, רשימת שרתים עם תיבת חיפוש, בשלושתם. אחר כך נראה מה כל אחד עושה מאחורי הקלעים כשמקלידים אות, מה מקבלים בקופסה, ואיך מחליטים בשביל צוות אמיתי.</p><p>הקוד כאן מתאים לגרסאות העדכניות בדצמבר 2026: React 19.3, Vue 3.5 ו-Angular 22.</p>`),
  analogy: b("Three ways to get a kitchen. React sells you an excellent stove, and you pick the fridge and the cabinets, so every React kitchen looks different. Vue sells a ready set that fits together, and you may still replace a piece. Angular delivers the full professional kitchen with a manual: more to learn on the first day, and a cook from another branch feels at home at once.",
             "שלוש דרכים להשיג מטבח. React מוכר לך כיריים מצוינות, ואת המקרר והארונות אתה בוחר, ולכן כל מטבח של React נראה אחרת. Vue מוכר סט מוכן שמתאים יחד, ועדיין אפשר להחליף חלק. Angular מספק מטבח מקצועי שלם עם ספר הוראות: יותר ללמוד ביום הראשון, אבל טבח מסניף אחר מרגיש בבית מיד."),
  sections: [
    sec("React: it's just JavaScript", "React: זה פשוט JavaScript",
      `<p>Let's start with the most common of the three. In React, a component is a function that returns what the screen should look like:</p>${E_REACT}<p>There is very little "framework" to see here. The filter is a normal <code>filter</code>, and the list is a normal <code>map</code>. The one special thing is <code>useState</code>, which remembers a value between calls of the function.</p><p>Between calls? Yes. This is the idea that surprises newcomers: every time you type, React <strong>calls the whole function again</strong> with the new <code>query</code>. So <code>shown</code> is not kept up to date by some magic. It's simply calculated again.</p><p>That makes React easy to reason about. The price appears later, when something heavy runs on every keystroke, or when an effect remembers an old value. The <a href="#/lesson/react-deep">React in depth</a> lesson is mostly about those two.</p>`,
      `<p>נתחיל מהנפוץ מבין השלושה. ב-React, component הוא פונקציה שמחזירה איך המסך צריך להיראות:</p>${E_REACT}<p>כמעט לא רואים כאן "framework". הסינון הוא <code>filter</code> רגיל, והרשימה היא <code>map</code> רגיל. הדבר המיוחד היחיד הוא <code>useState</code>, שזוכר ערך בין קריאות לפונקציה.</p><p>בין קריאות? כן. זה הרעיון שמפתיע מתחילים: בכל הקלדה, React <strong>קורא לכל הפונקציה מחדש</strong> עם ה-<code>query</code> החדש. כלומר שום קסם לא שומר את <code>shown</code> מעודכן. פשוט מחשבים אותו שוב.</p><p>זה מה שהופך את React לקל להבנה. המחיר מופיע אחר כך, כשמשהו כבד רץ בכל הקלדה, או כש-effect זוכר ערך ישן. השיעור <a href="#/lesson/react-deep">React לעומק</a> עוסק בעיקר בשני אלה.</p>`),
    sec("Vue: HTML that comes alive", "Vue: HTML שמתעורר לחיים",
      `<p>Here is the same screen in Vue. Before you read the explanation, try to guess what each line does:</p>${E_VUE}<p>If you know HTML, you probably guessed most of it. The template looks like the page it creates, and <code>v-model</code> connects the input to <code>query</code> in both directions, so there is no change handler.</p><p>The real difference hides in the script. This part runs <strong>once</strong>, when the component is created. After that, <code>computed</code> knows that <code>shown</code> depends on <code>query</code> and on <code>hosts</code>, and recalculates it only when one of them changes.</p><p>The price is the small <code>.value</code>. A <code>ref</code> is a box around the value, because plain JavaScript variables can't tell anyone that they were changed. Forgetting <code>.value</code> in the script is the first mistake everybody makes. Inside the template Vue opens the box for you. There is more about the box in <a href="#/lesson/vue-deep">Vue in depth</a>.</p>`,
      `<p>הנה אותו מסך ב-Vue. לפני שאתה קורא את ההסבר, נסה לנחש מה עושה כל שורה:</p>${E_VUE}<p>אם אתה מכיר HTML, כנראה ניחשת את רוב הדברים. ה-template נראה כמו העמוד שהוא יוצר, ו-<code>v-model</code> מחבר את השדה ל-<code>query</code> בשני הכיוונים, ולכן אין פונקציה שמטפלת בשינוי.</p><p>ההבדל האמיתי מסתתר ב-script. החלק הזה רץ <strong>פעם אחת</strong>, כשה-component נוצר. מכאן והלאה, <code>computed</code> יודע ש-<code>shown</code> תלוי ב-<code>query</code> וב-<code>hosts</code>, ומחשב אותו מחדש רק כשאחד מהם משתנה.</p><p>המחיר הוא ה-<code>.value</code> הקטן. <code>ref</code> הוא קופסה סביב הערך, כי משתנה רגיל ב-JavaScript לא יכול לספר לאף אחד ששינו אותו. לשכוח <code>.value</code> ב-script זו הטעות הראשונה של כולם. בתוך ה-template, Vue פותח את הקופסה בשבילך. עוד על הקופסה בשיעור <a href="#/lesson/vue-deep">Vue לעומק</a>.</p>`),
    sec("Angular: everything has a place", "Angular: לכל דבר יש מקום",
      `<p>And now Angular. It's the longest version, and that's not an accident:</p>${E_NG}<p>Look past the extra lines, and you'll find an old friend. <code>signal</code> and <code>computed</code> are the same idea as Vue's <code>ref</code> and <code>computed</code>, except that you read a value by calling it: <code>query()</code>.</p><p>So what are the other lines for? The class declares its inputs with types. The decorator lists exactly what the template may use. Nothing is implicit. In a file this small it feels like paperwork. In an application with 400 screens and five teams, it means that you can open any file and know where to look.</p><p>Angular also brings dependency injection, so a component asks for a service instead of creating it, much like Spring or ASP.NET Core. If you come from the backend, you may feel at home here sooner than your frontend friends. More in <a href="#/lesson/angular-deep">Angular in depth</a>.</p>`,
      `<p>ועכשיו Angular. זו הגרסה הארוכה ביותר, וזה לא במקרה:</p>${E_NG}<p>אם תסתכל מעבר לשורות הנוספות, תמצא מכר ותיק. <code>signal</code> ו-<code>computed</code> הם אותו רעיון כמו <code>ref</code> ו-<code>computed</code> של Vue, רק שקוראים ערך על ידי קריאה לו: <code>query()</code>.</p><p>אז בשביל מה שאר השורות? ה-class מצהירה על הקלט שלה עם טיפוסים. ה-decorator מונה בדיוק במה ה-template רשאי להשתמש. שום דבר לא מרומז. בקובץ קטן כזה זה מרגיש כמו ניירת. באפליקציה עם 400 מסכים וחמישה צוותים, זה אומר שאפשר לפתוח כל קובץ ולדעת איפה לחפש.</p><p>Angular מביא גם dependency injection, כך ש-component מבקש service במקום ליצור אותו, בדומה ל-Spring או ל-ASP.NET Core. אם אתה מגיע מ-backend, אולי תרגיש כאן בבית מהר יותר מחברים שמגיעים מ-frontend. עוד בשיעור <a href="#/lesson/angular-deep">Angular לעומק</a>.</p>`),
    sec("What happens when you type one letter?", "מה קורה כשמקלידים אות אחת?",
      `<p>We said that React runs the function again, and that Vue and Angular know who depends on what. It's worth seeing that with your own eyes, because it explains most of the performance advice you'll ever read.</p><p>Below are both styles in miniature. The screen has a filtered list and a clock, and we change <strong>only the clock</strong>:</p>${E_COUNT}<p>The component style filtered the list again although nothing about it changed. The signal style touched only the clock.</p><p>Before you declare a winner, two reminders. First, filtering three names costs nothing, and for most screens neither would you notice with 300. Second, React has an answer: memoization, which the React Compiler can now add for you at build time.</p><p>So the honest summary is this. With React you sometimes think about <em>avoiding extra work</em>. With signals you sometimes think about <em>not losing the connection</em> between a value and its readers. You trade one kind of care for another.</p>`,
      `<p>אמרנו ש-React מריץ את הפונקציה שוב, וש-Vue ו-Angular יודעים מי תלוי במה. כדאי לראות את זה בעיניים, כי זה מסביר את רוב עצות הביצועים שתקרא אי פעם.</p><p>הנה שני הסגנונות בזעיר אנפין. במסך יש רשימה מסוננת ושעון, ואנחנו משנים <strong>רק את השעון</strong>:</p>${E_COUNT}<p>הסגנון של component סינן את הרשימה שוב, למרות ששום דבר בה לא השתנה. הסגנון של signals נגע רק בשעון.</p><p>לפני שמכריזים על מנצח, שתי תזכורות. ראשית, לסנן שלושה שמות לא עולה כלום, וברוב המסכים לא תרגיש גם ב-300. שנית, ל-React יש תשובה: memoization, וה-React Compiler יכול היום להוסיף אותה בשבילך בזמן ה-build.</p><p>אז הסיכום הכן הוא כזה. עם React חושבים לפעמים איך <em>להימנע מעבודה מיותרת</em>. עם signals חושבים לפעמים איך <em>לא לאבד את הקשר</em> בין ערך למי שקורא אותו. מחליפים סוג אחד של זהירות באחר.</p>`),
    sec("What is in the box?", "מה יש בקופסה?",
      `<p>A real application needs more than a list: pages, forms, requests, shared state, tests. Here the three differ much more than they do in syntax.</p><table><tr><th>You need</th><th>React</th><th>Vue</th><th>Angular</th></tr><tr><td>Pages and routing</td><td>you choose: React Router, TanStack Router, Next.js</td><td>Vue Router (official)</td><td>built in</td></tr><tr><td>Shared state</td><td>you choose: Zustand, Redux Toolkit and others</td><td>Pinia (official)</td><td>services with signals, NgRx for more</td></tr><tr><td>Forms</td><td>you choose: React Hook Form and others</td><td><code>v-model</code>, plus a library for complex ones</td><td>built in</td></tr><tr><td>HTTP</td><td><code>fetch</code>, often with TanStack Query</td><td>same</td><td><code>HttpClient</code>, built in</td></tr><tr><td>Server rendering</td><td>Next.js, React Router</td><td>Nuxt</td><td>built in (<code>@angular/ssr</code>)</td></tr><tr><td>Mobile apps</td><td>React Native</td><td>Capacitor, NativeScript</td><td>Capacitor, NativeScript</td></tr></table><p>Read the React column again: "you choose" appears three times. For an experienced team that is freedom. For a new team it means a week of discussions, and two React projects in one company that share almost nothing.</p><p>Angular sits at the other end: the decisions are already made, and the <code>ng update</code> command moves all the parts to a new version together. Vue is in the middle, with official parts that you can replace.</p>`,
      `<p>אפליקציה אמיתית צריכה יותר מרשימה: עמודים, טפסים, בקשות, state משותף, טסטים. כאן ההבדלים בין השלושה גדולים הרבה יותר מאשר בתחביר.</p><table><tr><th>מה צריך</th><th>React</th><th>Vue</th><th>Angular</th></tr><tr><td>עמודים ו-routing</td><td>אתה בוחר: React Router, TanStack Router, Next.js</td><td>Vue Router (רשמי)</td><td>מובנה</td></tr><tr><td>state משותף</td><td>אתה בוחר: Zustand, Redux Toolkit ואחרים</td><td>Pinia (רשמי)</td><td>services עם signals, ו-NgRx כשצריך יותר</td></tr><tr><td>טפסים</td><td>אתה בוחר: React Hook Form ואחרים</td><td><code>v-model</code>, ועוד ספרייה לטפסים מורכבים</td><td>מובנה</td></tr><tr><td>HTTP</td><td><code>fetch</code>, הרבה פעמים עם TanStack Query</td><td>אותו דבר</td><td><code>HttpClient</code>, מובנה</td></tr><tr><td>רינדור בשרת</td><td>Next.js, React Router</td><td>Nuxt</td><td>מובנה (<code>@angular/ssr</code>)</td></tr><tr><td>אפליקציות מובייל</td><td>React Native</td><td>Capacitor, NativeScript</td><td>Capacitor, NativeScript</td></tr></table><p>קרא שוב את העמודה של React: "אתה בוחר" מופיע שם שלוש פעמים. לצוות מנוסה זה חופש. לצוות חדש זה שבוע של דיונים, ושני פרויקטים ב-React באותה חברה שכמעט אין ביניהם דבר משותף.</p><p>Angular נמצא בקצה השני: ההחלטות כבר התקבלו, והפקודה <code>ng update</code> מעבירה את כל החלקים לגרסה חדשה ביחד. Vue באמצע, עם חלקים רשמיים שאפשר להחליף.</p>`),
    sec("So which one should you choose?", "אז במה לבחור?",
      `<p>By now you've seen that none of the three will stop you from building your screen. That's why "which is best?" is the wrong question. Try these instead, in this order:</p><ol><li><strong>What does the team already know?</strong> A team that is fluent in Vue will beat the same team learning React for at least the first months. This answer alone settles most cases.</li><li><strong>Who will maintain it in five years?</strong> Many teams, people who come and go, a long life: Angular's one way of working pays back.</li><li><strong>Who do you need to hire, and do you also need mobile?</strong> React has the largest pool of developers and libraries, and React Native.</li><li><strong>Is it a small team, or an existing server-rendered site that needs life?</strong> Vue can start with one script tag on one page and grow from there.</li><li><strong>Do you need a framework at all?</strong> For a mostly static site, HTML with a little JavaScript is faster for you and for your visitors.</li></ol><blockquote>💡 If you're learning for your first job, look at the ads in your area and pick the one that appears most. Components, state, props and effects carry over between all three. The second framework takes a fraction of the time of the first.</blockquote><p>One last piece of advice: once you've chosen, stop comparing. Rewriting a working app in another framework is almost always a year of work that users can't see. For the bigger picture, including Svelte and rendering modes, continue to <a href="#/lesson/pr-frontend-frameworks">the principal's view</a>.</p>`,
      `<p>עד עכשיו ראית שאף אחד מהשלושה לא ימנע ממך לבנות את המסך. לכן "מי הכי טוב?" היא השאלה הלא נכונה. נסה במקומה את אלה, לפי הסדר:</p><ol><li><strong>מה הצוות כבר יודע?</strong> צוות ששולט ב-Vue ינצח את אותו צוות כשהוא לומד React, לפחות בחודשים הראשונים. התשובה הזו לבדה סוגרת את רוב המקרים.</li><li><strong>מי יתחזק את זה בעוד חמש שנים?</strong> הרבה צוותים, אנשים שבאים והולכים, חיים ארוכים: דרך העבודה האחת של Angular מחזירה את ההשקעה.</li><li><strong>את מי צריך לגייס, וצריך גם מובייל?</strong> ל-React יש את המאגר הגדול ביותר של מפתחים וספריות, ואת React Native.</li><li><strong>צוות קטן, או אתר קיים שמרונדר בשרת וצריך קצת חיים?</strong> Vue יכול להתחיל מתגית script אחת בעמוד אחד ולגדול משם.</li><li><strong>צריך בכלל framework?</strong> לאתר סטטי ברובו, HTML עם מעט JavaScript מהיר יותר, גם בשבילך וגם בשביל המבקרים.</li></ol><blockquote>💡 אם אתה לומד בשביל העבודה הראשונה, הסתכל במודעות באזור שלך ובחר את זה שמופיע הכי הרבה. components, state, props ו-effects עוברים איתך בין שלושתם. ה-framework השני לוקח חלק קטן מהזמן של הראשון.</blockquote><p>עצה אחרונה: אחרי שבחרת, תפסיק להשוות. לשכתב אפליקציה עובדת ב-framework אחר זו כמעט תמיד שנה של עבודה שהמשתמשים לא רואים. לתמונה הרחבה, כולל Svelte ומצבי רינדור, המשך אל <a href="#/lesson/pr-frontend-frameworks">המבט של principal</a>.</p>`)
  ],
  handsOn: [
    { cmd: "npm create vite@latest hosts-react -- --template react-ts", what: b("A React project. Paste the component and see it in the browser.", "פרויקט React. הדבק את ה-component וראה אותו בדפדפן.") },
    { cmd: "npm create vue@latest hosts-vue", what: b("The official Vue starter. It asks if you want the router and Pinia: notice how the official parts are offered.", "ההתחלה הרשמית של Vue. היא שואלת אם אתה רוצה router ו-Pinia: שים לב איך מציעים את החלקים הרשמיים.") },
    { cmd: "npx @angular/cli@latest new hosts-ng", what: b("An Angular workspace. Count what you got without choosing anything: routing, tests, build.", "סביבת Angular. ספור מה קיבלת בלי לבחור כלום: routing, טסטים, build.") }
  ],
  mnemonic: b("React: choose your parts. Vue: a good set. Angular: the whole kitchen. The team decides, not the benchmark.", "React: בחר חלקים. Vue: סט טוב. Angular: המטבח כולו. הצוות מחליט, לא ה-benchmark."),
  pitfalls: [
    b("Choosing by benchmark. Users feel slow requests and huge bundles long before they feel the framework.", "לבחור לפי benchmark. משתמשים מרגישים בקשות איטיות ו-bundle ענק הרבה לפני שהם מרגישים את ה-framework."),
    b("Judging Angular by articles from years ago. Modules and zone.js are what people complain about, and new projects don't start there anymore.", "לשפוט את Angular לפי מאמרים מלפני שנים. מתלוננים על modules ועל zone.js, ופרויקטים חדשים כבר לא מתחילים שם."),
    b("Learning a framework before JavaScript. Most \"React problems\" of beginners are really about closures, arrays and promises.", "ללמוד framework לפני JavaScript. רוב \"בעיות ה-React\" של מתחילים הן בעצם closures, arrays ו-promises.")
  ],
  interview: [
    { q: b("How would you choose between React, Vue and Angular for a new product?", "איך תבחר בין React, Vue ו-Angular למוצר חדש?"),
      a: b("I start with people: what the team knows and who we can hire. Then the lifetime and number of teams, because consistency matters more there, and that favours Angular. Then special needs such as React Native. Performance comes last, since all three are fast enough for most products and bundle size or slow APIs matter more. I'd write the decision down with its reasons, and I wouldn't reopen it without new facts.", "אני מתחיל מאנשים: מה הצוות יודע ואת מי אפשר לגייס. אחר כך אורך החיים ומספר הצוותים, כי שם האחידות חשובה יותר, וזה לטובת Angular. אחר כך צרכים מיוחדים כמו React Native. ביצועים באים בסוף, כי שלושתם מהירים מספיק לרוב המוצרים, וגודל ה-bundle או APIs איטיים חשובים יותר. הייתי כותב את ההחלטה עם הנימוקים, ולא פותח אותה מחדש בלי עובדות חדשות.") },
    { q: b("Virtual DOM or signals: what is the difference?", "Virtual DOM או signals: מה ההבדל?"),
      a: b("With a virtual DOM the framework runs the component again, builds a description of the screen and compares it with the previous one. With signals each value records who reads it, so a change runs only those readers. The first is a simple model that may do extra work. The second is precise, but you can lose the tracking if you copy the value out. Vue uses both: signals to know which component changed, and a virtual DOM inside it.", "ב-virtual DOM ה-framework מריץ את ה-component שוב, בונה תיאור של המסך ומשווה לקודם. ב-signals כל ערך רושם מי קורא אותו, ולכן שינוי מריץ רק את הקוראים האלה. הראשון הוא מודל פשוט שעלול לעשות עבודה מיותרת. השני מדויק, אבל אפשר לאבד את המעקב אם מעתיקים את הערך החוצה. ב-Vue יש שניהם: signals כדי לדעת איזה component השתנה, ו-virtual DOM בתוכו.") }
  ],
  quiz: [
    { q: b("You type in the search box of the React version. How does <code>shown</code> get its new value?", "אתה מקליד בתיבת החיפוש בגרסת React. איך <code>shown</code> מקבל ערך חדש?"),
      options: [b("React tracks that it depends on query", "React עוקב אחרי התלות שלו ב-query"), b("The whole component function runs again", "כל פונקציית ה-component רצה שוב"), b("The browser re-evaluates the variable", "הדפדפן מחשב את המשתנה מחדש"), b("useState updates every variable that uses it", "useState מעדכן כל משתנה שמשתמש בו")], answer: 1,
      explain: b("It's an ordinary variable in an ordinary function, calculated again on each render.", "זה משתנה רגיל בפונקציה רגילה, שמחושב מחדש בכל render.") },
    { q: b("Why does Vue need <code>.value</code> in the script?", "למה Vue צריך <code>.value</code> ב-script?"),
      options: [b("For TypeScript types", "בשביל הטיפוסים של TypeScript"), b("For compatibility with Vue 2", "בשביל תאימות ל-Vue 2"), b("A plain variable can't report reads and writes, a box can", "משתנה רגיל לא יכול לדווח על קריאה וכתיבה, וקופסה יכולה"), b("To make values read-only", "כדי שהערכים יהיו לקריאה בלבד")], answer: 2,
      explain: b("The box lets Vue notice who reads the value and when it changes.", "הקופסה מאפשרת ל-Vue לשים לב מי קורא את הערך ומתי הוא משתנה.") },
    { q: b("Five teams, 400 screens, ten years of life. Which argument is the strongest?", "חמישה צוותים, 400 מסכים, עשר שנות חיים. איזה נימוק הוא החזק ביותר?"),
      options: [b("The smallest hello-world bundle", "ה-bundle הקטן ביותר ל-hello world"), b("One consistent way of working and joint upgrades", "דרך עבודה אחידה אחת ושדרוגים משותפים"), b("The most stars on GitHub", "הכי הרבה כוכבים ב-GitHub"), b("The newest reactivity model", "מודל ה-reactivity החדש ביותר")], answer: 1,
      explain: b("At that size most of the cost is people understanding each other's code.", "בגודל כזה רוב המחיר הוא אנשים שצריכים להבין את הקוד של אחרים.") }
  ],
  related: ["pr-frontend-frameworks", "react-deep", "vue-deep", "angular-deep", "mvc-mvvm"]
});

// ---------- 5. Vue in depth ----------
const D_MINI = pre(`
// Look at: a working copy of ref, computed and watchEffect in about 30 lines
type Fn = () => void;
let active: Fn | null = null;                     // who is running right now?

function ref<T>(initial: T) {
  let value = initial;
  const readers = new Set<Fn>();
  return {
    get value() { if (active) readers.add(active); return value; },      // remember who read me
    set value(v: T) {
      if (Object.is(v, value)) return;                                    // nothing changed
      value = v;
      for (const r of [...readers]) r();                                  // tell the readers
    },
  };
}
function watchEffect(fn: Fn) {
  const run = () => { const before = active; active = run; try { fn(); } finally { active = before; } };
  run();
}
function computed<T>(calc: () => T) {
  const box = ref(undefined as T);
  watchEffect(() => { box.value = calc(); });
  return { get value() { return box.value; } };
}

const price = ref(100), amount = ref(2), color = ref("red");
const total = computed(() => price.value * amount.value);
watchEffect(() => console.log("total on screen:", total.value));

amount.value = 3;
color.value = "blue";        // nobody reads it, so nothing runs
price.value = 90;`);

const D_LOST = pre(`
// Look at: the copy stays at 1, because a number remembers nothing
function reactive<T extends object>(target: T, onRead: (k: string) => void): T {
  return new Proxy(target, {
    get(t, key) { onRead(String(key)); return Reflect.get(t, key); },
  });
}
const state = reactive({ count: 1 }, k => console.log("  (tracked a read of " + k + ")"));

console.log("copy out:");
let { count } = state;                 // one tracked read, right now, and never again
(state as { count: number }).count = 5;
console.log("  the copy says", count);

console.log("read through the object:");
console.log("  the state says", state.count);`);

const D_COMPOSABLE = pre(`
// useHosts.ts: a composable is a function that uses Vue's reactivity
import { ref, watch, toValue } from "vue";

export function useHosts(env) {                 // env can be a ref, a getter or a plain value
  const hosts = ref([]), error = ref(null), loading = ref(false);

  watch(() => toValue(env), async (name, _old, onCleanup) => {
    const abort = new AbortController();
    onCleanup(() => abort.abort());             // env changed again: drop the old request
    loading.value = true; error.value = null;
    try {
      const res = await fetch("/api/hosts?env=" + encodeURIComponent(name), { signal: abort.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      hosts.value = await res.json();
    } catch (e) {
      if (!abort.signal.aborted) error.value = e;
    } finally {
      if (!abort.signal.aborted) loading.value = false;
    }
  }, { immediate: true });

  return { hosts, error, loading };
}

// in any component:
// const { hosts, loading } = useHosts(() => props.env);`);

INFRA.lessons.push({
  id: "vue-deep", track: "web", order: 4.5, icon: "💚", level: 3, minutes: 16,
  title: b("Vue in Depth: How a Value Knows Who Is Watching", "Vue לעומק: איך ערך יודע מי מסתכל עליו"),
  tldr: b("Vue wraps your values so that it can see every read and every write. Reading inside a template or a computed creates a subscription, and writing wakes the subscribers. Almost every Vue bug is a subscription that was never made or was lost on the way.",
          "Vue עוטף את הערכים שלך כדי לראות כל קריאה וכל כתיבה. קריאה בתוך template או computed יוצרת הרשמה, וכתיבה מעירה את הנרשמים. כמעט כל באג ב-Vue הוא הרשמה שלא נוצרה או שהלכה לאיבוד בדרך."),
  intro: b(`<p>Vue has a reputation for being the easy one, and for the first week it is. You write a <code>ref</code>, the page updates, life is good. Then one day you move a line of code to a cleaner place, and the page stops updating. No error, no warning. It just sits there.</p><p>That moment is what this lesson is for. We'll build a small Vue of our own, about thirty lines that really run, and once you've seen how a value knows who is watching it, the mysterious cases stop being mysterious.</p>`,
           `<p>ל-Vue יש שם של ה-framework הקל, ובשבוע הראשון זה נכון. כותבים <code>ref</code>, העמוד מתעדכן, הכול טוב. ואז יום אחד אתה מעביר שורת קוד למקום נקי יותר, והעמוד מפסיק להתעדכן. בלי שגיאה ובלי אזהרה. הוא פשוט עומד במקום.</p><p>בשביל הרגע הזה נכתב השיעור. נבנה Vue קטן משלנו, בערך שלושים שורות שבאמת רצות, ואחרי שתראה איך ערך יודע מי מסתכל עליו, המקרים המסתוריים יפסיקו להיות מסתוריים.</p>`),
  analogy: b("A ref is like a newspaper with a subscription desk. Everyone who reads it at the desk is written down, and gets the next edition automatically. If you photocopy a page and take it home, you have today's news, and nobody knows that you want tomorrow's.",
             "ref הוא כמו עיתון עם דלפק מנויים. כל מי שקורא אותו ליד הדלפק נרשם, ומקבל אוטומטית את הגיליון הבא. אם צילמת עמוד ולקחת הביתה, יש לך את החדשות של היום, ואף אחד לא יודע שאתה רוצה את אלה של מחר."),
  sections: [
    sec("Let's build a tiny Vue", "בוא נבנה Vue קטן",
      `<p>The best way to understand reactivity is to write it. We need one trick: while a function runs, keep it in a global variable. If a value is read during that time, the value now knows who read it.</p>${D_MINI}<p>Run it and follow the output. The first line appears at once, with 200. Changing <code>amount</code> prints 300, although we never told anyone to print. Changing <code>color</code> prints nothing, because nobody read it. And the new price gives 270.</p><p>The interesting line is <code>readers.add(active)</code>. It's the subscription desk: nobody registers by name, reading <em>is</em> registering. Real Vue does the same with more care. Its <code>computed</code> waits until someone needs the value, and it removes subscriptions that are no longer used. But the idea is the one you just ran.</p>`,
      `<p>הדרך הטובה ביותר להבין reactivity היא לכתוב אותה. צריך תרגיל אחד: בזמן שפונקציה רצה, שומרים אותה במשתנה גלובלי. אם בזמן הזה קוראים ערך, הערך יודע עכשיו מי קרא אותו.</p>${D_MINI}<p>הרץ ועקוב אחרי הפלט. השורה הראשונה מופיעה מיד, עם 200. שינוי של <code>amount</code> מדפיס 300, למרות שלא ביקשנו מאף אחד להדפיס. שינוי של <code>color</code> לא מדפיס כלום, כי אף אחד לא קרא אותו. והמחיר החדש נותן 270.</p><p>השורה המעניינת היא <code>readers.add(active)</code>. זה דלפק המנויים: אף אחד לא נרשם בשמו, עצם הקריאה <em>היא</em> ההרשמה. Vue האמיתי עושה אותו דבר, רק בזהירות רבה יותר. ה-<code>computed</code> שלו מחכה עד שמישהו צריך את הערך, והוא מסיר הרשמות שכבר לא בשימוש. אבל הרעיון הוא זה שהרצת עכשיו.</p>`),
    sec("The page that stopped updating", "העמוד שהפסיק להתעדכן",
      `<p>Now we can solve the mystery from the beginning. Someone looked at <code>state.count</code>, decided it would be cleaner to write <code>const { count } = state</code>, and the page froze. Here is what happened, with every tracked read printed:</p>${D_LOST}<p>The destructuring did read through the desk, once. What it took home is the number 1. A number has no memory and no connections, so when the state moved to 5, the copy had no way to know.</p><p>The rule that follows is short: <strong>read the value at the moment you need it, through the box</strong>. In practice:</p><ul><li>Prefer <code>ref</code> as your default. The <code>.value</code> is a visible reminder that there is a box. The Vue documentation recommends the same.</li><li>If you must take fields out of a <code>reactive</code> object, use <code>toRefs(state)</code>, which gives you a connected box per field.</li><li>With <code>watch</code>, pass a getter: <code>watch(() =&gt; state.count, ...)</code>. Writing <code>watch(state.count, ...)</code> passes a number, which is the same photocopy again.</li></ul><p>One pleasant exception: since Vue 3.5, destructuring <code>defineProps()</code> stays connected, because the compiler rewrites <code>count</code> to <code>props.count</code> for you. But passing that <code>count</code> to your own function is a copy again, so pass <code>() =&gt; count</code>.</p>`,
      `<p>עכשיו אפשר לפתור את התעלומה מההתחלה. מישהו הסתכל על <code>state.count</code>, החליט שיהיה נקי יותר לכתוב <code>const { count } = state</code>, והעמוד קפא. הנה מה שקרה, כשכל קריאה שנרשמה מודפסת:</p>${D_LOST}<p>ה-destructuring אכן קרא דרך הדלפק, פעם אחת. מה שהוא לקח הביתה הוא המספר 1. למספר אין זיכרון ואין קשרים, ולכן כשה-state עבר ל-5, לעותק לא הייתה דרך לדעת.</p><p>הכלל שנובע מזה קצר: <strong>קרא את הערך ברגע שאתה צריך אותו, דרך הקופסה</strong>. בפועל:</p><ul><li>העדף <code>ref</code> כברירת מחדל. ה-<code>.value</code> הוא תזכורת גלויה שיש כאן קופסה. זו גם ההמלצה בתיעוד של Vue.</li><li>אם חייבים להוציא שדות מאובייקט <code>reactive</code>, השתמש ב-<code>toRefs(state)</code>, שנותן קופסה מחוברת לכל שדה.</li><li>ל-<code>watch</code> מעבירים getter: <code>watch(() =&gt; state.count, ...)</code>. מי שכותב <code>watch(state.count, ...)</code> מעביר מספר, וזה שוב אותו צילום.</li></ul><p>יוצא דופן נעים אחד: מאז Vue 3.5, הקוד שעושה destructuring ל-<code>defineProps()</code> נשאר מחובר, כי הקומפיילר מחליף בשבילך את <code>count</code> ב-<code>props.count</code>. אבל להעביר את ה-<code>count</code> הזה לפונקציה שלך זה שוב עותק, ולכן מעבירים <code>() =&gt; count</code>.</p>`),
    sec("computed, watch, or just a function?", "computed, watch, או פשוט פונקציה?",
      `<p>Vue gives you several tools that look alike, and choosing the wrong one is behind much of the messy code out there. Here is a way to choose that works nearly always: ask what you want at the end.</p><table><tr><th>You want</th><th>Use</th><th>Example</th></tr><tr><td>a <strong>value</strong> that follows other values</td><td><code>computed</code></td><td>total price, filtered list</td></tr><tr><td>an <strong>action</strong> when something changes</td><td><code>watch</code></td><td>load data when the id changes, save a draft</td></tr><tr><td>an action that runs now, and again when anything it reads changes</td><td><code>watchEffect</code></td><td>keep a chart in sync</td></tr><tr><td>an action because the user clicked</td><td>a normal function</td><td>submit the form</td></tr></table><p>The most common mistake is to use <code>watch</code> to fill a second <code>ref</code>: "when the items change, update the total". It works, but now there are two facts to keep in agreement, and between them there is a moment when they disagree. A <code>computed</code> has no such moment, because there is only one fact.</p><blockquote>💡 A <code>computed</code> should only calculate. If you find a <code>fetch</code> or an assignment inside one, what you wanted was a <code>watch</code>.</blockquote>`,
      `<p>Vue נותן כמה כלים שנראים דומים, ובחירה בכלי הלא נכון עומדת מאחורי הרבה מהקוד המבולגן שיש בחוץ. הנה דרך לבחור שעובדת כמעט תמיד: שאל מה אתה רוצה לקבל בסוף.</p><table><tr><th>מה אתה רוצה</th><th>במה להשתמש</th><th>דוגמה</th></tr><tr><td><strong>ערך</strong> שעוקב אחרי ערכים אחרים</td><td><code>computed</code></td><td>מחיר כולל, רשימה מסוננת</td></tr><tr><td><strong>פעולה</strong> כשמשהו משתנה</td><td><code>watch</code></td><td>לטעון נתונים כשה-id משתנה, לשמור טיוטה</td></tr><tr><td>פעולה שרצה עכשיו, ושוב כשמשהו שהיא קוראת משתנה</td><td><code>watchEffect</code></td><td>לשמור על גרף מסונכרן</td></tr><tr><td>פעולה כי המשתמש לחץ</td><td>פונקציה רגילה</td><td>לשלוח טופס</td></tr></table><p>הטעות הנפוצה ביותר היא להשתמש ב-<code>watch</code> כדי למלא <code>ref</code> שני: "כשהפריטים משתנים, עדכן את הסכום". זה עובד, אבל עכשיו יש שתי עובדות שצריך לשמור על הסכמה ביניהן, ויש רגע שבו הן לא מסכימות. ל-<code>computed</code> אין רגע כזה, כי יש רק עובדה אחת.</p><blockquote>💡 <code>computed</code> צריך רק לחשב. אם מצאת בתוכו <code>fetch</code> או השמה, מה שרצית היה <code>watch</code>.</blockquote>`),
    sec("When does the page really change?", "מתי העמוד באמת משתנה?",
      `<p>Here is another classic surprise. You add a message to a chat, scroll to the bottom in the next line, and the page stops one message short.</p><pre>messages.value.push(text);
list.value.scrollTop = list.value.scrollHeight;   // the new message isn't in the page yet</pre><p>The reason is a good one. If Vue updated the page after every single assignment, a loop that changes a hundred values would redraw a hundred times. So Vue collects the changes and updates the page once, a moment later, after your function has finished.</p><p>When you need the page as it will be, wait for that moment:</p><pre>messages.value.push(text);
await nextTick();                                 // now the page is up to date
list.value.scrollTop = list.value.scrollHeight;</pre><p>And how much does Vue redraw? Less than you may think. A component is redrawn only if something that its own template read has changed. A parent that updates doesn't drag all of its children along, unless their props changed. That's why Vue apps rarely need the manual memoization you see in older React code.</p><p>Within a component Vue still compares a virtual DOM, and the compiler helps by marking the parts that can never change. Vue 3.6, a release candidate as I write this in December 2026, adds an optional Vapor mode that drops the virtual DOM for the components you choose.</p>`,
      `<p>הנה עוד הפתעה קלאסית. אתה מוסיף הודעה לצ'אט, גולל לתחתית בשורה הבאה, והעמוד נעצר הודעה אחת לפני הסוף.</p><pre>messages.value.push(text);
list.value.scrollTop = list.value.scrollHeight;   // the new message isn't in the page yet</pre><p>הסיבה לזה טובה. אם Vue היה מעדכן את העמוד אחרי כל השמה, לולאה שמשנה מאה ערכים הייתה מציירת מאה פעמים. לכן Vue אוסף את השינויים ומעדכן את העמוד פעם אחת, רגע אחר כך, אחרי שהפונקציה שלך מסתיימת.</p><p>כשצריך את העמוד כמו שהוא יהיה, מחכים לרגע הזה:</p><pre>messages.value.push(text);
await nextTick();                                 // now the page is up to date
list.value.scrollTop = list.value.scrollHeight;</pre><p>וכמה Vue מצייר מחדש? פחות ממה שנדמה. component מצויר מחדש רק אם השתנה משהו שה-template שלו עצמו קרא. הורה שמתעדכן לא גורר איתו את כל הילדים, אלא אם ה-props שלהם השתנו. לכן אפליקציות Vue כמעט לא צריכות את ה-memoization הידני שרואים בקוד React ישן.</p><p>בתוך component, Vue עדיין משווה virtual DOM, והקומפיילר עוזר לו על ידי סימון החלקים שלא יכולים להשתנות. Vue 3.6, שנמצא בשלב release candidate בזמן הכתיבה בדצמבר 2026, מוסיף מצב אופציונלי בשם Vapor שמוותר על ה-virtual DOM ב-components שתבחר.</p>`),
    sec("Sharing logic: composables and Pinia", "לשתף לוגיקה: composables ו-Pinia",
      `<p>Three screens in your app load the list of servers. Each has its own loading flag, its own error and its own bug. How do you share that?</p><p>Because reactivity lives in ordinary functions, the answer is an ordinary function. By convention its name starts with <code>use</code>, and it's called a <strong>composable</strong>:</p>${D_COMPOSABLE}<p>Follow the life of a request here. When the environment changes, <code>onCleanup</code> cancels the previous one, so a slow answer for "staging" can't land on the screen after you've switched to "production". It's the kind of detail you want to solve once and not in three components.</p><p>Every component that calls <code>useHosts</code> gets its <strong>own</strong> state. When the state itself should be shared, such as the current user or a cart, use a store. The official one is Pinia, and it looks just like what you already know: refs are the state, computeds are the getters, functions are the actions.</p><pre>export const useCart = defineStore("cart", () =&gt; {
  const items = ref([]);
  const total = computed(() =&gt; items.value.reduce((s, i) =&gt; s + i.price, 0));
  function add(item) { items.value.push(item); }
  return { items, total, add };
});</pre><blockquote>⚠️ With server rendering, don't keep shared state in a plain module variable (<code>export const user = ref()</code>). The server is one long-living process, so one visitor's data can appear in another visitor's page. Pinia creates a separate store per request.</blockquote>`,
      `<p>שלושה מסכים באפליקציה שלך טוענים את רשימת השרתים. לכל אחד יש דגל טעינה משלו, שגיאה משלו ובאג משלו. איך משתפים את זה?</p><p>מכיוון ש-reactivity חיה בתוך פונקציות רגילות, התשובה היא פונקציה רגילה. לפי המוסכמה השם שלה מתחיל ב-<code>use</code>, וקוראים לה <strong>composable</strong>:</p>${D_COMPOSABLE}<p>עקוב אחרי החיים של בקשה כאן. כשהסביבה משתנה, <code>onCleanup</code> מבטל את הבקשה הקודמת, ולכן תשובה איטית של "staging" לא יכולה לנחות על המסך אחרי שעברת ל-"production". זה סוג הפרטים שרוצים לפתור פעם אחת ולא בשלושה components.</p><p>כל component שקורא ל-<code>useHosts</code> מקבל state <strong>משלו</strong>. כשה-state עצמו צריך להיות משותף, כמו המשתמש הנוכחי או עגלה, משתמשים ב-store. הרשמי הוא Pinia, והוא נראה בדיוק כמו מה שאתה כבר מכיר: refs הם ה-state, ה-computeds הם ה-getters, ופונקציות הן ה-actions.</p><pre>export const useCart = defineStore("cart", () =&gt; {
  const items = ref([]);
  const total = computed(() =&gt; items.value.reduce((s, i) =&gt; s + i.price, 0));
  function add(item) { items.value.push(item); }
  return { items, total, add };
});</pre><blockquote>⚠️ עם רינדור בשרת, אל תשמור state משותף במשתנה רגיל של מודול (<code>export const user = ref()</code>). השרת הוא תהליך אחד שחי זמן רב, ולכן נתונים של מבקר אחד עלולים להופיע בעמוד של מבקר אחר. Pinia יוצר store נפרד לכל בקשה.</blockquote>`),
    sec("What to take with you", "מה לקחת איתך",
      `<p>We started with a page that stopped updating for no visible reason. By now you can probably diagnose it in a minute, with one question: <strong>who read this value, and was it through the box?</strong></p><p>Three habits follow from that. Use <code>ref</code> by default. Use <code>computed</code> for values and <code>watch</code> for actions. And when something doesn't update, look for the place where a value was copied out: a destructuring, a function argument, a variable outside the template.</p><p>If you want to practise, change the mini Vue from the first section: make <code>computed</code> lazy, so that it calculates only when someone reads it. It takes about five more lines, and it will teach you more than another article. To see how the same idea looks elsewhere, compare it with <a href="#/lesson/angular-deep">Angular's signals</a>.</p>`,
      `<p>התחלנו מעמוד שהפסיק להתעדכן בלי סיבה נראית לעין. עכשיו כנראה תוכל לאבחן את זה תוך דקה, עם שאלה אחת: <strong>מי קרא את הערך הזה, והאם זה היה דרך הקופסה?</strong></p><p>מזה נובעים שלושה הרגלים. השתמש ב-<code>ref</code> כברירת מחדל. השתמש ב-<code>computed</code> לערכים וב-<code>watch</code> לפעולות. וכשמשהו לא מתעדכן, חפש את המקום שבו העתיקו ערך החוצה: destructuring, ארגומנט של פונקציה, משתנה מחוץ ל-template.</p><p>אם בא לך לתרגל, שנה את ה-Vue הקטן מהחלק הראשון: הפוך את <code>computed</code> ל-lazy, כך שיחשב רק כשמישהו קורא אותו. זה עוד חמש שורות בערך, וזה ילמד אותך יותר ממאמר נוסף. כדי לראות איך אותו רעיון נראה במקום אחר, השווה ל-<a href="#/lesson/angular-deep">signals של Angular</a>.</p>`)
  ],
  handsOn: [
    { cmd: "npm create vue@latest vue-lab", what: b("Start a project with TypeScript and Pinia, and paste the composable into it.", "להתחיל פרויקט עם TypeScript ו-Pinia, ולהדביק לתוכו את ה-composable.") },
    { cmd: "npx vue-tsc --noEmit", what: b("Type-check the templates too. Plain <code>tsc</code> doesn't understand .vue files. Run it in CI.", "בדיקת טיפוסים גם ל-templates. <code>tsc</code> רגיל לא מבין קבצי .vue. כדאי להריץ ב-CI.") },
    { cmd: "grep -rnE 'const \\{[^}]+\\} = (state|store|use[A-Z][A-Za-z]*Store\\(\\))' src/", what: b("Find places where state is copied out of a store. Those lines usually need <code>storeToRefs</code>.", "למצוא מקומות שבהם מעתיקים state מתוך store. השורות האלה בדרך כלל צריכות <code>storeToRefs</code>.") }
  ],
  mnemonic: b("Reading is subscribing. A photocopy gets no updates.", "לקרוא זה להירשם. צילום לא מקבל עדכונים."),
  pitfalls: [
    b("Destructuring a <code>reactive</code> object or a Pinia store. Use <code>toRefs</code> or <code>storeToRefs</code>.", "destructuring של אובייקט <code>reactive</code> או של store ב-Pinia. השתמש ב-<code>toRefs</code> או ב-<code>storeToRefs</code>."),
    b("Using the list index as <code>:key</code>. Delete the first row, and the text typed in the second one jumps to another row.", "להשתמש באינדקס של הרשימה כ-<code>:key</code>. מוחקים את השורה הראשונה, והטקסט שהוקלד בשנייה קופץ לשורה אחרת."),
    b("Keeping huge read-only data in a deep <code>ref</code>. Every nested object gets wrapped. Use <code>shallowRef</code>.", "לשמור נתונים ענקיים לקריאה בלבד ב-<code>ref</code> עמוק. כל אובייקט פנימי נעטף. השתמש ב-<code>shallowRef</code>.")
  ],
  interview: [
    { q: b("Explain how Vue knows what to update when a ref changes.", "הסבר איך Vue יודע מה לעדכן כש-ref משתנה."),
      a: b("While an effect runs, such as a component's render or a computed, Vue remembers it as the active one. Every ref that is read during that time adds it to its list of subscribers. When the ref is written, Vue schedules those subscribers, and batches component updates into one flush. Reactive objects do the same per property with a Proxy.", "בזמן ש-effect רץ, למשל render של component או computed, Vue זוכר אותו כפעיל. כל ref שנקרא בזמן הזה מוסיף אותו לרשימת הנרשמים שלו. כשכותבים ל-ref, Vue מתזמן את הנרשמים האלה, ומאחד עדכונים של components לעדכון אחד. אובייקטים שהם reactive עושים אותו דבר לכל property, עם Proxy.") },
    { q: b("When would you use watch instead of computed?", "מתי תשתמש ב-watch במקום ב-computed?"),
      a: b("When the result is an action and not a value: loading data, writing to storage, talking to a library outside Vue. If a watch only sets another ref from existing state, I replace it with a computed, because then the two can never disagree.", "כשהתוצאה היא פעולה ולא ערך: לטעון נתונים, לכתוב לאחסון, לדבר עם ספרייה מחוץ ל-Vue. אם watch רק קובע ref אחר מתוך state קיים, אני מחליף אותו ב-computed, כי אז השניים אף פעם לא יכולים לא להסכים.") }
  ],
  quiz: [
    { q: b("<code>const { count } = reactive({ count: 0 })</code>. The template shows <code>count</code> and never updates. Why?", "<code>const { count } = reactive({ count: 0 })</code>. ה-template מציג את <code>count</code> ולא מתעדכן. למה?"),
      options: [b("Templates can't show reactive objects", "templates לא יכולים להציג אובייקטים reactive"), b("count is a plain number, copied out of the object", "count הוא מספר רגיל שהועתק מתוך האובייקט"), b("reactive works only with arrays", "reactive עובד רק עם arrays"), b("A nextTick is missing", "חסר nextTick")], answer: 1,
      explain: b("The connection is on the object's property. Use toRefs, or a ref from the start.", "הקשר נמצא על ה-property של האובייקט. השתמש ב-toRefs, או ב-ref מההתחלה.") },
    { q: b("You need the total price of a cart on the screen. What fits?", "צריך להציג על המסך את המחיר הכולל של עגלה. מה מתאים?"),
      options: [b("A watch that updates a total ref", "watch שמעדכן ref של הסכום"), b("computed", "computed"), b("watchEffect with a fetch", "watchEffect עם fetch"), b("Recalculate in every click handler", "לחשב מחדש בכל טיפול בלחיצה")], answer: 1,
      explain: b("It's a value that follows other values, so there is one fact and nothing to keep in sync.", "זה ערך שעוקב אחרי ערכים אחרים, ולכן יש עובדה אחת ואין מה לסנכרן.") },
    { q: b("You push an item and measure the list's height in the next line. The height is old. What do you do?", "הוספת פריט ומדדת את גובה הרשימה בשורה הבאה. הגובה ישן. מה עושים?"),
      options: [b("Await nextTick before measuring", "עושים await ל-nextTick לפני המדידה"), b("Use shallowRef", "משתמשים ב-shallowRef"), b("Push the item twice", "מוסיפים את הפריט פעמיים"), b("Change the key of the list", "משנים את ה-key של הרשימה")], answer: 0,
      explain: b("Vue updates the page in one batch after your code finishes. nextTick waits for that.", "Vue מעדכן את העמוד בבת אחת אחרי שהקוד שלך מסתיים. nextTick מחכה לזה.") }
  ],
  related: ["web-framework-choice", "angular-deep", "react-deep", "web-frontend-state-data", "js-language-core"]
});
G("Composable", "web", "vue-deep", "In Vue: a function, usually named use…, that packages reactive state and logic for reuse.", "ב-Vue: פונקציה, בדרך כלל עם שם שמתחיל ב-use, שאורזת state ולוגיקה לשימוש חוזר.");
G("Vue ref", "web", "vue-deep", "A box around a value. Vue sees each read and write through .value and updates whoever reads it.", "קופסה סביב ערך. Vue רואה כל קריאה וכתיבה דרך .value ומעדכן את מי שקורא אותו.");
G("Pinia", "web", "vue-deep", "Vue's official store for state that several components share.", "ה-store הרשמי של Vue ל-state שמשותף לכמה components.");
})();
