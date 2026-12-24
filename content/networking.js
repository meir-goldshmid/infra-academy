window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ============================================================
// Track: networking
// ============================================================

window.INFRA.lessons.push({
  id: "net-osi-tcpip",
  track: "networking",
  order: 1,
  icon: "🧅",
  level: 1,
  minutes: 13,
  title: { en: "OSI vs TCP/IP: the layer cake", he: "OSI מול TCP/IP: עוגת השכבות" },
  tldr: {
    en: "Networking is envelopes inside envelopes: each layer wraps the data with its own header (MAC, IP, port) and only cares about its own job.",
    he: "רשת זה מעטפה בתוך מעטפה: כל שכבה עוטפת את המידע ב-header משלה (MAC, IP, port) ודואגת רק לתפקיד שלה."
  },
  intro: {
    en: `<p>Two tickets are waiting for you, and both say "I can't connect to the server". The first one includes the error <code>connection refused</code>, the second one <code>connection timed out</code>. A colleague from the network team glances at them and says: "The first one is on the host, the second one is probably a firewall." It took a few seconds, without running a single command.</p>
<p>It looks like magic, but it's only a mental map. Networks are built in layers, every layer has one job, and every error message belongs to one of them. In this lesson we'll draw that map, follow one connection through it, and come back to both tickets able to explain them.</p>`,
    he: `<p>מחכים לך שני tickets, ובשניהם כתוב "אני לא מצליח להתחבר לשרת". בראשון מופיעה השגיאה <code>connection refused</code>, ובשני <code>connection timed out</code>. מישהו מצוות הרשת מציץ בהם ואומר: "הראשון זה במכונה עצמה, השני זה כנראה firewall". זה לקח כמה שניות, בלי להריץ אף פקודה.</p>
<p>זה נראה כמו קסם, אבל זו רק מפה בראש. רשתות בנויות בשכבות, לכל שכבה יש תפקיד אחד, וכל הודעת שגיאה שייכת לאחת מהן. בשיעור הזה נצייר את המפה, נעקוב דרכה אחרי חיבור אחד, ונחזור לשני ה-tickets כשאנחנו יודעים להסביר אותם.</p>`
  },
  analogy: {
    en: "Sending a packet is like mailing a letter inside an office: you write the letter (HTTP), put it in an envelope with the department name (TCP port), put that in a bigger envelope with the street address (IP), and hand it to the courier who only knows the next hallway (MAC). Each courier opens only the outer envelope it understands, then re-wraps it for the next hop.",
    he: "לשלוח packet זה כמו לשלוח מכתב בדואר פנימי: כותבים את המכתב (HTTP), שמים במעטפה עם שם המחלקה (TCP port), את זה שמים במעטפה גדולה עם כתובת הרחוב (IP), ומוסרים לשליח שמכיר רק את המסדרון הבא (MAC). כל שליח פותח רק את המעטפה החיצונית שהוא מבין, ועוטף מחדש בשביל ה-hop הבא."
  },
  sections: [
    {
      h: { en: "Why people say \"L4\" and \"L7\"", he: "למה כולם אומרים \"L4\" ו-\"L7\"" },
      body: {
        en: `<p>Sending data between two computers involves many small problems: turning bits into a signal, finding the next device, finding the right machine, finding the right program on it, and understanding what was said. Nobody wants to solve them all in one piece of code, so they are split into layers. Each layer does its own job and relies on the one below it.</p>
<p>There are two common ways to draw the split. The <strong>OSI model</strong> has 7 layers, and today it is mostly a teaching tool and a shared vocabulary. The <strong>TCP/IP model</strong> has 4 layers and describes what the Internet actually runs. Here they are side by side. Read the table from the bottom up, from the cable to the application:</p>
<table>
<tr><th>OSI #</th><th>OSI name</th><th>TCP/IP</th><th>Address / unit</th><th>Examples</th></tr>
<tr><td>7</td><td>Application</td><td rowspan="3">Application</td><td>URL, headers</td><td>HTTP, DNS, gRPC, SSH</td></tr>
<tr><td>6</td><td>Presentation</td><td>-</td><td>TLS*, encoding</td></tr>
<tr><td>5</td><td>Session</td><td>-</td><td>(rarely discussed)</td></tr>
<tr><td>4</td><td>Transport</td><td>Transport</td><td>Port / segment</td><td>TCP, UDP, QUIC</td></tr>
<tr><td>3</td><td>Network</td><td>Internet</td><td>IP / packet</td><td>IPv4, IPv6, ICMP</td></tr>
<tr><td>2</td><td>Data link</td><td rowspan="2">Link</td><td>MAC / frame</td><td>Ethernet, Wi-Fi, ARP</td></tr>
<tr><td>1</td><td>Physical</td><td>bits</td><td>cables, radio, fiber</td></tr>
</table>
<p>The asterisk is there because TLS doesn't fit neatly anywhere. Some people call it "L6", others say "between L4 and L7", and it isn't worth an argument.</p>
<p>In practice engineers mix the two models freely. When someone says "L4 load balancer" or "L7 firewall", they are using OSI numbers to describe a TCP/IP network. The number tells you how deep into the data that device looks. So you don't need to recite seven names. You need to know four of these layers well: 2, 3, 4 and 7. Let's see what lives in each of them.</p>`,
        he: `<p>כדי להעביר מידע בין שני מחשבים צריך לפתור הרבה בעיות קטנות: להפוך ביטים לאות, למצוא את הרכיב הבא בדרך, למצוא את המכונה הנכונה, למצוא בה את התוכנה הנכונה, ולהבין מה נאמר. אף אחד לא רוצה לפתור את הכול בקטע קוד אחד, ולכן מחלקים לשכבות. כל שכבה עושה את שלה וסומכת על זו שמתחתיה.</p>
<p>יש שתי דרכים מקובלות לצייר את החלוקה. ל-<strong>OSI</strong> יש 7 שכבות, והיום הוא בעיקר כלי לימוד ושפה משותפת. ל-<strong>TCP/IP</strong> יש 4 שכבות, והוא מתאר את מה שהאינטרנט באמת מריץ. הנה שניהם זה לצד זה. קרא את הטבלה מלמטה למעלה, מהכבל אל האפליקציה:</p>
<table>
<tr><th>OSI #</th><th>שם</th><th>TCP/IP</th><th>כתובת / יחידה</th><th>דוגמאות</th></tr>
<tr><td>7</td><td>Application</td><td rowspan="3">Application</td><td>URL, headers</td><td>HTTP, DNS, gRPC, SSH</td></tr>
<tr><td>6</td><td>Presentation</td><td>-</td><td>TLS*, encoding</td></tr>
<tr><td>5</td><td>Session</td><td>-</td><td>(כמעט לא מדברים עליה)</td></tr>
<tr><td>4</td><td>Transport</td><td>Transport</td><td>Port / segment</td><td>TCP, UDP, QUIC</td></tr>
<tr><td>3</td><td>Network</td><td>Internet</td><td>IP / packet</td><td>IPv4, IPv6, ICMP</td></tr>
<tr><td>2</td><td>Data link</td><td rowspan="2">Link</td><td>MAC / frame</td><td>Ethernet, Wi-Fi, ARP</td></tr>
<tr><td>1</td><td>Physical</td><td>bits</td><td>כבלים, רדיו, סיבים</td></tr>
</table>
<p>הכוכבית שם כי TLS לא נכנס יפה לאף שכבה. יש מי שקורא לו "L6", אחרים אומרים "בין L4 ל-L7", ולא שווה להתווכח על זה.</p>
<p>בפועל מהנדסים מערבבים בין המודלים בחופשיות. מי שאומר "L4 load balancer" או "L7 firewall" משתמש במספרים של OSI כדי לתאר רשת TCP/IP, והמספר אומר עד איזה עומק הרכיב הזה מסתכל לתוך המידע. לכן לא צריך לדקלם שבעה שמות. צריך להכיר היטב ארבע שכבות: 2, 3, 4 ו-7. בוא נראה מה יש בכל אחת.</p>`
      }
    },
    {
      h: { en: "Three addresses for one packet", he: "שלוש כתובות ל-packet אחד" },
      body: {
        en: `<p>A surprising thing about a packet is that it carries several addresses at once. Each one answers a different question, and each layer reads only its own.</p>
<p><strong>L2, the MAC address: who is next?</strong> A MAC is a 48-bit hardware ID such as <code>0a:1b:2c:3d:4e:5f</code>, and it only matters on the <em>local</em> segment. A switch forwards frames by MAC. If your machine knows only an IP, it uses ARP to ask the neighbours "who has 10.0.1.7?" and gets a MAC back. At every router hop the MAC is replaced, because the "next" device is a different one.</p>
<p><strong>L3, the IP address: which machine at the end?</strong> The source and destination IP stay the same along the whole path, unless a NAT device rewrites them. A router looks at the destination IP, checks its route table and passes the packet on. It doesn't care what is inside.</p>
<p><strong>L4, the port: which program on that machine?</strong> 443 is HTTPS, 22 is SSH, 5432 is Postgres. Your own side needs a port too, so the operating system picks a random <em>ephemeral</em> one (on Linux, by default, from 32768-60999). Together these values identify one connection: protocol, source IP, source port, destination IP, destination port. This is called the <strong>5-tuple</strong>, and you'll meet it again in firewalls, load balancers and NAT.</p>
<p><strong>L7, the application: what do you want?</strong> Here the content finally has a meaning: an HTTP method, a path, a Host header, cookies. A device that works at L7 can send <code>/api</code> to one place and <code>/images</code> to another. A device that works at L4 can't, because it never reads past the port.</p>
<p>Now we know how a packet finds the right program. But before TCP agrees to carry any data, the two sides have to be introduced.</p>`,
        he: `<p>דבר מפתיע ב-packet הוא שיש עליו כמה כתובות בו זמנית. כל אחת עונה על שאלה אחרת, וכל שכבה קוראת רק את שלה.</p>
<p><strong>שכבה L2, כתובת MAC: מי הבא בתור?</strong> כתובת MAC היא מזהה חומרה של 48 ביט, כמו <code>0a:1b:2c:3d:4e:5f</code>, והיא רלוונטית רק ב-segment <em>המקומי</em>. switch מעביר frames לפי MAC. אם המכונה שלך יודעת רק IP, היא משתמשת ב-ARP כדי לשאול את השכנים "למי יש 10.0.1.7?" ומקבלת בחזרה MAC. בכל hop של router ה-MAC מוחלף, כי הרכיב "הבא" הוא כבר רכיב אחר.</p>
<p><strong>שכבה L3, כתובת IP: איזו מכונה בקצה?</strong> ה-IP של המקור ושל היעד נשארים זהים לאורך כל הדרך, אלא אם רכיב NAT משכתב אותם. ה-router מסתכל על ה-IP של היעד, בודק ב-route table שלו ומעביר הלאה. מה שבפנים לא מעניין אותו.</p>
<p><strong>שכבה L4, ה-port: איזו תוכנה במכונה הזו?</strong> ה-port של HTTPS הוא 443, של SSH הוא 22 ושל Postgres הוא 5432. גם הצד שלך צריך port, ולכן מערכת ההפעלה בוחרת port <em>ephemeral</em> אקראי (בלינוקס ברירת המחדל היא מהטווח 32768-60999). הערכים האלה יחד מזהים חיבור אחד: פרוטוקול, IP ו-port של המקור, IP ו-port של היעד. קוראים לזה <strong>5-tuple</strong>, ותפגוש אותו שוב ב-firewalls, ב-load balancers וב-NAT.</p>
<p><strong>שכבה L7, האפליקציה: מה אתה רוצה?</strong> כאן לתוכן יש סוף סוף משמעות: HTTP method, path, Host header, cookies. רכיב שעובד ב-L7 יכול לשלוח את <code>/api</code> למקום אחד ואת <code>/images</code> למקום אחר. רכיב שעובד ב-L4 לא יכול, כי הוא אף פעם לא קורא מעבר ל-port.</p>
<p>עכשיו ברור איך packet מוצא את התוכנה הנכונה. אבל לפני ש-TCP מסכים להעביר מידע, שני הצדדים צריכים להכיר.</p>`
      }
    },
    {
      h: { en: "The TCP handshake, and what happens when nobody answers", he: "ה-handshake של TCP, ומה קורה כשאף אחד לא עונה" },
      body: {
        en: `<p>Before a single byte of HTTP flows, TCP sets up a connection with three short messages. Read them as a conversation:</p>
<ol><li><code>SYN</code> - client: "I want to talk, my sequence starts at x."</li>
<li><code>SYN-ACK</code> - server: "OK, got x, mine starts at y."</li>
<li><code>ACK</code> - client: "Got y." Connection is ESTABLISHED.</li></ol>
<p>The two numbers x and y are starting points for counting bytes. Thanks to them, TCP can later put segments back in order, notice that one was lost and send it again. It also slows down when the receiver is full (flow control) or when the network is (congestion control).</p>
<p>The introduction costs <strong>one full round trip (RTT)</strong> before any data moves. From Tel Aviv to us-east-1 that is about 130 ms. TLS 1.3 adds another one, so a fresh HTTPS connection spends about 2 RTT, roughly 260 ms, before the request even leaves. That's why keep-alive and connection pooling matter so much: they pay this price once and reuse the connection.</p>
<p>A connection normally ends politely, with <code>FIN</code> and <code>ACK</code>. There is also a rude ending, <code>RST</code>, which slams the door. You see it as <em>connection reset by peer</em>.</p>
<p>And this is where our two tickets come from:</p>
<blockquote>💡 <strong>Connection refused</strong> means that a RST came back: the host is up, and nothing is listening on that port. <strong>Connection timed out</strong> means that nothing came back at all, usually because a firewall silently dropped your SYN. The messages look similar and the bugs are completely different.</blockquote>
<p>All this ceremony buys reliability. Do we always want to pay for it?</p>`,
        he: `<p>לפני שבייט אחד של HTTP עובר, TCP מקים חיבור בשלוש הודעות קצרות. קרא אותן כמו שיחה:</p>
<ol><li><code>SYN</code> - הקליינט: "רוצה לדבר, ה-sequence שלי מתחיל ב-x."</li>
<li><code>SYN-ACK</code> - השרת: "קיבלתי x, שלי מתחיל ב-y."</li>
<li><code>ACK</code> - הקליינט: "קיבלתי y." החיבור ESTABLISHED.</li></ol>
<p>שני המספרים, x ו-y, הם נקודת ההתחלה לספירת הבייטים. בזכותם TCP יכול אחר כך לסדר segments לפי הסדר, לגלות שאחד הלך לאיבוד ולשלוח אותו שוב. הוא גם יודע להאט כשהצד המקבל מלא (flow control) או כשהרשת עמוסה (congestion control).</p>
<p>ההיכרות הזו עולה <strong>round trip אחד מלא (RTT)</strong> לפני שעובר מידע כלשהו. מתל אביב ל-us-east-1 זה בערך 130 ms. גם TLS 1.3 מוסיף אחד משלו, ולכן חיבור HTTPS חדש מבזבז בערך 2 RTT, כ-260 ms, עוד לפני שהבקשה יצאה. בגלל זה keep-alive ו-connection pooling כל כך חשובים: משלמים את המחיר פעם אחת וממחזרים את החיבור.</p>
<p>חיבור נסגר בדרך כלל בנימוס, עם <code>FIN</code> ו-<code>ACK</code>. יש גם סיום גס, <code>RST</code>, שטורק את הדלת. אתה רואה אותו בתור <em>connection reset by peer</em>.</p>
<p>ומכאן מגיעים שני ה-tickets שלנו:</p>
<blockquote>💡 השגיאה <strong>connection refused</strong> אומרת שחזר RST: המכונה למעלה, ואף אחד לא מאזין על ה-port הזה. השגיאה <strong>connection timed out</strong> אומרת ששום דבר לא חזר, בדרך כלל כי firewall זרק את ה-SYN שלך בשקט. ההודעות נראות דומות, והבאגים שונים לגמרי.</blockquote>
<p>כל הטקס הזה קונה לנו אמינות. האם תמיד נרצה לשלם עליה?</p>`
      }
    },
    {
      h: { en: "When late is worse than lost: TCP vs UDP", he: "כשאיחור גרוע מאובדן: TCP מול UDP" },
      body: {
        en: `<p>Think about a video call. If a frame gets lost and arrives again a second later, there is nothing to do with it, because the conversation has moved on. Now think about a bank transfer: there you want every byte, in the right order, even if it takes longer.</p>
<p>These two needs are the difference between TCP and UDP:</p>
<table>
<tr><th></th><th>TCP</th><th>UDP</th></tr>
<tr><td>Connection</td><td>Handshake first</td><td>Just send</td></tr>
<tr><td>Delivery</td><td>Reliable, ordered</td><td>Best effort, may drop/reorder</td></tr>
<tr><td>Overhead</td><td>20+ byte header, ACKs</td><td>8 byte header</td></tr>
<tr><td>Used by</td><td>HTTP/1.1, HTTP/2, SSH, Postgres</td><td>DNS, video calls, gaming, QUIC/HTTP/3</td></tr>
</table>
<p>UDP isn't a worse TCP. It simply makes fewer decisions for you: it sends, and whatever should happen after a loss is the application's business. Modern protocols use exactly this freedom. <strong>QUIC</strong>, which HTTP/3 runs on, builds its own reliability on top of UDP. That way it can improve without waiting for every OS kernel and every middlebox in the world to update TCP.</p>
<p>One protocol uses both, and it catches many people. DNS sends normal queries over UDP port 53, but it moves to TCP 53 for big responses and for zone transfers. A firewall rule that says "allow UDP 53 only" therefore creates a system that half works: most names resolve, and a few fail for no visible reason.</p>`,
        he: `<p>תחשוב על שיחת וידאו. אם frame הולך לאיבוד ומגיע שוב אחרי שנייה, אין מה לעשות איתו, כי השיחה כבר התקדמה. עכשיו תחשוב על העברה בנקאית: שם אתה רוצה כל בייט, בסדר הנכון, גם אם זה לוקח יותר זמן.</p>
<p>שני הצרכים האלה הם ההבדל בין TCP ל-UDP:</p>
<table>
<tr><th></th><th>TCP</th><th>UDP</th></tr>
<tr><td>חיבור</td><td>קודם handshake</td><td>פשוט שולחים</td></tr>
<tr><td>אמינות</td><td>אמין ובסדר הנכון</td><td>best effort, יכול ללכת לאיבוד או להתבלגן</td></tr>
<tr><td>Overhead</td><td>header של 20+ בייט, ACKs</td><td>header של 8 בייט</td></tr>
<tr><td>מי משתמש</td><td>HTTP/1.1, HTTP/2, SSH, Postgres</td><td>DNS, שיחות וידאו, גיימינג, QUIC/HTTP/3</td></tr>
</table>
<p>UDP הוא לא גרסה גרועה של TCP. הוא פשוט מחליט פחות בשבילך: הוא שולח, ומה שקורה אחרי אובדן הוא כבר עניין של האפליקציה. פרוטוקולים מודרניים מנצלים בדיוק את החופש הזה. <strong>QUIC</strong>, הבסיס של HTTP/3, בונה אמינות משלו מעל UDP. כך הוא יכול להשתפר בלי לחכות שכל kernel וכל middlebox בעולם יעדכנו את TCP.</p>
<p>יש פרוטוקול אחד שמשתמש בשניהם, והוא מפיל הרבה אנשים. DNS שולח שאילתות רגילות ב-UDP port 53, אבל עובר ל-TCP 53 בתשובות גדולות וב-zone transfers. לכן חוק firewall שאומר "לפתוח רק UDP 53" יוצר מערכת שעובדת חצי: רוב השמות נפתרים, וכמה נכשלים בלי סיבה נראית לעין.</p>`
      }
    },
    {
      h: { en: "Envelopes inside envelopes, and back to the tickets", he: "מעטפה בתוך מעטפה, וחזרה ל-tickets" },
      body: {
        en: `<p>We have met the layers one by one. Now let's put them together and watch a request go out. Your app sends <code>GET /</code>. TCP puts it in an envelope with ports, IP puts that in an envelope with addresses, and Ethernet adds one with MACs. The receiver opens them in the opposite order. This is called <strong>encapsulation</strong>.</p>
<p>Envelopes take up space, and the space is limited. On standard Ethernet, the largest payload of one frame (the <strong>MTU</strong>) is 1500 bytes. Subtract 20 bytes for IP and 20 for TCP, and 1460 bytes of real data remain in each packet. That number is the <strong>MSS</strong>.</p>
<p>Tunnels, such as a VPN, GRE or the VXLAN overlays of Kubernetes, wrap everything in <em>another</em> envelope, which also has to fit into the 1500. When a packet becomes too big, a router along the way should report it with an ICMP message. If something drops that message, the sender never finds out, and the result is strange: small packets pass and large ones vanish. SSH connects and then hangs when you run <code>ls</code> on a big directory. HTTPS hangs right after the handshake.</p>
<blockquote>⚠️ "Small requests work, big responses hang" across a VPN or an overlay is almost always an MTU problem. On Linux, test it with <code>ping -M do -s 1472 host</code>. With the ping and IP headers, that makes exactly 1500 bytes, and it isn't allowed to be split. Lower the size until it passes, and you've found the real limit.</blockquote>
<p>Let's return to the two tickets. A refusal is an answer from layer 4 of a living host, so you go and check whether the program is running and on which port. Silence means the packet disappeared on the way, so you check firewalls and routes. A hang after a good start hints at the size of the envelope. The map did most of the work before you ran anything.</p>
<p>What to remember: L2 is a MAC and the next hop, L3 is an IP and the final machine, L4 is a port and the program, L7 is the meaning. From here, continue to <a href="#/lesson/net-ip-cidr">IP addresses and CIDR math</a> to understand layer 3 properly, or go to <a href="#/lesson/net-troubleshooting">the troubleshooting toolkit</a> to turn this map into commands.</p>`,
        he: `<p>הכרנו את השכבות אחת אחת. עכשיו נחבר אותן ונראה בקשה יוצאת לדרך. האפליקציה שולחת <code>GET /</code>. שכבת TCP שמה אותה במעטפה עם ports, שכבת IP שמה את זה במעטפה עם כתובות, ו-Ethernet מוסיף מעטפה עם כתובות MAC. הצד המקבל פותח אותן בסדר ההפוך. לזה קוראים <strong>encapsulation</strong>.</p>
<p>מעטפות תופסות מקום, והמקום מוגבל. ב-Ethernet רגיל ה-payload הגדול ביותר של frame אחד (ה-<strong>MTU</strong>) הוא 1500 בייט. מורידים 20 בייט ל-IP ועוד 20 ל-TCP, ונשארים 1460 בייט של מידע אמיתי בכל packet. למספר הזה קוראים <strong>MSS</strong>.</p>
<p>tunnels, כמו VPN, GRE או VXLAN ב-overlay של Kubernetes, עוטפים את הכול ב<em>עוד</em> מעטפה, שגם היא צריכה להיכנס בתוך ה-1500. כש-packet נעשה גדול מדי, router בדרך אמור לדווח על כך בהודעת ICMP. אם משהו זורק את ההודעה הזו, השולח לא יודע כלום, והתוצאה מוזרה: packets קטנים עוברים וגדולים נעלמים. SSH מתחבר ואז נתקע כשמריצים <code>ls</code> על תיקייה גדולה. HTTPS נתקע מיד אחרי ה-handshake.</p>
<blockquote>⚠️ "בקשות קטנות עובדות, תשובות גדולות נתקעות" דרך VPN או overlay זה כמעט תמיד בעיית MTU. בלינוקס בודקים עם <code>ping -M do -s 1472 host</code>. יחד עם ה-headers של ping ושל IP זה יוצא בדיוק 1500 בייט, ואסור לפצל אותם. הורד את הגודל עד שזה עובר, ומצאת את הגבול האמיתי.</blockquote>
<p>נחזור לשני ה-tickets. סירוב הוא תשובה משכבה 4 של מכונה חיה, ולכן בודקים אם התוכנה רצה ועל איזה port. שתיקה אומרת שה-packet נעלם בדרך, ולכן בודקים firewalls ו-routes. תקיעה אחרי התחלה טובה רומזת על גודל המעטפה. המפה עשתה את רוב העבודה עוד לפני שהרצת משהו.</p>
<p>מה לזכור: L2 זה MAC והתחנה הבאה, L3 זה IP והמכונה בקצה, L4 זה port והתוכנה, ו-L7 זה המשמעות. מכאן המשך אל <a href="#/lesson/net-ip-cidr">כתובות IP וחשבון CIDR</a> כדי להבין לעומק את שכבה 3, או אל <a href="#/lesson/net-troubleshooting">ארגז הכלים לדיבאג רשת</a> כדי להפוך את המפה לפקודות.</p>`
      }
    }
  ],
  diagram: `  Your app:  [ HTTP: GET /index.html ]                         L7
  TCP:       [ TCP hdr | src:51544 dst:443 | HTTP... ]          L4
  IP:        [ IP hdr | 10.0.1.5 -> 93.184.215.14 | TCP... ]   L3
  Ethernet:  [ MAC hdr | aa:.. -> router-mac | IP... | FCS ]   L2
  Wire:      0101100101010101...                               L1

  TCP handshake:
  client ---- SYN ---------> server
  client <--- SYN-ACK ------ server
  client ---- ACK ---------> server   (1 RTT gone, now send data)`,
  handsOn: [
    { cmd: "ss -tan | head -20", what: { en: "List TCP sockets with their state (LISTEN, ESTAB, TIME-WAIT) and the 5-tuple parts.", he: "רשימת sockets של TCP עם המצב שלהם (LISTEN, ESTAB, TIME-WAIT) וחלקי ה-5-tuple." } },
    { cmd: "sudo tcpdump -i any -nn 'tcp port 443 and tcp[tcpflags] & (tcp-syn|tcp-fin|tcp-rst) != 0'", what: { en: "Watch only SYN/FIN/RST packets for HTTPS - then run curl https://example.com in another terminal and see the handshake.", he: "לראות רק packets של SYN/FIN/RST ב-HTTPS - ואז להריץ curl https://example.com בטרמינל אחר ולראות את ה-handshake." } },
    { cmd: "ip neigh show", what: { en: "Show the ARP/neighbor table: which IPs on your LAN map to which MAC addresses.", he: "להציג את טבלת ה-ARP: אילו IPs ב-LAN ממופים לאילו כתובות MAC." } },
    { cmd: "ip link show | grep mtu", what: { en: "See the MTU of each interface (1500 normally, 9001 on many AWS instances, lower on tunnels).", he: "לראות את ה-MTU של כל interface (בדרך כלל 1500, 9001 בהרבה instances ב-AWS, פחות על tunnels)." } }
  ],
  mnemonic: {
    en: "Bottom-up: \"Please Do Not Throw Sausage Pizza Away\" (Physical, Data link, Network, Transport, Session, Presentation, Application). And the dev cheat: L2 = MAC, L3 = IP, L4 = port, L7 = URL.",
    he: "מלמטה למעלה: \"Please Do Not Throw Sausage Pizza Away\" (Physical, Data link, Network, Transport, Session, Presentation, Application). ובגרסת המפתחים: L2 = MAC, L3 = IP, L4 = port, L7 = URL."
  },
  pitfalls: [
    { en: "Assuming ping failing means the host is down. Many networks and cloud Security Groups block ICMP; test the real port with nc or curl instead.", he: "להניח ש-ping שנכשל אומר שהמכונה למטה. הרבה רשתות ו-Security Groups בענן חוסמים ICMP; תבדוק את ה-port האמיתי עם nc או curl." },
    { en: "Confusing 'connection refused' (RST: host reachable, no listener) with 'timeout' (packets dropped, usually a firewall or routing issue).", he: "לבלבל בין 'connection refused' (RST: המכונה זמינה, אין מאזין) לבין 'timeout' (packets נזרקים, בדרך כלל firewall או בעיית routing)." },
    { en: "Opening only UDP 53 for DNS. Large responses (DNSSEC, many records) fall back to TCP 53 and fail mysteriously.", he: "לפתוח רק UDP 53 בשביל DNS. תשובות גדולות (DNSSEC, הרבה רשומות) עוברות ל-TCP 53 ונכשלות בצורה מסתורית." },
    { en: "Ignoring MTU on VPNs/overlays: the handshake works but large payloads hang forever.", he: "להתעלם מ-MTU ב-VPN או overlay: ה-handshake עובד אבל payloads גדולים נתקעים לנצח." }
  ],
  interview: [
    {
      q: { en: "What happens at each layer when you type https://example.com and hit Enter?", he: "מה קורה בכל שכבה כשמקלידים https://example.com ולוחצים Enter?" },
      a: { en: "DNS resolves the name to an IP (L7 over UDP). The OS picks an ephemeral port and does the TCP handshake to port 443 (L4). IP routing sends packets via the default gateway (L3), and ARP finds the gateway's MAC for each frame (L2). Then TLS handshake, then the HTTP request and response, with each layer encapsulating on send and decapsulating on receive.", he: "DNS מתרגם את השם ל-IP (L7 מעל UDP). מערכת ההפעלה בוחרת ephemeral port ועושה TCP handshake ל-port 443 (L4). ניתוב IP שולח packets דרך ה-default gateway (L3), ו-ARP מוצא את ה-MAC של ה-gateway לכל frame (L2). אחרי זה TLS handshake, ואז בקשה ותשובת HTTP, כשכל שכבה עוטפת בשליחה ומקלפת בקבלה." }
    },
    {
      q: { en: "When would you choose UDP over TCP?", he: "מתי תבחר ב-UDP על פני TCP?" },
      a: { en: "When latency matters more than completeness (voice/video, games), for tiny request/response protocols where a handshake would double the cost (DNS), or when you build your own reliability layer (QUIC). If you need every byte in order and don't want to reinvent retransmission, use TCP.", he: "כשה-latency חשוב יותר משלמות (קול/וידאו, משחקים), בפרוטוקולים קטנים של בקשה-תשובה שבהם handshake יכפיל את העלות (DNS), או כשבונים שכבת אמינות משלך (QUIC). אם צריך כל בייט ובסדר ולא רוצים להמציא מחדש retransmission, הולכים על TCP." }
    }
  ],
  quiz: [
    {
      q: { en: "An L4 load balancer can make routing decisions based on...", he: "Load balancer ב-L4 יכול לקבל החלטות ניתוב לפי..." },
      options: [
        { en: "The URL path, like /api vs /static", he: "ה-URL path, למשל /api מול /static" },
        { en: "IP addresses and ports (the 5-tuple)", he: "כתובות IP ו-ports (ה-5-tuple)" },
        { en: "The HTTP Host header", he: "ה-Host header של HTTP" },
        { en: "Cookies set by the application", he: "Cookies שהאפליקציה שמה" }
      ],
      answer: 1,
      explain: { en: "L4 sees IPs, ports and protocol. Paths, Host headers and cookies are L7 data that an L4 device never parses.", he: "ב-L4 רואים IPs, ports ופרוטוקול. Path, Host header ו-cookies הם מידע של L7 שרכיב L4 אף פעם לא מפענח." }
    },
    {
      q: { en: "As a packet crosses three routers from source to destination, what normally stays the same?", he: "כש-packet עובר שלושה routers מהמקור ליעד, מה בדרך כלל נשאר קבוע?" },
      options: [
        { en: "The source and destination MAC addresses", he: "כתובות ה-MAC של המקור והיעד" },
        { en: "The TTL field", he: "שדה ה-TTL" },
        { en: "The source and destination IP addresses (absent NAT)", he: "כתובות ה-IP של המקור והיעד (כשאין NAT)" },
        { en: "Nothing, every header is rebuilt at every hop", he: "כלום, כל header נבנה מחדש בכל hop" }
      ],
      answer: 2,
      explain: { en: "IPs are end-to-end. MACs are rewritten every hop, and TTL decrements by one at each router (that's how traceroute works).", he: "IPs הם מקצה לקצה. ה-MAC משוכתב בכל hop, וה-TTL יורד באחד בכל router (ככה traceroute עובד)." }
    },
    {
      q: { en: "curl to a server prints 'Connection refused' instantly. Most likely cause?", he: "curl לשרת מחזיר מיד 'Connection refused'. מה הסיבה הסבירה?" },
      options: [
        { en: "A Security Group is silently dropping the traffic", he: "Security Group זורק את התעבורה בשקט" },
        { en: "DNS returned the wrong IP for a host that doesn't exist", he: "DNS החזיר IP שגוי של מכונה שלא קיימת" },
        { en: "The TLS certificate expired", he: "תעודת ה-TLS פגה" },
        { en: "The host is reachable but nothing is listening on that port", he: "המכונה זמינה אבל אף אחד לא מאזין על ה-port הזה" }
      ],
      answer: 3,
      explain: { en: "Refused = a RST came back, so the host's kernel answered. Silent drops cause timeouts, and TLS errors happen only after TCP connects.", he: "Refused = חזר RST, כלומר ה-kernel של המכונה ענה. זריקה שקטה גורמת ל-timeout, ושגיאות TLS קורות רק אחרי שה-TCP התחבר." }
    }
  ],
  related: ["net-ip-cidr", "net-http-tls", "net-troubleshooting"]
});

