window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];

/* DNS and traffic managers, step by step:
   dns-records-resolution-lab, traffic-managers-compared, dns-failover-in-practice,
   scenario dns-failover-40-minutes, path dns-traffic-steps. */
(function () {
  var L = INFRA.lessons, G = INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* ------------------------------------------------ dns-records-resolution-lab */
  L.push({
    id: "dns-records-resolution-lab",
    track: "networking",
    order: 100,
    icon: "🔬",
    level: 2,
    minutes: 19,
    title: t("DNS lab: dig every record type until it's boring", "מעבדת DNS: לחפור עם dig בכל סוג רשומה עד שזה משעמם"),
    tldr: t(
      "dig is a log line, not magic: read the status (NOERROR, NXDOMAIN, SERVFAIL), the flags (aa, ad, tc), the TTL and which server answered. Query every record type that matters, walk the delegation with +trace, ask the authoritative server directly with +norecurse, and remember that dig is not what your app sees - getent is.",
      "dig הוא שורת לוג, לא קסם: קוראים את ה-status (NOERROR, NXDOMAIN, SERVFAIL), את ה-flags (aa, ad, tc), את ה-TTL ואיזה שרת ענה. שואלים כל סוג רשומה שחשוב, הולכים על ה-delegation עם +trace, שואלים את השרת ה-authoritative ישירות עם +norecurse, וזוכרים ש-dig הוא לא מה שהאפליקציה רואה - getent כן."
    ),
    intro: t(
`<p>You created the record <code>new-api.shop.example</code> five minutes ago. A colleague says it doesn't exist. Your phone opens it. The office gets SERVFAIL, and the service that needs it still connects to an old IP. Four people looked at the same name and got four different answers.</p>
<p>All four are telling the truth, because each asked a different server along a different path. In this lab we'll learn to read an answer completely, go through the record types and their traps, and then walk from the root to the authoritative server ourselves. Keep a terminal open and run the queries as you read. At the end you'll be able to explain each of those four answers.</p>`,
`<p>יצרת את הרשומה <code>new-api.shop.example</code> לפני חמש דקות. קולגה אומר שהיא לא קיימת. בטלפון שלך היא נפתחת. מהמשרד מקבלים SERVFAIL, והשירות שצריך אותה עדיין מתחבר ל-IP ישן. ארבעה אנשים הסתכלו על אותו שם וקיבלו ארבע תשובות שונות.</p>
<p>כולם אומרים אמת, כי כל אחד שאל שרת אחר ובמסלול אחר. במעבדה הזאת נלמד לקרוא תשובה עד הסוף, נעבור על סוגי הרשומות והמלכודות שלהן, ואז נלך בעצמנו מה-root ועד השרת ה-authoritative. השאר טרמינל פתוח והרץ את השאילתות תוך כדי קריאה. בסוף תדע להסביר כל אחת מארבע התשובות האלה.</p>`
    ),
    analogy: t(
      "A dig answer is a doctor's lab report. The status line is the diagnosis (healthy, no such patient, lab broken), the flags are the stamps (signed by the hospital itself? verified?), the TTL is the expiry date on the result, and the SERVER line tells you which lab ran the test. A junior reads only the number at the bottom; a senior reads the whole report and notices it came from the wrong lab.",
      "תשובה של dig היא כמו דו\"ח מעבדה מהרופא. שורת ה-status היא האבחנה (תקין, אין חולה כזה, המעבדה תקולה), ה-flags הם החותמות (חתום על ידי בית החולים עצמו? מאומת?), ה-TTL הוא תאריך התפוגה של התוצאה, ושורת ה-SERVER אומרת לך איזו מעבדה הריצה את הבדיקה. ג'וניור קורא רק את המספר בתחתית; סניור קורא את כל הדו\"ח ושם לב שהוא הגיע מהמעבדה הלא נכונה."
    ),
    sections: [
      {
        h: t("Read a dig answer like a log line", "לקרוא תשובה של dig כמו שורת לוג"),
        body: t(
`<p>Most people look at the IP in a <code>dig</code> answer and stop there. The rest of the output says <strong>what</strong> was answered, <strong>who</strong> answered, <strong>how sure</strong> it is and <strong>how long</strong> it may be cached. Most "DNS is broken" tickets are solved by reading it properly. Try to find those four things here:</p>
<pre>$ dig api.shop.example A
; &lt;&lt;&gt;&gt; DiG 9.18.28 &lt;&lt;&gt;&gt; api.shop.example A
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NOERROR, id: 41872
;; flags: qr rd ra; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1

;; QUESTION SECTION:
;api.shop.example.          IN  A

;; ANSWER SECTION:
api.shop.example.    60     IN  A   203.0.113.10
api.shop.example.    60     IN  A   203.0.113.11

;; Query time: 23 msec
;; SERVER: 10.0.0.2#53(10.0.0.2) (UDP)
;; MSG SIZE  rcvd: 76</pre>
<p>The status is NOERROR, there are two addresses with a TTL of 60, and the server that answered is 10.0.0.2. There's no <code>aa</code> flag, so this came from a cache. This table explains each field:</p>
<table>
<tr><th>Field</th><th>Values</th><th>What it tells you</th></tr>
<tr><td>status</td><td>NOERROR, NXDOMAIN, SERVFAIL, REFUSED</td><td>NXDOMAIN = the name does not exist at all. SERVFAIL = the resolver could not get an answer (dead authoritative, DNSSEC failure, timeout). REFUSED = that server will not answer you (wrong server, ACL).</td></tr>
<tr><td>NOERROR + ANSWER: 0</td><td>"NODATA"</td><td>The name exists but has no record of that type (e.g. an A but no AAAA). The SOA in AUTHORITY tells the resolver how long to cache this "nothing".</td></tr>
<tr><td>flags</td><td>qr rd ra aa ad tc</td><td><code>aa</code> = authoritative answer (straight from the source, not a cache). <code>ad</code> = DNSSEC-validated by the resolver. <code>tc</code> = truncated, retry over TCP. <code>rd/ra</code> = recursion desired/available.</td></tr>
<tr><td>TTL column</td><td>seconds</td><td>From a cache it counts down between queries; from the authoritative it is always the full configured value.</td></tr>
<tr><td>SERVER</td><td>IP#port</td><td>Who actually answered. If it is not the resolver you think, nothing else matters.</td></tr>
</table>
<p>The status code alone often points to the cause.</p>
<blockquote>💡 Real world: "the API returns NXDOMAIN for 15 minutes after I created the record" means that someone queried the name before it existed, and the resolver is caching the negative answer. "SERVFAIL only from the office" means that the office resolver validates DNSSEC and your signatures are broken.</blockquote>
<p>That already explains two of our four people. Now let's see what else you can ask for, besides an address.</p>`,
`<p>רוב האנשים מסתכלים על ה-IP בתשובה של <code>dig</code> ועוצרים שם. שאר הפלט אומר <strong>מה</strong> נענה, <strong>מי</strong> ענה, <strong>כמה בטוחה</strong> התשובה ו<strong>לכמה זמן</strong> מותר לשמור אותה ב-cache. רוב הטיקטים של "ה-DNS שבור" נפתרים כשקוראים אותו כמו שצריך. נסה למצוא כאן את ארבעת הדברים האלה:</p>
<pre>$ dig api.shop.example A
; &lt;&lt;&gt;&gt; DiG 9.18.28 &lt;&lt;&gt;&gt; api.shop.example A
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NOERROR, id: 41872
;; flags: qr rd ra; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1

;; QUESTION SECTION:
;api.shop.example.          IN  A

;; ANSWER SECTION:
api.shop.example.    60     IN  A   203.0.113.10
api.shop.example.    60     IN  A   203.0.113.11

;; Query time: 23 msec
;; SERVER: 10.0.0.2#53(10.0.0.2) (UDP)
;; MSG SIZE  rcvd: 76</pre>
<p>ה-status הוא NOERROR, יש שתי כתובות עם TTL של 60, והשרת שענה הוא 10.0.0.2. אין דגל <code>aa</code>, כלומר התשובה הגיעה מ-cache. הטבלה הזאת מסבירה כל שדה:</p>
<table>
<tr><th>שדה</th><th>ערכים</th><th>מה הוא אומר לך</th></tr>
<tr><td>status</td><td>NOERROR, NXDOMAIN, SERVFAIL, REFUSED</td><td>NXDOMAIN = השם לא קיים בכלל. SERVFAIL = ה-resolver לא הצליח להשיג תשובה (authoritative מת, כשל DNSSEC, timeout). REFUSED = השרת הזה לא מוכן לענות לך (שרת לא נכון, ACL).</td></tr>
<tr><td>NOERROR עם ANSWER: 0</td><td>"NODATA"</td><td>השם קיים אבל אין לו רשומה מהסוג הזה (למשל יש A ואין AAAA). ה-SOA ב-AUTHORITY אומר ל-resolver כמה זמן לשמור את ה"כלום" הזה ב-cache.</td></tr>
<tr><td>flags</td><td>qr rd ra aa ad tc</td><td><code>aa</code> = תשובה authoritative (ישר מהמקור, לא מ-cache). <code>ad</code> = ה-resolver אימת אותה עם DNSSEC. <code>tc</code> = התשובה נחתכה, צריך לנסות שוב ב-TCP. <code>rd/ra</code> = ביקשו recursion והוא זמין.</td></tr>
<tr><td>עמודת ה-TTL</td><td>שניות</td><td>כשהתשובה מגיעה מ-cache היא יורדת בין שאילתה לשאילתה; מה-authoritative היא תמיד הערך המלא שהוגדר.</td></tr>
<tr><td>SERVER</td><td>IP#port</td><td>מי באמת ענה. אם זה לא ה-resolver שחשבת, שום דבר אחר לא משנה.</td></tr>
</table>
<p>קוד ה-status לבדו מצביע הרבה פעמים על הסיבה.</p>
<blockquote>💡 מהשטח: "ה-API מחזיר NXDOMAIN רבע שעה אחרי שיצרתי את הרשומה" אומר שמישהו שאל על השם לפני שהוא היה קיים, וה-resolver שומר את התשובה השלילית ב-cache. "SERVFAIL רק מהמשרד" אומר שה-resolver של המשרד מאמת DNSSEC והחתימות שלך שבורות.</blockquote>
<p>זה כבר מסביר שניים מארבעת האנשים שלנו. עכשיו נראה מה עוד אפשר לשאול, חוץ מכתובת.</p>`
        )
      },
      {
        h: t("Every record type that matters, and its trap", "כל סוגי הרשומות שחשובים, והמלכודת של כל אחד"),
        body: t(
`<p>A name can hold much more than an address. For each type below there is the query that shows it, and the thing that usually goes wrong with it. Run a few of the queries on a domain you own:</p>
<table>
<tr><th>Type</th><th>Query</th><th>Gotcha</th></tr>
<tr><td>A / AAAA</td><td><code>dig +short app.example A</code></td><td>Missing AAAA is fine; a <em>wrong</em> AAAA makes IPv6 clients fail while IPv4 works ("works on my laptop").</td></tr>
<tr><td>CNAME</td><td><code>dig www.example CNAME</code></td><td>Cannot coexist with any other record at the same name. Chains of 3-4 CNAMEs each add a lookup and a TTL to reason about.</td></tr>
<tr><td>ALIAS / ANAME / Route 53 Alias</td><td>looks like A in dig</td><td>Not a real wire type: the provider resolves the target and answers with A/AAAA. Works at the apex. The TTL you see is the target's.</td></tr>
<tr><td>MX</td><td><code>dig +short example MX</code></td><td>Lower preference wins. Must point to a name with A/AAAA, never to a CNAME or an IP.</td></tr>
<tr><td>TXT</td><td><code>dig +short example TXT</code></td><td>Exactly one SPF (<code>v=spf1</code>) record per name; two means SPF permerror. Each string is max 255 bytes, long DKIM keys are split into several quoted strings.</td></tr>
<tr><td>SRV</td><td><code>dig _sip._tcp.example SRV</code></td><td>Format: priority weight port target. Used by SIP, XMPP, LDAP/AD, Kubernetes named ports. Browsers ignore it for HTTP.</td></tr>
<tr><td>CAA</td><td><code>dig example CAA</code></td><td><code>0 issue "letsencrypt.org"</code>. If CAA exists and your CA is not listed, issuance fails - including the renewal of a cert that worked yesterday.</td></tr>
<tr><td>NS / SOA</td><td><code>dig example NS</code>, <code>dig example SOA</code></td><td>SOA = primary NS, admin mailbox, serial, refresh, retry, expire, minimum. The minimum and the SOA's own TTL set the negative-cache time.</td></tr>
<tr><td>PTR</td><td><code>dig -x 8.8.8.8 +short</code></td><td>Lives in <code>in-addr.arpa</code> with the octets reversed, owned by whoever owns the IP (your cloud provider). Mail servers without matching PTR land in spam.</td></tr>
<tr><td>HTTPS / SVCB</td><td><code>dig cloudflare.com HTTPS +short</code></td><td>RFC 9460. Tells the browser before connecting: supported protocols (<code>alpn="h3,h2"</code>), IP hints, port, and ECH config. AliasMode (priority 0) is legal at the apex.</td></tr>
</table>
<p>Two of these are hard to read the first time. Here is what the fields of an SOA mean, and what an HTTPS record looks like:</p>
<pre>$ dig +short example.org SOA
ns.icann.org. noc.dns.icann.org. 2026112001 7200 3600 1209600 3600
#             admin mailbox      serial     refresh retry expire  minimum (negative TTL cap)

$ dig +short cloudflare.com HTTPS
1 . alpn="h3,h2" ipv4hint=104.16.132.229,104.16.133.229 ipv6hint=2606:4700::6810:84e5,2606:4700::6810:85e5
#  (addresses vary - the shape is what matters)</pre>
<p>The last number of the SOA is the one you'll need soon, because it limits how long "doesn't exist" is cached. The HTTPS record tells the browser before it connects that the site speaks HTTP/3, and at which addresses.</p>
<blockquote>⚠️ Production tip: CAA and SPF are the two records that break things <em>later</em>. A CAA that the security team added in March fails your auto-renewal in June. A second SPF TXT added by marketing makes all mail fail SPF. Lint both in CI.</blockquote>
<p>We know what to ask. But we've been asking a resolver, and a resolver may answer from memory.</p>`,
`<p>שם יכול להחזיק הרבה יותר מכתובת. לכל סוג כאן יש את השאילתה שמראה אותו, ואת הדבר שבדרך כלל משתבש איתו. הרץ כמה מהשאילתות על דומיין שלך:</p>
<table>
<tr><th>סוג</th><th>שאילתה</th><th>המלכודת</th></tr>
<tr><td>A / AAAA</td><td><code>dig +short app.example A</code></td><td>אין AAAA - בסדר. AAAA <em>שגוי</em> גורם ל-clients של IPv6 להיכשל בזמן ש-IPv4 עובד ("אצלי במחשב זה עובד").</td></tr>
<tr><td>CNAME</td><td><code>dig www.example CNAME</code></td><td>לא יכול לחיות לצד שום רשומה אחרת באותו שם. שרשרת של 3-4 CNAME-ים מוסיפה בכל חוליה lookup ועוד TTL שצריך לחשוב עליו.</td></tr>
<tr><td>ALIAS / ANAME / Alias של Route 53</td><td>נראה כמו A ב-dig</td><td>זה לא סוג רשומה אמיתי בפרוטוקול: הספק עושה resolve ליעד ועונה עם A/AAAA. עובד ב-apex. ה-TTL שאתה רואה הוא של היעד.</td></tr>
<tr><td>MX</td><td><code>dig +short example MX</code></td><td>ה-preference הנמוך מנצח. חייב להצביע על שם עם A/AAAA, אף פעם לא על CNAME ולא על IP.</td></tr>
<tr><td>TXT</td><td><code>dig +short example TXT</code></td><td>רשומת SPF אחת בדיוק (<code>v=spf1</code>) לכל שם; שתיים זה permerror. כל מחרוזת מוגבלת ל-255 בתים, ולכן מפתחות DKIM ארוכים מפוצלים לכמה מחרוזות במירכאות.</td></tr>
<tr><td>SRV</td><td><code>dig _sip._tcp.example SRV</code></td><td>הפורמט: priority, weight, port, target. משמש SIP, XMPP, LDAP/AD ו-named ports ב-Kubernetes. דפדפנים מתעלמים ממנו ב-HTTP.</td></tr>
<tr><td>CAA</td><td><code>dig example CAA</code></td><td><code>0 issue "letsencrypt.org"</code>. אם יש CAA וה-CA שלך לא ברשימה, ההנפקה נכשלת - כולל חידוש של תעודה שעבדה אתמול.</td></tr>
<tr><td>NS / SOA</td><td><code>dig example NS</code>, <code>dig example SOA</code></td><td>ה-SOA מכיל: ה-NS הראשי, תיבת המייל של האדמין, serial, refresh, retry, expire, minimum. ה-minimum וה-TTL של ה-SOA עצמו קובעים כמה זמן נשמרת תשובה שלילית.</td></tr>
<tr><td>PTR</td><td><code>dig -x 8.8.8.8 +short</code></td><td>יושב ב-<code>in-addr.arpa</code> עם האוקטטים בסדר הפוך, ושייך למי שמחזיק את ה-IP (ספק הענן שלך). שרת מייל בלי PTR תואם נוחת בספאם.</td></tr>
<tr><td>HTTPS / SVCB</td><td><code>dig cloudflare.com HTTPS +short</code></td><td>RFC 9460. אומר לדפדפן עוד לפני החיבור: אילו פרוטוקולים נתמכים (<code>alpn="h3,h2"</code>), רמזים ל-IP, port והגדרות ECH. מצב AliasMode (עדיפות 0) מותר ב-apex.</td></tr>
</table>
<p>שתיים מהן קשות לקריאה בפעם הראשונה. הנה המשמעות של השדות ב-SOA, וככה נראית רשומת HTTPS:</p>
<pre>$ dig +short example.org SOA
ns.icann.org. noc.dns.icann.org. 2026112001 7200 3600 1209600 3600
#             admin mailbox      serial     refresh retry expire  minimum (negative TTL cap)

$ dig +short cloudflare.com HTTPS
1 . alpn="h3,h2" ipv4hint=104.16.132.229,104.16.133.229 ipv6hint=2606:4700::6810:84e5,2606:4700::6810:85e5
#  (addresses vary - the shape is what matters)</pre>
<p>המספר האחרון ב-SOA הוא זה שתצטרך עוד מעט, כי הוא מגביל כמה זמן נשמר "לא קיים" ב-cache. רשומת ה-HTTPS אומרת לדפדפן עוד לפני החיבור שהאתר מדבר HTTP/3, ובאילו כתובות.</p>
<blockquote>⚠️ טיפ לפרודקשן: CAA ו-SPF הן שתי הרשומות ששוברות דברים <em>אחר כך</em>. רשומת CAA שצוות האבטחה הוסיף במרץ מפילה לך את החידוש האוטומטי ביוני. רשומת SPF שנייה שהשיווק הוסיף גורמת לכל המיילים להיכשל ב-SPF. הרץ lint על שתיהן ב-CI.</blockquote>
<p>אנחנו יודעים מה לשאול. אבל עד עכשיו שאלנו resolver, ו-resolver יכול לענות מהזיכרון.</p>`
        )
      },
      {
        h: t("Walk the delegation yourself: +trace and +norecurse", "ללכת על ה-delegation בעצמך: +trace ו-+norecurse"),
        body: t(
`<p>To see the truth you have to go around the caches, and there are two ways. <code>+trace</code> starts at the root and follows the referrals one by one. <code>+norecurse</code> against a specific server asks "what do <em>you</em> know?", with no cache in between. Start with the trace, and watch who sends you where:</p>
<pre>$ dig +trace www.shop.example
.                   518400 IN NS  a.root-servers.net.      (13 root names)
;; Received 525 bytes from 10.0.0.2#53(10.0.0.2) in 3 ms

example.            172800 IN NS  a.nic.example.          (TLD servers)
;; Received 690 bytes from 198.41.0.4#53(a.root-servers.net) in 11 ms

shop.example.       172800 IN NS  ns-1234.awsdns-12.org.  (your delegation)
shop.example.       172800 IN NS  ns-567.awsdns-08.net.
;; Received 210 bytes from 192.0.2.53#53(a.nic.example) in 20 ms

www.shop.example.   300    IN A   203.0.113.10            (the answer, flag aa)
;; Received 62 bytes from 205.251.196.210#53(ns-1234.awsdns-12.org) in 34 ms
(trimmed; names and IPs vary)</pre>
<p>Read it as four hops: the root, the TLD, your provider and the answer. Each "Received ... from" line names the server that gave that piece. Notice the TTL of <strong>172800 s (48 h)</strong> on the delegation NS records at the parent. That's why changing a DNS provider is slow, whatever TTL you set inside your zone.</p>
<p>There's a puzzle hidden here. If <code>shop.example</code> is served by <code>ns1.shop.example</code>, a resolver can't find ns1 without already knowing the zone. The parent breaks this loop with <strong>glue records</strong>: it sends the A record of ns1 in the ADDITIONAL section. Wrong or stale glue, for example after you renumbered your own name servers, is a classic "half the resolvers fail" outage.</p>
<p>Now the second way. Ask the parent what it delegates to, and then ask each of your own servers the same question:</p>
<pre># Ask the parent what it delegates to (no recursion, no cache):
$ dig @a.gtld-servers.net github.com NS +norecurse +noall +authority
# Ask each of your authoritative servers directly - all must agree:
$ for ns in $(dig +short shop.example NS); do echo "$ns: $(dig @$ns www.shop.example A +short +norecurse)"; done</pre>
<p>All the lines from the loop must show the same address. If one of them differs, you've found a server with an old copy.</p>
<blockquote>💡 Real world: when the NS at the parent (registrar) and the NS inside your zone disagree, or one of four name servers serves an old copy, you get "lame delegation": random users fail, depending on which server their resolver picked. The loop above catches it in five seconds.</blockquote>
<p>So the authoritative servers agree, and your colleague still gets "doesn't exist". It's time to look at the caches themselves.</p>`,
`<p>כדי לראות את האמת צריך לעקוף את ה-caches, ויש שתי דרכים. <code>+trace</code> מתחיל מה-root ועוקב אחרי ההפניות אחת אחת. <code>+norecurse</code> מול שרת מסוים שואל "מה <em>אתה</em> יודע?", בלי cache באמצע. התחל עם ה-trace, ושים לב מי שולח אותך לאן:</p>
<pre>$ dig +trace www.shop.example
.                   518400 IN NS  a.root-servers.net.      (13 root names)
;; Received 525 bytes from 10.0.0.2#53(10.0.0.2) in 3 ms

example.            172800 IN NS  a.nic.example.          (TLD servers)
;; Received 690 bytes from 198.41.0.4#53(a.root-servers.net) in 11 ms

shop.example.       172800 IN NS  ns-1234.awsdns-12.org.  (your delegation)
shop.example.       172800 IN NS  ns-567.awsdns-08.net.
;; Received 210 bytes from 192.0.2.53#53(a.nic.example) in 20 ms

www.shop.example.   300    IN A   203.0.113.10            (the answer, flag aa)
;; Received 62 bytes from 205.251.196.210#53(ns-1234.awsdns-12.org) in 34 ms
(trimmed; names and IPs vary)</pre>
<p>קרא את זה כארבע קפיצות: ה-root, ה-TLD, הספק שלך והתשובה. כל שורת "Received ... from" אומרת איזה שרת נתן את החלק הזה. שים לב ל-TTL של <strong>172800 שניות (48 שעות)</strong> על רשומות ה-NS של ה-delegation אצל ה-parent. בגלל זה החלפת ספק DNS לוקחת זמן, לא משנה איזה TTL הגדרת בתוך ה-zone שלך.</p>
<p>מסתתרת כאן חידה. אם <code>shop.example</code> מוגש על ידי <code>ns1.shop.example</code>, ה-resolver לא יכול למצוא את ns1 בלי לדעת כבר את ה-zone. ה-parent שובר את הלולאה הזאת עם <strong>glue records</strong>: הוא שולח את רשומת ה-A של ns1 ב-ADDITIONAL section. glue שגוי או ישן, למשל אחרי שהחלפת IP-ים לשרתי השמות שלך, הוא תקלה קלאסית של "חצי מה-resolvers נכשלים".</p>
<p>ועכשיו הדרך השנייה. שאל את ה-parent למי הוא מפנה, ואז שאל כל אחד מהשרתים שלך את אותה שאלה:</p>
<pre># Ask the parent what it delegates to (no recursion, no cache):
$ dig @a.gtld-servers.net github.com NS +norecurse +noall +authority
# Ask each of your authoritative servers directly - all must agree:
$ for ns in $(dig +short shop.example NS); do echo "$ns: $(dig @$ns www.shop.example A +short +norecurse)"; done</pre>
<p>כל השורות שהלולאה מדפיסה חייבות להראות אותה כתובת. אם אחת מהן שונה, מצאת שרת עם עותק ישן.</p>
<blockquote>💡 מהשטח: כשה-NS אצל ה-parent (ה-registrar) וה-NS בתוך ה-zone לא מסכימים, או ששרת שמות אחד מתוך ארבעה מגיש עותק ישן, מקבלים "lame delegation": משתמשים אקראיים נכשלים, לפי השרת שה-resolver שלהם בחר. הלולאה למעלה תופסת את זה בחמש שניות.</blockquote>
<p>אז השרתים ה-authoritative מסכימים, והקולגה שלך עדיין מקבל "לא קיים". הגיע הזמן להסתכל על ה-caches עצמם.</p>`
        )
      },
      {
        h: t("Three experiments: TTL, \"doesn't exist\" and the apex", "שלושה ניסויים: TTL, \"לא קיים\" וה-apex"),
        body: t(
`<p>You don't have to memorize the caching rules if you watch them happen. Here are three experiments, two minutes each.</p>
<p><strong>1. The TTL counts down in a cache.</strong> Query the same name twice against a recursive resolver, and you get <code>60</code> and then <code>47</code>. Query the authoritative server directly, and it's always <code>60</code>. If the number never moves, you're probably hitting the authoritative server, or a resolver that has just refreshed.</p>
<p><strong>2. "Doesn't exist" is cached too (RFC 2308).</strong> Ask for a name that hasn't been created yet, and look at the SOA that comes back:</p>
<pre>$ dig new-api.shop.example A
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NXDOMAIN, id: 7712
;; AUTHORITY SECTION:
shop.example.  900  IN  SOA  ns-1234.awsdns-12.org. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400</pre>
<p>The resolver caches this NXDOMAIN for min(SOA TTL, SOA minimum) = min(900, 86400) = <strong>900 s</strong>. Create the record now, and that resolver keeps saying "does not exist" for up to 15 minutes. This is what happened to your colleague, while your phone used another resolver that had never been asked. The fix is never to probe a name before you create it, or to keep the SOA TTL/minimum short (60-300 s) in zones where you create records often.</p>
<p><strong>3. A CNAME at the apex is refused.</strong> Try to create one and your provider will reject it. The apex <code>shop.example</code> must hold SOA and NS, and a CNAME says "this name is <em>only</em> an alias", so it can't share the name with anything. There are three ways out:</p>
<ul>
<li>Let the provider flatten it: Route 53 Alias, Cloudflare CNAME flattening, an Azure DNS alias record, or ALIAS/ANAME at others. In dig you see plain A records.</li>
<li>Use an HTTPS record in AliasMode at the apex (<code>shop.example. HTTPS 0 lb.cdn.example.</code>). Modern browsers use it, and older clients still need A/AAAA.</li>
<li>Redirect the apex to <code>www</code> from a static IP (an anycast edge or a tiny redirect service), and use a CNAME on <code>www</code> freely.</li>
</ul>
<blockquote>⚠️ Production tip: the TTL of an Alias record is the TTL of the target (60 s for an AWS load balancer), not something you choose. When you calculate failover time, use the TTL that dig actually shows.</blockquote>
<p>One person is left: the service that connects to the old IP although dig shows the new one.</p>`,
`<p>לא צריך לשנן את חוקי ה-caching אם רואים אותם קורים. הנה שלושה ניסויים, שתי דקות כל אחד.</p>
<p><strong>1. ה-TTL יורד בתוך cache.</strong> שאל פעמיים על אותו שם מול recursive resolver, ותקבל <code>60</code> ואז <code>47</code>. שאל את השרת ה-authoritative ישירות, ותמיד תקבל <code>60</code>. אם המספר אף פעם לא זז, כנראה שאתה מגיע ל-authoritative, או ל-resolver שבדיוק רענן.</p>
<p><strong>2. גם "לא קיים" נשמר ב-cache (RFC 2308).</strong> שאל על שם שעוד לא נוצר, והסתכל על ה-SOA שחוזר:</p>
<pre>$ dig new-api.shop.example A
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NXDOMAIN, id: 7712
;; AUTHORITY SECTION:
shop.example.  900  IN  SOA  ns-1234.awsdns-12.org. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400</pre>
<p>ה-resolver שומר את ה-NXDOMAIN הזה לפי המינימום בין ה-TTL של ה-SOA לבין שדה ה-minimum שלו: min(900, 86400), כלומר <strong>900 שניות</strong>. צור את הרשומה עכשיו, וה-resolver הזה ימשיך להגיד "לא קיים" עד רבע שעה. זה מה שקרה לקולגה שלך, ובינתיים הטלפון שלך השתמש ב-resolver אחר, שאף אחד לא שאל אותו קודם. הפתרון הוא לא לבדוק שם לפני שיצרת אותו, או להחזיק TTL ו-minimum קצרים ב-SOA (60-300 שניות) ב-zones שבהם יוצרים רשומות הרבה.</p>
<p><strong>3. CNAME ב-apex נדחה.</strong> נסה ליצור אחד, והספק שלך יסרב. ה-apex <code>shop.example</code> חייב להחזיק SOA ו-NS, ורשומת CNAME אומרת "השם הזה הוא <em>רק</em> כינוי", ולכן היא לא יכולה לחלוק את השם עם שום דבר. יש שלוש דרכים החוצה:</p>
<ul>
<li>לתת לספק לעשות flattening: ה-Alias של Route 53, ה-CNAME flattening של Cloudflare, רשומת alias ב-Azure DNS, או ALIAS/ANAME אצל אחרים. ב-dig רואים רשומות A רגילות.</li>
<li>להשתמש ברשומת HTTPS במצב AliasMode ב-apex (<code>shop.example. HTTPS 0 lb.cdn.example.</code>). דפדפנים מודרניים משתמשים בה, ו-clients ישנים עדיין צריכים A/AAAA.</li>
<li>לעשות redirect מה-apex ל-<code>www</code> מכתובת IP קבועה (edge של anycast או שירות redirect קטן), ואז להשתמש חופשי ב-CNAME על <code>www</code>.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ה-TTL של רשומת Alias הוא ה-TTL של היעד (60 שניות ל-load balancer של AWS), ולא משהו שאתה בוחר. כשאתה מחשב זמן failover, השתמש ב-TTL ש-dig באמת מראה.</blockquote>
<p>נשאר אחד: השירות שמתחבר ל-IP הישן למרות ש-dig מראה את החדש.</p>`
        )
      },
      {
        h: t("When dig is right and the app is wrong", "כש-dig צודק והאפליקציה טועה"),
        body: t(
`<p>dig talks DNS directly to one server. Your application doesn't. It calls <code>getaddrinfo()</code>, which reads <code>/etc/hosts</code>, follows <code>/etc/nsswitch.conf</code>, applies search domains and may go through systemd-resolved. When the two disagree, believe the app's view, and use a tool that takes the same path:</p>
<table>
<tr><th>Tool</th><th>Path it takes</th><th>Use it to</th></tr>
<tr><td><code>dig</code></td><td>Raw DNS to one server, ignores /etc/hosts and search domains</td><td>Inspect records, servers, flags, TTL</td></tr>
<tr><td><code>getent ahosts name</code></td><td>Same libc path as your app (hosts file, nsswitch, search, resolver)</td><td>See what the app will get</td></tr>
<tr><td><code>resolvectl query name</code></td><td>systemd-resolved, including per-interface DNS (VPN!)</td><td>Debug laptops and VMs with split DNS over VPN</td></tr>
<tr><td><code>nslookup</code></td><td>Its own resolver logic, different from both</td><td>Windows boxes; don't trust it for fine details</td></tr>
</table>
<blockquote>💡 Real world: a developer on VPN says "dig gives the right IP but my service connects to the wrong one". <code>getent ahosts</code> shows a stale line in <code>/etc/hosts</code> from a test six months ago. dig was never going to see it.</blockquote>
<p>Sometimes even dig gives two answers, and both are correct. With <strong>split-horizon</strong> DNS the same name answers differently inside and outside. In AWS, a private hosted zone attached to the VPC wins over the public zone for that VPC's resolver (VPC CIDR +2, or 169.254.169.253). So always compare both views:</p>
<pre>$ dig @169.254.169.253 db.shop.example +short     # inside the VPC
10.20.3.14
$ dig @1.1.1.1 db.shop.example +short             # the internet's view
(empty: NXDOMAIN - good, the DB name is not public)

# DNS over HTTPS, no dig needed:
$ curl -s -H 'accept: application/dns-json' \\
  'https://cloudflare-dns.com/dns-query?name=shop.example&amp;type=A'</pre>
<p>Inside there's a private address, and outside there's nothing, which is exactly what you want for a database. The last command asks over HTTPS, and it helps on a machine without dig or on a network that interferes with port 53.</p>
<p><strong>DNSSEC</strong>, which caused the office's SERVFAIL, fits in one paragraph. Records are signed (RRSIG) with the zone key (DNSKEY), and the parent holds a hash of that key (DS), so a validating resolver can prove that the answer wasn't forged. dig shows <code>ad</code> in the flags when validation succeeded, and SERVFAIL when it failed. DNSSEC doesn't encrypt anything. DoT (port 853) and DoH (HTTPS) do.</p>
<p>Now all four people have an explanation: a cached NXDOMAIN, a fresh resolver, a validation failure, and a line in <code>/etc/hosts</code>. When you get the next ticket, ask three things before you touch a record: which server answered, what is the status, and what does <code>getent</code> say.</p>
<p>The operational rules (managed signing, removing DS before a migration) are in <a href="#/lesson/net-dns-operations">DNS operations</a>. To see how a provider can give a different answer to each user on purpose, continue with <a href="#/lesson/traffic-managers-compared">traffic managers compared</a>.</p>`,
`<p>dig מדבר DNS ישירות עם שרת אחד. האפליקציה שלך לא. היא קוראת ל-<code>getaddrinfo()</code>, שקורא את <code>/etc/hosts</code>, הולך לפי <code>/etc/nsswitch.conf</code>, מוסיף search domains ויכול לעבור דרך systemd-resolved. כשהשניים לא מסכימים, האמן למה שהאפליקציה רואה, והשתמש בכלי שהולך באותו מסלול:</p>
<table>
<tr><th>כלי</th><th>המסלול שלו</th><th>משתמשים בו כדי</th></tr>
<tr><td><code>dig</code></td><td>DNS גולמי לשרת אחד, מתעלם מ-/etc/hosts ומ-search domains</td><td>לבדוק רשומות, שרתים, flags ו-TTL</td></tr>
<tr><td><code>getent ahosts name</code></td><td>אותו מסלול libc כמו האפליקציה (קובץ hosts, nsswitch, search, resolver)</td><td>לראות מה האפליקציה תקבל</td></tr>
<tr><td><code>resolvectl query name</code></td><td>systemd-resolved, כולל DNS לכל interface (VPN!)</td><td>לדבג מחשבים ו-VMs עם split DNS דרך VPN</td></tr>
<tr><td><code>nslookup</code></td><td>לוגיקת resolver משלו, שונה משניהם</td><td>מכונות Windows; לא לסמוך עליו בפרטים העדינים</td></tr>
</table>
<blockquote>💡 מהשטח: מפתח שמחובר ל-VPN אומר "dig נותן את ה-IP הנכון אבל השירות שלי מתחבר ל-IP אחר". הפקודה <code>getent ahosts</code> מראה שורה ישנה ב-<code>/etc/hosts</code> מבדיקה של לפני חצי שנה. dig אף פעם לא היה רואה אותה.</blockquote>
<p>לפעמים גם dig עצמו נותן שתי תשובות, ושתיהן נכונות. ב-<strong>split-horizon</strong> DNS אותו שם עונה אחרת מבפנים ומבחוץ. ב-AWS, private hosted zone שמחובר ל-VPC גובר על ה-zone הציבורי מבחינת ה-resolver של אותו VPC (כתובת ה-CIDR של ה-VPC ועוד 2, או 169.254.169.253). לכן השווה תמיד את שתי התצוגות:</p>
<pre>$ dig @169.254.169.253 db.shop.example +short     # inside the VPC
10.20.3.14
$ dig @1.1.1.1 db.shop.example +short             # the internet's view
(empty: NXDOMAIN - good, the DB name is not public)

# DNS over HTTPS, no dig needed:
$ curl -s -H 'accept: application/dns-json' \\
  'https://cloudflare-dns.com/dns-query?name=shop.example&amp;type=A'</pre>
<p>מבפנים יש כתובת פרטית, ומבחוץ אין כלום, וזה בדיוק מה שרוצים לדאטהבייס. הפקודה האחרונה שואלת דרך HTTPS, והיא עוזרת במכונה בלי dig או ברשת שמתערבת ב-port 53.</p>
<p><strong>DNSSEC</strong>, שגרם ל-SERVFAIL של המשרד, נכנס בפסקה אחת. הרשומות חתומות (RRSIG) במפתח של ה-zone (DNSKEY), וה-parent מחזיק hash של המפתח (DS), וכך resolver שמאמת יכול להוכיח שהתשובה לא זויפה. ב-dig רואים <code>ad</code> ב-flags כשהאימות הצליח, ו-SERVFAIL כשהוא נכשל. DNSSEC לא מצפין כלום. את זה עושים DoT (port 853) ו-DoH (HTTPS).</p>
<p>עכשיו לכל ארבעת האנשים יש הסבר: NXDOMAIN ששמור ב-cache, resolver שעוד לא נשאל, אימות שנכשל, ושורה ב-<code>/etc/hosts</code>. כשיגיע הטיקט הבא, שאל שלושה דברים לפני שאתה נוגע ברשומה: איזה שרת ענה, מה ה-status, ומה אומר <code>getent</code>.</p>
<p>הכללים התפעוליים (חתימה מנוהלת, הסרת DS לפני מיגרציה) נמצאים בשיעור על <a href="#/lesson/net-dns-operations">תפעול DNS</a>. כדי לראות איך ספק נותן בכוונה תשובה אחרת לכל משתמש, המשך אל <a href="#/lesson/traffic-managers-compared">השוואת traffic managers</a>.</p>`
        )
      }
    ],
    diagram: `dig name             -> one DNS server, raw answer (status, flags, TTL, SERVER)
dig +trace name      -> root -> TLD -> your NS -> answer (aa)   [no cache]
dig @ns name +norec  -> "what do YOU know?"                     [no cache]
getent ahosts name   -> /etc/hosts -> nsswitch -> search -> resolver  [= what the app sees]

status: NOERROR (+answer) | NODATA (NOERROR, 0 answers) | NXDOMAIN | SERVFAIL | REFUSED`,
    handsOn: [
      { cmd: "dig github.com A +noall +comments +answer", what: t("Show only the header, flags and answer. Find status, the aa/ad flags and the TTL.", "להציג רק את ה-header, ה-flags והתשובה. למצוא את ה-status, את ה-flags aa/ad ואת ה-TTL.") },
      { cmd: "dig +trace www.wikipedia.org | grep -E 'NS|Received|IN A'", what: t("Walk root, TLD and authoritative yourself; note the 172800 TTL on delegations.", "ללכת בעצמך על root, TLD ו-authoritative; לשים לב ל-TTL של 172800 על ה-delegations.") },
      { cmd: "dig surely-not-here-12345.github.com A | grep -A1 -E 'status|AUTHORITY'", what: t("Get an NXDOMAIN and read the SOA that sets how long it is cached.", "לקבל NXDOMAIN ולקרוא את ה-SOA שקובע כמה זמן הוא נשמר ב-cache.") },
      { cmd: "dig cloudflare.com HTTPS +short; dig _xmpp-server._tcp.jabber.org SRV +short; dig -x 1.1.1.1 +short", what: t("Query the less common types: HTTPS (alpn, hints), SRV (priority weight port target) and PTR.", "לשאול את הסוגים הפחות נפוצים: HTTPS (alpn ורמזים), SRV (priority weight port target) ו-PTR.") },
      { cmd: "getent ahosts localhost; dig localhost +short", what: t("See that the app path (getent) and dig give different answers for the same name.", "לראות שהמסלול של האפליקציה (getent) ו-dig נותנים תשובות שונות לאותו שם.") }
    ],
    mnemonic: t(
      "\"Status, Flags, TTL, Server\" - read them in that order, every time. And: dig shows DNS, getent shows the truth your app lives in.",
      "\"Status, Flags, TTL, Server\" - קוראים בסדר הזה, כל פעם. ועוד אחד: dig מראה DNS, getent מראה את האמת שהאפליקציה שלך חיה בה."
    ),
    pitfalls: [
      t("Reading only the ANSWER section: NOERROR with zero answers (NODATA) and NXDOMAIN look the same with +short (empty), but mean very different things.", "לקרוא רק את ה-ANSWER: עם +short גם NOERROR בלי תשובות (NODATA) וגם NXDOMAIN נראים ריקים, אבל המשמעות שלהם שונה לגמרי."),
      t("Testing a new record before creating it, which caches NXDOMAIN for the SOA negative TTL (often 15 min to 1 h).", "לבדוק רשומה חדשה לפני שיצרת אותה, וכך לשמור NXDOMAIN ב-cache לפי ה-negative TTL של ה-SOA (הרבה פעמים בין רבע שעה לשעה)."),
      t("Debugging an app with dig only: dig ignores /etc/hosts, search domains and per-interface DNS, so it can show the right answer while the app gets the wrong one.", "לדבג אפליקציה רק עם dig: הוא מתעלם מ-/etc/hosts, מ-search domains ומ-DNS לכל interface, אז הוא יכול להראות את התשובה הנכונה בזמן שהאפליקציה מקבלת את הלא נכונה."),
      t("Adding a second SPF TXT record or a CAA that does not list your CA: both break things weeks later, not at the moment of the change.", "להוסיף רשומת SPF שנייה, או CAA שלא כוללת את ה-CA שלך: שתיהן שוברות דברים שבועות אחר כך, לא ברגע השינוי.")
    ],
    interview: [
      {
        q: t("A user says the site doesn't resolve. What does each status code (NXDOMAIN, SERVFAIL, REFUSED, NOERROR with no answer) point to?", "משתמש אומר שהאתר לא עושה resolve. על מה מצביע כל status (NXDOMAIN, SERVFAIL, REFUSED, NOERROR בלי תשובה)?"),
        a: t("NXDOMAIN: the name doesn't exist at the authoritative - wrong name, record deleted, or a cached negative answer from before it was created. SERVFAIL: the resolver couldn't get a trustworthy answer - authoritative servers unreachable, broken delegation, or DNSSEC validation failure (check with +cd: if it works with checking disabled, it's DNSSEC). REFUSED: you asked a server that won't serve you - wrong resolver or an ACL. NOERROR with no answer: the name exists but not that type, e.g. AAAA missing - usually harmless, unless the client only does IPv6.", "NXDOMAIN: השם לא קיים אצל ה-authoritative - שם שגוי, רשומה שנמחקה, או תשובה שלילית מה-cache מלפני שהשם נוצר. SERVFAIL: ה-resolver לא הצליח להשיג תשובה אמינה - שרתי ה-authoritative לא זמינים, delegation שבור, או כשל באימות DNSSEC (בודקים עם +cd: אם זה עובד כשהבדיקה כבויה, זה DNSSEC). REFUSED: שאלת שרת שלא מוכן לשרת אותך - resolver לא נכון או ACL. NOERROR בלי תשובה: השם קיים אבל לא מהסוג הזה, למשל אין AAAA - בדרך כלל לא מזיק, אלא אם ה-client עובד רק ב-IPv6.")
      },
      {
        q: t("How do you prove whether a wrong answer comes from a cache or from the authoritative servers?", "איך מוכיחים אם תשובה שגויה מגיעה מ-cache או מהשרתים ה-authoritative?"),
        a: t("Get the delegation from the parent (dig @parent-tld name NS +norecurse), then query each listed authoritative server directly with +norecurse. If they all return the right value and have the aa flag, the authoritative side is fine and the wrong answer is cached somewhere - compare TTLs on the recursive resolver to estimate when it expires. If one authoritative server disagrees, it's a sync or lame-delegation problem. If the parent lists different NS than the zone, you are editing the wrong provider.", "לוקחים את ה-delegation מה-parent (dig @parent-tld name NS +norecurse), ואז שואלים כל שרת authoritative ברשימה ישירות עם +norecurse. אם כולם מחזירים את הערך הנכון עם flag aa, הצד ה-authoritative תקין והתשובה השגויה יושבת באיזה cache - משווים את ה-TTL ב-recursive resolver כדי להעריך מתי היא תפוג. אם שרת authoritative אחד לא מסכים, זו בעיית סנכרון או lame delegation. אם ה-parent מציג NS שונים מאלה שב-zone, אתה עורך אצל הספק הלא נכון.")
      }
    ],
    quiz: [
      {
        q: t("dig returns status NOERROR, ANSWER: 0, and an SOA in the AUTHORITY section. What does it mean?", "dig מחזיר status NOERROR, ANSWER: 0, ו-SOA ב-AUTHORITY. מה זה אומר?"),
        options: [
          t("The name does not exist", "השם לא קיים"),
          t("The name exists, but has no record of the requested type", "השם קיים, אבל אין לו רשומה מהסוג שביקשת"),
          t("The resolver failed DNSSEC validation", "ה-resolver נכשל באימות DNSSEC"),
          t("The answer was truncated and must be retried over TCP", "התשובה נחתכה וצריך לנסות שוב ב-TCP")
        ],
        answer: 1,
        explain: t("That is NODATA. A missing name would be NXDOMAIN, a validation failure SERVFAIL, truncation the tc flag. The SOA tells resolvers how long to cache the empty answer.", "זה NODATA. שם שלא קיים היה מחזיר NXDOMAIN, כשל אימות היה SERVFAIL, וחיתוך מסומן ב-flag tc. ה-SOA אומר ל-resolvers כמה זמן לשמור את התשובה הריקה."),
      },
      {
        q: t("You created api.shop.example 2 minutes ago, but your resolver still returns NXDOMAIN. The SOA is '... 1 7200 900 1209600 86400' with TTL 900. Most likely cause?", "יצרת את api.shop.example לפני 2 דקות, אבל ה-resolver עדיין מחזיר NXDOMAIN. ה-SOA הוא '... 1 7200 900 1209600 86400' עם TTL של 900. מה הסיבה הסבירה?"),
        options: [
          t("Records take 24 hours to propagate to root servers", "לוקח 24 שעות להפיץ רשומות ל-root servers"),
          t("The negative answer from an earlier query is cached for up to 900 s", "תשובה שלילית משאילתה קודמת שמורה ב-cache עד 900 שניות"),
          t("The SOA refresh of 7200 s delays every new record by 2 hours", "ה-refresh של ה-SOA (7200 שניות) מעכב כל רשומה חדשה בשעתיים"),
          t("NXDOMAIN is cached for the SOA expire value, 14 days", "NXDOMAIN נשמר לפי ערך ה-expire של ה-SOA, 14 יום")
        ],
        answer: 1,
        explain: t("RFC 2308: the negative TTL is min(SOA TTL, SOA minimum) = 900 s. Refresh/expire are for secondary servers syncing the zone, and nothing propagates through the root.", "לפי RFC 2308, ה-negative TTL הוא המינימום בין ה-TTL של ה-SOA לבין ה-minimum, כלומר 900 שניות. refresh ו-expire נועדו לשרתים משניים שמסנכרנים את ה-zone, ושום דבר לא 'מתפשט' דרך ה-root."),
      },
      {
        q: t("dig shows the right IP but your service still connects to an old IP. Which command shows what the service itself resolves?", "dig מראה את ה-IP הנכון אבל השירות שלך עדיין מתחבר ל-IP ישן. איזו פקודה מראה מה השירות עצמו מקבל?"),
        options: [
          t("dig +trace name", "dig +trace name"),
          t("getent ahosts name", "getent ahosts name"),
          t("dig @8.8.8.8 name", "dig @8.8.8.8 name"),
          t("whois name", "whois name")
        ],
        answer: 1,
        explain: t("getent uses the same libc path as the app: /etc/hosts, nsswitch, search domains and the configured resolver. The dig variants only talk raw DNS, and whois is registrar data.", "getent עובר באותו מסלול libc כמו האפליקציה: /etc/hosts, nsswitch, search domains וה-resolver המוגדר. הגרסאות של dig מדברות רק DNS גולמי, ו-whois זה מידע של ה-registrar."),
      },
      {
        q: t("Why does a CNAME at the zone apex break DNS?", "למה CNAME ב-apex של ה-zone שובר את ה-DNS?"),
        options: [
          t("CNAME records can't point to another zone", "רשומות CNAME לא יכולות להצביע ל-zone אחר"),
          t("The apex must hold SOA and NS, and a CNAME can't coexist with any other record", "ה-apex חייב להחזיק SOA ו-NS, ו-CNAME לא יכול לחיות לצד שום רשומה אחרת"),
          t("CNAME TTLs are ignored at the apex", "ה-TTL של CNAME נזרק ב-apex"),
          t("Browsers refuse to follow CNAMEs for bare domains", "דפדפנים מסרבים לעקוב אחרי CNAME בדומיין בלי www")
        ],
        answer: 1,
        explain: t("A CNAME means 'this name is only an alias'. The apex must also carry SOA and NS, so it is a conflict. Use ALIAS/flattening, an HTTPS AliasMode record, or redirect to www.", "CNAME אומר 'השם הזה הוא רק כינוי'. ה-apex חייב לשאת גם SOA ו-NS, ולכן יש סתירה. משתמשים ב-ALIAS או flattening, ברשומת HTTPS במצב AliasMode, או ב-redirect ל-www."),
      }
    ],
    related: ["net-dns", "net-dns-operations", "net-troubleshooting", "k8s-networking-cni", "traffic-managers-compared"]
  });

  /* ------------------------------------------------ traffic-managers-compared */
  L.push({
    id: "traffic-managers-compared",
    track: "networking",
    order: 101,
    icon: "🚦",
    level: 3,
    minutes: 21,
    title: t("DNS traffic managers compared: Route 53, Traffic Manager, Cloud DNS, Cloudflare, NS1", "השוואת traffic managers מבוססי DNS: Route 53, Traffic Manager, Cloud DNS, Cloudflare, NS1"),
    tldr: t(
      "A DNS traffic manager is an authoritative name server that computes a different answer per query from the resolver's IP (or ECS subnet), health checks and your policy. Route 53, Azure Traffic Manager, Cloud DNS routing policies, Cloudflare DNS-only LB, NS1 and Akamai GTM all work this way and all inherit DNS caching. Anycast front doors (Azure Front Door, GCP global LB, Cloudflare proxied) decide per connection instead. Learn each vendor's policy names, health-check timings and fail-open rule.",
      "traffic manager מבוסס DNS הוא name server מסוג authoritative שמחשב תשובה שונה לכל שאילתה, לפי ה-IP של ה-resolver (או ה-subnet ב-ECS), ה-health checks וה-policy שלך. Route 53, Azure Traffic Manager, ה-routing policies של Cloud DNS, ה-LB של Cloudflare במצב DNS-only, NS1 ו-Akamai GTM עובדים כולם ככה, וכולם יורשים את ה-caching של DNS. ה-front doors של anycast (Azure Front Door, ה-LB הגלובלי של GCP, Cloudflare במצב proxied) מחליטים לכל חיבור. תלמד אצל כל ספק את שמות ה-policies, את התזמונים של ה-health checks ואת חוק ה-fail-open."
    ),
    intro: t(
`<p>Your shop runs in two regions, and somebody asks for "a load balancer above the load balancers". The architect from the AWS team says Route 53. The one from the Azure team says Traffic Manager, or perhaps Front Door. A third person has used Cloudflare for years. They all use the words "routing" and "failover", and they don't mean the same thing.</p>
<p>The first question isn't which vendor. It's whether the decision is made when a name is resolved, or when a request arrives. In this lesson we'll make that distinction clear, and then go through the products of each vendor: how they name their policies, how fast they detect a failure, and what they do when everything looks dead. At the end there's one table to choose from.</p>`,
`<p>החנות שלך רצה בשני regions, ומישהו מבקש "load balancer מעל ה-load balancers". הארכיטקט של צוות AWS אומר Route 53. זה של צוות Azure אומר Traffic Manager, או אולי Front Door. אדם שלישי עובד עם Cloudflare כבר שנים. כולם משתמשים במילים "routing" ו-"failover", ולא מתכוונים לאותו דבר.</p>
<p>השאלה הראשונה היא לא איזה ספק. השאלה היא אם ההחלטה מתקבלת כשעושים resolve לשם, או כשמגיעה בקשה. בשיעור הזה נעשה סדר בהבחנה הזאת, ואז נעבור על המוצרים של כל ספק: איך הוא קורא ל-policies, כמה מהר הוא מזהה תקלה, ומה הוא עושה כשהכול נראה מת. בסוף תחכה לך טבלה אחת לבחירה.</p>`
    ),
    analogy: t(
      "A DNS traffic manager is an information desk that hands out printed maps: it looks at which town you came from, checks a board of which gates are open, and hands you a map to one gate. Once you have the map, it has no further say - you will walk to that gate even if it closes. An anycast front door is the steward standing at the single entrance who walks every visitor to an open gate on the spot.",
      "traffic manager מבוסס DNS הוא דלפק מודיעין שמחלק מפות מודפסות: הוא מסתכל מאיזו עיר הגעת, בודק על הלוח אילו שערים פתוחים, ונותן לך מפה לשער אחד. ברגע שיש לך מפה, אין לו יותר מה להגיד - תלך לשער הזה גם אם הוא נסגר. front door של anycast הוא הסדרן שעומד בכניסה היחידה ומוביל כל מבקר לשער פתוח באותו רגע."
    ),
    sections: [
      {
        h: t("No traffic passes through a DNS traffic manager", "שום תעבורה לא עוברת דרך traffic manager מבוסס DNS"),
        body: t(
`<p>The name is misleading. A DNS traffic manager never sees your traffic. It only answers DNS queries, so every decision it makes is per <strong>resolver query</strong>, and that decision is then cached for the TTL. For each query it goes through four steps:</p>
<ol>
<li><strong>Who is asking?</strong> It sees the source IP of the recursive resolver, or the client's subnet if the resolver sends EDNS Client Subnet (ECS, usually a /24). Google Public DNS sends ECS. Cloudflare 1.1.1.1 deliberately doesn't, for privacy, so geo and latency policies see Cloudflare's PoP and not the user.</li>
<li><strong>What does the policy say?</strong> Geolocation, latency, weighted, failover or subnet/IP-based, often nested inside each other.</li>
<li><strong>Who is healthy?</strong> Endpoints whose health check fails are dropped. If <em>everything</em> is unhealthy, most vendors <strong>fail open</strong> and return them all anyway.</li>
<li><strong>The answer</strong>: A/AAAA records or a CNAME to the endpoint, with a TTL (typically 30-60 s).</li>
</ol>
<p>The alternative is an anycast front door, a proxy that receives the connections itself. The two solve similar problems in very different ways:</p>
<table>
<tr><th></th><th>DNS-based traffic manager</th><th>Anycast front door (L4/L7 proxy)</th></tr>
<tr><td>Decision unit</td><td>One resolver's cache, for TTL seconds</td><td>Each connection or request</td></tr>
<tr><td>Failover speed</td><td>Detection + TTL + client caches: minutes, with a tail</td><td>Seconds</td></tr>
<tr><td>Protocols</td><td>Anything that resolves a name (HTTP, SMTP, MQTT, game UDP)</td><td>Mostly HTTP(S); L4 options exist (Global Accelerator, Cloudflare Spectrum)</td></tr>
<tr><td>Sees the request?</td><td>No - only the query name and resolver IP</td><td>Yes - path, headers, cookies, WAF</td></tr>
<tr><td>Cost and lock-in</td><td>Cents per million queries plus health checks; easy to swap</td><td>Per GB and per request; your edge becomes the vendor</td></tr>
<tr><td>Examples</td><td>Route 53, Azure Traffic Manager, Cloud DNS policies, Cloudflare DNS-only LB, NS1, Akamai GTM</td><td>Azure Front Door, GCP global external Application LB, Cloudflare proxied LB, AWS Global Accelerator, CloudFront</td></tr>
</table>
<p>The row to remember is the failover speed. With DNS you wait for caches that you don't control. With a proxy, the vendor moves the next request by itself.</p>
<blockquote>💡 Real world: the wider view of "which layer decides what" (DNS, anycast, CDN, regional LB, mesh) is in the <a href="#/lesson/plan-global-traffic">Global Traffic Management</a> lesson. Here we zoom into the DNS layer: what each vendor calls things, and the exact knobs.</blockquote>
<p>We'll start with the vendor that has the longest list of policies.</p>`,
`<p>השם מטעה. traffic manager מבוסס DNS אף פעם לא רואה את התעבורה שלך. הוא רק עונה על שאילתות DNS, ולכן כל החלטה שלו היא לכל <strong>שאילתה של resolver</strong>, ואז היא נשמרת ב-cache למשך ה-TTL. בכל שאילתה הוא עובר ארבעה שלבים:</p>
<ol>
<li><strong>מי שואל?</strong> הוא רואה את ה-IP של ה-recursive resolver, או את ה-subnet של ה-client אם ה-resolver שולח EDNS Client Subnet (ECS, בדרך כלל /24). Google Public DNS שולח ECS. Cloudflare 1.1.1.1 בכוונה לא שולח, בגלל פרטיות, ולכן policies של geo ו-latency רואים את ה-PoP של Cloudflare ולא את המשתמש.</li>
<li><strong>מה אומרת ה-policy?</strong> geolocation, latency, weighted, failover או subnet/IP-based, הרבה פעמים אחת בתוך השנייה.</li>
<li><strong>מי בריא?</strong> endpoints שה-health check שלהם נכשל יורדים מהרשימה. אם <em>הכול</em> לא בריא, רוב הספקים עושים <strong>fail open</strong> ומחזירים את כולם בכל זאת.</li>
<li><strong>התשובה</strong>: רשומות A/AAAA או CNAME ל-endpoint, עם TTL (בדרך כלל 30-60 שניות).</li>
</ol>
<p>החלופה היא front door של anycast, כלומר proxy שמקבל את החיבורים בעצמו. שניהם פותרים בעיות דומות בדרכים שונות מאוד:</p>
<table>
<tr><th></th><th>traffic manager מבוסס DNS</th><th>front door של anycast (proxy ב-L4/L7)</th></tr>
<tr><td>יחידת ההחלטה</td><td>ה-cache של resolver אחד, למשך TTL שניות</td><td>כל חיבור או בקשה</td></tr>
<tr><td>מהירות failover</td><td>זיהוי, ועוד TTL, ועוד caches בצד ה-client: דקות, עם זנב</td><td>שניות</td></tr>
<tr><td>פרוטוקולים</td><td>כל מה שעושה resolve לשם (HTTP, SMTP, MQTT, UDP של משחקים)</td><td>בעיקר HTTP(S); יש אפשרויות L4 (Global Accelerator, Cloudflare Spectrum)</td></tr>
<tr><td>רואה את הבקשה?</td><td>לא - רק את השם בשאילתה ואת ה-IP של ה-resolver</td><td>כן - path, headers, cookies, WAF</td></tr>
<tr><td>עלות ו-lock-in</td><td>סנטים למיליון שאילתות ועוד health checks; קל להחליף</td><td>לפי GB ולפי בקשה; ה-edge שלך הופך להיות הספק</td></tr>
<tr><td>דוגמאות</td><td>Route 53, Azure Traffic Manager, Cloud DNS policies, Cloudflare DNS-only LB, NS1, Akamai GTM</td><td>Azure Front Door, GCP global external Application LB, Cloudflare proxied LB, AWS Global Accelerator, CloudFront</td></tr>
</table>
<p>השורה שכדאי לזכור היא מהירות ה-failover. ב-DNS מחכים ל-caches שלא בשליטתך. ב-proxy, הספק מעביר בעצמו את הבקשה הבאה.</p>
<blockquote>💡 מהשטח: התמונה הרחבה של "איזו שכבה מחליטה מה" (DNS, anycast, CDN, LB אזורי, mesh) נמצאת בשיעור על <a href="#/lesson/plan-global-traffic">ניהול תעבורה גלובלי</a>. כאן נעשה zoom על שכבת ה-DNS: איך כל ספק קורא לדברים, ומה בדיוק הכפתורים.</blockquote>
<p>נתחיל בספק שיש לו רשימת ה-policies הארוכה ביותר.</p>`
        )
      },
      {
        h: t("AWS Route 53: nine policies on ordinary records", "AWS Route 53: תשע policies על רשומות רגילות"),
        body: t(
`<p>Route 53 has no separate "traffic manager" object. The routing policy is attached to each <em>record set</em>, and records with the same name and type, told apart by a <code>SetIdentifier</code>, form one decision. These are the policies:</p>
<table>
<tr><th>Policy</th><th>Answers with</th><th>Typical use</th></tr>
<tr><td>Simple</td><td>All values, no health checks</td><td>One resource</td></tr>
<tr><td>Failover</td><td>PRIMARY while healthy, else SECONDARY</td><td>Active-passive DR</td></tr>
<tr><td>Weighted</td><td>Random pick by weight (0-255)</td><td>Canary 95/5, draining a region to 0</td></tr>
<tr><td>Latency</td><td>The AWS Region with lowest measured latency from the resolver</td><td>Active-active multi-region</td></tr>
<tr><td>Geolocation</td><td>By continent, country or US state; needs a Default record</td><td>Data residency, legal</td></tr>
<tr><td>Geoproximity</td><td>By distance, with a bias to grow or shrink a region's area</td><td>Shifting load gradually</td></tr>
<tr><td>IP-based</td><td>By CIDR collections you upload (resolver or ECS IP)</td><td>"This ISP or our office goes to X"</td></tr>
<tr><td>Multivalue answer</td><td>Up to 8 healthy records at random</td><td>Simple client-side spread with health</td></tr>
<tr><td>AZ-affinity</td><td>A resource in the same AZ/Region as the query, with fallback</td><td>Private zones, keep traffic in-AZ</td></tr>
</table>
<p>A policy is worth only as much as its <strong>health checks</strong>. They run every 30 s (standard) or 10 s (fast), with a failure threshold of 1-10 (default 3). Checkers in several AWS regions probe independently, and the endpoint is healthy if <strong>more than 18%</strong> of them say so. An HTTP(S) check needs a TCP connection within 4 s and a 2xx/3xx within 2 s after connecting. HTTPS checks <strong>do not validate the certificate</strong>, so an expired one won't trigger a failover.</p>
<p>You can also check something better than one endpoint. A <em>calculated</em> check is healthy if N of up to 255 children are healthy. A <em>CloudWatch alarm</em> check fails a region on its error rate and not on a ping. And with Alias records, <code>EvaluateTargetHealth</code> reuses the load balancer's own target health.</p>
<p>Here is a weighted canary. Two records share one name, and differ in the <code>SetIdentifier</code>, the weight and the target:</p>
<pre># Weighted canary: 95% to blue, 5% to green
aws route53 change-resource-record-sets --hosted-zone-id Z0123 --change-batch '{
 "Changes": [
  {"Action":"UPSERT","ResourceRecordSet":{"Name":"api.shop.example","Type":"A",
   "SetIdentifier":"blue","Weight":95,"HealthCheckId":"hc-blue",
   "AliasTarget":{"HostedZoneId":"Z32O12XQLNTSW2","DNSName":"blue-alb.eu-west-1.elb.amazonaws.com","EvaluateTargetHealth":true}}},
  {"Action":"UPSERT","ResourceRecordSet":{"Name":"api.shop.example","Type":"A",
   "SetIdentifier":"green","Weight":5,"HealthCheckId":"hc-green",
   "AliasTarget":{"HostedZoneId":"Z32O12XQLNTSW2","DNSName":"green-alb.eu-west-1.elb.amazonaws.com","EvaluateTargetHealth":true}}}
 ]}'</pre>
<p>To roll back, you run the same command with the weights 100 and 0. Notice that this command changes records, which leads to an important warning.</p>
<blockquote>⚠️ Production tip: Route 53's data plane (answering queries, evaluating health) is globally distributed, but its control plane (changing records) lives in us-east-1. A failover plan that depends on <em>editing</em> records during a us-east-1 incident is fragile. Create the records in advance, and let health checks (or ARC routing controls) switch between them.</blockquote>
<p>On AWS the DNS service does it all. Azure splits the job between two products.</p>`,
`<p>ב-Route 53 אין אובייקט נפרד של "traffic manager". ה-routing policy מוצמדת לכל <em>record set</em>, ורשומות עם אותו שם ואותו סוג, שנבדלות ב-<code>SetIdentifier</code>, יוצרות החלטה אחת. אלה ה-policies:</p>
<table>
<tr><th>Policy</th><th>עונה עם</th><th>שימוש טיפוסי</th></tr>
<tr><td>Simple</td><td>כל הערכים, בלי health checks</td><td>משאב אחד</td></tr>
<tr><td>Failover</td><td>PRIMARY כל עוד הוא בריא, אחרת SECONDARY</td><td>DR של active-passive</td></tr>
<tr><td>Weighted</td><td>בחירה אקראית לפי משקל (0-255)</td><td>Canary של 95/5, ריקון region עד 0</td></tr>
<tr><td>Latency</td><td>ה-Region של AWS עם ה-latency הנמדד הנמוך ביותר מה-resolver</td><td>Active-active בכמה regions</td></tr>
<tr><td>Geolocation</td><td>לפי יבשת, מדינה או מדינה בארה"ב; צריך רשומת Default</td><td>Data residency, דרישות חוקיות</td></tr>
<tr><td>Geoproximity</td><td>לפי מרחק, עם bias שמגדיל או מקטין את השטח של region</td><td>להעביר עומס בהדרגה</td></tr>
<tr><td>IP-based</td><td>לפי CIDR collections שאתה מעלה (IP של ה-resolver או ה-ECS)</td><td>"ספק האינטרנט הזה או המשרד שלנו הולכים ל-X"</td></tr>
<tr><td>Multivalue answer</td><td>עד 8 רשומות בריאות באקראי</td><td>פיזור פשוט בצד ה-client, עם בדיקת בריאות</td></tr>
<tr><td>AZ-affinity</td><td>משאב באותו AZ או Region של השאילתה, עם fallback</td><td>Private zones, להשאיר traffic בתוך ה-AZ</td></tr>
</table>
<p>ה-policy שווה רק כמו ה-<strong>health checks</strong> שלה. הם רצים כל 30 שניות (standard) או 10 שניות (fast), עם failure threshold בין 1 ל-10 (ברירת מחדל 3). checkers בכמה regions של AWS בודקים בנפרד, וה-endpoint נחשב בריא אם <strong>יותר מ-18%</strong> מהם אומרים שכן. בדיקת HTTP(S) צריכה חיבור TCP תוך 4 שניות ו-2xx/3xx תוך 2 שניות אחרי החיבור. בדיקות HTTPS <strong>לא מאמתות את התעודה</strong>, ולכן תעודה שפגה לא תפעיל failover.</p>
<p>אפשר גם לבדוק משהו טוב יותר מ-endpoint אחד. בדיקת <em>calculated</em> בריאה אם N מתוך עד 255 ילדים בריאים. בדיקה על <em>CloudWatch alarm</em> מפילה region לפי ה-error rate שלו ולא לפי ping. וברשומות Alias, <code>EvaluateTargetHealth</code> משתמש בבריאות ה-targets של ה-load balancer עצמו.</p>
<p>הנה weighted canary. שתי רשומות חולקות שם אחד, ונבדלות ב-<code>SetIdentifier</code>, במשקל וביעד:</p>
<pre># Weighted canary: 95% to blue, 5% to green
aws route53 change-resource-record-sets --hosted-zone-id Z0123 --change-batch '{
 "Changes": [
  {"Action":"UPSERT","ResourceRecordSet":{"Name":"api.shop.example","Type":"A",
   "SetIdentifier":"blue","Weight":95,"HealthCheckId":"hc-blue",
   "AliasTarget":{"HostedZoneId":"Z32O12XQLNTSW2","DNSName":"blue-alb.eu-west-1.elb.amazonaws.com","EvaluateTargetHealth":true}}},
  {"Action":"UPSERT","ResourceRecordSet":{"Name":"api.shop.example","Type":"A",
   "SetIdentifier":"green","Weight":5,"HealthCheckId":"hc-green",
   "AliasTarget":{"HostedZoneId":"Z32O12XQLNTSW2","DNSName":"green-alb.eu-west-1.elb.amazonaws.com","EvaluateTargetHealth":true}}}
 ]}'</pre>
<p>כדי לעשות rollback מריצים את אותה פקודה עם משקלים של 100 ו-0. שים לב שהפקודה הזאת משנה רשומות, וזה מוביל לאזהרה חשובה.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-data plane של Route 53 (מענה לשאילתות, הערכת בריאות) מבוזר בכל העולם, אבל ה-control plane (שינוי רשומות) יושב ב-us-east-1. תוכנית failover שתלויה ב<em>עריכת</em> רשומות בזמן תקלה ב-us-east-1 היא שבירה. צור את הרשומות מראש, ותן ל-health checks (או ל-routing controls של ARC) להחליף ביניהן.</blockquote>
<p>ב-AWS שירות ה-DNS עושה הכול. ב-Azure העבודה מחולקת בין שני מוצרים.</p>`
        )
      },
      {
        h: t("Azure: Traffic Manager or Front Door?", "Azure: Traffic Manager או Front Door?"),
        body: t(
`<p>Azure sells both models from the first section as separate products, and teams mix them up. <strong>Traffic Manager</strong> is pure DNS. <strong>Front Door</strong> is an anycast reverse proxy that terminates TLS and forwards each request.</p>
<p>Traffic Manager answers a query for <code>shop.trafficmanager.net</code> with a <strong>CNAME to the name of the chosen endpoint</strong>, and your own domain is a CNAME to the profile. Each profile has one routing method:</p>
<table>
<tr><th>Method</th><th>Behaviour</th><th>Watch out</th></tr>
<tr><td>Priority</td><td>Lowest priority number (1-1000) that is healthy</td><td>Untested secondary = no DR</td></tr>
<tr><td>Weighted</td><td>Random by weight (1-1000)</td><td>Few resolvers (one corporate proxy) skew the split badly</td></tr>
<tr><td>Performance</td><td>Lowest latency from the resolver IP (Internet Latency Table)</td><td>Resolver IP, not the user</td></tr>
<tr><td>Geographic</td><td>Each region maps to exactly one endpoint</td><td>Unmapped region = NODATA; a mapped endpoint is returned even if unhealthy - use nested profiles with a "World" fallback</td></tr>
<tr><td>MultiValue</td><td>Several healthy IPv4/IPv6 endpoints</td><td>External IP endpoints only</td></tr>
<tr><td>Subnet</td><td>Maps resolver IP ranges to endpoints</td><td>Define a fallback endpoint or get NODATA</td></tr>
</table>
<p>To combine methods you use <strong>nested profiles</strong>, for example Performance at the top and Priority inside each region.</p>
<p>Monitoring is configured per profile: a probe every 30 s or 10 s, 0-9 tolerated failures (default 3), and a timeout of 5-10 s. Read "tolerated" carefully. In Azure's own example (30 s interval, 3 tolerated failures, TTL 30 s) the endpoint is marked Degraded on the 4th consecutive failure.</p>
<p>Two more behaviours are worth knowing before an incident. If <strong>all</strong> endpoints are Degraded, Traffic Manager answers as if they were all online. And HTTPS probes check that a certificate is present, not that it's valid, while a 301/302 counts as a failure unless you add it to the expected status ranges.</p>
<p>This creates a profile with a primary in West Europe and a backup in North Europe, using the fast interval:</p>
<pre>az network traffic-manager profile create -g rg-edge -n shop-tm \\
  --routing-method Priority --unique-dns-name shop-tm --ttl 30 \\
  --protocol HTTPS --port 443 --path /healthz/region \\
  --interval 10 --timeout 9 --max-failures 2
az network traffic-manager endpoint create -g rg-edge --profile-name shop-tm \\
  -n weu --type externalEndpoints --target shop-weu.example.net --priority 1
az network traffic-manager endpoint create -g rg-edge --profile-name shop-tm \\
  -n neu --type externalEndpoints --target shop-neu.example.net --priority 2</pre>
<p>With <code>--max-failures 2</code> and an interval of 10, the third failure in a row moves the traffic to priority 2.</p>
<p>So which one? <strong>Choose Front Door</strong> for public HTTP(S) apps that want failover in seconds, WAF, caching and one anycast entry point. <strong>Choose Traffic Manager</strong> for non-HTTP endpoints, for steering between Front Door and something else, or as a cheap outer layer.</p>
<p>Google also has both, but there the default is reversed.</p>`,
`<p>Azure מוכרת את שני המודלים מהחלק הראשון כמוצרים נפרדים, וצוותים מתבלבלים ביניהם. <strong>Traffic Manager</strong> הוא DNS נקי. <strong>Front Door</strong> הוא reverse proxy של anycast שמסיים TLS ומעביר כל בקשה.</p>
<p>Traffic Manager עונה על שאילתה ל-<code>shop.trafficmanager.net</code> עם <strong>CNAME לשם של ה-endpoint שנבחר</strong>, והדומיין שלך הוא CNAME ל-profile. לכל profile יש שיטת ניתוב אחת:</p>
<table>
<tr><th>שיטה</th><th>התנהגות</th><th>שים לב</th></tr>
<tr><td>Priority</td><td>מספר ה-priority הנמוך ביותר (1-1000) שבריא</td><td>Secondary שלא נבדק = אין DR</td></tr>
<tr><td>Weighted</td><td>אקראי לפי משקל (1-1000)</td><td>מעט resolvers (proxy ארגוני אחד) מעוותים את החלוקה מאוד</td></tr>
<tr><td>Performance</td><td>ה-latency הנמוך ביותר מה-IP של ה-resolver (לפי Internet Latency Table)</td><td>ה-IP של ה-resolver, לא של המשתמש</td></tr>
<tr><td>Geographic</td><td>כל אזור ממופה ל-endpoint אחד בדיוק</td><td>אזור לא ממופה מקבל NODATA; endpoint ממופה מוחזר גם כשהוא לא בריא - משתמשים ב-nested profiles עם fallback של "World"</td></tr>
<tr><td>MultiValue</td><td>כמה endpoints בריאים של IPv4/IPv6</td><td>רק endpoints חיצוניים עם IP</td></tr>
<tr><td>Subnet</td><td>ממפה טווחי IP של resolvers ל-endpoints</td><td>להגדיר endpoint של fallback, אחרת NODATA</td></tr>
</table>
<p>כדי לשלב שיטות משתמשים ב-<strong>nested profiles</strong>, למשל Performance למעלה ו-Priority בתוך כל region.</p>
<p>ה-monitoring מוגדר לכל profile: בדיקה כל 30 או 10 שניות, בין 0 ל-9 כשלונות נסבלים (ברירת מחדל 3), ו-timeout של 5-10 שניות. קרא היטב את המילה "נסבלים". בדוגמה של Azure עצמה (מרווח 30 שניות, 3 כשלונות נסבלים, TTL של 30 שניות) ה-endpoint מסומן Degraded בכשלון הרביעי ברצף.</p>
<p>שתי התנהגויות נוספות ששווה להכיר לפני תקלה. אם <strong>כל</strong> ה-endpoints במצב Degraded, Traffic Manager עונה כאילו כולם online. ובדיקות HTTPS בודקות שיש תעודה, לא שהיא תקפה, ואילו 301/302 נחשבים כשלון אלא אם הוספת אותם לטווחי ה-status הצפויים.</p>
<p>הפקודות האלה יוצרות profile עם primary ב-West Europe וגיבוי ב-North Europe, עם המרווח המהיר:</p>
<pre>az network traffic-manager profile create -g rg-edge -n shop-tm \\
  --routing-method Priority --unique-dns-name shop-tm --ttl 30 \\
  --protocol HTTPS --port 443 --path /healthz/region \\
  --interval 10 --timeout 9 --max-failures 2
az network traffic-manager endpoint create -g rg-edge --profile-name shop-tm \\
  -n weu --type externalEndpoints --target shop-weu.example.net --priority 1
az network traffic-manager endpoint create -g rg-edge --profile-name shop-tm \\
  -n neu --type externalEndpoints --target shop-neu.example.net --priority 2</pre>
<p>עם <code>--max-failures 2</code> ומרווח של 10, הכשלון השלישי ברצף מעביר את התעבורה ל-priority 2.</p>
<p>אז במה לבחור? <strong>בחר ב-Front Door</strong> לאפליקציות HTTP(S) ציבוריות שרוצות failover בשניות, WAF, caching ונקודת כניסה אחת של anycast. <strong>בחר ב-Traffic Manager</strong> ל-endpoints שהם לא HTTP, לניתוב בין Front Door למשהו אחר, או כשכבה חיצונית זולה.</p>
<p>גם אצל Google יש את שניהם, אבל שם ברירת המחדל הפוכה.</p>`
        )
      },
      {
        h: t("GCP: start from one IP, use DNS for the rest", "GCP: מתחילים מ-IP אחד, ומשתמשים ב-DNS לשאר"),
        body: t(
`<p>On GCP the default answer for global HTTP is <strong>not</strong> DNS. It's one anycast IP on the global external Application Load Balancer. Cloud DNS routing policies are for everything else: internal load balancers in private zones, non-HTTP protocols, and endpoints in several clouds.</p>
<p>Cloud DNS has three policy types, and all of them can fail over by health checks:</p>
<ul>
<li><strong>Weighted round robin (WRR)</strong> splits by weight. If all the targets with a non-zero weight are unhealthy, the zero-weight records are served, so they act as a built-in spare.</li>
<li><strong>Geolocation</strong> goes by the source region of the query (GCP region names). Without geofencing, an unhealthy region spills to the next closest one. With geofencing, traffic stays in its geography.</li>
<li><strong>Failover (primary-backup)</strong> has an active set and a backup set, plus a <strong>trickle ratio</strong> (0-1, typically 0.1). It sends a slice of the traffic to the backup all the time, so you know that it works. Setting it to 1 is a manual full failover.</li>
</ul>
<p>Health checks depend on the zone. Internal load balancers are checked in <em>private</em> zones, and endpoints with a public IP are checked in <em>public</em> zones over TCP, HTTP or HTTPS. If every bucket is unhealthy, Cloud DNS treats all endpoints as healthy (fail open).</p>
<p>The trickle ratio is the idea worth copying from here. In this example it keeps a tenth of the traffic on the backup:</p>
<pre>gcloud dns record-sets create api.shop.example. --zone=shop-public --type=A --ttl=30 \\
  --routing-policy-type=FAILOVER \\
  --routing-policy-primary-data=203.0.113.10 \\
  --routing-policy-backup-data-type=GEO \\
  --routing-policy-backup-data="europe-west1=198.51.100.20" \\
  --backup-data-trickle-ratio=0.1 \\
  --health-check=api-public-hc</pre>
<p>(The flags for external health-checked endpoints have changed over releases, so run <code>gcloud dns record-sets create --help</code> on your SDK version.)</p>
<p>Now compare it with the global LB. There the backends are regional instance groups or NEGs behind one IP, and failover takes seconds. It can also spill over by capacity (RATE or UTILIZATION balancing), which moves load <em>before</em> a region fails. No DNS policy can do that.</p>
<blockquote>💡 Real world: a common GCP shape is a global external Application LB for the web and the API, plus a Cloud DNS failover policy for the MQTT or SMTP endpoints that the LB cannot carry.</blockquote>
<p>All three clouds steer best to themselves. What if your endpoints aren't all in one cloud?</p>`,
`<p>ב-GCP ברירת המחדל ל-HTTP גלובלי היא <strong>לא</strong> DNS. היא כתובת IP אחת של anycast על ה-global external Application Load Balancer. ה-routing policies של Cloud DNS מיועדות לכל השאר: load balancers פנימיים ב-private zones, פרוטוקולים שהם לא HTTP, ו-endpoints בכמה עננים.</p>
<p>ב-Cloud DNS יש שלושה סוגי policies, וכולם יכולים לעשות failover לפי health checks:</p>
<ul>
<li><strong>Weighted round robin (WRR)</strong> מחלק לפי משקל. אם כל ה-targets עם משקל גדול מאפס לא בריאים, מוגשות הרשומות עם משקל 0, ולכן הן משמשות רזרבה מובנית.</li>
<li><strong>Geolocation</strong> הולך לפי ה-region שממנו הגיעה השאילתה (לפי שמות ה-regions של GCP). בלי geofencing, region לא בריא גולש ל-region הקרוב הבא. עם geofencing, ה-traffic נשאר בגאוגרפיה שלו.</li>
<li>ב-<strong>Failover (primary-backup)</strong> יש קבוצה פעילה וקבוצת גיבוי, ועוד <strong>trickle ratio</strong> (בין 0 ל-1, בדרך כלל 0.1). הוא שולח כל הזמן פרוסה מה-traffic לגיבוי, כדי שתדע שהוא עובד. ערך 1 הוא failover ידני מלא.</li>
</ul>
<p>ה-health checks תלויים ב-zone. load balancers פנימיים נבדקים ב-zones <em>פרטיים</em>, ו-endpoints עם IP ציבורי נבדקים ב-zones <em>ציבוריים</em>, ב-TCP, HTTP או HTTPS. אם כל הקבוצות לא בריאות, Cloud DNS מתייחס לכל ה-endpoints כבריאים (fail open).</p>
<p>ה-trickle ratio הוא הרעיון ששווה להעתיק מכאן. בדוגמה הזאת הוא משאיר עשירית מה-traffic על הגיבוי:</p>
<pre>gcloud dns record-sets create api.shop.example. --zone=shop-public --type=A --ttl=30 \\
  --routing-policy-type=FAILOVER \\
  --routing-policy-primary-data=203.0.113.10 \\
  --routing-policy-backup-data-type=GEO \\
  --routing-policy-backup-data="europe-west1=198.51.100.20" \\
  --backup-data-trickle-ratio=0.1 \\
  --health-check=api-public-hc</pre>
<p>(ה-flags ל-endpoints חיצוניים עם health check השתנו בין גרסאות, אז הרץ <code>gcloud dns record-sets create --help</code> על גרסת ה-SDK שלך.)</p>
<p>עכשיו השווה את זה ל-LB הגלובלי. שם ה-backends הם instance groups או NEGs אזוריים מאחורי IP אחד, וה-failover לוקח שניות. הוא גם יודע לעשות spillover לפי קיבולת (balancing לפי RATE או UTILIZATION), שמעביר עומס <em>לפני</em> ש-region נופל. אף policy של DNS לא יודעת לעשות את זה.</p>
<blockquote>💡 מהשטח: צורה נפוצה ב-GCP היא global external Application LB ל-web ול-API, ועוד failover policy ב-Cloud DNS ל-endpoints של MQTT או SMTP שה-LB לא יכול לשאת.</blockquote>
<p>כל אחד משלושת העננים מנתב הכי טוב אל עצמו. ומה אם ה-endpoints שלך לא יושבים כולם בענן אחד?</p>`
        )
      },
      {
        h: t("Steering that doesn't belong to one cloud: Cloudflare, NS1, Akamai", "ניתוב שלא שייך לענן אחד: Cloudflare, NS1 ו-Akamai"),
        body: t(
`<p>When your endpoints live in two clouds plus a data center, one cloud's own DNS is an awkward referee. Independent providers steer across all of them, and often add measurements from real users.</p>
<p><strong>Cloudflare Load Balancing</strong> groups endpoints into <em>pools</em>, checks them with <em>monitors</em>, and picks a pool with a steering policy. The options are <em>Off</em> (failover in pool order), <em>Random</em> (weighted), <em>Geo</em> (a pool per region/country), <em>Dynamic</em> (the lowest RTT measured by the monitors), <em>Proximity</em> (pool coordinates vs user location) and <em>Least Outstanding Requests</em>. The advanced ones are a paid add-on.</p>
<p>What makes it unusual is that the same load balancer runs in either of our two models:</p>
<ul>
<li><strong>Proxied</strong> (orange cloud): users hit Cloudflare's anycast edge, which picks a pool <em>per request</em>. You get failover in seconds, with WAF and caching included, for HTTP(S), or for TCP/UDP with Spectrum.</li>
<li><strong>DNS-only</strong> (grey cloud): Cloudflare just answers with the pool's IP. The caching limits are those of any DNS traffic manager, and ECS is honoured here.</li>
</ul>
<p>In the API, the choice between the two is a single field, <code>proxied</code>:</p>
<pre># Cloudflare API: a DNS-only load balancer with failover between two pools
curl -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE/load_balancers" \\
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \\
  --data '{"name":"api.shop.example","proxied":false,"ttl":30,
           "default_pools":["pool-aws-euw1","pool-gcp-euw1"],
           "fallback_pool":"pool-dc-tlv","steering_policy":"off"}'</pre>
<p>With <code>steering_policy</code> set to <code>off</code>, traffic goes to the first pool, then to the second. The <code>fallback_pool</code> is the last resort when both are unhealthy, so here you decide what "everything is dead" means.</p>
<p><strong>IBM NS1 Connect</strong> builds each answer through a <em>filter chain</em>, for example Up (drop the unhealthy), then Geotarget Country, then Shed Load, then Select First N. Its Pulsar feature steers by real-user latency measured from browsers, not by a static latency table. <strong>Akamai Global Traffic Management (GTM)</strong> maps users to "datacenters" by geography, performance or load feedback from your servers, with liveness tests from Akamai's network. It's common in enterprises that already use Akamai's CDN.</p>
<blockquote>⚠️ Production tip: putting all your eggs with one independent DNS vendor trades cloud lock-in for vendor concentration. The Dyn DDoS of October 2016 took down major sites that used only Dyn. Large shops run two authoritative providers (e.g. Route 53 plus NS1) with the same records synced from code, and that only works if you avoid features that exist in just one of them.</blockquote>
<p>That's a long list of products. Let's reduce it to a decision.</p>`,
`<p>כשה-endpoints שלך יושבים בשני עננים ועוד data center, ה-DNS של אחד העננים הוא שופט לא נוח. ספקים עצמאיים מנתבים בין כולם, והרבה פעמים מוסיפים מדידות ממשתמשים אמיתיים.</p>
<p><strong>Cloudflare Load Balancing</strong> מקבץ endpoints ל-<em>pools</em>, בודק אותם עם <em>monitors</em>, ובוחר pool לפי steering policy. האפשרויות הן <em>Off</em> (failover לפי סדר ה-pools), <em>Random</em> (לפי משקל), <em>Geo</em> (pool לכל אזור או מדינה), <em>Dynamic</em> (ה-RTT הנמוך ביותר שה-monitors מדדו), <em>Proximity</em> (קואורדינטות ה-pool מול המיקום של המשתמש) ו-<em>Least Outstanding Requests</em>. המתקדמות הן תוספת בתשלום.</p>
<p>מה שמיוחד בו הוא שאותו load balancer יכול לרוץ בכל אחד משני המודלים שלנו:</p>
<ul>
<li><strong>Proxied</strong> (ענן כתום): המשתמשים מגיעים ל-edge של anycast של Cloudflare, שבוחר pool <em>לכל בקשה</em>. מקבלים failover בשניות, עם WAF ו-caching כלולים, ל-HTTP(S), או ל-TCP/UDP עם Spectrum.</li>
<li><strong>DNS-only</strong> (ענן אפור): Cloudflare רק עונה עם ה-IP של ה-pool. מגבלות ה-caching הן כמו בכל traffic manager מבוסס DNS, וכאן יש תמיכה ב-ECS.</li>
</ul>
<p>ב-API, הבחירה ביניהם היא שדה אחד, <code>proxied</code>:</p>
<pre># Cloudflare API: a DNS-only load balancer with failover between two pools
curl -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE/load_balancers" \\
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \\
  --data '{"name":"api.shop.example","proxied":false,"ttl":30,
           "default_pools":["pool-aws-euw1","pool-gcp-euw1"],
           "fallback_pool":"pool-dc-tlv","steering_policy":"off"}'</pre>
<p>כש-<code>steering_policy</code> הוא <code>off</code>, ה-traffic הולך ל-pool הראשון ואחריו לשני. ה-<code>fallback_pool</code> הוא המוצא האחרון כששניהם לא בריאים, כלומר כאן אתה מחליט מה קורה כש"הכול מת".</p>
<p><strong>IBM NS1 Connect</strong> בונה כל תשובה דרך <em>filter chain</em>, למשל Up (להוריד את הלא בריאים), אחריו Geotarget Country, אחריו Shed Load, ואחריו Select First N. הפיצ'ר Pulsar שלו מנתב לפי latency של משתמשים אמיתיים שנמדד מהדפדפנים, ולא לפי טבלת latency סטטית. <strong>Akamai Global Traffic Management (GTM)</strong> ממפה משתמשים ל-"datacenters" לפי גאוגרפיה, ביצועים או load feedback מהשרתים שלך, עם liveness tests מהרשת של Akamai. הוא נפוץ בארגונים שכבר משתמשים ב-CDN של Akamai.</p>
<blockquote>⚠️ טיפ לפרודקשן: לשים את כל הביצים אצל ספק DNS עצמאי אחד מחליף lock-in לענן בריכוז אצל ספק. ה-DDoS על Dyn באוקטובר 2016 הפיל אתרים גדולים שהשתמשו רק ב-Dyn. חברות גדולות מריצות שני ספקי authoritative (למשל Route 53 ועוד NS1) עם אותן רשומות שמסונכרנות מקוד, וזה עובד רק אם נמנעים מפיצ'רים שקיימים רק אצל אחד מהם.</blockquote>
<p>זאת רשימה ארוכה של מוצרים. בוא נצמצם אותה להחלטה.</p>`
        )
      },
      {
        h: t("Side by side, and how to choose", "זה לצד זה, ואיך בוחרים"),
        body: t(
`<p>Read the second column first. It says which of the two models each product follows, and that already rules out half of the rows:</p>
<table>
<tr><th>Product</th><th>Model</th><th>Policies</th><th>Fastest health check</th><th>All unhealthy</th><th>Best for</th></tr>
<tr><td>Route 53</td><td>DNS</td><td>9 (incl. IP-based, AZ-affinity)</td><td>10 s × threshold</td><td>Fail open</td><td>AWS, any protocol, composable trees</td></tr>
<tr><td>Azure Traffic Manager</td><td>DNS (CNAME answers)</td><td>6 + nested profiles</td><td>10 s × tolerated failures</td><td>Fail open</td><td>Azure non-HTTP, outer layer over Front Door</td></tr>
<tr><td>Cloud DNS policies</td><td>DNS</td><td>WRR, geo, failover (trickle)</td><td>Per GCP health check</td><td>Fail open</td><td>Internal LBs, non-HTTP on GCP</td></tr>
<tr><td>Cloudflare LB, DNS-only</td><td>DNS</td><td>Off, random, geo, dynamic, proximity, LOR</td><td>Plan-dependent</td><td>Fallback pool</td><td>Multi-cloud, non-proxied</td></tr>
<tr><td>NS1 / Akamai GTM</td><td>DNS (+RUM)</td><td>Filter chains / load feedback</td><td>Vendor-specific</td><td>Configurable</td><td>Enterprises, real-user steering</td></tr>
<tr><td>Azure Front Door</td><td>Anycast L7 proxy</td><td>Latency + priority + weight per origin group</td><td>Per-probe, per edge</td><td>Fail open</td><td>Public HTTP on Azure, WAF</td></tr>
<tr><td>GCP global Application LB</td><td>Anycast L7 proxy</td><td>Closest healthy backend with capacity</td><td>Per health check</td><td>Fail open</td><td>One global IP, capacity spillover</td></tr>
<tr><td>Cloudflare LB, proxied</td><td>Anycast L7 proxy</td><td>Same steering, per request</td><td>Plan-dependent</td><td>Fallback pool</td><td>Multi-cloud HTTP with WAF</td></tr>
</table>
<p>Then choose by the protocol and the failover time you need, after that by cloud, and by features only at the end. Five questions are usually enough:</p>
<ol>
<li><strong>Do you need failover in seconds for HTTP?</strong> Take an anycast front door. DNS will not do it, whatever the TTL.</li>
<li><strong>Is it non-HTTP, or must you stay vendor-neutral?</strong> Take a DNS traffic manager (or an L4 anycast product).</li>
<li><strong>Are the endpoints in several clouds?</strong> Take an independent provider, or two synced authoritative providers.</li>
<li><strong>Is there a data residency requirement?</strong> Use geolocation with geofencing or a fixed mapping, and a default that is legally safe.</li>
<li><strong>Whatever you pick</strong>, use deep health checks, know its fail-open rule, and drill and measure the failover.</li>
</ol>
<blockquote>💡 Real world: the most common production stack is both. Route 53 or Traffic Manager on the apex does the coarse, rarely-changing steering (and is an escape hatch if the edge vendor fails), and an anycast front door underneath does the per-request work.</blockquote>
<p>Back in that meeting, the three people were all right about their own product. What was missing was the question "how fast must we fail over, and for which protocol?" Ask it first, and most of the table disappears.</p>
<p>We've said "minutes, with a tail" about DNS several times. <a href="#/lesson/dns-failover-in-practice">DNS failover in practice</a> adds up those minutes and shows where the tail comes from. For what stands behind the front doors, see <a href="#/lesson/net-bgp-anycast">BGP and anycast</a>.</p>`,
`<p>קרא קודם את העמודה השנייה. היא אומרת באיזה משני המודלים כל מוצר עובד, וזה כבר מוריד חצי מהשורות:</p>
<table>
<tr><th>מוצר</th><th>מודל</th><th>Policies</th><th>ה-health check המהיר ביותר</th><th>כשהכול לא בריא</th><th>הכי מתאים ל</th></tr>
<tr><td>Route 53</td><td>DNS</td><td>9 (כולל IP-based ו-AZ-affinity)</td><td>10 s × threshold</td><td>Fail open</td><td>AWS, כל פרוטוקול, עצים שמורכבים מכמה policies</td></tr>
<tr><td>Azure Traffic Manager</td><td>DNS (תשובות CNAME)</td><td>6 ועוד nested profiles</td><td>10 s × tolerated failures</td><td>Fail open</td><td>פרוטוקולים שאינם HTTP ב-Azure, שכבה חיצונית מעל Front Door</td></tr>
<tr><td>Cloud DNS policies</td><td>DNS</td><td>WRR, geo, failover (trickle)</td><td>לפי ה-health check של GCP</td><td>Fail open</td><td>LBs פנימיים, פרוטוקולים שאינם HTTP ב-GCP</td></tr>
<tr><td>Cloudflare LB, DNS-only</td><td>DNS</td><td>Off, random, geo, dynamic, proximity, LOR</td><td>תלוי ב-plan</td><td>Fallback pool</td><td>כמה עננים, בלי proxy</td></tr>
<tr><td>NS1 / Akamai GTM</td><td>DNS (ועוד RUM)</td><td>Filter chains או load feedback</td><td>תלוי בספק</td><td>ניתן להגדרה</td><td>ארגונים גדולים, ניתוב לפי משתמשים אמיתיים</td></tr>
<tr><td>Azure Front Door</td><td>Proxy של anycast ב-L7</td><td>Latency, priority ו-weight לכל origin group</td><td>לכל probe, מכל edge</td><td>Fail open</td><td>HTTP ציבורי ב-Azure, WAF</td></tr>
<tr><td>GCP global Application LB</td><td>Proxy של anycast ב-L7</td><td>ה-backend הקרוב הבריא שיש לו קיבולת</td><td>לפי ה-health check</td><td>Fail open</td><td>IP גלובלי אחד, spillover לפי קיבולת</td></tr>
<tr><td>Cloudflare LB, proxied</td><td>Proxy של anycast ב-L7</td><td>אותו steering, לכל בקשה</td><td>תלוי ב-plan</td><td>Fallback pool</td><td>HTTP בכמה עננים עם WAF</td></tr>
</table>
<p>אחר כך בחר לפי הפרוטוקול וזמן ה-failover שאתה צריך, אחרי זה לפי ענן, ורק בסוף לפי פיצ'רים. בדרך כלל מספיקות חמש שאלות:</p>
<ol>
<li><strong>צריך failover בשניות ל-HTTP?</strong> קח front door של anycast. DNS לא יעשה את זה, לא משנה מה ה-TTL.</li>
<li><strong>הפרוטוקול הוא לא HTTP, או שחייבים להישאר ניטרליים לספק?</strong> קח traffic manager מבוסס DNS (או מוצר anycast ב-L4).</li>
<li><strong>ה-endpoints יושבים בכמה עננים?</strong> קח ספק עצמאי, או שני ספקי authoritative מסונכרנים.</li>
<li><strong>יש דרישת data residency?</strong> השתמש ב-geolocation עם geofencing או מיפוי קבוע, וב-default שבטוח מבחינה חוקית.</li>
<li><strong>מה שלא תבחר</strong>, השתמש ב-health checks עמוקים, הכר את חוק ה-fail-open שלו, ותרגל ומדוד את ה-failover.</li>
</ol>
<blockquote>💡 מהשטח: ה-stack הנפוץ ביותר בפרודקשן הוא שניהם. Route 53 או Traffic Manager על ה-apex עושה את הניתוב הגס שכמעט לא משתנה (ומשמש פתח מילוט אם ספק ה-edge נופל), ומתחתיו front door של anycast עושה את העבודה לכל בקשה.</blockquote>
<p>בחזרה לישיבה ההיא: כל אחד משלושת האנשים צדק לגבי המוצר שלו. מה שהיה חסר הוא השאלה "כמה מהר אנחנו צריכים failover, ולאיזה פרוטוקול?" שאל אותה ראשונה, ורוב הטבלה נעלמת.</p>
<p>אמרנו על DNS כמה פעמים "דקות, עם זנב". השיעור על <a href="#/lesson/dns-failover-in-practice">DNS failover בפועל</a> מחבר את הדקות האלה ומראה מאיפה מגיע הזנב. על מה שעומד מאחורי ה-front doors, קרא את השיעור על <a href="#/lesson/net-bgp-anycast">BGP ו-anycast</a>.</p>`
        )
      }
    ],
    diagram: `DNS traffic manager (decides per resolver, cached TTL s):
  client -> resolver --query--> [policy tree -> health filter -> answer A/CNAME, TTL 30-60]
  client ======== connects directly ========> chosen region (no further say)

Anycast front door (decides per connection / request):
  client --> nearest edge PoP (same IP everywhere) --> healthy region, chosen NOW`,
    handsOn: [
      { cmd: "for i in $(seq 1 10); do dig +short www.microsoft.com | tail -1; done | sort | uniq -c", what: t("Watch a real traffic-managed name: CNAME chains through Microsoft's own steering layers to different edges.", "לראות שם אמיתי שעובר traffic management: שרשרת CNAME דרך שכבות הניתוב של Microsoft עצמה עד edges שונים.") },
      { cmd: "dig @8.8.8.8 www.netflix.com +short; dig @1.1.1.1 www.netflix.com +short; dig @8.8.8.8 www.netflix.com +subnet=203.0.113.0/24 +short", what: t("Compare answers from resolvers with and without ECS, and fake a client subnet to see geo steering change.", "להשוות תשובות מ-resolvers עם ובלי ECS, ולזייף client subnet כדי לראות את ניתוב ה-geo משתנה.") },
      { cmd: "aws route53 test-dns-answer --hosted-zone-id Z0123 --record-name api.shop.example --record-type A --resolver-ip 203.0.113.53", what: t("Ask Route 53 what it would answer for a given resolver IP, without waiting for real traffic.", "לשאול את Route 53 מה הוא היה עונה ל-IP מסוים של resolver, בלי לחכות ל-traffic אמיתי.") },
      { cmd: "az network traffic-manager endpoint list -g rg-edge --profile-name shop-tm -o table --query \"[].{name:name,status:endpointMonitorStatus,prio:priority}\"", what: t("See each Traffic Manager endpoint's monitor status (Online, Degraded, CheckingEndpoint).", "לראות את ה-monitor status של כל endpoint ב-Traffic Manager (Online, Degraded, CheckingEndpoint).") }
    ],
    mnemonic: t(
      "\"DNS hands out maps, anycast walks you to the gate.\" And for every vendor ask the same three: which policies, how fast is health, what happens when all are red.",
      "\"DNS מחלק מפות, anycast מוביל אותך לשער.\" ואצל כל ספק שואלים את אותן שלוש שאלות: אילו policies יש, כמה מהר ה-health, ומה קורה כשהכול אדום."
    ),
    pitfalls: [
      t("Expecting geo or latency routing to see the user: it sees the resolver. Users of 1.1.1.1 (no ECS) or a corporate resolver in another country get steered by the resolver's location.", "לצפות שניתוב geo או latency יראה את המשתמש: הוא רואה את ה-resolver. משתמשים של 1.1.1.1 (בלי ECS) או של resolver ארגוני במדינה אחרת מנותבים לפי המיקום של ה-resolver."),
      t("Geolocation without a default (Route 53) or Geographic without a World mapping (Traffic Manager): users from unmapped places get no answer at all.", "Geolocation בלי default (Route 53) או Geographic בלי מיפוי של World (Traffic Manager): משתמשים ממקומות שלא מופו לא מקבלים תשובה בכלל."),
      t("Assuming HTTPS health checks catch an expired certificate: Route 53 and Traffic Manager do not validate certificates. Add a separate cert-expiry alert.", "להניח שבדיקות HTTPS יתפסו תעודה שפגה: Route 53 ו-Traffic Manager לא מאמתים תעודות. תוסיף alert נפרד על תפוגת תעודות."),
      t("Using weighted DNS for a precise 1% canary when most traffic comes through a few big resolvers: each resolver caches one answer, so the real split is lumpy.", "להשתמש ב-weighted DNS ל-canary מדויק של 1% כשרוב ה-traffic מגיע דרך כמה resolvers גדולים: כל resolver שומר תשובה אחת, ולכן החלוקה בפועל גושית.")
    ],
    interview: [
      {
        q: t("Route 53 latency routing vs GCP's global Application LB: both send users to the 'closest' region. What is the real difference?", "ניתוב latency של Route 53 מול ה-Application LB הגלובלי של GCP: שניהם שולחים משתמשים ל-region ה'קרוב'. מה ההבדל האמיתי?"),
        a: t("Route 53 picks a region once per resolver query, based on AWS's latency measurements from the resolver's network, then the answer is cached for the TTL and clients connect directly to the regional LB. GCP's global LB has one anycast IP; BGP brings the user to the nearest Google edge, and the proxy there picks a healthy backend with spare capacity per request. So the GCP LB fails over in seconds, can spill over on capacity, and sees the real client, while Route 53 works for any protocol and any cloud but fails over in minutes.", "Route 53 בוחר region פעם אחת לכל שאילתה של resolver, לפי מדידות latency של AWS מהרשת של ה-resolver, ואז התשובה נשמרת ל-TTL וה-clients מתחברים ישירות ל-LB האזורי. ל-LB הגלובלי של GCP יש IP אחד של anycast; BGP מביא את המשתמש ל-edge הקרוב של Google, וה-proxy שם בוחר backend בריא עם קיבולת פנויה לכל בקשה. לכן ה-LB של GCP עושה failover בשניות, יודע לגלוש לפי קיבולת ורואה את ה-client האמיתי, ו-Route 53 עובד לכל פרוטוקול ולכל ענן אבל עושה failover בדקות.")
      },
      {
        q: t("Your Traffic Manager profile shows all endpoints Degraded, yet users are fine. Should you relax?", "ה-profile של Traffic Manager מראה שכל ה-endpoints במצב Degraded, אבל המשתמשים בסדר. אפשר להירגע?"),
        a: t("No. When all endpoints are Degraded, Traffic Manager fails open and returns them all, so traffic still flows - but failover is now impossible: if one region really dies, it keeps being returned. The usual cause is the probes being blocked (NSG or firewall missing the AzureTrafficManager service tag), a wrong port/path, or a redirect on the probe path. Fix the probes until the profile shows Online; alert on Degraded profile status, not only on user errors.", "לא. כשכל ה-endpoints במצב Degraded, Traffic Manager עושה fail open ומחזיר את כולם, אז ה-traffic ממשיך לזרום - אבל עכשיו failover בלתי אפשרי: אם region אחד באמת מת, הוא ימשיך לחזור בתשובות. הסיבה הרגילה היא שה-probes חסומים (ב-NSG או ב-firewall חסר ה-service tag של AzureTrafficManager), port או path שגויים, או redirect על ה-path של הבדיקה. מתקנים את ה-probes עד שה-profile מראה Online, ומגדירים alert על profile במצב Degraded, לא רק על שגיאות של משתמשים.")
      },
      {
        q: t("When would you run two authoritative DNS providers, and what does it cost you?", "מתי תריץ שני ספקי DNS מסוג authoritative, ומה זה עולה לך?"),
        a: t("When DNS is a single point of failure you can't accept (the 2016 Dyn attack) or when you're multi-cloud. You list both providers' NS at the registrar; resolvers use either. The cost: records must be pushed to both from code (octoDNS, Terraform, external-dns), and proprietary features (Route 53 Alias, latency trees, NS1 filter chains) don't exist on the other side - so you either use only the common subset or accept that steering differs per provider.", "כש-DNS הוא single point of failure שאי אפשר לקבל (ההתקפה על Dyn ב-2016) או כשאתה ב-multi-cloud. רושמים את ה-NS של שני הספקים אצל ה-registrar, וה-resolvers משתמשים בכל אחד מהם. המחיר: את הרשומות צריך לדחוף לשניהם מקוד (octoDNS, Terraform, external-dns), ופיצ'רים קנייניים (Alias של Route 53, עצי latency, filter chains של NS1) לא קיימים בצד השני - אז או שמשתמשים רק במכנה המשותף, או שמקבלים שהניתוב שונה בין הספקים.")
      }
    ],
    quiz: [
      {
        q: t("A DNS traffic manager receives a query from 1.1.1.1 (no ECS). What does its geolocation policy base the decision on?", "traffic manager מבוסס DNS מקבל שאילתה מ-1.1.1.1 (בלי ECS). על מה ה-geolocation policy שלו מבססת את ההחלטה?"),
        options: [
          t("The end user's IP address", "כתובת ה-IP של משתמש הקצה"),
          t("The location of the Cloudflare resolver that sent the query", "המיקום של ה-resolver של Cloudflare ששלח את השאילתה"),
          t("The Accept-Language header", "ה-header Accept-Language"),
          t("A random region, because geo needs ECS", "region אקראי, כי geo דורש ECS")
        ],
        answer: 1,
        explain: t("Without EDNS Client Subnet the authoritative only sees the resolver's IP. It never sees HTTP headers. Geo still works, just at resolver granularity.", "בלי EDNS Client Subnet ה-authoritative רואה רק את ה-IP של ה-resolver. הוא אף פעם לא רואה headers של HTTP. geo עדיין עובד, פשוט ברזולוציה של resolver."),
      },
      {
        q: t("Which Azure Traffic Manager routing method returns a mapped endpoint even when it's unhealthy, and how do you protect against it?", "איזו שיטת ניתוב של Azure Traffic Manager מחזירה endpoint ממופה גם כשהוא לא בריא, ואיך מתגוננים מזה?"),
        options: [
          t("Priority; add more endpoints", "Priority; מוסיפים עוד endpoints"),
          t("Geographic; map regions to nested profiles with 2+ endpoints, plus a World fallback", "Geographic; ממפים אזורים ל-nested profiles עם 2 endpoints ומעלה, ועוד fallback של World"),
          t("Weighted; set weight 0", "Weighted; קובעים משקל 0"),
          t("Performance; lower the TTL", "Performance; מורידים את ה-TTL")
        ],
        answer: 1,
        explain: t("In Geographic routing a region maps to exactly one endpoint, so there is nothing to fail over to. Microsoft recommends nested child profiles with at least two endpoints each.", "ב-Geographic כל אזור ממופה ל-endpoint אחד בדיוק, אז אין לאן לעשות failover. Microsoft ממליצה על nested profiles עם לפחות שני endpoints בכל אחד."),
      },
      {
        q: t("What does the Cloud DNS failover policy's trickle ratio of 0.1 do?", "מה עושה trickle ratio של 0.1 ב-failover policy של Cloud DNS?"),
        options: [
          t("Retries failed health checks 10% faster", "מנסה שוב health checks שנכשלו מהר יותר ב-10%"),
          t("Sends about 10% of traffic to the backup set continuously, proving it works", "שולח בערך 10% מה-traffic לקבוצת הגיבוי כל הזמן, וכך מוכיח שהיא עובדת"),
          t("Lowers the TTL to 10% during failover", "מוריד את ה-TTL ל-10% בזמן failover"),
          t("Fails over when 10% of checks fail", "עושה failover כש-10% מהבדיקות נכשלות")
        ],
        answer: 1,
        explain: t("Trickle keeps the backup warm and tested. A ratio of 1 sends everything to backup - a manual failover switch.", "ה-trickle שומר את הגיבוי חם ונבדק. ערך 1 שולח הכול לגיבוי - מתג failover ידני."),
      },
      {
        q: t("You need sub-10-second failover between two regions for a public HTTPS API. Which choice fits?", "אתה צריך failover של פחות מ-10 שניות בין שני regions ל-API ציבורי ב-HTTPS. מה מתאים?"),
        options: [
          t("Route 53 failover records with TTL 5", "רשומות failover של Route 53 עם TTL של 5"),
          t("Azure Traffic Manager with fast probing", "Azure Traffic Manager עם fast probing"),
          t("An anycast L7 front door (Front Door, GCP global LB, Cloudflare proxied)", "front door של anycast ב-L7 (Front Door, ה-LB הגלובלי של GCP, Cloudflare במצב proxied)"),
          t("Multivalue answer records", "רשומות Multivalue answer")
        ],
        answer: 2,
        explain: t("Any DNS method pays detection plus resolver and client caching, which some resolvers clamp to a minimum TTL. Only a proxy that decides per connection can move traffic in seconds.", "כל שיטה מבוססת DNS משלמת על זיהוי ועוד caching של resolvers ו-clients, וחלק מה-resolvers כופים TTL מינימלי. רק proxy שמחליט לכל חיבור יכול להזיז traffic בשניות."),
      }
    ],
    related: ["plan-global-traffic", "net-bgp-anycast", "net-load-balancing", "aws-networking-edge", "dns-failover-in-practice"]
  });

  /* ------------------------------------------------ dns-failover-in-practice */
  L.push({
    id: "dns-failover-in-practice",
    track: "networking",
    order: 102,
    icon: "⏱️",
    level: 3,
    minutes: 18,
    title: t("DNS failover in practice: the real math, the caches and the mistakes", "DNS failover בפועל: החשבון האמיתי, ה-caches והטעויות"),
    tldr: t(
      "Real DNS failover time = detection (interval × threshold) + record publish + resolver TTL + client caches + connections that never re-resolve. With good settings the median is 1-3 minutes and the tail is hours, because JVMs, connection pools and gRPC channels hold old IPs. Measure it in a drill, use DNS for regions and an LB for canaries, and never let a health check hit a page that is always 200.",
      "זמן failover אמיתי ב-DNS = זיהוי (מרווח × threshold) + פרסום הרשומה + ה-TTL ב-resolver + caches ב-clients + חיבורים שאף פעם לא עושים resolve מחדש. עם הגדרות טובות החציון הוא 1-3 דקות והזנב הוא שעות, כי JVMs, connection pools ו-channels של gRPC מחזיקים IP-ים ישנים. מודדים את זה בתרגיל, משתמשים ב-DNS בשביל regions וב-LB בשביל canaries, ואף פעם לא נותנים ל-health check לבדוק דף שתמיד מחזיר 200."
    ),
    intro: t(
`<p>The disaster recovery document says: "DNS failover, TTL 60, RTO one minute". Then a region really goes down. After one minute nothing has moved. After four minutes most users are back. After forty, a tenth of the requests still go to the dead region, and nobody can explain who is sending them.</p>
<p>The TTL in the document was correct. It just isn't the whole story. In this lesson we'll add up all the stages of a DNS failover, find the caches that ignore your TTL, and see when DNS is the right tool and when a load balancer is. Then we'll go through the mistakes behind those forty minutes, and finish with a drill that gives you a real number for the document.</p>`,
`<p>במסמך ה-DR כתוב: "DNS failover, TTL 60, RTO של דקה". ואז region באמת נופל. אחרי דקה שום דבר לא זז. אחרי ארבע דקות רוב המשתמשים חזרו. אחרי ארבעים, עשירית מהבקשות עדיין הולכת ל-region המת, ואף אחד לא יודע להסביר מי שולח אותן.</p>
<p>ה-TTL שבמסמך היה נכון. הוא פשוט לא כל הסיפור. בשיעור הזה נחבר את כל השלבים של failover ב-DNS, נמצא את ה-caches שמתעלמים מה-TTL שלך, ונראה מתי DNS הוא הכלי הנכון ומתי load balancer. אחר כך נעבור על הטעויות שמאחורי ארבעים הדקות האלה, ונסיים בתרגיל שנותן לך מספר אמיתי למסמך.</p>`
    ),
    analogy: t(
      "Moving a shop and changing the sign is easy; getting customers to the new address is not. The sign is changed only after someone notices the old shop closed (detection), the city updates its directory overnight (publish), people's printed maps are good for a week (TTL), some customers saved the old address in their GPS forever (JVM cache), and the regulars never look at maps - they walk the same street out of habit (pooled connections). Your 'failover time' is when the last regular finds you.",
      "להעביר חנות ולהחליף שלט זה קל; להביא את הלקוחות לכתובת החדשה זה לא. את השלט מחליפים רק אחרי שמישהו שם לב שהחנות הישנה סגורה (זיהוי), העירייה מעדכנת את המדריך בלילה (פרסום), המפות המודפסות של האנשים תקפות לשבוע (TTL), חלק מהלקוחות שמרו את הכתובת הישנה ב-GPS לתמיד (cache של JVM), והקבועים בכלל לא מסתכלים במפות - הם הולכים באותו רחוב מתוך הרגל (חיבורים ב-pool). זמן ה-failover שלך הוא הרגע שבו הלקוח הקבוע האחרון מוצא אותך."
    ),
    sections: [
      {
        h: t("Why \"TTL 60\" isn't \"one minute\"", "למה \"TTL 60\" זה לא \"דקה אחת\""),
        body: t(
`<p>The TTL is only one of five stages, and each one starts when the previous one ends:</p>
<pre>T_failover = T_detect + T_publish + T_resolver + T_client + T_connection
T_detect   = interval x failure_threshold (+ probe timeout)</pre>
<p>Now put real numbers into it, for three common configurations:</p>
<table>
<tr><th>Stage</th><th>Route 53, standard</th><th>Route 53, fast + tuned</th><th>Traffic Manager defaults</th></tr>
<tr><td>Detect</td><td>30 s × 3 = ~90 s</td><td>10 s × 2 = ~20 s</td><td>30 s, 4th consecutive failure = ~90-120 s</td></tr>
<tr><td>Publish to all name servers</td><td>typically under 60 s</td><td>typically under 60 s</td><td>seconds</td></tr>
<tr><td>Resolver cache (record TTL)</td><td>60 s (ALB alias)</td><td>60 s</td><td>profile TTL, e.g. 30-60 s</td></tr>
<tr><td>Client cache</td><td>0 s - forever</td><td>0 s - forever</td><td>0 s - forever</td></tr>
<tr><td>Existing connections</td><td>until they break</td><td>until they break</td><td>until they break</td></tr>
<tr><td><strong>Typical median</strong></td><td><strong>~3-4 min</strong></td><td><strong>~1.5-2 min</strong></td><td><strong>~2.5-3 min</strong></td></tr>
</table>
<p>A median of a few minutes is fine for regional DR. The <strong>tail</strong> is what pages you: the 5-20% of traffic that still hits the dead region after 10 minutes. It comes from clients with their own caches and from long-lived connections, the two rows in the table that have no upper limit.</p>
<p>This changes how you design in two ways. First, a TTL shorter than 30-60 s buys almost nothing. Detection dominates, and many resolvers enforce a minimum TTL anyway, while the query volume and the cost multiply. Second, if the tail must take seconds, the old region has to <strong>actively refuse</strong> traffic: return 503 and close connections, or stop announcing. DNS alone affects only <em>new</em> lookups.</p>
<blockquote>💡 Real world: AWS RDS Multi-AZ failover works by flipping the DNS record of the DB endpoint to the standby. The DB is ready in 1-2 minutes. The application that cached the old IP, or whose pool holds connections to the dead primary, is ready whenever it notices. Most "RDS failover took 15 minutes" stories are client-side.</blockquote>
<p>So who exactly is holding on to the old address?</p>`,
`<p>ה-TTL הוא רק אחד מחמישה שלבים, וכל שלב מתחיל כשהקודם נגמר:</p>
<pre>T_failover = T_detect + T_publish + T_resolver + T_client + T_connection
T_detect   = interval x failure_threshold (+ probe timeout)</pre>
<p>עכשיו נציב מספרים אמיתיים, לשלוש הגדרות נפוצות:</p>
<table>
<tr><th>שלב</th><th>Route 53, standard</th><th>Route 53, fast ומכוונן</th><th>Traffic Manager בברירת מחדל</th></tr>
<tr><td>זיהוי</td><td>30 s × 3, בערך 90 שניות</td><td>10 s × 2, בערך 20 שניות</td><td>30 שניות, הכשלון הרביעי ברצף: בערך 90-120 שניות</td></tr>
<tr><td>פרסום לכל ה-name servers</td><td>בדרך כלל פחות מ-60 שניות</td><td>בדרך כלל פחות מ-60 שניות</td><td>שניות</td></tr>
<tr><td>Cache ב-resolver (ה-TTL של הרשומה)</td><td>60 שניות (alias ל-ALB)</td><td>60 שניות</td><td>ה-TTL של ה-profile, למשל 30-60 שניות</td></tr>
<tr><td>Cache ב-client</td><td>מאפס ועד לנצח</td><td>מאפס ועד לנצח</td><td>מאפס ועד לנצח</td></tr>
<tr><td>חיבורים קיימים</td><td>עד שהם נשברים</td><td>עד שהם נשברים</td><td>עד שהם נשברים</td></tr>
<tr><td><strong>חציון טיפוסי</strong></td><td><strong>בערך 3-4 דקות</strong></td><td><strong>בערך 1.5-2 דקות</strong></td><td><strong>בערך 2.5-3 דקות</strong></td></tr>
</table>
<p>חציון של כמה דקות הוא בסדר גמור ל-DR בין regions. מה שמעיר אותך בלילה הוא <strong>הזנב</strong>: 5-20% מה-traffic שעדיין מגיעים ל-region המת אחרי 10 דקות. הם באים מ-clients עם caches משלהם ומחיבורים ארוכים, שתי השורות בטבלה שאין להן גבול עליון.</p>
<p>זה משנה את התכנון בשתי דרכים. ראשית, TTL קצר מ-30-60 שניות כמעט לא נותן כלום. הזיהוי שולט בזמן, והרבה resolvers ממילא כופים TTL מינימלי, אבל כמות השאילתות והעלות מוכפלות. שנית, אם הזנב חייב לקחת שניות, ה-region הישן צריך <strong>לסרב באופן פעיל</strong> ל-traffic: להחזיר 503 ולסגור חיבורים, או להפסיק להכריז. DNS לבד משפיע רק על lookups <em>חדשים</em>.</p>
<blockquote>💡 מהשטח: ה-failover של AWS RDS Multi-AZ עובד בהחלפת רשומת ה-DNS של ה-endpoint של ה-DB ל-standby. ה-DB מוכן תוך 1-2 דקות. האפליקציה ששמרה את ה-IP הישן, או שה-pool שלה מחזיק חיבורים ל-primary המת, מוכנה מתי שהיא שמה לב. רוב הסיפורים של "ה-failover של RDS לקח רבע שעה" הם בצד ה-client.</blockquote>
<p>אז מי בדיוק נאחז בכתובת הישנה?</p>`
        )
      },
      {
        h: t("The caches that ignore your TTL", "ה-caches שמתעלמים מה-TTL שלך"),
        body: t(
`<p>A TTL is a request, not a contract. Between your record and a socket there are several layers, and each one decides for itself how long to remember:</p>
<table>
<tr><th>Layer</th><th>Behaviour</th><th>What to do</th></tr>
<tr><td>Recursive resolvers</td><td>Some clamp a minimum TTL (Unbound <code>cache-min-ttl</code>, some ISPs use 300 s+). With serve-stale (RFC 8767) they keep answering with expired data for 1-3 days if your authoritative servers are unreachable, using a 30 s TTL.</td><td>Assume 1-5 min for most users; serve-stale helps you during a DNS-provider outage.</td></tr>
<tr><td>Java (JVM)</td><td><code>networkaddress.cache.ttl</code>: 30 s in OpenJDK by default, <strong>forever</strong> if a security manager is installed (old app servers). Negative answers: 10 s. Set in <code>java.security</code>, not with <code>-D</code>.</td><td>Set it explicitly (e.g. 30) in the image; check old base images.</td></tr>
<tr><td>Go, Node.js, Python</td><td>No built-in DNS cache: each new connection resolves through the OS. But their HTTP clients reuse keep-alive connections.</td><td>Watch the connection pool, not DNS.</td></tr>
<tr><td>OS</td><td>glibc does not cache; systemd-resolved and nscd do (respecting TTL); Windows DNS Client caches.</td><td><code>resolvectl statistics</code>, <code>ipconfig /displaydns</code></td></tr>
<tr><td>Browsers</td><td>Chrome keeps its own host cache (about a minute when using the OS resolver) and reuses HTTP/2 connections, even coalescing several hostnames onto one.</td><td>Old connections are closed only when the server closes them.</td></tr>
<tr><td>Connection pools</td><td>JDBC pools (HikariCP <code>maxLifetime</code> default 30 min), HTTP keep-alive, gRPC channels and AMQP/Kafka clients keep sockets to the old IP and never re-resolve while the socket lives.</td><td>Cap connection lifetime (e.g. 5 min); on gRPC servers set <code>MAX_CONNECTION_AGE</code>.</td></tr>
</table>
<p>The last row surprises people most. A connection pool doesn't cache DNS at all. It keeps a socket to the old IP and has no reason to ask again. Check what your own machines hold right now:</p>
<pre># What is cached right now, and for how long?
$ resolvectl statistics | grep -i cache
$ grep -E '^networkaddress' $JAVA_HOME/conf/security/java.security
#networkaddress.cache.ttl=-1          &lt;- commented out = implementation default
networkaddress.cache.negative.ttl=10
$ ss -tnp state established '( dport = :5432 )' | head   # pooled DB connections and their peer IPs</pre>
<p>The first command shows the cache of the OS. The second shows the JVM setting, and the commented-out line means that the default of your JVM applies, so check which one it is. The third lists the open database connections with the IP on the other side, and those are the connections that will survive a failover.</p>
<blockquote>⚠️ Production tip: after a DNS failover, look at the <em>established connections</em> to the old region's IPs (the LB metric "active connections", <code>ss</code> on clients). If they don't drop, DNS did its job and the clients did not. Make the old side close them.</blockquote>
<p>The same caches also matter on a calm day, when you want to send only a little traffic somewhere.</p>`,
`<p>ה-TTL הוא בקשה, לא חוזה. בין הרשומה שלך ל-socket יש כמה שכבות, וכל אחת מחליטה בעצמה כמה זמן לזכור:</p>
<table>
<tr><th>שכבה</th><th>התנהגות</th><th>מה עושים</th></tr>
<tr><td>Recursive resolvers</td><td>חלקם כופים TTL מינימלי (<code>cache-min-ttl</code> ב-Unbound, ספקי אינטרנט מסוימים משתמשים ב-300 שניות ויותר). עם serve-stale (RFC 8767) הם ממשיכים לענות עם מידע שפג תוקפו עד 1-3 ימים אם השרתים ה-authoritative שלך לא זמינים, עם TTL של 30 שניות.</td><td>להניח 1-5 דקות לרוב המשתמשים; serve-stale עוזר לך בזמן תקלה אצל ספק ה-DNS.</td></tr>
<tr><td>Java (JVM)</td><td><code>networkaddress.cache.ttl</code>: ב-OpenJDK ברירת המחדל היא 30 שניות, ו<strong>לנצח</strong> אם מותקן security manager (שרתי אפליקציה ישנים). תשובות שליליות: 10 שניות. מגדירים ב-<code>java.security</code>, לא עם <code>-D</code>.</td><td>להגדיר במפורש (למשל 30) ב-image; לבדוק base images ישנים.</td></tr>
<tr><td>Go, Node.js, Python</td><td>אין להם cache מובנה ל-DNS: כל חיבור חדש עושה resolve דרך ה-OS. אבל ה-HTTP clients שלהם משתמשים שוב בחיבורי keep-alive.</td><td>לשים עין על ה-connection pool, לא על ה-DNS.</td></tr>
<tr><td>מערכת ההפעלה</td><td>glibc לא עושה cache; systemd-resolved ו-nscd כן (לפי ה-TTL); ה-DNS Client של Windows שומר ב-cache.</td><td><code>resolvectl statistics</code>, <code>ipconfig /displaydns</code></td></tr>
<tr><td>דפדפנים</td><td>ל-Chrome יש host cache משלו (בערך דקה כשהוא משתמש ב-resolver של ה-OS), והוא משתמש שוב בחיבורי HTTP/2, ואפילו מאחד כמה hostnames על חיבור אחד.</td><td>חיבורים ישנים נסגרים רק כשהשרת סוגר אותם.</td></tr>
<tr><td>Connection pools</td><td>pools של JDBC (ב-HikariCP ברירת המחדל של <code>maxLifetime</code> היא 30 דקות), keep-alive של HTTP, channels של gRPC ו-clients של AMQP/Kafka מחזיקים sockets ל-IP הישן ולא עושים resolve מחדש כל עוד ה-socket חי.</td><td>להגביל את משך החיים של חיבור (למשל 5 דקות); בשרתי gRPC להגדיר <code>MAX_CONNECTION_AGE</code>.</td></tr>
</table>
<p>השורה האחרונה מפתיעה אנשים יותר מכולן. connection pool בכלל לא שומר DNS ב-cache. הוא מחזיק socket ל-IP הישן, ואין לו סיבה לשאול שוב. בדוק מה המכונות שלך מחזיקות עכשיו:</p>
<pre># What is cached right now, and for how long?
$ resolvectl statistics | grep -i cache
$ grep -E '^networkaddress' $JAVA_HOME/conf/security/java.security
#networkaddress.cache.ttl=-1          &lt;- commented out = implementation default
networkaddress.cache.negative.ttl=10
$ ss -tnp state established '( dport = :5432 )' | head   # pooled DB connections and their peer IPs</pre>
<p>הפקודה הראשונה מראה את ה-cache של מערכת ההפעלה. השנייה מראה את ההגדרה של ה-JVM, והשורה שבהערה אומרת שתקפה ברירת המחדל של ה-JVM שלך, אז בדוק מהי. השלישית מציגה את החיבורים הפתוחים לדאטהבייס עם ה-IP של הצד השני, ואלה החיבורים שישרדו failover.</p>
<blockquote>⚠️ טיפ לפרודקשן: אחרי failover ב-DNS, הסתכל על <em>החיבורים הפתוחים</em> ל-IP-ים של ה-region הישן (מטריקת "active connections" של ה-LB, <code>ss</code> על ה-clients). אם הם לא יורדים, ה-DNS עשה את העבודה שלו וה-clients לא. גרום לצד הישן לסגור אותם.</blockquote>
<p>לאותם caches יש משמעות גם ביום רגוע, כשאתה רוצה לשלוח למקום מסוים רק קצת traffic.</p>`
        )
      },
      {
        h: t("A 5% canary that sends 15%: DNS or load balancer?", "Canary של 5% ששולח 15%: ב-DNS או ב-load balancer?"),
        body: t(
`<p>Weighted DNS splits <em>resolver caches</em>, not users or requests. That's fine for moving whole regions or providers, and poor for a precise canary of a new release. Let's do the math.</p>
<p>With weights of 95/5, each resolver query has a 5% chance of getting green, and that answer serves everyone behind the resolver for the TTL. Suppose that 40% of your users sit behind three big resolvers (a mobile carrier, Google, a corporate proxy). One lucky query can send 15% of all traffic to green for a minute, and the next minute sends 0%. The average converges to 5%, but minute by minute it's lumpy. Rollback isn't instant either: weight 0 still leaves cached answers for the TTL, plus the client tail.</p>
<p>A load balancer decides per request, so it has none of these problems. It has others:</p>
<table>
<tr><th></th><th>DNS weighted / blue-green</th><th>LB weighted target groups / mesh</th></tr>
<tr><td>Split precision</td><td>Per resolver cache; lumpy at small %</td><td>Per request; exact 1%</td></tr>
<tr><td>Rollback time</td><td>TTL + client tail (minutes)</td><td>Seconds</td></tr>
<tr><td>Sticky users</td><td>Accidentally (by resolver)</td><td>Explicitly (cookie, header)</td></tr>
<tr><td>Crosses regions / clouds / providers</td><td>Yes - its main strength</td><td>Usually within one LB</td></tr>
<tr><td>Protocols</td><td>Any</td><td>What the LB speaks</td></tr>
</table>
<p>This is how the precise split looks on an ALB, with two target groups behind one listener:</p>
<pre># ALB: exact per-request 90/10 split between two target groups
aws elbv2 modify-listener --listener-arn $LISTENER --default-actions '[{
  "Type":"forward","ForwardConfig":{"TargetGroups":[
    {"TargetGroupArn":"'$TG_BLUE'","Weight":90},
    {"TargetGroupArn":"'$TG_GREEN'","Weight":10}]}}]'</pre>
<p>Exactly one request in ten goes to green, and changing the weights back takes effect in seconds.</p>
<p>So the rule of thumb is <strong>DNS for where</strong> (which region, which cloud, which CDN vendor), and <strong>LB or mesh for which version</strong>. A DNS cutover between two whole stacks is still a valid blue/green. Just plan for the old stack to serve the tail for an hour, and decommission it only when its traffic is near zero.</p>
<blockquote>💡 Real world: migrating from one CDN to another is the textbook job for weighted DNS: 1%, 10%, 50%, 100% over two weeks, comparing error rates and cache hit ratios per vendor. Nobody minds that the split is lumpy, and the LB can't help because the CDNs are in front of it.</blockquote>
<p>For moving a region, then, DNS is the right choice. Why did it take forty minutes?</p>`,
`<p>weighted DNS מחלק <em>caches של resolvers</em>, לא משתמשים ולא בקשות. זה מצוין להזזה של regions שלמים או ספקים, וגרוע ל-canary מדויק של גרסה חדשה. בוא נעשה את החשבון.</p>
<p>עם משקלים של 95/5, לכל שאילתה של resolver יש סיכוי של 5% לקבל את green, והתשובה הזאת משרתת את כל מי שמאחורי ה-resolver למשך ה-TTL. נניח ש-40% מהמשתמשים שלך יושבים מאחורי שלושה resolvers גדולים (ספק סלולר, Google, proxy ארגוני). שאילתה אחת "בת מזל" יכולה לשלוח 15% מכל ה-traffic ל-green למשך דקה, ובדקה הבאה 0%. הממוצע מתכנס ל-5%, אבל מדקה לדקה החלוקה קופצת. גם ה-rollback לא מיידי: משקל 0 עדיין משאיר תשובות ב-cache למשך ה-TTL, ועוד הזנב של ה-clients.</p>
<p>load balancer מחליט לכל בקשה, ולכן אין לו אף אחת מהבעיות האלה. יש לו אחרות:</p>
<table>
<tr><th></th><th>Weighted או blue-green ב-DNS</th><th>Weighted target groups ב-LB או mesh</th></tr>
<tr><td>דיוק החלוקה</td><td>לפי cache של resolver; גושי באחוזים קטנים</td><td>לכל בקשה; 1% מדויק</td></tr>
<tr><td>זמן rollback</td><td>TTL ועוד הזנב של ה-clients (דקות)</td><td>שניות</td></tr>
<tr><td>משתמשים "דביקים"</td><td>במקרה (לפי resolver)</td><td>במפורש (cookie, header)</td></tr>
<tr><td>חוצה regions, עננים, ספקים</td><td>כן - זה החוזק העיקרי שלו</td><td>בדרך כלל בתוך LB אחד</td></tr>
<tr><td>פרוטוקולים</td><td>כל פרוטוקול</td><td>מה שה-LB מדבר</td></tr>
</table>
<p>ככה נראית החלוקה המדויקת ב-ALB, עם שתי target groups מאחורי listener אחד:</p>
<pre># ALB: exact per-request 90/10 split between two target groups
aws elbv2 modify-listener --listener-arn $LISTENER --default-actions '[{
  "Type":"forward","ForwardConfig":{"TargetGroups":[
    {"TargetGroupArn":"'$TG_BLUE'","Weight":90},
    {"TargetGroupArn":"'$TG_GREEN'","Weight":10}]}}]'</pre>
<p>בקשה אחת מכל עשר הולכת ל-green, והחזרת המשקלים נכנסת לתוקף תוך שניות.</p>
<p>לכן כלל האצבע הוא <strong>DNS בשביל "לאן"</strong> (איזה region, איזה ענן, איזה ספק CDN), ו-<strong>LB או mesh בשביל "איזו גרסה"</strong>. מעבר ב-DNS בין שני stacks שלמים הוא עדיין blue/green לגיטימי. רק תכנן שה-stack הישן ימשיך לשרת את הזנב עוד שעה, ופרק אותו רק כשה-traffic שלו כמעט אפס.</p>
<blockquote>💡 מהשטח: מעבר מספק CDN אחד לאחר הוא העבודה הקלאסית של weighted DNS: 1%, 10%, 50%, 100% לאורך שבועיים, עם השוואה של error rate ו-cache hit ratio לכל ספק. לאף אחד לא אכפת שהחלוקה לא חלקה, וה-LB לא יכול לעזור כי ה-CDN-ים יושבים לפניו.</blockquote>
<p>כלומר, כדי להזיז region, DNS הוא הבחירה הנכונה. אז למה זה לקח ארבעים דקות?</p>`
        )
      },
      {
        h: t("The mistakes that turn 2 minutes into 40", "הטעויות שהופכות 2 דקות ל-40"),
        body: t(
`<p>Almost every slow DNS failover is one of the seven below. The encouraging part is that you can see all of them in the configuration, before the incident.</p>
<ol>
<li><strong>A long TTL that nobody lowered.</strong> The record was set to 3600 or 86400 "for performance", and resolvers keep the old answer for up to that long. Check the TTL of every CNAME in the chain too, because the longest one wins.</li>
<li><strong>A health check that is always green.</strong> It probes <code>/</code>, which nginx or the CDN serves as a static 200 while the app and the DB are dead. Or <code>/</code> returns a 301 to the login page, and Route 53 counts 2xx <em>and 3xx</em> as healthy. Probe a path that exercises the region's critical dependency (e.g. <code>/healthz/region</code>, which does one cheap DB read), and match a string in the body if possible.</li>
<li><strong>A health check on the wrong thing.</strong> It probes the load balancer's DNS name and not the app, or it relies on <code>EvaluateTargetHealth</code> while the LB still has one "healthy" target that returns errors.</li>
<li><strong>Silent fail-open.</strong> A firewall or WAF blocks the probes, because the allow-list doesn't include the checkers' ranges. Now <em>every</em> endpoint is unhealthy, so the manager returns all of them and nothing looks wrong, until you need a failover and it can't happen. Alert on the status of the health check itself.</li>
<li><strong>Clients that never re-resolve</strong>: a JVM that caches forever, 30-minute pool lifetimes, gRPC channels without a max connection age. We met them two sections ago.</li>
<li><strong>A secondary that can't take the load.</strong> Failover works, and then the standby region falls over at 3× its usual traffic. DNS can't fix capacity. Pre-scale, or use a warm standby sized for the whole load.</li>
<li><strong>Flapping failback.</strong> The primary recovers for 40 s, traffic swings back, and it dies again. Require more successes to come back than failures to leave, or fail back manually.</li>
</ol>
<blockquote>⚠️ Production tip: write the failover settings into the review checklist of every public record: TTL (whole chain), health check path and what it proves, interval × threshold, alert on check status, client connection lifetimes. Ten minutes of review beats forty minutes of incident.</blockquote>
<p>With all seven fixed, you still have only an estimate. The number for the document has to be measured.</p>`,
`<p>כמעט כל failover איטי ב-DNS הוא אחת משבע הטעויות שלמטה. החלק המעודד הוא שאפשר לראות את כולן בהגדרות, עוד לפני התקלה.</p>
<ol>
<li><strong>TTL ארוך שאף אחד לא הוריד.</strong> הרשומה הוגדרה ל-3600 או 86400 "בשביל ביצועים", ו-resolvers מחזיקים את התשובה הישנה עד הזמן הזה. בדוק גם את ה-TTL של כל CNAME בשרשרת, כי הארוך ביותר מנצח.</li>
<li><strong>Health check שתמיד ירוק.</strong> הוא בודק את <code>/</code>, ש-nginx או ה-CDN מגישים כ-200 סטטי בזמן שהאפליקציה וה-DB מתים. או ש-<code>/</code> מחזיר 301 לדף ה-login, ו-Route 53 מחשיב 2xx <em>וגם 3xx</em> כבריא. בדוק path שמפעיל את התלות הקריטית של ה-region (למשל <code>/healthz/region</code>, שעושה קריאה זולה אחת מה-DB), ועשה string matching על ה-body אם אפשר.</li>
<li><strong>Health check על הדבר הלא נכון.</strong> הוא בודק את שם ה-DNS של ה-load balancer ולא את האפליקציה, או מסתמך על <code>EvaluateTargetHealth</code> כשל-LB עדיין יש target "בריא" אחד שמחזיר שגיאות.</li>
<li><strong>Fail-open שקט.</strong> ה-firewall או ה-WAF חוסמים את ה-probes, כי הטווחים של ה-checkers לא נמצאים ב-allowlist. עכשיו <em>כל</em> ה-endpoints לא בריאים, ולכן ה-manager מחזיר את כולם ושום דבר לא נראה שבור, עד שצריך failover והוא לא יכול לקרות. הגדר alert על הסטטוס של ה-health check עצמו.</li>
<li><strong>Clients שאף פעם לא עושים resolve מחדש</strong>: JVM ששומר לנצח, pools עם חיים של 30 דקות, channels של gRPC בלי max connection age. פגשנו אותם לפני שני חלקים.</li>
<li><strong>Secondary שלא מחזיק את העומס.</strong> ה-failover עובד, ואז ה-region המשני קורס תחת פי 3 מה-traffic הרגיל שלו. DNS לא מתקן קיבולת. עשה pre-scale, או החזק warm standby בגודל של כל העומס.</li>
<li><strong>Failback שמקפץ.</strong> ה-primary מתאושש ל-40 שניות, ה-traffic חוזר אליו, והוא מת שוב. דרוש יותר הצלחות כדי לחזור מאשר כשלונות כדי לצאת, או עשה failback ידני.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: הכנס את הגדרות ה-failover לצ'קליסט של ה-review לכל רשומה ציבורית: TTL (של כל השרשרת), ה-path של ה-health check ומה הוא מוכיח, מרווח × threshold, alert על סטטוס הבדיקה, ומשך החיים של חיבורים ב-clients. עשר דקות של review עדיפות על ארבעים דקות של תקלה.</blockquote>
<p>גם אם תיקנת את כל השבע, עדיין יש לך רק הערכה. את המספר למסמך צריך למדוד.</p>`
        )
      },
      {
        h: t("The drill that gives you the real number", "התרגיל שנותן לך את המספר האמיתי"),
        body: t(
`<p>Your real RTO comes from a drill, not from the sum of the config values. Measure from three angles at the same time, because each one sees a different stage: what resolvers answer, what a client experiences, and where the traffic really lands.</p>
<pre># 1. What resolvers answer, every 5 s, from several vantage points
while true; do
  ts=$(date -u +%H:%M:%S)
  for r in 8.8.8.8 1.1.1.1 9.9.9.9 169.254.169.253; do
    echo "$ts $r $(dig @$r api.shop.example A +short | tr '\\n' ' ')"
  done; sleep 5
done | tee dns-answers.log

# 2. What a real client experiences (new connection each time)
while true; do
  curl -s -o /dev/null -w "$(date -u +%T) %{remote_ip} %{http_code} %{time_total}\\n" \\
    --max-time 3 https://api.shop.example/healthz/region
  sleep 1
done | tee client.log

# 3. Where traffic actually lands: per-region request rate from LB / ingress metrics
#    (CloudWatch RequestCount per ALB, Azure Front Door/AppGW metrics, Prometheus)</pre>
<p>The first loop asks four resolvers every five seconds, so you see when each one learns the new address. The second opens a new connection every second and logs the IP it reached, the status and the time. The third is on your dashboards.</p>
<p>With the loops running, evacuate the primary with the switch you would use for real: an inverted health check, a Route 53 ARC routing control, disabling the endpoint in Traffic Manager, or a trickle ratio of 1 in Cloud DNS. Then write down:</p>
<ul>
<li><strong>Five times.</strong> <strong>T0</strong>: the switch is flipped. <strong>T1</strong>: the first resolver returns the new IP. <strong>T2</strong>: all four resolvers return it. <strong>T3</strong>: 95% of requests land in the secondary region. <strong>T4</strong>: the old region gets under 1% of the traffic.</li>
<li><strong>The health of the secondary</strong> during the surge: its error rate and p99, and whether autoscaling kept up.</li>
<li><strong>Who is still talking to the old region at T4</strong>, from the LB access logs by user agent or source. That list is your homework.</li>
</ul>
<p>Fail back gradually (weights 10%, 50%, 100%), and repeat the drill quarterly for tier-0 services.</p>
<blockquote>💡 Real world: teams that run this drill for the first time usually find T2 around 2 minutes, and T4 somewhere between 20 minutes and "never": a batch job or a partner integration on an old JVM. Finding that on a Tuesday afternoon is the whole point.</blockquote>
<p>Now correct the DR document. Replace "TTL 60, RTO one minute" with the T3 you measured, and add the list of clients that stay behind. If you remember one thing, remember that DNS moves new lookups, and the old connections are yours to close.</p>
<p>To run such drills regularly, continue with <a href="#/lesson/rel-dr-drills">DR drills</a>. If minutes are too long for you, go back to the anycast front doors in <a href="#/lesson/traffic-managers-compared">traffic managers compared</a>.</p>`,
`<p>ה-RTO האמיתי שלך מגיע מתרגיל, ולא מסכום של ערכי config. מדוד משלוש זוויות באותו זמן, כי כל אחת רואה שלב אחר: מה עונים ה-resolvers, מה חווה client, ולאן ה-traffic באמת מגיע.</p>
<pre># 1. What resolvers answer, every 5 s, from several vantage points
while true; do
  ts=$(date -u +%H:%M:%S)
  for r in 8.8.8.8 1.1.1.1 9.9.9.9 169.254.169.253; do
    echo "$ts $r $(dig @$r api.shop.example A +short | tr '\\n' ' ')"
  done; sleep 5
done | tee dns-answers.log

# 2. What a real client experiences (new connection each time)
while true; do
  curl -s -o /dev/null -w "$(date -u +%T) %{remote_ip} %{http_code} %{time_total}\\n" \\
    --max-time 3 https://api.shop.example/healthz/region
  sleep 1
done | tee client.log

# 3. Where traffic actually lands: per-region request rate from LB / ingress metrics
#    (CloudWatch RequestCount per ALB, Azure Front Door/AppGW metrics, Prometheus)</pre>
<p>הלולאה הראשונה שואלת ארבעה resolvers כל חמש שניות, וככה רואים מתי כל אחד לומד את הכתובת החדשה. השנייה פותחת חיבור חדש בכל שנייה ורושמת את ה-IP שאליו הגיעה, את ה-status ואת הזמן. השלישית נמצאת בדשבורדים שלך.</p>
<p>כשהלולאות רצות, פנה את ה-primary עם המתג שהיית משתמש בו באמת: inverted health check, routing control של Route 53 ARC, השבתה של ה-endpoint ב-Traffic Manager, או trickle ratio של 1 ב-Cloud DNS. ואז רשום:</p>
<ul>
<li><strong>חמישה זמנים.</strong> <strong>T0</strong>: המתג הופעל. <strong>T1</strong>: ה-resolver הראשון מחזיר את ה-IP החדש. <strong>T2</strong>: כל ארבעת ה-resolvers מחזירים אותו. <strong>T3</strong>: 95% מהבקשות נוחתות ב-region המשני. <strong>T4</strong>: ה-region הישן מקבל פחות מ-1% מה-traffic.</li>
<li><strong>מצב ה-region המשני</strong> בזמן הגל: ה-error rate וה-p99 שלו, והאם ה-autoscaling עמד בקצב.</li>
<li><strong>מי עדיין מדבר עם ה-region הישן ב-T4</strong>, מתוך ה-access logs של ה-LB לפי user agent או מקור. הרשימה הזאת היא שיעורי הבית שלך.</li>
</ul>
<p>עשה failback בהדרגה (משקלים של 10%, 50%, 100%), וחזור על התרגיל כל רבעון לשירותי tier-0.</p>
<blockquote>💡 מהשטח: צוותים שמריצים את התרגיל בפעם הראשונה מוצאים בדרך כלל T2 של בערך 2 דקות, ו-T4 איפשהו בין 20 דקות ל"אף פעם": איזה batch job או אינטגרציה של שותף על JVM ישן. למצוא את זה ביום שלישי אחר הצהריים זו כל הנקודה.</blockquote>
<p>עכשיו תקן את מסמך ה-DR. החלף את "TTL 60, RTO של דקה" ב-T3 שמדדת, והוסף את רשימת ה-clients שנשארים מאחור. אם תזכור דבר אחד, זכור ש-DNS מזיז lookups חדשים, ואת החיבורים הישנים אתה צריך לסגור.</p>
<p>כדי להריץ תרגילים כאלה באופן קבוע, המשך אל <a href="#/lesson/rel-dr-drills">תרגילי DR</a>. אם דקות זה ארוך מדי בשבילך, חזור אל ה-front doors של anycast בשיעור על <a href="#/lesson/traffic-managers-compared">השוואת traffic managers</a>.</p>`
        )
      }
    ],
    diagram: `t=0      region dies
t+20-90s health checks fail interval x threshold      [T_detect]
t+~2min  name servers answer the secondary             [T_publish]
t+3min   most resolver caches expired (TTL 60)        [T_resolver]
t+?      browser / OS / JVM caches expire             [T_client]
t+??     pooled connections finally break             [T_connection]  <- the tail
fix the tail: old side returns 503 + closes connections; cap pool/channel lifetime`,
    handsOn: [
      { cmd: "for i in 1 2 3; do dig @8.8.8.8 www.amazon.com A +noall +answer | head -3; sleep 10; done", what: t("Watch real TTLs count down in a public resolver's cache, then reset when it refreshes.", "לראות TTL-ים אמיתיים יורדים ב-cache של resolver ציבורי, ומתאפסים כשהוא מרענן.") },
      { cmd: "java -XshowSettings:properties -version 2>&1 | grep -i security; grep -n networkaddress $JAVA_HOME/conf/security/java.security", what: t("Check how your JVM image caches DNS (positive and negative TTL).", "לבדוק איך ה-image של ה-JVM שלך שומר DNS ב-cache (TTL חיובי ושלילי).") },
      { cmd: "aws route53 get-health-check-status --health-check-id $HC --query 'HealthCheckObservations[].[Region,StatusReport.Status]' --output table", what: t("See what each Route 53 checker region currently thinks of your endpoint.", "לראות מה כל region של checkers ב-Route 53 חושב עכשיו על ה-endpoint שלך.") },
      { cmd: "curl -s -o /dev/null -w '%{remote_ip} %{http_code}\\n' https://example.com/ ; curl -sI https://example.com/ | head -1", what: t("Check what your health-check path really returns - a 301 or a static 200 means it proves nothing.", "לבדוק מה ה-path של ה-health check שלך באמת מחזיר - 301 או 200 סטטי אומרים שהוא לא מוכיח כלום.") }
    ],
    mnemonic: t(
      "\"Detect, Publish, Resolve, Cache, Connect\" - five clocks, and the last one never stops unless the server hangs up.",
      "\"Detect, Publish, Resolve, Cache, Connect\" - חמישה שעונים, והאחרון לא נעצר אף פעם אלא אם השרת מנתק."
    ),
    pitfalls: [
      t("Promising 'failover in 60 s' because the TTL is 60: detection, publication and client caches add minutes, and pooled connections add an open-ended tail.", "להבטיח 'failover תוך 60 שניות' כי ה-TTL הוא 60: זיהוי, פרסום ו-caches ב-clients מוסיפים דקות, וחיבורים ב-pool מוסיפים זנב בלי סוף."),
      t("Pointing the health check at / or at a page cached by the CDN, so it stays green while the region is broken (and 3xx counts as healthy on Route 53).", "לכוון את ה-health check ל-/ או לדף שה-CDN שומר ב-cache, וכך הוא נשאר ירוק כשה-region שבור (ו-3xx נחשב בריא ב-Route 53)."),
      t("Not alerting on health-check status: blocked probes make every endpoint unhealthy, the manager fails open, and failover is silently disabled.", "לא להגדיר alert על סטטוס ה-health check: probes חסומים הופכים כל endpoint ללא בריא, ה-manager עושה fail open, וה-failover מבוטל בשקט."),
      t("Using weighted DNS for a 1% release canary: the split follows resolver caches and rollback waits for TTLs. Use LB or mesh weights for versions.", "להשתמש ב-weighted DNS ל-canary של 1% לגרסה: החלוקה הולכת לפי caches של resolvers וה-rollback מחכה ל-TTL-ים. לגרסאות משתמשים במשקלים של LB או mesh.")
    ],
    interview: [
      {
        q: t("Your DNS failover has TTL 60 and fast health checks, but 15% of traffic still hits the dead region after 20 minutes. Where do you look?", "ל-DNS failover שלך יש TTL של 60 ו-health checks מהירים, אבל 15% מה-traffic עדיין מגיעים ל-region המת אחרי 20 דקות. איפה אתה מחפש?"),
        a: t("First confirm DNS did its part: dig against several resolvers and the authoritative servers all return the secondary. Then it's client-side: identify the remaining sources in the old region's LB logs, and check their DNS caching (JVM networkaddress.cache.ttl, an old security-manager setup caching forever) and especially connection reuse - JDBC pools with 30-minute lifetimes, HTTP keep-alive, gRPC channels. The immediate fix is to make the old region actively close connections or return 503 so clients reconnect and re-resolve; the lasting fix is capped connection lifetimes and an explicit JVM DNS TTL.", "קודם מוודאים שה-DNS עשה את שלו: dig מול כמה resolvers ומול השרתים ה-authoritative מחזיר את ה-secondary. אז הבעיה בצד ה-client: מזהים את המקורות שנשארו בלוגים של ה-LB ב-region הישן, ובודקים את ה-caching שלהם ל-DNS (networkaddress.cache.ttl ב-JVM, הגדרה ישנה עם security manager ששומרת לנצח) ובעיקר שימוש חוזר בחיבורים - pools של JDBC עם חיים של 30 דקות, keep-alive של HTTP, channels של gRPC. התיקון המיידי: לגרום ל-region הישן לסגור חיבורים באופן פעיל או להחזיר 503, כדי שה-clients יתחברו מחדש ויעשו resolve מחדש. התיקון הקבוע: הגבלת משך החיים של חיבורים ו-TTL מפורש ל-DNS ב-JVM.")
      },
      {
        q: t("Would you use DNS weights for a 5% canary of a new API version?", "היית משתמש במשקלים של DNS ל-canary של 5% לגרסה חדשה של API?"),
        a: t("Not as the primary mechanism. DNS splits per resolver cache, so a few big resolvers make the real share lumpy, I can't target specific users, and rollback waits for TTLs and client caches. I'd split per request at the LB (ALB weighted target groups, Front Door/GCP backend weights) or in the mesh, with automatic analysis. DNS weights are the right tool one level up: moving traffic between regions, clouds or CDN vendors, where lumpiness and minutes of rollback are acceptable.", "לא בתור המנגנון העיקרי. DNS מחלק לפי cache של resolver, אז כמה resolvers גדולים הופכים את החלק האמיתי לגושי, אני לא יכול לכוון למשתמשים מסוימים, וה-rollback מחכה ל-TTL-ים ול-caches של ה-clients. הייתי מחלק לכל בקשה ב-LB (weighted target groups ב-ALB, משקלי backends ב-Front Door או ב-GCP) או ב-mesh, עם ניתוח אוטומטי. משקלים ב-DNS הם הכלי הנכון רמה אחת למעלה: להזיז traffic בין regions, עננים או ספקי CDN, שם חלוקה גושית ו-rollback של דקות הם מקובלים.")
      }
    ],
    quiz: [
      {
        q: t("Route 53 health check: 30 s interval, failure threshold 3, record TTL 60. Roughly how long until most new lookups get the secondary?", "health check של Route 53: מרווח של 30 שניות, failure threshold של 3, TTL של 60 לרשומה. בערך כמה זמן עד שרוב ה-lookups החדשים מקבלים את ה-secondary?"),
        options: [
          t("About 60 seconds", "בערך 60 שניות"),
          t("About 3-4 minutes", "בערך 3-4 דקות"),
          t("About 24 hours", "בערך 24 שעות"),
          t("Instantly, health checks bypass caches", "מיד, health checks עוקפים caches")
        ],
        answer: 1,
        explain: t("~90 s to detect, up to ~60 s to publish, plus up to 60 s in resolver caches: about 3-4 minutes for most, longer for clients with their own caches.", "בערך 90 שניות לזיהוי, עד בערך 60 שניות לפרסום, ועוד עד 60 שניות ב-caches של resolvers: בערך 3-4 דקות לרוב, ויותר ל-clients עם caches משלהם."),
      },
      {
        q: t("The health check probes '/' and the site's / returns 301 to /login. The region's database is down. What does Route 53 see?", "ה-health check בודק את '/', וה-/ של האתר מחזיר 301 ל-/login. ה-DB של ה-region למטה. מה Route 53 רואה?"),
        options: [
          t("Unhealthy, because the redirect fails", "Unhealthy, כי ה-redirect נכשל"),
          t("Healthy, because 3xx within the time limit counts as healthy", "Healthy, כי 3xx בתוך מגבלת הזמן נחשב בריא"),
          t("Unknown until the certificate is validated", "לא ידוע עד שהתעודה מאומתת"),
          t("Unhealthy, because the DB is down", "Unhealthy, כי ה-DB למטה")
        ],
        answer: 1,
        explain: t("Route 53 HTTP(S) checks accept 2xx and 3xx and never look at the database. The check must target a path that exercises the critical dependency.", "בדיקות HTTP(S) של Route 53 מקבלות 2xx ו-3xx ולא מסתכלות על ה-DB. הבדיקה חייבת לפנות ל-path שמפעיל את התלות הקריטית."),
      },
      {
        q: t("A Java service still talks to the old database 25 minutes after an RDS failover; dig shows the new IP. Most likely cause?", "שירות Java עדיין מדבר עם ה-DB הישן 25 דקות אחרי failover של RDS; dig מראה את ה-IP החדש. מה הסיבה הסבירה?"),
        options: [
          t("The RDS endpoint TTL is 24 hours", "ה-TTL של ה-endpoint של RDS הוא 24 שעות"),
          t("The JDBC pool keeps existing connections (e.g. maxLifetime 30 min) and doesn't re-resolve", "ה-pool של JDBC מחזיק חיבורים קיימים (למשל maxLifetime של 30 דקות) ולא עושה resolve מחדש"),
          t("Route 53 serve-stale returned the old IP", "serve-stale של Route 53 החזיר את ה-IP הישן"),
          t("Negative caching of the new IP", "negative caching של ה-IP החדש")
        ],
        answer: 1,
        explain: t("DNS changed, but established pooled connections live until they break or reach maxLifetime (HikariCP default 30 min). Cap lifetimes and make the old side close connections.", "ה-DNS השתנה, אבל חיבורים פתוחים ב-pool חיים עד שהם נשברים או מגיעים ל-maxLifetime (ב-HikariCP ברירת המחדל היא 30 דקות). מגבילים משך חיים וגורמים לצד הישן לסגור חיבורים."),
      },
      {
        q: t("Every endpoint in your DNS traffic manager shows unhealthy, but users see no errors. What is happening?", "כל ה-endpoints ב-traffic manager שלך מסומנים לא בריאים, אבל משתמשים לא רואים שגיאות. מה קורה?"),
        options: [
          t("The manager is failing open and returning all endpoints - failover is effectively disabled", "ה-manager עושה fail open ומחזיר את כל ה-endpoints - ה-failover בפועל מבוטל"),
          t("Users are served from serve-stale caches", "המשתמשים מקבלים תשובות מ-caches של serve-stale"),
          t("DNS is down and clients use /etc/hosts", "ה-DNS למטה וה-clients משתמשים ב-/etc/hosts"),
          t("Nothing - unhealthy is the normal steady state", "כלום - unhealthy זה המצב הרגיל")
        ],
        answer: 0,
        explain: t("Route 53, Traffic Manager and Cloud DNS all return every endpoint when all are unhealthy. Usually probes are blocked; fix them and alert on check status.", "Route 53, Traffic Manager ו-Cloud DNS מחזירים את כל ה-endpoints כשכולם לא בריאים. בדרך כלל ה-probes חסומים; מתקנים אותם ומגדירים alert על סטטוס הבדיקה."),
      }
    ],
    playground: "dr",
    related: ["traffic-managers-compared", "plan-global-traffic", "net-dns-operations", "rel-dr-drills", "rel-deployments"]
  });

  /* ------------------------------------------------ glossary */
  G.push({ term: "SERVFAIL", track: "networking", lesson: "dns-records-resolution-lab",
    def: t("DNS response code meaning the resolver could not produce an answer: authoritative servers unreachable, broken delegation, or DNSSEC validation failure.", "קוד תשובה של DNS שאומר שה-resolver לא הצליח להפיק תשובה: השרתים ה-authoritative לא זמינים, delegation שבור, או כשל באימות DNSSEC.") });
  G.push({ term: "Glue record", track: "networking", lesson: "dns-records-resolution-lab",
    def: t("An A/AAAA record for a name server, published by the parent zone, needed when the name server lives inside the zone it serves (ns1.example.com for example.com).", "רשומת A/AAAA של name server שה-zone של ה-parent מפרסם, ונדרשת כשה-name server יושב בתוך ה-zone שהוא מגיש (ns1.example.com בשביל example.com).") });
  G.push({ term: "HTTPS record (SVCB)", track: "networking", lesson: "dns-records-resolution-lab", aliases: ["SVCB", "HTTPS RR"],
    def: t("DNS record type from RFC 9460 that tells clients before connecting which protocols (alpn, e.g. h3), ports, IP hints and ECH keys a service supports; its AliasMode works at the zone apex.", "סוג רשומת DNS מ-RFC 9460 שאומר ל-clients עוד לפני החיבור אילו פרוטוקולים (alpn, למשל h3), ports, רמזי IP ומפתחות ECH השירות תומך בהם; מצב ה-AliasMode שלה עובד ב-apex של ה-zone.") });
  G.push({ term: "EDNS Client Subnet", track: "networking", lesson: "traffic-managers-compared",
    def: t("EDNS option where a recursive resolver forwards a truncated client subnet (usually /24) to authoritative servers so geo and latency routing can see roughly where the user is; Google Public DNS sends it, Cloudflare 1.1.1.1 does not.", "אופציה של EDNS שבה ה-recursive resolver מעביר לשרתים ה-authoritative subnet מקוצר של ה-client (בדרך כלל /24), כדי שניתוב geo ו-latency יראו בערך איפה המשתמש; Google Public DNS שולח אותה, Cloudflare 1.1.1.1 לא.") });
  G.push({ term: "DNS traffic manager", track: "networking", lesson: "traffic-managers-compared",
    def: t("An authoritative DNS service that computes each answer from policy (weighted, latency, geo, failover) and health checks; it steers per resolver query and inherits DNS caching, unlike an anycast proxy.", "שירות DNS מסוג authoritative שמחשב כל תשובה לפי policy (weighted, latency, geo, failover) ו-health checks; הוא מנתב לכל שאילתה של resolver ויורש את ה-caching של DNS, בניגוד ל-proxy של anycast.") });
  G.push({ term: "Azure Traffic Manager", track: "networking", lesson: "traffic-managers-compared",
    def: t("Azure's DNS-based traffic manager: answers with a CNAME to the chosen endpoint using Priority, Weighted, Performance, Geographic, MultiValue or Subnet routing, with HTTP/HTTPS/TCP probes every 30 or 10 s.", "ה-traffic manager מבוסס ה-DNS של Azure: עונה עם CNAME ל-endpoint שנבחר לפי Priority, Weighted, Performance, Geographic, MultiValue או Subnet, עם probes של HTTP/HTTPS/TCP כל 30 או 10 שניות.") });
  G.push({ term: "Serve-stale", track: "networking", lesson: "dns-failover-in-practice",
    def: t("RFC 8767 resolver behaviour: when authoritative servers can't be reached, keep answering from expired cache entries (with a 30 s TTL) for up to 1-3 days instead of returning SERVFAIL.", "התנהגות resolver לפי RFC 8767: כשאי אפשר להגיע לשרתים ה-authoritative, ממשיכים לענות מרשומות שפגו ב-cache (עם TTL של 30 שניות) עד 1-3 ימים, במקום להחזיר SERVFAIL.") });

  /* ------------------------------------------------ scenario */
  INFRA.scenarios.push({
    id: "dns-failover-40-minutes",
    icon: "⏱️",
    title: t("Failover took 40 minutes instead of 2", "ה-failover לקח 40 דקות במקום 2"),
    start: "s1",
    steps: {
      s1: {
        text: t("14:02. The primary database in eu-west-1 is lost; the region's API returns 500 on every write. api.shop.example uses Route 53 failover records (PRIMARY eu-west-1, SECONDARY eu-central-1). The runbook says 'automatic failover in ~2 minutes'. At 14:09 the error rate is still 70% and Route 53 still answers with eu-west-1.",
               "14:02. ה-DB הראשי ב-eu-west-1 אבד; ה-API של ה-region מחזיר 500 על כל כתיבה. api.shop.example משתמש ברשומות failover של Route 53 (PRIMARY ב-eu-west-1, SECONDARY ב-eu-central-1). ה-runbook אומר 'failover אוטומטי תוך בערך 2 דקות'. ב-14:09 ה-error rate עדיין 70% ו-Route 53 עדיין עונה עם eu-west-1."),
        data: `$ dig @8.8.8.8 api.shop.example +noall +answer
api.shop.example.   41   IN  A   34.240.10.20      # eu-west-1 ALB

$ aws route53 get-health-check-status --health-check-id hc-euw1 \\
    --query 'HealthCheckObservations[].StatusReport.Status' --output text
Success: HTTP Status Code 301, Moved Permanently   (x8 regions)`,
        choices: [
          { label: t("Look at what the health check actually probes", "לבדוק מה ה-health check בודק בפועל"), next: "s2", score: 10,
            feedback: t("Right. Every checker says 'Success: 301'. The check is green while the region is dead - the check is the bug.", "נכון. כל ה-checkers אומרים 'Success: 301'. הבדיקה ירוקה בזמן שה-region מת - הבדיקה היא הבאג.") },
          { label: t("Wait - Route 53 needs a few more minutes to fail over", "לחכות - ל-Route 53 צריך עוד כמה דקות לעשות failover"), next: "s1", score: 0,
            feedback: t("It will never fail over: the health check reports success. Seven minutes already passed with a green check.", "הוא אף פעם לא יעשה failover: ה-health check מדווח הצלחה. כבר עברו שבע דקות עם בדיקה ירוקה.") },
          { label: t("Raise the TTL so clients stop re-querying the broken answer", "להעלות את ה-TTL כדי שה-clients יפסיקו לשאול שוב את התשובה השבורה"), next: "s1", score: 0,
            feedback: t("That makes the broken answer stick longer and the eventual failover slower.", "זה רק גורם לתשובה השבורה להחזיק יותר זמן ול-failover שיבוא להיות איטי יותר.") }
        ]
      },
      s2: {
        text: t("14:11. The health check probes HTTPS '/' on the ALB. '/' returns a 301 to /login from the nginx edge, without touching the app or the DB. Route 53 counts 2xx and 3xx as healthy. You need traffic in eu-central-1 now.",
                "14:11. ה-health check בודק HTTPS על '/' ב-ALB. ה-'/' מחזיר 301 ל-/login מה-edge של nginx, בלי לגעת באפליקציה או ב-DB. Route 53 מחשיב 2xx ו-3xx כבריא. אתה צריך traffic ב-eu-central-1 עכשיו."),
        data: `$ curl -sI https://api-euw1.shop.example/ | head -2
HTTP/2 301
location: /login
$ curl -s https://api-euw1.shop.example/healthz/region
{"db":"unreachable","status":"fail"}     # HTTP 503`,
        choices: [
          { label: t("Force the primary unhealthy now (invert the check / ARC routing control), then repoint the check to /healthz/region", "להפוך את ה-primary ל-unhealthy עכשיו (invert לבדיקה או routing control של ARC), ואז לכוון את הבדיקה ל-/healthz/region"), next: "s3", score: 10,
            feedback: t("Good: a pre-built manual switch first, the permanent fix second. Within ~1-2 minutes Route 53 answers with eu-central-1.", "טוב: קודם מתג ידני שהוכן מראש, אחר כך התיקון הקבוע. תוך בערך 1-2 דקות Route 53 עונה עם eu-central-1.") },
          { label: t("Delete the PRIMARY record set", "למחוק את ה-record set של ה-PRIMARY"), next: "s3", score: 4,
            feedback: t("It works, but it's an irreversible edit under pressure through the control plane, and failback means recreating it by hand. Prefer a switch built for this.", "זה עובד, אבל זה שינוי בלתי הפיך תחת לחץ דרך ה-control plane, וה-failback דורש ליצור אותו מחדש ידנית. עדיף מתג שנבנה בשביל זה.") },
          { label: t("Restart the nginx edge in eu-west-1", "לעשות restart ל-edge של nginx ב-eu-west-1"), next: "s2", score: 0,
            feedback: t("nginx is fine; the DB is gone. The check would still say 301.", "ה-nginx בסדר; ה-DB נעלם. הבדיקה עדיין תגיד 301.") }
        ]
      },
      s3: {
        text: t("14:16. dig from 8.8.8.8, 1.1.1.1 and the VPC resolver all return the eu-central-1 ALB. But the error rate only drops from 70% to 35%. LB metrics show eu-west-1 still has 1,800 active connections.",
                "14:16. dig מ-8.8.8.8, מ-1.1.1.1 ומה-resolver של ה-VPC מחזירים כולם את ה-ALB של eu-central-1. אבל ה-error rate יורד רק מ-70% ל-35%. מטריקות ה-LB מראות שב-eu-west-1 עדיין יש 1,800 חיבורים פעילים."),
        data: `eu-west-1 ALB ActiveConnectionCount: 1812
top user agents on eu-west-1 (last 5 min):
  okhttp/4.12 (partner-sync, JVM)        61%
  grpc-java/1.6x (orders-worker)          27%
  Mozilla/5.0 ...                         12%
$ dig api.shop.example +noall +answer
api.shop.example.  3600  IN  A  3.120.55.7       # TTL 3600 ?!`,
        choices: [
          { label: t("It's client-side: long-lived connections and a 3600 s TTL. Make eu-west-1 close connections (return 503 + Connection: close / drain the ALB targets) so clients reconnect", "זה בצד ה-client: חיבורים ארוכים ו-TTL של 3600 שניות. לגרום ל-eu-west-1 לסגור חיבורים (להחזיר 503 עם Connection: close או לרוקן את ה-targets של ה-ALB) כדי שה-clients יתחברו מחדש"), next: "s4", score: 10,
            feedback: t("Yes. DNS already changed; only new lookups follow it. Pooled JVM and gRPC connections stay until the server side closes them.", "כן. ה-DNS כבר השתנה; רק lookups חדשים הולכים אחריו. חיבורים ב-pool של JVM ו-gRPC נשארים עד שהצד של השרת סוגר אותם.") },
          { label: t("Lower the TTL to 10 s now", "להוריד עכשיו את ה-TTL ל-10 שניות"), next: "s3", score: 2,
            feedback: t("Worth doing later, but it doesn't touch answers already cached with 3600, nor established connections.", "שווה לעשות אחר כך, אבל זה לא נוגע בתשובות שכבר שמורות עם 3600, ולא בחיבורים פתוחים.") },
          { label: t("Ask Google and Cloudflare to flush their caches", "לבקש מ-Google ומ-Cloudflare לרוקן את ה-caches"), next: "s3", score: 0,
            feedback: t("Their resolvers already return the new IP - the problem isn't resolver caches.", "ה-resolvers שלהם כבר מחזירים את ה-IP החדש - הבעיה היא לא ב-caches של ה-resolvers.") }
        ]
      },
      s4: {
        text: t("14:42. Connections drained; eu-central-1 serves 99% and autoscaled from 12 to 31 Pods. Total impact: 40 minutes. What goes into the action items?",
                "14:42. החיבורים התרוקנו; eu-central-1 משרת 99% ועשה autoscale מ-12 ל-31 Pods. סך הכול השפעה: 40 דקות. מה נכנס ל-action items?"),
        choices: [
          { label: t("Deep health check path with string matching + alert on check status, TTL 60 enforced in IaC, max connection lifetime 5 min in pools and gRPC (MAX_CONNECTION_AGE), explicit JVM DNS TTL, and a quarterly measured failover drill", "health check עמוק עם string matching ועוד alert על סטטוס הבדיקה, TTL של 60 שנאכף ב-IaC, משך חיים מקסימלי של 5 דקות לחיבורים ב-pools וב-gRPC (MAX_CONNECTION_AGE), TTL מפורש ל-DNS ב-JVM, ותרגיל failover רבעוני עם מדידה"), next: "win", score: 10,
            feedback: t("That covers every stage that failed: detection, TTL, client connections - and the drill proves it next time.", "זה מכסה כל שלב שנכשל: זיהוי, TTL, חיבורים של clients - והתרגיל יוכיח את זה בפעם הבאה.") },
          { label: t("Switch from Route 53 to another DNS provider", "לעבור מ-Route 53 לספק DNS אחר"), next: "lose", score: 0,
            feedback: t("Route 53 did exactly what it was configured to do. Every cause was in your config and your clients.", "Route 53 עשה בדיוק מה שהוגדר לו. כל הסיבות היו בהגדרות שלך וב-clients שלך.") }
        ]
      },
      win: { text: t("Next quarter's drill: T2 (all resolvers switched) 1m50s, T4 (old region under 1%) 4m10s. The partner-sync JVM now reconnects within 5 minutes by design.", "בתרגיל ברבעון הבא: T2 (כל ה-resolvers עברו) 1 דקה ו-50 שניות, T4 (ה-region הישן מתחת ל-1%) 4 דקות ו-10 שניות. ה-JVM של partner-sync מתחבר עכשיו מחדש תוך 5 דקות, כחלק מהתכנון."), end: "win" },
      lose: { text: t("Six months later, on the new provider, the same 301 health check and 30-minute pools produce the same 40-minute outage.", "חצי שנה אחר כך, אצל הספק החדש, אותו health check עם 301 ואותם pools של 30 דקות מייצרים את אותה תקלה של 40 דקות."), end: "lose" }
    },
    lessons: ["dns-failover-in-practice", "traffic-managers-compared", "plan-global-traffic"]
  });
})();

