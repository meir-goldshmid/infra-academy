window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Networking, part 3: IPv6, HTTP caching, DDoS & edge, gRPC in production,
   DNS operations  (track: networking, order 30-34)
   ========================================================================= */
(function () {
  var L = window.INFRA.lessons, G = window.INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* ------------------------------------------------------------ net-ipv6 */
  L.push({
    id: "net-ipv6",
    track: "networking",
    order: 30,
    icon: "🌐",
    level: 2,
    minutes: 17,
    title: t("IPv6 in Practice", "IPv6 בפרקטיקה"),
    tldr: t(
      "IPv6 gives every device a globally routable 128-bit address, every subnet is a /64, hosts configure themselves (SLAAC), NAT disappears and a stateful firewall does the protecting - and since AWS charges for every public IPv4, dual-stack is now a cost decision, not a hobby.",
      "IPv6 נותן לכל מכשיר כתובת גלובלית של 128 ביט, כל subnet הוא /64, ה-hosts מגדירים את עצמם לבד (SLAAC), ה-NAT נעלם ו-firewall עם state עושה את ההגנה - ומאז ש-AWS גובה כסף על כל IPv4 ציבורי, dual-stack הוא החלטה כלכלית ולא תחביב."
    ),
    intro: t(
`<p>The AWS bill has a line you haven't noticed before: public IPv4 addresses. Somebody suggests IPv6, you enable it on the load balancer and add an AAAA record, and everything seems fine. A week later one customer writes that the site "sometimes takes a moment to open", and another can't download large files.</p>
<p>IPv6 isn't IPv4 with longer addresses. Subnets, address assignment and protection all work a little differently, and those differences are where the surprises come from. In this lesson we'll read the addresses, see how a host gets one, what replaces NAT, and what each cloud offers. By the end you'll know how to find both of those customers' problems.</p>`,
`<p>בחשבון של AWS יש שורה שלא שמת לב אליה קודם: כתובות IPv4 ציבוריות. מישהו מציע IPv6, אתה מפעיל אותו על ה-load balancer ומוסיף רשומת AAAA, והכול נראה בסדר. שבוע אחר כך לקוח אחד כותב שהאתר "לפעמים לוקח רגע להיפתח", ולקוח אחר לא מצליח להוריד קבצים גדולים.</p>
<p>IPv6 הוא לא IPv4 עם כתובות ארוכות יותר. ה-subnets, חלוקת הכתובות וההגנה עובדים קצת אחרת, ומההבדלים האלה מגיעות ההפתעות. בשיעור הזה נקרא את הכתובות, נראה איך host מקבל אחת, מה מחליף את ה-NAT ומה כל ענן מציע. בסוף תדע איך למצוא את הבעיות של שני הלקוחות האלה.</p>`
    ),
    analogy: t(
      "IPv4 is a crowded apartment building with one street address: everyone shares the front door (NAT) and the doorman keeps a notebook of who ordered which pizza. IPv6 gives every apartment its own street address - so many that each building gets more addresses than there are grains of sand. You don't need the doorman's notebook anymore, but you still need a lock on every door (the firewall).",
      "IPv4 זה בניין דירות צפוף עם כתובת רחוב אחת: כולם חולקים את דלת הכניסה (NAT) והשומר מחזיק מחברת של מי הזמין איזה פיצה. IPv6 נותן לכל דירה כתובת רחוב משלה - כל כך הרבה שכל בניין מקבל יותר כתובות ממספר גרגירי החול. אתה כבר לא צריך את המחברת של השומר, אבל עדיין צריך מנעול על כל דלת (ה-firewall)."
    ),
    sections: [
      {
        h: t("Reading an IPv6 address without fear", "לקרוא כתובת IPv6 בלי להיבהל"),
        body: t(
`<p>An IPv6 address is <strong>128 bits</strong>, written as 8 groups of 16 bits in hex, separated by colons. Nobody wants to write all of that, so there are two shortening rules:</p>
<ol>
<li>Drop the leading zeros in each group: <code>0db8</code> → <code>db8</code>, <code>0000</code> → <code>0</code>.</li>
<li>Replace <strong>one</strong> run of consecutive all-zero groups with <code>::</code>. You can do it only once, otherwise the address is ambiguous.</li>
</ol>
<p>Here is one address, shortened step by step, and two special ones that you'll see everywhere:</p>
<pre>2001:0db8:0000:0000:0000:ff00:0042:8329
2001:db8:0:0:0:ff00:42:8329      # rule 1
2001:db8::ff00:42:8329           # rule 2
::1                              # loopback (like 127.0.0.1)
::                               # unspecified (like 0.0.0.0)</pre>
<p>The beginning of an address tells you what kind it is. These are the prefixes worth recognizing:</p>
<table>
<tr><th>Prefix</th><th>Meaning</th></tr>
<tr><td><code>2000::/3</code></td><td>Global unicast (public, routable)</td></tr>
<tr><td><code>fe80::/10</code></td><td>Link-local - every interface has one, never routed</td></tr>
<tr><td><code>fc00::/7</code> (in practice <code>fd00::/8</code>)</td><td>Unique Local Addresses (ULA) - the "RFC 1918" of IPv6</td></tr>
<tr><td><code>ff00::/8</code></td><td>Multicast (IPv6 has no broadcast at all)</td></tr>
<tr><td><code>2001:db8::/32</code></td><td>Documentation only (like 203.0.113.0/24)</td></tr>
<tr><td><code>64:ff9b::/96</code></td><td>NAT64 well-known prefix (IPv4 embedded in the last 32 bits)</td></tr>
</table>
<p>Two small syntax traps remain. In URLs and host:port strings the address needs brackets, <code>http://[2001:db8::10]:8080/</code>, or the port gets lost among the colons. And a link-local address needs a zone, <code>ping fe80::1%eth0</code>, because the same fe80 address can exist on every link.</p>
<p>You'd never type such an address by hand on every machine. So where does a host get it?</p>`,
`<p>כתובת IPv6 היא <strong>128 ביט</strong>, שנכתבים כ-8 קבוצות של 16 ביט ב-hex, מופרדות בנקודתיים. אף אחד לא רוצה לכתוב את כל זה, ולכן יש שני כללי קיצור:</p>
<ol>
<li>מורידים אפסים מובילים בכל קבוצה: <code>0db8</code> ← <code>db8</code>, <code>0000</code> ← <code>0</code>.</li>
<li>מחליפים רצף <strong>אחד</strong> של קבוצות שכולן אפס ב-<code>::</code>. מותר לעשות את זה רק פעם אחת, אחרת הכתובת דו-משמעית.</li>
</ol>
<p>הנה כתובת אחת שמתקצרת צעד אחר צעד, ושתי כתובות מיוחדות שתראה בכל מקום:</p>
<pre>2001:0db8:0000:0000:0000:ff00:0042:8329
2001:db8:0:0:0:ff00:42:8329      # rule 1
2001:db8::ff00:42:8329           # rule 2
::1                              # loopback (like 127.0.0.1)
::                               # unspecified (like 0.0.0.0)</pre>
<p>תחילת הכתובת אומרת לך מאיזה סוג היא. אלה ה-prefixes ששווה לזהות:</p>
<table>
<tr><th>Prefix</th><th>משמעות</th></tr>
<tr><td><code>2000::/3</code></td><td>Global unicast (ציבורי, ניתן לניתוב)</td></tr>
<tr><td><code>fe80::/10</code></td><td>Link-local - לכל interface יש אחת, אף פעם לא מנותבת</td></tr>
<tr><td><code>fc00::/7</code> (בפועל <code>fd00::/8</code>)</td><td>Unique Local Addresses (ULA) - ה-"RFC 1918" של IPv6</td></tr>
<tr><td><code>ff00::/8</code></td><td>Multicast (ל-IPv6 אין broadcast בכלל)</td></tr>
<tr><td><code>2001:db8::/32</code></td><td>לתיעוד בלבד (כמו 203.0.113.0/24)</td></tr>
<tr><td><code>64:ff9b::/96</code></td><td>ה-prefix הידוע של NAT64 (כתובת IPv4 משובצת ב-32 הביטים האחרונים)</td></tr>
</table>
<p>נשארו שתי מלכודות תחביר קטנות. ב-URL ובמחרוזות host:port הכתובת צריכה סוגריים מרובעים, <code>http://[2001:db8::10]:8080/</code>, אחרת ה-port הולך לאיבוד בין הנקודתיים. וכתובת link-local צריכה zone, <code>ping fe80::1%eth0</code>, כי אותה כתובת fe80 יכולה להופיע על כל link.</p>
<p>ברור שלא תקליד כתובת כזאת ידנית על כל מכונה. אז מאיפה host מקבל אותה?</p>`
        )
      },
      {
        h: t("Every subnet is a /64, and hosts configure themselves", "כל subnet הוא /64, וה-hosts מגדירים את עצמם"),
        body: t(
`<p>The first 64 bits of an address are the <strong>network prefix</strong>, and the last 64 are the <strong>interface ID</strong>. A LAN or subnet is always a <strong>/64</strong>, which holds 2<sup>64</sup> ≈ 1.8×10<sup>19</sup> addresses. So you never run out inside a subnet, and you never size subnets by host count again. Your ISP or cloud typically gives you a <strong>/48</strong> or a <strong>/56</strong>, and you cut /64s out of it (a /56 = 256 subnets, a /48 = 65,536).</p>
<p>A host can get its address in one of four ways:</p>
<ul>
<li><strong>SLAAC</strong> (Stateless Address Autoconfiguration): the router multicasts a <strong>Router Advertisement (RA)</strong> with the /64 prefix, and the host invents its own interface ID. It's random per RFC 7217, or a privacy address per RFC 8981 (which replaced RFC 4941), or the old EUI-64 that is based on the MAC. The host checks for duplicates (DAD) and is done. DNS servers can come in the RA too (RDNSS, RFC 8106). SLAAC only works on a /64.</li>
<li><strong>DHCPv6 stateful</strong> (RA "M" flag): a server hands out addresses and keeps leases, which is what enterprises with IPAM want. Note that <strong>Android does not support stateful DHCPv6</strong>, so phones on such a network get no IPv6.</li>
<li><strong>DHCPv6 stateless</strong> (RA "O" flag): the address comes from SLAAC, and extra options (DNS, NTP) come from DHCPv6.</li>
<li><strong>DHCPv6-PD</strong> (prefix delegation): a router asks upstream for a whole prefix, e.g. a /56. This is how home routers and Kubernetes CNIs get ranges.</li>
</ul>
<p>There is no ARP. <strong>Neighbor Discovery (NDP)</strong>, which runs over ICMPv6, replaces it. Every interface also has a <strong>link-local</strong> fe80:: address, and the default gateway is usually the router's link-local address. So when <code>ip -6 route</code> shows <code>default via fe80::1 dev eth0</code>, that's normal, not a bug.</p>
<blockquote>⚠️ Production tip: never block all of ICMPv6. NDP (types 133-137) is how hosts find the router and each other. Routers also never fragment IPv6 packets, so Path MTU Discovery depends on ICMPv6 type 2, "Packet Too Big". Block it and you get the classic black hole: the TCP handshake works, and large responses hang forever.</blockquote>
<p>That's the customer who can't download large files. But if every host has a public address, who protects it?</p>`,
`<p>64 הביטים הראשונים בכתובת הם ה-<strong>network prefix</strong>, ו-64 האחרונים הם ה-<strong>interface ID</strong>. LAN או subnet הוא תמיד <strong>/64</strong>, ויש בו <bdi dir="ltr">2<sup>64</sup> ≈ 1.8×10<sup>19</sup></bdi> כתובות. לכן אף פעם לא נגמרות כתובות בתוך subnet, ואף פעם לא מתכננים יותר גודל subnet לפי מספר hosts. ספק האינטרנט או הענן נותן לך בדרך כלל <strong>/48</strong> או <strong>/56</strong>, ואתה חותך ממנו טווחי /64 (ב-/56 יש 256 subnets, וב-/48 יש 65,536).</p>
<p>host יכול לקבל את הכתובת שלו באחת מארבע דרכים:</p>
<ul>
<li><strong>SLAAC</strong> (Stateless Address Autoconfiguration): הראוטר שולח ב-multicast הודעת <strong>Router Advertisement (RA)</strong> עם ה-prefix של ה-/64, וה-host ממציא לעצמו interface ID. הוא אקראי לפי RFC 7217, או כתובת פרטיות לפי RFC 8981 (שהחליף את RFC 4941), או ה-EUI-64 הישן שמבוסס על ה-MAC. ה-host בודק שאין כפילות (DAD), וזהו. גם שרתי DNS יכולים להגיע ב-RA (RDNSS, RFC 8106). SLAAC עובד רק על /64.</li>
<li><strong>DHCPv6 stateful</strong> (דגל "M" ב-RA): שרת מחלק כתובות ומחזיק leases, וזה מה שארגונים עם IPAM רוצים. שים לב ש-<strong>Android לא תומך ב-DHCPv6 stateful</strong>, כך שטלפונים ברשת כזאת לא מקבלים IPv6 בכלל.</li>
<li><strong>DHCPv6 stateless</strong> (דגל "O" ב-RA): הכתובת מגיעה מ-SLAAC, והגדרות נוספות (DNS, NTP) מגיעות מ-DHCPv6.</li>
<li><strong>DHCPv6-PD</strong> (prefix delegation): ראוטר מבקש מלמעלה prefix שלם, למשל /56. ככה ראוטרים ביתיים ו-CNI-ים של Kubernetes מקבלים טווחים.</li>
</ul>
<p>אין כאן ARP. מחליף אותו <strong>Neighbor Discovery (NDP)</strong>, שרץ מעל ICMPv6. לכל interface יש גם כתובת <strong>link-local</strong> מסוג fe80::, וה-default gateway הוא בדרך כלל כתובת ה-link-local של הראוטר. לכן כש-<code>ip -6 route</code> מראה <code>default via fe80::1 dev eth0</code>, זה תקין ולא באג.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תחסום את כל ה-ICMPv6. דרך NDP (סוגים 133-137) ה-hosts מוצאים את הראוטר ואחד את השני. חוץ מזה, ראוטרים אף פעם לא מפצלים חבילות IPv6, ולכן ה-Path MTU Discovery תלוי ב-ICMPv6 סוג 2, "Packet Too Big". חסום אותו ותקבל את ה-black hole הקלאסי: ה-handshake של TCP עובד, ותשובות גדולות נתקעות לנצח.</blockquote>
<p>זה הלקוח שלא מצליח להוריד קבצים גדולים. אבל אם לכל host יש כתובת ציבורית, מי מגן עליו?</p>`
        )
      },
      {
        h: t("Without NAT, who protects you?", "בלי NAT, מי מגן עליך?"),
        body: t(
`<p>With IPv6 every instance and Pod can have a <strong>globally unique, routable</strong> address. In IPv4, NAT had an accidental side effect, "nobody can connect in", and people mistook it for security. In IPv6 you ask for the same effect explicitly, with these pieces:</p>
<ul>
<li>A <strong>stateful firewall</strong> (Security Groups, NSGs, firewall rules) allows outbound and return traffic and denies unsolicited inbound. Remember that IPv4 and IPv6 rules are separate: a rule for <code>0.0.0.0/0</code> does <em>not</em> cover <code>::/0</code>.</li>
<li>The <strong>AWS Egress-Only Internet Gateway</strong> gives private subnets outbound-only IPv6. It's the equivalent of a NAT Gateway, but without address translation and without a per-GB processing charge.</li>
<li><strong>NAT64 + DNS64</strong> lets an IPv6-only workload reach an IPv4-only service. (GitHub's API was famously IPv4-only for years.) DNS64 synthesizes an AAAA record like <code>64:ff9b::8c52:7904</code> (= 140.82.121.4), and a NAT64 gateway translates. On AWS, you enable DNS64 on the subnet and route <code>64:ff9b::/96</code> to a NAT Gateway.</li>
</ul>
<p>Together, on AWS, they become three routes in the route table of a private subnet:</p>
<pre># AWS: route table for an IPv6 private subnet
::/0            -> eigw-0abc...      # egress-only IGW
64:ff9b::/96    -> nat-0def...       # NAT64 for IPv4-only destinations
0.0.0.0/0       -> nat-0def...       # (if the subnet is dual-stack)</pre>
<p>Native IPv6 traffic leaves through the egress-only gateway. Only destinations that still speak nothing but IPv4 go through the NAT Gateway, and only they pay for it.</p>
<blockquote>💡 Real world: per-IP rate limiting breaks on IPv6. One home or one VM can rotate through 2<sup>64</sup> addresses, so a limiter keyed on the full address is trivially bypassed. Key IPv6 clients on their <strong>/64</strong> (some WAFs use /56 or /48 for aggressive cases).</blockquote>
<p>That already saves some NAT money. How large is the rest of the bill?</p>`,
`<p>ב-IPv6 לכל instance ולכל Pod יכולה להיות כתובת <strong>ייחודית גלובלית וניתנת לניתוב</strong>. ב-IPv4 הייתה ל-NAT תופעת לוואי מקרית, "אף אחד לא יכול להתחבר פנימה", ואנשים חשבו בטעות שהיא אבטחה. ב-IPv6 מבקשים את אותו אפקט במפורש, בעזרת החלקים האלה:</p>
<ul>
<li><strong>Stateful firewall</strong> (Security Groups, NSGs, חוקי firewall) מאפשר יציאה ותעבורה חוזרת, וחוסם כניסה שלא התבקשה. זכור שחוקי IPv4 ו-IPv6 נפרדים: חוק ל-<code>0.0.0.0/0</code> <em>לא</em> מכסה את <code>::/0</code>.</li>
<li>ה-<strong>Egress-Only Internet Gateway</strong> של AWS נותן ל-subnets פרטיים יציאה בלבד ב-IPv6. הוא המקבילה של NAT Gateway, אבל בלי תרגום כתובות ובלי חיוב לפי GB.</li>
<li>השילוב <strong>NAT64 + DNS64</strong> מאפשר ל-workload שהוא IPv6-only להגיע לשירות שהוא IPv4-only. (ה-API של GitHub היה מפורסם בתור IPv4-only במשך שנים.) ה-DNS64 מייצר רשומת AAAA כמו <code>64:ff9b::8c52:7904</code> (= 140.82.121.4), ו-gateway של NAT64 מתרגם. ב-AWS מפעילים DNS64 על ה-subnet ומנתבים את <code>64:ff9b::/96</code> ל-NAT Gateway.</li>
</ul>
<p>ב-AWS, כל אלה ביחד הופכים לשלושה routes ב-route table של subnet פרטי:</p>
<pre># AWS: route table for an IPv6 private subnet
::/0            -> eigw-0abc...      # egress-only IGW
64:ff9b::/96    -> nat-0def...       # NAT64 for IPv4-only destinations
0.0.0.0/0       -> nat-0def...       # (if the subnet is dual-stack)</pre>
<p>תעבורת IPv6 רגילה יוצאת דרך ה-egress-only gateway. רק יעדים שעדיין מדברים IPv4 בלבד עוברים דרך ה-NAT Gateway, ורק עליהם משלמים.</p>
<blockquote>💡 מהשטח: rate limiting לפי IP נשבר ב-IPv6. בית אחד או VM אחד יכולים להחליף בין <bdi dir="ltr">2<sup>64</sup></bdi> כתובות, ולכן limiter שהמפתח שלו הוא הכתובת המלאה נעקף בקלות. במקום זה, המפתח ללקוחות IPv6 צריך להיות ה-<strong>/64</strong> שלהם (חלק מה-WAF-ים משתמשים ב-/56 או /48 במקרים אגרסיביים).</blockquote>
<p>זה כבר חוסך חלק מהכסף על NAT. כמה גדול שאר החשבון?</p>`
        )
      },
      {
        h: t("What IPv4 costs now, and dual-stack in each cloud", "כמה עולה היום IPv4, ואיך נראה dual-stack בכל ענן"),
        body: t(
`<p>IPv4 addresses have run out. IANA handed out its last blocks in 2011, RIPE (Europe/Middle East) ran out in November 2019, and addresses now trade on a market for tens of dollars each. Since <strong>1 Feb 2024 AWS charges $0.005/hour for every public IPv4</strong>, in use or idle, Elastic IP or auto-assigned, on EC2, ALB, NAT Gateway, RDS and so on.</p>
<p>That's ~$3.65/month, or ~$44/year per address. It sounds small until you count: an ALB across 3 AZs holds at least 3, and a fleet of 400 instances with public IPs costs ~$17.5k/year just in addresses. The free <strong>Public IP Insights</strong> in VPC IPAM will find them for you.</p>
<p>In practice the way out is <strong>dual-stack</strong>, where a resource has both an IPv4 and an IPv6 address. The clouds don't model it in the same way:</p>
<table>
<tr><th>Cloud</th><th>Dual-stack model</th></tr>
<tr><td>AWS</td><td>Associate a /56 (Amazon-provided or BYOIP) to the VPC, a /64 per subnet. IPv6-only subnets exist. ALB/NLB support <code>dualstack</code>; ALB can even be dual-stack "without public IPv4". IPv6 addresses are free.</td></tr>
<tr><td>Azure</td><td>Add an IPv6 range to the VNet (/48 typical) and a /64 per subnet; NICs get IPv4 + IPv6 ipconfigs; Standard Load Balancer and public IPv6 addresses. IPv6-only VNets are not supported - dual-stack only.</td></tr>
<tr><td>GCP</td><td>Subnet stack type <code>IPV4_IPV6</code> (or IPv6-only) with internal (ULA) or external IPv6; each VM interface gets a <strong>/96</strong>. Global external LB terminates IPv6 and proxies to IPv4 backends.</td></tr>
</table>
<p><strong>Kubernetes</strong> dual-stack is GA since 1.23. The cluster gets Pod and Service CIDRs of both families, every Pod gets two IPs, and each Service chooses its families:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: web }
spec:
  ipFamilyPolicy: PreferDualStack     # SingleStack | PreferDualStack | RequireDualStack
  ipFamilies: [IPv6, IPv4]            # first = primary (.spec.clusterIP)
  selector: { app: web }
  ports: [{ port: 80, targetPort: 8080 }]</pre>
<p><code>PreferDualStack</code> means "both if the cluster can, one if it can't", and the first family in the list decides what <code>.spec.clusterIP</code> shows.</p>
<p>EKS takes another path. An <strong>IPv6 cluster</strong> is IPv6-only for Pods, which get addresses from a per-node /80 prefix. That ends Pod IP exhaustion in your VPC, and egress to IPv4 destinations is SNATed to the node's IPv4 address.</p>
<p>So now a name has both an A and an AAAA record. Which one will the client use?</p>`,
`<p>כתובות ה-IPv4 נגמרו. IANA חילקה את הבלוקים האחרונים שלה ב-2011, אצל RIPE (אירופה והמזרח התיכון) הן נגמרו בנובמבר 2019, והיום כתובות נסחרות בשוק בעשרות דולרים כל אחת. מאז <strong>1 בפברואר 2024 AWS גובה $0.005 לשעה על כל IPv4 ציבורי</strong>, בשימוש או לא, Elastic IP או אוטומטי, על EC2, ALB, NAT Gateway, RDS ועוד.</p>
<p>זה בערך $3.65 לחודש, או בערך $44 לשנה לכתובת. זה נשמע קטן עד שסופרים: ALB על 3 AZs מחזיק לפחות 3, וצי של 400 instances עם IP ציבורי עולה בערך $17.5k בשנה רק על כתובות. הכלי החינמי <strong>Public IP Insights</strong>, שנמצא ב-VPC IPAM, ימצא לך אותן.</p>
<p>בפועל הדרך החוצה היא <strong>dual-stack</strong>, שבה למשאב יש גם כתובת IPv4 וגם כתובת IPv6. כל ענן בנה את זה קצת אחרת:</p>
<table>
<tr><th>ענן</th><th>מודל dual-stack</th></tr>
<tr><td>AWS</td><td>משייכים /56 (של Amazon או BYOIP) ל-VPC, ו-/64 לכל subnet. יש גם subnets שהם IPv6-only. ALB ו-NLB תומכים ב-<code>dualstack</code>; ALB יכול אפילו להיות dual-stack "בלי IPv4 ציבורי". כתובות IPv6 בחינם.</td></tr>
<tr><td>Azure</td><td>מוסיפים טווח IPv6 ל-VNet (בדרך כלל /48) ו-/64 לכל subnet; ל-NIC יש ipconfig של IPv4 ושל IPv6; Standard Load Balancer וכתובות IPv6 ציבוריות. VNet שהוא IPv6-only לא נתמך - רק dual-stack.</td></tr>
<tr><td>GCP</td><td>ל-subnet יש stack type <code>IPV4_IPV6</code> (או IPv6-only) עם IPv6 פנימי (ULA) או חיצוני; כל interface של VM מקבל <strong>/96</strong>. ה-LB החיצוני הגלובלי מסיים IPv6 ומעביר ל-backends ב-IPv4.</td></tr>
</table>
<p>ב-<strong>Kubernetes</strong> ה-dual-stack הוא GA מאז 1.23. ל-cluster יש CIDR של Pods ושל Services בשתי המשפחות, כל Pod מקבל שתי כתובות, וכל Service בוחר את המשפחות שלו:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: web }
spec:
  ipFamilyPolicy: PreferDualStack     # SingleStack | PreferDualStack | RequireDualStack
  ipFamilies: [IPv6, IPv4]            # first = primary (.spec.clusterIP)
  selector: { app: web }
  ports: [{ port: 80, targetPort: 8080 }]</pre>
<p>הערך <code>PreferDualStack</code> אומר "שתיהן אם ה-cluster יכול, אחת אם לא", והמשפחה הראשונה ברשימה קובעת מה יופיע ב-<code>.spec.clusterIP</code>.</p>
<p>ב-EKS הלכו בדרך אחרת. <strong>cluster מסוג IPv6</strong> הוא IPv6-only ל-Pods, שמקבלים כתובות מ-prefix של /80 לכל node. זה מסיים את המחסור בכתובות ל-Pods ב-VPC, ויציאה ליעדי IPv4 עוברת SNAT לכתובת ה-IPv4 של ה-node.</p>
<p>עכשיו לשם אחד יש גם רשומת A וגם AAAA. באיזו מהן ישתמש הלקוח?</p>`
        )
      },
      {
        h: t("The page that takes a moment to open", "הדף שלוקח לו רגע להיפתח"),
        body: t(
`<p>Clients solve this with <strong>Happy Eyeballs v2 (RFC 8305)</strong>. They query both records and prefer IPv6. If the IPv6 connection hasn't succeeded within ~<strong>250 ms</strong>, they start an IPv4 attempt in parallel, and use whichever connects first. Browsers, curl and Go's net package do this.</p>
<p>The good news is that broken IPv6 is <em>masked</em>, and that's the bad news as well. You see an extra 250 ms on some requests, and nobody notices. That was our first customer, whose page "sometimes takes a moment". Old clients without Happy Eyeballs are worse off: they hang for a full TCP timeout (often 20+ s) before falling back.</p>
<p>So what breaks IPv6 in real migrations? Usually one of these:</p>
<ul>
<li><strong>The AAAA record is published, but the service isn't reachable on v6.</strong> The Security Group only has <code>0.0.0.0/0</code>, or nginx has <code>listen 80;</code> without <code>listen [::]:80;</code>, or the app binds <code>0.0.0.0</code>.</li>
<li><strong>ICMPv6 is blocked</strong>, which creates the PMTUD black hole: small requests are fine, big downloads stall.</li>
<li><strong>Code and schemas assume IPv4</strong>: <code>VARCHAR(15)</code> columns, regexes like <code>\\d+\\.\\d+\\.\\d+\\.\\d+</code>, splitting host:port on the first colon, or allowlists and geo-IP lookups with no IPv6 data.</li>
<li><strong>Logs and X-Forwarded-For</strong> suddenly contain <code>2a02:...</code>, and the parser drops them.</li>
<li><strong>The paths differ.</strong> IPv6 traffic may take a different route or peering than IPv4, so the latency differs per family.</li>
</ul>
<p>Because clients hide the problem, you have to test each family explicitly. Check the record, force IPv6 with <code>-6</code>, and look at the addresses of the interface:</p>
<pre>$ dig +short AAAA example.com
2606:2800:21f:cb07:6820:80da:af6b:8b2c
$ curl -6 -sv https://example.com -o /dev/null 2&gt;&amp;1 | grep -i connected
* Connected to example.com (2606:2800:21f:cb07:6820:80da:af6b:8b2c) port 443
$ ip -6 addr show dev eth0
    inet6 2a05:d018:abc:1200:5e3c:1f2a:9b0e:4d11/128 scope global dynamic
    inet6 fe80::8ff:fe12:3456/64 scope link</pre>
<p>The word "Connected" with an IPv6 address is the proof you want. If this command fails and the same one with <code>-4</code> works, you've found what your customer feels as a short delay.</p>
<blockquote>💡 What to remember: every subnet is a /64, IPv6 rules are separate from IPv4 rules, never block all of ICMPv6, and test with <code>curl -6</code>, because the browser won't tell you.</blockquote>
<p>To compare with how IPv4 gets by with so few addresses, read <a href="#/lesson/net-nat-conntrack">NAT and conntrack</a>. To see how Pods get their addresses, continue with <a href="#/lesson/k8s-networking-cni">Kubernetes networking and CNI</a>.</p>`,
`<p>הלקוחות פותרים את זה עם <strong>Happy Eyeballs v2 (RFC 8305)</strong>. הם שואלים על שתי הרשומות ומעדיפים IPv6. אם החיבור ב-IPv6 לא הצליח תוך בערך <strong>250ms</strong>, הם מתחילים במקביל ניסיון ב-IPv4, ומשתמשים במי שמתחבר ראשון. דפדפנים, curl וה-net package של Go עושים את זה.</p>
<p>החדשות הטובות הן ש-IPv6 שבור <em>מוסתר</em>, ואלה גם החדשות הרעות. אתה רואה עוד 250ms על חלק מהבקשות, ואף אחד לא שם לב. זה היה הלקוח הראשון שלנו, זה שהאתר "לפעמים לוקח רגע" אצלו. לקוחות ישנים בלי Happy Eyeballs סובלים יותר: הם נתקעים לכל אורך ה-timeout של TCP (לרוב 20 שניות ומעלה) לפני שהם עוברים ל-IPv4.</p>
<p>אז מה שובר IPv6 במיגרציות אמיתיות? בדרך כלל אחד מאלה:</p>
<ul>
<li><strong>רשומת ה-AAAA פורסמה, אבל השירות לא נגיש ב-v6.</strong> ב-Security Group יש רק <code>0.0.0.0/0</code>, או שב-nginx כתוב <code>listen 80;</code> בלי <code>listen [::]:80;</code>, או שהאפליקציה עושה bind ל-<code>0.0.0.0</code>.</li>
<li><strong>ICMPv6 חסום</strong>, וזה יוצר את ה-black hole של PMTUD: בקשות קטנות עובדות, הורדות גדולות נתקעות.</li>
<li><strong>קוד וסכמות מניחים IPv4</strong>: עמודות <code>VARCHAR(15)</code>, ביטויים רגולריים כמו <code>\\d+\\.\\d+\\.\\d+\\.\\d+</code>, פיצול host:port לפי הנקודתיים הראשונות, או allowlists ו-geo-IP בלי נתוני IPv6.</li>
<li><strong>לוגים ו-X-Forwarded-For</strong> מכילים פתאום <code>2a02:...</code>, וה-parser זורק אותם.</li>
<li><strong>המסלולים שונים.</strong> תעבורת IPv6 יכולה לעבור ב-route או ב-peering אחר מ-IPv4, ולכן ה-latency שונה בין המשפחות.</li>
</ul>
<p>מכיוון שהלקוחות מסתירים את הבעיה, צריך לבדוק כל משפחה במפורש. בדוק את הרשומה, הכרח IPv6 עם <code>-6</code>, והסתכל על הכתובות של ה-interface:</p>
<pre>$ dig +short AAAA example.com
2606:2800:21f:cb07:6820:80da:af6b:8b2c
$ curl -6 -sv https://example.com -o /dev/null 2&gt;&amp;1 | grep -i connected
* Connected to example.com (2606:2800:21f:cb07:6820:80da:af6b:8b2c) port 443
$ ip -6 addr show dev eth0
    inet6 2a05:d018:abc:1200:5e3c:1f2a:9b0e:4d11/128 scope global dynamic
    inet6 fe80::8ff:fe12:3456/64 scope link</pre>
<p>המילה "Connected" ליד כתובת IPv6 היא ההוכחה שאתה מחפש. אם הפקודה הזאת נכשלת ואותה פקודה עם <code>-4</code> עובדת, מצאת את מה שהלקוח שלך מרגיש כעיכוב קצר.</p>
<blockquote>💡 מה לזכור: כל subnet הוא /64, חוקי IPv6 נפרדים מחוקי IPv4, אף פעם לא חוסמים את כל ה-ICMPv6, ובודקים עם <code>curl -6</code>, כי הדפדפן לא יספר לך.</blockquote>
<p>כדי להשוות לדרך שבה IPv4 מסתדר עם כל כך מעט כתובות, קרא את השיעור על <a href="#/lesson/net-nat-conntrack">NAT ו-conntrack</a>. כדי לראות איך Pods מקבלים כתובות, המשך אל <a href="#/lesson/k8s-networking-cni">רשת ו-CNI ב-Kubernetes</a>.</p>`
        )
      }
    ],
    diagram: "Client (dual-stack)\n  |-- AAAA? A? --> DNS\n  |-- try IPv6 ------------------> [2001:db8::10]:443   (wins if < 250 ms)\n  '-- after 250 ms try IPv4 -----> 203.0.113.10:443\n\nIPv6-only subnet --(64:ff9b::/96)--> NAT64 GW --> IPv4-only API\n                 --(::/0)----------> Egress-only IGW --> IPv6 Internet",
    handsOn: [
      { cmd: "ip -6 addr show && ip -6 route && ip -6 neigh", what: t("See your global + link-local addresses, the default route via a fe80:: gateway, and the NDP neighbor table (IPv6's ARP table).", "ראה את הכתובות הגלובליות וה-link-local, את ה-default route דרך gateway מסוג fe80::, ואת טבלת השכנים של NDP (טבלת ה-ARP של IPv6).") },
      { cmd: "dig +short AAAA google.com && ping -6 -c 3 google.com", what: t("Check that a name has an AAAA record and that you actually have IPv6 connectivity (ping6 on older systems).", "בדוק שלשם יש רשומת AAAA ושבאמת יש לך קישוריות IPv6 (ping6 במערכות ישנות).") },
      { cmd: "curl -4 -so /dev/null -w '%{time_connect}\\n' https://example.com; curl -6 -so /dev/null -w '%{time_connect}\\n' https://example.com", what: t("Compare connect time per address family - the way to catch an IPv6 path that Happy Eyeballs is quietly hiding.", "השווה את זמן ה-connect לפי משפחת כתובות - ככה תופסים מסלול IPv6 ש-Happy Eyeballs מסתיר בשקט.") },
      { cmd: "ss -6 -tlnp", what: t("List sockets listening on IPv6. If your service only shows up in 'ss -4', the AAAA record you publish points at nothing.", "הצג sockets שמאזינים ב-IPv6. אם השירות שלך מופיע רק ב-'ss -4', רשומת ה-AAAA שפרסמת מצביעה על כלום.") },
      { cmd: "aws ec2 describe-addresses --query 'Addresses[].PublicIp' && aws ec2 describe-network-interfaces --query 'NetworkInterfaces[].Association.PublicIp'", what: t("Inventory the public IPv4 addresses you're paying ~$44/year each for.", "עשה inventory של כתובות ה-IPv4 הציבוריות שאתה משלם עליהן בערך $44 בשנה כל אחת.") }
    ],
    mnemonic: t(
      "\"Slash-64, SLAAC, no NAT, never block ICMPv6\" - and every public IPv4 is a $44/year subscription.",
      "\"/64, SLAAC, בלי NAT, ואף פעם לא חוסמים ICMPv6\" - וכל IPv4 ציבורי הוא מנוי של $44 בשנה."
    ),
    pitfalls: [
      t("Publishing AAAA records before every hop (LB, SG/NSG, nginx listen, app bind) is IPv6-ready. Happy Eyeballs hides it in browsers, but SDKs, cron jobs and old clients will hang or fail.", "לפרסם רשומות AAAA לפני שכל hop (LB, SG או NSG, ה-listen של nginx, ה-bind של האפליקציה) מוכן ל-IPv6. Happy Eyeballs מסתיר את זה בדפדפנים, אבל SDK-ים, cron jobs ולקוחות ישנים ייתקעו או ייכשלו."),
      t("Copying IPv4 firewall rules and forgetting ::/0 equivalents - or the opposite: allowing ::/0 inbound because 'it's behind NAT' when there is no NAT in IPv6.", "להעתיק חוקי firewall של IPv4 ולשכוח את המקבילים של ::/0 - או ההפך: לפתוח ::/0 פנימה כי 'זה מאחורי NAT', כשב-IPv6 אין NAT בכלל."),
      t("Blocking all ICMPv6 'for security' - breaks NDP and Path MTU Discovery, producing hangs on large responses only.", "לחסום את כל ה-ICMPv6 'בשביל אבטחה' - שובר את NDP ואת ה-Path MTU Discovery, ויוצר תקיעות רק על תשובות גדולות."),
      t("Rate limiting, bans and fraud scoring keyed on a full IPv6 address instead of its /64.", "rate limiting, חסימות ו-fraud scoring שהמפתח שלהם הוא כתובת IPv6 מלאה במקום ה-/64 שלה.")
    ],
    interview: [
      { q: t("Why is every IPv6 subnet a /64, even for 5 hosts?", "למה כל subnet ב-IPv6 הוא /64, גם עבור 5 hosts?"),
        a: t("The 64-bit interface ID is part of the design: SLAAC, privacy addresses and many tools assume a /64. Address space is so large (a /48 holds 65,536 /64s) that efficiency inside a subnet doesn't matter; predictability does. Smaller subnets break SLAAC and Android clients.", "ה-interface ID של 64 ביט הוא חלק מהתכנון: SLAAC, כתובות פרטיות והרבה כלים מניחים /64. מרחב הכתובות כל כך גדול (ב-/48 יש 65,536 /64-ים) שיעילות בתוך subnet לא משנה; מה שמשנה זה צפיות. subnets קטנים יותר שוברים את SLAAC ואת לקוחות Android.") },
      { q: t("Without NAT, how do private IPv6 subnets reach the Internet but stay unreachable from it?", "בלי NAT, איך subnets פרטיים ב-IPv6 מגיעים לאינטרנט בלי שיהיה אפשר להגיע אליהם מבחוץ?"),
        a: t("A stateful device that allows outbound + return traffic and drops unsolicited inbound: in AWS an Egress-Only Internet Gateway, elsewhere firewall rules / NSGs. The address is globally routable but not reachable - routability and reachability are separate. For IPv4-only destinations add DNS64 + NAT64.", "רכיב stateful שמאפשר יציאה ותעבורה חוזרת וזורק כניסה שלא התבקשה: ב-AWS זה Egress-Only Internet Gateway, ובמקומות אחרים חוקי firewall או NSGs. הכתובת ניתנת לניתוב גלובלי אבל לא נגישה - ניתוב ונגישות הם שני דברים נפרדים. ליעדים שהם IPv4-only מוסיפים DNS64 + NAT64.") },
      { q: t("Users report 'the site is sometimes slow' after you enabled IPv6. What do you suspect?", "משתמשים מדווחים ש'האתר לפעמים איטי' אחרי שהפעלת IPv6. מה החשד שלך?"),
        a: t("A partially broken IPv6 path masked by Happy Eyeballs: clients try IPv6, wait ~250 ms (or a full timeout on old stacks), then fall back to IPv4. Compare curl -6 vs curl -4 connect times from several networks, check SGs/listeners for ::/0, and check ICMPv6 Packet Too Big isn't filtered.", "מסלול IPv6 שבור חלקית שמוסתר על ידי Happy Eyeballs: הלקוחות מנסים IPv6, מחכים בערך 250ms (או timeout מלא בסטאקים ישנים), ואז עוברים ל-IPv4. משווים זמני connect של curl -6 מול curl -4 מכמה רשתות, בודקים SGs ו-listeners עבור ::/0, ומוודאים ש-ICMPv6 Packet Too Big לא מסונן.") }
    ],
    quiz: [
      { q: t("What is the correct shortened form of 2001:0db8:0000:0000:0001:0000:0000:0001?", "מה הצורה המקוצרת הנכונה של 2001:0db8:0000:0000:0001:0000:0000:0001?"),
        options: [t("2001:db8::1::1", "2001:db8::1::1"), t("2001:db8::1:0:0:1", "2001:db8::1:0:0:1"), t("2001:db8:0:0:1:0:0:1 - :: is not allowed when there are two zero runs", "2001:db8:0:0:1:0:0:1 - אסור להשתמש ב-:: כשיש שני רצפי אפסים"), t("2001:db8:1:1", "2001:db8:1:1")],
        answer: 1,
        explain: t(":: may be used only once (so option 1 is invalid), but it may replace either zero run. Both runs are two groups long; RFC 5952 canonical form compresses the first one: 2001:db8::1:0:0:1. Option 3 is valid but not shortened, and option 4 loses groups entirely.", "מותר להשתמש ב-:: רק פעם אחת (לכן אפשרות 1 לא תקינה). אבל אפשר להחליף בו כל אחד מרצפי האפסים. שני הרצפים באורך שתי קבוצות; הצורה הקנונית של RFC 5952 מכווצת את הראשון: 2001:db8::1:0:0:1. אפשרות 3 תקינה אבל לא מקוצרת, ואפשרות 4 פשוט מאבדת קבוצות.") },
      { q: t("Your IPv6 service accepts connections, small API calls work, but large file downloads hang. Most likely cause?", "השירות שלך ב-IPv6 מקבל חיבורים, קריאות API קטנות עובדות, אבל הורדות של קבצים גדולים נתקעות. מה הסיבה הכי סבירה?"),
        options: [t("The /64 subnet is full", "ה-subnet של ה-/64 מלא"), t("ICMPv6 'Packet Too Big' is filtered, breaking Path MTU Discovery", "ICMPv6 'Packet Too Big' מסונן, וזה שובר את ה-Path MTU Discovery"), t("DHCPv6 lease expired", "ה-lease של DHCPv6 פג"), t("Happy Eyeballs chose IPv4", "Happy Eyeballs בחר IPv4")],
        answer: 1,
        explain: t("IPv6 routers never fragment; senders learn the path MTU from ICMPv6 type 2. If it's dropped, full-size packets vanish silently - a black hole that only hits large transfers.", "ראוטרים ב-IPv6 אף פעם לא מפצלים; השולח לומד את ה-MTU של המסלול מ-ICMPv6 סוג 2. אם הוא נזרק, חבילות בגודל מלא נעלמות בשקט - black hole שפוגע רק בהעברות גדולות.") },
      { q: t("Since Feb 2024, what does AWS charge for a public IPv4 address attached to a running instance?", "מאז פברואר 2024, כמה AWS גובה על כתובת IPv4 ציבורית שמחוברת ל-instance שרץ?"),
        options: [t("Nothing - only idle Elastic IPs are charged", "כלום - רק Elastic IPs לא בשימוש מחויבים"), t("$0.005 per hour, in use or not", "$0.005 לשעה, בשימוש או לא"), t("$0.045 per GB processed", "$0.045 לכל GB שעובר"), t("Only IPv6 addresses are charged", "רק כתובות IPv6 מחויבות")],
        answer: 1,
        explain: t("All public IPv4 addresses (EIP, auto-assigned, on LBs, NAT GWs, RDS) cost $0.005/hour ≈ $44/year. IPv6 addresses are free, which is a direct incentive for dual-stack or IPv6-only designs.", "כל כתובות ה-IPv4 הציבוריות (EIP, אוטומטיות, על LBs, NAT GWs, RDS) עולות $0.005 לשעה ≈ $44 לשנה. כתובות IPv6 בחינם, וזה תמריץ ישיר לתכנון dual-stack או IPv6-only.") },
      { q: t("A per-IP rate limiter is being bypassed by an attacker over IPv6. Best fix?", "תוקף עוקף rate limiter לפי IP דרך IPv6. מה התיקון הכי טוב?"),
        options: [t("Block all IPv6 traffic", "לחסום את כל תעבורת ה-IPv6"), t("Lower the limit to 1 request per minute", "להוריד את הגבול לבקשה אחת לדקה"), t("Use the link-local address as the key", "להשתמש בכתובת ה-link-local כמפתח"), t("Rate-limit IPv6 clients by their /64 prefix", "לעשות rate limit ללקוחות IPv6 לפי ה-prefix של ה-/64 שלהם")],
        answer: 3,
        explain: t("A single host or customer controls at least a whole /64 and can rotate addresses freely. Aggregating to /64 (or wider for abuse) restores the meaning of 'one client'. Link-local addresses never leave the link.", "host או לקוח בודד שולט לפחות ב-/64 שלם ויכול להחליף כתובות בחופשיות. צבירה ל-/64 (או רחב יותר במקרי abuse) מחזירה את המשמעות של 'לקוח אחד'. כתובות link-local אף פעם לא יוצאות מה-link.") }
    ],
    playground: "cidr",
    related: ["net-ip-cidr", "net-vpc", "net-nat-conntrack", "k8s-networking-cni", "cloud-finops"]
  });

  G.push({ term: "SLAAC", track: "networking", lesson: "net-ipv6",
    def: t("Stateless Address Autoconfiguration: an IPv6 host builds its own address from the /64 prefix in a Router Advertisement plus a self-generated interface ID - no DHCP server needed.", "Stateless Address Autoconfiguration: host ב-IPv6 בונה לעצמו כתובת מה-prefix של ה-/64 שמגיע ב-Router Advertisement ועוד interface ID שהוא מייצר לבד - בלי שרת DHCP.") });
  G.push({ term: "Link-local address", track: "networking", lesson: "net-ipv6",
    def: t("An fe80::/10 address every IPv6 interface has automatically; valid only on its link, never routed, used by NDP and as the default gateway address.", "כתובת fe80::/10 שיש אוטומטית לכל interface ב-IPv6; תקפה רק על ה-link שלה, אף פעם לא מנותבת, משמשת את NDP וככתובת ה-default gateway.") });
  G.push({ term: "Happy Eyeballs", track: "networking", lesson: "net-ipv6",
    def: t("RFC 8305 client algorithm: try IPv6 first and start a parallel IPv4 attempt after ~250 ms, using whichever connects first - hides broken IPv6 at the cost of latency.", "אלגוריתם לקוח לפי RFC 8305: מנסים IPv6 קודם ומתחילים ניסיון IPv4 במקביל אחרי בערך 250ms, ולוקחים את מי שמתחבר ראשון - מסתיר IPv6 שבור במחיר של latency.") });
})();