window.INFRA.lessons.push({
  id: "net-ip-cidr",
  track: "networking",
  order: 2,
  icon: "🔢",
  level: 1,
  minutes: 14,
  title: { en: "IP addresses & CIDR math", he: "כתובות IP וחשבון CIDR" },
  tldr: {
    en: "A CIDR like 10.0.1.0/24 means 'the first 24 bits are fixed, the rest are yours': 2^(32-24) = 256 addresses, minus 5 that AWS keeps for itself.",
    he: "CIDR כמו 10.0.1.0/24 אומר 'ה-24 ביטים הראשונים קבועים, השאר שלך': 2^(32-24) = 256 כתובות, פחות 5 ש-AWS שומר לעצמו."
  },
  intro: {
    en: `<p>You are creating your first real VPC. The form, or the Terraform module, asks for one small thing: <code>cidr_block</code>. The example in the documentation says <code>10.0.0.0/16</code>, so your hand is already on the paste shortcut.</p>
<p>Stop for a moment, because this is one of the few fields in the cloud that is very hard to change later. A year from now, it will decide whether two of your networks can be connected and whether your cluster has room to grow. After this lesson you'll be able to read any CIDR, calculate its size in your head, and fill in that field with a choice you won't regret.</p>`,
    he: `<p>אתה מקים את ה-VPC האמיתי הראשון שלך. הטופס, או ה-module של Terraform, מבקש דבר קטן אחד: <code>cidr_block</code>. בדוגמה בתיעוד כתוב <code>10.0.0.0/16</code>, והיד כבר על קיצור המקלדת של paste.</p>
<p>עצור רגע, כי זה אחד השדות הבודדים בענן שקשה מאוד לשנות אחר כך. בעוד שנה הוא יקבע אם אפשר לחבר שתי רשתות שלך, ואם ל-cluster יש לאן לגדול. אחרי השיעור הזה תדע לקרוא כל CIDR, לחשב את הגודל שלו בראש, ולמלא את השדה הזה בבחירה שלא תתחרט עליה.</p>`
  },
  analogy: {
    en: "An IP address is a phone number. The /prefix is how many leading digits are the area code: a /16 is a whole city, a /24 is a single street, a /32 is one house. Splitting a /16 into /24s is like zoning a city into streets - and once houses are built, re-zoning is painful.",
    he: "כתובת IP היא מספר טלפון. ה-/prefix זה כמה ספרות בהתחלה הן הקידומת: /16 זו עיר שלמה, /24 זה רחוב אחד, /32 זה בית אחד. לחלק /16 ל-/24 זה כמו לחלק עיר לרחובות - ואחרי שבנו בתים, שינוי תב\"ע זה כאב ראש."
  },
  sections: [
    {
      h: { en: "What's inside an IPv4 address?", he: "מה יש בתוך כתובת IPv4?" },
      body: {
        en: `<p>An IPv4 address looks like four numbers, but to a computer it is one row of 32 bits. We only split it into four groups of eight (octets) so that people can read it. <code>10.0.1.7</code> is really <code>00001010.00000000.00000001.00000111</code>. Keep this picture in mind, because all the CIDR math is about where we cut this row.</p>
<p>32 bits give about 4.3 billion addresses. That sounded like plenty once, but they ran out years ago. The world gets by thanks to a trick: <strong>private ranges plus NAT</strong>. Three ranges, defined in RFC 1918, are never routed on the public Internet. Because nobody outside can see them, everybody can use the same ones at the same time:</p>
<table>
<tr><th>Range</th><th>CIDR</th><th>Size</th><th>Typical use</th></tr>
<tr><td>10.0.0.0 - 10.255.255.255</td><td>10.0.0.0/8</td><td>16.7M</td><td>Cloud VPCs, big corp networks</td></tr>
<tr><td>172.16.0.0 - 172.31.255.255</td><td>172.16.0.0/12</td><td>1M</td><td>Docker default bridges (172.17.x)</td></tr>
<tr><td>192.168.0.0 - 192.168.255.255</td><td>192.168.0.0/16</td><td>65K</td><td>Home routers</td></tr>
</table>
<p>You have probably seen all three already: the last one at home, the middle one in Docker, and the first one at work.</p>
<p>A few more addresses are worth recognizing when they show up in a log. <code>127.0.0.0/8</code> is loopback, the machine talking to itself. <code>169.254.0.0/16</code> is link-local, and one address inside it, <code>169.254.169.254</code>, is the cloud metadata service that gives a machine information about itself. <code>100.64.0.0/10</code> belongs to carrier-grade NAT, where the Internet provider shares public addresses between customers.</p>
<p>All these ranges are written with a slash and a number. What does that number say?</p>`,
        he: `<p>כתובת IPv4 נראית כמו ארבעה מספרים, אבל בשביל המחשב היא שורה אחת של 32 ביט. מחלקים אותה לארבע קבוצות של שמונה (octets) רק כדי שבני אדם יוכלו לקרוא. הכתובת <code>10.0.1.7</code> היא בעצם <code>00001010.00000000.00000001.00000111</code>. שמור את התמונה הזו בראש, כי כל החשבון של CIDR הוא השאלה איפה חותכים את השורה.</p>
<p>32 ביט נותנים בערך 4.3 מיליארד כתובות. פעם זה נשמע המון, אבל הן נגמרו כבר לפני שנים. העולם מסתדר בזכות טריק: <strong>טווחים פרטיים ועוד NAT</strong>. שלושה טווחים, שמוגדרים ב-RFC 1918, לא מנותבים אף פעם באינטרנט הציבורי. אף אחד בחוץ לא רואה אותם, ולכן כולם יכולים להשתמש באותם טווחים בו זמנית:</p>
<table>
<tr><th>טווח</th><th>CIDR</th><th>גודל</th><th>שימוש נפוץ</th></tr>
<tr><td>10.0.0.0 - 10.255.255.255</td><td>10.0.0.0/8</td><td>16.7M</td><td>VPCs בענן, רשתות ארגוניות גדולות</td></tr>
<tr><td>172.16.0.0 - 172.31.255.255</td><td>172.16.0.0/12</td><td>1M</td><td>ה-bridge הדיפולטי של Docker (172.17.x)</td></tr>
<tr><td>192.168.0.0 - 192.168.255.255</td><td>192.168.0.0/16</td><td>65K</td><td>ראוטרים ביתיים</td></tr>
</table>
<p>כנראה כבר ראית את שלושתם: את האחרון בבית, את האמצעי ב-Docker, ואת הראשון בעבודה.</p>
<p>יש עוד כמה כתובות שכדאי לזהות כשהן מופיעות בלוג. <code>127.0.0.0/8</code> הוא loopback, המכונה שמדברת עם עצמה. <code>169.254.0.0/16</code> הוא link-local, וכתובת אחת בתוכו, <code>169.254.169.254</code>, היא שירות ה-metadata של הענן, שמספר למכונה פרטים על עצמה. <code>100.64.0.0/10</code> שייך ל-carrier-grade NAT, שבו ספק האינטרנט מחלק כתובות ציבוריות בין כמה לקוחות.</p>
<p>כל הטווחים האלה כתובים עם לוכסן ומספר. מה המספר הזה אומר?</p>`
      }
    },
    {
      h: { en: "The number after the slash", he: "המספר שאחרי הלוכסן" },
      body: {
        en: `<p>Go back to the row of 32 bits. The number after the slash says how many bits, from the left, are fixed. They are the <em>network</em> part, the same for everybody in the block. The bits that remain are yours to hand out to hosts. This gives us the only formula in this lesson: <strong>addresses = 2^(32 - prefix)</strong>.</p>
<p>Try it on <code>10.0.1.0/24</code> before you read on. 32 minus 24 leaves 8 bits, and 2^8 is 256 addresses. From here you can move in steps: every +1 on the prefix halves the size, every -1 doubles it. So a bigger number after the slash means a <em>smaller</em> network, which confuses everyone at first.</p>
<p>In daily work you'll meet the same few sizes again and again:</p>
<table>
<tr><th>Prefix</th><th>Addresses</th><th>AWS usable</th><th>Mental picture</th></tr>
<tr><td>/16</td><td>65,536</td><td>65,531</td><td>A whole VPC (10.0.x.x)</td></tr>
<tr><td>/20</td><td>4,096</td><td>4,091</td><td>A roomy EKS subnet</td></tr>
<tr><td>/24</td><td>256</td><td>251</td><td>Classic subnet (10.0.1.x)</td></tr>
<tr><td>/28</td><td>16</td><td>11</td><td>Smallest AWS subnet</td></tr>
<tr><td>/32</td><td>1</td><td>-</td><td>Exactly one host (great in firewall rules)</td></tr>
</table>
<p>Why is the "AWS usable" column always smaller by five? Because AWS keeps five addresses in every subnet. In <code>10.0.1.0/24</code> they are <code>.0</code> (the network address), <code>.1</code> (the VPC router), <code>.2</code> (the DNS resolver), <code>.3</code> (reserved for the future) and <code>.255</code> (broadcast). Azure also reserves 5, and GCP reserves 4. In a big subnet you won't notice. In a /28 it's almost a third.</p>
<p>One more rule saves a lot of confusing errors: a block must start at a multiple of its own size. A /24 therefore ends in <code>.0</code>, and a /26, which holds 64 addresses, can start only at <code>.0, .64, .128, .192</code>. If you write <code>10.0.1.10/26</code>, you have named an address in the middle of a block. The network itself is <code>10.0.1.0/26</code>.</p>
<p>Now that a CIDR is just a size and a starting point, we can plan a whole network.</p>`,
        he: `<p>נחזור לשורה של 32 הביטים. המספר שאחרי הלוכסן אומר כמה ביטים משמאל הם קבועים. זה החלק של ה-<em>network</em>, והוא זהה לכל מי שנמצא בבלוק. הביטים שנשארים הם שלך, לחלק ל-hosts. מכאן מגיעה הנוסחה היחידה בשיעור: מספר הכתובות הוא <code>2^(32 - prefix)</code>.</p>
<p>נסה על <code>10.0.1.0/24</code> לפני שאתה ממשיך לקרוא. 32 פחות 24 משאיר 8 ביטים, ו-<code>2^8</code> הם 256 כתובות. מכאן אפשר להתקדם בצעדים: כל <code>+1</code> ב-prefix חוצה את הגודל, וכל <code>-1</code> מכפיל אותו. כלומר מספר גדול יותר אחרי הלוכסן הוא רשת <em>קטנה</em> יותר, וזה מבלבל את כולם בהתחלה.</p>
<p>בעבודה היומיומית תפגוש שוב ושוב את אותם גדלים:</p>
<table>
<tr><th>Prefix</th><th>כתובות</th><th>שמישות ב-AWS</th><th>תמונה בראש</th></tr>
<tr><td>/16</td><td>65,536</td><td>65,531</td><td>VPC שלם (10.0.x.x)</td></tr>
<tr><td>/20</td><td>4,096</td><td>4,091</td><td>subnet מרווח ל-EKS</td></tr>
<tr><td>/24</td><td>256</td><td>251</td><td>subnet קלאסי (10.0.1.x)</td></tr>
<tr><td>/28</td><td>16</td><td>11</td><td>ה-subnet הכי קטן ב-AWS</td></tr>
<tr><td>/32</td><td>1</td><td>-</td><td>בדיוק מכונה אחת (מעולה בחוקי firewall)</td></tr>
</table>
<p>למה העמודה של AWS תמיד קטנה בחמש? כי AWS שומר לעצמו חמש כתובות בכל subnet. ב-<code>10.0.1.0/24</code> אלה <code>.0</code> (כתובת הרשת), <code>.1</code> (ה-router של ה-VPC), <code>.2</code> (ה-DNS resolver), <code>.3</code> (שמורה לעתיד) ו-<code>.255</code> (broadcast). גם Azure שומר 5, ו-GCP שומר 4. ב-subnet גדול לא תרגיש את זה. ב-<code>/28</code> זה כמעט שליש.</p>
<p>עוד כלל אחד חוסך הרבה שגיאות מבלבלות: בלוק חייב להתחיל בכפולה של הגודל שלו. לכן <code>/24</code> נגמר ב-<code>.0</code>, ו-<code>/26</code>, שיש בו 64 כתובות, יכול להתחיל רק ב-<code>.0, .64, .128, .192</code>. אם כתבת <code>10.0.1.10/26</code>, נתת כתובת באמצע הבלוק. הרשת עצמה היא <code>10.0.1.0/26</code>.</p>
<p>עכשיו, כש-CIDR הוא רק גודל ונקודת התחלה, אפשר לתכנן רשת שלמה.</p>`
      }
    },
    {
      h: { en: "Dividing a VPC without regret", he: "לחלק VPC בלי להתחרט" },
      body: {
        en: `<p>Let's fill in the field from the opening. We'll take <code>10.20.0.0/16</code> and divide it between 3 Availability Zones, with one public and one private subnet in each. Notice how different the sizes are:</p>
<pre>10.20.0.0/16   VPC (65,536)
  10.20.0.0/24     public-a    (LBs, NAT GW)
  10.20.1.0/24     public-b
  10.20.2.0/24     public-c
  10.20.32.0/19    private-a   (8,192 - k8s pods eat IPs!)
  10.20.64.0/19    private-b
  10.20.96.0/19    private-c
  10.20.128.0/17   spare - future you says thanks</pre>
<p>The public subnets are small, because only load balancers and NAT Gateways live there. The private ones are 32 times bigger. That isn't a luxury: on EKS, by default, every Pod takes a real IP from the VPC, so the subnet has to hold all the Pods and not only the machines. And half of the network is left empty on purpose. You can always add a subnet in free space, but you can't stretch a subnet that is already surrounded.</p>
<p>The most important rule isn't visible in the drawing: <strong>never overlap</strong> with another network that you may want to reach one day, such as other VPCs, the office or a partner. When both sides own <code>10.0.1.7</code>, a router has no way to know which one you meant, so overlapping networks can't be peered or routed to each other. The way out is renumbering, and in a live VPC that is a project of several quarters.</p>
<blockquote>💡 This is why pasting the default is a trap. Teams choose 10.0.0.0/16 for every VPC "because it's the default", and a year later they need peering between them. Keep a simple IPAM spreadsheet, or use AWS VPC IPAM, from day one.</blockquote>`,
        he: `<p>בוא נמלא את השדה מהפתיחה. ניקח את <code>10.20.0.0/16</code> ונחלק אותו בין 3 Availability Zones, עם subnet ציבורי אחד ופרטי אחד בכל אחד. שים לב כמה הגדלים שונים:</p>
<pre>10.20.0.0/16   VPC (65,536)
  10.20.0.0/24     public-a    (LBs, NAT GW)
  10.20.1.0/24     public-b
  10.20.2.0/24     public-c
  10.20.32.0/19    private-a   (8,192 - Pods ב-k8s אוכלים IPs!)
  10.20.64.0/19    private-b
  10.20.96.0/19    private-c
  10.20.128.0/17   רזרבה - אתה של העתיד יגיד תודה</pre>
<p>ה-subnets הציבוריים קטנים, כי גרים שם רק load balancers ו-NAT Gateways. הפרטיים גדולים פי 32. זה לא מותרות: ב-EKS, כברירת מחדל, כל Pod לוקח IP אמיתי מה-VPC, ולכן ה-subnet צריך להכיל את כל ה-Pods ולא רק את המכונות. וחצי מהרשת נשאר ריק בכוונה. תמיד אפשר להוסיף subnet בשטח פנוי, אבל אי אפשר למתוח subnet שכבר מוקף בשכנים.</p>
<p>הכלל החשוב ביותר לא נראה בציור: <strong>אף פעם לא לחפוף</strong> לרשת אחרת שאולי תרצה להגיע אליה יום אחד, כמו VPCs אחרים, המשרד או שותף. כששני הצדדים מחזיקים את <code>10.0.1.7</code>, ל-router אין דרך לדעת לאיזה מהם התכוונת, ולכן אי אפשר לחבר ב-peering או לנתב בין רשתות חופפות. הדרך החוצה היא renumbering, וב-VPC חי זה פרויקט של כמה רבעונים.</p>
<blockquote>💡 בגלל זה ה-paste של ברירת המחדל הוא מלכודת. צוותים בוחרים 10.0.0.0/16 לכל VPC "כי זה הדיפולט", ושנה אחרי הם צריכים peering ביניהם. החזק טבלת IPAM פשוטה, או השתמש ב-AWS VPC IPAM, מהיום הראשון.</blockquote>`
      }
    },
    {
      h: { en: "IPv6, and what to write in that field", he: "IPv6, ומה לכתוב בשדה הזה" },
      body: {
        en: `<p>All this careful counting exists because IPv4 is scarce. IPv6 removes the scarcity. Its addresses have 128 bits and are written in hex, for example <code>2001:db8:abcd:12::1</code>, where <code>::</code> stands for a run of zeros. The standard subnet is a <strong>/64</strong>, which holds 18 quintillion addresses, and AWS gives a VPC a whole /56. Every device can have its own global address, so NAT is no longer needed.</p>
<p>This changes two things for developers. First, "it's private because it's behind NAT" stops being true. Protection has to come from firewalls and routing, and AWS offers an <em>egress-only Internet Gateway</em> for machines that should only go out over IPv6. Second, an address now contains colons. A URL needs brackets, as in <code>http://[2001:db8::1]:8080/</code>, and innocent code such as <code>host.split(":")</code> breaks.</p>
<p>There is also a reason to care now. Many clouds charge for public IPv4 addresses. On AWS it's about $0.005 per hour each, around $3.6 a month, and that is finally pushing IPv6 into real infrastructure.</p>
<p>So what do we write in <code>cidr_block</code>? Choose a private range that nobody around you uses, make it large enough to leave half of it empty, write it down where everyone can see, and only then press Enter. If you remember one calculation, let it be 2 to the power of (32 minus the prefix), minus 5 on AWS.</p>
<p>You now have a block of addresses, but nothing in it can reach the Internet yet. That's the subject of <a href="#/lesson/net-vpc">the VPC lesson</a>. If you wonder how so many private machines share one public address, continue to <a href="#/lesson/net-nat-conntrack">NAT and conntrack</a>.</p>`,
        he: `<p>כל הספירה הזהירה הזו קיימת כי כתובות IPv4 הן משאב נדיר. IPv6 מבטל את המחסור. הכתובות שלו הן 128 ביט ונכתבות בהקסדצימלי, למשל <code>2001:db8:abcd:12::1</code>, כאשר <code>::</code> מחליף רצף של אפסים. ה-subnet הסטנדרטי הוא <code>/64</code>, עם 18 קווינטיליון כתובות, ו-AWS נותן ל-VPC טווח שלם של <code>/56</code>. כל מכשיר יכול לקבל כתובת גלובלית משלו, ולכן כבר לא צריך NAT.</p>
<p>למפתחים זה משנה שני דברים. הראשון: "זה פרטי כי זה מאחורי NAT" כבר לא נכון. ההגנה צריכה לבוא מ-firewalls ומ-routing, וב-AWS יש <em>egress-only Internet Gateway</em> למכונות שרק צריכות לצאת החוצה ב-IPv6. השני: עכשיו יש נקודתיים בתוך הכתובת. ב-URL צריך סוגריים מרובעים, כמו <code>http://[2001:db8::1]:8080/</code>, וקוד תמים כמו <code>host.split(":")</code> נשבר.</p>
<p>יש גם סיבה להתעניין בזה כבר עכשיו. הרבה עננים גובים כסף על כתובות IPv4 ציבוריות. ב-AWS זה בערך $0.005 לשעה לכל כתובת, כ-$3.6 לחודש, וזה סוף סוף דוחף את IPv6 לתוך תשתיות אמיתיות.</p>
<p>אז מה כותבים ב-<code>cidr_block</code>? בחר טווח פרטי שאף אחד סביבך לא משתמש בו, קח אותו גדול מספיק כדי להשאיר חצי ריק, רשום אותו במקום שכולם רואים, ורק אז לחץ Enter. אם תזכור חישוב אחד, שיהיה זה: 2 בחזקת (32 פחות ה-prefix), ופחות 5 ב-AWS.</p>
<p>עכשיו יש לך בלוק של כתובות, אבל שום דבר בתוכו עוד לא מגיע לאינטרנט. זה הנושא של <a href="#/lesson/net-vpc">השיעור על VPC</a>. ואם מעניין אותך איך כל כך הרבה מכונות פרטיות חולקות כתובת ציבורית אחת, המשך אל <a href="#/lesson/net-nat-conntrack">NAT ו-conntrack</a>.</p>`
      }
    }
  ],
  diagram: `  10.0.1.0/24  ->  first 24 bits fixed, last 8 bits free
  00001010.00000000.00000001.|xxxxxxxx
  |<------- network -------->| host |

  /24 = 256   /25 = 128   /26 = 64   /27 = 32   /28 = 16
  /26 blocks in 10.0.1.0/24:  .0-.63 | .64-.127 | .128-.191 | .192-.255

  AWS reserved in 10.0.1.0/24:
  .0 network | .1 router | .2 DNS | .3 future | .255 broadcast`,
  handsOn: [
    { cmd: "ip -4 addr show", what: { en: "See your IPv4 addresses with their prefix length (e.g. inet 192.168.1.23/24).", he: "לראות את כתובות ה-IPv4 שלך עם אורך ה-prefix (למשל inet 192.168.1.23/24)." } },
    { cmd: "ipcalc 10.20.32.0/19", what: { en: "Compute network, broadcast, host range and count for any CIDR (apt install ipcalc).", he: "לחשב network, broadcast, טווח hosts וכמות לכל CIDR (apt install ipcalc)." } },
    { cmd: "python3 -c \"import ipaddress as i; print(list(i.ip_network('10.0.0.0/24').subnets(new_prefix=26)))\"", what: { en: "Split a /24 into four /26 subnets using Python's standard library.", he: "לפצל /24 לארבעה subnets של /26 עם הספרייה הסטנדרטית של Python." } },
    { cmd: "aws ec2 describe-subnets --query 'Subnets[].[SubnetId,CidrBlock,AvailableIpAddressCount]' --output table", what: { en: "Check how many free IPs each AWS subnet has left - the first thing to check when EKS Pods are stuck Pending.", he: "לבדוק כמה IPs פנויים נשארו בכל subnet ב-AWS - הדבר הראשון לבדוק כש-Pods ב-EKS תקועים ב-Pending." } }
  ],
  mnemonic: {
    en: "\"32 minus slash, two to the that\": addresses = 2^(32 - prefix). And the AWS tax: \"Net, Router, DNS, Future, Broadcast\" - 5 IPs gone from every subnet.",
    he: "\"32 פחות הסלאש, שתיים בחזקת זה\": כתובות = 2^(32 - prefix). והמס של AWS: \"Net, Router, DNS, Future, Broadcast\" - 5 כתובות הולכות מכל subnet."
  },
  pitfalls: [
    { en: "Overlapping CIDRs between VPCs/on-prem: you can't peer or route them later without painful renumbering.", he: "CIDRs חופפים בין VPCs או מול on-prem: אי אפשר לעשות ביניהם peering או routing בלי renumbering כואב." },
    { en: "Sizing EKS subnets as /24: with the VPC CNI each Pod takes a VPC IP, so you run out at ~250 Pods per AZ.", he: "להגדיר subnets ל-EKS בגודל /24: עם ה-VPC CNI כל Pod לוקח IP מה-VPC, אז נגמר המקום בסביבות 250 Pods ל-AZ." },
    { en: "Forgetting reserved addresses when sizing: a /28 in AWS gives 11 usable IPs, not 16.", he: "לשכוח את הכתובות השמורות בתכנון: /28 ב-AWS נותן 11 כתובות שמישות, לא 16." },
    { en: "Using 0.0.0.0/0 when you meant a single IP - in a firewall rule /0 means 'the entire Internet', /32 means 'this one host'.", he: "לכתוב 0.0.0.0/0 כשהתכוונת ל-IP אחד - בחוק firewall, /0 זה 'כל האינטרנט' ו-/32 זה 'המכונה הזו בלבד'." }
  ],
  interview: [
    {
      q: { en: "You need 6 subnets of at least 500 hosts each inside 10.1.0.0/16. What prefix do you use?", he: "צריך 6 subnets של לפחות 500 hosts כל אחד בתוך 10.1.0.0/16. איזה prefix תבחר?" },
      a: { en: "500 hosts needs 9 host bits (512), so /23 gives 512 addresses (507 usable in AWS). Six /23s use 3,072 addresses of 65,536. In practice I'd go /22 for headroom - growing a subnet later is impossible, you can only add new ones.", he: "500 hosts דורש 9 ביטים של hosts (512), אז /23 נותן 512 כתובות (507 שמישות ב-AWS). שישה /23 תופסים 3,072 כתובות מתוך 65,536. בפועל הייתי הולך על /22 בשביל מרווח - אי אפשר להגדיל subnet אחר כך, רק להוסיף חדשים." }
    },
    {
      q: { en: "Why can't two VPCs with 10.0.0.0/16 be peered?", he: "למה אי אפשר לעשות peering בין שני VPCs עם 10.0.0.0/16?" },
      a: { en: "Routing is by destination IP. If 10.0.1.5 exists in both VPCs, a route table can't know which side a packet belongs to, so the cloud refuses the peering. Fixes are renumbering, NAT between them (ugly), or PrivateLink for specific services.", he: "ניתוב נעשה לפי IP היעד. אם 10.0.1.5 קיים בשני ה-VPCs, ה-route table לא יכול לדעת לאיזה צד ה-packet שייך, אז הענן מסרב ל-peering. הפתרונות: renumbering, NAT ביניהם (מכוער), או PrivateLink לשירותים ספציפיים." }
    }
  ],
  quiz: [
    {
      q: { en: "How many usable IPs does an AWS subnet 10.0.4.0/26 give you?", he: "כמה IPs שמישים נותן subnet ב-AWS בגודל 10.0.4.0/26?" },
      options: [
        { en: "64", he: "64" },
        { en: "62", he: "62" },
        { en: "59", he: "59" },
        { en: "251", he: "251" }
      ],
      answer: 2,
      explain: { en: "/26 = 2^6 = 64 addresses. Classic networking says 62 (minus network and broadcast), but AWS reserves 5, leaving 59.", he: "/26 = 2^6 = 64 כתובות. ברשתות קלאסיות זה 62 (פחות network ו-broadcast), אבל AWS שומר 5, אז נשארות 59." }
    },
    {
      q: { en: "Which address is NOT in a private RFC 1918 range?", he: "איזו כתובת לא נמצאת בטווח פרטי של RFC 1918?" },
      options: [
        { en: "172.20.5.9", he: "172.20.5.9" },
        { en: "10.255.0.1", he: "10.255.0.1" },
        { en: "192.168.100.100", he: "192.168.100.100" },
        { en: "172.32.0.10", he: "172.32.0.10" }
      ],
      answer: 3,
      explain: { en: "172.16.0.0/12 covers 172.16.x.x through 172.31.x.x. 172.32.0.10 is just outside it - a public address.", he: "172.16.0.0/12 מכסה את 172.16.x.x עד 172.31.x.x. הכתובת 172.32.0.10 בדיוק בחוץ - כתובת ציבורית." }
    },
    {
      q: { en: "Going from /24 to /22 does what to the subnet size?", he: "מעבר מ-/24 ל-/22 עושה מה לגודל ה-subnet?" },
      options: [
        { en: "Multiplies it by 4 (256 to 1,024)", he: "מכפיל פי 4 (מ-256 ל-1,024)" },
        { en: "Halves it", he: "חוצה אותו" },
        { en: "Multiplies it by 2", he: "מכפיל פי 2" },
        { en: "Divides it by 4", he: "מחלק ב-4" }
      ],
      answer: 0,
      explain: { en: "A smaller prefix means more host bits. Two fewer network bits = 2^2 = 4 times bigger.", he: "Prefix קטן יותר אומר יותר ביטים ל-hosts. שני ביטים פחות ברשת = 2^2 = פי 4 יותר גדול." }
    },
    {
      q: { en: "Which special address do cloud VMs call to get their instance metadata and temporary credentials?", he: "לאיזו כתובת מיוחדת מכונות בענן פונות כדי לקבל instance metadata ו-credentials זמניים?" },
      options: [
        { en: "127.0.0.1", he: "127.0.0.1" },
        { en: "169.254.169.254", he: "169.254.169.254" },
        { en: "10.0.0.2", he: "10.0.0.2" },
        { en: "100.64.0.1", he: "100.64.0.1" }
      ],
      answer: 1,
      explain: { en: "169.254.169.254 is the link-local metadata endpoint on AWS, GCP and Azure - and a favorite SSRF target, which is why AWS introduced IMDSv2 tokens.", he: "169.254.169.254 הוא ה-endpoint של ה-metadata ב-AWS, GCP ו-Azure - ומטרה אהובה ל-SSRF, ובגלל זה AWS הוסיפו טוקנים ב-IMDSv2." }
    }
  ],
  playground: "cidr",
  related: ["net-vpc", "net-osi-tcpip", "net-firewalls"]
});


window.INFRA.lessons.push({
  id: "net-dns",
  track: "networking",
  order: 3,
  icon: "📖",
  level: 1,
  minutes: 14,
  title: { en: "DNS: the Internet's phone book", he: "DNS: ספר הטלפונים של האינטרנט" },
  tldr: {
    en: "DNS turns names into IPs through a chain of servers (stub, recursive, root, TLD, authoritative), and every answer is cached for TTL seconds - which is why DNS changes are slow and why 'it's always DNS'.",
    he: "DNS מתרגם שמות ל-IPs דרך שרשרת שרתים (stub, recursive, root, TLD, authoritative), וכל תשובה נשמרת ב-cache ל-TTL שניות - ולכן שינויי DNS איטיים ולכן 'זה תמיד DNS'."
  },
  intro: {
    en: `<p>Yesterday you moved the company site to a new server and updated the DNS record. On your laptop the new site appears. A colleague at the next desk still sees the old one. A customer writes that the site doesn't open at all. You all typed exactly the same address.</p>
<p>None of you is imagining it. DNS doesn't keep one answer in one place. It's a chain of servers in which almost everyone remembers what they heard and repeats it for a while. When you know who is in the chain and how long each one remembers, this situation stops being mysterious. By the end of this lesson you'll be able to find where the wrong answer comes from, and to plan the next move so that it doesn't happen.</p>`,
    he: `<p>אתמול העברת את האתר של החברה לשרת חדש ועדכנת את רשומת ה-DNS. בלפטופ שלך מופיע האתר החדש. בשולחן ליד עדיין רואים את הישן. לקוח כותב שהאתר לא נפתח בכלל. כולכם הקלדתם בדיוק אותה כתובת.</p>
<p>אף אחד מכם לא מדמיין. DNS לא מחזיק תשובה אחת במקום אחד. זו שרשרת של שרתים, שבה כמעט כל אחד זוכר את מה ששמע וחוזר על זה במשך זמן מה. כשיודעים מי נמצא בשרשרת וכמה זמן כל אחד זוכר, המצב הזה מפסיק להיות מסתורי. בסוף השיעור תדע למצוא מאיפה מגיעה התשובה הלא נכונה, ולתכנן את המעבר הבא כך שזה לא יקרה.</p>`
  },
  analogy: {
    en: "You ask your office receptionist (recursive resolver) for Dana's number. She doesn't know, so she calls the national directory (root), which says 'ask the .com desk' (TLD), which says 'ask example.com's own switchboard' (authoritative), which finally gives the number. The receptionist writes it on a sticky note for the next hour (TTL) - and if Dana changes her number, people keep calling the old one until the sticky note expires.",
    he: "אתה שואל את פקידת הקבלה (recursive resolver) מה המספר של דנה. היא לא יודעת, אז היא מתקשרת למודיעין הארצי (root), שאומר 'תשאלי את דלפק ה-.com' (TLD), שאומר 'תשאלי את המרכזייה של example.com' (authoritative), שסוף סוף נותנת את המספר. הפקידה רושמת אותו על פתק צהוב לשעה הקרובה (TTL) - ואם דנה מחליפה מספר, אנשים ימשיכו להתקשר לישן עד שהפתק יפוג."
  },
  sections: [
    {
      h: { en: "Who answers when you ask for a name?", he: "מי עונה כשמבקשים שם?" },
      body: {
        en: `<p>A program that wants to connect to a server needs an IP, and all it has is a name. So it calls a function such as <code>getaddrinfo("api.example.com")</code>, and a small journey begins:</p>
<ol>
<li>The <strong>stub resolver</strong>, a small piece of code in your OS or libc, checks <code>/etc/hosts</code> and the local cache. If the answer isn't there, it asks the server that is written in <code>/etc/resolv.conf</code>.</li>
<li>That server is a <strong>recursive resolver</strong>: the one of your ISP, 8.8.8.8, 1.1.1.1, or the VPC resolver at the .2 address. It does the legwork. If the answer is in its cache, we're done.</li>
<li>If not, it asks a <strong>root server</strong>: "who handles .com?" The root has 13 named identities, a to m, served by about 2,000 anycast instances.</li>
<li>The root points to the <strong>TLD server</strong> of .com, which answers: "example.com is served by ns1.dnsprovider.net".</li>
<li>That one is the <strong>authoritative server</strong>, the only one that holds the real record. It returns <code>api.example.com A 203.0.113.10</code>.</li>
</ol>
<p>Notice that only the last server actually knows the answer. The others know who to ask next. Notice also that your program asked one question and got one answer, while the resolver did all the running around.</p>
<p>The resolver remembers every step, so it rarely needs the root again. A cold lookup may take 50-200 ms, and a cached one takes less than 1 ms. That's why the first request to a new domain feels slower. It's also why your colleague sees the old site, but before we get to memory, let's see what exactly is being remembered.</p>`,
        he: `<p>תוכנה שרוצה להתחבר לשרת צריכה IP, וכל מה שיש לה הוא שם. לכן היא קוראת לפונקציה כמו <code>getaddrinfo("api.example.com")</code>, ומתחיל מסע קטן:</p>
<ol>
<li>ה-<strong>stub resolver</strong>, קטע קוד קטן במערכת ההפעלה או ב-libc, בודק ב-<code>/etc/hosts</code> וב-cache המקומי. אם התשובה לא שם, הוא שואל את השרת שרשום ב-<code>/etc/resolv.conf</code>.</li>
<li>השרת הזה הוא <strong>recursive resolver</strong>: של ספק האינטרנט שלך, 8.8.8.8, 1.1.1.1, או ה-resolver של ה-VPC, בכתובת <code>.2</code> של הרשת. הוא עושה את כל ההתרוצצות. אם התשובה ב-cache שלו, סיימנו.</li>
<li>אם לא, הוא שואל <strong>root server</strong>: "מי אחראי על <code>.com</code>?" ל-root יש 13 זהויות, מ-a עד m, ומאחוריהן כ-2,000 מופעים ב-anycast.</li>
<li>ה-root מפנה לשרת ה-<strong>TLD</strong> של <code>.com</code>, והוא עונה: "example.com מוגש על ידי ns1.dnsprovider.net".</li>
<li>זה כבר השרת ה-<strong>authoritative</strong>, היחיד שמחזיק את הרשומה האמיתית. הוא מחזיר <code>api.example.com A 203.0.113.10</code>.</li>
</ol>
<p>שים לב שרק השרת האחרון באמת יודע את התשובה. האחרים יודעים את מי לשאול הלאה. שים לב גם שהתוכנה שלך שאלה שאלה אחת וקיבלה תשובה אחת, וכל ההתרוצצות נפלה על ה-resolver.</p>
<p>ה-resolver זוכר כל שלב, ולכן כמעט אף פעם לא צריך את ה-root שוב. lookup קר יכול לקחת 50-200 ms, ו-lookup מה-cache לוקח פחות מ-1 ms. בגלל זה הבקשה הראשונה לדומיין חדש מרגישה איטית יותר. ובגלל זה גם רואים בשולחן ליד את האתר הישן, אבל לפני שנגיע לזיכרון, בוא נראה מה בדיוק זוכרים.</p>`
      }
    },
    {
      h: { en: "The records you'll actually edit", he: "הרשומות שבאמת תערוך" },
      body: {
        en: `<p>What the authoritative server holds is a table of records. Each record has a type, and the type says what kind of answer it is. When you open the DNS screen of any provider, these are the ones you'll meet:</p>
<table>
<tr><th>Type</th><th>Maps</th><th>Example</th></tr>
<tr><td>A</td><td>name to IPv4</td><td><code>api.example.com A 203.0.113.10</code></td></tr>
<tr><td>AAAA</td><td>name to IPv6</td><td><code>api.example.com AAAA 2001:db8::10</code></td></tr>
<tr><td>CNAME</td><td>name to another name (alias)</td><td><code>www CNAME my-lb-123.elb.amazonaws.com.</code></td></tr>
<tr><td>MX</td><td>mail servers, with priority</td><td><code>example.com MX 10 mx1.mail.com.</code></td></tr>
<tr><td>TXT</td><td>arbitrary text</td><td>SPF, DKIM, domain verification tokens</td></tr>
<tr><td>NS</td><td>who is authoritative for a zone</td><td><code>example.com NS ns-123.awsdns-15.com.</code></td></tr>
</table>
<p>A and AAAA are the end of the road: they give an IP. A CNAME says "it's called something else, go and ask about that name". That's convenient when the target isn't yours, for example a cloud load balancer whose IPs change without telling you.</p>
<p>But a CNAME has a limit that everyone hits once: it <strong>can't live at the zone apex</strong>, that is, on <code>example.com</code> itself. The apex must hold NS and SOA records, and a CNAME isn't allowed to coexist with other records. Providers solved this with their own invention, called <strong>ALIAS</strong> or <strong>ANAME</strong> ("Alias" in Route 53). You configure it like a CNAME, and the outside world receives ordinary A records.</p>
<p>Three more types will show up sooner or later. <strong>SRV</strong> gives a service together with its port, and is used by Kubernetes and SIP. <strong>PTR</strong> goes backwards, from an IP to a name. <strong>CAA</strong> lists which certificate authorities may issue certificates for your domain, so if a certificate request is refused for no clear reason, look there.</p>`,
        he: `<p>השרת ה-authoritative מחזיק טבלה של רשומות. לכל רשומה יש סוג, והסוג אומר איזה מין תשובה זו. כשתפתח את מסך ה-DNS של כל ספק, אלה הרשומות שתפגוש:</p>
<table>
<tr><th>סוג</th><th>ממפה</th><th>דוגמה</th></tr>
<tr><td>A</td><td>שם ל-IPv4</td><td><code>api.example.com A 203.0.113.10</code></td></tr>
<tr><td>AAAA</td><td>שם ל-IPv6</td><td><code>api.example.com AAAA 2001:db8::10</code></td></tr>
<tr><td>CNAME</td><td>שם לשם אחר (alias)</td><td><code>www CNAME my-lb-123.elb.amazonaws.com.</code></td></tr>
<tr><td>MX</td><td>שרתי מייל, עם עדיפות</td><td><code>example.com MX 10 mx1.mail.com.</code></td></tr>
<tr><td>TXT</td><td>טקסט חופשי</td><td>SPF, DKIM, טוקנים לאימות דומיין</td></tr>
<tr><td>NS</td><td>מי ה-authoritative של ה-zone</td><td><code>example.com NS ns-123.awsdns-15.com.</code></td></tr>
</table>
<p>רשומות A ו-AAAA הן סוף הדרך: הן נותנות IP. רשומת CNAME אומרת "קוראים לזה בשם אחר, לך תשאל עליו". זה נוח כשהיעד לא שלך, למשל load balancer בענן שה-IPs שלו משתנים בלי להודיע לך.</p>
<p>אבל ל-CNAME יש מגבלה שכולם נתקעים בה פעם אחת: <strong>אי אפשר לשים אותו ב-apex של ה-zone</strong>, כלומר על <code>example.com</code> עצמו. ב-apex חייבות להיות רשומות NS ו-SOA, ול-CNAME אסור לחיות לצד רשומות אחרות. הספקים פתרו את זה בהמצאה משלהם, בשם <strong>ALIAS</strong> או <strong>ANAME</strong> (ב-Route 53 זה "Alias"). אתה מגדיר אותה כמו CNAME, והעולם בחוץ מקבל רשומות A רגילות.</p>
<p>עוד שלושה סוגים יופיעו במוקדם או במאוחר. <strong>SRV</strong> נותן שירות יחד עם ה-port שלו, ומשמש ב-Kubernetes וב-SIP. הסוג <strong>PTR</strong> הולך בכיוון ההפוך, מ-IP לשם. <strong>CAA</strong> מפרט אילו CAs רשאים להנפיק תעודות לדומיין שלך, אז אם בקשה לתעודה נדחית בלי סיבה ברורה, בדוק שם.</p>`
      }
    },
    {
      h: { en: "Why some people still see the old site", he: "למה חלק מהאנשים עדיין רואים את האתר הישן" },
      body: {
        en: `<p>Every record comes with a <strong>TTL</strong>, a number of seconds that says "you may remember this for so long". With a TTL of 3600, whoever asked a minute before your change will keep the old answer for almost an hour.</p>
<p>And many parties remember: the recursive resolver, the OS (systemd-resolved), the browser, and the JVM, which historically cached forever. Even a program that asked again may still talk to the old IP, because its HTTP client keeps open connections in a pool and never needed a new lookup.</p>
<p>So a good migration starts <em>before</em> the change. <strong>Lower the TTL first</strong>, for example from 86400 to 60, and wait at least one old TTL, until everyone who remembers the long value has forgotten it. Then change the record, verify, and raise the TTL again. If you skip the first step, some users will keep reaching the old server for a day.</p>
<p>What about the customer for whom nothing opens? "This name doesn't exist" is also an answer, and it is also cached. If someone queried the name <em>before</em> you created it, the NXDOMAIN stays in the cache for the negative TTL, which is set in the zone's SOA record. When you say "I created the record and it still doesn't resolve", this is often the reason.</p>
<blockquote>💡 Kubernetes adds a twist of its own. With <code>ndots:5</code> in resolv.conf, a lookup for <code>api.stripe.com</code> first tries <code>api.stripe.com.default.svc.cluster.local</code>, then <code>...svc.cluster.local</code>, <code>...cluster.local</code> and more. Every call pays for several useless queries. For services that call external names a lot, write the full name with a dot at the end, or tune ndots.</blockquote>`,
        he: `<p>כל רשומה מגיעה עם <strong>TTL</strong>, מספר שניות שאומר "מותר לך לזכור את זה כל כך הרבה זמן". עם TTL של 3600, מי ששאל דקה לפני השינוי שלך יחזיק בתשובה הישנה עוד כמעט שעה.</p>
<p>והרבה גורמים זוכרים: ה-recursive resolver, מערכת ההפעלה (systemd-resolved), הדפדפן, וה-JVM, שהיסטורית שמר לנצח. אפילו תוכנה ששאלה שוב יכולה להמשיך לדבר עם ה-IP הישן, כי ה-HTTP client שלה מחזיק חיבורים פתוחים ב-pool ובכלל לא היה צריך lookup חדש.</p>
<p>לכן מעבר טוב מתחיל <em>לפני</em> השינוי. <strong>קודם מורידים את ה-TTL</strong>, למשל מ-86400 ל-60, ומחכים לפחות TTL ישן אחד, עד שכל מי שזוכר את הערך הארוך ישכח אותו. אחר כך משנים את הרשומה, מוודאים שהכול תקין, ומעלים את ה-TTL בחזרה. מי שמדלג על הצעד הראשון ישאיר חלק מהמשתמשים על השרת הישן במשך יום.</p>
<p>ומה עם הלקוח שאצלו כלום לא נפתח? גם "השם הזה לא קיים" היא תשובה, וגם היא נשמרת ב-cache. אם מישהו שאל על השם <em>לפני</em> שיצרת אותו, ה-NXDOMAIN נשאר ב-cache לפי ה-negative TTL, שמוגדר ברשומת ה-SOA של ה-zone. כשאתה אומר "יצרתי את הרשומה והיא עדיין לא עובדת", הרבה פעמים זו הסיבה.</p>
<blockquote>💡 ל-Kubernetes יש טוויסט משלו. עם <code>ndots:5</code> ב-resolv.conf, ה-lookup של <code>api.stripe.com</code> מנסה קודם את <code>api.stripe.com.default.svc.cluster.local</code>, אחר כך <code>...svc.cluster.local</code>, <code>...cluster.local</code> ועוד. כל קריאה משלמת על כמה שאילתות מיותרות. בשירותים שפונים הרבה לשמות חיצוניים, כתוב את השם המלא עם נקודה בסוף, או כוונן את ndots.</blockquote>`
      }
    },
    {
      h: { en: "Finding who gave the wrong answer", he: "למצוא מי נתן את התשובה הלא נכונה" },
      body: {
        en: `<p>Theory is nice, but you want to see the answers yourself. The tool for that is <code>dig</code>, the stethoscope of DNS. Look at the second column of this output:</p>
<pre>$ dig api.example.com +noall +answer
api.example.com.   287   IN   CNAME  my-alb-1234.us-east-1.elb.amazonaws.com.
my-alb-1234...     60    IN   A      52.4.10.20
my-alb-1234...     60    IN   A      34.192.8.7</pre>
<p>The columns are name, TTL, class, type and value. The name is a CNAME that points to a load balancer, and the load balancer has two IPs. The TTL is where the story hides: a cached answer counts down, so 287 is what is left of a longer value. Run the same command again a few seconds later and see whether the number drops.</p>
<p>Now ask different members of the chain the same question, and compare:</p>
<ul>
<li><code>dig @8.8.8.8 name</code> asks one specific resolver. Use it to compare a public answer with an internal one, because a company may run split-horizon DNS, which answers differently inside and outside the VPC.</li>
<li><code>dig +trace name</code> walks from the root to the TLD to the authoritative server by itself, bypassing the caches. This is the truth as it is right now.</li>
<li><code>dig NS example.com</code> shows who is authoritative for the domain. If it isn't the provider in which you are editing records, your changes go nowhere.</li>
</ul>
<blockquote>⚠️ The classic outage: "we changed the record in Route 53, but the NS records at the registrar still point to the old provider". Always check <code>dig NS</code> before you blame the cache.</blockquote>
<p>Back to the three people from the opening. You asked after the change and got the new answer. Your colleague's resolver was still counting down an old TTL. The customer may have received a cached "doesn't exist", or an answer from another resolver altogether. With two <code>dig</code> commands, one to their resolver and one with <code>+trace</code>, you'd know within a minute, and you'd know how many seconds are left to wait.</p>
<p>What to remember: only the authoritative server knows, everybody else remembers. Lower the TTL before a change, and check NS before you blame anyone. A correct IP is just the first step of a request. To see what happens next, continue to <a href="#/lesson/net-http-tls">HTTP and TLS</a>, or see where DNS fits in a full investigation in <a href="#/lesson/net-troubleshooting">the troubleshooting toolkit</a>.</p>`,
        he: `<p>תאוריה זה נחמד, אבל אתה רוצה לראות את התשובות בעצמך. הכלי לזה הוא <code>dig</code>, הסטטוסקופ של DNS. הסתכל על העמודה השנייה בפלט הזה:</p>
<pre>$ dig api.example.com +noall +answer
api.example.com.   287   IN   CNAME  my-alb-1234.us-east-1.elb.amazonaws.com.
my-alb-1234...     60    IN   A      52.4.10.20
my-alb-1234...     60    IN   A      34.192.8.7</pre>
<p>העמודות הן שם, TTL, class, type וערך. השם הוא CNAME שמצביע על load balancer, ול-load balancer יש שני IPs. הסיפור מסתתר ב-TTL: תשובה מה-cache סופרת אחורה, ולכן 287 הוא מה שנשאר מערך גדול יותר. הרץ את אותה פקודה שוב אחרי כמה שניות ובדוק אם המספר יורד.</p>
<p>עכשיו שאל חוליות שונות בשרשרת את אותה שאלה, והשווה:</p>
<ul>
<li>הפקודה <code>dig @8.8.8.8 name</code> שואלת resolver ספציפי. היא טובה להשוואה בין תשובה ציבורית לפנימית, כי יש חברות עם split-horizon DNS, שעונה אחרת בתוך ה-VPC ומחוצה לו.</li>
<li>הפקודה <code>dig +trace name</code> הולכת לבדה מה-root ל-TLD ומשם ל-authoritative, ועוקפת את ה-caches. זו האמת כפי שהיא ברגע זה.</li>
<li>הפקודה <code>dig NS example.com</code> מראה מי ה-authoritative של הדומיין. אם זה לא הספק שבו אתה עורך את הרשומות, השינויים שלך לא הולכים לשום מקום.</li>
</ul>
<blockquote>⚠️ התקלה הקלאסית: "שינינו את הרשומה ב-Route 53, אבל רשומות ה-NS אצל ה-registrar עדיין מצביעות על הספק הישן". תמיד בודקים <code>dig NS</code> לפני שמאשימים את ה-cache.</blockquote>
<p>נחזור לשלושת האנשים מהפתיחה. אתה שאלת אחרי השינוי וקיבלת את התשובה החדשה. ה-resolver של השולחן ליד עדיין ספר אחורה TTL ישן. הלקוח אולי קיבל מה-cache את התשובה "לא קיים", או תשובה מ-resolver אחר לגמרי. שתי פקודות <code>dig</code>, אחת ל-resolver שלהם ואחת עם <code>+trace</code>, היו מגלות לך את זה תוך דקה, וגם כמה שניות נשאר לחכות.</p>
<p>מה לזכור: רק השרת ה-authoritative יודע, וכל השאר זוכרים. מורידים את ה-TTL לפני שינוי, ובודקים NS לפני שמאשימים מישהו. IP נכון הוא רק הצעד הראשון של בקשה. כדי לראות מה קורה אחריו, המשך אל <a href="#/lesson/net-http-tls">HTTP ו-TLS</a>, או ראה איפה DNS נכנס בחקירה שלמה בתוך <a href="#/lesson/net-troubleshooting">ארגז הכלים לדיבאג רשת</a>.</p>`
      }
    }
  ],
  diagram: `  app -> stub resolver (/etc/resolv.conf)
            |
            v
     recursive resolver (8.8.8.8 / VPC .2)   [cache]
       |  1. "api.example.com?"  -> root (.)        "ask .com servers"
       |  2. "api.example.com?"  -> .com TLD        "ask ns1.provider.net"
       |  3. "api.example.com?"  -> authoritative   "A 203.0.113.10, TTL 300"
            |
            v
     answer cached for 300s, returned to app`,
  handsOn: [
    { cmd: "dig +trace www.wikipedia.org", what: { en: "Walk the full chain yourself: root servers, then .org TLD, then Wikipedia's authoritative servers.", he: "ללכת בעצמך על כל השרשרת: root servers, אז ה-TLD של .org, ואז השרתים ה-authoritative של ויקיפדיה." } },
    { cmd: "dig github.com A +noall +answer; dig github.com A +noall +answer", what: { en: "Run twice against your resolver and watch the TTL count down - proof of caching.", he: "להריץ פעמיים מול ה-resolver ולראות את ה-TTL יורד - הוכחה ל-caching." } },
    { cmd: "dig example.com MX +short; dig example.com TXT +short; dig example.com NS +short", what: { en: "Inspect mail servers, SPF/verification TXT records, and authoritative name servers of a domain.", he: "לבדוק שרתי מייל, רשומות TXT של SPF ואימות, ואת ה-name servers ה-authoritative של דומיין." } },
    { cmd: "cat /etc/resolv.conf", what: { en: "See which resolver your machine (or Pod) uses and its search domains / ndots options.", he: "לראות באיזה resolver המכונה (או ה-Pod) משתמשת, ואת ה-search domains ואופציית ndots." } }
  ],
  mnemonic: {
    en: "\"Stub Requests Reach The Authority\": Stub, Recursive, Root, TLD, Authoritative. And the haiku every SRE knows: \"It's not DNS / There's no way it's DNS / It was DNS.\"",
    he: "\"Stub Requests Reach The Authority\": Stub, Recursive, Root, TLD, Authoritative. וההייקו שכל SRE מכיר: \"זה לא DNS / אין מצב שזה DNS / זה היה DNS.\""
  },
  pitfalls: [
    { en: "Changing a record without lowering the TTL in advance - old answers live in caches for up to the old TTL.", he: "לשנות רשומה בלי להוריד את ה-TTL מראש - תשובות ישנות חיות ב-caches עד ה-TTL הישן." },
    { en: "Putting a CNAME at the zone apex. Use your provider's ALIAS/ANAME record instead.", he: "לשים CNAME ב-apex של ה-zone. במקום זה משתמשים ברשומת ALIAS/ANAME של הספק." },
    { en: "Long-lived clients (JVM, connection pools) that resolve once and never again, so failover by DNS never reaches them.", he: "קליינטים ארוכי חיים (JVM, connection pools) שעושים resolve פעם אחת ולא שוב, אז failover דרך DNS לא מגיע אליהם." },
    { en: "Editing records in a DNS provider that isn't the one the registrar's NS records point to.", he: "לערוך רשומות אצל ספק DNS שהוא לא זה שה-NS אצל ה-registrar מצביעים עליו." }
  ],
  interview: [
    {
      q: { en: "Walk me through what happens when a browser resolves a name it has never seen.", he: "תסביר מה קורה כשדפדפן עושה resolve לשם שהוא לא ראה אף פעם." },
      a: { en: "Browser cache, OS cache and /etc/hosts miss, so the stub asks the configured recursive resolver. On a cold cache it queries a root server for the TLD's NS, the TLD for the domain's NS, and the authoritative server for the record. Each answer is cached by TTL, and the final A/AAAA goes back to the browser, which then opens TCP to that IP.", he: "יש miss ב-cache של הדפדפן, של ה-OS וב-/etc/hosts, אז ה-stub שואל את ה-recursive resolver המוגדר. כשה-cache קר הוא שואל root server על ה-NS של ה-TLD, את ה-TLD על ה-NS של הדומיין, ואת ה-authoritative על הרשומה. כל תשובה נשמרת לפי TTL, וה-A/AAAA הסופי חוזר לדפדפן, שפותח TCP ל-IP הזה." }
    },
    {
      q: { en: "How would you migrate a domain to a new server with minimal user impact?", he: "איך תעביר דומיין לשרת חדש עם מינימום פגיעה במשתמשים?" },
      a: { en: "Days ahead, lower the record's TTL to ~60 s and wait out the old TTL. Run old and new in parallel, switch the record, watch traffic drain from the old server (some clients cache longer than TTL), and only decommission after traffic is near zero. Then raise the TTL again.", he: "כמה ימים לפני, להוריד את ה-TTL של הרשומה לבערך 60 שניות ולחכות שה-TTL הישן יעבור. להריץ ישן וחדש במקביל, להחליף את הרשומה, לראות את התעבורה מתנקזת מהשרת הישן (יש קליינטים ששומרים יותר מה-TTL), ולפרק רק כשהתעבורה כמעט אפס. אחר כך להחזיר את ה-TTL למעלה." }
    }
  ],
  quiz: [
    {
      q: { en: "Which server actually holds the record for api.example.com?", he: "איזה שרת באמת מחזיק את הרשומה של api.example.com?" },
      options: [
        { en: "The root server", he: "ה-root server" },
        { en: "The .com TLD server", he: "שרת ה-TLD של .com" },
        { en: "The recursive resolver like 8.8.8.8", he: "ה-recursive resolver כמו 8.8.8.8" },
        { en: "The authoritative name server for example.com", he: "ה-name server ה-authoritative של example.com" }
      ],
      answer: 3,
      explain: { en: "Root and TLD only delegate. The recursive resolver may cache the answer, but the source of truth is the authoritative server listed in the domain's NS records.", he: "Root ו-TLD רק מפנים הלאה. ה-recursive resolver יכול לשמור את התשובה ב-cache, אבל מקור האמת הוא השרת ה-authoritative שמופיע ברשומות ה-NS של הדומיין." }
    },
    {
      q: { en: "You want example.com (the bare apex) to point at an AWS load balancer's hostname. What do you use?", he: "אתה רוצה ש-example.com (ה-apex) יצביע על hostname של load balancer ב-AWS. במה תשתמש?" },
      options: [
        { en: "A CNAME record at the apex", he: "רשומת CNAME ב-apex" },
        { en: "An ALIAS/Alias record", he: "רשומת ALIAS/Alias" },
        { en: "An MX record", he: "רשומת MX" },
        { en: "A TXT record with the hostname", he: "רשומת TXT עם ה-hostname" }
      ],
      answer: 1,
      explain: { en: "CNAME is illegal at the apex because it can't coexist with the required NS/SOA records. ALIAS resolves the target and returns A records.", he: "CNAME אסור ב-apex כי הוא לא יכול לחיות לצד רשומות ה-NS/SOA שחייבות להיות שם. ALIAS עושה resolve ליעד ומחזיר רשומות A." }
    },
    {
      q: { en: "You switched an A record 10 minutes ago; half your users still hit the old IP. The record had TTL 86400. What's going on?", he: "החלפת רשומת A לפני 10 דקות; חצי מהמשתמשים עדיין מגיעים ל-IP הישן. ה-TTL היה 86400. מה קורה?" },
      options: [
        { en: "Resolvers cached the old answer for up to 24 hours", he: "ה-resolvers שמרו את התשובה הישנה עד 24 שעות" },
        { en: "The authoritative server failed to save the change", he: "השרת ה-authoritative לא שמר את השינוי" },
        { en: "Root servers take 24 hours to propagate new records", he: "ל-root servers לוקח 24 שעות להפיץ רשומות חדשות" },
        { en: "The browser is using HTTP/3, which skips DNS", he: "הדפדפן משתמש ב-HTTP/3 שמדלג על DNS" }
      ],
      answer: 0,
      explain: { en: "There's no 'propagation' push - caches simply hold the old answer until its TTL expires. Root servers don't hold your records at all.", he: "אין באמת 'הפצה' - ה-caches פשוט מחזיקים את התשובה הישנה עד שה-TTL פג. ה-root servers בכלל לא מחזיקים את הרשומות שלך." }
    }
  ],
  related: ["net-troubleshooting", "net-http-tls", "k8s-services"]
});