/* ------------------------------------------------ official sources */
/* ------------------------------------------------ learning path */
INFRA.paths.push({
  id: "dns-traffic-steps", icon: "🧭", color: "#0072bc",
  title: { en: "DNS and Traffic Management, Step by Step", he: "DNS וניהול traffic, צעד אחר צעד" },
  blurb: {
    en: "Go from 'what happens when I type a name' to designing and drilling global traffic steering: read any dig output, run DNS in production, choose between DNS traffic managers and anycast front doors, and predict and measure real failover time.",
    he: "להגיע מ'מה קורה כשאני מקליד שם' עד לתכנון ותרגול של ניתוב traffic גלובלי: לקרוא כל פלט של dig, לתפעל DNS בפרודקשן, לבחור בין traffic managers מבוססי DNS ל-front doors של anycast, ולחזות ולמדוד זמן failover אמיתי."
  },
  audience: {
    en: "Engineers who own a public endpoint or a multi-region service. Basic IP and HTTP knowledge is enough to start.",
    he: "מהנדסים שאחראים על endpoint ציבורי או על שירות בכמה regions. מספיק ידע בסיסי ב-IP וב-HTTP כדי להתחיל."
  },
  stages: [
    {
      title: { en: "Stage 1 · What happens when I type a name", he: "שלב 1 · מה קורה כשאני מקליד שם" },
      intro: {
        en: "Start with the whole request so DNS has a place in your head, then learn the resolution chain and get fluent with dig. Everything later builds on reading DNS answers correctly.",
        he: "מתחילים מהבקשה כולה כדי של-DNS יהיה מקום בראש, אחר כך לומדים את שרשרת ה-resolution ומתרגלים dig עד שזה שוטף. כל מה שבא אחר כך נשען על קריאה נכונה של תשובות DNS."
      },
      steps: [
        { lesson: "flow-url-to-page", why: { en: "See where DNS sits among all the hops of one page load before zooming in.", he: "לראות איפה DNS יושב בין כל הקפיצות של טעינת דף אחת, לפני שעושים zoom." } },
        { lesson: "net-dns", why: { en: "The resolution chain, the main record types and TTL: the vocabulary for everything after.", he: "שרשרת ה-resolution, סוגי הרשומות העיקריים ו-TTL: אוצר המילים לכל מה שבא אחר כך." } },
        { lesson: "dns-records-resolution-lab", why: { en: "Now practice: read status and flags, query every record type, trace delegations and see what the app really resolves.", he: "עכשיו תרגול: לקרוא status ו-flags, לשאול כל סוג רשומה, לעקוב אחרי delegations ולראות מה האפליקציה באמת מקבלת." } }
      ]
    },
    {
      title: { en: "Stage 2 · Running DNS in production", he: "שלב 2 · לתפעל DNS בפרודקשן" },
      intro: {
        en: "Knowing how DNS works is not the same as changing it safely. These lessons cover migrations, split-horizon and DNSSEC, debugging, and the Kubernetes side where most internal lookups happen.",
        he: "לדעת איך DNS עובד זה לא כמו לשנות אותו בבטחה. השיעורים האלה מכסים מיגרציות, split-horizon ו-DNSSEC, debugging, ואת הצד של Kubernetes שבו קורים רוב ה-lookups הפנימיים."
      },
      steps: [
        { lesson: "net-dns-operations", why: { en: "TTL strategy, ALIAS and CAA, private zones and DNSSEC: the operational rules you need before touching production records.", he: "אסטרטגיית TTL, ALIAS ו-CAA, private zones ו-DNSSEC: הכללים התפעוליים שצריך לפני שנוגעים ברשומות של פרודקשן." } },
        { lesson: "net-troubleshooting", why: { en: "Put dig next to curl, ss and tcpdump so you can tell a DNS problem from a network one.", he: "לשים את dig ליד curl, ss ו-tcpdump, כדי לדעת להבדיל בין בעיית DNS לבעיית רשת." } },
        { lesson: "k8s-networking-cni", why: { en: "Inside a cluster, ndots and search domains multiply every lookup; this is where DNS latency usually hides.", he: "בתוך cluster, ndots ו-search domains מכפילים כל lookup; פה בדרך כלל מסתתר ה-latency של DNS." } },
        { lesson: "k8s-ingress-certs-dns", why: { en: "How external-dns and cert-manager create the public records for your services automatically.", he: "איך external-dns ו-cert-manager יוצרים אוטומטית את הרשומות הציבוריות של השירותים שלך." } }
      ]
    },
    {
      title: { en: "Stage 3 · Spreading traffic", he: "שלב 3 · לפזר traffic" },
      intro: {
        en: "Before steering between regions, understand the tools that spread traffic: load balancers, anycast and CDNs. Then compare the DNS-based traffic managers that sit on top of them.",
        he: "לפני שמנתבים בין regions, צריך להבין את הכלים שמפזרים traffic: load balancers, anycast ו-CDN-ים. אחר כך משווים את ה-traffic managers מבוססי ה-DNS שיושבים מעליהם."
      },
      steps: [
        { lesson: "net-load-balancing", why: { en: "L4 vs L7 and health checks inside one region: the layer that DNS steering points at.", he: "L4 מול L7 ו-health checks בתוך region אחד: השכבה שאליה הניתוב ב-DNS מצביע." } },
        { lesson: "net-bgp-anycast", why: { en: "How one IP can live in many places: the mechanism behind every anycast front door.", he: "איך IP אחד יכול לחיות בהרבה מקומות: המנגנון שמאחורי כל front door של anycast." } },
        { lesson: "cdn-production", why: { en: "The CDN is usually the first hop users hit; know what it caches and how it fails over to origins.", he: "ה-CDN הוא בדרך כלל הקפיצה הראשונה שמשתמשים פוגשים; צריך לדעת מה הוא שומר ב-cache ואיך הוא עושה failover ל-origins." } },
        { lesson: "traffic-managers-compared", why: { en: "With the building blocks known, compare Route 53, Traffic Manager, Cloud DNS, Cloudflare and NS1 knob by knob.", he: "כשאבני הבניין ידועות, משווים את Route 53, Traffic Manager, Cloud DNS, Cloudflare ו-NS1 כפתור אחרי כפתור." } }
      ]
    },
    {
      title: { en: "Stage 4 · Global traffic and failover you can trust", he: "שלב 4 · traffic גלובלי ו-failover שאפשר לסמוך עליו" },
      intro: {
        en: "Put the layers together into a design, then learn why failover takes longer than the config says and how to prove the real number in a drill.",
        he: "מחברים את השכבות לתכנון אחד, ואז לומדים למה failover לוקח יותר ממה שה-config אומר, ואיך מוכיחים את המספר האמיתי בתרגיל."
      },
      steps: [
        { lesson: "aws-networking-edge", why: { en: "A concrete cloud edge (Route 53, CloudFront, Global Accelerator) to anchor the abstract layers.", he: "edge קונקרטי של ענן (Route 53, CloudFront, Global Accelerator) כדי לעגן את השכבות המופשטות." } },
        { lesson: "plan-global-traffic", why: { en: "Design the whole stack: which layer decides what, health checks that detect real failure, and failover drills.", he: "לתכנן את כל ה-stack: איזו שכבה מחליטה מה, health checks שמזהים כשל אמיתי, ותרגילי failover." } },
        { lesson: "dns-failover-in-practice", why: { en: "Do the failover math, find the caches that ignore TTL, and avoid the mistakes that turn 2 minutes into 40.", he: "לעשות את החשבון של ה-failover, למצוא את ה-caches שמתעלמים מה-TTL, ולהימנע מהטעויות שהופכות 2 דקות ל-40." } },
        { lesson: "rel-dr-drills", why: { en: "Finish by drilling it: a failover nobody has practiced is a hope, not a plan.", he: "מסיימים בתרגול: failover שאף אחד לא תרגל הוא תקווה, לא תוכנית." } }
      ]
    }
  ]
});