(function () {
  var L = window.INFRA.lessons, G = window.INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* ---------------------------------------------------- net-http-caching */
  L.push({
    id: "net-http-caching",
    track: "networking",
    order: 31,
    icon: "🗄️",
    level: 2,
    minutes: 17,
    title: t("HTTP Caching & CDN Rules", "HTTP Caching וחוקי CDN"),
    tldr: t(
      "The origin decides caching with Cache-Control: max-age for browsers, s-maxage for CDNs, no-cache means 'revalidate', no-store means 'never keep'. Hash your asset filenames and cache them for a year, keep HTML short-lived, and remember that every header you add to the cache key (or Vary) splits your hit ratio.",
      "ה-origin מחליט על caching עם Cache-Control: max-age לדפדפנים, s-maxage ל-CDN-ים, no-cache אומר 'תאמת מחדש', no-store אומר 'אל תשמור בכלל'. שים hash בשמות קבצי ה-assets ותשמור אותם לשנה, תשאיר את ה-HTML קצר-חיים, וזכור שכל header שאתה מוסיף ל-cache key (או ל-Vary) מפצל לך את ה-hit ratio."
    ),
    intro: t(
`<p>You deploy a new version of the site. In your browser everything looks right, but a colleague sees the old page, and a customer sees something worse: the new HTML with the old JavaScript, and a blank screen. "Clear your cache" fixes it for each of them, and you can't ask that of all your customers.</p>
<p>Between your server and the reader there are at least two caches, and both follow orders from you, whether you meant to give them or not. In this lesson we'll write those orders properly, see how a cache checks that its copy is still good, and find out why hit ratios drop. By the end you'll have a two-line policy that prevents this deploy problem, and you'll be able to read from the headers who answered a request.</p>`,
`<p>אתה מעלה גרסה חדשה של האתר. אצלך בדפדפן הכול נראה נכון, אבל קולגה רואה את הדף הישן, ולקוח רואה משהו גרוע יותר: ה-HTML החדש עם ה-JavaScript הישן, ומסך ריק. "תנקה את ה-cache" פותר את זה לכל אחד מהם, אבל אי אפשר לבקש את זה מכל הלקוחות.</p>
<p>בין השרת שלך לקורא יש לפחות שני caches, ושניהם ממלאים הוראות שלך, גם אם לא התכוונת לתת אותן. בשיעור הזה נכתוב את ההוראות האלה כמו שצריך, נראה איך cache בודק שהעותק שלו עדיין טוב, ונגלה למה hit ratio יורד. בסוף תהיה לך מדיניות של שתי שורות שמונעת את הבעיה הזאת ב-deploy, ותדע לקרוא מה-headers מי ענה לבקשה.</p>`
    ),
    analogy: t(
      "A newspaper stand. The publisher prints 'valid until 6 pm' on each copy (max-age). The stand may keep selling it until then without calling the printer. 'no-cache' is a paper stamped 'call us before selling each copy - we'll just say yes or send a new edition' (304 vs 200). 'no-store' is a classified letter: never put it on the shelf. And versioned URLs are like printing the date in the title - yesterday's paper and today's paper can sit side by side without confusion.",
      "דוכן עיתונים. ההוצאה מדפיסה על כל עותק 'בתוקף עד 18:00' (max-age). הדוכן יכול להמשיך למכור אותו עד אז בלי להתקשר לדפוס. 'no-cache' זה עיתון עם חותמת 'תתקשר אלינו לפני כל מכירה - נגיד לך רק כן, או נשלח מהדורה חדשה' (304 מול 200). 'no-store' זה מכתב מסווג: אסור לשים אותו על המדף. ו-URLs עם גרסה הם כמו להדפיס את התאריך בכותרת - העיתון של אתמול והעיתון של היום יושבים אחד ליד השני בלי בלבול."
    ),
    sections: [
      {
        h: t("Telling the caches what to do: Cache-Control", "להגיד ל-caches מה לעשות: Cache-Control"),
        body: t(
`<p>There are two kinds of caches: <strong>private</strong>, which is the browser, and <strong>shared</strong>, which is a CDN, a reverse proxy or a corporate proxy. The response header <code>Cache-Control</code> (RFC 9111) tells each of them what it may do:</p>
<table>
<tr><th>Directive</th><th>Meaning</th></tr>
<tr><td><code>max-age=600</code></td><td>Fresh for 600 s in any cache.</td></tr>
<tr><td><code>s-maxage=3600</code></td><td>Overrides max-age for <strong>shared</strong> caches only. Lets the CDN keep it for an hour while browsers keep it 10 min.</td></tr>
<tr><td><code>no-cache</code></td><td>May be stored, but <strong>must revalidate</strong> with the origin before every use. Not "don't cache".</td></tr>
<tr><td><code>no-store</code></td><td>Never write it to any cache. For secrets, PII, bank statements.</td></tr>
<tr><td><code>private</code></td><td>Only the browser may store it; CDNs must not.</td></tr>
<tr><td><code>public</code></td><td>Shared caches may store it even if normally they wouldn't (e.g. request had <code>Authorization</code>).</td></tr>
<tr><td><code>immutable</code></td><td>Content will never change at this URL - don't even revalidate on reload.</td></tr>
<tr><td><code>must-revalidate</code></td><td>Once stale, never serve it without a successful revalidation.</td></tr>
<tr><td><code>stale-while-revalidate=60</code></td><td>After expiry, serve stale for up to 60 s while refreshing in the background (RFC 5861). Hides origin latency.</td></tr>
<tr><td><code>stale-if-error=86400</code></td><td>If the origin errors (5xx/timeout), serve stale for up to a day. Free availability.</td></tr>
</table>
<p>The names are misleading in one place, and it causes real incidents: <code>no-cache</code> allows storing and only demands a check before use. If the content must never be written anywhere, you want <code>no-store</code>.</p>
<p>There are also orders for the CDN only: <code>CDN-Cache-Control</code> (RFC 9213, honored by Cloudflare, Akamai and Fastly) and Fastly's <code>Surrogate-Control</code>. The CDN strips them before the response reaches the browser.</p>
<p>What if you send nothing? Then a cache may apply <strong>heuristic freshness</strong>, often 10% of the time since <code>Last-Modified</code>. That's why "we didn't set caching" still gets cached, and probably why your colleague saw the old page.</p>
<p>You don't need all ten directives. Two policies cover 90% of sites:</p>
<pre># The two policies that cover 90% of sites
# 1) Fingerprinted assets: /static/app.3f9a1c.js
Cache-Control: public, max-age=31536000, immutable
# 2) HTML entry points and their aliases (/ and /index.html)
Cache-Control: no-cache            # or: max-age=0, s-maxage=60, stale-while-revalidate=30</pre>
<p>An asset has a hash in its name, so it can be kept for a year: a new version gets a new name. The HTML that points to it is checked every time. But doesn't checking every time make caching useless?</p>`,
`<p>יש שני סוגים של caches: <strong>private</strong>, שהוא הדפדפן, ו-<strong>shared</strong>, שהוא CDN, reverse proxy או proxy ארגוני. ה-header בשם <code>Cache-Control</code> (RFC 9111) אומר לכל אחד מהם מה מותר לו:</p>
<table>
<tr><th>Directive</th><th>משמעות</th></tr>
<tr><td><code>max-age=600</code></td><td>טרי ל-600 שניות בכל cache.</td></tr>
<tr><td><code>s-maxage=3600</code></td><td>דורס את max-age רק ל-caches מסוג <strong>shared</strong>. מאפשר ל-CDN לשמור שעה בזמן שהדפדפן שומר 10 דקות.</td></tr>
<tr><td><code>no-cache</code></td><td>מותר לשמור, אבל <strong>חובה לאמת מחדש</strong> מול ה-origin לפני כל שימוש. זה לא "אל תשמור".</td></tr>
<tr><td><code>no-store</code></td><td>אסור לכתוב לשום cache. לסודות, PII, דפי חשבון בנק.</td></tr>
<tr><td><code>private</code></td><td>רק הדפדפן רשאי לשמור; ל-CDN-ים אסור.</td></tr>
<tr><td><code>public</code></td><td>caches משותפים רשאים לשמור גם כשבדרך כלל לא היו (למשל כשבבקשה יש <code>Authorization</code>).</td></tr>
<tr><td><code>immutable</code></td><td>התוכן ב-URL הזה לעולם לא ישתנה - אל תאמת מחדש אפילו ב-reload.</td></tr>
<tr><td><code>must-revalidate</code></td><td>ברגע שזה stale, אסור להגיש בלי אימות מחדש מוצלח.</td></tr>
<tr><td><code>stale-while-revalidate=60</code></td><td>אחרי שפג התוקף, אפשר להגיש stale עד 60 שניות בזמן שמרעננים ברקע (RFC 5861). מסתיר את ה-latency של ה-origin.</td></tr>
<tr><td><code>stale-if-error=86400</code></td><td>אם ה-origin מחזיר שגיאה (5xx או timeout), אפשר להגיש stale עד יום. זמינות בחינם.</td></tr>
</table>
<p>במקום אחד השמות מטעים, וזה גורם לתקלות אמיתיות: <code>no-cache</code> מרשה לשמור, ורק דורש בדיקה לפני שימוש. אם אסור שהתוכן ייכתב בשום מקום, אתה צריך <code>no-store</code>.</p>
<p>יש גם הוראות ל-CDN בלבד: <code>CDN-Cache-Control</code> (RFC 9213, נתמך ב-Cloudflare, Akamai ו-Fastly) וה-<code>Surrogate-Control</code> של Fastly. ה-CDN מוריד אותן לפני שהתשובה מגיעה לדפדפן.</p>
<p>ומה אם לא שולחים כלום? אז ל-cache מותר להפעיל <strong>heuristic freshness</strong>, לרוב 10% מהזמן שעבר מאז <code>Last-Modified</code>. לכן גם "לא הגדרנו caching" נשמר ב-cache, וכנראה בגלל זה הקולגה שלך ראה את הדף הישן.</p>
<p>לא צריך את כל עשרת ה-directives. שתי מדיניויות מכסות 90% מהאתרים:</p>
<pre># The two policies that cover 90% of sites
# 1) Fingerprinted assets: /static/app.3f9a1c.js
Cache-Control: public, max-age=31536000, immutable
# 2) HTML entry points and their aliases (/ and /index.html)
Cache-Control: no-cache            # or: max-age=0, s-maxage=60, stale-while-revalidate=30</pre>
<p>ל-asset יש hash בשם, ולכן אפשר לשמור אותו שנה: גרסה חדשה מקבלת שם חדש. ה-HTML שמצביע עליו נבדק בכל פעם. אבל אם בודקים בכל פעם, מה הטעם ב-cache?</p>`
        )
      },
      {
        h: t("\"Is my copy still good?\" ETag and 304", "\"העותק שלי עדיין טוב?\" ETag ו-304"),
        body: t(
`<p>The check is cheap. When a cached copy is stale (or marked <code>no-cache</code>), the cache doesn't refetch blindly. It <strong>revalidates</strong> with a conditional request, which says "I have this version, is it still the one?" If nothing changed, the origin answers <code>304 Not Modified</code> with no body, a few hundred bytes instead of 2 MB:</p>
<pre>GET /app.css HTTP/1.1
If-None-Match: "5e3c-1f2a9b"
If-Modified-Since: Tue, 10 Nov 2026 08:00:00 GMT

HTTP/1.1 304 Not Modified
ETag: "5e3c-1f2a9b"
Cache-Control: max-age=600</pre>
<p>The client sent two descriptions of its copy, and each has its own character:</p>
<ul>
<li>An <strong>ETag</strong> is an opaque version tag. A strong one (<code>"abc"</code>) means byte-identical. A weak one (<code>W/"abc"</code>) means semantically equivalent, e.g. the same content with a different gzip. <code>If-None-Match</code> wins over <code>If-Modified-Since</code>.</li>
<li><strong>Last-Modified</strong> has a 1-second resolution, so two deploys in the same second look identical.</li>
</ul>
<blockquote>⚠️ Production tip: nginx and Apache build their default ETags from mtime + size. Behind a load balancer each node has a different mtime for the "same" file, so the ETags differ, and revalidations randomly return 200 instead of 304. Hash the content (most build tools do), or disable ETag and rely on fingerprinted URLs.</blockquote>
<p>So far we've talked about one copy. A CDN may hold thousands of copies of the same page, and usually it's by accident.</p>`,
`<p>הבדיקה זולה. כשעותק ב-cache הוא stale (או מסומן <code>no-cache</code>), ה-cache לא מושך מחדש בעיוורון. הוא <strong>מאמת מחדש</strong> עם בקשה מותנית, שאומרת "יש לי את הגרסה הזאת, היא עדיין הנכונה?" אם כלום לא השתנה, ה-origin עונה <code>304 Not Modified</code> בלי body, כמה מאות bytes במקום 2MB:</p>
<pre>GET /app.css HTTP/1.1
If-None-Match: "5e3c-1f2a9b"
If-Modified-Since: Tue, 10 Nov 2026 08:00:00 GMT

HTTP/1.1 304 Not Modified
ETag: "5e3c-1f2a9b"
Cache-Control: max-age=600</pre>
<p>ה-client שלח שני תיאורים של העותק שלו, ולכל אחד יש אופי משלו:</p>
<ul>
<li>ה-<strong>ETag</strong> הוא תג גרסה אטום. תג strong (<code>"abc"</code>) אומר זהות byte אחר byte. תג weak (<code>W/"abc"</code>) אומר שקילות סמנטית, למשל אותו תוכן עם gzip אחר. <code>If-None-Match</code> גובר על <code>If-Modified-Since</code>.</li>
<li>ל-<strong>Last-Modified</strong> יש רזולוציה של שנייה, ולכן שני deploys באותה שנייה נראים זהים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: nginx ו-Apache בונים כברירת מחדל ETag מ-mtime וגודל. מאחורי load balancer יש לכל node mtime אחר לאותו קובץ "זהה", ולכן ה-ETags שונים, והאימותים מחזירים באקראי 200 במקום 304. עשה hash לתוכן (רוב כלי ה-build עושים את זה), או כבה ETag והסתמך על URLs עם fingerprint.</blockquote>
<p>עד עכשיו דיברנו על עותק אחד. CDN יכול להחזיק אלפי עותקים של אותו דף, ובדרך כלל זה קורה בטעות.</p>`
        )
      },
      {
        h: t("Why the hit ratio drops: cache keys and Vary", "למה ה-hit ratio יורד: cache keys ו-Vary"),
        body: t(
`<p>A CDN stores each object under a <strong>cache key</strong>, which by default is roughly <code>scheme + host + path + query string</code>. Anything that changes the key creates a new copy and another trip to the origin. Three things do it most often:</p>
<ul>
<li><strong>Query strings.</strong> <code>?utm_source=x&amp;fbclid=y</code> makes every ad click a cache miss. Strip marketing params from the key, or whitelist only the ones that change the response.</li>
<li><strong>Vary.</strong> With this header the origin says "the response depends on this request header". <code>Vary: Accept-Encoding</code> is fine (2-3 variants). <code>Vary: User-Agent</code> means thousands of variants, which is effectively no cache, and <code>Vary: Cookie</code> means one copy per user.</li>
<li><strong>Forwarded headers and cookies.</strong> In CloudFront, every header, cookie or query param in the <em>cache policy</em> becomes part of the key. Forward <code>Authorization</code> or all cookies "just in case", and your hit ratio drops to ~0.</li>
</ul>
<p>CDNs also disagree about Vary. Cloudflare largely ignores it, except for <code>Accept-Encoding</code> (and image content negotiation on some plans). CloudFront builds the key only from its cache policy, not from <code>Vary</code>. Fastly and Varnish honor it fully. Know your CDN before you rely on Vary for correctness.</p>
<blockquote>💡 Real world: a site added <code>Vary: Accept-Language</code> for i18n. Browsers send hundreds of combinations (<code>he-IL,he;q=0.9,en-US;q=0.8</code>...). The hit ratio fell from 94% to 31% and origin CPU tripled. The fix was to normalize the header at the edge to 2 values (<code>he</code>/<code>en</code>) and key on that.</blockquote>
<p>Now the CDN holds the right copies. Then the content changes, and they're all wrong.</p>`,
`<p>CDN שומר כל אובייקט תחת <strong>cache key</strong>, שהוא כברירת מחדל בערך <code>scheme + host + path + query string</code>. כל דבר שמשנה את ה-key יוצר עותק חדש ועוד נסיעה ל-origin. שלושה דברים עושים את זה הכי הרבה:</p>
<ul>
<li><strong>Query strings.</strong> הפרמטרים <code>?utm_source=x&amp;fbclid=y</code> הופכים כל קליק על מודעה ל-cache miss. הורד פרמטרים שיווקיים מה-key, או אשר רק את אלה שבאמת משנים את התשובה.</li>
<li><strong>Vary.</strong> עם ה-header הזה ה-origin אומר "התשובה תלויה ב-header הזה של הבקשה". <code>Vary: Accept-Encoding</code> זה בסדר (2-3 גרסאות). <code>Vary: User-Agent</code> זה אלפי גרסאות, כלומר בפועל אין cache, ו-<code>Vary: Cookie</code> זה עותק לכל משתמש.</li>
<li><strong>Headers ו-cookies שמועברים.</strong> ב-CloudFront, כל header, cookie או query param שנמצא ב-<em>cache policy</em> הופך לחלק מה-key. העבר <code>Authorization</code> או את כל ה-cookies "ליתר ביטחון", וה-hit ratio שלך יורד לבערך 0.</li>
</ul>
<p>ה-CDN-ים גם לא מסכימים ביניהם על Vary. Cloudflare ברובו מתעלם ממנו, חוץ מ-<code>Accept-Encoding</code> (ומ-content negotiation לתמונות בחלק מהתוכניות). CloudFront בונה את ה-key רק מה-cache policy שלו, ולא מ-<code>Vary</code>. Fastly ו-Varnish מכבדים אותו במלואו. הכר את ה-CDN שלך לפני שאתה סומך על Vary בשביל נכונות.</p>
<blockquote>💡 מהשטח: אתר הוסיף <code>Vary: Accept-Language</code> בשביל i18n. דפדפנים שולחים מאות צירופים (<code>he-IL,he;q=0.9,en-US;q=0.8</code>...). ה-hit ratio ירד מ-94% ל-31% וה-CPU של ה-origin שולש. התיקון היה לנרמל את ה-header ב-edge לשני ערכים (<code>he</code> או <code>en</code>) ולבנות את ה-key לפיהם.</blockquote>
<p>עכשיו ה-CDN מחזיק את העותקים הנכונים. ואז התוכן משתנה, וכולם שגויים.</p>`
        )
      },
      {
        h: t("When the content changes: new names, purges and APIs", "כשהתוכן משתנה: שמות חדשים, purge ו-APIs"),
        body: t(
`<p>"There are only two hard things in CS: cache invalidation and naming things." The cheapest invalidation is <strong>never needing one</strong>, and naming solves it. Put a hash of the content in the filename (<code>app.3f9a1c.js</code>), cache it for a year with <code>immutable</code>, and let only the small, short-lived HTML point at the new names. Old and new versions exist side by side, so a user in the middle of a session doesn't get our blank screen.</p>
<p>Some content has a fixed URL, such as a product page, and then you must purge. The CDNs differ in speed and price:</p>
<table>
<tr><th>CDN</th><th>Purge mechanics</th></tr>
<tr><td>CloudFront</td><td><code>create-invalidation</code>; first 1,000 paths/month free, then <strong>$0.005 per path</strong>; <code>/*</code> counts as one path. Usually completes in under a minute to a few minutes.</td></tr>
<tr><td>Cloudflare</td><td>Purge by URL, by prefix/host, by <code>Cache-Tag</code>, or "everything"; propagates globally in seconds.</td></tr>
<tr><td>Fastly</td><td>Instant purge (~150 ms global) by URL or <strong>surrogate key</strong>; soft purge marks stale instead of deleting, so <code>stale-if-error</code> still works.</td></tr>
</table>
<p>Purging by tag is the mature pattern. The origin returns <code>Surrogate-Key: product-123 category-9</code>, and when product 123 changes you purge one tag instead of guessing URLs. "Purge everything" after each deploy is an anti-pattern: every edge refills from the origin at once, a thundering herd that you caused yourself.</p>
<p><strong>APIs</strong> can be cached too, as long as you're explicit about who the response belongs to:</p>
<pre># Public, same for everyone (catalog, prices list)
Cache-Control: public, s-maxage=30, stale-while-revalidate=30, stale-if-error=600
# Per-user (GET /api/me, cart)
Cache-Control: private, no-store
# Never cache responses that set a cookie - most CDNs bypass, a "cache everything" rule won't</pre>
<p>The catalog is the same for everyone, so it may live at the edge. The cart belongs to one user, so it's stored nowhere. As a safety net, shared caches won't store a response to a request with <code>Authorization</code>, unless you add <code>public</code> or <code>s-maxage</code>.</p>
<p>Even 1-5 seconds at the edge are worth it. On a hot public endpoint they collapse thousands of identical requests per second into one origin request, especially together with request coalescing / "origin shield".</p>
<p>The policy is written. How do you know that the CDN really follows it?</p>`,
`<p>"יש רק שני דברים קשים במדעי המחשב: cache invalidation ומתן שמות." ה-invalidation הכי זול הוא <strong>כזה שלא צריך</strong>, ומתן שמות פותר אותו. שים hash של התוכן בשם הקובץ (<code>app.3f9a1c.js</code>), שמור אותו לשנה עם <code>immutable</code>, ותן רק ל-HTML הקטן וקצר-החיים להצביע על השמות החדשים. הגרסה הישנה והחדשה חיות זו לצד זו, ולכן משתמש באמצע session לא מקבל את המסך הריק שלנו.</p>
<p>יש תוכן עם URL קבוע, כמו דף מוצר, ואז חייבים לעשות purge. ה-CDN-ים שונים במהירות ובמחיר:</p>
<table>
<tr><th>CDN</th><th>איך עובד ה-purge</th></tr>
<tr><td>CloudFront</td><td><code>create-invalidation</code>; 1,000 ה-paths הראשונים בחודש בחינם, ואז <strong>$0.005 לכל path</strong>; <code>/*</code> נספר כ-path אחד. בדרך כלל מסתיים תוך פחות מדקה עד כמה דקות.</td></tr>
<tr><td>Cloudflare</td><td>Purge לפי URL, לפי prefix או host, לפי <code>Cache-Tag</code>, או "הכול"; מתפשט גלובלית תוך שניות.</td></tr>
<tr><td>Fastly</td><td>Purge מיידי (בערך 150ms גלובלית) לפי URL או לפי <strong>surrogate key</strong>; soft purge מסמן כ-stale במקום למחוק, כך ש-<code>stale-if-error</code> ממשיך לעבוד.</td></tr>
</table>
<p>Purge לפי tags הוא התבנית הבוגרת. ה-origin מחזיר <code>Surrogate-Key: product-123 category-9</code>, וכשמוצר 123 משתנה אתה עושה purge ל-tag אחד במקום לנחש URLs. "Purge everything" אחרי כל deploy הוא anti-pattern: כל ה-edges מתמלאים מה-origin בבת אחת, thundering herd שהבאת על עצמך.</p>
<p>גם <strong>APIs</strong> אפשר לשמור ב-cache, כל עוד אתה מפורש לגבי מי הבעלים של התשובה:</p>
<pre># Public, same for everyone (catalog, prices list)
Cache-Control: public, s-maxage=30, stale-while-revalidate=30, stale-if-error=600
# Per-user (GET /api/me, cart)
Cache-Control: private, no-store
# Never cache responses that set a cookie - most CDNs bypass, a "cache everything" rule won't</pre>
<p>הקטלוג זהה לכולם, ולכן מותר לו לחיות ב-edge. העגלה שייכת למשתמש אחד, ולכן היא לא נשמרת בשום מקום. כרשת ביטחון, caches משותפים לא ישמרו תשובה לבקשה עם <code>Authorization</code>, אלא אם תוסיף <code>public</code> או <code>s-maxage</code>.</p>
<p>אפילו 1-5 שניות ב-edge שוות את זה. על endpoint ציבורי חם הן מכווצות אלפי בקשות זהות בשנייה לבקשה אחת ל-origin, במיוחד בשילוב request coalescing או "origin shield".</p>
<p>המדיניות כתובה. איך תדע שה-CDN באמת פועל לפיה?</p>`
        )
      },
      {
        h: t("Who answered this request? Debugging and cache poisoning", "מי ענה לבקשה הזאת? דיבוג ו-cache poisoning"),
        body: t(
`<p>Look at the response headers before you build theories. Here are the same two questions, once to CloudFront and once to Cloudflare:</p>
<pre>$ curl -sI https://www.example.com/static/app.3f9a1c.js
HTTP/2 200
cache-control: public, max-age=31536000, immutable
etag: "9b2e1f"
age: 48211                         # seconds this copy has sat in the cache
x-cache: Hit from cloudfront       # CloudFront: Hit / Miss / RefreshHit / Error
x-amz-cf-pop: TLV50-C1             # which edge answered (Tel Aviv)
$ curl -sI https://www.example.com/ | grep -i -E 'cf-cache-status|age|cache-control'
cf-cache-status: HIT               # Cloudflare: HIT MISS EXPIRED REVALIDATED STALE UPDATING BYPASS DYNAMIC
age: 120</pre>
<p>The first response came from the CloudFront edge in Tel Aviv, and the copy has been sitting there for 48211 seconds. For a file that is allowed to live a year, that's exactly right. When something isn't right, these are the usual meanings:</p>
<ul>
<li>If <code>Age</code> grows past the TTL you intended, the CDN is using another TTL (an edge override or a min TTL), not your header.</li>
<li><code>cf-cache-status: DYNAMIC</code> means that Cloudflare decided not to cache, e.g. HTML by default. <code>BYPASS</code> means that a rule, <code>Set-Cookie</code> or <code>no-store</code> prevented it.</li>
<li>Test as a browser does, with <code>-H 'Accept-Encoding: gzip, br'</code>. A compressed variant can be cached separately from the plain one.</li>
</ul>
<p>A cache that serves the wrong thing can also be an attack. In <strong>web cache poisoning</strong>, an attacker sends an input that is <em>not part of the key</em> and that the origin reflects into the response. For example, <code>X-Forwarded-Host: evil.com</code> turns into <code>&lt;script src="https://evil.com/app.js"&gt;</code>. The poisoned response is cached under the normal key and served to everyone.</p>
<p><strong>Cache deception</strong> is the reverse. The attacker tricks the CDN into caching a private page, e.g. <code>/account/profile.css</code>, which a lenient router serves as the profile page and a <code>.css</code> extension rule stores.</p>
<p>⚠️ The defenses are short, and worth adding to every CDN configuration:</p>
<ul>
<li>Never reflect unkeyed headers into responses, and strip <code>X-Forwarded-Host</code>/<code>X-Original-URL</code> at the edge.</li>
<li>Cache by explicit path rules, not by file extension.</li>
<li>Make the origin send <code>private, no-store</code> on authenticated pages, so that a wrong CDN rule can't silently override your intent.</li>
<li>Enable checks in the style of "cache deception armor", where the content type must match the extension.</li>
</ul>
<p>Go back to the deploy we started with. Assets with a hash in their name and a year of <code>max-age</code>, HTML with <code>no-cache</code>, and nobody has to clear anything. If you remember one thing, remember that <code>no-cache</code> means "check first" and <code>no-store</code> means "don't keep".</p>
<p>Continue with <a href="#/lesson/net-proxies-cdn">proxies and CDNs</a> for the machines that hold these copies, or with <a href="#/lesson/arch-caching">caching in system design</a> for the caches inside your own system.</p>`,
`<p>הסתכל על ה-headers של התשובה לפני שאתה בונה תיאוריות. הנה אותה בדיקה, פעם מול CloudFront ופעם מול Cloudflare:</p>
<pre>$ curl -sI https://www.example.com/static/app.3f9a1c.js
HTTP/2 200
cache-control: public, max-age=31536000, immutable
etag: "9b2e1f"
age: 48211                         # seconds this copy has sat in the cache
x-cache: Hit from cloudfront       # CloudFront: Hit / Miss / RefreshHit / Error
x-amz-cf-pop: TLV50-C1             # which edge answered (Tel Aviv)
$ curl -sI https://www.example.com/ | grep -i -E 'cf-cache-status|age|cache-control'
cf-cache-status: HIT               # Cloudflare: HIT MISS EXPIRED REVALIDATED STALE UPDATING BYPASS DYNAMIC
age: 120</pre>
<p>התשובה הראשונה הגיעה מה-edge של CloudFront בתל אביב, והעותק יושב שם כבר 48211 שניות. לקובץ שמותר לו לחיות שנה, זה בדיוק מה שצריך. כשמשהו לא בסדר, אלה המשמעויות הרגילות:</p>
<ul>
<li>אם <code>Age</code> עולה מעבר ל-TTL שהתכוונת אליו, ה-CDN משתמש ב-TTL אחר (override ב-edge או min TTL), ולא ב-header שלך.</li>
<li><code>cf-cache-status: DYNAMIC</code> אומר ש-Cloudflare החליט לא לשמור, למשל HTML כברירת מחדל. <code>BYPASS</code> אומר שחוק, <code>Set-Cookie</code> או <code>no-store</code> מנעו את השמירה.</li>
<li>בדוק כמו שדפדפן עושה, עם <code>-H 'Accept-Encoding: gzip, br'</code>. גרסה דחוסה יכולה להישמר בנפרד מהגרסה הרגילה.</li>
</ul>
<p>cache שמגיש את הדבר הלא נכון יכול להיות גם מתקפה. ב-<strong>web cache poisoning</strong> התוקף שולח קלט שהוא <em>לא חלק מה-key</em>, וה-origin משקף אותו בתשובה. למשל, <code>X-Forwarded-Host: evil.com</code> הופך ל-<code>&lt;script src="https://evil.com/app.js"&gt;</code>. התשובה המורעלת נשמרת תחת ה-key הרגיל ומוגשת לכולם.</p>
<p>ההפך הוא <strong>cache deception</strong>. התוקף גורם ל-CDN לשמור דף פרטי, למשל <code>/account/profile.css</code>, ש-router סלחני מגיש כדף הפרופיל וחוק לפי סיומת <code>.css</code> שומר.</p>
<p>⚠️ ההגנות קצרות, ושווה להוסיף אותן לכל קונפיגורציה של CDN:</p>
<ul>
<li>לעולם אל תשקף בתשובות headers שאינם חלק מה-key, והורד את <code>X-Forwarded-Host</code> ו-<code>X-Original-URL</code> ב-edge.</li>
<li>שמור ב-cache לפי חוקי path מפורשים, ולא לפי סיומת הקובץ.</li>
<li>גרום ל-origin לשלוח <code>private, no-store</code> בדפים מאומתים, כדי שחוק CDN שגוי לא ידרוס בשקט את הכוונה שלך.</li>
<li>הפעל בדיקות בסגנון "cache deception armor", שבהן ה-content type חייב להתאים לסיומת.</li>
</ul>
<p>חזור ל-deploy שהתחלנו בו. assets עם hash בשם ושנה של <code>max-age</code>, HTML עם <code>no-cache</code>, ואף אחד לא צריך לנקות כלום. אם תזכור דבר אחד, זכור ש-<code>no-cache</code> אומר "בדוק קודם" ו-<code>no-store</code> אומר "אל תשמור".</p>
<p>המשך אל <a href="#/lesson/net-proxies-cdn">proxies ו-CDNs</a>, המכונות שמחזיקות את העותקים האלה, או אל <a href="#/lesson/arch-caching">caching בתכנון מערכות</a>, על ה-caches שבתוך המערכת שלך.</p>`
        )
      }
    ],
    diagram: "Browser cache --(max-age)--> CDN edge --(s-maxage)--> origin shield --> origin\n      |                          |\n      | If-None-Match: \"v7\"       | 304 Not Modified (no body)\n      '--------------------------'\nkey = scheme + host + path + [allowed query/headers/cookies]",
    handsOn: [
      { cmd: "curl -sI https://www.cloudflare.com/ | grep -i -E 'cache-control|age|cf-cache-status|etag|vary'", what: t("Read a real CDN's caching headers: policy, Age, HIT/MISS/DYNAMIC and Vary.", "קרא את ה-headers של caching ב-CDN אמיתי: המדיניות, Age, HIT/MISS/DYNAMIC ו-Vary.") },
      { cmd: "E=$(curl -sI https://example.com/ | awk -F': ' 'tolower($1)==\"etag\"{print $2}' | tr -d '\\r'); curl -sI -H \"If-None-Match: $E\" https://example.com/ | head -1", what: t("Do a manual revalidation: send the ETag back and expect 304 Not Modified.", "עשה revalidation ידני: שלח את ה-ETag בחזרה וצפה ל-304 Not Modified.") },
      { cmd: "for i in 1 2 3; do curl -so /dev/null -D - \"https://example.com/?utm_source=$RANDOM\" | grep -i -E 'x-cache|cf-cache-status|age'; done", what: t("See whether random query strings bust the cache key (every request a MISS = they're in the key).", "בדוק אם query strings אקראיים שוברים את ה-cache key (כל בקשה MISS = הם חלק מה-key).") },
      { cmd: "aws cloudfront create-invalidation --distribution-id E123ABC --paths /index.html /", what: t("Invalidate only the short-lived entry points after a deploy (2 paths, effectively free) instead of /*.", "עשה invalidation רק לנקודות הכניסה קצרות-החיים אחרי deploy (2 paths, כמעט בחינם) במקום /*.") }
    ],
    mnemonic: t(
      "\"Hash it and cache it forever; HTML asks every time; private stays home; no-store never leaves.\"",
      "\"שים hash ותשמור לנצח; ה-HTML שואל כל פעם; private נשאר בבית; no-store לא יוצא לעולם.\""
    ),
    pitfalls: [
      t("Using no-cache when you meant no-store (or the reverse). no-cache still stores sensitive responses on disk; no-store on static assets throws away all caching.", "להשתמש ב-no-cache כשהתכוונת ל-no-store (או ההפך). no-cache עדיין שומר תשובות רגישות בדיסק; no-store על assets סטטיים זורק את כל ה-caching."),
      t("Long max-age on index.html: after a deploy, browsers keep the old HTML pointing at asset files your deploy just deleted - blank pages until the cache expires. Purging the CDN does not clear browser caches.", "max-age ארוך על index.html: אחרי deploy, דפדפנים מחזיקים את ה-HTML הישן שמצביע על קבצי assets שה-deploy בדיוק מחק - דפים לבנים עד שה-cache פג. purge ב-CDN לא מנקה caches של דפדפנים."),
      t("Adding headers/cookies to the cache key or Vary 'to be safe' and silently dropping the hit ratio - watch hit ratio and origin requests as deploy metrics.", "להוסיף headers או cookies ל-cache key או ל-Vary 'ליתר ביטחון' ולהוריד בשקט את ה-hit ratio - תעקוב אחרי ה-hit ratio ומספר הבקשות ל-origin כמדדי deploy."),
      t("'Cache everything' edge rules that also match /api or logged-in pages - one user's personalized response served to everyone.", "חוקי 'cache everything' ב-edge שתופסים גם את /api או דפים של משתמשים מחוברים - התשובה האישית של משתמש אחד מוגשת לכולם.")
    ],
    interview: [
      { q: t("Design the caching policy for an SPA: index.html, JS/CSS bundles, and a public product API.", "תכנן מדיניות caching ל-SPA: index.html, bundles של JS/CSS, ו-API ציבורי של מוצרים."),
        a: t("Bundles: content-hashed names + public, max-age=31536000, immutable. index.html: no-cache (or s-maxage=60 with stale-while-revalidate) so new deploys are seen immediately; deploy assets first, HTML last, and keep old bundles for days. Product API: public, s-maxage=30-60, stale-while-revalidate, stale-if-error, purged by surrogate key on change. Per-user APIs: private, no-store.", "Bundles: שמות עם hash של התוכן + public, max-age=31536000, immutable. index.html: no-cache (או s-maxage=60 עם stale-while-revalidate) כדי ש-deploys חדשים ייראו מיד; מעלים assets קודם, HTML אחרון, ומשאירים bundles ישנים כמה ימים. API מוצרים: public, s-maxage=30-60, stale-while-revalidate, stale-if-error, ו-purge לפי surrogate key כשמשהו משתנה. APIs אישיים: private, no-store.") },
      { q: t("What is the difference between no-cache and must-revalidate?", "מה ההבדל בין no-cache ל-must-revalidate?"),
        a: t("no-cache requires revalidation before every use, even when fresh. must-revalidate allows serving while fresh, but forbids serving a stale copy without successful revalidation (no stale-if-error leniency; the cache returns 504 if the origin is unreachable).", "no-cache דורש אימות מחדש לפני כל שימוש, גם כשהעותק טרי. must-revalidate מאפשר להגיש כל עוד העותק טרי, אבל אוסר להגיש עותק stale בלי אימות מוצלח (בלי הסלחנות של stale-if-error; ה-cache מחזיר 504 אם ה-origin לא זמין).") }
    ],
    quiz: [
      { q: t("You want browsers to keep a response for 60 s but the CDN to keep it for 10 min. Which header?", "אתה רוצה שדפדפנים ישמרו תשובה 60 שניות וה-CDN ישמור 10 דקות. איזה header?"),
        options: [t("Cache-Control: max-age=600, private", "Cache-Control: max-age=600, private"), t("Cache-Control: no-cache, max-age=60", "Cache-Control: no-cache, max-age=60"), t("Cache-Control: no-store, s-maxage=600", "Cache-Control: no-store, s-maxage=600"), t("Cache-Control: public, max-age=60, s-maxage=600", "Cache-Control: public, max-age=60, s-maxage=600")],
        answer: 3,
        explain: t("s-maxage applies only to shared caches and overrides max-age there; browsers ignore it and use max-age=60. private would forbid the CDN entirely; no-store forbids everyone.", "s-maxage חל רק על caches משותפים ודורס שם את max-age; דפדפנים מתעלמים ממנו ומשתמשים ב-max-age=60. private היה אוסר על ה-CDN לגמרי; no-store אוסר על כולם.") },
      { q: t("What does Cache-Control: no-cache actually mean?", "מה Cache-Control: no-cache אומר בפועל?"),
        options: [t("Never store the response anywhere", "לעולם לא לשמור את התשובה בשום מקום"), t("Store it, but revalidate with the origin before each use", "לשמור, אבל לאמת מחדש מול ה-origin לפני כל שימוש"), t("Only the CDN may store it", "רק ה-CDN רשאי לשמור"), t("Cache for the browser's default heuristic time", "לשמור לפי זמן ה-heuristic ברירת המחדל של הדפדפן")],
        answer: 1,
        explain: t("no-cache = 'check before using'. Combined with an ETag, most checks return a cheap 304. 'Never store' is no-store.", "no-cache = 'תבדוק לפני שאתה משתמש'. בשילוב עם ETag, רוב הבדיקות מחזירות 304 זול. 'לעולם לא לשמור' זה no-store.") },
      { q: t("After adding Vary: User-Agent at the origin (behind Fastly), origin load triples. Why?", "אחרי שהוספת Vary: User-Agent ב-origin (מאחורי Fastly), העומס על ה-origin שולש. למה?"),
        options: [t("Fastly stopped caching all responses with Vary", "Fastly הפסיק לשמור כל תשובה עם Vary"), t("User-Agent forces TLS renegotiation", "User-Agent מכריח TLS renegotiation"), t("Every distinct User-Agent string becomes a separate cache variant, so the hit ratio collapses", "כל מחרוזת User-Agent שונה הופכת לגרסה נפרדת ב-cache, אז ה-hit ratio קורס"), t("Vary disables 304 responses", "Vary מבטל תשובות 304")],
        answer: 2,
        explain: t("There are thousands of UA strings; each one needs its own origin fetch and storage slot. Normalize to a few device classes at the edge and Vary on that instead.", "יש אלפי מחרוזות UA; כל אחת צריכה בקשה משלה ל-origin ומקום משלה ב-cache. תנרמל לכמה סוגי מכשירים ב-edge ותעשה Vary על זה במקום.") },
      { q: t("Which is the best way to make a new JS bundle reach users after a deploy?", "מה הדרך הכי טובה לגרום ל-bundle חדש של JS להגיע למשתמשים אחרי deploy?"),
        options: [t("Content-hashed filename with a 1-year immutable cache, referenced from short-lived HTML", "שם קובץ עם hash של התוכן ו-cache של שנה עם immutable, שה-HTML קצר-החיים מצביע עליו"), t("Same filename, purge /* on the CDN after every deploy", "אותו שם קובץ, ו-purge ל-/* ב-CDN אחרי כל deploy"), t("Same filename with Cache-Control: no-store", "אותו שם קובץ עם Cache-Control: no-store"), t("Append a random ?v= query string on every page load", "להוסיף query string אקראי ?v= בכל טעינת דף")],
        answer: 0,
        explain: t("Fingerprinted URLs need no invalidation, let old and new versions coexist, and keep a ~100% hit ratio. Purging /* doesn't reach browser caches and causes an origin stampede; no-store and per-load query strings disable caching.", "URLs עם fingerprint לא צריכים invalidation, מאפשרים לגרסה הישנה והחדשה לחיות במקביל, ושומרים על hit ratio של כמעט 100%. purge ל-/* לא מגיע ל-caches של דפדפנים וגורם להסתערות על ה-origin; no-store ו-query string בכל טעינה מבטלים את ה-caching.") }
    ],
    playground: "cache",
    related: ["net-proxies-cdn", "arch-caching", "caching-deep", "net-http-tls", "pr-http-versions"]
  });

  G.push({ term: "s-maxage", track: "networking", lesson: "net-http-caching",
    def: t("Cache-Control directive that sets freshness for shared caches (CDNs, proxies) only, overriding max-age there - lets the edge cache longer than browsers.", "directive של Cache-Control שקובע טריות רק ל-caches משותפים (CDN-ים, proxies), ודורס שם את max-age - מאפשר ל-edge לשמור יותר זמן מהדפדפנים.") });
  G.push({ term: "Cache key", track: "networking", lesson: "net-http-caching",
    def: t("The set of request attributes (host, path, selected query params, headers, cookies) a CDN uses to identify one cached object; every extra attribute splits the cache and lowers the hit ratio.", "אוסף מאפייני הבקשה (host, path, query params נבחרים, headers, cookies) שבעזרתם CDN מזהה אובייקט אחד ב-cache; כל מאפיין נוסף מפצל את ה-cache ומוריד את ה-hit ratio.") });
  G.push({ term: "Web cache poisoning", track: "networking", lesson: "net-http-caching",
    def: t("An attack where an unkeyed request input (e.g. X-Forwarded-Host) is reflected into a response that the CDN then caches and serves to every user.", "מתקפה שבה קלט בבקשה שאינו חלק מה-key (למשל X-Forwarded-Host) משתקף בתשובה, וה-CDN שומר אותה ומגיש אותה לכל המשתמשים.") });
})();