window.INFRA.lessons.push({
  id: "net-http-tls",
  track: "networking",
  order: 4,
  icon: "🔐",
  level: 2,
  minutes: 17,
  title: { en: "HTTP & TLS", he: "HTTP ו-TLS" },
  tldr: {
    en: "HTTP is a text protocol of methods and status codes that got faster with versions 2 and 3; TLS wraps it in encryption and proves the server's identity through a chain of certificates.",
    he: "HTTP הוא פרוטוקול של methods ו-status codes שנהיה מהיר יותר בגרסאות 2 ו-3; TLS עוטף אותו בהצפנה ומוכיח את זהות השרת דרך שרשרת תעודות."
  },
  intro: {
    en: `<p>Your new API is ready. You open it in Chrome, and there is the padlock and a nice JSON. Then the first partner writes: "Your certificate is broken". Their Java client refuses to connect, and <code>curl</code> on your own server complains too. How can the same certificate be valid and broken at the same time?</p>
<p>To answer that, we need to look at the two parts of the word HTTPS. We'll start with HTTP, the language that clients and servers speak, and see why it needed three versions. Then we'll go down to TLS, the layer that hides the conversation and proves who is on the other side. By the end you'll be able to explain that broken padlock, and to read a 502 without guessing.</p>`,
    he: `<p>ה-API החדש שלך מוכן. אתה פותח אותו ב-Chrome, ויש מנעול ויש JSON יפה. ואז השותף הראשון כותב: "התעודה שלכם שבורה". הקליינט שלו ב-Java מסרב להתחבר, וגם <code>curl</code> מהשרת שלך מתלונן. איך אותה תעודה יכולה להיות תקינה ושבורה בו זמנית?</p>
<p>כדי לענות צריך להסתכל על שני החלקים של המילה HTTPS. נתחיל ב-HTTP, השפה שבה קליינטים ושרתים מדברים, ונראה למה היא הייתה צריכה שלוש גרסאות. אחר כך נרד ל-TLS, השכבה שמסתירה את השיחה ומוכיחה מי נמצא בצד השני. בסוף תדע להסביר את המנעול השבור, ולקרוא 502 בלי לנחש.</p>`
  },
  analogy: {
    en: "TLS is meeting a stranger who shows you an ID card. You don't know them, but you trust the Ministry of Interior (root CA) that signed the regional office's stamp (intermediate CA) that signed their card (leaf certificate). Once you're convinced, you agree on a secret language (session keys) that nobody listening at the next table can understand.",
    he: "TLS זה לפגוש זר שמראה לך תעודת זהות. אתה לא מכיר אותו, אבל אתה סומך על משרד הפנים (root CA) שחתם על החותמת של הלשכה האזורית (intermediate CA) שחתמה על התעודה שלו (leaf certificate). ברגע שהשתכנעת, אתם מסכימים על שפה סודית (session keys) שאף אחד שמקשיב מהשולחן הסמוך לא מבין."
  },
  sections: [
    {
      h: { en: "A small language: methods and status codes", he: "שפה קטנה: methods ו-status codes" },
      body: {
        en: `<p>An HTTP conversation is very short. The client says what it wants to do and to which address, and the server answers with a number and some content. What the client wants to do is the method:</p>
<table>
<tr><th>Method</th><th>Meaning</th><th>Idempotent?</th></tr>
<tr><td>GET</td><td>read</td><td>yes (and safe)</td></tr>
<tr><td>POST</td><td>create / action</td><td>no</td></tr>
<tr><td>PUT</td><td>replace whole resource</td><td>yes</td></tr>
<tr><td>PATCH</td><td>partial update</td><td>not necessarily</td></tr>
<tr><td>DELETE</td><td>remove</td><td>yes</td></tr>
</table>
<p>The third column is more useful than it looks. <strong>Idempotent</strong> means that sending the request twice leaves the same result as sending it once. This matters because networks fail in the middle, and then somebody retries. A proxy that repeats a timed-out <code>POST /payments</code> can charge the customer twice, because the first request may have succeeded and only its answer got lost. For such operations add an idempotency key, so the server recognizes the repetition.</p>
<p>The number that comes back is the status code. During an incident, its best use is to tell you where to look, and that's the last column here:</p>
<table>
<tr><th>Code</th><th>Means</th><th>Who to blame</th></tr>
<tr><td>301 / 302 / 304</td><td>moved permanently / temporarily / not modified (use your cache)</td><td>nobody</td></tr>
<tr><td>400 / 401 / 403 / 404</td><td>bad request / not authenticated / authenticated but forbidden / not found</td><td>client</td></tr>
<tr><td>429</td><td>too many requests (rate limited)</td><td>client, slow down</td></tr>
<tr><td>500</td><td>app crashed</td><td>your code</td></tr>
<tr><td>502</td><td>bad gateway - proxy got a broken/refused response from upstream</td><td>upstream down or crashing</td></tr>
<tr><td>503</td><td>service unavailable - no healthy backends / overloaded</td><td>capacity, health checks</td></tr>
<tr><td>504</td><td>gateway timeout - upstream too slow</td><td>slow upstream / timeout mismatch</td></tr>
</table>
<p>Pay attention to the last three rows, because they are easy to mix up. All of them come from a proxy or a load balancer that is talking about the server behind it. A 502 says "I got a broken answer, or none". A 503 says "I have nobody to send you to". A 504 says "I sent it, and I got tired of waiting". A 500, on the other hand, came from the application itself.</p>
<p>So the language is simple and has hardly changed. What did change, twice, is the way it travels.</p>`,
        he: `<p>שיחת HTTP היא קצרה מאוד. הקליינט אומר מה הוא רוצה לעשות ולאיזו כתובת, והשרת עונה עם מספר ועם קצת תוכן. מה שהקליינט רוצה לעשות הוא ה-method:</p>
<table>
<tr><th>Method</th><th>משמעות</th><th>Idempotent?</th></tr>
<tr><td>GET</td><td>קריאה</td><td>כן (וגם safe)</td></tr>
<tr><td>POST</td><td>יצירה / פעולה</td><td>לא</td></tr>
<tr><td>PUT</td><td>החלפת המשאב כולו</td><td>כן</td></tr>
<tr><td>PATCH</td><td>עדכון חלקי</td><td>לא בהכרח</td></tr>
<tr><td>DELETE</td><td>מחיקה</td><td>כן</td></tr>
</table>
<p>העמודה השלישית שימושית יותר ממה שנראה. <strong>Idempotent</strong> אומר שלשלוח את הבקשה פעמיים משאיר אותה תוצאה כמו לשלוח אותה פעם אחת. זה חשוב כי רשתות נופלות באמצע, ואז מישהו מנסה שוב. למשל, proxy שחוזר על <code>POST /payments</code> שנתקע ב-timeout יכול לחייב את הלקוח פעמיים, כי אולי הבקשה הראשונה הצליחה ורק התשובה שלה אבדה. לפעולות כאלה הוסף idempotency key, כדי שהשרת יזהה את החזרה.</p>
<p>המספר שחוזר הוא ה-status code. בזמן תקלה, הדבר הכי טוב שהוא נותן לך הוא לאן להסתכל, וזו העמודה האחרונה כאן:</p>
<table>
<tr><th>קוד</th><th>פירוש</th><th>את מי להאשים</th></tr>
<tr><td>301 / 302 / 304</td><td>עבר לצמיתות / זמנית / לא השתנה (תשתמש ב-cache)</td><td>אף אחד</td></tr>
<tr><td>400 / 401 / 403 / 404</td><td>בקשה שגויה / לא מזוהה / מזוהה אבל אסור / לא נמצא</td><td>הקליינט</td></tr>
<tr><td>429</td><td>יותר מדי בקשות (rate limit)</td><td>הקליינט, שיאט</td></tr>
<tr><td>500</td><td>האפליקציה קרסה</td><td>הקוד שלך</td></tr>
<tr><td>502</td><td>bad gateway - ה-proxy קיבל תשובה שבורה או סירוב מה-upstream</td><td>upstream למטה או קורס</td></tr>
<tr><td>503</td><td>service unavailable - אין backends בריאים / עומס</td><td>קיבולת, health checks</td></tr>
<tr><td>504</td><td>gateway timeout - ה-upstream איטי מדי</td><td>upstream איטי / timeouts לא מתואמים</td></tr>
</table>
<p>שים לב לשלוש השורות האחרונות, כי קל לבלבל ביניהן. כולן מגיעות מ-proxy או מ-load balancer שמדבר על השרת שמאחוריו. 502 אומר "קיבלתי תשובה שבורה, או לא קיבלתי בכלל". 503 אומר "אין לי למי לשלוח אותך". 504 אומר "שלחתי, ונמאס לי לחכות". לעומתם, 500 הגיע מהאפליקציה עצמה.</p>
<p>כלומר השפה פשוטה וכמעט לא השתנתה. מה שכן השתנה, פעמיים, הוא הדרך שבה היא נוסעת.</p>`
      }
    },
    {
      h: { en: "Three versions, one enemy: waiting in line", he: "שלוש גרסאות, אויב אחד: העמידה בתור" },
      body: {
        en: `<p><strong>HTTP/1.1</strong> (1997) is plain text, and it handles one request at a time on each connection. <strong>Keep-alive</strong> lets the next request reuse the open TCP+TLS connection, which saves the handshakes. But if the first response is slow, everything behind it waits. This is called head-of-line blocking, and browsers work around it by opening about 6 connections to each host.</p>
<p><strong>HTTP/2</strong> (2015) attacks the line directly. Messages become binary frames, and many requests travel as separate streams over one TCP connection. This is <strong>multiplexing</strong>. Headers are compressed too (HPACK), and gRPC is built on top of it. The catch hides one layer down: TCP must deliver bytes in order, so when a single packet is lost, <em>all</em> the streams stop until it arrives again. The line didn't disappear, it moved into TCP.</p>
<p><strong>HTTP/3</strong> (2022) therefore leaves TCP altogether and runs over <strong>QUIC on UDP</strong>. Each stream takes care of its own losses, so a lost packet delays only the stream it belonged to. TLS 1.3 is built in, a connection takes 1 RTT to set up, and a resumed one can take 0-RTT. Connections are recognized by an ID and not by the 5-tuple, so a phone can move from Wi-Fi to 5G without starting over.</p>
<blockquote>💡 One long connection has a price in production. gRPC over HTTP/2 keeps a single connection open, so an L4 load balancer sends all the requests of one client to one backend. That's why gRPC needs an L7 load balancer or balancing in the client. We continue with this in <a href="#/lesson/net-load-balancing">Load Balancing</a>.</blockquote>
<p>All three versions carry the same methods and codes. And in all of them, before a sensitive byte leaves, someone has to check who is on the other side.</p>`,
        he: `<p><strong>HTTP/1.1</strong> (1997) הוא טקסט פשוט, והוא מטפל בבקשה אחת בכל פעם בכל חיבור. <strong>Keep-alive</strong> מאפשר לבקשה הבאה למחזר את חיבור ה-TCP+TLS הפתוח, וזה חוסך את ה-handshakes. אבל אם התשובה הראשונה איטית, כל מה שמאחוריה מחכה. לזה קוראים head-of-line blocking, והדפדפנים עוקפים את זה בפתיחת בערך 6 חיבורים לכל host.</p>
<p><strong>HTTP/2</strong> (2015) תוקף את התור ישירות. ההודעות הופכות ל-frames בינאריים, והרבה בקשות נוסעות כ-streams נפרדים על חיבור TCP אחד. זה <strong>multiplexing</strong>. גם ה-headers נדחסים (HPACK), ו-gRPC בנוי מעליו. הקאץ' מסתתר שכבה אחת למטה: TCP חייב למסור בייטים לפי הסדר, ולכן כש-packet אחד הולך לאיבוד, <em>כל</em> ה-streams נעצרים עד שהוא מגיע שוב. התור לא נעלם, הוא עבר לתוך TCP.</p>
<p>לכן <strong>HTTP/3</strong> (2022) עוזב את TCP לגמרי ורץ על <strong>QUIC מעל UDP</strong>. כל stream מטפל באובדן שלו, כך ש-packet שאבד מעכב רק את ה-stream שהוא שייך אליו. TLS 1.3 מובנה, הקמת חיבור עולה 1 RTT, וחידוש חיבור יכול לעלות 0-RTT. חיבורים מזוהים לפי connection ID ולא לפי ה-5-tuple, ולכן טלפון יכול לעבור מ-Wi-Fi ל-5G בלי להתחיל מחדש.</p>
<blockquote>💡 לחיבור אחד ארוך יש מחיר בפרודקשן. gRPC מעל HTTP/2 מחזיק חיבור יחיד פתוח, ולכן load balancer ב-L4 שולח את כל הבקשות של קליינט אחד לאותו backend. בגלל זה gRPC צריך load balancer ב-L7, או balancing בצד הקליינט. נמשיך עם זה בשיעור על <a href="#/lesson/net-load-balancing">Load Balancing</a>.</blockquote>
<p>שלוש הגרסאות נושאות את אותם methods ואותם קודים. ובכולן, לפני שיוצא בייט רגיש, מישהו צריך לבדוק מי נמצא בצד השני.</p>`
      }
    },
    {
      h: { en: "Why should I believe this server?", he: "למה שאאמין לשרת הזה?" },
      body: {
        en: `<p>TLS has two jobs: to agree on a secret key with someone you've never met, and to make sure it's really them. In TLS 1.3 both happen in 1 RTT. Here is a simplified version:</p>
<ol>
<li><strong>ClientHello</strong>: supported ciphers, a key share, and <strong>SNI</strong> - the hostname it wants (sent in plaintext, unless Encrypted Client Hello is used).</li>
<li><strong>ServerHello</strong> + certificate chain + signature: "here's my key share and proof I own this cert's private key".</li>
<li>Both sides derive the same session keys (ECDHE); HTTP flows encrypted.</li>
</ol>
<p>Encrypting is the easy part. The interesting question is why the client should believe the certificate in step 2, since anybody can create one with your name on it. The answer is a chain of signatures. Your certificate, the <strong>leaf</strong>, is signed by an <strong>intermediate CA</strong>, and that one is signed by a <strong>root CA</strong>, which was installed in advance in the trust store of the OS or the browser. The client climbs from the leaf to a root it already trusts. On the way it also checks that the hostname matches one of the names in the certificate (the SAN field) and that nothing has expired.</p>
<p>For the climb to work, the server must send the leaf <em>and</em> the intermediates. The root is never sent, because a root that arrives over the wire proves nothing.</p>
<p>This is the partner's bug:</p>
<blockquote>⚠️ "Works in Chrome, fails in curl, Java or Python with <em>unable to get local issuer certificate</em>" means that your server isn't sending the intermediate. Browsers often manage to fill in the missing link, and other clients don't. Check what is really sent with <code>openssl s_client -connect host:443 -servername host -showcerts</code>.</blockquote>
<p>Two practical notes. TLS 1.2 needs 2 RTTs, so moving to 1.3 is a free latency win. And certificates expire: those of Let's Encrypt last 90 days, and by February 2028 that drops to 45. <strong>Automate the renewal</strong> with cert-manager, ACM or certbot. An expired certificate is one of the most embarrassing outages there is, because the date was known in advance.</p>`,
        he: `<p>ל-TLS יש שני תפקידים: להסכים על מפתח סודי עם מישהו שמעולם לא פגשת, ולוודא שזה באמת הוא. ב-TLS 1.3 שניהם קורים ב-1 RTT. הנה גרסה מפושטת:</p>
<ol>
<li><strong>ClientHello</strong>: ה-ciphers שנתמכים, key share, ו-<strong>SNI</strong> - ה-hostname שהוא רוצה (נשלח בטקסט גלוי, אלא אם משתמשים ב-Encrypted Client Hello).</li>
<li><strong>ServerHello</strong> + שרשרת התעודות + חתימה: "הנה ה-key share שלי והוכחה שה-private key של התעודה אצלי".</li>
<li>שני הצדדים גוזרים את אותם session keys (ECDHE); ה-HTTP זורם מוצפן.</li>
</ol>
<p>ההצפנה היא החלק הקל. השאלה המעניינת היא למה שהקליינט יאמין לתעודה בשלב 2, הרי כל אחד יכול ליצור תעודה עם השם שלך. התשובה היא שרשרת של חתימות. התעודה שלך, ה-<strong>leaf</strong>, חתומה על ידי <strong>intermediate CA</strong>, והוא חתום על ידי <strong>root CA</strong> שהותקן מראש ב-trust store של מערכת ההפעלה או הדפדפן. הקליינט מטפס מה-leaf עד root שהוא כבר סומך עליו. בדרך הוא גם בודק שה-hostname מתאים לאחד השמות שבתעודה (שדה ה-SAN) ושום דבר לא פג תוקף.</p>
<p>כדי שהטיפוס יצליח, השרת חייב לשלוח את ה-leaf <em>וגם</em> את ה-intermediates. את ה-root אף פעם לא שולחים, כי root שמגיע דרך הרשת לא מוכיח כלום.</p>
<p>וזה הבאג של השותף:</p>
<blockquote>⚠️ "עובד ב-Chrome, נכשל ב-curl, ב-Java או ב-Python עם <em>unable to get local issuer certificate</em>" אומר שהשרת שלך לא שולח את ה-intermediate. דפדפנים מצליחים הרבה פעמים להשלים את החוליה החסרה, וקליינטים אחרים לא. בדוק מה באמת נשלח עם <code>openssl s_client -connect host:443 -servername host -showcerts</code>.</blockquote>
<p>שתי הערות מעשיות. TLS 1.2 צריך 2 RTTs, ולכן מעבר ל-1.3 הוא שיפור latency בחינם. ותעודות פגות: אלה של Let's Encrypt תקפות ל-90 יום, ועד פברואר 2028 זה יירד ל-45. <strong>הפוך את החידוש לאוטומטי</strong> עם cert-manager, ACM או certbot. תעודה שפגה היא אחת התקלות הכי מביכות שיש, כי התאריך היה ידוע מראש.</p>`
      }
    },
    {
      h: { en: "One IP with many names, and a client with an ID card", he: "הרבה שמות על IP אחד, וקליינט עם תעודת זהות" },
      body: {
        en: `<p>There is a small detail in step 1 of the handshake that we skipped. A single IP can serve thousands of HTTPS sites, each with its own certificate. How does the server know which one to show, if the Host header is still waiting to be encrypted?</p>
<p>The client tells it in advance. <strong>SNI (Server Name Indication)</strong> is the hostname, sent <em>before</em> encryption starts, so that the server, load balancer or CDN can pick the right certificate. Old clients don't send it, and neither does your own test if you forget <code>-servername</code> in <code>openssl s_client</code>. In that case you receive the default certificate and a scary hostname mismatch, while the site itself is perfectly fine.</p>
<p>So far only the server has shown an ID. With <strong>mTLS (mutual TLS)</strong> the client presents a certificate as well, and the server checks it against a CA it trusts. Both sides now have a cryptographic identity, and there is no API key that can leak. This is what such a call looks like: <code>--cert</code> and <code>--key</code> are who I am, and <code>--cacert</code> is whom I trust.</p>
<pre>curl --cert client.crt --key client.key --cacert ca.crt https://internal-api:8443/</pre>
<p>Doing this by hand for every service would be hard work, so service meshes such as Istio and Linkerd do it automatically between Pods, with short-lived certificates for each workload. You'll also meet mTLS in B2B APIs and in IoT devices. Just remember its limit: it answers "<em>who</em> is calling?" and not "<em>may</em> they do this?". You still need authorization on top.</p>
<p>Let's close the partner's ticket. The certificate was valid all along, and the chain was missing a link. Chrome found the link by itself, and Java didn't. You configure the server to send the intermediate too, run <code>openssl s_client</code> once more, and both are happy.</p>
<p>What to remember: the code tells you where to look, each HTTP version fights the same line, and trust is a chain that the server has to send whole. The next stop on the way is usually a load balancer, so continue to <a href="#/lesson/net-load-balancing">Load Balancing</a>. If you prefer to practise certificate errors one by one, go to <a href="#/lesson/net-https-errors">HTTPS errors</a>.</p>`,
        he: `<p>בשלב 1 של ה-handshake יש פרט קטן שדילגנו עליו. IP אחד יכול להגיש אלפי אתרי HTTPS, ולכל אחד תעודה משלו. איך השרת יודע איזו להציג, אם ה-Host header עוד מחכה להצפנה?</p>
<p>הקליינט מגלה לו מראש. <strong>SNI (Server Name Indication)</strong> הוא ה-hostname, והוא נשלח <em>לפני</em> שההצפנה מתחילה, כדי שהשרת, ה-load balancer או ה-CDN יבחרו את התעודה הנכונה. קליינטים ישנים לא שולחים אותו, וגם הבדיקה שלך לא, אם שכחת את <code>-servername</code> ב-<code>openssl s_client</code>. במקרה כזה תקבל את תעודת ברירת המחדל ו-hostname mismatch מפחיד, כשהאתר עצמו תקין לגמרי.</p>
<p>עד עכשיו רק השרת הציג תעודה. ב-<strong>mTLS (mutual TLS)</strong> גם הקליינט מציג תעודה, והשרת בודק אותה מול CA שהוא סומך עליו. לשני הצדדים יש עכשיו זהות קריפטוגרפית, ואין API key שיכול לדלוף. כך נראית קריאה כזו: <code>--cert</code> ו-<code>--key</code> אומרים מי אני, ו-<code>--cacert</code> אומר על מי אני סומך.</p>
<pre>curl --cert client.crt --key client.key --cacert ca.crt https://internal-api:8443/</pre>
<p>לעשות את זה ידנית לכל שירות זו עבודה קשה, ולכן service meshes כמו Istio ו-Linkerd עושים את זה אוטומטית בין Pods, עם תעודות קצרות-חיים לכל workload. תפגוש mTLS גם ב-APIs של B2B ובמכשירי IoT. רק זכור את הגבול שלו: הוא עונה על "<em>מי</em> מתקשר?" ולא על "<em>מותר</em> לו לעשות את זה?". עדיין צריך authorization מעל.</p>
<p>נסגור את ה-ticket של השותף. התעודה הייתה תקינה כל הזמן, ובשרשרת הייתה חסרה חוליה. Chrome מצא את החוליה לבד, ו-Java לא. אתה מגדיר לשרת לשלוח גם את ה-intermediate, מריץ שוב <code>openssl s_client</code>, ושניהם מרוצים.</p>
<p>מה לזכור: הקוד אומר לך לאן להסתכל, כל גרסה של HTTP נלחמת באותו תור, ואמון הוא שרשרת שהשרת צריך לשלוח בשלמותה. התחנה הבאה בדרך היא בדרך כלל load balancer, אז המשך אל <a href="#/lesson/net-load-balancing">Load Balancing</a>. ואם אתה מעדיף לתרגל שגיאות תעודה אחת אחת, עבור אל <a href="#/lesson/net-https-errors">שגיאות HTTPS</a>.</p>`
      }
    }
  ],
  diagram: `  TLS 1.3 (1 RTT):
  client --- ClientHello (SNI=api.example.com, key share) ---> server
  client <-- ServerHello, cert chain, signature, Finished ---- server
  client --- Finished + GET /orders (encrypted) -------------> server

  Trust chain:
  [Root CA]  (in OS trust store, never sent)
      | signs
  [Intermediate CA]  (server MUST send)
      | signs
  [Leaf: api.example.com, SAN, expires 2026-12-01]`,
  handsOn: [
    { cmd: "curl -sv https://example.com -o /dev/null 2>&1 | grep -E '^\\* (SSL|TLS|ALPN|subject|issuer|expire)|^< HTTP'", what: { en: "See the negotiated TLS version, ALPN (h2 or http/1.1), certificate subject/issuer/expiry and the status line.", he: "לראות את גרסת ה-TLS שנבחרה, ALPN (h2 או http/1.1), ה-subject, ה-issuer והתוקף של התעודה ואת שורת הסטטוס." } },
    { cmd: "echo | openssl s_client -connect example.com:443 -servername example.com -showcerts", what: { en: "Dump the full chain the server sends - count the certs to catch a missing intermediate.", he: "להוציא את כל השרשרת שהשרת שולח - לספור תעודות כדי לתפוס intermediate חסר." } },
    { cmd: "echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -dates -ext subjectAltName", what: { en: "Print a cert's validity dates and SAN list - great for a cron job that alerts before expiry.", he: "להדפיס את תאריכי התוקף ואת רשימת ה-SAN של תעודה - מעולה ל-cron שמתריע לפני שהיא פגה." } },
    { cmd: "curl -sI --http3 https://cloudflare.com | head -1", what: { en: "Try HTTP/3 (needs a curl built with HTTP/3 support).", he: "לנסות HTTP/3 (צריך curl שנבנה עם תמיכה ב-HTTP/3)." } }
  ],
  mnemonic: {
    en: "Status codes by decade: 2xx 'here you go', 3xx 'go away (over there)', 4xx 'you messed up', 5xx 'we messed up'. And for gateways: 502 = Broken answer, 503 = No one home, 504 = Too slow.",
    he: "Status codes לפי מאות: 2xx 'בבקשה', 3xx 'לך משם (לשם)', 4xx 'אתה פישלת', 5xx 'אנחנו פישלנו'. ול-gateways: 502 = תשובה שבורה, 503 = אין אף אחד בבית, 504 = איטי מדי."
  },
  pitfalls: [
    { en: "Serving only the leaf certificate without intermediates - browsers may cope, but curl, Java, mobile apps fail.", he: "להגיש רק את תעודת ה-leaf בלי ה-intermediates - דפדפנים אולי יסתדרו, אבל curl, Java ואפליקציות מובייל נכשלים." },
    { en: "Manual certificate renewal. Someone goes on vacation, the cert expires, everything is down. Automate and alert at 30/14/7 days.", he: "חידוש תעודות ידני. מישהו יוצא לחופש, התעודה פגה, הכל למטה. אוטומציה + התראה ב-30/14/7 ימים." },
    { en: "Retrying non-idempotent POSTs at the proxy or client level without idempotency keys - duplicate orders and charges.", he: "לעשות retry ל-POST לא idempotent ב-proxy או בקליינט בלי idempotency keys - הזמנות וחיובים כפולים." },
    { en: "Using 403 and 401 interchangeably: 401 = 'who are you?' (authenticate), 403 = 'I know who you are, and no'.", he: "לבלבל בין 403 ל-401: 401 = 'מי אתה?' (צריך להזדהות), 403 = 'אני יודע מי אתה, והתשובה היא לא'." }
  ],
  interview: [
    {
      q: { en: "What's the difference between a 502 and a 504 from your load balancer?", he: "מה ההבדל בין 502 ל-504 מה-load balancer?" },
      a: { en: "502: the LB reached the upstream but got an invalid response or a refused/reset connection - the app crashed, isn't listening, or closed a keep-alive connection the LB reused. 504: the upstream accepted but didn't answer within the LB's timeout - slow queries, deadlocks, or an LB timeout shorter than the app's.", he: "502: ה-LB הגיע ל-upstream אבל קיבל תשובה לא תקינה או חיבור שנדחה/אופס - האפליקציה קרסה, לא מאזינה, או סגרה חיבור keep-alive שה-LB ניסה למחזר. 504: ה-upstream קיבל את הבקשה אבל לא ענה בתוך ה-timeout של ה-LB - שאילתות איטיות, deadlocks, או timeout של ה-LB קצר משל האפליקציה." }
    },
    {
      q: { en: "How does a client know it's talking to the real server and not a man-in-the-middle?", he: "איך קליינט יודע שהוא מדבר עם השרת האמיתי ולא עם man-in-the-middle?" },
      a: { en: "The server presents a cert whose SAN matches the requested hostname, chained via intermediates to a root in the client's trust store, and proves possession of the private key by signing the handshake. An attacker can't get a trusted CA to sign a cert for your domain (CAA records and Certificate Transparency logs help enforce that).", he: "השרת מציג תעודה שה-SAN שלה תואם ל-hostname המבוקש, שמשורשרת דרך intermediates ל-root שנמצא ב-trust store של הקליינט, ומוכיח שה-private key אצלו על ידי חתימה על ה-handshake. תוקף לא יכול לגרום ל-CA מוכר לחתום על תעודה לדומיין שלך (רשומות CAA ו-Certificate Transparency logs עוזרים לאכוף את זה)." }
    }
  ],
  quiz: [
    {
      q: { en: "What problem does HTTP/3 solve that HTTP/2 doesn't?", he: "איזו בעיה HTTP/3 פותר ש-HTTP/2 לא?" },
      options: [
        { en: "Multiplexing multiple requests on one connection", he: "multiplexing של כמה בקשות על חיבור אחד" },
        { en: "Header compression", he: "דחיסת headers" },
        { en: "A lost packet stalling every stream on the connection", he: "packet אבוד שעוצר את כל ה-streams בחיבור" },
        { en: "The need for TLS certificates", he: "הצורך בתעודות TLS" }
      ],
      answer: 2,
      explain: { en: "HTTP/2 already multiplexes and compresses headers, but over TCP a single loss blocks all streams. QUIC makes streams independent. Certificates are still required.", he: "HTTP/2 כבר עושה multiplexing ודוחס headers, אבל מעל TCP איבוד אחד חוסם את כל ה-streams. QUIC הופך את ה-streams לבלתי תלויים. תעודות עדיין חובה." }
    },
    {
      q: { en: "Which part of the TLS handshake lets one IP host certificates for many domains?", he: "איזה חלק ב-TLS handshake מאפשר ל-IP אחד להחזיק תעודות להרבה דומיינים?" },
      options: [
        { en: "SNI in the ClientHello", he: "SNI ב-ClientHello" },
        { en: "The root CA", he: "ה-root CA" },
        { en: "ALPN", he: "ALPN" },
        { en: "mTLS", he: "mTLS" }
      ],
      answer: 0,
      explain: { en: "SNI tells the server which hostname the client wants before the cert is chosen. ALPN negotiates the protocol (h2 vs http/1.1), not the cert.", he: "SNI אומר לשרת איזה hostname הקליינט רוצה לפני שהתעודה נבחרת. ALPN מתאם את הפרוטוקול (h2 מול http/1.1), לא את התעודה." }
    },
    {
      q: { en: "A user is logged in but tries to delete someone else's resource. Correct status?", he: "משתמש מחובר מנסה למחוק משאב של מישהו אחר. מה הסטטוס הנכון?" },
      options: [
        { en: "401 Unauthorized", he: "401 Unauthorized" },
        { en: "403 Forbidden", he: "403 Forbidden" },
        { en: "400 Bad Request", he: "400 Bad Request" },
        { en: "409 Conflict", he: "409 Conflict" }
      ],
      answer: 1,
      explain: { en: "Identity is known, permission is denied: 403. 401 (confusingly named) means unauthenticated. Some APIs return 404 to avoid revealing the resource exists.", he: "הזהות ידועה, ההרשאה נדחית: 403. 401 (שהשם שלו מבלבל) אומר לא מזוהה. יש APIs שמחזירים 404 כדי לא לחשוף שהמשאב קיים." }
    },
    {
      q: { en: "Your service works in browsers but Python requests fails with a certificate verify error. Most likely?", he: "השירות עובד בדפדפנים אבל ה-requests של Python נכשל עם שגיאת certificate verify. מה הכי סביר?" },
      options: [
        { en: "The certificate expired", he: "התעודה פגה" },
        { en: "Python doesn't support TLS 1.3", he: "Python לא תומך ב-TLS 1.3" },
        { en: "DNS is returning the wrong IP", he: "DNS מחזיר IP שגוי" },
        { en: "The server isn't sending the intermediate certificate", he: "השרת לא שולח את תעודת ה-intermediate" }
      ],
      answer: 3,
      explain: { en: "An expired cert would fail in browsers too. Missing intermediates are the classic 'browser OK, other clients broken' bug, since browsers cache or fetch intermediates.", he: "תעודה שפגה הייתה נכשלת גם בדפדפן. intermediate חסר זה הבאג הקלאסי של 'בדפדפן עובד, בקליינטים אחרים לא', כי דפדפנים שומרים או מורידים intermediates בעצמם." }
    }
  ],
  related: ["net-load-balancing", "net-proxies-cdn", "arch-api-gateway"]
});

