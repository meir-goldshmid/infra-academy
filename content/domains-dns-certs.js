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
    intro: {
      en: `<p>Your company decides to move its DNS from one provider to another. You export the records, import them on the other side, and change the nameservers. In the office everything works. An hour later support writes that some customers can't open the site, while others are fine, and an outside consultant asks: "Did you take care of the DS record?"</p>
<p>Moving a domain is confusing because "the domain" isn't one thing. Four companies may hold four parts of it, each part has its own cache time, and one of them, the DS record, can make a correct answer look like a forgery.</p>
<p>We'll first find out who owns what, then read the state of a domain, move its DNS, move its registrar, and handle DNSSEC in the right order. By the end you'll be able to plan such a move so that nobody notices it, and explain what happened to those customers.</p>`,
      he: `<p>החברה שלך מחליטה להעביר את ה-DNS מספק אחד לאחר. אתה מייצא את הרשומות, מייבא אותן בצד השני, ומחליף את ה-nameservers. במשרד הכול עובד. שעה אחר כך התמיכה כותבת שחלק מהלקוחות לא מצליחים לפתוח את האתר, ואצל אחרים הכול תקין, ויועץ חיצוני שואל: "טיפלתם ברשומת ה-DS?"</p>
<p>העברה של דומיין מבלבלת כי "הדומיין" הוא לא דבר אחד. ארבע חברות יכולות להחזיק ארבעה חלקים שלו, לכל חלק יש זמן cache משלו, ואחד מהם, רשומת ה-DS, יכול לגרום לתשובה נכונה להיראות כמו זיוף.</p>
<p>קודם נברר מי מחזיק מה, ואז נקרא את המצב של דומיין, נעביר את ה-DNS שלו, נעביר את ה-registrar, ונטפל ב-DNSSEC בסדר הנכון. בסוף תוכל לתכנן העברה כזו בלי שאף אחד ירגיש, ולהסביר מה קרה ללקוחות האלה.</p>`
    },
    analogy: t(
      "A domain is like a car. The registry is the national vehicle licensing office that keeps the one official record, the registrar is the dealer who files the paperwork for you, the DNS host is the GPS service that tells people where the car is parked, and the web host is the parking lot. You can switch dealers without moving the car, and switch parking lots without changing dealers - but if you switch the GPS service while the licensing office still lists the old GPS's security seal (the DS record), careful drivers refuse to trust any directions at all.",
      "דומיין הוא כמו רכב. ה-registry הוא משרד הרישוי שמחזיק את הרישום הרשמי היחיד, ה-registrar הוא הסוכנות שמגישה בשבילך את הניירת, ה-DNS host הוא שירות הניווט שאומר לאנשים איפה הרכב חונה, וה-web host הוא החניון. אפשר להחליף סוכנות בלי להזיז את הרכב, ואפשר להחליף חניון בלי להחליף סוכנות - אבל אם מחליפים את שירות הניווט בזמן שמשרד הרישוי עדיין רושם את חותם האבטחה של השירות הישן (רשומת ה-DS), נהגים זהירים מסרבים לסמוך על שום הוראת נסיעה."
    ),
    sections: [
      {
        h: t("Four companies, one name: who owns what", "ארבע חברות, שם אחד: מי מחזיק מה"),
        body: t(
`<p>Most of the confusion around "the domain is broken" comes from mixing up who owns what. Each layer can be a different company, and the change you need is made in exactly one of them. In the table, the last column is the useful one: it tells you where to log in.</p>
<table><tr><th>Player</th><th>Examples</th><th>Owns</th><th>You change here</th></tr>
<tr><td>Registry</td><td>Verisign (.com/.net), ISOC-IL (.il), Nominet (.uk), Google Registry (.dev/.app)</td><td>The TLD zone and the authoritative registration database</td><td>Nothing directly - only through a registrar</td></tr>
<tr><td>Registrar</td><td>Cloudflare Registrar, Route 53 Domains, Namecheap, GoDaddy, Gandi</td><td>Your contract, contacts, renewals, lock statuses</td><td>NS set, DS records, auto-renew, transfer lock, auth code</td></tr>
<tr><td>DNS host</td><td>Route 53, Cloudflare DNS, Azure DNS, Cloud DNS, NS1</td><td>The zone file: every A, CNAME, MX, TXT record</td><td>Records, TTLs, DNSSEC signing</td></tr>
<tr><td>Web host</td><td>GitHub Pages, S3 + CloudFront, a load balancer</td><td>The content and the TLS certificate</td><td>Custom-domain setting, certificate</td></tr></table>
<p>The registry runs the whole TLD, such as <code>.com</code>, and you never talk to it directly. The registrar talks to it for you, over a protocol called <strong>EPP</strong> (RFC 5730). Of all your DNS data, only the NS and DS records live <em>in the parent zone</em>, at the registry. Everything else lives at your DNS host.</p>
<p>That split is the key to this whole lesson, so see it for yourself. The first command asks the <code>.com</code> servers which nameservers they publish. The second reads the registration data:</p>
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
<p>The number 172800 is the TTL of the NS records in seconds, which is 48 hours. Remember it, because it will decide how long a move takes. The second answer comes from <strong>RDAP</strong>, the JSON successor of WHOIS. It shows a transfer lock, the expiry date, and that DNSSEC is on.</p>
<blockquote>💡 Real world: for gTLDs, ICANN made <strong>RDAP</strong> the authoritative lookup in January 2025, and registrars no longer have to run port-43 WHOIS. Contact data is redacted for privacy almost everywhere, so RDAP is for status, dates, nameservers and DNSSEC, not for finding the owner. ccTLDs (.il, .de, .uk) follow their own registry's rules and may still run WHOIS only.</blockquote>
<p>One of those fields, <code>status</code>, is the first thing to read when a domain misbehaves. What can it say?</p>`,
`<p>רוב הבלבול סביב "הדומיין שבור" מגיע מערבוב של מי מחזיק מה. כל שכבה יכולה להיות חברה אחרת, והשינוי שאתה צריך נעשה בדיוק באחת מהן. בטבלה, העמודה השימושית היא האחרונה: היא אומרת לך לאן להתחבר.</p>
<table><tr><th>שחקן</th><th>דוגמאות</th><th>מחזיק את</th><th>מה משנים אצלו</th></tr>
<tr><td>Registry</td><td>Verisign (.com/.net), ISOC-IL (.il), Nominet (.uk), Google Registry (.dev/.app)</td><td>ה-zone של ה-TLD ומסד הנתונים הרשמי של הרישומים</td><td>שום דבר ישירות - רק דרך registrar</td></tr>
<tr><td>Registrar</td><td>Cloudflare Registrar, Route 53 Domains, Namecheap, GoDaddy, Gandi</td><td>החוזה, אנשי הקשר, החידושים, סטטוסי הנעילה</td><td>סט ה-NS, רשומות DS, auto-renew, נעילת העברה, auth code</td></tr>
<tr><td>DNS host</td><td>Route 53, Cloudflare DNS, Azure DNS, Cloud DNS, NS1</td><td>קובץ ה-zone: כל רשומת A, CNAME, MX, TXT</td><td>רשומות, TTLs, חתימת DNSSEC</td></tr>
<tr><td>Web host</td><td>GitHub Pages, S3 + CloudFront, load balancer</td><td>התוכן ותעודת ה-TLS</td><td>הגדרת custom domain, תעודה</td></tr></table>
<p>ה-registry מפעיל את כל ה-TLD, למשל את <code>.com</code>, ואתה אף פעם לא מדבר איתו ישירות. ה-registrar מדבר איתו בשבילך, בפרוטוקול שנקרא <strong>EPP</strong> (לפי RFC 5730). מכל נתוני ה-DNS שלך, רק רשומות ה-NS וה-DS יושבות <em>ב-zone של ה-parent</em>, אצל ה-registry. כל השאר יושב אצל ה-DNS host.</p>
<p>החלוקה הזו היא המפתח לכל השיעור, אז ראה אותה במו עיניך. הפקודה הראשונה שואלת את השרתים של <code>.com</code> אילו nameservers הם מפרסמים. השנייה קוראת את נתוני הרישום:</p>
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
<p>המספר 172800 הוא ה-TTL של רשומות ה-NS בשניות, כלומר 48 שעות. זכור אותו, כי הוא יקבע כמה זמן לוקחת העברה. התשובה השנייה מגיעה מ-<strong>RDAP</strong>, היורש של WHOIS שעונה ב-JSON. רואים בה נעילת העברה, את תאריך התפוגה, וש-DNSSEC מופעל.</p>
<blockquote>💡 מהשטח: ב-gTLDs, ה-ICANN הפכו את <strong>RDAP</strong> למקור הסמכותי בינואר 2025, ו-registrars כבר לא חייבים להריץ WHOIS על פורט 43. פרטי אנשי הקשר מושחרים כמעט בכל מקום בגלל פרטיות, אז RDAP משמש לסטטוס, תאריכים, nameservers ו-DNSSEC, לא כדי למצוא מי הבעלים. ל-ccTLDs (כמו .il, .de, .uk) יש כללים של ה-registry שלהם, ויכול להיות שיש להם רק WHOIS.</blockquote>
<p>אחד השדות האלה, <code>status</code>, הוא הדבר הראשון שקוראים כשדומיין מתנהג מוזר. מה הוא יכול להגיד?</p>`
        )
      },
      {
        h: t("Reading a domain's status, and what happens when it expires", "לקרוא את הסטטוס של דומיין, ומה קורה כשהוא פג"),
        body: t(
`<p>The answer comes as EPP <strong>status codes</strong>. Here are the ones you'll meet, from harmless to lost. Pay attention to the third row, because it takes a site down without any change in your DNS:</p>
<table><tr><th>Status</th><th>Meaning</th></tr>
<tr><td><code>clientTransferProhibited</code></td><td>Registrar lock: transfers refused until you unlock</td></tr>
<tr><td><code>serverTransferProhibited</code> + <code>serverUpdateProhibited</code></td><td>Registry lock: changes need out-of-band verification with the registry</td></tr>
<tr><td><code>clientHold</code> / <code>serverHold</code></td><td>The domain is <strong>removed from the TLD zone</strong> - it stops resolving (unpaid, abuse, unverified contact email)</td></tr>
<tr><td><code>redemptionPeriod</code></td><td>Expired and deleted; restorable for a fee</td></tr>
<tr><td><code>pendingDelete</code></td><td>Five days from release; cannot be saved</td></tr></table>
<p>The last two rows belong to a domain that expired. For a gTLD this is the timeline (the exact grace periods vary by registry and registrar):</p>
<pre>expiry date ──► auto-renew grace (0-45 days, registrar's choice)
                 ERRP: registrar must interrupt DNS (often swaps NS to a parking page)
            ──► redemption grace period: 30 days, restore fee (often $80-$250)
            ──► pending delete: 5 days
            ──► released: drop-catchers register it within seconds</pre>
<p>So you have some weeks to notice, but the site breaks early on, because the registrar must interrupt DNS soon after the expiry. Saving the domain gets more expensive at each step, and at the end someone else takes it within seconds.</p>
<blockquote>⚠️ Production tip: "the site shows a parking page" with no deploy is almost always an expired domain under ICANN's ERRP, a policy that requires reminders about one month and one week before expiry and requires the registrar to break resolution after it. Turn on auto-renew, register critical names for several years, use a team mailbox (not one person) as the registrant contact, and alert on the RDAP expiration date 60 days out.</blockquote>
<p>The rules also depend on the ending of the name. <strong>gTLDs</strong> (.com, .net, .org, .dev) follow ICANN policy. <strong>ccTLDs</strong> (.il, .uk, .de, and also .io, which only looks generic) follow their national registry. Some of them need a local presence or a local entity, and .uk transfers with a registrar "tag" (IPS tag) instead of an auth code. One more surprise: <code>.dev</code>, <code>.app</code> and other Google TLDs are on the browsers' HSTS preload list, so they work only over HTTPS from day one.</p>
<p>Our domain is healthy and paid for. Now let's do what the company asked, and move its DNS.</p>`,
`<p>התשובה מגיעה בצורת <strong>קודי סטטוס</strong> של EPP. אלה הקודים שתפגוש, מהלא מזיק ועד לאבוד. שים לב לשורה השלישית, כי היא מפילה אתר בלי שום שינוי ב-DNS שלך:</p>
<table><tr><th>סטטוס</th><th>משמעות</th></tr>
<tr><td><code>clientTransferProhibited</code></td><td>נעילה של ה-registrar: העברות נדחות עד שמשחררים</td></tr>
<tr><td><code>serverTransferProhibited</code> + <code>serverUpdateProhibited</code></td><td>Registry lock: כל שינוי דורש אימות מחוץ לערוץ מול ה-registry</td></tr>
<tr><td><code>clientHold</code> / <code>serverHold</code></td><td>הדומיין <strong>הוסר מה-zone של ה-TLD</strong> - הוא מפסיק להיפתר (לא שולם, abuse, מייל איש קשר שלא אומת)</td></tr>
<tr><td><code>redemptionPeriod</code></td><td>פג ונמחק; אפשר לשחזר תמורת תשלום</td></tr>
<tr><td><code>pendingDelete</code></td><td>חמישה ימים לשחרור; אי אפשר להציל</td></tr></table>
<p>שתי השורות האחרונות שייכות לדומיין שפג. ב-gTLD זה ציר הזמן (האורך המדויק של תקופות החסד משתנה לפי registry ו-registrar):</p>
<pre>expiry date ──► auto-renew grace (0-45 days, registrar's choice)
                 ERRP: registrar must interrupt DNS (often swaps NS to a parking page)
            ──► redemption grace period: 30 days, restore fee (often $80-$250)
            ──► pending delete: 5 days
            ──► released: drop-catchers register it within seconds</pre>
<p>כלומר יש לך כמה שבועות לשים לב, אבל האתר נשבר מוקדם, כי ה-registrar חייב לשבור את ה-DNS זמן קצר אחרי התפוגה. בכל שלב יקר יותר להציל את הדומיין, ובסוף מישהו אחר לוקח אותו תוך שניות.</p>
<blockquote>⚠️ טיפ לפרודקשן: כשהאתר פתאום מראה דף חניה בלי שום deploy, כמעט תמיד מדובר בדומיין שפג תחת ה-ERRP של ICANN. המדיניות מחייבת לשלוח תזכורות בערך חודש ושבוע לפני התפוגה, ומחייבת את ה-registrar לשבור את ה-resolution אחריה. הפעל auto-renew, רשום שמות קריטיים לכמה שנים, שים תיבת מייל של צוות (לא של אדם אחד) כאיש הקשר של ה-registrant, והגדר התראה על תאריך התפוגה מ-RDAP שישים יום מראש.</blockquote>
<p>הכללים תלויים גם בסיומת של השם. <strong>gTLDs</strong> (.com, .net, .org, .dev) עובדים לפי מדיניות ICANN. <strong>ccTLDs</strong> (.il, .uk, .de, וגם .io, שרק נראה גנרי) עובדים לפי ה-registry הלאומי. חלקם דורשים נוכחות או ישות מקומית, ואצל .uk מעבירים דומיין עם "tag" של ה-registrar (שנקרא IPS tag) ולא עם auth code. ועוד הפתעה: <code>.dev</code>, <code>.app</code> ו-TLDs אחרים של Google נמצאים ברשימת ה-HSTS preload של הדפדפנים, אז הם עובדים רק ב-HTTPS כבר מהיום הראשון.</p>
<p>הדומיין שלנו בריא ומשולם. עכשיו נעשה את מה שהחברה ביקשה, ונעביר את ה-DNS שלו.</p>`
        )
      },
      {
        h: t("Moving the DNS host while everyone is watching", "להעביר DNS host בזמן שכולם גולשים"),
        body: t(
`<p>When you switch nameservers, the world doesn't switch with you. Every resolver holds the old NS set until its cached copy expires, up to 48 hours for <code>.com</code>, and that TTL isn't yours to lower because it lives in the parent zone. For a few days two providers answer for the same name.</p>
<p>So the trick isn't to be fast. It's to make sure that <strong>both give identical answers</strong> the whole time. Then it doesn't matter which one a resolver asks. The plan follows from that:</p>
<ol>
<li><strong>T-7 days: copy the zone.</strong> Export it (Route 53 <code>list-resource-record-sets</code>, Cloudflare BIND export, Azure <code>az network dns zone export</code>) and import it. Do <em>not</em> copy the apex NS and SOA, which belong to each provider. Re-create provider-only records by hand: Route 53 alias, Cloudflare proxied records, Azure alias records. Copy subdomain delegations (<code>NS</code> for <code>dev.example.com</code>) and every email record (MX, SPF, DKIM, DMARC).</li>
<li><strong>T-2 days: lower the NS TTL in the old zone</strong>, for example from 172800 to 3600. Some resolvers trust the child's NS record over the parent's.</li>
<li><strong>Compare</strong> both providers answer for answer with the script below, and fix every diff.</li>
<li><strong>T-0: change the NS set at the registrar.</strong> Freeze record changes, or make each change in both providers.</li>
<li><strong>T+48 h or more:</strong> traffic on the old provider drops to almost zero (watch its query logs). Only then delete the old zone.</li>
</ol>
<p>Step 3 is the one people skip. The script asks the old server and the new server the same questions and prints only the differences:</p>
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
<p>No output means that both sides agree on these names. The list is only as good as what you put in it, so build it from the export and not from memory.</p>
<blockquote>⚠️ Production tip: the most common migration casualty is email, not the website: a DKIM CNAME or the SPF TXT that nobody remembered. The second is the old zone deleted on day one: resolvers that still hold the old NS set get <code>REFUSED</code> or <code>SERVFAIL</code> for up to two days.</blockquote>
<p>That was the DNS host. Often the same project also wants to change the company that bills you for the name, and that's a different move.</p>`,
`<p>כשאתה מחליף nameservers, העולם לא מחליף יחד איתך. כל resolver מחזיק את סט ה-NS הישן עד שהעותק שלו ב-cache פג, עד 48 שעות אצל <code>.com</code>, ואת ה-TTL הזה אתה לא יכול להוריד כי הוא יושב ב-zone של ה-parent. במשך כמה ימים שני ספקים עונים על אותו שם.</p>
<p>לכן הטריק הוא לא להיות מהיר. הטריק הוא לדאוג <strong>ששני הספקים ייתנו תשובות זהות</strong> כל הזמן. ואז לא משנה את מי ה-resolver שואל. מכאן נגזרת התוכנית:</p>
<ol>
<li><strong>שבוע לפני: מעתיקים את ה-zone.</strong> עושים export (ב-Route 53 עם <code>list-resource-record-sets</code>, ב-Cloudflare עם export בפורמט BIND, ב-Azure עם <code>az network dns zone export</code>) ואז import. את ה-NS וה-SOA של ה-apex <em>לא</em> מעתיקים, הם שייכים לכל ספק. רשומות שקיימות רק אצל ספק מסוים יוצרים מחדש ידנית: alias של Route 53, רשומות proxied של Cloudflare, alias records של Azure. מעתיקים delegations של subdomains (רשומת <code>NS</code> ל-<code>dev.example.com</code>) וכל רשומת מייל (MX, SPF, DKIM, DMARC).</li>
<li><strong>יומיים לפני: מורידים את ה-NS TTL ב-zone הישן</strong>, למשל מ-172800 ל-3600. חלק מה-resolvers סומכים על רשומת ה-NS של ה-child יותר מאשר על זו של ה-parent.</li>
<li><strong>משווים</strong> את שני הספקים תשובה מול תשובה, עם הסקריפט שלמטה, ומתקנים כל הבדל.</li>
<li><strong>ביום המעבר: מחליפים את סט ה-NS אצל ה-registrar.</strong> מקפיאים שינויי רשומות, או עושים כל שינוי בשני הספקים.</li>
<li><strong>אחרי 48 שעות ויותר:</strong> התעבורה לספק הישן יורדת כמעט לאפס (הסתכל על ה-query logs שלו). רק אז מוחקים את ה-zone הישן.</li>
</ol>
<p>על צעד 3 אנשים מדלגים. הסקריפט שואל את השרת הישן ואת השרת החדש אותן שאלות, ומדפיס רק את ההבדלים:</p>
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
<p>אם אין פלט, שני הצדדים מסכימים על השמות האלה. הרשימה טובה רק כמו מה ששמת בה, אז בנה אותה מתוך ה-export ולא מהזיכרון.</p>
<blockquote>⚠️ טיפ לפרודקשן: הנפגע הנפוץ ביותר במיגרציה הוא המייל, לא האתר: CNAME של DKIM או TXT של SPF שאף אחד לא זכר. השני בתור הוא zone ישן שנמחק כבר ביום הראשון: resolvers שעדיין מחזיקים את סט ה-NS הישן מקבלים <code>REFUSED</code> או <code>SERVFAIL</code> עד יומיים.</blockquote>
<p>זה היה ה-DNS host. הרבה פעמים אותו פרויקט רוצה להחליף גם את החברה שגובה ממך על השם, וזו כבר העברה אחרת.</p>`
        )
      },
      {
        h: t("Moving the registrar: another week, another project", "להעביר registrar: שבוע אחר, פרויקט אחר"),
        body: t(
`<p>A registrar transfer changes who bills you and who can edit the NS and DS records. It doesn't need to change a single DNS answer. Do it in a different week from the DNS move, so that if something breaks you know which change did it.</p>
<ol>
<li>Check that the domain may move. Under the current ICANN Transfer Policy a registrar <em>may</em> deny a transfer in the first <strong>60 days</strong> after registration or after a previous transfer, and <em>must</em> deny it during a 60-day lock after a change of registrant (unless you opted out). Most registrars apply these locks. ICANN's Transfer Policy Review replaces them with a uniform <strong>30-day</strong> restriction once implemented, so check which rules your registrar applies today.</li>
<li>Make sure the registrant email works, then remove <code>clientTransferProhibited</code> at the losing registrar, the one you're leaving.</li>
<li>Get the <strong>auth code</strong> (EPP authInfo, being renamed <strong>TAC</strong>, Transfer Authorization Code) and enter it at the new registrar. A gTLD transfer adds one year to the expiry date.</li>
<li>The old registrar can approve at once, or let the transfer complete by itself after <strong>5 days</strong>.</li>
<li>Turn the lock and auto-renew back on at the new registrar, and confirm that the NS and DS at the registry did not change.</li>
</ol>
<p>For that last check, run these two commands before and after the transfer:</p>
<pre>$ dig +norec NS example.com @a.gtld-servers.net +short   # before and after: identical
$ dig +norec DS example.com @a.gtld-servers.net +short
2371 13 2 1F987CC6583E92DF0890718C42...</pre>
<p>The output must be the same both times. The second line is a DS record, and if yours is empty, the domain simply doesn't use DNSSEC.</p>
<blockquote>⚠️ Production tip: if the old registrar <strong>also hosted your DNS</strong> for free, the zone dies when the domain leaves. Move DNS hosting first (previous step), wait until it is stable, then transfer the registrar. Some registrars also reset NS to their own defaults on transfer-in, so read their docs before you click.</blockquote>
<p>If that DS line isn't empty, one more thing must happen in the right order. This is what the consultant was asking about.</p>`,
`<p>העברת registrar משנה מי מחייב אותך ומי יכול לערוך את רשומות ה-NS וה-DS. היא לא צריכה לשנות אף תשובת DNS. עשה אותה בשבוע אחר מהעברת ה-DNS, כדי שאם משהו נשבר תדע איזה שינוי גרם לזה.</p>
<ol>
<li>בודקים שמותר לדומיין לעבור. לפי ה-Transfer Policy הנוכחית של ICANN, registrar <em>רשאי</em> לסרב להעברה ב-<strong>60 הימים</strong> הראשונים אחרי רישום או אחרי העברה קודמת, והוא <em>חייב</em> לסרב בזמן נעילה של 60 יום אחרי החלפת registrant (אלא אם ביקשת opt-out). רוב ה-registrars מפעילים את הנעילות האלה. ה-Transfer Policy Review של ICANN מחליף אותן בהגבלה אחידה של <strong>30 יום</strong> כשהיא תיכנס לתוקף, אז בדוק אילו כללים ה-registrar שלך מפעיל היום.</li>
<li>מוודאים שהמייל של ה-registrant עובד, ואז מסירים את <code>clientTransferProhibited</code> אצל ה-registrar הישן, זה שעוזבים.</li>
<li>מוציאים את ה-<strong>auth code</strong> (ה-authInfo של EPP, שהשם החדש שלו הוא <strong>TAC</strong>, כלומר Transfer Authorization Code) ומזינים אותו אצל ה-registrar החדש. העברה ב-gTLD מוסיפה שנה לתאריך התפוגה.</li>
<li>ה-registrar הישן יכול לאשר מיד, או לתת להעברה להסתיים לבד אחרי <strong>5 ימים</strong>.</li>
<li>מפעילים מחדש נעילה ו-auto-renew אצל ה-registrar החדש, ומוודאים שה-NS וה-DS ב-registry לא השתנו.</li>
</ol>
<p>בשביל הבדיקה האחרונה, הרץ את שתי הפקודות האלה לפני ההעברה ואחריה:</p>
<pre>$ dig +norec NS example.com @a.gtld-servers.net +short   # before and after: identical
$ dig +norec DS example.com @a.gtld-servers.net +short
2371 13 2 1F987CC6583E92DF0890718C42...</pre>
<p>הפלט חייב להיות זהה בשתי הפעמים. השורה השנייה היא רשומת DS, ואם אצלך היא ריקה, הדומיין פשוט לא משתמש ב-DNSSEC.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם ה-registrar הישן <strong>גם אירח לך את ה-DNS</strong> בחינם, ה-zone מת ברגע שהדומיין עוזב. קודם מעבירים את ה-DNS hosting (השלב הקודם), מחכים שזה יתייצב, ורק אז מעבירים registrar. יש registrars שגם מאפסים את ה-NS לברירת המחדל שלהם בזמן העברה נכנסת, אז קרא את התיעוד שלהם לפני שאתה לוחץ.</blockquote>
<p>אם שורת ה-DS הזו לא ריקה, עוד דבר אחד חייב לקרות בסדר הנכון. על זה שאל היועץ.</p>`
        )
      },
      {
        h: t("The DS record: why some customers couldn't open the site", "רשומת ה-DS: למה חלק מהלקוחות לא הצליחו לפתוח את האתר"),
        body: t(
`<p>DNSSEC proves that an answer really came from the owner of the zone and wasn't changed on the way. It doesn't encrypt anything. It works as a chain. The root signs <code>.com</code>. <code>.com</code> publishes your <strong>DS</strong> record, which is a hash of your key-signing key. Your zone publishes the matching <strong>DNSKEY</strong> and signs every record set with an <strong>RRSIG</strong>. A validating resolver accepts your answers only if some DS at the parent matches some DNSKEY in your zone.</p>
<p>Now change the DNS provider. The new one signs with different keys, or doesn't sign at all, but the parent still holds the DS of the old one. Nothing matches, so every validating resolver returns <strong>SERVFAIL</strong>, while a resolver that doesn't validate answers as usual. That's the split from the opening story: "works for me, broken for customers on 8.8.8.8 and 1.1.1.1" is the fingerprint of a stale DS.</p>
<p>There are two safe orders. Option A gives up DNSSEC for a few days, and option B never does. Compare the first step of each:</p>
<table><tr><th>Step</th><th>Option A: go insecure briefly (simple)</th><th>Option B: multi-signer (no gap, RFC 8901)</th></tr>
<tr><td>1</td><td>Remove the DS at the registrar</td><td>Enable signing at the new provider; cross-import each provider's DNSKEY into the other's zone</td></tr>
<tr><td>2</td><td>Wait the parent DS TTL (86400 s for .com) and confirm it is gone</td><td>Add the new provider's DS next to the old one; wait the DS TTL</td></tr>
<tr><td>3</td><td>Switch NS; wait 48 h+</td><td>Switch NS; wait 48 h+</td></tr>
<tr><td>4</td><td>Enable signing at the new provider, confirm DNSKEY on every NS, then add its DS</td><td>Remove the old DS and old DNSKEYs</td></tr></table>
<p>In both, the old DS stops being a problem <em>before</em> the last step. Option B needs both providers to support importing foreign DNSKEYs, which many don't, so most teams choose option A. Some registries and registrars also accept <strong>CDS and CDNSKEY</strong> records (RFC 7344, RFC 8078), which let the DNS host update the DS by itself.</p>
<p>How do you prove that a failure is really DNSSEC and not a missing record? Ask the same question twice, the second time with checking turned off (<code>+cd</code>):</p>
<pre>$ dig +norec DS example.com @a.gtld-servers.net +short      # what the parent says
2371 13 2 1F987CC6...
$ dig DNSKEY example.com @ada.ns.cloudflare.com +short | head -2   # keys the new host serves
257 3 13 mdsswUyr3DPW132mOi8V9xESWE8jTo0d...
$ dig example.com @8.8.8.8 | grep status        # validating resolver
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: SERVFAIL
$ dig +cd example.com @8.8.8.8 | grep status    # same query, checking disabled
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NOERROR   # answer exists: it is a DNSSEC failure</pre>
<p>The parent's DS says key 2371, the last query shows that the answer exists, and only the validation fails. So the fix is at the registrar and not in the zone.</p>
<blockquote>💡 Real world: since 15 March 2026 (CA/Browser Forum ballot SC-085v2) public CAs must validate DNSSEC on their CAA and domain-validation lookups. A broken DS now also blocks certificate issuance and renewal, not just browsing.</blockquote>
<p>You can now move a domain safely. The last question is how to stop someone else from doing it for you.</p>`,
`<p>DNSSEC מוכיח שתשובה באמת הגיעה מבעל ה-zone ולא שונתה בדרך. הוא לא מצפין שום דבר. הוא עובד כמו שרשרת. ה-root חותם על <code>.com</code>. ה-<code>.com</code> מפרסם את רשומת ה-<strong>DS</strong> שלך, שהיא hash של ה-key-signing key שלך. ה-zone שלך מפרסם את ה-<strong>DNSKEY</strong> התואם, וחותם על כל קבוצת רשומות עם <strong>RRSIG</strong>. resolver שמאמת מקבל את התשובות שלך רק אם DS כלשהו אצל ה-parent תואם ל-DNSKEY כלשהו ב-zone שלך.</p>
<p>עכשיו מחליפים ספק DNS. החדש חותם עם מפתחות אחרים, או לא חותם בכלל, אבל ה-parent עדיין מחזיק את ה-DS של הישן. שום דבר לא תואם, ולכן כל resolver שמאמת מחזיר <strong>SERVFAIL</strong>, ו-resolver שלא מאמת עונה כרגיל. זה הפיצול מסיפור הפתיחה: "אצלי עובד, אצל לקוחות על 8.8.8.8 ועל 1.1.1.1 שבור" הוא טביעת האצבע של DS ישן.</p>
<p>יש שני סדרים בטוחים. אפשרות א' מוותרת על DNSSEC לכמה ימים, ואפשרות ב' לא מוותרת עליו אף פעם. השווה את הצעד הראשון של כל אחת:</p>
<table><tr><th>שלב</th><th>אפשרות א': בלי DNSSEC לזמן קצר (פשוט)</th><th>אפשרות ב': multi-signer (בלי פער, RFC 8901)</th></tr>
<tr><td>1</td><td>מסירים את ה-DS אצל ה-registrar</td><td>מפעילים חתימה אצל הספק החדש; כל ספק מייבא את ה-DNSKEY של השני ל-zone שלו</td></tr>
<tr><td>2</td><td>מחכים את ה-DS TTL של ה-parent (86400 שניות אצל .com) ומוודאים שה-DS נעלם</td><td>מוסיפים את ה-DS של הספק החדש לצד הישן; מחכים את ה-DS TTL</td></tr>
<tr><td>3</td><td>מחליפים NS; מחכים 48 שעות ויותר</td><td>מחליפים NS; מחכים 48 שעות ויותר</td></tr>
<tr><td>4</td><td>מפעילים חתימה אצל הספק החדש, מוודאים DNSKEY בכל NS, ורק אז מוסיפים את ה-DS שלו</td><td>מסירים את ה-DS הישן ואת ה-DNSKEYs הישנים</td></tr></table>
<p>בשתיהן ה-DS הישן מפסיק להיות בעיה <em>לפני</em> הצעד האחרון. אפשרות ב' דורשת ששני הספקים יתמכו בייבוא DNSKEYs זרים, והרבה לא תומכים, ולכן רוב הצוותים בוחרים באפשרות א'. חלק מה-registries וה-registrars מקבלים גם רשומות <strong>CDS ו-CDNSKEY</strong> (לפי RFC 7344 ו-RFC 8078), שמאפשרות ל-DNS host לעדכן את ה-DS לבד.</p>
<p>איך מוכיחים שכשל הוא באמת DNSSEC ולא רשומה חסרה? שואלים את אותה שאלה פעמיים, ובפעם השנייה מכבים את הבדיקה (הדגל <code>+cd</code>):</p>
<pre>$ dig +norec DS example.com @a.gtld-servers.net +short      # what the parent says
2371 13 2 1F987CC6...
$ dig DNSKEY example.com @ada.ns.cloudflare.com +short | head -2   # keys the new host serves
257 3 13 mdsswUyr3DPW132mOi8V9xESWE8jTo0d...
$ dig example.com @8.8.8.8 | grep status        # validating resolver
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: SERVFAIL
$ dig +cd example.com @8.8.8.8 | grep status    # same query, checking disabled
;; -&gt;&gt;HEADER&lt;&lt;- opcode: QUERY, status: NOERROR   # answer exists: it is a DNSSEC failure</pre>
<p>ה-DS של ה-parent מצביע על מפתח 2371, השאילתה האחרונה מראה שהתשובה קיימת, ורק האימות נכשל. כלומר התיקון נמצא אצל ה-registrar ולא ב-zone.</p>
<blockquote>💡 מהשטח: מאז 15 במרץ 2026 (ballot SC-085v2 של ה-CA/Browser Forum), CAs ציבוריים חייבים לאמת DNSSEC בשאילתות ה-CAA וה-domain validation שלהם. DS שבור חוסם עכשיו גם הנפקה וחידוש של תעודות, לא רק גלישה.</blockquote>
<p>עכשיו אתה יודע להעביר דומיין בבטחה. השאלה האחרונה היא איך מונעים ממישהו אחר לעשות את זה במקומך.</p>`
        )
      },
      {
        h: t("Keeping the name yours: accounts, locks and dangling records", "לשמור שהשם יישאר שלך: חשבונות, נעילות ורשומות יתומות"),
        body: t(
`<p>Whoever controls the registrar account controls your email, your certificates and your login pages. The lesson <a href="#/lesson/net-dns-operations">DNS Operations</a> covers the lock statuses; here is the full checklist:</p>
<ul>
<li><strong>The registrar account:</strong> SSO or MFA with a hardware key, two or three named admins, a team mailbox as the contact, no shared password. Most domain hijacks start with social engineering of the registrar's support.</li>
<li><strong>Registry lock</strong> for the few names whose hijacking would end the company. A change to NS or DS then needs a phone or signed confirmation with the registry. It costs money and slows down legitimate changes, and that's the point.</li>
<li><strong>Monitoring:</strong> alert when the NS set, the DS set or the expiry date at the parent changes, and when a certificate is issued for your names (CT logs, see <a href="#/lesson/tls-certs-acme-caa">Public TLS certificates today</a>).</li>
<li><strong>Expired third-party domains</strong> inside your zone: an <code>include:</code> in SPF, an MX or an NS that points at a domain someone else can now register.</li>
</ul>
<p>One risk deserves its own paragraph, because it needs no hacking at all. The record <code>shop.example.com CNAME shop-prod.azurewebsites.net</code> outlives the app that was deleted. Someone else creates an app called <code>shop-prod</code>, and now they serve content, and get certificates, on your name. This is a <strong>subdomain takeover</strong>, and the record that allows it is called <strong>dangling</strong>. The same happens with deleted S3 buckets, GitHub Pages repos and Heroku apps, and it's worse with an <code>NS</code> delegation to a deleted Route 53 zone.</p>
<p>This loop looks for such records: it follows each CNAME and prints the ones whose target no longer exists.</p>
<pre># list CNAME targets and flag the ones that no longer resolve
$ for h in $(cat hostnames.txt); do
    tgt=$(dig +short CNAME "$h"); [ -z "$tgt" ] &amp;&amp; continue
    st=$(dig "$tgt" | awk '/status:/{print $6}' | tr -d ,)
    [ "$st" = "NOERROR" ] || echo "DANGLING? $h -&gt; $tgt ($st)"
  done</pre>
<p>A <code>DANGLING?</code> line is a candidate and not a verdict, so check each one by hand. And a target that does resolve may still belong to nobody, because some providers answer for every name.</p>
<blockquote>⚠️ Production tip: delete the DNS record <strong>before</strong> you delete the cloud resource, never after. Put DNS in the same Terraform module as the resource it points to, so destroying one destroys the other.</blockquote>
<p>Back to the customers who couldn't open the site. Their resolvers validate DNSSEC, the office resolver didn't, and the parent still held the old provider's DS. Next time you'll do one change at a time: copy, compare, DS out, switch NS, wait two days, sign, DS in. The certificates that depend on all this are the subject of <a href="#/lesson/tls-certs-acme-caa">the lesson on public TLS certificates</a>, and the records that are most often lost in a move get their own lesson, <a href="#/lesson/email-dns-spf-dkim-dmarc">email DNS</a>.</p>`,
`<p>מי שמחזיק את חשבון ה-registrar מחזיק את המייל שלך, את התעודות שלך ואת דפי ההתחברות שלך. השיעור <a href="#/lesson/net-dns-operations">DNS Operations</a> מכסה את סטטוסי הנעילה, והנה הרשימה המלאה:</p>
<ul>
<li><strong>חשבון ה-registrar:</strong> SSO או MFA עם מפתח חומרה, שניים או שלושה אדמינים מוגדרים בשם, תיבת מייל של צוות כאיש קשר, ובלי סיסמה משותפת. רוב החטיפות של דומיינים מתחילות ב-social engineering מול התמיכה של ה-registrar.</li>
<li><strong>Registry lock</strong> לכמה השמות שחטיפה שלהם תגמור את החברה. כל שינוי ב-NS או ב-DS דורש אז אישור טלפוני או חתום מול ה-registry. זה עולה כסף ומאט שינויים לגיטימיים, וזו בדיוק הכוונה.</li>
<li><strong>ניטור:</strong> התראה כשסט ה-NS, סט ה-DS או תאריך התפוגה אצל ה-parent משתנים, וכשמונפקת תעודה על השמות שלך (דרך CT logs, ראה <a href="#/lesson/tls-certs-acme-caa">תעודות TLS ציבוריות היום</a>).</li>
<li><strong>דומיינים של צד שלישי שפגו</strong> בתוך ה-zone שלך: <code>include:</code> ב-SPF, רשומת MX או NS שמצביעות על דומיין שמישהו אחר יכול לרשום עכשיו.</li>
</ul>
<p>סיכון אחד ראוי לפסקה משלו, כי הוא לא דורש שום פריצה. הרשומה <code>shop.example.com CNAME shop-prod.azurewebsites.net</code> נשארת אחרי שהאפליקציה נמחקה. מישהו אחר יוצר אפליקציה בשם <code>shop-prod</code>, ועכשיו הוא מגיש תוכן, ומקבל תעודות, על השם שלך. זה נקרא <strong>subdomain takeover</strong>, והרשומה שמאפשרת אותו נקראת <strong>רשומה יתומה</strong> (dangling). אותו דבר קורה עם S3 buckets שנמחקו, עם repos של GitHub Pages ועם אפליקציות Heroku, וגרוע יותר עם delegation של <code>NS</code> ל-zone של Route 53 שנמחק.</p>
<p>הלולאה הזו מחפשת רשומות כאלה: היא עוקבת אחרי כל CNAME ומדפיסה את אלה שהיעד שלהם כבר לא קיים.</p>
<pre># list CNAME targets and flag the ones that no longer resolve
$ for h in $(cat hostnames.txt); do
    tgt=$(dig +short CNAME "$h"); [ -z "$tgt" ] &amp;&amp; continue
    st=$(dig "$tgt" | awk '/status:/{print $6}' | tr -d ,)
    [ "$st" = "NOERROR" ] || echo "DANGLING? $h -&gt; $tgt ($st)"
  done</pre>
<p>שורה של <code>DANGLING?</code> היא מועמדת ולא פסק דין, אז בדוק כל אחת ידנית. וגם יעד שכן נפתר יכול להיות בלי בעלים, כי יש ספקים שעונים על כל שם.</p>
<blockquote>⚠️ טיפ לפרודקשן: מוחקים את רשומת ה-DNS <strong>לפני</strong> שמוחקים את משאב הענן, אף פעם לא אחרי. שים את ה-DNS באותו מודול Terraform של המשאב שהוא מצביע עליו, כך שהריסה של אחד הורסת גם את השני.</blockquote>
<p>ובחזרה ללקוחות שלא הצליחו לפתוח את האתר. ה-resolvers שלהם מאמתים DNSSEC, ה-resolver במשרד לא אימת, וה-parent עדיין החזיק את ה-DS של הספק הישן. בפעם הבאה תעשה שינוי אחד בכל פעם: מעתיקים, משווים, DS החוצה, מחליפים NS, מחכים יומיים, חותמים, DS פנימה. התעודות שתלויות בכל זה הן הנושא של <a href="#/lesson/tls-certs-acme-caa">השיעור על תעודות TLS ציבוריות</a>, והרשומות שהכי הרבה פעמים הולכות לאיבוד בהעברה מקבלות שיעור משלהן, <a href="#/lesson/email-dns-spf-dkim-dmarc">DNS של מייל</a>.</p>`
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
    intro: {
      en: `<p>Monday morning. The marketing site shows a red warning instead of a page: the certificate expired on Sunday. Nobody touched the site for months, and the hosting company renews its certificate by itself. So what stopped it? Two months ago somebody from security added one DNS record, to make the domain safer.</p>
<p>Public certificates used to be a file you bought once a year. Today a program asks for them, a set of DNS records decides who may answer, and each one lives for weeks. When it works you forget it exists, and when it fails you find out from a customer.</p>
<p>We'll follow one certificate from request to renewal. By the end you'll know how a CA checks that the domain is yours, which of the checks fits your setup, how one record blocks a renewal without a sound, and what to monitor so that the next expiry isn't a surprise.</p>`,
      he: `<p>יום ראשון בבוקר. במקום אתר השיווק מופיעה אזהרה אדומה: התעודה פגה בסוף השבוע. אף אחד לא נגע באתר חודשים, וחברת האירוח מחדשת את התעודה לבד. אז מה עצר אותה? לפני חודשיים מישהו מצוות האבטחה הוסיף רשומת DNS אחת, כדי שהדומיין יהיה בטוח יותר.</p>
<p>פעם תעודה ציבורית הייתה קובץ שקונים פעם בשנה. היום תוכנה מבקשת אותה, כמה רשומות DNS קובעות מי רשאי לענות, וכל תעודה חיה שבועות. כשזה עובד שוכחים שזה קיים, וכשזה נכשל שומעים על זה מלקוח.</p>
<p>נעקוב אחרי תעודה אחת מהבקשה ועד החידוש. בסוף תדע איך CA בודק שהדומיין שלך, איזו מהבדיקות מתאימה למערכת שלך, איך רשומה אחת חוסמת חידוש בלי להשמיע קול, ומה לנטר כדי שהתפוגה הבאה לא תהיה הפתעה.</p>`
    },
    analogy: t(
      "Getting a certificate is like a locksmith making a key for a house. ACME is the locksmith asking you to prove you live there: leave a note in the mailbox (HTTP-01), put a sign in the town registry (DNS-01), or answer the door with a code word (TLS-ALPN-01). CAA is a sticker on the door saying 'only these two locksmiths may cut keys here'. CT logs are the public ledger where every locksmith must write down every key they ever cut - so you can check nobody made one behind your back.",
      "להוציא תעודה זה כמו מנעולן שמכין מפתח לבית. ACME הוא המנעולן שמבקש שתוכיח שאתה גר שם: להשאיר פתק בתיבת הדואר (HTTP-01), לתלות שלט בפנקס העירוני (DNS-01), או לפתוח את הדלת עם סיסמה (TLS-ALPN-01). CAA הוא מדבקה על הדלת שאומרת 'רק שני המנעולנים האלה רשאים לשכפל כאן מפתחות'. ה-CT logs הם הפנקס הציבורי שבו כל מנעולן חייב לרשום כל מפתח שאי פעם שכפל - כדי שתוכל לבדוק שאף אחד לא הכין מפתח מאחורי הגב שלך."
    ),
    sections: [
      {
        h: t("How a program gets a certificate: the ACME conversation", "איך תוכנה מקבלת תעודה: שיחת ה-ACME"),
        body: t(
`<p>A certificate authority (CA) signs a statement: "this public key belongs to example.com". Before it signs, it has to check. The conversation between your program and the CA is called <strong>ACME</strong> (RFC 8555), an API of JSON over HTTPS. Every request is signed with your <strong>account key</strong>, which isn't the key of the certificate.</p>
<p>The result is a domain-validated (DV) certificate, and it proves only one thing: whoever asked controlled the name at that moment. These are the steps:</p>
<ol>
<li><strong>newAccount</strong>: register the account key (once).</li>
<li><strong>newOrder</strong> for <code>example.com</code> and <code>*.example.com</code>: the CA returns one <strong>authorization</strong> per name, and each offers a few types of challenge.</li>
<li>The client puts the answer to a challenge in place and tells the CA "ready". The CA checks it from several network locations, so that one hijacked route can't fool it (multi-perspective validation, required for public CAs since 2025). It also checks <strong>CAA</strong>, which we'll get to in section 3.</li>
<li><strong>finalize</strong>: the client sends a CSR with the public key. The CA logs a precertificate to CT logs and issues.</li>
<li>The client downloads the chain, and you deploy it and reload the server.</li>
</ol>
<p>With certbot the whole conversation is one command. The second command asks the live server what it's really serving. Compare the dates:</p>
<pre>$ sudo certbot certonly --webroot -w /var/www/html -d example.com -d www.example.com
Requesting a certificate for example.com and www.example.com
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/example.com/fullchain.pem
Key is saved at:         /etc/letsencrypt/live/example.com/privkey.pem
This certificate expires on 2027-03-13.

$ openssl s_client -connect example.com:443 -servername example.com &lt;/dev/null 2&gt;/dev/null \\
    | openssl x509 -noout -issuer -dates -ext subjectAltName
issuer=C=US, O=Let's Encrypt, CN=YE1
notBefore=Dec 13 08:12:01 2026 GMT
notAfter=Mar 13 08:12:00 2027 GMT
X509v3 Subject Alternative Name:
    DNS:example.com, DNS:www.example.com</pre>
<p>The certificate is valid for 90 days, and the SAN list at the end holds the names it covers. Notice that certbot only saved files on disk. Until the server reloads them, visitors still get the old certificate.</p>
<blockquote>💡 Real world: a validated authorization is reused for later orders for a while (Let's Encrypt's default profile: 30 days). That is why a renewal often succeeds without any challenge, and why a challenge path you broke last week only shows up as a failure weeks later.</blockquote>
<p>Step 3 is where most setups fail. There are three ways to answer the challenge, and each works in a different place.</p>`,
`<p>CA (certificate authority) חותם על משפט אחד: "המפתח הציבורי הזה שייך ל-example.com". לפני שהוא חותם, הוא צריך לבדוק. השיחה בין התוכנה שלך ל-CA נקראת <strong>ACME</strong> (לפי RFC 8555), והיא API של JSON מעל HTTPS. כל בקשה חתומה עם ה-<strong>account key</strong> שלך, שהוא לא המפתח של התעודה.</p>
<p>התוצאה היא תעודה מסוג domain-validated (DV), והיא מוכיחה דבר אחד בלבד: מי שביקש שלט בשם באותו רגע. אלה הצעדים:</p>
<ol>
<li><strong>newAccount</strong>: רושמים את ה-account key (פעם אחת).</li>
<li><strong>newOrder</strong> ל-<code>example.com</code> ול-<code>*.example.com</code>: ה-CA מחזיר <strong>authorization</strong> אחד לכל שם, וכל אחד מציע כמה סוגי challenge.</li>
<li>ה-client מציב תשובה ל-challenge ואומר ל-CA "מוכן". ה-CA בודק אותה מכמה מיקומי רשת, כדי שנתיב רשת חטוף אחד לא יוכל לרמות אותו (זה נקרא multi-perspective validation, חובה ל-CAs ציבוריים מאז 2025). הוא בודק גם <strong>CAA</strong>, ולזה נגיע בחלק 3.</li>
<li><strong>finalize</strong>: ה-client שולח CSR עם המפתח הציבורי. ה-CA רושם precertificate ב-CT logs ומנפיק.</li>
<li>ה-client מוריד את ה-chain, ואתה פורס אותו ועושה reload לשרת.</li>
</ol>
<p>עם certbot כל השיחה היא פקודה אחת. הפקודה השנייה שואלת את השרת החי מה הוא באמת מגיש. השווה את התאריכים:</p>
<pre>$ sudo certbot certonly --webroot -w /var/www/html -d example.com -d www.example.com
Requesting a certificate for example.com and www.example.com
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/example.com/fullchain.pem
Key is saved at:         /etc/letsencrypt/live/example.com/privkey.pem
This certificate expires on 2027-03-13.

$ openssl s_client -connect example.com:443 -servername example.com &lt;/dev/null 2&gt;/dev/null \\
    | openssl x509 -noout -issuer -dates -ext subjectAltName
issuer=C=US, O=Let's Encrypt, CN=YE1
notBefore=Dec 13 08:12:01 2026 GMT
notAfter=Mar 13 08:12:00 2027 GMT
X509v3 Subject Alternative Name:
    DNS:example.com, DNS:www.example.com</pre>
<p>התעודה תקפה ל-90 יום, ורשימת ה-SAN בסוף מכילה את השמות שהיא מכסה. שים לב ש-certbot רק שמר קבצים בדיסק. עד שהשרת לא טוען אותם מחדש, המבקרים עדיין מקבלים את התעודה הישנה.</p>
<blockquote>💡 מהשטח: authorization שאומת משמש שוב להזמנות הבאות לזמן מה (ב-profile ברירת המחדל של Let's Encrypt: 30 יום). בגלל זה חידוש מצליח הרבה פעמים בלי שום challenge, ובגלל זה נתיב challenge ששברת בשבוע שעבר מופיע ככשל רק אחרי כמה שבועות.</blockquote>
<p>בצעד 3 נכשלות רוב המערכות. יש שלוש דרכים לענות על ה-challenge, וכל אחת עובדת במקום אחר.</p>`
        )
      },
      {
        h: t("Three ways to prove the name is yours", "שלוש דרכים להוכיח שהשם שלך"),
        body: t(
`<p>With <strong>HTTP-01</strong> you put a file on the web server. With <strong>DNS-01</strong> you publish a TXT record. With <strong>TLS-ALPN-01</strong> the server answers on port 443 with a special certificate. To choose, start from the "Breaks when" row and look for your own setup in it:</p>
<table><tr><th></th><th>HTTP-01</th><th>DNS-01</th><th>TLS-ALPN-01</th></tr>
<tr><td>Proof</td><td>File at <code>http://name/.well-known/acme-challenge/TOKEN</code></td><td>TXT at <code>_acme-challenge.name</code></td><td>Special self-signed cert on port 443, ALPN <code>acme-tls/1</code> (RFC 8737)</td></tr>
<tr><td>Port</td><td>80 (redirects to 80/443 are followed)</td><td>None - only DNS</td><td>443</td></tr>
<tr><td>Wildcards</td><td>No</td><td><strong>Yes - the only option</strong></td><td>No</td></tr>
<tr><td>Needs</td><td>Every server behind the LB serves the token</td><td>DNS API credentials</td><td>The ACME client terminates TLS itself</td></tr>
<tr><td>Breaks when</td><td>Port 80 closed, WAF/bot challenge on <code>/.well-known</code>, CDN routes it to another origin, geo-blocking hides you from some CA vantage points</td><td>Slow DNS propagation, CAA or DNSSEC problems, leaked DNS credentials are powerful</td><td>A CDN or LB terminates TLS in front of you</td></tr>
<tr><td>Typical users</td><td>certbot on a VM, cert-manager with ingress</td><td>Wildcards, internal-only hosts, CDN in front</td><td>Caddy, Traefik</td></tr></table>
<p>Two rules cover most cases. If you need a wildcard, or the host isn't reachable from the internet, you need DNS-01. If you have one ordinary web server with port 80 open, HTTP-01 is the simplest.</p>
<p>DNS-01 has a price: the ACME client needs an API key that can edit your DNS, and whoever steals that key can edit your DNS too. You can shrink the damage. Point only the challenge name, with a CNAME, to a small separate zone, and give the client a key for that zone alone:</p>
<pre>; in the main zone (never edited by the ACME client)
_acme-challenge.example.com.  CNAME  _acme-challenge.example.com.acme.example.net.
; the client gets API keys for acme.example.net only

$ certbot certonly --dns-route53 -d example.com -d '*.example.com'
$ dig +short TXT _acme-challenge.example.com     # during validation
"q8Jx3mKz...nZ"</pre>
<p>The CA follows the CNAME and finds the TXT record in the small zone. The real zone stays out of the client's reach.</p>
<blockquote>⚠️ Production tip: if a CDN proxies the site, either let the CDN issue the edge certificate itself, use DNS-01 for the origin, or make sure <code>/.well-known/acme-challenge/</code> is excluded from caching, WAF challenges and "always redirect to another host" rules. TLS-ALPN-01 never works behind a TLS-terminating proxy.</blockquote>
<p>Suppose your challenge is perfect. The CA can still refuse, because of one more record it reads. That's the record from Monday morning.</p>`,
`<p>ב-<strong>HTTP-01</strong> שמים קובץ על שרת ה-web. ב-<strong>DNS-01</strong> מפרסמים רשומת TXT. ב-<strong>TLS-ALPN-01</strong> השרת עונה על פורט 443 עם תעודה מיוחדת. כדי לבחור, התחל מהשורה "נשבר כש-" וחפש בה את המערכת שלך:</p>
<table><tr><th></th><th>HTTP-01</th><th>DNS-01</th><th>TLS-ALPN-01</th></tr>
<tr><td>הוכחה</td><td>קובץ ב-<code>http://name/.well-known/acme-challenge/TOKEN</code></td><td>TXT ב-<code>_acme-challenge.name</code></td><td>תעודה מיוחדת self-signed על פורט 443, עם ALPN בשם <code>acme-tls/1</code> (RFC 8737)</td></tr>
<tr><td>פורט</td><td>80 (redirects ל-80 או 443 נתמכים)</td><td>אין - רק DNS</td><td>443</td></tr>
<tr><td>Wildcards</td><td>לא</td><td><strong>כן - האפשרות היחידה</strong></td><td>לא</td></tr>
<tr><td>צריך</td><td>שכל שרת מאחורי ה-LB יגיש את ה-token</td><td>credentials ל-API של ה-DNS</td><td>שה-ACME client עצמו יסיים את ה-TLS</td></tr>
<tr><td>נשבר כש-</td><td>פורט 80 סגור, WAF או bot challenge על <code>/.well-known</code>, CDN מנתב את זה ל-origin אחר, geo-blocking מסתיר אותך מחלק מנקודות הבדיקה של ה-CA</td><td>DNS מתעדכן לאט, בעיות CAA או DNSSEC, ו-credentials של DNS שדלפו הם חזקים מאוד</td><td>CDN או LB מסיים TLS לפניך</td></tr>
<tr><td>משתמשים טיפוסיים</td><td>certbot על VM, cert-manager עם ingress</td><td>Wildcards, hosts פנימיים בלבד, CDN מלפנים</td><td>Caddy, Traefik</td></tr></table>
<p>שני כללים מכסים את רוב המקרים. אם אתה צריך wildcard, או שאי אפשר להגיע ל-host מהאינטרנט, אתה צריך DNS-01. אם יש לך שרת web רגיל אחד עם פורט 80 פתוח, HTTP-01 הוא הפשוט ביותר.</p>
<p>ל-DNS-01 יש מחיר: ה-ACME client צריך מפתח API שיכול לערוך את ה-DNS שלך, ומי שגונב את המפתח הזה יכול לערוך את ה-DNS גם הוא. אפשר להקטין את הנזק. מפנים רק את שם ה-challenge, עם CNAME, ל-zone קטן ונפרד, ונותנים ל-client מפתח ל-zone הזה בלבד:</p>
<pre>; in the main zone (never edited by the ACME client)
_acme-challenge.example.com.  CNAME  _acme-challenge.example.com.acme.example.net.
; the client gets API keys for acme.example.net only

$ certbot certonly --dns-route53 -d example.com -d '*.example.com'
$ dig +short TXT _acme-challenge.example.com     # during validation
"q8Jx3mKz...nZ"</pre>
<p>ה-CA עוקב אחרי ה-CNAME ומוצא את רשומת ה-TXT ב-zone הקטן. ה-zone האמיתי נשאר מחוץ להישג ידו של ה-client.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם CDN עושה proxy לאתר, יש שלוש דרכים: לתת ל-CDN להנפיק בעצמו את תעודת ה-edge, להשתמש ב-DNS-01 בשביל ה-origin, או לוודא ש-<code>/.well-known/acme-challenge/</code> מוחרג מ-caching, מ-WAF challenges ומחוקי "תמיד להפנות ל-host אחר". TLS-ALPN-01 אף פעם לא עובד מאחורי proxy שמסיים TLS.</blockquote>
<p>נניח שה-challenge שלך מושלם. ה-CA עדיין יכול לסרב, בגלל עוד רשומה אחת שהוא קורא. זו הרשומה מסיפור הפתיחה.</p>`
        )
      },
      {
        h: t("CAA: the record that stops a renewal in silence", "CAA: הרשומה שעוצרת חידוש בשקט"),
        body: t(
`<p>A <strong>CAA</strong> record (RFC 8659) lists the CAs that may issue for a name, and every public CA must check it before it issues. If there's no CAA anywhere up the tree, any CA may issue. The CA looks at the exact name first and then climbs: <code>api.eu.example.com</code> → <code>eu.example.com</code> → <code>example.com</code>. It uses the first set it finds, following CNAMEs on the way.</p>
<p>Here is a fairly strict policy. Each <code>issue</code> line allows one CA, so anyone who isn't listed is refused:</p>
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
<p><code>issue</code> covers normal names. <code>issuewild</code>, if present, overrides it for wildcards, and the empty value <code>";"</code> here means nobody. <code>iodef</code> is an address where a CA <em>may</em> report a request it refused, though few do. The last record is stricter still: it ties issuance to one ACME account and one method. There's also a flag, <code>128</code>, that marks a tag as critical, so a CA that doesn't understand it must refuse.</p>
<p>Now Monday's outage makes sense. Somebody added CAA for the CA they use and forgot who else issues for the domain. GitHub Pages, Netlify and Vercel issue through Let's Encrypt, ACM through Amazon, the managed certificates of Azure Front Door and App Service through DigiCert, and Cloudflare's edge through several CAs. (Cloudflare adds its own CAA entries automatically when you have CAA records; check its docs.) Nothing breaks on the day of the change. It breaks at the host's next renewal, 30-60 days later, when nobody remembers it.</p>
<p>The message appears only in the host's dashboard or in certbot's output, so learn to recognize it:</p>
<pre># the error you'll see in the host's dashboard or certbot output
Error: CAA record for example.com prevents issuance
# or: "DNS problem: SERVFAIL looking up CAA for example.com - the domain's nameservers may be malfunctioning"</pre>
<blockquote>⚠️ Production tip: a CAA <strong>lookup failure</strong> (SERVFAIL, broken DNSSEC, a nameserver that times out on unknown record types) also blocks issuance. Since March 2026 CAs validate DNSSEC on these lookups, so a stale DS stops renewals too.</blockquote>
<p>CAA controls who may issue tomorrow. How do you find out what was already issued?</p>`,
`<p>רשומת <strong>CAA</strong> (לפי RFC 8659) מפרטת אילו CAs רשאים להנפיק לשם מסוים, וכל CA ציבורי חייב לבדוק אותה לפני הנפקה. אם אין CAA בשום מקום במעלה העץ, כל CA רשאי להנפיק. ה-CA מסתכל קודם על השם המדויק ואז מטפס: <code>api.eu.example.com</code> ← <code>eu.example.com</code> ← <code>example.com</code>. הוא משתמש בסט הראשון שהוא מוצא, ועוקב אחרי CNAMEs בדרך.</p>
<p>הנה מדיניות די קפדנית. כל שורת <code>issue</code> מתירה CA אחד, ומי שלא מופיע ברשימה נדחה:</p>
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
<p>התג <code>issue</code> מכסה שמות רגילים. התג <code>issuewild</code>, אם הוא קיים, גובר עליו ל-wildcards, והערך הריק <code>";"</code> אומר כאן "אף אחד". התג <code>iodef</code> הוא כתובת שאליה CA <em>רשאי</em> לדווח על בקשה שדחה, אבל מעטים עושים את זה. הרשומה האחרונה קפדנית עוד יותר: היא קושרת את ההנפקה לחשבון ACME אחד ולשיטה אחת. יש גם דגל, <code>128</code>, שמסמן תג כקריטי, ואז CA שלא מבין אותו חייב לסרב.</p>
<p>עכשיו התקלה מהפתיחה ברורה. מישהו הוסיף CAA ל-CA שהוא עובד איתו, ושכח מי עוד מנפיק לדומיין. אתרים ב-GitHub Pages, ב-Netlify וב-Vercel מקבלים תעודות מ-Let's Encrypt, ה-ACM מנפיק דרך Amazon, התעודות המנוהלות של Azure Front Door ו-App Service מגיעות מ-DigiCert, וה-edge של Cloudflare משתמש בכמה CAs. (כשיש לך רשומות CAA, ב-Cloudflare מוסיפים אוטומטית את הרשומות שלהם, בדוק בתיעוד שלהם.) ביום השינוי שום דבר לא נשבר. זה נשבר בחידוש הבא של ה-host, אחרי 30 עד 60 יום, כשאף אחד כבר לא זוכר.</p>
<p>ההודעה מופיעה רק ב-dashboard של ה-host או בפלט של certbot, אז כדאי ללמוד לזהות אותה:</p>
<pre># the error you'll see in the host's dashboard or certbot output
Error: CAA record for example.com prevents issuance
# or: "DNS problem: SERVFAIL looking up CAA for example.com - the domain's nameservers may be malfunctioning"</pre>
<blockquote>⚠️ טיפ לפרודקשן: גם <strong>כשל בשאילתת ה-CAA</strong> (SERVFAIL, DNSSEC שבור, nameserver שנתקע על סוגי רשומות שהוא לא מכיר) חוסם הנפקה. מאז מרץ 2026 ה-CAs מאמתים DNSSEC בשאילתות האלה, אז DS ישן עוצר גם חידושים.</blockquote>
<p>CAA קובע מי רשאי להנפיק מחר. ואיך מגלים מה כבר הונפק?</p>`
        )
      },
      {
        h: t("CT logs: every certificate for your name is public", "CT logs: כל תעודה על השם שלך היא פומבית"),
        body: t(
`<p>You look it up, because all of it is public. Browsers such as Chrome and Safari accept a public certificate only if it carries <strong>SCTs</strong>, signed receipts from independent logs that can only be added to. This system is called <strong>Certificate Transparency (CT)</strong>, and it means that every certificate for your names is published within minutes.</p>
<p>That helps you and also exposes you. It helps because you can see every certificate that any CA issued for your domain, including the ones you didn't ask for: a hacked DNS account, a SaaS tool someone connected without telling you, a subdomain takeover. It exposes you because host names in certificates are public. <code>jenkins-internal.example.com</code> in a SAN tells attackers exactly what to scan. For names that shouldn't be listed, use a wildcard or an internal CA.</p>
<p>Try it on a domain of your own. In the output, read the middle column and ask of each issuer, "do we use them?"</p>
<pre>$ curl -s 'https://crt.sh/?q=%25.example.com&amp;output=json' \\
   | jq -r '.[] | [.not_before, .issuer_name, .name_value] | @tsv' | sort -r | head
2026-12-13T08:12:01  C=US, O=Let's Encrypt, CN=YE1      example.com
2026-12-02T10:40:17  C=US, O=Amazon, CN=Amazon RSA 2048 M04   api.example.com
2026-11-29T22:03:55  C=US, O=Google Trust Services, CN=WE1   shop.example.com   # who asked for this?</pre>
<p>The first two are known: the web server and an API behind AWS. The third comes from a CA that nobody remembers choosing. It may be a legitimate tool, or it may be somebody else running your <code>shop</code> subdomain, and in both cases you want to know.</p>
<blockquote>💡 Real world: crt.sh is a free community search, good for manual checks but often slow. For alerts, use a CT-monitoring service or feed, filter by your domains, and page on any issuer not in your CAA list or any unexpected name.</blockquote>
<p>So far the renewal happened every couple of months. That's about to change, and it will test everything we've set up.</p>`,
`<p>פשוט מחפשים, כי הכול פומבי. דפדפנים כמו Chrome ו-Safari מקבלים תעודה ציבורית רק אם יש בה <strong>SCTs</strong>, קבלות חתומות מ-logs עצמאיים שאפשר רק להוסיף אליהם. המערכת הזו נקראת <strong>Certificate Transparency (CT)</strong>, והמשמעות היא שכל תעודה על השמות שלך מתפרסמת תוך דקות.</p>
<p>זה עוזר לך וגם חושף אותך. זה עוזר כי אתה יכול לראות כל תעודה שכל CA הנפיק לדומיין שלך, כולל כאלה שלא ביקשת: חשבון DNS שנפרץ, כלי SaaS שמישהו חיבר בלי לספר, subdomain takeover. וזה חושף אותך כי שמות hosts בתעודות הם פומביים. השם <code>jenkins-internal.example.com</code> ב-SAN אומר לתוקפים בדיוק מה לסרוק. לשמות שלא צריכים להופיע ברשימה, השתמש ב-wildcard או ב-CA פנימי.</p>
<p>נסה את זה על דומיין שלך. בפלט, קרא את העמודה האמצעית ושאל על כל מנפיק: "אנחנו עובדים איתם?"</p>
<pre>$ curl -s 'https://crt.sh/?q=%25.example.com&amp;output=json' \\
   | jq -r '.[] | [.not_before, .issuer_name, .name_value] | @tsv' | sort -r | head
2026-12-13T08:12:01  C=US, O=Let's Encrypt, CN=YE1      example.com
2026-12-02T10:40:17  C=US, O=Amazon, CN=Amazon RSA 2048 M04   api.example.com
2026-11-29T22:03:55  C=US, O=Google Trust Services, CN=WE1   shop.example.com   # who asked for this?</pre>
<p>שני הראשונים מוכרים: שרת ה-web ו-API שיושב מאחורי AWS. השלישי מגיע מ-CA שאף אחד לא זוכר שבחר. אולי זה כלי לגיטימי, ואולי מישהו אחר מפעיל את ה-subdomain שלך <code>shop</code>, ובשני המקרים אתה רוצה לדעת.</p>
<blockquote>💡 מהשטח: crt.sh הוא חיפוש קהילתי חינמי, טוב לבדיקות ידניות אבל הרבה פעמים איטי. בשביל התראות משתמשים בשירות או feed של CT monitoring, מסננים לפי הדומיינים שלך, ומקפיצים התראה על כל issuer שלא ברשימת ה-CAA או על כל שם לא צפוי.</blockquote>
<p>עד עכשיו החידוש קרה פעם בחודשיים בערך. זה עומד להשתנות, והשינוי יבחן את כל מה שבנינו.</p>`
        )
      },
      {
        h: t("Certificates are getting shorter, and what breaks because of it", "התעודות מתקצרות, ומה נשבר בגלל זה"),
        body: t(
`<p>All public CAs must follow one schedule, set by the CA/Browser Forum (ballot SC-081, with details in the lesson <a href="#/lesson/rel-cert-operations">Certificate Operations</a>). The maximum validity is 200 days since 15 March 2026, <strong>100 days from 15 March 2027</strong>, and <strong>47 days from 15 March 2029</strong>. The time that a domain validation can be reused drops too, down to 10 days.</p>
<p>Let's Encrypt moves faster than the schedule. In this table, look for the rows that touch something you have running today:</p>
<table><tr><th>Change</th><th>When</th><th>What it means for you</th></tr>
<tr><td>OCSP URL removed from certs; OCSP service later shut down</td><td>May 2025 / Aug 2025</td><td>Revocation via CRLs only; OCSP stapling configs have nothing to staple</td></tr>
<tr><td>Expiry reminder emails stopped</td><td>4 June 2025</td><td>Your monitoring is the only warning</td></tr>
<tr><td>ACME profiles: <code>classic</code> (90 d), <code>tlsserver</code> (45 d), <code>shortlived</code> (~6 days, 160 h)</td><td>Profiles since Jan 2025</td><td>Opt in to short certs to rehearse automation now</td></tr>
<tr><td>TLS client-auth EKU removed from default certs</td><td>11 Feb 2026</td><td>Public certs no longer work as mTLS client certs - use a private CA</td></tr>
<tr><td>Default <code>classic</code> → 64 days (10-day authz reuse)</td><td>10 Feb 2027</td><td>"Renew every 60 days" cron jobs break</td></tr>
<tr><td>Default → 45 days (7-hour authz reuse)</td><td>16 Feb 2028</td><td>Nearly every renewal re-runs a challenge</td></tr></table>
<p>The pattern is clear: less time, fewer warnings, and more challenges that really run. A cron job that renews every 60 days works with a certificate of 90 days, has four days to spare with one of 64, and fails with one of 45.</p>
<p>So when should a client renew? The CA can now answer that itself, through <strong>ARI</strong> (ACME Renewal Information, RFC 9773). It tells your client <em>when</em> to renew, including "now", before a mass revocation. Choose a client that supports it. Otherwise renew when about a third of the lifetime is left, and never on a fixed number of days. These three commands show whether your own renewal works, how long is left, and whether something will run it:</p>
<pre>$ certbot renew --dry-run                         # proves the whole path works, staging CA
$ certbot certificates | grep -E 'Name|Expiry'
  Certificate Name: example.com
    Expiry Date: 2027-03-13 08:12:00+00:00 (VALID: 89 days)
$ systemctl list-timers | grep certbot             # the renewal schedule exists?</pre>
<p>The dry run is the important one. It goes through the entire path against a staging CA, so it finds the broken challenge now and not in two months.</p>
<blockquote>⚠️ Production tip: issuance is only half. The new cert must be <strong>deployed</strong>: reloaded into nginx, copied to the appliance, pushed to the Java keystore. Most "renewed but still expired" incidents are a missing deploy hook: <code>certbot ... --deploy-hook "systemctl reload nginx"</code>.</blockquote>
<p>All this is a reason to let someone else do the work wherever possible. Where is it possible?</p>`,
`<p>כל ה-CAs הציבוריים חייבים לעמוד בלוח זמנים אחד, שקבע ה-CA/Browser Forum (ballot SC-081, בפירוט בשיעור <a href="#/lesson/rel-cert-operations">Certificate Operations</a>). התוקף המקסימלי הוא 200 יום מאז 15 במרץ 2026, <strong>100 יום מ-15 במרץ 2027</strong>, ו-<strong>47 יום מ-15 במרץ 2029</strong>. גם הזמן שבו אפשר להשתמש שוב ב-domain validation מתקצר, עד 10 ימים.</p>
<p>Let's Encrypt זזים מהר יותר מלוח הזמנים. חפש בטבלה את השורות שנוגעות במשהו שרץ אצלך היום:</p>
<table><tr><th>שינוי</th><th>מתי</th><th>מה זה אומר בשבילך</th></tr>
<tr><td>כתובת OCSP הוסרה מהתעודות, ושירות ה-OCSP נסגר אחר כך</td><td>מאי 2025 / אוגוסט 2025</td><td>ביטול תעודות רק דרך CRLs; להגדרות OCSP stapling אין מה להצמיד</td></tr>
<tr><td>מיילי תזכורת לפני תפוגה הופסקו</td><td>4 ביוני 2025</td><td>הניטור שלך הוא האזהרה היחידה</td></tr>
<tr><td>ACME profiles: <code>classic</code> (90 יום), <code>tlsserver</code> (45 יום), <code>shortlived</code> (בערך 6 ימים, 160 שעות)</td><td>profiles קיימים מינואר 2025</td><td>תעשה opt-in לתעודות קצרות כדי לתרגל את האוטומציה כבר עכשיו</td></tr>
<tr><td>ה-EKU של TLS client auth הוסר מתעודות ברירת המחדל</td><td>11 בפברואר 2026</td><td>תעודות ציבוריות כבר לא עובדות כתעודות client ב-mTLS - משתמשים ב-CA פרטי</td></tr>
<tr><td>ה-<code>classic</code> של ברירת המחדל יורד ל-64 יום (שימוש חוזר ב-authz ל-10 ימים)</td><td>10 בפברואר 2027</td><td>cron jobs של "לחדש כל 60 יום" נשברים</td></tr>
<tr><td>ברירת המחדל יורדת ל-45 יום (שימוש חוזר ב-authz ל-7 שעות)</td><td>16 בפברואר 2028</td><td>כמעט כל חידוש מריץ challenge מחדש</td></tr></table>
<p>הכיוון ברור: פחות זמן, פחות אזהרות, ויותר challenges שבאמת רצים. cron job שמחדש כל 60 יום עובד עם תעודה של 90 יום, נשאר עם רווח של ארבעה ימים בתעודה של 64, ונכשל בתעודה של 45.</p>
<p>אז מתי client צריך לחדש? היום ה-CA יכול לענות על זה בעצמו, דרך <strong>ARI</strong> (כלומר ACME Renewal Information, לפי RFC 9773). הוא אומר ל-client שלך <em>מתי</em> לחדש, כולל "עכשיו", לפני ביטול המוני. בחר client שתומך בזה. אם אין, חדש כשנשאר בערך שליש מהתוקף, ואף פעם לא לפי מספר ימים קבוע. שלוש הפקודות האלה מראות אם החידוש אצלך עובד, כמה זמן נשאר, והאם משהו באמת יריץ אותו:</p>
<pre>$ certbot renew --dry-run                         # proves the whole path works, staging CA
$ certbot certificates | grep -E 'Name|Expiry'
  Certificate Name: example.com
    Expiry Date: 2027-03-13 08:12:00+00:00 (VALID: 89 days)
$ systemctl list-timers | grep certbot             # the renewal schedule exists?</pre>
<p>ה-dry run הוא החשוב מביניהן. הוא עובר את כל הדרך מול CA של staging, ולכן הוא מוצא את ה-challenge השבור עכשיו ולא בעוד חודשיים.</p>
<blockquote>⚠️ טיפ לפרודקשן: ההנפקה היא רק חצי מהעבודה. את התעודה החדשה צריך <strong>לפרוס</strong>: reload ל-nginx, העתקה ל-appliance, דחיפה ל-keystore של Java. רוב התקלות של "חודש אבל עדיין פג" הן deploy hook שחסר: <code>certbot ... --deploy-hook "systemctl reload nginx"</code>.</blockquote>
<p>כל זה הוא סיבה לתת למישהו אחר לעשות את העבודה בכל מקום שאפשר. איפה אפשר?</p>`
        )
      },
      {
        h: t("Who should do the renewing? Ask where TLS ends", "מי צריך לחדש? שאל איפה ה-TLS מסתיים"),
        body: t(
`<p>A certificate is needed at the point where TLS ends, meaning the machine that decrypts the traffic. Find that point for each of your host names, and the table gives you the tool:</p>
<table><tr><th>Where TLS ends</th><th>Use</th><th>Notes</th></tr>
<tr><td>nginx/Apache on a VM</td><td>certbot (or acme.sh)</td><td>systemd timer, deploy hook, DNS plugins for wildcards</td></tr>
<tr><td>Anything, scripted, many DNS providers</td><td>lego (Go, single binary)</td><td>100+ DNS providers, good for CI and appliances</td></tr>
<tr><td>Caddy / Traefik</td><td>Built in</td><td>Automatic HTTPS, TLS-ALPN-01 or HTTP-01 by default, ARI support in recent Caddy</td></tr>
<tr><td>Kubernetes ingress / Gateway</td><td>cert-manager</td><td>Certificate → Order → Challenge CRDs; see <code>k8s-ingress-certs-dns</code></td></tr>
<tr><td>AWS ALB / CloudFront</td><td>ACM</td><td>Free, auto-renews while the DNS validation CNAME stays and the cert is in use; private key never leaves AWS</td></tr>
<tr><td>CDN / static host</td><td>Managed (Cloudflare, Front Door, GitHub Pages, Netlify, Vercel)</td><td>Zero work - until CAA, DNSSEC or a proxy blocks their validation</td></tr></table>
<p>Toward the bottom of the table there's less work for you, and more that depends on DNS records staying correct. When you do run a client yourself, here is one example, a wildcard with lego through the Cloudflare API. The loop after it checks what the servers really present:</p>
<pre># lego 5: wildcard via Cloudflare DNS. The same command renews, when about a third of the lifetime is left
$ CLOUDFLARE_DNS_API_TOKEN=... lego run --email ops@example.com --dns cloudflare \\
    -d example.com -d '*.example.com'

# what does the edge actually serve? check every hostname, not just the apex
$ for h in example.com www.example.com api.example.com; do
    printf '%-20s ' $h; echo | openssl s_client -connect $h:443 -servername $h 2&gt;/dev/null \\
      | openssl x509 -noout -enddate -issuer | tr '\\n' ' '; echo; done</pre>
<p>In lego 5 there's no separate renew command. You run the same line every day, and it does nothing until the certificate is due. The loop is the check that matters most, because it asks the servers and not the disk, and it asks every host name and not just the apex.</p>
<blockquote>💡 Real world: the more names you have, the more you want managed certs at the edge and ACME only where you terminate TLS yourself. Whatever you choose, alert on "days to expiry &lt; 14" from an external probe: it catches the broken deploy hook, the forgotten appliance and the CAA mistake alike.</blockquote>
<p>That probe is also the lesson of Monday morning. The CAA record blocked the renewal weeks before the site went down, and an alert at 14 days would have left two weeks to fix one line of DNS. Remember the chain: the challenge proves, CAA permits, CT publishes, ARI says when. For running this across a whole organization, continue to <a href="#/lesson/rel-cert-operations">certificate operations</a>, and for Kubernetes see <a href="#/lesson/k8s-ingress-certs-dns">ingress, certificates and DNS</a>.</p>`,
`<p>תעודה צריכים בנקודה שבה ה-TLS מסתיים, כלומר במכונה שמפענחת את התעבורה. מצא את הנקודה הזו לכל אחד משמות ה-host שלך, והטבלה תיתן לך את הכלי:</p>
<table><tr><th>איפה ה-TLS מסתיים</th><th>במה להשתמש</th><th>הערות</th></tr>
<tr><td>nginx או Apache על VM</td><td>certbot (או acme.sh)</td><td>systemd timer, deploy hook, ו-plugins של DNS ל-wildcards</td></tr>
<tr><td>כל דבר, בסקריפט, הרבה ספקי DNS</td><td>lego (Go, בינארי אחד)</td><td>מעל 100 ספקי DNS, טוב ל-CI ול-appliances</td></tr>
<tr><td>Caddy / Traefik</td><td>מובנה</td><td>Automatic HTTPS, עם TLS-ALPN-01 או HTTP-01 כברירת מחדל, ותמיכה ב-ARI בגרסאות חדשות של Caddy</td></tr>
<tr><td>Ingress או Gateway ב-Kubernetes</td><td>cert-manager</td><td>CRDs של Certificate, Order ו-Challenge; ראה <code>k8s-ingress-certs-dns</code></td></tr>
<tr><td>AWS ALB / CloudFront</td><td>ACM</td><td>חינמי, מתחדש אוטומטית כל עוד ה-CNAME של ה-DNS validation נשאר והתעודה בשימוש; המפתח הפרטי אף פעם לא יוצא מ-AWS</td></tr>
<tr><td>CDN או static host</td><td>מנוהל (Cloudflare, Front Door, GitHub Pages, Netlify, Vercel)</td><td>אפס עבודה - עד ש-CAA, DNSSEC או proxy חוסמים את ה-validation שלהם</td></tr></table>
<p>ככל שיורדים בטבלה יש לך פחות עבודה, ויותר דברים תלויים בזה שרשומות ה-DNS יישארו נכונות. ואם אתה כן מריץ client בעצמך, הנה דוגמה אחת, wildcard עם lego דרך ה-API של Cloudflare. הלולאה שאחריה בודקת מה השרתים מציגים באמת:</p>
<pre># lego 5: wildcard via Cloudflare DNS. The same command renews, when about a third of the lifetime is left
$ CLOUDFLARE_DNS_API_TOKEN=... lego run --email ops@example.com --dns cloudflare \\
    -d example.com -d '*.example.com'

# what does the edge actually serve? check every hostname, not just the apex
$ for h in example.com www.example.com api.example.com; do
    printf '%-20s ' $h; echo | openssl s_client -connect $h:443 -servername $h 2&gt;/dev/null \\
      | openssl x509 -noout -enddate -issuer | tr '\\n' ' '; echo; done</pre>
<p>ב-lego 5 אין פקודה נפרדת לחידוש. מריצים את אותה שורה כל יום, והיא לא עושה כלום עד שמגיע הזמן לחדש. הלולאה היא הבדיקה החשובה ביותר, כי היא שואלת את השרתים ולא את הדיסק, ושואלת על כל שם host ולא רק על ה-apex.</p>
<blockquote>💡 מהשטח: ככל שיש לך יותר שמות, כך כדאי יותר תעודות מנוהלות ב-edge, ו-ACME רק איפה שאתה מסיים TLS בעצמך. מה שלא תבחר, הגדר התראה על "פחות מ-14 ימים לתפוגה" מ-probe חיצוני: היא תופסת באותה מידה deploy hook שבור, appliance שנשכח וטעות ב-CAA.</blockquote>
<p>ה-probe הזה הוא גם הלקח מסיפור הפתיחה. רשומת ה-CAA חסמה את החידוש שבועות לפני שהאתר נפל, והתראה ב-14 ימים הייתה משאירה שבועיים לתקן שורה אחת ב-DNS. זכור את השרשרת: ה-challenge מוכיח, ה-CAA מתיר, ה-CT מפרסם, ה-ARI אומר מתי. כדי להפעיל את זה בארגון שלם, המשך אל <a href="#/lesson/rel-cert-operations">תפעול תעודות</a>, וב-Kubernetes ראה את <a href="#/lesson/k8s-ingress-certs-dns">השיעור על ingress, תעודות ו-DNS</a>.</p>`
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
    intro: {
      en: `<p>On the first of the month, half of the customers don't get their invoice. The billing tool says "sent". Some copies turn up in spam, and others bounced with a code nobody recognizes. The same week a customer forwards a message that looks exactly like yours and asks for a bank transfer, and you never sent it.</p>
<p>Both problems have one cause. Email lets anyone write your name in the From line, so the receiving side uses your DNS to decide which messages are really yours. If those records are missing or half right, real mail looks fake, and fake mail looks acceptable.</p>
<p>We'll go through the records in the order a receiver reads them, and then roll out a strict policy without losing real mail. By the end you'll be able to look at one message, say which check failed and why, and close the domains you don't send from.</p>`,
      he: `<p>באחד בחודש חצי מהלקוחות לא מקבלים חשבונית. כלי החיוב אומר "נשלח". חלק מההודעות נמצאות ב-spam, ואחרות חזרו עם קוד שאף אחד לא מכיר. באותו שבוע לקוח מעביר לך הודעה שנראית בדיוק כמו שלכם ומבקשת העברה בנקאית, ואתה אף פעם לא שלחת אותה.</p>
<p>לשתי הבעיות יש סיבה אחת. מייל מאפשר לכל אחד לכתוב את השם שלך בשורת ה-From, ולכן הצד המקבל נעזר ב-DNS שלך כדי להחליט אילו הודעות באמת שלך. אם הרשומות האלה חסרות או נכונות רק בחצי, מייל אמיתי נראה מזויף, ומייל מזויף נראה סביר.</p>
<p>נעבור על הרשומות לפי הסדר שבו הצד המקבל קורא אותן, ואז נעלה למדיניות קשוחה בלי לאבד מייל אמיתי. בסוף תוכל להסתכל על הודעה אחת, לומר איזו בדיקה נכשלה ולמה, ולנעול את הדומיינים שאתה לא שולח מהם.</p>`
    },
    analogy: t(
      "Think of your domain as a company letterhead. SPF is the list at reception of couriers allowed to deliver letters on your behalf. DKIM is a wax seal on each letter, with the seal's pattern published in a public registry so anyone can check it. DMARC is the notice you post saying 'a letter with our letterhead must carry our seal or come from our couriers - if not, shred it (reject) or put it aside (quarantine), and send me a weekly report of what you saw'.",
      "תחשוב על הדומיין שלך כנייר מכתבים רשמי של חברה. SPF היא הרשימה בקבלה של השליחים שמורשים למסור מכתבים בשמך. DKIM הוא חותם שעווה על כל מכתב, והדוגמה של החותם מפורסמת בפנקס ציבורי כדי שכל אחד יוכל לבדוק. DMARC היא ההודעה שאתה תולה: 'מכתב על נייר המכתבים שלנו חייב לשאת את החותם שלנו או להגיע עם השליחים שלנו - אחרת תגרוס אותו (reject) או תשים בצד (quarantine), ותשלח לי דוח שבועי על מה שראית'."
    ),
    sections: [
      {
        h: t("One message, two senders, and the records that check them", "הודעה אחת, שני שולחים, והרשומות שבודקות אותם"),
        body: t(
`<p>The lesson <a href="#/lesson/pr-email-sms">Email, SMS &amp; Push</a> explains how SMTP moves mail and why you use a provider. Here we stay on the DNS side: what to publish, and how to roll it out. One fact explains almost everything that follows, and it's that every message has two senders:</p>
<ul>
<li><strong>Envelope sender</strong> (<code>MAIL FROM</code>, RFC 5321, shows up as <code>Return-Path</code>): the address that bounces go to. <strong>SPF</strong> checks this domain. ESPs, the companies that send mail for you, usually set it to their own domain or to a bounce subdomain like <code>bounce.example.com</code>.</li>
<li><strong>Header From</strong> (the <code>From:</code> of RFC 5322): the address the reader sees. <strong>DMARC</strong> protects this domain. It requires that SPF or DKIM pass <em>for a domain aligned with it</em>.</li>
</ul>
<p>The two can be completely different, and usually nobody notices. Here are all the records of a domain that sends through Google and SendGrid. Don't try to understand the values yet; look at the names on the left, because each check has its own place:</p>
<pre>example.com.                    MX   10 aspmx.l.google.com.
example.com.                    TXT  "v=spf1 include:_spf.google.com include:sendgrid.net ~all"
google._domainkey.example.com.  TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkqh..."
s1._domainkey.example.com.      CNAME s1.domainkey.u1234.wl.sendgrid.net.
_dmarc.example.com.             TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
_mta-sts.example.com.           TXT  "v=STSv1; id=20261201"
_smtp._tls.example.com.         TXT  "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"
default._bimi.example.com.      TXT  "v=BIMI1; l=https://example.com/brand/logo.svg; a=https://example.com/brand/vmc.pem"</pre>
<p>MX says where mail to you arrives. The next four say who may send as you: SPF, two DKIM keys, and DMARC. The last three are about encryption, reports and a logo. To see what your own domain publishes, ask for them one by one:</p>
<pre>$ dig +short MX example.com
$ dig +short TXT example.com | grep spf1
$ dig +short TXT _dmarc.example.com
$ dig +short TXT google._domainkey.example.com   # you must know the selector - see the DKIM-Signature s= tag</pre>
<blockquote>💡 Real world: the quickest truth is a real message. In Gmail use "Show original", or read the <code>Authentication-Results</code> header in any client: it lists the spf, dkim and dmarc verdicts and the domains each one checked.</blockquote>
<p>We'll take them in order. The first question a receiver asks is simple: may this server send for this domain?</p>`,
`<p>השיעור <a href="#/lesson/pr-email-sms">מייל, SMS ו-Push</a> מסביר איך SMTP מעביר מייל ולמה משתמשים בספק. כאן נישאר בצד של ה-DNS: מה לפרסם ואיך לגלגל את זה. עובדה אחת מסבירה כמעט את כל מה שיבוא, והיא שלכל הודעה יש שני שולחים:</p>
<ul>
<li><strong>Envelope sender</strong> (ה-<code>MAIL FROM</code> לפי RFC 5321, שמופיע כ-<code>Return-Path</code>): הכתובת שאליה הולכים ה-bounces. <strong>SPF</strong> בודק את הדומיין הזה. ספקי ESP, החברות ששולחות מייל בשבילך, שמים פה בדרך כלל דומיין משלהן או subdomain ל-bounces כמו <code>bounce.example.com</code>.</li>
<li><strong>Header From</strong> (ה-<code>From:</code> לפי RFC 5322): הכתובת שהקורא רואה. <strong>DMARC</strong> מגן על הדומיין הזה. הוא דורש ש-SPF או DKIM יעברו <em>עבור דומיין שמיושר (aligned) איתו</em>.</li>
</ul>
<p>השניים יכולים להיות שונים לגמרי, ובדרך כלל אף אחד לא שם לב. הנה כל הרשומות של דומיין ששולח דרך Google ודרך SendGrid. אל תנסה עדיין להבין את הערכים. הסתכל על השמות בצד שמאל, כי לכל בדיקה יש מקום משלה:</p>
<pre>example.com.                    MX   10 aspmx.l.google.com.
example.com.                    TXT  "v=spf1 include:_spf.google.com include:sendgrid.net ~all"
google._domainkey.example.com.  TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkqh..."
s1._domainkey.example.com.      CNAME s1.domainkey.u1234.wl.sendgrid.net.
_dmarc.example.com.             TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
_mta-sts.example.com.           TXT  "v=STSv1; id=20261201"
_smtp._tls.example.com.         TXT  "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"
default._bimi.example.com.      TXT  "v=BIMI1; l=https://example.com/brand/logo.svg; a=https://example.com/brand/vmc.pem"</pre>
<p>רשומת ה-MX אומרת לאן מגיע מייל שנשלח אליך. ארבע הבאות אומרות מי רשאי לשלוח בשמך: SPF, שני מפתחות DKIM, ו-DMARC. שלוש האחרונות עוסקות בהצפנה, בדוחות ובלוגו. כדי לראות מה הדומיין שלך מפרסם, שאל עליהן אחת אחת:</p>
<pre>$ dig +short MX example.com
$ dig +short TXT example.com | grep spf1
$ dig +short TXT _dmarc.example.com
$ dig +short TXT google._domainkey.example.com   # you must know the selector - see the DKIM-Signature s= tag</pre>
<blockquote>💡 מהשטח: האמת הכי מהירה היא הודעה אמיתית. ב-Gmail משתמשים ב-"Show original", ובכל client אחר קוראים את ה-header בשם <code>Authentication-Results</code>. הוא מפרט את הפסיקה של spf, של dkim ושל dmarc, ואת הדומיינים שכל אחד מהם בדק.</blockquote>
<p>ניקח אותן לפי הסדר. השאלה הראשונה של הצד המקבל פשוטה: האם השרת הזה רשאי לשלוח בשביל הדומיין הזה?</p>`
        )
      },
      {
        h: t("SPF: which servers may send, and the limit of 10 lookups", "SPF: אילו שרתים רשאים לשלוח, ומגבלת 10 השאילתות"),
        body: t(
`<p>SPF (RFC 7208) answers with a list. It's one TXT record that starts with <code>v=spf1</code> and names the servers that may send for the domain. There must be <strong>exactly one</strong> per name. Two SPF records are a <code>permerror</code>, which is as bad as having none, and it's an easy mistake when a new vendor says "add this TXT record".</p>
<p>The list is built from a few terms. Look at the middle column, because it's the one that causes trouble:</p>
<table><tr><th>Term</th><th>DNS lookups</th><th>Meaning</th></tr>
<tr><td><code>ip4:</code> / <code>ip6:</code></td><td>0</td><td>This address or CIDR may send</td></tr>
<tr><td><code>include:</code></td><td>1 + whatever the included record uses</td><td>Evaluate another domain's SPF</td></tr>
<tr><td><code>a</code>, <code>mx</code>, <code>exists:</code>, <code>redirect=</code></td><td>1 each (mx also resolves each MX host)</td><td>Rarely needed - avoid</td></tr>
<tr><td><code>ptr</code></td><td>1+</td><td>Deprecated - never use</td></tr>
<tr><td><code>-all</code> / <code>~all</code> / <code>?all</code></td><td>0</td><td>Fail / softfail / neutral for everyone else</td></tr></table>
<p>The receiver may do at most <strong>10 lookups</strong> while it evaluates the record, and at most 2 that return nothing ("void lookups"). Go over either limit and the result is <code>permerror</code>, so SPF fails for <em>all</em> your mail and not only for the last vendor you added. Includes contain other includes, so a single <code>include:</code> of a big provider can cost 3-4 lookups. Count one:</p>
<pre># count the lookups yourself, level by level
$ dig +short TXT _spf.google.com
"v=spf1 include:_netblocks.google.com include:_netblocks2.google.com include:_netblocks3.google.com ~all"
# = 1 (the include) + 3 nested = 4 lookups out of your 10</pre>
<p>That's four lookups for one line in your record. Add three more vendors like it and you're over the limit. There are three ways to get back under:</p>
<ul>
<li>Remove senders you no longer use.</li>
<li>Move each ESP to its own bounce subdomain. The subdomain has its own SPF record, and it doesn't count against the root.</li>
<li>Flatten the includes to plain IPs, but only with a tool that re-checks daily, because provider ranges change.</li>
</ul>
<p>And how should the record end, with <code>~all</code> or <code>-all</code>? Once DMARC is enforced, it makes the decision, and <code>~all</code> is the common and safer choice. Some receivers reject a <code>-all</code> failure during the SMTP conversation, before DMARC could accept the message for its valid DKIM signature. That happens with forwarded mail. Use <code>-all</code> on domains that never send.</p>
<blockquote>⚠️ Production tip: SPF breaks on forwarding (the forwarder's IP is not in your record). That is why DKIM, which survives forwarding, is the one you can't skip.</blockquote>
<p>What does DKIM do that a list of servers can't?</p>`,
`<p>SPF (לפי RFC 7208) עונה עם רשימה. זו רשומת TXT אחת שמתחילה ב-<code>v=spf1</code> ומונה את השרתים שרשאים לשלוח בשביל הדומיין. צריכה להיות <strong>בדיוק אחת</strong> לכל שם. שתי רשומות SPF הן <code>permerror</code>, וזה גרוע כמו שאין בכלל. קל ליפול בזה כשספק חדש אומר "תוסיף את רשומת ה-TXT הזו".</p>
<p>הרשימה בנויה מכמה מנגנונים. הסתכל על העמודה האמצעית, כי היא זו שעושה צרות:</p>
<table><tr><th>מנגנון</th><th>שאילתות DNS</th><th>משמעות</th></tr>
<tr><td><code>ip4:</code> / <code>ip6:</code></td><td>0</td><td>הכתובת או ה-CIDR האלה רשאים לשלוח</td></tr>
<tr><td><code>include:</code></td><td>1, ועוד מה שהרשומה הנכללת צורכת</td><td>מעריכים את ה-SPF של דומיין אחר</td></tr>
<tr><td><code>a</code>, <code>mx</code>, <code>exists:</code>, <code>redirect=</code></td><td>1 כל אחד (ו-mx גם פותר כל host של MX)</td><td>כמעט אף פעם לא צריך - להימנע</td></tr>
<tr><td><code>ptr</code></td><td>1 ויותר</td><td>Deprecated - לא להשתמש לעולם</td></tr>
<tr><td><code>-all</code> / <code>~all</code> / <code>?all</code></td><td>0</td><td>fail, softfail או neutral לכל השאר</td></tr></table>
<p>הצד המקבל רשאי לעשות לכל היותר <strong>10 שאילתות</strong> בזמן שהוא מעריך את הרשומה, ולכל היותר 2 שלא מחזירות כלום ("void lookups"). מי שעובר אחת מהמגבלות מקבל <code>permerror</code>, ואז SPF נכשל עבור <em>כל</em> המייל שלך, ולא רק עבור הספק האחרון שהוספת. ה-includes מכילים includes אחרים, ולכן <code>include:</code> אחד של ספק גדול יכול לעלות 3 או 4 שאילתות. בוא נספור אחד:</p>
<pre># count the lookups yourself, level by level
$ dig +short TXT _spf.google.com
"v=spf1 include:_netblocks.google.com include:_netblocks2.google.com include:_netblocks3.google.com ~all"
# = 1 (the include) + 3 nested = 4 lookups out of your 10</pre>
<p>אלה ארבע שאילתות בשביל שורה אחת ברשומה שלך. הוסף עוד שלושה ספקים כאלה ועברת את המגבלה. יש שלוש דרכים לרדת בחזרה:</p>
<ul>
<li>להסיר שולחים שכבר לא בשימוש.</li>
<li>להעביר כל ESP ל-subdomain משלו ל-bounces. ל-subdomain יש רשומת SPF משלו, והיא לא נספרת מול ה-root.</li>
<li>לשטח את ה-includes לכתובות IP רגילות (flattening), אבל רק עם כלי שבודק מחדש כל יום, כי הטווחים של הספקים משתנים.</li>
</ul>
<p>ואיך הרשומה צריכה להסתיים, עם <code>~all</code> או עם <code>-all</code>? כש-DMARC במצב אכיפה הוא זה שמחליט, ו-<code>~all</code> הוא הבחירה הנפוצה והבטוחה יותר. יש צדדים מקבלים שדוחים כישלון של <code>-all</code> כבר בשיחת ה-SMTP, לפני ש-DMARC היה יכול לקבל את ההודעה בזכות חתימת DKIM תקינה. זה קורה עם מייל שהועבר הלאה. בדומיינים שאף פעם לא שולחים, השתמש ב-<code>-all</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: SPF נשבר ב-forwarding (ה-IP של מי שמעביר הלאה לא מופיע ברשומה שלך). בגלל זה DKIM, ששורד forwarding, הוא זה שאסור לוותר עליו.</blockquote>
<p>מה DKIM עושה שרשימה של שרתים לא יכולה?</p>`
        )
      },
      {
        h: t("DKIM: a signature that travels with the message", "DKIM: חתימה שנוסעת יחד עם ההודעה"),
        body: t(
`<p>DKIM doesn't care which server delivered the message. The sending system signs chosen headers and the body with a private key, and adds the signature as a header. That header names the signing domain (<code>d=</code>) and a <strong>selector</strong> (<code>s=</code>), which is simply the name of the key. The receiver fetches the public key from <code>s._domainkey.d</code> and checks.</p>
<p>In the example, connect the values <code>s=</code> and <code>d=</code> in the header to the name in the <code>dig</code> command:</p>
<pre>DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com; s=s202612;
        h=from:to:subject:date:message-id; bh=2jUSOH9N...; b=dzdVyOfAKCdL...

$ dig +short TXT s202612._domainkey.example.com
"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAq3..." "...IDAQAB"
#  a 2048-bit key is ~400 characters: split into several quoted 255-char strings in one TXT record</pre>
<p>Selectors are the reason you can have many keys at once: one per provider, and both old and new during a rotation. In practice:</p>
<ul>
<li><strong>Key size:</strong> 2048-bit RSA. Most receivers still accept 1024-bit, but it's the minimum. Some DNS UIs choke on the long TXT value of a 2048-bit key, and that's what the split into strings is for.</li>
<li><strong>Delegate to providers with CNAMEs</strong> (<code>s1._domainkey CNAME s1.domainkey...sendgrid.net</code>, or Microsoft 365's <code>selector1</code> and <code>selector2</code>). The provider can then rotate keys without you touching DNS.</li>
<li><strong>Rotate the keys you own</strong> every 6-12 months: publish the new selector → switch signing to it → keep the old key published for about a week, for mail in queues and re-checks → revoke it with an empty <code>p=</code>.</li>
<li><strong>Ed25519</strong> DKIM (RFC 8463) exists, but receiver support is incomplete. If you use it, sign with RSA as well.</li>
</ul>
<blockquote>⚠️ Production tip: "DKIM pass" isn't enough for DMARC. A message signed only with <code>d=sendgrid.net</code> passes DKIM but is not aligned with <code>From: example.com</code>. Always set up the provider's custom (branded) DKIM domain.</blockquote>
<p>So a message can pass a check and still not count as yours. The record that decides what counts is DMARC.</p>`,
`<p>ל-DKIM לא אכפת איזה שרת מסר את ההודעה. המערכת השולחת חותמת עם מפתח פרטי על headers נבחרים ועל ה-body, ומוסיפה את החתימה כ-header. ה-header הזה מציין את הדומיין החותם (<code>d=</code>) ואת ה-<strong>selector</strong> (<code>s=</code>), שהוא פשוט השם של המפתח. הצד המקבל שולף את המפתח הציבורי מ-<code>s._domainkey.d</code> ובודק.</p>
<p>בדוגמה, חבר בין הערכים <code>s=</code> ו-<code>d=</code> שב-header לבין השם שבפקודת ה-<code>dig</code>:</p>
<pre>DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com; s=s202612;
        h=from:to:subject:date:message-id; bh=2jUSOH9N...; b=dzdVyOfAKCdL...

$ dig +short TXT s202612._domainkey.example.com
"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAq3..." "...IDAQAB"
#  a 2048-bit key is ~400 characters: split into several quoted 255-char strings in one TXT record</pre>
<p>בזכות ה-selectors אפשר להחזיק כמה מפתחות בבת אחת: אחד לכל ספק, וגם ישן וחדש בזמן רוטציה. בפועל:</p>
<ul>
<li><strong>גודל מפתח:</strong> RSA של 2048-bit. רוב הצדדים המקבלים עדיין מקבלים 1024-bit, אבל זה המינימום. יש ממשקי DNS שנתקעים על ערך ה-TXT הארוך של מפתח 2048-bit, ובשביל זה מפצלים אותו למחרוזות.</li>
<li><strong>Delegation לספקים עם CNAMEs</strong> (<code>s1._domainkey CNAME s1.domainkey...sendgrid.net</code>, או ה-<code>selector1</code> וה-<code>selector2</code> של Microsoft 365). כך הספק יכול להחליף מפתחות בלי שתיגע ב-DNS.</li>
<li><strong>רוטציה למפתחות שבבעלותך</strong>, כל 6 עד 12 חודשים: מפרסמים את ה-selector החדש ← מעבירים את החתימה אליו ← משאירים את המפתח הישן מפורסם בערך שבוע, בשביל מייל שתקוע בתורים ובדיקות חוזרות ← מבטלים אותו עם <code>p=</code> ריק.</li>
<li><strong>Ed25519</strong> קיים גם ב-DKIM (לפי RFC 8463), אבל התמיכה אצל הצדדים המקבלים חלקית. אם אתה משתמש בו, חתום גם עם RSA.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: "DKIM pass" לא מספיק ל-DMARC. הודעה שחתומה רק עם <code>d=sendgrid.net</code> עוברת DKIM, אבל היא לא מיושרת עם <code>From: example.com</code>. תמיד הגדר את דומיין ה-DKIM המותאם (branded) של הספק.</blockquote>
<p>כלומר הודעה יכולה לעבור בדיקה ועדיין לא להיחשב שלך. הרשומה שקובעת מה נחשב היא DMARC.</p>`
        )
      },
      {
        h: t("DMARC: does the check match the From line, and what if not?", "DMARC: האם הבדיקה תואמת ל-From, ומה עושים אם לא"),
        body: t(
`<p>DMARC passes when SPF <em>or</em> DKIM passes, <strong>and</strong> the domain that passed is aligned with the domain in <code>From:</code>. <strong>Relaxed</strong> alignment is the default (<code>adkim=r</code>, <code>aspf=r</code>) and accepts any name under the same organizational domain. <strong>Strict</strong> needs an exact match. The last row here is our lost invoices:</p>
<table><tr><th>From:</th><th>Authenticated domain</th><th>Relaxed</th><th>Strict</th></tr>
<tr><td>news@example.com</td><td>DKIM d=example.com</td><td>aligned</td><td>aligned</td></tr>
<tr><td>news@example.com</td><td>DKIM d=mail.example.com</td><td>aligned</td><td>not aligned</td></tr>
<tr><td>news@example.com</td><td>SPF bounce.example.com</td><td>aligned</td><td>not aligned</td></tr>
<tr><td>news@example.com</td><td>DKIM d=sendgrid.net only</td><td>not aligned</td><td>not aligned</td></tr></table>
<p>The billing tool signed with its vendor's domain, so nothing in the message was tied to yours. When a message fails, your DMARC record tells the receiver what to do with it: nothing (<code>p=none</code>), put it in spam (<code>quarantine</code>), or refuse it (<code>reject</code>).</p>
<p>If you start with <code>reject</code>, you'll block your own forgotten systems. This order doesn't:</p>
<ol>
<li>Publish <code>p=none; rua=mailto:dmarc@example.com</code> and collect the daily aggregate reports for 2-4 weeks.</li>
<li>Find every legitimate source in the reports (CRM, billing, HR, ticketing, the office printer) and give each one aligned DKIM.</li>
<li>Move to <code>p=quarantine</code>, and then to <code>p=reject</code>. Set <code>sp=</code> for subdomains if they need a different policy.</li>
</ol>
<p>Here is the record at the end of the road, and under it one row from a report. In the row, find the IP, the count and the two verdicts:</p>
<pre>_dmarc.example.com. TXT "v=DMARC1; p=reject; sp=reject; adkim=r; aspf=r; rua=mailto:dmarc@example.com"

&lt;!-- one row of an aggregate (rua) report --&gt;
&lt;row&gt;&lt;source_ip&gt;198.51.100.23&lt;/source_ip&gt;&lt;count&gt;412&lt;/count&gt;
  &lt;policy_evaluated&gt;&lt;disposition&gt;none&lt;/disposition&gt;&lt;dkim&gt;fail&lt;/dkim&gt;&lt;spf&gt;fail&lt;/spf&gt;&lt;/policy_evaluated&gt;
&lt;/row&gt;&lt;identifiers&gt;&lt;header_from&gt;example.com&lt;/header_from&gt;&lt;/identifiers&gt;
&lt;!-- 412 messages from an unknown IP: a forgotten sender, or someone spoofing you --&gt;</pre>
<p>412 messages used your name and failed both checks. The row can't tell you whether that's your forgotten CRM or a thief, so somebody has to look up the IP. That's the work of step 2. Two more details:</p>
<ul>
<li>If <code>rua</code> points at another domain, such as a DMARC vendor, that domain must publish <code>example.com._report._dmarc.vendor.com TXT "v=DMARC1"</code>. Vendors do this for you.</li>
<li>The updated standard, <strong>RFC 9989</strong> (May 2026, replacing RFC 7489), keeps existing records valid. It adds <code>np=</code>, a policy for subdomains that don't exist, and deprecates <code>pct=</code>. Ramp up by subdomain instead, or with the new test flag, <code>t=y</code>. Receivers still honour old records.</li>
</ul>
<p>Until a few years ago all this was good practice. Today the big mailboxes demand it.</p>`,
`<p>DMARC עובר כש-SPF <em>או</em> DKIM עוברים, <strong>וגם</strong> הדומיין שעבר מיושר עם הדומיין שב-<code>From:</code>. יישור מסוג <strong>relaxed</strong> הוא ברירת המחדל (<code>adkim=r</code> ו-<code>aspf=r</code>), והוא מקבל כל שם תחת אותו organizational domain. יישור <strong>strict</strong> דורש התאמה מדויקת. השורה האחרונה כאן היא החשבוניות שהלכו לאיבוד:</p>
<table><tr><th>From:</th><th>הדומיין המאומת</th><th>Relaxed</th><th>Strict</th></tr>
<tr><td>news@example.com</td><td>DKIM d=example.com</td><td>מיושר</td><td>מיושר</td></tr>
<tr><td>news@example.com</td><td>DKIM d=mail.example.com</td><td>מיושר</td><td>לא מיושר</td></tr>
<tr><td>news@example.com</td><td>SPF bounce.example.com</td><td>מיושר</td><td>לא מיושר</td></tr>
<tr><td>news@example.com</td><td>רק DKIM d=sendgrid.net</td><td>לא מיושר</td><td>לא מיושר</td></tr></table>
<p>כלי החיוב חתם עם הדומיין של הספק שלו, ולכן שום דבר בהודעה לא היה קשור לדומיין שלך. כשהודעה נכשלת, רשומת ה-DMARC שלך אומרת לצד המקבל מה לעשות איתה: כלום (<code>p=none</code>), להעביר ל-spam (<code>quarantine</code>), או לסרב לקבל (<code>reject</code>).</p>
<p>אם תתחיל ב-<code>reject</code>, תחסום מערכות שלך ששכחת מהן. הסדר הזה לא יחסום אותן:</p>
<ol>
<li>מפרסמים <code>p=none; rua=mailto:dmarc@example.com</code> ואוספים את דוחות ה-aggregate היומיים במשך שבועיים עד ארבעה.</li>
<li>מוצאים בדוחות כל מקור לגיטימי (CRM, חיוב, HR, מערכת tickets, המדפסת במשרד) ונותנים לכל אחד DKIM מיושר.</li>
<li>עוברים ל-<code>p=quarantine</code>, ואז ל-<code>p=reject</code>. מגדירים <code>sp=</code> ל-subdomains אם הם צריכים מדיניות אחרת.</li>
</ol>
<p>הנה הרשומה בסוף הדרך, ומתחתיה שורה אחת מתוך דוח. מצא בשורה את ה-IP, את הכמות ואת שתי הפסיקות:</p>
<pre>_dmarc.example.com. TXT "v=DMARC1; p=reject; sp=reject; adkim=r; aspf=r; rua=mailto:dmarc@example.com"

&lt;!-- one row of an aggregate (rua) report --&gt;
&lt;row&gt;&lt;source_ip&gt;198.51.100.23&lt;/source_ip&gt;&lt;count&gt;412&lt;/count&gt;
  &lt;policy_evaluated&gt;&lt;disposition&gt;none&lt;/disposition&gt;&lt;dkim&gt;fail&lt;/dkim&gt;&lt;spf&gt;fail&lt;/spf&gt;&lt;/policy_evaluated&gt;
&lt;/row&gt;&lt;identifiers&gt;&lt;header_from&gt;example.com&lt;/header_from&gt;&lt;/identifiers&gt;
&lt;!-- 412 messages from an unknown IP: a forgotten sender, or someone spoofing you --&gt;</pre>
<p>412 הודעות השתמשו בשם שלך ונכשלו בשתי הבדיקות. השורה לא יכולה להגיד אם זה ה-CRM ששכחת או גנב, ולכן מישהו צריך לבדוק למי שייך ה-IP. זו העבודה של צעד 2. ועוד שני פרטים:</p>
<ul>
<li>אם ה-<code>rua</code> מצביע על דומיין אחר, למשל של ספק DMARC, הדומיין הזה חייב לפרסם <code>example.com._report._dmarc.vendor.com TXT "v=DMARC1"</code>. הספקים עושים את זה בשבילך.</li>
<li>התקן המעודכן, <strong>RFC 9989</strong> (ממאי 2026, במקום RFC 7489), משאיר רשומות קיימות תקפות. הוא מוסיף את <code>np=</code>, מדיניות ל-subdomains שלא קיימים, ומוציא משימוש את <code>pct=</code>. במקומו מעלים בהדרגה לפי subdomain, או עם דגל הבדיקה החדש, <code>t=y</code>. הצדדים המקבלים עדיין מכבדים רשומות ישנות.</li>
</ul>
<p>עד לפני כמה שנים כל זה היה המלצה טובה. היום תיבות המייל הגדולות דורשות את זה.</p>`
        )
      },
      {
        h: t("What Gmail, Yahoo and Outlook.com require today (and BIMI)", "מה Gmail, Yahoo ו-Outlook.com דורשים היום (ו-BIMI)"),
        body: t(
`<p>The rules have two levels, one for every sender and a stricter one for bulk senders. Check first which column you're in, and then read down it as a to-do list:</p>
<table><tr><th>Requirement</th><th>All senders</th><th>Bulk senders (5,000+/day to that provider)</th></tr>
<tr><td>Authentication</td><td>SPF <em>or</em> DKIM</td><td>SPF <em>and</em> DKIM, plus a DMARC record (<code>p=none</code> is enough)</td></tr>
<tr><td>Alignment</td><td>-</td><td>From: aligned with the SPF or DKIM domain</td></tr>
<tr><td>Infrastructure</td><td>Valid forward and reverse DNS (PTR) for sending IPs, TLS</td><td>Same</td></tr>
<tr><td>Spam rate (Postmaster Tools)</td><td>Under 0.3%, aim under 0.1%</td><td>Same</td></tr>
<tr><td>Unsubscribe</td><td>-</td><td>One-click (<code>List-Unsubscribe</code> + <code>List-Unsubscribe-Post</code>, RFC 8058) for marketing, honoured within 2 days</td></tr></table>
<p>Gmail and Yahoo have enforced these since <strong>February 2024</strong>, and Google has kept tightening the enforcement with temporary and permanent rejections. <strong>Microsoft</strong> applied the same bulk-sender rules to Outlook.com, Hotmail and Live addresses from <strong>5 May 2025</strong>. Mail that doesn't comply is rejected with this line, so search your bounce logs for it:</p>
<pre>550 5.7.515 Access denied, sending domain example.com does not meet the required authentication level.</pre>
<p>That's the code nobody recognized on invoice day. It tells you the problem is authentication, and not the content of the message or the address of the customer.</p>
<p>There's also a reward for finishing the work. <strong>BIMI</strong> shows your logo next to authenticated mail in Gmail, Yahoo and Apple Mail. It requires DMARC at enforcement (<code>quarantine</code> or <code>reject</code>, not <code>none</code>) and a logo in the SVG Tiny PS format. Gmail and Apple also want a certificate: a Verified Mark Certificate, which needs a registered trademark, or a Common Mark Certificate. BIMI is about branding, and it isn't a security control.</p>
<blockquote>💡 Real world: the 5,000/day threshold counts all mail from your domain to that provider, across every ESP, and once you cross it you are treated as bulk for good. Meet the bulk rules on every sending domain; it costs a few DNS records.</blockquote>
<p>Everything so far was about mail you send. Two things are left: the mail that comes to you, and the domains that send nothing.</p>`,
`<p>לכללים יש שתי רמות, אחת לכל שולח ואחת קשוחה יותר ל-bulk senders, כלומר למי ששולח הרבה. בדוק קודם באיזו עמודה אתה, ואז קרא אותה מלמעלה למטה כרשימת משימות:</p>
<table><tr><th>דרישה</th><th>כל השולחים</th><th>Bulk senders (יותר מ-5,000 ביום לאותו ספק)</th></tr>
<tr><td>אימות</td><td>SPF <em>או</em> DKIM</td><td>SPF <em>וגם</em> DKIM, ועוד רשומת DMARC (<code>p=none</code> מספיק)</td></tr>
<tr><td>Alignment</td><td>-</td><td>ה-From: מיושר עם הדומיין של SPF או של DKIM</td></tr>
<tr><td>תשתית</td><td>DNS תקין קדימה ואחורה (PTR) ל-IPs השולחים, ו-TLS</td><td>אותו דבר</td></tr>
<tr><td>שיעור spam (ב-Postmaster Tools)</td><td>מתחת ל-0.3%, והיעד מתחת ל-0.1%</td><td>אותו דבר</td></tr>
<tr><td>הסרה מרשימה</td><td>-</td><td>One-click (<code>List-Unsubscribe</code> ועוד <code>List-Unsubscribe-Post</code>, לפי RFC 8058) ל-marketing, ומכבדים את הבקשה תוך יומיים</td></tr></table>
<p>Gmail ו-Yahoo אוכפים את זה מאז <strong>פברואר 2024</strong>, ו-Google ממשיכים להדק את האכיפה עם דחיות זמניות וקבועות. <strong>Microsoft</strong> החילו את אותם כללי bulk sender על כתובות Outlook.com, Hotmail ו-Live החל מ-<strong>5 במאי 2025</strong>. מייל שלא עומד בכללים נדחה עם השורה הזו, אז חפש אותה בלוגים של ה-bounces:</p>
<pre>550 5.7.515 Access denied, sending domain example.com does not meet the required authentication level.</pre>
<p>זה הקוד שאף אחד לא הכיר ביום החשבוניות. הוא אומר שהבעיה היא באימות, ולא בתוכן ההודעה או בכתובת של הלקוח.</p>
<p>יש גם פרס למי שמסיים את העבודה. <strong>BIMI</strong> מציג את הלוגו שלך ליד מייל מאומת ב-Gmail, ב-Yahoo וב-Apple Mail. הוא דורש DMARC במצב אכיפה (<code>quarantine</code> או <code>reject</code>, לא <code>none</code>) ולוגו בפורמט SVG Tiny PS. ב-Gmail וב-Apple רוצים גם תעודה: Verified Mark Certificate, שדורשת סימן מסחרי רשום, או Common Mark Certificate. BIMI הוא עניין של מיתוג, והוא לא בקרת אבטחה.</p>
<blockquote>💡 מהשטח: הסף של 5,000 ביום סופר את כל המייל מהדומיין שלך לאותו ספק, מכל ה-ESPs ביחד, וברגע שעברת אותו מתייחסים אליך כ-bulk לתמיד. עמוד בכללי ה-bulk בכל דומיין ששולח. זה עולה כמה רשומות DNS.</blockquote>
<p>כל מה שראינו עד עכשיו עסק במייל שאתה שולח. נשארו שני דברים: המייל שמגיע אליך, והדומיינים שלא שולחים כלום.</p>`
        )
      },
      {
        h: t("Mail coming in, and locking the domains that send nothing", "המייל שנכנס, ונעילת הדומיינים שלא שולחים כלום"),
        body: t(
`<p>Mail servers encrypt between them with STARTTLS, but only if both sides happen to offer it. An attacker on the path can remove the offer, and then read your inbound mail. <strong>MTA-STS</strong> (RFC 8461) lets you publish "my MX hosts always do TLS with a valid certificate". <strong>TLS-RPT</strong> (RFC 8460) asks senders to report daily when TLS to you failed.</p>
<p>MTA-STS has two parts, a DNS record that says a policy exists, and a small text file on HTTPS with the policy itself. In the file, look at the line <code>mode</code>:</p>
<pre>_mta-sts.example.com.   TXT "v=STSv1; id=20261201"      ; change id whenever the policy changes
_smtp._tls.example.com. TXT "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"

$ curl -s https://mta-sts.example.com/.well-known/mta-sts.txt
version: STSv1
mode: testing          # read TLS-RPT reports for a few weeks, then: enforce
mx: aspmx.l.google.com
mx: *.aspmx.l.google.com
max_age: 604800</pre>
<p>The host of the policy needs a valid HTTPS certificate, and a static site is enough for it. In <code>testing</code> nothing is blocked and you only get reports. Once the reports are clean, move to <code>enforce</code>.</p>
<p>The other side is your <strong>parked and non-sending domains</strong>: the old brand, the typo variant, the name bought for a campaign. Forgers like them because nobody is watching. For every domain you own that sends no mail, publish these four records:</p>
<pre>example.org.             TXT "v=spf1 -all"
example.org.             MX  0 .                         ; null MX (RFC 7505): accepts no mail
_dmarc.example.org.      TXT "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:dmarc@example.com"
*._domainkey.example.org. TXT "v=DKIM1; p="               ; optional: no valid DKIM keys</pre>
<p>Together they say: nobody sends from here, nobody receives here, and refuse whatever claims otherwise.</p>
<blockquote>⚠️ Production tip: a subdomain with no records of its own inherits nothing from the apex SPF, because SPF is per name. DMARC's <code>sp=</code> (and <code>np=</code> in RFC 9989) is what protects <code>anything.example.com</code> from being used in a forged From:.</blockquote>
<p>Back to the two problems we started with. The invoices are fixed by a DKIM key for your own domain in the billing tool, and the fake message is stopped by <code>p=reject</code>, but only after the reports show that every real sender is aligned. Remember what each one checks: SPF the server, DKIM the message, DMARC the match to the From line. To choose and run the service that sends the mail, continue to <a href="#/lesson/email-sending-infra">email sending infrastructure</a>, and before you move these records to another provider read <a href="#/lesson/domains-registrar-dns-hosting">moving a domain's DNS</a>.</p>`,
`<p>שרתי מייל מצפינים ביניהם עם STARTTLS, אבל רק אם שני הצדדים במקרה מציעים את זה. תוקף שיושב בדרך יכול להסיר את ההצעה, ואז לקרוא את המייל הנכנס שלך. התקן <strong>MTA-STS</strong> (לפי RFC 8461) מאפשר לך לפרסם "ה-MX hosts שלי תמיד עושים TLS עם תעודה תקפה". התקן <strong>TLS-RPT</strong> (לפי RFC 8460) מבקש מהשולחים לדווח כל יום כשה-TLS אליך נכשל.</p>
<p>ל-MTA-STS יש שני חלקים, רשומת DNS שאומרת שקיימת מדיניות, וקובץ טקסט קטן ב-HTTPS עם המדיניות עצמה. בקובץ, הסתכל על השורה <code>mode</code>:</p>
<pre>_mta-sts.example.com.   TXT "v=STSv1; id=20261201"      ; change id whenever the policy changes
_smtp._tls.example.com. TXT "v=TLSRPTv1; rua=mailto:tlsrpt@example.com"

$ curl -s https://mta-sts.example.com/.well-known/mta-sts.txt
version: STSv1
mode: testing          # read TLS-RPT reports for a few weeks, then: enforce
mx: aspmx.l.google.com
mx: *.aspmx.l.google.com
max_age: 604800</pre>
<p>ה-host של המדיניות צריך תעודת HTTPS תקפה, ואתר סטטי מספיק בשביל זה. במצב <code>testing</code> שום דבר לא נחסם ורק מקבלים דוחות. כשהדוחות נקיים, עוברים ל-<code>enforce</code>.</p>
<p>הצד השני הוא <strong>הדומיינים החונים ואלה שלא שולחים</strong>: המותג הישן, השם עם טעות ההקלדה, הדומיין שנקנה לקמפיין. זייפנים אוהבים אותם כי אף אחד לא מסתכל. לכל דומיין בבעלותך שלא שולח מייל, פרסם את ארבע הרשומות האלה:</p>
<pre>example.org.             TXT "v=spf1 -all"
example.org.             MX  0 .                         ; null MX (RFC 7505): accepts no mail
_dmarc.example.org.      TXT "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:dmarc@example.com"
*._domainkey.example.org. TXT "v=DKIM1; p="               ; optional: no valid DKIM keys</pre>
<p>ביחד הן אומרות: אף אחד לא שולח מכאן, אף אחד לא מקבל כאן, ותסרבו לכל מה שטוען אחרת.</p>
<blockquote>⚠️ טיפ לפרודקשן: subdomain בלי רשומות משלו לא יורש שום דבר מה-SPF של ה-apex, כי SPF הוא לכל שם בנפרד. ה-<code>sp=</code> של DMARC (וה-<code>np=</code> ב-RFC 9989) הוא מה שמגן על <code>anything.example.com</code> מפני שימוש ב-From מזויף.</blockquote>
<p>ובחזרה לשתי הבעיות שפתחנו איתן. את החשבוניות פותר מפתח DKIM לדומיין שלך בתוך כלי החיוב, ואת ההודעה המזויפת עוצר <code>p=reject</code>, אבל רק אחרי שהדוחות מראים שכל שולח אמיתי מיושר. זכור מה כל אחד בודק: SPF את השרת, DKIM את ההודעה, ו-DMARC את ההתאמה לשורת ה-From. כדי לבחור ולהפעיל את השירות ששולח את המייל, המשך אל <a href="#/lesson/email-sending-infra">התשתית לשליחת מייל</a>, ולפני שאתה מעביר את הרשומות האלה לספק אחר קרא את <a href="#/lesson/domains-registrar-dns-hosting">השיעור על העברת DNS של דומיין</a>.</p>`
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
