window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Infra metal: Layer 2 switching and data centers / bare metal
   ========================================================================= */

/* ------------------------------------------------------------------ L2 */
INFRA.lessons.push({
  id: "net-l2-switching",
  track: "networking",
  order: 60,
  icon: "🔀",
  level: 2,
  minutes: 16,
  title: { en: "Layer 2: Switches, VLANs & Bonding", he: "Layer 2: switches, VLANs ו-bonding" },
  tldr: {
    en: "A switch learns which MAC lives behind which port and floods everything it doesn't know; VLANs cut one physical network into separate broadcast domains, STP keeps redundant cables from turning into an infinite broadcast loop, and bonding/LACP turns two NICs into one link that survives a cable or switch failure.",
    he: "switch לומד איזה MAC יושב מאחורי איזה port ומציף כל מה שהוא לא מכיר; VLANs חותכים רשת פיזית אחת לכמה broadcast domains נפרדים, STP מונע מכבלים כפולים להפוך ללולאת broadcast אינסופית, ו-bonding עם LACP הופך שני כרטיסי רשת ל-link אחד ששורד נפילה של כבל או של switch."
  },
  intro: {
    en: `<p>Somebody tidies a meeting room, finds a loose network cable and helpfully plugs both ends into the wall. A minute later the whole floor is offline: phones, printers, even the switches themselves don't answer. No server crashed and nobody changed a configuration.</p>
<p>To understand how one cable can do that, you need the layer below IP, the one that cloud engineers rarely see. We'll follow a frame through a switch, split a network with VLANs, stop loops, join two network cards into one, and finish with what the cloud keeps of all this and what it throws away. By the end you'll be able to explain that outage, and read the state of a bond or a neighbor table on a Linux server.</p>`,
    he: `<p>מישהו מסדר חדר ישיבות, מוצא כבל רשת משוחרר, ומתוך רצון לעזור מחבר את שני הקצוות שלו לקיר. דקה אחר כך כל הקומה מנותקת: הטלפונים, המדפסות, ואפילו ה-switches עצמם לא עונים. שום שרת לא קרס, ואף אחד לא שינה קונפיגורציה.</p>
<p>כדי להבין איך כבל אחד עושה את זה, צריך להכיר את השכבה שמתחת ל-IP, זו שמהנדסי ענן כמעט לא רואים. נעקוב אחרי frame שעובר ב-switch, נחלק רשת בעזרת VLANs, נעצור לולאות, נחבר שני כרטיסי רשת לאחד, ונסיים במה שהענן שומר מכל זה ובמה שהוא זורק. בסוף תוכל להסביר את התקלה הזאת, וגם לקרוא את המצב של bond או של טבלת השכנים בשרת Linux.</p>`
  },
  analogy: {
    en: "A switch is a mail clerk in an office building who has never seen a directory. When a letter arrives from Dana on floor 3, he writes down 'Dana = floor 3'. When a letter arrives for someone he has not met yet, he photocopies it and slips it under every door. VLANs are separate companies renting floors in the same building: the clerk never carries mail between them. A network loop is two clerks forwarding photocopies to each other forever, until the mailroom is buried in paper and nobody gets anything.",
    he: "switch הוא פקיד דואר בבניין משרדים שמעולם לא ראה ספר טלפונים. כשמגיע מכתב מדנה בקומה 3, הוא רושם 'דנה = קומה 3'. כשמגיע מכתב למישהו שהוא עוד לא פגש, הוא מצלם אותו ומחליק עותק מתחת לכל דלת. VLANs הם חברות נפרדות ששוכרות קומות באותו בניין: הפקיד אף פעם לא מעביר דואר ביניהן. לולאה ברשת היא שני פקידים שמעבירים צילומים אחד לשני בלי סוף, עד שחדר הדואר קבור בנייר ואף אחד לא מקבל כלום."
  },
  sections: [
    {
      h: { en: "How a switch learns who is where", he: "איך switch לומד מי נמצא איפה" },
      body: {
        en: `<p>Layer 2 moves <strong>Ethernet frames</strong> inside one network segment. Everything above it (IP, TCP, HTTP) travels inside the frame's payload. Here is the whole frame; look at the first two fields, the destination and source addresses, because they are all a switch needs:</p>
<pre>| dst MAC 6B | src MAC 6B | [802.1Q tag 4B] | EtherType 2B | payload 46-1500B | FCS 4B |
                            TPID 0x8100 + PCP(3b) DEI(1b) VID(12b)       0x0800=IPv4 0x0806=ARP 0x86DD=IPv6</pre>
<p>A frame is 64 to 1518 bytes (1522 with a VLAN tag). On the wire it also costs 8 bytes of preamble and a 12-byte gap before the next frame.</p>
<p>The addresses are <strong>MAC addresses</strong>, 48 bits each. The first 24 bits identify the vendor (the OUI, for example <code>3c:fd:fe</code> is Intel). Two bits in the first byte have a special meaning. The lowest one marks multicast, which is why <code>01:00:5e:...</code> is IPv4 multicast and <code>ff:ff:ff:ff:ff:ff</code> is broadcast. The next one means "locally administered", as in <code>02:42:...</code>, a MAC that Docker made up.</p>
<p>Nobody tells a switch which machine is on which port. It builds its <strong>MAC table</strong> (also called the CAM table) by watching the <em>source</em> address of every frame that passes:</p>
<ol>
<li>A frame arrives on port 7 from <code>aa:aa</code>. The switch records <code>aa:aa → port 7, VLAN 20</code> and starts an aging timer, 300 seconds by default.</li>
<li>It looks up the <em>destination</em>. If the address is known, the frame goes out of that one port only.</li>
<li>If it's an unknown unicast, a broadcast, or a multicast (without IGMP snooping), the switch <strong>floods</strong> it: it sends the frame to every port in the VLAN except the one it came in on.</li>
</ol>
<p>This is what the table looks like on a real switch. Each line ties a MAC to a port, and <code>DYNAMIC</code> means the switch learned it by itself:</p>
<pre>sw1# show mac address-table vlan 20
Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
  20    3cfd.feaa.bb01    DYNAMIC     Te1/0/1
  20    0050.56a1.2b3c    DYNAMIC     Gi1/0/12
  20    001c.7311.2233    STATIC      CPU</pre>
<p>The table has a fixed size: 16K entries on a cheap access switch, 256K or more on a datacenter leaf. That limit can be attacked. If someone fills the table with fake source MACs (<code>macof</code> sends about 150,000 per minute), the switch no longer knows where anybody is, so it floods everything like an old hub, and the attacker sees the traffic. <strong>Port security</strong>, a limit on the number of MACs per port, stops that.</p>
<blockquote>💡 Real world: a switch is "transparent", hosts never talk to it. So when a machine moves (a live migration of a VM, for example), the old entry stays wrong until the machine sends a frame or the entry ages out. That's why hypervisors send a gratuitous ARP or RARP right after a migration.</blockquote>
<p>Remember rule 3, flooding, because it returns in the outage. First there's a gap to close: applications know IP addresses, and the frame needs a MAC. Who translates?</p>`,
        he: `<p>Layer 2 מעביר <strong>Ethernet frames</strong> בתוך segment אחד של הרשת. כל מה שמעליו (IP, TCP, HTTP) נוסע בתוך ה-payload של ה-frame. הנה ה-frame כולו. שים לב לשני השדות הראשונים, כתובת היעד וכתובת המקור, כי זה כל מה ש-switch צריך:</p>
<pre>| dst MAC 6B | src MAC 6B | [802.1Q tag 4B] | EtherType 2B | payload 46-1500B | FCS 4B |
                            TPID 0x8100 + PCP(3b) DEI(1b) VID(12b)       0x0800=IPv4 0x0806=ARP 0x86DD=IPv6</pre>
<p>גודל frame הוא בין 64 ל-1518 בתים (1522 עם VLAN tag). על החוט הוא עולה עוד 8 בתים של preamble, ורווח של 12 בתים לפני ה-frame הבא.</p>
<p>הכתובות הן <strong>כתובות MAC</strong>, כל אחת 48 ביט. 24 הביטים הראשונים מזהים את היצרן (ה-OUI, למשל <code>3c:fd:fe</code> הוא Intel). לשני ביטים בבית הראשון יש משמעות מיוחדת. הביט הנמוך מסמן multicast, ולכן <code>01:00:5e:...</code> הוא multicast של IPv4 והכתובת <code>ff:ff:ff:ff:ff:ff</code> היא broadcast. הביט שאחריו אומר "מנוהל מקומית", כמו ב-<code>02:42:...</code>, כתובת ש-Docker המציא.</p>
<p>אף אחד לא מספר ל-switch איזה מחשב נמצא על איזה port. הוא בונה את <strong>טבלת ה-MAC</strong> (נקראת גם CAM table) מתוך כתובת <em>המקור</em> של כל frame שעובר בו:</p>
<ol>
<li>מגיע frame ל-port 7 מהכתובת <code>aa:aa</code>. ה-switch רושם <code>aa:aa → port 7, VLAN 20</code> ומפעיל aging timer, כברירת מחדל 300 שניות.</li>
<li>הוא מחפש את כתובת <em>היעד</em>. אם היא מוכרת, ה-frame יוצא רק מה-port הזה.</li>
<li>אם זה unicast לא מוכר, broadcast, או multicast (בלי IGMP snooping), ה-switch עושה <strong>flood</strong>: הוא שולח את ה-frame לכל ה-ports ב-VLAN חוץ מזה שממנו הגיע.</li>
</ol>
<p>ככה הטבלה נראית ב-switch אמיתי. כל שורה קושרת MAC ל-port, והמילה <code>DYNAMIC</code> אומרת שה-switch למד את הרשומה בעצמו:</p>
<pre>sw1# show mac address-table vlan 20
Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
  20    3cfd.feaa.bb01    DYNAMIC     Te1/0/1
  20    0050.56a1.2b3c    DYNAMIC     Gi1/0/12
  20    001c.7311.2233    STATIC      CPU</pre>
<p>גודל הטבלה קבוע: 16K רשומות ב-access switch זול, ו-256K או יותר ב-leaf של datacenter. את המגבלה הזאת אפשר לתקוף. אם מישהו ממלא את הטבלה בכתובות מקור מזויפות (<code>macof</code> שולח בערך 150,000 בדקה), ה-switch כבר לא יודע איפה נמצא מי, ולכן הוא מציף הכול כמו hub ישן, והתוקף רואה את התעבורה. <strong>Port security</strong>, כלומר הגבלה על מספר כתובות ה-MAC לכל port, עוצר את זה.</p>
<blockquote>💡 מהשטח: switch הוא "שקוף", המחשבים אף פעם לא מדברים איתו. לכן כשמחשב זז (למשל live migration של VM), הרשומה הישנה נשארת שגויה עד שהמחשב שולח frame או עד שפג התוקף שלה. בגלל זה hypervisors שולחים gratuitous ARP או RARP מיד אחרי migration.</blockquote>
<p>זכור את כלל 3, ה-flood, כי הוא יחזור בתקלה. לפני כן יש פער שצריך לסגור: אפליקציות מכירות כתובות IP, ואילו ה-frame צריך MAC. מי מתרגם?</p>`
      }
    },
    {
      h: { en: "From IP to MAC: ARP", he: "מ-IP ל-MAC: ככה עובד ARP" },
      body: {
        en: `<p>IP says "send to 10.0.0.1", and Ethernet needs a MAC. <strong>ARP</strong> connects the two. The machine broadcasts a question, <em>"who-has 10.0.0.1? tell 10.0.0.23"</em>, and the owner of the address answers with a unicast reply.</p>
<p>Because the question is a broadcast, every host in the VLAN receives it and has to process it. That group of hosts is called the <strong>broadcast domain</strong>, and this shared work is the real reason big flat networks hurt.</p>
<p>Linux keeps the answers in a neighbor table. Look at the state at the end of each line in the first command:</p>
<pre>$ ip neigh
10.0.0.1 dev eth0 lladdr 52:54:00:12:34:56 REACHABLE
10.0.0.44 dev eth0 lladdr 3c:fd:fe:aa:bb:07 STALE
10.0.0.99 dev eth0  FAILED

$ arp -n
Address        HWtype  HWaddress           Flags Mask   Iface
10.0.0.1       ether   52:54:00:12:34:56   C            eth0</pre>
<p><code>REACHABLE</code> means the address was confirmed in the last 30 seconds or so (<code>base_reachable_time_ms</code>). <code>STALE</code> is still used, and will be verified again on the next send. <code>FAILED</code> or <code>INCOMPLETE</code> means nobody answered: the host is down, it's in another VLAN, or a firewall eats the ARP.</p>
<p>The table has a limit here too. By default Linux keeps at most <code>gc_thresh3</code> = 1024 entries. A server on a big flat network, or a Kubernetes node that talks to thousands of Pods, will log <code>neighbour: arp_cache: neighbor table overflow!</code>. The fix is to raise <code>net.ipv4.neigh.default.gc_thresh1/2/3</code>.</p>
<p>ARP can also be sent without a question. <strong>Gratuitous ARP (GARP)</strong> announces "10.0.0.100 is at <em>my</em> MAC". This is how a virtual IP moves from a dead server to a live one. keepalived (VRRP), Pacemaker, MetalLB in L2 mode and VM migration all send it, so that switches update their MAC table and neighbors update their ARP cache within milliseconds. You can send one yourself:</p>
<pre>arping -U -c 3 -I eth0 10.0.0.100      # unsolicited (gratuitous) ARP for a VIP</pre>
<p>The weak point is what happens when everybody asks at once. A loop, a badly configured scanner, or 2,000 hosts rebooting together after a power event create an <strong>ARP storm</strong>. A switch handles ARP for its own VLAN interfaces (SVIs) in software, so its CPU spikes and its control-plane protocols start to time out. What helps is smaller VLANs (a /24 per rack, not a /16 per DC), <strong>CoPP</strong> (control-plane policing) and storm-control.</p>
<blockquote>⚠️ Production tip: watch two timers that don't match. A Cisco router keeps an ARP entry for 4 hours, and a switch forgets a MAC after 5 minutes. With asymmetric routing the router keeps sending to a MAC that the switch has forgotten, so every one of those frames is <em>unknown unicast</em> and is flooded to the whole VLAN. Align the timers.</blockquote>
<p>Two of the fixes above say "smaller broadcast domain". You don't have to buy more switches for that.</p>`,
        he: `<p>IP אומר "שלח ל-10.0.0.1", ו-Ethernet צריך MAC. <strong>ARP</strong> מחבר בין השניים. המחשב שולח שאלה ב-broadcast, <em>"who-has 10.0.0.1? tell 10.0.0.23"</em>, ובעל הכתובת עונה ב-unicast.</p>
<p>מכיוון שהשאלה היא broadcast, כל מחשב ב-VLAN מקבל אותה וחייב לעבד אותה. לקבוצת המחשבים הזאת קוראים <strong>broadcast domain</strong>, והעבודה המשותפת הזאת היא הסיבה האמיתית לכך שרשתות שטוחות וגדולות כואבות.</p>
<p>Linux שומר את התשובות בטבלת שכנים. שים לב למצב שבסוף כל שורה בפקודה הראשונה:</p>
<pre>$ ip neigh
10.0.0.1 dev eth0 lladdr 52:54:00:12:34:56 REACHABLE
10.0.0.44 dev eth0 lladdr 3c:fd:fe:aa:bb:07 STALE
10.0.0.99 dev eth0  FAILED

$ arp -n
Address        HWtype  HWaddress           Flags Mask   Iface
10.0.0.1       ether   52:54:00:12:34:56   C            eth0</pre>
<p>המצב <code>REACHABLE</code> אומר שהכתובת אומתה ב-30 השניות האחרונות בערך (<code>base_reachable_time_ms</code>). רשומה במצב <code>STALE</code> עדיין בשימוש, ותאומת שוב בשליחה הבאה. <code>FAILED</code> או <code>INCOMPLETE</code> אומרים שאף אחד לא ענה: המחשב למטה, הוא נמצא ב-VLAN אחר, או ש-firewall בולע את ה-ARP.</p>
<p>גם לטבלה הזאת יש מגבלה. כברירת מחדל Linux מחזיק לכל היותר <code>gc_thresh3</code> = 1024 רשומות. שרת ברשת שטוחה גדולה, או node של Kubernetes שמדבר עם אלפי Pods, יכתוב ללוג <code>neighbour: arp_cache: neighbor table overflow!</code>. הפתרון הוא להעלות את <code>net.ipv4.neigh.default.gc_thresh1/2/3</code>.</p>
<p>אפשר לשלוח ARP גם בלי ששאלו. <strong>Gratuitous ARP (GARP)</strong> מכריז "10.0.0.100 נמצא ב-MAC <em>שלי</em>". ככה virtual IP עובר משרת מת לשרת חי. keepalived (עם VRRP), Pacemaker, MetalLB במצב L2 וגם migration של VM שולחים אותו, כדי שה-switches יעדכנו את טבלת ה-MAC והשכנים יעדכנו את ה-ARP cache תוך מילישניות. אפשר לשלוח אחד כזה גם ידנית:</p>
<pre>arping -U -c 3 -I eth0 10.0.0.100      # unsolicited (gratuitous) ARP for a VIP</pre>
<p>נקודת התורפה היא הרגע שבו כולם שואלים ביחד. לולאה, סורק שהוגדר לא נכון, או 2,000 שרתים שעולים יחד אחרי הפסקת חשמל יוצרים <strong>ARP storm</strong>. ה-switch מטפל בתוכנה ב-ARP של ממשקי ה-VLAN שלו (ה-SVIs), ולכן ה-CPU שלו קופץ ופרוטוקולי ה-control plane מתחילים לקבל timeout. מה שעוזר: VLANs קטנים יותר (/24 לכל rack ולא /16 לכל ה-DC), <strong>CoPP</strong> (control-plane policing) וגם storm-control.</p>
<blockquote>⚠️ טיפ לפרודקשן: שים לב לשני טיימרים שלא תואמים. router של Cisco שומר רשומת ARP למשך 4 שעות, ו-switch שוכח MAC אחרי 5 דקות. כשיש asymmetric routing, ה-router ממשיך לשלוח ל-MAC שה-switch כבר שכח, ולכן כל frame כזה הוא <em>unknown unicast</em> ומוצף לכל ה-VLAN. יישר את הטיימרים.</blockquote>
<p>כמה מהפתרונות כאן מסתכמים ב"broadcast domain קטן יותר". בשביל זה לא חייבים לקנות עוד switches.</p>`
      }
    },
    {
      h: { en: "VLANs: several switches in one box", he: "VLANs: כמה switches בקופסה אחת" },
      body: {
        en: `<p>A <strong>VLAN</strong> makes one physical switch behave like several separate ones. Each frame belongs to a VLAN, and a flood never leaves it. The VLAN number is the 12-bit VID in the 802.1Q tag you saw in the frame, which gives 4094 usable VLANs (0 and 4095 are reserved). Traffic between VLANs has to go through a router or an L3 switch, and that's exactly where you can put ACLs or a firewall.</p>
<p>The tag isn't always on the wire. It depends on the type of the port:</p>
<table>
<tr><th>Port type</th><th>Frames on the wire</th><th>Used for</th></tr>
<tr><td><strong>Access</strong></td><td>Untagged; the switch adds/strips the tag internally</td><td>One server NIC, a printer, a laptop</td></tr>
<tr><td><strong>Trunk</strong></td><td>Tagged with 802.1Q, many VLANs on one cable</td><td>Switch-to-switch, hypervisors, k8s nodes with VLAN subinterfaces</td></tr>
<tr><td><strong>Native VLAN</strong> (on a trunk)</td><td>The one VLAN sent untagged (default VLAN 1)</td><td>Legacy; should be an unused "black hole" VLAN</td></tr>
</table>
<p>So a server usually sits on an access port and knows nothing about VLANs, while a trunk carries many of them over one cable. Here are both on a Cisco switch. The first port serves one web server in VLAN 20, the second one connects a hypervisor that needs three VLANs:</p>
<pre>interface GigabitEthernet1/0/10
 description web-07 eth0
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
 spanning-tree bpduguard enable
!
interface TenGigabitEthernet1/1/1
 description uplink to hv-03 (KVM)
 switchport mode trunk
 switchport trunk allowed vlan 20,30,40
 switchport trunk native vlan 999</pre>
<p>The two <code>spanning-tree</code> lines on the first port are protections we'll reach in the next section. The last line moves the native VLAN away from the default.</p>
<p>When a Linux machine sits on the other side of a trunk, each VLAN appears there as a subinterface:</p>
<pre>ip link add link eth0 name eth0.30 type vlan id 30
ip addr add 10.30.0.5/24 dev eth0.30 &amp;&amp; ip link set eth0.30 up
ip -d link show eth0.30      # ... vlan protocol 802.1Q id 30 &lt;REORDER_HDR&gt;</pre>
<p>From here on, <code>eth0.30</code> is an ordinary interface with its own address, and the kernel adds and removes tag 30.</p>
<blockquote>⚠️ Production tip: most VLAN trouble comes from the native VLAN. A <strong>native VLAN mismatch</strong> (99 on one side, 1 on the other) silently bridges two VLANs together. And with native VLAN 1, an attacker can <strong>double-tag</strong> a frame (outer tag 1, inner tag 30): the first switch strips the outer tag and forwards the frame into VLAN 30. Set an unused native VLAN, keep in <code>allowed vlan</code> only what's needed, and disable DTP (<code>switchport nonegotiate</code>).</blockquote>
<p>A VLAN limits how far a flood travels. It doesn't limit how long the flood lasts, and that's where our loose cable comes in.</p>`,
        he: `<p><strong>VLAN</strong> גורם ל-switch פיזי אחד להתנהג כמו כמה switches נפרדים. כל frame שייך ל-VLAN, ו-flood אף פעם לא יוצא ממנו. המספר של ה-VLAN הוא ה-VID, שדה של 12 ביט ב-tag של 802.1Q שראית ב-frame, והוא נותן 4094 VLANs שמישים (0 ו-4095 שמורים). תעבורה בין VLANs חייבת לעבור ב-router או ב-L3 switch, וזה בדיוק המקום לשים בו ACLs או firewall.</p>
<p>ה-tag לא תמיד נמצא על החוט. זה תלוי בסוג ה-port:</p>
<table>
<tr><th>סוג port</th><th>frames על החוט</th><th>שימוש</th></tr>
<tr><td><strong>Access</strong></td><td>בלי tag; ה-switch מוסיף ומוריד את ה-tag בפנים</td><td>כרטיס רשת של שרת, מדפסת, לפטופ</td></tr>
<tr><td><strong>Trunk</strong></td><td>עם tag של 802.1Q, הרבה VLANs על כבל אחד</td><td>switch ל-switch, hypervisors, nodes של k8s עם VLAN subinterfaces</td></tr>
<tr><td><strong>Native VLAN</strong> (על trunk)</td><td>ה-VLAN היחיד שנשלח בלי tag (ברירת מחדל VLAN 1)</td><td>legacy; צריך להיות VLAN "חור שחור" שלא בשימוש</td></tr>
</table>
<p>כלומר שרת יושב בדרך כלל על access port ולא יודע כלום על VLANs, ואילו trunk נושא הרבה VLANs על כבל אחד. הנה שניהם ב-switch של Cisco. ה-port הראשון משרת שרת web אחד ב-VLAN 20, והשני מחבר hypervisor שצריך שלושה VLANs:</p>
<pre>interface GigabitEthernet1/0/10
 description web-07 eth0
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
 spanning-tree bpduguard enable
!
interface TenGigabitEthernet1/1/1
 description uplink to hv-03 (KVM)
 switchport mode trunk
 switchport trunk allowed vlan 20,30,40
 switchport trunk native vlan 999</pre>
<p>שתי השורות של <code>spanning-tree</code> ב-port הראשון הן הגנות שנגיע אליהן בחלק הבא. השורה האחרונה מזיזה את ה-native VLAN מברירת המחדל.</p>
<p>כשבצד השני של ה-trunk יש מכונת Linux, כל VLAN מופיע אצלה בתור subinterface:</p>
<pre>ip link add link eth0 name eth0.30 type vlan id 30
ip addr add 10.30.0.5/24 dev eth0.30 &amp;&amp; ip link set eth0.30 up
ip -d link show eth0.30      # ... vlan protocol 802.1Q id 30 &lt;REORDER_HDR&gt;</pre>
<p>מכאן והלאה <code>eth0.30</code> הוא interface רגיל עם כתובת משלו, וה-kernel מוסיף ומוריד את tag 30.</p>
<blockquote>⚠️ טיפ לפרודקשן: רוב הצרות עם VLANs מגיעות מה-native VLAN. <strong>native VLAN mismatch</strong> (99 בצד אחד ו-1 בצד השני) מגשר בשקט בין שני VLANs. ועם native VLAN 1, תוקף יכול לעשות <strong>double-tag</strong> ל-frame (tag חיצוני 1, פנימי 30): ה-switch הראשון מוריד את ה-tag החיצוני ומעביר את ה-frame ישר ל-VLAN 30. הגדר native VLAN שלא בשימוש, השאר ב-<code>allowed vlan</code> רק את מה שצריך, וכבה את DTP (<code>switchport nonegotiate</code>).</blockquote>
<p>VLAN מגביל את המרחק שאליו flood מגיע. הוא לא מגביל את הזמן שהוא נמשך, וכאן נכנס לתמונה הכבל המשוחרר שלנו.</p>`
      }
    },
    {
      h: { en: "How one cable takes down a floor", he: "איך כבל אחד מפיל קומה שלמה" },
      body: {
        en: `<p>An IP packet carries a TTL, so a lost packet eventually dies. The Ethernet header has <strong>no TTL</strong>. Connect two switches with two cables, and one broadcast goes around forever. Worse, every switch floods it out of all its other ports, so the copies <em>multiply</em>.</p>
<p>Within seconds the links reach 100%. MAC tables flap, because the same source MAC appears on two ports thousands of times per second. The switch CPUs are pegged at 100%, and even the management interface can't be reached. That's a <strong>broadcast storm</strong>, and it's what happened in our meeting room: both ends of the cable went into the same network and closed a loop.</p>
<p>Redundant cables are still something we want, so the answer isn't to forbid them. The <strong>Spanning Tree Protocol</strong> (STP) lets you connect them and logically blocks the extra ones:</p>
<ol>
<li>The switches exchange small messages called <strong>BPDUs</strong> every 2 seconds and elect a <strong>root bridge</strong>. The lowest bridge ID wins, and it's made of a priority (default 32768) plus the MAC. If you leave this to chance, the oldest switch in the closet may become root, so set it explicitly on the core: <code>spanning-tree vlan 1-4094 root primary</code>, or priority 4096.</li>
<li>Every other switch picks its cheapest path to the root (in short mode a 10G link costs 2 and a 1G link costs 4). That port is its <strong>root port</strong>.</li>
<li>Each segment gets one <strong>designated port</strong>. Everything else is <strong>blocked</strong>: it keeps listening to BPDUs and is ready to take over.</li>
</ol>
<p>When a link fails, the tree has to be computed again, and the versions of the protocol differ mainly in how long that takes:</p>
<table>
<tr><th>Flavor</th><th>Convergence</th><th>Notes</th></tr>
<tr><td>STP 802.1D</td><td>30-50 s (max age 20 s + 2 × forward delay 15 s)</td><td>Why old networks "freeze for 50 s" after a link drop</td></tr>
<tr><td>RSTP 802.1w</td><td>Sub-second to ~6 s</td><td>Proposal/agreement handshake; the sane default</td></tr>
<tr><td>MSTP 802.1s / Rapid-PVST+</td><td>Like RSTP</td><td>Different trees per VLAN group, so both uplinks carry traffic</td></tr>
</table>
<p>For a new network that means RSTP or one of its relatives, never the original STP. But a tree between switches doesn't protect you from the person with the cable. That's the job of the settings on <em>edge ports</em>, the ones that face servers and people:</p>
<ul>
<li><strong>PortFast</strong> starts forwarding immediately instead of waiting 30 seconds, so servers get their DHCP answer on time.</li>
<li><strong>BPDU guard</strong> puts an edge port in <code>err-disabled</code> the moment it <em>receives</em> a BPDU, meaning that someone plugged in a switch or a looped cable. This is the single most important loop protection.</li>
<li><strong>Root guard</strong> goes on ports that face downstream switches, and <strong>storm-control</strong> drops broadcast above a limit, for example 1% of the link rate.</li>
<li>Never put <code>spanning-tree bpdufilter</code> on access ports "to stop log noise". It disables STP on that port.</li>
</ul>
<p>With BPDU guard on the meeting-room ports, the cable would have shut down a port or two and left the floor working.</p>
<blockquote>💡 Real world: modern datacenters avoid STP almost entirely. The fabric is routed (L3) down to the top-of-rack switch, and redundancy comes from ECMP and MLAG rather than from blocked links. STP survives in offices, at the edge and in older L2 datacenters, exactly where a stray cable shows up.</blockquote>
<p>STP pays for safety by leaving a cable idle. For a server with two network cards, we'd like to use both.</p>`,
        he: `<p>packet של IP נושא TTL, ולכן packet אבוד מת בסופו של דבר. ב-header של Ethernet <strong>אין TTL</strong>. חבר שני switches בשני כבלים, ו-broadcast אחד יסתובב לנצח. גרוע מזה: כל switch מציף אותו לכל שאר ה-ports, ולכן העותקים <em>מתרבים</em>.</p>
<p>תוך שניות ה-links מגיעים ל-100%. טבלאות ה-MAC קופצות מצד לצד, כי אותה כתובת מקור מופיעה על שני ports אלפי פעמים בשנייה. ה-CPU של ה-switches תקוע על 100%, ואפילו לממשק הניהול אי אפשר להגיע. זה <strong>broadcast storm</strong>, וזה מה שקרה בחדר הישיבות שלנו: שני קצות הכבל נכנסו לאותה רשת וסגרו לולאה.</p>
<p>ובכל זאת אנחנו רוצים כבלים כפולים, ולכן הפתרון הוא לא לאסור אותם. <strong>Spanning Tree Protocol</strong> (STP) מאפשר לחבר אותם, וחוסם לוגית את המיותרים:</p>
<ol>
<li>ה-switches מחליפים הודעות קטנות בשם <strong>BPDUs</strong> כל 2 שניות, ובוחרים <strong>root bridge</strong>. מנצח ה-bridge ID הנמוך ביותר, שמורכב מ-priority (ברירת מחדל 32768) ומה-MAC. אם תשאיר את זה למזל, ייתכן שה-switch הכי ישן בארון יהפוך ל-root, ולכן הגדר את זה במפורש על ה-core: <code>spanning-tree vlan 1-4094 root primary</code>, או priority 4096.</li>
<li>כל switch אחר בוחר את הדרך הזולה ביותר ל-root (במצב short, מחיר של link במהירות 10G הוא 2, ושל 1G הוא 4). ה-port הזה הוא ה-<strong>root port</strong> שלו.</li>
<li>כל segment מקבל <strong>designated port</strong> אחד. כל השאר <strong>חסומים</strong>: הם ממשיכים להקשיב ל-BPDUs ומוכנים להחליף.</li>
</ol>
<p>כש-link נופל צריך לחשב את העץ מחדש, והגרסאות של הפרוטוקול נבדלות בעיקר בזמן שזה לוקח:</p>
<table>
<tr><th>גרסה</th><th>זמן התכנסות</th><th>הערות</th></tr>
<tr><td>STP 802.1D</td><td>30-50 שניות (max age של 20 + פעמיים forward delay של 15)</td><td>זו הסיבה שרשתות ישנות "קופאות ל-50 שניות" אחרי נפילת link</td></tr>
<tr><td>RSTP 802.1w</td><td>פחות משנייה עד כ-6 שניות</td><td>handshake של proposal ו-agreement; ברירת המחדל השפויה</td></tr>
<tr><td>MSTP 802.1s או Rapid-PVST+</td><td>כמו RSTP</td><td>עץ שונה לכל קבוצת VLANs, כך ששני ה-uplinks נושאים תעבורה</td></tr>
</table>
<p>ברשת חדשה בוחרים אם כן RSTP או קרוב משפחה שלו, ולא את ה-STP המקורי. אבל עץ בין switches לא מגן מפני האדם עם הכבל. זה התפקיד של ההגדרות על <em>edge ports</em>, אלה שפונים לשרתים ולאנשים:</p>
<ul>
<li><strong>PortFast</strong> מתחיל להעביר תעבורה מיד במקום לחכות 30 שניות, ולכן השרתים מקבלים תשובת DHCP בזמן.</li>
<li><strong>BPDU guard</strong> מעביר edge port למצב <code>err-disabled</code> ברגע שהוא <em>מקבל</em> BPDU, כלומר כשמישהו חיבר switch או כבל בלולאה. זאת ההגנה הכי חשובה מפני לולאות.</li>
<li><strong>Root guard</strong> מגדירים על ports שפונים ל-switches שמתחת, ו-<strong>storm-control</strong> זורק broadcast מעל סף מסוים, למשל 1% מקצב ה-link.</li>
<li>לעולם אל תגדיר <code>spanning-tree bpdufilter</code> על access ports "כדי שהלוגים ישתקו". זה מכבה את STP על ה-port.</li>
</ul>
<p>עם BPDU guard על ה-ports של חדר הישיבות, הכבל היה מכבה port אחד או שניים, ושאר הקומה הייתה ממשיכה לעבוד.</p>
<blockquote>💡 מהשטח: datacenters מודרניים כמעט לא משתמשים ב-STP. ה-fabric עושה routing (L3) עד ה-switch שבראש ה-rack, והשרידות מגיעה מ-ECMP ומ-MLAG ולא מ-links חסומים. STP שורד במשרדים, בקצוות הרשת וב-datacenters ישנים של L2, בדיוק במקומות שבהם מופיע כבל תועה.</blockquote>
<p>STP משלם על הבטיחות בכבל שעומד בלי עבודה. בשרת עם שני כרטיסי רשת, היינו רוצים להשתמש בשניהם.</p>`
      }
    },
    {
      h: { en: "Two network cards, one link", he: "שני כרטיסי רשת, link אחד" },
      body: {
        en: `<p><strong>Bonding</strong> joins several NICs into one logical interface, <code>bond0</code>, for redundancy, bandwidth or both. Linux offers seven modes. The column to read first is the third one: does the switch have to cooperate?</p>
<table>
<tr><th>Mode</th><th>Name</th><th>Switch config?</th><th>Behavior</th></tr>
<tr><td>0</td><td>balance-rr</td><td>Yes (static LAG)</td><td>Round-robin per packet; reorders TCP - avoid</td></tr>
<tr><td>1</td><td>active-backup</td><td>No</td><td>One link active, failover on link loss; works across two unrelated switches</td></tr>
<tr><td>2</td><td>balance-xor</td><td>Yes (static LAG)</td><td>Hash picks the link</td></tr>
<tr><td>3</td><td>broadcast</td><td>Yes (static LAG)</td><td>Every frame on every link; niche</td></tr>
<tr><td>4</td><td>802.3ad (LACP)</td><td>Yes (LACP)</td><td>Negotiated, hash-balanced, detects misconnects - the datacenter default</td></tr>
<tr><td>5</td><td>balance-tlb</td><td>No</td><td>Outbound balanced, inbound on one link</td></tr>
<tr><td>6</td><td>balance-alb</td><td>No</td><td>tlb + inbound balancing by rewriting ARP replies</td></tr>
</table>
<p>In practice you choose between two. If you don't control the switch, take mode 1, which works anywhere. If you do, mode 4 with <strong>LACP</strong> (802.3ad, now 802.1AX) is the datacenter default, because both sides negotiate and notice a wrong connection.</p>
<p>LACP sends messages called LACPDUs every second (<code>lacp_rate fast</code>) or every 30 seconds (slow). After 3 missed ones the link is removed, so fast mode detects a dead peer in 3 seconds.</p>
<p>How is traffic divided between the links? A hash (<code>xmit_hash_policy layer3+4</code>, meaning IPs and ports) pins each flow to one member. So <strong>a single TCP stream never goes faster than one link</strong>: 2 × 25G gives 50G in total and 25G per flow. To survive the death of a whole switch, connect the two ports to two switches that run <strong>MLAG</strong> (Arista MLAG, Cisco vPC, Juniper MC-LAG) and pretend to be one LACP partner.</p>
<p>The kernel shows the state of all this in one file. While reading, look for the partner's MAC, the Aggregator ID of each member, and the failure counters:</p>
<pre>$ cat /proc/net/bonding/bond0
Bonding Mode: IEEE 802.3ad Dynamic link aggregation
Transmit Hash Policy: layer3+4 (1)
MII Status: up
MII Polling Interval (ms): 100
802.3ad info
LACP active: on
LACP rate: fast
Active Aggregator Info:
	Aggregator ID: 1
	Number of ports: 2
	Partner Mac Address: 00:1c:73:11:22:33

Slave Interface: ens1f0
MII Status: up
Speed: 25000 Mbps
Link Failure Count: 0
Aggregator ID: 1

Slave Interface: ens1f1
MII Status: up
Speed: 25000 Mbps
Link Failure Count: 3
Aggregator ID: 1</pre>
<p>The bond is up, but <code>ens1f1</code> has already lost its link 3 times. If that number keeps climbing, suspect the optic or the cable. There are two other red flags. <code>Partner Mac Address: 00:00:00:00:00:00</code> means the switch isn't speaking LACP, and members with <em>different</em> Aggregator IDs are probably cabled to two switches without MLAG. (You may also meet <strong>teaming</strong>, <code>teamd</code>, a userspace alternative. RHEL 9 deprecated it, so use bonding.)</p>
<p>One more setting must match on both sides, the <strong>MTU</strong>. The standard is 1500 bytes. <strong>Jumbo frames</strong> raise it to 9000 on hosts, while switches are usually set to 9216 to leave room for tags and encapsulation. Fewer packets per GB means less CPU for storage and replication traffic.</p>
<p>The catch is that <em>every</em> hop in the L2 domain must agree, otherwise big frames are dropped silently. In the cloud the numbers differ: AWS uses 9001 inside a VPC but 1500 over the Internet gateway and VPN, and GCP defaults to 1460 (configurable up to 8896). Test the path end to end with fragmentation forbidden: <code>ping -M do -s 8972 10.0.0.2</code>. The 8972 is 9000 minus 20 bytes of IP and 8 of ICMP.</p>
<p>Now the server survives a dead cable and a dead switch. What about hundreds of racks, without the storms and the blocked links?</p>`,
        he: `<p><strong>Bonding</strong> מאחד כמה כרטיסי רשת ל-interface לוגי אחד, <code>bond0</code>, בשביל שרידות, רוחב פס או שניהם. ב-Linux יש שבעה מצבים. העמודה שכדאי לקרוא קודם היא השלישית: האם ה-switch צריך לשתף פעולה?</p>
<table>
<tr><th>Mode</th><th>שם</th><th>הגדרה ב-switch?</th><th>התנהגות</th></tr>
<tr><td>0</td><td>balance-rr</td><td>כן (static LAG)</td><td>round-robin לכל packet; משבש סדר ב-TCP - להימנע</td></tr>
<tr><td>1</td><td>active-backup</td><td>לא</td><td>link אחד פעיל, failover כשה-link נופל; עובד גם מול שני switches בלתי תלויים</td></tr>
<tr><td>2</td><td>balance-xor</td><td>כן (static LAG)</td><td>hash בוחר את ה-link</td></tr>
<tr><td>3</td><td>broadcast</td><td>כן (static LAG)</td><td>כל frame על כל link; נישה</td></tr>
<tr><td>4</td><td>802.3ad (LACP)</td><td>כן (LACP)</td><td>מנוהל במשא ומתן, מאוזן לפי hash, מזהה חיבור שגוי - ברירת המחדל ב-datacenter</td></tr>
<tr><td>5</td><td>balance-tlb</td><td>לא</td><td>יוצא מאוזן, נכנס על link אחד</td></tr>
<tr><td>6</td><td>balance-alb</td><td>לא</td><td>tlb ועוד איזון נכנס על ידי שכתוב תשובות ARP</td></tr>
</table>
<p>בפועל בוחרים בין שניים. אם אין לך שליטה על ה-switch, קח את mode 1, שעובד בכל מקום. אם יש לך, mode 4 עם <strong>LACP</strong> (802.3ad, והיום 802.1AX) הוא ברירת המחדל ב-datacenter, כי שני הצדדים מנהלים משא ומתן ומזהים חיבור שגוי.</p>
<p>LACP שולח הודעות בשם LACPDUs כל שנייה (<code>lacp_rate fast</code>) או כל 30 שניות (slow). אחרי 3 הודעות שלא הגיעו ה-link יוצא מה-bond, ולכן מצב fast מזהה צד שני מת תוך 3 שניות.</p>
<p>איך התעבורה מתחלקת בין ה-links? hash (<code>xmit_hash_policy layer3+4</code>, כלומר לפי IPs ו-ports) מצמיד כל flow לחבר אחד. לכן <strong>stream בודד של TCP אף פעם לא מהיר יותר מ-link אחד</strong>: שני links של 25G נותנים 50G במצטבר, ו-25G לכל flow. כדי לשרוד מוות של switch שלם, מחברים את שני ה-ports לשני switches שמריצים <strong>MLAG</strong> (Arista MLAG, Cisco vPC או Juniper MC-LAG) ומתחזים ל-partner אחד של LACP.</p>
<p>ה-kernel מציג את המצב של כל זה בקובץ אחד. תוך כדי קריאה חפש את ה-MAC של ה-partner, את ה-Aggregator ID של כל חבר ואת מוני הכשלים:</p>
<pre>$ cat /proc/net/bonding/bond0
Bonding Mode: IEEE 802.3ad Dynamic link aggregation
Transmit Hash Policy: layer3+4 (1)
MII Status: up
MII Polling Interval (ms): 100
802.3ad info
LACP active: on
LACP rate: fast
Active Aggregator Info:
	Aggregator ID: 1
	Number of ports: 2
	Partner Mac Address: 00:1c:73:11:22:33

Slave Interface: ens1f0
MII Status: up
Speed: 25000 Mbps
Link Failure Count: 0
Aggregator ID: 1

Slave Interface: ens1f1
MII Status: up
Speed: 25000 Mbps
Link Failure Count: 3
Aggregator ID: 1</pre>
<p>ה-bond למעלה, אבל <code>ens1f1</code> כבר איבד את ה-link שלו 3 פעמים. אם המספר ממשיך לעלות, חשוד ב-optic או בכבל. יש עוד שני סימני אזהרה. <code>Partner Mac Address: 00:00:00:00:00:00</code> אומר שה-switch לא מדבר LACP, וחברים עם Aggregator IDs <em>שונים</em> כנראה מחוברים לשני switches בלי MLAG. (אולי תפגוש גם <strong>teaming</strong>, כלומר <code>teamd</code>, חלופה ב-userspace. ב-RHEL 9 הוא deprecated, ולכן השתמש ב-bonding.)</p>
<p>עוד הגדרה אחת חייבת להיות זהה בשני הצדדים, ה-<strong>MTU</strong>. הסטנדרט הוא 1500 בתים. <strong>Jumbo frames</strong> מעלים אותו ל-9000 בשרתים, וב-switches מגדירים בדרך כלל 9216 כדי להשאיר מקום ל-tags ול-encapsulation. פחות packets לכל GB פירושם פחות CPU לתעבורה של storage ו-replication.</p>
<p>המלכודת היא ש<em>כל</em> hop ב-L2 domain חייב להסכים, אחרת frames גדולים נזרקים בשקט. בענן המספרים שונים: ב-AWS יש 9001 בתוך VPC אבל 1500 דרך ה-Internet gateway וה-VPN, וב-GCP ברירת המחדל היא 1460 (אפשר להגדיר עד 8896). בדוק את המסלול מקצה לקצה כשאסור לפצל packets: <code>ping -M do -s 8972 10.0.0.2</code>. המספר 8972 הוא 9000 פחות 20 בתים של IP ו-8 של ICMP.</p>
<p>עכשיו השרת שורד כבל מת ו-switch מת. ומה עושים עם מאות racks, בלי הסערות ובלי ה-links החסומים?</p>`
      }
    },
    {
      h: { en: "Leaf-spine, VXLAN and what the cloud hides", he: "Leaf-spine, VXLAN ומה שהענן מסתיר" },
      body: {
        en: `<p>The old <strong>three-tier</strong> design (access → aggregation → core) ran L2 everywhere and relied on STP, which blocked half the uplinks. Modern datacenters use <strong>leaf-spine</strong>, also called Clos. Every top-of-rack switch, the <em>leaf</em>, connects to every <em>spine</em>. Leaves never connect to each other, and neither do spines.</p>
<p>Any server now reaches any server in another rack through exactly leaf → spine → leaf. The links are routed (often with eBGP as in RFC 7938, one ASN per leaf), and <strong>ECMP</strong> spreads the flows over all the spines. If you lose one spine out of 4, you lose 25% of the capacity and none of the connectivity.</p>
<p>Sizing a leaf is simple arithmetic. Below it, 48 × 25G toward servers is 1.2 Tbps. Above it, 6 × 100G toward the spines is 600 Gbps. That's <strong>2:1 oversubscription</strong>. Fabrics for AI and storage aim for 1:1.</p>
<p>The applications, however, still want L2: VMs that move between racks, software that assumes "the same subnet". So we build L2 <em>on top of</em> the routed fabric with <strong>VXLAN</strong>. A <strong>VTEP</strong> (a leaf switch, or the Linux kernel on the host) wraps the original frame in UDP, port 4789. Count what the wrapping costs:</p>
<pre>| outer Eth 14 | outer IP 20 | UDP 8 (dst 4789) | VXLAN 8 (VNI 24 bit) | original Ethernet frame |
                    = 50 bytes overhead → inner MTU 1450 on a 1500 underlay</pre>
<p>Those 50 bytes explain why Pods in an overlay so often have an MTU of 1450. In return, the 24-bit <strong>VNI</strong> gives 16 million segments, compared with 4094 VLANs.</p>
<p>One thing from the first section doesn't scale here: learning remote MACs by flooding. Production networks use <strong>BGP EVPN</strong> as a control plane instead. The VTEPs advertise "MAC X and IP Y live behind me", and answer ARP locally (ARP suppression). Kubernetes overlays (Flannel VXLAN on UDP 8472, Calico VXLAN, Cilium with VXLAN or Geneve) wrap frames in a similar way, with a Linux <code>vxlan</code> or <code>geneve</code> device on every node.</p>
<p><strong>The cloud hides all of this.</strong> A VPC <em>looks</em> like L2 and isn't. The virtualization layer (AWS Nitro, GCP Andromeda, Azure VFP) intercepts every frame and delivers it according to a mapping database. That changes what you can rely on:</p>
<ul>
<li>There's no real broadcast. The virtual network itself answers ARP and you can't spoof it, so <strong>a gratuitous ARP for a VIP does nothing</strong>. keepalived in AWS needs a notify script that moves a secondary private IP or an Elastic IP through the API, or updates a route table.</li>
<li>Most VPCs have no multicast (in AWS only through Transit Gateway multicast), so protocols that discover peers by multicast need a unicast configuration.</li>
<li>The source/destination check drops packets that aren't addressed to the instance. Turn it off for NAT or router instances.</li>
<li>In GCP each VM normally gets a /32, so <em>everything</em> goes through the virtual gateway.</li>
</ul>
<blockquote>💡 Real world: failovers that "worked on-prem" (Pacemaker VIPs, MetalLB in L2 mode, Oracle RAC, old clusters with multicast heartbeats) are among the first things to break in a lift-and-shift. Replace them with cloud load balancers or with IP moves through the API.</blockquote>
<p>Back to the meeting room. You can now tell the whole story: a switch floods broadcasts, Ethernet has no TTL, so a loop multiplies them until everything in the broadcast domain stops, and BPDU guard on the edge port would have ended it at the first BPDU. Remember also that one flow uses one link of a bond, and that gratuitous ARP doesn't work in a VPC. To continue from here, <a href="#/lesson/net-bgp-anycast">routing and BGP</a> explains how the routed fabric finds its paths, and <a href="#/lesson/k8s-networking-cni">Kubernetes networking</a> shows overlays from the Pod's side.</p>`,
        he: `<p>התכנון הישן של <strong>שלוש שכבות</strong> (access ← aggregation ← core) הריץ L2 בכל מקום ונשען על STP, שחסם חצי מה-uplinks. datacenters מודרניים משתמשים ב-<strong>leaf-spine</strong>, שנקרא גם Clos. כל switch שבראש rack, ה-<em>leaf</em>, מחובר לכל <em>spine</em>. ה-leaves לא מחוברים זה לזה, וגם ה-spines לא.</p>
<p>עכשיו כל שרת מגיע לשרת ב-rack אחר בדיוק דרך leaf ← spine ← leaf. ה-links עושים routing (לעיתים קרובות עם eBGP לפי RFC 7938, ו-ASN לכל leaf), ו-<strong>ECMP</strong> מפזר את ה-flows על כל ה-spines. אם איבדת spine אחד מתוך 4, איבדת 25% מהקיבולת, אבל לא את הקישוריות.</p>
<p>תכנון הגודל של leaf הוא חשבון פשוט. כלפי מטה, 48 ports של 25G לכיוון השרתים הם 1.2Tbps. כלפי מעלה, 6 ports של 100G לכיוון ה-spines הם 600Gbps. זה <strong>oversubscription של 2:1</strong>. רשתות של AI ושל storage שואפות ל-1:1.</p>
<p>אבל האפליקציות עדיין רוצות L2: VMs שזזים בין racks, ותוכנות שמניחות "אותו subnet". לכן בונים L2 <em>מעל</em> הרשת המנותבת בעזרת <strong>VXLAN</strong>. רכיב בשם <strong>VTEP</strong> (ה-leaf switch, או ה-kernel של Linux בשרת) עוטף את ה-frame המקורי ב-UDP, port 4789. ספור כמה העטיפה עולה:</p>
<pre>| outer Eth 14 | outer IP 20 | UDP 8 (dst 4789) | VXLAN 8 (VNI 24 bit) | original Ethernet frame |
                    = 50 bytes overhead → inner MTU 1450 on a 1500 underlay</pre>
<p>50 הבתים האלה מסבירים למה ל-Pods ב-overlay יש לעיתים קרובות MTU של 1450. בתמורה, ה-<strong>VNI</strong> של 24 ביט נותן 16 מיליון segments, לעומת 4094 VLANs.</p>
<p>דבר אחד מהחלק הראשון לא מחזיק בגודל הזה: ללמוד כתובות MAC מרוחקות בעזרת flooding. במקום זה, רשתות בפרודקשן משתמשות ב-<strong>BGP EVPN</strong> בתור control plane. ה-VTEPs מפרסמים "MAC X ו-IP Y נמצאים מאחוריי", ועונים ל-ARP מקומית (ARP suppression). ה-overlays של Kubernetes (Flannel VXLAN על UDP 8472, Calico VXLAN וגם Cilium עם VXLAN או Geneve) עוטפים frames בדרך דומה, עם device מסוג <code>vxlan</code> או <code>geneve</code> של Linux על כל node.</p>
<p><strong>הענן מסתיר את כל זה.</strong> VPC <em>נראה</em> כמו L2, אבל הוא לא. שכבת הווירטואליזציה (AWS Nitro, GCP Andromeda, Azure VFP) תופסת כל frame ומעבירה אותו לפי מסד נתונים של מיפויים. זה משנה את הדברים שאפשר לסמוך עליהם:</p>
<ul>
<li>אין broadcast אמיתי. הרשת הווירטואלית עצמה עונה ל-ARP ואי אפשר לזייף אותו, ולכן <strong>gratuitous ARP ל-VIP לא עושה כלום</strong>. ב-AWS, keepalived צריך notify script שמזיז secondary private IP או Elastic IP דרך ה-API, או מעדכן route table.</li>
<li>ברוב ה-VPCs אין multicast (ב-AWS רק דרך Transit Gateway multicast), ולכן פרוטוקולים שמגלים שכנים ב-multicast צריכים הגדרת unicast.</li>
<li>הבדיקה Source/destination check זורקת packets שלא ממוענים ל-instance. כבה אותה ב-instances של NAT או של router.</li>
<li>ב-GCP כל VM מקבל בדרך כלל /32, ולכן <em>הכול</em> עובר דרך ה-gateway הווירטואלי.</li>
</ul>
<blockquote>💡 מהשטח: מנגנוני failover ש"עבדו אצלנו ב-on-prem" (VIPs של Pacemaker, MetalLB במצב L2, Oracle RAC ו-clusters ישנים עם heartbeats ב-multicast) הם בין הדברים הראשונים שנשברים ב-lift-and-shift. החלף אותם ב-load balancers של הענן או בהזזת IP דרך ה-API.</blockquote>
<p>נחזור לחדר הישיבות. עכשיו אתה יכול לספר את כל הסיפור: switch מציף broadcasts, ל-Ethernet אין TTL, ולכן לולאה מכפילה אותם עד שכל ה-broadcast domain נעצר, ו-BPDU guard על ה-edge port היה מסיים את זה כבר ב-BPDU הראשון. זכור גם ש-flow אחד משתמש ב-link אחד של ה-bond, ושב-VPC אין טעם ב-gratuitous ARP. מכאן אפשר להמשיך ל<a href="#/lesson/net-bgp-anycast">שיעור על BGP</a>, שמסביר איך הרשת המנותבת מוצאת מסלולים, ול<a href="#/lesson/k8s-networking-cni">שיעור על הרשת של Kubernetes</a>, שמראה overlays מהצד של ה-Pod.</p>`
      }
    }
  ],
  diagram: `             spine1           spine2           spine3           spine4
              |  \\  \\         / | \\          / | \\         /  /  |
        (every leaf has one routed 100G link to every spine; ECMP over all four)
              |      \\   \\   /    |    \\     /    |   /   /       |
           leaf-r01 (ToR)        leaf-r02 (ToR)        leaf-r03 (ToR)
           VTEP 10.255.0.1       VTEP 10.255.0.2       VTEP 10.255.0.3
            |        |            |        |
         ens1f0   ens1f1       ens1f0   ens1f1        <- 2 x 25G, LACP bond0
            \\______/               \\______/              (MLAG pair or 1 leaf)
             host-a                host-b
       bond0.20 (VLAN 20)     bond0.20 (VLAN 20)
              \\_____ same L2 segment = VXLAN VNI 10020 across the routed fabric _____/`,
  handsOn: [
    { cmd: "ip -br link && ip neigh", what: { en: "List interfaces (state, MAC) and the neighbor/ARP table with REACHABLE/STALE/FAILED states.", he: "להציג interfaces (מצב, MAC) ואת טבלת ה-ARP עם המצבים REACHABLE, STALE ו-FAILED." } },
    { cmd: "ethtool eth0 && ethtool -S eth0 | grep -Ei 'err|drop|crc'", what: { en: "Negotiated speed/duplex/link, then NIC counters: rising CRC errors mean a bad cable or optic, rising drops mean ring-buffer or congestion trouble.", he: "מהירות, duplex ו-link שנקבעו, ואז ה-counters של הכרטיס: CRC errors שעולים = כבל או optic פגום, drops שעולים = בעיית ring buffer או עומס." } },
    { cmd: "ip -d link show bond0 && cat /proc/net/bonding/bond0", what: { en: "Bond mode, hash policy, LACP partner MAC and per-member link failures.", he: "ה-mode של ה-bond, ה-hash policy, ה-MAC של ה-partner ב-LACP ונפילות לכל חבר." } },
    { cmd: "bridge fdb show br0 && bridge vlan show", what: { en: "The Linux bridge's own MAC table (forwarding database) and which VLANs each bridge port carries - the same concepts as a hardware switch.", he: "טבלת ה-MAC של ה-bridge של Linux (forwarding database) ואילו VLANs כל port של ה-bridge נושא - אותם מושגים כמו ב-switch פיזי." } },
    { cmd: "sudo tcpdump -eni eth0 arp or stp", what: { en: "Watch ARP requests/replies and STP BPDUs with MAC addresses (-e). A flood of identical ARPs = storm or loop.", he: "לראות בקשות ותשובות ARP ו-BPDUs של STP עם כתובות MAC (-e). הצפה של ARPs זהים = storm או לולאה." } }
  ],
  mnemonic: {
    en: "Learn the source, flood the unknown. VLAN splits, STP blocks, LACP bundles - and one flow still rides one wire.",
    he: "לומדים מהמקור, מציפים את הלא ידוע. VLAN מפצל, STP חוסם, LACP מאחד - ו-flow אחד עדיין נוסע על חוט אחד."
  },
  pitfalls: [
    { en: "Expecting LACP to make one big transfer faster: the hash pins a flow to one member, so a single rsync over 2 × 10G still tops out at 10G. Use parallel streams.", he: "לצפות ש-LACP יאיץ העברה גדולה אחת: ה-hash מצמיד flow לחבר אחד, אז rsync בודד על פעמיים 10G עדיין נעצר ב-10G. תשתמש ב-streams מקבילים." },
    { en: "Configuring mode 4 on the server without LACP (or with a static LAG) on the switch: the bond flaps or sends half the traffic into a black hole. Mode 1 is the only safe choice when you don't control the switch.", he: "להגדיר mode 4 בשרת בלי LACP (או עם static LAG) ב-switch: ה-bond מקפץ או שולח חצי מהתעבורה לחור שחור. mode 1 הוא הבחירה הבטוחה היחידה כשאין לך שליטה על ה-switch." },
    { en: "Enabling jumbo frames on hosts but not on every switch hop: small packets work, large ones vanish, and pings with default size look perfectly healthy.", he: "להפעיל jumbo frames על השרתים אבל לא על כל hop של switch: packets קטנים עובדים, גדולים נעלמים, ו-ping בגודל ברירת המחדל נראה תקין לגמרי." },
    { en: "Porting an on-prem VIP failover (keepalived/GARP) to a VPC unchanged: the cloud ignores gratuitous ARP, so the VIP never moves.", he: "להעביר failover של VIP מ-on-prem (keepalived ו-GARP) ל-VPC בלי שינוי: הענן מתעלם מ-gratuitous ARP, אז ה-VIP אף פעם לא זז." }
  ],
  interview: [
    {
      q: { en: "Why is an L2 loop so much worse than an L3 routing loop?", he: "למה לולאה ב-L2 גרועה כל כך יותר מלולאת routing ב-L3?" },
      a: { en: "IP has a TTL, so a looping packet dies after at most 255 hops. Ethernet has none, and switches flood broadcasts and unknown unicast out of every port, so a single frame circulates forever and multiplies at every switch. Links saturate, MAC tables flap, switch CPUs peg, and the outage spreads to everything in the broadcast domain. STP/RSTP blocks redundant paths, BPDU guard shuts edge ports that see a BPDU, and storm-control caps broadcast rate.", he: "ל-IP יש TTL, אז packet בלולאה מת אחרי 255 hops לכל היותר. ל-Ethernet אין, וה-switches מציפים broadcast ו-unknown unicast לכל ה-ports, אז frame בודד מסתובב לנצח ומתרבה בכל switch. ה-links נחנקים, טבלאות ה-MAC מקפצות, ה-CPU של ה-switches ב-100%, וההשבתה מתפשטת לכל ה-broadcast domain. STP או RSTP חוסמים מסלולים כפולים, BPDU guard מכבה edge ports שרואים BPDU, ו-storm-control מגביל את קצב ה-broadcast." }
    },
    {
      q: { en: "Your bond0 in 802.3ad mode shows 'Partner Mac Address: 00:00:00:00:00:00'. What does it mean and what do you check?", he: "ה-bond0 שלך ב-mode 802.3ad מראה 'Partner Mac Address: 00:00:00:00:00:00'. מה זה אומר ומה תבדוק?" },
      a: { en: "No LACPDUs are arriving from the switch, so no aggregator was formed with a partner. Check that the switch ports are in a port-channel with LACP active (not 'mode on' static), that both members land on the same switch or an MLAG pair, that the VLAN/MTU config on the port-channel matches, and use tcpdump for ether proto 0x8809 to see whether LACPDUs flow in either direction.", he: "לא מגיעים LACPDUs מה-switch, אז לא נוצר aggregator עם partner. תבדוק שה-ports ב-switch נמצאים ב-port-channel עם LACP active (לא 'mode on' סטטי), ששני החברים מגיעים לאותו switch או לזוג MLAG, שהגדרות ה-VLAN וה-MTU על ה-port-channel תואמות, ותריץ tcpdump על ether proto 0x8809 כדי לראות אם LACPDUs זורמים לאיזשהו כיוון." }
    },
    {
      q: { en: "How does a VPC or Kubernetes overlay give you 'one subnet' across racks without stretching real L2?", he: "איך VPC או overlay של Kubernetes נותנים 'subnet אחד' על פני racks בלי למתוח L2 אמיתי?" },
      a: { en: "Encapsulation plus a mapping table. The physical fabric is routed (leaf-spine, ECMP). A VTEP (leaf switch, host kernel, or cloud hypervisor) wraps the tenant frame in UDP - VXLAN on 4789 or Geneve - and sends it to the VTEP behind which the destination lives, found via BGP EVPN, a CNI datastore, or the cloud's mapping service. ARP is answered locally, there's no real flooding, and the cost is ~50 bytes of overhead, so inner MTU drops (1450 on a 1500 underlay).", he: "encapsulation ועוד טבלת מיפוי. ה-fabric הפיזי מנותב (leaf-spine, ECMP). VTEP (leaf switch, ה-kernel של השרת או ה-hypervisor של הענן) עוטף את ה-frame של הלקוח ב-UDP - VXLAN על 4789 או Geneve - ושולח אותו ל-VTEP שמאחוריו יושב היעד, שמוצאים דרך BGP EVPN, ה-datastore של ה-CNI או שירות המיפוי של הענן. עונים ל-ARP מקומית, אין flooding אמיתי, והמחיר הוא כ-50 בתים של overhead, אז ה-MTU הפנימי יורד (1450 על underlay של 1500)." }
    }
  ],
  quiz: [
    {
      q: { en: "A switch receives a frame whose destination MAC is not in its MAC table. What does it do?", he: "switch מקבל frame שכתובת ה-MAC של היעד שלו לא בטבלה. מה הוא עושה?" },
      options: [
        { en: "Drops it and sends an ICMP unreachable", he: "זורק אותו ושולח ICMP unreachable" },
        { en: "Floods it out every port in that VLAN except the ingress port", he: "מציף אותו לכל ה-ports ב-VLAN חוץ מה-port שממנו הגיע" },
        { en: "Sends an ARP request to find the MAC first", he: "שולח קודם בקשת ARP כדי למצוא את ה-MAC" },
        { en: "Forwards it to the default gateway", he: "מעביר אותו ל-default gateway" }
      ],
      answer: 1,
      explain: { en: "Unknown unicast is flooded within the VLAN. The switch learns only from source addresses; it never ARPs (that's the hosts' job, at L3) and has no concept of a gateway.", he: "unknown unicast מוצף בתוך ה-VLAN. ה-switch לומד רק מכתובות מקור; הוא אף פעם לא שולח ARP (זה התפקיד של המחשבים, ב-L3) ואין לו מושג של gateway." }
    },
    {
      q: { en: "Which Linux bonding mode gives failover with zero switch configuration, even across two independent switches?", he: "איזה mode של bonding ב-Linux נותן failover בלי שום הגדרה ב-switch, גם מול שני switches בלתי תלויים?" },
      options: [
        { en: "Mode 0, balance-rr", he: "Mode 0, balance-rr" },
        { en: "Mode 4, 802.3ad", he: "Mode 4, 802.3ad" },
        { en: "Mode 1, active-backup", he: "Mode 1, active-backup" },
        { en: "Mode 2, balance-xor", he: "Mode 2, balance-xor" }
      ],
      answer: 2,
      explain: { en: "active-backup uses one link at a time and moves the MAC to the backup on failure (sending a gratuitous ARP), so no switch cooperation is needed. Modes 0 and 2 need a static LAG, mode 4 needs LACP; modes 5 and 6 also work without switch support but balance load.", he: "active-backup משתמש ב-link אחד בכל פעם ומעביר את ה-MAC לגיבוי כשיש תקלה (ושולח gratuitous ARP), אז לא צריך שיתוף פעולה מה-switch. modes 0 ו-2 צריכים static LAG, mode 4 צריך LACP; גם modes 5 ו-6 עובדים בלי תמיכה מה-switch אבל מאזנים עומס." }
    },
    {
      q: { en: "An edge port configured with BPDU guard suddenly receives a BPDU. What happens?", he: "edge port עם BPDU guard פתאום מקבל BPDU. מה קורה?" },
      options: [
        { en: "The port becomes the new root port", he: "ה-port הופך ל-root port החדש" },
        { en: "The BPDU is silently dropped and the port keeps forwarding", he: "ה-BPDU נזרק בשקט וה-port ממשיך להעביר תעבורה" },
        { en: "The port is put into err-disabled state (shut down)", he: "ה-port עובר למצב err-disabled (נכבה)" },
        { en: "The whole switch re-runs root bridge election", he: "כל ה-switch מריץ מחדש בחירת root bridge" }
      ],
      answer: 2,
      explain: { en: "A BPDU on an edge port means a switch or a loop was plugged in, so BPDU guard err-disables the port immediately. Silently dropping BPDUs is what bpdufilter does - and that is exactly how loops slip through.", he: "BPDU על edge port אומר שחיברו switch או לולאה, אז BPDU guard מעביר את ה-port ל-err-disabled מיד. לזרוק BPDUs בשקט זה מה ש-bpdufilter עושה - ובדיוק ככה לולאות חומקות." }
    },
    {
      q: { en: "Your hosts use MTU 1500 and you add a VXLAN overlay. What inner MTU should the overlay interfaces use?", he: "השרתים שלך עם MTU 1500 ואתה מוסיף overlay של VXLAN. איזה MTU פנימי צריך להיות על ה-interfaces של ה-overlay?" },
      options: [
        { en: "1500 - encapsulation is free", he: "1500 - ה-encapsulation בחינם" },
        { en: "1450 - VXLAN adds 50 bytes", he: "1450 - VXLAN מוסיף 50 בתים" },
        { en: "1492 - like PPPoE", he: "1492 - כמו PPPoE" },
        { en: "9000 - overlays require jumbo frames", he: "9000 - overlays דורשים jumbo frames" }
      ],
      answer: 1,
      explain: { en: "Outer Ethernet 14 + IP 20 + UDP 8 + VXLAN 8 = 50 bytes, so 1500 - 50 = 1450. Alternatively raise the underlay to 9000+ and keep 1500 inside. 1492 is the PPPoE number (8 bytes).", he: "Ethernet חיצוני 14 + IP 20 + UDP 8 + VXLAN 8 = 50 בתים, אז 1500 פחות 50 = 1450. אפשרות אחרת: להעלות את ה-underlay ל-9000 ומעלה ולהשאיר 1500 בפנים. 1492 זה המספר של PPPoE (8 בתים)." }
    }
  ],
  related: ["net-osi-tcpip", "net-vpc", "net-errors-by-layer", "k8s-networking-cni", "net-bgp-anycast", "net-troubleshooting"]
});