window.INFRA.lessons.push({
  id: "net-load-balancing",
  track: "networking",
  order: 5,
  icon: "⚖️",
  level: 2,
  minutes: 16,
  title: { en: "Load balancing", he: "Load Balancing" },
  tldr: {
    en: "A load balancer spreads requests across healthy backends: L4 balances connections, L7 balances requests, health checks decide who's 'healthy', and sticky sessions are a crutch you should avoid.",
    he: "Load balancer מפזר בקשות בין backends בריאים: L4 מאזן חיבורים, L7 מאזן בקשות, health checks מחליטים מי 'בריא', ו-sticky sessions הם קביים שעדיף להימנע מהם."
  },
  intro: {
    en: `<p>The big sale starts, and the traffic doubles. Autoscaling does exactly what you asked for and adds three new servers. You look at the dashboard, relieved, and then you notice something odd: the old servers are at the edge of collapse, and the new ones are sitting idle. All of them are healthy. All of them are behind the same load balancer.</p>
<p>A load balancer sounds like the simplest box in the drawing, the one that "splits the traffic". But what does it split, how does it choose, and how does it know who is alive? Each of these questions has more than one answer, and the idle servers are the result of one of them. Let's go through them in order.</p>`,
    he: `<p>המבצע הגדול מתחיל, והתעבורה מוכפלת. ה-autoscaling עושה בדיוק את מה שביקשת ומוסיף שלושה שרתים חדשים. אתה מסתכל ב-dashboard בהקלה, ואז שם לב למשהו מוזר: השרתים הישנים על סף קריסה, והחדשים יושבים בלי עבודה. כולם בריאים. כולם מאחורי אותו load balancer.</p>
<p>load balancer נשמע כמו הקופסה הכי פשוטה בציור, זו ש"מחלקת את התעבורה". אבל מה בדיוק היא מחלקת, איך היא בוחרת, ואיך היא יודעת מי חי? לכל אחת מהשאלות האלה יש יותר מתשובה אחת, והשרתים המובטלים הם תוצאה של אחת מהן. בוא נעבור עליהן לפי הסדר.</p>`
  },
  analogy: {
    en: "A load balancer is the host at a busy restaurant. An L4 host seats parties at tables without reading the menu; an L7 host reads your order and sends sushi orders to the sushi bar and pizza to the oven. Health checks are the host peeking into the kitchen every 10 seconds - if a cook fainted, no new orders go to that station.",
    he: "Load balancer הוא המארחת במסעדה עמוסה. מארחת L4 מושיבה חבורות בשולחנות בלי להסתכל בתפריט; מארחת L7 קוראת את ההזמנה ושולחת סושי לבר הסושי ופיצה לטאבון. Health checks זה המארחת שמציצה למטבח כל 10 שניות - אם טבח התעלף, לא שולחים לעמדה שלו הזמנות חדשות."
  },
  sections: [
    {
      h: { en: "Does it split connections or requests?", he: "מה מחלקים: חיבורים או בקשות?" },
      body: {
        en: `<p>There are two families of load balancers, and the names come from the layer they work at. An L4 load balancer looks at IPs and ports and moves whole connections. An L7 load balancer opens the HTTP inside and handles each request separately.</p>
<table>
<tr><th></th><th>L4 (TCP/UDP)</th><th>L7 (HTTP/gRPC)</th></tr>
<tr><td>Sees</td><td>IPs, ports</td><td>Host, path, headers, cookies, methods</td></tr>
<tr><td>Balances</td><td>connections</td><td>individual requests</td></tr>
<tr><td>TLS</td><td>usually passes through</td><td>terminates (decrypts) it</td></tr>
<tr><td>Speed</td><td>very fast, millions of conns</td><td>more CPU, more features</td></tr>
<tr><td>Examples</td><td>AWS NLB, kube-proxy, HAProxy (tcp mode)</td><td>AWS ALB, nginx, Envoy, Ingress controllers</td></tr>
</table>
<p>Because an L7 balancer understands HTTP, it can do more. It sends <code>api.example.com/v2/*</code> to one target group and <code>/static/*</code> to another, adds headers such as <code>X-Forwarded-For</code>, retries a failed request and shows a nice 503 page. You choose L4 when the protocol isn't HTTP (databases, MQTT, raw TCP), when you need static IPs, or when TLS must pass through untouched.</p>
<p>The row to remember is "Balances", because it explains our idle servers. With short HTTP requests you hardly notice the difference. But gRPC, HTTP/2 and WebSockets keep a connection open for hours. An L4 load balancer makes its decision once, when the connection opens, so each client stays glued to the server it got then. New servers added by autoscaling receive <em>no</em> traffic until clients reconnect.</p>
<p>So the first question is what is being divided. The second one is how to choose who gets it.</p>`,
        he: `<p>יש שתי משפחות של load balancers, והשמות באים מהשכבה שבה הם עובדים. load balancer ב-L4 מסתכל על IPs ו-ports ומעביר חיבורים שלמים. load balancer ב-L7 פותח את ה-HTTP שבפנים ומטפל בכל בקשה בנפרד.</p>
<table>
<tr><th></th><th>L4 (TCP/UDP)</th><th>L7 (HTTP/gRPC)</th></tr>
<tr><td>רואה</td><td>IPs, ports</td><td>Host, path, headers, cookies, methods</td></tr>
<tr><td>מאזן</td><td>חיבורים</td><td>בקשות בודדות</td></tr>
<tr><td>TLS</td><td>בדרך כלל מעביר כמו שהוא</td><td>עושה termination (מפענח)</td></tr>
<tr><td>מהירות</td><td>מהיר מאוד, מיליוני חיבורים</td><td>יותר CPU, יותר פיצ'רים</td></tr>
<tr><td>דוגמאות</td><td>AWS NLB, kube-proxy, HAProxy (tcp mode)</td><td>AWS ALB, nginx, Envoy, Ingress controllers</td></tr>
</table>
<p>מכיוון ש-L7 מבין HTTP, הוא יכול לעשות יותר. הוא שולח את <code>api.example.com/v2/*</code> ל-target group אחד ואת <code>/static/*</code> לאחר, מוסיף headers כמו <code>X-Forwarded-For</code>, עושה retry לבקשה שנכשלה ומציג דף 503 יפה. ב-L4 בוחרים כשהפרוטוקול הוא לא HTTP (דאטהבייסים, MQTT, TCP גולמי), כשצריך IPs סטטיים, או כשה-TLS חייב לעבור בלי שנוגעים בו.</p>
<p>השורה שכדאי לזכור היא "מאזן", כי היא מסבירה את השרתים המובטלים שלנו. בבקשות HTTP קצרות כמעט לא מרגישים הבדל. אבל gRPC, HTTP/2 ו-WebSockets מחזיקים חיבור פתוח שעות. load balancer ב-L4 מחליט פעם אחת, כשהחיבור נפתח, ולכן כל קליינט נשאר דבוק לשרת שקיבל אז. שרתים חדשים שה-autoscaling הוסיף לא מקבלים <em>שום</em> תעבורה עד שהקליינטים מתחברים מחדש.</p>
<p>אז השאלה הראשונה היא מה מחלקים. השאלה השנייה היא איך בוחרים מי יקבל.</p>`
      }
    },
    {
      h: { en: "Who gets the next request?", he: "מי מקבל את הבקשה הבאה?" },
      body: {
        en: `<p>The simplest answer is to go around in a circle: 1, 2, 3, 1, 2, 3. This is <strong>round robin</strong>, and it works very well as long as all requests cost about the same. If the machines have different sizes, <strong>weighted round robin</strong> gives a server with weight 3 three times the traffic. The same mechanism is used for <strong>canary releases</strong>: the new version gets weight 5 of 100, and you watch what happens.</p>
<p>Now suppose that most requests take 20 ms, but a certain report takes 8 s. Round robin doesn't know that one server is stuck with a report, and keeps piling work on it. <strong>Least connections</strong> (or least outstanding requests) fixes that by sending the next request to the server with the fewest requests in progress.</p>
<p>To do this perfectly, you'd need to know the exact state of all servers all the time. <strong>Power of two choices</strong> is a lovely shortcut: pick 2 random backends and send to the less loaded one. It's nearly as good as the full comparison and needs no global state, so Envoy and many modern load balancers use it.</p>
<p>Sometimes you want the opposite of spreading: the same client, or the same key, should always reach the same server, usually because of a cache. The naive way is <strong>IP hash</strong>, <code>hash(client IP) % N</code>. It works until N changes. Add one server, and almost everyone moves to a new place. <strong>Consistent hashing</strong> puts servers and keys on a ring, so adding or removing one server moves only about 1/N of the keys. For memcached or CDN shards that's essential, because every key that moves is a cache miss.</p>
<p>If you have no special reason, start with least outstanding requests at L7. But every algorithm has the same assumption: that the servers on the list can answer.</p>`,
        he: `<p>התשובה הפשוטה ביותר היא ללכת במעגל: 1, 2, 3, 1, 2, 3. זה <strong>round robin</strong>, והוא עובד מצוין כל עוד כל הבקשות עולות בערך אותו דבר. אם המכונות בגדלים שונים, <strong>weighted round robin</strong> נותן לשרת עם משקל 3 פי 3 תעבורה. באותו מנגנון משתמשים ל-<strong>canary releases</strong>: הגרסה החדשה מקבלת משקל 5 מתוך 100, ואתה עוקב אחרי מה שקורה.</p>
<p>נניח עכשיו שרוב הבקשות לוקחות 20 ms, אבל דוח מסוים לוקח 8 שניות. round robin לא יודע ששרת אחד תקוע עם דוח, וממשיך לערום עליו עבודה. <strong>Least connections</strong> (או least outstanding requests) פותר את זה: הבקשה הבאה הולכת לשרת עם הכי מעט בקשות פתוחות.</p>
<p>כדי לעשות את זה באופן מושלם צריך לדעת בכל רגע את המצב המדויק של כל השרתים. <strong>Power of two choices</strong> הוא קיצור דרך מקסים: בוחרים 2 backends אקראיים ושולחים לפחות עמוס מביניהם. זה כמעט טוב כמו ההשוואה המלאה ולא צריך state גלובלי, ולכן Envoy והרבה load balancers מודרניים משתמשים בו.</p>
<p>לפעמים רוצים את ההפך מפיזור: שאותו קליינט, או אותו מפתח, יגיע תמיד לאותו שרת, בדרך כלל בגלל cache. הדרך הנאיבית היא <strong>IP hash</strong>, כלומר <code>hash(client IP) % N</code>. היא עובדת עד ש-N משתנה. מוסיפים שרת אחד, וכמעט כולם עוברים מקום. <strong>Consistent hashing</strong> שם שרתים ומפתחות על טבעת, ולכן הוספה או הסרה של שרת מזיזה רק בערך 1/N מהמפתחות. ב-memcached או ב-shards של CDN זה חיוני, כי כל מפתח שזז הוא cache miss.</p>
<p>אם אין לך סיבה מיוחדת, התחל עם least outstanding requests ב-L7. אבל לכל האלגוריתמים יש אותה הנחה: שהשרתים ברשימה מסוגלים לענות.</p>`
      }
    },
    {
      h: { en: "How does it know who is alive?", he: "איך יודעים מי חי?" },
      body: {
        en: `<p>It asks. A health check is the load balancer calling every backend again and again, for example <code>GET /healthz</code> every 10 s. After 3 failures the backend is marked unhealthy and removed, and after 2 successes it returns. Do the math: a server that died can keep receiving traffic for about 30 s. If that's too long for you, lower the interval or the threshold.</p>
<p>What should <code>/healthz</code> check? The tempting answer is "everything, including the database". Think about what happens then during a short database problem. All the servers share the same DB, so <strong>every</strong> backend fails its check at the same moment, the load balancer has nobody left, and everyone gets a 503. A partial outage has become a total one. The check should be about <em>this instance</em> only: the process is up and can serve.</p>
<blockquote>⚠️ A deep check that calls the DB is great for <em>alerting</em> and terrible for <em>routing</em>. Keep two endpoints: a shallow <code>/livez</code> for the load balancer, and <code>/readyz</code> or a separate monitor for the dependencies.</blockquote>
<p>Servers also leave the list for good reasons, such as a deploy. Turn on <strong>connection draining</strong> (AWS calls it deregistration delay), so that requests in progress can finish before the server goes away.</p>
<p>And then there are <strong>sticky sessions</strong>. A cookie ties a user to one backend, so a session that lives in that server's memory "works". The price comes later: the load is uneven, the user is logged out when the instance dies, and autoscaling loses much of its effect. It's better to keep the servers stateless and put sessions in Redis or in a signed JWT, so that any server can handle any request.</p>`,
        he: `<p>שואלים אותם. health check הוא ה-load balancer שפונה לכל backend שוב ושוב, למשל <code>GET /healthz</code> כל 10 שניות. אחרי 3 כישלונות ה-backend מסומן unhealthy ויוצא מהרשימה, ואחרי 2 הצלחות הוא חוזר. עשה את החשבון: שרת שמת יכול להמשיך לקבל תעבורה בערך 30 שניות. אם זה ארוך מדי בשבילך, הורד את ה-interval או את ה-threshold.</p>
<p>מה <code>/healthz</code> צריך לבדוק? התשובה המפתה היא "הכול, כולל הדאטהבייס". תחשוב מה קורה אז בתקלה קצרה בדאטהבייס. כל השרתים חולקים את אותו DB, ולכן <strong>כל</strong> ה-backends נכשלים בבדיקה באותו רגע, ל-load balancer לא נשאר אף אחד, וכולם מקבלים 503. תקלה חלקית הפכה לתקלה מלאה. הבדיקה צריכה לעסוק רק ב-<em>instance הזה</em>: התהליך למעלה ומסוגל להגיש.</p>
<blockquote>⚠️ בדיקה עמוקה שקוראת ל-DB מצוינת ל-<em>התראות</em> וגרועה ל-<em>ניתוב</em>. החזק שני endpoints: <code>/livez</code> רדוד בשביל ה-load balancer, ו-<code>/readyz</code> או מוניטור נפרד בשביל ה-dependencies.</blockquote>
<p>שרתים יוצאים מהרשימה גם מסיבות טובות, כמו deploy. הפעל <strong>connection draining</strong> (ב-AWS זה נקרא deregistration delay), כדי שבקשות שנמצאות באמצע יספיקו להסתיים לפני שהשרת נעלם.</p>
<p>ויש גם <strong>sticky sessions</strong>. כאן ה-cookie קושר משתמש ל-backend אחד, וכך session שנמצא בזיכרון של השרת הזה "עובד". המחיר מגיע אחר כך: העומס לא מאוזן, המשתמש מתנתק כשה-instance מת, וה-autoscaling מאבד הרבה מההשפעה שלו. עדיף להשאיר את השרתים stateless ולשים את ה-sessions ב-Redis או ב-JWT חתום, כך שכל שרת יכול לטפל בכל בקשה.</p>`
      }
    },
    {
      h: { en: "Where TLS ends, how to pick a region, and the idle servers", he: "איפה ה-TLS נגמר, איך בוחרים region, ומה עם השרתים המובטלים" },
      body: {
        en: `<p>To read HTTP, an L7 load balancer has to decrypt it. It holds the certificate, opens the TLS, and passes plain HTTP to the backends. This is <strong>TLS termination</strong> (many still say SSL). You manage certificates in one place, for example ACM on an ALB, and the backends save CPU. The cost is that traffic inside the VPC travels in the clear. If a regulation such as PCI or HIPAA, or a zero-trust policy, demands encryption all the way, let the load balancer encrypt again toward the backends, or use passthrough.</p>
<p>Everything so far happened inside one region. When you have several, someone has to choose a <em>region</em> before any load balancer chooses a server. <strong>Global load balancing</strong> does it in one of two ways:</p>
<ul>
<li><strong>With DNS (GSLB)</strong>, for example Route 53 with latency, geo or failover routing. Users receive different IPs according to their location or to the region's health. It's simple, but after a failure some people keep the old answer until the DNS TTL ends.</li>
<li><strong>With anycast</strong>. The same IP is announced over BGP from many places, and the Internet itself takes each user to the nearest one. Cloudflare, Google Cloud's global LB, AWS Global Accelerator and the DNS root servers work this way. Failover takes seconds, and no TTL is involved.</li>
</ul>
<blockquote>💡 You use anycast every day: 8.8.8.8 isn't one server in California. The Google site closest to you answers.</blockquote>
<p>Now back to the sale. The clients held long gRPC connections, and an L4 load balancer had already assigned them. The new servers were healthy and simply weren't asked. The immediate relief is to make clients reconnect. The real fix is to balance requests and not connections, with an L7 load balancer or with balancing in the client.</p>
<p>What to remember: ask what is being divided, choose by the number of open requests, and keep the health check shallow. An L7 load balancer is really a kind of reverse proxy, and <a href="#/lesson/net-proxies-cdn">Proxies and CDNs</a> shows what else that box can do. To see how Kubernetes solves the same problem, continue to <a href="#/lesson/k8s-services">Services</a>.</p>`,
        he: `<p>כדי לקרוא את ה-HTTP, כל load balancer ב-L7 חייב לפענח אותו. הוא מחזיק את התעודה, פותח את ה-TLS ומעביר HTTP רגיל ל-backends. זה <strong>TLS termination</strong> (הרבה עדיין אומרים SSL). מנהלים תעודות במקום אחד, למשל ACM על ALB, וה-backends חוסכים CPU. המחיר הוא שהתעבורה בתוך ה-VPC עוברת גלויה. אם רגולציה כמו PCI או HIPAA, או מדיניות zero trust, דורשות הצפנה עד הסוף, תן ל-load balancer להצפין מחדש לכיוון ה-backends (re-encryption), או השתמש ב-passthrough.</p>
<p>כל מה שראינו עד עכשיו קרה בתוך region אחד. כשיש כמה, מישהו צריך לבחור <em>region</em> לפני ש-load balancer כלשהו בוחר שרת. <strong>Load balancing גלובלי</strong> עושה את זה באחת משתי דרכים:</p>
<ul>
<li><strong>בעזרת DNS</strong> (GSLB), למשל Route 53 עם latency, geo או failover routing. משתמשים מקבלים IPs שונים לפי המיקום שלהם או לפי הבריאות של ה-region. זה פשוט, אבל אחרי תקלה חלק מהאנשים מחזיקים בתשובה הישנה עד שה-TTL של ה-DNS נגמר.</li>
<li><strong>בעזרת anycast</strong>. אותו IP מוכרז ב-BGP מהרבה מקומות, והאינטרנט עצמו מביא כל משתמש למקום הקרוב. כך עובדים Cloudflare, ה-global LB של Google Cloud, השירות AWS Global Accelerator וה-root servers של DNS. ה-failover לוקח שניות, ואין TTL בסיפור.</li>
</ul>
<blockquote>💡 אתה משתמש ב-anycast כל יום: 8.8.8.8 הוא לא שרת אחד בקליפורניה. עונה לך האתר של Google שהכי קרוב אליך.</blockquote>
<p>נחזור למבצע. הקליינטים החזיקו חיבורי gRPC ארוכים, ו-load balancer ב-L4 כבר שיבץ אותם. השרתים החדשים היו בריאים, ופשוט אף אחד לא פנה אליהם. ההקלה המיידית היא לגרום לקליינטים להתחבר מחדש. התיקון האמיתי הוא לחלק בקשות ולא חיבורים, עם load balancer ב-L7 או עם balancing בצד הקליינט.</p>
<p>מה לזכור: שאל מה מחלקים, בחר לפי מספר הבקשות הפתוחות, ושמור על health check רדוד. load balancer ב-L7 הוא בעצם סוג של reverse proxy, והשיעור על <a href="#/lesson/net-proxies-cdn">Proxies ו-CDN</a> מראה מה עוד הקופסה הזו יודעת לעשות. כדי לראות איך Kubernetes פותר את אותה בעיה, המשך אל <a href="#/lesson/k8s-services">Services</a>.</p>`
      }
    }
  ],
  diagram: `                 users
                   |
         [ GSLB: DNS / anycast ]  -> picks region
            /                \\
   [ L7 LB eu-west-1 ]   [ L7 LB us-east-1 ]   (TLS terminates here)
     /path routing          health: GET /livez every 10s
    /api/*     /static/*
   /   |   \\       |
  [a] [b] [c]   [s3/cdn]
       x  <- 3 failed checks: removed, connections drained`,
  handsOn: [
    { cmd: "for i in $(seq 1 6); do curl -s http://my-lb.example.com/whoami; echo; done", what: { en: "Hit an LB repeatedly with a backend that returns its hostname - watch round robin in action.", he: "לפנות ל-LB כמה פעמים כשה-backend מחזיר את ה-hostname שלו - לראות round robin בפעולה." } },
    { cmd: "aws elbv2 describe-target-health --target-group-arn $TG_ARN --query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State,TargetHealth.Reason]' --output table", what: { en: "See which targets the ALB/NLB considers healthy and why the others failed.", he: "לראות אילו targets ה-ALB/NLB חושב שהם בריאים, ולמה האחרים נכשלו." } },
    { cmd: "docker run --rm -p 8080:80 -v $PWD/nginx.conf:/etc/nginx/nginx.conf:ro nginx", what: { en: "Run nginx as a local LB with an upstream block (least_conn; server a:8000 weight=3; server b:8000;) to experiment.", he: "להריץ nginx כ-LB מקומי עם בלוק upstream (least_conn; server a:8000 weight=3; server b:8000;) ולשחק." } }
  ],
  mnemonic: {
    en: "\"L4 counts cars, L7 reads the mail\": L4 balances connections, L7 opens requests. And for stickiness: \"Sticky is icky - store state elsewhere.\"",
    he: "\"L4 סופר מכוניות, L7 קורא את הדואר\": L4 מאזן חיבורים, L7 פותח בקשות. ולגבי sticky: \"Sticky זה יאקי - תשמור state במקום אחר.\""
  },
  pitfalls: [
    { en: "Health checks that depend on shared dependencies (DB, Redis) - one dependency blip marks all backends unhealthy and causes a full outage.", he: "Health checks שתלויים ב-dependencies משותפים (DB, Redis) - תקלה רגעית אחת מסמנת את כל ה-backends כ-unhealthy וגורמת להשבתה מלאה." },
    { en: "Putting gRPC/WebSockets behind an L4 LB and wondering why new instances get no traffic - connections, not requests, are balanced.", he: "לשים gRPC/WebSockets מאחורי LB ב-L4 ולתהות למה instances חדשים לא מקבלים תעבורה - מאזנים חיבורים, לא בקשות." },
    { en: "LB idle timeout longer than the app's keep-alive timeout: the app closes the connection while the LB reuses it, causing random 502s. Make the app's keep-alive longer than the LB's.", he: "Idle timeout של ה-LB ארוך מה-keep-alive של האפליקציה: האפליקציה סוגרת את החיבור בזמן שה-LB ממחזר אותו, ויוצאים 502 אקראיים. ה-keep-alive של האפליקציה צריך להיות ארוך משל ה-LB." },
    { en: "Relying on sticky sessions for in-memory state, then losing all sessions on every deploy or scale-in.", he: "להסתמך על sticky sessions בשביל state בזיכרון, ולאבד את כל ה-sessions בכל deploy או scale-in." }
  ],
  interview: [
    {
      q: { en: "When would you choose least-connections over round robin?", he: "מתי תבחר least-connections על פני round robin?" },
      a: { en: "When request cost varies a lot or backends have different capacity. Round robin keeps sending to a server that's stuck on slow requests; least-connections naturally routes away from it. For uniform cheap requests, round robin is fine and simpler.", he: "כשעלות הבקשות משתנה הרבה או שלבקאנדים יש קיבולת שונה. Round robin ממשיך לשלוח לשרת שתקוע על בקשות איטיות; least-connections מנתב ממנו באופן טבעי. לבקשות זולות ואחידות, round robin מספיק ופשוט יותר." }
    },
    {
      q: { en: "Why is consistent hashing used for caches instead of hash mod N?", he: "למה משתמשים ב-consistent hashing ל-caches ולא ב-hash mod N?" },
      a: { en: "With mod N, adding one node changes N and remaps almost every key, causing a cache-miss storm that can crush the database. Consistent hashing remaps only ~1/N of the keys, and virtual nodes keep the distribution even.", he: "עם mod N, הוספת node אחד משנה את N וממפה מחדש כמעט כל מפתח, מה שיוצר סערת cache misses שיכולה להפיל את הדאטהבייס. Consistent hashing ממפה מחדש רק בערך 1/N מהמפתחות, ו-virtual nodes שומרים על פיזור אחיד." }
    }
  ],
  quiz: [
    {
      q: { en: "You need to route /api to one service and /admin to another. Which LB?", he: "צריך לנתב את /api לשירות אחד ואת /admin לשירות אחר. איזה LB?" },
      options: [
        { en: "An L4 LB like AWS NLB", he: "LB ב-L4 כמו AWS NLB" },
        { en: "DNS round robin", he: "DNS round robin" },
        { en: "An L7 LB like AWS ALB or nginx", he: "LB ב-L7 כמו AWS ALB או nginx" },
        { en: "Anycast", he: "Anycast" }
      ],
      answer: 2,
      explain: { en: "Path-based routing requires reading the HTTP request, which only L7 does. DNS and anycast operate on names/IPs, L4 on ports.", he: "ניתוב לפי path דורש לקרוא את בקשת ה-HTTP, ורק L7 עושה את זה. DNS ו-anycast עובדים על שמות ו-IPs, L4 על ports." }
    },
    {
      q: { en: "Your /healthz checks the database. The DB has a 20-second failover. What happens?", he: "ה-/healthz שלך בודק את הדאטהבייס. ל-DB יש failover של 20 שניות. מה קורה?" },
      options: [
        { en: "All backends are marked unhealthy and the LB returns 503 to everyone", he: "כל ה-backends מסומנים unhealthy וה-LB מחזיר 503 לכולם" },
        { en: "Only the backend closest to the DB is removed", he: "רק ה-backend הכי קרוב ל-DB יוצא" },
        { en: "Nothing, health checks ignore database errors", he: "כלום, health checks מתעלמים משגיאות דאטהבייס" },
        { en: "The LB automatically fails over to another region", he: "ה-LB עובר אוטומטית ל-region אחר" }
      ],
      answer: 0,
      explain: { en: "A shared dependency failing fails every instance's check simultaneously. Keep LB health checks shallow.", he: "כשתלות משותפת נופלת, הבדיקה של כל ה-instances נכשלת בבת אחת. תשאיר את ה-health checks של ה-LB רדודים." }
    },
    {
      q: { en: "Which technique lets one IP address be served from dozens of locations worldwide?", he: "איזו טכניקה מאפשרת לכתובת IP אחת להיות מוגשת מעשרות מקומות בעולם?" },
      options: [
        { en: "Sticky sessions", he: "Sticky sessions" },
        { en: "Anycast via BGP", he: "Anycast דרך BGP" },
        { en: "Weighted round robin", he: "Weighted round robin" },
        { en: "SNI", he: "SNI" }
      ],
      answer: 1,
      explain: { en: "Anycast announces the same prefix from many sites; Internet routing delivers each user to the nearest one.", he: "Anycast מכריז על אותו prefix מהרבה אתרים; הניתוב באינטרנט מביא כל משתמש לקרוב ביותר." }
    }
  ],
  playground: "lb",
  related: ["net-http-tls", "net-proxies-cdn", "k8s-services", "rel-ha"]
});