(function () {
  var L = window.INFRA.lessons, G = window.INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* ------------------------------------------------------- net-ddos-edge */
  L.push({
    id: "net-ddos-edge",
    track: "networking",
    order: 32,
    icon: "🛡️",
    level: 3,
    minutes: 16,
    title: t("DDoS & Edge Protection", "DDoS והגנה ב-edge"),
    tldr: t(
      "Volumetric L3/4 attacks (SYN floods, UDP amplification) are absorbed by anycast networks with Tbps of capacity; L7 floods look like real users and need WAF rate rules, challenges and bot scoring. None of it helps if attackers can reach your origin directly - so lock the origin to the CDN, and cap autoscaling so an attack doesn't become a bill.",
      "מתקפות נפח ב-L3/4 (SYN floods, UDP amplification) נספגות ברשתות anycast עם קיבולת של Tbps; מתקפות ב-L7 נראות כמו משתמשים אמיתיים ודורשות חוקי rate ב-WAF, challenges ו-bot scoring. שום דבר מזה לא עוזר אם התוקף יכול להגיע ישר ל-origin - אז נעל את ה-origin כך שיקבל רק מה-CDN, ושים תקרה ל-autoscaling כדי שמתקפה לא תהפוך לחשבונית."
    ),
    intro: t(
`<p>Requests to your search page have jumped twentyfold in ten minutes. No campaign was launched. The HPA has already reached <code>maxReplicas</code>, Karpenter keeps adding nodes, and the site is slow but alive. Every single request looks legitimate: valid TLS, a normal user agent, status 200.</p>
<p>Is this an attack? And if it is, what do you do first? In this lesson we'll sort attacks by what they exhaust, see who absorbs each kind, and write rules for the ones that look like real users. Then we'll close the back door that makes all of it useless, and finish with a runbook for the first 30 minutes.</p>`,
`<p>הבקשות לדף החיפוש שלך קפצו פי עשרים בתוך עשר דקות. שום קמפיין לא עלה. ה-HPA כבר הגיע ל-<code>maxReplicas</code>, Karpenter ממשיך להוסיף nodes, והאתר איטי אבל חי. כל בקשה בפני עצמה נראית לגיטימית: TLS תקין, user agent רגיל, status 200.</p>
<p>זאת מתקפה? ואם כן, מה עושים קודם? בשיעור הזה נמיין מתקפות לפי מה שהן מכלות, נראה מי סופג כל סוג, ונכתוב חוקים לאלה שנראות כמו משתמשים אמיתיים. אחר כך נסגור את הדלת האחורית שהופכת את כל זה לחסר ערך, ונסיים ב-runbook ל-30 הדקות הראשונות.</p>`
    ),
    analogy: t(
      "A stadium on match day. A volumetric attack is 100,000 people blocking the highway - you need a wider road network (anycast) to spread them out. An L7 attack is 5,000 fake fans with forged tickets walking calmly to the gates - you need ticket scanners and bouncers (WAF, bot checks). And origin cloaking means the players' locker room has no street door at all: the only way in is through the stadium gates.",
      "אצטדיון ביום משחק. מתקפת נפח זה 100,000 אנשים שחוסמים את הכביש המהיר - צריך רשת כבישים רחבה יותר (anycast) כדי לפזר אותם. מתקפת L7 זה 5,000 אוהדים מזויפים עם כרטיסים מזויפים שהולכים בנחת לשערים - צריך סורקי כרטיסים וסדרנים (WAF, בדיקות בוטים). ו-origin cloaking זה שלחדר ההלבשה של השחקנים אין בכלל דלת לרחוב: הדרך היחידה פנימה היא דרך שערי האצטדיון."
    ),
    sections: [
      {
        h: t("What is being exhausted? Four kinds of attack", "מה נגמר לך? ארבעה סוגי מתקפות"),
        body: t(
`<p>Every denial-of-service attack uses up something: the link, a table in the kernel, or the application's own work. The last column shows how each is measured, and that tells you which resource is the target:</p>
<table>
<tr><th>Attack</th><th>How it works</th><th>Measured in</th></tr>
<tr><td><strong>SYN flood</strong></td><td>Millions of TCP SYNs with spoofed sources; the server allocates half-open connections until the backlog is full and real clients can't connect.</td><td>packets/s (Mpps)</td></tr>
<tr><td><strong>UDP reflection / amplification</strong></td><td>Attacker spoofs the victim's IP and sends small queries to open UDP services, which send big replies to the victim. Amplification factors: DNS ~28-54×, NTP <code>monlist</code> ~556×, memcached up to ~51,000× (the 1.35 Tbps attack on GitHub, 2018).</td><td>bits/s (Tbps)</td></tr>
<tr><td><strong>HTTP flood (L7)</strong></td><td>Botnets send valid HTTPS requests - often to expensive, uncacheable endpoints (search, login, <code>/cart</code>). Each request is legit-looking.</td><td>requests/s (rps)</td></tr>
<tr><td><strong>Protocol abuse</strong></td><td>HTTP/2 <strong>Rapid Reset</strong> (CVE-2023-44487): open and immediately cancel streams, so the server does work but the client's concurrency limit never fills. Peaks: 398M rps at Google, 201M at Cloudflare, 155M at AWS (Oct 2023). Slowloris holds connections open with trickling headers.</td><td>rps / connections</td></tr>
</table>
<p>The first two are volumetric attacks at L3/4, and the scale is hard to imagine. Multi-Tbps attacks are routine (Cloudflare reported mitigating 7.3 Tbps in 2025, and larger ones since), mostly from IoT botnets in the Mirai family. No single data center can absorb that. Only a global anycast network can, by letting every PoP take its share.</p>
<p>A smaller SYN flood can be handled on the host itself. The classic defense is <strong>SYN cookies</strong>: the server encodes the connection's state into the sequence number of the SYN-ACK, and allocates nothing until the final ACK arrives. The last command here tells you whether you're under that kind of pressure:</p>
<pre>sysctl net.ipv4.tcp_syncookies=1          # default on in most distros
sysctl net.ipv4.tcp_max_syn_backlog=8192
netstat -s | grep -i -E 'SYNs to LISTEN|cookies'   # are we under SYN pressure?</pre>
<p>For everything larger you need a bigger network than your own, and there are several to choose from.</p>`,
`<p>כל מתקפת denial-of-service מכלה משהו: את הקו, טבלה ב-kernel, או את העבודה של האפליקציה עצמה. העמודה האחרונה מראה איך כל אחת נמדדת, וזה אומר לך איזה משאב הוא המטרה:</p>
<table>
<tr><th>מתקפה</th><th>איך היא עובדת</th><th>נמדדת ב-</th></tr>
<tr><td><strong>SYN flood</strong></td><td>מיליוני SYN של TCP עם כתובות מקור מזויפות; השרת מקצה חיבורים חצי-פתוחים עד שה-backlog מתמלא ולקוחות אמיתיים לא מצליחים להתחבר.</td><td>חבילות לשנייה (Mpps)</td></tr>
<tr><td><strong>UDP reflection / amplification</strong></td><td>התוקף מזייף את ה-IP של הקורבן ושולח שאילתות קטנות לשירותי UDP פתוחים, שעונים לקורבן בתשובות גדולות. פקטורי הגברה: DNS בערך 28-54×, <code>monlist</code> של NTP בערך 556×, memcached עד בערך 51,000× (המתקפה של 1.35Tbps על GitHub ב-2018).</td><td>ביטים לשנייה (Tbps)</td></tr>
<tr><td><strong>HTTP flood (L7)</strong></td><td>botnets שולחים בקשות HTTPS תקינות - לרוב ל-endpoints יקרים שאי אפשר לשמור ב-cache (חיפוש, login, <code>/cart</code>). כל בקשה נראית לגיטימית.</td><td>בקשות לשנייה (rps)</td></tr>
<tr><td><strong>ניצול פרוטוקול</strong></td><td><strong>Rapid Reset</strong> של HTTP/2 (CVE-2023-44487): פותחים streams ומבטלים מיד, כך שהשרת עושה עבודה אבל מגבלת ה-concurrency של הלקוח אף פעם לא מתמלאת. שיאים: 398M rps ב-Google, 201M ב-Cloudflare, 155M ב-AWS (אוקטובר 2023). Slowloris מחזיק חיבורים פתוחים עם headers שמטפטפים לאט.</td><td>rps וחיבורים</td></tr>
</table>
<p>שתי הראשונות הן מתקפות נפח ב-L3/4, וקשה לדמיין את סדר הגודל שלהן. מתקפות של כמה Tbps הן שגרה (Cloudflare דיווחו על מתקפה של 7.3Tbps שנבלמה ב-2025, ועל גדולות יותר מאז), בעיקר מ-botnets של מכשירי IoT ממשפחת Mirai. אף data center בודד לא יכול לספוג את זה. רק רשת anycast גלובלית יכולה, כשכל PoP לוקח את החלק שלו.</p>
<p>ב-SYN flood קטן יותר אפשר לטפל על ה-host עצמו. ההגנה הקלאסית היא <strong>SYN cookies</strong>: השרת מקודד את מצב החיבור לתוך ה-sequence number של ה-SYN-ACK, ולא מקצה כלום עד שה-ACK הסופי מגיע. הפקודה האחרונה כאן אומרת לך אם אתה תחת לחץ כזה:</p>
<pre>sysctl net.ipv4.tcp_syncookies=1          # default on in most distros
sysctl net.ipv4.tcp_max_syn_backlog=8192
netstat -s | grep -i -E 'SYNs to LISTEN|cookies'   # are we under SYN pressure?</pre>
<p>לכל מה שגדול יותר צריך רשת גדולה מזו שלך, ויש כמה לבחור מהן.</p>`
        )
      },
      {
        h: t("Who absorbs it for you?", "מי סופג את זה בשבילך?"),
        body: t(
`<p>Each large provider sells its edge network as a shield. The free tiers already absorb most L3/4 attacks. What you pay for is mainly the rest: L7 detection, people to call, and protection of the bill.</p>
<table>
<tr><th>Service</th><th>What you get</th><th>Price shape</th></tr>
<tr><td>AWS Shield Standard</td><td>Automatic L3/4 protection for everyone, strongest on CloudFront, Route 53 and Global Accelerator (edge locations).</td><td>Free</td></tr>
<tr><td>AWS Shield Advanced</td><td>L7 detection with automatic WAF mitigation, 24/7 Shield Response Team (SRT), health-based detection, <strong>cost protection</strong> (credits for scaling charges caused by a DDoS), WAF fees included for protected resources.</td><td>$3,000/month per organization, 1-year commitment, plus data transfer</td></tr>
<tr><td>Azure DDoS Protection</td><td>Basic infra protection free; <em>Network Protection</em> adds adaptive tuning per public IP, telemetry, Rapid Response team and cost protection. <em>IP Protection</em> is a per-IP SKU for small estates.</td><td>~$2,900/month covering 100 public IPs, or per-IP pricing</td></tr>
<tr><td>Google Cloud Armor</td><td>WAF + DDoS on the global external Application LB; <strong>Adaptive Protection</strong> uses ML to detect L7 anomalies and propose rules. Cloud Armor Enterprise (formerly Managed Protection Plus) adds DDoS response support and bill protection.</td><td>Per policy/rule/request, or ~$3,000/month subscription (Enterprise Annual)</td></tr>
<tr><td>Cloudflare</td><td>Anycast network with hundreds of Tbps of capacity; unmetered DDoS mitigation on every plan, WAF, Bot Management, "Under Attack" mode.</td><td>Plan-based (free tier included)</td></tr>
</table>
<p>Two of the services stand out in price: roughly $3,000 a month, whether you're attacked or not. Is it worth it?</p>
<blockquote>💡 Real world: for many teams the real value of Shield Advanced isn't the mitigation, because the edge already absorbs most L3/4. It's the <strong>cost protection</strong>, and having the SRT write WAF rules with you at 03:00. For a $5k/month AWS bill it's overkill. For a payments platform whose attack-driven scale-out could cost $50k in a weekend, it's insurance.</blockquote>
<p>Our search page, however, isn't being hit by volume. The requests are small and correct, so the network lets them pass.</p>`,
`<p>כל ספק גדול מוכר את רשת ה-edge שלו כמגן. השכבות החינמיות כבר סופגות את רוב מתקפות ה-L3/4. מה שמשלמים עליו הוא בעיקר השאר: זיהוי ב-L7, אנשים להתקשר אליהם, והגנה על החשבון.</p>
<table>
<tr><th>שירות</th><th>מה מקבלים</th><th>מבנה מחיר</th></tr>
<tr><td>AWS Shield Standard</td><td>הגנת L3/4 אוטומטית לכולם, הכי חזקה על CloudFront, Route 53 ו-Global Accelerator (אתרי edge).</td><td>חינם</td></tr>
<tr><td>AWS Shield Advanced</td><td>זיהוי L7 עם mitigation אוטומטי ב-WAF, Shield Response Team (SRT) זמין 24/7, זיהוי לפי health, <strong>cost protection</strong> (קרדיטים על חיובי scaling שנגרמו מ-DDoS), ועלויות WAF כלולות למשאבים המוגנים.</td><td>$3,000 לחודש לארגון, התחייבות לשנה, ועוד data transfer</td></tr>
<tr><td>Azure DDoS Protection</td><td>הגנת תשתית בסיסית בחינם; <em>Network Protection</em> מוסיף כיוונון אדפטיבי לכל IP ציבורי, טלמטריה, צוות Rapid Response ו-cost protection. <em>IP Protection</em> הוא SKU לפי IP לסביבות קטנות.</td><td>בערך $2,900 לחודש שמכסים 100 כתובות IP ציבוריות, או תמחור לפי IP</td></tr>
<tr><td>Google Cloud Armor</td><td>WAF ו-DDoS על ה-Application LB החיצוני הגלובלי; <strong>Adaptive Protection</strong> משתמש ב-ML כדי לזהות אנומליות ב-L7 ולהציע חוקים. Cloud Armor Enterprise (לשעבר Managed Protection Plus) מוסיף תמיכת DDoS response והגנה על החשבון.</td><td>לפי policy, חוק ובקשה, או מנוי של בערך $3,000 לחודש (Enterprise Annual)</td></tr>
<tr><td>Cloudflare</td><td>רשת anycast עם מאות Tbps של קיבולת; mitigation של DDoS בלי הגבלת נפח בכל תוכנית, WAF, Bot Management, מצב "Under Attack".</td><td>לפי תוכנית (כולל tier חינמי)</td></tr>
</table>
<p>המחיר של המסלולים היקרים בולט: בערך $3,000 לחודש, גם אם תקפו אותך וגם אם לא. זה שווה?</p>
<blockquote>💡 מהשטח: להרבה צוותים הערך האמיתי של Shield Advanced הוא לא ה-mitigation, כי ה-edge ממילא סופג את רוב ה-L3/4. הערך הוא ה-<strong>cost protection</strong>, וזה שה-SRT כותב איתך חוקי WAF ב-03:00. לחשבון AWS של $5k לחודש זה overkill. לפלטפורמת תשלומים שה-scale-out בגלל מתקפה יכול לעלות לה $50k בסוף שבוע, זה ביטוח.</blockquote>
<p>אבל דף החיפוש שלנו לא מותקף בנפח. הבקשות קטנות ותקינות, ולכן הרשת נותנת להן לעבור.</p>`
        )
      },
      {
        h: t("Filtering requests that look real", "לסנן בקשות שנראות אמיתיות"),
        body: t(
`<p>L7 attacks pass every network check, because they are real TLS connections with real HTTP. What's left to filter on is <em>behavior</em>, and a WAF gives you four tools, from the broad to the precise:</p>
<ul>
<li><strong>Managed rule groups</strong> are ready-made lists. AWS has <code>AWSManagedRulesCommonRuleSet</code> (OWASP-style), <code>KnownBadInputsRuleSet</code>, <code>AmazonIpReputationList</code> and <code>AnonymousIpList</code> (VPNs, Tor, hosting providers). Cloudflare, Azure and Cloud Armor have equivalents based on the OWASP CRS.</li>
<li><strong>Rate-based rules</strong> count requests per key (IP, forwarded IP, or custom keys like header + path) over a window, and block or challenge above a limit. In AWS WAF the window is 1, 2, 5 or 10 minutes, the minimum limit is 10, and enforcement starts with a delay of tens of seconds. It's a flood brake, not a precise per-second limiter.</li>
<li><strong>Challenges</strong> ask the client to prove that it's a browser: a CAPTCHA, or a silent JS/proof-of-work challenge (AWS <code>Challenge</code>, Cloudflare Managed Challenge / Turnstile). Browsers pass, simple scripts don't.</li>
<li><strong>Bot management</strong> scores each request by TLS fingerprints (JA3/JA4), header order, behavior and IP reputation. It lets you allow verified bots (Googlebot) and block "likely automated" ones.</li>
</ul>
<p>Here is a rate-based rule for AWS WAF. It allows 100 requests per IP in 300 seconds, but only where it hurts, on paths that start with <code>/api/login</code>:</p>
<pre>{
  "Name": "login-rate-limit",
  "Priority": 10,
  "Action": { "Block": {} },
  "Statement": {
    "RateBasedStatement": {
      "Limit": 100,
      "EvaluationWindowSec": 300,
      "AggregateKeyType": "IP",
      "ScopeDownStatement": {
        "ByteMatchStatement": {
          "FieldToMatch": { "UriPath": {} },
          "PositionalConstraint": "STARTS_WITH",
          "SearchString": "/api/login",
          "TextTransformations": [{ "Priority": 0, "Type": "LOWERCASE" }]
        }
      }
    }
  },
  "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "login-rate" }
}</pre>
<p>The <code>ScopeDownStatement</code> is what makes it usable. Nobody logs in 100 times in five minutes, while the same limit on the whole site would block an office that shares one IP.</p>
<blockquote>⚠️ Production tip: deploy every new WAF rule in <strong>Count</strong> mode first, and look at what it would have blocked. Behind a CDN or a corporate NAT, thousands of real users share one IP. Key on the client IP header that the CDN sets (e.g. <code>X-Forwarded-For</code> via <code>FORWARDED_IP</code>), and expect false positives from offices, schools and mobile carriers (CGNAT).</blockquote>
<p>All these rules live at the edge. What if the attacker doesn't go through the edge at all?</p>`,
`<p>מתקפות L7 עוברות כל בדיקת רשת, כי הן חיבורי TLS אמיתיים עם HTTP אמיתי. מה שנשאר לסנן לפיו הוא <em>התנהגות</em>, ול-WAF יש בשביל זה ארבעה כלים, מהרחב למדויק:</p>
<ul>
<li><strong>Managed rule groups</strong> הן רשימות מוכנות. ב-AWS יש <code>AWSManagedRulesCommonRuleSet</code> (בסגנון OWASP), <code>KnownBadInputsRuleSet</code>, <code>AmazonIpReputationList</code> ו-<code>AnonymousIpList</code> (VPNs, Tor, ספקי hosting). ל-Cloudflare, Azure ו-Cloud Armor יש מקבילים שמבוססים על OWASP CRS.</li>
<li><strong>Rate-based rules</strong> סופרים בקשות לפי מפתח (IP, forwarded IP, או מפתחות מותאמים כמו header ועוד path) לאורך חלון זמן, וחוסמים או מציגים challenge מעל הגבול. ב-AWS WAF החלון הוא 1, 2, 5 או 10 דקות, הגבול המינימלי הוא 10, והאכיפה מתחילה בעיכוב של עשרות שניות. זה בלם לשיטפונות, לא limiter מדויק לשנייה.</li>
<li><strong>Challenges</strong> מבקשים מה-client להוכיח שהוא דפדפן: CAPTCHA, או challenge שקט של JS או proof-of-work (ה-<code>Challenge</code> של AWS, Managed Challenge ו-Turnstile של Cloudflare). דפדפנים עוברים, סקריפטים פשוטים לא.</li>
<li><strong>Bot management</strong> נותן ציון לכל בקשה לפי TLS fingerprints (JA3 או JA4), סדר ה-headers, התנהגות ומוניטין ה-IP. הוא מאפשר להתיר בוטים מאומתים (Googlebot) ולחסום את מה ש"כנראה אוטומטי".</li>
</ul>
<p>הנה חוק rate-based ל-AWS WAF. הוא מרשה 100 בקשות לכל IP ב-300 שניות, אבל רק במקום שכואב, ב-paths שמתחילים ב-<code>/api/login</code>:</p>
<pre>{
  "Name": "login-rate-limit",
  "Priority": 10,
  "Action": { "Block": {} },
  "Statement": {
    "RateBasedStatement": {
      "Limit": 100,
      "EvaluationWindowSec": 300,
      "AggregateKeyType": "IP",
      "ScopeDownStatement": {
        "ByteMatchStatement": {
          "FieldToMatch": { "UriPath": {} },
          "PositionalConstraint": "STARTS_WITH",
          "SearchString": "/api/login",
          "TextTransformations": [{ "Priority": 0, "Type": "LOWERCASE" }]
        }
      }
    }
  },
  "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "login-rate" }
}</pre>
<p>ה-<code>ScopeDownStatement</code> הוא מה שהופך את החוק לשימושי. אף אחד לא עושה login מאה פעמים בחמש דקות, אבל אותו גבול על כל האתר היה חוסם משרד שלם שחולק IP אחד.</p>
<blockquote>⚠️ טיפ לפרודקשן: העלה כל חוק WAF חדש קודם במצב <strong>Count</strong>, ובדוק מה הוא היה חוסם. מאחורי CDN או NAT ארגוני, אלפי משתמשים אמיתיים חולקים IP אחד. בנה את המפתח לפי ה-header של IP הלקוח שה-CDN מוסיף (למשל <code>X-Forwarded-For</code> דרך <code>FORWARDED_IP</code>), וצפה ל-false positives ממשרדים, בתי ספר וספקי סלולר (CGNAT).</blockquote>
<p>כל החוקים האלה חיים ב-edge. ומה אם התוקף בכלל לא עובר דרך ה-edge?</p>`
        )
      },
      {
        h: t("The back door: your origin's IP address", "הדלת האחורית: כתובת ה-IP של ה-origin"),
        body: t(
`<p>All the edge protection is bypassed the moment an attacker finds your origin's IP, and there are many ways to find it. Old DNS records are kept by DNS history sites. A subdomain may not go through the proxy (<code>origin.example.com</code>, <code>mail.example.com</code>). Censys and Shodan index the TLS certificate of every IPv4 host. Even your own webhooks reveal your egress IP.</p>
<p>So the goal isn't to hide the address but to make it useless. You do that in layers:</p>
<ul>
<li><strong>Allow only the CDN's network.</strong> On AWS, allow inbound 443 only from the managed prefix list <code>com.amazonaws.global.cloudfront.origin-facing</code>. For Cloudflare, allow only its published IP ranges.</li>
<li><strong>Prove that it's <em>your</em> distribution.</strong> An IP allowlist admits every CloudFront or Cloudflare customer. Add a secret header that the CDN injects (<code>X-Origin-Verify: &lt;rotated secret&gt;</code>), and have the ALB/WAF reject requests without it. Or use Cloudflare <strong>Authenticated Origin Pulls</strong> (an mTLS client cert from the edge).</li>
<li><strong>Have no public origin at all.</strong> CloudFront <strong>VPC origins</strong> reach an ALB/NLB/EC2 in a private subnet. Cloudflare Tunnel (<code>cloudflared</code>) makes an outbound-only connection, so the origin has no inbound ports.</li>
<li><strong>Rotate the origin IP</strong> after you move behind a CDN, because the old one is already in DNS history.</li>
</ul>
<p>The first layer takes two commands on AWS. One finds the ID of the prefix list in your region, and the other opens the Security Group to that list only:</p>
<pre># Security Group: only CloudFront may reach the ALB
aws ec2 describe-managed-prefix-lists \\
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing
aws ec2 authorize-security-group-ingress --group-id sg-0abc \\
  --ip-permissions 'IpProtocol=tcp,FromPort=443,ToPort=443,PrefixListIds=[{PrefixListId=pl-3b927c52}]'</pre>
<p>Make sure that the old rule for <code>0.0.0.0/0</code> is gone. Security Group rules only add permissions, so if it stays, the new one changes nothing.</p>
<p>The edge filters and the origin is locked. There's one more thing an attack can drain.</p>`,
`<p>כל ההגנה ב-edge נעקפת ברגע שתוקף מוצא את ה-IP של ה-origin שלך, ויש הרבה דרכים למצוא אותו. רשומות DNS ישנות נשמרות באתרי DNS history. ייתכן ש-subdomain לא עובר דרך ה-proxy (<code>origin.example.com</code>, <code>mail.example.com</code>). Censys ו-Shodan ממפים את תעודת ה-TLS של כל host ב-IPv4. אפילו ה-webhooks שלך חושפים את ה-IP היוצא.</p>
<p>לכן המטרה היא לא להסתיר את הכתובת אלא להפוך אותה לחסרת ערך. עושים את זה בשכבות:</p>
<ul>
<li><strong>להתיר רק את הרשת של ה-CDN.</strong> ב-AWS מתירים כניסה ב-443 רק מה-managed prefix list בשם <code>com.amazonaws.global.cloudfront.origin-facing</code>. ב-Cloudflare מתירים רק את טווחי ה-IP שהם מפרסמים.</li>
<li><strong>להוכיח שזה ה-distribution <em>שלך</em>.</strong> allowlist לפי IP מכניס כל לקוח של CloudFront או Cloudflare. הוסף header סודי שה-CDN מזריק (<code>X-Origin-Verify: &lt;rotated secret&gt;</code>), ודאג שה-ALB או ה-WAF ידחו בקשות בלעדיו. אפשר גם להשתמש ב-<strong>Authenticated Origin Pulls</strong> של Cloudflare (תעודת לקוח ב-mTLS מה-edge).</li>
<li><strong>לא להחזיק origin ציבורי בכלל.</strong> <strong>VPC origins</strong> של CloudFront מגיעים ל-ALB, NLB או EC2 ב-subnet פרטי. Cloudflare Tunnel (<code>cloudflared</code>) פותח חיבור יוצא בלבד, כך שאין ל-origin שום port פתוח פנימה.</li>
<li><strong>להחליף את ה-IP של ה-origin</strong> אחרי שעברת לעבוד מאחורי CDN, כי הישן כבר נמצא ב-DNS history.</li>
</ul>
<p>השכבה הראשונה דורשת שתי פקודות ב-AWS. אחת מוצאת את ה-ID של ה-prefix list ב-region שלך, והשנייה פותחת את ה-Security Group רק לרשימה הזאת:</p>
<pre># Security Group: only CloudFront may reach the ALB
aws ec2 describe-managed-prefix-lists \\
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing
aws ec2 authorize-security-group-ingress --group-id sg-0abc \\
  --ip-permissions 'IpProtocol=tcp,FromPort=443,ToPort=443,PrefixListIds=[{PrefixListId=pl-3b927c52}]'</pre>
<p>ודא שהחוק הישן ל-<code>0.0.0.0/0</code> נמחק. חוקים ב-Security Group רק מוסיפים הרשאות, ולכן אם הוא נשאר, החדש לא משנה כלום.</p>
<p>ה-edge מסנן וה-origin נעול. יש עוד דבר אחד שמתקפה יכולה לרוקן.</p>`
        )
      },
      {
        h: t("Your wallet, and the first 30 minutes", "הארנק שלך, ו-30 הדקות הראשונות"),
        body: t(
`<p>In the cloud, an L7 attack that gets past the cache doesn't always take you down. Autoscaling "saves" you and sends the bill. HPA scales Pods to <code>maxReplicas</code>, Karpenter adds nodes, Lambda scales to its concurrency limit, the DB scales up, and egress is billed per GB. This is <strong>denial of wallet</strong>, and it's what was happening to our search page.</p>
<p>The defenses are prepared in advance. Cache aggressively, even 1 s on hot public endpoints. Set sane caps on <code>maxReplicas</code> and concurrency, and add budget alerts. Rate-limit expensive endpoints harder than cheap ones, and consider the provider's cost protection.</p>
<p>And when it happens anyway, this is a <strong>runbook for the first 30 minutes</strong>:</p>
<ol>
<li><strong>Confirm it's an attack</strong>, not a launch or a viral post. In the CDN/WAF logs, look at the top client IPs, ASNs, countries, user agents, JA3/JA4 fingerprints and paths. A real spike follows your marketing. An attack hammers one path from hosting ASNs with identical fingerprints.</li>
<li><strong>Protect the origin first.</strong> If the origin's logs show source IPs that aren't the CDN's, it's being hit directly, so fix the allowlist now.</li>
<li><strong>Turn up the edge.</strong> On Cloudflare, use "Under Attack" or a challenge on the targeted path. On AWS WAF, use a rate rule + the <code>Challenge</code> action, scoped to that path. Block by geo or ASN if the traffic is clearly foreign to your user base.</li>
<li><strong>Shed load gracefully.</strong> Cache the attacked page, return a static response, disable expensive features (search suggestions) behind flags, and keep checkout and login working.</li>
<li><strong>Escalate.</strong> Open a case with AWS SRT / Azure DDoS Rapid Response / Cloudflare support, and post updates on the status page.</li>
<li><strong>Don't</strong> switch DNS to point straight at the origin "to bypass the CDN". You'd simply announce your origin's IP to the attacker.</li>
</ol>
<blockquote>💡 Real world: attacks often come in waves and change vectors when blocked (from <code>/</code> to <code>/search?q=random</code> to POST <code>/login</code>). Keep the war room open for hours after it "stops", and write the rules you improvised into IaC afterwards.</blockquote>
<p>What to remember: volume is a job for the edge network, behavior is a job for your WAF rules, and both are worth nothing if the origin answers strangers. For the anycast that absorbs the volume, read <a href="#/lesson/net-bgp-anycast">BGP and anycast</a>. For limits inside your own service, continue with <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`,
`<p>בענן, מתקפת L7 שעוברת את ה-cache לא תמיד מפילה אותך. ה-autoscaling "מציל" אותך ושולח חשבונית. HPA מגדיל Pods עד <code>maxReplicas</code>, Karpenter מוסיף nodes, Lambda גדל עד מגבלת ה-concurrency, ה-DB גדל, וה-egress מחויב לפי GB. לזה קוראים <strong>denial of wallet</strong>, וזה מה שקרה לדף החיפוש שלנו.</p>
<p>את ההגנות מכינים מראש. שמור הרבה ב-cache, אפילו שנייה אחת על endpoints ציבוריים חמים. קבע תקרות סבירות ל-<code>maxReplicas</code> ול-concurrency, והוסף התראות תקציב. שים rate limit חזק יותר על endpoints יקרים מאשר על זולים, ושקול את ה-cost protection של הספק.</p>
<p>וכשזה קורה בכל זאת, הנה <strong>runbook ל-30 הדקות הראשונות</strong>:</p>
<ol>
<li><strong>ודא שזו מתקפה</strong>, ולא השקה או פוסט ויראלי. בלוגים של ה-CDN וה-WAF, הסתכל על כתובות ה-IP המובילות, ASNs, מדינות, user agents, JA3 או JA4 fingerprints ו-paths. קפיצה אמיתית באה אחרי שיווק. מתקפה דופקת path אחד מ-ASNs של hosting עם fingerprints זהים.</li>
<li><strong>הגן קודם על ה-origin.</strong> אם בלוגים של ה-origin יש כתובות מקור שאינן של ה-CDN, פונים אליו ישירות, אז תקן את ה-allowlist עכשיו.</li>
<li><strong>הגבר את ה-edge.</strong> ב-Cloudflare, הפעל מצב "Under Attack" או challenge על ה-path המותקף. ב-AWS WAF, הפעל חוק rate ופעולת <code>Challenge</code> שמוגבלים ל-path הזה. חסום לפי מדינה או ASN אם התעבורה זרה בבירור לבסיס המשתמשים שלך.</li>
<li><strong>הורד עומס בצורה מסודרת.</strong> שמור ב-cache את הדף המותקף, החזר תשובה סטטית, כבה פיצ'רים יקרים (הצעות חיפוש) מאחורי flags, ושמור על checkout ו-login עובדים.</li>
<li><strong>הסלם.</strong> פתח case מול AWS SRT, Azure DDoS Rapid Response או התמיכה של Cloudflare, ועדכן את ה-status page.</li>
<li><strong>אל</strong> תפנה את ה-DNS ישירות ל-origin "כדי לעקוף את ה-CDN". ככה פשוט תודיע לתוקף מה ה-IP של ה-origin שלך.</li>
</ol>
<blockquote>💡 מהשטח: מתקפות מגיעות לרוב בגלים ומחליפות וקטור כשחוסמים אותן (מ-<code>/</code> ל-<code>/search?q=random</code> ואז ל-POST על <code>/login</code>). השאר את ה-war room פתוח כמה שעות אחרי שזה "נגמר", ואחר כך הכנס ל-IaC את החוקים שאלתרת.</blockquote>
<p>מה לזכור: בנפח מטפלת רשת ה-edge, בהתנהגות מטפלים חוקי ה-WAF שלך, ושניהם לא שווים כלום אם ה-origin עונה לזרים. על ה-anycast שסופג את הנפח, קרא את השיעור על <a href="#/lesson/net-bgp-anycast">BGP ו-anycast</a>. למגבלות בתוך השירות שלך, המשך אל <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`
        )
      }
    ],
    diagram: "botnet --(Tbps UDP/SYN)--> anycast edge PoPs (absorb L3/4)\n                               |\n                         WAF: managed rules, rate rules, challenge, bot score (L7)\n                               |  only CDN prefix list + X-Origin-Verify\n                               v\n                         origin (private / VPC origin)  -- HPA maxReplicas cap",
    handsOn: [
      { cmd: "netstat -s | grep -i -E 'SYNs to LISTEN|syncookies'; sysctl net.ipv4.tcp_syncookies", what: t("Check whether a Linux host is seeing SYN overflow and whether SYN cookies are enabled.", "בדוק אם host של Linux רואה SYN overflow והאם SYN cookies מופעלים.") },
      { cmd: "aws wafv2 get-sampled-requests --web-acl-arn $ACL --rule-metric-name login-rate --scope CLOUDFRONT --time-window StartTime=$(date -u -d '-15 min' +%s),EndTime=$(date -u +%s) --max-items 100 --region us-east-1", what: t("Sample the requests a WAF rule matched - first step before switching a rule from Count to Block.", "קבל דגימה של הבקשות שחוק WAF תפס - הצעד הראשון לפני שמעבירים חוק מ-Count ל-Block.") },
      { cmd: "curl -sk --resolve www.example.com:443:203.0.113.10 https://www.example.com/ -o /dev/null -w '%{http_code}\\n'", what: t("Test origin cloaking: hit the origin IP directly with the real Host/SNI. Anything other than a timeout or 403 means the origin is exposed.", "בדוק את ה-origin cloaking: פנה ישירות ל-IP של ה-origin עם ה-Host וה-SNI האמיתיים. כל תשובה חוץ מ-timeout או 403 אומרת שה-origin חשוף.") },
      { cmd: "awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -20", what: t("Quick top-talkers from an access log during an L7 spike (use the real client IP field behind a CDN).", "רשימת top talkers מהירה מ-access log בזמן קפיצה ב-L7 (מאחורי CDN, השתמש בשדה ה-IP האמיתי של הלקוח).") }
    ],
    mnemonic: t(
      "\"Absorb, filter, hide, cap\": anycast absorbs L3/4, WAF filters L7, cloaking hides the origin, caps protect the wallet.",
      "\"לספוג, לסנן, להסתיר, להגביל\": ה-anycast סופג L3/4, ה-WAF מסנן L7, ה-cloaking מסתיר את ה-origin, והתקרות מגינות על הארנק."
    ),
    pitfalls: [
      t("Putting a CDN in front but leaving the origin reachable from 0.0.0.0/0 - attackers find it via DNS history or certificate scans and skip the edge entirely.", "לשים CDN מלפנים אבל להשאיר את ה-origin נגיש מ-0.0.0.0/0 - התוקפים מוצאים אותו דרך DNS history או סריקות תעודות ומדלגים על ה-edge לגמרי."),
      t("Allowlisting only the CDN's IP ranges - any other customer of the same CDN can still reach your origin. Add a secret header or mTLS.", "לעשות allowlist רק לטווחי ה-IP של ה-CDN - כל לקוח אחר של אותו CDN עדיין יכול להגיע ל-origin שלך. תוסיף header סודי או mTLS."),
      t("Rate limiting by IP behind a proxy without using the forwarded client IP - you either block the CDN itself or never block anything.", "rate limiting לפי IP מאחורי proxy בלי להשתמש ב-IP הלקוח שמועבר - או שאתה חוסם את ה-CDN עצמו או שאתה אף פעם לא חוסם כלום."),
      t("Uncapped autoscaling: the attack is 'handled' and the month's bill is 10×.", "autoscaling בלי תקרה: המתקפה 'טופלה' והחשבון של החודש פי 10.")
    ],
    interview: [
      { q: t("Why can't a WAF stop a 3 Tbps UDP amplification attack, and what does?", "למה WAF לא יכול לעצור מתקפת UDP amplification של 3Tbps, ומה כן?"),
        a: t("A WAF inspects HTTP; amplification is raw UDP volume that saturates links before any L7 device sees it. It's stopped by capacity and filtering upstream: a global anycast network/scrubbing centers dropping UDP from reflector ports (53, 123, 11211) toward a web origin that only needs TCP 443.", "WAF בודק HTTP; amplification זה נפח UDP גולמי שמציף את הקווים לפני שרכיב L7 בכלל רואה אותו. עוצרים אותו בעזרת קיבולת וסינון במעלה הזרם: רשת anycast גלובלית או scrubbing centers שזורקים UDP מ-ports של reflectors (53, 123, 11211) לכיוון origin שצריך רק TCP 443.") },
      { q: t("How do you make sure only your CDN can reach your origin?", "איך מוודאים שרק ה-CDN שלך יכול להגיע ל-origin?"),
        a: t("Layers: network allowlist of CDN ranges (CloudFront managed prefix list), plus proof of the specific distribution (secret header checked at ALB/WAF, or authenticated origin pulls with mTLS), or best - no public origin (CloudFront VPC origins, Cloudflare Tunnel). Then rotate the old exposed IP and test by hitting the origin directly.", "בשכבות: allowlist ברמת הרשת לטווחי ה-CDN (ה-managed prefix list של CloudFront), ועוד הוכחה שזה ה-distribution הספציפי שלך (header סודי שנבדק ב-ALB או ב-WAF, או authenticated origin pulls עם mTLS), או הכי טוב - בלי origin ציבורי (VPC origins של CloudFront, Cloudflare Tunnel). אחר כך מחליפים את ה-IP הישן שנחשף ובודקים על ידי פנייה ישירה ל-origin.") }
    ],
    quiz: [
      { q: t("Which attack is best mitigated by SYN cookies?", "איזו מתקפה נבלמת הכי טוב בעזרת SYN cookies?"),
        options: [t("HTTP GET flood on /search", "HTTP GET flood על /search"), t("DNS amplification", "DNS amplification"), t("TCP SYN flood filling the half-open connection backlog", "TCP SYN flood שממלא את ה-backlog של החיבורים החצי-פתוחים"), t("Web cache poisoning", "Web cache poisoning")],
        answer: 2,
        explain: t("SYN cookies encode state in the SYN-ACK sequence number, so the server allocates nothing for half-open connections and the backlog can't be exhausted.", "SYN cookies מקודדים את ה-state ב-sequence number של ה-SYN-ACK, כך שהשרת לא מקצה כלום לחיבורים חצי-פתוחים ואי אפשר למצות את ה-backlog.") },
      { q: t("Your site is behind CloudFront, but during an attack the origin ALB logs show source IPs from a hosting provider, not CloudFront. What's first?", "האתר שלך מאחורי CloudFront, אבל בזמן מתקפה ה-logs של ה-ALB מראים כתובות מקור של ספק hosting, לא של CloudFront. מה קודם?"),
        options: [t("Restrict the ALB Security Group to the CloudFront origin-facing prefix list and require a secret origin header", "להגביל את ה-Security Group של ה-ALB ל-prefix list של CloudFront ולדרוש header סודי ל-origin"), t("Raise HPA maxReplicas", "להעלות את ה-maxReplicas של ה-HPA"), t("Lower the CloudFront TTLs", "להוריד את ה-TTLs ב-CloudFront"), t("Point DNS directly at the ALB", "להפנות את ה-DNS ישירות ל-ALB")],
        answer: 0,
        explain: t("The attacker is bypassing the edge. Close the origin to everything except your distribution; scaling up just pays for the attack and pointing DNS at the ALB makes it worse.", "התוקף עוקף את ה-edge. סגור את ה-origin לכל דבר חוץ מה-distribution שלך; להגדיל רק משלם על המתקפה, ולהפנות DNS ל-ALB מחמיר את המצב.") },
      { q: t("Why roll out a new WAF rate-based rule in Count mode first?", "למה להעלות חוק rate חדש ב-WAF קודם במצב Count?"),
        options: [t("Count mode is cheaper", "מצב Count זול יותר"), t("To see what it would block - shared IPs (CGNAT, offices) can trigger false positives", "כדי לראות מה הוא היה חוסם - כתובות משותפות (CGNAT, משרדים) יכולות לגרום ל-false positives"), t("Block mode needs Shield Advanced", "מצב Block דורש Shield Advanced"), t("Rate rules only work in Count mode", "חוקי rate עובדים רק במצב Count")],
        answer: 1,
        explain: t("Real users behind one NAT or a mobile carrier can exceed per-IP limits. Count + sampled requests shows the blast radius before you block paying customers.", "משתמשים אמיתיים מאחורי NAT אחד או ספק סלולר יכולים לעבור את הגבול לפי IP. Count יחד עם sampled requests מראה את ה-blast radius לפני שחוסמים לקוחות משלמים.") },
      { q: t("What is 'denial of wallet'?", "מה זה 'denial of wallet'?"),
        options: [t("A ransomware variant", "סוג של ransomware"), t("An attack that's absorbed by autoscaling and serverless, so the damage is the cloud bill rather than downtime", "מתקפה שנספגת על ידי autoscaling ו-serverless, כך שהנזק הוא חשבון הענן ולא downtime"), t("Blocking a payment provider's IPs", "חסימה של כתובות IP של ספק תשלומים"), t("Exhausting AWS service quotas", "מיצוי של service quotas ב-AWS")],
        answer: 1,
        explain: t("Elastic infra keeps serving the attack and bills for every Pod, node, invocation and GB. Caps, caching, rate limits and provider cost protection limit it.", "תשתית אלסטית ממשיכה לשרת את המתקפה ומחייבת על כל Pod, node, הפעלה ו-GB. תקרות, cache, rate limits וה-cost protection של הספק מגבילים את זה.") }
    ],
    playground: "firewall",
    related: ["net-proxies-cdn", "net-firewalls", "net-bgp-anycast", "pr-rate-limiters", "k8s-hpa-deep", "pr-security-ops"]
  });

  G.push({ term: "SYN flood", track: "networking", lesson: "net-ddos-edge",
    def: t("A DoS attack sending masses of TCP SYNs (often spoofed) so the server fills its half-open connection backlog; mitigated by SYN cookies and edge scrubbing.", "מתקפת DoS ששולחת המון SYN של TCP (לרוב מזויפים) כך שהשרת ממלא את ה-backlog של החיבורים החצי-פתוחים; נבלמת בעזרת SYN cookies ו-scrubbing ב-edge.") });
  G.push({ term: "Amplification attack", track: "networking", lesson: "net-ddos-edge",
    def: t("Reflection DDoS where small spoofed UDP queries to open servers (DNS, NTP, memcached) trigger much larger replies aimed at the victim - factors from ~30× to ~50,000×.", "DDoS מסוג reflection שבו שאילתות UDP קטנות ומזויפות לשרתים פתוחים (DNS, NTP, memcached) גורמות לתשובות גדולות בהרבה שמכוונות לקורבן - פקטורים מבערך 30× עד בערך 50,000×.") });
  G.push({ term: "Origin cloaking", track: "networking", lesson: "net-ddos-edge",
    def: t("Making the origin reachable only through your CDN (prefix-list allowlist + secret header/mTLS, or a private VPC origin/tunnel) so attackers can't bypass edge protection.", "לגרום ל-origin להיות נגיש רק דרך ה-CDN שלך (allowlist לפי prefix list ועוד header סודי או mTLS, או VPC origin פרטי או tunnel) כדי שתוקפים לא יוכלו לעקוף את ההגנה ב-edge.") });
})();

