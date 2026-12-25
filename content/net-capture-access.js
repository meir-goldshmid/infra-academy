/* Network tracing and access: packet capture (tcpdump, Wireshark), tracing the path (traceroute, mtr, curl -w),
   collecting traffic for security (mirroring, TAPs, NetFlow/IPFIX/sFlow, flow logs) and getting onto a cloud VM from the command line. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track, lesson, def: b(en, he) }, aliases ? { aliases } : {}));

// ================================================================== 1. Packet capture
const capHandshake = pre(`
$ sudo tcpdump -i eth0 -nn 'host 10.0.2.15 and tcp port 443'
listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
10:15:02.114201 IP 10.0.1.20.51834 > 10.0.2.15.443: Flags [S], seq 2918471023, win 64240, options [mss 1460,sackOK,TS val 4113 ecr 0,nop,wscale 7], length 0
10:15:02.114843 IP 10.0.2.15.443 > 10.0.1.20.51834: Flags [S.], seq 1180921455, ack 2918471024, win 65160, options [mss 1460,sackOK,TS val 9921 ecr 4113,nop,wscale 7], length 0
10:15:02.114871 IP 10.0.1.20.51834 > 10.0.2.15.443: Flags [.], ack 1, win 502, length 0
10:15:02.115402 IP 10.0.1.20.51834 > 10.0.2.15.443: Flags [P.], seq 1:518, ack 1, win 502, length 517
10:15:02.116950 IP 10.0.2.15.443 > 10.0.1.20.51834: Flags [P.], seq 1:2897, ack 518, win 506, length 2896
10:15:02.240112 IP 10.0.1.20.51834 > 10.0.2.15.443: Flags [F.], seq 1204, ack 5530, win 501, length 0
10:15:02.240600 IP 10.0.2.15.443 > 10.0.1.20.51834: Flags [F.], seq 5530, ack 1205, win 506, length 0
10:15:02.240622 IP 10.0.1.20.51834 > 10.0.2.15.443: Flags [.], ack 5531, win 501, length 0
(TCP options trimmed after the handshake)`);
const capFailures = pre(`
# 1) DROP: a firewall or security group silently discards the SYN
10:20:01.000 IP 10.0.1.20.40112 > 10.0.2.15.5432: Flags [S], seq 77120, win 64240, length 0
10:20:02.010 IP 10.0.1.20.40112 > 10.0.2.15.5432: Flags [S], seq 77120, win 64240, length 0
10:20:04.090 IP 10.0.1.20.40112 > 10.0.2.15.5432: Flags [S], seq 77120, win 64240, length 0
10:20:08.250 IP 10.0.1.20.40112 > 10.0.2.15.5432: Flags [S], seq 77120, win 64240, length 0
client: "Connection timed out" (after ~2 min with the Linux default of 6 SYN retries)

# 2) REJECT with TCP reset: the host is there, nothing listens (or a firewall sends RST)
10:21:00.000000 IP 10.0.1.20.40114 > 10.0.2.15.5432: Flags [S], seq 88110, win 64240, length 0
10:21:00.000412 IP 10.0.2.15.5432 > 10.0.1.20.40114: Flags [R.], seq 0, ack 88111, win 0, length 0
client: "Connection refused" (in under a millisecond)

# 3) REJECT with ICMP: a router or firewall answers instead of the host
10:22:00.000391 IP 10.0.2.1 > 10.0.1.20: ICMP host 10.0.2.15 unreachable - admin prohibited filter, length 68
client: "No route to host"

# DNS in the same capture
10:30:00.100 IP 10.0.1.20.41234 > 10.0.0.2.53: 4521+ A? api.example.com. (33)
10:30:00.102 IP 10.0.0.2.53 > 10.0.1.20.41234: 4521 1/0/0 A 203.0.113.10 (49)
10:30:05.300 IP 10.0.0.2.53 > 10.0.1.20.41240: 4522 NXDomain 0/1/0 (108)`);
const capFiles = pre(`
# write raw packets to a file (no decoding cost), only the first 128 bytes of each
sudo tcpdump -i eth0 -nn -s 128 -w /var/tmp/api.pcap 'tcp port 8080'

# ring buffer: 10 files of 100 MB, the oldest is overwritten (bounded disk)
sudo tcpdump -i eth0 -nn -C 100 -W 10 -w /var/tmp/ring.pcap 'tcp port 8080'

# a new file every hour, named by time
sudo tcpdump -i eth0 -nn -G 3600 -w '/var/tmp/cap-%Y%m%d-%H%M.pcap' 'tcp port 8080'

# read it back with a display filter (Wireshark syntax) in tshark
tshark -r /var/tmp/api.pcap -Y 'tcp.analysis.retransmission || tcp.flags.reset == 1'`);
const capK8s = pre(`
# A) the node: a debug pod in the node's network namespace (hostNetwork)
kubectl debug node/ip-10-0-3-17 -it --image=nicolaka/netshoot --profile=sysadmin
tcpdump -i any -nn 'port 8080'          # sees every pod on this node

# B) one pod: an ephemeral container that shares the pod's network namespace
kubectl debug -it pod/web-7d9f -n shop --image=nicolaka/netshoot \\
  --profile=netadmin --target=web
tcpdump -i eth0 -nn -w /tmp/web.pcap 'port 8080'

# C) from the node shell: enter only the pod's network namespace
PID=$(crictl inspect --output go-template --template '{{.info.pid}}' \\
      $(crictl ps --name web -q))
nsenter -t $PID -n tcpdump -i eth0 -nn 'port 8080'

# D) the krew plugin ksniff streams a capture to Wireshark or a file
kubectl sniff web-7d9f -n shop -f 'port 8080' -o web.pcap`);
const capTls = pre(`
# your OWN client: write TLS session keys, capture, then decrypt in Wireshark/tshark
export SSLKEYLOGFILE=$HOME/tls-keys.log
sudo tcpdump -i any -nn -w /tmp/tls.pcap 'host api.example.com' &
curl -s https://api.example.com/health > /dev/null
tshark -r /tmp/tls.pcap -o tls.keylog_file:$HOME/tls-keys.log -Y http -T fields -e http.request.uri`);

INFRA.lessons.push({
  id: "net-packet-capture", track: "networking", order: 210, icon: "🦈", level: 2, minutes: 17,
  title: b("Packet Capture with tcpdump and Wireshark", "להקליט packets עם tcpdump ו-Wireshark"),
  tldr: b("A capture is the network's flight recorder: the kernel hands you a copy of every packet that matches a filter. Filter early with BPF (tcpdump), filter again later with display filters (Wireshark), and learn to read four shapes: a handshake, a drop (repeated SYNs), a reject (RST or ICMP) and DNS. Captures are full of secrets, so treat the file like a password.",
          "Capture הוא קופסה שחורה של הרשת: ה-kernel נותן לך עותק של כל packet שמתאים ל-filter. מסננים מוקדם עם BPF ב-tcpdump, מסננים שוב אחר כך עם display filters ב-Wireshark, ולומדים לזהות ארבע צורות: handshake, drop (אותו SYN שוב ושוב), reject (RST או ICMP) ו-DNS. קובץ capture מלא בסודות, אז מתייחסים אליו כמו לסיסמה."),
  intro: b(`<p>The app team says the database is slow. The database team says its graphs are fine, and that the app is slow. Both have logs that prove it. The meeting has been going on for half an hour.</p>
<p>There is one witness that nobody has asked: the network itself. In this lesson we'll record the packets between the two machines and learn to read them. By the end you'll recognise a healthy connection, a drop and a refusal at a glance, know how to do the same inside Kubernetes, and know what not to do with the file afterwards.</p>`,
           `<p>צוות האפליקציה אומר שה-database איטי. צוות ה-database אומר שהגרפים שלו תקינים, ושהאפליקציה איטית. לשניהם יש לוגים שמוכיחים את זה, והישיבה נמשכת כבר חצי שעה.</p>
<p>יש עד אחד שאף אחד לא שאל: הרשת עצמה. בשיעור הזה נקליט את ה-packets בין שתי המכונות ונלמד לקרוא אותם. בסוף תזהה במבט אחד חיבור תקין, drop וסירוב, תדע לעשות את אותו דבר בתוך Kubernetes, ותדע מה אסור לעשות עם הקובץ אחר כך.</p>`),
  analogy: b("Logs are what each person says happened. A capture is the security camera in the corridor: it doesn't care what the app thinks, it shows who walked to which door, whether the door opened, and how long they waited. When two teams argue whose side is broken, the camera ends the argument.",
             "לוגים הם מה שכל אחד מספר שקרה. Capture הוא מצלמת האבטחה במסדרון: לא מעניין אותה מה האפליקציה חושבת, היא מראה מי הלך לאיזו דלת, אם הדלת נפתחה וכמה זמן הוא חיכה. כששני צוותים מתווכחים של מי הצד השבור, המצלמה סוגרת את הוויכוח."),
  sections: [
    sec("What a capture really is", "מה זה capture באמת",
      `<p>A capture is a copy of the packets that pass through a network interface. <code>tcpdump</code>, <code>tshark</code> and Wireshark all make it the same way, with a library called <strong>libpcap</strong>. It opens a raw socket and attaches a small filter program, written in <strong>BPF</strong>, inside the kernel. The kernel runs that program on every packet, and copies only the matches into a ring buffer that the tool reads.</p>
<p>So the filter runs before the copy. A tight filter is the difference between 0.1% CPU and dropped packets. If tcpdump ends with <code>1532 packets dropped by kernel</code>, your filter was too wide or the disk too slow, and the capture has holes.</p>
<p><strong>Where you capture decides what you see.</strong> On the client you see what it sent, and on the server you see what arrived. Capture on both sides and compare: a SYN that left and never arrived was eaten in the middle.</p>
<p>In our meeting, 60 seconds on the app host are enough. The query left at 10:15:02.115 and the answer came back at 10:15:04.900. Now everybody looks at the database.</p>
<p>Before you try it, a few practical details:</p>
<ul><li>You need root, or the <code>CAP_NET_RAW</code> capability.</li><li><code>-i any</code> captures all interfaces (on Linux).</li><li><code>-nn</code> skips DNS and port-name lookups, so the capture itself doesn't create DNS traffic.</li><li>Outgoing checksums often look "incorrect", because the network card fills them in after the copy (checksum offload). That is normal, not your bug.</li></ul>
<p>The filter matters this much, so let's see how to write one.</p>`,
      `<p>capture הוא עותק של ה-packets שעוברים בממשק רשת. הכלים <code>tcpdump</code>, <code>tshark</code> ו-Wireshark יוצרים אותו באותה דרך, עם ספרייה בשם <strong>libpcap</strong>. היא פותחת raw socket ומצמידה תוכנית סינון קטנה, שכתובה ב-<strong>BPF</strong>, בתוך ה-kernel. ה-kernel מריץ את התוכנית על כל packet, ומעתיק רק את מה שמתאים ל-ring buffer שהכלי קורא ממנו.</p>
<p>כלומר ה-filter רץ לפני ההעתקה. filter הדוק הוא ההבדל בין 0.1% CPU לבין packets שהולכים לאיבוד. אם tcpdump מסיים עם <code>1532 packets dropped by kernel</code>, ה-filter היה רחב מדי או שהדיסק איטי מדי, ויש חורים בהקלטה.</p>
<p><strong>איפה אתה מקליט קובע מה תראה.</strong> על ה-client רואים מה הוא שלח, ועל השרת רואים מה הגיע. מקליטים בשני הצדדים ומשווים: SYN שיצא ולא הגיע נבלע איפשהו באמצע.</p>
<p>בישיבה שלנו מספיקות 60 שניות על השרת של האפליקציה. השאילתה יצאה ב-10:15:02.115 והתשובה חזרה ב-10:15:04.900. עכשיו כולם מסתכלים על ה-database.</p>
<p>לפני שאתה מנסה, כמה פרטים מעשיים:</p>
<ul><li>צריך root, או את ה-capability <code>CAP_NET_RAW</code>.</li><li>הדגל <code>-i any</code> מקליט מכל הממשקים (ב-Linux).</li><li>הדגל <code>-nn</code> מדלג על תרגום שמות ו-ports, כדי שההקלטה עצמה לא תייצר תעבורת DNS.</li><li>checksums של packets יוצאים נראים לפעמים "שגויים", כי כרטיס הרשת ממלא אותם אחרי ההעתקה (checksum offload). זה תקין, לא באג שלך.</li></ul>
<p>אם ה-filter כל כך חשוב, נראה איך כותבים אחד.</p>`),
    sec("Two kinds of filter, and capture files", "שני סוגי filter, וקבצי capture",
      `<p>There are two filter languages, and mixing them up is a classic beginner's error. One decides what gets recorded. The other only decides what you look at. Compare the syntax row:</p>
<table><tr><th></th><th>Capture filter (BPF)</th><th>Display filter (Wireshark)</th></tr><tr><td><strong>Used by</strong></td><td>tcpdump, Wireshark "Capture options"</td><td>Wireshark, <code>tshark -Y</code></td></tr><tr><td><strong>When</strong></td><td>Before the copy. What doesn't match is gone forever</td><td>After. Hides packets, the file keeps them</td></tr><tr><td><strong>Syntax</strong></td><td><code>host 10.0.2.15 and tcp port 443</code></td><td><code>ip.addr == 10.0.2.15 &amp;&amp; tcp.port == 443</code></td></tr><tr><td><strong>Knows protocols?</strong></td><td>Only headers and offsets</td><td>Thousands of fields: <code>http.response.code == 503</code>, <code>dns.flags.rcode != 0</code>, <code>tls.handshake.extensions_server_name</code></td></tr></table>
<p>What a capture filter throws away is gone forever, so be generous there and strict later. The working pattern is: capture with a <em>loose</em> BPF filter into a file on the server, copy the file to your laptop, and dig with display filters in Wireshark.</p>
<p>These are the commands for it. The last one reads a file back, the others write one:</p>
${capFiles}
<p><code>-w</code> writes raw packets in the pcap format, and <code>-r</code> reads them. Writing is cheaper than printing. <code>-s</code> is the <strong>snaplen</strong>, how many bytes of each packet to keep. The default is 262144, the whole packet. <code>-s 128</code> keeps the headers, is smaller and leaks less data.</p>
<p>The other flags protect the disk. <code>-C</code> (size in millions of bytes) with <code>-W</code> (file count) makes a ring buffer, and <code>-G</code> starts a new file every so many seconds. With <code>-G</code> alone, old files stay, so delete them or limit the time. Without any limit, a busy capture fills the disk.</p>
<p>You have a file. Now, what do the lines in it mean?</p>`,
      `<p>יש שתי שפות סינון, והבלבול ביניהן הוא טעות קלאסית של מתחילים. אחת קובעת מה יוקלט. השנייה קובעת רק על מה תסתכל. השווה את שורת התחביר:</p>
<table><tr><th></th><th>Capture filter (BPF)</th><th>Display filter (Wireshark)</th></tr><tr><td><strong>מי משתמש בו</strong></td><td>tcpdump, ו-"Capture options" של Wireshark</td><td>Wireshark ו-<code>tshark -Y</code></td></tr><tr><td><strong>מתי</strong></td><td>לפני ההעתקה. מה שלא מתאים נעלם לתמיד</td><td>אחרי. מסתיר packets, והקובץ שומר אותם</td></tr><tr><td><strong>תחביר</strong></td><td><code>host 10.0.2.15 and tcp port 443</code></td><td><code>ip.addr == 10.0.2.15 &amp;&amp; tcp.port == 443</code></td></tr><tr><td><strong>מכיר פרוטוקולים?</strong></td><td>רק headers ו-offsets</td><td>אלפי שדות: <code>http.response.code == 503</code>, <code>dns.flags.rcode != 0</code>, <code>tls.handshake.extensions_server_name</code></td></tr></table>
<p>מה ש-capture filter זורק נעלם לתמיד, ולכן שם נדיבים, ומחמירים אחר כך. שיטת העבודה: מקליטים עם BPF filter <em>רחב יחסית</em> לקובץ על השרת, מעתיקים את הקובץ למחשב שלך, וחופרים עם display filters ב-Wireshark.</p>
<p>אלה הפקודות. האחרונה קוראת קובץ, והאחרות כותבות אותו:</p>
${capFiles}
<p>הדגל <code>-w</code> כותב packets גולמיים בפורמט pcap, ו-<code>-r</code> קורא אותם. כתיבה לקובץ זולה יותר מהדפסה למסך. הדגל <code>-s</code> הוא ה-<strong>snaplen</strong>: כמה bytes לשמור מכל packet. ברירת המחדל היא 262144, כלומר ה-packet כולו. עם <code>-s 128</code> נשמרים רק ה-headers, הקובץ קטן יותר ודולף פחות מידע.</p>
<p>שאר הדגלים מגינים על הדיסק. <code>-C</code> (גודל במיליוני bytes) יחד עם <code>-W</code> (מספר קבצים) יוצרים ring buffer, ו-<code>-G</code> פותח קובץ חדש כל כמה שניות שתבחר. עם <code>-G</code> לבדו הקבצים הישנים נשארים, ולכן מוחקים אותם או מגבילים את הזמן. בלי שום הגבלה, capture על שרת עמוס ממלא את הדיסק.</p>
<p>יש לך קובץ. מה אומרות השורות שבו?</p>`),
    sec("Reading tcpdump: the handshake and the flags", "לקרוא tcpdump: ה-handshake וה-flags",
      `<p>Start with a healthy connection, so you'll notice when something is missing. Each line is: time, <code>src.port &gt; dst.port</code>, flags, sequence numbers, window, length. Here a client opens HTTPS to a server. For now read only the flags, the letters in square brackets:</p>
${capHandshake}
<p>Three lines to say hello, two with data, three to say goodbye. These are the flags you'll meet:</p>
<table><tr><th>Flag</th><th>Meaning</th><th>Where you see it</th></tr><tr><td><code>[S]</code></td><td>SYN: "let's talk"</td><td>First packet of every connection</td></tr><tr><td><code>[S.]</code></td><td>SYN + ACK (the dot means ACK)</td><td>The server agrees. If you never see it, the SYN didn't arrive or the answer didn't return</td></tr><tr><td><code>[.]</code></td><td>Plain ACK</td><td>Third step of the handshake, and acknowledgements</td></tr><tr><td><code>[P.]</code></td><td>PUSH + ACK: data</td><td>Requests and responses; <code>length</code> is the payload size</td></tr><tr><td><code>[F.]</code></td><td>FIN: "I'm done sending"</td><td>Clean close, one from each side</td></tr><tr><td><code>[R]</code> / <code>[R.]</code></td><td>RST: "this connection doesn't exist"</td><td>Closed port, a killed process, a firewall or LB resetting, idle timeout on a NAT</td></tr></table>
<p>The numbers tell more. After the first lines tcpdump shows <strong>relative</strong> sequence numbers, so <code>seq 1:518</code> means bytes 1 to 517. And the time between <code>[S]</code> and <code>[S.]</code> on the client is one network round trip. Here it's 0.6 ms, so both hosts are in the same zone.</p>
<p>This is what good looks like. The interesting captures are the ones where the second line never comes.</p>`,
      `<p>נתחיל מחיבור תקין, כדי שתשים לב כשמשהו חסר. כל שורה היא: זמן, <code>src.port &gt; dst.port</code>, flags, מספרי sequence, window ואורך. כאן client פותח HTTPS מול שרת. בינתיים קרא רק את ה-flags, האותיות בסוגריים המרובעים:</p>
${capHandshake}
<p>שלוש שורות כדי להגיד שלום, שתיים עם נתונים, ושלוש כדי להיפרד. אלה ה-flags שתפגוש:</p>
<table><tr><th>Flag</th><th>משמעות</th><th>איפה רואים אותו</th></tr><tr><td><code>[S]</code></td><td>SYN: "בוא נדבר"</td><td>ה-packet הראשון של כל חיבור</td></tr><tr><td><code>[S.]</code></td><td>SYN ו-ACK (הנקודה מסמנת ACK)</td><td>השרת מסכים. אם הוא לא מופיע, ה-SYN לא הגיע או שהתשובה לא חזרה</td></tr><tr><td><code>[.]</code></td><td>ACK בלבד</td><td>השלב השלישי של ה-handshake, ואישורי קבלה</td></tr><tr><td><code>[P.]</code></td><td>PUSH ו-ACK: נתונים</td><td>בקשות ותשובות. <code>length</code> הוא גודל ה-payload</td></tr><tr><td><code>[F.]</code></td><td>FIN: "סיימתי לשלוח"</td><td>סגירה מסודרת, אחד מכל צד</td></tr><tr><td><code>[R]</code> או <code>[R.]</code></td><td>RST: "החיבור הזה לא קיים"</td><td>port סגור, תהליך שנהרג, firewall או LB ששולחים reset, timeout של NAT על חיבור שקט</td></tr></table>
<p>המספרים מספרים עוד. אחרי השורות הראשונות tcpdump מציג מספרי sequence <strong>יחסיים</strong>, ולכן <code>seq 1:518</code> אומר bytes 1 עד 517. והזמן בין <code>[S]</code> ל-<code>[S.]</code> בצד ה-client הוא round trip אחד ברשת. כאן הוא 0.6 ms, כלומר שני השרתים באותו zone.</p>
<p>ככה נראה חיבור טוב. ההקלטות המעניינות הן אלה שבהן השורה השנייה לא מגיעה.</p>`),
    sec("Drop, reject, ICMP and DNS: what failure looks like", "איך נראית תקלה: drop, reject, ICMP ו-DNS",
      `<p>Three different failures give three different shapes, and three different error messages in the app. In each block, look at what comes back after the <code>[S]</code>:</p>
${capFailures}
<p>Silence, a reset, or a message from somebody else. Each points to a different place:</p>
<table><tr><th>Shape</th><th>What it means</th><th>Look at</th></tr><tr><td>Same SYN again after 1 s, 2 s, 4 s, 8 s…</td><td><strong>Drop.</strong> Something silently discards it: security group, NACL, NetworkPolicy, a missing route, or a host that's down</td><td>Firewall rules on the path, routes, whether the SYN arrives on the server</td></tr><tr><td><code>[R.]</code> right after the SYN</td><td><strong>Reject.</strong> The packet reached a host, but nothing listens on that port (or a firewall rejects with reset)</td><td><code>ss -ltn</code> on the server, the bind address (127.0.0.1 vs 0.0.0.0), the Service port</td></tr><tr><td>ICMP unreachable from another IP</td><td>A router or firewall on the way refuses</td><td>The device that sent the ICMP: its address is in the line</td></tr></table>
<p>The exact gaps depend on the kernel. Newer Linux kernels repeat the first SYNs one second apart, and only then start doubling. The shape is the same: one SYN again and again, and no answer.</p>
<p>The last lines in the sample are <strong>DNS</strong>, and they are easy to read. <code>4521+ A? api.example.com.</code> is a question with id 4521. <code>4521 1/0/0 A 203.0.113.10</code> is the answer (1 answer, 0 authority, 0 additional). <code>NXDomain</code> means the name doesn't exist. A question with no answer line is a DNS timeout, often the 5-second pause people blame on "the network".</p>
<blockquote>⚠️ <strong>Production tip:</strong> a drop costs your callers their whole connect timeout, and a reject costs a millisecond. That's why internal firewalls often <em>reject</em> and internet-facing ones <em>drop</em>.</blockquote>
<p>All of this assumed a shell on a server with tcpdump installed. A pod usually gives you neither.</p>`,
      `<p>שלוש תקלות שונות נותנות שלוש צורות שונות, ושלוש הודעות שגיאה שונות באפליקציה. בכל בלוק, הסתכל מה חוזר אחרי ה-<code>[S]</code>:</p>
${capFailures}
<p>שקט, reset, או הודעה ממישהו אחר. כל אחד מצביע על מקום אחר:</p>
<table><tr><th>הצורה</th><th>מה זה אומר</th><th>איפה לבדוק</th></tr><tr><td>אותו SYN שוב אחרי 1 s, אחרי 2 s, אחרי 4 s, אחרי 8 s</td><td><strong>Drop.</strong> משהו זורק אותו בשקט: security group, NACL, NetworkPolicy, route חסר או שרת שלא קיים</td><td>חוקי firewall בדרך, routes, והאם ה-SYN מגיע לשרת בכלל</td></tr><tr><td><code>[R.]</code> מיד אחרי ה-SYN</td><td><strong>Reject.</strong> ה-packet הגיע לשרת, אבל אף אחד לא מאזין על ה-port הזה (או ש-firewall דוחה עם reset)</td><td><code>ss -ltn</code> על השרת, כתובת ה-bind (127.0.0.1 מול 0.0.0.0), וה-port של ה-Service</td></tr><tr><td>ICMP unreachable מכתובת אחרת</td><td>router או firewall בדרך מסרבים</td><td>המכשיר ששלח את ה-ICMP: הכתובת שלו מופיעה בשורה</td></tr></table>
<p>המרווחים המדויקים תלויים ב-kernel. גרסאות חדשות של Linux חוזרות על ה-SYN הראשונים בהפרש של שנייה אחת, ורק אחר כך מתחילות להכפיל. הצורה זהה: אותו SYN שוב ושוב, ובלי תשובה.</p>
<p>השורות האחרונות בדוגמה הן <strong>DNS</strong>, וקל לקרוא אותן. <code>4521+ A? api.example.com.</code> היא שאלה עם מזהה 4521, ו-<code>4521 1/0/0 A 203.0.113.10</code> היא התשובה (תשובה אחת, 0 authority, 0 additional). <code>NXDomain</code> אומר שהשם לא קיים. שאלה בלי שורת תשובה היא timeout של DNS, ולרוב זו ההשהיה של 5 שניות שאנשים מאשימים בה את "הרשת".</p>
<blockquote>⚠️ <strong>טיפ ל-production:</strong> drop עולה למי שמתחבר את כל ה-connect timeout שלו, ו-reject עולה מילישנייה. לכן firewalls פנימיים בדרך כלל <em>דוחים</em>, ו-firewalls שפונים לאינטרנט <em>זורקים</em>.</blockquote>
<p>כל זה הניח שיש לך shell על שרת שמותקן בו tcpdump. ב-Pod בדרך כלל אין לא את זה ולא את זה.</p>`),
    sec("Capturing in Kubernetes", "להקליט בתוך Kubernetes",
      `<p>Pods have their own network namespace, and most images have no tcpdump. So you bring the tool from outside. There are four ways in, from the most common:</p>
${capK8s}
<p><strong>A, the node.</strong> <code>kubectl debug node/…</code> starts a pod with <code>hostNetwork</code>, so <code>-i any</code> sees the node's interfaces and every pod's veth. It's good for the question "is it the node or the pod?".</p>
<p><strong>B, one pod.</strong> An ephemeral container joins the pod's network namespace, and <code>--profile=netadmin</code> adds <code>NET_ADMIN</code> and <code>NET_RAW</code>. Copy the file out with <code>kubectl cp</code> and <code>-c</code> set to the debug container's name. Namespaces with Pod Security "restricted" will refuse it, which is correct.</p>
<p><strong>C, nsenter.</strong> This is for when you already have a node shell. You use the node's tcpdump inside the pod's network.</p>
<p><strong>D, ksniff.</strong> A community krew plugin that does B for you and can pipe into Wireshark. Check that it's still maintained before you depend on it.</p>
<blockquote>💡 <strong>Real world:</strong> on Cilium clusters, <code>hubble observe --pod shop/web-7d9f</code> often answers "was it dropped, and by which policy?" without a capture at all. Capture when you need the bytes.</blockquote>
<p>And sometimes you have the bytes, and they are encrypted.</p>`,
      `<p>ל-Pod-ים יש network namespace משלהם, וברוב ה-images אין tcpdump. לכן מביאים את הכלי מבחוץ. יש ארבע דרכים להיכנס, מהנפוצה ביותר:</p>
${capK8s}
<p><strong>דרך A, ה-node.</strong> הפקודה <code>kubectl debug node/…</code> מריצה Pod עם <code>hostNetwork</code>, ולכן <code>-i any</code> רואה את הממשקים של ה-node ואת ה-veth של כל Pod. זה מתאים לשאלה "זה ה-node או ה-Pod?".</p>
<p><strong>דרך B, Pod אחד.</strong> ephemeral container מצטרף ל-network namespace של ה-Pod, ו-<code>--profile=netadmin</code> מוסיף לו <code>NET_ADMIN</code> ו-<code>NET_RAW</code>. מוציאים את הקובץ עם <code>kubectl cp</code>, כש-<code>-c</code> מצביע על השם של ה-container של ה-debug. ב-namespaces עם Pod Security ברמת restricted זה ייחסם, וזה נכון.</p>
<p><strong>דרך C, nsenter.</strong> היא מתאימה כשכבר יש לך shell על ה-node. משתמשים ב-tcpdump של ה-node בתוך הרשת של ה-Pod.</p>
<p><strong>דרך D, ksniff.</strong> plugin קהילתי של krew שעושה את B בשבילך ויכול להזרים ישר ל-Wireshark. כדאי לבדוק שהוא עדיין מתוחזק לפני שסומכים עליו.</p>
<blockquote>💡 <strong>מהעולם האמיתי:</strong> ב-clusters עם Cilium, הפקודה <code>hubble observe --pod shop/web-7d9f</code> עונה הרבה פעמים על "האם זה נזרק, ובגלל איזו policy?" בלי capture בכלל. מקליטים כשצריך את ה-bytes עצמם.</blockquote>
<p>ולפעמים ה-bytes אצלך, והם מוצפנים.</p>`),
    sec("TLS, privacy and cost", "TLS, פרטיות ועלות",
      `<p>TLS hides the content, not the conversation. You still see addresses, ports, timing, sizes, the handshake, and the <strong>SNI</strong> (the server name in the Client Hello) unless Encrypted Client Hello hides it. You don't see URLs, headers or bodies, and in TLS 1.3 the server certificate is encrypted too. For most "who is slow?" questions, that is enough.</p>
<p>When you do need the content, and the client is one <em>you control</em>, ask it to write its session keys to a file. curl (with OpenSSL), Firefox and Chrome honour <code>SSLKEYLOGFILE</code>. The last line below uses that file to print the requested paths:</p>
${capTls}
<p>The key log file decrypts everything in the capture, so it's a secret in itself. The capture isn't far behind, which is why captures in production need rules:</p>
<ul><li><strong>A pcap is sensitive data.</strong> It can hold cookies, tokens, passwords on plain-HTTP internal hops, and personal data. Store it encrypted, share it through an approved place, delete it when the incident ends.</li><li><strong>Get permission.</strong> Capturing traffic that isn't yours can be illegal, even inside the company.</li><li><strong>Bound the cost:</strong> narrow filter, small snaplen, ring buffer, time limit (<code>timeout 120 tcpdump …</code>). 1 Gbps is 125 MB per second, 7.5 GB per minute.</li></ul>
<p>Back in the meeting, nobody has to win the argument about the logs any more. One minute of packets, and the two timestamps speak. Remember the shapes: S, S-dot, dot is a hello, many S is a drop, and R is a refusal. If the capture shows that packets vanish on the way, continue with <a href="#/lesson/net-path-tracing">tracing the path</a>. To collect traffic all the time and not only during an incident, read <a href="#/lesson/net-traffic-mirroring-flows">mirroring and flow logs</a>.</p>`,
      `<p>TLS מסתיר את התוכן, לא את השיחה. עדיין רואים כתובות, ports, תזמון, גדלים, את ה-handshake ואת ה-<strong>SNI</strong> (שם השרת ב-Client Hello), אלא אם Encrypted Client Hello מסתיר אותו. לא רואים URLs, headers או body, וב-TLS 1.3 גם התעודה של השרת מוצפנת. לרוב השאלות של "מי איטי?" זה מספיק.</p>
<p>כשבכל זאת צריך את התוכן, וה-client <em>בשליטתך</em>, אפשר לבקש ממנו לכתוב את מפתחות ה-session לקובץ. curl (עם OpenSSL), Firefox ו-Chrome מכבדים את <code>SSLKEYLOGFILE</code>. השורה האחרונה כאן משתמשת בקובץ הזה כדי להדפיס את הנתיבים שהתבקשו:</p>
${capTls}
<p>קובץ המפתחות מפענח את כל ההקלטה, אז הוא סוד בפני עצמו. גם ההקלטה לא רחוקה מזה, ולכן ל-capture ב-production יש כללים:</p>
<ul><li><strong>קובץ pcap הוא מידע רגיש.</strong> יכולים להיות בו cookies, tokens, סיסמאות על קפיצות פנימיות ב-HTTP רגיל, ומידע אישי. שומרים אותו מוצפן, משתפים דרך מקום מאושר, ומוחקים בסוף התקלה.</li><li><strong>מקבלים אישור.</strong> הקלטה של תעבורה שאינה שלך יכולה להיות לא חוקית, גם בתוך החברה.</li><li><strong>מגבילים את העלות:</strong> filter צר, snaplen קטן, ring buffer ומגבלת זמן (<code>timeout 120 tcpdump …</code>). 1 Gbps הם 125 MB בשנייה, כלומר 7.5 GB בדקה.</li></ul>
<p>בישיבה כבר לא צריך לנצח בוויכוח על הלוגים. דקה אחת של packets, ושני הזמנים מדברים. זכור את הצורות: S, אחריו S עם נקודה ואז נקודה הם שלום. הרבה S הם drop, ו-R הוא סירוב. אם ההקלטה מראה ש-packets נעלמים בדרך, המשך אל <a href="#/lesson/net-path-tracing">מעקב אחרי הדרך</a>. כדי לאסוף תעבורה כל הזמן ולא רק בזמן תקלה, קרא על <a href="#/lesson/net-traffic-mirroring-flows">mirroring ו-flow logs</a>.</p>`)
  ],
  handsOn: [
    { cmd: "sudo tcpdump -D", what: b("List the interfaces you can capture on (eth0, any, lo, docker0, cni0…).", "רשימת הממשקים שאפשר להקליט עליהם (eth0, any, lo, docker0, cni0 ועוד).") },
    { cmd: "sudo tcpdump -i any -nn -c 12 'tcp port 443'", what: b("In a second terminal run curl -sI https://example.com and find [S], [S.], [.], the [P.] lines and the [F.] close.", "בטרמינל שני הרץ curl -sI https://example.com ומצא את [S], את [S.], את [.], את שורות ה-[P.] ואת הסגירה עם [F.].") },
    { cmd: "sudo tcpdump -i any -nn 'tcp port 9999 or icmp'", what: b("Then run curl localhost:9999 (nothing listens): you'll see the SYN and an immediate [R.]. That's what \"Connection refused\" looks like.", "אחר כך הרץ curl localhost:9999 (אף אחד לא מאזין): תראה את ה-SYN ומיד [R.]. ככה נראה \"Connection refused\".") },
    { cmd: "sudo tcpdump -i any -nn -s 256 -C 50 -W 4 -w /tmp/ring.pcap 'port 53'", what: b("A bounded ring buffer of DNS traffic: at most 4 files of 50 MB. Stop with Ctrl-C and open the files in Wireshark.", "ring buffer מוגבל של תעבורת DNS: לכל היותר 4 קבצים של 50 MB. עצור עם Ctrl-C ופתח את הקבצים ב-Wireshark.") },
    { cmd: "tshark -r /tmp/ring.pcap0 -Y 'dns.flags.rcode != 0' -T fields -e frame.time -e dns.qry.name -e dns.flags.rcode", what: b("A display filter: only failed DNS answers (rcode 3 is NXDOMAIN). With -W, tcpdump adds a number to the file name.", "display filter: רק תשובות DNS שנכשלו (rcode 3 הוא NXDOMAIN). עם -W, tcpdump מוסיף מספר לשם הקובץ.") }
  ],
  mnemonic: b("S, S-dot, dot = hello. Many S = dropped. R = refused. Filter early, look late, delete after.", "S, ואז S עם נקודה, ואז נקודה = שלום. הרבה S = drop. R = refused. מסננים מוקדם, מסתכלים מאוחר, מוחקים אחרי."),
  pitfalls: [
    b("Capturing on the wrong side. A capture on the client can't tell you whether the server got the packet. Capture on both ends, or at least on the receiving end, before you blame the network.", "להקליט בצד הלא נכון. capture על ה-client לא יכול להגיד אם השרת קיבל את ה-packet. מקליטים בשני הצדדים, או לפחות בצד המקבל, לפני שמאשימים את הרשת."),
    b("Leaving tcpdump running without -C/-W, -G or a timeout. It fills /var and takes the node down with it.", "להשאיר tcpdump רץ בלי -C/-W, בלי -G ובלי timeout. הוא ממלא את /var ומפיל איתו את ה-node."),
    b("Forgetting -nn. tcpdump then does reverse DNS lookups for every address, adds its own DNS traffic to the capture and can stall on a broken resolver.", "לשכוח את -nn. אז tcpdump עושה reverse DNS לכל כתובת, מוסיף להקלטה תעבורת DNS משלו, ויכול להיתקע מול resolver שבור."),
    b("Pasting a pcap into a ticket or a public chat. It may contain tokens and personal data. Share the few relevant lines, or a file that was trimmed with -s and filtered.", "להדביק pcap בכרטיס או בצ'אט פתוח. יכולים להיות בו tokens ומידע אישי. משתפים את השורות הרלוונטיות, או קובץ שנחתך עם -s וסונן.")
  ],
  interview: [
    { q: b("A service says \"connection timed out\" to the database, but the DB team says it's healthy. How do you prove where the problem is?", "שירות מקבל \"connection timed out\" מול ה-database, וצוות ה-DB אומר שהכול תקין. איך מוכיחים איפה הבעיה?"),
      a: b("Capture on both sides at the same time with a narrow filter: tcpdump -nn 'host <db> and port 5432' on the app host and 'host <app> and port 5432' on the DB host. If the app sends SYNs again and again and the DB host never sees them, something in between drops them: security group, NACL, NetworkPolicy, a route. If the DB host sees the SYN and answers SYN-ACK that never arrives, it's the return path, often asymmetric routing or conntrack. If the DB sees the SYN and doesn't answer, it's the DB host: listen backlog full or a host firewall. A timeout is a drop; a refused is an RST, which would be a different story.", "מקליטים בשני הצדדים בו-זמנית עם filter צר: tcpdump -nn 'host <db> and port 5432' על שרת האפליקציה ו-'host <app> and port 5432' על שרת ה-DB. אם האפליקציה שולחת SYN שוב ושוב ושרת ה-DB לא רואה אותם, משהו באמצע זורק אותם: security group, NACL, NetworkPolicy או route. אם שרת ה-DB רואה את ה-SYN ועונה SYN-ACK שלא מגיע, הבעיה בדרך חזרה, לרוב ניתוב אסימטרי או conntrack. אם ה-DB רואה את ה-SYN ולא עונה, הבעיה בשרת עצמו: listen backlog מלא או firewall מקומי. timeout הוא drop, ו-refused הוא RST, שזה כבר סיפור אחר.") },
    { q: b("How do you debug the network of a distroless pod in production without changing its image?", "איך עושים debug לרשת של Pod מבוסס distroless ב-production בלי לשנות את ה-image שלו?"),
      a: b("kubectl debug with an ephemeral container that shares the pod's network namespace (--target, --profile=netadmin) and an image that has tcpdump, such as netshoot. Capture with a filter and a time limit, copy the file out, then the container goes away with the pod. If policy forbids ephemeral containers, use kubectl debug node and nsenter into the pod's netns by PID, or Hubble on Cilium. I'd also make sure this is allowed by the access process, because it gives raw traffic access.", "kubectl debug עם ephemeral container שחולק את ה-network namespace של ה-Pod (עם --target ו---profile=netadmin) ועם image שיש בו tcpdump, כמו netshoot. מקליטים עם filter ומגבלת זמן, מעתיקים את הקובץ החוצה, וה-container נעלם יחד עם ה-Pod. אם ה-policy אוסרת ephemeral containers, משתמשים ב-kubectl debug node וב-nsenter לתוך ה-netns של ה-Pod לפי PID, או ב-Hubble אם זה Cilium. הייתי גם מוודא שזה מותר לפי תהליך ההרשאות, כי זו גישה לתעבורה גולמית.") },
    { q: b("Why might a capture show packets that the application says it never received?", "למה capture יכול להראות packets שהאפליקציה טוענת שלא קיבלה?"),
      a: b("libpcap sees packets before most of the stack: before iptables INPUT rules, before the socket. So a packet can be in the capture and still be dropped by the host firewall, by a full socket receive buffer or listen backlog (check nstat / netstat -s for overflows), or by rp_filter. The capture proves it reached the interface, not the process.", "libpcap רואה packets לפני רוב ה-stack: לפני חוקי ה-INPUT של iptables ולפני ה-socket. לכן packet יכול להופיע בהקלטה ועדיין להיזרק על ידי ה-firewall המקומי, על ידי receive buffer או listen backlog מלאים (בודקים overflows עם nstat או netstat -s), או על ידי rp_filter. ה-capture מוכיח שה-packet הגיע לממשק, לא לתהליך.") }
  ],
  quiz: [
    { q: b("tcpdump shows the same [S] line at 0 s, 1 s, 3 s and 7 s, and nothing comes back. What is most likely?", "tcpdump מציג את אותה שורת [S] בשנייה 0, 1, 3 ו-7, ושום דבר לא חוזר. מה הכי סביר?"),
      options: [b("Nothing listens on the port", "אף אחד לא מאזין על ה-port"), b("A firewall or missing route silently drops the SYN", "firewall או route חסר זורקים את ה-SYN בשקט"), b("The TLS certificate expired", "תעודת ה-TLS פגה"), b("DNS returned NXDOMAIN", "DNS החזיר NXDOMAIN")], answer: 1,
      explain: b("Retransmitted SYNs with no answer mean a drop. A closed port answers with [R.] at once; TLS happens only after the handshake.", "SYN שנשלח שוב ושוב בלי תשובה הוא drop. port סגור עונה מיד עם [R.], ו-TLS קורה רק אחרי ה-handshake.") },
    { q: b("Which filter decides what is copied out of the kernel?", "איזה filter קובע מה מועתק מתוך ה-kernel?"),
      options: [b("A Wireshark display filter like tcp.port == 443", "display filter של Wireshark כמו tcp.port == 443"), b("A BPF capture filter like tcp port 443", "BPF capture filter כמו tcp port 443"), b("tshark -Y", "tshark -Y"), b("Both equally", "שניהם באותה מידה")], answer: 1,
      explain: b("Capture (BPF) filters run in the kernel before the copy. Display filters only hide packets that were already captured.", "BPF filters רצים ב-kernel לפני ההעתקה. display filters רק מסתירים packets שכבר הוקלטו.") },
    { q: b("In a TLS 1.3 capture without keys, what can you still read?", "ב-capture של TLS 1.3 בלי מפתחות, מה עדיין אפשר לקרוא?"),
      options: [b("The URL path", "את ה-path של ה-URL"), b("The response body", "את ה-body של התשובה"), b("The SNI server name, sizes and timing", "את שם השרת ב-SNI, גדלים ותזמון"), b("The server certificate", "את התעודה של השרת")], answer: 2,
      explain: b("SNI is visible unless ECH is used. In TLS 1.3 the certificate is encrypted, and paths and bodies always are.", "ה-SNI גלוי אלא אם משתמשים ב-ECH. ב-TLS 1.3 התעודה מוצפנת, ו-paths ו-body מוצפנים תמיד.") },
    { q: b("You must capture on a busy node for a whole night. What do you add?", "צריך להקליט על node עמוס לילה שלם. מה מוסיפים?"),
      options: [b("-v -v -v for more detail", "-v -v -v בשביל יותר פרטים"), b("A ring buffer (-C and -W), a small snaplen and a narrow filter", "ring buffer (-C ו--W), snaplen קטן ו-filter צר"), b("Nothing, tcpdump compresses automatically", "שום דבר, tcpdump דוחס לבד"), b("-i any with no filter, to be safe", "-i any בלי filter, ליתר ביטחון")], answer: 1,
      explain: b("A ring buffer bounds the disk, snaplen bounds the size and the leak, and the filter keeps the kernel from dropping packets.", "ring buffer מגביל את הדיסק, snaplen מגביל את הגודל ואת הדליפה, וה-filter מונע מה-kernel לאבד packets.") }
  ],
  playground: "tcp",
  related: ["net-path-tracing", "net-traffic-mirroring-flows", "linux-networking-commands", "net-troubleshooting", "net-tcp-deep", "net-errors-by-layer", "net-http-tls", "sec-ndr-network-detection"]
});

// ================================================================== 2. Tracing the path
const trPing = pre(`
$ ping -c 5 10.0.2.15
PING 10.0.2.15 (10.0.2.15) 56(84) bytes of data.
64 bytes from 10.0.2.15: icmp_seq=1 ttl=63 time=0.612 ms
64 bytes from 10.0.2.15: icmp_seq=2 ttl=63 time=0.540 ms
...
--- 10.0.2.15 ping statistics ---
5 packets transmitted, 5 received, 0% packet loss, time 4006ms
rtt min/avg/max/mdev = 0.512/0.561/0.612/0.036 ms

# path MTU: send 1472 bytes of data + 28 of headers = 1500, and forbid fragmentation
$ ping -c 3 -M do -s 1472 10.0.2.15
ping: local error: message too long, mtu=1450`);
const trTrace = pre(`
$ sudo traceroute -n -T -p 443 api.example.com
traceroute to api.example.com (203.0.113.10), 30 hops max, 60 byte packets
 1  192.168.1.1   1.105 ms  0.981 ms  1.022 ms
 2  10.42.0.1     6.874 ms  7.012 ms  6.950 ms
 3  198.51.100.1  8.120 ms  7.944 ms  8.301 ms
 4  * * *
 5  192.0.2.70    63.210 ms  63.090 ms  63.402 ms
 6  203.0.113.10  64.011 ms  63.980 ms  64.120 ms

$ tracepath -n 10.8.0.20
 1?: [LOCALHOST]                      pmtu 1500
 1:  10.0.1.1                          0.412ms
 2:  10.0.9.1                          1.210ms pmtu 1400
 2:  10.8.0.20                         2.044ms reached
     Resume: pmtu 1400 hops 2 back 2`);
const trMtr = pre(`
# GOOD: loss at one middle hop only = that router rate-limits its own ICMP replies
$ mtr -rwc 100 api.example.com
HOST: dev-laptop                          Loss%   Snt   Last   Avg  Best  Wrst StDev
  1.|-- 192.168.1.1                         0.0%   100    1.1   1.3   0.9   4.2   0.4
  2.|-- 10.42.0.1                           0.0%   100    6.8   7.4   5.9  21.0   2.1
  3.|-- 198.51.100.1                        0.0%   100    7.9   8.3   7.1  15.2   1.0
  4.|-- 192.0.2.33                         38.0%   100   58.1  59.0  57.4  80.2   3.3
  5.|-- 192.0.2.70                          0.0%   100   63.2  63.9  62.8  70.1   1.2
  6.|-- 203.0.113.10                        0.0%   100   64.0  64.4  63.5  69.9   0.9

# BAD: loss starts at hop 4 and continues to the destination = real loss
  4.|-- 192.0.2.33                         12.0%   100   58.3  71.0  57.4 210.4  30.2
  5.|-- 192.0.2.70                         11.0%   100   63.5  76.2  62.8 220.1  31.0
  6.|-- 203.0.113.10                       12.0%   100   64.1  77.9  63.5 214.8  30.7`);
const trCurl = pre(`
$ curl -so /dev/null https://api.example.com/health -w \\
  'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n'
dns=0.004 connect=0.067 tls=0.201 ttfb=0.689 total=0.690

#   connect - dns   = 0.063  one TCP round trip (network distance)
#   tls - connect   = 0.134  TLS handshake (about 2 round trips: TLS 1.2 or a slow server)
#   ttfb - tls      = 0.488  the server thinking: app, database, upstream calls
#   total - ttfb    = 0.001  download of a small body`);
const trDig = pre(`
$ dig +trace +nodnssec api.example.com
.                 518400  IN  NS  a.root-servers.net.
;; Received 239 bytes from 127.0.0.53#53(127.0.0.53) in 2 ms
com.              172800  IN  NS  a.gtld-servers.net.
;; Received 1170 bytes from 198.41.0.4#53(a.root-servers.net) in 21 ms
example.com.      172800  IN  NS  ns1.dns-host.example.
;; Received 680 bytes from 192.5.6.30#53(a.gtld-servers.net) in 33 ms
api.example.com.  300     IN  A   203.0.113.10
;; Received 60 bytes from 198.51.100.53#53(ns1.dns-host.example) in 18 ms`);
const trSs = pre(`
$ ss -tin dst 10.0.2.15
State  Recv-Q Send-Q  Local Address:Port   Peer Address:Port
ESTAB  0      0       10.0.1.20:51834      10.0.2.15:5432
   cubic wscale:7,7 rto:204 rtt:1.92/0.41 mss:1448 pmtu:1500 cwnd:10
   bytes_sent:18820 bytes_received:52210 retrans:0/14 minrtt:0.38`);

INFRA.lessons.push({
  id: "net-path-tracing", track: "networking", order: 211, icon: "🧭", level: 2, minutes: 15,
  title: b("Tracing the Path: ping, traceroute, mtr and Where the Time Goes", "לעקוב אחרי הדרך: ping, traceroute, mtr ולאן הולך הזמן"),
  tldr: b("ping proves a host answers ICMP, traceroute shows the routers on the way, mtr watches every hop over time, and curl -w splits one request into DNS, connect, TLS and server time. Loss at one middle hop that doesn't continue is a busy router, not your problem. In the cloud, ask the provider's path analyzer, because the virtual network hides its hops.",
          "ping מוכיח ששרת עונה ל-ICMP, traceroute מראה את ה-routers בדרך, mtr עוקב אחרי כל hop לאורך זמן, ו-curl -w מפרק בקשה אחת ל-DNS, ל-connect, ל-TLS ולזמן של השרת. איבוד ב-hop אחד באמצע שלא ממשיך הלאה הוא router עסוק, לא הבעיה שלך. בענן שואלים את כלי ניתוח הנתיב של הספק, כי הרשת הווירטואלית מסתירה את ה-hops שלה."),
  intro: b(`<p>"The network is slow", says the ticket, with a screenshot of mtr. One line in the middle shows 38% loss, circled in red. Somebody has already written to the provider.</p>
<p>That line may mean nothing at all. In this lesson we'll take four small tools, <code>ping</code>, <code>traceroute</code>, <code>mtr</code> and <code>curl</code>, and see what each one really proves. By the end you'll be able to say whether the network is the problem, and if it is, where.</p>`,
           `<p>"הרשת איטית", כתוב ב-ticket, ומצורף אליו צילום מסך של mtr. שורה אחת באמצע מראה איבוד של 38%, מוקפת באדום. מישהו כבר כתב לספק.</p>
<p>ייתכן שהשורה הזאת לא אומרת כלום. בשיעור הזה ניקח ארבעה כלים קטנים, <code>ping</code>, <code>traceroute</code>, <code>mtr</code> ו-<code>curl</code>, ונראה מה כל אחד באמת מוכיח. בסוף תוכל לומר אם הבעיה ברשת, ואם כן, איפה.</p>`),
  analogy: b("Sending a parcel through several post offices. ping asks \"did it arrive?\". traceroute asks each office on the way to stamp a postcard back to you. mtr keeps sending postcards all day and counts which offices are slow. curl -w is the receipt with timestamps: when the address was looked up, when the door opened, when the clerk started talking.",
             "שולחים חבילה דרך כמה סניפי דואר. ping שואל \"זה הגיע?\". traceroute מבקש מכל סניף בדרך להחתים גלויה ולשלוח לך בחזרה. mtr ממשיך לשלוח גלויות כל היום וסופר אילו סניפים איטיים. curl -w הוא הקבלה עם חותמות הזמן: מתי חיפשו את הכתובת, מתי הדלת נפתחה, ומתי הפקיד התחיל לדבר."),
  sections: [
    sec("ping: what it proves, and what it doesn't", "ping: מה הוא מוכיח ומה לא",
      `<p>Start with the smallest question: does the host answer at all? The first command below is a normal ping. The second one asks something else, so read its last line carefully:</p>
${trPing}
<p>An answer proves three things: the name resolves, there's a route both ways, and the host answers ICMP echo. <code>time</code> is the round trip, and <code>mdev</code> is the jitter. Even the TTL is a hint. Linux starts at 64 and Windows at 128, so <code>ttl=63</code> means one router in between.</p>
<p><strong>It doesn't prove that the service works.</strong> A host can answer ping with port 443 closed. The opposite happens too: many hosts don't answer ping at all. In AWS a new security group allows no inbound ICMP, so "ping fails" often means only "ICMP isn't allowed".</p>
<p>The second command tests the <strong>MTU</strong>, the largest packet that fits. <code>-M do</code> forbids fragmentation, so a packet that is too big fails. If 1472 fails and 1372 works, something on the path has an MTU of 1400. Common culprits are VPNs, VXLAN or Geneve overlays (1450), and AWS jumbo frames (9001) that become 1500 when traffic leaves through an internet gateway or a VPN.</p>
<p>ping sees only the two ends. What's between them?</p>`,
      `<p>נתחיל מהשאלה הקטנה ביותר: האם השרת בכלל עונה? הפקודה הראשונה כאן היא ping רגיל. השנייה שואלת משהו אחר, אז קרא היטב את השורה האחרונה שלה:</p>
${trPing}
<p>תשובה מוכיחה שלושה דברים: שהשם מתורגם, שיש route בשני הכיוונים, ושהשרת עונה ל-ICMP echo. <code>time</code> הוא ה-round trip, ו-<code>mdev</code> הוא ה-jitter. גם ה-TTL הוא רמז. Linux מתחיל ב-64 ו-Windows ב-128, ולכן <code>ttl=63</code> אומר שיש router אחד באמצע.</p>
<p><strong>הוא לא מוכיח שהשירות עובד.</strong> שרת יכול לענות ל-ping כש-port 443 סגור. קורה גם ההפך: הרבה שרתים בכלל לא עונים ל-ping. ב-AWS, security group חדש לא מתיר ICMP נכנס, ולכן "ping נכשל" אומר הרבה פעמים רק ש-ICMP לא מותר.</p>
<p>הפקודה השנייה בודקת את ה-<strong>MTU</strong>, ה-packet הגדול ביותר שעובר. <code>-M do</code> אוסר fragmentation, ולכן packet גדול מדי נכשל. אם 1472 נכשל ו-1372 עובר, למשהו בדרך יש MTU של 1400. החשודים הרגילים הם VPN, רשתות overlay של VXLAN או Geneve (1450), ו-jumbo frames של AWS (9001) שהופכים ל-1500 כשהתעבורה יוצאת דרך internet gateway או VPN.</p>
<p>ping רואה רק את שני הקצוות. מה יש ביניהם?</p>`),
    sec("traceroute and tracepath: the TTL trick", "traceroute ו-tracepath: הטריק של ה-TTL",
      `<p>Routers don't introduce themselves, but there is a trick that makes them. Every router lowers the IP TTL by one. When it reaches 0, the router drops the packet and sends back ICMP "time exceeded", from its own address. So traceroute sends probes with TTL 1, then 2, then 3, and lists who answered. There are three probes per hop, and that is why each line has three times:</p>
${trTrace}
<p>Hop 4 looks bad and isn't. <code>* * *</code> means that the hop didn't answer in time, and since later hops do answer, it's just a router that doesn't send ICMP. If <em>everything</em> after a hop is stars, that's where to look.</p>
<p>Firewalls treat the probes differently, so choose the mode by what you're testing:</p>
<table><tr><th>Mode</th><th>Command</th><th>When</th></tr><tr><td>UDP to high ports (Linux default, from 33434)</td><td><code>traceroute -n host</code></td><td>Default; often blocked by firewalls</td></tr><tr><td>ICMP echo (Windows <code>tracert</code> default)</td><td><code>traceroute -I host</code></td><td>When UDP is filtered</td></tr><tr><td>TCP SYN to a real port</td><td><code>sudo traceroute -T -p 443 host</code></td><td>The best one for "why can't I reach my service": it looks like real traffic and passes most firewalls</td></tr></table>
<p>The second tool in the sample, <strong>tracepath</strong>, needs no root and reports the <strong>path MTU</strong> on the way. The <code>pmtu 1400</code> above is a tunnel at hop 2, the same thing we searched for with ping.</p>
<p>Don't expect many hops inside a cloud VPC. The virtual router usually isn't shown, and two instances in different subnets often look like one hop apart.</p>
<p>traceroute takes one snapshot. Trouble that comes and goes needs a longer look.</p>`,
      `<p>routers לא מציגים את עצמם, אבל יש טריק שגורם להם לעשות את זה. כל router מוריד את ה-TTL של IP באחד. כשהוא מגיע ל-0, ה-router זורק את ה-packet ושולח בחזרה, מהכתובת שלו, ICMP מסוג "time exceeded". לכן traceroute שולח בדיקות עם TTL של 1, אחר כך 2, אחר כך 3, ומציג מי ענה. יש שלוש בדיקות לכל hop, ולכן שלושה זמנים בכל שורה:</p>
${trTrace}
<p>ה-hop הרביעי נראה רע, והוא בסדר. <code>* * *</code> אומר שה-hop לא ענה בזמן, ומכיוון שה-hops שאחריו כן עונים, זה פשוט router שלא שולח ICMP. אם <em>כל</em> מה שאחרי hop מסוים הוא כוכביות, שם צריך לחפש.</p>
<p>firewalls מתייחסים אחרת לכל סוג בדיקה, ולכן בוחרים את המצב לפי מה שבודקים:</p>
<table><tr><th>מצב</th><th>פקודה</th><th>מתי</th></tr><tr><td>UDP ל-ports גבוהים (ברירת המחדל ב-Linux, מ-33434)</td><td><code>traceroute -n host</code></td><td>ברירת מחדל. הרבה פעמים חסום ב-firewalls</td></tr><tr><td>ICMP echo (ברירת המחדל של <code>tracert</code> ב-Windows)</td><td><code>traceroute -I host</code></td><td>כש-UDP מסונן</td></tr><tr><td>TCP SYN ל-port אמיתי</td><td><code>sudo traceroute -T -p 443 host</code></td><td>הכי טוב לשאלה "למה אני לא מגיע לשירות שלי": זה נראה כמו תעבורה אמיתית ועובר את רוב ה-firewalls</td></tr></table>
<p>הכלי השני בדוגמה, <strong>tracepath</strong>, לא צריך root ומדווח על ה-<strong>path MTU</strong> לאורך הדרך. השורה עם <code>pmtu 1400</code> למעלה היא tunnel ב-hop 2, בדיוק מה שחיפשנו עם ping.</p>
<p>אל תצפה להרבה hops בתוך VPC בענן. ה-router הווירטואלי בדרך כלל לא מופיע, ושני instances ב-subnets שונים נראים הרבה פעמים במרחק hop אחד.</p>
<p>traceroute מצלם תמונה אחת. תקלה שבאה והולכת דורשת מבט ארוך יותר.</p>`),
    sec("mtr: reading the report without panicking", "mtr: לקרוא את הדוח בלי להיבהל",
      `<p>mtr is traceroute and ping together: it probes every hop continuously and keeps statistics. For a report you can share, use <code>-r</code> (report), <code>-w</code> (wide names) and <code>-c 100</code> (probes), and add <code>-T -P 443</code> for TCP. The first report below is the screenshot from our ticket. The second is a real problem. Where is the difference?</p>
${trMtr}
<p><strong>Read from the bottom.</strong> If the last line has 0% loss, the path works, whatever the middle says. In the first report only hop 4 loses packets, and the hops after it lose none. That router answers ICMP slowly or rate-limits it, because answering probes is a low-priority job for its CPU. It forwards your traffic fine.</p>
<p>In the second report the loss starts at hop 4 <strong>and stays to the end</strong>. That is real, and the problem is at that hop or on the link just before it.</p>
<p>Latency works the same way. A jump that stays (8 ms to 58 ms at hop 4, then 63, 64) is distance, here crossing to another country. A jump at one hop only is a slow ICMP reply.</p>
<p>When you do open a ticket with an ISP or cloud provider, attach mtr from <em>both directions</em>. The return path is often different.</p>
<p>So the path in our ticket is clean, and the users still say it's slow. Where is the time?</p>`,
      `<p>mtr הוא traceroute ו-ping ביחד: הוא בודק כל hop ברציפות ושומר סטטיסטיקה. לדוח שאפשר לשתף משתמשים ב-<code>-r</code> (מצב report), ב-<code>-w</code> (שמות מלאים) וב-<code>-c 100</code> (מספר הבדיקות), ומוסיפים <code>-T -P 443</code> ל-TCP. הדוח הראשון כאן הוא צילום המסך מה-ticket שלנו. השני הוא בעיה אמיתית. איפה ההבדל?</p>
${trMtr}
<p><strong>קוראים מלמטה.</strong> אם בשורה האחרונה יש 0% loss, הדרך עובדת, לא משנה מה כתוב באמצע. בדוח הראשון רק hop 4 מאבד packets, וה-hops שאחריו לא מאבדים כלום. ה-router הזה עונה ל-ICMP לאט או מגביל את הקצב, כי לענות לבדיקות זו משימה בעדיפות נמוכה ל-CPU שלו. את התעבורה שלך הוא מעביר בסדר.</p>
<p>בדוח השני האיבוד מתחיל ב-hop 4 <strong>ונשאר עד הסוף</strong>. זה אמיתי, והבעיה ב-hop הזה או בקו שלפניו.</p>
<p>latency עובד אותו דבר. קפיצה שנשארת (מ-8 ms ל-58 ms ב-hop 4, ואז 63 ו-64) היא מרחק, כאן מעבר למדינה אחרת. קפיצה ב-hop אחד בלבד היא תשובת ICMP איטית.</p>
<p>כשבכל זאת פותחים קריאה מול ספק אינטרנט או ספק ענן, מצרפים mtr <em>משני הכיוונים</em>. הדרך חזרה הרבה פעמים שונה.</p>
<p>אז הדרך ב-ticket שלנו נקייה, והמשתמשים עדיין אומרים שאיטי. איפה הזמן?</p>`),
    sec("Where the time goes in one request", "לאן הולך הזמן בבקשה אחת",
      `<p>The network is fine, but the request takes 700 ms. Split it. curl can print a timer for each stage. The timers are <strong>cumulative</strong> from the start, so subtract each one from the next, as in the comments:</p>
${trCurl}
<p>488 of the 690 ms are the server thinking. No router on the way can fix that, and the ticket belongs to the backend team.</p>
<p>If the first number is the big one, DNS is slow or failing. Follow the resolution from the root yourself, skipping caches. The number at the end of each <code>;;</code> line shows how long that server took:</p>
${trDig}
<p>Both tools open something new. For a connection that already exists, such as an app's connection to its database, the kernel keeps its own numbers:</p>
${trSs}
<ul><li><code>rtt:1.92/0.41</code> is the smoothed RTT and its variation in ms, and <code>minrtt</code> is the best seen.</li><li><code>retrans:0/14</code>: 0 retransmissions in flight now, 14 since the connection opened. A number that grows means loss on the path.</li><li><code>cwnd</code> (congestion window, in segments) that stays small on a long connection means it keeps losing packets.</li></ul>
<p>One case is left: nothing arrives at all, and the path is inside a cloud, where traceroute sees almost nothing.</p>`,
      `<p>הרשת תקינה, אבל הבקשה לוקחת 700 ms. מפרקים אותה. curl יודע להדפיס טיימר לכל שלב. הטיימרים <strong>מצטברים</strong> מההתחלה, ולכן מחסרים כל אחד מהבא אחריו, כמו בהערות:</p>
${trCurl}
<p>488 מתוך 690 ms הם השרת שחושב. שום router בדרך לא יתקן את זה, וה-ticket שייך לצוות ה-backend.</p>
<p>אם המספר הגדול הוא הראשון, ה-DNS איטי או נכשל. עקוב בעצמך אחרי התרגום מה-root, בלי caches. המספר בסוף כל שורת <code>;;</code> מראה כמה זמן לקח לאותו שרת:</p>
${trDig}
<p>שני הכלים פותחים משהו חדש. לחיבור שכבר קיים, כמו החיבור של אפליקציה ל-database שלה, ה-kernel שומר מספרים משלו:</p>
${trSs}
<ul><li><code>rtt:1.92/0.41</code> הוא ה-RTT המוחלק והשונות שלו ב-ms, ו-<code>minrtt</code> הוא הטוב ביותר שנמדד.</li><li><code>retrans:0/14</code>: אין כרגע שידורים חוזרים באוויר, והיו 14 מאז שהחיבור נפתח. מספר שגדל אומר שיש איבוד בדרך.</li><li><code>cwnd</code> (ה-congestion window, ביחידות של segments) שנשאר קטן בחיבור ארוך אומר שהחיבור ממשיך לאבד packets.</li></ul>
<p>נשאר מקרה אחד: שום דבר לא מגיע, והדרך היא בתוך ענן, איפה ש-traceroute כמעט לא רואה כלום.</p>`),
    sec("Cloud path analyzers: ask the provider", "כלי ניתוח נתיב בענן: לשאול את הספק",
      `<p>In a VPC, traceroute can't see security groups, route tables or NACLs. The provider can, because it has the configuration. Each one has a tool that reads it and tells you which rule blocks the path:</p>
<table><tr><th>Provider</th><th>Tool</th><th>What it does</th></tr><tr><td>AWS</td><td><strong>VPC Reachability Analyzer</strong></td><td>Models the path from a source to a destination (instance, ENI, gateway…) through routes, SGs, NACLs and load balancers. It sends <em>no packets</em> and names the blocking component. Billed per analysis</td></tr><tr><td>AWS</td><td>Network Access Analyzer</td><td>The opposite question: "which paths exist that shouldn't?", e.g. anything reachable from the internet</td></tr><tr><td>Google Cloud</td><td><strong>Connectivity Tests</strong> (Network Intelligence Center)</td><td>Configuration analysis, and for some paths a live data-plane check that reports real packet loss and latency</td></tr><tr><td>Azure</td><td><strong>Network Watcher</strong></td><td><em>IP flow verify</em> (which NSG rule allows or denies), <em>Next hop</em> (where the route table sends a packet), <em>Connection troubleshoot</em> (a real test from a VM, with the hops and latency)</td></tr></table>
<p>The same question, "can web reach the database on 5432?", looks like this on AWS and Google Cloud. The Azure command in the middle asks only for the next hop:</p>
${pre(`
aws ec2 create-network-insights-path --source i-0aaa1111bbbb2222c \\
  --destination i-0ddd3333eeee4444f --protocol tcp --destination-port 5432
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0123456789abcdef0

az network watcher show-next-hop -g rg-app --vm vm-web \\
  --source-ip 10.1.0.4 --dest-ip 10.2.0.10

gcloud network-management connectivity-tests create web-to-db \\
  --source-instance=projects/p1/zones/europe-west1-b/instances/web \\
  --destination-ip-address=10.20.0.5 --destination-port=5432 --protocol=TCP`)}
<blockquote>💡 <strong>Real world:</strong> the order that wins on-call is <code>curl -v</code> (what fails?) → the analyzer (is it allowed?) → mtr/traceroute (where does it stop?) → tcpdump on both ends (prove it). Each step is cheaper than the next.</blockquote>
<p>So what do we write on the ticket? The 38% is one router that doesn't like to answer, the last line is clean, and the time goes to the server. Remember: loss that doesn't reach the end isn't loss. When you need proof and not only a direction, continue with <a href="#/lesson/net-packet-capture">packet capture</a>. For the meaning of each error message, see <a href="#/lesson/net-errors-by-layer">network errors by layer</a>.</p>`,
      `<p>בתוך VPC, traceroute לא רואה security groups, route tables או NACLs. הספק כן, כי הקונפיגורציה אצלו. לכל ספק יש כלי שקורא אותה ואומר איזה חוק חוסם את הדרך:</p>
<table><tr><th>ספק</th><th>כלי</th><th>מה הוא עושה</th></tr><tr><td>AWS</td><td><strong>VPC Reachability Analyzer</strong></td><td>מדמה את הדרך ממקור ליעד (instance, ENI, gateway ועוד) דרך routes, SGs, NACLs ו-load balancers. הוא <em>לא שולח packets</em>, ומציין את הרכיב שחוסם. החיוב הוא לפי ניתוח</td></tr><tr><td>AWS</td><td>Network Access Analyzer</td><td>השאלה ההפוכה: "אילו דרכים קיימות שלא אמורות להיות?", למשל כל מה שנגיש מהאינטרנט</td></tr><tr><td>Google Cloud</td><td><strong>Connectivity Tests</strong> ב-Network Intelligence Center</td><td>ניתוח קונפיגורציה, ובחלק מהנתיבים גם בדיקה חיה של ה-data plane שמדווחת על איבוד ו-latency אמיתיים</td></tr><tr><td>Azure</td><td><strong>Network Watcher</strong></td><td><em>IP flow verify</em> (איזה חוק NSG מתיר או חוסם), <em>Next hop</em> (לאן ה-route table שולח packet), <em>Connection troubleshoot</em> (בדיקה אמיתית מ-VM, עם ה-hops וה-latency)</td></tr></table>
<p>ככה שואלים "האם web מגיע ל-database ב-port 5432?" ב-AWS וב-Google Cloud. הפקודה של Azure באמצע שואלת רק מה ה-hop הבא:</p>
${pre(`
aws ec2 create-network-insights-path --source i-0aaa1111bbbb2222c \\
  --destination i-0ddd3333eeee4444f --protocol tcp --destination-port 5432
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0123456789abcdef0

az network watcher show-next-hop -g rg-app --vm vm-web \\
  --source-ip 10.1.0.4 --dest-ip 10.2.0.10

gcloud network-management connectivity-tests create web-to-db \\
  --source-instance=projects/p1/zones/europe-west1-b/instances/web \\
  --destination-ip-address=10.20.0.5 --destination-port=5432 --protocol=TCP`)}
<blockquote>💡 <strong>מהעולם האמיתי:</strong> ב-on-call כדאי לעבוד בסדר הזה. מתחילים עם <code>curl -v</code> כדי לראות מה נכשל, ואז שואלים את כלי הניתוח של הספק אם זה מותר. אחר כך מריצים mtr או traceroute כדי לראות איפה זה נעצר, ורק בסוף tcpdump בשני הצדדים, כדי להוכיח. כל שלב זול יותר מהבא.</blockquote>
<p>אז מה כותבים ב-ticket? ה-38% הם router אחד שלא אוהב לענות, השורה האחרונה נקייה, והזמן הולך לשרת. זכור: איבוד שלא מגיע עד הסוף הוא לא איבוד. כשצריך הוכחה ולא רק כיוון, המשך אל <a href="#/lesson/net-packet-capture">הקלטת packets</a>. על המשמעות של כל הודעת שגיאה תוכל לקרוא בשיעור על <a href="#/lesson/net-errors-by-layer">שגיאות רשת לפי שכבה</a>.</p>`)
  ],
  handsOn: [
    { cmd: "tracepath -n 1.1.1.1", what: b("No root needed. Note the pmtu value and the hop where latency jumps.", "לא צריך root. שים לב לערך ה-pmtu ול-hop שבו ה-latency קופץ.") },
    { cmd: "sudo traceroute -n -T -p 443 github.com", what: b("TCP mode toward a real HTTPS port. Compare with plain traceroute -n github.com: the UDP version often ends in stars.", "מצב TCP מול port אמיתי של HTTPS. השווה ל-traceroute -n github.com רגיל: גרסת ה-UDP הרבה פעמים נגמרת בכוכביות.") },
    { cmd: "mtr -rwc 100 -T -P 443 github.com", what: b("100 TCP probes per hop. Read from the bottom: is the last line clean? Is any middle loss carried to the end?", "100 בדיקות TCP לכל hop. קרא מלמטה: האם השורה האחרונה נקייה? האם איבוד באמצע ממשיך עד הסוף?") },
    { cmd: "curl -so /dev/null -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' https://github.com", what: b("Split one request. Subtract neighbours: connect minus dns is one round trip, ttfb minus tls is the server.", "לפרק בקשה אחת. מחסרים שכנים: connect פחות dns הוא round trip אחד, ו-ttfb פחות tls הוא זמן השרת.") },
    { cmd: "ss -tin state established | head -20", what: b("Live RTT, retransmits and cwnd for your open connections.", "RTT חי, שידורים חוזרים ו-cwnd לחיבורים הפתוחים שלך.") }
  ],
  mnemonic: b("ping = alive? trace = which road? mtr = which road is bad, over time? curl -w = which part of the trip is slow? Loss that doesn't reach the end isn't loss.", "ping = חי? trace = איזו דרך? mtr = איזו דרך גרועה, לאורך זמן? curl -w = איזה חלק במסע איטי? איבוד שלא מגיע עד הסוף הוא לא איבוד."),
  pitfalls: [
    b("Opening a ticket because mtr shows 40% loss at hop 4 while the destination shows 0%. That router just rate-limits ICMP.", "לפתוח קריאה כי mtr מראה 40% איבוד ב-hop 4 בזמן שביעד יש 0%. ה-router הזה פשוט מגביל קצב של ICMP."),
    b("Deciding a host is down because ping fails. Security groups and many firewalls block ICMP; test the real port (nc -vz host 443, curl, traceroute -T).", "להחליט ששרת למטה כי ping נכשל. security groups והרבה firewalls חוסמים ICMP. בודקים את ה-port האמיתי (nc -vz host 443, curl, traceroute -T)."),
    b("Reading curl -w times as separate durations. They're cumulative; subtract the previous one.", "לקרוא את הזמנים של curl -w כמשכים נפרדים. הם מצטברים, ולכן מחסרים את הקודם."),
    b("Tracing in one direction only. Internet paths are often asymmetric, and the problem may be on the way back.", "לבדוק רק בכיוון אחד. נתיבים באינטרנט הם הרבה פעמים אסימטריים, והבעיה יכולה להיות בדרך חזרה.")
  ],
  interview: [
    { q: b("Users in one country complain of slowness to your API. Walk me through it.", "משתמשים במדינה אחת מתלוננים על איטיות מול ה-API שלך. תעביר אותי בתהליך."),
      a: b("First split the request with curl -w from a machine in that country (or a synthetic probe): is it DNS, connect, TLS or server time? If connect is high, it's distance or the path: run mtr -T -P 443 from there and from our side, look for latency or loss that persists to the end, and check where DNS or anycast sends them, maybe to a far region or PoP. If TLS is high, check round trips (TLS 1.3, session resumption, OCSP). If ttfb minus tls is high, it's our backend, not the network, and I go to traces. Then fix the cause: GeoDNS, a closer edge, or a transit issue with the CDN provider.", "קודם מפרקים את הבקשה עם curl -w ממכונה באותה מדינה (או בדיקה סינתטית): זה DNS, connect, TLS או זמן השרת? אם ה-connect גבוה, זה מרחק או נתיב: מריצים mtr -T -P 443 משם ומהצד שלנו, מחפשים latency או איבוד שנמשכים עד הסוף, ובודקים לאן DNS או anycast שולחים אותם, אולי ל-region או PoP רחוק. אם ה-TLS גבוה, בודקים round trips (TLS 1.3, session resumption, OCSP). אם ttfb פחות tls גבוה, זה ה-backend שלנו ולא הרשת, ועוברים ל-traces. אחר כך מתקנים את הסיבה: GeoDNS, edge קרוב יותר, או תקלת transit מול ספק ה-CDN.") },
    { q: b("SSH works, but large HTTPS responses hang through the new VPN. Small ones work. Why?", "SSH עובד, אבל תשובות HTTPS גדולות נתקעות דרך ה-VPN החדש. קטנות עוברות. למה?"),
      a: b("Classic path MTU black hole: the tunnel lowers the MTU, big packets with Don't Fragment set need fragmenting, the router sends ICMP \"fragmentation needed\", and a firewall drops that ICMP, so the sender never learns. Prove it with ping -M do -s 1472 versus smaller sizes, or tracepath. Fix: allow ICMP type 3 code 4, or clamp TCP MSS on the tunnel (iptables TCPMSS --clamp-mss-to-pmtu), or lower the interface MTU.", "זה ה-black hole הקלאסי של path MTU: ה-tunnel מוריד את ה-MTU, packets גדולים עם Don't Fragment צריכים fragmentation, ה-router שולח ICMP של \"fragmentation needed\", ו-firewall זורק את ה-ICMP הזה, כך שהשולח לא יודע. מוכיחים עם ping -M do -s 1472 מול גדלים קטנים יותר, או עם tracepath. התיקון: להתיר ICMP מסוג 3 קוד 4, או לעשות MSS clamping על ה-tunnel (iptables TCPMSS --clamp-mss-to-pmtu), או להוריד את ה-MTU של הממשק.") }
  ],
  quiz: [
    { q: b("mtr shows 35% loss at hop 5 and 0% at hops 6 to 9 (the destination). What do you conclude?", "mtr מראה 35% איבוד ב-hop 5 ו-0% ב-hops 6 עד 9 (היעד). מה המסקנה?"),
      options: [b("Hop 5 is losing a third of your traffic", "hop 5 מאבד שליש מהתעבורה שלך"), b("Hop 5 rate-limits ICMP replies; the path is fine", "hop 5 מגביל קצב של תשובות ICMP, והדרך תקינה"), b("The destination is overloaded", "היעד עמוס"), b("DNS is slow", "DNS איטי")], answer: 1,
      explain: b("If the loss were real, every hop after 5 would show it too.", "אם האיבוד היה אמיתי, כל hop אחרי 5 היה מראה אותו גם.") },
    { q: b("curl -w prints dns=0.005 connect=0.045 tls=0.130 ttfb=1.900. Where is most of the time?", "curl -w מדפיס dns=0.005 connect=0.045 tls=0.130 ttfb=1.900. איפה רוב הזמן?"),
      options: [b("DNS", "DNS"), b("The TCP handshake", "ה-TCP handshake"), b("The TLS handshake", "ה-TLS handshake"), b("The server producing the first byte", "השרת עד ה-byte הראשון")], answer: 3,
      explain: b("1.900 - 0.130 = 1.77 s after TLS finished: the backend is slow, not the network.", "1.900 פחות 0.130 הם 1.77 שניות אחרי ש-TLS הסתיים: ה-backend איטי, לא הרשת.") },
    { q: b("Which traceroute mode is most likely to pass a firewall in front of a web service?", "איזה מצב של traceroute הכי סביר שיעבור firewall שמול שירות web?"),
      options: [b("UDP to port 33434 and up", "UDP ל-port 33434 ומעלה"), b("ICMP echo", "ICMP echo"), b("TCP SYN to port 443 (-T -p 443)", "TCP SYN ל-port 443 (-T -p 443)"), b("They all pass equally", "כולם עוברים באותה מידה")], answer: 2,
      explain: b("The firewall already allows TCP 443 to that service, so the probes look like real traffic.", "ה-firewall כבר מתיר TCP 443 לשירות הזה, ולכן הבדיקות נראות כמו תעבורה אמיתית.") },
    { q: b("What does AWS VPC Reachability Analyzer do?", "מה עושה VPC Reachability Analyzer של AWS?"),
      options: [b("Sends test packets and measures latency", "שולח packets לבדיקה ומודד latency"), b("Analyzes routes, SGs, NACLs and gateways and names what blocks the path", "מנתח routes, SGs, NACLs ו-gateways ומציין מה חוסם את הדרך"), b("Captures packets like tcpdump", "מקליט packets כמו tcpdump"), b("Replaces VPC Flow Logs", "מחליף את VPC Flow Logs")], answer: 1,
      explain: b("It's a configuration analysis: no packets are sent.", "זה ניתוח של קונפיגורציה: לא נשלחים packets.") }
  ],
  related: ["net-packet-capture", "linux-networking-commands", "net-troubleshooting", "net-hops-paths", "net-errors-by-layer", "net-dns-operations", "net-tcp-deep", "net-vpc"]
});

// ================================================================== 3. Mirroring, TAPs and flows
const mfFlowLog = pre(`
# AWS VPC Flow Logs, default format (version account eni src dst sport dport proto packets bytes start end action status)
2 111122223333 eni-0a1b2c3d4e5f60718 10.0.4.17 203.0.113.50 49152 443 6 12 4249 1765411200 1765411260 ACCEPT OK
2 111122223333 eni-0a1b2c3d4e5f60718 198.51.100.7 10.0.4.17 51234 22 6 1 60 1765411200 1765411260 REJECT OK`);
const mfAws = pre(`
# AWS: mirror one ENI to an NLB in front of Suricata/Zeek sensors (UDP 4789 listener on the NLB)
aws ec2 create-traffic-mirror-target --network-load-balancer-arn arn:aws:elasticloadbalancing:...:loadbalancer/net/sensors/abc
aws ec2 create-traffic-mirror-filter --description "all but backups"
aws ec2 create-traffic-mirror-filter-rule --traffic-mirror-filter-id tmf-0123 \\
  --traffic-direction ingress --rule-number 100 --rule-action accept \\
  --source-cidr-block 0.0.0.0/0 --destination-cidr-block 0.0.0.0/0
aws ec2 create-traffic-mirror-session --network-interface-id eni-0a1b2c3d4e5f60718 \\
  --traffic-mirror-target-id tmt-0456 --traffic-mirror-filter-id tmf-0123 \\
  --session-number 1 --packet-length 256          # truncate: keep headers, less cost and less data`);

INFRA.lessons.push({
  id: "net-traffic-mirroring-flows", track: "security", order: 19, icon: "🪞", level: 2, minutes: 16,
  title: b("Collecting Network Traffic for Security: Mirroring, TAPs, NetFlow and Flow Logs", "איסוף תעבורת רשת לאבטחה: mirroring, TAPs, NetFlow ו-flow logs"),
  tldr: b("Security teams collect traffic in two forms. Full packets come from a copy of the wire: a SPAN port or a TAP on-prem, VPC Traffic Mirroring or Packet Mirroring in the cloud. Flow records say who talked to whom, when and how much: NetFlow, IPFIX, sFlow and cloud flow logs. Packets prove what was sent, for a short window. Flows answer who-talked-to-whom, for months.",
          "צוותי אבטחה אוספים תעבורה בשתי צורות. packets מלאים מגיעים מעותק של הקו: SPAN port או TAP ב-on-prem, VPC Traffic Mirroring או Packet Mirroring בענן. רשומות flow אומרות מי דיבר עם מי, מתי וכמה: NetFlow, IPFIX, sFlow ו-flow logs של הענן. packets מוכיחים מה נשלח, לחלון זמן קצר. flows עונים על מי דיבר עם מי, לחודשים."),
  intro: b(`<p>The security team gets an alert from a partner: one of your servers may have been talking to a known bad address, some time in the last two months. "Can you check?" You open your tools. There are logs from the applications, and nothing from the network.</p>
<p>Nobody can record the past, so somebody has to decide today what to collect. In this lesson we'll sort out the confusing names, see the two forms of network evidence, packets and flows, on-prem and in the cloud, and finish with a plan for what to keep and for how long.</p>`,
           `<p>צוות האבטחה מקבל התראה משותף עסקי: ייתכן שאחד השרתים שלכם דיבר עם כתובת זדונית מוכרת, מתישהו בחודשיים האחרונים. "אתה יכול לבדוק?" אתה פותח את הכלים. יש לוגים מהאפליקציות, ומהרשת אין כלום.</p>
<p>אי אפשר להקליט את העבר, ולכן מישהו צריך להחליט היום מה אוספים. בשיעור הזה נעשה סדר בשמות המבלבלים, נכיר את שתי הצורות של ראיות מהרשת, packets ו-flows, גם ב-on-prem וגם בענן, ונסיים בתוכנית: מה שומרים ולכמה זמן.</p>`),
  analogy: b("Full packet capture is a recording of every phone call. Flow records are the phone bill: numbers, times, durations, no voices. You can keep the bill for years and search it fast; you keep recordings for a few days, on a few lines, when you really need to hear what was said.",
             "full packet capture הוא הקלטה של כל שיחת טלפון. רשומות flow הן חשבון הטלפון: מספרים, שעות ומשכים, בלי קולות. את החשבון אפשר לשמור שנים ולחפש בו מהר. הקלטות שומרים כמה ימים, על כמה קווים, כשבאמת צריך לשמוע מה נאמר."),
  sections: [
    sec("Which name were you looking for?", "איזה שם חיפשת?",
      `<p>Half the difficulty here is the vocabulary. Several names get mixed up, and they answer different questions. In the table, the last column is the one to compare, because everything ends up as either <strong>packets</strong> (the content itself) or <strong>flow records</strong> (a summary of who talked to whom):</p>
<table><tr><th>Name</th><th>What it is</th><th>Gives you</th></tr><tr><td><strong>Packet capture (PCAP)</strong></td><td>Recording packets to a file, e.g. with tcpdump or a sensor</td><td>Full packets</td></tr><tr><td><strong>Port mirroring / SPAN</strong></td><td>A switch copies the traffic of some ports or VLANs to a monitor port. RSPAN carries it over a VLAN, ERSPAN over GRE to another network</td><td>A copy of packets</td></tr><tr><td><strong>Network TAP</strong></td><td>A hardware device on the cable that copies every bit, passively</td><td>A complete copy of packets</td></tr><tr><td><strong>Packet broker</strong></td><td>A box that collects copies from many TAPs and SPANs, filters, dedups and sends each tool what it needs</td><td>Copies, routed to tools</td></tr><tr><td><strong>VPC Traffic Mirroring / Packet Mirroring / virtual network TAP</strong></td><td>SPAN for cloud NICs (AWS / Google Cloud / Azure)</td><td>A copy of packets, wrapped in a tunnel</td></tr><tr><td><strong>NetFlow, IPFIX, sFlow</strong></td><td>Routers and switches export summaries of conversations</td><td>Flow records (metadata)</td></tr><tr><td><strong>VPC Flow Logs, VNet flow logs</strong></td><td>The cloud's flow records</td><td>Flow records, with allow/deny</td></tr><tr><td><strong>IDS / IPS</strong></td><td>The tools that <em>read</em> the copy: detect (IDS) or sit inline and block (IPS)</td><td>Alerts</td></tr></table>
<p>If you remember "the thing that sends a copy of the packets to a security box", you probably mean <strong>port mirroring (SPAN)</strong> or a <strong>TAP</strong>, and in the cloud, <strong>traffic mirroring</strong>. If you remember "the protocol that reports traffic to a collector", it's <strong>NetFlow / IPFIX</strong> or <strong>sFlow</strong>.</p>
<p>We'll take the packets first, and start where there is still a cable.</p>`,
      `<p>חצי מהקושי כאן הוא המילים. יש כמה שמות שמתבלבלים ביניהם, והם עונים על שאלות שונות. בטבלה כדאי להשוות את העמודה האחרונה, כי הכול נגמר באחד משניים: <strong>packets</strong>, כלומר התוכן עצמו, או <strong>רשומות flow</strong>, כלומר סיכום של מי דיבר עם מי:</p>
<table><tr><th>שם</th><th>מה זה</th><th>מה מקבלים</th></tr><tr><td><strong>Packet capture (PCAP)</strong></td><td>הקלטה של packets לקובץ, למשל עם tcpdump או sensor</td><td>packets מלאים</td></tr><tr><td><strong>Port mirroring או SPAN</strong></td><td>ה-switch מעתיק את התעבורה של ports או VLANs ל-port של ניטור. RSPAN מעביר את העותק דרך VLAN, ו-ERSPAN דרך GRE לרשת אחרת</td><td>עותק של packets</td></tr><tr><td><strong>Network TAP</strong></td><td>מכשיר חומרה על הכבל שמעתיק כל bit, באופן פסיבי</td><td>עותק מלא של packets</td></tr><tr><td><strong>Packet broker</strong></td><td>קופסה שאוספת עותקים מהרבה TAPs ו-SPANs, מסננת, מורידה כפילויות ושולחת לכל כלי את מה שהוא צריך</td><td>עותקים שמנותבים לכלים</td></tr><tr><td><strong>VPC Traffic Mirroring, Packet Mirroring, virtual network TAP</strong></td><td>SPAN לכרטיסי רשת בענן (AWS, Google Cloud, Azure)</td><td>עותק של packets, עטוף ב-tunnel</td></tr><tr><td><strong>NetFlow, IPFIX, sFlow</strong></td><td>routers ו-switches מייצאים סיכומים של שיחות</td><td>רשומות flow (metadata)</td></tr><tr><td><strong>VPC Flow Logs, VNet flow logs</strong></td><td>רשומות ה-flow של הענן</td><td>רשומות flow, עם allow או deny</td></tr><tr><td><strong>IDS או IPS</strong></td><td>הכלים ש<em>קוראים</em> את העותק: מזהים (IDS) או יושבים בתוך הנתיב וחוסמים (IPS)</td><td>התראות</td></tr></table>
<p>אם אתה זוכר "הדבר ששולח עותק של ה-packets לקופסת אבטחה", כנראה הכוונה ל-<strong>port mirroring (SPAN)</strong> או ל-<strong>TAP</strong>, ובענן ל-<strong>traffic mirroring</strong>. אם אתה זוכר "הפרוטוקול שמדווח על תעבורה ל-collector", זה <strong>NetFlow או IPFIX</strong>, או <strong>sFlow</strong>.</p>
<p>נתחיל מה-packets, ומהמקום שבו עדיין יש כבל.</p>`),
    sec("A copy of the wire on-prem: SPAN, TAP, broker", "עותק של הקו ב-on-prem: SPAN, TAP ו-broker",
      `<p>The cheapest way to get a copy is to ask the switch. <strong>SPAN</strong> is free, because the switch already has it. But copying is low priority. When the switch is busy, the copies are dropped first and nobody is told. The arithmetic can also be against you: a SPAN of a full-duplex 10 Gbps port can need up to 20 Gbps on a 10 Gbps monitor port. Some switches also drop malformed frames, which are exactly what you wanted to see.</p>
<p>When you can't accept holes, you put a device on the cable itself. <strong>A TAP</strong> copies every bit and can't be misconfigured remotely, and a passive optical TAP keeps the link up if it loses power. It sends each direction on its own output. The price is money, and a short outage to install it.</p>
<p>With many copies and many tools, you need something in the middle. That is the <strong>packet broker</strong>. It aggregates the feeds, filters them (no backups to the IDS), dedups the same packet seen at two points, and slices payloads (keep 128 bytes). It can also load-balance one 100 Gbps feed to ten 10 Gbps sensors, while keeping each flow on the same sensor.</p>
<blockquote>⚠️ <strong>Production tip:</strong> monitor the monitoring. Alert when a sensor's packet rate drops or its kernel drop counter rises. A SPAN that loses 30% looks exactly like a quiet network.</blockquote>
<p>Two of these three are boxes that you plug in. What do you do when the cable belongs to somebody else?</p>`,
      `<p>הדרך הזולה ביותר לקבל עותק היא לבקש מה-switch. <strong>SPAN</strong> חינמי, כי ה-switch כבר יודע לעשות את זה. אבל ההעתקה בעדיפות נמוכה. כשה-switch עמוס, העותקים נזרקים ראשונים ואף אחד לא מקבל הודעה. גם החשבון יכול לעבוד נגדך: SPAN של port של 10 Gbps ב-full duplex יכול לדרוש עד 20 Gbps על port ניטור של 10 Gbps. ויש switches שזורקים frames פגומים, ובדיוק אותם רצית לראות.</p>
<p>כשאי אפשר להשלים עם חורים, שמים מכשיר על הכבל עצמו. <strong>TAP</strong> מעתיק כל bit, ואי אפשר לשבש את ההגדרה שלו מרחוק. TAP אופטי פסיבי שומר על הקו גם כשאין לו חשמל. הוא שולח כל כיוון ביציאה נפרדת. המחיר הוא כסף, והשבתה קצרה בזמן ההתקנה.</p>
<p>כשיש הרבה עותקים והרבה כלים, צריך משהו באמצע. זה ה-<strong>packet broker</strong>. הוא מאחד את ה-feeds, מסנן אותם (בלי גיבויים ל-IDS), מוריד כפילויות של אותו packet שנראה בשתי נקודות, וחותך payload (שומר 128 bytes). הוא גם יכול לחלק feed אחד של 100 Gbps לעשרה sensors של 10 Gbps, תוך שמירה שכל flow הולך לאותו sensor.</p>
<blockquote>⚠️ <strong>טיפ ל-production:</strong> מנטרים את הניטור. מתריעים כשקצב ה-packets של sensor יורד או כשמונה ה-drops ב-kernel שלו עולה. SPAN שמאבד 30% נראה בדיוק כמו רשת שקטה.</blockquote>
<p>שניים מהשלושה הם קופסאות שמחברים לרשת. מה עושים כשהכבל שייך למישהו אחר?</p>`),
    sec("A copy of the wire in the cloud", "עותק של הקו בענן",
      `<p>In the cloud the provider makes the copy for you. The hypervisor copies packets from a NIC, wraps them in a tunnel (VXLAN on UDP 4789 in AWS and Azure) and sends them to your sensors. The three big clouds do this differently, and the last row matters before you design anything:</p>
<table><tr><th></th><th>AWS VPC Traffic Mirroring</th><th>Google Cloud Packet Mirroring</th><th>Azure virtual network TAP</th></tr><tr><td><strong>Source</strong></td><td>An ENI, on supported (Nitro) instance types only. Check the list: the newest families and most bare-metal types aren't on it</td><td>Instances, subnets or network tags in one VPC and region</td><td>A VM NIC</td></tr><tr><td><strong>Destination</strong></td><td>An ENI, an NLB with a UDP 4789 listener, or a Gateway Load Balancer endpoint</td><td>Collectors behind an internal passthrough Network Load Balancer</td><td>A VM NIC or an internal load balancer, in the same or a peered VNet</td></tr><tr><td><strong>Cost and limits</strong></td><td>Per session-hour, plus data transfer. Mirrored packets count toward the instance's bandwidth, and they're dropped first when it's busy</td><td>Per GB processed, plus collector VMs and cross-zone egress. Mirrored traffic counts as the VM's egress</td><td>Check the pricing page; the docs list limits such as no IPv6</td></tr><tr><td><strong>Status (Dec 2026)</strong></td><td>Generally available</td><td>Generally available. Google now recommends the newer out-of-band mirroring in Network Security Integration for new deployments</td><td><strong>Public preview</strong> in selected regions. An earlier preview (2019) never reached GA and was withdrawn; the current one started in 2025. Treat it as preview until Microsoft says GA</td></tr></table>
<p>In AWS the setup has four parts, in this order: a target, a filter, a rule in the filter, and a session that connects one ENI to all of them. Notice the last flag:</p>
${mfAws}
<p>With <code>--packet-length 256</code> only the start of each packet is copied. The rule here accepts all inbound traffic. To see the other direction as well, add a second rule for egress.</p>
<p>The cloud mirror has a blind spot in <strong>Kubernetes</strong>. Two pods on one node talk through the node's virtual bridge and never cross the NIC, so a mirror on the node's ENI misses them. Use an eBPF tool on the node (Cilium Hubble, a Zeek or Suricata DaemonSet). Google Cloud documents this as needing intranode visibility on GKE.</p>
<p>Even without blind spots, nobody keeps two months of packets for every server. For the question from our partner, we need something much smaller.</p>`,
      `<p>בענן הספק מכין את העותק בשבילך. ה-hypervisor מעתיק packets מכרטיס רשת, עוטף אותם ב-tunnel (VXLAN על UDP 4789 ב-AWS וב-Azure) ושולח אותם ל-sensors שלך. שלושת העננים הגדולים עושים את זה אחרת, והשורה האחרונה חשובה לפני שמתכננים משהו:</p>
<table><tr><th></th><th>AWS VPC Traffic Mirroring</th><th>Google Cloud Packet Mirroring</th><th>Azure virtual network TAP</th></tr><tr><td><strong>מקור</strong></td><td>ENI, רק על סוגי instances נתמכים (Nitro). בודקים ברשימה: המשפחות החדשות ביותר ורוב סוגי ה-bare metal לא נמצאים בה</td><td>instances, subnets או network tags ב-VPC וב-region אחד</td><td>כרטיס רשת של VM</td></tr><tr><td><strong>יעד</strong></td><td>ENI, NLB עם listener של UDP 4789, או Gateway Load Balancer endpoint</td><td>collectors מאחורי internal passthrough Network Load Balancer</td><td>כרטיס רשת של VM או internal load balancer, באותה VNet או ב-VNet מחוברת ב-peering</td></tr><tr><td><strong>עלות ומגבלות</strong></td><td>לפי שעת session, ועוד data transfer. packets משוכפלים נספרים ברוחב הפס של ה-instance, ונזרקים ראשונים כשהוא עמוס</td><td>לפי GB שעובד, ועוד ה-VMs של ה-collectors ו-egress בין zones. התעבורה המשוכפלת נספרת כ-egress של ה-VM</td><td>בודקים בדף התמחור. התיעוד מפרט מגבלות, למשל שאין IPv6</td></tr><tr><td><strong>סטטוס (דצמבר 2026)</strong></td><td>זמין באופן כללי (GA)</td><td>GA. Google ממליצה היום על ה-mirroring החדש מחוץ לנתיב, ב-Network Security Integration, לפריסות חדשות</td><td><strong>Public preview</strong> ב-regions נבחרים. preview קודם (2019) לא הגיע ל-GA ונסגר, והנוכחי התחיל ב-2025. מתייחסים אליו כ-preview עד ש-Microsoft מכריזה על GA</td></tr></table>
<p>ב-AWS ההקמה מורכבת מארבעה חלקים, בסדר הזה: יעד, filter, חוק בתוך ה-filter, ו-session שמחבר ENI אחד לכולם. שים לב ל-flag האחרון:</p>
${mfAws}
<p>עם <code>--packet-length 256</code> מועתקת רק ההתחלה של כל packet. החוק כאן מקבל את כל התעבורה הנכנסת. כדי לראות גם את הכיוון השני, מוסיפים חוק נוסף ל-egress.</p>
<p>ל-mirror של הענן יש נקודה עיוורת ב-<strong>Kubernetes</strong>. שני Pod-ים על אותו node מדברים דרך ה-bridge הווירטואלי של ה-node ולא עוברים בכרטיס הרשת, ולכן mirror על ה-ENI של ה-node מפספס אותם. משתמשים בכלי eBPF על ה-node (Cilium Hubble, או Zeek או Suricata כ-DaemonSet). Google Cloud מתעדת שב-GKE צריך לשם כך intranode visibility.</p>
<p>גם בלי נקודות עיוורות, אף אחד לא שומר חודשיים של packets מכל שרת. לשאלה של השותף צריך משהו הרבה יותר קטן.</p>`),
    sec("Flow records: NetFlow, IPFIX, sFlow and cloud flow logs", "רשומות flow: NetFlow, IPFIX, sFlow ו-flow logs בענן",
      `<p>A <strong>flow</strong> is all the packets that share the 5-tuple: source and destination IP and port, and protocol. The <strong>exporter</strong> (router, switch, firewall, hypervisor) counts packets and bytes per flow. When the flow ends or a timer fires, it sends one record to a <strong>collector</strong>. Three of the formats below are generations of that idea. The last one, sFlow, works differently:</p>
<table><tr><th>Format</th><th>Notes</th></tr><tr><td><strong>NetFlow v5</strong></td><td>Cisco, fixed fields, IPv4 only. Still everywhere</td></tr><tr><td><strong>NetFlow v9</strong></td><td>Templates: the exporter says which fields it sends. IPv6, MPLS</td></tr><tr><td><strong>IPFIX</strong></td><td>The IETF standard built on v9 (RFC 7011), sometimes called "v10". Vendor fields allowed</td></tr><tr><td><strong>sFlow</strong></td><td>Different idea: <em>samples</em> 1 packet in N (e.g. 1 in 4096) and sends its first ~128 bytes, plus interface counters. Cheap in switch hardware, good for big pictures, blind to a single short connection</td></tr></table>
<p>The timers explain why flows arrive late and in pieces. A long download is reported every <em>active timeout</em> (often 60 s), and a quiet flow after the <em>inactive timeout</em> (often 15 s).</p>
<p><strong>Cloud flow logs</strong> are the same idea, with one extra column you can't get elsewhere: whether the security group or NACL <em>accepted or rejected</em> the traffic. Here are two AWS records. Which one worries you?</p>
${mfFlowLog}
<p>The first is a server talking to port 443 outside, and it was accepted. The second is somebody on the internet trying port 22, and the REJECT says that the rules did their job. To answer our partner, you'd search the first kind for one address.</p>
<p>Each cloud has its own limits, and they decide what you'll be missing:</p>
<ul><li><strong>AWS VPC Flow Logs:</strong> per VPC, subnet or ENI. The aggregation interval is 1 or 10 minutes (10 is the default). Custom formats add fields like <code>pkt-srcaddr</code>, <code>tcp-flags</code> and <code>flow-direction</code>. Not logged: traffic to the Amazon DNS resolver, instance metadata, DHCP, NTP to Amazon Time Sync, and mirrored traffic.</li><li><strong>Google Cloud VPC Flow Logs:</strong> sampled. You set the sampling rate and the aggregation interval (5 s to 15 min), and Google also samples before your rate applies, so counts are estimates.</li><li><strong>Azure:</strong> <em>VNet flow logs</em> replace NSG flow logs. You can't create new NSG flow logs since June 2025, and they retire on 30 September 2027.</li></ul>
<p>Packets and flows are only raw material. Who turns them into an alert?</p>`,
      `<p><strong>Flow</strong> הוא כל ה-packets עם אותו 5-tuple: כתובת ו-port של המקור, כתובת ו-port של היעד, ופרוטוקול. ה-<strong>exporter</strong> (router, switch, firewall או hypervisor) סופר packets ו-bytes לכל flow. כשה-flow נגמר או כשטיימר פוקע, הוא שולח רשומה אחת ל-<strong>collector</strong>. שלושה מהפורמטים כאן הם דורות של אותו רעיון. האחרון, sFlow, עובד אחרת:</p>
<table><tr><th>פורמט</th><th>הערות</th></tr><tr><td><strong>NetFlow v5</strong></td><td>של Cisco, שדות קבועים, רק IPv4. עדיין נמצא בכל מקום</td></tr><tr><td><strong>NetFlow v9</strong></td><td>templates: ה-exporter מודיע אילו שדות הוא שולח. תומך ב-IPv6 וב-MPLS</td></tr><tr><td><strong>IPFIX</strong></td><td>התקן של IETF שנבנה על v9 (RFC 7011), ולפעמים קוראים לו "v10". מותרים בו שדות של יצרנים</td></tr><tr><td><strong>sFlow</strong></td><td>רעיון אחר: <em>דוגם</em> packet אחד מכל N (למשל אחד מ-4096) ושולח את ה-128 bytes הראשונים שלו בערך, יחד עם מונים של הממשק. זול בחומרה של switch, טוב לתמונה הגדולה, ועיוור לחיבור קצר בודד</td></tr></table>
<p>הטיימרים מסבירים למה flows מגיעים באיחור ובחתיכות. הורדה ארוכה מדווחת כל <em>active timeout</em> (הרבה פעמים 60 s), ו-flow שקט מדווח אחרי <em>inactive timeout</em> (הרבה פעמים 15 s).</p>
<p><strong>Flow logs בענן</strong> הם אותו רעיון, עם עמודה אחת שאי אפשר לקבל במקום אחר: האם ה-security group או ה-NACL <em>קיבלו או דחו</em> את התעבורה. הנה שתי רשומות של AWS. איזו מהן מדאיגה אותך?</p>
${mfFlowLog}
<p>הראשונה היא שרת שמדבר עם port 443 בחוץ, והיא התקבלה. השנייה היא מישהו מהאינטרנט שמנסה את port 22, וה-REJECT אומר שהחוקים עשו את שלהם. כדי לענות לשותף, היית מחפש כתובת אחת ברשומות מהסוג הראשון.</p>
<p>לכל ענן יש מגבלות משלו, והן קובעות מה יהיה חסר לך:</p>
<ul><li><strong>AWS VPC Flow Logs:</strong> לפי VPC, subnet או ENI. ה-aggregation interval הוא דקה או 10 דקות (ברירת המחדל היא 10). פורמט מותאם מוסיף שדות כמו <code>pkt-srcaddr</code>, <code>tcp-flags</code> ו-<code>flow-direction</code>. מה לא נרשם: תעבורה ל-DNS resolver של Amazon, ל-instance metadata, DHCP, NTP מול Amazon Time Sync, ותעבורה משוכפלת.</li><li><strong>Google Cloud VPC Flow Logs:</strong> מבוססים על דגימה. אתה קובע את קצב הדגימה ואת ה-aggregation interval (מ-5 s עד 15 דקות), ו-Google דוגמת גם לפני הקצב שלך, ולכן המספרים הם הערכה.</li><li><strong>Azure:</strong> <em>VNet flow logs</em> מחליפים את NSG flow logs. מיוני 2025 אי אפשר ליצור NSG flow logs חדשים, והם נסגרים ב-30 בספטמבר 2027.</li></ul>
<p>packets ו-flows הם רק חומר גלם. מי הופך אותם להתראה?</p>`),
    sec("Who reads it, and what each sees", "מי קורא את זה, ומה כל אחד רואה",
      `<p>Four kinds of tools read this data, and each works at a different level. <strong>IDS / IPS</strong> tools such as Suricata and Snort match signatures against packets. Passive, on a mirror, that is an IDS. Inline in the path it's an IPS, which can block but also adds latency and a failure point.</p>
<p><strong>Zeek</strong> doesn't look for attacks first. It turns packets into protocol logs (<code>conn.log</code>, <code>dns.log</code>, <code>http.log</code>, <code>ssl.log</code>, <code>files.log</code>). These logs are small enough to keep for months, and still say much more than a flow record.</p>
<p><strong>NDR</strong> is a product that does the above, plus baselines and investigation. The <strong>SIEM</strong> comes last. It receives alerts, Zeek logs and flow logs, and joins them with identity and EDR data.</p>
<p>This table puts the three kinds of evidence side by side. Read the size and retention rows together:</p>
<table><tr><th></th><th>Full packets</th><th>Zeek logs</th><th>Flow records / flow logs</th></tr><tr><td><strong>Content</strong></td><td>Yes, if not encrypted</td><td>Protocol fields: DNS names, HTTP hosts, TLS SNI, file hashes</td><td>No: addresses, ports, bytes, time (and allow/deny in the cloud)</td></tr><tr><td><strong>Size for 1 Gbps</strong></td><td>~10.8 TB a day</td><td>Roughly 1% of the packets, depending on the traffic</td><td>Much smaller again</td></tr><tr><td><strong>Typical retention</strong></td><td>Hours to days</td><td>Weeks to months</td><td>Months to a year or more</td></tr><tr><td><strong>Scale</strong></td><td>Hard: sensors, disks, brokers</td><td>Medium</td><td>Easy: every router and cloud has it</td></tr><tr><td><strong>Encryption</strong></td><td>TLS hides the payload; TLS 1.3 hides the certificate; ECH hides the SNI. In a service mesh with mTLS, pod-to-pod traffic is all encrypted, so a mirror sees only sizes and timing</td><td>Same limits; still has SNI, JA4 fingerprints, sizes</td><td>Not affected: it never had content</td></tr></table>
<p>There is no best column. Each one to the right forgets more and lasts longer, and encryption hides much of the content from the first two. So the choice depends on the question.</p>`,
      `<p>ארבעה סוגי כלים קוראים את המידע הזה, וכל אחד עובד ברמה אחרת. כלי <strong>IDS או IPS</strong>, כמו Suricata ו-Snort, משווים packets לחתימות. באופן פסיבי, על mirror, זה IDS. בתוך הנתיב זה IPS, שיכול לחסום אבל גם מוסיף latency ונקודת כשל.</p>
<p><strong>Zeek</strong> לא מחפש קודם כול תקיפות. הוא הופך packets ללוגים לפי פרוטוקול (<code>conn.log</code>, <code>dns.log</code>, <code>http.log</code>, <code>ssl.log</code>, <code>files.log</code>). הלוגים האלה קטנים מספיק כדי לשמור אותם חודשים, ועדיין מספרים הרבה יותר מרשומת flow.</p>
<p><strong>NDR</strong> הוא מוצר שעושה את כל זה, ועוד baselines וכלי חקירה. ה-<strong>SIEM</strong> נמצא בסוף. הוא מקבל התראות, לוגים של Zeek ו-flow logs, ומחבר אותם עם מידע על זהויות ועם EDR.</p>
<p>הטבלה הזאת שמה את שלושת סוגי הראיות זה ליד זה. קרא ביחד את השורות של הנפח ושל השמירה:</p>
<table><tr><th></th><th>packets מלאים</th><th>לוגים של Zeek</th><th>רשומות flow או flow logs</th></tr><tr><td><strong>תוכן</strong></td><td>כן, אם לא מוצפן</td><td>שדות של פרוטוקולים: שמות DNS, hosts של HTTP, SNI של TLS, hashes של קבצים</td><td>לא: כתובות, ports, bytes וזמן (ובענן גם allow או deny)</td></tr><tr><td><strong>נפח ל-1 Gbps</strong></td><td>בערך 10.8 TB ביום</td><td>בערך 1% מה-packets, תלוי בתעבורה</td><td>עוד הרבה פחות</td></tr><tr><td><strong>שמירה טיפוסית</strong></td><td>שעות עד ימים</td><td>שבועות עד חודשים</td><td>חודשים עד שנה ויותר</td></tr><tr><td><strong>קנה מידה</strong></td><td>קשה: sensors, דיסקים, brokers</td><td>בינוני</td><td>קל: יש את זה בכל router ובכל ענן</td></tr><tr><td><strong>הצפנה</strong></td><td>TLS מסתיר את ה-payload, TLS 1.3 מסתיר את התעודה, ו-ECH מסתיר את ה-SNI. ב-service mesh עם mTLS כל התעבורה בין Pod-ים מוצפנת, ו-mirror רואה רק גדלים ותזמון</td><td>אותן מגבלות. עדיין יש SNI, טביעות JA4 וגדלים</td><td>לא מושפע: מלכתחילה לא היה בו תוכן</td></tr></table>
<p>אין כאן עמודה מנצחת. ככל שמתקדמים מה-packets אל ה-flows, שוכחים יותר ושומרים לאורך יותר זמן, וההצפנה מסתירה חלק גדול מהתוכן משני הראשונים. לכן הבחירה תלויה בשאלה.</p>`),
    sec("Choosing: a decision guide", "איך בוחרים: מדריך החלטה",
      `<p>Find the question that you'll be asked, and read what to collect for it:</p>
<table><tr><th>You need to…</th><th>Use</th></tr><tr><td>Prove exactly what was sent (forensics, a legal question, a protocol bug)</td><td>Full capture, for a short window, at a few chosen points</td></tr><tr><td>Know who talked to whom for the last 90 days</td><td>Flow logs or IPFIX into the SIEM or a data lake</td></tr><tr><td>Know which DNS names, TLS servers and files were involved</td><td>Zeek logs from a mirror or TAP</td></tr><tr><td>Alert on known attacks</td><td>Suricata or Snort on a mirror; inline (IPS) only where you accept the risk</td></tr><tr><td>Prove a security group blocked it</td><td>Cloud flow logs (the REJECT rows)</td></tr><tr><td>Watch pod-to-pod traffic</td><td>eBPF on the node (Hubble), not a cloud mirror</td></tr></table>
<p>Real environments need more than one row, so combine them. A sensible cloud setup has three layers. Flow logs everywhere, always, because they are cheap and can be kept for long. Zeek and Suricata on a mirror of the internet egress and the crown-jewel subnets. And full packets in a ring buffer of a few days on the same sensors, so an incident can pull the window it needs.</p>
<blockquote>💡 <strong>Real world:</strong> full capture is also a privacy and legal matter. Decide in advance who may open a pcap, how long it's kept, and how it's deleted. Mirrors often run into this before they run into cost.</blockquote>
<p>With the first layer alone, the partner's question would have been one search over two months of flow logs. Remember it this way: packets prove, flows remember. To see how a product turns all this into detections, continue with <a href="#/lesson/sec-ndr-network-detection">NDR</a>. To practise reading packets yourself, go to <a href="#/lesson/net-packet-capture">packet capture with tcpdump</a>.</p>`,
      `<p>מצא את השאלה שישאלו אותך, וראה מה צריך לאסוף בשבילה:</p>
<table><tr><th>צריך…</th><th>משתמשים ב-</th></tr><tr><td>להוכיח בדיוק מה נשלח (forensics, שאלה משפטית, באג בפרוטוקול)</td><td>full capture, לחלון זמן קצר, בכמה נקודות שבוחרים</td></tr><tr><td>לדעת מי דיבר עם מי ב-90 הימים האחרונים</td><td>flow logs או IPFIX לתוך ה-SIEM או ל-data lake</td></tr><tr><td>לדעת אילו שמות DNS, שרתי TLS וקבצים היו מעורבים</td><td>לוגים של Zeek מ-mirror או מ-TAP</td></tr><tr><td>להתריע על תקיפות מוכרות</td><td>Suricata או Snort על mirror. בתוך הנתיב (IPS) רק איפה שמקבלים את הסיכון</td></tr><tr><td>להוכיח ש-security group חסם</td><td>flow logs של הענן (השורות של REJECT)</td></tr><tr><td>לראות תעבורה בין Pod-ים</td><td>eBPF על ה-node (Hubble), לא mirror של הענן</td></tr></table>
<p>סביבה אמיתית צריכה יותר משורה אחת, ולכן משלבים. מבנה הגיוני בענן בנוי משלוש שכבות. Flow logs בכל מקום ותמיד, כי הם זולים ואפשר לשמור אותם הרבה זמן. Zeek ו-Suricata על mirror של היציאה לאינטרנט ושל ה-subnets הכי חשובים. ו-packets מלאים ב-ring buffer של כמה ימים על אותם sensors, כדי שבזמן אירוע אפשר יהיה לשלוף את החלון שצריך.</p>
<blockquote>💡 <strong>מהעולם האמיתי:</strong> full capture הוא גם עניין של פרטיות ושל חוק. מחליטים מראש מי רשאי לפתוח pcap, כמה זמן שומרים אותו ואיך מוחקים. פרויקטים של mirroring נתקלים בזה הרבה פעמים עוד לפני שהם נתקלים בעלות.</blockquote>
<p>כבר עם השכבה הראשונה, השאלה של השותף הייתה הופכת לחיפוש אחד בחודשיים של flow logs. זכור את זה ככה: packets מוכיחים, flows זוכרים. כדי לראות איך מוצר הופך את כל זה לזיהוי תקיפות, המשך אל השיעור על <a href="#/lesson/sec-ndr-network-detection">NDR</a>. כדי להתאמן בקריאת packets, עבור אל <a href="#/lesson/net-packet-capture">הקלטה עם tcpdump</a>.</p>`)
  ],
  handsOn: [
    { cmd: "aws ec2 describe-traffic-mirror-sessions --query 'TrafficMirrorSessions[].[NetworkInterfaceId,TrafficMirrorTargetId,PacketLength]' --output table", what: b("List the mirror sessions in an account: which ENIs are copied, to which target, and whether packets are truncated. Each one is billed per hour, even after its instance is stopped.", "רשימת ה-sessions של mirroring בחשבון: אילו ENIs משוכפלים, לאיזה יעד, והאם ה-packets נחתכים. כל אחד מחויב לפי שעה, גם אחרי שה-instance שלו נעצר.") },
    { cmd: "aws ec2 create-flow-logs --resource-type VPC --resource-ids vpc-0abc --traffic-type REJECT --log-destination-type s3 --log-destination arn:aws:s3:::flowlogs-bucket --max-aggregation-interval 60", what: b("Log only rejected traffic of a VPC to S3, every minute: a cheap first step that shows what your security groups block.", "לרשום רק תעבורה שנדחתה ב-VPC ל-S3, כל דקה: צעד ראשון זול שמראה מה ה-security groups שלך חוסמים.") },
    { cmd: "sudo tcpdump -i eth0 -nn -c 20 'udp port 4789'", what: b("On a mirror target: you'll see the VXLAN-wrapped copies arriving. Zeek and Suricata decapsulate VXLAN themselves.", "על יעד של mirror: תראה את העותקים העטופים ב-VXLAN מגיעים. Zeek ו-Suricata פותחים את ה-VXLAN בעצמם.") },
    { cmd: "zeek -C -r capture.pcap && head -3 conn.log dns.log ssl.log", what: b("Turn a pcap into protocol logs and compare their size with the pcap.", "להפוך pcap ללוגים לפי פרוטוקול, ולהשוות את הגודל שלהם לגודל ה-pcap.") }
  ],
  mnemonic: b("Recording or phone bill? Packets prove, flows remember. SPAN is a switch feature, TAP is a box on the cable, flow logs say who was turned away.", "הקלטה או חשבון טלפון? packets מוכיחים, flows זוכרים. SPAN הוא יכולת של ה-switch, TAP הוא קופסה על הכבל, ו-flow logs אומרים את מי לא הכניסו."),
  pitfalls: [
    b("Mirroring everything \"just in case\". In AWS mirrored packets share the instance's bandwidth and are dropped first; you pay per session and for transfer, and the sensors drown. Mirror the important places, with filters and truncation.", "לשכפל הכול \"ליתר ביטחון\". ב-AWS ה-packets המשוכפלים חולקים את רוחב הפס של ה-instance ונזרקים ראשונים, משלמים לפי session ועל ההעברה, וה-sensors טובעים. משכפלים את המקומות החשובים, עם filters וחיתוך."),
    b("Expecting payload from flow logs. They never had it. And in Google Cloud they're sampled, so a single short connection may be missing.", "לצפות לתוכן מ-flow logs. אף פעם לא היה בהם. וב-Google Cloud הם מבוססים על דגימה, ולכן חיבור קצר בודד יכול להיעדר."),
    b("Placing the only sensor where pod-to-pod or same-host traffic never passes. Know where your blind spots are, and write them down.", "לשים את ה-sensor היחיד במקום שתעבורה בין Pod-ים או בתוך אותו host לא עוברת בו. צריך לדעת איפה הנקודות העיוורות, ולכתוב אותן."),
    b("Building a design on a preview feature (Azure virtual network TAP today) without a plan B, such as a sensor inline at the hub firewall or VNet flow logs.", "לבנות תכנון על יכולת ב-preview (היום Azure virtual network TAP) בלי תוכנית ב', כמו sensor בתוך הנתיב ב-firewall של ה-hub, או VNet flow logs.")
  ],
  interview: [
    { q: b("The CISO wants \"full packet capture of everything for a year\". What do you answer?", "ה-CISO רוצה \"full packet capture של הכול לשנה\". מה אתה עונה?"),
      a: b("Start from the questions they need answered. 1 Gbps average is about 10.8 TB a day, roughly 4 PB a year, before redundancy, most of it encrypted and useless, and full of personal data with legal weight. I'd propose layers: flow logs everywhere for a year (who talked to whom), Zeek protocol logs for 90 days from mirrors at egress and crown-jewel segments (DNS, TLS SNI, files), and full packets in a rolling 3-7 day buffer at the same points, frozen on demand when an incident starts. Then show the cost of each layer and what question it answers.", "מתחילים מהשאלות שהוא צריך לענות עליהן. ממוצע של 1 Gbps הוא בערך 10.8 TB ביום, כ-4 PB בשנה לפני יתירות, רובו מוצפן וחסר תועלת, ומלא במידע אישי עם משקל משפטי. הייתי מציע שכבות: flow logs בכל מקום לשנה (מי דיבר עם מי), לוגים של Zeek ל-90 יום מ-mirrors ביציאה ובסגמנטים הכי חשובים (DNS, SNI של TLS, קבצים), ו-packets מלאים ב-buffer מתגלגל של 3 עד 7 ימים באותן נקודות, שמוקפא לפי דרישה כשאירוע מתחיל. ואז מראים את העלות של כל שכבה ואיזו שאלה היא עונה.") },
    { q: b("What's the difference between NetFlow and sFlow, and when does it matter?", "מה ההבדל בין NetFlow ל-sFlow, ומתי זה משנה?"),
      a: b("NetFlow and IPFIX keep state per flow and export one record per conversation with exact counts (unless sampled NetFlow is configured). sFlow is stateless: it samples 1 in N packets and sends the header, plus interface counters. sFlow is cheap at 100 Gbps in switch silicon and great for top talkers and DDoS volume, but a 3-packet connection will usually not appear. For security investigations where one connection matters, you want unsampled flows or cloud flow logs.", "NetFlow ו-IPFIX שומרים state לכל flow ומייצאים רשומה אחת לכל שיחה עם ספירה מדויקת (אלא אם הוגדר sampled NetFlow). sFlow הוא stateless: דוגם packet אחד מכל N ושולח את ה-header, יחד עם מונים של הממשק. sFlow זול ב-100 Gbps בחומרה של switch ומצוין למציאת top talkers ולנפח של DDoS, אבל חיבור של 3 packets בדרך כלל לא יופיע. בחקירות אבטחה שבהן חיבור בודד חשוב, רוצים flows בלי דגימה, או flow logs של הענן.") },
    { q: b("Everything inside your mesh is mTLS. Is mirroring still worth it?", "כל מה שבתוך ה-mesh שלך הוא mTLS. האם mirroring עדיין שווה משהו?"),
      a: b("Less for content, still for behaviour. A mirror sees who connects to whom, sizes, timing, and new destinations, which catches lateral movement and beaconing. For content you have to observe at the endpoints: the mesh proxies' access logs, eBPF on the node, or application logs. And north-south egress to the internet is usually where a mirror still pays most.", "פחות בשביל תוכן, עדיין בשביל התנהגות. mirror רואה מי מתחבר למי, גדלים, תזמון ויעדים חדשים, וזה תופס lateral movement ו-beaconing. בשביל תוכן צריך להסתכל בקצוות: access logs של ה-proxies של ה-mesh, eBPF על ה-node או לוגים של האפליקציה. והיציאה לאינטרנט היא בדרך כלל המקום שבו mirror עדיין מחזיר הכי הרבה.") }
  ],
  quiz: [
    { q: b("You must answer \"did this server talk to that IP in the last 60 days?\" cheaply. What do you use?", "צריך לענות בזול על \"האם השרת הזה דיבר עם ה-IP ההוא ב-60 הימים האחרונים?\". במה משתמשים?"),
      options: [b("Full packet capture", "full packet capture"), b("Flow logs / IPFIX", "flow logs או IPFIX"), b("A Suricata signature", "חתימה של Suricata"), b("traceroute", "traceroute")], answer: 1,
      explain: b("Who-talked-to-whom over months is exactly what flow records are for, at a small fraction of the cost of packets.", "מי דיבר עם מי לאורך חודשים זה בדיוק התפקיד של רשומות flow, בחלק קטן מהעלות של packets.") },
    { q: b("Which is a hardware device on the cable that passively copies all traffic?", "מה מהבאים הוא מכשיר חומרה על הכבל שמעתיק את כל התעבורה באופן פסיבי?"),
      options: [b("SPAN port", "SPAN port"), b("Network TAP", "Network TAP"), b("sFlow agent", "sFlow agent"), b("VPC Flow Logs", "VPC Flow Logs")], answer: 1,
      explain: b("SPAN is a switch feature (and drops copies when busy); a TAP is a separate device that copies every bit.", "SPAN הוא יכולת של ה-switch (וזורק עותקים כשהוא עמוס). TAP הוא מכשיר נפרד שמעתיק כל bit.") },
    { q: b("AWS VPC Traffic Mirroring delivers the copies how?", "איך AWS VPC Traffic Mirroring מעביר את העותקים?"),
      options: [b("As pcap files in S3", "כקבצי pcap ב-S3"), b("VXLAN on UDP 4789 to an ENI, NLB or GWLB endpoint", "ב-VXLAN על UDP 4789 ל-ENI, ל-NLB או ל-GWLB endpoint"), b("As CloudWatch log lines", "כשורות ב-CloudWatch Logs"), b("Over SSH", "דרך SSH")], answer: 1,
      explain: b("The target must accept VXLAN on UDP 4789; an NLB needs a UDP 4789 listener or mirroring silently fails.", "היעד חייב לקבל VXLAN על UDP 4789. ל-NLB צריך listener של UDP 4789, אחרת ה-mirroring נכשל בשקט.") },
    { q: b("Pod A attacks pod B on the same Kubernetes node. Which collection sees it?", "Pod A תוקף את Pod B על אותו node ב-Kubernetes. איזה איסוף יראה את זה?"),
      options: [b("Cloud traffic mirroring of the node's NIC", "traffic mirroring של הענן על הכרטיס של ה-node"), b("VPC Flow Logs", "VPC Flow Logs"), b("An eBPF sensor on the node, such as Hubble", "sensor של eBPF על ה-node, כמו Hubble"), b("A TAP on the data centre uplink", "TAP על ה-uplink של ה-data center")], answer: 2,
      explain: b("The packets never leave the node, so only something on the node can see them.", "ה-packets לא יוצאים מה-node, ולכן רק משהו שנמצא עליו יכול לראות אותם.") }
  ],
  related: ["sec-ndr-network-detection", "net-packet-capture", "sec-soc-operations", "sec-detection-platform", "ebpf-fundamentals", "net-vpc", "net-l2-switching", "sec-incident-cloud-k8s"]
});

// ================================================================== 4. Cloud VM access from the command line
const vmSsh = pre(`
# AWS: key pair created at launch, downloaded once as dev-key.pem
chmod 600 ~/.ssh/dev-key.pem
ssh -i ~/.ssh/dev-key.pem ec2-user@203.0.113.10
The authenticity of host '203.0.113.10 (203.0.113.10)' can't be established.
ED25519 key fingerprint is SHA256:Xq3J0n1mH7c0nE2Fz1yQ0z8xY4dE5k9o2pL6rT1uVwA.
Are you sure you want to continue connecting (yes/no/[fingerprint])?

# your own key instead of a provider-made one
ssh-keygen -t ed25519 -f ~/.ssh/dev_ed25519 -C "dev laptop"

# allow port 22 from your current public IP only
MYIP=$(curl -s https://checkip.amazonaws.com)
aws ec2 authorize-security-group-ingress --group-id sg-0abc --protocol tcp --port 22 --cidr $MYIP/32`);
const vmConfig = pre(`
# ~/.ssh/config
Host bastion
  HostName 203.0.113.10
  User ec2-user
  IdentityFile ~/.ssh/dev_ed25519
  IdentitiesOnly yes

Host app-* 10.0.*
  User ec2-user
  IdentityFile ~/.ssh/dev_ed25519
  ProxyJump bastion            # hop through the bastion, keys stay on your laptop

Host app-1
  HostName 10.0.12.34

# then simply:
ssh app-1
ssh -J bastion ec2-user@10.0.12.34     # the same, without the config
scp -J bastion report.txt app-1:/tmp/`);
const vmSsm = pre(`
# needs: SSM Agent running (preinstalled on Amazon Linux, Ubuntu and Windows AMIs),
# an instance profile with AmazonSSMManagedInstanceCore, outbound 443 to
# ssm / ssmmessages (or VPC endpoints for them; SSM Agent before 3.3.40.0
# also needs ec2messages), and the
# Session Manager plugin on your laptop
aws ssm start-session --target i-0abc123def4567890

Starting session with SessionId: dev-0a1b2c3d4e5f67890
sh-5.2$ sudo -iu ec2-user

# port forwarding: local 5432 -> a private RDS behind the instance
aws ssm start-session --target i-0abc123def4567890 \\
  --document-name AWS-StartPortForwardingSessionToRemoteHost \\
  --parameters '{"host":["db.cluster-xyz.eu-west-1.rds.amazonaws.com"],"portNumber":["5432"],"localPortNumber":["15432"]}'

# real ssh/scp over SSM, in ~/.ssh/config
Host i-*
  User ec2-user
  ProxyCommand sh -c "aws ssm start-session --target %h --document-name AWS-StartSSHSession --parameters portNumber=%p"`);
const vmEic = pre(`
# EC2 Instance Connect: pushes YOUR public key to the instance for 60 seconds
aws ec2-instance-connect send-ssh-public-key --instance-id i-0abc123def4567890 \\
  --instance-os-user ec2-user --ssh-public-key file://~/.ssh/dev_ed25519.pub

# EC2 Instance Connect Endpoint: private subnet, no public IP, no bastion
aws ec2-instance-connect ssh --instance-id i-0abc123def4567890 --os-user ec2-user --connection-type eice`);
const vmGcpAz = pre(`
# Google Cloud: SSH through Identity-Aware Proxy, the VM needs no external IP
gcloud compute ssh vm-web --zone europe-west1-b --tunnel-through-iap
# firewall: allow tcp:22 from IAP's range 35.235.240.0/20 only
gcloud compute firewall-rules create allow-iap-ssh --network prod \\
  --allow tcp:22 --source-ranges 35.235.240.0/20
# OS Login: Linux accounts from Google identities and IAM roles, no keys in metadata
gcloud compute instances add-metadata vm-web --zone europe-west1-b --metadata enable-oslogin=TRUE

# Azure: sign in with Entra ID (VM extension AADSSHLoginForLinux + an RBAC role)
az ssh vm --resource-group rg-app --name vm-web
# Azure Bastion (Standard SKU or higher, native client support enabled)
az network bastion ssh --name bas-hub --resource-group rg-hub \\
  --target-resource-id /subscriptions/0000.../resourceGroups/rg-app/providers/Microsoft.Compute/virtualMachines/vm-web \\
  --auth-type AAD`);

INFRA.lessons.push({
  id: "cloud-vm-cli-access", track: "cloud", order: 80, icon: "🔑", level: 2, minutes: 16,
  title: b("Getting onto a Cloud VM from the Command Line, Safely", "להתחבר ל-VM בענן משורת הפקודה, בבטחה"),
  tldr: b("Plain SSH works: a key pair, the right default user, chmod 600, and port 22 open to your IP only. Better: no inbound port at all. AWS Session Manager, EC2 Instance Connect Endpoint, Google's IAP tunnel and Azure Bastion connect you through the provider, check your cloud identity, and log the session. At scale the goal is no long-lived keys, every session audited, and a tested break-glass path.",
          "SSH רגיל עובד: key pair, המשתמש הנכון לפי ה-image, chmod 600, ו-port 22 פתוח רק ל-IP שלך. עדיף: בלי port נכנס בכלל. כלים כמו Session Manager ו-EC2 Instance Connect Endpoint ב-AWS, ה-tunnel של IAP ב-Google ו-Azure Bastion מחברים אותך דרך הספק, בודקים את הזהות שלך בענן ורושמים את ה-session. בקנה מידה גדול המטרה היא בלי מפתחות שחיים לנצח, כל session מתועד, ודרך break-glass שנבדקה."),
  intro: b(`<p>First day on a new project. Somebody sends you an IP address and a file called <code>dev-key.pem</code> in the chat, and says "just SSH in". You try, and get <code>Permission denied (publickey).</code> You try another user name, then another. An hour later you're in, with a key that half the company has.</p>
<p>We'll first make plain SSH work, and understand why it fails. Then we'll take away its weak points one by one: the public IP, the open port, and finally the key itself. By the end you'll know the right command for AWS, Google Cloud and Azure, and what each error message is trying to say.</p>`,
           `<p>יום ראשון בפרויקט חדש. מישהו שולח לך בצ'אט כתובת IP וקובץ בשם <code>dev-key.pem</code>, ואומר "פשוט תתחבר ב-SSH". אתה מנסה, ומקבל <code>Permission denied (publickey).</code> אתה מנסה שם משתמש אחר, ועוד אחד. אחרי שעה אתה בפנים, עם מפתח שיש לחצי מהחברה.</p>
<p>קודם נגרום ל-SSH רגיל לעבוד, ונבין למה הוא נכשל. אחר כך נוריד את נקודות החולשה שלו אחת אחת: ה-IP הציבורי, ה-port הפתוח, ובסוף גם המפתח עצמו. בסוף תכיר את הפקודה הנכונה ל-AWS, ל-Google Cloud ול-Azure, ותבין מה כל הודעת שגיאה מנסה לומר.</p>`),
  analogy: b("An SSH key on port 22 is a house key: whoever holds a copy gets in, and you never know how many copies exist. Session Manager and IAP are a reception desk: you show your company badge, the guard checks you're on today's list, walks you in, and writes it in the book. There's no door on the street at all.",
             "מפתח SSH מול port 22 הוא מפתח של בית: מי שמחזיק עותק נכנס, ואף פעם אין לך מושג כמה עותקים קיימים. Session Manager ו-IAP הם דלפק קבלה: מציגים את התג של החברה, השומר בודק שאתה ברשימה של היום, מכניס אותך ורושם את זה בספר. ואין בכלל דלת שפונה לרחוב."),
  sections: [
    sec("SSH with a key: the basics that still fail", "SSH עם מפתח: היסודות שעדיין נכשלים",
      `<p>SSH with a key needs three things to match: a private key on your laptop, its public half on the server, and the right user name. The commands below connect with a key that AWS made, create a key of your own, and open the port. Stop at the question in the middle, because we'll come back to it:</p>
${vmSsh}
<p>If the login fails on a new machine, suspect the user name first. It depends on the image:</p>
<table><tr><th>Image</th><th>Default user</th></tr><tr><td>Amazon Linux, RHEL, SUSE on AWS</td><td><code>ec2-user</code></td></tr><tr><td>Ubuntu</td><td><code>ubuntu</code></td></tr><tr><td>Debian on AWS</td><td><code>admin</code></td></tr><tr><td>Azure (any Linux)</td><td>The name you chose at creation; the portal suggests <code>azureuser</code></td></tr><tr><td>Google Cloud</td><td><code>gcloud compute ssh</code> creates a user from your local name, or OS Login creates one from your Google identity</td></tr></table>
<p><strong>Why chmod 600?</strong> OpenSSH refuses a private key that others can read.</p>
<p><strong>Why open port 22 to your IP only?</strong> Because <code>0.0.0.0/0</code> on 22 gets thousands of password and key-guessing attempts a day, within minutes of launch.</p>
<p><strong>And that question about authenticity?</strong> It protects you from a fake server. The first time, compare the fingerprint with the instance's console output (AWS <code>get-console-output</code>, Azure boot diagnostics, Google serial port), instead of always typing yes.</p>
<p>All this assumes that the machine has a public IP. Most machines shouldn't.</p>`,
      `<p>כדי ש-SSH עם מפתח יעבוד, שלושה דברים צריכים להתאים: מפתח פרטי במחשב שלך, החצי הציבורי שלו על השרת, ושם המשתמש הנכון. הפקודות הבאות מתחברות עם מפתח ש-AWS יצרה, יוצרות מפתח משלך ופותחות את ה-port. עצור ליד השאלה שבאמצע, כי עוד נחזור אליה:</p>
${vmSsh}
<p>אם ההתחברות למכונה חדשה נכשלת, חשוד קודם בשם המשתמש. הוא תלוי ב-image:</p>
<table><tr><th>Image</th><th>משתמש ברירת מחדל</th></tr><tr><td>Amazon Linux, RHEL ו-SUSE ב-AWS</td><td><code>ec2-user</code></td></tr><tr><td>Ubuntu</td><td><code>ubuntu</code></td></tr><tr><td>Debian ב-AWS</td><td><code>admin</code></td></tr><tr><td>Azure (כל Linux)</td><td>השם שבחרת ביצירה. ה-portal מציע <code>azureuser</code></td></tr><tr><td>Google Cloud</td><td><code>gcloud compute ssh</code> יוצר משתמש לפי השם המקומי שלך, או ש-OS Login יוצר משתמש לפי הזהות שלך ב-Google</td></tr></table>
<p><strong>למה chmod 600?</strong> כי OpenSSH מסרב להשתמש במפתח פרטי שאחרים יכולים לקרוא.</p>
<p><strong>למה לפתוח את port 22 רק ל-IP שלך?</strong> כי <code>0.0.0.0/0</code> על port 22 מקבל אלפי ניסיונות ניחוש של סיסמאות ומפתחות ביום, כבר דקות אחרי שהמכונה עולה.</p>
<p><strong>והשאלה על האותנטיות?</strong> היא מגינה עליך משרת מזויף. בפעם הראשונה משווים את ה-fingerprint לפלט ה-console של ה-instance (<code>get-console-output</code> ב-AWS, boot diagnostics ב-Azure, serial port ב-Google), במקום להקליד yes תמיד.</p>
<p>כל זה מניח שלמכונה יש IP ציבורי. לרוב המכונות לא אמור להיות.</p>`),
    sec("~/.ssh/config, bastions and ProxyJump", "קובץ ה-config של SSH, bastions ו-ProxyJump",
      `<p>The classic way to reach a private machine is a <strong>bastion</strong> (jump host): one hardened machine with port 22 open to the office or VPN, and everything else reachable only from it. You could connect twice by hand. The file below lets ssh do it, and the line that matters is <code>ProxyJump</code>:</p>
${vmConfig}
<p>Now <code>ssh app-1</code> is enough. <strong>ProxyJump</strong> (<code>-J</code> on the command line) opens an encrypted tunnel <em>through</em> the bastion to the target. Your private key never leaves your laptop, and the bastion only sees encrypted bytes.</p>
<p>You'll also meet the older way, <strong>agent forwarding</strong> (<code>ssh -A</code>, <code>ForwardAgent yes</code>). It's risky. While you're connected, anyone who is root on the bastion can use your agent socket to log in anywhere your key works. Use ProxyJump instead.</p>
<p>One more line in the file saves a confusing error. <code>IdentitiesOnly yes</code> stops ssh from trying every key in your agent. Without it you can hit the server's <code>MaxAuthTries</code> (6) and end in "Too many authentication failures".</p>
<p>The bastion is still a machine with an open port, and somebody has to patch it. Can we do without it?</p>`,
      `<p>הדרך הקלאסית להגיע למכונה פרטית היא <strong>bastion</strong> (או jump host): מכונה אחת מוקשחת עם port 22 פתוח למשרד או ל-VPN, וכל השאר נגישים רק דרכה. אפשר להתחבר פעמיים ביד. הקובץ הבא נותן ל-ssh לעשות את זה, והשורה החשובה בו היא <code>ProxyJump</code>:</p>
${vmConfig}
<p>עכשיו מספיק לכתוב <code>ssh app-1</code>. <strong>ProxyJump</strong> (או <code>-J</code> בשורת הפקודה) פותח tunnel מוצפן <em>דרך</em> ה-bastion אל היעד. המפתח הפרטי שלך לא יוצא מהמחשב שלך, וה-bastion רואה רק bytes מוצפנים.</p>
<p>תפגוש גם את הדרך הישנה, <strong>agent forwarding</strong> (<code>ssh -A</code> או <code>ForwardAgent yes</code>). היא מסוכנת. כל עוד אתה מחובר, מי שהוא root על ה-bastion יכול להשתמש ב-socket של ה-agent שלך כדי להיכנס לכל מקום שהמפתח שלך פותח. משתמשים ב-ProxyJump במקום.</p>
<p>עוד שורה אחת בקובץ חוסכת שגיאה מבלבלת. <code>IdentitiesOnly yes</code> מונע מ-ssh לנסות את כל המפתחות שב-agent. בלעדיה אפשר להגיע ל-<code>MaxAuthTries</code> של השרת (6) ולסיים עם "Too many authentication failures".</p>
<p>ה-bastion הוא עדיין מכונה עם port פתוח, ומישהו צריך לעדכן אותה. אפשר לוותר עליה?</p>`),
    sec("AWS with no inbound port: Session Manager and Instance Connect", "AWS בלי port נכנס: Session Manager ו-Instance Connect",
      `<p>Yes, by turning the direction around. With <strong>Systems Manager Session Manager</strong>, the SSM Agent on the instance dials <em>out</em> to AWS over HTTPS, and your session rides that connection. No port 22, no public IP, no keys. Access is an IAM permission (<code>ssm:StartSession</code>), and you can scope it by tag.</p>
<p>The sample starts with what must be in place, then opens a shell. The two parts after it show that you don't lose port forwarding or <code>scp</code>:</p>
${vmSsm}
<p>You also gain a record. Turn on session logging to S3 and/or CloudWatch Logs in the Session Manager preferences, and every command typed is kept. CloudTrail records who started which session. Port-forwarding and SSH-over-SSM sessions are not logged command by command, because the data inside is just a tunnel.</p>
<p>The agent needs a way out. In private subnets with no NAT, create interface VPC endpoints for <code>ssm</code> and <code>ssmmessages</code>. Agents older than version 3.3.40.0 also need <code>ec2messages</code>.</p>
<p>Some tools insist on real SSH. For them AWS has two commands that keep SSH and drop the long-lived key:</p>
${vmEic}
<p><strong>EC2 Instance Connect</strong> is the first. An IAM-checked API call places your public key on the instance for 60 seconds, enough to log in. It needs the EC2 Instance Connect package (preinstalled on Amazon Linux and Ubuntu) and a reachable port 22.</p>
<p><strong>EC2 Instance Connect Endpoint</strong> (EICE) adds the reach. It's a managed endpoint in your VPC that tunnels to private IPs, so there is no bastion and no public IP. The instance's security group allows 22 only from the endpoint's security group. An IAM condition can cap the tunnel duration.</p>
<p>The idea is the same in the other clouds: go through the provider, and let it check who you are.</p>`,
      `<p>כן, אם הופכים את הכיוון. עם <strong>Systems Manager Session Manager</strong>, ה-SSM Agent על ה-instance מתקשר <em>החוצה</em> ל-AWS ב-HTTPS, וה-session שלך עובר על החיבור הזה. בלי port 22, בלי IP ציבורי ובלי מפתחות. הגישה היא הרשאת IAM (<code>ssm:StartSession</code>), ואפשר להגביל אותה לפי tag.</p>
<p>הדוגמה מתחילה במה שצריך להיות מוכן, ואז פותחת shell. שני החלקים שאחריו מראים שלא מוותרים על port forwarding או על <code>scp</code>:</p>
${vmSsm}
<p>מרוויחים גם תיעוד. מפעילים session logging ל-S3 או ל-CloudWatch Logs בהגדרות של Session Manager, ואז כל פקודה שהוקלדה נשמרת. CloudTrail רושם מי פתח איזה session. sessions של port forwarding ושל SSH דרך SSM לא נרשמים פקודה אחר פקודה, כי מה שעובר בתוכם הוא רק tunnel.</p>
<p>ה-agent צריך דרך החוצה. ב-subnets פרטיים בלי NAT יוצרים interface VPC endpoints ל-<code>ssm</code> ול-<code>ssmmessages</code>. גרסאות של ה-agent שקדמו ל-3.3.40.0 צריכות גם את <code>ec2messages</code>.</p>
<p>יש כלים שמתעקשים על SSH אמיתי. בשבילם יש ב-AWS שתי פקודות ששומרות על SSH ומוותרות על המפתח שחי לנצח:</p>
${vmEic}
<p><strong>EC2 Instance Connect</strong> היא הראשונה. קריאת API שעוברת בדיקת IAM שמה את המפתח הציבורי שלך על ה-instance ל-60 שניות, מספיק כדי להתחבר. צריך את החבילה של EC2 Instance Connect (מותקנת מראש ב-Amazon Linux וב-Ubuntu) ו-port 22 נגיש.</p>
<p><strong>EC2 Instance Connect Endpoint</strong> (EICE) מוסיף את הנגישות. זה endpoint מנוהל בתוך ה-VPC שלך שפותח tunnel לכתובות פרטיות, כך שאין צורך ב-bastion או ב-IP ציבורי. ה-security group של ה-instance מתיר port 22 רק מה-security group של ה-endpoint. תנאי ב-IAM יכול להגביל את משך ה-tunnel.</p>
<p>בעננים האחרים הרעיון זהה: עוברים דרך הספק, והוא בודק מי אתה.</p>`),
    sec("Google Cloud and Azure: IAP, OS Login, Entra ID and Bastion", "Google Cloud ו-Azure: IAP, OS Login, Entra ID ו-Bastion",
      `<p>Both clouds split the problem in two: how to reach the VM, and which user you become on it. In the sample, the first half is Google and the second is Azure. Notice that no command mentions a key file:</p>
${vmGcpAz}
<p>On Google Cloud, <strong>IAP TCP forwarding</strong> is the reach. It wraps SSH in HTTPS to Google, checks the IAM role <code>roles/iap.tunnelResourceAccessor</code>, and reaches the VM from <code>35.235.240.0/20</code>. Without that firewall rule you get error 4003 "failed to connect to backend".</p>
<p><strong>OS Login</strong> is the user. It ties Linux accounts to Google identities: <code>roles/compute.osLogin</code> for a normal user, <code>roles/compute.osAdminLogin</code> for sudo. Remove the person from the group and their access is gone from every VM. It can also require 2-step verification.</p>
<p>On Azure, <strong>az ssh vm</strong> handles the user, through Microsoft Entra ID. The VM needs the <code>AADSSHLoginForLinux</code> extension, and you need the <em>Virtual Machine User Login</em> or <em>Virtual Machine Administrator Login</em> role. The CLI gets a short-lived OpenSSH certificate for you.</p>
<p><strong>Azure Bastion</strong> is the reach: a managed jump host in its own subnet (<code>AzureBastionSubnet</code>). Connecting from your own terminal (<code>az network bastion ssh</code> or <code>tunnel</code>) needs the Standard SKU or higher with native client support turned on. It is billed per hour while it exists, so it's a real line on the bill.</p>
<p>More parts also means more places to fail. Luckily, each one fails with its own message.</p>`,
      `<p>שני העננים מחלקים את הבעיה לשתיים: איך מגיעים ל-VM, ואיזה משתמש אתה עליו. בדוגמה, החצי הראשון הוא Google והשני הוא Azure. שים לב שאף פקודה לא מזכירה קובץ מפתח:</p>
${vmGcpAz}
<p>ב-Google Cloud, <strong>IAP TCP forwarding</strong> הוא הדרך להגיע. הוא עוטף את ה-SSH ב-HTTPS אל Google, בודק את תפקיד ה-IAM <code>roles/iap.tunnelResourceAccessor</code>, ומגיע ל-VM מהטווח <code>35.235.240.0/20</code>. בלי חוק ה-firewall הזה מקבלים שגיאה 4003 עם "failed to connect to backend".</p>
<p><strong>OS Login</strong> הוא המשתמש. הוא קושר חשבונות Linux לזהויות של Google: <code>roles/compute.osLogin</code> למשתמש רגיל, ו-<code>roles/compute.osAdminLogin</code> בשביל sudo. מוציאים אדם מהקבוצה, והגישה שלו נעלמת מכל ה-VMs. אפשר גם לדרוש אימות דו-שלבי.</p>
<p>ב-Azure, <strong>az ssh vm</strong> מטפל במשתמש, דרך Microsoft Entra ID. ה-VM צריך את ה-extension <code>AADSSHLoginForLinux</code>, ואתה צריך את התפקיד <em>Virtual Machine User Login</em> או <em>Virtual Machine Administrator Login</em>. ה-CLI מנפיק בשבילך תעודת OpenSSH קצרת חיים.</p>
<p><strong>Azure Bastion</strong> הוא הדרך להגיע: jump host מנוהל ב-subnet משלו (<code>AzureBastionSubnet</code>). כדי להתחבר מהטרמינל שלך (<code>az network bastion ssh</code> או <code>tunnel</code>) צריך SKU מסוג Standard ומעלה, עם native client support מופעל. החיוב הוא לפי שעה כל עוד הוא קיים, אז זו שורה אמיתית בחשבון.</p>
<p>יותר חלקים הם גם יותר מקומות להיכשל. למזלנו, כל אחד נכשל עם הודעה משלו.</p>`),
    sec("When it fails: read the error", "כשזה נכשל: לקרוא את השגיאה",
      `<p>Before you change anything, ask one question: did the server answer? "Denied" and "refused" are answers, so the network works. "Timed out" is silence, so no key will help. The table goes through the common messages:</p>
<table><tr><th>Error</th><th>Usually means</th><th>Check</th></tr><tr><td><code>Permission denied (publickey).</code></td><td>The network works; the login doesn't. Wrong user, wrong key, or the key isn't in <code>authorized_keys</code>. With OS Login or Entra ID: a missing role</td><td><code>ssh -v</code> shows which keys were offered; check the default user table</td></tr><tr><td><code>WARNING: UNPROTECTED PRIVATE KEY FILE!</code> … <code>Permissions 0644 … are too open.</code></td><td>The key file is readable by others</td><td><code>chmod 600 key.pem</code> (on Windows, remove other users with <code>icacls</code>)</td></tr><tr><td><code>Operation timed out</code> / <code>Connection timed out</code></td><td>Packets are dropped: security group, NSG, firewall, NACL, no public IP, no route, or your IP changed</td><td>Your current IP vs the rule; the path analyzer; is the instance running?</td></tr><tr><td><code>Connection refused</code></td><td>The host answered with RST: sshd isn't running or listens elsewhere</td><td>The serial console; <code>systemctl status sshd</code></td></tr><tr><td><code>REMOTE HOST IDENTIFICATION HAS CHANGED!</code> … <code>Host key verification failed.</code></td><td>Usually a new instance got an old IP. Rarely, someone is in the middle</td><td>Verify the new fingerprint from the console output, then <code>ssh-keygen -R 203.0.113.10</code></td></tr><tr><td><code>TargetNotConnected</code> … <code>is not connected.</code></td><td>Session Manager can't see the agent</td><td>Instance profile with <code>AmazonSSMManagedInstanceCore</code>, agent running, outbound 443 or VPC endpoints, right region; <code>aws ssm describe-instance-information</code></td></tr><tr><td><code>SessionManagerPlugin is not found</code></td><td>The local plugin is missing</td><td>Install the Session Manager plugin for the AWS CLI</td></tr></table>
<p>That covers the hour from the first day. <code>Permission denied (publickey).</code> meant that the network was fine all along, and the default user table would have ended it in a minute. It doesn't cover the bigger problem of that day, the key in the chat.</p>`,
      `<p>לפני שאתה משנה משהו, שאל שאלה אחת: האם השרת ענה? "denied" ו-"refused" הן תשובות, כלומר הרשת עובדת. "timed out" הוא שקט, כלומר שום מפתח לא יעזור. הטבלה עוברת על ההודעות הנפוצות:</p>
<table><tr><th>שגיאה</th><th>בדרך כלל אומרת</th><th>מה לבדוק</th></tr><tr><td><code>Permission denied (publickey).</code></td><td>הרשת עובדת, ההתחברות לא. משתמש לא נכון, מפתח לא נכון, או שהמפתח לא נמצא ב-<code>authorized_keys</code>. עם OS Login או Entra ID: תפקיד חסר</td><td><code>ssh -v</code> מראה אילו מפתחות הוצעו. בודקים בטבלה של משתמשי ברירת המחדל</td></tr><tr><td><code>WARNING: UNPROTECTED PRIVATE KEY FILE!</code> … <code>Permissions 0644 … are too open.</code></td><td>אחרים יכולים לקרוא את קובץ המפתח</td><td><code>chmod 600 key.pem</code> (ב-Windows מסירים משתמשים אחרים עם <code>icacls</code>)</td></tr><tr><td><code>Operation timed out</code> או <code>Connection timed out</code></td><td>ה-packets נזרקים: security group, NSG, firewall, NACL, אין IP ציבורי, אין route, או שה-IP שלך השתנה</td><td>ה-IP הנוכחי שלך מול החוק, כלי ניתוח הנתיב, והאם ה-instance בכלל רץ</td></tr><tr><td><code>Connection refused</code></td><td>השרת ענה עם RST: sshd לא רץ או מאזין במקום אחר</td><td>ה-serial console, ו-<code>systemctl status sshd</code></td></tr><tr><td><code>REMOTE HOST IDENTIFICATION HAS CHANGED!</code> … <code>Host key verification failed.</code></td><td>בדרך כלל instance חדש קיבל IP ישן. לעיתים רחוקות, מישהו באמצע</td><td>מאמתים את ה-fingerprint החדש מפלט ה-console, ואז <code>ssh-keygen -R 203.0.113.10</code></td></tr><tr><td><code>TargetNotConnected</code> … <code>is not connected.</code></td><td>Session Manager לא רואה את ה-agent</td><td>instance profile עם <code>AmazonSSMManagedInstanceCore</code>, agent שרץ, יציאה ב-443 או VPC endpoints, ה-region הנכון. <code>aws ssm describe-instance-information</code></td></tr><tr><td><code>SessionManagerPlugin is not found</code></td><td>ה-plugin המקומי חסר</td><td>מתקינים את ה-Session Manager plugin של ה-AWS CLI</td></tr></table>
<p>זה מסביר את השעה ההיא מהיום הראשון. ההודעה <code>Permission denied (publickey).</code> אמרה שהרשת תקינה כל הזמן, וטבלת משתמשי ברירת המחדל הייתה סוגרת את העניין בדקה. נשארה הבעיה הגדולה יותר של אותו יום, המפתח בצ'אט.</p>`),
    sec("The principal view: identity, audit, break-glass", "המבט של principal: זהות, תיעוד ו-break-glass",
      `<p>One engineer with one key is a convenience. Two hundred engineers and two thousand machines need rules. These five cover most of it, and the order is from the first thing to fix to the last:</p>
<ol><li><strong>No long-lived keys.</strong> A <code>.pem</code> shared in a chat lives forever and can't be tied to a person. Prefer access that comes from the cloud identity (Session Manager, IAP with OS Login, Entra ID) or short-lived SSH certificates from a CA.</li><li><strong>No inbound management ports</strong> in production. Make "22 open to the world" a policy violation that a guardrail blocks (an SCP, Azure Policy, an org policy) instead of a review comment.</li><li><strong>Every session is audited:</strong> who, when, which machine, and for shells, what they typed. Ship it to a place the user can't edit.</li><li><strong>Fewer sessions is the real goal.</strong> If people SSH in to deploy or read logs, fix the pipeline and the logging. Treat a shell on a production box as an incident-time tool.</li><li><strong>Break-glass:</strong> when the identity provider or the SSM service is down, how do you get in? Keep a sealed emergency path (serial console, an offline key in a vault with two-person access), tested twice a year, and loud when it's used.</li></ol>
<blockquote>💡 <strong>Real world:</strong> the common migration is from "bastion + shared key" to "Session Manager / IAP + IAM groups + session logs". The first week, people complain about the extra command. Then offboarding becomes removing someone from one group, and audit questions get answered from a log in minutes.</blockquote>
<p>So when somebody sends you a <code>.pem</code> in the chat, you know what to ask for instead: a role, not a file. Until then, remember the basics: key 600, right user, 22 from your IP only. To go deeper into SSH itself, read <a href="#/lesson/linux-ssh-remote">SSH and remote work</a>. To design this for a whole company, continue with <a href="#/lesson/cloud-engineer-access">engineer access to the cloud</a>.</p>`,
      `<p>מהנדס אחד עם מפתח אחד זה נוח. מאתיים מהנדסים ואלפיים מכונות צריכים כללים. חמשת אלה מכסים את רוב העניין, והסדר הוא מהדבר הראשון שכדאי לתקן ועד האחרון:</p>
<ol><li><strong>בלי מפתחות שחיים לנצח.</strong> קובץ <code>.pem</code> ששותף בצ'אט חי לתמיד, ואי אפשר לקשור אותו לאדם. מעדיפים גישה שמגיעה מהזהות בענן (Session Manager, IAP עם OS Login, Entra ID) או תעודות SSH קצרות חיים מ-CA.</li><li><strong>בלי ports נכנסים לניהול</strong> ב-production. הופכים את "port 22 פתוח לעולם" להפרת policy ש-guardrail חוסם (SCP, Azure Policy, org policy), במקום להערה ב-review.</li><li><strong>כל session מתועד:</strong> מי, מתי, איזו מכונה, ובמקרה של shell גם מה הוקלד. שולחים את זה למקום שהמשתמש לא יכול לערוך.</li><li><strong>המטרה האמיתית היא פחות sessions.</strong> אם אנשים מתחברים כדי לעשות deploy או לקרוא לוגים, מתקנים את ה-pipeline ואת הלוגים. shell על מכונת production הוא כלי לזמן תקלה.</li><li><strong>Break-glass:</strong> כשספק הזהויות או שירות ה-SSM לא זמינים, איך נכנסים? מחזיקים דרך חירום חתומה (serial console, מפתח offline בכספת עם גישה של שני אנשים), שנבדקת פעמיים בשנה, ומרעישה כשמשתמשים בה.</li></ol>
<blockquote>💡 <strong>מהעולם האמיתי:</strong> המעבר הנפוץ הוא מ-"bastion עם מפתח משותף" ל-"Session Manager או IAP, עם קבוצות IAM ולוגים של sessions". בשבוע הראשון אנשים מתלוננים על הפקודה הנוספת. אחר כך עזיבה של עובד הופכת להוצאה מקבוצה אחת, ושאלות audit נענות מלוג תוך דקות.</blockquote>
<p>אז כשמישהו שולח לך <code>.pem</code> בצ'אט, אתה כבר יודע מה לבקש במקום: תפקיד, לא קובץ. עד אז, זכור את היסודות: מפתח 600, משתמש נכון, ו-port 22 רק מה-IP שלך. כדי להעמיק ב-SSH עצמו, קרא את השיעור על <a href="#/lesson/linux-ssh-remote">SSH ועבודה מרחוק</a>. כדי לתכנן את זה לחברה שלמה, המשך אל <a href="#/lesson/cloud-engineer-access">גישה של מהנדסים לענן</a>.</p>`)
  ],
  handsOn: [
    { cmd: "ssh -v -i ~/.ssh/dev_ed25519 ubuntu@203.0.113.10 2>&1 | grep -E 'Offering|Authenticated|denied'", what: b("See which keys ssh offers and whether the server accepts one. The first tool for \"Permission denied (publickey)\".", "לראות אילו מפתחות ssh מציע והאם השרת מקבל אחד מהם. הכלי הראשון מול \"Permission denied (publickey)\".") },
    { cmd: "ssh -G app-1 | grep -E '^(hostname|user|identityfile|proxyjump) '", what: b("Print the final settings ssh will use for a host after reading ~/.ssh/config. Great for debugging Host patterns.", "להדפיס את ההגדרות הסופיות ש-ssh ישתמש בהן ל-host אחרי שקרא את ~/.ssh/config. מצוין לבדיקת תבניות של Host.") },
    { cmd: "aws ssm describe-instance-information --query 'InstanceInformationList[].[InstanceId,PingStatus,AgentVersion]' --output table", what: b("Which instances Session Manager can reach (PingStatus Online). If yours is missing, it's the agent, the role or the network.", "לאילו instances Session Manager מגיע (PingStatus Online). אם שלך חסר, הבעיה ב-agent, בתפקיד או ברשת.") },
    { cmd: "gcloud compute ssh vm-web --zone europe-west1-b --tunnel-through-iap --dry-run", what: b("Show the exact ssh command gcloud would run, including the IAP ProxyCommand, without connecting.", "להראות את פקודת ה-ssh המדויקת ש-gcloud היה מריץ, כולל ה-ProxyCommand של IAP, בלי להתחבר.") }
  ],
  mnemonic: b("Key 600, right user, 22 from me only. Better: no door at all; show your badge at reception (SSM, IAP, Bastion) and the guard writes it down.", "מפתח 600, משתמש נכון, 22 רק ממני. עדיף: בלי דלת בכלל. מראים תג בקבלה (SSM, IAP, Bastion), והשומר רושם."),
  pitfalls: [
    b("Opening 22 to 0.0.0.0/0 \"for five minutes\". Scanners find it in minutes and the rule is still there next year.", "לפתוח את 22 ל-0.0.0.0/0 \"לחמש דקות\". סורקים מוצאים את זה תוך דקות, והחוק עדיין שם בשנה הבאה."),
    b("Using ssh -A through a shared bastion. Anyone root on it can use your agent while you're connected. Use ProxyJump.", "להשתמש ב-ssh -A דרך bastion משותף. כל מי שהוא root עליו יכול להשתמש ב-agent שלך כל עוד אתה מחובר. משתמשים ב-ProxyJump."),
    b("One team .pem file passed around. When someone leaves you must rotate it on every machine, and logs can't tell who did what.", "קובץ .pem אחד של הצוות שעובר מיד ליד. כשמישהו עוזב צריך להחליף אותו בכל המכונות, והלוגים לא יכולים להגיד מי עשה מה."),
    b("Moving to Session Manager without session logging or without VPC endpoints in private subnets: either no audit, or TargetNotConnected on the first night.", "לעבור ל-Session Manager בלי session logging או בלי VPC endpoints ב-subnets פרטיים: או שאין תיעוד, או שמקבלים TargetNotConnected כבר בלילה הראשון.")
  ],
  interview: [
    { q: b("Design engineer access to 2,000 Linux VMs across AWS and Google Cloud.", "תכנן גישה של מהנדסים ל-2,000 מכונות Linux ב-AWS וב-Google Cloud."),
      a: b("Identity first: everyone logs in through the company IdP with MFA; access is groups mapped to cloud roles, time-bound for production (just-in-time approval). Transport without inbound ports: Session Manager on AWS, IAP with OS Login on Google Cloud; no public IPs, guardrails that forbid 22 from the internet. Session logs and CloudTrail / Cloud Audit Logs to a central, immutable store. No shared keys; if SSH is needed, short-lived certificates. Break-glass: serial console or sealed keys, two-person, alerted, tested. Measure: number of shell sessions per week should go down as pipelines and logs improve.", "קודם זהות: כולם נכנסים דרך ה-IdP של החברה עם MFA, והגישה היא קבוצות שממופות לתפקידים בענן, מוגבלות בזמן ל-production (אישור just-in-time). התעבורה בלי ports נכנסים: Session Manager ב-AWS, IAP עם OS Login ב-Google Cloud. בלי IPs ציבוריים, ועם guardrails שאוסרים 22 מהאינטרנט. לוגים של sessions ו-CloudTrail או Cloud Audit Logs נשלחים למקום מרכזי שאי אפשר לשנות. בלי מפתחות משותפים, ואם צריך SSH, תעודות קצרות חיים. Break-glass: serial console או מפתחות חתומים, עם שני אנשים, התראה ובדיקה תקופתית. מודדים: מספר ה-sessions של shell בשבוע צריך לרדת ככל שה-pipelines והלוגים משתפרים.") },
    { q: b("aws ssm start-session returns TargetNotConnected on a new instance in a private subnet. How do you debug it?", "aws ssm start-session מחזיר TargetNotConnected על instance חדש ב-subnet פרטי. איך עושים debug?"),
      a: b("The agent must reach SSM and authenticate. Check, in order: the instance profile includes AmazonSSMManagedInstanceCore (or default host management is enabled); the AMI has the agent and it's running (serial console or console output); the subnet has a path to ssm and ssmmessages (and ec2messages for old agents) on 443, via NAT or interface endpoints with private DNS on and a security group that allows 443 from the instance; and I'm calling the right region. describe-instance-information shows whether it ever registered.", "ה-agent צריך להגיע ל-SSM ולהזדהות. בודקים לפי הסדר: ל-instance profile יש AmazonSSMManagedInstanceCore (או ש-default host management מופעל). ב-AMI יש agent והוא רץ (serial console או console output). ל-subnet יש דרך ל-ssm ול-ssmmessages (ול-ec2messages אם ה-agent ישן) ב-443, דרך NAT או interface endpoints עם private DNS מופעל ו-security group שמתיר 443 מה-instance. ואני פונה ל-region הנכון. describe-instance-information מראה אם הוא נרשם אי פעם.") }
  ],
  quiz: [
    { q: b("You get \"Permission denied (publickey)\" on a fresh Ubuntu EC2 instance as ec2-user. Most likely fix?", "מקבלים \"Permission denied (publickey)\" על instance חדש של Ubuntu ב-EC2 עם ec2-user. מה התיקון הכי סביר?"),
      options: [b("Open port 22 in the security group", "לפתוח את port 22 ב-security group"), b("Log in as ubuntu", "להתחבר עם ubuntu"), b("Restart the instance", "להפעיל מחדש את ה-instance"), b("Disable the host key check", "לבטל את בדיקת ה-host key")], answer: 1,
      explain: b("The server answered, so the network is fine. Ubuntu images use the ubuntu user.", "השרת ענה, אז הרשת בסדר. ב-images של Ubuntu המשתמש הוא ubuntu.") },
    { q: b("What does ProxyJump give you that agent forwarding doesn't?", "מה ProxyJump נותן ש-agent forwarding לא נותן?"),
      options: [b("Faster connections", "חיבורים מהירים יותר"), b("Your key never becomes usable on the bastion", "המפתח שלך אף פעם לא הופך לשמיש על ה-bastion"), b("No need for a key at all", "אין צורך במפתח בכלל"), b("It opens port 22 automatically", "הוא פותח את port 22 אוטומטית")], answer: 1,
      explain: b("The tunnel passes through the bastion end to end; nothing on the bastion can sign with your key.", "ה-tunnel עובר דרך ה-bastion מקצה לקצה, ושום דבר על ה-bastion לא יכול לחתום עם המפתח שלך.") },
    { q: b("Which needs NO inbound rule from the internet on the instance?", "מה מהבאים לא צריך שום חוק נכנס מהאינטרנט על ה-instance?"),
      options: [b("Plain SSH to a public IP", "SSH רגיל ל-IP ציבורי"), b("AWS Systems Manager Session Manager", "AWS Systems Manager Session Manager"), b("A bastion host on the same instance", "bastion host על אותו instance"), b("EC2 Instance Connect to a public IP", "EC2 Instance Connect ל-IP ציבורי")], answer: 1,
      explain: b("The SSM Agent dials out on 443; nothing connects in.", "ה-SSM Agent מתקשר החוצה ב-443, ושום דבר לא מתחבר פנימה.") },
    { q: b("gcloud compute ssh --tunnel-through-iap fails with error 4003 \"failed to connect to backend\". What's missing?", "gcloud compute ssh --tunnel-through-iap נכשל עם שגיאה 4003 \"failed to connect to backend\". מה חסר?"),
      options: [b("An external IP on the VM", "IP חיצוני ל-VM"), b("A firewall rule allowing tcp:22 from 35.235.240.0/20", "חוק firewall שמתיר tcp:22 מ-35.235.240.0/20"), b("A NAT gateway", "NAT gateway"), b("A new SSH key", "מפתח SSH חדש")], answer: 1,
      explain: b("IAP reaches the VM from that range; without the rule the tunnel can't reach port 22.", "IAP מגיע ל-VM מהטווח הזה, ובלי החוק ה-tunnel לא מגיע ל-port 22.") }
  ],
  related: ["linux-ssh-remote", "cloud-engineer-access", "cloud-iam-security", "net-vpc", "net-firewalls", "linux-hardening", "net-path-tracing"]
});

// ================================================================== glossary
G("Wireshark", "networking", "net-packet-capture", "Graphical packet analyzer that decodes thousands of protocols and filters captured packets with display filters such as tcp.port == 443; tshark is its command-line version.", "כלי גרפי לניתוח packets שמפענח אלפי פרוטוקולים ומסנן packets שהוקלטו עם display filters כמו tcp.port == 443. tshark היא גרסת שורת הפקודה שלו.", ["tshark"]);
G("pcap", "networking", "net-packet-capture", "The file format (and libpcap library) for captured packets, written by tcpdump -w and read by Wireshark, Zeek and Suricata. pcapng is the newer variant.", "פורמט הקובץ (וספריית libpcap) של packets מוקלטים. tcpdump -w כותב אותו, ו-Wireshark, Zeek ו-Suricata קוראים אותו. pcapng היא הגרסה החדשה יותר.", ["pcapng", "libpcap"]);
G("Snaplen", "networking", "net-packet-capture", "How many bytes of each packet a capture keeps (tcpdump -s). A small snaplen such as 128 keeps headers only: smaller files and less sensitive data.", "כמה bytes מכל packet ההקלטה שומרת (tcpdump -s). snaplen קטן כמו 128 שומר רק headers: קבצים קטנים יותר ופחות מידע רגיש.");
G("SSLKEYLOGFILE", "networking", "net-packet-capture", "Environment variable that makes browsers and curl write TLS session keys to a file, so Wireshark can decrypt your own captured traffic. The file is a secret.", "משתנה סביבה שגורם לדפדפנים ול-curl לכתוב את מפתחות ה-session של TLS לקובץ, כדי ש-Wireshark יוכל לפענח תעבורה שלך שהוקלטה. הקובץ הוא סוד.");
G("Path MTU discovery", "networking", "net-path-tracing", "How a sender learns the largest packet a path carries: routers return ICMP 'fragmentation needed' for oversized packets with Don't Fragment set. If a firewall drops that ICMP, large transfers hang.", "הדרך שבה שולח לומד מה ה-packet הגדול ביותר שהנתיב מעביר: routers מחזירים ICMP של 'fragmentation needed' על packets גדולים מדי עם Don't Fragment. אם firewall זורק את ה-ICMP הזה, העברות גדולות נתקעות.", ["PMTUD", "tracepath"]);
G("Network Watcher", "networking", "net-path-tracing", "Azure's network diagnostics: IP flow verify, next hop, connection troubleshoot, packet capture on VMs and VNet flow logs.", "כלי האבחון של הרשת ב-Azure: IP flow verify, next hop, connection troubleshoot, packet capture על VMs ו-VNet flow logs.");
G("Network TAP", "security", "net-traffic-mirroring-flows", "A hardware device placed on a cable that passively copies every bit in both directions to monitoring tools.", "מכשיר חומרה שמותקן על כבל ומעתיק באופן פסיבי כל bit, בשני הכיוונים, לכלי ניטור.");
G("Packet broker", "security", "net-traffic-mirroring-flows", "A device that aggregates copies from many TAPs and SPAN ports, filters, dedups and slices them, and load-balances them to security and monitoring tools.", "מכשיר שמאחד עותקים מהרבה TAPs ו-SPAN ports, מסנן, מוריד כפילויות וחותך אותם, ומחלק אותם בין כלי אבטחה וניטור.", ["network packet broker"]);
G("IPFIX", "security", "net-traffic-mirroring-flows", "IP Flow Information Export, the IETF flow export standard (RFC 7011) based on NetFlow v9, with templates and vendor fields.", "IP Flow Information Export, התקן של IETF לייצוא flows (RFC 7011), שמבוסס על NetFlow v9, עם templates ושדות של יצרנים.");
G("sFlow", "security", "net-traffic-mirroring-flows", "Sampled flow monitoring: a switch sends 1 packet header in N plus interface counters to a collector. Cheap at high speed, blind to single short connections.", "ניטור flows בדגימה: ה-switch שולח ל-collector את ה-header של packet אחד מכל N, יחד עם מונים של הממשק. זול במהירויות גבוהות, ועיוור לחיבור קצר בודד.");
G("VPC Traffic Mirroring", "security", "net-traffic-mirroring-flows", "AWS feature that copies packets from an ENI on supported instance types and sends them in VXLAN (UDP 4789) to an ENI, NLB or Gateway Load Balancer endpoint. Google Cloud's equivalent is Packet Mirroring.", "יכולת של AWS שמעתיקה packets מ-ENI על סוגי instances נתמכים ושולחת אותם ב-VXLAN (UDP 4789) ל-ENI, ל-NLB או ל-Gateway Load Balancer endpoint. המקבילה ב-Google Cloud היא Packet Mirroring.", ["Traffic Mirroring", "Packet Mirroring"]);
G("Flow logs", "security", "net-traffic-mirroring-flows", "Cloud records of IP traffic per interface or subnet: addresses, ports, bytes, time and whether security rules accepted or rejected it. No payload.", "רשומות של הענן על תעבורת IP לפי ממשק או subnet: כתובות, ports, bytes, זמן, והאם חוקי האבטחה קיבלו או דחו. בלי תוכן.", ["VPC Flow Logs", "VNet flow logs"]);
G("ProxyJump", "cloud", "cloud-vm-cli-access", "SSH option (ssh -J) that tunnels through a jump host to the target, so the private key never becomes usable on the jump host. The safe replacement for agent forwarding.", "אפשרות של SSH (ssh -J) שפותחת tunnel דרך jump host אל היעד, כך שהמפתח הפרטי אף פעם לא נהיה שמיש על ה-jump host. התחליף הבטוח ל-agent forwarding.", ["ssh -J", "jump host"]);
G("EC2 Instance Connect", "cloud", "cloud-vm-cli-access", "AWS service that pushes your SSH public key to an instance for 60 seconds after an IAM check. EC2 Instance Connect Endpoint adds a tunnel to instances in private subnets.", "שירות של AWS שמעלה את המפתח הציבורי שלך ל-instance ל-60 שניות אחרי בדיקת IAM. EC2 Instance Connect Endpoint מוסיף tunnel ל-instances ב-subnets פרטיים.", ["EC2 Instance Connect Endpoint", "EICE"]);
G("OS Login", "cloud", "cloud-vm-cli-access", "Google Cloud feature that creates Linux accounts on VMs from Google identities and IAM roles (osLogin, osAdminLogin), instead of SSH keys in metadata.", "יכולת של Google Cloud שיוצרת חשבונות Linux על VMs לפי זהויות Google ותפקידי IAM (osLogin, osAdminLogin), במקום מפתחות SSH ב-metadata.");
G("Azure Bastion", "cloud", "cloud-vm-cli-access", "Managed jump host in its own subnet that gives SSH and RDP to VMs without public IPs; the Standard SKU or higher allows connecting from your own terminal with az network bastion ssh.", "jump host מנוהל ב-subnet משלו שנותן SSH ו-RDP ל-VMs בלי IPs ציבוריים. SKU מסוג Standard ומעלה מאפשר להתחבר מהטרמינל שלך עם az network bastion ssh.");
})();
