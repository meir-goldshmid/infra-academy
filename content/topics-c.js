// Topics C: GraphQL in production, WebAssembly & edge compute, graph databases, SLOs as code
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 1. GraphQL in Production
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "arch-graphql-production",
  track: "architecture",
  order: 60,
  icon: "🕸️",
  level: 3,
  minutes: 14,
  title: { en: "GraphQL in Production", he: "GraphQL בפרודקשן" },
  tldr: {
    en: "GraphQL lets the client choose the exact shape of the response from one typed schema — which moves the hard problems (N+1, query cost, caching, per-field auth, observability) from the client to your server.",
    he: "GraphQL נותן ללקוח לבחור בדיוק את צורת התשובה מתוך schema אחד עם טיפוסים — וזה מעביר את הבעיות הקשות (N+1, עלות query, caching, הרשאות לכל שדה, observability) מהלקוח אל השרת שלך."
  },
  intro: {
    en: `<p>The mobile team is tired of making four REST calls to draw one order screen, so you add GraphQL. The screen now loads with one request, and everybody is happy for a week. Then the database is at 100% CPU, the load balancer shows almost no errors, and customers send screenshots of half-empty pages.</p>
<p>None of this is a bug in GraphQL. It's what happens when the client chooses the shape of the answer and the server isn't ready for it. By the end of this lesson you'll be able to batch the database calls, limit what one query may cost, cache the answers, see the errors that HTTP hides, and tell when GraphQL isn't worth it.</p>`,
    he: `<p>לצוות המובייל נמאס לעשות ארבע קריאות REST כדי לצייר מסך אחד של הזמנה, אז אתה מוסיף GraphQL. המסך נטען עכשיו ב-request אחד, וכולם מרוצים במשך שבוע. ואז הדאטהבייס ב-100% CPU, ה-load balancer כמעט לא מראה שגיאות, ולקוחות שולחים צילומי מסך של דפים חצי ריקים.</p>
<p>שום דבר מזה הוא לא באג ב-GraphQL. זה מה שקורה כשהלקוח בוחר את צורת התשובה והשרת לא מוכן לזה. בסוף השיעור תדע לאחד את הקריאות לדאטהבייס, להגביל כמה query אחד יכול לעלות, לשמור תשובות ב-cache, לראות את השגיאות ש-HTTP מסתיר, ולזהות מתי GraphQL לא שווה את המחיר.</p>`
  },
  analogy: {
    en: "REST is a set menu: each endpoint is a fixed dish, and if you want the soup from menu A and the dessert from menu B, you order twice. GraphQL is a buffet where the client fills one plate with exactly what it wants. Great for the guest — but now the kitchen has no idea what will be asked for next, someone can pile 40 plates on one tray, and you can't pre-plate anything for the takeaway window (the CDN).",
    he: "REST זה תפריט עסקי: כל endpoint הוא מנה קבועה, ואם אתה רוצה את המרק מתפריט A ואת הקינוח מתפריט B, אתה מזמין פעמיים. GraphQL זה מזנון שבו הלקוח ממלא צלחת אחת בדיוק במה שהוא רוצה. מעולה לאורח — אבל עכשיו המטבח לא יודע מה יבקשו בפעם הבאה, מישהו יכול להעמיס 40 צלחות על מגש אחד, ואי אפשר להכין מנות מראש לחלון ה-takeaway (ה-CDN)."
  },
  sections: [
    {
      h: { en: "One schema, one function per field", he: "schema אחד, פונקציה לכל שדה" },
      body: {
        en: `<p>A GraphQL server is made of two things. The <strong>schema</strong> is the typed contract, written in a language called SDL. The <strong>resolvers</strong> are functions, one per field, and each knows how to fetch its field. This is the schema behind our order screen. Notice that <code>customer</code> belongs to a different service than the order:</p>
<pre>type Query {
  order(id: ID!): Order
  orders(first: Int = 20, after: String): OrderConnection!
}
type Order {
  id: ID!
  status: OrderStatus!
  total: Money!
  customer: Customer!        # resolved by the customers service
  items: [LineItem!]!
}
type Customer { id: ID! name: String! email: String @auth(requires: SUPPORT) }</pre>
<p>And these are two of its resolvers. The second one runs for every order in the answer:</p>
<pre>// resolvers (Node, Apollo Server / graphql-js)
const resolvers = {
  Query: { order: (_, { id }, ctx) =&gt; ctx.db.orders.byId(id) },
  Order: { customer: (order, _, ctx) =&gt; ctx.loaders.customer.load(order.customerId) }
};</pre>
<p>When a query arrives, the server walks its tree and calls a resolver for every field of every object. This is where the flexibility comes from, and also most of the production problems in this lesson.</p>
<p>How does it compare with the two styles you probably already run? Look at the rows on caching and status codes, since we'll come back to both:</p>
<table><tr><th></th><th>REST</th><th>GraphQL</th><th>gRPC</th></tr>
<tr><td>Contract</td><td>OpenAPI (optional)</td><td>SDL schema (mandatory, introspectable)</td><td>.proto (mandatory)</td></tr>
<tr><td>Transport</td><td>HTTP verbs + URLs</td><td>usually one <code>POST /graphql</code></td><td>HTTP/2, binary protobuf</td></tr>
<tr><td>Response shape</td><td>server decides</td><td>client decides per query</td><td>server decides</td></tr>
<tr><td>HTTP caching</td><td>native (GET, ETag, CDN)</td><td>hard (needs GET + persisted queries)</td><td>none</td></tr>
<tr><td>Status codes</td><td>meaningful</td><td>mostly 200 + <code>errors[]</code></td><td>rich status codes</td></tr>
<tr><td>Best at</td><td>public APIs, CRUD, caching</td><td>many UI clients aggregating many services</td><td>service-to-service, streaming, low latency</td></tr></table>
<blockquote>💡 Real world: the classic production shape is gRPC or REST <em>between</em> services and one GraphQL layer (a BFF or a federated gateway) <em>at the edge</em>, facing the web and mobile clients. GraphQL aggregates for clients. It doesn't replace your internal RPC.</blockquote>
<p>Now, what happens when a resolver that runs for every order makes a database call each time?</p>`,
        he: `<p>שרת GraphQL בנוי משני דברים. ה-<strong>schema</strong> הוא החוזה עם הטיפוסים, שכתוב בשפה בשם SDL. ה-<strong>resolver-ים</strong> הם פונקציות, אחת לכל שדה, וכל אחת יודעת להביא את השדה שלה. זה ה-schema שמאחורי מסך ההזמנה שלנו. שים לב ש-<code>customer</code> שייך ל-service אחר מזה של ההזמנה:</p>
<pre>type Query {
  order(id: ID!): Order
  orders(first: Int = 20, after: String): OrderConnection!
}
type Order {
  id: ID!
  status: OrderStatus!
  total: Money!
  customer: Customer!        # resolved by the customers service
  items: [LineItem!]!
}
type Customer { id: ID! name: String! email: String @auth(requires: SUPPORT) }</pre>
<p>ואלה שניים מה-resolver-ים שלו. השני רץ עבור כל הזמנה בתשובה:</p>
<pre>// resolvers (Node, Apollo Server / graphql-js)
const resolvers = {
  Query: { order: (_, { id }, ctx) =&gt; ctx.db.orders.byId(id) },
  Order: { customer: (order, _, ctx) =&gt; ctx.loaders.customer.load(order.customerId) }
};</pre>
<p>כש-query מגיע, השרת עובר על העץ שלו וקורא ל-resolver עבור כל שדה של כל אובייקט. מכאן מגיעה הגמישות, ומכאן גם רוב הבעיות בפרודקשן שנראה בשיעור.</p>
<p>איך זה ביחס לשני הסגנונות שכנראה כבר רצים אצלך? הסתכל על השורות של caching ושל status codes, כי נחזור לשתיהן:</p>
<table><tr><th></th><th>REST</th><th>GraphQL</th><th>gRPC</th></tr>
<tr><td>חוזה</td><td>OpenAPI (אופציונלי)</td><td>SDL schema (חובה, עם introspection)</td><td>.proto (חובה)</td></tr>
<tr><td>Transport</td><td>HTTP verbs ו-URLs</td><td>בדרך כלל <code>POST /graphql</code> אחד</td><td>HTTP/2, protobuf בינארי</td></tr>
<tr><td>צורת התשובה</td><td>השרת מחליט</td><td>הלקוח מחליט בכל query</td><td>השרת מחליט</td></tr>
<tr><td>HTTP caching</td><td>מובנה (GET, ETag, CDN)</td><td>קשה (צריך GET ו-persisted queries)</td><td>אין</td></tr>
<tr><td>Status codes</td><td>בעלי משמעות</td><td>בעיקר 200 ו-<code>errors[]</code></td><td>status codes עשירים</td></tr>
<tr><td>הכי טוב ל</td><td>API ציבורי, CRUD, caching</td><td>הרבה לקוחות UI שמאגדים הרבה services</td><td>service-to-service, streaming, latency נמוך</td></tr></table>
<blockquote>💡 מהשטח: הצורה הקלאסית בפרודקשן היא gRPC או REST <em>בין</em> ה-services, ושכבת GraphQL אחת (BFF או gateway מפודרל) <em>בקצה</em>, מול לקוחות web ומובייל. GraphQL מאגד בשביל הלקוחות. הוא לא מחליף את ה-RPC הפנימי שלך.</blockquote>
<p>ומה קורה כש-resolver שרץ עבור כל הזמנה פונה כל פעם לדאטהבייס?</p>`
      }
    },
    {
      h: { en: "Fifty orders, fifty-one queries", he: "חמישים הזמנות, חמישים ואחת שאילתות" },
      body: {
        en: `<p>You get the N+1 problem. A query for 50 orders with their customers runs 1 query for the list and then calls <code>Order.customer</code> 50 times. Nest one more level (<code>items { product { seller } }</code>) and it becomes 1 + 50 + 50×N. Nobody wrote a bad loop. The execution model does this by default, and it's the reason our database was at 100%.</p>
<p>The fix is <strong>DataLoader</strong>. It collects all the <code>load(id)</code> calls made in the same tick of the event loop, removes duplicates and sends them as <em>one</em> batch. It also remembers the results until the request ends. Read the two comments about "NEW loaders" and "same order", because they are the two rules that people break:</p>
<pre>import DataLoader from "dataloader";

// create NEW loaders per request (in the context factory) — never share across users
function createLoaders(db) {
  return {
    customer: new DataLoader(async (ids) =&gt; {
      const rows = await db.query(
        "SELECT * FROM customers WHERE id = ANY($1)", [ids]);   // 1 query for all ids
      const byId = new Map(rows.map(r =&gt; [r.id, r]));
      return ids.map(id =&gt; byId.get(id) ?? null);               // same order &amp; length as ids!
    }, { maxBatchSize: 500 })
  };
}</pre>
<p>Now 50 orders with their customers take 2 queries instead of 51. About the rules: the batch function must return an array of the <strong>same length and order</strong> as the keys, with <code>null</code> or an Error for a missing one, otherwise customers get attached to the wrong orders. And loaders must be created <strong>per request</strong>, because a global one would keep user A's data and serve it to user B.</p>
<blockquote>⚠️ Production tip: in traces, N+1 looks like a staircase of 50 identical short DB spans under one GraphQL operation. Add a CI check that runs your top 20 operations against a test DB and fails if the number of SQL statements grows. It catches the resolver that someone added without a loader.</blockquote>
<p>Batching makes an honest query cheap. Nothing yet stops a client from asking for too much.</p>`,
        he: `<p>מקבלים את בעיית ה-N+1. query של 50 הזמנות עם הלקוחות שלהן מריץ שאילתה אחת לרשימה, ואחר כך קורא ל-<code>Order.customer</code> עוד 50 פעם. הוסף עוד רמה (<code>items { product { seller } }</code>) וזה הופך ל-1 + 50 + 50×N. אף אחד לא כתב לולאה גרועה. מודל ההרצה עושה את זה כברירת מחדל, וזו הסיבה שהדאטהבייס שלנו היה ב-100%.</p>
<p>הפתרון הוא <strong>DataLoader</strong>. הוא אוסף את כל קריאות ה-<code>load(id)</code> שנעשו באותו tick של ה-event loop, מסיר כפילויות ושולח אותן כ-batch <em>אחד</em>. הוא גם זוכר את התוצאות עד סוף ה-request. קרא את שתי ההערות, על "NEW loaders" ועל "same order", כי אלה שני הכללים שאנשים שוברים:</p>
<pre>import DataLoader from "dataloader";

// create NEW loaders per request (in the context factory) — never share across users
function createLoaders(db) {
  return {
    customer: new DataLoader(async (ids) =&gt; {
      const rows = await db.query(
        "SELECT * FROM customers WHERE id = ANY($1)", [ids]);   // 1 query for all ids
      const byId = new Map(rows.map(r =&gt; [r.id, r]));
      return ids.map(id =&gt; byId.get(id) ?? null);               // same order &amp; length as ids!
    }, { maxBatchSize: 500 })
  };
}</pre>
<p>עכשיו 50 הזמנות עם הלקוחות שלהן עולות 2 שאילתות במקום 51. לגבי הכללים: פונקציית ה-batch חייבת להחזיר מערך <strong>באותו אורך ובאותו סדר</strong> כמו המפתחות, עם <code>null</code> או Error במקום מה שחסר, אחרת לקוחות יוצמדו להזמנות הלא נכונות. ואת ה-loader-ים יוצרים <strong>לכל request</strong>, כי loader גלובלי ישמור את ה-data של משתמש A ויגיש אותו למשתמש B.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-traces, N+1 נראה כמו מדרגות של 50 spans קצרים וזהים של DB תחת operation אחד של GraphQL. הוסף בדיקה ב-CI שמריצה את 20 ה-operations המובילים מול DB של טסטים ונכשלת אם מספר ה-SQL statements עולה. היא תופסת את ה-resolver שמישהו הוסיף בלי loader.</blockquote>
<p>ה-batching הופך query הגון לזול. עדיין שום דבר לא מונע מלקוח לבקש יותר מדי.</p>`
      }
    },
    {
      h: { en: "Ninety bytes that ask for a million objects", he: "תשעים בתים שמבקשים מיליון אובייקטים" },
      body: {
        en: `<p>In REST you know the worst case of every endpoint, because you wrote it. In GraphQL the client writes the query. If the schema has a cycle, such as <code>User.friends → [User]</code>, a tiny request can grow enormously:</p>
<pre>{ user(id: 1) { friends(first: 100) { friends(first: 100) { friends(first: 100) { name } } } } }
# 100 × 100 × 100 = 1,000,000 User objects from a 90-byte request</pre>
<p>No single limit stops this, so servers combine several. The simplest is a <strong>depth limit</strong>: reject anything deeper than ~10-15 levels. It's cheap and blunt, and the query above, with only five levels, would pass it.</p>
<p>That's why you also need <strong>cost analysis</strong>. Before running the query, the server computes a price from its tree. Each object field costs 1, a list multiplies by its <code>first</code> or <code>limit</code> argument, and anything above a budget (say 1,000 points) is rejected. GitHub's API works like this, with a limit of 500,000 nodes per call and 5,000 points per hour. Shopify's Admin API computes a cost with a leaky bucket and returns it in <code>extensions.cost</code>. The multiplication works only if every list has a size, so make <strong>pagination mandatory</strong>: every list field requires <code>first</code>, with a maximum (e.g. 100).</p>
<p>If only your own apps use the API, there's something stronger: a <strong>persisted-query allowlist</strong>. The client's queries are extracted at build time and registered by hash, and in production the server accepts only known hashes. Don't confuse it with APQ (Automatic Persisted Queries). APQ registers any query the first time it sees it, so it helps <em>caching</em> and protects nothing.</p>
<p>The rest are simple limits: a request timeout (e.g. 10 s), a maximum number of tokens, no batched arrays, and introspection off in production for private APIs. Limit aliases too, since <code>a1: login(...) a2: login(...)</code> puts many logins into one request and gets around a rate limit. A plugin such as GraphQL Armor sets most of these in one place:</p>
<pre>// GraphQL Armor (Envelop / Apollo / Yoga plugin) — typical prod config
const armor = new ApolloArmor({
  maxDepth:      { n: 10 },
  costLimit:     { maxCost: 5000, objectCost: 2, scalarCost: 1, depthCostFactor: 1.5 },
  maxAliases:    { n: 15 },
  maxTokens:     { n: 1000 },
  maxDirectives: { n: 50 },
  blockFieldSuggestion: { enabled: true }   // no "Did you mean ...?" schema leaks
});</pre>
<p>The last line stops the "Did you mean…?" hints, which reveal field names even when introspection is off.</p>
<blockquote>💡 Real world: rate-limit by <em>cost</em>, not by the number of requests. 100 requests/min means nothing when one request can be worth 1 point and another 50,000.</blockquote>
<p>The cheapest query is still the one that never reaches the server. In REST a CDN takes care of that. And here?</p>`,
        he: `<p>ב-REST אתה יודע מה המקרה הגרוע של כל endpoint, כי אתה כתבת אותו. ב-GraphQL הלקוח כותב את ה-query. אם יש ב-schema מעגל, כמו <code>User.friends → [User]</code>, גם request זעיר יכול לגדול בצורה עצומה:</p>
<pre>{ user(id: 1) { friends(first: 100) { friends(first: 100) { friends(first: 100) { name } } } } }
# 100 × 100 × 100 = 1,000,000 User objects from a 90-byte request</pre>
<p>אין מגבלה אחת שעוצרת את זה, ולכן שרתים משלבים כמה. הפשוטה ביותר היא <strong>depth limit</strong>: לדחות כל מה שעמוק מ-10 עד 15 רמות בערך. היא זולה וגסה, וה-query שלמעלה, עם חמש רמות בלבד, היה עובר אותה.</p>
<p>לכן צריך גם <strong>ניתוח עלות</strong>. לפני ההרצה השרת מחשב מחיר מתוך העץ של ה-query. כל שדה אובייקט עולה 1, רשימה מכפילה בארגומנט <code>first</code> או <code>limit</code> שלה, וכל מה שמעל תקציב (נניח 1,000 נקודות) נדחה. ה-API של GitHub עובד ככה, עם מגבלה של 500,000 nodes לקריאה ו-5,000 נקודות לשעה. ה-Admin API של Shopify מחשב עלות עם leaky bucket ומחזיר אותה ב-<code>extensions.cost</code>. ההכפלה עובדת רק אם לכל רשימה יש גודל, ולכן הפוך את ה-<strong>pagination לחובה</strong>: כל שדה רשימה דורש <code>first</code>, עם מקסימום (למשל 100).</p>
<p>אם רק האפליקציות שלך משתמשות ב-API, יש משהו חזק יותר: <strong>allowlist של persisted queries</strong>. מחלצים את ה-queries של הלקוח בזמן ה-build ורושמים אותם לפי hash, ובפרודקשן השרת מקבל רק hash-ים מוכרים. אל תתבלבל עם APQ (קיצור של Automatic Persisted Queries). הוא רושם כל query בפעם הראשונה שהוא רואה אותו, ולכן הוא עוזר ל-<em>caching</em> ולא מגן על כלום.</p>
<p>השאר הן מגבלות פשוטות: timeout ל-request (למשל 10 שניות), מקסימום של tokens, ביטול של מערכי batch, וכיבוי introspection בפרודקשן ב-API פרטי. הגבל גם aliases, כי <code>a1: login(...) a2: login(...)</code> מכניס הרבה ניסיונות login ל-request אחד ועוקף rate limit. plugin כמו GraphQL Armor מגדיר את רוב הדברים האלה במקום אחד:</p>
<pre>// GraphQL Armor (Envelop / Apollo / Yoga plugin) — typical prod config
const armor = new ApolloArmor({
  maxDepth:      { n: 10 },
  costLimit:     { maxCost: 5000, objectCost: 2, scalarCost: 1, depthCostFactor: 1.5 },
  maxAliases:    { n: 15 },
  maxTokens:     { n: 1000 },
  maxDirectives: { n: 50 },
  blockFieldSuggestion: { enabled: true }   // no "Did you mean ...?" schema leaks
});</pre>
<p>השורה האחרונה מבטלת את הרמזים בסגנון "Did you mean…?", שמגלים שמות של שדות גם כש-introspection כבוי.</p>
<blockquote>💡 מהשטח: עשה rate limit לפי <em>עלות</em>, לא לפי מספר ה-requests. מגבלה של 100 requests לדקה לא אומרת כלום כשבקשה אחת שווה נקודה אחת ואחרת 50,000.</blockquote>
<p>ה-query הזול ביותר הוא עדיין זה שלא מגיע לשרת. ב-REST ה-CDN דואג לזה. ומה כאן?</p>`
      }
    },
    {
      h: { en: "No CDN cache, and errors that say 200", he: "בלי cache ב-CDN, ועם שגיאות שאומרות 200" },
      body: {
        en: `<p>Every GraphQL operation is a <code>POST /graphql</code> with the query in its body. CDNs and browsers don't cache POST, and the URL is the same for every query, so there is nothing to use as a cache key. Three layers bring caching back, each in a different place.</p>
<p>In the app there's a <strong>normalized cache</strong> (Apollo Client, Relay, urql Graphcache). It splits answers into objects keyed by <code>__typename:id</code>, so when one query updates <code>Order:42</code>, every screen that shows it is updated. It requires a stable <code>id</code> on every type.</p>
<p>At the <strong>CDN</strong> you need a GET with a persisted query: <code>GET /graphql?extensions={"persistedQuery":{"version":1,"sha256Hash":"ecf4..."}}&amp;variables={"id":"42"}</code>. The URL is now short and stable, and the server adds <code>Cache-Control</code>, usually with the lowest <code>maxAge</code> among the fields in the answer. In Apollo you set it with <code>@cacheControl(maxAge: 60)</code>, and one field marked <code>scope: PRIVATE</code> makes the whole answer private. On the <strong>server</strong>, beside the DataLoader of each request, hot entities can sit in a shared cache such as Redis.</p>
<p>The other surprise is the errors. A GraphQL answer is usually <code>HTTP 200</code> even when part of it failed. This is on purpose, since one broken field shouldn't blank the whole screen. Compare <code>data</code> with <code>errors</code>:</p>
<pre>HTTP/1.1 200 OK
{
  "data":   { "order": { "id": "42", "status": "SHIPPED", "customer": null } },
  "errors": [ { "message": "customers service unavailable",
                "path": ["order", "customer"],
                "extensions": { "code": "UPSTREAM_UNAVAILABLE", "retryable": true } } ]
}</pre>
<p>The order arrived, and the customer didn't. That's the half-empty page from our screenshots, and the load balancer counted it as a success. So the 5xx rate says nothing about the health of GraphQL. You have to count <code>errors[]</code> by <code>extensions.code</code>.</p>
<p>Many teams also put expected business errors in the schema as types (<code>union PlaceOrderResult = Order | OutOfStock | PaymentDeclined</code>) and leave <code>errors[]</code> for real failures. When the whole request fails, the GraphQL-over-HTTP spec does allow 4xx/5xx, with <code>application/graphql-response+json</code>; parse and validation errors return 400.</p>
<blockquote>⚠️ Production tip: never put raw exception messages or stack traces in <code>errors[].message</code>. Replace unexpected errors with "Internal error" and a request id, and log the details on the server.</blockquote>
<p>All this was one server and one team. What if ten teams want to add to the same graph?</p>`,
        he: `<p>כל operation ב-GraphQL הוא <code>POST /graphql</code> עם ה-query בתוך ה-body. CDN-ים ודפדפנים לא שומרים POST ב-cache, וה-URL זהה לכל query, אז אין במה להשתמש כמפתח. שלוש שכבות מחזירות את ה-caching, כל אחת במקום אחר.</p>
<p>באפליקציה יש <strong>cache מנורמל</strong> (Apollo Client, Relay, urql Graphcache). הוא מפרק תשובות לאובייקטים לפי המפתח <code>__typename:id</code>, כך שכש-query אחד מעדכן את <code>Order:42</code>, כל מסך שמציג אותו מתעדכן. הוא דורש <code>id</code> יציב בכל type.</p>
<p>ב-<strong>CDN</strong> צריך GET עם persisted query: <code>GET /graphql?extensions={"persistedQuery":{"version":1,"sha256Hash":"ecf4..."}}&amp;variables={"id":"42"}</code>. עכשיו ה-URL קצר ויציב, והשרת מוסיף <code>Cache-Control</code>, בדרך כלל עם ה-<code>maxAge</code> הנמוך ביותר מבין השדות בתשובה. ב-Apollo קובעים אותו עם <code>@cacheControl(maxAge: 60)</code>, ושדה אחד שמסומן <code>scope: PRIVATE</code> הופך את כל התשובה ל-private. ב-<strong>שרת</strong>, לצד ה-DataLoader של כל request, ישויות חמות יכולות לשבת ב-cache משותף כמו Redis.</p>
<p>ההפתעה השנייה היא השגיאות. תשובת GraphQL היא בדרך כלל <code>HTTP 200</code> גם כשחלק ממנה נכשל. זה בכוונה, כי שדה אחד שבור לא אמור להשאיר את כל המסך ריק. השווה בין <code>data</code> ל-<code>errors</code>:</p>
<pre>HTTP/1.1 200 OK
{
  "data":   { "order": { "id": "42", "status": "SHIPPED", "customer": null } },
  "errors": [ { "message": "customers service unavailable",
                "path": ["order", "customer"],
                "extensions": { "code": "UPSTREAM_UNAVAILABLE", "retryable": true } } ]
}</pre>
<p>ההזמנה הגיעה, והלקוח לא. זה הדף החצי ריק מצילומי המסך שלנו, וה-load balancer ספר אותו כהצלחה. לכן שיעור ה-5xx לא אומר כלום על הבריאות של GraphQL. אתה חייב לספור את <code>errors[]</code> לפי <code>extensions.code</code>.</p>
<p>הרבה צוותים גם מגדירים שגיאות עסקיות צפויות כ-types ב-schema (<code>union PlaceOrderResult = Order | OutOfStock | PaymentDeclined</code>) ומשאירים את <code>errors[]</code> לכישלונות אמיתיים. כשכל ה-request נכשל, ה-spec של GraphQL-over-HTTP כן מאפשר 4xx/5xx, עם <code>application/graphql-response+json</code>. שגיאות parse או validation מחזירות 400.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תכניס הודעות exception גולמיות או stack traces ל-<code>errors[].message</code>. החלף שגיאות לא צפויות ב-"Internal error" יחד עם request id, וכתוב את הפרטים ללוג בצד השרת.</blockquote>
<p>כל זה היה שרת אחד וצוות אחד. ומה אם עשרה צוותים רוצים להוסיף לאותו graph?</p>`
      }
    },
    {
      h: { en: "Many teams, one graph", he: "הרבה צוותים, graph אחד" },
      body: {
        en: `<p><strong>Federation</strong> splits the graph between teams. Each service owns a <em>subgraph</em>, a composition step joins them into the <em>supergraph</em> schema, and a router (Apollo Router, written in Rust, or open alternatives like Cosmo Router and Hive Gateway) plans each query and sends the parts to the right subgraphs. Here the orders team refers to a customer without knowing anything about it but its id:</p>
<pre># orders subgraph                         # customers subgraph
type Order @key(fields: "id") {           type Customer @key(fields: "id") {
  id: ID!                                   id: ID!
  customer: Customer!                       name: String!
}                                         }
type Customer @key(fields: "id") {        # the router calls
  id: ID!            # stub: reference    #   _entities(representations: [{__typename:"Customer", id:"7"}])
}                                         # to resolve the rest</pre>
<p>The <code>@key</code> is what joins them. The router takes the id from the orders subgraph and asks the customers subgraph for the rest. Before a change goes out, two commands check it:</p>
<pre>rover supergraph compose --config supergraph.yaml &gt; supergraph.graphql
rover subgraph check my-graph@prod --name orders --schema orders.graphql   # breaking-change check vs real traffic</pre>
<p>The second one is the real value: it compares the change with operations that clients actually sent, so CI fails if a field you want to remove was used by any client in the last 7 days.</p>
<p>With many teams, <strong>authorization</strong> needs care. Authenticate once at the gateway (JWT → context), but authorize <em>in the graph</em>, because the same <code>Customer.email</code> can be reached from <code>order.customer</code>, from <code>search</code> and from <code>node(id:)</code>. Put the check on the field or type, with a directive like <code>@auth(requires: SUPPORT)</code> or <code>@requiresScopes</code> (Federation 2.5+). Better still, put it in the data layer that all resolvers call, and then every path is covered.</p>
<p><strong>Observability</strong> needs a change as well. One p99 for <code>POST /graphql</code> mixes a 5 ms <code>viewer</code> query with a 3 s report, so it says nothing. Require clients to name their operations, reject anonymous ones, and label the metrics by <strong>operation name</strong>. Record timings per resolver with Apollo usage reporting or OpenTelemetry, but only for resolvers above a threshold, since a span for every scalar field adds massive overhead. And track <code>errors[]</code> by code and path.</p>
<blockquote>💡 Real world: the most useful single dashboard for a GraphQL gateway is "top operations by total time (count × p50)". It tells you which query to optimize first, and you can't build it from HTTP metrics.</blockquote>
<p>That's a lot of machinery. When is it too much?</p>`,
        he: `<p><strong>Federation</strong> מחלק את ה-graph בין צוותים. כל service מחזיק <em>subgraph</em>, שלב composition מחבר אותם ל-schema של ה-<em>supergraph</em>, ו-router (Apollo Router שכתוב ב-Rust, או חלופות פתוחות כמו Cosmo Router ו-Hive Gateway) מתכנן כל query ושולח את החלקים ל-subgraph-ים הנכונים. כאן צוות ההזמנות מתייחס ללקוח בלי לדעת עליו כלום חוץ מה-id שלו:</p>
<pre># orders subgraph                         # customers subgraph
type Order @key(fields: "id") {           type Customer @key(fields: "id") {
  id: ID!                                   id: ID!
  customer: Customer!                       name: String!
}                                         }
type Customer @key(fields: "id") {        # the router calls
  id: ID!            # stub: reference    #   _entities(representations: [{__typename:"Customer", id:"7"}])
}                                         # to resolve the rest</pre>
<p>מה שמחבר ביניהם הוא ה-<code>@key</code>. ה-router לוקח את ה-id מה-subgraph של ההזמנות ומבקש את השאר מה-subgraph של הלקוחות. לפני ששינוי יוצא, שתי פקודות בודקות אותו:</p>
<pre>rover supergraph compose --config supergraph.yaml &gt; supergraph.graphql
rover subgraph check my-graph@prod --name orders --schema orders.graphql   # breaking-change check vs real traffic</pre>
<p>הערך האמיתי הוא בשנייה: היא משווה את השינוי ל-operations שלקוחות באמת שלחו, ולכן ה-CI נכשל אם שדה שאתה רוצה להסיר היה בשימוש אצל לקוח כלשהו ב-7 הימים האחרונים.</p>
<p>עם הרבה צוותים, ה-<strong>authorization</strong> דורש תשומת לב. עשה authentication פעם אחת ב-gateway (ה-JWT נכנס ל-context), אבל authorization עשה <em>בתוך ה-graph</em>, כי לאותו <code>Customer.email</code> אפשר להגיע מ-<code>order.customer</code>, מ-<code>search</code> ומ-<code>node(id:)</code>. שים את הבדיקה על השדה או על ה-type, עם directive כמו <code>@auth(requires: SUPPORT)</code> או <code>@requiresScopes</code> (מ-Federation 2.5). עדיף אפילו יותר לשים אותה בשכבת ה-data שכל ה-resolver-ים קוראים לה, ואז כל מסלול מכוסה.</p>
<p>גם ה-<strong>observability</strong> צריך להשתנות. p99 אחד של <code>POST /graphql</code> מערבב query של <code>viewer</code> ב-5 ms עם דוח של 3 שניות, ולכן הוא לא אומר כלום. דרוש מהלקוחות לתת שם ל-operations, דחה אנונימיים, וסמן את ה-metrics לפי <strong>operation name</strong>. מדוד זמנים לכל resolver עם Apollo usage reporting או עם OpenTelemetry, אבל רק ל-resolver-ים מעל סף מסוים, כי span לכל שדה scalar מוסיף overhead עצום. וספור את <code>errors[]</code> לפי code ולפי path.</p>
<blockquote>💡 מהשטח: ה-dashboard הבודד הכי שימושי ל-gateway של GraphQL הוא "ה-operations המובילים לפי זמן כולל (count × p50)". הוא אומר לך איזה query לייעל קודם, ואי אפשר לבנות אותו מ-metrics של HTTP.</blockquote>
<p>זה הרבה מנגנונים. מתי זה יותר מדי?</p>`
      }
    },
    {
      h: { en: "When not to use GraphQL", he: "מתי לא להשתמש ב-GraphQL" },
      body: {
        en: `<p>GraphQL earns its cost when you have <strong>many clients</strong> (web, iOS, Android, partners) with different data needs over <strong>many backend services</strong>, and a team that will own the gateway as a product. In these cases something simpler wins:</p>
<ul><li><strong>Service-to-service calls:</strong> you control both sides, and gRPC gives you deadlines, streaming, binary encoding and simpler operations.</li>
<li><strong>Public, read-mostly APIs</strong> (catalogs, content): REST + CDN + ETag is simpler and caches for free.</li>
<li><strong>One client with a handful of screens:</strong> a small BFF with REST endpoints shaped for those screens costs less than a schema, a gateway, cost analysis and persisted-query tooling.</li>
<li><strong>Files and big binary payloads:</strong> use pre-signed URLs. Multipart uploads over GraphQL bring CSRF problems and complexity.</li>
<li><strong>Bulk exports and analytics:</strong> a 2 M-row export doesn't belong in a JSON response tree. Return a job id and a file.</li></ul>
<p>Back to our bad week. The 100% CPU was N+1, and DataLoader fixes it. The clean load balancer hid errors inside 200 answers, and counting <code>errors[]</code> by code shows them. And if the mobile app is the only client, it's fair to ask whether one well-shaped REST endpoint would have been enough.</p>
<p>The thing to remember is that GraphQL moves the hard decisions from the client to your server, so plan the server for them. Next, <a href="#/lesson/pr-api-design">the API design lesson</a> compares the styles in more depth, and <a href="#/lesson/pr-rate-limiters">the rate limiters lesson</a> shows how to build the limits.</p>`,
        he: `<p>GraphQL מצדיק את המחיר שלו כשיש לך <strong>הרבה לקוחות</strong> (web, iOS, Android, שותפים) עם צרכי data שונים מעל <strong>הרבה services</strong> בבקאנד, וצוות שיחזיק את ה-gateway כמוצר. במקרים האלה משהו פשוט יותר מנצח:</p>
<ul><li><strong>קריאות service-to-service:</strong> אתה שולט בשני הצדדים, ו-gRPC נותן לך deadlines, streaming, קידוד בינארי ותפעול פשוט יותר.</li>
<li><strong>API ציבורי שרובו קריאות</strong> (קטלוגים, תוכן): REST עם CDN ו-ETag פשוט יותר ומקבל caching בחינם.</li>
<li><strong>לקוח אחד עם כמה מסכים:</strong> BFF קטן עם endpoints של REST שתפורים למסכים האלה עולה פחות מ-schema, gateway, ניתוח עלות וכלים ל-persisted queries.</li>
<li><strong>קבצים ו-payloads בינאריים גדולים:</strong> השתמש ב-pre-signed URLs. העלאות multipart דרך GraphQL מביאות בעיות CSRF ומורכבות.</li>
<li><strong>exports גדולים ואנליטיקה:</strong> export של 2 מיליון שורות לא שייך לעץ תשובה של JSON. החזר job id וקובץ.</li></ul>
<p>בחזרה לשבוע הרע שלנו. ה-100% CPU היה N+1, ו-DataLoader פותר אותו. ה-load balancer הנקי הסתיר שגיאות בתוך תשובות 200, וספירה של <code>errors[]</code> לפי code מראה אותן. ואם אפליקציית המובייל היא הלקוח היחיד, הוגן לשאול אם endpoint אחד של REST, תפור טוב, היה מספיק.</p>
<p>מה שצריך לזכור הוא ש-GraphQL מעביר את ההחלטות הקשות מהלקוח לשרת שלך, ולכן תכנן את השרת בשבילן. מכאן, <a href="#/lesson/pr-api-design">השיעור על עיצוב API</a> משווה בין הסגנונות לעומק, ו<a href="#/lesson/pr-rate-limiters">השיעור על rate limiters</a> מראה איך בונים את המגבלות.</p>`
      }
    }
  ],
  diagram: `web / iOS / Android
        │  POST /graphql  (or GET + persisted query hash → CDN)
        ▼
  ┌──────────────── Router / gateway ─────────────────┐
  │ parse → validate → depth/cost check → query plan  │
  │ authN (JWT) · operation-name metrics · timeouts   │
  └─────┬───────────────────┬──────────────────┬──────┘
        ▼                   ▼                  ▼
  orders subgraph     customers subgraph   catalog subgraph
  resolvers +         resolvers +          resolvers +
  DataLoader          DataLoader           DataLoader
        ▼                   ▼                  ▼
     Postgres            gRPC svc           Redis / ES`,
  handsOn: [
    { cmd: `curl -s https://api.example.com/graphql -H 'content-type: application/json' -d '{"query":"query OrderPage($id: ID!){ order(id:$id){ id status } }","variables":{"id":"42"},"operationName":"OrderPage"}'`,
      what: { en: "A raw GraphQL call: one POST with query, variables and an operation name. Look at the 200 + data/errors shape.", he: "קריאת GraphQL גולמית: POST אחד עם query, variables ו-operation name. תסתכל על הצורה של 200 עם data ו-errors." } },
    { cmd: `curl -s -X POST https://api.example.com/graphql -H 'content-type: application/json' -d '{"query":"{ __schema { types { name } } }"}' | jq '.data.__schema.types | length'`,
      what: { en: "Check whether introspection is open in production. For a private API it should be disabled.", he: "תבדוק אם introspection פתוח בפרודקשן. ל-API פרטי הוא צריך להיות כבוי." } },
    { cmd: `curl -sG https://api.example.com/graphql --data-urlencode 'extensions={"persistedQuery":{"version":1,"sha256Hash":"<sha256 of query>"}}' --data-urlencode 'variables={"id":"42"}' -D - -o /dev/null | grep -i -E 'cache-control|age|x-cache'`,
      what: { en: "A persisted query over GET: check the Cache-Control the server returns and whether the CDN reports a HIT.", he: "Persisted query דרך GET: תבדוק איזה Cache-Control השרת מחזיר והאם ה-CDN מדווח HIT." } },
    { cmd: "rover subgraph check my-graph@prod --name orders --schema ./orders.graphql",
      what: { en: "Federation schema check: composition errors plus breaking changes against real client operations.", he: "Schema check ב-Federation: שגיאות composition ו-breaking changes מול operations אמיתיים של לקוחות." } }
  ],
  mnemonic: {
    en: "\"LCD-FAO\": Loaders per request, Cost limits, Don't trust POST caching (persist + GET), Federate by team, Authorize per field, Observe per operation.",
    he: "\"LCD-FAO\": Loaders לכל request, Cost limits, Don't trust POST caching (persist + GET), Federate לפי צוות, Authorize לכל שדה, Observe לפי operation."
  },
  pitfalls: [
    { en: "A global (shared) DataLoader instance: it caches across requests and leaks one user's data to another. Create loaders in the per-request context.", he: "מופע DataLoader גלובלי ומשותף: הוא שומר cache בין requests ומדליף data של משתמש אחד לאחר. תיצור loader-ים ב-context של כל request." },
    { en: "Only a depth limit: a depth-3 query with first: 1000 on each list is still a billion objects. You need cost analysis that multiplies by list sizes.", he: "רק depth limit: query בעומק 3 עם first: 1000 על כל רשימה זה עדיין מיליארד אובייקטים. צריך ניתוח עלות שמכפיל בגודל הרשימות." },
    { en: "Alerting on HTTP 5xx: GraphQL failures come back as 200 with errors[]. Alert on errors by extensions.code and operation name.", he: "התראות על HTTP 5xx: כישלונות של GraphQL חוזרים כ-200 עם errors[]. תתריע על שגיאות לפי extensions.code ו-operation name." },
    { en: "Authorizing only in the resolver of the top-level query: the same sensitive field is reachable through other paths (node(id:), search, nested objects).", he: "Authorization רק ב-resolver של ה-query העליון: לאותו שדה רגיש אפשר להגיע דרך מסלולים אחרים (node(id:), search, אובייקטים מקוננים)." }
  ],
  interview: [
    { q: { en: "How do you stop a malicious client from sending an expensive GraphQL query?", he: "איך אתה מונע מלקוח זדוני לשלוח query יקר ב-GraphQL?" },
      a: { en: "Layers: persisted-query allowlist for first-party clients (arbitrary queries rejected), static cost analysis multiplying list sizes with a per-request budget and per-client cost-based rate limit, depth/alias/token limits, mandatory pagination with max page size, request timeouts and DB statement timeouts, and per-operation monitoring to spot new expensive shapes.", he: "שכבות: allowlist של persisted queries ללקוחות שלך (queries שרירותיים נדחים), ניתוח עלות סטטי שמכפיל בגודל רשימות עם תקציב לכל request ו-rate limit לפי עלות לכל לקוח, מגבלות על עומק, aliases ו-tokens, pagination חובה עם גודל עמוד מקסימלי, timeouts ל-request ו-statement timeout ב-DB, ומוניטורינג לפי operation כדי לזהות צורות יקרות חדשות." } },
    { q: { en: "Why is caching harder in GraphQL than REST, and how do you get CDN caching anyway?", he: "למה caching קשה יותר ב-GraphQL מאשר ב-REST, ואיך בכל זאת מקבלים caching ב-CDN?" },
      a: { en: "Queries go as POST to one URL, so URL-keyed HTTP caches can't help, and a response mixes fields with different freshness. Fix: persisted queries sent as GET (short stable URL = hash + variables), with the server computing Cache-Control as the minimum maxAge across fields and marking responses private if any field is user-specific. On the client, a normalized cache keyed by __typename:id.", he: "ה-queries נשלחים כ-POST ל-URL אחד, אז caches שממפתחים לפי URL לא עוזרים, ותשובה מערבבת שדות עם רעננות שונה. הפתרון: persisted queries שנשלחים כ-GET (URL קצר ויציב = hash ועוד variables), כשהשרת מחשב Cache-Control כ-maxAge המינימלי מכל השדות ומסמן private אם שדה כלשהו ספציפי למשתמש. בצד הלקוח: cache מנורמל לפי __typename:id." } }
  ],
  quiz: [
    { q: { en: "A query for 100 posts with their authors issues 101 SQL queries. What is the standard GraphQL fix?", he: "Query של 100 פוסטים עם הכותבים שלהם מריץ 101 שאילתות SQL. מה הפתרון הסטנדרטי ב-GraphQL?" },
      options: [
        { en: "Add an index on authors.id", he: "להוסיף index על authors.id" },
        { en: "A per-request DataLoader that batches author ids into one WHERE id = ANY(...) query", he: "DataLoader לכל request שמאגד את ה-ids של הכותבים ל-query אחד עם WHERE id = ANY(...)" },
        { en: "A depth limit of 2", he: "Depth limit של 2" },
        { en: "Switch the endpoint to GET", he: "להעביר את ה-endpoint ל-GET" }
      ], answer: 1,
      explain: { en: "The cost is 100 round trips, not a missing index. DataLoader collects all load() calls in the same tick and issues one batch, turning 101 queries into 2.", he: "המחיר הוא 100 הלוך-חזור, לא index חסר. DataLoader אוסף את כל קריאות ה-load() באותו tick ושולח batch אחד, כך ש-101 queries הופכים ל-2." } },
    { q: { en: "Your GraphQL gateway shows 0.01% HTTP 5xx, but users report broken screens. Most likely why?", he: "ה-gateway של GraphQL מראה 0.01% של HTTP 5xx, אבל משתמשים מדווחים על מסכים שבורים. מה הסיבה הסבירה?" },
      options: [
        { en: "The CDN is hiding errors", he: "ה-CDN מסתיר שגיאות" },
        { en: "Partial failures return HTTP 200 with an errors[] array, which the 5xx metric never sees", he: "כישלונות חלקיים חוזרים כ-HTTP 200 עם מערך errors[], שה-metric של 5xx לא רואה בכלל" },
        { en: "DataLoader is swallowing exceptions", he: "ה-DataLoader בולע exceptions" },
        { en: "Introspection is disabled", he: "Introspection כבוי" }
      ], answer: 1,
      explain: { en: "GraphQL's error model returns 200 with data plus errors[]. Health must be measured by counting errors by code/path/operation, not by HTTP status.", he: "מודל השגיאות של GraphQL מחזיר 200 עם data ועוד errors[]. צריך למדוד בריאות לפי ספירת שגיאות לפי code, path ו-operation, לא לפי HTTP status." } },
    { q: { en: "Which control actually prevents arbitrary queries from your own mobile app's API?", he: "איזה מנגנון באמת מונע queries שרירותיים מה-API של אפליקציית המובייל שלך?" },
      options: [
        { en: "Automatic Persisted Queries (APQ)", he: "Automatic Persisted Queries (APQ)" },
        { en: "Disabling introspection", he: "לכבות introspection" },
        { en: "A persisted-query allowlist registered at build time, rejecting unknown hashes", he: "Allowlist של persisted queries שנרשם בזמן build ודוחה hash-ים לא מוכרים" },
        { en: "A normalized client cache", he: "Cache מנורמל בצד הלקוח" }
      ], answer: 2,
      explain: { en: "APQ registers any query on first use, so it's a caching optimization. Disabling introspection only hides the schema. Only a build-time allowlist rejects queries the app never shipped.", he: "APQ רושם כל query בשימוש הראשון, אז זו אופטימיזציה של caching. כיבוי introspection רק מסתיר את ה-schema. רק allowlist מזמן ה-build דוחה queries שהאפליקציה מעולם לא שלחה." } },
    { q: { en: "In Apollo Federation, how does the router fetch Customer.name for an Order owned by another subgraph?", he: "ב-Apollo Federation, איך ה-router מביא את Customer.name עבור Order שנמצא ב-subgraph אחר?" },
      options: [
        { en: "The orders subgraph calls the customers database directly", he: "ה-subgraph של orders קורא ישירות ל-DB של customers" },
        { en: "It calls the customers subgraph's _entities field with representations keyed by @key (e.g. id)", he: "הוא קורא לשדה _entities של ה-subgraph של customers עם representations לפי ה-@key (למשל id)" },
        { en: "It merges both databases into the supergraph", he: "הוא ממזג את שני ה-DB-ים לתוך ה-supergraph" },
        { en: "Clients must send two separate queries", he: "הלקוחות חייבים לשלוח שני queries נפרדים" }
      ], answer: 1,
      explain: { en: "Entities declare @key fields. The query plan fetches orders first, then sends batched representations {__typename, id} to the owning subgraph's _entities resolver.", he: "ישויות מצהירות על שדות @key. ה-query plan מביא קודם את ה-orders, ואז שולח representations מאוגדים {__typename, id} ל-resolver של _entities ב-subgraph שמחזיק אותן." } }
  ],
  related: ["pr-api-design", "pr-integration-styles", "net-grpc-production", "arch-api-gateway", "net-proxies-cdn", "pr-rate-limiters"]
});

