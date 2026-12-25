window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Cloudflare as the front door of a site (DNS, proxy, SSL modes, cache, rules, WAF; GitHub Pages behind it)
   and Cloudflare Tunnel + Access (no inbound ports, identity in front of internal tools).
   Builds on gh-pages-deep, cloudflare-pages-deep, cdn-production, net-http-caching, net-ddos-edge, iso-6-l7-and-identity. */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 1. Cloudflare as the front door
  INFRA.lessons.push({
    id: "cloudflare-front-door",
    track: "networking",
    order: 151,
    icon: "🚪",
    level: 2,
    minutes: 16,
    title: T("Cloudflare as the front door: DNS, orange cloud, SSL modes, cache, rules and WAF",
             "Cloudflare כדלת הכניסה לאתר: DNS, ענן כתום, מצבי SSL, cache, rules ו-WAF"),
    tldr: T(
      "Putting Cloudflare in front of a site means its DNS answers with Cloudflare IPs (orange cloud), so every request hits the edge first. From there four dials decide everything: the SSL/TLS mode for the edge-to-origin hop (use Full (strict); Flexible plus an origin that forces HTTPS is the classic redirect loop), what gets cached (static extensions yes, HTML no, unless a Cache Rule says so), which rules rewrite or redirect, and which WAF, rate limiting and bot rules block. The origin must then accept only Cloudflare.",
      "לשים את Cloudflare לפני אתר אומר שה-DNS שלו עונה עם כתובות של Cloudflare (ענן כתום), אז כל בקשה מגיעה קודם ל-edge. משם ארבעה כפתורים קובעים הכול: מצב ה-SSL/TLS בקטע שבין ה-edge ל-origin, שבו כדאי לבחור Full (strict); מצב Flexible יחד עם origin שמכריח HTTPS הוא לולאת ה-redirect הקלאסית), מה נשמר ב-cache (סיומות סטטיות כן, HTML לא, אלא אם Cache Rule אומר אחרת), אילו rules משכתבים או מפנים, ואילו חוקי WAF, rate limiting ו-bots חוסמים. אחרי זה ה-origin צריך לקבל תעבורה רק מ-Cloudflare."
    ),
    intro: T(
      `<p>Your company's site runs on one server with nginx. After a weekend of junk traffic, the team decides to put Cloudflare in front of it. You add the domain, move the nameservers, turn on the proxy, and open the site to check. The browser says <code>ERR_TOO_MANY_REDIRECTS</code>, and the first customer message arrives a minute later.</p>
<p>Nothing is broken, really. Cloudflare now stands between the visitor and your server, and the two of them disagree about HTTPS. In this lesson we'll follow one request through that front door: DNS, the two TLS connections, the lock on the server, the cache and the rules. At the end we'll do the whole setup for a real site, in the order that avoids this loop. You'll be able to explain each setting before you click it.</p>`,
      `<p>האתר של החברה רץ על שרת אחד עם nginx. אחרי סוף שבוע של תעבורת זבל, הצוות מחליט לשים לפניו את Cloudflare. אתה מוסיף את הדומיין, מעביר את ה-nameservers, מדליק את ה-proxy ופותח את האתר לבדיקה. הדפדפן כותב <code>ERR_TOO_MANY_REDIRECTS</code>, ודקה אחר כך מגיעה ההודעה הראשונה מלקוח.</p>
<p>למעשה שום דבר לא נשבר. Cloudflare עומד עכשיו בין המבקר לשרת שלך, ושניהם לא מסכימים לגבי HTTPS. בשיעור הזה נעקוב אחרי בקשה אחת דרך דלת הכניסה הזאת: ה-DNS, שני חיבורי ה-TLS, המנעול על השרת, ה-cache והחוקים. בסוף נעשה את כל ההקמה לאתר אמיתי, בסדר שמונע את הלולאה הזאת. תדע להסביר כל הגדרה לפני שאתה לוחץ עליה.</p>`
    ),
    analogy: T(
      "Cloudflare is the reception desk of an office building. Once the building's address in the phone book points at the lobby (nameservers), every visitor talks to the receptionist first. She checks the visitor (WAF), hands out brochures from a shelf without bothering anyone upstairs (cache), sends people to the right floor (rules), and phones the office upstairs on an internal line. Whether that internal line is a sealed, verified phone (Full strict) or someone shouting up the stairwell (Flexible) is your choice, and the receptionist is useless if the office also has an unlocked back door to the street.",
      "Cloudflare הוא דלפק הקבלה של בניין משרדים. ברגע שהכתובת של הבניין בספר הטלפונים מצביעה על הלובי (nameservers), כל מבקר מדבר קודם עם פקידת הקבלה. היא בודקת את המבקר (WAF), מחלקת חוברות ממדף בלי להטריד אף אחד למעלה (cache), שולחת אנשים לקומה הנכונה (rules), ומתקשרת למשרד למעלה בקו פנימי. אם הקו הזה הוא טלפון סגור ומאומת (Full strict) או מישהו שצועק במעלה המדרגות (Flexible), זו הבחירה שלך. ופקידת הקבלה לא שווה כלום אם למשרד יש גם דלת אחורית פתוחה לרחוב."
    ),
    sections: [
      {
        h: T("How traffic gets to Cloudflare: nameservers and the orange cloud", "איך התעבורה מגיעה ל-Cloudflare: ה-nameservers והענן הכתום"),
        body: T(
          `<p>Before Cloudflare can protect anything, visitors have to reach it instead of your server, and that is decided in DNS. In a <strong>full setup</strong>, available on every plan, you add the zone, Cloudflare imports your records, and at your registrar you replace the nameservers with the two that Cloudflare assigns (like <code>ada.ns.cloudflare.com</code>). From then on, Cloudflare is your authoritative DNS.</p>
<p>If the DNS has to stay where it is, there is a <strong>partial (CNAME) setup</strong>. It points individual hostnames at <code>&lt;hostname&gt;.cdn.cloudflare.net</code>, and it's available only on Business and Enterprise.</p>
<p>Moving the DNS doesn't move the traffic yet. Each A, AAAA or CNAME record has a switch called <strong>proxy status</strong>, drawn as a cloud. Orange means the traffic goes through Cloudflare, and grey means Cloudflare only answers the DNS question. Other types, such as MX and TXT, are always grey. Compare the first and third rows:</p>
<table><tr><th></th><th>Proxied (orange cloud)</th><th>DNS-only (grey cloud)</th></tr>
<tr><td>DNS answer</td><td>Cloudflare anycast IPs</td><td>Your real origin IP</td></tr>
<tr><td>TTL</td><td>Auto = 300 s, not editable</td><td>Whatever you set</td></tr>
<tr><td>Cache, WAF, rules, DDoS, TLS at the edge</td><td>Yes</td><td>No, traffic goes straight to the origin</td></tr>
<tr><td>Ports</td><td>HTTP: 80, 8080, 8880, 2052, 2082, 2086, 2095. HTTPS: 443, 2053, 2083, 2087, 2096, 8443. Caching is off on the non-standard ones unless a Cache Rule turns it on</td><td>Any port, any protocol</td></tr>
<tr><td>Use for</td><td>Websites and HTTP APIs</td><td>Mail (MX targets), SSH, VPN endpoints, game servers, verification records</td></tr></table>
<p>You can see the difference from outside. Here are two names on the same server, one orange and one grey:</p>
<pre>$ dig +short example.com          # proxied
104.21.48.12
172.67.161.90
$ dig +short mail.example.com     # DNS-only, on the same server
203.0.113.10                      # ...and now the origin IP is public</pre>
<p>The first answer hides the server, and the second one gives its address away.</p>
<blockquote>⚠️ Production tip: a grey-cloud record that points at the same machine as your proxied site leaks the origin IP, and everything Cloudflare does for you can be bypassed by hitting that IP directly. Keep mail and SSH on different IPs, and see <a href="#/lesson/net-ddos-edge">DDoS and the edge</a> on origin cloaking.</blockquote>
<p>Now the requests arrive at Cloudflare, and it has to pass them on to your server. This is where our redirect loop starts.</p>`,
          `<p>לפני ש-Cloudflare יכול להגן על משהו, המבקרים צריכים להגיע אליו במקום לשרת שלך, וזה נקבע ב-DNS. ב-<strong>full setup</strong>, שזמין בכל תוכנית, מוסיפים את ה-zone, Cloudflare מייבא את הרשומות, ואצל ה-registrar מחליפים את ה-nameservers לשניים ש-Cloudflare מקצה (למשל <code>ada.ns.cloudflare.com</code>). מאותו רגע Cloudflare הוא ה-DNS הסמכותי שלך.</p>
<p>אם ה-DNS חייב להישאר איפה שהוא, יש <strong>partial setup</strong> עם CNAME. הוא מפנה hostnames בודדים ל-<code>&lt;hostname&gt;.cdn.cloudflare.net</code>, והוא זמין רק ב-Business וב-Enterprise.</p>
<p>העברת ה-DNS עוד לא מעבירה את התעבורה. לכל רשומת A, AAAA או CNAME יש מתג שנקרא <strong>proxy status</strong>, ומציירים אותו כענן. כתום אומר שהתעבורה עוברת דרך Cloudflare, ואפור אומר ש-Cloudflare רק עונה על שאלת ה-DNS. סוגים אחרים, כמו MX ו-TXT, תמיד אפורים. השווה את השורה הראשונה לשלישית:</p>
<table><tr><th></th><th>Proxied (ענן כתום)</th><th>DNS-only (ענן אפור)</th></tr>
<tr><td>תשובת DNS</td><td>כתובות anycast של Cloudflare</td><td>ה-IP האמיתי של ה-origin</td></tr>
<tr><td>TTL</td><td>Auto, כלומר 300 שניות, ואי אפשר לשנות</td><td>מה שתגדיר</td></tr>
<tr><td>Cache, WAF, rules, DDoS ו-TLS ב-edge</td><td>כן</td><td>לא, התעבורה הולכת ישר ל-origin</td></tr>
<tr><td>פורטים</td><td><code>HTTP: 80, 8080, 8880, 2052, 2082, 2086, 2095</code><br><code>HTTPS: 443, 2053, 2083, 2087, 2096, 8443</code><br>בפורטים הלא סטנדרטיים ה-cache כבוי, אלא אם Cache Rule מדליק אותו</td><td>כל פורט וכל פרוטוקול</td></tr>
<tr><td>מתאים ל</td><td>אתרים ו-APIs ב-HTTP</td><td>מייל (יעדי MX), SSH, נקודות VPN, שרתי משחקים, רשומות אימות</td></tr></table>
<p>אפשר לראות את ההבדל מבחוץ. הנה שני שמות על אותו שרת, אחד כתום ואחד אפור:</p>
<pre>$ dig +short example.com          # proxied
104.21.48.12
172.67.161.90
$ dig +short mail.example.com     # DNS-only, on the same server
203.0.113.10                      # ...and now the origin IP is public</pre>
<p>התשובה הראשונה מסתירה את השרת, והשנייה מגלה את הכתובת שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: רשומה בענן אפור שמצביעה על אותה מכונה של האתר שעובר דרך ה-proxy חושפת את ה-IP של ה-origin, ואז אפשר לעקוף את כל מה ש-Cloudflare עושה בשבילך פשוט בפנייה ישירה ל-IP. שים את המייל וה-SSH על כתובות אחרות, וראה את השיעור על <a href="#/lesson/net-ddos-edge">DDoS וה-edge</a> בנושא origin cloaking.</blockquote>
<p>עכשיו הבקשות מגיעות ל-Cloudflare, והוא צריך להעביר אותן לשרת שלך. כאן מתחילה לולאת ה-redirect שלנו.</p>`
        )
      },
      {
        h: T("Two TLS connections, and the loop between them", "שני חיבורי TLS, והלולאה שביניהם"),
        body: T(
          `<p>The visitor sees one padlock, but a proxied request uses two separate connections. The first goes from the browser to Cloudflare, with a certificate that Cloudflare issues automatically (Universal SSL). The second goes from Cloudflare to your server, which is called the <strong>origin</strong>. The SSL/TLS mode controls only the <strong>second</strong> one. Read the middle column and ask what is encrypted:</p>
<table><tr><th>Mode</th><th>Edge → origin</th><th>Verdict</th></tr>
<tr><td>Off</td><td>No HTTPS anywhere</td><td>Never</td></tr>
<tr><td>Flexible</td><td>Plain HTTP to the origin</td><td>The padlock lies: the origin hop is cleartext</td></tr>
<tr><td>Full</td><td>HTTPS with the same scheme as the visitor, certificate <em>not</em> validated (self-signed or expired passes)</td><td>Temporary only</td></tr>
<tr><td>Full (strict)</td><td>HTTPS, certificate validated: trusted CA or Cloudflare Origin CA, not expired, name matches</td><td>The target</td></tr>
<tr><td>Strict (SSL-Only Origin Pull)</td><td>Always HTTPS to the origin, validated, even for HTTP visitors</td><td>Enterprise</td></tr></table>
<p>Now the loop makes sense. In Flexible mode, Cloudflare talks to the origin over plain HTTP. But your nginx, like any well-configured server, redirects HTTP to HTTPS (with <code>return 301 https://...</code>; GitHub Pages "Enforce HTTPS" and a framework's force-SSL do the same). Follow what the browser gets:</p>
<pre>browser --https--&gt; Cloudflare --http--&gt; origin
        &lt;-- 301 Location: https://example.com/ --
browser --https--&gt; Cloudflare --http--&gt; origin    ... 20 times, then the browser gives up</pre>
<p>The browser obeys the redirect and comes back over HTTPS, which it was already using. Cloudflare asks over HTTP again, the origin redirects again, and in the end the browser shows <code>ERR_TOO_MANY_REDIRECTS</code>.</p>
<p>It's tempting to remove the redirect on the origin. The loop would stop, and the second connection would stay unencrypted. The right fix is to give the origin a certificate and move to <strong>Full (strict)</strong>. There's also a mirror image of this bug: Full mode, with an origin that redirects HTTPS back to HTTP.</p>
<p>Where it's available, <strong>Automatic SSL/TLS</strong> is the default. It scans the origin and raises the mode to the most secure one the origin supports, and it never lowers it. If you don't see it in your zone, you choose the mode yourself.</p>
<blockquote>💡 Real world: error 525 means the TLS handshake to the origin failed; 526 (Full strict only) means the origin certificate is invalid or expired. The wrong fix for a 526 is dropping to Flexible, which trades an error page for a loop or for cleartext.</blockquote>
<p>So the origin needs a certificate. Cloudflare will give you one, and it can also help with a second problem: people who skip Cloudflare altogether.</p>`,
          `<p>המבקר רואה מנעול אחד, אבל בקשה שעוברת דרך ה-proxy משתמשת בשני חיבורים נפרדים. הראשון הוא מהדפדפן ל-Cloudflare, עם תעודה ש-Cloudflare מנפיק אוטומטית (Universal SSL). השני הוא מ-Cloudflare לשרת שלך, שנקרא <strong>origin</strong>. מצב ה-SSL/TLS שולט רק <strong>בחיבור השני</strong>. קרא את העמודה האמצעית ושאל מה מוצפן:</p>
<table><tr><th>מצב</th><th>Edge → origin</th><th>שורה תחתונה</th></tr>
<tr><td>Off</td><td>אין HTTPS בשום מקום</td><td>אף פעם</td></tr>
<tr><td>Flexible</td><td>HTTP רגיל עד ה-origin</td><td>המנעול משקר: הקטע ל-origin לא מוצפן</td></tr>
<tr><td>Full</td><td>HTTPS באותו scheme של המבקר, בלי לאמת את התעודה (גם self-signed או פגת תוקף עוברת)</td><td>רק זמנית</td></tr>
<tr><td>Full (strict)</td><td>HTTPS עם אימות תעודה: תעודה של CA מוכר, או תעודת Origin CA של Cloudflare, בתוקף ועם שם תואם</td><td>היעד</td></tr>
<tr><td>Strict (SSL-Only Origin Pull)</td><td>תמיד HTTPS עם אימות עד ה-origin, גם כשהמבקר הגיע ב-HTTP</td><td>Enterprise</td></tr></table>
<p>עכשיו הלולאה מובנת. במצב Flexible, שירות Cloudflare מדבר עם ה-origin ב-HTTP רגיל. אבל ה-nginx שלך, כמו כל שרת שהוגדר כמו שצריך, מפנה מ-HTTP ל-HTTPS (עם <code>return 301 https://...</code>. גם האפשרות Enforce HTTPS של GitHub Pages ו-force-SSL של framework עושים את זה). עקוב אחרי מה שהדפדפן מקבל:</p>
<pre>browser --https--&gt; Cloudflare --http--&gt; origin
        &lt;-- 301 Location: https://example.com/ --
browser --https--&gt; Cloudflare --http--&gt; origin    ... 20 times, then the browser gives up</pre>
<p>הדפדפן מציית ל-redirect וחוזר ב-HTTPS, שבו הוא כבר השתמש. Cloudflare שוב פונה ב-HTTP, ה-origin שוב מפנה, ובסוף הדפדפן מציג <code>ERR_TOO_MANY_REDIRECTS</code>.</p>
<p>מפתה להוריד את ה-redirect ב-origin. הלולאה הייתה נעצרת, והחיבור השני היה נשאר לא מוצפן. התיקון הנכון הוא לתת ל-origin תעודה ולעבור ל-<strong>Full (strict)</strong>. יש גם תמונת מראה של הבאג הזה: מצב Full, עם origin שמפנה מ-HTTPS בחזרה ל-HTTP.</p>
<p>איפה שהוא זמין, <strong>Automatic SSL/TLS</strong> הוא ברירת המחדל. הוא סורק את ה-origin ומעלה את המצב לבטוח ביותר שה-origin תומך בו, והוא אף פעם לא מוריד. אם אתה לא רואה אותו ב-zone שלך, אתה בוחר את המצב בעצמך.</p>
<blockquote>💡 מהשטח: שגיאה 525 אומרת שה-TLS handshake מול ה-origin נכשל. שגיאה 526 (רק ב-Full strict) אומרת שהתעודה של ה-origin לא תקינה או פגה. התיקון הלא נכון ל-526 הוא לרדת ל-Flexible, שמחליף דף שגיאה בלולאה או בתעבורה לא מוצפנת.</blockquote>
<p>אז ה-origin צריך תעודה. Cloudflare ייתן לך אחת, והוא יכול לעזור גם בבעיה שנייה: אנשים שמדלגים על Cloudflare לגמרי.</p>`
        )
      },
      {
        h: T("Locking the origin, so that nobody walks around the front door", "לנעול את ה-origin, כדי שאף אחד לא יעקוף את דלת הכניסה"),
        body: T(
          `<p>For the certificate, <strong>Cloudflare Origin CA</strong> issues one for free, valid for up to 15 years. Only Cloudflare trusts it. That's perfect for Full (strict) and wrong for anything else: if you turn the cloud grey or pause Cloudflare, browsers see an untrusted certificate. Cloudflare doesn't email you before it expires, so put its expiry date in your monitoring.</p>
<p>Encryption doesn't stop an attacker who knows the server's IP from connecting to it directly. For that there is <strong>Authenticated Origin Pulls (AOP)</strong>: when Cloudflare connects to your origin, it shows a client certificate of its own (mTLS). In this nginx config, the first two <code>ssl_</code> lines are your certificate, and the last two demand Cloudflare's:</p>
<pre># nginx on the origin: Origin CA cert + only Cloudflare may connect
server {
  listen 443 ssl;
  server_name example.com;
  ssl_certificate         /etc/ssl/cf-origin.pem;      # Origin CA cert
  ssl_certificate_key     /etc/ssl/cf-origin.key;
  ssl_client_certificate  /etc/ssl/cf-aop-ca.pem;      # CA for Authenticated Origin Pulls
  ssl_verify_client       on;                          # no client cert = 400
}</pre>
<p>AOP works only in Full or Full (strict), on every plan. Until the origin is set to <em>require</em> the certificate, as in the last line, it changes nothing.</p>
<p>Which certificate Cloudflare shows matters a lot. On the <strong>global</strong> level it's one certificate shared by all customers. It proves "this came through Cloudflare", and not "through <em>my</em> zone", so another customer can point their own zone at your IP and pass. On the <strong>zone</strong> and <strong>per-hostname</strong> levels you upload your own certificate, and only your zone can present it. That's the one that actually locks the door.</p>
<p>Add a firewall that allows 443 only from Cloudflare's published IP ranges. And if the origin can open outbound connections, a Tunnel (the <a href="#/lesson/cloudflare-tunnel-access">next lesson</a>) removes the inbound port entirely. AOP doesn't apply to Tunnel origins.</p>
<blockquote>⚠️ Production tip: an IP allowlist of Cloudflare ranges alone admits every Cloudflare customer. The layered answer is: allowlist + AOP with your own certificate (or a Tunnel), and rotate the origin IP after you move behind Cloudflare, because the old one lives forever in DNS history sites.</blockquote>
<p>The path is now safe in both directions. Next question: does every request really have to travel to the origin?</p>`,
          `<p>בשביל התעודה, <strong>Cloudflare Origin CA</strong> מנפיק אחת בחינם, בתוקף עד 15 שנה. רק Cloudflare סומך עליה. זה מושלם ל-Full (strict) ולא מתאים לשום דבר אחר: אם מעבירים את הענן לאפור או עושים pause ל-Cloudflare, הדפדפנים רואים תעודה לא מהימנה. Cloudflare לא שולח מייל לפני שהיא פגה, אז הכנס את תאריך התפוגה שלה לניטור.</p>
<p>הצפנה לא עוצרת תוקף שיודע את ה-IP של השרת ומתחבר אליו ישירות. בשביל זה יש <strong>Authenticated Origin Pulls (AOP)</strong>: כש-Cloudflare מתחבר ל-origin שלך, הוא מציג תעודת לקוח משלו (mTLS). בקונפיגורציית ה-nginx הזאת, שתי שורות ה-<code>ssl_</code> הראשונות הן התעודה שלך, ושתי האחרונות דורשות את זו של Cloudflare:</p>
<pre># nginx on the origin: Origin CA cert + only Cloudflare may connect
server {
  listen 443 ssl;
  server_name example.com;
  ssl_certificate         /etc/ssl/cf-origin.pem;      # Origin CA cert
  ssl_certificate_key     /etc/ssl/cf-origin.key;
  ssl_client_certificate  /etc/ssl/cf-aop-ca.pem;      # CA for Authenticated Origin Pulls
  ssl_verify_client       on;                          # no client cert = 400
}</pre>
<p>AOP עובד רק ב-Full או ב-Full (strict), בכל התוכניות. עד שה-origin מוגדר <em>לדרוש</em> את התעודה, כמו בשורה האחרונה, הוא לא משנה כלום.</p>
<p>חשוב מאוד איזו תעודה Cloudflare מציג. ברמת <strong>global</strong> זו תעודה אחת שמשותפת לכל הלקוחות. היא מוכיחה שהבקשה עברה דרך Cloudflare, ולא שהיא עברה דרך ה-zone <em>שלך</em>, ולכן לקוח אחר יכול להפנות zone משלו ל-IP שלך ולעבור. ברמת <strong>zone</strong> וברמת <strong>per-hostname</strong> אתה מעלה תעודה משלך, ורק ה-zone שלך יכול להציג אותה. זו הרמה שבאמת נועלת את הדלת.</p>
<p>הוסף לזה firewall שמרשה כניסה ב-443 רק מטווחי ה-IP ש-Cloudflare מפרסם. ואם ה-origin יכול לפתוח חיבורים יוצאים, Tunnel (<a href="#/lesson/cloudflare-tunnel-access">השיעור הבא</a>) מבטל לגמרי את הפורט הנכנס. על origin מאחורי Tunnel, ל-AOP אין משמעות.</p>
<blockquote>⚠️ טיפ לפרודקשן: allowlist של טווחי Cloudflare לבד מכניס כל לקוח של Cloudflare. התשובה בשכבות: allowlist ועוד AOP עם תעודה משלך (או Tunnel), ולהחליף את ה-IP של ה-origin אחרי שעוברים מאחורי Cloudflare, כי הכתובת הישנה נשמרת לתמיד באתרי היסטוריית DNS.</blockquote>
<p>המסלול בטוח עכשיו בשני הכיוונים. השאלה הבאה: האם כל בקשה באמת חייבת להגיע עד ה-origin?</p>`
        )
      },
      {
        h: T("What gets cached, and how to read cf-cache-status", "מה נשמר ב-cache, ואיך קוראים את cf-cache-status"),
        body: T(
          `<p>Many people turn on Cloudflare and expect the server's load to drop, because "it's a CDN". Then they check the home page, and every request still reaches the origin. The reason is the default: Cloudflare decides by <strong>file extension</strong>, not by content. CSS, JS, images, fonts, PDFs, archives and media (about 60 extensions, plus <code>robots.txt</code>) can be cached, and the origin's <code>Cache-Control</code> decides for how long. <strong>HTML and JSON are not cached by default</strong>, and a response with <code>Set-Cookie</code> never is.</p>
<p>A <strong>Cache Rule</strong> changes that. It matches requests with an expression, marks them "Eligible for cache" (or Bypass), and can set an Edge TTL and a Browser TTL that override the origin. This one caches the pages of a static site, but not its API:</p>
<pre>Cache Rule "cache static HTML"
  When:  (http.host eq "example.com" and not starts_with(http.request.uri.path, "/api/"))
  Then:  Eligible for cache
         Edge TTL: use cache-control header if present, else 10 minutes</pre>
<p>The exclusion of <code>/api/</code> is the part to be careful with. If you cache something personal, one user will get another user's page. Bypass anything that carries a session cookie.</p>
<p>To check what really happened to a request, look at the <code>cf-cache-status</code> response header. The two values that people confuse are DYNAMIC and BYPASS:</p>
<table><tr><th>Value</th><th>Meaning</th></tr>
<tr><td>HIT</td><td>Served from Cloudflare's cache</td></tr>
<tr><td>MISS</td><td>Cacheable, not in cache yet; fetched from the origin</td></tr>
<tr><td>EXPIRED / REVALIDATED</td><td>Was cached but stale; refetched / origin said 304 not modified</td></tr>
<tr><td>STALE / UPDATING</td><td>Stale copy served because the origin is unreachable / while it refreshes in the background</td></tr>
<tr><td>BYPASS</td><td>Was eligible, but the origin response said not to cache (for example <code>Set-Cookie</code>, <code>no-store</code>)</td></tr>
<tr><td>DYNAMIC</td><td>Not eligible at all (HTML by default): went straight to the origin</td></tr>
<tr><td>NONE / UNKNOWN</td><td>Generated at the edge: a Worker, a WAF block, a redirect rule</td></tr></table>
<p>So DYNAMIC on the home page isn't an error. It means nobody asked Cloudflare to cache HTML.</p>
<p>Once you do cache HTML, you need a way to drop the old copy after a deploy, which is called a <strong>purge</strong>. All the methods (single URL, hostname, tag, prefix, everything) are available on every plan, with per-plan rate limits. This call purges two URLs:</p>
<pre>curl -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/purge_cache" \\
  -H "Authorization: Bearer $CF_API_TOKEN" -H "Content-Type: application/json" \\
  --data '{"files":["https://example.com/","https://example.com/index.html"]}'</pre>
<p>It fits at the end of a deploy workflow. For assets, use versioned file names, and you'll rarely need a purge at all (see <a href="#/lesson/net-http-caching">HTTP caching</a> and <a href="#/lesson/cdn-production">CDN in production</a>).</p>
<p>We've handled good traffic. What about the junk traffic that brought us here?</p>`,
          `<p>הרבה אנשים מדליקים את Cloudflare ומצפים שהעומס על השרת ירד, כי "זה CDN". אחר כך הם בודקים את דף הבית, וכל בקשה עדיין מגיעה ל-origin. הסיבה היא ברירת המחדל: Cloudflare מחליט לפי <strong>סיומת הקובץ</strong>, לא לפי התוכן. CSS, JS, תמונות, פונטים, PDF, ארכיונים ומדיה (בערך 60 סיומות, ועוד <code>robots.txt</code>) יכולים להישמר, וה-<code>Cache-Control</code> של ה-origin קובע לכמה זמן. <strong>HTML ו-JSON לא נשמרים כברירת מחדל</strong>, ותשובה עם <code>Set-Cookie</code> אף פעם לא נשמרת.</p>
<p><strong>Cache Rule</strong> משנה את זה. הוא מתאים בקשות לפי ביטוי, מסמן אותן כ-Eligible for cache (או Bypass), ויכול לקבוע Edge TTL ו-Browser TTL שגוברים על ה-origin. החוק הזה שומר את הדפים של אתר סטטי, אבל לא את ה-API שלו:</p>
<pre>Cache Rule "cache static HTML"
  When:  (http.host eq "example.com" and not starts_with(http.request.uri.path, "/api/"))
  Then:  Eligible for cache
         Edge TTL: use cache-control header if present, else 10 minutes</pre>
<p>ההחרגה של <code>/api/</code> היא החלק שצריך להיזהר בו. אם תשמור משהו אישי, משתמש אחד יקבל דף של משתמש אחר. עשה bypass לכל מה שיש לו cookie של session.</p>
<p>כדי לבדוק מה באמת קרה לבקשה, מסתכלים על ה-header בשם <code>cf-cache-status</code> בתשובה. שני הערכים שאנשים מבלבלים ביניהם הם DYNAMIC ו-BYPASS:</p>
<table><tr><th>ערך</th><th>משמעות</th></tr>
<tr><td>HIT</td><td>הוגש מה-cache של Cloudflare</td></tr>
<tr><td>MISS</td><td>מתאים ל-cache, עוד לא שם, נשלף מה-origin</td></tr>
<tr><td>EXPIRED / REVALIDATED</td><td>היה ב-cache אבל פג: נשלף מחדש, או שה-origin ענה 304 ולא השתנה</td></tr>
<tr><td>STALE / UPDATING</td><td>הוגש עותק ישן כי ה-origin לא זמין, או בזמן שהוא מתרענן ברקע</td></tr>
<tr><td>BYPASS</td><td>היה מתאים, אבל התשובה של ה-origin אמרה לא לשמור (למשל <code>Set-Cookie</code> או <code>no-store</code>)</td></tr>
<tr><td>DYNAMIC</td><td>לא מתאים בכלל (HTML כברירת מחדל), הלך ישר ל-origin</td></tr>
<tr><td>NONE / UNKNOWN</td><td>נוצר ב-edge: תשובה של Worker, חסימה של WAF, או redirect rule</td></tr></table>
<p>לכן DYNAMIC בדף הבית הוא לא שגיאה. הוא אומר שאף אחד לא ביקש מ-Cloudflare לשמור HTML.</p>
<p>ברגע שכן שומרים HTML, צריך דרך לזרוק את העותק הישן אחרי deploy, וזה נקרא <strong>purge</strong>. כל השיטות (לפי URL בודד, לפי hostname, לפי tag, לפי prefix, או הכול) זמינות בכל התוכניות, עם מגבלות קצב לכל תוכנית. הקריאה הזאת עושה purge לשתי כתובות:</p>
<pre>curl -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/purge_cache" \\
  -H "Authorization: Bearer $CF_API_TOKEN" -H "Content-Type: application/json" \\
  --data '{"files":["https://example.com/","https://example.com/index.html"]}'</pre>
<p>היא מתאימה לסוף של workflow של deploy. ל-assets תן שמות קבצים עם גרסה, וכמעט לא תצטרך purge בכלל (ראה את השיעורים על <a href="#/lesson/net-http-caching">HTTP caching</a> ועל <a href="#/lesson/cdn-production">CDN בפרודקשן</a>).</p>
<p>טיפלנו בתעבורה הטובה. ומה עם תעבורת הזבל שבגללה הגענו לכאן?</p>`
        )
      },
      {
        h: T("Rules and WAF: deciding what gets through", "Rules ו-WAF: להחליט מה עובר"),
        body: T(
          `<p>Every rule in Cloudflare has the same shape: an expression that matches requests, and an action. The expression can look at fields like <code>http.host</code>, <code>http.request.uri.path</code>, <code>ip.src.country</code> or <code>cf.client.bot</code>. Before the list, here are three real ones. Try to say in words what each does:</p>
<pre>WAF custom rule   "block admin from abroad"
  (starts_with(http.request.uri.path, "/admin") and ip.src.country ne "IL")  -&gt;  Block

Rate limiting     "login brute force"
  (http.request.uri.path eq "/api/login" and http.request.method eq "POST")
  counting: IP   period: 10 s   requests: 5   action: Block for 10 s

Redirect rule     "www to apex"
  (http.host eq "www.example.com")
  -&gt;  301  concat("https://example.com", http.request.uri.path)   preserve query string</pre>
<p>The rules run in phases, roughly in this order: redirect rules → URL rewrites → WAF custom rules → rate limiting → managed rules → cache → origin → response header transforms. So a request that a custom rule blocks never reaches the cache or your server. These are the kinds you'll use, with what each plan includes:</p>
<ul><li><strong>Redirect rules (Single Redirects)</strong>: <code>www</code> to apex, or old paths to new ones, with status 301/302/307/308 and an option to keep the query string. Bulk Redirects handle long lists.</li>
<li><strong>Transform rules</strong> rewrite the URL the origin sees, add or remove request headers, and set <strong>response headers</strong>. That's how you add HSTS or CSP to a host that can't send them, like GitHub Pages.</li>
<li><strong>WAF custom rules</strong> are yours: Block, Managed Challenge, JS Challenge, Skip and so on. Free has 5 rules, Pro 20, Business 100, Enterprise 1,000.</li>
<li><strong>Managed rules</strong> are written by Cloudflare. The Free Managed Ruleset (high-impact, widely exploited CVEs) is on every plan; the Cloudflare Managed Ruleset and the OWASP Core Ruleset start at Pro.</li>
<li><strong>Rate limiting rules</strong> count requests per IP over a period. Free: 1 rule, 10-second period. Pro: 2 rules, up to 1 minute. Business: 5 rules, up to 10 minutes, also IP with NAT support. Counting by header, cookie, ASN or path needs Enterprise Advanced Rate Limiting.</li></ul>
<p><strong>Bots</strong> need a separate warning. Bot Fight Mode (Free) challenges traffic that looks like known bots, on the whole domain. WAF custom rules can't skip it, so it may also stop your own API clients, mobile app and uptime monitors. Super Bot Fight Mode (Pro and up) can be skipped per path, and Bot Management with scores is Enterprise.</p>
<blockquote>⚠️ Production tip: start new WAF and rate limiting rules with a Log or challenge action where your plan allows it, watch Security Events for a day, then switch to Block. A rule that blocks your payment provider's webhooks is an outage you wrote yourself. Plan limits above are from Cloudflare's docs at the time of writing; check the current table before you design around them.</blockquote>
<p>That's every part of the door. Let's hang it on a real site.</p>`,
          `<p>לכל חוק ב-Cloudflare יש אותה צורה: ביטוי שמתאים בקשות, ופעולה. הביטוי יכול להסתכל על שדות כמו <code>http.host</code>, <code>http.request.uri.path</code>, <code>ip.src.country</code> או <code>cf.client.bot</code>. לפני הרשימה, הנה שלושה חוקים אמיתיים. נסה להגיד במילים מה כל אחד עושה:</p>
<pre>WAF custom rule   "block admin from abroad"
  (starts_with(http.request.uri.path, "/admin") and ip.src.country ne "IL")  -&gt;  Block

Rate limiting     "login brute force"
  (http.request.uri.path eq "/api/login" and http.request.method eq "POST")
  counting: IP   period: 10 s   requests: 5   action: Block for 10 s

Redirect rule     "www to apex"
  (http.host eq "www.example.com")
  -&gt;  301  concat("https://example.com", http.request.uri.path)   preserve query string</pre>
<p>החוקים רצים בשלבים, בערך בסדר הזה: redirect rules ← URL rewrites ← WAF custom rules ← rate limiting ← managed rules ← cache ← origin ← transforms על ה-headers של התשובה. לכן בקשה שחוק custom חוסם לא מגיעה אף פעם ל-cache או לשרת שלך. אלה הסוגים שתשתמש בהם, עם מה שכל תוכנית כוללת:</p>
<ul><li><strong>Redirect rules (Single Redirects)</strong>: מ-<code>www</code> ל-apex, או מנתיבים ישנים לחדשים, עם סטטוס 301, 302, 307 או 308 ואפשרות לשמור את ה-query string. לרשימות ארוכות יש Bulk Redirects.</li>
<li><strong>Transform rules</strong> משכתבים את ה-URL שה-origin רואה, מוסיפים או מורידים request headers, ומגדירים <strong>response headers</strong>. ככה מוסיפים HSTS או CSP ל-host שלא יכול לשלוח אותם, כמו GitHub Pages.</li>
<li><strong>WAF custom rules</strong> הם שלך: Block, Managed Challenge, JS Challenge, Skip ועוד. ב-Free יש 5 חוקים, ב-Pro יש 20, ב-Business יש 100, וב-Enterprise יש 1,000.</li>
<li><strong>Managed rules</strong> נכתבים על ידי Cloudflare. ה-Free Managed Ruleset (חולשות CVE בעלות השפעה גבוהה שמנוצלות בהמון מקומות) נמצא בכל התוכניות. ה-Cloudflare Managed Ruleset וה-OWASP Core Ruleset מתחילים ב-Pro.</li>
<li><strong>Rate limiting rules</strong> סופרים בקשות לפי IP לאורך פרק זמן. ב-Free: חוק אחד, תקופה של 10 שניות. ב-Pro: שני חוקים, עד דקה. ב-Business: חמישה חוקים, עד 10 דקות, וגם IP עם תמיכה ב-NAT. ספירה לפי header, cookie, ASN או path דורשת Advanced Rate Limiting של Enterprise.</li></ul>
<p>על <strong>bots</strong> צריך אזהרה נפרדת. Bot Fight Mode (ב-Free) מציג challenge לתעבורה שנראית כמו bots מוכרים, על כל הדומיין. WAF custom rules לא יכולים לדלג עליו, ולכן הוא עלול לעצור גם את ה-API clients שלך, את אפליקציית המובייל ואת ה-uptime monitors. ב-Super Bot Fight Mode (מ-Pro ומעלה) אפשר לדלג לפי path, ו-Bot Management עם ציונים הוא Enterprise.</p>
<blockquote>⚠️ טיפ לפרודקשן: חוקי WAF ו-rate limiting חדשים מתחילים עם פעולת Log או challenge, כשהתוכנית מאפשרת, צופים יום ב-Security Events, ורק אז עוברים ל-Block. חוק שחוסם את ה-webhooks של ספק התשלומים הוא תקלה שכתבת בעצמך. מגבלות התוכניות כאן לקוחות מהתיעוד של Cloudflare בזמן הכתיבה. בדוק את הטבלה העדכנית לפני שאתה מתכנן סביבן.</blockquote>
<p>אלה כל חלקי הדלת. בוא נתלה אותה על אתר אמיתי.</p>`
        )
      },
      {
        h: T("The whole setup: Cloudflare in front of a GitHub Pages site", "כל ההקמה: Cloudflare לפני אתר ב-GitHub Pages"),
        body: T(
          `<p>We'll take a site hosted on GitHub Pages and give it what Pages can't: security headers, longer caching and a WAF. (<a href="#/lesson/gh-pages-deep">GitHub Pages in depth</a> explains what's missing.) The order of the steps matters, because GitHub must see your DNS pointing at it in order to issue its own Let's Encrypt certificate. So we start grey and turn orange only at the end:</p>
<ol><li>Add the zone to Cloudflare, switch the nameservers, and recreate the records as <strong>DNS-only (grey)</strong> first:
<pre>example.com      A      185.199.108.153   DNS only
example.com      A      185.199.109.153   DNS only
example.com      A      185.199.110.153   DNS only
example.com      A      185.199.111.153   DNS only
www              CNAME  my-user.github.io DNS only
_github-pages-challenge-my-user  TXT  "&lt;code&gt;"   (always DNS only)</pre></li>
<li>In the repo, set the custom domain, wait for the certificate, and tick <strong>Enforce HTTPS</strong>.</li>
<li>Set the SSL mode to <strong>Full (strict)</strong>, since GitHub now has a valid certificate for your name. Never Flexible: Enforce HTTPS + Flexible is exactly the loop from the opening.</li>
<li>Switch the A and CNAME records to <strong>proxied</strong>. Now <code>dig</code> returns Cloudflare IPs, and responses carry <code>server: cloudflare</code> and <code>cf-cache-status</code>.</li>
<li>Add a response-header Transform Rule (HSTS, CSP <code>frame-ancestors</code>, <code>X-Content-Type-Options</code>), a Cache Rule if you want HTML cached at the edge, and a purge after each deploy.</li></ol>
<p>The site works, and two problems can still show up weeks later. The first is <strong>certificate renewal</strong>. GitHub's docs don't cover proxies in front of Pages, but operators commonly report that while the records are proxied, GitHub's DNS check sees Cloudflare IPs, and issuing or renewing can stall. When the origin certificate expires, Full (strict) answers <strong>526</strong>.</p>
<p>To fix it, turn the records grey for a moment, remove and re-add the custom domain in the repo so that GitHub issues again, and then return to orange. Better still, monitor the origin certificate's expiry and see it coming.</p>
<p>The second is <strong>CAA</strong>, the DNS record that says which certificate authorities may issue for you. It authorizes a CA, not a customer, and here two parties need certificates. GitHub needs <code>letsencrypt.org</code>. Cloudflare's Universal SSL quietly adds its own CAs (currently including Let's Encrypt and Google Trust Services) whenever you have any CAA record. This is what you want to see:</p>
<pre>$ dig +short CAA example.com
0 issue "letsencrypt.org"
0 issue "pki.goog; cansignhttpexchanges=yes"
...</pre>
<p>If you lock CAA to a single CA that isn't Let's Encrypt, Cloudflare's edge certificate may still renew, while GitHub's origin certificate silently can't.</p>
<p>So the loop from the opening was one setting out of five, and now you know the others too. Orange hides the server, Full (strict) protects the second connection, the origin accepts only your zone, HTML is cached only when you ask, and rules start in Log. If you own the server, the next step is to close its inbound port completely, with <a href="#/lesson/cloudflare-tunnel-access">Cloudflare Tunnel and Access</a>.</p>`,
          `<p>ניקח אתר שיושב על GitHub Pages וניתן לו את מה ש-Pages לא יכול: security headers, cache ארוך יותר ו-WAF. (השיעור על <a href="#/lesson/gh-pages-deep">GitHub Pages לעומק</a> מסביר מה חסר.) סדר השלבים חשוב, כי GitHub צריך לראות שה-DNS שלך מצביע עליו כדי להנפיק תעודת Let's Encrypt משלו. לכן מתחילים באפור ועוברים לכתום רק בסוף:</p>
<ol><li>מוסיפים את ה-zone ל-Cloudflare, מחליפים nameservers, ויוצרים מחדש את הרשומות, קודם במצב <strong>DNS-only</strong> (ענן אפור):
<pre>example.com      A      185.199.108.153   DNS only
example.com      A      185.199.109.153   DNS only
example.com      A      185.199.110.153   DNS only
example.com      A      185.199.111.153   DNS only
www              CNAME  my-user.github.io DNS only
_github-pages-challenge-my-user  TXT  "&lt;code&gt;"   (always DNS only)</pre></li>
<li>ב-repo מגדירים את הדומיין, מחכים לתעודה ומסמנים <strong>Enforce HTTPS</strong>.</li>
<li>מגדירים את מצב ה-SSL ל-<strong>Full (strict)</strong>, כי עכשיו ל-GitHub יש תעודה תקפה לשם שלך. אף פעם לא Flexible: השילוב של Enforce HTTPS עם Flexible הוא בדיוק הלולאה מהפתיחה.</li>
<li>מעבירים את רשומות ה-A וה-CNAME ל-<strong>proxied</strong>. עכשיו <code>dig</code> מחזיר כתובות של Cloudflare, ובתשובות יש <code>server: cloudflare</code> ו-<code>cf-cache-status</code>.</li>
<li>מוסיפים Transform Rule שמוסיף לתשובות את ה-header של HSTS, את ה-CSP עם <code>frame-ancestors</code> ואת <code>X-Content-Type-Options</code>. אם רוצים HTML ב-cache של ה-edge, מוסיפים גם Cache Rule, ועושים purge אחרי כל deploy.</li></ol>
<p>האתר עובד, ועדיין שתי בעיות יכולות להופיע אחרי שבועות. הראשונה היא <strong>חידוש התעודה</strong>. התיעוד של GitHub לא מתייחס ל-proxy לפני Pages, אבל אנשי תפעול מדווחים הרבה שכשהרשומות עוברות דרך ה-proxy, בדיקת ה-DNS של GitHub רואה כתובות של Cloudflare, וההנפקה או החידוש יכולים להיתקע. כשהתעודה של ה-origin פגה, מצב Full (strict) עונה בשגיאה <strong>526</strong>.</p>
<p>כדי לתקן, מעבירים את הרשומות לרגע לאפור, מסירים ומוסיפים מחדש את הדומיין ב-repo כדי ש-GitHub ינפיק שוב, ואז חוזרים לכתום. עדיף עוד יותר לנטר את תאריך התפוגה של תעודת ה-origin ולראות את זה מגיע.</p>
<p>השנייה היא <strong>CAA</strong>, רשומת ה-DNS שאומרת אילו רשויות תעודה (CA) רשאיות להנפיק בשבילך. היא מרשה CA, לא לקוח, וכאן שני צדדים צריכים תעודות. GitHub צריך את <code>letsencrypt.org</code>. ה-Universal SSL של Cloudflare מוסיף בשקט את ה-CAs שלו (כרגע כולל Let's Encrypt ו-Google Trust Services) ברגע שיש לך רשומת CAA כלשהי. זה מה שאתה רוצה לראות:</p>
<pre>$ dig +short CAA example.com
0 issue "letsencrypt.org"
0 issue "pki.goog; cansignhttpexchanges=yes"
...</pre>
<p>אם תנעל את ה-CAA ל-CA יחיד שהוא לא Let's Encrypt, ייתכן שתעודת ה-edge של Cloudflare עדיין תתחדש, בזמן שתעודת ה-origin של GitHub תיכשל בשקט.</p>
<p>אז הלולאה מהפתיחה הייתה הגדרה אחת מתוך חמש, ועכשיו אתה מכיר גם את האחרות. כתום מסתיר את השרת, Full (strict) מגן על החיבור השני, ה-origin מקבל רק את ה-zone שלך, HTML נשמר ב-cache רק כשמבקשים, וחוקים מתחילים ב-Log. אם השרת שלך, הצעד הבא הוא לסגור לגמרי את הפורט הנכנס שלו, עם <a href="#/lesson/cloudflare-tunnel-access">Cloudflare Tunnel ו-Access</a>.</p>`
        )
      }
    ],
    diagram: "visitor --DNS--> Cloudflare NS: example.com = 104.21.x.x (proxied, TTL 300)\n   |\n   | HTTPS (edge cert, Universal SSL)\n   v\n[Cloudflare edge]  redirect rules -> rewrites -> WAF custom -> rate limit -> managed rules\n   |                -> cache (cf-cache-status: HIT / MISS / DYNAMIC / BYPASS)\n   |\n   | SSL mode: Off | Flexible (HTTP!) | Full (no validation) | Full (strict) (validated)\n   | + Authenticated Origin Pulls (mTLS client cert)\n   v\n[origin] firewall: 443 only from Cloudflare ranges, requires AOP cert\n   e.g. GitHub Pages 185.199.108-111.153  (Enforce HTTPS -> needs Full/Full strict)",
    handsOn: [
      { cmd: "dig +short NS example.com; dig +short example.com; dig +short www.example.com", what: T("Confirm the zone is on Cloudflare (two *.ns.cloudflare.com nameservers) and that proxied names return Cloudflare IPs, not the origin.", "לוודא שה-zone נמצא ב-Cloudflare (שני nameservers של *.ns.cloudflare.com) ושהשמות שעוברים דרך ה-proxy מחזירים כתובות של Cloudflare ולא את ה-origin.") },
      { cmd: "curl -sI https://example.com/ | grep -iE '^(server|cf-cache-status|cf-ray|cache-control|age)'; curl -sI https://example.com/app.js | grep -i cf-cache-status", what: T("Compare HTML (DYNAMIC by default) with a JS file (MISS, then HIT on the second request). cf-ray ends with the data-center code that served you.", "להשוות HTML (ברירת מחדל DYNAMIC) לקובץ JS (MISS, ואז HIT בבקשה השנייה). ה-cf-ray מסתיים בקוד של ה-data center שהגיש לך.") },
      { cmd: "curl -sIL --max-redirs 5 http://example.com/ | grep -iE '^(HTTP|location)'", what: T("Watch the redirect chain. A healthy site ends in one 200; a Flexible-mode loop shows the same https Location over and over until curl stops.", "לראות את שרשרת ה-redirects. אתר תקין נגמר ב-200 אחד; לולאה של Flexible מראה את אותו Location עם https שוב ושוב עד ש-curl עוצר.") },
      { cmd: "curl -sk --resolve example.com:443:ORIGIN_IP https://example.com/ -o /dev/null -w '%{http_code}\\n'", what: T("Try to reach the origin directly, bypassing Cloudflare. It should time out or be refused (firewall) or fail the handshake (AOP). A 200 means your front door has a back door.", "לנסות להגיע ישר ל-origin ולעקוף את Cloudflare. זה צריך להיתקע או להידחות (firewall) או להיכשל ב-handshake (AOP). תשובת 200 אומרת שלדלת הכניסה שלך יש דלת אחורית.") },
      { cmd: "openssl s_client -connect ORIGIN_IP:443 -servername example.com </dev/null 2>/dev/null | openssl x509 -noout -issuer -enddate", what: T("Check the origin certificate that Full (strict) will validate: who issued it and when it expires. This is the date a 526 will start.", "לבדוק את תעודת ה-origin ש-Full (strict) יאמת: מי הנפיק אותה ומתי היא פגה. זה התאריך שבו תתחיל שגיאה 526.") }
    ],
    mnemonic: T(
      "Orange hides, grey reveals. Strict, never Flexible. HTML is DYNAMIC until a rule says otherwise. And lock the back door.",
      "כתום מסתיר, אפור חושף. Strict, אף פעם לא Flexible. HTML הוא DYNAMIC עד שחוק אומר אחרת. ולנעול את הדלת האחורית."
    ),
    pitfalls: [
      T("Choosing Flexible because the origin has no certificate. The origin hop is cleartext, and the moment anyone turns on an HTTPS redirect at the origin the site loops. Use a free Origin CA certificate and Full (strict).",
        "לבחור Flexible כי ל-origin אין תעודה. הקטע ל-origin לא מוצפן, וברגע שמישהו מדליק redirect ל-HTTPS ב-origin, האתר נכנס ללולאה. השתמש בתעודת Origin CA חינמית וב-Full (strict)."),
      T("Leaving a grey-cloud record (mail, ftp, origin, staging) on the same IP as the site. Attackers read it from DNS or DNS history and bypass the WAF and DDoS protection entirely.",
        "להשאיר רשומה בענן אפור (mail, ftp, origin, staging) על אותו IP של האתר. תוקפים קוראים אותה מה-DNS או מהיסטוריית ה-DNS ועוקפים לגמרי את ה-WAF ואת ההגנה מ-DDoS."),
      T("Expecting HTML to be cached because 'Cloudflare is a CDN'. It is DYNAMIC by default; you need a Cache Rule, and you must bypass anything personalized or with Set-Cookie, or you will serve one user's page to another.",
        "לצפות ש-HTML יישמר ב-cache כי Cloudflare הוא CDN. כברירת מחדל הוא DYNAMIC; צריך Cache Rule, וחייבים לעשות bypass לכל דבר מותאם אישית או עם Set-Cookie, אחרת תגיש דף של משתמש אחד למשתמש אחר."),
      T("Turning on Bot Fight Mode on a domain that also serves an API. It cannot be skipped by custom rules and may challenge mobile apps, webhooks and monitors; put the API on its own hostname or use Super Bot Fight Mode with skips.",
        "להדליק Bot Fight Mode על דומיין שמגיש גם API. אי אפשר לדלג עליו עם custom rules, והוא עלול לעצור אפליקציות מובייל, webhooks ו-monitors. שים את ה-API על hostname נפרד, או השתמש ב-Super Bot Fight Mode עם skips.")
    ],
    interview: [
      { q: T("A site behind Cloudflare shows ERR_TOO_MANY_REDIRECTS right after a change. What are the likely causes and how do you fix it properly?",
             "אתר מאחורי Cloudflare מציג ERR_TOO_MANY_REDIRECTS מיד אחרי שינוי. מה הסיבות הסבירות, ואיך מתקנים נכון?"),
        a: T("Most often SSL mode Flexible with an origin that redirects HTTP to HTTPS: Cloudflare keeps asking over HTTP and the origin keeps redirecting. Less often: Full mode with an origin redirecting HTTPS to HTTP, or two redirect rules pointing at each other. Confirm with curl -sIL (same Location repeated) and the audit log. The proper fix is a valid origin certificate (public or Origin CA) and Full (strict); removing the origin redirect 'works' but leaves the origin hop unencrypted.",
             "הכי הרבה: מצב SSL של Flexible עם origin שמפנה מ-HTTP ל-HTTPS. ה-Cloudflare ממשיך לפנות ב-HTTP וה-origin ממשיך להפנות. פחות נפוץ: מצב Full עם origin שמפנה מ-HTTPS ל-HTTP, או שני redirect rules שמצביעים אחד על השני. מאשרים עם curl -sIL (אותו Location שחוזר) ועם ה-audit log. התיקון הנכון הוא תעודה תקפה ב-origin (ציבורית או Origin CA) ומצב Full (strict). להוריד את ה-redirect ב-origin עובד, אבל משאיר את הקטע ל-origin לא מוצפן.") },
      { q: T("How do you make sure attackers can't bypass Cloudflare and hit your origin directly?",
             "איך מוודאים שתוקפים לא יכולים לעקוף את Cloudflare ולפנות ישר ל-origin?"),
        a: T("Layers. Don't leak the IP: no grey-cloud records on the same host, rotate the IP after onboarding, watch outbound requests that reveal it. Firewall inbound 443 to Cloudflare's published ranges. Prove it is your zone, not any Cloudflare customer: Authenticated Origin Pulls with your own zone-level certificate, or a secret header checked at the origin. Best: no inbound port at all with Cloudflare Tunnel. Then test it with curl --resolve against the origin IP.",
             "בשכבות. לא לחשוף את ה-IP: בלי רשומות בענן אפור על אותו host, להחליף IP אחרי המעבר, ולשים לב לבקשות יוצאות שחושפות אותו. Firewall שמרשה כניסה ב-443 רק מטווחי ה-IP ש-Cloudflare מפרסם. להוכיח שזה ה-zone שלך ולא כל לקוח של Cloudflare: Authenticated Origin Pulls עם תעודת zone-level משלך, או header סודי שה-origin בודק. הכי טוב: בלי פורט נכנס בכלל, עם Cloudflare Tunnel. ואז לבדוק עם curl --resolve מול ה-IP של ה-origin.") },
      { q: T("Your team puts Cloudflare in front of an API and HTML pages. What caching do you get by default and what would you change?",
             "הצוות שם את Cloudflare לפני API ודפי HTML. איזה caching מקבלים כברירת מחדל ומה היית משנה?"),
        a: T("By default only static extensions (JS, CSS, images, fonts...) are cached, honoring origin Cache-Control; HTML and JSON are DYNAMIC and responses with Set-Cookie are never cached. I'd add a Cache Rule to cache public HTML with a short edge TTL plus purge-on-deploy, explicitly bypass /api and authenticated paths, version static asset names for long TTLs, and verify with cf-cache-status.",
             "כברירת מחדל נשמרות רק סיומות סטטיות (JS, CSS, תמונות, פונטים ועוד), לפי ה-Cache-Control של ה-origin. HTML ו-JSON הם DYNAMIC, ותשובות עם Set-Cookie אף פעם לא נשמרות. הייתי מוסיף Cache Rule שישמור HTML ציבורי עם edge TTL קצר ו-purge אחרי deploy, עושה bypass מפורש ל-/api ולנתיבים מאומתים, נותן לקבצים סטטיים שמות עם גרסה בשביל TTL ארוך, ובודק עם cf-cache-status.") }
    ],
    quiz: [
      { q: T("Your origin has no certificate yet and redirects all HTTP to HTTPS. You set Cloudflare to Flexible. What happens?",
             "ל-origin שלך עוד אין תעודה, והוא מפנה כל HTTP ל-HTTPS. הגדרת את Cloudflare למצב Flexible. מה קורה?"),
        options: [T("The site works and is fully encrypted", "האתר עובד ומוצפן מקצה לקצה"), T("A redirect loop: Cloudflare asks over HTTP, the origin redirects to HTTPS, forever", "לולאת redirect: ה-Cloudflare פונה ב-HTTP, ה-origin מפנה ל-HTTPS, וחוזר חלילה"), T("Error 526 invalid certificate", "שגיאה 526 של תעודה לא תקינה"), T("Cloudflare automatically upgrades to Full (strict)", "ה-Cloudflare עובר אוטומטית ל-Full (strict)")],
        answer: 1,
        explain: T("Flexible connects to the origin over HTTP; an origin that forces HTTPS answers 301 to https, which brings the browser back to Cloudflare, which asks over HTTP again. 526 only exists in Full (strict).", "מצב Flexible מתחבר ל-origin ב-HTTP; origin שמכריח HTTPS עונה 301 ל-https, שמחזיר את הדפדפן ל-Cloudflare, שפונה שוב ב-HTTP. שגיאה 526 קיימת רק ב-Full (strict).") },
      { q: T("curl shows cf-cache-status: DYNAMIC on your home page. Most likely reason?", "curl מראה cf-cache-status: DYNAMIC על דף הבית. מה הסיבה הסבירה ביותר?"),
        options: [T("The origin is down", "ה-origin למטה"), T("The WAF blocked the request", "ה-WAF חסם את הבקשה"), T("HTML isn't cache-eligible by default; no Cache Rule makes it eligible", "HTML לא מתאים ל-cache כברירת מחדל, ואין Cache Rule שהופך אותו למתאים"), T("The record is DNS-only", "הרשומה היא DNS-only")],
        answer: 2,
        explain: T("DYNAMIC means not eligible at request time, which is the default for HTML and JSON. A DNS-only record would have no cf-cache-status at all, and a WAF block shows NONE.", "DYNAMIC אומר שהבקשה לא הייתה מתאימה ל-cache, וזו ברירת המחדל ל-HTML ול-JSON. לרשומה DNS-only לא היה cf-cache-status בכלל, וחסימה של WAF מראה NONE.") },
      { q: T("Why is global Authenticated Origin Pulls weaker than zone-level AOP with your own certificate?", "למה Authenticated Origin Pulls ברמה הגלובלית חלש יותר מ-AOP ברמת ה-zone עם תעודה משלך?"),
        options: [T("The global certificate is shared by all Cloudflare customers, so it proves 'via Cloudflare', not 'via my zone'", "התעודה הגלובלית משותפת לכל לקוחות Cloudflare, אז היא מוכיחה 'דרך Cloudflare' ולא 'דרך ה-zone שלי'"), T("Global AOP only works in Flexible mode", "AOP גלובלי עובד רק במצב Flexible"), T("Global AOP disables caching", "AOP גלובלי מכבה את ה-cache"), T("Global AOP is Enterprise only", "AOP גלובלי זמין רק ב-Enterprise")],
        answer: 0,
        explain: T("Anyone on Cloudflare can point a zone at your IP and present the same shared client certificate. Your own zone-level or per-hostname certificate closes that gap. AOP needs Full or Full (strict), on every plan.", "כל מי שיש לו חשבון Cloudflare יכול להפנות zone ל-IP שלך ולהציג את אותה תעודת לקוח משותפת. תעודה משלך ברמת zone או hostname סוגרת את הפער. AOP דורש Full או Full (strict), בכל התוכניות.") },
      { q: T("You put Cloudflare in front of GitHub Pages with Enforce HTTPS on. Which SSL mode?", "שמת את Cloudflare לפני GitHub Pages עם Enforce HTTPS דלוק. איזה מצב SSL?"),
        options: [T("Off", "Off"), T("Flexible, GitHub already has HTTPS", "Flexible, כי ל-GitHub כבר יש HTTPS"), T("Any mode; GitHub ignores it", "כל מצב, GitHub מתעלם מזה"), T("Full (strict), once GitHub has issued the certificate for your domain", "Full (strict), אחרי ש-GitHub הנפיק את התעודה לדומיין שלך")],
        answer: 3,
        explain: T("Enforce HTTPS + Flexible loops. Full (strict) validates GitHub's Let's Encrypt certificate for your name, so get it issued first (records grey), then proxy them.", "השילוב של Enforce HTTPS עם Flexible נכנס ללולאה. Full (strict) מאמת את תעודת ה-Let's Encrypt של GitHub לשם שלך, אז קודם דואגים שהיא תונפק (רשומות אפורות), ורק אז מעבירים אותן ל-proxy.") }
    ],
    related: ["gh-pages-deep", "cloudflare-pages-deep", "cloudflare-workers-edge-stack", "cdn-production", "net-http-caching", "net-ddos-edge", "net-dns", "net-dns-operations", "rel-cert-operations", "cloudflare-tunnel-access"]
  });

  // ------------------------------------------------------------------ 2. Cloudflare Tunnel + Access
  INFRA.lessons.push({
    id: "cloudflare-tunnel-access",
    track: "security",
    order: 15,
    icon: "🚇",
    level: 2,
    minutes: 16,
    title: T("Cloudflare Tunnel and Access: no inbound ports, identity in front of every internal tool",
             "Cloudflare Tunnel ו-Access: בלי פורטים נכנסים, וזהות לפני כל כלי פנימי"),
    tldr: T(
      "cloudflared runs next to your app and dials out to Cloudflare (four connections, port 7844), so the origin needs zero inbound ports. Cloudflare Access then sits in front of the hostname: every request must pass an identity provider login and a policy, or present a service token, before it ever reaches the tunnel, and the origin double-checks the signed Cf-Access-Jwt-Assertion header. It replaces a VPN or bastion for web apps, SSH and private ranges, but only if the app is not also reachable some other way.",
      "ה-cloudflared רץ ליד האפליקציה ומחייג החוצה ל-Cloudflare (ארבעה חיבורים, פורט 7844), כך שה-origin צריך אפס פורטים נכנסים. אחר כך Cloudflare Access יושב לפני ה-hostname: כל בקשה חייבת לעבור התחברות מול identity provider ו-policy, או להציג service token, לפני שהיא בכלל מגיעה ל-tunnel, וה-origin בודק שוב את ה-header החתום Cf-Access-Jwt-Assertion. זה מחליף VPN או bastion לאפליקציות web, ל-SSH ולטווחים פרטיים, אבל רק אם אי אפשר להגיע לאפליקציה גם בדרך אחרת."
    ),
    intro: T(
      `<p>The team has a Grafana that everyone needs, including people who work from home. It started with port 3000 open to a list of home IPs. Then someone's IP changed, someone travelled, and the list grew. Now the choice on the table is a VPN, which gives every contractor a path into the whole network just to look at one dashboard.</p>
<p>There's a third way. The server opens no port at all: it calls out to Cloudflare, and Cloudflare checks who the visitor is before passing anything back. In this lesson we'll publish that Grafana through a Cloudflare Tunnel, put a login in front of it with Access, and keep it running when a machine dies. You'll also know how to prove that there's no other way in, and when a VPN is still the right tool.</p>`,
      `<p>לצוות יש Grafana שכולם צריכים, כולל מי שעובד מהבית. זה התחיל בפורט 3000 פתוח לרשימה של כתובות IP ביתיות. אחר כך למישהו השתנה ה-IP, מישהו נסע לחו"ל, והרשימה גדלה. עכשיו מדברים על VPN, שנותן לכל קבלן מסלול לכל הרשת רק כדי להסתכל על dashboard אחד.</p>
<p>יש דרך שלישית. השרת לא פותח שום פורט: הוא מתקשר החוצה ל-Cloudflare, ו-Cloudflare בודק מי המבקר לפני שהוא מעביר משהו פנימה. בשיעור הזה נפרסם את ה-Grafana הזה דרך Cloudflare Tunnel, נשים לפניו login עם Access, ונדאג שימשיך לעבוד כשמכונה נופלת. תדע גם איך להוכיח שאין דרך אחרת להיכנס, ומתי VPN הוא עדיין הכלי הנכון.</p>`
    ),
    analogy: T(
      "A VPN gives a visitor a key to the building. A Tunnel plus Access is a building with no street door at all: the staff inside keep a private line open to a guarded reception desk across town. Visitors go to that desk, show ID, and the guard checks a list for the one room they asked about. Only then is the call put through, with a stamped pass the room checks again. If someone later knocks a hole in the building's wall (a public port), the whole reception desk was for nothing.",
      "VPN נותן למבקר מפתח לבניין. Tunnel עם Access הוא בניין בלי דלת לרחוב בכלל: הצוות בפנים מחזיק קו פרטי פתוח לדלפק קבלה שמור בצד השני של העיר. המבקרים הולכים לדלפק, מציגים תעודה, והשומר בודק ברשימה את החדר האחד שהם ביקשו. רק אז השיחה עוברת, עם אישור חתום שהחדר בודק שוב. ואם מישהו פותח אחר כך חור בקיר הבניין (פורט ציבורי), כל דלפק הקבלה היה לשווא."
    ),
    sections: [
      {
        h: T("No open port: the server calls out", "בלי פורט פתוח: השרת מתקשר החוצה"),
        body: T(
          `<p>Normally a server listens and visitors connect to it, so a port has to be open. A tunnel turns this around. You run a small process called <code>cloudflared</code> next to the application. It opens connections <em>outward</em> to Cloudflare and keeps them open, and requests come back through them.</p>
<p>Two words will repeat. The <strong>tunnel</strong> is a persistent object in your account, with a UUID. A <strong>connector</strong> is a running <code>cloudflared</code> process that belongs to it. Each connector opens <strong>four outbound connections</strong> to at least <strong>two distinct Cloudflare data centers</strong>, over QUIC (UDP) or HTTP/2 (TCP), on port <strong>7844</strong>.</p>
<p>That makes the firewall simple. Going out, it needs <code>region1.v2.argotunnel.com</code> and <code>region2.v2.argotunnel.com</code> on 7844, TCP and UDP. (Port 443 out is optional, for update checks and some features.) Coming in, it needs <strong>nothing</strong>: no security-group rule, no port forward, no public IP. The server can sit in a private subnet behind NAT.</p>
<p>How does a visitor find it? A proxied DNS record (<code>CNAME app → &lt;UUID&gt;.cfargotunnel.com</code>) brings them to Cloudflare's edge, and the edge hands the request to the nearest connector.</p>
<p>Before you create one, decide where its settings will live. There are two ways:</p>
<table><tr><th></th><th>Remotely managed</th><th>Locally managed</th></tr>
<tr><td>Config lives</td><td>Dashboard / API / Terraform</td><td><code>config.yml</code> on the host</td></tr>
<tr><td>Connector gets</td><td>A single token: <code>cloudflared tunnel run --token ...</code></td><td><code>cert.pem</code> + <code>&lt;UUID&gt;.json</code> credentials</td></tr>
<tr><td>Good for</td><td>Most setups, Kubernetes, fleets</td><td>GitOps of the ingress rules on the box, labs</td></tr></table>
<p>For most setups the remote way is simpler, since the machine holds only a token. We'll use the local way here, because you can see every setting in one file.</p>
<blockquote>💡 Real world: Tunnel is the strongest form of origin cloaking from <a href="#/lesson/net-ddos-edge">DDoS and the edge</a>. There is no IP to find in DNS history and no port to scan, because the origin never listens on the internet.</blockquote>`,
          `<p>בדרך כלל שרת מאזין והמבקרים מתחברים אליו, ולכן פורט חייב להיות פתוח. Tunnel הופך את זה. מריצים ליד האפליקציה תהליך קטן בשם <code>cloudflared</code>. הוא פותח חיבורים <em>החוצה</em> ל-Cloudflare ומשאיר אותם פתוחים, והבקשות חוזרות דרכם.</p>
<p>שתי מילים יחזרו כאן. <strong>Tunnel</strong> הוא אובייקט קבוע בחשבון שלך, עם UUID. <strong>Connector</strong> הוא תהליך <code>cloudflared</code> רץ ששייך אליו. כל connector פותח <strong>ארבעה חיבורים יוצאים</strong> לפחות ל-<strong>שני data centers שונים</strong> של Cloudflare, ב-QUIC (UDP) או ב-HTTP/2 (TCP), על פורט <strong>7844</strong>.</p>
<p>לכן ה-firewall פשוט. החוצה, הוא צריך את <code>region1.v2.argotunnel.com</code> ואת <code>region2.v2.argotunnel.com</code> על 7844, ב-TCP וב-UDP. (פורט 443 יוצא הוא אופציונלי, לבדיקת עדכונים ולעוד כמה פיצ'רים.) פנימה, הוא לא צריך <strong>כלום</strong>: בלי חוק ב-security group, בלי port forward, בלי IP ציבורי. השרת יכול לשבת ב-subnet פרטי מאחורי NAT.</p>
<p>איך מבקר מוצא אותו? רשומת DNS שעוברת דרך ה-proxy (<code>CNAME app → &lt;UUID&gt;.cfargotunnel.com</code>) מביאה אותו ל-edge של Cloudflare, וה-edge מעביר את הבקשה ל-connector הקרוב.</p>
<p>לפני שיוצרים אחד, מחליטים איפה ההגדרות שלו יישבו. יש שתי דרכים:</p>
<table><tr><th></th><th>Remotely managed</th><th>Locally managed</th></tr>
<tr><td>איפה ההגדרות</td><td>בדשבורד, ב-API או ב-Terraform</td><td><code>config.yml</code> על המכונה</td></tr>
<tr><td>מה ה-connector מקבל</td><td>טוקן אחד: <code>cloudflared tunnel run --token ...</code></td><td><code>cert.pem</code> וקובץ credentials בשם <code>&lt;UUID&gt;.json</code></td></tr>
<tr><td>מתאים ל</td><td>רוב ההתקנות, Kubernetes, ציים של מכונות</td><td>GitOps של חוקי ה-ingress על המכונה, מעבדות</td></tr></table>
<p>ברוב ההתקנות הדרך המרוחקת פשוטה יותר, כי המכונה מחזיקה רק טוקן. כאן נשתמש בדרך המקומית, כי בה רואים כל הגדרה בקובץ אחד.</p>
<blockquote>💡 מהשטח: Tunnel הוא הצורה החזקה ביותר של origin cloaking מהשיעור על <a href="#/lesson/net-ddos-edge">DDoS וה-edge</a>. אין IP למצוא בהיסטוריית DNS ואין פורט לסרוק, כי ה-origin אף פעם לא מאזין לאינטרנט.</blockquote>`
        )
      },
      {
        h: T("Publishing Grafana: create, route, ingress rules", "לפרסם את Grafana: ליצור, לנתב, ולכתוב חוקי ingress"),
        body: T(
          `<p>We need a tunnel, DNS names that lead to it, and a process that runs it. The commands do it in that order. Notice that the first two write files to disk, which we'll talk about at the end of the section:</p>
<pre>cloudflared tunnel login                      # browser login, writes ~/.cloudflared/cert.pem
cloudflared tunnel create internal-tools      # writes ~/.cloudflared/&lt;UUID&gt;.json
cloudflared tunnel route dns internal-tools grafana.example.com
cloudflared tunnel route dns internal-tools ssh.example.com
cloudflared tunnel run internal-tools         # foreground, for testing
sudo cloudflared service install              # systemd unit using /etc/cloudflared/config.yml</pre>
<p>The tunnel now receives requests for <code>grafana.example.com</code>, but it doesn't know what to do with them. The <strong>ingress rules</strong> in <code>config.yml</code> map each hostname to a local service. They are checked from top to bottom, so look at the last one too:</p>
<pre># /etc/cloudflared/config.yml
tunnel: 6ff42ae2-765d-4adf-8112-31c55c1551ef
credentials-file: /etc/cloudflared/6ff42ae2-765d-4adf-8112-31c55c1551ef.json

ingress:
  - hostname: grafana.example.com
    service: http://localhost:3000
  - hostname: ssh.example.com
    service: ssh://localhost:22
  - hostname: wiki.example.com
    path: ^/api/
    service: http://10.0.4.20:8080
    originRequest:
      connectTimeout: 10s
  - service: http_status:404          # catch-all, required</pre>
<p>Grafana still listens on <code>localhost:3000</code> and doesn't know that anything changed. The last rule has no hostname, so it catches whatever the others didn't, and answers 404. The file <strong>must end with such a catch-all</strong>, or <code>cloudflared</code> won't accept it.</p>
<p>Check the file before you restart: <code>cloudflared tunnel ingress validate</code> looks for mistakes, and <code>cloudflared tunnel ingress rule https://grafana.example.com</code> tells you which rule matches an address. Once it runs, <code>cloudflared tunnel info internal-tools</code> lists the connectors and the data centers they are connected to.</p>
<blockquote>⚠️ Production tip: the credentials JSON and a remote-managed token are full keys to the tunnel: anyone with them can run a connector and receive your traffic. Store them as secrets, never in the repo, and rotate them when someone who had them leaves (for a locally managed tunnel: delete and recreate it).</blockquote>
<p>Everyone can reach Grafana now. If this one machine restarts, though, nobody can.</p>`,
          `<p>אנחנו צריכים tunnel, שמות DNS שמובילים אליו, ותהליך שמריץ אותו. הפקודות עושות את זה לפי הסדר. שים לב ששתי הראשונות כותבות קבצים לדיסק, ונדבר עליהם בסוף החלק:</p>
<pre>cloudflared tunnel login                      # browser login, writes ~/.cloudflared/cert.pem
cloudflared tunnel create internal-tools      # writes ~/.cloudflared/&lt;UUID&gt;.json
cloudflared tunnel route dns internal-tools grafana.example.com
cloudflared tunnel route dns internal-tools ssh.example.com
cloudflared tunnel run internal-tools         # foreground, for testing
sudo cloudflared service install              # systemd unit using /etc/cloudflared/config.yml</pre>
<p>ה-tunnel מקבל עכשיו בקשות ל-<code>grafana.example.com</code>, אבל לא יודע מה לעשות איתן. <strong>חוקי ה-ingress</strong> ב-<code>config.yml</code> ממפים כל hostname לשירות מקומי. הם נבדקים מלמעלה למטה, אז הסתכל גם על האחרון:</p>
<pre># /etc/cloudflared/config.yml
tunnel: 6ff42ae2-765d-4adf-8112-31c55c1551ef
credentials-file: /etc/cloudflared/6ff42ae2-765d-4adf-8112-31c55c1551ef.json

ingress:
  - hostname: grafana.example.com
    service: http://localhost:3000
  - hostname: ssh.example.com
    service: ssh://localhost:22
  - hostname: wiki.example.com
    path: ^/api/
    service: http://10.0.4.20:8080
    originRequest:
      connectTimeout: 10s
  - service: http_status:404          # catch-all, required</pre>
<p>Grafana עדיין מאזין ב-<code>localhost:3000</code> ולא יודע שמשהו השתנה. לחוק האחרון אין hostname, ולכן הוא תופס את כל מה שהאחרים לא תפסו ועונה 404. הקובץ <strong>חייב להסתיים ב-catch-all</strong> כזה, אחרת <code>cloudflared</code> לא יקבל אותו.</p>
<p>בדוק את הקובץ לפני restart: הפקודה <code>cloudflared tunnel ingress validate</code> מחפשת טעויות, והפקודה <code>cloudflared tunnel ingress rule https://grafana.example.com</code> מראה איזה חוק תופס כתובת מסוימת. כשהוא כבר רץ, <code>cloudflared tunnel info internal-tools</code> מציגה את ה-connectors ואת ה-data centers שהם מחוברים אליהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: קובץ ה-credentials וטוקן של tunnel מנוהל מרחוק הם מפתח מלא ל-tunnel: מי שמחזיק בהם יכול להריץ connector ולקבל את התעבורה שלך. שמור אותם כ-secrets, אף פעם לא ב-repo, והחלף אותם כשמישהו שהחזיק בהם עוזב (ב-tunnel מנוהל מקומית: למחוק אותו וליצור מחדש).</blockquote>
<p>עכשיו כולם יכולים להגיע ל-Grafana. אבל אם המכונה האחת הזאת עושה restart, אף אחד לא יכול.</p>`
        )
      },
      {
        h: T("When the connector dies: replicas and Kubernetes", "כשה-connector נופל: replicas ו-Kubernetes"),
        body: T(
          `<p>One connector is a single point of failure for every tool behind it. The solution is to run the same tunnel from two or more places, for example two VMs or two Pods. Each copy is called a replica, and it adds four more connections.</p>
<p>Replicas give you <strong>failover, not load balancing</strong>. Cloudflare sends each request to the geographically closest replica, and tries others if that connection fails. If you want to divide traffic between origins on purpose, use a Cloudflare Load Balancer.</p>
<p>In Kubernetes this is an ordinary Deployment. Three details are worth finding: <code>replicas</code>, where the token comes from, and what the <code>livenessProbe</code> asks:</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: cloudflared
spec:
  replicas: 2
  selector: { matchLabels: { pod: cloudflared } }
  template:
    metadata: { labels: { pod: cloudflared } }
    spec:
      containers:
        - name: cloudflared
          image: cloudflare/cloudflared:2026.12.2     # pin a version, don't run :latest in prod
          command: ["cloudflared", "tunnel", "--no-autoupdate", "--loglevel", "info",
                    "--metrics", "0.0.0.0:2000", "run"]
          env:
            - name: TUNNEL_TOKEN
              valueFrom: { secretKeyRef: { name: tunnel-token, key: token } }
          livenessProbe:
            httpGet: { path: /ready, port: 2000 }      # 200 only while connected to Cloudflare
            initialDelaySeconds: 10
            periodSeconds: 10
            failureThreshold: 1</pre>
<p>The token comes from a Secret, so this tunnel is remotely managed. <code>/ready</code> returns 200 only while the process is connected to Cloudflare, so Kubernetes restarts a Pod that lost its connections. The version is pinned; the tag is an example, so check the current release.</p>
<p>Inside the cluster, the ingress rules point at Service DNS names, such as <code>http://grafana.monitoring.svc.cluster.local:3000</code>. That means <code>cloudflared</code> can reach things in your network, so give it a NetworkPolicy that allows exactly those Services and nothing else. For monitoring, scrape <code>:2000/metrics</code>, which has connection counts and request errors.</p>
<blockquote>💡 Real world: spread the replicas across nodes and zones (topology spread or anti-affinity) and add a PodDisruptionBudget. Two replicas on the same node during a node drain is the same as one.</blockquote>
<p>Our Grafana is now stable, and open to the entire internet. We haven't asked anyone for a name yet.</p>`,
          `<p>Connector אחד הוא single point of failure לכל הכלים שמאחוריו. הפתרון הוא להריץ את אותו tunnel משני מקומות או יותר, למשל שני VMs או שני Pods. כל עותק נקרא replica, והוא מוסיף עוד ארבעה חיבורים.</p>
<p>Replicas נותנים <strong>failover, לא load balancing</strong>. Cloudflare שולח כל בקשה ל-replica הקרוב גיאוגרפית, ומנסה אחרים אם החיבור הזה נכשל. אם אתה רוצה לחלק תעבורה בין origins בכוונה, השתמש ב-Load Balancer של Cloudflare.</p>
<p>ב-Kubernetes זה Deployment רגיל. שלושה פרטים שכדאי למצוא: <code>replicas</code>, מאיפה מגיע הטוקן, ומה ה-<code>livenessProbe</code> שואל:</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: cloudflared
spec:
  replicas: 2
  selector: { matchLabels: { pod: cloudflared } }
  template:
    metadata: { labels: { pod: cloudflared } }
    spec:
      containers:
        - name: cloudflared
          image: cloudflare/cloudflared:2026.12.2     # pin a version, don't run :latest in prod
          command: ["cloudflared", "tunnel", "--no-autoupdate", "--loglevel", "info",
                    "--metrics", "0.0.0.0:2000", "run"]
          env:
            - name: TUNNEL_TOKEN
              valueFrom: { secretKeyRef: { name: tunnel-token, key: token } }
          livenessProbe:
            httpGet: { path: /ready, port: 2000 }      # 200 only while connected to Cloudflare
            initialDelaySeconds: 10
            periodSeconds: 10
            failureThreshold: 1</pre>
<p>הטוקן מגיע מ-Secret, כלומר זה tunnel שמנוהל מרחוק. הנתיב <code>/ready</code> מחזיר 200 רק כל עוד התהליך מחובר ל-Cloudflare, ולכן Kubernetes עושה restart ל-Pod שאיבד את החיבורים שלו. הגרסה קבועה. ה-tag הוא דוגמה, אז בדוק את הגרסה העדכנית.</p>
<p>בתוך ה-cluster, חוקי ה-ingress מצביעים על שמות DNS של Services, למשל <code>http://grafana.monitoring.svc.cluster.local:3000</code>. כלומר <code>cloudflared</code> יכול להגיע לדברים ברשת שלך, אז תן לו NetworkPolicy שמרשה בדיוק את ה-Services האלה ולא שום דבר אחר. בשביל ניטור אוספים את <code>:2000/metrics</code>, עם מספר החיבורים ושגיאות הבקשות.</p>
<blockquote>💡 מהשטח: פזר את ה-replicas על פני nodes ו-zones (topology spread או anti-affinity) והוסף PodDisruptionBudget. שני replicas על אותו node בזמן drain זה כמו אחד.</blockquote>
<p>ה-Grafana שלנו יציב עכשיו, ופתוח לכל האינטרנט. עוד לא שאלנו אף אחד איך קוראים לו.</p>`
        )
      },
      {
        h: T("Who are you? Access asks before the tunnel", "מי אתה? Access שואל לפני ה-tunnel"),
        body: T(
          `<p>A tunnel is only transport. The check is done by <strong>Cloudflare Access</strong>, part of Cloudflare One (Zero Trust). You define an <strong>Access application</strong> on the hostname, and from then on a request without a valid session is sent to a login page and never reaches the tunnel.</p>
<p>Access doesn't keep passwords of its own. It sends the user to your <strong>identity provider</strong>: Microsoft Entra ID, Okta, Google Workspace, GitHub, or any SAML or OIDC IdP. A contractor who isn't in your directory can get a one-time PIN by email.</p>
<p>What happens after the login is decided by <strong>policies</strong>. Each one has an action: <strong>Allow</strong>, <strong>Block</strong>, <strong>Bypass</strong> (no check, for public paths like a health endpoint) or <strong>Service Auth</strong> (machines only). It also has rules of three kinds: Include (OR), Require (AND) and Exclude (NOT). Here is the application for our Grafana; read the first policy as a sentence:</p>
<pre>Application: grafana.example.com          (self-hosted)
  Policy "sre"      Allow
    Include: IdP group  "sre"   (Entra ID)
    Require: Authentication method = mfa
    Require: Device posture = "managed-laptop"
  Policy "ci"       Service Auth
    Include: Service token "github-actions-dashboards"</pre>
<p>"Someone in the sre group, who logged in with MFA, from a managed laptop." Rules can also look at emails, countries, IP ranges and other device posture checks, such as disk encryption. You also set a session duration per application: perhaps 24 h for a wiki, and 1 h for a production admin panel.</p>
<p>The second policy is for a CI job, which can't type a password. It uses a <strong>service token</strong>, a Client ID and Secret that live one year by default and are sent as two headers:</p>
<pre>curl -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \\
     -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \\
     https://grafana.example.com/api/health</pre>
<p>The action of that policy must be Service Auth. With Allow, Access answers the script with a redirect to the login page, and the script can't follow it.</p>
<p>SSH works the same way. The user runs <code>cloudflared access ssh</code> as a ProxyCommand, or opens SSH in the browser, and the server's sshd listens only on localhost behind the tunnel. As for the price, Cloudflare's free Zero Trust plan covers small teams (up to 50 users at the time of writing; check current pricing).</p>
<p>All of this protects the path through Cloudflare. What if a request arrives some other way?</p>`,
          `<p>Tunnel הוא רק תעבורה. את הבדיקה עושה <strong>Cloudflare Access</strong>, חלק מ-Cloudflare One (כלומר Zero Trust). מגדירים <strong>Access application</strong> על ה-hostname, ומאותו רגע בקשה בלי session תקף נשלחת לדף התחברות ולא מגיעה ל-tunnel בכלל.</p>
<p>Access לא שומר סיסמאות משלו. הוא שולח את המשתמש ל-<strong>identity provider</strong> שלך: Microsoft Entra ID, Okta, Google Workspace, GitHub, או כל IdP של SAML או OIDC. קבלן שלא נמצא ב-directory שלך יכול לקבל one-time PIN במייל.</p>
<p>מה קורה אחרי ההתחברות נקבע ב-<strong>policies</strong>. לכל אחת יש פעולה: <strong>Allow</strong>, <strong>Block</strong>, <strong>Bypass</strong> (בלי בדיקה, לנתיבים ציבוריים כמו health endpoint) או <strong>Service Auth</strong> (רק מכונות). יש לה גם חוקים משלושה סוגים: Include (או), Require (וגם) ו-Exclude (לא). הנה האפליקציה ל-Grafana שלנו. קרא את ה-policy הראשון כמו משפט:</p>
<pre>Application: grafana.example.com          (self-hosted)
  Policy "sre"      Allow
    Include: IdP group  "sre"   (Entra ID)
    Require: Authentication method = mfa
    Require: Device posture = "managed-laptop"
  Policy "ci"       Service Auth
    Include: Service token "github-actions-dashboards"</pre>
<p>"מישהו מקבוצת sre, שהתחבר עם MFA, ממחשב מנוהל." החוקים יכולים להסתכל גם על כתובות מייל, על מדינה, על טווחי IP ועל בדיקות נוספות של המכשיר (device posture), למשל דיסק מוצפן. קובעים גם משך session לכל אפליקציה: אולי 24 שעות לוויקי, ושעה אחת לפאנל ניהול של פרודקשן.</p>
<p>ה-policy השני מיועד ל-job ב-CI, שלא יכול להקליד סיסמה. הוא משתמש ב-<strong>service token</strong>, כלומר Client ID ו-Secret שתקפים שנה כברירת מחדל ונשלחים בשני headers:</p>
<pre>curl -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \\
     -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \\
     https://grafana.example.com/api/health</pre>
<p>הפעולה של ה-policy הזה חייבת להיות Service Auth. עם Allow, השירות עונה ל-script עם redirect לדף התחברות, וה-script לא יכול לעבור אותו.</p>
<p>SSH עובד באותה דרך. המשתמש מריץ את <code>cloudflared access ssh</code> בתור ProxyCommand, או פותח SSH בדפדפן, וה-sshd בשרת מאזין רק ל-localhost מאחורי ה-tunnel. ולגבי המחיר, התוכנית החינמית של Zero Trust מכסה צוותים קטנים (עד 50 משתמשים בזמן הכתיבה, בדוק את המחירון העדכני).</p>
<p>כל זה מגן על המסלול שעובר דרך Cloudflare. ומה אם בקשה מגיעה בדרך אחרת?</p>`
        )
      },
      {
        h: T("The origin checks too, and private networks without a hostname", "גם ה-origin בודק, ורשתות פרטיות בלי hostname"),
        body: T(
          `<p>Suppose someone leaves a port open, routes a hostname to the wrong place, or runs <code>kubectl port-forward</code>. The request reaches the application without passing Access. To be able to refuse it, the application needs proof that Access was there.</p>
<p>That proof comes with every allowed request: a signed JWT in the <code>Cf-Access-Jwt-Assertion</code> header. (It's also in the <code>CF_Authorization</code> cookie, but the cookie isn't guaranteed, so use the header.) Validating it takes a few lines. Look at the arguments of the last call:</p>
<pre># Python + PyJWT: verify the Access token on every request
import jwt
TEAM = "https://myteam.cloudflareaccess.com"
AUD  = "4714c1358e65fe4b408ad6d432a5f878f08194bdb4752441fd56faefa9b2b6f2"   # Application Audience tag
jwks = jwt.PyJWKClient(f"{TEAM}/cdn-cgi/access/certs")

def verify(token: str) -&gt; dict:
    key = jwks.get_signing_key_from_jwt(token).key      # picks the key by kid; keys rotate
    return jwt.decode(token, key, algorithms=["RS256"],
                      audience=AUD, issuer=TEAM)        # checks aud, iss, exp, nbf</pre>
<p>The signature alone isn't enough. <code>iss</code> must equal your team domain. <code>aud</code> must contain this application's AUD tag, so that a token for another app fails. <code>exp</code> and <code>nbf</code> make sure it's valid now. In return you get the user's email from the claims, for audit logs, without writing any login code.</p>
<p>Some things don't have an HTTP hostname at all: an RDP box, a database on <code>10.20.5.7:5432</code>, a whole VPC. For those you route a CIDR into the tunnel, and users reach it through the Cloudflare One Client (formerly <strong>WARP</strong>), installed on their laptop and enrolled in your organization:</p>
<pre>cloudflared tunnel route ip add 10.20.0.0/16 internal-tools
cloudflared tunnel route ip show</pre>
<p>Two settings usually need attention. By default, WARP's Split Tunnels exclude the private RFC 1918 ranges, so the traffic never enters it: remove <code>10.0.0.0/8</code> (or the specific range) from the exclude list. Then write Gateway network policies, so that "connected to WARP" doesn't mean "reaches all of 10.20.0.0/16". Without them you rebuilt a VPN.</p>
<blockquote>⚠️ Production tip: the single biggest Access mistake is an origin that is <em>also</em> reachable directly: a public IP with port 3000 open, a LoadBalancer Service, an old DNS record. Access only protects the path through Cloudflare. Close every other path, and keep JWT validation as the last line.</blockquote>
<p>So is this better than a VPN? Let's compare them honestly.</p>`,
          `<p>נניח שמישהו משאיר פורט פתוח, מנתב hostname למקום הלא נכון, או מריץ <code>kubectl port-forward</code>. הבקשה מגיעה לאפליקציה בלי לעבור ב-Access. כדי שהאפליקציה תוכל לדחות אותה, היא צריכה הוכחה ש-Access היה שם.</p>
<p>ההוכחה מגיעה עם כל בקשה מאושרת: JWT חתום ב-header בשם <code>Cf-Access-Jwt-Assertion</code>. (הוא נמצא גם ב-cookie בשם <code>CF_Authorization</code>, אבל ה-cookie לא תמיד מגיע, אז השתמש ב-header.) האימות הוא כמה שורות. הסתכל על הארגומנטים של הקריאה האחרונה:</p>
<pre># Python + PyJWT: verify the Access token on every request
import jwt
TEAM = "https://myteam.cloudflareaccess.com"
AUD  = "4714c1358e65fe4b408ad6d432a5f878f08194bdb4752441fd56faefa9b2b6f2"   # Application Audience tag
jwks = jwt.PyJWKClient(f"{TEAM}/cdn-cgi/access/certs")

def verify(token: str) -&gt; dict:
    key = jwks.get_signing_key_from_jwt(token).key      # picks the key by kid; keys rotate
    return jwt.decode(token, key, algorithms=["RS256"],
                      audience=AUD, issuer=TEAM)        # checks aud, iss, exp, nbf</pre>
<p>החתימה לבדה לא מספיקה. <code>iss</code> חייב להיות שווה ל-team domain שלך. <code>aud</code> חייב להכיל את ה-AUD tag של האפליקציה הזו, כדי שטוקן של אפליקציה אחרת ייכשל. <code>exp</code> ו-<code>nbf</code> מוודאים שהוא תקף עכשיו. בתמורה אתה מקבל מה-claims את המייל של המשתמש ל-audit logs, בלי לכתוב שום קוד של התחברות.</p>
<p>יש דברים שאין להם hostname של HTTP בכלל: VPC שלם, מכונת RDP, או מסד נתונים בכתובת <code>10.20.5.7:5432</code>. בשבילם מנתבים CIDR לתוך ה-tunnel, והמשתמשים מגיעים אליו דרך Cloudflare One Client (לשעבר <strong>WARP</strong>), שמותקן על הלפטופ ורשום בארגון שלך:</p>
<pre>cloudflared tunnel route ip add 10.20.0.0/16 internal-tools
cloudflared tunnel route ip show</pre>
<p>שתי הגדרות דורשות בדרך כלל תשומת לב. כברירת מחדל, ה-Split Tunnels של WARP מחריגים את הטווחים הפרטיים של RFC 1918, ולכן התעבורה בכלל לא נכנסת אליו: הוצא את <code>10.0.0.0/8</code> (או את הטווח הספציפי) מרשימת ה-exclude. אחר כך כתוב Gateway network policies, כדי שמי שמחובר ל-WARP לא יקבל אוטומטית גישה לכל 10.20.0.0/16. בלעדיהן בנית מחדש VPN.</p>
<blockquote>⚠️ טיפ לפרודקשן: הטעות הכי גדולה עם Access היא origin שאפשר להגיע אליו <em>גם</em> ישירות: IP ציבורי עם פורט 3000 פתוח, Service מסוג LoadBalancer, רשומת DNS ישנה. Access מגן רק על המסלול שעובר דרך Cloudflare. סגור כל מסלול אחר, והשאר את אימות ה-JWT כקו ההגנה האחרון.</blockquote>
<p>אז זה עדיף על VPN? בוא נשווה ביניהם ביושר.</p>`
        )
      },
      {
        h: T("Compared with a VPN, and when not to use it", "בהשוואה ל-VPN, ומתי לא להשתמש בזה"),
        body: T(
          `<p>Here are the four ways our team could have given access to Grafana. The row that matters most is "Blast radius after login": if one account is stolen, how far does the thief get?</p>
<table><tr><th></th><th>Open port + IP allow list</th><th>Bastion host</th><th>VPN</th><th>Tunnel + Access</th></tr>
<tr><td>Inbound ports</td><td>App port, to listed IPs</td><td>22 on the bastion</td><td>VPN port (e.g. 51820/udp, 443)</td><td>None</td></tr>
<tr><td>Who decides</td><td>Source IP</td><td>SSH keys on the bastion</td><td>VPN credentials, then routing</td><td>IdP identity + MFA + device, per app</td></tr>
<tr><td>Blast radius after login</td><td>The app</td><td>Everything the bastion can reach</td><td>Everything routed (often the whole VPC)</td><td>The one app or the allowed CIDRs/ports</td></tr>
<tr><td>Audit</td><td>Firewall logs (IPs)</td><td>sshd logs, if kept</td><td>Connection logs</td><td>Per-request logs with the user's email</td></tr>
<tr><td>Breaks when</td><td>Home IPs change, CGNAT, travel</td><td>Keys leak, bastion unpatched</td><td>Client issues, split-DNS</td><td>Cloudflare or the IdP is down</td></tr></table>
<p>With a VPN or a bastion, a login opens a network. With Access it opens one application, and every request is logged with the user's email. The last row is the price: you now depend on Cloudflare and on the IdP.</p>
<p>That price, and a few technical limits, make some cases a bad fit:</p>
<ul><li><strong>High-volume service-to-service traffic</strong> inside one cloud. Going out to an edge and back adds latency and a dependency, so use private networking, PrivateLink or a mesh (<a href="#/lesson/iso-6-l7-and-identity">identity between services</a>).</li>
<li><strong>Protocols the edge doesn't carry well</strong>: large non-HTTP UDP flows, multicast, very long-lived high-throughput streams. Test before you commit.</li>
<li><strong>Data residency or vendor rules</strong> that forbid TLS termination by a third party, because Cloudflare decrypts HTTP traffic at its edge.</li>
<li><strong>Your break-glass path.</strong> If Cloudflare or your IdP is the thing that's down, you still need a way in (an SSM session, a console, a tightly scoped emergency path), documented and tested.</li></ul>
<blockquote>💡 Real world: a common migration is "VPN for everyone" → Access apps for the 20 web tools people actually use (wikis, Grafana, Argo CD, admin panels) → WARP private routes only for the few engineers who need raw network access. Most people never need a network-level path again.</blockquote>
<p>Back to the Grafana from the opening. The list of home IPs is gone, port 3000 is closed, and a contractor gets one dashboard and not the network. Remember the three parts, because each one alone is incomplete: the tunnel removes the open port, Access asks who you are, and the origin checks the signed proof. Then scan the server from outside, to be sure there's no fourth way in.</p>
<p>If the site is meant for the public and not for the team, you want <a href="#/lesson/cloudflare-front-door">Cloudflare as a front door</a>. To give engineers access to the cloud itself, continue with <a href="#/lesson/cloud-engineer-access">engineer access to cloud environments</a>.</p>`,
          `<p>הנה ארבע הדרכים שבהן הצוות שלנו היה יכול לתת גישה ל-Grafana. השורה החשובה ביותר היא "רדיוס הנזק אחרי התחברות": אם גונבים חשבון אחד, כמה רחוק הגנב מגיע?</p>
<table><tr><th></th><th>פורט פתוח ו-IP allow list</th><th>Bastion host</th><th>VPN</th><th>Tunnel עם Access</th></tr>
<tr><td>פורטים נכנסים</td><td>הפורט של האפליקציה, לכתובות ברשימה</td><td>22 על ה-bastion</td><td>פורט ה-VPN (למשל 51820/udp או 443)</td><td>אין</td></tr>
<tr><td>מי מחליט</td><td>כתובת המקור</td><td>מפתחות SSH על ה-bastion</td><td>פרטי התחברות ל-VPN, ואז routing</td><td>זהות ב-IdP, MFA ומכשיר, לכל אפליקציה</td></tr>
<tr><td>רדיוס הנזק אחרי התחברות</td><td>האפליקציה</td><td>כל מה שה-bastion מגיע אליו</td><td>כל מה שמנותב (הרבה פעמים כל ה-VPC)</td><td>האפליקציה האחת, או ה-CIDRs והפורטים המותרים</td></tr>
<tr><td>Audit</td><td>לוגים של ה-firewall (כתובות IP)</td><td>לוגים של sshd, אם שומרים אותם</td><td>לוגים של חיבורים</td><td>לוג לכל בקשה עם המייל של המשתמש</td></tr>
<tr><td>נשבר כש</td><td>כתובות בבית משתנות, CGNAT, נסיעות</td><td>מפתחות דולפים, bastion לא מעודכן</td><td>בעיות ב-client, ו-split DNS</td><td>Cloudflare או ה-IdP למטה</td></tr></table>
<p>עם VPN או bastion, התחברות פותחת רשת. עם Access היא פותחת אפליקציה אחת, וכל בקשה נרשמת עם המייל של המשתמש. השורה האחרונה היא המחיר: עכשיו אתה תלוי ב-Cloudflare וב-IdP.</p>
<p>בגלל המחיר הזה, ובגלל כמה מגבלות טכניות, יש מקרים שבהם זה לא מתאים:</p>
<ul><li><strong>תעבורה כבדה בין שירותים</strong> בתוך אותו ענן. לצאת ל-edge ולחזור מוסיף latency ותלות, אז משתמשים ברשת פרטית, ב-PrivateLink או ב-mesh (השיעור על <a href="#/lesson/iso-6-l7-and-identity">זהות בין שירותים</a>).</li>
<li><strong>פרוטוקולים שה-edge לא מעביר טוב</strong>: זרמי UDP גדולים שאינם HTTP, תעבורת multicast, וגם streams ארוכים מאוד עם throughput גבוה. בדוק לפני שאתה מתחייב.</li>
<li><strong>דרישות של data residency או של ספק</strong> שאוסרות TLS termination אצל צד שלישי, כי Cloudflare מפענח את תעבורת ה-HTTP ב-edge שלו.</li>
<li><strong>המסלול ל-break-glass.</strong> אם Cloudflare או ה-IdP הם מה שנפל, עדיין צריך דרך להיכנס (session של SSM, קונסולה, מסלול חירום מצומצם), מתועדת ונבדקת.</li></ul>
<blockquote>💡 מהשטח: מיגרציה נפוצה היא מ-VPN לכולם ← אפליקציות Access ל-20 כלי ה-web שאנשים באמת משתמשים בהם (ויקי, Grafana, Argo CD, פאנלי ניהול) ← נתיבים פרטיים ב-WARP רק לכמה מהנדסים שצריכים גישה ברמת הרשת. רוב האנשים לא צריכים יותר אף פעם מסלול ברמת הרשת.</blockquote>
<p>נחזור ל-Grafana מהפתיחה. הרשימה של כתובות ה-IP מהבית נעלמה, פורט 3000 סגור, וקבלן מקבל dashboard אחד ולא את הרשת. זכור את שלושת החלקים, כי כל אחד לבדו לא שלם: ה-tunnel מבטל את הפורט הפתוח, Access שואל מי אתה, וה-origin בודק את ההוכחה החתומה. ואז סרוק את השרת מבחוץ, כדי לוודא שאין דרך רביעית להיכנס.</p>
<p>אם האתר מיועד לציבור ולא לצוות, אתה צריך את <a href="#/lesson/cloudflare-front-door">Cloudflare כדלת הכניסה</a>. כדי לתת למהנדסים גישה לענן עצמו, המשך לשיעור על <a href="#/lesson/cloud-engineer-access">גישת מהנדסים לסביבות ענן</a>.</p>`
        )
      }
    ],
    diagram: "user --HTTPS--> grafana.example.com (proxied CNAME -> <UUID>.cfargotunnel.com)\n   |\n   v\n[Cloudflare edge]\n   Access app: IdP login (Entra/Okta/Google) + MFA + device posture  --no--> login page / 403\n   machines: CF-Access-Client-Id + CF-Access-Client-Secret (Service Auth)\n   | yes: adds Cf-Access-Jwt-Assertion (signed, aud = app AUD tag)\n   v\n  4 connections per replica, >= 2 data centers   <==== outbound only, port 7844 (QUIC/HTTP2)\n                                                       |\n[private subnet / cluster]  cloudflared x2 replicas ---+   (no inbound ports, no public IP)\n   ingress: grafana.example.com -> http://localhost:3000\n            ssh.example.com     -> ssh://localhost:22\n            *                   -> http_status:404\n   app validates JWT (iss, aud, exp) via <team>.cloudflareaccess.com/cdn-cgi/access/certs\n\nWARP client --> route ip 10.20.0.0/16 --> same tunnel (Gateway policies decide which IP:port)",
    handsOn: [
      { cmd: "cloudflared tunnel list; cloudflared tunnel info internal-tools", what: T("List tunnels and see each connector, its version and the data centers its connections terminate in (codes like FRA, TLV). Fewer than four connections per connector means a firewall or network problem.", "להציג את ה-tunnels ולראות כל connector, את הגרסה שלו ואת ה-data centers שהחיבורים שלו מגיעים אליהם (קודים כמו FRA או TLV). פחות מארבעה חיבורים ל-connector אומר שיש בעיה ב-firewall או ברשת.") },
      { cmd: "cloudflared tunnel ingress validate && cloudflared tunnel ingress rule https://grafana.example.com", what: T("Validate config.yml (including the required catch-all) and print which ingress rule a given URL matches, before you restart the service.", "לאמת את config.yml (כולל ה-catch-all שחייב להיות) ולהדפיס איזה חוק ingress תופס URL מסוים, לפני שעושים restart ל-service.") },
      { cmd: "curl -sI https://grafana.example.com/ | grep -iE '^(HTTP|location|cf-ray)'", what: T("Without a session you should get a 302 to <team>.cloudflareaccess.com, never the app itself. If you get the app, the Access application doesn't cover this hostname.", "בלי session אתה צריך לקבל 302 ל-<team>.cloudflareaccess.com, ואף פעם לא את האפליקציה עצמה. אם קיבלת את האפליקציה, ה-Access application לא מכסה את ה-hostname הזה.") },
      { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' -H \"CF-Access-Client-Id: $ID\" -H \"CF-Access-Client-Secret: $SECRET\" https://grafana.example.com/api/health", what: T("Test a service token. 200 means the Service Auth policy works; a 302 to the login page means the policy action is Allow instead of Service Auth.", "לבדוק service token. 200 אומר שה-policy של Service Auth עובד; 302 לדף ההתחברות אומר שהפעולה ב-policy היא Allow במקום Service Auth.") },
      { cmd: "nmap -Pn -p 22,80,443,3000,8080 ORIGIN_PUBLIC_IP; ss -tlnp", what: T("Prove there is no back door: from outside, the origin's public IP (if it has one) shows no open ports; on the host, services listen on 127.0.0.1 or a private IP, not 0.0.0.0 on a public interface.", "להוכיח שאין דלת אחורית: מבחוץ, ה-IP הציבורי של ה-origin (אם יש לו) לא מראה פורטים פתוחים; על המכונה, השירותים מאזינים ל-127.0.0.1 או ל-IP פרטי, לא ל-0.0.0.0 על ממשק ציבורי.") }
    ],
    mnemonic: T(
      "Dial out, never listen in. Who, then which app, then verify the stamp. And close every other door.",
      "מחייגים החוצה, אף פעם לא מאזינים פנימה. מי, אחר כך לאיזו אפליקציה, ואז בודקים את החותמת. וסוגרים כל דלת אחרת."
    ),
    pitfalls: [
      T("Creating a tunnel and a public hostname but no Access application. The tunnel happily publishes the internal tool to the entire internet; cloudflared is a connector, not an authentication layer.",
        "ליצור tunnel ו-hostname ציבורי בלי Access application. ה-tunnel מפרסם בשמחה את הכלי הפנימי לכל האינטרנט; cloudflared הוא connector, לא שכבת אימות."),
      T("Leaving the app reachable directly (public IP, open security group, LoadBalancer Service, old DNS record) after adding Access. Attackers skip Cloudflare entirely; bind to localhost or a private IP and validate Cf-Access-Jwt-Assertion at the origin.",
        "להשאיר את האפליקציה נגישה ישירות (IP ציבורי, security group פתוח, Service מסוג LoadBalancer, רשומת DNS ישנה) אחרי שהוספת Access. תוקפים פשוט עוקפים את Cloudflare; האזן ל-localhost או ל-IP פרטי, ואמת את Cf-Access-Jwt-Assertion ב-origin."),
      T("Running a single cloudflared connector and calling it production. A node reboot or an expired token takes every internal tool down; run at least two replicas on different nodes or hosts.",
        "להריץ connector יחיד של cloudflared ולקרוא לזה פרודקשן. reboot של node או טוקן שפג מורידים את כל הכלים הפנימיים; הרץ לפחות שני replicas על nodes או מכונות שונים."),
      T("Routing a whole /16 through WARP without Gateway network policies. Everyone enrolled now reaches every IP and port in it: you rebuilt the flat VPN you were trying to remove.",
        "לנתב /16 שלם דרך WARP בלי Gateway network policies. כל מי שרשום מגיע עכשיו לכל IP ופורט בטווח: בנית מחדש את ה-VPN השטוח שניסית להיפטר ממנו.")
    ],
    interview: [
      { q: T("How does Cloudflare Tunnel let you publish a service with no inbound ports, and what still has to be true for it to be secure?",
             "איך Cloudflare Tunnel מאפשר לפרסם שירות בלי פורטים נכנסים, ומה עוד חייב להתקיים כדי שזה יהיה מאובטח?"),
        a: T("cloudflared opens outbound connections (four per replica, to at least two data centers, port 7844 QUIC or HTTP/2) and Cloudflare sends requests back down them, so the firewall only needs egress. But the tunnel is just transport: you need an Access application (IdP + policy) on the hostname, the origin must not be reachable any other way, the tunnel credentials must be treated as secrets, and the app should validate the Cf-Access-Jwt-Assertion (iss, aud, exp) as defense in depth.",
             "ה-cloudflared פותח חיבורים יוצאים (ארבעה לכל replica, לפחות לשני data centers, פורט 7844 ב-QUIC או ב-HTTP/2), וה-Cloudflare שולח את הבקשות חזרה דרכם, אז ה-firewall צריך רק egress. אבל ה-tunnel הוא רק תעבורה: צריך Access application (IdP ו-policy) על ה-hostname, אסור שיהיה אפשר להגיע ל-origin בדרך אחרת, צריך להתייחס ל-credentials של ה-tunnel כמו ל-secrets, והאפליקציה צריכה לאמת את Cf-Access-Jwt-Assertion (iss, aud, exp) כהגנה נוספת.") },
      { q: T("Your CI job needs to call an internal API protected by Cloudflare Access. How?",
             "job ב-CI צריך לקרוא ל-API פנימי שמוגן ב-Cloudflare Access. איך?"),
        a: T("Create a service token, store the Client ID and Secret in the CI secret store, add a policy with action Service Auth that includes that token, and send CF-Access-Client-Id and CF-Access-Client-Secret headers. Scope one token per consumer, set an expiry and rotate it. A plain Allow policy fails because Access answers with a login redirect.",
             "יוצרים service token, שומרים את ה-Client ID וה-Secret ב-secret store של ה-CI, מוסיפים policy עם הפעולה Service Auth שכוללת את הטוקן, ושולחים את ה-headers CF-Access-Client-Id ו-CF-Access-Client-Secret. טוקן אחד לכל צרכן, עם תפוגה ו-rotation. policy רגיל של Allow נכשל, כי Access עונה עם redirect לדף התחברות.") },
      { q: T("When would you keep a VPN or a bastion instead of moving to Tunnel + Access?",
             "מתי היית משאיר VPN או bastion במקום לעבור ל-Tunnel עם Access?"),
        a: T("For high-throughput or latency-sensitive service-to-service traffic that should stay on private networking; for protocols the edge handles poorly; when compliance forbids third-party TLS termination; and always as a tested break-glass path for when Cloudflare or the IdP is down. For human access to web tools, per-app identity checks beat network-level access almost every time.",
             "לתעבורה כבדה או רגישה ל-latency בין שירותים, שצריכה להישאר ברשת פרטית; לפרוטוקולים שה-edge מטפל בהם לא טוב; כש-compliance אוסר TLS termination אצל צד שלישי; ותמיד כמסלול break-glass בדוק למקרה ש-Cloudflare או ה-IdP נופלים. לגישה של אנשים לכלי web, בדיקת זהות לכל אפליקציה עדיפה כמעט תמיד על גישה ברמת הרשת.") }
    ],
    quiz: [
      { q: T("Which firewall rules does a host running cloudflared need?", "אילו חוקי firewall צריכה מכונה שמריצה cloudflared?"),
        options: [T("Inbound 443 from Cloudflare's IP ranges", "כניסה ב-443 מטווחי ה-IP של Cloudflare"), T("Inbound 7844 from anywhere", "כניסה ב-7844 מכל מקום"), T("Outbound 7844 (TCP and UDP) to Cloudflare; no inbound rules", "יציאה ב-7844 (TCP ו-UDP) ל-Cloudflare, בלי חוקי כניסה"), T("Inbound 22 for the tunnel handshake", "כניסה ב-22 בשביל ה-handshake של ה-tunnel")],
        answer: 2,
        explain: T("cloudflared only dials out (QUIC over UDP or HTTP/2 over TCP on 7844). Requests come back over those established connections, so no inbound rule is needed.", "ה-cloudflared רק מחייג החוצה (QUIC ב-UDP או HTTP/2 ב-TCP על 7844). הבקשות חוזרות על החיבורים הקיימים, אז אין צורך בחוק כניסה.") },
      { q: T("You run two cloudflared replicas for one tunnel. What do you get?", "אתה מריץ שני replicas של cloudflared ל-tunnel אחד. מה אתה מקבל?"),
        options: [T("Failover: requests go to the closest replica, others are used if it fails, but no round-robin balancing", "Failover: בקשות הולכות ל-replica הקרוב, ואחרים משמשים אם הוא נכשל, אבל בלי חלוקת round-robin"), T("Exact 50/50 load balancing", "חלוקת עומס מדויקת של 50/50"), T("An error: one tunnel allows one connector", "שגיאה: tunnel אחד מרשה connector אחד"), T("Double the number of public IPs", "פי שניים כתובות IP ציבוריות")],
        answer: 0,
        explain: T("Each replica opens four more connections; Cloudflare picks the geographically closest and retries others on failure. For steering, use a Load Balancer.", "כל replica פותח עוד ארבעה חיבורים; Cloudflare בוחר את הקרוב גיאוגרפית ומנסה אחרים כשיש כשל. לחלוקת תעבורה משתמשים ב-Load Balancer.") },
      { q: T("A script sends valid CF-Access-Client-Id/Secret headers but always gets a 302 to the login page. Most likely cause?", "script שולח headers תקינים של CF-Access-Client-Id ו-Secret, אבל תמיד מקבל 302 לדף ההתחברות. מה הסיבה הסבירה ביותר?"),
        options: [T("The tunnel is down", "ה-tunnel למטה"), T("The token is only covered by an Allow policy; it needs a Service Auth policy", "הטוקן מכוסה רק ב-policy של Allow, והוא צריך policy של Service Auth"), T("Service tokens only work over HTTP/1.0", "Service tokens עובדים רק ב-HTTP/1.0"), T("The origin rejected the JWT", "ה-origin דחה את ה-JWT")],
        answer: 1,
        explain: T("Without a Service Auth policy, Access treats the request as a user and redirects to the identity provider. A downed tunnel gives a 1033 error page, and an origin rejection would be the app's own 401/403.", "בלי policy של Service Auth, ה-Access מתייחס לבקשה כמו למשתמש ומפנה ל-identity provider. Tunnel שנפל נותן דף שגיאה 1033, ודחייה של ה-origin תהיה 401 או 403 של האפליקציה עצמה.") },
      { q: T("Why should the origin validate Cf-Access-Jwt-Assertion even though Access already checked the user?", "למה ה-origin צריך לאמת את Cf-Access-Jwt-Assertion, למרות ש-Access כבר בדק את המשתמש?"),
        options: [T("To make pages load faster", "כדי שהדפים ייטענו מהר יותר"), T("Because Access doesn't check MFA", "כי Access לא בודק MFA"), T("It is required for caching", "זה נדרש בשביל ה-cache"), T("So requests that bypass Access (direct IP, forgotten port, wrong hostname) are still refused, and tokens for other apps fail the aud check", "כדי שבקשות שעוקפות את Access (IP ישיר, פורט שנשכח, hostname לא נכון) עדיין יידחו, וטוקנים של אפליקציות אחרות ייכשלו בבדיקת ה-aud")],
        answer: 3,
        explain: T("Access protects only the path through Cloudflare. Validating iss, aud and exp at the origin is defense in depth against every other path.", "Access מגן רק על המסלול שעובר דרך Cloudflare. אימות של iss, aud ו-exp ב-origin הוא הגנה נוספת מול כל מסלול אחר.") }
    ],
    related: ["cloudflare-front-door", "iso-6-l7-and-identity", "staff-zero-trust-secrets", "net-ddos-edge", "iso-5-private-access", "cloud-engineer-access", "linux-ssh-remote", "flow-login-sso"]
  });

  // ------------------------------------------------------------------ Glossary
  INFRA.glossary.push(
    { term: "Proxied record (orange cloud)", track: "networking", lesson: "cloudflare-front-door", aliases: ["orange cloud", "grey cloud", "DNS-only record"],
      def: T("A Cloudflare DNS record (A, AAAA or CNAME) that answers with Cloudflare anycast IPs so traffic passes through its proxy (cache, WAF, TLS). Grey cloud = DNS-only: the real IP is returned and nothing is proxied.",
             "רשומת DNS ב-Cloudflare (A, AAAA או CNAME) שעונה עם כתובות anycast של Cloudflare, כך שהתעבורה עוברת דרך ה-proxy שלו (cache, WAF, TLS). ענן אפור הוא DNS-only: מוחזר ה-IP האמיתי ושום דבר לא עובר דרך ה-proxy.") },
    { term: "Full (strict)", track: "networking", lesson: "cloudflare-front-door", aliases: ["Flexible SSL", "SSL/TLS encryption mode"],
      def: T("Cloudflare's SSL/TLS mode that connects to the origin over HTTPS and validates its certificate (trusted CA or Origin CA, valid, matching name). Flexible, by contrast, talks plain HTTP to the origin.",
             "מצב SSL/TLS של Cloudflare שמתחבר ל-origin ב-HTTPS ומאמת את התעודה שלו (CA מוכר או Origin CA, בתוקף, עם שם תואם). לעומתו, Flexible מדבר עם ה-origin ב-HTTP רגיל.") },
    { term: "Cloudflare Origin CA", track: "networking", lesson: "cloudflare-front-door", aliases: ["Origin CA certificate"],
      def: T("Free certificates (up to 15 years) for the Cloudflare-to-origin hop. Trusted only by Cloudflare, so they work with Full (strict) but give browser errors if the record is DNS-only.",
             "תעודות חינמיות (עד 15 שנה) לקטע שבין Cloudflare ל-origin. רק Cloudflare סומך עליהן, אז הן עובדות עם Full (strict) אבל נותנות שגיאה בדפדפן אם הרשומה היא DNS-only.") },
    { term: "Authenticated Origin Pulls", track: "networking", lesson: "cloudflare-front-door",
      def: T("Cloudflare presents a client certificate (mTLS) when connecting to your origin, which the origin requires. The global certificate is shared by all customers; a zone-level or per-hostname certificate of your own proves it is your zone.",
             "ה-Cloudflare מציג תעודת לקוח (mTLS) כשהוא מתחבר ל-origin, וה-origin דורש אותה. התעודה הגלובלית משותפת לכל הלקוחות; תעודה משלך ברמת zone או hostname מוכיחה שזה ה-zone שלך.") },
    { term: "Bot Fight Mode", track: "networking", lesson: "cloudflare-front-door", aliases: ["Super Bot Fight Mode"],
      def: T("Cloudflare's free, domain-wide challenge for traffic matching known bot patterns. It can't be skipped by WAF custom rules and may challenge API and mobile clients; Super Bot Fight Mode (Pro and up) supports skips.",
             "ה-challenge החינמי של Cloudflare, על כל הדומיין, לתעבורה שמתאימה לדפוסים של bots מוכרים. אי אפשר לדלג עליו עם WAF custom rules, והוא עלול לעצור API ואפליקציות מובייל. ב-Super Bot Fight Mode (מ-Pro ומעלה) אפשר להגדיר skips.") },
    { term: "Cloudflare Tunnel", track: "security", lesson: "cloudflare-tunnel-access", aliases: ["cloudflared", "Argo Tunnel"],
      def: T("A connector (cloudflared) that opens outbound-only connections from your network to Cloudflare (four per replica, port 7844), so you can publish hostnames or private IP ranges with no inbound ports.",
             "Connector בשם cloudflared שפותח מהרשת שלך רק חיבורים יוצאים ל-Cloudflare (ארבעה לכל replica, פורט 7844), כך שאפשר לפרסם hostnames או טווחי IP פרטיים בלי פורטים נכנסים.") },
    { term: "Cloudflare Access", track: "security", lesson: "cloudflare-tunnel-access", aliases: ["Cf-Access-Jwt-Assertion", "Access service token"],
      def: T("Cloudflare's identity-aware proxy: an Access application on a hostname requires an IdP login and policy (or a service token for machines) and forwards allowed requests with a signed JWT in Cf-Access-Jwt-Assertion.",
             "ה-identity-aware proxy של Cloudflare: Access application על hostname דורש התחברות מול IdP ו-policy (או service token למכונות), ומעביר בקשות מאושרות עם JWT חתום ב-header בשם Cf-Access-Jwt-Assertion.") },
    { term: "Cloudflare WARP", track: "security", lesson: "cloudflare-tunnel-access", aliases: ["WARP client"],
      def: T("Cloudflare's device client for Zero Trust: it sends a device's traffic to Cloudflare Gateway, reports device posture, and reaches private CIDRs routed into a Tunnel.",
             "ה-client של Cloudflare למכשירים ב-Zero Trust: הוא שולח את התעבורה של המכשיר ל-Cloudflare Gateway, מדווח על device posture, ומגיע לטווחי CIDR פרטיים שמנותבים לתוך Tunnel.") }
  );

  // ------------------------------------------------------------------ Scenario
  INFRA.scenarios.push({
    id: "cf-flexible-ssl-redirect-loop",
    icon: "🔁",
    title: T("Site behind Cloudflare: ERR_TOO_MANY_REDIRECTS", "לולאת redirects: האתר שמאחורי Cloudflare לא עולה"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "Thursday 14:05. The synthetic check for www.shop.example fails from every location and support says customers see 'This page isn't working: redirected you too many times'. Nobody deployed the app today. The site is proxied by Cloudflare in front of an nginx origin.",
          "יום חמישי, 14:05. הבדיקה הסינתטית של www.shop.example נכשלת מכל המיקומים, והתמיכה אומרת שלקוחות מקבלים בדפדפן את השגיאה ERR_TOO_MANY_REDIRECTS, כלומר יותר מדי הפניות. אף אחד לא עשה deploy לאפליקציה היום. האתר עובר דרך ה-proxy של Cloudflare, ולפניו origin של nginx."
        ),
        data: `$ curl -sIL --max-redirs 4 https://www.shop.example/ | grep -iE '^(HTTP|location|server)'
HTTP/2 301
location: https://www.shop.example/
server: cloudflare
HTTP/2 301
location: https://www.shop.example/
server: cloudflare
HTTP/2 301
location: https://www.shop.example/
server: cloudflare
curl: (47) Maximum (4) redirects followed`,
        choices: [
          { label: T("The Location is the same URL as the request: check what changed in Cloudflare (audit log, SSL mode, redirect rules)", "ה-Location זהה ל-URL של הבקשה: לבדוק מה השתנה ב-Cloudflare, ב-audit log, במצב ה-SSL וב-redirect rules"), next: "s2", score: 15,
            feedback: T("Right. A 301 to the exact same https URL means the origin doesn't see HTTPS. That points at the edge-to-origin hop, so the SSL mode and recent config changes are the first suspects.", "נכון. 301 לאותו URL בדיוק ב-https אומר שה-origin לא רואה HTTPS. זה מצביע על הקטע שבין ה-edge ל-origin, אז מצב ה-SSL והשינויים האחרונים בהגדרות הם החשודים הראשונים.") },
          { label: T("Purge everything from the cache", "לעשות purge להכול ב-cache"), next: "s2", score: -5,
            feedback: T("Redirects for HTML were never cached here (DYNAMIC), so the purge changes nothing and costs you five minutes. Read the redirect chain first.", "ה-redirects ל-HTML לא נשמרו פה ב-cache בכלל (DYNAMIC), אז ה-purge לא משנה כלום ועולה לך חמש דקות. קודם קרא את שרשרת ה-redirects.") },
          { label: T("Switch every record to grey cloud to take Cloudflare out of the path", "להעביר את כל הרשומות לענן אפור כדי להוציא את Cloudflare מהמסלול"), next: "lose", score: -20,
            feedback: T("You haven't found what changed yet, and now browsers hit the origin directly: its IP is public in DNS, the WAF and DDoS protection are gone, and DNS caches keep the change for minutes after you undo it.", "עוד לא מצאת מה השתנה, ועכשיו הדפדפנים פונים ישר ל-origin: ה-IP שלו גלוי ב-DNS, ה-WAF וההגנה מ-DDoS נעלמו, ו-caches של DNS מחזיקים את השינוי עוד כמה דקות גם אחרי שתבטל אותו.") }
        ]
      },
      s2: {
        text: T(
          "The audit log shows a change at 13:58 by a teammate. The Slack thread explains: at 13:50 the site briefly showed 'Error 526 Invalid SSL certificate', and switching to Flexible 'made the 526 go away'. The nginx origin has 'return 301 https://$host$request_uri;' on port 80.",
          "ה-audit log מראה שינוי ב-13:58 של חבר צוות. השרשור ב-Slack מסביר: ב-13:50 האתר הציג לרגע שגיאה 526 של תעודה לא תקינה, ומישהו העלים אותה בעזרת מעבר ל-Flexible. ב-nginx של ה-origin מוגדר על פורט 80 redirect קבוע מ-HTTP ל-HTTPS."
        ),
        data: `Audit log  zone shop.example
  2026-12-10 13:58:12 UTC  user: ops-oncall-2
  action: Update zone setting  ssl
  old: "strict"   new: "flexible"

nginx access log (origin)
  172.70.x.x "GET / HTTP/1.1" 301 169 "-" "Mozilla/5.0" scheme=http
  172.70.x.x "GET / HTTP/1.1" 301 169 "-" "Mozilla/5.0" scheme=http`,
        choices: [
          { label: T("Set the mode back to Full (strict) right now", "להחזיר עכשיו את המצב ל-Full (strict)"), next: "s3", score: 5,
            feedback: T("It stops the loop, but the 526 that started all this comes straight back: the origin certificate is still invalid. You need to know why before you pick the mode.", "זה עוצר את הלולאה, אבל ה-526 שהתחיל את כל זה חוזר מיד: התעודה של ה-origin עדיין לא תקינה. צריך להבין למה לפני שבוחרים מצב.") },
          { label: T("Check the origin certificate first, then pick the mode", "לבדוק קודם את התעודה של ה-origin, ואז לבחור מצב"), next: "s3", score: 15,
            feedback: T("Good. The loop is the symptom of a 'fix'; the real fault is whatever caused the 526.", "טוב. הלולאה היא סימפטום של 'תיקון'; התקלה האמיתית היא מה שגרם ל-526.") },
          { label: T("Remove the HTTPS redirect from nginx and keep Flexible", "להוריד את ה-redirect ל-HTTPS מ-nginx ולהשאיר Flexible"), next: "lose", score: -15,
            feedback: T("The site loads, and every password and card number now crosses the internet in cleartext between Cloudflare and your origin, behind a padlock that says it's secure.", "האתר עולה, ועכשיו כל סיסמה ומספר כרטיס עוברים באינטרנט לא מוצפנים בין Cloudflare ל-origin, מאחורי מנעול שאומר שהכול מאובטח.") }
        ]
      },
      s3: {
        text: T(
          "You check the certificate nginx serves on 443.",
          "אתה בודק את התעודה ש-nginx מגיש ב-443."
        ),
        data: `$ openssl s_client -connect 198.51.100.20:443 -servername www.shop.example </dev/null 2>/dev/null \\
    | openssl x509 -noout -subject -issuer -enddate
subject=CN = www.shop.example
issuer=C = US, O = Let's Encrypt, CN = R11
notAfter=Dec 10 13:41:07 2026 GMT

$ systemctl status certbot.timer
  Active: inactive (dead) since Sep 02 2026`,
        choices: [
          { label: T("Set Full (not strict) as a temporary bridge, then install a Cloudflare Origin CA cert and go back to Full (strict)", "להגדיר Full (לא strict) כגשר זמני, אחר כך להתקין תעודת Cloudflare Origin CA ולחזור ל-Full (strict)"), next: "s4", score: 15,
            feedback: T("Right order. Full keeps the hop encrypted and stops the loop within seconds while you fix the certificate; strict comes back as soon as the new cert is in place, ideally within the hour.", "הסדר הנכון. Full משאיר את הקטע מוצפן ועוצר את הלולאה תוך שניות, בזמן שאתה מתקן את התעודה; strict חוזר ברגע שהתעודה החדשה במקום, רצוי תוך שעה.") },
          { label: T("Set Full and close the incident: the site works", "להגדיר Full ולסגור את התקלה: האתר עובד"), next: "lose", score: -10,
            feedback: T("Full accepts any certificate, including an attacker's on a hijacked path. 'Temporary' Full modes tend to stay for years. The root cause (an expired cert and a dead renewal timer) is still there.", "מצב Full מקבל כל תעודה, כולל של תוקף במסלול שנחטף. מצבי Full זמניים נוטים להישאר שנים. שורש הבעיה (תעודה שפגה ו-timer חידוש מת) עדיין שם.") },
          { label: T("Renew with certbot's HTTP-01 challenge right away and keep Flexible meanwhile", "לחדש מיד עם challenge של HTTP-01 ב-certbot ולהשאיר בינתיים Flexible"), next: "s4", score: 0,
            feedback: T("It can work, but you leave customers in a loop while you debug certbot behind a proxy. Stop the outage first (Full), then fix the cert.", "זה יכול לעבוד, אבל אתה משאיר את הלקוחות בלולאה בזמן שאתה מדבג את certbot מאחורי proxy. קודם עוצרים את התקלה (Full), ואז מתקנים את התעודה.") }
        ]
      },
      s4: {
        text: T(
          "14:22: the site is back on Full (strict) with a 15-year Origin CA certificate. Customers are fine. What do you put in the postmortem's action items?",
          "14:22: האתר חזר ל-Full (strict) עם תעודת Origin CA ל-15 שנה. הלקוחות בסדר. מה אתה מכניס ל-action items של ה-postmortem?"
        ),
        data: `$ curl -sI https://www.shop.example/ | grep -iE '^(HTTP|cf-cache-status)'
HTTP/2 200
cf-cache-status: DYNAMIC

Timeline: 13:41 origin cert expires -> 13:50 526 -> 13:58 mode set to Flexible
          -> 13:58-14:19 redirect loop (21 min) -> 14:19 Full -> 14:22 Full (strict)`,
        choices: [
          { label: T("Manage zone settings (SSL mode) in Terraform with review, alert on origin cert expiry 30 days ahead, add a runbook line 'never fix 526 with Flexible'", "לנהל את הגדרות ה-zone (מצב SSL) ב-Terraform עם review, להתריע 30 יום לפני תפוגת תעודת ה-origin, ולהוסיף ל-runbook את הכלל: אף פעם לא מתקנים 526 עם מצב Flexible"), next: "win", score: 15,
            feedback: T("This removes both causes: the silent expiry and the unreviewed one-click change. Note that Origin CA certs get no expiry emails from Cloudflare, so the monitor matters even at 15 years.", "זה מסיר את שתי הסיבות: התפוגה השקטה והשינוי בקליק אחד בלי review. שים לב ש-Cloudflare לא שולח מיילים על תפוגה של תעודות Origin CA, אז הניטור חשוב גם כשמדובר ב-15 שנה.") },
          { label: T("Remove the teammate's Cloudflare access", "להוריד לחבר הצוות את הגישה ל-Cloudflare"), next: "lose", score: -10,
            feedback: T("Blame doesn't fix the system: the next on-call will hit the same 526 with the same button available. Make the safe path the easy one.", "האשמה לא מתקנת את המערכת: התורן הבא ייתקל באותו 526 עם אותו כפתור זמין. תדאג שהדרך הבטוחה תהיה גם הקלה.") }
        ]
      },
      win: {
        text: T(
          "Resolved. The loop came from a well-meant 'fix': Flexible plus an origin that forces HTTPS. You stopped it with Full, fixed the real cause (an expired origin certificate) and returned to Full (strict) within 40 minutes, and the action items make both the expiry and the risky toggle visible next time.",
          "נפתר. הלולאה הגיעה מ'תיקון' עם כוונות טובות: Flexible יחד עם origin שמכריח HTTPS. עצרת אותה עם Full, תיקנת את הסיבה האמיתית (תעודת origin שפגה) וחזרת ל-Full (strict) תוך 40 דקות, וה-action items יחשפו בפעם הבאה גם את התפוגה וגם את הכפתור המסוכן."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The site is up, or soon will be, but it is less safe than before or the root cause is still there. The lesson of this incident: Flexible is never the fix for a 526. Give the origin a valid certificate (public or Origin CA) and use Full (strict).",
          "האתר באוויר, או שיהיה בקרוב, אבל הוא פחות בטוח מקודם, או ששורש הבעיה עדיין שם. הלקח מהתקלה: Flexible הוא אף פעם לא התיקון ל-526. תן ל-origin תעודה תקפה (ציבורית או Origin CA) והשתמש ב-Full (strict)."
        ),
        end: "lose"
      }
    },
    lessons: ["cloudflare-front-door", "rel-cert-operations", "net-https-errors"]
  });
})();
