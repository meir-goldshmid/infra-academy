window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Domains, DNS hosting, certificates and email DNS:
   domains-registrar-dns-hosting, tls-certs-acme-caa, email-dns-spf-dkim-dmarc,
   glossary terms, scenario dnssec-ds-mismatch-outage. */
(function () {
  var L = INFRA.lessons, G = INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* ------------------------------------------------ domains-registrar-dns-hosting */
  L.push({
    id: "domains-registrar-dns-hosting",
    track: "networking",
    order: 152,
    icon: "🏷️",
    level: 2,
    minutes: 17,
    title: t("Owning a domain: registrar, registry, DNS host, transfers and DNSSEC moves",
             "להחזיק דומיין: registrar, registry, DNS host, העברות ומעבר עם DNSSEC"),
    tldr: t(
      "Four different parties own four different things: the registry runs the TLD, the registrar sells you the name and writes your NS and DS records into the registry, the DNS host answers queries, and the web host serves the site. Move them one at a time: copy the zone and compare it with dig before you switch NS, keep the old zone alive for 48+ hours, and with DNSSEC remove (or roll) the DS record at the registrar before the move, never after.",
      "ארבעה גורמים שונים מחזיקים ארבעה דברים שונים: ה-registry מפעיל את ה-TLD, ה-registrar מוכר לך את השם וכותב את רשומות ה-NS וה-DS שלך ב-registry, ה-DNS host עונה על שאילתות, וה-web host מגיש את האתר. מזיזים אותם אחד-אחד: מעתיקים את ה-zone ומשווים עם dig לפני שמחליפים NS, משאירים את ה-zone הישן חי 48 שעות ויותר, ועם DNSSEC מסירים (או מגלגלים) את רשומת ה-DS אצל ה-registrar לפני המעבר, אף פעם לא אחריו."
    ),
    analogy: t(
      "A domain is like a car. The registry is the national vehicle licensing office that keeps the one official record, the registrar is the dealer who files the paperwork for you, the DNS host is the GPS service that tells people where the car is parked, and the web host is the parking lot. You can switch dealers without moving the car, and switch parking lots without changing dealers - but if you switch the GPS service while the licensing office still lists the old GPS's security seal (the DS record), careful drivers refuse to trust any directions at all.",
      "דומיין הוא כמו רכב. ה-registry הוא משרד הרישוי שמחזיק את הרישום הרשמי היחיד, ה-registrar הוא הסוכנות שמגישה בשבילך את הניירת, ה-DNS host הוא שירות הניווט שאומר לאנשים איפה הרכב חונה, וה-web host הוא החניון. אפשר להחליף סוכנות בלי להזיז את הרכב, ואפשר להחליף חניון בלי להחליף סוכנות - אבל אם מחליפים את שירות הניווט בזמן שמשרד הרישוי עדיין רושם את חותם האבטחה של השירות הישן (רשומת ה-DS), נהגים זהירים מסרבים לסמוך על שום הוראת נסיעה."
    ),
    sections: [
      {
        h: t("Four players: registry, registrar, DNS host, web host", "ארבעה שחקנים: registry, registrar, DNS host, web host"),
        body: t(
`<p>Most "the domain is broken" confusion comes from mixing up who owns what. Each layer can be a different company, and the change you need is made in exactly one of them:</p>
<table><tr><th>Player</th><th>Examples</th><th>Owns</th><th>You change here</th></tr>
<tr><td>Registry</td><td>Verisign (.com/.net), ISOC-IL (.il), Nominet (.uk), Google Registry (.dev/.app)</td><td>The TLD zone and the authoritative registration database</td><td>Nothing directly - only through a registrar</td></tr>
<tr><td>Registrar</td><td>Cloudflare Registrar, Route 53 Domains, Namecheap, GoDaddy, Gandi</td><td>Your contract, contacts, renewals, lock statuses</td><td>NS set, DS records, auto-renew, transfer lock, auth code</td></tr>
<tr><td>DNS host</td><td>Route 53, Cloudflare DNS, Azure DNS, Cloud DNS, NS1</td><td>The zone file: every A, CNAME, MX, TXT record</td><td>Records, TTLs, DNSSEC signing</td></tr>
<tr><td>Web host</td><td>GitHub Pages, S3 + CloudFront, a load balancer</td><td>The content and the TLS certificate</td><td>Custom-domain setting, certificate</td></tr></table>
<p>The registrar talks to the registry over <strong>EPP</strong> (RFC 5730). Your NS and DS records are the only DNS data that live <em>in the parent zone</em>; everything else lives at your DNS host. Look at both sides:</p>
<pre># what the registry publishes (the parent .com servers, no cache)
$ dig +norec NS example.com @a.gtld-servers.net
;; AUTHORITY SECTION:
example.com.  172800 IN NS ns-1234.awsdns-26.org.
example.com.  172800 IN NS ns-567.awsdns-07.net.

# registration data: RDAP is the JSON successor of WHOIS
$ curl -sL https://rdap.org/domain/example.com | jq '{status, events: [.events[] | {eventAction, eventDate}], dnssec: .secureDNS.delegationSigned}'
{ "status": ["client transfer prohibited"],
  "events": [ {"eventAction":"registration","eventDate":"2019-08-13T04:00:00Z"},
              {"eventAction":"expiration","eventDate":"2027-08-13T04:00:00Z"} ],
  "dnssec": true }</pre>
<blockquote>💡 Real world: for gTLDs, ICANN made <strong>RDAP</strong> the authoritative lookup in January 2025 and registrars no longer have to run port-43 WHOIS. Contact data is redacted for privacy almost everywhere, so RDAP is for status, dates, nameservers and DNSSEC - not for finding the owner. ccTLDs (.il, .de, .uk) follow their own registry's rules and may still run WHOIS only.</blockquote>`,
`<p>רוב הבלבול של "הדומיין שבור" מגיע מערבוב של מי מחזיק מה. כל שכבה יכולה להיות חברה אחרת, והשינוי שאתה צריך נעשה בדיוק באחת מהן:</p>
<table><tr><th>שחקן</th><th>דוגמאות</th><th>מחזיק את</th><th>מה משנים אצלו</th></tr>
<tr><td>Registry</td><td>Verisign (.com/.net), ISOC-IL (.il), Nominet (.uk), Google Registry (.dev/.app)</td><td>ה-zone של ה-TLD ומסד הנתונים הרשמי של הרישומים</td><td>שום דבר ישירות - רק דרך registrar</td></tr>
<tr><td>Registrar</td><td>Cloudflare Registrar, Route 53 Domains, Namecheap, GoDaddy, Gandi</td><td>החוזה, אנשי הקשר, החידושים, סטטוסי הנעילה</td><td>סט ה-NS, רשומות DS, auto-renew, נעילת העברה, auth code</td></tr>
<tr><td>DNS host</td><td>Route 53, Cloudflare DNS, Azure DNS, Cloud DNS, NS1</td><td>קובץ ה-zone: כל רשומת A, CNAME, MX, TXT</td><td>רשומות, TTLs, חתימת DNSSEC</td></tr>
<tr><td>Web host</td><td>GitHub Pages, S3 + CloudFront, load balancer</td><td>התוכן ותעודת ה-TLS</td><td>הגדרת custom domain, תעודה</td></tr></table>
<p>ה-registrar מדבר עם ה-registry בפרוטוקול <strong>EPP</strong> (RFC 5730). רשומות ה-NS וה-DS שלך הן מידע ה-DNS היחיד שיושב <em>ב-zone של ה-parent</em>; כל השאר יושב אצל ה-DNS host. תסתכל על שני הצדדים:</p>
<pre># what the registry publishes (the parent .com servers, no cache)
$ dig +norec NS example.com @a.gtld-servers.net
;; AUTHORITY SECTION:
example.com.  172800 IN NS ns-1234.awsdns-26.org.
example.com.  172800 IN NS ns-567.awsdns-07.net.

# registration data: RDAP is the JSON successor of WHOIS
$ curl -sL https://rdap.org/domain/example.com | jq '{status, events: [.events[] | {eventAction, eventDate}], dnssec: .secureDNS.delegationSigned}'
{ "status": ["client transfer prohibited"],
  "events": [ {"eventAction":"registration","eventDate":"2019-08-13T04:00:00Z"},
              {"eventAction":"expiration","eventDate":"2027-08-13T04:00:00Z"} ],
  "dnssec": true }</pre>
<blockquote>💡 מהשטח: ב-gTLDs, ה-ICANN הפכו את <strong>RDAP</strong> למקור הסמכותי בינואר 2025, ו-registrars כבר לא חייבים להריץ WHOIS על פורט 43. פרטי אנשי הקשר מושחרים כמעט בכל מקום בגלל פרטיות, אז RDAP משמש לסטטוס, תאריכים, nameservers ו-DNSSEC - לא כדי למצוא מי הבעלים. ל-ccTLDs (כמו .il, .de, .uk) יש כללים של ה-registry שלהם, ויכול להיות שיש להם רק WHOIS.</blockquote>`
        )
      },
      {
        h: t("TLD rules, statuses and the expiry timeline", "כללי TLD, סטטוסים וציר הזמן של תפוגה"),
        body: t(
`<p><strong>gTLDs</strong> (.com, .net, .org, .dev) follow ICANN policy; <strong>ccTLDs</strong> (.il, .uk, .de - and .io, which only looks generic) follow their national registry. Rules that bite in practice: some ccTLDs need a local presence or a local entity; .uk uses a registrar "tag" (IPS tag) instead of an auth code for transfers; <code>.dev</code>, <code>.app</code> and other Google TLDs are on the browser HSTS preload list, so they only work over HTTPS from day one.</p>
<p>EPP <strong>status codes</strong> are the first thing to read when a domain misbehaves:</p>
<table><tr><th>Status</th><th>Meaning</th></tr>
<tr><td><code>clientTransferProhibited</code></td><td>Registrar lock: transfers refused until you unlock</td></tr>
<tr><td><code>serverTransferProhibited</code> + <code>serverUpdateProhibited</code></td><td>Registry lock: changes need out-of-band verification with the registry</td></tr>
<tr><td><code>clientHold</code> / <code>serverHold</code></td><td>The domain is <strong>removed from the TLD zone</strong> - it stops resolving (unpaid, abuse, unverified contact email)</td></tr>
<tr><td><code>redemptionPeriod</code></td><td>Expired and deleted; restorable for a fee</td></tr>
<tr><td><code>pendingDelete</code></td><td>Five days from release; cannot be saved</td></tr></table>
<p>The gTLD expiry timeline (exact grace lengths vary by registry and registrar):</p>
<pre>expiry date ──► auto-renew grace (0-45 days, registrar's choice)
                 ERRP: registrar must interrupt DNS (often swaps NS to a parking page)
            ──► redemption grace period: 30 days, restore fee (often $80-$250)
            ──► pending delete: 5 days
            ──► released: drop-catchers register it within seconds</pre>
<blockquote>⚠️ Production tip: "the site shows a parking page" with no deploy is almost always an expired domain under ICANN's ERRP, which requires reminders about one month and one week before expiry and requires the registrar to break resolution after it. Turn on auto-renew, register critical names for several years, use a team mailbox (not one person) as the registrant contact, and alert on the RDAP expiration date 60 days out.</blockquote>`,
`<p><strong>gTLDs</strong> (.com, .net, .org, .dev) עובדים לפי מדיניות ICANN; <strong>ccTLDs</strong> (.il, .uk, .de - וגם .io, שרק נראה גנרי) עובדים לפי ה-registry הלאומי. כללים שנושכים בפועל: חלק מה-ccTLDs דורשים נוכחות או ישות מקומית; אצל .uk מעבירים דומיין עם "tag" של ה-registrar (IPS tag) ולא עם auth code; <code>.dev</code>, <code>.app</code> ו-TLDs אחרים של Google נמצאים ברשימת ה-HSTS preload של הדפדפנים, אז הם עובדים רק ב-HTTPS כבר מהיום הראשון.</p>
<p><strong>קודי הסטטוס</strong> של EPP הם הדבר הראשון שקוראים כשדומיין מתנהג מוזר:</p>
<table><tr><th>סטטוס</th><th>משמעות</th></tr>
<tr><td><code>clientTransferProhibited</code></td><td>נעילה של ה-registrar: העברות נדחות עד שמשחררים</td></tr>
<tr><td><code>serverTransferProhibited</code> + <code>serverUpdateProhibited</code></td><td>Registry lock: כל שינוי דורש אימות מחוץ לערוץ מול ה-registry</td></tr>
<tr><td><code>clientHold</code> / <code>serverHold</code></td><td>הדומיין <strong>הוסר מה-zone של ה-TLD</strong> - הוא מפסיק להיפתר (לא שולם, abuse, מייל איש קשר שלא אומת)</td></tr>
<tr><td><code>redemptionPeriod</code></td><td>פג ונמחק; אפשר לשחזר תמורת תשלום</td></tr>
<tr><td><code>pendingDelete</code></td><td>חמישה ימים לשחרור; אי אפשר להציל</td></tr></table>
<p>ציר הזמן של תפוגה ב-gTLD (אורך תקופות החסד משתנה לפי registry ו-registrar):</p>
<pre>expiry date ──► auto-renew grace (0-45 days, registrar's choice)
                 ERRP: registrar must interrupt DNS (often swaps NS to a parking page)
            ──► redemption grace period: 30 days, restore fee (often $80-$250)
            ──► pending delete: 5 days
            ──► released: drop-catchers register it within seconds</pre>
<blockquote>⚠️ טיפ לפרודקשן: כשהאתר פתאום מראה דף חניה בלי שום deploy, כמעט תמיד מדובר בדומיין שפג תחת ה-ERRP של ICANN. המדיניות מחייבת לשלוח תזכורות בערך חודש ושבוע לפני התפוגה, ומחייבת את ה-registrar לשבור את ה-resolution אחריה. תפעיל auto-renew, תרשום שמות קריטיים לכמה שנים, תשים תיבת מייל של צוות (לא של אדם אחד) כאיש הקשר של ה-registrant, ותגדיר התראה על תאריך התפוגה מ-RDAP שישים יום מראש.</blockquote>`
        )
      },
      {
        h: t("Moving DNS hosting with zero downtime", "להעביר DNS hosting בלי downtime"),
        body: t(
`<p>Moving the DNS host means two providers answer for the same zone for a few days. The trick is that <strong>both must give identical answers</strong> the whole time, because resolvers pick up the new NS set at different moments. The parent's NS TTL (172800 s = 48 h for .com) is not yours to lower.</p>
<ol>
<li><strong>T-7 days: copy the zone.</strong> Export (Route 53 <code>list-resource-record-sets</code>, Cloudflare BIND export, Azure <code>az network dns zone export</code>) and import. Do <em>not</em> copy the apex NS and SOA - those belong to each provider. Re-create provider-only records by hand: Route 53 alias, Cloudflare proxied records, Azure alias records. Copy subdomain delegations (<code>NS</code> for <code>dev.example.com</code>) and every email record (MX, SPF, DKIM, DMARC).</li>
<li><strong>T-2 days: lower the NS TTL in the old zone</strong> (e.g. 172800 → 3600). Some resolvers trust the child's NS record over the parent's.</li>
<li><strong>Compare</strong> both providers answer for answer (script below). Fix every diff.</li>
<li><strong>T-0: change the NS set at the registrar.</strong> Freeze record changes, or make each change in both providers.</li>
<li><strong>T+48 h or more:</strong> traffic on the old provider drops to almost zero (watch its query logs). Only then delete the old zone.</li>
</ol>
<pre>OLD=ns-1234.awsdns-26.org; NEW=ada.ns.cloudflare.com
while read name type; do
  o=$(dig +short "$name" "$type" @$OLD | sort); n=$(dig +short "$name" "$type" @$NEW | sort)
  [ "$o" = "$n" ] || echo "DIFF $name $type | old: $o | new: $n"
done &lt;&lt;'EOF'
example.com A
example.com MX
example.com TXT
www.example.com CNAME
_dmarc.example.com TXT
s1._domainkey.example.com CNAME
dev.example.com NS
EOF</pre>
<blockquote>⚠️ Production tip: the most common migration casualty is email, not the website - a DKIM CNAME or the SPF TXT that nobody remembered. The second is the old zone deleted on day one: resolvers that still hold the old NS set get <code>REFUSED</code> or <code>SERVFAIL</code> for up to two days.</blockquote>`,
`<p>להעביר DNS host זה אומר ששני ספקים עונים על אותו zone במשך כמה ימים. הטריק הוא ש<strong>שניהם חייבים לתת תשובות זהות</strong> כל הזמן, כי resolvers קולטים את סט ה-NS החדש ברגעים שונים. ה-NS TTL של ה-parent (172800 שניות = 48 שעות אצל .com) לא בשליטתך.</p>
<ol>
<li><strong>שבוע לפני: מעתיקים את ה-zone.</strong> עושים export (ב-Route 53 עם <code>list-resource-record-sets</code>, ב-Cloudflare עם export בפורמט BIND, ב-Azure עם <code>az network dns zone export</code>) ו-import. <em>לא</em> מעתיקים את ה-NS וה-SOA של ה-apex - הם שייכים לכל ספק. רשומות שקיימות רק אצל ספק מסוים יוצרים מחדש ידנית: alias של Route 53, רשומות proxied של Cloudflare, alias records של Azure. מעתיקים delegations של subdomains (רשומת <code>NS</code> ל-<code>dev.example.com</code>) וכל רשומת מייל (MX, SPF, DKIM, DMARC).</li>
<li><strong>יומיים לפני: מורידים את ה-NS TTL ב-zone הישן</strong> (למשל מ-172800 ל-3600). חלק מה-resolvers סומכים על רשומת ה-NS של ה-child יותר מאשר על זו של ה-parent.</li>
<li><strong>משווים</strong> את שני הספקים תשובה מול תשובה (סקריפט למטה). מתקנים כל הבדל.</li>
<li><strong>ביום המעבר: מחליפים את סט ה-NS אצל ה-registrar.</strong> מקפיאים שינויי רשומות, או עושים כל שינוי בשני הספקים.</li>
<li><strong>אחרי 48 שעות ויותר:</strong> התעבורה לספק הישן יורדת כמעט לאפס (תסתכל על ה-query logs שלו). רק אז מוחקים את ה-zone הישן.</li>
</ol>
<pre>OLD=ns-1234.awsdns-26.org; NEW=ada.ns.cloudflare.com
while read name type; do
  o=$(dig +short "$name" "$type" @$OLD | sort); n=$(dig +short "$name" "$type" @$NEW | sort)
  [ "$o" = "$n" ] || echo "DIFF $name $type | old: $o | new: $n"
done &lt;&lt;'EOF'
example.com A
example.com MX
example.com TXT
www.example.com CNAME
_dmarc.example.com TXT
s1._domainkey.example.com CNAME
dev.example.com NS
EOF</pre>
<blockquote>⚠️ טיפ לפרודקשן: הנפגע הנפוץ ביותר במיגרציה הוא המייל, לא האתר - CNAME של DKIM או TXT של SPF שאף אחד לא זכר. השני בתור הוא zone ישן שנמחק כבר ביום הראשון: resolvers שעדיין מחזיקים את סט ה-NS הישן מקבלים <code>REFUSED</code> או <code>SERVFAIL</code> עד יומיים.</blockquote>`
        )
      },
      {
        h: t("Moving the registrar: a separate project", "להעביר registrar: פרויקט נפרד"),
        body: t(
`<p>A registrar transfer changes who bills you and who can edit NS/DS - it does not need to change a single DNS answer. Do it on a different week from a DNS-host move, so that if something breaks you know which change did it.</p>
<ol>
<li>Check eligibility. Under the current ICANN Transfer Policy a registrar <em>may</em> deny a transfer in the first <strong>60 days</strong> after registration or after a previous transfer, and <em>must</em> deny it during a 60-day lock after a change of registrant (unless you opted out). Most registrars apply these locks. ICANN's Transfer Policy Review replaces them with a uniform <strong>30-day</strong> restriction once implemented - check which rules your registrar applies today.</li>
<li>Make sure the registrant email works, then remove <code>clientTransferProhibited</code> at the losing registrar.</li>
<li>Get the <strong>auth code</strong> (EPP authInfo, being renamed <strong>TAC</strong>, Transfer Authorization Code) and enter it at the gaining registrar. A gTLD transfer adds one year to the expiry date.</li>
<li>The losing registrar can approve at once or let it auto-complete after <strong>5 days</strong>.</li>
<li>Re-enable the lock and auto-renew at the new registrar. Confirm the NS and DS at the registry did not change.</li>
</ol>
<pre>$ dig +norec NS example.com @a.gtld-servers.net +short   # before and after: identical
$ dig +norec DS example.com @a.gtld-servers.net +short
2371 13 2 1F987CC6583E92DF0890718C42...</pre>
<blockquote>⚠️ Production tip: if the old registrar <strong>also hosted your DNS</strong> for free, the zone dies when the domain leaves. Move DNS hosting first (previous step), wait until it is stable, then transfer the registrar. Some registrars also reset NS to their own defaults on transfer-in - read their docs before you click.</blockquote>`,
`<p>העברת registrar משנה מי מחייב אותך ומי יכול לערוך NS ו-DS - היא לא צריכה לשנות אף תשובת DNS. עושים אותה בשבוע אחר מהעברת ה-DNS host, כדי שאם משהו נשבר תדע איזה שינוי גרם לזה.</p>
<ol>
<li>בודקים זכאות. לפי ה-Transfer Policy הנוכחית של ICANN, registrar <em>רשאי</em> לסרב להעברה ב-<strong>60 הימים</strong> הראשונים אחרי רישום או אחרי העברה קודמת, ו<em>חייב</em> לסרב בזמן נעילה של 60 יום אחרי החלפת registrant (אלא אם ביקשת opt-out). רוב ה-registrars מפעילים את הנעילות האלה. ה-Transfer Policy Review של ICANN מחליף אותן בהגבלה אחידה של <strong>30 יום</strong> כשהיא תיכנס לתוקף - תבדוק אילו כללים ה-registrar שלך מפעיל היום.</li>
<li>מוודאים שהמייל של ה-registrant עובד, ואז מסירים את <code>clientTransferProhibited</code> אצל ה-registrar הישן.</li>
<li>מוציאים את ה-<strong>auth code</strong> (ה-authInfo של EPP, שהשם החדש שלו הוא <strong>TAC</strong>, כלומר Transfer Authorization Code) ומזינים אותו אצל ה-registrar החדש. העברה ב-gTLD מוסיפה שנה לתאריך התפוגה.</li>
<li>ה-registrar הישן יכול לאשר מיד, או לתת להעברה להסתיים אוטומטית אחרי <strong>5 ימים</strong>.</li>
<li>מפעילים מחדש נעילה ו-auto-renew אצל ה-registrar החדש. מוודאים שה-NS וה-DS ב-registry לא השתנו.</li>
</ol>
<pre>$ dig +norec NS example.com @a.gtld-servers.net +short   # before and after: identical
$ dig +norec DS example.com @a.gtld-servers.net +short
2371 13 2 1F987CC6583E92DF0890718C42...</pre>
<blockquote>⚠️ טיפ לפרודקשן: אם ה-registrar הישן <strong>גם אירח לך את ה-DNS</strong> בחינם, ה-zone מת ברגע שהדומיין עוזב. קודם מעבירים את ה-DNS hosting (השלב הקודם), מחכים שזה יתייצב, ורק אז מעבירים registrar. יש registrars שגם מאפסים את ה-NS לברירת המחדל שלהם בזמן העברה נכנסת - תקרא את התיעוד שלהם לפני שאתה לוחץ.</blockquote>`
        )
      },
      {
        h: t("DNSSEC and the DS record: the right order when you move", "DNSSEC ורשומת ה-DS: הסדר הנכון כשעוברים"),
        body: t(
`<p>DNSSEC proves that an answer really came from the zone owner and was not altered (it does not encrypt anything). The chain: the root signs <code>.com</code>, <code>.com</code> publishes your <strong>DS</strong> record (a hash of your key-signing key), your zone publishes the matching <strong>DNSKEY</strong> and signs every record set with <strong>RRSIG</strong>. A validating resolver accepts your answers only if some DS at the parent matches some DNSKEY in your zone.</p>
<p>Different providers use different keys. If the parent still holds the old provider's DS after you switch NS, every validating resolver returns <strong>SERVFAIL</strong>, while non-validating ones answer fine. That split - "works for me, broken for customers on 8.8.8.8 and 1.1.1.1" - is the fingerprint of a stale DS.</p>
<table><tr><th>Step</th><th>Option A: go insecure briefly (simple)</th><th>Option B: multi-signer (no gap, RFC 8901)</th></tr>
<tr><td>1</td><td>Remove the DS at the registrar</td><td>Enable signing at the new provider; cross-import each provider's DNSKEY into the other's zone</td></tr>
<tr><td>2</td><td>Wait the parent DS TTL (86400 s for .com) and confirm it is gone</td><td>Add the new provider's DS next to the old one; wait the DS TTL</td></tr>
<tr><td>3</td><td>Switch NS; wait 48 h+</td><td>Switch NS; wait 48 h+</td></tr>
<tr><td>4</td><td>Enable signing at the new provider, confirm DNSKEY on every NS, then add its DS</td><td>Remove the old DS and old DNSKEYs</td></tr></table>
<p>Option B needs both providers to support importing foreign DNSKEYs, which many don't. Option A is what most teams do. Some registries and registrars also accept <strong>CDS/CDNSKEY</strong> records (RFC 7344, RFC 8078), letting the DNS host update the DS automatically.</p>
<pre>$ dig +norec DS example.com @a.gtld-servers.net +short      # what the parent says
2371 13 2 1F987CC6...
$ dig DNSKEY example.com @ada.ns.cloudflare.com +short | head -2   # keys the new host serves
257 3 13 mdsswUyr3DPW132mOi8V9xESWE8jTo0d...
$ dig example.com @8.8.8.8 | grep status        # validating resolver
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: SERVFAIL
$ dig +cd example.com @8.8.8.8 | grep status    # same query, checking disabled
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NOERROR   # answer exists: it is a DNSSEC failure</pre>
<blockquote>💡 Real world: since 15 March 2026 (CA/Browser Forum ballot SC-085v2) public CAs must validate DNSSEC on their CAA and domain-validation lookups. A broken DS now also blocks certificate issuance and renewal, not just browsing.</blockquote>`,
`<p>DNSSEC מוכיח שתשובה באמת הגיעה מבעל ה-zone ולא שונתה בדרך (הוא לא מצפין שום דבר). השרשרת: ה-root חותם על <code>.com</code>, ה-<code>.com</code> מפרסם את רשומת ה-<strong>DS</strong> שלך (hash של ה-key-signing key שלך), וה-zone שלך מפרסם את ה-<strong>DNSKEY</strong> התואם וחותם על כל קבוצת רשומות עם <strong>RRSIG</strong>. resolver שמאמת מקבל את התשובות שלך רק אם DS כלשהו אצל ה-parent תואם ל-DNSKEY כלשהו ב-zone שלך.</p>
<p>לספקים שונים יש מפתחות שונים. אם אחרי החלפת ה-NS ה-parent עדיין מחזיק את ה-DS של הספק הישן, כל resolver שמאמת מחזיר <strong>SERVFAIL</strong>, ואלה שלא מאמתים עונים כרגיל. הפיצול הזה - "אצלי עובד, אצל לקוחות על 8.8.8.8 ו-1.1.1.1 שבור" - הוא טביעת האצבע של DS ישן.</p>
<table><tr><th>שלב</th><th>אפשרות א': בלי DNSSEC לזמן קצר (פשוט)</th><th>אפשרות ב': multi-signer (בלי פער, RFC 8901)</th></tr>
<tr><td>1</td><td>מסירים את ה-DS אצל ה-registrar</td><td>מפעילים חתימה אצל הספק החדש; כל ספק מייבא את ה-DNSKEY של השני ל-zone שלו</td></tr>
<tr><td>2</td><td>מחכים את ה-DS TTL של ה-parent (86400 שניות אצל .com) ומוודאים שה-DS נעלם</td><td>מוסיפים את ה-DS של הספק החדש לצד הישן; מחכים את ה-DS TTL</td></tr>
<tr><td>3</td><td>מחליפים NS; מחכים 48 שעות ויותר</td><td>מחליפים NS; מחכים 48 שעות ויותר</td></tr>
<tr><td>4</td><td>מפעילים חתימה אצל הספק החדש, מוודאים DNSKEY בכל NS, ורק אז מוסיפים את ה-DS שלו</td><td>מסירים את ה-DS הישן ואת ה-DNSKEYs הישנים</td></tr></table>
<p>אפשרות ב' דורשת ששני הספקים יתמכו בייבוא DNSKEYs זרים, והרבה לא תומכים. אפשרות א' היא מה שרוב הצוותים עושים. חלק מה-registries וה-registrars מקבלים גם רשומות <strong>CDS ו-CDNSKEY</strong> (לפי RFC 7344 ו-RFC 8078), שמאפשרות ל-DNS host לעדכן את ה-DS אוטומטית.</p>
<pre>$ dig +norec DS example.com @a.gtld-servers.net +short      # what the parent says
2371 13 2 1F987CC6...
$ dig DNSKEY example.com @ada.ns.cloudflare.com +short | head -2   # keys the new host serves
257 3 13 mdsswUyr3DPW132mOi8V9xESWE8jTo0d...
$ dig example.com @8.8.8.8 | grep status        # validating resolver
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: SERVFAIL
$ dig +cd example.com @8.8.8.8 | grep status    # same query, checking disabled
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NOERROR   # answer exists: it is a DNSSEC failure</pre>
<blockquote>💡 מהשטח: מאז 15 במרץ 2026 (ballot SC-085v2 של ה-CA/Browser Forum), CAs ציבוריים חייבים לאמת DNSSEC בשאילתות ה-CAA וה-domain validation שלהם. DS שבור חוסם עכשיו גם הנפקה וחידוש של תעודות, לא רק גלישה.</blockquote>`
        )
      },
      {
        h: t("Domain security: accounts, locks and dangling records", "אבטחת דומיין: חשבונות, נעילות ורשומות יתומות"),
        body: t(
`<p>Whoever controls the registrar account controls your email, your certificates and your login pages. Lesson <code>net-dns-operations</code> covers the lock statuses; here is the full checklist:</p>
<ul>
<li><strong>Registrar account:</strong> SSO or hardware-key MFA, two or three named admins, a team mailbox as the contact, no shared password. Social engineering of registrar support is how most domain hijacks start.</li>
<li><strong>Registry lock</strong> for the few names that would end the company if hijacked: changes to NS or DS then need a phone or signed confirmation with the registry. Costs money and slows legitimate changes - that is the point.</li>
<li><strong>Monitoring:</strong> alert when the NS set, the DS set or the expiry date at the parent changes, and when a certificate is issued for your names (CT logs, see <code>tls-certs-acme-caa</code>).</li>
<li><strong>Dangling records</strong> lead to <strong>subdomain takeover</strong>: <code>shop.example.com CNAME shop-prod.azurewebsites.net</code> outlives the deleted app, someone else creates <code>shop-prod</code> and now serves content (and gets certificates) on your name. Same with deleted S3 buckets, GitHub Pages repos, Heroku apps - and worse with an <code>NS</code> delegation to a deleted Route 53 zone.</li>
<li><strong>Expired third-party domains</strong> inside your zone: an <code>include:</code> in SPF, an MX or an NS pointing at a domain that someone else can now register.</li>
</ul>
<pre># list CNAME targets and flag the ones that no longer resolve
$ for h in $(cat hostnames.txt); do
    tgt=$(dig +short CNAME "$h"); [ -z "$tgt" ] &amp;&amp; continue
    st=$(dig "$tgt" | awk '/status:/{print $6}' | tr -d ,)
    [ "$st" = "NOERROR" ] || echo "DANGLING? $h -&gt; $tgt ($st)"
  done</pre>
<blockquote>⚠️ Production tip: delete the DNS record <strong>before</strong> you delete the cloud resource, never after. Put DNS in the same Terraform module as the resource it points to, so destroying one destroys the other.</blockquote>`,
`<p>מי שמחזיק את חשבון ה-registrar מחזיק את המייל שלך, את התעודות שלך ואת דפי ההתחברות שלך. השיעור <code>net-dns-operations</code> מכסה את סטטוסי הנעילה; הנה הרשימה המלאה:</p>
<ul>
<li><strong>חשבון ה-registrar:</strong> SSO או MFA עם מפתח חומרה, שניים-שלושה אדמינים מוגדרים בשם, תיבת מייל של צוות כאיש קשר, ובלי סיסמה משותפת. רוב החטיפות של דומיינים מתחילות ב-social engineering מול התמיכה של ה-registrar.</li>
<li><strong>Registry lock</strong> לכמה השמות שחטיפה שלהם תגמור את החברה: כל שינוי ב-NS או ב-DS דורש אישור טלפוני או חתום מול ה-registry. זה עולה כסף ומאט שינויים לגיטימיים - וזו בדיוק הכוונה.</li>
<li><strong>ניטור:</strong> התראה כשסט ה-NS, סט ה-DS או תאריך התפוגה אצל ה-parent משתנים, וכשמונפקת תעודה על השמות שלך (CT logs, ראה <code>tls-certs-acme-caa</code>).</li>
<li><strong>רשומות יתומות</strong> מובילות ל-<strong>subdomain takeover</strong>: הרשומה <code>shop.example.com CNAME shop-prod.azurewebsites.net</code> נשארת אחרי שהאפליקציה נמחקה, מישהו אחר יוצר <code>shop-prod</code>, ועכשיו הוא מגיש תוכן (ומקבל תעודות) על השם שלך. אותו דבר עם S3 buckets שנמחקו, repos של GitHub Pages, אפליקציות Heroku - וגרוע יותר עם delegation של <code>NS</code> ל-zone של Route 53 שנמחק.</li>
<li><strong>דומיינים של צד שלישי שפגו</strong> בתוך ה-zone שלך: <code>include:</code> ב-SPF, רשומת MX או NS שמצביעות על דומיין שמישהו אחר יכול לרשום עכשיו.</li>
</ul>
<pre># list CNAME targets and flag the ones that no longer resolve
$ for h in $(cat hostnames.txt); do
    tgt=$(dig +short CNAME "$h"); [ -z "$tgt" ] &amp;&amp; continue
    st=$(dig "$tgt" | awk '/status:/{print $6}' | tr -d ,)
    [ "$st" = "NOERROR" ] || echo "DANGLING? $h -&gt; $tgt ($st)"
  done</pre>
<blockquote>⚠️ טיפ לפרודקשן: מוחקים את רשומת ה-DNS <strong>לפני</strong> שמוחקים את משאב הענן, אף פעם לא אחרי. תשים את ה-DNS באותו מודול Terraform של המשאב שהוא מצביע עליו, כך שהריסה של אחד הורסת גם את השני.</blockquote>`
        )
      }
    ],
    diagram: "registrant (you)\n   |  pays, holds account + lock\n   v\nREGISTRAR ---EPP---> REGISTRY (.com zone)\n                       |  publishes: example.com NS ns1.newhost  (TTL 48h)\n                       |             example.com DS 2371 13 2 ...  (TTL 24h)\n                       v\n                DNS HOST (ns1.newhost)  -- DNSKEY + RRSIG must match the DS\n                       |  www CNAME site.pages.example\n                       v\n                WEB HOST (serves content + TLS cert)\n\nMove order: copy zone -> compare -> [DS out] -> switch NS -> wait 48h -> [sign + DS in] -> delete old zone",
    handsOn: [
      { cmd: "curl -sL https://rdap.org/domain/github.com | jq '{status, nameservers: [.nameservers[].ldhName], events: [.events[] | {eventAction, eventDate}], dnssec: .secureDNS.delegationSigned}'",
        what: t("Read a domain's registration data over RDAP: lock statuses, nameservers at the registry, expiry date and whether DNSSEC is delegated.", "קרא נתוני רישום של דומיין דרך RDAP: סטטוסי נעילה, ה-nameservers שרשומים ב-registry, תאריך תפוגה והאם יש delegation של DNSSEC.") },
      { cmd: "dig +norec NS cloudflare.com @a.gtld-servers.net; dig +norec DS cloudflare.com @a.gtld-servers.net +short",
        what: t("Ask the .com servers directly what they publish for a domain - the NS set and the DS record live in the parent, not at the DNS host.", "שאל ישירות את שרתי .com מה הם מפרסמים לדומיין - סט ה-NS ורשומת ה-DS יושבים אצל ה-parent, לא אצל ה-DNS host.") },
      { cmd: "dig dnssec-failed.org @1.1.1.1 | grep status; dig +cd dnssec-failed.org @1.1.1.1 | grep status",
        what: t("See a deliberately broken DNSSEC domain: SERVFAIL from a validating resolver, NOERROR with +cd. This is exactly what a stale DS looks like.", "תראה דומיין עם DNSSEC שבור בכוונה: SERVFAIL מ-resolver שמאמת, ו-NOERROR עם +cd. בדיוק ככה נראה DS ישן.") },
      { cmd: "delv @1.1.1.1 cloudflare.com A +rtrace",
        what: t("Validate the DNSSEC chain locally with delv and see each fetch it makes (DS, DNSKEY) on the way to 'fully validated'.", "אמת מקומית את שרשרת ה-DNSSEC עם delv ותראה כל שליפה שהוא עושה (DS, DNSKEY) בדרך ל-'fully validated'.") },
      { cmd: "for ns in $(dig +short NS example.com); do echo \"$ns $(dig +short SOA example.com @$ns | awk '{print $3}')\"; done",
        what: t("During a DNS-host move, check that every listed nameserver answers and compare SOA serials across them.", "בזמן העברת DNS host, בדוק שכל nameserver ברשימה עונה, והשווה בין ה-SOA serials שלהם.") }
    ],
    mnemonic: t(
      "\"Four owners, one change at a time: copy, compare, DS out, NS over, wait two days, sign, DS in.\"",
      "\"ארבעה בעלים, שינוי אחד בכל פעם: מעתיקים, משווים, DS החוצה, מחליפים NS, מחכים יומיים, חותמים, DS פנימה.\""
    ),
    pitfalls: [
      t("Switching NS while the old provider's DS is still at the parent: validating resolvers (Google, Cloudflare, Quad9, many ISPs) return SERVFAIL while your office network says everything is fine.", "להחליף NS כשה-DS של הספק הישן עדיין אצל ה-parent: resolvers שמאמתים (Google, Cloudflare, Quad9, הרבה ספקי אינטרנט) מחזירים SERVFAIL, בזמן שברשת המשרד הכול נראה תקין."),
      t("Deleting the old zone the day you switch NS - resolvers holding the old NS set (parent TTL 48 h) start failing.", "למחוק את ה-zone הישן ביום שמחליפים NS - resolvers שמחזיקים את סט ה-NS הישן (TTL של 48 שעות אצל ה-parent) מתחילים להיכשל."),
      t("Transferring away from a registrar that also hosted your DNS for free, without moving the zone first: the zone disappears with the domain.", "להעביר דומיין מ-registrar שגם אירח לך DNS בחינם, בלי להעביר קודם את ה-zone: ה-zone נעלם יחד עם הדומיין."),
      t("A domain registered on one employee's personal account and card: when they leave, auto-renew fails and nobody gets the expiry emails.", "דומיין שרשום על החשבון והכרטיס האישיים של עובד אחד: כשהוא עוזב, ה-auto-renew נכשל ואף אחד לא מקבל את מיילי התפוגה.")
    ],
    interview: [
      { q: t("You must move example.com from Route 53 to Cloudflare DNS. DNSSEC is on. Walk me through it.", "אתה צריך להעביר את example.com מ-Route 53 ל-Cloudflare DNS, ו-DNSSEC מופעל. תעבור איתי על התהליך."),
        a: t("Export and import the zone, re-create Route 53 aliases as Cloudflare records, compare every record with dig against both providers. Then remove the DS at the registrar, wait the 24 h DS TTL and confirm the parent no longer serves it. Switch the NS set at the registrar, keep the Route 53 zone identical for at least 48 h and watch its query count fall. Finally enable DNSSEC in Cloudflare, check DNSKEY on both of its nameservers, add the new DS, and verify with delv and a validating resolver. Only then delete the old zone.", "עושים export ו-import ל-zone, יוצרים מחדש את ה-aliases של Route 53 כרשומות ב-Cloudflare, ומשווים כל רשומה עם dig מול שני הספקים. אחר כך מסירים את ה-DS אצל ה-registrar, מחכים את ה-DS TTL של 24 שעות ומוודאים שה-parent כבר לא מגיש אותו. מחליפים את סט ה-NS אצל ה-registrar, משאירים את ה-zone ב-Route 53 זהה לפחות 48 שעות ועוקבים אחרי ירידת מספר השאילתות אליו. בסוף מפעילים DNSSEC ב-Cloudflare, בודקים DNSKEY בשני ה-nameservers שלו, מוסיפים את ה-DS החדש ומאמתים עם delv ועם resolver שמאמת. רק אז מוחקים את ה-zone הישן.") },
      { q: t("What is the difference between a registrar lock and a registry lock?", "מה ההבדל בין registrar lock ל-registry lock?"),
        a: t("A registrar lock (clientTransferProhibited and friends) is a flag your registrar sets and you can remove from its dashboard - so anyone who takes over that account can remove it too. A registry lock (server*Prohibited) is set at the registry; lifting it needs an out-of-band verification between registrar and registry, often by phone with named people. It protects against registrar-account compromise, at the cost of slow, planned changes.", "registrar lock (clientTransferProhibited והחברים שלו) הוא דגל שה-registrar שם ושאתה יכול להסיר מה-dashboard שלו - אז כל מי שמשתלט על החשבון יכול להסיר אותו גם. registry lock (server*Prohibited) נקבע אצל ה-registry; כדי להסיר אותו צריך אימות מחוץ לערוץ בין ה-registrar ל-registry, הרבה פעמים בטלפון מול אנשים מוגדרים בשם. הוא מגן מפני השתלטות על חשבון ה-registrar, במחיר של שינויים איטיים ומתוכננים.") }
    ],
    quiz: [
      { q: t("Where does the DS record of example.com live?", "איפה יושבת רשומת ה-DS של example.com?"),
        options: [ t("In the example.com zone at your DNS host", "ב-zone של example.com אצל ה-DNS host"), t("In the .com zone, published by the registry and set through your registrar", "ב-zone של .com, שה-registry מפרסם ושנקבעת דרך ה-registrar"), t("In the TLS certificate", "בתעודת ה-TLS"), t("In the root zone", "ב-root zone") ],
        answer: 1,
        explain: t("The DS is delegation data: it sits in the parent zone next to your NS records, which is why only the registrar can change it.", "ה-DS הוא מידע של delegation: הוא יושב ב-zone של ה-parent ליד רשומות ה-NS שלך, ולכן רק ה-registrar יכול לשנות אותו.") },
      { q: t("After an NS switch, users on 8.8.8.8 get SERVFAIL but 'dig +cd' through 8.8.8.8 returns the right IP. Most likely cause?", "אחרי החלפת NS, משתמשים על 8.8.8.8 מקבלים SERVFAIL, אבל 'dig +cd' דרך 8.8.8.8 מחזיר את ה-IP הנכון. מה הסיבה הסבירה?"),
        options: [ t("The A record is missing at the new provider", "רשומת ה-A חסרה אצל הספק החדש"), t("The registrar lock is on", "נעילת ה-registrar פעילה"), t("A stale DS at the parent that matches no DNSKEY at the new provider", "DS ישן אצל ה-parent שלא תואם לשום DNSKEY אצל הספק החדש"), t("The record TTL is too high", "ה-TTL של הרשומה גבוה מדי") ],
        answer: 2,
        explain: t("+cd disables DNSSEC checking. If the answer exists with +cd but fails without it, validation is failing - classically an old DS.", "הדגל +cd מבטל את בדיקת ה-DNSSEC. אם התשובה קיימת עם +cd ונכשלת בלעדיו, ה-validation נכשל - קלאסית DS ישן.") },
      { q: t("Why keep the old DNS provider's zone running for 48+ hours after changing NS at the registrar?", "למה להשאיר את ה-zone אצל ספק ה-DNS הישן חי 48 שעות ויותר אחרי החלפת NS אצל ה-registrar?"),
        options: [ t("The parent's NS TTL (172800 s for .com) means some resolvers keep asking the old servers for up to two days", "ה-NS TTL של ה-parent (172800 שניות אצל .com) אומר שחלק מה-resolvers ממשיכים לשאול את השרתים הישנים עד יומיים"), t("ICANN requires it", "ICANN מחייבים את זה"), t("The new provider needs 48 hours to sign the zone", "הספק החדש צריך 48 שעות כדי לחתום על ה-zone"), t("Registrar transfers take 48 hours", "העברת registrar לוקחת 48 שעות") ],
        answer: 0,
        explain: t("Resolvers refresh the delegation only when their cached NS set expires. Until then the old servers must still answer correctly.", "resolvers מרעננים את ה-delegation רק כשסט ה-NS ששמור אצלם פג. עד אז השרתים הישנים חייבים להמשיך לענות נכון.") },
      { q: t("A site suddenly shows a registrar parking page, and nobody deployed anything. What do you check first?", "אתר פתאום מראה דף חניה של ה-registrar, ואף אחד לא עשה deploy. מה בודקים קודם?"),
        options: [ t("The CDN cache", "ה-cache של ה-CDN"), t("The TLS certificate chain", "שרשרת תעודת ה-TLS"), t("The web server logs", "הלוגים של שרת ה-web"), t("The domain's expiry date and EPP status in RDAP", "תאריך התפוגה וסטטוס ה-EPP של הדומיין ב-RDAP") ],
        answer: 3,
        explain: t("After expiry the registrar must interrupt resolution (ERRP), usually by pointing NS to its parking servers. RDAP shows the expiry date and status in seconds.", "אחרי תפוגה ה-registrar חייב לשבור את ה-resolution (ERRP), בדרך כלל על ידי הפניית ה-NS לשרתי החניה שלו. RDAP מראה את תאריך התפוגה ואת הסטטוס תוך שניות.") }
    ],
    related: ["net-dns-operations", "net-dns", "dns-records-resolution-lab", "cloudflare-front-door", "gh-pages-deep", "tls-certs-acme-caa", "subdomains-wildcard-certs"]
  });

  /* ------------------------------------------------ tls-certs-acme-caa */
  L.push({
    id: "tls-certs-acme-caa",
    track: "networking",
    order: 153,
    icon: "🔏",
    level: 2,
    minutes: 16,
    title: t("Public TLS certificates today: ACME challenges, CAA, CT logs and shrinking lifetimes",
             "תעודות TLS ציבוריות היום: ACME challenges, CAA, CT logs ותוקף שמתקצר"),
    tldr: t(
      "A public certificate is issued by an ACME conversation: prove control of the name with HTTP-01 (a file on port 80), DNS-01 (a TXT record - the only way to get a wildcard) or TLS-ALPN-01 (port 443), then send a CSR. CAA records decide which CAs may issue, and a forgotten one silently blocks your host's automatic renewals. Every issued cert is public in CT logs - monitor them. With lifetimes heading to 47 days and Let's Encrypt dropping OCSP and expiry emails, renewal must be fully automatic and watched.",
      "תעודה ציבורית מונפקת דרך שיחת ACME: מוכיחים שליטה בשם עם HTTP-01 (קובץ על פורט 80), DNS-01 (רשומת TXT - הדרך היחידה לקבל wildcard) או TLS-ALPN-01 (פורט 443), ואז שולחים CSR. רשומות CAA קובעות אילו CAs רשאים להנפיק, ו-CAA שנשכח חוסם בשקט את החידושים האוטומטיים של ה-host שלך. כל תעודה שהונפקה פומבית ב-CT logs - תנטר אותם. כשהתוקף הולך ל-47 יום ו-Let's Encrypt הפסיקו OCSP ומיילי תפוגה, החידוש חייב להיות אוטומטי לגמרי ומנוטר."
    ),
    analogy: t(
      "Getting a certificate is like a locksmith making a key for a house. ACME is the locksmith asking you to prove you live there: leave a note in the mailbox (HTTP-01), put a sign in the town registry (DNS-01), or answer the door with a code word (TLS-ALPN-01). CAA is a sticker on the door saying 'only these two locksmiths may cut keys here'. CT logs are the public ledger where every locksmith must write down every key they ever cut - so you can check nobody made one behind your back.",
      "להוציא תעודה זה כמו מנעולן שמכין מפתח לבית. ACME הוא המנעולן שמבקש שתוכיח שאתה גר שם: להשאיר פתק בתיבת הדואר (HTTP-01), לתלות שלט בפנקס העירוני (DNS-01), או לפתוח את הדלת עם סיסמה (TLS-ALPN-01). CAA הוא מדבקה על הדלת שאומרת 'רק שני המנעולנים האלה רשאים לשכפל כאן מפתחות'. ה-CT logs הם הפנקס הציבורי שבו כל מנעולן חייב לרשום כל מפתח שאי פעם שכפל - כדי שתוכל לבדוק שאף אחד לא הכין מפתח מאחורי הגב שלך."
    ),
    sections: [
      {
        h: t("The ACME conversation, step by step", "שיחת ה-ACME, צעד אחר צעד"),
        body: t(
`<p>ACME (RFC 8555) is a JSON-over-HTTPS API between your client and the CA. Each request is signed with your <strong>account key</strong> (not the certificate key). A domain-validated (DV) certificate proves only one thing: whoever asked controlled the name at that moment.</p>
<ol>
<li><strong>newAccount</strong>: register the account key (once).</li>
<li><strong>newOrder</strong> for <code>example.com</code> and <code>*.example.com</code>: the CA returns one <strong>authorization</strong> per name, each offering challenge types.</li>
<li>The client deploys a challenge response and tells the CA "ready". The CA checks it - from several network locations (multi-perspective validation, required for public CAs since 2025) so one hijacked route can't fool it - and also checks <strong>CAA</strong>.</li>
<li><strong>finalize</strong>: the client sends a CSR with the public key; the CA logs a precertificate to CT logs and issues.</li>
<li>Download the chain. Deploy it and reload the server.</li>
</ol>
<pre>$ sudo certbot certonly --webroot -w /var/www/html -d example.com -d www.example.com
Requesting a certificate for example.com and www.example.com
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/example.com/fullchain.pem
Key is saved at:         /etc/letsencrypt/live/example.com/privkey.pem
This certificate expires on 2027-03-13.

$ openssl s_client -connect example.com:443 -servername example.com &lt;/dev/null 2&gt;/dev/null \\
    | openssl x509 -noout -issuer -dates -ext subjectAltName
issuer=C=US, O=Let's Encrypt, CN=E7
notBefore=Dec 13 08:12:01 2026 GMT
notAfter=Mar 13 08:12:00 2027 GMT
X509v3 Subject Alternative Name:
    DNS:example.com, DNS:www.example.com</pre>
<blockquote>💡 Real world: a validated authorization is reused for later orders for a while (Let's Encrypt's default profile: 30 days). That is why a renewal often succeeds without any challenge - and why a challenge path you broke last week only shows up as a failure weeks later.</blockquote>`,
`<p>ACME (RFC 8555) הוא API של JSON מעל HTTPS בין ה-client שלך ל-CA. כל בקשה חתומה עם ה-<strong>account key</strong> שלך (לא עם המפתח של התעודה). תעודה מסוג domain-validated (DV) מוכיחה דבר אחד בלבד: מי שביקש שלט בשם באותו רגע.</p>
<ol>
<li><strong>newAccount</strong>: רושמים את ה-account key (פעם אחת).</li>
<li><strong>newOrder</strong> ל-<code>example.com</code> ול-<code>*.example.com</code>: ה-CA מחזיר <strong>authorization</strong> אחד לכל שם, וכל אחד מציע סוגי challenge.</li>
<li>ה-client מציב תשובה ל-challenge ואומר ל-CA "מוכן". ה-CA בודק אותה - מכמה מיקומי רשת (multi-perspective validation, חובה ל-CAs ציבוריים מאז 2025) כדי שנתיב רשת חטוף אחד לא יוכל לרמות אותו - ובודק גם <strong>CAA</strong>.</li>
<li><strong>finalize</strong>: ה-client שולח CSR עם המפתח הציבורי; ה-CA רושם precertificate ב-CT logs ומנפיק.</li>
<li>מורידים את ה-chain, פורסים אותו ועושים reload לשרת.</li>
</ol>
<pre>$ sudo certbot certonly --webroot -w /var/www/html -d example.com -d www.example.com
Requesting a certificate for example.com and www.example.com
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/example.com/fullchain.pem
Key is saved at:         /etc/letsencrypt/live/example.com/privkey.pem
This certificate expires on 2027-03-13.

$ openssl s_client -connect example.com:443 -servername example.com &lt;/dev/null 2&gt;/dev/null \\
    | openssl x509 -noout -issuer -dates -ext subjectAltName
issuer=C=US, O=Let's Encrypt, CN=E7
notBefore=Dec 13 08:12:01 2026 GMT
notAfter=Mar 13 08:12:00 2027 GMT
X509v3 Subject Alternative Name:
    DNS:example.com, DNS:www.example.com</pre>
<blockquote>💡 מהשטח: authorization שאומת משמש שוב להזמנות הבאות לזמן מה (ב-profile ברירת המחדל של Let's Encrypt: 30 יום). בגלל זה חידוש מצליח הרבה פעמים בלי שום challenge - ובגלל זה נתיב challenge ששברת בשבוע שעבר מופיע ככשל רק אחרי כמה שבועות.</blockquote>`
        )
      },
      {
        h: t("HTTP-01 vs DNS-01 vs TLS-ALPN-01: which one works where", "HTTP-01 מול DNS-01 מול TLS-ALPN-01: מה עובד איפה"),
        body: t(
`<table><tr><th></th><th>HTTP-01</th><th>DNS-01</th><th>TLS-ALPN-01</th></tr>
<tr><td>Proof</td><td>File at <code>http://name/.well-known/acme-challenge/TOKEN</code></td><td>TXT at <code>_acme-challenge.name</code></td><td>Special self-signed cert on port 443, ALPN <code>acme-tls/1</code> (RFC 8737)</td></tr>
<tr><td>Port</td><td>80 (redirects to 80/443 are followed)</td><td>None - only DNS</td><td>443</td></tr>
<tr><td>Wildcards</td><td>No</td><td><strong>Yes - the only option</strong></td><td>No</td></tr>
<tr><td>Needs</td><td>Every server behind the LB serves the token</td><td>DNS API credentials</td><td>The ACME client terminates TLS itself</td></tr>
<tr><td>Breaks when</td><td>Port 80 closed, WAF/bot challenge on <code>/.well-known</code>, CDN routes it to another origin, geo-blocking hides you from some CA vantage points</td><td>Slow DNS propagation, CAA or DNSSEC problems, leaked DNS credentials are powerful</td><td>A CDN or LB terminates TLS in front of you</td></tr>
<tr><td>Typical users</td><td>certbot on a VM, cert-manager with ingress</td><td>Wildcards, internal-only hosts, CDN in front</td><td>Caddy, Traefik</td></tr></table>
<p>Limit the blast radius of DNS-01 credentials: delegate the challenge name with a CNAME to a small zone that the ACME client is allowed to edit, and keep the real zone read-only for it.</p>
<pre>; in the main zone (never edited by the ACME client)
_acme-challenge.example.com.  CNAME  _acme-challenge.example.com.acme.example.net.
; the client gets API keys for acme.example.net only

$ certbot certonly --dns-route53 -d example.com -d '*.example.com'
$ dig +short TXT _acme-challenge.example.com     # during validation
"q8Jx3mKz...nZ"</pre>
<blockquote>⚠️ Production tip: if a CDN proxies the site, either let the CDN issue the edge certificate itself, use DNS-01 for the origin, or make sure <code>/.well-known/acme-challenge/</code> is excluded from caching, WAF challenges and "always redirect to another host" rules. TLS-ALPN-01 never works behind a TLS-terminating proxy.</blockquote>`,
`<table><tr><th></th><th>HTTP-01</th><th>DNS-01</th><th>TLS-ALPN-01</th></tr>
<tr><td>הוכחה</td><td>קובץ ב-<code>http://name/.well-known/acme-challenge/TOKEN</code></td><td>TXT ב-<code>_acme-challenge.name</code></td><td>תעודה מיוחדת self-signed על פורט 443, עם ALPN בשם <code>acme-tls/1</code> (RFC 8737)</td></tr>
<tr><td>פורט</td><td>80 (redirects ל-80 או 443 נתמכים)</td><td>אין - רק DNS</td><td>443</td></tr>
<tr><td>Wildcards</td><td>לא</td><td><strong>כן - האפשרות היחידה</strong></td><td>לא</td></tr>
<tr><td>צריך</td><td>שכל שרת מאחורי ה-LB יגיש את ה-token</td><td>credentials ל-API של ה-DNS</td><td>שה-ACME client עצמו יסיים את ה-TLS</td></tr>
<tr><td>נשבר כש-</td><td>פורט 80 סגור, WAF או bot challenge על <code>/.well-known</code>, CDN מנתב את זה ל-origin אחר, geo-blocking מסתיר אותך מחלק מנקודות הבדיקה של ה-CA</td><td>DNS מתעדכן לאט, בעיות CAA או DNSSEC, ו-credentials של DNS שדלפו הם חזקים מאוד</td><td>CDN או LB מסיים TLS לפניך</td></tr>
<tr><td>משתמשים טיפוסיים</td><td>certbot על VM, cert-manager עם ingress</td><td>Wildcards, hosts פנימיים בלבד, CDN מלפנים</td><td>Caddy, Traefik</td></tr></table>
<p>כדאי להגביל את הנזק האפשרי של credentials ל-DNS-01: עושים delegation לשם ה-challenge עם CNAME ל-zone קטן שה-ACME client רשאי לערוך, וה-zone האמיתי נשאר בשבילו לקריאה בלבד.</p>
<pre>; in the main zone (never edited by the ACME client)
_acme-challenge.example.com.  CNAME  _acme-challenge.example.com.acme.example.net.
; the client gets API keys for acme.example.net only

$ certbot certonly --dns-route53 -d example.com -d '*.example.com'
$ dig +short TXT _acme-challenge.example.com     # during validation
"q8Jx3mKz...nZ"</pre>
<blockquote>⚠️ טיפ לפרודקשן: אם CDN עושה proxy לאתר, יש שלוש דרכים: לתת ל-CDN להנפיק בעצמו את תעודת ה-edge, להשתמש ב-DNS-01 בשביל ה-origin, או לוודא ש-<code>/.well-known/acme-challenge/</code> מוחרג מ-caching, מ-WAF challenges ומחוקי "תמיד להפנות ל-host אחר". TLS-ALPN-01 אף פעם לא עובד מאחורי proxy שמסיים TLS.</blockquote>`
        )
      },
      {
        h: t("CAA: who may issue, and how it silently blocks renewals", "CAA: מי רשאי להנפיק, ואיך זה חוסם חידושים בשקט"),
        body: t(
`<p>A <strong>CAA</strong> record (RFC 8659) lists the CAs allowed to issue for a name. Every public CA must check it before issuing. With no CAA anywhere up the tree, any CA may issue. The CA looks at the exact name first, then climbs: <code>api.eu.example.com</code> → <code>eu.example.com</code> → <code>example.com</code>, and uses the first set it finds (following CNAMEs on the way).</p>
<pre>example.com.  CAA 0 issue "letsencrypt.org"
example.com.  CAA 0 issue "amazon.com"                 ; ACM
example.com.  CAA 0 issue "pki.goog"                   ; Google Trust Services
example.com.  CAA 0 issuewild ";"                      ; no wildcards from anyone
example.com.  CAA 0 iodef "mailto:security@example.com"
; RFC 8657: pin to your ACME account and method
example.com.  CAA 0 issue "letsencrypt.org; accounturi=https://acme-v02.api.letsencrypt.org/acme/acct/123456789; validationmethods=dns-01"

$ dig +short CAA example.com
0 issue "letsencrypt.org"
0 issuewild ";"</pre>
<ul>
<li><code>issue</code> covers normal names; <code>issuewild</code>, if present, overrides it for wildcards; <code>iodef</code> is where a CA <em>may</em> report a refused request (few do).</li>
<li>Flag <code>128</code> marks a tag as critical: a CA that doesn't understand it must refuse.</li>
<li>The classic outage: someone adds CAA for the CA they use, forgetting that GitHub Pages, Netlify or Vercel issue via Let's Encrypt, ACM via Amazon, Azure Front Door/App Service managed certs via DigiCert, and Cloudflare's edge via several CAs (Cloudflare adds its own CAA entries automatically when you have CAA records - check its docs). Nothing breaks until the host's next renewal, 30-60 days later.</li>
</ul>
<pre># the error you'll see in the host's dashboard or certbot output
Error: CAA record for example.com prevents issuance
# or: "DNS problem: SERVFAIL looking up CAA for example.com - the domain's nameservers may be malfunctioning"</pre>
<blockquote>⚠️ Production tip: a CAA <strong>lookup failure</strong> (SERVFAIL, broken DNSSEC, a nameserver that times out on unknown record types) also blocks issuance. Since March 2026 CAs validate DNSSEC on these lookups, so a stale DS stops renewals too.</blockquote>`,
`<p>רשומת <strong>CAA</strong> (RFC 8659) מפרטת אילו CAs רשאים להנפיק לשם מסוים. כל CA ציבורי חייב לבדוק אותה לפני הנפקה. אם אין CAA בשום מקום במעלה העץ, כל CA רשאי להנפיק. ה-CA מסתכל קודם על השם המדויק, ואז מטפס: <code>api.eu.example.com</code> ← <code>eu.example.com</code> ← <code>example.com</code>, ומשתמש בסט הראשון שהוא מוצא (תוך מעקב אחרי CNAMEs בדרך).</p>
<pre>example.com.  CAA 0 issue "letsencrypt.org"
example.com.  CAA 0 issue "amazon.com"                 ; ACM
example.com.  CAA 0 issue "pki.goog"                   ; Google Trust Services
example.com.  CAA 0 issuewild ";"                      ; no wildcards from anyone
example.com.  CAA 0 iodef "mailto:security@example.com"
; RFC 8657: pin to your ACME account and method
example.com.  CAA 0 issue "letsencrypt.org; accounturi=https://acme-v02.api.letsencrypt.org/acme/acct/123456789; validationmethods=dns-01"

$ dig +short CAA example.com
0 issue "letsencrypt.org"
0 issuewild ";"</pre>
<ul>
<li><code>issue</code> מכסה שמות רגילים; <code>issuewild</code>, אם קיים, גובר עליו ל-wildcards; <code>iodef</code> הוא לאן CA <em>רשאי</em> לדווח על בקשה שנדחתה (מעטים עושים את זה).</li>
<li>הדגל <code>128</code> מסמן tag כקריטי: CA שלא מבין אותו חייב לסרב.</li>
<li>התקלה הקלאסית: מישהו מוסיף CAA ל-CA שהוא עובד איתו, ושוכח שאתרים ב-GitHub Pages, ב-Netlify וב-Vercel מקבלים תעודות מ-Let's Encrypt, ש-ACM מנפיק דרך Amazon, שתעודות מנוהלות של Azure Front Door ו-App Service מגיעות מ-DigiCert, ושה-edge של Cloudflare משתמש בכמה CAs (כשיש לך רשומות CAA, Cloudflare מוסיפים אוטומטית את הרשומות שלהם - תבדוק בתיעוד שלהם). שום דבר לא נשבר עד שה-host מנסה לחדש, בדרך כלל אחרי 30 עד 60 יום.</li>
</ul>
<pre># the error you'll see in the host's dashboard or certbot output
Error: CAA record for example.com prevents issuance
# or: "DNS problem: SERVFAIL looking up CAA for example.com - the domain's nameservers may be malfunctioning"</pre>
<blockquote>⚠️ טיפ לפרודקשן: גם <strong>כשל בשאילתת ה-CAA</strong> (SERVFAIL, DNSSEC שבור, nameserver שנתקע על סוגי רשומות שהוא לא מכיר) חוסם הנפקה. מאז מרץ 2026 ה-CAs מאמתים DNSSEC בשאילתות האלה, אז DS ישן עוצר גם חידושים.</blockquote>`
        )
      },
      {
        h: t("Certificate Transparency: every cert is public", "Certificate Transparency: כל תעודה היא פומבית"),
        body: t(
`<p>Browsers (Chrome, Safari) accept a public certificate only if it carries <strong>SCTs</strong> - signed receipts from independent append-only CT logs. So every certificate for your names is published within minutes. Two consequences:</p>
<ul>
<li><strong>Monitoring for free:</strong> you can see every certificate any CA issued for your domain - including ones you didn't ask for (a compromised DNS account, a shadow-IT SaaS, a subdomain takeover).</li>
<li><strong>Leaks:</strong> hostnames in certs are public. <code>jenkins-internal.example.com</code> in a SAN tells attackers exactly what to scan. Use a wildcard or an internal CA for names that shouldn't be listed.</li>
</ul>
<pre>$ curl -s 'https://crt.sh/?q=%25.example.com&amp;output=json' \\
   | jq -r '.[] | [.not_before, .issuer_name, .name_value] | @tsv' | sort -r | head
2026-12-13T08:12:01  C=US, O=Let's Encrypt, CN=E7      example.com
2026-12-02T10:40:17  C=US, O=Amazon, CN=Amazon RSA 2048 M04   api.example.com
2026-11-29T22:03:55  C=US, O=Google Trust Services, CN=WE1   shop.example.com   # who asked for this?</pre>
<blockquote>💡 Real world: crt.sh is a free community search, good for manual checks but often slow. For alerts, use a CT-monitoring service or feed, filter by your domains, and page on any issuer not in your CAA list or any unexpected name.</blockquote>`,
`<p>דפדפנים (Chrome, Safari) מקבלים תעודה ציבורית רק אם יש בה <strong>SCTs</strong> - קבלות חתומות מ-CT logs עצמאיים שאפשר רק להוסיף אליהם. כך שכל תעודה על השמות שלך מתפרסמת תוך דקות. שתי השלכות:</p>
<ul>
<li><strong>ניטור בחינם:</strong> אתה יכול לראות כל תעודה שכל CA הנפיק לדומיין שלך - כולל כאלה שלא ביקשת (חשבון DNS שנפרץ, SaaS של shadow IT, subdomain takeover).</li>
<li><strong>דליפות:</strong> שמות hosts בתעודות הם פומביים. השם <code>jenkins-internal.example.com</code> ב-SAN אומר לתוקפים בדיוק מה לסרוק. לשמות שלא צריכים להופיע ברשימה, משתמשים ב-wildcard או ב-CA פנימי.</li>
</ul>
<pre>$ curl -s 'https://crt.sh/?q=%25.example.com&amp;output=json' \\
   | jq -r '.[] | [.not_before, .issuer_name, .name_value] | @tsv' | sort -r | head
2026-12-13T08:12:01  C=US, O=Let's Encrypt, CN=E7      example.com
2026-12-02T10:40:17  C=US, O=Amazon, CN=Amazon RSA 2048 M04   api.example.com
2026-11-29T22:03:55  C=US, O=Google Trust Services, CN=WE1   shop.example.com   # who asked for this?</pre>
<blockquote>💡 מהשטח: crt.sh הוא חיפוש קהילתי חינמי, טוב לבדיקות ידניות אבל הרבה פעמים איטי. בשביל התראות משתמשים בשירות או feed של CT monitoring, מסננים לפי הדומיינים שלך, ומקפיצים התראה על כל issuer שלא ברשימת ה-CAA או על כל שם לא צפוי.</blockquote>`
        )
      },
      {
        h: t("Shorter lifetimes and what Let's Encrypt changed", "תוקף קצר יותר ומה Let's Encrypt שינו"),
        body: t(
`<p>The CA/Browser Forum schedule (ballot SC-081, detailed in lesson <code>rel-cert-operations</code>): maximum validity 200 days since 15 March 2026, <strong>100 days from 15 March 2027</strong>, <strong>47 days from 15 March 2029</strong> (domain-validation reuse down to 10 days). Let's Encrypt moves faster:</p>
<table><tr><th>Change</th><th>When</th><th>What it means for you</th></tr>
<tr><td>OCSP URL removed from certs; OCSP service later shut down</td><td>May 2025 / Aug 2025</td><td>Revocation via CRLs only; OCSP stapling configs have nothing to staple</td></tr>
<tr><td>Expiry reminder emails stopped</td><td>4 June 2025</td><td>Your monitoring is the only warning</td></tr>
<tr><td>ACME profiles: <code>classic</code> (90 d), <code>tlsserver</code> (45 d), <code>shortlived</code> (~6 days, 160 h)</td><td>Profiles since Jan 2025</td><td>Opt in to short certs to rehearse automation now</td></tr>
<tr><td>TLS client-auth EKU removed from default certs</td><td>11 Feb 2026</td><td>Public certs no longer work as mTLS client certs - use a private CA</td></tr>
<tr><td>Default <code>classic</code> → 64 days (10-day authz reuse)</td><td>10 Feb 2027</td><td>"Renew every 60 days" cron jobs break</td></tr>
<tr><td>Default → 45 days (7-hour authz reuse)</td><td>16 Feb 2028</td><td>Nearly every renewal re-runs a challenge</td></tr></table>
<p><strong>ARI</strong> (ACME Renewal Information, RFC 9773) lets the CA tell your client <em>when</em> to renew - including "now", before a mass revocation. Choose a client that supports it, and otherwise renew when about one third of the lifetime is left, never on a fixed day count.</p>
<pre>$ certbot renew --dry-run                         # proves the whole path works, staging CA
$ certbot certificates | grep -E 'Name|Expiry'
  Certificate Name: example.com
    Expiry Date: 2027-03-13 08:12:00+00:00 (VALID: 89 days)
$ systemctl list-timers | grep certbot             # the renewal schedule exists?</pre>
<blockquote>⚠️ Production tip: issuance is only half. The new cert must be <strong>deployed</strong> - reloaded into nginx, copied to the appliance, pushed to the Java keystore. Most "renewed but still expired" incidents are a missing deploy hook: <code>certbot ... --deploy-hook "systemctl reload nginx"</code>.</blockquote>`,
`<p>לוח הזמנים של ה-CA/Browser Forum (ballot SC-081, בפירוט בשיעור <code>rel-cert-operations</code>): תוקף מקסימלי של 200 יום מאז 15 במרץ 2026, <strong>100 יום מ-15 במרץ 2027</strong>, ו-<strong>47 יום מ-15 במרץ 2029</strong> (השימוש החוזר ב-domain validation יורד ל-10 ימים). Let's Encrypt זזים מהר יותר:</p>
<table><tr><th>שינוי</th><th>מתי</th><th>מה זה אומר בשבילך</th></tr>
<tr><td>כתובת OCSP הוסרה מהתעודות, ושירות ה-OCSP נסגר אחר כך</td><td>מאי 2025 / אוגוסט 2025</td><td>ביטול תעודות רק דרך CRLs; להגדרות OCSP stapling אין מה להצמיד</td></tr>
<tr><td>מיילי תזכורת לפני תפוגה הופסקו</td><td>4 ביוני 2025</td><td>הניטור שלך הוא האזהרה היחידה</td></tr>
<tr><td>ACME profiles: <code>classic</code> (90 יום), <code>tlsserver</code> (45 יום), <code>shortlived</code> (בערך 6 ימים, 160 שעות)</td><td>profiles קיימים מינואר 2025</td><td>תעשה opt-in לתעודות קצרות כדי לתרגל את האוטומציה כבר עכשיו</td></tr>
<tr><td>ה-EKU של TLS client auth הוסר מתעודות ברירת המחדל</td><td>11 בפברואר 2026</td><td>תעודות ציבוריות כבר לא עובדות כתעודות client ב-mTLS - משתמשים ב-CA פרטי</td></tr>
<tr><td>ה-<code>classic</code> של ברירת המחדל יורד ל-64 יום (שימוש חוזר ב-authz ל-10 ימים)</td><td>10 בפברואר 2027</td><td>cron jobs של "לחדש כל 60 יום" נשברים</td></tr>
<tr><td>ברירת המחדל יורדת ל-45 יום (שימוש חוזר ב-authz ל-7 שעות)</td><td>16 בפברואר 2028</td><td>כמעט כל חידוש מריץ challenge מחדש</td></tr></table>
<p>מנגנון <strong>ARI</strong> (ACME Renewal Information, RFC 9773) מאפשר ל-CA להגיד ל-client שלך <em>מתי</em> לחדש - כולל "עכשיו", לפני ביטול המוני. תבחר client שתומך בזה, ואם אין - תחדש כשנשאר בערך שליש מהתוקף, אף פעם לא לפי מספר ימים קבוע.</p>
<pre>$ certbot renew --dry-run                         # proves the whole path works, staging CA
$ certbot certificates | grep -E 'Name|Expiry'
  Certificate Name: example.com
    Expiry Date: 2027-03-13 08:12:00+00:00 (VALID: 89 days)
$ systemctl list-timers | grep certbot             # the renewal schedule exists?</pre>
<blockquote>⚠️ טיפ לפרודקשן: ההנפקה היא רק חצי מהעבודה. את התעודה החדשה צריך <strong>לפרוס</strong> - reload ל-nginx, העתקה ל-appliance, דחיפה ל-keystore של Java. רוב התקלות של "חודש אבל עדיין פג" הן deploy hook שחסר: <code>certbot ... --deploy-hook "systemctl reload nginx"</code>.</blockquote>`
        )
      },
      {
        h: t("ACME clients and managed certificates: pick by where TLS terminates", "ACME clients ותעודות מנוהלות: בוחרים לפי איפה ה-TLS מסתיים"),
        body: t(
`<table><tr><th>Where TLS ends</th><th>Use</th><th>Notes</th></tr>
<tr><td>nginx/Apache on a VM</td><td>certbot (or acme.sh)</td><td>systemd timer, deploy hook, DNS plugins for wildcards</td></tr>
<tr><td>Anything, scripted, many DNS providers</td><td>lego (Go, single binary)</td><td>100+ DNS providers, good for CI and appliances</td></tr>
<tr><td>Caddy / Traefik</td><td>Built in</td><td>Automatic HTTPS, TLS-ALPN-01 or HTTP-01 by default, ARI support in recent Caddy</td></tr>
<tr><td>Kubernetes ingress / Gateway</td><td>cert-manager</td><td>Certificate → Order → Challenge CRDs; see <code>k8s-ingress-certs-dns</code></td></tr>
<tr><td>AWS ALB / CloudFront</td><td>ACM</td><td>Free, auto-renews while the DNS validation CNAME stays and the cert is in use; private key never leaves AWS</td></tr>
<tr><td>CDN / static host</td><td>Managed (Cloudflare, Front Door, GitHub Pages, Netlify, Vercel)</td><td>Zero work - until CAA, DNSSEC or a proxy blocks their validation</td></tr></table>
<pre># lego: wildcard via Cloudflare DNS, then renew when 30 days or less remain
$ CLOUDFLARE_DNS_API_TOKEN=... lego --email ops@example.com --dns cloudflare \\
    -d example.com -d '*.example.com' run
$ lego --email ops@example.com --dns cloudflare -d example.com -d '*.example.com' renew --days 30

# what does the edge actually serve? check every hostname, not just the apex
$ for h in example.com www.example.com api.example.com; do
    printf '%-20s ' $h; echo | openssl s_client -connect $h:443 -servername $h 2&gt;/dev/null \\
      | openssl x509 -noout -enddate -issuer | tr '\n' ' '; echo; done</pre>
<blockquote>💡 Real world: the more names you have, the more you want managed certs at the edge and ACME only where you terminate TLS yourself. Whatever you choose, alert on "days to expiry &lt; 14" from an external probe - it catches the broken deploy hook, the forgotten appliance and the CAA mistake alike.</blockquote>`,
`<table><tr><th>איפה ה-TLS מסתיים</th><th>במה להשתמש</th><th>הערות</th></tr>
<tr><td>nginx או Apache על VM</td><td>certbot (או acme.sh)</td><td>systemd timer, deploy hook, ו-plugins של DNS ל-wildcards</td></tr>
<tr><td>כל דבר, בסקריפט, הרבה ספקי DNS</td><td>lego (Go, בינארי אחד)</td><td>מעל 100 ספקי DNS, טוב ל-CI ול-appliances</td></tr>
<tr><td>Caddy / Traefik</td><td>מובנה</td><td>Automatic HTTPS, עם TLS-ALPN-01 או HTTP-01 כברירת מחדל, ותמיכה ב-ARI בגרסאות חדשות של Caddy</td></tr>
<tr><td>Ingress או Gateway ב-Kubernetes</td><td>cert-manager</td><td>CRDs של Certificate, Order ו-Challenge; ראה <code>k8s-ingress-certs-dns</code></td></tr>
<tr><td>AWS ALB / CloudFront</td><td>ACM</td><td>חינמי, מתחדש אוטומטית כל עוד ה-CNAME של ה-DNS validation נשאר והתעודה בשימוש; המפתח הפרטי אף פעם לא יוצא מ-AWS</td></tr>
<tr><td>CDN או static host</td><td>מנוהל (Cloudflare, Front Door, GitHub Pages, Netlify, Vercel)</td><td>אפס עבודה - עד ש-CAA, DNSSEC או proxy חוסמים את ה-validation שלהם</td></tr></table>
<pre># lego: wildcard via Cloudflare DNS, then renew when 30 days or less remain
$ CLOUDFLARE_DNS_API_TOKEN=... lego --email ops@example.com --dns cloudflare \\
    -d example.com -d '*.example.com' run
$ lego --email ops@example.com --dns cloudflare -d example.com -d '*.example.com' renew --days 30

# what does the edge actually serve? check every hostname, not just the apex
$ for h in example.com www.example.com api.example.com; do
    printf '%-20s ' $h; echo | openssl s_client -connect $h:443 -servername $h 2&gt;/dev/null \\
      | openssl x509 -noout -enddate -issuer | tr '\n' ' '; echo; done</pre>
<blockquote>💡 מהשטח: ככל שיש לך יותר שמות, כך כדאי יותר תעודות מנוהלות ב-edge, ו-ACME רק איפה שאתה מסיים TLS בעצמך. מה שלא תבחר, תגדיר התראה על "פחות מ-14 ימים לתפוגה" מ-probe חיצוני - היא תופסת באותה מידה deploy hook שבור, appliance שנשכח וטעות ב-CAA.</blockquote>`
        )
      }
    ],
    diagram: "ACME client                          CA (ACME server)\n  newAccount (account key) ---------->\n  newOrder [example.com, *.example.com] ->  authorizations + challenges\n  deploy: HTTP-01 file | DNS-01 TXT | TLS-ALPN-01 cert\n  respond 'ready' ------------------->  validate from several vantage points\n                                         + check CAA (DNSSEC-validated)\n  finalize (CSR) -------------------->  precert -> CT logs -> SCTs\n  <------------------------------------ certificate chain\n  deploy + reload server; renew when ARI says (or ~1/3 lifetime left)",
    handsOn: [
      { cmd: "echo | openssl s_client -connect github.com:443 -servername github.com 2>/dev/null | openssl x509 -noout -issuer -subject -dates -ext subjectAltName",
        what: t("See who issued a live site's certificate, its validity window and every name in its SAN.", "תראה מי הנפיק את התעודה של אתר חי, את חלון התוקף שלה ואת כל השמות ב-SAN שלה.") },
      { cmd: "for d in google.com github.com cloudflare.com; do echo \"== $d\"; dig +short CAA $d; done",
        what: t("Read real CAA policies: which CAs big sites allow, and whether they restrict wildcards or set iodef.", "קרא מדיניות CAA אמיתית: אילו CAs אתרים גדולים מתירים, והאם הם מגבילים wildcards או מגדירים iodef.") },
      { cmd: "curl -s 'https://crt.sh/?q=%25.github.com&output=json' | jq -r '.[].name_value' | sort -u | head -30",
        what: t("Search Certificate Transparency logs: every hostname that ever appeared in a public cert for a domain.", "חפש ב-Certificate Transparency logs: כל hostname שאי פעם הופיע בתעודה ציבורית של דומיין.") },
      { cmd: "curl -s https://acme-v02.api.letsencrypt.org/directory | jq '.meta.profiles, .renewalInfo'",
        what: t("Read Let's Encrypt's ACME directory: the profiles it offers today and the ARI endpoint.", "קרא את ה-ACME directory של Let's Encrypt: ה-profiles שהוא מציע היום ואת ה-endpoint של ARI.") },
      { cmd: "sudo certbot renew --dry-run && systemctl list-timers | grep -i certbot",
        what: t("On a host with certbot: prove renewal works end to end against the staging CA and that a timer will actually run it.", "על host עם certbot: תוכיח שהחידוש עובד מקצה לקצה מול ה-CA של staging, ושיש timer שבאמת יריץ אותו.") }
    ],
    mnemonic: t(
      "\"Prove, permit, publish, renew: the challenge proves, CAA permits, CT publishes, ARI says when.\"",
      "\"מוכיחים, מתירים, מפרסמים, מחדשים: ה-challenge מוכיח, ה-CAA מתיר, ה-CT מפרסם, ה-ARI אומר מתי.\""
    ),
    pitfalls: [
      t("Adding a CAA record for your own CA and forgetting your CDN or static host's CA: their automatic renewal fails weeks later with 'CAA record prevents issuance'.", "להוסיף רשומת CAA ל-CA שלך ולשכוח את ה-CA של ה-CDN או ה-static host: החידוש האוטומטי שלהם נכשל כמה שבועות אחר כך עם 'CAA record prevents issuance'."),
      t("Trying HTTP-01 for a wildcard, or TLS-ALPN-01 behind a CDN - neither can ever succeed; wildcards need DNS-01.", "לנסות HTTP-01 ל-wildcard, או TLS-ALPN-01 מאחורי CDN - אף אחד מהם לא יכול להצליח; wildcards צריכים DNS-01."),
      t("A cron job that renews every 60 days: fine for 90-day certs, broken once Let's Encrypt's default drops to 64 and then 45 days.", "cron job שמחדש כל 60 יום: עובד לתעודות של 90 יום, ונשבר ברגע שברירת המחדל של Let's Encrypt יורדת ל-64 ואחר כך ל-45 יום."),
      t("Relying on CA expiry emails - Let's Encrypt stopped sending them in June 2025. Monitor what the endpoint serves.", "לסמוך על מיילי תפוגה מה-CA - Let's Encrypt הפסיקו לשלוח אותם ביוני 2025. תנטר את מה שה-endpoint מגיש בפועל.")
    ],
    interview: [
      { q: t("You need a wildcard certificate for *.example.com, and the site sits behind a CDN. Which ACME challenge and why?", "אתה צריך תעודת wildcard ל-*.example.com, והאתר יושב מאחורי CDN. איזה ACME challenge ולמה?"),
        a: t("DNS-01: it is the only challenge allowed for wildcards, and it doesn't care what serves ports 80/443, so the CDN is irrelevant. I'd delegate _acme-challenge with a CNAME to a small zone the ACME client can edit, so a leaked token can't rewrite the main zone, and check CAA allows the CA (and issuewild if present).", "DNS-01: זה ה-challenge היחיד שמותר ל-wildcards, והוא לא מתעניין במה שמגיש את פורטים 80 ו-443, אז ה-CDN לא רלוונטי. הייתי עושה delegation ל-_acme-challenge עם CNAME ל-zone קטן שה-ACME client יכול לערוך, כדי ש-token שדלף לא יוכל לשכתב את ה-zone הראשי, ובודק שה-CAA מתיר את ה-CA (וגם issuewild אם הוא קיים).") },
      { q: t("Certificate lifetimes are heading to 47 days. What do you change in your platform?", "התוקף של תעודות הולך ל-47 יום. מה אתה משנה בפלטפורמה?"),
        a: t("Inventory every place TLS terminates; move each one to automated issuance (ACME, ACM, managed edge) including deployment and reload; use ARI-capable clients or renew at a third of lifetime; test with Let's Encrypt's short-lived profile now; replace any public cert used for client auth with a private CA; and alert from an external probe on days-to-expiry, because CAs no longer email.", "עושים inventory לכל מקום שבו TLS מסתיים; מעבירים כל אחד מהם להנפקה אוטומטית (ACME, ACM, edge מנוהל) כולל פריסה ו-reload; משתמשים ב-clients שתומכים ב-ARI או מחדשים בשליש מהתוקף; בודקים כבר עכשיו עם ה-profile הקצר של Let's Encrypt; מחליפים כל תעודה ציבורית שמשמשת ל-client auth ב-CA פרטי; ומגדירים התראה על ימים לתפוגה מ-probe חיצוני, כי ה-CAs כבר לא שולחים מיילים.") }
    ],
    quiz: [
      { q: t("Which ACME challenge type can validate *.example.com?", "איזה סוג ACME challenge יכול לאמת את *.example.com?"),
        options: [ t("HTTP-01", "HTTP-01"), t("TLS-ALPN-01", "TLS-ALPN-01"), t("DNS-01", "DNS-01"), t("Any of them", "כל אחד מהם") ],
        answer: 2,
        explain: t("Wildcard names can only be validated with DNS-01, a TXT record at _acme-challenge.example.com.", "שמות wildcard אפשר לאמת רק עם DNS-01, כלומר רשומת TXT ב-_acme-challenge.example.com.") },
      { q: t("example.com has only 'CAA 0 issue \"letsencrypt.org\"'. You put an AWS ACM certificate on CloudFront for www.example.com. What happens?", "ל-example.com יש רק 'CAA 0 issue \"letsencrypt.org\"'. אתה שם תעודת AWS ACM על CloudFront בשביל www.example.com. מה קורה?"),
        options: [ t("ACM issuance fails: Amazon is not allowed by the CAA set found when climbing to example.com", "ההנפקה של ACM נכשלת: Amazon לא מותר לפי סט ה-CAA שנמצא בטיפוס עד example.com"), t("It works, CAA applies only to the apex", "זה עובד, CAA חל רק על ה-apex"), t("It works, CAA is only checked by browsers", "זה עובד, רק דפדפנים בודקים CAA"), t("CloudFront ignores CAA because it uses SNI", "CloudFront מתעלם מ-CAA כי הוא משתמש ב-SNI") ],
        answer: 0,
        explain: t("CAs climb from the exact name to its parents and use the first CAA set. www has none, so example.com's set applies and excludes amazon.com.", "ה-CAs מטפסים מהשם המדויק אל ההורים שלו ומשתמשים בסט ה-CAA הראשון. ל-www אין, אז הסט של example.com חל, והוא לא כולל את amazon.com.") },
      { q: t("Why should a security team watch CT logs for its domains?", "למה צוות אבטחה צריך לעקוב אחרי CT logs של הדומיינים שלו?"),
        options: [ t("To speed up TLS handshakes", "כדי להאיץ TLS handshakes"), t("To revoke certificates automatically", "כדי לבטל תעודות אוטומטית"), t("Because CT logs replace CAA", "כי CT logs מחליפים את CAA"), t("To spot certificates issued without their knowledge (mis-issuance, takeover, shadow IT)", "כדי לזהות תעודות שהונפקו בלי ידיעתו (הנפקה שגויה, takeover, shadow IT)") ],
        answer: 3,
        explain: t("Browsers require CT logging, so every public certificate for your names appears there - a free detection feed.", "דפדפנים דורשים רישום ב-CT, אז כל תעודה ציבורית על השמות שלך מופיעה שם - feed זיהוי בחינם.") },
      { q: t("What is ARI (RFC 9773) for?", "בשביל מה ARI (RFC 9773)?"),
        options: [ t("Encrypting the ACME channel", "להצפין את ערוץ ה-ACME"), t("Letting the CA tell clients when to renew, including early renewal before a mass revocation", "לאפשר ל-CA להגיד ל-clients מתי לחדש, כולל חידוש מוקדם לפני ביטול המוני"), t("Replacing CRLs", "להחליף CRLs"), t("Publishing CAA policies", "לפרסם מדיניות CAA") ],
        answer: 1,
        explain: t("ARI gives each certificate a suggested renewal window that the CA can move, so clients don't rely on fixed day counts.", "ARI נותן לכל תעודה חלון חידוש מומלץ שה-CA יכול להזיז, כך ש-clients לא תלויים במספר ימים קבוע.") }
    ],
    related: ["rel-cert-operations", "k8s-ingress-certs-dns", "net-http-tls", "net-dns-operations", "pr-applied-crypto-pki", "domains-registrar-dns-hosting", "subdomains-wildcard-certs"]
  });

  /* ------------------------------------------------ email-dns-spf-dkim-dmarc */
  L.push({
    id: "email-dns-spf-dkim-dmarc",
    track: "networking",
    order: 154,
    icon: "📧",
    level: 2,
    minutes: 17,
    title: t("Email DNS for a domain: MX, SPF, DKIM, DMARC, MTA-STS and parked domains",
             "DNS של מייל לדומיין: MX, SPF, DKIM, DMARC, MTA-STS ודומיינים חונים"),
    tldr: t(
      "A domain's email reputation is a handful of DNS records. SPF lists who may send (max 10 DNS lookups), DKIM publishes the keys that sign messages (2048-bit, rotate by selector), DMARC ties both to the visible From: and tells receivers what to do (none → quarantine → reject, read the rua reports first). Gmail, Yahoo and Outlook.com now reject bulk mail without them. Add MTA-STS and TLS-RPT for transport security, and lock down every domain that sends no mail with -all, p=reject and a null MX.",
      "המוניטין של דומיין במייל הוא קומץ רשומות DNS. SPF מפרט מי רשאי לשלוח (מקסימום 10 שאילתות DNS), DKIM מפרסם את המפתחות שחותמים על ההודעות (2048-bit, רוטציה לפי selector), ו-DMARC קושר את שניהם ל-From: הגלוי ואומר לצד המקבל מה לעשות (none ← quarantine ← reject, אחרי שקוראים את דוחות ה-rua). Gmail, Yahoo ו-Outlook.com כבר דוחים bulk mail בלעדיהם. מוסיפים MTA-STS ו-TLS-RPT לאבטחת התעבורה, ונועלים כל דומיין שלא שולח מייל עם -all, עם p=reject ועם null MX."
    ),
    analogy: t(
      "Think of your domain as a company letterhead. SPF is the list at reception of couriers allowed to deliver letters on your behalf. DKIM is a wax seal on each letter, with the seal's pattern published in a public registry so anyone can check it. DMARC is the notice you post saying 'a letter with our letterhead must carry our seal or come from our couriers - if not, shred it (reject) or put it aside (quarantine), and send me a weekly report of what you saw'.",
      "תחשוב על הדומיין שלך כנייר מכתבים רשמי של חברה. SPF היא הרשימה בקבלה של השליחים שמורשים למסור מכתבים בשמך. DKIM הוא חותם שעווה על כל מכתב, והדוגמה של החותם מפורסמת בפנקס ציבורי כדי שכל אחד יוכל לבדוק. DMARC היא ההודעה שאתה תולה: 'מכתב על נייר המכתבים שלנו חייב לשאת את החותם שלנו או להגיע עם השליחים שלנו - אחרת תגרוס אותו (reject) או תשים בצד (quarantine), ותשלח לי דוח שבועי על מה שראית'."
    ),
    sections: [
      {
        h: t("The map: every mail record and the two 'From' addresses", "המפה: כל רשומות המייל ושתי כתובות ה-'From'"),
        body: t(
`<p>Lesson <code>pr-email-sms</code> explains how SMTP moves mail and why you use a provider. This lesson is the DNS side: what to publish and how to roll it out without losing real mail. Start with the two senders every message has:</p>
<ul>
<li><strong>Envelope sender</strong> (<code>MAIL FROM</code>, RFC 5321, shows up as <code>Return-Path</code>): where bounces go. <strong>SPF</strong> checks this domain. ESPs usually set it to their own or a bounce subdomain like <code>bounce.example.com</code>.</li>
<li><strong>Header From</strong> (RFC 5322 <code>From:</code>): what the reader sees. <strong>DMARC</strong> protects this domain by requiring that SPF or DKIM pass <em>for a domain aligned with it</em>.</li>
</ul>
<pre>example.com.                    MX   10 aspmx.l.google.com.
example.com.                    TXT  "v=spf1 include:_spf.google.com include:sendgrid.net ~all"
google._domainkey.example.com.  TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkqh..."
s1._domainkey.example.com.      CNAME s1.domainkey.u1234.wl.sendgrid.net.
_dmarc.example.com.             TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
_mta-sts.example.com.           TXT  "v=STSv1; id=20261201"
_smtp._tls.example.com.         TXT  "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"
default._bimi.example.com.      TXT  "v=BIMI1; l=https://example.com/brand/logo.svg; a=https://example.com/brand/vmc.pem"</pre>
<pre>$ dig +short MX example.com
$ dig +short TXT example.com | grep spf1
$ dig +short TXT _dmarc.example.com
$ dig +short TXT google._domainkey.example.com   # you must know the selector - see the DKIM-Signature s= tag</pre>
<blockquote>💡 Real world: the quickest truth is a real message. In Gmail use "Show original", or read the <code>Authentication-Results</code> header in any client - it lists the spf, dkim and dmarc verdicts and the domains each one checked.</blockquote>`,
`<p>השיעור <code>pr-email-sms</code> מסביר איך SMTP מעביר מייל ולמה משתמשים בספק. השיעור הזה הוא הצד של ה-DNS: מה לפרסם ואיך לגלגל את זה בלי לאבד מייל אמיתי. מתחילים משני השולחים שיש לכל הודעה:</p>
<ul>
<li><strong>Envelope sender</strong> (ה-<code>MAIL FROM</code> לפי RFC 5321, שמופיע כ-<code>Return-Path</code>): לאן הולכים ה-bounces. <strong>SPF</strong> בודק את הדומיין הזה. ספקי ESP בדרך כלל שמים פה דומיין משלהם או subdomain ל-bounces כמו <code>bounce.example.com</code>.</li>
<li><strong>Header From</strong> (ה-<code>From:</code> לפי RFC 5322): מה שהקורא רואה. <strong>DMARC</strong> מגן על הדומיין הזה, ודורש ש-SPF או DKIM יעברו <em>עבור דומיין שמיושר (aligned) איתו</em>.</li>
</ul>
<pre>example.com.                    MX   10 aspmx.l.google.com.
example.com.                    TXT  "v=spf1 include:_spf.google.com include:sendgrid.net ~all"
google._domainkey.example.com.  TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkqh..."
s1._domainkey.example.com.      CNAME s1.domainkey.u1234.wl.sendgrid.net.
_dmarc.example.com.             TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
_mta-sts.example.com.           TXT  "v=STSv1; id=20261201"
_smtp._tls.example.com.         TXT  "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"
default._bimi.example.com.      TXT  "v=BIMI1; l=https://example.com/brand/logo.svg; a=https://example.com/brand/vmc.pem"</pre>
<pre>$ dig +short MX example.com
$ dig +short TXT example.com | grep spf1
$ dig +short TXT _dmarc.example.com
$ dig +short TXT google._domainkey.example.com   # you must know the selector - see the DKIM-Signature s= tag</pre>
<blockquote>💡 מהשטח: האמת הכי מהירה היא הודעה אמיתית. ב-Gmail משתמשים ב-"Show original", ובכל client אחר קוראים את ה-header בשם <code>Authentication-Results</code> - הוא מפרט את הפסיקה של spf, של dkim ושל dmarc ואת הדומיינים שכל אחד מהם בדק.</blockquote>`
        )
      },
      {
        h: t("SPF: mechanisms, ~all vs -all and the 10-lookup limit", "SPF: מנגנונים, ~all מול -all ומגבלת 10 השאילתות"),
        body: t(
`<p>SPF (RFC 7208) is one TXT record starting with <code>v=spf1</code>. <strong>Exactly one</strong> per name - two SPF records is a <code>permerror</code>, the same as none.</p>
<table><tr><th>Term</th><th>DNS lookups</th><th>Meaning</th></tr>
<tr><td><code>ip4:</code> / <code>ip6:</code></td><td>0</td><td>This address or CIDR may send</td></tr>
<tr><td><code>include:</code></td><td>1 + whatever the included record uses</td><td>Evaluate another domain's SPF</td></tr>
<tr><td><code>a</code>, <code>mx</code>, <code>exists:</code>, <code>redirect=</code></td><td>1 each (mx also resolves each MX host)</td><td>Rarely needed - avoid</td></tr>
<tr><td><code>ptr</code></td><td>1+</td><td>Deprecated - never use</td></tr>
<tr><td><code>-all</code> / <code>~all</code> / <code>?all</code></td><td>0</td><td>Fail / softfail / neutral for everyone else</td></tr></table>
<p>More than <strong>10 lookups</strong> during evaluation, or more than 2 lookups that return nothing ("void lookups"), and the result is <code>permerror</code> - SPF fails for <em>all</em> your mail. Includes nest: one <code>include:</code> of a big provider can cost 3-4 lookups by itself.</p>
<pre># count the lookups yourself, level by level
$ dig +short TXT _spf.google.com
"v=spf1 include:_netblocks.google.com include:_netblocks2.google.com include:_netblocks3.google.com ~all"
# = 1 (the include) + 3 nested = 4 lookups out of your 10</pre>
<ul>
<li><strong>Too many includes?</strong> Remove senders you no longer use; move each ESP to its own bounce subdomain (it has its own SPF and does not count against the root); flatten to IPs only with a tool that re-checks daily, because provider ranges change.</li>
<li><strong>~all or -all?</strong> With DMARC at enforcement, DMARC makes the decision and <code>~all</code> is the common, safer choice: some receivers reject a <code>-all</code> fail at SMTP time, before DMARC could pass the message on a valid DKIM signature (forwarded mail). Use <code>-all</code> on domains that never send.</li>
</ul>
<blockquote>⚠️ Production tip: SPF breaks on forwarding (the forwarder's IP is not in your record). That is why DKIM, which survives forwarding, is the one you can't skip.</blockquote>`,
`<p>SPF (RFC 7208) הוא רשומת TXT אחת שמתחילה ב-<code>v=spf1</code>. <strong>בדיוק אחת</strong> לכל שם - שתי רשומות SPF זה <code>permerror</code>, כמו שאין בכלל.</p>
<table><tr><th>מנגנון</th><th>שאילתות DNS</th><th>משמעות</th></tr>
<tr><td><code>ip4:</code> / <code>ip6:</code></td><td>0</td><td>הכתובת או ה-CIDR האלה רשאים לשלוח</td></tr>
<tr><td><code>include:</code></td><td>1, ועוד מה שהרשומה הנכללת צורכת</td><td>מעריכים את ה-SPF של דומיין אחר</td></tr>
<tr><td><code>a</code>, <code>mx</code>, <code>exists:</code>, <code>redirect=</code></td><td>1 כל אחד (ו-mx גם פותר כל host של MX)</td><td>כמעט אף פעם לא צריך - להימנע</td></tr>
<tr><td><code>ptr</code></td><td>1 ויותר</td><td>Deprecated - לא להשתמש לעולם</td></tr>
<tr><td><code>-all</code> / <code>~all</code> / <code>?all</code></td><td>0</td><td>fail, softfail או neutral לכל השאר</td></tr></table>
<p>יותר מ-<strong>10 שאילתות</strong> בזמן ההערכה, או יותר מ-2 שאילתות שלא מחזירות כלום ("void lookups"), והתוצאה היא <code>permerror</code> - SPF נכשל ל<em>כל</em> המייל שלך. ה-includes מקוננים: <code>include:</code> אחד של ספק גדול יכול לעלות 3-4 שאילתות לבד.</p>
<pre># count the lookups yourself, level by level
$ dig +short TXT _spf.google.com
"v=spf1 include:_netblocks.google.com include:_netblocks2.google.com include:_netblocks3.google.com ~all"
# = 1 (the include) + 3 nested = 4 lookups out of your 10</pre>
<ul>
<li><strong>יותר מדי includes?</strong> מסירים שולחים שכבר לא בשימוש; מעבירים כל ESP ל-subdomain משלו ל-bounces (יש לו SPF משלו והוא לא נספר מול ה-root); ועושים flattening לכתובות IP רק עם כלי שבודק מחדש כל יום, כי הטווחים של הספקים משתנים.</li>
<li><strong>~all או -all?</strong> כש-DMARC במצב אכיפה, DMARC מקבל את ההחלטה, ו-<code>~all</code> הוא הבחירה הנפוצה והבטוחה יותר: יש צדדים מקבלים שדוחים fail של <code>-all</code> כבר בשלב ה-SMTP, לפני ש-DMARC היה יכול להעביר את ההודעה על סמך חתימת DKIM תקינה (מייל שהועבר הלאה). משתמשים ב-<code>-all</code> בדומיינים שאף פעם לא שולחים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: SPF נשבר ב-forwarding (ה-IP של מי שמעביר הלאה לא מופיע ברשומה שלך). בגלל זה DKIM, ששורד forwarding, הוא זה שאסור לוותר עליו.</blockquote>`
        )
      },
      {
        h: t("DKIM: selectors, 2048-bit keys and rotation", "DKIM: selectors, מפתחות 2048-bit ורוטציה"),
        body: t(
`<p>The sending system signs chosen headers and the body; the signature header names the signing domain <code>d=</code> and the <strong>selector</strong> <code>s=</code>. The receiver fetches the public key from <code>s._domainkey.d</code>. Selectors let you have many keys at once - one per provider, plus old and new during rotation.</p>
<pre>DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com; s=s202612;
        h=from:to:subject:date:message-id; bh=2jUSOH9N...; b=dzdVyOfAKCdL...

$ dig +short TXT s202612._domainkey.example.com
"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAq3..." "...IDAQAB"
#  a 2048-bit key is ~400 characters: split into several quoted 255-char strings in one TXT record</pre>
<ul>
<li><strong>Key size:</strong> 2048-bit RSA. 1024-bit is still accepted by most receivers but is the minimum; some DNS UIs choke on 2048-bit TXT values - that's what the string split is for.</li>
<li><strong>Delegate to providers with CNAMEs</strong> (<code>s1._domainkey CNAME s1.domainkey...sendgrid.net</code>, Microsoft 365's <code>selector1</code>/<code>selector2</code>): the provider can rotate keys without you touching DNS.</li>
<li><strong>Rotation for keys you own</strong> (every 6-12 months): publish the new selector → switch signing to it → keep the old key published for about a week (mail in queues and re-checks) → revoke it with an empty <code>p=</code>.</li>
<li>Ed25519 DKIM (RFC 8463) exists but receiver support is incomplete; if you use it, sign with RSA as well.</li>
</ul>
<blockquote>⚠️ Production tip: "DKIM pass" isn't enough for DMARC. A message signed only with <code>d=sendgrid.net</code> passes DKIM but is not aligned with <code>From: example.com</code>. Always set up the provider's custom (branded) DKIM domain.</blockquote>`,
`<p>המערכת השולחת חותמת על headers נבחרים ועל ה-body; ה-header של החתימה מציין את הדומיין החותם <code>d=</code> ואת ה-<strong>selector</strong> <code>s=</code>. הצד המקבל שולף את המפתח הציבורי מ-<code>s._domainkey.d</code>. selectors מאפשרים כמה מפתחות בבת אחת - אחד לכל ספק, ועוד ישן וחדש בזמן רוטציה.</p>
<pre>DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com; s=s202612;
        h=from:to:subject:date:message-id; bh=2jUSOH9N...; b=dzdVyOfAKCdL...

$ dig +short TXT s202612._domainkey.example.com
"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAq3..." "...IDAQAB"
#  a 2048-bit key is ~400 characters: split into several quoted 255-char strings in one TXT record</pre>
<ul>
<li><strong>גודל מפתח:</strong> RSA של 2048-bit. רוב הצדדים המקבלים עדיין מקבלים 1024-bit, אבל זה המינימום; יש ממשקי DNS שנתקעים על ערכי TXT של 2048-bit - בשביל זה מפצלים למחרוזות.</li>
<li><strong>עושים delegation לספקים עם CNAMEs</strong> (<code>s1._domainkey CNAME s1.domainkey...sendgrid.net</code>, או ה-<code>selector1</code> וה-<code>selector2</code> של Microsoft 365): הספק יכול להחליף מפתחות בלי שתיגע ב-DNS.</li>
<li><strong>רוטציה למפתחות שבבעלותך</strong> (כל 6-12 חודשים): מפרסמים את ה-selector החדש ← מעבירים את החתימה אליו ← משאירים את המפתח הישן מפורסם בערך שבוע (מייל שתקוע בתורים ובדיקות חוזרות) ← מבטלים אותו עם <code>p=</code> ריק.</li>
<li>DKIM עם Ed25519 (RFC 8463) קיים, אבל התמיכה אצל הצדדים המקבלים חלקית; אם אתה משתמש בו, תחתום גם עם RSA.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: "DKIM pass" לא מספיק ל-DMARC. הודעה שחתומה רק עם <code>d=sendgrid.net</code> עוברת DKIM, אבל היא לא מיושרת עם <code>From: example.com</code>. תמיד תגדיר את דומיין ה-DKIM המותאם (branded) של הספק.</blockquote>`
        )
      },
      {
        h: t("DMARC: alignment, reports and the none → reject rollout", "DMARC: alignment, דוחות וה-rollout מ-none ל-reject"),
        body: t(
`<p>DMARC passes when SPF <em>or</em> DKIM passes <strong>and</strong> its domain aligns with the <code>From:</code> domain. <strong>Relaxed</strong> alignment (the default, <code>adkim=r</code>/<code>aspf=r</code>) accepts the same organizational domain; <strong>strict</strong> needs an exact match.</p>
<table><tr><th>From:</th><th>Authenticated domain</th><th>Relaxed</th><th>Strict</th></tr>
<tr><td>news@example.com</td><td>DKIM d=example.com</td><td>aligned</td><td>aligned</td></tr>
<tr><td>news@example.com</td><td>DKIM d=mail.example.com</td><td>aligned</td><td>not aligned</td></tr>
<tr><td>news@example.com</td><td>SPF bounce.example.com</td><td>aligned</td><td>not aligned</td></tr>
<tr><td>news@example.com</td><td>DKIM d=sendgrid.net only</td><td>not aligned</td><td>not aligned</td></tr></table>
<p>The rollout that doesn't lose real mail:</p>
<ol>
<li><code>p=none; rua=mailto:dmarc@example.com</code> - collect daily aggregate reports for 2-4 weeks.</li>
<li>Find every legitimate source in the reports (CRM, billing, HR, ticketing, the office printer) and give each aligned DKIM.</li>
<li><code>p=quarantine</code>, then <code>p=reject</code>. Set <code>sp=</code> for subdomains if they need a different policy.</li>
</ol>
<pre>_dmarc.example.com. TXT "v=DMARC1; p=reject; sp=reject; adkim=r; aspf=r; rua=mailto:dmarc@example.com"

&lt;!-- one row of an aggregate (rua) report --&gt;
&lt;row&gt;&lt;source_ip&gt;198.51.100.23&lt;/source_ip&gt;&lt;count&gt;412&lt;/count&gt;
  &lt;policy_evaluated&gt;&lt;disposition&gt;none&lt;/disposition&gt;&lt;dkim&gt;fail&lt;/dkim&gt;&lt;spf&gt;fail&lt;/spf&gt;&lt;/policy_evaluated&gt;
&lt;/row&gt;&lt;identifiers&gt;&lt;header_from&gt;example.com&lt;/header_from&gt;&lt;/identifiers&gt;
&lt;!-- 412 messages from an unknown IP: a forgotten sender, or someone spoofing you --&gt;</pre>
<ul>
<li>Sending <code>rua</code> to another domain (a DMARC vendor) requires that domain to publish <code>example.com._report._dmarc.vendor.com TXT "v=DMARC1"</code>; vendors do this for you.</li>
<li>The updated DMARC standard, <strong>RFC 9989</strong> (May 2026, replacing RFC 7489), keeps existing records valid, adds <code>np=</code> (policy for non-existent subdomains), and deprecates <code>pct=</code> - ramp up by subdomain or with its test flag instead. Receivers still honour old records.</li>
</ul>`,
`<p>DMARC עובר כש-SPF <em>או</em> DKIM עוברים, <strong>וגם</strong> הדומיין שלהם מיושר עם הדומיין שב-<code>From:</code>. alignment מסוג <strong>relaxed</strong> (ברירת המחדל, <code>adkim=r</code> ו-<code>aspf=r</code>) מקבל את אותו organizational domain; <strong>strict</strong> דורש התאמה מדויקת.</p>
<table><tr><th>From:</th><th>הדומיין המאומת</th><th>Relaxed</th><th>Strict</th></tr>
<tr><td>news@example.com</td><td>DKIM d=example.com</td><td>מיושר</td><td>מיושר</td></tr>
<tr><td>news@example.com</td><td>DKIM d=mail.example.com</td><td>מיושר</td><td>לא מיושר</td></tr>
<tr><td>news@example.com</td><td>SPF bounce.example.com</td><td>מיושר</td><td>לא מיושר</td></tr>
<tr><td>news@example.com</td><td>רק DKIM d=sendgrid.net</td><td>לא מיושר</td><td>לא מיושר</td></tr></table>
<p>ה-rollout שלא מאבד מייל אמיתי:</p>
<ol>
<li><code>p=none; rua=mailto:dmarc@example.com</code> - אוספים דוחות aggregate יומיים במשך 2-4 שבועות.</li>
<li>מוצאים בדוחות כל מקור לגיטימי (CRM, חיוב, HR, מערכת tickets, המדפסת במשרד) ונותנים לכל אחד DKIM מיושר.</li>
<li>עוברים ל-<code>p=quarantine</code>, ואז ל-<code>p=reject</code>. מגדירים <code>sp=</code> ל-subdomains אם הם צריכים מדיניות אחרת.</li>
</ol>
<pre>_dmarc.example.com. TXT "v=DMARC1; p=reject; sp=reject; adkim=r; aspf=r; rua=mailto:dmarc@example.com"

&lt;!-- one row of an aggregate (rua) report --&gt;
&lt;row&gt;&lt;source_ip&gt;198.51.100.23&lt;/source_ip&gt;&lt;count&gt;412&lt;/count&gt;
  &lt;policy_evaluated&gt;&lt;disposition&gt;none&lt;/disposition&gt;&lt;dkim&gt;fail&lt;/dkim&gt;&lt;spf&gt;fail&lt;/spf&gt;&lt;/policy_evaluated&gt;
&lt;/row&gt;&lt;identifiers&gt;&lt;header_from&gt;example.com&lt;/header_from&gt;&lt;/identifiers&gt;
&lt;!-- 412 messages from an unknown IP: a forgotten sender, or someone spoofing you --&gt;</pre>
<ul>
<li>שליחת <code>rua</code> לדומיין אחר (ספק DMARC) דורשת שהדומיין הזה יפרסם <code>example.com._report._dmarc.vendor.com TXT "v=DMARC1"</code>; הספקים עושים את זה בשבילך.</li>
<li>תקן ה-DMARC המעודכן, <strong>RFC 9989</strong> (מאי 2026, במקום RFC 7489), משאיר רשומות קיימות תקפות, מוסיף את <code>np=</code> (מדיניות ל-subdomains שלא קיימים), ומוציא משימוש את <code>pct=</code> - במקומו מעלים בהדרגה לפי subdomain או עם דגל הבדיקה החדש. הצדדים המקבלים עדיין מכבדים רשומות ישנות.</li>
</ul>`
        )
      },
      {
        h: t("What Gmail, Yahoo and Outlook.com now require (and BIMI)", "מה Gmail, Yahoo ו-Outlook.com דורשים היום (ו-BIMI)"),
        body: t(
`<table><tr><th>Requirement</th><th>All senders</th><th>Bulk senders (5,000+/day to that provider)</th></tr>
<tr><td>Authentication</td><td>SPF <em>or</em> DKIM</td><td>SPF <em>and</em> DKIM, plus a DMARC record (<code>p=none</code> is enough)</td></tr>
<tr><td>Alignment</td><td>-</td><td>From: aligned with the SPF or DKIM domain</td></tr>
<tr><td>Infrastructure</td><td>Valid forward and reverse DNS (PTR) for sending IPs, TLS</td><td>Same</td></tr>
<tr><td>Spam rate (Postmaster Tools)</td><td>Under 0.3%, aim under 0.1%</td><td>Same</td></tr>
<tr><td>Unsubscribe</td><td>-</td><td>One-click (<code>List-Unsubscribe</code> + <code>List-Unsubscribe-Post</code>, RFC 8058) for marketing, honoured within 2 days</td></tr></table>
<p>Gmail and Yahoo have enforced these since <strong>February 2024</strong>, and Google has kept tightening enforcement with temporary and permanent rejections. <strong>Microsoft</strong> applied the same bulk-sender rules to Outlook.com, Hotmail and Live addresses from <strong>5 May 2025</strong>; non-compliant mail is rejected with:</p>
<pre>550 5.7.515 Access denied, sending domain example.com does not meet the required authentication level.</pre>
<p><strong>BIMI</strong> shows your logo next to authenticated mail in Gmail, Yahoo and Apple Mail. It requires DMARC at enforcement (<code>quarantine</code> or <code>reject</code>, not <code>none</code>), an SVG Tiny PS logo, and for Gmail and Apple a Verified Mark Certificate (needs a registered trademark) or a Common Mark Certificate. It is a branding reward for finishing DMARC, not a security control.</p>
<blockquote>💡 Real world: the 5,000/day threshold counts all mail from your domain to that provider, across every ESP, and once you cross it you are treated as bulk for good. Meet the bulk rules on every sending domain - it costs a few DNS records.</blockquote>`,
`<table><tr><th>דרישה</th><th>כל השולחים</th><th>Bulk senders (יותר מ-5,000 ביום לאותו ספק)</th></tr>
<tr><td>אימות</td><td>SPF <em>או</em> DKIM</td><td>SPF <em>וגם</em> DKIM, ועוד רשומת DMARC (<code>p=none</code> מספיק)</td></tr>
<tr><td>Alignment</td><td>-</td><td>ה-From: מיושר עם הדומיין של SPF או של DKIM</td></tr>
<tr><td>תשתית</td><td>DNS תקין קדימה ואחורה (PTR) ל-IPs השולחים, ו-TLS</td><td>אותו דבר</td></tr>
<tr><td>שיעור spam (ב-Postmaster Tools)</td><td>מתחת ל-0.3%, והיעד מתחת ל-0.1%</td><td>אותו דבר</td></tr>
<tr><td>הסרה מרשימה</td><td>-</td><td>One-click (<code>List-Unsubscribe</code> ועוד <code>List-Unsubscribe-Post</code>, לפי RFC 8058) ל-marketing, ומכבדים את הבקשה תוך יומיים</td></tr></table>
<p>Gmail ו-Yahoo אוכפים את זה מאז <strong>פברואר 2024</strong>, ו-Google ממשיכים להדק את האכיפה עם דחיות זמניות וקבועות. <strong>Microsoft</strong> החילו את אותם כללי bulk sender על כתובות Outlook.com, Hotmail ו-Live החל מ-<strong>5 במאי 2025</strong>; מייל שלא עומד בהם נדחה עם:</p>
<pre>550 5.7.515 Access denied, sending domain example.com does not meet the required authentication level.</pre>
<p><strong>BIMI</strong> מציג את הלוגו שלך ליד מייל מאומת ב-Gmail, ב-Yahoo וב-Apple Mail. הוא דורש DMARC במצב אכיפה (<code>quarantine</code> או <code>reject</code>, לא <code>none</code>), לוגו בפורמט SVG Tiny PS, ובשביל Gmail ו-Apple גם Verified Mark Certificate (צריך סימן מסחרי רשום) או Common Mark Certificate. זה פרס מיתוגי על סיום DMARC, לא בקרת אבטחה.</p>
<blockquote>💡 מהשטח: הסף של 5,000 ביום סופר את כל המייל מהדומיין שלך לאותו ספק, מכל ה-ESPs ביחד, וברגע שעברת אותו מתייחסים אליך כ-bulk לתמיד. תעמוד בכללי ה-bulk בכל דומיין ששולח - זה עולה כמה רשומות DNS.</blockquote>`
        )
      },
      {
        h: t("MTA-STS, TLS-RPT and locking down domains that send no mail", "MTA-STS, TLS-RPT ונעילת דומיינים שלא שולחים מייל"),
        body: t(
`<p>SMTP between servers uses STARTTLS opportunistically: an attacker on the path can strip it and read your inbound mail. <strong>MTA-STS</strong> (RFC 8461) lets you publish "my MX hosts always do TLS with a valid certificate"; <strong>TLS-RPT</strong> (RFC 8460) asks senders to report daily when TLS to you failed.</p>
<pre>_mta-sts.example.com.   TXT "v=STSv1; id=20261201"      ; change id whenever the policy changes
_smtp._tls.example.com. TXT "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"

$ curl -s https://mta-sts.example.com/.well-known/mta-sts.txt
version: STSv1
mode: testing          # read TLS-RPT reports for a few weeks, then: enforce
mx: aspmx.l.google.com
mx: *.aspmx.l.google.com
max_age: 604800</pre>
<p>The policy host needs a valid HTTPS certificate (a static site is fine). Start in <code>testing</code>, move to <code>enforce</code> once reports are clean.</p>
<p><strong>Parked and non-sending domains</strong> are favourite spoofing targets because nobody watches them. Every domain you own that sends no mail gets:</p>
<pre>example.org.             TXT "v=spf1 -all"
example.org.             MX  0 .                         ; null MX (RFC 7505): accepts no mail
_dmarc.example.org.      TXT "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:dmarc@example.com"
*._domainkey.example.org. TXT "v=DKIM1; p="               ; optional: no valid DKIM keys</pre>
<blockquote>⚠️ Production tip: a subdomain with no records of its own inherits nothing from the apex SPF - SPF is per name. DMARC's <code>sp=</code> (and <code>np=</code> in RFC 9989) is what protects <code>anything.example.com</code> from being used in a forged From:.</blockquote>`,
`<p>SMTP בין שרתים משתמש ב-STARTTLS באופן אופורטוניסטי: תוקף בדרך יכול להסיר אותו ולקרוא את המייל הנכנס שלך. התקן <strong>MTA-STS</strong> (RFC 8461) מאפשר לך לפרסם "ה-MX hosts שלי תמיד עושים TLS עם תעודה תקפה"; <strong>TLS-RPT</strong> (RFC 8460) מבקש מהשולחים לדווח כל יום כשה-TLS אליך נכשל.</p>
<pre>_mta-sts.example.com.   TXT "v=STSv1; id=20261201"      ; change id whenever the policy changes
_smtp._tls.example.com. TXT "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"

$ curl -s https://mta-sts.example.com/.well-known/mta-sts.txt
version: STSv1
mode: testing          # read TLS-RPT reports for a few weeks, then: enforce
mx: aspmx.l.google.com
mx: *.aspmx.l.google.com
max_age: 604800</pre>
<p>ה-host של ה-policy צריך תעודת HTTPS תקפה (אתר סטטי מספיק). מתחילים ב-<code>testing</code>, ועוברים ל-<code>enforce</code> כשהדוחות נקיים.</p>
<p><strong>דומיינים חונים ודומיינים שלא שולחים</strong> הם מטרה אהובה לזיוף, כי אף אחד לא מסתכל עליהם. כל דומיין בבעלותך שלא שולח מייל מקבל:</p>
<pre>example.org.             TXT "v=spf1 -all"
example.org.             MX  0 .                         ; null MX (RFC 7505): accepts no mail
_dmarc.example.org.      TXT "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:dmarc@example.com"
*._domainkey.example.org. TXT "v=DKIM1; p="               ; optional: no valid DKIM keys</pre>
<blockquote>⚠️ טיפ לפרודקשן: subdomain בלי רשומות משלו לא יורש שום דבר מה-SPF של ה-apex - SPF הוא לכל שם בנפרד. ה-<code>sp=</code> של DMARC (וה-<code>np=</code> ב-RFC 9989) הוא מה שמגן על <code>anything.example.com</code> מפני שימוש ב-From: מזויף.</blockquote>`
        )
      }
    ],
    diagram: "Sender (ESP)                         Receiver (Gmail / Outlook.com)\n MAIL FROM: bounce.example.com  --->  SPF: is the sending IP in bounce.example.com's SPF?\n DKIM-Signature d=example.com   --->  DKIM: key at s1._domainkey.example.com verifies?\n From: news@example.com         --->  DMARC (_dmarc.example.com):\n                                        SPF or DKIM pass AND aligned with From:?\n                                        no -> p=none | quarantine | reject\n                                        daily aggregate report -> rua\n Inbound: MTA-STS policy (mode: enforce) -> TLS to MX required; failures -> TLS-RPT",
    handsOn: [
      { cmd: "for r in 'MX google.com' 'TXT google.com' 'TXT _dmarc.google.com' 'TXT _mta-sts.google.com' 'TXT _smtp._tls.google.com'; do echo \"== $r\"; dig +short $r; done",
        what: t("Read a large sender's full mail DNS: MX, SPF, DMARC policy, MTA-STS and TLS-RPT.", "קרא את כל ה-DNS של המייל אצל שולח גדול: MX, SPF, מדיניות DMARC, MTA-STS ו-TLS-RPT.") },
      { cmd: "dig +short TXT _spf.google.com; dig +short TXT _netblocks.google.com",
        what: t("Follow SPF includes by hand and count the DNS lookups each one costs against the limit of 10.", "עקוב ידנית אחרי includes של SPF וספור כמה שאילתות DNS כל אחד עולה מתוך המגבלה של 10.") },
      { cmd: "curl -s https://mta-sts.google.com/.well-known/mta-sts.txt",
        what: t("Fetch a real MTA-STS policy file: mode, allowed MX hosts and max_age.", "שלוף קובץ policy אמיתי של MTA-STS: mode, ה-MX hosts המורשים ו-max_age.") },
      { cmd: "dig +short MX example.com; dig +short TXT example.com; dig +short TXT _dmarc.example.com",
        what: t("Look at how a domain that sends no mail is locked down: null MX, 'v=spf1 -all' and a reject DMARC policy (if one is published).", "תראה איך נועלים דומיין שלא שולח מייל: null MX, 'v=spf1 -all' ומדיניות DMARC של reject (אם היא מפורסמת).") }
    ],
    mnemonic: t(
      "\"SPF says who, DKIM signs what, DMARC aligns and decides - none, watch, quarantine, reject. Parked? -all, null MX, reject.\"",
      "\"SPF אומר מי, DKIM חותם על מה, DMARC מיישר ומחליט - none, מסתכלים, quarantine, reject. דומיין חונה? -all, null MX, reject.\""
    ),
    pitfalls: [
      t("Adding a second SPF record for a new provider instead of editing the existing one - two v=spf1 records is a permerror and SPF fails for everything.", "להוסיף רשומת SPF שנייה לספק חדש במקום לערוך את הקיימת - שתי רשומות v=spf1 זה permerror, ו-SPF נכשל לכל המייל."),
      t("Jumping straight to p=reject without reading rua reports: the billing system or the HR tool that sends as your domain stops delivering invoices and offers.", "לקפוץ ישר ל-p=reject בלי לקרוא את דוחות ה-rua: מערכת החיוב או כלי ה-HR ששולחים בשם הדומיין שלך מפסיקים למסור חשבוניות והצעות."),
      t("Relying on the ESP's default DKIM (d=provider.com): DKIM passes but DMARC fails, because it isn't aligned with your From: domain.", "לסמוך על ה-DKIM ברירת המחדל של ה-ESP (d=provider.com): DKIM עובר אבל DMARC נכשל, כי הוא לא מיושר עם הדומיין שב-From: שלך."),
      t("Leaving parked domains without SPF, DMARC or null MX - they get used for phishing in your brand's name and you never see it.", "להשאיר דומיינים חונים בלי SPF, DMARC או null MX - משתמשים בהם ל-phishing בשם המותג שלך ואתה אף פעם לא רואה את זה.")
    ],
    interview: [
      { q: t("Marketing wants to move from p=none to p=reject next week. What do you check first?", "ה-marketing רוצים לעבור מ-p=none ל-p=reject בשבוע הבא. מה אתה בודק קודם?"),
        a: t("The aggregate reports for the last few weeks: every source IP sending as our domain, and whether each passes aligned DKIM or SPF. Unknown sources are either forgotten legitimate tools (give them branded DKIM) or spoofers (good, reject will stop them). I'd go via quarantine, keep watching reports and complaint rates, set sp= deliberately, and only then reject.", "את דוחות ה-aggregate של השבועות האחרונים: כל IP מקור ששולח בשם הדומיין שלנו, והאם כל אחד עובר DKIM או SPF מיושר. מקורות לא מוכרים הם או כלים לגיטימיים שנשכחו (נותנים להם DKIM ממותג) או מזייפים (מצוין, ה-reject יעצור אותם). הייתי עובר דרך quarantine, ממשיך לעקוב אחרי הדוחות ושיעור התלונות, מגדיר sp= בכוונה, ורק אז reject.") },
      { q: t("Why can mail pass SPF and DKIM and still fail DMARC?", "איך מייל יכול לעבור SPF ו-DKIM ועדיין להיכשל ב-DMARC?"),
        a: t("Because DMARC requires alignment: the domain that passed must match the visible From: domain (same organizational domain in relaxed mode). An ESP using its own bounce domain for SPF and signing with d=esp.com passes both checks for esp.com, but neither is aligned with From: example.com.", "כי DMARC דורש alignment: הדומיין שעבר חייב להתאים לדומיין שב-From: הגלוי (אותו organizational domain במצב relaxed). ESP שמשתמש בדומיין bounces משלו ל-SPF וחותם עם d=esp.com עובר את שתי הבדיקות עבור esp.com, אבל אף אחת מהן לא מיושרת עם From: example.com.") }
    ],
    quiz: [
      { q: t("Your SPF record has 6 include: terms and evaluation hits 13 DNS lookups. What happens?", "ברשומת ה-SPF שלך יש 6 מנגנוני include:, וההערכה מגיעה ל-13 שאילתות DNS. מה קורה?"),
        options: [ t("Only the last 3 includes are ignored", "רק 3 ה-includes האחרונים נשמטים"), t("SPF returns permerror and fails for all your mail", "SPF מחזיר permerror ונכשל לכל המייל שלך"), t("Receivers cache the extra lookups", "הצדדים המקבלים שומרים את השאילתות העודפות ב-cache"), t("Nothing, the limit applies only to -all", "כלום, המגבלה חלה רק על -all") ],
        answer: 1,
        explain: t("RFC 7208 caps evaluation at 10 DNS-querying terms (includes count recursively). Over the limit is a permanent error, not a partial result.", "RFC 7208 מגביל את ההערכה ל-10 מנגנונים ששואלים DNS (includes נספרים רקורסיבית). מעבר למגבלה זו שגיאה קבועה, לא תוצאה חלקית.") },
      { q: t("From: news@example.com is DKIM-signed with d=mail.example.com, and DMARC has adkim=s. Does DKIM count for DMARC?", "ה-From: הוא news@example.com, החתימה היא DKIM עם d=mail.example.com, וב-DMARC מוגדר adkim=s. האם DKIM נחשב ל-DMARC?"),
        options: [ t("Yes, any subdomain is aligned", "כן, כל subdomain מיושר"), t("Only if SPF also passes", "רק אם גם SPF עובר"), t("No, strict alignment needs an exact domain match", "לא, alignment מסוג strict דורש התאמה מדויקת של הדומיין"), t("Yes, if the key is 2048-bit", "כן, אם המפתח הוא 2048-bit") ],
        answer: 2,
        explain: t("Relaxed alignment accepts the same organizational domain; strict (adkim=s) requires d= to equal the From: domain exactly.", "alignment מסוג relaxed מקבל את אותו organizational domain; strict (adkim=s) דורש ש-d= יהיה בדיוק הדומיין שב-From:.") },
      { q: t("Which record tells the world a domain accepts no email at all?", "איזו רשומה אומרת לעולם שדומיין לא מקבל מייל בכלל?"),
        options: [ t("MX 0 . (null MX, RFC 7505)", "MX 0 . (null MX, לפי RFC 7505)"), t("v=spf1 -all", "v=spf1 -all"), t("p=reject", "p=reject"), t("Deleting all MX records", "מחיקת כל רשומות ה-MX") ],
        answer: 0,
        explain: t("With no MX, senders fall back to the A record. A null MX explicitly says 'no mail here'. SPF -all and DMARC reject cover the sending side.", "בלי MX, שולחים נופלים לרשומת ה-A. null MX אומר במפורש 'אין כאן מייל'. SPF -all ו-DMARC reject מכסים את צד השליחה.") },
      { q: t("Since May 2025, what happens to bulk mail to Outlook.com that lacks SPF, DKIM and DMARC?", "מאז מאי 2025, מה קורה ל-bulk mail ל-Outlook.com בלי SPF, DKIM ו-DMARC?"),
        options: [ t("It is delivered with a warning banner", "הוא נמסר עם באנר אזהרה"), t("It is delayed 24 hours", "הוא מתעכב 24 שעות"), t("Nothing changes for Outlook.com", "שום דבר לא משתנה ב-Outlook.com"), t("It can be rejected with 550 5.7.515", "הוא יכול להידחות עם 550 5.7.515") ],
        answer: 3,
        explain: t("Microsoft applies bulk-sender authentication rules to its consumer domains and rejects non-compliant mail with 550 5.7.515.", "Microsoft מחילים כללי אימות ל-bulk senders על הדומיינים הצרכניים שלהם, ודוחים מייל שלא עומד בהם עם 550 5.7.515.") }
    ],
    related: ["pr-email-sms", "net-dns-operations", "dns-records-resolution-lab", "domains-registrar-dns-hosting", "tls-certs-acme-caa", "email-sending-infra"]
  });

  /* ------------------------------------------------ glossary */
  G.push({ term: "Registrar", track: "networking", lesson: "domains-registrar-dns-hosting",
    def: t("The company you buy a domain from. It holds your contract and renewals and writes your NS and DS records into the registry over EPP; not the same as your DNS host.", "החברה שממנה קונים דומיין. היא מחזיקה את החוזה והחידושים, וכותבת את רשומות ה-NS וה-DS שלך ב-registry דרך EPP; זה לא אותו דבר כמו ה-DNS host שלך.") });
  G.push({ term: "DS record", track: "networking", lesson: "domains-registrar-dns-hosting", aliases: ["DS records", "Delegation Signer"],
    def: t("Delegation Signer: a hash of a zone's DNSSEC key published in the parent zone. If no DS matches a DNSKEY the zone serves, validating resolvers return SERVFAIL.", "רשומת Delegation Signer: hash של מפתח ה-DNSSEC של zone שמתפרסם ב-zone של ה-parent. אם אף DS לא תואם ל-DNSKEY שה-zone מגיש, resolvers שמאמתים מחזירים SERVFAIL.") });
  G.push({ term: "Auth code", track: "networking", lesson: "domains-registrar-dns-hosting", aliases: ["EPP code", "Transfer Authorization Code", "TAC"],
    def: t("The secret (EPP authInfo, now called Transfer Authorization Code) that the losing registrar gives the registrant to approve moving a domain to another registrar.", "הסוד (ה-authInfo של EPP, שהשם החדש שלו הוא Transfer Authorization Code) שה-registrar הנוכחי נותן ל-registrant כדי לאשר העברה של דומיין ל-registrar אחר.") });
  G.push({ term: "RDAP", track: "networking", lesson: "domains-registrar-dns-hosting",
    def: t("Registration Data Access Protocol: the JSON-over-HTTPS successor of WHOIS for domain status, dates, nameservers and DNSSEC; authoritative for gTLDs since January 2025.", "פרוטוקול גישה לנתוני רישום (Registration Data Access Protocol): היורש של WHOIS, ב-JSON מעל HTTPS, לסטטוס דומיין, תאריכים, nameservers ו-DNSSEC; המקור הסמכותי ל-gTLDs מאז ינואר 2025.") });
  G.push({ term: "Redemption Grace Period", track: "networking", lesson: "domains-registrar-dns-hosting", aliases: ["RGP"],
    def: t("A 30-day window after an expired gTLD domain is deleted when the registrant can still restore it for a fee; then 5 days of pending delete and release.", "חלון של 30 יום אחרי שדומיין gTLD שפג נמחק, שבו ה-registrant עדיין יכול לשחזר אותו בתשלום; אחריו 5 ימים של pending delete ושחרור.") });
  G.push({ term: "ARI", track: "networking", lesson: "tls-certs-acme-caa", aliases: ["ACME Renewal Information"],
    def: t("ACME Renewal Information (RFC 9773): the CA tells each client a suggested renewal window per certificate, and can move it earlier, e.g. before a mass revocation.", "מנגנון ACME Renewal Information (RFC 9773): ה-CA אומר לכל client מה חלון החידוש המומלץ לכל תעודה, ויכול להקדים אותו, למשל לפני ביטול המוני.") });
  G.push({ term: "MTA-STS", track: "networking", lesson: "email-dns-spf-dkim-dmarc",
    def: t("RFC 8461: a DNS TXT record plus an HTTPS policy file that tell sending mail servers to always use TLS with a valid certificate to your MX hosts.", "תקן RFC 8461: רשומת TXT ב-DNS ועוד קובץ policy ב-HTTPS, שאומרים לשרתי מייל שולחים להשתמש תמיד ב-TLS עם תעודה תקפה מול ה-MX hosts שלך.") });
  G.push({ term: "Null MX", track: "networking", lesson: "email-dns-spf-dkim-dmarc",
    def: t("RFC 7505: the record 'MX 0 .' declaring that a domain accepts no email, so senders fail fast instead of falling back to the A record.", "לפי RFC 7505, הרשומה 'MX 0 .' מצהירה שדומיין לא מקבל מייל, כך ששולחים נכשלים מהר במקום ליפול לרשומת ה-A.") });

  /* ------------------------------------------------ scenario */
  INFRA.scenarios.push({
    id: "dnssec-ds-mismatch-outage",
    icon: "🔐",
    title: t("After the DNS move: works for us, SERVFAIL for half the customers", "אחרי מעבר ה-DNS: אצלנו עובד, ולחצי מהלקוחות SERVFAIL"),
    start: "s1",
    steps: {
      s1: {
        text: t("Monday 09:20. On Friday evening the team moved shop.example's DNS hosting from the old provider to a new one and switched the NS set at the registrar. The office network loads the site fine. Support has 140 tickets: 'site not found'. Synthetic checks from three regions: two red, one green.",
                "יום שני, 09:20. ביום שישי בערב הצוות העביר את ה-DNS hosting של shop.example מהספק הישן לספק חדש, והחליף את סט ה-NS אצל ה-registrar. מרשת המשרד האתר נטען כרגיל. בתמיכה יש 140 tickets של 'site not found'. ה-synthetic checks משלושה regions: שניים אדומים, אחד ירוק."),
        data: `$ dig shop.example @10.0.0.2 +short          # office resolver
203.0.113.40
$ dig shop.example @8.8.8.8 | grep status
;; ->>HEADER<<- opcode: QUERY, status: SERVFAIL, id: 4113
$ dig shop.example @1.1.1.1 | grep -A2 status
;; ->>HEADER<<- opcode: QUERY, status: SERVFAIL, id: 52210
; EDE: 9 (DNSKEY Missing): (no SEP matching the DS found for shop.example.)`,
        choices: [
          { label: t("Repeat the public-resolver query with +cd (checking disabled) and compare", "לחזור על השאילתה ל-resolver הציבורי עם הדגל +cd, שמבטל את בדיקת ה-DNSSEC, ולהשוות"), next: "s2", score: 10,
            feedback: t("Good: +cd separates 'the data is missing' from 'the data fails validation'. And Cloudflare's Extended DNS Error already hints at DNSSEC.", "טוב: +cd מפריד בין 'המידע חסר' לבין 'המידע נכשל ב-validation'. וה-Extended DNS Error של Cloudflare כבר רומז על DNSSEC.") },
          { label: t("Purge the CDN cache and restart the origin", "לרוקן את ה-cache של ה-CDN ולעשות restart ל-origin"), next: "s1", score: 0,
            feedback: t("The failure is before any HTTP request: the name doesn't resolve. The CDN never sees these users.", "הכשל קורה לפני כל בקשת HTTP: השם לא נפתר. ה-CDN אף פעם לא רואה את המשתמשים האלה.") },
          { label: t("Switch the NS back to the old provider right away", "להחזיר מיד את ה-NS לספק הישן"), next: "s1", score: 2,
            feedback: t("Without a diagnosis you may make it worse: resolvers that already cached the new NS set (48 h at the parent) keep failing, and you'd have two moves to untangle.", "בלי אבחנה אתה עלול להחמיר: resolvers שכבר שמרו את סט ה-NS החדש (48 שעות אצל ה-parent) ממשיכים להיכשל, ויהיו לך שני מעברים לפרום.") }
        ]
      },
      s2: {
        text: t("09:31. With +cd the public resolvers return the right IP. So the records exist and only validation fails. You check what the .com parent publishes and what the new provider serves.",
                "09:31. עם +cd ה-resolvers הציבוריים מחזירים את ה-IP הנכון. כלומר הרשומות קיימות, ורק ה-validation נכשל. אתה בודק מה ה-parent של .com מפרסם ומה הספק החדש מגיש."),
        data: `$ dig +cd shop.example @8.8.8.8 +short
203.0.113.40
$ dig +norec DS shop.example @a.gtld-servers.net +short
31589 13 2 4D3F9A1C0E...            # key tag 31589 = the OLD provider's KSK
$ dig DNSKEY shop.example @ns1.newdns.example +short
(empty - the new provider is not signing the zone)
$ delv @8.8.8.8 shop.example A
;; resolution failed: SERVFAIL`,
        choices: [
          { label: t("Remove the stale DS at the registrar now", "להסיר עכשיו את ה-DS הישן אצל ה-registrar"), next: "s3", score: 10,
            feedback: t("Correct. The parent promises a signed zone that no longer exists. Removing the DS makes the zone 'insecure' (unsigned) - which validators accept.", "נכון. ה-parent מבטיח zone חתום שכבר לא קיים. הסרת ה-DS הופכת את ה-zone ל-'insecure' (לא חתום) - ו-validators מקבלים את זה.") },
          { label: t("Turn on DNSSEC at the new provider and add its DS next to the old one", "להפעיל DNSSEC אצל הספק החדש ולהוסיף את ה-DS שלו לצד הישן"), next: "s3", score: 5,
            feedback: t("It would also work once caches refresh, but it adds a second change under pressure (new keys, new DS) and you still wait out the cached DS set. Get to a known-good state first, re-sign calmly later.", "גם זה יעבוד כשה-caches יתרעננו, אבל זה מוסיף שינוי שני תחת לחץ (מפתחות חדשים, DS חדש), ועדיין צריך לחכות שסט ה-DS השמור יפוג. קודם מגיעים למצב תקין וידוע, ואחר כך חותמים מחדש בנחת.") },
          { label: t("Ask the new provider to import the old provider's private keys", "לבקש מהספק החדש לייבא את המפתחות הפרטיים של הספק הישן"), next: "s2", score: 0,
            feedback: t("Managed providers don't export private keys, and this would take days. The fix is at the registrar.", "ספקים מנוהלים לא מייצאים מפתחות פרטיים, וזה ייקח ימים. התיקון נמצא אצל ה-registrar.") }
        ]
      },
      s3: {
        text: t("09:52. The DS is gone from the .com servers. But 8.8.8.8 still returns SERVFAIL for many queries, and tickets keep coming.",
                "09:52. ה-DS נעלם משרתי .com. אבל 8.8.8.8 עדיין מחזיר SERVFAIL להרבה שאילתות, וה-tickets ממשיכים להגיע."),
        data: `$ dig +norec DS shop.example @a.gtld-servers.net +short
(empty)
$ dig DS shop.example @8.8.8.8 +noall +answer
shop.example.   71842   IN   DS   31589 13 2 4D3F9A1C0E...    # cached, ~20 h left
$ dig shop.example @9.9.9.9 | grep status
;; ->>HEADER<<- opcode: QUERY, status: NOERROR`,
        choices: [
          { label: t("Use the public resolvers' cache-flush pages for shop.example, post a status update, and let other ISPs' caches expire", "להשתמש בדפי ה-cache flush של ה-resolvers הציבוריים עבור shop.example, לפרסם עדכון סטטוס, ולתת ל-caches של ספקים אחרים לפוג"), next: "s4", score: 10,
            feedback: t("Right. Google Public DNS and Cloudflare 1.1.1.1 both offer a public 'purge cache' page per name. Other resolvers follow within the DS TTL (24 h for .com).", "נכון. ל-Google Public DNS ול-Cloudflare 1.1.1.1 יש דף ציבורי של 'purge cache' לכל שם. resolvers אחרים יתעדכנו בתוך ה-DS TTL (24 שעות אצל .com).") },
          { label: t("Put the DS back - removing it didn't help", "להחזיר את ה-DS - ההסרה לא עזרה"), next: "s3", score: 0,
            feedback: t("It did help - Quad9 already answers NOERROR. 8.8.8.8 is serving a cached DS with 20 hours left. Re-adding it would restart the outage everywhere.", "היא עזרה - Quad9 כבר עונה NOERROR. 8.8.8.8 מגיש DS שמור עם 20 שעות שנותרו. להחזיר אותו יתחיל את התקלה מחדש בכל מקום.") },
          { label: t("Lower the TTL of the A record to 60", "להוריד את ה-TTL של רשומת ה-A ל-60"), next: "s3", score: 0,
            feedback: t("The problem is the cached DS at the resolver, owned by the parent's TTL, not your A record's TTL.", "הבעיה היא ה-DS השמור אצל ה-resolver, שתלוי ב-TTL של ה-parent, לא ב-TTL של רשומת ה-A שלך.") }
        ]
      },
      s4: {
        text: t("11:15. Errors are back to baseline; the last ISP caches clear overnight. On Wednesday you want DNSSEC back on. What order do you follow?",
                "11:15. השגיאות חזרו לרמה הרגילה; ה-caches האחרונים של ספקי האינטרנט יתנקו במשך הלילה. ביום רביעי אתה רוצה להחזיר את DNSSEC. באיזה סדר אתה עובד?"),
        data: `# target state
$ dig DNSKEY shop.example @ns1.newdns.example +short   # KSK (257) + ZSK (256) on every NS
$ dig +norec DS shop.example @a.gtld-servers.net +short   # DS matching the new KSK
$ delv @1.1.1.1 shop.example A
; fully validated`,
        choices: [
          { label: t("Enable signing at the new provider, confirm DNSKEY and RRSIGs on every nameserver, add the provider's DS at the registrar, verify with delv and a validating resolver, and alert on DS/DNSKEY mismatch", "להפעיל חתימה אצל הספק החדש, לוודא DNSKEY ו-RRSIGs בכל nameserver, להוסיף את ה-DS של הספק אצל ה-registrar, לאמת עם delv ועם resolver שמאמת, ולהגדיר התראה על אי-התאמה בין DS ל-DNSKEY"), next: "win", score: 10,
            feedback: t("Sign first, DS last - a DS must never point at keys the zone doesn't serve. And add the DS-removal step to the migration runbook.", "קודם חותמים, ה-DS אחרון - DS אף פעם לא צריך להצביע על מפתחות שה-zone לא מגיש. ותוסיף את שלב הסרת ה-DS ל-runbook של המיגרציה.") },
          { label: t("Add the new DS at the registrar first, then enable signing when someone has time", "להוסיף קודם את ה-DS החדש אצל ה-registrar, ולהפעיל חתימה כשמישהו יתפנה"), next: "lose", score: 0,
            feedback: t("That is Friday's outage again: a DS that matches no served DNSKEY.", "זו בדיוק התקלה של יום שישי שוב: DS שלא תואם לשום DNSKEY שמוגש.") },
          { label: t("Never use DNSSEC again and delete the monitoring", "לא להשתמש יותר ב-DNSSEC בכלל ולמחוק את הניטור"), next: "lose", score: 2,
            feedback: t("A valid choice for some teams, but deleting the monitoring isn't - and CAs now validate DNSSEC on CAA lookups, so understanding it still matters.", "בחירה לגיטימית לחלק מהצוותים, אבל למחוק את הניטור זה לא - ו-CAs מאמתים היום DNSSEC בשאילתות CAA, אז להבין את זה עדיין חשוב.") }
        ]
      },
      win: { text: t("Wednesday: DNSViz shows a clean chain, delv says 'fully validated', and the migration runbook now starts with 'DS out, wait 24 h' and ends with 'sign, then DS in'. Total customer impact: about 2.5 hours for validating users, most of it before anyone looked.", "יום רביעי: DNSViz מראה שרשרת נקייה, delv אומר 'fully validated', וה-runbook של המיגרציה מתחיל עכשיו ב-'DS החוצה, לחכות 24 שעות' ונגמר ב-'לחתום, ואז DS פנימה'. סך ההשפעה על לקוחות: בערך שעתיים וחצי למשתמשים מאחורי resolvers שמאמתים, רובן לפני שמישהו הסתכל."), end: "win" },
      lose: { text: t("Two months later the next DNS change hits the same mismatch, and this time it also blocks certificate renewals, because the CA's CAA lookup now fails DNSSEC validation.", "חודשיים אחר כך השינוי הבא ב-DNS נתקל באותה אי-התאמה, והפעם הוא חוסם גם חידושי תעודות, כי שאילתת ה-CAA של ה-CA נכשלת עכשיו ב-validation של DNSSEC."), end: "lose" }
    },
    lessons: ["domains-registrar-dns-hosting", "net-dns-operations", "tls-certs-acme-caa"]
  });
})();