// ---------------------------------------------------------------------------
// 2. WebAssembly & Edge Compute
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "arch-wasm-edge",
  track: "architecture",
  order: 61,
  icon: "⚡",
  level: 3,
  minutes: 14,
  title: { en: "WebAssembly & Edge Compute", he: "WebAssembly ו-Edge Compute" },
  tldr: {
    en: "Wasm is portable, sandboxed bytecode that starts in microseconds; V8 isolates and Wasm runtimes let you run code in 300+ edge locations with near-zero cold starts — in exchange for tight CPU, memory and API limits.",
    he: "Wasm הוא bytecode נייד ומבודד שעולה במיקרו-שניות; V8 isolates ו-runtimes של Wasm מאפשרים להריץ קוד ב-300 ומעלה מיקומי edge כמעט בלי cold start — בתמורה למגבלות הדוקות של CPU, זיכרון ו-API."
  },
  intro: {
    en: `<p>A customer in Sydney opens your site, and your servers are in Frankfurt. Every request crosses the world only to learn that the login token has expired. In the same week, the product team asks for something else: big customers want to run their own pricing rules inside your service, and nobody wants a stranger's code on the servers.</p>
<p>Both requests need the same thing, a way to run a small piece of code that starts at once and can't touch anything around it. That's what WebAssembly and V8 isolates give. By the end of this lesson you'll know how they stay isolated, what each edge platform allows, and which code belongs there and which doesn't.</p>`,
    he: `<p>לקוח בסידני פותח את האתר שלך, והשרתים שלך בפרנקפורט. כל request חוצה את העולם רק כדי לגלות שה-token של ה-login פג. באותו שבוע צוות המוצר מבקש משהו אחר: לקוחות גדולים רוצים להריץ חוקי תמחור משלהם בתוך ה-service שלך, ואף אחד לא רוצה קוד של זרים על השרתים.</p>
<p>שתי הבקשות צריכות אותו דבר, דרך להריץ חתיכת קוד קטנה שעולה מיד ולא יכולה לגעת בשום דבר מסביבה. זה מה ש-WebAssembly ו-V8 isolates נותנים. בסוף השיעור תדע איך הם נשארים מבודדים, מה כל פלטפורמת edge מאפשרת, ואיזה קוד מתאים לשם ואיזה לא.</p>`
  },
  analogy: {
    en: "A container is a furnished apartment: its own kitchen, its own plumbing, takes a while to move into. A V8 isolate or Wasm instance is a hotel room in a building that's already running — the elevator, electricity and security desk are shared, you get a key card in milliseconds, but you can't bring your own stove or knock down walls. Edge platforms are hotel chains with a branch on every street corner.",
    he: "Container זו דירה מרוהטת: מטבח משלה, צנרת משלה, ולוקח זמן להיכנס אליה. V8 isolate או instance של Wasm זה חדר במלון שכבר פועל — המעלית, החשמל והקבלה משותפים, אתה מקבל כרטיס מגנטי תוך מילישניות, אבל אסור להביא כיריים משלך או להפיל קירות. פלטפורמות edge הן רשתות מלונות עם סניף בכל פינת רחוב."
  },
  sections: [
    {
      h: { en: "Code that can't touch anything", he: "קוד שלא יכול לגעת בכלום" },
      body: {
        en: `<p><strong>WebAssembly</strong> (Wasm) is a compact binary format for a virtual machine. You compile Rust, C/C++, Go (TinyGo or Go 1.21+ with <code>GOOS=wasip1</code>), Zig or C# into a <code>.wasm</code> module. A runtime (V8, Wasmtime, WasmEdge, Wasmer) then checks the module and compiles it to native code.</p>
<p>What makes it interesting for infrastructure is what the module can't do. It has no syscalls at all. It can only call functions that the host explicitly gives it, so there are no files, no sockets and not even a clock unless you grant them. This is called capability-based security. Its memory is one array of bytes with checked bounds (<strong>linear memory</strong>), and it can't read the memory of the host or of another instance. And because its control flow is structured, the runtime verifies the whole module before it runs a single instruction.</p>
<p>A module with no capabilities at all isn't useful, so there is a standard set of interfaces for Wasm outside the browser, called <strong>WASI</strong>. Preview 1 (<code>wasip1</code>) looked like POSIX: files, clocks, random. <strong>WASI 0.2</strong> (January 2024) moved to the <strong>component model</strong>, where modules describe themselves with typed interfaces in a language called <strong>WIT</strong>. A Rust component and a Python component can then call each other with strings, records and lists, without sharing memory. <strong>WASI 0.3</strong> (June 2026) added native async.</p>
<p>This is how a plugin that verifies tokens would look. Count what it's allowed to import:</p>
<pre>// world.wit — the contract a component exports/imports
package acme:auth@1.0.0;

interface verifier {
  record claims { sub: string, scopes: list&lt;string&gt;, exp: u64 }
  verify: func(token: string) -&gt; result&lt;claims, string&gt;;
}

world auth-plugin {
  import wasi:clocks/wall-clock@0.2.0;   // the only capability granted
  export verifier;
}</pre>
<p>One thing, the clock, because it needs to know whether a token has expired. It can't open a file or call home, and you can see that by reading three lines.</p>
<blockquote>💡 Real world: Solomon Hykes (Docker co-founder) tweeted in 2019 that if Wasm+WASI had existed in 2008, they wouldn't have needed to create Docker. It isn't a container replacement yet, but for small, untrusted, fast-starting code it's the better sandbox.</blockquote>
<p>That's the format. What do you run it with on a server?</p>`,
        he: `<p>המונח <strong>WebAssembly</strong> (בקיצור Wasm) מתאר פורמט בינארי קומפקטי למכונה וירטואלית. מקמפלים Rust, C/C++, Go (TinyGo או Go 1.21 ומעלה עם <code>GOOS=wasip1</code>), Zig או C# למודול <code>.wasm</code>. אחר כך runtime (V8, Wasmtime, WasmEdge, Wasmer) בודק את המודול ומקמפל אותו לקוד native.</p>
<p>מה שמעניין מבחינת תשתיות הוא מה שהמודול לא יכול לעשות. אין לו syscalls בכלל. הוא יכול לקרוא רק לפונקציות שה-host נותן לו במפורש, כלומר אין קבצים, אין sockets ואין אפילו שעון, אלא אם נתת לו. לזה קוראים אבטחה מבוססת capabilities. הזיכרון שלו הוא מערך בתים אחד עם בדיקת גבולות (<strong>linear memory</strong>), והוא לא יכול לקרוא את הזיכרון של ה-host או של instance אחר. ומכיוון שה-control flow שלו מובנה, ה-runtime מאמת את כל המודול לפני שהוא מריץ הוראה אחת.</p>
<p>מודול בלי שום capability לא שימושי, ולכן יש סט סטנדרטי של ממשקים ל-Wasm מחוץ לדפדפן, בשם <strong>WASI</strong>. הגרסה Preview 1 (<code>wasip1</code>) הייתה דומה ל-POSIX: קבצים, שעונים, random. <strong>WASI 0.2</strong> (ינואר 2024) עברה ל-<strong>component model</strong>, שבו מודולים מתארים את עצמם בממשקים עם טיפוסים, בשפה בשם <strong>WIT</strong>. ככה component ב-Rust ו-component ב-Python יכולים לקרוא אחד לשני עם strings, records ו-lists, בלי לשתף זיכרון. <strong>WASI 0.3</strong> (יוני 2026) הוסיפה async מובנה.</p>
<p>ככה ייראה plugin שמאמת tokens. ספור מה מותר לו לייבא:</p>
<pre>// world.wit — the contract a component exports/imports
package acme:auth@1.0.0;

interface verifier {
  record claims { sub: string, scopes: list&lt;string&gt;, exp: u64 }
  verify: func(token: string) -&gt; result&lt;claims, string&gt;;
}

world auth-plugin {
  import wasi:clocks/wall-clock@0.2.0;   // the only capability granted
  export verifier;
}</pre>
<p>דבר אחד, השעון, כי הוא צריך לדעת אם ה-token פג. הוא לא יכול לפתוח קובץ או לשלוח משהו החוצה, ואת זה רואים בקריאה של שלוש שורות.</p>
<blockquote>💡 מהשטח: Solomon Hykes (ממייסדי Docker) צייץ ב-2019 שאם Wasm ו-WASI היו קיימים ב-2008, לא היו צריכים להמציא את Docker. זה עדיין לא תחליף ל-containers, אבל לקוד קטן, לא אמין ושעולה מהר, זה ה-sandbox הטוב יותר.</blockquote>
<p>זה הפורמט. עם מה מריצים אותו על שרת?</p>`
      }
    },
    {
      h: { en: "Running Wasm on a server", he: "להריץ Wasm על שרת" },
      body: {
        en: `<p><strong>Wasmtime</strong> (Bytecode Alliance) is the reference runtime, and it sits inside Fastly, Spin and many plugin hosts. Creating an instance of a module that's already compiled takes on the order of <strong>microseconds</strong>. That allows a design that containers can't afford: a fresh, isolated instance <em>for every request</em>, thrown away at the end. There's no warm pool, and no state leaks from one request to the next.</p>
<p>You rarely use the runtime directly. <strong>Spin</strong> (started at Fermyon, now a CNCF sandbox project) is a framework for small HTTP and event-driven services on top of it. In the manifest, look for <code>allowed_outbound_hosts</code>:</p>
<pre>$ spin new -t http-rust hello &amp;&amp; cd hello
$ spin build          # cargo build --target wasm32-wasip2 → ~2 MB .wasm
$ spin up             # Serving http://127.0.0.1:3000

# spin.toml
spin_manifest_version = 2
[application]
name = "hello"
[[trigger.http]]
route = "/api/..."
component = "hello"
[component.hello]
source = "target/wasm32-wasip2/release/hello.wasm"
allowed_outbound_hosts = ["https://api.stripe.com"]   # capability: nothing else is reachable
key_value_stores = ["default"]</pre>
<p>The build is one ~2 MB file, and the service may talk to exactly one host. In a container you would need a network policy for that.</p>
<p><strong>wasmCloud</strong> (CNCF incubating) starts from a different question: how to swap the infrastructure under the code. Components declare <em>what</em> they need through WIT interfaces (a key-value store, HTTP, messaging), and the host decides <em>how</em>, for example Redis or NATS KV. In version 2 this is done by host plugins inside the host process, and a Kubernetes operator schedules the workloads.</p>
<p>So should you move your containers? This comparison is a sober answer, especially its last row:</p>
<table><tr><th></th><th>Linux container</th><th>Wasm component</th></tr>
<tr><td>Artifact size</td><td>20-500 MB image</td><td>0.5-10 MB</td></tr>
<tr><td>Cold start</td><td>~100 ms to seconds</td><td>~µs to low ms</td></tr>
<tr><td>Isolation</td><td>kernel namespaces/cgroups (shared kernel)</td><td>language VM sandbox + capabilities</td></tr>
<tr><td>Portability</td><td>per CPU arch (amd64/arm64 images)</td><td>one binary for any arch</td></tr>
<tr><td>Ecosystem</td><td>everything runs</td><td>no threads in most runtimes yet, limited libraries, no fork/exec</td></tr></table>
<p>Wasm wins on size, start time and isolation. Containers win on the thing you need most days, which is that everything runs in them.</p>
<p>Your own server is still in Frankfurt, though. Who will run the code near Sydney?</p>`,
        he: `<p>ה-runtime המרכזי הוא <strong>Wasmtime</strong> (Bytecode Alliance), והוא יושב בתוך Fastly, Spin והרבה plugin hosts. יצירת instance ממודול שכבר קומפל לוקחת סדר גודל של <strong>מיקרו-שניות</strong>. זה מאפשר תכנון ש-containers לא יכולים להרשות לעצמם: instance טרי ומבודד <em>לכל request</em>, שנזרק בסוף. אין warm pool, ושום state לא דולף מ-request אחד לבא אחריו.</p>
<p>כמעט אף פעם לא משתמשים ב-runtime ישירות. <strong>Spin</strong> (התחיל ב-Fermyon, והיום פרויקט sandbox ב-CNCF) הוא framework שבנוי מעליו, ל-services קטנים מבוססי HTTP ו-events. חפש ב-manifest את <code>allowed_outbound_hosts</code>:</p>
<pre>$ spin new -t http-rust hello &amp;&amp; cd hello
$ spin build          # cargo build --target wasm32-wasip2 → ~2 MB .wasm
$ spin up             # Serving http://127.0.0.1:3000

# spin.toml
spin_manifest_version = 2
[application]
name = "hello"
[[trigger.http]]
route = "/api/..."
component = "hello"
[component.hello]
source = "target/wasm32-wasip2/release/hello.wasm"
allowed_outbound_hosts = ["https://api.stripe.com"]   # capability: nothing else is reachable
key_value_stores = ["default"]</pre>
<p>תוצאת ה-build היא קובץ אחד של ~2 MB, וה-service רשאי לדבר עם host אחד בדיוק. ב-container היית צריך בשביל זה network policy.</p>
<p>הפרויקט <strong>wasmCloud</strong> (CNCF incubating) מתחיל משאלה אחרת: איך להחליף את התשתית שמתחת לקוד. components מצהירים <em>מה</em> הם צריכים דרך ממשקי WIT (key-value store, HTTP, messaging), וה-host מחליט <em>איך</em>, למשל Redis או NATS KV. בגרסה 2 עושים את זה host plugins בתוך ה-process של ה-host, ו-operator של Kubernetes מתזמן את ה-workloads.</p>
<p>אז להעביר את ה-containers שלך? ההשוואה הזו היא תשובה מפוכחת, בעיקר השורה האחרונה:</p>
<table><tr><th></th><th>Linux container</th><th>Wasm component</th></tr>
<tr><td>גודל artifact</td><td>image של 20-500 MB</td><td>0.5-10 MB</td></tr>
<tr><td>Cold start</td><td>~100 ms עד שניות</td><td>מיקרו-שניות עד מילישניות בודדות</td></tr>
<tr><td>בידוד</td><td>namespaces ו-cgroups של ה-kernel (kernel משותף)</td><td>sandbox של VM ועוד capabilities</td></tr>
<tr><td>ניידות</td><td>לכל ארכיטקטורת CPU (images של amd64/arm64)</td><td>בינארי אחד לכל ארכיטקטורה</td></tr>
<tr><td>אקוסיסטם</td><td>הכל רץ</td><td>ברוב ה-runtimes עדיין אין threads, ספריות מוגבלות, אין fork/exec</td></tr></table>
<p>Wasm מנצח בגודל, בזמן העלייה ובבידוד. containers מנצחים במה שצריך ברוב הימים: הכול רץ בהם.</p>
<p>אבל השרת שלך עדיין בפרנקפורט. מי יריץ את הקוד ליד סידני?</p>`
      }
    },
    {
      h: { en: "Who runs your code near the user?", he: "מי מריץ את הקוד שלך ליד המשתמש?" },
      body: {
        en: `<p>Edge platforms do, in the same locations that serve a CDN (each one is called a PoP). Most of them use one of two techniques. One is Wasm, as we just saw. The other is <strong>V8 isolates</strong>: thousands of customers run inside one process, each with its own heap and globals, and they share the JavaScript engine. Creating an isolate takes ~5 ms and a few MB, much less than a container or microVM per function. Cloudflare even starts it during the TLS handshake, using the SNI, so the cold start is often hidden entirely.</p>
<p>The platforms differ in what they let you do. Read the last column before you choose:</p>
<table><tr><th>Platform</th><th>Runtime</th><th>Where it runs</th><th>Key limits (typical, check current docs)</th></tr>
<tr><td>Cloudflare Workers</td><td>V8 isolates (JS/TS, Wasm, Python)</td><td>every Cloudflare PoP (330+ cities)</td><td>128 MB memory/isolate; CPU time 10 ms (free) / 30 s default, up to 5 min (paid); wall time while waiting on I/O doesn't count as CPU</td></tr>
<tr><td>Fastly Compute</td><td>Wasm on Wasmtime</td><td>every Fastly PoP</td><td>fresh instance per request (~tens of µs startup); per-request CPU/memory/heap limits</td></tr>
<tr><td>CloudFront Functions</td><td>restricted JS runtime</td><td>all CloudFront edge locations (600+)</td><td>viewer request/response only; sub-millisecond execution budget; 2 MB memory; 10 KB code; at most one network call, to an origin of the same distribution</td></tr>
<tr><td>Lambda@Edge</td><td>Node.js / Python (Firecracker)</td><td>regional edge caches (~13)</td><td>up to 30 s; viewer triggers: 128 MB; origin triggers: up to 10 GB; real cold starts (100s of ms)</td></tr>
<tr><td>Vercel edge runtime</td><td>V8 isolates</td><td>region closest to the request</td><td>a subset of Web and Node.js APIs (fetch, Request/Response, crypto.subtle); Vercel now recommends its Node.js runtime instead</td></tr></table>
<p>The market moves: Deno Deploy, which used to belong in this table, will be sunset in April 2027. Keep your edge code small and close to the web standards, so that it's easy to move.</p>
<p>On AWS there's a simple rule. Header rewrites, redirects, cache-key normalization and simple JWT checks go to <strong>CloudFront Functions</strong>, at about 1/6 the price of Lambda@Edge. Anything that calls arbitrary services, needs the body, or needs more than a millisecond goes to <strong>Lambda@Edge</strong>.</p>
<blockquote>⚠️ Production tip: "edge" doesn't mean "near your data". A Worker in Frankfurt that makes 5 sequential queries to a database in us-east-1 pays 5 × ~90 ms RTT. Keep edge logic free of data (auth, routing, A/B), use data that is replicated to the edge (KV, read replicas, D1/Turso), or use a placement feature (Cloudflare Smart Placement) that runs the code near the backend.</blockquote>
<p>These limits also tell you which code fits. Let's put our token check there.</p>`,
        he: `<p>פלטפורמות edge, באותם מיקומים שמגישים את ה-CDN (כל מיקום כזה נקרא PoP). רובן משתמשות באחת משתי טכניקות. האחת היא Wasm, כמו שראינו. השנייה היא <strong>V8 isolates</strong>: אלפי לקוחות רצים בתוך process אחד, לכל אחד heap ו-globals משלו, והם חולקים את מנוע ה-JavaScript. יצירת isolate לוקחת ~5 ms וכמה MB, הרבה פחות מ-container או microVM לכל פונקציה. Cloudflare אפילו מתחילה אותו בזמן ה-TLS handshake, לפי ה-SNI, כך שה-cold start הרבה פעמים מוסתר לגמרי.</p>
<p>הפלטפורמות נבדלות במה שהן נותנות לך לעשות. קרא את העמודה האחרונה לפני שאתה בוחר:</p>
<table><tr><th>פלטפורמה</th><th>Runtime</th><th>איפה רץ</th><th>מגבלות עיקריות (טיפוסי, בדוק בתיעוד העדכני)</th></tr>
<tr><td>Cloudflare Workers</td><td>V8 isolates (JS/TS, Wasm, Python)</td><td>כל PoP של Cloudflare (330+ ערים)</td><td>128 MB זיכרון ל-isolate; CPU time של 10 ms (free) / 30 שניות כברירת מחדל ועד 5 דקות (בתשלום); זמן המתנה ל-I/O לא נספר כ-CPU</td></tr>
<tr><td>Fastly Compute</td><td>Wasm על Wasmtime</td><td>כל PoP של Fastly</td><td>instance טרי לכל request (עלייה של עשרות מיקרו-שניות); מגבלות CPU, זיכרון ו-heap לכל request</td></tr>
<tr><td>CloudFront Functions</td><td>runtime מוגבל של JS</td><td>כל ה-edge locations של CloudFront (600+)</td><td>רק viewer request/response; תקציב הרצה של פחות ממילישנייה; 2 MB זיכרון; 10 KB קוד; לכל היותר קריאת רשת אחת, ל-origin של אותו distribution</td></tr>
<tr><td>Lambda@Edge</td><td>Node.js / Python (Firecracker)</td><td>regional edge caches (~13)</td><td>עד 30 שניות; viewer triggers: 128 MB; origin triggers: עד 10 GB; cold starts אמיתיים (מאות ms)</td></tr>
<tr><td>Vercel edge runtime</td><td>V8 isolates</td><td>ה-region הקרוב ביותר לבקשה</td><td>חלק מה-APIs של ה-Web ושל Node.js (fetch, Request/Response, crypto.subtle); היום Vercel ממליצה על ה-runtime של Node.js במקומו</td></tr></table>
<p>השוק זז: Deno Deploy, שפעם היה שייך לטבלה הזו, נסגר באפריל 2027. שמור על קוד edge קטן וקרוב לסטנדרטים של ה-web, כדי שיהיה קל להעביר אותו.</p>
<p>ב-AWS יש כלל פשוט. שכתוב headers, redirects, נרמול של cache key ובדיקות JWT פשוטות הולכים ל-<strong>CloudFront Functions</strong>, בערך בשישית מהמחיר של Lambda@Edge. כל דבר שקורא לשירותים אחרים ברשת, צריך את ה-body או צריך יותר ממילישנייה הולך ל-<strong>Lambda@Edge</strong>.</p>
<blockquote>⚠️ טיפ לפרודקשן: המילה "edge" לא אומרת "קרוב ל-data שלך". Worker בפרנקפורט שעושה 5 queries סדרתיים ל-DB ב-us-east-1 משלם 5 × ~90 ms של RTT. השאר את הלוגיקה ב-edge בלי data (auth, routing, A/B), השתמש ב-data שמשוכפל ל-edge (KV, read replicas, D1/Turso), או בפיצ'ר של placement (Cloudflare Smart Placement) שמריץ את הקוד ליד ה-backend.</blockquote>
<p>המגבלות האלה גם אומרות לך איזה קוד מתאים. בוא נשים שם את בדיקת ה-token שלנו.</p>`
      }
    },
    {
      h: { en: "What fits at the edge, and what doesn't", he: "מה מתאים ל-edge, ומה לא" },
      body: {
        en: `<p>First, what you give up:</p>
<ul><li><strong>CPU time</strong> is metered in milliseconds. A 200 ms image resize or a big JSON transform can use the whole budget.</li>
<li><strong>Memory</strong> is ~128 MB per isolate, so a 1 GB ML model won't load.</li>
<li><strong>No listening ports or raw sockets.</strong> You handle a request in a <code>fetch</code> handler, and calls out are mostly HTTP <code>fetch</code>. Workers added a TCP <code>connect()</code> API, and Postgres drivers work through it or through a proxy like Hyperdrive. There's no UDP.</li>
<li><strong>No local disk and no lasting global state.</strong> A global variable lives as long as its isolate, which can be evicted at any time and isn't shared between PoPs. State goes to KV (eventually consistent, ~60 s propagation), to Durable Objects (single writer, strongly consistent) or to a DB at the origin.</li>
<li><strong>Node.js APIs are partial.</strong> Compatibility flags cover many packages but not all.</li></ul>
<p>What remains fits code that is small, stateless, sensitive to latency and runs on every request. Our token check is exactly that. This Worker does it, and also splits users for an A/B test. Follow what happens to a bad token:</p>
<pre>// Cloudflare Worker: JWT check + A/B bucketing before the cache/origin
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      const token = (req.headers.get("authorization") || "").replace("Bearer ", "");
      if (!(await verifyJwt(token, env.JWKS_URL))) return new Response("unauthorized", { status: 401 });
    }
    // sticky A/B: reuse cookie, else hash a random id into 0..99
    let bucket = getCookie(req, "ab");
    if (!bucket) bucket = (crypto.getRandomValues(new Uint8Array(1))[0] % 100) &lt; 10 ? "B" : "A";
    const originReq = new Request(req);
    originReq.headers.set("x-variant", bucket);          // origin / cache key varies on it
    const res = await fetch(originReq, { cf: { cacheKey: url.pathname + "|" + bucket } });
    const out = new Response(res.body, res);
    out.headers.append("set-cookie", "ab=" + bucket + "; Path=/; Max-Age=2592000; Secure; HttpOnly");
    return out;
  }
};</pre>
<p>A request with a bad token gets its 401 in the PoP in Sydney and never crosses the world. A good one gets a variant, A or B, which is added to the cache key, so the two versions don't mix in the cache. The cookie keeps each user in the same variant for 30 days.</p>
<p>The same pattern covers <strong>personalization</strong> of cached HTML by country (<code>request.cf.country</code>), language or login state. It also covers <strong>images</strong>, where the format (AVIF/WebP) is chosen by the <code>Accept</code> header and the result is cached, and redirects, rewrites, bot filtering and security headers (CSP, HSTS). Rejecting bad requests early also saves origin capacity, which makes it a layer against DDoS.</p>
<p>That solves the first request from our opening. The second one, code written by customers, takes us back to your own servers.</p>`,
        he: `<p>קודם כול, על מה מוותרים:</p>
<ul><li><strong>CPU time</strong> נמדד במילישניות. שינוי גודל של תמונה ב-200 ms או טרנספורמציה של JSON גדול יכולים לגמור את כל התקציב.</li>
<li><strong>זיכרון</strong> של ~128 MB ל-isolate, כך שמודל ML של 1 GB לא ייטען.</li>
<li><strong>אין ports שמאזינים ואין raw sockets.</strong> מטפלים ב-request בתוך handler של <code>fetch</code>, והיציאה החוצה היא בעיקר HTTP <code>fetch</code>. ב-Workers הוסיפו API של TCP בשם <code>connect()</code>, ודרייברים של Postgres עובדים דרכו או דרך proxy כמו Hyperdrive. אין UDP.</li>
<li><strong>אין דיסק מקומי ואין state גלובלי שנשאר.</strong> משתנה גלובלי חי כל עוד ה-isolate חי, וה-isolate יכול להיזרק בכל רגע ולא משותף בין PoP-ים. ה-state הולך ל-KV (eventually consistent, הפצה של ~60 שניות), ל-Durable Objects (writer יחיד, strongly consistent) או ל-DB ב-origin.</li>
<li><strong>ה-APIs של Node.js חלקיים.</strong> דגלי compatibility מכסים הרבה חבילות, אבל לא את כולן.</li></ul>
<p>מה שנשאר מתאים לקוד קטן, stateless, רגיש ל-latency, שרץ על כל request. בדיקת ה-token שלנו היא בדיוק כזו. ה-Worker הזה עושה אותה, וגם מחלק משתמשים לבדיקת A/B. עקוב אחרי מה שקורה ל-token לא תקין:</p>
<pre>// Cloudflare Worker: JWT check + A/B bucketing before the cache/origin
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      const token = (req.headers.get("authorization") || "").replace("Bearer ", "");
      if (!(await verifyJwt(token, env.JWKS_URL))) return new Response("unauthorized", { status: 401 });
    }
    // sticky A/B: reuse cookie, else hash a random id into 0..99
    let bucket = getCookie(req, "ab");
    if (!bucket) bucket = (crypto.getRandomValues(new Uint8Array(1))[0] % 100) &lt; 10 ? "B" : "A";
    const originReq = new Request(req);
    originReq.headers.set("x-variant", bucket);          // origin / cache key varies on it
    const res = await fetch(originReq, { cf: { cacheKey: url.pathname + "|" + bucket } });
    const out = new Response(res.body, res);
    out.headers.append("set-cookie", "ab=" + bucket + "; Path=/; Max-Age=2592000; Secure; HttpOnly");
    return out;
  }
};</pre>
<p>request עם token לא תקין מקבל את ה-401 שלו ב-PoP בסידני ולא חוצה את העולם. request תקין מקבל variant, A או B, שנוסף ל-cache key, וכך שתי הגרסאות לא מתערבבות ב-cache. ה-cookie משאיר כל משתמש באותו variant במשך 30 יום.</p>
<p>אותו דפוס מתאים גם ל-<strong>personalization</strong> של HTML מה-cache לפי מדינה (<code>request.cf.country</code>), שפה או מצב login. הוא מתאים גם ל<strong>תמונות</strong>, כשהפורמט (AVIF/WebP) נבחר לפי ה-header בשם <code>Accept</code> והתוצאה נשמרת ב-cache, ול-redirects, rewrites, סינון bots ו-headers של אבטחה (CSP, HSTS). דחייה מוקדמת של בקשות רעות גם חוסכת capacity ב-origin, ולכן היא שכבת הגנה מ-DDoS.</p>
<p>זה פותר את הבקשה הראשונה מהפתיחה. השנייה, קוד שלקוחות כותבים, מחזירה אותנו לשרתים שלך.</p>`
      }
    },
    {
      h: { en: "Wasm at home: Kubernetes, proxies and plugins", he: "Wasm בבית: Kubernetes, proxies ו-plugins" },
      body: {
        en: `<p>In <strong>Kubernetes</strong> a Wasm app can run as a normal Pod. The kubelet talks to containerd as always, and containerd hands the "container" (an OCI artifact that holds a <code>.wasm</code>) to a Wasm shim instead of runc. The shims, such as <code>containerd-shim-spin-v2</code> and <code>containerd-shim-wasmtime-v1</code>, are built with <code>runwasi</code>, a containerd project. You choose one with a <strong>RuntimeClass</strong>. Find the name that connects the two objects:</p>
<pre>apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata: { name: wasmtime-spin-v2 }
handler: spin                      # matches the containerd runtime name on the node
scheduling:
  nodeSelector: { kwasm.sh/kwasm-provisioned: "true" }
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: hello-spin }
spec:
  replicas: 3
  selector: { matchLabels: { app: hello-spin } }
  template:
    metadata: { labels: { app: hello-spin } }
    spec:
      runtimeClassName: wasmtime-spin-v2
      containers:
      - name: hello
        image: ghcr.io/acme/hello-spin:1.0.0     # OCI artifact with the .wasm
        command: ["/"]</pre>
<p>It's <code>wasmtime-spin-v2</code>. Everything else in the Deployment is ordinary, so your existing tooling keeps working. <strong>SpinKube</strong> (CNCF sandbox) packages all this: an operator with a <code>SpinApp</code> CRD, a runtime-class-manager that installs the shims on nodes, and the shim itself. Its selling point is density, with hundreds of Wasm apps per node and scale-to-zero that comes back almost at once.</p>
<p><strong>Proxies</strong> use Wasm for extensions. Envoy supports the <strong>proxy-wasm</strong> ABI: you write a filter in Rust, Go or C++, compile it to Wasm and load it at runtime without rebuilding Envoy. Istio exposes this as a <code>WasmPlugin</code> resource, for example for custom auth headers or request signing. A filter adds tens of µs per request and copies data across the sandbox boundary, which is fine for headers and expensive for large bodies.</p>
<p><strong>Plugin systems</strong> are the answer to our product team: running code from customers or third parties safely inside your product. Shopify Functions does it with merchants' discount logic, under a strict limit on the number of instructions. You'll find the same idea in Redpanda data transforms, in Zellij plugins and in Extism, a general plugin framework. The sandbox keeps the plugin away from your data, and metering its instructions (fuel) means that a buggy one can't hang or crash the host.</p>
<p>So the customer's pricing rules become a Wasm component with a WIT interface that exposes a price list and nothing more, and the token check moves to the edge. Remember the test for both: small, stateless, and with an exact list of what it may touch. Code that needs your database belongs next to the database. <a href="#/lesson/net-proxies-cdn">The proxies and CDN lesson</a> explains the network this runs on, and <a href="#/lesson/cloud-serverless">the serverless lesson</a> covers the larger functions that don't fit here.</p>`,
        he: `<p>ב-<strong>Kubernetes</strong> אפליקציית Wasm יכולה לרוץ כ-Pod רגיל. ה-kubelet מדבר עם containerd כמו תמיד, ו-containerd מעביר את ה-"container" (OCI artifact שמכיל <code>.wasm</code>) ל-shim של Wasm במקום ל-runc. ה-shims, כמו <code>containerd-shim-spin-v2</code> ו-<code>containerd-shim-wasmtime-v1</code>, בנויים עם <code>runwasi</code>, פרויקט של containerd. בוחרים באחד מהם עם <strong>RuntimeClass</strong>. מצא את השם שמחבר בין שני האובייקטים:</p>
<pre>apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata: { name: wasmtime-spin-v2 }
handler: spin                      # matches the containerd runtime name on the node
scheduling:
  nodeSelector: { kwasm.sh/kwasm-provisioned: "true" }
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: hello-spin }
spec:
  replicas: 3
  selector: { matchLabels: { app: hello-spin } }
  template:
    metadata: { labels: { app: hello-spin } }
    spec:
      runtimeClassName: wasmtime-spin-v2
      containers:
      - name: hello
        image: ghcr.io/acme/hello-spin:1.0.0     # OCI artifact with the .wasm
        command: ["/"]</pre>
<p>השם הוא <code>wasmtime-spin-v2</code>. כל השאר ב-Deployment רגיל, ולכן הכלים שכבר יש לך ממשיכים לעבוד. <strong>SpinKube</strong> (CNCF sandbox) אורז את כל זה: operator עם CRD בשם <code>SpinApp</code>, ה-runtime-class-manager שמתקין את ה-shims על ה-nodes, וה-shim עצמו. נקודת המכירה שלו היא צפיפות, עם מאות אפליקציות Wasm ל-node ו-scale-to-zero שחוזר כמעט מיד.</p>
<p>ב-<strong>proxies</strong> משתמשים ב-Wasm להרחבות. Envoy תומך ב-ABI בשם <strong>proxy-wasm</strong>: כותבים filter ב-Rust, Go או C++, מקמפלים אותו ל-Wasm וטוענים אותו בזמן ריצה, בלי לבנות מחדש את Envoy. Istio חושף את זה כמשאב <code>WasmPlugin</code>, למשל ל-headers מותאמים ל-auth או לחתימה על requests. filter כזה מוסיף עשרות מיקרו-שניות ל-request ומעתיק data דרך גבול ה-sandbox, וזה בסדר ל-headers ויקר ל-bodies גדולים.</p>
<p>התשובה לצוות המוצר שלנו היא <strong>מערכות plugins</strong>: להריץ בבטחה קוד של לקוחות או של צד שלישי בתוך המוצר שלך. Shopify Functions עושה את זה עם לוגיקת ההנחות של הסוחרים, תחת מגבלה קשיחה על מספר ההוראות. אותו רעיון נמצא גם ב-data transforms של Redpanda, ב-plugins של Zellij וב-Extism, framework כללי ל-plugins. ה-sandbox מרחיק את ה-plugin מה-data שלך, ומדידת ההוראות שלו (fuel) אומרת ש-plugin עם באג לא יכול לתקוע או להפיל את ה-host.</p>
<p>אז חוקי התמחור של הלקוח הופכים ל-component של Wasm, עם ממשק WIT שחושף מחירון ולא שום דבר נוסף, ובדיקת ה-token עוברת ל-edge. זכור את המבחן לשניהם: קטן, stateless, ועם רשימה מדויקת של מה שמותר לו לגעת בו. קוד שצריך את הדאטהבייס שלך שייך ליד הדאטהבייס. <a href="#/lesson/net-proxies-cdn">השיעור על proxies ו-CDN</a> מסביר את הרשת שכל זה רץ עליה, ו<a href="#/lesson/cloud-serverless">השיעור על serverless</a> מכסה את הפונקציות הגדולות יותר, שלא מתאימות לכאן.</p>`
      }
    }
  ],
  diagram: `user (Tel Aviv) ──TLS──► edge PoP (TLV)  ~5-15 ms RTT
                         │ V8 isolate / Wasm instance (µs-ms start)
                         │  ├─ verify JWT ──✗──► 401 (origin never sees it)
                         │  ├─ A/B bucket, geo, rewrite cache key
                         │  └─ cache HIT? ──► respond
                         ▼ miss
                   origin (eu-central-1)  ~40-60 ms
                         │
                   k8s: runc pods  +  RuntimeClass=spin (runwasi shim)`,
  handsOn: [
    { cmd: "npm create cloudflare@latest edge-ab -- --type hello-world && cd edge-ab && npx wrangler dev",
      what: { en: "Scaffold a Worker and run it locally in workerd (the open-source Workers runtime).", he: "תיצור Worker ותריץ אותו מקומית ב-workerd (ה-runtime של Workers בקוד פתוח)." } },
    { cmd: "spin new -t http-rust hello && cd hello && spin build && spin up",
      what: { en: "Build a Spin HTTP component to wasm32-wasip2 and serve it on localhost:3000. Check the .wasm size.", he: "תבנה component של HTTP ב-Spin ל-wasm32-wasip2 ותגיש אותו ב-localhost:3000. תבדוק את גודל ה-.wasm." } },
    { cmd: "wasmtime run --dir=. app.wasm && wasmtime run app.wasm   # second run: no file access",
      what: { en: "See capability-based security: without --dir the module simply cannot open files.", he: "תראה אבטחה מבוססת capabilities: בלי --dir המודול פשוט לא יכול לפתוח קבצים." } },
    { cmd: "kubectl get runtimeclass && kubectl get pods -o custom-columns=NAME:.metadata.name,RUNTIME:.spec.runtimeClassName",
      what: { en: "On a cluster with SpinKube/runwasi: list runtime classes and which Pods run under the Wasm shim.", he: "בקלאסטר עם SpinKube או runwasi: תציג runtime classes ואילו Pod-ים רצים תחת ה-shim של Wasm." } }
  ],
  mnemonic: {
    en: "\"Small, Stateless, Speedy, Sandboxed\": if the logic is all four, put it at the edge. If it needs the database, it probably belongs next to the database.",
    he: "\"קטן, stateless, מהיר, מבודד\": אם הלוגיקה עונה על כל הארבעה, תשים אותה ב-edge. אם היא צריכה את ה-DB, כנראה שמקומה ליד ה-DB."
  },
  pitfalls: [
    { en: "Moving data-heavy logic to the edge: several sequential calls to a single-region DB make edge code slower than running it in that region.", he: "להעביר לוגיקה כבדת data ל-edge: כמה קריאות סדרתיות ל-DB באזור אחד הופכות את קוד ה-edge לאיטי יותר מאשר להריץ אותו באותו region." },
    { en: "Relying on global variables as a cache or counter: isolates are evicted at any time and each PoP (and often each machine) has its own copy.", he: "להסתמך על משתנים גלובליים כ-cache או מונה: isolates נזרקים בכל רגע, ולכל PoP (והרבה פעמים לכל מכונה) יש עותק משלו." },
    { en: "Choosing Lambda@Edge for a header rewrite: you pay cold starts and ~6x the price of CloudFront Functions for something that needs microseconds.", he: "לבחור Lambda@Edge לשכתוב header: אתה משלם cold starts ופי ~6 מהמחיר של CloudFront Functions על משהו שצריך מיקרו-שניות." },
    { en: "Assuming any library compiles to Wasm: threads, sockets, fork/exec and native extensions often don't; check the WASI support before you commit.", he: "להניח שכל ספרייה מתקמפלת ל-Wasm: threads, sockets, fork/exec ו-native extensions הרבה פעמים לא; תבדוק את התמיכה ב-WASI לפני שאתה מתחייב." }
  ],
  interview: [
    { q: { en: "Why do Cloudflare Workers have near-zero cold starts while Lambda has noticeable ones?", he: "למה ל-Cloudflare Workers כמעט אין cold starts ול-Lambda יש cold starts מורגשים?" },
      a: { en: "Workers run as V8 isolates inside an already-running process: creating one is allocating a heap and compiling a script (~5 ms), and it can be started during the TLS handshake. Lambda boots a Firecracker microVM with a language runtime and your package (100 ms to seconds). The price: isolates impose CPU/memory limits, web APIs only, and a shared-process security model hardened by V8 sandboxing.", he: "Workers רצים כ-V8 isolates בתוך process שכבר פועל: יצירה של isolate היא הקצאת heap וקימפול של script (~5 ms), ואפשר להתחיל אותה כבר בזמן ה-TLS handshake. Lambda מעלה microVM של Firecracker עם runtime של שפה וה-package שלך (100 ms עד שניות). המחיר: isolates מטילים מגבלות CPU וזיכרון, רק web APIs, ומודל אבטחה של process משותף שמוקשח על ידי ה-sandbox של V8." } },
    { q: { en: "How would you let customers upload custom logic to run inside your SaaS safely?", he: "איך היית מאפשר ללקוחות להעלות לוגיקה מותאמת שתרוץ בתוך ה-SaaS שלך בבטחה?" },
      a: { en: "Compile to Wasm components with a WIT interface defining exactly what they can call; run them in Wasmtime with fuel/epoch interruption for CPU limits, a memory cap, no WASI filesystem or network unless granted, a fresh instance per invocation, and a timeout. Validate and AOT-compile at upload time, version the interface, and log/meter per tenant.", he: "לקמפל ל-Wasm components עם ממשק WIT שמגדיר בדיוק למה הם יכולים לקרוא; להריץ ב-Wasmtime עם fuel או epoch interruption כמגבלת CPU, תקרת זיכרון, בלי filesystem או רשת של WASI אלא אם הוענקו, instance טרי לכל הפעלה ו-timeout. לאמת ולקמפל AOT בזמן ההעלאה, לנהל גרסאות לממשק, ולעשות לוג ומדידה לכל tenant." } }
  ],
  quiz: [
    { q: { en: "What makes a Wasm module unable to read files on the host by default?", he: "מה גורם לכך שמודול Wasm לא יכול לקרוא קבצים ב-host כברירת מחדל?" },
      options: [
        { en: "It runs as a non-root user", he: "הוא רץ כמשתמש שאינו root" },
        { en: "It has no syscalls; it can only call host functions explicitly imported/granted (capability-based)", he: "אין לו syscalls; הוא יכול לקרוא רק לפונקציות host שהוענקו לו במפורש (מבוסס capabilities)" },
        { en: "seccomp filters block open()", he: "Filters של seccomp חוסמים את open()" },
        { en: "Wasm files are read-only", he: "קבצי Wasm הם read-only" }
      ], answer: 1,
      explain: { en: "Wasm has no ambient authority. File access exists only if the host provides WASI filesystem imports and preopens directories (e.g. wasmtime --dir).", he: "ל-Wasm אין הרשאות ברירת מחדל. גישה לקבצים קיימת רק אם ה-host מספק imports של filesystem ב-WASI ופותח מראש תיקיות (למשל wasmtime --dir)." } },
    { q: { en: "On AWS you need to add a security header and normalize the cache key on every request at minimal cost. Which fits?", he: "ב-AWS אתה צריך להוסיף header של אבטחה ולנרמל את ה-cache key בכל request בעלות מינימלית. מה מתאים?" },
      options: [
        { en: "Lambda@Edge origin-request trigger", he: "Trigger של origin-request ב-Lambda@Edge" },
        { en: "CloudFront Functions on viewer request/response", he: "CloudFront Functions על viewer request/response" },
        { en: "A Lambda behind API Gateway", he: "Lambda מאחורי API Gateway" },
        { en: "An ECS service in every region", he: "Service של ECS בכל region" }
      ], answer: 1,
      explain: { en: "CloudFront Functions run in all edge locations with sub-ms execution and at most one network call to their own origin — perfect for header/cache-key manipulation, and much cheaper than Lambda@Edge.", he: "CloudFront Functions רצות בכל ה-edge locations עם הרצה של פחות ממילישנייה ולכל היותר קריאת רשת אחת ל-origin שלהם — מושלם לשינוי headers ו-cache key, והרבה יותר זול מ-Lambda@Edge." } },
    { q: { en: "How does a Kubernetes Pod end up running a Wasm app with runwasi?", he: "איך Pod ב-Kubernetes מגיע להריץ אפליקציית Wasm עם runwasi?" },
      options: [
        { en: "The kubelet executes the .wasm directly", he: "ה-kubelet מריץ את ה-.wasm ישירות" },
        { en: "The Pod sets runtimeClassName; containerd uses the matching Wasm shim instead of runc", he: "ה-Pod מגדיר runtimeClassName; containerd משתמש ב-shim המתאים של Wasm במקום ב-runc" },
        { en: "A sidecar container compiles Wasm to x86 at startup", he: "Sidecar מקמפל Wasm ל-x86 בזמן העלייה" },
        { en: "Wasm needs a separate scheduler", he: "Wasm צריך scheduler נפרד" }
      ], answer: 1,
      explain: { en: "RuntimeClass maps to a containerd handler (e.g. spin). The kubelet/CRI flow is unchanged; only the low-level runtime differs.", he: "RuntimeClass ממופה ל-handler של containerd (למשל spin). התהליך של kubelet ו-CRI לא משתנה; רק ה-runtime ברמה הנמוכה שונה." } },
    { q: { en: "A Worker in Europe makes 4 sequential queries to a Postgres in us-east-1 per request. What's the best fix?", he: "Worker באירופה עושה 4 queries סדרתיים ל-Postgres ב-us-east-1 בכל request. מה התיקון הכי טוב?" },
      options: [
        { en: "Increase the Worker's CPU limit", he: "להגדיל את מגבלת ה-CPU של ה-Worker" },
        { en: "Run the logic near the database (smart placement / regional backend) or replicate the data to the edge", he: "להריץ את הלוגיקה ליד ה-DB (smart placement או backend אזורי) או לשכפל את ה-data ל-edge" },
        { en: "Store results in a global variable", he: "לשמור את התוצאות במשתנה גלובלי" },
        { en: "Switch to Lambda@Edge", he: "לעבור ל-Lambda@Edge" }
      ], answer: 1,
      explain: { en: "The cost is 4 × transatlantic RTT (~90 ms each). Edge compute only helps when the work doesn't depend on far-away data; otherwise move compute to the data or the data to the edge.", he: "המחיר הוא 4 פעמים RTT טרנס-אטלנטי (~90 ms כל אחד). Edge compute עוזר רק כשהעבודה לא תלויה ב-data רחוק; אחרת מעבירים את ה-compute ל-data או את ה-data ל-edge." } }
  ],
  related: ["cloud-serverless", "net-proxies-cdn", "net-ddos-edge", "staff-service-mesh", "arch-api-gateway"]
});