(function () {
  var L = window.INFRA.lessons, G = window.INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* ------------------------------------------------- net-grpc-production */
  L.push({
    id: "net-grpc-production",
    track: "networking",
    order: 33,
    icon: "📡",
    level: 3,
    minutes: 18,
    title: t("gRPC in Production", "gRPC בפרודקשן"),
    tldr: t(
      "gRPC runs many RPCs as streams over one long-lived HTTP/2 connection - great for latency, terrible for L4 load balancers, which pin all of a client's traffic to one backend. Balance per request (L7 proxy, client-side LB, xDS) or recycle connections with MAX_CONNECTION_AGE, always set deadlines, retry only UNAVAILABLE, and evolve protobuf by adding fields, never renumbering them.",
      "gRPC מריץ הרבה RPCs כ-streams על חיבור HTTP/2 אחד וארוך-חיים - מעולה ל-latency, נורא ל-load balancers ב-L4, שמצמידים את כל התעבורה של לקוח ל-backend אחד. תעשה איזון לפי בקשה (L7 proxy, client-side LB, xDS) או תמחזר חיבורים עם MAX_CONNECTION_AGE, תמיד תגדיר deadlines, תעשה retry רק על UNAVAILABLE, ותפתח את ה-protobuf על ידי הוספת שדות, אף פעם לא שינוי מספרים."
    ),
    intro: t(
`<p>The orders service was slow, so the HPA scaled it from 10 Pods to 30. Nothing improved. The dashboard shows ten Pods sweating and twenty that do nothing at all. The Service is configured correctly, readiness is green, and the same setup works perfectly for your REST services.</p>
<p>The difference is gRPC. It's fast because it keeps one connection open and sends everything over it, and that same decision breaks load balancing, health checks and dashboards that were built for short HTTP requests. We'll start with what travels on the wire, fix the idle Pods, and then go through deadlines, debugging and keepalive. By the end you'll know what to configure before a gRPC service goes to production.</p>`,
`<p>שירות ההזמנות היה איטי, ולכן ה-HPA הגדיל אותו מ-10 Pods ל-30. שום דבר לא השתפר. בדשבורד רואים עשרה Pods מזיעים ועשרים שלא עושים כלום. ה-Service מוגדר נכון, ה-readiness ירוק, ואותו setup עובד מצוין עם שירותי ה-REST שלך.</p>
<p>ההבדל הוא gRPC. הוא מהיר כי הוא מחזיק חיבור אחד פתוח ושולח עליו הכול, ואותה החלטה שוברת load balancing, health checks ודשבורדים שנבנו לבקשות HTTP קצרות. נתחיל במה שעובר על החוט, נתקן את ה-Pods הבטלים, ואז נעבור על deadlines, דיבוג ו-keepalive. בסוף תדע מה להגדיר לפני ששירות gRPC עולה לפרודקשן.</p>`
    ),
    analogy: t(
      "HTTP/1.1 is a taxi per trip: each request finds its own ride, so a dispatcher (L4 LB) naturally spreads trips across drivers. gRPC is a private shuttle: the client books one driver in the morning and sends every trip through them all day. The dispatcher sees one booking and thinks the load is balanced - while one driver is exhausted and the new drivers hired at noon sit idle.",
      "HTTP/1.1 זה מונית לכל נסיעה: כל בקשה מוצאת לעצמה נהג, אז הסדרן (L4 LB) מפזר נסיעות בין הנהגים באופן טבעי. gRPC זה שאטל פרטי: הלקוח מזמין נהג אחד בבוקר ושולח דרכו את כל הנסיעות כל היום. הסדרן רואה הזמנה אחת וחושב שהעומס מאוזן - בזמן שנהג אחד גמור והנהגים החדשים שגויסו בצהריים יושבים בלי עבודה."
    ),
    sections: [
      {
        h: t("What travels on the wire, and the contract behind it", "מה עובר על החוט, והחוזה שמאחוריו"),
        body: t(
`<p>Every RPC is one <strong>HTTP/2 stream</strong>: a <code>POST /package.Service/Method</code> with <code>content-type: application/grpc</code>. The protobuf messages travel in DATA frames, each with a prefix (a 1-byte compression flag + a 4-byte length). The result comes at the end, in <strong>trailers</strong> called <code>grpc-status</code> and <code>grpc-message</code>.</p>
<p>There are four shapes: unary, server-streaming, client-streaming and bidirectional. The default maximum for an inbound message is <strong>4 MB</strong> in most implementations.</p>
<p>The contract is a <code>.proto</code> file. Look at the numbers after the equals signs, because they matter more than the names:</p>
<pre>syntax = "proto3";
package shop.v1;

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc WatchOrders(WatchRequest) returns (stream OrderEvent);
}

message Order {
  string id = 1;
  int64 total_cents = 2;
  OrderStatus status = 3;
  reserved 4;                 // was 'coupon' - never reuse the number
  reserved "coupon";
  optional string note = 5;   // proto3 optional: presence is tracked
}

enum OrderStatus {
  ORDER_STATUS_UNSPECIFIED = 0;   // zero value must be a safe default
  ORDER_STATUS_PAID = 1;
}</pre>
<p>Only the field <em>numbers</em> and types are sent, never the names. The <strong>compatibility rules</strong> follow from that:</p>
<ul>
<li><strong>Adding a field</strong> is safe. Old readers skip unknown fields, and new readers see the default value.</li>
<li><strong>Removing a field</strong> means marking its number (and name) as <code>reserved</code>. If somebody reuses the number, old clients decode the new data as the wrong thing, and the corruption is silent.</li>
<li><strong>Changing a field number</strong>, and most type changes, break the contract. A few are wire-compatible, e.g. <code>int32</code>↔<code>int64</code>, but values may be truncated.</li>
<li><strong>Renaming a field</strong> is safe on the wire, but it breaks JSON transcoding and generated code.</li>
</ul>
<p>Don't rely on people to remember this. Let CI enforce it with <code>buf breaking --against '.git#branch=main'</code>.</p>
<p>The key words in this section were "one stream". Where does the stream live, and for how long?</p>`,
`<p>כל RPC הוא <strong>stream אחד של HTTP/2</strong>: <code>POST /package.Service/Method</code> עם <code>content-type: application/grpc</code>. הודעות ה-protobuf עוברות ב-DATA frames, ולכל אחת יש קידומת (byte אחד לדגל דחיסה ועוד 4 bytes לאורך). התוצאה מגיעה בסוף, ב-<strong>trailers</strong> בשם <code>grpc-status</code> ו-<code>grpc-message</code>.</p>
<p>יש ארבע צורות: unary, server-streaming, client-streaming ודו-כיווני. הגודל המקסימלי של הודעה נכנסת הוא כברירת מחדל <strong>4MB</strong> ברוב המימושים.</p>
<p>החוזה הוא קובץ <code>.proto</code>. הסתכל על המספרים שאחרי סימני השוויון, כי הם חשובים יותר מהשמות:</p>
<pre>syntax = "proto3";
package shop.v1;

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc WatchOrders(WatchRequest) returns (stream OrderEvent);
}

message Order {
  string id = 1;
  int64 total_cents = 2;
  OrderStatus status = 3;
  reserved 4;                 // was 'coupon' - never reuse the number
  reserved "coupon";
  optional string note = 5;   // proto3 optional: presence is tracked
}

enum OrderStatus {
  ORDER_STATUS_UNSPECIFIED = 0;   // zero value must be a safe default
  ORDER_STATUS_PAID = 1;
}</pre>
<p>רק ה<em>מספרים</em> של השדות והטיפוסים נשלחים, ואף פעם לא השמות. מכאן נובעים <strong>כללי התאימות</strong>:</p>
<ul>
<li><strong>הוספת שדה</strong> בטוחה. קוראים ישנים מדלגים על שדות לא מוכרים, וקוראים חדשים רואים ערך ברירת מחדל.</li>
<li><strong>בהסרת שדה</strong> מסמנים את המספר (והשם) כ-<code>reserved</code>. אם מישהו ישתמש שוב במספר, לקוחות ישנים יפענחו את המידע החדש כמשהו אחר, וההשחתה שקטה.</li>
<li><strong>שינוי מספר של שדה</strong>, ורוב שינויי הטיפוס, שוברים את החוזה. כמה מהם תואמים ברמת ה-wire, למשל <code>int32</code>↔<code>int64</code>, אבל ערכים עלולים להיחתך.</li>
<li><strong>שינוי שם של שדה</strong> בטוח ב-wire, אבל שובר JSON transcoding וקוד מג'ונרט.</li>
</ul>
<p>אל תסמוך על אנשים שיזכרו את זה. תן ל-CI לאכוף עם <code>buf breaking --against '.git#branch=main'</code>.</p>
<p>המילים החשובות בחלק הזה היו "stream אחד". איפה ה-stream הזה חי, וכמה זמן?</p>`
        )
      },
      {
        h: t("Why twenty Pods sit idle", "למה עשרים Pods יושבים בטלים"),
        body: t(
`<p>A gRPC client opens <strong>one</strong> HTTP/2 connection per backend address and sends every RPC over it, for hours. An L4 load balancer, such as an AWS NLB or a Kubernetes <code>ClusterIP</code> Service via kube-proxy/iptables, balances <em>connections</em>, not requests. Now follow the numbers:</p>
<ul>
<li>10 client Pods open 10 connections, which reach at most 10 of your 30 server Pods. The other 20 sit idle.</li>
<li>After the HPA scales the servers from 10 to 30, the new Pods get <strong>zero</strong> traffic, because existing connections never move.</li>
<li>One busy client pins one server at 100% CPU while the "average" looks fine.</li>
</ul>
<p>So either something must understand streams, or connections must not live forever. These are the options:</p>
<table>
<tr><th>Fix</th><th>How</th><th>Trade-off</th></tr>
<tr><td><strong>L7 proxy</strong></td><td>Envoy, Linkerd/Istio sidecars, AWS ALB (target group protocol version <code>gRPC</code>), GCP/Azure L7 LBs balance per <em>stream</em>.</td><td>Extra hop and CPU; simplest operationally.</td></tr>
<tr><td><strong>Client-side LB</strong></td><td>Headless Service (<code>clusterIP: None</code>) → DNS returns all Pod IPs; client uses <code>round_robin</code> and connects to each.</td><td>DNS re-resolution lag; every client opens N connections.</td></tr>
<tr><td><strong>xDS (proxyless)</strong></td><td>gRPC library gets endpoints, weights and policies from a control plane (Istio, Traffic Director / Cloud Service Mesh) over the xDS API.</td><td>Needs a control plane; library support varies by language.</td></tr>
<tr><td><strong>MAX_CONNECTION_AGE</strong></td><td>Server sends GOAWAY after e.g. 5 min (+ grace), clients reconnect and re-balance through the L4 LB.</td><td>Cheap mitigation, not true per-request balancing.</td></tr>
</table>
<p>The second and the fourth need only code. First the client that connects to every Pod, and then the server that retires old connections:</p>
<pre>// Go client: client-side round robin over a headless Service
conn, _ := grpc.NewClient("dns:///orders-headless.shop.svc.cluster.local:9090",
    grpc.WithDefaultServiceConfig(\`{"loadBalancingConfig":[{"round_robin":{}}]}\`),
    grpc.WithTransportCredentials(creds))

// Go server: force periodic reconnects so new Pods get traffic
grpc.NewServer(grpc.KeepaliveParams(keepalive.ServerParameters{
    MaxConnectionAge:      5 * time.Minute,
    MaxConnectionAgeGrace: 30 * time.Second, // let in-flight RPCs finish
}))</pre>
<p>Notice the <code>dns:///</code> and the headless Service in the first part. With a normal ClusterIP, DNS returns a single address, and <code>round_robin</code> would have nothing to choose from. In the second part, <code>MaxConnectionAgeGrace</code> gives running RPCs time to finish.</p>
<p>The traffic is now spread. Next question: what happens to a call when its server hangs?</p>`,
`<p>לקוח gRPC פותח חיבור HTTP/2 <strong>אחד</strong> לכל כתובת backend ושולח עליו את כל ה-RPCs, במשך שעות. load balancer ב-L4, כמו AWS NLB או Service מסוג <code>ClusterIP</code> ב-Kubernetes דרך kube-proxy ו-iptables, מאזן <em>חיבורים</em> ולא בקשות. עכשיו עקוב אחרי המספרים:</p>
<ul>
<li>10 Pods של לקוח פותחים 10 חיבורים, שמגיעים לכל היותר ל-10 מתוך 30 ה-Pods של השרת. 20 האחרים יושבים בטלים.</li>
<li>אחרי שה-HPA מגדיל את השרתים מ-10 ל-30, ה-Pods החדשים מקבלים <strong>אפס</strong> תעבורה, כי חיבורים קיימים אף פעם לא זזים.</li>
<li>לקוח עמוס אחד מצמיד שרת אחד ל-100% CPU בזמן שה"ממוצע" נראה בסדר.</li>
</ul>
<p>כלומר, או שמישהו צריך להבין streams, או שחיבורים לא יכולים לחיות לנצח. אלה האפשרויות:</p>
<table>
<tr><th>תיקון</th><th>איך</th><th>Trade-off</th></tr>
<tr><td><strong>L7 proxy</strong></td><td>Envoy, sidecars של Linkerd או Istio, AWS ALB (target group עם protocol version <code>gRPC</code>), LBs של L7 ב-GCP וב-Azure מאזנים לפי <em>stream</em>.</td><td>עוד hop ו-CPU; הכי פשוט תפעולית.</td></tr>
<tr><td><strong>Client-side LB</strong></td><td>Headless Service (<code>clusterIP: None</code>) ← ה-DNS מחזיר את כל כתובות ה-Pods; הלקוח משתמש ב-<code>round_robin</code> ומתחבר לכל אחד.</td><td>עיכוב ב-DNS re-resolution; כל לקוח פותח N חיבורים.</td></tr>
<tr><td><strong>xDS (proxyless)</strong></td><td>ספריית ה-gRPC מקבלת endpoints, משקלים ו-policies מ-control plane (Istio, Traffic Director או Cloud Service Mesh) דרך ה-API של xDS.</td><td>צריך control plane; התמיכה בספריות משתנה לפי שפה.</td></tr>
<tr><td><strong>MAX_CONNECTION_AGE</strong></td><td>השרת שולח GOAWAY אחרי למשל 5 דקות (ועוד grace), הלקוחות מתחברים מחדש ומתאזנים מחדש דרך ה-L4 LB.</td><td>mitigation זול, לא איזון אמיתי לפי בקשה.</td></tr>
</table>
<p>השנייה והרביעית דורשות רק קוד. קודם ה-client שמתחבר לכל Pod, ואחריו השרת שמוציא חיבורים ישנים לפנסיה:</p>
<pre>// Go client: client-side round robin over a headless Service
conn, _ := grpc.NewClient("dns:///orders-headless.shop.svc.cluster.local:9090",
    grpc.WithDefaultServiceConfig(\`{"loadBalancingConfig":[{"round_robin":{}}]}\`),
    grpc.WithTransportCredentials(creds))

// Go server: force periodic reconnects so new Pods get traffic
grpc.NewServer(grpc.KeepaliveParams(keepalive.ServerParameters{
    MaxConnectionAge:      5 * time.Minute,
    MaxConnectionAgeGrace: 30 * time.Second, // let in-flight RPCs finish
}))</pre>
<p>שים לב ל-<code>dns:///</code> ול-headless Service בחלק הראשון. עם ClusterIP רגיל ה-DNS מחזיר כתובת אחת, ול-<code>round_robin</code> לא היה בין מה לבחור. בחלק השני, <code>MaxConnectionAgeGrace</code> נותן ל-RPCs שרצים זמן לסיים.</p>
<p>התעבורה מתחלקת עכשיו. השאלה הבאה: מה קורה לקריאה כשהשרת שלה נתקע?</p>`
        )
      },
      {
        h: t("Deadlines, retries and an outage that looks like 200 OK", "Deadlines, retries, והשבתה שנראית כמו 200 OK"),
        body: t(
`<p>By default it waits forever. gRPC has <em>no default deadline</em>, so a call to a hung server holds a goroutine or thread and a stream until somebody gives up. Set a deadline on every call. It travels as the <code>grpc-timeout</code> header (e.g. <code>grpc-timeout: 250m</code> = 250 ms).</p>
<p>A deadline also <strong>propagates</strong>. In Go (via <code>context</code>) and Java (via <code>Context</code>), passing the incoming context to outgoing calls passes on the remaining budget. If the edge gave 300 ms and 120 ms are used, the downstream call gets ~180 ms. There's no point working on an answer that nobody will wait for.</p>
<p>Retries don't need code. You declare them in the <em>service config</em>, together with the timeout:</p>
<pre>{
  "methodConfig": [{
    "name": [{ "service": "shop.v1.OrderService", "method": "GetOrder" }],
    "timeout": "0.3s",
    "retryPolicy": {
      "maxAttempts": 3,
      "initialBackoff": "0.05s",
      "maxBackoff": "0.5s",
      "backoffMultiplier": 2,
      "retryableStatusCodes": ["UNAVAILABLE"]
    }
  }],
  "retryThrottling": { "maxTokens": 10, "tokenRatio": 0.1 }
}
// hedging alternative (idempotent reads only): send a 2nd copy if no answer in 30 ms
// "hedgingPolicy": { "maxAttempts": 2, "hedgingDelay": "0.03s", "nonFatalStatusCodes": ["UNAVAILABLE"] }</pre>
<p>This retries only on <code>UNAVAILABLE</code>, up to three attempts in total, with a growing pause between them. (<code>maxAttempts</code> is capped at 5.) The part that protects you is <code>retryThrottling</code>, a token bucket that stops retrying when too many calls fail, so that you don't cause a retry storm. The comment shows <strong>hedging</strong>: instead of waiting for a failure, it sends a second copy when the first is slow. Use it for idempotent reads only.</p>
<p>Why only <code>UNAVAILABLE</code>? Because the status code tells you whether trying again can help:</p>
<table>
<tr><th>Code</th><th>Meaning / retry?</th></tr>
<tr><td>0 OK</td><td>Success</td></tr>
<tr><td>1 CANCELLED</td><td>Caller gave up (often a propagated cancel). No.</td></tr>
<tr><td>3 INVALID_ARGUMENT</td><td>Bad request. Never retry.</td></tr>
<tr><td>4 DEADLINE_EXCEEDED</td><td>Out of time. Retry only if idempotent and budget remains.</td></tr>
<tr><td>5 NOT_FOUND / 7 PERMISSION_DENIED / 16 UNAUTHENTICATED</td><td>Client-side problems. No.</td></tr>
<tr><td>8 RESOURCE_EXHAUSTED</td><td>Quota / rate limit / message too large. Back off.</td></tr>
<tr><td>12 UNIMPLEMENTED</td><td>Method doesn't exist (version skew!). No.</td></tr>
<tr><td>13 INTERNAL / 2 UNKNOWN</td><td>Server bug. Usually no.</td></tr>
<tr><td>14 UNAVAILABLE</td><td>Transient - connection refused, GOAWAY, overloaded. <strong>The</strong> retryable code.</td></tr>
</table>
<blockquote>⚠️ Production tip: failed gRPC calls usually return <strong>HTTP 200</strong>, with <code>grpc-status</code> ≠ 0 in the trailers. An ALB or ingress dashboard that counts HTTP 5xx will show 0% errors during a full outage. Alert on <code>grpc_server_handled_total{grpc_code!="OK"}</code> (or the OTel <code>rpc.grpc.status_code</code>) instead.</blockquote>
<p>If HTTP tools can't see the errors, what can?</p>`,
`<p>כברירת מחדל היא מחכה לנצח. ל-gRPC <em>אין deadline ברירת מחדל</em>, ולכן קריאה לשרת תקוע תופסת goroutine או thread ו-stream עד שמישהו מוותר. הגדר deadline על כל קריאה. הוא עובר ב-header בשם <code>grpc-timeout</code> (למשל <code>grpc-timeout: 250m</code> = 250ms).</p>
<p>ה-deadline גם <strong>עובר הלאה</strong>. ב-Go (דרך <code>context</code>) וב-Java (דרך <code>Context</code>), כשמעבירים את ה-context הנכנס לקריאות יוצאות, עובר איתו התקציב שנשאר. אם ה-edge נתן 300ms ו-120ms כבר נוצלו, הקריאה ל-downstream מקבלת בערך 180ms. אין טעם לעבוד על תשובה שאף אחד לא יחכה לה.</p>
<p>בשביל retries לא צריך קוד. מצהירים עליהם ב-<em>service config</em>, יחד עם ה-timeout:</p>
<pre>{
  "methodConfig": [{
    "name": [{ "service": "shop.v1.OrderService", "method": "GetOrder" }],
    "timeout": "0.3s",
    "retryPolicy": {
      "maxAttempts": 3,
      "initialBackoff": "0.05s",
      "maxBackoff": "0.5s",
      "backoffMultiplier": 2,
      "retryableStatusCodes": ["UNAVAILABLE"]
    }
  }],
  "retryThrottling": { "maxTokens": 10, "tokenRatio": 0.1 }
}
// hedging alternative (idempotent reads only): send a 2nd copy if no answer in 30 ms
// "hedgingPolicy": { "maxAttempts": 2, "hedgingDelay": "0.03s", "nonFatalStatusCodes": ["UNAVAILABLE"] }</pre>
<p>ההגדרה הזאת עושה retry רק על <code>UNAVAILABLE</code>, עד שלושה ניסיונות בסך הכול, עם הפסקה שהולכת וגדלה ביניהם. (<code>maxAttempts</code> מוגבל ל-5.) החלק ששומר עליך הוא <code>retryThrottling</code>, token bucket שמפסיק לעשות retry כשיותר מדי קריאות נכשלות, כדי שלא תגרום ל-retry storm. בהערה מופיע <strong>hedging</strong>: במקום לחכות לכישלון, הוא שולח עותק שני כשהראשון איטי. השתמש בו רק לקריאות idempotent.</p>
<p>למה רק <code>UNAVAILABLE</code>? כי קוד הסטטוס אומר לך אם ניסיון נוסף יכול לעזור:</p>
<table>
<tr><th>קוד</th><th>משמעות, retry?</th></tr>
<tr><td>0 OK</td><td>הצלחה</td></tr>
<tr><td>1 CANCELLED</td><td>הקורא ויתר (לרוב cancel שהועבר הלאה). לא.</td></tr>
<tr><td>3 INVALID_ARGUMENT</td><td>בקשה לא תקינה. אף פעם לא.</td></tr>
<tr><td>4 DEADLINE_EXCEEDED</td><td>נגמר הזמן. רק אם הפעולה idempotent ונשאר תקציב.</td></tr>
<tr><td>5 NOT_FOUND / 7 PERMISSION_DENIED / 16 UNAUTHENTICATED</td><td>בעיות בצד הלקוח. לא.</td></tr>
<tr><td>8 RESOURCE_EXHAUSTED</td><td>quota, rate limit או הודעה גדולה מדי. לעשות back off.</td></tr>
<tr><td>12 UNIMPLEMENTED</td><td>ה-method לא קיים (פער גרסאות!). לא.</td></tr>
<tr><td>13 INTERNAL / 2 UNKNOWN</td><td>באג בשרת. בדרך כלל לא.</td></tr>
<tr><td>14 UNAVAILABLE</td><td>זמני - connection refused, GOAWAY, עומס. <strong>ה</strong>קוד שעושים עליו retry.</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: קריאות gRPC שנכשלו מחזירות בדרך כלל <strong>HTTP 200</strong>, עם <code>grpc-status</code> ≠ 0 ב-trailers. דשבורד של ALB או ingress שסופר HTTP 5xx יראה 0% שגיאות בזמן השבתה מלאה. במקום זה, הגדר התראה על <code>grpc_server_handled_total{grpc_code!="OK"}</code> (או על <code>rpc.grpc.status_code</code> של OTel).</blockquote>
<p>אם כלי HTTP לא רואים את השגיאות, מי כן?</p>`
        )
      },
      {
        h: t("Asking the server directly: health checks and grpcurl", "לשאול את השרת ישירות: health checks ו-grpcurl"),
        body: t(
`<p>gRPC defines a standard <strong>health checking protocol</strong>, so nobody needs an extra HTTP endpoint. The service <code>grpc.health.v1.Health</code> has <code>Check</code> (unary) and <code>Watch</code> (streaming), which return <code>SERVING</code> or <code>NOT_SERVING</code>, per service name or overall (<code>""</code>). Switch to <code>NOT_SERVING</code> on SIGTERM, so that balancers drain you before the shutdown.</p>
<p>Kubernetes can call it directly, with native gRPC probes (GA in 1.27):</p>
<pre>readinessProbe:
  grpc:
    port: 9090
    service: shop.v1.OrderService   # optional; "" = overall health
  periodSeconds: 5
livenessProbe:
  grpc: { port: 9090 }
  initialDelaySeconds: 10</pre>
<p>Readiness asks about one service, and liveness about the process as a whole. For your own questions there is <strong>grpcurl</strong>, the curl of gRPC. It needs either <em>server reflection</em> or the <code>.proto</code> files:</p>
<pre>$ grpcurl -plaintext localhost:9090 list
grpc.health.v1.Health
grpc.reflection.v1alpha.ServerReflection
shop.v1.OrderService
$ grpcurl -plaintext localhost:9090 describe shop.v1.OrderService
$ grpcurl -d '{"id":"ord_42"}' -H "authorization: Bearer $TOKEN" \\
    -max-time 0.5 orders.example.com:443 shop.v1.OrderService/GetOrder
ERROR:
  Code: Unavailable
  Message: connection error: desc = "transport: authentication handshake failed"
$ grpcurl -plaintext -d '{"service":""}' localhost:9090 grpc.health.v1.Health/Check
{ "status": "SERVING" }</pre>
<p>Read it as an investigation. <code>list</code> shows that the server is up and what it offers. The call through the public name fails with <code>Unavailable</code>, but the message says that the TLS handshake failed, so the request never reached the service. The last command asks the server itself, which says <code>SERVING</code>. The fault is between the client and the server, not in the code.</p>
<p>When even that isn't enough, turn on transport logs: <code>GRPC_GO_LOG_SEVERITY_LEVEL=info GRPC_GO_LOG_VERBOSITY_LEVEL=99</code> (Go), or <code>GRPC_TRACE=all GRPC_VERBOSITY=DEBUG</code> (C-core: Python, Ruby, PHP).</p>
<blockquote>💡 Real world: disable reflection on public-facing endpoints, or require auth for it, because it lists your entire API. Keep it on internal ones, where it turns grpcurl into a 10-second debugging tool during incidents.</blockquote>
<p>Two clients are left that behave differently from the rest: the browser, and the client that has been silent for a while.</p>`,
`<p>ב-gRPC מוגדר <strong>health checking protocol</strong> סטנדרטי, ולכן לא צריך endpoint נוסף ב-HTTP. לשירות <code>grpc.health.v1.Health</code> יש <code>Check</code> (unary) ו-<code>Watch</code> (streaming), שמחזירים <code>SERVING</code> או <code>NOT_SERVING</code>, לפי שם שירות או באופן כללי (<code>""</code>). עבור ל-<code>NOT_SERVING</code> כשמגיע SIGTERM, כדי שה-balancers ינקזו אותך לפני הכיבוי.</p>
<p>ל-Kubernetes יש probes מובנים ל-gRPC (GA ב-1.27), והוא יכול לקרוא לו ישירות:</p>
<pre>readinessProbe:
  grpc:
    port: 9090
    service: shop.v1.OrderService   # optional; "" = overall health
  periodSeconds: 5
livenessProbe:
  grpc: { port: 9090 }
  initialDelaySeconds: 10</pre>
<p>ה-readiness שואל על שירות אחד, וה-liveness על ה-process כולו. לשאלות שלך יש את <strong>grpcurl</strong>, ה-curl של gRPC. הוא צריך <em>server reflection</em> מופעל או את קבצי ה-<code>.proto</code>:</p>
<pre>$ grpcurl -plaintext localhost:9090 list
grpc.health.v1.Health
grpc.reflection.v1alpha.ServerReflection
shop.v1.OrderService
$ grpcurl -plaintext localhost:9090 describe shop.v1.OrderService
$ grpcurl -d '{"id":"ord_42"}' -H "authorization: Bearer $TOKEN" \\
    -max-time 0.5 orders.example.com:443 shop.v1.OrderService/GetOrder
ERROR:
  Code: Unavailable
  Message: connection error: desc = "transport: authentication handshake failed"
$ grpcurl -plaintext -d '{"service":""}' localhost:9090 grpc.health.v1.Health/Check
{ "status": "SERVING" }</pre>
<p>קרא את זה כמו חקירה. <code>list</code> מראה שהשרת למעלה ומה הוא מציע. הקריאה דרך השם הציבורי נכשלת עם <code>Unavailable</code>, אבל בהודעה כתוב שה-handshake של TLS נכשל, כלומר הבקשה לא הגיעה בכלל לשירות. הפקודה האחרונה שואלת את השרת עצמו, והוא עונה <code>SERVING</code>. התקלה היא בין ה-client לשרת, ולא בקוד.</p>
<p>כשגם זה לא מספיק, הדלק לוגים ברמת ה-transport: <code>GRPC_GO_LOG_SEVERITY_LEVEL=info GRPC_GO_LOG_VERBOSITY_LEVEL=99</code> (Go), או <code>GRPC_TRACE=all GRPC_VERBOSITY=DEBUG</code> (C-core: Python, Ruby, PHP).</p>
<blockquote>💡 מהשטח: כבה reflection ב-endpoints שפונים לאינטרנט, או דרוש עליו auth, כי הוא מציג את כל ה-API שלך. השאר אותו דולק ב-endpoints פנימיים, שם הוא הופך את grpcurl לכלי דיבוג של 10 שניות בזמן תקלות.</blockquote>
<p>נשארו שני לקוחות שמתנהגים אחרת מהשאר: הדפדפן, והלקוח ששתק זמן מה.</p>`
        )
      },
      {
        h: t("Browsers, and connections that went quiet", "דפדפנים, וחיבורים שהשתתקו"),
        body: t(
`<p>Browsers can't speak native gRPC, because <code>fetch</code> gives no access to HTTP/2 framing or trailers. You need one of these in between:</p>
<ul>
<li><strong>gRPC-Web</strong> is a variant that encodes the trailers in the body. It needs a translating proxy (Envoy's <code>envoy.filters.http.grpc_web</code>, or one that is built into some servers), and it supports only unary and server-streaming.</li>
<li><strong>Connect</strong> (Buf) is a protocol that works over HTTP/1.1 or HTTP/2, with a plain <code>POST</code> + JSON or protobuf, so you can call it with curl. Connect servers also speak gRPC and gRPC-Web on the same port.</li>
<li><strong>JSON transcoding</strong> (<code>google.api.http</code> annotations via Envoy or grpc-gateway) exposes REST from the same proto.</li>
</ul>
<p>The quiet client is a subtler problem. NATs, firewalls and LBs silently kill idle connections (AWS NLB drops idle TCP flows after 350 s, and many corporate firewalls sooner). <strong>Keepalive</strong> prevents that: the client sends an HTTP/2 PING every <code>keepalive_time</code>.</p>
<p>But the server has an opinion too. It enforces a minimum interval between pings (Go's default <code>MinTime</code> is <strong>5 minutes</strong>), and allows no pings without active streams unless you permit them. A client that pings more often gets <code>GOAWAY ENHANCE_YOUR_CALM</code> with the debug data <code>too_many_pings</code>, and the connection is closed. This repeats every N minutes, for every client. So the two sides must be configured together:</p>
<pre>// client: ping every 60s, even when idle
grpc.WithKeepaliveParams(keepalive.ClientParameters{
    Time: 60 * time.Second, Timeout: 10 * time.Second, PermitWithoutStream: true })

// server: must explicitly allow that, or clients get GOAWAY too_many_pings
grpc.KeepaliveEnforcementPolicy(keepalive.EnforcementPolicy{
    MinTime: 30 * time.Second, PermitWithoutStream: true })</pre>
<p>The client pings every 60 seconds, and the server accepts anything slower than one ping in 30. The gap between the two numbers is deliberate.</p>
<blockquote>⚠️ Production tip: configure keepalive on <strong>both</strong> ends as a pair, and keep <code>keepalive_time</code> below the smallest idle timeout on the path (NLB 350 s, ALB default 60 s idle, NAT gateways 350 s). When it's wrong, you see periodic bursts of <code>UNAVAILABLE</code> on the first call after a quiet period.</blockquote>
<p>Back to our twenty idle Pods. The HPA was right and the Service was right. They just counted connections, while gRPC counts streams. Before the next gRPC service goes live, check four things: balancing per request, a deadline on every call, alerts on <code>grpc_code</code>, and keepalive on both sides.</p>
<p>If you'd rather get the balancing and retries without touching the code, read about the <a href="#/lesson/staff-service-mesh">service mesh</a>. For what HTTP/2 itself does underneath, see <a href="#/lesson/pr-http-versions">HTTP versions</a>.</p>`,
`<p>דפדפנים לא יכולים לדבר gRPC רגיל, כי <code>fetch</code> לא נותן גישה ל-framing של HTTP/2 או ל-trailers. צריך אחד מאלה באמצע:</p>
<ul>
<li><strong>gRPC-Web</strong> הוא וריאנט שמקודד את ה-trailers בתוך ה-body. הוא צריך proxy מתרגם (ה-<code>envoy.filters.http.grpc_web</code> של Envoy, או אחד שמובנה בחלק מהשרתים), ותומך רק ב-unary וב-server-streaming.</li>
<li><strong>Connect</strong> (של Buf) הוא פרוטוקול שעובד מעל HTTP/1.1 או HTTP/2, עם <code>POST</code> רגיל ו-JSON או protobuf, ולכן אפשר לקרוא לו עם curl. שרתי Connect מדברים גם gRPC ו-gRPC-Web על אותו port.</li>
<li><strong>JSON transcoding</strong> (אנוטציות <code>google.api.http</code> דרך Envoy או grpc-gateway) חושף REST מאותו proto.</li>
</ul>
<p>הלקוח השקט הוא בעיה עדינה יותר. NATs, firewalls ו-LBs הורגים בשקט חיבורים בטלים (AWS NLB זורק זרימות TCP בטלות אחרי 350 שניות, והרבה firewalls ארגוניים מוקדם יותר). <strong>Keepalive</strong> מונע את זה: ה-client שולח PING של HTTP/2 כל <code>keepalive_time</code>.</p>
<p>אבל גם לשרת יש דעה. הוא אוכף מרווח מינימלי בין pings (ב-Go ברירת המחדל של <code>MinTime</code> היא <strong>5 דקות</strong>), ולא מרשה pings בלי streams פעילים אלא אם מתירים לו. client ששולח pings לעתים קרובות יותר מקבל <code>GOAWAY ENHANCE_YOUR_CALM</code> עם debug data של <code>too_many_pings</code>, והחיבור נסגר. זה חוזר כל N דקות, אצל כל לקוח. לכן צריך להגדיר את שני הצדדים יחד:</p>
<pre>// client: ping every 60s, even when idle
grpc.WithKeepaliveParams(keepalive.ClientParameters{
    Time: 60 * time.Second, Timeout: 10 * time.Second, PermitWithoutStream: true })

// server: must explicitly allow that, or clients get GOAWAY too_many_pings
grpc.KeepaliveEnforcementPolicy(keepalive.EnforcementPolicy{
    MinTime: 30 * time.Second, PermitWithoutStream: true })</pre>
<p>ה-client שולח ping כל 60 שניות, והשרת מקבל כל קצב שאיטי מ-ping אחד ב-30 שניות. הפער בין שני המספרים מכוון.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר keepalive בשני הצדדים <strong>כזוג</strong>, והשאר את <code>keepalive_time</code> מתחת ל-idle timeout הקטן ביותר במסלול (NLB 350 שניות, ALB 60 שניות idle כברירת מחדל, NAT gateways 350 שניות). כשזה לא נכון, רואים פרצים מחזוריים של <code>UNAVAILABLE</code> על הקריאה הראשונה אחרי תקופה שקטה.</blockquote>
<p>נחזור לעשרים ה-Pods הבטלים שלנו. ה-HPA צדק וגם ה-Service צדק. הם פשוט ספרו חיבורים, ו-gRPC סופר streams. לפני ששירות ה-gRPC הבא עולה לאוויר, בדוק ארבעה דברים: איזון לפי בקשה, deadline על כל קריאה, התראות על <code>grpc_code</code>, ו-keepalive בשני הצדדים.</p>
<p>אם אתה מעדיף לקבל את האיזון ואת ה-retries בלי לגעת בקוד, קרא על <a href="#/lesson/staff-service-mesh">service mesh</a>. על מה ש-HTTP/2 עצמו עושה מתחת, קרא את השיעור על <a href="#/lesson/pr-http-versions">גרסאות HTTP</a>.</p>`
        )
      }
    ],
    diagram: "client Pod --1 HTTP/2 conn--> L4 (ClusterIP/NLB) --> server Pod A   (all RPCs!)\n                                                   server Pod B   (idle)\n                                                   server Pod C   (idle, new)\nfix: client --streams--> Envoy/ALB (L7, per stream) --> A, B, C\n  or client round_robin over headless DNS --> A, B, C\n  or server MaxConnectionAge=5m -> GOAWAY -> reconnect -> rebalance",
    handsOn: [
      { cmd: "grpcurl -plaintext localhost:9090 list && grpcurl -plaintext localhost:9090 describe grpc.health.v1.Health", what: t("Discover services via reflection and inspect the standard health service.", "גלה שירותים דרך reflection ובדוק את שירות ה-health הסטנדרטי.") },
      { cmd: "grpcurl -plaintext -d '{\"service\":\"\"}' localhost:9090 grpc.health.v1.Health/Check", what: t("Call the health check exactly like a load balancer or Kubernetes probe would.", "קרא ל-health check בדיוק כמו ש-load balancer או probe של Kubernetes היו עושים.") },
      { cmd: "kubectl top pods -l app=orders && kubectl exec deploy/orders-client -- ss -tn state established '( dport = :9090 )'", what: t("Spot the L4 imbalance: a few hot server Pods, and each client holding a single established connection.", "זהה את חוסר האיזון של L4: כמה Pods של השרת חמים, וכל לקוח מחזיק חיבור established יחיד.") },
      { cmd: "buf breaking --against '.git#branch=main'", what: t("Fail CI on wire-breaking proto changes (renumbered/removed fields, changed types).", "הכשל את ה-CI על שינויי proto ששוברים את ה-wire (שדות שמספרם שונה או שהוסרו, טיפוסים שהשתנו).") }
    ],
    mnemonic: t(
      "\"One pipe, many streams\": balance the streams, not the pipe; give every call a deadline; retry only UNAVAILABLE; numbers are forever.",
      "\"צינור אחד, הרבה streams\": תאזן את ה-streams, לא את הצינור; תן לכל קריאה deadline; retry רק על UNAVAILABLE; מספרי שדות הם לנצח."
    ),
    pitfalls: [
      t("Putting gRPC behind a Kubernetes ClusterIP Service or NLB and expecting even load - connections are pinned; new Pods after scale-out get nothing.", "לשים gRPC מאחורי Service מסוג ClusterIP ב-Kubernetes או NLB ולצפות לעומס אחיד - החיבורים מוצמדים; Pods חדשים אחרי scale-out לא מקבלים כלום."),
      t("No deadline on calls: one slow dependency accumulates thousands of open streams and goroutines until the caller OOMs.", "בלי deadline על הקריאות: dependency איטי אחד צובר אלפי streams ו-goroutines פתוחים עד שהקורא נופל ב-OOM."),
      t("Reusing a deleted field number in protobuf - old clients silently misread new data. Always 'reserved' removed numbers and names.", "שימוש חוזר במספר של שדה שנמחק ב-protobuf - לקוחות ישנים קוראים לא נכון מידע חדש בלי שום שגיאה. תמיד תסמן מספרים ושמות שהוסרו כ-'reserved'."),
      t("Monitoring gRPC by HTTP status codes - errors arrive as HTTP 200 with grpc-status in the trailers.", "לנטר gRPC לפי קודי סטטוס של HTTP - שגיאות מגיעות כ-HTTP 200 עם grpc-status ב-trailers.")
    ],
    interview: [
      { q: t("After scaling a gRPC service from 5 to 20 Pods, latency didn't improve and the new Pods show no traffic. Explain and fix.", "אחרי שהגדלת שירות gRPC מ-5 ל-20 Pods, ה-latency לא השתפר וה-Pods החדשים לא מקבלים תעבורה. תסביר ותתקן."),
        a: t("Clients hold long-lived HTTP/2 connections opened before the scale-out, and the ClusterIP/L4 LB only balances new connections. Fix with per-request balancing: a mesh/Envoy or ALB with gRPC target groups, client-side round_robin over a headless Service (or xDS); as a quick mitigation set server MaxConnectionAge (~5 min + grace) so clients reconnect and spread.", "הלקוחות מחזיקים חיבורי HTTP/2 ארוכי-חיים שנפתחו לפני ה-scale-out, וה-ClusterIP או ה-L4 LB מאזנים רק חיבורים חדשים. מתקנים עם איזון לפי בקשה: mesh או Envoy, או ALB עם target groups של gRPC, או round_robin בצד הלקוח מעל headless Service (או xDS); כ-mitigation מהיר מגדירים בשרת MaxConnectionAge (בערך 5 דקות ועוד grace) כדי שהלקוחות יתחברו מחדש ויתפזרו.") },
      { q: t("Which gRPC failures are safe to retry automatically?", "אילו כשלים ב-gRPC בטוח לעשות עליהם retry אוטומטי?"),
        a: t("UNAVAILABLE (transient transport/overload) for any method that's idempotent or didn't reach the server; DEADLINE_EXCEEDED only for idempotent calls with budget left. Never INVALID_ARGUMENT, PERMISSION_DENIED, UNIMPLEMENTED. Use retryThrottling and backoff so retries don't amplify an outage.", "UNAVAILABLE (תקלת transport זמנית או עומס) לכל method שהוא idempotent או שלא הגיע לשרת; DEADLINE_EXCEEDED רק לקריאות idempotent שנשאר להן תקציב. אף פעם לא INVALID_ARGUMENT, PERMISSION_DENIED, UNIMPLEMENTED. משתמשים ב-retryThrottling וב-backoff כדי שה-retries לא יגבירו את התקלה.") }
    ],
    quiz: [
      { q: t("Why does a Kubernetes ClusterIP Service balance gRPC traffic poorly?", "למה Service מסוג ClusterIP ב-Kubernetes מאזן תעבורת gRPC בצורה גרועה?"),
        options: [t("kube-proxy doesn't support HTTP/2", "kube-proxy לא תומך ב-HTTP/2"), t("It balances TCP connections, and gRPC multiplexes all RPCs over one long-lived connection", "הוא מאזן חיבורי TCP, ו-gRPC מעביר את כל ה-RPCs על חיבור אחד ארוך-חיים"), t("gRPC uses UDP", "gRPC משתמש ב-UDP"), t("ClusterIP only routes to one Pod", "ClusterIP מנתב רק ל-Pod אחד")],
        answer: 1,
        explain: t("kube-proxy picks a backend per connection. With HTTP/2 multiplexing, one connection carries every request, so the choice is made once and never revisited.", "kube-proxy בוחר backend לכל חיבור. עם ה-multiplexing של HTTP/2, חיבור אחד נושא את כל הבקשות, כך שהבחירה נעשית פעם אחת ולא נבחנת מחדש.") },
      { q: t("You removed field 'coupon = 4' from a message. What should you do?", "הסרת את השדה 'coupon = 4' מ-message. מה צריך לעשות?"),
        options: [t("Reuse 4 for the next new field to keep numbers compact", "להשתמש שוב ב-4 לשדה החדש הבא כדי לשמור על מספרים צפופים"), t("Renumber the remaining fields", "למספר מחדש את שאר השדות"), t("Add 'reserved 4;' and 'reserved \"coupon\";'", "להוסיף 'reserved 4;' ו-'reserved \"coupon\";'"), t("Nothing - protobuf ignores missing fields", "כלום - protobuf מתעלם משדות חסרים")],
        answer: 2,
        explain: t("Reserving prevents anyone from reusing the number or name; reuse would make old clients decode new data as the old field - silent corruption.", "סימון כ-reserved מונע מכל אחד להשתמש שוב במספר או בשם; שימוש חוזר יגרום ללקוחות ישנים לפענח מידע חדש כשדה הישן - השחתה שקטה.") },
      { q: t("Every few minutes clients see a burst of UNAVAILABLE and server logs show GOAWAY 'too_many_pings'. Cause?", "כל כמה דקות הלקוחות רואים פרץ של UNAVAILABLE וה-logs של השרת מראים GOAWAY 'too_many_pings'. מה הסיבה?"),
        options: [t("Client keepalive interval is shorter than the server's enforced minimum ping interval", "ה-keepalive של הלקוח קצר מהמרווח המינימלי בין pings שהשרת אוכף"), t("The proto files are out of date", "קבצי ה-proto לא מעודכנים"), t("The deadline is too long", "ה-deadline ארוך מדי"), t("Server reflection is disabled", "server reflection כבוי")],
        answer: 0,
        explain: t("Servers enforce a minimum ping interval (Go default 5 min). Clients pinging faster get ENHANCE_YOUR_CALM/too_many_pings and the connection is closed. Configure both sides as a pair.", "שרתים אוכפים מרווח מינימלי בין pings (ב-Go ברירת המחדל 5 דקות). לקוחות שעושים ping מהר יותר מקבלים ENHANCE_YOUR_CALM או too_many_pings והחיבור נסגר. תגדיר את שני הצדדים כזוג.") },
      { q: t("Your ingress dashboard shows 0% HTTP 5xx, yet users report failures in a gRPC API. Why?", "הדשבורד של ה-ingress מראה 0% שגיאות HTTP 5xx, ובכל זאת משתמשים מדווחים על כשלים ב-API של gRPC. למה?"),
        options: [t("gRPC errors are logged only on the client", "שגיאות gRPC נרשמות רק בצד הלקוח"), t("gRPC failures usually return HTTP 200 with a non-zero grpc-status trailer", "כשלים ב-gRPC מחזירים בדרך כלל HTTP 200 עם trailer של grpc-status שאינו 0"), t("Ingresses can't proxy gRPC", "ingresses לא יכולים לעשות proxy ל-gRPC"), t("5xx is reserved for HTTP/1.1", "5xx שמור ל-HTTP/1.1")],
        answer: 1,
        explain: t("The HTTP layer succeeded; the RPC failed. Alert on grpc_code / rpc.grpc.status_code metrics, not HTTP status.", "שכבת ה-HTTP הצליחה; ה-RPC נכשל. תתריע על מדדי grpc_code או rpc.grpc.status_code, לא על סטטוס HTTP.") }
    ],
    playground: "lb",
    related: ["pr-http-versions", "pr-realtime-protocols", "net-load-balancing", "staff-service-mesh", "arch-resilience", "pr-encoding-serialization"]
  });

  G.push({ term: "gRPC", track: "networking", lesson: "net-grpc-production",
    def: t("RPC framework that sends protobuf messages as HTTP/2 streams over long-lived connections, with deadlines, status codes in trailers, and streaming in both directions.", "framework ל-RPC ששולח הודעות protobuf כ-streams של HTTP/2 על חיבורים ארוכי-חיים, עם deadlines, קודי סטטוס ב-trailers, ו-streaming בשני הכיוונים.") });
  G.push({ term: "Deadline propagation", track: "networking", lesson: "net-grpc-production",
    def: t("Passing the remaining time budget of an incoming request (gRPC's grpc-timeout) to every downstream call, so work stops everywhere once the original caller has given up.", "העברת תקציב הזמן שנשאר מבקשה נכנסת (ה-grpc-timeout של gRPC) לכל קריאה ל-downstream, כך שהעבודה נעצרת בכל מקום ברגע שהקורא המקורי ויתר.") });
  G.push({ term: "Protocol Buffers (protobuf)", track: "networking", lesson: "net-grpc-production",
    def: t("Google's binary, schema-first serialization format used by gRPC; fields are identified by number on the wire, so you may add fields but never reuse or renumber them.", "פורמט ה-serialization הבינארי של Google, שמתחיל מ-schema ומשמש את gRPC; שדות מזוהים על החוט לפי מספר, כך שמותר להוסיף שדות אבל אסור לעשות שימוש חוזר במספרים או למספר מחדש.") });
})();

