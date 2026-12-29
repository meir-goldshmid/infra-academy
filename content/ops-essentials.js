/* Everyday operations topics: VPN with WireGuard, golden images (Packer + cloud-init), automated dependency updates. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(() => {
  const t = (en, he) => ({ en, he });
  const q = (question, options, answer, explain) => ({ q: question, options, answer, explain });

  /* ---------- VPN ---------- */
  INFRA.lessons.push({
    id: "net-vpn-wireguard", track: "networking", order: 212, icon: "🚇", level: 2, minutes: 15,
    title: t("VPNs from the Inside: WireGuard, Split Tunnel and Mesh", "VPN מבפנים: WireGuard, split tunnel ו-mesh"),
    tldr: t("A VPN is a virtual network card that wraps each packet in an encrypted one and sends it to the other side. In WireGuard one setting, AllowedIPs, decides both what goes into the tunnel and what is accepted from it, and most VPN problems are found there.",
      "VPN הוא כרטיס רשת וירטואלי שעוטף כל packet ב-packet מוצפן ושולח אותו לצד השני. ב-WireGuard הגדרה אחת, AllowedIPs, קובעת גם מה נכנס למנהרה וגם מה מתקבל ממנה, ורוב הבעיות של VPN נמצאות שם."),
    intro: t(`<p>You connect to the company VPN from a hotel. The icon is green. The internal wiki opens, but slowly. The admin page of the database doesn't open at all, and a video call with a customer, which has nothing to do with the company network, starts to break up.</p>
<p>"The VPN is connected" turns out to say very little. In this lesson we'll build a tunnel by hand between two machines, with a dozen lines of settings, and follow one packet through it. After that, each of the three symptoms from the hotel has a clear place to look.</p>`,
      `<p>אתה מתחבר ל-VPN של החברה מהמלון. האייקון ירוק. ה-wiki הפנימי נפתח, אבל לאט. עמוד הניהול של ה-database לא נפתח בכלל, ושיחת וידאו עם לקוח, שלא קשורה לרשת החברה, מתחילה להיתקע.</p>
<p>מתברר ש"ה-VPN מחובר" אומר מעט מאוד. בשיעור הזה נבנה בידיים מנהרה בין שתי מכונות, עם תריסר שורות של הגדרות, ונעקוב אחרי packet אחד שעובר בה. אחר כך, לכל אחד משלושת התסמינים מהמלון יהיה מקום ברור לחפש בו.</p>`),
    analogy: t("An envelope inside an envelope. You write a letter to \"Room 5, head office\", an address the post office doesn't know. So you put it in a second, sealed envelope addressed to the office building. The post office delivers the outer one and can't read the inner one. At the reception they open it and carry the letter to room 5.",
      "מעטפה בתוך מעטפה. אתה כותב מכתב ל\"חדר 5, המשרד הראשי\", כתובת שהדואר לא מכיר. לכן אתה שם אותו במעטפה שנייה, חתומה, שממוענת לבניין המשרדים. הדואר מוסר את החיצונית ולא יכול לקרוא את הפנימית. בקבלה פותחים אותה ומביאים את המכתב לחדר 5."),
    sections: [
      { h: t("A tunnel in a dozen lines", "מנהרה בתריסר שורות"),
        body: t(`<p>WireGuard is small enough to understand completely, so we'll use it. Each side has a pair of keys: a private one that never leaves the machine, and a public one that you give to the other side. There are no users and no passwords. Create the keys on each machine:</p>
<pre>umask 077
wg genkey | tee privatekey | wg pubkey &gt; publickey</pre>
<p>Now the settings. The server has a public address, and the laptop is behind the hotel's router. In both files, compare the <code>AllowedIPs</code> lines:</p>
<pre># server: /etc/wireguard/wg0.conf
[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = (server private key)

[Peer]                               # the laptop
PublicKey = (laptop public key)
AllowedIPs = 10.8.0.2/32

# laptop: /etc/wireguard/wg0.conf
[Interface]
Address = 10.8.0.2/32
PrivateKey = (laptop private key)

[Peer]                               # the server
PublicKey = (server public key)
Endpoint = vpn.example.com:51820
AllowedIPs = 10.8.0.0/24
PersistentKeepalive = 25</pre>
<p>Run <code>wg-quick up wg0</code> on both, and then look at the laptop. This is the output from our test between two containers:</p>
<pre>$ ping -c 1 10.8.0.1
64 bytes from 10.8.0.1: seq=0 ttl=64 time=1.847 ms

$ wg show
peer: 5hMNCXH3iT2z...
  allowed ips: 10.8.0.0/24
  latest handshake: 2 seconds ago
  transfer: 476 B received, 564 B sent</pre>
<p>The line that matters is <em>latest handshake</em>. If it's there and recent, the keys and the network between the two sides are fine. If it's missing, nothing else is worth checking yet.</p>`,
          `<p>WireGuard קטן מספיק כדי להבין אותו עד הסוף, ולכן נשתמש בו. לכל צד יש זוג מפתחות: פרטי, שלא יוצא מהמכונה אף פעם, וציבורי, שנותנים לצד השני. אין משתמשים ואין סיסמאות. יוצרים את המפתחות בכל מכונה:</p>
<pre>umask 077
wg genkey | tee privatekey | wg pubkey &gt; publickey</pre>
<p>עכשיו ההגדרות. לשרת יש כתובת ציבורית, והמחשב הנייד נמצא מאחורי ה-router של המלון. השווה בין שורות ה-<code>AllowedIPs</code> בשני הקבצים:</p>
<pre># server: /etc/wireguard/wg0.conf
[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = (server private key)

[Peer]                               # the laptop
PublicKey = (laptop public key)
AllowedIPs = 10.8.0.2/32

# laptop: /etc/wireguard/wg0.conf
[Interface]
Address = 10.8.0.2/32
PrivateKey = (laptop private key)

[Peer]                               # the server
PublicKey = (server public key)
Endpoint = vpn.example.com:51820
AllowedIPs = 10.8.0.0/24
PersistentKeepalive = 25</pre>
<p>הרץ <code>wg-quick up wg0</code> בשניהם, ואז הסתכל במחשב הנייד. זה הפלט מהבדיקה שלנו בין שני קונטיינרים:</p>
<pre>$ ping -c 1 10.8.0.1
64 bytes from 10.8.0.1: seq=0 ttl=64 time=1.847 ms

$ wg show
peer: 5hMNCXH3iT2z...
  allowed ips: 10.8.0.0/24
  latest handshake: 2 seconds ago
  transfer: 476 B received, 564 B sent</pre>
<p>השורה החשובה היא <em>latest handshake</em>. אם היא קיימת ועדכנית, המפתחות והרשת בין שני הצדדים תקינים. אם היא חסרה, עוד אין טעם לבדוק שום דבר אחר.</p>`) },
      { h: t("AllowedIPs does two jobs", "ל-AllowedIPs יש שני תפקידים"),
        body: t(`<p>Let's follow the ping. The laptop wants to reach 10.8.0.1, and its routing table says that 10.8.0.0/24 goes to the card <code>wg0</code>. WireGuard looks for a peer whose <code>AllowedIPs</code> contains 10.8.0.1, finds the server, encrypts the packet with its key and sends it inside an ordinary UDP packet to port 51820.</p>
<p>On the server the opposite happens. The packet is decrypted, and then WireGuard asks a second question: is the <em>source</em> address in the <code>AllowedIPs</code> of the peer that sent it? If not, the packet is dropped.</p>
<p>So the same line is a <strong>routing table</strong> on the way out and an <strong>access list</strong> on the way in. We tested what happens when it's wrong. We changed the laptop's entry on the server from 10.8.0.2 to 10.8.0.9:</p>
<pre>$ ping -c 2 10.8.0.1                    # from the laptop
2 packets transmitted, 0 packets received, 100% packet loss

$ ping -c 1 10.8.0.2                    # from the server
ping: sendto: Required key not available

$ wg show                               # on the server
  allowed ips: 10.8.0.9/32
  latest handshake: 6 seconds ago</pre>
<p>Look at how misleading this is. The handshake is fresh, so the tunnel looks healthy, and still nothing passes. The words <code>Required key not available</code> are the clue. They mean "I have no peer that owns this address".</p>
<p>This is the hotel's database page. The tunnel was up, and the subnet of the database wasn't in the laptop's list, so those packets went out to the hotel's network instead.</p>`,
          `<p>נעקוב אחרי ה-ping. המחשב הנייד רוצה להגיע ל-10.8.0.1, וטבלת הניתוב שלו אומרת ש-10.8.0.0/24 הולך לכרטיס <code>wg0</code>. שם WireGuard מחפש peer שב-<code>AllowedIPs</code> שלו נמצאת הכתובת 10.8.0.1, מוצא את השרת, מצפין את ה-packet עם המפתח שלו ושולח אותו בתוך packet רגיל של UDP לפורט 51820.</p>
<p>בשרת קורה ההפך. ה-packet מפוענח, ואז WireGuard שואל שאלה שנייה: האם כתובת <em>המקור</em> נמצאת ב-<code>AllowedIPs</code> של ה-peer ששלח אותו? אם לא, ה-packet נזרק.</p>
<p>כלומר, אותה שורה היא <strong>טבלת ניתוב</strong> בדרך החוצה ו<strong>רשימת הרשאות</strong> בדרך פנימה. בדקנו מה קורה כשהיא שגויה. בשרת שינינו את הרשומה של המחשב הנייד מ-10.8.0.2 ל-10.8.0.9:</p>
<pre>$ ping -c 2 10.8.0.1                    # from the laptop
2 packets transmitted, 0 packets received, 100% packet loss

$ ping -c 1 10.8.0.2                    # from the server
ping: sendto: Required key not available

$ wg show                               # on the server
  allowed ips: 10.8.0.9/32
  latest handshake: 6 seconds ago</pre>
<p>ראה כמה זה מטעה. ה-handshake טרי, ולכן המנהרה נראית בריאה, ובכל זאת שום דבר לא עובר. הרמז הוא במילים <code>Required key not available</code>. המשמעות שלהן היא "אין לי peer שהכתובת הזו שייכת לו".</p>
<p>זה עמוד ה-database מהמלון. המנהרה הייתה למעלה, אבל ה-subnet של ה-database לא היה ברשימה של המחשב הנייד, ולכן ה-packets האלה יצאו לרשת של המלון.</p>`) },
      { h: t("Everything through the tunnel, or only the office?", "הכול דרך המנהרה, או רק המשרד?"),
        body: t(`<p>Now that we know what the list does, one choice explains the broken video call. What do you write in the laptop's <code>AllowedIPs</code>?</p>
<table>
<tr><th></th><th>Full tunnel</th><th>Split tunnel</th></tr>
<tr><td>AllowedIPs</td><td><code>0.0.0.0/0, ::/0</code></td><td><code>10.8.0.0/24, 10.20.0.0/16</code></td></tr>
<tr><td>What goes through</td><td>all traffic, including video calls</td><td>only the company's networks</td></tr>
<tr><td>Good for</td><td>networks you don't trust, central inspection</td><td>speed, and less load on the VPN server</td></tr>
<tr><td>The price</td><td>everything is as slow as the VPN server</td><td>the rest of the traffic isn't seen by the company</td></tr>
</table>
<p>In the hotel it was a full tunnel: the video travelled to the office and back out again. To reach a network <em>behind</em> the server, such as 10.20.0.0/16, the list on the laptop isn't enough. The server must also forward packets, and the machines there must know the way back:</p>
<pre>sysctl -w net.ipv4.ip_forward=1        # on the VPN server
# and in the office network, a route: 10.8.0.0/24 via the VPN server</pre>
<p>If you forget the way back, the request arrives and the answer gets lost. From the laptop it looks exactly like a firewall.</p>
<p>That leaves the slow wiki. Each packet now carries the outer envelope too, so there is less room inside. <code>wg-quick</code> set the MTU of our test tunnel to 1420 instead of the usual 1500. When a network on the way allows even less, small packets pass and large ones disappear: login works, and then the page hangs. Try <code>MTU = 1280</code> under <code>[Interface]</code>. If the problem goes away, you've found it.</p>`,
          `<p>עכשיו, כשברור מה הרשימה עושה, בחירה אחת מסבירה את שיחת הווידאו שנתקעה. מה כותבים ב-<code>AllowedIPs</code> של המחשב הנייד?</p>
<table>
<tr><th></th><th>Full tunnel</th><th>Split tunnel</th></tr>
<tr><td>AllowedIPs</td><td><code>0.0.0.0/0, ::/0</code></td><td><code>10.8.0.0/24, 10.20.0.0/16</code></td></tr>
<tr><td>מה עובר במנהרה</td><td>כל התעבורה, כולל שיחות וידאו</td><td>רק הרשתות של החברה</td></tr>
<tr><td>מתי מתאים</td><td>רשתות שלא סומכים עליהן, ובדיקה מרכזית</td><td>מהירות, ופחות עומס על שרת ה-VPN</td></tr>
<tr><td>המחיר</td><td>הכול איטי כמו שרת ה-VPN</td><td>החברה לא רואה את שאר התעבורה</td></tr>
</table>
<p>במלון זה היה full tunnel: הווידאו נסע למשרד ויצא משם שוב החוצה. כדי להגיע לרשת שנמצאת <em>מאחורי</em> השרת, כמו 10.20.0.0/16, הרשימה במחשב הנייד לא מספיקה. השרת צריך גם להעביר packets הלאה, והמכונות שם צריכות להכיר את הדרך חזרה:</p>
<pre>sysctl -w net.ipv4.ip_forward=1        # on the VPN server
# and in the office network, a route: 10.8.0.0/24 via the VPN server</pre>
<p>אם שוכחים את הדרך חזרה, הבקשה מגיעה והתשובה הולכת לאיבוד. מהמחשב הנייד זה נראה בדיוק כמו firewall.</p>
<p>נשאר ה-wiki האיטי. כל packet נושא עכשיו גם את המעטפה החיצונית, ולכן יש פחות מקום בפנים. במנהרה שבדקנו <code>wg-quick</code> קבע MTU של 1420 במקום 1500 הרגיל. כשרשת בדרך מאפשרת אפילו פחות, packets קטנים עוברים וגדולים נעלמים: ה-login עובד, ואז העמוד נתקע. נסה <code>MTU = 1280</code> מתחת ל-<code>[Interface]</code>. אם הבעיה נעלמת, מצאת אותה.</p>`) },
      { h: t("When there are fifty laptops", "כשיש חמישים מחשבים ניידים"),
        body: t(`<p>Two machines need one entry on each side. Fifty people and twenty servers need a lot of entries, new keys for every new employee, and a quick removal for everyone who leaves. WireGuard doesn't do this for you, on purpose. It's the tunnel, not the management.</p>
<p>That gap is filled by <strong>mesh VPN</strong> products such as Tailscale, NetBird or the self-hosted Headscale. They add a control server that knows all the machines, hands out public keys and settings, and connects them to the company login. The traffic itself still goes directly between the two machines. When both are behind routers that don't allow a direct connection, it passes through a relay, still encrypted.</p>
<table>
<tr><th>You need</th><th>A reasonable choice</th></tr>
<tr><td>Two offices, or an office and a cloud network</td><td>the cloud's site-to-site VPN (IPsec)</td></tr>
<tr><td>A few servers that never change</td><td>plain WireGuard</td></tr>
<tr><td>People and servers that come and go</td><td>a mesh VPN with company login</td></tr>
<tr><td>Access to one internal web app</td><td>an identity-aware proxy, with no network access at all</td></tr>
</table>
<p>The last line is worth stopping at. A VPN puts a laptop <em>inside</em> the network, and if that laptop is stolen or infected, it's inside too. So limit what each person can reach, and don't treat "came through the VPN" as proof of who is asking. The lesson on <a href="#/lesson/staff-zero-trust-secrets">zero trust</a> starts from here.</p>
<p>Back at the hotel, you now have an order to work in: is there a handshake, is the address in <code>AllowedIPs</code>, is there a way back, and only then the MTU.</p>`,
          `<p>שתי מכונות צריכות רשומה אחת בכל צד. חמישים אנשים ועשרים שרתים צריכים המון רשומות, מפתחות חדשים לכל עובד חדש, והסרה מהירה של כל מי שעוזב. WireGuard לא עושה את זה בשבילך, ובכוונה. הוא המנהרה, לא הניהול.</p>
<p>את הפער הזה ממלאים מוצרים של <strong>mesh VPN</strong>, כמו Tailscale ו-NetBird, או Headscale שמריצים לבד. הם מוסיפים שרת בקרה שמכיר את כל המכונות, מחלק מפתחות ציבוריים והגדרות, ומחבר אותם ל-login של החברה. התעבורה עצמה עדיין עוברת ישירות בין שתי המכונות. כששתיהן מאחורי routers שלא מאפשרים חיבור ישיר, היא עוברת דרך תחנת ממסר, ועדיין מוצפנת.</p>
<table>
<tr><th>מה צריך</th><th>בחירה סבירה</th></tr>
<tr><td>שני משרדים, או משרד ורשת בענן</td><td>ה-VPN של הענן בין אתרים (IPsec)</td></tr>
<tr><td>כמה שרתים שלא משתנים</td><td>WireGuard רגיל</td></tr>
<tr><td>אנשים ושרתים שבאים והולכים</td><td>mesh VPN עם ה-login של החברה</td></tr>
<tr><td>גישה לאפליקציית web פנימית אחת</td><td>proxy שבודק זהות, בלי גישה לרשת בכלל</td></tr>
</table>
<p>שווה לעצור בשורה האחרונה. VPN מכניס את המחשב הנייד <em>לתוך</em> הרשת, ואם המחשב נגנב או נדבק, גם הוא בפנים. לכן הגבל את מה שכל אדם יכול להגיע אליו, ואל תתייחס ל"הגיע דרך ה-VPN" כהוכחה למי ששואל. השיעור על <a href="#/lesson/staff-zero-trust-secrets">zero trust</a> מתחיל מכאן.</p>
<p>בחזרה למלון, יש לך עכשיו סדר עבודה: האם יש handshake, האם הכתובת נמצאת ב-<code>AllowedIPs</code>, האם יש דרך חזרה, ורק אז ה-MTU.</p>`) }
    ],
    handsOn: [
      { cmd: "sudo wg show", what: t("First question: is there a recent handshake? Second: do both counters, received and sent, grow?", "שאלה ראשונה: האם יש handshake עדכני? שנייה: האם שני המונים, received ו-sent, גדלים?") },
      { cmd: "ip route get 10.20.1.5", what: t("Ask Linux which card a packet to this address would leave from. If it isn't wg0, the address isn't in AllowedIPs.", "לשאול את Linux מאיזה כרטיס packet לכתובת הזו ייצא. אם זה לא wg0, הכתובת לא ב-AllowedIPs.") },
      { cmd: "ping -M do -s 1392 10.8.0.1", what: t("Send the largest packet that fits an MTU of 1420 (1392 + 28 bytes of headers), and forbid splitting it. No answer here, together with a normal ping that works, means an MTU problem.", "לשלוח את ה-packet הגדול ביותר שנכנס ב-MTU של 1420 (כלומר 1392 ועוד 28 bytes של headers), ולאסור לפצל אותו. אם אין תשובה כאן אבל ping רגיל עובד, הבעיה היא ב-MTU.") }
    ],
    mnemonic: t("Handshake, list, way back, size. Four questions, always in this order.", "לחיצת יד, רשימה, דרך חזרה, גודל. ארבע שאלות, תמיד בסדר הזה."),
    pitfalls: [
      t("Giving two peers the same AllowedIPs. An address can belong to one peer only, so the last one configured takes it and the first goes silent.", "לתת לשני peers אותו AllowedIPs. כתובת יכולה להיות שייכת רק ל-peer אחד, ולכן האחרון שהוגדר לוקח אותה והראשון משתתק."),
      t("Expecting an error when the key is wrong. WireGuard doesn't answer packets it can't verify, so a wrong key, a closed port and a server that is down all look the same: no handshake.", "לצפות לשגיאה כשהמפתח לא נכון. WireGuard לא עונה ל-packets שהוא לא יכול לאמת, ולכן מפתח שגוי, פורט סגור ושרת שנפל נראים אותו דבר: אין handshake."),
      t("Home networks that use the same range as the office, such as 192.168.1.0/24. The laptop sends the packet to the living room. Choose a less common range for company networks.", "רשת ביתית שמשתמשת באותו טווח כמו המשרד, למשל 192.168.1.0/24. המחשב הנייד שולח את ה-packet לסלון. בחר לרשתות של החברה טווח פחות נפוץ.")
    ],
    interview: [
      { q: t("The VPN shows \"connected\", but one internal server is unreachable. How do you debug it?", "ה-VPN מראה \"מחובר\", אבל שרת פנימי אחד לא נגיש. איך תמצא את הבעיה?"),
        a: t("Work outwards. Check for a recent handshake. Then ask the routing table which interface that server's address uses, because with a split tunnel its subnet may be missing. Then capture on the VPN server: if the request arrives and no reply comes back, the server's network has no route back or a firewall blocks the VPN range. Last, try large packets to rule out MTU.", "מתקדמים מבפנים החוצה. בודקים אם יש handshake עדכני. אחר כך שואלים את טבלת הניתוב דרך איזה כרטיס יוצאים לכתובת של השרת, כי ב-split tunnel ייתכן שה-subnet שלו חסר. אחר כך מקליטים תעבורה בשרת ה-VPN: אם הבקשה מגיעה ואין תשובה, לרשת של השרת אין דרך חזרה, או ש-firewall חוסם את הטווח של ה-VPN. בסוף מנסים packets גדולים כדי לשלול MTU.") },
      { q: t("Is a VPN the same as zero trust?", "האם VPN הוא אותו דבר כמו zero trust?"),
        a: t("No. A classic VPN answers \"may this machine join the network?\" once, and after that the network trusts it. Zero trust checks identity, device and permission for each application, wherever the request comes from. A mesh VPN with per-user rules is somewhere between the two.", "לא. VPN קלאסי עונה פעם אחת על השאלה \"האם המכונה הזו רשאית להצטרף לרשת?\", ומאותו רגע הרשת סומכת עליה. Zero trust בודק זהות, מכשיר והרשאה לכל אפליקציה, לא משנה מאיפה הבקשה הגיעה. mesh VPN עם כללים לכל משתמש נמצא איפשהו באמצע.") }
    ],
    quiz: [
      q(t("<code>wg show</code> has a handshake from five seconds ago, but ping gets no answer. Where do you look first?", "ב-<code>wg show</code> יש handshake מלפני חמש שניות, אבל ל-ping אין תשובה. איפה מחפשים קודם?"),
        [t("The private key", "במפתח הפרטי"), t("AllowedIPs, on both sides", "ב-AllowedIPs, בשני הצדדים"), t("UDP port 51820 on the firewall", "בפורט 51820 של UDP ב-firewall"), t("The DNS name of the server", "בשם ה-DNS של השרת")], 1,
        t("A handshake proves that the keys, the port and the address of the server are fine. What's left is which addresses the tunnel carries and accepts.", "ה-handshake מוכיח שהמפתחות, הפורט וכתובת השרת תקינים. מה שנשאר הוא אילו כתובות המנהרה מעבירה ומקבלת.")),
      q(t("What does <code>AllowedIPs = 0.0.0.0/0</code> on a laptop mean?", "מה המשמעות של <code>AllowedIPs = 0.0.0.0/0</code> במחשב נייד?"),
        [t("Nobody may connect", "אף אחד לא רשאי להתחבר"), t("Any laptop may connect to the server", "כל מחשב רשאי להתחבר לשרת"), t("Encryption is off", "ההצפנה כבויה"), t("All of its IPv4 traffic goes through the tunnel", "כל תעבורת ה-IPv4 שלו עוברת במנהרה")], 3,
        t("On the way out the list is a routing table, and 0.0.0.0/0 matches every IPv4 address. That's a full tunnel.", "בדרך החוצה הרשימה היא טבלת ניתוב, ו-0.0.0.0/0 מתאים לכל כתובת IPv4. זה full tunnel.")),
      q(t("Login to an internal site works, but large pages hang. What do you suspect?", "ה-login לאתר פנימי עובד, אבל עמודים גדולים נתקעים. במה תחשוד?"),
        [t("MTU: large packets don't fit on the way", "ב-MTU: packets גדולים לא נכנסים בדרך"), t("A wrong public key", "במפתח ציבורי שגוי"), t("Missing AllowedIPs", "ב-AllowedIPs חסר"), t("An expired password", "בסיסמה שפג תוקפה")], 0,
        t("Small packets pass and large ones vanish. The tunnel's envelope takes some of the space, so the size that fits is smaller than usual.", "Packets קטנים עוברים וגדולים נעלמים. המעטפה של המנהרה תופסת חלק מהמקום, ולכן הגודל שנכנס קטן מהרגיל."))
    ],
    related: ["net-hybrid-connectivity", "net-nat-conntrack", "net-ip-cidr", "net-path-tracing", "cloudflare-tunnel-access", "staff-zero-trust-secrets", "cloud-engineer-access"]
  });

  /* ---------- golden images ---------- */
  INFRA.lessons.push({
    id: "golden-images-packer-cloud-init", track: "cloud", order: 172, icon: "💿", level: 2, minutes: 14,
    title: t("Golden Images: Packer and cloud-init, and What Belongs Where", "Golden Images: Packer ו-cloud-init, ומה שייך לאן"),
    tldr: t("Install everything slow once, into an image, with Packer. Leave for the first boot only what differs between machines, with cloud-init. Servers then start quickly, all look the same, and are replaced instead of repaired.",
      "התקן את כל מה שאיטי פעם אחת, לתוך image, עם Packer. השאר לעלייה הראשונה רק את מה ששונה בין מכונות, עם cloud-init. כך שרתים עולים מהר, כולם נראים אותו דבר, ומחליפים אותם במקום לתקן."),
    intro: t(`<p>Traffic goes up on a Friday evening, and the autoscaler does its job: it adds three servers. Each of them starts, updates its packages, installs nginx and downloads the agent. Eight minutes later the first one is ready. The peak is already over, and the customers saw errors.</p>
<p>The next week it's worse. One of the package mirrors is down, the script fails in the middle, and the new servers join the pool half installed. Both problems come from the same decision: the servers are built at the moment you need them. In this lesson we'll move that work to a quieter time.</p>`,
      `<p>התעבורה עולה ביום שישי בערב, וה-autoscaler עושה את העבודה שלו: הוא מוסיף שלושה שרתים. כל אחד מהם עולה, מעדכן חבילות, מתקין nginx ומוריד את ה-agent. אחרי שמונה דקות הראשון מוכן. השיא כבר עבר, והלקוחות ראו שגיאות.</p>
<p>שבוע אחר כך זה גרוע יותר. אחד משרתי החבילות לא זמין, ה-script נכשל באמצע, והשרתים החדשים מצטרפים כשהם מותקנים למחצה. שתי הבעיות מגיעות מאותה החלטה: השרתים נבנים ברגע שבו צריך אותם. בשיעור הזה נעביר את העבודה הזו לזמן שקט יותר.</p>`),
    analogy: t("A restaurant on a busy evening. The sauces and the vegetables were prepared in the morning, when nobody was waiting (the image). When an order arrives, only the last step is left: plate it and write the table number (first boot). A kitchen that starts peeling potatoes when the order comes in will always be late.",
      "מסעדה בערב עמוס. את הרטבים והירקות הכינו בבוקר, כשאף אחד לא חיכה (ה-image). כשמגיעה הזמנה נשאר רק השלב האחרון: לשים בצלחת ולכתוב את מספר השולחן (העלייה הראשונה). מטבח שמתחיל לקלף תפוחי אדמה כשההזמנה מגיעה תמיד יאחר."),
    sections: [
      { h: t("Bake or fry: when does the work happen?", "לאפות או לטגן: מתי העבודה קורית?"),
        body: t(`<p>There are two moments when you can prepare a server. <strong>Baking</strong> means doing the work earlier and saving the result as a disk image. <strong>Frying</strong> means doing it when the server starts. Neither is always right, so ask one question about each item: <em>is it the same on every server?</em></p>
<table>
<tr><th>Item</th><th>Bake or fry?</th><th>Why</th></tr>
<tr><td>System updates, nginx, monitoring agent</td><td>bake</td><td>slow, and the same everywhere</td></tr>
<tr><td>Environment name, address of the database</td><td>fry</td><td>different in staging and production</td></tr>
<tr><td>Passwords and certificates</td><td>neither</td><td>fetched at runtime with the machine's identity</td></tr>
<tr><td>The version of your app</td><td>depends</td><td>bake it for a fast start, fry it if you release many times a day</td></tr>
</table>
<p>The third line is the one people get wrong. An image is a file that is copied, shared and kept for months. Whatever you bake into it can be read by anyone who can start a machine from it, also after you "delete" it in a later step.</p>
<p>In our story everything was fried. Let's bake the slow part.</p>`,
          `<p>יש שני רגעים שבהם אפשר להכין שרת. <strong>לאפות</strong> זה לעשות את העבודה מראש ולשמור את התוצאה כ-image של דיסק. <strong>לטגן</strong> זה לעשות אותה כשהשרת עולה. אף אחד מהם לא תמיד נכון, ולכן שאל שאלה אחת על כל פריט: <em>האם הוא זהה בכל השרתים?</em></p>
<table>
<tr><th>פריט</th><th>לאפות או לטגן?</th><th>למה</th></tr>
<tr><td>עדכוני מערכת, nginx, סוכן ניטור</td><td>לאפות</td><td>איטי, וזהה בכל מקום</td></tr>
<tr><td>שם הסביבה, הכתובת של ה-database</td><td>לטגן</td><td>שונה בין staging ל-production</td></tr>
<tr><td>סיסמאות ותעודות</td><td>לא זה ולא זה</td><td>נמשכות בזמן ריצה, עם הזהות של המכונה</td></tr>
<tr><td>הגרסה של האפליקציה שלך</td><td>תלוי</td><td>לאפות בשביל עלייה מהירה, לטגן אם יש כמה releases ביום</td></tr>
</table>
<p>בשורה השלישית טועים הכי הרבה. image הוא קובץ שמעתיקים, משתפים ושומרים חודשים. כל מה שאפית לתוכו קריא לכל מי שיכול להפעיל ממנו מכונה, גם אחרי ש"מחקת" אותו בשלב מאוחר יותר.</p>
<p>בסיפור שלנו הכול טוגן. בוא נאפה את החלק האיטי.</p>`) },
      { h: t("Packer: a recipe for an image", "Packer: מתכון ל-image"),
        body: t(`<p>Packer starts a temporary machine, runs your steps on it, saves its disk as an image and deletes the machine. The recipe is a file, so it goes through review like any code. Read it in three parts: from what, how, and which steps:</p>
<pre>packer {
  required_plugins {
    amazon = {
      source  = "github.com/hashicorp/amazon"
      version = "~&gt; 1.8"
    }
  }
}

variable "version" {
  type = string
}

source "amazon-ebs" "web" {              # from what, and where
  region        = "eu-west-1"
  instance_type = "t3.small"
  ssh_username  = "ubuntu"
  ami_name      = "web-\${var.version}"

  source_ami_filter {
    owners      = ["099720109477"]       # Canonical, the makers of Ubuntu
    most_recent = true
    filters = {
      name = "ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"
    }
  }
}

build {
  sources = ["source.amazon-ebs.web"]

  provisioner "shell" {                  # the steps
    inline = [
      "cloud-init status --wait",
      "sudo apt-get update",
      "sudo apt-get install -y nginx",
      "sudo systemctl enable nginx",
      "sudo cloud-init clean --logs --machine-id",
    ]
  }
}</pre>
<pre>packer init .
packer validate -var version=2026.12.1 .     # The configuration is valid.
packer build -var version=2026.12.1 .</pre>
<p>The first and last steps look strange and matter a lot. The first waits until the temporary machine has finished its own start, or apt may still be locked. The last makes the machine forget that it ever started. Without it, every server made from the image believes its first boot is already behind it, or shares one machine id with all the others.</p>
<p>The <code>owners</code> line is a security setting. Anyone can publish an image with "ubuntu" in its name, so filter by who made it and not only by the name.</p>`,
          `<p>Packer מפעיל מכונה זמנית, מריץ עליה את השלבים שלך, שומר את הדיסק שלה כ-image ומוחק את המכונה. המתכון הוא קובץ, ולכן הוא עובר review כמו כל קוד. קרא אותו בשלושה חלקים: ממה, איך, ואילו שלבים:</p>
<pre>packer {
  required_plugins {
    amazon = {
      source  = "github.com/hashicorp/amazon"
      version = "~&gt; 1.8"
    }
  }
}

variable "version" {
  type = string
}

source "amazon-ebs" "web" {              # from what, and where
  region        = "eu-west-1"
  instance_type = "t3.small"
  ssh_username  = "ubuntu"
  ami_name      = "web-\${var.version}"

  source_ami_filter {
    owners      = ["099720109477"]       # Canonical, the makers of Ubuntu
    most_recent = true
    filters = {
      name = "ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"
    }
  }
}

build {
  sources = ["source.amazon-ebs.web"]

  provisioner "shell" {                  # the steps
    inline = [
      "cloud-init status --wait",
      "sudo apt-get update",
      "sudo apt-get install -y nginx",
      "sudo systemctl enable nginx",
      "sudo cloud-init clean --logs --machine-id",
    ]
  }
}</pre>
<pre>packer init .
packer validate -var version=2026.12.1 .     # The configuration is valid.
packer build -var version=2026.12.1 .</pre>
<p>השלב הראשון והאחרון נראים מוזרים, והם חשובים מאוד. הראשון מחכה שהמכונה הזמנית תסיים לעלות, אחרת apt עלול להיות עדיין נעול. האחרון גורם למכונה לשכוח שהיא עלתה פעם. בלעדיו, כל שרת שנוצר מה-image חושב שהעלייה הראשונה כבר מאחוריו, או חולק machine id אחד עם כל האחרים.</p>
<p>השורה <code>owners</code> היא הגדרת אבטחה. כל אחד יכול לפרסם image עם "ubuntu" בשם, ולכן סנן לפי מי שיצר אותו ולא רק לפי השם.</p>`) },
      { h: t("cloud-init: the last step, on first boot", "cloud-init: השלב האחרון, בעלייה הראשונה"),
        body: t(`<p>The image is now the same for everybody, and each server still has to learn who it is. Nearly every Linux image in the cloud comes with <strong>cloud-init</strong>, a program that reads a text you gave when you created the machine, called <em>user data</em>, and acts on it. Here only two small things are left to do:</p>
<pre>#cloud-config
write_files:
  - path: /etc/web/env
    permissions: "0640"
    content: |
      APP_ENV=production
      LOG_LEVEL=info

runcmd:
  - [systemctl, restart, nginx]</pre>
<p>The first line looks like a comment, but it isn't one. Without exactly <code>#cloud-config</code> the file is ignored. Check it before you send it, because the alternative is waiting for a server to start and finding out then. We misspelled <code>runcmd</code> on purpose:</p>
<pre>$ cloud-init schema -c user-data.yaml --annotate
Error: Invalid schema: user-data
run_cmd:		# E1
# E1: Additional properties are not allowed ('run_cmd' was unexpected)</pre>
<p>When a server comes up wrong, there are two places to look:</p>
<pre>cloud-init status --long                 # done, error, or still running
less /var/log/cloud-init-output.log      # what your commands printed</pre>
<p>Two limits surprise people. <code>runcmd</code> runs on the <em>first</em> boot of a new machine, so changing user data and restarting an existing server does nothing. And user data isn't a secret: programs on the machine can usually read it, so no passwords there either.</p>`,
          `<p>ה-image זהה עכשיו לכולם, וכל שרת עדיין צריך ללמוד מי הוא. כמעט כל image של Linux בענן מגיע עם <strong>cloud-init</strong>, תוכנה שקוראת טקסט שנתת כשיצרת את המכונה, שנקרא <em>user data</em>, ופועלת לפיו. כאן נשארו רק שני דברים קטנים לעשות:</p>
<pre>#cloud-config
write_files:
  - path: /etc/web/env
    permissions: "0640"
    content: |
      APP_ENV=production
      LOG_LEVEL=info

runcmd:
  - [systemctl, restart, nginx]</pre>
<p>השורה הראשונה נראית כמו הערה, אבל היא לא. בלי <code>#cloud-config</code> בדיוק, הקובץ לא נקרא. בדוק אותו לפני ששולחים, כי האפשרות השנייה היא לחכות ששרת יעלה ולגלות רק אז. כתבנו כאן את <code>runcmd</code> עם שגיאה בכוונה:</p>
<pre>$ cloud-init schema -c user-data.yaml --annotate
Error: Invalid schema: user-data
run_cmd:		# E1
# E1: Additional properties are not allowed ('run_cmd' was unexpected)</pre>
<p>כששרת עולה לא תקין, יש שני מקומות להסתכל בהם:</p>
<pre>cloud-init status --long                 # done, error, or still running
less /var/log/cloud-init-output.log      # what your commands printed</pre>
<p>שתי מגבלות מפתיעות אנשים. <code>runcmd</code> רץ רק בעלייה <em>הראשונה</em> של מכונה חדשה, ולכן שינוי של user data והפעלה מחדש של שרת קיים לא עושים כלום. ו-user data הוא לא סוד: תוכנות על המכונה יכולות בדרך כלל לקרוא אותו, אז גם שם לא שמים סיסמאות.</p>`) },
      { h: t("Replace, don't repair", "להחליף, לא לתקן"),
        body: t(`<p>Now comes the change in habits. A security fix for nginx is out. The old way is to log in to forty servers, or run a script on them, and hope that all forty end up the same. After two years no two of them are.</p>
<p>With images there is one road for every change:</p>
<ol>
<li>Change the recipe, and let the pipeline build a new image with a new version in its name.</li>
<li>Start one machine from it and test it. Does nginx answer? Is the agent reporting?</li>
<li>Tell the autoscaling group to use the new image, and replace the servers a few at a time.</li>
<li>If something is wrong, point the group back to the previous image. That's your rollback.</li>
</ol>
<pre>aws autoscaling start-instance-refresh --auto-scaling-group-name web \\
  --preferences '{"MinHealthyPercentage": 90}'</pre>
<p>Images also get old. An image from six months ago is missing six months of security fixes, and a new server made from it starts its life vulnerable. So build a new one on a schedule, for example every week, even when nothing in the recipe changed, and delete images that nobody uses.</p>
<p>On the next busy Friday a new server only writes one small file and starts nginx. It needs no package mirror, so it can't fail because of one. And if you have already moved to containers, you know this idea: a Dockerfile is a recipe, an image is baked, and settings arrive at start. The nodes of your cluster are still servers, and this is how they're built too.</p>`,
          `<p>עכשיו מגיע השינוי בהרגלים. יצא תיקון אבטחה ל-nginx. בדרך הישנה נכנסים לארבעים שרתים, או מריצים עליהם script, ומקווים שכל הארבעים ייצאו זהים. אחרי שנתיים אין שניים כאלה.</p>
<p>עם images יש דרך אחת לכל שינוי:</p>
<ol>
<li>משנים את המתכון, ונותנים ל-pipeline לבנות image חדש עם גרסה חדשה בשם.</li>
<li>מפעילים ממנו מכונה אחת ובודקים. האם nginx עונה? האם הסוכן מדווח?</li>
<li>אומרים ל-autoscaling group להשתמש ב-image החדש, ומחליפים את השרתים כמה בכל פעם.</li>
<li>אם משהו לא בסדר, מחזירים את הקבוצה ל-image הקודם. זה ה-rollback שלך.</li>
</ol>
<pre>aws autoscaling start-instance-refresh --auto-scaling-group-name web \\
  --preferences '{"MinHealthyPercentage": 90}'</pre>
<p>גם images מתיישנים. ב-image מלפני חצי שנה חסרים תיקוני אבטחה של חצי שנה, ושרת חדש שנוצר ממנו מתחיל את חייו פגיע. לכן בנה חדש לפי לוח זמנים, למשל כל שבוע, גם כשלא השתנה כלום במתכון, ומחק images שאף אחד לא משתמש בהם.</p>
<p>ביום שישי העמוס הבא, שרת חדש רק כותב קובץ קטן אחד ומפעיל את nginx. הוא לא צריך שרת חבילות, ולכן הוא לא יכול להיכשל בגללו. ואם כבר עברת לקונטיינרים, אתה מכיר את הרעיון: Dockerfile הוא מתכון, ה-image אפוי, וההגדרות מגיעות בהפעלה. ה-nodes של ה-cluster שלך הם עדיין שרתים, וככה בונים גם אותם.</p>`) }
    ],
    handsOn: [
      { cmd: "packer validate -var version=test .", what: t("Check the recipe without creating anything. Good as a pipeline step on every pull request.", "לבדוק את המתכון בלי ליצור כלום. טוב כשלב ב-pipeline על כל pull request.") },
      { cmd: "cloud-init schema -c user-data.yaml --annotate", what: t("Find misspelled keys before a server does.", "למצוא מפתחות עם שגיאות כתיב לפני ששרת ימצא אותן.") },
      { cmd: "cloud-init status --wait --long", what: t("On a new server: wait until the first boot has finished and see how it ended. Exit code 0 is fine, 1 is a crash, 2 means it finished with errors.", "על שרת חדש: לחכות שהעלייה הראשונה תסתיים ולראות איך היא נגמרה. קוד יציאה 0 הוא תקין, 1 הוא קריסה, ו-2 אומר שהיא הסתיימה עם שגיאות.") }
    ],
    mnemonic: t("Same everywhere: bake. Different: fry. Secret: fetch.", "זהה בכל מקום: לאפות. שונה: לטגן. סוד: למשוך."),
    pitfalls: [
      t("Forgetting <code>cloud-init clean</code> at the end of the build, and getting servers that skip their first boot or share one machine id.", "לשכוח <code>cloud-init clean</code> בסוף הבנייה, ולקבל שרתים שמדלגים על העלייה הראשונה או חולקים machine id אחד."),
      t("Repairing one server by hand \"just this once\". The next scale-out brings back the old behaviour, usually at night. Put the fix in the recipe.", "לתקן שרת אחד ידנית \"רק הפעם\". ההרחבה הבאה מחזירה את ההתנהגות הישנה, בדרך כלל בלילה. שים את התיקון במתכון."),
      t("Naming every image <code>web-latest</code>. You can't tell what is running, and there is nothing to roll back to. Put a version or a date in the name.", "לקרוא לכל image בשם <code>web-latest</code>. אי אפשר לדעת מה רץ, ואין לאן לעשות rollback. שים בשם גרסה או תאריך.")
    ],
    interview: [
      { q: t("New instances take eight minutes to serve traffic. How would you bring that down?", "למכונות חדשות לוקח שמונה דקות עד שהן משרתות תעבורה. איך תקצר את זה?"),
        a: t("First measure where the time goes, from cloud-init's log and the health check's settings. Usually it's installing packages, so I'd bake those into an image and leave only configuration for boot. Then I'd check that the load balancer's health check isn't adding minutes, and use a warm pool or scale on a schedule if the peaks are predictable.", "קודם אמדוד לאן הולך הזמן, לפי הלוג של cloud-init וההגדרות של ה-health check. בדרך כלל זו התקנת חבילות, ולכן אאפה אותן לתוך image ואשאיר לעלייה רק הגדרות. אחר כך אבדוק שה-health check של ה-load balancer לא מוסיף דקות, ואם השיאים צפויים אשתמש ב-warm pool או בהרחבה לפי לוח זמנים.") },
      { q: t("Packer or Ansible?", "Packer או Ansible?"),
        a: t("They answer different questions. Ansible describes how a machine should be configured. Packer decides when that happens and saves the result. Packer can run an Ansible playbook as one of its steps, so a team that already has playbooks keeps them and moves the run from live servers to the image build.", "הם עונים על שאלות שונות. Ansible מתאר איך מכונה צריכה להיות מוגדרת. Packer קובע מתי זה קורה ושומר את התוצאה. Packer יכול להריץ playbook של Ansible כאחד השלבים, ולכן צוות שכבר יש לו playbooks שומר עליהם ומעביר את ההרצה משרתים חיים לבניית ה-image.") }
    ],
    quiz: [
      q(t("Where should the database password be?", "איפה צריכה להיות הסיסמה של ה-database?"),
        [t("Baked into the image", "אפויה בתוך ה-image"), t("In user data", "ב-user data"), t("In a secret store, fetched with the machine's identity", "ב-secret store, ונמשכת עם הזהות של המכונה"), t("In the name of the image", "בשם של ה-image")], 2,
        t("Images are copied and user data can be read on the machine. A secret store checks who is asking and lets you change the password without a new image.", "images מועתקים, ו-user data קריא על המכונה. secret store בודק מי שואל, ומאפשר להחליף סיסמה בלי image חדש.")),
      q(t("You changed the user data of a running server and restarted it. <code>runcmd</code> didn't run. Why?", "שינית את ה-user data של שרת רץ והפעלת אותו מחדש. ה-<code>runcmd</code> לא רץ. למה?"),
        [t("It runs only on the first boot of an instance", "הוא רץ רק בעלייה הראשונה של מכונה"), t("Restarting deletes user data", "הפעלה מחדש מוחקת את ה-user data"), t("runcmd needs a password", "ה-runcmd צריך סיסמה"), t("cloud-init works only with Packer", "cloud-init עובד רק עם Packer")], 0,
        t("cloud-init remembers the instance it already prepared. Replace the server instead of restarting it.", "cloud-init זוכר איזו מכונה הוא כבר הכין. החלף את השרת במקום להפעיל אותו מחדש.")),
      q(t("Why rebuild the image every week when the recipe hasn't changed?", "למה לבנות את ה-image מחדש כל שבוע אם המתכון לא השתנה?"),
        [t("Images expire after seven days", "תוקף של image פג אחרי שבעה ימים"), t("It makes the image smaller", "זה מקטין את ה-image"), t("Packer requires it", "Packer דורש את זה"), t("The base system and packages get security fixes all the time", "מערכת הבסיס והחבילות מקבלות תיקוני אבטחה כל הזמן")], 3,
        t("The recipe says \"the newest Ubuntu image and the current packages\". Those change even when your file doesn't.", "המתכון אומר \"ה-image החדש ביותר של Ubuntu והחבילות העדכניות\". הם משתנים גם כשהקובץ שלך לא."))
    ],
    related: ["vms", "linux-patching-packages", "aws-ec2-auto-scaling", "ansible-hands-on", "cloud-iac", "docker-images", "cloud-secrets-management", "dependency-updates-bots"]
  });

  /* ---------- dependency updates ---------- */
  INFRA.lessons.push({
    id: "dependency-updates-bots", track: "git", order: 8, icon: "🔄", level: 2, minutes: 12,
    title: t("Dependency Updates without the Noise: Renovate and Dependabot", "עדכוני dependencies בלי הרעש: Renovate ו-Dependabot"),
    tldr: t("Let a bot open the update pull requests, and decide by risk: small updates with good tests are merged automatically, large ones get a person, and new versions wait a few days before you take them. Security fixes skip the queue.",
      "תן ל-bot לפתוח את ה-pull requests של העדכונים, והחלט לפי סיכון: עדכונים קטנים עם בדיקות טובות ממוזגים לבד, גדולים מקבלים אדם, וגרסאות חדשות מחכות כמה ימים לפני שלוקחים אותן. תיקוני אבטחה עוקפים את התור."),
    intro: t(`<p>A serious vulnerability is published in a library you use. The fix is one version up, or so it says. But your project is three years behind, so the fixed version needs a new framework, which needs a new runtime. A ten-minute fix becomes a two-week project, and the security team asks for an update every morning.</p>
<p>So somebody turns on an update bot. On Monday there are 47 open pull requests. By Wednesday everybody ignores them, and a month later they're turned off. In this lesson we'll find the way between the two: updates that arrive all the time, and hardly need you.</p>`,
      `<p>מתפרסמת חולשה חמורה בספרייה שאתה משתמש בה. התיקון נמצא גרסה אחת קדימה, לפחות לפי ההודעה. אבל הפרויקט שלך שלוש שנים מאחור, ולכן הגרסה המתוקנת צריכה framework חדש, שצריך runtime חדש. תיקון של עשר דקות הופך לפרויקט של שבועיים, וצוות האבטחה מבקש עדכון כל בוקר.</p>
<p>אז מישהו מפעיל bot של עדכונים. ביום שני יש 47 pull requests פתוחים. עד יום רביעי כולם מתעלמים מהם, ואחרי חודש מכבים אותו. בשיעור הזה נמצא את הדרך שבאמצע: עדכונים שמגיעים כל הזמן, וכמעט לא צריכים אותך.</p>`),
    analogy: t("Washing dishes. After every meal it takes two minutes and nobody thinks about it. After a month it's a whole weekend, some of the pots can't be saved, and there's nothing clean to eat from exactly when guests arrive.",
      "שטיפת כלים. אחרי כל ארוחה זה לוקח שתי דקות ואף אחד לא חושב על זה. אחרי חודש זה סוף שבוע שלם, חלק מהסירים כבר אבודים, ואין צלחת נקייה בדיוק כשמגיעים אורחים."),
    sections: [
      { h: t("What the number promises", "מה המספר מבטיח"),
        body: t(`<p>To decide which updates need a person, we need a way to guess the risk. Most libraries number their versions according to <strong>semantic versioning</strong>, and the position of the number that changed is a message from the author:</p>
<table>
<tr><th>From 4.7.2 to</th><th>Name</th><th>The author says</th><th>What to do with it</th></tr>
<tr><td><code>4.7.3</code></td><td>patch</td><td>a bug fix, nothing else</td><td>merge automatically if tests pass</td></tr>
<tr><td><code>4.8.0</code></td><td>minor</td><td>something new, the old still works</td><td>usually the same</td></tr>
<tr><td><code>5.0.0</code></td><td>major</td><td>something you use may have changed</td><td>a person reads the release notes</td></tr>
</table>
<p>It's a promise and not a guarantee. A bug fix changes behaviour, and somewhere there is code that relied on the bug. So the number tells you how much attention to give, and your tests tell you whether it works.</p>
<p>You also need a <strong>lockfile</strong>, such as <code>package-lock.json</code>, <code>uv.lock</code> or <code>go.sum</code> together with <code>go.mod</code>. It fixes the exact versions, so an update happens only when somebody changes the file. Without one, two builds of the same commit can contain different code, and there is nothing for a bot to update.</p>`,
          `<p>כדי להחליט אילו עדכונים צריכים אדם, צריך דרך לנחש את הסיכון. רוב הספריות ממספרות גרסאות לפי <strong>semantic versioning</strong>, והמקום של המספר שהשתנה הוא הודעה מהכותב:</p>
<table>
<tr><th>מגרסה 4.7.2 אל</th><th>שם</th><th>מה הכותב אומר</th><th>מה לעשות עם זה</th></tr>
<tr><td><code>4.7.3</code></td><td>patch</td><td>תיקון באג, ושום דבר אחר</td><td>למזג אוטומטית אם הבדיקות עוברות</td></tr>
<tr><td><code>4.8.0</code></td><td>minor</td><td>משהו חדש, והישן עדיין עובד</td><td>בדרך כלל אותו דבר</td></tr>
<tr><td><code>5.0.0</code></td><td>major</td><td>ייתכן שהשתנה משהו שאתה משתמש בו</td><td>אדם קורא את ה-release notes</td></tr>
</table>
<p>זו הבטחה ולא ערובה. תיקון באג משנה התנהגות, ואיפשהו יש קוד שהסתמך על הבאג. לכן המספר אומר כמה תשומת לב לתת, והבדיקות שלך אומרות אם זה עובד.</p>
<p>צריך גם <strong>lockfile</strong>, כמו <code>package-lock.json</code> או <code>uv.lock</code>, או <code>go.sum</code> ביחד עם <code>go.mod</code>. הוא מקבע את הגרסאות המדויקות, ולכן עדכון קורה רק כשמישהו משנה את הקובץ. בלעדיו, שתי בניות של אותו commit יכולות להכיל קוד שונה, ול-bot אין מה לעדכן.</p>`) },
      { h: t("From 47 pull requests to two", "מ-47 pull requests לשניים"),
        body: t(`<p>Now the bot. Renovate reads one file, <code>renovate.json</code>, in the root of the repository. This one turns the ideas from the previous section into rules, and each block answers one complaint about noise:</p>
<pre>{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended", "schedule:weekly"],
  "minimumReleaseAge": "7 days",
  "packageRules": [
    {
      "description": "Small updates: one PR, merged when the tests pass",
      "matchUpdateTypes": ["minor", "patch"],
      "groupName": "small updates",
      "automerge": true
    },
    {
      "description": "Major updates: only when somebody asks for them",
      "matchUpdateTypes": ["major"],
      "dependencyDashboardApproval": true
    }
  ],
  "vulnerabilityAlerts": {
    "labels": ["security"]
  }
}</pre>
<p>"Too many pull requests" is answered by <code>groupName</code>: all the small updates arrive as one. "All day long" is answered by the weekly schedule. "I have no time to press merge" is answered by <code>automerge</code>. Major updates wait as a list in one issue, the dependency dashboard, and you tick a box when you're ready for one.</p>
<p>Security fixes don't wait for Monday. Renovate ignores the schedule for vulnerability alerts, so they arrive as soon as they're known.</p>
<p>What about <strong>Dependabot</strong>? It's built into GitHub and needs less to begin with. A few lines in <code>.github/dependabot.yml</code> do the grouping and the waiting:</p>
<pre>version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule: { interval: "weekly" }
    cooldown: { default-days: 7 }
    groups:
      small-updates:
        update-types: ["minor", "patch"]</pre>
<p>Start with Dependabot if everything is on GitHub and you have a few repositories. Take Renovate when you want one shared configuration for many repositories, automatic merging as a setting, or when you're not on GitHub.</p>`,
          `<p>ועכשיו ה-bot. Renovate קורא קובץ אחד, <code>renovate.json</code>, בתיקייה הראשית של ה-repository. הקובץ הזה הופך את הרעיונות מהחלק הקודם לכללים, וכל בלוק עונה על תלונה אחת על רעש:</p>
<pre>{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended", "schedule:weekly"],
  "minimumReleaseAge": "7 days",
  "packageRules": [
    {
      "description": "Small updates: one PR, merged when the tests pass",
      "matchUpdateTypes": ["minor", "patch"],
      "groupName": "small updates",
      "automerge": true
    },
    {
      "description": "Major updates: only when somebody asks for them",
      "matchUpdateTypes": ["major"],
      "dependencyDashboardApproval": true
    }
  ],
  "vulnerabilityAlerts": {
    "labels": ["security"]
  }
}</pre>
<p>על "יותר מדי pull requests" עונה <code>groupName</code>: כל העדכונים הקטנים מגיעים כאחד. על "כל היום" עונה לוח הזמנים השבועי. על "אין לי זמן ללחוץ merge" עונה <code>automerge</code>. עדכונים גדולים מחכים כרשימה ב-issue אחד, ה-dependency dashboard, ואתה מסמן תיבה כשאתה מוכן לאחד מהם.</p>
<p>תיקוני אבטחה לא מחכים ליום שני. Renovate מתעלם מלוח הזמנים בהתראות על חולשות, ולכן הם מגיעים ברגע שנודע עליהם.</p>
<p>ומה עם <strong>Dependabot</strong>? הוא מובנה ב-GitHub וצריך פחות כדי להתחיל. כמה שורות ב-<code>.github/dependabot.yml</code> עושות את הקיבוץ ואת ההמתנה:</p>
<pre>version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule: { interval: "weekly" }
    cooldown: { default-days: 7 }
    groups:
      small-updates:
        update-types: ["minor", "patch"]</pre>
<p>התחל עם Dependabot אם הכול ב-GitHub ויש לך מעט repositories. קח את Renovate כשאתה רוצה הגדרה משותפת אחת להרבה repositories, מיזוג אוטומטי כהגדרה, או כשאתה לא ב-GitHub.</p>`) },
      { h: t("Why wait a week for the newest version?", "למה לחכות שבוע לגרסה הכי חדשה?"),
        body: t(`<p>There is one line in both files that seems to go against everything we said: <code>minimumReleaseAge</code> in Renovate, <code>cooldown</code> in Dependabot. If being up to date is good, why wait?</p>
<p>Because sometimes the update <em>is</em> the attack. Somebody steals the account of a library's author and publishes a version with malicious code. Projects that update within minutes run it in their pipeline, where the deploy keys are. Many such versions are found and removed within hours or days. Waiting lets others find them first.</p>
<p>So there are two different risks, and they pull in opposite directions:</p>
<table>
<tr><th></th><th>Ordinary update</th><th>Security fix</th></tr>
<tr><td>Risk in waiting</td><td>small</td><td>large, the hole is public</td></tr>
<tr><td>Risk in hurrying</td><td>a bad or malicious version</td><td>usually smaller than the hole</td></tr>
<tr><td>So</td><td>wait a few days</td><td>take it now, with tests</td></tr>
</table>
<p>Libraries aren't the only dependencies. The images in your Dockerfile, the modules in your Terraform and the actions in your pipeline are other people's code too. A tag such as <code>v4</code> can be moved to point at different code, so pin what runs with your permissions to an exact hash, and let the bot update the hash:</p>
<pre>uses: actions/checkout@&lt;full commit sha&gt;  # v4</pre>
<p>In Renovate the preset <code>helpers:pinGitHubActionDigests</code> does this for you.</p>`,
          `<p>בשני הקבצים יש שורה אחת שנראית מנוגדת לכל מה שאמרנו: <code>minimumReleaseAge</code> ב-Renovate, ו-<code>cooldown</code> ב-Dependabot. אם טוב להיות מעודכן, למה לחכות?</p>
<p>כי לפעמים העדכון <em>הוא</em> ההתקפה. מישהו גונב את החשבון של כותב הספרייה ומפרסם גרסה עם קוד זדוני. פרויקטים שמתעדכנים תוך דקות מריצים אותה ב-pipeline שלהם, במקום שבו נמצאים מפתחות ה-deploy. הרבה גרסאות כאלה מתגלות ומוסרות תוך שעות או ימים. ההמתנה נותנת לאחרים למצוא אותן קודם.</p>
<p>יש כאן שני סיכונים שונים, והם מושכים לכיוונים הפוכים:</p>
<table>
<tr><th></th><th>עדכון רגיל</th><th>תיקון אבטחה</th></tr>
<tr><td>הסיכון בהמתנה</td><td>קטן</td><td>גדול, החולשה כבר ידועה לכולם</td></tr>
<tr><td>הסיכון במהירות</td><td>גרסה פגומה או זדונית</td><td>בדרך כלל קטן מהחולשה עצמה</td></tr>
<tr><td>ולכן</td><td>לחכות כמה ימים</td><td>לקחת עכשיו, עם בדיקות</td></tr>
</table>
<p>ספריות הן לא ה-dependencies היחידות. גם ה-images ב-Dockerfile, המודולים ב-Terraform וה-actions ב-pipeline הם קוד של אנשים אחרים. אפשר להזיז tag כמו <code>v4</code> כך שיצביע על קוד אחר, ולכן את מה שרץ עם ההרשאות שלך מקבעים ל-hash מדויק, ונותנים ל-bot לעדכן את ה-hash:</p>
<pre>uses: actions/checkout@&lt;full commit sha&gt;  # v4</pre>
<p>ב-Renovate ה-preset בשם <code>helpers:pinGitHubActionDigests</code> עושה את זה בשבילך.</p>`) },
      { h: t("Automatic merging is a test of your tests", "מיזוג אוטומטי הוא מבחן לבדיקות שלך"),
        body: t(`<p>The uncomfortable part is <code>automerge</code>. Would you let a bot merge to main while you sleep? If the answer is no, ask why. Usually it isn't the bot you don't trust. It's your tests.</p>
<p>Then go step by step, and let trust grow:</p>
<ol>
<li>Require passing checks on the main branch. Without that rule, automatic merging merges broken code too.</li>
<li>Begin with tools that never reach production, such as linters and test libraries.</li>
<li>Add patch updates, then minor ones. Each time an update breaks something, write the test that would have caught it.</li>
<li>Keep major versions, the database driver and the authentication library for a person.</li>
</ol>
<p>A deploy that goes out gradually and can be rolled back is part of this too. It catches what tests don't, whoever pressed the button.</p>
<p>If you're starting three years behind, don't turn on everything at once. First update to the last version of the major you already have, then move one major at a time. The noise in the first weeks is the old debt, not the bot's fault.</p>
<p>And when the next vulnerability is published, look at the project from the beginning again. If you're one patch behind, the fix really does take ten minutes. That is what the two weekly pull requests bought you.</p>`,
          `<p>החלק הלא נוח הוא <code>automerge</code>. היית נותן ל-bot למזג ל-main בזמן שאתה ישן? אם התשובה היא לא, שאל למה. בדרך כלל זה לא ה-bot שאתה לא סומך עליו. אלה הבדיקות שלך.</p>
<p>אז מתקדמים צעד אחר צעד, ונותנים לאמון לגדול:</p>
<ol>
<li>דרוש שהבדיקות יעברו ב-branch הראשי. בלי הכלל הזה, מיזוג אוטומטי ימזג גם קוד שבור.</li>
<li>התחל בכלים שלא מגיעים אף פעם ל-production, כמו linters וספריות של בדיקות.</li>
<li>הוסף עדכוני patch, ואחר כך minor. בכל פעם שעדכון שובר משהו, כתוב את הבדיקה שהייתה תופסת אותו.</li>
<li>השאר לאדם את גרסאות ה-major, את ה-driver של ה-database ואת ספריית האימות.</li>
</ol>
<p>גם deploy שיוצא בהדרגה ואפשר להחזיר אותו אחורה הוא חלק מזה. הוא תופס מה שהבדיקות לא תפסו, לא משנה מי לחץ על הכפתור.</p>
<p>אם אתה מתחיל בפיגור של שלוש שנים, אל תפעיל הכול בבת אחת. קודם עדכן לגרסה האחרונה של ה-major שכבר יש לך, ואז התקדם major אחד בכל פעם. הרעש בשבועות הראשונים הוא החוב הישן, לא אשמת ה-bot.</p>
<p>וכשתתפרסם החולשה הבאה, חזור לפרויקט מההתחלה. אם אתה patch אחד מאחור, התיקון באמת לוקח עשר דקות. את זה קנו לך שני ה-pull requests של כל שבוע.</p>`) }
    ],
    handsOn: [
      { cmd: "npm outdated", what: t("See how far behind you are: current, wanted and latest version of every library. In Python: <code>pip list --outdated</code>.", "לראות כמה אתה מאחור: הגרסה הנוכחית, הרצויה והאחרונה של כל ספרייה. ב-Python: <code>pip list --outdated</code>.") },
      { cmd: "npx --yes --package renovate -- renovate-config-validator", what: t("Check <code>renovate.json</code> before you commit it. A mistake in the file stops the updates.", "לבדוק את <code>renovate.json</code> לפני commit. טעות בקובץ עוצרת את העדכונים.") },
      { cmd: "npm audit --omit=dev", what: t("List known vulnerabilities in what you actually ship.", "להציג חולשות ידועות במה שבאמת עולה ל-production.") }
    ],
    mnemonic: t("Small ones by themselves, big ones with a person, new ones after a week, security ones now.", "קטנים לבד, גדולים עם אדם, חדשים אחרי שבוע, אבטחה עכשיו."),
    pitfalls: [
      t("Turning on automatic merging without required checks on the main branch. The bot merges when nothing stops it, and nothing does.", "להפעיל מיזוג אוטומטי בלי בדיקות חובה ב-branch הראשי. ה-bot ממזג כששום דבר לא עוצר אותו, ושום דבר לא עוצר."),
      t("Giving the pipelines of update pull requests access to production secrets. That's the code you trust least, running before anyone looked at it.", "לתת ל-pipelines של pull requests של עדכונים גישה לסודות של production. זה הקוד שאתה הכי פחות סומך עליו, והוא רץ לפני שמישהו הסתכל."),
      t("Updating the lockfile by deleting it and creating it again. Hundreds of versions change at once, and when something breaks you can't tell which one did it.", "לעדכן את ה-lockfile על ידי מחיקה ויצירה מחדש. מאות גרסאות משתנות בבת אחת, וכשמשהו נשבר אי אפשר לדעת מי גרם לזה.")
    ],
    interview: [
      { q: t("The team ignores the bot's pull requests. What do you change?", "הצוות מתעלם מה-pull requests של ה-bot. מה תשנה?"),
        a: t("Fewer, and mostly without people. Group small updates into one weekly pull request, merge it automatically behind required checks, and keep major updates as a list to plan from. Then separate security fixes, with an owner and a deadline. I'd track how old the open updates are and not how many were opened.", "פחות, ורובם בלי אנשים. אקבץ עדכונים קטנים ל-pull request שבועי אחד, אמזג אותו אוטומטית מאחורי בדיקות חובה, ואשאיר עדכונים גדולים כרשימה לתכנון. אפריד את תיקוני האבטחה, עם אחראי ותאריך יעד. ואעקוב אחרי הגיל של העדכונים הפתוחים, לא אחרי כמה נפתחו.") },
      { q: t("Isn't it safer never to update something that works?", "לא בטוח יותר לא לעדכן משהו שעובד?"),
        a: t("It feels safer until the first urgent fix. Then you make the largest jump at the worst time. Small regular updates cost a little each week and keep the urgent one small. For something that is truly frozen, write down who decided it, and watch it for vulnerabilities.", "זה מרגיש בטוח עד התיקון הדחוף הראשון. ואז עושים את הקפיצה הכי גדולה בזמן הכי גרוע. עדכונים קטנים וקבועים עולים מעט כל שבוע ושומרים שהדחוף יהיה קטן. אם משהו באמת מוקפא, כתוב מי החליט על כך, ועקוב אחרי חולשות בו.") }
    ],
    quiz: [
      q(t("What does going from 4.7.2 to 5.0.0 tell you in semantic versioning?", "לפי semantic versioning, מה אומר מעבר מ-4.7.2 ל-5.0.0?"),
        [t("Something you rely on may have changed", "ייתכן שהשתנה משהו שאתה מסתמך עליו"), t("Only bugs were fixed", "תוקנו רק באגים"), t("The library is faster", "הספרייה מהירה יותר"), t("The old version was deleted", "הגרסה הישנה נמחקה")], 0,
        t("The first number changes when the author breaks compatibility, so a person should read the release notes.", "המספר הראשון משתנה כשהכותב שובר תאימות, ולכן כדאי שאדם יקרא את ה-release notes.")),
      q(t("Why wait a few days before taking an ordinary new version?", "למה לחכות כמה ימים לפני שלוקחים גרסה חדשה רגילה?"),
        [t("Downloads are faster later", "ההורדות מהירות יותר אחר כך"), t("The lockfile needs time", "ה-lockfile צריך זמן"), t("Malicious or broken versions are often found within days", "גרסאות זדוניות או שבורות מתגלות הרבה פעמים תוך ימים"), t("The licence changes after a week", "הרישיון משתנה אחרי שבוע")], 2,
        t("Waiting lets others meet the bad version first. Security fixes are the exception, because there the known hole is the bigger risk.", "ההמתנה נותנת לאחרים לפגוש קודם את הגרסה הפגומה. תיקוני אבטחה הם היוצא מן הכלל, כי שם החולשה הידועה היא הסיכון הגדול יותר.")),
      q(t("What must exist before you turn on automatic merging?", "מה חייב להיות קיים לפני שמפעילים מיזוג אוטומטי?"),
        [t("A second bot", "bot שני"), t("Required passing checks on the main branch", "בדיקות חובה שעוברות ב-branch הראשי"), t("A major version of every library", "גרסת major של כל ספרייה"), t("A monorepo", "monorepo")], 1,
        t("The checks take the place of the reviewer. Without them the bot merges broken code as happily as good code.", "הבדיקות מחליפות את מי שעושה review. בלעדיהן ה-bot ממזג קוד שבור באותה שמחה כמו קוד תקין."))
    ],
    related: ["git-repo-security", "staff-supply-chain", "cicd-github-actions", "sec-vuln-management", "regression-prevention", "backward-compat-deep", "dev-env-reproducible", "golden-images-packer-cloud-init"]
  });

  const g = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, def: t(en, he), lesson, ...(aliases ? { aliases } : {}) });
  g("WireGuard", "networking", "net-vpn-wireguard", "A small, modern VPN protocol. Each side is known by its public key, and packets travel encrypted over UDP.", "פרוטוקול VPN קטן ומודרני. כל צד מזוהה לפי המפתח הציבורי שלו, וה-packets עוברים מוצפנים מעל UDP.");
  g("Split tunnel", "networking", "net-vpn-wireguard", "A VPN setup in which only some addresses go through the tunnel. The rest goes straight to the internet.", "הגדרת VPN שבה רק חלק מהכתובות עוברות במנהרה. השאר יוצא ישירות לאינטרנט.", ["split tunneling"]);
  g("Mesh VPN", "networking", "net-vpn-wireguard", "A VPN where machines connect directly to each other, and a control server only hands out keys and settings.", "VPN שבו מכונות מתחברות ישירות זו לזו, ושרת בקרה רק מחלק מפתחות והגדרות.");
  g("Golden image", "cloud", "golden-images-packer-cloud-init", "A disk image with everything already installed, from which all servers of one kind are created.", "image של דיסק שהכול כבר מותקן בו, וממנו יוצרים את כל השרתים מאותו סוג.", ["golden images"]);
  g("Packer", "cloud", "golden-images-packer-cloud-init", "A tool that builds machine images from a recipe file: it starts a temporary machine, runs the steps and saves the disk.", "כלי שבונה images של מכונות לפי קובץ מתכון: מפעיל מכונה זמנית, מריץ את השלבים ושומר את הדיסק.");
  g("User data", "cloud", "golden-images-packer-cloud-init", "Text you give when creating a cloud machine. cloud-init reads it on the first boot. It isn't a place for secrets.", "טקסט שנותנים כשיוצרים מכונה בענן. cloud-init קורא אותו בעלייה הראשונה. זה לא מקום לסודות.");
  g("Lockfile", "git", "dependency-updates-bots", "A file that records the exact version of every library, so each build uses the same ones.", "קובץ שרושם את הגרסה המדויקת של כל ספרייה, כדי שכל build ישתמש באותן גרסאות.", ["lockfiles", "lock file"]);
  g("Renovate", "git", "dependency-updates-bots", "A bot that opens pull requests when a newer version of a dependency exists, according to rules you write.", "bot שפותח pull requests כשיש גרסה חדשה של dependency, לפי כללים שאתה כותב.");
})();