// ---------------------------------------------------------------------------
// 3. Graph Databases
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-graph",
  track: "data",
  order: 51,
  icon: "🔗",
  level: 3,
  minutes: 13,
  title: { en: "Graph Databases", he: "Graph Databases" },
  tldr: {
    en: "A graph database stores relationships as first-class, directly linked records, so a multi-hop traversal costs per edge visited instead of per JOIN over whole tables — great for fraud rings, permissions and recommendations, painful to shard.",
    he: "Graph database שומר קשרים כרשומות מדרגה ראשונה שמקושרות ישירות, כך ש-traversal של כמה hops עולה לפי מספר הקשתות שעברת ולא לפי JOIN על טבלאות שלמות — מעולה ל-fraud rings, הרשאות והמלצות, וכואב לעשות לו sharding."
  },
  intro: {
    en: `<p>The fraud team shows you three accounts. Each looks normal on its own: a name, a card, a few small payments. Then someone notices that two of them log in from the same phone, and that the third shares a card with one of the two. "Find us all the groups like this," they say. You start to write the SQL, and by the fourth JOIN on the same table you're not sure that it will ever finish.</p>
<p>This question is about connections, not rows, and there are databases built for it. By the end of this lesson you'll be able to read a graph query, explain why deep traversals are slow in SQL and fast in a graph store, and decide whether you need a new database at all. Often you don't.</p>`,
    he: `<p>צוות ה-fraud מראה לך שלושה חשבונות. כל אחד לבד נראה רגיל: שם, כרטיס, כמה תשלומים קטנים. ואז מישהו שם לב ששניים מהם מתחברים מאותו טלפון, ושהשלישי חולק כרטיס עם אחד השניים. "תמצא לנו את כל הקבוצות כאלה", הם אומרים. אתה מתחיל לכתוב SQL, וב-JOIN הרביעי על אותה טבלה אתה כבר לא בטוח שזה ייגמר אי פעם.</p>
<p>השאלה הזו היא על קשרים, לא על שורות, ויש דאטהבייסים שבנויים בשבילה. בסוף השיעור תדע לקרוא query של graph, להסביר למה traversal עמוק איטי ב-SQL ומהיר ב-graph store, ולהחליט אם אתה בכלל צריך דאטהבייס חדש. הרבה פעמים לא.</p>`
  },
  analogy: {
    en: "A relational DB is a phone book: to find your friend's friends you look up every friend's name in the index, one by one. A graph DB is everyone holding hands: from you, you just follow the arms. Following arms is fast no matter how big the city is — until you reach the mayor, who is holding two million hands.",
    he: "DB רלציוני זה ספר טלפונים: כדי למצוא את החברים של החבר שלך אתה מחפש כל שם באינדקס, אחד אחד. Graph DB זה כולם מחזיקים ידיים: ממך פשוט הולכים לאורך הזרועות. ללכת לאורך זרועות זה מהיר לא משנה כמה העיר גדולה — עד שמגיעים לראש העיר, שמחזיק שני מיליון ידיים."
  },
  sections: [
    {
      h: { en: "Two ways to store a graph", he: "שתי דרכים לשמור graph" },
      body: {
        en: `<p>A graph is made of things (nodes) and the connections between them (relationships, or edges). An account is a node, a device is a node, and "uses" is an edge between them. There are two common ways to store this. A <strong>property graph</strong> puts labels and properties on both nodes and edges. <strong>RDF</strong> breaks everything into triples of subject → predicate → object. Compare them on edge properties and on strengths:</p>
<table><tr><th></th><th>Property graph</th><th>RDF (triple store)</th></tr>
<tr><td>Unit</td><td>nodes and relationships, both with labels and key/value properties</td><td>triples: subject → predicate → object, identified by URIs</td></tr>
<tr><td>Query language</td><td>Cypher / openCypher, Gremlin, ISO <strong>GQL</strong> (published 2024)</td><td>SPARQL</td></tr>
<tr><td>Edge properties</td><td>native (<code>[:PAID {amount: 120, at: ...}]</code>)</td><td>awkward (reification, RDF-star)</td></tr>
<tr><td>Strength</td><td>application data, traversal performance</td><td>ontologies, linked open data, inference/reasoning, data integration</td></tr>
<tr><td>Engines</td><td>Neo4j, Memgraph, Neptune, TigerGraph, JanusGraph</td><td>Neptune, GraphDB, Stardog, Virtuoso</td></tr></table>
<p>If you're building an application, you most likely want a property graph: a payment edge that carries an amount and a time is natural there, and awkward in RDF. RDF is for joining data sets and for reasoning over them. The rest of the lesson uses property graphs.</p>
<p>Three engines cover most of what you'll meet:</p>
<ul><li><strong>Neo4j</strong> is the most widely used property graph DB. It has its own native storage and Cypher, and its clusters use Raft, with one writer per database and read replicas. AuraDB is the managed service.</li>
<li><strong>Amazon Neptune</strong> is managed and supports both models (Gremlin/openCypher <em>and</em> SPARQL). It has one writer + up to 15 read replicas over shared storage, like Aurora. Neptune Analytics adds in-memory graph algorithms and vector search.</li>
<li><strong>Memgraph</strong> works in memory, is Cypher-compatible, and is built for low-latency analytics on streams (Kafka in, real-time fraud scores out). Your data must fit in RAM.</li></ul>
<p>SQL is moving in this direction too. SQL:2023 added <strong>SQL/PGQ</strong>, graph queries over ordinary tables with <code>GRAPH_TABLE(... MATCH ...)</code>, and Oracle and DuckDB extensions already implement it.</p>
<p>That <code>MATCH</code> comes from the world of Cypher. Let's read some.</p>`,
        he: `<p>graph בנוי מדברים (nodes) ומהקשרים ביניהם (relationships, או קשתות). חשבון הוא node, מכשיר הוא node, ו"משתמש ב" הוא קשת ביניהם. יש שתי דרכים מקובלות לשמור את זה. <strong>property graph</strong> שם labels ו-properties גם על nodes וגם על קשתות. <strong>RDF</strong> מפרק הכול לשלשות של subject ← predicate ← object. השווה ביניהם בשורות של ה-properties על קשתות ושל החוזקה:</p>
<table><tr><th></th><th>Property graph</th><th>RDF (triple store)</th></tr>
<tr><td>יחידה</td><td>nodes ו-relationships, לשניהם labels ו-properties של key/value</td><td>triples: subject ← predicate ← object, מזוהים לפי URIs</td></tr>
<tr><td>שפת שאילתות</td><td>Cypher / openCypher, Gremlin, <strong>GQL</strong> של ISO (פורסם ב-2024)</td><td>SPARQL</td></tr>
<tr><td>Properties על קשתות</td><td>מובנה (<code>[:PAID {amount: 120, at: ...}]</code>)</td><td>מסורבל (reification, RDF-star)</td></tr>
<tr><td>חוזקה</td><td>data של אפליקציות, ביצועי traversal</td><td>אונטולוגיות, linked open data, הסקה ו-reasoning, אינטגרציית data</td></tr>
<tr><td>מנועים</td><td>Neo4j, Memgraph, Neptune, TigerGraph, JanusGraph</td><td>Neptune, GraphDB, Stardog, Virtuoso</td></tr></table>
<p>אם אתה בונה אפליקציה, כנראה שאתה רוצה property graph: קשת של תשלום שנושאת סכום וזמן היא טבעית שם, ומסורבלת ב-RDF. ה-RDF מתאים לחיבור של מאגרי מידע ולהסקה מעליהם. שאר השיעור משתמש ב-property graphs.</p>
<p>שלושה מנועים מכסים את רוב מה שתפגוש:</p>
<ul><li><strong>Neo4j</strong> הוא ה-property graph DB הכי נפוץ. יש לו אחסון native משלו ו-Cypher, וה-clusters שלו משתמשים ב-Raft, עם writer אחד לכל database ו-read replicas. השירות המנוהל נקרא AuraDB.</li>
<li><strong>Amazon Neptune</strong> הוא מנוהל ותומך בשני המודלים (Gremlin/openCypher <em>וגם</em> SPARQL). יש לו writer אחד ועד 15 read replicas מעל storage משותף, כמו ב-Aurora. Neptune Analytics מוסיף אלגוריתמים של graph בזיכרון ו-vector search.</li>
<li><strong>Memgraph</strong> עובד בזיכרון, תואם ל-Cypher, ובנוי ל-analytics על streams עם latency נמוך (Kafka נכנס, ציוני fraud בזמן אמת יוצאים). ה-data חייב להיכנס ל-RAM.</li></ul>
<p>גם SQL זז לכיוון הזה. SQL:2023 הוסיף את <strong>SQL/PGQ</strong>, שאילתות graph מעל טבלאות רגילות עם <code>GRAPH_TABLE(... MATCH ...)</code>, ו-Oracle והרחבות של DuckDB כבר מממשים אותו.</p>
<p>ה-<code>MATCH</code> הזה מגיע מהעולם של Cypher. בוא נקרא קצת.</p>`
      }
    },
    {
      h: { en: "Reading Cypher: you draw what you're looking for", he: "לקרוא Cypher: מציירים את מה שמחפשים" },
      body: {
        en: `<p>In Cypher you draw the pattern you want to find. A node goes in round brackets, <code>(node)</code>, and a relationship is an arrow, <code>-[:REL]-&gt;</code>. The database returns every place in the graph that looks like the drawing. Read these examples slowly, starting with the first one, two accounts that share a device:</p>
<pre>// create data
CREATE (a:Account {id: "A1", name: "Dana"})-[:USES]-&gt;(d:Device {fp: "ab12"}),
       (b:Account {id: "A2", name: "Yossi"})-[:USES]-&gt;(d);

// index the lookup property (traversal starts from an index seek)
CREATE INDEX account_id IF NOT EXISTS FOR (a:Account) ON (a.id);

// friends-of-friends I don't already follow, ranked by mutual friends
MATCH (me:User {id: $uid})-[:FOLLOWS]-&gt;(f)-[:FOLLOWS]-&gt;(fof)
WHERE fof &lt;&gt; me AND NOT (me)-[:FOLLOWS]-&gt;(fof)
RETURN fof.name, count(f) AS mutual
ORDER BY mutual DESC LIMIT 10;

// variable-length path: who can reach the payroll DB within 4 hops?
MATCH p = (u:User)-[:MEMBER_OF|CAN_ASSUME*1..4]-&gt;(r:Resource {name: "payroll-db"})
RETURN u.email, length(p) ORDER BY length(p);

// shortest path between two accounts
MATCH p = shortestPath((a:Account {id: "A1"})-[*..6]-(b:Account {id: "Z9"}))
RETURN [n IN nodes(p) | coalesce(n.id, n.fp)] AS hops;</pre>
<p>In the friends query the arrow is written twice, so it goes two steps out. In the payroll query, <code>*1..4</code> means "between one and four steps", and one line answers a question that would be painful in SQL: who can reach this database, through any chain of groups and roles?</p>
<p>Two habits keep such queries healthy. Always start from an indexed node, because the traversal needs a cheap way to find its first step. And always bound the length (<code>*1..4</code>, not <code>*</code>). To check, put <code>PROFILE</code> before the query. It shows the plan with the <strong>db hits</strong> of each operator, like <code>EXPLAIN ANALYZE</code>.</p>
<blockquote>⚠️ Production tip: an unbounded <code>[*]</code> on a dense graph explores paths, not nodes, and the number of paths grows exponentially with depth. One such query can pin a CPU core and fill the heap of a Neo4j instance. Set <code>db.transaction.timeout</code> (e.g. 30s) and <code>dbms.memory.transaction.total.max</code>.</blockquote>
<p>It's nicer to write, but is it really faster than the JOINs we started with?</p>`,
        he: `<p>ב-Cypher מציירים את הדפוס שרוצים למצוא. node נכתב בסוגריים עגולים, <code>(node)</code>, ו-relationship הוא חץ, <code>-[:REL]-&gt;</code>. הדאטהבייס מחזיר כל מקום ב-graph שנראה כמו הציור. קרא את הדוגמאות לאט, והתחל מהראשונה, שני חשבונות שחולקים מכשיר:</p>
<pre>// create data
CREATE (a:Account {id: "A1", name: "Dana"})-[:USES]-&gt;(d:Device {fp: "ab12"}),
       (b:Account {id: "A2", name: "Yossi"})-[:USES]-&gt;(d);

// index the lookup property (traversal starts from an index seek)
CREATE INDEX account_id IF NOT EXISTS FOR (a:Account) ON (a.id);

// friends-of-friends I don't already follow, ranked by mutual friends
MATCH (me:User {id: $uid})-[:FOLLOWS]-&gt;(f)-[:FOLLOWS]-&gt;(fof)
WHERE fof &lt;&gt; me AND NOT (me)-[:FOLLOWS]-&gt;(fof)
RETURN fof.name, count(f) AS mutual
ORDER BY mutual DESC LIMIT 10;

// variable-length path: who can reach the payroll DB within 4 hops?
MATCH p = (u:User)-[:MEMBER_OF|CAN_ASSUME*1..4]-&gt;(r:Resource {name: "payroll-db"})
RETURN u.email, length(p) ORDER BY length(p);

// shortest path between two accounts
MATCH p = shortestPath((a:Account {id: "A1"})-[*..6]-(b:Account {id: "Z9"}))
RETURN [n IN nodes(p) | coalesce(n.id, n.fp)] AS hops;</pre>
<p>ב-query של החברים החץ כתוב פעמיים, ולכן הוא מתרחק שני צעדים. ב-query של ה-payroll, הסימון <code>*1..4</code> אומר "בין צעד אחד לארבעה", ושורה אחת עונה על שאלה שהייתה כואבת ב-SQL: מי יכול להגיע לדאטהבייס הזה, דרך כל שרשרת של קבוצות ו-roles?</p>
<p>שני הרגלים שומרים על queries כאלה בריאים. תמיד התחל מ-node עם index, כי ה-traversal צריך דרך זולה למצוא את הצעד הראשון. ותמיד הגבל את האורך (<code>*1..4</code>, לא <code>*</code>). כדי לבדוק, שים <code>PROFILE</code> לפני ה-query. הוא מראה את ה-plan עם ה-<strong>db hits</strong> של כל operator, כמו <code>EXPLAIN ANALYZE</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>[*]</code> בלי גבול על graph צפוף חוקר מסלולים, לא nodes, ומספר המסלולים גדל אקספוננציאלית עם העומק. query אחד כזה יכול לתפוס core של CPU ולמלא את ה-heap של instance של Neo4j. הגדר <code>db.transaction.timeout</code> (למשל 30s) ו-<code>dbms.memory.transaction.total.max</code>.</blockquote>
<p>נעים יותר לכתוב את זה, אבל האם זה באמת מהיר יותר מה-JOINs שהתחלנו איתם?</p>`
      }
    },
    {
      h: { en: "Why the fourth JOIN hurts", he: "למה ה-JOIN הרביעי כואב" },
      body: {
        en: `<p>You <em>can</em> walk a graph in Postgres, with a recursive CTE over an <code>edges</code> table. This one goes three steps out from user 42. The part after <code>UNION ALL</code> is the step that repeats:</p>
<pre>-- edges(src bigint, dst bigint, kind text), index on (src, kind)
WITH RECURSIVE reach(node, depth, path) AS (
  SELECT dst, 1, ARRAY[src, dst] FROM edges WHERE src = 42 AND kind = 'follows'
  UNION ALL
  SELECT e.dst, r.depth + 1, r.path || e.dst
  FROM reach r JOIN edges e ON e.src = r.node AND e.kind = 'follows'
  WHERE r.depth &lt; 3 AND e.dst &lt;&gt; ALL(r.path)          -- stop cycles
)
SELECT node, min(depth) FROM reach GROUP BY node;
-- Postgres 14+: CYCLE node SET is_cycle USING path  does the cycle check for you</pre>
<p>Every step is a JOIN. For each node that was reached, Postgres searches the B-tree index on edges again. That costs O(log E) per edge, where E is the total number of edges, with random I/O once the index is larger than RAM. The planner also can't estimate well how much the recursion will return.</p>
<p>A native graph store does it differently, with <strong>index-free adjacency</strong>. Each node holds direct references to its own relationships, so following an edge is a jump to a known place: O(1) per hop, whatever the size of the graph. In Neo4j's classic record formats this is literal: the node record points at its first relationship, and the relationship records form linked lists. The newer block format, now the default in Enterprise Edition, stores this data packed together so that fewer pages are read. Either way, you pay for the part of the graph that you touch, not for the whole of it.</p>
<p>You still need an index to find the first node. After it, the difference grows with every step:</p>
<table><tr><th>Query (social graph, ~1M users, ~50 friends each)</th><th>Relational (JOINs)</th><th>Native graph</th></tr>
<tr><td>Friends (depth 1)</td><td>ms</td><td>ms</td></tr>
<tr><td>Friends-of-friends (depth 2, ~2,500 nodes)</td><td>tens of ms</td><td>ms</td></tr>
<tr><td>Depth 4-5 (~millions of paths)</td><td>seconds to minutes</td><td>sub-second to seconds</td></tr></table>
<p>These are orders of magnitude from the classic benchmark in the book "Graph Databases", and yours will depend on the shape of the data and on caching. Look at the first two rows too: at depth 1-2, a well-indexed Postgres is fine.</p>
<p>So depth is what matters. Which real problems are that deep?</p>`,
        he: `<p>אפשר <em>כן</em> ללכת על graph ב-Postgres, עם recursive CTE מעל טבלת <code>edges</code>. ה-query הזה מתרחק שלושה צעדים ממשתמש 42. החלק שאחרי <code>UNION ALL</code> הוא הצעד שחוזר על עצמו:</p>
<pre>-- edges(src bigint, dst bigint, kind text), index on (src, kind)
WITH RECURSIVE reach(node, depth, path) AS (
  SELECT dst, 1, ARRAY[src, dst] FROM edges WHERE src = 42 AND kind = 'follows'
  UNION ALL
  SELECT e.dst, r.depth + 1, r.path || e.dst
  FROM reach r JOIN edges e ON e.src = r.node AND e.kind = 'follows'
  WHERE r.depth &lt; 3 AND e.dst &lt;&gt; ALL(r.path)          -- stop cycles
)
SELECT node, min(depth) FROM reach GROUP BY node;
-- Postgres 14+: CYCLE node SET is_cycle USING path  does the cycle check for you</pre>
<p>כל צעד הוא JOIN. לכל node שהגענו אליו, Postgres מחפש שוב ב-index מסוג B-tree של edges. זה עולה O(log E) לכל קשת, כש-E הוא מספר הקשתות הכולל, עם I/O אקראי מרגע שה-index גדול מה-RAM. גם ה-planner לא יודע להעריך טוב כמה הרקורסיה תחזיר.</p>
<p>graph store מסוג native עושה את זה אחרת, עם <strong>index-free adjacency</strong>. כל node מחזיק הפניות ישירות ל-relationships שלו, ולכן מעבר על קשת הוא קפיצה למקום ידוע: O(1) לכל hop, בלי קשר לגודל ה-graph. בפורמטים הקלאסיים של Neo4j, שמבוססים על רשומות, זה ממש כך: רשומת ה-node מצביעה על ה-relationship הראשון שלה, ורשומות ה-relationships יוצרות רשימות מקושרות. הפורמט החדש יותר, block, שהוא היום ברירת המחדל ב-Enterprise Edition, שומר את ה-data הזה ארוז יחד כדי לקרוא פחות דפים. בכל מקרה אתה משלם על החלק של ה-graph שנגעת בו, לא על כולו.</p>
<p>עדיין צריך index כדי למצוא את ה-node הראשון. אחריו, ההבדל גדל עם כל צעד:</p>
<table><tr><th>Query (graph חברתי, ~מיליון משתמשים, ~50 חברים לכל אחד)</th><th>רלציוני (JOINs)</th><th>Graph native</th></tr>
<tr><td>חברים (עומק 1)</td><td>ms</td><td>ms</td></tr>
<tr><td>חברים של חברים (עומק 2, ~2,500 nodes)</td><td>עשרות ms</td><td>ms</td></tr>
<tr><td>עומק 4-5 (~מיליוני מסלולים)</td><td>שניות עד דקות</td><td>פחות משנייה עד שניות</td></tr></table>
<p>אלה סדרי גודל מה-benchmark הקלאסי של הספר "Graph Databases", והמספרים שלך יהיו תלויים בצורת ה-data וב-caching. הסתכל גם על שתי השורות הראשונות: בעומק 1-2, Postgres עם index טוב זה בסדר גמור.</p>
<p>אז העומק הוא מה שקובע. אילו בעיות אמיתיות הן עד כדי כך עמוקות?</p>`
      }
    },
    {
      h: { en: "Where graphs earn their place", he: "איפה graphs מצדיקים את עצמם" },
      body: {
        en: `<p><strong>Fraud rings</strong> are our opening story. Single accounts look clean, and the ring shows only through what they share. So you make nodes of accounts, devices, cards, phones, addresses and IPs, and look for groups that are connected:</p>
<pre>// accounts sharing a device or card with an account already flagged, within 3 hops
MATCH (bad:Account {flagged: true})-[:USES|PAYS_WITH*1..3]-(other:Account)
WHERE other.flagged = false
RETURN other.id, count(*) AS links ORDER BY links DESC LIMIT 50;

// or offline, with Graph Data Science: weakly connected components
CALL gds.wcc.stream('fraud-graph') YIELD nodeId, componentId ...</pre>
<p>The first query starts from a known bad account and asks who is near it. The second runs offline over the whole graph and finds every connected group, including rings where nobody has been flagged yet. That's what the fraud team asked for.</p>
<p><strong>Recommendations</strong> are shallower: "people who bought X also bought Y" is a walk of two purchases, <code>(me)-[:BOUGHT]-&gt;(p)&lt;-[:BOUGHT]-(other)-[:BOUGHT]-&gt;(rec)</code>. In production it's often computed in advance and served from a KV store.</p>
<p><strong>Permissions</strong> are a graph as well, and this approach is called ReBAC. Google's <strong>Zanzibar</strong> paper (2019) stores them as relation tuples (<code>doc:readme#viewer@group:eng#member</code>) and answers "can user U view doc D?" by walking the graph. It serves Google Drive, YouTube and Cloud IAM, with millions of checks per second and p95 under 10 ms. Open implementations are <strong>SpiceDB</strong> (AuthZed), OpenFGA (CNCF) and Ory Keto. Here is a SpiceDB schema; follow the arrow in the last definition:</p>
<pre>// SpiceDB schema
definition user {}
definition team { relation member: user | team#member }
definition folder {
  relation owner: user
  relation viewer: user | team#member
  permission view = viewer + owner
}
definition document {
  relation parent: folder
  relation viewer: user
  permission view = viewer + parent-&gt;view     // inherits through the folder
}

$ zed permission check document:roadmap view user:dana   →   true</pre>
<p>Dana can view the roadmap because Dana can view its folder, and nobody had to write that down for each document. These systems aren't general graph DBs. They do permission checks only, and they use consistency tokens called <strong>zookies</strong> to avoid the "new enemy" problem: a check that runs on a snapshot from before someone was removed, and lets them in.</p>
<p>The newest use is <strong>GraphRAG</strong>. An LLM extracts entities and relations from documents into a graph, and questions are answered from connected subgraphs or summaries of communities, not only from the top-k similar chunks. It helps with "global" questions ("what are the main themes across these 10,000 tickets?") and multi-hop ones. It also takes a lot of LLM calls to build and to keep current.</p>
<p>All of these work well until the graph meets one very popular node.</p>`,
        he: `<p><strong>טבעות fraud</strong> הן הסיפור שפתחנו בו. חשבונות בודדים נראים נקיים, והטבעת נראית רק דרך מה שהם חולקים. לכן הופכים ל-nodes את החשבונות, המכשירים, הכרטיסים, הטלפונים, הכתובות וה-IPs, ומחפשים קבוצות מחוברות:</p>
<pre>// accounts sharing a device or card with an account already flagged, within 3 hops
MATCH (bad:Account {flagged: true})-[:USES|PAYS_WITH*1..3]-(other:Account)
WHERE other.flagged = false
RETURN other.id, count(*) AS links ORDER BY links DESC LIMIT 50;

// or offline, with Graph Data Science: weakly connected components
CALL gds.wcc.stream('fraud-graph') YIELD nodeId, componentId ...</pre>
<p>ה-query הראשון מתחיל מחשבון בעייתי ידוע ושואל מי נמצא לידו. השני רץ offline על כל ה-graph ומוצא כל קבוצה מחוברת, כולל טבעות שאף אחד בהן עוד לא סומן. זה מה שצוות ה-fraud ביקש.</p>
<p><strong>המלצות</strong> הן רדודות יותר: "מי שקנה X קנה גם Y" הוא הליכה על שתי קניות, <code>(me)-[:BOUGHT]-&gt;(p)&lt;-[:BOUGHT]-(other)-[:BOUGHT]-&gt;(rec)</code>. בפרודקשן הרבה פעמים מחשבים את זה מראש ומגישים מ-KV store.</p>
<p>גם <strong>הרשאות</strong> הן graph, ולגישה הזו קוראים ReBAC. המאמר של גוגל על <strong>Zanzibar</strong> (2019) שומר אותן כ-relation tuples (<code>doc:readme#viewer@group:eng#member</code>) ועונה על "האם משתמש U יכול לראות מסמך D?" בהליכה על ה-graph. הוא משרת את Google Drive, YouTube ו-Cloud IAM, עם מיליוני בדיקות בשנייה ו-p95 מתחת ל-10 ms. מימושים פתוחים הם <strong>SpiceDB</strong> (AuthZed), OpenFGA (CNCF) ו-Ory Keto. הנה schema של SpiceDB. עקוב אחרי החץ בהגדרה האחרונה:</p>
<pre>// SpiceDB schema
definition user {}
definition team { relation member: user | team#member }
definition folder {
  relation owner: user
  relation viewer: user | team#member
  permission view = viewer + owner
}
definition document {
  relation parent: folder
  relation viewer: user
  permission view = viewer + parent-&gt;view     // inherits through the folder
}

$ zed permission check document:roadmap view user:dana   →   true</pre>
<p>ל-Dana יש גישה ל-roadmap דרך הגישה ל-folder שלו, ואף אחד לא היה צריך לרשום את זה לכל מסמך. המערכות האלה הן לא graph DB כללי. הן עושות רק בדיקות הרשאה, ומשתמשות ב-tokens של עקביות בשם <strong>zookies</strong> כדי להימנע מבעיית ה-"new enemy": בדיקה שרצה על snapshot מלפני שמישהו הוסר, ונותנת לו להיכנס.</p>
<p>השימוש החדש ביותר הוא <strong>GraphRAG</strong>. LLM מחלץ ישויות וקשרים ממסמכים לתוך graph, ועונים על שאלות מתוך subgraphs מחוברים או סיכומים של communities, ולא רק מ-top-k של chunks דומים. זה עוזר בשאלות "גלובליות" ("מה הנושאים המרכזיים ב-10,000 הטיקטים האלה?") ובשאלות multi-hop. זה גם דורש הרבה קריאות LLM כדי לבנות ולשמור עדכני.</p>
<p>כל אלה עובדים טוב, עד שה-graph פוגש node אחד פופולרי מאוד.</p>`
      }
    },
    {
      h: { en: "Supernodes, scaling, and when Postgres is enough", he: "supernodes, scaling, ומתי Postgres מספיק" },
      body: {
        en: `<p>In real graphs a few nodes have most of the connections. They're called <strong>supernodes</strong>: a celebrity with 30 M followers, the "USA" country node, a shared office Wi-Fi IP, a default device fingerprint. Any traversal that passes through one explodes, because depth 2 from there touches tens of millions of edges. Writes to it also compete with each other. There are three ways to live with them:</p>
<ul><li>Filter early by <strong>relationship type and direction</strong>. Neo4j groups the relationships of a dense node this way, so <code>-[:LIVES_IN]-&gt;</code> doesn't scan <code>&lt;-[:FOLLOWS]-</code>.</li>
<li><strong>Model around them.</strong> Replace <code>(user)-[:IN]-&gt;(country)</code> with a property, split edges into buckets (<code>(celebrity)&lt;-[:FOLLOWS]-(bucket_2026_11)</code>), and leave known hub values (shared NAT IPs, an "unknown" device) out of fraud graphs.</li>
<li><strong>Cap the traversal</strong> with a guard on the degree such as <code>WHERE COUNT { (n)--() } &lt; 10000</code>, a LIMIT per hop, and timeouts.</li></ul>
<p>The second difficulty is <strong>scaling</strong>. To shard a graph you have to cut edges, and every traversal that crosses a cut becomes a network call. Social and fraud graphs have no clean place to cut. So most teams scale up: one writer holds the whole graph (a Neo4j cluster, Neptune), and replicas serve reads. Most production graphs are well under a few billion edges and fit on one big machine.</p>
<p>When that isn't enough, distributed graph DBs (JanusGraph on Cassandra/HBase, Dgraph, TigerGraph, NebulaGraph) spread the storage, and multi-hop queries pay network latency between shards. Neo4j's Composite databases (formerly Fabric) let you split by a natural boundary such as tenant or region, and query across them explicitly.</p>
<p>And <strong>when is Postgres enough?</strong> When the depth is fixed and shallow (1-3 hops), when it's a hierarchy such as an org chart or categories (look at <code>ltree</code> or a closure table), or when the graph is a side feature of a relational app and nobody wants another stateful system to back up, patch and be paged for. <strong>Apache AGE</strong> even adds openCypher to Postgres. Choose a native graph DB when the depth is large or varies, when traversals are the main workload, or when you need graph algorithms (PageRank, community detection, shortest paths) online.</p>
<blockquote>💡 Real world: many "we need a graph DB" projects end up as Postgres with an <code>edges</code> table plus an offline job (Spark GraphFrames, Neo4j GDS, NetworkX) for the heavy algorithms. Prove that the traversal is your bottleneck before you add a new database to your on-call.</blockquote>
<p>So what do you tell the fraud team? If a nightly list of groups is enough, start with your <code>edges</code> table and an offline connected-components job. If they need an answer while the payment is waiting, several hops deep, that's a good reason for a graph DB. Remember the rule: a graph DB charges per hop, SQL charges per table. <a href="#/lesson/db-indexes">The indexes lesson</a> helps you get the most from Postgres first, and <a href="#/lesson/pr-db-landscape">the database landscape lesson</a> puts graph stores next to the other options.</p>`,
        he: `<p>ב-graphs אמיתיים, לכמה nodes בודדים יש את רוב הקשרים. קוראים להם <strong>supernodes</strong>: סלבריטי עם 30 מיליון עוקבים, ה-node של המדינה "USA", ה-IP של Wi-Fi משותף במשרד, device fingerprint של ברירת מחדל. כל traversal שעובר דרך אחד כזה מתפוצץ, כי עומק 2 משם נוגע בעשרות מיליוני קשתות. גם הכתיבות אליו מתחרות זו בזו. יש שלוש דרכים לחיות איתם:</p>
<ul><li>לסנן מוקדם לפי <strong>סוג ה-relationship והכיוון</strong>. Neo4j מקבץ ככה את ה-relationships של node צפוף, ולכן <code>-[:LIVES_IN]-&gt;</code> לא סורק את <code>&lt;-[:FOLLOWS]-</code>.</li>
<li><strong>למדל מסביב להם.</strong> להחליף את <code>(user)-[:IN]-&gt;(country)</code> ב-property, לחלק קשתות ל-buckets (<code>(celebrity)&lt;-[:FOLLOWS]-(bucket_2026_11)</code>), ולהשאיר ערכי hub ידועים (IPs של NAT משותף, מכשיר "unknown") מחוץ ל-graphs של fraud.</li>
<li><strong>להגביל את ה-traversal</strong> עם תנאי על ה-degree כמו <code>WHERE COUNT { (n)--() } &lt; 10000</code>, עם LIMIT לכל hop ועם timeouts.</li></ul>
<p>הקושי השני הוא <strong>scaling</strong>. כדי לעשות sharding ל-graph צריך לחתוך קשתות, וכל traversal שחוצה חתך הופך לקריאת רשת. ל-graphs חברתיים או של fraud אין מקום נקי לחתוך בו. לכן רוב הצוותים עושים scale up: writer אחד מחזיק את כל ה-graph (cluster של Neo4j, או Neptune), ו-replicas משרתים קריאות. רוב ה-graphs בפרודקשן הרבה מתחת לכמה מיליארדי קשתות, ונכנסים למכונה גדולה אחת.</p>
<p>כשזה לא מספיק, graph DBs מבוזרים (JanusGraph על Cassandra/HBase, Dgraph, TigerGraph, NebulaGraph) מפזרים את האחסון, ו-queries של כמה hops משלמים latency של רשת בין shards. ה-Composite databases של Neo4j (לשעבר Fabric) מאפשרים לפצל לפי גבול טבעי כמו tenant או region, ולשאול על פני כולם במפורש.</p>
<p>ו<strong>מתי Postgres מספיק?</strong> כשהעומק קבוע ורדוד (1-3 hops), כשזו היררכיה כמו מבנה ארגוני או קטגוריות (הסתכל על <code>ltree</code> או על closure table), או כשה-graph הוא פיצ'ר צדדי באפליקציה רלציונית ואף אחד לא רוצה עוד מערכת stateful לגבות, לעדכן ולקבל עליה page. ההרחבה <strong>Apache AGE</strong> אפילו מוסיפה openCypher ל-Postgres. בחר ב-graph DB מסוג native כשהעומק גדול או משתנה, כשה-traversals הם ה-workload המרכזי, או כשאתה צריך אלגוריתמים של graph (PageRank, community detection, shortest paths) אונליין.</p>
<blockquote>💡 מהשטח: הרבה פרויקטים של "אנחנו צריכים graph DB" נגמרים כ-Postgres עם טבלת <code>edges</code> ועוד job אופליין (Spark GraphFrames, Neo4j GDS, NetworkX) לאלגוריתמים הכבדים. הוכח שה-traversal הוא צוואר הבקבוק לפני שאתה מוסיף דאטהבייס חדש ל-on-call שלך.</blockquote>
<p>אז מה אומרים לצוות ה-fraud? אם מספיקה להם רשימה לילית של קבוצות, התחל מטבלת ה-<code>edges</code> שלך ומ-job אופליין שמוצא connected components. אם הם צריכים תשובה בזמן שהתשלום מחכה, בעומק של כמה hops, זו סיבה טובה ל-graph DB. זכור את הכלל: graph DB גובה לפי hop, ו-SQL גובה לפי טבלה. <a href="#/lesson/db-indexes">השיעור על indexes</a> עוזר לך להוציא קודם את המקסימום מ-Postgres, ו<a href="#/lesson/pr-db-landscape">השיעור על נוף הדאטהבייסים</a> שם את ה-graph stores ליד האפשרויות האחרות.</p>`
      }
    }
  ],
  diagram: `fraud graph (property model)

 (Account A1 ⚑)──USES──►(Device ab12)◄──USES──(Account A2)
       │                                          │
   PAYS_WITH                                  PAYS_WITH
       ▼                                          ▼
 (Card 4580..11)◄────────PAYS_WITH────────(Account A3)

 native store: node record → first rel record → next rel → ...   O(1) per hop
 SQL:          frontier ⨝ edges(src) index lookup per hop          O(log E) per edge`,
  handsOn: [
    { cmd: "docker run -d --name neo4j -p 7474:7474 -p 7687:7687 -e NEO4J_AUTH=neo4j/devpassword123 neo4j:5",
      what: { en: "Run Neo4j locally; open http://localhost:7474 and try the Cypher examples from this lesson.", he: "תריץ Neo4j מקומית; תפתח את http://localhost:7474 ותנסה את דוגמאות ה-Cypher מהשיעור." } },
    { cmd: `docker exec -it neo4j cypher-shell -u neo4j -p devpassword123 "PROFILE MATCH (a:Account {id:'A1'})-[:USES]->(d)<-[:USES]-(b) RETURN b.id"`,
      what: { en: "PROFILE shows db hits per operator and whether the traversal started from an index seek or a full label scan.", he: "PROFILE מראה db hits לכל operator והאם ה-traversal התחיל מ-index seek או מסריקה מלאה של label." } },
    { cmd: `psql -c "EXPLAIN ANALYZE WITH RECURSIVE r(n,d) AS (SELECT dst,1 FROM edges WHERE src=42 UNION ALL SELECT e.dst,r.d+1 FROM r JOIN edges e ON e.src=r.n WHERE r.d<3) SELECT count(DISTINCT n) FROM r;"`,
      what: { en: "Compare the same 3-hop traversal in Postgres: see the recursive union and an index scan per iteration.", he: "תשווה את אותו traversal של 3 hops ב-Postgres: תראה את ה-recursive union ו-index scan בכל איטרציה." } },
    { cmd: "zed permission check document:roadmap view user:dana --explain",
      what: { en: "SpiceDB: check a permission and print the relation path that granted it.", he: "SpiceDB: בודק הרשאה ומדפיס את מסלול ה-relations שהעניק אותה." } }
  ],
  mnemonic: {
    en: "\"Graph DBs pay per hop, SQL pays per table.\" Deep and variable → graph. Shallow and fixed → Postgres. Watch the mayor holding two million hands (supernodes).",
    he: "\"Graph DB משלם לפי hop, SQL משלם לפי טבלה.\" עמוק ומשתנה ← graph. רדוד וקבוע ← Postgres. ותיזהר מראש העיר שמחזיק שני מיליון ידיים (supernodes)."
  },
  pitfalls: [
    { en: "Unbounded variable-length patterns ([*]) on a dense graph: path count grows exponentially and one query can exhaust heap. Always bound depth and set transaction timeouts.", he: "דפוסים באורך משתנה בלי גבול ([*]) על graph צפוף: מספר המסלולים גדל אקספוננציאלית ו-query אחד יכול לגמור את ה-heap. תמיד תגביל עומק ותגדיר transaction timeouts." },
    { en: "Modeling low-cardinality attributes (country, gender, status) as nodes: you create supernodes that every traversal crosses. Use properties.", he: "למדל תכונות עם cardinality נמוך (מדינה, מגדר, סטטוס) כ-nodes: אתה יוצר supernodes שכל traversal עובר דרכם. תשתמש ב-properties." },
    { en: "Planning to 'just shard it later': graph partitioning cuts edges and turns hops into network calls. Size for scale-up + replicas, or partition by a natural boundary like tenant.", he: "לתכנן 'נעשה sharding אחר כך': חלוקה של graph חותכת קשתות והופכת hops לקריאות רשת. תתכנן ל-scale up ו-replicas, או לחלוקה לפי גבול טבעי כמו tenant." },
    { en: "Adopting a graph DB for a 2-hop query that a JOIN with good indexes serves in milliseconds — a new stateful system to operate for no gain.", he: "לאמץ graph DB בשביל query של 2 hops ש-JOIN עם indexes טובים מגיש במילישניות — עוד מערכת stateful לתפעל בלי שום רווח." }
  ],
  interview: [
    { q: { en: "Why are graph databases faster than SQL for deep traversals, and when is that advantage irrelevant?", he: "למה graph databases מהירים יותר מ-SQL ב-traversals עמוקים, ומתי היתרון הזה לא רלוונטי?" },
      a: { en: "Native graph stores use index-free adjacency: each node links directly to its relationships, so a hop is a pointer chase (O(1)) and traversal cost scales with the subgraph touched. SQL does an index lookup + JOIN per hop (O(log E) per edge, random I/O), and the planner handles recursion poorly. For 1-2 fixed hops with good indexes the difference is negligible, and operational cost dominates.", he: "אחסון graph native משתמש ב-index-free adjacency: כל node מקושר ישירות ל-relationships שלו, אז hop הוא מעקב אחרי pointer (O(1)) והמחיר של traversal גדל לפי ה-subgraph שנגעת בו. SQL עושה חיפוש ב-index ועוד JOIN לכל hop (O(log E) לכל קשת, I/O אקראי), וה-planner מתמודד גרוע עם רקורסיה. ב-1-2 hops קבועים עם indexes טובים ההבדל זניח, והעלות התפעולית היא מה שקובע." } },
    { q: { en: "How would you design authorization for a Google-Drive-like product with nested folders and shared groups?", he: "איך היית מתכנן authorization למוצר בסגנון Google Drive עם תיקיות מקוננות וקבוצות משותפות?" },
      a: { en: "ReBAC à la Zanzibar: store relation tuples (doc#parent@folder, folder#viewer@team#member), define permissions as set expressions (view = viewer + owner + parent->view), and evaluate checks by graph walk in a dedicated service (SpiceDB/OpenFGA). Cache aggressively, use consistency tokens (zookies) so a check is never evaluated against a snapshot older than a revocation, and add a ListObjects/lookup path for 'what can user X see'.", he: "ReBAC בסגנון Zanzibar: לשמור relation tuples (doc#parent@folder, folder#viewer@team#member), להגדיר הרשאות כביטויי קבוצות (view = viewer + owner + parent->view), ולחשב בדיקות בהליכה על graph ב-service ייעודי (SpiceDB/OpenFGA). לעשות caching אגרסיבי, להשתמש ב-tokens של עקביות (zookies) כדי שבדיקה לא תחושב מול snapshot ישן יותר מביטול הרשאה, ולהוסיף מסלול ListObjects/lookup ל-'מה משתמש X יכול לראות'." } }
  ],
  quiz: [
    { q: { en: "What does 'index-free adjacency' mean?", he: "מה המשמעות של 'index-free adjacency'?" },
      options: [
        { en: "The graph DB has no indexes at all", he: "ל-graph DB אין indexes בכלל" },
        { en: "Each node directly references its relationships, so following an edge is a pointer hop independent of graph size", he: "כל node מצביע ישירות על ה-relationships שלו, כך שמעבר על קשת הוא קפיצת pointer שלא תלויה בגודל ה-graph" },
        { en: "Edges are stored in a hash index", he: "הקשתות נשמרות ב-hash index" },
        { en: "Queries never need a starting node", he: "Queries אף פעם לא צריכים node התחלתי" }
      ], answer: 1,
      explain: { en: "You still use an index to find the starting node; after that, each hop follows stored pointers (O(1)) instead of an index lookup per edge.", he: "עדיין משתמשים ב-index כדי למצוא את ה-node ההתחלתי; אחרי זה, כל hop הולך לפי pointers שמורים (O(1)) במקום חיפוש ב-index לכל קשת." } },
    { q: { en: "A fraud-graph query that used to take 50 ms now times out. It traverses through Device nodes. What's the most likely cause?", he: "Query על graph של fraud שלקח 50 ms עכשיו נכנס ל-timeout. הוא עובר דרך nodes של Device. מה הסיבה הסבירה?" },
      options: [
        { en: "The index on Account.id was dropped", he: "ה-index על Account.id נמחק" },
        { en: "A supernode — e.g. a default/unknown device fingerprint now shared by hundreds of thousands of accounts", he: "Supernode — למשל device fingerprint דיפולטי או unknown שעכשיו משותף למאות אלפי חשבונות" },
        { en: "Cypher doesn't support 3 hops", he: "Cypher לא תומך ב-3 hops" },
        { en: "Too many read replicas", he: "יותר מדי read replicas" }
      ], answer: 1,
      explain: { en: "Hub values (shared NAT IPs, 'unknown' fingerprints) create dense nodes; any traversal through them explodes. Exclude hub values or cap degree.", he: "ערכי hub (IPs של NAT משותף, fingerprints של 'unknown') יוצרים nodes צפופים; כל traversal דרכם מתפוצץ. תוציא ערכי hub או תגביל degree." } },
    { q: { en: "Which system is purpose-built for 'can user U do action A on resource R' over nested groups and folders?", he: "איזו מערכת בנויה במיוחד ל-'האם משתמש U יכול לעשות פעולה A על משאב R' מעל קבוצות ותיקיות מקוננות?" },
      options: [
        { en: "Memgraph", he: "Memgraph" },
        { en: "SPARQL endpoint", he: "SPARQL endpoint" },
        { en: "A Zanzibar-style ReBAC service such as SpiceDB or OpenFGA", he: "Service של ReBAC בסגנון Zanzibar כמו SpiceDB או OpenFGA" },
        { en: "A recursive CTE in the app DB per request", he: "Recursive CTE ב-DB של האפליקציה בכל request" }
      ], answer: 2,
      explain: { en: "Zanzibar-style systems store relation tuples and evaluate permission expressions by graph walk, with caching and consistency tokens tuned for millions of checks per second.", he: "מערכות בסגנון Zanzibar שומרות relation tuples ומחשבות ביטויי הרשאה בהליכה על graph, עם caching ו-tokens של עקביות שמכוונים למיליוני בדיקות בשנייה." } },
    { q: { en: "Your app needs 'manager chain up to the CEO' for an org of 20,000 people. Best choice?", he: "האפליקציה שלך צריכה 'שרשרת מנהלים עד ה-CEO' לארגון של 20,000 איש. מה הבחירה הכי טובה?" },
      options: [
        { en: "Add Neo4j", he: "להוסיף Neo4j" },
        { en: "Postgres with a recursive CTE (or ltree/closure table)", he: "Postgres עם recursive CTE (או ltree/closure table)" },
        { en: "A distributed graph DB on Cassandra", he: "Graph DB מבוזר על Cassandra" },
        { en: "GraphRAG", he: "GraphRAG" }
      ], answer: 1,
      explain: { en: "A shallow hierarchy (depth ~10) over 20k rows is trivial for Postgres. A new graph DB adds operational cost for no benefit.", he: "היררכיה רדודה (עומק ~10) מעל 20 אלף שורות היא טריוויאלית ל-Postgres. Graph DB חדש מוסיף עלות תפעולית בלי שום תועלת." } }
  ],
  related: ["pr-db-landscape", "db-indexes", "db-sql-vs-nosql", "pr-auth", "ai-rag-deep", "db-vector"]
});

