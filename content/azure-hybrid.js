window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "azure-hybrid-onprem",
  track: "azure",
  order: 22,
  icon: "🔗",
  level: 3,
  minutes: 25,
  title: {
    en: "Azure and On-Prem: VPN Gateway, ExpressRoute, Virtual WAN, Private DNS and Arc",
    he: "Azure וה-on-prem: VPN Gateway, ExpressRoute, Virtual WAN, Private DNS ו-Arc"
  },
  tldr: {
    en: "Connect the datacenter to Azure with ExpressRoute (two circuits in two peering locations, both BGP sessions up on each) and keep a zone-redundant, active-active VPN Gateway as backup; land everything in a hub (or a Virtual WAN secured hub), watch the route limits, and fix DNS with a Private Resolver inbound endpoint, or on-prem will keep resolving your Private Endpoints to public IPs.",
    he: "מחברים את ה-datacenter ל-Azure עם ExpressRoute (שני circuits בשני peering locations, ובכל אחד שני ה-BGP sessions למעלה) ומשאירים VPN Gateway מסוג AZ במצב active-active כגיבוי. הכל נוחת ב-hub (או ב-secured hub של Virtual WAN), שומרים על מגבלות ה-routes, ומסדרים DNS עם inbound endpoint של Private Resolver. אחרת ה-on-prem ימשיך לפתור את ה-Private Endpoints שלך ל-IP ציבורי."
  },
  intro: {
    en: `<p>A bank asks you to connect its two datacenters to Azure. The regulator's conditions are on the first page: no single point of failure, and encryption in transit. On the second page there's a remark from the previous team: "The line is up, but from the office the storage account still opens over the internet, and nobody knows why."</p>
<p>Connecting a datacenter to a cloud is mostly a set of choices that depend on each other: which line to rent, how many, in which building, who wins when two paths exist, and who answers DNS. Each is simple by itself. The outages come from the places where they meet.</p>
<p>We'll build the connection piece by piece, from a VPN over the internet to two private lines with a backup, and then fix that DNS remark. By the end you'll be able to draw the bank's design, defend every part of it, and know which limits to watch.</p>`,
    he: `<p>בנק מבקש ממך לחבר את שני ה-datacenters שלו ל-Azure. התנאים של הרגולטור כתובים בעמוד הראשון: בלי נקודת כשל יחידה, ועם הצפנה בתעבורה. בעמוד השני יש הערה של הצוות הקודם: "הקו עובד, אבל מהמשרד ה-storage account עדיין נפתח דרך האינטרנט, ואף אחד לא יודע למה."</p>
<p>חיבור של datacenter לענן הוא בעיקר אוסף של החלטות שתלויות זו בזו: איזה קו לשכור, כמה, באיזה בניין, מי מנצח כשיש שני נתיבים, ומי עונה על DNS. כל אחת פשוטה לבדה. התקלות מגיעות מהמקומות שבהם הן נפגשות.</p>
<p>נבנה את החיבור חלק אחרי חלק, מ-VPN מעל האינטרנט ועד שני קווים פרטיים עם גיבוי, ואז נתקן את הערת ה-DNS ההיא. בסוף תוכל לשרטט את התכנון של הבנק, להגן על כל חלק בו, ולדעת אחרי אילו מגבלות לעקוב.</p>`
  },
  analogy: {
    en: "Your datacenter and Azure are two warehouses. The VPN Gateway is an armored truck on the public highway: ready today, but its speed depends on traffic. ExpressRoute is a private rail line you lease from a carrier: it starts at a rail yard in your city (the peering location), not at the Azure warehouse itself, and every line comes with two parallel tracks. One rail line is still one yard: if the yard floods, you're back on trucks. And the rail line moves goods, not addresses; if the gatekeeper at your warehouse (on-prem DNS) still sends drivers to the public entrance, the rail line sits empty.",
    he: "ה-datacenter שלך ו-Azure הם שני מחסנים. VPN Gateway זה משאית משוריינת על הכביש הציבורי: זמינה היום, אבל המהירות תלויה בפקקים. ExpressRoute זו מסילת רכבת פרטית שאתה שוכר מספק: היא מתחילה בתחנה בעיר שלך (ה-peering location), לא במחסן של Azure עצמו, ולכל מסילה יש שני פסים מקבילים. מסילה אחת היא עדיין תחנה אחת: אם התחנה מוצפת, חזרת למשאיות. והמסילה מעבירה סחורה, לא כתובות; אם השומר בשער שלך (ה-DNS של ה-on-prem) עדיין שולח נהגים לכניסה הציבורית, המסילה עומדת ריקה."
  },
  sections: [
    {
      h: { en: "The quick start: a site-to-site VPN", he: "ההתחלה המהירה: VPN מסוג site-to-site" },
      body: {
        en: `<p>The fastest way to connect is an encrypted tunnel over the internet you already have. On the Azure side it ends in a <strong>VPN Gateway</strong>: a pair of VMs that Microsoft manages, in a subnet that must be named <code>GatewaySubnet</code> (/27 or larger, with no NSG and no 0.0.0.0/0 route on it). Your firewalls open IPsec/IKEv2 tunnels to it. When you create one, three choices matter:</p>
<ul>
<li><strong>Route-based, always.</strong> The other type, policy-based (IKEv1, one tunnel, no BGP), exists only on the Basic SKU. BGP, active-active, point-to-site, and living next to ExpressRoute all require route-based.</li>
<li><strong>Active-active.</strong> Both instances get a public IP and both carry tunnels, so with two devices on your side you build a full mesh of 4 tunnels. In active-standby, a failover takes roughly 10-15 seconds in planned maintenance and 60-90 seconds in a real failure. In active-active with BGP, the traffic simply moves to the other tunnels.</li>
<li><strong>BGP</strong>, the protocol in which routers tell each other which networks they can reach. Your side learns new Azure networks automatically, Azure learns yours, and a failover needs no human. Azure's ASN (its number in BGP) is <code>65515</code> by default. Keep it if ExpressRoute will come later.</li>
</ul>
<p>Then you choose a size. Before you pick the 10 Gbps line, look at the last column:</p>
<table>
<tr><th>SKU (Gen2, zone-redundant)</th><th>S2S tunnels</th><th>Aggregate benchmark</th><th>Best single tunnel (GCMAES256)</th></tr>
<tr><td>VpnGw1AZ (Gen1)</td><td>30</td><td>650 Mbps</td><td>650 Mbps</td></tr>
<tr><td>VpnGw2AZ</td><td>30</td><td>1.25 Gbps</td><td>1.25 Gbps</td></tr>
<tr><td>VpnGw3AZ</td><td>30</td><td>2.5 Gbps</td><td>1.5 Gbps</td></tr>
<tr><td>VpnGw4AZ</td><td>100</td><td>5 Gbps</td><td>2.3 Gbps</td></tr>
<tr><td>VpnGw5AZ</td><td>100</td><td>10 Gbps</td><td>2.3 Gbps</td></tr>
</table>
<p><strong>One tunnel never does 10 Gbps.</strong> The big number is the sum of many tunnels with the traffic spread between them (ECMP). A single one reaches about 2.3 Gbps at best, and with AES256 and SHA256 it drops to about 700 Mbps. If you need more than 100 tunnels, the answer is Virtual WAN.</p>
<p><strong>Which SKUs you can still create (December 2026):</strong> since November 1, 2025 the non-AZ VpnGw1-5 can't be created. The window for moving existing ones to the AZ SKUs ran until September 2026, and gateways that stayed behind refuse configuration changes. <strong>Basic</strong> isn't being retired, but it has no BGP, no active-active and no ExpressRoute coexistence, and it stops at 100 Mbps and 10 tunnels, so use it only for dev and test. Every new gateway needs a Standard public IP.</p>
<p>The same gateway also serves laptops, with <strong>point-to-site (P2S)</strong>: OpenVPN or IKEv2 through the Azure VPN Client, with Microsoft Entra ID or certificates. Its connection limits are counted per protocol (on VpnGw1AZ, 250 for IKEv2/OpenVPN and another 128 for SSTP), and a heavy P2S load takes throughput from your sites.</p>
<p>For the bank a VPN isn't enough as the main path, because the public internet promises neither speed nor latency. It needs a line of its own.</p>`,
        he: `<p>הדרך המהירה ביותר להתחבר היא tunnel מוצפן מעל האינטרנט שכבר יש לך. בצד של Azure הוא מסתיים ב-<strong>VPN Gateway</strong>: זוג VMs שמנוהל על ידי Microsoft, בתוך subnet שחייב להיקרא <code>GatewaySubnet</code> (בגודל /27 או יותר, בלי NSG ובלי route של 0.0.0.0/0). ה-firewalls שלך פותחים אליו tunnels של IPsec/IKEv2. כשיוצרים אותו, שלוש החלטות חשובות:</p>
<ul>
<li><strong>תמיד route-based.</strong> הסוג השני, policy-based (IKEv1, tunnel אחד, בלי BGP), קיים רק ב-SKU של Basic. גם BGP, גם active-active, גם point-to-site וגם חיים לצד ExpressRoute דורשים route-based.</li>
<li><strong>Active-active.</strong> לכל instance יש IP ציבורי ושניהם נושאים tunnels, ולכן עם שני מכשירים בצד שלך בונים full mesh של 4 tunnels. ב-active-standby מעבר לוקח בערך 10 עד 15 שניות בתחזוקה מתוכננת, ובין 60 ל-90 שניות בתקלה אמיתית. ב-active-active עם BGP התעבורה פשוט עוברת ל-tunnels האחרים.</li>
<li><strong>BGP</strong>, הפרוטוקול שבו routers מספרים זה לזה לאילו רשתות הם יודעים להגיע. הצד שלך לומד אוטומטית רשתות חדשות ב-Azure, הצד של Azure לומד את שלך, ומעבר לא צריך בן אדם. ה-ASN של Azure (המספר שלו ב-BGP) הוא <code>65515</code> כברירת מחדל. השאר אותו אם ExpressRoute יגיע בהמשך.</li>
</ul>
<p>אחר כך בוחרים גודל. לפני שאתה בוחר את השורה של 10 Gbps, הסתכל על העמודה האחרונה:</p>
<table>
<tr><th>SKU (Gen2, zone-redundant)</th><th>S2S tunnels</th><th>Throughput מצטבר</th><th>tunnel בודד במקרה הטוב (GCMAES256)</th></tr>
<tr><td>VpnGw1AZ (Gen1)</td><td>30</td><td>650 Mbps</td><td>650 Mbps</td></tr>
<tr><td>VpnGw2AZ</td><td>30</td><td>1.25 Gbps</td><td>1.25 Gbps</td></tr>
<tr><td>VpnGw3AZ</td><td>30</td><td>2.5 Gbps</td><td>1.5 Gbps</td></tr>
<tr><td>VpnGw4AZ</td><td>100</td><td>5 Gbps</td><td>2.3 Gbps</td></tr>
<tr><td>VpnGw5AZ</td><td>100</td><td>10 Gbps</td><td>2.3 Gbps</td></tr>
</table>
<p><strong>tunnel אחד אף פעם לא מגיע ל-10 Gbps.</strong> המספר הגדול הוא הסכום של הרבה tunnels שהתעבורה מתחלקת ביניהם (ECMP). אחד בודד מגיע במקרה הטוב לכ-2.3 Gbps, ועם AES256 ו-SHA256 הוא יורד לכ-700 Mbps. אם צריך יותר מ-100 tunnels, התשובה היא Virtual WAN.</p>
<p><strong>אילו SKUs עוד אפשר ליצור (דצמבר 2026):</strong> מאז 1 בנובמבר 2025 אי אפשר ליצור VpnGw1-5 שאינם AZ. החלון להעברת הקיימים ל-SKUs מסוג AZ נמשך עד ספטמבר 2026, ו-gateways שנשארו מאחור לא מקבלים שינויי קונפיגורציה. <strong>Basic</strong> לא יוצא משימוש, אבל אין בו BGP, אין active-active ואין שילוב עם ExpressRoute, והוא נעצר ב-100 Mbps וב-10 tunnels, אז הוא מתאים רק ל-dev ול-test. כל gateway חדש צריך Standard public IP.</p>
<p>אותו gateway משרת גם לפטופים, עם <strong>point-to-site (P2S)</strong>: OpenVPN או IKEv2 דרך Azure VPN Client, עם Microsoft Entra ID או עם תעודות. מגבלות החיבורים נספרות לכל פרוטוקול בנפרד (ב-VpnGw1AZ יש 250 ל-IKEv2/OpenVPN ועוד 128 ל-SSTP), ועומס כבד של P2S לוקח throughput מהאתרים שלך.</p>
<p>לבנק VPN לא מספיק כנתיב הראשי, כי האינטרנט הציבורי לא מבטיח לא מהירות ולא latency. הוא צריך קו משלו.</p>`
      }
    },
    {
      h: { en: "A private line: what an ExpressRoute circuit is", he: "קו פרטי: מה זה ExpressRoute circuit" },
      body: {
        en: `<p>An <strong>ExpressRoute circuit</strong> is a logical connection between your network and Microsoft's edge routers (called MSEEs). It doesn't end in an Azure region. It ends in a <strong>peering location</strong>, a colocation building such as <em>Tel Aviv</em> or <em>Tel Aviv2</em>, and from there the traffic rides Microsoft's own backbone to the regions that your circuit's SKU allows. A circuit in Tel Aviv serves Israel Central, for example.</p>
<p>There are two ways to get to that building:</p>
<ul>
<li><strong>Through a connectivity provider</strong>, which is the usual way. A carrier brings Layer 2 or Layer 3 (MPLS) to the MSEE, in sizes from 50 Mbps to 10 Gbps. You create the circuit, get a <code>serviceKey</code>, hand it to the provider, and wait for <code>serviceProviderProvisioningState: Provisioned</code>.</li>
<li><strong>ExpressRoute Direct</strong>: you own a pair of ports on the MSEEs, at 10, 100 or 400 Gbps each (400 in limited locations, by enrollment), and cut circuits from it (on 100 Gbps: 5, 10, 40 or 100 Gbps). It's for banks, regulated industries and very large transfers, and it's required for MACsec encryption.</li>
</ul>
<p>One circuit can carry two kinds of <strong>peering</strong>. <strong>Azure private peering</strong> reaches the private IPs of your VNets, and it's what most designs need. <strong>Microsoft peering</strong> reaches the public endpoints of Microsoft 365 and Azure PaaS. It uses public IPs and an ASN registered to you (checked against the RIR/IRR records), and route filters choose which services you receive. Most teams now reach PaaS through Private Endpoints over private peering instead.</p>
<p>Now the regulator's question: is one circuit a single point of failure? <strong>Every circuit is two links</strong>, primary and secondary, to two different MSEEs, and each has its own eBGP session. For each peering you provide a /29 (or two /30s). Your router takes the first usable IP of each /30 and Microsoft takes the second, with ASN <strong>12076</strong>. HSRP and VRRP aren't supported, because the redundancy <em>is</em> the pair of BGP sessions. So <strong>the 99.95% availability SLA holds only if both sessions are up.</strong> Both links are active, and you can burst to twice the circuit's bandwidth, but then losing a link means congestion.</p>
<blockquote>⚠️ Production tip: the two links protect you from a failed router or port, not from a failed building, because both of them end in <em>the same</em> peering location. For real DR you need a second circuit in a second location, or an <strong>ExpressRoute Metro</strong> circuit, which puts its two links in two buildings of the same city (for example Amsterdam and Amsterdam2) at the price of a standard circuit. Check the Metro list, because not every city is on it.</blockquote>
<p>So the bank needs two circuits. Which SKU should they be, and what do they plug into?</p>`,
        he: `<p><strong>ExpressRoute circuit</strong> הוא חיבור לוגי בין הרשת שלך ל-routers של הקצה של Microsoft (שנקראים MSEEs). הוא לא מסתיים ב-region של Azure. הוא מסתיים ב-<strong>peering location</strong>, בניין colocation כמו <em>Tel Aviv</em> או <em>Tel Aviv2</em>, ומשם התעבורה נוסעת על ה-backbone של Microsoft אל ה-regions שה-SKU של ה-circuit מרשה. למשל, circuit בתל אביב משרת את Israel Central.</p>
<p>יש שתי דרכים להגיע לבניין הזה:</p>
<ul>
<li><strong>דרך connectivity provider</strong>, וזו הדרך הרגילה. הספק מביא Layer 2 או Layer 3 (MPLS) עד ה-MSEE, בגדלים מ-50 Mbps ועד 10 Gbps. אתה יוצר את ה-circuit, מקבל <code>serviceKey</code>, מעביר אותו לספק, ומחכה ל-<code>serviceProviderProvisioningState: Provisioned</code>.</li>
<li><strong>ExpressRoute Direct</strong>: זוג פורטים משלך על ה-MSEEs, של 10, 100 או 400 Gbps כל אחד (ה-400 רק במיקומים מסוימים ובהרשמה), וממנו חותכים circuits (על 100 Gbps אפשר לחתוך 5, 10, 40 או 100 Gbps). זה מיועד לבנקים, לתעשיות מפוקחות ולהעברות ענק, וזה חובה בשביל הצפנת MACsec.</li>
</ul>
<p>circuit אחד יכול לשאת שני סוגים של <strong>peering</strong>. <strong>Azure private peering</strong> מגיע ל-IPs הפרטיים של ה-VNets שלך, וזה מה שרוב התכנונים צריכים. <strong>Microsoft peering</strong> מגיע ל-endpoints הציבוריים של Microsoft 365 ושל Azure PaaS. הוא דורש IPs ציבוריים ו-ASN שרשומים על שמך (הם נבדקים מול רישומי RIR/IRR), ו-route filters בוחרים אילו שירותים תקבל. רוב הצוותים מגיעים היום ל-PaaS דרך Private Endpoints על ה-private peering במקום זה.</p>
<p>ועכשיו השאלה של הרגולטור: האם circuit אחד הוא נקודת כשל יחידה? <strong>כל circuit הוא שני קווים</strong>, primary ו-secondary, אל שני MSEEs שונים, ולכל אחד eBGP session משלו. לכל peering אתה מספק /29 (או שני /30). ה-router שלך לוקח את ה-IP השמיש הראשון בכל /30, ו-Microsoft לוקח את השני, עם ASN <strong>12076</strong>. אין תמיכה ב-HSRP או ב-VRRP, כי היתירות <em>היא</em> זוג ה-BGP sessions. לכן <strong>ה-SLA של 99.95% תקף רק אם שני ה-sessions למעלה.</strong> שני הקווים פעילים, ואפשר לפרוץ עד פי 2 מרוחב ה-circuit, אבל אז נפילה של קו אחד אומרת עומס.</p>
<blockquote>⚠️ טיפ לפרודקשן: שני הקווים מגינים עליך מתקלה ב-router או בפורט, לא מנפילה של בניין, כי שניהם מסתיימים <em>באותו</em> peering location. בשביל DR אמיתי צריך circuit שני במיקום שני, או circuit של <strong>ExpressRoute Metro</strong>, ששם את שני הקווים בשני בניינים באותה עיר (למשל Amsterdam וגם Amsterdam2) במחיר של circuit רגיל. בדוק ברשימת ה-Metro, כי לא כל עיר נמצאת בה.</blockquote>
<p>אז הבנק צריך שני circuits. איזה SKU לבחור להם, ולמה הם מתחברים?</p>`
      }
    },
    {
      h: { en: "Choosing sizes, and the limits that can drop the line", he: "לבחור גדלים, והמגבלות שיכולות להפיל את הקו" },
      body: {
        en: `<p>A circuit's SKU is mostly about distance: how far from the peering location may the traffic go?</p>
<table>
<tr><th>Circuit SKU</th><th>Reach</th><th>Egress</th><th>Notes</th></tr>
<tr><td><strong>Local</strong></td><td>Only the 1-2 Azure regions in or near the peering location's metro</td><td>Included (no per-GB egress)</td><td>No Global Reach. Not offered everywhere. Cheapest for heavy traffic to one region.</td></tr>
<tr><td><strong>Standard</strong></td><td>All regions in the same geopolitical region</td><td>Metered or Unlimited data plan</td><td>4,000 on-prem routes, 10 VNet links</td></tr>
<tr><td><strong>Premium</strong></td><td>All regions worldwide</td><td>Metered or Unlimited</td><td>10,000 on-prem routes, 20-100 VNet links by size, Microsoft 365, Global Reach across geopolitical regions</td></tr>
</table>
<p>The notes column has a number that deserves attention, the number of routes. BGP shares a list of networks, and Azure limits its length. These limits are worth checking every quarter, because crossing one doesn't slow the line down. It cuts it:</p>
<ul>
<li><strong>From on-prem to Azure</strong>, over private peering: <strong>4,000 IPv4 prefixes</strong> on Local and Standard, <strong>10,000</strong> on Premium, and 100 for IPv6. <strong>If you exceed it, the BGP session drops</strong>, and it returns only when you're back under the limit.</li>
<li><strong>From Azure to on-prem</strong>: up to 1,000 IPv4 prefixes per ExpressRoute connection, counting the hub and the spokes behind it. If you exceed it, the connection between the gateway and the circuit is cut. You can summarize with <code>summarizedGatewayPrefixes</code>.</li>
<li><strong>Microsoft peering</strong>: 200 prefixes per BGP session.</li>
</ul>
<p>The circuit ends in the peering location, and something in your VNet has to receive it. That's the <strong>ExpressRoute gateway</strong>, and it has sizes of its own. Compare the "Routes learned" column with the 10,000 of a Premium circuit:</p>
<table>
<tr><th>ER gateway SKU</th><th>Throughput</th><th>Circuit connections</th><th>Routes learned</th><th>FastPath</th></tr>
<tr><td>ErGw1AZ</td><td>1 Gbps</td><td>4</td><td>4,000</td><td>No</td></tr>
<tr><td>ErGw2AZ</td><td>2 Gbps</td><td>8</td><td>9,500</td><td>No</td></tr>
<tr><td>ErGw3AZ</td><td>10 Gbps</td><td>16</td><td>9,500</td><td>Yes</td></tr>
<tr><td>ErGwScale</td><td>1 Gbps per scale unit (up to 40)</td><td>4 / 8 / 16 (1 / 2 / 10+ units)</td><td>9,500</td><td>10+ units</td></tr>
</table>
<p>Here's the trap: a Premium circuit accepts 10,000 routes, but an <strong>ErGw1AZ learns only 4,000</strong>. The bottleneck is often the gateway and not the circuit. The older non-AZ SKUs (Standard, HighPerformance, UltraPerformance) are being moved to AZ SKUs with a migration tool, so build new gateways as ErGw*AZ or ErGwScale. Two more facts to plan for: the gateway doesn't handle fragmented packets (TCP and UDP packets can be up to 1,400 bytes), and toward private endpoints it may deliver half its usual throughput.</p>
<p>If the gateway itself is in the way, <strong>FastPath</strong> sends the traffic straight to the VMs, and the gateway only exchanges routes. It needs ErGw3AZ, UltraPerformance, or ErGwScale with 10 units or more. On a provider's circuit it covers only the hub VNet over IPv4. Reaching peered spokes, UDRs and Private Endpoints (in limited GA) through FastPath requires <strong>ExpressRoute Direct</strong>. The number of IPs is limited too: 25,000 on provider circuits, 100,000 on 10 Gbps Direct, and 200,000 on 100 or 400 Gbps Direct.</p>
<p><strong>Global Reach</strong> connects two of your circuits to each other, so that two datacenters talk over Microsoft's backbone. It works only in selected countries, and needs Premium when the circuits are in different geopolitical regions.</p>
<p>And the regulator's second condition, <strong>encryption</strong>? ExpressRoute is private, but it isn't encrypted. You have two options:</p>
<ul>
<li><strong>MACsec</strong> on ExpressRoute Direct ports protects the hop between your router and the MSEE. It supports GcmAes128 and GcmAes256, and XPN ciphers on ports of 40 Gbps and more. The keys are kept in Key Vault, and it's off by default.</li>
<li><strong>IPsec over ExpressRoute</strong> encrypts end to end, at VPN speed: a VPN Gateway over private peering, or a site-to-site VPN over Microsoft peering.</li>
</ul>
<p>Now the bank has a private line and a VPN, and both lead to the same networks. Which one will the traffic take?</p>`,
        he: `<p>ה-SKU של circuit עוסק בעיקר במרחק: כמה רחוק מה-peering location מותר לתעבורה להגיע?</p>
<table>
<tr><th>SKU של circuit</th><th>לאן מגיעים</th><th>Egress</th><th>הערות</th></tr>
<tr><td><strong>Local</strong></td><td>רק ל-region אחד או שניים של Azure, בעיר של ה-peering location או לידה</td><td>כלול (בלי תשלום egress לכל GB)</td><td>בלי Global Reach. לא זמין בכל מקום. הכי זול לתעבורה כבדה ל-region אחד.</td></tr>
<tr><td><strong>Standard</strong></td><td>כל ה-regions באותו אזור גיאופוליטי</td><td>Metered או Unlimited</td><td>4,000 routes מה-on-prem, עד 10 VNet links</td></tr>
<tr><td><strong>Premium</strong></td><td>כל ה-regions בעולם</td><td>Metered או Unlimited</td><td>10,000 routes מה-on-prem, 20-100 VNet links לפי גודל, Microsoft 365, ו-Global Reach בין אזורים גיאופוליטיים</td></tr>
</table>
<p>בעמודת ההערות יש מספר שראוי לתשומת לב, מספר ה-routes. ב-BGP משתפים רשימה של רשתות, ו-Azure מגביל את האורך שלה. כדאי לבדוק את המגבלות האלה כל רבעון, כי חריגה לא מאטה את הקו. היא מנתקת אותו:</p>
<ul>
<li><strong>מה-on-prem ל-Azure</strong>, על private peering: <strong>4,000 prefixes של IPv4</strong> ב-Local וב-Standard, <strong>10,000</strong> ב-Premium, ו-100 ל-IPv6. <strong>אם עוברים את זה, ה-BGP session נופל</strong>, והוא חוזר רק כשאתה שוב מתחת למגבלה.</li>
<li><strong>מ-Azure ל-on-prem</strong>: עד 1,000 prefixes של IPv4 לכל חיבור ExpressRoute, כולל ה-hub וה-spokes שמאחוריו. אם עוברים את זה, החיבור בין ה-gateway ל-circuit מתנתק. אפשר לסכם עם <code>summarizedGatewayPrefixes</code>.</li>
<li><strong>Microsoft peering</strong>: עד 200 prefixes לכל BGP session.</li>
</ul>
<p>ה-circuit מסתיים ב-peering location, ומשהו ב-VNet שלך צריך לקבל אותו. זה ה-<strong>ExpressRoute gateway</strong>, ויש לו גדלים משלו. השווה את עמודת ה-routes הנלמדים ל-10,000 של circuit מסוג Premium:</p>
<table>
<tr><th>SKU של ER gateway</th><th>Throughput</th><th>חיבורי circuit</th><th>Routes נלמדים</th><th>FastPath</th></tr>
<tr><td>ErGw1AZ</td><td>1 Gbps</td><td>4</td><td>4,000</td><td>לא</td></tr>
<tr><td>ErGw2AZ</td><td>2 Gbps</td><td>8</td><td>9,500</td><td>לא</td></tr>
<tr><td>ErGw3AZ</td><td>10 Gbps</td><td>16</td><td>9,500</td><td>כן</td></tr>
<tr><td>ErGwScale</td><td>1 Gbps לכל scale unit (עד 40)</td><td>4 עם unit אחד, 8 עם 2 units, ו-16 מ-10 units</td><td>9,500</td><td>מ-10 units</td></tr>
</table>
<p>הנה המלכודת: circuit של Premium מקבל 10,000 routes, אבל <strong>ErGw1AZ לומד רק 4,000</strong>. צוואר הבקבוק הוא הרבה פעמים ה-gateway ולא ה-circuit. ה-SKUs הישנים שאינם AZ (Standard, HighPerformance, UltraPerformance) עוברים ל-SKUs מסוג AZ בעזרת כלי מיגרציה, ולכן gateways חדשים בונים כ-ErGw*AZ או כ-ErGwScale. עוד שתי עובדות לתכנון: ה-gateway לא מטפל בחבילות מפוצלות (חבילת TCP או UDP יכולה להיות עד 1,400 bytes), ומול private endpoints הוא עלול לתת חצי מה-throughput הרגיל.</p>
<p>אם ה-gateway עצמו מפריע, <strong>FastPath</strong> שולח את התעבורה ישר ל-VMs, וה-gateway רק מחליף routes. הוא דורש ErGw3AZ, UltraPerformance, או ErGwScale עם 10 units ומעלה. ב-circuit של ספק הוא מכסה רק את ה-hub VNet ב-IPv4. כדי להגיע דרך FastPath ל-spokes ב-peering, ל-UDRs ול-Private Endpoints (ב-limited GA) צריך <strong>ExpressRoute Direct</strong>. גם מספר ה-IPs מוגבל: 25,000 ב-circuits של ספק, 100,000 ב-Direct של 10 Gbps, ו-200,000 ב-Direct של 100 או 400 Gbps.</p>
<p><strong>Global Reach</strong> מחבר שניים מה-circuits שלך זה לזה, כך ששני datacenters מדברים על ה-backbone של Microsoft. הוא עובד רק במדינות מסוימות, וצריך Premium כשה-circuits באזורים גיאופוליטיים שונים.</p>
<p>ומה עם התנאי השני של הרגולטור, <strong>הצפנה</strong>? ExpressRoute הוא פרטי, אבל הוא לא מוצפן. יש שתי אפשרויות:</p>
<ul>
<li><strong>MACsec</strong> על הפורטים של ExpressRoute Direct מגן על הקטע בין ה-router שלך ל-MSEE. יש תמיכה ב-GcmAes128 וב-GcmAes256, ובפורטים של 40 Gbps ומעלה גם ב-XPN. המפתחות נשמרים ב-Key Vault, וכברירת מחדל זה כבוי.</li>
<li><strong>IPsec מעל ExpressRoute</strong> מצפין מקצה לקצה, במהירות של VPN: דרך VPN Gateway על private peering, או דרך site-to-site VPN על Microsoft peering.</li>
</ul>
<p>עכשיו לבנק יש קו פרטי ויש VPN, ושניהם מובילים לאותן רשתות. באיזה מהם התעבורה תיסע?</p>`
      }
    },
    {
      h: { en: "Two paths to the same network: who wins?", he: "שני נתיבים לאותה רשת: מי מנצח?" },
      body: {
        en: `<p>An ExpressRoute gateway and a VPN gateway can <strong>coexist</strong> in the same <code>GatewaySubnet</code> (/27 or larger, a route-based VPN, not Basic, and with the VPN's ASN left at 65515). The VPN backs up <em>private peering</em> only. Microsoft peering has no VPN failover.</p>
<p>Traffic has two directions, and each side chooses by itself. <strong>From Azure to on-prem</strong>, Azure applies these rules in order:</p>
<ol>
<li><strong>The longest prefix wins.</strong> A more specific network always comes first, whatever path it came from.</li>
<li>For the <em>same</em> prefix, <strong>ExpressRoute is preferred over VPN</strong>. Lengthening the AS path (prepending) doesn't change that, on whichever path you do it.</li>
<li>Between several circuits with the same prefix, the <strong>routing weight</strong> on the gateway's connection decides, and after it the shortest <strong>AS path</strong>. Here prepending does work: add your ASN 2-3 times to what the backup circuit advertises.</li>
</ol>
<p><strong>From on-prem to Azure</strong>, your routers choose. Azure advertises the same VNet prefixes over both paths, so set a higher <strong>BGP local preference</strong> on the routes that came from ExpressRoute. Then your traffic leaves the same way that Azure's answers return.</p>
<p>When the two sides choose differently, you get the classic bug of hybrid networks. Follow the packet there and back:</p>
<pre># The classic asymmetric-routing bug
on-prem advertises over ER : 10.0.0.0/8
local network gateway (VPN): 10.20.0.0/16      # more specific!
Azure -&gt; 10.20.5.10 : picks VPN   (longest prefix wins)
10.20.5.10 -&gt; Azure : picks ER    (local-pref on-prem)
Stateful firewall sees only half the flow -&gt; drops it</pre>
<p>The request came through one path and the answer left through the other. Each firewall saw half of a conversation, and dropped it. Nothing is down, every tunnel is green, and users complain about random timeouts. The cause is one line: the VPN has a /16 where ExpressRoute has a /8.</p>
<blockquote>💡 Real world: advertise identical prefixes on ExpressRoute and on the VPN, from every site and on every circuit. Microsoft also prepends the AS path on one link during its own maintenance, so routers that ignore AS path (a fixed local preference per link) can still surprise you. Test a failover by shutting down BGP sessions, not by trusting the diagram.</blockquote>
<p>The lines are ready. Where in Azure should they land, if there are dozens of VNets behind them?</p>`,
        he: `<p>ExpressRoute gateway ו-VPN gateway יכולים <strong>לחיות יחד</strong> באותו <code>GatewaySubnet</code> (בגודל /27 או יותר, VPN מסוג route-based, לא Basic, וה-ASN של ה-VPN נשאר 65515). ה-VPN מגבה רק את ה-<em>private peering</em>. ל-Microsoft peering אין failover ל-VPN.</p>
<p>לתעבורה יש שני כיוונים, וכל צד בוחר לבדו. <strong>מ-Azure ל-on-prem</strong>, הכללים של Azure הם לפי הסדר:</p>
<ol>
<li><strong>ה-prefix הארוך ביותר מנצח.</strong> רשת ספציפית יותר תמיד קודמת, לא משנה מאיזה נתיב היא הגיעה.</li>
<li>עבור <em>אותו</em> prefix, <strong>ExpressRoute עדיף על VPN</strong>. הארכה של ה-AS path (מה שנקרא prepend) לא משנה את זה, לא משנה באיזה נתיב עושים אותה.</li>
<li>בין כמה circuits עם אותו prefix מחליט ה-<strong>routing weight</strong> של ה-connection ב-gateway, ואחריו ה-<strong>AS path</strong> הקצר ביותר. כאן prepend כן עובד: מוסיפים את ה-ASN שלך פעמיים או שלוש להכרזות של ה-circuit הגיבוי.</li>
</ol>
<p><strong>מה-on-prem ל-Azure</strong> בוחרים ה-routers שלך. Azure מכריז על אותם prefixes של ה-VNets בשני הנתיבים, ולכן מגדירים <strong>BGP local preference</strong> גבוה יותר ל-routes שהגיעו מ-ExpressRoute. כך התעבורה שלך יוצאת באותה דרך שבה התשובות של Azure חוזרות.</p>
<p>כששני הצדדים בוחרים אחרת, מקבלים את הבאג הקלאסי של רשתות היברידיות. עקוב אחרי החבילה הלוך וחזור:</p>
<pre># The classic asymmetric-routing bug
on-prem advertises over ER : 10.0.0.0/8
local network gateway (VPN): 10.20.0.0/16      # more specific!
Azure -&gt; 10.20.5.10 : picks VPN   (longest prefix wins)
10.20.5.10 -&gt; Azure : picks ER    (local-pref on-prem)
Stateful firewall sees only half the flow -&gt; drops it</pre>
<p>הבקשה הגיעה בנתיב אחד והתשובה יצאה בשני. כל firewall ראה חצי שיחה, וזרק אותה. שום דבר לא נפל, כל ה-tunnels ירוקים, והמשתמשים מתלוננים על timeouts אקראיים. הסיבה היא שורה אחת: ב-VPN יש /16 במקום שבו ל-ExpressRoute יש /8.</p>
<blockquote>💡 מהשטח: מכריזים על prefixes זהים ב-ExpressRoute וב-VPN, מכל אתר ועל כל circuit. בנוסף, Microsoft מאריך את ה-AS path על אחד הקווים בזמן תחזוקה שלו, ולכן routers שמתעלמים מ-AS path (local preference קבוע לכל קו) עדיין יכולים להפתיע אותך. בודקים failover על ידי סגירה של BGP sessions, לא על ידי אמונה בדיאגרמה.</blockquote>
<p>הקווים מוכנים. איפה ב-Azure הם צריכים לנחות, אם יש מאחוריהם עשרות VNets?</p>`
      }
    },
    {
      h: { en: "Where the line lands: hub-and-spoke or Virtual WAN", he: "איפה הקו נוחת: hub-and-spoke או Virtual WAN" },
      body: {
        en: `<p>You don't build a gateway in every VNet. Gateways live in one VNet, the <strong>hub</strong>, and the workloads live in <strong>spokes</strong> that are peered to it. Three details make this work:</p>
<ul>
<li><strong>Gateway transit.</strong> Set <code>--allow-gateway-transit</code> on the hub's side of the peering and <code>--use-remote-gateways</code> on the spoke's side. Now the spoke's prefix is advertised to on-prem, and the spoke learns the on-prem routes without a gateway of its own. A VNet with an ExpressRoute gateway can peer with up to 500 VNets.</li>
<li><strong>Inspection.</strong> Put Azure Firewall or another appliance (NVA) in the hub. UDRs on the spoke subnets send <code>0.0.0.0/0</code> and the on-prem ranges to it, and a UDR on the <code>GatewaySubnet</code> does the same for traffic that comes from on-prem to the spokes. If you forget the second one, incoming traffic skips the firewall while the answers go through it, and we're back to the asymmetric bug.</li>
<li><strong>Spoke to spoke.</strong> Peering isn't transitive, so two spokes talk through the firewall, or through the connectivity feature of Azure Virtual Network Manager.</li>
</ul>
<p>All of this is yours to build and maintain. <strong>Azure Virtual WAN</strong> is the managed version. Microsoft runs the hub's router and the VPN, ExpressRoute and P2S gateways (sized in scale units), and connects branches, VNets and hubs to each other. A <strong>secured hub</strong> is such a hub with Azure Firewall, or a supported NVA or SaaS, inside it.</p>
<p>Its best feature is <strong>routing intent</strong>. You state two policies, <em>Private traffic</em> and <em>Internet traffic</em>, and everything to RFC1918 addresses, to 0.0.0.0/0 or both goes through the hub's firewall, including traffic between hubs. That replaces dozens of route tables written by hand, along with the UDR that everybody forgets.</p>
<p>Choose Virtual WAN when you have many branches (more than 100 tunnels), many regions, or SD-WAN to integrate. Build the hub yourself when you need full control of the UDRs, an unusual NVA, or a feature that Virtual WAN doesn't expose yet.</p>
<p>Packets now flow both ways. So why does the storage account still open over the internet?</p>`,
        he: `<p>לא בונים gateway בכל VNet. ה-gateways יושבים ב-VNet אחד, ה-<strong>hub</strong>, וה-workloads יושבים ב-<strong>spokes</strong> שמחוברים אליו ב-peering. שלושה פרטים גורמים לזה לעבוד:</p>
<ul>
<li><strong>Gateway transit.</strong> מגדירים <code>--allow-gateway-transit</code> בצד ה-hub של ה-peering, ו-<code>--use-remote-gateways</code> בצד ה-spoke. עכשיו ה-prefix של ה-spoke מוכרז ל-on-prem, וה-spoke לומד את ה-routes של ה-on-prem בלי gateway משלו. VNet עם ExpressRoute gateway יכול לעשות peering עם עד 500 VNets.</li>
<li><strong>Inspection.</strong> שמים ב-hub את Azure Firewall או appliance אחר (NVA). UDRs על ה-subnets של ה-spokes שולחים אליו את <code>0.0.0.0/0</code> ואת הטווחים של ה-on-prem, ו-UDR על ה-<code>GatewaySubnet</code> עושה אותו דבר לתעבורה שמגיעה מה-on-prem ל-spokes. אם שוכחים את השני, התעבורה הנכנסת מדלגת על ה-firewall בזמן שהתשובות עוברות דרכו, וחזרנו לבאג האסימטרי.</li>
<li><strong>מ-spoke ל-spoke.</strong> peering הוא לא טרנזיטיבי, ולכן שני spokes מדברים דרך ה-firewall, או דרך יכולת ה-connectivity של Azure Virtual Network Manager.</li>
</ul>
<p>את כל זה אתה בונה ומתחזק. <strong>Azure Virtual WAN</strong> הוא הגרסה המנוהלת. Microsoft מריץ את ה-router של ה-hub ואת ה-gateways של VPN, ExpressRoute ו-P2S (הגודל נקבע ב-scale units), ומחבר בין סניפים, VNets ו-hubs. <strong>secured hub</strong> הוא hub כזה עם Azure Firewall בפנים, או עם NVA או SaaS נתמכים.</p>
<p>היכולת הכי טובה בו היא <strong>routing intent</strong>. מצהירים על שתי מדיניות, <em>Private traffic</em> ו-<em>Internet traffic</em>, וכל מה שהולך לכתובות RFC1918, ל-0.0.0.0/0 או לשניהם עובר דרך ה-firewall של ה-hub, כולל תעבורה בין hubs. זה מחליף עשרות route tables שנכתבו ביד, וגם את ה-UDR שכולם שוכחים.</p>
<p>בחר Virtual WAN כשיש לך הרבה סניפים (יותר מ-100 tunnels), הרבה regions, או SD-WAN שצריך להשתלב. בנה את ה-hub בעצמך כשאתה צריך שליטה מלאה ב-UDRs, NVA לא שגרתי, או יכולת ש-Virtual WAN עדיין לא חושף.</p>
<p>החבילות זורמות עכשיו בשני הכיוונים. אז למה ה-storage account עדיין נפתח דרך האינטרנט?</p>`
      }
    },
    {
      h: { en: "The DNS remark: why the office still gets a public IP", he: "הערת ה-DNS: למה המשרד עדיין מקבל IP ציבורי" },
      body: {
        en: `<p>Because the line carries packets, and nobody told the office which address to send them to. The bank has a Private Endpoint for <code>stbankprod.blob.core.windows.net</code> (the basics are in <a href="#/lesson/iso-5-private-access">private access</a>). Inside Azure, that public name is an alias (CNAME) for <code>stbankprod.privatelink.blob.core.windows.net</code>, and a <strong>Private DNS zone</strong> linked to the VNet answers it with <code>10.20.4.5</code>.</p>
<p>The office's DNS servers can't see that zone. It exists only for linked VNets, behind an Azure resolver at <strong>168.63.129.16</strong>, an address that answers only traffic which starts inside Azure and can't be reached over ExpressRoute or VPN. So the office follows the public chain, gets a public IP, and goes out to the internet, or is stopped by the storage firewall.</p>
<p>What's missing is something with a private IP that can ask on the office's behalf. That's <strong>Azure DNS Private Resolver</strong>, and it works in both directions without any DNS VMs:</p>
<ul>
<li><strong>Inbound endpoint</strong>: a private IP in the hub, for example <code>10.0.250.4</code>. On the on-prem DNS servers, add <strong>conditional forwarders</strong> to it for <code>blob.core.windows.net</code>, <code>vault.azure.net</code>, <code>database.windows.net</code> and your own private zones. Forward the <em>public</em> zone and not only the <code>privatelink.*</code> one, because clients ask for the public name first.</li>
<li><strong>Outbound endpoint and a forwarding ruleset</strong>: for the other direction, from Azure to on-prem names. A rule sends <code>corp.bank.local.</code> to <code>10.1.1.10, 10.2.1.10</code>, the on-prem domain controllers. Link the ruleset to the hub and the spokes. Leave the VNets on the DNS that Azure provides, and don't point them at the inbound endpoint.</li>
</ul>
<p>Each endpoint needs its own subnet, between /28 and /24, delegated to <code>Microsoft.Network/dnsResolvers</code>. The limits are 10,000 QPS per endpoint, 1,000 rules per ruleset and 5 inbound endpoints per resolver, with one resolver per VNet in the same region.</p>
<p>Here is the same query from an on-prem server, before and after the forwarder. Compare the two <code>Address</code> lines:</p>
<pre># from an on-prem server, BEFORE the conditional forwarder
C:\\&gt; nslookup stbankprod.blob.core.windows.net
Non-authoritative answer:
Name:    blob.tlv21prdstr05a.store.core.windows.net
Address: 20.60.x.x                 # public: wrong path
Aliases: stbankprod.blob.core.windows.net
         stbankprod.privatelink.blob.core.windows.net

# AFTER: forwarder blob.core.windows.net -&gt; 10.0.250.4 (inbound endpoint)
C:\\&gt; nslookup stbankprod.blob.core.windows.net
Name:    stbankprod.privatelink.blob.core.windows.net
Address: 10.20.4.5                 # private endpoint: goes over ER
Aliases: stbankprod.blob.core.windows.net</pre>
<p>The name is the same and the application didn't change. Only the answer did, and with it the path.</p>
<blockquote>⚠️ Production tip: put a resolver in the hub of each region and list both inbound IPs in every on-prem forwarder, so that losing one region doesn't break name resolution in the other. And don't create a wildcard rule (<code>.</code>) that sends all of Azure's DNS to on-prem from a VNet with an ExpressRoute gateway, because it can break the gateway's own management connection.</blockquote>
<p>Now we have all the parts of the bank's design.</p>`,
        he: `<p>כי הקו מעביר חבילות, ואף אחד לא אמר למשרד לאיזו כתובת לשלוח אותן. לבנק יש Private Endpoint ל-<code>stbankprod.blob.core.windows.net</code> (את הבסיס תמצא ב-<a href="#/lesson/iso-5-private-access">private access</a>). בתוך Azure, השם הציבורי הזה הוא כינוי (CNAME) ל-<code>stbankprod.privatelink.blob.core.windows.net</code>, ו-<strong>Private DNS zone</strong> שמקושר ל-VNet עונה עליו עם <code>10.20.4.5</code>.</p>
<p>שרתי ה-DNS של המשרד לא רואים את ה-zone הזה. הוא קיים רק ל-VNets מקושרים, מאחורי resolver של Azure בכתובת <strong>168.63.129.16</strong>. הכתובת הזאת עונה רק לתעבורה שמתחילה בתוך Azure, ואי אפשר להגיע אליה דרך ExpressRoute או VPN. לכן המשרד הולך אחרי השרשרת הציבורית, מקבל IP ציבורי, ויוצא לאינטרנט, או נעצר ב-firewall של ה-storage.</p>
<p>מה שחסר הוא משהו עם IP פרטי שיכול לשאול בשם המשרד. זה <strong>Azure DNS Private Resolver</strong>, והוא עובד בשני הכיוונים בלי VMs של DNS:</p>
<ul>
<li><strong>Inbound endpoint</strong>: כתובת IP פרטית ב-hub, למשל <code>10.0.250.4</code>. בשרתי ה-DNS של ה-on-prem מוסיפים אליה <strong>conditional forwarders</strong> בשביל <code>blob.core.windows.net</code>, <code>vault.azure.net</code>, <code>database.windows.net</code> וה-zones הפרטיים שלך. מעבירים את ה-zone <em>הציבורי</em> ולא רק את <code>privatelink.*</code>, כי ה-clients שואלים קודם על השם הציבורי.</li>
<li><strong>Outbound endpoint ו-forwarding ruleset</strong>: לכיוון השני, מ-Azure לשמות שנמצאים ב-on-prem. כלל אחד שולח את <code>corp.bank.local.</code> אל <code>10.1.1.10, 10.2.1.10</code>, ה-domain controllers של ה-on-prem. מקשרים את ה-ruleset ל-hub ול-spokes. משאירים את ה-VNets על ה-DNS של Azure, ולא מפנים אותם ל-inbound endpoint.</li>
</ul>
<p>לכל endpoint צריך subnet משלו, בגודל שבין /28 ל-/24, עם delegation ל-<code>Microsoft.Network/dnsResolvers</code>. המגבלות הן 10,000 QPS לכל endpoint, 1,000 כללים לכל ruleset ו-5 inbound endpoints לכל resolver, עם resolver אחד לכל VNet באותו region.</p>
<p>הנה אותה שאילתה משרת ב-on-prem, לפני ה-forwarder ואחריו. השווה בין שתי שורות ה-<code>Address</code>:</p>
<pre># from an on-prem server, BEFORE the conditional forwarder
C:\\&gt; nslookup stbankprod.blob.core.windows.net
Non-authoritative answer:
Name:    blob.tlv21prdstr05a.store.core.windows.net
Address: 20.60.x.x                 # public: wrong path
Aliases: stbankprod.blob.core.windows.net
         stbankprod.privatelink.blob.core.windows.net

# AFTER: forwarder blob.core.windows.net -&gt; 10.0.250.4 (inbound endpoint)
C:\\&gt; nslookup stbankprod.blob.core.windows.net
Name:    stbankprod.privatelink.blob.core.windows.net
Address: 10.20.4.5                 # private endpoint: goes over ER
Aliases: stbankprod.blob.core.windows.net</pre>
<p>השם זהה והאפליקציה לא השתנתה. רק התשובה השתנתה, ואיתה הנתיב.</p>
<blockquote>⚠️ טיפ לפרודקשן: שים resolver ב-hub של כל region ורשום את שני ה-IPs של ה-inbound בכל forwarder ב-on-prem, כדי שנפילה של region אחד לא תשבור פענוח שמות בשני. ואל תיצור כלל wildcard (<code>.</code>) ששולח את כל ה-DNS של Azure ל-on-prem מ-VNet שיש בו ExpressRoute gateway, כי הוא יכול לשבור את חיבור הניהול של ה-gateway עצמו.</blockquote>
<p>עכשיו יש לנו את כל החלקים של התכנון לבנק.</p>`
      }
    },
    {
      h: { en: "Putting it together: the bank's design", he: "לחבר הכול: התכנון של הבנק" },
      body: {
        en: `<p>The bank has two datacenters, DC-North and DC-South, with about 3,500 on-prem prefixes. Its workloads run in <strong>Israel Central</strong>, with DR in <strong>West Europe</strong>. Before you read the answer, try to choose: how many circuits, of which SKU, and which gateways?</p>
<ul>
<li><strong>Two pairs of ExpressRoute Direct ports</strong>, one in the <em>Tel Aviv</em> peering location (from DC-North) and one in <em>Tel Aviv2</em> (from DC-South), with a 10 Gbps circuit on each. This answers both conditions of the regulator: no building is a single point of failure, and Direct allows MACsec with GcmAes256 on the ports. On each circuit both BGP sessions are up.</li>
<li><strong>Premium on both circuits.</strong> West Europe is in a different geopolitical region from Tel Aviv, so linking its hub requires Premium. It also raises the limit to 10,000 routes, and with 3,500 and growth, 4,000 was too close.</li>
<li><strong>A hub in each region</strong>, with an <strong>ErGw3AZ</strong> (10 Gbps, FastPath to the hub, 9,500 learned routes) connected to <em>both</em> circuits. Next to it, an active-active <strong>VpnGw3AZ</strong> with 4 tunnels to the two datacenters is the last resort. There's an Azure Firewall in each hub, and UDRs on the spokes and on the <code>GatewaySubnet</code>.</li>
<li><strong>Routing.</strong> Identical prefixes go over both circuits and the VPN. The Israel Central hub prefers the Tel Aviv circuit by routing weight, and the datacenters give ExpressRoute a higher local preference than the VPN. Azure's side is summarized to <code>10.64.0.0/12</code> per region, far below the limit of 1,000.</li>
<li><strong>DNS.</strong> A Private Resolver in each hub, on-prem AD DNS that forwards the PaaS zones to both inbound IPs, and rulesets that send <code>bank.local</code> to domain controllers in both datacenters.</li>
<li><strong>No Global Reach.</strong> It was considered for traffic between the datacenters, but the bank already has its own dark fiber there.</li>
</ul>
<p>A design like this is only as good as its last test. Every quarter the team shuts down one BGP session, then one circuit, then one pair of ports, and then all of ExpressRoute, when the VPN has to carry the critical traffic at about 2 Gbps per tunnel. Each time they also check that DNS still resolves from both datacenters.</p>
<p>The network is done. One more request from the bank remains: hundreds of servers stay on-prem, and they want to manage them from the same place as everything else.</p>`,
        he: `<p>לבנק יש שני datacenters, DC-North ו-DC-South, עם בערך 3,500 prefixes ב-on-prem. ה-workloads שלו רצים ב-<strong>Israel Central</strong>, וה-DR נמצא ב-<strong>West Europe</strong>. לפני שאתה קורא את התשובה, נסה לבחור: כמה circuits, מאיזה SKU, ואילו gateways?</p>
<ul>
<li><strong>שני זוגות פורטים של ExpressRoute Direct</strong>, אחד ב-peering location של <em>Tel Aviv</em> (מ-DC-North) ואחד ב-<em>Tel Aviv2</em> (מ-DC-South), ועל כל אחד circuit של 10 Gbps. זה עונה על שני התנאים של הרגולטור: אף בניין הוא לא נקודת כשל יחידה, ו-Direct מאפשר MACsec עם GcmAes256 על הפורטים. בכל circuit שני ה-BGP sessions למעלה.</li>
<li><strong>Premium על שני ה-circuits.</strong> West Europe נמצא באזור גיאופוליטי אחר מתל אביב, ולכן חיבור ה-hub שלו דורש Premium. הוא גם מעלה את המגבלה ל-10,000 routes, ועם 3,500 וגדילה, 4,000 היה קרוב מדי.</li>
<li><strong>hub בכל region</strong>, עם <strong>ErGw3AZ</strong> (10 Gbps, FastPath ל-hub, 9,500 routes נלמדים) שמחובר <em>לשני</em> ה-circuits. לידו, <strong>VpnGw3AZ</strong> במצב active-active עם 4 tunnels לשני ה-datacenters הוא המוצא האחרון. בכל hub יש Azure Firewall, ויש UDRs על ה-spokes ועל ה-<code>GatewaySubnet</code>.</li>
<li><strong>Routing.</strong> אותם prefixes בדיוק עוברים בשני ה-circuits וב-VPN. ה-hub ב-Israel Central מעדיף את ה-circuit של תל אביב לפי routing weight, וה-datacenters נותנים ל-ExpressRoute local preference גבוה יותר מאשר ל-VPN. הצד של Azure מסוכם ל-<code>10.64.0.0/12</code> לכל region, הרבה מתחת למגבלה של 1,000.</li>
<li><strong>DNS.</strong> Private Resolver בכל hub, DNS של ה-AD ב-on-prem שמעביר את ה-zones של ה-PaaS לשני ה-IPs של ה-inbound, ו-rulesets ששולחים את <code>bank.local</code> ל-domain controllers בשני ה-datacenters.</li>
<li><strong>בלי Global Reach.</strong> שקלו אותו לתעבורה בין ה-datacenters, אבל לבנק כבר יש שם סיב ייעודי משלו.</li>
</ul>
<p>תכנון כזה טוב רק כמו הבדיקה האחרונה שלו. כל רבעון הצוות מוריד BGP session אחד, אחר כך circuit אחד, אחר כך זוג פורטים אחד, ואז את כל ה-ExpressRoute, מצב שבו ה-VPN צריך לשאת את התעבורה הקריטית בכ-2 Gbps לכל tunnel. בכל פעם בודקים גם שה-DNS עדיין נפתר משני ה-datacenters.</p>
<p>הרשת גמורה. נשארה עוד בקשה אחת מהבנק: מאות שרתים נשארים ב-on-prem, והם רוצים לנהל אותם מאותו מקום כמו כל השאר.</p>`
      }
    },
    {
      h: { en: "Managing on-prem from Azure: Arc and Azure Local", he: "לנהל את ה-on-prem מתוך Azure: Arc ו-Azure Local" },
      body: {
        en: `<p>Everything so far moved <em>packets</em>. Azure Arc and Azure Local move <em>management</em>: they let Azure see and control things that don't run in Azure.</p>
<ul>
<li><strong>Arc-enabled servers.</strong> You install the Connected Machine agent (<code>azcmagent</code>) on a Windows or Linux server in your datacenter, or in another cloud. The server gets an Azure resource ID, and from then on you apply Azure Policy, Defender for Cloud, Update Manager, Monitor agents, RBAC and tags to it as if it were a VM. The agent only makes <strong>outbound HTTPS (443)</strong> calls, so no inbound port is opened, and it can go through a proxy or an Arc Private Link Scope.</li>
<li><strong>Arc-enabled Kubernetes.</strong> Agents in the <code>azure-arc</code> namespace connect any CNCF cluster (OpenShift, Rancher, kubeadm) to Azure, for GitOps with Flux, Policy, Defender and Monitor. This is outbound only too.</li>
<li><strong>Azure Local</strong> (formerly Azure Stack HCI). This is Microsoft's hyperconverged system on approved hardware in your datacenter: Hyper-V, Storage Spaces Direct, and VMs and AKS clusters that you deploy from the Azure portal through Arc. It's billed to an Azure subscription, per physical core.</li>
</ul>
<p>The names promise a lot, so it's worth saying what they <strong>aren't</strong>. Arc isn't a network link, and application traffic still needs ExpressRoute or a VPN. It isn't a migration tool, and it doesn't run Azure PaaS on your servers. Azure Local isn't "an Azure region in a box": it runs your VMs and containers, not Cosmos DB. If the connection to Azure is lost, the workloads keep running, and you lose management and billing sync until it's back. Azure Local has to sync at least once every 30 days.</p>
<p>Go back to the two pages from the bank. No single point of failure means two circuits in two buildings, with a VPN behind them. Encryption is MACsec on ports you own. And the remark about the storage account was never a network problem: the line was fine, and the DNS answer was wrong. Keep that order for any hybrid design: first the lines, then who wins the route, then DNS. For the same topic across other clouds continue with <a href="#/lesson/net-hybrid-connectivity">connecting networks</a>, and for the structure around the hub see <a href="#/lesson/cloud-landing-zones">Landing Zones</a>.</p>`,
        he: `<p>כל מה שראינו עד עכשיו הזיז <em>חבילות</em>. Azure Arc ו-Azure Local מזיזים <em>ניהול</em>: הם נותנים ל-Azure לראות ולנהל דברים שלא רצים ב-Azure.</p>
<ul>
<li><strong>Arc-enabled servers.</strong> מתקינים את ה-Connected Machine agent (<code>azcmagent</code>) על שרת Windows או Linux ב-datacenter שלך, או בענן אחר. השרת מקבל resource ID של Azure, ומאותו רגע מפעילים עליו Azure Policy, Defender for Cloud, Update Manager, agents של Monitor, RBAC ו-tags כאילו הוא VM. ה-agent מבצע רק קריאות <strong>HTTPS יוצאות (443)</strong>, ולכן לא נפתח שום פורט נכנס, והוא יכול לעבור דרך proxy או דרך Arc Private Link Scope.</li>
<li><strong>Arc-enabled Kubernetes.</strong> agents ב-namespace בשם <code>azure-arc</code> מחברים כל cluster של CNCF (OpenShift, Rancher, kubeadm) ל-Azure, בשביל GitOps עם Flux, Policy, Defender ו-Monitor. גם זה רק בתעבורה יוצאת.</li>
<li><strong>Azure Local</strong> (לשעבר Azure Stack HCI). זו מערכת היפר-מתכנסת של Microsoft על חומרה מאושרת ב-datacenter שלך: Hyper-V, Storage Spaces Direct, ו-VMs ו-clusters של AKS שפורסים מה-portal של Azure דרך Arc. החיוב הוא ל-subscription של Azure, לפי ליבה פיזית.</li>
</ul>
<p>השמות מבטיחים הרבה, אז כדאי לומר מה הם <strong>לא</strong>. Arc הוא לא קו רשת, ותעבורת האפליקציה עדיין צריכה ExpressRoute או VPN. הוא לא כלי מיגרציה, והוא לא מריץ PaaS של Azure על השרתים שלך. Azure Local הוא לא "region של Azure בקופסה": הוא מריץ את ה-VMs וה-containers שלך, לא את Cosmos DB. אם החיבור ל-Azure נופל, ה-workloads ממשיכים לרוץ, ומאבדים ניהול וסנכרון חיוב עד שהוא חוזר. Azure Local חייב לסנכרן לפחות פעם ב-30 יום.</p>
<p>נחזור לשני העמודים של הבנק. בלי נקודת כשל יחידה פירושו שני circuits בשני בניינים, ו-VPN מאחוריהם. ההצפנה היא MACsec על פורטים שלך. וההערה על ה-storage account אף פעם לא הייתה בעיית רשת: הקו היה תקין, ותשובת ה-DNS הייתה שגויה. שמור על הסדר הזה בכל תכנון היברידי: קודם הקווים, אחר כך מי מנצח על ה-route, ואז DNS. לאותו נושא בעננים אחרים המשך ל-<a href="#/lesson/net-hybrid-connectivity">חיבור רשתות</a>, ועל המבנה שסביב ה-hub קרא ב-<a href="#/lesson/cloud-landing-zones">Landing Zones</a>.</p>`
      }
    }
  ],
  diagram: `   DC-North (AS 65010)                       DC-South (AS 65020)
     |  ER Direct 10G, MACsec                    |  ER Direct 10G, MACsec
     |  2 links / 2 BGP sessions                 |  2 links / 2 BGP sessions
  [Tel Aviv peering location]             [Tel Aviv2 peering location]
     |  circuit er-tlv (Premium)               |  circuit er-tlv2 (Premium)
     +-------------------+---------------------+
                         | Microsoft backbone (AS 12076)
          +--------------+-----------------+
          |                                |
   Hub Israel Central                Hub West Europe (DR)
   ErGw3AZ + VpnGw3AZ (A/A)          ErGw3AZ + VpnGw3AZ (A/A)
   Azure Firewall                    Azure Firewall
   DNS Private Resolver              DNS Private Resolver
     inbound 10.0.250.4                inbound 10.16.250.4
     |  peering (gateway transit)      |
   spokes 10.64.0.0/12               spokes 10.80.0.0/12
     Private Endpoints -> privatelink.* zones

   Backup: IPsec VPN (4 tunnels, BGP) from both DCs to both hubs
   On-prem DNS: conditional forwarders blob.core.windows.net etc. -> 10.0.250.4, 10.16.250.4`,
  handsOn: [
    {
      cmd: "az network vnet-gateway create -g rg-hub-ilc -n vgw-vpn-ilc --vnet vnet-hub-ilc --gateway-type Vpn --vpn-type RouteBased --sku VpnGw3AZ --vpn-gateway-generation Generation2 --public-ip-addresses pip-vgw-1 pip-vgw-2 --asn 65515 --no-wait",
      what: { en: "Create a zone-redundant, active-active VPN gateway (two Standard public IPs = active-active). Takes 30-45 minutes.", he: "יוצר VPN gateway מסוג AZ במצב active-active (שני Standard public IPs = active-active). לוקח 30-45 דקות." }
    },
    {
      cmd: "az network vnet-gateway list-bgp-peer-status -g rg-hub-ilc -n vgw-vpn-ilc -o table && az network vnet-gateway list-learned-routes -g rg-hub-ilc -n vgw-vpn-ilc -o table",
      what: { en: "Are all BGP peers Connected, and which on-prem prefixes did the gateway learn, from which peer (look at origin EBgp vs Network)?", he: "האם כל ה-BGP peers במצב Connected, ואילו prefixes של ה-on-prem ה-gateway למד ומאיזה peer (תסתכל על origin של EBgp מול Network)?" }
    },
    {
      cmd: "az network express-route create -g rg-conn -n er-tlv --peering-location \"Tel Aviv\" --provider \"<provider name>\" --bandwidth 1000 --sku-tier Premium --sku-family MeteredData && az network express-route show -g rg-conn -n er-tlv --query \"{key:serviceKey, provider:serviceProviderProvisioningState, state:circuitProvisioningState}\"",
      what: { en: "Order a circuit and get the serviceKey to hand to the provider. Billing starts at creation, not when the provider finishes.", he: "מזמין circuit ומוציא את ה-serviceKey שמעבירים לספק. החיוב מתחיל ביצירה, לא כשהספק מסיים." }
    },
    {
      cmd: "az network express-route list-route-tables -g rg-conn -n er-tlv --peering-name AzurePrivatePeering --path primary -o table; az network express-route list-route-tables-summary -g rg-conn -n er-tlv --peering-name AzurePrivatePeering --path secondary -o table",
      what: { en: "The routes on the MSEE for each link. If the secondary summary shows no prefixes or State is not Up, you have one BGP session and no SLA. Compare the prefix count with 4,000 / 10,000.", he: "ה-routes על ה-MSEE לכל קו. אם ה-summary של ה-secondary מראה 0 prefixes או שה-State לא Up, יש לך BGP session אחד ואין SLA. תשווה את מספר ה-prefixes ל-4,000 או ל-10,000." }
    },
    {
      cmd: "nslookup stbankprod.blob.core.windows.net   # run on an on-prem server, then: nslookup stbankprod.blob.core.windows.net 10.0.250.4",
      what: { en: "First query uses your normal on-prem DNS; second asks the Private Resolver inbound endpoint directly. Private IP from the second but public from the first = the conditional forwarder is missing.", he: "השאילתה הראשונה עוברת דרך ה-DNS הרגיל של ה-on-prem; השנייה שואלת ישירות את ה-inbound endpoint של ה-Private Resolver. IP פרטי בשנייה אבל ציבורי בראשונה = חסר conditional forwarder." }
    }
  ],
  mnemonic: {
    en: "\"Two circuits, two cities, four BGP sessions; ER beats VPN, longer prefix beats everything; and DNS forwards to the inbound IP, because 168.63.129.16 never leaves Azure.\"",
    he: "\"שני circuits, שני מיקומים, ארבעה BGP sessions; ER מנצח VPN, prefix ארוך מנצח הכל; וה-DNS מעביר ל-IP של ה-inbound, כי 168.63.129.16 לא יוצא מ-Azure.\""
  },
  pitfalls: [
    { en: "One circuit, or two circuits in the same peering location. The two links protect against a router failure, not against the facility going dark. Use two peering locations (or ExpressRoute Metro) plus VPN backup.", he: "Circuit אחד, או שני circuits באותו peering location. שני הקווים מגינים מתקלה ב-router, לא מנפילה של המתקן. משתמשים בשני peering locations (או ב-ExpressRoute Metro) ועוד VPN כגיבוי." },
    { en: "Bringing up only the primary BGP session. Everything works until Microsoft maintains that link, and the SLA was never valid.", he: "להרים רק את ה-BGP session של ה-primary. הכל עובד עד ש-Microsoft עושה תחזוקה לקו הזה, וה-SLA אף פעם לא היה בתוקף." },
    { en: "Advertising more than 4,000 prefixes (10,000 with Premium) to private peering, for example after redistributing the full on-prem table. The BGP session drops and all of ER goes down at once. Summarize and set a max-prefix warning on your routers below the limit.", he: "להכריז על יותר מ-4,000 prefixes (או 10,000 עם Premium) ל-private peering, למשל אחרי redistribute של כל הטבלה של ה-on-prem. ה-BGP session נופל וכל ה-ER יורד בבת אחת. מסכמים, ומגדירים ב-routers אזהרת max-prefix מתחת למגבלה." },
    { en: "Asymmetric routing: a more specific prefix over VPN than over ER, or no local-pref on-prem, or no UDR on the GatewaySubnet when a hub firewall exists. Stateful firewalls drop half-seen flows and it looks like random timeouts.", he: "Routing אסימטרי: prefix ספציפי יותר על ה-VPN מאשר על ה-ER, או בלי local-pref ב-on-prem, או בלי UDR על ה-GatewaySubnet כשיש firewall ב-hub. Firewalls עם state זורקים flows שהם רואים רק חצי מהם, וזה נראה כמו timeouts אקראיים." },
    { en: "Forgetting DNS: Private Endpoints work from Azure VMs but on-prem still resolves public IPs, because 168.63.129.16 isn't reachable over ER/VPN. Add a Private Resolver inbound endpoint and conditional forwarders on day one.", he: "לשכוח DNS: Private Endpoints עובדים מ-VMs ב-Azure, אבל ה-on-prem עדיין מקבל IPs ציבוריים, כי 168.63.129.16 לא נגיש על ER או VPN. מוסיפים inbound endpoint של Private Resolver ו-conditional forwarders כבר ביום הראשון." },
    { en: "Overlapping CIDRs between Azure and on-prem (both using 10.0.0.0/16). Routes conflict, and the private-peering /30s must not overlap VNet ranges either. Plan IPAM before the first circuit.", he: "CIDRs חופפים בין Azure ל-on-prem (שניהם על 10.0.0.0/16). ה-routes מתנגשים, וגם ה-/30 של ה-private peering אסור שיחפפו לטווחים של ה-VNets. מתכננים IPAM לפני ה-circuit הראשון." }
  ],
  interview: [
    {
      q: { en: "Design hybrid connectivity from two on-prem datacenters to Azure with no single point of failure.", he: "תתכנן חיבור היברידי משני datacenters ב-on-prem ל-Azure בלי נקודת כשל יחידה." },
      a: { en: "Two ExpressRoute circuits in two different peering locations (or a Metro circuit), each DC homed to one, with both BGP sessions up on each circuit. ER gateways in AZ SKUs (ErGw2AZ/3AZ or ErGwScale) in a hub per region, each connected to both circuits, with a route-weight or AS-path preference for the local one. A zone-redundant active-active VPN gateway with BGP to both DCs as the last-resort path; identical prefixes everywhere and local-pref ER over VPN on-prem to avoid asymmetry. Premium if hubs are in another geopolitical region or routes approach 4,000. Firewall in the hub with UDRs including on GatewaySubnet, a DNS Private Resolver per hub with on-prem conditional forwarders to both inbound IPs, and quarterly failover drills.", he: "שני circuits של ExpressRoute בשני peering locations שונים (או circuit של Metro), כל DC מחובר לאחד, ובכל circuit שני ה-BGP sessions למעלה. ER gateways ב-SKUs מסוג AZ (ErGw2AZ/3AZ או ErGwScale) ב-hub בכל region, כל אחד מחובר לשני ה-circuits, עם העדפה ל-circuit המקומי דרך routing weight או AS path. VPN gateway מסוג AZ במצב active-active עם BGP לשני ה-DCs כנתיב אחרון; אותם prefixes בכל מקום ו-local-pref ל-ER על פני VPN ב-on-prem כדי למנוע אסימטריה. Premium אם ה-hubs באזור גיאופוליטי אחר או שה-routes מתקרבים ל-4,000. Firewall ב-hub עם UDRs, כולל על ה-GatewaySubnet, DNS Private Resolver בכל hub עם conditional forwarders מה-on-prem לשני ה-IPs של ה-inbound, ותרגילי failover כל רבעון." }
    },
    {
      q: { en: "Users on-prem reach a storage account through its Private Endpoint from Azure VMs, but from the office the traffic goes to a public IP. Why, and how do you fix it?", he: "מ-VMs ב-Azure מגיעים ל-storage account דרך ה-Private Endpoint שלו, אבל מהמשרד התעבורה הולכת ל-IP ציבורי. למה, ואיך מתקנים?" },
      a: { en: "The privatelink.blob.core.windows.net private zone is only visible to linked VNets through Azure DNS at 168.63.129.16, which isn't reachable from on-prem. Office DNS follows the public CNAME chain and gets the public IP. Fix: deploy an Azure DNS Private Resolver inbound endpoint in the hub (whose VNet is linked to the privatelink zones), and add conditional forwarders on the on-prem DNS servers for blob.core.windows.net (and the other PaaS zones) pointing to the inbound endpoint IPs. Verify with nslookup from the office: the answer must be the 10.x endpoint IP.", he: "ה-zone הפרטי privatelink.blob.core.windows.net נראה רק ל-VNets מקושרים דרך ה-DNS של Azure ב-168.63.129.16, שלא נגיש מה-on-prem. ה-DNS של המשרד הולך אחרי שרשרת ה-CNAME הציבורית ומקבל את ה-IP הציבורי. התיקון: פורסים inbound endpoint של Azure DNS Private Resolver ב-hub (שה-VNet שלו מקושר ל-zones של privatelink), ומוסיפים בשרתי ה-DNS של ה-on-prem conditional forwarders ל-blob.core.windows.net (ולשאר ה-zones של PaaS) שמצביעים על ה-IPs של ה-inbound endpoint. בודקים עם nslookup מהמשרד: התשובה חייבת להיות ה-IP של ה-endpoint בטווח 10.x." }
    },
    {
      q: { en: "You have ExpressRoute and a backup VPN. How does Azure choose between them, and how can it go wrong?", he: "יש לך ExpressRoute ו-VPN כגיבוי. איך Azure בוחר ביניהם, ואיך זה יכול להשתבש?" },
      a: { en: "Longest prefix match first; for an identical prefix Azure prefers ExpressRoute over VPN regardless of AS path. Among multiple ER circuits, connection weight then AS path decide. It goes wrong when on-prem advertises a more specific prefix over the VPN (Azure then sends return traffic over VPN while on-prem sends over ER) or when on-prem doesn't set local-pref for ER; stateful firewalls drop the asymmetric flows. Fix: identical prefixes on both paths and local-pref on-prem.", he: "קודם longest prefix match; עבור prefix זהה Azure מעדיף ExpressRoute על פני VPN בלי קשר ל-AS path. בין כמה circuits של ER מחליטים קודם connection weight ואז AS path. זה משתבש כשה-on-prem מכריז prefix ספציפי יותר על ה-VPN (ואז Azure מחזיר תעבורה על ה-VPN בזמן שה-on-prem שולח על ה-ER) או כשב-on-prem אין local-pref ל-ER; firewalls עם state זורקים את ה-flows האסימטריים. התיקון: prefixes זהים בשני הנתיבים ו-local-pref ב-on-prem." }
    }
  ],
  quiz: [
    {
      q: { en: "Your Standard ExpressRoute circuit suddenly stops passing any traffic right after the network team redistributed more routes into BGP. Most likely cause?", he: "ה-circuit של ExpressRoute ב-Standard מפסיק פתאום להעביר תעבורה מיד אחרי שצוות הרשת עשה redistribute של עוד routes ל-BGP. מה הסיבה הכי סבירה?" },
      options: [
        { en: "The provider throttled the circuit to its bandwidth", he: "הספק הגביל את ה-circuit לרוחב הפס שלו" },
        { en: "More than 4,000 prefixes were advertised to private peering, so the BGP session dropped", he: "הוכרזו יותר מ-4,000 prefixes ל-private peering, אז ה-BGP session נפל" },
        { en: "MACsec keys expired", he: "מפתחות ה-MACsec פגו" },
        { en: "The VPN gateway took over because it has a shorter AS path", he: "ה-VPN gateway השתלט כי יש לו AS path קצר יותר" }
      ],
      answer: 1,
      explain: { en: "Private peering accepts 4,000 IPv4 prefixes on Local/Standard (10,000 on Premium). Above that the BGP session drops until the count is back under the limit. Summarize, or move to Premium and a gateway that learns 9,500 routes.", he: "Private peering מקבל 4,000 prefixes של IPv4 ב-Local וב-Standard (ו-10,000 ב-Premium). מעל זה ה-BGP session נופל עד שהמספר חוזר מתחת למגבלה. מסכמים, או עוברים ל-Premium ול-gateway שלומד 9,500 routes." }
    },
    {
      q: { en: "On-prem advertises 10.20.0.0/16 over ExpressRoute and 10.20.5.0/24 over the backup VPN. Which path does Azure use to reach 10.20.5.10?", he: "ה-on-prem מכריז על 10.20.0.0/16 ב-ExpressRoute ועל 10.20.5.0/24 ב-VPN הגיבוי. באיזה נתיב Azure משתמש כדי להגיע ל-10.20.5.10?" },
      options: [
        { en: "ExpressRoute, because ER is always preferred", he: "ExpressRoute, כי ER תמיד מועדף" },
        { en: "Both, with ECMP", he: "שניהם, עם ECMP" },
        { en: "The VPN, because longest prefix match is evaluated before the ER-over-VPN preference", he: "ה-VPN, כי longest prefix match נבדק לפני ההעדפה של ER על פני VPN" },
        { en: "Whichever has the shorter AS path", he: "זה שיש לו AS path קצר יותר" }
      ],
      answer: 2,
      explain: { en: "ER beats VPN only for the same prefix. A /24 beats a /16 regardless of the source. This is the classic cause of asymmetric routing in hybrid setups.", he: "ER מנצח VPN רק עבור אותו prefix. /24 מנצח /16 בלי קשר למקור. זו הסיבה הקלאסית ל-routing אסימטרי בחיבורים היברידיים." }
    },
    {
      q: { en: "Why can't the on-prem DNS server just forward privatelink.blob.core.windows.net to 168.63.129.16 over ExpressRoute?", he: "למה שרת ה-DNS של ה-on-prem לא יכול פשוט להעביר את privatelink.blob.core.windows.net ל-168.63.129.16 דרך ExpressRoute?" },
      options: [
        { en: "168.63.129.16 is only reachable from inside Azure (VNets), not over ER or VPN", he: "168.63.129.16 נגיש רק מתוך Azure (מ-VNets), לא דרך ER או VPN" },
        { en: "DNS over ExpressRoute requires Microsoft peering", he: "DNS על ExpressRoute דורש Microsoft peering" },
        { en: "It can, but only with ExpressRoute Premium", he: "הוא יכול, אבל רק עם ExpressRoute Premium" },
        { en: "Conditional forwarders don't support privatelink zones", he: "Conditional forwarders לא תומכים ב-zones של privatelink" }
      ],
      answer: 0,
      explain: { en: "168.63.129.16 is a virtual IP answered by the host platform for traffic originating in Azure. On-prem needs a target with a real private IP in the VNet: a Private Resolver inbound endpoint (or a DNS VM/firewall proxy).", he: "168.63.129.16 הוא IP וירטואלי שהפלטפורמה עונה עליו רק לתעבורה שמתחילה בתוך Azure. ה-on-prem צריך יעד עם IP פרטי אמיתי בתוך ה-VNet: inbound endpoint של Private Resolver (או VM של DNS או proxy על ה-firewall)." }
    },
    {
      q: { en: "Your circuit is at the Tel Aviv peering location and you need to link a hub VNet in West Europe to it. What do you need?", he: "ה-circuit שלך ב-peering location של Tel Aviv, וצריך לקשר אליו hub VNet ב-West Europe. מה צריך?" },
      options: [
        { en: "Nothing; a Standard circuit reaches every Azure region", he: "כלום; circuit של Standard מגיע לכל region של Azure" },
        { en: "ExpressRoute Local", he: "ExpressRoute Local" },
        { en: "ExpressRoute Premium, because West Europe is in a different geopolitical region", he: "ExpressRoute Premium, כי West Europe באזור גיאופוליטי אחר" },
        { en: "FastPath on the gateway", he: "FastPath על ה-gateway" }
      ],
      answer: 2,
      explain: { en: "Standard reaches all regions in the circuit's geopolitical region; Local only 1-2 nearby regions. Crossing geopolitical regions requires Premium, which also raises the route limit to 10,000 and VNet links up to 100.", he: "Standard מגיע לכל ה-regions באזור הגיאופוליטי של ה-circuit; Local רק ל-1-2 regions קרובים. מעבר בין אזורים גיאופוליטיים דורש Premium, שגם מעלה את מגבלת ה-routes ל-10,000 ואת ה-VNet links עד 100." }
    },
    {
      q: { en: "You deployed a VpnGw5AZ (10 Gbps aggregate) with a single tunnel to your datacenter, but iperf tops out around 2 Gbps. Why?", he: "פרסת VpnGw5AZ (10 Gbps מצטבר) עם tunnel אחד ל-datacenter, אבל iperf נעצר בסביבות 2 Gbps. למה?" },
      options: [
        { en: "The gateway is still in active-standby mode", he: "ה-gateway עדיין במצב active-standby" },
        { en: "A single IPsec tunnel tops out around 2.3 Gbps even with GCMAES256; the aggregate needs many tunnels and ECMP", he: "tunnel בודד של IPsec מגיע לתקרה של בערך 2.3 Gbps גם עם GCMAES256; למספר המצטבר צריך הרבה tunnels ו-ECMP" },
        { en: "VPN gateways are capped at the ExpressRoute circuit size", he: "VPN gateways מוגבלים לגודל של ה-circuit של ExpressRoute" },
        { en: "BGP limits throughput to 2 Gbps", he: "BGP מגביל את ה-throughput ל-2 Gbps" }
      ],
      answer: 1,
      explain: { en: "Microsoft's per-tunnel benchmarks for VpnGw4AZ/5AZ are about 2.3 Gbps with GCMAES256 and about 700 Mbps with AES256+SHA256. The 10 Gbps figure is aggregate across tunnels.", he: "ה-benchmarks של Microsoft ל-tunnel בודד ב-VpnGw4AZ/5AZ הם בערך 2.3 Gbps עם GCMAES256 ובערך 700 Mbps עם AES256 ו-SHA256. ה-10 Gbps הוא סכום על פני כמה tunnels." }
    }
  ],
  related: ["net-hybrid-connectivity", "iso-5-private-access", "aks-ingress-egress-ips", "cloud-hybrid-edge", "net-bgp-anycast", "net-dns-operations"]
});
