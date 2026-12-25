window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// Client, full-stack and QA/SDET gaps: browser security model, accessibility,
// client state & data, E2E automation, test data & environments.

INFRA.lessons.push({
  id: "web-browser-security-model",
  track: "web",
  order: 80,
  icon: "🛡",
  level: 2,
  minutes: 18,
  title: {
    en: "The Browser Security Model: Origins, CORS, Cookies, CSRF and Frames",
    he: "מודל האבטחה של הדפדפן: מקורות, CORS, עוגיות, CSRF ומסגרות"
  },
  tldr: {
    en: "The browser lets any page SEND requests almost anywhere, but only lets it READ responses from its own origin unless the server opts in with CORS. Cookies ride along automatically, which is why CSRF exists and why SameSite, Origin checks and HttpOnly matter. CORS relaxes the browser's rule; it never protects your server.",
    he: "הדפדפן נותן לכל דף לשלוח בקשות כמעט לכל מקום, אבל לקרוא תשובות רק מה-origin שלו, אלא אם השרת מאשר את זה עם CORS. ה-cookies נשלחים אוטומטית עם הבקשה, ולכן קיים CSRF ולכן חשובים SameSite, בדיקת Origin ו-HttpOnly. CORS מקל על החוק של הדפדפן; הוא אף פעם לא מגן על השרת שלך."
  },
  intro: {
    en: `<p>You move the API to its own address, <code>https://api.acme.com</code>, and the frontend stops working. The console says "blocked by CORS policy". Someone in the channel suggests a one-line fix: return whatever origin the request came from. The error disappears, the ticket is closed, and from now on any website your customers visit can read their data.</p>
<p>To see why that line is dangerous, you need to know what the browser protects and what it leaves to you. We'll go through it in order: origins, CORS, cookies, CSRF and frames. By the end you'll be able to fix a CORS error correctly, set a session cookie you can defend in a review, and explain which attack each header stops.</p>`,
    he: `<p>העברת את ה-API לכתובת משלו, <code>https://api.acme.com</code>, וה-frontend הפסיק לעבוד. ב-console כתוב "blocked by CORS policy". מישהו בערוץ מציע תיקון של שורה אחת: להחזיר כל origin שממנו הגיעה הבקשה. השגיאה נעלמת, ה-ticket נסגר, ומעכשיו כל אתר שהלקוחות שלך נכנסים אליו יכול לקרוא את המידע שלהם.</p>
<p>כדי להבין למה השורה הזאת מסוכנת, צריך לדעת על מה הדפדפן מגן ומה הוא משאיר לך. נעבור על זה לפי הסדר: origins, אחר כך CORS, cookies, CSRF ו-frames. בסוף תדע לתקן שגיאת CORS נכון, להגדיר session cookie שתוכל להגן עליו ב-review, ולהסביר איזו התקפה עוצר כל header.</p>`
  },
  analogy: {
    en: "Think of the browser as an apartment building with a strict doorman. Any tenant can mail a letter to any address (send a request), but the doorman only hands you replies addressed to your own apartment (same origin), unless the sender wrote 'OK to deliver to apartment 4B' on the envelope (CORS headers). The trouble: your house keys (cookies) are glued to every letter you send, so a stranger who tricks you into mailing a letter also sends your keys (CSRF).",
    he: "תחשוב על הדפדפן כעל בניין עם שומר קפדן בכניסה. כל דייר יכול לשלוח מכתב לכל כתובת (לשלוח בקשה), אבל השומר מוסר לך רק תשובות שממוענות לדירה שלך (אותו origin), אלא אם השולח כתב על המעטפה 'מותר למסור לדירה 4B' (headers של CORS). הבעיה: מפתחות הבית שלך (ה-cookies) מודבקים לכל מכתב שאתה שולח, אז זר שגורם לך לשלוח מכתב שולח גם את המפתחות שלך (CSRF)."
  },
  sections: [
    {
      h: { en: "Origin vs site, and what the same-origin policy really blocks", he: "ההבדל בין origin ל-site, ומה ה-same-origin policy באמת חוסם" },
      body: {
        en: `<p>Start with two words that get mixed up in interviews and in bug reports. They sound alike, and the browser uses them for different things.</p>
<p>An <strong>origin</strong> is scheme + host + port, for example <code>https://app.acme.com:443</code>. Change any one part and you have a different origin: <code>http://app.acme.com</code>, <code>https://api.acme.com</code> and <code>https://app.acme.com:8443</code> are all cross-origin to it.</p>
<p>A <strong>site</strong> is wider: scheme + registrable domain (called eTLD+1). So <code>https://app.acme.com</code> and <code>https://api.acme.com</code> are the <em>same site</em> (<code>acme.com</code>) but <em>different origins</em>. On the other hand, <code>acme.github.io</code> and <code>evil.github.io</code> are different sites, because <code>github.io</code> is on the Public Suffix List, the list of domains under which anyone can register a name.</p>
<p>The <strong>same-origin policy</strong> and CORS work by origin. <strong>Cookies</strong> (SameSite) and Fetch Metadata work by site. Teams that mix the two end up with "it worked on staging" bugs.</p>
<p>Now to the policy itself. As you read the table, notice which rows are about sending and which are about reading:</p>
<table>
<tr><th>Page at https://app.acme.com wants to…</th><th>Allowed?</th></tr>
<tr><td>Send a form POST or load an &lt;img&gt;/&lt;script&gt; from another origin</td><td>Yes (this is how the web works)</td></tr>
<tr><td>Read the response body of fetch() to another origin</td><td>Only if the server answers with CORS headers</td></tr>
<tr><td>Read the DOM of a cross-origin iframe</td><td>No, never (use postMessage)</td></tr>
<tr><td>Read cookies of another site with document.cookie</td><td>No</td></tr>
</table>
<p>Sending is allowed, reading is not. The same-origin policy protects <strong>the user's data in the browser from other pages</strong>, and it does that by blocking the read. The request itself still reaches your server, with cookies. That one fact explains why CSRF exists, and why CORS is not a firewall for your server.</p>
<p>But our frontend and our API are two different origins that do need to talk. How does the server allow it?</p>`,
        he: `<p>נתחיל משתי מילים שמתבלבלים ביניהן בראיונות ובדיווחי באגים. הן נשמעות דומות, והדפדפן משתמש בכל אחת לדבר אחר.</p>
<p><strong>Origin</strong> הוא scheme + host + port, למשל <code>https://app.acme.com:443</code>. מספיק לשנות חלק אחד כדי לקבל origin אחר: <code>http://app.acme.com</code>, <code>https://api.acme.com</code> ו-<code>https://app.acme.com:8443</code> כולם cross-origin ביחס אליו.</p>
<p><strong>Site</strong> הוא מושג רחב יותר: scheme + הדומיין שאפשר לרשום (נקרא eTLD+1). לכן <code>https://app.acme.com</code> ו-<code>https://api.acme.com</code> הם <em>אותו site</em> (<code>acme.com</code>) אבל <em>origins שונים</em>. לעומת זאת <code>acme.github.io</code> ו-<code>evil.github.io</code> הם sites שונים, כי <code>github.io</code> נמצא ב-Public Suffix List, רשימת הדומיינים שכל אחד יכול לרשום תחתם שם.</p>
<p>ה-<strong>same-origin policy</strong> ו-CORS עובדים לפי origin. ה-<strong>cookies</strong> (SameSite) ו-Fetch Metadata עובדים לפי site. צוותים שמערבבים בין השניים מגיעים לבאגים של "ב-staging זה עבד".</p>
<p>ועכשיו ל-policy עצמו. כשאתה קורא את הטבלה, שים לב אילו שורות מדברות על שליחה ואילו על קריאה:</p>
<table>
<tr><th>דף ב-https://app.acme.com רוצה…</th><th>מותר?</th></tr>
<tr><td>לשלוח form POST או לטעון &lt;img&gt; או &lt;script&gt; מ-origin אחר</td><td>כן (ככה ה-web עובד)</td></tr>
<tr><td>לקרוא את ה-body של תשובת fetch() מ-origin אחר</td><td>רק אם השרת עונה עם headers של CORS</td></tr>
<tr><td>לקרוא את ה-DOM של iframe מ-origin אחר</td><td>אף פעם (משתמשים ב-postMessage)</td></tr>
<tr><td>לקרוא cookies של site אחר דרך document.cookie</td><td>לא</td></tr>
</table>
<p>לשלוח מותר, לקרוא אסור. ה-same-origin policy מגן על <strong>המידע של המשתמש בדפדפן מפני דפים אחרים</strong>, והוא עושה את זה בחסימת הקריאה. הבקשה עצמה עדיין מגיעה לשרת שלך, עם cookies. העובדה הזאת מסבירה גם למה קיים CSRF, וגם למה CORS הוא לא firewall לשרת שלך.</p>
<p>אבל ה-frontend וה-API שלנו הם שני origins שונים שכן צריכים לדבר. איך השרת מאשר את זה?</p>`
      }
    },
    {
      h: { en: "CORS for real: simple requests vs preflight", he: "CORS באמת: בקשות פשוטות מול preflight" },
      body: {
        en: `<p>With CORS (Cross-Origin Resource Sharing): the server tells the browser "this other origin may read my responses". What happens on the wire depends on the kind of request, and there are two paths.</p>
<p>The short path is for a <strong>simple request</strong>: the method is GET, HEAD or POST, it has only safelisted headers, and its <code>Content-Type</code> is one of <code>text/plain</code>, <code>application/x-www-form-urlencoded</code> or <code>multipart/form-data</code>. An HTML form could always send requests like these, so the browser sends it straight away and checks permission only when the answer comes back. Look for the header that names our frontend:</p>
<pre>GET /v1/prices HTTP/1.1
Host: api.acme.com
Origin: https://app.acme.com

HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://app.acme.com
Vary: Origin
Content-Type: application/json</pre>
<p><code>Access-Control-Allow-Origin</code> matches the page's origin, so the JavaScript gets the body. If it didn't match, the server would still have done the work, and the browser would hide the result.</p>
<p>Everything else is a <strong>preflighted request</strong>: for example <code>Content-Type: application/json</code>, an <code>Authorization</code> header, or PUT/DELETE/PATCH. A plain form could never send those, so the browser asks first, with an OPTIONS request that describes what it wants to do:</p>
<pre>OPTIONS /v1/orders HTTP/1.1
Origin: https://app.acme.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: authorization, content-type

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.acme.com
Access-Control-Allow-Methods: GET, POST, PATCH
Access-Control-Allow-Headers: authorization, content-type
Access-Control-Max-Age: 7200
Vary: Origin</pre>
<p>The real POST goes out only if the preflight passes. That costs an extra round trip, so a JSON API on another origin pays 2x latency on the first call. <code>Access-Control-Max-Age</code> lets the browser remember the answer. The default is 5 seconds, Chromium caps it at 7200 (2 h) and Firefox at 86400 (24 h).</p>
<blockquote>💡 Real world: the cheapest CORS fix is no CORS. Serve the API under the same origin (<code>https://app.acme.com/api/*</code>, routed to the backend by the CDN or the ingress) and every preflight disappears. That's one reason the BFF pattern (Backend for Frontend, a small server that belongs to the frontend) is popular.</blockquote>
<p>So far no cookies were involved. A logged-in user changes the rules.</p>`,
        he: `<p>בעזרת CORS (Cross-Origin Resource Sharing): השרת אומר לדפדפן "ה-origin הזה מורשה לקרוא את התשובות שלי". מה עובר ברשת תלוי בסוג הבקשה, ויש שני מסלולים.</p>
<p>המסלול הקצר מיועד ל<strong>בקשה פשוטה</strong>: ה-method הוא GET, HEAD או POST, יש בה רק headers מהרשימה המותרת, וה-<code>Content-Type</code> הוא אחד מ-<code>text/plain</code>, <code>application/x-www-form-urlencoded</code> או <code>multipart/form-data</code>. form של HTML תמיד יכול היה לשלוח בקשות כאלה, ולכן הדפדפן שולח אותה מיד ובודק את ההרשאה רק כשהתשובה חוזרת. חפש את ה-header שמזכיר את ה-frontend שלנו:</p>
<pre>GET /v1/prices HTTP/1.1
Host: api.acme.com
Origin: https://app.acme.com

HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://app.acme.com
Vary: Origin
Content-Type: application/json</pre>
<p>הערך של <code>Access-Control-Allow-Origin</code> תואם ל-origin של הדף, ולכן ה-JavaScript מקבל את ה-body. אם הוא לא היה תואם, השרת עדיין היה עושה את העבודה, והדפדפן היה מסתיר את התוצאה.</p>
<p>כל השאר הן <strong>בקשות עם preflight</strong>: למשל <code>Content-Type: application/json</code>, header של <code>Authorization</code>, או PUT, DELETE ו-PATCH. form רגיל אף פעם לא יכול היה לשלוח כאלה, ולכן הדפדפן שואל קודם, בבקשת OPTIONS שמתארת מה הוא רוצה לעשות:</p>
<pre>OPTIONS /v1/orders HTTP/1.1
Origin: https://app.acme.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: authorization, content-type

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.acme.com
Access-Control-Allow-Methods: GET, POST, PATCH
Access-Control-Allow-Headers: authorization, content-type
Access-Control-Max-Age: 7200
Vary: Origin</pre>
<p>ה-POST האמיתי יוצא רק אם ה-preflight עובר. זה עולה round trip נוסף, כך ש-API של JSON ב-origin אחר משלם פי 2 latency בקריאה הראשונה. בזכות <code>Access-Control-Max-Age</code> הדפדפן זוכר את התשובה. ברירת המחדל היא 5 שניות, ב-Chromium התקרה היא 7200 (שעתיים) וב-Firefox היא 86400 (יממה).</p>
<blockquote>💡 מהשטח: התיקון הכי זול ל-CORS הוא בלי CORS בכלל. מגישים את ה-API תחת אותו origin (נתיב <code>/api/*</code> ב-<code>https://app.acme.com</code> שה-CDN או ה-ingress מנתבים ל-backend), וכל ה-preflights נעלמים. זו אחת הסיבות שתבנית ה-BFF (Backend for Frontend, שרת קטן ששייך ל-frontend) כל כך נפוצה.</blockquote>
<p>עד עכשיו לא היו cookies בסיפור. משתמש מחובר משנה את הכללים.</p>`
      }
    },
    {
      h: { en: "Credentials, the \"*\" trap, and why CORS is not protection", he: "ה-credentials, המלכודת של \"*\", ולמה CORS הוא לא הגנה" },
      body: {
        en: `<p>By default, a cross-origin <code>fetch()</code> doesn't send cookies. If the user has to be recognised, both sides must agree to it explicitly. Here is the exact pair:</p>
<pre>// client
fetch("https://api.acme.com/v1/me", { credentials: "include" });

// server response must have
Access-Control-Allow-Origin: https://app.acme.com   // exact origin, NOT *
Access-Control-Allow-Credentials: true
Vary: Origin</pre>
<p>The comment in the middle is the trap. The browser rejects <code>Access-Control-Allow-Origin: *</code> together with credentials, because "any site may read responses that carry the user's cookies" would turn every logged-in API into a data leak. When developers hit this error, they look for a way around it, and that's where the mistakes start. These are the ones that show up in real code reviews:</p>
<ul>
<li><strong>Reflecting the Origin header blindly</strong> (<code>ACAO = request.headers.origin</code> plus credentials). This is the fix from our opening, and it is "*" with extra steps: <code>https://evil.com</code> can now read <code>/v1/me</code> with the victim's cookies. Use an allow-list.</li>
<li><strong>Regex allow-lists</strong> such as <code>/acme\\.com$/</code>, which also match <code>evilacme.com</code>. Compare full origins.</li>
<li><strong>Allowing <code>null</code></strong>. Sandboxed iframes and <code>file://</code> pages send <code>Origin: null</code>, and an attacker can produce it too.</li>
<li><strong>Forgetting <code>Vary: Origin</code></strong>. A CDN caches the response with the header of origin A and serves it to origin B, which then fails at random.</li>
</ul>
<blockquote>⚠️ Production tip: only <em>browsers</em> enforce CORS. <code>curl</code>, a Python script or an attacker's server ignores it completely. If others must not call an endpoint, protect it with authentication and authorization. A missing CORS header is not access control, and a CORS error in the console usually means that the request already ran on the server.</blockquote>
<p>We now know when cookies travel through <code>fetch()</code>. But the cookie itself also carries rules, and they decide a lot more.</p>`,
        he: `<p>כברירת מחדל, <code>fetch()</code> ל-origin אחר לא שולח cookies. אם צריך לזהות את המשתמש, שני הצדדים חייבים להסכים לזה במפורש. זה הצמד המדויק:</p>
<pre>// client
fetch("https://api.acme.com/v1/me", { credentials: "include" });

// server response must have
Access-Control-Allow-Origin: https://app.acme.com   // exact origin, NOT *
Access-Control-Allow-Credentials: true
Vary: Origin</pre>
<p>ההערה באמצע היא המלכודת. הדפדפן דוחה <code>Access-Control-Allow-Origin: *</code> ביחד עם credentials, כי "כל אתר רשאי לקרוא תשובות שנשלחו עם ה-cookies של המשתמש" היה הופך כל API של משתמש מחובר לדליפת מידע. כשמפתחים נתקלים בשגיאה הזאת הם מחפשים דרך לעקוף אותה, ושם מתחילות הטעויות. אלה שרואים ב-code review אמיתי:</p>
<ul>
<li><strong>החזרה עיוורת של ה-Origin</strong> (<code>ACAO = request.headers.origin</code> ביחד עם credentials). זה התיקון מהפתיחה שלנו, והוא בעצם "*" עם יותר עבודה: עכשיו <code>https://evil.com</code> יכול לקרוא את <code>/v1/me</code> עם ה-cookies של הקורבן. משתמשים ב-allow-list.</li>
<li><strong>Allow-list עם regex</strong> כמו <code>/acme\\.com$/</code>, שמתאים גם ל-<code>evilacme.com</code>. משווים origin מלא.</li>
<li><strong>לאשר את <code>null</code></strong>. iframes עם sandbox ודפי <code>file://</code> שולחים <code>Origin: null</code>, וגם תוקף יכול לייצר את זה.</li>
<li><strong>לשכוח <code>Vary: Origin</code></strong>. ה-CDN שומר ב-cache את התשובה עם ה-header של origin א' ומגיש אותה ל-origin ב', שנכשל בצורה אקראית.</li>
</ul>
<blockquote>⚠️ טיפ מה-production: את CORS אוכפים רק <em>דפדפנים</em>. גם <code>curl</code>, גם סקריפט Python וגם שרת של תוקף מתעלמים ממנו לגמרי. אם אסור שאחרים יקראו ל-endpoint, מגינים עליו עם authentication ו-authorization. header חסר של CORS הוא לא בקרת גישה, ושגיאת CORS ב-console בדרך כלל אומרת שהבקשה כבר רצה בשרת.</blockquote>
<p>עכשיו אנחנו יודעים מתי cookies עוברים דרך <code>fetch()</code>. אבל גם ה-cookie עצמו נושא חוקים, והם קובעים הרבה יותר.</p>`
      }
    },
    {
      h: { en: "Cookies: Secure, HttpOnly, SameSite, prefixes and the third-party story", he: "עוגיות (cookies): הדגלים, ה-prefixes והסיפור של third-party" },
      body: {
        en: `<p>Here is a session cookie you can take to production. It looks like a pile of flags, but each one closes a specific hole:</p>
<pre>Set-Cookie: __Host-sid=9f2c...; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800</pre>
<p>The table explains them one by one, together with the alternatives you'll see in other systems. Pay most attention to the three SameSite values, because they decide when the cookie leaves the browser:</p>
<table>
<tr><th>Attribute</th><th>What it does</th></tr>
<tr><td>Secure</td><td>Sent only over HTTPS. Required for SameSite=None.</td></tr>
<tr><td>HttpOnly</td><td>Invisible to document.cookie, so an XSS cannot read it (it can still USE it by making requests).</td></tr>
<tr><td>SameSite=Strict</td><td>Never sent on cross-site requests, not even when the user clicks a link from email. Safest, but users arrive "logged out".</td></tr>
<tr><td>SameSite=Lax</td><td>Sent on top-level GET navigations from other sites, not on cross-site POST, fetch or iframes. Chromium treats a cookie without SameSite as Lax.</td></tr>
<tr><td>SameSite=None</td><td>Sent everywhere (needed for embeds and some SSO flows). Must be Secure.</td></tr>
<tr><td>__Host- prefix</td><td>Browser accepts it only with Secure, Path=/ and no Domain, so a subdomain cannot overwrite or widen it.</td></tr>
<tr><td>Domain=acme.com</td><td>Shares the cookie with every subdomain. Usually a mistake: one compromised marketing subdomain sees the session.</td></tr>
</table>
<p>For most applications the answer is the cookie at the top: <code>__Host-</code>, Secure, HttpOnly and SameSite=Lax.</p>
<p>That covers your own site. <strong>Third-party cookies</strong>, the cookies of a site embedded inside another site, are a different story. Safari and Firefox block them by default. Chrome dropped its plan to remove them and kept them on by default, but design as if they are gone, because users can block them there too.</p>
<p>If you do have a legitimate embed, such as a chat widget or a map, the answer is <strong>CHIPS</strong>, the <code>Partitioned</code> attribute. The browser keeps a separate cookie jar per top-level site, so the widget works inside <code>shop-a.com</code> and inside <code>shop-b.com</code> but can't follow the user from one to the other:</p>
<pre>Set-Cookie: __Host-widget=abc; Secure; Path=/; SameSite=None; Partitioned</pre>
<p>Notice <code>SameSite=None</code>: an embedded widget is a cross-site case by definition. For the session cookie we chose Lax instead. Is Lax enough to stop another site from acting in the user's name?</p>`,
        he: `<p>הנה session cookie שאפשר לקחת ל-production. זה נראה כמו ערימה של דגלים, אבל כל אחד סוגר חור מסוים:</p>
<pre>Set-Cookie: __Host-sid=9f2c...; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800</pre>
<p>הטבלה מסבירה אותם אחד אחד, ביחד עם החלופות שתראה במערכות אחרות. שים לב במיוחד לשלושת הערכים של SameSite, כי הם קובעים מתי ה-cookie יוצא מהדפדפן:</p>
<table>
<tr><th>Attribute</th><th>מה הוא עושה</th></tr>
<tr><td>Secure</td><td>נשלח רק ב-HTTPS. חובה כשמשתמשים ב-SameSite=None.</td></tr>
<tr><td>HttpOnly</td><td>לא נראה ל-document.cookie, כך ש-XSS לא יכול לקרוא אותו (אבל עדיין יכול להשתמש בו ע"י שליחת בקשות).</td></tr>
<tr><td>SameSite=Strict</td><td>אף פעם לא נשלח בבקשות cross-site, גם לא כשהמשתמש לוחץ על קישור במייל. הכי בטוח, אבל המשתמש מגיע "לא מחובר".</td></tr>
<tr><td>SameSite=Lax</td><td>נשלח בניווט GET ראשי מאתרים אחרים, ולא ב-POST, ב-fetch או ב-iframe שמגיעים מ-site אחר. ב-Chromium, cookie בלי SameSite מתנהג כמו Lax.</td></tr>
<tr><td>SameSite=None</td><td>נשלח לכל מקום (נדרש ל-embeds ולחלק מתהליכי SSO). חייב להיות Secure.</td></tr>
<tr><td>הקידומת __Host-</td><td>הדפדפן מקבל אותו רק עם Secure, עם Path=/ ובלי Domain, כך ש-subdomain לא יכול לדרוס או להרחיב אותו.</td></tr>
<tr><td>Domain=acme.com</td><td>משתף את ה-cookie עם כל ה-subdomains. בדרך כלל טעות: subdomain שיווקי אחד שנפרץ רואה את ה-session.</td></tr>
</table>
<p>לרוב האפליקציות התשובה היא ה-cookie שלמעלה: <code>__Host-</code>, Secure, HttpOnly ו-SameSite=Lax.</p>
<p>זה מכסה את האתר שלך. <strong>Third-party cookies</strong>, כלומר cookies של אתר שמוטמע בתוך אתר אחר, הם סיפור נפרד. Safari ו-Firefox חוסמים אותם כברירת מחדל. ב-Chrome ויתרו על התוכנית להסיר אותם והם נשארו פעילים, אבל כדאי לתכנן כאילו הם כבר לא קיימים, כי גם שם משתמשים יכולים לחסום אותם.</p>
<p>אם יש לך הטמעה לגיטימית, כמו widget של צ'אט או מפה, הפתרון הוא <strong>CHIPS</strong>, ה-attribute שנקרא <code>Partitioned</code>. הדפדפן מחזיק צנצנת cookies נפרדת לכל אתר ראשי, כך שה-widget עובד בתוך <code>shop-a.com</code> וגם בתוך <code>shop-b.com</code>, אבל לא יכול לעקוב אחרי המשתמש ביניהם:</p>
<pre>Set-Cookie: __Host-widget=abc; Secure; Path=/; SameSite=None; Partitioned</pre>
<p>שים לב ל-<code>SameSite=None</code>: widget מוטמע הוא מקרה cross-site מעצם הגדרתו. ל-session cookie בחרנו דווקא ב-Lax. האם Lax מספיק כדי לעצור אתר אחר שפועל בשם המשתמש?</p>`
      }
    },
    {
      h: { en: "CSRF today: SameSite, tokens, Origin and Fetch Metadata", he: "CSRF היום: SameSite, tokens, Origin ו-Fetch Metadata" },
      body: {
        en: `<p>That attack is called CSRF (cross-site request forgery). A page on <code>evil.com</code> makes the victim's browser send a state-changing request to <code>bank.com</code>, and the browser attaches the bank's cookies. The attacker can't read the response, because of the same-origin policy, but doesn't need to: the money already moved.</p>
<p>The basics are in the lesson on <a href="#/lesson/pr-auth">authentication and authorization</a>. Here is the defence in layers, the way it's built in production:</p>
<ol>
<li><strong>SameSite=Lax or Strict</strong> on the session cookie. It kills most cross-site POSTs. It doesn't help against an attack from a <em>sibling subdomain</em>, which is the same site, or when a GET changes state.</li>
<li><strong>Never change state on GET.</strong> Lax still sends cookies when another site navigates the whole page with GET.</li>
<li><strong>Check Origin (or Sec-Fetch-Site) on every unsafe method.</strong> Modern browsers send both, and a page can't forge them. This is what the attack looks like from the server's side, with the rule that stops it:
<pre>POST /transfer HTTP/1.1
Origin: https://evil.com
Sec-Fetch-Site: cross-site
Sec-Fetch-Mode: navigate
Cookie: __Host-sid=...

# server rule: if method not in (GET, HEAD, OPTIONS)
#   and Sec-Fetch-Site not in (same-origin, none) -> 403</pre></li>
<li><strong>A CSRF token</strong> (synchronizer or signed double-submit) for apps that must support old clients or cookie-based cross-site flows. Django, Rails, Spring Security and ASP.NET do this out of the box, so don't disable it "because the SPA broke".</li>
</ol>
<p>So Lax alone isn't enough, but Lax with an Origin check is a strong pair. One question usually comes up here: why not skip cookies and keep the token in <code>localStorage</code>?</p>
<p>A bearer token in <code>localStorage</code> is immune to CSRF, because nothing is sent automatically. But any XSS (attacker's script running in your page) can read it and ship it out, to be used from anywhere. With an HttpOnly cookie it's the other way round: XSS can't steal it, but it needs CSRF defences.</p>
<p>The usual senior answer is an HttpOnly <code>__Host-</code> cookie, SameSite and an Origin check, plus a BFF that keeps the OAuth tokens on the server. XSS hurts both models, because the script can always act as the user while the page is open. So CSP, the header that limits which scripts may run, still matters.</p>
<p>All of these attacks go through requests. A few remaining ones go through the page itself.</p>`,
        he: `<p>להתקפה הזאת קוראים CSRF (cross-site request forgery). דף ב-<code>evil.com</code> גורם לדפדפן של הקורבן לשלוח ל-<code>bank.com</code> בקשה שמשנה מצב, והדפדפן מצרף את ה-cookies של הבנק. התוקף לא יכול לקרוא את התשובה, בגלל ה-same-origin policy, אבל הוא גם לא צריך: הכסף כבר עבר.</p>
<p>הבסיס נמצא בשיעור על <a href="#/lesson/pr-auth">אימות והרשאות</a>. זו ההגנה בשכבות, כמו שבונים אותה ב-production:</p>
<ol>
<li><strong>SameSite=Lax או Strict</strong> על ה-session cookie. זה הורג את רוב ה-POST-ים שמגיעים מ-site אחר. זה לא עוזר נגד התקפה מ-<em>subdomain שכן</em>, שהוא אותו site, ולא כש-GET משנה מצב.</li>
<li><strong>אף פעם לא משנים מצב ב-GET.</strong> גם Lax שולח cookies כשאתר אחר מנווט את כל הדף ב-GET.</li>
<li><strong>בודקים Origin (או Sec-Fetch-Site) בכל method לא בטוח.</strong> דפדפנים מודרניים שולחים את שניהם, ודף לא יכול לזייף אותם. ככה ההתקפה נראית מהצד של השרת, עם הכלל שעוצר אותה:
<pre>POST /transfer HTTP/1.1
Origin: https://evil.com
Sec-Fetch-Site: cross-site
Sec-Fetch-Mode: navigate
Cookie: __Host-sid=...

# server rule: if method not in (GET, HEAD, OPTIONS)
#   and Sec-Fetch-Site not in (same-origin, none) -> 403</pre></li>
<li><strong>CSRF token</strong> (synchronizer או double-submit חתום) לאפליקציות שחייבות לתמוך בלקוחות ישנים או בתהליכי cross-site שמבוססים על cookies. Django, Rails, Spring Security וגם ASP.NET עושים את זה מהקופסה, אז אל תכבה את זה "כי ה-SPA נשבר".</li>
</ol>
<p>כלומר Lax לבד לא מספיק, אבל Lax עם בדיקת Origin הם צמד חזק. כאן עולה בדרך כלל שאלה: למה לא לוותר על cookies ולשמור את ה-token ב-<code>localStorage</code>?</p>
<p>token מסוג bearer ב-<code>localStorage</code> חסין ל-CSRF, כי שום דבר לא נשלח אוטומטית. אבל כל XSS (סקריפט של תוקף שרץ בתוך הדף שלך) יכול לקרוא אותו ולשלוח אותו החוצה, לשימוש מכל מקום. עם cookie שהוא HttpOnly זה הפוך: XSS לא יכול לגנוב אותו, אבל הוא צריך הגנות CSRF.</p>
<p>התשובה המקובלת ברמת senior: cookie מסוג <code>__Host-</code> עם HttpOnly, SameSite ובדיקת Origin, ועוד BFF שמחזיק את ה-OAuth tokens בצד השרת. XSS פוגע בשני המודלים, כי הסקריפט תמיד יכול לפעול בשם המשתמש כל עוד הדף פתוח. לכן CSP, ה-header שמגביל אילו סקריפטים רצים, עדיין חשוב.</p>
<p>כל ההתקפות האלה עוברות דרך בקשות. נשארו כמה שעוברות דרך הדף עצמו.</p>`
      }
    },
    {
      h: { en: "Frames, Subresource Integrity and Trusted Types", he: "מסגרות (frames), בדיקת שלמות של קבצים (SRI) ו-Trusted Types" },
      body: {
        en: `<p>Four browser controls close the remaining doors. The full set of headers (CSP, HSTS) is in the lesson on <a href="#/lesson/frontend-production">shipping a frontend</a>. Here we only look at what each control is for.</p>
<p>The first attack is <strong>clickjacking</strong>. <code>evil.com</code> loads your "Delete account" page in an invisible iframe and places it over a "Win a prize" button, so the user clicks your button without seeing it. The fix is to say who may frame you: <code>Content-Security-Policy: frame-ancestors 'self'</code> (or <code>'none'</code>). <code>X-Frame-Options: DENY</code> is the older equivalent. If partners must embed you, list their origins explicitly.</p>
<p>When you do work with iframes, they <strong>talk through <code>postMessage</code></strong>. Always check <code>event.origin</code> when you receive a message, and always pass a target origin when you send one (never <code>"*"</code> with secrets).</p>
<p><strong>Subresource Integrity</strong> (SRI) handles files you load from someone else. You pin the file to a hash, and a compromised CDN can't swap it for another one:</p>
<pre>&lt;script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"
        integrity="sha384-...base64..." crossorigin="anonymous"&gt;&lt;/script&gt;</pre>
<p>If the content doesn't match the <code>integrity</code> value, the browser refuses to run the file. Generate the hash with <code>openssl dgst -sha384 -binary file.js | openssl base64 -A</code>. This works only for versioned URLs whose content never changes.</p>
<p><strong>Trusted Types</strong> goes after DOM XSS, which happens when a string reaches a "sink" such as <code>innerHTML</code> or <code>eval</code>. With <code>Content-Security-Policy: require-trusted-types-for 'script'</code>, the browser throws when it gets a raw string there. It accepts only values created by a policy that was reviewed, for example one that runs DOMPurify. For years this was Chromium-only, and it's now available in all major engines. Start in Report-Only mode.</p>
<blockquote>💡 Real world: Google enforces Trusted Types across many of its products and reports that DOM XSS largely disappeared in the apps that adopted it, because the number of places that create HTML shrinks from "everywhere" to a few reviewed policies.</blockquote>
<p>Back to the broken frontend from the beginning. The right fix was an exact allow-list with <code>Vary: Origin</code>, or better, serving the API under the app's own origin so that CORS isn't needed. Remember three things: the browser blocks reading and not sending, cookies follow the site while CORS follows the origin, and authorization always lives on the server. To see these cookies at work in a full login, continue with <a href="#/lesson/flow-login-sso">login end to end</a>.</p>`,
        he: `<p>ארבע בקרות של הדפדפן סוגרות את הדלתות שנשארו. הסט המלא של ה-headers (CSP וגם HSTS) נמצא בשיעור על <a href="#/lesson/frontend-production">שחרור frontend לפרודקשן</a>. כאן נראה רק בשביל מה קיימת כל בקרה.</p>
<p>ההתקפה הראשונה היא <strong>clickjacking</strong>. האתר <code>evil.com</code> טוען את דף "מחק חשבון" שלך ב-iframe שקוף ומניח אותו מעל כפתור "זכית בפרס", כך שהמשתמש לוחץ על הכפתור שלך בלי לראות אותו. התיקון הוא להגיד מי רשאי להטמיע אותך: <code>Content-Security-Policy: frame-ancestors 'self'</code> (או <code>'none'</code>). המקבילה הישנה היא <code>X-Frame-Options: DENY</code>. אם שותפים חייבים להטמיע אותך, רשום את ה-origins שלהם במפורש.</p>
<p>כשאתה כן עובד עם iframes, הם <strong>מדברים דרך <code>postMessage</code></strong>. תמיד בודקים את <code>event.origin</code> כשמקבלים הודעה, ותמיד מעבירים target origin כששולחים (אף פעם לא <code>"*"</code> כשיש סודות).</p>
<p><strong>Subresource Integrity</strong> (בקיצור SRI) מטפל בקבצים שאתה טוען ממישהו אחר. נועלים את הקובץ על hash, ו-CDN שנפרץ לא יכול להחליף אותו באחר:</p>
<pre>&lt;script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"
        integrity="sha384-...base64..." crossorigin="anonymous"&gt;&lt;/script&gt;</pre>
<p>אם התוכן לא תואם לערך של <code>integrity</code>, הדפדפן מסרב להריץ את הקובץ. את ה-hash מייצרים עם <code>openssl dgst -sha384 -binary file.js | openssl base64 -A</code>. זה עובד רק עם URL שיש בו גרסה ושהתוכן שלו לא משתנה לעולם.</p>
<p><strong>Trusted Types</strong> מטפל ב-DOM XSS, שקורה כשמחרוזת מגיעה ל-"sink" כמו <code>innerHTML</code> או <code>eval</code>. עם <code>Content-Security-Policy: require-trusted-types-for 'script'</code> הדפדפן זורק שגיאה כשמגיעה לשם מחרוזת גולמית. הוא מקבל רק ערכים שיצרה policy שעברה review, למשל כזאת שמריצה DOMPurify. במשך שנים זה היה רק ב-Chromium, והיום זה זמין בכל המנועים הגדולים. מתחילים במצב Report-Only.</p>
<blockquote>💡 מהשטח: Google אוכפת Trusted Types בהרבה מהמוצרים שלה ומדווחת ש-DOM XSS כמעט נעלם באפליקציות שאימצו את זה, כי מספר המקומות שמייצרים HTML יורד מ"כל מקום" לכמה policies שעברו review.</blockquote>
<p>נחזור ל-frontend השבור מההתחלה. התיקון הנכון היה allow-list מדויק עם <code>Vary: Origin</code>, או עדיף מזה, להגיש את ה-API תחת ה-origin של האפליקציה כך שלא צריך CORS. זכור שלושה דברים: הדפדפן חוסם קריאה ולא שליחה, cookies הולכים לפי site ו-CORS לפי origin, וה-authorization תמיד נמצא בשרת. כדי לראות את ה-cookies האלה בתוך login שלם, המשך אל <a href="#/lesson/flow-login-sso">Login מקצה לקצה</a>.</p>`
      }
    }
  ],
  diagram: `page https://app.acme.com
   |
   | fetch(PUT https://api.acme.com/orders, JSON, credentials)
   v
[browser] --OPTIONS (Origin, Access-Control-Request-*)--> [api.acme.com]
          <--204 (Allow-Origin: app.acme.com, Allow-Credentials: true, Max-Age)--
   |
   | preflight OK? -> send real request WITH cookies (SameSite allows same-site)
   v
[browser] --PUT + Cookie: __Host-sid--------------------> [api.acme.com]
          <--200 + Access-Control-Allow-Origin------------
   |
   | ACAO matches page origin? -> JS may read body : JS gets "CORS error"
   v                            (the server already did the work either way)`,
  handsOn: [
    {
      cmd: "curl -si -X OPTIONS https://api.example.com/v1/orders -H \"Origin: https://app.example.com\" -H \"Access-Control-Request-Method: POST\" -H \"Access-Control-Request-Headers: authorization, content-type\"",
      what: {
        en: "Replay the browser's preflight by hand. Check Access-Control-Allow-Origin is the exact origin, that Allow-Headers lists what you send, that Max-Age is set and that Vary: Origin is present.",
        he: "מריצים ידנית את ה-preflight של הדפדפן. בודקים ש-Access-Control-Allow-Origin הוא ה-origin המדויק, ש-Allow-Headers כולל את מה ששולחים, ש-Max-Age מוגדר ושיש Vary: Origin."
      }
    },
    {
      cmd: "curl -si https://api.example.com/v1/me -H \"Origin: https://evil.example\" | grep -i access-control",
      what: {
        en: "Test for the reflected-origin bug: if the response echoes https://evil.example with Allow-Credentials: true, any site can read logged-in data.",
        he: "בודקים את הבאג של החזרת origin: אם התשובה מחזירה את https://evil.example ביחד עם Allow-Credentials: true, כל אתר יכול לקרוא מידע של משתמש מחובר."
      }
    },
    {
      cmd: "curl -sI https://app.example.com/login | grep -iE \"set-cookie|content-security-policy|x-frame-options\"",
      what: {
        en: "Audit the session cookie attributes (Secure, HttpOnly, SameSite, __Host-) and the framing policy in one line.",
        he: "בודקים בשורה אחת את ה-attributes של ה-session cookie (Secure, HttpOnly, SameSite, __Host-) ואת מדיניות ה-framing."
      }
    },
    {
      cmd: "openssl dgst -sha384 -binary vendor.min.js | openssl base64 -A",
      what: {
        en: "Produce the value for an integrity=\"sha384-...\" attribute (Subresource Integrity).",
        he: "מייצרים את הערך ל-attribute של integrity=\"sha384-...\" (Subresource Integrity)."
      }
    }
  ],
  mnemonic: {
    en: "SOP blocks READING, not SENDING. CORS opens reading for browsers only. Cookies follow the SITE, CORS follows the ORIGIN. \"*\" and credentials never mix.",
    he: "ה-SOP חוסם קריאה, לא שליחה. CORS פותח קריאה, רק לדפדפנים. Cookies הולכים לפי site, ו-CORS לפי origin. \"*\" ו-credentials לא הולכים ביחד."
  },
  pitfalls: [
    {
      en: "\"Fixing\" a CORS error by reflecting any Origin with Allow-Credentials: true. It makes the error disappear and opens a cross-site data leak. Use an exact allow-list per environment.",
      he: "\"לתקן\" שגיאת CORS ע\"י החזרה של כל Origin ביחד עם Allow-Credentials: true. השגיאה נעלמת ונפתחת דליפת מידע בין אתרים. משתמשים ב-allow-list מדויק לכל סביבה."
    },
    {
      en: "Treating CORS as server protection. The request already ran; curl ignores CORS. Authorization lives on the server.",
      he: "להתייחס ל-CORS כהגנה על השרת. הבקשה כבר רצה, ו-curl מתעלם מ-CORS. ה-authorization נמצא בשרת."
    },
    {
      en: "Setting Domain=.acme.com on the session cookie \"so SSO works\". Every subdomain, including a forgotten WordPress, now receives the session. Prefer __Host- cookies and a proper SSO flow.",
      he: "להגדיר Domain=.acme.com על ה-session cookie \"כדי שה-SSO יעבוד\". עכשיו כל subdomain, כולל WordPress שנשכח, מקבל את ה-session. עדיף cookies מסוג __Host- ותהליך SSO אמיתי."
    },
    {
      en: "Assuming SameSite=Lax ends CSRF. It does not stop same-site attacks from a sibling subdomain, nor state changes on GET.",
      he: "להניח ש-SameSite=Lax סוגר את CSRF. הוא לא עוצר התקפות מ-subdomain שכן באותו site, ולא שינויי מצב ב-GET."
    }
  ],
  interview: [
    {
      q: { en: "(Junior) The console shows a CORS error. Where is the bug, client or server?", he: "(Junior) ב-console יש שגיאת CORS. איפה הבאג, בלקוח או בשרת?" },
      a: {
        en: "Almost always the server's response headers: the browser asked (maybe with an OPTIONS preflight) and the API did not answer with a matching Access-Control-Allow-Origin, or did not allow a header/method the client sends. I open the Network tab, look at the preflight and the response headers, and fix the server's allow-list. Or I avoid CORS entirely by serving the API under the same origin.",
        he: "כמעט תמיד ב-headers של התשובה מהשרת: הדפדפן שאל (אולי עם preflight של OPTIONS) וה-API לא ענה עם Access-Control-Allow-Origin מתאים, או לא אישר header או method שהלקוח שולח. אני פותח את לשונית Network, מסתכל על ה-preflight ועל ה-headers של התשובה, ומתקן את ה-allow-list בשרת. או שאני נמנע מ-CORS לגמרי ע\"י הגשת ה-API תחת אותו origin."
      }
    },
    {
      q: { en: "(Mid) Why does adding Content-Type: application/json suddenly double the latency of a cross-origin call?", he: "(Mid) למה הוספת Content-Type: application/json פתאום מכפילה את ה-latency של קריאה ל-origin אחר?" },
      a: {
        en: "JSON is not a CORS-safelisted content type, so the request becomes preflighted: the browser sends OPTIONS first and waits. Fixes: Access-Control-Max-Age (up to 2 h in Chromium) so the preflight is cached, fewer distinct URLs (the cache is per URL), or same-origin routing through the CDN or a BFF so there is no preflight at all.",
        he: "JSON הוא לא content type מהרשימה המותרת של CORS, ולכן הבקשה צריכה preflight: הדפדפן שולח קודם OPTIONS ומחכה. התיקונים: Access-Control-Max-Age (עד שעתיים ב-Chromium) כדי שה-preflight יישמר ב-cache, פחות URL-ים שונים (ה-cache הוא לכל URL), או ניתוב באותו origin דרך ה-CDN או BFF, כך שאין preflight בכלל."
      }
    },
    {
      q: { en: "(Senior) Design the session and CSRF strategy for app.acme.com + api.acme.com with an SPA and a mobile app.", he: "(Senior) תתכנן את אסטרטגיית ה-session וה-CSRF עבור app.acme.com ו-api.acme.com עם SPA ואפליקציית מובייל." },
      a: {
        en: "Web: route /api on the app origin (BFF or CDN path) so it's same-origin; session in a __Host- cookie with Secure, HttpOnly, SameSite=Lax; server rejects unsafe methods whose Sec-Fetch-Site/Origin is not same-origin; framework CSRF tokens kept for defence in depth; no state change on GET; strict CSP against XSS. Mobile: OAuth with PKCE, short-lived access tokens in the OS keychain, refresh tokens rotated; no cookies, so no CSRF. The API supports both auth styles but the cookie path only accepts same-origin requests.",
        he: "ב-web: מנתבים את /api תחת ה-origin של האפליקציה (BFF או נתיב ב-CDN) כך שזה אותו origin; ה-session ב-cookie מסוג __Host- עם Secure, HttpOnly ו-SameSite=Lax; השרת דוחה methods לא בטוחים כש-Sec-Fetch-Site או Origin לא מאותו origin; משאירים CSRF tokens של ה-framework כהגנה נוספת; אין שינוי מצב ב-GET; ו-CSP קפדני נגד XSS. במובייל: OAuth עם PKCE, access tokens קצרים ב-keychain של מערכת ההפעלה, ו-refresh tokens שמתחלפים; אין cookies ולכן אין CSRF. ה-API תומך בשתי השיטות, אבל המסלול עם cookie מקבל רק בקשות מאותו origin."
      }
    },
    {
      q: { en: "(Senior) Product wants our widget embedded on customer sites with the user logged in. What breaks and what do you do?", he: "(Senior) המוצר רוצה שה-widget שלנו יוטמע באתרי לקוחות כשהמשתמש מחובר. מה נשבר ומה עושים?" },
      a: {
        en: "Inside a customer's page our cookies are third-party: Safari and Firefox block them, and users can block them in Chrome. Options: Partitioned (CHIPS) cookies with SameSite=None; Secure, accepting that the login is per embedding site; a popup-based login with postMessage handing a short-lived token to the iframe (validate event.origin); or the Storage Access API where a shared login is essential. Also set frame-ancestors to an allow-list of customer origins instead of '*'.",
        he: "בתוך הדף של הלקוח ה-cookies שלנו הם third-party: Safari ו-Firefox חוסמים אותם, ומשתמשים יכולים לחסום אותם גם ב-Chrome. האפשרויות: cookies מסוג Partitioned (CHIPS) עם SameSite=None; Secure, ולקבל שה-login נפרד לכל אתר שמטמיע; login בחלון popup עם postMessage שמעביר token קצר ל-iframe (בודקים event.origin); או Storage Access API כשחייבים login משותף. בנוסף מגדירים frame-ancestors עם allow-list של ה-origins של הלקוחות ולא '*'."
      }
    },
    {
      q: { en: "(Principal) How do you make browser security a platform property instead of every team's homework?", he: "(Principal) איך הופכים את אבטחת הדפדפן לתכונה של הפלטפורמה במקום שיעורי בית של כל צוות?" },
      a: {
        en: "Put the defaults where teams can't forget them: the edge/ingress adds the security headers (CSP in report-only then enforce, frame-ancestors, HSTS); a shared middleware library does session cookies, Origin/Fetch-Metadata checks and the CORS allow-list from config, never hand-written; CI runs a header and cookie audit against each preview URL; Trusted Types and CSP reports flow to one dashboard with an owner. Exceptions (an embeddable widget, a public API with '*' and no credentials) go through a short design review. Measure: number of services on the shared middleware, CSP violation trend, findings per pentest.",
        he: "שמים את ברירות המחדל במקום שאי אפשר לשכוח אותן: ה-edge או ה-ingress מוסיפים את ה-security headers (CSP קודם ב-report-only ואז אכיפה, frame-ancestors, HSTS); ספריית middleware משותפת מטפלת ב-session cookies, בבדיקות Origin ו-Fetch Metadata וב-allow-list של CORS מתוך config, אף פעם לא בקוד שנכתב ידנית; ה-CI מריץ בדיקת headers ו-cookies על כל URL של preview; דיווחי Trusted Types ו-CSP מגיעים ל-dashboard אחד עם בעלים. חריגים (widget להטמעה, API ציבורי עם '*' בלי credentials) עוברים design review קצר. מודדים: כמה שירותים על ה-middleware המשותף, מגמת הפרות CSP, וממצאים בכל pentest."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Which pair is same-site but cross-origin?", he: "איזה זוג הוא אותו site אבל origin שונה?" },
      options: [
        { en: "https://app.acme.com and https://api.acme.com", he: "https://app.acme.com ו-https://api.acme.com" },
        { en: "https://acme.github.io and https://evil.github.io", he: "https://acme.github.io ו-https://evil.github.io" },
        { en: "https://app.acme.com and https://app.acme.com/settings", he: "https://app.acme.com ו-https://app.acme.com/settings" },
        { en: "https://acme.com and https://acme.org", he: "https://acme.com ו-https://acme.org" }
      ],
      answer: 0,
      explain: {
        en: "Both share the registrable domain acme.com (same site) but the hosts differ (different origin). github.io is a public suffix, so those are different sites; a path does not change the origin.",
        he: "לשניהם אותו דומיין רשום, acme.com (אותו site), אבל ה-host שונה (origin שונה). github.io הוא public suffix ולכן אלה sites שונים; ונתיב לא משנה את ה-origin."
      }
    },
    {
      q: { en: "Your API returns Access-Control-Allow-Origin: * and the SPA calls it with credentials: \"include\". What happens?", he: "ה-API מחזיר Access-Control-Allow-Origin: * וה-SPA קורא לו עם credentials: \"include\". מה קורה?" },
      options: [
        { en: "It works; * covers every origin", he: "זה עובד; * מכסה כל origin" },
        { en: "The browser blocks JS from reading the response; credentialed requests need the exact origin", he: "הדפדפן חוסם מה-JS לקרוא את התשובה; בקשה עם credentials צריכה את ה-origin המדויק" },
        { en: "The server rejects the request with 403", he: "השרת דוחה את הבקשה עם 403" },
        { en: "The browser drops the cookies but returns the data", he: "הדפדפן מוריד את ה-cookies אבל מחזיר את המידע" }
      ],
      answer: 1,
      explain: {
        en: "With credentials the browser requires an exact Access-Control-Allow-Origin plus Access-Control-Allow-Credentials: true. The server did receive and process the request; only the read is blocked.",
        he: "כשיש credentials הדפדפן דורש Access-Control-Allow-Origin מדויק וגם Access-Control-Allow-Credentials: true. השרת כן קיבל ועיבד את הבקשה; רק הקריאה נחסמת."
      }
    },
    {
      q: { en: "Which header combination best stops a hostile site from embedding your settings page in an invisible iframe?", he: "איזה header הכי טוב עוצר אתר עוין מלהטמיע את דף ההגדרות שלך ב-iframe שקוף?" },
      options: [
        { en: "Access-Control-Allow-Origin: https://app.acme.com", he: "Access-Control-Allow-Origin: https://app.acme.com" },
        { en: "Set-Cookie with SameSite=None", he: "Set-Cookie עם SameSite=None" },
        { en: "Content-Security-Policy: frame-ancestors 'self'", he: "Content-Security-Policy: frame-ancestors 'self'" },
        { en: "Subresource Integrity on every script", he: "Subresource Integrity על כל script" }
      ],
      answer: 2,
      explain: {
        en: "frame-ancestors controls who may frame the page (clickjacking). CORS controls reading responses, SameSite controls cookie sending, SRI pins script contents.",
        he: "frame-ancestors קובע מי רשאי להטמיע את הדף ב-frame (clickjacking). CORS שולט על קריאת תשובות, SameSite על שליחת cookies, ו-SRI נועל את התוכן של scripts."
      }
    },
    {
      q: { en: "Why can't SameSite=Lax alone protect POST /transfer from a page on blog.acme.com?", he: "למה SameSite=Lax לבד לא מגן על POST /transfer מדף ב-blog.acme.com?" },
      options: [
        { en: "Lax only applies to GET", he: "Lax חל רק על GET" },
        { en: "blog.acme.com is the same site as app.acme.com, so the cookie is sent", he: "blog.acme.com הוא אותו site כמו app.acme.com, ולכן ה-cookie נשלח" },
        { en: "Browsers ignore SameSite on POST", he: "דפדפנים מתעלמים מ-SameSite ב-POST" },
        { en: "Because the cookie is HttpOnly", he: "כי ה-cookie הוא HttpOnly" }
      ],
      answer: 1,
      explain: {
        en: "SameSite works on sites, not origins. A compromised sibling subdomain is same-site, so add an Origin/Sec-Fetch-Site check or CSRF tokens.",
        he: "SameSite עובד לפי site ולא לפי origin. subdomain שכן שנפרץ נחשב אותו site, ולכן מוסיפים בדיקת Origin או Sec-Fetch-Site, או CSRF tokens."
      }
    }
  ],
  related: ["pr-auth", "frontend-production", "pr-security-owasp", "flow-login-sso", "js-runtime-browser", "arch-graphql-production"]
});

INFRA.lessons.push({
  id: "web-accessibility",
  track: "web",
  order: 81,
  icon: "♿",
  level: 2,
  minutes: 17,
  title: {
    en: "Web Accessibility as Engineering: WCAG 2.2, Semantic HTML, ARIA, Focus and CI Gates",
    he: "נגישות web כהנדסה: WCAG 2.2, HTML סמנטי, ARIA, focus ובדיקות ב-CI"
  },
  tldr: {
    en: "Accessibility is a contract between your HTML and the assistive technology that reads it. Use real elements (button, label, dialog), manage focus when the SPA changes the screen, meet WCAG 2.2 AA (contrast 4.5:1, keyboard for everything), add ARIA only where HTML can't say it, and gate it in CI with axe, knowing automation catches only part of the problems.",
    he: "נגישות היא חוזה בין ה-HTML שלך לבין הטכנולוגיה המסייעת שקוראת אותו. משתמשים באלמנטים אמיתיים (button, label, dialog), מנהלים focus כשה-SPA מחליף מסך, עומדים ב-WCAG 2.2 ברמת AA (ניגודיות 4.5:1, מקלדת לכל דבר), מוסיפים ARIA רק איפה ש-HTML לא יכול להגיד את זה, ואוכפים ב-CI עם axe, בידיעה שאוטומציה תופסת רק חלק מהבעיות."
  },
  intro: {
    en: `<p>A customer writes to support: "I can't pay on your site". The team opens the checkout, clicks through it in a minute, and closes the ticket as "can't reproduce". Then someone asks how the customer works. They use a keyboard and a screen reader, and the "Pay" button is a <code>&lt;div&gt;</code>. With a mouse it's a button. For this customer it doesn't exist.</p>
<p>Nobody on the team meant to lock anyone out. They just had no way to notice. In this lesson you'll learn what assistive technology actually receives from your page, how to write HTML that works with it, how to handle focus in a single-page app, and how to build checks that would have caught this button in the pull request.</p>`,
    he: `<p>לקוח כותב לתמיכה: "אי אפשר לשלם באתר שלכם". הצוות פותח את ה-checkout, עובר אותו עם העכבר בדקה, וסוגר את ה-ticket כ"לא מצליחים לשחזר". ואז מישהו שואל איך הלקוח עובד. הוא משתמש במקלדת ובקורא מסך, והכפתור "שלם" הוא <code>&lt;div&gt;</code>. עם עכבר זה כפתור. בשביל הלקוח הזה הוא לא קיים.</p>
<p>אף אחד בצוות לא התכוון להשאיר מישהו בחוץ. פשוט לא הייתה להם דרך לשים לב. בשיעור הזה תלמד מה טכנולוגיה מסייעת באמת מקבלת מהדף שלך, איך כותבים HTML שעובד איתה, איך מטפלים ב-focus באפליקציית SPA, ואיך בונים בדיקות שהיו תופסות את הכפתור הזה כבר ב-pull request.</p>`
  },
  analogy: {
    en: "A screen reader is a blind waiter reading your restaurant's menu aloud, item by item, in the order printed. If your 'menu' is a photo of text, a pile of unlabelled boxes, or a dish that only appears when someone hovers a mouse over the table, the waiter has nothing to say. Semantic HTML is printing the menu with clear headings and prices; ARIA is a sticky note for the few things print can't express. Too many sticky notes, and the waiter reads nonsense.",
    he: "קורא מסך הוא כמו מלצר עיוור שמקריא את התפריט של המסעדה שלך, פריט אחרי פריט, בסדר שבו הוא מודפס. אם ה'תפריט' שלך הוא תמונה של טקסט, ערימה של קופסאות בלי שם, או מנה שמופיעה רק כשמישהו מרחף עם עכבר מעל השולחן, למלצר אין מה להגיד. HTML סמנטי הוא להדפיס תפריט עם כותרות ומחירים ברורים; ARIA הוא פתק דביק לדברים המעטים שהדפוס לא יכול לבטא. יותר מדי פתקים, והמלצר מקריא שטויות."
  },
  sections: [
    {
      h: { en: "Why it's an engineering problem: WCAG 2.2 and POUR", he: "למה זו בעיה הנדסית: WCAG 2.2 ו-POUR" },
      body: {
        en: `<p>That customer isn't a rare case. Around 1 in 6 people live with a significant disability, and many more use the same features because of the situation they're in: power users who work only with the keyboard, captions on a muted phone, zoom on a small laptop. A checkout that can't be completed by keyboard is a real bug. It loses money, and in many countries it also invites a lawsuit.</p>
<p>To agree on what "accessible" means there is a standard, <strong>WCAG</strong> (Web Content Accessibility Guidelines) from the W3C. Version 2.2, from October 2023, is the current one. It has three levels, A, AA and AAA, and contracts and laws usually require <strong>level AA</strong>. Every criterion in it belongs to one of four principles, known as <strong>POUR</strong>. Read the middle column as four questions to ask about any screen you build:</p>
<table>
<tr><th>Principle</th><th>Question</th><th>Typical criteria</th></tr>
<tr><td>Perceivable</td><td>Can every user get the information?</td><td>Alt text, captions, contrast 4.5:1, text resizable to 200%</td></tr>
<tr><td>Operable</td><td>Can every user drive the UI?</td><td>Everything works by keyboard, visible focus, no keyboard traps, target size</td></tr>
<tr><td>Understandable</td><td>Does it behave predictably?</td><td>Page language set, labels and error messages, consistent navigation</td></tr>
<tr><td>Robust</td><td>Can assistive tech parse it?</td><td>Correct name, role and value for every control</td></tr>
</table>
<p>Our <code>&lt;div&gt;</code> button fails two of the four: it can't be operated by keyboard, and it has no role that assistive technology can read.</p>
<p>Version 2.2 added a few criteria at levels A and AA that are worth knowing, also for interviews:</p>
<ul>
<li><strong>Focus Not Obscured:</strong> a sticky header must not cover the focused element.</li>
<li><strong>Target Size (Minimum):</strong> 24×24 CSS pixels.</li>
<li><strong>Dragging Movements:</strong> offer an alternative that needs no dragging.</li>
<li><strong>Accessible Authentication:</strong> no memory puzzles, and allow paste and password managers.</li>
<li><strong>Consistent Help</strong> and <strong>Redundant Entry:</strong> help stays in the same place, and users don't type the same details twice.</li>
</ul>
<p>The obsolete 4.1.1 Parsing was removed.</p>
<blockquote>💡 Real world: WebAIM's yearly scan of the top million home pages keeps finding detectable WCAG failures on about 95% of them. The most common are low-contrast text, missing alt text, missing form labels, and empty links or buttons. The top six error types are all cheap to fix.</blockquote>
<p>So where does the information about a button come from? Let's look at what the browser hands to the screen reader.</p>`,
        he: `<p>הלקוח הזה הוא לא מקרה נדיר. בערך אחד מכל שישה אנשים חי עם מוגבלות משמעותית, והרבה יותר אנשים משתמשים באותן יכולות בגלל המצב שהם נמצאים בו: power users שעובדים רק עם מקלדת, כתוביות בטלפון על שקט, zoom בלפטופ קטן. checkout שאי אפשר לסיים עם מקלדת הוא באג אמיתי. הוא מפסיד כסף, ובהרבה מדינות הוא גם מזמין תביעה.</p>
<p>כדי להסכים מה זה "נגיש" יש תקן, <strong>WCAG</strong> (Web Content Accessibility Guidelines) של ה-W3C. גרסה 2.2, מאוקטובר 2023, היא העדכנית. יש בתקן שלוש רמות: A, אחריה AA, והמחמירה היא AAA. חוזים וחוקים דורשים בדרך כלל <strong>רמת AA</strong>. כל קריטריון שייך לאחד מארבעה עקרונות, שנקראים <strong>POUR</strong>. קרא את העמודה האמצעית כארבע שאלות ששואלים על כל מסך שבונים:</p>
<table>
<tr><th>עיקרון</th><th>השאלה</th><th>קריטריונים טיפוסיים</th></tr>
<tr><td>Perceivable</td><td>כל משתמש יכול לקבל את המידע?</td><td>Alt text, כתוביות, ניגודיות 4.5:1, טקסט שאפשר להגדיל ל-200%</td></tr>
<tr><td>Operable</td><td>כל משתמש יכול להפעיל את הממשק?</td><td>הכל עובד במקלדת, focus גלוי, אין מלכודות מקלדת, גודל מטרה</td></tr>
<tr><td>Understandable</td><td>ההתנהגות צפויה?</td><td>שפת הדף מוגדרת, labels והודעות שגיאה, ניווט עקבי</td></tr>
<tr><td>Robust</td><td>טכנולוגיה מסייעת יכולה לפענח את זה?</td><td>name, role ו-value נכונים לכל רכיב</td></tr>
</table>
<p>הכפתור שלנו, שהוא <code>&lt;div&gt;</code>, נכשל בשניים מהארבעה: אי אפשר להפעיל אותו במקלדת, ואין לו role שטכנולוגיה מסייעת יכולה לקרוא.</p>
<p>גרסה 2.2 הוסיפה ברמות A ו-AA כמה קריטריונים ששווה להכיר, גם לראיונות:</p>
<ul>
<li><strong>Focus Not Obscured:</strong> אסור ש-header דביק יסתיר את האלמנט שב-focus.</li>
<li><strong>Target Size (Minimum):</strong> לפחות 24×24 פיקסלים של CSS.</li>
<li><strong>Dragging Movements:</strong> נותנים חלופה בלי גרירה.</li>
<li><strong>Accessible Authentication:</strong> בלי חידות זיכרון, ומאפשרים הדבקה ו-password managers.</li>
<li><strong>Consistent Help</strong> וגם <strong>Redundant Entry:</strong> העזרה נמצאת תמיד באותו מקום, והמשתמש לא מקליד את אותם פרטים פעמיים.</li>
</ul>
<p>הקריטריון הישן 4.1.1 Parsing הוסר.</p>
<blockquote>💡 מהשטח: הסריקה השנתית של WebAIM על מיליון דפי הבית המובילים מוצאת שוב ושוב כשלי WCAG שאפשר לזהות אוטומטית בכ-95% מהם. הנפוצים ביותר: טקסט עם ניגודיות נמוכה, תמונות בלי alt, שדות טופס בלי label, וקישורים או כפתורים ריקים. כל שש הטעויות המובילות זולות לתיקון.</blockquote>
<p>אז מאיפה מגיע המידע על כפתור? בוא נראה מה הדפדפן מוסר לקורא המסך.</p>`
      }
    },
    {
      h: { en: "Semantic HTML first: the accessibility tree", he: "קודם HTML סמנטי: ה-accessibility tree" },
      body: {
        en: `<p>Next to the DOM, the browser builds a second tree: the <strong>accessibility tree</strong>. Each node in it has a <strong>role</strong> (button, link, heading level 2, checkbox), a <strong>name</strong> ("Save draft"), a <strong>state</strong> (checked, expanded, disabled) and a value. Screen readers, voice control and switch devices see only this tree. You can see it too, in Chrome DevTools: Elements, then the Accessibility pane.</p>
<p>Here are two elements that look the same on screen. Compare the line below each one, which is what goes into the tree:</p>
<pre>&lt;!-- looks like a button, is NOT one --&gt;
&lt;div class="btn" onclick="save()"&gt;Save&lt;/div&gt;
   role: generic, not focusable, Enter/Space do nothing

&lt;!-- is a button for free --&gt;
&lt;button type="button" onclick="save()"&gt;Save&lt;/button&gt;
   role: button, name: "Save", focusable, Enter and Space work</pre>
<p>The first is what our customer met. The second got a role, a name, focus and keyboard behaviour, and nobody wrote code for it. That's the main rule of accessible HTML: native elements bring all of this for free. A few more cheap wins of the same kind:</p>
<ul>
<li><code>&lt;html lang="he" dir="rtl"&gt;</code> lets the screen reader pick the right voice and direction.</li>
<li>One <code>&lt;h1&gt;</code> and a real heading outline. Screen reader users jump by headings (the H key) more than any other way.</li>
<li>Landmarks: <code>&lt;header&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;footer&gt;</code>, and a "Skip to content" link as the first focusable element.</li>
<li><code>&lt;a href&gt;</code> for navigation and <code>&lt;button&gt;</code> for actions. A link that runs JS and a button that navigates both confuse users.</li>
<li><code>&lt;dialog&gt;</code> with <code>showModal()</code> natively gives you a focus trap, Esc to close and an inert background.</li>
</ul>
<p>HTML doesn't have an element for everything, though. What do you do for tabs, or for a search box that suggests results?</p>`,
        he: `<p>ליד ה-DOM הדפדפן בונה עץ שני: ה-<strong>accessibility tree</strong>. לכל node בו יש <strong>role</strong> (כפתור, קישור, כותרת ברמה 2, checkbox), <strong>name</strong> ("Save draft"), <strong>state</strong> (מסומן, פתוח, מושבת) ו-value. קוראי מסך, שליטה קולית ומכשירי switch רואים רק את העץ הזה. גם אתה יכול לראות אותו, ב-Chrome DevTools: לשונית Elements, ובתוכה חלונית Accessibility.</p>
<p>הנה שני אלמנטים שנראים אותו דבר על המסך. השווה את השורה שמתחת לכל אחד, כי היא מה שנכנס לעץ:</p>
<pre>&lt;!-- looks like a button, is NOT one --&gt;
&lt;div class="btn" onclick="save()"&gt;Save&lt;/div&gt;
   role: generic, not focusable, Enter/Space do nothing

&lt;!-- is a button for free --&gt;
&lt;button type="button" onclick="save()"&gt;Save&lt;/button&gt;
   role: button, name: "Save", focusable, Enter and Space work</pre>
<p>את הראשון פגש הלקוח שלנו. השני קיבל role, שם, focus והתנהגות מקלדת, ואף אחד לא כתב בשבילו קוד. זה הכלל המרכזי של HTML נגיש: אלמנטים מובנים מביאים את כל זה בחינם. עוד כמה ניצחונות זולים מאותו סוג:</p>
<ul>
<li><code>&lt;html lang="he" dir="rtl"&gt;</code> עוזר לקורא המסך לבחור את הקול והכיוון הנכונים.</li>
<li><code>&lt;h1&gt;</code> אחד ומבנה כותרות אמיתי. משתמשי קורא מסך קופצים בין כותרות (מקש H) יותר מכל דרך אחרת.</li>
<li>Landmarks: <code>&lt;header&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;footer&gt;</code>, וקישור "דלג לתוכן" כאלמנט הראשון שמקבל focus.</li>
<li><code>&lt;a href&gt;</code> לניווט ו-<code>&lt;button&gt;</code> לפעולות. קישור שמריץ JS וכפתור שמנווט מבלבלים את המשתמשים.</li>
<li><code>&lt;dialog&gt;</code> עם <code>showModal()</code> נותן לך focus trap, סגירה עם Esc ורקע inert, הכול מובנה.</li>
</ul>
<p>אבל ל-HTML אין אלמנט לכל דבר. מה עושים עם tabs, או עם תיבת חיפוש שמציעה תוצאות?</p>`
      }
    },
    {
      h: { en: "ARIA: the rules, and why no ARIA beats bad ARIA", he: "ARIA: החוקים, ולמה בלי ARIA עדיף על ARIA גרוע" },
      body: {
        en: `<p>For those there is WAI-ARIA: roles, states and properties for widgets that HTML doesn't have, such as tabs, comboboxes, tree views and live updates. It has one limit that explains almost every ARIA bug. ARIA changes only the accessibility tree, <strong>never behaviour</strong>.</p>
<p>So <code>role="button"</code> on our div would make the screen reader say "button", and Enter would still do nothing. That's a promise the page doesn't keep, and it's why the W3C's own guide opens with "No ARIA is better than bad ARIA". WebAIM's data points the same way: pages with ARIA average more errors than pages without it.</p>
<p>These are the rules to remember:</p>
<ol>
<li>If a native element exists, use it instead of ARIA.</li>
<li>Don't change native semantics. <code>&lt;h2 role="button"&gt;</code> is wrong; put a button inside the heading.</li>
<li>Every interactive ARIA control must work with the keyboard, and you write that code.</li>
<li>Never put <code>aria-hidden="true"</code> or <code>role="presentation"</code> on a focusable element.</li>
<li>Every interactive element needs an accessible name.</li>
</ol>
<p>And here are three places where ARIA does help. In each one, look for what plain HTML couldn't say:</p>
<pre>&lt;!-- icon-only button: give it a name --&gt;
&lt;button aria-label="Close dialog"&gt;&lt;svg aria-hidden="true"&gt;...&lt;/svg&gt;&lt;/button&gt;

&lt;!-- disclosure: state lives in aria-expanded --&gt;
&lt;button aria-expanded="false" aria-controls="filters"&gt;Filters&lt;/button&gt;
&lt;div id="filters" hidden&gt;...&lt;/div&gt;

&lt;!-- async status: announced without moving focus --&gt;
&lt;div role="status" aria-live="polite"&gt;3 results found&lt;/div&gt;</pre>
<p>The icon has no text, so <code>aria-label</code> gives the button a name. <code>aria-expanded</code> says whether the panel is open, and your JavaScript has to update it. The third is a live region: when its text changes the reader announces it, and focus stays where it was.</p>
<p>For complex widgets, copy the keyboard model from the patterns of the <strong>ARIA Authoring Practices Guide</strong> (APG), or use a headless library that already did (Radix, React Aria, Angular CDK). An accessible combobox from scratch is a week of work and a classic source of bugs.</p>
<p>Both rule 3 and the live region touch on the same question: where is the focus right now? In a single-page app it's easy to lose it.</p>`,
        he: `<p>בשביל זה יש WAI-ARIA: roles, states ו-properties ל-widgets שאין ב-HTML, כמו tabs, combobox, tree view ועדכונים חיים. יש לו מגבלה אחת שמסבירה כמעט כל באג של ARIA. הוא משנה רק את ה-accessibility tree, <strong>אף פעם לא את ההתנהגות</strong>.</p>
<p>לכן <code>role="button"</code> על ה-div שלנו היה גורם לקורא המסך להגיד "כפתור", ו-Enter עדיין לא היה עושה כלום. זו הבטחה שהדף לא מקיים, ובגלל זה המדריך של ה-W3C עצמו נפתח במשפט "No ARIA is better than bad ARIA". הנתונים של WebAIM מצביעים לאותו כיוון: בדפים עם ARIA יש בממוצע יותר שגיאות מאשר בדפים בלי.</p>
<p>אלה הכללים שכדאי לזכור:</p>
<ol>
<li>אם יש אלמנט מובנה, משתמשים בו ולא ב-ARIA.</li>
<li>לא משנים סמנטיקה מובנית. <code>&lt;h2 role="button"&gt;</code> זה לא נכון; שמים button בתוך הכותרת.</li>
<li>כל רכיב אינטראקטיבי עם ARIA חייב לעבוד במקלדת, ואת הקוד הזה אתה כותב.</li>
<li>אף פעם לא שמים <code>aria-hidden="true"</code> או <code>role="presentation"</code> על אלמנט שמקבל focus.</li>
<li>לכל אלמנט אינטראקטיבי צריך accessible name.</li>
</ol>
<p>והנה שלושה מקומות ש-ARIA כן עוזר בהם. בכל אחד, חפש מה HTML רגיל לא היה יכול להגיד:</p>
<pre>&lt;!-- icon-only button: give it a name --&gt;
&lt;button aria-label="Close dialog"&gt;&lt;svg aria-hidden="true"&gt;...&lt;/svg&gt;&lt;/button&gt;

&lt;!-- disclosure: state lives in aria-expanded --&gt;
&lt;button aria-expanded="false" aria-controls="filters"&gt;Filters&lt;/button&gt;
&lt;div id="filters" hidden&gt;...&lt;/div&gt;

&lt;!-- async status: announced without moving focus --&gt;
&lt;div role="status" aria-live="polite"&gt;3 results found&lt;/div&gt;</pre>
<p>לאייקון אין טקסט, ולכן <code>aria-label</code> נותן לכפתור שם. <code>aria-expanded</code> אומר אם הפאנל פתוח, וה-JavaScript שלך צריך לעדכן אותו. השלישי הוא live region: כשהטקסט בו משתנה קורא המסך מכריז עליו, וה-focus נשאר במקום.</p>
<p>ל-widgets מורכבים מעתיקים את מודל המקלדת מהתבניות של <strong>ARIA Authoring Practices Guide</strong> (בקיצור APG), או משתמשים בספרייה headless שכבר עשתה את זה, כמו Radix, React Aria או Angular CDK. combobox נגיש מאפס זה שבוע עבודה ומקור קלאסי לבאגים.</p>
<p>גם כלל 3 וגם ה-live region נוגעים באותה שאלה: איפה ה-focus עכשיו? ב-SPA קל מאוד לאבד אותו.</p>`
      }
    },
    {
      h: { en: "Keyboard and focus management in SPAs", he: "מקלדת וניהול focus ב-SPA" },
      body: {
        en: `<p>Try your own app first. Put the mouse away and use Tab, Shift+Tab, Enter, Space, Esc and the arrow keys. Everything you can click has to be reachable, in a logical order, with a <strong>visible focus ring</strong> that shows where you are.</p>
<p>If you can't see where you are, look for <code>*:focus { outline: none }</code> in a reset stylesheet. It's one of the most common accessibility bugs. Instead of removing the ring, style it with <code>:focus-visible</code>, which shows it when it's needed, mainly for keyboard users.</p>
<p>SPAs add a problem that classic pages never had. A full page load announces the new title. A route change in an SPA only swaps the content: focus stays on the link that was clicked, or falls back to <code>&lt;body&gt;</code>, and the screen reader says nothing. You fix it once, in the router:</p>
<pre>// after each client-side navigation
router.afterEach(() =&gt; {
  document.title = "Orders · Acme";           // new title
  const h1 = document.querySelector("main h1");
  h1.setAttribute("tabindex", "-1");         // focusable by script only
  h1.focus();                                // reader announces the heading
});</pre>
<p>After each navigation the title is right, and focus moves to the heading of the new page, so the reader announces it. The <code>-1</code> lets a script focus the heading without adding it to the Tab order.</p>
<p>The same thinking applies whenever the screen changes under the user:</p>
<ul>
<li><strong>Modals:</strong> move focus into the dialog when it opens, keep it there, and return it to the trigger on close. <code>&lt;dialog&gt;.showModal()</code> does all three. In a custom modal you write them yourself.</li>
<li><strong>Deleting the focused element</strong>, such as a row in a table, drops focus to body. Move it to the next row or to the heading of the list.</li>
<li><strong>Never use a positive <code>tabindex</code></strong> (1, 2, 3). Fix the DOM order instead. Use <code>0</code> to add an element to the tab order and <code>-1</code> for focus by script only.</li>
<li><strong>Inert background:</strong> the <code>inert</code> attribute removes a whole subtree from focus and from the accessibility tree, which is ideal behind a drawer.</li>
</ul>
<p>Structure and focus are the part that users of assistive technology feel most. The next part everyone sees.</p>`,
        he: `<p>נסה קודם את האפליקציה שלך. הזז את העכבר הצידה ועבוד עם Tab, Shift+Tab, Enter, Space, Esc והחצים. לכל מה שאפשר ללחוץ עליו צריך להיות אפשר להגיע, בסדר הגיוני, עם <strong>מסגרת focus גלויה</strong> שמראה איפה אתה.</p>
<p>אם אתה לא רואה איפה אתה, חפש <code>*:focus { outline: none }</code> בקובץ ה-reset של ה-CSS. זה אחד מבאגי הנגישות הנפוצים ביותר. במקום להסיר את המסגרת, מעצבים אותה עם <code>:focus-visible</code>, שמציג אותה כשצריך אותה, בעיקר למשתמשי מקלדת.</p>
<p>ב-SPA יש בעיה שלא הייתה בדפים קלאסיים. טעינה של דף מלא מקריאה את הכותרת החדשה. מעבר route ב-SPA רק מחליף את התוכן: ה-focus נשאר על הקישור שנלחץ, או נופל ל-<code>&lt;body&gt;</code>, וקורא המסך לא אומר כלום. מתקנים את זה פעם אחת, ב-router:</p>
<pre>// after each client-side navigation
router.afterEach(() =&gt; {
  document.title = "Orders · Acme";           // new title
  const h1 = document.querySelector("main h1");
  h1.setAttribute("tabindex", "-1");         // focusable by script only
  h1.focus();                                // reader announces the heading
});</pre>
<p>אחרי כל ניווט ה-title נכון, וה-focus עובר לכותרת של הדף החדש, כך שקורא המסך מכריז עליה. הערך <code>-1</code> מאפשר לסקריפט לתת focus לכותרת בלי להוסיף אותה לסדר של Tab.</p>
<p>אותה חשיבה מתאימה בכל פעם שהמסך משתנה מתחת לידיים של המשתמש:</p>
<ul>
<li><strong>Modals:</strong> מכניסים את ה-focus לדיאלוג כשהוא נפתח, משאירים אותו שם, ומחזירים אותו לכפתור שפתח כשהוא נסגר. הקריאה <code>&lt;dialog&gt;.showModal()</code> עושה את שלושתם. ב-modal שבנית לבד אתה כותב אותם.</li>
<li><strong>מחיקה של האלמנט שב-focus</strong>, למשל שורה בטבלה, מפילה את ה-focus ל-body. מעבירים אותו לשורה הבאה או לכותרת של הרשימה.</li>
<li><strong>אף פעם לא <code>tabindex</code> חיובי</strong> (1, 2, 3). מתקנים את סדר ה-DOM. משתמשים ב-<code>0</code> כדי להוסיף אלמנט לסדר ה-Tab, וב-<code>-1</code> כדי לתת focus רק מתוך סקריפט.</li>
<li><strong>רקע inert:</strong> ה-attribute שנקרא <code>inert</code> מוציא תת-עץ שלם מה-focus ומה-accessibility tree, וזה מושלם מאחורי drawer.</li>
</ul>
<p>מבנה ו-focus הם החלק שמשתמשים של טכנולוגיה מסייעת מרגישים יותר מכול. את החלק הבא כולם רואים.</p>`
      }
    },
    {
      h: { en: "Contrast, forms, images and motion", he: "ניגודיות, טפסים, תמונות ותנועה" },
      body: {
        en: `<p>Most of what's left are small decisions in design and in forms. Each is easy on its own, and together they cover most of the errors that scanners find.</p>
<p><strong>Contrast</strong> (WCAG 1.4.3, AA): 4.5:1 for normal text and 3:1 for large text (24 px, or about 18.7 px bold). UI that isn't text, such as input borders, focus rings and icons that carry meaning, needs 3:1 (1.4.11). Light grey placeholder text on white is the classic failure. Put the check into your design tokens, so the design system can't ship a failing pair of colours. And <strong>don't use colour alone</strong>: about 1 in 12 men has a colour vision deficiency and may miss a red border on an invalid field, so add an icon and text.</p>
<p><strong>Forms</strong> are where people get stuck. Every input needs a visible <code>&lt;label for&gt;</code>, and a placeholder is not a label. Group radio buttons with <code>&lt;fieldset&gt;&lt;legend&gt;</code>. When there is an error, mark the field with <code>aria-invalid="true"</code>, connect the message to it with <code>aria-describedby</code>, and after submit move focus to an error summary or to the first invalid field. Use <code>autocomplete="email"</code>, <code>"one-time-code"</code> and <code>"new-password"</code>: this helps everyone, and it also answers Redundant Entry and Accessible Authentication.</p>
<p><strong>Alt text</strong> describes the purpose of an image, not its pixels. A logo that links home gets <code>alt="Acme home"</code>. A decorative image gets <code>alt=""</code>, empty and not missing, so that it's skipped. A chart needs a text summary or a data table nearby.</p>
<p><strong>Zoom and reflow:</strong> the content has to work at 200% text size, and in a viewport 320 CSS px wide without horizontal scrolling. Use rem units, and never <code>user-scalable=no</code>.</p>
<p><strong>Motion and video:</strong> respect <code>@media (prefers-reduced-motion: reduce)</code>. Nothing should flash more than three times a second, and a carousel that plays by itself needs a pause button. Speech in a video needs captions, and audio-only content needs a transcript.</p>
<blockquote>⚠️ Production tip: an RTL site has its own traps. Set <code>dir="rtl"</code> on the root, use CSS logical properties (<code>margin-inline-start</code>) instead of left/right, and mark embedded English with <code>lang="en"</code>, so the screen reader switches voice instead of reading English words by Hebrew pronunciation rules.</blockquote>
<p>That's a lot to remember on every screen. You don't want to depend on memory, so the last step is to test it.</p>`,
        he: `<p>רוב מה שנשאר הוא החלטות קטנות בעיצוב ובטפסים. כל אחת קלה לבדה, וביחד הן מכסות את רוב השגיאות שסורקים מוצאים.</p>
<p><strong>ניגודיות</strong> (WCAG 1.4.3, רמת AA): 4.5:1 לטקסט רגיל ו-3:1 לטקסט גדול (24 px, או בערך 18.7 px מודגש). רכיבי UI שאינם טקסט, כמו מסגרות של input, מסגרות focus ואייקונים שנושאים משמעות, צריכים 3:1 (קריטריון 1.4.11). placeholder אפור בהיר על לבן הוא הכישלון הקלאסי. מכניסים את הבדיקה ל-design tokens, כך שה-design system לא יכול לשחרר זוג צבעים שנכשל. ו<strong>לא מסתמכים רק על צבע</strong>: לבערך גבר אחד מכל 12 יש עיוורון צבעים כלשהו, והוא עלול לפספס מסגרת אדומה על שדה לא תקין. לכן מוסיפים אייקון וטקסט.</p>
<p><strong>טפסים</strong> הם המקום שבו אנשים נתקעים. לכל input צריך <code>&lt;label for&gt;</code> גלוי, ו-placeholder הוא לא label. מקבצים כפתורי radio עם <code>&lt;fieldset&gt;&lt;legend&gt;</code>. כשיש שגיאה, מסמנים את השדה עם <code>aria-invalid="true"</code>, מחברים אליו את ההודעה עם <code>aria-describedby</code>, ואחרי השליחה מעבירים את ה-focus לסיכום השגיאות או לשדה הראשון שנכשל. משתמשים ב-<code>autocomplete="email"</code>, ב-<code>"one-time-code"</code> וב-<code>"new-password"</code>: זה עוזר לכולם, וגם עונה על Redundant Entry ועל Accessible Authentication.</p>
<p><strong>Alt text</strong> מתאר את המטרה של התמונה, לא את הפיקסלים. לוגו שמקשר לדף הבית מקבל <code>alt="Acme home"</code>. תמונה דקורטיבית מקבלת <code>alt=""</code>, ריק ולא חסר, כדי שידלגו עליה. גרף צריך סיכום בטקסט או טבלת נתונים לידו.</p>
<p><strong>Zoom ו-reflow:</strong> התוכן חייב לעבוד בהגדלת טקסט של 200%, וגם ב-viewport ברוחב 320 CSS px בלי גלילה אופקית. משתמשים ביחידות rem, ואף פעם לא ב-<code>user-scalable=no</code>.</p>
<p><strong>תנועה ווידאו:</strong> מכבדים את <code>@media (prefers-reduced-motion: reduce)</code>. שום דבר לא מהבהב יותר משלוש פעמים בשנייה, ולקרוסלה שרצה לבד צריך כפתור עצירה. לדיבור בווידאו צריך כתוביות, ולתוכן שהוא רק אודיו צריך תמלול.</p>
<blockquote>⚠️ טיפ מה-production: לאתר RTL יש מלכודות משלו. מגדירים <code>dir="rtl"</code> על השורש, משתמשים ב-CSS logical properties (<code>margin-inline-start</code>) במקום left ו-right, ומסמנים אנגלית מוטמעת עם <code>lang="en"</code>, כדי שקורא המסך יחליף קול במקום להקריא מילים באנגלית לפי חוקי הגייה של עברית.</blockquote>
<p>זה הרבה לזכור בכל מסך. לא כדאי להסתמך על הזיכרון, ולכן הצעד האחרון הוא לבדוק.</p>`
      }
    },
    {
      h: { en: "Testing it: axe, screen readers, CI gates and the law", he: "איך בודקים: axe, קוראי מסך, בדיקות ב-CI והחוק" },
      body: {
        en: `<p>You need three layers of testing, because each one misses what the others catch.</p>
<ol>
<li><strong>Automated:</strong> axe-core, which runs inside Lighthouse, the axe DevTools extension, jest-axe and Playwright. Deque, the company behind it, measured that automated rules find a bit over half of the issues by volume. They can't judge whether alt text is meaningful or whether the focus order makes sense.</li>
<li><strong>A manual keyboard pass</strong> on every new flow. It takes 5 minutes and catches traps and invisible focus.</li>
<li><strong>A screen reader smoke test:</strong> NVDA with Firefox or Chrome on Windows (free), VoiceOver with Safari on macOS and iOS (Cmd+F5 on a Mac), TalkBack on Android. Learn ten commands: next heading, next landmark, forms mode, read all and so on.</li>
</ol>
<p>The first layer belongs in CI. This test opens the checkout and fails the build if axe finds a violation of the WCAG tags in the list:</p>
<pre>// e2e/a11y.spec.ts — fail the build on new WCAG A/AA violations
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("checkout has no automatically detectable a11y violations", async ({ page }) =&gt; {
  await page.goto("/checkout");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("#third-party-chat")
    .analyze();
  expect(results.violations).toEqual([]);
});</pre>
<p>The check covers only the state that's on screen, so also open the dialogs and trigger the form errors. On a legacy app with hundreds of violations, gate on "no <em>new</em> violations": snapshot the current list, fail only on additions, and burn the backlog down page by page.</p>
<p><strong>The legal side</strong> changes, so check current guidance with counsel. In short:</p>
<ul>
<li><strong>EU:</strong> the European Accessibility Act applies since 28 June 2025 to e-commerce, banking, e-books, transport ticketing and more. The technical reference is EN 301 549, which maps to WCAG 2.1 AA. Microenterprises that provide services are exempt.</li>
<li><strong>US:</strong> the ADA has no technical rule for private websites, but thousands of lawsuits that cite WCAG are filed every year. The DOJ's 2024 rule requires WCAG 2.1 AA for state and local government sites. In 2026 its deadlines were extended to April 2027 for populations of 50,000 or more, and to April 2028 for smaller ones.</li>
<li><strong>Israel:</strong> the service accessibility regulations under the Equal Rights for Persons with Disabilities law require websites to meet Israeli Standard IS 5568 (based on WCAG) at level AA and to publish an accessibility statement. Lawsuits are common.</li>
</ul>
<blockquote>⚠️ Production tip: accessibility "overlay" widgets that promise compliance in one line don't fix the underlying HTML, are criticised by organisations of disabled users, and have not stopped lawsuits. Fix the code.</blockquote>
<p>Our "Pay" button would have failed at the second layer, within the first minute with a keyboard, and the fix is one word: <code>button</code>. Remember the order: real HTML first, ARIA only for what's missing, focus follows every change, and a person checks what the robot can't. To put the axe test next to your other browser tests, continue with <a href="#/lesson/qa-e2e-automation">E2E and UI automation</a>.</p>`,
        he: `<p>צריך שלוש שכבות של בדיקה, כי כל אחת מפספסת את מה שהאחרות תופסות.</p>
<ol>
<li><strong>אוטומטי:</strong> axe-core, שרץ בתוך Lighthouse, בתוסף axe DevTools, ב-jest-axe וב-Playwright. Deque, החברה שמאחוריו, מדדה שחוקים אוטומטיים מוצאים קצת יותר מחצי מהבעיות לפי כמות. הם לא יכולים לשפוט אם ה-alt text משמעותי או אם סדר ה-focus הגיוני.</li>
<li><strong>מעבר ידני עם מקלדת</strong> על כל flow חדש. זה לוקח 5 דקות ותופס מלכודות ו-focus בלתי נראה.</li>
<li><strong>Smoke test עם קורא מסך:</strong> NVDA עם Firefox או Chrome ב-Windows (חינם), VoiceOver עם Safari ב-macOS וב-iOS (ב-Mac עם Cmd+F5), ו-TalkBack ב-Android. לומדים עשר פקודות: הכותרת הבאה, ה-landmark הבא, מצב טפסים, הקרא הכול וכן הלאה.</li>
</ol>
<p>המקום של השכבה הראשונה הוא ב-CI. הבדיקה הזאת פותחת את ה-checkout ומכשילה את ה-build אם axe מוצא הפרה של אחד מתגי ה-WCAG שברשימה:</p>
<pre>// e2e/a11y.spec.ts — fail the build on new WCAG A/AA violations
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("checkout has no automatically detectable a11y violations", async ({ page }) =&gt; {
  await page.goto("/checkout");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("#third-party-chat")
    .analyze();
  expect(results.violations).toEqual([]);
});</pre>
<p>הבדיקה מכסה רק את המצב שמוצג על המסך, ולכן פותחים בה גם את הדיאלוגים וגורמים לשגיאות בטופס. באפליקציה ישנה עם מאות הפרות אוכפים "אין הפרות <em>חדשות</em>": שומרים snapshot של הרשימה הנוכחית, נכשלים רק על תוספות, ומורידים את ה-backlog דף אחרי דף.</p>
<p><strong>הצד המשפטי</strong> משתנה, אז בדוק הנחיות עדכניות מול יועץ משפטי. בקצרה:</p>
<ul>
<li><strong>האיחוד האירופי:</strong> ה-European Accessibility Act חל מ-28 ביוני 2025 על מסחר מקוון, בנקאות, ספרים דיגיטליים, כרטוס תחבורה ועוד. התקן הטכני הוא EN 301 549, שממופה ל-WCAG 2.1 ברמת AA. מיקרו-עסקים שנותנים שירותים פטורים.</li>
<li><strong>ארה"ב:</strong> ל-ADA אין תקנה טכנית לאתרים פרטיים, אבל כל שנה מוגשות אלפי תביעות שמסתמכות על WCAG. התקנה של ה-DOJ מ-2024 מחייבת WCAG 2.1 ברמת AA באתרים של ממשל מדינתי ומקומי. ב-2026 המועדים נדחו: לאפריל 2027 ברשויות עם 50,000 תושבים ומעלה, ולאפריל 2028 בקטנות יותר.</li>
<li><strong>ישראל:</strong> תקנות נגישות השירות לפי חוק שוויון זכויות לאנשים עם מוגבלות מחייבות אתרים לעמוד בתקן הישראלי IS 5568 (שמבוסס על WCAG) ברמת AA ולפרסם הצהרת נגישות. תביעות נפוצות.</li>
</ul>
<blockquote>⚠️ טיפ מה-production: widgets של "overlay" לנגישות שמבטיחים עמידה בתקן בשורה אחת לא מתקנים את ה-HTML, ארגונים של אנשים עם מוגבלות מבקרים אותם, והם לא עצרו תביעות. מתקנים את הקוד.</blockquote>
<p>הכפתור "שלם" שלנו היה נכשל בשכבה השנייה, בדקה הראשונה עם מקלדת, והתיקון הוא מילה אחת: <code>button</code>. זכור את הסדר: קודם HTML אמיתי, ARIA רק למה שחסר, ה-focus הולך אחרי כל שינוי, ואדם בודק את מה שהרובוט לא יכול. כדי לשים את בדיקת ה-axe ליד שאר בדיקות הדפדפן, המשך אל <a href="#/lesson/qa-e2e-automation">E2E ואוטומציית UI</a>.</p>`
      }
    }
  ],
  diagram: `DOM                                accessibility tree             assistive tech
<button aria-expanded="false">  ->  role=button                ->  "Filters, button,
  Filters                            name="Filters"                  collapsed"
</button>                            state=collapsed
<div class="btn">Save</div>     ->  role=generic (no name)     ->  "Save" (not a control,
                                     not focusable                   unreachable by Tab)`,
  handsOn: [
    {
      cmd: "npx @axe-core/cli https://localhost:5173/checkout --tags wcag2a,wcag2aa,wcag22aa",
      what: {
        en: "Run axe from the command line against one page and read the violations: rule id, impact, the failing selector and a fix link.",
        he: "מריצים axe משורת הפקודה על דף אחד וקוראים את ההפרות: מזהה החוק, ה-impact, ה-selector שנכשל וקישור לתיקון."
      }
    },
    {
      cmd: "npx lighthouse https://localhost:5173 --only-categories=accessibility --output=json --output-path=a11y.json",
      what: {
        en: "Get the Lighthouse accessibility score and audit list (axe-based) in JSON, useful as a CI artifact.",
        he: "מקבלים את ציון הנגישות ואת רשימת הבדיקות של Lighthouse (מבוסס axe) ב-JSON, שימושי כ-artifact ב-CI."
      }
    },
    {
      cmd: "npm i -D @axe-core/playwright && npx playwright test e2e/a11y.spec.ts",
      what: {
        en: "Add the axe gate from the lesson to your Playwright suite so new violations fail the PR.",
        he: "מוסיפים את בדיקת ה-axe מהשיעור ל-suite של Playwright, כך שהפרות חדשות מכשילות את ה-PR."
      }
    },
    {
      cmd: "Chrome DevTools > Elements > Accessibility pane (enable \"full-page accessibility tree\")",
      what: {
        en: "Inspect the role, name and state that assistive tech actually receives for any element; compare a div-button with a real button.",
        he: "בודקים את ה-role, ה-name וה-state שטכנולוגיה מסייעת באמת מקבלת מכל אלמנט; משווים div שמתחזה לכפתור עם button אמיתי."
      }
    }
  ],
  mnemonic: {
    en: "POUR, then HTML before ARIA, then focus follows change. 4.5 for text, 3 for big text and UI, 24 px targets. Robots find half; humans find the rest.",
    he: "POUR, אחר כך HTML לפני ARIA, ו-focus הולך אחרי כל שינוי. 4.5 לטקסט, 3 לטקסט גדול ול-UI, מטרות של 24 px. רובוטים מוצאים חצי, ובני אדם מוצאים את השאר."
  },
  pitfalls: [
    {
      en: "Removing focus outlines globally for looks. Keyboard users are lost. Style :focus-visible instead.",
      he: "להסיר את מסגרות ה-focus בכל האתר בשביל המראה. משתמשי מקלדת הולכים לאיבוד. מעצבים את :focus-visible במקום."
    },
    {
      en: "Sprinkling ARIA roles on divs without the keyboard behaviour; the screen reader announces a button that Enter can't press.",
      he: "לפזר roles של ARIA על divs בלי התנהגות מקלדת; קורא המסך מכריז על כפתור ש-Enter לא מפעיל."
    },
    {
      en: "Trusting a green Lighthouse 100 score as \"accessible\". It only means no automatically detectable issues were found.",
      he: "לסמוך על ציון 100 ירוק ב-Lighthouse כאילו זה \"נגיש\". זה רק אומר שלא נמצאו בעיות שאפשר לזהות אוטומטית."
    },
    {
      en: "SPA route changes that don't move focus or update the title; screen reader users don't know the page changed.",
      he: "מעברי route ב-SPA שלא מזיזים את ה-focus ולא מעדכנים את ה-title; משתמשי קורא מסך לא יודעים שהדף התחלף."
    }
  ],
  interview: [
    {
      q: { en: "(Junior) Why is <div onclick> worse than <button>, if both look the same?", he: "(Junior) למה <div onclick> גרוע יותר מ-<button>, אם שניהם נראים אותו דבר?" },
      a: {
        en: "The button gets role, accessible name, focusability and Enter/Space activation for free. The div is invisible to Tab, announced as plain text, and needs tabindex, a role and key handlers to even come close. Native first.",
        he: "ה-button מקבל בחינם role, accessible name, יכולת לקבל focus והפעלה עם Enter ו-Space. ה-div לא נגיש ב-Tab, מוקרא כטקסט רגיל, וצריך tabindex, role ו-key handlers כדי אפילו להתקרב. קודם כל אלמנט מובנה."
      }
    },
    {
      q: { en: "(Mid) A screen reader user says 'after I click a menu link nothing happens' in your React app. What's wrong and how do you fix it?", he: "(Mid) משתמש קורא מסך אומר 'אחרי שאני לוחץ על קישור בתפריט לא קורה כלום' באפליקציית React שלך. מה הבעיה ואיך מתקנים?" },
      a: {
        en: "Client-side routing swapped the content without a page load, so nothing was announced and focus stayed on the menu. In the router's navigation hook, update document.title and move focus to the new page's h1 (tabindex=-1), or announce the route through a polite live region. Next.js and Angular CDK offer route announcers; verify with NVDA or VoiceOver.",
        he: "ה-routing בצד הלקוח החליף את התוכן בלי טעינת דף, אז שום דבר לא הוקרא וה-focus נשאר על התפריט. ב-hook של הניווט ב-router מעדכנים את document.title ומעבירים focus ל-h1 של הדף החדש (tabindex=-1), או מכריזים על ה-route דרך live region מסוג polite. ל-Next.js ול-Angular CDK יש route announcers; מוודאים עם NVDA או VoiceOver."
      }
    },
    {
      q: { en: "(Senior) How do you build a combobox/autocomplete that is accessible?", he: "(Senior) איך בונים combobox או autocomplete נגיש?" },
      a: {
        en: "Start from the APG combobox pattern or a proven headless library. Input with role=combobox, aria-expanded, aria-controls to the listbox, aria-activedescendant for the highlighted option so focus stays in the input; arrow keys move, Enter selects, Esc closes; result count announced via a polite live region; debounce updates so the reader isn't flooded. Test with NVDA and VoiceOver, because they differ.",
        he: "מתחילים מתבנית ה-combobox של APG או מספרייה headless מוכחת. input עם role=combobox, aria-expanded, aria-controls שמצביע על ה-listbox, ו-aria-activedescendant לאפשרות המסומנת כך שה-focus נשאר ב-input; החצים מזיזים, Enter בוחר, Esc סוגר; מספר התוצאות מוכרז דרך live region מסוג polite; עושים debounce לעדכונים כדי לא להציף את קורא המסך. בודקים עם NVDA ו-VoiceOver, כי הם מתנהגים שונה."
      }
    },
    {
      q: { en: "(Senior) Legal says we must be WCAG 2.2 AA by Q3 and we have 400 axe violations. Plan?", he: "(Senior) המחלקה המשפטית אומרת שחייבים להיות ב-WCAG 2.2 ברמת AA עד Q3, ויש לנו 400 הפרות axe. מה התוכנית?" },
      a: {
        en: "Stop the bleeding: CI gate on new violations immediately. Prioritise by journey (login, search, checkout, account) not by count; many violations share a root cause in the design system (one Button or Input component), so fix components first. Add manual keyboard and screen reader passes on the top flows, since axe won't find focus order or meaningless labels. Publish an accessibility statement with known issues and a contact. Track violations per journey weekly.",
        he: "קודם עוצרים את הדימום: בדיקה ב-CI על הפרות חדשות, מיד. מתעדפים לפי journey (login, חיפוש, checkout, חשבון) ולא לפי כמות; הרבה הפרות נובעות מאותו שורש ב-design system (קומפוננטת Button או Input אחת), אז מתקנים קומפוננטות קודם. מוסיפים מעברים ידניים עם מקלדת וקורא מסך על ה-flows המרכזיים, כי axe לא ימצא סדר focus או labels חסרי משמעות. מפרסמים הצהרת נגישות עם בעיות ידועות ואיש קשר. עוקבים כל שבוע אחרי הפרות לפי journey."
      }
    },
    {
      q: { en: "(Principal) How do you make accessibility stick across 30 product teams?", he: "(Principal) איך גורמים לנגישות להחזיק לאורך 30 צוותי מוצר?" },
      a: {
        en: "Make the accessible path the easy path: a design system whose components are accessible by construction (and tested with axe and screen readers), contrast-safe tokens, lint rules (eslint-plugin-jsx-a11y), axe in every E2E suite, and accessibility acceptance criteria in the definition of done. Train designers too, since half the issues start in Figma. Have a small expert group for audits and hard widgets, report per-product scores to leadership, and include disabled users in research. Treat it as quality, not a compliance project with an end date.",
        he: "הופכים את הדרך הנגישה לדרך הקלה: design system שהקומפוננטות שלו נגישות מעצם הבנייה (ונבדקות עם axe ועם קוראי מסך), tokens שבטוחים מבחינת ניגודיות, חוקי lint (eslint-plugin-jsx-a11y), axe בכל suite של E2E, וקריטריונים של נגישות ב-definition of done. מדריכים גם מעצבים, כי חצי מהבעיות מתחילות ב-Figma. מחזיקים קבוצת מומחים קטנה ל-audits ול-widgets קשים, מדווחים ציון לכל מוצר להנהלה, ומשתפים משתמשים עם מוגבלות במחקר. מתייחסים לזה כאיכות, לא כפרויקט עמידה בתקן עם תאריך סיום."
      }
    }
  ],
  quiz: [
    {
      q: { en: "What contrast ratio does WCAG AA require for normal body text?", he: "איזה יחס ניגודיות WCAG ברמת AA דורש לטקסט רגיל?" },
      options: [
        { en: "3:1", he: "3:1" },
        { en: "4.5:1", he: "4.5:1" },
        { en: "7:1", he: "7:1" },
        { en: "2:1", he: "2:1" }
      ],
      answer: 1,
      explain: {
        en: "4.5:1 for normal text at AA. 3:1 is for large text and UI components; 7:1 is the AAA level.",
        he: "4.5:1 לטקסט רגיל ברמת AA. 3:1 הוא לטקסט גדול ולרכיבי UI; 7:1 הוא רמת AAA."
      }
    },
    {
      q: { en: "You add role=\"button\" to a div. What do you still have to implement yourself?", he: "הוספת role=\"button\" ל-div. מה עוד צריך לממש בעצמך?" },
      options: [
        { en: "Nothing; ARIA adds the behaviour", he: "כלום; ARIA מוסיף את ההתנהגות" },
        { en: "Only the accessible name", he: "רק את ה-accessible name" },
        { en: "Focusability (tabindex=0) and Enter/Space handling", he: "יכולת לקבל focus (tabindex=0) וטיפול ב-Enter וב-Space" },
        { en: "The colour contrast", he: "את ניגודיות הצבעים" }
      ],
      answer: 2,
      explain: {
        en: "ARIA changes only what assistive tech is told, never behaviour. Which is why a real <button> is the better answer.",
        he: "ARIA משנה רק את מה שנאמר לטכנולוגיה המסייעת, אף פעם לא את ההתנהגות. ובגלל זה <button> אמיתי הוא התשובה הטובה יותר."
      }
    },
    {
      q: { en: "Your Playwright + axe gate passes. What can you conclude?", he: "בדיקת ה-Playwright עם axe עוברת. מה אפשר להסיק?" },
      options: [
        { en: "The page meets WCAG 2.2 AA", he: "הדף עומד ב-WCAG 2.2 ברמת AA" },
        { en: "There are no automatically detectable violations on the states you tested", he: "אין הפרות שאפשר לזהות אוטומטית במצבים שבדקת" },
        { en: "Screen readers will work perfectly", he: "קוראי מסך יעבדו בצורה מושלמת" },
        { en: "Keyboard navigation is correct", he: "ניווט המקלדת נכון" }
      ],
      answer: 1,
      explain: {
        en: "Automation covers only part of WCAG and only the DOM states you rendered (closed modals and error states may not have been tested). Manual keyboard and screen reader checks are still needed.",
        he: "אוטומציה מכסה רק חלק מ-WCAG ורק את מצבי ה-DOM שהצגת (ייתכן שמודלים סגורים ומצבי שגיאה לא נבדקו). עדיין צריך בדיקה ידנית עם מקלדת וקורא מסך."
      }
    },
    {
      q: { en: "Which image needs alt=\"\" (empty)?", he: "איזו תמונה צריכה alt=\"\" (ריק)?" },
      options: [
        { en: "The company logo that links to the home page", he: "הלוגו של החברה שמקשר לדף הבית" },
        { en: "A decorative background swirl next to a heading", he: "קישוט ברקע ליד כותרת" },
        { en: "A product photo in a shop", he: "תמונת מוצר בחנות" },
        { en: "A chart of monthly revenue", he: "גרף של הכנסות חודשיות" }
      ],
      answer: 1,
      explain: {
        en: "Decorative images get an empty alt so screen readers skip them. A linked logo needs the link's purpose, products need descriptions, charts need a text summary.",
        he: "תמונות דקורטיביות מקבלות alt ריק כדי שקוראי מסך ידלגו עליהן. לוגו שהוא קישור צריך את מטרת הקישור, מוצרים צריכים תיאור, וגרפים צריכים סיכום בטקסט."
      }
    }
  ],
  related: ["frontend-production", "react-deep", "angular-deep", "pr-integration-testing", "js-runtime-browser"]
});

INFRA.lessons.push({
  id: "web-frontend-state-data",
  track: "web",
  order: 82,
  icon: "🗂",
  level: 3,
  minutes: 18,
  title: {
    en: "Client State and Data Fetching: Server State, Caches, Optimistic Updates and Races",
    he: "מצב ומידע בצד הלקוח: server state, מטמון, עדכונים אופטימיים ומרוצים בין בקשות"
  },
  tldr: {
    en: "Most 'state management' pain comes from treating server data as client state. Split state into four kinds (server, UI, URL, form), keep server data in a query cache with clear staleness and invalidation rules, fetch in parallel instead of in waterfalls, make mutations optimistic with rollback, cancel stale requests, and reach for a global store only for truly global client state.",
    he: "רוב הכאב של 'ניהול state' מגיע מזה שמתייחסים למידע מהשרת כאילו הוא state של הלקוח. מחלקים את ה-state לארבעה סוגים (server, UI, URL, form), שומרים מידע מהשרת ב-query cache עם חוקים ברורים של התיישנות ו-invalidation, טוענים במקביל ולא ב-waterfall, עושים mutations אופטימיים עם rollback, מבטלים בקשות שהתיישנו, ומשתמשים ב-store גלובלי רק ל-state של הלקוח שבאמת גלובלי."
  },
  intro: {
    en: `<p>Two bug reports arrive on the same day. In the first, a user changes an order's status, goes back to the list, and sees the old status until they refresh. In the second, someone sends a colleague a link to "the open orders, page 3", and the colleague gets page 1 with no filter. The code has a big global store and a file full of loading flags, and nobody wants to touch either.</p>
<p>Both bugs come from the same place: the store holds things that don't belong together. In this lesson we'll sort the state of an app into four kinds and give each one a home. Then you'll see how to load data without waiting in line, how a query cache decides what is fresh, and how to make a click feel instant without lying to the user.</p>`,
    he: `<p>שני דיווחי באגים מגיעים באותו יום. בראשון, משתמש משנה סטטוס של הזמנה, חוזר לרשימה, ורואה את הסטטוס הישן עד שהוא מרענן. בשני, מישהו שולח לקולגה קישור ל"הזמנות הפתוחות, עמוד 3", והקולגה מקבל את עמוד 1 בלי פילטר. בקוד יש store גלובלי גדול וקובץ מלא בדגלי loading, ואף אחד לא רוצה לגעת בהם.</p>
<p>שני הבאגים מגיעים מאותו מקום: ה-store מחזיק דברים שלא שייכים זה לזה. בשיעור הזה נמיין את ה-state של אפליקציה לארבעה סוגים וניתן לכל אחד בית. אחר כך תראה איך טוענים מידע בלי לעמוד בתור, איך query cache מחליט מה טרי, ואיך גורמים ללחיצה להרגיש מיידית בלי לשקר למשתמש.</p>`
  },
  analogy: {
    en: "Server state is like the price tags in a supermarket: the truth lives in head office, the tags on the shelf are a copy that goes stale, and someone must decide how often to reprint them. UI state is which aisle you're standing in; nobody at head office cares. Copying every price tag into your own notebook (a global store) and then wondering why your notebook disagrees with the shelf is the bug half of all frontends have.",
    he: "Server state הוא כמו תגיות המחיר בסופרמרקט: האמת נמצאת במשרד הראשי, התגיות על המדף הן עותק שמתיישן, ומישהו צריך להחליט כל כמה זמן להדפיס אותן מחדש. UI state הוא באיזה מעבר אתה עומד; במשרד הראשי לאף אחד לא אכפת. להעתיק כל תגית מחיר למחברת שלך (store גלובלי) ואז לתהות למה המחברת לא מסכימה עם המדף, זה הבאג שיש לחצי מה-frontends."
  },
  sections: [
    {
      h: { en: "Four kinds of state, four different homes", he: "ארבעה סוגי state, ארבעה בתים שונים" },
      body: {
        en: `<p>The word "state" covers four things that behave very differently. The most useful question about each is in the third column: who owns the truth?</p>
<table>
<tr><th>Kind</th><th>Examples</th><th>Owner of the truth</th><th>Where it should live</th></tr>
<tr><td>Server state</td><td>orders, user profile, prices</td><td>the backend; you hold a possibly stale copy</td><td>a query cache (TanStack Query, SWR, RTK Query, Apollo) or Server Components</td></tr>
<tr><td>URL state</td><td>filters, sort, page, selected tab, search term</td><td>the address bar</td><td>query string / route params, so it survives reload and can be shared</td></tr>
<tr><td>Form state</td><td>half-typed values, validation errors, dirty flags</td><td>the form, until submit</td><td>the form library (React Hook Form, Angular reactive forms) or native form + FormData</td></tr>
<tr><td>UI / client state</td><td>modal open, theme, sidebar collapsed, wizard step</td><td>the browser</td><td>local component state; a small global store only if many distant components need it</td></tr>
</table>
<p>Now both bugs have a name. The stale status is <em>server state</em>: the store kept a copy and nobody refreshed it. The broken link is <em>URL state</em> that lived in the store, so it never reached the address bar. For the same reason the Back button breaks too.</p>
<p>Once you sort state this way, the "we need Redux for everything" conversation usually ends. Server state brings problems that a generic store doesn't solve: caching, deduplication, background refresh, staleness, retries, pagination, and invalidation after a write.</p>
<blockquote>💡 Real world: teams that migrate from "everything in Redux" to a query cache commonly delete most of their store code. The reducers, thunks and loading flags for API data disappear, and what remains is a small slice of true UI state.</blockquote>
<p>Server state is the hardest of the four, so most of this lesson is about it. The first problem is simply getting the data to the screen quickly.</p>`,
        he: `<p>המילה "state" מכסה ארבעה דברים שמתנהגים שונה מאוד. השאלה הכי שימושית על כל אחד נמצאת בעמודה השלישית: מי הבעלים של האמת?</p>
<table>
<tr><th>סוג</th><th>דוגמאות</th><th>בעל האמת</th><th>איפה זה צריך לגור</th></tr>
<tr><td>Server state</td><td>הזמנות, פרופיל משתמש, מחירים</td><td>ה-backend; אצלך יש עותק שאולי התיישן</td><td>query cache (TanStack Query, SWR, RTK Query, Apollo) או Server Components</td></tr>
<tr><td>URL state</td><td>פילטרים, מיון, עמוד, tab נבחר, מונח חיפוש</td><td>שורת הכתובת</td><td>query string או route params, כדי שישרוד reload ואפשר יהיה לשתף</td></tr>
<tr><td>Form state</td><td>ערכים שהוקלדו בחלקם, שגיאות validation, דגלי dirty</td><td>הטופס, עד השליחה</td><td>ספריית הטפסים (React Hook Form, Angular reactive forms) או form מובנה עם FormData</td></tr>
<tr><td>UI / client state</td><td>מודל פתוח, theme, sidebar מקופל, שלב ב-wizard</td><td>הדפדפן</td><td>state מקומי בקומפוננטה; store גלובלי קטן רק אם הרבה קומפוננטות רחוקות צריכות אותו</td></tr>
</table>
<p>עכשיו לשני הבאגים יש שם. הסטטוס הישן הוא <em>server state</em>: ה-store שמר עותק ואף אחד לא רענן אותו. הקישור השבור הוא <em>URL state</em> שגר ב-store, ולכן לא הגיע לשורת הכתובת. מאותה סיבה נשבר גם כפתור Back.</p>
<p>אחרי שממיינים את ה-state ככה, השיחה של "צריך Redux לכל דבר" בדרך כלל נגמרת. server state מביא איתו בעיות ש-store כללי לא פותר: caching, איחוד בקשות כפולות, רענון ברקע, התיישנות, retries, pagination ו-invalidation אחרי כתיבה.</p>
<blockquote>💡 מהשטח: צוותים שעוברים מ"הכול ב-Redux" ל-query cache בדרך כלל מוחקים את רוב קוד ה-store. ה-reducers, ה-thunks ודגלי ה-loading של מידע מה-API נעלמים, ומה שנשאר הוא חתיכה קטנה של UI state אמיתי.</blockquote>
<p>server state הוא הקשה מבין הארבעה, ולכן רוב השיעור עוסק בו. הבעיה הראשונה היא פשוט להביא את המידע למסך מהר.</p>`
      }
    },
    {
      h: { en: "Fetching patterns: waterfalls, render-as-you-fetch and Server Components", he: "דפוסי טעינה: waterfalls, render-as-you-fetch ו-Server Components" },
      body: {
        en: `<p>The natural way to load data in a component is also the slow one. It's called <strong>fetch-on-render</strong>: a component renders, its effect fetches, and only when the answer arrives does its child render and start a fetch of its own. With three nested components you get three round trips in a row. Look at the staircase:</p>
<pre>Page        |--GET /user (180 ms)--|
Orders                             |--GET /orders?user=7 (220 ms)--|
OrderItems                                                         |--GET /items (150 ms)--|
                                                         total ~550 ms + render time</pre>
<p>No single request here is slow. The user waits about 550 ms because each one starts only after the previous one ended. This shape is called a waterfall, and there are four ways to fix it, from the simple to the structural:</p>
<ul>
<li><strong>Hoist and parallelise.</strong> If two requests don't depend on each other, start them together, with <code>Promise.all</code> or two queries in the same component.</li>
<li><strong>Render-as-you-fetch.</strong> Start fetching on navigation and not on render. Route loaders (React Router, TanStack Router, Remix, Angular resolvers), or <code>queryClient.prefetchQuery</code> when a link gets hover or focus, often have the data ready before the component mounts.</li>
<li><strong>Fix the shape of the API.</strong> Sometimes the dependency is real, because the items need the order ids. Then a BFF endpoint or a GraphQL query can return the whole tree in one round trip. The hops happen inside the data centre, where each costs 1-2 ms instead of 150.</li>
<li><strong>Server Components and SSR data.</strong> In React Server Components (Next.js App Router) the fetch moves to the server, next to the database, and the result streams to the browser. The client cache matters less for the first load, but you still need a plan for mutations and revalidation (see <a href="#/lesson/react-deep">React in depth</a>).</li>
</ul>
<blockquote>⚠️ Production tip: look for waterfalls in the DevTools Network panel sorted by start time, or in the resource timings of your RUM tool (real user monitoring). The staircase is the signature. Count round trips on a throttled "Fast 4G" profile, where each one costs 150 ms or more.</blockquote>
<p>Now the data arrives fast. The next question is the one from our first bug: how long may we keep showing it?</p>`,
        he: `<p>הדרך הטבעית לטעון מידע בקומפוננטה היא גם הדרך האיטית. קוראים לה <strong>fetch-on-render</strong>: קומפוננטה מתרנדרת, ה-effect שלה טוען, ורק כשהתשובה מגיעה הילד שלה מתרנדר ומתחיל טעינה משלו. עם שלוש קומפוננטות מקוננות מקבלים שלושה round trips ברצף. שים לב לצורת המדרגות:</p>
<pre>Page        |--GET /user (180 ms)--|
Orders                             |--GET /orders?user=7 (220 ms)--|
OrderItems                                                         |--GET /items (150 ms)--|
                                                         total ~550 ms + render time</pre>
<p>אף בקשה כאן לא איטית לבדה. המשתמש מחכה בערך 550 ms כי כל אחת מתחילה רק אחרי שהקודמת נגמרה. לצורה הזאת קוראים waterfall, ויש ארבע דרכים לתקן אותה, מהפשוטה למבנית:</p>
<ul>
<li><strong>להעלות ולהקביל.</strong> אם שתי בקשות לא תלויות זו בזו, מתחילים אותן ביחד, עם <code>Promise.all</code> או עם שתי queries באותה קומפוננטה.</li>
<li><strong>Render-as-you-fetch.</strong> מתחילים לטעון בניווט ולא ב-render. עם route loaders (React Router, TanStack Router, Remix או resolvers של Angular), או עם <code>queryClient.prefetchQuery</code> כשמרחפים מעל קישור או כשהוא מקבל focus, המידע הרבה פעמים מוכן לפני שהקומפוננטה עולה.</li>
<li><strong>לתקן את הצורה של ה-API.</strong> לפעמים התלות אמיתית, כי הפריטים צריכים את מזהי ההזמנות. אז endpoint של BFF או query של GraphQL יכולים להחזיר את כל העץ ב-round trip אחד. הקפיצות קורות בתוך ה-data centre, ושם כל אחת עולה 1-2 ms במקום 150.</li>
<li><strong>Server Components ומידע ב-SSR.</strong> ב-React Server Components (ה-App Router של Next.js) הטעינה עוברת לשרת, ליד ה-database, והתוצאה נשלחת לדפדפן ב-stream. ה-cache בצד הלקוח פחות חשוב בטעינה הראשונה, אבל עדיין צריך תוכנית ל-mutations ול-revalidation (ראה את השיעור <a href="#/lesson/react-deep">React לעומק</a>).</li>
</ul>
<blockquote>⚠️ טיפ מה-production: מחפשים waterfalls בלשונית Network ב-DevTools, ממוינים לפי זמן התחלה, או ב-resource timings של כלי ה-RUM (ניטור של משתמשים אמיתיים). צורת המדרגות היא הסימן. סופרים round trips עם פרופיל "Fast 4G" מואט, שבו כל אחד עולה 150 ms ומעלה.</blockquote>
<p>עכשיו המידע מגיע מהר. השאלה הבאה היא זאת מהבאג הראשון שלנו: כמה זמן מותר להמשיך להציג אותו?</p>`
      }
    },
    {
      h: { en: "Query caches: staleTime, invalidation and deduplication", he: "מטמון ל-queries: staleTime, invalidation ואיחוד בקשות" },
      body: {
        en: `<p>TanStack Query (React, Vue, Solid, Svelte, Angular) and SWR treat server data as what it is: a cache. Every piece of data has a <strong>query key</strong>, and the library remembers when it was loaded. Most of the job is understanding the defaults. These are the ones of TanStack Query v5. The first two are often confused:</p>
<table>
<tr><th>Setting</th><th>Default</th><th>Meaning</th></tr>
<tr><td>staleTime</td><td>0</td><td>Data is stale immediately; it is shown from cache but refetched in the background on mount, window focus and reconnect.</td></tr>
<tr><td>gcTime</td><td>5 minutes</td><td>How long unused cache entries are kept before garbage collection (called cacheTime before v5).</td></tr>
<tr><td>retry</td><td>3 (client)</td><td>Failed queries retry 3 times with exponential backoff before showing an error.</td></tr>
<tr><td>refetchOnWindowFocus</td><td>true</td><td>Switching back to the tab refreshes stale queries.</td></tr>
</table>
<p><code>staleTime</code> answers "may I show this without asking the server again?". <code>gcTime</code> answers "how long do I keep something nobody is using?". In code it looks like this. Pay attention to the key, and to the last line:</p>
<pre>const orders = useQuery({
  queryKey: ["orders", { status, page }],     // key = identity of the data
  queryFn: ({ signal }) =&gt; api.get("/orders", { params: { status, page }, signal }),
  staleTime: 30_000,                         // fresh for 30 s: no refetch storm
  placeholderData: keepPreviousData,         // keep page 1 on screen while page 2 loads
});

// after a write, mark related data stale; active queries refetch
queryClient.invalidateQueries({ queryKey: ["orders"] });</pre>
<p>That last line fixes the first bug. After the write we mark everything under <code>["orders"]</code> as stale, and the list on screen reloads itself. The <code>placeholderData</code> line keeps page 1 visible while page 2 loads, so the table doesn't blink.</p>
<p>The library also gives you <strong>deduplication</strong>: ten components that use the same key cause one request, not ten. Two decisions stay with you.</p>
<p><strong>Choosing staleTime</strong> is a product decision: exchange rates 5 s, a product catalogue 5 min, a user's own settings until they're invalidated (<code>Infinity</code>). The default of 0 surprises teams with a burst of refetches on every tab focus. That's by design, not a bug.</p>
<p><strong>The key must contain every input</strong> of the request. If you forget <code>page</code> in the key, page 2 shows the cached data of page 1.</p>
<p>SWR has the same idea with a different vocabulary (<code>mutate</code>, and a <code>dedupingInterval</code> of 2 s by default). Apollo and Relay go further with a <strong>normalised</strong> cache, which stores entities by id, so updating one object updates every query that contains it.</p>
<p>Invalidation is correct, but it waits for the server twice: once for the write and once for the reload. For a small click that feels slow.</p>`,
        he: `<p>TanStack Query (ל-React, Vue, Solid, Svelte ו-Angular) ו-SWR מתייחסים למידע מהשרת כמו שהוא באמת: cache. לכל פיסת מידע יש <strong>query key</strong>, והספרייה זוכרת מתי היא נטענה. רוב העבודה היא להבין את ברירות המחדל. אלה של TanStack Query v5. את שתי הראשונות מבלבלים הרבה:</p>
<table>
<tr><th>הגדרה</th><th>ברירת מחדל</th><th>משמעות</th></tr>
<tr><td>staleTime</td><td>0</td><td>המידע מתיישן מיד; הוא מוצג מה-cache אבל נטען מחדש ברקע ב-mount, כשהחלון חוזר ל-focus וכשהרשת חוזרת.</td></tr>
<tr><td>gcTime</td><td>5 דקות</td><td>כמה זמן רשומות שלא בשימוש נשמרות לפני garbage collection (לפני v5 זה נקרא cacheTime).</td></tr>
<tr><td>retry</td><td>3 (בלקוח)</td><td>queries שנכשלו מנסים שוב 3 פעמים עם exponential backoff לפני שמציגים שגיאה.</td></tr>
<tr><td>refetchOnWindowFocus</td><td>true</td><td>חזרה ל-tab מרעננת queries שהתיישנו.</td></tr>
</table>
<p><code>staleTime</code> עונה על "מותר לי להציג את זה בלי לשאול שוב את השרת?". <code>gcTime</code> עונה על "כמה זמן אני שומר משהו שאף אחד לא משתמש בו?". בקוד זה נראה ככה. שים לב ל-key ולשורה האחרונה:</p>
<pre>const orders = useQuery({
  queryKey: ["orders", { status, page }],     // key = identity of the data
  queryFn: ({ signal }) =&gt; api.get("/orders", { params: { status, page }, signal }),
  staleTime: 30_000,                         // fresh for 30 s: no refetch storm
  placeholderData: keepPreviousData,         // keep page 1 on screen while page 2 loads
});

// after a write, mark related data stale; active queries refetch
queryClient.invalidateQueries({ queryKey: ["orders"] });</pre>
<p>השורה האחרונה מתקנת את הבאג הראשון. אחרי הכתיבה מסמנים את כל מה שתחת <code>["orders"]</code> כישן, והרשימה שעל המסך נטענת מחדש לבד. השורה של <code>placeholderData</code> משאירה את עמוד 1 על המסך בזמן שעמוד 2 נטען, כך שהטבלה לא מהבהבת.</p>
<p>הספרייה נותנת לך גם <strong>איחוד בקשות</strong>: עשר קומפוננטות עם אותו key גורמות לבקשה אחת, לא לעשר. שתי החלטות נשארות אצלך.</p>
<p><strong>בחירת staleTime</strong> היא החלטה של מוצר: שערי מטבע 5 שניות, קטלוג מוצרים 5 דקות, ההגדרות של המשתמש עצמו עד invalidation (<code>Infinity</code>). ברירת המחדל של 0 מפתיעה צוותים עם פרץ של טעינות בכל חזרה ל-tab. זה מכוון, לא באג.</p>
<p><strong>ה-key חייב לכלול כל קלט</strong> של הבקשה. אם שוכחים את <code>page</code> ב-key, עמוד 2 מציג מה-cache את המידע של עמוד 1.</p>
<p>ב-SWR יש אותו רעיון עם אוצר מילים אחר (<code>mutate</code>, ו-<code>dedupingInterval</code> של 2 שניות כברירת מחדל). Apollo ו-Relay הולכים רחוק יותר עם cache <strong>מנורמל</strong>, ששומר ישויות לפי id, כך שעדכון של אובייקט אחד מעדכן כל query שמכיל אותו.</p>
<p>ה-invalidation נכון, אבל הוא מחכה לשרת פעמיים: פעם לכתיבה ופעם לטעינה מחדש. בלחיצה קטנה זה מרגיש איטי.</p>`
      }
    },
    {
      h: { en: "Optimistic updates and rollback", he: "עדכונים אופטימיים ו-rollback" },
      body: {
        en: `<p>An optimistic update shows the result of a write before the server confirms it, so a "like" or a "mark as done" feels instant even at 300 ms latency. In exchange, you need a way back when the server says no. The contract has five steps: <strong>snapshot, apply, call, roll back on error, reconcile on settle</strong>. Find them in the code by the numbers in the comments (the call itself is <code>mutationFn</code>):</p>
<pre>const toggleDone = useMutation({
  mutationFn: (todo) =&gt; api.patch("/todos/" + todo.id, { done: !todo.done },
                                 { headers: { "Idempotency-Key": todo.opId } }),
  onMutate: async (todo) =&gt; {
    await queryClient.cancelQueries({ queryKey: ["todos"] });      // stop in-flight refetch overwriting us
    const previous = queryClient.getQueryData(["todos"]);          // 1. snapshot
    queryClient.setQueryData(["todos"], (old) =&gt;                  // 2. apply
      old.map(t =&gt; t.id === todo.id ? { ...t, done: !t.done } : t));
    return { previous };
  },
  onError: (_err, _todo, ctx) =&gt; {
    queryClient.setQueryData(["todos"], ctx.previous);             // 3. roll back
    toast.error("Couldn't save. Try again.");
  },
  onSettled: () =&gt; queryClient.invalidateQueries({ queryKey: ["todos"] }), // 4. reconcile
});</pre>
<p>The line that people forget is <code>cancelQueries</code>. Without it, a refetch that started before the click can come back with the old value and overwrite the new one, and the checkbox flickers. If the write fails, <code>onError</code> restores the snapshot and tells the user. In both cases <code>onSettled</code> asks the server for the truth.</p>
<p>Use this for actions that almost always succeed, matter little and can be undone: likes, reorder, toggles, rename. Don't use it for payments, for anything with server-side validation that the user must see (stock, credit limits), or for actions you can't take back, such as sending an email. There, show a pending state.</p>
<blockquote>⚠️ Production tip: optimistic UIs retry, and users double-click. Send an idempotency key per user action, so the server applies it once. React 19's <code>useOptimistic</code> gives the same pattern for Server Actions.</blockquote>
<p>We've already met one race here, between a click and an old refetch. There is a more common one.</p>`,
        he: `<p>Optimistic update מציג את התוצאה של כתיבה לפני שהשרת אישר אותה, כך ש"like" או "סמן כבוצע" מרגישים מיידיים גם עם latency של 300 ms. בתמורה צריך דרך חזרה למקרה שהשרת אומר לא. בחוזה יש חמישה צעדים: <strong>snapshot, להחיל, לקרוא לשרת, rollback בשגיאה, ליישר קו בסוף</strong>. מצא אותם בקוד לפי המספרים בהערות (הקריאה עצמה היא <code>mutationFn</code>):</p>
<pre>const toggleDone = useMutation({
  mutationFn: (todo) =&gt; api.patch("/todos/" + todo.id, { done: !todo.done },
                                 { headers: { "Idempotency-Key": todo.opId } }),
  onMutate: async (todo) =&gt; {
    await queryClient.cancelQueries({ queryKey: ["todos"] });      // stop in-flight refetch overwriting us
    const previous = queryClient.getQueryData(["todos"]);          // 1. snapshot
    queryClient.setQueryData(["todos"], (old) =&gt;                  // 2. apply
      old.map(t =&gt; t.id === todo.id ? { ...t, done: !t.done } : t));
    return { previous };
  },
  onError: (_err, _todo, ctx) =&gt; {
    queryClient.setQueryData(["todos"], ctx.previous);             // 3. roll back
    toast.error("Couldn't save. Try again.");
  },
  onSettled: () =&gt; queryClient.invalidateQueries({ queryKey: ["todos"] }), // 4. reconcile
});</pre>
<p>השורה ששוכחים היא <code>cancelQueries</code>. בלעדיה, טעינה שהתחילה לפני הלחיצה יכולה לחזור עם הערך הישן ולדרוס את החדש, וה-checkbox מהבהב. אם הכתיבה נכשלת, <code>onError</code> מחזיר את ה-snapshot ומעדכן את המשתמש. בשני המקרים <code>onSettled</code> מבקש מהשרת את האמת.</p>
<p>משתמשים בזה לפעולות שכמעט תמיד מצליחות, שהסיכון בהן נמוך ושאפשר לבטל: likes, שינוי סדר, toggles, שינוי שם. לא משתמשים בזה לתשלומים, לדברים עם validation בשרת שהמשתמש חייב לראות (מלאי, מסגרת אשראי), או לפעולות שאי אפשר להחזיר, כמו שליחת מייל. שם מציגים מצב pending.</p>
<blockquote>⚠️ טיפ מה-production: UI אופטימי עושה retries, ומשתמשים לוחצים פעמיים. שולחים idempotency key לכל פעולה של משתמש, כדי שהשרת יחיל אותה פעם אחת. ב-React 19 יש את <code>useOptimistic</code>, שנותן את אותה תבנית ל-Server Actions.</blockquote>
<p>כבר פגשנו כאן race אחד, בין לחיצה לטעינה ישנה. יש אחד נפוץ יותר.</p>`
      }
    },
    {
      h: { en: "Races, pagination and real-time updates", he: "מרוצים בין בקשות, pagination ועדכונים בזמן אמת" },
      body: {
        en: `<p>The user types "re" into the search box, and then "react". Request A ("re") is slow and request B ("react") is fast. B is shown, then A arrives and overwrites the screen with results for "re". This is <strong>the stale-response race</strong>, and every search box, filter and tab switch has it unless you handle it.</p>
<p>In plain React the fix is to cancel the old request when a new one starts. The important line is the last one in the effect:</p>
<pre>useEffect(() =&gt; {
  const ctrl = new AbortController();
  fetch("/api/search?q=" + encodeURIComponent(q), { signal: ctrl.signal })
    .then(r =&gt; r.json())
    .then(setResults)
    .catch(e =&gt; { if (e.name !== "AbortError") setError(e); });
  return () =&gt; ctrl.abort();      // new q or unmount: cancel the old request
}, [q]);</pre>
<p>React runs that cleanup before the next effect, so request A is aborted the moment <code>q</code> changes. The <code>catch</code> ignores <code>AbortError</code>, because a request we cancelled ourselves isn't an error.</p>
<p>Query libraries solve this by key: the response for <code>["search","re"]</code> can't land in <code>["search","react"]</code>. They also pass you a <code>signal</code> to cancel with. In both cases add a debounce of 200-300 ms, so you don't send a request per keystroke.</p>
<p><strong>Long lists</strong> have a race of their own. Offset pagination (<code>?page=40</code>) skips or duplicates rows when items are inserted while the user scrolls, and it gets slow on deep pages. <strong>Cursor</strong> pagination (<code>?after=ord_8f3a&amp;limit=50</code>) is stable and fast, so prefer it for feeds. An infinite list also needs three things on the client:</p>
<ul>
<li><code>useInfiniteQuery</code>, which caches the pages together;</li>
<li><strong>virtualisation</strong> (TanStack Virtual, CDK virtual scroll), so 10,000 rows don't become 10,000 DOM nodes;</li>
<li>scroll restoration on Back.</li>
</ul>
<p>And keep the page or cursor in the URL. That fixes our second bug: a shared link opens the same view.</p>
<p><strong>Real-time updates</strong> go into the same cache. When a WebSocket or SSE event says "order 42 changed", either patch the cache directly (<code>setQueryData</code>) for high-frequency data, or invalidate the key and let the library refetch for low-frequency data. Don't build a second store in parallel for pushed data.</p>
<p>Server data and the URL now have a home. What's left for the global store?</p>`,
        he: `<p>המשתמש מקליד בתיבת החיפוש "re", ואחר כך "react". בקשה A (של "re") איטית, ובקשה B (של "react") מהירה. B מוצגת, ואז A מגיעה ודורסת את המסך עם תוצאות של "re". זה <strong>ה-race של תשובה שהתיישנה</strong>, והוא קיים בכל תיבת חיפוש, פילטר ומעבר בין tabs, אלא אם מטפלים בו.</p>
<p>ב-React רגיל התיקון הוא לבטל את הבקשה הישנה כשמתחילה חדשה. השורה החשובה היא האחרונה בתוך ה-effect:</p>
<pre>useEffect(() =&gt; {
  const ctrl = new AbortController();
  fetch("/api/search?q=" + encodeURIComponent(q), { signal: ctrl.signal })
    .then(r =&gt; r.json())
    .then(setResults)
    .catch(e =&gt; { if (e.name !== "AbortError") setError(e); });
  return () =&gt; ctrl.abort();      // new q or unmount: cancel the old request
}, [q]);</pre>
<p>React מריץ את ה-cleanup הזה לפני ה-effect הבא, ולכן בקשה A מבוטלת ברגע ש-<code>q</code> משתנה. ה-<code>catch</code> מתעלם מ-<code>AbortError</code>, כי בקשה שביטלנו בעצמנו היא לא שגיאה.</p>
<p>ספריות query פותרות את זה לפי key: התשובה של <code>["search","re"]</code> לא יכולה לנחות ב-<code>["search","react"]</code>. הן גם מעבירות לך <code>signal</code> לביטול. בשני המקרים מוסיפים debounce של 200-300 ms, כדי לא לשלוח בקשה על כל הקשה.</p>
<p>ל<strong>רשימות ארוכות</strong> יש race משלהן. pagination לפי offset (<code>?page=40</code>) מדלג על שורות או מכפיל אותן כשנוספים פריטים בזמן שהמשתמש גולל, ונהיה איטי בעמודים עמוקים. pagination לפי <strong>cursor</strong> (<code>?after=ord_8f3a&amp;limit=50</code>) יציב ומהיר, ולכן הוא עדיף ל-feeds. רשימה אינסופית צריכה עוד שלושה דברים בצד הלקוח:</p>
<ul>
<li><code>useInfiniteQuery</code>, ששומר את העמודים ביחד ב-cache;</li>
<li><strong>וירטואליזציה</strong> (TanStack Virtual, CDK virtual scroll), כדי ש-10,000 שורות לא יהפכו ל-10,000 nodes ב-DOM;</li>
<li>שחזור של מיקום הגלילה בלחיצה על Back.</li>
</ul>
<p>ואת העמוד או ה-cursor שומרים ב-URL. זה מתקן את הבאג השני שלנו: קישור משותף פותח את אותה תצוגה.</p>
<p><strong>עדכונים בזמן אמת</strong> נכנסים לאותו cache. כש-event של WebSocket או SSE אומר "הזמנה 42 השתנתה", יש שתי דרכים: למידע שמשתנה בתדירות גבוהה מעדכנים את ה-cache ישירות (<code>setQueryData</code>), ולמידע בתדירות נמוכה עושים invalidation ל-key ונותנים לספרייה לטעון מחדש. לא בונים store נוסף במקביל למידע שנדחף מהשרת.</p>
<p>למידע מהשרת ול-URL כבר יש בית. מה נשאר ל-store הגלובלי?</p>`
      }
    },
    {
      h: { en: "Global stores, signals, and the full-stack view (BFF, GraphQL)", he: "מצב גלובלי (stores ו-signals) והמבט של מפתח full-stack" },
      body: {
        en: `<p>Usually very little: a summary of the logged-in user, feature flags, the theme, a shopping cart before checkout, the document of a multi-step editor. For that remainder there are four common tools. Compare the last column, because they differ mainly in what they're good for:</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Good fit</th></tr>
<tr><td>React context + useReducer</td><td>built-in</td><td>rarely changing values (theme, locale); frequent updates re-render every consumer</td></tr>
<tr><td>Redux Toolkit</td><td>one store, actions, reducers, devtools time travel</td><td>large teams needing strict patterns and auditability; RTK Query covers server state</td></tr>
<tr><td>Zustand / Jotai</td><td>small store with selectors / atoms</td><td>most apps' remaining global state, minimal boilerplate</td></tr>
<tr><td>Signals (Angular, Preact, Solid, Vue refs)</td><td>fine-grained reactive values; only dependants update</td><td>Angular's default model now; high-frequency UI like editors and dashboards</td></tr>
</table>
<p>If you're not sure, start with local component state, and move to a small store only when prop drilling (passing a value through components that don't use it) starts to hurt.</p>
<p>Before you add any tool, check whether the problem is in the frontend at all. Many "frontend state" problems are really problems of <strong>API shape</strong>. If a screen needs five calls and joins them on the client, no store will make it simple.</p>
<p>One option is a <strong>BFF</strong> (Backend for Frontend) that the frontend team owns. It aggregates calls, trims fields and holds the OAuth tokens on the server. Another is <strong>GraphQL</strong>, where the client asks for exactly the tree it needs and a normalised cache keeps the entities consistent. It has operational costs of its own (see <a href="#/lesson/arch-graphql-production">GraphQL in production</a>). With Server Components, part of that BFF moves into the server of the frontend framework itself.</p>
<blockquote>💡 Real world: a good interview answer to "Redux or Context?" is a question back: "What state? Server data goes in a query cache, filters go in the URL, forms in the form library. For what's left, the smallest tool that avoids prop drilling."</blockquote>
<p>That's also the answer to the two tickets from the morning. The order status moved to a query cache with invalidation after the write, the filter and the page moved to the URL, and most of the store could be deleted. When you meet the next state bug, ask first who owns the truth. To see where these patterns sit inside React itself, continue with <a href="#/lesson/react-deep">React in depth</a>.</p>`,
        he: `<p>בדרך כלל מעט מאוד: תקציר של המשתמש המחובר, feature flags, ה-theme, עגלת קניות לפני checkout, המסמך של editor עם כמה שלבים. בשביל השארית הזאת יש ארבעה כלים נפוצים. השווה את העמודה האחרונה, כי הם שונים בעיקר במה שהם טובים בו:</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>מתאים ל-</th></tr>
<tr><td>React context + useReducer</td><td>מובנה</td><td>ערכים שכמעט לא משתנים (theme, locale); עדכונים תכופים מרנדרים מחדש כל צרכן</td></tr>
<tr><td>Redux Toolkit</td><td>store אחד, actions, reducers, devtools עם time travel</td><td>צוותים גדולים שצריכים תבניות קשיחות ויכולת מעקב; RTK Query מכסה server state</td></tr>
<tr><td>Zustand / Jotai</td><td>store קטן עם selectors או atoms</td><td>ה-state הגלובלי שנשאר ברוב האפליקציות, עם מינימום boilerplate</td></tr>
<tr><td>Signals (Angular, Preact, Solid, Vue refs)</td><td>ערכים ריאקטיביים ברזולוציה עדינה; רק מי שתלוי מתעדכן</td><td>המודל ברירת המחדל של Angular היום; UI בתדירות גבוהה כמו editors ו-dashboards</td></tr>
</table>
<p>אם אתה לא בטוח, התחל עם state מקומי בקומפוננטה, ועבור ל-store קטן רק כש-prop drilling (העברה של ערך דרך קומפוננטות שלא משתמשות בו) מתחיל להציק.</p>
<p>לפני שמוסיפים כלי, כדאי לבדוק אם הבעיה בכלל נמצאת ב-frontend. הרבה בעיות של "state ב-frontend" הן בעצם בעיות של <strong>הצורה של ה-API</strong>. אם מסך צריך חמש קריאות ומחבר אותן בצד הלקוח, שום store לא יהפוך אותו לפשוט.</p>
<p>אפשרות אחת היא <strong>BFF</strong> (Backend for Frontend) שצוות ה-frontend מחזיק. הוא מאחד קריאות, מקצץ שדות ומחזיק את ה-OAuth tokens בשרת. אפשרות אחרת היא <strong>GraphQL</strong>, שבו הלקוח מבקש בדיוק את העץ שהוא צריך, ו-cache מנורמל שומר על עקביות של הישויות. יש לו עלויות תפעול משלו (ראה את השיעור <a href="#/lesson/arch-graphql-production">GraphQL בפרודקשן</a>). עם Server Components, חלק מה-BFF הזה עובר לתוך השרת של ה-framework עצמו.</p>
<blockquote>💡 מהשטח: תשובה טובה בראיון לשאלה "Redux או Context?" היא שאלה בחזרה: "איזה state? מידע מהשרת הולך ל-query cache, פילטרים ל-URL, טפסים לספריית הטפסים. ולמה שנשאר, הכלי הכי קטן שחוסך prop drilling."</blockquote>
<p>זאת גם התשובה לשני ה-tickets מהבוקר. הסטטוס של ההזמנה עבר ל-query cache עם invalidation אחרי הכתיבה, הפילטר והעמוד עברו ל-URL, ואת רוב ה-store אפשר היה למחוק. בבאג ה-state הבא שתפגוש, שאל קודם מי הבעלים של האמת. כדי לראות איפה התבניות האלה יושבות בתוך React עצמו, המשך אל <a href="#/lesson/react-deep">React לעומק</a>.</p>`
      }
    }
  ],
  diagram: `             +---------------- browser ----------------+
 URL  ------>| route params / ?status=open&page=2       |
             |        |                                |
             |        v                                |
             |  [query cache] key=["orders",{open,2}]  |<--- invalidate / setQueryData
             |   fresh? serve : serve stale + refetch  |      (mutation, WebSocket event)
             |        |                                |
             |  components  <-- UI state (local) / small global store
             |        |                                |
             |  [form state] -- submit --> mutation ---+--> BFF / API --> DB
             +-----------------------------------------+`,
  handsOn: [
    {
      cmd: "npm i @tanstack/react-query @tanstack/react-query-devtools",
      what: {
        en: "Install the query cache and its devtools; open the devtools panel and watch queries go fresh → stale → refetching as you switch tabs.",
        he: "מתקינים את ה-query cache ואת ה-devtools שלו; פותחים את הפאנל ורואים queries עוברים בין fresh, stale ו-refetching כשמחליפים tabs."
      }
    },
    {
      cmd: "Chrome DevTools > Network > Throttling: Fast 4G, sort by Waterfall",
      what: {
        en: "Find request waterfalls: sequential bars that could start together. Count round trips before first meaningful content.",
        he: "מוצאים waterfalls של בקשות: פסים ברצף שיכלו להתחיל ביחד. סופרים round trips עד לתוכן המשמעותי הראשון."
      }
    },
    {
      cmd: "Chrome DevTools > Network > right-click request > Block request URL, then click \"Save\"",
      what: {
        en: "Test your optimistic update's rollback path: the write fails, the UI must revert and show an error.",
        he: "בודקים את מסלול ה-rollback של ה-optimistic update: הכתיבה נכשלת, וה-UI חייב לחזור אחורה ולהציג שגיאה."
      }
    },
    {
      cmd: "curl -s \"https://api.example.com/v1/orders?after=ord_8f3a&limit=50\" | jq \".next_cursor, (.items | length)\"",
      what: {
        en: "Inspect a cursor-paginated API: each page returns the cursor for the next one, stable even while new orders are inserted.",
        he: "בודקים API עם pagination לפי cursor: כל עמוד מחזיר את ה-cursor של העמוד הבא, ויציב גם כשנוספות הזמנות חדשות."
      }
    }
  ],
  mnemonic: {
    en: "Server, URL, Form, UI: four kinds, four homes. Server data is a cache: key it, stale it, invalidate it. Optimistic = snapshot, apply, call, roll back. Every async UI needs an abort.",
    he: "Server, URL, Form, UI: ארבעה סוגים, ארבעה בתים. מידע מהשרת הוא cache: נותנים לו key, מגדירים מתי הוא מתיישן, ועושים invalidation. אופטימי = snapshot, להחיל, לקרוא, rollback. לכל UI אסינכרוני צריך abort."
  },
  pitfalls: [
    {
      en: "Copying API responses into a global store, then hand-writing loading flags, refetch timers and invalidation, and getting them wrong. Use a query cache.",
      he: "להעתיק תשובות API ל-store גלובלי, ואז לכתוב ידנית דגלי loading, טיימרים לטעינה מחדש ו-invalidation, ולטעות בהם. משתמשים ב-query cache."
    },
    {
      en: "Query keys missing a parameter (page, filter, tenant id); users see another page's or even another tenant's cached data.",
      he: "query keys בלי אחד הפרמטרים (עמוד, פילטר, tenant id); משתמשים רואים מה-cache מידע של עמוד אחר, או אפילו של tenant אחר."
    },
    {
      en: "Optimistic updates without rollback or without cancelling in-flight refetches; a late response overwrites the optimistic value and the UI flickers back.",
      he: "Optimistic updates בלי rollback או בלי ביטול טעינות שכבר באוויר; תשובה מאוחרת דורסת את הערך האופטימי וה-UI מהבהב אחורה."
    },
    {
      en: "Filters and pagination kept only in memory: Back, reload and shared links all lose the user's view.",
      he: "פילטרים ו-pagination שנשמרים רק בזיכרון: Back, reload וקישורים משותפים מאבדים כולם את התצוגה של המשתמש."
    }
  ],
  interview: [
    {
      q: { en: "(Junior) A search box sometimes shows results for an older query. Why, and how do you fix it?", he: "(Junior) תיבת חיפוש מציגה לפעמים תוצאות של חיפוש קודם. למה, ואיך מתקנים?" },
      a: {
        en: "Responses arrive out of order: an older, slower request resolves after the newer one and overwrites it. Cancel the previous request with AbortController in the effect cleanup (or ignore responses whose query isn't current), debounce typing, or use a query library that keys results by the search term.",
        he: "התשובות מגיעות לא לפי הסדר: בקשה ישנה ואיטית חוזרת אחרי החדשה ודורסת אותה. מבטלים את הבקשה הקודמת עם AbortController ב-cleanup של ה-effect (או מתעלמים מתשובות שה-query שלהן כבר לא עדכני), עושים debounce להקלדה, או משתמשים בספריית query ששומרת תוצאות לפי מונח החיפוש."
      }
    },
    {
      q: { en: "(Mid) Explain staleTime vs gcTime in TanStack Query and pick values for a product page.", he: "(Mid) תסביר את ההבדל בין staleTime ל-gcTime ב-TanStack Query ותבחר ערכים לדף מוצר." },
      a: {
        en: "staleTime is how long data counts as fresh (no background refetch); gcTime is how long unused data stays in memory for instant display if you come back. Product details: staleTime around 60 s (prices may change, but not every focus), gcTime default 5 min so Back is instant. Stock level: separate query with staleTime of a few seconds, or pushed updates.",
        he: "staleTime הוא כמה זמן המידע נחשב טרי (בלי טעינה ברקע); gcTime הוא כמה זמן מידע שלא בשימוש נשאר בזיכרון כדי להציג אותו מיד אם חוזרים. פרטי מוצר: staleTime של בערך 60 שניות (מחירים יכולים להשתנות, אבל לא בכל focus), gcTime בברירת המחדל של 5 דקות כדי ש-Back יהיה מיידי. רמת מלאי: query נפרד עם staleTime של כמה שניות, או עדכונים שנדחפים מהשרת."
      }
    },
    {
      q: { en: "(Senior) Our dashboard makes 14 API calls on load and takes 4 s on mobile. How do you approach it?", he: "(Senior) ה-dashboard שלנו עושה 14 קריאות API בטעינה ולוקח 4 שניות במובייל. איך ניגשים לזה?" },
      a: {
        en: "Measure first: a throttled waterfall and RUM timings to see which calls are sequential and which are on the critical path. Parallelise independent calls and start them in the route loader, not in effects. Prefetch on navigation intent. Then fix the shape: a BFF endpoint (or GraphQL query) for the above-the-fold data, returned in one round trip, possibly server-rendered/streamed; lazy-load below-the-fold widgets when visible. Set sensible staleTime so revisits are instant. Track LCP and the number of requests before first render as a budget.",
        he: "קודם מודדים: waterfall עם רשת מואטת ו-timings מ-RUM, כדי לראות אילו קריאות רצות ברצף ואילו נמצאות ב-critical path. מקבילים קריאות בלתי תלויות ומתחילים אותן ב-route loader, לא ב-effects. עושים prefetch כשיש כוונת ניווט. אחר כך מתקנים את הצורה: endpoint של BFF (או query של GraphQL) למידע שמעל הקפל, שחוזר ב-round trip אחד, אולי עם render בשרת ו-streaming; ו-lazy load ל-widgets שמתחת לקפל כשהם נראים. מגדירים staleTime הגיוני כדי שביקור חוזר יהיה מיידי. עוקבים אחרי LCP ואחרי מספר הבקשות לפני ה-render הראשון כ-budget."
      }
    },
    {
      q: { en: "(Senior) When would you NOT use an optimistic update?", he: "(Senior) מתי לא היית משתמש ב-optimistic update?" },
      a: {
        en: "When failure is likely or meaningful (payments, stock reservation, server-side validation the user must react to), when the action triggers irreversible side effects (emails, transfers), or when the server computes the result (totals with tax, generated ids the UI depends on). Then show a pending state, disable double submission, and use an idempotency key.",
        he: "כשכישלון סביר או משמעותי (תשלומים, שריון מלאי, validation בשרת שהמשתמש צריך להגיב אליו), כשהפעולה מפעילה תוצאות שאי אפשר להחזיר (מיילים, העברות), או כשהשרת מחשב את התוצאה (סכומים עם מע\"מ, מזהים שנוצרים וה-UI תלוי בהם). אז מציגים מצב pending, חוסמים שליחה כפולה ומשתמשים ב-idempotency key."
      }
    },
    {
      q: { en: "(Principal) Five frontend teams each invented their own data layer. What do you standardise and what do you leave free?", he: "(Principal) חמישה צוותי frontend המציאו כל אחד שכבת מידע משלו. מה מתקננים ומה משאירים חופשי?" },
      a: {
        en: "Standardise the boundaries: one query cache library and a shared, typed API client generated from OpenAPI/GraphQL schemas (with auth, retries, idempotency keys, tracing headers and error shapes built in); conventions for query keys, URL state and invalidation after mutations; performance budgets (requests before first render, LCP). Leave UI state choices to teams. Decide BFF ownership explicitly (frontend team owns it, platform provides the template). Measure with RUM, not opinions, and migrate one team as the reference before mandating.",
        he: "מתקננים את הגבולות: ספריית query cache אחת ו-API client משותף עם טיפוסים שנוצר מ-schemas של OpenAPI או GraphQL (עם auth, retries, idempotency keys, headers של tracing ומבנה שגיאות מובנים); קונבנציות ל-query keys, ל-URL state ול-invalidation אחרי mutations; ו-budgets של ביצועים (בקשות לפני ה-render הראשון, LCP). את הבחירות של UI state משאירים לצוותים. מחליטים במפורש מי הבעלים של ה-BFF (צוות ה-frontend מחזיק אותו, הפלטפורמה נותנת template). מודדים עם RUM ולא עם דעות, ומעבירים צוות אחד כ-reference לפני שמחייבים את כולם."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Where should the selected filters of a product list live?", he: "איפה צריכים לגור הפילטרים שנבחרו ברשימת מוצרים?" },
      options: [
        { en: "In a global Redux store", he: "ב-store גלובלי של Redux" },
        { en: "In the URL query string", he: "ב-query string של ה-URL" },
        { en: "In localStorage", he: "ב-localStorage" },
        { en: "In the query cache", he: "ב-query cache" }
      ],
      answer: 1,
      explain: {
        en: "Filters are URL state: they must survive reload and Back, and be shareable. The query cache then keys data by those URL values.",
        he: "פילטרים הם URL state: הם חייבים לשרוד reload ו-Back, ואפשר לשתף אותם. ה-query cache אחר כך שומר את המידע לפי הערכים האלה מה-URL."
      }
    },
    {
      q: { en: "With TanStack Query defaults (staleTime 0), what happens when the user returns to the browser tab?", he: "עם ברירות המחדל של TanStack Query (staleTime של 0), מה קורה כשהמשתמש חוזר ל-tab בדפדפן?" },
      options: [
        { en: "Nothing; data is cached for 5 minutes", he: "כלום; המידע שמור ב-cache ל-5 דקות" },
        { en: "The screen goes blank and reloads", he: "המסך מתרוקן ונטען מחדש" },
        { en: "Cached data stays on screen and active queries refetch in the background", he: "המידע מה-cache נשאר על המסך ו-queries פעילים נטענים מחדש ברקע" },
        { en: "All queries are deleted", he: "כל ה-queries נמחקים" }
      ],
      answer: 2,
      explain: {
        en: "Stale data is shown immediately and revalidated in the background (refetchOnWindowFocus). The 5 minutes is gcTime, for unused data.",
        he: "מידע שהתיישן מוצג מיד ומתעדכן ברקע (refetchOnWindowFocus). ה-5 דקות הן gcTime, למידע שלא בשימוש."
      }
    },
    {
      q: { en: "Why does an optimistic mutation call cancelQueries in onMutate?", he: "למה mutation אופטימי קורא ל-cancelQueries ב-onMutate?" },
      options: [
        { en: "To save bandwidth", he: "כדי לחסוך רוחב פס" },
        { en: "So an in-flight refetch with old data can't overwrite the optimistic value", he: "כדי שטעינה שכבר באוויר עם מידע ישן לא תדרוס את הערך האופטימי" },
        { en: "Because mutations and queries can't run together", he: "כי mutations ו-queries לא יכולים לרוץ ביחד" },
        { en: "To trigger the rollback", he: "כדי להפעיל את ה-rollback" }
      ],
      answer: 1,
      explain: {
        en: "A refetch that started before the write would return pre-write data and replace the optimistic update, making the UI flicker back.",
        he: "טעינה שהתחילה לפני הכתיבה תחזיר מידע מלפני הכתיבה ותחליף את העדכון האופטימי, וה-UI יהבהב אחורה."
      }
    },
    {
      q: { en: "Users report duplicated and missing items while scrolling a busy feed. Most likely cause?", he: "משתמשים מדווחים על פריטים כפולים וחסרים בזמן גלילה ב-feed עמוס. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "Offset pagination while new items are being inserted", he: "Pagination לפי offset בזמן שנוספים פריטים חדשים" },
        { en: "Too low a gcTime", he: "gcTime נמוך מדי" },
        { en: "Missing virtualisation", he: "חוסר בווירטואליזציה" },
        { en: "HTTP/2 multiplexing", he: "Multiplexing של HTTP/2" }
      ],
      answer: 0,
      explain: {
        en: "Inserts shift offsets, so page N+1 repeats or skips rows. Cursor pagination anchors on the last item seen.",
        he: "הוספות מזיזות את ה-offsets, ולכן עמוד N+1 חוזר על שורות או מדלג עליהן. Pagination לפי cursor נעוץ בפריט האחרון שנראה."
      }
    }
  ],
  related: ["react-deep", "angular-deep", "js-runtime-browser", "pr-realtime-protocols", "arch-graphql-production", "pr-api-design"]
});

INFRA.lessons.push({
  id: "qa-e2e-automation",
  track: "reliability",
  order: 200,
  icon: "🎭",
  level: 2,
  minutes: 19,
  title: {
    en: "E2E and UI Automation for SDETs: Playwright in Depth, Page Objects, Mocks and Flake-Free Design",
    he: "E2E ואוטומציית UI ל-SDET: Playwright לעומק, Page Objects, mocks ותכנון בלי flakiness"
  },
  tldr: {
    en: "E2E tests are the most expensive tests you own, so keep them for the critical journeys and make each one deterministic: isolated browser contexts, user-facing locators, web-first assertions instead of sleeps, login once via storageState, data created per test through the API, third parties mocked at the network layer, and traces on failure. Then scale with sharding and treat every retry as a bug report.",
    he: "בדיקות E2E הן הבדיקות הכי יקרות שיש לך, אז שומרים אותן ל-journeys הקריטיים ועושים כל אחת דטרמיניסטית: browser contexts מבודדים, locators שמבוססים על מה שהמשתמש רואה, web-first assertions במקום sleeps, login פעם אחת דרך storageState, מידע שנוצר לכל test דרך ה-API, צדדים שלישיים עם mock ברמת הרשת, ו-traces כשיש כישלון. אחר כך מגדילים עם sharding, ומתייחסים לכל retry כאל דיווח על באג."
  },
  intro: {
    en: `<p>You join a team with a red build. "Just run it again", they tell you, and the second time it's green. There are hundreds of browser tests, the suite takes most of an hour, and when it fails nobody opens the report, because it's "probably the flaky one". Last week a broken checkout reached production behind exactly such a red build.</p>
<p>A suite like that costs time every day and protects nobody. The good news is that flaky tests are rarely bad luck: almost all of them come from a short list of causes, and each has a known fix. In this lesson you'll decide what deserves a browser test, write tests in Playwright that wait for the right thing, give each one its own data, and run them in parallel with a trace that explains every failure.</p>`,
    he: `<p>הצטרפת לצוות עם build אדום. "פשוט תריץ שוב", אומרים לך, ובפעם השנייה הוא ירוק. יש מאות בדיקות דפדפן, ה-suite לוקח כמעט שעה, וכשהוא נכשל אף אחד לא פותח את ה-report, כי זאת "בטח הבדיקה ה-flaky". בשבוע שעבר checkout שבור הגיע ל-production מאחורי בדיוק build אדום כזה.</p>
<p>suite כזה עולה זמן בכל יום ולא מגן על אף אחד. החדשות הטובות הן שבדיקות flaky הן כמעט אף פעם לא מזל רע: כמעט כולן מגיעות מרשימה קצרה של סיבות, ולכל אחת יש תיקון ידוע. בשיעור הזה תחליט מה מצדיק בדיקת דפדפן, תכתוב ב-Playwright בדיקות שמחכות לדבר הנכון, תיתן לכל אחת מידע משלה, ותריץ אותן במקביל עם trace שמסביר כל כישלון.</p>`
  },
  analogy: {
    en: "An E2E suite is a mystery shopper programme. Each shopper walks the real store from the door to the till, which catches problems no single department would see. But shoppers are expensive and moody: if one waits a random 3 seconds at each shelf, or shares a trolley with another shopper, their reports become noise. So you send few shoppers, on the routes that matter, each with their own trolley and a body camera (the trace).",
    he: "Suite של E2E הוא כמו תוכנית של לקוחות סמויים. כל לקוח עובר בחנות האמיתית מהדלת ועד הקופה, וזה תופס בעיות שאף מחלקה לבד לא הייתה רואה. אבל לקוחות סמויים יקרים ולא יציבים: אם אחד מחכה 3 שניות אקראיות בכל מדף, או חולק עגלה עם לקוח אחר, הדיווחים שלו הופכים לרעש. אז שולחים מעט לקוחות, במסלולים שחשובים, כל אחד עם עגלה משלו ומצלמת גוף (ה-trace)."
  },
  sections: [
    {
      h: { en: "What deserves an E2E test", he: "מה מצדיק בדיקת E2E" },
      body: {
        en: `<p>An end-to-end (E2E) test drives a real browser against a deployed system. It catches what no other test can: broken wiring between the frontend, the API, auth, config and the CDN. The price is that it's 100-1000x slower than a unit test and has many more ways to fail for reasons that have nothing to do with your change.</p>
<p>So the first decision is what not to test this way. The full picture is in the lesson on <a href="#/lesson/pr-test-strategy">test strategy</a>. For E2E, three rules are enough:</p>
<ul>
<li><strong>Test the journeys that make money or make the news:</strong> sign up, log in (including SSO and MFA), search, checkout and payment, password reset, and the core job people use the product for. That's usually 10-50 tests, not 2,000.</li>
<li><strong>Push everything else down.</strong> Validation rules, every error message, permission matrices and edge cases belong in unit, component or API tests, which run in milliseconds.</li>
<li><strong>Ask of every E2E test:</strong> which bug would this catch that a cheaper test would miss? If the answer is "none", it's a component test in an expensive costume.</li>
</ul>
<p>Try the rules on these five checks. Cover the right column and guess the layer first:</p>
<table>
<tr><th>Check</th><th>Best layer</th></tr>
<tr><td>Price rounding rules</td><td>Unit</td></tr>
<tr><td>Form shows an error under an invalid field</td><td>Component test (Playwright component testing, Testing Library)</td></tr>
<tr><td>POST /orders rejects an expired coupon</td><td>API test</td></tr>
<tr><td>A new user can sign up, buy, and see the order in "My orders"</td><td>E2E</td></tr>
<tr><td>The page is not broken visually in Safari</td><td>E2E + visual snapshot</td></tr>
</table>
<p>Only the last two need the whole system. The others would be slower and less stable as browser tests, and wouldn't find anything more.</p>
<p>For the few journeys that remain, we want tests that fail only when something is broken. That starts with how the tool waits.</p>`,
        he: `<p>בדיקת end-to-end (בקיצור E2E) מפעילה דפדפן אמיתי מול מערכת שעברה deploy. היא תופסת מה ששום בדיקה אחרת לא יכולה: חיבורים שבורים בין ה-frontend, ה-API, ה-auth, ה-config וה-CDN. המחיר הוא שהיא איטית פי 100-1000 מ-unit test, ויש לה הרבה יותר דרכים להיכשל מסיבות שלא קשורות לשינוי שלך.</p>
<p>לכן ההחלטה הראשונה היא מה לא לבדוק ככה. התמונה המלאה נמצאת בשיעור על <a href="#/lesson/pr-test-strategy">אסטרטגיית בדיקות</a>. ל-E2E מספיקים שלושה כללים:</p>
<ul>
<li><strong>בודקים את ה-journeys שמכניסים כסף או שיגיעו לחדשות:</strong> הרשמה, login (כולל SSO ו-MFA), חיפוש, checkout ותשלום, איפוס סיסמה, והמשימה המרכזית שבשבילה אנשים משתמשים במוצר. זה בדרך כלל 10-50 בדיקות, לא 2,000.</li>
<li><strong>את כל השאר דוחפים למטה.</strong> חוקי validation, כל הודעת שגיאה, מטריצות הרשאות ומקרי קצה שייכים ל-unit, component או API tests, שרצים במילישניות.</li>
<li><strong>שואלים על כל בדיקת E2E:</strong> איזה באג היא תתפוס שבדיקה זולה יותר תפספס? אם התשובה היא "אף אחד", זה component test בתחפושת יקרה.</li>
</ul>
<p>נסה את הכללים על חמש הבדיקות האלה. הסתר את העמודה השנייה ונחש קודם את השכבה:</p>
<table>
<tr><th>מה בודקים</th><th>השכבה הכי טובה</th></tr>
<tr><td>חוקי עיגול של מחיר</td><td>Unit</td></tr>
<tr><td>טופס מציג שגיאה מתחת לשדה לא תקין</td><td>Component test, למשל עם Playwright או עם Testing Library</td></tr>
<tr><td>POST /orders דוחה קופון שפג תוקפו</td><td>API test</td></tr>
<tr><td>משתמש חדש יכול להירשם, לקנות ולראות את ההזמנה ב"ההזמנות שלי"</td><td>E2E</td></tr>
<tr><td>הדף לא שבור ויזואלית ב-Safari</td><td>E2E ו-visual snapshot</td></tr>
</table>
<p>רק שתי האחרונות צריכות את כל המערכת. השאר היו איטיות ופחות יציבות כבדיקות דפדפן, ולא היו מוצאות שום דבר נוסף.</p>
<p>ל-journeys המעטים שנשארו אנחנו רוצים בדיקות שנכשלות רק כשמשהו שבור. זה מתחיל באיך הכלי מחכה.</p>`
      }
    },
    {
      h: { en: "Playwright's model: contexts, auto-waiting, locators and web-first assertions", he: "המודל של Playwright: contexts, המתנה אוטומטית, locators ו-web-first assertions" },
      body: {
        en: `<p>Playwright drives Chromium, Firefox and WebKit from outside the page (Chromium over CDP, the other two through patched builds). Because it isn't inside the page, one test can open several tabs, origins and users at once.</p>
<p>The structure is <strong>Browser → BrowserContext → Page</strong>. A context is like a fresh incognito profile, with its own cookies, storage and cache, and it starts in milliseconds. Every test gets a new one by default, so nothing leaks from the previous test. Two contexts in one test are two users who chat with each other.</p>
<p>Now the waiting. A test is faster than the UI, so "click, then check" often checks too early. Old suites solved it with sleeps, and that's where a lot of flakiness comes from. Playwright solves it in two places:</p>
<ul>
<li><strong>Auto-waiting before actions.</strong> Before <code>click()</code> it waits until the element is attached, visible, stable (not animating), enabled and able to receive events.</li>
<li><strong>Web-first assertions.</strong> <code>await expect(locator).toHaveText("Paid")</code> retries until it passes or times out (5 s by default). Compare it with <code>expect(await locator.textContent()).toBe("Paid")</code>, which reads once and fails if the UI is 50 ms late. This single habit removes a big share of flakiness.</li>
</ul>
<p>Both work on <strong>locators</strong>. A locator is a lazy query that is resolved again on every action, so an element that was re-rendered doesn't go stale. What's left is to choose a good one. The list goes from best to worst:</p>
<pre>page.getByRole("button", { name: "Place order" })   // 1. what users and screen readers see
page.getByLabel("Email")                            // 2. form fields by their label
page.getByText("Order confirmed")                   // 3. visible text
page.getByTestId("cart-count")                      // 4. stable contract: data-testid
page.locator(".btn-primary &gt; span:nth-child(2)")    // last resort: breaks on every CSS refactor

// chain and filter instead of long CSS
page.getByRole("row").filter({ hasText: "ord_42" }).getByRole("button", { name: "Refund" });</pre>
<p>The first options describe what a user sees, so they survive a redesign. The last one describes the CSS of today. A role locator is also a cheap accessibility check: if you can't find the button by role and name, neither can a screen reader (more in <a href="#/lesson/web-accessibility">web accessibility</a>).</p>
<p>Waiting is solved. The next source of trouble is everything that has to happen before the part you're testing.</p>`,
        he: `<p>Playwright מפעיל את Chromium, Firefox ו-WebKit מחוץ לדף (את Chromium דרך CDP, ואת השניים האחרים דרך builds עם patches). בגלל שהוא לא בתוך הדף, בדיקה אחת יכולה לפתוח כמה tabs, כמה origins וכמה משתמשים ביחד.</p>
<p>המבנה הוא <strong>Browser ← BrowserContext ← Page</strong>. context הוא כמו פרופיל incognito חדש, עם cookies, storage ו-cache משלו, והוא עולה במילישניות. כל בדיקה מקבלת context חדש כברירת מחדל, ולכן שום דבר לא דולף מהבדיקה הקודמת. שני contexts בבדיקה אחת הם שני משתמשים שמדברים ביניהם בצ'אט.</p>
<p>ועכשיו ההמתנה. בדיקה מהירה מה-UI, ולכן "ללחוץ ואז לבדוק" הרבה פעמים בודק מוקדם מדי. suites ישנים פתרו את זה עם sleeps, ומשם מגיע חלק גדול מה-flakiness. Playwright פותר את זה בשני מקומות:</p>
<ul>
<li><strong>המתנה אוטומטית לפני פעולות.</strong> לפני <code>click()</code> הוא מחכה שהאלמנט יהיה מחובר לדף, גלוי, יציב (לא באנימציה), פעיל ומסוגל לקבל events.</li>
<li><strong>Web-first assertions.</strong> הבדיקה <code>await expect(locator).toHaveText("Paid")</code> מנסה שוב עד שהיא עוברת או עד timeout (5 שניות כברירת מחדל). השווה אותה ל-<code>expect(await locator.textContent()).toBe("Paid")</code>, שקוראת פעם אחת ונכשלת אם ה-UI מאחר ב-50 ms. ההרגל הזה לבדו מעלים חלק גדול מה-flakiness.</li>
</ul>
<p>שניהם עובדים על <strong>locators</strong>. locator הוא query עצל שמחושב מחדש בכל פעולה, ולכן אלמנט שהתרנדר מחדש לא "מתיישן". נשאר לבחור אחד טוב. הרשימה מסודרת מהטוב לגרוע:</p>
<pre>page.getByRole("button", { name: "Place order" })   // 1. what users and screen readers see
page.getByLabel("Email")                            // 2. form fields by their label
page.getByText("Order confirmed")                   // 3. visible text
page.getByTestId("cart-count")                      // 4. stable contract: data-testid
page.locator(".btn-primary &gt; span:nth-child(2)")    // last resort: breaks on every CSS refactor

// chain and filter instead of long CSS
page.getByRole("row").filter({ hasText: "ord_42" }).getByRole("button", { name: "Refund" });</pre>
<p>האפשרויות הראשונות מתארות מה שמשתמש רואה, ולכן הן שורדות עיצוב מחדש. האחרונה מתארת את ה-CSS של היום. locator לפי role הוא גם בדיקת נגישות זולה: אם אתה לא מוצא את הכפתור לפי role ו-name, גם קורא מסך לא ימצא (עוד על זה בשיעור <a href="#/lesson/web-accessibility">נגישות web כהנדסה</a>).</p>
<p>ההמתנה פתורה. מקור הצרות הבא הוא כל מה שצריך לקרות לפני החלק שאתה בודק.</p>`
      }
    },
    {
      h: { en: "Fixtures, login once, API setup, network mocks and the clock", he: "הכנות לבדיקה: fixtures, login אחד, setup דרך API, mocks ושעון" },
      body: {
        en: `<p>The fastest and most stable E2E test does as little as possible through the UI, except for the thing it's testing. To test "cancel an order" you need a logged-in user and an order. If the test creates both by clicking, it has a dozen chances to fail before it reaches the button.</p>
<p>The sample below has three files. Follow what each one takes away from the test at the bottom: the first two take the login, and the third takes the order.</p>
<pre>// playwright.config.ts (excerpt)
projects: [
  { name: "setup", testMatch: /auth\\.setup\\.ts/ },
  { name: "chromium", use: { ...devices["Desktop Chrome"], storageState: ".auth/user.json" },
    dependencies: ["setup"] },
]

// auth.setup.ts — log in ONCE through the UI, save cookies + localStorage
setup("login", async ({ page }) =&gt; {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_USER);
  await page.getByLabel("Password").fill(process.env.E2E_PASS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: ".auth/user.json" });
});

// fixtures.ts — data created per test through the API, cleaned up after
export const test = base.extend({
  order: async ({ request }, use) =&gt; {
    const res = await request.post("/api/test/orders", { data: { sku: "MUG-1", qty: 1 } });
    const order = await res.json();
    await use(order);                                   // the test runs here
    await request.delete("/api/test/orders/" + order.id);
  },
});

test("customer can cancel an open order", async ({ page, order }) =&gt; {
  await page.route("**/api/shipping-quote", r =&gt; r.fulfill({ json: { eta: "2 days" } })); // mock 3rd party
  await page.clock.install({ time: new Date("2026-03-01T09:00:00Z") });                  // the clock starts here
  await page.goto("/orders/" + order.id);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Cancelled")).toBeVisible();
});</pre>
<p>The test itself is three lines of user actions and one assertion. Everything else came from the setup:</p>
<ul>
<li><strong>storageState</strong> gives one login per run (or per role: admin, viewer) instead of one per test. The file holds a real session, so keep it out of git.</li>
<li><strong>The <code>request</code> fixture</strong> is an API client that shares the base URL. Use it for setup, for teardown, and for pure API tests in the same runner and report. The code after <code>use(order)</code> is the cleanup, and it runs even if the test failed.</li>
<li><strong><code>page.route</code></strong> intercepts requests. Answer with fixtures, inject 500s and timeouts to test the error UI, or replay recorded traffic with <code>routeFromHAR</code>. Mock third parties, not your own backend: with your own API mocked, an E2E test is just a slow component test.</li>
<li><strong><code>page.clock</code></strong> controls Date and timers in the page. You can test "the session expires after 30 min" in 1 second.</li>
</ul>
<p>With these pieces a single test is short and stable. When there are fifty of them, the same locators start to repeat, and you need some order.</p>`,
        he: `<p>בדיקת ה-E2E הכי מהירה ויציבה עושה כמה שפחות דרך ה-UI, חוץ מהדבר שהיא בודקת. כדי לבדוק "ביטול הזמנה" צריך משתמש מחובר והזמנה. אם הבדיקה יוצרת את שניהם בלחיצות, יש לה תריסר הזדמנויות להיכשל לפני שהיא מגיעה לכפתור.</p>
<p>בדוגמה יש שלושה קבצים. עקוב אחרי מה שכל אחד מוריד מהבדיקה שבתחתית: שני הראשונים מורידים ממנה את ה-login, והשלישי את יצירת ההזמנה.</p>
<pre>// playwright.config.ts (excerpt)
projects: [
  { name: "setup", testMatch: /auth\\.setup\\.ts/ },
  { name: "chromium", use: { ...devices["Desktop Chrome"], storageState: ".auth/user.json" },
    dependencies: ["setup"] },
]

// auth.setup.ts — log in ONCE through the UI, save cookies + localStorage
setup("login", async ({ page }) =&gt; {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_USER);
  await page.getByLabel("Password").fill(process.env.E2E_PASS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: ".auth/user.json" });
});

// fixtures.ts — data created per test through the API, cleaned up after
export const test = base.extend({
  order: async ({ request }, use) =&gt; {
    const res = await request.post("/api/test/orders", { data: { sku: "MUG-1", qty: 1 } });
    const order = await res.json();
    await use(order);                                   // the test runs here
    await request.delete("/api/test/orders/" + order.id);
  },
});

test("customer can cancel an open order", async ({ page, order }) =&gt; {
  await page.route("**/api/shipping-quote", r =&gt; r.fulfill({ json: { eta: "2 days" } })); // mock 3rd party
  await page.clock.install({ time: new Date("2026-03-01T09:00:00Z") });                  // the clock starts here
  await page.goto("/orders/" + order.id);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Cancelled")).toBeVisible();
});</pre>
<p>הבדיקה עצמה היא שלוש שורות של פעולות משתמש ו-assertion אחד. כל השאר הגיע מההכנות:</p>
<ul>
<li><strong>storageState</strong> נותן login אחד לכל ריצה (או לכל role: admin, viewer) במקום אחד לכל בדיקה. בקובץ יש session אמיתי, ולכן לא שומרים אותו ב-git.</li>
<li><strong>ה-fixture שנקרא <code>request</code></strong> הוא API client שחולק את ה-base URL. משתמשים בו להכנה, לניקוי, ולבדיקות API טהורות באותו runner ובאותו report. הקוד שאחרי <code>use(order)</code> הוא הניקוי, והוא רץ גם אם הבדיקה נכשלה.</li>
<li><strong><code>page.route</code></strong> מיירט בקשות. עונים עם fixtures, מזריקים 500 ו-timeouts כדי לבדוק את ה-UI של שגיאות, או מנגנים תעבורה מוקלטת עם <code>routeFromHAR</code>. עושים mock לצדדים שלישיים, לא ל-backend שלך: עם mock ל-API שלך, בדיקת E2E היא סתם component test איטי.</li>
<li><strong><code>page.clock</code></strong> שולט ב-Date ובטיימרים בדף. אפשר לבדוק "ה-session פג אחרי 30 דקות" בשנייה אחת.</li>
</ul>
<p>עם החלקים האלה בדיקה אחת היא קצרה ויציבה. כשיש חמישים כאלה, אותם locators מתחילים לחזור על עצמם, וצריך סדר.</p>`
      }
    },
    {
      h: { en: "Page Objects, their limits, and visual regression", he: "ה-Page Objects והמגבלות שלהם, ובדיקות ויזואליות" },
      body: {
        en: `<p>The classic answer is the <strong>Page Object Model</strong>: the locators and actions of a page live in one class, so a UI change is fixed in one place. In the example, compare the class with the two lines of the test that uses it:</p>
<pre>export class CheckoutPage {
  constructor(private page: Page) {}
  readonly payButton = () =&gt; this.page.getByRole("button", { name: "Pay" });
  async payWith(card: string) {
    await this.page.getByLabel("Card number").fill(card);
    await this.payButton().click();
  }
}
// test reads like a spec
await new CheckoutPage(page).payWith("4242424242424242");
await expect(page.getByText("Order confirmed")).toBeVisible();</pre>
<p>The test reads like a spec, and the expectation stays visible in it. Page objects go wrong when they grow beyond that:</p>
<ul>
<li><strong>God objects:</strong> one <code>AppPage</code> of 2,000 lines. Split by component (Header, CartDrawer, DatePicker) and compose. Modern UIs are made of components, not pages.</li>
<li><strong>Assertions hidden inside page objects.</strong> The tests stop saying what they check. Keep actions in the object and expectations in the test.</li>
<li><strong>Deep inheritance</strong> (<code>BasePage → AuthedPage → AdminPage</code>). Prefer composition, and Playwright fixtures that hand the tests ready-made page objects.</li>
<li><strong>Wrapping every Playwright call</strong> in something like <code>clickElement(selector)</code>. This throws away auto-waiting and good error messages.</li>
</ul>
<p>Page objects help you check what the page does. They won't notice that a CSS change pushed the "Pay" button off the screen. For that there is <strong>visual regression</strong>, which compares a screenshot with an approved baseline:</p>
<pre>await expect(page).toHaveScreenshot("checkout.png", {
  maxDiffPixelRatio: 0.01,
  mask: [page.getByTestId("order-date"), page.locator(".ad-slot")],   // dynamic areas
  animations: "disabled",
});</pre>
<p>The <code>mask</code> line covers the areas that change on every run, and <code>maxDiffPixelRatio</code> allows a difference of up to 1% of the pixels.</p>
<p>Screenshots depend on the OS, the fonts and the GPU. So create and compare the baselines in the same container image (the official Playwright Docker image, pinned to your version), and update them (<code>--update-snapshots</code>) only in a reviewed PR. Use this for design-system components and a handful of key pages, not for every screen.</p>
<p>Now we have good tests. How do we run all of them on every change without waiting an hour?</p>`,
        he: `<p>התשובה הקלאסית היא <strong>Page Object Model</strong>: ה-locators והפעולות של דף נמצאים במחלקה אחת, כך ששינוי ב-UI מתוקן במקום אחד. בדוגמה, השווה בין המחלקה לשתי השורות של הבדיקה שמשתמשת בה:</p>
<pre>export class CheckoutPage {
  constructor(private page: Page) {}
  readonly payButton = () =&gt; this.page.getByRole("button", { name: "Pay" });
  async payWith(card: string) {
    await this.page.getByLabel("Card number").fill(card);
    await this.payButton().click();
  }
}
// test reads like a spec
await new CheckoutPage(page).payWith("4242424242424242");
await expect(page.getByText("Order confirmed")).toBeVisible();</pre>
<p>הבדיקה נקראת כמו אפיון, והציפייה נשארת גלויה בתוכה. page objects משתבשים כשהם גדלים מעבר לזה:</p>
<ul>
<li><strong>God objects:</strong> מחלקת <code>AppPage</code> אחת של 2,000 שורות. מפצלים לפי קומפוננטה (Header, CartDrawer, DatePicker) ומרכיבים. ממשקים מודרניים בנויים מקומפוננטות, לא מדפים.</li>
<li><strong>Assertions שמוחבאים בתוך page objects.</strong> הבדיקות מפסיקות להגיד מה הן בודקות. פעולות נשארות באובייקט, וציפיות בבדיקה.</li>
<li><strong>ירושה עמוקה</strong> (<code>BasePage → AuthedPage → AdminPage</code>). עדיפות להרכבה, ול-fixtures של Playwright שמגישים לבדיקות page objects מוכנים.</li>
<li><strong>לעטוף כל קריאה של Playwright</strong> במשהו כמו <code>clickElement(selector)</code>. זה זורק לפח את ההמתנה האוטומטית ואת הודעות השגיאה הטובות.</li>
</ul>
<p>page objects עוזרים לבדוק מה הדף עושה. הם לא ישימו לב ששינוי ב-CSS דחף את הכפתור "שלם" אל מחוץ למסך. בשביל זה יש <strong>visual regression</strong>, שמשווה צילום מסך ל-baseline מאושר:</p>
<pre>await expect(page).toHaveScreenshot("checkout.png", {
  maxDiffPixelRatio: 0.01,
  mask: [page.getByTestId("order-date"), page.locator(".ad-slot")],   // dynamic areas
  animations: "disabled",
});</pre>
<p>השורה של <code>mask</code> מכסה את האזורים שמשתנים בכל ריצה, ו-<code>maxDiffPixelRatio</code> מרשה הבדל של עד 1% מהפיקסלים.</p>
<p>צילומי מסך תלויים במערכת ההפעלה, בפונטים וב-GPU. לכן מייצרים ומשווים את ה-baselines באותו container image (ה-image הרשמי של Playwright ל-Docker, נעול לגרסה שלך), ומעדכנים אותם (<code>--update-snapshots</code>) רק ב-PR שעבר review. משתמשים בזה לקומפוננטות של ה-design system ולכמה דפים מרכזיים, לא לכל מסך.</p>
<p>עכשיו יש לנו בדיקות טובות. איך מריצים את כולן על כל שינוי בלי לחכות שעה?</p>`
      }
    },
    {
      h: { en: "Running at scale: sharding, retries, traces and reports", he: "הרצה בגדול: sharding, retries, traces ו-reports" },
      body: {
        en: `<p>By running them in parallel, on several machines, and collecting enough evidence that a failure doesn't need a second run. The first block is the config. Notice the lines that behave differently in CI:</p>
<pre>// playwright.config.ts
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,                        // parallelise tests inside files too
  workers: process.env.CI ? 4 : undefined,
  retries: process.env.CI ? 2 : 0,            // retry in CI only, and REPORT it
  forbidOnly: !!process.env.CI,               // a stray test.only fails the build
  reporter: process.env.CI ? [["blob"], ["github"]] : "html",
  use: {
    baseURL: process.env.BASE_URL,            // the preview environment of this PR
    trace: "on-first-retry",                  // DOM snapshots, network, console, per step
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
});</pre>
<p>The second block splits the suite between machines and then joins the results:</p>
<pre># CI: 4 machines, each runs a quarter, then merge into one report
npx playwright test --shard=1/4      # ...2/4, 3/4, 4/4 on other runners
npx playwright merge-reports --reporter html ./all-blob-reports</pre>
<p>Each machine runs a quarter of the tests and leaves a "blob" report, and the last command turns the four into one HTML page.</p>
<p>When a test fails, open its <strong>trace</strong> (<code>npx playwright show-trace trace.zip</code>, or trace.playwright.dev). It's a timeline with DOM snapshots before and after every action, network calls, console logs and the source line. It turns "works on my machine" into a 2-minute diagnosis.</p>
<p>The config allows two retries, and here is where our team from the opening went wrong. <strong>Retries are a detector, not a fix.</strong> Playwright marks a test that failed and then passed as <em>flaky</em>. Count those per test per week, quarantine the worst with an owner and a deadline, and fix the root cause.</p>
<p>Finally, <strong>run each set where it matters</strong>. A smoke subset (5 min) runs on every PR against the preview environment, the full suite runs on merge to main and before a release, and a handful of synthetic checks run against production every few minutes.</p>
<blockquote>💡 Real world: a serial E2E suite of 40 minutes typically drops to about 8 minutes with 4 shards and fullyParallel, but only if the tests don't share data. A shared "test user 1" is the first thing that breaks when you parallelise, so data isolation comes before sharding.</blockquote>
<p>Everything so far was Playwright. What if your company already has a suite in something else?</p>`,
        he: `<p>מריצים אותן במקביל, על כמה מכונות, ואוספים מספיק ראיות כדי שכישלון לא יצריך ריצה שנייה. הבלוק הראשון הוא ה-config. שים לב לשורות שמתנהגות אחרת ב-CI:</p>
<pre>// playwright.config.ts
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,                        // parallelise tests inside files too
  workers: process.env.CI ? 4 : undefined,
  retries: process.env.CI ? 2 : 0,            // retry in CI only, and REPORT it
  forbidOnly: !!process.env.CI,               // a stray test.only fails the build
  reporter: process.env.CI ? [["blob"], ["github"]] : "html",
  use: {
    baseURL: process.env.BASE_URL,            // the preview environment of this PR
    trace: "on-first-retry",                  // DOM snapshots, network, console, per step
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
});</pre>
<p>הבלוק השני מחלק את ה-suite בין מכונות ואז מאחד את התוצאות:</p>
<pre># CI: 4 machines, each runs a quarter, then merge into one report
npx playwright test --shard=1/4      # ...2/4, 3/4, 4/4 on other runners
npx playwright merge-reports --reporter html ./all-blob-reports</pre>
<p>כל מכונה מריצה רבע מהבדיקות ומשאירה "blob" report, והפקודה האחרונה הופכת את הארבעה לדף HTML אחד.</p>
<p>כשבדיקה נכשלת, פותחים את ה-<strong>trace</strong> שלה (<code>npx playwright show-trace trace.zip</code>, או האתר trace.playwright.dev). זה ציר זמן עם snapshots של ה-DOM לפני ואחרי כל פעולה, קריאות רשת, לוגים של ה-console ושורת הקוד. הוא הופך "אצלי זה עובד" לאבחון של 2 דקות.</p>
<p>ה-config מרשה שני retries, וכאן טעה הצוות מהפתיחה שלנו. <strong>Retries הם גלאי, לא תיקון.</strong> Playwright מסמן בדיקה שנכשלה ואחר כך עברה כ-<em>flaky</em>. סופרים כאלה לכל בדיקה בכל שבוע, מכניסים את הגרועות להסגר עם בעלים ותאריך יעד, ומתקנים את שורש הבעיה.</p>
<p>ולבסוף, <strong>מריצים כל קבוצה איפה שהיא חשובה</strong>. תת-קבוצת smoke (5 דקות) רצה בכל PR מול סביבת ה-preview, ה-suite המלא רץ ב-merge ל-main ולפני release, וכמה בדיקות synthetic רצות מול production כל כמה דקות.</p>
<blockquote>💡 מהשטח: suite של E2E שרץ ברצף 40 דקות יורד בדרך כלל לבערך 8 דקות עם 4 shards ו-fullyParallel, אבל רק אם הבדיקות לא חולקות מידע. "משתמש בדיקה 1" המשותף הוא הדבר הראשון שנשבר כשמקבילים, ולכן בידוד מידע בא לפני sharding.</blockquote>
<p>כל מה שראינו עד עכשיו היה Playwright. ומה אם בחברה שלך כבר יש suite בכלי אחר?</p>`
      }
    },
    {
      h: { en: "Playwright vs Cypress vs Selenium, and the rules of flake-free tests", he: "Playwright מול Cypress מול Selenium, והחוקים של בדיקות בלי flakiness" },
      body: {
        en: `<p>The three common tools differ mostly in where they run. Cypress runs inside the browser, next to your app. Selenium talks to a browser driver over a standard protocol. Playwright controls the browser from outside. Most rows in the table follow from the first one:</p>
<table>
<tr><th></th><th>Playwright</th><th>Cypress</th><th>Selenium (WebDriver)</th></tr>
<tr><td>Architecture</td><td>Out-of-process, CDP / patched engines</td><td>Runs inside the browser next to your app</td><td>W3C WebDriver HTTP protocol via browser drivers; adopting WebDriver BiDi</td></tr>
<tr><td>Browsers</td><td>Chromium, Firefox, WebKit</td><td>Chromium family, Firefox, WebKit (experimental)</td><td>All, including real Safari and old versions, via Grid and cloud vendors</td></tr>
<tr><td>Languages</td><td>TS/JS, Python, Java, .NET</td><td>JS/TS</td><td>Java, Python, C#, JS, Ruby, Kotlin</td></tr>
<tr><td>Multi-tab, multi-origin, multi-user</td><td>Native</td><td>Limited (cy.origin for cross-origin, no multi-tab)</td><td>Yes</td></tr>
<tr><td>Parallelism</td><td>Built-in workers + sharding, free</td><td>Via its paid cloud or third-party tools</td><td>Grid</td></tr>
<tr><td>Strength</td><td>Speed, isolation, traces</td><td>Developer experience, time-travel UI</td><td>Ecosystem, language reach, real device clouds</td></tr>
</table>
<p>One name in the table needs an explanation. <strong>WebDriver BiDi</strong> is the W3C's newer, bidirectional protocol (events, network interception, console logs). It aims to give WebDriver-based tools, in every browser, the powers that CDP gave Puppeteer and Playwright. Selenium 4 and Puppeteer (for Firefox) already use it.</p>
<p>The tool matters less than people think. These six rules keep a suite deterministic in any of the three:</p>
<ol>
<li>No fixed sleeps (<code>waitForTimeout(3000)</code>). Wait for a condition: a web-first assertion or <code>waitForResponse</code>.</li>
<li>Every test creates its own data with unique ids, and never depends on order or on another test.</li>
<li>Control time, randomness, locale and timezone (<code>page.clock</code>, seeded data, <code>locale</code> and <code>timezoneId</code> in the config).</li>
<li>Mock only what you don't own. What you own, test against a real deployment.</li>
<li>Disable animations and wait for fonts in visual tests.</li>
<li>Fail with evidence: a trace, a screenshot, the console log, and the request id from the backend, so you can jump to its logs.</li>
</ol>
<p>Go back to the team that says "just run it again". You now know where to start: count the flaky tests, delete or push down the ones that don't guard a journey, and check the rest against these rules. The one that usually takes the most work is rule 2, because it needs an environment and data you can trust. That's the next lesson: <a href="#/lesson/qa-test-data-environments">test environments and test data</a>.</p>`,
        he: `<p>שלושת הכלים הנפוצים שונים בעיקר במקום שבו הם רצים. Cypress רץ בתוך הדפדפן, ליד האפליקציה שלך. Selenium מדבר עם driver של הדפדפן בפרוטוקול תקני. Playwright שולט בדפדפן מבחוץ. רוב השורות בטבלה נובעות מהראשונה:</p>
<table>
<tr><th></th><th>Playwright</th><th>Cypress</th><th>Selenium (WebDriver)</th></tr>
<tr><td>ארכיטקטורה</td><td>מחוץ לתהליך, CDP או מנועים עם patches</td><td>רץ בתוך הדפדפן ליד האפליקציה</td><td>פרוטוקול HTTP של W3C WebDriver דרך drivers; מאמץ WebDriver BiDi</td></tr>
<tr><td>דפדפנים</td><td>Chromium, Firefox, WebKit</td><td>משפחת Chromium, Firefox, WebKit (ניסיוני)</td><td>כולם, כולל Safari אמיתי וגרסאות ישנות, דרך Grid וספקי ענן</td></tr>
<tr><td>שפות</td><td>TS/JS, Python, Java, .NET</td><td>JS/TS</td><td>Java, Python, C#, JS, Ruby, Kotlin</td></tr>
<tr><td>כמה tabs, origins ומשתמשים</td><td>מובנה</td><td>מוגבל (cy.origin ל-cross-origin, בלי כמה tabs)</td><td>כן</td></tr>
<tr><td>מקביליות</td><td>workers ו-sharding מובנים, בחינם</td><td>דרך הענן בתשלום שלהם או כלים חיצוניים</td><td>Grid</td></tr>
<tr><td>היתרון</td><td>מהירות, בידוד, traces</td><td>חוויית מפתח, UI עם time travel</td><td>אקוסיסטם, מגוון שפות, ענני מכשירים אמיתיים</td></tr>
</table>
<p>שם אחד בטבלה דורש הסבר. <strong>WebDriver BiDi</strong> הוא הפרוטוקול החדש יותר של ה-W3C, והוא דו-כיווני (events, יירוט רשת, לוגים של console). המטרה שלו היא לתת לכלים שמבוססים על WebDriver, בכל הדפדפנים, את היכולות ש-CDP נתן ל-Puppeteer ול-Playwright. Selenium 4 ו-Puppeteer (ב-Firefox) כבר משתמשים בו.</p>
<p>הכלי חשוב פחות ממה שחושבים. ששת הכללים האלה משאירים suite דטרמיניסטי בכל אחד מהשלושה:</p>
<ol>
<li>אין sleeps קבועים (<code>waitForTimeout(3000)</code>). מחכים לתנאי: web-first assertion או <code>waitForResponse</code>.</li>
<li>כל בדיקה יוצרת את המידע שלה עם מזהים ייחודיים, ואף פעם לא תלויה בסדר או בבדיקה אחרת.</li>
<li>שולטים בזמן, באקראיות, ב-locale וב-timezone (<code>page.clock</code>, מידע עם seed, ובנוסף <code>locale</code> ו-<code>timezoneId</code> ב-config).</li>
<li>עושים mock רק למה שלא שלך. את מה ששלך בודקים מול deploy אמיתי.</li>
<li>מכבים אנימציות ומחכים לפונטים בבדיקות ויזואליות.</li>
<li>נכשלים עם ראיות: trace, צילום מסך, הלוג של ה-console וה-request id מה-backend, כדי לקפוץ ישר ללוגים שלו.</li>
</ol>
<p>נחזור לצוות שאומר "פשוט תריץ שוב". עכשיו אתה יודע איפה להתחיל: סופרים את הבדיקות ה-flaky, מוחקים או דוחפים למטה את אלה שלא שומרות על journey, ובודקים את השאר מול הכללים. הכלל שלוקח בדרך כלל הכי הרבה עבודה הוא השני, כי הוא צריך סביבה ומידע שאפשר לסמוך עליהם. זה השיעור הבא: <a href="#/lesson/qa-test-data-environments">סביבות בדיקה ומידע לבדיקות</a>.</p>`
      }
    }
  ],
  diagram: `CI (PR #1234)
  build -> deploy preview pr-1234 -> seed baseline data
     |
     +-- setup project: login once -> .auth/user.json (storageState)
     |
     +-- shard 1/4 --+   each test: new BrowserContext (clean cookies/storage)
     +-- shard 2/4 --+            + own data via API fixture
     +-- shard 3/4 --+            + page.route() mocks for 3rd parties
     +-- shard 4/4 --+            + trace on first retry
                     |
                     v
          merge-reports -> HTML report + flaky list -> PR status`,
  handsOn: [
    {
      cmd: "npm init playwright@latest",
      what: {
        en: "Scaffold Playwright with config, an example test and a CI workflow; it also downloads the browsers.",
        he: "מקימים Playwright עם config, בדיקה לדוגמה ו-workflow של CI; זה גם מוריד את הדפדפנים."
      }
    },
    {
      cmd: "npx playwright codegen https://demo.playwright.dev/todomvc",
      what: {
        en: "Record actions and see which locators Playwright picks (role and label first). Use it to learn locators, not to generate your suite.",
        he: "מקליטים פעולות ורואים אילו locators ה-Playwright בוחר (role ו-label קודם). משתמשים בזה כדי ללמוד locators, לא כדי לייצר את ה-suite."
      }
    },
    {
      cmd: "npx playwright test --repeat-each=20 --workers=4 e2e/checkout.spec.ts",
      what: {
        en: "Hunt flakiness before merging: run one spec 20 times in parallel. Anything less than 20/20 green is a bug in the test or the app.",
        he: "צדים flakiness לפני merge: מריצים spec אחד 20 פעמים במקביל. כל דבר פחות מ-20 מתוך 20 ירוק הוא באג בבדיקה או באפליקציה."
      }
    },
    {
      cmd: "npx playwright test --shard=2/4 --reporter=blob && npx playwright merge-reports --reporter html ./all-blob-reports",
      what: {
        en: "Run one quarter of the suite (as one CI runner would) and merge the blob reports from all shards into one HTML report.",
        he: "מריצים רבע מה-suite (כמו runner אחד ב-CI) ומאחדים את ה-blob reports מכל ה-shards ל-report אחד של HTML."
      }
    },
    {
      cmd: "npx playwright show-trace test-results/checkout-chromium-retry1/trace.zip",
      what: {
        en: "Open the trace of a failed CI run: step through actions with DOM snapshots, network and console to find the real cause.",
        he: "פותחים את ה-trace של ריצה שנכשלה ב-CI: עוברים על הפעולות עם snapshots של ה-DOM, רשת ו-console כדי למצוא את הסיבה האמיתית."
      }
    }
  ],
  mnemonic: {
    en: "Few journeys, fresh context, find by role, expect don't sleep, login once, data per test, mock what you don't own, trace on retry, and every flaky is a bug.",
    he: "מעט journeys, context נקי, מוצאים לפי role, expect ולא sleep, login פעם אחת, מידע לכל test, mock רק למה שלא שלך, trace ב-retry, וכל flaky הוא באג."
  },
  pitfalls: [
    {
      en: "Thousands of E2E tests covering edge cases; the suite takes an hour, flakes daily and people stop trusting red builds. Push edge cases down the pyramid.",
      he: "אלפי בדיקות E2E שמכסות מקרי קצה; ה-suite לוקח שעה, נשבר כל יום, ואנשים מפסיקים להאמין ל-build אדום. דוחפים מקרי קצה למטה בפירמידה."
    },
    {
      en: "Reading values once (textContent, isVisible) and asserting on them instead of using retrying web-first assertions.",
      he: "לקרוא ערכים פעם אחת (textContent, isVisible) ולבדוק אותם, במקום להשתמש ב-web-first assertions שמנסים שוב."
    },
    {
      en: "Shared, pre-existing test users in staging; parallel runs and other teams mutate them and tests fail randomly.",
      he: "משתמשי בדיקה משותפים שכבר קיימים ב-staging; ריצות מקבילות וצוותים אחרים משנים אותם, ובדיקות נכשלות באקראי."
    },
    {
      en: "Retries enabled silently; flaky tests turn green and nobody fixes them until the real bug they were hiding reaches production.",
      he: "Retries שמופעלים בשקט; בדיקות flaky נהיות ירוקות ואף אחד לא מתקן אותן, עד שהבאג האמיתי שהן הסתירו מגיע ל-production."
    }
  ],
  interview: [
    {
      q: { en: "(Junior) Your test clicks 'Save' and immediately checks the toast; it fails 1 in 10 runs. Why, and what do you change?", he: "(Junior) הבדיקה שלך לוחצת על 'Save' ומיד בודקת את ה-toast; היא נכשלת בריצה אחת מתוך עשר. למה, ומה משנים?" },
      a: {
        en: "The assertion reads the DOM before the save request returns. Replace a one-shot read (or a sleep) with a web-first assertion like await expect(page.getByRole('status')).toHaveText('Saved'), which retries until the timeout. If the UI depends on a specific call, also waitForResponse on it.",
        he: "ה-assertion קורא את ה-DOM לפני שבקשת השמירה חוזרת. מחליפים קריאה חד-פעמית (או sleep) ב-web-first assertion כמו await expect(page.getByRole('status')).toHaveText('Saved'), שמנסה שוב עד ה-timeout. אם ה-UI תלוי בקריאה מסוימת, מחכים לה גם עם waitForResponse."
      }
    },
    {
      q: { en: "(Mid) How do you handle login in a 300-test Playwright suite?", he: "(Mid) איך מטפלים ב-login ב-suite של 300 בדיקות Playwright?" },
      a: {
        en: "A setup project logs in once per role through the UI (or via the auth API) and saves storageState; test projects depend on it and start already authenticated. One dedicated test covers the login UI itself, including MFA/SSO. Workers that mutate account state get their own user per worker. Tokens expire, so regenerate per run, and never commit the state file.",
        he: "Setup project עושה login פעם אחת לכל role דרך ה-UI (או דרך ה-API של ה-auth) ושומר storageState; ה-projects של הבדיקות תלויים בו ומתחילים כבר מחוברים. בדיקה ייעודית אחת מכסה את ה-UI של ה-login עצמו, כולל MFA ו-SSO. workers שמשנים מצב של חשבון מקבלים משתמש משלהם לכל worker. tokens פגים, אז מייצרים מחדש בכל ריצה, ואף פעם לא עושים commit לקובץ ה-state."
      }
    },
    {
      q: { en: "(Senior) The E2E suite takes 50 minutes and 8% of runs have a flaky failure. What's your plan?", he: "(Senior) ה-suite של E2E לוקח 50 דקות ו-8% מהריצות נכשלות באופן flaky. מה התוכנית?" },
      a: {
        en: "Measure per test: duration and flaky rate from the reporter history. Quarantine the top flaky tests with owners, fix root causes (shared data, sleeps, animation, third-party calls, order dependence). Delete or push down tests that duplicate lower layers. Make the rest parallel-safe (data per test, unique tenants), then enable fullyParallel and sharding. Split a 5-minute PR smoke set from the full suite on merge. Targets: under 15 min full, under 1% flaky, tracked weekly.",
        he: "מודדים לכל בדיקה: משך ושיעור flakiness מההיסטוריה של ה-reporter. מכניסים להסגר את הבדיקות הכי flaky עם בעלים, ומתקנים את שורש הבעיה (מידע משותף, sleeps, אנימציות, קריאות לצד שלישי, תלות בסדר). מוחקים או דוחפים למטה בדיקות שמשכפלות שכבות נמוכות יותר. הופכים את השאר לבטוחות למקביליות (מידע לכל test, tenants ייחודיים), ואז מפעילים fullyParallel ו-sharding. מפרידים סט smoke של 5 דקות ל-PR מה-suite המלא שרץ ב-merge. יעדים: פחות מ-15 דקות ל-suite מלא, פחות מ-1% flaky, ומעקב שבועי."
      }
    },
    {
      q: { en: "(Senior) Page Objects or not?", he: "(Senior) Page Objects או לא?" },
      a: {
        en: "Yes for encapsulating locators and multi-step actions per component, delivered through fixtures; no to god objects, inheritance trees, hidden assertions or wrappers around every Playwright call. Tests should read as user intent with the assertions visible. For small suites, plain tests with good locators can be enough.",
        he: "כן לעטיפת locators ופעולות של כמה שלבים לכל קומפוננטה, שמגיעים לבדיקה דרך fixtures; לא ל-god objects, לעצי ירושה, ל-assertions מוחבאים או לעטיפה של כל קריאת Playwright. בדיקות צריכות להיקרא כמו כוונה של משתמש, עם ה-assertions גלויים. ב-suites קטנים, בדיקות פשוטות עם locators טובים יכולות להספיק."
      }
    },
    {
      q: { en: "(Principal) Leadership asks: should we replace our 3,000 Selenium tests with Playwright?", he: "(Principal) ההנהלה שואלת: להחליף את 3,000 בדיקות ה-Selenium שלנו ב-Playwright?" },
      a: {
        en: "First ask what problem we're solving: speed, flakiness, cost, or skills. Usually the bigger issue is suite design, not the tool. Audit: how many tests guard real journeys, how many duplicate API/unit coverage, the flaky rate. Plan: freeze new Selenium tests, write new critical journeys in Playwright, migrate only the valuable tests (often 10-20% of them) and delete the rest after pushing their checks down. Keep Selenium/Appium where we need real Safari versions or device clouds. Success metrics: PR feedback time, flaky rate, escaped defects in covered journeys, maintenance hours.",
        he: "קודם שואלים איזו בעיה פותרים: מהירות, flakiness, עלות או כישורים. בדרך כלל הבעיה הגדולה היא התכנון של ה-suite, לא הכלי. בודקים: כמה בדיקות שומרות על journeys אמיתיים, כמה משכפלות כיסוי של API או unit, ומה שיעור ה-flakiness. התוכנית: מקפיאים בדיקות Selenium חדשות, כותבים journeys קריטיים חדשים ב-Playwright, מעבירים רק את הבדיקות בעלות הערך (הרבה פעמים 10-20% מהן) ומוחקים את השאר אחרי שדוחפים את הבדיקות שלהן למטה. משאירים Selenium או Appium איפה שצריך גרסאות Safari אמיתיות או ענני מכשירים. מדדי הצלחה: זמן feedback ל-PR, שיעור flakiness, escaped defects ב-journeys המכוסים, ושעות תחזוקה."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Which locator is the most resilient and user-centric?", he: "איזה locator הכי עמיד וממוקד במשתמש?" },
      options: [
        { en: "page.locator('#root > div:nth-child(3) button')", he: "page.locator('#root > div:nth-child(3) button')" },
        { en: "page.getByRole('button', { name: 'Place order' })", he: "page.getByRole('button', { name: 'Place order' })" },
        { en: "page.locator('xpath=//button[2]')", he: "page.locator('xpath=//button[2]')" },
        { en: "page.locator('.btn-primary')", he: "page.locator('.btn-primary')" }
      ],
      answer: 1,
      explain: {
        en: "Role + accessible name matches how users and assistive tech find the control and survives CSS and layout refactors.",
        he: "Role עם accessible name תואם לאיך שמשתמשים וטכנולוגיה מסייעת מוצאים את הרכיב, ושורד שינויים ב-CSS ובמבנה."
      }
    },
    {
      q: { en: "What does a new BrowserContext per test give you?", he: "מה נותן BrowserContext חדש לכל test?" },
      options: [
        { en: "A new browser process, which is slow", he: "תהליך דפדפן חדש, שזה איטי" },
        { en: "Isolated cookies, storage and cache, created in milliseconds", he: "cookies, storage ו-cache מבודדים, שנוצרים במילישניות" },
        { en: "A separate database", he: "database נפרד" },
        { en: "Automatic retries", he: "retries אוטומטיים" }
      ],
      answer: 1,
      explain: {
        en: "Contexts are cheap incognito-like profiles inside one browser. They isolate client-side state; server-side data still needs its own isolation.",
        he: "Contexts הם פרופילים זולים בסגנון incognito בתוך דפדפן אחד. הם מבודדים את ה-state בצד הלקוח; את המידע בצד השרת עדיין צריך לבודד בנפרד."
      }
    },
    {
      q: { en: "A test passes on retry. What's the right response?", he: "בדיקה עוברת ב-retry. מה התגובה הנכונה?" },
      options: [
        { en: "Nothing, the build is green", he: "כלום, ה-build ירוק" },
        { en: "Increase retries to 5", he: "להעלות את ה-retries ל-5" },
        { en: "Record it as flaky, open the trace, fix or quarantine with an owner", he: "לרשום אותה כ-flaky, לפתוח את ה-trace, ולתקן או להכניס להסגר עם בעלים" },
        { en: "Add waitForTimeout(2000) before the failing step", he: "להוסיף waitForTimeout(2000) לפני הצעד שנכשל" }
      ],
      answer: 2,
      explain: {
        en: "Retries detect flakiness; they don't fix it. Flaky tests can hide real race conditions in the app.",
        he: "Retries מזהים flakiness; הם לא מתקנים אותו. בדיקות flaky יכולות להסתיר race conditions אמיתיים באפליקציה."
      }
    },
    {
      q: { en: "Which call should you mock with page.route in an E2E test of checkout?", he: "לאיזו קריאה כדאי לעשות mock עם page.route בבדיקת E2E של checkout?" },
      options: [
        { en: "Your own POST /api/orders", he: "ה-POST /api/orders שלך" },
        { en: "A third-party shipping-rate provider", he: "ספק צד שלישי של תעריפי משלוח" },
        { en: "Your login endpoint", he: "ה-endpoint של ה-login שלך" },
        { en: "Your product catalogue API", he: "ה-API של קטלוג המוצרים שלך" }
      ],
      answer: 1,
      explain: {
        en: "Mock what you don't own and can't control (rate limits, sandboxes that go down). Your own services are exactly what E2E exists to test together.",
        he: "עושים mock למה שלא שלך ושאין לך שליטה עליו (rate limits, sandboxes שנופלים). השירותים שלך הם בדיוק מה ש-E2E קיים כדי לבדוק ביחד."
      }
    }
  ],
  related: ["pr-integration-testing", "pr-test-strategy", "cicd-fast-reliable", "regression-prevention", "web-accessibility", "arch-feature-flags"]
});

INFRA.lessons.push({
  id: "qa-test-data-environments",
  track: "reliability",
  order: 201,
  icon: "🧫",
  level: 3,
  minutes: 19,
  title: {
    en: "Test Environments and Test Data: Staging vs Ephemeral, Isolation, Virtualised Dependencies and Quality Strategy",
    he: "סביבות בדיקה ומידע לבדיקות: staging מול סביבות זמניות, בידוד, תלויות וירטואליות ואסטרטגיית איכות"
  },
  tldr: {
    en: "Most flaky and misleading tests are environment and data problems, not code problems. Prefer ephemeral per-PR environments built from the same images and IaC as production, give every test its own data (factories, unique tenants, rollback), virtualise third parties you don't control, never copy raw production personal data into test, gate releases on contracts, and run quality as an engineering system with owners and metrics like escaped defects and change failure rate.",
    he: "רוב הבדיקות ה-flaky והמטעות הן בעיות של סביבה ושל מידע, לא של קוד. עדיף סביבות זמניות לכל PR שנבנות מאותם images ואותו IaC של production, לתת לכל test מידע משלו (factories, tenants ייחודיים, rollback), לעשות וירטואליזציה לצדדים שלישיים שאין לך שליטה עליהם, אף פעם לא להעתיק מידע אישי גולמי מ-production לבדיקות, לעצור releases לפי contracts, ולהריץ את האיכות כמערכת הנדסית עם בעלים ומדדים כמו escaped defects ו-change failure rate."
  },
  intro: {
    en: `<p>It's Thursday, and the release is waiting for staging. Staging is broken, because another team deployed a half-finished migration. When it comes back, twenty tests fail: someone changed the password of the shared test user. You fix that, everything turns green, you release, and an hour later production fails on a query that took 3 ms in staging.</p>
<p>Not one of these problems was in your code. They came from the environment and from the data, and those are things you can design just like code. By the end of this lesson you'll be able to choose where each kind of test runs, give every test its own data without copying customers' personal details, fake the payment provider honestly, and explain to a manager how you know that quality is improving.</p>`,
    he: `<p>יום חמישי, וה-release מחכה ל-staging. ה-staging שבור, כי צוות אחר עשה deploy ל-migration שלא נגמר. כשהוא חוזר, עשרים בדיקות נכשלות: מישהו החליף את הסיסמה של משתמש הבדיקה המשותף. תיקנת, הכול ירוק, שחררת, ושעה אחר כך ה-production נופל על query שלקח 3 ms ב-staging.</p>
<p>אף אחת מהבעיות האלה לא הייתה בקוד שלך. הן הגיעו מהסביבה ומהמידע, ואת שניהם אפשר לתכנן בדיוק כמו קוד. בסוף השיעור תדע לבחור איפה רץ כל סוג בדיקה, לתת לכל בדיקה מידע משלה בלי להעתיק פרטים אישיים של לקוחות, לזייף את ספק התשלומים בצורה כנה, ולהסביר למנהל איך אתה יודע שהאיכות משתפרת.</p>`
  },
  analogy: {
    en: "Testing in a shared staging environment is like a shared office kitchen: someone always took the last milk (your test user), left a pan on the stove (a half-finished migration) or moved the cups (config drift), and you can't tell whether your recipe failed or the kitchen did. Ephemeral environments give each cook a clean, identical kitchen that is thrown away after dinner. Test data factories are the meal kits; service virtualisation is a cardboard oven for the one appliance you're not allowed to touch.",
    he: "לבדוק ב-staging משותף זה כמו מטבחון משותף במשרד: תמיד מישהו לקח את החלב האחרון (משתמש הבדיקה שלך), השאיר מחבת על הכיריים (migration שנעצר באמצע) או הזיז את הכוסות (config drift), ואתה לא יודע אם המתכון שלך נכשל או המטבח. סביבות זמניות נותנות לכל טבח מטבח נקי וזהה שנזרק אחרי הארוחה. Factories של מידע לבדיקות הן ערכות הבישול; ו-service virtualization הוא תנור מקרטון למכשיר האחד שאסור לך לגעת בו."
  },
  sections: [
    {
      h: { en: "Three places to test: shared staging, ephemeral environments, production", he: "שלושה מקומות לבדוק: staging משותף, סביבות זמניות, production" },
      body: {
        en: `<p>There are three places where you can test a system that is already deployed: one shared staging, a temporary (ephemeral) environment per pull request, and production itself. Each finds problems that the others miss, and each fails in its own way. Read the "Failure mode" row first. It's the one you'll recognise from your own week:</p>
<table>
<tr><th></th><th>Shared staging</th><th>Ephemeral per-PR environment</th><th>Testing in production</th></tr>
<tr><td>What</td><td>One long-lived copy of the system that all teams deploy to</td><td>A namespace or stack created for a PR, destroyed on merge</td><td>Controlled checks against real traffic and infra</td></tr>
<tr><td>Good for</td><td>Integration with slow-to-provision dependencies, manual exploratory testing, release rehearsal</td><td>E2E and API tests of one change in isolation, product review on a URL</td><td>What only prod has: real scale, real data shapes, real CDN and third parties</td></tr>
<tr><td>Failure mode</td><td>"Staging is broken" by someone else's deploy; data drifts; queue of teams waiting</td><td>Cost, start-up time (minutes), and dependencies that can't be cloned (shared DBs, SaaS)</td><td>Real users affected if guardrails are missing</td></tr>
<tr><td>Techniques</td><td>Deploy windows, nightly reset, ownership</td><td>Helm or Argo CD ApplicationSet per PR, seeded data, TTL cleanup, shared heavy services</td><td>Feature flags, canaries, synthetic monitoring, flagged test accounts, dark launches</td></tr>
</table>
<p>Most mature teams use all three. Every PR gets an <strong>ephemeral</strong> environment. A thin <strong>staging</strong> remains for things that can't be temporary, such as payment provider sandboxes with fixed callback URLs and partner integrations. And <strong>production</strong> gets controlled checks behind flags.</p>
<p>How to build the preview environments themselves (namespaces, DNS, cost) is a system design case in the Interview section. Here we care about what makes the tests in them trustworthy.</p>
<blockquote>💡 Real world: a hybrid trick that scales. Keep one shared baseline environment, and let each PR deploy only the services it changed. The mesh or gateway routes requests by header (<code>x-preview: pr-1234</code>). You test your change against everything else without cloning 80 services per PR. It needs trace-context propagation, so the header follows async calls too.</blockquote>
<p>Whichever you choose, a green test there means something only if the environment behaves like production. How similar does it have to be?</p>`,
        he: `<p>יש שלושה מקומות שבהם אפשר לבדוק מערכת שכבר עברה deploy: staging משותף אחד, סביבה זמנית (ephemeral) לכל pull request, ו-production עצמו. כל אחד מוצא בעיות שהאחרים מפספסים, וכל אחד נכשל בדרך שלו. קרא קודם את השורה "איך זה נכשל". אותה תזהה מהשבוע שלך:</p>
<table>
<tr><th></th><th>Staging משותף</th><th>סביבה זמנית לכל PR</th><th>בדיקות ב-production</th></tr>
<tr><td>מה זה</td><td>עותק אחד ארוך-חיים של המערכת שכל הצוותים עושים אליו deploy</td><td>namespace או stack שנוצר ל-PR ונמחק ב-merge</td><td>בדיקות מבוקרות מול traffic ותשתית אמיתיים</td></tr>
<tr><td>טוב ל-</td><td>אינטגרציה עם תלויות שלוקח זמן להקים, בדיקות ידניות חוקרות, חזרה גנרלית ל-release</td><td>בדיקות E2E ו-API של שינוי אחד בבידוד, review של המוצר על URL</td><td>מה שיש רק ב-prod: scale אמיתי, צורות מידע אמיתיות, CDN וצדדים שלישיים אמיתיים</td></tr>
<tr><td>איך זה נכשל</td><td>"Staging שבור" בגלל deploy של מישהו אחר; המידע זז; תור של צוותים שמחכים</td><td>עלות, זמן עלייה (דקות), ותלויות שאי אפשר לשכפל (DB-ים משותפים, SaaS)</td><td>משתמשים אמיתיים נפגעים אם אין מעקות בטיחות</td></tr>
<tr><td>טכניקות</td><td>חלונות deploy, איפוס לילי, בעלות</td><td>Helm או ApplicationSet של Argo CD לכל PR, מידע seeded, ניקוי לפי TTL, שירותים כבדים משותפים</td><td>Feature flags, canaries, synthetic monitoring, חשבונות בדיקה מסומנים, dark launches</td></tr>
</table>
<p>רוב הצוותים הבוגרים משתמשים בשלושתם. כל PR מקבל סביבה <strong>זמנית</strong>. נשאר <strong>staging</strong> רזה לדברים שאי אפשר להפוך לזמניים, כמו sandboxes של ספקי תשלום עם כתובות callback קבועות ואינטגרציות עם שותפים. וב-<strong>production</strong> רצות בדיקות מבוקרות מאחורי flags.</p>
<p>איך בונים את סביבות ה-preview עצמן (namespaces, DNS, עלות) זה תרגיל system design באזור הראיונות. כאן מעניין אותנו מה הופך את הבדיקות בתוכן לאמינות.</p>
<blockquote>💡 מהשטח: טריק היברידי שעובד בגדול. מחזיקים סביבת baseline משותפת אחת, וכל PR עושה deploy רק לשירותים שהוא שינה. ה-mesh או ה-gateway מנתבים בקשות לפי header (<code>x-preview: pr-1234</code>). אתה בודק את השינוי שלך מול כל השאר בלי לשכפל 80 שירותים לכל PR. זה דורש העברה של trace context, כדי שה-header ימשיך גם בקריאות אסינכרוניות.</blockquote>
<p>לא משנה במה בחרת, בדיקה ירוקה שם אומרת משהו רק אם הסביבה מתנהגת כמו production. כמה דומה היא צריכה להיות?</p>`
      }
    },
    {
      h: { en: "Environment parity: what must be identical and what may differ", he: "דמיון בין סביבות (parity): מה חייב להיות זהה ומה מותר שיהיה שונה" },
      body: {
        en: `<p>The twelve-factor app calls this dev/prod parity. A test environment is useful only to the degree that it behaves like production, but "identical" would cost as much as production. So sort the parts into three groups:</p>
<ul>
<li><strong>Must be identical:</strong> the container images (the same digest, promoted and never rebuilt per environment), the IaC modules and Helm charts, the database engine and its major version, the type of message broker, the ingress and auth stack, and the feature flag system.</li>
<li><strong>May differ, explicitly:</strong> sizes and replica counts, secrets and endpoints (through config, not code), data volume, and third-party endpoints that point to sandboxes or virtual services.</li>
<li><strong>Must never be "the same thing but lighter":</strong> SQLite in test and PostgreSQL in prod, an in-memory queue instead of Kafka, auth disabled in staging. Each one hides a class of bugs (locking, ordering, permission checks) until production.</li>
</ul>
<p>Even an environment that starts out right drifts. Someone edits staging by hand, a flag is turned on in only one place, or a migration is applied out of order. So detect it: diff the rendered manifests of the environments (<code>helm template</code>, or the diff in Argo CD), compare flag states, and record which image digest runs where.</p>
<blockquote>⚠️ Production tip: data volume is the gap that bites hardest, and it's what happened in our opening. A query that takes 3 ms on 1,000 staging rows takes 9 s on 40 million production rows, because the plan changes. Keep at least one performance environment with production-like volume (synthetic or masked), and run EXPLAIN-based checks on migrations.</blockquote>
<p>That tip hides a hard question: where do 40 million realistic rows come from?</p>`,
        he: `<p>ב-twelve-factor app קוראים לזה dev/prod parity. סביבת בדיקות שימושית רק במידה שבה היא מתנהגת כמו production, אבל סביבה "זהה" הייתה עולה כמו production. לכן ממיינים את החלקים לשלוש קבוצות:</p>
<ul>
<li><strong>חייב להיות זהה:</strong> ה-container images (אותו digest, שמקדמים הלאה ואף פעם לא בונים מחדש לכל סביבה), מודולי ה-IaC וה-Helm charts, מנוע ה-database והגרסה הראשית שלו, סוג ה-message broker, ה-ingress וה-stack של ה-auth, ומערכת ה-feature flags.</li>
<li><strong>מותר שיהיה שונה, במפורש:</strong> גדלים ומספר replicas, סודות ו-endpoints (דרך config, לא דרך קוד), נפח המידע, ו-endpoints של צד שלישי שמצביעים ל-sandboxes או לשירותים וירטואליים.</li>
<li><strong>אסור שיהיה "אותו דבר רק קליל":</strong> SQLite בבדיקות ו-PostgreSQL ב-prod, תור בזיכרון במקום Kafka, auth מכובה ב-staging. כל אחד מהם מסתיר סוג שלם של באגים (נעילות, סדר, בדיקות הרשאה) עד ה-production.</li>
</ul>
<p>גם סביבה שהתחילה נכון סוטה עם הזמן. מישהו עורך את ה-staging ביד, flag נדלק רק במקום אחד, או ש-migration רץ לא בסדר. לזה קוראים drift, וצריך לזהות אותו: עושים diff ל-manifests המרונדרים של הסביבות (<code>helm template</code>, או ה-diff של Argo CD), משווים מצבי flags, ורושמים איזה image digest רץ איפה.</p>
<blockquote>⚠️ טיפ מה-production: נפח המידע הוא הפער שנושך הכי חזק, וזה מה שקרה בפתיחה שלנו. query שלוקח 3 ms על 1,000 שורות ב-staging לוקח 9 שניות על 40 מיליון שורות ב-production, כי תוכנית הביצוע משתנה. מחזיקים לפחות סביבת ביצועים אחת עם נפח שדומה ל-production (סינתטי או ממוסך), ומריצים בדיקות שמבוססות על EXPLAIN על migrations.</blockquote>
<p>מאחורי הטיפ הזה מסתתרת שאלה קשה: מאיפה מביאים 40 מיליון שורות מציאותיות?</p>`
      }
    },
    {
      h: { en: "Test data strategies: factories, seeds, synthetic data and masked snapshots", he: "אסטרטגיות למידע לבדיקות: factories, seeds, מידע סינתטי ו-snapshots ממוסכים" },
      body: {
        en: `<p>There are four ways to get test data. They don't compete, because each fits a different kind of test. The third column says which:</p>
<table>
<tr><th>Strategy</th><th>How</th><th>Use for</th><th>Watch out</th></tr>
<tr><td>Factories / builders</td><td>Code creates exactly the objects a test needs with sensible defaults (factory_boy, Factory Bot, fishery, test data builders)</td><td>Unit, integration, API and E2E setup</td><td>Factories that create 40 related rows "just in case" slow everything down</td></tr>
<tr><td>Seeded fixtures</td><td>A versioned script loads a small known baseline (plans, countries, one admin) into every new environment</td><td>Reference data every test can read but never modify</td><td>Tests that mutate seed data poison each other</td></tr>
<tr><td>Synthetic data</td><td>Generated at volume with realistic distributions (Faker, custom generators, or SDV-style models)</td><td>Performance tests, demos, ML feature tests</td><td>Too-uniform data hides skew: real users have 1 order or 10,000, not 12 each</td></tr>
<tr><td>Masked production snapshot</td><td>Copy prod, then irreversibly replace personal fields, keeping formats and relationships</td><td>Reproducing data-shape bugs, migration rehearsal</td><td>Privacy law, re-identification, snapshot size and freshness</td></tr>
</table>
<p>For everyday tests the answer is a factory: code that builds a valid object with defaults, so the test mentions only what matters to it. Look at the last line of this example:</p>
<pre># factory: defaults plus only what the test cares about (Python, factory_boy)
class OrderFactory(factory.alchemy.SQLAlchemyModelFactory):
    class Meta: model = Order
    id       = factory.Sequence(lambda n: f"ord_test_{n}")
    customer = factory.SubFactory(CustomerFactory)
    status   = "open"
    total    = Decimal("49.90")

order = OrderFactory(status="shipped")   # the test says what matters</pre>
<p>That test cares about shipped orders and nothing else, so <code>status="shipped"</code> is the only thing it says. The customer, the id and the total are created for it. When a new required column arrives, you change the factory and not two hundred tests.</p>
<p>The fourth row, a copy of production, is the tempting one, and it needs care because of <strong>privacy</strong>. Under GDPR, pseudonymised data (names swapped, ids hashed with a key you hold) is <em>still personal data</em>. Only truly anonymised data falls outside it. Raw production data in a staging database that 200 engineers and a CI vendor can read is a breach waiting to happen. If you do need a snapshot, follow these rules:</p>
<ul>
<li>Mask in a controlled pipeline, before the data leaves production's account.</li>
<li>Use deterministic masking (the same input always gives the same fake value), so foreign keys and joins still work.</li>
<li>Drop free-text fields, such as notes and support messages. Don't try to scrub them.</li>
<li>Keep an audit trail, and prefer synthetic data whenever it's good enough.</li>
</ul>
<p>So each test can create its own data. But when fifty tests run at once against one database, how do you keep them out of each other's way?</p>`,
        he: `<p>יש ארבע דרכים להשיג מידע לבדיקות. הן לא מתחרות, כי כל אחת מתאימה לסוג אחר של בדיקה. העמודה השלישית אומרת לאיזה:</p>
<table>
<tr><th>אסטרטגיה</th><th>איך</th><th>שימוש</th><th>לשים לב</th></tr>
<tr><td>Factories / builders</td><td>קוד יוצר בדיוק את האובייקטים שבדיקה צריכה, עם ברירות מחדל הגיוניות (factory_boy, Factory Bot, fishery, test data builders)</td><td>Setup של unit, integration, API ו-E2E</td><td>Factories שיוצרים 40 שורות קשורות "ליתר ביטחון" מאטים את הכל</td></tr>
<tr><td>Seeded fixtures</td><td>סקריפט עם גרסה טוען baseline קטן וידוע (תוכניות, מדינות, admin אחד) לכל סביבה חדשה</td><td>מידע ייחוס שכל בדיקה יכולה לקרוא אבל אף פעם לא לשנות</td><td>בדיקות שמשנות את ה-seed מרעילות זו את זו</td></tr>
<tr><td>מידע סינתטי</td><td>מיוצר בנפח גדול עם התפלגויות מציאותיות (Faker, generators ייעודיים, או מודלים בסגנון SDV)</td><td>בדיקות ביצועים, דמואים, בדיקות של features ל-ML</td><td>מידע אחיד מדי מסתיר skew: למשתמשים אמיתיים יש הזמנה אחת או 10,000, לא 12 לכל אחד</td></tr>
<tr><td>Snapshot ממוסך מ-production</td><td>מעתיקים את prod ואז מחליפים בצורה בלתי הפיכה שדות אישיים, תוך שמירה על פורמטים וקשרים</td><td>שחזור באגים שתלויים בצורת המידע, חזרה גנרלית ל-migration</td><td>חוקי פרטיות, זיהוי מחדש, גודל ה-snapshot ועד כמה הוא עדכני</td></tr>
</table>
<p>לבדיקות של היומיום התשובה היא factory: קוד שבונה אובייקט תקין עם ברירות מחדל, כך שהבדיקה מזכירה רק את מה שחשוב לה. שים לב לשורה האחרונה בדוגמה:</p>
<pre># factory: defaults plus only what the test cares about (Python, factory_boy)
class OrderFactory(factory.alchemy.SQLAlchemyModelFactory):
    class Meta: model = Order
    id       = factory.Sequence(lambda n: f"ord_test_{n}")
    customer = factory.SubFactory(CustomerFactory)
    status   = "open"
    total    = Decimal("49.90")

order = OrderFactory(status="shipped")   # the test says what matters</pre>
<p>לבדיקה הזאת אכפת רק מהזמנות שנשלחו, ולכן <code>status="shipped"</code> הוא הדבר היחיד שהיא אומרת. הלקוח, ה-id והסכום נוצרים בשבילה. כשמגיעה עמודת חובה חדשה, משנים את ה-factory ולא מאתיים בדיקות.</p>
<p>השורה הרביעית, עותק של production, היא המפתה, וצריך להיזהר איתה בגלל <strong>פרטיות</strong>. לפי GDPR, מידע שעבר pseudonymisation (שמות שהוחלפו, מזהים שעברו hash עם מפתח שנמצא אצלך) הוא <em>עדיין מידע אישי</em>. רק מידע שעבר anonymisation אמיתית יוצא מההגדרה. מידע גולמי מ-production בתוך database של staging, ש-200 מהנדסים וספק CI יכולים לקרוא, הוא דליפה שמחכה לקרות. אם אתה באמת צריך snapshot, אלה הכללים:</p>
<ul>
<li>ממסכים ב-pipeline מבוקר, לפני שהמידע יוצא מה-account של production.</li>
<li>משתמשים במיסוך דטרמיניסטי (אותו קלט נותן תמיד אותו ערך מזויף), כדי ש-foreign keys ו-joins ימשיכו לעבוד.</li>
<li>מוחקים שדות של טקסט חופשי, כמו הערות והודעות תמיכה. לא מנסים לנקות אותם.</li>
<li>שומרים audit trail, ומעדיפים מידע סינתטי בכל פעם שהוא מספיק טוב.</li>
</ul>
<p>אז כל בדיקה יכולה ליצור לעצמה מידע. אבל כשחמישים בדיקות רצות ביחד מול database אחד, איך מונעים מהן להפריע זו לזו?</p>`
      }
    },
    {
      h: { en: "Data isolation per test, and controlling time and randomness", he: "בידוד מידע לכל test, ושליטה בזמן ובאקראיות" },
      body: {
        en: `<p>Parallel tests that share rows fail at random, so each layer needs its own way to isolate them. The options go from the fastest to the one that works everywhere:</p>
<ul>
<li><strong>Transaction rollback:</strong> each test runs in a transaction that is rolled back at the end (Django <code>TestCase</code>, Rails transactional tests, Spring <code>@Transactional</code> tests). This is the fastest. It breaks when the code under test commits by itself, when it uses a second connection, or when another process takes part (an HTTP call to the app, a background worker).</li>
<li><strong>Truncate or reset</strong> between tests or test files: <code>TRUNCATE ... RESTART IDENTITY CASCADE</code>. Simple, but it forces the tests of one database to run one after another.</li>
<li><strong>A database per worker:</strong> PostgreSQL clones a migrated template in about a second (<code>CREATE DATABASE test_w3 TEMPLATE app_template</code>). One Testcontainers instance per worker gives the same result.</li>
<li><strong>A unique tenant or namespace per test:</strong> the only practical option for E2E against a shared deployment. Every test creates <code>tenant-e2e-7f3c</code> with its own users and orders, and asserts only inside that tenant. A nightly job deletes tenants older than 24 h.</li>
</ul>
<p>Rows aren't the only thing tests share. They also share the clock, the random generator and the order in which they run, and each of these can turn a test red for no visible reason.</p>
<p><strong>Time:</strong> inject a clock instead of reading the real one: <code>Clock</code> in Java, a <code>now()</code> dependency, <code>freezegun</code> or <code>time-machine</code> in Python, fake timers in Jest, <code>page.clock</code> in Playwright. For a process you can't change, there is <code>libfaketime</code>. Run CI in <code>TZ=UTC</code>, plus one suite in a zone that switches to daylight saving, like Asia/Jerusalem or America/New_York, because those bugs appear only twice a year.</p>
<p><strong>Randomness:</strong> seed the generators, and print the seed on failure so that the run can be replayed.</p>
<p><strong>Order:</strong> never assert on the order of rows without ORDER BY. Shuffle the order of the tests themselves (pytest-randomly, JUnit's random method order) to expose hidden dependencies.</p>
<p>Now everything you own is under control. What about the services you don't own?</p>`,
        he: `<p>בדיקות מקבילות שחולקות שורות נכשלות באקראי, ולכן כל שכבה צריכה דרך משלה לבודד אותן. האפשרויות מסודרות מהמהירה ביותר ועד זו שעובדת בכל מקום:</p>
<ul>
<li><strong>Rollback של transaction:</strong> כל בדיקה רצה בתוך transaction שעושים לו rollback בסוף (<code>TestCase</code> של Django, transactional tests של Rails, בדיקות עם <code>@Transactional</code> ב-Spring). זו הדרך הכי מהירה. היא נשברת כשהקוד הנבדק עושה commit בעצמו, כשהוא משתמש ב-connection שני, או כשתהליך אחר מעורב (קריאת HTTP לאפליקציה, worker ברקע).</li>
<li><strong>Truncate או reset</strong> בין בדיקות או בין קבצי בדיקה: <code>TRUNCATE ... RESTART IDENTITY CASCADE</code>. פשוט, אבל מכריח את הבדיקות של database אחד לרוץ אחת אחרי השנייה.</li>
<li><strong>Database לכל worker:</strong> PostgreSQL משכפל template שכבר עבר migrations בערך בשנייה (<code>CREATE DATABASE test_w3 TEMPLATE app_template</code>). גם instance אחד של Testcontainers לכל worker נותן את אותה תוצאה.</li>
<li><strong>Tenant או namespace ייחודי לכל בדיקה:</strong> האפשרות המעשית היחידה ל-E2E מול deploy משותף. כל בדיקה יוצרת <code>tenant-e2e-7f3c</code> עם משתמשים והזמנות משלו, ובודקת רק בתוך ה-tenant הזה. job לילי מוחק tenants בני יותר מ-24 שעות.</li>
</ul>
<p>שורות הן לא הדבר היחיד שבדיקות חולקות. הן חולקות גם את השעון, את המחולל האקראי ואת סדר ההרצה, וכל אחד מהם יכול להפוך בדיקה לאדומה בלי סיבה נראית לעין.</p>
<p><strong>זמן:</strong> מזריקים שעון במקום לקרוא את האמיתי: <code>Clock</code> ב-Java, תלות של <code>now()</code>, הספריות <code>freezegun</code> או <code>time-machine</code> ב-Python, fake timers ב-Jest, וגם <code>page.clock</code> ב-Playwright. לתהליך שאי אפשר לשנות יש את <code>libfaketime</code>. מריצים את ה-CI ב-<code>TZ=UTC</code>, ועוד suite אחד באזור זמן שעובר לשעון קיץ, כמו Asia/Jerusalem או America/New_York, כי הבאגים האלה מופיעים רק פעמיים בשנה.</p>
<p><strong>אקראיות:</strong> נותנים seed למחוללים, ומדפיסים אותו בכישלון כדי שאפשר יהיה לשחזר את הריצה.</p>
<p><strong>סדר:</strong> אף פעם לא בודקים סדר של שורות בלי ORDER BY. מערבבים את סדר הבדיקות עצמן (pytest-randomly, או סדר אקראי של methods ב-JUnit) כדי לחשוף תלויות נסתרות.</p>
<p>עכשיו כל מה ששלך נמצא בשליטה. ומה עם השירותים שהם לא שלך?</p>`
      }
    },
    {
      h: { en: "Service virtualisation and contracts in the release gate", he: "וירטואליזציה של שירותים ו-contracts בשער ה-release" },
      body: {
        en: `<p>You can't put Stripe, a bank or an SMS provider in your ephemeral environment. Their sandboxes rate-limit you, go down, and can't produce the exact error you need to test. <strong>Service virtualisation</strong> solves this with a programmable fake at the network level. The app under test calls it exactly as it would call the real thing, and only the address in the config is different.</p>
<p>In this example WireMock plays a payment provider. Read the stub as a sentence: when a charge above 100,000 arrives, wait 1.2 seconds and answer "card declined":</p>
<pre># WireMock: run it, then teach it a stub over its admin API
docker run -d -p 8080:8080 wiremock/wiremock

curl -X POST http://localhost:8080/__admin/mappings -d '{
  "request":  { "method": "POST", "urlPath": "/v1/charges",
                "bodyPatterns": [ { "matchesJsonPath": "$[?(@.amount &gt; 100000)]" } ] },
  "response": { "status": 402, "fixedDelayMilliseconds": 1200,
                "jsonBody": { "error": { "code": "card_declined" } } }
}'</pre>
<p>Now a test can check what checkout does with a slow refusal, and get the same result on every run. That's the main use of a fake: <strong>the unhappy paths that sandboxes can't give you</strong>. Try a 429 with Retry-After, 2 seconds of latency, a timeout after the provider actually charged, malformed JSON, or a webhook that arrives twice or before the API response.</p>
<p>WireMock runs on the JVM or in Docker, and supports stateful scenarios, fault injection and record-and-playback. Prism generates a mock from an OpenAPI spec, and MockServer, Mockoon and Hoverfly are alternatives. Many vendors also have a test mode of their own, such as Stripe's test keys and test cards like 4242 4242 4242 4242.</p>
<p>The risk is a fake that drifts from reality: the tests pass and production fails. Keep stubs honest by generating them from the provider's OpenAPI spec, re-recording them from time to time, and running a small daily suite against the real sandbox.</p>
<p>Between <em>your own</em> services, don't write fakes by hand. Use <strong>consumer-driven contracts</strong> with Pact, where each consumer records what it expects and the provider verifies it (see <a href="#/lesson/pr-integration-testing">integration and contract testing</a>). Then make them a gate before the deploy:</p>
<pre>pact-broker can-i-deploy --pacticipant checkout-web --version $GIT_SHA --to-environment production
# deploy...
pact-broker record-deployment --pacticipant checkout-web --version $GIT_SHA --environment production</pre>
<p><code>can-i-deploy</code> answers one question from the verification results in the broker: is this exact version compatible with what's deployed in production right now? The second command records what you deployed, so that the next answer is right too. This is what lets teams release independently, without an integration phase on a shared staging.</p>
<p>The technique is complete. What's left is people: who builds all this, and how do you know it helps?</p>`,
        he: `<p>אי אפשר להכניס את Stripe, בנק או ספק SMS לסביבה הזמנית שלך. ה-sandboxes שלהם מגבילים אותך ב-rate limit, נופלים, ולא יכולים לייצר את השגיאה המדויקת שאתה צריך לבדוק. <strong>Service virtualization</strong> פותר את זה עם זיוף שאפשר לתכנת, ברמת הרשת. האפליקציה הנבדקת קוראת לו בדיוק כמו שהייתה קוראת לדבר האמיתי, ורק הכתובת ב-config שונה.</p>
<p>בדוגמה הזאת WireMock משחק את ספק התשלומים. קרא את ה-stub כמו משפט: כשמגיע חיוב של יותר מ-100,000, חכה 1.2 שניות וענה "הכרטיס נדחה":</p>
<pre># WireMock: run it, then teach it a stub over its admin API
docker run -d -p 8080:8080 wiremock/wiremock

curl -X POST http://localhost:8080/__admin/mappings -d '{
  "request":  { "method": "POST", "urlPath": "/v1/charges",
                "bodyPatterns": [ { "matchesJsonPath": "$[?(@.amount &gt; 100000)]" } ] },
  "response": { "status": 402, "fixedDelayMilliseconds": 1200,
                "jsonBody": { "error": { "code": "card_declined" } } }
}'</pre>
<p>עכשיו בדיקה יכולה לראות מה ה-checkout עושה עם סירוב איטי, ולקבל את אותה תוצאה בכל ריצה. זה השימוש העיקרי בזיוף: <strong>המסלולים הלא שמחים ש-sandboxes לא נותנים</strong>. נסה 429 עם Retry-After, או latency של 2 שניות, timeout אחרי שהספק כבר חייב, JSON שבור, או webhook שמגיע פעמיים או לפני התשובה של ה-API.</p>
<p>WireMock רץ על JVM או ב-Docker, ותומך בתרחישים עם state, בהזרקת תקלות ובהקלטה וניגון. Prism מייצר mock מתוך spec של OpenAPI, ויש גם חלופות כמו MockServer, Mockoon ו-Hoverfly. להרבה ספקים יש גם מצב בדיקות משלהם, כמו מפתחות test של Stripe וכרטיסי בדיקה כמו <code>4242 4242 4242 4242</code>.</p>
<p>הסיכון הוא זיוף שמתרחק מהמציאות: הבדיקות עוברות וה-production נכשל. שומרים את ה-stubs כנים בשלוש דרכים: מייצרים אותם מה-spec של OpenAPI של הספק, מקליטים אותם מחדש מדי פעם, ומריצים suite יומי קטן מול ה-sandbox האמיתי.</p>
<p>בין השירותים <em>שלך</em> לא כותבים זיופים ביד. משתמשים ב-<strong>consumer-driven contracts</strong> עם Pact, שבהם כל consumer רושם למה הוא מצפה וה-provider מאמת את זה (ראה את השיעור <a href="#/lesson/pr-integration-testing">בדיקות Integration ו-Contract</a>). אחר כך הופכים אותם לשער לפני ה-deploy:</p>
<pre>pact-broker can-i-deploy --pacticipant checkout-web --version $GIT_SHA --to-environment production
# deploy...
pact-broker record-deployment --pacticipant checkout-web --version $GIT_SHA --environment production</pre>
<p>הפקודה <code>can-i-deploy</code> עונה על שאלה אחת, לפי תוצאות האימות ב-broker: האם הגרסה המדויקת הזאת תואמת למה שרץ עכשיו ב-production? הפקודה השנייה רושמת מה עלה, כדי שגם התשובה הבאה תהיה נכונה. זה מה שמאפשר לצוותים לשחרר באופן עצמאי, בלי שלב אינטגרציה על staging משותף.</p>
<p>הטכניקה שלמה. נשארו האנשים: מי בונה את כל זה, ואיך יודעים שזה עוזר?</p>`
      }
    },
    {
      h: { en: "Quality strategy at org level: the SDET role, ownership and metrics", he: "אסטרטגיית איכות ברמת הארגון: תפקיד ה-SDET, בעלות ומדדים" },
      body: {
        en: `<p>In the older model a QA team "receives builds and tests them". It becomes a queue, and when something escapes, a scapegoat. The modern model is <strong>whole-team quality</strong>: developers write and own the tests for their code, including E2E for their journeys.</p>
<p>That changes the job of the <strong>SDET</strong> (Software Development Engineer in Test). It's a software engineer whose product is the testing system: frameworks, fixtures, data factories, ephemeral environments, virtual services, tooling for flaky tests, reporting and coaching. Everything in this lesson is on that list. A team like this makes every developer faster.</p>
<p>To show that it works you need numbers, and every number here can mislead when you read it alone. So the third column matters as much as the second:</p>
<table>
<tr><th>Metric</th><th>What it shows</th><th>Trap</th></tr>
<tr><td>Escaped defects (bugs found in production, by severity, per release or month)</td><td>Whether the safety net catches what matters</td><td>Depends on how honestly bugs are filed; normalise by change volume</td></tr>
<tr><td>Change failure rate (DORA)</td><td>Share of deploys causing an incident or rollback</td><td>Teams avoid deploying; read it together with deploy frequency</td></tr>
<tr><td>Failed deployment recovery time (DORA, formerly "time to restore")</td><td>How fast you recover when the net misses</td><td>Hides repeat incidents; pair with escaped defects</td></tr>
<tr><td>PR feedback time and flaky rate</td><td>Whether the test system helps or slows developers</td><td>Optimising speed by deleting valuable tests</td></tr>
<tr><td>Defect detection stage (unit, PR, staging, prod)</td><td>Shift-left progress: bugs caught earlier are cheaper</td><td>Needs consistent bug tagging</td></tr>
<tr><td>Code coverage</td><td>Which code is never executed by tests</td><td>As a target it produces assertion-free tests (Goodhart's law); use it to find gaps, not to grade teams</td></tr>
</table>
<p>If you can start with only two, take escaped defects and PR feedback time. The first says whether the net catches what matters, and the second says what the net costs your developers.</p>
<blockquote>💡 Real world: the strongest QA-lead interview answers are about systems, not test cases: "I'd look at where escaped defects came from over the last two quarters, map each to the cheapest layer that would have caught it, and invest there. Usually that's contract tests and test data, not more E2E."</blockquote>
<p>Think again about that Thursday. An environment per PR removes the wait for staging, a tenant per test removes the shared password, and one environment with real volume finds the slow query before the release. If you do only one of these tomorrow, stop sharing test users: it's the cheapest, and everything parallel depends on it. For how these pieces fit the whole pyramid, see <a href="#/lesson/pr-test-strategy">test strategy</a>.</p>`,
        he: `<p>במודל הישן צוות QA "מקבל builds ובודק אותם". הוא הופך לתור, וכשמשהו בורח, גם לשעיר לעזאזל. המודל המודרני הוא <strong>whole-team quality</strong>: מפתחים כותבים את הבדיקות לקוד שלהם ואחראים עליהן, כולל E2E ל-journeys שלהם.</p>
<p>זה משנה את העבודה של ה-<strong>SDET</strong> (Software Development Engineer in Test). זה מהנדס תוכנה שהמוצר שלו הוא מערכת הבדיקות: frameworks, fixtures, factories של מידע, סביבות זמניות, שירותים וירטואליים, כלים לטיפול בבדיקות flaky, דיווח והדרכה. כל מה שראינו בשיעור נמצא ברשימה הזאת. צוות כזה הופך כל מפתח למהיר יותר.</p>
<p>כדי להראות שזה עובד צריך מספרים, וכל מספר כאן יכול להטעות כשקוראים אותו לבד. לכן העמודה השלישית חשובה לא פחות מהשנייה:</p>
<table>
<tr><th>מדד</th><th>מה הוא מראה</th><th>מלכודת</th></tr>
<tr><td>Escaped defects (באגים שנמצאו ב-production, לפי חומרה, לכל release או חודש)</td><td>האם רשת הביטחון תופסת את מה שחשוב</td><td>תלוי בכמה ביושר פותחים באגים; מנרמלים לפי נפח השינויים</td></tr>
<tr><td>Change failure rate (DORA)</td><td>אחוז ה-deploys שגורמים לתקלה או ל-rollback</td><td>צוותים נמנעים מ-deploy; קוראים אותו ביחד עם תדירות ה-deploys</td></tr>
<tr><td>Failed deployment recovery time של DORA (בעבר time to restore)</td><td>כמה מהר מתאוששים כשהרשת מפספסת</td><td>מסתיר תקלות חוזרות; מצמידים אותו ל-escaped defects</td></tr>
<tr><td>זמן feedback ל-PR ושיעור flakiness</td><td>האם מערכת הבדיקות עוזרת למפתחים או מאטה אותם</td><td>לשפר מהירות ע"י מחיקת בדיקות בעלות ערך</td></tr>
<tr><td>השלב שבו נמצא הבאג (unit, PR, staging, prod)</td><td>התקדמות ב-shift-left: באג שנתפס מוקדם יותר זול יותר</td><td>צריך תיוג באגים עקבי</td></tr>
<tr><td>Code coverage</td><td>איזה קוד אף בדיקה לא מריצה</td><td>כיעד הוא מייצר בדיקות בלי assertions (חוק Goodhart); משתמשים בו כדי למצוא פערים, לא כדי לתת ציון לצוותים</td></tr>
</table>
<p>אם אפשר להתחיל רק עם שניים, קח את ה-escaped defects ואת זמן ה-feedback ל-PR. הראשון אומר אם הרשת תופסת את מה שחשוב, והשני אומר כמה הרשת עולה למפתחים שלך.</p>
<blockquote>💡 מהשטח: התשובות הכי חזקות בראיון ל-QA lead עוסקות במערכות ולא ב-test cases: "הייתי בודק מאיפה הגיעו ה-escaped defects בשני הרבעונים האחרונים, ממפה כל אחד לשכבה הכי זולה שהייתה תופסת אותו, ומשקיע שם. בדרך כלל זה contract tests ומידע לבדיקות, לא עוד E2E."</blockquote>
<p>חשוב שוב על יום חמישי ההוא. סביבה לכל PR מבטלת את ההמתנה ל-staging, tenant לכל בדיקה מבטל את הסיסמה המשותפת, וסביבה אחת עם נפח אמיתי מוצאת את ה-query האיטי לפני ה-release. אם אתה עושה מחר רק דבר אחד מאלה, הפסק לשתף משתמשי בדיקה: זה הכי זול, וכל ריצה מקבילה תלויה בזה. כדי לראות איך החלקים משתלבים בפירמידה כולה, ראה את השיעור על <a href="#/lesson/pr-test-strategy">אסטרטגיית בדיקות</a>.</p>`
      }
    }
  ],
  diagram: `PR opened
  |
  +--> ephemeral env pr-1234  (same images + Helm chart as prod, small sizes)
  |       |-- seed: reference data (versioned)
  |       |-- each test: own tenant via factories/API  --> cleanup / TTL
  |       |-- 3rd parties: WireMock / Prism stubs (errors, latency, webhooks)
  |       '-- shared heavy deps: routed by header x-preview: pr-1234
  |
  +--> contract gate: can-i-deploy --to-environment production
  |
merge --> staging (thin, real sandboxes) --> canary in prod --> synthetic checks
                                                  |
                     metrics: escaped defects, change failure rate, flaky rate`,
  handsOn: [
    {
      cmd: "docker run -d --name wm -p 8080:8080 wiremock/wiremock && curl -s http://localhost:8080/__admin/mappings",
      what: {
        en: "Start WireMock, then add the card_declined stub from the lesson with a POST to /__admin/mappings and call it from your app's test config.",
        he: "מרימים WireMock, מוסיפים את ה-stub של card_declined מהשיעור עם POST ל-/__admin/mappings, וקוראים לו מה-config של הבדיקות באפליקציה."
      }
    },
    {
      cmd: "npx @stoplight/prism-cli mock openapi.yaml --port 4010",
      what: {
        en: "Generate a mock server straight from an OpenAPI spec; responses follow the schema and examples, so the fake can't drift from the contract.",
        he: "מייצרים mock server ישר מ-spec של OpenAPI; התשובות לפי ה-schema והדוגמאות, כך שהזיוף לא יכול להתרחק מה-contract."
      }
    },
    {
      cmd: "psql -c \"CREATE DATABASE test_w3 TEMPLATE app_template;\"",
      what: {
        en: "Clone an already-migrated template database for one test worker in about a second; drop it when the worker ends.",
        he: "משכפלים database מסוג template שכבר עבר migrations ל-worker אחד של בדיקות בערך בשנייה; מוחקים אותו כשה-worker מסיים."
      }
    },
    {
      cmd: "pact-broker can-i-deploy --pacticipant checkout-web --version $(git rev-parse HEAD) --to-environment production",
      what: {
        en: "Ask the Pact Broker whether this exact build is compatible with every provider and consumer currently in production; exit code gates the deploy.",
        he: "שואלים את ה-Pact Broker אם ה-build המדויק הזה תואם לכל provider ו-consumer שרצים עכשיו ב-production; ה-exit code עוצר או מאשר את ה-deploy."
      }
    },
    {
      cmd: "helm template app ./chart -f values-staging.yaml > staging.yaml && helm template app ./chart -f values-prod.yaml > prod.yaml && diff staging.yaml prod.yaml",
      what: {
        en: "See exactly how staging differs from production; anything beyond sizes, endpoints and secrets is drift to explain or remove.",
        he: "רואים בדיוק במה staging שונה מ-production; כל מה שמעבר לגדלים, endpoints וסודות הוא drift שצריך להסביר או להסיר."
      }
    }
  ],
  mnemonic: {
    en: "Same images, own data, fake only strangers, mask before it leaves, contracts gate the release, measure what escapes.",
    he: "אותם images, מידע משלך, זיוף רק לזרים, מיסוך לפני שהמידע יוצא, contracts שומרים על ה-release, ומודדים מה בורח."
  },
  pitfalls: [
    {
      en: "Copying the production database into staging \"temporarily\" for a bug repro. It stays, it's readable by everyone, and it's a reportable breach.",
      he: "להעתיק את ה-database של production ל-staging \"זמנית\" כדי לשחזר באג. זה נשאר, כולם יכולים לקרוא את זה, וזו דליפה שחייבים לדווח עליה."
    },
    {
      en: "Tests that depend on pre-existing records (\"user dana@ in staging\"); someone deletes or changes them and half the suite turns red.",
      he: "בדיקות שתלויות ברשומות שכבר קיימות (\"המשתמש dana@ ב-staging\"); מישהו מוחק או משנה אותן, וחצי מה-suite הופך לאדום."
    },
    {
      en: "Lighter substitutes in test (SQLite for PostgreSQL, auth disabled); green tests, red production.",
      he: "תחליפים קלילים בבדיקות (SQLite במקום PostgreSQL, auth מכובה); בדיקות ירוקות ו-production אדום."
    },
    {
      en: "Hand-written stubs for third parties that are never re-validated; the provider changes a field and only production notices.",
      he: "Stubs שנכתבו ידנית לצדדים שלישיים ואף פעם לא נבדקים מחדש; הספק משנה שדה ורק ה-production שם לב."
    }
  ],
  interview: [
    {
      q: { en: "(Junior) Tests pass alone but fail when run in parallel. What do you check?", he: "(Junior) בדיקות עוברות לבד אבל נכשלות כשמריצים אותן במקביל. מה בודקים?" },
      a: {
        en: "Shared state: the same user, record or tenant used by several tests; unique constraints on hard-coded values; tests depending on execution order or on data another test creates; global config or clock changes. Fix by creating data per test with unique ids, isolating databases per worker, and randomising test order to surface hidden dependencies.",
        he: "State משותף: אותו משתמש, רשומה או tenant שכמה בדיקות משתמשות בהם; unique constraints על ערכים קבועים בקוד; בדיקות שתלויות בסדר ההרצה או במידע שבדיקה אחרת יוצרת; שינויים גלובליים ב-config או בשעון. מתקנים ע\"י יצירת מידע לכל test עם מזהים ייחודיים, בידוד databases לכל worker, וערבוב סדר הבדיקות כדי לחשוף תלויות נסתרות."
      }
    },
    {
      q: { en: "(Mid) How do you test that checkout handles the payment provider timing out after the card was charged?", he: "(Mid) איך בודקים ש-checkout מטפל במקרה שספק התשלומים עושה timeout אחרי שהכרטיס כבר חויב?" },
      a: {
        en: "The real sandbox can't reliably produce it, so virtualise the provider: a WireMock stub that records the charge and then delays beyond our client timeout. Assert we don't charge twice on retry (idempotency key), the order ends in a 'payment pending' state, and the reconciliation job or webhook later resolves it. Add a second stub where the webhook arrives before the API response.",
        he: "ה-sandbox האמיתי לא יכול לייצר את זה בצורה אמינה, אז עושים וירטואליזציה לספק: stub של WireMock שרושם את החיוב ואז מתעכב מעבר ל-timeout של הלקוח שלנו. בודקים שלא מחייבים פעמיים ב-retry (idempotency key), שההזמנה נגמרת במצב 'תשלום ממתין', ושה-job של ההתאמה או ה-webhook פותרים את זה אחר כך. מוסיפים stub שני שבו ה-webhook מגיע לפני התשובה של ה-API."
      }
    },
    {
      q: { en: "(Senior) Product wants realistic data in staging. Legal says no production PII. Design it.", he: "(Senior) המוצר רוצה מידע מציאותי ב-staging. המחלקה המשפטית אומרת בלי PII מ-production. תתכנן את זה." },
      a: {
        en: "Default to synthetic data generated from production statistics (distributions, cardinalities, skew), not rows. Where real shapes are needed, a masking pipeline runs inside the production account: deterministic masking for identifiers to keep joins, format-preserving fakes for emails and phones, free text dropped, dates shifted consistently; output reviewed, access-logged and refreshed on a schedule. Document it in the privacy assessment, restrict access, and keep a tiny raw-data break-glass process for incidents only.",
        he: "ברירת המחדל היא מידע סינתטי שמיוצר מסטטיסטיקות של production (התפלגויות, cardinalities, skew), לא משורות. איפה שצריך צורות אמיתיות, pipeline של מיסוך רץ בתוך ה-account של production: מיסוך דטרמיניסטי למזהים כדי לשמור על joins, זיופים ששומרים על פורמט למיילים ולטלפונים, טקסט חופשי נמחק, ותאריכים מוזזים בעקביות; הפלט עובר review, הגישה מתועדת, ומרעננים לפי לוח זמנים. מתעדים את זה בהערכת הפרטיות, מגבילים גישה, ומשאירים תהליך break-glass קטן למידע גולמי, רק לתקלות."
      }
    },
    {
      q: { en: "(Senior) Shared staging is always broken and teams wait days to test. What do you change?", he: "(Senior) ה-staging המשותף תמיד שבור וצוותים מחכים ימים כדי לבדוק. מה משנים?" },
      a: {
        en: "Move per-change testing to ephemeral environments (or header-routed previews on a shared baseline), built from the same chart and images, with seeded data and virtual third parties. Gate inter-service compatibility with contract tests and can-i-deploy instead of an integration phase. Shrink staging to what can't be ephemeral, give it an owner, automated resets and deploy rules. Measure lead time and how often staging blocks a release.",
        he: "מעבירים את הבדיקות לכל שינוי לסביבות זמניות (או previews עם ניתוב לפי header על baseline משותף), שנבנות מאותו chart ומאותם images, עם מידע seeded וצדדים שלישיים וירטואליים. את התאימות בין שירותים בודקים עם contract tests ו-can-i-deploy במקום שלב אינטגרציה. מקטינים את ה-staging למה שאי אפשר להפוך לזמני, נותנים לו בעלים, איפוסים אוטומטיים וחוקי deploy. מודדים lead time וכמה פעמים ה-staging חוסם release."
      }
    },
    {
      q: { en: "(Principal) You're asked to build a quality strategy for a 300-engineer org with a separate manual QA department. What's your plan?", he: "(Principal) מבקשים ממך לבנות אסטרטגיית איכות לארגון של 300 מהנדסים עם מחלקת QA ידנית נפרדת. מה התוכנית?" },
      a: {
        en: "Start from data: escaped defects by source, change failure rate, where releases wait. Shift ownership: developers own tests for their code; QA engineers become SDETs embedded in teams or a quality platform team building frameworks, environments, test data and virtual services, with a reskilling path. Exploratory testing stays as a skill applied to risky changes, not a gate on every release. Paved road: templates with unit, contract and E2E wiring; ephemeral environments; contract gate; flaky-test quarantine; production guardrails (flags, canaries, SLO-based rollback). Report quarterly on DORA metrics plus escaped defects by severity. Avoid coverage targets.",
        he: "מתחילים מנתונים: escaped defects לפי מקור, change failure rate, ואיפה ה-releases מחכים. מעבירים בעלות: מפתחים אחראים לבדיקות של הקוד שלהם; מהנדסי QA הופכים ל-SDET שמשובצים בצוותים או בצוות פלטפורמת איכות שבונה frameworks, סביבות, מידע לבדיקות ושירותים וירטואליים, עם מסלול הסבה מקצועית. בדיקות חוקרות נשארות כמיומנות שמפעילים על שינויים מסוכנים, לא כשער לכל release. Paved road: templates עם חיווט של unit, contract ו-E2E; סביבות זמניות; שער של contracts; הסגר לבדיקות flaky; ומעקות בטיחות ב-production (flags, canaries, rollback לפי SLO). מדווחים כל רבעון על מדדי DORA ועל escaped defects לפי חומרה. נמנעים מיעדי coverage."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Why does transaction-rollback isolation fail for an E2E test that drives the app through a browser?", he: "למה בידוד עם rollback של transaction לא עובד בבדיקת E2E שמפעילה את האפליקציה דרך דפדפן?" },
      options: [
        { en: "Browsers don't support transactions", he: "דפדפנים לא תומכים ב-transactions" },
        { en: "The app server uses its own connections and commits; the test's transaction can't see or undo them", he: "שרת האפליקציה משתמש ב-connections משלו ועושה commit; ה-transaction של הבדיקה לא רואה אותם ולא יכול לבטל אותם" },
        { en: "Rollback is too slow", he: "Rollback איטי מדי" },
        { en: "It only works with SQLite", he: "זה עובד רק עם SQLite" }
      ],
      answer: 1,
      explain: {
        en: "Rollback isolation only works when the test and the code share one connection. Across processes, use unique tenants or per-worker databases.",
        he: "בידוד עם rollback עובד רק כשהבדיקה והקוד חולקים connection אחד. בין תהליכים משתמשים ב-tenants ייחודיים או ב-database לכל worker."
      }
    },
    {
      q: { en: "Under GDPR, a staging copy where names are replaced and customer ids are hashed with a key the company holds is…", he: "לפי GDPR, עותק ב-staging שבו שמות הוחלפו ומזהי לקוחות עברו hash עם מפתח שנמצא אצל החברה הוא…" },
      options: [
        { en: "Anonymous data, outside GDPR", he: "מידע אנונימי, מחוץ ל-GDPR" },
        { en: "Still personal (pseudonymised) data", he: "עדיין מידע אישי (pseudonymised)" },
        { en: "Synthetic data", he: "מידע סינתטי" },
        { en: "Allowed only if encrypted at rest", he: "מותר רק אם הוא מוצפן ב-rest" }
      ],
      answer: 1,
      explain: {
        en: "If the company can re-link the data (it holds the key), it's pseudonymised personal data and all the rules still apply.",
        he: "אם החברה יכולה לקשר את המידע בחזרה (המפתח אצלה), זה מידע אישי עם pseudonymisation, וכל החוקים עדיין חלים."
      }
    },
    {
      q: { en: "What does pact-broker can-i-deploy decide?", he: "מה מחליט pact-broker can-i-deploy?" },
      options: [
        { en: "Whether unit test coverage is above the threshold", he: "האם ה-coverage של ה-unit tests מעל הסף" },
        { en: "Whether this version's contracts are verified against the versions currently in the target environment", he: "האם ה-contracts של הגרסה הזאת אומתו מול הגרסאות שרצות עכשיו בסביבת היעד" },
        { en: "Whether the Kubernetes cluster has capacity", he: "האם יש מקום ב-cluster של Kubernetes" },
        { en: "Whether E2E tests passed in staging", he: "האם בדיקות ה-E2E עברו ב-staging" }
      ],
      answer: 1,
      explain: {
        en: "It checks the broker's verification matrix for compatibility with what's recorded as deployed in that environment.",
        he: "הוא בודק במטריצת האימות של ה-broker את התאימות למה שרשום כ-deployed בסביבה הזאת."
      }
    },
    {
      q: { en: "Which metric is the most misleading as a team target?", he: "איזה מדד הכי מטעה כיעד לצוות?" },
      options: [
        { en: "Escaped defects by severity", he: "Escaped defects לפי חומרה" },
        { en: "Change failure rate read with deploy frequency", he: "Change failure rate שנקרא ביחד עם תדירות ה-deploys" },
        { en: "Code coverage percentage", he: "אחוז ה-code coverage" },
        { en: "PR feedback time", he: "זמן feedback ל-PR" }
      ],
      answer: 2,
      explain: {
        en: "Coverage as a target invites tests that execute code without asserting anything. It's useful to find untested areas, not to grade teams.",
        he: "Coverage כיעד מזמין בדיקות שמריצות קוד בלי לבדוק כלום. הוא שימושי כדי למצוא אזורים בלי בדיקות, לא כדי לתת ציון לצוותים."
      }
    }
  ],
  related: ["pr-integration-testing", "cicd-fast-reliable", "plan-environments-namespaces", "pr-privacy", "dora-metrics", "qa-e2e-automation"]
});

// ---------- Glossary ----------
INFRA.glossary.push(
  { term: "Same-origin policy", track: "web", aliases: ["SOP", "same origin policy"],
    def: { en: "The browser rule that a page may send requests anywhere but may only read responses, DOM and storage from its own origin (scheme + host + port).",
           he: "החוק של הדפדפן שלפיו דף יכול לשלוח בקשות לכל מקום, אבל לקרוא תשובות, DOM ו-storage רק מה-origin שלו (scheme + host + port)." },
    lesson: "web-browser-security-model" },
  { term: "CORS", track: "web", aliases: ["Cross-Origin Resource Sharing"],
    def: { en: "HTTP headers (Access-Control-Allow-*) with which a server lets pages from other origins read its responses. Enforced only by browsers; not server-side protection.",
           he: "Headers של HTTP (Access-Control-Allow-*) שבהם שרת מאשר לדפים מ-origins אחרים לקרוא את התשובות שלו. נאכף רק ע\"י דפדפנים; זו לא הגנה בצד השרת." },
    lesson: "web-browser-security-model" },
  { term: "Preflight request", track: "web", aliases: ["preflight", "CORS preflight"],
    def: { en: "The OPTIONS request a browser sends before a non-simple cross-origin request (JSON body, Authorization header, PUT/DELETE) to ask permission. Cached with Access-Control-Max-Age.",
           he: "בקשת OPTIONS שהדפדפן שולח לפני בקשה לא פשוטה ל-origin אחר (body של JSON, header של Authorization, PUT או DELETE) כדי לבקש רשות. נשמרת ב-cache עם Access-Control-Max-Age." },
    lesson: "web-browser-security-model" },
  { term: "SameSite", track: "web", aliases: ["SameSite cookie"],
    def: { en: "Cookie attribute (Strict, Lax, None) controlling whether the cookie is sent on requests that come from another site; the first line of defence against CSRF.",
           he: "Attribute של cookie (Strict, Lax, None) שקובע אם ה-cookie נשלח בבקשות שמגיעות מ-site אחר; קו ההגנה הראשון נגד CSRF." },
    lesson: "web-browser-security-model" },
  { term: "CHIPS", track: "web", aliases: ["Partitioned cookies", "Partitioned cookie"],
    def: { en: "Cookies Having Independent Partitioned State: the Partitioned cookie attribute, which keeps a third-party cookie in a separate jar per top-level site so embeds work without cross-site tracking.",
           he: "Cookies Having Independent Partitioned State: ה-attribute שנקרא Partitioned, ששומר cookie של צד שלישי בצנצנת נפרדת לכל אתר ראשי, כך ש-embeds עובדים בלי מעקב בין אתרים." },
    lesson: "web-browser-security-model" },
  { term: "WCAG", track: "web", aliases: ["Web Content Accessibility Guidelines", "WCAG 2.2"],
    def: { en: "The W3C's Web Content Accessibility Guidelines; version 2.2 (2023) is current. Laws and contracts usually require level AA.",
           he: "ההנחיות של ה-W3C לנגישות תוכן web; גרסה 2.2 (2023) היא העדכנית. חוקים וחוזים בדרך כלל דורשים רמת AA." },
    lesson: "web-accessibility" },
  { term: "ARIA", track: "web", aliases: ["WAI-ARIA"],
    def: { en: "Attributes (role, aria-*) that describe widgets, states and live regions to assistive technology. Changes only the accessibility tree, never behaviour; use native HTML first.",
           he: "Attributes (role, aria-*) שמתארים widgets, מצבים ו-live regions לטכנולוגיה מסייעת. משנה רק את ה-accessibility tree, אף פעם לא התנהגות; קודם משתמשים ב-HTML מובנה." },
    lesson: "web-accessibility" },
  { term: "Accessibility tree", track: "web", aliases: ["a11y tree"],
    def: { en: "The tree the browser derives from the DOM with each element's role, name, state and value; it is what screen readers and other assistive tech read.",
           he: "העץ שהדפדפן גוזר מה-DOM עם ה-role, ה-name, ה-state וה-value של כל אלמנט; זה מה שקוראי מסך וטכנולוגיות מסייעות אחרות קוראים." },
    lesson: "web-accessibility" },
  { term: "axe-core", track: "web", aliases: ["axe"],
    def: { en: "Open-source accessibility rules engine by Deque used by Lighthouse, browser extensions, jest-axe and @axe-core/playwright to find automatically detectable WCAG violations.",
           he: "מנוע חוקי נגישות בקוד פתוח של Deque, שמשמש את Lighthouse, extensions לדפדפן, jest-axe ו-@axe-core/playwright כדי למצוא הפרות WCAG שאפשר לזהות אוטומטית." },
    lesson: "web-accessibility" },
  { term: "European Accessibility Act", track: "web", aliases: ["EAA"],
    def: { en: "EU directive 2019/882, applying since 28 June 2025, that requires accessible e-commerce, banking, e-books, ticketing and other products and services; technical reference EN 301 549.",
           he: "דירקטיבה 2019/882 של האיחוד האירופי, שחלה מ-28 ביוני 2025 ומחייבת נגישות במסחר מקוון, בנקאות, ספרים דיגיטליים, כרטוס ומוצרים ושירותים נוספים; התקן הטכני הוא EN 301 549." },
    lesson: "web-accessibility" },
  { term: "Server state", track: "web",
    def: { en: "Data whose source of truth is the backend; the client only holds a possibly stale cached copy that needs refetching and invalidation.",
           he: "מידע שמקור האמת שלו הוא ה-backend; ללקוח יש רק עותק ב-cache שאולי התיישן וצריך טעינה מחדש ו-invalidation." },
    lesson: "web-frontend-state-data" },
  { term: "TanStack Query", track: "web", aliases: ["React Query"],
    def: { en: "A server-state library (React, Vue, Solid, Svelte, Angular) that caches by query key with staleTime, background refetch, deduplication, retries and mutation helpers.",
           he: "ספרייה ל-server state (React, Vue, Solid, Svelte, Angular) ששומרת ב-cache לפי query key, עם staleTime, טעינה ברקע, איחוד בקשות, retries וכלים ל-mutations." },
    lesson: "web-frontend-state-data" },
  { term: "Optimistic update", track: "web", aliases: ["optimistic UI"],
    def: { en: "Showing the result of a write before the server confirms it, with a snapshot to roll back to if the request fails.",
           he: "הצגת התוצאה של כתיבה לפני שהשרת מאשר אותה, עם snapshot לחזור אליו אם הבקשה נכשלת." },
    lesson: "web-frontend-state-data" },
  { term: "Request waterfall", track: "web", aliases: ["fetch waterfall"],
    def: { en: "Requests that run one after another because each starts only after the previous render or response, adding round trips; fixed by parallelising, prefetching or reshaping the API.",
           he: "בקשות שרצות אחת אחרי השנייה כי כל אחת מתחילה רק אחרי ה-render או התשובה הקודמים, ומוסיפות round trips; מתקנים ע\"י הקבלה, prefetch או שינוי הצורה של ה-API." },
    lesson: "web-frontend-state-data" },
  { term: "AbortController", track: "web",
    def: { en: "Web API that produces a signal to cancel fetch and other async work; used to drop stale requests when inputs change or a component unmounts.",
           he: "Web API שמייצר signal לביטול fetch ועבודה אסינכרונית אחרת; משמש כדי לזרוק בקשות שהתיישנו כשהקלט משתנה או כשהקומפוננטה יורדת." },
    lesson: "web-frontend-state-data" },
  { term: "Playwright", track: "reliability",
    def: { en: "Microsoft's browser automation and test framework for Chromium, Firefox and WebKit, with isolated browser contexts, auto-waiting, web-first assertions, tracing and sharding.",
           he: "Framework של Microsoft לאוטומציה ולבדיקות בדפדפן, ל-Chromium, Firefox ו-WebKit, עם browser contexts מבודדים, המתנה אוטומטית, web-first assertions, tracing ו-sharding." },
    lesson: "qa-e2e-automation" },
  { term: "Web-first assertion", track: "reliability", aliases: ["web-first assertions"],
    def: { en: "An assertion that re-checks the page until the condition holds or a timeout expires (e.g. await expect(locator).toHaveText()), instead of reading the DOM once.",
           he: "Assertion שבודק את הדף שוב ושוב עד שהתנאי מתקיים או עד timeout (למשל await expect(locator).toHaveText()), במקום לקרוא את ה-DOM פעם אחת." },
    lesson: "qa-e2e-automation" },
  { term: "Page Object Model", track: "reliability", aliases: ["Page Object", "POM"],
    def: { en: "Test design pattern that wraps a page's or component's locators and actions in a class so UI changes are fixed in one place; keep assertions in the tests.",
           he: "תבנית תכנון לבדיקות שעוטפת את ה-locators והפעולות של דף או קומפוננטה במחלקה, כך ששינויים ב-UI מתוקנים במקום אחד; את ה-assertions משאירים בבדיקות." },
    lesson: "qa-e2e-automation" },
  { term: "WebDriver BiDi", track: "reliability",
    def: { en: "W3C bidirectional browser automation protocol (events, network interception, console) that extends classic WebDriver across browsers; used by Selenium 4 and Puppeteer.",
           he: "פרוטוקול דו-כיווני של ה-W3C לאוטומציית דפדפנים (events, יירוט רשת, console) שמרחיב את WebDriver הקלאסי בכל הדפדפנים; Selenium 4 ו-Puppeteer משתמשים בו." },
    lesson: "qa-e2e-automation" },
  { term: "Visual regression testing", track: "reliability", aliases: ["visual testing", "screenshot testing"],
    def: { en: "Comparing screenshots of pages or components with approved baselines to catch unintended visual changes; needs fixed rendering environments and masked dynamic areas.",
           he: "השוואה של צילומי מסך של דפים או קומפוננטות ל-baselines מאושרים, כדי לתפוס שינויים ויזואליים לא מכוונים; צריך סביבת render קבועה והסתרה של אזורים דינמיים." },
    lesson: "qa-e2e-automation" },
  { term: "Service virtualization", track: "reliability", aliases: ["service virtualisation", "API mocking"],
    def: { en: "Running programmable fakes of dependencies at the network level (WireMock, Prism, MockServer) so tests can control responses, errors and latency of services you don't own.",
           he: "הרצה של זיופים שאפשר לתכנת לתלויות ברמת הרשת (WireMock, Prism, MockServer), כך שבדיקות שולטות בתשובות, בשגיאות וב-latency של שירותים שאינם שלך." },
    lesson: "qa-test-data-environments" },
  { term: "WireMock", track: "reliability",
    def: { en: "Open-source HTTP mock server (JVM or Docker) with request matching, stateful scenarios, fault injection and record-and-playback, configured by JSON or an admin API.",
           he: "Mock server של HTTP בקוד פתוח (JVM או Docker) עם התאמת בקשות, תרחישים עם state, הזרקת תקלות והקלטה וניגון, שמוגדר ב-JSON או דרך admin API." },
    lesson: "qa-test-data-environments" },
  { term: "Test data factory", track: "reliability", aliases: ["test data builder", "factory_boy", "Factory Bot"],
    def: { en: "Code that creates valid test objects with sensible defaults so each test specifies only the fields it cares about.",
           he: "קוד שיוצר אובייקטים תקינים לבדיקות עם ברירות מחדל הגיוניות, כך שכל בדיקה מציינת רק את השדות שחשובים לה." },
    lesson: "qa-test-data-environments" },
  { term: "Data masking", track: "reliability", aliases: ["masked data", "data anonymization"],
    def: { en: "Irreversibly replacing personal or sensitive fields in a data copy while keeping formats and relationships; pseudonymised data is still personal data under GDPR.",
           he: "החלפה בלתי הפיכה של שדות אישיים או רגישים בעותק של מידע, תוך שמירה על פורמטים וקשרים; לפי GDPR, מידע שעבר pseudonymisation הוא עדיין מידע אישי." },
    lesson: "qa-test-data-environments" },
  { term: "Escaped defect", track: "reliability", aliases: ["escaped defects", "defect leakage"],
    def: { en: "A bug found in production rather than by tests or reviews before release; counted by severity as a key quality metric.",
           he: "באג שנמצא ב-production ולא ע\"י בדיקות או review לפני ה-release; סופרים אותו לפי חומרה כמדד איכות מרכזי." },
    lesson: "qa-test-data-environments" }
);