/* ------------------------------------------------------ Data centers */
INFRA.lessons.push({
  id: "datacenter-bare-metal",
  track: "foundations",
  order: 60,
  icon: "🏭",
  level: 2,
  minutes: 17,
  title: { en: "Data Centers & Bare Metal", he: "Data centers ו-bare metal" },
  tldr: {
    en: "Under every cloud is a building full of racks with two power feeds, cold and hot aisles, and a second tiny computer (the BMC) in every server that lets you power-cycle and reinstall it from 5,000 km away; bare metal wins on steady, heavy, egress- or GPU-bound load, and loses on spiky load, small teams and anything you can't plan 3 months ahead.",
    he: "מתחת לכל ענן יש בניין מלא ב-racks עם שני קווי חשמל, מעברים קרים וחמים, ומחשב קטן נוסף (ה-BMC) בכל שרת שמאפשר לך לכבות, להדליק ולהתקין אותו מחדש ממרחק 5,000 ק\"מ; bare metal מנצח בעומס יציב וכבד, כשה-egress או ה-GPUs הם העלות, ומפסיד בעומס קופצני, בצוות קטן ובכל מה שאי אפשר לתכנן 3 חודשים מראש."
  },
  intro: {
    en: `<p>The finance team looks at the cloud bill and asks why the company doesn't simply buy servers. On paper it looks easy: a big server costs about as much as a few months of renting one. You're asked to come back with an answer.</p>
<p>A good answer needs more than a price list. You have to know what a server needs around it (power, cooling, a second network), how you install and repair a machine you can't touch, and who does that work. We'll build the picture from the rack up, and in the last section return to the calculation. By the end you'll be able to say which workloads belong on your own hardware, and what the spreadsheet usually leaves out.</p>`,
    he: `<p>צוות הכספים מסתכל על חשבון הענן ושואל למה החברה לא פשוט קונה שרתים. על הנייר זה נראה קל: שרת גדול עולה בערך כמו כמה חודשים של שכירות. מבקשים ממך לחזור עם תשובה.</p>
<p>תשובה טובה דורשת יותר ממחירון. צריך להכיר את מה ששרת צריך סביבו (חשמל, קירור ורשת שנייה), לדעת איך מתקינים ומתקנים מכונה שאי אפשר לגעת בה, ומי עושה את העבודה הזאת. נבנה את התמונה מה-rack ומעלה, ובחלק האחרון נחזור לחישוב. בסוף תוכל להגיד אילו workloads מתאימים לחומרה משלך, ומה בדרך כלל חסר בגיליון.</p>`
  },
  analogy: {
    en: "The cloud is a hotel: you get a room tonight, pay a premium per night, and never think about the boiler. Bare metal is buying an apartment building: far cheaper per night if you fill it for years, but you choose the plumbing, keep spare parts, and when a pipe bursts at 3 AM it's your phone that rings. The BMC is the building's caretaker key - it opens every apartment even when the tenant is passed out.",
    he: "הענן הוא מלון: מקבל חדר הלילה, משלם פרמיה על כל לילה, ולא חושב על הדוד. bare metal זה לקנות בניין דירות: הרבה יותר זול ללילה אם אתה ממלא אותו שנים, אבל אתה בוחר את הצנרת, מחזיק חלקי חילוף, וכשצינור מתפוצץ ב-3 בלילה הטלפון שלך מצלצל. ה-BMC הוא המפתח של אב הבית - פותח כל דירה גם כשהדייר מעולף."
  },
  sections: [
    {
      h: { en: "What a rack really runs out of: power", he: "מה באמת נגמר ב-rack: החשמל" },
      body: {
        en: `<p>A standard <strong>rack</strong> is 19 inches wide and <strong>42U</strong> tall (45U and 48U are common in new builds), where <strong>1U = 1.75 in = 44.45 mm</strong>. At the top sit two top-of-rack switches, a management switch and a 1U patch panel. Below them there's room for 30-38 servers of 1U or 2U.</p>
<p>You'd expect to run out of space. In practice you run out of <strong>power</strong> first. Compare how much each kind of rack draws, and what that does to the cooling:</p>
<table>
<tr><th>Rack type</th><th>Typical draw</th><th>Cooling</th></tr>
<tr><td>Legacy enterprise</td><td>4-8 kW</td><td>Air</td></tr>
<tr><td>Dense compute (2-socket EPYC/Xeon, ~600-900 W each)</td><td>15-25 kW</td><td>Air with containment</td></tr>
<tr><td>GPU, 8× H100 servers (~10.2 kW each), 4 per rack</td><td>~40 kW</td><td>Rear-door heat exchangers / liquid</td></tr>
<tr><td>NVIDIA GB200 NVL72</td><td>~120-130 kW</td><td>Direct liquid cooling mandatory</td></tr>
</table>
<p>An old enterprise room was designed for the first row. That's why you can't simply roll a GPU rack into it: one modern rack can draw more than ten old ones, and air can't carry the heat away.</p>
<p>Power also has to survive failures. Every rack gets two power strips (PDUs), called the <strong>A and B feeds</strong>, from two independent paths: a separate UPS, separate switchgear, and ideally separate utility feeds. Every server has two power supplies, one on each feed.</p>
<p>When one feed fails, the other must carry the <em>whole</em> rack. So <strong>each feed must stay under 50% of its rated capacity</strong> in normal operation. In the US, circuits are also derated to 80% for continuous load. For example, a three-phase feed of 208 V × 30 A gives 208 × 30 × 1.732 = 10.8 kVA, and × 0.8 leaves 8.6 kW usable. A pair of such feeds supports a rack of 8.6 kW, not 17.</p>
<p>All that power turns into heat. Servers pull air in at the front and blow it out at the back, so racks face each other across <strong>cold aisles</strong> (ASHRAE recommends 18-27 °C at the inlet) and stand back to back in <strong>hot aisles</strong> (35-45 °C). Containment, meaning doors and a roof on one aisle, and <strong>blanking panels</strong> in empty slots keep the hot air from returning to the inlets.</p>
<p>The efficiency of the building is measured by <strong>PUE</strong>, the total power of the facility divided by the power of the IT equipment. A PUE of 2.0 means one watt of cooling and losses for every watt of servers. The industry average is about 1.5-1.6, and hyperscalers report about 1.1 (Google's fleet is around 1.10).</p>
<blockquote>⚠️ Production tip: monitor the amperage of each feed, not only the total kW of the rack. A nearly full rack that takes 60% of its load from feed A and 40% from B looks fine, until A trips, B instantly gets 100% of the load and trips too. The "redundant" rack is dark. Monitor the PDUs with SNMP or Redfish, and alert at 40% per feed.</blockquote>
<p>So who builds and runs this room? Usually not you.</p>`,
        he: `<p><strong>rack</strong> סטנדרטי הוא ברוחב 19 אינץ' ובגובה <strong>42U</strong> (בבנייה חדשה נפוצים גם 45U ו-48U), כאשר <strong>1U = 1.75 אינץ' = 44.45 מ"מ</strong>. למעלה יושבים שני top-of-rack switches, ה-management switch ו-patch panel של 1U. מתחתיהם יש מקום ל-30 עד 38 שרתים בגובה 1U או 2U.</p>
<p>היית מצפה שהמקום ייגמר ראשון. בפועל נגמר קודם ה<strong>חשמל</strong>. השווה כמה צורך כל סוג של rack, ומה זה עושה לקירור:</p>
<table>
<tr><th>סוג rack</th><th>צריכה טיפוסית</th><th>קירור</th></tr>
<tr><td>Enterprise ישן</td><td>4-8kW</td><td>אוויר</td></tr>
<tr><td>Compute צפוף (EPYC או Xeon עם 2 sockets, כ-600-900W לשרת)</td><td>15-25kW</td><td>אוויר עם containment</td></tr>
<tr><td>GPU, שרתי 8× H100 (כ-10.2kW כל אחד), 4 ב-rack</td><td>כ-40kW</td><td>rear-door heat exchangers או נוזל</td></tr>
<tr><td>NVIDIA GB200 NVL72</td><td>כ-120-130kW</td><td>קירור נוזלי ישיר חובה</td></tr>
</table>
<p>חדר שרתים ישן של enterprise תוכנן בשביל השורה הראשונה. לכן אי אפשר פשוט לגלגל לתוכו rack של GPUs: ה-rack המודרני הזה יכול לצרוך יותר מעשרה racks ישנים, ואוויר לא מצליח לפנות את החום.</p>
<p>החשמל צריך גם לשרוד תקלות. כל rack מקבל שני פסי חשמל (PDUs), שנקראים <strong>A/B feeds</strong>, משני מסלולים בלתי תלויים: UPS נפרד, switchgear נפרד, ובמצב אידיאלי גם הזנה נפרדת מחברת החשמל. בכל שרת יש שני ספקי כוח, אחד על כל קו.</p>
<p>כשקו אחד נופל, השני חייב לשאת את <em>כל</em> ה-rack. לכן בשגרה <strong>כל קו חייב להישאר מתחת ל-50% מהקיבולת שלו</strong>. בארה"ב גם מורידים מעגלים ל-80% בעומס רציף. לדוגמה, קו תלת-פאזי של 208V ו-30A נותן 208 × 30 × 1.732 = 10.8kVA, וכפול 0.8 נשארים 8.6kW שמישים. זוג קווים כאלה מחזיק rack של 8.6kW, לא של 17.</p>
<p>כל החשמל הזה הופך לחום. שרתים מושכים אוויר מלפנים ונושפים אותו מאחור, ולכן ה-racks עומדים פנים מול פנים ב<strong>מעברים קרים</strong> (ההמלצה של ASHRAE היא 18 עד 27 מעלות בכניסת האוויר), וגב אל גב ב<strong>מעברים חמים</strong> (35 עד 45 מעלות). Containment, כלומר דלתות וגג על אחד המעברים, וגם <strong>blanking panels</strong> בחריצים ריקים מונעים מהאוויר החם לחזור לכניסות.</p>
<p>את היעילות של הבניין מודדים ב-<strong>PUE</strong>: כל החשמל של המתקן חלקי החשמל של ציוד ה-IT. ערך של 2.0 אומר וואט אחד של קירור והפסדים על כל וואט של שרתים. הממוצע בתעשייה הוא בערך 1.5-1.6, וה-hyperscalers מדווחים על בערך 1.1 (בצי של Google סביב 1.10).</p>
<blockquote>⚠️ טיפ לפרודקשן: נטר את האמפר של כל קו, ולא רק את סך ה-kW של ה-rack. rack כמעט מלא שלוקח 60% מהעומס מקו A ו-40% מקו B נראה בסדר, עד שקו A קופץ, קו B מקבל מיד 100% מהעומס וקופץ גם הוא. ה-rack ה"שרידותי" חשוך. נטר את ה-PDUs בעזרת SNMP או Redfish, והגדר התראה ב-40% לכל קו.</blockquote>
<p>אז מי בונה ומפעיל את החדר הזה? בדרך כלל לא אתה.</p>`
      }
    },
    {
      h: { en: "Whose building is it?", he: "של מי הבניין?" },
      body: {
        en: `<p>Between "build everything" and "rent everything" there's a middle option, <strong>colocation</strong>: you rent space, power and cooling in somebody else's datacenter, and bring your own servers. Read the table by its first row, what you own, because the others follow from it:</p>
<table>
<tr><th></th><th>Own data center</th><th>Colocation</th><th>Cloud</th></tr>
<tr><td>You own</td><td>Building, power, cooling, hardware</td><td>Hardware only; rent space + power</td><td>Nothing; rent by the second</td></tr>
<tr><td>Lead time</td><td>2-4 years</td><td>Weeks for space, 8-16 weeks for servers</td><td>Minutes</td></tr>
<tr><td>Pricing unit</td><td>Capex + staff</td><td>~$150-300 per kW per month (market-dependent, 2025-26) + cross-connects ~$100-300/month each</td><td>Per instance-hour, per GB stored, per GB egress</td></tr>
<tr><td>Makes sense at</td><td>Hyperscale or strict sovereignty</td><td>Several racks to a few MW of steady load</td><td>Almost everyone at the start</td></tr>
</table>
<p>The more you own, the longer you wait and the further ahead you have to plan. For most companies that ask the finance question, "our own hardware" really means a colo, so that's what we'll compare with the cloud later.</p>
<p>Facilities are graded by the <strong>Tier</strong> system of the Uptime Institute. Next to each Tier are the availability figures people usually quote:</p>
<ul>
<li>Tier I: no redundancy, ~99.671%.</li>
<li>Tier II: redundant components, 99.741%.</li>
<li>Tier III: concurrently maintainable, meaning that any component can be serviced without downtime, 99.982%. Most serious colos are here.</li>
<li>Tier IV: fault tolerant, 99.995%.</li>
</ul>
<p>A colo contract also comes with its own vocabulary. Your fenced area is a <strong>cage</strong>. Carriers interconnect in the <strong>meet-me room</strong>, and a <strong>cross-connect</strong> is a physical fiber from your cage to a carrier or to a cloud on-ramp, billed monthly. <strong>Remote hands</strong> are colo staff who do physical work for you, for about $100-200 per hour, often billed in 15-30 minute increments.</p>
<blockquote>💡 Real world: write a remote-hands ticket for someone who has never seen your setup: "Cage 4, rack R07, U22, Dell R760 serial 7XK2M93, rear, port labelled R07-U22-P2: replace the SFP28 with the spare in the drawer at R07-U1, send a photo of the port LEDs." A vague ticket costs an hour, and the wrong server gets unplugged.</blockquote>
<p>Paying someone to press a power button gets old quickly. Luckily, every server lets you do it yourself.</p>`,
        he: `<p>בין "לבנות הכול" ל"לשכור הכול" יש אפשרות אמצעית, <strong>colocation</strong>: אתה שוכר מקום, חשמל וקירור ב-datacenter של מישהו אחר, ומביא שרתים משלך. קרא את הטבלה לפי השורה הראשונה, מה שייך לך, כי כל השאר נגזר ממנה:</p>
<table>
<tr><th></th><th>DC משלך</th><th>Colocation</th><th>ענן</th></tr>
<tr><td>מה שלך</td><td>הבניין, החשמל, הקירור, החומרה</td><td>רק החומרה; שוכרים מקום וחשמל</td><td>כלום; שוכרים לפי שנייה</td></tr>
<tr><td>זמן הקמה</td><td>2-4 שנים</td><td>שבועות למקום, 8-16 שבועות לשרתים</td><td>דקות</td></tr>
<tr><td>יחידת תמחור</td><td>Capex ועוד צוות</td><td>כ-$150-300 ל-kW לחודש (תלוי שוק, 2025-26) ועוד cross-connects של כ-$100-300 לחודש כל אחד</td><td>לפי שעת instance, GB באחסון, GB של egress</td></tr>
<tr><td>הגיוני כש...</td><td>hyperscale או ריבונות מחמירה</td><td>מכמה racks עד כמה MW של עומס יציב</td><td>כמעט לכולם בהתחלה</td></tr>
</table>
<p>ככל שיותר דברים שייכים לך, אתה מחכה יותר וצריך לתכנן רחוק יותר. ברוב החברות ששואלות את השאלה של צוות הכספים, "חומרה משלנו" פירושו בעצם colo, ולכן את זה נשווה לענן בהמשך.</p>
<p>מתקנים מדורגים לפי שיטת ה-<strong>Tier</strong> של Uptime Institute. ליד כל Tier מופיעים נתוני הזמינות שנהוג לצטט:</p>
<ul>
<li>Tier I: בלי שרידות, כ-99.671%.</li>
<li>Tier II: רכיבים כפולים, 99.741%.</li>
<li>Tier III: המונח הוא concurrently maintainable, כלומר אפשר לטפל בכל רכיב בלי השבתה, 99.982%. רוב ה-colos הרציניים נמצאים כאן.</li>
<li>Tier IV: עמיד לתקלות (fault tolerant), 99.995%.</li>
</ul>
<p>חוזה עם colo מגיע גם עם אוצר מילים משלו. האזור המגודר שלך הוא <strong>cage</strong>. ספקי התקשורת מתחברים זה לזה ב-<strong>meet-me room</strong>, ו-<strong>cross-connect</strong> הוא סיב פיזי מה-cage שלך לספק תקשורת או ל-on-ramp של ענן, בתשלום חודשי. <strong>Remote hands</strong> הם אנשי ה-colo שעושים בשבילך עבודה פיזית, בערך ב-$100-200 לשעה, ולעיתים קרובות בחיוב לפי יחידות של 15 עד 30 דקות.</p>
<blockquote>💡 מהשטח: כתוב טיקט ל-remote hands כאילו הוא מיועד למישהו שמעולם לא ראה את ההתקנה שלך: "Cage 4, rack R07, U22, Dell R760 serial 7XK2M93, מאחור, port עם תווית R07-U22-P2: להחליף את ה-SFP28 ב-spare שבמגירה ב-R07-U1, ולשלוח תמונה של נורות ה-port." טיקט מעורפל עולה שעה, ומישהו מנתק את השרת הלא נכון.</blockquote>
<p>לשלם למישהו כדי שילחץ על כפתור ההפעלה נמאס מהר. למזלנו, כל שרת מאפשר לעשות את זה לבד.</p>`
      }
    },
    {
      h: { en: "The small computer that runs when the server is off", he: "המחשב הקטן שעובד גם כשהשרת כבוי" },
      body: {
        en: `<p>Every server has a <strong>BMC</strong> (Baseboard Management Controller), a small ARM computer on the motherboard. It runs whenever the power supplies have power, even when the server itself is "off". Vendors sell it under different names: <strong>iDRAC</strong> (Dell), <strong>iLO</strong> (HPE), XClarity (Lenovo), or just "IPMI" (Supermicro).</p>
<p>Through the BMC you control the power, open a virtual console (KVM over HTTPS), mount an ISO remotely as virtual media, read the sensors and the hardware event log, and update firmware. This is how you fix a server with a dead OS without driving to the datacenter.</p>
<p>That much control has to be isolated. The BMC lives on a separate <strong>out-of-band (OOB) network</strong>, with its own NIC port, management switch and VLAN, and you reach it only through a bastion or a VPN. It speaks two protocols:</p>
<ul>
<li><strong>IPMI 2.0</strong> (UDP 623) is old, universal and insecure by design. Its RAKP handshake lets anyone fetch a password hash that can be cracked, and "cipher 0" allows an authentication bypass on badly configured BMCs. Never expose it beyond the OOB network.</li>
<li><strong>Redfish</strong> (from DMTF) is REST and JSON over HTTPS. It's the modern standard, and automation tools (Ansible, Metal3 with Ironic, Terraform providers) use it.</li>
</ul>
<p>Here is a typical IPMI session on a suspicious server. First check the power, then read the event log, and only then act:</p>
<pre>$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E chassis power status
Chassis Power is on
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E sel list | tail -3
  41 | 11/02/2026 | 03:14:07 | Memory #0x53 | Correctable ECC | Asserted
  42 | 11/02/2026 | 03:14:09 | Memory #0x53 | Correctable ECC logging limit reached | Asserted
  43 | 11/02/2026 | 03:20:51 | Power Supply #0x64 | Power Supply AC lost | Asserted
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E sdr type Temperature
Inlet Temp       | 04h | ok  |  7.1 | 23 degrees C
CPU1 Temp        | 0Eh | ok  |  3.1 | 61 degrees C
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E chassis bootdev pxe     # next boot from network
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E chassis power cycle
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E sol activate            # serial console; exit with ~.</pre>
<p>The log tells the story: a memory module reports correctable errors until it reaches the logging limit, and six minutes later one power supply loses its input. The server still runs, and you already have two parts to look at. The last three commands boot it from the network, restart it, and open its serial console. (<code>-E</code> reads the password from <code>IPMI_PASSWORD</code>, so it doesn't land in your shell history.)</p>
<p>With Redfish the same operations are ordinary HTTP calls: a GET for the state, a POST for the restart.</p>
<pre>curl -sk -u admin:"$PW" https://10.10.0.21/redfish/v1/Systems/System.Embedded.1 | jq '.PowerState, .Status.Health'
curl -sk -u admin:"$PW" -X POST -H 'Content-Type: application/json' \\
  -d '{"ResetType":"ForceRestart"}' \\
  https://10.10.0.21/redfish/v1/Systems/System.Embedded.1/Actions/ComputerSystem.Reset</pre>
<p>The path <code>System.Embedded.1</code> is Dell's name for the server, and other vendors use other names.</p>
<p>The last IPMI command deserves attention. <strong>Serial-over-LAN</strong> streams the server's serial console through the BMC, so you see the BIOS checks, GRUB and kernel panics even when the server's network is dead. For Linux to write there too, set <code>console=tty0 console=ttyS1,115200n8</code> on the kernel command line.</p>
<blockquote>⚠️ Production tip: BMCs ship with default credentials (ADMIN/ADMIN on older Supermicro boards, a printed per-unit password on newer ones) and often run firmware that is years old. Change the credentials during provisioning, update BMC firmware as you update any OS, and leave no route to the OOB network from production or the Internet. A compromised BMC can reflash the BIOS and survives an OS reinstall.</blockquote>
<p>One of the commands above was <code>bootdev pxe</code>, boot from the network. It's the start of an automatic installation.</p>`,
        he: `<p>בכל שרת יש <strong>BMC</strong> (Baseboard Management Controller), מחשב ARM קטן על לוח האם. הוא עובד כל עוד יש חשמל בספקי הכוח, גם כשהשרת עצמו "כבוי". היצרנים מוכרים אותו בשמות שונים: <strong>iDRAC</strong> (Dell), <strong>iLO</strong> (HPE), XClarity (Lenovo), או סתם "IPMI" (Supermicro).</p>
<p>דרך ה-BMC אתה שולט בחשמל, פותח קונסולה וירטואלית (KVM על HTTPS), מחבר ISO מרחוק בתור virtual media, קורא את החיישנים ואת לוג אירועי החומרה, ומעדכן firmware. ככה מתקנים שרת שה-OS שלו מת בלי לנסוע ל-datacenter.</p>
<p>שליטה כזאת חייבים לבודד. ה-BMC יושב על רשת נפרדת, <strong>out-of-band (OOB)</strong>, עם port משלו, management switch משלו ו-VLAN משלו, ומגיעים אליו רק דרך bastion או VPN. הוא מדבר שני פרוטוקולים:</p>
<ul>
<li><strong>IPMI 2.0</strong> (UDP 623) הוא ישן, נמצא בכל מקום ולא מאובטח מעצם התכנון. ה-handshake שלו, RAKP, מאפשר לכל אחד לשלוף hash של סיסמה שאפשר לפצח, ו-"cipher 0" מאפשר לעקוף אימות ב-BMCs שהוגדרו גרוע. לעולם אל תחשוף אותו מחוץ לרשת ה-OOB.</li>
<li><strong>Redfish</strong> (של DMTF) הוא REST ו-JSON מעל HTTPS. זה הסטנדרט המודרני, וכלי אוטומציה משתמשים בו (Ansible, Metal3 עם Ironic וגם providers של Terraform).</li>
</ul>
<p>הנה session טיפוסי של IPMI מול שרת חשוד. קודם בודקים את החשמל, אחר כך קוראים את לוג האירועים, ורק אז פועלים:</p>
<pre>$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E chassis power status
Chassis Power is on
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E sel list | tail -3
  41 | 11/02/2026 | 03:14:07 | Memory #0x53 | Correctable ECC | Asserted
  42 | 11/02/2026 | 03:14:09 | Memory #0x53 | Correctable ECC logging limit reached | Asserted
  43 | 11/02/2026 | 03:20:51 | Power Supply #0x64 | Power Supply AC lost | Asserted
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E sdr type Temperature
Inlet Temp       | 04h | ok  |  7.1 | 23 degrees C
CPU1 Temp        | 0Eh | ok  |  3.1 | 61 degrees C
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E chassis bootdev pxe     # next boot from network
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E chassis power cycle
$ ipmitool -I lanplus -H 10.10.0.21 -U admin -E sol activate            # serial console; exit with ~.</pre>
<p>הלוג מספר את הסיפור: רכיב זיכרון מדווח על שגיאות שתוקנו עד שהוא מגיע לסף הרישום, ושש דקות אחר כך ספק כוח אחד מאבד את ההזנה שלו. השרת עדיין רץ, וכבר יש לך שני חלקים לבדוק. שלוש הפקודות האחרונות קובעות boot מהרשת, מפעילות את השרת מחדש ופותחות את ה-serial console שלו. (הדגל <code>-E</code> קורא את הסיסמה מ-<code>IPMI_PASSWORD</code>, וכך היא לא נשארת ב-shell history.)</p>
<p>ב-Redfish אותן פעולות הן קריאות HTTP רגילות: GET בשביל המצב, ו-POST בשביל ההפעלה מחדש.</p>
<pre>curl -sk -u admin:"$PW" https://10.10.0.21/redfish/v1/Systems/System.Embedded.1 | jq '.PowerState, .Status.Health'
curl -sk -u admin:"$PW" -X POST -H 'Content-Type: application/json' \\
  -d '{"ResetType":"ForceRestart"}' \\
  https://10.10.0.21/redfish/v1/Systems/System.Embedded.1/Actions/ComputerSystem.Reset</pre>
<p>הנתיב <code>System.Embedded.1</code> הוא השם ש-Dell נותנת לשרת, ואצל יצרנים אחרים השם שונה.</p>
<p>הפקודה האחרונה של IPMI ראויה לתשומת לב. <strong>Serial-over-LAN</strong> מזרים את ה-serial console של השרת דרך ה-BMC, ולכן אתה רואה את בדיקות ה-BIOS, את GRUB ואת ה-kernel panics גם כשהרשת של השרת מתה. כדי שגם Linux יכתוב לשם, הגדר <code>console=tty0 console=ttyS1,115200n8</code> ב-kernel command line.</p>
<blockquote>⚠️ טיפ לפרודקשן: BMCs מגיעים עם סיסמאות ברירת מחדל (ADMIN/ADMIN בלוחות ישנים של Supermicro, וסיסמה מודפסת לכל יחידה בחדשים), ולא פעם עם firmware בן כמה שנים. החלף סיסמאות בזמן ה-provisioning, עדכן את ה-firmware של ה-BMC כמו שמעדכנים כל OS, ואל תשאיר שום route אל רשת ה-OOB מהפרודקשן או מהאינטרנט. BMC שנפרץ יכול לצרוב מחדש את ה-BIOS, והוא שורד התקנה מחדש של ה-OS.</blockquote>
<p>אחת הפקודות למעלה הייתה <code>bootdev pxe</code>, כלומר boot מהרשת. ככה מתחילה התקנה אוטומטית.</p>`
      }
    },
    {
      h: { en: "Installing 300 servers without a USB stick", he: "להתקין 300 שרתים בלי USB" },
      body: {
        en: `<p>A new server has an empty disk, so it can't start by itself. The trick is to let its network card find an installer. Follow the chain, where every step only knows enough to start the next:</p>
<ol>
<li>The BMC sets the next boot to network and power-cycles the server.</li>
<li>The <strong>PXE</strong> firmware in the network card sends a DHCPDISCOVER with option 60 <code>PXEClient</code> and option 93, the client architecture (0 = legacy BIOS, 7 = UEFI x64).</li>
<li>DHCP answers with an IP, with <code>next-server</code> (the TFTP host), and with the boot file name in option 67.</li>
<li>The card fetches a small bootloader over <strong>TFTP</strong> (UDP 69, slow, no authentication). Usually that's <strong>iPXE</strong>, which loads everything else over <strong>HTTP</strong>. HTTP is up to 100× faster, and iPXE can be scripted and pick a configuration per MAC.</li>
<li>The kernel and initrd start an <strong>automated installer</strong>: kickstart for RHEL, autoinstall with cloud-init for Ubuntu. (Talos and Flatcar write an image straight to the disk.) It partitions, installs, registers the node and reboots into the OS.</li>
</ol>
<p>Two small files implement steps 3 to 5. In the dnsmasq part, notice that the answer depends on who is asking, the card or iPXE:</p>
<pre># dnsmasq: BIOS/UEFI get iPXE over TFTP, iPXE itself gets a script over HTTP
dhcp-range=10.20.0.100,10.20.0.200,12h
dhcp-match=set:efi64,option:client-arch,7
dhcp-userclass=set:ipxe,iPXE
dhcp-boot=tag:!ipxe,tag:efi64,ipxe.efi
dhcp-boot=tag:!ipxe,tag:!efi64,undionly.kpxe
dhcp-boot=tag:ipxe,http://10.20.0.5/boot.ipxe
enable-tftp
tftp-root=/srv/tftp

# boot.ipxe
#!ipxe
kernel http://10.20.0.5/ubuntu/vmlinuz root=/dev/ram0 ramdisk_size=1500000 ip=dhcp url=http://10.20.0.5/ubuntu/live-server.iso cloud-config-url=/dev/null autoinstall ds=nocloud-net;s=http://10.20.0.5/ai/\${mac}/
initrd http://10.20.0.5/ubuntu/initrd
boot</pre>
<p>The <code>tag:ipxe</code> line looks minor and prevents the most common first-day bug. Without it, PXE loads iPXE, iPXE asks DHCP again, receives iPXE again, and so on forever. In the second file, <code>url=</code> tells the Ubuntu installer where its ISO is, and <code>ds=nocloud-net</code> points to the answers file for this server, chosen by its MAC.</p>
<p>Few teams maintain all this by hand for long. These tools wrap the flow with an API and an inventory:</p>
<ul>
<li><strong>MAAS</strong> (Canonical) discovers servers, commissions them (inventories and tests the hardware) and deploys Ubuntu, RHEL or Windows. It feels like a cloud API over your own racks.</li>
<li><strong>OpenStack Ironic</strong> offers bare metal as a Nova flavor. It's also the engine behind <strong>Metal3</strong>, which lets the Kubernetes Cluster API provision physical nodes.</li>
<li><strong>Tinkerbell</strong> (a CNCF project that began at Equinix Metal) runs workflows of containerized actions: stream an image, write cloud-init, reboot.</li>
<li>Foreman and Cobbler are older and still common in enterprises.</li>
</ul>
<blockquote>💡 Real world: a rogue DHCP server on the provisioning VLAN (a developer's home router, a VM with dnsmasq) makes servers boot into the wrong installer, or into none. Keep provisioning on its own VLAN and enable DHCP snooping on the access switches.</blockquote>
<p>The server is installed. Now it has to stay healthy for about five years.</p>`,
        he: `<p>לשרת חדש יש דיסק ריק, ולכן הוא לא יכול לעלות לבד. הרעיון הוא לתת לכרטיס הרשת שלו למצוא installer. עקוב אחרי השרשרת, שבה כל שלב יודע רק מספיק כדי להפעיל את הבא:</p>
<ol>
<li>ה-BMC קובע שה-boot הבא יהיה מהרשת ועושה power cycle לשרת.</li>
<li>ה-firmware של <strong>PXE</strong> בכרטיס הרשת שולח DHCPDISCOVER עם option 60 <code>PXEClient</code> ועם option 93, ארכיטקטורת הלקוח (0 = legacy BIOS, 7 = UEFI x64).</li>
<li>שרת ה-DHCP עונה עם IP, עם <code>next-server</code> (שרת ה-TFTP), ועם שם קובץ ה-boot ב-option 67.</li>
<li>הכרטיס מושך bootloader קטן ב-<strong>TFTP</strong> (UDP 69, איטי ובלי אימות). בדרך כלל זה <strong>iPXE</strong>, שטוען את כל השאר ב-<strong>HTTP</strong>. ההעברה מהירה עד פי 100, ואפשר לכתוב ל-iPXE סקריפט ולבחור קונפיגורציה לפי MAC.</li>
<li>ה-kernel וה-initrd מעלים <strong>installer אוטומטי</strong>: kickstart ב-RHEL, ו-autoinstall עם cloud-init ב-Ubuntu. (Talos ו-Flatcar כותבים image ישר לדיסק.) הוא מחלק את הדיסק, מתקין, רושם את ה-node ועושה reboot ל-OS.</li>
</ol>
<p>שני קבצים קטנים מממשים את שלבים 3 עד 5. בחלק של dnsmasq שים לב שהתשובה תלויה במי ששואל, הכרטיס או iPXE:</p>
<pre># dnsmasq: BIOS/UEFI get iPXE over TFTP, iPXE itself gets a script over HTTP
dhcp-range=10.20.0.100,10.20.0.200,12h
dhcp-match=set:efi64,option:client-arch,7
dhcp-userclass=set:ipxe,iPXE
dhcp-boot=tag:!ipxe,tag:efi64,ipxe.efi
dhcp-boot=tag:!ipxe,tag:!efi64,undionly.kpxe
dhcp-boot=tag:ipxe,http://10.20.0.5/boot.ipxe
enable-tftp
tftp-root=/srv/tftp

# boot.ipxe
#!ipxe
kernel http://10.20.0.5/ubuntu/vmlinuz root=/dev/ram0 ramdisk_size=1500000 ip=dhcp url=http://10.20.0.5/ubuntu/live-server.iso cloud-config-url=/dev/null autoinstall ds=nocloud-net;s=http://10.20.0.5/ai/\${mac}/
initrd http://10.20.0.5/ubuntu/initrd
boot</pre>
<p>השורה עם <code>tag:ipxe</code> נראית שולית, והיא מונעת את הבאג הנפוץ ביותר ביום הראשון. בלעדיה, PXE טוען iPXE, הוא שואל שוב את ה-DHCP, מקבל שוב iPXE, וכן הלאה לנצח. בקובץ השני, <code>url=</code> אומר ל-installer של Ubuntu איפה ה-ISO שלו, ו-<code>ds=nocloud-net</code> מצביע על קובץ התשובות של השרת הזה, לפי ה-MAC שלו.</p>
<p>מעט צוותים מתחזקים את כל זה ידנית לאורך זמן. הכלים האלה עוטפים את התהליך ב-API וב-inventory:</p>
<ul>
<li><strong>MAAS</strong> (של Canonical) מגלה שרתים, עושה להם commissioning (מתעד ובודק את החומרה) ומתקין Ubuntu, RHEL או Windows. זה מרגיש כמו API של ענן מעל ה-racks שלך.</li>
<li><strong>OpenStack Ironic</strong> מציע bare metal בתור flavor של Nova. הוא גם המנוע מאחורי <strong>Metal3</strong>, שמאפשר ל-Cluster API של Kubernetes לעשות provisioning ל-nodes פיזיים.</li>
<li><strong>Tinkerbell</strong> (פרויקט של CNCF שהתחיל ב-Equinix Metal) מריץ workflows של פעולות בקונטיינרים: להזרים image, לכתוב cloud-init, לעשות reboot.</li>
<li>Foreman ו-Cobbler ותיקים יותר, ועדיין נפוצים בארגונים גדולים.</li>
</ul>
<blockquote>💡 מהשטח: שרת DHCP פיראטי על ה-VLAN של ה-provisioning (ראוטר ביתי של מפתח, VM עם dnsmasq) גורם לשרתים לעלות ל-installer הלא נכון, או לא לעלות לשום installer. השאר את ה-provisioning על VLAN משלו והפעל DHCP snooping על ה-access switches.</blockquote>
<p>השרת מותקן. עכשיו הוא צריך להישאר בריא בערך חמש שנים.</p>`
      }
    },
    {
      h: { en: "Five years with the same server", he: "חמש שנים עם אותו שרת" },
      body: {
        en: `<p>Hardware failures follow a bathtub curve: many at the start, few in the middle, many again at the end. You want the early ones to happen before customers arrive, so new servers go through a <strong>burn-in</strong>: 24-72 hours of <code>stress-ng</code> (CPU), memtester or MemTest86 (RAM), <code>fio</code> on every drive and a GPU burn for accelerators, while you watch the event log and the SMART counters.</p>
<p>After that, parts fail at a steady rate. These are ballpark figures from large fleets. In the notes, look for the signal that warns you before the failure:</p>
<table>
<tr><th>Component</th><th>Rate</th><th>Notes</th></tr>
<tr><td>HDD</td><td>~1-2% AFR</td><td>Backblaze's fleet: ~1.5% annualized; spikes in year 1 and after year 5</td></tr>
<tr><td>Datacenter SSD/NVMe</td><td>~0.5-1% AFR</td><td>Watch percentage used (wear) and media errors in <code>smartctl -a</code></td></tr>
<tr><td>DIMM</td><td>~8% of DIMMs see correctable errors per year (Google, 2009)</td><td>A rising correctable-ECC count predicts an uncorrectable crash - replace early</td></tr>
<tr><td>PSU, fans, optics</td><td>Low, but you have many</td><td>Redundant PSUs make these non-events if monitored</td></tr>
</table>
<p>One server may run for years without a problem. With hundreds, replacing parts is a weekly routine, and it needs a process. The vendor replaces failed parts under a support contract (an <strong>RMA</strong>), on the next business day or within 4 hours for critical ones. Keep 2-5% spares on site so you don't have to wait. Keep failed drives, or destroy them, instead of shipping customer data back.</p>
<p><strong>Firmware</strong> needs care too: the BIOS, BMC, NIC, drives and RAID controller all get CVEs and bug fixes. Hold a baseline per hardware model and roll out changes like any deploy, with a canary rack first.</p>
<p>None of this works if you don't know what you have. The source of truth for rack positions, serials, cables, IPs and power circuits is the <strong>inventory</strong> (you'll also hear CMDB or DCIM). <strong>NetBox</strong>, an open-source DCIM and IPAM, is the de facto standard. Good teams generate DHCP reservations, switch port configurations and monitoring targets <em>from</em> it, so the data can't drift from reality.</p>
<p>On top of these servers many teams run Kubernetes, and then they discover what the cloud was quietly providing:</p>
<ul>
<li><strong>Load balancers.</strong> A Service with <code>type: LoadBalancer</code> stays <code>&lt;pending&gt;</code> forever, because there's no cloud controller. <strong>MetalLB</strong> fills the gap in one of two modes. In <em>L2 mode</em> one node owns the VIP and answers ARP, so all its traffic enters through that node, and failover by gratuitous ARP takes seconds. In <em>BGP mode</em> each node announces the /32 to the top-of-rack routers, which spread traffic across the nodes with ECMP. For the control plane, <strong>kube-vip</strong> gives a floating VIP.</li>
<li><strong>Storage.</strong> There's no EBS. Databases that replicate themselves can use local NVMe (local PersistentVolumes, TopoLVM or OpenEBS LocalPV). For network block storage there's <strong>Rook-Ceph</strong>, which needs fast networking and real operational skill.</li>
<li><strong>Node lifecycle.</strong> Cluster API with Metal3, or an immutable OS such as Talos, makes reinstalling a node routine.</li>
</ul>
<p>The first gap takes only a few lines to fill. This gives MetalLB a range of addresses and tells it to announce them in L2 mode:</p>
<pre>apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata: { name: public, namespace: metallb-system }
spec:
  addresses: ["203.0.113.10-203.0.113.40"]
---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata: { name: public, namespace: metallb-system }
spec:
  ipAddressPools: ["public"]</pre>
<p>From now on a <code>LoadBalancer</code> Service gets an address from the range. Everything we've seen so far, from the PDU to MetalLB, is work that the cloud includes in its price. So what is that price worth?</p>`,
        he: `<p>תקלות חומרה מתנהגות לפי עקומת אמבטיה: הרבה בהתחלה, מעט באמצע, ושוב הרבה בסוף. אתה רוצה שהמוקדמות יקרו לפני שהלקוחות מגיעים, ולכן שרתים חדשים עוברים <strong>burn-in</strong>: בין 24 ל-72 שעות של <code>stress-ng</code> (CPU), memtester או MemTest86 (זיכרון), <code>fio</code> על כל דיסק ו-GPU burn למאיצים, ובזמן הזה עוקבים אחרי לוג האירועים ומוני ה-SMART.</p>
<p>אחרי זה חלקים נשברים בקצב קבוע. אלה מספרים בערך, מציים גדולים. בעמודת ההערות חפש את הסימן שמזהיר אותך לפני התקלה:</p>
<table>
<tr><th>רכיב</th><th>שיעור</th><th>הערות</th></tr>
<tr><td>HDD</td><td>כ-1-2% AFR</td><td>בצי של Backblaze: כ-1.5% בשנה; קפיצות בשנה הראשונה ואחרי שנה 5</td></tr>
<tr><td>SSD או NVMe של datacenter</td><td>כ-0.5-1% AFR</td><td>תעקוב אחרי percentage used (שחיקה) ו-media errors ב-<code>smartctl -a</code></td></tr>
<tr><td>DIMM</td><td>כ-8% מה-DIMMs רואים correctable errors בשנה (Google, 2009)</td><td>מספר correctable ECC שעולה מנבא קריסה מ-uncorrectable - תחליף מוקדם</td></tr>
<tr><td>ספקי כוח, מאווררים, optics</td><td>נמוך, אבל יש לך הרבה</td><td>ספקי כוח כפולים הופכים את זה ללא-אירוע, אם מנטרים</td></tr>
</table>
<p>שרת אחד יכול לרוץ שנים בלי בעיה. כשיש מאות, החלפת חלקים היא שגרה שבועית, והיא צריכה תהליך. היצרן מחליף חלקים תקולים לפי חוזה תמיכה (<strong>RMA</strong>), ביום העסקים הבא או תוך 4 שעות לרכיבים קריטיים. החזק באתר 2-5% חלקי חילוף כדי לא לחכות. דיסקים תקולים שמור אצלך או השמד, ואל תשלח בחזרה דאטה של לקוחות.</p>
<p>גם <strong>firmware</strong> דורש טיפול: ל-BIOS, ל-BMC, לכרטיס הרשת, לדיסקים ולבקר ה-RAID יוצאים CVEs ותיקוני באגים. החזק baseline לכל דגם חומרה, והפץ שינויים כמו כל deploy, קודם ל-rack אחד של canary.</p>
<p>כל זה לא עובד אם אתה לא יודע מה יש לך. מקור האמת למיקום ב-rack, למספרים סידוריים, לכבלים, ל-IPs ולמעגלי החשמל הוא ה-<strong>inventory</strong> (תשמע גם CMDB או DCIM). <strong>NetBox</strong>, כלי קוד פתוח ל-DCIM ול-IPAM, הוא הסטנדרט בפועל. צוותים טובים מייצרים <em>ממנו</em> הזמנות DHCP, הגדרות של ports ב-switches ויעדי ניטור, וכך הנתונים לא מתרחקים מהמציאות.</p>
<p>מעל השרתים האלה הרבה צוותים מריצים Kubernetes, ואז הם מגלים מה הענן סיפק להם בשקט:</p>
<ul>
<li><strong>Load balancers.</strong> ה-Service שהגדרת עם <code>type: LoadBalancer</code> נשאר <code>&lt;pending&gt;</code> לנצח, כי אין cloud controller. <strong>MetalLB</strong> ממלא את החסר באחד משני מצבים. ב<em>מצב L2</em>, ה-VIP שייך ל-node אחד שעונה ל-ARP, ולכן כל התעבורה שלו נכנסת דרך ה-node הזה, ו-failover בעזרת gratuitous ARP לוקח שניות. ב<em>מצב BGP</em>, כל node מכריז על ה-/32 ל-routers של ה-top-of-rack, והם מפזרים את התעבורה בין ה-nodes ב-ECMP. ל-control plane, <strong>kube-vip</strong> נותן VIP צף.</li>
<li><strong>אחסון.</strong> אין EBS. בסיסי נתונים שעושים replication בעצמם יכולים להשתמש ב-NVMe מקומי (local PersistentVolumes, TopoLVM או OpenEBS LocalPV). ל-block storage ברשת יש <strong>Rook-Ceph</strong>, שדורש רשת מהירה ויכולת תפעול אמיתית.</li>
<li><strong>מחזור החיים של node.</strong> Cluster API עם Metal3, או OS שהוא immutable כמו Talos, הופכים התקנה מחדש של node לשגרה.</li>
</ul>
<p>את הפער הראשון ממלאים בכמה שורות. ההגדרה הזאת נותנת ל-MetalLB טווח כתובות ואומרת לו להכריז עליהן במצב L2:</p>
<pre>apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata: { name: public, namespace: metallb-system }
spec:
  addresses: ["203.0.113.10-203.0.113.40"]
---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata: { name: public, namespace: metallb-system }
spec:
  ipAddressPools: ["public"]</pre>
<p>מעכשיו כל Service מסוג <code>LoadBalancer</code> מקבל כתובת מהטווח. כל מה שראינו עד כאן, מה-PDU ועד MetalLB, הוא עבודה שהענן כולל במחיר. אז כמה המחיר הזה שווה?</p>`
      }
    },
    {
      h: { en: "The answer for the finance team", he: "התשובה לצוות הכספים" },
      body: {
        en: `<p>Take one big node that is busy around the clock, and compare what it costs per month in each place. These are rough US prices. Look at two rows: the compute total and the egress:</p>
<table>
<tr><th></th><th>Bare metal in colo</th><th>Cloud (AWS r7a.32xlarge-class: 128 cores, 1 TiB)</th></tr>
<tr><td>Hardware</td><td>2× 64-core EPYC, 1 TB RAM, 4× 3.84 TB NVMe ≈ $30k → /60 months = <strong>$500/mo</strong></td><td>-</td></tr>
<tr><td>Power + space</td><td>~0.8 kW × ~$250/kW = <strong>$200/mo</strong></td><td>included</td></tr>
<tr><td>Network share (ToR, transit, cross-connects)</td><td><strong>~$100/mo</strong></td><td>included (egress extra)</td></tr>
<tr><td>Compute total</td><td><strong>~$800/mo</strong> + people</td><td>~$7,000/mo on-demand, ~$2,800-3,000/mo with a 3-year commitment</td></tr>
<tr><td>Egress 100 TB/mo</td><td>IP transit ~$0.20-0.50 per Mbps (95th percentile); ~300 Mbps avg → <strong>~$150-300/mo</strong></td><td>~$0.05-0.09/GB → <strong>~$6,000-7,000/mo</strong></td></tr>
</table>
<p>The metal column is much cheaper, and egress makes the gap larger still. Notice also which cloud price is the fair one: not on-demand, but the price with a 3-year commitment, because with a server you commit too.</p>
<p>The table is missing a line, though: <strong>people</strong>. Someone has to own procurement, racking, firmware, spares, the provisioning stack and a 24/7 on-call for hardware. That's roughly 2-4 engineers before the first server pays off. It's why the break-even is usually somewhere around a cloud bill of $1-2M per year of <em>steady</em> compute. A public example is 37signals (Basecamp, HEY), which moved off AWS compute in 2023 with a bill of ~$3.2M per year and projected savings of ~$7M over five years.</p>
<p><strong>Bare metal wins</strong> when one or more of these is true:</p>
<ul>
<li>The load is steady and predictable, a baseline that never scales to zero.</li>
<li>The egress is huge: video, a CDN origin, game patches, data exports.</li>
<li>GPUs run 24/7. An 8× H100 server costs ~$250-300k and draws ~10 kW. Renting the same GPUs at ~$3 per GPU-hour is ~$17.5k per month, so at high utilization owning pays back in well under 2 years.</li>
<li>You need hardware the cloud doesn't sell, or strict data residency or latency (trading, telco edge).</li>
</ul>
<p><strong>The cloud wins</strong> when the load is spiky or unknown, when the team is small, or when you lean on managed services (databases, queues, IAM, 30 regions). It also wins when speed of change matters more than unit cost, or when hardware lead times (8-16 weeks, longer for GPUs) would block the business. Many companies end up hybrid: the steady base on metal, bursts and managed services in the cloud.</p>
<blockquote>💡 Real world: the most common failure on bare metal isn't hardware, it's capacity planning. Order too little, and you can't ship a feature for 3 months. Order too much, and you've prepaid for idle racks. Track utilization weekly, and keep ~20-30% headroom plus a way to burst into the cloud.</blockquote>
<p>So go back to the finance team with questions before numbers. Which part of our load never goes down? How much of the bill is egress? Who will answer when a power supply fails at night? If the steady part is large and you have the people, a colo deserves a real calculation. If not, there's usually more to save first with <a href="#/lesson/cloud-finops">cloud cost optimization</a>. And if you'll be the one with the hardware, continue with <a href="#/lesson/raid-levels-deep">RAID levels</a>, which decide what happens to the data when a disk fails.</p>`,
        he: `<p>קח node אחד גדול שעסוק מסביב לשעון, והשווה כמה הוא עולה לחודש בכל מקום. אלה מחירים גסים בארה"ב. הסתכל על שתי שורות, סה"כ ה-compute וה-egress:</p>
<table>
<tr><th></th><th>Bare metal ב-colo</th><th>ענן (בסגנון AWS r7a.32xlarge: 128 ליבות, 1TiB)</th></tr>
<tr><td>חומרה</td><td>2× EPYC של 64 ליבות, 1TB RAM, 4× NVMe של 3.84TB ≈ $30k ← חלקי 60 חודשים = <strong>$500 לחודש</strong></td><td>-</td></tr>
<tr><td>חשמל ומקום</td><td>כ-0.8kW × כ-$250 ל-kW = <strong>$200 לחודש</strong></td><td>כלול</td></tr>
<tr><td>חלק ברשת (ToR, transit, cross-connects)</td><td><strong>כ-$100 לחודש</strong></td><td>כלול (egress בנפרד)</td></tr>
<tr><td>סה"כ compute</td><td><strong>כ-$800 לחודש</strong> ועוד אנשים</td><td>כ-$7,000 לחודש on-demand, כ-$2,800-3,000 לחודש עם התחייבות ל-3 שנים</td></tr>
<tr><td>Egress של 100TB בחודש</td><td>IP transit בכ-$0.20-0.50 ל-Mbps (אחוזון 95); ממוצע כ-300Mbps ← <strong>כ-$150-300 לחודש</strong></td><td>כ-$0.05-0.09 ל-GB ← <strong>כ-$6,000-7,000 לחודש</strong></td></tr>
</table>
<p>העמודה של ה-metal זולה בהרבה, וה-egress עוד מגדיל את הפער. שים לב גם איזה מחיר ענן הוא ההוגן להשוואה: לא on-demand, אלא המחיר עם התחייבות ל-3 שנים, כי גם בקניית שרת אתה מתחייב.</p>
<p>אבל בטבלה חסרה שורה: <strong>אנשים</strong>. מישהו צריך להיות אחראי על הרכש, על ההתקנה ב-racks, על firmware, על חלקי חילוף, על ה-stack של ה-provisioning ועל on-call לחומרה 24/7. אלה בערך 2-4 מהנדסים לפני שהשרת הראשון מחזיר את עצמו. לכן נקודת האיזון נמצאת בדרך כלל סביב חשבון ענן של $1-2M בשנה על compute <em>יציב</em>. דוגמה פומבית היא 37signals (החברה של Basecamp ושל HEY), שהעבירה את ה-compute שלה מ-AWS ב-2023 עם חשבון של כ-$3.2M בשנה, וצפתה חיסכון של כ-$7M על פני חמש שנים.</p>
<p><strong>Bare metal מנצח</strong> כשמתקיים לפחות אחד מאלה:</p>
<ul>
<li>העומס יציב וצפוי, baseline שאף פעם לא יורד לאפס.</li>
<li>ה-egress עצום: וידאו, origin של CDN, עדכוני משחקים, ייצוא דאטה.</li>
<li>יש GPUs שרצים 24/7. שרת 8× H100 עולה כ-$250-300k וצורך כ-10kW. לשכור את אותם GPUs בכ-$3 לשעת GPU עולה כ-$17.5k לחודש, ולכן בניצולת גבוהה הבעלות מחזירה את עצמה בהרבה פחות משנתיים.</li>
<li>אתה צריך חומרה שהענן לא מוכר, או דרישות מחמירות של ריבונות דאטה או latency (מסחר, telco edge).</li>
</ul>
<p><strong>הענן מנצח</strong> כשהעומס קופצני או לא ידוע, כשהצוות קטן, או כשאתה נשען על managed services (בסיסי נתונים, תורים, IAM וגם 30 regions). הוא מנצח גם כשמהירות השינוי חשובה יותר מעלות היחידה, או כשזמני האספקה של חומרה (8-16 שבועות, ויותר ל-GPUs) יתקעו את העסק. הרבה חברות מגיעות למצב היברידי: הבסיס היציב על metal, והקפיצות וה-managed services בענן.</p>
<blockquote>💡 מהשטח: התקלה הנפוצה ביותר ב-bare metal היא לא בחומרה, אלא בתכנון הקיבולת. אם תזמין מעט מדי, לא תוכל לשחרר פיצ'ר במשך 3 חודשים. אם תזמין יותר מדי, שילמת מראש על racks שלא עובדים. עקוב אחרי הניצולת כל שבוע, והשאר מרווח של כ-20-30% ועוד מסלול burst לענן.</blockquote>
<p>חזור אם כן לצוות הכספים עם שאלות לפני מספרים. איזה חלק מהעומס שלנו אף פעם לא יורד? כמה מהחשבון הוא egress? מי יענה כשספק כוח ייפול בלילה? אם החלק היציב גדול ויש לך את האנשים, colo מצדיק חישוב רציני. אם לא, בדרך כלל אפשר לחסוך קודם יותר עם <a href="#/lesson/cloud-finops">אופטימיזציה של עלויות הענן</a>. ואם החומרה תהיה באחריותך, המשך לשיעור על <a href="#/lesson/raid-levels-deep">רמות RAID</a>, שקובעות מה קורה לדאטה כשדיסק נופל.</p>`
      }
    }
  ],
  diagram: `   Utility A ──UPS A──PDU-A ─┐                  ┌─ PDU-B──UPS B── Utility B
                             │   RACK R07 (42U) │
        U42 [ToR leaf-1  ]───┼── 2x100G up to spines (prod / data network)
        U41 [ToR leaf-2  ]───┤
        U40 [mgmt switch ]───┼── OOB network: BMC ports only -> bastion/VPN
        U39 [patch panel ]   │
        U22 [server  PSU1 ←A │ PSU2 ←B]  eth: 2x25G bond0 -> leaf-1/leaf-2 (MLAG)
            [        BMC ────┘ (iDRAC/iLO) -> mgmt switch, Redfish/IPMI]
        ...
   COLD AISLE (front, ~24 C) -> servers -> HOT AISLE (rear, ~40 C) -> CRAH units

   Provisioning: BMC "bootdev pxe" -> NIC PXE -> DHCP -> TFTP (iPXE) -> HTTP (kernel, initrd) -> autoinstall -> reboot -> join cluster`,
  handsOn: [
    { cmd: "sudo dmidecode -t system -t memory | grep -E 'Manufacturer|Product|Serial|Size|Locator' | head -20", what: { en: "Read the hardware inventory from the server itself: vendor, model, serial number and which DIMM sits in which slot - what you paste into an RMA ticket.", he: "לקרוא את ה-inventory של החומרה מהשרת עצמו: יצרן, דגם, מספר סידורי ואיזה DIMM יושב באיזה slot - מה שמדביקים בטיקט RMA." } },
    { cmd: "sudo ipmitool sel elist | tail -20 && sudo ipmitool sdr type 'Power Supply'", what: { en: "Local IPMI (no network): the hardware event log with readable timestamps, and PSU status - redundancy lost shows up here before anything breaks.", he: "IPMI מקומי (בלי רשת): לוג אירועי החומרה עם זמנים קריאים, ומצב ספקי הכוח - אובדן שרידות מופיע כאן לפני שמשהו נשבר." } },
    { cmd: "sudo smartctl -a /dev/nvme0 | grep -Ei 'percentage used|media|critical|power on'", what: { en: "NVMe health: wear percentage, media errors and critical warnings - the data you need to decide on proactive replacement.", he: "בריאות ה-NVMe: אחוז שחיקה, media errors ו-critical warnings - הנתונים שצריך כדי להחליט על החלפה מונעת." } },
    { cmd: "sudo edac-util -v || grep . /sys/devices/system/edac/mc/mc*/ce_count", what: { en: "Correctable memory-error counters per memory controller. A count that keeps climbing on one DIMM means replace it before it turns uncorrectable.", he: "counters של שגיאות זיכרון correctable לכל memory controller. מספר שממשיך לעלות על DIMM אחד אומר להחליף אותו לפני שזה יהפוך ל-uncorrectable." } }
  ],
  mnemonic: {
    en: "Power before space, A and B under half, BMC on its own LAN, PXE → TFTP → HTTP → install. Metal for the steady baseline, cloud for the spikes.",
    he: "חשמל לפני מקום, A ו-B מתחת לחצי, BMC ב-LAN משלו, PXE ← TFTP ← HTTP ← install. metal ל-baseline היציב, ענן לקפיצות."
  },
  pitfalls: [
    { en: "Loading both power feeds above 50%: it all works until one feed fails and the other trips from the doubled load, taking the whole rack down despite dual PSUs.", he: "להעמיס את שני קווי החשמל מעל 50%: הכל עובד עד שקו אחד נופל והשני קופץ מהעומס הכפול, ומפיל את כל ה-rack למרות ספקי כוח כפולים." },
    { en: "Putting BMCs on the production network or the Internet: IPMI hash disclosure and default passwords make them a top breach path, and a compromised BMC survives OS reinstalls.", he: "לשים BMCs על רשת הפרודקשן או על האינטרנט: חשיפת ה-hash של IPMI וסיסמאות ברירת מחדל הופכות אותם לדרך פריצה מובילה, ו-BMC שנפרץ שורד התקנה מחדש של ה-OS." },
    { en: "Comparing a server's purchase price with an on-demand cloud price: compare against 3-year committed pricing, and add people, spares, network, power and capacity headroom on the metal side.", he: "להשוות מחיר קנייה של שרת למחיר on-demand בענן: תשווה למחיר עם התחייבות ל-3 שנים, ותוסיף בצד ה-metal אנשים, חלקי חילוף, רשת, חשמל ומרווח קיבולת." },
    { en: "Skipping burn-in and firmware baselines: early-life failures and mixed firmware versions then show up as 'random' production flakiness that is very hard to pin down.", he: "לדלג על burn-in ועל baseline של firmware: תקלות של תחילת חיים וגרסאות firmware מעורבבות מופיעות אחר כך כ'חוסר יציבות אקראי' בפרודקשן שקשה מאוד לאתר." }
  ],
  interview: [
    {
      q: { en: "A server in a colo 2,000 km away is hung and doesn't answer SSH. Walk me through recovering it without remote hands.", he: "שרת ב-colo במרחק 2,000 ק\"מ תקוע ולא עונה ל-SSH. תסביר איך תשחזר אותו בלי remote hands." },
      a: { en: "Go through the out-of-band network to the BMC. Check power state and the SEL (ipmitool sel elist / Redfish LogServices) for ECC, PSU or thermal events. Open serial-over-LAN or the virtual console to see whether it's a kernel panic, stuck boot, or emergency shell. If needed, power cycle via IPMI/Redfish; if the OS is broken, set bootdev to PXE or mount a rescue ISO as virtual media and repair or reprovision. Only if the BMC itself is unreachable do you need hands (or a smart PDU outlet power cycle).", he: "נכנסים דרך רשת ה-out-of-band ל-BMC. בודקים מצב חשמל ואת ה-SEL (ipmitool sel elist או LogServices ב-Redfish) לאירועי ECC, ספק כוח או חום. פותחים serial-over-LAN או את הקונסולה הווירטואלית כדי לראות אם זה kernel panic, boot תקוע או emergency shell. אם צריך, power cycle דרך IPMI או Redfish; אם ה-OS שבור, קובעים bootdev ל-PXE או מחברים ISO של rescue כ-virtual media ומתקנים או עושים provisioning מחדש. רק אם ה-BMC עצמו לא נגיש צריך ידיים (או power cycle לשקע ב-smart PDU)." }
    },
    {
      q: { en: "Why does type: LoadBalancer stay pending on a bare-metal Kubernetes cluster, and how do MetalLB's two modes differ?", he: "למה type: LoadBalancer נשאר pending ב-cluster של Kubernetes על bare metal, ומה ההבדל בין שני המצבים של MetalLB?" },
      a: { en: "There is no cloud controller manager to create an external load balancer. MetalLB assigns IPs from a pool and announces them. In L2 mode one elected node answers ARP for the VIP (gratuitous ARP on failover, a few seconds); simple, works with any switch, but all traffic for that VIP enters through one node. In BGP mode every node running the service peers with the top-of-rack routers and announces a /32, so the routers ECMP across nodes - real load spreading and faster failover, but you need routers that speak BGP and network team buy-in.", he: "אין cloud controller manager שייצור load balancer חיצוני. MetalLB מקצה IPs מתוך pool ומכריז עליהם. במצב L2, node נבחר אחד עונה ל-ARP של ה-VIP (gratuitous ARP ב-failover, כמה שניות); פשוט, עובד עם כל switch, אבל כל התעבורה ל-VIP נכנסת דרך node אחד. במצב BGP כל node שמריץ את השירות עושה peering עם ה-routers של ה-top-of-rack ומכריז על /32, וה-routers עושים ECMP בין ה-nodes - פיזור עומס אמיתי ו-failover מהיר יותר, אבל צריך routers שמדברים BGP ושיתוף פעולה של צוות הרשת." }
    },
    {
      q: { en: "Your CFO asks whether to move off the cloud. What do you need to know before answering?", he: "ה-CFO שואל אם לעזוב את הענן. מה אתה צריך לדעת לפני שאתה עונה?" },
      a: { en: "The shape of the load (steady baseline vs spikes; what fraction never scales down), what the bill is made of (compute vs egress vs managed services - you can't easily replace managed DBs and IAM), current commitment discounts, growth forecast and how far ahead we can plan hardware, GPU needs, compliance/residency, and whether we have or can hire people for hardware ops. Usually the answer is hybrid: move the steady, egress-heavy or GPU baseline, keep spiky and managed-service-heavy workloads in the cloud.", he: "צורת העומס (baseline יציב מול קפיצות; איזה חלק אף פעם לא יורד), ממה מורכב החשבון (compute מול egress מול managed services - קשה להחליף בסיסי נתונים מנוהלים ו-IAM), הנחות התחייבות קיימות, תחזית צמיחה וכמה זמן מראש אפשר לתכנן חומרה, צורך ב-GPUs, רגולציה וריבונות דאטה, והאם יש לנו או שנוכל לגייס אנשים לתפעול חומרה. בדרך כלל התשובה היא היברידי: להעביר את ה-baseline היציב, כבד ה-egress או ה-GPU, ולהשאיר בענן את מה שקופצני ונשען על managed services." }
    }
  ],
  quiz: [
    {
      q: { en: "A rack has A and B feeds, each rated 8.6 kW usable. What's the maximum safe IT load for the rack?", he: "ל-rack יש קווי A ו-B, כל אחד עם 8.6kW שמישים. מה העומס המקסימלי הבטוח ל-rack?" },
      options: [
        { en: "17.2 kW - both feeds add up", he: "17.2kW - שני הקווים מצטברים" },
        { en: "8.6 kW - either feed must carry the whole rack alone", he: "8.6kW - כל קו צריך להיות מסוגל לשאת את כל ה-rack לבד" },
        { en: "4.3 kW - half of one feed", he: "4.3kW - חצי מקו אחד" },
        { en: "12.9 kW - 75% of the total", he: "12.9kW - 75% מהסך" }
      ],
      answer: 1,
      explain: { en: "Redundancy means surviving the loss of one feed, so the total rack load must fit on one feed: 8.6 kW, i.e. each feed runs at most ~50% in normal operation. 17.2 kW works only until one feed fails, then the other trips too.", he: "שרידות אומרת לשרוד אובדן של קו אחד, אז כל העומס של ה-rack חייב להיכנס בקו אחד: 8.6kW, כלומר כל קו עובד לכל היותר בכ-50% בשגרה. 17.2kW עובד רק עד שקו אחד נופל, ואז גם השני קופץ." }
    },
    {
      q: { en: "What is the BMC (iDRAC/iLO) and why does it matter?", he: "מה זה BMC (iDRAC או iLO) ולמה זה חשוב?" },
      options: [
        { en: "A RAID controller that mirrors the boot disk", he: "בקר RAID שעושה mirror לדיסק ה-boot" },
        { en: "An independent management computer on the motherboard that controls power, console and media even when the OS is dead or the server is off", he: "מחשב ניהול עצמאי על לוח האם ששולט בחשמל, בקונסולה וב-media גם כשה-OS מת או שהשרת כבוי" },
        { en: "A BIOS setting that enables PXE boot", he: "הגדרת BIOS שמאפשרת PXE boot" },
        { en: "The hypervisor layer that cloud providers run", he: "שכבת ה-hypervisor שספקי ענן מריצים" }
      ],
      answer: 1,
      explain: { en: "The BMC is a separate always-on controller with its own network port, reachable via IPMI or Redfish. It's what makes remote power cycling, serial-over-LAN, virtual media and automated provisioning possible.", he: "ה-BMC הוא בקר נפרד שתמיד דולק, עם port רשת משלו, ונגיש ב-IPMI או ב-Redfish. הוא מה שמאפשר power cycle מרחוק, serial-over-LAN, virtual media ו-provisioning אוטומטי." }
    },
    {
      q: { en: "What's the correct order of a typical network install?", he: "מה הסדר הנכון של התקנה טיפוסית מהרשת?" },
      options: [
        { en: "TFTP → DHCP → PXE → installer", he: "TFTP → DHCP → PXE → installer" },
        { en: "PXE firmware → DHCP (IP + next-server + filename) → TFTP bootloader/iPXE → HTTP kernel+initrd → automated installer", he: "PXE firmware ← DHCP (IP, next-server ושם קובץ) ← TFTP ל-bootloader או iPXE ← HTTP ל-kernel ו-initrd ← installer אוטומטי" },
        { en: "DNS → HTTP → PXE → TFTP", he: "DNS → HTTP → PXE → TFTP" },
        { en: "BMC downloads the OS image and writes it to disk directly", he: "ה-BMC מוריד את ה-image של ה-OS וכותב אותו ישירות לדיסק" }
      ],
      answer: 1,
      explain: { en: "The NIC's PXE ROM needs an IP and to know where to fetch from (DHCP), then pulls a small loader over TFTP; iPXE switches to HTTP for the heavy kernel/initrd, which boots the unattended installer.", he: "ה-PXE ROM של הכרטיס צריך IP ולדעת מאיפה למשוך (DHCP), ואז מושך loader קטן ב-TFTP; iPXE עובר ל-HTTP בשביל ה-kernel וה-initrd הכבדים, שמעלים את ה-installer האוטומטי." }
    },
    {
      q: { en: "Which workload is the strongest case for bare metal over cloud?", he: "איזה workload הוא המקרה החזק ביותר ל-bare metal על פני ענן?" },
      options: [
        { en: "A new startup's API with unknown traffic", he: "API של סטארט-אפ חדש עם תעבורה לא ידועה" },
        { en: "A Black Friday shop that needs 10× capacity for 3 days a year", he: "חנות ל-Black Friday שצריכה פי 10 קיבולת ל-3 ימים בשנה" },
        { en: "A video platform serving a steady 2 PB/month of egress from a constant fleet", he: "פלטפורמת וידאו שמגישה egress יציב של 2PB בחודש מצי קבוע" },
        { en: "An internal tool used by 20 people", he: "כלי פנימי ש-20 אנשים משתמשים בו" }
      ],
      answer: 2,
      explain: { en: "Steady load plus massive egress is where cloud pricing hurts most: ~$0.05/GB × 2 PB is ~$100k/month, versus a few thousand dollars of IP transit. Spiky, unknown or tiny workloads favor the cloud.", he: "עומס יציב ועוד egress עצום זה בדיוק איפה שתמחור הענן כואב הכי הרבה: כ-$0.05 ל-GB כפול 2PB זה כ-$100k לחודש, לעומת כמה אלפי דולרים של IP transit. עומסים קופצניים, לא ידועים או קטנים מעדיפים ענן." }
    }
  ],
  related: ["vms", "linux-boot-rescue", "disks-hdd-ssd-nvme", "raid-levels-deep", "cloud-models", "cloud-finops", "cloud-data-transfer-costs", "ai-gpu-clusters", "k8s-services", "net-l2-switching"]
});