window.INFRA.lessons.push({
  id: "net-proxies-cdn",
  track: "networking",
  order: 6,
  icon: "🪞",
  level: 2,
  minutes: 15,
  title: { en: "Proxies & CDNs", he: "Proxies ו-CDN" },
  tldr: {
    en: "A forward proxy acts for clients, a reverse proxy acts for servers, and a CDN is a worldwide fleet of reverse proxies that caches your content near users - controlled by Cache-Control headers.",
    he: "Forward proxy עובד בשביל הקליינטים, reverse proxy עובד בשביל השרתים, ו-CDN הוא צי עולמי של reverse proxies ששומר את התוכן שלך ב-cache קרוב למשתמשים - בשליטת headers של Cache-Control."
  },
  intro: {
    en: `<p>You add a sensible protection to your API: any IP that sends too many requests gets blocked. A few minutes after the deploy, the service is down for everybody. You open the log to find the attacker, and there is only one: a single internal address, 10.something, that sent every request of every customer.</p>
<p>The "attacker" is your own proxy. Between the user and your code there are usually several boxes that receive a request, look at it and pass it on, and once you know what each of them does, you can use them: to hide servers, to speed up a site on the other side of the world, and to stop abuse before it reaches you. In this lesson we'll meet them one by one, and in the end we'll fix that rate limit.</p>`,
    he: `<p>הוספת ל-API שלך הגנה הגיונית: כל IP ששולח יותר מדי בקשות נחסם. כמה דקות אחרי ה-deploy השירות למטה לכולם. אתה פותח את הלוג כדי למצוא את התוקף, ויש רק אחד: כתובת פנימית אחת, 10 נקודה משהו, ששלחה את כל הבקשות של כל הלקוחות.</p>
<p>ה"תוקף" הוא ה-proxy שלך. בין המשתמש לקוד יש בדרך כלל כמה קופסאות שמקבלות בקשה, מסתכלות עליה ומעבירות הלאה, וכשיודעים מה כל אחת עושה אפשר לנצל אותן: להסתיר שרתים, להאיץ אתר שנמצא בצד השני של העולם, ולעצור שימוש לרעה לפני שהוא מגיע אליך. בשיעור הזה נכיר אותן אחת אחת, ובסוף נתקן את ה-rate limit הזה.</p>`
  },
  analogy: {
    en: "A forward proxy is your personal assistant who makes calls on your behalf - the other side only sees the assistant. A reverse proxy is a company receptionist - callers never learn which employee actually answered. A CDN is a franchise: instead of everyone flying to the Tel Aviv HQ for a falafel, there's a branch in every city serving the same recipe.",
    he: "Forward proxy זה העוזר האישי שמתקשר בשמך - הצד השני רואה רק את העוזר. Reverse proxy זו המזכירה של החברה - מי שמתקשר לא יודע איזה עובד באמת ענה. CDN זה זיכיון: במקום שכולם יטוסו למטה בתל אביב בשביל פלאפל, יש סניף בכל עיר עם אותו מתכון."
  },
  sections: [
    {
      h: { en: "Whose side is the proxy on?", he: "לטובת מי ה-proxy עובד?" },
      body: {
        en: `<p>Every proxy stands in the middle. The useful question is whom it represents.</p>
<p>A <strong>forward proxy</strong> represents the <em>clients</em>. In many companies all outbound traffic goes through one, such as Squid or Zscaler, which filters it and keeps a log. The servers outside see the proxy's IP and not yours. Your command-line tools learn about it from an environment variable, <code>HTTPS_PROXY=http://proxy:3128</code>, and <code>NO_PROXY=.internal,10.0.0.0/8</code> lists the places to reach directly. If something works in the browser at the office and fails in a script, these variables are a good first suspect.</p>
<p>A <strong>reverse proxy</strong> represents the <em>servers</em>. The client doesn't know it exists, and believes that it <em>is</em> the server. Behind the scenes it terminates TLS, routes, balances the load, compresses, caches, limits rates and hides how your system is built. The list of products is long: nginx, HAProxy, Envoy, Traefik, the Ingress controllers of Kubernetes, API gateways and CDNs are all reverse proxies.</p>
<p>Here is the reason for our outage. When a proxy opens its own connection to your backend, the backend sees the proxy's IP as the source. The original address moves into a header: <code>X-Forwarded-For: client, proxy1, proxy2</code>. The original scheme travels in <code>X-Forwarded-Proto</code>.</p>
<p>Before you rush to read the client's IP from there, remember that a header is just text, and anyone can send a fake one. Trust it only when it was written by your own proxies. An IP allowlist that is based on a header anyone can forge isn't an allowlist at all.</p>`,
        he: `<p>כל proxy עומד באמצע. השאלה המועילה היא את מי הוא מייצג.</p>
<p><strong>Forward proxy</strong> מייצג את <em>הקליינטים</em>. בהרבה חברות כל התעבורה היוצאת עוברת דרך אחד כזה, כמו Squid או Zscaler, שמסנן אותה ושומר לוג. השרתים בחוץ רואים את ה-IP של ה-proxy ולא את שלך. כלי שורת הפקודה שלך לומדים עליו ממשתנה סביבה, <code>HTTPS_PROXY=http://proxy:3128</code>, ו-<code>NO_PROXY=.internal,10.0.0.0/8</code> מפרט לאן לפנות ישירות. אם משהו עובד בדפדפן במשרד ונכשל ב-script, המשתנים האלה הם חשוד ראשון טוב.</p>
<p><strong>Reverse proxy</strong> מייצג את <em>השרתים</em>. הקליינט לא יודע שהוא קיים, ובטוח שהוא <em>השרת</em> עצמו. מאחורי הקלעים הוא עושה TLS termination, מנתב, מחלק עומס, דוחס, שומר ב-cache, מגביל קצב ומסתיר איך המערכת שלך בנויה. רשימת המוצרים ארוכה: nginx, HAProxy, Envoy, Traefik, ה-Ingress controllers של Kubernetes, וגם API gateways ו-CDNs, הם כולם reverse proxies.</p>
<p>והנה הסיבה לתקלה שלנו. כש-proxy פותח חיבור משלו ל-backend, ה-backend רואה את ה-IP של ה-proxy בתור המקור. הכתובת המקורית עוברת ל-header: <code>X-Forwarded-For: client, proxy1, proxy2</code>. ה-scheme המקורי עובר ב-<code>X-Forwarded-Proto</code>.</p>
<p>לפני שאתה רץ לקרוא משם את ה-IP של הקליינט, זכור ש-header הוא סתם טקסט, וכל אחד יכול לשלוח אחד מזויף. סמוך עליו רק כשה-proxies שלך כתבו אותו. allowlist של IPs שמבוסס על header שאפשר לזייף הוא בכלל לא allowlist.</p>`
      }
    },
    {
      h: { en: "A real reverse proxy in 20 lines", he: "reverse proxy אמיתי ב-20 שורות" },
      body: {
        en: `<p>Let's see one. This nginx configuration accepts HTTPS, splits the requests between two servers and passes them on. Before you read the explanation, try to find where each of these three things happens:</p>
<pre>upstream app {
    least_conn;
    server 10.0.2.11:8080;
    server 10.0.2.12:8080;
    keepalive 32;                      # reuse upstream connections
}
server {
    listen 443 ssl;
    server_name api.example.com;
    ssl_certificate     /etc/ssl/api.crt;
    ssl_certificate_key /etc/ssl/api.key;
    location / {
        proxy_pass http://app;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 30s;
    }
}</pre>
<p>The <code>upstream</code> block is the list of servers, with least-connections balancing. The <code>server</code> block listens on 443 and holds the certificate. The <code>location</code> block does the forwarding.</p>
<p>A few of these lines are easy to forget. <code>keepalive 32</code> keeps connections to the backends open so that they can be reused, and <code>proxy_http_version 1.1</code> with the empty <code>Connection</code> header serve the same goal. <code>Host $host</code> tells the backend which name the client asked for. <code>X-Forwarded-For</code> carries the client's IP, the one that was missing in our story. And <code>proxy_read_timeout 30s</code> decides how long to wait for a slow backend before the client gets a 504.</p>
<p><strong>Envoy</strong> does the same work with a different philosophy. Nobody edits a file: a control plane sends it configuration through an API (xDS) while it's running. HTTP/2, gRPC, retries, circuit breaking, outlier detection and rich metrics are all built in, and it serves as the data plane of Istio and of many API gateways.</p>
<p>The rule of thumb: nginx for an edge that changes rarely and that you configure by hand, Envoy when a control plane manages hundreds of services. Both sit close to your servers, though. What about users who are far away?</p>`,
        he: `<p>בוא נראה אחד כזה. ההגדרה הזו של nginx מקבלת HTTPS, מחלקת את הבקשות בין שני שרתים ומעבירה אותן הלאה. לפני שאתה קורא את ההסבר, נסה למצוא איפה קורה כל אחד משלושת הדברים:</p>
<pre>upstream app {
    least_conn;
    server 10.0.2.11:8080;
    server 10.0.2.12:8080;
    keepalive 32;                      # reuse upstream connections
}
server {
    listen 443 ssl;
    server_name api.example.com;
    ssl_certificate     /etc/ssl/api.crt;
    ssl_certificate_key /etc/ssl/api.key;
    location / {
        proxy_pass http://app;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 30s;
    }
}</pre>
<p>הבלוק <code>upstream</code> הוא רשימת השרתים, עם חלוקה לפי least connections. הבלוק <code>server</code> מאזין על 443 ומחזיק את התעודה. הבלוק <code>location</code> מעביר את הבקשות הלאה.</p>
<p>כמה מהשורות האלה קל לשכוח. <code>keepalive 32</code> משאיר חיבורים פתוחים ל-backends כדי למחזר אותם, ו-<code>proxy_http_version 1.1</code> יחד עם header ריק של <code>Connection</code> משרתים את אותה מטרה. <code>Host $host</code> אומר ל-backend איזה שם הקליינט ביקש. <code>X-Forwarded-For</code> נושא את ה-IP של הקליינט, זה שהיה חסר בסיפור שלנו. ו-<code>proxy_read_timeout 30s</code> קובע כמה זמן לחכות ל-backend איטי לפני שהקליינט מקבל 504.</p>
<p><strong>Envoy</strong> עושה את אותה עבודה בפילוסופיה אחרת. אף אחד לא עורך קובץ: control plane שולח לו הגדרות דרך API (xDS) בזמן שהוא רץ. HTTP/2, gRPC, retries, circuit breaking, outlier detection ומטריקות עשירות מובנים בו, והוא משמש כ-data plane של Istio ושל הרבה API gateways.</p>
<p>כלל האצבע: nginx ל-edge שמשתנה לעיתים רחוקות ושמגדירים ביד, Envoy כש-control plane מנהל מאות שירותים. אבל שניהם יושבים קרוב לשרתים שלך. מה עם משתמשים שנמצאים רחוק?</p>`
      }
    },
    {
      h: { en: "Bringing the content closer: CDNs", he: "לקרב את התוכן: CDN" },
      body: {
        en: `<p>Your server is in Virginia, and a user in Haifa opens the site. Each round trip takes about 130 ms, and no optimization of your code will change that, because it's distance. The solution is to answer from somewhere closer.</p>
<p>A CDN, such as CloudFront, Cloudflare, Fastly or Akamai, is a fleet of reverse proxies in hundreds of <strong>edge locations (PoPs)</strong>. The user in Haifa now reaches the PoP in Tel Aviv, about 5 ms away. If the file is already there (a <strong>cache hit</strong>), your server, which is called the origin, isn't touched at all. If not (a miss), the edge brings it from the origin, keeps a copy and serves it.</p>
<p>How does the edge know what it may keep, and for how long? Your origin tells it, through headers. This table is worth returning to:</p>
<table>
<tr><th>Header</th><th>Meaning</th></tr>
<tr><td><code>Cache-Control: public, max-age=31536000, immutable</code></td><td>Cache for a year - for fingerprinted assets like <code>app.3f9a1c.js</code></td></tr>
<tr><td><code>Cache-Control: public, max-age=60, s-maxage=300</code></td><td>Browsers 60 s, shared caches (CDN) 5 min</td></tr>
<tr><td><code>Cache-Control: no-cache</code></td><td>May store, but must revalidate every time (not "don't cache"!)</td></tr>
<tr><td><code>Cache-Control: no-store</code> / <code>private</code></td><td>Never store / only the browser may store - for personal data</td></tr>
<tr><td><code>ETag</code> + <code>If-None-Match</code></td><td>Revalidation: unchanged, so the server answers 304 with no body</td></tr>
<tr><td><code>Vary: Accept-Encoding</code></td><td>Cache separate copies per header value</td></tr>
</table>
<p>The first two rows cover most cases. A file with a fingerprint in its name can be cached for a year, because a new version gets a new name. An ordinary page gets a short time in the browser and a slightly longer one in the CDN. The third row is the famous trap: <code>no-cache</code> doesn't mean "don't store". It means "store it, but ask me every time before you use it". And when the answer is "nothing changed", the server returns a 304 with no body, which is cheap.</p>
<blockquote>⚠️ Never let a CDN cache a response that contains <code>Set-Cookie</code> or a user's data. The infamous incidents in which user A sees the account page of user B are mistakes in the cache key. Mark personal responses <code>private, no-store</code>.</blockquote>`,
        he: `<p>השרת שלך בווירג'יניה, ומשתמשת בחיפה פותחת את האתר. כל round trip לוקח בערך 130 ms, ושום אופטימיזציה בקוד לא תשנה את זה, כי זה מרחק. הפתרון הוא לענות ממקום קרוב יותר.</p>
<p>CDN, כמו CloudFront, Cloudflare, Fastly או Akamai, הוא צי של reverse proxies במאות <strong>edge locations (PoPs)</strong>. המשתמשת בחיפה מגיעה עכשיו ל-PoP בתל אביב, במרחק של כ-5 ms. אם הקובץ כבר שם (<strong>cache hit</strong>), השרת שלך, שנקרא ה-origin, לא מרגיש כלום. אם לא (miss), ה-edge מביא אותו מה-origin, שומר עותק ומגיש.</p>
<p>איך ה-edge יודע מה מותר לו לשמור, ולכמה זמן? ה-origin שלך אומר לו, דרך headers. לטבלה הזו כדאי לחזור:</p>
<table>
<tr><th>Header</th><th>משמעות</th></tr>
<tr><td><code>Cache-Control: public, max-age=31536000, immutable</code></td><td>cache לשנה - ל-assets עם fingerprint כמו <code>app.3f9a1c.js</code></td></tr>
<tr><td><code>Cache-Control: public, max-age=60, s-maxage=300</code></td><td>דפדפנים 60 שניות, caches משותפים (CDN) 5 דקות</td></tr>
<tr><td><code>Cache-Control: no-cache</code></td><td>מותר לשמור, אבל חייבים לעשות revalidate כל פעם (זה לא "אל תשמור"!)</td></tr>
<tr><td><code>Cache-Control: no-store</code> / <code>private</code></td><td>לעולם לא לשמור / רק הדפדפן רשאי לשמור - למידע אישי</td></tr>
<tr><td><code>ETag</code> + <code>If-None-Match</code></td><td>Revalidation: לא השתנה, אז השרת עונה 304 בלי body</td></tr>
<tr><td><code>Vary: Accept-Encoding</code></td><td>לשמור עותק נפרד לכל ערך של ה-header</td></tr>
</table>
<p>שתי השורות הראשונות מכסות את רוב המקרים. קובץ עם fingerprint בשם אפשר לשמור לשנה, כי גרסה חדשה מקבלת שם חדש. דף רגיל מקבל זמן קצר בדפדפן וקצת יותר ב-CDN. השורה השלישית היא המלכודת המפורסמת: <code>no-cache</code> לא אומר "אל תשמור". הוא אומר "שמור, אבל שאל אותי בכל פעם לפני שאתה משתמש". וכשהתשובה היא "שום דבר לא השתנה", השרת מחזיר 304 בלי body, וזה זול.</p>
<blockquote>⚠️ לעולם אל תיתן ל-CDN לשמור תשובה שיש בה <code>Set-Cookie</code> או מידע של משתמש. התקלות המפורסמות שבהן משתמש A רואה את עמוד החשבון של משתמש B הן טעויות ב-cache key. סמן תשובות אישיות כ-<code>private, no-store</code>.</blockquote>`
      }
    },
    {
      h: { en: "Saying no at the door, and fixing our rate limit", he: "להגיד לא כבר בדלת, ולתקן את ה-rate limit" },
      body: {
        en: `<p>If the edge is the first to see a request, it's also the best place to refuse one. A bad request that is stopped there never crosses the ocean and never wakes up a Pod.</p>
<p>Most limiters work like a <strong>token bucket</strong>. The bucket holds up to N tokens, and R new ones drop in every second. Each request takes one token out. A quiet client can therefore send a short burst, but on average can't go faster than R. When the bucket is empty, the answer is <code>429 Too Many Requests</code> with a <code>Retry-After</code> header. In nginx it looks like this. Which line is R, and which is N?</p>
<pre>limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
location /api/ {
    limit_req zone=api burst=20 nodelay;
    limit_req_status 429;
}</pre>
<p><code>rate=10r/s</code> is the refill and <code>burst=20</code> plays the role of the bucket's size. <code>nodelay</code> serves the burst immediately and doesn't make it wait in line.</p>
<p>Now look at the first line again: <code>$binary_remote_addr</code> is the key, the answer to "a bucket for whom?". That was our bug. Behind a proxy, all customers shared one address, and so they shared one bucket. The first fix is to take the real client IP from the header that our own proxy wrote. A better one is to choose a better key. Even with correct IPs, a whole office behind one NAT looks like a single user, so a limit per API key or user ID is fairer.</p>
<p>When many edge nodes each keep their own count, the total is only approximate, and that's fine. A limiter also isn't alone at the door: a <strong>WAF</strong> recognizes known attack patterns, and the CDN absorbs large DDoS floods.</p>
<blockquote>💡 A good division of labour: cheap and coarse limits at the CDN or WAF, such as 2,000 requests in 5 minutes per IP on /login, and exact business limits (the quota of each plan) in the API gateway, which knows who the customer is.</blockquote>
<p>What to remember: a forward proxy speaks for the clients and a reverse proxy for the servers, a CDN is a reverse proxy close to the user, and anything that counts by IP must first know whose IP it sees. To continue to the box that knows the customer, go to <a href="#/lesson/arch-api-gateway">API gateways</a>. To go deeper into who may enter at all, continue to <a href="#/lesson/net-firewalls">firewalls</a>.</p>`,
        he: `<p>אם ה-edge הוא הראשון שרואה בקשה, הוא גם המקום הטוב ביותר לסרב לה. בקשה רעה שנעצרת שם לא חוצה את האוקיינוס ולא מעירה Pod.</p>
<p>רוב ה-limiters עובדים כמו <strong>token bucket</strong>. בדלי יש עד N טוקנים, ובכל שנייה נופלים לתוכו R חדשים. כל בקשה מוציאה טוקן אחד. לכן קליינט שקט יכול לשלוח burst קצר, אבל בממוצע לא יכול לעבור את הקצב R. כשהדלי ריק, התשובה היא <code>429 Too Many Requests</code> עם header של <code>Retry-After</code>. ב-nginx זה נראה כך. איזה חלק הוא R ואיזה הוא N?</p>
<pre>limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
location /api/ {
    limit_req zone=api burst=20 nodelay;
    limit_req_status 429;
}</pre>
<p><code>rate=10r/s</code> הוא קצב המילוי, ו-<code>burst=20</code> ממלא את התפקיד של גודל הדלי. <code>nodelay</code> מגיש את ה-burst מיד ולא מעמיד אותו בתור.</p>
<p>עכשיו הסתכל שוב על השורה הראשונה: <code>$binary_remote_addr</code> הוא המפתח, התשובה לשאלה "דלי בשביל מי?". זה היה הבאג שלנו. מאחורי proxy, כל הלקוחות חלקו כתובת אחת, ולכן חלקו דלי אחד. התיקון הראשון הוא לקחת את ה-IP האמיתי של הקליינט מה-header שה-proxy שלנו כתב. תיקון טוב יותר הוא לבחור מפתח טוב יותר. גם כשה-IPs נכונים, משרד שלם מאחורי NAT אחד נראה כמו משתמש אחד, ולכן הגבלה לפי API key או user ID הוגנת יותר.</p>
<p>כשהרבה edge nodes סופרים כל אחד לעצמו, הסכום הוא רק מקורב, וזה בסדר. ה-limiter גם לא לבד בדלת: <strong>WAF</strong> מזהה דפוסי תקיפה מוכרים, וה-CDN סופג הצפות DDoS גדולות.</p>
<blockquote>💡 חלוקת עבודה טובה: הגבלות זולות וגסות ב-CDN או ב-WAF, למשל 2,000 בקשות ב-5 דקות לכל IP על <code>/login</code>, והגבלות עסקיות מדויקות (ה-quota של כל תוכנית) ב-API gateway, שיודע מי הלקוח.</blockquote>
<p>מה לזכור: forward proxy מדבר בשם הקליינטים ו-reverse proxy בשם השרתים, CDN הוא reverse proxy שקרוב למשתמש, וכל דבר שסופר לפי IP צריך קודם לדעת של מי ה-IP שהוא רואה. כדי להמשיך אל הקופסה שמכירה את הלקוח, עבור אל <a href="#/lesson/arch-api-gateway">API gateways</a>. כדי להעמיק בשאלה מי בכלל רשאי להיכנס, המשך אל <a href="#/lesson/net-firewalls">firewalls</a>.</p>`
      }
    }
  ],
  diagram: `  Forward proxy:   [laptops] -> [corp proxy] -> Internet -> sites
                                (sites see proxy IP)

  Reverse proxy / CDN:
  user(Haifa) -> [CDN edge TLV] --hit--> response (5 ms)
                       |
                      miss
                       v
                 [origin: nginx/ALB, us-east-1] -> [app pods]
                 (130 ms, then cached at edge per Cache-Control)`,
  handsOn: [
    { cmd: "curl -sI https://www.cloudflare.com | grep -iE 'cache-control|age|cf-cache-status|etag|vary'", what: { en: "Inspect real cache headers; Age shows how long the object sat in the edge cache, cf-cache-status shows HIT/MISS.", he: "לבדוק cache headers אמיתיים; Age מראה כמה זמן האובייקט יושב ב-cache של ה-edge, ו-cf-cache-status מראה HIT/MISS." } },
    { cmd: "curl -sI https://example.com -H 'If-None-Match: \"PASTE_ETAG_HERE\"'", what: { en: "Revalidate with an ETag you got earlier and watch for a 304 Not Modified with no body.", he: "לעשות revalidate עם ETag שקיבלת קודם ולראות 304 Not Modified בלי body." } },
    { cmd: "HTTPS_PROXY=http://localhost:3128 curl -v https://example.com", what: { en: "Send a request through a forward proxy (e.g. a local Squid) and see the CONNECT tunnel in the verbose output.", he: "לשלוח בקשה דרך forward proxy (למשל Squid מקומי) ולראות את ה-CONNECT tunnel בפלט ה-verbose." } },
    { cmd: "for i in $(seq 1 30); do curl -s -o /dev/null -w '%{http_code} ' https://your-api/api/ping; done", what: { en: "Fire 30 quick requests at a rate-limited endpoint and watch 200s turn into 429s.", he: "לירות 30 בקשות מהירות על endpoint עם rate limit ולראות את ה-200 הופכים ל-429." } }
  ],
  mnemonic: {
    en: "\"Forward hides the client, Reverse hides the server.\" And for caching: \"no-cache means CHECK, no-store means NEVER.\"",
    he: "\"Forward מסתיר את הקליינט, Reverse מסתיר את השרת.\" ול-caching: \"no-cache אומר לבדוק, no-store אומר אף פעם.\""
  },
  pitfalls: [
    { en: "Trusting X-Forwarded-For from anyone - attackers spoof it to bypass IP allowlists and rate limits. Only accept it from your own proxy hops.", he: "לסמוך על X-Forwarded-For מכל אחד - תוקפים מזייפים אותו כדי לעקוף allowlists ו-rate limits. לקבל אותו רק מה-proxies שלך." },
    { en: "Thinking no-cache means 'don't cache'. It means 'revalidate'. Use no-store for sensitive responses.", he: "לחשוב ש-no-cache אומר 'אל תשמור'. הוא אומר 'תעשה revalidate'. ל-תשובות רגישות משתמשים ב-no-store." },
    { en: "Long max-age on non-fingerprinted files (index.html, app.js) - after a deploy, users get stale code for days. Fingerprint asset names, keep HTML short-lived.", he: "max-age ארוך על קבצים בלי fingerprint (index.html, app.js) - אחרי deploy משתמשים מקבלים קוד ישן לימים. תן ל-assets שמות עם fingerprint, ול-HTML זמן חיים קצר." },
    { en: "Rate limiting only by IP: corporate NATs and mobile carriers put thousands of users behind one IP.", he: "Rate limiting רק לפי IP: NATs ארגוניים וספקים סלולריים שמים אלפי משתמשים מאחורי IP אחד." }
  ],
  interview: [
    {
      q: { en: "How would you deploy a new frontend version so no user gets stale JS from the CDN?", he: "איך תעשה deploy לגרסת frontend חדשה כך שאף משתמש לא יקבל JS ישן מה-CDN?" },
      a: { en: "Content-hash every asset filename (app.3f9a1c.js) and serve them with max-age=1y, immutable. Serve index.html with a short max-age or no-cache so it revalidates. Upload new assets first, then the new index.html; old assets stay for users mid-session. Invalidate only index.html if needed.", he: "לתת לכל asset שם עם hash של התוכן (app.3f9a1c.js) ולהגיש עם max-age=1y, immutable. להגיש את index.html עם max-age קצר או no-cache כדי שיעשה revalidate. להעלות קודם את ה-assets החדשים ואז את index.html החדש; ה-assets הישנים נשארים למשתמשים שבאמצע session. אם צריך, invalidation רק ל-index.html." }
    },
    {
      q: { en: "What's the difference between a reverse proxy and an API gateway?", he: "מה ההבדל בין reverse proxy ל-API gateway?" },
      a: { en: "An API gateway is a reverse proxy with API-specific features: authentication (JWT/API keys), per-consumer quotas, request transformation, versioning and a developer portal. Under the hood many gateways are nginx or Envoy with plugins.", he: "API gateway הוא reverse proxy עם פיצ'רים ספציפיים ל-APIs: authentication (JWT/API keys), quotas לכל צרכן, טרנספורמציה של בקשות, ניהול גרסאות ו-developer portal. מתחת למכסה הרבה gateways הם nginx או Envoy עם plugins." }
    }
  ],
  quiz: [
    {
      q: { en: "Which header lets browsers keep a response but forces them to check with the server before reusing it?", he: "איזה header מאפשר לדפדפן לשמור תשובה אבל מחייב אותו לבדוק מול השרת לפני שימוש חוזר?" },
      options: [
        { en: "Cache-Control: no-store", he: "Cache-Control: no-store" },
        { en: "Cache-Control: immutable", he: "Cache-Control: immutable" },
        { en: "Cache-Control: no-cache", he: "Cache-Control: no-cache" },
        { en: "Cache-Control: private", he: "Cache-Control: private" }
      ],
      answer: 2,
      explain: { en: "no-cache = store but always revalidate. no-store forbids storing; private only restricts storage to the browser; immutable says never revalidate.", he: "no-cache = לשמור אבל תמיד לעשות revalidate. no-store אוסר לשמור; private רק מגביל את השמירה לדפדפן; immutable אומר לא לעשות revalidate אף פעם." }
    },
    {
      q: { en: "Your corporate laptop reaches the Internet through a Zscaler/Squid box. That box is a...", he: "הלפטופ בעבודה יוצא לאינטרנט דרך Zscaler/Squid. הרכיב הזה הוא..." },
      options: [
        { en: "Forward proxy", he: "Forward proxy" },
        { en: "Reverse proxy", he: "Reverse proxy" },
        { en: "CDN edge", he: "CDN edge" },
        { en: "Load balancer", he: "Load balancer" }
      ],
      answer: 0,
      explain: { en: "It acts on behalf of clients going out. Reverse proxies, CDNs and LBs act on behalf of servers receiving traffic.", he: "הוא פועל בשם הקליינטים שיוצאים החוצה. Reverse proxies, CDNs ו-LBs פועלים בשם שרתים שמקבלים תעבורה." }
    },
    {
      q: { en: "Users report seeing other users' dashboards after you put the app behind a CDN. Most likely cause?", he: "משתמשים מדווחים שהם רואים דשבורדים של משתמשים אחרים אחרי שהכנסת את האפליקציה מאחורי CDN. מה הסיבה הכי סבירה?" },
      options: [
        { en: "The TLS certificate is shared across users", he: "תעודת ה-TLS משותפת לכל המשתמשים" },
        { en: "Personalized responses were cached because they lacked private/no-store", he: "תשובות אישיות נשמרו ב-cache כי חסר להן private/no-store" },
        { en: "The CDN uses round robin", he: "ה-CDN משתמש ב-round robin" },
        { en: "Anycast routed users to the wrong country", he: "Anycast ניתב משתמשים למדינה הלא נכונה" }
      ],
      answer: 1,
      explain: { en: "The cache key (URL) was the same for everyone, so the first user's page got cached and served to others. Mark personalized content private/no-store or vary the cache key properly.", he: "ה-cache key (ה-URL) היה זהה לכולם, אז העמוד של המשתמש הראשון נשמר והוגש לאחרים. מסמנים תוכן אישי כ-private/no-store או מגדירים cache key נכון." }
    }
  ],
  related: ["net-load-balancing", "net-http-tls", "arch-api-gateway", "net-firewalls"]
});

window.INFRA.lessons.push({
  id: "net-vpc",
  track: "networking",
  order: 7,
  icon: "🏘️",
  level: 2,
  minutes: 17,
  title: { en: "VPC: your private network in the cloud", he: "VPC: הרשת הפרטית שלך בענן" },
  tldr: {
    en: "A VPC is your own isolated network; a subnet is 'public' only because its route table sends 0.0.0.0/0 to an Internet Gateway, while private subnets go out through a NAT Gateway (which quietly costs real money).",
    he: "VPC זו רשת מבודדת משלך; subnet הוא 'ציבורי' רק כי ה-route table שלו שולח את 0.0.0.0/0 ל-Internet Gateway, ו-subnets פרטיים יוצאים דרך NAT Gateway (שבשקט עולה כסף אמיתי)."
  },
  intro: {
    en: `<p>The monthly cloud bill arrives, and finance asks about one line: "What is NatGateway, and why is it more expensive than the database?" Nobody on the team remembers choosing it. It was created together with the network, on the first day, by a template.</p>
<p>A VPC is like that. You define it once, it works quietly, and most people never look at it again, until there is a bill, a security review or a second VPC to connect. In this lesson we'll see what really makes a subnet public or private, follow the traffic that creates that line in the bill, and learn how networks are connected to each other. In the end you'll have a good answer for finance.</p>`,
    he: `<p>החשבון החודשי של הענן מגיע, ובמחלקת הכספים שואלים על שורה אחת: "מה זה NatGateway, ולמה זה יותר יקר מהדאטהבייס?" אף אחד בצוות לא זוכר שבחר בו. הוא נוצר יחד עם הרשת, ביום הראשון, מתוך template.</p>
<p>כזה הוא VPC. מגדירים אותו פעם אחת, הוא עובד בשקט, ורוב האנשים לא מסתכלים עליו שוב, עד שמגיע חשבון, סקירת אבטחה או VPC שני שצריך לחבר. בשיעור הזה נראה מה באמת הופך subnet לציבורי או לפרטי, נעקוב אחרי התעבורה שיוצרת את השורה הזו בחשבון, ונלמד איך מחברים רשתות זו לזו. בסוף תהיה לך תשובה טובה למחלקת הכספים.</p>`
  },
  analogy: {
    en: "A VPC is a gated neighborhood. Subnets are streets; route tables are the street signs. The Internet Gateway is the main gate - houses on 'public streets' have a direct path to it. Houses on private streets can send mail out only through the neighborhood post office (NAT Gateway), which hides their address and charges per letter. Peering is a private road to the next neighborhood; a Transit Gateway is the regional highway interchange.",
    he: "VPC זו שכונה סגורה עם שער. Subnets הם רחובות; route tables הם השלטים. ה-Internet Gateway הוא השער הראשי - לבתים ב'רחובות ציבוריים' יש דרך ישירה אליו. בתים ברחובות פרטיים יכולים לשלוח דואר החוצה רק דרך הדואר השכונתי (NAT Gateway), שמסתיר את הכתובת שלהם וגובה על כל מכתב. Peering זו דרך פרטית לשכונה השכנה; Transit Gateway הוא מחלף הכבישים האזורי."
  },
  sections: [
    {
      h: { en: "What makes a subnet public? One line", he: "מה הופך subnet לציבורי? שורה אחת" },
      body: {
        en: `<p>A <strong>VPC</strong> is your own private network inside the cloud. AWS and GCP use this name, and Azure calls it a VNet. We'll use the AWS terms here. A VPC has a CIDR, for example <code>10.20.0.0/16</code>, and it's divided into <strong>subnets</strong>, each living in one Availability Zone.</p>
<p>People speak about "public subnets" and "private subnets" as if they were two products. They aren't, and there is no such checkbox. Every subnet is associated with a <strong>route table</strong>, a short list that says where to send each destination. Compare these two and find the only difference:</p>
<pre>Public subnet route table          Private subnet route table
10.20.0.0/16  local                10.20.0.0/16  local
0.0.0.0/0     igw-0abc             0.0.0.0/0     nat-0def   (NAT GW in public-a)</pre>
<p>It's the second line, the default route. In the public table, everything that isn't local goes to an <strong>Internet Gateway (IGW)</strong>. The IGW is free, scales by itself and translates 1:1 between the public IP of an instance and its private one. In the private table there is no route to it. So nothing on the Internet can start a connection inward, no matter what the Security Group says.</p>
<p>Now look at the first line, which appears in both. The <code>local</code> route is created automatically and can't be removed, so by default every subnet in the VPC can reach every other one. If you want separation <em>inside</em> the VPC, routing won't give it to you. That's the job of Security Groups and NACLs.</p>
<p>One question is left open. If a private machine has no route to the Internet Gateway, how does it download a Docker image?</p>`,
        he: `<p><strong>VPC</strong> הוא הרשת הפרטית שלך בתוך הענן. זה השם ב-AWS וב-GCP, וב-Azure קוראים לזה VNet. כאן נשתמש במונחים של AWS. ל-VPC יש CIDR, למשל <code>10.20.0.0/16</code>, והוא מחולק ל-<strong>subnets</strong>, שכל אחד מהם חי ב-Availability Zone אחד.</p>
<p>אנשים מדברים על "subnet ציבורי" ו-"subnet פרטי" כאילו אלה שני מוצרים. הם לא, ואין שום checkbox כזה. כל subnet משויך ל-<strong>route table</strong>, רשימה קצרה שאומרת לאן לשלוח כל יעד. השווה בין שתי אלה ומצא את ההבדל היחיד:</p>
<pre>Public subnet route table          Private subnet route table
10.20.0.0/16  local                10.20.0.0/16  local
0.0.0.0/0     igw-0abc             0.0.0.0/0     nat-0def   (NAT GW in public-a)</pre>
<p>ההבדל הוא בשורה השנייה, ה-default route. בטבלה הציבורית, כל מה שלא מקומי הולך אל <strong>Internet Gateway (IGW)</strong>. ה-IGW חינמי, מתרחב לבד, ומתרגם 1:1 בין ה-IP הציבורי של instance ל-IP הפרטי שלו. בטבלה הפרטית אין route אליו. לכן שום דבר באינטרנט לא יכול ליזום חיבור פנימה, לא משנה מה כתוב ב-Security Group.</p>
<p>עכשיו הסתכל על השורה הראשונה, שמופיעה בשתיהן. ה-route בשם <code>local</code> נוצר אוטומטית ואי אפשר למחוק אותו, ולכן כברירת מחדל כל subnet ב-VPC יכול להגיע לכל subnet אחר. אם אתה רוצה הפרדה <em>בתוך</em> ה-VPC, ה-routing לא ייתן לך אותה. זה התפקיד של Security Groups ו-NACLs.</p>
<p>נשארה שאלה פתוחה אחת. אם למכונה פרטית אין route ל-Internet Gateway, איך היא מורידה Docker image?</p>`
      }
    },
    {
      h: { en: "The line that finance asked about", he: "השורה ששאלו עליה במחלקת הכספים" },
      body: {
        en: `<p>Private machines don't need to be reached, but they do need to go out: to pull images, call Stripe or install packages. A <strong>NAT Gateway</strong> makes that possible. It sits in a public subnet, replaces the source IP of every outgoing packet with its own Elastic IP, and remembers the connection so that the reply finds its way back. Connections that start outside have no entry in that memory, so they can't get in.</p>
<p>It works so quietly that it's easy to forget you pay for it twice (approximate prices, AWS us-east-1). You pay for its existence: <strong>about $0.045 per hour, around $32 a month</strong> for each NAT Gateway. With one in every AZ for high availability, that's around $100 a month before a single byte. And you pay for what passes through it: <strong>about $0.045 per GB</strong>.</p>
<p>The second part is where bills explode. Suppose a service pulls 10 TB a month of images and S3 objects through the NAT. That adds $450. If the machine and the NAT are in different AZs, add about $0.01 per GB in each direction.</p>
<blockquote>⚠️ The #1 fix is <strong>VPC Gateway Endpoints for S3 and DynamoDB</strong>. They're free, and traffic to these services skips the NAT completely. Then add interface endpoints for ECR, and use VPC Flow Logs to find who talks the most through the NAT. Teams regularly discover that NAT is the most expensive networking line they have.</blockquote>
<p>There are alternatives as well. A NAT instance is cheaper, but you have to look after it. IPv6 with an egress-only IGW has no NAT charge. And sometimes the best answer is simply not to route the big flows through the NAT.</p>
<p>So one VPC can talk to the Internet. What happens when you have two, and they need to talk to each other?</p>`,
        he: `<p>אף אחד לא צריך להגיע למכונות פרטיות מבחוץ, אבל הן צריכות לצאת: למשוך images, לקרוא ל-Stripe או להתקין חבילות. <strong>NAT Gateway</strong> מאפשר את זה. הוא יושב ב-subnet ציבורי, מחליף את ה-IP של המקור בכל packet יוצא ב-Elastic IP שלו, וזוכר את החיבור כדי שהתשובה תמצא את הדרך חזרה. לחיבורים שמתחילים בחוץ אין רישום בזיכרון הזה, ולכן הם לא יכולים להיכנס.</p>
<p>הוא עובד כל כך בשקט שקל לשכוח שמשלמים עליו פעמיים (מחירים בערך, AWS us-east-1). משלמים על עצם הקיום שלו: <strong>כ-$0.045 לשעה, בערך $32 לחודש</strong> לכל NAT Gateway. עם אחד בכל AZ בשביל זמינות גבוהה, זה בערך $100 לחודש עוד לפני בייט אחד. ומשלמים על מה שעובר דרכו: <strong>כ-$0.045 לכל GB</strong>.</p>
<p>החלק השני הוא המקום שבו חשבונות מתפוצצים. נניח ששירות מושך 10 TB בחודש של images ואובייקטים מ-S3 דרך ה-NAT. זה מוסיף $450. אם המכונה וה-NAT נמצאים ב-AZs שונים, תוסיף עוד כ-$0.01 לכל GB בכל כיוון.</p>
<blockquote>⚠️ התיקון מספר 1 הוא <strong>VPC Gateway Endpoints ל-S3 ול-DynamoDB</strong>. הם בחינם, והתעבורה לשירותים האלה עוקפת את ה-NAT לגמרי. אחר כך הוסף interface endpoints ל-ECR, ובדוק ב-VPC Flow Logs מי מדבר הכי הרבה דרך ה-NAT. צוותים מגלים שוב ושוב שה-NAT הוא שורת ה-networking הכי יקרה שלהם.</blockquote>
<p>יש גם חלופות. NAT instance זול יותר, אבל אתה צריך לטפל בו. ל-IPv6 עם egress-only IGW אין חיוב על NAT. ולפעמים התשובה הטובה ביותר היא פשוט לא להעביר את הזרמים הגדולים דרך ה-NAT.</p>
<p>אז VPC אחד יכול לדבר עם האינטרנט. מה קורה כשיש לך שניים, והם צריכים לדבר ביניהם?</p>`
      }
    },
    {
      h: { en: "Connecting VPCs: a private road or an interchange", he: "לחבר VPCs: דרך פרטית או מחלף" },
      body: {
        en: `<p>The direct way is <strong>VPC peering</strong>, a private 1:1 link between two VPCs, even when they're in different accounts or regions. It has no hourly fee and no bandwidth bottleneck, and you pay only for data transfer. For two or three networks it's hard to beat.</p>
<p>Its limit appears when there are more. Peering is <strong>non-transitive</strong>: if A is connected to B and B to C, A still can't reach C through B. Every pair needs a link of its own. With 10 VPCs that means 45 peerings, and routes to maintain in every one of them.</p>
<p>At that point you want a central router. <strong>Transit Gateway</strong> is a regional hub: each VPC and each VPN attaches to it once, and the hub's route tables decide who may talk to whom. You can say, for example, "prod and dev both reach shared-services, but never each other". Azure has Virtual WAN and hub VNets for this, and GCP has NCC. The price is about $0.05 per hour for each attachment, plus about $0.02 per GB.</p>
<p>The rule of thumb: for 2-3 VPCs choose peering. If you have many VPCs, several accounts, links to on-prem or a need to inspect traffic in one place, choose a Transit Gateway. Either way, remember that networks with overlapping CIDRs can't be connected like this, so the choice of addresses comes back to meet you here.</p>`,
        he: `<p>הדרך הישירה היא <strong>VPC peering</strong>, חיבור פרטי 1:1 בין שני VPCs, גם כשהם ב-accounts או ב-regions שונים. אין לו תשלום שעתי ואין צוואר בקבוק של bandwidth, ומשלמים רק על data transfer. לשתיים או שלוש רשתות קשה למצוא משהו טוב יותר.</p>
<p>המגבלה מתגלה כשיש יותר. peering הוא <strong>לא טרנזיטיבי</strong>: אם A מחובר ל-B ו-B מחובר ל-C, עדיין A לא יכול להגיע ל-C דרך B. כל זוג צריך חיבור משלו. עם 10 VPCs אלה כבר 45 peerings, ו-routes שצריך לתחזק בכל אחד מהם.</p>
<p>בשלב הזה רוצים router מרכזי. <strong>Transit Gateway</strong> הוא hub אזורי: כל VPC וכל VPN מתחברים אליו פעם אחת, וה-route tables של ה-hub מחליטות מי רשאי לדבר עם מי. אפשר לומר, למשל, "prod ו-dev מגיעים שניהם ל-shared-services, אבל אף פעם לא אחד לשני". ב-Azure יש לזה את Virtual WAN ואת hub VNets, וב-GCP את NCC. המחיר הוא כ-$0.05 לשעה לכל attachment, ועוד כ-$0.02 לכל GB.</p>
<p>כלל האצבע: ל-2-3 VPCs בחר peering. אם יש לך הרבה VPCs, כמה accounts, חיבורים ל-on-prem או צורך לבדוק תעבורה במקום אחד, בחר Transit Gateway. בשני המקרים זכור שרשתות עם CIDRs חופפים אי אפשר לחבר כך, ובחירת הכתובות חוזרת לפגוש אותך כאן.</p>`
      }
    },
    {
      h: { en: "The office, private endpoints, and an answer for finance", he: "המשרד, private endpoints ותשובה למחלקת הכספים" },
      body: {
        en: `<p>Two kinds of connection are still missing. The first is to a place outside the cloud, such as an office or a data center. You can start with a <strong>Site-to-Site VPN</strong>: IPsec tunnels over the ordinary Internet. It's ready within an hour, gives up to 1.25 Gbps per standard tunnel on AWS, and its latency depends on the Internet's mood. Always configure both tunnels, because one of them will be down at some point.</p>
<p>When that isn't enough, you order a dedicated physical line: <strong>Direct Connect</strong> on AWS, ExpressRoute on Azure, Interconnect on GCP. You get a fast port (1 to 400 Gbps on AWS), predictable latency and a lower price per GB, and you wait weeks until it's installed. Many production setups keep the VPN as a backup path.</p>
<p>The second kind is to managed services. Your machine is in AWS, S3 is in AWS, so why go out through the NAT? <strong>Private endpoints</strong> keep this traffic inside, and there are two types:</p>
<ul>
<li>A <strong>gateway endpoint</strong> exists for S3 and DynamoDB. It's one more line in the route table, and it's free.</li>
<li>An <strong>interface endpoint (PrivateLink)</strong> is a network interface (ENI) with a private IP in your subnet. Behind it stands an AWS service such as ECR, SQS or Secrets Manager, or a <em>partner's</em> service. It works in one direction only, and even when the CIDRs overlap, because you see nothing but the endpoint's IP. It costs about $0.01 per hour per AZ, plus data.</li>
</ul>
<blockquote>💡 SaaS vendors such as Snowflake, MongoDB Atlas and Datadog offer PrivateLink. Your traffic to them never leaves the AWS backbone, and security reviews become much shorter.</blockquote>
<p>Now you can answer finance. The NAT Gateway is the way out for all our private machines, and we pay by the hour and by the GB. Most of those GB were images and files from S3, which never had to leave through it. We'll add a free gateway endpoint for S3, check the Flow Logs for what remains, and compare next month's bill.</p>
<p>What to remember: "public" is one route, NAT is a way out that charges per GB, peering doesn't pass traffic on, and endpoints are the shortcut. To decide who may actually connect inside the VPC, continue to <a href="#/lesson/net-firewalls">firewalls</a>. If you're choosing between types of endpoints, see <a href="#/lesson/net-service-vs-private-endpoint">service endpoint vs private endpoint</a>.</p>`,
        he: `<p>חסרים עוד שני סוגי חיבור. הראשון הוא למקום מחוץ לענן, כמו משרד או data center. אפשר להתחיל עם <strong>Site-to-Site VPN</strong>: tunnels של IPsec מעל האינטרנט הרגיל. הוא מוכן תוך שעה, נותן ב-AWS עד 1.25 Gbps לכל tunnel רגיל, וה-latency שלו תלוי במצב הרוח של האינטרנט. תמיד מגדירים את שני ה-tunnels, כי מתישהו אחד מהם ייפול.</p>
<p>כשזה לא מספיק, מזמינים קו פיזי ייעודי: <strong>Direct Connect</strong> ב-AWS, או ExpressRoute ב-Azure, או Interconnect ב-GCP. מקבלים port מהיר (ב-AWS בין 1 ל-400 Gbps) עם latency צפוי ומחיר נמוך יותר לכל GB, ומחכים שבועות עד שהוא מותקן. בפרודקשן משאירים הרבה פעמים את ה-VPN כמסלול גיבוי.</p>
<p>הסוג השני הוא לשירותים מנוהלים. המכונה שלך ב-AWS, וגם S3 ב-AWS, אז למה לצאת דרך ה-NAT? <strong>Private endpoints</strong> משאירים את התעבורה הזו בפנים, ויש שני סוגים:</p>
<ul>
<li>סוג אחד הוא <strong>gateway endpoint</strong>, שקיים ל-S3 ול-DynamoDB. זו עוד שורה ב-route table, והוא בחינם.</li>
<li>הסוג השני הוא <strong>interface endpoint (PrivateLink)</strong>, כרטיס רשת (ENI) עם IP פרטי ב-subnet שלך. מאחוריו עומד שירות של AWS כמו ECR, SQS או Secrets Manager, או שירות של <em>שותף</em>. הוא עובד בכיוון אחד בלבד, וגם כשה-CIDRs חופפים, כי אתה רואה רק את ה-IP של ה-endpoint. הוא עולה כ-$0.01 לשעה לכל AZ, ועוד דאטה.</li>
</ul>
<blockquote>💡 ספקי SaaS כמו Snowflake, MongoDB Atlas ו-Datadog מציעים PrivateLink. התעבורה שלך אליהם לא יוצאת מה-backbone של AWS, וסקירות האבטחה מתקצרות משמעותית.</blockquote>
<p>עכשיו אפשר לענות למחלקת הכספים. ה-NAT Gateway הוא היציאה החוצה של כל המכונות הפרטיות שלנו, ומשלמים עליו לפי שעה ולפי GB. רוב ה-GB האלה היו images וקבצים מ-S3, שבכלל לא היו צריכים לצאת דרכו. נוסיף gateway endpoint חינמי ל-S3, נבדוק ב-Flow Logs מה נשאר, ונשווה לחשבון של החודש הבא.</p>
<p>מה לזכור: "ציבורי" זה route אחד, NAT הוא יציאה שגובה לפי GB, ה-peering לא מעביר תעבורה הלאה, ו-endpoints הם קיצור הדרך. כדי להחליט מי באמת רשאי להתחבר בתוך ה-VPC, המשך אל <a href="#/lesson/net-firewalls">firewalls</a>. אם אתה מתלבט בין סוגי endpoints, ראה <a href="#/lesson/net-service-vs-private-endpoint">service endpoint מול private endpoint</a>.</p>`
      }
    }
  ],
  diagram: `                       Internet
                          |
                   [ Internet Gateway ]
  VPC 10.20.0.0/16        |
  +-----------------------+------------------------+
  | public-a 10.20.0.0/24 |  public-b 10.20.1.0/24 |
  |  [ALB]  [NAT GW]      |   [ALB]  [NAT GW]      |   rt: 0.0.0.0/0 -> igw
  |-----------|-----------+-----------|------------|
  | private-a 10.20.32.0/19 | private-b 10.20.64.0/19 |
  |  [app] [app]           |  [app] [db-replica]     |   rt: 0.0.0.0/0 -> nat
  |   \\__ S3 gateway endpoint (free, skips NAT)     |
  +-------------------------------------------------+
        |  Transit Gateway  |---- other VPCs
        |                   |---- VPN / Direct Connect -> office`,
  handsOn: [
    { cmd: "aws ec2 describe-route-tables --filters Name=vpc-id,Values=$VPC_ID --query 'RouteTables[].{id:RouteTableId,routes:Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId]}'", what: { en: "List route tables and see which ones point 0.0.0.0/0 at an igw (public) vs a nat (private).", he: "לרשום route tables ולראות מי מפנה את 0.0.0.0/0 ל-igw (ציבורי) ומי ל-nat (פרטי)." } },
    { cmd: "curl -s https://checkip.amazonaws.com", what: { en: "From a private instance: prints the NAT Gateway's Elastic IP - the address the outside world sees.", he: "מ-instance פרטי: מדפיס את ה-Elastic IP של ה-NAT Gateway - הכתובת שהעולם החיצוני רואה." } },
    { cmd: "aws ec2 create-vpc-endpoint --vpc-id $VPC_ID --service-name com.amazonaws.us-east-1.s3 --route-table-ids $PRIVATE_RT", what: { en: "Create a free S3 gateway endpoint so S3 traffic stops paying NAT processing fees.", he: "ליצור S3 gateway endpoint חינמי כדי שתעבורת S3 תפסיק לשלם עמלות עיבוד של NAT." } },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/NATGateway --metric-name BytesOutToDestination --dimensions Name=NatGatewayId,Value=$NAT_ID --start-time 2026-11-01T00:00:00Z --end-time 2026-11-12T00:00:00Z --period 86400 --statistics Sum", what: { en: "See how many bytes per day flow through a NAT Gateway - multiply by $0.045/GB to see the bill coming.", he: "לראות כמה בייטים ביום עוברים דרך NAT Gateway - להכפיל ב-$0.045 ל-GB ולראות את החשבון שמגיע." } }
  ],
  mnemonic: {
    en: "\"Public has a gate, private has a post office\": IGW for public subnets, NAT for private ones. And \"Peering doesn't pass the parcel\" - it's non-transitive.",
    he: "\"לציבורי יש שער, לפרטי יש סניף דואר\": IGW ל-subnets ציבוריים, NAT לפרטיים. ו-\"Peering לא מעביר חבילות הלאה\" - הוא לא טרנזיטיבי."
  },
  pitfalls: [
    { en: "Routing S3/ECR traffic through the NAT Gateway and paying per GB for it - add gateway/interface endpoints.", he: "להעביר תעבורת S3/ECR דרך ה-NAT Gateway ולשלם עליה לפי GB - תוסיף gateway/interface endpoints." },
    { en: "A single NAT Gateway for all AZs: if its AZ fails, every private subnet loses outbound access (and you pay cross-AZ fees meanwhile).", he: "NAT Gateway אחד לכל ה-AZs: אם ה-AZ שלו נופל, כל ה-subnets הפרטיים מאבדים גישה החוצה (ובינתיים משלמים על cross-AZ)." },
    { en: "Expecting VPC peering to be transitive (A-B-C) - it isn't; use Transit Gateway for hub-and-spoke.", he: "לצפות ש-VPC peering יהיה טרנזיטיבי (A-B-C) - הוא לא; ל-hub-and-spoke משתמשים ב-Transit Gateway." },
    { en: "Putting databases in public subnets 'temporarily' with a public IP. Temporary infrastructure is the most permanent kind.", he: "לשים דאטהבייסים ב-subnets ציבוריים 'זמנית' עם IP ציבורי. תשתית זמנית היא הכי קבועה שיש." }
  ],
  interview: [
    {
      q: { en: "What makes a subnet public?", he: "מה הופך subnet לציבורי?" },
      a: { en: "Its route table has a route for 0.0.0.0/0 (or ::/0) to an Internet Gateway. Instances additionally need a public or Elastic IP and permissive Security Groups to be reachable. There's no 'public' checkbox on the subnet itself - the auto-assign public IP setting is a convenience, not what makes it public.", he: "ל-route table שלו יש route ל-0.0.0.0/0 (או ::/0) שמפנה ל-Internet Gateway. בנוסף, instances צריכים IP ציבורי או Elastic IP ו-Security Groups מתירים כדי שיהיה אפשר להגיע אליהם. אין צ'קבוקס 'ציבורי' על ה-subnet עצמו - ההגדרה של auto-assign public IP היא נוחות, לא מה שהופך אותו לציבורי." }
    },
    {
      q: { en: "Your NAT Gateway bill doubled. How do you investigate and reduce it?", he: "החשבון של ה-NAT Gateway הוכפל. איך תחקור ותוריד אותו?" },
      a: { en: "Enable VPC Flow Logs and aggregate bytes by source ENI and destination to find top talkers. Typical culprits: S3, ECR image pulls, CloudWatch/logging agents, cross-AZ paths. Fix with S3/DynamoDB gateway endpoints, interface endpoints for ECR and other AWS APIs, image caching, and one NAT per AZ with AZ-local routing.", he: "להפעיל VPC Flow Logs ולסכם bytes לפי ENI מקור ויעד כדי למצוא את מי שמדבר הכי הרבה. החשודים הרגילים: S3, משיכת images מ-ECR, סוכני CloudWatch/logging, מסלולים בין AZs. מתקנים עם gateway endpoints ל-S3/DynamoDB, interface endpoints ל-ECR ול-APIs אחרים של AWS, caching של images, ו-NAT לכל AZ עם routing מקומי ל-AZ." }
    }
  ],
  quiz: [
    {
      q: { en: "An EC2 instance in a private subnet needs to download packages from the Internet. What does its route table need?", he: "instance ב-subnet פרטי צריך להוריד חבילות מהאינטרנט. מה צריך להיות ב-route table שלו?" },
      options: [
        { en: "0.0.0.0/0 to the Internet Gateway", he: "0.0.0.0/0 ל-Internet Gateway" },
        { en: "0.0.0.0/0 to a NAT Gateway in a public subnet", he: "0.0.0.0/0 ל-NAT Gateway ב-subnet ציבורי" },
        { en: "Nothing - the local route covers it", he: "כלום - ה-route ה-local מכסה את זה" },
        { en: "A VPC peering connection to a public VPC", he: "חיבור VPC peering ל-VPC ציבורי" }
      ],
      answer: 1,
      explain: { en: "Routing to the IGW directly would make it a public subnet (and needs a public IP). The local route only covers the VPC CIDR. Peering doesn't provide Internet access.", he: "ניתוב ישיר ל-IGW היה הופך אותו ל-subnet ציבורי (וצריך IP ציבורי). ה-route ה-local מכסה רק את ה-CIDR של ה-VPC. Peering לא נותן גישה לאינטרנט." }
    },
    {
      q: { en: "VPC A peers with B, and B peers with C. Can A reach C?", he: "VPC A מחובר ב-peering ל-B, ו-B ל-C. האם A יכול להגיע ל-C?" },
      options: [
        { en: "Yes, automatically", he: "כן, אוטומטית" },
        { en: "Yes, if B has a NAT Gateway", he: "כן, אם יש ל-B NAT Gateway" },
        { en: "No - peering is non-transitive; peer A-C directly or use a Transit Gateway", he: "לא - peering לא טרנזיטיבי; צריך peering ישיר A-C או Transit Gateway" },
        { en: "Only for UDP traffic", he: "רק לתעבורת UDP" }
      ],
      answer: 2,
      explain: { en: "Peering never forwards traffic for a third VPC. Transit Gateway is the hub that provides transitive routing.", he: "Peering אף פעם לא מעביר תעבורה ל-VPC שלישי. Transit Gateway הוא ה-hub שנותן ניתוב טרנזיטיבי." }
    },
    {
      q: { en: "What's the cheapest way to cut NAT Gateway costs for heavy S3 traffic?", he: "מה הדרך הזולה ביותר להוריד עלויות NAT Gateway כשיש הרבה תעבורת S3?" },
      options: [
        { en: "An S3 gateway VPC endpoint", he: "S3 gateway VPC endpoint" },
        { en: "A second NAT Gateway", he: "NAT Gateway נוסף" },
        { en: "Direct Connect", he: "Direct Connect" },
        { en: "Moving S3 to a public subnet", he: "להעביר את S3 ל-subnet ציבורי" }
      ],
      answer: 0,
      explain: { en: "Gateway endpoints for S3/DynamoDB are free and bypass the NAT. A second NAT adds cost; Direct Connect is for on-prem; S3 doesn't live in your subnets.", he: "Gateway endpoints ל-S3/DynamoDB הם חינמיים ועוקפים את ה-NAT. NAT נוסף מוסיף עלות; Direct Connect הוא ל-on-prem; S3 לא יושב ב-subnets שלך." }
    },
    {
      q: { en: "A partner's VPC uses the same CIDR as yours, and you need to call one of their services privately. Best option?", he: "ל-VPC של שותף יש את אותו CIDR כמו שלך, וצריך לקרוא לשירות אחד שלו באופן פרטי. מה האפשרות הכי טובה?" },
      options: [
        { en: "VPC peering", he: "VPC peering" },
        { en: "Transit Gateway", he: "Transit Gateway" },
        { en: "Expose it on the Internet with an IP allowlist", he: "לחשוף אותו לאינטרנט עם allowlist של IPs" },
        { en: "PrivateLink (interface endpoint)", he: "PrivateLink (interface endpoint)" }
      ],
      answer: 3,
      explain: { en: "Peering and TGW can't route overlapping CIDRs. PrivateLink puts an endpoint IP from your own range in your subnet, so overlap doesn't matter.", he: "Peering ו-TGW לא יכולים לנתב CIDRs חופפים. PrivateLink שם ב-subnet שלך endpoint עם IP מהטווח שלך, אז החפיפה לא משנה." }
    }
  ],
  related: ["net-ip-cidr", "net-firewalls", "net-isolation", "cloud-iam-security"]
});

