window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "azure-hybrid-onprem",
  track: "networking",
  order: 24,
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
  analogy: {
    en: "Your datacenter and Azure are two warehouses. The VPN Gateway is an armored truck on the public highway: ready today, but its speed depends on traffic. ExpressRoute is a private rail line you lease from a carrier: it starts at a rail yard in your city (the peering location), not at the Azure warehouse itself, and every line comes with two parallel tracks. One rail line is still one yard: if the yard floods, you're back on trucks. And the rail line moves goods, not addresses; if the gatekeeper at your warehouse (on-prem DNS) still sends drivers to the public entrance, the rail line sits empty.",
    he: "ה-datacenter שלך ו-Azure הם שני מחסנים. VPN Gateway זה משאית משוריינת על הכביש הציבורי: זמינה היום, אבל המהירות תלויה בפקקים. ExpressRoute זו מסילת רכבת פרטית שאתה שוכר מספק: היא מתחילה בתחנה בעיר שלך (ה-peering location), לא במחסן של Azure עצמו, ולכל מסילה יש שני פסים מקבילים. מסילה אחת היא עדיין תחנה אחת: אם התחנה מוצפת, חזרת למשאיות. והמסילה מעבירה סחורה, לא כתובות; אם השומר בשער שלך (ה-DNS של ה-on-prem) עדיין שולח נהגים לכניסה הציבורית, המסילה עומדת ריקה."
  },
  sections: [
    {
      h: { en: "Site-to-site VPN Gateway: route-based, active-active, BGP", he: "Site-to-site VPN Gateway: route-based, active-active ו-BGP" },
      body: {
        en: `<p>The <strong>VPN Gateway</strong> is a pair of Microsoft-managed VMs in a subnet that must be named <code>GatewaySubnet</code> (/27 or larger; no NSG, no 0.0.0.0/0 UDR on it). It terminates IPsec/IKEv2 tunnels from your firewalls. The choices that matter:</p>
<ul>
<li><strong>Route-based, always.</strong> Policy-based (IKEv1, one tunnel, no BGP) exists only on Basic. Coexistence with ExpressRoute, BGP, active-active and P2S all require route-based.</li>
<li><strong>Active-active</strong>: both instances get their own public IP and both carry tunnels. With two on-prem devices you build a full mesh of 4 tunnels. Active-standby fails over in roughly 10-15 seconds for planned maintenance and 60-90 seconds for unplanned failures; active-active with BGP just shifts flows.</li>
<li><strong>BGP</strong>: Azure's default ASN is <code>65515</code> (keep it if ER will coexist). On-prem learns spoke prefixes automatically, Azure learns yours, and failover between tunnels needs no human.</li>
</ul>
<table>
<tr><th>SKU (Gen2, zone-redundant)</th><th>S2S tunnels</th><th>Aggregate benchmark</th><th>Best single tunnel (GCMAES256)</th></tr>
<tr><td>VpnGw1AZ (Gen1)</td><td>30</td><td>650 Mbps</td><td>650 Mbps</td></tr>
<tr><td>VpnGw2AZ</td><td>30</td><td>1.25 Gbps</td><td>1.25 Gbps</td></tr>
<tr><td>VpnGw3AZ</td><td>30</td><td>2.5 Gbps</td><td>1.5 Gbps</td></tr>
<tr><td>VpnGw4AZ</td><td>100</td><td>5 Gbps</td><td>2.3 Gbps</td></tr>
<tr><td>VpnGw5AZ</td><td>100</td><td>10 Gbps</td><td>2.3 Gbps</td></tr>
</table>
<p>Read the last column twice: <strong>one tunnel never does 10 Gbps.</strong> With AES256 + SHA256 a tunnel drops to about 700 Mbps. To use a VpnGw5AZ you need many tunnels and ECMP. More than 100 tunnels means Virtual WAN.</p>
<p><strong>SKU status (December 2026):</strong> since November 1, 2025 you can't create non-AZ VpnGw1-5; the migration window to the AZ SKUs ran until September 2026, and non-AZ gateways that are left refuse configuration changes. <strong>Basic</strong> is not retiring, but it has no BGP, no active-active, no ER coexistence, 100 Mbps and 10 tunnels: dev/test only. New gateways need a Standard public IP.</p>
<p><strong>Point-to-site (P2S)</strong> is for laptops, not sites: OpenVPN or IKEv2 with Microsoft Entra ID or certificate auth through the Azure VPN Client. Connection limits are separate per protocol (VpnGw1AZ: 250 IKEv2/OpenVPN + 128 SSTP), and heavy P2S load eats into S2S throughput.</p>`,
        he: `<p><strong>VPN Gateway</strong> הוא זוג VMs שמנוהלים על ידי Microsoft בתוך subnet שחייב להיקרא <code>GatewaySubnet</code> (בגודל /27 או יותר; בלי NSG ובלי UDR של 0.0.0.0/0). הוא מסיים tunnels של IPsec/IKEv2 מה-firewalls שלך. ההחלטות שחשובות:</p>
<ul>
<li><strong>תמיד route-based.</strong> Policy-based (IKEv1, tunnel אחד, בלי BGP) קיים רק ב-Basic. שילוב עם ExpressRoute, BGP, active-active ו-P2S דורשים route-based.</li>
<li><strong>Active-active</strong>: לכל instance יש IP ציבורי משלו ושניהם נושאים tunnels. עם שני מכשירים ב-on-prem בונים full mesh של 4 tunnels. ב-active-standby ה-failover לוקח בערך 10-15 שניות בתחזוקה מתוכננת ו-60-90 שניות בתקלה; ב-active-active עם BGP ה-flows פשוט עוברים צד.</li>
<li><strong>BGP</strong>: ה-ASN של Azure כברירת מחדל הוא <code>65515</code> (תשאיר אותו אם ExpressRoute יגיע בהמשך). ה-on-prem לומד אוטומטית את ה-prefixes של ה-spokes, Azure לומד את שלך, ו-failover בין tunnels לא צריך בן אדם.</li>
</ul>
<table>
<tr><th>SKU (Gen2, zone-redundant)</th><th>S2S tunnels</th><th>Throughput מצטבר</th><th>tunnel בודד במקרה הטוב (GCMAES256)</th></tr>
<tr><td>VpnGw1AZ (Gen1)</td><td>30</td><td>650 Mbps</td><td>650 Mbps</td></tr>
<tr><td>VpnGw2AZ</td><td>30</td><td>1.25 Gbps</td><td>1.25 Gbps</td></tr>
<tr><td>VpnGw3AZ</td><td>30</td><td>2.5 Gbps</td><td>1.5 Gbps</td></tr>
<tr><td>VpnGw4AZ</td><td>100</td><td>5 Gbps</td><td>2.3 Gbps</td></tr>
<tr><td>VpnGw5AZ</td><td>100</td><td>10 Gbps</td><td>2.3 Gbps</td></tr>
</table>
<p>תקרא את העמודה האחרונה פעמיים: <strong>tunnel אחד אף פעם לא מגיע ל-10 Gbps.</strong> עם AES256 ו-SHA256 הוא יורד לבערך 700 Mbps. כדי לנצל VpnGw5AZ צריך הרבה tunnels ו-ECMP. יותר מ-100 tunnels זה כבר Virtual WAN.</p>
<p><strong>מצב ה-SKUs (דצמבר 2026):</strong> מאז 1 בנובמבר 2025 אי אפשר ליצור VpnGw1-5 שאינם AZ; חלון המיגרציה ל-SKUs מסוג AZ נמשך עד ספטמבר 2026, ו-gateways ישנים שנשארו לא מקבלים שינויי קונפיגורציה. <strong>Basic</strong> לא יוצא משימוש, אבל אין בו BGP, אין active-active, אין שילוב עם ExpressRoute, והוא מוגבל ל-100 Mbps ול-10 tunnels: רק ל-dev ול-test. Gateway חדש דורש Standard public IP.</p>
<p><strong>Point-to-site (P2S)</strong> מיועד ללפטופים, לא לאתרים: OpenVPN או IKEv2 עם אימות של Microsoft Entra ID או תעודות, דרך Azure VPN Client. מגבלות החיבורים נפרדות לכל פרוטוקול (ב-VpnGw1AZ: 250 של IKEv2/OpenVPN ועוד 128 של SSTP), ועומס כבד של P2S אוכל מה-throughput של ה-S2S.</p>`
      }
    },
    {
      h: { en: "ExpressRoute anatomy: circuit, peering location, two links", he: "האנטומיה של ExpressRoute: circuit, peering location ושני קווים" },
      body: {
        en: `<p>An <strong>ExpressRoute circuit</strong> is a logical connection between your network and Microsoft's edge routers (MSEEs) at a <strong>peering location</strong>: a colocation facility such as <em>Tel Aviv</em> or <em>Tel Aviv2</em>. The peering location is <strong>not the Azure region</strong>. From the MSEE, traffic rides the Microsoft backbone to whatever regions the circuit SKU allows (Tel Aviv circuits serve Israel Central).</p>
<ul>
<li><strong>Via a connectivity provider</strong> (the usual path): the carrier delivers Layer 2 or Layer 3 (MPLS) to the MSEE. Circuit sizes from 50 Mbps to 10 Gbps. You get a <code>serviceKey</code>, hand it to the provider, and wait for <code>serviceProviderProvisioningState: Provisioned</code>.</li>
<li><strong>ExpressRoute Direct</strong>: you own a port pair on the MSEEs, dual 10, 100 or 400 Gbps (400 in limited locations, by enrollment), and carve circuits from it (on 100 Gbps: 5, 10, 40, 100 Gbps). For banks, regulated industries and huge ingest. Required for MACsec.</li>
</ul>
<p><strong>Two peerings on one circuit:</strong></p>
<ul>
<li><strong>Azure private peering</strong>: your VNets' private IPs. This is what 95% of designs need.</li>
<li><strong>Microsoft peering</strong>: Microsoft 365 and Azure PaaS public endpoints, using public IPs and an ASN registered to you (validated against RIR/IRR records), with route filters selecting which service communities you receive. Most teams now reach PaaS through Private Endpoints over private peering instead.</li>
</ul>
<p><strong>Every circuit is two links</strong> (primary and secondary) to two different MSEEs, each with its own eBGP session. You provide a /29 (or two /30s) per peering: your router takes the first usable IP of each /30, Microsoft the second. Microsoft's ASN is <strong>12076</strong>. Microsoft doesn't support HSRP/VRRP; redundancy <em>is</em> the pair of BGP sessions. <strong>The availability SLA (99.95%) is only valid if both BGP sessions are up.</strong> Both links are active, so you can burst to 2x the circuit bandwidth, but then losing one link means congestion.</p>
<blockquote>⚠️ Production tip: the two links protect you from a router or port failure, not from a building failure. Both links of a standard circuit end in <em>the same</em> peering location. For a real DR story you need a second circuit in a second peering location, or an <strong>ExpressRoute Metro</strong> circuit, which lands its two links in two facilities of the same city (e.g. Amsterdam + Amsterdam2) at the price of a standard circuit. Check the Metro list for your city; not every city has it.</blockquote>`,
        he: `<p><strong>ExpressRoute circuit</strong> הוא חיבור לוגי בין הרשת שלך ל-routers של הקצה של Microsoft (MSEEs) ב-<strong>peering location</strong>: מתקן colocation כמו <em>Tel Aviv</em> או <em>Tel Aviv2</em>. ה-peering location הוא <strong>לא ה-region של Azure</strong>. מה-MSEE התעבורה נוסעת על ה-backbone של Microsoft לאילו regions שה-SKU של ה-circuit מרשה (circuits בתל אביב משרתים את Israel Central).</p>
<ul>
<li><strong>דרך connectivity provider</strong> (הדרך הרגילה): הספק מעביר Layer 2 או Layer 3 (MPLS) עד ה-MSEE. גדלי circuit מ-50 Mbps עד 10 Gbps. מקבלים <code>serviceKey</code>, מעבירים לספק, ומחכים ל-<code>serviceProviderProvisioningState: Provisioned</code>.</li>
<li><strong>ExpressRoute Direct</strong>: זוג פורטים משלך על ה-MSEEs, כפול 10, 100 או 400 Gbps (ה-400 רק במיקומים מסוימים ובהרשמה), ומהם חותכים circuits (על 100 Gbps: 5, 10, 40 או 100 Gbps). לבנקים, לתעשיות מפוקחות ול-ingest ענק. חובה בשביל MACsec.</li>
</ul>
<p><strong>שני סוגי peering על circuit אחד:</strong></p>
<ul>
<li><strong>Azure private peering</strong>: ה-IPs הפרטיים של ה-VNets שלך. זה מה ש-95% מהתכנונים צריכים.</li>
<li><strong>Microsoft peering</strong>: ה-endpoints הציבוריים של Microsoft 365 ושל Azure PaaS, עם IPs ציבוריים ו-ASN שרשומים על שמך (נבדקים מול רישומי RIR/IRR), ועם route filters שבוחרים אילו service communities תקבל. רוב הצוותים היום מגיעים ל-PaaS דרך Private Endpoints על ה-private peering במקום זה.</li>
</ul>
<p><strong>כל circuit הוא שני קווים</strong> (primary ו-secondary) לשני MSEEs שונים, ולכל קו BGP session משלו. אתה מספק /29 (או שני /30) לכל peering: ה-router שלך לוקח את ה-IP השמיש הראשון בכל /30, ו-Microsoft את השני. ה-ASN של Microsoft הוא <strong>12076</strong>. Microsoft לא תומך ב-HSRP/VRRP; היתירות <em>היא</em> זוג ה-BGP sessions. <strong>ה-SLA של 99.95% תקף רק אם שני ה-BGP sessions למעלה.</strong> שני הקווים פעילים, אז אפשר לפרוץ עד פי 2 מרוחב ה-circuit, אבל אז נפילה של קו אחד אומרת עומס.</p>
<blockquote>⚠️ טיפ לפרודקשן: שני הקווים מגינים עליך מתקלה ב-router או בפורט, לא מנפילה של בניין. שני הקווים של circuit רגיל נגמרים <em>באותו</em> peering location. בשביל DR אמיתי צריך circuit שני ב-peering location שני, או circuit של <strong>ExpressRoute Metro</strong>, שמנחית את שני הקווים בשני מתקנים באותה עיר (למשל Amsterdam ו-Amsterdam2) במחיר של circuit רגיל. תבדוק ברשימת ה-Metro אם העיר שלך שם; לא בכל עיר זה קיים.</blockquote>`
      }
    },
    {
      h: { en: "Circuit SKUs, gateway SKUs and the limits that bite", he: "SKUs של circuit, SKUs של gateway והמגבלות שנושכות" },
      body: {
        en: `<table>
<tr><th>Circuit SKU</th><th>Reach</th><th>Egress</th><th>Notes</th></tr>
<tr><td><strong>Local</strong></td><td>Only the 1-2 Azure regions in or near the peering location's metro</td><td>Included (no per-GB egress)</td><td>No Global Reach. Not offered everywhere. Cheapest for heavy traffic to one region.</td></tr>
<tr><td><strong>Standard</strong></td><td>All regions in the same geopolitical region</td><td>Metered or Unlimited data plan</td><td>4,000 on-prem routes, 10 VNet links</td></tr>
<tr><td><strong>Premium</strong></td><td>All regions worldwide</td><td>Metered or Unlimited</td><td>10,000 on-prem routes, 20-100 VNet links by size, Microsoft 365, Global Reach across geopolitical regions</td></tr>
</table>
<p><strong>Route limits (verify you are under them every quarter):</strong></p>
<ul>
<li>On-prem to Azure over private peering: <strong>4,000 IPv4 prefixes</strong> (Local/Standard), <strong>10,000</strong> with Premium; 100 IPv6. <strong>Exceed it and the BGP session drops.</strong> It comes back only when you're under the limit again.</li>
<li>Azure to on-prem: max 1,000 IPv4 prefixes per ER connection (hub + spokes via gateway transit). Exceed it and the gateway-circuit connection disconnects. Summarize with <code>summarizedGatewayPrefixes</code>.</li>
<li>Microsoft peering: 200 prefixes per BGP session.</li>
</ul>
<table>
<tr><th>ER gateway SKU</th><th>Throughput</th><th>Circuit connections</th><th>Routes learned</th><th>FastPath</th></tr>
<tr><td>ErGw1AZ</td><td>1 Gbps</td><td>4</td><td>4,000</td><td>No</td></tr>
<tr><td>ErGw2AZ</td><td>2 Gbps</td><td>8</td><td>9,500</td><td>No</td></tr>
<tr><td>ErGw3AZ</td><td>10 Gbps</td><td>16</td><td>9,500</td><td>Yes</td></tr>
<tr><td>ErGwScale</td><td>1 Gbps per scale unit (up to 40)</td><td>4 / 8 / 16 (1 / 2 / 10+ units)</td><td>9,500</td><td>10+ units</td></tr>
</table>
<p>Note the trap: a Premium circuit accepts 10,000 routes, but an <strong>ErGw1AZ only learns 4,000</strong>. The gateway, not the circuit, is often the real bottleneck. Non-AZ ER gateway SKUs (Standard, HighPerformance, UltraPerformance) are being moved to AZ SKUs through the gateway migration experience; build new ones as ErGw*AZ or ErGwScale. The ER gateway also doesn't handle fragmented packets (max 1,400-byte TCP/UDP packets) and, with private endpoints, may deliver half its normal throughput.</p>
<p><strong>FastPath</strong> sends on-prem traffic straight to the VMs, bypassing the gateway's data path (the gateway still exchanges routes). Needs ErGw3AZ, UltraPerformance or ErGwScale with 10+ units. On provider circuits it covers only the hub VNet over IPv4; spoke peering, UDRs and Private Endpoints (limited GA) over FastPath need <strong>ExpressRoute Direct</strong>. IP limits: 25,000 on provider circuits, 100,000 on 10 Gbps Direct, 200,000 on 100/400 Gbps Direct.</p>
<p><strong>Global Reach</strong> links two of your circuits so DC-A and DC-B talk over the Microsoft backbone (needs Premium only if the circuits sit in different geopolitical regions; supported in selected countries only). <strong>Encryption:</strong> ExpressRoute is private, not encrypted. Options: <strong>MACsec</strong> on ExpressRoute Direct ports (GcmAes128/256, plus XPN ciphers on 40 Gbps+ ports; keys in Key Vault, not enabled by default) protects your router-to-MSEE hop; or <strong>IPsec over ER</strong> (a VPN Gateway over private peering, or S2S VPN over Microsoft peering) for end-to-end encryption, at VPN throughput.</p>`,
        he: `<table>
<tr><th>SKU של circuit</th><th>לאן מגיעים</th><th>Egress</th><th>הערות</th></tr>
<tr><td><strong>Local</strong></td><td>רק ל-1-2 ה-regions של Azure שבעיר של ה-peering location או לידה</td><td>כלול (בלי תשלום egress לכל GB)</td><td>בלי Global Reach. לא זמין בכל מקום. הכי זול לתעבורה כבדה ל-region אחד.</td></tr>
<tr><td><strong>Standard</strong></td><td>כל ה-regions באותו אזור גיאופוליטי</td><td>Metered או Unlimited</td><td>4,000 routes מה-on-prem, עד 10 VNet links</td></tr>
<tr><td><strong>Premium</strong></td><td>כל ה-regions בעולם</td><td>Metered או Unlimited</td><td>10,000 routes מה-on-prem, 20-100 VNet links לפי גודל, Microsoft 365, ו-Global Reach בין אזורים גיאופוליטיים</td></tr>
</table>
<p><strong>מגבלות routes (תבדוק כל רבעון שאתה מתחת להן):</strong></p>
<ul>
<li>מה-on-prem ל-Azure על private peering: <strong>4,000 prefixes של IPv4</strong> (ב-Local וב-Standard), ו-<strong>10,000</strong> עם Premium; ו-100 של IPv6. <strong>עוברים את זה וה-BGP session נופל.</strong> הוא חוזר רק כשחוזרים מתחת למגבלה.</li>
<li>מ-Azure ל-on-prem: עד 1,000 prefixes של IPv4 לכל חיבור ER (ה-hub וה-spokes דרך gateway transit). עוברים את זה והחיבור בין ה-gateway ל-circuit מתנתק. מסכמים עם <code>summarizedGatewayPrefixes</code>.</li>
<li>Microsoft peering: עד 200 prefixes לכל BGP session.</li>
</ul>
<table>
<tr><th>SKU של ER gateway</th><th>Throughput</th><th>חיבורי circuit</th><th>Routes נלמדים</th><th>FastPath</th></tr>
<tr><td>ErGw1AZ</td><td>1 Gbps</td><td>4</td><td>4,000</td><td>לא</td></tr>
<tr><td>ErGw2AZ</td><td>2 Gbps</td><td>8</td><td>9,500</td><td>לא</td></tr>
<tr><td>ErGw3AZ</td><td>10 Gbps</td><td>16</td><td>9,500</td><td>כן</td></tr>
<tr><td>ErGwScale</td><td>1 Gbps לכל scale unit (עד 40)</td><td>4 / 8 / 16 (עם 1 / 2 / 10+ units)</td><td>9,500</td><td>מ-10 units</td></tr>
</table>
<p>שים לב למלכודת: circuit של Premium מקבל 10,000 routes, אבל <strong>ErGw1AZ לומד רק 4,000</strong>. ה-gateway, לא ה-circuit, הוא הרבה פעמים צוואר הבקבוק האמיתי. SKUs ישנים של ER gateway שאינם AZ (Standard, HighPerformance, UltraPerformance) עוברים ל-SKUs מסוג AZ דרך כלי ה-gateway migration; חדשים בונים כ-ErGw*AZ או כ-ErGwScale. בנוסף, ה-ER gateway לא מטפל בחבילות מפוצלות (עד 1,400 bytes לחבילת TCP/UDP), ומול private endpoints הוא עלול לתת חצי מה-throughput הרגיל.</p>
<p><strong>FastPath</strong> שולח תעבורה מה-on-prem ישר ל-VMs ועוקף את ה-data path של ה-gateway (ה-gateway עדיין מחליף routes). דורש ErGw3AZ, UltraPerformance או ErGwScale עם 10 units ומעלה. ב-circuits של ספק הוא מכסה רק את ה-hub VNet ב-IPv4; peering ל-spokes, UDRs ו-Private Endpoints (ב-limited GA) על FastPath דורשים <strong>ExpressRoute Direct</strong>. מגבלות IPs: 25,000 ב-circuits של ספק, 100,000 ב-Direct של 10 Gbps, ו-200,000 ב-Direct של 100/400 Gbps.</p>
<p><strong>Global Reach</strong> מחבר שניים מה-circuits שלך כך ש-DC-A ו-DC-B מדברים על ה-backbone של Microsoft (צריך Premium רק כשה-circuits באזורים גיאופוליטיים שונים; נתמך רק במדינות מסוימות). <strong>הצפנה:</strong> ExpressRoute הוא פרטי, לא מוצפן. האפשרויות: <strong>MACsec</strong> על הפורטים של ExpressRoute Direct (GcmAes128/256, ובפורטים של 40 Gbps ומעלה גם XPN; המפתחות ב-Key Vault, וזה לא מופעל כברירת מחדל) מגן על הקטע בין ה-router שלך ל-MSEE; או <strong>IPsec מעל ER</strong> (VPN Gateway על private peering, או S2S VPN על Microsoft peering) בשביל הצפנה מקצה לקצה, במהירות של VPN.</p>`
      }
    },
    {
      h: { en: "ExpressRoute + VPN backup: who wins the route", he: "ExpressRoute ו-VPN כגיבוי: מי מנצח על ה-route" },
      body: {
        en: `<p>ER and VPN gateways can <strong>coexist</strong> in the same <code>GatewaySubnet</code> (/27 or larger; route-based VPN; not Basic; VPN gateway ASN left at 65515). The VPN is the backup for <em>private peering</em> only; there's no VPN failover for Microsoft peering.</p>
<p><strong>Azure to on-prem (how Azure picks):</strong></p>
<ol>
<li><strong>Longest prefix match wins first.</strong> Always, across everything.</li>
<li>For the <em>same</em> prefix, <strong>ExpressRoute is preferred over VPN</strong>. AS-path prepending on the VPN side doesn't change this, and prepending on ER can't push Azure to the VPN.</li>
<li>Among several ER circuits with the same prefix: connection <strong>routing weight</strong> on the gateway connection first, then shortest <strong>AS path</strong>. This is where prepending works: prepend your ASN 2-3 times on the backup circuit's advertisements.</li>
</ol>
<p><strong>On-prem to Azure (your routers pick):</strong> Azure advertises the same VNet prefixes over ER and VPN. Set a higher <strong>BGP local preference</strong> on routes learned from ER, so your routers send traffic the same way Azure returns it.</p>
<pre># The classic asymmetric-routing bug
on-prem advertises over ER : 10.0.0.0/8
local network gateway (VPN): 10.20.0.0/16      # more specific!
Azure -&gt; 10.20.5.10 : picks VPN   (longest prefix wins)
10.20.5.10 -&gt; Azure : picks ER    (local-pref on-prem)
Stateful firewall sees only half the flow -&gt; drops it</pre>
<blockquote>💡 Real world: advertise identical prefixes on ER and VPN, from every site, on every circuit. Microsoft also prepends AS path on one link during its own maintenance; if your routers ignore AS path (forced local-pref per link), maintenance can still surprise you. Test failover by shutting the BGP sessions, not by trusting the diagram.</blockquote>`,
        he: `<p>ER gateway ו-VPN gateway יכולים <strong>לחיות יחד</strong> באותו <code>GatewaySubnet</code> (בגודל /27 או יותר; VPN מסוג route-based; לא Basic; ה-ASN של ה-VPN gateway נשאר 65515). ה-VPN הוא גיבוי רק ל-<em>private peering</em>; אין failover של VPN ל-Microsoft peering.</p>
<p><strong>מ-Azure ל-on-prem (איך Azure בוחר):</strong></p>
<ol>
<li><strong>קודם כל longest prefix match.</strong> תמיד, על פני הכל.</li>
<li>עבור <em>אותו</em> prefix, <strong>ExpressRoute עדיף על VPN</strong>. AS-path prepend בצד ה-VPN לא משנה את זה, ו-prepend על ה-ER לא ידחוף את Azure ל-VPN.</li>
<li>בין כמה circuits של ER עם אותו prefix: קודם <strong>routing weight</strong> על ה-connection ב-gateway, ואז ה-<strong>AS path</strong> הקצר. כאן prepend כן עובד: מוסיפים את ה-ASN שלך 2-3 פעמים להכרזות של ה-circuit הגיבוי.</li>
</ol>
<p><strong>מה-on-prem ל-Azure (ה-routers שלך בוחרים):</strong> Azure מכריז על אותם prefixes של ה-VNets גם ב-ER וגם ב-VPN. תגדיר <strong>BGP local preference</strong> גבוה יותר ל-routes שנלמדו מ-ER, כך שה-routers שלך ישלחו תעבורה באותה דרך ש-Azure מחזיר אותה.</p>
<pre># The classic asymmetric-routing bug
on-prem advertises over ER : 10.0.0.0/8
local network gateway (VPN): 10.20.0.0/16      # more specific!
Azure -&gt; 10.20.5.10 : picks VPN   (longest prefix wins)
10.20.5.10 -&gt; Azure : picks ER    (local-pref on-prem)
Stateful firewall sees only half the flow -&gt; drops it</pre>
<blockquote>💡 מהשטח: מכריזים על prefixes זהים ב-ER וב-VPN, מכל אתר ועל כל circuit. בנוסף, Microsoft עושה AS-path prepend על אחד הקווים בזמן תחזוקה שלה; אם ה-routers שלך מתעלמים מ-AS path (local-pref קבוע לכל קו), תחזוקה עדיין יכולה להפתיע אותך. בודקים failover על ידי סגירת ה-BGP sessions, לא על ידי אמונה בדיאגרמה.</blockquote>`
      }
    },
    {
      h: { en: "Topology: hub-and-spoke vs Virtual WAN", he: "טופולוגיה: hub-and-spoke מול Virtual WAN" },
      body: {
        en: `<p>Gateways live in one place, the <strong>hub</strong>; workloads live in <strong>spokes</strong> peered to it.</p>
<ul>
<li><strong>Gateway transit</strong>: on the hub side of the peering set <code>--allow-gateway-transit</code>, on the spoke side <code>--use-remote-gateways</code>. Now the spoke's prefix is advertised to on-prem over ER/VPN, and the spoke learns on-prem routes, with no gateway of its own. A VNet with an ER gateway can peer with up to 500 VNets.</li>
<li><strong>Inspection</strong>: put Azure Firewall or an NVA in the hub, and UDRs on spoke subnets (<code>0.0.0.0/0</code> and on-prem ranges to the firewall) plus a UDR on the <code>GatewaySubnet</code> for spoke prefixes, so traffic from on-prem is inspected too. Forget the GatewaySubnet UDR and inbound traffic bypasses the firewall while the return path goes through it: asymmetric, dropped.</li>
<li>Spoke-to-spoke is not transitive through peering; it goes via the firewall (or Azure Virtual Network Manager connectivity).</li>
</ul>
<p><strong>Azure Virtual WAN</strong> is the managed version: Microsoft runs the hub router, VPN/ER/P2S gateways (in scale units) and any-to-any transit between branches, VNets and hubs.</p>
<ul>
<li><strong>Secured hub</strong> = a vWAN hub with Azure Firewall (or a supported NVA/SaaS) inside.</li>
<li><strong>Routing intent</strong>: two policies, <em>Private traffic</em> and <em>Internet traffic</em>, that send all RFC1918 and/or 0.0.0.0/0 traffic through the hub firewall, including hub-to-hub. It replaces dozens of hand-written route tables.</li>
<li>Choose vWAN for many branches (more than 100 tunnels), many regions or SD-WAN integration. Choose a self-built hub when you need full UDR control, unusual NVAs or features vWAN doesn't expose yet.</li>
</ul>`,
        he: `<p>ה-gateways יושבים במקום אחד, ה-<strong>hub</strong>; ה-workloads יושבים ב-<strong>spokes</strong> שמחוברים אליו ב-peering.</p>
<ul>
<li><strong>Gateway transit</strong>: בצד ה-hub של ה-peering מגדירים <code>--allow-gateway-transit</code>, ובצד ה-spoke מגדירים <code>--use-remote-gateways</code>. מעכשיו ה-prefix של ה-spoke מוכרז ל-on-prem על ER/VPN, וה-spoke לומד את ה-routes של ה-on-prem, בלי gateway משלו. VNet עם ER gateway יכול לעשות peering עם עד 500 VNets.</li>
<li><strong>Inspection</strong>: שמים Azure Firewall או NVA ב-hub, ו-UDRs על ה-subnets של ה-spokes (<code>0.0.0.0/0</code> והטווחים של ה-on-prem אל ה-firewall), ועוד UDR על ה-<code>GatewaySubnet</code> עבור ה-prefixes של ה-spokes, כדי שגם תעבורה מה-on-prem תיבדק. שוכחים את ה-UDR על ה-GatewaySubnet, והתעבורה הנכנסת עוקפת את ה-firewall בזמן שהחזרה עוברת דרכו: אסימטרי, ונזרק.</li>
<li>Spoke ל-spoke לא טרנזיטיבי דרך peering; זה עובר דרך ה-firewall (או דרך ה-connectivity של Azure Virtual Network Manager).</li>
</ul>
<p><strong>Azure Virtual WAN</strong> הוא הגרסה המנוהלת: Microsoft מריץ את ה-router של ה-hub, את ה-gateways של VPN, ER ו-P2S (ב-scale units), ואת המעבר any-to-any בין סניפים, VNets ו-hubs.</p>
<ul>
<li><strong>Secured hub</strong> = hub של vWAN עם Azure Firewall (או NVA/SaaS נתמך) בפנים.</li>
<li><strong>Routing intent</strong>: שתי מדיניות, <em>Private traffic</em> ו-<em>Internet traffic</em>, ששולחות את כל תעבורת ה-RFC1918 ו/או ה-0.0.0.0/0 דרך ה-firewall של ה-hub, כולל בין hubs. זה מחליף עשרות route tables שנכתבו ביד.</li>
<li>בוחרים vWAN כשיש הרבה סניפים (יותר מ-100 tunnels), הרבה regions או אינטגרציה עם SD-WAN. בוחרים hub שבונים לבד כשצריך שליטה מלאה ב-UDRs, NVAs לא שגרתיים, או יכולות ש-vWAN עדיין לא חושף.</li>
</ul>`
      }
    },
    {
      h: { en: "DNS from on-prem: why privatelink names resolve public, and the Private Resolver fix", he: "DNS מה-on-prem: למה שמות privatelink נפתרים לציבורי, ואיך Private Resolver מתקן" },
      body: {
        en: `<p>You built a Private Endpoint for <code>stbankprod.blob.core.windows.net</code> (see <code>iso-5-private-access</code> for the basics). Inside Azure, the public name CNAMEs to <code>stbankprod.privatelink.blob.core.windows.net</code>, which the <strong>Private DNS zone</strong> linked to the VNet answers with <code>10.20.4.5</code>. On-prem DNS servers can't see that zone: it exists only for linked VNets, and the Azure resolver behind it, <strong>168.63.129.16</strong>, answers only traffic that originates inside Azure. Over ER or VPN that IP is unreachable. So on-prem follows the public CNAME chain, gets a public IP, and the traffic goes to the Internet or hits the storage firewall.</p>
<p><strong>Azure DNS Private Resolver</strong> fixes both directions without DNS VMs:</p>
<ul>
<li><strong>Inbound endpoint</strong>: a private IP in the hub (e.g. <code>10.0.250.4</code>). On-prem DNS adds <strong>conditional forwarders</strong> for <code>blob.core.windows.net</code> (or the <code>privatelink.*</code> zones), <code>vault.azure.net</code>, <code>database.windows.net</code> and your private zones, pointing to that IP. Forward the <em>public</em> zone, not only <code>privatelink.*</code>, because clients query the public name first.</li>
<li><strong>Outbound endpoint + forwarding ruleset</strong>: rules like <code>corp.bank.local.</code> to <code>10.1.1.10, 10.2.1.10</code> (on-prem DCs). Link the ruleset to the hub and to spokes. Leave the VNets on Azure-provided DNS; don't point them at the inbound endpoint.</li>
<li>Each endpoint needs its own dedicated subnet, /28 to /24, delegated to <code>Microsoft.Network/dnsResolvers</code>. Limits: 10,000 QPS per endpoint, 1,000 rules per ruleset, 5 inbound endpoints per resolver. One resolver per VNet, same region.</li>
</ul>
<pre># from an on-prem server, BEFORE the conditional forwarder
C:\&gt; nslookup stbankprod.blob.core.windows.net
Non-authoritative answer:
Name:    blob.tlv21prdstr05a.store.core.windows.net
Address: 20.60.x.x                 # public: wrong path
Aliases: stbankprod.blob.core.windows.net
         stbankprod.privatelink.blob.core.windows.net

# AFTER: forwarder blob.core.windows.net -&gt; 10.0.250.4 (inbound endpoint)
C:\&gt; nslookup stbankprod.blob.core.windows.net
Name:    stbankprod.privatelink.blob.core.windows.net
Address: 10.20.4.5                 # private endpoint: goes over ER
Aliases: stbankprod.blob.core.windows.net</pre>
<blockquote>⚠️ Production tip: put a resolver (inbound + outbound) in each hub region and list both inbound IPs in every on-prem forwarder, so a region outage doesn't break name resolution in the other one. And don't create a wildcard rule (<code>.</code>) that sends all Azure DNS to on-prem from a VNet with an ER gateway; it can break the gateway's management connectivity.</blockquote>`,
        he: `<p>בנית Private Endpoint ל-<code>stbankprod.blob.core.windows.net</code> (את הבסיס תמצא ב-<code>iso-5-private-access</code>). בתוך Azure, השם הציבורי עושה CNAME ל-<code>stbankprod.privatelink.blob.core.windows.net</code>, וה-<strong>Private DNS zone</strong> שמקושר ל-VNet עונה עליו עם <code>10.20.4.5</code>. שרתי ה-DNS של ה-on-prem לא רואים את ה-zone הזה: הוא קיים רק ל-VNets מקושרים, וה-resolver של Azure שמאחוריו, <strong>168.63.129.16</strong>, עונה רק לתעבורה שמתחילה בתוך Azure. על ER או VPN ה-IP הזה לא נגיש. אז ה-on-prem הולך אחרי שרשרת ה-CNAME הציבורית, מקבל IP ציבורי, והתעבורה יוצאת לאינטרנט או נחסמת ב-firewall של ה-storage.</p>
<p><strong>Azure DNS Private Resolver</strong> מתקן את שני הכיוונים בלי VMs של DNS:</p>
<ul>
<li><strong>Inbound endpoint</strong>: IP פרטי ב-hub (למשל <code>10.0.250.4</code>). ב-DNS של ה-on-prem מוסיפים <strong>conditional forwarders</strong> ל-<code>blob.core.windows.net</code> (או ל-zones של <code>privatelink.*</code>), ל-<code>vault.azure.net</code>, ל-<code>database.windows.net</code> ול-zones הפרטיים שלך, שמצביעים על ה-IP הזה. מעבירים את ה-zone ה<em>ציבורי</em>, לא רק את <code>privatelink.*</code>, כי ה-clients שואלים קודם על השם הציבורי.</li>
<li><strong>Outbound endpoint ו-forwarding ruleset</strong>: כללים כמו <code>corp.bank.local.</code> אל <code>10.1.1.10, 10.2.1.10</code> (ה-DCs של ה-on-prem). מקשרים את ה-ruleset ל-hub ול-spokes. משאירים את ה-VNets על ה-DNS של Azure; לא מפנים אותם ל-inbound endpoint.</li>
<li>לכל endpoint צריך subnet ייעודי משלו, בגודל /28 עד /24, עם delegation ל-<code>Microsoft.Network/dnsResolvers</code>. מגבלות: 10,000 QPS לכל endpoint, 1,000 כללים לכל ruleset, 5 inbound endpoints לכל resolver. Resolver אחד לכל VNet, באותו region.</li>
</ul>
<pre># from an on-prem server, BEFORE the conditional forwarder
C:\&gt; nslookup stbankprod.blob.core.windows.net
Non-authoritative answer:
Name:    blob.tlv21prdstr05a.store.core.windows.net
Address: 20.60.x.x                 # public: wrong path
Aliases: stbankprod.blob.core.windows.net
         stbankprod.privatelink.blob.core.windows.net

# AFTER: forwarder blob.core.windows.net -&gt; 10.0.250.4 (inbound endpoint)
C:\&gt; nslookup stbankprod.blob.core.windows.net
Name:    stbankprod.privatelink.blob.core.windows.net
Address: 10.20.4.5                 # private endpoint: goes over ER
Aliases: stbankprod.blob.core.windows.net</pre>
<blockquote>⚠️ טיפ לפרודקשן: שים resolver (inbound ו-outbound) בכל hub region ורשום את שני ה-IPs של ה-inbound בכל forwarder ב-on-prem, כדי שנפילה של region לא תשבור פענוח שמות ב-region השני. ואל תיצור כלל wildcard (<code>.</code>) ששולח את כל ה-DNS של Azure ל-on-prem מ-VNet שיש בו ER gateway; זה יכול לשבור את ה-connectivity הניהולי של ה-gateway.</blockquote>`
      }
    },
    {
      h: { en: "Production example: a bank with two datacenters", he: "דוגמה מפרודקשן: בנק עם שני datacenters" },
      body: {
        en: `<p>An Israeli bank: DC-North and DC-South, about 3,500 on-prem prefixes, workloads in <strong>Israel Central</strong> with DR in <strong>West Europe</strong>. Regulator wants no single point of failure and encryption in transit.</p>
<ul>
<li><strong>Two ExpressRoute Direct port pairs</strong>: one at the <em>Tel Aviv</em> peering location (DC-North cross-connect), one at <em>Tel Aviv2</em> (DC-South). One 10 Gbps circuit carved on each. Each circuit: both BGP sessions up, MACsec GcmAes256 on the ports.</li>
<li><strong>Premium on both circuits</strong>: the West Europe hub lives in a different geopolitical region than Tel Aviv, so linking it needs Premium. Premium also lifts the limit to 10,000 routes; with 3,500 prefixes and growth, 4,000 was too close.</li>
<li><strong>Hub per region</strong>, each with an <strong>ErGw3AZ</strong> (10 Gbps, FastPath to the hub, 9,500 learned routes) connected to <em>both</em> circuits, plus a <strong>VpnGw3AZ</strong> active-active with 4 tunnels to both DCs as the last-resort path. Azure Firewall in each hub, UDRs on spokes and on <code>GatewaySubnet</code>.</li>
<li><strong>Routing</strong>: identical prefixes over both circuits and the VPN; the Israel Central hub prefers the Tel Aviv circuit (routing weight), the DCs set local-pref ER &gt; VPN. Summarized Azure prefixes (<code>10.64.0.0/12</code> per region) keep advertisements well under 1,000.</li>
<li><strong>DNS</strong>: a Private Resolver per hub, on-prem AD DNS forwarding the PaaS zones to both inbound IPs, rulesets sending <code>bank.local</code> to DCs in both datacenters.</li>
<li><strong>Global Reach</strong> was considered for DC-to-DC traffic over Microsoft, but the bank already owns a dark-fiber link between the DCs, so it's off.</li>
</ul>
<p>Failure drills every quarter: shut one BGP session, one circuit, one port pair, then all ER (VPN must carry critical flows at about 2 Gbps per tunnel), and check that DNS still resolves from both DCs.</p>`,
        he: `<p>בנק ישראלי: DC-North ו-DC-South, בערך 3,500 prefixes ב-on-prem, workloads ב-<strong>Israel Central</strong> ו-DR ב-<strong>West Europe</strong>. הרגולטור דורש שלא תהיה נקודת כשל יחידה ושתהיה הצפנה בתעבורה.</p>
<ul>
<li><strong>שני זוגות פורטים של ExpressRoute Direct</strong>: אחד ב-peering location של <em>Tel Aviv</em> (cross-connect מ-DC-North), ואחד ב-<em>Tel Aviv2</em> (מ-DC-South). על כל אחד נחתך circuit של 10 Gbps. בכל circuit שני ה-BGP sessions למעלה, ו-MACsec עם GcmAes256 על הפורטים.</li>
<li><strong>Premium על שני ה-circuits</strong>: ה-hub ב-West Europe נמצא באזור גיאופוליטי אחר מתל אביב, אז כדי לקשר אותו צריך Premium. Premium גם מעלה את המגבלה ל-10,000 routes; עם 3,500 prefixes וגדילה, 4,000 היה קרוב מדי.</li>
<li><strong>Hub לכל region</strong>, ובכל אחד <strong>ErGw3AZ</strong> (10 Gbps, FastPath ל-hub, 9,500 routes נלמדים) שמחובר ל<em>שני</em> ה-circuits, ועוד <strong>VpnGw3AZ</strong> במצב active-active עם 4 tunnels לשני ה-DCs כנתיב אחרון. Azure Firewall בכל hub, ו-UDRs על ה-spokes ועל ה-<code>GatewaySubnet</code>.</li>
<li><strong>Routing</strong>: אותם prefixes בדיוק על שני ה-circuits ועל ה-VPN; ה-hub ב-Israel Central מעדיף את ה-circuit של תל אביב (routing weight), וב-DCs מגדירים local-pref גבוה יותר ל-ER מאשר ל-VPN. Prefixes מסוכמים של Azure (<code>10.64.0.0/12</code> לכל region) שומרים את ההכרזות הרבה מתחת ל-1,000.</li>
<li><strong>DNS</strong>: Private Resolver בכל hub, ה-DNS של ה-AD ב-on-prem מעביר את ה-zones של ה-PaaS לשני ה-IPs של ה-inbound, ו-rulesets ששולחים את <code>bank.local</code> ל-DCs בשני ה-datacenters.</li>
<li>שקלו <strong>Global Reach</strong> לתעבורה בין ה-DCs דרך Microsoft, אבל לבנק כבר יש סיב ייעודי בין ה-DCs, אז זה כבוי.</li>
</ul>
<p>תרגילי כשל כל רבעון: מורידים BGP session אחד, circuit אחד, זוג פורטים אחד, ואז את כל ה-ER (ה-VPN חייב לשאת את ה-flows הקריטיים בבערך 2 Gbps לכל tunnel), ובודקים שה-DNS עדיין נפתר משני ה-DCs.</p>`
      }
    },
    {
      h: { en: "Azure Arc and Azure Local: managing on-prem from Azure", he: "Azure Arc ו-Azure Local: לנהל את ה-on-prem מתוך Azure" },
      body: {
        en: `<p>Everything above moves <em>packets</em>. Arc and Azure Local move <em>management</em>.</p>
<ul>
<li><strong>Azure Arc-enabled servers</strong>: install the Connected Machine agent (<code>azcmagent</code>) on a Windows/Linux server in your DC (or in another cloud). It gets an Azure resource ID, so you apply Azure Policy, Defender for Cloud, Update Manager, Monitor agents, RBAC and tags as if it were a VM. The agent only makes <strong>outbound HTTPS (443)</strong> calls; no inbound ports, and it can go through a proxy or Arc Private Link Scope.</li>
<li><strong>Azure Arc-enabled Kubernetes</strong>: agents in the <code>azure-arc</code> namespace connect any CNCF cluster (OpenShift, Rancher, kubeadm) to Azure for GitOps (Flux), Policy, Defender and Monitor, again outbound only.</li>
<li><strong>Azure Local</strong> (formerly Azure Stack HCI): Microsoft's hyperconverged stack on validated hardware in your DC: Hyper-V, Storage Spaces Direct, and VMs and AKS clusters you deploy from the Azure portal through Arc. Billed as an Azure subscription per physical core.</li>
</ul>
<p><strong>What it is not:</strong> Arc is not a network link (you still need ER/VPN for app traffic), not a migration tool, and not a way to run Azure PaaS on your servers. Azure Local is not "Azure region in a box"; it runs your VMs and containers, not Cosmos DB. If the link to Azure is lost, workloads keep running; you lose management and billing sync until it's back (Azure Local must sync at least every 30 days).</p>`,
        he: `<p>כל מה שלמעלה מזיז <em>חבילות</em>. Arc ו-Azure Local מזיזים <em>ניהול</em>.</p>
<ul>
<li><strong>Azure Arc-enabled servers</strong>: מתקינים את ה-Connected Machine agent (<code>azcmagent</code>) על שרת Windows/Linux ב-DC שלך (או בענן אחר). הוא מקבל resource ID של Azure, ואז מפעילים עליו Azure Policy, Defender for Cloud, Update Manager, agents של Monitor, RBAC ו-tags כאילו הוא VM. ה-agent יוצא רק ב-<strong>HTTPS יוצא (443)</strong>; אין פורטים נכנסים, והוא יכול לעבור דרך proxy או דרך Arc Private Link Scope.</li>
<li><strong>Azure Arc-enabled Kubernetes</strong>: agents ב-namespace בשם <code>azure-arc</code> מחברים כל cluster של CNCF (OpenShift, Rancher, kubeadm) ל-Azure בשביל GitOps (Flux), Policy, Defender ו-Monitor, שוב רק בתעבורה יוצאת.</li>
<li><strong>Azure Local</strong> (לשעבר Azure Stack HCI): ה-stack ההיפר-מתכנס של Microsoft על חומרה מאושרת ב-DC שלך: Hyper-V, Storage Spaces Direct, ו-VMs ו-clusters של AKS שאתה פורס מה-portal של Azure דרך Arc. החיוב הוא כ-subscription של Azure לפי ליבה פיזית.</li>
</ul>
<p><strong>מה זה לא:</strong> Arc הוא לא קו רשת (עדיין צריך ER או VPN לתעבורת האפליקציה), לא כלי מיגרציה, ולא דרך להריץ PaaS של Azure על השרתים שלך. Azure Local הוא לא "region של Azure בקופסה"; הוא מריץ את ה-VMs וה-containers שלך, לא Cosmos DB. אם הקשר ל-Azure נופל, ה-workloads ממשיכים לרוץ; מאבדים ניהול וסנכרון חיוב עד שהוא חוזר (Azure Local חייב לסנכרן לפחות פעם ב-30 יום).</p>`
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