(function () {
  var L = window.INFRA.lessons, G = window.INFRA.glossary;
  function t(en, he) { return { en: en, he: he }; }

  /* -------------------------------------------------- net-dns-operations */
  L.push({
    id: "net-dns-operations",
    track: "networking",
    order: 34,
    icon: "🧭",
    level: 3,
    minutes: 17,
    title: t("DNS Operations", "DNS Operations - לתפעל DNS בפרודקשן"),
    tldr: t(
      "Operating DNS is mostly about time: lower TTLs a full old-TTL before a migration, remember that NXDOMAIN is cached too (SOA minimum), and that NS changes ride on the parent's 48-hour TTL. Use ALIAS at the apex, CAA to pin your CAs, private zones carefully, DNSSEC only with automated signing - and lock the domain at the registrar.",
      "לתפעל DNS זה בעיקר עניין של זמן: להוריד TTLs זמן TTL ישן שלם לפני מיגרציה, לזכור שגם NXDOMAIN נשמר ב-cache (ה-SOA minimum), ושינויי NS תלויים ב-TTL של 48 שעות אצל ה-parent. משתמשים ב-ALIAS ב-apex, ב-CAA כדי לנעול את ה-CAs שלך, ב-private zones בזהירות, ב-DNSSEC רק עם חתימה אוטומטית - ונועלים את הדומיין אצל ה-registrar."
    ),
    intro: t(
`<p>Tonight you're moving <code>api.example.com</code> to a new load balancer. The plan has one line: "change the DNS record". You change it, <code>dig</code> on your laptop shows the new address, and you go to sleep. In the morning a fifth of the traffic still goes to the old load balancer, which somebody has already deleted.</p>
<p>Changing a record is easy. The hard part is all the copies of the old answer that you don't control. In this lesson we'll plan that move properly, and then go through the other things that surprise people who run DNS: names that "don't exist" after you created them, private zones that hide public ones, DNSSEC, and domains lost at the registrar.</p>`,
`<p>הלילה אתה מעביר את <code>api.example.com</code> ל-load balancer חדש. בתוכנית יש שורה אחת: "לשנות את רשומת ה-DNS". אתה משנה, <code>dig</code> בלפטופ שלך מראה את הכתובת החדשה, ואתה הולך לישון. בבוקר חמישית מהתעבורה עדיין הולכת ל-load balancer הישן, שמישהו כבר הספיק למחוק.</p>
<p>לשנות רשומה זה קל. החלק הקשה הוא כל העותקים של התשובה הישנה, שהם לא בשליטתך. בשיעור הזה נתכנן את המעבר הזה כמו שצריך, ואז נעבור על שאר הדברים שמפתיעים את מי שמתפעל DNS: שמות ש"לא קיימים" אחרי שיצרת אותם, private zones שמסתירים zones ציבוריים, DNSSEC, ודומיינים שהולכים לאיבוד אצל ה-registrar.</p>`
    ),
    analogy: t(
      "DNS is a city's street signs printed on millions of tourist maps. Changing a sign is instant, but the maps already in pockets (resolver caches) keep showing the old street until they expire. So before you move a shop you hand out maps that expire in a minute instead of a day - and you do it a day before the move, because the old day-long maps must run out first. DNSSEC is a hologram on every sign; brilliant against forgeries, but if the hologram printer breaks, careful tourists refuse to read any sign at all.",
      "DNS זה שלטי הרחוב של עיר שמודפסים על מיליוני מפות של תיירים. להחליף שלט זה מיידי, אבל המפות שכבר בכיסים (ה-caches של ה-resolvers) ממשיכות להראות את הרחוב הישן עד שהן פגות. אז לפני שמעבירים חנות מחלקים מפות שפגות תוך דקה במקום יום - ועושים את זה יום לפני המעבר, כי המפות הישנות של יום צריכות להיגמר קודם. DNSSEC זה הולוגרמה על כל שלט; מעולה נגד זיופים, אבל אם מדפסת ההולוגרמות מתקלקלת, תיירים זהירים מסרבים לקרוא שום שלט."
    ),
    sections: [
      {
        h: t("Moving a record without losing traffic", "להעביר רשומה בלי לאבד תעבורה"),
        body: t(
`<p>A resolver that cached a record with TTL 86400 keeps it for up to 24 h, no matter what you change. So the work starts two days before the move:</p>
<ol>
<li><strong>T-48h</strong>: lower the TTL from 86400 to 60. You must wait at least one <em>old</em> TTL (24 h) until every cache picks up the short one. Lowering it 10 minutes before the cutover does nothing.</li>
<li><strong>T-0</strong>: change the record. Within ~60 s most of the traffic moves. Keep the old target running.</li>
<li><strong>T+1h to T+days</strong>: watch the traffic of the old target decay. A long tail always remains: JVMs with <code>networkaddress.cache.ttl=-1</code>, apps that resolve once at startup, connection pools that never reconnect, and resolvers that clamp TTLs upward.</li>
<li><strong>Afterwards</strong>: raise the TTL back to 300-3600 s. Short TTLs mean more queries (Route 53 bills ~$0.40 per million standard queries, while alias queries to AWS resources are free) and more exposure if your DNS provider has a bad hour.</li>
</ol>
<p>The third step is the one we skipped. That fifth of the traffic was the long tail, and it needed the old load balancer alive.</p>
<p>Some TTLs aren't yours to lower at all. The <strong>NS delegation</strong> lives in the parent zone, and <code>.com</code> serves NS and glue with a TTL of <strong>172800 s (48 h)</strong>. Changing DNS providers therefore takes up to 2 days to converge fully, and the old provider must serve identical records during that window. You can see both kinds of TTL with <code>dig</code>:</p>
<pre>$ dig +noall +answer api.example.com
api.example.com.   86400  IN  CNAME  old-lb-123.eu-west-1.elb.amazonaws.com.
#                  ^ remaining TTL in this resolver's cache (counts down)
$ dig +noall +authority example.com NS @a.gtld-servers.net
example.com.       172800 IN  NS  ns-1234.awsdns-26.org.</pre>
<p>The number in the first answer is what remains in this resolver's cache, and it counts down when you ask again. The second answer comes straight from the <code>.com</code> servers, so it shows the full 48 hours.</p>
<p>We've moved one record. Which other types will you need?</p>`,
`<p>resolver ששמר ב-cache רשומה עם TTL של 86400 מחזיק אותה עד 24 שעות, לא משנה מה תשנה. לכן העבודה מתחילה יומיים לפני המעבר:</p>
<ol>
<li><strong>T-48h</strong>: מורידים את ה-TTL מ-86400 ל-60. חייבים לחכות לפחות TTL <em>ישן</em> אחד (24 שעות) עד שכל cache יקלוט את הקצר. להוריד אותו 10 דקות לפני ה-cutover לא עושה כלום.</li>
<li><strong>T-0</strong>: משנים את הרשומה. תוך בערך 60 שניות רוב התעבורה עוברת. משאירים את היעד הישן רץ.</li>
<li><strong>T+1h, ובימים שאחרי</strong>: עוקבים אחרי התעבורה ליעד הישן בזמן שהיא דועכת. תמיד נשאר זנב ארוך: JVMs עם <code>networkaddress.cache.ttl=-1</code>, אפליקציות שעושות resolve פעם אחת בעלייה, connection pools שאף פעם לא מתחברים מחדש, ו-resolvers שמעגלים TTLs כלפי מעלה.</li>
<li><strong>אחר כך</strong>: מעלים את ה-TTL בחזרה ל-300-3600 שניות. TTLs קצרים אומרים יותר שאילתות (Route 53 גובה בערך $0.40 למיליון שאילתות רגילות, ושאילתות alias למשאבי AWS בחינם) ויותר חשיפה אם לספק ה-DNS שלך יש שעה רעה.</li>
</ol>
<p>הצעד השלישי הוא זה שדילגנו עליו. אותה חמישית מהתעבורה הייתה הזנב הארוך, והיא הייתה צריכה את ה-load balancer הישן בחיים.</p>
<p>יש TTLs שבכלל לא אתה קובע. ה-<strong>NS delegation</strong> נמצא ב-zone של ה-parent, ו-<code>.com</code> מגיש NS ו-glue עם TTL של <strong>172800 שניות (48 שעות)</strong>. לכן החלפת ספק DNS לוקחת עד יומיים להתכנס לגמרי, והספק הישן חייב להגיש רשומות זהות לאורך כל החלון הזה. אפשר לראות את שני הסוגים של TTL עם <code>dig</code>:</p>
<pre>$ dig +noall +answer api.example.com
api.example.com.   86400  IN  CNAME  old-lb-123.eu-west-1.elb.amazonaws.com.
#                  ^ remaining TTL in this resolver's cache (counts down)
$ dig +noall +authority example.com NS @a.gtld-servers.net
example.com.       172800 IN  NS  ns-1234.awsdns-26.org.</pre>
<p>המספר בתשובה הראשונה הוא מה שנשאר ב-cache של ה-resolver הזה, והוא יורד כששואלים שוב. התשובה השנייה מגיעה ישר מהשרתים של <code>.com</code>, ולכן היא מראה את כל 48 השעות.</p>
<p>העברנו רשומה אחת. אילו עוד סוגים תצטרך?</p>`
        )
      },
      {
        h: t("The records you'll actually use: ALIAS, CAA, SRV, TXT", "הרשומות שבאמת תשתמש בהן: ALIAS, CAA, SRV, TXT"),
        body: t(
`<p>Here is a small zone with one example of each. Read the comments first, because each record is there to solve a specific problem:</p>
<pre>; Apex pointing at a load balancer: CNAME is illegal at the apex, so use a provider ALIAS
example.com.         ALIAS  d111abcdef8.cloudfront.net.   ; Route 53 Alias / Cloudflare CNAME flattening / Azure alias record
; Only these CAs may issue certs for this domain (CAs must check since Sept 2017)
example.com.         CAA    0 issue "letsencrypt.org"
example.com.         CAA    0 issue "amazon.com"
example.com.         CAA    0 issuewild ";"                ; nobody may issue wildcards
example.com.         CAA    0 iodef "mailto:security@example.com"
; Service discovery: priority weight port target
_sip._tcp.example.com. SRV  10 60 5060 sip1.example.com.
; Ownership proofs
example.com.         TXT    "google-site-verification=3fGk..."
_acme-challenge.example.com. TXT "q8Jx...nZ"                ; ACME DNS-01 (wildcard certs)</pre>
<p>Three of them need more than a comment.</p>
<p><strong>ALIAS/ANAME</strong> isn't a real DNS type on the wire. The provider resolves the target itself and answers with A/AAAA records, and that's how it gets around the ban on a CNAME at the apex. Route 53 aliases also follow IP changes of the target automatically, and cost nothing for AWS targets.</p>
<p><strong>CAA</strong> is cheap insurance: a phished or misconfigured CA can't issue a certificate for you. The gotcha is forgetting the CA that your CDN uses (e.g. CloudFront/ACM = <code>amazon.com</code>). Nothing breaks on that day, and the certificate renewal fails weeks later.</p>
<p><strong>TXT verification records</strong> pile up, because every SaaS asks for one. Audit them, and look for CNAMEs too. A stale verification for a deprovisioned service can enable a <strong>subdomain takeover</strong> if a CNAME still points at a resource you no longer own (a deleted S3 bucket, a Heroku app, an Azure app).</p>
<p>So far everybody who asks gets the same answer. That's not always true.</p>`,
`<p>הנה zone קטן עם דוגמה אחת מכל סוג. קרא קודם את ההערות, כי כל רשומה נמצאת שם כדי לפתור בעיה מסוימת:</p>
<pre>; Apex pointing at a load balancer: CNAME is illegal at the apex, so use a provider ALIAS
example.com.         ALIAS  d111abcdef8.cloudfront.net.   ; Route 53 Alias / Cloudflare CNAME flattening / Azure alias record
; Only these CAs may issue certs for this domain (CAs must check since Sept 2017)
example.com.         CAA    0 issue "letsencrypt.org"
example.com.         CAA    0 issue "amazon.com"
example.com.         CAA    0 issuewild ";"                ; nobody may issue wildcards
example.com.         CAA    0 iodef "mailto:security@example.com"
; Service discovery: priority weight port target
_sip._tcp.example.com. SRV  10 60 5060 sip1.example.com.
; Ownership proofs
example.com.         TXT    "google-site-verification=3fGk..."
_acme-challenge.example.com. TXT "q8Jx...nZ"                ; ACME DNS-01 (wildcard certs)</pre>
<p>לשלוש מהן לא מספיקה הערה.</p>
<p><strong>ALIAS/ANAME</strong> הוא לא סוג רשומה אמיתי על החוט. הספק עושה בעצמו resolve ליעד ועונה עם רשומות A או AAAA, וככה הוא עוקף את האיסור על CNAME ב-apex. aliases של Route 53 גם עוקבים אוטומטית אחרי שינויי IP ביעד, ולא עולים כלום ליעדי AWS.</p>
<p><strong>CAA</strong> הוא ביטוח זול: CA שעבר phishing או שמוגדר לא נכון לא יכול להנפיק תעודה בשמך. המלכודת היא לשכוח את ה-CA שה-CDN שלך משתמש בו (למשל CloudFront או ACM = <code>amazon.com</code>). באותו יום שום דבר לא נשבר, וחידוש התעודה נכשל כמה שבועות אחר כך.</p>
<p><strong>רשומות TXT לאימות</strong> מצטברות, כי כל SaaS מבקש אחת. עשה להן audit, וחפש גם CNAMEs. אימות ישן לשירות שכבר הורד יכול לאפשר <strong>subdomain takeover</strong>, אם CNAME עדיין מצביע על משאב שכבר לא שלך (S3 bucket שנמחק, אפליקציית Heroku, אפליקציה ב-Azure).</p>
<p>עד עכשיו כל מי ששאל קיבל אותה תשובה. זה לא תמיד נכון.</p>`
        )
      },
      {
        h: t("One name, two answers, and names that \"don't exist\"", "שם אחד, שתי תשובות, ושמות ש\"לא קיימים\""),
        body: t(
`<p>With <strong>split-horizon</strong> DNS, the answer depends on who asks: <code>api.example.com</code> resolves to a private 10.x IP inside the VPC, and to the public LB outside. In AWS this is a Route 53 <strong>private hosted zone</strong> associated with a VPC. In Azure it's a Private DNS zone linked to VNets, which is also how Private Endpoints resolve <code>*.privatelink.blob.core.windows.net</code>. In GCP it's a private Cloud DNS zone. In hybrid networks, Route 53 Resolver inbound/outbound endpoints (or Azure DNS Private Resolver) forward queries between on-prem and the cloud.</p>
<blockquote>⚠️ Production tip: a private zone for <code>example.com</code> makes the VPC resolver <strong>authoritative for the whole domain</strong>. Any record that exists only in the public zone returns <strong>NXDOMAIN</strong> from inside the VPC, and there's no fallback. Create private zones for narrow subdomains (<code>internal.example.com</code>) and don't shadow the apex.</blockquote>
<p>NXDOMAIN has another surprise. "This name doesn't exist" is an answer as well, so it's cached too. This is <strong>negative caching</strong> (RFC 2308), and it lasts for the lower of the SOA record's TTL and its <strong>MINIMUM</strong> field. In Route 53's default SOA the minimum is <strong>86400 s</strong>:</p>
<pre>$ dig +noall +answer example.com SOA
example.com. 900 IN SOA ns-2048.awsdns-64.net. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400
#                                                                       serial refresh retry expire MINIMUM
$ dig newsvc.example.com      # queried BEFORE the record was created
;; status: NXDOMAIN ... (cached by the resolver for min(900, 86400) = 900 s here)</pre>
<p>The SOA's own TTL is 900, which is lower than the minimum of 86400, so the "doesn't exist" is kept for 15 minutes.</p>
<p>Here's how you fall into it. A deploy pipeline health-checks <code>newsvc.example.com</code> before Terraform has created the record. The resolver caches NXDOMAIN, and the service is "missing" for 15 minutes after the record exists, or for hours with a high SOA TTL. Many resolvers cap negative TTLs (BIND's <code>max-ncache-ttl</code> defaults to 3 h), but don't count on it. Create records first, query second, and keep the SOA TTL/minimum modest (300-900 s).</p>
<p>Caches repeat what they were told. How can a resolver know that the answer was genuine in the first place?</p>`,
`<p>ב-<strong>split-horizon</strong> DNS התשובה תלויה במי ששואל: <code>api.example.com</code> מתורגם ל-IP פרטי של 10.x בתוך ה-VPC, ול-LB הציבורי מבחוץ. ב-AWS זה <strong>private hosted zone</strong> של Route 53 שמשויך ל-VPC. ב-Azure זה Private DNS zone שמקושר ל-VNets, וככה מתורגמים גם Private Endpoints, עם <code>*.privatelink.blob.core.windows.net</code>. ב-GCP זה private zone של Cloud DNS. ברשתות היברידיות, inbound ו-outbound endpoints של Route 53 Resolver (או Azure DNS Private Resolver) מעבירים שאילתות בין on-prem לענן.</p>
<blockquote>⚠️ טיפ לפרודקשן: private zone ל-<code>example.com</code> הופך את ה-resolver של ה-VPC ל-<strong>authoritative על כל הדומיין</strong>. כל רשומה שקיימת רק ב-zone הציבורי מחזירה <strong>NXDOMAIN</strong> מתוך ה-VPC, ואין fallback. צור private zones ל-subdomains צרים (<code>internal.example.com</code>), ואל תסתיר את ה-apex.</blockquote>
<p>ל-NXDOMAIN יש עוד הפתעה. גם "השם הזה לא קיים" הוא תשובה, ולכן גם הוא נשמר ב-cache. לזה קוראים <strong>negative caching</strong> (RFC 2308), וזה נמשך לפי הנמוך מבין ה-TTL של רשומת ה-SOA ושדה ה-<strong>MINIMUM</strong> שלה. ב-SOA שמגיע כברירת מחדל ב-Route 53 ה-minimum הוא <strong>86400 שניות</strong>:</p>
<pre>$ dig +noall +answer example.com SOA
example.com. 900 IN SOA ns-2048.awsdns-64.net. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400
#                                                                       serial refresh retry expire MINIMUM
$ dig newsvc.example.com      # queried BEFORE the record was created
;; status: NXDOMAIN ... (cached by the resolver for min(900, 86400) = 900 s here)</pre>
<p>ה-TTL של ה-SOA עצמה הוא 900, נמוך מה-minimum של 86400, ולכן ה"לא קיים" נשמר 15 דקות.</p>
<p>ככה נופלים בזה. pipeline של deploy עושה health check ל-<code>newsvc.example.com</code> לפני ש-Terraform יצר את הרשומה. ה-resolver שומר NXDOMAIN ב-cache, והשירות "חסר" 15 דקות אחרי שהרשומה כבר קיימת, או שעות אם ה-TTL של ה-SOA גבוה. הרבה resolvers מגבילים negative TTLs (ה-<code>max-ncache-ttl</code> של BIND הוא 3 שעות כברירת מחדל), אבל אל תסמוך על זה. קודם צור רשומות, אחר כך שאל, ושמור על TTL ו-minimum צנועים ב-SOA (300-900 שניות).</p>
<p>caches חוזרים על מה שנאמר להם. איך resolver יכול לדעת שהתשובה הייתה אמיתית מלכתחילה?</p>`
        )
      },
      {
        h: t("Signed answers and automatic failover: what you really get", "תשובות חתומות ו-failover אוטומטי: מה באמת מקבלים"),
        body: t(
`<p><strong>DNSSEC</strong> answers that. Each record set is signed (<code>RRSIG</code>) with the zone's key (<code>DNSKEY</code>), and the parent publishes a hash of your key (<code>DS</code>), so there's a chain of trust up to the root. Validating resolvers (Google 8.8.8.8, Cloudflare 1.1.1.1, Quad9 and many ISPs) reject forged answers. This defeats cache poisoning (Kaminsky-style) and tampering on the way. It does <strong>not</strong> encrypt queries (that's DoT/DoH), and it doesn't protect the last hop to a non-validating stub.</p>
<p>The price is operational risk. If signatures expire, keys rotate wrongly, or the <code>DS</code> at the parent doesn't match your new provider's key, validating resolvers return <strong>SERVFAIL</strong>. Your domain disappears for a large share of users, while it still works from networks that don't validate, which is very confusing to debug. Slack's DNSSEC rollout in Sept 2021 caused up to ~24 h of failures for some users, and botched key rollovers have taken down entire TLDs (.nz in 2023).</p>
<p>So use your provider's managed signing (Route 53, Cloud DNS, Cloudflare). Remove the DS record <em>before</em> you migrate providers, and wait out its TTL. Monitor with <code>delv</code> or DNSViz. A quick check looks like this:</p>
<pre>$ dig +dnssec +multi example.com A | grep -E 'RRSIG|flags'
;; flags: qr rd ra ad;           # 'ad' = Authenticated Data: the resolver validated it
$ delv example.com A             # local validation with a verbose verdict
; fully validated</pre>
<p>The <code>ad</code> flag means that the resolver validated the answer for you, and <code>delv</code> validates it on your own machine.</p>
<p>The other promise that DNS makes is <strong>failover</strong>: Route 53 failover/latency/weighted records with health checks, Azure Traffic Manager, or Cloudflare LB. Health checkers probe every 30 s (or 10 s "fast"), mark the target unhealthy after 3 failures, and stop returning that answer. The time to fail over ≈ detection (30-90 s) + the record's TTL (keep 60 s) + client caching (browsers, JVMs, pooled connections: minutes to forever).</p>
<p>That's good for failing over a region, and too slow for failing over an instance, which is the load balancer's job.</p>
<p>All of this depends on one thing we haven't checked: that the world still asks <em>your</em> servers.</p>`,
`<p>על זה עונה <strong>DNSSEC</strong>. כל קבוצת רשומות חתומה (<code>RRSIG</code>) עם המפתח של ה-zone (<code>DNSKEY</code>), וה-parent מפרסם hash של המפתח שלך (<code>DS</code>), וכך נוצרת שרשרת אמון עד ה-root. resolvers שמאמתים (Google 8.8.8.8, Cloudflare 1.1.1.1, Quad9 והרבה ספקי אינטרנט) דוחים תשובות מזויפות. זה מנטרל cache poisoning (בסגנון Kaminsky) ושינוי בדרך. זה <strong>לא</strong> מצפין שאילתות (זה DoT או DoH), ולא מגן על ה-hop האחרון ל-stub שלא מאמת.</p>
<p>המחיר הוא סיכון תפעולי. אם החתימות פגות, מפתחות מתחלפים לא נכון, או שה-<code>DS</code> אצל ה-parent לא תואם למפתח של הספק החדש, resolvers שמאמתים מחזירים <strong>SERVFAIL</strong>. הדומיין שלך נעלם לחלק גדול מהמשתמשים, ובאותו זמן הוא עובד מרשתות שלא מאמתות, וזה מבלבל מאוד בדיבוג. ה-rollout של DNSSEC אצל Slack בספטמבר 2021 גרם לכשלים של עד בערך 24 שעות לחלק מהמשתמשים, ו-key rollovers שהשתבשו הפילו TLDs שלמים (.nz ב-2023).</p>
<p>לכן השתמש בחתימה המנוהלת של הספק (Route 53, Cloud DNS, Cloudflare). הסר את רשומת ה-DS <em>לפני</em> מעבר ספק, וחכה שה-TTL שלה יעבור. נטר עם <code>delv</code> או DNSViz. בדיקה מהירה נראית ככה:</p>
<pre>$ dig +dnssec +multi example.com A | grep -E 'RRSIG|flags'
;; flags: qr rd ra ad;           # 'ad' = Authenticated Data: the resolver validated it
$ delv example.com A             # local validation with a verbose verdict
; fully validated</pre>
<p>הדגל <code>ad</code> אומר שה-resolver אימת את התשובה בשבילך, ו-<code>delv</code> מאמת אותה על המכונה שלך.</p>
<p>ההבטחה השנייה של DNS היא <strong>failover</strong>: רשומות failover, latency או weighted של Route 53 עם health checks, Azure Traffic Manager או Cloudflare LB. ה-health checkers בודקים כל 30 שניות (או 10 שניות במצב "fast"), מסמנים את היעד כ-unhealthy אחרי 3 כשלים, ומפסיקים להחזיר את התשובה הזאת. זמן ה-failover הוא בערך הסכום של הזיהוי (30-90 שניות), ה-TTL של הרשומה (השאר 60 שניות) וה-caching בצד הלקוח (דפדפנים, JVMs, חיבורים ב-pool: מדקות ועד לנצח).</p>
<p>זה מתאים ל-failover של region, ואיטי מדי ל-failover של instance, שהוא התפקיד של ה-load balancer.</p>
<p>כל זה תלוי בדבר אחד שעוד לא בדקנו: שהעולם עדיין שואל את השרתים <em>שלך</em>.</p>`
        )
      },
      {
        h: t("Who does the world ask? Delegation, outages and the registrar", "את מי העולם שואל? delegation, תקלות וה-registrar"),
        body: t(
`<p><code>dig +trace</code> walks the chain from the root by itself and bypasses every cache, so it's the fastest way to see <em>where</em> resolution breaks. The other commands here compare your servers with each other:</p>
<pre>$ dig +trace +nodnssec api.example.com
.            518400 IN NS a.root-servers.net.         ;; from root hints
com.         172800 IN NS a.gtld-servers.net.         ;; root says: ask .com
example.com. 172800 IN NS ns-1234.awsdns-26.org.     ;; .com says: ask Route 53
api.example.com. 60 IN A  203.0.113.10                ;; authoritative answer
# Do all authoritative servers agree? Compare SOA serials
$ for ns in $(dig +short NS example.com); do echo "$ns $(dig +short SOA example.com @$ns | awk '{print $3}')"; done
# Ask an authoritative server directly, no recursion
$ dig +norec api.example.com @ns-1234.awsdns-26.org</pre>
<p>Each line of the trace hands the question to the next level. If the names at the <code>.com</code> level aren't your provider's current servers, you've found the problem. The common version is a <strong>lame delegation</strong>, where the parent lists an NS that doesn't serve the zone. For example, you deleted and recreated a Route 53 hosted zone, which got <em>new</em> NS names, and the registrar still has the old ones. Other versions are missing or stale <strong>glue</strong> for in-zone nameservers, and NS records that differ between the parent and the zone.</p>
<p>Three outages show how much depends on this layer:</p>
<ul>
<li><strong>Dyn, Oct 2016.</strong> A DDoS by the Mirai botnet on a single managed DNS provider took Twitter, GitHub, Netflix and others offline. The lesson is to have secondary DNS from a second provider.</li>
<li><strong>Facebook, Oct 2021.</strong> A backbone change cut off its DNS servers, which were designed to withdraw their BGP routes when unhealthy. They did, and ~6 h of global outage followed.</li>
<li><strong>AWS us-east-1, Oct 2025.</strong> A race condition in DynamoDB's DNS automation left the regional endpoint's record empty, and dependent services failed one after the other for hours.</li>
</ul>
<p>Finally, the domain itself is the root of all your DNS, and it's kept at the <strong>registrar</strong>. Enable <code>clientTransferProhibited</code>, <code>clientUpdateProhibited</code> and <code>clientDeleteProhibited</code>. For critical domains buy a <strong>registry lock</strong> (<code>server*Prohibited</code>), where changes need human verification out of band. Enforce MFA and SSO on the account, turn on auto-renew with a valid card, and alert 60 days before expiry. You can check the state from outside:</p>
<pre>$ whois example.com | grep -i -E 'status|expir'
Domain Status: clientTransferProhibited
Domain Status: serverDeleteProhibited
Registry Expiry Date: 2027-08-13T04:00:00Z</pre>
<p>Now replace the one-line plan from the beginning. Lower the TTL two days ahead, change the record, keep the old target until its traffic is really gone, and only then raise the TTL. With DNS you don't push a change to the world. You publish it, and wait for the world to ask again.</p>
<p>Continue with <a href="#/lesson/dns-records-resolution-lab">the DNS lab</a> to practice reading <code>dig</code>, or with <a href="#/lesson/dns-failover-in-practice">DNS failover in practice</a> to measure how long clients really take to move.</p>`,
`<p>הפקודה <code>dig +trace</code> עוברת בעצמה על השרשרת מה-root ועוקפת כל cache, ולכן היא הדרך הכי מהירה לראות <em>איפה</em> ה-resolution נשבר. שאר הפקודות כאן משוות בין השרתים שלך:</p>
<pre>$ dig +trace +nodnssec api.example.com
.            518400 IN NS a.root-servers.net.         ;; from root hints
com.         172800 IN NS a.gtld-servers.net.         ;; root says: ask .com
example.com. 172800 IN NS ns-1234.awsdns-26.org.     ;; .com says: ask Route 53
api.example.com. 60 IN A  203.0.113.10                ;; authoritative answer
# Do all authoritative servers agree? Compare SOA serials
$ for ns in $(dig +short NS example.com); do echo "$ns $(dig +short SOA example.com @$ns | awk '{print $3}')"; done
# Ask an authoritative server directly, no recursion
$ dig +norec api.example.com @ns-1234.awsdns-26.org</pre>
<p>כל שורה ב-trace מעבירה את השאלה לרמה הבאה. אם השמות ברמה של <code>.com</code> הם לא השרתים הנוכחיים של הספק שלך, מצאת את הבעיה. הגרסה הנפוצה היא <strong>lame delegation</strong>, כשה-parent מפרט NS שלא מגיש את ה-zone. למשל, מחקת ויצרת מחדש hosted zone ב-Route 53, הוא קיבל שמות NS <em>חדשים</em>, ואצל ה-registrar עדיין רשומים הישנים. גרסאות אחרות הן <strong>glue</strong> חסר או ישן ל-nameservers שנמצאים בתוך ה-zone, ורשומות NS ששונות בין ה-parent ל-zone.</p>
<p>שלוש תקלות מראות כמה דברים תלויים בשכבה הזאת:</p>
<ul>
<li><strong>Dyn, אוקטובר 2016.</strong> מתקפת DDoS של botnet Mirai על ספק DNS מנוהל אחד הורידה את Twitter, GitHub, Netflix ואחרים. הלקח הוא להחזיק secondary DNS מספק שני.</li>
<li><strong>Facebook, אוקטובר 2021.</strong> שינוי ב-backbone ניתק את שרתי ה-DNS שלהם, שתוכננו לבטל את ה-routes שלהם ב-BGP כשהם לא בריאים. הם עשו את זה, ואחרי זה הגיעו בערך 6 שעות של השבתה גלובלית.</li>
<li><strong>AWS us-east-1, אוקטובר 2025.</strong> race condition באוטומציית ה-DNS של DynamoDB השאיר את הרשומה של ה-endpoint האזורי ריקה, ושירותים תלויים נפלו בזה אחר זה במשך שעות.</li>
</ul>
<p>ולבסוף, הדומיין עצמו הוא השורש של כל ה-DNS שלך, והוא נשמר אצל ה-<strong>registrar</strong>. הפעל <code>clientTransferProhibited</code>, <code>clientUpdateProhibited</code> ו-<code>clientDeleteProhibited</code>. לדומיינים קריטיים קנה <strong>registry lock</strong> (<code>server*Prohibited</code>), שבו שינויים דורשים אימות אנושי בערוץ נפרד. אכוף MFA ו-SSO על החשבון, הפעל auto-renew עם כרטיס אשראי בתוקף, והגדר התראה 60 יום לפני התפוגה. אפשר לבדוק את המצב מבחוץ:</p>
<pre>$ whois example.com | grep -i -E 'status|expir'
Domain Status: clientTransferProhibited
Domain Status: serverDeleteProhibited
Registry Expiry Date: 2027-08-13T04:00:00Z</pre>
<p>עכשיו החלף את התוכנית של שורה אחת שהתחלנו בה. הורד את ה-TTL יומיים מראש, שנה את הרשומה, השאר את היעד הישן עד שהתעבורה שלו באמת נעלמת, ורק אז העלה את ה-TTL. ב-DNS לא דוחפים שינוי לעולם. מפרסמים אותו, ומחכים שהעולם ישאל שוב.</p>
<p>המשך אל <a href="#/lesson/dns-records-resolution-lab">מעבדת ה-DNS</a> כדי להתאמן בקריאת <code>dig</code>, או אל <a href="#/lesson/dns-failover-in-practice">DNS failover בפועל</a> כדי למדוד כמה זמן באמת לוקח ללקוחות לעבור.</p>`
        )
      }
    ],
    diagram: "T-48h  TTL 86400 -> 60      (wait one OLD TTL)\nT-0    record -> new LB      (most traffic moves in ~60 s)\nT+days old target drains     (JVM / pools / clamping resolvers = long tail)\n\nroot (.) --NS--> com. (NS TTL 172800) --NS--> ns-1234.awsdns-26.org --A--> 203.0.113.10\n                                                       +-- DS/DNSKEY/RRSIG chain of trust",
    handsOn: [
      { cmd: "dig +trace +nodnssec www.github.com", what: t("Walk the delegation from the root yourself and see which server answers at each step.", "עבור בעצמך על ה-delegation מה-root וראה איזה שרת עונה בכל שלב.") },
      { cmd: "dig +noall +answer example.com SOA && dig +noall +answer example.com CAA", what: t("Read the SOA (serial, refresh, retry, expire, negative-cache minimum) and the CAA policy of a domain.", "קרא את ה-SOA (serial, refresh, retry, expire, וה-minimum של negative cache) ואת מדיניות ה-CAA של דומיין.") },
      { cmd: "for r in 8.8.8.8 1.1.1.1 9.9.9.9; do echo \"$r: $(dig +short api.example.com @$r)\"; done", what: t("Compare answers across public resolvers during a migration to see who still has the old record cached.", "השווה תשובות בין resolvers ציבוריים בזמן מיגרציה כדי לראות למי עדיין יש את הרשומה הישנה ב-cache.") },
      { cmd: "dig +dnssec cloudflare.com A | grep flags; delv cloudflare.com", what: t("Check DNSSEC validation: the 'ad' flag from a validating resolver and delv's local verdict.", "בדוק validation של DNSSEC: הדגל 'ad' מ-resolver שמאמת, והפסיקה המקומית של delv.") },
      { cmd: "aws route53 get-hosted-zone --id Z123ABC --query DelegationSet.NameServers; dig +short NS example.com @a.gtld-servers.net", what: t("Detect lame delegation: the hosted zone's NS set must match what the .com registry serves.", "זהה lame delegation: סט ה-NS של ה-hosted zone חייב להתאים למה שה-registry של .com מגיש.") }
    ],
    mnemonic: t(
      "\"Lower a TTL early, create before you query, ALIAS the apex, CAA your CAs, DS out before you move, lock the registrar.\"",
      "\"מורידים TTL מוקדם, יוצרים לפני ששואלים, ALIAS ל-apex, CAA ל-CAs, מוציאים DS לפני מעבר, ונועלים את ה-registrar.\""
    ),
    pitfalls: [
      t("Lowering the TTL right before the cutover - caches still hold the old 24 h TTL. Lower it at least one old-TTL in advance.", "להוריד TTL ממש לפני ה-cutover - ה-caches עדיין מחזיקים את ה-TTL הישן של 24 שעות. תוריד אותו לפחות TTL ישן אחד מראש."),
      t("A private hosted zone for the apex domain: every public-only record becomes NXDOMAIN inside the VPC.", "private hosted zone לדומיין ה-apex: כל רשומה שקיימת רק בציבורי הופכת ל-NXDOMAIN בתוך ה-VPC."),
      t("Migrating DNS providers with DNSSEC enabled and the old DS record still at the parent - validating resolvers SERVFAIL for a large share of users.", "להעביר ספק DNS כש-DNSSEC מופעל ורשומת ה-DS הישנה עדיין אצל ה-parent - resolvers שמאמתים מחזירים SERVFAIL לחלק גדול מהמשתמשים."),
      t("Recreating a Route 53 hosted zone (new NS names) without updating the registrar - lame delegation and a full outage once caches expire.", "ליצור מחדש hosted zone ב-Route 53 (שמות NS חדשים) בלי לעדכן את ה-registrar - lame delegation והשבתה מלאה ברגע שה-caches פגים.")
    ],
    interview: [
      { q: t("Walk me through migrating api.example.com to a new load balancer with minimal user impact.", "תסביר איך היית מעביר את api.example.com ל-load balancer חדש עם מינימום פגיעה במשתמשים."),
        a: t("Two days before (≥ old TTL), lower TTL to 60. Bring up the new LB and test it via curl --resolve. Cut over the record (or use weighted records 10/90 → 100/0 for a canary). Keep the old LB serving and watch its traffic decay - long-lived clients and JVM caches form a tail. After stable, raise the TTL and decommission the old target days later.", "יומיים לפני (≥ ה-TTL הישן), מורידים TTL ל-60. מקימים את ה-LB החדש ובודקים אותו עם curl --resolve. מחליפים את הרשומה (או משתמשים ב-weighted records מ-10/90 ל-100/0 בשביל canary). משאירים את ה-LB הישן מגיש ועוקבים אחרי דעיכת התעבורה אליו - לקוחות עם חיבורים ארוכים ו-caches של JVM יוצרים זנב. כשהכול יציב, מעלים את ה-TTL ומורידים את היעד הישן כמה ימים אחר כך.") },
      { q: t("A newly created record returns NXDOMAIN from some resolvers 10 minutes after creation. Why?", "רשומה חדשה מחזירה NXDOMAIN מחלק מה-resolvers 10 דקות אחרי שנוצרה. למה?"),
        a: t("Negative caching: something queried the name before it existed, and the resolver cached NXDOMAIN for min(SOA TTL, SOA MINIMUM). It clears when that expires; prevent it by creating records before anything queries them and keeping SOA negative TTLs low.", "Negative caching: משהו שאל על השם לפני שהוא היה קיים, וה-resolver שמר NXDOMAIN ל-min(SOA TTL, SOA MINIMUM). זה מתנקה כשהזמן הזה פג; מונעים את זה על ידי יצירת רשומות לפני שמשהו שואל עליהן ושמירה על negative TTLs נמוכים ב-SOA.") }
    ],
    quiz: [
      { q: t("Your record has TTL 86400. When should you lower it to 60 before a migration?", "לרשומה שלך יש TTL של 86400. מתי צריך להוריד אותו ל-60 לפני מיגרציה?"),
        options: [t("5 minutes before the cutover", "5 דקות לפני ה-cutover"), t("At least 24 hours before the cutover", "לפחות 24 שעות לפני ה-cutover"), t("Right after the cutover", "מיד אחרי ה-cutover"), t("It doesn't matter - resolvers ignore TTL", "זה לא משנה - resolvers מתעלמים מ-TTL")],
        answer: 1,
        explain: t("Caches that fetched the record just before you lowered it will hold it for up to the old 86400 s. Only after one full old TTL is every cache on the short TTL.", "caches שמשכו את הרשומה רגע לפני שהורדת את ה-TTL יחזיקו אותה עד 86400 השניות הישנות. רק אחרי TTL ישן שלם כל ה-caches נמצאים על ה-TTL הקצר.") },
      { q: t("What does DNSSEC protect against?", "מפני מה DNSSEC מגן?"),
        options: [t("Eavesdropping on DNS queries", "האזנה לשאילתות DNS"), t("DDoS on your nameservers", "DDoS על ה-nameservers שלך"), t("Forged or tampered DNS answers (e.g. cache poisoning)", "תשובות DNS מזויפות או ששונו בדרך (למשל cache poisoning)"), t("Domain expiry", "תפוגה של הדומיין")],
        answer: 2,
        explain: t("DNSSEC provides origin authentication and integrity via signatures. Confidentiality is DoT/DoH; DDoS needs capacity/anycast; expiry needs auto-renew.", "DNSSEC נותן אימות מקור ושלמות בעזרת חתימות. סודיות זה DoT או DoH; ל-DDoS צריך קיבולת ו-anycast; לתפוגה צריך auto-renew.") },
      { q: t("Inside your VPC, www.example.com returns NXDOMAIN, but it resolves fine from the Internet. You recently added a private hosted zone 'example.com' for internal records. Cause?", "בתוך ה-VPC, www.example.com מחזיר NXDOMAIN, אבל מהאינטרנט הוא מתורגם תקין. לאחרונה הוספת private hosted zone בשם 'example.com' לרשומות פנימיות. מה הסיבה?"),
        options: [t("The VPC resolver is now authoritative for example.com and has no www record - no fallback to the public zone", "ה-resolver של ה-VPC הוא עכשיו authoritative על example.com ואין לו רשומת www - אין fallback ל-zone הציבורי"), t("DNSSEC validation failure", "כשל ב-validation של DNSSEC"), t("The public TTL is too long", "ה-TTL הציבורי ארוך מדי"), t("Security Groups block UDP 53", "Security Groups חוסמים UDP 53")],
        answer: 0,
        explain: t("Private zones shadow the whole name inside associated VPCs. Copy the needed records or, better, use a narrow private subdomain like internal.example.com.", "private zones מצלים על כל השם בתוך ה-VPCs המשויכים. תעתיק את הרשומות הנדרשות או, עדיף, תשתמש ב-subdomain פרטי צר כמו internal.example.com.") },
      { q: t("Which CAA record allows only Let's Encrypt to issue certificates and forbids wildcard certificates?", "איזו רשומת CAA מאפשרת רק ל-Let's Encrypt להנפיק תעודות ואוסרת תעודות wildcard?"),
        options: [t("CAA 0 issuewild \"letsencrypt.org\" only", "רק CAA 0 issuewild \"letsencrypt.org\""), t("TXT \"v=caa letsencrypt.org\"", "TXT \"v=caa letsencrypt.org\""), t("CAA 128 iodef \"letsencrypt.org\"", "CAA 128 iodef \"letsencrypt.org\""), t("CAA 0 issue \"letsencrypt.org\" plus CAA 0 issuewild \";\"", "CAA 0 issue \"letsencrypt.org\" ועוד CAA 0 issuewild \";\"")],
        answer: 3,
        explain: t("'issue' authorizes CAs for normal names; 'issuewild' overrides it for wildcards, and \";\" means no CA may issue. iodef is only a reporting address.", "'issue' מאשר CAs לשמות רגילים; 'issuewild' דורס אותו עבור wildcards, ו-\";\" אומר שאף CA לא רשאי להנפיק. iodef הוא רק כתובת לדיווח.") }
    ],
    related: ["net-dns", "net-troubleshooting", "k8s-ingress-certs-dns", "rel-bcdr", "net-bgp-anycast", "pr-applied-crypto-pki"]
  });

  G.push({ term: "DNSSEC", track: "networking", lesson: "net-dns-operations",
    def: t("DNS Security Extensions: records are signed (RRSIG/DNSKEY) with a chain of trust via DS records up to the root, so validating resolvers reject forged answers. Broken signing = SERVFAIL.", "DNS Security Extensions: הרשומות חתומות (RRSIG ו-DNSKEY) עם שרשרת אמון דרך רשומות DS עד ה-root, כך ש-resolvers שמאמתים דוחים תשובות מזויפות. חתימה שבורה = SERVFAIL.") });
  G.push({ term: "CAA record", track: "networking", lesson: "net-dns-operations",
    def: t("DNS record listing which certificate authorities may issue certificates for a domain (issue / issuewild / iodef); CAs must check it before issuing.", "רשומת DNS שמפרטת אילו certificate authorities רשאיות להנפיק תעודות לדומיין (issue, issuewild, iodef); ה-CAs חייבות לבדוק אותה לפני הנפקה.") });
  G.push({ term: "Split-horizon DNS", track: "networking", lesson: "net-dns-operations",
    def: t("Serving different answers for the same name depending on where the query comes from - e.g. private IPs inside a VPC via a private hosted zone, public IPs outside.", "הגשת תשובות שונות לאותו שם לפי המקום שממנו מגיעה השאילתה - למשל כתובות פרטיות בתוך VPC דרך private hosted zone, וכתובות ציבוריות מבחוץ.") });
})();