window.INFRA.lessons.push({
  id: "net-firewalls",
  track: "networking",
  order: 8,
  icon: "🧱",
  level: 2,
  minutes: 16,
  title: { en: "Firewalls: Security Groups, NACLs, WAF", he: "Firewalls: Security Groups, NACLs, WAF" },
  tldr: {
    en: "A stateful firewall remembers connections so replies flow back automatically; a stateless one judges every packet alone. Security Groups are stateful allow-lists, NACLs are stateless ordered rules, and a WAF inspects HTTP itself.",
    he: "Firewall שהוא stateful זוכר חיבורים כך שתשובות חוזרות אוטומטית; firewall שהוא stateless שופט כל packet לבד. Security Groups הם allow-lists שהם stateful, NACLs הם חוקים מסודרים ו-stateless, ו-WAF בודק את ה-HTTP עצמו."
  },
  intro: {
    en: `<p>You opened port 443 in the Security Group. You checked it twice, and a colleague checked it too. The browser still spins and ends with a timeout. You open 443 again, this time from everywhere, just to be sure. Nothing changes.</p>
<p>The rule is correct. The problem is that it isn't the only one: a packet on its way to your server passes through several filters, and they don't think the same way. Some remember what they allowed a moment ago, and others judge every packet as if they've never seen you. In this lesson you'll learn how each filter makes its decision, so the next time you'll know which one is saying no.</p>`,
    he: `<p>פתחת את port 443 ב-Security Group. בדקת פעמיים, ומישהו מהצוות בדק גם. הדפדפן עדיין מסתובב ונגמר ב-timeout. אתה פותח את 443 שוב, הפעם מכל מקום, רק כדי להיות בטוח. שום דבר לא משתנה.</p>
<p>החוק נכון. הבעיה היא שהוא לא היחיד: packet בדרך לשרת שלך עובר דרך כמה מסננים, והם לא חושבים באותה צורה. יש כאלה שזוכרים את מה שהתירו לפני רגע, ויש כאלה ששופטים כל packet כאילו לא ראו אותך מעולם. בשיעור הזה תלמד איך כל מסנן מחליט, ובפעם הבאה תדע מי מהם אומר לא.</p>`
  },
  analogy: {
    en: "A Security Group is a bouncer with a good memory: once he lets you out for a smoke, he lets you back in without checking the list. A NACL is a turnstile with a printed rulebook at the street entrance: it checks every single person, both directions, top rule first, and has no idea who left five minutes ago. A WAF is the security guard who actually opens your bag.",
    he: "Security Group הוא סלקטור עם זיכרון טוב: ברגע שהוא נתן לך לצאת לסיגריה, הוא מכניס אותך בחזרה בלי לבדוק ברשימה. NACL הוא קרוסלה בכניסה לרחוב עם חוברת חוקים מודפסת: הוא בודק כל אדם, בשני הכיוונים, מהחוק העליון למטה, ואין לו מושג מי יצא לפני חמש דקות. WAF הוא המאבטח שבאמת פותח לך את התיק."
  },
  sections: [
    {
      h: { en: "Does the firewall remember you?", he: "האם ה-firewall זוכר אותך?" },
      body: {
        en: `<p>A connection to port 443 has two directions. The request goes to port 443 of the server, but the reply goes back to the client's <em>ephemeral</em> port, some random number such as 51544. Nobody wrote a rule about 51544. So how does the reply get out?</p>
<p>A <strong>stateful</strong> firewall handles this by itself. It keeps a table of open connections (the 5-tuple and the state of each one), recognizes that the reply belongs to a connection it has already allowed, and lets it pass. You write rules only about who may <em>start</em>.</p>
<p>A <strong>stateless</strong> firewall has no table. Every packet is a stranger, including the reply, so you have to allow the way back explicitly. Usually it's a rule like "outbound TCP 1024-65535 to 0.0.0.0/0". If you forget it, you get a very confusing failure: the SYN enters, the server answers with a SYN-ACK, and the answer is dropped on its way out. The client sees only silence.</p>
<p>Which one is better? A stateful firewall is easier and safer to write for. A stateless one is cheaper at enormous scale, and it has no connection table that can fill up. AWS Security Groups, Azure NSGs, GCP firewall rules and Linux iptables/nftables with <code>conntrack</code> are stateful. AWS NACLs and the classic ACLs in routers are stateless.</p>
<p>Did you notice that AWS appears in both lists? That means the same packet meets both kinds.</p>`,
        he: `<p>לחיבור ל-port 443 יש שני כיוונים. הבקשה הולכת ל-port 443 של השרת, אבל התשובה חוזרת ל-port ה-<em>ephemeral</em> של הקליינט, מספר אקראי כמו 51544. אף אחד לא כתב חוק על 51544. אז איך התשובה יוצאת?</p>
<p>ה-firewall שהוא <strong>stateful</strong> מטפל בזה לבד. הוא מחזיק טבלה של חיבורים פתוחים (ה-5-tuple והמצב של כל אחד), מזהה שהתשובה שייכת לחיבור שכבר אישר, ונותן לה לעבור. אתה כותב חוקים רק לגבי מי רשאי <em>להתחיל</em>.</p>
<p>ל-firewall שהוא <strong>stateless</strong> אין טבלה. כל packet הוא זר, גם התשובה, ולכן צריך להתיר במפורש את הדרך חזרה. בדרך כלל זה חוק כמו "outbound TCP 1024-65535 ל-0.0.0.0/0". אם שכחת אותו, מקבלים כשל מבלבל מאוד: ה-SYN נכנס, השרת עונה ב-SYN-ACK, והתשובה נזרקת בדרך החוצה. הקליינט רואה רק שתיקה.</p>
<p>מי עדיף? ל-stateful קל ובטוח יותר לכתוב חוקים. stateless זול יותר בסקייל עצום, ואין לו טבלת חיבורים שיכולה להתמלא. AWS Security Groups, Azure NSGs, חוקי firewall ב-GCP ו-iptables/nftables בלינוקס עם <code>conntrack</code> הם stateful. לעומתם, NACLs ב-AWS ו-ACLs קלאסיים בראוטרים הם stateless.</p>
<p>שמת לב ש-AWS מופיע בשתי הרשימות? כלומר אותו packet פוגש את שני הסוגים.</p>`
      }
    },
    {
      h: { en: "Security Groups and NACLs, side by side", he: "Security Groups ו-NACLs, זה לצד זה" },
      body: {
        en: `<p>In AWS the two filters stand in different places. The NACL guards the border of the subnet, and the Security Group guards the network interface of the resource itself. A packet from outside has to please both:</p>
<table>
<tr><th></th><th>Security Group</th><th>Network ACL</th></tr>
<tr><td>Attached to</td><td>ENI (instance, LB, RDS, Pod)</td><td>Subnet</td></tr>
<tr><td>State</td><td>Stateful</td><td>Stateless</td></tr>
<tr><td>Rules</td><td>Allow only</td><td>Allow and deny</td></tr>
<tr><td>Evaluation</td><td>All rules, union (any match allows)</td><td>Numbered, lowest first, <strong>first match wins</strong></td></tr>
<tr><td>Default</td><td>Deny all in, allow all out</td><td>Default NACL allows all; ends with <code>*</code> deny</td></tr>
<tr><td>Superpower</td><td>Reference other SGs as source</td><td>Explicitly block an IP/CIDR</td></tr>
</table>
<p>The last row shows why most of the work is done in Security Groups. A rule doesn't have to mention an IP. It can say "allow 5432 from <code>sg-app</code>", and then any instance that wears <code>sg-app</code> may enter, whatever its address is. In a world where autoscaling replaces machines all day, this is priceless. The usual chain looks like this: <code>sg-alb</code> allows 443 from 0.0.0.0/0, <code>sg-app</code> allows 8080 only from <code>sg-alb</code>, and <code>sg-db</code> allows 5432 only from <code>sg-app</code>. You can read the architecture straight from the rules.</p>
<p>NACLs are best used rarely. They're good as a coarse guardrail for a whole subnet ("the DB subnets never talk to the Internet"), and for blocking a specific CIDR that misbehaves, which a Security Group can't do because it only knows how to allow.</p>
<p>The table also mentions a second difference that deserves attention. A Security Group looks at all of its rules together. A NACL reads them in order. Does the order really matter so much?</p>`,
        he: `<p>ב-AWS שני המסננים עומדים במקומות שונים. ה-NACL שומר על הגבול של ה-subnet, וה-Security Group שומר על כרטיס הרשת של המשאב עצמו. packet מבחוץ צריך לרצות את שניהם:</p>
<table>
<tr><th></th><th>Security Group</th><th>Network ACL</th></tr>
<tr><td>מחובר ל</td><td>ENI (instance, LB, RDS, Pod)</td><td>Subnet</td></tr>
<tr><td>State</td><td>Stateful</td><td>Stateless</td></tr>
<tr><td>חוקים</td><td>Allow בלבד</td><td>Allow ו-deny</td></tr>
<tr><td>הערכה</td><td>כל החוקים, איחוד (כל התאמה מתירה)</td><td>ממוספרים, מהנמוך לגבוה, <strong>ההתאמה הראשונה קובעת</strong></td></tr>
<tr><td>ברירת מחדל</td><td>חוסם הכל פנימה, מתיר הכל החוצה</td><td>ה-NACL הדיפולטי מתיר הכל; נגמר ב-deny <code>*</code></td></tr>
<tr><td>כוח-על</td><td>להפנות ל-SGs אחרים כ-source</td><td>לחסום במפורש IP/CIDR</td></tr>
</table>
<p>השורה האחרונה מראה למה רוב העבודה נעשית ב-Security Groups. חוק לא חייב להזכיר IP. הוא יכול לומר "תתיר 5432 מ-<code>sg-app</code>", ואז כל instance שלובש את <code>sg-app</code> נכנס, לא משנה מה הכתובת שלו. בעולם שבו autoscaling מחליף מכונות כל היום, זה לא יסולא בפז. השרשרת הרגילה נראית כך: <code>sg-alb</code> מתיר 443 מ-0.0.0.0/0, <code>sg-app</code> מתיר 8080 רק מ-<code>sg-alb</code>, ו-<code>sg-db</code> מתיר 5432 רק מ-<code>sg-app</code>. אפשר לקרוא את הארכיטקטורה ישר מהחוקים.</p>
<p>ב-NACLs כדאי להשתמש לעיתים רחוקות. הם טובים כמעקה גס ל-subnet שלם ("ה-subnets של ה-DB לעולם לא מדברים עם האינטרנט"), וגם לחסימה של CIDR מסוים שמתנהג רע, דבר ש-Security Group לא יכול לעשות כי הוא יודע רק להתיר.</p>
<p>בטבלה מופיע עוד הבדל שראוי לתשומת לב. Security Group מסתכל על כל החוקים שלו יחד. NACL קורא אותם לפי הסדר. האם הסדר באמת כל כך חשוב?</p>`
      }
    },
    {
      h: { en: "Why your DENY did nothing", he: "למה ה-DENY שלך לא עשה כלום" },
      body: {
        en: `<p>Someone is attacking your site from one address, and you want to block it. You add a DENY rule with number 150 to the NACL below. The attack continues. Can you see why?</p>
<pre>Rule  Proto  Port   Source          Action
100   TCP    443    0.0.0.0/0       ALLOW
110   TCP    22     203.0.113.0/24  ALLOW     # office
120   TCP    22     0.0.0.0/0       DENY
 *    ALL    ALL    0.0.0.0/0       DENY      # default deny</pre>
<p>NACLs, iptables chains, most hardware firewalls and WAF rule groups read their rules from top to bottom and stop at the <strong>first match</strong>. The attacker's packet arrives at port 443, rule 100 allows it, and nobody ever reaches rule 150. To work, the DENY needs a number below 100, for example 90. This is also why people number their rules 100, 110, 120: the gaps leave room for the rule you'll need in the middle of the night.</p>
<p>Now look at the last line. <strong>Default deny</strong> says that whatever wasn't explicitly allowed is dropped. It's the only sane starting point. A list that allows everything and blocks what is bad is always one forgotten port away from a breach.</p>
<p>Finally, think in both directions. <strong>Ingress</strong> rules decide what may come in, and they get all the attention. <strong>Egress</strong> rules decide what may go out. They matter after something has already gone wrong: a compromised machine that can't call home will have a hard time joining a crypto-mining pool or sending your data away.</p>
<p>All of these filters look at addresses and ports. An attack that arrives through port 443, inside a perfectly legal HTTP request, goes straight past them.</p>`,
        he: `<p>מישהו תוקף את האתר שלך מכתובת אחת, ואתה רוצה לחסום אותה. אתה מוסיף ל-NACL שלמטה חוק DENY עם המספר 150. ההתקפה נמשכת. אתה רואה למה?</p>
<pre>Rule  Proto  Port   Source          Action
100   TCP    443    0.0.0.0/0       ALLOW
110   TCP    22     203.0.113.0/24  ALLOW     # office
120   TCP    22     0.0.0.0/0       DENY
 *    ALL    ALL    0.0.0.0/0       DENY      # default deny</pre>
<p>NACLs, שרשראות של iptables, רוב ה-firewalls החומרתיים ו-rule groups ב-WAF קוראים את החוקים מלמעלה למטה ועוצרים ב-<strong>התאמה הראשונה</strong>. ה-packet של התוקף מגיע ל-port 443, חוק 100 מתיר אותו, ואף אחד לא מגיע לחוק 150. כדי שזה יעבוד, ה-DENY צריך מספר נמוך מ-100, למשל 90. בגלל זה גם ממספרים חוקים 100, 110, 120: הרווחים משאירים מקום לחוק שתצטרך באמצע הלילה.</p>
<p>עכשיו הסתכל על השורה האחרונה. <strong>Default deny</strong> אומר שכל מה שלא הותר במפורש נזרק. זו נקודת ההתחלה השפויה היחידה. רשימה שמתירה הכול וחוסמת את מה שרע נמצאת תמיד במרחק של port אחד שנשכח מפריצה.</p>
<p>ולבסוף, חשוב בשני הכיוונים. חוקי <strong>ingress</strong> קובעים מה נכנס, והם מקבלים את כל תשומת הלב. חוקי <strong>egress</strong> קובעים מה יוצא. הם חשובים אחרי שמשהו כבר השתבש: מכונה פרוצה שלא יכולה להתקשר הביתה תתקשה להצטרף ל-pool של כריית קריפטו או לשלוח את הדאטה שלך החוצה.</p>
<p>כל המסננים האלה מסתכלים על כתובות ועל ports. התקפה שמגיעה דרך port 443, בתוך בקשת HTTP חוקית לגמרי, עוברת ישר דרכם.</p>`
      }
    },
    {
      h: { en: "Two more filters, and the 443 that didn't open", he: "עוד שני מסננים, וה-443 שלא נפתח" },
      body: {
        en: `<p>For attacks inside HTTP there is the <strong>WAF (Web Application Firewall)</strong>, which works at L7. It reads the request itself and blocks SQL injection (<code>' OR 1=1--</code>), XSS, path traversal, bad bots and floods. AWS WAF, Cloudflare and Azure Front Door come with managed rule sets for the OWASP Top 10. Run every new rule in <strong>count mode</strong> first, because a WAF that blocks the JSON of your own checkout form is an outage you caused. And treat it as a safety net. It doesn't replace parameterized queries.</p>
<p>The last filter is on the machine itself. <strong>Host firewalls</strong> run in the Linux kernel (netfilter). You can write to them with the classic iptables or with its modern successor nftables, and ufw and firewalld are friendly wrappers. Docker and Kubernetes' kube-proxy write rules there too, which is why <code>iptables -L</code> on a k8s node prints thousands of lines.</p>
<p>Here is a small, complete host firewall. Notice how everything from this lesson appears in it: state, order and default deny.</p>
<pre># allow established replies, SSH from office, HTTPS from anyone, drop the rest
iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A INPUT -i lo -j ACCEPT
iptables -A INPUT -p tcp --dport 22  -s 203.0.113.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -j ACCEPT
iptables -P INPUT DROP</pre>
<p>The first rule lets replies in, thanks to the connection table. The second allows the machine to talk to itself. Then come SSH from the office and HTTPS from everyone, and the last line drops the rest.</p>
<blockquote>⚠️ Running <code>-P INPUT DROP</code> over SSH before you've allowed your own session is the classic way to lock yourself out of a server. Add the ESTABLISHED and SSH rules first, or schedule a "revert in 5 minutes unless confirmed" as a safety net.</blockquote>
<p>So who blocked the 443 from the opening? The Security Group is stateful, so an inbound rule was enough for it. The subnet, however, had a custom NACL that allowed 443 in and said nothing about the way out. The SYN entered, and the SYN-ACK to the ephemeral port was dropped. One outbound rule for 1024-65535 solves it.</p>
<p>What to remember: ask whether the filter remembers, whether it reads in order, and what it does by default. To plan the walls between whole parts of a system, continue to <a href="#/lesson/net-isolation">network isolation and zero trust</a>. To find which filter is dropping your packet, continue to <a href="#/lesson/net-troubleshooting">the troubleshooting toolkit</a>.</p>`,
        he: `<p>להתקפות שבתוך HTTP יש <strong>WAF (Web Application Firewall)</strong>, שעובד ב-L7. הוא קורא את הבקשה עצמה וחוסם SQL injection (<code>' OR 1=1--</code>), XSS, path traversal, בוטים רעים והצפות. AWS WAF, Cloudflare ו-Azure Front Door מגיעים עם managed rule sets ל-OWASP Top 10. כל חוק חדש מריצים קודם ב-<strong>count mode</strong>, כי WAF שחוסם את ה-JSON של טופס התשלום שלך הוא השבתה שגרמת לעצמך. והתייחס אליו כרשת ביטחון. הוא לא מחליף parameterized queries.</p>
<p>המסנן האחרון נמצא על המכונה עצמה. <strong>Host firewalls</strong> רצים ב-kernel של לינוקס (netfilter). אפשר לכתוב אליהם עם iptables הקלאסי או עם היורש המודרני nftables, ו-ufw ו-firewalld הם עטיפות ידידותיות. גם Docker וגם kube-proxy של Kubernetes כותבים שם חוקים, ובגלל זה <code>iptables -L</code> על node של k8s מדפיס אלפי שורות.</p>
<p>הנה host firewall קטן ושלם. שים לב שכל מה שלמדנו בשיעור מופיע בו: state, סדר ו-default deny.</p>
<pre># allow established replies, SSH from office, HTTPS from anyone, drop the rest
iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A INPUT -i lo -j ACCEPT
iptables -A INPUT -p tcp --dport 22  -s 203.0.113.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -j ACCEPT
iptables -P INPUT DROP</pre>
<p>החוק הראשון מכניס תשובות, בזכות טבלת החיבורים. השני מאפשר למכונה לדבר עם עצמה. אחריהם באים SSH מהמשרד ו-HTTPS מכל העולם, והשורה האחרונה זורקת את כל השאר.</p>
<blockquote>⚠️ להריץ <code>-P INPUT DROP</code> דרך SSH לפני שהתרת את ה-session שלך זו הדרך הקלאסית לנעול את עצמך מחוץ לשרת. קודם מוסיפים את החוקים של ESTABLISHED ו-SSH, או מתזמנים "revert בעוד 5 דקות אם לא אישרתי" כרשת ביטחון.</blockquote>
<p>אז מי חסם את ה-443 מהפתיחה? ה-Security Group הוא stateful, ולכן חוק נכנס אחד הספיק לו. אבל ל-subnet היה NACL מותאם אישית, שהתיר 443 פנימה ולא אמר כלום על הדרך החוצה. ה-SYN נכנס, וה-SYN-ACK אל ה-port ה-ephemeral נזרק. חוק יוצא אחד ל-1024-65535 פותר את זה.</p>
<p>מה לזכור: שאל אם המסנן זוכר, אם הוא קורא לפי הסדר, ומה הוא עושה כברירת מחדל. כדי לתכנן את הקירות בין חלקים שלמים של מערכת, המשך אל <a href="#/lesson/net-isolation">בידוד רשתות ו-zero trust</a>. כדי למצוא איזה מסנן זורק את ה-packet שלך, המשך אל <a href="#/lesson/net-troubleshooting">ארגז הכלים לדיבאג רשת</a>.</p>`
      }
    }
  ],
  diagram: `  Internet
     |
  [ WAF ]  L7: blocks ' OR 1=1--, bad bots, floods
     |
  [ NACL on subnet ]  stateless, numbered, first match:
     |    90 DENY 198.51.100.7/32 | 100 ALLOW 443 | 140 ALLOW 1024-65535 out | * DENY
     |
  [ SG on ALB ]  443 from 0.0.0.0/0
     |
  [ SG on app ]  8080 from sg-alb        (stateful: replies auto-allowed)
     |
  [ SG on db  ]  5432 from sg-app
     |
  [ iptables/nftables on host ]  last line of defense`,
  handsOn: [
    { cmd: "sudo iptables -L INPUT -n -v --line-numbers", what: { en: "List host firewall rules in order with packet counters - counters tell you which rule is actually matching.", he: "להציג את חוקי ה-firewall של המכונה לפי הסדר עם מוני packets - המונים מגלים איזה חוק באמת תופס." } },
    { cmd: "sudo nft list ruleset", what: { en: "Show the full nftables ruleset (on modern distros iptables is often a front-end to nftables).", he: "להציג את כל ה-ruleset של nftables (בהפצות מודרניות iptables הוא הרבה פעמים חזית ל-nftables)." } },
    { cmd: "aws ec2 describe-security-groups --group-ids $SG_ID --query 'SecurityGroups[].IpPermissions'", what: { en: "Inspect a Security Group's ingress rules, including references to other SGs (UserIdGroupPairs).", he: "לבדוק את חוקי ה-ingress של Security Group, כולל הפניות ל-SGs אחרים (UserIdGroupPairs)." } },
    { cmd: "sudo conntrack -L | head; sudo sysctl net.netfilter.nf_conntrack_count net.netfilter.nf_conntrack_max", what: { en: "Peek at the stateful connection-tracking table and how close it is to full (a full table drops new connections).", he: "להציץ בטבלת ה-connection tracking ולראות כמה היא קרובה להתמלא (טבלה מלאה זורקת חיבורים חדשים)." } }
  ],
  mnemonic: {
    en: "\"SG: Stateful Group. NACL: Never Assumes Connections Live.\" And for ordered rules: \"First match wins, everything else is a comment.\"",
    he: "\"SG: Stateful Group. NACL: Never Assumes Connections Live.\" ולחוקים מסודרים: \"ההתאמה הראשונה מנצחת, כל השאר זה הערות.\""
  },
  pitfalls: [
    { en: "Adding inbound NACL rules but forgetting outbound ephemeral ports (1024-65535) - SYNs arrive, replies die, everything times out.", he: "להוסיף חוקי NACL נכנסים ולשכוח את ה-ephemeral ports היוצאים (1024-65535) - ה-SYN מגיע, התשובות מתות, הכל נתקע ב-timeout." },
    { en: "Placing a DENY rule after a broader ALLOW in an ordered list - it never matches.", he: "לשים חוק DENY אחרי ALLOW רחב יותר ברשימה מסודרת - הוא אף פעם לא יתפוס." },
    { en: "Opening 22 or 3389 to 0.0.0.0/0 'just for debugging'. Bots scan the whole IPv4 space in minutes.", he: "לפתוח 22 או 3389 ל-0.0.0.0/0 'רק לדיבאג'. בוטים סורקים את כל מרחב ה-IPv4 תוך דקות." },
    { en: "Turning on a WAF managed rule set in block mode on day one and breaking legitimate requests (big JSON bodies, rich text fields).", he: "להדליק managed rule set ב-WAF ב-block mode כבר ביום הראשון ולשבור בקשות לגיטימיות (JSON גדולים, שדות rich text)." }
  ],
  interview: [
    {
      q: { en: "An instance's SG allows inbound 443, the subnet NACL allows inbound 443, but clients time out. What do you check?", he: "ה-SG של instance מתיר 443 נכנס, ה-NACL של ה-subnet מתיר 443 נכנס, אבל קליינטים נתקעים ב-timeout. מה תבדוק?" },
      a: { en: "NACLs are stateless, so check the outbound NACL rules allow return traffic to ephemeral ports 1024-65535. Then the route table (is there a path back via IGW/NAT?), the host firewall, and whether the app listens on 0.0.0.0 rather than 127.0.0.1. VPC Flow Logs show ACCEPT/REJECT per direction.", he: "NACLs הם stateless, אז לבדוק שחוקי ה-outbound ב-NACL מתירים תעבורה חוזרת ל-ephemeral ports 1024-65535. אחר כך את ה-route table (יש דרך חזרה דרך IGW/NAT?), את ה-firewall על המכונה, והאם האפליקציה מאזינה על 0.0.0.0 ולא על 127.0.0.1. VPC Flow Logs מראים ACCEPT/REJECT לכל כיוון." }
    },
    {
      q: { en: "Why reference security groups instead of IP ranges?", he: "למה להפנות ל-security groups במקום לטווחי IP?" },
      a: { en: "Instances come and go with autoscaling and get new IPs. 'Allow 5432 from sg-app' follows membership, not addresses, so it's always exactly the app tier - tighter than allowing a whole subnet CIDR and self-maintaining.", he: "Instances באים והולכים עם autoscaling ומקבלים IPs חדשים. 'תתיר 5432 מ-sg-app' עוקב אחרי חברות ולא אחרי כתובות, אז זה תמיד בדיוק שכבת האפליקציה - הדוק יותר מלהתיר CIDR של subnet שלם, ומתחזק את עצמו." }
    }
  ],
  quiz: [
    {
      q: { en: "NACL rules: 100 ALLOW TCP 443 from 0.0.0.0/0, 200 DENY TCP 443 from 198.51.100.7/32. Is 198.51.100.7 blocked on 443?", he: "חוקי NACL: 100 ALLOW TCP 443 מ-0.0.0.0/0, 200 DENY TCP 443 מ-198.51.100.7/32. האם 198.51.100.7 חסום על 443?" },
      options: [
        { en: "Yes, DENY always beats ALLOW", he: "כן, DENY תמיד מנצח ALLOW" },
        { en: "Yes, the more specific CIDR wins", he: "כן, ה-CIDR הספציפי יותר מנצח" },
        { en: "No, rule 100 matches first and allows it", he: "לא, חוק 100 תופס ראשון ומתיר" },
        { en: "It depends on the Security Group", he: "זה תלוי ב-Security Group" }
      ],
      answer: 2,
      explain: { en: "NACLs evaluate by rule number, lowest first, and stop at the first match. Specificity doesn't matter. Renumber the DENY below 100.", he: "NACLs נבדקים לפי מספר החוק, מהנמוך, ועוצרים בהתאמה הראשונה. ספציפיות לא משנה. צריך למספר את ה-DENY מתחת ל-100." }
    },
    {
      q: { en: "Your SG allows inbound 443 and has no outbound rules at all. Do responses reach clients?", he: "ה-SG שלך מתיר 443 נכנס ואין לו בכלל חוקי outbound. האם התשובות מגיעות לקליינטים?" },
      options: [
        { en: "Yes - SGs are stateful, replies to allowed connections are allowed", he: "כן - SGs הם stateful, תשובות לחיבורים מאושרים מותרות" },
        { en: "No - you must allow outbound 1024-65535", he: "לא - חייבים להתיר outbound 1024-65535" },
        { en: "Only if the NACL is also stateful", he: "רק אם גם ה-NACL הוא stateful" },
        { en: "Only for HTTP/1.1, not HTTP/2", he: "רק ל-HTTP/1.1, לא ל-HTTP/2" }
      ],
      answer: 0,
      explain: { en: "Connection tracking lets return traffic out regardless of egress rules. Egress rules only govern connections the instance initiates.", he: "ה-connection tracking מוציא את התעבורה החוזרת בלי קשר לחוקי egress. חוקי egress חלים רק על חיבורים שה-instance יוזם." }
    },
    {
      q: { en: "Which control can detect and block a SQL injection payload in a query string?", he: "איזה רכיב יכול לזהות ולחסום payload של SQL injection ב-query string?" },
      options: [
        { en: "Security Group", he: "Security Group" },
        { en: "Network ACL", he: "Network ACL" },
        { en: "Route table", he: "Route table" },
        { en: "WAF", he: "WAF" }
      ],
      answer: 3,
      explain: { en: "Only an L7 device that parses HTTP can see the query string. SGs and NACLs see IPs and ports; route tables only decide where packets go.", he: "רק רכיב L7 שמפענח HTTP יכול לראות את ה-query string. SGs ו-NACLs רואים IPs ו-ports; route tables רק מחליטים לאן packets הולכים." }
    }
  ],
  playground: "firewall",
  related: ["net-vpc", "net-isolation", "net-troubleshooting", "cloud-iam-security"]
});

