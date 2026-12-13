window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Status codes, all of them: HTTP (standard + vendor), gRPC / HTTP/2 / HTTP/3 /
   WebSocket / SMTP, and the low-level catalog (TCP states, errno, ICMP, DNS
   RCODE + EDE, browser net:: errors). Complements content/errors-crypto.js
   (net-errors-by-layer, net-https-errors, http-status-errors).
   ========================================================================= */
(function () {
  const T = (en, he) => ({ en, he });

  /* ---------------------------------------------------------------- shared <pre> blocks */
  const PRE_RANGE = `<pre>$ curl -s -o /dev/null -w '%{http_code} %{size_download} bytes\\n' -H 'Range: bytes=0-99' https://cdn.example.com/big.iso
206 100 bytes
$ curl -sI -H 'Range: bytes=0-99' https://cdn.example.com/big.iso | grep -iE '^(HTTP|content-range|accept-ranges)'
HTTP/2 206
content-range: bytes 0-99/734003200
accept-ranges: bytes
$ curl -s -o /dev/null -w '%{http_code}\\n' -H 'Range: bytes=999999999-' https://cdn.example.com/big.iso
416

# 100-continue: curl adds "Expect: 100-continue" to larger uploads and waits (1 s by default)
$ curl -sv -o /dev/null -T backup.tar.gz https://upload.example.com/b 2&gt;&amp;1 | grep -E '^[&lt;&gt;] (Expect|HTTP)'
&gt; Expect: 100-continue
&lt; HTTP/1.1 100 Continue
&lt; HTTP/1.1 201 Created
$ curl -H 'Expect:' -T backup.tar.gz https://upload.example.com/b    # turn it off</pre>`;

  const PRE_304 = `<pre>$ curl -sI https://www.example.com/app.js | grep -iE '^(etag|last-modified|cache-control)'
etag: "5f3a-63b1c2d4e5f60"
last-modified: Tue, 10 Nov 2026 08:00:00 GMT
cache-control: public, max-age=300

$ curl -s -o /dev/null -w '%{http_code}\\n' -H 'If-None-Match: "5f3a-63b1c2d4e5f60"' https://www.example.com/app.js
304
$ curl -s -o /dev/null -w '%{http_code}\\n' -H 'If-Modified-Since: Tue, 10 Nov 2026 08:00:00 GMT' https://www.example.com/app.js
304

# follow a redirect chain and print where you ended up
$ curl -sL -o /dev/null -w '%{http_code} after %{num_redirects} redirect(s) -&gt; %{url_effective}\\n' http://example.com
200 after 1 redirect(s) -&gt; https://example.com/</pre>`;

  const PRE_LOCK = `<pre>$ curl -sI https://api.example.com/v1/docs/42 | grep -i '^etag'
etag: "v7"

# writer A: update only if nobody changed it since v7
$ curl -s -o /dev/null -w '%{http_code}\\n' -X PUT -H 'If-Match: "v7"' \\
    -H 'Content-Type: application/json' -d '{"title":"Q4 plan"}' https://api.example.com/v1/docs/42
200            # server is now at "v8"

# writer B still holds the stale "v7"
$ curl -s -o /dev/null -w '%{http_code}\\n' -X PUT -H 'If-Match: "v7"' \\
    -H 'Content-Type: application/json' -d '{"title":"Q4 draft"}' https://api.example.com/v1/docs/42
412            # Precondition Failed: re-read, merge, retry

# writer C sends no precondition at all, and the API insists on one
$ curl -s -o /dev/null -w '%{http_code}\\n' -X PUT -d '{}' https://api.example.com/v1/docs/42
428            # Precondition Required</pre>`;

  const PRE_NGINX = `<pre># nginx: drop scanners that hit the default server, no response at all
server {
    listen 443 ssl default_server;
    ssl_reject_handshake on;   # no cert for unknown SNI (nginx 1.19.4+)
}
server {
    listen 80 default_server;
    return 444;                # client sees: curl: (52) Empty reply from server
}
# plain HTTP sent to the TLS port: turn 497 into a redirect instead of "400 Bad Request"
error_page 497 =301 https://$host$request_uri;</pre>`;

  /* ================================================================== 1 */
  INFRA.lessons.push({
    id: "http-status-codes-complete",
    track: "networking", playground: "codes",
    order: 155,
    icon: "🔢",
    level: 2,
    minutes: 20,
    title: T("Every HTTP status code: the complete map (standard, nginx, ALB, Cloudflare, IIS)", "כל קודי ה-HTTP: המפה המלאה (תקניים, nginx, ALB, Cloudflare, IIS)"),
    tldr: T(
      "HTTP has about 60 registered status codes, and each one is a precise contract: 206 means 'here is the slice you asked for', 304 means 'use your cache', 307/308 keep the method, 412 means 'someone changed it first', 421 means 'wrong connection, open a new one'. On top of RFC 9110, nginx (444, 494-497, 499), AWS ALB (460, 463, 464, 561, 562) and Cloudflare (520-530) invent their own codes, which exist only in their logs or at their edge. Know the class, know who emits it, and prove it with curl.",
      "ל-HTTP יש בערך 60 קודים רשומים, וכל אחד הוא חוזה מדויק: 206 אומר 'הנה החלק שביקשת', 304 אומר 'תשתמש ב-cache שלך', 307 ו-308 שומרים על ה-method, 412 אומר 'מישהו שינה את זה לפניך', ו-421 אומר 'חיבור לא נכון, תפתח חדש'. מעבר ל-RFC 9110, גם nginx (444, 494-497, 499), גם AWS ALB (460, 463, 464, 561, 562) וגם Cloudflare (520-530) ממציאים קודים משלהם, שקיימים רק בלוגים שלהם או ב-edge שלהם. תכיר את המחלקה, תדע מי מייצר את הקוד, ותוכיח עם curl."
    ),
    analogy: T(
      "Status codes are the stamps a post office puts on your parcel. 2xx is 'delivered' (with variants: delivered in part, delivered later, nothing to deliver). 3xx is 'moved, here's the new address'. 4xx is 'your parcel is wrong: no stamp, too heavy, wrong format'. 5xx is 'our fault: the sorting center is down'. And every courier company also has private stamps (nginx 499, Cloudflare 522) that only make sense if you know which courier handled the parcel.",
      "קודי סטטוס הם החותמות שהדואר שם על החבילה שלך. 2xx זה 'נמסר' (עם וריאציות: נמסר חלקית, יימסר אחר כך, אין מה למסור). 3xx זה 'עבר דירה, הנה הכתובת החדשה'. 4xx זה 'החבילה שלך לא תקינה: בלי בול, כבדה מדי, פורמט שגוי'. 5xx זה 'אשמתנו: מרכז המיון למטה'. ולכל חברת שליחויות יש גם חותמות פרטיות (499 של nginx, 522 של Cloudflare) שיש להן משמעות רק אם אתה יודע איזה שליח טיפל בחבילה."
    ),
    sections: [
      {
        h: T("1xx and 2xx: there is more to success than 200", "1xx ו-2xx: הצלחה זה יותר מ-200"),
        body: T(
          `<p>This lesson is the full lookup map. For the codes that page you most (the important 4xx, 500/502/503/504, finding the hop, what to retry) see lesson <strong>http-status-errors</strong> first; here we cover everything, including the codes it skips.</p>
<table>
<tr><th>Code</th><th>Meaning in production</th><th>Who emits it</th></tr>
<tr><td>100 Continue</td><td>"Send the body." Answer to <code>Expect: 100-continue</code>, so a server can reject a 2 GB upload (401, 413) before it is sent</td><td>Web server; curl waits 1 s for it, then sends anyway</td></tr>
<tr><td>101 Switching Protocols</td><td>Upgrade accepted: the connection is now a WebSocket (or h2c)</td><td>WebSocket server; every proxy on the way must forward <code>Upgrade</code> and <code>Connection</code></td></tr>
<tr><td>103 Early Hints</td><td><code>Link: rel=preload</code> headers sent before the final response, so the browser starts fetching CSS/fonts while the server still thinks</td><td>CDNs and some app servers (see web-perf-static-sites)</td></tr>
<tr><td>200 OK</td><td>Success with a body</td><td>Anyone</td></tr>
<tr><td>201 Created</td><td>A resource was created; <code>Location:</code> says where</td><td>REST APIs on POST/PUT</td></tr>
<tr><td>202 Accepted</td><td>Queued, not done. Return a job URL to poll. The cure for long requests that hit LB/CDN timeouts</td><td>Async APIs</td></tr>
<tr><td>203 Non-Authoritative Information</td><td>A transforming proxy changed the origin's 200 response</td><td>Rare</td></tr>
<tr><td>204 No Content</td><td>Success, no body (DELETE, PUT, CORS preflight replies). A body sent with 204 corrupts keep-alive connections</td><td>APIs, gateways</td></tr>
<tr><td>206 Partial Content</td><td>Answer to a <code>Range</code> request: video seeking, resumable downloads, parallel chunked downloads</td><td>Web servers, CDNs, S3</td></tr>
<tr><td>207 Multi-Status</td><td>One response, many sub-statuses (WebDAV, some batch APIs)</td><td>WebDAV servers</td></tr>
</table>
${PRE_RANGE}
<blockquote>💡 Real world: a server or proxy that ignores <code>Range</code> answers <code>200</code> with the whole file. Video players then cannot seek and download managers restart from zero. Check for <code>accept-ranges: bytes</code> and a <code>206</code>, especially after putting a new proxy or compression layer in front of media. (IANA also lists 102 Processing and a temporary 104 for resumable uploads; you will rarely see either.)</blockquote>`,
          `<p>השיעור הזה הוא מפת החיפוש המלאה. על הקודים שמעירים אותך הכי הרבה (ה-4xx החשובים, 500/502/503/504, איך מוצאים את ה-hop, מה מותר לעשות לו retry) תקרא קודם את השיעור <strong>http-status-errors</strong>; כאן נעבור על הכול, כולל הקודים שהוא מדלג עליהם.</p>
<table>
<tr><th>קוד</th><th>משמעות בפרודקשן</th><th>מי מייצר</th></tr>
<tr><td>100 Continue</td><td>"תשלח את ה-body." תשובה ל-<code>Expect: 100-continue</code>, כדי ששרת יוכל לדחות העלאה של 2 GB (401, 413) לפני שהיא נשלחת</td><td>שרת ה-web; curl מחכה לו שנייה אחת ואז שולח בכל מקרה</td></tr>
<tr><td>101 Switching Protocols</td><td>ה-Upgrade אושר: החיבור הוא עכשיו WebSocket (או h2c)</td><td>שרת WebSocket; כל proxy בדרך חייב להעביר את <code>Upgrade</code> ואת <code>Connection</code></td></tr>
<tr><td>103 Early Hints</td><td>כותרות <code>Link: rel=preload</code> שנשלחות לפני התשובה הסופית, כדי שהדפדפן יתחיל להוריד CSS ופונטים בזמן שהשרת עוד חושב</td><td>CDN-ים וחלק משרתי האפליקציה (ראה web-perf-static-sites)</td></tr>
<tr><td>200 OK</td><td>הצלחה עם body</td><td>כולם</td></tr>
<tr><td>201 Created</td><td>נוצר משאב; <code>Location:</code> אומר איפה</td><td>REST APIs ב-POST או PUT</td></tr>
<tr><td>202 Accepted</td><td>נכנס לתור, עוד לא בוצע. מחזירים URL של job שעושים לו polling. התרופה לבקשות ארוכות שנתקעות ב-timeout של LB או CDN</td><td>APIs אסינכרוניים</td></tr>
<tr><td>203 Non-Authoritative Information</td><td>proxy שמשנה תוכן שינה את תשובת ה-200 של ה-origin</td><td>נדיר</td></tr>
<tr><td>204 No Content</td><td>הצלחה בלי body (DELETE, PUT, תשובות ל-CORS preflight). body שנשלח עם 204 משבש חיבורי keep-alive</td><td>APIs, gateways</td></tr>
<tr><td>206 Partial Content</td><td>תשובה לבקשת <code>Range</code>: קפיצה בווידאו, הורדות שממשיכות מאיפה שנעצרו, הורדה מקבילית בחלקים</td><td>שרתי web, CDN-ים, S3</td></tr>
<tr><td>207 Multi-Status</td><td>תשובה אחת עם הרבה סטטוסים פנימיים (WebDAV, חלק מה-batch APIs)</td><td>שרתי WebDAV</td></tr>
</table>
${PRE_RANGE}
<blockquote>💡 מהשטח: שרת או proxy שמתעלם מ-<code>Range</code> עונה <code>200</code> עם כל הקובץ. נגני וידאו לא מצליחים לקפוץ, ומנהלי הורדות מתחילים מאפס. תבדוק שיש <code>accept-ranges: bytes</code> ו-<code>206</code>, במיוחד אחרי שהוספת proxy או שכבת דחיסה חדשה מול קבצי מדיה. (ב-IANA רשומים גם 102 Processing וקוד 104 זמני להעלאות שאפשר לחדש; כמעט לא תפגוש אותם.)</blockquote>`
        )
      },
      {
        h: T("3xx: which redirect keeps the method, and 304 for caching", "3xx: איזה redirect שומר על ה-method, ו-304 בשביל cache"),
        body: T(
          `<table>
<tr><th>Code</th><th>Permanent?</th><th>Method on the next request</th><th>Use it for</th></tr>
<tr><td>301 Moved Permanently</td><td>Yes, browsers cache it</td><td>POST may become GET (historical behaviour)</td><td>Old URL to new URL, for GET pages and SEO</td></tr>
<tr><td>302 Found</td><td>No</td><td>POST may become GET</td><td>Login bounces, temporary moves of pages</td></tr>
<tr><td>303 See Other</td><td>No</td><td>Always GET</td><td>After a form POST: Post/Redirect/Get, so F5 does not resubmit</td></tr>
<tr><td>307 Temporary Redirect</td><td>No</td><td><strong>Same method and body</strong></td><td>Temporarily moving an API (POST stays POST)</td></tr>
<tr><td>308 Permanent Redirect</td><td>Yes</td><td><strong>Same method and body</strong></td><td>Permanent API moves, HTTP to HTTPS for APIs</td></tr>
<tr><td>304 Not Modified</td><td>-</td><td>-</td><td>Answer to a conditional GET: "your cached copy is still good", no body</td></tr>
<tr><td>300, 305, 306</td><td colspan="3">Multiple Choices is almost never used; 305 Use Proxy is deprecated and 306 is unused</td></tr>
</table>
<p><strong>The method rule</strong>: if a client POSTs a payment to an endpoint that answers 301 or 302, most clients repeat it as a GET without the body, and the payment silently disappears. That's why API redirects should be 307/308.</p>
<p><strong>304 and validators</strong>: the server sends <code>ETag</code> (a version tag) and/or <code>Last-Modified</code>. Next time, the client asks with <code>If-None-Match</code> / <code>If-Modified-Since</code>, and the server replies with an empty 304 instead of the full body.</p>
${PRE_304}
<blockquote>⚠️ Production tip: a 301 is cached by browsers, often with no expiry, so a wrong 301 (to the wrong domain, or an HTTP to HTTPS loop) stays in users' browsers after you fix the server. Test new redirects as 302/307 first, switch to 301/308 when sure. And if each node behind your LB computes a different ETag for the same file (nginx builds it from mtime and size), clients get a full 200 instead of a 304 every time they hit a different node.</blockquote>`,
          `<table>
<tr><th>קוד</th><th>קבוע?</th><th>ה-method בבקשה הבאה</th><th>מתי להשתמש</th></tr>
<tr><td>301 Moved Permanently</td><td>כן, דפדפנים שומרים אותו ב-cache</td><td>POST עלול להפוך ל-GET (התנהגות היסטורית)</td><td>URL ישן ל-URL חדש, לדפי GET ול-SEO</td></tr>
<tr><td>302 Found</td><td>לא</td><td>POST עלול להפוך ל-GET</td><td>הפניה ל-login, העברה זמנית של דפים</td></tr>
<tr><td>303 See Other</td><td>לא</td><td>תמיד GET</td><td>אחרי POST של טופס: Post/Redirect/Get, כדי ש-F5 לא ישלח שוב</td></tr>
<tr><td>307 Temporary Redirect</td><td>לא</td><td><strong>אותו method ואותו body</strong></td><td>העברה זמנית של API (POST נשאר POST)</td></tr>
<tr><td>308 Permanent Redirect</td><td>כן</td><td><strong>אותו method ואותו body</strong></td><td>העברה קבועה של API, מעבר מ-HTTP ל-HTTPS ב-APIs</td></tr>
<tr><td>304 Not Modified</td><td>-</td><td>-</td><td>תשובה ל-GET מותנה: "העותק שלך ב-cache עדיין טוב", בלי body</td></tr>
<tr><td>300, 305, 306</td><td colspan="3">ב-Multiple Choices כמעט לא משתמשים; 305 Use Proxy יצא משימוש, ו-306 לא בשימוש</td></tr>
</table>
<p><strong>חוק ה-method</strong>: אם קליינט שולח POST של תשלום ל-endpoint שעונה 301 או 302, רוב הקליינטים חוזרים עליו כ-GET בלי ה-body, והתשלום נעלם בשקט. בגלל זה redirects של API צריכים להיות 307 או 308.</p>
<p><strong>304 ו-validators</strong>: השרת שולח <code>ETag</code> (תג גרסה) ו/או <code>Last-Modified</code>. בפעם הבאה הקליינט שואל עם <code>If-None-Match</code> או <code>If-Modified-Since</code>, והשרת עונה 304 ריק במקום כל ה-body.</p>
${PRE_304}
<blockquote>⚠️ טיפ לפרודקשן: דפדפנים שומרים 301 ב-cache, הרבה פעמים בלי תאריך תפוגה, אז 301 שגוי (לדומיין הלא נכון, או לולאה בין HTTP ל-HTTPS) נשאר אצל המשתמשים גם אחרי שתיקנת את השרת. תבדוק redirects חדשים כ-302 או 307 קודם, ותעבור ל-301 או 308 כשאתה בטוח. ואם כל node מאחורי ה-LB מחשב ETag אחר לאותו קובץ (nginx בונה אותו מ-mtime ומהגודל), קליינטים יקבלו 200 מלא במקום 304 בכל פעם שהם מגיעים ל-node אחר.</blockquote>`
        )
      },
      {
        h: T("4xx, part 1: 400 to 418, the classic client errors", "4xx, חלק 1: מ-400 עד 418, שגיאות הקליינט הקלאסיות"),
        body: T(
          `<table>
<tr><th>Code</th><th>What it really says</th><th>Typical source and tell</th></tr>
<tr><td>400 Bad Request</td><td>Malformed: bad JSON, bad header, invalid chars</td><td>App, nginx (also the visible face of nginx 494-497), ALB</td></tr>
<tr><td>401 Unauthorized</td><td>Not authenticated. Must carry <code>WWW-Authenticate</code>, e.g. <code>Bearer error="invalid_token"</code></td><td>App, gateway, auth proxy</td></tr>
<tr><td>402 Payment Required</td><td>Reserved; some payment and SaaS APIs use it (card declined, plan limit)</td><td>Vendor APIs</td></tr>
<tr><td>403 Forbidden</td><td>Authenticated (or not), and still no</td><td>App, WAF, S3, CDN</td></tr>
<tr><td>404 Not Found</td><td>No such resource, or "we won't tell you it exists"</td><td>App, ingress default backend</td></tr>
<tr><td>405 Method Not Allowed</td><td>Path exists, method doesn't. Must include <code>Allow: GET, HEAD</code></td><td>App, static hosting</td></tr>
<tr><td>406 Not Acceptable</td><td>Can't produce what <code>Accept</code> asked for</td><td>Strict content negotiation in frameworks</td></tr>
<tr><td>407 Proxy Authentication Required</td><td>The <em>proxy</em> wants credentials (<code>Proxy-Authenticate</code>)</td><td>Corporate egress proxy; build agents behind it</td></tr>
<tr><td>408 Request Timeout</td><td>Client too slow to send the request</td><td>nginx, ALB</td></tr>
<tr><td>409 Conflict</td><td>Clashes with current state (duplicate, version conflict)</td><td>App, Kubernetes API</td></tr>
<tr><td>410 Gone</td><td>Removed on purpose, forever. Tells crawlers and SDKs to stop asking</td><td>Retired API versions, deleted content</td></tr>
<tr><td>411 Length Required</td><td>Body without <code>Content-Length</code> to a server that refuses chunked uploads</td><td>Some servers and object stores</td></tr>
<tr><td>412 Precondition Failed</td><td><code>If-Match</code> / <code>If-Unmodified-Since</code> didn't hold</td><td>APIs with optimistic locking, S3 conditional writes</td></tr>
<tr><td>413 Content Too Large</td><td>Body over the limit (renamed from "Payload Too Large" in RFC 9110)</td><td>nginx <code>client_max_body_size 1m</code>, gateways</td></tr>
<tr><td>414 URI Too Long</td><td>URL over the limit</td><td>nginx, LB</td></tr>
<tr><td>415 Unsupported Media Type</td><td>Wrong <code>Content-Type</code> (form data sent to a JSON API)</td><td>App frameworks</td></tr>
<tr><td>416 Range Not Satisfiable</td><td>The <code>Range</code> is beyond the end of the file</td><td>Web servers, CDNs</td></tr>
<tr><td>417 Expectation Failed</td><td>Server can't honour <code>Expect</code></td><td>Old servers and proxies with 100-continue</td></tr>
<tr><td>418 (I'm a teapot)</td><td>An April Fools' RFC (2324). RFC 9110 marks it "unused" but reserved, so it can never get a real meaning</td><td>Easter eggs, sometimes bot blocking</td></tr>
</table>
<p><strong>404 vs 410</strong>: 404 says "not here now", so clients and search engines keep checking. 410 says "deleted forever, stop". When you sunset <code>/v1</code>, answer 410 with a body that links to <code>/v2</code>.</p>
<p><strong>401 vs 403</strong>: 401 = "I don't know who you are" (refresh the token and retry once). 403 = "I know who you are, and no" (retrying never helps).</p>
<blockquote>💡 Real world: "the CI job fails to download dependencies with 407" is not a registry problem. The build agent sits behind an authenticating corporate proxy and the tool (pip, npm, Maven) doesn't have the proxy credentials. Set <code>HTTPS_PROXY</code> with credentials, or ask for a proxy bypass for the registry.</blockquote>`,
          `<table>
<tr><th>קוד</th><th>מה הוא באמת אומר</th><th>מקור נפוץ וסימן מזהה</th></tr>
<tr><td>400 Bad Request</td><td>בקשה פגומה: JSON שבור, header לא תקין, תווים אסורים</td><td>האפליקציה, nginx (גם הפנים הגלויות של 494-497 של nginx), ALB</td></tr>
<tr><td>401 Unauthorized</td><td>לא מזוהה. חייב לכלול <code>WWW-Authenticate</code>, למשל <code>Bearer error="invalid_token"</code></td><td>האפליקציה, gateway, auth proxy</td></tr>
<tr><td>402 Payment Required</td><td>שמור; חלק מ-APIs של תשלומים ו-SaaS משתמשים בו (כרטיס נדחה, מגבלת חבילה)</td><td>APIs של ספקים</td></tr>
<tr><td>403 Forbidden</td><td>מזוהה (או לא), ועדיין לא</td><td>האפליקציה, WAF, S3, CDN</td></tr>
<tr><td>404 Not Found</td><td>אין משאב כזה, או "לא נגלה לך שהוא קיים"</td><td>האפליקציה, ה-default backend של ה-ingress</td></tr>
<tr><td>405 Method Not Allowed</td><td>ה-path קיים, ה-method לא. חייב לכלול <code>Allow: GET, HEAD</code></td><td>האפליקציה, static hosting</td></tr>
<tr><td>406 Not Acceptable</td><td>אי אפשר להחזיר את מה ש-<code>Accept</code> ביקש</td><td>content negotiation קפדני ב-frameworks</td></tr>
<tr><td>407 Proxy Authentication Required</td><td>ה-<em>proxy</em> רוצה הזדהות (<code>Proxy-Authenticate</code>)</td><td>proxy יציאה ארגוני; build agents שיושבים מאחוריו</td></tr>
<tr><td>408 Request Timeout</td><td>הקליינט איטי מדי בשליחת הבקשה</td><td>nginx, ALB</td></tr>
<tr><td>409 Conflict</td><td>מתנגש עם המצב הנוכחי (כפילות, התנגשות גרסאות)</td><td>האפליקציה, ה-API של Kubernetes</td></tr>
<tr><td>410 Gone</td><td>נמחק בכוונה, לתמיד. אומר ל-crawlers ול-SDKs להפסיק לשאול</td><td>גרסאות API שהוצאו משימוש, תוכן שנמחק</td></tr>
<tr><td>411 Length Required</td><td>body בלי <code>Content-Length</code> לשרת שלא מקבל העלאות chunked</td><td>חלק מהשרתים וה-object stores</td></tr>
<tr><td>412 Precondition Failed</td><td>התנאי ב-<code>If-Match</code> או ב-<code>If-Unmodified-Since</code> לא התקיים</td><td>APIs עם optimistic locking, כתיבות מותנות ב-S3</td></tr>
<tr><td>413 Content Too Large</td><td>ה-body מעל המגבלה (השם הוחלף מ-"Payload Too Large" ב-RFC 9110)</td><td>ה-<code>client_max_body_size 1m</code> של nginx, gateways</td></tr>
<tr><td>414 URI Too Long</td><td>URL מעל המגבלה</td><td>nginx, LB</td></tr>
<tr><td>415 Unsupported Media Type</td><td><code>Content-Type</code> שגוי (form data שנשלח ל-API של JSON)</td><td>frameworks של אפליקציות</td></tr>
<tr><td>416 Range Not Satisfiable</td><td>ה-<code>Range</code> אחרי סוף הקובץ</td><td>שרתי web, CDN-ים</td></tr>
<tr><td>417 Expectation Failed</td><td>השרת לא יכול לכבד את <code>Expect</code></td><td>שרתים ו-proxies ישנים עם 100-continue</td></tr>
<tr><td>418 (I'm a teapot)</td><td>RFC של אחד באפריל (2324). RFC 9110 מסמן אותו "לא בשימוש" אבל שמור, כך שלעולם לא יקבל משמעות אמיתית</td><td>easter eggs, לפעמים חסימת בוטים</td></tr>
</table>
<p><strong>404 מול 410</strong>: 404 אומר "לא כאן כרגע", אז קליינטים ומנועי חיפוש ממשיכים לבדוק. 410 אומר "נמחק לתמיד, תפסיקו". כשאתה סוגר את <code>/v1</code>, תענה 410 עם body שמפנה ל-<code>/v2</code>.</p>
<p><strong>401 מול 403</strong>: 401 = "אני לא יודע מי אתה" (מרעננים את ה-token ומנסים שוב פעם אחת). 403 = "אני יודע מי אתה, והתשובה לא" (ניסיון חוזר אף פעם לא עוזר).</p>
<blockquote>💡 מהשטח: "ה-job ב-CI נכשל בהורדת dependencies עם 407" זו לא בעיה ב-registry. ה-build agent יושב מאחורי proxy ארגוני שדורש הזדהות, ולכלי (pip, npm, Maven) אין את פרטי ההזדהות של ה-proxy. תגדיר <code>HTTPS_PROXY</code> עם credentials, או תבקש החרגה של ה-registry מה-proxy.</blockquote>`
        )
      },
      {
        h: T("4xx, part 2: locking (412/428), 421, 422, 425, 429, 431, 451", "4xx, חלק 2: נעילה (412/428), 421, 422, 425, 429, 431, 451"),
        body: T(
          `<p><strong>412 + 428 = optimistic locking over HTTP.</strong> Two people edit the same document; without a check, the last write silently wins. With <code>ETag</code> + <code>If-Match</code>, the second writer gets 412 and must re-read:</p>
${PRE_LOCK}
<table>
<tr><th>Code</th><th>When you meet it</th></tr>
<tr><td>421 Misdirected Request</td><td>HTTP/2 and HTTP/3 <strong>connection coalescing</strong>: the browser reuses an open connection for <code>b.example.com</code> because the certificate of <code>a.example.com</code> also covers it (wildcard or SAN) and DNS points to the same IP. If that server/vhost can't serve <code>b</code>, it answers 421 and the browser retries on a new connection. Apache httpd also answers 421 when the <code>Host</code> header doesn't match the TLS SNI, which bites proxies that send one name in SNI and another in Host</td></tr>
<tr><td>422 Unprocessable Content</td><td>Syntax fine, semantics wrong: validation errors. FastAPI and Rails use it by default. (Was "Unprocessable Entity" from WebDAV)</td></tr>
<tr><td>423 Locked, 424 Failed Dependency</td><td>WebDAV (file locked, a previous step in the batch failed)</td></tr>
<tr><td>425 Too Early</td><td>TLS 1.3 <strong>0-RTT</strong> early data can be replayed by an attacker. A CDN that accepts early data forwards <code>Early-Data: 1</code>; the origin answers 425 for non-idempotent requests, and the client resends after the full handshake</td></tr>
<tr><td>426 Upgrade Required</td><td>Server refuses the current protocol and names the one it wants in <code>Upgrade:</code></td></tr>
<tr><td>429 Too Many Requests</td><td>Rate limited. Honour <code>Retry-After</code> (see http-status-errors and pr-rate-limiters)</td></tr>
<tr><td>431 Request Header Fields Too Large</td><td>Usually cookies. Node.js default max header size is 16 KB</td></tr>
<tr><td>451 Unavailable For Legal Reasons</td><td>Legal block (court order, sanctions, geo-restriction). May include <code>Link: &lt;...&gt;; rel="blocked-by"</code></td></tr>
</table>
<blockquote>💡 Real world: 422 vs 400 is a team convention, not a law. Pick one rule ("400 = can't parse, 422 = parsed but invalid") and write it in the API guidelines, so clients can branch on it. See pr-api-design for ETag-based concurrency in API design.</blockquote>`,
          `<p><strong>412 ועוד 428 = optimistic locking מעל HTTP.</strong> שני אנשים עורכים את אותו מסמך; בלי בדיקה, הכתיבה האחרונה מנצחת בשקט. עם <code>ETag</code> ו-<code>If-Match</code>, הכותב השני מקבל 412 וחייב לקרוא מחדש:</p>
${PRE_LOCK}
<table>
<tr><th>קוד</th><th>מתי תפגוש אותו</th></tr>
<tr><td>421 Misdirected Request</td><td><strong>connection coalescing</strong> ב-HTTP/2 וב-HTTP/3: הדפדפן משתמש שוב בחיבור פתוח גם עבור <code>b.example.com</code>, כי התעודה של <code>a.example.com</code> מכסה גם אותו (wildcard או SAN) וה-DNS מצביע לאותו IP. אם השרת או ה-vhost לא יכולים לשרת את <code>b</code>, הם עונים 421 והדפדפן מנסה שוב בחיבור חדש. גם Apache httpd עונה 421 כשה-header של <code>Host</code> לא תואם ל-SNI של ה-TLS, וזה תופס proxies ששולחים שם אחד ב-SNI ושם אחר ב-Host</td></tr>
<tr><td>422 Unprocessable Content</td><td>התחביר תקין, התוכן לא: שגיאות validation. FastAPI ו-Rails משתמשים בו כברירת מחדל. (בעבר "Unprocessable Entity" מ-WebDAV)</td></tr>
<tr><td>423 Locked, 424 Failed Dependency</td><td>WebDAV (קובץ נעול, שלב קודם ב-batch נכשל)</td></tr>
<tr><td>425 Too Early</td><td>ב-TLS 1.3, תוקף יכול לשדר מחדש early data של <strong>0-RTT</strong>. CDN שמקבל early data מעביר <code>Early-Data: 1</code>; ה-origin עונה 425 לבקשות שאינן idempotent, והקליינט שולח שוב אחרי handshake מלא</td></tr>
<tr><td>426 Upgrade Required</td><td>השרת מסרב לפרוטוקול הנוכחי ומציין ב-<code>Upgrade:</code> את הפרוטוקול שהוא רוצה</td></tr>
<tr><td>429 Too Many Requests</td><td>rate limit. מכבדים את <code>Retry-After</code> (ראה http-status-errors ו-pr-rate-limiters)</td></tr>
<tr><td>431 Request Header Fields Too Large</td><td>בדרך כלל cookies. ב-Node.js גודל ה-headers המקסימלי כברירת מחדל הוא 16 KB</td></tr>
<tr><td>451 Unavailable For Legal Reasons</td><td>חסימה משפטית (צו בית משפט, סנקציות, הגבלה גאוגרפית). יכול לכלול <code>Link: &lt;...&gt;; rel="blocked-by"</code></td></tr>
</table>
<blockquote>💡 מהשטח: 422 מול 400 זו מוסכמה של הצוות, לא חוק. תבחר כלל אחד ("400 = לא הצלחתי לפרסר, 422 = פרסרתי אבל זה לא תקין") ותכתוב אותו ב-API guidelines, כדי שקליינטים יוכלו להסתמך עליו. על concurrency מבוסס ETag בתכנון API ראה pr-api-design.</blockquote>`
        )
      },
      {
        h: T("5xx, all of them: 500 to 511", "5xx, כולם: מ-500 עד 511"),
        body: T(
          `<p>For 500/502/503/504 (who emits them, nginx/Envoy/ALB log lines, the ALB access log fields) see lesson <strong>http-status-errors</strong>. The full class:</p>
<table>
<tr><th>Code</th><th>Meaning</th><th>Where you'll see it</th></tr>
<tr><td>500 Internal Server Error</td><td>Unhandled exception</td><td>The app (almost always)</td></tr>
<tr><td>501 Not Implemented</td><td>Server doesn't support the method or feature at all</td><td>ALB: unsupported <code>Transfer-Encoding</code> value; proxies with unknown methods</td></tr>
<tr><td>502 Bad Gateway</td><td>Upstream answered garbage, RST or closed</td><td>LB, proxy, CDN</td></tr>
<tr><td>503 Service Unavailable</td><td>No one to serve: no healthy targets, overload, maintenance. Send <code>Retry-After: 120</code> during planned maintenance</td><td>LB, proxy, app</td></tr>
<tr><td>504 Gateway Timeout</td><td>Upstream too slow for the proxy's timeout</td><td>LB, proxy, CDN</td></tr>
<tr><td>505 HTTP Version Not Supported</td><td>Wrong HTTP version on this connection</td><td>ALB: an HTTP/2 frame on a connection set up as HTTP/1</td></tr>
<tr><td>506 Variant Also Negotiates</td><td>Content-negotiation misconfiguration</td><td>Practically never</td></tr>
<tr><td>507 Insufficient Storage</td><td>WebDAV: no space to store the request</td><td>WebDAV; the ALB also uses it when an auth redirect URL is too long</td></tr>
<tr><td>508 Loop Detected</td><td>WebDAV: infinite loop while processing</td><td>WebDAV; some proxies for request loops</td></tr>
<tr><td>510 Not Extended</td><td>Obsoleted</td><td>-</td></tr>
<tr><td>511 Network Authentication Required</td><td>Log in to the network first</td><td>Captive portals (hotel and airport Wi-Fi)</td></tr>
</table>
<pre># make the server tell you exactly what it is
$ curl -s -o /dev/null -w '%{http_code} %{http_version} %{remote_ip} %{time_total}s\\n' https://api.example.com/health
503 2 203.0.113.10 0.041s
$ curl -sI https://api.example.com/health | grep -iE '^(server|retry-after|via|x-cache|cf-ray|x-amz-cf-id)'
server: awselb/2.0
# a 503 from the LB in 41 ms = no healthy targets, not a slow app</pre>
<blockquote>⚠️ Production tip: 511 explains a confusing support ticket: "your app shows a certificate error / weird login page only on the hotel Wi-Fi". The captive portal intercepts traffic until the user logs in. It's not your outage.</blockquote>`,
          `<p>על 500, 502, 503 ו-504 (מי מייצר אותם, שורות לוג של nginx, Envoy ו-ALB, השדות ב-access log של ה-ALB) ראה את השיעור <strong>http-status-errors</strong>. המחלקה המלאה:</p>
<table>
<tr><th>קוד</th><th>משמעות</th><th>איפה תראה אותו</th></tr>
<tr><td>500 Internal Server Error</td><td>exception שלא טופל</td><td>האפליקציה (כמעט תמיד)</td></tr>
<tr><td>501 Not Implemented</td><td>השרת בכלל לא תומך ב-method או ביכולת</td><td>ALB: ערך <code>Transfer-Encoding</code> שלא נתמך; proxies עם methods לא מוכרים</td></tr>
<tr><td>502 Bad Gateway</td><td>ה-upstream ענה זבל, RST או סגר</td><td>LB, proxy, CDN</td></tr>
<tr><td>503 Service Unavailable</td><td>אין מי שישרת: אין targets תקינים, עומס, תחזוקה. בתחזוקה מתוכננת שולחים <code>Retry-After: 120</code></td><td>LB, proxy, האפליקציה</td></tr>
<tr><td>504 Gateway Timeout</td><td>ה-upstream איטי מה-timeout של ה-proxy</td><td>LB, proxy, CDN</td></tr>
<tr><td>505 HTTP Version Not Supported</td><td>גרסת HTTP לא נכונה בחיבור הזה</td><td>ALB: frame של HTTP/2 על חיבור שהוקם כ-HTTP/1</td></tr>
<tr><td>506 Variant Also Negotiates</td><td>טעות בהגדרת content negotiation</td><td>כמעט אף פעם</td></tr>
<tr><td>507 Insufficient Storage</td><td>WebDAV: אין מקום לשמור את הבקשה</td><td>WebDAV; גם ה-ALB משתמש בו כשה-URL של redirect לאימות ארוך מדי</td></tr>
<tr><td>508 Loop Detected</td><td>WebDAV: לולאה אינסופית בעיבוד</td><td>WebDAV; חלק מה-proxies על לולאות בקשות</td></tr>
<tr><td>510 Not Extended</td><td>יצא משימוש</td><td>-</td></tr>
<tr><td>511 Network Authentication Required</td><td>קודם תתחבר לרשת</td><td>captive portals (Wi-Fi של מלונות ושדות תעופה)</td></tr>
</table>
<pre># make the server tell you exactly what it is
$ curl -s -o /dev/null -w '%{http_code} %{http_version} %{remote_ip} %{time_total}s\\n' https://api.example.com/health
503 2 203.0.113.10 0.041s
$ curl -sI https://api.example.com/health | grep -iE '^(server|retry-after|via|x-cache|cf-ray|x-amz-cf-id)'
server: awselb/2.0
# a 503 from the LB in 41 ms = no healthy targets, not a slow app</pre>
<blockquote>⚠️ טיפ לפרודקשן: 511 מסביר פנייה מבלבלת לתמיכה: "האפליקציה מראה שגיאת תעודה או דף login מוזר רק ב-Wi-Fi של המלון". ה-captive portal מיירט את התעבורה עד שהמשתמש מתחבר. זו לא תקלה שלך.</blockquote>`
        )
      },
      {
        h: T("Non-standard codes you meet in logs: nginx, ALB, Cloudflare, IIS", "קודים לא תקניים שתפגוש בלוגים: nginx, ALB, Cloudflare, IIS"),
        body: T(
          `<table>
<tr><th>Code</th><th>Vendor</th><th>Meaning</th><th>What the client actually gets</th></tr>
<tr><td>444</td><td>nginx</td><td><code>return 444;</code> closes the connection with no response (drop scanners, unknown hosts)</td><td>Nothing: curl 52 "Empty reply from server", Chrome ERR_EMPTY_RESPONSE</td></tr>
<tr><td>494</td><td>nginx</td><td>Request header too large (over <code>large_client_header_buffers</code>)</td><td>400 "Request Header Or Cookie Too Large"</td></tr>
<tr><td>495</td><td>nginx</td><td>Client certificate failed verification (mTLS)</td><td>400 "The SSL certificate error"</td></tr>
<tr><td>496</td><td>nginx</td><td>Client certificate required but not sent</td><td>400 "No required SSL certificate was sent"</td></tr>
<tr><td>497</td><td>nginx</td><td>Plain HTTP sent to an HTTPS port</td><td>400 "The plain HTTP request was sent to HTTPS port"</td></tr>
<tr><td>499</td><td>nginx</td><td>Client closed the connection before nginx answered</td><td>Nothing (the client is gone)</td></tr>
<tr><td>460</td><td>AWS ALB</td><td>Client closed the connection before the idle timeout elapsed (ALB's 499)</td><td>Nothing</td></tr>
<tr><td>463</td><td>AWS ALB</td><td><code>X-Forwarded-For</code> with more than 30 IP addresses (often a proxy loop)</td><td>463</td></tr>
<tr><td>464</td><td>AWS ALB</td><td>Request protocol incompatible with the target group's protocol version (e.g. HTTP/1.1 to a gRPC target group)</td><td>464</td></tr>
<tr><td>561</td><td>AWS ALB</td><td>Listener auth (OIDC/Cognito): the IdP returned an error</td><td>561</td></tr>
<tr><td>562</td><td>AWS ALB</td><td>JWT verification: fetching the JWKS endpoint failed</td><td>562</td></tr>
<tr><td>520-526</td><td>Cloudflare</td><td>Edge-to-origin failures (unknown error, down, timeout, unreachable, 100 s timeout, TLS); details in http-status-errors</td><td>Cloudflare error page with a Ray ID</td></tr>
<tr><td>530</td><td>Cloudflare</td><td>Shown together with a 1xxx error, e.g. 1016 (origin DNS error) or 1033 (Cloudflare Tunnel not connected)</td><td>Error page with the 1xxx code</td></tr>
<tr><td>401.1, 403.14, 404.3, 500.19, 500.30, 502.5</td><td>IIS</td><td>Substatus codes, only in IIS logs (<code>sc-substatus</code>): logon failed, directory listing denied, no MIME map, invalid web.config, ASP.NET Core failed to start (in-process), ASP.NET Core process failure (out-of-process)</td><td>Just the main code (401, 403...)</td></tr>
</table>
${PRE_NGINX}
<blockquote>💡 Real world: 494-497 never reach the wire with those numbers: nginx uses them internally (so you can catch them with <code>error_page</code>) and sends 400 to the client. 499 and 460 never reach the client at all. So your client-side metrics and your proxy logs will disagree, and both are right. Count 499/460 as errors in your SLO: they are users giving up on your latency.</blockquote>`,
          `<table>
<tr><th>קוד</th><th>ספק</th><th>משמעות</th><th>מה הקליינט מקבל בפועל</th></tr>
<tr><td>444</td><td>nginx</td><td><code>return 444;</code> סוגר את החיבור בלי תשובה (סילוק סורקים, hosts לא מוכרים)</td><td>כלום: ב-curl זה 52 "Empty reply from server", ב-Chrome זה ERR_EMPTY_RESPONSE</td></tr>
<tr><td>494</td><td>nginx</td><td>header גדול מדי (מעבר ל-<code>large_client_header_buffers</code>)</td><td>400 "Request Header Or Cookie Too Large"</td></tr>
<tr><td>495</td><td>nginx</td><td>תעודת הקליינט נכשלה באימות (mTLS)</td><td>400 "The SSL certificate error"</td></tr>
<tr><td>496</td><td>nginx</td><td>נדרשת תעודת קליינט והיא לא נשלחה</td><td>400 "No required SSL certificate was sent"</td></tr>
<tr><td>497</td><td>nginx</td><td>HTTP רגיל נשלח לפורט של HTTPS</td><td>400 "The plain HTTP request was sent to HTTPS port"</td></tr>
<tr><td>499</td><td>nginx</td><td>הקליינט סגר את החיבור לפני ש-nginx ענה</td><td>כלום (הקליינט כבר הלך)</td></tr>
<tr><td>460</td><td>AWS ALB</td><td>הקליינט סגר את החיבור לפני שה-idle timeout הסתיים (ה-499 של ALB)</td><td>כלום</td></tr>
<tr><td>463</td><td>AWS ALB</td><td><code>X-Forwarded-For</code> עם יותר מ-30 כתובות IP (בדרך כלל לולאת proxies)</td><td>463</td></tr>
<tr><td>464</td><td>AWS ALB</td><td>פרוטוקול הבקשה לא מתאים לגרסת הפרוטוקול של ה-target group (למשל HTTP/1.1 ל-target group של gRPC)</td><td>464</td></tr>
<tr><td>561</td><td>AWS ALB</td><td>אימות ב-listener (OIDC או Cognito): ה-IdP החזיר שגיאה</td><td>561</td></tr>
<tr><td>562</td><td>AWS ALB</td><td>אימות JWT: הבאת ה-JWKS endpoint נכשלה</td><td>562</td></tr>
<tr><td>520-526</td><td>Cloudflare</td><td>כשלים בין ה-edge ל-origin (שגיאה לא ידועה, למטה, timeout, לא נגיש, timeout של 100 שניות, TLS); הפירוט ב-http-status-errors</td><td>דף שגיאה של Cloudflare עם Ray ID</td></tr>
<tr><td>530</td><td>Cloudflare</td><td>מופיע יחד עם שגיאת 1xxx, למשל 1016 (שגיאת DNS של ה-origin) או 1033 (ה-Tunnel של Cloudflare לא מחובר)</td><td>דף שגיאה עם קוד ה-1xxx</td></tr>
<tr><td>401.1, 403.14, 404.3, 500.19, 500.30, 502.5</td><td>IIS</td><td>קודי substatus, רק בלוגים של IIS (<code>sc-substatus</code>): כשל התחברות, הצגת תיקייה חסומה, אין MIME map, web.config לא תקין, ASP.NET Core נכשל בעלייה (in-process), כשל בתהליך של ASP.NET Core (out-of-process)</td><td>רק הקוד הראשי (401, 403...)</td></tr>
</table>
${PRE_NGINX}
<blockquote>💡 מהשטח: הקודים 494-497 אף פעם לא יוצאים לרשת עם המספרים האלה: nginx משתמש בהם פנימית (כדי שתוכל לתפוס אותם עם <code>error_page</code>) ושולח לקליינט 400. 499 ו-460 בכלל לא מגיעים לקליינט. אז המטריקות בצד הקליינט והלוגים של ה-proxy לא יסכימו, ושניהם צודקים. תספור 499 ו-460 כשגיאות ב-SLO: אלה משתמשים שמוותרים בגלל ה-latency שלך.</blockquote>`
        )
      }
    ],
    diagram: `1xx  info        100 send-body  101 upgrade(WS)  103 early hints
2xx  success     200  201+Location  202 async  204 no body  206 Range
3xx  redirect    301/302 (POST->GET!)  303 ->GET  307/308 keep method  304 cache ok
4xx  client      400 401 403 404/410 405 409 412/428 413 415 421 422 425 429 431 451
5xx  server      500 app | 502 503 504 proxy | 505 version | 511 captive portal
---- not on the wire / vendor-only ----
nginx 444 494-497 499 | ALB 460 463 464 561 562 | Cloudflare 520-526 530 | IIS 500.19 ...`,
    handsOn: [
      { cmd: "curl -s -o /dev/null -w '%{http_code} %{size_download}\\n' -H 'Range: bytes=0-99' https://www.rfc-editor.org/rfc/rfc9110.txt", what: T("Ask for the first 100 bytes: expect 206 and exactly 100 bytes. Then try a range past the end and watch for 416.", "מבקש את 100 הבייטים הראשונים: מצפה ל-206 ולבדיוק 100 בייטים. אחר כך תנסה טווח אחרי סוף הקובץ ותראה 416.") },
      { cmd: "E=$(curl -sI https://www.rfc-editor.org/rfc/rfc9110.html | awk 'tolower($1)==\"etag:\"{print $2}' | tr -d '\\r'); curl -s -o /dev/null -w '%{http_code}\\n' -H \"If-None-Match: $E\" https://www.rfc-editor.org/rfc/rfc9110.html", what: T("Grab the ETag, send it back as If-None-Match, and get a 304 with no body (if the server sends an ETag).", "שולף את ה-ETag, שולח אותו חזרה כ-If-None-Match, ומקבל 304 בלי body (אם השרת שולח ETag).") },
      { cmd: "curl -sL -o /dev/null -w '%{http_code} after %{num_redirects} redirect(s) -> %{url_effective}\\n' http://github.com", what: T("Follow a redirect chain and print the final status, the number of hops and the final URL.", "עוקב אחרי שרשרת redirects ומדפיס את הסטטוס הסופי, מספר הקפיצות וה-URL הסופי.") },
      { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' https://httpbin.org/status/421; curl -sI https://httpbin.org/status/418 | head -1", what: T("Make a test server return any code you want, to see how your client or monitoring handles it.", "גורם לשרת בדיקות להחזיר כל קוד שתרצה, כדי לראות איך הקליינט או ה-monitoring שלך מתמודדים איתו.") },
      { cmd: "awk '{print $9}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head", what: T("Status code histogram from an nginx access log (combined format): look for 499, 444 and 4xx spikes.", "היסטוגרמה של קודי סטטוס מה-access log של nginx (בפורמט combined): תחפש קפיצות של 499, 444 ו-4xx.") }
    ],
    mnemonic: T(
      "\"1 hold on, 2 here you go, 3 go away, 4 you messed up, 5 I messed up.\" And for redirects: \"7 and 8 keep the weight\" (307/308 keep method and body).",
      "\"1 רגע, 2 בבקשה, 3 לך משם, 4 אתה פישלת, 5 אני פישלתי.\" ולגבי redirects: \"7 ו-8 שומרים על המשקל\" (307 ו-308 שומרים על ה-method וה-body)."
    ),
    pitfalls: [
      T("Redirecting API POSTs with 301/302: many clients replay them as GET without the body. Use 307/308 for anything that isn't a browser page.", "redirect ל-POST של API עם 301 או 302: הרבה קליינטים שולחים אותו שוב כ-GET בלי ה-body. לכל מה שאינו דף בדפדפן משתמשים ב-307 או 308."),
      T("Searching the client for the 499/460/494 you saw in proxy logs: those codes never reached the wire. The client saw a timeout, an empty reply or a 400.", "לחפש אצל הקליינט את ה-499, ה-460 או ה-494 שראית בלוגים של ה-proxy: הקודים האלה אף פעם לא יצאו לרשת. הקליינט ראה timeout, תשובה ריקה או 400."),
      T("Last-write-wins updates without ETag/If-Match: concurrent editors silently overwrite each other. 412/428 exist exactly for this.", "עדכונים שבהם הכתיבה האחרונה מנצחת, בלי ETag ו-If-Match: עורכים במקביל דורסים זה את זה בשקט. 412 ו-428 קיימים בדיוק בשביל זה."),
      T("Using 404 for a deliberately retired endpoint: clients and crawlers keep polling it. 410 Gone tells them to stop.", "להחזיר 404 על endpoint שהוצא משימוש בכוונה: קליינטים ו-crawlers ממשיכים לבדוק אותו. 410 Gone אומר להם להפסיק.")
    ],
    interview: [
      {
        q: T("What is the difference between 301, 302, 303, 307 and 308?", "מה ההבדל בין 301, 302, 303, 307 ו-308?"),
        a: T("301 and 308 are permanent (cacheable, update bookmarks), 302 and 307 are temporary. 301/302 historically let clients change POST to GET, and most do; 307/308 require the same method and body. 303 explicitly says 'now GET this other URL', used after a form POST (Post/Redirect/Get). So: pages use 301/302, APIs use 307/308, form submissions use 303.", "301 ו-308 קבועים (נשמרים ב-cache, מעדכנים סימניות), 302 ו-307 זמניים. 301 ו-302 מאפשרים היסטורית לקליינטים להפוך POST ל-GET, ורובם עושים את זה; 307 ו-308 מחייבים אותו method ואותו body. 303 אומר במפורש 'עכשיו תעשה GET ל-URL אחר', ומשתמשים בו אחרי POST של טופס (Post/Redirect/Get). כלומר: דפים עם 301 או 302, APIs עם 307 או 308, שליחת טפסים עם 303.")
      },
      {
        q: T("Your nginx logs show many 499s but your client metrics show no 499 at all. Who is right?", "בלוגים של nginx יש הרבה 499, אבל במטריקות של הקליינט אין אף 499. מי צודק?"),
        a: T("Both. 499 is an nginx-only log code meaning the client closed the connection before nginx answered; nothing is sent on the wire. The client recorded its own timeout or cancellation instead. A 499 spike that matches a latency rise means clients with a fixed timeout are giving up on you, so it belongs in the error budget. ALB's equivalent is 460.", "שניהם. 499 הוא קוד לוג שקיים רק ב-nginx, ומשמעותו שהקליינט סגר את החיבור לפני ש-nginx ענה; שום דבר לא נשלח ברשת. הקליינט רשם במקום זה timeout או ביטול משלו. קפיצה ב-499 שמתאימה לעלייה ב-latency אומרת שקליינטים עם timeout קבוע מוותרים עליך, ולכן היא שייכת ל-error budget. המקביל ב-ALB הוא 460.")
      },
      {
        q: T("When would a server answer 421 Misdirected Request?", "מתי שרת יענה 421 Misdirected Request?"),
        a: T("When a request arrives on a connection that can't serve that host. Typical case: HTTP/2 connection coalescing. The browser reuses a connection opened for a.example.com for b.example.com because the certificate covers both and the IP matches, but the server behind that connection isn't configured for b. 421 tells the client to retry on a fresh connection. Apache also returns 421 when the Host header doesn't match the TLS SNI.", "כשבקשה מגיעה על חיבור שלא יכול לשרת את ה-host הזה. המקרה הטיפוסי: connection coalescing ב-HTTP/2. הדפדפן משתמש בחיבור שנפתח ל-a.example.com גם עבור b.example.com, כי התעודה מכסה את שניהם וה-IP זהה, אבל השרת שמאחורי החיבור לא מוגדר ל-b. הקוד 421 אומר לקליינט לנסות שוב בחיבור חדש. גם Apache מחזיר 421 כשה-header של Host לא תואם ל-SNI של ה-TLS.")
      }
    ],
    quiz: [
      {
        q: T("A mobile client POSTs an order to /v1/orders, which now redirects to /v2/orders. Which status keeps the POST and its body?", "קליינט מובייל שולח POST של הזמנה ל-/v1/orders, שעכשיו מפנה ל-/v2/orders. איזה סטטוס ישמור על ה-POST ועל ה-body?"),
        options: [T("301", "301"), T("302", "302"), T("303", "303"), T("308", "308")],
        answer: 3,
        explain: T("308 (permanent) and 307 (temporary) require the same method and body. 301/302 let clients switch to GET; 303 forces GET.", "308 (קבוע) ו-307 (זמני) מחייבים אותו method ואותו body. 301 ו-302 מאפשרים לקליינט לעבור ל-GET; 303 מכריח GET.")
      },
      {
        q: T("A PUT with If-Match: \"v7\" returns 412. What happened?", "PUT עם If-Match: \"v7\" מחזיר 412. מה קרה?"),
        options: [T("The JSON body was malformed", "ה-JSON ב-body היה פגום"), T("Someone else updated the resource since version v7", "מישהו אחר עדכן את המשאב מאז גרסה v7"), T("The client is not authenticated", "הקליינט לא מזוהה"), T("The server is overloaded", "השרת בעומס")],
        answer: 1,
        explain: T("412 Precondition Failed: the ETag no longer matches. Re-read the resource, merge, retry with the new ETag.", "412 Precondition Failed: ה-ETag כבר לא תואם. קוראים שוב את המשאב, ממזגים, ומנסים שוב עם ה-ETag החדש.")
      },
      {
        q: T("An nginx server block has `return 444;`. What does a curl client see?", "ב-server block של nginx יש `return 444;`. מה רואה קליינט curl?"),
        options: [T("HTTP 444", "HTTP 444"), T("HTTP 400", "HTTP 400"), T("curl: (52) Empty reply from server", "curl: (52) Empty reply from server"), T("HTTP 403", "HTTP 403")],
        answer: 2,
        explain: T("444 is nginx's instruction to close the connection without sending anything; it appears only in nginx's access log.", "444 היא הוראה של nginx לסגור את החיבור בלי לשלוח כלום; הקוד מופיע רק ב-access log של nginx.")
      },
      {
        q: T("A video player can't seek, and the CDN log shows 200 with the full file size for every seek. What's missing?", "נגן וידאו לא מצליח לקפוץ, וב-log של ה-CDN רואים 200 עם גודל הקובץ המלא על כל קפיצה. מה חסר?"),
        options: [T("Range support: the server should answer 206 Partial Content", "תמיכה ב-Range: השרת אמור לענות 206 Partial Content"), T("A 304 Not Modified", "304 Not Modified"), T("A 101 Switching Protocols", "101 Switching Protocols"), T("A 202 Accepted", "202 Accepted")],
        answer: 0,
        explain: T("Seeking sends Range requests. A server or proxy that ignores Range returns 200 and the whole file; a correct one returns 206 with Content-Range.", "קפיצה שולחת בקשות Range. שרת או proxy שמתעלם מ-Range מחזיר 200 ואת כל הקובץ; שרת תקין מחזיר 206 עם Content-Range.")
      }
    ],
    related: ["http-status-errors", "net-errors-by-layer", "net-https-errors", "net-http-tls", "net-proxies-cdn", "pr-api-design", "pr-rate-limiters", "web-perf-static-sites"]
  });

  /* ---------------------------------------------------------------- shared <pre> blocks, lesson 2 */
  const PRE_GRPC_WIRE = `<pre># a FAILED gRPC call, as an HTTP proxy sees it (trailers-only response)
:status: 200
content-type: application/grpc
grpc-status: 5
grpc-message: cart%2042%20not%20found          # percent-encoded
grpc-status-details-bin: CAUSEmNhcnQgNDIgbm90IGZvdW5k...   # google.rpc.Status, base64

$ grpcurl -plaintext -d '{"id":"42"}' localhost:50051 shop.v1.Cart/Get
ERROR:
  Code: NotFound
  Message: cart 42 not found

# a gRPC client that reached an HTML error page instead of a gRPC server (grpc-go):
rpc error: code = Unavailable desc = unexpected HTTP status code received from server: 502 (Bad Gateway);
  transport: received unexpected content-type "text/html"

# Envoy: log the gRPC status next to the HTTP one
"%RESPONSE_CODE% %GRPC_STATUS% %RESPONSE_FLAGS% %UPSTREAM_HOST%"
200 NOT_FOUND - 10.0.4.12:50051</pre>`;

  const PRE_GOAWAY = `<pre># what clients print when they meet these frames
Go:     http2: server sent GOAWAY and closed the connection; LastStreamID=1999, ErrCode=NO_ERROR, debug=""
Go:     stream error: stream ID 7; PROTOCOL_ERROR; received from peer
gRPC:   rpc error: code = Unavailable desc = closing transport due to: connection error:
          desc = "error reading from server: EOF", received prior goaway: code: ENHANCE_YOUR_CALM, debug data: "too_many_pings"
curl:   curl: (92) HTTP/2 stream 1 was not closed cleanly: PROTOCOL_ERROR (err 1)
Chrome: net::ERR_HTTP2_PROTOCOL_ERROR

$ nghttp -nv https://api.example.com/ 2&gt;&amp;1 | grep -E 'GOAWAY|RST_STREAM'
[  0.120] recv GOAWAY frame &lt;length=8, flags=0x00, stream_id=0&gt;
          (last_stream_id=1, error_code=NO_ERROR(0x00), opaque_data(0)=[])</pre>`;

  const PRE_WS = `<pre>// browser: always log all three
ws.onclose = (e) =&gt; console.log(e.code, e.reason, e.wasClean);
// 1006 "" false   -&gt; TCP died with no close frame (idle timeout, proxy, network)
// 1001 "" true    -&gt; server going away (deploy) or the tab navigated away
// 4001 "token expired" true -&gt; your app's own code

# nginx / ingress-nginx: idle WebSockets are cut after proxy_read_timeout (60 s default)
location /ws/ {
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 3600s;
}
# Kubernetes ingress-nginx annotation
nginx.ingress.kubernetes.io/proxy-read-timeout: "3600"
# AWS ALB: idle timeout 60 s default (1-4000 s)
aws elbv2 modify-load-balancer-attributes --load-balancer-arn $ALB \\
  --attributes Key=idle_timeout.timeout_seconds,Value=300</pre>`;

  const PRE_SMTP = `<pre># Postfix log: the bounce reason is the remote server's reply, verbatim
postfix/smtp[2211]: 4F1A2: to=&lt;dana@example.org&gt;, relay=mx.example.org[198.51.100.7]:25,
  dsn=5.1.1, status=bounced (host mx.example.org[198.51.100.7] said: 550 5.1.1
  &lt;dana@example.org&gt;: Recipient address rejected: User unknown (in reply to RCPT TO command))
postfix/smtp[2214]: 9C0B3: to=&lt;ops@example.net&gt;, dsn=4.7.1, status=deferred
  (host mx.example.net said: 450 4.7.1 Greylisted, try again in 5 minutes)

$ postqueue -p | tail -1                     # how much is stuck in the queue
-- 1820 Kbytes in 214 Requests.
$ swaks --to dana@example.org --server mx.example.org --quit-after RCPT   # test one recipient
&lt;** 550 5.1.1 &lt;dana@example.org&gt;: Recipient address rejected: User unknown</pre>`;

  /* ================================================================== 2 */
  INFRA.lessons.push({
    id: "grpc-http2-websocket-codes",
    track: "networking",
    order: 156,
    icon: "📡",
    level: 3,
    minutes: 20,
    title: T("Beyond HTTP status: gRPC, HTTP/2, HTTP/3, WebSocket and SMTP codes", "מעבר לקודי HTTP: קודים של gRPC, HTTP/2, HTTP/3, WebSocket ו-SMTP"),
    tldr: T(
      "Every protocol on top of (or next to) HTTP has its own error vocabulary. gRPC puts a status 0-16 in a grpc-status trailer, so a failed call usually shows HTTP 200 in proxy logs. HTTP/2 and HTTP/3 kill streams and connections with RST_STREAM / GOAWAY codes (REFUSED_STREAM and GOAWAY are safe to retry). WebSockets end with close codes, where 1006 means the TCP connection simply died. SMTP replies with 2xx/4xx/5xx, where 4xx means 'try later' and 5xx means 'bounce'.",
      "לכל פרוטוקול שיושב מעל HTTP (או לידו) יש אוצר מילים משלו לשגיאות. gRPC שם status בין 0 ל-16 ב-trailer בשם grpc-status, ולכן קריאה שנכשלה בדרך כלל מופיעה כ-HTTP 200 בלוגים של ה-proxy. HTTP/2 ו-HTTP/3 הורגים streams וחיבורים עם קודים ב-RST_STREAM וב-GOAWAY (על REFUSED_STREAM ועל GOAWAY בטוח לעשות retry). חיבורי WebSocket נגמרים עם close codes, ו-1006 אומר שחיבור ה-TCP פשוט מת. SMTP עונה 2xx, 4xx או 5xx, כש-4xx אומר 'נסה אחר כך' ו-5xx אומר 'bounce'."
    ),
    analogy: T(
      "HTTP status is the envelope; these codes are the letter inside. A courier (the HTTP proxy) can report 'delivered, 200' while the letter says 'your request was rejected, code 7'. HTTP/2 codes are the courier's radio calls: 'stop that one parcel' (RST_STREAM) or 'I'm closing the depot, take the rest elsewhere' (GOAWAY). A WebSocket close code is how a phone call ended: polite goodbye (1000), 'I'm leaving' (1001), or the line just went dead (1006).",
      "קוד ה-HTTP הוא המעטפה; הקודים האלה הם המכתב שבפנים. השליח (ה-proxy של HTTP) יכול לדווח 'נמסר, 200' כשבמכתב כתוב 'הבקשה שלך נדחתה, קוד 7'. הקודים של HTTP/2 הם קריאות הקשר של השליח: 'תעצור את החבילה הזו' (RST_STREAM) או 'אני סוגר את המחסן, את השאר תיקח ממקום אחר' (GOAWAY). close code של WebSocket הוא הדרך שבה נגמרה שיחת טלפון: פרידה מנומסת (1000), 'אני הולך' (1001), או שהקו פשוט מת (1006)."
    ),
    sections: [
      {
        h: T("gRPC status codes 0-16, and which ones to retry", "קודי הסטטוס של gRPC מ-0 עד 16, ועל אילו עושים retry"),
        body: T(
          `<p>Retry configuration, deadlines and hedging are in lesson <strong>net-grpc-production</strong>. This is the full code table, with who usually produces each code (the gRPC library itself or your handler):</p>
<table>
<tr><th>#</th><th>Code</th><th>Typical cause</th><th>Retry?</th></tr>
<tr><td>0</td><td>OK</td><td>Success</td><td>-</td></tr>
<tr><td>1</td><td>CANCELLED</td><td>The caller cancelled (context cancelled, user left, upstream gave up)</td><td>No</td></tr>
<tr><td>2</td><td>UNKNOWN</td><td>Server handler threw an exception it didn't map; or the response had no grpc-status</td><td>No: fix the mapping</td></tr>
<tr><td>3</td><td>INVALID_ARGUMENT</td><td>Bad input, regardless of state</td><td>No</td></tr>
<tr><td>4</td><td>DEADLINE_EXCEEDED</td><td>Deadline passed. The server may still have finished the work</td><td>Only if idempotent and budget remains</td></tr>
<tr><td>5</td><td>NOT_FOUND</td><td>Entity missing</td><td>No</td></tr>
<tr><td>6</td><td>ALREADY_EXISTS</td><td>Create of something that exists</td><td>No (for idempotent creates, treat as success)</td></tr>
<tr><td>7</td><td>PERMISSION_DENIED</td><td>Authenticated, not allowed</td><td>No</td></tr>
<tr><td>8</td><td>RESOURCE_EXHAUSTED</td><td>Quota or rate limit; also a message over the size limit (4 MB default receive)</td><td>Backoff for quota; never for "message too large"</td></tr>
<tr><td>9</td><td>FAILED_PRECONDITION</td><td>System not in the required state (e.g. directory not empty)</td><td>No, until the state is fixed</td></tr>
<tr><td>10</td><td>ABORTED</td><td>Concurrency conflict, transaction aborted</td><td>Yes, but redo the whole read-modify-write</td></tr>
<tr><td>11</td><td>OUT_OF_RANGE</td><td>Past the valid range (read past EOF)</td><td>No</td></tr>
<tr><td>12</td><td>UNIMPLEMENTED</td><td>Method not found on the server: wrong version deployed, or a proxy routed to the wrong service</td><td>No</td></tr>
<tr><td>13</td><td>INTERNAL</td><td>Broken invariant: protobuf parse error, flow-control violation</td><td>No (usually)</td></tr>
<tr><td>14</td><td>UNAVAILABLE</td><td>Transient: connection refused, server shutting down (GOAWAY), keepalive watchdog fired</td><td><strong>Yes</strong>, with backoff: the retryable code</td></tr>
<tr><td>15</td><td>DATA_LOSS</td><td>Unrecoverable corruption</td><td>No: page someone</td></tr>
<tr><td>16</td><td>UNAUTHENTICATED</td><td>Missing or expired credentials</td><td>Refresh credentials once</td></tr>
</table>
<p>The three that confuse people: <strong>FAILED_PRECONDITION</strong> (don't retry until someone fixes the state), <strong>ABORTED</strong> (retry the whole transaction), <strong>UNAVAILABLE</strong> (retry the same call).</p>
<blockquote>⚠️ Production tip: returning <code>UNKNOWN</code> or <code>INTERNAL</code> for every error makes every alert look like a bug and every retry policy useless. Map domain errors to the right code in one interceptor, and alert separately on 13/15 (bugs, data) vs 14 (capacity, deploys).</blockquote>`,
          `<p>הגדרות retry, deadlines ו-hedging נמצאות בשיעור <strong>net-grpc-production</strong>. כאן הטבלה המלאה של הקודים, עם מי שבדרך כלל מייצר כל קוד (ספריית gRPC עצמה או ה-handler שלך):</p>
<table>
<tr><th>#</th><th>קוד</th><th>סיבה נפוצה</th><th>retry?</th></tr>
<tr><td>0</td><td>OK</td><td>הצלחה</td><td>-</td></tr>
<tr><td>1</td><td>CANCELLED</td><td>הקורא ביטל (context בוטל, המשתמש הלך, ה-upstream ויתר)</td><td>לא</td></tr>
<tr><td>2</td><td>UNKNOWN</td><td>ה-handler בשרת זרק exception שלא מופה; או שבתשובה לא היה grpc-status</td><td>לא: מתקנים את המיפוי</td></tr>
<tr><td>3</td><td>INVALID_ARGUMENT</td><td>קלט שגוי, בלי קשר למצב המערכת</td><td>לא</td></tr>
<tr><td>4</td><td>DEADLINE_EXCEEDED</td><td>ה-deadline עבר. ייתכן שהשרת בכל זאת סיים את העבודה</td><td>רק אם הפעולה idempotent ונשאר תקציב</td></tr>
<tr><td>5</td><td>NOT_FOUND</td><td>הישות חסרה</td><td>לא</td></tr>
<tr><td>6</td><td>ALREADY_EXISTS</td><td>יצירה של משהו שכבר קיים</td><td>לא (ביצירה idempotent, להתייחס כהצלחה)</td></tr>
<tr><td>7</td><td>PERMISSION_DENIED</td><td>מזוהה, אבל אין הרשאה</td><td>לא</td></tr>
<tr><td>8</td><td>RESOURCE_EXHAUSTED</td><td>quota או rate limit; גם הודעה מעל מגבלת הגודל (4 MB כברירת מחדל בקבלה)</td><td>backoff כשמדובר ב-quota; אף פעם לא על "message too large"</td></tr>
<tr><td>9</td><td>FAILED_PRECONDITION</td><td>המערכת לא במצב הנדרש (למשל תיקייה לא ריקה)</td><td>לא, עד שמתקנים את המצב</td></tr>
<tr><td>10</td><td>ABORTED</td><td>התנגשות concurrency, transaction שבוטלה</td><td>כן, אבל מבצעים מחדש את כל ה-read-modify-write</td></tr>
<tr><td>11</td><td>OUT_OF_RANGE</td><td>מעבר לטווח החוקי (קריאה אחרי סוף הקובץ)</td><td>לא</td></tr>
<tr><td>12</td><td>UNIMPLEMENTED</td><td>ה-method לא קיים בשרת: נפרסה גרסה לא נכונה, או ש-proxy ניתב לשירות הלא נכון</td><td>לא</td></tr>
<tr><td>13</td><td>INTERNAL</td><td>הנחת יסוד נשברה: שגיאת פרסור של protobuf, הפרה של flow control</td><td>לא (בדרך כלל)</td></tr>
<tr><td>14</td><td>UNAVAILABLE</td><td>זמני: connection refused, שרת שנסגר (GOAWAY), ה-keepalive watchdog נורה</td><td><strong>כן</strong>, עם backoff: זה הקוד שעושים עליו retry</td></tr>
<tr><td>15</td><td>DATA_LOSS</td><td>השחתה שאי אפשר לשחזר</td><td>לא: מעירים מישהו</td></tr>
<tr><td>16</td><td>UNAUTHENTICATED</td><td>credentials חסרים או שפג תוקפם</td><td>מרעננים credentials פעם אחת</td></tr>
</table>
<p>שלושת הקודים שמבלבלים אנשים: <strong>FAILED_PRECONDITION</strong> (לא עושים retry עד שמישהו מתקן את המצב), <strong>ABORTED</strong> (חוזרים על כל ה-transaction), <strong>UNAVAILABLE</strong> (חוזרים על אותה קריאה).</p>
<blockquote>⚠️ טיפ לפרודקשן: להחזיר <code>UNKNOWN</code> או <code>INTERNAL</code> על כל שגיאה גורם לכל התראה להיראות כמו באג, ולכל מדיניות retry להיות חסרת תועלת. תמפה שגיאות domain לקוד הנכון ב-interceptor אחד, ותגדיר התראות נפרדות על 13 ו-15 (באגים, data) לעומת 14 (קיבולת, deploys).</blockquote>`
        )
      },
      {
        h: T("Why a failed gRPC call shows HTTP 200, and gateway mappings", "למה קריאת gRPC שנכשלה מופיעה כ-HTTP 200, ומיפויים ב-gateways"),
        body: T(
          `<p>A gRPC response is an HTTP/2 response with <code>:status 200</code> and <code>content-type: application/grpc</code>. The real result travels in <strong>trailers</strong> at the end: <code>grpc-status</code> and <code>grpc-message</code>. If the call fails before any message, the server sends a <em>trailers-only</em> response: one HEADERS frame with 200 and the grpc-status. So an HTTP-level access log or an LB metric counts a failed RPC as a success.</p>
${PRE_GRPC_WIRE}
<table>
<tr><th>Direction</th><th>Rule</th></tr>
<tr><td>HTTP to gRPC (client side, official gRPC doc)</td><td>Only when the response has <strong>no</strong> grpc-status: 400 → INTERNAL, 401 → UNAUTHENTICATED, 403 → PERMISSION_DENIED, 404 → UNIMPLEMENTED, 429/502/503/504 → UNAVAILABLE, anything else (even 200) → UNKNOWN</td></tr>
<tr><td>gRPC to HTTP (grpc-gateway, Google APIs)</td><td>OK 200, INVALID_ARGUMENT/FAILED_PRECONDITION/OUT_OF_RANGE 400, UNAUTHENTICATED 401, PERMISSION_DENIED 403, NOT_FOUND 404, ALREADY_EXISTS/ABORTED 409, RESOURCE_EXHAUSTED 429, CANCELLED 499, UNKNOWN/INTERNAL/DATA_LOSS 500, UNIMPLEMENTED 501, UNAVAILABLE 503, DEADLINE_EXCEEDED 504</td></tr>
<tr><td>Envoy local replies</td><td>When Envoy itself fails a gRPC request (no healthy upstream, overflow), it answers trailers-only: HTTP 200 + a grpc-status derived from its HTTP error (503 → 14 UNAVAILABLE)</td></tr>
</table>
<p>Note the asymmetry: the official doc says the HTTP-to-gRPC table is <em>not</em> to be used by servers, and the mappings are neither symmetric nor 1-to-1. A 404 from an ingress (wrong path) becomes UNIMPLEMENTED in the client, which sends you looking for a missing method when the real problem is routing.</p>
<blockquote>💡 Real world: dashboards built on ALB or ingress 5xx counts show 0% errors for a gRPC service that fails 20% of calls. Measure gRPC with <code>grpc_server_handled_total{grpc_code!="OK"}</code> (go-grpc-prometheus style), the mesh's gRPC status metrics, or Envoy's <code>%GRPC_STATUS%</code> in access logs.</blockquote>`,
          `<p>תשובת gRPC היא תשובת HTTP/2 עם <code>:status 200</code> ו-<code>content-type: application/grpc</code>. התוצאה האמיתית עוברת ב-<strong>trailers</strong> בסוף: <code>grpc-status</code> ו-<code>grpc-message</code>. אם הקריאה נכשלת לפני שנשלחה הודעה כלשהי, השרת שולח תשובת <em>trailers-only</em>: frame אחד של HEADERS עם 200 ועם ה-grpc-status. לכן access log ברמת HTTP או מטריקה של LB סופרים RPC שנכשל כהצלחה.</p>
${PRE_GRPC_WIRE}
<table>
<tr><th>כיוון</th><th>הכלל</th></tr>
<tr><td>מ-HTTP ל-gRPC (בצד הקליינט, המסמך הרשמי של gRPC)</td><td>רק כשבתשובה <strong>אין</strong> grpc-status: 400 = INTERNAL, 401 = UNAUTHENTICATED, 403 = PERMISSION_DENIED, 404 = UNIMPLEMENTED, 429/502/503/504 = UNAVAILABLE, וכל השאר (אפילו 200) = UNKNOWN</td></tr>
<tr><td>מ-gRPC ל-HTTP (grpc-gateway, Google APIs)</td><td>OK 200, INVALID_ARGUMENT/FAILED_PRECONDITION/OUT_OF_RANGE 400, UNAUTHENTICATED 401, PERMISSION_DENIED 403, NOT_FOUND 404, ALREADY_EXISTS/ABORTED 409, RESOURCE_EXHAUSTED 429, CANCELLED 499, UNKNOWN/INTERNAL/DATA_LOSS 500, UNIMPLEMENTED 501, UNAVAILABLE 503, DEADLINE_EXCEEDED 504</td></tr>
<tr><td>תשובות מקומיות של Envoy</td><td>כש-Envoy עצמו מכשיל בקשת gRPC (אין upstream תקין, overflow), הוא עונה trailers-only: HTTP 200 ועוד grpc-status שנגזר משגיאת ה-HTTP שלו (503 הופך ל-14 UNAVAILABLE)</td></tr>
</table>
<p>שים לב לחוסר הסימטריה: המסמך הרשמי אומר ששרתים <em>לא</em> אמורים להשתמש בטבלה של HTTP ל-gRPC, ושהמיפויים לא סימטריים ולא אחד-לאחד. 404 מ-ingress (path שגוי) הופך אצל הקליינט ל-UNIMPLEMENTED, ושולח אותך לחפש method חסר כשהבעיה האמיתית היא ניתוב.</p>
<blockquote>💡 מהשטח: דשבורדים שבנויים על ספירת 5xx של ALB או של ingress מראים 0% שגיאות לשירות gRPC שנכשל ב-20% מהקריאות. מודדים gRPC עם <code>grpc_server_handled_total{grpc_code!="OK"}</code> (בסגנון go-grpc-prometheus), עם מטריקות ה-gRPC status של ה-mesh, או עם <code>%GRPC_STATUS%</code> של Envoy ב-access logs.</blockquote>`
        )
      },
      {
        h: T("HTTP/2 and HTTP/3 error codes: RST_STREAM, GOAWAY and deploys", "קודי שגיאה של HTTP/2 ו-HTTP/3: RST_STREAM, GOAWAY ו-deploys"),
        body: T(
          `<p>HTTP/2 multiplexes many requests (streams) on one TCP connection. <strong>RST_STREAM</strong> kills one stream; <strong>GOAWAY</strong> tells the peer "no new streams on this connection; I processed up to stream N". Streams above N were never processed, so they are <strong>safe to retry</strong> on a new connection, even POSTs. Codes (RFC 9113):</p>
<table>
<tr><th>Hex</th><th>Name</th><th>What it usually means in production</th></tr>
<tr><td>0x0</td><td>NO_ERROR</td><td>Graceful: GOAWAY on deploy, max connection age, nginx <code>keepalive_requests</code> (1000) reached</td></tr>
<tr><td>0x1</td><td>PROTOCOL_ERROR</td><td>Invalid frames or headers: a proxy forwarding <code>Connection:</code>/<code>Keep-Alive</code> headers in h2, uppercase header names, bad pseudo-headers. Chrome shows ERR_HTTP2_PROTOCOL_ERROR</td></tr>
<tr><td>0x2</td><td>INTERNAL_ERROR</td><td>The peer hit a bug or crashed mid-stream</td></tr>
<tr><td>0x3</td><td>FLOW_CONTROL_ERROR</td><td>Window rules broken (implementation bug)</td></tr>
<tr><td>0x4 / 0x5 / 0x6</td><td>SETTINGS_TIMEOUT / STREAM_CLOSED / FRAME_SIZE_ERROR</td><td>Implementation bugs or mismatched limits</td></tr>
<tr><td>0x7</td><td>REFUSED_STREAM</td><td>Not processed (e.g. over <code>MAX_CONCURRENT_STREAMS</code>): safe to retry</td></tr>
<tr><td>0x8</td><td>CANCEL</td><td>Client no longer wants it (user navigated away, gRPC CANCELLED)</td></tr>
<tr><td>0x9</td><td>COMPRESSION_ERROR</td><td>HPACK state broken: the whole connection dies</td></tr>
<tr><td>0xa</td><td>CONNECT_ERROR</td><td>A CONNECT tunnel through the proxy failed</td></tr>
<tr><td>0xb</td><td>ENHANCE_YOUR_CALM</td><td>"You're abusive": too many pings (gRPC <code>too_many_pings</code>), too many resets (Rapid Reset defences)</td></tr>
<tr><td>0xc</td><td>INADEQUATE_SECURITY</td><td>TLS version or cipher below what h2 requires</td></tr>
<tr><td>0xd</td><td>HTTP_1_1_REQUIRED</td><td>Retry over HTTP/1.1 (e.g. servers that need TLS renegotiation for a client certificate)</td></tr>
</table>
${PRE_GOAWAY}
<p><strong>HTTP/3</strong> (RFC 9114) has its own codes from 0x100: <code>H3_NO_ERROR</code>, <code>H3_INTERNAL_ERROR</code>, <code>H3_EXCESSIVE_LOAD</code>, <code>H3_REQUEST_REJECTED</code> (not processed, safe to retry, like REFUSED_STREAM), <code>H3_REQUEST_CANCELLED</code>, <code>H3_VERSION_FALLBACK</code> (retry over HTTP/1.1 or HTTP/2). Underneath, QUIC can also just stop on its <strong>idle timeout</strong> with no packet at all. Chrome reports QUIC trouble as ERR_QUIC_PROTOCOL_ERROR and normally falls back to TCP.</p>
<blockquote>⚠️ Production tip: a burst of errors on every deploy usually means the server closes connections without GOAWAY (hard kill) or clients ignore it. Proper shutdown: fail readiness, send GOAWAY (NO_ERROR), let in-flight streams finish, then exit. Rotate long-lived connections on purpose with <code>MAX_CONNECTION_AGE</code> (gRPC) or <code>max_connection_duration</code> (Envoy) so load re-balances.</blockquote>`,
          `<p>HTTP/2 מעביר הרבה בקשות (streams) על חיבור TCP אחד. <strong>RST_STREAM</strong> הורג stream אחד; <strong>GOAWAY</strong> אומר לצד השני "אין streams חדשים על החיבור הזה; טיפלתי עד stream מספר N". ב-streams שמעל N אף אחד לא טיפל, ולכן <strong>בטוח לעשות להם retry</strong> בחיבור חדש, אפילו ל-POST. הקודים (RFC 9113):</p>
<table>
<tr><th>Hex</th><th>שם</th><th>מה זה בדרך כלל אומר בפרודקשן</th></tr>
<tr><td>0x0</td><td>NO_ERROR</td><td>סגירה מסודרת: GOAWAY ב-deploy, max connection age, הגעה ל-<code>keepalive_requests</code> של nginx (1000)</td></tr>
<tr><td>0x1</td><td>PROTOCOL_ERROR</td><td>frames או headers לא תקינים: proxy שמעביר headers של <code>Connection:</code> או <code>Keep-Alive</code> ב-h2, שמות headers באותיות גדולות, pseudo-headers שגויים. ב-Chrome זה ERR_HTTP2_PROTOCOL_ERROR</td></tr>
<tr><td>0x2</td><td>INTERNAL_ERROR</td><td>הצד השני נתקל בבאג או קרס באמצע stream</td></tr>
<tr><td>0x3</td><td>FLOW_CONTROL_ERROR</td><td>הפרה של חוקי ה-window (באג במימוש)</td></tr>
<tr><td>0x4 / 0x5 / 0x6</td><td>SETTINGS_TIMEOUT / STREAM_CLOSED / FRAME_SIZE_ERROR</td><td>באגים במימוש או מגבלות שלא מתואמות</td></tr>
<tr><td>0x7</td><td>REFUSED_STREAM</td><td>לא טופל (למשל מעל <code>MAX_CONCURRENT_STREAMS</code>): בטוח לעשות retry</td></tr>
<tr><td>0x8</td><td>CANCEL</td><td>הקליינט כבר לא צריך את זה (המשתמש עבר דף, CANCELLED של gRPC)</td></tr>
<tr><td>0x9</td><td>COMPRESSION_ERROR</td><td>המצב של HPACK נשבר: כל החיבור מת</td></tr>
<tr><td>0xa</td><td>CONNECT_ERROR</td><td>tunnel של CONNECT דרך ה-proxy נכשל</td></tr>
<tr><td>0xb</td><td>ENHANCE_YOUR_CALM</td><td>"אתה מגזים": יותר מדי pings (<code>too_many_pings</code> של gRPC), יותר מדי resets (הגנות מפני Rapid Reset)</td></tr>
<tr><td>0xc</td><td>INADEQUATE_SECURITY</td><td>גרסת TLS או cipher מתחת למה ש-h2 דורש</td></tr>
<tr><td>0xd</td><td>HTTP_1_1_REQUIRED</td><td>תנסה שוב ב-HTTP/1.1 (למשל שרתים שצריכים TLS renegotiation בשביל תעודת קליינט)</td></tr>
</table>
${PRE_GOAWAY}
<p>ל-<strong>HTTP/3</strong> (RFC 9114) יש קודים משלו, החל מ-0x100: <code>H3_NO_ERROR</code>, <code>H3_INTERNAL_ERROR</code>, <code>H3_EXCESSIVE_LOAD</code>, <code>H3_REQUEST_REJECTED</code> (לא טופל, בטוח ל-retry, כמו REFUSED_STREAM), <code>H3_REQUEST_CANCELLED</code>, <code>H3_VERSION_FALLBACK</code> (לנסות שוב ב-HTTP/1.1 או HTTP/2). מתחת לזה, QUIC יכול גם פשוט להפסיק ב-<strong>idle timeout</strong> בלי לשלוח אף packet. Chrome מדווח על בעיות QUIC כ-ERR_QUIC_PROTOCOL_ERROR ובדרך כלל חוזר ל-TCP.</p>
<blockquote>⚠️ טיפ לפרודקשן: גל שגיאות בכל deploy בדרך כלל אומר שהשרת סוגר חיבורים בלי GOAWAY (הריגה קשה) או שהקליינטים מתעלמים ממנו. כיבוי נכון: מכשילים את ה-readiness, שולחים GOAWAY (NO_ERROR), נותנים ל-streams שבדרך להסתיים, ואז יוצאים. תחליף חיבורים ארוכים בכוונה עם <code>MAX_CONNECTION_AGE</code> (gRPC) או <code>max_connection_duration</code> (Envoy), כדי שהעומס יתאזן מחדש.</blockquote>`
        )
      },
      {
        h: T("WebSocket close codes and the idle-timeout killers", "close codes של WebSocket ומי שהורג חיבורים idle"),
        body: T(
          `<table>
<tr><th>Code</th><th>Name</th><th>Meaning in production</th></tr>
<tr><td>1000</td><td>Normal Closure</td><td>Done, on purpose</td></tr>
<tr><td>1001</td><td>Going Away</td><td>Server shutting down (deploy) or the browser tab navigated away</td></tr>
<tr><td>1002 / 1003</td><td>Protocol error / Unsupported Data</td><td>Bad frames; binary sent to a text-only endpoint</td></tr>
<tr><td>1005</td><td>No Status Rcvd</td><td><strong>Never sent</strong>: a close frame arrived without a code</td></tr>
<tr><td>1006</td><td>Abnormal Closure</td><td><strong>Never sent on the wire</strong>: the local side invents it when TCP dropped with no close frame. Idle timeout at an LB/proxy, network loss, server crash</td></tr>
<tr><td>1007</td><td>Invalid frame payload data</td><td>e.g. invalid UTF-8 in a text frame</td></tr>
<tr><td>1008</td><td>Policy Violation</td><td>Generic "rejected": auth failed, origin not allowed</td></tr>
<tr><td>1009</td><td>Message Too Big</td><td>Over the server's max message size</td></tr>
<tr><td>1010</td><td>Mandatory Ext.</td><td>Client required an extension the server didn't offer</td></tr>
<tr><td>1011</td><td>Internal Error</td><td>Server-side exception</td></tr>
<tr><td>1012 / 1013 / 1014</td><td>Service Restart / Try Again Later / Bad Gateway</td><td>Restarting (reconnect), overloaded (reconnect with backoff), proxy got a bad upstream response</td></tr>
<tr><td>1015</td><td>TLS handshake</td><td>Never sent: TLS failed</td></tr>
<tr><td>3000-3999</td><td>Registered</td><td>Libraries and frameworks, registered with IANA</td></tr>
<tr><td>4000-4999</td><td>Private</td><td>Your app's own codes (e.g. 4001 = token expired)</td></tr>
</table>
<p><strong>Why 1006 is the most common code in your logs</strong>: a WebSocket that's quiet for longer than any hop's idle timeout is silently cut. AWS ALB: 60 s by default; nginx and ingress-nginx: <code>proxy_read_timeout</code> 60 s; NAT gateways and CDNs have their own limits. The fix is an app-level heartbeat (ping every 20-30 s) shorter than the smallest timeout on the path, plus higher timeouts on the proxies:</p>
${PRE_WS}
<blockquote>💡 Real world: "every user reconnects at the same moment after a deploy" is 1001/1012 followed by a thundering herd. Reconnect with exponential backoff <em>and jitter</em> on the client, and drain WebSocket pods gradually. More on scaling WebSockets in pr-realtime-protocols.</blockquote>`,
          `<table>
<tr><th>קוד</th><th>שם</th><th>משמעות בפרודקשן</th></tr>
<tr><td>1000</td><td>Normal Closure</td><td>הסתיים, בכוונה</td></tr>
<tr><td>1001</td><td>Going Away</td><td>השרת נסגר (deploy) או שהטאב בדפדפן עבר דף</td></tr>
<tr><td>1002 / 1003</td><td>Protocol error / Unsupported Data</td><td>frames פגומים; מידע בינארי שנשלח ל-endpoint שמקבל רק טקסט</td></tr>
<tr><td>1005</td><td>No Status Rcvd</td><td><strong>אף פעם לא נשלח</strong>: הגיע close frame בלי קוד</td></tr>
<tr><td>1006</td><td>Abnormal Closure</td><td><strong>אף פעם לא נשלח ברשת</strong>: הצד המקומי ממציא אותו כשחיבור ה-TCP נפל בלי close frame. idle timeout ב-LB או ב-proxy, ניתוק רשת, קריסת שרת</td></tr>
<tr><td>1007</td><td>Invalid frame payload data</td><td>למשל UTF-8 לא תקין ב-frame של טקסט</td></tr>
<tr><td>1008</td><td>Policy Violation</td><td>"נדחה" כללי: האימות נכשל, ה-origin לא מורשה</td></tr>
<tr><td>1009</td><td>Message Too Big</td><td>מעל גודל ההודעה המקסימלי של השרת</td></tr>
<tr><td>1010</td><td>Mandatory Ext.</td><td>הקליינט דרש extension שהשרת לא הציע</td></tr>
<tr><td>1011</td><td>Internal Error</td><td>exception בצד השרת</td></tr>
<tr><td>1012 / 1013 / 1014</td><td>Service Restart / Try Again Later / Bad Gateway</td><td>עולה מחדש (להתחבר שוב), בעומס (להתחבר שוב עם backoff), ה-proxy קיבל תשובה פגומה מה-upstream</td></tr>
<tr><td>1015</td><td>TLS handshake</td><td>אף פעם לא נשלח: ה-TLS נכשל</td></tr>
<tr><td>3000-3999</td><td>Registered</td><td>ספריות ו-frameworks, רשומים ב-IANA</td></tr>
<tr><td>4000-4999</td><td>Private</td><td>הקודים של האפליקציה שלך (למשל 4001 = ה-token פג)</td></tr>
</table>
<p><strong>למה 1006 הוא הקוד הכי נפוץ בלוגים שלך</strong>: WebSocket ששקט יותר זמן מה-idle timeout של אחד ה-hops נחתך בשקט. ב-AWS ALB זה 60 שניות כברירת מחדל; ב-nginx וב-ingress-nginx זה <code>proxy_read_timeout</code> של 60 שניות; ל-NAT gateways ול-CDN-ים יש מגבלות משלהם. התיקון הוא heartbeat ברמת האפליקציה (ping כל 20-30 שניות), קצר מה-timeout הכי קטן בדרך, ועוד timeouts גבוהים יותר ב-proxies:</p>
${PRE_WS}
<blockquote>💡 מהשטח: "כל המשתמשים מתחברים מחדש באותו רגע אחרי deploy" זה 1001 או 1012 ואחריו thundering herd. בקליינט מתחברים מחדש עם exponential backoff <em>ועם jitter</em>, ומרוקנים Pod-ים של WebSocket בהדרגה. עוד על scaling של WebSockets ב-pr-realtime-protocols.</blockquote>`
        )
      },
      {
        h: T("SMTP reply codes: why that email bounced", "קודי תשובה של SMTP: למה המייל הזה חזר"),
        body: T(
          `<p>SMTP (RFC 5321) uses three digits like HTTP, often followed by an <strong>enhanced status code</strong> <code>class.subject.detail</code> (RFC 3463): <code>550 5.1.1</code>. The first digit decides what the sending server does:</p>
<table>
<tr><th>First digit</th><th>Meaning</th><th>What the sender does</th></tr>
<tr><td>2xx</td><td>OK (220 ready, 250 accepted)</td><td>Done</td></tr>
<tr><td>3xx</td><td>Go on (354 "start mail input")</td><td>Send the message body</td></tr>
<tr><td>4xx</td><td><strong>Temporary</strong> failure</td><td>Keep the message queued and retry (Postfix gives up after <code>maximal_queue_lifetime</code>, 5 days by default)</td></tr>
<tr><td>5xx</td><td><strong>Permanent</strong> failure</td><td>Bounce to the sender now (a hard bounce: suppress that address)</td></tr>
</table>
<table>
<tr><th>Reply</th><th>Usual meaning</th></tr>
<tr><td>421 4.7.0</td><td>Service not available / closing; big providers also use 421 4.7.x to rate-limit a sending IP</td></tr>
<tr><td>450 4.2.0 / 450 4.7.1</td><td>Mailbox busy or unavailable now; very often <strong>greylisting</strong> (retry in a few minutes and it passes)</td></tr>
<tr><td>451 4.3.0</td><td>Local error at the receiver (often its DNS or a filter timing out)</td></tr>
<tr><td>452 4.2.2</td><td>Mailbox full / insufficient storage (temporary)</td></tr>
<tr><td>550 5.1.1</td><td>No such user: remove the address</td></tr>
<tr><td>550 5.7.1</td><td>Rejected by policy: blocklisted IP, relay denied, content</td></tr>
<tr><td>550 5.7.26</td><td>Authentication failed (SPF/DKIM/DMARC); Gmail uses it for unauthenticated senders</td></tr>
<tr><td>552 5.2.2</td><td>Mailbox over quota</td></tr>
<tr><td>553 5.1.3</td><td>Bad address syntax</td></tr>
<tr><td>554 5.7.1</td><td>Transaction failed: spam, blocklist, "no SMTP service here"</td></tr>
</table>
${PRE_SMTP}
<blockquote>💡 Real world: a burst of 4xx deferrals is not a bounce, and a 5.7.x storm after a DNS change is almost always SPF/DKIM/DMARC. Check the record the receiver complains about (<code>dig +short TXT _dmarc.example.com</code>) before you open a ticket with the email provider. SPF, DKIM, DMARC and deliverability are in pr-email-sms.</blockquote>`,
          `<p>SMTP (RFC 5321) משתמש בשלוש ספרות כמו HTTP, ולרוב אחריהן בא <strong>enhanced status code</strong> בתבנית <code>class.subject.detail</code> (RFC 3463): <code>550 5.1.1</code>. הספרה הראשונה קובעת מה השרת השולח עושה:</p>
<table>
<tr><th>ספרה ראשונה</th><th>משמעות</th><th>מה השולח עושה</th></tr>
<tr><td>2xx</td><td>תקין (220 מוכן, 250 התקבל)</td><td>סיים</td></tr>
<tr><td>3xx</td><td>תמשיך (354 "start mail input")</td><td>שולח את גוף ההודעה</td></tr>
<tr><td>4xx</td><td>כשל <strong>זמני</strong></td><td>משאיר את ההודעה בתור ומנסה שוב (Postfix מוותר אחרי <code>maximal_queue_lifetime</code>, שהוא 5 ימים כברירת מחדל)</td></tr>
<tr><td>5xx</td><td>כשל <strong>קבוע</strong></td><td>מחזיר bounce לשולח מיד (hard bounce: מכניסים את הכתובת ל-suppression)</td></tr>
</table>
<table>
<tr><th>תשובה</th><th>משמעות נפוצה</th></tr>
<tr><td>421 4.7.0</td><td>השירות לא זמין או נסגר; ספקים גדולים משתמשים ב-421 4.7.x גם כדי להגביל קצב של IP שולח</td></tr>
<tr><td>450 4.2.0 / 450 4.7.1</td><td>תיבת הדואר עסוקה או לא זמינה כרגע; הרבה פעמים זה <strong>greylisting</strong> (ניסיון חוזר אחרי כמה דקות עובר)</td></tr>
<tr><td>451 4.3.0</td><td>שגיאה מקומית אצל המקבל (הרבה פעמים ה-DNS שלו או filter שנתקע ב-timeout)</td></tr>
<tr><td>452 4.2.2</td><td>תיבה מלאה או חוסר באחסון (זמני)</td></tr>
<tr><td>550 5.1.1</td><td>אין משתמש כזה: מוחקים את הכתובת</td></tr>
<tr><td>550 5.7.1</td><td>נדחה בגלל מדיניות: IP ב-blocklist, relay אסור, תוכן</td></tr>
<tr><td>550 5.7.26</td><td>האימות נכשל (SPF, DKIM, DMARC); Gmail משתמש בו לשולחים לא מאומתים</td></tr>
<tr><td>552 5.2.2</td><td>התיבה מעל ה-quota</td></tr>
<tr><td>553 5.1.3</td><td>תחביר כתובת שגוי</td></tr>
<tr><td>554 5.7.1</td><td>ה-transaction נכשלה: spam, blocklist, "אין כאן שירות SMTP"</td></tr>
</table>
${PRE_SMTP}
<blockquote>💡 מהשטח: גל של דחיות 4xx הוא לא bounce, וסערה של 5.7.x אחרי שינוי DNS היא כמעט תמיד SPF, DKIM או DMARC. תבדוק את הרשומה שהמקבל מתלונן עליה (<code>dig +short TXT _dmarc.example.com</code>) לפני שאתה פותח ticket אצל ספק המייל. על SPF, DKIM, DMARC ו-deliverability יש בשיעור pr-email-sms.</blockquote>`
        )
      }
    ],
    diagram: `gRPC   HTTP/2 200 + trailers { grpc-status: 0..16, grpc-message }
       retry: 14 UNAVAILABLE (+4 if idempotent, 8 if quota, 10 = redo txn)
HTTP/2 RST_STREAM(code)  = kill one stream   | GOAWAY(last_id, code) = no new streams
       safe to retry: REFUSED_STREAM, streams > last_id after GOAWAY
HTTP/3 H3_* from 0x100 (H3_REQUEST_REJECTED = safe retry) | QUIC idle timeout = silence
WS     1000 ok | 1001 going away | 1006 TCP died (never on wire) | 1008 policy | 1011 bug
       4000-4999 = your app
SMTP   2xx ok | 4xx retry later (queue) | 5xx bounce now   e.g. 550 5.1.1 user unknown`,
    handsOn: [
      { cmd: "grpcurl -plaintext localhost:50051 list; grpcurl -plaintext -d '{}' localhost:50051 grpc.health.v1.Health/Check", what: T("List services via reflection and call the standard health check; an error prints Code/Message, e.g. Unimplemented if reflection or health isn't registered.", "מציג את השירותים דרך reflection וקורא ל-health check הסטנדרטי; שגיאה מודפסת כ-Code ו-Message, למשל Unimplemented אם reflection או health לא רשומים.") },
      { cmd: "curl -s -o /dev/null --http2 -v https://www.google.com 2>&1 | grep -iE 'HTTP/2|ALPN'", what: T("Confirm a connection really negotiated h2 via ALPN before you blame HTTP/2 error codes.", "מוודא שהחיבור באמת עלה ב-h2 דרך ALPN לפני שאתה מאשים קודי שגיאה של HTTP/2.") },
      { cmd: "nghttp -nv https://nghttp2.org/ 2>&1 | grep -E 'GOAWAY|RST_STREAM|SETTINGS'", what: T("Watch raw HTTP/2 frames (needs nghttp2-client): SETTINGS at start, GOAWAY with its error code at the end.", "רואה frames גולמיים של HTTP/2 (צריך את nghttp2-client): SETTINGS בהתחלה, GOAWAY עם קוד השגיאה בסוף.") },
      { cmd: "websocat -v wss://ws.postman-echo.com/raw", what: T("Open a WebSocket by hand, type messages, then wait idle and see how and when the connection closes.", "פותח WebSocket ידנית, מקליד הודעות, ואז מחכה בלי פעילות ורואה איך ומתי החיבור נסגר.") },
      { cmd: "grep -E 'status=(bounced|deferred)' /var/log/mail.log | grep -oE 'said: [0-9]{3} [0-9]\\.[0-9]+\\.[0-9]+' | sort | uniq -c | sort -rn", what: T("Histogram of SMTP reply codes from a Postfix log: separate temporary (4.x.x) from permanent (5.x.x) failures.", "היסטוגרמה של קודי תשובה של SMTP מלוג של Postfix: מפריד כשלים זמניים (4.x.x) מקבועים (5.x.x).") }
    ],
    mnemonic: T(
      "\"gRPC hides its bad news in the trailer; 14 is the only door you knock on twice. GOAWAY = the rest is safe to resend. 1006 = nobody hung up, the line was cut. SMTP 4 = later, 5 = never.\"",
      "\"gRPC מחביא את החדשות הרעות ב-trailer; 14 היא הדלת היחידה שדופקים עליה פעמיים. GOAWAY = את השאר בטוח לשלוח שוב. 1006 = אף אחד לא ניתק, הקו נחתך. ב-SMTP: 4 = אחר כך, 5 = אף פעם.\""
    ),
    pitfalls: [
      T("Monitoring gRPC services with HTTP 5xx metrics from the LB or ingress: failed RPCs are HTTP 200 with a non-zero grpc-status, so the dashboard shows green during an outage.", "לנטר שירותי gRPC עם מטריקות 5xx של HTTP מה-LB או מה-ingress: RPC-ים שנכשלו הם HTTP 200 עם grpc-status שונה מאפס, אז הדשבורד ירוק בזמן תקלה."),
      T("Retrying every gRPC error: INVALID_ARGUMENT, PERMISSION_DENIED or FAILED_PRECONDITION will fail the same way; only UNAVAILABLE (and DEADLINE_EXCEEDED for idempotent calls) are safe defaults.", "לעשות retry לכל שגיאת gRPC: INVALID_ARGUMENT, PERMISSION_DENIED או FAILED_PRECONDITION ייכשלו בדיוק אותו דבר; רק UNAVAILABLE (ו-DEADLINE_EXCEEDED בקריאות idempotent) הם ברירות מחדל בטוחות."),
      T("Treating WebSocket 1006 as an application bug: it means the TCP connection died without a close frame, usually an idle timeout at an LB or proxy. Add heartbeats.", "להתייחס ל-1006 של WebSocket כבאג באפליקציה: הוא אומר שחיבור ה-TCP מת בלי close frame, בדרך כלל idle timeout ב-LB או ב-proxy. מוסיפים heartbeats."),
      T("Suppressing addresses on 4xx SMTP replies: they are temporary (greylisting, rate limits). Only 5xx hard bounces should go on the suppression list.", "להכניס כתובות ל-suppression על תשובות SMTP של 4xx: הן זמניות (greylisting, rate limits). רק hard bounces של 5xx נכנסים לרשימת ה-suppression.")
    ],
    interview: [
      {
        q: T("Your ingress dashboard shows 0% 5xx, but the payments team says 15% of gRPC calls fail. How is that possible?", "הדשבורד של ה-ingress מראה 0% שגיאות 5xx, אבל צוות התשלומים אומר ש-15% מקריאות ה-gRPC נכשלות. איך זה ייתכן?"),
        a: T("gRPC reports errors in the grpc-status trailer while the HTTP/2 status stays 200 (trailers-only responses for early failures). HTTP-level metrics count them as success. Measure with gRPC-aware metrics: server interceptors (grpc_server_handled_total by grpc_code), mesh gRPC metrics, or Envoy's %GRPC_STATUS% in access logs, and alert on non-OK codes by class.", "gRPC מדווח על שגיאות ב-trailer של grpc-status בזמן שה-status של HTTP/2 נשאר 200 (תשובות trailers-only לכשלים מוקדמים). מטריקות ברמת HTTP סופרות אותן כהצלחה. מודדים עם מטריקות שמבינות gRPC: interceptors בשרת (grpc_server_handled_total לפי grpc_code), מטריקות gRPC של ה-mesh, או %GRPC_STATUS% של Envoy ב-access logs, ומגדירים התראות על קודים שאינם OK לפי סוג.")
      },
      {
        q: T("Why is it safe to retry a POST that was on a connection that received GOAWAY, but not one that timed out?", "למה בטוח לעשות retry ל-POST שהיה על חיבור שקיבל GOAWAY, אבל לא ל-POST שנגמר ב-timeout?"),
        a: T("GOAWAY carries the last stream ID the server processed; any stream with a higher ID was guaranteed not processed, so resending it can't duplicate work. The same goes for REFUSED_STREAM and H3_REQUEST_REJECTED. A timeout gives no such guarantee: the server may have completed the POST, so retrying needs an idempotency key.", "GOAWAY כולל את ה-ID של ה-stream האחרון שהשרת טיפל בו; כל stream עם ID גבוה יותר מובטח שלא טופל, אז שליחה חוזרת לא תשכפל עבודה. אותו דבר נכון ל-REFUSED_STREAM ול-H3_REQUEST_REJECTED. timeout לא נותן שום הבטחה כזו: ייתכן שהשרת השלים את ה-POST, ולכן retry דורש idempotency key.")
      },
      {
        q: T("Users' chat connections drop every 60 seconds with close code 1006. What's going on?", "חיבורי הצ'אט של המשתמשים נופלים כל 60 שניות עם close code 1006. מה קורה?"),
        a: T("1006 is generated locally when the TCP connection closes without a WebSocket close frame. A 60 s cadence matches the default idle timeout of AWS ALB and nginx proxy_read_timeout. The connection is quiet, a proxy cuts it. Fix: app-level ping/pong every 20-30 s, raise the proxy/LB idle timeouts, and reconnect with backoff and jitter.", "1006 נוצר מקומית כשחיבור ה-TCP נסגר בלי close frame של WebSocket. קצב של 60 שניות מתאים ל-idle timeout שהוא ברירת המחדל ב-AWS ALB ול-proxy_read_timeout של nginx. החיבור שקט, ו-proxy חותך אותו. התיקון: ping/pong ברמת האפליקציה כל 20-30 שניות, הגדלת ה-idle timeouts ב-proxy וב-LB, וחיבור מחדש עם backoff ו-jitter.")
      }
    ],
    quiz: [
      {
        q: T("Which gRPC status is the standard 'transient, retry with backoff' code?", "איזה status של gRPC הוא הקוד הסטנדרטי של 'זמני, תעשה retry עם backoff'?"),
        options: [T("13 INTERNAL", "13 INTERNAL"), T("9 FAILED_PRECONDITION", "9 FAILED_PRECONDITION"), T("14 UNAVAILABLE", "14 UNAVAILABLE"), T("2 UNKNOWN", "2 UNKNOWN")],
        answer: 2,
        explain: T("UNAVAILABLE covers connection failures, server shutdown and GOAWAY; the gRPC docs describe it as most likely transient.", "UNAVAILABLE מכסה כשלי חיבור, כיבוי שרת ו-GOAWAY; התיעוד של gRPC מתאר אותו כזמני ברוב המקרים.")
      },
      {
        q: T("A gRPC client gets an HTML 404 page from a misrouted ingress (no grpc-status). Which code does the client report?", "קליינט gRPC מקבל דף HTML של 404 מ-ingress שניתב לא נכון (בלי grpc-status). איזה קוד הקליינט ידווח?"),
        options: [T("NOT_FOUND", "NOT_FOUND"), T("UNIMPLEMENTED", "UNIMPLEMENTED"), T("UNAVAILABLE", "UNAVAILABLE"), T("INTERNAL", "INTERNAL")],
        answer: 1,
        explain: T("The official HTTP-to-gRPC mapping turns 404 into UNIMPLEMENTED, which can mislead you into hunting for a missing method.", "המיפוי הרשמי מ-HTTP ל-gRPC הופך 404 ל-UNIMPLEMENTED, וזה עלול להטעות אותך לחפש method חסר.")
      },
      {
        q: T("Which WebSocket close code is never sent in a close frame?", "איזה close code של WebSocket אף פעם לא נשלח בתוך close frame?"),
        options: [T("1000", "1000"), T("1001", "1001"), T("1008", "1008"), T("1006", "1006")],
        answer: 3,
        explain: T("1006 (like 1005 and 1015) is reserved for the local side to report that the connection ended abnormally, with no close frame.", "1006 (כמו 1005 ו-1015) שמור לצד המקומי, כדי לדווח שהחיבור הסתיים בצורה חריגה בלי close frame.")
      },
      {
        q: T("Your Postfix log shows 'status=deferred ... 450 4.7.1 Greylisted'. What should you do?", "בלוג של Postfix מופיע 'status=deferred ... 450 4.7.1 Greylisted'. מה עושים?"),
        options: [T("Nothing special: the message stays queued and the retry will usually pass", "שום דבר מיוחד: ההודעה נשארת בתור והניסיון החוזר בדרך כלל יעבור"), T("Remove the recipient from the list immediately", "להוריד את הנמען מהרשימה מיד"), T("Rotate the DKIM key", "להחליף את מפתח ה-DKIM"), T("Change the MX record", "לשנות את רשומת ה-MX")],
        answer: 0,
        explain: T("4xx is temporary. Greylisting deliberately defers the first attempt; a proper MTA retries a few minutes later and gets through.", "4xx זמני. greylisting דוחה בכוונה את הניסיון הראשון; MTA תקין מנסה שוב אחרי כמה דקות ועובר.")
      }
    ],
    related: ["net-grpc-production", "pr-http-versions", "pr-realtime-protocols", "pr-email-sms", "http-status-errors", "http-status-codes-complete", "net-tcp-deep", "pr-idempotency"]
  });

  /* ---------------------------------------------------------------- shared <pre> blocks, lesson 3 */
  const PRE_SS = `<pre>$ ss -s
Total: 31884
TCP:   30512 (estab 1204, closed 1290, orphaned 12, timewait 1281)

# one-line histogram of TCP states (ss prints CLOSE-WAIT, netstat prints CLOSE_WAIT)
$ ss -tan | awk 'NR&gt;1 {print $1}' | sort | uniq -c | sort -rn
  28011 CLOSE-WAIT
   1281 TIME-WAIT
   1204 ESTAB
     16 LISTEN

# which peer, and which process, owns the CLOSE-WAIT sockets
$ ss -tanp state close-wait | awk 'NR&gt;1 {print $4}' | sort | uniq -c | sort -rn | head -3
  27990 52.94.236.248:443
$ ss -tanp state close-wait | head -2
Recv-Q Send-Q Local Address:Port  Peer Address:Port  Process
1      0      10.0.3.15:48122     52.94.236.248:443  users:(("payments",pid=1,fd=4087))

# LISTEN sockets: Recv-Q = waiting in the accept queue, Send-Q = backlog size
$ ss -ltn 'sport = :8080'
State  Recv-Q Send-Q Local Address:Port
LISTEN 129    128    0.0.0.0:8080          &lt;- accept queue full: the app isn't accepting
$ nstat -az TcpExtListenOverflows TcpExtListenDrops</pre>`;

  const PRE_ERRNO = `<pre># look up any errno number or name
$ python3 -c 'import errno, os; print(errno.errorcode[24], "=", os.strerror(24))'
EMFILE = Too many open files
$ errno 99          # from moreutils; 'errno -l' lists them all
EADDRNOTAVAIL 99 Cannot assign requested address

# EMFILE: per-process limit vs what's open
$ cat /proc/$(pgrep -o payments)/limits | grep 'open files'
Max open files            65536                65536                files
$ ls /proc/$(pgrep -o payments)/fd | wc -l
65531
# ENFILE: system-wide (allocated, free, max)
$ cat /proc/sys/fs/file-nr
1203776	0	9223372036854775807
# ENOBUFS on a busy node: the neighbour (ARP) table is full
$ dmesg | grep -i 'neighbour table overflow'
$ sysctl net.ipv4.neigh.default.gc_thresh3</pre>`;

  const PRE_ICMP = `<pre>$ sudo tcpdump -ni any 'icmp or icmp6'
IP 10.20.0.1 &gt; 10.0.1.20: ICMP 10.20.0.5 unreachable - need to frag (mtu 1400), length 556
IP 10.0.9.1 &gt; 10.0.1.20: ICMP host 10.0.9.9 unreachable - admin prohibited filter, length 68
IP 10.0.3.7 &gt; 10.0.1.20: ICMP 10.0.3.7 udp port 5353 unreachable, length 36
IP 172.16.0.1 &gt; 10.0.1.20: ICMP time exceeded in-transit, length 36
IP6 fe80::1 &gt; 2001:db8::20: ICMP6, packet too big, mtu 1280, length 1240

# iptables REJECT chooses which ICMP the client gets (and so which errno)
iptables -A INPUT -p tcp --dport 5432 -j REJECT                              # icmp-port-unreachable -&gt; ECONNREFUSED
iptables -A INPUT -p tcp --dport 5432 -j REJECT --reject-with tcp-reset      # RST -&gt; ECONNREFUSED
iptables -A INPUT -p tcp --dport 5432 -j REJECT --reject-with icmp-admin-prohibited   # type 3 code 13 -&gt; EHOSTUNREACH
iptables -A INPUT -p tcp --dport 5432 -j DROP                                # silence -&gt; ETIMEDOUT</pre>`;

  const PRE_DNS = `<pre>$ dig @1.1.1.1 dnssec-failed.org A
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: SERVFAIL, id: 31012
;; OPT PSEUDOSECTION:
; EDNS: version: 0, flags:; udp: 1232
; EDE: 9 (DNSKEY Missing): (no SEP matching the DS found for dnssec-failed.org.)

# no dig? DNS-over-HTTPS JSON shows the same thing
$ curl -s -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=dnssec-failed.org&amp;type=A'
{"Status":2, ... "Comment":["EDE(9): DNSKEY Missing no SEP matching the DS found for dnssec-failed.org."]}
#  "Status":2 = SERVFAIL, 3 = NXDOMAIN, 0 = NOERROR

# NODATA: status NOERROR but ANSWER: 0 (the name exists, this type doesn't)
$ dig +noall +comments +answer example.com AAAA | grep -E 'status|ANSWER'</pre>`;

  const PRE_BROWSER = `<pre>// DevTools console for a CORS failure. The server may have answered 200!
Access to fetch at 'https://api.example.com/orders' from origin 'https://app.example.com'
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
TypeError: Failed to fetch          // in JS: response.status is 0 / the promise rejects

# reproduce the preflight from a shell and look for the CORS headers
$ curl -s -o /dev/null -D - -X OPTIONS https://api.example.com/orders \\
    -H 'Origin: https://app.example.com' -H 'Access-Control-Request-Method: POST' | grep -i '^access-control\\|^HTTP'
HTTP/2 502                          &lt;- the real problem: an LB error page has no CORS headers

# Chrome's own tools
chrome://net-export        # record a NetLog, inspect it in the netlog viewer
chrome://net-internals/#dns   # clear the host cache</pre>`;

  /* ================================================================== 3 */
  INFRA.lessons.push({
    id: "network-status-catalog",
    track: "networking",
    order: 157,
    icon: "📒",
    level: 2,
    minutes: 22,
    title: T("The low-level status catalog: TCP states, errno, ICMP, DNS RCODE/EDE, browser net:: errors", "קטלוג הסטטוסים של השכבות הנמוכות: מצבי TCP, errno, ICMP, RCODE ו-EDE של DNS, שגיאות net:: בדפדפן"),
    tldr: T(
      "Below HTTP every layer has its own status vocabulary, and each one points at a different owner. A pile of one TCP state names the guilty side (CLOSE_WAIT = your app never calls close). An errno says what the kernel refused (EMFILE = out of file descriptors, EADDRNOTAVAIL = out of ephemeral ports). An ICMP type/code says which router said no. A DNS RCODE plus an Extended DNS Error says why a lookup failed (SERVFAIL + EDE 9 = broken DNSSEC). A Chrome net:: error is one of these, seen from the browser.",
      "מתחת ל-HTTP לכל שכבה יש אוצר מילים משלה לסטטוסים, וכל אחד מצביע על בעלים אחר. הצטברות של מצב TCP אחד מסמנת את הצד האשם (CLOSE_WAIT = האפליקציה שלך אף פעם לא קוראת ל-close). errno אומר מה ה-kernel סירב לעשות (EMFILE = נגמרו ה-file descriptors, EADDRNOTAVAIL = נגמרו ה-ephemeral ports). type ו-code של ICMP אומרים איזה נתב אמר לא. RCODE של DNS יחד עם Extended DNS Error אומרים למה שאילתה נכשלה (SERVFAIL ועוד EDE 9 = DNSSEC שבור). שגיאת net:: של Chrome היא אחד מאלה, כפי שהדפדפן רואה אותו."
    ),
    analogy: T(
      "Think of a hospital's codes. The patient's chart (TCP state) tells you which stage of treatment everyone is stuck in. The lab's error codes (errno) say which test the machine refused to run. The ambulance radio (ICMP) reports roadblocks on the way. The phone directory (DNS) says 'no such person' or 'directory office closed'. And the visitor at reception (the browser) just says 'couldn't get in', in its own words, about one of the above.",
      "תחשוב על הקודים של בית חולים. התיק של המטופל (מצב ה-TCP) אומר באיזה שלב בטיפול כולם תקועים. קודי השגיאה של המעבדה (errno) אומרים איזו בדיקה המכונה סירבה להריץ. הקשר של האמבולנס (ICMP) מדווח על חסימות בדרך. מודיעין הטלפונים (DNS) אומר 'אין אדם כזה' או 'המשרד סגור'. והמבקר בקבלה (הדפדפן) רק אומר 'לא הצלחתי להיכנס', במילים שלו, על אחד מכל אלה."
    ),
    sections: [
      {
        h: T("TCP states: what a pile-up of each one means", "מצבי TCP: מה אומרת הצטברות של כל אחד"),
        body: T(
          `<p>Lesson <strong>net-tcp-deep</strong> explains the state machine and TIME_WAIT/CLOSE_WAIT in depth. Here is the triage table: when <code>ss</code> shows thousands of sockets in one state, who is at fault?</p>
<table>
<tr><th>State</th><th>Who is in it</th><th>A pile-up means</th></tr>
<tr><td>LISTEN</td><td>Server socket</td><td>Not a pile-up; watch Recv-Q vs Send-Q (accept queue). Full queue = app not calling <code>accept()</code> fast enough</td></tr>
<tr><td>SYN_SENT</td><td>Client after <code>connect()</code></td><td>Outbound SYNs unanswered: SG/firewall drop, dead backend, wrong IP</td></tr>
<tr><td>SYN_RECV</td><td>Server, sent SYN-ACK</td><td>SYN flood, or clients' final ACKs lost on the way back (asymmetric routing)</td></tr>
<tr><td>ESTABLISHED</td><td>Both</td><td>Normal. Unbounded growth = connection leak or no pooling</td></tr>
<tr><td>FIN_WAIT_1</td><td>Closed first, FIN not ACKed</td><td>Peer dead or unreachable, or stuck sending to a slow client</td></tr>
<tr><td>FIN_WAIT_2</td><td>Closed first, waiting for peer's FIN</td><td>The <em>peer</em> has a CLOSE_WAIT bug. Orphans expire after <code>tcp_fin_timeout</code> (60 s)</td></tr>
<tr><td>CLOSE_WAIT</td><td>Got the peer's FIN, app hasn't closed</td><td><strong>Always your app's bug</strong>: leaked sockets, ends in EMFILE</td></tr>
<tr><td>LAST_ACK</td><td>Closed after CLOSE_WAIT, waiting for the final ACK</td><td>Peer vanished, or a firewall drops the ACK</td></tr>
<tr><td>CLOSING</td><td>Both closed at once</td><td>Rare; many = packet loss</td></tr>
<tr><td>TIME_WAIT</td><td>The side that closed first, 60 s</td><td>Normal. Tens of thousands toward one destination = ephemeral port exhaustion risk (EADDRNOTAVAIL)</td></tr>
</table>
${PRE_SS}
<blockquote>💡 Real world: FIN_WAIT_2 on side A and CLOSE_WAIT on side B are the same bug seen from both ends. If your LB or client shows FIN_WAIT_2 piling up toward one service, go look for CLOSE_WAIT on that service. See the on-call scenario <strong>close-wait-pileup-502s</strong>.</blockquote>`,
          `<p>השיעור <strong>net-tcp-deep</strong> מסביר לעומק את מכונת המצבים ואת TIME_WAIT ו-CLOSE_WAIT. כאן טבלת ה-triage: כש-<code>ss</code> מראה אלפי sockets במצב אחד, מי אשם?</p>
<table>
<tr><th>מצב</th><th>מי נמצא בו</th><th>הצטברות אומרת</th></tr>
<tr><td>LISTEN</td><td>socket של שרת</td><td>זו לא הצטברות; מסתכלים על Recv-Q מול Send-Q (תור ה-accept). תור מלא = האפליקציה לא קוראת ל-<code>accept()</code> מהר מספיק</td></tr>
<tr><td>SYN_SENT</td><td>קליינט אחרי <code>connect()</code></td><td>SYN-ים יוצאים שלא נענים: drop ב-SG או ב-firewall, backend מת, IP שגוי</td></tr>
<tr><td>SYN_RECV</td><td>שרת ששלח SYN-ACK</td><td>SYN flood, או שה-ACK האחרון של הקליינטים הולך לאיבוד בדרך חזרה (ניתוב א-סימטרי)</td></tr>
<tr><td>ESTABLISHED</td><td>שני הצדדים</td><td>תקין. גדילה בלי גבול = דליפת חיבורים או שאין pooling</td></tr>
<tr><td>FIN_WAIT_1</td><td>סגר ראשון, ה-FIN עוד לא קיבל ACK</td><td>הצד השני מת או לא נגיש, או תקוע בשליחה לקליינט איטי</td></tr>
<tr><td>FIN_WAIT_2</td><td>סגר ראשון, מחכה ל-FIN של הצד השני</td><td>ל-<em>צד השני</em> יש באג של CLOSE_WAIT. sockets יתומים פגים אחרי <code>tcp_fin_timeout</code> (60 שניות)</td></tr>
<tr><td>CLOSE_WAIT</td><td>קיבל FIN מהצד השני, האפליקציה לא סגרה</td><td><strong>תמיד באג באפליקציה שלך</strong>: sockets דולפים, וזה נגמר ב-EMFILE</td></tr>
<tr><td>LAST_ACK</td><td>סגר אחרי CLOSE_WAIT, מחכה ל-ACK האחרון</td><td>הצד השני נעלם, או ש-firewall זורק את ה-ACK</td></tr>
<tr><td>CLOSING</td><td>שני הצדדים סגרו בו זמנית</td><td>נדיר; הרבה כאלה = איבוד packets</td></tr>
<tr><td>TIME_WAIT</td><td>הצד שסגר ראשון, 60 שניות</td><td>תקין. עשרות אלפים מול יעד אחד = סכנה של מיצוי ephemeral ports (EADDRNOTAVAIL)</td></tr>
</table>
${PRE_SS}
<blockquote>💡 מהשטח: FIN_WAIT_2 בצד A ו-CLOSE_WAIT בצד B הם אותו באג משני הקצוות. אם ה-LB או הקליינט שלך מראים הצטברות של FIN_WAIT_2 מול שירות אחד, לך לחפש CLOSE_WAIT בשירות הזה. ראה את תרחיש ה-on-call <strong>close-wait-pileup-502s</strong>.</blockquote>`
        )
      },
      {
        h: T("errno: the kernel's answer, with its number and the first command", "errno: התשובה של ה-kernel, עם המספר והפקודה הראשונה"),
        body: T(
          `<p>The core eight (ECONNREFUSED 111, ETIMEDOUT 110, EHOSTUNREACH 113, ENETUNREACH 101, ECONNRESET 104, EPIPE 32, EADDRINUSE 98, EADDRNOTAVAIL 99) and how to tell them apart are in <strong>net-errors-by-layer</strong>. These are the rest you meet in app logs (Linux numbers):</p>
<table>
<tr><th>errno (#)</th><th>Text</th><th>Means</th><th>First command</th></tr>
<tr><td>EMFILE (24)</td><td>Too many open files</td><td>Process hit its fd limit (sockets count). Leak or low <code>ulimit -n</code></td><td><code>ls /proc/PID/fd | wc -l</code> vs <code>/proc/PID/limits</code></td></tr>
<tr><td>ENFILE (23)</td><td>Too many open files in system</td><td>System-wide file table full</td><td><code>cat /proc/sys/fs/file-nr</code></td></tr>
<tr><td>EADDRNOTAVAIL (99)</td><td>Cannot assign requested address</td><td>Ephemeral ports exhausted toward one destination, or binding an IP the host doesn't have</td><td><code>ss -tan state time-wait | wc -l</code>, <code>sysctl net.ipv4.ip_local_port_range</code></td></tr>
<tr><td>ENOBUFS (105)</td><td>No buffer space available</td><td>Kernel couldn't allocate: neighbour table full, socket buffers, netlink</td><td><code>dmesg | grep -i overflow</code>, <code>ip -s neigh | wc -l</code></td></tr>
<tr><td>EINPROGRESS (115)</td><td>Operation now in progress</td><td>Normal for a non-blocking <code>connect()</code>. A bug only if a library logs it as an error</td><td>-</td></tr>
<tr><td>EAGAIN / EWOULDBLOCK (11)</td><td>Resource temporarily unavailable</td><td>Normal for non-blocking I/O; on <code>connect()</code> of a Unix socket, the backlog is full</td><td><code>ss -xl</code></td></tr>
<tr><td>ECONNABORTED (103)</td><td>Software caused connection abort</td><td>Connection reset while still in the accept queue</td><td><code>nstat -az TcpExtListenDrops</code></td></tr>
<tr><td>EHOSTDOWN (112)</td><td>Host is down</td><td>Neighbour didn't answer (rare, some stacks)</td><td><code>ip neigh</code></td></tr>
<tr><td>EMSGSIZE (90)</td><td>Message too long</td><td>UDP datagram bigger than the path MTU with DF set</td><td><code>tracepath host</code></td></tr>
<tr><td>EPERM (1) / EACCES (13)</td><td>Operation not permitted / Permission denied</td><td>Local netfilter rule rejected an outgoing packet; bind to a port under 1024 without <code>CAP_NET_BIND_SERVICE</code></td><td><code>iptables -S OUTPUT</code>, <code>nft list ruleset</code></td></tr>
<tr><td>EAI_NONAME (-2) / EAI_AGAIN (-3) / EAI_FAIL (-4)</td><td>Name or service not known / Temporary failure in name resolution / Non-recoverable failure</td><td><code>getaddrinfo()</code> errors, not errno: NXDOMAIN, resolver timeout or SERVFAIL, hard failure. Node calls the first one ENOTFOUND</td><td><code>getent hosts name</code>, <code>dig name</code></td></tr>
</table>
${PRE_ERRNO}
<blockquote>⚠️ Production tip: raising <code>ulimit -n</code> to make EMFILE go away only hides a leak for longer. First check what the fds are: <code>ls -l /proc/PID/fd | awk '{print $NF}' | cut -d: -f1 | sort | uniq -c</code>. Thousands of <code>socket</code> entries plus CLOSE_WAIT in <code>ss</code> = a connection leak.</blockquote>`,
          `<p>שמונה הבסיסיים (ECONNREFUSED 111, ETIMEDOUT 110, EHOSTUNREACH 113, ENETUNREACH 101, ECONNRESET 104, EPIPE 32, EADDRINUSE 98, EADDRNOTAVAIL 99) ואיך מבדילים ביניהם נמצאים ב-<strong>net-errors-by-layer</strong>. אלה כל השאר שתפגוש בלוגים של אפליקציות (מספרים של Linux):</p>
<table>
<tr><th>errno (#)</th><th>טקסט</th><th>משמעות</th><th>פקודה ראשונה</th></tr>
<tr><td>EMFILE (24)</td><td>Too many open files</td><td>התהליך הגיע למגבלת ה-fd שלו (sockets נספרים). דליפה או <code>ulimit -n</code> נמוך</td><td><code>ls /proc/PID/fd | wc -l</code> מול <code>/proc/PID/limits</code></td></tr>
<tr><td>ENFILE (23)</td><td>Too many open files in system</td><td>טבלת הקבצים של כל המערכת מלאה</td><td><code>cat /proc/sys/fs/file-nr</code></td></tr>
<tr><td>EADDRNOTAVAIL (99)</td><td>Cannot assign requested address</td><td>נגמרו ה-ephemeral ports מול יעד אחד, או bind ל-IP שלא שייך למכונה</td><td><code>ss -tan state time-wait | wc -l</code>, <code>sysctl net.ipv4.ip_local_port_range</code></td></tr>
<tr><td>ENOBUFS (105)</td><td>No buffer space available</td><td>ה-kernel לא הצליח להקצות: טבלת ה-neighbours מלאה, socket buffers, netlink</td><td><code>dmesg | grep -i overflow</code>, <code>ip -s neigh | wc -l</code></td></tr>
<tr><td>EINPROGRESS (115)</td><td>Operation now in progress</td><td>תקין ב-<code>connect()</code> שאינו חוסם. באג רק אם ספרייה רושמת אותו כשגיאה</td><td>-</td></tr>
<tr><td>EAGAIN / EWOULDBLOCK (11)</td><td>Resource temporarily unavailable</td><td>תקין ב-I/O שאינו חוסם; ב-<code>connect()</code> ל-Unix socket זה אומר שה-backlog מלא</td><td><code>ss -xl</code></td></tr>
<tr><td>ECONNABORTED (103)</td><td>Software caused connection abort</td><td>החיבור אופס כשעוד היה בתור ה-accept</td><td><code>nstat -az TcpExtListenDrops</code></td></tr>
<tr><td>EHOSTDOWN (112)</td><td>Host is down</td><td>ה-neighbour לא ענה (נדיר, בחלק מה-stacks)</td><td><code>ip neigh</code></td></tr>
<tr><td>EMSGSIZE (90)</td><td>Message too long</td><td>datagram של UDP גדול מה-path MTU כש-DF דולק</td><td><code>tracepath host</code></td></tr>
<tr><td>EPERM (1) / EACCES (13)</td><td>Operation not permitted / Permission denied</td><td>חוק netfilter מקומי דחה packet יוצא; bind לפורט מתחת ל-1024 בלי <code>CAP_NET_BIND_SERVICE</code></td><td><code>iptables -S OUTPUT</code>, <code>nft list ruleset</code></td></tr>
<tr><td>EAI_NONAME (-2) / EAI_AGAIN (-3) / EAI_FAIL (-4)</td><td>Name or service not known / Temporary failure in name resolution / Non-recoverable failure</td><td>שגיאות של <code>getaddrinfo()</code>, לא errno: NXDOMAIN, timeout או SERVFAIL של ה-resolver, כשל קשה. ב-Node הראשונה נקראת ENOTFOUND</td><td><code>getent hosts name</code>, <code>dig name</code></td></tr>
</table>
${PRE_ERRNO}
<blockquote>⚠️ טיפ לפרודקשן: להעלות את <code>ulimit -n</code> כדי ש-EMFILE ייעלם רק מסתיר דליפה לעוד זמן. קודם תבדוק מה ה-fds: <code>ls -l /proc/PID/fd | awk '{print $NF}' | cut -d: -f1 | sort | uniq -c</code>. אלפי רשומות של <code>socket</code> ועוד CLOSE_WAIT ב-<code>ss</code> = דליפת חיבורים.</blockquote>`
        )
      },
      {
        h: T("ICMP and ICMPv6: the types and codes that matter", "ICMP ו-ICMPv6: ה-types וה-codes שחשובים"),
        body: T(
          `<table>
<tr><th>Type / code</th><th>Name</th><th>App sees (Linux)</th><th>Who sends it, and why it matters</th></tr>
<tr><td>8 / 0, 0 / 0</td><td>Echo request / reply</td><td>-</td><td><code>ping</code>. Blocking it is fine, blocking all ICMP is not</td></tr>
<tr><td>3 / 0</td><td>Net unreachable</td><td>ENETUNREACH</td><td>A router has no route to the network</td></tr>
<tr><td>3 / 1</td><td>Host unreachable</td><td>EHOSTUNREACH</td><td>Last router got no ARP answer for the host</td></tr>
<tr><td>3 / 2</td><td>Protocol unreachable</td><td>ENOPROTOOPT</td><td>Host doesn't speak that IP protocol (e.g. GRE)</td></tr>
<tr><td>3 / 3</td><td>Port unreachable</td><td>ECONNREFUSED</td><td>Closed UDP port; also the end of a UDP <code>traceroute</code>; default <code>iptables REJECT</code></td></tr>
<tr><td>3 / 4</td><td>Fragmentation needed and DF set</td><td>EMSGSIZE (TCP adapts silently)</td><td>Carries the next-hop MTU. <strong>The PMTUD signal: never block it</strong> (see net-errors-by-layer for MTU black holes)</td></tr>
<tr><td>3 / 9, 3 / 10</td><td>Net / host administratively prohibited</td><td>ENETUNREACH / EHOSTUNREACH</td><td>Firewall rejects (firewalld's default <code>icmp-host-prohibited</code> is 3/10)</td></tr>
<tr><td>3 / 13</td><td>Communication administratively prohibited</td><td>EHOSTUNREACH</td><td>Firewall/ACL reject (<code>icmp-admin-prohibited</code>, many routers)</td></tr>
<tr><td>5</td><td>Redirect</td><td>-</td><td>"Use another gateway"; usually ignored or disabled on servers</td></tr>
<tr><td>11 / 0</td><td>Time exceeded (TTL)</td><td>-</td><td>Every hop in <code>traceroute</code>/<code>mtr</code>; a routing loop if it repeats</td></tr>
<tr><td>11 / 1</td><td>Fragment reassembly time exceeded</td><td>-</td><td>Lost fragments (often UDP/DNS over tunnels)</td></tr>
<tr><td>12</td><td>Parameter problem</td><td>EPROTO</td><td>Bad header</td></tr>
</table>
<p><strong>ICMPv6 is not optional.</strong> Routers never fragment IPv6, so type 2 <strong>Packet Too Big</strong> is the only way a sender learns the path MTU, and Neighbor Discovery (types 133-136: RS, RA, NS, NA) replaces ARP. Block them and IPv6 breaks. Other ICMPv6 types: 1 destination unreachable (code 0 no route, 1 admin prohibited, 3 address unreachable, 4 port unreachable), 3 time exceeded, 128/129 echo. RFC 4890 lists what a firewall must allow.</p>
${PRE_ICMP}
<blockquote>💡 Real world: the <em>reject type</em> you choose changes the client's error. A DB behind <code>REJECT --reject-with icmp-host-prohibited</code> gives "No route to host", which sends engineers to debug routing for an hour. Use <code>tcp-reset</code> for TCP if you want a clear "refused", or DROP if you want silence.</blockquote>`,
          `<table>
<tr><th>Type / code</th><th>שם</th><th>מה האפליקציה רואה (Linux)</th><th>מי שולח ולמה זה חשוב</th></tr>
<tr><td>8 / 0, 0 / 0</td><td>Echo request / reply</td><td>-</td><td><code>ping</code>. לחסום אותו זה בסדר, לחסום את כל ה-ICMP לא</td></tr>
<tr><td>3 / 0</td><td>Net unreachable</td><td>ENETUNREACH</td><td>לנתב אין route לרשת</td></tr>
<tr><td>3 / 1</td><td>Host unreachable</td><td>EHOSTUNREACH</td><td>הנתב האחרון לא קיבל תשובת ARP מה-host</td></tr>
<tr><td>3 / 2</td><td>Protocol unreachable</td><td>ENOPROTOOPT</td><td>ה-host לא מדבר את פרוטוקול ה-IP הזה (למשל GRE)</td></tr>
<tr><td>3 / 3</td><td>Port unreachable</td><td>ECONNREFUSED</td><td>פורט UDP סגור; גם הסוף של <code>traceroute</code> ב-UDP; ברירת המחדל של <code>iptables REJECT</code></td></tr>
<tr><td>3 / 4</td><td>Fragmentation needed and DF set</td><td>EMSGSIZE (ב-TCP ההתאמה שקטה)</td><td>מכיל את ה-MTU של ה-hop הבא. <strong>זה האות של PMTUD: לעולם לא חוסמים אותו</strong> (על MTU black holes ראה net-errors-by-layer)</td></tr>
<tr><td>3 / 9, 3 / 10</td><td>Net / host administratively prohibited</td><td>ENETUNREACH / EHOSTUNREACH</td><td>firewall דוחה (ברירת המחדל של firewalld, <code>icmp-host-prohibited</code>, היא 3/10)</td></tr>
<tr><td>3 / 13</td><td>Communication administratively prohibited</td><td>EHOSTUNREACH</td><td>דחייה של firewall או ACL (<code>icmp-admin-prohibited</code>, הרבה נתבים)</td></tr>
<tr><td>5</td><td>Redirect</td><td>-</td><td>"תשתמש ב-gateway אחר"; בשרתים בדרך כלל מתעלמים או מכבים</td></tr>
<tr><td>11 / 0</td><td>Time exceeded (TTL)</td><td>-</td><td>כל hop ב-<code>traceroute</code> וב-<code>mtr</code>; לולאת ניתוב אם הוא חוזר על עצמו</td></tr>
<tr><td>11 / 1</td><td>Fragment reassembly time exceeded</td><td>-</td><td>fragments שאבדו (הרבה פעמים UDP או DNS דרך tunnels)</td></tr>
<tr><td>12</td><td>Parameter problem</td><td>EPROTO</td><td>header פגום</td></tr>
</table>
<p><strong>ICMPv6 הוא לא אופציונלי.</strong> נתבים אף פעם לא מפרקים packets של IPv6, ולכן type 2, <strong>Packet Too Big</strong>, הוא הדרך היחידה שבה השולח לומד את ה-path MTU, ו-Neighbor Discovery (types 133-136: RS, RA, NS, NA) מחליף את ARP. תחסום אותם ו-IPv6 יישבר. עוד types של ICMPv6: 1 destination unreachable (code 0 אין route, 1 חסום מנהלית, 3 כתובת לא נגישה, 4 פורט לא נגיש), 3 time exceeded, 128 ו-129 echo. ב-RFC 4890 יש רשימה של מה ש-firewall חייב לאפשר.</p>
${PRE_ICMP}
<blockquote>💡 מהשטח: <em>סוג הדחייה</em> שאתה בוחר משנה את השגיאה אצל הקליינט. DB שמאחורי <code>REJECT --reject-with icmp-host-prohibited</code> נותן "No route to host", וזה שולח מהנדסים לדבג ניתוב במשך שעה. תשתמש ב-<code>tcp-reset</code> ב-TCP אם אתה רוצה "refused" ברור, או ב-DROP אם אתה רוצה שקט.</blockquote>`
        )
      },
      {
        h: T("DNS RCODEs and Extended DNS Errors (EDE)", "RCODE של DNS ו-Extended DNS Errors (EDE)"),
        body: T(
          `<p>How NXDOMAIN vs SERVFAIL vs timeout show up in apps is in <strong>net-errors-by-layer</strong>. The full RCODE list, and the newer EDE that finally says <em>why</em>:</p>
<table>
<tr><th>RCODE</th><th>Name</th><th>Meaning</th></tr>
<tr><td>0</td><td>NOERROR</td><td>OK. With ANSWER: 0 it's <strong>NODATA</strong>: the name exists, not this type</td></tr>
<tr><td>1</td><td>FORMERR</td><td>Server couldn't parse the query (old servers vs EDNS, broken middleboxes)</td></tr>
<tr><td>2</td><td>SERVFAIL</td><td>Resolver couldn't get a valid answer: DNSSEC, dead authoritatives, lame delegation</td></tr>
<tr><td>3</td><td>NXDOMAIN</td><td>Name doesn't exist (cached negatively)</td></tr>
<tr><td>4</td><td>NOTIMP</td><td>Query type/opcode not implemented</td></tr>
<tr><td>5</td><td>REFUSED</td><td>Policy: recursion not allowed for you, or not authoritative for that zone</td></tr>
<tr><td>9</td><td>NOTAUTH</td><td>Not authoritative (dynamic updates, zone transfers, TSIG failures)</td></tr>
<tr><td>16</td><td>BADVERS / BADSIG</td><td>Unsupported EDNS version; TSIG signature failure</td></tr>
</table>
<p><strong>Extended DNS Errors (RFC 8914)</strong> ride in the EDNS OPT record next to the RCODE. Resolvers such as Cloudflare 1.1.1.1, Quad9 and recent Unbound/BIND send them:</p>
<table>
<tr><th>EDE</th><th>Name</th><th>Typical meaning</th></tr>
<tr><td>3</td><td>Stale Answer</td><td>Served from cache past TTL because upstream failed (serve-stale)</td></tr>
<tr><td>6</td><td>DNSSEC Bogus</td><td>Signatures don't validate</td></tr>
<tr><td>7 / 8</td><td>Signature Expired / Not Yet Valid</td><td>RRSIG dates wrong: re-signing stopped, or clock skew</td></tr>
<tr><td>9 / 10</td><td>DNSKEY Missing / RRSIGs Missing</td><td>DS at the parent doesn't match any key: a botched key rollover or DNS provider move</td></tr>
<tr><td>15 / 16 / 17</td><td>Blocked / Censored / Filtered</td><td>Blocklist, legal block, or the client asked for filtering</td></tr>
<tr><td>18</td><td>Prohibited</td><td>Resolver ACL: you may not use it</td></tr>
<tr><td>20</td><td>Not Authoritative</td><td>Asked an authoritative server for a zone it doesn't own</td></tr>
<tr><td>22</td><td>No Reachable Authority</td><td>All authoritative servers timed out or refused</td></tr>
<tr><td>23</td><td>Network Error</td><td>Resolver hit a network error talking upstream</td></tr>
</table>
${PRE_DNS}
<blockquote>⚠️ Production tip: a SERVFAIL right after moving DNS providers, with EDE 9 or 6, is the classic "forgot to update or remove the DS record at the registrar". Recent BIND <code>dig</code> (9.18 and later) prints the EDE line; older versions just show SERVFAIL, so use the DoH JSON trick above to see the reason.</blockquote>`,
          `<p>איך NXDOMAIN, SERVFAIL ו-timeout נראים באפליקציות מוסבר ב-<strong>net-errors-by-layer</strong>. כאן הרשימה המלאה של RCODE, וה-EDE החדש יותר שסוף סוף אומר <em>למה</em>:</p>
<table>
<tr><th>RCODE</th><th>שם</th><th>משמעות</th></tr>
<tr><td>0</td><td>NOERROR</td><td>תקין. עם ANSWER: 0 זה <strong>NODATA</strong>: השם קיים, סוג הרשומה לא</td></tr>
<tr><td>1</td><td>FORMERR</td><td>השרת לא הצליח לפרסר את השאילתה (שרתים ישנים מול EDNS, middleboxes שבורים)</td></tr>
<tr><td>2</td><td>SERVFAIL</td><td>ה-resolver לא השיג תשובה תקינה: DNSSEC, שרתים סמכותיים מתים, lame delegation</td></tr>
<tr><td>3</td><td>NXDOMAIN</td><td>השם לא קיים (נשמר ב-negative cache)</td></tr>
<tr><td>4</td><td>NOTIMP</td><td>סוג השאילתה או ה-opcode לא ממומשים</td></tr>
<tr><td>5</td><td>REFUSED</td><td>מדיניות: אסור לך recursion, או שהשרת לא סמכותי לאזור הזה</td></tr>
<tr><td>9</td><td>NOTAUTH</td><td>לא סמכותי (dynamic updates, zone transfers, כשלי TSIG)</td></tr>
<tr><td>16</td><td>BADVERS / BADSIG</td><td>גרסת EDNS לא נתמכת; כשל בחתימת TSIG</td></tr>
</table>
<p><strong>Extended DNS Errors (RFC 8914)</strong> עוברים ברשומת ה-OPT של EDNS לצד ה-RCODE. resolvers כמו 1.1.1.1 של Cloudflare, Quad9 וגרסאות עדכניות של Unbound ו-BIND שולחים אותם:</p>
<table>
<tr><th>EDE</th><th>שם</th><th>משמעות נפוצה</th></tr>
<tr><td>3</td><td>Stale Answer</td><td>הוגש מה-cache אחרי שה-TTL פג, כי ה-upstream נכשל (serve-stale)</td></tr>
<tr><td>6</td><td>DNSSEC Bogus</td><td>החתימות לא מאומתות</td></tr>
<tr><td>7 / 8</td><td>Signature Expired / Not Yet Valid</td><td>התאריכים ב-RRSIG שגויים: החתימה מחדש הפסיקה, או סטיית שעון</td></tr>
<tr><td>9 / 10</td><td>DNSKEY Missing / RRSIGs Missing</td><td>רשומת ה-DS אצל ההורה לא תואמת לאף מפתח: key rollover שהשתבש או מעבר ספק DNS</td></tr>
<tr><td>15 / 16 / 17</td><td>Blocked / Censored / Filtered</td><td>blocklist, חסימה משפטית, או שהקליינט ביקש סינון</td></tr>
<tr><td>18</td><td>Prohibited</td><td>ACL של ה-resolver: אסור לך להשתמש בו</td></tr>
<tr><td>20</td><td>Not Authoritative</td><td>שאלת שרת סמכותי על אזור שלא שייך לו</td></tr>
<tr><td>22</td><td>No Reachable Authority</td><td>כל השרתים הסמכותיים לא ענו בזמן או סירבו</td></tr>
<tr><td>23</td><td>Network Error</td><td>ה-resolver נתקל בשגיאת רשת מול ה-upstream</td></tr>
</table>
${PRE_DNS}
<blockquote>⚠️ טיפ לפרודקשן: SERVFAIL מיד אחרי מעבר ספק DNS, עם EDE 9 או 6, זה הקלאסיקה של "שכחנו לעדכן או למחוק את רשומת ה-DS אצל ה-registrar". גרסאות עדכניות של <code>dig</code> של BIND (9.18 ומעלה) מדפיסות את שורת ה-EDE; גרסאות ישנות מראות רק SERVFAIL, אז תשתמש בטריק של DoH JSON שלמעלה כדי לראות את הסיבה.</blockquote>`
        )
      },
      {
        h: T("Browser net:: errors and the CORS 'status 0'", "שגיאות net:: בדפדפן ו-'status 0' של CORS"),
        body: T(
          `<p>Chrome's <code>net::ERR_*</code> codes (numbers from Chromium's <code>net_error_list.h</code>) are the browser's names for the lower layers. Map them down before you debug:</p>
<table>
<tr><th>Chrome error (#)</th><th>Underneath</th><th>First check</th></tr>
<tr><td>ERR_NAME_NOT_RESOLVED (-105)</td><td>NXDOMAIN or resolver failure</td><td><code>dig</code> from the user's network; VPN split DNS</td></tr>
<tr><td>ERR_CONNECTION_REFUSED (-102)</td><td>RST on connect, ECONNREFUSED</td><td>Is anything listening on that port?</td></tr>
<tr><td>ERR_CONNECTION_TIMED_OUT (-118)</td><td>SYN dropped</td><td>Firewall, SG, wrong IP</td></tr>
<tr><td>ERR_CONNECTION_RESET (-101)</td><td>RST on a live connection</td><td>Proxy, IPS, idle timeout, server crash</td></tr>
<tr><td>ERR_CONNECTION_CLOSED (-100), ERR_EMPTY_RESPONSE (-324)</td><td>Closed without a response</td><td>nginx <code>return 444</code>, crashed worker, keep-alive race</td></tr>
<tr><td>ERR_ADDRESS_UNREACHABLE (-109)</td><td>EHOSTUNREACH</td><td>Local network, routes</td></tr>
<tr><td>ERR_NETWORK_CHANGED (-21)</td><td>Interface or IP changed mid-request</td><td>VPN connecting, Wi-Fi roaming</td></tr>
<tr><td>ERR_SSL_PROTOCOL_ERROR (-107)</td><td>Not valid TLS on the wire</td><td>HTTP on the TLS port, broken proxy</td></tr>
<tr><td>ERR_SSL_VERSION_OR_CIPHER_MISMATCH (-113)</td><td>TLS negotiation failed</td><td>Old TLS, missing cert for SNI (see net-https-errors)</td></tr>
<tr><td>ERR_CERT_COMMON_NAME_INVALID (-200), ERR_CERT_DATE_INVALID (-201), ERR_CERT_AUTHORITY_INVALID (-202)</td><td>Certificate name, date, chain</td><td>net-https-errors</td></tr>
<tr><td>ERR_TOO_MANY_REDIRECTS (-310)</td><td>Redirect loop</td><td>CDN "Flexible" TLS + origin forcing HTTPS; <code>curl -sIL</code></td></tr>
<tr><td>ERR_BLOCKED_BY_CLIENT (-20)</td><td>An extension (ad blocker) blocked it</td><td>Not your infra: test in incognito</td></tr>
<tr><td>ERR_BLOCKED_BY_RESPONSE (-27)</td><td>Response headers forbid it (CORP, COEP, X-Frame-Options)</td><td>Response headers</td></tr>
<tr><td>ERR_HTTP2_PROTOCOL_ERROR (-337)</td><td>RST_STREAM PROTOCOL_ERROR or invalid h2</td><td>Proxy headers, response header size</td></tr>
<tr><td>ERR_QUIC_PROTOCOL_ERROR (-356)</td><td>HTTP/3 broke (UDP 443 filtered by a middlebox)</td><td>Usually falls back to TCP; check UDP 443</td></tr>
<tr><td>ERR_INCOMPLETE_CHUNKED_ENCODING (-355), ERR_CONTENT_LENGTH_MISMATCH (-354)</td><td>Body cut mid-stream</td><td>Upstream died, proxy timeout, proxy temp disk full</td></tr>
</table>
<p><strong>CORS errors are not network errors.</strong> When a cross-origin response lacks <code>Access-Control-Allow-Origin</code>, the browser hides it: JS sees <code>TypeError: Failed to fetch</code> and status 0, DevTools shows "(failed)" or "CORS error". The request may well have reached the server and succeeded.</p>
${PRE_BROWSER}
<blockquote>💡 Real world: "CORS broke in production" during an incident is very often a 502/503/504 error page from the LB or CDN, which carries no CORS headers. The browser reports CORS, but the real status is a gateway error. Check the server/LB logs for the same request before you touch CORS config.</blockquote>`,
          `<p>הקודים <code>net::ERR_*</code> של Chrome (המספרים מ-<code>net_error_list.h</code> של Chromium) הם השמות שהדפדפן נותן לשכבות הנמוכות. תמפה אותם למטה לפני שאתה מדבג:</p>
<table>
<tr><th>שגיאת Chrome (#)</th><th>מה יש מתחת</th><th>בדיקה ראשונה</th></tr>
<tr><td>ERR_NAME_NOT_RESOLVED (-105)</td><td>NXDOMAIN או כשל של ה-resolver</td><td><code>dig</code> מהרשת של המשתמש; split DNS של VPN</td></tr>
<tr><td>ERR_CONNECTION_REFUSED (-102)</td><td>RST ב-connect, ECONNREFUSED</td><td>מישהו מאזין לפורט הזה?</td></tr>
<tr><td>ERR_CONNECTION_TIMED_OUT (-118)</td><td>ה-SYN נזרק</td><td>firewall, SG, IP שגוי</td></tr>
<tr><td>ERR_CONNECTION_RESET (-101)</td><td>RST על חיבור חי</td><td>proxy, IPS, idle timeout, קריסת שרת</td></tr>
<tr><td>ERR_CONNECTION_CLOSED (-100), ERR_EMPTY_RESPONSE (-324)</td><td>נסגר בלי תשובה</td><td><code>return 444</code> של nginx, worker שקרס, race של keep-alive</td></tr>
<tr><td>ERR_ADDRESS_UNREACHABLE (-109)</td><td>EHOSTUNREACH</td><td>הרשת המקומית, routes</td></tr>
<tr><td>ERR_NETWORK_CHANGED (-21)</td><td>ה-interface או ה-IP השתנו באמצע בקשה</td><td>VPN שמתחבר, מעבר בין רשתות Wi-Fi</td></tr>
<tr><td>ERR_SSL_PROTOCOL_ERROR (-107)</td><td>מה שעובר בקו הוא לא TLS תקין</td><td>HTTP לפורט של TLS, proxy שבור</td></tr>
<tr><td>ERR_SSL_VERSION_OR_CIPHER_MISMATCH (-113)</td><td>המשא ומתן של TLS נכשל</td><td>TLS ישן, אין תעודה ל-SNI (ראה net-https-errors)</td></tr>
<tr><td>ERR_CERT_COMMON_NAME_INVALID (-200), ERR_CERT_DATE_INVALID (-201), ERR_CERT_AUTHORITY_INVALID (-202)</td><td>השם, התאריך או השרשרת של התעודה</td><td>net-https-errors</td></tr>
<tr><td>ERR_TOO_MANY_REDIRECTS (-310)</td><td>לולאת redirects</td><td>TLS במצב "Flexible" ב-CDN ועוד origin שמכריח HTTPS; <code>curl -sIL</code></td></tr>
<tr><td>ERR_BLOCKED_BY_CLIENT (-20)</td><td>extension (חוסם פרסומות) חסם</td><td>זו לא התשתית שלך: תבדוק בחלון גלישה בסתר</td></tr>
<tr><td>ERR_BLOCKED_BY_RESPONSE (-27)</td><td>ה-headers של התשובה אוסרים (CORP, COEP, X-Frame-Options)</td><td>ה-headers של התשובה</td></tr>
<tr><td>ERR_HTTP2_PROTOCOL_ERROR (-337)</td><td>RST_STREAM עם PROTOCOL_ERROR או h2 לא תקין</td><td>headers של ה-proxy, גודל ה-headers בתשובה</td></tr>
<tr><td>ERR_QUIC_PROTOCOL_ERROR (-356)</td><td>HTTP/3 נשבר (middlebox מסנן UDP 443)</td><td>בדרך כלל חוזר ל-TCP; תבדוק UDP 443</td></tr>
<tr><td>ERR_INCOMPLETE_CHUNKED_ENCODING (-355), ERR_CONTENT_LENGTH_MISMATCH (-354)</td><td>ה-body נחתך באמצע</td><td>ה-upstream מת, timeout ב-proxy, דיסק זמני של ה-proxy מלא</td></tr>
</table>
<p><strong>שגיאות CORS הן לא שגיאות רשת.</strong> כשלתשובה מ-origin אחר אין <code>Access-Control-Allow-Origin</code>, הדפדפן מסתיר אותה: ה-JS רואה <code>TypeError: Failed to fetch</code> ו-status 0, וב-DevTools מופיע "(failed)" או "CORS error". ייתכן מאוד שהבקשה הגיעה לשרת והצליחה.</p>
${PRE_BROWSER}
<blockquote>💡 מהשטח: "CORS נשבר בפרודקשן" בזמן תקלה הוא הרבה פעמים דף שגיאה של 502, 503 או 504 מה-LB או מה-CDN, שאין בו headers של CORS. הדפדפן מדווח על CORS, אבל הסטטוס האמיתי הוא שגיאת gateway. תבדוק בלוגים של השרת או של ה-LB את אותה בקשה לפני שאתה נוגע בהגדרות CORS.</blockquote>`
        )
      }
    ],
    diagram: `layer      status vocabulary            pile-up / code        -> owner
TCP        ss state                     CLOSE-WAIT x 28k      -> YOUR app (no close)
                                        FIN-WAIT-2 x many     -> the PEER's app
                                        SYN-SENT x many       -> firewall / dead backend
kernel     errno                        EMFILE 24             -> fd leak / ulimit
                                        EADDRNOTAVAIL 99      -> ephemeral ports
ICMP       type/code                    3/4 frag needed       -> MTU on the path
                                        3/13 admin prohibited -> a firewall REJECT
DNS        RCODE + EDE                  SERVFAIL + EDE 9      -> DNSSEC / DS record
browser    net::ERR_*                   -102 refused, -105 NXDOMAIN, status 0 = CORS`,
    handsOn: [
      { cmd: "ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn; ss -s", what: T("Histogram of TCP states on this host, plus the summary. Any large CLOSE-WAIT count is a bug in a local process.", "היסטוגרמה של מצבי TCP על המכונה, ועוד הסיכום. כל מספר גדול של CLOSE-WAIT הוא באג בתהליך מקומי.") },
      { cmd: "for n in 24 99 104 105 110 111 113; do python3 -c \"import errno,os,sys; n=int(sys.argv[1]); print(n, errno.errorcode[n], '-', os.strerror(n))\" $n; done", what: T("Decode errno numbers from a log line into names and messages.", "מתרגם מספרי errno משורת לוג לשמות ולהודעות.") },
      { cmd: "curl -s -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=dnssec-failed.org&type=A'", what: T("See a real SERVFAIL (Status 2) with its Extended DNS Error (EDE 9, DNSKEY Missing) without needing dig.", "רואה SERVFAIL אמיתי (Status 2) עם ה-Extended DNS Error שלו (EDE 9, DNSKEY Missing), בלי צורך ב-dig.") },
      { cmd: "sudo tcpdump -ni any -c 20 'icmp or icmp6' & traceroute -n 1.1.1.1", what: T("Watch the ICMP time-exceeded messages that traceroute is built on, and any unreachable or need-to-frag messages.", "רואה את הודעות ה-ICMP time-exceeded שעליהן traceroute בנוי, וכל הודעת unreachable או need-to-frag.") },
      { cmd: "curl -s -o /dev/null -D - -X OPTIONS https://api.github.com/ -H 'Origin: https://example.com' -H 'Access-Control-Request-Method: GET' | grep -i '^access-control\\|^HTTP'", what: T("Replay a CORS preflight from the shell and read the status and the Access-Control headers the browser would get.", "משחזר CORS preflight מה-shell וקורא את הסטטוס ואת ה-headers של Access-Control שהדפדפן היה מקבל.") }
    ],
    mnemonic: T(
      "\"WAIT on my side, my bug: CLOSE_WAIT. WAIT on your side, your bug: FIN_WAIT_2.\" And: \"24 files, 99 ports, 3/4 MTU, EDE 9 = DS.\"",
      "\"WAIT אצלי, הבאג שלי: CLOSE_WAIT. WAIT אצלך, הבאג שלך: FIN_WAIT_2.\" ועוד: \"24 קבצים, 99 פורטים, 3/4 זה MTU, EDE 9 זה DS.\""
    ),
    pitfalls: [
      T("Raising ulimit -n or restarting pods to 'fix' EMFILE while ss shows thousands of CLOSE_WAIT: the leak is in the code (an unclosed response body or connection), and it will come back.", "להעלות את ulimit -n או להפעיל מחדש Pod-ים כדי 'לתקן' EMFILE כש-ss מראה אלפי CLOSE_WAIT: הדליפה בקוד (response body או חיבור שלא נסגרו), והיא תחזור."),
      T("Blocking all ICMP/ICMPv6 'for security': it kills PMTUD (3/4, Packet Too Big) and IPv6 neighbour discovery, causing hangs that look like application bugs.", "לחסום את כל ה-ICMP וה-ICMPv6 'בשביל אבטחה': זה הורג את PMTUD (3/4, Packet Too Big) ואת ה-neighbour discovery של IPv6, וגורם לתקיעות שנראות כמו באגים באפליקציה."),
      T("Debugging CORS config when the browser says 'CORS error' during an outage: the real response is often an LB/CDN 5xx page without CORS headers.", "לדבג את הגדרות ה-CORS כשהדפדפן אומר 'CORS error' בזמן תקלה: התשובה האמיתית היא הרבה פעמים דף 5xx של LB או CDN בלי headers של CORS."),
      T("Treating SERVFAIL as 'the DNS server is down' without reading the EDE: EDE 6/7/9 point at DNSSEC and the DS record, not at the resolver.", "להתייחס ל-SERVFAIL כ'שרת ה-DNS למטה' בלי לקרוא את ה-EDE: EDE 6, 7 או 9 מצביעים על DNSSEC ועל רשומת ה-DS, לא על ה-resolver.")
    ],
    interview: [
      {
        q: T("ss shows 30,000 sockets in CLOSE_WAIT on your service. What does that tell you and what do you do?", "ss מראה 30,000 sockets במצב CLOSE_WAIT בשירות שלך. מה זה אומר ומה עושים?"),
        a: T("The peer sent FIN and our kernel ACKed it, but our application never called <code>close()</code> on those sockets. It's always a local bug: typically a response body or connection that isn't closed on some code path (error branches), so the pool never reuses or closes it. Find which peer (ss -tanp state close-wait, group by peer) and which process, check fd usage against the limit (EMFILE comes next), fix the close/defer in code, and add a metric/alert on CLOSE_WAIT count. Restarting only resets the clock.", "הצד השני שלח FIN וה-kernel שלנו החזיר ACK, אבל האפליקציה שלנו אף פעם לא קראה ל-<code>close()</code> על ה-sockets האלה. זה תמיד באג מקומי: בדרך כלל response body או חיבור שלא נסגרים באחד ממסלולי הקוד (ענפי שגיאה), כך שה-pool אף פעם לא משתמש בהם שוב ולא סוגר אותם. מוצאים מול איזה peer (ss -tanp state close-wait, מקבצים לפי peer) ואיזה תהליך, בודקים את צריכת ה-fd מול המגבלה (EMFILE הוא השלב הבא), מתקנים את ה-close או ה-defer בקוד, ומוסיפים מטריקה והתראה על מספר ה-CLOSE_WAIT. הפעלה מחדש רק מאפסת את השעון.")
      },
      {
        q: T("After moving a domain to a new DNS provider, some users get SERVFAIL. How do you prove the cause?", "אחרי העברת דומיין לספק DNS חדש, חלק מהמשתמשים מקבלים SERVFAIL. איך מוכיחים את הסיבה?"),
        a: T("Query a validating resolver and read the Extended DNS Error: dig @1.1.1.1 name (BIND 9.18+ prints '; EDE: 9 (DNSKEY Missing)') or Cloudflare's DoH JSON. Compare with dig +cd, which skips validation: if +cd returns NOERROR, DNSSEC is the problem. EDE 9/6 after a provider move almost always means the registrar still has the old DS record; remove or update it.", "שואלים resolver שמאמת וקוראים את ה-Extended DNS Error: dig @1.1.1.1 name (BIND 9.18 ומעלה מדפיס '; EDE: 9 (DNSKEY Missing)') או את ה-DoH JSON של Cloudflare. משווים ל-dig +cd, שמדלג על האימות: אם +cd מחזיר NOERROR, הבעיה היא DNSSEC. EDE 9 או 6 אחרי מעבר ספק כמעט תמיד אומר שאצל ה-registrar עדיין יש את רשומת ה-DS הישנה; מוחקים או מעדכנים אותה.")
      }
    ],
    quiz: [
      {
        q: T("Your load balancer shows many FIN_WAIT_2 sockets toward one backend. Where is the bug most likely?", "ב-load balancer יש הרבה sockets במצב FIN_WAIT_2 מול backend אחד. איפה הבאג כנראה נמצא?"),
        options: [T("In the load balancer's kernel", "ב-kernel של ה-load balancer"), T("In the backend app, which leaves sockets in CLOSE_WAIT", "באפליקציה של ה-backend, שמשאירה sockets ב-CLOSE_WAIT"), T("In DNS", "ב-DNS"), T("In the TLS certificate", "בתעודת ה-TLS")],
        answer: 1,
        explain: T("FIN_WAIT_2 means 'I closed, waiting for your FIN'. The peer never closes its side, which on the peer shows as CLOSE_WAIT.", "FIN_WAIT_2 אומר 'סגרתי, מחכה ל-FIN שלך'. הצד השני אף פעם לא סוגר את הצד שלו, ואצלו זה נראה כ-CLOSE_WAIT.")
      },
      {
        q: T("Which errno means a process has used up its file descriptors?", "איזה errno אומר שתהליך ניצל את כל ה-file descriptors שלו?"),
        options: [T("EADDRNOTAVAIL (99)", "EADDRNOTAVAIL (99)"), T("ENOBUFS (105)", "ENOBUFS (105)"), T("EINPROGRESS (115)", "EINPROGRESS (115)"), T("EMFILE (24)", "EMFILE (24)")],
        answer: 3,
        explain: T("EMFILE = per-process limit (ENFILE is system-wide). EADDRNOTAVAIL is ephemeral ports; EINPROGRESS is normal for non-blocking connect.", "EMFILE = מגבלה לתהליך (ENFILE היא לכל המערכת). EADDRNOTAVAIL זה ephemeral ports; EINPROGRESS תקין ב-connect שאינו חוסם.")
      },
      {
        q: T("Which ICMP message must never be blocked if you want TCP over tunnels and VPNs to work?", "איזו הודעת ICMP אסור לחסום אם אתה רוצה ש-TCP דרך tunnels ו-VPN יעבוד?"),
        options: [T("Type 3 code 4, fragmentation needed (and ICMPv6 Packet Too Big)", "Type 3 code 4, fragmentation needed (ו-Packet Too Big של ICMPv6)"), T("Type 8 echo request", "Type 8 echo request"), T("Type 5 redirect", "Type 5 redirect"), T("Type 3 code 13, administratively prohibited", "Type 3 code 13, administratively prohibited")],
        answer: 0,
        explain: T("Path MTU discovery depends on 3/4 (IPv4) and Packet Too Big (IPv6). Without them, large segments vanish and connections hang.", "ה-Path MTU discovery תלוי ב-3/4 (IPv4) וב-Packet Too Big (IPv6). בלעדיהם segments גדולים נעלמים וחיבורים נתקעים.")
      },
      {
        q: T("In the browser, <code>fetch()</code> fails with 'Failed to fetch' and DevTools says CORS error, but the server log shows the request returned 200. What happened?", "בדפדפן <code>fetch()</code> נכשל עם 'Failed to fetch' וב-DevTools כתוב CORS error, אבל בלוג של השרת הבקשה החזירה 200. מה קרה?"),
        options: [T("DNS failed", "ה-DNS נכשל"), T("The connection was refused", "החיבור נדחה"), T("The response lacked Access-Control-Allow-Origin, so the browser hid it from JS", "בתשובה לא היה Access-Control-Allow-Origin, אז הדפדפן הסתיר אותה מה-JS"), T("The certificate expired", "התעודה פגה")],
        answer: 2,
        explain: T("CORS is enforced by the browser after the response arrives. The server did the work; JS just isn't allowed to read the result (status 0).", "את CORS אוכף הדפדפן אחרי שהתשובה הגיעה. השרת עשה את העבודה; פשוט אסור ל-JS לקרוא את התוצאה (status 0).")
      }
    ],
    related: ["net-errors-by-layer", "net-tcp-deep", "net-nat-conntrack", "net-dns-operations", "net-https-errors", "linux-networking-commands", "net-hops-paths", "http-status-codes-complete"]
  });

  /* ================================================================== glossary */
  INFRA.glossary.push(
    { term: "grpc-status", track: "networking", def: T("The HTTP/2 trailer that carries a gRPC call's real result (0 OK to 16 UNAUTHENTICATED); the HTTP status stays 200 even when the call failed.", "ה-trailer של HTTP/2 שנושא את התוצאה האמיתית של קריאת gRPC (מ-0 OK עד 16 UNAUTHENTICATED); ה-status של HTTP נשאר 200 גם כשהקריאה נכשלה."), lesson: "grpc-http2-websocket-codes" },
    { term: "RST_STREAM", track: "networking", def: T("HTTP/2 frame that cancels one stream with an error code (CANCEL, REFUSED_STREAM, PROTOCOL_ERROR...) without closing the connection.", "frame של HTTP/2 שמבטל stream אחד עם קוד שגיאה (CANCEL, REFUSED_STREAM, PROTOCOL_ERROR...) בלי לסגור את החיבור."), lesson: "grpc-http2-websocket-codes" },
    { term: "GOAWAY", track: "networking", def: T("HTTP/2 frame that says 'no new streams on this connection' and names the last stream processed; higher streams are safe to retry elsewhere.", "frame של HTTP/2 שאומר 'אין streams חדשים על החיבור הזה' ומציין את ה-stream האחרון שטופל; על streams גבוהים יותר בטוח לעשות retry במקום אחר."), lesson: "grpc-http2-websocket-codes" },
    { term: "WebSocket close code", track: "networking", aliases: ["close code"], def: T("Number in a WebSocket close frame: 1000 normal, 1001 going away, 1008 policy, 1011 server error, 4000-4999 app-defined; 1006 is never sent and means the TCP connection died.", "מספר בתוך close frame של WebSocket: 1000 רגיל, 1001 going away, 1008 policy, 1011 שגיאת שרת, 4000-4999 מוגדרים ע\"י האפליקציה; 1006 אף פעם לא נשלח ואומר שחיבור ה-TCP מת."), lesson: "grpc-http2-websocket-codes" },
    { term: "SMTP reply code", track: "networking", aliases: ["enhanced status code"], def: T("Three-digit SMTP answer, often with an enhanced code like 5.1.1: 2xx accepted, 4xx temporary (queue and retry), 5xx permanent (bounce).", "תשובת SMTP בת שלוש ספרות, לרוב עם קוד מורחב כמו 5.1.1: 2xx התקבל, 4xx זמני (תור ו-retry), 5xx קבוע (bounce)."), lesson: "grpc-http2-websocket-codes" },
    { term: "errno", track: "networking", def: T("The number the Linux kernel returns when a system call fails (ECONNREFUSED 111, EMFILE 24, EADDRNOTAVAIL 99...); every language's network error is an errno underneath.", "המספר שה-kernel של Linux מחזיר כשקריאת מערכת נכשלת (ECONNREFUSED 111, EMFILE 24, EADDRNOTAVAIL 99...); מתחת לכל שגיאת רשת בכל שפה יש errno."), lesson: "network-status-catalog" },
    { term: "DNS RCODE", track: "networking", aliases: ["RCODE"], def: T("The response code in a DNS reply header: 0 NOERROR, 1 FORMERR, 2 SERVFAIL, 3 NXDOMAIN, 4 NOTIMP, 5 REFUSED.", "קוד התשובה בכותרת של תשובת DNS: 0 NOERROR, 1 FORMERR, 2 SERVFAIL, 3 NXDOMAIN, 4 NOTIMP, 5 REFUSED."), lesson: "network-status-catalog" },
    { term: "Extended DNS Errors", track: "networking", aliases: ["EDE"], def: T("RFC 8914 codes sent next to the RCODE that say why a lookup failed, e.g. EDE 6 DNSSEC Bogus, 9 DNSKEY Missing, 18 Prohibited, 22 No Reachable Authority.", "קודים לפי RFC 8914 שנשלחים לצד ה-RCODE ואומרים למה שאילתה נכשלה, למשל EDE 6 DNSSEC Bogus, 9 DNSKEY Missing, 18 Prohibited, 22 No Reachable Authority."), lesson: "network-status-catalog" },
    { term: "421 Misdirected Request", track: "networking", def: T("HTTP status meaning 'this connection can't serve that host': typically HTTP/2 connection coalescing to the wrong server, or a Host/SNI mismatch. The client retries on a new connection.", "סטטוס HTTP שאומר 'החיבור הזה לא יכול לשרת את ה-host הזה': בדרך כלל connection coalescing של HTTP/2 לשרת הלא נכון, או אי התאמה בין Host ל-SNI. הקליינט מנסה שוב בחיבור חדש."), lesson: "http-status-codes-complete" },
    { term: "Range request", track: "networking", aliases: ["206 Partial Content", "Partial Content"], def: T("A request with a Range header (bytes=0-99) answered with 206 Partial Content and Content-Range; powers video seeking and resumable downloads. Out of bounds gives 416.", "בקשה עם header של Range (bytes=0-99) שנענית ב-206 Partial Content וב-Content-Range; זה מה שמאפשר קפיצה בווידאו והורדות שממשיכות. מחוץ לטווח מקבלים 416."), lesson: "http-status-codes-complete" }
  );

  /* ================================================================== scenario */
  INFRA.scenarios.push({
    id: "close-wait-pileup-502s",
    icon: "🧟",
    title: T("502s that grow every day until someone restarts the pods", "502 שגדלים כל יום עד שמישהו מפעיל מחדש את ה-Pod-ים"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "Thursday 09:40. The payments-api (Go, 4 Pods behind an AWS ALB) pages: 502 rate 2.1% and climbing. The team says 'it does this every few days; we restart the Pods and it goes away'. Last restart was Monday. No deploy since. What do you look at first?",
          "יום חמישי, 09:40. ה-payments-api (Go, ארבעה Pod-ים מאחורי AWS ALB) מעיר אותך: קצב 502 של 2.1% ועולה. הצוות אומר 'זה קורה כל כמה ימים; מפעילים מחדש את ה-Pod-ים וזה עובר'. ההפעלה מחדש האחרונה הייתה ביום שני. אין deploy מאז. על מה אתה מסתכל קודם?"
        ),
        data: "CloudWatch (1 h):  HTTPCode_ELB_502_Count 3,912   HTTPCode_Target_5XX_Count 0\n                   TargetResponseTime p99 210 ms   HealthyHostCount 4\n502 rate by day:   Mon 0.02%  Tue 0.1%  Wed 0.6%  Thu 2.1%\nkubectl get pods -l app=payments-api  ->  4/4 Running, 0 restarts, age 3d",
        choices: [
          { label: T("Restart the Pods now, as usual, and look later", "להפעיל מחדש את ה-Pod-ים עכשיו, כרגיל, ולבדוק אחר כך"), next: "s1b", score: 2, feedback: T("It will stop the bleeding for a day or two, and you lose the evidence. A sawtooth that grows since the last restart is a leak; look at it live first (it takes two minutes).", "זה יעצור את הדימום ליום או יומיים, ואתה מאבד את הראיות. מסור שגדל מאז ההפעלה מחדש האחרונה הוא דליפה; תסתכל עליה בזמן אמת קודם (זה לוקח שתי דקות).") },
          { label: T("Note: ALB-generated 502s, growing since the last restart. Exec into a Pod and look at sockets and fds", "לשים לב: 502 שה-ALB מייצר, וגדלים מאז ההפעלה מחדש. להיכנס ל-Pod ולבדוק sockets ו-fds"), next: "s2", score: 10, feedback: T("Right. ELB_502 with Target_5XX at 0 means the app never answered; growth since restart says something accumulates.", "נכון. ELB_502 כש-Target_5XX על 0 אומר שהאפליקציה אף פעם לא ענתה; גדילה מאז ההפעלה מחדש אומרת שמשהו מצטבר.") },
          { label: T("Raise the ALB idle timeout from 60 s to 300 s", "להעלות את ה-idle timeout של ה-ALB מ-60 ל-300 שניות"), next: "s1b", score: 0, feedback: T("A timeout mismatch doesn't grow day by day. And raising the LB timeout above the app's keep-alive makes 502s worse, not better.", "חוסר התאמה ב-timeouts לא גדל מיום ליום. והעלאת ה-timeout של ה-LB מעל ה-keep-alive של האפליקציה רק מחמירה את ה-502.") }
        ]
      },
      s1b: {
        text: T(
          "Thirty minutes later the 502 rate is back at 2%+ on the Pods you didn't touch, and the restarted ones look clean. Your lead asks: 'what is actually accumulating?' You exec into one of the older Pods.",
          "אחרי חצי שעה קצב ה-502 שוב מעל 2% ב-Pod-ים שלא נגעת בהם, וה-Pod-ים שהופעלו מחדש נראים נקיים. ראש הצוות שואל: 'מה בעצם מצטבר שם?' אתה נכנס לאחד ה-Pod-ים הוותיקים."
        ),
        choices: [
          { label: T("Look at socket states and fd usage inside the Pod", "לבדוק מצבי sockets וצריכת fd בתוך ה-Pod"), next: "s2", score: 5, feedback: T("Back on track.", "חזרת למסלול.") }
        ]
      },
      s2: {
        text: T("Inside a 3-day-old Pod (kubectl debug with netshoot, sharing the process namespace):", "בתוך Pod בן שלושה ימים (kubectl debug עם netshoot, עם שיתוף ה-process namespace):"),
        data: "$ ss -s\nTCP:   58210 (estab 412, closed 210, orphaned 0, timewait 190)\n$ ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn\n  57402 CLOSE-WAIT\n    412 ESTAB\n    190 TIME-WAIT\n      1 LISTEN\n$ ss -tan state close-wait | awk 'NR>1 {print $4}' | sort | uniq -c | sort -rn | head -2\n  57380 203.0.113.40:443      # the card-processor partner API\n     22 10.0.7.12:5432\n$ ls /proc/1/fd | wc -l ; grep 'open files' /proc/1/limits\n64012\nMax open files   65536   65536   files\n$ kubectl logs payments-api-7d9c-x2k4f | tail -2\nhttp: Accept error: accept tcp [::]:8080: accept4: too many open files; retrying in 1s",
        choices: [
          { label: T("CLOSE_WAIT toward the partner: our code never closes those connections. fds are nearly exhausted, so accept fails and the ALB gets resets (502). Find the leak in the outbound client code", "CLOSE_WAIT מול השותף: הקוד שלנו אף פעם לא סוגר את החיבורים האלה. ה-fds כמעט נגמרו, אז accept נכשל וה-ALB מקבל resets (502). לחפש את הדליפה בקוד של הקליינט היוצא"), next: "s3", score: 10, feedback: T("Exactly. The partner closes idle connections (FIN), our side never calls close, each one holds an fd forever. At ~64k fds, accept4 fails with EMFILE.", "בדיוק. השותף סוגר חיבורים idle (FIN), הצד שלנו אף פעם לא קורא ל-close, וכל אחד מחזיק fd לנצח. בסביבות 64 אלף fds, accept4 נכשל עם EMFILE.") },
          { label: T("The partner API is attacking us; block 203.0.113.40", "ה-API של השותף תוקף אותנו; לחסום את 203.0.113.40"), next: "lose", score: 0, feedback: T("CLOSE_WAIT is our side's state: the peer politely closed and we didn't. Blocking the card processor stops all payments.", "CLOSE_WAIT הוא מצב בצד שלנו: הצד השני סגר בנימוס ואנחנו לא. חסימת מעבד הכרטיסים עוצרת את כל התשלומים.") },
          { label: T("Raise the fd limit to 1,048,576 and close the incident", "להעלות את מגבלת ה-fd ל-1,048,576 ולסגור את התקלה"), next: "s2b", score: 3, feedback: T("It buys weeks, not a fix: the leak keeps growing, and you'll also burn memory and conntrack entries. OK as a stopgap only alongside a real fix.", "זה קונה שבועות, לא תיקון: הדליפה ממשיכה לגדול, ואתה גם שורף זיכרון ורשומות conntrack. בסדר רק כפתרון ביניים לצד תיקון אמיתי.") }
        ]
      },
      s2b: {
        text: T("The limit is raised in the Deployment and the Pods roll. The 502s disappear... and a week later CLOSE_WAIT is at 400k per Pod and memory alerts fire. You go back to the code.", "המגבלה הועלתה ב-Deployment וה-Pod-ים מתחלפים. ה-502 נעלמים... ושבוע אחר כך יש 400 אלף CLOSE_WAIT בכל Pod והתראות הזיכרון מתחילות. אתה חוזר לקוד."),
        choices: [
          { label: T("Search the partner client code for responses that aren't closed", "לחפש בקוד הקליינט של השותף תשובות שלא נסגרות"), next: "s3", score: 4, feedback: T("Better late than never.", "עדיף מאוחר מאשר אף פעם.") }
        ]
      },
      s3: {
        text: T("You open the partner client. The happy path looks fine. Which line is the bug?", "אתה פותח את הקליינט של השותף. המסלול התקין נראה בסדר. איזו שורה היא הבאג?"),
        data: "func (c *Client) Authorize(ctx context.Context, req AuthReq) (*AuthResp, error) {\n    resp, err := c.http.Do(newRequest(ctx, req))\n    if err != nil {\n        return nil, err\n    }\n    if resp.StatusCode != http.StatusOK {          // partner returns 402 for declined cards\n        return nil, fmt.Errorf(\"partner: %d\", resp.StatusCode)\n    }\n    defer resp.Body.Close()\n    return decode(resp.Body)\n}\n\n// Grafana: partner 402 (card declined) ~ 9% of calls, steady",
        choices: [
          { label: T("The early return on non-200 skips resp.Body.Close(): every declined card leaks a connection. Move defer resp.Body.Close() right after the err check (and drain the body)", "ה-return המוקדם על תשובה שאינה 200 מדלג על resp.Body.Close(): כל כרטיס שנדחה מדליף חיבור. להעביר את defer resp.Body.Close() מיד אחרי בדיקת ה-err (ולרוקן את ה-body)"), next: "s4", score: 10, feedback: T("Right. In Go an unclosed body keeps the connection out of the pool forever; when the partner closes it after its idle timeout, the socket sits in CLOSE_WAIT. 9% declines x traffic = the daily growth you saw.", "נכון. ב-Go, body שלא נסגר מוציא את החיבור מה-pool לתמיד; כשהשותף סוגר אותו אחרי ה-idle timeout שלו, ה-socket נשאר ב-CLOSE_WAIT. 9% דחיות כפול התעבורה = הגדילה היומית שראית.") },
          { label: T("decode is slow; add a timeout to the context", "decode איטי; להוסיף timeout ל-context"), next: "s3b", score: 2, feedback: T("A timeout cancels the request, but if nobody closes the body on the error path, the connection still isn't released.", "timeout מבטל את הבקשה, אבל אם אף אחד לא סוגר את ה-body במסלול השגיאה, החיבור עדיין לא משתחרר.") }
        ]
      },
      s3b: {
        text: T("You add the timeout and deploy to one Pod. Its CLOSE_WAIT count keeps growing at the same rate (about 9% of partner calls). The non-200 branch stands out.", "אתה מוסיף timeout ומעלה ל-Pod אחד. מספר ה-CLOSE_WAIT בו ממשיך לגדול באותו קצב (בערך 9% מהקריאות לשותף). הענף של תשובה שאינה 200 בולט."),
        choices: [
          { label: T("Close the body on every path, right after the err check", "לסגור את ה-body בכל מסלול, מיד אחרי בדיקת ה-err"), next: "s4", score: 5, feedback: T("That's the fix.", "זה התיקון.") }
        ]
      },
      s4: {
        text: T("The fix is deployed. CLOSE_WAIT stays under 20 per Pod for 24 hours and fds are flat at ~300. But the ALB still shows a small, steady 502 rate (0.02%), mostly on the first request after a quiet minute. The ALB access log:", "התיקון עלה. ה-CLOSE_WAIT נשאר מתחת ל-20 בכל Pod במשך 24 שעות, וה-fds יציבים סביב 300. אבל ה-ALB עדיין מראה קצב 502 קטן ויציב (0.02%), בעיקר בבקשה הראשונה אחרי דקה שקטה. ה-access log של ה-ALB:"),
        data: "elb_status_code=502 target_status_code=- request_processing_time=0.000 target_processing_time=-1\n\n// main.go\nsrv := &http.Server{\n    Addr:        \":8080\",\n    ReadTimeout: 10 * time.Second,\n    IdleTimeout: 30 * time.Second,   // ALB idle_timeout.timeout_seconds = 60\n}",
        choices: [
          { label: T("Keep-alive mismatch: the app closes idle connections after 30 s, but the ALB reuses them for up to 60 s. Set IdleTimeout above the ALB's (e.g. 75 s)", "חוסר התאמה ב-keep-alive: האפליקציה סוגרת חיבורים idle אחרי 30 שניות, אבל ה-ALB משתמש בהם עד 60 שניות. להגדיר IdleTimeout מעל של ה-ALB (למשל 75 שניות)"), next: "win", score: 10, feedback: T("Correct. The backend's idle timeout must be longer than the LB's, so the LB is always the side that closes idle connections.", "נכון. ה-idle timeout של ה-backend חייב להיות ארוך משל ה-LB, כדי שה-LB תמיד יהיה הצד שסוגר חיבורים idle.") },
          { label: T("Lower the ALB idle timeout to 10 s", "להוריד את ה-idle timeout של ה-ALB ל-10 שניות"), next: "win", score: 6, feedback: T("Also removes the race (LB < app), but it also cuts the client-side idle timeout, which hurts long requests and WebSockets. Raising the app's timeout is the cleaner fix.", "גם זה מבטל את ה-race (ה-LB קצר מהאפליקציה), אבל זה גם מקצר את ה-idle timeout מול הקליינטים, ופוגע בבקשות ארוכות וב-WebSockets. להעלות את ה-timeout של האפליקציה זה התיקון הנקי יותר.") },
          { label: T("Ignore it: 0.02% is noise", "להתעלם: 0.02% זה רעש"), next: "lose", score: 0, feedback: T("It's a known, deterministic race that fails real payment calls. It's a one-line fix.", "זה race ידוע ודטרמיניסטי שמכשיל קריאות תשלום אמיתיות. זה תיקון של שורה אחת.") }
        ]
      },
      win: {
        text: T(
          "Resolved. Root causes: (1) an unclosed response body on the non-200 path leaked a connection per declined card, piling CLOSE_WAIT until EMFILE broke accept and the ALB returned 502; (2) the app's idle timeout (30 s) was shorter than the ALB's (60 s). Follow-ups: alert on CLOSE_WAIT count and fd usage above 70% of the limit, a linter for unclosed bodies (bodyclose), and a runbook line: 'never restart a leaking Pod before capturing ss -s and /proc/PID/fd'.",
          "נפתר. סיבות השורש: (1) body של תשובה שלא נסגר במסלול של תשובה שאינה 200 הדליף חיבור על כל כרטיס שנדחה, וה-CLOSE_WAIT הצטבר עד ש-EMFILE שבר את accept וה-ALB החזיר 502; (2) ה-idle timeout של האפליקציה (30 שניות) היה קצר משל ה-ALB (60 שניות). משימות המשך: התראה על מספר ה-CLOSE_WAIT ועל צריכת fd מעל 70% מהמגבלה, linter לגופי תשובה שלא נסגרו (bodyclose), ושורה ב-runbook: 'אף פעם לא מפעילים מחדש Pod שדולף לפני ששומרים ss -s ו-/proc/PID/fd'."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The incident drags on. Payments fail intermittently for another week while the CLOSE_WAIT pile (and then the residual 502s) keep coming back. The postmortem's first lesson: a growing number of sockets in CLOSE_WAIT is always a bug in your own process, and a 502 with target_status_code '-' means the app never answered.",
          "התקלה נמשכת. תשלומים נכשלים לסירוגין עוד שבוע, בזמן שערימת ה-CLOSE_WAIT (ואחריה ה-502 שנשארו) ממשיכים לחזור. הלקח הראשון בתחקיר: מספר גדל של sockets ב-CLOSE_WAIT הוא תמיד באג בתהליך שלך, ו-502 עם target_status_code '-' אומר שהאפליקציה אף פעם לא ענתה."
        ),
        end: "lose"
      }
    },
    lessons: ["network-status-catalog", "net-tcp-deep", "http-status-errors", "net-errors-by-layer"]
  });
})();