/* =========================================================================
   On-call scenario: CDN serves wrong / stale content after a deploy
   ========================================================================= */
(function () {
  var S = window.INFRA.scenarios;
  function t(en, he) { return { en: en, he: he }; }
  function c(enLabel, heLabel, next, score, enFb, heFb) {
    return { label: t(enLabel, heLabel), next: next, score: score, feedback: t(enFb, heFb) };
  }

  S.push({
    id: "cdn-cache-poisoning-stale",
    icon: "🧊",
    title: t("Blank pages and someone else's cart after a deploy", "דפים לבנים ועגלה של מישהו אחר אחרי deploy"),
    start: "s1",
    steps: {
      s1: {
        text: t("16:20. The frontend deploy (new bundle + a 'CDN performance' config change) finished at 16:02. Since then: JS error rate 0.2% → 31%, support reports blank white pages. The backend dashboards are green.",
                "16:20. ה-deploy של ה-frontend (bundle חדש ועוד שינוי קונפיגורציה של 'ביצועי CDN') הסתיים ב-16:02. מאז: שיעור שגיאות JS קפץ מ-0.2% ל-31%, והתמיכה מדווחת על דפים לבנים. הדשבורדים של ה-backend ירוקים."),
        data: "Sentry: ChunkLoadError: Loading chunk main failed.\n  (missing: https://shop.example.com/static/main.4e1a9c.js)  x 18,402 in 15 min\nCloudFront 4xx rate: 0.1% -> 22%  (path: /static/*)\nOrigin (S3) 5xx: 0",
        choices: [
          c("Look at the actual response headers from the edge for the HTML and the failing chunk", "להסתכל על ה-headers האמיתיים מה-edge עבור ה-HTML וה-chunk שנכשל", "s2", 15,
            "Right instinct: caching bugs are diagnosed from headers (Cache-Control, Age, X-Cache), not from guesses.",
            "אינסטינקט נכון: באגים של caching מאבחנים מה-headers (Cache-Control, Age, X-Cache), לא מניחושים."),
          c("Roll back the frontend deploy immediately", "לעשות rollback מיידי ל-deploy של ה-frontend", "s2r", -5,
            "Rollback feels safe, but you don't know yet what's cached where. Rolling back HTML that browsers and edges may still hold can make the mismatch worse.",
            "rollback מרגיש בטוח, אבל אתה עוד לא יודע מה שמור איפה. להחזיר HTML שדפדפנים ו-edges אולי עדיין מחזיקים יכול להחמיר את חוסר ההתאמה."),
          c("Purge /* on CloudFront and see if it goes away", "לעשות purge ל-/* ב-CloudFront ולראות אם זה עובר", "s2p", 0,
            "Cheap (one path), but blind: you'll erase the evidence and, if the origin is the problem, the edge will simply re-cache the same broken responses.",
            "זול (path אחד), אבל עיוור: תמחק את הראיות, ואם הבעיה ב-origin, ה-edge פשוט ישמור שוב את אותן תשובות שבורות.")
        ]
      },
      s2r: {
        text: t("The rollback redeploys the old HTML and old bundle. Errors drop to 12% and then stall. Some users now get the old HTML pointing at the new chunk names from the edge cache, others the reverse. You still don't know why.",
                "ה-rollback מעלה מחדש את ה-HTML הישן וה-bundle הישן. השגיאות יורדות ל-12% ונתקעות. חלק מהמשתמשים מקבלים עכשיו מה-edge cache את ה-HTML הישן שמצביע על שמות ה-chunks החדשים, ואחרים להפך. אתה עדיין לא יודע למה."),
        choices: [
          c("Stop changing things and inspect the edge headers", "להפסיק לשנות דברים ולבדוק את ה-headers ב-edge", "s2", 5,
            "Good recovery - measure before the next change.",
            "התאוששות טובה - למדוד לפני השינוי הבא.")
        ]
      },
      s2p: {
        text: t("Errors dip for 3 minutes, then climb back to 25%. The edges re-cached exactly the same responses. Time to look at what the origin and CDN are actually sending.",
                "השגיאות יורדות ל-3 דקות, ואז מטפסות בחזרה ל-25%. ה-edges שמרו שוב בדיוק את אותן תשובות. הגיע הזמן להסתכל על מה שה-origin וה-CDN באמת שולחים."),
        choices: [
          c("Inspect the edge headers", "לבדוק את ה-headers ב-edge", "s2", 5,
            "Better late than never.",
            "עדיף מאוחר מאשר אף פעם.")
        ]
      },
      s2: {
        text: t("You curl both URLs through the edge. Two things stand out.",
                "אתה מריץ curl על שני ה-URLs דרך ה-edge. שני דברים בולטים."),
        data: "$ curl -sI https://shop.example.com/\nHTTP/2 200\ncache-control: public, max-age=86400\nage: 1104\nx-cache: Hit from cloudfront\n...<script src=\"/static/main.4e1a9c.js\">   (new HTML)\n\n$ curl -sI https://shop.example.com/static/main.4e1a9c.js\nHTTP/2 404\ncache-control: public, max-age=3600\nage: 1093\nx-cache: Error from cloudfront\n\n$ aws s3 ls s3://shop-web/static/main.4e1a9c.js\n2026-11-14 16:01:58     412311 main.4e1a9c.js     # the file EXISTS now\n\ndeploy log: 16:01:40 upload index.html ; 16:01:58 upload static/* ; --delete removed main.91bd02.js",
        choices: [
          c("Diagnose: HTML was uploaded before the assets, so edges cached a 404 for the new chunk for 1 h; old chunks were deleted; HTML itself is cached for a day", "אבחנה: ה-HTML עלה לפני ה-assets, אז ה-edges שמרו 404 על ה-chunk החדש לשעה; ה-chunks הישנים נמחקו; וה-HTML עצמו נשמר ליום", "s3", 15,
            "Exactly. Three bugs compound: wrong upload order, a cacheable 404, and 'aws s3 sync --delete' removing the bundle that cached old HTML still references.",
            "בדיוק. שלושה באגים מצטברים: סדר העלאה שגוי, 404 שאפשר לשמור ב-cache, ו-'aws s3 sync --delete' שמחק את ה-bundle שה-HTML הישן מה-cache עדיין מצביע עליו."),
          c("Conclude S3 is having an outage", "להסיק שיש תקלה ב-S3", "lose", -15,
            "S3 returns the file fine. You open a ticket with AWS and wait while users see blank pages.",
            "S3 מחזיר את הקובץ בלי בעיה. אתה פותח ticket מול AWS ומחכה בזמן שהמשתמשים רואים דפים לבנים.")
        ]
      },
      s3: {
        text: t("How do you fix it now, without making things worse?",
                "איך מתקנים עכשיו, בלי להחמיר?"),
        choices: [
          c("Re-upload the previous bundle files (keep both versions), fix the origin headers (HTML: no-cache; 404s: max-age=10), then invalidate /, /index.html and /static/main.4e1a9c.js", "להעלות מחדש את קבצי ה-bundle הקודם (לשמור את שתי הגרסאות), לתקן את ה-headers ב-origin (HTML: no-cache; 404: max-age=10), ואז invalidation ל-/, ל-/index.html ול-/static/main.4e1a9c.js", "s4", 20,
            "Correct order: make every URL that any cached HTML can reference valid again, fix the policy at the origin so it can't recur, then invalidate a handful of paths. Browsers holding old HTML for a day now load the restored old bundle and work.",
            "הסדר הנכון: להחזיר לתוקף כל URL שאיזשהו HTML ב-cache יכול להצביע עליו, לתקן את המדיניות ב-origin כדי שזה לא יחזור, ואז invalidation לכמה paths בודדים. דפדפנים שמחזיקים HTML ישן ליום טוענים עכשיו את ה-bundle הישן ששוחזר, והכול עובד."),
          c("Invalidate /* and tell users to hard-refresh", "invalidation ל-/* ולהגיד למשתמשים לעשות hard refresh", "s4b", 0,
            "The edge recovers, but browsers that cached the HTML with max-age=86400 still request the deleted old bundle - and CDN purges never reach browser caches.",
            "ה-edge מתאושש, אבל דפדפנים ששמרו את ה-HTML עם max-age=86400 עדיין מבקשים את ה-bundle הישן שנמחק - ו-purge ב-CDN אף פעם לא מגיע ל-caches של דפדפנים.")
        ]
      },
      s4b: {
        text: t("Errors drop to 6% and stay there: the users stuck with yesterday's HTML. Support is drowning.",
                "השגיאות יורדות ל-6% ונשארות שם: אלה המשתמשים שתקועים עם ה-HTML של אתמול. התמיכה טובעת."),
        choices: [
          c("Restore the old bundle files to S3 so old HTML works too", "לשחזר את קבצי ה-bundle הישנים ל-S3 כדי שגם HTML ישן יעבוד", "s4", 10,
            "That's the real fix for browser caches: keep previous asset versions available.",
            "זה התיקון האמיתי ל-caches של דפדפנים: לשמור את גרסאות ה-assets הקודמות זמינות.")
        ]
      },
      s4: {
        text: t("16:48. JS errors back to 0.3%. Then a new P1: 'I see someone else's name and cart items'. The same deploy's 'CDN performance' change added a cache behavior for /api/*.",
                "16:48. שגיאות ה-JS חזרו ל-0.3%. ואז P1 חדש: 'אני רואה שם ופריטים בעגלה של מישהו אחר'. אותו שינוי 'ביצועי CDN' מה-deploy הוסיף cache behavior עבור /api/*."),
        data: "$ curl -s -D - https://shop.example.com/api/me -H 'Cookie: sid=AAA' | grep -i -E 'x-cache|age|cache-control|^\\{'\nx-cache: Hit from cloudfront\nage: 37\ncache-control: max-age=0          # origin header, but the new behavior uses CachingOptimized (min TTL override)\n{\"user\":\"dana.levi\",\"cart\":3}\n\n$ curl -s https://shop.example.com/api/me -H 'Cookie: sid=BBB'\n{\"user\":\"dana.levi\",\"cart\":3}     # different session, SAME body",
        choices: [
          c("Immediately switch /api/* to the CachingDisabled policy, invalidate /api/*, make the origin send 'private, no-store' on authenticated endpoints, and start a privacy incident", "מיד להעביר את /api/* ל-policy של CachingDisabled, לעשות invalidation ל-/api/*, לגרום ל-origin לשלוח 'private, no-store' ב-endpoints מאומתים, ולפתוח אירוע פרטיות", "s5", 20,
            "Correct: stop the leak first, flush what's cached, add defense in depth at the origin, and treat it as a data exposure (logs to scope who saw what).",
            "נכון: קודם עוצרים את הדליפה, מנקים את מה שנשמר, מוסיפים defense in depth ב-origin, ומתייחסים לזה כחשיפת מידע (logs כדי להבין מי ראה מה)."),
          c("Add the session cookie to the cache key so each user gets their own copy", "להוסיף את ה-cookie של ה-session ל-cache key כדי שכל משתמש יקבל עותק משלו", "s5", 0,
            "It stops the cross-user leak, but caching per-user API responses at the edge is pointless (≈0% hit ratio) and fragile - one forgotten header and it leaks again.",
            "זה עוצר את הדליפה בין משתמשים, אבל caching של תשובות API אישיות ב-edge חסר טעם (hit ratio של בערך 0%) ושביר - header אחד שנשכח וזה דולף שוב."),
          c("Wait for the TTL to expire - it's only a few minutes", "לחכות שה-TTL יפוג - זה רק כמה דקות", "lose", -20,
            "Every new cache fill stores another user's personal data and serves it to everyone. Waiting is choosing to keep leaking.",
            "כל מילוי חדש של ה-cache שומר מידע אישי של משתמש אחר ומגיש אותו לכולם. לחכות זה לבחור להמשיך לדלוף.")
        ]
      },
      s5: {
        text: t("17:05. Leak stopped, site healthy. Postmortem time: which action items prevent a repeat?",
                "17:05. הדליפה נעצרה, האתר בריא. זמן ל-postmortem: אילו action items ימנעו חזרה?"),
        choices: [
          c("Deploy assets first and HTML last; keep N previous asset versions (no sync --delete); HTML no-cache; short TTL on 4xx; /api private/no-store; CDN config in IaC with a pre-prod header test", "להעלות assets קודם ו-HTML אחרון; לשמור N גרסאות assets קודמות (בלי sync --delete); HTML עם no-cache; TTL קצר ל-4xx; /api עם private ו-no-store; קונפיגורציית ה-CDN ב-IaC עם בדיקת headers ב-pre-prod", "win", 20,
            "Each item kills one link of today's failure chain, and the header test catches the next 'performance' change before production.",
            "כל פריט מנתק חוליה אחת בשרשרת הכשל של היום, ובדיקת ה-headers תתפוס את שינוי ה-'ביצועים' הבא לפני פרודקשן."),
          c("Ban CDN changes and purge /* after every deploy", "לאסור שינויים ב-CDN ולעשות purge ל-/* אחרי כל deploy", "lose", -10,
            "Purging everything adds an origin stampede to every deploy and fixes none of the root causes (upload order, deleted assets, cacheable personal data).",
            "purge להכול מוסיף הסתערות על ה-origin לכל deploy ולא מתקן אף אחד מהגורמים (סדר העלאה, assets שנמחקו, מידע אישי שאפשר לשמור ב-cache).")
        ]
      },
      win: {
        text: t("Resolved in 45 minutes with a clean postmortem. You diagnosed from headers, restored every referenced asset, fixed policy at the origin, stopped a privacy leak fast, and turned it into deploy-order and CDN-config guardrails.",
                "נפתר תוך 45 דקות עם postmortem נקי. אבחנת לפי ה-headers, שחזרת כל asset שיש אליו הפניה, תיקנת את המדיניות ב-origin, עצרת דליפת פרטיות מהר, והפכת את זה ל-guardrails של סדר deploy וקונפיגורציית CDN."),
        end: "win"
      },
      lose: {
        text: t("The incident drags on: users keep seeing blank pages or other people's data, and the root causes (upload order, deleted assets, cacheable personal responses) are still there for the next deploy.",
                "התקלה נמשכת: משתמשים ממשיכים לראות דפים לבנים או מידע של אנשים אחרים, והגורמים (סדר העלאה, assets שנמחקו, תשובות אישיות שאפשר לשמור ב-cache) עדיין שם ל-deploy הבא."),
        end: "lose"
      }
    },
    lessons: ["net-http-caching", "net-proxies-cdn", "rel-deployments", "arch-caching"]
  });
})();