window.INFRA.lessons.push({
  id: "net-isolation",
  track: "networking",
  order: 9,
  icon: "🛡️",
  level: 3,
  minutes: 17,
  title: { en: "Network isolation & zero trust", he: "בידוד רשתות ו-zero trust" },
  tldr: {
    en: "Split the network into tiers so a breach in one place can't reach everything, default-deny between them (NetworkPolicy, SGs), and stop trusting 'inside the network' - verify every request's identity instead.",
    he: "לחלק את הרשת לשכבות כדי שפריצה במקום אחד לא תגיע לכל מקום, default deny ביניהן (NetworkPolicy, SGs), ולהפסיק לסמוך על 'בתוך הרשת' - במקום זה לאמת את הזהות של כל בקשה."
  },
  intro: {
    en: `<p>A security team is hired to test your company. They start with the most boring thing they can find: a forgotten WordPress blog of the marketing department, with an old plugin. By lunch they're inside the blog's server. In the afternoon they show you a screenshot of the payroll database.</p>
<p>The plugin will surprise nobody, since something is always out of date. The real question is about the hours in between: why could the blog's server reach the payroll at all? In this lesson we'll build the walls that should have stood there, first between parts of the network, then between Pods, then around every single request. We'll finish with the door that administrators use.</p>`,
    he: `<p>צוות אבטחה נשכר לבדוק את החברה שלך. הם מתחילים מהדבר הכי משעמם שמצאו: בלוג WordPress נשכח של מחלקת השיווק, עם plugin ישן. עד הצהריים הם בתוך השרת של הבלוג. אחר הצהריים הם מראים לך צילום מסך של הדאטהבייס של המשכורות.</p>
<p>ה-plugin לא יפתיע אף אחד, הרי תמיד יש משהו לא מעודכן. השאלה האמיתית היא על השעות שבאמצע: למה השרת של הבלוג בכלל היה יכול להגיע למשכורות? בשיעור הזה נבנה את הקירות שהיו צריכים לעמוד שם, קודם בין חלקים של הרשת, אחר כך בין Pods, ואז סביב כל בקשה. נסיים בדלת שדרכה נכנסים האדמינים.</p>`
  },
  analogy: {
    en: "Old-school security is a castle with a moat: hard outside, soft gooey inside - once you're over the wall you can walk into the treasury. Segmentation is a submarine with watertight compartments: one breach floods one room. Zero trust is a hospital where every door needs your badge, even if you've been inside all day.",
    he: "אבטחה בסגנון הישן היא טירה עם חפיר: קשה מבחוץ, רכה ודביקה מבפנים - ברגע שעברת את החומה אפשר להיכנס לאוצר. Segmentation זו צוללת עם תאים אטומים: פרצה אחת מציפה חדר אחד. Zero trust זה בית חולים שבו כל דלת דורשת כרטיס עובד, גם אם אתה בפנים כל היום."
  },
  sections: [
    {
      h: { en: "Walls inside the network", he: "קירות בתוך הרשת" },
      body: {
        en: `<p>We can't promise that nobody will ever break in. We can decide how far they get. That distance is called the <em>blast radius</em>, and <strong>network segmentation</strong> is the way to limit it: divide the network into parts, and allow only the connections that are really needed between them.</p>
<p>The classic division has three tiers:</p>
<ul>
<li>The <strong>web or edge tier</strong>, also known as the <strong>DMZ</strong> (demilitarized zone), holds load balancers and reverse proxies. It's the only tier that can be reached from the Internet.</li>
<li>The <strong>app tier</strong> accepts traffic only from the web tier, and only on the application's ports.</li>
<li>The <strong>data tier</strong> accepts only database ports, and only from the app tier. It has no route to the Internet at all, not even through NAT if you can help it.</li>
</ul>
<p>Each arrow between tiers is an explicit permission, and everything else is denied. Environments deserve an even thicker wall: put prod and dev in different VPCs, preferably in different cloud accounts, so a credential that leaked from dev can't even <em>see</em> prod.</p>
<p>In our story there was a good firewall at the entrance, and it didn't help. It watches <strong>north-south</strong> traffic, which enters or leaves your environment: users to the load balancer, the app to Stripe. The attackers moved <strong>east-west</strong>, between your own servers. In microservices that is usually most of the traffic, and it's the path of <em>lateral movement</em>, from one internal machine to the next. A guard at the gate doesn't see what happens in the corridors.</p>
<p>Three tiers are a good start. But what if all of your services run in one Kubernetes cluster?</p>`,
        he: `<p>אי אפשר להבטיח שאף אחד לא יפרוץ אף פעם. אפשר להחליט כמה רחוק הוא יגיע. למרחק הזה קוראים <em>blast radius</em>, ו-<strong>network segmentation</strong> היא הדרך להגביל אותו: מחלקים את הרשת לחלקים, ומתירים ביניהם רק את החיבורים שבאמת צריך.</p>
<p>בחלוקה הקלאסית יש שלוש שכבות:</p>
<ul>
<li><strong>שכבת web או edge</strong>, שנקראת גם <strong>DMZ</strong> (אזור מפורז), מחזיקה load balancers ו-reverse proxies. זו השכבה היחידה שאפשר להגיע אליה מהאינטרנט.</li>
<li><strong>שכבת app</strong> מקבלת תעבורה רק משכבת ה-web, ורק על ה-ports של האפליקציה.</li>
<li><strong>שכבת data</strong> מקבלת רק ports של DB, ורק משכבת ה-app. אין לה שום route לאינטרנט, ואם אפשר אז גם לא דרך NAT.</li>
</ul>
<p>כל חץ בין השכבות הוא היתר מפורש, וכל השאר חסום. לסביבות מגיע קיר עבה עוד יותר: שים את prod ואת dev ב-VPCs שונים, ועדיף ב-cloud accounts שונים, כך ש-credential שדלף מ-dev אפילו לא <em>רואה</em> את prod.</p>
<p>בסיפור שלנו היה firewall טוב בכניסה, והוא לא עזר. הוא רואה תעבורת <strong>north-south</strong>, שנכנסת לסביבה או יוצאת ממנה: משתמשים אל ה-load balancer, האפליקציה אל Stripe. התוקפים זזו ב-<strong>east-west</strong>, בין השרתים שלך. במיקרו-שירותים זה בדרך כלל רוב התעבורה, וזה המסלול של <em>lateral movement</em>, ממכונה פנימית אחת לבאה אחריה. שומר בשער לא רואה מה קורה במסדרונות.</p>
<p>שלוש שכבות הן התחלה טובה. אבל מה אם כל השירותים שלך רצים ב-cluster אחד של Kubernetes?</p>`
      }
    },
    {
      h: { en: "In Kubernetes, everyone can talk to everyone", he: "ב-Kubernetes כולם יכולים לדבר עם כולם" },
      body: {
        en: `<p>By default, every Pod in a cluster can open a connection to every other Pod, in every namespace. If the blog and the payroll share a cluster, there is no wall between them at all.</p>
<p>The wall is called <strong>NetworkPolicy</strong>. One warning before we write one: the policy is only a request, and the CNI plugin is what enforces it. Calico, Cilium and most managed options do. Plain flannel silently ignores it, so your YAML is accepted and protects nothing.</p>
<p>The usual pattern has two steps. First, a policy that denies everything in the namespace. Then, for each application, a policy that opens only what it needs. Look for the three things that <code>payments-api</code> is allowed to do:</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: payments
spec:
  podSelector: {}          # every pod in the namespace
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns-and-api
  namespace: payments
spec:
  podSelector:
    matchLabels: { app: payments-api }
  policyTypes: [Ingress, Egress]
  ingress:
  - from:
    - namespaceSelector:
        matchLabels: { kubernetes.io/metadata.name: ingress-nginx }
    ports: [{ port: 8080, protocol: TCP }]
  egress:
  - to:
    - namespaceSelector:
        matchLabels: { kubernetes.io/metadata.name: kube-system }
      podSelector:
        matchLabels: { k8s-app: kube-dns }
    ports: [{ port: 53, protocol: UDP }, { port: 53, protocol: TCP }]
  - to:
    - podSelector:
        matchLabels: { app: payments-db }
    ports: [{ port: 5432, protocol: TCP }]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-api-to-db, namespace: payments }
spec:
  podSelector:
    matchLabels: { app: payments-db }
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: { app: payments-api }
    ports: [{ port: 5432, protocol: TCP }]</pre>
<p>The first policy selects every Pod (<code>podSelector: {}</code>) and lists no exceptions, so nothing goes in or out. The second one gives <code>payments-api</code> its life back: it may receive traffic from the ingress controller on 8080, ask DNS, and connect to the database on 5432.</p>
<p>Policies only add permissions. Once any policy selects a Pod for a certain direction, whatever wasn't allowed in that direction is blocked. This also means that both ends of a connection need permission. That is why there is a third policy: the second one opens the API's way <em>out</em> to <code>payments-db</code>, and the third lets the API <em>in</em> on the database side.</p>
<blockquote>⚠️ The first default-deny egress policy that everyone ships breaks <strong>DNS</strong>, and suddenly no Pod can resolve any name. Always add an explicit permission to reach kube-dns on port 53, over UDP <em>and</em> TCP.</blockquote>
<p>Now the blog can't open a connection to the payroll. But is an address in the right namespace enough reason to trust someone?</p>`,
        he: `<p>כברירת מחדל, כל Pod ב-cluster יכול לפתוח חיבור לכל Pod אחר, בכל namespace. אם הבלוג והמשכורות חולקים cluster, אין ביניהם שום קיר.</p>
<p>לקיר הזה קוראים <strong>NetworkPolicy</strong>. אזהרה אחת לפני שכותבים: ה-policy היא רק בקשה, ומי שאוכף אותה הוא ה-CNI plugin. עם Calico, עם Cilium ועם רוב האפשרויות המנוהלות זה עובד. לעומתם, flannel רגיל מתעלם ממנה בשקט, כך שה-YAML שלך מתקבל ולא מגן על כלום.</p>
<p>בתבנית הרגילה יש שני צעדים. קודם policy שחוסמת הכול ב-namespace. אחר כך, לכל אפליקציה, policy שפותחת רק את מה שהיא צריכה. חפש את שלושת הדברים שמותר ל-<code>payments-api</code> לעשות:</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: payments
spec:
  podSelector: {}          # every pod in the namespace
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns-and-api
  namespace: payments
spec:
  podSelector:
    matchLabels: { app: payments-api }
  policyTypes: [Ingress, Egress]
  ingress:
  - from:
    - namespaceSelector:
        matchLabels: { kubernetes.io/metadata.name: ingress-nginx }
    ports: [{ port: 8080, protocol: TCP }]
  egress:
  - to:
    - namespaceSelector:
        matchLabels: { kubernetes.io/metadata.name: kube-system }
      podSelector:
        matchLabels: { k8s-app: kube-dns }
    ports: [{ port: 53, protocol: UDP }, { port: 53, protocol: TCP }]
  - to:
    - podSelector:
        matchLabels: { app: payments-db }
    ports: [{ port: 5432, protocol: TCP }]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-api-to-db, namespace: payments }
spec:
  podSelector:
    matchLabels: { app: payments-db }
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: { app: payments-api }
    ports: [{ port: 5432, protocol: TCP }]</pre>
<p>ה-policy הראשונה בוחרת כל Pod (<code>podSelector: {}</code>) ולא מונה שום חריג, ולכן שום דבר לא נכנס ולא יוצא. השנייה מחזירה את <code>payments-api</code> לחיים: מותר לו לקבל תעבורה מה-ingress controller על 8080, לשאול את ה-DNS, ולהתחבר לדאטהבייס על 5432.</p>
<p>policies רק מוסיפות היתרים. ברגע שאיזושהי policy בוחרת Pod בכיוון מסוים, כל מה שלא הותר בכיוון הזה חסום. מכאן גם ששני הקצוות של חיבור צריכים היתר. לכן יש כאן policy שלישית: השנייה פותחת ל-API את הדרך <em>החוצה</em> אל <code>payments-db</code>, והשלישית מכניסה את ה-API <em>פנימה</em> בצד של הדאטהבייס.</p>
<blockquote>⚠️ ה-default deny הראשון שכולם מעלים ל-egress שובר את ה-<strong>DNS</strong>, ופתאום אף Pod לא מצליח לתרגם שום שם. תמיד מוסיפים היתר מפורש להגיע ל-kube-dns על port 53, ב-UDP <em>וגם</em> ב-TCP.</blockquote>
<p>עכשיו הבלוג לא יכול לפתוח חיבור למשכורות. אבל האם כתובת ב-namespace הנכון היא סיבה מספיקה לסמוך על מישהו?</p>`
      }
    },
    {
      h: { en: "Being inside proves nothing", he: "להיות בפנים לא מוכיח כלום" },
      body: {
        en: `<p>The old model said: outside is dangerous, inside is safe. Our attackers were inside, and that was all they needed. <strong>Zero trust</strong> drops this assumption. A place in the network, on the VPN or in the VPC, gives you no rights. Every request has to answer three questions:</p>
<ul>
<li><strong>Who is calling?</strong> For a person it's a user identity (SSO/OIDC with MFA). For a service it's a workload identity: an mTLS certificate, a SPIFFE ID or a cloud IAM role.</li>
<li><strong>From what?</strong> For people, the state of the device also counts: a managed laptop with an updated OS.</li>
<li><strong>Is this allowed?</strong> A policy is checked for each request, with least privilege and credentials that live for a short time.</li>
</ul>
<p>Google made the idea famous with BeyondCorp. Employees open internal applications over the ordinary Internet, through a proxy that checks their identity, with no VPN. Between services, a mesh such as Istio does something similar. It gives each workload an mTLS identity and lets you write a rule like "only <code>orders</code> may call <code>payments</code> POST /charge". Compare it with a firewall rule: it speaks about names and actions, not about addresses and ports.</p>
<p>The network has its own version of this precision, called <strong>microsegmentation</strong>. In place of three big tiers you write a policy for each workload, Pod or VM, with Cilium, Calico, a Security Group per service or other eBPF-based tools.</p>
<p>Does this mean that firewalls are obsolete? No. Zero trust only stops treating them as the <em>only</em> wall. There is still one visitor who needs to pass through all the walls, and that's you.</p>`,
        he: `<p>המודל הישן אמר: בחוץ מסוכן, בפנים בטוח. התוקפים שלנו היו בפנים, וזה כל מה שהם היו צריכים. <strong>Zero trust</strong> מוותר על ההנחה הזו. מקום ברשת, על ה-VPN או בתוך ה-VPC, לא נותן לך שום זכויות. כל בקשה צריכה לענות על שלוש שאלות:</p>
<ul>
<li><strong>מי מתקשר?</strong> לאדם זו זהות של משתמש (SSO/OIDC עם MFA). לשירות זו זהות של workload: תעודת mTLS, מזהה SPIFFE או IAM role בענן.</li>
<li><strong>ממה?</strong> אצל אנשים חשוב גם מצב המכשיר: לפטופ מנוהל עם מערכת הפעלה מעודכנת.</li>
<li><strong>האם זה מותר?</strong> policy נבדקת בכל בקשה, עם least privilege ועם credentials קצרי-חיים.</li>
</ul>
<p>Google פרסמה את הרעיון עם BeyondCorp. העובדים פותחים אפליקציות פנימיות דרך האינטרנט הרגיל, מאחורי identity-aware proxy שבודק את הזהות שלהם, בלי VPN. בין שירותים, mesh כמו Istio עושה משהו דומה. הוא נותן לכל workload זהות mTLS, ומאפשר לכתוב חוק כמו "רק <code>orders</code> רשאי לקרוא ל-<code>payments</code> עם <code>POST /charge</code>". השווה אותו לחוק firewall: הוא מדבר על שמות ופעולות, ולא על כתובות ו-ports.</p>
<p>גם לרשת יש גרסה משלה לדיוק הזה, בשם <strong>microsegmentation</strong>. במקום שלוש שכבות גדולות כותבים policy לכל workload, לכל Pod או לכל VM, עם Cilium או Calico, עם Security Group לכל שירות או כלים אחרים שמבוססים על eBPF.</p>
<p>האם זה אומר ש-firewalls כבר מיותרים? לא. Zero trust רק מפסיק להתייחס אליהם כחומה <em>היחידה</em>. ועדיין יש אורח אחד שצריך לעבור דרך כל הקירות, וזה אתה.</p>`
      }
    },
    {
      h: { en: "The administrator's door, and the blog again", he: "הדלת של האדמין, ושוב הבלוג" },
      body: {
        en: `<p>Private servers can't be reached from outside, and that's the goal. But one day you'll have to log in to one of them. The old solution is a <strong>bastion</strong> (or jump host): one hardened VM in a public subnet, with SSH open to the office IP. You hop through it to the inside: <code>ssh -J bastion.example.com app-1</code>.</p>
<p>It works, and it leaves you with three worries. Port 22 is exposed. SSH keys are copied to laptops and never replaced. And afterwards it's hard to say who did what.</p>
<p>The modern way has <strong>no inbound port at all</strong>. The trick is to turn the direction around: the server calls out, and you meet it in the middle.</p>
<ul>
<li>With <strong>AWS SSM Session Manager</strong>, an agent on the instance connects <em>out</em> to SSM, and you run <code>aws ssm start-session --target i-0abc123</code>. IAM decides who may enter, the sessions are recorded in S3 or CloudWatch, and port forwarding lets you reach a private RDS.</li>
<li><strong>GCP IAP TCP forwarding</strong>, <strong>Azure Bastion</strong>, Teleport and Tailscale follow the same idea: a tunnel that checks identity, access for a short time and a full audit.</li>
</ul>
<blockquote>💡 A common finding in security audits is "the SG on the bastion allows 22 from 0.0.0.0/0". Moving to SSM lets you delete the bastion, the key pairs and the inbound rule in one sprint, and auditors love the session logs.</blockquote>
<p>Let's replay the attack against the new system. The plugin is still old, and the blog's server is still taken. This time it sits in its own segment, and default deny stops every attempt to reach the database. If the attackers find a way to send a request to the payroll service, it has no valid identity and is refused. There is no open port 22 to try. The day ends with a blog that has to be rebuilt, and that's an incident you can live with.</p>
<p>What to remember: assume that someone will get in, separate the parts, deny by default, and ask every request who it is. To put these policies on a real cluster, continue to <a href="#/lesson/k8s-networking-cni">Kubernetes networking and CNI</a>. To go deeper into identities and permissions, continue to <a href="#/lesson/cloud-iam-security">IAM and cloud security</a>.</p>`,
        he: `<p>לשרתים פרטיים אי אפשר להגיע מבחוץ, וזו המטרה. אבל יום אחד תצטרך להיכנס לאחד מהם. הפתרון הישן הוא <strong>bastion</strong> (או jump host): VM מוקשח אחד ב-subnet ציבורי, עם SSH פתוח ל-IP של המשרד. קופצים דרכו פנימה: <code>ssh -J bastion.example.com app-1</code>.</p>
<p>זה עובד, וזה משאיר אותך עם שלוש דאגות. port 22 חשוף. מפתחות SSH מועתקים ללפטופים ואף פעם לא מוחלפים. ואחרי מעשה קשה לומר מי עשה מה.</p>
<p>בדרך המודרנית <strong>אין שום port נכנס</strong>. הטריק הוא להפוך את הכיוון: השרת מתקשר החוצה, ואתם נפגשים באמצע.</p>
<ul>
<li>עם <strong>AWS SSM Session Manager</strong>, יש agent על ה-instance שמתחבר <em>החוצה</em> אל SSM, ואתה מריץ <code>aws ssm start-session --target i-0abc123</code>. IAM מחליט מי רשאי להיכנס, ה-sessions נשמרים ב-S3 או ב-CloudWatch, ו-port forwarding מאפשר להגיע ל-RDS פרטי.</li>
<li>הכלים <strong>GCP IAP TCP forwarding</strong>, <strong>Azure Bastion</strong>, Teleport ו-Tailscale הולכים לפי אותו רעיון: tunnel שבודק זהות, גישה לזמן קצר ו-audit מלא.</li>
</ul>
<blockquote>💡 ממצא נפוץ בביקורות אבטחה הוא "ה-SG של ה-bastion מתיר 22 מ-0.0.0.0/0". מעבר ל-SSM מאפשר למחוק את ה-bastion, את ה-key pairs ואת החוק הנכנס בספרינט אחד, והמבקרים מתים על ה-session logs.</blockquote>
<p>בוא נריץ שוב את ההתקפה מול המערכת החדשה. ה-plugin עדיין ישן, והשרת של הבלוג עדיין נפרץ. הפעם הוא יושב ב-segment משלו, וה-default deny עוצר כל ניסיון להגיע לדאטהבייס. אם התוקפים מוצאים דרך לשלוח בקשה לשירות המשכורות, אין לה זהות תקפה והיא נדחית. אין port 22 פתוח לנסות. היום נגמר בבלוג שצריך לבנות מחדש, ועם תקלה כזו אפשר לחיות.</p>
<p>מה לזכור: הנח שמישהו ייכנס, הפרד בין החלקים, חסום כברירת מחדל, ושאל כל בקשה מי היא. כדי לשים את ה-policies האלה על cluster אמיתי, המשך אל <a href="#/lesson/k8s-networking-cni">רשת ב-Kubernetes ו-CNI</a>. כדי להעמיק בזהויות ובהרשאות, המשך אל <a href="#/lesson/cloud-iam-security">IAM ואבטחה בענן</a>.</p>`
      }
    }
  ],
  diagram: `   north-south (in/out)
        |
  +-----v------------ DMZ / web tier ----------------+
  |  [WAF/LB]  [reverse proxy]                        |
  +-----|--------------------------------------------+
        | allow 8080 only
  +-----v------------ app tier ----------------------+
  |  [orders] <--mTLS--> [payments]   east-west       |
  |      x--- denied ---> [admin-ui]  (NetworkPolicy) |
  +-----|--------------------------------------------+
        | allow 5432 only, from app tier only
  +-----v------------ data tier (no Internet route) --+
  |  [postgres]  [redis]                              |
  +--------------------------------------------------+
  admins: laptop --SSO+MFA--> SSM/IAP --> any tier (no open port 22)`,
  handsOn: [
    { cmd: "kubectl get networkpolicy -A", what: { en: "List all NetworkPolicies - an empty result means every Pod can reach every other Pod.", he: "להציג את כל ה-NetworkPolicies - תוצאה ריקה אומרת שכל Pod יכול להגיע לכל Pod אחר." } },
    { cmd: "kubectl run probe --rm -it --image=nicolaka/netshoot -n payments -- nc -zv -w 2 payments-db 5432", what: { en: "Spin up a throwaway debug Pod and test whether a connection is allowed or blocked by policy.", he: "להרים Pod דיבאג חד-פעמי ולבדוק אם חיבור מותר או חסום על ידי policy." } },
    { cmd: "aws ssm start-session --target i-0abc123 --document-name AWS-StartPortForwardingSessionToRemoteHost --parameters host=mydb.cluster-xyz.rds.amazonaws.com,portNumber=5432,localPortNumber=15432", what: { en: "Reach a private RDS from your laptop through SSM - no bastion, no open inbound ports.", he: "להגיע ל-RDS פרטי מהלפטופ דרך SSM - בלי bastion, בלי ports נכנסים פתוחים." } },
    { cmd: "cilium hubble observe --namespace payments --verdict DROPPED", what: { en: "With Cilium/Hubble, watch live which flows are being dropped by policy.", he: "עם Cilium/Hubble, לראות בזמן אמת אילו flows נזרקים בגלל policy." } }
  ],
  mnemonic: {
    en: "\"Castle bad, submarine good, hospital best\": moat-only perimeter, watertight segments, badge at every door. And: \"North-south is the front door, east-west is the hallway - burglars love hallways.\"",
    he: "\"טירה רע, צוללת טוב, בית חולים הכי טוב\": רק חפיר, תאים אטומים, כרטיס בכל דלת. ו: \"North-south זו הדלת הראשית, east-west זה המסדרון - פורצים אוהבים מסדרונות.\""
  },
  pitfalls: [
    { en: "Applying default-deny egress without allowing DNS to kube-dns (UDP and TCP 53) - the entire namespace stops resolving names.", he: "להחיל default-deny egress בלי להתיר DNS ל-kube-dns (UDP ו-TCP 53) - כל ה-namespace מפסיק לעשות resolve." },
    { en: "Writing NetworkPolicies on a CNI that doesn't enforce them, giving a false sense of security. Test with a probe Pod.", he: "לכתוב NetworkPolicies על CNI שלא אוכף אותן, ולקבל תחושת ביטחון מזויפת. לבדוק עם Pod בדיקה." },
    { en: "Treating 'it's on the internal network' as authentication. Internal services still need authn/authz - SSRF and compromised Pods are internal too.", he: "להתייחס ל'זה ברשת הפנימית' כאל authentication. גם שירותים פנימיים צריכים authn/authz - SSRF ו-Pods פרוצים הם גם פנימיים." },
    { en: "Sharing one VPC/account between prod and dev 'to save money' - one leaked dev key becomes a prod incident.", he: "לחלוק VPC/account אחד בין prod ל-dev 'כדי לחסוך' - מפתח אחד שדלף מ-dev הופך לאירוע ב-prod." }
  ],
  interview: [
    {
      q: { en: "How would you lock down traffic in a Kubernetes namespace?", he: "איך תנעל את התעבורה ב-namespace של Kubernetes?" },
      a: { en: "Confirm the CNI enforces NetworkPolicy. Apply a default-deny for ingress and egress, then add explicit allows: DNS to kube-dns, ingress from the ingress controller namespace, egress to specific dependencies by label. Verify with probe Pods or Hubble/Calico flow logs, and roll out per namespace with observability first.", he: "לוודא שה-CNI אוכף NetworkPolicy. להחיל default deny ל-ingress ול-egress, ואז להוסיף allows מפורשים: DNS ל-kube-dns, ingress מה-namespace של ה-ingress controller, egress ל-dependencies ספציפיים לפי labels. לאמת עם Pods בדיקה או flow logs של Hubble/Calico, ולפרוס namespace אחרי namespace עם observability קודם." }
    },
    {
      q: { en: "What does zero trust mean in practice for a dev team?", he: "מה zero trust אומר בפועל לצוות פיתוח?" },
      a: { en: "Every service authenticates callers (mTLS or signed tokens) and authorizes per request, even internal ones. Humans access tools via SSO+MFA through an identity-aware proxy instead of a flat VPN. Credentials are short-lived and least-privilege, and the network still segments - but it's defense in depth, not the only check.", he: "כל שירות מאמת את מי שקורא לו (mTLS או טוקנים חתומים) ועושה authorization לכל בקשה, גם פנימית. בני אדם ניגשים לכלים עם SSO+MFA דרך identity-aware proxy במקום VPN שטוח. Credentials קצרי-חיים ועם least privilege, והרשת עדיין מחולקת - אבל זה defense in depth, לא הבדיקה היחידה." }
    }
  ],
  quiz: [
    {
      q: { en: "You applied a default-deny egress NetworkPolicy and now every Pod in the namespace fails with 'could not resolve host'. Fix?", he: "החלת NetworkPolicy של default deny ל-egress ועכשיו כל Pod ב-namespace נכשל עם 'could not resolve host'. מה התיקון?" },
      options: [
        { en: "Restart CoreDNS", he: "לעשות restart ל-CoreDNS" },
        { en: "Add an egress allow to kube-dns on UDP and TCP port 53", he: "להוסיף egress allow ל-kube-dns על UDP ו-TCP port 53" },
        { en: "Add an ingress allow from kube-dns", he: "להוסיף ingress allow מ-kube-dns" },
        { en: "Switch the Service type to LoadBalancer", he: "להחליף את סוג ה-Service ל-LoadBalancer" }
      ],
      answer: 1,
      explain: { en: "The Pods can't send DNS queries out. CoreDNS is fine; the DNS replies are return traffic, so no ingress rule is needed.", he: "ה-Pods לא יכולים לשלוח שאילתות DNS החוצה. CoreDNS תקין; התשובות של ה-DNS הן תעבורה חוזרת, אז לא צריך חוק ingress." }
    },
    {
      q: { en: "Traffic between your orders service and payments service is...", he: "תעבורה בין שירות ה-orders לשירות ה-payments היא..." },
      options: [
        { en: "North-south", he: "North-south" },
        { en: "DMZ traffic", he: "תעבורת DMZ" },
        { en: "East-west", he: "East-west" },
        { en: "Egress traffic to the Internet", he: "תעבורת egress לאינטרנט" }
      ],
      answer: 2,
      explain: { en: "Service-to-service inside your environment is east-west. North-south crosses the environment boundary.", he: "תעבורה בין שירותים בתוך הסביבה שלך היא east-west. North-south חוצה את גבול הסביבה." }
    },
    {
      q: { en: "Which approach gives admins shell access to private instances with zero inbound ports open?", he: "איזו גישה נותנת לאדמינים shell למכונות פרטיות עם אפס ports נכנסים פתוחים?" },
      options: [
        { en: "A bastion host with SSH restricted to the office IP", he: "Bastion host עם SSH מוגבל ל-IP של המשרד" },
        { en: "Opening port 22 on the private SG to the VPN CIDR", he: "לפתוח port 22 ב-SG הפרטי ל-CIDR של ה-VPN" },
        { en: "Giving each instance a public IP and using SSH keys", he: "לתת לכל instance IP ציבורי ולהשתמש במפתחות SSH" },
        { en: "AWS SSM Session Manager (or GCP IAP)", he: "AWS SSM Session Manager (או GCP IAP)" }
      ],
      answer: 3,
      explain: { en: "SSM's agent connects outbound to the service, so no inbound rule is needed, and access is IAM-controlled and logged. The other options all open port 22 somewhere.", he: "ה-agent של SSM מתחבר החוצה לשירות, אז לא צריך חוק נכנס, והגישה נשלטת ב-IAM ומתועדת. כל האפשרויות האחרות פותחות port 22 איפשהו." }
    }
  ],
  related: ["net-firewalls", "net-vpc", "k8s-namespaces-rbac", "cloud-iam-security"]
});