/* ------------------------------------------------------------ Glossary */
INFRA.glossary.push({ term: "VLAN", track: "networking", def: { en: "Virtual LAN: an 802.1Q tag (12-bit ID, 4094 usable) that splits one physical switch network into separate broadcast domains; traffic between VLANs must be routed.", he: "Virtual LAN: tag של 802.1Q (מזהה של 12 ביט, 4094 שמישים) שמפצל רשת switches פיזית אחת לכמה broadcast domains נפרדים; תעבורה בין VLANs חייבת לעבור routing." }, lesson: "net-l2-switching" });
INFRA.glossary.push({ term: "ARP", track: "networking", def: { en: "Address Resolution Protocol: broadcasts 'who has this IPv4 address?' to learn the MAC on the local segment; gratuitous ARP announces an IP move (VIP failover).", he: "Address Resolution Protocol: שולח broadcast של 'למי יש את כתובת ה-IPv4 הזאת?' כדי ללמוד את ה-MAC ב-segment המקומי; gratuitous ARP מכריז על מעבר של IP (failover של VIP)." }, lesson: "net-l2-switching" });
INFRA.glossary.push({ term: "LACP", track: "networking", def: { en: "Link Aggregation Control Protocol (802.3ad): negotiates a bundle of links between a host and switch(es); flows are hashed onto members, so one flow never exceeds one link's speed.", he: "Link Aggregation Control Protocol (802.3ad): מנהל משא ומתן על איגוד links בין שרת ל-switch; ה-flows מתחלקים לפי hash בין החברים, אז flow אחד אף פעם לא עובר את המהירות של link אחד." }, lesson: "net-l2-switching" });
INFRA.glossary.push({ term: "Spanning Tree (STP)", track: "networking", def: { en: "Protocol that elects a root bridge and blocks redundant switch links so Ethernet (which has no TTL) can't form a broadcast loop; RSTP converges in seconds instead of 30-50 s.", he: "פרוטוקול שבוחר root bridge וחוסם links כפולים בין switches, כדי ש-Ethernet (שאין לו TTL) לא ייצור לולאת broadcast; RSTP מתכנס תוך שניות במקום 30-50 שניות." }, lesson: "net-l2-switching" });
INFRA.glossary.push({ term: "BMC", track: "foundations", def: { en: "Baseboard Management Controller (iDRAC, iLO): an always-on controller in a server for remote power, console, virtual media and hardware logs, reached via IPMI or Redfish on an out-of-band network.", he: "Baseboard Management Controller (iDRAC, iLO): בקר שתמיד דולק בשרת, לשליטה מרחוק בחשמל, בקונסולה, ב-virtual media ובלוגי חומרה, נגיש ב-IPMI או ב-Redfish דרך רשת out-of-band." }, lesson: "datacenter-bare-metal" });
INFRA.glossary.push({ term: "PXE boot", track: "foundations", def: { en: "Network boot: the NIC firmware gets an IP and boot file from DHCP, downloads a loader over TFTP (often iPXE, which continues over HTTP) and starts an automated installer.", he: "boot מהרשת: ה-firmware של כרטיס הרשת מקבל IP וקובץ boot מ-DHCP, מוריד loader ב-TFTP (הרבה פעמים iPXE, שממשיך ב-HTTP) ומעלה installer אוטומטי." }, lesson: "datacenter-bare-metal" });
INFRA.glossary.push({ term: "PUE", track: "foundations", def: { en: "Power Usage Effectiveness = total facility power / IT equipment power; 1.0 is perfect, industry average ~1.5, hyperscalers ~1.1.", he: "Power Usage Effectiveness = כל החשמל של המתקן חלקי החשמל של ציוד ה-IT; 1.0 זה מושלם, הממוצע בתעשייה כ-1.5, ה-hyperscalers כ-1.1." }, lesson: "datacenter-bare-metal" });

