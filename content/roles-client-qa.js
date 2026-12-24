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
  analogy: {
    en: "Think of the browser as an apartment building with a strict doorman. Any tenant can mail a letter to any address (send a request), but the doorman only hands you replies addressed to your own apartment (same origin), unless the sender wrote 'OK to deliver to apartment 4B' on the envelope (CORS headers). The trouble: your house keys (cookies) are glued to every letter you send, so a stranger who tricks you into mailing a letter also sends your keys (CSRF).",
    he: "תחשוב על הדפדפן כעל בניין עם שומר קפדן בכניסה. כל דייר יכול לשלוח מכתב לכל כתובת (לשלוח בקשה), אבל השומר מוסר לך רק תשובות שממוענות לדירה שלך (אותו origin), אלא אם השולח כתב על המעטפה 'מותר למסור לדירה 4B' (headers של CORS). הבעיה: מפתחות הבית שלך (ה-cookies) מודבקים לכל מכתב שאתה שולח, אז זר שגורם לך לשלוח מכתב שולח גם את המפתחות שלך (CSRF)."
  },
  sections: [
    {
      h: { en: "Origin vs site, and what the same-origin policy really blocks", he: "ההבדל בין origin ל-site, ומה ה-same-origin policy באמת חוסם" },
      body: {
        en: `<p>Two words that people mix up in interviews and in bug reports:</p>
<ul>
<li><strong>Origin</strong> = scheme + host + port. <code>https://app.acme.com:443</code>. Change any one part and it is a different origin: <code>http://app.acme.com</code>, <code>https://api.acme.com</code> and <code>https://app.acme.com:8443</code> are all cross-origin to it.</li>
<li><strong>Site</strong> = scheme + registrable domain (eTLD+1). <code>https://app.acme.com</code> and <code>https://api.acme.com</code> are the <em>same site</em> (<code>acme.com</code>) but <em>different origins</em>. <code>acme.github.io</code> and <code>evil.github.io</code> are different sites, because <code>github.io</code> is on the Public Suffix List.</li>
</ul>
<p>Origin is used by the <strong>same-origin policy</strong> and CORS. Site is used by <strong>cookies</strong> (SameSite) and Fetch Metadata. Mixing them up is how teams ship "it works on staging" bugs.</p>
<table>
<tr><th>Page at https://app.acme.com wants to…</th><th>Allowed?</th></tr>
<tr><td>Send a form POST or load an &lt;img&gt;/&lt;script&gt; from another origin</td><td>Yes (this is how the web works)</td></tr>
<tr><td>Read the response body of fetch() to another origin</td><td>Only if the server answers with CORS headers</td></tr>
<tr><td>Read the DOM of a cross-origin iframe</td><td>No, never (use postMessage)</td></tr>
<tr><td>Read cookies of another site with document.cookie</td><td>No</td></tr>
</table>
<p>The key insight: the same-origin policy protects <strong>the user's data in the browser from other pages</strong>. It stops reading, not sending. The request still reaches your server, with cookies. That one fact explains CSRF, and why CORS is not a server-side firewall.</p>`,
        he: `<p>שתי מילים שאנשים מערבבים בראיונות ובדיווחי באגים:</p>
<ul>
<li><strong>Origin</strong> = scheme + host + port. למשל <code>https://app.acme.com:443</code>. תשנה חלק אחד ויש לך origin אחר: <code>http://app.acme.com</code>, <code>https://api.acme.com</code> ו-<code>https://app.acme.com:8443</code> כולם cross-origin ביחס אליו.</li>
<li><strong>Site</strong> = scheme + הדומיין שאפשר לרשום (eTLD+1). <code>https://app.acme.com</code> ו-<code>https://api.acme.com</code> הם <em>אותו site</em> (<code>acme.com</code>) אבל <em>origins שונים</em>. לעומת זאת <code>acme.github.io</code> ו-<code>evil.github.io</code> הם sites שונים, כי <code>github.io</code> נמצא ב-Public Suffix List.</li>
</ul>
<p>ה-same-origin policy ו-CORS עובדים לפי origin. ה-cookies (SameSite) ו-Fetch Metadata עובדים לפי site. ככה צוותים מגיעים לבאגים של "ב-staging זה עבד".</p>
<table>
<tr><th>דף ב-https://app.acme.com רוצה…</th><th>מותר?</th></tr>
<tr><td>לשלוח form POST או לטעון &lt;img&gt; או &lt;script&gt; מ-origin אחר</td><td>כן (ככה ה-web עובד)</td></tr>
<tr><td>לקרוא את ה-body של תשובת fetch() מ-origin אחר</td><td>רק אם השרת עונה עם headers של CORS</td></tr>
<tr><td>לקרוא את ה-DOM של iframe מ-origin אחר</td><td>אף פעם (משתמשים ב-postMessage)</td></tr>
<tr><td>לקרוא cookies של site אחר דרך document.cookie</td><td>לא</td></tr>
</table>
<p>התובנה המרכזית: ה-same-origin policy מגן על <strong>המידע של המשתמש בדפדפן מפני דפים אחרים</strong>. הוא חוסם קריאה, לא שליחה. הבקשה עדיין מגיעה לשרת שלך, עם cookies. העובדה הזאת מסבירה גם את CSRF וגם למה CORS הוא לא firewall בצד השרת.</p>`
      }
    },
    {
      h: { en: "CORS for real: simple requests vs preflight", he: "CORS באמת: בקשות פשוטות מול preflight" },
      body: {
        en: `<p>CORS (Cross-Origin Resource Sharing) is the server telling the browser "this other origin may read my responses". There are two paths.</p>
<p><strong>Simple request</strong>: method GET, HEAD or POST, only safelisted headers, and <code>Content-Type</code> one of <code>text/plain</code>, <code>application/x-www-form-urlencoded</code>, <code>multipart/form-data</code>. The browser sends it straight away (these are requests an HTML form could always send) and then checks the response:</p>
<pre>GET /v1/prices HTTP/1.1
Host: api.acme.com
Origin: https://app.acme.com

HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://app.acme.com
Vary: Origin
Content-Type: application/json</pre>
<p><strong>Preflighted request</strong>: anything else, for example <code>Content-Type: application/json</code>, an <code>Authorization</code> header, or PUT/DELETE/PATCH. The browser first asks permission with OPTIONS:</p>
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
<p>Only if the preflight passes does the real POST go out. Every preflight is an extra round trip, so a JSON API called from another origin pays 2x latency on the first call. <code>Access-Control-Max-Age</code> caches the answer: default 5 seconds, Chromium caps it at 7200 (2 h), Firefox at 86400 (24 h).</p>
<blockquote>💡 Real world: the cheapest CORS fix is no CORS. Serve the API under the same origin (<code>https://app.acme.com/api/*</code> routed by the CDN or ingress to the backend) and every preflight disappears. That's one reason the BFF pattern is popular.</blockquote>`,
        he: `<p>CORS (Cross-Origin Resource Sharing) הוא השרת שאומר לדפדפן "ה-origin הזה מורשה לקרוא את התשובות שלי". יש שני מסלולים.</p>
<p><strong>בקשה פשוטה</strong>: method מסוג GET, HEAD או POST, רק headers מהרשימה המותרת, ו-<code>Content-Type</code> שהוא אחד מ-<code>text/plain</code>, <code>application/x-www-form-urlencoded</code> או <code>multipart/form-data</code>. הדפדפן שולח אותה מיד (אלה בקשות ש-form של HTML תמיד יכול היה לשלוח) ורק אז בודק את התשובה:</p>
<pre>GET /v1/prices HTTP/1.1
Host: api.acme.com
Origin: https://app.acme.com

HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://app.acme.com
Vary: Origin
Content-Type: application/json</pre>
<p><strong>בקשה עם preflight</strong>: כל השאר, למשל <code>Content-Type: application/json</code>, header של <code>Authorization</code>, או PUT, DELETE ו-PATCH. הדפדפן קודם מבקש רשות עם OPTIONS:</p>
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
<p>רק אם ה-preflight עובר, ה-POST האמיתי יוצא. כל preflight הוא round trip נוסף, כך ש-API של JSON שנקרא מ-origin אחר משלם פי 2 latency בקריאה הראשונה. ה-header <code>Access-Control-Max-Age</code> שומר את התשובה ב-cache: ברירת המחדל היא 5 שניות, ב-Chromium התקרה היא 7200 (שעתיים) וב-Firefox היא 86400 (יממה).</p>
<blockquote>💡 מהשטח: התיקון הכי זול ל-CORS הוא בלי CORS בכלל. תגיש את ה-API תחת אותו origin (נתיב <code>/api/*</code> ב-<code>https://app.acme.com</code> שה-CDN או ה-ingress מנתבים ל-backend), וכל ה-preflights נעלמים. זו אחת הסיבות שתבנית ה-BFF כל כך נפוצה.</blockquote>`
      }
    },
    {
      h: { en: "Credentials, the \"*\" trap, and why CORS is not protection", he: "ה-credentials, המלכודת של \"*\", ולמה CORS הוא לא הגנה" },
      body: {
        en: `<p>By default cross-origin <code>fetch()</code> does not send cookies. To send them the client opts in and the server must opt in too, precisely:</p>
<pre>// client
fetch("https://api.acme.com/v1/me", { credentials: "include" });

// server response must have
Access-Control-Allow-Origin: https://app.acme.com   // exact origin, NOT *
Access-Control-Allow-Credentials: true
Vary: Origin</pre>
<p>The browser rejects <code>Access-Control-Allow-Origin: *</code> together with credentials. The rule exists because "any site may read responses that carry the user's cookies" would turn every logged-in API into a data leak.</p>
<p>The mistakes seen in real code reviews:</p>
<ul>
<li><strong>Reflecting the Origin header blindly</strong> (<code>ACAO = request.headers.origin</code> + credentials). That is "*" with extra steps: <code>https://evil.com</code> can now read <code>/v1/me</code> with the victim's cookies. Use an allow-list.</li>
<li><strong>Regex allow-lists</strong> like <code>/acme\\.com$/</code> that also match <code>evilacme.com</code>. Compare full origins.</li>
<li><strong>Allowing <code>null</code></strong>: sandboxed iframes and <code>file://</code> send <code>Origin: null</code>, and an attacker can produce it too.</li>
<li><strong>Forgetting <code>Vary: Origin</code></strong>: a CDN caches the response with origin A's header and serves it to origin B, which then fails at random.</li>
</ul>
<blockquote>⚠️ Production tip: CORS is enforced by <em>browsers</em> only. <code>curl</code>, a Python script or a server-side attacker ignores it completely. If an endpoint must not be called by others, protect it with authentication and authorization. A missing CORS header is not access control, and a CORS error in the console usually means the request already ran on the server.</blockquote>`,
        he: `<p>כברירת מחדל <code>fetch()</code> ל-origin אחר לא שולח cookies. כדי לשלוח, הלקוח צריך לבקש את זה במפורש וגם השרת צריך לאשר, בדיוק כך:</p>
<pre>// client
fetch("https://api.acme.com/v1/me", { credentials: "include" });

// server response must have
Access-Control-Allow-Origin: https://app.acme.com   // exact origin, NOT *
Access-Control-Allow-Credentials: true
Vary: Origin</pre>
<p>הדפדפן דוחה <code>Access-Control-Allow-Origin: *</code> ביחד עם credentials. החוק קיים כי "כל אתר רשאי לקרוא תשובות שנשלחו עם ה-cookies של המשתמש" היה הופך כל API של משתמש מחובר לדליפת מידע.</p>
<p>הטעויות שרואים ב-code review אמיתי:</p>
<ul>
<li><strong>החזרה עיוורת של ה-Origin</strong> (<code>ACAO = request.headers.origin</code> ביחד עם credentials). זה בעצם "*" עם יותר עבודה: עכשיו <code>https://evil.com</code> יכול לקרוא את <code>/v1/me</code> עם ה-cookies של הקורבן. משתמשים ב-allow-list.</li>
<li><strong>Allow-list עם regex</strong> כמו <code>/acme\\.com$/</code>, שמתאים גם ל-<code>evilacme.com</code>. משווים origin מלא.</li>
<li><strong>לאשר את <code>null</code></strong>: iframes עם sandbox ו-<code>file://</code> שולחים <code>Origin: null</code>, ותוקף יכול לייצר את זה בקלות.</li>
<li><strong>לשכוח <code>Vary: Origin</code></strong>: ה-CDN שומר ב-cache את התשובה עם ה-header של origin א' ומגיש אותה ל-origin ב', שנכשל בצורה אקראית.</li>
</ul>
<blockquote>⚠️ טיפ מה-production: את CORS אוכפים רק <em>דפדפנים</em>. גם <code>curl</code>, גם סקריפט Python וגם תוקף שרץ משרת מתעלמים ממנו לגמרי. אם אסור שאחרים יקראו ל-endpoint, מגינים עליו עם authentication ו-authorization. חוסר ב-header של CORS הוא לא בקרת גישה, ושגיאת CORS ב-console בדרך כלל אומרת שהבקשה כבר רצה בשרת.</blockquote>`
      }
    },
    {
      h: { en: "Cookies: Secure, HttpOnly, SameSite, prefixes and the third-party story", he: "עוגיות (cookies): הדגלים, ה-prefixes והסיפור של third-party" },
      body: {
        en: `<p>The production-grade session cookie looks like this:</p>
<pre>Set-Cookie: __Host-sid=9f2c...; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800</pre>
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
<p><strong>Third-party cookies</strong> (cookies of a site embedded inside another site) are blocked by default in Safari and Firefox. Chrome kept them on by default after dropping its deprecation plan, but you should design as if they are gone: users block them, and many browsers already do. For legitimate embeds (a chat widget, an embedded map) the answer is <strong>CHIPS</strong>, the <code>Partitioned</code> attribute: the cookie lives in a separate jar per top-level site, so it works inside <code>shop-a.com</code> and inside <code>shop-b.com</code> but cannot track the user across them.</p>
<pre>Set-Cookie: __Host-widget=abc; Secure; Path=/; SameSite=None; Partitioned</pre>`,
        he: `<p>ככה נראה session cookie ברמת production:</p>
<pre>Set-Cookie: __Host-sid=9f2c...; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800</pre>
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
<p><strong>Third-party cookies</strong> (cookies של אתר שמוטמע בתוך אתר אחר) חסומים כברירת מחדל ב-Safari וב-Firefox. Chrome השאיר אותם פעילים אחרי שוויתר על תוכנית ההסרה, אבל כדאי לתכנן כאילו הם כבר לא קיימים: משתמשים חוסמים אותם, והרבה דפדפנים כבר חוסמים. ל-embeds לגיטימיים (widget של צ'אט, מפה מוטמעת) הפתרון הוא <strong>CHIPS</strong>, ה-attribute שנקרא <code>Partitioned</code>: ה-cookie נשמר בצנצנת נפרדת לכל אתר ראשי, כך שהוא עובד בתוך <code>shop-a.com</code> וגם בתוך <code>shop-b.com</code>, אבל לא יכול לעקוב אחרי המשתמש ביניהם.</p>
<pre>Set-Cookie: __Host-widget=abc; Secure; Path=/; SameSite=None; Partitioned</pre>`
      }
    },
    {
      h: { en: "CSRF today: SameSite, tokens, Origin and Fetch Metadata", he: "CSRF היום: SameSite, tokens, Origin ו-Fetch Metadata" },
      body: {
        en: `<p>CSRF = a page on <code>evil.com</code> makes the victim's browser send a state-changing request to <code>bank.com</code>, and the browser attaches the bank cookies. The attacker cannot read the response (same-origin policy), but they don't need to: the money already moved. The basics (SameSite, synchronizer tokens, token storage) are in the authentication lesson; here is the layered defence a senior engineer actually ships:</p>
<ol>
<li><strong>SameSite=Lax or Strict</strong> on the session cookie. Kills most cross-site POSTs. It does not help against attacks from a <em>sibling subdomain</em> (same site!) or against state changes on GET.</li>
<li><strong>Never change state on GET.</strong> Lax still sends cookies on top-level GET navigation.</li>
<li><strong>Check Origin (or Sec-Fetch-Site) on every unsafe method.</strong> Modern browsers send both:
<pre>POST /transfer HTTP/1.1
Origin: https://evil.com
Sec-Fetch-Site: cross-site
Sec-Fetch-Mode: navigate
Cookie: __Host-sid=...

# server rule: if method not in (GET, HEAD, OPTIONS)
#   and Sec-Fetch-Site not in (same-origin, none) -> 403</pre></li>
<li><strong>CSRF token</strong> (synchronizer or signed double-submit) for apps that must support old clients or cookie-based cross-site flows. Most frameworks (Django, Rails, Spring Security, ASP.NET) do this out of the box; don't disable it "because the SPA broke".</li>
</ol>
<p><strong>Tokens in localStorage vs cookies</strong>: a bearer token in <code>localStorage</code> is immune to CSRF (nothing is sent automatically) but readable by any XSS, which can ship it to the attacker for use from anywhere. An HttpOnly cookie cannot be stolen by XSS but needs CSRF defences. The usual senior answer: HttpOnly <code>__Host-</code> cookie + SameSite + Origin check, and a BFF that keeps OAuth tokens server-side. XSS breaks both models anyway, so CSP still matters.</p>`,
        he: `<p>CSRF = דף ב-<code>evil.com</code> גורם לדפדפן של הקורבן לשלוח בקשה שמשנה מצב ל-<code>bank.com</code>, והדפדפן מצרף את ה-cookies של הבנק. התוקף לא יכול לקרוא את התשובה (same-origin policy), אבל הוא גם לא צריך: הכסף כבר עבר. הבסיס (SameSite, synchronizer tokens, איפה שומרים token) נמצא בשיעור על authentication; כאן ההגנה בשכבות ש-senior באמת שולח ל-production:</p>
<ol>
<li><strong>SameSite=Lax או Strict</strong> על ה-session cookie. זה הורג את רוב ה-POST-ים שמגיעים מ-site אחר. זה לא עוזר נגד התקפה מ-<em>subdomain שכן</em> (אותו site!) ולא נגד שינוי מצב ב-GET.</li>
<li><strong>אף פעם לא משנים מצב ב-GET.</strong> גם Lax שולח cookies בניווט GET ראשי.</li>
<li><strong>בודקים Origin (או Sec-Fetch-Site) בכל method לא בטוח.</strong> דפדפנים מודרניים שולחים את שניהם:
<pre>POST /transfer HTTP/1.1
Origin: https://evil.com
Sec-Fetch-Site: cross-site
Sec-Fetch-Mode: navigate
Cookie: __Host-sid=...

# server rule: if method not in (GET, HEAD, OPTIONS)
#   and Sec-Fetch-Site not in (same-origin, none) -> 403</pre></li>
<li><strong>CSRF token</strong> (synchronizer או double-submit חתום) לאפליקציות שחייבות לתמוך בלקוחות ישנים או בתהליכי cross-site שמבוססים על cookies. רוב ה-frameworks (Django, Rails, Spring Security, ASP.NET) עושים את זה מהקופסה; אל תכבה את זה "כי ה-SPA נשבר".</li>
</ol>
<p><strong>Token ב-localStorage מול cookie</strong>: token מסוג bearer ב-<code>localStorage</code> חסין ל-CSRF (שום דבר לא נשלח אוטומטית), אבל כל XSS יכול לקרוא אותו ולשלוח אותו לתוקף, שישתמש בו מכל מקום. cookie עם HttpOnly לא נגנב ע"י XSS, אבל צריך הגנות CSRF. התשובה המקובלת ברמת senior: cookie מסוג <code>__Host-</code> עם HttpOnly, SameSite ובדיקת Origin, ועוד BFF שמחזיק את ה-OAuth tokens בצד השרת. XSS שובר את שני המודלים בכל מקרה, אז CSP עדיין חשוב.</p>`
      }
    },
    {
      h: { en: "Frames, Subresource Integrity and Trusted Types", he: "מסגרות (frames), בדיקת שלמות של קבצים (SRI) ו-Trusted Types" },
      body: {
        en: `<p>Three more browser controls that close the remaining doors. The full header set (CSP, HSTS) is in the frontend-in-production lesson; here is what each one is for.</p>
<ul>
<li><strong>Clickjacking</strong>: <code>evil.com</code> loads your "Delete account" page in an invisible iframe and positions it under a "Win a prize" button. Fix: <code>Content-Security-Policy: frame-ancestors 'self'</code> (or <code>'none'</code>). <code>X-Frame-Options: DENY</code> is the legacy equivalent. If partners must embed you, list their origins explicitly.</li>
<li><strong>Talking to iframes</strong>: use <code>postMessage</code> and always check <code>event.origin</code> on receive and pass a target origin on send (never <code>"*"</code> with secrets).</li>
<li><strong>Subresource Integrity</strong>: pin third-party files to a hash, so a compromised CDN cannot swap them:
<pre>&lt;script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"
        integrity="sha384-...base64..." crossorigin="anonymous"&gt;&lt;/script&gt;</pre>
Generate the hash with <code>openssl dgst -sha384 -binary file.js | openssl base64 -A</code>. SRI only works for versioned URLs whose content never changes.</li>
<li><strong>Trusted Types</strong>: DOM XSS happens when a string reaches a "sink" like <code>innerHTML</code> or <code>eval</code>. With <code>Content-Security-Policy: require-trusted-types-for 'script'</code> the browser throws on raw strings at those sinks; only values created by a reviewed policy (for example one that runs DOMPurify) are accepted. Long Chromium-only, it is now available in all major engines. Roll it out in Report-Only mode first.</li>
</ul>
<blockquote>💡 Real world: Google enforces Trusted Types across many of its products and reports that DOM XSS largely disappeared in apps that adopted it, because the number of places that create HTML shrinks from "everywhere" to a few reviewed policies.</blockquote>`,
        he: `<p>עוד שלוש בקרות של הדפדפן שסוגרות את הדלתות שנשארו. הסט המלא של ה-headers (CSP, HSTS) נמצא בשיעור על frontend ב-production; כאן בשביל מה כל אחת קיימת.</p>
<ul>
<li><strong>Clickjacking</strong>: האתר <code>evil.com</code> טוען את דף "מחק חשבון" שלך בתוך iframe שקוף וממקם אותו מתחת לכפתור "זכית בפרס". התיקון: <code>Content-Security-Policy: frame-ancestors 'self'</code> (או <code>'none'</code>). המקבילה הישנה היא <code>X-Frame-Options: DENY</code>. אם שותפים חייבים להטמיע אותך, תרשום את ה-origins שלהם במפורש.</li>
<li><strong>תקשורת עם iframes</strong>: משתמשים ב-<code>postMessage</code>, ותמיד בודקים <code>event.origin</code> בקבלה ומעבירים target origin בשליחה (אף פעם לא <code>"*"</code> כשיש סודות).</li>
<li><strong>Subresource Integrity</strong>: נועלים קבצים של צד שלישי על hash, כך ש-CDN שנפרץ לא יכול להחליף אותם:
<pre>&lt;script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"
        integrity="sha384-...base64..." crossorigin="anonymous"&gt;&lt;/script&gt;</pre>
את ה-hash מייצרים עם <code>openssl dgst -sha384 -binary file.js | openssl base64 -A</code>. SRI עובד רק עם URL עם גרסה שהתוכן שלו לא משתנה לעולם.</li>
<li><strong>Trusted Types</strong>: DOM XSS קורה כשמחרוזת מגיעה ל-"sink" כמו <code>innerHTML</code> או <code>eval</code>. עם <code>Content-Security-Policy: require-trusted-types-for 'script'</code> הדפדפן זורק שגיאה על מחרוזות גולמיות ב-sinks האלה; הוא מקבל רק ערכים שנוצרו ע"י policy שעבר review (למשל כזה שמריץ DOMPurify). במשך שנים זה היה רק ב-Chromium, והיום זה זמין בכל המנועים הגדולים. מתחילים במצב Report-Only.</li>
</ul>
<blockquote>💡 מהשטח: Google אוכפת Trusted Types בהרבה מהמוצרים שלה ומדווחת ש-DOM XSS כמעט נעלם באפליקציות שאימצו את זה, כי מספר המקומות שמייצרים HTML יורד מ"כל מקום" לכמה policies שעברו review.</blockquote>`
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
  analogy: {
    en: "A screen reader is a blind waiter reading your restaurant's menu aloud, item by item, in the order printed. If your 'menu' is a photo of text, a pile of unlabelled boxes, or a dish that only appears when someone hovers a mouse over the table, the waiter has nothing to say. Semantic HTML is printing the menu with clear headings and prices; ARIA is a sticky note for the few things print can't express. Too many sticky notes, and the waiter reads nonsense.",
    he: "קורא מסך הוא כמו מלצר עיוור שמקריא את התפריט של המסעדה שלך, פריט אחרי פריט, בסדר שבו הוא מודפס. אם ה'תפריט' שלך הוא תמונה של טקסט, ערימה של קופסאות בלי שם, או מנה שמופיעה רק כשמישהו מרחף עם עכבר מעל השולחן, למלצר אין מה להגיד. HTML סמנטי הוא להדפיס תפריט עם כותרות ומחירים ברורים; ARIA הוא פתק דביק לדברים המעטים שהדפוס לא יכול לבטא. יותר מדי פתקים, והמלצר מקריא שטויות."
  },
  sections: [
    {
      h: { en: "Why it's an engineering problem: WCAG 2.2 and POUR", he: "למה זו בעיה הנדסית: WCAG 2.2 ו-POUR" },
      body: {
        en: `<p>Around 1 in 6 people live with a significant disability, and many more use the same features situationally: keyboard-only power users, captions on a muted phone, zoom on a small laptop. Accessibility bugs are real bugs: a checkout that cannot be completed by keyboard loses money and, in many countries, invites a lawsuit.</p>
<p>The standard is <strong>WCAG</strong> (Web Content Accessibility Guidelines) from the W3C. Version 2.2 (October 2023) is current; contracts and laws usually require <strong>level AA</strong> (levels are A, AA, AAA). Every success criterion sits under four principles, <strong>POUR</strong>:</p>
<table>
<tr><th>Principle</th><th>Question</th><th>Typical criteria</th></tr>
<tr><td>Perceivable</td><td>Can every user get the information?</td><td>Alt text, captions, contrast 4.5:1, text resizable to 200%</td></tr>
<tr><td>Operable</td><td>Can every user drive the UI?</td><td>Everything works by keyboard, visible focus, no keyboard traps, target size</td></tr>
<tr><td>Understandable</td><td>Does it behave predictably?</td><td>Page language set, labels and error messages, consistent navigation</td></tr>
<tr><td>Robust</td><td>Can assistive tech parse it?</td><td>Correct name, role and value for every control</td></tr>
</table>
<p>New in 2.2 at A/AA and worth knowing for interviews: <strong>Focus Not Obscured</strong> (a sticky header must not cover the focused element), <strong>Target Size (Minimum)</strong> 24×24 CSS pixels, <strong>Dragging Movements</strong> (offer a non-drag alternative), <strong>Accessible Authentication</strong> (no memory puzzles; allow paste and password managers), <strong>Consistent Help</strong> and <strong>Redundant Entry</strong>. The obsolete 4.1.1 Parsing was removed.</p>
<blockquote>💡 Real world: WebAIM's yearly scan of the top million home pages keeps finding detectable WCAG failures on about 95% of them, most commonly low-contrast text, missing alt text, missing form labels and empty links/buttons. The top six error types are all cheap to fix.</blockquote>`,
        he: `<p>בערך אחד מכל שישה אנשים חי עם מוגבלות משמעותית, והרבה יותר משתמשים באותן יכולות לפי מצב: power users שעובדים רק עם מקלדת, כתוביות בטלפון על שקט, zoom בלפטופ קטן. באגים של נגישות הם באגים אמיתיים: checkout שאי אפשר לסיים עם מקלדת מפסיד כסף, ובהרבה מדינות גם מזמין תביעה.</p>
<p>התקן הוא <strong>WCAG</strong> (Web Content Accessibility Guidelines) של ה-W3C. גרסה 2.2 (אוקטובר 2023) היא העדכנית; חוזים וחוקים בדרך כלל דורשים <strong>רמת AA</strong> (הרמות הן A, AA ו-AAA). כל קריטריון יושב תחת ארבעה עקרונות, <strong>POUR</strong>:</p>
<table>
<tr><th>עיקרון</th><th>השאלה</th><th>קריטריונים טיפוסיים</th></tr>
<tr><td>Perceivable</td><td>כל משתמש יכול לקבל את המידע?</td><td>Alt text, כתוביות, ניגודיות 4.5:1, טקסט שאפשר להגדיל ל-200%</td></tr>
<tr><td>Operable</td><td>כל משתמש יכול להפעיל את הממשק?</td><td>הכל עובד במקלדת, focus גלוי, אין מלכודות מקלדת, גודל מטרה</td></tr>
<tr><td>Understandable</td><td>ההתנהגות צפויה?</td><td>שפת הדף מוגדרת, labels והודעות שגיאה, ניווט עקבי</td></tr>
<tr><td>Robust</td><td>טכנולוגיה מסייעת יכולה לפענח את זה?</td><td>name, role ו-value נכונים לכל רכיב</td></tr>
</table>
<p>מה חדש ב-2.2 ברמות A ו-AA, ושווה להכיר לראיונות: <strong>Focus Not Obscured</strong> (header דביק לא יכול להסתיר את האלמנט שב-focus), <strong>Target Size (Minimum)</strong> של 24×24 פיקסלים ב-CSS, <strong>Dragging Movements</strong> (לתת חלופה בלי גרירה), <strong>Accessible Authentication</strong> (בלי חידות זיכרון; לאפשר הדבקה ו-password managers), <strong>Consistent Help</strong> ו-<strong>Redundant Entry</strong>. הקריטריון הישן 4.1.1 Parsing הוסר.</p>
<blockquote>💡 מהשטח: הסריקה השנתית של WebAIM על מיליון דפי הבית המובילים מוצאת שוב ושוב כשלי WCAG שאפשר לזהות אוטומטית בכ-95% מהם. הנפוצים ביותר: טקסט עם ניגודיות נמוכה, תמונות בלי alt, שדות טופס בלי label, וקישורים או כפתורים ריקים. כל שש הטעויות המובילות זולות לתיקון.</blockquote>`
      }
    },
    {
      h: { en: "Semantic HTML first: the accessibility tree", he: "קודם HTML סמנטי: ה-accessibility tree" },
      body: {
        en: `<p>The browser builds a second tree next to the DOM: the <strong>accessibility tree</strong>. Each node has a <strong>role</strong> (button, link, heading level 2, checkbox), a <strong>name</strong> ("Save draft"), a <strong>state</strong> (checked, expanded, disabled) and a value. Screen readers, voice control and switch devices only see this tree. Chrome DevTools shows it: Elements, then the Accessibility pane.</p>
<pre>&lt;!-- looks like a button, is NOT one --&gt;
&lt;div class="btn" onclick="save()"&gt;Save&lt;/div&gt;
   role: generic, not focusable, Enter/Space do nothing

&lt;!-- is a button for free --&gt;
&lt;button type="button" onclick="save()"&gt;Save&lt;/button&gt;
   role: button, name: "Save", focusable, Enter and Space work</pre>
<p>Native elements give you role, keyboard behaviour and focus for free. The cheap wins:</p>
<ul>
<li><code>&lt;html lang="he" dir="rtl"&gt;</code> so the screen reader picks the right voice and direction.</li>
<li>One <code>&lt;h1&gt;</code> and a real heading outline; screen reader users jump by headings (the H key) more than any other way.</li>
<li>Landmarks: <code>&lt;header&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;footer&gt;</code>, and a "Skip to content" link as the first focusable element.</li>
<li><code>&lt;a href&gt;</code> for navigation, <code>&lt;button&gt;</code> for actions. A link that runs JS and a button that navigates both confuse users.</li>
<li><code>&lt;dialog&gt;</code> with <code>showModal()</code> gives you a focus trap, Esc to close and an inert background natively.</li>
</ul>`,
        he: `<p>הדפדפן בונה עץ שני ליד ה-DOM: ה-<strong>accessibility tree</strong>. לכל node יש <strong>role</strong> (כפתור, קישור, כותרת ברמה 2, checkbox), <strong>name</strong> ("Save draft"), <strong>state</strong> (מסומן, פתוח, מושבת) ו-value. קוראי מסך, שליטה קולית ומכשירי switch רואים רק את העץ הזה. ב-Chrome DevTools רואים אותו בלשונית Elements, בחלונית Accessibility.</p>
<pre>&lt;!-- looks like a button, is NOT one --&gt;
&lt;div class="btn" onclick="save()"&gt;Save&lt;/div&gt;
   role: generic, not focusable, Enter/Space do nothing

&lt;!-- is a button for free --&gt;
&lt;button type="button" onclick="save()"&gt;Save&lt;/button&gt;
   role: button, name: "Save", focusable, Enter and Space work</pre>
<p>אלמנטים מובנים נותנים לך role, התנהגות מקלדת ו-focus בחינם. הניצחונות הזולים:</p>
<ul>
<li><code>&lt;html lang="he" dir="rtl"&gt;</code> כדי שקורא המסך יבחר את הקול והכיוון הנכונים.</li>
<li><code>&lt;h1&gt;</code> אחד ומבנה כותרות אמיתי; משתמשי קורא מסך קופצים בין כותרות (מקש H) יותר מכל דרך אחרת.</li>
<li>Landmarks: <code>&lt;header&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;footer&gt;</code>, וקישור "דלג לתוכן" כאלמנט הראשון שמקבל focus.</li>
<li><code>&lt;a href&gt;</code> לניווט ו-<code>&lt;button&gt;</code> לפעולות. קישור שמריץ JS וכפתור שמנווט מבלבלים את המשתמשים.</li>
<li><code>&lt;dialog&gt;</code> עם <code>showModal()</code> נותן לך focus trap, סגירה עם Esc ורקע inert, הכל מובנה.</li>
</ul>`
      }
    },
    {
      h: { en: "ARIA: the rules, and why no ARIA beats bad ARIA", he: "ARIA: החוקים, ולמה בלי ARIA עדיף על ARIA גרוע" },
      body: {
        en: `<p>WAI-ARIA adds roles, states and properties for widgets HTML doesn't have (tabs, comboboxes, tree views, live updates). It changes only the accessibility tree, <strong>never behaviour</strong>: <code>role="button"</code> does not make a div focusable or respond to Enter. That's why the W3C's own guide opens with "No ARIA is better than bad ARIA", and WebAIM's data shows pages using ARIA average more errors than pages without it.</p>
<p>The rules to remember:</p>
<ol>
<li>If a native element exists, use it instead of ARIA.</li>
<li>Don't change native semantics (<code>&lt;h2 role="button"&gt;</code> is wrong; put a button inside the heading).</li>
<li>Every interactive ARIA control must work with the keyboard; you write that code.</li>
<li>Never put <code>aria-hidden="true"</code> or <code>role="presentation"</code> on a focusable element.</li>
<li>Every interactive element needs an accessible name.</li>
</ol>
<pre>&lt;!-- icon-only button: give it a name --&gt;
&lt;button aria-label="Close dialog"&gt;&lt;svg aria-hidden="true"&gt;...&lt;/svg&gt;&lt;/button&gt;

&lt;!-- disclosure: state lives in aria-expanded --&gt;
&lt;button aria-expanded="false" aria-controls="filters"&gt;Filters&lt;/button&gt;
&lt;div id="filters" hidden&gt;...&lt;/div&gt;

&lt;!-- async status: announced without moving focus --&gt;
&lt;div role="status" aria-live="polite"&gt;3 results found&lt;/div&gt;</pre>
<p>For complex widgets copy the keyboard model from the <strong>ARIA Authoring Practices Guide</strong> (APG) patterns, or use a headless library that already did (Radix, React Aria, Angular CDK). Building an accessible combobox from scratch is a week of work and a classic source of bugs.</p>`,
        he: `<p>WAI-ARIA מוסיף roles, states ו-properties ל-widgets ש-HTML לא כולל (tabs, combobox, tree view, עדכונים חיים). הוא משנה רק את ה-accessibility tree, <strong>אף פעם לא התנהגות</strong>: <code>role="button"</code> לא הופך div לבר-focus ולא גורם לו להגיב ל-Enter. בגלל זה המדריך של ה-W3C עצמו נפתח במשפט "No ARIA is better than bad ARIA", והנתונים של WebAIM מראים שבדפים עם ARIA יש בממוצע יותר שגיאות מאשר בדפים בלי.</p>
<p>החוקים שכדאי לזכור:</p>
<ol>
<li>אם יש אלמנט מובנה, משתמשים בו ולא ב-ARIA.</li>
<li>לא משנים סמנטיקה מובנית (<code>&lt;h2 role="button"&gt;</code> זה לא נכון; שמים button בתוך הכותרת).</li>
<li>כל רכיב אינטראקטיבי עם ARIA חייב לעבוד במקלדת, ואת הקוד הזה אתה כותב.</li>
<li>אף פעם לא שמים <code>aria-hidden="true"</code> או <code>role="presentation"</code> על אלמנט שמקבל focus.</li>
<li>לכל אלמנט אינטראקטיבי צריך accessible name.</li>
</ol>
<pre>&lt;!-- icon-only button: give it a name --&gt;
&lt;button aria-label="Close dialog"&gt;&lt;svg aria-hidden="true"&gt;...&lt;/svg&gt;&lt;/button&gt;

&lt;!-- disclosure: state lives in aria-expanded --&gt;
&lt;button aria-expanded="false" aria-controls="filters"&gt;Filters&lt;/button&gt;
&lt;div id="filters" hidden&gt;...&lt;/div&gt;

&lt;!-- async status: announced without moving focus --&gt;
&lt;div role="status" aria-live="polite"&gt;3 results found&lt;/div&gt;</pre>
<p>ל-widgets מורכבים מעתיקים את מודל המקלדת מהתבניות של <strong>ARIA Authoring Practices Guide</strong> (APG), או משתמשים בספרייה headless שכבר עשתה את זה (Radix, React Aria, Angular CDK). לבנות combobox נגיש מאפס זה שבוע עבודה ומקור קלאסי לבאגים.</p>`
      }
    },
    {
      h: { en: "Keyboard and focus management in SPAs", he: "מקלדת וניהול focus ב-SPA" },
      body: {
        en: `<p>Unplug the mouse and use Tab, Shift+Tab, Enter, Space, Esc and the arrow keys. Everything you can click must be reachable, in a logical order, with a <strong>visible focus ring</strong>. The most common bug in the world is <code>*:focus { outline: none }</code> in a reset stylesheet; use <code>:focus-visible</code> to style focus for keyboard users only instead of removing it.</p>
<p>SPAs add a problem classic pages never had: a route change swaps the content but focus stays on the link that was clicked (or falls to <code>&lt;body&gt;</code>), and the screen reader says nothing. A full page load would have announced the new title. Fix it in the router:</p>
<pre>// after each client-side navigation
router.afterEach(() =&gt; {
  document.title = "Orders · Acme";           // new title
  const h1 = document.querySelector("main h1");
  h1.setAttribute("tabindex", "-1");         // focusable by script only
  h1.focus();                                // reader announces the heading
});</pre>
<p>Other focus rules:</p>
<ul>
<li><strong>Modals</strong>: move focus into the dialog on open, keep it there, return it to the trigger on close. <code>&lt;dialog&gt;.showModal()</code> does the first two; you restore focus.</li>
<li><strong>Deleting the focused element</strong> (removing a row) drops focus to body; move it to the next row or the list heading.</li>
<li><strong>Never use positive <code>tabindex</code></strong> (1, 2, 3). Fix the DOM order instead. Use <code>0</code> to add an element to the tab order and <code>-1</code> for script-only focus.</li>
<li><strong>Inert background</strong>: the <code>inert</code> attribute removes a whole subtree from focus and the accessibility tree, ideal behind a drawer.</li>
</ul>`,
        he: `<p>תנתק את העכבר ותעבוד עם Tab, Shift+Tab, Enter, Space, Esc והחצים. כל מה שאפשר ללחוץ עליו חייב להיות נגיש, בסדר הגיוני, עם <strong>מסגרת focus גלויה</strong>. הבאג הנפוץ בעולם הוא <code>*:focus { outline: none }</code> בקובץ reset; במקום להסיר את ה-focus, משתמשים ב-<code>:focus-visible</code> כדי לעצב אותו רק למשתמשי מקלדת.</p>
<p>ב-SPA יש בעיה שלא הייתה בדפים קלאסיים: מעבר route מחליף את התוכן, אבל ה-focus נשאר על הקישור שנלחץ (או נופל ל-<code>&lt;body&gt;</code>), וקורא המסך לא אומר כלום. טעינת דף מלאה הייתה מקריאה את הכותרת החדשה. מתקנים את זה ב-router:</p>
<pre>// after each client-side navigation
router.afterEach(() =&gt; {
  document.title = "Orders · Acme";           // new title
  const h1 = document.querySelector("main h1");
  h1.setAttribute("tabindex", "-1");         // focusable by script only
  h1.focus();                                // reader announces the heading
});</pre>
<p>עוד חוקים של focus:</p>
<ul>
<li><strong>Modals</strong>: מכניסים את ה-focus לדיאלוג כשהוא נפתח, משאירים אותו שם, ומחזירים אותו לכפתור שפתח כשהוא נסגר. <code>&lt;dialog&gt;.showModal()</code> עושה את שני הראשונים; את ההחזרה אתה עושה.</li>
<li><strong>מחיקת האלמנט שב-focus</strong> (הסרת שורה) מפילה את ה-focus ל-body; מעבירים אותו לשורה הבאה או לכותרת של הרשימה.</li>
<li><strong>אף פעם לא <code>tabindex</code> חיובי</strong> (1, 2, 3). מתקנים את סדר ה-DOM. משתמשים ב-<code>0</code> כדי להוסיף אלמנט לסדר ה-Tab, וב-<code>-1</code> ל-focus מקוד בלבד.</li>
<li><strong>רקע inert</strong>: ה-attribute שנקרא <code>inert</code> מוציא תת-עץ שלם מה-focus ומה-accessibility tree, מושלם מאחורי drawer.</li>
</ul>`
      }
    },
    {
      h: { en: "Contrast, forms, images and motion", he: "ניגודיות, טפסים, תמונות ותנועה" },
      body: {
        en: `<ul>
<li><strong>Contrast</strong> (WCAG 1.4.3, AA): 4.5:1 for normal text, 3:1 for large text (24 px, or about 18.7 px bold). Non-text UI (input borders, focus rings, icons that carry meaning) needs 3:1 (1.4.11). Light grey placeholder text on white is the classic failure. Put contrast checks into your design tokens so the design system can't ship a failing pair.</li>
<li><strong>Don't use colour alone</strong>: a red border on an invalid field is invisible to 1 in 12 men with colour vision deficiency. Add an icon and text.</li>
<li><strong>Forms</strong>: every input has a visible <code>&lt;label for&gt;</code> (placeholder is not a label); group radios with <code>&lt;fieldset&gt;&lt;legend&gt;</code>; connect hints and errors with <code>aria-describedby</code>; mark invalid fields with <code>aria-invalid="true"</code>; on submit with errors, move focus to an error summary or the first invalid field. Use <code>autocomplete="email"</code>, <code>"one-time-code"</code>, <code>"new-password"</code>: it helps everyone and satisfies Redundant Entry and Accessible Authentication.</li>
<li><strong>Alt text</strong> describes the purpose, not the pixels: a logo link gets <code>alt="Acme home"</code>; a decorative image gets <code>alt=""</code> (empty, not missing, so it's skipped); a chart needs a text summary or a data table nearby.</li>
<li><strong>Zoom and reflow</strong>: content must work at 200% text size and at a 320 CSS px wide viewport without horizontal scrolling. Use rem units and never <code>user-scalable=no</code>.</li>
<li><strong>Motion</strong>: respect <code>@media (prefers-reduced-motion: reduce)</code>; nothing should flash more than three times a second; auto-playing carousels need a pause button.</li>
<li><strong>Video</strong>: captions for speech, and transcripts for audio-only content.</li>
</ul>
<blockquote>⚠️ Production tip: an RTL site has its own traps. Set <code>dir="rtl"</code> on the root, use CSS logical properties (<code>margin-inline-start</code>) instead of left/right, and mark embedded English with <code>lang="en"</code> so the screen reader switches voice instead of reading English words with Hebrew pronunciation rules.</blockquote>`,
        he: `<ul>
<li><strong>ניגודיות</strong> (WCAG 1.4.3, רמת AA): 4.5:1 לטקסט רגיל, 3:1 לטקסט גדול (24 px, או בערך 18.7 px מודגש). רכיבי UI שאינם טקסט (מסגרות של input, מסגרות focus, אייקונים שנושאים משמעות) צריכים 3:1 (1.4.11). טקסט placeholder אפור בהיר על לבן הוא הכישלון הקלאסי. מכניסים בדיקות ניגודיות ל-design tokens, כך שה-design system לא יכול לשחרר זוג צבעים שנכשל.</li>
<li><strong>לא להסתמך רק על צבע</strong>: מסגרת אדומה על שדה לא תקין היא בלתי נראית לגבר אחד מכל 12 עם עיוורון צבעים. מוסיפים אייקון וטקסט.</li>
<li><strong>טפסים</strong>: לכל input יש <code>&lt;label for&gt;</code> גלוי (placeholder הוא לא label); מקבצים radios עם <code>&lt;fieldset&gt;&lt;legend&gt;</code>; מחברים רמזים ושגיאות עם <code>aria-describedby</code>; מסמנים שדה לא תקין עם <code>aria-invalid="true"</code>; כשיש שגיאות בשליחה, מעבירים focus לסיכום השגיאות או לשדה הראשון שנכשל. משתמשים ב-<code>autocomplete="email"</code>, <code>"one-time-code"</code> ו-<code>"new-password"</code>: זה עוזר לכולם ועונה על Redundant Entry ועל Accessible Authentication.</li>
<li><strong>Alt text</strong> מתאר את המטרה, לא את הפיקסלים: לוגו שהוא קישור מקבל <code>alt="Acme home"</code>; תמונה דקורטיבית מקבלת <code>alt=""</code> (ריק, לא חסר, כדי שידלגו עליה); גרף צריך סיכום בטקסט או טבלת נתונים לידו.</li>
<li><strong>Zoom ו-reflow</strong>: התוכן חייב לעבוד בהגדלת טקסט של 200% וברוחב viewport של 320 CSS px בלי גלילה אופקית. משתמשים ביחידות rem ואף פעם לא ב-<code>user-scalable=no</code>.</li>
<li><strong>תנועה</strong>: מכבדים את <code>@media (prefers-reduced-motion: reduce)</code>; שום דבר לא מהבהב יותר משלוש פעמים בשנייה; לקרוסלות שמתנגנות לבד צריך כפתור עצירה.</li>
<li><strong>וידאו</strong>: כתוביות לדיבור ותמלול לתוכן שהוא רק אודיו.</li>
</ul>
<blockquote>⚠️ טיפ מה-production: לאתר RTL יש מלכודות משלו. מגדירים <code>dir="rtl"</code> על השורש, משתמשים ב-CSS logical properties (<code>margin-inline-start</code>) במקום left ו-right, ומסמנים אנגלית מוטמעת עם <code>lang="en"</code>, כדי שקורא המסך יחליף קול במקום להקריא מילים באנגלית לפי חוקי הגייה של עברית.</blockquote>`
      }
    },
    {
      h: { en: "Testing it: axe, screen readers, CI gates and the law", he: "איך בודקים: axe, קוראי מסך, בדיקות ב-CI והחוק" },
      body: {
        en: `<p>Three layers, because no single one is enough:</p>
<ol>
<li><strong>Automated</strong>: axe-core (inside Lighthouse, the axe DevTools extension, jest-axe and Playwright). Deque measures that automated rules find a bit over half of issues by volume; they can't judge whether alt text is meaningful or whether focus order makes sense.</li>
<li><strong>Manual keyboard pass</strong> on every new flow: 5 minutes, catches traps and invisible focus.</li>
<li><strong>Screen reader smoke test</strong>: NVDA + Firefox or Chrome on Windows (free), VoiceOver + Safari on macOS and iOS (Cmd+F5), TalkBack on Android. Learn ten commands: next heading, next landmark, forms mode, read all.</li>
</ol>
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
<p>On a legacy app with hundreds of violations, gate on "no <em>new</em> violations" (snapshot the current list, fail only on additions) and burn the backlog down per page.</p>
<p><strong>The legal side</strong> (facts change, check current guidance with counsel):</p>
<ul>
<li><strong>EU</strong>: the European Accessibility Act applies since 28 June 2025 to e-commerce, banking, e-books, transport ticketing and more; the technical reference is EN 301 549, which maps to WCAG 2.1 AA. Microenterprises providing services are exempt.</li>
<li><strong>US</strong>: the ADA has no technical rule for private websites, but thousands of lawsuits are filed every year citing WCAG; the DOJ's 2024 rule requires WCAG 2.1 AA for state and local government sites, with deadlines from 2026.</li>
<li><strong>Israel</strong>: the service accessibility regulations under the Equal Rights for Persons with Disabilities law require websites to meet Israeli Standard IS 5568 (based on WCAG) at level AA and to publish an accessibility statement. Lawsuits are common.</li>
</ul>
<blockquote>⚠️ Production tip: accessibility "overlay" widgets that promise one-line compliance don't fix the underlying HTML, are criticised by disabled users' organisations, and have not stopped lawsuits. Fix the code.</blockquote>`,
        he: `<p>שלוש שכבות, כי אף אחת לבד לא מספיקה:</p>
<ol>
<li><strong>אוטומטי</strong>: axe-core (בתוך Lighthouse, ה-extension של axe DevTools, jest-axe ו-Playwright). לפי המדידה של Deque, חוקים אוטומטיים מוצאים קצת יותר מחצי מהבעיות לפי כמות; הם לא יכולים לשפוט אם ה-alt text משמעותי או אם סדר ה-focus הגיוני.</li>
<li><strong>מעבר ידני עם מקלדת</strong> על כל flow חדש: 5 דקות, תופס מלכודות ו-focus בלתי נראה.</li>
<li><strong>Smoke test עם קורא מסך</strong>: NVDA עם Firefox או Chrome ב-Windows (חינם), VoiceOver עם Safari ב-macOS וב-iOS (Cmd+F5), ו-TalkBack ב-Android. לומדים עשר פקודות: כותרת הבאה, landmark הבא, מצב טפסים, הקרא הכל.</li>
</ol>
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
<p>באפליקציה ישנה עם מאות הפרות, אוכפים "אין הפרות <em>חדשות</em>" (שומרים snapshot של הרשימה הנוכחית ונכשלים רק על תוספות), ומורידים את ה-backlog דף אחרי דף.</p>
<p><strong>הצד המשפטי</strong> (העובדות משתנות, תבדוק הנחיות עדכניות מול יועץ משפטי):</p>
<ul>
<li><strong>האיחוד האירופי</strong>: ה-European Accessibility Act חל מ-28 ביוני 2025 על מסחר מקוון, בנקאות, ספרים דיגיטליים, כרטוס תחבורה ועוד; התקן הטכני הוא EN 301 549, שממופה ל-WCAG 2.1 ברמת AA. מיקרו-עסקים שנותנים שירותים פטורים.</li>
<li><strong>ארה"ב</strong>: ל-ADA אין תקנה טכנית לאתרים פרטיים, אבל אלפי תביעות מוגשות כל שנה בהסתמך על WCAG; התקנה של ה-DOJ מ-2024 מחייבת WCAG 2.1 ברמת AA באתרים של ממשל מדינתי ומקומי, עם מועדים שמתחילים ב-2026.</li>
<li><strong>ישראל</strong>: תקנות נגישות השירות לפי חוק שוויון זכויות לאנשים עם מוגבלות מחייבות אתרים לעמוד בתקן הישראלי IS 5568 (שמבוסס על WCAG) ברמת AA ולפרסם הצהרת נגישות. תביעות נפוצות.</li>
</ul>
<blockquote>⚠️ טיפ מה-production: widgets של "overlay" לנגישות שמבטיחים עמידה בתקן בשורה אחת לא מתקנים את ה-HTML, ארגונים של אנשים עם מוגבלות מבקרים אותם, והם לא עצרו תביעות. מתקנים את הקוד.</blockquote>`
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
  analogy: {
    en: "Server state is like the price tags in a supermarket: the truth lives in head office, the tags on the shelf are a copy that goes stale, and someone must decide how often to reprint them. UI state is which aisle you're standing in; nobody at head office cares. Copying every price tag into your own notebook (a global store) and then wondering why your notebook disagrees with the shelf is the bug half of all frontends have.",
    he: "Server state הוא כמו תגיות המחיר בסופרמרקט: האמת נמצאת במשרד הראשי, התגיות על המדף הן עותק שמתיישן, ומישהו צריך להחליט כל כמה זמן להדפיס אותן מחדש. UI state הוא באיזה מעבר אתה עומד; במשרד הראשי לאף אחד לא אכפת. להעתיק כל תגית מחיר למחברת שלך (store גלובלי) ואז לתהות למה המחברת לא מסכימה עם המדף, זה הבאג שיש לחצי מה-frontends."
  },
  sections: [
    {
      h: { en: "Four kinds of state, four different homes", he: "ארבעה סוגי state, ארבעה בתים שונים" },
      body: {
        en: `<table>
<tr><th>Kind</th><th>Examples</th><th>Owner of the truth</th><th>Where it should live</th></tr>
<tr><td>Server state</td><td>orders, user profile, prices</td><td>the backend; you hold a possibly stale copy</td><td>a query cache (TanStack Query, SWR, RTK Query, Apollo) or Server Components</td></tr>
<tr><td>URL state</td><td>filters, sort, page, selected tab, search term</td><td>the address bar</td><td>query string / route params, so it survives reload and can be shared</td></tr>
<tr><td>Form state</td><td>half-typed values, validation errors, dirty flags</td><td>the form, until submit</td><td>the form library (React Hook Form, Angular reactive forms) or native form + FormData</td></tr>
<tr><td>UI / client state</td><td>modal open, theme, sidebar collapsed, wizard step</td><td>the browser</td><td>local component state; a small global store only if many distant components need it</td></tr>
</table>
<p>Once you sort state this way, the "we need Redux for everything" conversation usually ends. Server state has problems a generic store doesn't solve: caching, deduplication, background refresh, staleness, retries, pagination, and invalidation after a write. URL state handled in a store breaks the Back button and shared links.</p>
<blockquote>💡 Real world: teams migrating from "everything in Redux" to a query cache commonly delete most of their store code: the reducers, thunks and loading flags for API data disappear, and what remains is a small slice of true UI state.</blockquote>`,
        he: `<table>
<tr><th>סוג</th><th>דוגמאות</th><th>בעל האמת</th><th>איפה זה צריך לגור</th></tr>
<tr><td>Server state</td><td>הזמנות, פרופיל משתמש, מחירים</td><td>ה-backend; אצלך יש עותק שאולי התיישן</td><td>query cache (TanStack Query, SWR, RTK Query, Apollo) או Server Components</td></tr>
<tr><td>URL state</td><td>פילטרים, מיון, עמוד, tab נבחר, מונח חיפוש</td><td>שורת הכתובת</td><td>query string או route params, כדי שישרוד reload ואפשר יהיה לשתף</td></tr>
<tr><td>Form state</td><td>ערכים שהוקלדו בחלקם, שגיאות validation, דגלי dirty</td><td>הטופס, עד השליחה</td><td>ספריית הטפסים (React Hook Form, Angular reactive forms) או form מובנה עם FormData</td></tr>
<tr><td>UI / client state</td><td>מודל פתוח, theme, sidebar מקופל, שלב ב-wizard</td><td>הדפדפן</td><td>state מקומי בקומפוננטה; store גלובלי קטן רק אם הרבה קומפוננטות רחוקות צריכות אותו</td></tr>
</table>
<p>אחרי שממיינים את ה-state ככה, השיחה של "צריך Redux לכל דבר" בדרך כלל נגמרת. ל-server state יש בעיות ש-store כללי לא פותר: caching, איחוד בקשות כפולות, רענון ברקע, התיישנות, retries, pagination ו-invalidation אחרי כתיבה. ו-URL state שמנוהל ב-store שובר את כפתור Back ואת הקישורים המשותפים.</p>
<blockquote>💡 מהשטח: צוותים שעוברים מ"הכל ב-Redux" ל-query cache בדרך כלל מוחקים את רוב קוד ה-store: ה-reducers, ה-thunks ודגלי ה-loading של מידע מה-API נעלמים, ומה שנשאר זה חתיכה קטנה של UI state אמיתי.</blockquote>`
      }
    },
    {
      h: { en: "Fetching patterns: waterfalls, render-as-you-fetch and Server Components", he: "דפוסי טעינה: waterfalls, render-as-you-fetch ו-Server Components" },
      body: {
        en: `<p><strong>Fetch-on-render</strong> is the default trap: a component renders, its effect fetches, its child renders only after that, and the child fetches too. Three nested components, three sequential round trips:</p>
<pre>Page        |--GET /user (180 ms)--|
Orders                             |--GET /orders?user=7 (220 ms)--|
OrderItems                                                         |--GET /items (150 ms)--|
                                                         total ~550 ms + render time</pre>
<p>Fixes, from simple to structural:</p>
<ul>
<li><strong>Hoist and parallelise</strong>: if two requests don't depend on each other, start them together (<code>Promise.all</code>, or two queries in the same component).</li>
<li><strong>Render-as-you-fetch</strong>: start fetching on navigation, not on render. Route loaders (React Router, TanStack Router, Remix, Angular resolvers) or <code>queryClient.prefetchQuery</code> on link hover/focus mean the data is often there before the component mounts.</li>
<li><strong>Fix the API shape</strong>: when the dependency is real (items need order ids), a BFF endpoint or a GraphQL query returns the tree in one round trip from inside the data centre, where each hop costs 1-2 ms instead of 150.</li>
<li><strong>Server Components / SSR data</strong>: in React Server Components (Next.js App Router) the data fetch moves to the server, next to the database, and streams HTML; the client cache matters less for first load but you still need a strategy for client-side mutations and revalidation (see the React lesson).</li>
</ul>
<blockquote>⚠️ Production tip: look for waterfalls in the DevTools Network panel sorted by start time, or in your RUM tool's resource timings. A staircase shape is the signature. Count round trips on a throttled "Fast 4G" profile, where each one costs 150 ms or more.</blockquote>`,
        he: `<p><strong>Fetch-on-render</strong> הוא המלכודת שמגיעה כברירת מחדל: קומפוננטה מתרנדרת, ה-effect שלה טוען, הילד מתרנדר רק אחרי זה, וגם הוא טוען. שלוש קומפוננטות מקוננות, שלושה round trips ברצף:</p>
<pre>Page        |--GET /user (180 ms)--|
Orders                             |--GET /orders?user=7 (220 ms)--|
OrderItems                                                         |--GET /items (150 ms)--|
                                                         total ~550 ms + render time</pre>
<p>התיקונים, מהפשוט למבני:</p>
<ul>
<li><strong>להעלות ולהקביל</strong>: אם שתי בקשות לא תלויות זו בזו, מתחילים אותן ביחד (<code>Promise.all</code>, או שתי queries באותה קומפוננטה).</li>
<li><strong>Render-as-you-fetch</strong>: מתחילים לטעון בניווט, לא ב-render. בעזרת route loaders (React Router, TanStack Router, Remix, resolvers של Angular) או <code>queryClient.prefetchQuery</code> כשמרחפים מעל קישור או כשהוא מקבל focus, המידע הרבה פעמים כבר שם לפני שהקומפוננטה עולה.</li>
<li><strong>לתקן את הצורה של ה-API</strong>: כשהתלות אמיתית (הפריטים צריכים את מזהי ההזמנות), endpoint של BFF או query של GraphQL מחזירים את כל העץ ב-round trip אחד מתוך ה-data centre, שם כל קפיצה עולה 1-2 ms במקום 150.</li>
<li><strong>Server Components ומידע ב-SSR</strong>: ב-React Server Components (ה-App Router של Next.js) הטעינה עוברת לשרת, ליד ה-database, וה-HTML נשלח ב-stream; ה-cache בצד הלקוח פחות חשוב בטעינה הראשונה, אבל עדיין צריך אסטרטגיה ל-mutations ול-revalidation בצד הלקוח (ראה את השיעור על React).</li>
</ul>
<blockquote>⚠️ טיפ מה-production: מחפשים waterfalls בלשונית Network ב-DevTools, ממוינים לפי זמן התחלה, או ב-resource timings של כלי ה-RUM. צורה של מדרגות היא הסימן. סופרים round trips עם פרופיל "Fast 4G" מואט, שבו כל אחד עולה 150 ms ומעלה.</blockquote>`
      }
    },
    {
      h: { en: "Query caches: staleTime, invalidation and deduplication", he: "מטמון ל-queries: staleTime, invalidation ואיחוד בקשות" },
      body: {
        en: `<p>TanStack Query (React, Vue, Solid, Svelte, Angular) and SWR treat server data as a cache keyed by a <strong>query key</strong>. Understanding the defaults is most of the job. TanStack Query v5 defaults:</p>
<table>
<tr><th>Setting</th><th>Default</th><th>Meaning</th></tr>
<tr><td>staleTime</td><td>0</td><td>Data is stale immediately; it is shown from cache but refetched in the background on mount, window focus and reconnect.</td></tr>
<tr><td>gcTime</td><td>5 minutes</td><td>How long unused cache entries are kept before garbage collection (called cacheTime before v5).</td></tr>
<tr><td>retry</td><td>3 (client)</td><td>Failed queries retry 3 times with exponential backoff before showing an error.</td></tr>
<tr><td>refetchOnWindowFocus</td><td>true</td><td>Switching back to the tab refreshes stale queries.</td></tr>
</table>
<pre>const orders = useQuery({
  queryKey: ["orders", { status, page }],     // key = identity of the data
  queryFn: ({ signal }) =&gt; api.get("/orders", { params: { status, page }, signal }),
  staleTime: 30_000,                         // fresh for 30 s: no refetch storm
  placeholderData: keepPreviousData,         // keep page 1 on screen while page 2 loads
});

// after a write, mark related data stale; active queries refetch
queryClient.invalidateQueries({ queryKey: ["orders"] });</pre>
<ul>
<li><strong>Deduplication</strong>: ten components using the same key cause one request, not ten.</li>
<li><strong>Choosing staleTime</strong> is a product decision: exchange rates 5 s, a product catalogue 5 min, a user's own settings until invalidated (<code>Infinity</code>). The default of 0 surprises teams with a burst of refetches on every tab focus; that's by design, not a bug.</li>
<li><strong>Keys must contain every input</strong> of the request. Forgetting <code>page</code> in the key means page 2 shows page 1's cached data.</li>
<li>SWR's model is the same idea with a different vocabulary (<code>mutate</code>, <code>dedupingInterval</code> of 2 s by default). Apollo and Relay add a <strong>normalised</strong> cache (entities by id), so updating one object updates every query containing it.</li>
</ul>`,
        he: `<p>TanStack Query (React, Vue, Solid, Svelte, Angular) ו-SWR מתייחסים למידע מהשרת כאל cache לפי <strong>query key</strong>. להבין את ברירות המחדל זה רוב העבודה. ברירות המחדל של TanStack Query v5:</p>
<table>
<tr><th>הגדרה</th><th>ברירת מחדל</th><th>משמעות</th></tr>
<tr><td>staleTime</td><td>0</td><td>המידע מתיישן מיד; הוא מוצג מה-cache אבל נטען מחדש ברקע ב-mount, כשהחלון חוזר ל-focus וכשהרשת חוזרת.</td></tr>
<tr><td>gcTime</td><td>5 דקות</td><td>כמה זמן רשומות שלא בשימוש נשמרות לפני garbage collection (לפני v5 זה נקרא cacheTime).</td></tr>
<tr><td>retry</td><td>3 (בלקוח)</td><td>queries שנכשלו מנסים שוב 3 פעמים עם exponential backoff לפני שמציגים שגיאה.</td></tr>
<tr><td>refetchOnWindowFocus</td><td>true</td><td>חזרה ל-tab מרעננת queries שהתיישנו.</td></tr>
</table>
<pre>const orders = useQuery({
  queryKey: ["orders", { status, page }],     // key = identity of the data
  queryFn: ({ signal }) =&gt; api.get("/orders", { params: { status, page }, signal }),
  staleTime: 30_000,                         // fresh for 30 s: no refetch storm
  placeholderData: keepPreviousData,         // keep page 1 on screen while page 2 loads
});

// after a write, mark related data stale; active queries refetch
queryClient.invalidateQueries({ queryKey: ["orders"] });</pre>
<ul>
<li><strong>איחוד בקשות</strong>: עשר קומפוננטות עם אותו key גורמות לבקשה אחת, לא לעשר.</li>
<li><strong>בחירת staleTime</strong> היא החלטה של מוצר: שערי מטבע 5 שניות, קטלוג מוצרים 5 דקות, ההגדרות של המשתמש עצמו עד invalidation (<code>Infinity</code>). ברירת המחדל של 0 מפתיעה צוותים עם פרץ של טעינות בכל חזרה ל-tab; זה מכוון, לא באג.</li>
<li><strong>ה-key חייב לכלול כל קלט</strong> של הבקשה. שוכחים את <code>page</code> ב-key, ועמוד 2 מציג את המידע של עמוד 1 מה-cache.</li>
<li>המודל של SWR הוא אותו רעיון עם אוצר מילים אחר (<code>mutate</code>, ו-<code>dedupingInterval</code> של 2 שניות כברירת מחדל). Apollo ו-Relay מוסיפים cache <strong>מנורמל</strong> (ישויות לפי id), כך שעדכון של אובייקט אחד מעדכן כל query שמכיל אותו.</li>
</ul>`
      }
    },
    {
      h: { en: "Optimistic updates and rollback", he: "עדכונים אופטימיים ו-rollback" },
      body: {
        en: `<p>An optimistic update shows the result of a write before the server confirms it, so a "like" or "mark as done" feels instant even at 300 ms latency. The contract: <strong>snapshot, apply, call, roll back on error, reconcile on settle</strong>.</p>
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
<p>When to use it: high-success, low-stakes, reversible actions (likes, reorder, toggles, rename). When not to: payments, anything with server-side validation the user must see (stock, credit limits), or actions with side effects you can't undo, like sending an email. There, show a pending state instead.</p>
<blockquote>⚠️ Production tip: optimistic UIs retry, and users double-click. Send an idempotency key per user action so the server applies it once. React 19's <code>useOptimistic</code> gives the same pattern for Server Actions; see the React lesson.</blockquote>`,
        he: `<p>Optimistic update מציג את התוצאה של כתיבה לפני שהשרת מאשר אותה, כך ש"like" או "סמן כבוצע" מרגישים מיידיים גם עם latency של 300 ms. החוזה: <strong>snapshot, להחיל, לקרוא לשרת, rollback בשגיאה, ליישר קו בסוף</strong>.</p>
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
<p>מתי להשתמש: פעולות שכמעט תמיד מצליחות, עם סיכון נמוך, שאפשר להפוך (likes, שינוי סדר, toggles, שינוי שם). מתי לא: תשלומים, כל דבר עם validation בשרת שהמשתמש חייב לראות (מלאי, מסגרת אשראי), או פעולות עם תוצאות שאי אפשר לבטל, כמו שליחת מייל. שם מציגים מצב pending.</p>
<blockquote>⚠️ טיפ מה-production: UI אופטימי עושה retries, ומשתמשים לוחצים פעמיים. שולחים idempotency key לכל פעולה של משתמש, כדי שהשרת יחיל אותה פעם אחת. ב-React 19 יש את <code>useOptimistic</code> שנותן את אותה תבנית ל-Server Actions; ראה את השיעור על React.</blockquote>`
      }
    },
    {
      h: { en: "Races, pagination and real-time updates", he: "מרוצים בין בקשות, pagination ועדכונים בזמן אמת" },
      body: {
        en: `<p><strong>The stale-response race</strong>: the user types "re", then "react". Request A ("re") is slow, request B ("react") is fast. B renders, then A arrives and overwrites the screen with results for "re". Every search box, filter and tab switch has this bug unless you handle it.</p>
<pre>useEffect(() =&gt; {
  const ctrl = new AbortController();
  fetch("/api/search?q=" + encodeURIComponent(q), { signal: ctrl.signal })
    .then(r =&gt; r.json())
    .then(setResults)
    .catch(e =&gt; { if (e.name !== "AbortError") setError(e); });
  return () =&gt; ctrl.abort();      // new q or unmount: cancel the old request
}, [q]);</pre>
<p>Query libraries solve it by key (the response for <code>["search","re"]</code> can't land in <code>["search","react"]</code>) and pass you a <code>signal</code> to cancel. Add a 200-300 ms debounce so you don't send a request per keystroke.</p>
<p><strong>Pagination and infinite scroll</strong>:</p>
<ul>
<li>Offset pagination (<code>?page=40</code>) skips or duplicates rows when items are inserted while the user scrolls, and gets slow on deep pages. <strong>Cursor</strong> pagination (<code>?after=ord_8f3a&amp;limit=50</code>) is stable and fast; prefer it for feeds (see API design).</li>
<li>Infinite lists need <code>useInfiniteQuery</code> (pages cached together), <strong>virtualisation</strong> (TanStack Virtual, CDK virtual scroll) so 10,000 rows don't mean 10,000 DOM nodes, and scroll restoration on Back.</li>
<li>Keep the page or cursor in the URL so a shared link opens the same view.</li>
</ul>
<p><strong>Real-time</strong>: when a WebSocket or SSE event says "order 42 changed", either patch the cache directly (<code>setQueryData</code>) for high-frequency data, or invalidate the key and let the library refetch for low-frequency data. Don't build a second parallel store for pushed data; the protocols themselves are in the real-time protocols lesson.</p>`,
        he: `<p><strong>ה-race של תשובה שהתיישנה</strong>: המשתמש מקליד "re" ואחר כך "react". בקשה A ("re") איטית, ובקשה B ("react") מהירה. B מוצגת, ואז A מגיעה ודורסת את המסך עם תוצאות של "re". הבאג הזה קיים בכל תיבת חיפוש, פילטר ומעבר בין tabs, אלא אם מטפלים בו.</p>
<pre>useEffect(() =&gt; {
  const ctrl = new AbortController();
  fetch("/api/search?q=" + encodeURIComponent(q), { signal: ctrl.signal })
    .then(r =&gt; r.json())
    .then(setResults)
    .catch(e =&gt; { if (e.name !== "AbortError") setError(e); });
  return () =&gt; ctrl.abort();      // new q or unmount: cancel the old request
}, [q]);</pre>
<p>ספריות query פותרות את זה לפי key (התשובה של <code>["search","re"]</code> לא יכולה לנחות ב-<code>["search","react"]</code>) ומעבירות לך <code>signal</code> לביטול. מוסיפים debounce של 200-300 ms כדי לא לשלוח בקשה על כל הקשה.</p>
<p><strong>Pagination ו-infinite scroll</strong>:</p>
<ul>
<li>Pagination לפי offset (<code>?page=40</code>) מדלג על שורות או מכפיל אותן כשנוספים פריטים בזמן שהמשתמש גולל, ונהיה איטי בעמודים עמוקים. Pagination לפי <strong>cursor</strong> (<code>?after=ord_8f3a&amp;limit=50</code>) יציב ומהיר; עדיף אותו ל-feeds (ראה API design).</li>
<li>רשימות אינסופיות צריכות <code>useInfiniteQuery</code> (העמודים נשמרים ביחד ב-cache), <strong>וירטואליזציה</strong> (TanStack Virtual, CDK virtual scroll) כדי ש-10,000 שורות לא יהיו 10,000 nodes ב-DOM, ושחזור מיקום הגלילה בלחיצה על Back.</li>
<li>שומרים את העמוד או ה-cursor ב-URL, כדי שקישור משותף יפתח את אותו תצוגה.</li>
</ul>
<p><strong>זמן אמת</strong>: כש-event של WebSocket או SSE אומר "הזמנה 42 השתנתה", או שמעדכנים את ה-cache ישירות (<code>setQueryData</code>) למידע בתדירות גבוהה, או שעושים invalidation ל-key ונותנים לספרייה לטעון מחדש למידע בתדירות נמוכה. לא בונים store מקביל נוסף למידע שנדחף; הפרוטוקולים עצמם נמצאים בשיעור על פרוטוקולי real-time.</p>`
      }
    },
    {
      h: { en: "Global stores, signals, and the full-stack view (BFF, GraphQL)", he: "מצב גלובלי (stores ו-signals) והמבט של מפתח full-stack" },
      body: {
        en: `<p>After server, URL and form state find their homes, the remaining global client state is usually small: the logged-in user summary, feature flags, theme, a shopping cart before checkout, a multi-step editor's document. Options:</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Good fit</th></tr>
<tr><td>React context + useReducer</td><td>built-in</td><td>rarely changing values (theme, locale); frequent updates re-render every consumer</td></tr>
<tr><td>Redux Toolkit</td><td>one store, actions, reducers, devtools time travel</td><td>large teams needing strict patterns and auditability; RTK Query covers server state</td></tr>
<tr><td>Zustand / Jotai</td><td>small store with selectors / atoms</td><td>most apps' remaining global state, minimal boilerplate</td></tr>
<tr><td>Signals (Angular, Preact, Solid, Vue refs)</td><td>fine-grained reactive values; only dependants update</td><td>Angular's default model now; high-frequency UI like editors and dashboards</td></tr>
</table>
<p>The full-stack lens: many "frontend state" problems are really <strong>API shape</strong> problems. If a screen needs five calls and client-side joins, consider a <strong>BFF</strong> (Backend for Frontend) owned by the frontend team that aggregates, trims fields and holds OAuth tokens server-side, or <strong>GraphQL</strong>, where the client asks for exactly the tree it needs and a normalised cache keeps entities consistent (with the operational costs covered in the GraphQL lesson). With Server Components, part of that BFF moves into the frontend framework's server itself.</p>
<blockquote>💡 Real world: a good interview answer to "Redux or Context?" is a question back: "What state? Server data goes in a query cache, filters go in the URL, forms in the form library. For what's left, the smallest tool that avoids prop drilling."</blockquote>`,
        he: `<p>אחרי ש-server state, URL state ו-form state מצאו את הבית שלהם, ה-state הגלובלי שנשאר בצד הלקוח בדרך כלל קטן: תקציר של המשתמש המחובר, feature flags, theme, עגלת קניות לפני checkout, או המסמך של editor עם כמה שלבים. האפשרויות:</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>מתאים ל-</th></tr>
<tr><td>React context + useReducer</td><td>מובנה</td><td>ערכים שכמעט לא משתנים (theme, locale); עדכונים תכופים מרנדרים מחדש כל צרכן</td></tr>
<tr><td>Redux Toolkit</td><td>store אחד, actions, reducers, devtools עם time travel</td><td>צוותים גדולים שצריכים תבניות קשיחות ויכולת מעקב; RTK Query מכסה server state</td></tr>
<tr><td>Zustand / Jotai</td><td>store קטן עם selectors או atoms</td><td>ה-state הגלובלי שנשאר ברוב האפליקציות, עם מינימום boilerplate</td></tr>
<tr><td>Signals (Angular, Preact, Solid, Vue refs)</td><td>ערכים ריאקטיביים ברזולוציה עדינה; רק מי שתלוי מתעדכן</td><td>המודל ברירת המחדל של Angular היום; UI בתדירות גבוהה כמו editors ו-dashboards</td></tr>
</table>
<p>מבט full-stack: הרבה בעיות של "state ב-frontend" הן בעצם בעיות של <strong>הצורה של ה-API</strong>. אם מסך צריך חמש קריאות ו-joins בצד הלקוח, שווה לשקול <strong>BFF</strong> (Backend for Frontend) שצוות ה-frontend מחזיק, שמאחד קריאות, מקצץ שדות ומחזיק את ה-OAuth tokens בשרת, או <strong>GraphQL</strong>, שבו הלקוח מבקש בדיוק את העץ שהוא צריך ו-cache מנורמל שומר על עקביות הישויות (עם העלויות התפעוליות שמוסברות בשיעור על GraphQL). עם Server Components, חלק מה-BFF הזה עובר לתוך השרת של ה-framework עצמו.</p>
<blockquote>💡 מהשטח: תשובה טובה בראיון לשאלה "Redux או Context?" היא שאלה בחזרה: "איזה state? מידע מהשרת הולך ל-query cache, פילטרים ל-URL, טפסים לספריית הטפסים. ולמה שנשאר, הכלי הכי קטן שחוסך prop drilling."</blockquote>`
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
  analogy: {
    en: "An E2E suite is a mystery shopper programme. Each shopper walks the real store from the door to the till, which catches problems no single department would see. But shoppers are expensive and moody: if one waits a random 3 seconds at each shelf, or shares a trolley with another shopper, their reports become noise. So you send few shoppers, on the routes that matter, each with their own trolley and a body camera (the trace).",
    he: "Suite של E2E הוא כמו תוכנית של לקוחות סמויים. כל לקוח עובר בחנות האמיתית מהדלת ועד הקופה, וזה תופס בעיות שאף מחלקה לבד לא הייתה רואה. אבל לקוחות סמויים יקרים ולא יציבים: אם אחד מחכה 3 שניות אקראיות בכל מדף, או חולק עגלה עם לקוח אחר, הדיווחים שלו הופכים לרעש. אז שולחים מעט לקוחות, במסלולים שחשובים, כל אחד עם עגלה משלו ומצלמת גוף (ה-trace)."
  },
  sections: [
    {
      h: { en: "What deserves an E2E test", he: "מה מצדיק בדיקת E2E" },
      body: {
        en: `<p>An E2E test drives a real browser against a deployed system. It catches what nothing else can: broken wiring between frontend, API, auth, config and CDN. It is also 100-1000x slower than a unit test and has many more ways to fail for reasons unrelated to your change. The test strategy lesson covers the pyramid; the practical rule for SDETs:</p>
<ul>
<li><strong>E2E the journeys that make money or make the news</strong>: sign up, log in (including SSO and MFA), search, checkout and payment, password reset, the core "job to be done" of the product. Usually 10-50 tests, not 2,000.</li>
<li><strong>Push everything else down</strong>: validation rules, every error message, permissions matrices and edge cases belong in unit, component or API tests where they run in milliseconds.</li>
<li><strong>Ask of every E2E test</strong>: which bug would this catch that a cheaper test would miss? If the answer is "none", it's a component test running in an expensive costume.</li>
</ul>
<table>
<tr><th>Check</th><th>Best layer</th></tr>
<tr><td>Price rounding rules</td><td>Unit</td></tr>
<tr><td>Form shows an error under an invalid field</td><td>Component test (Playwright CT, Testing Library)</td></tr>
<tr><td>POST /orders rejects an expired coupon</td><td>API test</td></tr>
<tr><td>A new user can sign up, buy, and see the order in "My orders"</td><td>E2E</td></tr>
<tr><td>The page is not broken visually in Safari</td><td>E2E + visual snapshot</td></tr>
</table>`,
        he: `<p>בדיקת E2E מפעילה דפדפן אמיתי מול מערכת שעלתה ל-deploy. היא תופסת מה ששום דבר אחר לא תופס: חיבורים שבורים בין ה-frontend, ה-API, ה-auth, ה-config וה-CDN. היא גם איטית פי 100-1000 מ-unit test, ויש לה הרבה יותר דרכים להיכשל מסיבות שלא קשורות לשינוי שלך. השיעור על test strategy מכסה את הפירמידה; החוק המעשי ל-SDET:</p>
<ul>
<li><strong>E2E ל-journeys שמכניסים כסף או שיגיעו לחדשות</strong>: הרשמה, login (כולל SSO ו-MFA), חיפוש, checkout ותשלום, איפוס סיסמה, ה"משימה" המרכזית של המוצר. בדרך כלל 10-50 בדיקות, לא 2,000.</li>
<li><strong>את כל השאר דוחפים למטה</strong>: חוקי validation, כל הודעת שגיאה, מטריצות הרשאות ומקרי קצה שייכים ל-unit, component או API tests, שרצים במילישניות.</li>
<li><strong>שואלים על כל בדיקת E2E</strong>: איזה באג היא תתפוס שבדיקה זולה יותר תפספס? אם התשובה היא "אף אחד", זה component test בתחפושת יקרה.</li>
</ul>
<table>
<tr><th>מה בודקים</th><th>השכבה הכי טובה</th></tr>
<tr><td>חוקי עיגול של מחיר</td><td>Unit</td></tr>
<tr><td>טופס מציג שגיאה מתחת לשדה לא תקין</td><td>Component test (Playwright CT, Testing Library)</td></tr>
<tr><td>POST /orders דוחה קופון שפג תוקפו</td><td>API test</td></tr>
<tr><td>משתמש חדש יכול להירשם, לקנות ולראות את ההזמנה ב"ההזמנות שלי"</td><td>E2E</td></tr>
<tr><td>הדף לא שבור ויזואלית ב-Safari</td><td>E2E ו-visual snapshot</td></tr>
</table>`
      }
    },
    {
      h: { en: "Playwright's model: contexts, auto-waiting, locators and web-first assertions", he: "המודל של Playwright: contexts, המתנה אוטומטית, locators ו-web-first assertions" },
      body: {
        en: `<p>Playwright drives Chromium, Firefox and WebKit from outside the page (Chromium over CDP, the other two through patched builds), so tests can open several tabs, origins and users at once.</p>
<ul>
<li><strong>Browser → BrowserContext → Page.</strong> A context is a fresh incognito-like profile (its own cookies, storage, cache) that starts in milliseconds. Every test gets a new context by default, which is the foundation of isolation. Two contexts in one test = two users chatting.</li>
<li><strong>Auto-waiting</strong>: before <code>click()</code>, Playwright waits until the element is attached, visible, stable (not animating), enabled and receives events. No sleeps needed.</li>
<li><strong>Web-first assertions</strong> retry until they pass or time out (5 s default): <code>await expect(locator).toHaveText("Paid")</code>. Compare with <code>expect(await locator.textContent()).toBe("Paid")</code>, which reads once and fails if the UI is 50 ms late. That single habit removes a big share of flakiness.</li>
<li><strong>Locators</strong> are lazy queries re-resolved on every action, so a re-rendered element doesn't go stale. Priority order:</li>
</ul>
<pre>page.getByRole("button", { name: "Place order" })   // 1. what users and screen readers see
page.getByLabel("Email")                            // 2. form fields by their label
page.getByText("Order confirmed")                   // 3. visible text
page.getByTestId("cart-count")                      // 4. stable contract: data-testid
page.locator(".btn-primary &gt; span:nth-child(2)")    // last resort: breaks on every CSS refactor

// chain and filter instead of long CSS
page.getByRole("row").filter({ hasText: "ord_42" }).getByRole("button", { name: "Refund" });</pre>
<p>Role-based locators also double as a cheap accessibility check: if you can't find the button by role and name, neither can a screen reader.</p>`,
        he: `<p>Playwright מפעיל את Chromium, Firefox ו-WebKit מבחוץ (Chromium דרך CDP, ואת השניים האחרים דרך builds עם patches), ולכן בדיקות יכולות לפתוח כמה tabs, origins ומשתמשים ביחד.</p>
<ul>
<li><strong>Browser ← BrowserContext ← Page.</strong> Context הוא פרופיל חדש בסגנון incognito (cookies, storage ו-cache משלו) שעולה במילישניות. כל test מקבל context חדש כברירת מחדל, וזה הבסיס לבידוד. שני contexts בבדיקה אחת = שני משתמשים שמדברים ביניהם בצ'אט.</li>
<li><strong>המתנה אוטומטית</strong>: לפני <code>click()</code> ה-Playwright מחכה עד שהאלמנט מחובר, גלוי, יציב (לא באנימציה), פעיל ומקבל events. לא צריך sleeps.</li>
<li><strong>Web-first assertions</strong> מנסים שוב עד שהם עוברים או עד timeout (5 שניות כברירת מחדל): <code>await expect(locator).toHaveText("Paid")</code>. לעומת <code>expect(await locator.textContent()).toBe("Paid")</code>, שקורא פעם אחת ונכשל אם ה-UI מאחר ב-50 ms. ההרגל הזה לבד מעלים חלק גדול מה-flakiness.</li>
<li><strong>Locators</strong> הם queries עצלים שמחושבים מחדש בכל פעולה, כך שאלמנט שהתרנדר מחדש לא "מתיישן". סדר העדיפות:</li>
</ul>
<pre>page.getByRole("button", { name: "Place order" })   // 1. what users and screen readers see
page.getByLabel("Email")                            // 2. form fields by their label
page.getByText("Order confirmed")                   // 3. visible text
page.getByTestId("cart-count")                      // 4. stable contract: data-testid
page.locator(".btn-primary &gt; span:nth-child(2)")    // last resort: breaks on every CSS refactor

// chain and filter instead of long CSS
page.getByRole("row").filter({ hasText: "ord_42" }).getByRole("button", { name: "Refund" });</pre>
<p>Locators לפי role הם גם בדיקת נגישות זולה: אם אתה לא מוצא את הכפתור לפי role ו-name, גם קורא מסך לא ימצא.</p>`
      }
    },
    {
      h: { en: "Fixtures, login once, API setup, network mocks and the clock", he: "הכנות לבדיקה: fixtures, login אחד, setup דרך API, mocks ושעון" },
      body: {
        en: `<p>The fastest, most stable E2E test does as little as possible through the UI except the thing it's testing.</p>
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
  await page.clock.install({ time: new Date("2026-03-01T09:00:00Z") });                  // fixed "now"
  await page.goto("/orders/" + order.id);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Cancelled")).toBeVisible();
});</pre>
<ul>
<li><strong>storageState</strong>: one login per run (or per role: admin, viewer) instead of one per test. Keep the file out of git.</li>
<li><strong>The <code>request</code> fixture</strong> gives you an API client sharing the base URL; use it for setup, teardown and pure API tests in the same runner and report.</li>
<li><strong><code>page.route</code></strong> intercepts requests: fulfil with fixtures, inject 500s and timeouts to test error UI, or replay recorded traffic with <code>routeFromHAR</code>. Mock third parties, not your own backend; mocking your own API turns an E2E test into a slow component test.</li>
<li><strong><code>page.clock</code></strong> controls Date and timers in the page: test "session expires after 30 min" in 1 second.</li>
</ul>`,
        he: `<p>בדיקת E2E הכי מהירה ויציבה עושה דרך ה-UI כמה שפחות, חוץ מהדבר שהיא בודקת.</p>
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
  await page.clock.install({ time: new Date("2026-03-01T09:00:00Z") });                  // fixed "now"
  await page.goto("/orders/" + order.id);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Cancelled")).toBeVisible();
});</pre>
<ul>
<li><strong>storageState</strong>: login אחד לכל ריצה (או לכל role: admin, viewer) במקום אחד לכל test. את הקובץ לא שומרים ב-git.</li>
<li><strong>ה-fixture שנקרא <code>request</code></strong> נותן לך API client שחולק את ה-base URL; משתמשים בו ל-setup, ל-teardown ולבדיקות API טהורות באותו runner ובאותו report.</li>
<li><strong><code>page.route</code></strong> מיירט בקשות: עונים עם fixtures, מזריקים 500 ו-timeouts כדי לבדוק את ה-UI של שגיאות, או מנגנים תעבורה מוקלטת עם <code>routeFromHAR</code>. עושים mock לצדדים שלישיים, לא ל-backend שלך; mock ל-API שלך הופך בדיקת E2E ל-component test איטי.</li>
<li><strong><code>page.clock</code></strong> שולט ב-Date ובטיימרים בדף: בודקים "ה-session פג אחרי 30 דקות" בשנייה אחת.</li>
</ul>`
      }
    },
    {
      h: { en: "Page Objects, their limits, and visual regression", he: "ה-Page Objects והמגבלות שלהם, ובדיקות ויזואליות" },
      body: {
        en: `<p>The <strong>Page Object Model</strong> puts a page's locators and actions in one class so a UI change is fixed in one place:</p>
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
<p>Where it goes wrong:</p>
<ul>
<li><strong>God objects</strong>: one 2,000-line <code>AppPage</code>. Split by component (Header, CartDrawer, DatePicker) and compose; modern UIs are components, not pages.</li>
<li><strong>Assertions hidden inside page objects</strong>: tests stop saying what they check. Keep actions in the object and expectations in the test.</li>
<li><strong>Deep inheritance</strong> (<code>BasePage → AuthedPage → AdminPage</code>). Prefer composition and Playwright fixtures that hand tests ready-made page objects.</li>
<li><strong>Wrapping every Playwright call</strong> ("clickElement(selector)") throws away auto-waiting and good error messages.</li>
</ul>
<p><strong>Visual regression</strong> compares a screenshot with an approved baseline:</p>
<pre>await expect(page).toHaveScreenshot("checkout.png", {
  maxDiffPixelRatio: 0.01,
  mask: [page.getByTestId("order-date"), page.locator(".ad-slot")],   // dynamic areas
  animations: "disabled",
});</pre>
<p>Screenshots depend on OS, fonts and GPU, so generate and compare baselines in the same container image (the official Playwright Docker image pinned to your version), mask dates and ads, and update baselines only in a reviewed PR (<code>--update-snapshots</code>). Use it for design-system components and a handful of key pages, not every screen.</p>`,
        he: `<p>ה-<strong>Page Object Model</strong> שם את ה-locators והפעולות של דף במחלקה אחת, כך ששינוי ב-UI מתוקן במקום אחד:</p>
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
<p>איפה זה משתבש:</p>
<ul>
<li><strong>God objects</strong>: מחלקת <code>AppPage</code> אחת של 2,000 שורות. מפצלים לפי קומפוננטה (Header, CartDrawer, DatePicker) ומרכיבים; ממשקים מודרניים בנויים מקומפוננטות, לא מדפים.</li>
<li><strong>Assertions שמוחבאים בתוך page objects</strong>: הבדיקות מפסיקות להגיד מה הן בודקות. פעולות נשארות באובייקט, וציפיות בבדיקה.</li>
<li><strong>ירושה עמוקה</strong> (<code>BasePage → AuthedPage → AdminPage</code>). עדיף הרכבה ו-fixtures של Playwright שמגישים לבדיקות page objects מוכנים.</li>
<li><strong>לעטוף כל קריאה של Playwright</strong> ("clickElement(selector)") זורק לפח את ההמתנה האוטומטית ואת הודעות השגיאה הטובות.</li>
</ul>
<p><strong>Visual regression</strong> משווה צילום מסך ל-baseline מאושר:</p>
<pre>await expect(page).toHaveScreenshot("checkout.png", {
  maxDiffPixelRatio: 0.01,
  mask: [page.getByTestId("order-date"), page.locator(".ad-slot")],   // dynamic areas
  animations: "disabled",
});</pre>
<p>צילומי מסך תלויים במערכת ההפעלה, בפונטים וב-GPU, ולכן מייצרים ומשווים baselines באותו container image (ה-image הרשמי של Playwright ל-Docker, נעול לגרסה שלך), מסתירים תאריכים ופרסומות, ומעדכנים baselines רק ב-PR שעבר review (<code>--update-snapshots</code>). משתמשים בזה לקומפוננטות של ה-design system ולכמה דפים מרכזיים, לא לכל מסך.</p>`
      }
    },
    {
      h: { en: "Running at scale: sharding, retries, traces and reports", he: "הרצה בגדול: sharding, retries, traces ו-reports" },
      body: {
        en: `<pre>// playwright.config.ts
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
<pre># CI: 4 machines, each runs a quarter, then merge into one report
npx playwright test --shard=1/4      # ...2/4, 3/4, 4/4 on other runners
npx playwright merge-reports --reporter html ./all-blob-reports</pre>
<ul>
<li><strong>Trace viewer</strong> (<code>npx playwright show-trace trace.zip</code>, or trace.playwright.dev): a timeline with DOM snapshots before and after every action, network calls, console logs and the source line. It turns "works on my machine" into a 2-minute diagnosis.</li>
<li><strong>Retries are a detector, not a fix</strong>: Playwright marks a test that failed then passed as <em>flaky</em>. Count those per test per week, quarantine the worst with an owner and a deadline (see the fast CI lesson), and fix the root cause.</li>
<li><strong>Run where it matters</strong>: smoke subset (5 min) on every PR against the preview environment, full suite on merge to main and before release, a handful of synthetic checks against production every few minutes.</li>
</ul>
<blockquote>💡 Real world: a 40-minute serial E2E suite typically drops to about 8 minutes with 4 shards and fullyParallel, but only if tests don't share data. Shared "test user 1" is the first thing that breaks when you parallelise, which is why data isolation comes before sharding.</blockquote>`,
        he: `<pre>// playwright.config.ts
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
<pre># CI: 4 machines, each runs a quarter, then merge into one report
npx playwright test --shard=1/4      # ...2/4, 3/4, 4/4 on other runners
npx playwright merge-reports --reporter html ./all-blob-reports</pre>
<ul>
<li><strong>Trace viewer</strong> (<code>npx playwright show-trace trace.zip</code>, או trace.playwright.dev): ציר זמן עם snapshots של ה-DOM לפני ואחרי כל פעולה, קריאות רשת, לוגים של ה-console ושורת הקוד. זה הופך "אצלי זה עובד" לאבחון של 2 דקות.</li>
<li><strong>Retries הם גלאי, לא תיקון</strong>: ה-Playwright מסמן בדיקה שנכשלה ואחר כך עברה כ-<em>flaky</em>. סופרים כאלה לכל בדיקה לכל שבוע, מכניסים את הגרועות להסגר עם בעלים ותאריך יעד (ראה את השיעור על CI מהיר), ומתקנים את שורש הבעיה.</li>
<li><strong>מריצים איפה שזה חשוב</strong>: תת-קבוצת smoke (5 דקות) בכל PR מול סביבת ה-preview, ה-suite המלא ב-merge ל-main ולפני release, וכמה בדיקות synthetic מול production כל כמה דקות.</li>
</ul>
<blockquote>💡 מהשטח: suite של E2E שרץ ברצף 40 דקות יורד בדרך כלל לבערך 8 דקות עם 4 shards ו-fullyParallel, אבל רק אם הבדיקות לא חולקות מידע. "משתמש בדיקה 1" המשותף הוא הדבר הראשון שנשבר כשמקבילים, ולכן בידוד מידע בא לפני sharding.</blockquote>`
      }
    },
    {
      h: { en: "Playwright vs Cypress vs Selenium, and the rules of flake-free tests", he: "Playwright מול Cypress מול Selenium, והחוקים של בדיקות בלי flakiness" },
      body: {
        en: `<table>
<tr><th></th><th>Playwright</th><th>Cypress</th><th>Selenium (WebDriver)</th></tr>
<tr><td>Architecture</td><td>Out-of-process, CDP / patched engines</td><td>Runs inside the browser next to your app</td><td>W3C WebDriver HTTP protocol via browser drivers; adopting WebDriver BiDi</td></tr>
<tr><td>Browsers</td><td>Chromium, Firefox, WebKit</td><td>Chromium family, Firefox, WebKit (experimental)</td><td>All, including real Safari and old versions, via Grid and cloud vendors</td></tr>
<tr><td>Languages</td><td>TS/JS, Python, Java, .NET</td><td>JS/TS</td><td>Java, Python, C#, JS, Ruby, Kotlin</td></tr>
<tr><td>Multi-tab, multi-origin, multi-user</td><td>Native</td><td>Limited (cy.origin for cross-origin, no multi-tab)</td><td>Yes</td></tr>
<tr><td>Parallelism</td><td>Built-in workers + sharding, free</td><td>Via its paid cloud or third-party tools</td><td>Grid</td></tr>
<tr><td>Strength</td><td>Speed, isolation, traces</td><td>Developer experience, time-travel UI</td><td>Ecosystem, language reach, real device clouds</td></tr>
</table>
<p><strong>WebDriver BiDi</strong> is the W3C's new bidirectional protocol (events, network interception, console logs) meant to give WebDriver-based tools the powers CDP gave Puppeteer and Playwright, across browsers. Selenium 4 and Puppeteer (for Firefox) already use it.</p>
<p><strong>Rules that keep any suite deterministic:</strong></p>
<ol>
<li>No fixed sleeps (<code>waitForTimeout(3000)</code>). Wait for a condition: a web-first assertion or <code>waitForResponse</code>.</li>
<li>Every test creates its own data with unique ids and never depends on order or on another test.</li>
<li>Control time, randomness, locale and timezone (<code>page.clock</code>, seeded data, <code>locale</code> and <code>timezoneId</code> in config).</li>
<li>Mock only what you don't own; for what you own, test against a real deployment.</li>
<li>Disable animations and wait for fonts in visual tests.</li>
<li>Fail with evidence: trace, screenshot, the console log, and the request id from the backend so you can jump to its logs.</li>
</ol>`,
        he: `<table>
<tr><th></th><th>Playwright</th><th>Cypress</th><th>Selenium (WebDriver)</th></tr>
<tr><td>ארכיטקטורה</td><td>מחוץ לתהליך, CDP או מנועים עם patches</td><td>רץ בתוך הדפדפן ליד האפליקציה</td><td>פרוטוקול HTTP של W3C WebDriver דרך drivers; מאמץ WebDriver BiDi</td></tr>
<tr><td>דפדפנים</td><td>Chromium, Firefox, WebKit</td><td>משפחת Chromium, Firefox, WebKit (ניסיוני)</td><td>כולם, כולל Safari אמיתי וגרסאות ישנות, דרך Grid וספקי ענן</td></tr>
<tr><td>שפות</td><td>TS/JS, Python, Java, .NET</td><td>JS/TS</td><td>Java, Python, C#, JS, Ruby, Kotlin</td></tr>
<tr><td>כמה tabs, origins ומשתמשים</td><td>מובנה</td><td>מוגבל (cy.origin ל-cross-origin, בלי כמה tabs)</td><td>כן</td></tr>
<tr><td>מקביליות</td><td>workers ו-sharding מובנים, בחינם</td><td>דרך הענן בתשלום שלהם או כלים חיצוניים</td><td>Grid</td></tr>
<tr><td>היתרון</td><td>מהירות, בידוד, traces</td><td>חוויית מפתח, UI עם time travel</td><td>אקוסיסטם, מגוון שפות, ענני מכשירים אמיתיים</td></tr>
</table>
<p><strong>WebDriver BiDi</strong> הוא הפרוטוקול הדו-כיווני החדש של ה-W3C (events, יירוט רשת, לוגים של console), שנועד לתת לכלים שמבוססים על WebDriver את היכולות ש-CDP נתן ל-Puppeteer ול-Playwright, בכל הדפדפנים. Selenium 4 ו-Puppeteer (ב-Firefox) כבר משתמשים בו.</p>
<p><strong>החוקים שמשאירים כל suite דטרמיניסטי:</strong></p>
<ol>
<li>אין sleeps קבועים (<code>waitForTimeout(3000)</code>). מחכים לתנאי: web-first assertion או <code>waitForResponse</code>.</li>
<li>כל בדיקה יוצרת את המידע שלה עם מזהים ייחודיים, ואף פעם לא תלויה בסדר או בבדיקה אחרת.</li>
<li>שולטים בזמן, באקראיות, ב-locale וב-timezone (<code>page.clock</code>, מידע עם seed, ו-<code>locale</code> ו-<code>timezoneId</code> ב-config).</li>
<li>עושים mock רק למה שלא שלך; את מה ששלך בודקים מול deploy אמיתי.</li>
<li>מכבים אנימציות ומחכים לפונטים בבדיקות ויזואליות.</li>
<li>נכשלים עם ראיות: trace, צילום מסך, הלוג של ה-console וה-request id מה-backend, כדי לקפוץ ישר ללוגים שלו.</li>
</ol>`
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
  analogy: {
    en: "Testing in a shared staging environment is like a shared office kitchen: someone always took the last milk (your test user), left a pan on the stove (a half-finished migration) or moved the cups (config drift), and you can't tell whether your recipe failed or the kitchen did. Ephemeral environments give each cook a clean, identical kitchen that is thrown away after dinner. Test data factories are the meal kits; service virtualisation is a cardboard oven for the one appliance you're not allowed to touch.",
    he: "לבדוק ב-staging משותף זה כמו מטבחון משותף במשרד: תמיד מישהו לקח את החלב האחרון (משתמש הבדיקה שלך), השאיר מחבת על הכיריים (migration שנעצר באמצע) או הזיז את הכוסות (config drift), ואתה לא יודע אם המתכון שלך נכשל או המטבח. סביבות זמניות נותנות לכל טבח מטבח נקי וזהה שנזרק אחרי הארוחה. Factories של מידע לבדיקות הן ערכות הבישול; ו-service virtualization הוא תנור מקרטון למכשיר האחד שאסור לך לגעת בו."
  },
  sections: [
    {
      h: { en: "Three places to test: shared staging, ephemeral environments, production", he: "שלושה מקומות לבדוק: staging משותף, סביבות זמניות, production" },
      body: {
        en: `<table>
<tr><th></th><th>Shared staging</th><th>Ephemeral per-PR environment</th><th>Testing in production</th></tr>
<tr><td>What</td><td>One long-lived copy of the system that all teams deploy to</td><td>A namespace or stack created for a PR, destroyed on merge</td><td>Controlled checks against real traffic and infra</td></tr>
<tr><td>Good for</td><td>Integration with slow-to-provision dependencies, manual exploratory testing, release rehearsal</td><td>E2E and API tests of one change in isolation, product review on a URL</td><td>What only prod has: real scale, real data shapes, real CDN and third parties</td></tr>
<tr><td>Failure mode</td><td>"Staging is broken" by someone else's deploy; data drifts; queue of teams waiting</td><td>Cost, start-up time (minutes), and dependencies that can't be cloned (shared DBs, SaaS)</td><td>Real users affected if guardrails are missing</td></tr>
<tr><td>Techniques</td><td>Deploy windows, nightly reset, ownership</td><td>Helm or Argo CD ApplicationSet per PR, seeded data, TTL cleanup, shared heavy services</td><td>Feature flags, canaries, synthetic monitoring, flagged test accounts, dark launches</td></tr>
</table>
<p>Most mature teams use all three: <strong>ephemeral</strong> for every PR, a thin <strong>staging</strong> for things that can't be ephemeral (payment provider sandboxes with fixed callback URLs, partner integrations), and <strong>production</strong> checks behind flags. The preview environment design itself (namespaces, DNS, cost) is in the preview environments system design case; here we care about what makes tests in them trustworthy.</p>
<blockquote>💡 Real world: a hybrid trick that scales: one shared baseline environment, and each PR deploys only its changed services, with request routing by header (<code>x-preview: pr-1234</code>) through the mesh or gateway. You test your change against everything else without cloning 80 services per PR. It needs trace-context propagation so the header follows async calls.</blockquote>`,
        he: `<table>
<tr><th></th><th>Staging משותף</th><th>סביבה זמנית לכל PR</th><th>בדיקות ב-production</th></tr>
<tr><td>מה זה</td><td>עותק אחד ארוך-חיים של המערכת שכל הצוותים עושים אליו deploy</td><td>namespace או stack שנוצר ל-PR ונמחק ב-merge</td><td>בדיקות מבוקרות מול traffic ותשתית אמיתיים</td></tr>
<tr><td>טוב ל-</td><td>אינטגרציה עם תלויות שלוקח זמן להקים, בדיקות ידניות חוקרות, חזרה גנרלית ל-release</td><td>בדיקות E2E ו-API של שינוי אחד בבידוד, review של המוצר על URL</td><td>מה שיש רק ב-prod: scale אמיתי, צורות מידע אמיתיות, CDN וצדדים שלישיים אמיתיים</td></tr>
<tr><td>איך זה נכשל</td><td>"Staging שבור" בגלל deploy של מישהו אחר; המידע זז; תור של צוותים שמחכים</td><td>עלות, זמן עלייה (דקות), ותלויות שאי אפשר לשכפל (DB-ים משותפים, SaaS)</td><td>משתמשים אמיתיים נפגעים אם אין מעקות בטיחות</td></tr>
<tr><td>טכניקות</td><td>חלונות deploy, איפוס לילי, בעלות</td><td>Helm או ApplicationSet של Argo CD לכל PR, מידע seeded, ניקוי לפי TTL, שירותים כבדים משותפים</td><td>Feature flags, canaries, synthetic monitoring, חשבונות בדיקה מסומנים, dark launches</td></tr>
</table>
<p>רוב הצוותים הבוגרים משתמשים בשלושתם: סביבה <strong>זמנית</strong> לכל PR, <strong>staging</strong> רזה לדברים שאי אפשר להפוך לזמניים (sandboxes של ספקי תשלום עם כתובות callback קבועות, אינטגרציות עם שותפים), ובדיקות ב-<strong>production</strong> מאחורי flags. התכנון של סביבות ה-preview עצמן (namespaces, DNS, עלות) נמצא בתרגיל ה-system design על preview environments; כאן מעניין אותנו מה הופך בדיקות בתוכן לאמינות.</p>
<blockquote>💡 מהשטח: טריק היברידי שעובד בגדול: סביבת baseline משותפת אחת, וכל PR עושה deploy רק לשירותים שהשתנו, עם ניתוב בקשות לפי header (<code>x-preview: pr-1234</code>) דרך ה-mesh או ה-gateway. אתה בודק את השינוי שלך מול כל השאר בלי לשכפל 80 שירותים לכל PR. זה דורש העברה של trace context, כדי שה-header ימשיך גם בקריאות אסינכרוניות.</blockquote>`
      }
    },
    {
      h: { en: "Environment parity: what must be identical and what may differ", he: "דמיון בין סביבות (parity): מה חייב להיות זהה ומה מותר שיהיה שונה" },
      body: {
        en: `<p>A test environment is only useful to the degree it behaves like production. The twelve-factor rule of dev/prod parity, made concrete:</p>
<ul>
<li><strong>Must be identical</strong>: the container images (same digest, promoted, never rebuilt per environment), the IaC modules and Helm charts, database engine and major version, the message broker type, the ingress and auth stack, the feature flag system.</li>
<li><strong>May differ, explicitly</strong>: sizes and replica counts, secrets and endpoints (via config, not code), data volume, third-party endpoints pointing to sandboxes or virtual services.</li>
<li><strong>Must never be "the same thing but lighter"</strong>: SQLite in test and PostgreSQL in prod, an in-memory queue instead of Kafka, auth disabled in staging. Each one hides a class of bugs (locking, ordering, permission checks) until production.</li>
</ul>
<p>Drift creeps in through hand-edited staging, a flag turned on only in one place, or a migration applied out of order. Detect it: diff the rendered manifests per environment (<code>helm template</code> or Argo CD's diff), compare flag states, and record which image digest runs where.</p>
<blockquote>⚠️ Production tip: data volume is the parity gap that bites hardest. A query that takes 3 ms on 1,000 staging rows takes 9 s on 40 million production rows because the plan changes. Keep at least one performance environment with production-like volume (synthetic or masked), and run EXPLAIN-based checks on migrations.</blockquote>`,
        he: `<p>סביבת בדיקות שימושית רק במידה שבה היא מתנהגת כמו production. חוק ה-dev/prod parity של twelve-factor, בצורה מוחשית:</p>
<ul>
<li><strong>חייב להיות זהה</strong>: ה-container images (אותו digest, שמקדמים הלאה ואף פעם לא בונים מחדש לכל סביבה), מודולי ה-IaC וה-Helm charts, מנוע ה-database והגרסה הראשית שלו, סוג ה-message broker, ה-ingress וה-stack של ה-auth, ומערכת ה-feature flags.</li>
<li><strong>מותר שיהיה שונה, במפורש</strong>: גדלים ומספר replicas, סודות ו-endpoints (דרך config, לא קוד), נפח מידע, ו-endpoints של צד שלישי שמצביעים ל-sandboxes או לשירותים וירטואליים.</li>
<li><strong>אסור שיהיה "אותו דבר רק קליל"</strong>: SQLite בבדיקות ו-PostgreSQL ב-prod, תור בזיכרון במקום Kafka, auth מכובה ב-staging. כל אחד מסתיר סוג שלם של באגים (נעילות, סדר, בדיקות הרשאה) עד ה-production.</li>
</ul>
<p>Drift נכנס דרך שינויים ידניים ב-staging, flag שהודלק רק במקום אחד, או migration שהורץ לא בסדר. מזהים אותו: עושים diff ל-manifests המרונדרים לכל סביבה (<code>helm template</code> או ה-diff של Argo CD), משווים מצבי flags, ורושמים איזה image digest רץ איפה.</p>
<blockquote>⚠️ טיפ מה-production: נפח המידע הוא הפער שנושך הכי חזק. query שלוקח 3 ms על 1,000 שורות ב-staging לוקח 9 שניות על 40 מיליון שורות ב-production, כי תוכנית הביצוע משתנה. מחזיקים לפחות סביבת ביצועים אחת עם נפח שדומה ל-production (סינתטי או ממוסך), ומריצים בדיקות שמבוססות על EXPLAIN על migrations.</blockquote>`
      }
    },
    {
      h: { en: "Test data strategies: factories, seeds, synthetic data and masked snapshots", he: "אסטרטגיות למידע לבדיקות: factories, seeds, מידע סינתטי ו-snapshots ממוסכים" },
      body: {
        en: `<table>
<tr><th>Strategy</th><th>How</th><th>Use for</th><th>Watch out</th></tr>
<tr><td>Factories / builders</td><td>Code creates exactly the objects a test needs with sensible defaults (factory_boy, Factory Bot, fishery, test data builders)</td><td>Unit, integration, API and E2E setup</td><td>Factories that create 40 related rows "just in case" slow everything down</td></tr>
<tr><td>Seeded fixtures</td><td>A versioned script loads a small known baseline (plans, countries, one admin) into every new environment</td><td>Reference data every test can read but never modify</td><td>Tests that mutate seed data poison each other</td></tr>
<tr><td>Synthetic data</td><td>Generated at volume with realistic distributions (Faker, custom generators, or SDV-style models)</td><td>Performance tests, demos, ML feature tests</td><td>Too-uniform data hides skew: real users have 1 order or 10,000, not 12 each</td></tr>
<tr><td>Masked production snapshot</td><td>Copy prod, then irreversibly replace personal fields, keeping formats and relationships</td><td>Reproducing data-shape bugs, migration rehearsal</td><td>Privacy law, re-identification, snapshot size and freshness</td></tr>
</table>
<pre># factory: defaults plus only what the test cares about (Python, factory_boy)
class OrderFactory(factory.alchemy.SQLAlchemyModelFactory):
    class Meta: model = Order
    id       = factory.Sequence(lambda n: f"ord_test_{n}")
    customer = factory.SubFactory(CustomerFactory)
    status   = "open"
    total    = Decimal("49.90")

order = OrderFactory(status="shipped")   # the test says what matters</pre>
<p><strong>Privacy</strong>: under GDPR, pseudonymised data (names swapped, ids hashed with a key you hold) is <em>still personal data</em>; only truly anonymised data falls outside it. Copying raw production into a staging database that 200 engineers and a CI vendor can read is a breach waiting to happen. Rules: mask in a controlled pipeline before the data leaves production's account; use deterministic masking (same input → same fake value) so foreign keys and joins still work; drop free-text fields (notes, support messages) instead of trying to scrub them; keep an audit trail; and prefer synthetic data whenever it's good enough.</p>`,
        he: `<table>
<tr><th>אסטרטגיה</th><th>איך</th><th>שימוש</th><th>לשים לב</th></tr>
<tr><td>Factories / builders</td><td>קוד יוצר בדיוק את האובייקטים שבדיקה צריכה, עם ברירות מחדל הגיוניות (factory_boy, Factory Bot, fishery, test data builders)</td><td>Setup של unit, integration, API ו-E2E</td><td>Factories שיוצרים 40 שורות קשורות "ליתר ביטחון" מאטים את הכל</td></tr>
<tr><td>Seeded fixtures</td><td>סקריפט עם גרסה טוען baseline קטן וידוע (תוכניות, מדינות, admin אחד) לכל סביבה חדשה</td><td>מידע ייחוס שכל בדיקה יכולה לקרוא אבל אף פעם לא לשנות</td><td>בדיקות שמשנות את ה-seed מרעילות זו את זו</td></tr>
<tr><td>מידע סינתטי</td><td>מיוצר בנפח גדול עם התפלגויות מציאותיות (Faker, generators ייעודיים, או מודלים בסגנון SDV)</td><td>בדיקות ביצועים, דמואים, בדיקות של features ל-ML</td><td>מידע אחיד מדי מסתיר skew: למשתמשים אמיתיים יש הזמנה אחת או 10,000, לא 12 לכל אחד</td></tr>
<tr><td>Snapshot ממוסך מ-production</td><td>מעתיקים את prod ואז מחליפים בצורה בלתי הפיכה שדות אישיים, תוך שמירה על פורמטים וקשרים</td><td>שחזור באגים שתלויים בצורת המידע, חזרה גנרלית ל-migration</td><td>חוקי פרטיות, זיהוי מחדש, גודל ה-snapshot ועד כמה הוא עדכני</td></tr>
</table>
<pre># factory: defaults plus only what the test cares about (Python, factory_boy)
class OrderFactory(factory.alchemy.SQLAlchemyModelFactory):
    class Meta: model = Order
    id       = factory.Sequence(lambda n: f"ord_test_{n}")
    customer = factory.SubFactory(CustomerFactory)
    status   = "open"
    total    = Decimal("49.90")

order = OrderFactory(status="shipped")   # the test says what matters</pre>
<p><strong>פרטיות</strong>: לפי GDPR, מידע עם pseudonymisation (שמות שהוחלפו, מזהים שעברו hash עם מפתח שנמצא אצלך) הוא <em>עדיין מידע אישי</em>; רק מידע שעבר anonymisation אמיתית יוצא מההגדרה. להעתיק production גולמי ל-database של staging ש-200 מהנדסים וספק CI יכולים לקרוא, זו דליפה שמחכה לקרות. החוקים: ממסכים ב-pipeline מבוקר לפני שהמידע יוצא מה-account של production; משתמשים במיסוך דטרמיניסטי (אותו קלט נותן אותו ערך מזויף) כדי ש-foreign keys ו-joins ימשיכו לעבוד; מוחקים שדות טקסט חופשי (הערות, הודעות תמיכה) במקום לנסות לנקות אותם; שומרים audit trail; ומעדיפים מידע סינתטי בכל פעם שהוא מספיק טוב.</p>`
      }
    },
    {
      h: { en: "Data isolation per test, and controlling time and randomness", he: "בידוד מידע לכל test, ושליטה בזמן ובאקראיות" },
      body: {
        en: `<p>Parallel tests that share rows fail at random. Pick an isolation technique per layer:</p>
<ul>
<li><strong>Transaction rollback</strong>: each test runs inside a transaction that is rolled back at the end (Django <code>TestCase</code>, Rails transactional tests, Spring <code>@Transactional</code> tests). Fastest. Breaks when the code under test commits on its own, uses a second connection, or when the assertion happens through another process (an HTTP call to the app, a background worker).</li>
<li><strong>Truncate / reset</strong> between tests or test files: <code>TRUNCATE ... RESTART IDENTITY CASCADE</code>. Simple, but forces serial execution per database.</li>
<li><strong>Database per worker</strong>: clone a migrated template in about a second in PostgreSQL (<code>CREATE DATABASE test_w3 TEMPLATE app_template</code>), or one Testcontainers instance per worker.</li>
<li><strong>Unique tenant / namespace per test</strong>: the only practical option for E2E against a shared deployment. Every test creates <code>tenant-e2e-7f3c</code>, its users and orders, and asserts only inside that tenant. A nightly job deletes tenants older than 24 h.</li>
</ul>
<p><strong>Determinism beyond data</strong>:</p>
<ul>
<li><strong>Time</strong>: inject a clock (<code>Clock</code> in Java, a <code>now()</code> dependency, <code>freezegun</code>/<code>time-machine</code> in Python, fake timers in Jest, <code>page.clock</code> in Playwright). For black-box processes, <code>libfaketime</code>. Run CI in <code>TZ=UTC</code> plus one test suite in a DST-switching zone like Asia/Jerusalem or America/New_York, because daylight-saving bugs appear twice a year.</li>
<li><strong>Randomness</strong>: seed generators and print the seed on failure so the run can be replayed.</li>
<li><strong>Ordering</strong>: never assert on the order of rows without ORDER BY; randomise test order (pytest-randomly, JUnit's random method order) to expose hidden dependencies.</li>
</ul>`,
        he: `<p>בדיקות מקבילות שחולקות שורות נכשלות באקראי. בוחרים טכניקת בידוד לכל שכבה:</p>
<ul>
<li><strong>Rollback של transaction</strong>: כל בדיקה רצה בתוך transaction שעושים לו rollback בסוף (<code>TestCase</code> של Django, transactional tests של Rails, בדיקות עם <code>@Transactional</code> ב-Spring). הכי מהיר. נשבר כשהקוד הנבדק עושה commit בעצמו, משתמש ב-connection שני, או כשהבדיקה מתבצעת דרך תהליך אחר (קריאת HTTP לאפליקציה, worker ברקע).</li>
<li><strong>Truncate או reset</strong> בין בדיקות או קבצי בדיקה: <code>TRUNCATE ... RESTART IDENTITY CASCADE</code>. פשוט, אבל מכריח הרצה סדרתית לכל database.</li>
<li><strong>Database לכל worker</strong>: ב-PostgreSQL משכפלים template שכבר עבר migrations בערך בשנייה (<code>CREATE DATABASE test_w3 TEMPLATE app_template</code>), או instance אחד של Testcontainers לכל worker.</li>
<li><strong>Tenant או namespace ייחודי לכל test</strong>: האפשרות המעשית היחידה ל-E2E מול deploy משותף. כל בדיקה יוצרת <code>tenant-e2e-7f3c</code>, את המשתמשים וההזמנות שלו, ובודקת רק בתוך ה-tenant הזה. job לילי מוחק tenants שגילם מעל 24 שעות.</li>
</ul>
<p><strong>דטרמיניזם מעבר למידע</strong>:</p>
<ul>
<li><strong>זמן</strong>: מזריקים שעון (<code>Clock</code> ב-Java, תלות של <code>now()</code>, <code>freezegun</code> או <code>time-machine</code> ב-Python, fake timers ב-Jest, <code>page.clock</code> ב-Playwright). לתהליכים שהם קופסה שחורה, <code>libfaketime</code>. מריצים את ה-CI ב-<code>TZ=UTC</code>, ועוד suite אחד באזור זמן עם שעון קיץ כמו Asia/Jerusalem או America/New_York, כי באגים של שעון קיץ מופיעים פעמיים בשנה.</li>
<li><strong>אקראיות</strong>: נותנים seed ל-generators ומדפיסים אותו בכישלון, כדי שאפשר יהיה לשחזר את הריצה.</li>
<li><strong>סדר</strong>: אף פעם לא בודקים סדר של שורות בלי ORDER BY; מערבבים את סדר הבדיקות (pytest-randomly, סדר אקראי של methods ב-JUnit) כדי לחשוף תלויות נסתרות.</li>
</ul>`
      }
    },
    {
      h: { en: "Service virtualisation and contracts in the release gate", he: "וירטואליזציה של שירותים ו-contracts בשער ה-release" },
      body: {
        en: `<p>You can't put Stripe, a bank, an SMS provider or another company's API in your ephemeral environment, and their sandboxes rate-limit you, go down, and can't produce the error you need to test. <strong>Service virtualisation</strong> runs a programmable fake at the network level, so the app under test calls it exactly like the real thing.</p>
<pre># WireMock: run it, then teach it a stub over its admin API
docker run -d -p 8080:8080 wiremock/wiremock

curl -X POST http://localhost:8080/__admin/mappings -d '{
  "request":  { "method": "POST", "urlPath": "/v1/charges",
                "bodyPatterns": [ { "matchesJsonPath": "$[?(@.amount &gt; 100000)]" } ] },
  "response": { "status": 402, "fixedDelayMilliseconds": 1200,
                "jsonBody": { "error": { "code": "card_declined" } } }
}'</pre>
<ul>
<li><strong>Tools</strong>: WireMock (JVM or Docker, stateful scenarios, fault injection, record-and-playback), Prism (generates a mock from an OpenAPI spec), MockServer, Mockoon, Hoverfly; or the vendor's own test mode (Stripe test keys and test cards like 4242 4242 4242 4242).</li>
<li><strong>Test the unhappy paths that sandboxes can't give you</strong>: 429 with Retry-After, 2-second latency, a timeout after the provider actually charged, malformed JSON, a webhook arriving twice or before the API response.</li>
<li><strong>The risk</strong>: a fake that drifts from reality makes tests pass and production fail. Keep stubs honest by generating them from the provider's OpenAPI spec, re-recording periodically, and running a small daily suite against the real sandbox.</li>
</ul>
<p>Between <em>your own</em> services, don't virtualise by hand: use <strong>consumer-driven contracts</strong> (Pact, covered in the integration testing lesson) and make them a deploy gate:</p>
<pre>pact-broker can-i-deploy --pacticipant checkout-web --version $GIT_SHA --to-environment production
# deploy...
pact-broker record-deployment --pacticipant checkout-web --version $GIT_SHA --environment production</pre>
<p><code>can-i-deploy</code> answers "is this exact version compatible with what's currently deployed in production?" from the verification results in the broker, which is what lets teams release independently without a shared staging integration phase.</p>`,
        he: `<p>אי אפשר להכניס את Stripe, בנק, ספק SMS או API של חברה אחרת לסביבה הזמנית שלך, וה-sandboxes שלהם מגבילים אותך ב-rate limit, נופלים, ולא יכולים לייצר את השגיאה שאתה צריך לבדוק. <strong>Service virtualization</strong> מריץ זיוף שאפשר לתכנת ברמת הרשת, כך שהאפליקציה הנבדקת קוראת לו בדיוק כמו לדבר האמיתי.</p>
<pre># WireMock: run it, then teach it a stub over its admin API
docker run -d -p 8080:8080 wiremock/wiremock

curl -X POST http://localhost:8080/__admin/mappings -d '{
  "request":  { "method": "POST", "urlPath": "/v1/charges",
                "bodyPatterns": [ { "matchesJsonPath": "$[?(@.amount &gt; 100000)]" } ] },
  "response": { "status": 402, "fixedDelayMilliseconds": 1200,
                "jsonBody": { "error": { "code": "card_declined" } } }
}'</pre>
<ul>
<li><strong>כלים</strong>: WireMock (JVM או Docker, תרחישים עם state, הזרקת תקלות, הקלטה וניגון), Prism (מייצר mock מתוך spec של OpenAPI), MockServer, Mockoon, Hoverfly; או מצב הבדיקות של הספק עצמו (מפתחות test של Stripe וכרטיסי בדיקה כמו 4242 4242 4242 4242).</li>
<li><strong>בודקים את המסלולים הלא שמחים ש-sandboxes לא נותנים</strong>: 429 עם Retry-After, latency של 2 שניות, timeout אחרי שהספק כבר חייב, JSON שבור, webhook שמגיע פעמיים או לפני התשובה של ה-API.</li>
<li><strong>הסיכון</strong>: זיוף שמתרחק מהמציאות גורם לבדיקות לעבור ול-production להיכשל. שומרים את ה-stubs כנים: מייצרים אותם מה-spec של OpenAPI של הספק, מקליטים מחדש מדי פעם, ומריצים suite יומי קטן מול ה-sandbox האמיתי.</li>
</ul>
<p>בין השירותים <em>שלך</em> לא עושים וירטואליזציה ידנית: משתמשים ב-<strong>consumer-driven contracts</strong> (Pact, מוסבר בשיעור על integration testing) והופכים אותם לשער של deploy:</p>
<pre>pact-broker can-i-deploy --pacticipant checkout-web --version $GIT_SHA --to-environment production
# deploy...
pact-broker record-deployment --pacticipant checkout-web --version $GIT_SHA --environment production</pre>
<p>הפקודה <code>can-i-deploy</code> עונה על השאלה "האם הגרסה המדויקת הזאת תואמת למה שרץ עכשיו ב-production?" לפי תוצאות האימות ב-broker, וזה מה שמאפשר לצוותים לשחרר באופן עצמאי בלי שלב אינטגרציה ב-staging משותף.</p>`
      }
    },
    {
      h: { en: "Quality strategy at org level: the SDET role, ownership and metrics", he: "אסטרטגיית איכות ברמת הארגון: תפקיד ה-SDET, בעלות ומדדים" },
      body: {
        en: `<p>The modern model is <strong>whole-team quality</strong>: developers write and own the tests for their code, including E2E for their journeys. The <strong>SDET</strong> (Software Development Engineer in Test) is a software engineer whose product is the testing system: frameworks, fixtures, data factories, ephemeral environments, virtual services, flaky-test tooling, reporting, and coaching. A QA team that "receives builds and tests them" becomes a queue and a scapegoat; a quality platform team makes every developer faster.</p>
<p>Metrics that tell you whether quality is improving, and their traps:</p>
<table>
<tr><th>Metric</th><th>What it shows</th><th>Trap</th></tr>
<tr><td>Escaped defects (bugs found in production, by severity, per release or month)</td><td>Whether the safety net catches what matters</td><td>Depends on how honestly bugs are filed; normalise by change volume</td></tr>
<tr><td>Change failure rate (DORA)</td><td>Share of deploys causing an incident or rollback</td><td>Teams avoid deploying; read it together with deploy frequency</td></tr>
<tr><td>Time to restore (DORA)</td><td>How fast you recover when the net misses</td><td>Hides repeat incidents; pair with escaped defects</td></tr>
<tr><td>PR feedback time and flaky rate</td><td>Whether the test system helps or slows developers</td><td>Optimising speed by deleting valuable tests</td></tr>
<tr><td>Defect detection stage (unit, PR, staging, prod)</td><td>Shift-left progress: bugs caught earlier are cheaper</td><td>Needs consistent bug tagging</td></tr>
<tr><td>Code coverage</td><td>Which code is never executed by tests</td><td>As a target it produces assertion-free tests (Goodhart's law); use it to find gaps, not to grade teams</td></tr>
</table>
<blockquote>💡 Real world: the strongest QA-lead interview answers are about systems, not test cases: "I'd look at where escaped defects came from over the last two quarters, map each to the cheapest layer that would have caught it, and invest there. Usually that's contract tests and test data, not more E2E."</blockquote>`,
        he: `<p>המודל המודרני הוא <strong>whole-team quality</strong>: מפתחים כותבים את הבדיקות לקוד שלהם ואחראים עליהן, כולל E2E ל-journeys שלהם. ה-<strong>SDET</strong> (Software Development Engineer in Test) הוא מהנדס תוכנה שהמוצר שלו הוא מערכת הבדיקות: frameworks, fixtures, factories של מידע, סביבות זמניות, שירותים וירטואליים, כלים לבדיקות flaky, דיווח והדרכה. צוות QA ש"מקבל builds ובודק אותם" הופך לתור ולשעיר לעזאזל; צוות פלטפורמת איכות הופך כל מפתח למהיר יותר.</p>
<p>מדדים שמראים אם האיכות משתפרת, והמלכודות שלהם:</p>
<table>
<tr><th>מדד</th><th>מה הוא מראה</th><th>מלכודת</th></tr>
<tr><td>Escaped defects (באגים שנמצאו ב-production, לפי חומרה, לכל release או חודש)</td><td>האם רשת הביטחון תופסת את מה שחשוב</td><td>תלוי בכמה ביושר פותחים באגים; מנרמלים לפי נפח השינויים</td></tr>
<tr><td>Change failure rate (DORA)</td><td>אחוז ה-deploys שגורמים לתקלה או ל-rollback</td><td>צוותים נמנעים מ-deploy; קוראים אותו ביחד עם תדירות ה-deploys</td></tr>
<tr><td>Time to restore (DORA)</td><td>כמה מהר מתאוששים כשהרשת מפספסת</td><td>מסתיר תקלות חוזרות; מצמידים אותו ל-escaped defects</td></tr>
<tr><td>זמן feedback ל-PR ושיעור flakiness</td><td>האם מערכת הבדיקות עוזרת למפתחים או מאטה אותם</td><td>לשפר מהירות ע"י מחיקת בדיקות בעלות ערך</td></tr>
<tr><td>השלב שבו נמצא הבאג (unit, PR, staging, prod)</td><td>התקדמות ב-shift-left: באג שנתפס מוקדם יותר זול יותר</td><td>צריך תיוג באגים עקבי</td></tr>
<tr><td>Code coverage</td><td>איזה קוד אף בדיקה לא מריצה</td><td>כיעד הוא מייצר בדיקות בלי assertions (חוק Goodhart); משתמשים בו כדי למצוא פערים, לא כדי לתת ציון לצוותים</td></tr>
</table>
<blockquote>💡 מהשטח: התשובות הכי חזקות בראיון ל-QA lead עוסקות במערכות ולא ב-test cases: "הייתי בודק מאיפה הגיעו ה-escaped defects בשני הרבעונים האחרונים, ממפה כל אחד לשכבה הכי זולה שהייתה תופסת אותו, ומשקיע שם. בדרך כלל זה contract tests ומידע לבדיקות, לא עוד E2E."</blockquote>`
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