// ---------------------------------------------------------------------------
// 4. SLOs as Code
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "obs-slo-as-code",
  track: "observability",
  order: 40,
  icon: "📐",
  level: 3,
  minutes: 14,
  title: { en: "SLOs as Code", he: "SLOs as Code" },
  tldr: {
    en: "Write each SLO once as a reviewed YAML spec (good events / total events, target, window), and let a generator (Sloth, Pyrra, OpenSLO tooling) produce the recording rules, multi-window multi-burn-rate alerts and dashboards — so SLOs are versioned, consistent and reviewed like code.",
    he: "כותבים כל SLO פעם אחת כ-spec של YAML שעובר review (good events חלקי total events, יעד, חלון), ונותנים ל-generator (Sloth, Pyrra, כלים של OpenSLO) לייצר את ה-recording rules, ההתראות מסוג multi-window multi-burn-rate וה-dashboards — כך שה-SLOs מנוהלים בגרסאות, עקביים ועוברים review כמו קוד."
  },
  intro: {
    en: `<p>Your company has forty services, and somebody decided that each of them needs an SLO. The first team writes its alert rules by hand. The second copies them and changes the names. By the tenth, one alert has 1.44 where it should say 14.4, another measures the wrong service, and nobody can say which of the forty can be trusted.</p>
<p>The way out is to write only the part that differs, a few lines of YAML for each service, and to let a tool generate everything else. By the end of this lesson you'll be able to write an SLI in PromQL, turn it into a spec, read the rules that come out of it, and set up a repo where a change to an SLO is a reviewed pull request.</p>`,
    he: `<p>בחברה שלך יש ארבעים services, ומישהו החליט שלכל אחד צריך SLO. הצוות הראשון כותב את חוקי ההתראות ביד. השני מעתיק ומחליף שמות. עד הצוות העשירי, בהתראה אחת כתוב 1.44 במקום 14.4, אחרת מודדת את ה-service הלא נכון, ואף אחד לא יודע על איזה מהארבעים אפשר לסמוך.</p>
<p>הדרך החוצה היא לכתוב רק את מה ששונה, כמה שורות YAML לכל service, ולתת לכלי לייצר את כל השאר. בסוף השיעור תדע לכתוב SLI ב-PromQL, להפוך אותו ל-spec, לקרוא את החוקים שיוצאים ממנו, ולבנות repo שבו שינוי ב-SLO הוא pull request שעבר review.</p>`
  },
  analogy: {
    en: "Hand-written SLO alerts are like every chef in a chain writing their own version of the recipe on a napkin: each kitchen's 'medium-rare' is different and nobody knows which napkin is current. SLOs as code is the central recipe book: one card per dish, reviewed by the head chef, and the kitchen machines (rules, alerts, dashboards) are programmed straight from the card.",
    he: "התראות SLO שנכתבות ביד הן כמו שכל שף ברשת כותב גרסה משלו של המתכון על מפית: ה-'מדיום-רייר' שונה בכל מטבח ואף אחד לא יודע איזו מפית עדכנית. SLOs as code זה ספר המתכונים המרכזי: כרטיס אחד לכל מנה, שהשף הראשי עבר עליו, ומכונות המטבח (rules, התראות, dashboards) מתוכנתות ישר מהכרטיס."
  },
  sections: [
    {
      h: { en: "Start with a ratio: good events over all events", he: "מתחילים מיחס: אירועים טובים חלקי כל האירועים" },
      body: {
        en: `<p>An SLO is a target, such as 99.9%. The number that you compare with it is the SLI, and it's always the same kind of ratio: <strong>good events / valid events</strong> over a window. In Prometheus that means two counters and <code>rate()</code>. Here are the two most common ones. In both, the bottom line counts everything and the top line counts only what was good:</p>
<pre># Availability: non-5xx responses / all responses (exclude health checks)
sum(rate(http_requests_total{job="checkout", route!="/healthz", code!~"5.."}[5m]))
/
sum(rate(http_requests_total{job="checkout", route!="/healthz"}[5m]))

# Latency: requests faster than 300 ms / all requests — straight from histogram buckets
sum(rate(http_request_duration_seconds_bucket{job="checkout", le="0.3"}[5m]))
/
sum(rate(http_request_duration_seconds_count{job="checkout"}[5m]))</pre>
<p>The first excludes health checks, because no user cares about them. The second may look strange: why a bucket, and not <code>histogram_quantile()</code>? Because "p99 &lt; 300 ms" can't be summed into an error budget (the amount of failure that the target allows), and "99% of requests under 300 ms" can. Each request is good or bad, and every bad one takes a bit of the budget. The <code>le</code> counter is also <em>exactly</em> the number of requests that took 0.3 s or less, with no interpolation.</p>
<p>There is a catch: <strong>the threshold must be a bucket boundary</strong>. The default client buckets are <code>.005 .01 .025 .05 .1 .25 .5 1 2.5 5 10</code>, and 0.3 isn't there, so the query above would silently return nothing. Either define buckets that include your thresholds (<code>buckets=[0.05, 0.1, 0.3, 0.5, 1, 2]</code>) or use native histograms, where <code>histogram_fraction(0, 0.3, rate(http_request_duration_seconds[5m]))</code> estimates the ratio.</p>
<blockquote>⚠️ Production tip: decide where you measure. Metrics from the server miss requests that died at the load balancer or never arrived. Many teams take the availability SLI from the LB or ingress (ALB metrics, or <code>nginx_ingress_controller_requests</code> where ingress-nginx still runs), which is closest to what users feel, and keep the service metrics for debugging.</blockquote>
<p>That's one SLI. How do you write it down so that a tool can build the rest?</p>`,
        he: `<p>SLO הוא יעד, למשל 99.9%. המספר שמשווים אליו הוא ה-SLI, והוא תמיד אותו סוג של יחס: <strong>אירועים טובים חלקי אירועים תקפים</strong> (good / valid) על פני חלון זמן. ב-Prometheus זה אומר שני counters ו-<code>rate()</code>. הנה השניים הנפוצים ביותר. בשניהם השורה התחתונה סופרת הכול, והעליונה סופרת רק את מה שהיה טוב:</p>
<pre># Availability: non-5xx responses / all responses (exclude health checks)
sum(rate(http_requests_total{job="checkout", route!="/healthz", code!~"5.."}[5m]))
/
sum(rate(http_requests_total{job="checkout", route!="/healthz"}[5m]))

# Latency: requests faster than 300 ms / all requests — straight from histogram buckets
sum(rate(http_request_duration_seconds_bucket{job="checkout", le="0.3"}[5m]))
/
sum(rate(http_request_duration_seconds_count{job="checkout"}[5m]))</pre>
<p>הראשון לא כולל health checks, כי הם לא מעניינים שום משתמש. השני אולי נראה מוזר: למה bucket ולא <code>histogram_quantile()</code>? כי את "p99 מתחת ל-300 ms" אי אפשר לסכום ל-error budget (כמות הכישלונות שהיעד מרשה), ואת "99% מהבקשות מתחת ל-300 ms" אפשר. כל בקשה היא טובה או רעה, וכל בקשה רעה לוקחת קצת מה-budget. ה-counter עם <code>le</code> הוא גם <em>בדיוק</em> מספר הבקשות שלקחו 0.3 שניות או פחות, בלי אינטרפולציה.</p>
<p>יש כאן מלכודת: <strong>הסף חייב להיות גבול של bucket</strong>. ה-buckets של ברירת המחדל ב-client הם <code>.005 .01 .025 .05 .1 .25 .5 1 2.5 5 10</code>, ואין שם 0.3, ולכן ה-query שלמעלה פשוט לא היה מחזיר כלום. או שתגדיר buckets שכוללים את הספים שלך (<code>buckets=[0.05, 0.1, 0.3, 0.5, 1, 2]</code>), או שתשתמש ב-native histograms, שבהם <code>histogram_fraction(0, 0.3, rate(http_request_duration_seconds[5m]))</code> מעריך את היחס.</p>
<blockquote>⚠️ טיפ לפרודקשן: החלט איפה אתה מודד. metrics מהשרת מפספסים בקשות שמתו ב-load balancer או שלא הגיעו בכלל. הרבה צוותים לוקחים את ה-SLI של availability מה-LB או מה-ingress (metrics של ALB, או <code>nginx_ingress_controller_requests</code> במקום שעדיין מריצים בו ingress-nginx), כי זה הכי קרוב למה שהמשתמש מרגיש, ומשאירים את ה-metrics של ה-service ל-debugging.</blockquote>
<p>זה SLI אחד. איך כותבים אותו כך שכלי יוכל לבנות את השאר?</p>`
      }
    },
    {
      h: { en: "The spec: a few lines that people review", he: "ה-spec: כמה שורות שאנשים עושים להן review" },
      body: {
        en: `<p>There are two formats worth knowing. <strong>OpenSLO</strong> is a vendor-neutral one, in the style of Kubernetes YAML, for services, SLIs, SLOs and alert policies. Tools convert it into Prometheus rules or into the format of a vendor such as Nobl9. Look for four things: the window, the two queries, and the target at the end:</p>
<pre>apiVersion: openslo/v1
kind: SLO
metadata:
  name: checkout-availability
  displayName: Checkout availability
spec:
  service: checkout
  description: "Successful checkout API responses, measured at the ingress"
  budgetingMethod: Occurrences        # or Timeslices
  timeWindow:
    - duration: 28d
      isRolling: true
  indicator:
    metadata: { name: checkout-good-ratio }
    spec:
      ratioMetric:
        counter: true
        good:
          metricSource:
            type: Prometheus
            spec: { query: 'sum(rate(http_requests_total{job="checkout",code!~"5.."}[1m]))' }
        total:
          metricSource:
            type: Prometheus
            spec: { query: 'sum(rate(http_requests_total{job="checkout"}[1m]))' }
  objectives:
    - displayName: good
      target: 0.999</pre>
<p>The queries are the ratio from the previous section, and the rest is a target of 0.999 over a rolling 28 days.</p>
<p><strong>Sloth</strong> has a shorter spec that works only with Prometheus. Two things differ. You give it the <em>error</em> query and not the good one, and you write <code>{{.window}}</code> instead of a time, because Sloth fills in each window that it needs (5m, 30m, 1h, 2h, 6h, 1d, 3d, 30d):</p>
<pre># slos/checkout.yaml
version: "prometheus/v1"
service: "checkout"
labels: { owner: "payments-team", tier: "1" }
slos:
  - name: "requests-availability"
    objective: 99.9
    description: "99.9% of checkout requests return non-5xx over 30 days"
    sli:
      events:
        error_query: sum(rate(http_requests_total{job="checkout",code=~"5.."}[{{.window}}]))
        total_query: sum(rate(http_requests_total{job="checkout"}[{{.window}}]))
    alerting:
      name: CheckoutHighErrorRate
      annotations: { runbook: "https://runbooks.internal/checkout/availability" }
      page_alert:   { labels: { severity: critical, team: payments } }
      ticket_alert: { labels: { severity: warning,  team: payments } }</pre>
<p>This is all that a team writes. Everything in it is a decision: which requests count, how good is good enough, and who gets the page. Two commands check the file and generate the rules:</p>
<pre>$ sloth validate -i ./slos
$ sloth generate -i ./slos/checkout.yaml -o ./rules/checkout.rules.yaml</pre>
<p>What's in the file that came out?</p>`,
        he: `<p>יש שני פורמטים שכדאי להכיר. <strong>OpenSLO</strong> הוא פורמט ניטרלי לספקים, בסגנון YAML של Kubernetes, ל-services, SLIs, SLOs ו-alert policies. כלים ממירים אותו לחוקים של Prometheus או לפורמט של ספק כמו Nobl9. חפש ארבעה דברים: את החלון, את שני ה-queries, ואת היעד בסוף:</p>
<pre>apiVersion: openslo/v1
kind: SLO
metadata:
  name: checkout-availability
  displayName: Checkout availability
spec:
  service: checkout
  description: "Successful checkout API responses, measured at the ingress"
  budgetingMethod: Occurrences        # or Timeslices
  timeWindow:
    - duration: 28d
      isRolling: true
  indicator:
    metadata: { name: checkout-good-ratio }
    spec:
      ratioMetric:
        counter: true
        good:
          metricSource:
            type: Prometheus
            spec: { query: 'sum(rate(http_requests_total{job="checkout",code!~"5.."}[1m]))' }
        total:
          metricSource:
            type: Prometheus
            spec: { query: 'sum(rate(http_requests_total{job="checkout"}[1m]))' }
  objectives:
    - displayName: good
      target: 0.999</pre>
<p>ה-queries הם היחס מהחלק הקודם, והשאר הוא יעד של 0.999 על פני 28 ימים מתגלגלים.</p>
<p>ל-<strong>Sloth</strong> יש spec קצר יותר, שעובד רק עם Prometheus. שני דברים שונים בו. נותנים לו את ה-query של ה<em>שגיאות</em> ולא של הטובים, וכותבים <code>{{.window}}</code> במקום זמן, כי Sloth ממלא בעצמו כל חלון שהוא צריך (5m, 30m, 1h, 2h, 6h, 1d, 3d, 30d):</p>
<pre># slos/checkout.yaml
version: "prometheus/v1"
service: "checkout"
labels: { owner: "payments-team", tier: "1" }
slos:
  - name: "requests-availability"
    objective: 99.9
    description: "99.9% of checkout requests return non-5xx over 30 days"
    sli:
      events:
        error_query: sum(rate(http_requests_total{job="checkout",code=~"5.."}[{{.window}}]))
        total_query: sum(rate(http_requests_total{job="checkout"}[{{.window}}]))
    alerting:
      name: CheckoutHighErrorRate
      annotations: { runbook: "https://runbooks.internal/checkout/availability" }
      page_alert:   { labels: { severity: critical, team: payments } }
      ticket_alert: { labels: { severity: warning,  team: payments } }</pre>
<p>זה כל מה שהצוות כותב. כל דבר כאן הוא החלטה: אילו בקשות נספרות, כמה טוב זה מספיק טוב, ומי מקבל את ה-page. שתי פקודות בודקות את הקובץ ומייצרות את החוקים:</p>
<pre>$ sloth validate -i ./slos
$ sloth generate -i ./slos/checkout.yaml -o ./rules/checkout.rules.yaml</pre>
<p>מה יש בקובץ שיצא?</p>`
      }
    },
    {
      h: { en: "What comes out: rules and burn-rate alerts", he: "מה יוצא: חוקים והתראות burn rate" },
      body: {
        en: `<p>From those ~20 lines Sloth writes three groups of rules. The first records the error ratio for each window, the second keeps track of the budget, and the third holds the alerts. This is a shortened version. In the alerts, find the numbers 14.4 and 6:</p>
<pre>groups:
- name: sloth-slo-sli-recordings-checkout-requests-availability
  rules:
  - record: slo:sli_error:ratio_rate5m
    expr: |
      (sum(rate(http_requests_total{job="checkout",code=~"5.."}[5m])))
      /
      (sum(rate(http_requests_total{job="checkout"}[5m])))
    labels: { sloth_id: checkout-requests-availability, sloth_service: checkout,
              sloth_slo: requests-availability, sloth_window: 5m }
  # ... same for 30m, 1h, 2h, 6h, 1d, 3d, and slo:sli_error:ratio_rate30d

- name: sloth-slo-meta-recordings-checkout-requests-availability
  rules:
  - record: slo:objective:ratio
    expr: vector(0.999)
  - record: slo:error_budget:ratio
    expr: vector(1 - 0.999)
  - record: slo:current_burn_rate:ratio            # error ratio (5m) / budget
  - record: slo:period_burn_rate:ratio             # error ratio (30d) / budget
  - record: slo:period_error_budget_remaining:ratio
    expr: 1 - slo:period_burn_rate:ratio{sloth_id="checkout-requests-availability"}

- name: sloth-slo-alerts-checkout-requests-availability
  rules:
  - alert: CheckoutHighErrorRate
    expr: |
      (
        max(slo:sli_error:ratio_rate5m{sloth_id="checkout-requests-availability"} &gt; (14.4 * 0.001)) without (sloth_window)
        and
        max(slo:sli_error:ratio_rate1h{sloth_id="checkout-requests-availability"} &gt; (14.4 * 0.001)) without (sloth_window)
      )
      or
      (
        max(slo:sli_error:ratio_rate30m{sloth_id="checkout-requests-availability"} &gt; (6 * 0.001)) without (sloth_window)
        and
        max(slo:sli_error:ratio_rate6h{sloth_id="checkout-requests-availability"} &gt; (6 * 0.001)) without (sloth_window)
      )
    labels: { sloth_severity: page, severity: critical, team: payments }
  - alert: CheckoutHighErrorRate
    expr: |   # ticket: 3x over 2h AND 1d,  or  1x over 6h AND 3d
      ...
    labels: { sloth_severity: ticket, severity: warning, team: payments }</pre>
<p>To read them you need one term. The <strong>burn rate</strong> is how fast you use the budget: 1× uses all of it in exactly 30 days. At <strong>14.4×</strong>, one hour takes 2% of the budget, and all of it is gone in ~2 days, so someone is paged. At <strong>6×</strong>, six hours take 5%, and that's also a page. The ticket alerts look for slow leaks: 3× over 1 d and 1× over 3 d, which both take 10%.</p>
<p>Why does each alert check two windows? The long one (1 h) shows that the problem is serious. The short one (<strong>5 m</strong>) shows that it's still happening, so the alert resolves within minutes after the recovery and doesn't keep firing for the rest of the hour.</p>
<p>The numbers come from the Google SRE Workbook. Writing them by hand for 40 SLOs is how the 1.44 from our opening gets to production, and avoiding that is the whole point of generating them.</p>
<p><strong>Pyrra</strong> does the same job with a Kubernetes CRD, and adds a UI that lists every SLO with its remaining budget. This time it's a latency SLO:</p>
<pre>apiVersion: pyrra.dev/v1alpha1
kind: ServiceLevelObjective
metadata:
  name: checkout-latency
  namespace: monitoring
  labels: { prometheus: k8s, role: alert-rules }
spec:
  target: "99"
  window: 28d
  description: "99% of checkout requests complete in under 300 ms"
  indicator:
    latency:
      success: { metric: http_request_duration_seconds_bucket{job="checkout",le="0.3"} }
      total:   { metric: http_request_duration_seconds_count{job="checkout"} }</pre>
<p>The Pyrra operator creates a <code>PrometheusRule</code> next to it, with recording rules like <code>http_request_duration_seconds:burnrate5m</code> and the burn-rate alerts, and prometheus-operator loads it.</p>
<p>All of this counts requests. But some of the forty services don't serve any.</p>`,
        he: `<p>מתוך ~20 השורות האלה Sloth כותב שלוש קבוצות של חוקים. הראשונה שומרת את יחס השגיאות לכל חלון, השנייה עוקבת אחרי ה-budget, והשלישית מכילה את ההתראות. זו גרסה מקוצרת. מצא בהתראות את המספרים 14.4 ו-6:</p>
<pre>groups:
- name: sloth-slo-sli-recordings-checkout-requests-availability
  rules:
  - record: slo:sli_error:ratio_rate5m
    expr: |
      (sum(rate(http_requests_total{job="checkout",code=~"5.."}[5m])))
      /
      (sum(rate(http_requests_total{job="checkout"}[5m])))
    labels: { sloth_id: checkout-requests-availability, sloth_service: checkout,
              sloth_slo: requests-availability, sloth_window: 5m }
  # ... same for 30m, 1h, 2h, 6h, 1d, 3d, and slo:sli_error:ratio_rate30d

- name: sloth-slo-meta-recordings-checkout-requests-availability
  rules:
  - record: slo:objective:ratio
    expr: vector(0.999)
  - record: slo:error_budget:ratio
    expr: vector(1 - 0.999)
  - record: slo:current_burn_rate:ratio            # error ratio (5m) / budget
  - record: slo:period_burn_rate:ratio             # error ratio (30d) / budget
  - record: slo:period_error_budget_remaining:ratio
    expr: 1 - slo:period_burn_rate:ratio{sloth_id="checkout-requests-availability"}

- name: sloth-slo-alerts-checkout-requests-availability
  rules:
  - alert: CheckoutHighErrorRate
    expr: |
      (
        max(slo:sli_error:ratio_rate5m{sloth_id="checkout-requests-availability"} &gt; (14.4 * 0.001)) without (sloth_window)
        and
        max(slo:sli_error:ratio_rate1h{sloth_id="checkout-requests-availability"} &gt; (14.4 * 0.001)) without (sloth_window)
      )
      or
      (
        max(slo:sli_error:ratio_rate30m{sloth_id="checkout-requests-availability"} &gt; (6 * 0.001)) without (sloth_window)
        and
        max(slo:sli_error:ratio_rate6h{sloth_id="checkout-requests-availability"} &gt; (6 * 0.001)) without (sloth_window)
      )
    labels: { sloth_severity: page, severity: critical, team: payments }
  - alert: CheckoutHighErrorRate
    expr: |   # ticket: 3x over 2h AND 1d,  or  1x over 6h AND 3d
      ...
    labels: { sloth_severity: ticket, severity: warning, team: payments }</pre>
<p>כדי לקרוא אותן צריך מושג אחד. ה-<strong>burn rate</strong> הוא המהירות שבה אתה מוציא את ה-budget: קצב של 1 גומר את כולו ב-30 יום בדיוק. בקצב של <strong>פי 14.4</strong>, שעה אחת לוקחת 2% מה-budget והכול נגמר תוך ~יומיים, ולכן מישהו מקבל page. בקצב של <strong>פי 6</strong>, שש שעות לוקחות 5%, וגם זה page. התראות ה-ticket מחפשות דליפות איטיות: פי 3 על פני יום, או פי 1 על פני 3 ימים, ושתיהן לוקחות 10%.</p>
<p>למה כל התראה בודקת שני חלונות? הארוך (שעה) מראה שהבעיה רצינית. הקצר (<strong>5 דקות</strong>) מראה שהיא עדיין קורית, ולכן ההתראה נסגרת תוך דקות אחרי ההתאוששות ולא ממשיכה לצעוק עד סוף השעה.</p>
<p>המספרים מגיעים מה-SRE Workbook של גוגל. לכתוב אותם ביד ל-40 SLOs זו הדרך שבה ה-1.44 מהפתיחה מגיע לפרודקשן, ולהימנע מזה היא כל הסיבה לייצר אותם.</p>
<p><strong>Pyrra</strong> עושה את אותה עבודה עם CRD של Kubernetes, ומוסיף UI שמציג כל SLO עם ה-budget שנשאר לו. הפעם זה SLO של latency:</p>
<pre>apiVersion: pyrra.dev/v1alpha1
kind: ServiceLevelObjective
metadata:
  name: checkout-latency
  namespace: monitoring
  labels: { prometheus: k8s, role: alert-rules }
spec:
  target: "99"
  window: 28d
  description: "99% of checkout requests complete in under 300 ms"
  indicator:
    latency:
      success: { metric: http_request_duration_seconds_bucket{job="checkout",le="0.3"} }
      total:   { metric: http_request_duration_seconds_count{job="checkout"} }</pre>
<p>ה-operator של Pyrra יוצר לידו <code>PrometheusRule</code>, עם recording rules כמו <code>http_request_duration_seconds:burnrate5m</code> ועם התראות ה-burn rate, ו-prometheus-operator טוען אותו.</p>
<p>כל זה סופר בקשות. אבל חלק מארבעים ה-services לא משרתים בקשות בכלל.</p>`
      }
    },
    {
      h: { en: "When there are no requests: batch jobs and queues", he: "כשאין בקשות: batch jobs ותורים" },
      body: {
        en: `<p>A nightly billing job has no error rate that makes sense, and neither does a Kafka consumer. The trick is to ask what their user notices. Nobody cares whether the job returned exit code 0. They care whether the invoices were there in the morning. So the good/total ratio stays, and only the event changes:</p>
<table><tr><th>Workload</th><th>SLI (good / total)</th><th>Example PromQL / signal</th></tr>
<tr><td>Batch job</td><td>runs that finished successfully <em>before the deadline</em> / scheduled runs</td><td><code>increase(job_runs_total{job="billing",result="success",on_time="true"}[30d]) / increase(job_runs_total{job="billing"}[30d])</code></td></tr>
<tr><td>Data freshness</td><td>minutes in which data is fresher than X / all minutes (timeslice)</td><td><code>time() - max(pipeline_last_success_timestamp_seconds{pipeline="orders_dwh"}) &lt; 3600</code></td></tr>
<tr><td>Queue consumer</td><td>messages processed within 5 min of being produced / messages processed</td><td>end-to-end latency histogram with <code>le="300"</code>, or <code>kafka_consumergroup_lag</code> converted to seconds</td></tr>
<tr><td>Correctness</td><td>records passing validation / records processed</td><td>data quality checks emitting good/bad counters</td></tr></table>
<p>Freshness needs a different way to count, because "the data is old" isn't an event. Use a <strong>timeslice</strong> budget (in OpenSLO, <code>budgetingMethod: Timeslices</code>): each minute is good or bad. A monthly target of 99% then allows ~7.2 hours of stale data.</p>
<p>For this to work, the batch job has to publish the time of its last success, through a Pushgateway or a textfile collector. Alert on <code>absent()</code> too, because a job that never runs reports no failures.</p>
<blockquote>💡 Real world: the classic pipeline incident is silent. The job "succeeded" and processed 0 rows, because the export it reads from was empty. Add an SLI for correctness or volume (rows processed against a 7-day baseline), not only "exit code 0".</blockquote>
<p>Now every service can have a spec. Where do forty of them live, and who looks after them?</p>`,
        he: `<p>ל-job לילי של חיובים אין error rate הגיוני, וגם ל-consumer של Kafka אין. הטריק הוא לשאול במה המשתמש שלהם מרגיש. אף אחד לא מתעניין אם ה-job החזיר exit code 0. מעניין אותם אם החשבוניות היו שם בבוקר. לכן היחס good/total נשאר, ורק האירוע משתנה:</p>
<table><tr><th>Workload</th><th>SLI (good / total)</th><th>דוגמה ל-PromQL או לסיגנל</th></tr>
<tr><td>Batch job</td><td>ריצות שהסתיימו בהצלחה <em>לפני ה-deadline</em> / ריצות מתוזמנות</td><td><code>increase(job_runs_total{job="billing",result="success",on_time="true"}[30d]) / increase(job_runs_total{job="billing"}[30d])</code></td></tr>
<tr><td>רעננות data</td><td>דקות שבהן ה-data רענן מ-X / כל הדקות (timeslice)</td><td><code>time() - max(pipeline_last_success_timestamp_seconds{pipeline="orders_dwh"}) &lt; 3600</code></td></tr>
<tr><td>Queue consumer</td><td>הודעות שעובדו תוך 5 דקות מרגע שנוצרו / הודעות שעובדו</td><td>histogram של latency מקצה לקצה עם <code>le="300"</code>, או <code>kafka_consumergroup_lag</code> שהומר לשניות</td></tr>
<tr><td>נכונות</td><td>רשומות שעברו validation / רשומות שעובדו</td><td>בדיקות data quality שמוציאות counters של good/bad</td></tr></table>
<p>רעננות דורשת דרך אחרת לספור, כי "ה-data ישן" הוא לא אירוע. השתמש ב-budget של <strong>timeslice</strong> (ב-OpenSLO זה <code>budgetingMethod: Timeslices</code>): כל דקה היא טובה או רעה. יעד חודשי של 99% מאפשר אז ~7.2 שעות של data לא עדכני.</p>
<p>כדי שזה יעבוד, ה-batch job צריך לפרסם את הזמן של ההצלחה האחרונה שלו, דרך Pushgateway או textfile collector. התרע גם על <code>absent()</code>, כי job שלא רץ בכלל לא מדווח על כישלונות.</p>
<blockquote>💡 מהשטח: התקלה הקלאסית של pipeline היא שקטה. ה-job "הצליח" ועיבד 0 שורות, כי ה-export שהוא קורא ממנו היה ריק. הוסף SLI של נכונות או נפח (שורות שעובדו מול baseline של 7 ימים), לא רק "exit code 0".</blockquote>
<p>עכשיו לכל service יכול להיות spec. איפה חיים ארבעים כאלה, ומי מטפל בהם?</p>`
      }
    },
    {
      h: { en: "Forty SLOs that stay alive", he: "ארבעים SLOs שנשארים בחיים" },
      body: {
        en: `<p>The spec lives next to the service that it describes (or in a central <code>slos</code> repo), and CI does the rest. Follow the steps of the workflow, and notice the fourth:</p>
<pre>checkout/
  slo/
    checkout.sloth.yaml          # the specs (owned by the team, CODEOWNERS)
    error-budget-policy.yaml     # what happens at each budget level
.github/workflows/slo.yaml:
  - sloth validate -i checkout/slo
  - sloth generate -i checkout/slo -o build/rules/
  - promtool check rules build/rules/*.yaml
  - promtool test rules tests/checkout_slo_test.yaml   # unit-test alerts with synthetic series
  - deploy rules (PrometheusRule via GitOps) + provision Grafana dashboard</pre>
<p><code>promtool test rules</code> is a unit test for alerts: you feed it an invented series and check that the page really fires. That's how you would catch a wrong number before the incident does.</p>
<p>The second file in that folder says what happens when the budget runs low. Without it, an SLO is only a chart. Read it as an agreement, because that's what it is:</p>
<pre># error-budget-policy.yaml — agreed by eng + product, versioned, reviewed
slo: checkout-requests-availability
owners: [payments-team]
levels:
  - when: "budget_remaining &gt; 50%"
    actions: ["normal release cadence"]
  - when: "budget_remaining &lt; 25%"
    actions: ["canary-only deploys", "no risky migrations", "reliability item in next sprint"]
  - when: "budget_remaining &lt;= 0"
    actions: ["feature freeze except fixes", "postmortem for top budget consumers", "VP sign-off to override"]
  - when: "single incident &gt; 20% of budget"
    actions: ["mandatory postmortem with P0 action item"]
review: quarterly</pre>
<p>Engineering and product agree on this on a quiet day, so nobody has to argue about a freeze in the middle of an incident.</p>
<p>The same spec also gives you <strong>dashboards</strong>, with one row per SLO: the SLI against the objective, the budget left (30d), the burn rate (1h/6h) and a burn-down line. Sloth and Pyrra come with Grafana dashboards that use their labels, so a new SLO appears without anyone editing JSON.</p>
<p>What a generator can't do is tell you that the target is right. Take 30 minutes per service every <strong>quarter</strong> and ask: did we meet it? Were we paged when users were hurt, and <em>only</em> then? Was there an incident that users felt and the SLO missed, which means a wrong SLI? A target that's 100% met for a year is too loose, or its budget is being wasted. One that's always broken is too tight, or the service needs investment. Change the YAML in a PR, and the history of every SLO becomes auditable.</p>
<p>If you'd rather not run this yourself, there are <strong>managed options</strong>:</p>
<ul><li><strong>Datadog SLOs</strong>: based on metrics (good/total queries), on monitors (their uptime) or on time slices, with burn-rate alerts built in and Terraform support (<code>datadog_service_level_objective</code>).</li>
<li><strong>Grafana SLO</strong> (Grafana Cloud): a wizard, API or Terraform. It generates the recording rules, multi-window burn-rate alerts and dashboards for you.</li>
<li><strong>Nobl9</strong>: reads SLIs from many sources (Prometheus, Datadog, CloudWatch, Splunk...), takes YAML with <code>sloctl apply -f slo.yaml</code>, converts OpenSLO files with <code>sloctl convert openslo</code>, and has strong reports on error-budget policies across teams.</li>
<li><strong>In your cloud or APM:</strong> Google Cloud Monitoring SLOs, AWS CloudWatch Application Signals SLOs, Dynatrace, New Relic service levels.</li></ul>
<p>Back to the forty services. Each team now writes about twenty lines, a reviewer can discuss the target and not the PromQL, and the 14.4 is right everywhere because nobody types it. Remember: write the decision once, and generate the rest. If error budgets are still new to you, start with <a href="#/lesson/rel-error-budgets">the error budgets lesson</a>. For what makes an alert worth waking up for, read <a href="#/lesson/obs-alerting">the alerting lesson</a>.</p>`,
        he: `<p>ה-spec חי ליד ה-service שהוא מתאר (או ב-repo מרכזי בשם <code>slos</code>), וה-CI עושה את השאר. עקוב אחרי הצעדים של ה-workflow, ושים לב לרביעי:</p>
<pre>checkout/
  slo/
    checkout.sloth.yaml          # the specs (owned by the team, CODEOWNERS)
    error-budget-policy.yaml     # what happens at each budget level
.github/workflows/slo.yaml:
  - sloth validate -i checkout/slo
  - sloth generate -i checkout/slo -o build/rules/
  - promtool check rules build/rules/*.yaml
  - promtool test rules tests/checkout_slo_test.yaml   # unit-test alerts with synthetic series
  - deploy rules (PrometheusRule via GitOps) + provision Grafana dashboard</pre>
<p>הפקודה <code>promtool test rules</code> היא unit test להתראות: נותנים לה סדרה מומצאת ובודקים שה-page באמת נשלח. ככה תופסים מספר שגוי לפני שהתקלה תופסת אותו.</p>
<p>הקובץ השני בתיקייה אומר מה קורה כשה-budget מתחיל להיגמר. בלעדיו SLO הוא רק גרף. קרא אותו כהסכם, כי זה מה שהוא:</p>
<pre># error-budget-policy.yaml — agreed by eng + product, versioned, reviewed
slo: checkout-requests-availability
owners: [payments-team]
levels:
  - when: "budget_remaining &gt; 50%"
    actions: ["normal release cadence"]
  - when: "budget_remaining &lt; 25%"
    actions: ["canary-only deploys", "no risky migrations", "reliability item in next sprint"]
  - when: "budget_remaining &lt;= 0"
    actions: ["feature freeze except fixes", "postmortem for top budget consumers", "VP sign-off to override"]
  - when: "single incident &gt; 20% of budget"
    actions: ["mandatory postmortem with P0 action item"]
review: quarterly</pre>
<p>ההנדסה והמוצר מסכימים על זה ביום שקט, וכך אף אחד לא צריך להתווכח על freeze באמצע תקלה.</p>
<p>אותו spec נותן לך גם <strong>dashboards</strong>, עם שורה לכל SLO: ה-SLI מול היעד, ה-budget שנשאר (30 יום), ה-burn rate (בחלונות של 1h וגם 6h) וקו burn-down. Sloth ו-Pyrra מגיעים עם dashboards של Grafana שמשתמשים ב-labels שלהם, ולכן SLO חדש מופיע בלי שמישהו יערוך JSON.</p>
<p>מה ש-generator לא יכול לעשות הוא להגיד לך שהיעד נכון. הקדש 30 דקות לכל service בכל <strong>רבעון</strong> ושאל: עמדנו ביעד? קיבלנו page כשמשתמשים נפגעו, ו<em>רק</em> אז? הייתה תקלה שמשתמשים הרגישו וה-SLO פספס, כלומר ה-SLI שגוי? יעד שעומדים בו ב-100% כבר שנה הוא רופף מדי, או שה-budget שלו מתבזבז. יעד שנשבר כל הזמן הוא הדוק מדי, או שה-service צריך השקעה. שנה את ה-YAML ב-PR, וההיסטוריה של כל SLO הופכת לניתנת לביקורת.</p>
<p>אם אתה מעדיף לא להריץ את זה בעצמך, יש <strong>אפשרויות מנוהלות</strong>:</p>
<ul><li><strong>Datadog SLOs</strong>: מבוססים על metrics (queries של good/total), על monitors (ה-uptime שלהם) או על time slices, עם התראות burn rate מובנות ותמיכה ב-Terraform (<code>datadog_service_level_objective</code>).</li>
<li><strong>Grafana SLO</strong> (Grafana Cloud): אשף, API או Terraform. הוא מייצר בשבילך את ה-recording rules, את התראות ה-burn rate עם כמה חלונות ואת ה-dashboards.</li>
<li><strong>Nobl9</strong>: קורא SLIs מהרבה מקורות (Prometheus, Datadog, CloudWatch, Splunk...), מקבל YAML עם <code>sloctl apply -f slo.yaml</code>, ממיר קבצי OpenSLO עם <code>sloctl convert openslo</code>, ויש לו דוחות חזקים על error-budget policies בין צוותים.</li>
<li><strong>בענן או ב-APM שלך:</strong> SLOs של Google Cloud Monitoring, SLOs של AWS CloudWatch Application Signals, Dynatrace, service levels של New Relic.</li></ul>
<p>בחזרה לארבעים ה-services. כל צוות כותב עכשיו בערך עשרים שורות, מי שעושה review יכול לדון ביעד ולא ב-PromQL, וה-14.4 נכון בכל מקום כי אף אחד לא מקליד אותו. זכור: כותבים את ההחלטה פעם אחת, ומייצרים את השאר. אם error budgets עדיין חדשים לך, התחל ב<a href="#/lesson/rel-error-budgets">שיעור על error budgets</a>. ועל השאלה איזו התראה שווה להתעורר בשבילה, קרא את <a href="#/lesson/obs-alerting">השיעור על alerting</a>.</p>`
      }
    }
  ],
  diagram: `slo/checkout.sloth.yaml  ──PR + review──►  CI
   (good/total, 99.9%, 30d)                │ sloth validate / generate
                                           │ promtool check + test rules
                                           ▼
             PrometheusRule (GitOps) ──► Prometheus
               ├─ slo:sli_error:ratio_rate{5m,30m,1h,2h,6h,1d,3d,30d}
               ├─ slo:period_error_budget_remaining:ratio ──► Grafana SLO dashboard
               └─ alerts: page  (14.4x 1h&5m | 6x 6h&30m)  ──► Alertmanager ──► on-call
                          ticket (3x 1d&2h  | 1x 3d&6h)   ──► Jira`,
  handsOn: [
    { cmd: "docker run --rm -v $PWD:/w ghcr.io/slok/sloth generate -i /w/slos/checkout.yaml -o /w/rules/checkout.rules.yaml",
      what: { en: "Generate recording rules and burn-rate alerts from a Sloth spec; open the output and find the 14.4 / 6 / 3 / 1 factors.", he: "תייצר recording rules והתראות burn-rate מ-spec של Sloth; תפתח את הפלט ותמצא את המקדמים 14.4 / 6 / 3 / 1." } },
    { cmd: "promtool check rules rules/checkout.rules.yaml && promtool test rules tests/checkout_slo_test.yaml",
      what: { en: "Lint the generated rules and unit-test that a synthetic 2% error rate fires the page alert.", he: "תעשה lint ל-rules שנוצרו ובדיקת unit שקצב שגיאות סינתטי של 2% מפעיל את התראת ה-page." } },
    { cmd: `curl -sG http://localhost:9090/api/v1/query --data-urlencode 'query=slo:period_error_budget_remaining:ratio' | jq '.data.result[] | {slo: .metric.sloth_id, remaining: .value[1]}'`,
      what: { en: "Query budget remaining for every SLO straight from Prometheus — the same series the dashboard uses.", he: "תשאל את ה-budget שנשאר לכל SLO ישירות מ-Prometheus — אותה סדרה שה-dashboard משתמש בה." } },
    { cmd: "kubectl get servicelevelobjectives.pyrra.dev -A && kubectl get prometheusrules -n monitoring",
      what: { en: "With Pyrra: list the SLO CRDs and the PrometheusRules the operator generated from them.", he: "עם Pyrra: תציג את ה-CRDs של ה-SLO ואת ה-PrometheusRules שה-operator ייצר מהם." } }
  ],
  mnemonic: {
    en: "\"Spec once, generate everything\": one reviewed YAML → rules, alerts, dashboard. And the magic numbers: 14.4 / 6 page, 3 / 1 ticket.",
    he: "\"Spec פעם אחת, לייצר הכל\": YAML אחד שעבר review ← rules, התראות, dashboard. והמספרים הקסומים: 14.4 / 6 ל-page, 3 / 1 ל-ticket."
  },
  pitfalls: [
    { en: "Latency SLO threshold that isn't a histogram bucket boundary (300 ms with default buckets): the le=\"0.3\" series doesn't exist, so the SLI silently returns nothing. Align buckets with SLO thresholds.", he: "סף של latency SLO שהוא לא גבול של bucket ב-histogram (300 ms עם buckets דיפולטיים): הסדרה le=\"0.3\" לא קיימת, אז ה-SLI מחזיר בשקט כלום. תיישר את ה-buckets לספי ה-SLO." },
    { en: "No traffic = no data = no alert: a ratio of 0/0 is NaN, not an error. Add absent()/low-traffic alerts and synthetic probes for low-volume services.", he: "אין טראפיק = אין data = אין התראה: יחס של 0/0 הוא NaN, לא שגיאה. תוסיף התראות absent() ו-low-traffic ו-probes סינתטיים ל-services עם נפח נמוך." },
    { en: "Hand-editing generated rules: the next generate overwrites them. Change the spec and regenerate in CI.", he: "לערוך ביד rules שנוצרו: ה-generate הבא דורס אותם. תשנה את ה-spec ותייצר מחדש ב-CI." },
    { en: "Defining SLOs nobody owns or reviews: targets drift away from user experience. Put owners in the spec and review quarterly.", he: "להגדיר SLOs שאף אחד לא אחראי עליהם ולא עובר עליהם: היעדים מתרחקים מחוויית המשתמש. תכניס owners ל-spec ותעשה סקירה רבעונית." }
  ],
  interview: [
    { q: { en: "Why define latency SLOs as 'fraction of requests under X ms' rather than 'p99 under X ms'?", he: "למה להגדיר latency SLO כ-'אחוז הבקשות מתחת ל-X ms' ולא כ-'p99 מתחת ל-X ms'?" },
      a: { en: "Because a fraction of good events composes into an error budget and burn rate — every slow request consumes budget, and you can aggregate across instances and windows exactly by summing bucket counters. Percentiles can't be averaged or summed, histogram_quantile interpolates, and 'p99 over 5m' doesn't tell you how much budget you've spent this month.", he: "כי אחוז של good events מתחבר ל-error budget ול-burn rate — כל בקשה איטית צורכת budget, ואפשר לאגד בדיוק על פני instances וחלונות על ידי סכימה של counters של buckets. אי אפשר למצע או לסכום percentiles, histogram_quantile עושה אינטרפולציה, ו-'p99 על 5 דקות' לא אומר לך כמה budget הוצאת החודש." } },
    { q: { en: "Explain the multi-window multi-burn-rate alert and why each window exists.", he: "תסביר את ההתראה מסוג multi-window multi-burn-rate ולמה כל חלון קיים." },
      a: { en: "Page if the error ratio exceeds 14.4× budget over both 1h and 5m (2% of a 30-day budget per hour), or 6× over 6h and 30m (5%); ticket at 3× over 1d+2h and 1× over 3d+6h. The long window gives significance (no paging on a blip); the short window confirms it's still happening, so the alert resolves quickly after recovery. Multiple rates catch both fast outages and slow leaks.", he: "Page אם יחס השגיאות עובר פי 14.4 מה-budget גם על שעה וגם על 5 דקות (2% מ-budget של 30 יום בשעה), או פי 6 על 6 שעות ו-30 דקות (5%); ticket בפי 3 על יום ו-2 שעות ובפי 1 על 3 ימים ו-6 שעות. החלון הארוך נותן מובהקות (לא מעירים על קפיצה רגעית); החלון הקצר מאשר שזה עדיין קורה, כך שההתראה נסגרת מהר אחרי ההתאוששות. כמה קצבים תופסים גם השבתות מהירות וגם דליפות איטיות." } }
  ],
  quiz: [
    { q: { en: "Your latency SLO is '99% of requests under 300 ms', but your histogram uses default buckets. What happens?", he: "ה-latency SLO שלך הוא '99% מהבקשות מתחת ל-300 ms', אבל ה-histogram משתמש ב-buckets דיפולטיים. מה קורה?" },
      options: [
        { en: "Prometheus interpolates the 0.3 bucket automatically", he: "Prometheus עושה אינטרפולציה ל-bucket של 0.3 אוטומטית" },
        { en: "There is no le=\"0.3\" series, so the bucket-based SLI returns no data; you must add 0.3 as a bucket (or use native histograms)", he: "אין סדרה le=\"0.3\", אז ה-SLI שמבוסס על buckets לא מחזיר data; צריך להוסיף 0.3 כ-bucket (או להשתמש ב-native histograms)" },
        { en: "It works but is 10% less accurate", he: "זה עובד אבל פחות מדויק ב-10%" },
        { en: "Sloth rounds it to 0.25", he: "Sloth מעגל את זה ל-0.25" }
      ], answer: 1,
      explain: { en: "Default buckets are .005…10 without 0.3. A selector on a non-existent le value matches nothing. Define buckets at your SLO thresholds.", he: "ה-buckets הדיפולטיים הם .005 עד 10 בלי 0.3. Selector על ערך le שלא קיים לא תופס כלום. תגדיר buckets בספי ה-SLO שלך." } },
    { q: { en: "In the generated page alert, why AND the 1h window with a 5m window?", he: "בהתראת ה-page שנוצרה, למה עושים AND בין חלון של שעה לחלון של 5 דקות?" },
      options: [
        { en: "To page faster", he: "כדי להעיר מהר יותר" },
        { en: "So the alert stops firing within minutes once the problem is fixed, instead of for the rest of the hour", he: "כדי שההתראה תפסיק לירות תוך דקות אחרי שהבעיה תוקנה, במקום עד סוף השעה" },
        { en: "To save Prometheus memory", he: "כדי לחסוך זיכרון ב-Prometheus" },
        { en: "Because Alertmanager requires two conditions", he: "כי Alertmanager דורש שני תנאים" }
      ], answer: 1,
      explain: { en: "The 1h window alone stays above threshold long after recovery. The short window (1/12 of the long one) confirms the burn is still happening.", he: "החלון של שעה לבד נשאר מעל הסף הרבה אחרי ההתאוששות. החלון הקצר (1/12 מהארוך) מאשר שה-burn עדיין קורה." } },
    { q: { en: "Which SLI best fits a nightly ETL that must land data by 06:00?", he: "איזה SLI הכי מתאים ל-ETL לילי שחייב להנחית data עד 06:00?" },
      options: [
        { en: "HTTP 5xx ratio of the ETL's metrics endpoint", he: "יחס ה-5xx של ה-endpoint של ה-metrics של ה-ETL" },
        { en: "CPU utilization of the job", he: "ניצול ה-CPU של ה-job" },
        { en: "Runs that succeed before the deadline / scheduled runs, plus a freshness/volume check", he: "ריצות שמצליחות לפני ה-deadline / ריצות מתוזמנות, ועוד בדיקת רעננות או נפח" },
        { en: "p99 of the job's duration", he: "p99 של משך ה-job" }
      ], answer: 2,
      explain: { en: "Users care that fresh, correct data is there on time. Count on-time successful runs, and add freshness and row-volume checks to catch silent empty runs.", he: "למשתמשים אכפת ש-data רענן ונכון יהיה שם בזמן. סופרים ריצות מוצלחות בזמן, ומוסיפים בדיקות רעננות ונפח שורות כדי לתפוס ריצות ריקות שקטות." } },
    { q: { en: "What is the main advantage of generating SLO rules (Sloth/Pyrra) over writing them by hand?", he: "מה היתרון העיקרי בלייצר rules של SLO (Sloth/Pyrra) לעומת לכתוב אותם ביד?" },
      options: [
        { en: "Generated rules use less CPU", he: "Rules שנוצרו צורכים פחות CPU" },
        { en: "One reviewed spec produces consistent recording rules, burn-rate alerts and dashboards for every SLO, without copy-paste errors", he: "Spec אחד שעבר review מייצר recording rules, התראות burn-rate ו-dashboards עקביים לכל SLO, בלי טעויות של copy-paste" },
        { en: "They remove the need for Prometheus", he: "הם מבטלים את הצורך ב-Prometheus" },
        { en: "They guarantee meeting the SLO", he: "הם מבטיחים עמידה ב-SLO" }
      ], answer: 1,
      explain: { en: "Each SLO needs ~8 windowed recording rules, meta rules and 4 burn-rate conditions. Generating them from a spec in CI keeps them correct and uniform across dozens of services.", he: "כל SLO צריך ~8 recording rules לפי חלונות, meta rules ו-4 תנאי burn-rate. ייצור שלהם מ-spec ב-CI שומר עליהם נכונים ואחידים על פני עשרות services." } }
  ],
  playground: "slo",
  related: ["rel-sli-slo-sla", "rel-error-budgets", "obs-prometheus-deep", "obs-alerting", "obs-metrics"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  ["DataLoader", "architecture", "A per-request batching and memoization utility for GraphQL resolvers: collects load(id) calls in one tick and issues a single batch query, fixing N+1.", "כלי batching ו-memoization לכל request עבור resolver-ים ב-GraphQL: אוסף קריאות load(id) באותו tick ושולח query אחד של batch, וכך פותר N+1.", "arch-graphql-production"],
  ["Persisted query", "architecture", "A GraphQL query registered on the server by hash so clients send only the hash (often via GET); as a build-time allowlist it blocks arbitrary queries and enables CDN caching.", "Query של GraphQL שנרשם בשרת לפי hash כך שהלקוח שולח רק את ה-hash (הרבה פעמים ב-GET); כ-allowlist מזמן ה-build הוא חוסם queries שרירותיים ומאפשר caching ב-CDN.", "arch-graphql-production"],
  ["GraphQL Federation", "architecture", "Splitting one GraphQL graph into team-owned subgraphs composed into a supergraph; a router plans each query and fetches entities across subgraphs by @key.", "פיצול graph אחד של GraphQL ל-subgraph-ים שבבעלות צוותים, שמורכבים ל-supergraph; router מתכנן כל query ומביא ישויות בין subgraph-ים לפי @key.", "arch-graphql-production"],
  ["WebAssembly (Wasm)", "architecture", "A portable, sandboxed binary bytecode format: modules get only linear memory and host functions explicitly imported, and start in microseconds.", "פורמט bytecode בינארי, נייד ומבודד: מודולים מקבלים רק linear memory ופונקציות host שהועברו להם במפורש, ועולים במיקרו-שניות.", "arch-wasm-edge"],
  ["WASI", "architecture", "WebAssembly System Interface: standard, capability-based APIs (files, clocks, sockets, HTTP) for Wasm outside the browser; WASI 0.2 is built on the component model and WIT.", "WebAssembly System Interface: ממשקים סטנדרטיים מבוססי capabilities (קבצים, שעונים, sockets, HTTP) ל-Wasm מחוץ לדפדפן; WASI 0.2 בנוי על ה-component model ועל WIT.", "arch-wasm-edge"],
  ["V8 isolate", "architecture", "A lightweight sandbox inside one V8 process with its own heap; edge platforms like Cloudflare Workers run thousands per process and create one in ~5 ms, avoiding container cold starts.", "Sandbox קל בתוך process אחד של V8 עם heap משלו; פלטפורמות edge כמו Cloudflare Workers מריצות אלפים כאלה ב-process ויוצרות אחד תוך ~5 ms, בלי cold start של container.", "arch-wasm-edge"],
  ["Index-free adjacency", "data", "Native graph storage where each node points directly to its relationships, so each traversal hop is a pointer chase (O(1)) independent of total graph size.", "אחסון graph native שבו כל node מצביע ישירות על ה-relationships שלו, כך שכל hop ב-traversal הוא מעקב אחרי pointer (O(1)) שלא תלוי בגודל ה-graph הכולל.", "db-graph"],
  ["Supernode", "data", "A graph node with a huge number of edges (celebrity, shared IP, default device); traversals through it explode and writes to it contend.", "Node ב-graph עם מספר עצום של קשתות (סלבריטי, IP משותף, מכשיר דיפולטי); traversals שעוברים דרכו מתפוצצים וכתיבות אליו מתחרות.", "db-graph"],
  ["Cypher", "data", "Declarative query language for property graphs (Neo4j, Memgraph, Neptune openCypher) that draws patterns as ASCII art: (a)-[:REL]->(b). Basis for ISO GQL.", "שפת שאילתות דקלרטיבית ל-property graphs (Neo4j, Memgraph, openCypher ב-Neptune) שמציירת דפוסים כ-ASCII art: (a)-[:REL]->(b). הבסיס ל-GQL של ISO.", "db-graph"],
  ["OpenSLO", "observability", "A vendor-neutral YAML specification for SLIs, SLOs and alert policies, so SLOs can be versioned in git and translated to Prometheus rules or vendor tools.", "Specification ניטרלי לספקים ב-YAML ל-SLIs, SLOs ו-alert policies, כך שאפשר לנהל SLOs ב-git ולתרגם אותם ל-rules של Prometheus או לכלים של ספקים.", "obs-slo-as-code"],
  ["Sloth", "observability", "Open-source generator that turns a short SLO spec into Prometheus recording rules (slo:sli_error:ratio_rate*) and multi-window multi-burn-rate alerts.", "Generator בקוד פתוח שהופך spec קצר של SLO ל-recording rules של Prometheus (slo:sli_error:ratio_rate*) ולהתראות multi-window multi-burn-rate.", "obs-slo-as-code"],
  ["Multi-window multi-burn-rate alert", "observability", "SLO alert that fires when the error ratio exceeds a burn-rate factor over both a long and a short window (e.g. 14.4x over 1h and 5m to page), balancing speed, precision and fast reset.", "התראת SLO שיורה כשיחס השגיאות עובר מקדם burn-rate גם בחלון ארוך וגם בחלון קצר (למשל פי 14.4 על שעה ו-5 דקות ל-page), ומאזנת בין מהירות, דיוק ואיפוס מהיר.", "obs-slo-as-code"]
].forEach(([term, track, en, he, lesson]) => INFRA.glossary.push({ term, track, def: { en, he }, lesson }));

