window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* A static site / SPA on AWS, production-grade: private S3 + CloudFront (OAC), ACM + Route 53,
   SPA routing with CloudFront Functions, cache policies, OIDC deploys, Terraform. */
(function () {
  const T = (en, he) => ({ en, he });

  INFRA.lessons.push({
    id: "s3-cloudfront-static-site",
    track: "cloud",
    order: 168,
    icon: "🪣",
    level: 2,
    minutes: 16,
    title: T("S3 + CloudFront the production way: OAC, ACM, SPA routing, cache policies, OIDC deploys, Terraform",
             "S3 ו-CloudFront כמו בפרודקשן: OAC, ACM, routing של SPA, cache policies, deploy עם OIDC ו-Terraform"),
    tldr: T(
      "A private bucket (Block Public Access on) that only your CloudFront distribution can read through OAC and an aws:SourceArn condition; an ACM certificate in us-east-1 and Route 53 alias A/AAAA records at the apex; a CloudFront Function that rewrites deep links to /index.html; hashed assets cached for a year and HTML set to no-cache; a GitHub Actions deploy with OIDC that uploads assets first, HTML last, and never deletes the previous build right away.",
      "Bucket פרטי (Block Public Access דלוק) שרק ה-distribution שלך יכול לקרוא ממנו, דרך OAC ותנאי aws:SourceArn. תעודת ACM ב-us-east-1 ורשומות alias מסוג A ו-AAAA ב-apex של Route 53. פונקציה של CloudFront שמשכתבת deep links לקובץ index.html. Assets עם hash נשמרים ב-cache לשנה, ו-HTML מקבל no-cache. Deploy ב-GitHub Actions עם OIDC שמעלה קודם assets ורק בסוף HTML, ולא מוחק מיד את ה-build הקודם."
    ),
    intro: {
      en: `<p>The frontend team hands you a folder called <code>dist/</code> and one request: put it on <code>example.com</code>, inside the company's AWS account, by the end of the week. It's only static files, so how hard can it be? You create a bucket, switch on website hosting, make it public, and the page loads.</p>
<p>Then the questions arrive. Security wants to know why there is a public bucket. A user who refreshes <code>/settings/billing</code> gets an error page. And the first deploy leaves some people with a blank screen, while everybody in the office sees the new version.</p>
<p>In this lesson we build the version that has an answer to each of these: a private bucket, a real domain with TLS, working deep links, caching that doesn't serve yesterday's page, and a deploy that breaks nobody. By the end you'll have the whole stack in Terraform and know what each block is for.</p>`,
      he: `<p>צוות ה-frontend נותן לך תיקייה בשם <code>dist/</code> ובקשה אחת: להעלות אותה ל-<code>example.com</code>, בתוך חשבון ה-AWS של החברה, עד סוף השבוע. אלה רק קבצים סטטיים, כמה מסובך זה כבר יכול להיות? אתה יוצר bucket, מפעיל website hosting, הופך אותו לציבורי, והדף נטען.</p>
<p>ואז מתחילות השאלות. אנשי האבטחה רוצים לדעת למה יש bucket ציבורי. משתמש שעשה refresh ב-<code>/settings/billing</code> מקבל דף שגיאה. וה-deploy הראשון משאיר חלק מהאנשים עם מסך לבן, בזמן שבמשרד כולם רואים את הגרסה החדשה.</p>
<p>בשיעור הזה נבנה את הגרסה שיש לה תשובה לכל אחת מהשאלות: bucket פרטי, דומיין אמיתי עם TLS, קישורים עמוקים שעובדים, cache שלא מגיש את הדף של אתמול, ו-deploy שלא שובר לאף אחד. בסוף יהיה לך כל ה-stack ב-Terraform, ותדע בשביל מה כל בלוק נמצא שם.</p>`
    },
    analogy: T(
      "Think of a warehouse and a chain of shops. The warehouse (S3) has no shop window and no public door; only the company's own trucks (CloudFront, identified by OAC) may load goods. The shops (edge locations) keep popular items on the shelf. Sealed, numbered boxes (hashed assets) can stay on the shelf for a year, because a new version gets a new number. The menu board at the entrance (index.html) is checked against the warehouse every morning, because it tells customers which boxes to ask for. Swap the boxes before the menu board, never after.",
      "תחשוב על מחסן ורשת חנויות. למחסן (S3) אין חלון ראווה ואין דלת לקהל, ורק המשאיות של החברה (CloudFront, שמזוהות דרך OAC) מורשות להעמיס סחורה. החנויות (ה-edge locations) מחזיקות על המדף את הפריטים הפופולריים. ארגזים סגורים וממוספרים (assets עם hash) יכולים לשבת על המדף שנה, כי לגרסה חדשה יש מספר חדש. לוח התפריט בכניסה (index.html) נבדק מול המחסן כל בוקר, כי הוא אומר ללקוחות אילו ארגזים לבקש. מחליפים את הארגזים לפני לוח התפריט, אף פעם לא אחריו."
    ),
    sections: [
      {
        h: T("A private bucket that only CloudFront can read", "Bucket פרטי שרק CloudFront יכול לקרוא ממנו"),
        body: T(
          `<p>The lesson <a href="#/lesson/static-site-hosting">static-site-hosting</a> gave the outline: files in S3, a CDN in front. Now we build it piece by piece, starting with the question from security. The bucket doesn't have to be public at all. We use a <strong>regular S3 bucket</strong> through its REST endpoint, with Block Public Access fully on and Object Ownership set to "bucket owner enforced", and only CloudFront is allowed in.</p>
<p>The mechanism is called <strong>Origin Access Control (OAC)</strong>. CloudFront signs every request to the bucket with SigV4 as the service principal <code>cloudfront.amazonaws.com</code>, and the bucket policy decides whether to accept it. In the policy below, look at the last part, the <code>Condition</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudFrontServicePrincipalReadOnly",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::example-com-site/*",
    "Condition": { "StringEquals": {
      "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E1ABCDEF2GHIJ"
    } }
  }]
}</pre>
<p>The policy lets the CloudFront service in, but only on behalf of one distribution. Without the <code>AWS:SourceArn</code> condition, <em>any</em> CloudFront distribution in any account could read your bucket.</p>
<p>In older guides you'll meet <strong>Origin Access Identity (OAI)</strong> instead. AWS recommends OAC, because it also supports SSE-KMS, all regions (including opt-in regions) and PUT/DELETE. Migrating is safe if the policy allows both for one deploy, and you drop the OAI statement afterwards. Keep the signing behavior on <code>always</code>.</p>
<p>You'll also meet the other address that S3 offers, the website endpoint, which is what the first attempt in our story used. Compare the two, and notice the "Bucket" row:</p>
<table><tr><th></th><th>REST endpoint + OAC</th><th>S3 website endpoint</th></tr>
<tr><td>Host name</td><td><code>bucket.s3.eu-west-1.amazonaws.com</code></td><td><code>bucket.s3-website-eu-west-1.amazonaws.com</code></td></tr>
<tr><td>Bucket</td><td>Private</td><td>Must be publicly readable</td></tr>
<tr><td>Protocol to origin</td><td>HTTPS, signed</td><td>HTTP only</td></tr>
<tr><td>CloudFront origin type</td><td>S3 origin with OAC</td><td>Custom origin (no OAC, no OAI)</td></tr>
<tr><td>Index in subfolders, redirect rules</td><td>Do it in a CloudFront Function</td><td>Built in</td></tr></table>
<p>The website endpoint forces the bucket to be public and talks plain HTTP. It still makes sense in two cases: a <strong>redirect-only bucket</strong> (old domain to new one, with no content to protect), or a legacy site that depends on S3 routing rules and isn't worth migrating. For anything new, a small CloudFront Function, which we'll write in section 3, replaces both of its extra features.</p>
<blockquote>⚠️ Production tip: test the lock, not just the door. <code>curl -I https://example-com-site.s3.eu-west-1.amazonaws.com/index.html</code> must return <strong>403</strong>, while the same path through the distribution returns 200.</blockquote>
<p>The files are safe now, but visitors reach them at a <code>cloudfront.net</code> address. Next we give the site its real name.</p>`,
          `<p>השיעור <a href="#/lesson/static-site-hosting">static-site-hosting</a> נתן את קווי המתאר: קבצים ב-S3 ו-CDN מלפנים. עכשיו בונים את זה חלק אחר חלק, ומתחילים מהשאלה של אנשי האבטחה. ה-bucket בכלל לא חייב להיות ציבורי. נשתמש ב-<strong>bucket רגיל של S3</strong> דרך ה-REST endpoint שלו, עם Block Public Access דלוק במלואו ועם Object Ownership במצב "bucket owner enforced", ורק CloudFront יורשה להיכנס.</p>
<p>המנגנון נקרא <strong>Origin Access Control (OAC)</strong>. CloudFront חותם כל בקשה ל-bucket עם SigV4, בשם ה-service principal שנקרא <code>cloudfront.amazonaws.com</code>, וה-bucket policy מחליט אם לקבל אותה. ב-policy הבא הסתכל על החלק האחרון, ה-<code>Condition</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudFrontServicePrincipalReadOnly",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::example-com-site/*",
    "Condition": { "StringEquals": {
      "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E1ABCDEF2GHIJ"
    } }
  }]
}</pre>
<p>ה-policy מכניס את השירות CloudFront, אבל רק כשהוא פועל בשם distribution אחד. בלי התנאי <code>AWS:SourceArn</code>, <em>כל</em> distribution של CloudFront בכל account היה יכול לקרוא מה-bucket שלך.</p>
<p>במדריכים ישנים תפגוש במקום זה את <strong>Origin Access Identity (OAI)</strong>. ב-AWS ממליצים על OAC, כי הוא תומך גם ב-SSE-KMS, בכל ה-regions (כולל opt-in) וב-PUT ו-DELETE. המעבר בטוח אם ה-policy מרשה את שניהם במשך deploy אחד, ורק אחר כך מורידים את ה-statement של OAI. את ה-signing behavior משאירים על <code>always</code>.</p>
<p>תפגוש גם את הכתובת השנייה ש-S3 מציע, ה-website endpoint. בה השתמש הניסיון הראשון בסיפור שלנו. השווה בין השתיים, ושים לב לשורה של ה-bucket:</p>
<table><tr><th></th><th>REST endpoint עם OAC</th><th>S3 website endpoint</th></tr>
<tr><td>שם ה-host</td><td><code>bucket.s3.eu-west-1.amazonaws.com</code></td><td><code>bucket.s3-website-eu-west-1.amazonaws.com</code></td></tr>
<tr><td>Bucket</td><td>פרטי</td><td>חייב להיות קריא לכולם</td></tr>
<tr><td>פרוטוקול ל-origin</td><td>HTTPS, חתום</td><td>HTTP בלבד</td></tr>
<tr><td>סוג ה-origin ב-CloudFront</td><td>S3 origin עם OAC</td><td>Custom origin (בלי OAC ובלי OAI)</td></tr>
<tr><td>Index בתתי-תיקיות, חוקי redirect</td><td>עושים ב-CloudFront Function</td><td>מובנה</td></tr></table>
<p>ה-website endpoint מחייב bucket ציבורי ומדבר HTTP לא מוצפן. הוא עדיין הגיוני בשני מקרים: <strong>bucket שכל תפקידו redirect</strong> (מדומיין ישן לחדש, בלי תוכן שצריך להגן עליו), או אתר ישן שתלוי בחוקי routing של S3 ולא שווה להעביר אותו. בכל דבר חדש, CloudFront Function קטנה, שנכתוב בחלק 3, מחליפה את שני הפיצ'רים הנוספים שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: בודקים את המנעול, לא רק את הדלת. הפקודה <code>curl -I https://example-com-site.s3.eu-west-1.amazonaws.com/index.html</code> חייבת להחזיר <strong>403</strong>, ואותו נתיב דרך ה-distribution מחזיר 200.</blockquote>
<p>הקבצים מוגנים, אבל המבקרים מגיעים אליהם בכתובת של <code>cloudfront.net</code>. השלב הבא הוא לתת לאתר את השם האמיתי שלו.</p>`
        )
      },
      {
        h: T("The real domain: certificate, DNS and security headers", "הדומיין האמיתי: תעודה, DNS ו-security headers"),
        body: T(
          `<p>To answer on <code>example.com</code>, CloudFront needs a certificate for that name, and here is the first trap: <strong>the certificate must be in us-east-1</strong>. CloudFront is a global service that reads viewer certificates only from ACM in N. Virginia, whatever region the bucket lives in.</p>
<p>Request it with DNS validation. ACM gives you one CNAME per name to add to your zone, which proves that you control the domain. The second command prints those CNAMEs:</p>
<pre>aws acm request-certificate --region us-east-1 \\
  --domain-name example.com --subject-alternative-names www.example.com \\
  --validation-method DNS
aws acm describe-certificate --region us-east-1 --certificate-arn arn:aws:acm:us-east-1:111122223333:certificate/... \\
  --query 'Certificate.DomainValidationOptions[].ResourceRecord'</pre>
<p>As long as the CNAME stays in the zone, ACM renews the certificate on its own, so don't "clean it up" later. Public ACM certificates used by CloudFront cost nothing.</p>
<p>Now point the name at the distribution. Add both names to its <em>alternate domain names</em> (<code>aliases</code>), and then create <strong>alias</strong> records in Route 53, of type <strong>A and AAAA</strong> (with IPv6 enabled on the distribution), that point at <code>d1234abcd.cloudfront.net</code>. An alias works at the apex, the bare <code>example.com</code>, where DNS forbids a CNAME, and Route 53 doesn't charge for alias queries to CloudFront. If your DNS is hosted elsewhere, use a CNAME for <code>www</code> and that provider's ALIAS or flattening feature for the apex.</p>
<p>Pick one canonical host and send the other one to it with a 301; the function in the next section does that. For the viewer settings choose <code>sni-only</code>, a minimum protocol of <code>TLSv1.2_2021</code>, and the viewer protocol policy <code>redirect-to-https</code>.</p>
<p>With no web server of our own, who adds the <strong>security headers</strong>? A <strong>response headers policy</strong> attached to the cache behavior. The managed <code>Managed-SecurityHeadersPolicy</code> adds HSTS, <code>X-Content-Type-Options</code>, <code>X-Frame-Options</code>, <code>Referrer-Policy</code> and <code>X-XSS-Protection</code>. A Content Security Policy (CSP) depends on your site, so when you need one you create a policy of your own. The CSP is the last entry here:</p>
<pre>aws cloudfront create-response-headers-policy --response-headers-policy-config '{
  "Name": "site-security",
  "SecurityHeadersConfig": {
    "StrictTransportSecurity": { "Override": true, "AccessControlMaxAgeSec": 63072000, "IncludeSubdomains": true },
    "ContentTypeOptions": { "Override": true },
    "FrameOptions": { "Override": true, "FrameOption": "DENY" },
    "ReferrerPolicy": { "Override": true, "ReferrerPolicy": "strict-origin-when-cross-origin" },
    "ContentSecurityPolicy": { "Override": true,
      "ContentSecurityPolicy": "default-src '\\''self'\\''; img-src '\\''self'\\'' data:; connect-src '\\''self'\\'' https://api.example.com" }
  } }'</pre>
<p>This CSP lets the page load only its own files, plus <code>data:</code> images and calls to one API. The awkward <code>'\\''</code> is just how a shell writes a single quote inside a single-quoted string.</p>
<p>What about a <strong>WAF</strong>? For a pure static site it's optional: there is no server to exploit, and CloudFront absorbs common DDoS. Add a web ACL (created with scope CLOUDFRONT, in us-east-1) when you need rate limiting, geo blocking or bot control, or when the same distribution also routes <code>/api/*</code> to a backend.</p>
<p>The home page now loads on the real domain. Try <code>/settings/billing</code> and refresh, and you're back to the error page.</p>`,
          `<p>כדי לענות על <code>example.com</code>, ל-CloudFront צריכה להיות תעודה לשם הזה, וכאן מחכה המלכודת הראשונה: <strong>התעודה חייבת להיות ב-us-east-1</strong>. CloudFront הוא שירות גלובלי, והוא קורא תעודות viewer רק מ-ACM ב-N. Virginia, לא משנה באיזה region נמצא ה-bucket.</p>
<p>מבקשים אותה עם DNS validation. ACM נותן CNAME אחד לכל שם, ואתה מוסיף אותו ל-zone וכך מוכיח שהדומיין בשליטתך. הפקודה השנייה מדפיסה את ה-CNAMEs האלה:</p>
<pre>aws acm request-certificate --region us-east-1 \\
  --domain-name example.com --subject-alternative-names www.example.com \\
  --validation-method DNS
aws acm describe-certificate --region us-east-1 --certificate-arn arn:aws:acm:us-east-1:111122223333:certificate/... \\
  --query 'Certificate.DomainValidationOptions[].ResourceRecord'</pre>
<p>כל עוד ה-CNAME נשאר ב-zone, ה-ACM מחדש את התעודה לבד, אז אל "תנקה" אותו אחר כך. תעודות ACM ציבוריות שמשמשות את CloudFront לא עולות כסף.</p>
<p>עכשיו מפנים את השם אל ה-distribution. מוסיפים את שני השמות ל-<em>alternate domain names</em> שלו (השדה <code>aliases</code>), ואז יוצרים ב-Route 53 רשומות <strong>alias</strong> מסוג <strong>A ו-AAAA</strong> (כש-IPv6 דלוק ב-distribution) שמצביעות על <code>d1234abcd.cloudfront.net</code>. רשומת alias עובדת גם ב-apex, כלומר על <code>example.com</code> עצמו, מקום שבו ה-DNS אוסר CNAME, ו-Route 53 לא גובה על שאילתות alias ל-CloudFront. אם ה-DNS אצל ספק אחר, משתמשים ב-CNAME בשביל <code>www</code> וב-ALIAS או ב-flattening של אותו ספק בשביל ה-apex.</p>
<p>בוחרים host קנוני אחד, ומהשני עושים אליו 301. הפונקציה בחלק הבא תעשה את זה. בהגדרות ה-viewer בוחרים <code>sni-only</code>, פרוטוקול מינימלי <code>TLSv1.2_2021</code>, ו-viewer protocol policy על <code>redirect-to-https</code>.</p>
<p>אין לנו שרת web משלנו, אז מי מוסיף את ה-<strong>security headers</strong>? <strong>Response headers policy</strong> שמחוברת ל-cache behavior. ה-policy המנוהלת <code>Managed-SecurityHeadersPolicy</code> מוסיפה HSTS, <code>X-Content-Type-Options</code>, <code>X-Frame-Options</code>, <code>Referrer-Policy</code> ו-<code>X-XSS-Protection</code>. Content Security Policy (או CSP) תלוי באתר שלך, אז כשצריך אותו יוצרים policy משלך. ה-CSP הוא הערך האחרון כאן:</p>
<pre>aws cloudfront create-response-headers-policy --response-headers-policy-config '{
  "Name": "site-security",
  "SecurityHeadersConfig": {
    "StrictTransportSecurity": { "Override": true, "AccessControlMaxAgeSec": 63072000, "IncludeSubdomains": true },
    "ContentTypeOptions": { "Override": true },
    "FrameOptions": { "Override": true, "FrameOption": "DENY" },
    "ReferrerPolicy": { "Override": true, "ReferrerPolicy": "strict-origin-when-cross-origin" },
    "ContentSecurityPolicy": { "Override": true,
      "ContentSecurityPolicy": "default-src '\\''self'\\''; img-src '\\''self'\\'' data:; connect-src '\\''self'\\'' https://api.example.com" }
  } }'</pre>
<p>ה-CSP הזה מרשה לדף לטעון רק קבצים של עצמו, ובנוסף תמונות מסוג <code>data:</code> וקריאות ל-API אחד. הרצף המוזר <code>'\\''</code> הוא פשוט הדרך של ה-shell לכתוב גרש בתוך מחרוזת שמוקפת בגרשים.</p>
<p>ומה עם <strong>WAF</strong>? באתר סטטי טהור הוא אופציונלי: אין שרת לפרוץ אליו, ו-CloudFront סופג DDoS נפוץ. מוסיפים web ACL (שנוצר עם scope של CLOUDFRONT, ב-us-east-1) כשצריך rate limiting, חסימה לפי מדינה או bot control, או כשאותו distribution מנתב גם את <code>/api/*</code> ל-backend.</p>
<p>דף הבית כבר נטען בדומיין האמיתי. עכשיו נסה את <code>/settings/billing</code>, עשה refresh, וחזרת לדף השגיאה.</p>`
        )
      },
      {
        h: T("Why /settings/billing breaks, and the function that fixes it", "למה /settings/billing נשבר, והפונקציה שמתקנת את זה"),
        body: T(
          `<p>In a single-page app (SPA), <code>/settings/billing</code> exists only inside the JavaScript. While you click around, the browser never asks the server for it. On a refresh it does, and S3 has no object with that name. The setting <code>default_root_object = "index.html"</code> doesn't help, because it applies <strong>only to the root</strong> (<code>/</code>). And since CloudFront has no <code>s3:ListBucket</code> permission, S3 won't even say that the file is missing: it answers <strong>403</strong>, not 404.</p>
<p>There are two ways to fix it. The first is <strong>custom error responses</strong>: turn 403 and 404 into <code>/index.html</code> with status 200. It needs no code, but it applies to the <strong>whole distribution</strong>. An image that is really missing returns 200 with HTML. A missing JavaScript chunk also returns HTML, and the browser reports <code>Unexpected token '&lt;'</code>. If the distribution routes <code>/api/*</code> to a backend, its 403 and 404 JSON answers become 200 HTML too. And your monitoring never sees a 404 again.</p>
<p>The second way is a <strong>CloudFront Function</strong> on the viewer-request event, a small script that runs on every request. It changes the path only when the path looks like a route. Follow the three <code>if</code> lines:</p>
<pre>// spa-rewrite.js  (runtime cloudfront-js-2.0, viewer-request)
function handler(event) {
  var req = event.request;
  var host = req.headers.host.value;
  if (host.startsWith('www.')) {                      // one canonical host
    return { statusCode: 301, statusDescription: 'Moved Permanently',
             headers: { location: { value: 'https://' + host.slice(4) + req.uri } } };
  }
  if (req.uri.startsWith('/api/')) return req;        // other behaviors stay untouched
  if (!req.uri.includes('.')) req.uri = '/index.html'; // route without a file extension
  return req;
}</pre>
<p>First it sends <code>www</code> to the canonical host, then it leaves API calls alone, and then it treats a path without a dot as a route and asks for <code>/index.html</code>. The function runs before the cache lookup, so all deep links share one cache entry, and a missing file still returns an honest 403 or 404. This is the option we'll use.</p>
<p>A static site with many pages (Hugo, Astro, Docusaurus) needs something slightly different, called <strong>pretty URLs</strong>: both <code>/about</code> and <code>/about/</code> should serve <code>/about/index.html</code>. This is the sample from AWS, and it does the job the S3 website endpoint used to do:</p>
<pre>function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.endsWith('/')) {
    request.uri += 'index.html';          // /about/  -&gt; /about/index.html
  } else if (!uri.includes('.')) {
    request.uri += '/index.html';         // /about   -&gt; /about/index.html
  }
  return request;
}</pre>
<blockquote>💡 Real world: the "no dot means a route" rule breaks on routes like <code>/users/jane.doe</code>. If your app has such routes, match on a known prefix list or on the file extensions you actually ship (<code>.js .css .png .svg .woff2 ...</code>) instead.</blockquote>
<p>Every page opens now. The next surprise comes with the second deploy, when the new version doesn't show up.</p>`,
          `<p>ב-single-page app (או SPA), הנתיב <code>/settings/billing</code> קיים רק בתוך ה-JavaScript. כל עוד אתה לוחץ בתוך האפליקציה, הדפדפן לא מבקש אותו מהשרת. ב-refresh הוא כן מבקש, ול-S3 אין אובייקט בשם הזה. ההגדרה <code>default_root_object = "index.html"</code> לא עוזרת, כי היא חלה <strong>רק על השורש</strong> (<code>/</code>). ומכיוון של-CloudFront אין הרשאת <code>s3:ListBucket</code>, ה-S3 אפילו לא מגלה שהקובץ חסר: הוא עונה <strong>403</strong> ולא 404.</p>
<p>יש שתי דרכים לתקן. הראשונה היא <strong>custom error responses</strong>: הופכים 403 ו-404 ל-<code>/index.html</code> עם סטטוס 200. לא צריך לכתוב קוד, אבל זה חל על <strong>כל ה-distribution</strong>. תמונה שבאמת חסרה מחזירה 200 עם HTML. גם chunk חסר של JavaScript מחזיר HTML, והדפדפן מדווח <code>Unexpected token '&lt;'</code>. אם ה-distribution מנתב את <code>/api/*</code> ל-backend, גם תשובות ה-JSON של 403 ו-404 שלו הופכות ל-HTML עם 200. והניטור שלך לא יראה יותר אף 404.</p>
<p>הדרך השנייה היא <strong>CloudFront Function</strong> על אירוע ה-viewer-request, סקריפט קטן שרץ על כל בקשה. היא משנה את הנתיב רק כשהוא נראה כמו route. עקוב אחרי שלוש שורות ה-<code>if</code>:</p>
<pre>// spa-rewrite.js  (runtime cloudfront-js-2.0, viewer-request)
function handler(event) {
  var req = event.request;
  var host = req.headers.host.value;
  if (host.startsWith('www.')) {                      // one canonical host
    return { statusCode: 301, statusDescription: 'Moved Permanently',
             headers: { location: { value: 'https://' + host.slice(4) + req.uri } } };
  }
  if (req.uri.startsWith('/api/')) return req;        // other behaviors stay untouched
  if (!req.uri.includes('.')) req.uri = '/index.html'; // route without a file extension
  return req;
}</pre>
<p>קודם היא מעבירה את <code>www</code> ל-host הקנוני, אחר כך היא לא נוגעת בקריאות API, ובסוף היא מתייחסת לנתיב בלי נקודה כאל route ומבקשת את <code>/index.html</code>. הפונקציה רצה לפני החיפוש ב-cache, ולכן כל הקישורים העמוקים חולקים רשומת cache אחת, וקובץ חסר עדיין מחזיר 403 או 404 אמיתי. בדרך הזו נשתמש.</p>
<p>אתר סטטי עם הרבה דפים (Hugo, Astro, Docusaurus) צריך משהו קצת אחר, שנקרא <strong>pretty URLs</strong>: גם <code>/about</code> וגם <code>/about/</code> צריכים להגיש את <code>/about/index.html</code>. זו הדוגמה של AWS, והיא עושה את מה שה-website endpoint של S3 נהג לעשות:</p>
<pre>function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.endsWith('/')) {
    request.uri += 'index.html';          // /about/  -&gt; /about/index.html
  } else if (!uri.includes('.')) {
    request.uri += '/index.html';         // /about   -&gt; /about/index.html
  }
  return request;
}</pre>
<blockquote>💡 מהשטח: הכלל "אין נקודה, אז זה route" נשבר על routes כמו <code>/users/jane.doe</code>. אם יש לך routes כאלה, בדוק מול רשימה של prefixes מוכרים, או מול סיומות הקבצים שאתה באמת מגיש (<code>.js .css .png .svg .woff2 ...</code>).</blockquote>
<p>עכשיו כל דף נפתח. ההפתעה הבאה מגיעה עם ה-deploy השני, כשהגרסה החדשה פשוט לא מופיעה.</p>`
        )
      },
      {
        h: T("Caching: a year for assets, no-cache for HTML", "ה-cache: שנה ל-assets, ו-no-cache ל-HTML"),
        body: T(
          `<p>To see why, we need to know how long CloudFront keeps a file. A <strong>cache policy</strong> decides two things: what goes into the cache key (which requests count as "the same"), and the minimum and maximum TTL that limit whatever <code>Cache-Control</code> the origin sends. These are the managed policies you'll actually use. Look at the middle number in each row, the default TTL:</p>
<table><tr><th>Managed policy</th><th>Min / default / max TTL</th><th>Cache key</th><th>Use for</th></tr>
<tr><td>CachingOptimized</td><td>1 s / 86,400 s / 31,536,000 s</td><td>Path + normalized Accept-Encoding (gzip, br)</td><td>The S3 static site</td></tr>
<tr><td>UseOriginCacheControlHeaders</td><td>0 / 0 / 31,536,000 s</td><td>Adds Host, Origin, all cookies</td><td>Origins that set good headers</td></tr>
<tr><td>CachingDisabled</td><td>0 / 0 / 0</td><td>None</td><td><code>/api/*</code> behaviors</td></tr></table>
<p>That default is what bites. <strong>An object uploaded without <code>Cache-Control</code> is cached at the edge for 24 hours</strong>, and this is the classic "the deploy didn't work" ticket. The minimum TTL matters too: because it's 1 second, <code>no-cache</code> means "at most 1 second at the edge", which is what you want for HTML.</p>
<p>So the two kinds of files need opposite headers. Build tools put a hash in the name of every asset, so its content never changes and it can be cached for a year. <code>index.html</code> keeps its name, so it must be checked every time. We set the headers at upload, in two passes:</p>
<pre># pass 1: everything except HTML, hashed names, cache for a year, no --delete
aws s3 sync dist/ s3://example-com-site --exclude "*.html" \\
  --cache-control "public,max-age=31536000,immutable"
# pass 2: HTML last, always revalidate
aws s3 sync dist/ s3://example-com-site --exclude "*" --include "*.html" \\
  --cache-control "no-cache" --content-type "text/html; charset=utf-8"</pre>
<p>The order matters too, and the next section explains why. What if an old copy is already sitting at the edge? An <strong>invalidation</strong> clears it. You pay per path and per account: the first <strong>1,000 paths a month are free</strong> across all distributions, then <strong>$0.005 per path</strong>, and a wildcard like <code>/*</code> counts as one path (pricing page, late 2026). Invalidations aren't instant, usually they take a minute or two, and they don't clear the cache in the browser.</p>
<p>With hashed file names you only need to invalidate the HTML. Once HTML is served with <code>no-cache</code>, you mostly need it for objects that were cached before that fix:</p>
<pre>aws cloudfront create-invalidation --distribution-id E1ABCDEF2GHIJ --paths "/index.html" "/"</pre>
<blockquote>⚠️ Production tip: never put a version on a file that keeps its name (<code>app.js?v=42</code>). CachingOptimized drops query strings from the cache key, so every version shares one cache entry. Put the hash in the file name.</blockquote>
<p>We have the right commands. What's left is to run them from a pipeline, in an order that never leaves a user with half a version.</p>`,
          `<p>כדי להבין למה, צריך לדעת כמה זמן CloudFront שומר קובץ. <strong>Cache policy</strong> מחליטה על שני דברים: מה נכנס ל-cache key (כלומר אילו בקשות נחשבות "אותה בקשה"), ומה ה-TTL המינימלי והמקסימלי שמגבילים את ה-<code>Cache-Control</code> שה-origin שולח. אלה ה-policies המנוהלות שבאמת תשתמש בהן. הסתכל על המספר האמצעי בכל שורה, ה-TTL של ברירת המחדל:</p>
<table><tr><th>Policy מנוהלת</th><th>TTL מינימלי, ברירת מחדל ומקסימלי</th><th>Cache key</th><th>שימוש</th></tr>
<tr><td>CachingOptimized</td><td><code>1 s / 86,400 s / 31,536,000 s</code></td><td>הנתיב, ועוד Accept-Encoding מנורמל</td><td>אתר סטטי על S3</td></tr>
<tr><td>UseOriginCacheControlHeaders</td><td><code>0 / 0 / 31,536,000 s</code></td><td>מוסיפה Host, Origin וכל ה-cookies</td><td>Origins ששולחים headers טובים</td></tr>
<tr><td>CachingDisabled</td><td><code>0 / 0 / 0</code></td><td>כלום</td><td>Behaviors של <code>/api/*</code></td></tr></table>
<p>ברירת המחדל הזאת היא שנושכת. <strong>אובייקט שהועלה בלי <code>Cache-Control</code> נשמר ב-edge ל-24 שעות</strong>, וזה ה-ticket הקלאסי של "ה-deploy לא עבד". גם ה-TTL המינימלי חשוב: הוא שנייה אחת, ולכן המשמעות של <code>no-cache</code> היא "לכל היותר שנייה אחת ב-edge", וזה בדיוק מה שרוצים ל-HTML.</p>
<p>מכאן ששני סוגי הקבצים צריכים headers הפוכים. כלי ה-build שמים hash בשם של כל asset, ולכן התוכן שלו לא משתנה לעולם ואפשר לשמור אותו שנה. <code>index.html</code> שומר על השם שלו, ולכן צריך לבדוק אותו בכל פעם. את ה-headers קובעים בזמן ההעלאה, בשני שלבים:</p>
<pre># pass 1: everything except HTML, hashed names, cache for a year, no --delete
aws s3 sync dist/ s3://example-com-site --exclude "*.html" \\
  --cache-control "public,max-age=31536000,immutable"
# pass 2: HTML last, always revalidate
aws s3 sync dist/ s3://example-com-site --exclude "*" --include "*.html" \\
  --cache-control "no-cache" --content-type "text/html; charset=utf-8"</pre>
<p>גם הסדר חשוב, והחלק הבא מסביר למה. ומה אם עותק ישן כבר יושב ב-edge? <strong>Invalidation</strong> מנקה אותו. משלמים לפי path ולפי account: <strong>1,000 ה-paths הראשונים בחודש חינם</strong> על פני כל ה-distributions, ואחר כך <strong>$0.005 לכל path</strong>. Wildcard כמו <code>/*</code> נספר כ-path אחד (לפי דף התמחור, סוף 2026). ה-invalidation לא מיידי, בדרך כלל הוא לוקח דקה או שתיים, והוא לא מנקה את ה-cache של הדפדפן.</p>
<p>כשיש hash בשמות הקבצים, צריך לעשות invalidation רק ל-HTML. ואחרי שה-HTML מוגש עם <code>no-cache</code>, צריך את זה בעיקר לאובייקטים שנכנסו ל-cache לפני התיקון:</p>
<pre>aws cloudfront create-invalidation --distribution-id E1ABCDEF2GHIJ --paths "/index.html" "/"</pre>
<blockquote>⚠️ טיפ לפרודקשן: אל תשים גרסה על קובץ ששומר על אותו שם (<code>app.js?v=42</code>). CachingOptimized משמיטה query strings מה-cache key, אז כל הגרסאות חולקות רשומת cache אחת. שים את ה-hash בשם הקובץ.</blockquote>
<p>יש לנו את הפקודות הנכונות. נשאר להריץ אותן מתוך pipeline, בסדר שלא משאיר אף משתמש עם חצי גרסה.</p>`
        )
      },
      {
        h: T("A deploy that breaks nobody: OIDC, upload order, late cleanup", "ה-deploy שלא שובר לאף אחד: OIDC, סדר העלאה וניקוי מאוחר"),
        body: T(
          `<p>The pipeline needs permission to write to the bucket, and the tempting way is an access key in GitHub secrets. That key lives for years and works from anywhere. Instead, GitHub Actions can present a short-lived OIDC token, and AWS exchanges it for a role. The role's trust policy says who may ask, and the line that matters is <code>sub</code>, which pins the repo and the branch:</p>
<pre>{ "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": { "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": "repo:my-org/site:ref:refs/heads/main" } } }</pre>
<p>One recent change to know: in repositories that were created, renamed or transferred after 15 July 2026, <code>sub</code> also carries numeric IDs, like <code>repo:my-org@123456/site@456789:ref:refs/heads/main</code>. Write the form that your repository really sends.</p>
<p>The role itself needs very little: <code>s3:ListBucket</code> on the bucket (sync needs it), <code>s3:PutObject</code> and <code>s3:DeleteObject</code> on <code>bucket/*</code>, and <code>cloudfront:CreateInvalidation</code> on the ARN of this one distribution. Now the workflow. Look at the order of the last three steps:</p>
<pre>name: deploy
on: { push: { branches: [main] } }
permissions: { id-token: write, contents: read }
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci &amp;&amp; npm run build
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/gha-site-deploy
          aws-region: eu-west-1
      - name: 1. assets first (immutable, keep old ones)
        run: aws s3 sync dist/ s3://example-com-site --exclude "*.html" --cache-control "public,max-age=31536000,immutable"
      - name: 2. HTML last (the switch)
        run: aws s3 sync dist/ s3://example-com-site --exclude "*" --include "*.html" --cache-control "no-cache"
      - name: 3. purge the entry points
        run: aws cloudfront create-invalidation --distribution-id \${{ vars.CF_DIST_ID }} --paths "/index.html" "/"</pre>
<p>Why this order? If <code>index.html</code> goes up first, for a few seconds it points to an <code>app.9c2e.js</code> that doesn't exist yet. The opposite mistake is <code>sync --delete</code>. It removes <code>app.3f9a.js</code> while edges and open tabs still hold the old <code>index.html</code> that asks for it, and those users get a blank page or a <code>ChunkLoadError</code>. This is the blank screen from the opening story: in the office everyone had already loaded the new page.</p>
<p>So the rule is new assets, then HTML, then purge, and <strong>cleanup later</strong>. A weekly job, for example, can delete assets that appear neither in the current release nor in the previous two (keep each build's file list as a manifest). Old files cost fractions of a cent.</p>
<blockquote>💡 Real world: if you use GitHub environments, the <code>sub</code> claim becomes <code>repo:my-org/site:environment:production</code>. A trust policy that still expects <code>ref:refs/heads/main</code> fails with "Not authorized to perform sts:AssumeRoleWithWebIdentity" at the credentials step.</blockquote>
<p>All the parts exist now. The last step is to write them down as code, so that the next site takes minutes and not a week.</p>`,
          `<p>ה-pipeline צריך הרשאה לכתוב ל-bucket, והדרך המפתה היא access key בתוך GitHub secrets. מפתח כזה חי שנים ועובד מכל מקום. במקום זה, GitHub Actions יכול להציג OIDC token קצר-חיים, ו-AWS מחליף אותו ב-role. ה-trust policy של ה-role קובע מי רשאי לבקש, והשורה החשובה בו היא <code>sub</code>, שמצמידה את ה-repo ואת ה-branch:</p>
<pre>{ "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": { "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": "repo:my-org/site:ref:refs/heads/main" } } }</pre>
<p>שינוי אחד מהזמן האחרון שכדאי להכיר: ב-repositories שנוצרו, שינו שם או הועברו אחרי 15 ביולי 2026, ה-<code>sub</code> כולל גם מזהים מספריים, למשל <code>repo:my-org@123456/site@456789:ref:refs/heads/main</code>. כתוב את הצורה שה-repo שלך באמת שולח.</p>
<p>ה-role עצמו צריך מעט מאוד: <code>s3:ListBucket</code> על ה-bucket (ה-sync צריך את זה), <code>s3:PutObject</code> ו-<code>s3:DeleteObject</code> על <code>bucket/*</code>, ו-<code>cloudfront:CreateInvalidation</code> על ה-ARN של ה-distribution הזה בלבד. ועכשיו ה-workflow. הסתכל על הסדר של שלושת הצעדים האחרונים:</p>
<pre>name: deploy
on: { push: { branches: [main] } }
permissions: { id-token: write, contents: read }
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci &amp;&amp; npm run build
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/gha-site-deploy
          aws-region: eu-west-1
      - name: 1. assets first (immutable, keep old ones)
        run: aws s3 sync dist/ s3://example-com-site --exclude "*.html" --cache-control "public,max-age=31536000,immutable"
      - name: 2. HTML last (the switch)
        run: aws s3 sync dist/ s3://example-com-site --exclude "*" --include "*.html" --cache-control "no-cache"
      - name: 3. purge the entry points
        run: aws cloudfront create-invalidation --distribution-id \${{ vars.CF_DIST_ID }} --paths "/index.html" "/"</pre>
<p>למה דווקא הסדר הזה? אם <code>index.html</code> עולה ראשון, במשך כמה שניות הוא מפנה ל-<code>app.9c2e.js</code> שעוד לא קיים. הטעות ההפוכה היא <code>sync --delete</code>. היא מוחקת את <code>app.3f9a.js</code> בזמן שה-edges והטאבים הפתוחים עדיין מחזיקים את ה-<code>index.html</code> הישן שמבקש אותו, והמשתמשים האלה מקבלים דף לבן או <code>ChunkLoadError</code>. זה המסך הלבן מסיפור הפתיחה: במשרד כולם כבר טענו את הדף החדש.</p>
<p>לכן הכלל הוא assets חדשים, אחר כך HTML, אחר כך purge, <strong>וניקוי מאוחר יותר</strong>. למשל job שבועי שמוחק assets שלא מופיעים לא בגרסה הנוכחית ולא בשתי הקודמות (שומרים את רשימת הקבצים של כל build בתור manifest). קבצים ישנים עולים שברירי סנט.</p>
<blockquote>💡 מהשטח: אם אתה משתמש ב-environments של GitHub, ה-claim שנקרא <code>sub</code> הופך ל-<code>repo:my-org/site:environment:production</code>. Trust policy שעדיין מצפה ל-<code>ref:refs/heads/main</code> תיכשל, ותקבל את השגיאה "Not authorized to perform sts:AssumeRoleWithWebIdentity" כבר בצעד שמתחבר ל-AWS.</blockquote>
<p>כל החלקים קיימים. נשאר לכתוב אותם כקוד, כדי שהאתר הבא ייקח דקות ולא שבוע.</p>`
        )
      },
      {
        h: T("The whole stack in Terraform, and what it costs", "כל ה-stack ב-Terraform, וכמה זה עולה"),
        body: T(
          `<p>This is everything from the previous sections in one file. There's nothing new in it, so read it as a review: the two <code>provider</code> blocks at the top exist only because the certificate must live in us-east-1, and the bucket policy near the end is the JSON from section 1.</p>
<pre>provider "aws" {
  region = "eu-west-1"
}
provider "aws" {
  alias  = "use1"
  region = "us-east-1"               # CloudFront certificates live here
}

variable "domain" { default = "example.com" }
data "aws_route53_zone" "z" { name = var.domain }

resource "aws_s3_bucket" "site" { bucket = "example-com-site" }

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = "site-oac"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_acm_certificate" "site" {
  provider                  = aws.use1
  domain_name               = var.domain
  subject_alternative_names = ["www.\${var.domain}"]
  validation_method         = "DNS"
  lifecycle { create_before_destroy = true }
}

resource "aws_route53_record" "cert" {
  for_each = { for o in aws_acm_certificate.site.domain_validation_options : o.domain_name =&gt; o }
  zone_id  = data.aws_route53_zone.z.zone_id
  name     = each.value.resource_record_name
  type     = each.value.resource_record_type
  records  = [each.value.resource_record_value]
  ttl      = 300
}

resource "aws_acm_certificate_validation" "site" {
  provider                = aws.use1
  certificate_arn         = aws_acm_certificate.site.arn
  validation_record_fqdns = [for r in aws_route53_record.cert : r.fqdn]
}

data "aws_cloudfront_cache_policy" "optimized" { name = "Managed-CachingOptimized" }
data "aws_cloudfront_response_headers_policy" "sec" { name = "Managed-SecurityHeadersPolicy" }

resource "aws_cloudfront_function" "rewrite" {
  name    = "spa-rewrite"
  runtime = "cloudfront-js-2.0"
  publish = true
  code    = file("\${path.module}/spa-rewrite.js")
}

resource "aws_cloudfront_distribution" "site" {
  enabled             = true
  is_ipv6_enabled     = true
  http_version        = "http2and3"
  price_class         = "PriceClass_100"   # NA + Europe edges only
  default_root_object = "index.html"
  aliases             = [var.domain, "www.\${var.domain}"]

  origin {
    origin_id                = "s3-site"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  default_cache_behavior {
    target_origin_id           = "s3-site"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.sec.id
    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.rewrite.arn
    }
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

data "aws_iam_policy_document" "site" {
  statement {
    actions   = ["s3:GetObject"]
    resources = ["\${aws_s3_bucket.site.arn}/*"]
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket     = aws_s3_bucket.site.id
  policy     = data.aws_iam_policy_document.site.json
  depends_on = [aws_s3_bucket_public_access_block.site]
}

resource "aws_route53_record" "apex" {       # repeat for www
  for_each = toset(["A", "AAAA"])
  zone_id  = data.aws_route53_zone.z.zone_id
  name     = var.domain
  type     = each.key
  alias {
    name                   = aws_cloudfront_distribution.site.domain_name
    zone_id                = aws_cloudfront_distribution.site.hosted_zone_id
    evaluate_target_health = false
  }
}</pre>
<p>Notice how the pieces wait for each other. The distribution takes its certificate from <code>aws_acm_certificate_validation</code>, so Terraform doesn't create it before the certificate is issued. The bucket policy takes the ARN of the distribution, so the lock always matches the right door.</p>
<p>And <strong>the bill</strong>? These numbers are from the AWS pricing pages in late 2026, so check them before you commit. Pay-as-you-go has an always-free tier of <strong>1 TB</strong> data transfer out, <strong>10 million</strong> requests and <strong>2 million</strong> CloudFront Function invocations a month. Beyond that, data transfer to the US and Europe starts at <strong>$0.085/GB</strong>. AWS also sells <strong>flat-rate plans</strong> per distribution with no overage charges: Free ($0: 1M requests, 100 GB), Pro ($15), Business ($200) and Premium ($1,000), each bundling WAF rules and DDoS protection.</p>
<p>It isn't the cheapest option. GitHub Pages is free with a soft limit of 100 GB/month, and Cloudflare doesn't meter static assets at all. S3 + CloudFront earns its place when the site must live in your AWS account, with your IAM, WAF, CloudTrail and Terraform.</p>
<p>Back to the end of the week. You can tell security that the bucket is private and only one distribution can read it. The refresh works because a function rewrites routes, and nobody sees a blank page because assets go up first, HTML goes last, and nothing is deleted right away. If you remember one line, take that last one. To go deeper on cache keys and hit ratio, continue to <a href="#/lesson/cdn-production">CDN in production</a>, and to compare this stack with ready-made hosts, see <a href="#/lesson/static-platforms-compare">the comparison of static platforms</a>.</p>`,
          `<p>הנה כל מה שהיה בחלקים הקודמים, בקובץ אחד. אין בו שום דבר חדש, אז קרא אותו כחזרה: שני בלוקי ה-<code>provider</code> למעלה קיימים רק כי התעודה חייבת לשבת ב-us-east-1, וה-bucket policy שקרוב לסוף הוא ה-JSON מחלק 1.</p>
<pre>provider "aws" {
  region = "eu-west-1"
}
provider "aws" {
  alias  = "use1"
  region = "us-east-1"               # CloudFront certificates live here
}

variable "domain" { default = "example.com" }
data "aws_route53_zone" "z" { name = var.domain }

resource "aws_s3_bucket" "site" { bucket = "example-com-site" }

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = "site-oac"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_acm_certificate" "site" {
  provider                  = aws.use1
  domain_name               = var.domain
  subject_alternative_names = ["www.\${var.domain}"]
  validation_method         = "DNS"
  lifecycle { create_before_destroy = true }
}

resource "aws_route53_record" "cert" {
  for_each = { for o in aws_acm_certificate.site.domain_validation_options : o.domain_name =&gt; o }
  zone_id  = data.aws_route53_zone.z.zone_id
  name     = each.value.resource_record_name
  type     = each.value.resource_record_type
  records  = [each.value.resource_record_value]
  ttl      = 300
}

resource "aws_acm_certificate_validation" "site" {
  provider                = aws.use1
  certificate_arn         = aws_acm_certificate.site.arn
  validation_record_fqdns = [for r in aws_route53_record.cert : r.fqdn]
}

data "aws_cloudfront_cache_policy" "optimized" { name = "Managed-CachingOptimized" }
data "aws_cloudfront_response_headers_policy" "sec" { name = "Managed-SecurityHeadersPolicy" }

resource "aws_cloudfront_function" "rewrite" {
  name    = "spa-rewrite"
  runtime = "cloudfront-js-2.0"
  publish = true
  code    = file("\${path.module}/spa-rewrite.js")
}

resource "aws_cloudfront_distribution" "site" {
  enabled             = true
  is_ipv6_enabled     = true
  http_version        = "http2and3"
  price_class         = "PriceClass_100"   # NA + Europe edges only
  default_root_object = "index.html"
  aliases             = [var.domain, "www.\${var.domain}"]

  origin {
    origin_id                = "s3-site"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  default_cache_behavior {
    target_origin_id           = "s3-site"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.sec.id
    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.rewrite.arn
    }
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

data "aws_iam_policy_document" "site" {
  statement {
    actions   = ["s3:GetObject"]
    resources = ["\${aws_s3_bucket.site.arn}/*"]
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket     = aws_s3_bucket.site.id
  policy     = data.aws_iam_policy_document.site.json
  depends_on = [aws_s3_bucket_public_access_block.site]
}

resource "aws_route53_record" "apex" {       # repeat for www
  for_each = toset(["A", "AAAA"])
  zone_id  = data.aws_route53_zone.z.zone_id
  name     = var.domain
  type     = each.key
  alias {
    name                   = aws_cloudfront_distribution.site.domain_name
    zone_id                = aws_cloudfront_distribution.site.hosted_zone_id
    evaluate_target_health = false
  }
}</pre>
<p>שים לב איך החלקים מחכים זה לזה. ה-distribution לוקח את התעודה שלו מ-<code>aws_acm_certificate_validation</code>, ולכן Terraform לא יוצר אותו לפני שהתעודה הונפקה. ה-bucket policy לוקח את ה-ARN של ה-distribution, ולכן המנעול תמיד מתאים לדלת הנכונה.</p>
<p>ומה עם <strong>החשבון</strong>? המספרים הם מדפי התמחור של AWS בסוף 2026, אז בדוק אותם לפני שאתה מתחייב. ב-pay-as-you-go יש free tier קבוע של <strong>1 TB</strong> תעבורה יוצאת, <strong>10 מיליון</strong> בקשות ו-<strong>2 מיליון</strong> הפעלות של CloudFront Functions בחודש. מעבר לזה, תעבורה לארה"ב ולאירופה מתחילה ב-<strong>$0.085 ל-GB</strong>. ב-AWS מוכרים גם <strong>תוכניות במחיר קבוע</strong> לכל distribution, בלי חיוב על חריגה: Free ($0, מיליון בקשות ו-100 GB), Pro ($15), Business ($200) ו-Premium ($1,000), וכל אחת כוללת חוקי WAF והגנת DDoS.</p>
<p>זו לא האפשרות הזולה ביותר. GitHub Pages חינמי עם מגבלה רכה של 100 GB בחודש, ו-Cloudflare לא מודדים static assets בכלל. S3 ו-CloudFront מצדיקים את עצמם כשהאתר חייב לחיות בחשבון ה-AWS שלך, עם ה-IAM, ה-WAF, ה-CloudTrail וה-Terraform שלך.</p>
<p>ובחזרה לסוף השבוע. לאנשי האבטחה אפשר לענות שה-bucket פרטי ורק distribution אחד יכול לקרוא ממנו. ה-refresh עובד כי פונקציה משכתבת routes, ואף אחד לא רואה דף לבן כי ה-assets עולים ראשונים, ה-HTML עולה אחרון, ושום דבר לא נמחק מיד. אם תזכור משפט אחד, זכור את האחרון. כדי להעמיק ב-cache keys וב-hit ratio, המשך לשיעור <a href="#/lesson/cdn-production">CDN בפרודקשן</a>, וכדי להשוות את ה-stack הזה ל-hosts מוכנים, ראה את <a href="#/lesson/static-platforms-compare">ההשוואה בין פלטפורמות סטטיות</a>.</p>`
        )
      }
    ],
    diagram: "GitHub Actions --OIDC--> IAM role --> s3 sync (assets, then *.html) --> S3 bucket (private, BPA on)\n                                       \\--> create-invalidation /index.html\n\nbrowser --DNS--> Route 53 alias A/AAAA (apex) --> CloudFront edge\n   TLS: ACM cert (us-east-1) | viewer-request: CloudFront Function (www 301, /route -> /index.html)\n   cache policy: CachingOptimized | response headers policy: HSTS, CSP\n   miss --> OAC (SigV4, AWS:SourceArn) --> S3 REST endpoint\n\ndirect https://bucket.s3.<region>.amazonaws.com/... --> 403",
    handsOn: [
      { cmd: "curl -sI https://example.com/ | grep -iE 'cache-control|x-cache|^age|etag|strict-transport'",
        what: T("Check the entry point: cache-control should be no-cache, x-cache shows Hit or Miss from cloudfront, age is how many seconds this edge has held it.",
                "בדוק את נקודת הכניסה: cache-control צריך להיות no-cache, ה-x-cache מראה Hit או Miss from cloudfront, וה-age הוא כמה שניות ה-edge הזה מחזיק אותו.") },
      { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' https://example-com-site.s3.eu-west-1.amazonaws.com/index.html",
        what: T("Prove the bucket is locked: going around CloudFront must return 403.",
                "הוכח שה-bucket נעול: גישה שעוקפת את CloudFront חייבת להחזיר 403.") },
      { cmd: "aws s3api head-object --bucket example-com-site --key index.html --query '{cc:CacheControl,ct:ContentType,modified:LastModified}'",
        what: T("See the headers S3 will hand to CloudFront. An empty CacheControl means the edge falls back to the policy's 24-hour default TTL.",
                "ראה את ה-headers ש-S3 ימסור ל-CloudFront. CacheControl ריק אומר שה-edge חוזר ל-TTL ברירת המחדל של ה-policy, 24 שעות.") },
      { cmd: "aws cloudfront create-invalidation --distribution-id E1ABCDEF2GHIJ --paths '/index.html' '/' --query 'Invalidation.Id' --output text",
        what: T("Purge the entry points; then wait with <code>aws cloudfront wait invalidation-completed --distribution-id E1ABCDEF2GHIJ --id INVALIDATION_ID</code>.",
                "עשה purge לנקודות הכניסה, ואז חכה שיסתיים עם <code>aws cloudfront wait invalidation-completed --distribution-id E1ABCDEF2GHIJ --id INVALIDATION_ID</code>.") },
      { cmd: "aws cloudfront test-function --name spa-rewrite --if-match $(aws cloudfront describe-function --name spa-rewrite --query ETag --output text) --event-object fileb://event.json --stage DEVELOPMENT",
        what: T("Run the rewrite function against a sample viewer-request event (uri /settings/billing) before publishing it; the output shows the rewritten request.",
                "הרץ את פונקציית ה-rewrite על אירוע viewer-request לדוגמה (עם uri של /settings/billing) לפני שאתה מפרסם אותה. הפלט מראה את ה-request אחרי השכתוב.") }
    ],
    mnemonic: T(
      "Lock, Cert, Route, Cache, Ship: private bucket + OAC; cert in us-east-1; rewrite routes in a Function; hashed = a year, HTML = no-cache; assets first, HTML last, delete later.",
      "מנעול, תעודה, route, cache, משלוח: bucket פרטי ו-OAC. תעודה ב-us-east-1. Routes משוכתבים ב-Function. Hash מקבל שנה, HTML מקבל no-cache. קודם assets, בסוף HTML, ומחיקה רק אחר כך."
    ),
    pitfalls: [
      T("Uploading with plain <code>aws s3 sync</code> and no <code>--cache-control</code>. S3 sends no Cache-Control, CachingOptimized applies its 24-hour default TTL, and index.html stays stale at the edge for a day after every deploy.",
        "להעלות עם <code>aws s3 sync</code> רגיל בלי <code>--cache-control</code>. S3 לא שולח Cache-Control, ה-CachingOptimized מפעילה את ה-TTL ברירת המחדל של 24 שעות, ו-index.html נשאר ישן ב-edge יום שלם אחרי כל deploy."),
      T("Requesting the ACM certificate in the bucket's region (eu-west-1). CloudFront won't list it; certificates for CloudFront must be in us-east-1.",
        "לבקש את תעודת ה-ACM ב-region של ה-bucket (eu-west-1). CloudFront לא יציג אותה, כי תעודות ל-CloudFront חייבות להיות ב-us-east-1."),
      T("Mapping 403/404 to /index.html with 200 on a distribution that also serves /api/*. API errors and missing assets turn into 200 HTML, clients parse HTML as JSON, and your 4xx alarms go silent.",
        "למפות 403 ו-404 ל-/index.html עם 200 ב-distribution שמגיש גם את /api/*. שגיאות API ו-assets חסרים הופכים ל-HTML עם 200, הלקוחות מנסים לפרסר HTML כ-JSON, וההתראות על 4xx משתתקות."),
      T("Writing the bucket policy without the AWS:SourceArn condition, or pointing CloudFront at the s3-website endpoint and making the bucket public to make it work.",
        "לכתוב את ה-bucket policy בלי התנאי AWS:SourceArn, או להפנות את CloudFront ל-endpoint של s3-website ולהפוך את ה-bucket לציבורי כדי שזה יעבוד.")
    ],
    interview: [
      { q: T("Walk me through serving a React SPA from S3 and CloudFront securely, including deep links.",
             "תסביר איך מגישים SPA של React מ-S3 ו-CloudFront בצורה מאובטחת, כולל deep links."),
        a: T("Private bucket with Block Public Access, a CloudFront S3 origin with OAC (signing always) and a bucket policy allowing cloudfront.amazonaws.com s3:GetObject only when AWS:SourceArn is my distribution. ACM cert in us-east-1, DNS-validated; Route 53 alias A and AAAA at the apex; redirect-to-https, TLSv1.2_2021. Deep links: a viewer-request CloudFront Function rewrites extensionless paths to /index.html, so missing assets still return a real 403/404 and the API behavior is unaffected. CachingOptimized, hashed assets with max-age=31536000 immutable, index.html no-cache, a response headers policy for HSTS and CSP. Deploy via GitHub OIDC: assets, then HTML, then invalidate /index.html, prune old assets later.",
               "Bucket פרטי עם Block Public Access, ו-S3 origin ב-CloudFront עם OAC (חתימה always), ו-bucket policy שמרשה ל-cloudfront.amazonaws.com לבצע s3:GetObject רק כש-AWS:SourceArn הוא ה-distribution שלי. תעודת ACM ב-us-east-1 עם DNS validation, ורשומות alias מסוג A ו-AAAA ב-apex של Route 53, עם redirect-to-https ו-TLSv1.2_2021. Deep links: CloudFront Function ב-viewer-request משכתבת נתיבים בלי סיומת ל-/index.html, כך ש-asset חסר עדיין מחזיר 403 או 404 אמיתי וה-behavior של ה-API לא מושפע. CachingOptimized, assets עם hash ו-max-age=31536000 immutable, ו-index.html עם no-cache, ועוד response headers policy בשביל HSTS ו-CSP. ה-deploy עובר דרך OIDC של GitHub: assets, אחר כך HTML, אחר כך invalidation ל-/index.html, וניקוי של assets ישנים מאוחר יותר.") },
      { q: T("After a deploy, some users get a blank page for hours. What do you check, and what is the permanent fix?",
             "אחרי deploy, חלק מהמשתמשים מקבלים דף לבן במשך שעות. מה אתה בודק, ומה התיקון הקבוע?"),
        a: T("curl -I the HTML and the referenced bundle: x-cache Hit with a large age and no cache-control on index.html means the edge holds the old HTML under the 24-hour default TTL; the old bundle returning 403 (or HTML with 200 if errors are mapped) means <code>sync --delete</code> removed it. Mitigate by restoring the previous build's assets and invalidating /index.html. Permanently: Cache-Control no-cache on HTML and immutable on hashed assets at upload, assets-then-HTML order, no immediate <code>--delete</code>, and a CloudFront Function instead of error mapping so missing chunks fail loudly.",
               "מריצים curl -I על ה-HTML ועל ה-bundle שהוא מפנה אליו. x-cache עם Hit, age גדול ובלי cache-control על index.html אומר שה-edge מחזיק את ה-HTML הישן לפי TTL ברירת המחדל של 24 שעות. ה-bundle הישן שמחזיר 403 (או HTML עם 200 אם השגיאות ממופות) אומר שה-<code>sync --delete</code> מחק אותו. כדי לייצב: מחזירים את ה-assets של ה-build הקודם ועושים invalidation ל-/index.html. התיקון הקבוע: Cache-Control של no-cache על HTML ו-immutable על assets עם hash כבר בהעלאה, סדר של assets ואחר כך HTML, בלי <code>--delete</code> מיידי, ו-CloudFront Function במקום מיפוי שגיאות, כדי ש-chunk חסר ייכשל בקול.") },
      { q: T("Why does S3 return 403 instead of 404 for a missing object behind CloudFront, and does it matter?",
             "למה S3 מחזיר 403 ולא 404 על אובייקט חסר מאחורי CloudFront, וזה משנה?"),
        a: T("Without s3:ListBucket, S3 won't reveal whether a key exists, so a missing key is AccessDenied (403). It matters because SPA error mappings must cover 403, and because monitoring a 403 spike after a deploy usually means missing assets, not a permissions bug. You can grant ListBucket to get real 404s, at the cost of letting CloudFront confirm which keys exist.",
               "בלי s3:ListBucket, ה-S3 לא מגלה אם key קיים, אז key חסר הוא AccessDenied (403). זה משנה כי מיפויי שגיאות של SPA חייבים לכסות גם 403, וכי קפיצה ב-403 אחרי deploy בדרך כלל אומרת assets חסרים, לא באג בהרשאות. אפשר לתת ListBucket כדי לקבל 404 אמיתי, במחיר של לאפשר ל-CloudFront לאשר אילו keys קיימים.") }
    ],
    quiz: [
      { q: T("In which region must the ACM certificate for a CloudFront distribution be, if the bucket is in eu-central-1?",
             "באיזה region חייבת להיות תעודת ה-ACM של distribution ב-CloudFront, אם ה-bucket נמצא ב-eu-central-1?"),
        options: [T("eu-central-1, same as the bucket", "eu-central-1, כמו ה-bucket"), T("us-east-1", "us-east-1"), T("Any region; CloudFront replicates it", "כל region, CloudFront משכפל אותה"), T("Certificates for CloudFront are uploaded to IAM only", "תעודות ל-CloudFront מעלים רק ל-IAM")],
        answer: 1,
        explain: T("CloudFront reads viewer certificates from ACM in us-east-1 (N. Virginia) only, regardless of origin region.",
                   "CloudFront קורא תעודות viewer רק מ-ACM ב-us-east-1 (N. Virginia), בלי קשר ל-region של ה-origin.") },
      { q: T("You upload index.html with <code>aws s3 sync</code> and no <code>--cache-control</code>, behind CachingOptimized. How long can edges serve the old copy after a deploy?",
             "העלית את index.html עם <code>aws s3 sync</code> ובלי <code>--cache-control</code>, מאחורי CachingOptimized. כמה זמן ה-edges יכולים להגיש את העותק הישן אחרי deploy?"),
        options: [T("1 second (the minimum TTL)", "שנייה אחת (ה-TTL המינימלי)"), T("0; S3 objects are never cached without headers", "0, אובייקטים של S3 לא נשמרים ב-cache בלי headers"), T("365 days (the maximum TTL)", "365 ימים (ה-TTL המקסימלי)"), T("Up to 24 hours (the default TTL)", "עד 24 שעות (ה-TTL ברירת המחדל)")],
        answer: 3,
        explain: T("With no Cache-Control from the origin, CloudFront uses the policy's default TTL: 86,400 s for CachingOptimized.",
                   "כשה-origin לא שולח Cache-Control, CloudFront משתמש ב-TTL ברירת המחדל של ה-policy: 86,400 s ב-CachingOptimized.") },
      { q: T("Why is a viewer-request CloudFront Function usually better than mapping 403/404 to /index.html for SPA routing?",
             "למה CloudFront Function ב-viewer-request בדרך כלל עדיפה על מיפוי 403 ו-404 ל-/index.html בשביל routing של SPA?"),
        options: [T("Error mapping is distribution-wide: missing assets and API errors also become 200 HTML; the function rewrites only routes", "מיפוי שגיאות חל על כל ה-distribution: גם assets חסרים ושגיאות API הופכים ל-HTML עם 200, והפונקציה משכתבת רק routes"), T("Custom error responses cost $0.005 each", "כל custom error response עולה $0.005"), T("Custom error responses don't work with OAC", "Custom error responses לא עובדים עם OAC"), T("The function makes the bucket public for deep links only", "הפונקציה הופכת את ה-bucket לציבורי רק בשביל deep links")],
        answer: 0,
        explain: T("Error responses apply to every behavior and every missing object, hiding real 404s. A function runs before the cache and only touches paths you choose.",
                   "Error responses חלים על כל behavior ועל כל אובייקט חסר, ומסתירים 404 אמיתיים. פונקציה רצה לפני ה-cache ונוגעת רק בנתיבים שבחרת.") },
      { q: T("Which deploy order avoids broken pages for users mid-deploy and users with open tabs?",
             "איזה סדר deploy מונע דפים שבורים למשתמשים באמצע deploy ולמשתמשים עם טאבים פתוחים?"),
        options: [T("sync --delete everything, then invalidate /*", "מחיקה ב-sync של כל מה שלא ב-build, ואז invalidation לכל הנתיבים"), T("index.html first, then assets, then invalidate", "קודם index.html, אחר כך assets, ואז invalidation"), T("New hashed assets, then HTML with no-cache, then invalidate /index.html, prune old assets days later", "Assets חדשים עם hash, אחר כך HTML עם no-cache, אחר כך invalidation ל-/index.html, וניקוי assets ישנים אחרי כמה ימים"), T("Invalidate first, then upload everything in one sync", "קודם invalidation, ואז להעלות הכול ב-sync אחד")],
        answer: 2,
        explain: T("New assets must exist before any HTML references them, and old assets must outlive every cached or open copy of the old HTML.",
                   "Assets חדשים חייבים להיות קיימים לפני שאיזשהו HTML מפנה אליהם, ו-assets ישנים חייבים לשרוד יותר מכל עותק שמור או פתוח של ה-HTML הישן.") }
    ],
    related: ["static-site-hosting", "static-platforms-compare", "cdn-production", "aws-networking-edge", "net-http-caching", "gh-pages-deep", "cloudflare-pages-deep"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Origin Access Identity (OAI)", track: "cloud", aliases: ["OAI"],
      def: T("The legacy way to let CloudFront read a private S3 bucket, via a special CloudFront user in the bucket policy. Replaced by OAC, which adds SSE-KMS, all regions and PUT/DELETE.",
             "הדרך הישנה לתת ל-CloudFront לקרוא מ-bucket פרטי של S3, דרך משתמש מיוחד של CloudFront ב-bucket policy. הוחלפה ב-OAC, שמוסיף תמיכה ב-SSE-KMS, בכל ה-regions וב-PUT ו-DELETE."), lesson: "s3-cloudfront-static-site" },
    { term: "S3 website endpoint", track: "cloud", aliases: ["S3 static website hosting", "s3-website endpoint"],
      def: T("The HTTP-only bucket.s3-website-<region>.amazonaws.com endpoint with index documents and redirect rules. Needs a public bucket and is a custom origin for CloudFront, so it can't use OAC.",
             "ה-endpoint מהצורה bucket.s3-website-<region>.amazonaws.com, שעובד רק ב-HTTP ויש לו index documents וחוקי redirect. הוא דורש bucket ציבורי, ומבחינת CloudFront הוא custom origin, אז אי אפשר להשתמש בו עם OAC."), lesson: "s3-cloudfront-static-site" },
    { term: "Route 53 alias record", track: "cloud", aliases: ["alias record", "ALIAS record (Route 53)"],
      def: T("A Route 53 A/AAAA record that points at an AWS resource (CloudFront, ALB, S3 website) by name and resolves to its current IPs. Works at the zone apex, and queries to AWS targets are free.",
             "רשומת A או AAAA ב-Route 53 שמצביעה לפי שם על משאב של AWS (CloudFront, ALB, S3 website) ומחזירה את ה-IPs הנוכחיים שלו. עובדת ב-apex של ה-zone, והשאילתות ליעדים של AWS חינמיות."), lesson: "s3-cloudfront-static-site" },
    { term: "CloudFront cache policy", track: "cloud", aliases: ["cache policy", "CachingOptimized"],
      def: T("A reusable CloudFront setting that defines the cache key (headers, cookies, query strings) and the min/default/max TTL. CachingOptimized: 1 s / 24 h / 1 year, path-only key.",
             "הגדרה של CloudFront שאפשר למחזר, שקובעת את ה-cache key (headers, cookies, query strings) ואת ה-TTL המינימלי, ברירת המחדל והמקסימלי. ב-CachingOptimized: 1 s, 24 שעות ושנה, עם key לפי נתיב בלבד."), lesson: "s3-cloudfront-static-site" },
    { term: "Response headers policy", track: "cloud", aliases: ["CloudFront response headers policy"],
      def: T("A CloudFront policy attached to a cache behavior that adds or overrides response headers (HSTS, CSP, CORS, custom) at the edge, without touching the origin.",
             "Policy של CloudFront שמחוברת ל-cache behavior ומוסיפה או דורסת response headers (HSTS, CSP, CORS, headers משלך) ב-edge, בלי לגעת ב-origin."), lesson: "s3-cloudfront-static-site" },
    { term: "AWS Certificate Manager (ACM)", track: "cloud", aliases: ["ACM"],
      def: T("AWS's TLS certificate service: free public certificates for integrated services (CloudFront, ALB, API Gateway), DNS or email validation, automatic renewal. CloudFront certificates must be in us-east-1.",
             "שירות התעודות של AWS: תעודות ציבוריות בחינם לשירותים משולבים (CloudFront, ALB, API Gateway), אימות דרך DNS או מייל, וחידוש אוטומטי. תעודות ל-CloudFront חייבות להיות ב-us-east-1."), lesson: "s3-cloudfront-static-site" }
  );

  // ------------------------------------------------------------------ scenario
  const c = (enL, heL, next, score, enF, heF) => ({ label: T(enL, heL), next, score, feedback: T(enF, heF) });

  INFRA.scenarios.push({
    id: "cloudfront-stale-index-after-deploy",
    icon: "🪣",
    title: T("Blank page after a frontend deploy on S3 + CloudFront",
             "דף לבן אחרי deploy של ה-frontend על S3 ו-CloudFront"),
    start: "s1",
    steps: {
      s1: {
        text: T("14:20. The frontend deploy (merged 14:02) finished green: build, <code>aws s3 sync dist/ s3://shop-web --delete</code>, done. Since then support has 30 tickets: 'white screen', mostly from Europe; the team in Tel Aviv sees the new version fine. The browser console from a customer's screenshot:",
                "14:20. ה-deploy של ה-frontend (מוזג ב-14:02) הסתיים בירוק: build, ואז <code>aws s3 sync dist/ s3://shop-web --delete</code>, וזהו. מאז יש לתמיכה 30 פניות של 'מסך לבן', בעיקר מאירופה, והצוות בתל אביב רואה את הגרסה החדשה בלי בעיה. ה-console בדפדפן, מצילום מסך של לקוח:"),
        data: `GET https://shop.example.com/assets/index-3f9a1c.js  200 (text/html)
Uncaught SyntaxError: Unexpected token '<' (at index-3f9a1c.js:1:1)

deploy log 14:04:51
delete: s3://shop-web/assets/index-3f9a1c.js
upload: dist/assets/index-9c2e77.js to s3://shop-web/assets/index-9c2e77.js
upload: dist/index.html to s3://shop-web/index.html`,
        choices: [
          c("Look at what the edge actually serves: curl -I the HTML and the bundle it references", "לבדוק מה ה-edge מגיש בפועל: curl -I על ה-HTML ועל ה-bundle שהוא מפנה אליו", "s2", 10,
            "Right: measure before acting. The console already hints that a JS URL is answered with HTML.",
            "נכון: מודדים לפני שפועלים. ה-console כבר רומז ש-URL של JS נענה ב-HTML."),
          c("Invalidate /* right away and close the incident", "לעשות invalidation ל-/* מיד ולסגור את התקלה", "s2b", 3,
            "It may make the symptom go away for new visitors, but you don't know why it happened and it will happen on the next deploy.",
            "זה אולי יעלים את הסימפטום למבקרים חדשים, אבל אתה לא יודע למה זה קרה, וזה יקרה שוב ב-deploy הבא."),
          c("Roll back the merge and redeploy the previous commit with the same pipeline", "לעשות revert ל-merge ולעשות deploy מחדש ל-commit הקודם עם אותו pipeline", "lose", -10,
            "The same <code>sync --delete</code> now deletes index-9c2e77.js, which the fresh HTML on other edges references. You just broke the users who were fine.",
            "אותו <code>sync --delete</code> מוחק עכשיו את index-9c2e77.js, שה-HTML החדש ב-edges אחרים מפנה אליו. שברת בדיוק את המשתמשים שהיו בסדר.")
        ]
      },
      s2: {
        text: T("You run curl from a European vantage point:", "אתה מריץ curl מנקודה באירופה:"),
        data: `$ curl -sI https://shop.example.com/ | grep -iE 'x-cache|^age|cache-control|last-modified'
last-modified: Thu, 10 Dec 2026 09:12:40 GMT
x-cache: Hit from cloudfront
age: 61873
$ curl -s https://shop.example.com/ | grep -o 'assets/index-[a-z0-9]*.js'
assets/index-3f9a1c.js
$ curl -sI https://shop.example.com/assets/index-3f9a1c.js | grep -iE '^HTTP|content-type|x-cache'
HTTP/2 200
content-type: text/html
x-cache: Error from cloudfront
$ aws s3api head-object --bucket shop-web --key index.html --query CacheControl
null`,
        choices: [
          c("Old index.html is cached (no Cache-Control, so the 24 h default TTL), its bundle was deleted, and the 403→index.html error mapping hides it as 200 HTML. Restore the old assets, then invalidate /index.html and /", "ה-index.html הישן ב-cache (אין Cache-Control, אז TTL ברירת מחדל של 24 שעות), ה-bundle שלו נמחק, ומיפוי השגיאה של 403 ל-index.html מסתיר את זה כ-HTML עם 200. מחזירים את ה-assets הישנים, ואז invalidation ל-/index.html ול-/", "s3", 15,
            "Exactly. Restoring the old assets fixes everyone at once: old HTML works, new HTML works. The invalidation then moves everyone to the new release.",
            "בדיוק. החזרת ה-assets הישנים מתקנת את כולם בבת אחת: ה-HTML הישן עובד וגם החדש. ה-invalidation מעביר אחר כך את כולם לגרסה החדשה."),
          c("It's a permissions bug: the bucket policy broke. Make the bucket public until it's fixed", "זה באג בהרשאות: ה-bucket policy נשבר. להפוך את ה-bucket לציבורי עד שזה יתוקן", "lose", -15,
            "The 403 comes from a missing key, not a broken policy: the new bundle loads fine. Opening the bucket fixes nothing and exposes everything.",
            "ה-403 מגיע מ-key חסר, לא מ-policy שבור: ה-bundle החדש נטען בלי בעיה. פתיחת ה-bucket לא מתקנת כלום וחושפת הכול."),
          c("Only invalidate /* and wait", "רק לעשות invalidation ל-/* ולחכות", "s2b", 3,
            "Edges will fetch the new HTML, but every tab that is already open still asks for the deleted chunk.",
            "ה-edges ימשכו את ה-HTML החדש, אבל כל טאב שכבר פתוח עדיין יבקש את ה-chunk שנמחק.")
        ]
      },
      s2b: {
        text: T("15:05. New visitors are fine, but tickets keep coming from users with the app open since the morning: navigating to the cart lazy-loads cart-71b0.js, which no longer exists. ChunkLoadError.",
                "15:05. מבקרים חדשים בסדר, אבל הפניות ממשיכות להגיע ממשתמשים שהאפליקציה פתוחה אצלם מהבוקר: מעבר לעגלה טוען בעצלות את cart-71b0.js, שכבר לא קיים. ChunkLoadError."),
        data: `GET https://shop.example.com/assets/cart-71b0.js  200 (text/html)  x-cache: Error from cloudfront
ChunkLoadError: Loading chunk 412 failed.`,
        choices: [
          c("Re-upload the previous build's assets from the last CI artifact (no --delete)", "להעלות מחדש את ה-assets של ה-build הקודם מה-artifact האחרון של ה-CI (בלי מחיקה)", "s3", 5,
            "Right fix, later than needed: old pages can load their chunks again.",
            "התיקון הנכון, מאוחר מהנדרש: דפים ישנים יכולים שוב לטעון את ה-chunks שלהם."),
          c("Tell support to ask users to hard-refresh", "להגיד לתמיכה לבקש מהמשתמשים לעשות hard refresh", "lose", -10,
            "You push the fix onto every customer, and the next deploy repeats it.",
            "אתה מגלגל את התיקון על כל לקוח, וה-deploy הבא יחזור על זה.")
        ]
      },
      s3: {
        text: T("16:00. Tickets have stopped. Now the permanent fix for the pipeline, before the next deploy at 10:00 tomorrow.",
                "16:00. הפניות נעצרו. עכשיו התיקון הקבוע ל-pipeline, לפני ה-deploy הבא מחר ב-10:00."),
        choices: [
          c("Two passes: assets with public,max-age=31536000,immutable, then *.html with no-cache; invalidate /index.html; drop --delete and prune assets older than 3 releases weekly; replace the 403/404 mapping with a CloudFront Function", "שני שלבים: קודם assets עם cache לשנה ו-immutable, ואחריהם קבצי ה-HTML עם no-cache. Invalidation ל-index.html. בלי מחיקה מיידית ב-sync, ובמקומה ניקוי שבועי של assets ישנים מ-3 גרסאות. ובמקום המיפוי של 403 ו-404, פונקציה של CloudFront", "win", 15,
            "This removes the root causes: stale HTML, deleted assets, and errors disguised as 200.",
            "זה מסיר את סיבות השורש: HTML ישן, assets שנמחקו ושגיאות שמתחפשות ל-200."),
          c("Keep the pipeline and add invalidate /* at the end of every deploy", "להשאיר את ה-pipeline ולהוסיף invalidation ל-/* בסוף כל deploy", "lose", -5,
            "It hides the stale HTML, but <code>--delete</code> still breaks every open tab on every deploy, and the error mapping still hides it.",
            "זה מסתיר את ה-HTML הישן, אבל ה-<code>--delete</code> עדיין שובר כל טאב פתוח בכל deploy, ומיפוי השגיאות עדיין מסתיר את זה."),
          c("Switch the behavior to CachingDisabled so nothing is ever stale", "להעביר את ה-behavior ל-CachingDisabled כדי ששום דבר לא יהיה ישן", "lose", -10,
            "Every request now goes to S3: higher latency, more S3 GET cost, and deleted chunks still break open tabs.",
            "כל request הולך עכשיו ל-S3: latency גבוה יותר, יותר עלות על GET ב-S3, ו-chunks שנמחקו עדיין שוברים טאבים פתוחים.")
        ]
      },
      win: {
        text: T("Resolved. Root cause: index.html uploaded without Cache-Control was held at the edge under the 24-hour default TTL, while <code>sync --delete</code> removed the bundles it referenced, and the SPA error mapping turned the 403s into 200 HTML. The next deploy runs assets, then HTML, then purge, and curl shows <code>cache-control: no-cache</code> on / and immutable on <code>/assets/*</code>.",
                "נפתר. סיבת השורש: index.html שהועלה בלי Cache-Control נשמר ב-edge לפי TTL ברירת המחדל של 24 שעות, בזמן שה-<code>sync --delete</code> מחק את ה-bundles שהוא מפנה אליהם, ומיפוי השגיאות של ה-SPA הפך את ה-403 ל-HTML עם 200. ה-deploy הבא מעלה קודם assets, אחר כך HTML, ובסוף עושה purge. ה-curl מראה <code>cache-control: no-cache</code> על הדף הראשי ו-immutable על <code>/assets/*</code>."),
        end: "win"
      },
      lose: {
        text: T("The incident got longer or will come back. Lessons: measure with curl -I (x-cache, age, cache-control, content-type) before acting; keep old assets alive; set Cache-Control at upload; upload assets before HTML; never open the bucket.",
                "התקלה התארכה או שהיא תחזור. הלקחים: מודדים עם curl -I (x-cache, age, cache-control, content-type) לפני שפועלים, שומרים את ה-assets הישנים בחיים, קובעים Cache-Control בזמן ההעלאה, מעלים assets לפני HTML, ולעולם לא פותחים את ה-bucket."),
        end: "lose"
      }
    },
    lessons: ["s3-cloudfront-static-site", "static-site-hosting", "cdn-production"]
  });
})();