window.INFRA.lessons.push({
  id: "net-troubleshooting",
  track: "networking",
  order: 10,
  icon: "🩺",
  level: 2,
  minutes: 17,
  title: { en: "Network troubleshooting toolkit", he: "ארגז הכלים לדיבאג רשת" },
  tldr: {
    en: "Debug bottom-up and one hop at a time: does the name resolve? does the route exist? is the port open? does TLS succeed? does the app answer? Each question has its tool: dig, traceroute/mtr, nc, openssl/curl -v, curl -w.",
    he: "מדבגים מלמטה למעלה, hop אחרי hop: השם עושה resolve? יש route? ה-port פתוח? ה-TLS עובר? האפליקציה עונה? לכל שאלה יש כלי: dig, traceroute/mtr, nc, openssl/curl -v, curl -w."
  },
  intro: {
    en: `<p>"The API is down." Three words in the team's channel, and within a minute there are three theories. One person restarts the pods. Another is sure it's DNS, because it's always DNS. A third is already opening a ticket with the cloud provider. All of them are working hard, and nobody knows yet what is broken.</p>
<p>A good investigation looks almost boring next to that. It asks five small questions in a fixed order, and each answer rules out a whole part of the system. In this lesson we'll learn the order and the tool for each question, and we'll practise reading what the tools print. At the end we'll return to the channel and write a message that is worth more than three theories.</p>`,
    he: `<p>"ה-API למטה". כמה מילים בערוץ של הצוות, ותוך דקה יש שלוש תאוריות. מישהו עושה restart ל-pods. מישהו אחר בטוח שזה DNS, כי זה תמיד DNS. שלישי כבר פותח ticket אצל ספק הענן. כולם עובדים קשה, ואף אחד עוד לא יודע מה שבור.</p>
<p>חקירה טובה נראית כמעט משעממת לידם. היא שואלת חמש שאלות קטנות בסדר קבוע, וכל תשובה פוסלת חלק שלם מהמערכת. בשיעור הזה נלמד את הסדר ואת הכלי לכל שאלה, ונתרגל קריאה של מה שהכלים מדפיסים. בסוף נחזור לערוץ ונכתוב הודעה ששווה יותר משלוש תאוריות.</p>`
  },
  analogy: {
    en: "Network debugging is a plumber tracing a leak: don't rip the kitchen apart because the tap is dry. Check the water main (DNS), the pipes (routing), the valve (port/firewall), the filter (TLS), and only then the tap (the app). Every check you skip is a wall you'll knock down for nothing.",
    he: "דיבאג רשת זה כמו אינסטלטור שמחפש נזילה: לא מפרקים את המטבח כי הברז יבש. בודקים את הצינור הראשי (DNS), את הצנרת (routing), את הברז הראשי (port/firewall), את המסנן (TLS), ורק אז את הברז עצמו (האפליקציה). כל בדיקה שמדלגים עליה זה קיר שתשבור לחינם."
  },
  sections: [
    {
      h: { en: "Five questions, always in the same order", he: "חמש שאלות, תמיד באותו סדר" },
      body: {
        en: `<p>A request passes through several stages, and each one depends on the one before it. So start from the bottom, and don't move up until the current stage is proven:</p>
<ol>
<li><strong>Is it DNS?</strong> <code>dig +short api.example.com</code>. Is it the right IP? Do you get the same answer from the VPC or the Pod as from your laptop?</li>
<li><strong>Is there a route?</strong> <code>ip route get 10.0.2.11</code>, and then <code>traceroute</code> or <code>mtr</code>. Where does the path stop?</li>
<li><strong>Is the port open?</strong> <code>nc -zv api.example.com 443</code>. Did it succeed, was it refused, or did it time out?</li>
<li><strong>Is TLS OK?</strong> <code>openssl s_client -connect host:443 -servername host</code>. Is the chain valid, is the hostname right, has anything expired?</li>
<li><strong>Does the application answer?</strong> <code>curl -v</code>. What are the status code, the headers and the body, and how long did each stage take?</li>
</ol>
<p>You often don't need all five, because the error message tells you where to begin:</p>
<blockquote>💡 <em>Could not resolve host</em> is DNS. <em>Connection timed out</em> is a route or a firewall that drops packets. <em>Connection refused</em> means the host is up and nothing is listening. <em>SSL certificate problem</em> is TLS. <em>HTTP 502/503/504</em> means that you got all the way to a proxy, and the problem is behind it.</blockquote>
<p>And always note <em>where</em> you are testing from. "Works from my laptop, fails from the Pod" points to DNS inside the cluster, a NetworkPolicy or egress rules. "Fails from everywhere" points to the service itself or its load balancer.</p>
<p>DNS has <a href="#/lesson/net-dns">a lesson of its own</a>, so let's look closely at the tools for the other questions, starting with the route.</p>`,
        he: `<p>בקשה עוברת בכמה שלבים, וכל אחד מהם תלוי בקודם. לכן מתחילים מלמטה, ולא עולים שלב עד שהשלב הנוכחי הוכח:</p>
<ol>
<li><strong>זה DNS?</strong> <code>dig +short api.example.com</code>. זה ה-IP הנכון? האם מתקבלת אותה תשובה מה-VPC או מה-Pod ומהלפטופ שלך?</li>
<li><strong>יש route?</strong> <code>ip route get 10.0.2.11</code>, ואחר כך <code>traceroute</code> או <code>mtr</code>. איפה המסלול נעצר?</li>
<li><strong>ה-port פתוח?</strong> <code>nc -zv api.example.com 443</code>. הצליח, קיבל refused, או נגמר ב-timeout?</li>
<li><strong>ה-TLS תקין?</strong> <code>openssl s_client -connect host:443 -servername host</code>. השרשרת תקינה, ה-hostname נכון, משהו פג תוקף?</li>
<li><strong>האפליקציה עונה?</strong> <code>curl -v</code>. מה ה-status code, ה-headers וה-body, וכמה זמן לקח כל שלב?</li>
</ol>
<p>הרבה פעמים לא צריך את כל החמש, כי הודעת השגיאה אומרת לך מאיפה להתחיל:</p>
<blockquote>💡 השגיאה <em>Could not resolve host</em> היא DNS. השגיאה <em>Connection timed out</em> היא route או firewall שזורק packets. השגיאה <em>Connection refused</em> אומרת שהמכונה למעלה ואף אחד לא מאזין. השגיאה <em>SSL certificate problem</em> היא TLS. ואם קיבלת <em>HTTP 502/503/504</em>, הגעת עד ה-proxy והבעיה נמצאת מאחוריו.</blockquote>
<p>ותמיד שים לב <em>מאיפה</em> אתה בודק. "עובד מהלפטופ, נכשל מה-Pod" מצביע על DNS בתוך ה-cluster, על NetworkPolicy או על חוקי egress. "נכשל מכל מקום" מצביע על השירות עצמו או על ה-load balancer שלו.</p>
<p>ל-DNS יש <a href="#/lesson/net-dns">שיעור משלו</a>, אז בוא נסתכל מקרוב על הכלים של שאר השאלות, ונתחיל מהמסלול.</p>`
      }
    },
    {
      h: { en: "The route: ping, traceroute and mtr", he: "המסלול: ping, traceroute ו-mtr" },
      body: {
        en: `<p><strong>ping</strong> sends a small ICMP message and waits for the echo. A line such as <code>64 bytes from 10.0.2.11: icmp_seq=1 ttl=63 time=0.41 ms</code> tells you that the host answers and how long a round trip takes. Success is useful information. Failure isn't, because cloud Security Groups often block ICMP, so a ping that fails proves nothing about TCP 443.</p>
<p><strong>traceroute</strong> uses a clever trick to draw the path. Every packet has a TTL, a counter that goes down by one at each router. traceroute sends packets with TTL=1, 2, 3 and so on. Each time, the router that brings the counter to zero replies "time exceeded", and by doing so reveals itself. A line of <code>* * *</code> only says that this hop didn't answer. If later hops do, it isn't a problem. When a firewall blocks ICMP and UDP, <code>traceroute -T -p 443 host</code> does the same with TCP SYNs, which usually pass.</p>
<p><strong>mtr</strong> runs both again and again and shows the packet loss at each hop. Here is a real-looking output with 40.0% loss at hop 3. Would you call the Internet provider?</p>
<pre>$ mtr -rwc 50 api.example.com
HOST                    Loss%  Snt  Last   Avg  Best  Wrst
1. 192.168.1.1           0.0%   50   1.1   1.3   0.9   3.2
2. 10.200.0.1            0.0%   50   8.4   9.0   7.9  15.1
3. ae-12.isp.net        40.0%   50  11.2  11.0  10.1  13.4   &lt;- ICMP rate limit, ignore
4. edge.cdn.net          0.0%   50  12.0  12.3  11.5  14.0
5. api.example.com       0.0%   50  12.4  12.6  11.9  15.2</pre>
<p>You shouldn't. If hop 3 were really dropping 40% of the traffic, hops 4 and 5 would suffer too, because their packets pass through it. They show 0.0%. So router 3 forwards everything, and just limits how many ICMP replies it writes about itself. The reading rule is: loss that disappears later is noise, and loss that starts at some hop and continues to the end is real.</p>
<p>So the path is fine. Next we'd like to know what happens at the end of it, and how long it takes.</p>`,
        he: `<p><strong>ping</strong> שולח הודעת ICMP קטנה ומחכה להד. שורה כמו <code>64 bytes from 10.0.2.11: icmp_seq=1 ttl=63 time=0.41 ms</code> אומרת שהמכונה עונה, וכמה זמן לוקח round trip. הצלחה היא מידע מועיל. כישלון לא, כי Security Groups בענן חוסמים הרבה פעמים ICMP, ולכן ping שנכשל לא מוכיח כלום לגבי TCP 443.</p>
<p><strong>traceroute</strong> משתמש בטריק חכם כדי לצייר את המסלול. לכל packet יש TTL, מונה שיורד באחד בכל router. הכלי שולח packets עם TTL=1, 2, 3 וכן הלאה. בכל פעם, ה-router שמוריד את המונה לאפס עונה "time exceeded", וכך חושף את עצמו. שורה של <code>* * *</code> אומרת רק שה-hop הזה לא ענה. אם ה-hops שאחריו עונים, אין בעיה. כש-firewall חוסם ICMP ו-UDP, הפקודה <code>traceroute -T -p 443 host</code> עושה אותו דבר עם TCP SYNs, שבדרך כלל עוברים.</p>
<p><strong>mtr</strong> מריץ את שניהם שוב ושוב ומראה את ה-packet loss בכל hop. הנה פלט שנראה אמיתי, עם 40.0% loss ב-hop 3. היית מתקשר לספק האינטרנט?</p>
<pre>$ mtr -rwc 50 api.example.com
HOST                    Loss%  Snt  Last   Avg  Best  Wrst
1. 192.168.1.1           0.0%   50   1.1   1.3   0.9   3.2
2. 10.200.0.1            0.0%   50   8.4   9.0   7.9  15.1
3. ae-12.isp.net        40.0%   50  11.2  11.0  10.1  13.4   &lt;- ICMP rate limit, ignore
4. edge.cdn.net          0.0%   50  12.0  12.3  11.5  14.0
5. api.example.com       0.0%   50  12.4  12.6  11.9  15.2</pre>
<p>לא כדאי. אם hop 3 באמת היה זורק 40% מהתעבורה, גם hops 4 ו-5 היו סובלים, כי ה-packets שלהם עוברים דרכו. אצלם כתוב 0.0%. כלומר router 3 מעביר הכול, ורק מגביל כמה תשובות ICMP הוא כותב על עצמו. כלל הקריאה: loss שנעלם בהמשך הוא רעש, ו-loss שמתחיל ב-hop מסוים ונמשך עד הסוף הוא אמיתי.</p>
<p>אז המסלול תקין. עכשיו נרצה לדעת מה קורה בסוף שלו, וכמה זמן זה לוקח.</p>`
      }
    },
    {
      h: { en: "\"It's slow\": asking curl where the time went", he: "\"זה איטי\": לשאול את curl לאן הלך הזמן" },
      body: {
        en: `<p><code>curl -v</code> tells the whole story of a request: which IP it got, the TCP connection, the TLS version and certificate, the request headers (<code>&gt;</code>) and the response headers (<code>&lt;</code>). When there are many servers behind a load balancer and you want to test one of them, add <code>--resolve api.example.com:443:10.0.2.11</code>. curl will go straight to that machine and still send the right Host and SNI.</p>
<p>"It's down" is an easy complaint. "It's slow" is harder, because slowness can come from any stage. Luckily curl also has a stopwatch. This command prints when each stage ended, counted from the start:</p>
<pre>curl -o /dev/null -s -w 'dns:%{time_namelookup} tcp:%{time_connect} tls:%{time_appconnect} ttfb:%{time_starttransfer} total:%{time_total}
' https://api.example.com/health

dns:0.004 tcp:0.135 tls:0.270 ttfb:2.910 total:2.915</pre>
<p>Because the values accumulate, you subtract each one from the next. DNS took 4 ms (<code>dns</code>). The TCP connection took 131 ms more, one round trip to a far region (<code>tcp</code>). TLS added 135 ms, one more round trip, as expected from TLS 1.3. And then came <strong>2.6 s of waiting for the first byte</strong>. The network did its part quickly, and the server is what's slow. You can stop looking at routers and open the application's traces.</p>
<p>Another result would send you elsewhere. If <code>dns</code> were 5 s, check the resolvers, because a round 5 smells like a UDP query that timed out and was sent again. If <code>tcp</code> were huge, check the route, the distance and whether SYNs are being dropped.</p>
<p>And what if curl never connects at all? Then we need tools that look at the port itself.</p>`,
        he: `<p><code>curl -v</code> מספר את כל הסיפור של בקשה: איזה IP התקבל, חיבור ה-TCP, גרסת ה-TLS והתעודה, ה-headers של הבקשה (<code>&gt;</code>) וה-headers של התשובה (<code>&lt;</code>). כשיש הרבה שרתים מאחורי load balancer ואתה רוצה לבדוק אחד מהם, הוסף <code>--resolve api.example.com:443:10.0.2.11</code>. curl יפנה ישר למכונה הזו, ועדיין ישלח Host ו-SNI נכונים.</p>
<p>"זה למטה" היא תלונה קלה. "זה איטי" קשה יותר, כי האיטיות יכולה להגיע מכל שלב. למזלנו יש ל-curl גם שעון עצר. הפקודה הזו מדפיסה מתי הסתיים כל שלב, בספירה מההתחלה:</p>
<pre>curl -o /dev/null -s -w 'dns:%{time_namelookup} tcp:%{time_connect} tls:%{time_appconnect} ttfb:%{time_starttransfer} total:%{time_total}
' https://api.example.com/health

dns:0.004 tcp:0.135 tls:0.270 ttfb:2.910 total:2.915</pre>
<p>הערכים מצטברים, ולכן מחסרים כל אחד מהבא אחריו. ה-DNS לקח 4 ms (<code>dns</code>). חיבור ה-TCP לקח עוד 131 ms, כלומר round trip אחד ל-region רחוק (<code>tcp</code>). ה-TLS הוסיף 135 ms, עוד round trip אחד, כמו שמצפים מ-TLS 1.3. ואז הגיעו <strong>2.6 שניות של המתנה לבייט הראשון</strong>. הרשת עשתה את שלה מהר, ומי שאיטי הוא השרת. אפשר להפסיק להסתכל על routers ולפתוח את ה-traces של האפליקציה.</p>
<p>תוצאה אחרת הייתה שולחת אותך למקום אחר. אם <code>dns</code> היה 5 שניות, בדוק את ה-resolvers, כי 5 עגול מריח כמו שאילתת UDP שנגמרה ב-timeout ונשלחה שוב. אם <code>tcp</code> היה ענק, בדוק את המסלול, את המרחק, ואם SYNs נזרקים בדרך.</p>
<p>ומה אם curl בכלל לא מצליח להתחבר? אז צריך כלים שמסתכלים על ה-port עצמו.</p>`
      }
    },
    {
      h: { en: "The port, the listener and the wire", he: "ה-port, המאזין והחוט" },
      body: {
        en: `<p><strong>nc (netcat)</strong> knocks on a port: <code>nc -zv -w 3 db.internal 5432</code>. "succeeded" means TCP is open. "refused" means the host is up and nothing is listening. If it hangs until the timeout, something is dropping packets. In a minimal image without nc you can use bash alone, <code>timeout 3 bash -c '&lt;/dev/tcp/db.internal/5432' &amp;&amp; echo open</code>, or the old <code>telnet host 5432</code>.</p>
<p>If the answer was "refused", go to the server and ask who is listening. That's the job of <strong>ss</strong>, which replaced netstat: <code>ss -tlnp</code> lists the TCP listeners and their processes. The classic discovery is <code>127.0.0.1:8080</code>. The application is running and healthy, but it listens only on localhost, so nothing outside the machine or the Pod can reach it. You want to see <code>0.0.0.0:8080</code> or <code>*:8080</code>. A summary with <code>ss -s</code> is useful too: thousands of connections in <code>TIME-WAIT</code> or <code>CLOSE-WAIT</code> hint at connections that open and close too often, or at a leak.</p>
<p>And when the two sides tell different stories, <strong>tcpdump</strong> shows what really passed on the wire: <code>sudo tcpdump -i any -nn host 10.0.2.11 and port 5432</code>. SYNs that go out with no SYN-ACK coming back were dropped on the way. A SYN that comes in followed by a RST going out means nobody is listening. For a longer investigation, save to a file with <code>-w cap.pcap</code> and open it in Wireshark.</p>
<blockquote>⚠️ In Kubernetes, test from the right place, which is the Pod's own network. <code>kubectl debug -it pod/api-7d9 --image=nicolaka/netshoot --target=api</code> attaches a container with all these tools to that Pod's network stack, so you don't need to put curl into production images.</blockquote>
<p>Now return to the channel where three theories are competing, and imagine this message: "DNS is correct, and the route is clean. From the Pod, port 5432 on the DB times out, and from my laptop it opens. tcpdump on the Pod shows SYNs with no answer. Checking egress rules." It took a few minutes, and everyone knows where to look and what they can stop checking.</p>
<p>What to remember: DNS, route, port, TLS, application. Climb in this order, stop at the first "no", and write down where you tested from. To match every error message with its layer, continue to <a href="#/lesson/net-errors-by-layer">errors by layer</a>. To become fluent in tcpdump, continue to <a href="#/lesson/net-packet-capture">packet capture</a>.</p>`,
        he: `<p><strong>nc (netcat)</strong> דופק על port: <code>nc -zv -w 3 db.internal 5432</code>. התשובה "succeeded" אומרת ש-TCP פתוח. התשובה "refused" אומרת שהמכונה למעלה ואף אחד לא מאזין. אם הוא נתקע עד ה-timeout, משהו זורק packets. ב-image מינימלי בלי nc אפשר להסתדר עם bash לבד, <code>timeout 3 bash -c '&lt;/dev/tcp/db.internal/5432' &amp;&amp; echo open</code>, או עם <code>telnet host 5432</code> של פעם.</p>
<p>אם התשובה הייתה "refused", היכנס לשרת ושאל מי מאזין. זה התפקיד של <strong>ss</strong>, שהחליף את netstat: הפקודה <code>ss -tlnp</code> מציגה את ה-TCP listeners ואת התהליכים שלהם. התגלית הקלאסית היא <code>127.0.0.1:8080</code>. האפליקציה רצה ובריאה, אבל מאזינה רק על localhost, ולכן שום דבר מחוץ למכונה או ל-Pod לא יכול להגיע אליה. אתה רוצה לראות <code>0.0.0.0:8080</code> או <code>*:8080</code>. גם הסיכום של <code>ss -s</code> שימושי: אלפי חיבורים ב-<code>TIME-WAIT</code> או ב-<code>CLOSE-WAIT</code> רומזים על חיבורים שנפתחים ונסגרים יותר מדי, או על דליפה.</p>
<p>וכששני הצדדים מספרים סיפורים שונים, <strong>tcpdump</strong> מראה מה באמת עבר על החוט: <code>sudo tcpdump -i any -nn host 10.0.2.11 and port 5432</code>. אם יוצאים SYNs ולא חוזר SYN-ACK, הם נזרקו בדרך. אם נכנס SYN ויוצא RST, אף אחד לא מאזין. לחקירה ארוכה יותר, שמור לקובץ עם <code>-w cap.pcap</code> ופתח אותו ב-Wireshark.</p>
<blockquote>⚠️ ב-Kubernetes בודקים מהמקום הנכון, שהוא הרשת של ה-Pod עצמו. הפקודה <code>kubectl debug -it pod/api-7d9 --image=nicolaka/netshoot --target=api</code> מצמידה container עם כל הכלים האלה ל-network stack של ה-Pod הזה, כך שלא צריך להכניס curl ל-images של פרודקשן.</blockquote>
<p>עכשיו חזור לערוץ שבו מתחרות שלוש תאוריות, ודמיין את ההודעה הזו: "ה-DNS נכון והמסלול נקי. מה-Pod, החיבור ל-DB על port 5432 נגמר ב-timeout, ומהלפטופ שלי הוא נפתח. tcpdump ב-Pod מראה SYNs בלי תשובה. בודק את חוקי ה-egress". זה לקח כמה דקות, וכולם יודעים איפה להסתכל ומה כבר לא צריך לבדוק.</p>
<p>מה לזכור: DNS, מסלול, port, TLS, אפליקציה. עולים בסדר הזה, עוצרים ב"לא" הראשון, ורושמים מאיפה בדקנו. כדי להתאים לכל הודעת שגיאה את השכבה שלה, המשך אל <a href="#/lesson/net-errors-by-layer">שגיאות לפי שכבה</a>. כדי להשתלט על tcpdump, המשך אל <a href="#/lesson/net-packet-capture">לכידת packets</a>.</p>`
      }
    }
  ],
  diagram: `  "It's broken" - climb the ladder, stop at the first failing rung:

  [5] App answers?   curl -v / curl -w timings     -> 5xx, slow TTFB
  [4] TLS OK?        openssl s_client -servername  -> chain, expiry, SNI
  [3] Port open?     nc -zv host port / ss -tlnp   -> refused vs timeout
  [2] Route exists?  ip route get / mtr / traceroute -> where it stops
  [1] DNS right?     dig +short / dig @resolver    -> wrong/no IP
  [0] Ground truth:  tcpdump -i any -nn port X     -> what really hit the wire`,
  handsOn: [
    { cmd: "curl -o /dev/null -s -w 'dns:%{time_namelookup} tcp:%{time_connect} tls:%{time_appconnect} ttfb:%{time_starttransfer} total:%{time_total}\\n' https://example.com", what: { en: "Break a request's latency into DNS, TCP, TLS, server think-time and total.", he: "לפרק את ה-latency של בקשה ל-DNS, TCP, TLS, זמן החשיבה של השרת והסך הכל." } },
    { cmd: "nc -zv -w 3 example.com 443", what: { en: "Check if a TCP port is reachable and distinguish refused from timed out.", he: "לבדוק אם port של TCP זמין ולהבדיל בין refused ל-timeout." } },
    { cmd: "mtr -rwc 20 example.com", what: { en: "Get a 20-cycle report of every hop's loss and latency to the destination.", he: "לקבל דוח של 20 סבבים עם loss ו-latency לכל hop עד היעד." } },
    { cmd: "ss -tlnp", what: { en: "List listening TCP sockets with their processes - spot apps bound to 127.0.0.1 only.", he: "להציג sockets של TCP שמאזינים עם התהליכים שלהם - לזהות אפליקציות שמאזינות רק על 127.0.0.1." } },
    { cmd: "sudo tcpdump -i any -nn -c 20 port 53", what: { en: "Capture 20 DNS packets and see exactly which resolver your queries go to and what comes back.", he: "ללכוד 20 packets של DNS ולראות בדיוק לאיזה resolver השאילתות הולכות ומה חוזר." } }
  ],
  mnemonic: {
    en: "\"Do Robots Pass Tests Always?\" - DNS, Route, Port, TLS, App. Climb in that order and stop at the first 'no'.",
    he: "\"Do Robots Pass Tests Always?\" - DNS, Route, Port, TLS, App. עולים בסדר הזה ועוצרים ב'לא' הראשון."
  },
  pitfalls: [
    { en: "Declaring 'the network is down' because ping fails, when ICMP is simply blocked. Test the real port.", he: "להכריז ש'הרשת למטה' כי ping נכשל, כש-ICMP פשוט חסום. בודקים את ה-port האמיתי." },
    { en: "Reading mtr loss at an intermediate hop as the problem - if it doesn't persist to the last hop, it's ICMP rate limiting.", he: "לקרוא loss ב-hop באמצע ב-mtr כאילו זו הבעיה - אם הוא לא נמשך עד ה-hop האחרון, זה rate limiting של ICMP." },
    { en: "Testing from your laptop when the failing client is a Pod: different DNS, different routes, different firewall rules.", he: "לבדוק מהלפטופ כשהקליינט שנכשל הוא Pod: DNS אחר, routes אחרים, חוקי firewall אחרים." },
    { en: "An app listening on 127.0.0.1 inside a container - works with curl inside, unreachable from everywhere else.", he: "אפליקציה שמאזינה על 127.0.0.1 בתוך container - עובד עם curl מבפנים, לא נגיש מכל מקום אחר." }
  ],
  interview: [
    {
      q: { en: "A service in Kubernetes can't reach an external API. Walk through your debugging.", he: "שירות ב-Kubernetes לא מצליח להגיע ל-API חיצוני. תעבור על הדיבאג שלך." },
      a: { en: "Exec or kubectl debug into the Pod's network namespace. dig the hostname (CoreDNS, ndots, egress policy to DNS). nc -zv to the IP:443 - timeout suggests NetworkPolicy, SG or NAT/route issues; refused is unusual for a public API. Then curl -v for TLS (corporate CA, SNI) and HTTP status. Compare against the same commands from the node, and check the NAT Gateway and egress allowlists (the partner may allowlist only your NAT's IP).", he: "להיכנס עם exec או kubectl debug ל-network namespace של ה-Pod. dig ל-hostname (CoreDNS, ndots, egress policy ל-DNS). nc -zv ל-IP:443 - timeout מרמז על NetworkPolicy, SG או בעיית NAT/route; refused לא סביר ל-API ציבורי. אחר כך curl -v בשביל TLS (CA ארגוני, SNI) וה-status של HTTP. להשוות לאותן פקודות מה-node, ולבדוק את ה-NAT Gateway ו-allowlists של egress (השותף אולי מתיר רק את ה-IP של ה-NAT שלך)." }
    },
    {
      q: { en: "Users say the API is slow. How do you tell network slowness from app slowness?", he: "משתמשים אומרים שה-API איטי. איך מבדילים בין איטיות רשת לאיטיות של האפליקציה?" },
      a: { en: "curl -w timings from a client location: DNS, connect and TLS times reflect network/distance, while time_starttransfer minus time_appconnect is server processing. Compare with the app's own request-duration metrics or traces: if the server says 50 ms but clients see 2 s, look at the network, LB queueing or client side.", he: "מדידות curl -w ממיקום של קליינט: זמני DNS, connect ו-TLS משקפים רשת ומרחק, ו-time_starttransfer פחות time_appconnect הוא זמן העיבוד בשרת. להשוות למטריקות request duration או traces של האפליקציה: אם השרת אומר 50ms והקליינטים רואים 2 שניות, מסתכלים על הרשת, תורים ב-LB או צד הקליינט." }
    }
  ],
  quiz: [
    {
      q: { en: "nc -zv db.internal 5432 hangs for 30 seconds then times out. Most likely cause?", he: "nc -zv db.internal 5432 נתקע 30 שניות ואז timeout. מה הסיבה הסבירה?" },
      options: [
        { en: "Postgres isn't running on the host", he: "Postgres לא רץ על המכונה" },
        { en: "A firewall/Security Group or missing route is dropping the packets", he: "Firewall/Security Group או route חסר זורקים את ה-packets" },
        { en: "The TLS certificate is invalid", he: "תעודת ה-TLS לא תקינה" },
        { en: "The database password is wrong", he: "הסיסמה לדאטהבייס שגויה" }
      ],
      answer: 1,
      explain: { en: "A stopped Postgres on a reachable host gives an immediate 'refused'. TLS and passwords only matter after TCP connects. Silence means drops.", he: "Postgres שלא רץ על מכונה זמינה נותן 'refused' מיידי. TLS וסיסמאות רלוונטיים רק אחרי שה-TCP התחבר. שקט אומר זריקה." }
    },
    {
      q: { en: "curl -w shows dns:0.003 tcp:0.020 tls:0.045 ttfb:3.100. Where's the problem?", he: "curl -w מראה dns:0.003 tcp:0.020 tls:0.045 ttfb:3.100. איפה הבעיה?" },
      options: [
        { en: "DNS resolution", he: "DNS resolution" },
        { en: "Network latency to the server", he: "Latency ברשת לשרת" },
        { en: "The TLS handshake", he: "ה-TLS handshake" },
        { en: "Server-side processing (or what's behind it)", he: "העיבוד בצד השרת (או מה שמאחוריו)" }
      ],
      answer: 3,
      explain: { en: "Everything up to TLS completed in 45 ms; the remaining ~3 s is waiting for the first byte - the app, its DB, or an upstream it calls.", he: "כל מה שעד ה-TLS הסתיים ב-45ms; כ-3 השניות הנותרות הן המתנה לבייט הראשון - האפליקציה, ה-DB שלה, או upstream שהיא קוראת לו." }
    },
    {
      q: { en: "ss -tlnp in a container shows the app listening on 127.0.0.1:8080. What happens when the Service sends traffic to the Pod?", he: "ss -tlnp ב-container מראה שהאפליקציה מאזינה על 127.0.0.1:8080. מה קורה כשה-Service שולח תעבורה ל-Pod?" },
      options: [
        { en: "Connection refused - nothing listens on the Pod IP", he: "Connection refused - אף אחד לא מאזין על ה-IP של ה-Pod" },
        { en: "It works, localhost is the Pod", he: "זה עובד, localhost זה ה-Pod" },
        { en: "A TLS error", he: "שגיאת TLS" },
        { en: "A DNS NXDOMAIN", he: "DNS NXDOMAIN" }
      ],
      answer: 0,
      explain: { en: "Traffic arrives at the Pod IP (e.g. 10.244.1.7), and no socket is bound there, so the kernel replies RST. Bind to 0.0.0.0.", he: "התעבורה מגיעה ל-IP של ה-Pod (למשל 10.244.1.7), ואין שם socket מאזין, אז ה-kernel עונה RST. צריך להאזין על 0.0.0.0." }
    },
    {
      q: { en: "mtr shows 60% loss at hop 4 but 0% at hops 5-8 including the destination. What do you conclude?", he: "mtr מראה 60% loss ב-hop 4 אבל 0% ב-hops 5-8 כולל היעד. מה המסקנה?" },
      options: [
        { en: "Hop 4 is dropping 60% of your traffic", he: "Hop 4 זורק 60% מהתעבורה שלך" },
        { en: "The destination is overloaded", he: "היעד בעומס יתר" },
        { en: "Hop 4 rate-limits ICMP replies; there's no real loss", he: "Hop 4 מגביל תשובות ICMP; אין loss אמיתי" },
        { en: "DNS is failing intermittently", he: "DNS נכשל לסירוגין" }
      ],
      answer: 2,
      explain: { en: "Real loss at hop 4 would show at every later hop too. Routers deprioritize generating ICMP replies, which looks like loss only at that hop.", he: "loss אמיתי ב-hop 4 היה מופיע גם בכל ה-hops שאחריו. Routers נותנים עדיפות נמוכה לייצור תשובות ICMP, וזה נראה כמו loss רק ב-hop הזה." }
    }
  ],
  playground: "terminal",
  related: ["net-dns", "net-osi-tcpip", "net-firewalls", "net-http-tls"]
});

// ------------------------------------------------------------
// Glossary
// ------------------------------------------------------------
window.INFRA.glossary.push({ term: "OSI model", track: "networking", def: { en: "7-layer reference model (Physical to Application) used mainly as shared vocabulary: L2, L3, L4, L7.", he: "מודל ייחוס של 7 שכבות (מ-Physical עד Application) שמשמש בעיקר כשפה משותפת: L2, L3, L4, L7." }, lesson: "net-osi-tcpip" });
window.INFRA.glossary.push({ term: "TCP", track: "networking", def: { en: "Connection-oriented transport protocol: handshake, ordered and reliable delivery, flow and congestion control.", he: "פרוטוקול transport מבוסס חיבור: handshake, מסירה אמינה ובסדר, flow control ו-congestion control." }, lesson: "net-osi-tcpip" });
window.INFRA.glossary.push({ term: "UDP", track: "networking", def: { en: "Connectionless transport: tiny header, no handshake, no delivery guarantees. Used by DNS, video, QUIC.", he: "Transport בלי חיבור: header קטן, בלי handshake, בלי הבטחת מסירה. משמש DNS, וידאו, QUIC." }, lesson: "net-osi-tcpip" });
window.INFRA.glossary.push({ term: "MTU", track: "networking", def: { en: "Maximum packet size a link carries (1500 bytes on standard Ethernet); tunnels reduce the effective MTU.", he: "גודל ה-packet המקסימלי שקו מעביר (1500 בייט ב-Ethernet רגיל); tunnels מקטינים את ה-MTU האפקטיבי." }, lesson: "net-osi-tcpip" });
window.INFRA.glossary.push({ term: "CIDR", track: "networking", def: { en: "Notation like 10.0.0.0/16: address plus how many leading bits are the network. Size = 2^(32 - prefix).", he: "כתיבה כמו 10.0.0.0/16: כתובת ועוד כמה ביטים ראשונים שייכים לרשת. גודל = 2^(32 - prefix)." }, lesson: "net-ip-cidr" });
window.INFRA.glossary.push({ term: "RFC 1918", track: "networking", def: { en: "The private IPv4 ranges: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 - never routed on the public Internet.", he: "טווחי ה-IPv4 הפרטיים: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 - לא מנותבים באינטרנט הציבורי." }, lesson: "net-ip-cidr" });
window.INFRA.glossary.push({ term: "Subnet", track: "networking", def: { en: "A slice of a network's address range; in the cloud, a CIDR block inside a VPC that lives in one AZ.", he: "חלק מטווח הכתובות של רשת; בענן, בלוק CIDR בתוך VPC שחי ב-AZ אחד." }, lesson: "net-ip-cidr" });
window.INFRA.glossary.push({ term: "DNS", track: "networking", def: { en: "Distributed system that translates names to records (IPs, aliases, mail servers) with caching by TTL.", he: "מערכת מבוזרת שמתרגמת שמות לרשומות (IPs, aliases, שרתי מייל) עם caching לפי TTL." }, lesson: "net-dns" });
window.INFRA.glossary.push({ term: "TTL (DNS)", track: "networking", def: { en: "How many seconds resolvers may cache a DNS answer; lower it before migrations.", he: "כמה שניות resolvers רשאים לשמור תשובת DNS ב-cache; מורידים אותו לפני מיגרציות." }, lesson: "net-dns" });
window.INFRA.glossary.push({ term: "CNAME", track: "networking", def: { en: "DNS record aliasing one name to another name; not allowed at the zone apex (use ALIAS).", he: "רשומת DNS שמפנה שם אחד לשם אחר; אסורה ב-apex של ה-zone (משתמשים ב-ALIAS)." }, lesson: "net-dns" });
window.INFRA.glossary.push({ term: "TLS", track: "networking", def: { en: "Protocol that encrypts traffic and authenticates the server (optionally the client) using certificates.", he: "פרוטוקול שמצפין תעבורה ומאמת את השרת (ואופציונלית את הקליינט) באמצעות תעודות." }, lesson: "net-http-tls" });
window.INFRA.glossary.push({ term: "SNI", track: "networking", def: { en: "Server Name Indication: the hostname sent in the TLS ClientHello so one IP can serve many certificates.", he: "Server Name Indication: ה-hostname שנשלח ב-ClientHello של TLS כדי ש-IP אחד יוכל להגיש הרבה תעודות." }, lesson: "net-http-tls" });
window.INFRA.glossary.push({ term: "mTLS", track: "networking", def: { en: "Mutual TLS: both client and server present and verify certificates, giving cryptographic identity to both sides.", he: "Mutual TLS: גם הקליינט וגם השרת מציגים ומאמתים תעודות, וכך לשני הצדדים יש זהות קריפטוגרפית." }, lesson: "net-http-tls" });
window.INFRA.glossary.push({ term: "HTTP/3 (QUIC)", track: "networking", def: { en: "HTTP over QUIC on UDP: independent streams, built-in TLS 1.3, no TCP head-of-line blocking.", he: "HTTP מעל QUIC על UDP: streams בלתי תלויים, TLS 1.3 מובנה, בלי head-of-line blocking של TCP." }, lesson: "net-http-tls" });
window.INFRA.glossary.push({ term: "L4 load balancer", track: "networking", def: { en: "Balances TCP/UDP connections using IPs and ports only (e.g. AWS NLB, kube-proxy).", he: "מאזן חיבורי TCP/UDP לפי IPs ו-ports בלבד (למשל AWS NLB, kube-proxy)." }, lesson: "net-load-balancing" });
window.INFRA.glossary.push({ term: "L7 load balancer", track: "networking", def: { en: "Balances individual HTTP/gRPC requests and can route by host, path and headers (e.g. ALB, nginx, Envoy).", he: "מאזן בקשות HTTP/gRPC בודדות ויכול לנתב לפי host, path ו-headers (למשל ALB, nginx, Envoy)." }, lesson: "net-load-balancing" });
window.INFRA.glossary.push({ term: "Health check", track: "networking", def: { en: "Periodic probe by a load balancer that removes failing backends from rotation.", he: "בדיקה תקופתית של load balancer שמוציאה backends כושלים מהסבב." }, lesson: "net-load-balancing" });
window.INFRA.glossary.push({ term: "Consistent hashing", track: "networking", def: { en: "Hashing scheme where adding/removing a node remaps only ~1/N of keys; key for caches and sharding.", he: "שיטת hashing שבה הוספה או הסרה של node ממפה מחדש רק כ-1/N מהמפתחות; קריטי ל-caches ול-sharding." }, lesson: "net-load-balancing" });
window.INFRA.glossary.push({ term: "Anycast", track: "networking", def: { en: "Announcing the same IP from many locations via BGP so users are routed to the nearest one.", he: "הכרזה על אותו IP מהרבה מקומות דרך BGP כך שמשתמשים מנותבים לקרוב ביותר." }, lesson: "net-load-balancing" });
window.INFRA.glossary.push({ term: "Reverse proxy", track: "networking", def: { en: "Server that sits in front of backends and accepts client traffic on their behalf (nginx, Envoy, CDN).", he: "שרת שיושב מול ה-backends ומקבל תעבורה מקליינטים בשמם (nginx, Envoy, CDN)." }, lesson: "net-proxies-cdn" });
window.INFRA.glossary.push({ term: "CDN", track: "networking", def: { en: "Global network of edge caches that serves content close to users and shields the origin.", he: "רשת גלובלית של edge caches שמגישה תוכן קרוב למשתמשים ומגנה על ה-origin." }, lesson: "net-proxies-cdn" });
window.INFRA.glossary.push({ term: "Cache-Control", track: "networking", def: { en: "HTTP header controlling who may cache a response and for how long (max-age, s-maxage, no-store...).", he: "Header של HTTP שקובע מי רשאי לשמור תשובה ב-cache ולכמה זמן (max-age, s-maxage, no-store...)." }, lesson: "net-proxies-cdn" });
window.INFRA.glossary.push({ term: "VPC", track: "networking", def: { en: "Virtual Private Cloud: your isolated private network in a cloud region, split into subnets.", he: "Virtual Private Cloud: הרשת הפרטית והמבודדת שלך ב-region בענן, מחולקת ל-subnets." }, lesson: "net-vpc" });
window.INFRA.glossary.push({ term: "NAT Gateway", track: "networking", def: { en: "Managed service letting private subnets make outbound connections; billed per hour and per GB processed.", he: "שירות מנוהל שמאפשר ל-subnets פרטיים ליזום חיבורים החוצה; מחויב לפי שעה ולפי GB שעובר." }, lesson: "net-vpc" });
window.INFRA.glossary.push({ term: "Internet Gateway", track: "networking", def: { en: "VPC component that connects public subnets to the Internet; a subnet routing 0.0.0.0/0 to it is public.", he: "רכיב VPC שמחבר subnets ציבוריים לאינטרנט; subnet שמנתב 0.0.0.0/0 אליו הוא ציבורי." }, lesson: "net-vpc" });
window.INFRA.glossary.push({ term: "Transit Gateway", track: "networking", def: { en: "Regional hub router connecting many VPCs and VPNs with central route tables (transitive routing).", he: "Router מרכזי אזורי שמחבר הרבה VPCs ו-VPNs עם route tables מרכזיים (ניתוב טרנזיטיבי)." }, lesson: "net-vpc" });
window.INFRA.glossary.push({ term: "PrivateLink", track: "networking", def: { en: "Exposes a service as a private endpoint IP inside a consumer's VPC, even with overlapping CIDRs.", he: "חושף שירות כ-IP של endpoint פרטי בתוך ה-VPC של הצרכן, גם עם CIDRs חופפים." }, lesson: "net-vpc" });
window.INFRA.glossary.push({ term: "Security Group", track: "networking", def: { en: "Stateful, allow-only virtual firewall attached to network interfaces; can reference other SGs.", he: "Firewall וירטואלי stateful עם allow בלבד שמחובר ל-network interfaces; יכול להפנות ל-SGs אחרים." }, lesson: "net-firewalls" });
window.INFRA.glossary.push({ term: "NACL", track: "networking", def: { en: "Stateless subnet-level ACL with numbered allow/deny rules evaluated lowest-first, first match wins.", he: "ACL ברמת subnet שהוא stateless, עם חוקי allow/deny ממוספרים שנבדקים מהנמוך, ההתאמה הראשונה קובעת." }, lesson: "net-firewalls" });
window.INFRA.glossary.push({ term: "WAF", track: "networking", def: { en: "Web Application Firewall: L7 filter that inspects HTTP for SQL injection, XSS, bots and floods.", he: "Web Application Firewall: מסנן L7 שבודק HTTP ל-SQL injection, XSS, בוטים והצפות." }, lesson: "net-firewalls" });
window.INFRA.glossary.push({ term: "NetworkPolicy", track: "networking", def: { en: "Kubernetes object that restricts Pod ingress/egress by labels, namespaces and ports (enforced by the CNI).", he: "אובייקט Kubernetes שמגביל ingress/egress של Pods לפי labels, namespaces ו-ports (נאכף על ידי ה-CNI)." }, lesson: "net-isolation" });
window.INFRA.glossary.push({ term: "Zero trust", track: "networking", def: { en: "Security model where network location grants no trust; every request is authenticated and authorized.", he: "מודל אבטחה שבו מיקום ברשת לא נותן אמון; כל בקשה עוברת authentication ו-authorization." }, lesson: "net-isolation" });
window.INFRA.glossary.push({ term: "East-west traffic", track: "networking", def: { en: "Traffic between services inside your environment, as opposed to north-south traffic in/out of it.", he: "תעבורה בין שירותים בתוך הסביבה, בניגוד לתעבורת north-south שנכנסת ויוצאת ממנה." }, lesson: "net-isolation" });
window.INFRA.glossary.push({ term: "Bastion host", track: "networking", def: { en: "A hardened jump server used to reach private machines; increasingly replaced by SSM/IAP.", he: "שרת קפיצה מוקשח שמשמש להגיע למכונות פרטיות; מוחלף יותר ויותר ב-SSM/IAP." }, lesson: "net-isolation" });
window.INFRA.glossary.push({ term: "tcpdump", track: "networking", def: { en: "CLI packet capture tool showing exactly what crosses a network interface.", he: "כלי CLI ללכידת packets שמראה בדיוק מה עובר ב-network interface." }, lesson: "net-troubleshooting" });