// ---------------------------------------------------------------------------
// Scenario: GraphQL query of death
// ---------------------------------------------------------------------------
INFRA.scenarios.push({
  id: "graphql-query-of-death",
  icon: "🕸️",
  title: { en: "The GraphQL query of death", he: "ה-query הקטלני של GraphQL" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "02:40. PagerDuty: 'CheckoutHighErrorRate — burn rate 22x'. Postgres primary CPU is at 100%, the GraphQL gateway's p99 went from 180 ms to 9 s, and the HTTP 5xx graph is... almost flat. What do you look at first?",
        he: "02:40. PagerDuty: 'CheckoutHighErrorRate — burn rate 22x'. ה-CPU של ה-primary של Postgres על 100%, ה-p99 של ה-gateway של GraphQL קפץ מ-180 ms ל-9 שניות, והגרף של HTTP 5xx... כמעט שטוח. על מה אתה מסתכל קודם?"
      },
      data: `gateway  http_5xx_ratio          0.3%
gateway  graphql_errors_ratio    31%   (code=TIMEOUT, DB_POOL_EXHAUSTED)
postgres cpu                      100%  active connections 200/200
deploys in last 24h               none`,
      choices: [
        { label: { en: "Top queries in Postgres (pg_stat_activity) and the gateway's top operations by total time", he: "ה-queries המובילים ב-Postgres (pg_stat_activity) וה-operations המובילים ב-gateway לפי זמן כולל" }, next: "s2", score: 10,
          feedback: { en: "Right: correlate the DB symptom with the GraphQL operation causing it.", he: "נכון: לחבר בין הסימפטום ב-DB ל-operation של GraphQL שגורם לו." } },
        { label: { en: "Restart the gateway Pods, they look stuck", he: "לעשות restart ל-Pod-ים של ה-gateway, הם נראים תקועים" }, next: "s1b", score: -5,
          feedback: { en: "The gateway is waiting on the DB. Restarting it drops in-flight requests and fixes nothing.", he: "ה-gateway מחכה ל-DB. Restart מפיל requests באמצע ולא מתקן כלום." } },
        { label: { en: "Scale the DB to a bigger instance class right away", he: "להגדיל מיד את ה-DB ל-instance class גדול יותר" }, next: "s1b", score: -5,
          feedback: { en: "A resize means a failover and minutes of downtime, before you even know what's eating the CPU.", he: "Resize אומר failover ודקות של downtime, עוד לפני שאתה יודע מה אוכל את ה-CPU." } }
      ]
    },
    s1b: {
      text: {
        en: "10 minutes later the error rate is back at 30% and the budget burn continues. The incident commander asks what's actually hitting the database.",
        he: "אחרי 10 דקות שיעור השגיאות חזר ל-30% וה-budget ממשיך להישרף. ה-incident commander שואל מה בעצם פוגע ב-DB."
      },
      choices: [
        { label: { en: "Go look at pg_stat_activity and the gateway's operation metrics", he: "ללכת להסתכל על pg_stat_activity ועל ה-metrics של ה-operations ב-gateway" }, next: "s2", score: 0,
          feedback: { en: "Better late than never — but you lost 10 minutes of budget.", he: "עדיף מאוחר מאשר אף פעם — אבל הפסדת 10 דקות של budget." } }
      ]
    },
    s2: {
      text: {
        en: "Postgres shows 180 identical queries on customers/orders with huge row counts. The gateway's top operation is an anonymous query you've never seen, from one API key belonging to a partner integration, ~40 req/s.",
        he: "Postgres מראה 180 queries זהים על customers ו-orders עם מספרי שורות ענקיים. ה-operation המוביל ב-gateway הוא query אנונימי שלא ראית אף פעם, מ-API key אחד של אינטגרציה של שותף, ~40 בקשות בשנייה."
      },
      data: `operation        client_key        rps   p50      total_time_share
(anonymous)      partner-acme-42   41    8.7 s    93%
CheckoutPage     web-app           310   45 ms    4%

query {
  customers(first: 500) {
    orders(first: 100) {
      items { product { reviews(first: 100) { author { orders(first: 100) { id } } } } }
    }
  }
}
# depth 9; worst case 500 × 100 × ~5 × 100 × 100 ≈ 2.5 billion nodes`,
      choices: [
        { label: { en: "Block that client key / operation at the gateway (or WAF) immediately, and tell the partner", he: "לחסום מיד את ה-client key או ה-operation ב-gateway (או ב-WAF), ולעדכן את השותף" }, next: "s3", score: 10,
          feedback: { en: "Stop the bleeding with the smallest blast radius: one key, not all traffic.", he: "עוצרים את הדימום עם רדיוס פגיעה הכי קטן: key אחד, לא כל הטראפיק." } },
        { label: { en: "Add a missing index on orders.customer_id first", he: "קודם להוסיף index חסר על orders.customer_id" }, next: "s2b", score: -5,
          feedback: { en: "The index exists. The problem is billions of potential objects per request, not one slow lookup.", he: "ה-index קיים. הבעיה היא מיליארדי אובייקטים פוטנציאליים לכל request, לא חיפוש איטי אחד." } },
        { label: { en: "Turn off the whole GraphQL endpoint until morning", he: "לכבות את כל ה-endpoint של GraphQL עד הבוקר" }, next: "s2b", score: -10,
          feedback: { en: "That takes checkout down for all users to stop one client.", he: "זה מפיל את ה-checkout לכל המשתמשים כדי לעצור לקוח אחד." } }
      ]
    },
    s2b: {
      text: {
        en: "Things got worse or stayed the same. The partner query keeps arriving at 40 req/s.",
        he: "המצב החמיר או נשאר אותו דבר. ה-query של השותף ממשיך להגיע ב-40 בקשות בשנייה."
      },
      choices: [
        { label: { en: "Block the partner key at the gateway", he: "לחסום את ה-key של השותף ב-gateway" }, next: "s3", score: 0,
          feedback: { en: "Correct move, just later than it should have been.", he: "המהלך הנכון, רק מאוחר ממה שהיה צריך." } }
      ]
    },
    s3: {
      text: {
        en: "Key blocked. Within 2 minutes DB CPU drops to 35% and errors return to baseline. But 180 of the heavy queries are still running inside Postgres and holding connections. What now?",
        he: "ה-key נחסם. תוך 2 דקות ה-CPU של ה-DB יורד ל-35% והשגיאות חוזרות ל-baseline. אבל 180 מה-queries הכבדים עדיין רצים בתוך Postgres ומחזיקים connections. מה עכשיו?"
      },
      data: `SELECT pid, now() - query_start AS age, left(query, 60)
FROM pg_stat_activity WHERE state = 'active' AND now() - query_start > interval '30 seconds';
-- 180 rows, ages 40 s .. 6 min`,
      choices: [
        { label: { en: "pg_cancel_backend() the long-running ones, and set statement_timeout for the gateway's DB role", he: "לעשות pg_cancel_backend() לאלה שרצים הרבה זמן, ולהגדיר statement_timeout ל-role של ה-gateway ב-DB" }, next: "s4", score: 10,
          feedback: { en: "Cancel the orphans and make sure the DB never runs a query longer than the client would wait.", he: "מבטלים את היתומים ומוודאים שה-DB אף פעם לא מריץ query יותר זמן ממה שהלקוח יחכה." } },
        { label: { en: "Leave them; they'll finish eventually", he: "להשאיר אותם; הם ייגמרו בסוף" }, next: "s4", score: 0,
          feedback: { en: "They hold connections and I/O for minutes after their clients gave up. A statement_timeout would have killed them.", he: "הם מחזיקים connections ו-I/O לדקות אחרי שהלקוחות שלהם כבר ויתרו. statement_timeout היה הורג אותם." } }
      ]
    },
    s4: {
      text: {
        en: "Stable. The partner says they 'just exported everything in one query'. Tomorrow someone else could do the same. What's the durable fix?",
        he: "יציב. השותף אומר שהם 'רק ייצאו הכל ב-query אחד'. מחר מישהו אחר יכול לעשות את אותו הדבר. מה התיקון העמיד?"
      },
      choices: [
        { label: { en: "Static cost analysis with a budget per request + cost-based rate limits per key, max depth/aliases, mandatory pagination caps, persisted-query allowlist for first-party apps", he: "ניתוח עלות סטטי עם תקציב לכל request ו-rate limit לפי עלות לכל key, מקסימום עומק ו-aliases, תקרות pagination חובה, ו-allowlist של persisted queries לאפליקציות שלך" }, next: "s5", score: 10,
          feedback: { en: "Defense in depth: the server decides what a query may cost before executing it.", he: "הגנה בשכבות: השרת מחליט כמה query יכול לעלות לפני שהוא מריץ אותו." } },
        { label: { en: "A request-count rate limit of 10 req/s per key", he: "Rate limit לפי מספר בקשות של 10 בשנייה לכל key" }, next: "lose", score: -5,
          feedback: { en: "Ten requests of 2.5 billion nodes each still melt the DB. Rate limits must be cost-based.", he: "עשר בקשות של 2.5 מיליארד nodes כל אחת עדיין ממיסות את ה-DB. Rate limits חייבים להיות לפי עלות." } },
        { label: { en: "Disable introspection so partners can't discover the nested fields", he: "לכבות introspection כדי ששותפים לא יגלו את השדות המקוננים" }, next: "lose", score: -5,
          feedback: { en: "Obscurity: the partner already knows the schema from your docs. Introspection off doesn't limit cost.", he: "Security through obscurity: השותף כבר מכיר את ה-schema מהתיעוד שלך. כיבוי introspection לא מגביל עלות." } }
      ]
    },
    s5: {
      text: {
        en: "You roll out cost limits in 'log-only' mode first. What else goes into the postmortem's action items?",
        he: "אתה מוציא את מגבלות העלות קודם במצב 'log-only'. מה עוד נכנס ל-action items של ה-postmortem?"
      },
      data: `cost-limit dry run (24h):
  operations over 5,000 points: 3
    (anonymous) partner-acme-42   est. 2.5e9
    AdminExport  backoffice         12,400   ← legit, needs pagination
    OrdersReport web-app            6,100    ← legit, raise budget or optimize`,
      choices: [
        { label: { en: "Require named operations, alert on GraphQL errors[] by code (not only 5xx), offer partners a bulk-export job API, then enforce limits", he: "לחייב operations עם שם, להתריע על errors[] של GraphQL לפי code (לא רק 5xx), להציע לשותפים API של export כ-job, ואז לאכוף את המגבלות" }, next: "win", score: 10,
          feedback: { en: "You fixed detection, gave the legit use case a proper path, and enforced limits without breaking real clients.", he: "תיקנת את הזיהוי, נתת ל-use case הלגיטימי מסלול נכון, ואכפת מגבלות בלי לשבור לקוחות אמיתיים." } },
        { label: { en: "Enforce the 5,000 limit for everyone immediately", he: "לאכוף מיד את המגבלה של 5,000 על כולם" }, next: "lose", score: -5,
          feedback: { en: "You just broke the back-office export and a web report at 9 AM. Dry-run results exist to be acted on.", he: "הרגע שברת את ה-export של ה-back-office ודוח ב-web ב-9 בבוקר. תוצאות dry run קיימות כדי לפעול לפיהן." } }
      ]
    },
    win: {
      text: {
        en: "Resolved in 14 minutes with 6% of the monthly budget spent. Cost limits are enforced, partners use the export API, and the next anonymous expensive query gets a clean 'QUERY_TOO_COMPLEX' error instead of a page at 3 AM.",
        he: "נפתר תוך 14 דקות עם 6% מה-budget החודשי. מגבלות העלות נאכפות, השותפים משתמשים ב-API של ה-export, וה-query היקר והאנונימי הבא מקבל שגיאת 'QUERY_TOO_COMPLEX' נקייה במקום page ב-3 בלילה."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The fix didn't hold. Two weeks later a different client sends a deep query and the DB melts again — or you broke legitimate clients. GraphQL needs cost-based limits rolled out carefully, plus monitoring on errors[] and per operation.",
        he: "התיקון לא החזיק. שבועיים אחר כך לקוח אחר שולח query עמוק וה-DB נמס שוב — או ששברת לקוחות לגיטימיים. GraphQL צריך מגבלות לפי עלות שמוצאות בזהירות, ועוד מוניטורינג על errors[] ולפי operation."
      },
      end: "lose"
    }
  },
  lessons: ["arch-graphql-production", "pr-rate-limiters", "obs-slo-as-code", "rel-error-budgets"]
});