/* ------------------------------------------------------------ Scenario */
(function () {
  function t(en, he) { return { en: en, he: he }; }
  function c(enLabel, heLabel, next, score, enFb, heFb) {
    return { label: t(enLabel, heLabel), next: next, score: score, feedback: t(enFb, heFb) };
  }
  INFRA.scenarios.push({
    id: "broadcast-storm-loop",
    icon: "🌀",
    title: t("The whole floor is down: a broadcast storm", "כל הקומה למטה: broadcast storm"),
    start: "s1",
    steps: {
      s1: {
        text: t("10:42. Every server and phone on floor 2 and the on-prem lab rack dropped at once. Monitoring shows 300 hosts unreachable, SSH to the floor switch times out, and the one session you get is painfully slow. Someone mentions a contractor was 'tidying up cables' in the lab.",
                "10:42. כל השרתים והטלפונים בקומה 2 וה-rack של המעבדה נפלו בבת אחת. הניטור מראה 300 מחשבים לא נגישים, SSH ל-switch של הקומה עושה timeout, והסשן היחיד שמצליח איטי להחריד. מישהו מזכיר שקבלן 'סידר כבלים' במעבדה."),
        data: `sw-floor2# show processes cpu sorted | include CPU|Hulc|ARP
CPU utilization for five seconds: 99%/71%; one minute: 98%; five minutes: 93%
 PID Runtime(ms)   Invoked      uSecs   5Sec   1Min   5Min TTY Process
 121   918234112  48123411         19 38.42% 37.90% 35.11%   0 Hulc LED Process
  76   501234113  92341234          5 21.07% 20.85% 19.44%   0 ARP Input`,
        choices: [
          c("Check interface counters for where the broadcast traffic is coming from", "לבדוק את ה-counters של ה-interfaces כדי לראות מאיפה מגיע ה-broadcast", "s2", 15,
            "Right. 99% CPU with ARP Input near the top and everything down at once smells like a broadcast storm. Counters will point at the ports.",
            "נכון. 99% CPU עם ARP Input למעלה והכל נופל בבת אחת מריח כמו broadcast storm. ה-counters יצביעו על ה-ports."),
          c("Reload the floor switch to clear the CPU", "לעשות reload ל-switch של הקומה כדי לנקות את ה-CPU", "s1b", -15,
            "A reload takes 5-10 minutes and, if the cause is a physical loop, the storm comes back the second the ports come up.",
            "reload לוקח 5-10 דקות, ואם הסיבה היא לולאה פיזית, ה-storm חוזר בשנייה שה-ports עולים."),
          c("Open a ticket with the ISP - it must be the Internet link", "לפתוח טיקט לספק האינטרנט - זה בטח הקו", "s1b", -10,
            "Internal hosts can't even reach each other on the same switch. This is local, not the WAN.",
            "מחשבים פנימיים לא מצליחים להגיע אחד לשני על אותו switch. זה מקומי, לא ה-WAN.")
        ]
      },
      s1b: {
        text: t("You lose 12 minutes. After the reload the switch comes back, works for about 40 seconds, then CPU pegs at 100% again and everything drops. The cause is clearly still connected.",
                "הפסדת 12 דקות. אחרי ה-reload ה-switch חוזר, עובד בערך 40 שניות, ואז ה-CPU נתקע שוב על 100% והכל נופל. ברור שהסיבה עדיין מחוברת."),
        choices: [
          c("OK - look at interface counters this time", "בסדר - הפעם לבדוק את ה-counters של ה-interfaces", "s2", 5,
            "Better late than never. Evidence before actions.",
            "עדיף מאוחר מאשר אף פעם. ראיות לפני פעולות."),
          c("Reload the distribution switch too", "לעשות reload גם ל-distribution switch", "lose", -20,
            "Now two buildings are dark and the loop is still there.",
            "עכשיו שני בניינים חשוכים והלולאה עדיין שם.")
        ]
      },
      s2: {
        text: t("Two access ports have broadcast counters in the hundreds of millions and climbing tens of thousands per second; everything else looks normal. The log is full of MAC flapping messages.",
                "לשני access ports יש broadcast counters של מאות מיליונים, שעולים בעשרות אלפים בשנייה; כל השאר נראה רגיל. הלוג מלא בהודעות MAC flapping."),
        data: `sw-floor2# show interfaces counters | include Port|Gi1/0/1[12]|Gi1/0/3
Port        InOctets     InUcastPkts  InMcastPkts   InBcastPkts
Gi1/0/3      1203344        10233          221          3412
Gi1/0/11  98123441234      1203412     88123401     912340123
Gi1/0/12  97880012311      1199820     88011220     910887561

sw-floor2# show logging | include MACFLAP
%SW_MATM-4-MACFLAP_NOTIF: Host 0050.56a1.2b3c in vlan 20 is flapping between port Gi1/0/11 and port Gi1/0/12
%SW_MATM-4-MACFLAP_NOTIF: Host 3cfd.feaa.bb01 in vlan 20 is flapping between port Gi1/0/12 and port Gi1/0/11`,
        choices: [
          c("Check STP state and the config on Gi1/0/11 and Gi1/0/12", "לבדוק מצב STP ואת ההגדרות של Gi1/0/11 ו-Gi1/0/12", "s3", 15,
            "Yes. The same MACs bouncing between two ports in one VLAN means those ports are connected to each other somewhere. Why didn't STP block one of them?",
            "כן. אותן כתובות MAC שקופצות בין שני ports באותו VLAN אומר שה-ports האלה מחוברים אחד לשני איפשהו. למה STP לא חסם אחד מהם?"),
          c("Shut down the uplink to the distribution switch to contain it", "לכבות את ה-uplink ל-distribution switch כדי לבודד", "s3", -5,
            "It protects the rest of the campus, but floor 2 stays down and the loop is still alive. You still need the two ports.",
            "זה מגן על שאר הקמפוס, אבל קומה 2 נשארת למטה והלולאה עדיין חיה. עדיין צריך את שני ה-ports.")
        ]
      },
      s3: {
        text: t("Both ports are edge ports in the lab. Someone added bpdufilter months ago 'to stop log noise'. In the lab, the contractor plugged a small desk switch into two wall jacks to 'add redundancy'.",
                "שני ה-ports הם edge ports במעבדה. מישהו הוסיף bpdufilter לפני כמה חודשים 'כדי שהלוגים ישתקו'. במעבדה, הקבלן חיבר switch שולחני קטן לשני שקעים בקיר כדי 'להוסיף שרידות'."),
        data: `sw-floor2# show running-config interface Gi1/0/12
interface GigabitEthernet1/0/12
 description LAB-WALL-2B
 switchport access vlan 20
 switchport mode access
 spanning-tree portfast
 spanning-tree bpdufilter enable

sw-floor2# show spanning-tree interface Gi1/0/12 detail | include BPDU|Bpdu
   Bpdu filter is enabled
   BPDU: sent 0, received 0`,
        choices: [
          c("Shut Gi1/0/12 now to break the loop", "לכבות עכשיו את Gi1/0/12 כדי לשבור את הלולאה", "s4", 20,
            "Correct: break the loop first, investigate later. Within seconds CPU falls and hosts come back.",
            "נכון: קודם לשבור את הלולאה, לחקור אחר כך. תוך שניות ה-CPU יורד והמחשבים חוזרים."),
          c("Enable storm-control on all ports first, then decide", "להפעיל קודם storm-control על כל ה-ports, ואז להחליט", "s4", 5,
            "Storm-control limits the damage, but the loop is still there and legitimate broadcast (ARP, DHCP) gets dropped too. Shutting the port was the direct fix.",
            "storm-control מגביל את הנזק, אבל הלולאה עדיין שם וגם broadcast לגיטימי (ARP, DHCP) נזרק. לכבות את ה-port היה התיקון הישיר."),
          c("Remove bpdufilter on the two ports and let STP sort it out", "להסיר את bpdufilter משני ה-ports ולתת ל-STP לסדר", "s4", 5,
            "It can work, but on a switch at 99% CPU, BPDU processing is unreliable and it takes seconds to converge. Shut first.",
            "זה יכול לעבוד, אבל ב-switch על 99% CPU עיבוד ה-BPDUs לא אמין ולוקח שניות להתכנס. קודם לכבות.")
        ]
      },
      s4: {
        text: t("10:58. Loop broken, CPU back to 8%, hosts recovering. The desk switch is unplugged. How do you make sure the next stray cable doesn't do this again?",
                "10:58. הלולאה נשברה, ה-CPU חזר ל-8%, המחשבים מתאוששים. ה-switch השולחני נותק. איך אתה מוודא שהכבל התועה הבא לא יעשה את זה שוב?"),
        data: `sw-floor2(config)# interface range Gi1/0/1 - 46
sw-floor2(config-if-range)# no spanning-tree bpdufilter enable
sw-floor2(config-if-range)# spanning-tree bpduguard enable
sw-floor2(config-if-range)# storm-control broadcast level 1.00
sw-floor2(config)# errdisable recovery cause bpduguard
sw-floor2(config)# errdisable recovery interval 300`,
        choices: [
          c("Apply this on every access switch: remove bpdufilter, enable BPDU guard + storm-control, then test it with a looped cable in the lab", "להחיל את זה על כל ה-access switches: להסיר bpdufilter, להפעיל BPDU guard ו-storm-control, ואז לבדוק עם כבל בלולאה במעבדה", "s5", 20,
            "That's the real fix: an edge port that hears a BPDU now err-disables instantly, so a loop costs one port, not a floor. Testing proves it.",
            "זה התיקון האמיתי: edge port ששומע BPDU עובר עכשיו ל-err-disabled מיד, אז לולאה עולה port אחד, לא קומה. הבדיקה מוכיחה את זה."),
          c("Ban desk switches by email and close the incident", "לאסור switches שולחניים במייל ולסגור את האינצידנט", "lose", -15,
            "Policies don't stop cables. Two months later the same thing happens in another room, with the same config still in place.",
            "מדיניות לא עוצרת כבלים. חודשיים אחר כך אותו דבר קורה בחדר אחר, עם אותן הגדרות בדיוק.")
        ]
      },
      s5: {
        text: t("Test passes: looping a cable in the lab err-disables one port in under a second, nothing else notices. For the postmortem, what else is worth checking?",
                "הבדיקה עברה: כבל בלולאה במעבדה מעביר port אחד ל-err-disabled בפחות משנייה, ואף אחד אחר לא מרגיש. מה עוד שווה לבדוק בשביל ה-postmortem?"),
        data: `%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port Gi1/0/12 with BPDU Guard enabled. Disabling port.
%PM-4-ERR_DISABLE: bpduguard error detected on Gi1/0/12, putting Gi1/0/12 in err-disable state`,
        choices: [
          c("Confirm the root bridge is the core switch with an explicit priority, alert on MACFLAP/err-disable logs, and add a config check that rejects bpdufilter on access ports", "לוודא שה-root bridge הוא ה-core switch עם priority מפורש, להתריע על לוגים של MACFLAP ו-err-disable, ולהוסיף בדיקת config שדוחה bpdufilter על access ports", "win", 20,
            "Excellent. A deterministic STP root, alerts that would have fired at 10:42:05, and a guardrail so the dangerous config can't come back.",
            "מצוין. root של STP צפוי, התראות שהיו קופצות ב-10:42:05, ומעקה בטיחות כדי שההגדרה המסוכנת לא תחזור."),
          c("Nothing more, it's fixed", "שום דבר, זה תוקן", "win", 0,
            "It is fixed, but nobody would get alerted next time and the next 'cleanup' could re-add bpdufilter.",
            "זה תוקן, אבל אף אחד לא יקבל התראה בפעם הבאה, וה'ניקיון' הבא יכול להחזיר את bpdufilter.")
        ]
      },
      win: {
        text: t("Floor restored in 16 minutes, root cause removed on every access switch, and a loop now costs exactly one err-disabled port. Lesson: break the loop first, then make sure STP and BPDU guard can actually see the next one.",
                "הקומה חזרה תוך 16 דקות, שורש הבעיה הוסר מכל ה-access switches, ולולאה עולה עכשיו בדיוק port אחד ב-err-disabled. הלקח: קודם לשבור את הלולאה, ואז לוודא ש-STP ו-BPDU guard באמת יכולים לראות את הבאה."),
        end: "win"
      },
      lose: {
        text: t("The outage drags on (or repeats) because the loop - two cables into an edge port with bpdufilter - was never removed and nothing stops the next one. Read the lesson on switches, STP and BPDU guard and try again.",
                "ההשבתה נמשכת (או חוזרת) כי הלולאה - שני כבלים ל-edge port עם bpdufilter - אף פעם לא הוסרה ושום דבר לא עוצר את הבאה. תקרא את השיעור על switches, STP ו-BPDU guard ותנסה שוב."),
        end: "lose"
      }
    },
    lessons: ["net-l2-switching", "net-troubleshooting", "net-errors-by-layer"]
  });
})();
