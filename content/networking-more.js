window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Networking, deeper: TCP internals, NAT & conntrack, BGP & anycast,
   connecting networks (peering, TGW, PrivateLink, VPN, Direct Connect)
   ========================================================================= */

/* ------------------------------------------------------------------ TCP */
window.INFRA.lessons.push({
  id: "net-tcp-deep",
  track: "networking",
  order: 20,
  icon: "🤝",
  level: 3,
  minutes: 19,
  playground: "tcp",
  title: { en: "TCP in depth: handshakes, windows, states and timeouts", he: "TCP לעומק: handshakes, windows, states ו-timeouts" },
  tldr: {
    en: "TCP is a reliable byte stream built from sequence numbers, ACKs, a flow-control window and a congestion window; most production pain is not the protocol itself but its states (TIME_WAIT, CLOSE_WAIT), its timers and the idle timeouts of every box in the middle.",
    he: "TCP זה byte stream אמין שבנוי מ-sequence numbers, ACKs, window של flow control ו-congestion window; רוב הכאב בפרודקשן הוא לא הפרוטוקול עצמו אלא ה-states שלו (TIME_WAIT, CLOSE_WAIT), הטיימרים שלו וה-idle timeouts של כל קופסה באמצע."
  },
  intro: {
    en: `<p>A Node.js service sits behind an AWS load balancer. A few times a day a customer gets a <strong>502</strong>. The application log has no error, and it doesn't even have the request. CPU and memory are fine, and every time somebody tries to reproduce the problem, it works.</p>
<p>Nothing is wrong with the code. The answer is in a layer most of us never look at: the TCP connection between the load balancer and the service. In this lesson we'll follow one connection from opening to idle, which is where our 502 is hiding. By the end you'll be able to read <code>ss</code> and <code>nstat</code> output and say which part of TCP is hurting you.</p>`,
    he: `<p>שירות Node.js יושב מאחורי load balancer של AWS. כמה פעמים ביום לקוח מקבל <strong>502</strong>. בלוג של האפליקציה אין שגיאה, ואפילו אין זכר ל-request. ה-CPU והזיכרון תקינים, ובכל פעם שמישהו מנסה לשחזר את הבעיה, הכול עובד.</p>
<p>הקוד בסדר גמור. התשובה נמצאת בשכבה שרובנו אף פעם לא מסתכלים עליה: חיבור ה-TCP שבין ה-load balancer לשירות. בשיעור הזה נלווה חיבור אחד מהפתיחה ועד השקט, ושם מסתתר ה-502 שלנו. בסוף תדע לקרוא פלט של <code>ss</code> ושל <code>nstat</code>, ולומר איזה חלק ב-TCP מכאיב לך.</p>`
  },
  analogy: {
    en: "TCP is a phone call over a bad line between two careful accountants. They first confirm they can hear each other (handshake), then read numbered lines from a ledger and say 'got up to line 4,200' (ACKs). The listener says how much space is left on his notepad (receive window), and the reader speeds up until the line starts crackling, then backs off (congestion control). Hanging up takes four steps, and whoever hangs up first waits a minute by the phone in case a late echo arrives (TIME_WAIT).",
    he: "TCP זו שיחת טלפון על קו גרוע בין שני רואי חשבון זהירים. קודם הם מוודאים ששומעים אחד את השני (handshake), אחר כך אחד מקריא שורות ממוספרות מהספר והשני אומר 'קיבלתי עד שורה 4,200' (ACKs). המקשיב אומר כמה מקום נשאר לו בפנקס (receive window), והמקריא מאיץ עד שהקו מתחיל לקרטע ואז מאט (congestion control). ניתוק לוקח ארבעה צעדים, ומי שמנתק ראשון מחכה דקה ליד הטלפון למקרה שמגיע הד מאוחר (TIME_WAIT)."
  },
  sections: [
    {
      h: { en: "Opening a connection, and the two queues behind it", he: "פותחים חיבור, ומגלים ששני תורים מחכים מאחוריו" },
      body: {
        en: `<p>A connection starts with three packets. The client sends <code>SYN</code> with a random initial sequence number and the options it supports (MSS, window scale, SACK-permitted, timestamps). The server answers <code>SYN-ACK</code>, and the client sends <code>ACK</code>.</p>
<p>That's one full round trip (RTT) before the first byte of data. TLS 1.3 adds another, and TLS 1.2 adds two. From Tel Aviv to us-east-1, where the RTT is ~130 ms, a new HTTPS connection costs ~260 ms before the request even leaves. This is why reusing connections matters so much.</p>
<p>On the server side, a new connection waits in <strong>two queues</strong>, one after the other:</p>
<ul>
<li>The <strong>SYN queue</strong> holds half-open connections (state <code>SYN_RECV</code>). Its size comes from <code>net.ipv4.tcp_max_syn_backlog</code>. When a SYN flood fills it, <code>tcp_syncookies=1</code> lets the kernel answer without storing state.</li>
<li>The <strong>accept queue</strong> holds connections that are fully established and wait for the app to call <code>accept()</code>. Its size is <code>min(backlog passed to listen(), net.core.somaxconn)</code>. <code>somaxconn</code> was 128 for years and became 4096 in kernel 5.4.</li>
</ul>
<p>The second queue is the one that surprises people. If the app is slow to call <code>accept()</code>, because its event loop is blocked or it's in a GC pause, the queue overflows and the kernel drops the final ACK. The client believes it's connected, so its first request hangs and gets retransmitted. No log line is written. You only see a counter grow:</p>
<pre>$ nstat -az | grep -i listen
TcpExtListenOverflows           18342    0.0
TcpExtListenDrops               18342    0.0
$ ss -ltn 'sport = :8080'
State   Recv-Q  Send-Q  Local Address:Port
LISTEN  4097    4096    0.0.0.0:8080        &lt;- Recv-Q = queue length now, Send-Q = max</pre>
<p>The first command says that the queue was full 18,342 times. The second shows it happening now: on a LISTEN socket, <code>Recv-Q</code> is the current queue length and <code>Send-Q</code> is its maximum, and here they are practically equal.</p>
<blockquote>⚠️ Production tip: raising <code>somaxconn</code> gives you room for bursts, but the real fix is an app that accepts faster: more workers, and nothing that blocks the accept loop.</blockquote>
<p>Now the connection is open. How fast can we push data into it?</p>`,
        he: `<p>חיבור מתחיל בשלושה packets. ה-client שולח <code>SYN</code> עם initial sequence number אקראי ועם האפשרויות שהוא תומך בהן (MSS, window scale, SACK-permitted, timestamps). השרת עונה <code>SYN-ACK</code>, וה-client שולח <code>ACK</code>.</p>
<p>זה סיבוב שלם (RTT) לפני הבייט הראשון של דאטה. TLS 1.3 מוסיף עוד אחד, ו-TLS 1.2 מוסיף שניים. מתל אביב ל-us-east-1, שם ה-RTT הוא כ-130ms, חיבור HTTPS חדש עולה כ-260ms עוד לפני שה-request בכלל יצא. בגלל זה שימוש חוזר בחיבורים כל כך חשוב.</p>
<p>בצד השרת, חיבור חדש מחכה ב<strong>שני תורים</strong>, אחד אחרי השני:</p>
<ul>
<li>ה-<strong>SYN queue</strong> מחזיק חיבורים חצי פתוחים (state <code>SYN_RECV</code>). הגודל שלו נקבע ב-<code>net.ipv4.tcp_max_syn_backlog</code>. כש-SYN flood ממלא אותו, <code>tcp_syncookies=1</code> מאפשר ל-kernel לענות בלי לשמור state.</li>
<li>ה-<strong>accept queue</strong> מחזיק חיבורים שהושלמו ומחכים שהאפליקציה תקרא ל-<code>accept()</code>. הגודל שלו הוא <code>min(backlog, net.core.somaxconn)</code>, כשה-backlog הוא הערך שהועבר ל-<code>listen()</code>. הערך של <code>somaxconn</code> היה 128 במשך שנים, והפך ל-4096 ב-kernel 5.4.</li>
</ul>
<p>התור השני הוא זה שמפתיע אנשים. אם האפליקציה איטית בקריאה ל-<code>accept()</code>, כי ה-event loop חסום או כי היא באמצע GC pause, התור עולה על גדותיו וה-kernel זורק את ה-ACK האחרון. ה-client בטוח שהוא מחובר, ולכן ה-request הראשון שלו נתקע ועובר retransmit. שום שורת לוג לא נכתבת. רואים רק counter שגדל:</p>
<pre>$ nstat -az | grep -i listen
TcpExtListenOverflows           18342    0.0
TcpExtListenDrops               18342    0.0
$ ss -ltn 'sport = :8080'
State   Recv-Q  Send-Q  Local Address:Port
LISTEN  4097    4096    0.0.0.0:8080        &lt;- Recv-Q = queue length now, Send-Q = max</pre>
<p>הפקודה הראשונה אומרת שהתור היה מלא 18,342 פעמים. השנייה מראה שזה קורה עכשיו: על socket במצב LISTEN, ה-<code>Recv-Q</code> הוא אורך התור הנוכחי וה-<code>Send-Q</code> הוא המקסימום, וכאן הם כמעט שווים.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדלת <code>somaxconn</code> נותנת מרווח ל-bursts, אבל התיקון האמיתי הוא אפליקציה שעושה accept מהר יותר: יותר workers, ושום דבר שחוסם את לולאת ה-accept.</blockquote>
<p>עכשיו החיבור פתוח. כמה מהר אפשר לדחוף לתוכו דאטה?</p>`
      }
    },
    {
      h: { en: "How fast can it go? Windows and congestion control", he: "כמה מהר אפשר? Windows ו-congestion control" },
      body: {
        en: `<p>TCP numbers every byte, and the receiver acknowledges by naming the next byte it expects. Two windows limit how much data can be in flight without an ACK, and the sender obeys the <strong>smaller</strong> of the two:</p>
<ul>
<li>The <strong>receive window (rwnd)</strong> is flow control. The receiver says "my buffer has 3 MB free". Window scaling (up to x2^14) allows windows up to 1 GB. A zero window means that the receiving app isn't reading, so the sender stalls.</li>
<li>The <strong>congestion window (cwnd)</strong> is the sender's own guess at what the network can take. It starts at 10 segments (~14 KB, RFC 6928), doubles every RTT in <strong>slow start</strong>, and then grows more carefully.</li>
</ul>
<p>Because only one window of data can travel per round trip, throughput is capped at <code>window / RTT</code>. Turn the formula around and you get the <strong>bandwidth-delay product</strong>, the buffer you need to fill a link: 1 Gbps x 100 ms = 12.5 MB in flight. With a 64 KB window on that path you'd get ~5 Mbps, no matter how fat the pipe is. That's the classic "cross-region copy is weirdly slow" bug.</p>
<p>How does the sender decide that the network is full? That depends on the congestion control algorithm, and there are two you'll meet:</p>
<table>
<tr><th>Algorithm</th><th>Signal</th><th>Behavior</th></tr>
<tr><td><strong>CUBIC</strong> (Linux default)</td><td>Packet loss</td><td>Grows cwnd along a cubic curve, cuts it by 30% on loss. Fills buffers until they overflow (bufferbloat), suffers on lossy links.</td></tr>
<tr><td><strong>BBR</strong> (Google, 2016)</td><td>Measured bandwidth + min RTT</td><td>Paces at the estimated bottleneck rate instead of waiting for loss. Big wins on long, lossy paths (Google reported YouTube throughput gains and lower RTT). Can be unfair to CUBIC flows sharing a link.</td></tr>
</table>
<p>You can check which one your machine uses, and switch:</p>
<pre>$ sysctl net.ipv4.tcp_congestion_control
net.ipv4.tcp_congestion_control = cubic
# enable BBR (kernel 4.9+), usually paired with the fq qdisc
sysctl -w net.core.default_qdisc=fq
sysctl -w net.ipv4.tcp_congestion_control=bbr</pre>
<blockquote>💡 Real world: CDNs and video platforms run BBR on their edge servers because the last mile (mobile, Wi-Fi) is lossy. Inside a datacenter with sub-millisecond RTTs the choice matters much less.</blockquote>
<p>Both algorithms assume that packets sometimes disappear. What does it cost when one does?</p>`,
        he: `<p>TCP ממספר כל בייט, והצד המקבל מאשר בכך שהוא אומר מה הבייט הבא שהוא מצפה לו. שני windows מגבילים כמה דאטה יכול להיות באוויר בלי ACK, והשולח מציית ל<strong>קטן</strong> מביניהם:</p>
<ul>
<li>ה-<strong>receive window (rwnd)</strong> הוא flow control. הצד המקבל אומר "יש לי 3MB פנויים ב-buffer". Window scaling (עד x2^14) מאפשר windows של עד 1GB. כשה-window הוא אפס, האפליקציה המקבלת לא קוראת, ולכן השולח נעצר.</li>
<li>ה-<strong>congestion window (cwnd)</strong> הוא ההערכה של השולח עצמו לגבי מה שהרשת מסוגלת לקבל. הוא מתחיל ב-10 segments (כ-14KB, RFC 6928), מוכפל בכל RTT בשלב ה-<strong>slow start</strong>, ואחר כך גדל בזהירות.</li>
</ul>
<p>מכיוון שרק window אחד של דאטה יכול לעבור בכל סיבוב, ה-throughput חסום ב-<code>window / RTT</code>. הפוך את הנוסחה ותקבל את ה-<strong>bandwidth-delay product</strong>, כלומר ה-buffer שצריך כדי למלא את הקו: 1Gbps כפול 100ms הם 12.5MB באוויר. עם window של 64KB על המסלול הזה תקבל כ-5Mbps, לא משנה כמה הצינור רחב. זה הבאג הקלאסי של "העתקה בין regions איטית בצורה מוזרה".</p>
<p>ואיך השולח מחליט שהרשת מלאה? זה תלוי באלגוריתם של ה-congestion control, ויש שניים שתפגוש:</p>
<table>
<tr><th>אלגוריתם</th><th>סיגנל</th><th>התנהגות</th></tr>
<tr><td><strong>CUBIC</strong> (ברירת המחדל ב-Linux)</td><td>Packet loss</td><td>מגדיל את ה-cwnd לפי עקומה קובית, וחותך 30% כשיש loss. ממלא buffers עד שהם עולים על גדותיהם (bufferbloat), וסובל בקווים עם loss.</td></tr>
<tr><td><strong>BBR</strong> (Google, 2016)</td><td>Bandwidth נמדד + RTT מינימלי</td><td>שולח בקצב של צוואר הבקבוק המוערך במקום לחכות ל-loss. רווח גדול במסלולים ארוכים עם loss (Google דיווחו על שיפור ב-throughput וב-RTT ב-YouTube). יכול להיות לא הוגן כלפי זרמי CUBIC שחולקים איתו קו.</td></tr>
</table>
<p>אפשר לבדוק באיזה מהם המכונה שלך משתמשת, וגם להחליף:</p>
<pre>$ sysctl net.ipv4.tcp_congestion_control
net.ipv4.tcp_congestion_control = cubic
# enable BBR (kernel 4.9+), usually paired with the fq qdisc
sysctl -w net.core.default_qdisc=fq
sysctl -w net.ipv4.tcp_congestion_control=bbr</pre>
<blockquote>💡 מהשטח: CDNs ופלטפורמות וידאו מריצים BBR על שרתי ה-edge שלהם כי ה-last mile (סלולר, Wi-Fi) מלא ב-loss. בתוך data center עם RTT של פחות ממילישנייה, הבחירה משנה הרבה פחות.</blockquote>
<p>שני האלגוריתמים מניחים ש-packets נעלמים לפעמים. כמה זה עולה כשזה קורה?</p>`
      }
    },
    {
      h: { en: "When a packet is lost, and when nobody lost anything", he: "כש-packet אובד, וכששום דבר לא אבד" },
      body: {
        en: `<p>TCP has two ways to recover a lost segment, and their prices are very different:</p>
<ul>
<li><strong>Fast retransmit</strong>: three duplicate ACKs (or SACK blocks) tell the sender exactly what's missing. It resends immediately, at a cost of about one RTT.</li>
<li><strong>RTO (retransmission timeout)</strong>: nothing comes back, so the sender has to wait. The RTO is computed from the smoothed RTT, starts at 1 s, has a <strong>200 ms minimum on Linux</strong>, and <strong>doubles on every retry</strong>.</li>
</ul>
<p>The expensive case is a lost SYN, because there is no measured RTT yet. It costs 1 s, then 2 s, then 4 s. (Linux 6.5 and later retries the first few SYNs one second apart, and only then starts doubling.) This is why one dropped packet turns a 5 ms call into a 1-second or 3-second outlier in your p99.</p>
<p>The other end of the scale is worse. With <code>tcp_retries2=15</code>, the default, a connection to a dead peer with unacknowledged data is declared dead only after ~15 minutes. So your application needs its own timeouts.</p>
<p>To see whether retransmits are your problem, start with the counters of the whole machine and then look at one destination:</p>
<pre>$ netstat -s | grep -i retrans
    912384 segments retransmitted
    TCPLostRetransmit: 2211
    TCPSynRetrans: 4810
$ ss -ti dst 10.0.4.17
ESTAB 0 0 10.0.1.5:51522 10.0.4.17:5432
   cubic wscale:7,7 rto:204 rtt:3.1/0.8 cwnd:10 retrans:0/37 ...</pre>
<p>In the last line, <code>rto:204</code> is the current timeout in milliseconds, <code>rtt:3.1/0.8</code> is the measured RTT and its variation, and <code>retrans:0/37</code> means that nothing is being resent now, but 37 segments were resent during the life of this connection.</p>
<p>Sometimes a call is slow although no packet was lost. <strong>Nagle's algorithm</strong> holds small writes until the previous segment is ACKed, to avoid sending 41-byte packets. <strong>Delayed ACK</strong> on the receiver waits up to ~40 ms (on Linux), hoping to attach the ACK to a response. Each is sensible alone. Together the sender waits for an ACK, the receiver waits for more data, and every request gains ~40 ms.</p>
<p>The fix is <code>TCP_NODELAY</code> on latency-sensitive sockets. Most databases, Redis clients, gRPC and Go's net package already set it.</p>
<blockquote>💡 Real world: "every call to this service takes exactly 40 ms more than it should" is almost always Nagle + delayed ACK, typically on a client that writes the header and the body in two separate <code>write()</code> calls.</blockquote>
<p>The data has arrived. Closing the connection sounds like the easy part.</p>`,
        he: `<p>ל-TCP יש שתי דרכים לשחזר segment שאבד, והמחיר שלהן שונה מאוד:</p>
<ul>
<li><strong>Fast retransmit</strong>: שלושה duplicate ACKs (או SACK blocks) אומרים לשולח בדיוק מה חסר. הוא שולח מחדש מיד, במחיר של בערך RTT אחד.</li>
<li><strong>RTO (retransmission timeout)</strong>: שום דבר לא חוזר, ולכן השולח חייב לחכות. ה-RTO מחושב מה-RTT הממוצע, מתחיל משנייה, לא יורד מתחת ל<strong>מינימום של 200ms ב-Linux</strong>, ו<strong>מוכפל בכל ניסיון</strong>.</li>
</ul>
<p>המקרה היקר הוא SYN שאבד, כי עדיין אין RTT מדוד. הוא עולה שנייה, אחר כך 2, אחר כך 4. (מ-Linux 6.5 והלאה, ה-SYN-ים הראשונים נשלחים שוב בהפרש של שנייה, ורק אחר כך מתחילה ההכפלה.) בגלל זה packet אחד שנזרק הופך קריאה של 5ms ל-outlier של שנייה או שלוש ב-p99 שלך.</p>
<p>בקצה השני של הסקאלה המצב גרוע יותר. עם <code>tcp_retries2=15</code>, ברירת המחדל, חיבור ל-peer מת עם דאטה שלא קיבל ACK מוכרז מת רק אחרי כ-15 דקות. לכן האפליקציה שלך צריכה timeouts משלה.</p>
<p>כדי לראות אם retransmits הם הבעיה שלך, התחל ב-counters של כל המכונה ואז הסתכל על יעד אחד:</p>
<pre>$ netstat -s | grep -i retrans
    912384 segments retransmitted
    TCPLostRetransmit: 2211
    TCPSynRetrans: 4810
$ ss -ti dst 10.0.4.17
ESTAB 0 0 10.0.1.5:51522 10.0.4.17:5432
   cubic wscale:7,7 rto:204 rtt:3.1/0.8 cwnd:10 retrans:0/37 ...</pre>
<p>בשורה האחרונה, <code>rto:204</code> הוא ה-timeout הנוכחי במילישניות, <code>rtt:3.1/0.8</code> הוא ה-RTT המדוד והשונות שלו, ו-<code>retrans:0/37</code> אומר שכרגע שום דבר לא נשלח מחדש, אבל לאורך חיי החיבור נשלחו שוב 37 segments.</p>
<p>לפעמים קריאה איטית למרות ששום packet לא אבד. <strong>האלגוריתם של Nagle</strong> מחזיק כתיבות קטנות עד שה-segment הקודם קיבל ACK, כדי לא לשלוח packets של 41 בייט. <strong>Delayed ACK</strong> בצד המקבל מחכה עד כ-40ms (ב-Linux) בתקווה להצמיד את ה-ACK לתשובה. כל אחד מהם הגיוני לבדו. ביחד השולח מחכה ל-ACK, המקבל מחכה לעוד דאטה, וכל request מתארך בכ-40ms.</p>
<p>התיקון הוא <code>TCP_NODELAY</code> על sockets שרגישים ל-latency. רוב הדאטהבייסים, clients של Redis, gRPC וה-net package של Go כבר מגדירים אותו.</p>
<blockquote>💡 מהשטח: "כל קריאה לשירות הזה לוקחת בדיוק 40ms יותר ממה שצריך" זה כמעט תמיד Nagle ביחד עם delayed ACK, בדרך כלל ב-client שכותב את ה-header ואת ה-body בשתי קריאות <code>write()</code> נפרדות.</blockquote>
<p>הדאטה הגיע. לסגור את החיבור נשמע כמו החלק הקל.</p>`
      }
    },
    {
      h: { en: "Closing time: TIME_WAIT and CLOSE_WAIT", he: "סוגרים חיבור: TIME_WAIT ו-CLOSE_WAIT" },
      body: {
        en: `<p>Closing takes four steps (FIN, ACK, FIN, ACK), because each side closes its own direction. Along the way the connection passes through several states, and two of them matter in production:</p>
<table>
<tr><th>State</th><th>Who has it</th><th>What it means</th><th>When it's a problem</th></tr>
<tr><td><code>TIME_WAIT</code></td><td>The side that closed <strong>first</strong></td><td>Normal. Kept for 2xMSL (hard-coded <strong>60 s</strong> on Linux) so stray old segments can't corrupt a new connection with the same 4-tuple.</td><td>Tens of thousands on a client that opens a new connection per request to the same destination: it runs out of source ports.</td></tr>
<tr><td><code>CLOSE_WAIT</code></td><td>The side that received a FIN</td><td>The peer closed; <strong>your app hasn't called close()</strong> yet.</td><td>Always a bug if it grows: a connection or file-descriptor leak in your code. It never times out by itself.</td></tr>
</table>
<p>The names look similar and the meanings are opposite. <code>TIME_WAIT</code> is TCP doing its job, and <code>CLOSE_WAIT</code> that grows is your code not doing its own. This is how to count them and find the guilty process:</p>
<pre>$ ss -s
Total: 31204
TCP:   29877 (estab 412, closed 28950, orphaned 3, timewait 28944)

$ ss -tan state close-wait | awk '{print $4}' | sort | uniq -c | sort -rn | head -3
   1893 10.0.1.5:8080
$ ss -tanp state close-wait | head -2
Recv-Q Send-Q Local Address:Port  Peer Address:Port  Process
1      0      10.0.1.5:8080       10.0.7.21:44310    users:(("java",pid=4121,fd=873))</pre>
<p>This machine has both. There are 28,944 sockets in timewait against only 412 established, so something here opens a new connection for every request. And 1,893 connections on port 8080 are stuck in CLOSE_WAIT. The last command shows whose they are: a Java process.</p>
<p>Why should 28,944 harmless sockets bother us? Because of <strong>ephemeral port exhaustion</strong>. A connection is unique by (src IP, src port, dst IP, dst port), and the default range <code>net.ipv4.ip_local_port_range = 32768 60999</code> gives ~28k ports <em>per destination IP:port</em>. At 500 new connections/s to one backend, with each port stuck 60 s in TIME_WAIT, you need 30,000 ports, and you don't have them. The app then fails with <code>connect: cannot assign requested address</code> (EADDRNOTAVAIL).</p>
<blockquote>⚠️ Production tip: the fix is <strong>connection pooling / keep-alive</strong>, not kernel hacks. <code>tcp_tw_reuse=1</code> (safe for outgoing connections, needs timestamps) and a wider port range help. Never look for <code>tcp_tw_recycle</code>: it broke clients behind NAT and was removed in kernel 4.12.</blockquote>
<p>So we keep connections open and reuse them. That solves one problem, and it brings us to the 502.</p>`,
        he: `<p>סגירה לוקחת ארבעה צעדים (FIN, ACK, FIN, ACK), כי כל צד סוגר את הכיוון שלו. בדרך החיבור עובר בכמה states, ושניים מהם חשובים בפרודקשן:</p>
<table>
<tr><th>State</th><th>אצל מי</th><th>מה זה אומר</th><th>מתי זו בעיה</th></tr>
<tr><td><code>TIME_WAIT</code></td><td>הצד שסגר <strong>ראשון</strong></td><td>תקין. נשמר 2xMSL (קבוע של <strong>60 שניות</strong> ב-Linux) כדי ש-segments ישנים שהתעכבו לא ישבשו חיבור חדש עם אותו 4-tuple.</td><td>עשרות אלפים על client שפותח חיבור חדש לכל request לאותו יעד: נגמרים לו ה-source ports.</td></tr>
<tr><td><code>CLOSE_WAIT</code></td><td>הצד שקיבל FIN</td><td>הצד השני סגר; <strong>האפליקציה שלך עוד לא קראה ל-close()</strong>.</td><td>תמיד באג אם זה גדל: דליפה של חיבורים או file descriptors בקוד. זה לעולם לא עושה timeout לבד.</td></tr>
</table>
<p>השמות דומים והמשמעות הפוכה. <code>TIME_WAIT</code> הוא TCP שעושה את העבודה שלו, ו-<code>CLOSE_WAIT</code> שגדל הוא הקוד שלך שלא עושה את שלו. ככה סופרים אותם ומוצאים את ה-process האשם:</p>
<pre>$ ss -s
Total: 31204
TCP:   29877 (estab 412, closed 28950, orphaned 3, timewait 28944)

$ ss -tan state close-wait | awk '{print $4}' | sort | uniq -c | sort -rn | head -3
   1893 10.0.1.5:8080
$ ss -tanp state close-wait | head -2
Recv-Q Send-Q Local Address:Port  Peer Address:Port  Process
1      0      10.0.1.5:8080       10.0.7.21:44310    users:(("java",pid=4121,fd=873))</pre>
<p>במכונה הזאת יש את שניהם. יש 28,944 sockets ב-timewait מול 412 בלבד במצב established, כלומר משהו כאן פותח חיבור חדש לכל request. חוץ מזה, 1,893 חיבורים על port 8080 תקועים ב-CLOSE_WAIT. הפקודה האחרונה מגלה של מי הם: process של Java.</p>
<p>למה ש-28,944 sockets תמימים יפריעו לנו? בגלל <strong>ephemeral port exhaustion</strong>. חיבור ייחודי לפי (src IP, src port, dst IP, dst port), וטווח ברירת המחדל <code>net.ipv4.ip_local_port_range = 32768 60999</code> נותן כ-28 אלף ports <em>לכל IP:port של יעד</em>. ב-500 חיבורים חדשים בשנייה ל-backend אחד, כשכל port תקוע 60 שניות ב-TIME_WAIT, צריך 30,000 ports, ואין לך כאלה. האפליקציה נכשלת אז עם <code>connect: cannot assign requested address</code> (EADDRNOTAVAIL).</p>
<blockquote>⚠️ טיפ לפרודקשן: התיקון הוא <strong>connection pooling / keep-alive</strong>, לא האקים ב-kernel. <code>tcp_tw_reuse=1</code> (בטוח לחיבורים יוצאים, דורש timestamps) והרחבת טווח ה-ports עוזרים. אל תחפש את <code>tcp_tw_recycle</code>: הוא שבר clients מאחורי NAT והוסר ב-kernel 4.12.</blockquote>
<p>אז משאירים חיבורים פתוחים ומשתמשים בהם שוב. זה פותר בעיה אחת, ומביא אותנו אל ה-502.</p>`
      }
    },
    {
      h: { en: "The idle connection, and our random 502", he: "החיבור השקט, וה-502 האקראי שלנו" },
      body: {
        en: `<p>Every stateful box in the path (LB, NAT gateway, firewall, conntrack) forgets idle connections after a timeout, usually <strong>without telling either side</strong>. The next packet gets a RST or silently vanishes. The defaults are far from each other:</p>
<table>
<tr><th>Box</th><th>Default idle timeout</th></tr>
<tr><td>AWS ALB</td><td>60 s (configurable 1-4000 s)</td></tr>
<tr><td>AWS NLB (TCP)</td><td>350 s (configurable)</td></tr>
<tr><td>AWS NAT Gateway</td><td>350 s</td></tr>
<tr><td>Azure Load Balancer / NAT</td><td>4 min (configurable up to 30 / 120 min)</td></tr>
<tr><td>Linux TCP keepalive</td><td>first probe after <strong>7200 s</strong> (2 hours!), then 9 probes 75 s apart</td></tr>
</table>
<p>Look at the last row: Linux sends its first keepalive long after every other box in the table has forgotten the connection. Two rules keep you out of trouble:</p>
<ol>
<li><strong>The backend's keep-alive timeout must be longer than the LB's idle timeout.</strong> Node.js closes idle keep-alive sockets after 5 s (its default), but the ALB keeps them for 60 s. Sometimes the ALB sends a request on a socket that the backend closed a moment ago, and the customer gets a <strong>502</strong>. Set the server's keep-alive to 65 s, for example.</li>
<li><strong>Long-lived idle connections need keepalives shorter than the smallest timeout in the path.</strong> A DB connection pool behind a NAT gateway, with the default 2-hour TCP keepalive, will find half its connections dead after a quiet weekend. Set <code>tcp_keepalive_time</code> (or the driver's keepalive) to ~60-300 s.</li>
</ol>
<p>The first rule is the story we opened with. The request never reached the application, so there was nothing to log. To prove it and not guess, capture only the packets that open, close or reset connections:</p>
<pre># tcpdump: show only SYN, FIN and RST packets to see connection churn and resets
tcpdump -ni eth0 'tcp[tcpflags] &amp; (tcp-syn|tcp-fin|tcp-rst) != 0 and port 443'
# flags in output: [S] SYN, [S.] SYN-ACK, [.] ACK, [P.] PSH-ACK, [F.] FIN, [R] RST</pre>
<p>In our case you'd see a <code>[F.]</code> from the backend and right after it an <code>[R]</code>, its reply to a request that was already on the way.</p>
<blockquote>💡 What to remember: reuse connections, give every call its own timeout, and let the side that sends requests be the first to close an idle connection. </blockquote>
<p>The boxes that forget connections deserve a lesson of their own, so continue with <a href="#/lesson/net-nat-conntrack">NAT and conntrack</a>. For a method that starts from a symptom, see <a href="#/lesson/net-troubleshooting">network troubleshooting</a>.</p>`,
        he: `<p>כל קופסה stateful במסלול (LB, NAT gateway, firewall, conntrack) שוכחת חיבורים שקטים אחרי timeout, בדרך כלל <strong>בלי להגיד לאף צד</strong>. ה-packet הבא מקבל RST או פשוט נעלם. ברירות המחדל רחוקות מאוד זו מזו:</p>
<table>
<tr><th>קופסה</th><th>Idle timeout דיפולטי</th></tr>
<tr><td>AWS ALB</td><td>60 שניות (ניתן להגדרה, 1-4000)</td></tr>
<tr><td>AWS NLB (TCP)</td><td>350 שניות (ניתן להגדרה)</td></tr>
<tr><td>AWS NAT Gateway</td><td>350 שניות</td></tr>
<tr><td>Azure Load Balancer / NAT</td><td>4 דקות (ניתן להגדרה עד 30 / 120 דקות)</td></tr>
<tr><td>Linux TCP keepalive</td><td>probe ראשון אחרי <strong>7200 שניות</strong> (שעתיים!), ואז 9 probes בהפרש של 75 שניות</td></tr>
</table>
<p>הסתכל על השורה האחרונה: Linux שולח את ה-keepalive הראשון הרבה אחרי שכל קופסה אחרת בטבלה כבר שכחה את החיבור. שני כללים ישאירו אותך מחוץ לצרות:</p>
<ol>
<li><strong>ה-keep-alive timeout של ה-backend צריך להיות ארוך מה-idle timeout של ה-LB.</strong> Node.js סוגר keep-alive sockets שקטים אחרי 5 שניות (ברירת המחדל שלו), אבל ה-ALB מחזיק אותם 60 שניות. מדי פעם ה-ALB שולח request על socket שה-backend סגר לפני רגע, והלקוח מקבל <strong>502</strong>. הגדר את ה-keep-alive של השרת ל-65 שניות, למשל.</li>
<li><strong>חיבורים ארוכים ושקטים צריכים keepalive קצר מה-timeout הכי קטן במסלול.</strong> Connection pool לדאטהבייס מאחורי NAT gateway, עם ה-keepalive של שעתיים שמגיע כברירת מחדל, ימצא חצי מהחיבורים שלו מתים אחרי סופ"ש שקט. הגדר את <code>tcp_keepalive_time</code> (או את ה-keepalive של ה-driver) לכ-60-300 שניות.</li>
</ol>
<p>הכלל הראשון הוא הסיפור שפתחנו בו. ה-request אף פעם לא הגיע לאפליקציה, ולכן לא היה מה לכתוב ללוג. כדי להוכיח את זה ולא לנחש, הקלט רק את ה-packets שפותחים, סוגרים או מאפסים חיבורים:</p>
<pre># tcpdump: show only SYN, FIN and RST packets to see connection churn and resets
tcpdump -ni eth0 'tcp[tcpflags] &amp; (tcp-syn|tcp-fin|tcp-rst) != 0 and port 443'
# flags in output: [S] SYN, [S.] SYN-ACK, [.] ACK, [P.] PSH-ACK, [F.] FIN, [R] RST</pre>
<p>במקרה שלנו היית רואה <code>[F.]</code> מה-backend ומיד אחריו <code>[R]</code>, התשובה שלו ל-request שכבר היה בדרך.</p>
<blockquote>💡 מה לזכור: השתמש שוב בחיבורים, תן לכל קריאה timeout משלה, ודאג שהצד ששולח את ה-requests יהיה הראשון שסוגר חיבור שקט. </blockquote>
<p>לקופסאות ששוכחות חיבורים מגיע שיעור משלהן, אז המשך אל <a href="#/lesson/net-nat-conntrack">NAT ו-conntrack</a>. לשיטה שמתחילה מסימפטום, קרא את השיעור על <a href="#/lesson/net-troubleshooting">אבחון תקלות רשת</a>.</p>`
      }
    }
  ],
  diagram: `Client                                   Server (LISTEN)
  | ---- SYN seq=x ---------------------->  | -> SYN queue  (SYN_RECV)
  | <--- SYN-ACK seq=y ack=x+1 -----------  |
  | ---- ACK ack=y+1 -------------------->  | -> accept queue -> app accept()
  |          ESTABLISHED  (data, ACKs, rwnd, cwnd)
  | ---- FIN ---------------------------->  |  server: CLOSE_WAIT (until app close())
  | <--- ACK ----------------------------   |
  | <--- FIN ----------------------------   |  server: LAST_ACK
  | ---- ACK ---------------------------->  |  CLOSED
  client: TIME_WAIT 60s  (whoever closes first waits)`,
  handsOn: [
    { cmd: "ss -s && ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn", what: { en: "Summary plus a count of connections per state. Thousands of TIME-WAIT = no connection reuse; growing CLOSE-WAIT = your app leaks sockets.", he: "סיכום וספירה של חיבורים לפי state. אלפי TIME-WAIT = אין שימוש חוזר בחיבורים; CLOSE-WAIT שגדל = האפליקציה שלך מדליפה sockets." } },
    { cmd: "ss -tanp state established '( dport = :5432 )'", what: { en: "Which processes hold connections to Postgres, and how many. Compare with the pool size you think you configured.", he: "אילו processes מחזיקים חיבורים ל-Postgres, וכמה. תשווה לגודל ה-pool שאתה חושב שהגדרת." } },
    { cmd: "netstat -s | grep -iE 'retrans|listen|overflow'", what: { en: "Retransmit and accept-queue overflow counters. Run twice a minute apart: the delta is what matters, not the absolute number.", he: "counters של retransmits ו-overflow של ה-accept queue. תריץ פעמיים בהפרש של דקה: הדלתא היא מה שחשוב, לא המספר המוחלט." } },
    { cmd: "sysctl net.core.somaxconn net.ipv4.ip_local_port_range net.ipv4.tcp_keepalive_time net.ipv4.tcp_congestion_control", what: { en: "The four TCP knobs you check first on any box with connection trouble.", he: "ארבעת הכפתורים של TCP שבודקים ראשונים על כל מכונה עם בעיות חיבור." } },
    { cmd: "sudo tcpdump -ni any 'tcp[tcpflags] & (tcp-rst) != 0' -c 50", what: { en: "Capture the first 50 RST packets: who is resetting connections, and to which port.", he: "ללכוד את 50 ה-packets הראשונים עם RST: מי מאפס חיבורים, ולאיזה port." } }
  ],
  mnemonic: {
    en: "\"TIME_WAIT is the closer's polite minute; CLOSE_WAIT is your code forgetting to hang up.\" And for timeouts: \"backend outlives the LB, keepalive beats the NAT.\"",
    he: "\"TIME_WAIT זו הדקה המנומסת של מי שסגר; CLOSE_WAIT זה הקוד שלך ששכח לנתק.\" ול-timeouts: \"ה-backend מחזיק יותר מה-LB, ה-keepalive מקדים את ה-NAT.\""
  },
  pitfalls: [
    { en: "Treating TIME_WAIT as a bug and 'fixing' it with tcp_tw_recycle or SO_LINGER=0 resets. It's normal; the real fix is reusing connections.", he: "להתייחס ל-TIME_WAIT כבאג ו'לתקן' אותו עם tcp_tw_recycle או resets עם SO_LINGER=0. זה תקין; התיקון האמיתי הוא שימוש חוזר בחיבורים." },
    { en: "Backend keep-alive timeout shorter than the LB idle timeout - produces rare, unreproducible 502s under low traffic.", he: "Keep-alive timeout של ה-backend קצר מה-idle timeout של ה-LB - מייצר 502 נדירים שאי אפשר לשחזר בתעבורה נמוכה." },
    { en: "Relying on the default 2-hour TCP keepalive for DB pools behind NAT or LBs that drop idle flows after 350 s or 4 min.", he: "לסמוך על keepalive דיפולטי של שעתיים ב-pools של DB מאחורי NAT או LBs שזורקים חיבורים שקטים אחרי 350 שניות או 4 דקות." },
    { en: "Ignoring CLOSE_WAIT growth: it never expires on its own and ends with 'too many open files'.", he: "להתעלם מ-CLOSE_WAIT שגדל: הוא אף פעם לא פג לבד ונגמר ב-'too many open files'." }
  ],
  interview: [
    {
      q: { en: "A server has 20,000 sockets in CLOSE_WAIT. What's happening and how do you find the cause?", he: "על שרת יש 20,000 sockets ב-CLOSE_WAIT. מה קורה ואיך מוצאים את הסיבה?" },
      a: { en: "The peers closed their side (sent FIN) but our application never called close() on those sockets - a leak, often a missing close/finally on an error path or a client that isn't returned to the pool. Use ss -tanp state close-wait to find the process and the remote endpoint, then a thread dump/profiler or lsof on that pid to see where the sockets were created. Kernel tuning won't help; CLOSE_WAIT has no timeout.", he: "הצד השני סגר (שלח FIN) אבל האפליקציה שלנו אף פעם לא קראה ל-close() על ה-sockets האלה - דליפה, הרבה פעמים close/finally חסר במסלול שגיאה או client שלא מוחזר ל-pool. משתמשים ב-ss -tanp state close-wait כדי למצוא את ה-process ואת היעד המרוחק, ואז thread dump/profiler או lsof על ה-pid כדי לראות איפה ה-sockets נוצרו. tuning של ה-kernel לא יעזור; ל-CLOSE_WAIT אין timeout." }
    },
    {
      q: { en: "Copying data between regions with 120 ms RTT maxes out at 40 Mbps on a 10 Gbps link. Why?", he: "העתקת דאטה בין regions עם RTT של 120ms נתקעת על 40Mbps בקו של 10Gbps. למה?" },
      a: { en: "Throughput is bounded by window / RTT. 40 Mbps x 0.12 s = ~600 KB in flight, so the effective window (receive buffer or cwnd) is ~600 KB. Filling 10 Gbps at 120 ms needs a ~150 MB bandwidth-delay product. Check net.ipv4.tcp_rmem/wmem max values and app-level buffer sizes, check for loss (CUBIC collapses on lossy long paths - BBR helps), or use parallel streams.", he: "ה-throughput חסום ב-window חלקי RTT. 40Mbps כפול 0.12 שניות = כ-600KB באוויר, אז ה-window האפקטיבי (receive buffer או cwnd) הוא כ-600KB. כדי למלא 10Gbps ב-120ms צריך bandwidth-delay product של כ-150MB. בודקים את ערכי ה-max של net.ipv4.tcp_rmem/wmem ואת גודל ה-buffers באפליקציה, בודקים loss (CUBIC קורס במסלולים ארוכים עם loss - BBR עוזר), או משתמשים ב-streams מקבילים." }
    },
    {
      q: { en: "Why do you sometimes see random 502s from an ALB at low traffic?", he: "למה רואים לפעמים 502 אקראיים מ-ALB דווקא בתעבורה נמוכה?" },
      a: { en: "The backend's keep-alive timeout is shorter than the ALB's 60 s idle timeout. The backend closes an idle connection at the same moment the ALB reuses it for a new request, so the ALB gets a RST/FIN and returns 502. Fix: backend keep-alive timeout above the LB idle timeout (e.g. 65 s for a 60 s ALB).", he: "ה-keep-alive timeout של ה-backend קצר מה-idle timeout של 60 שניות של ה-ALB. ה-backend סוגר חיבור שקט בדיוק ברגע שה-ALB משתמש בו ל-request חדש, אז ה-ALB מקבל RST/FIN ומחזיר 502. התיקון: keep-alive timeout ב-backend מעל ה-idle timeout של ה-LB (למשל 65 שניות מול ALB של 60)." }
    }
  ],
  quiz: [
    {
      q: { en: "Which side of a TCP connection ends up in TIME_WAIT?", he: "איזה צד של חיבור TCP מגיע ל-TIME_WAIT?" },
      options: [
        { en: "Always the server", he: "תמיד השרת" },
        { en: "The side that sent the first FIN (closed first)", he: "הצד ששלח את ה-FIN הראשון (סגר ראשון)" },
        { en: "The side that received the first FIN", he: "הצד שקיבל את ה-FIN הראשון" },
        { en: "Both sides, always", he: "שני הצדדים, תמיד" }
      ],
      answer: 1,
      explain: { en: "The active closer goes FIN_WAIT_1 -> FIN_WAIT_2 -> TIME_WAIT (60 s on Linux). The passive side goes CLOSE_WAIT -> LAST_ACK -> CLOSED.", he: "מי שסוגר באופן אקטיבי עובר FIN_WAIT_1 ואז FIN_WAIT_2 ואז TIME_WAIT (60 שניות ב-Linux). הצד הפסיבי עובר CLOSE_WAIT ואז LAST_ACK ואז CLOSED." }
    },
    {
      q: { en: "A growing number of CLOSE_WAIT sockets on your service most likely means:", he: "מספר גדל של sockets ב-CLOSE_WAIT על השירות שלך אומר כנראה:" },
      options: [
        { en: "The network is dropping packets", he: "הרשת זורקת packets" },
        { en: "somaxconn is too low", he: "ה-somaxconn נמוך מדי" },
        { en: "Your application isn't closing sockets after the peer closed them", he: "האפליקציה שלך לא סוגרת sockets אחרי שהצד השני סגר אותם" },
        { en: "The load balancer idle timeout is too long", he: "ה-idle timeout של ה-load balancer ארוך מדי" }
      ],
      answer: 2,
      explain: { en: "CLOSE_WAIT = FIN received, close() not yet called by the app. It's an application leak and never times out by itself.", he: "CLOSE_WAIT = התקבל FIN, והאפליקציה עוד לא קראה ל-close(). זו דליפה באפליקציה, והיא אף פעם לא עושה timeout לבד." }
    },
    {
      q: { en: "A client opens a new connection per request to one backend IP:port at 600/s and starts failing with 'cannot assign requested address'. Best fix?", he: "client פותח חיבור חדש לכל request ל-IP:port אחד של backend בקצב 600 בשנייה ומתחיל להיכשל עם 'cannot assign requested address'. מה התיקון הכי טוב?" },
      options: [
        { en: "Enable tcp_tw_recycle", he: "להפעיל tcp_tw_recycle" },
        { en: "Increase somaxconn on the backend", he: "להגדיל את somaxconn ב-backend" },
        { en: "Switch the congestion control to BBR", he: "להחליף את ה-congestion control ל-BBR" },
        { en: "Use connection pooling / HTTP keep-alive", he: "להשתמש ב-connection pooling / HTTP keep-alive" }
      ],
      answer: 3,
      explain: { en: "600/s x 60 s TIME_WAIT = 36,000 ports needed, above the ~28k default ephemeral range. Reusing connections removes the churn. tcp_tw_recycle was removed in 4.12; somaxconn and BBR are unrelated.", he: "600 בשנייה כפול 60 שניות TIME_WAIT = צריך 36,000 ports, מעל טווח ה-ephemeral הדיפולטי של כ-28 אלף. שימוש חוזר בחיבורים מבטל את ה-churn. tcp_tw_recycle הוסר ב-4.12; somaxconn ו-BBR לא קשורים." }
    },
    {
      q: { en: "Your Node.js backend sits behind an AWS ALB with the default idle timeout. What should the Node server's keep-alive timeout be?", he: "ה-backend שלך ב-Node.js יושב מאחורי AWS ALB עם idle timeout דיפולטי. מה צריך להיות ה-keep-alive timeout של שרת ה-Node?" },
      options: [
        { en: "5 s (Node's default)", he: "5 שניות (ברירת המחדל של Node)" },
        { en: "Longer than 60 s, e.g. 65 s", he: "יותר מ-60 שניות, למשל 65" },
        { en: "Exactly 60 s", he: "בדיוק 60 שניות" },
        { en: "0 - disable keep-alive", he: "0 - לבטל keep-alive" }
      ],
      answer: 1,
      explain: { en: "The backend must not close an idle connection before the LB does, otherwise the LB can reuse a socket that is being closed and return 502. Equal values still race.", he: "ה-backend לא אמור לסגור חיבור שקט לפני שה-LB סוגר אותו, אחרת ה-LB יכול להשתמש ב-socket שבדיוק נסגר ולהחזיר 502. ערכים שווים עדיין יוצרים race." }
    }
  ],
  related: ["net-osi-tcpip", "net-load-balancing", "net-troubleshooting", "linux-networking-commands", "net-nat-conntrack"]
});

/* --------------------------------------------------------- NAT & conntrack */
window.INFRA.lessons.push({
  id: "net-nat-conntrack",
  track: "networking",
  order: 21,
  icon: "🔀",
  level: 3,
  minutes: 18,
  title: { en: "NAT & conntrack: address rewriting and the table that remembers", he: "NAT ו-conntrack: שכתוב כתובות והטבלה שזוכרת" },
  tldr: {
    en: "NAT rewrites addresses (SNAT on the way out, DNAT on the way in) and must remember every flow in a connection-tracking table; both the table and the source ports are finite, and when either runs out packets are silently dropped.",
    he: "NAT משכתב כתובות (SNAT ביציאה, DNAT בכניסה) וחייב לזכור כל flow בטבלת connection tracking; גם הטבלה וגם ה-source ports מוגבלים, וכשאחד מהם נגמר packets נזרקים בשקט."
  },
  intro: {
    en: `<p>The payment API you call is up, and its status page is green. Still, one node in your cluster gets timeouts when it calls it, and the other nodes are fine. New connections fail, while the ones that are already open keep working. No firewall changed, and nothing was deployed.</p>
<p>When only <em>new</em> connections fail, suspect a box that has to remember connections and has run out of room. That box is almost always doing <strong>NAT</strong>. In this lesson we'll see what NAT rewrites, which two resources it can run out of, and how Kubernetes uses it for every Service. By the end you'll know which counter to check in each case, and why some DNS lookups take exactly five seconds.</p>`,
    he: `<p>ה-API של התשלומים שאתה קורא לו עובד, ודף הסטטוס שלו ירוק. ובכל זאת, node אחד ב-cluster שלך מקבל timeouts כשהוא פונה אליו, ושאר ה-nodes בסדר. חיבורים חדשים נכשלים, ואלה שכבר פתוחים ממשיכים לעבוד. אף firewall לא השתנה, ושום דבר לא עלה בדיפלוי.</p>
<p>כשרק חיבורים <em>חדשים</em> נכשלים, חשוד בקופסה שצריכה לזכור חיבורים ונגמר לה המקום. הקופסה הזאת כמעט תמיד עושה <strong>NAT</strong>. בשיעור הזה נראה מה NAT משכתב, אילו שני משאבים יכולים להיגמר לו, ואיך Kubernetes משתמש בו בכל Service. בסוף תדע איזה counter לבדוק בכל מקרה, ולמה חלק משאילתות ה-DNS לוקחות בדיוק חמש שניות.</p>`
  },
  analogy: {
    en: "NAT is an office switchboard with one public phone number. When an employee calls out, the operator writes in a ledger 'line 4711 = Dana, calling the bank' and the bank only ever sees the office number. When the bank calls back on line 4711, the operator looks it up and connects Dana. The ledger is conntrack. If it fills up, or the operator runs out of line numbers for calls to the same bank, new calls just don't go through - and nobody hears a busy signal.",
    he: "NAT זו מרכזיה במשרד עם מספר טלפון ציבורי אחד. כשעובד מתקשר החוצה, המרכזנית רושמת בספר 'קו 4711 = דנה, מתקשרת לבנק', והבנק רואה רק את מספר המשרד. כשהבנק חוזר על קו 4711, המרכזנית בודקת בספר ומחברת את דנה. הספר הזה הוא conntrack. אם הוא מתמלא, או שנגמרים למרכזנית מספרי קווים לשיחות לאותו בנק, שיחות חדשות פשוט לא עוברות - ואף אחד לא שומע צליל תפוס."
  },
  sections: [
    {
      h: { en: "What NAT rewrites: SNAT, DNAT and masquerade", he: "מה NAT משכתב: SNAT, DNAT ו-masquerade" },
      body: {
        en: `<p>NAT changes the IP addresses (and usually the ports) in packet headers, and reverses the change on the replies. It comes in three forms:</p>
<ul>
<li><strong>SNAT</strong> (source NAT) rewrites the <em>source</em> on the way out, so that private hosts can share one or a few public IPs. Your home router, a cloud NAT Gateway, and Pods leaving a Kubernetes node all do this.</li>
<li><strong>Masquerade</strong> is SNAT where the new source is "whatever IP the outgoing interface has right now". It suits DHCP and dynamic IPs, and costs slightly more CPU than SNAT to a fixed IP.</li>
<li><strong>DNAT</strong> (destination NAT) rewrites the <em>destination</em> on the way in. This is port forwarding on a home router, the ClusterIP of a Kubernetes Service, or a load balancer that sends traffic to a backend.</li>
</ul>
<p>On a Linux router, the first rule here lets the whole LAN out, and the second lets the outside reach one internal server:</p>
<pre># Linux router: masquerade everything from the LAN leaving eth0
iptables -t nat -A POSTROUTING -s 192.168.1.0/24 -o eth0 -j MASQUERADE
# port forward: public :8443 -> internal 192.168.1.20:443
iptables -t nat -A PREROUTING -i eth0 -p tcp --dport 8443 -j DNAT --to-destination 192.168.1.20:443</pre>
<p>SNAT happens in <code>POSTROUTING</code>, after the routing decision. DNAT happens in <code>PREROUTING</code>, before it, so that routing already sees the new destination.</p>
<p>The rest of the lesson depends on one detail. Only the <strong>first packet</strong> of a flow walks through the NAT rules. The decision is stored in a table called conntrack, and every following packet, and every reply, is rewritten from that entry. So NAT must remember every flow. What happens when there are too many to remember?</p>`,
        he: `<p>NAT משנה את כתובות ה-IP (ובדרך כלל גם את ה-ports) ב-headers של ה-packet, והופך את השינוי בחזרה בתשובות. יש לו שלוש צורות:</p>
<ul>
<li><strong>SNAT</strong> (source NAT) משכתב את ה-<em>source</em> ביציאה, כדי ש-hosts פרטיים יוכלו לחלוק IP ציבורי אחד או כמה. הראוטר בבית, NAT Gateway בענן ו-Pods שיוצאים מ-node של Kubernetes עושים את זה.</li>
<li><strong>Masquerade</strong> הוא SNAT שבו ה-source החדש הוא "ה-IP שיש עכשיו לממשק היוצא". הוא מתאים ל-DHCP ול-IPs דינמיים, ועולה קצת יותר CPU מ-SNAT ל-IP קבוע.</li>
<li><strong>DNAT</strong> (destination NAT) משכתב את ה-<em>destination</em> בכניסה. זה port forwarding בראוטר הביתי, ה-ClusterIP של Service ב-Kubernetes, או load balancer ששולח תעבורה ל-backend.</li>
</ul>
<p>בראוטר Linux, החוק הראשון כאן מוציא החוצה את כל ה-LAN, והשני מאפשר לעולם שבחוץ להגיע לשרת פנימי אחד:</p>
<pre># Linux router: masquerade everything from the LAN leaving eth0
iptables -t nat -A POSTROUTING -s 192.168.1.0/24 -o eth0 -j MASQUERADE
# port forward: public :8443 -> internal 192.168.1.20:443
iptables -t nat -A PREROUTING -i eth0 -p tcp --dport 8443 -j DNAT --to-destination 192.168.1.20:443</pre>
<p>ה-SNAT קורה ב-<code>POSTROUTING</code>, אחרי החלטת ה-routing. ה-DNAT קורה ב-<code>PREROUTING</code>, לפניה, כדי שה-routing כבר יראה את היעד החדש.</p>
<p>כל המשך השיעור תלוי בפרט אחד. רק ה-<strong>packet הראשון</strong> של flow עובר בחוקי ה-NAT. ההחלטה נשמרת בטבלה בשם conntrack, וכל packet שאחריו, וגם כל תשובה, משוכתב לפי הרשומה הזאת. כלומר NAT חייב לזכור כל flow. מה קורה כשיש יותר מדי מה לזכור?</p>`
      }
    },
    {
      h: { en: "The first thing that runs out: ports", he: "הדבר הראשון שנגמר: ports" },
      body: {
        en: `<p>After SNAT, many internal flows share one public IP, so the NAT tells them apart by <strong>source port</strong>. A flow is unique by its 5-tuple (protocol, src IP, src port, dst IP, dst port). That means a single public IP can hold ~64k concurrent flows <strong>per destination IP:port</strong>.</p>
<p>With thousands of different destinations this is never a problem. It breaks when everything goes to one endpoint, such as one S3 VIP or the single IP of a third-party API. Each cloud divides the ports differently, and each has its own signal for "I'm out":</p>
<table>
<tr><th>NAT</th><th>Port budget</th><th>Signal when exhausted</th></tr>
<tr><td>AWS NAT Gateway</td><td>55,000 concurrent connections per unique destination (IP, port, protocol) per NAT IP; add up to 8 IPs (440k)</td><td>CloudWatch <code>ErrorPortAllocation</code> &gt; 0, <code>PacketsDropCount</code></td></tr>
<tr><td>GCP Cloud NAT</td><td>64,512 ports per NAT IP, split across VMs (default 64 ports per VM!)</td><td>Logs with <code>OUT_OF_RESOURCES</code>, dropped_sent_packets metric</td></tr>
<tr><td>Azure NAT Gateway</td><td>64,512 SNAT ports per public IP, up to 16 IPs</td><td>SNAT connection count failed metric</td></tr>
</table>
<blockquote>💡 Real world: on GKE, the default 64 ports per VM is a classic outage. A node with 30 Pods that all call the same payment API hits the limit, and connections time out while the rest of the cluster looks healthy. Raise <code>minPortsPerVm</code> or enable dynamic port allocation. On AWS, the symptom is <code>ErrorPortAllocation</code> climbing during a traffic spike to one SaaS endpoint.</blockquote>
<p>That's one possible answer to our opening story. NAT also costs money: in AWS us-east-1 it's ~$0.045/hour per NAT Gateway plus ~$0.045 per GB processed, so a fleet that pulls 50 TB/month of images through NAT pays ~$2,250 just for processing.</p>
<p>Ports are a limit of the NAT gateway. There is a second table that can fill up, and it's inside your own nodes.</p>`,
        he: `<p>אחרי SNAT, הרבה flows פנימיים חולקים IP ציבורי אחד, ולכן ה-NAT מבדיל ביניהם לפי <strong>source port</strong>. flow הוא ייחודי לפי ה-5-tuple שלו (protocol, src IP, src port, dst IP, dst port). כלומר IP ציבורי אחד יכול להחזיק כ-64 אלף flows במקביל <strong>לכל IP:port של יעד</strong>.</p>
<p>כשיש אלפי יעדים שונים זאת אף פעם לא בעיה. זה נשבר כשהכול הולך ל-endpoint אחד, כמו VIP אחד של S3 או ה-IP היחיד של API של צד שלישי. כל ענן מחלק את ה-ports אחרת, ולכל אחד יש סימן משלו ל"נגמר לי":</p>
<table>
<tr><th>NAT</th><th>תקציב ports</th><th>הסיגנל כשנגמר</th></tr>
<tr><td>AWS NAT Gateway</td><td>55,000 חיבורים במקביל לכל יעד ייחודי (IP, port, protocol) לכל IP של NAT; אפשר להוסיף עד 8 IPs (440 אלף)</td><td>ב-CloudWatch: <code>ErrorPortAllocation</code> מעל 0, <code>PacketsDropCount</code></td></tr>
<tr><td>GCP Cloud NAT</td><td>64,512 ports לכל IP של NAT, מחולקים בין ה-VMs (ברירת מחדל 64 ports ל-VM!)</td><td>לוגים עם <code>OUT_OF_RESOURCES</code>, metric של dropped_sent_packets</td></tr>
<tr><td>Azure NAT Gateway</td><td>64,512 SNAT ports לכל IP ציבורי, עד 16 IPs</td><td>metric של SNAT connection count במצב failed</td></tr>
</table>
<blockquote>💡 מהשטח: ב-GKE, ברירת המחדל של 64 ports ל-VM היא תקלה קלאסית. node עם 30 Pods שכולם קוראים לאותו API של תשלומים מגיע לגבול, וחיבורים עושים timeout בזמן ששאר ה-cluster נראה בריא. מגדילים את <code>minPortsPerVm</code> או מפעילים dynamic port allocation. ב-AWS הסימפטום הוא <code>ErrorPortAllocation</code> שמטפס בזמן spike של תעבורה ל-endpoint אחד של SaaS.</blockquote>
<p>זאת תשובה אפשרית אחת לסיפור שפתחנו בו. חוץ מזה, NAT גם עולה כסף: ב-AWS us-east-1 המחיר הוא כ-$0.045 לשעה לכל NAT Gateway ועוד כ-$0.045 לכל GB שעובר, ולכן צי שמושך 50TB של images בחודש דרך NAT משלם כ-$2,250 רק על processing.</p>
<p>ה-ports הם מגבלה של ה-NAT gateway. יש טבלה שנייה שיכולה להתמלא, והיא נמצאת בתוך ה-nodes שלך.</p>`
      }
    },
    {
      h: { en: "The second thing that runs out: the conntrack table", he: "הדבר השני שנגמר: טבלת ה-conntrack" },
      body: {
        en: `<p>Netfilter's <strong>conntrack</strong> records every flow the kernel sees when NAT or stateful filtering is in use (<code>-m state</code>, <code>ESTABLISHED,RELATED</code>, Security-Group-like rules). Each entry holds both directions of the tuple, the NAT mapping and a timeout. Let's look at one entry, and then at how full the table is:</p>
<pre>$ conntrack -L -p tcp --dport 443 | head -2
tcp 6 431999 ESTABLISHED src=10.244.3.17 dst=10.96.0.10 sport=40112 dport=443 \\
    src=10.244.7.9 dst=10.244.3.17 sport=8443 dport=40112 [ASSURED] mark=0 use=1
$ cat /proc/sys/net/netfilter/nf_conntrack_count /proc/sys/net/netfilter/nf_conntrack_max
262131
262144</pre>
<p>The entry has two tuples, and comparing them shows the DNAT. The Pod talked to <code>10.96.0.10:443</code>, which is a Service, and the reply really comes from <code>10.244.7.9:8443</code>. The last two numbers are the count and the maximum, and only 13 entries are left between them. When the count reaches the maximum, the kernel says so in one place only:</p>
<pre>$ dmesg -T | tail -3
[Sat Nov 14 03:12:07 2026] nf_conntrack: nf_conntrack: table full, dropping packet
[Sat Nov 14 03:12:07 2026] nf_conntrack: nf_conntrack: table full, dropping packet</pre>
<p>New flows are dropped, and existing ones keep working. So everything on that node, including health checks and DNS, gets <strong>intermittent connect timeouts</strong>. This is the second possible answer to our opening story, and it looks the same from outside.</p>
<p>How large should the table be, and why does it fill up?</p>
<ul>
<li>The default of <code>nf_conntrack_max</code> comes from the machine's RAM, and kube-proxy raises it to <code>max(32768 x CPU cores, 131072)</code>. Each entry takes ~300 bytes, so 1M entries are ~300 MB of kernel memory, which is cheap on a big node.</li>
<li>Timeouts matter as much as size. <code>nf_conntrack_tcp_timeout_established</code> is 432000 s (5 days!) by default, and kube-proxy sets 86400. <code>tcp_timeout_time_wait</code> is 120 s, and UDP is 30 s (120 s for "streams").</li>
<li><code>conntrack -S</code> shows counters per CPU. <code>drop</code> and <code>early_drop</code> mean that the table is full, and <code>insert_failed</code> means a race, which we'll meet in a moment.</li>
</ul>
<blockquote>⚠️ Production tip: alert on <code>node_nf_conntrack_entries / node_nf_conntrack_entries_limit &gt; 0.8</code> (node_exporter exposes both). The usual cause of a sudden spike is a client that opens a short connection per request, or a UDP storm of metrics or DNS, not "too little memory".</blockquote>
<p>The entry above belonged to a Service, and that wasn't a coincidence.</p>`,
        he: `<p>ה-<strong>conntrack</strong> של Netfilter רושם כל flow שה-kernel רואה כשיש NAT או סינון stateful (<code>-m state</code>, <code>ESTABLISHED,RELATED</code>, חוקים בסגנון Security Group). כל רשומה מחזיקה את שני הכיוונים של ה-tuple, את מיפוי ה-NAT ו-timeout. נסתכל על רשומה אחת, ואז על כמה הטבלה מלאה:</p>
<pre>$ conntrack -L -p tcp --dport 443 | head -2
tcp 6 431999 ESTABLISHED src=10.244.3.17 dst=10.96.0.10 sport=40112 dport=443 \\
    src=10.244.7.9 dst=10.244.3.17 sport=8443 dport=40112 [ASSURED] mark=0 use=1
$ cat /proc/sys/net/netfilter/nf_conntrack_count /proc/sys/net/netfilter/nf_conntrack_max
262131
262144</pre>
<p>ברשומה יש שני tuples, וההשוואה ביניהם מגלה את ה-DNAT. ה-Pod דיבר עם <code>10.96.0.10:443</code>, שהוא Service, והתשובה מגיעה בפועל מ-<code>10.244.7.9:8443</code>. שני המספרים האחרונים הם הספירה והמקסימום, ונשארו ביניהם רק 13 רשומות. כשהספירה מגיעה למקסימום, ה-kernel אומר את זה במקום אחד בלבד:</p>
<pre>$ dmesg -T | tail -3
[Sat Nov 14 03:12:07 2026] nf_conntrack: nf_conntrack: table full, dropping packet
[Sat Nov 14 03:12:07 2026] nf_conntrack: nf_conntrack: table full, dropping packet</pre>
<p>flows חדשים נזרקים, והקיימים ממשיכים לעבוד. לכן כל מה שרץ על ה-node הזה, כולל health checks ו-DNS, מקבל <strong>connect timeouts לסירוגין</strong>. זאת התשובה האפשרית השנייה לסיפור שפתחנו בו, ומבחוץ היא נראית אותו דבר.</p>
<p>כמה גדולה הטבלה צריכה להיות, ולמה היא מתמלאת?</p>
<ul>
<li>ברירת המחדל של <code>nf_conntrack_max</code> נקבעת לפי ה-RAM של המכונה, ו-kube-proxy מעלה אותה ל-<code>max(32768 x CPU cores, 131072)</code>. כל רשומה תופסת כ-300 בייט, אז מיליון רשומות הן כ-300MB של זיכרון kernel, וזה זול על node גדול.</li>
<li>ה-timeouts חשובים כמו הגודל. <code>nf_conntrack_tcp_timeout_established</code> הוא 432000 שניות (5 ימים!) כברירת מחדל, ו-kube-proxy מגדיר 86400. <code>tcp_timeout_time_wait</code> הוא 120 שניות, ו-UDP הוא 30 שניות (120 ל-"streams").</li>
<li><code>conntrack -S</code> מראה counters לכל CPU. <code>drop</code> ו-<code>early_drop</code> אומרים שהטבלה מלאה, ו-<code>insert_failed</code> אומר שהיה race, שאותו נפגוש עוד רגע.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: הגדר alert על <code>node_nf_conntrack_entries / node_nf_conntrack_entries_limit &gt; 0.8</code> (ה-node_exporter חושף את שניהם). הסיבה הרגילה ל-spike פתאומי היא client שפותח חיבור קצר לכל request, או סערת UDP של metrics או DNS, ולא "חסר זיכרון".</blockquote>
<p>הרשומה שראינו הייתה שייכת ל-Service, וזה לא היה במקרה.</p>`
      }
    },
    {
      h: { en: "Kubernetes Services are DNAT, and the five-second DNS lookup", he: "Services ב-Kubernetes הם DNAT, ושאילתת ה-DNS של חמש השניות" },
      body: {
        en: `<p>A ClusterIP isn't the address of any machine. In iptables mode, kube-proxy implements each one as a chain of DNAT rules with random selection. This is a Service with three Pods:</p>
<pre>$ iptables -t nat -L KUBE-SVC-XPGD46QRK7WJZT7O -n
target                     prot  source     destination
KUBE-SEP-AB12...  all  --  0.0.0.0/0  0.0.0.0/0  statistic mode random probability 0.33333
KUBE-SEP-CD34...  all  --  0.0.0.0/0  0.0.0.0/0  statistic mode random probability 0.50000
KUBE-SEP-EF56...  all  --  0.0.0.0/0  0.0.0.0/0
$ iptables -t nat -L KUBE-SEP-AB12... -n
DNAT  tcp  --  0.0.0.0/0  0.0.0.0/0  tcp to:10.244.7.9:8443</pre>
<p>Read the probabilities from the top. The first Pod is taken with a chance of one third. If it isn't, the second gets half of what's left, and the third gets the rest, so each Pod has an equal chance. </p>
<p>This has three consequences. The backend is chosen once per <strong>connection</strong>, so long-lived gRPC/HTTP2 connections stick to one Pod. Every flow to a Service uses a conntrack entry. And evaluating iptables rules is O(n) in the number of Services, which is why big clusters move to the nftables mode or to an eBPF dataplane (Cilium). IPVS was the older answer, and it's deprecated since Kubernetes 1.35.</p>
<p>There is also a less obvious consequence, <strong>the DNS race</strong>. glibc sends the A and AAAA queries in parallel from the <em>same UDP socket</em>. Both packets need a new conntrack entry, with DNAT to a CoreDNS Pod, at the same moment. One of them loses the race to insert its entry and is dropped, and <code>insert_failed</code> goes up. The resolver waits for its default <strong>5-second timeout</strong> and tries again. What you see is a small percentage of requests that take exactly 5 s (or 10 s).</p>
<p>You can fix it in three ways, and the first is the standard one:</p>
<ul>
<li><strong>NodeLocal DNSCache</strong> puts a DNS cache on every node. Pods reach it without DNAT, and it talks TCP to its upstream.</li>
<li><code>options single-request-reopen</code> (or <code>use-vc</code>) in the Pod's <code>dnsConfig</code> avoids the parallel queries. It works with glibc only, and Alpine/musl ignores it.</li>
<li>Lowering <code>ndots</code> (default 5) cuts the number of queries per lookup, and with it the number of chances to lose.</li>
</ul>
<blockquote>💡 Real world: "p99 latency spikes to exactly 5.0 s" in Kubernetes is the DNS conntrack race until proven otherwise. Check <code>conntrack -S | grep -o 'insert_failed=[0-9]*'</code> on the node.</blockquote>
<p>Now go back to the node that couldn't open new connections. You have a short list of places to look: the port metrics of the NAT gateway, then the conntrack count against its maximum, then <code>insert_failed</code>. In all three cases the long-term fix is the same: reuse connections, and there will be less to remember.</p>
<p>How to reuse them, and what each idle timeout does to them, is in <a href="#/lesson/net-tcp-deep">TCP in depth</a>. If the Service side interests you more, continue with <a href="#/lesson/k8s-services">Kubernetes Services</a>.</p>`,
        he: `<p>ClusterIP הוא לא הכתובת של אף מכונה. במצב iptables, kube-proxy מממש כל אחד כזה כשרשרת של חוקי DNAT עם בחירה אקראית. הנה Service עם שלושה Pods:</p>
<pre>$ iptables -t nat -L KUBE-SVC-XPGD46QRK7WJZT7O -n
target                     prot  source     destination
KUBE-SEP-AB12...  all  --  0.0.0.0/0  0.0.0.0/0  statistic mode random probability 0.33333
KUBE-SEP-CD34...  all  --  0.0.0.0/0  0.0.0.0/0  statistic mode random probability 0.50000
KUBE-SEP-EF56...  all  --  0.0.0.0/0  0.0.0.0/0
$ iptables -t nat -L KUBE-SEP-AB12... -n
DNAT  tcp  --  0.0.0.0/0  0.0.0.0/0  tcp to:10.244.7.9:8443</pre>
<p>קרא את ההסתברויות מלמעלה. ה-Pod הראשון נבחר בסיכוי של שליש. אם לא, השני מקבל חצי ממה שנשאר, והשלישי את כל השאר, כך שלכל Pod יש סיכוי שווה. </p>
<p>יש לזה שלוש השלכות. ה-backend נבחר פעם אחת לכל <strong>חיבור</strong>, ולכן חיבורי gRPC/HTTP2 ארוכים נדבקים ל-Pod אחד. כל flow ל-Service תופס רשומה ב-conntrack. והערכת חוקי iptables היא O(n) במספר ה-Services, ולכן clusters גדולים עוברים למצב nftables או ל-dataplane של eBPF (Cilium). IPVS היה התשובה הישנה יותר, והוא deprecated מ-Kubernetes 1.35.</p>
<p>יש גם השלכה פחות ברורה, <strong>ה-race של DNS</strong>. glibc שולח את שאילתות ה-A וה-AAAA במקביל מ<em>אותו UDP socket</em>. שני ה-packets צריכים רשומת conntrack חדשה, עם DNAT ל-Pod של CoreDNS, באותו רגע. אחד מהם מפסיד במרוץ על הכנסת הרשומה ונזרק, ו-<code>insert_failed</code> עולה. ה-resolver מחכה את ה-<strong>timeout של 5 שניות</strong>, ברירת המחדל שלו, ומנסה שוב. מה שאתה רואה הוא אחוז קטן מה-requests שלוקח בדיוק 5 שניות (או 10).</p>
<p>אפשר לתקן את זה בשלוש דרכים, והראשונה היא הסטנדרטית:</p>
<ul>
<li><strong>NodeLocal DNSCache</strong> שם cache של DNS על כל node. ה-Pods מגיעים אליו בלי DNAT, והוא מדבר TCP עם ה-upstream שלו.</li>
<li><code>options single-request-reopen</code> (או <code>use-vc</code>) ב-<code>dnsConfig</code> של ה-Pod נמנע מהשאילתות המקבילות. זה עובד רק עם glibc, ו-Alpine/musl מתעלם מזה.</li>
<li>הורדה של <code>ndots</code> (ברירת מחדל 5) מצמצמת את מספר השאילתות לכל lookup, ואיתו את מספר ההזדמנויות להפסיד.</li>
</ul>
<blockquote>💡 מהשטח: "ה-p99 latency קופץ לבדיוק 5.0 שניות" ב-Kubernetes זה ה-race של conntrack ב-DNS עד שיוכח אחרת. בודקים עם <code>conntrack -S | grep -o 'insert_failed=[0-9]*'</code> על ה-node.</blockquote>
<p>עכשיו חזור אל ה-node שלא הצליח לפתוח חיבורים חדשים. יש לך רשימה קצרה של מקומות לבדוק: metrics של ports ב-NAT gateway, אחר כך ספירת ה-conntrack מול המקסימום, ואז <code>insert_failed</code>. בשלושת המקרים התיקון לטווח הארוך זהה: השתמש שוב בחיבורים, ויהיה פחות מה לזכור.</p>
<p>איך עושים את זה, ומה כל idle timeout עושה לחיבורים כאלה, תמצא בשיעור על <a href="#/lesson/net-tcp-deep">TCP לעומק</a>. אם הצד של ה-Service מעניין אותך יותר, המשך אל <a href="#/lesson/k8s-services">Services ב-Kubernetes</a>.</p>`
      }
    }
  ],
  diagram: `Pod 10.244.3.17:40112  --->  dst 10.96.0.10:443 (ClusterIP)
        |
   [PREROUTING / OUTPUT: KUBE-SERVICES -> KUBE-SVC -> KUBE-SEP]  DNAT -> 10.244.7.9:8443
        |                       conntrack entry created (both tuples)
        v
   leaving node to the Internet?  [POSTROUTING: MASQUERADE]  src -> node IP
        |
   VPC NAT Gateway  SNAT src -> 52.x.x.x:port   (~55-64k ports per dest IP:port)
        v
   api.partner.com:443`,
  handsOn: [
    { cmd: "cat /proc/sys/net/netfilter/nf_conntrack_count /proc/sys/net/netfilter/nf_conntrack_max", what: { en: "Current entries vs the limit. Above ~80% you're one traffic spike away from 'table full'.", he: "רשומות נוכחיות מול הגבול. מעל כ-80% אתה במרחק spike אחד מ-'table full'." } },
    { cmd: "sudo conntrack -S", what: { en: "Per-CPU stats: drop/early_drop mean the table overflowed, insert_failed points to the UDP/DNS race.", he: "סטטיסטיקות לכל CPU: drop/early_drop אומר שהטבלה עלתה על גדותיה, insert_failed מצביע על ה-race של UDP/DNS." } },
    { cmd: "sudo conntrack -L -o extended 2>/dev/null | awk '{print $3, $7}' | sort | uniq -c | sort -rn | head", what: { en: "Rough breakdown of entries by protocol and destination - find who is filling the table.", he: "פילוח גס של הרשומות לפי פרוטוקול ויעד - למצוא מי ממלא את הטבלה." } },
    { cmd: "sudo iptables -t nat -L KUBE-SERVICES -n | grep my-service", what: { en: "Find the DNAT chain kube-proxy built for a Service, then follow KUBE-SVC-* to the KUBE-SEP-* endpoints.", he: "למצוא את שרשרת ה-DNAT ש-kube-proxy בנה ל-Service, ואז לעקוב אחרי KUBE-SVC-* עד ל-endpoints ב-KUBE-SEP-*." } },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/NATGateway --metric-name ErrorPortAllocation --dimensions Name=NatGatewayId,Value=$NAT_ID --start-time 2026-11-13T00:00:00Z --end-time 2026-11-14T00:00:00Z --period 300 --statistics Sum", what: { en: "Non-zero means the NAT Gateway couldn't allocate a source port: you hit the per-destination limit.", he: "ערך שונה מאפס אומר שה-NAT Gateway לא הצליח להקצות source port: הגעת לגבול לכל יעד." } }
  ],
  mnemonic: {
    en: "\"SNAT leaves, DNAT arrives, conntrack remembers - and memory is finite.\" Plus: \"64k ports per destination, not per NAT.\"",
    he: "\"SNAT יוצא, DNAT נכנס, conntrack זוכר - והזיכרון סופי.\" ועוד: \"64 אלף ports לכל יעד, לא לכל NAT.\""
  },
  pitfalls: [
    { en: "Raising nf_conntrack_max without finding the client that opens a connection per request - you just move the cliff.", he: "להעלות את nf_conntrack_max בלי למצוא את ה-client שפותח חיבור לכל request - רק מזיזים את הצוק." },
    { en: "Sending all egress to one third-party endpoint through a single NAT IP and hitting the per-destination port limit; add NAT IPs or use PrivateLink.", he: "לשלוח את כל ה-egress ל-endpoint אחד של צד שלישי דרך IP אחד של NAT ולהגיע לגבול ה-ports לכל יעד; מוסיפים IPs ל-NAT או משתמשים ב-PrivateLink." },
    { en: "Blaming CoreDNS for exact 5-second delays when it's the conntrack insert race - deploy NodeLocal DNSCache.", he: "להאשים את CoreDNS בעיכובים של בדיוק 5 שניות כשזה ה-race של ה-insert ב-conntrack - פורסים NodeLocal DNSCache." },
    { en: "Expecting a Service to load-balance requests on a long-lived HTTP/2 or gRPC connection - DNAT picks a backend once per connection.", he: "לצפות ש-Service יעשה load balancing ל-requests על חיבור HTTP/2 או gRPC ארוך - DNAT בוחר backend פעם אחת לכל חיבור." }
  ],
  interview: [
    {
      q: { en: "Pods on one node get intermittent connection timeouts; other nodes are fine. What do you check?", he: "Pods על node אחד מקבלים connection timeouts לסירוגין; שאר ה-nodes תקינים. מה אתה בודק?" },
      a: { en: "dmesg for 'nf_conntrack: table full, dropping packet', nf_conntrack_count vs nf_conntrack_max, and conntrack -S drop counters. If full, find the top talkers (conntrack -L grouped by destination), fix the client churn (pooling, keep-alive), and as mitigation raise nf_conntrack_max and lower stale timeouts. Also check ephemeral port exhaustion (ss -s) and per-node NAT port limits on GKE.", he: "dmesg בחיפוש 'nf_conntrack: table full, dropping packet', את nf_conntrack_count מול nf_conntrack_max, ואת counters ה-drop ב-conntrack -S. אם מלא, מוצאים את מי שמדבר הכי הרבה (conntrack -L מקובץ לפי יעד), מתקנים את ה-churn של ה-client (pooling, keep-alive), וכ-mitigation מעלים את nf_conntrack_max ומורידים timeouts מיושנים. בודקים גם ephemeral port exhaustion (ss -s) וגבולות ports לכל node ב-NAT של GKE." }
    },
    {
      q: { en: "How many concurrent connections can a single NAT IP support?", he: "כמה חיבורים במקביל יכול IP אחד של NAT לתמוך?" },
      a: { en: "It depends on destinations. Because uniqueness is the 5-tuple, the limit is ~64k (AWS: 55k) per destination IP:port:protocol, not per NAT. Traffic spread over many destinations can scale to millions; traffic concentrated on one endpoint exhausts ports quickly. Fixes: more NAT IPs, connection reuse, private endpoints for that destination.", he: "תלוי ביעדים. כיוון שהייחודיות היא לפי ה-5-tuple, הגבול הוא כ-64 אלף (ב-AWS 55 אלף) לכל IP:port:protocol של יעד, לא לכל NAT. תעבורה שמפוזרת על הרבה יעדים יכולה להגיע למיליונים; תעבורה שמרוכזת ב-endpoint אחד גומרת את ה-ports מהר. תיקונים: עוד IPs ל-NAT, שימוש חוזר בחיבורים, private endpoints ליעד הזה." }
    }
  ],
  quiz: [
    {
      q: { en: "dmesg shows 'nf_conntrack: table full, dropping packet'. What happens to traffic on that host?", he: "ה-dmesg מראה 'nf_conntrack: table full, dropping packet'. מה קורה לתעבורה על ה-host הזה?" },
      options: [
        { en: "All existing connections are reset", he: "כל החיבורים הקיימים מתאפסים" },
        { en: "New flows are dropped; existing tracked flows keep working", he: "flows חדשים נזרקים; flows קיימים שכבר נרשמו ממשיכים לעבוד" },
        { en: "Only UDP is affected", he: "רק UDP מושפע" },
        { en: "The kernel automatically doubles the table", he: "ה-kernel מכפיל את הטבלה אוטומטית" }
      ],
      answer: 1,
      explain: { en: "Without a free slot the kernel can't track a new flow, so its first packet is dropped. Clients see intermittent connect timeouts. Existing entries are unaffected.", he: "בלי מקום פנוי ה-kernel לא יכול לרשום flow חדש, אז ה-packet הראשון שלו נזרק. ה-clients רואים connect timeouts לסירוגין. רשומות קיימות לא מושפעות." }
    },
    {
      q: { en: "Which NAT type does kube-proxy (iptables mode) use to send ClusterIP traffic to a Pod?", he: "באיזה סוג NAT משתמש kube-proxy (במצב iptables) כדי לשלוח תעבורת ClusterIP ל-Pod?" },
      options: [
        { en: "DNAT", he: "DNAT" },
        { en: "SNAT", he: "SNAT" },
        { en: "Masquerade only", he: "רק Masquerade" },
        { en: "No NAT - it's pure routing", he: "בלי NAT - זה routing נקי" }
      ],
      answer: 0,
      explain: { en: "The ClusterIP is virtual; KUBE-SEP chains DNAT the destination to a Pod IP:port. SNAT/masquerade is added only in some cases (e.g. traffic from outside the cluster or hairpin).", he: "ה-ClusterIP וירטואלי; שרשראות KUBE-SEP עושות DNAT ליעד ל-IP:port של Pod. SNAT/masquerade מתווסף רק במקרים מסוימים (למשל תעבורה מחוץ ל-cluster או hairpin)." }
    },
    {
      q: { en: "A small fraction of requests in your cluster take exactly 5 seconds, and conntrack -S shows insert_failed increasing. Best fix?", he: "אחוז קטן מה-requests ב-cluster לוקח בדיוק 5 שניות, ו-conntrack -S מראה ש-insert_failed עולה. מה התיקון הכי טוב?" },
      options: [
        { en: "Add more CoreDNS replicas", he: "להוסיף עוד replicas ל-CoreDNS" },
        { en: "Increase nf_conntrack_max", he: "להגדיל את nf_conntrack_max" },
        { en: "Deploy NodeLocal DNSCache", he: "לפרוס NodeLocal DNSCache" },
        { en: "Switch the CNI to host networking", he: "להעביר את ה-CNI ל-host networking" }
      ],
      answer: 2,
      explain: { en: "It's the conntrack race between parallel A/AAAA UDP queries DNATed to CoreDNS. NodeLocal DNSCache avoids the DNAT path and uses TCP upstream. More replicas or a bigger table don't stop the race.", he: "זה ה-race ב-conntrack בין שאילתות UDP מקבילות של A/AAAA שעוברות DNAT ל-CoreDNS. NodeLocal DNSCache עוקף את מסלול ה-DNAT ומשתמש ב-TCP מול ה-upstream. עוד replicas או טבלה גדולה יותר לא עוצרים את ה-race." }
    },
    {
      q: { en: "AWS NAT Gateway reports ErrorPortAllocation while all traffic goes to one partner API IP. What helps most?", he: "AWS NAT Gateway מדווח על ErrorPortAllocation כשכל התעבורה הולכת ל-IP אחד של API של שותף. מה הכי עוזר?" },
      options: [
        { en: "A bigger instance type for the NAT Gateway", he: "instance type גדול יותר ל-NAT Gateway" },
        { en: "Moving the app to a public subnet without changes", he: "להעביר את האפליקציה ל-subnet ציבורי בלי שינויים" },
        { en: "Lowering the TCP keepalive", he: "להוריד את ה-TCP keepalive" },
        { en: "Connection reuse in the client plus extra secondary IPs on the NAT Gateway", he: "שימוש חוזר בחיבורים ב-client ועוד secondary IPs ל-NAT Gateway" }
      ],
      answer: 3,
      explain: { en: "The limit is ~55k concurrent connections per destination per NAT IP. Fewer new connections and more NAT IPs both raise the ceiling. NAT Gateway has no instance size.", he: "הגבול הוא כ-55 אלף חיבורים במקביל לכל יעד לכל IP של NAT. פחות חיבורים חדשים ויותר IPs ל-NAT מעלים את התקרה. ל-NAT Gateway אין גודל instance." }
    }
  ],
  playground: "firewall",
  related: ["net-vpc", "net-firewalls", "k8s-services", "net-dns", "net-tcp-deep"]
});

/* ----------------------------------------------------------- BGP & anycast */
window.INFRA.lessons.push({
  id: "net-bgp-anycast",
  track: "networking",
  order: 22,
  icon: "🗺️",
  level: 3,
  minutes: 17,
  title: { en: "BGP & Anycast: how the Internet decides where packets go", he: "BGP ו-Anycast: איך האינטרנט מחליט לאן packets הולכים" },
  tldr: {
    en: "BGP is the trust-based protocol through which ~75,000 autonomous networks tell each other 'I can reach these prefixes'; the most specific prefix wins, then the shortest AS path, and a single wrong announcement can take down or hijack a global service.",
    he: "BGP הוא הפרוטוקול מבוסס האמון שדרכו כ-75,000 רשתות אוטונומיות אומרות זו לזו 'אני יכול להגיע ל-prefixes האלה'; ה-prefix הכי ספציפי מנצח, אחריו ה-AS path הכי קצר, והכרזה שגויה אחת יכולה להפיל או לחטוף שירות גלובלי."
  },
  intro: {
    en: `<p>On 4 October 2021 Facebook disappeared. Its servers were running and its data centers had power, but nobody on the Internet could find a path to its DNS servers. For about six hours even its own engineers struggled to get in, because their badges and tools depended on the same network.</p>
<p>What vanished was a handful of <strong>BGP</strong> announcements. In this lesson we'll see how networks tell each other what they can reach, how a path is chosen, and how that goes wrong. Then we'll look at the useful side of the same mechanism: one IP address served from hundreds of places, and BGP inside your own cluster.</p>`,
    he: `<p>ב-4 באוקטובר 2021 Facebook נעלמה. השרתים שלה רצו ול-data centers היה חשמל, אבל אף אחד באינטרנט לא מצא מסלול אל שרתי ה-DNS שלה. במשך כשש שעות גם המהנדסים שלה התקשו להיכנס, כי התגים והכלים שלהם היו תלויים באותה רשת.</p>
<p>מה שנעלם היה קומץ הכרזות של <strong>BGP</strong>. בשיעור הזה נראה איך רשתות מספרות זו לזו לאן הן יודעות להגיע, איך נבחר מסלול, ואיך זה משתבש. אחר כך נסתכל על הצד המועיל של אותו מנגנון: כתובת IP אחת שמוגשת ממאות מקומות, ו-BGP בתוך ה-cluster שלך.</p>`
  },
  analogy: {
    en: "BGP is a network of countries passing along signs that say 'to reach Tel Aviv, go through us'. Each country adds its name to the sign before handing it on, so you can see the chain and pick the shortest. Nobody checks the signs at the border - if a small country starts claiming 'Tel Aviv is right here, through us', and its sign is more specific, traffic will happily follow it. Anycast is when many cities legitimately put up the same sign, so everyone drives to the closest one.",
    he: "BGP זו רשת של מדינות שמעבירות הלאה שלטים שאומרים 'כדי להגיע לתל אביב, תעבור דרכנו'. כל מדינה מוסיפה את השם שלה לשלט לפני שהיא מעבירה אותו, כך שרואים את השרשרת ובוחרים את הקצרה. אף אחד לא בודק את השלטים בגבול - אם מדינה קטנה מתחילה לטעון 'תל אביב נמצאת ממש פה, דרכנו', והשלט שלה ספציפי יותר, התנועה תלך אחריה בשמחה. Anycast זה כשהרבה ערים תולות באופן לגיטימי את אותו שלט, וכל אחד נוסע לקרובה אליו."
  },
  sections: [
    {
      h: { en: "How 75,000 networks tell each other what they can reach", he: "איך 75,000 רשתות מספרות זו לזו לאן הן מגיעות" },
      body: {
        en: `<p>The Internet is made of ~75,000 <strong>autonomous systems</strong> (AS). Each is a network under one administrative policy, and each has a number, its ASN. Cloudflare is AS13335, Google is AS15169, and Amazon is AS16509. There are private ASNs too (64512-65534, and 4200000000-4294967294 for 4-byte), which are used internally, like RFC 1918 addresses.</p>
<p>These networks exchange routes with <strong>BGP-4</strong>, which runs over TCP port 179. It doesn't discover peers: somebody configures each neighbor. There are two kinds of sessions:</p>
<ul>
<li><strong>eBGP</strong> runs between different ASes, such as you and your ISP, or two providers at an Internet exchange. Each hop adds its ASN to the start of the <strong>AS_PATH</strong>.</li>
<li><strong>iBGP</strong> runs between routers inside the same AS and distributes the external routes internally. It doesn't modify the AS_PATH, and it needs a full mesh or <strong>route reflectors</strong>.</li>
</ul>
<p>BGP is a <em>path-vector</em> protocol. It advertises reachability ("prefix 203.0.113.0/24, path 3356 13335") together with attributes, and each AS applies its own policy: who it peers with for free, who pays for transit, and what it accepts. The global IPv4 table holds around 1 million prefixes, and IPv6 over 200k.</p>
<p>This is what one of those million entries looks like on a router. Look at the two paths, and at which one is marked best:</p>
<pre>router# show ip bgp 1.1.1.0/24
BGP routing table entry for 1.1.1.0/24
Paths: (2 available, best #1)
  6939 13335
    206.81.80.40 from 206.81.80.40 (216.218.252.1)
      Origin IGP, localpref 100, valid, external, best
  3356 13335
    4.68.62.1 from 4.68.62.1 (4.69.184.193)
      Origin IGP, localpref 100, valid, external</pre>
<p>Both paths end at 13335, so both lead to Cloudflare, one through AS 6939 and one through AS 3356. They have the same length and the same <code>localpref</code>. So how did the router pick the first?</p>`,
        he: `<p>האינטרנט בנוי מכ-75,000 <strong>autonomous systems</strong> (AS). כל אחת היא רשת תחת מדיניות ניהולית אחת, ולכל אחת יש מספר, ה-ASN שלה. Cloudflare היא AS13335, Google היא AS15169 ו-Amazon היא AS16509. יש גם ASNs פרטיים (64512-65534, ו-4200000000-4294967294 ב-4 בייט), שמשמשים בפנים, כמו כתובות RFC 1918.</p>
<p>הרשתות האלה מחליפות routes באמצעות <strong>BGP-4</strong>, שרץ על TCP port 179. הוא לא מגלה peers לבד: מישהו מגדיר כל שכן ידנית. יש שני סוגים של sessions:</p>
<ul>
<li>ה-<strong>eBGP</strong> רץ בין ASes שונים, למשל בינך לבין ה-ISP שלך, או בין שני ספקים ב-Internet exchange. כל hop מוסיף את ה-ASN שלו בתחילת ה-<strong>AS_PATH</strong>.</li>
<li>ה-<strong>iBGP</strong> רץ בין routers בתוך אותו AS ומפיץ בפנים את ה-routes החיצוניים. הוא לא משנה את ה-AS_PATH, והוא צריך full mesh או <strong>route reflectors</strong>.</li>
</ul>
<p>BGP הוא פרוטוקול <em>path-vector</em>. הוא מכריז על נגישות ("prefix 203.0.113.0/24, path 3356 13335") יחד עם attributes, וכל AS מפעיל מדיניות משלו: עם מי הוא עושה peering בחינם, מי משלם על transit, ומה הוא מוכן לקבל. בטבלת ה-IPv4 הגלובלית יש בסביבות מיליון prefixes, וב-IPv6 מעל 200 אלף.</p>
<p>ככה נראית אחת ממיליון הרשומות האלה על router. הסתכל על שני המסלולים, ועל זה שמסומן כ-best:</p>
<pre>router# show ip bgp 1.1.1.0/24
BGP routing table entry for 1.1.1.0/24
Paths: (2 available, best #1)
  6939 13335
    206.81.80.40 from 206.81.80.40 (216.218.252.1)
      Origin IGP, localpref 100, valid, external, best
  3356 13335
    4.68.62.1 from 4.68.62.1 (4.69.184.193)
      Origin IGP, localpref 100, valid, external</pre>
<p>שני המסלולים מסתיימים ב-13335, כלומר שניהם מובילים ל-Cloudflare, אחד דרך AS 6939 ואחד דרך AS 3356. האורך שלהם זהה וגם ה-<code>localpref</code>. אז איך ה-router בחר בראשון?</p>`
      }
    },
    {
      h: { en: "How a path is chosen: longest prefix first", he: "איך נבחר מסלול: קודם ה-prefix הארוך" },
      body: {
        en: `<p>Two different mechanisms decide, in this order:</p>
<ol>
<li><strong>Longest prefix match</strong>, in the forwarding table. A /24 always beats a /22 that covers it, regardless of BGP attributes. This is the property every hijack abuses.</li>
<li><strong>BGP best-path selection</strong>, among routes for the <em>same</em> prefix. The simplified order is: highest <strong>LOCAL_PREF</strong> (your own policy, e.g. prefer customers over peers over transit) → <strong>shortest AS_PATH</strong> → lowest origin type → lowest <strong>MED</strong> (a neighbor's hint for which entry point to use) → eBGP over iBGP → lowest IGP cost to the next hop → tie-breakers (router ID).</li>
</ol>
<p>In our example everything was equal down to the end of the list, so a tie-breaker decided. In real life you want to influence the choice, and there are three tools for it. <strong>AS-path prepending</strong> repeats your ASN, so that a path looks longer and less attractive. Announcing <strong>more-specific prefixes</strong> pulls traffic to one link. And <strong>communities</strong> are tags like <code>65000:100</code> that ask a provider to lower the preference or not to export the route.</p>
<p>There is a limit to how specific you can be. The Internet generally filters anything longer than <strong>/24 for IPv4 and /48 for IPv6</strong>, so you can't announce a single /32 to the world.</p>
<blockquote>💡 Real world: Direct Connect uses the same logic. If you advertise the same on-prem prefix over Direct Connect and a VPN, AWS prefers Direct Connect; to steer between two DX links you use longer prefixes, AS-path prepending or local-preference communities that AWS documents.</blockquote>
<p>All of these rules compare what the neighbors said. None of them checks whether it's true.</p>`,
        he: `<p>שני מנגנונים שונים מחליטים, בסדר הזה:</p>
<ol>
<li><strong>Longest prefix match</strong>, בטבלת ה-forwarding. /24 תמיד מנצח /22 שמכסה אותו, בלי קשר ל-attributes של BGP. זו התכונה שכל hijack מנצל.</li>
<li><strong>בחירת best-path ב-BGP</strong>, בין routes ל<em>אותו</em> prefix. הסדר המפושט: <strong>LOCAL_PREF</strong> הכי גבוה (המדיניות שלך, למשל להעדיף לקוחות על פני peers ועל פני transit) ← <strong>AS_PATH הכי קצר</strong> ← origin type הכי נמוך ← <strong>MED</strong> הכי נמוך (רמז מהשכן באיזו נקודת כניסה להשתמש) ← eBGP לפני iBGP ← עלות IGP נמוכה ל-next hop ← שוברי שוויון (router ID).</li>
</ol>
<p>בדוגמה שלנו הכול היה שווה עד סוף הרשימה, ולכן שובר שוויון הכריע. בחיים האמיתיים תרצה להשפיע על הבחירה, ויש לזה שלושה כלים. <strong>AS-path prepending</strong> חוזר על ה-ASN שלך, כדי שהמסלול ייראה ארוך ופחות אטרקטיבי. הכרזה על <strong>prefixes ספציפיים יותר</strong> מושכת תעבורה לקו אחד. ו-<strong>communities</strong> הן תגיות כמו <code>65000:100</code>, שמבקשות מהספק להוריד את ההעדפה או לא להפיץ את ה-route הלאה.</p>
<p>יש גבול לכמה ספציפי אפשר להיות. האינטרנט בדרך כלל מסנן כל מה שארוך מ-<strong>/24 ב-IPv4 ו-/48 ב-IPv6</strong>, ולכן אי אפשר להכריז על /32 בודד לעולם.</p>
<blockquote>💡 מהשטח: Direct Connect עובד באותו היגיון. אם מכריזים על אותו prefix של on-prem גם ב-Direct Connect וגם ב-VPN, AWS מעדיף את Direct Connect. כדי לנווט בין שני קווי DX משתמשים ב-prefixes ארוכים יותר, ב-AS-path prepending או ב-communities של local-preference, לפי התיעוד של AWS.</blockquote>
<p>כל החוקים האלה משווים בין מה שהשכנים אמרו. אף אחד מהם לא בודק אם זה נכון.</p>`
      }
    },
    {
      h: { en: "When the neighbors are wrong: leaks, hijacks and Facebook", he: "כשהשכנים טועים: leaks, hijacks ו-Facebook" },
      body: {
        en: `<p>BGP trusts what neighbors say, and three famous failures show what that means.</p>
<p><strong>Pakistan Telecom and YouTube (2008).</strong> To block YouTube inside the country, PT announced 208.65.153.0/24, which is more specific than YouTube's /22. An upstream provider leaked it globally, and longest prefix match did the rest: most of the Internet sent its YouTube traffic to Pakistan for ~2 hours.</p>
<p><strong>The Verizon / Cloudflare route leak (2019).</strong> A BGP optimizer at a small ISP generated more-specific routes. They leaked to a customer, and from the customer to Verizon, which accepted them without filters. Large parts of Cloudflare and AWS traffic were funneled through a tiny network.</p>
<p><strong>Facebook (4 Oct 2021).</strong> A maintenance command accidentally disconnected Facebook's backbone. Its DNS servers were built to withdraw their BGP routes when they can't reach the data centers, and they did exactly that. Nobody attacked, and no rule was broken. A safety mechanism worked everywhere at once, and the outage lasted ~6 hours.</p>
<p>The main defense against the first two is <strong>RPKI</strong>. Prefix owners publish signed <strong>ROAs</strong> ("AS13335 may originate 1.1.1.0/24, max length /24"), and networks that do <strong>Route Origin Validation</strong> drop announcements that are <em>RPKI-invalid</em>. This stops origin hijacks and, thanks to the max length, accidental more-specifics. It doesn't stop a forged path with the right origin, which is what ASPA and BGPsec aim at. Most large transit providers and clouds now drop invalids.</p>
<blockquote>⚠️ Production tip: if your company owns IP space, create ROAs for it at your RIR (RIPE NCC for Israel) and keep max length tight. Check your prefixes at a public RPKI validator before every network change.</blockquote>
<p>Notice one detail in the Facebook story: the same DNS address was announced from many sites. Usually that's a strength.</p>`,
        he: `<p>BGP סומך על מה שהשכנים אומרים, ושלושה כשלונות מפורסמים מראים מה המשמעות.</p>
<p><strong>Pakistan Telecom ו-YouTube (2008).</strong> כדי לחסום את YouTube בתוך המדינה, PT הכריזו על 208.65.153.0/24, שהוא ספציפי יותר מה-/22 של YouTube. ספק upstream הדליף את זה לכל העולם, ואת השאר עשה ה-longest prefix match: רוב האינטרנט שלח את תעבורת ה-YouTube שלו לפקיסטן במשך כשעתיים.</p>
<p><strong>ה-route leak של Verizon ו-Cloudflare (2019).</strong> BGP optimizer אצל ISP קטן ייצר routes ספציפיים יותר. הם דלפו ללקוח, ומהלקוח ל-Verizon, שקיבלה אותם בלי filters. חלקים גדולים מהתעבורה של Cloudflare ו-AWS עברו דרך רשת קטנטנה.</p>
<p><strong>Facebook (4 באוקטובר 2021).</strong> פקודת תחזוקה ניתקה בטעות את ה-backbone של Facebook. שרתי ה-DNS שלה נבנו כך שיבטלו את ה-routes שלהם ב-BGP כשהם לא מגיעים ל-data centers, ועשו בדיוק את זה. אף אחד לא תקף, ושום חוק לא הופר. מנגנון בטיחות עבד בכל המקומות בבת אחת, וה-outage נמשך כ-6 שעות.</p>
<p>ההגנה העיקרית מפני שני הראשונים היא <strong>RPKI</strong>. בעלי prefixes מפרסמים <strong>ROAs</strong> חתומים ("AS13335 רשאי להכריז על 1.1.1.0/24, max length /24"), ורשתות שעושות <strong>Route Origin Validation</strong> זורקות הכרזות שהן <em>RPKI-invalid</em>. זה עוצר origin hijacks, ובזכות ה-max length גם prefixes ספציפיים מדי שהוכרזו בטעות. זה לא עוצר path מזויף עם ה-origin הנכון, ולזה מכוונים ASPA ו-BGPsec. רוב ספקי ה-transit הגדולים והעננים כבר זורקים הכרזות כאלה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם לחברה שלך יש מרחב IP משלה, צור לו ROAs ב-RIR (לישראל זה RIPE NCC) ושמור על max length צמוד. בדוק את ה-prefixes שלך ב-RPKI validator ציבורי לפני כל שינוי רשת.</blockquote>
<p>שים לב לפרט אחד בסיפור של Facebook: אותה כתובת DNS הוכרזה מהרבה אתרים. בדרך כלל זה דווקא יתרון.</p>`
      }
    },
    {
      h: { en: "Anycast: one IP, hundreds of places", he: "Anycast: IP אחד, מאות מקומות" },
      body: {
        en: `<p><strong>Anycast</strong> means announcing the same prefix via BGP from many locations. Each user's ISP picks the "closest" announcement by the rules we just saw (shortest AS path, local policy), and that usually correlates with geography. It's used in three ways:</p>
<ul>
<li><strong>DNS</strong>: 1.1.1.1 (Cloudflare, 300+ cities), 8.8.8.8, and the 13 root server "letters", which are served by 1,500+ anycast instances. A DDoS gets spread over every site instead of hitting one.</li>
<li><strong>CDNs and edge</strong>: Cloudflare, Fastly and AWS Global Accelerator put all their edge IPs on anycast. GCP's global HTTP(S) Load Balancer gives you one anycast IP worldwide.</li>
<li><strong>Failover</strong>: a site that fails its health checks withdraws its route, and within seconds to minutes the traffic converges to the next site. There is no DNS TTL to wait for.</li>
</ul>
<p>You may ask how TCP survives this, since a connection must stay on one server. Routes are stable for minutes to hours, so a flow normally stays on one site. A route change in the middle can reset long connections. That's why anycast shines for short DNS/HTTP exchanges, and why providers keep their routes stable and use ECMP with consistent hashing inside a site.</p>
<blockquote>💡 Real world: "closest by BGP" isn't always closest by latency. An Israeli ISP might peer with a provider only in Frankfurt, so 1.1.1.1 answers from Frankfurt even though there's a Tel Aviv PoP. <code>dig @1.1.1.1 id.server CH TXT</code> shows which site answered.</blockquote>
<p>Everything so far happened between companies. You're more likely to meet BGP closer to home.</p>`,
        he: `<p>המשמעות של <strong>anycast</strong> היא להכריז על אותו prefix ב-BGP מהרבה מקומות. ה-ISP של כל משתמש בוחר את ההכרזה ה"קרובה" לפי החוקים שראינו (AS path הכי קצר, מדיניות מקומית), וזה בדרך כלל מתאים לגיאוגרפיה. משתמשים בזה בשלוש דרכים:</p>
<ul>
<li><strong>DNS</strong>: 1.1.1.1 (Cloudflare, מעל 300 ערים), 8.8.8.8, ו-13 ה"אותיות" של ה-root servers, שמוגשות על ידי מעל 1,500 instances של anycast. DDoS מתפזר על כל האתרים במקום להכות באחד.</li>
<li><strong>CDNs ו-edge</strong>: Cloudflare, Fastly ו-AWS Global Accelerator שמים את כל ה-IPs של ה-edge על anycast. ה-HTTP(S) Load Balancer הגלובלי של GCP נותן IP anycast אחד לכל העולם.</li>
<li><strong>Failover</strong>: אתר שנכשל ב-health checks מבטל את ה-route שלו, ותוך שניות עד דקות התעבורה מתכנסת לאתר הבא. אין TTL של DNS לחכות לו.</li>
</ul>
<p>אולי תשאל איך TCP שורד את זה, הרי חיבור חייב להישאר על שרת אחד. ה-routes יציבים לדקות עד שעות, ולכן flow נשאר בדרך כלל על אתר אחד. שינוי route באמצע יכול לאפס חיבורים ארוכים. בגלל זה anycast מצטיין בהחלפות קצרות של DNS/HTTP, והספקים שומרים על routes יציבים ומשתמשים ב-ECMP עם consistent hashing בתוך האתר.</p>
<blockquote>💡 מהשטח: "הכי קרוב לפי BGP" זה לא תמיד הכי קרוב לפי latency. ISP ישראלי יכול לעשות peering עם ספק רק בפרנקפורט, ואז 1.1.1.1 עונה מפרנקפורט למרות שיש PoP בתל אביב. הפקודה <code>dig @1.1.1.1 id.server CH TXT</code> מראה איזה אתר ענה.</blockquote>
<p>כל מה שראינו עד עכשיו קרה בין חברות. סביר יותר שתפגוש את BGP קרוב יותר לבית.</p>`
      }
    },
    {
      h: { en: "BGP in your own data center, cluster and cloud links", he: "BGP ב-data center שלך, ב-cluster ובחיבורים לענן" },
      body: {
        en: `<p>BGP is no longer only for ISPs. The same protocol now does quieter jobs inside company networks:</p>
<ul>
<li><strong>Datacenter fabrics</strong>: large leaf-spine (Clos) networks run eBGP on every link, and each rack has its own private ASN (RFC 7938). It's simple, it scales, and there is ECMP everywhere.</li>
<li><strong>Calico</strong>: each node runs BIRD and announces its Pod CIDR via BGP. The default is a full node-to-node mesh. Past ~100 nodes you move to route reflectors, or peer with the top-of-rack switches so that Pod IPs are routable without an overlay.</li>
<li><strong>MetalLB BGP mode / Cilium BGP control plane</strong>: on bare metal, nodes announce <code>LoadBalancer</code> Service IPs to your routers, and ECMP spreads the traffic across nodes. (MetalLB's L2 mode uses ARP instead and sends all traffic to one node.)</li>
<li><strong>Cloud hybrid links</strong>: AWS Direct Connect, Azure ExpressRoute and GCP Interconnect are all eBGP sessions between your router and the cloud. Site-to-site VPNs can use BGP too (dynamic routing), for automatic failover between tunnels.</li>
</ul>
<p>Here is the MetalLB case. The first object defines the neighbor, a top-of-rack switch, and the second says which addresses to announce to it:</p>
<pre># MetalLB BGP mode
apiVersion: metallb.io/v1beta2
kind: BGPPeer
metadata: { name: tor-switch, namespace: metallb-system }
spec:
  myASN: 64512
  peerASN: 64600
  peerAddress: 10.0.0.1
---
apiVersion: metallb.io/v1beta1
kind: BGPAdvertisement
metadata: { name: public-pool, namespace: metallb-system }
spec:
  ipAddressPools: [ public-pool ]</pre>
<p>The two ASNs differ (64512 for the nodes, 64600 for the switch), so this is an eBGP session, exactly like the one between you and an ISP.</p>
<blockquote>⚠️ Production tip: AWS accepts at most 100 prefixes from you on a private Direct Connect virtual interface; exceed it and the BGP session goes down. Summarize routes before advertising.</blockquote>
<p>Facebook's outage is easier to understand now. The servers were fine, but the routes to them were withdrawn, and without a route an address doesn't exist.</p>
<blockquote>💡 What to remember: the most specific prefix always wins, BGP believes its neighbors unless RPKI says otherwise, and anycast turns the same mechanism into global load balancing.</blockquote>
<p>To choose between Direct Connect, VPN and the other links, continue with <a href="#/lesson/net-hybrid-connectivity">connecting networks</a>. For what runs on top of anycast at the edge, see <a href="#/lesson/net-proxies-cdn">proxies and CDNs</a>.</p>`,
        he: `<p>BGP כבר לא שייך רק ל-ISPs. אותו פרוטוקול עושה היום עבודות שקטות יותר בתוך רשתות של חברות:</p>
<ul>
<li><strong>Datacenter fabrics</strong>: רשתות leaf-spine (Clos) גדולות מריצות eBGP על כל קו, ולכל rack יש ASN פרטי משלו (RFC 7938). זה פשוט, scalable, ויש ECMP בכל מקום.</li>
<li><strong>Calico</strong>: כל node מריץ BIRD ומכריז על ה-Pod CIDR שלו ב-BGP. ברירת המחדל היא full mesh בין ה-nodes. מעל כ-100 nodes עוברים ל-route reflectors, או עושים peering עם ה-switches של ה-top-of-rack, כך שה-IPs של ה-Pods ניתנים לניתוב בלי overlay.</li>
<li><strong>MetalLB במצב BGP / ה-BGP control plane של Cilium</strong>: ב-bare metal, ה-nodes מכריזים ל-routers שלך על IPs של Services מסוג <code>LoadBalancer</code>, ו-ECMP מפזר את התעבורה בין ה-nodes. (מצב L2 של MetalLB משתמש ב-ARP ושולח את כל התעבורה ל-node אחד.)</li>
<li><strong>חיבורים היברידיים לענן</strong>: AWS Direct Connect, Azure ExpressRoute ו-GCP Interconnect הם כולם sessions של eBGP בין ה-router שלך לענן. גם site-to-site VPN יכול להשתמש ב-BGP (dynamic routing), כדי לקבל failover אוטומטי בין tunnels.</li>
</ul>
<p>הנה המקרה של MetalLB. האובייקט הראשון מגדיר את השכן, switch מסוג top-of-rack, והשני אומר על אילו כתובות להכריז אליו:</p>
<pre># MetalLB BGP mode
apiVersion: metallb.io/v1beta2
kind: BGPPeer
metadata: { name: tor-switch, namespace: metallb-system }
spec:
  myASN: 64512
  peerASN: 64600
  peerAddress: 10.0.0.1
---
apiVersion: metallb.io/v1beta1
kind: BGPAdvertisement
metadata: { name: public-pool, namespace: metallb-system }
spec:
  ipAddressPools: [ public-pool ]</pre>
<p>שני ה-ASNs שונים (64512 ל-nodes, 64600 ל-switch), ולכן זה session של eBGP, בדיוק כמו זה שבינך לבין ISP.</p>
<blockquote>⚠️ טיפ לפרודקשן: AWS מקבל ממך לכל היותר 100 prefixes על private virtual interface של Direct Connect. אם עוברים את זה, ה-session של BGP נופל. עשה summarization ל-routes לפני שאתה מכריז עליהם.</blockquote>
<p>עכשיו קל יותר להבין את התקלה של Facebook. השרתים היו תקינים, אבל ה-routes אליהם בוטלו, ובלי route כתובת פשוט לא קיימת.</p>
<blockquote>💡 מה לזכור: ה-prefix הכי ספציפי תמיד מנצח, BGP מאמין לשכנים שלו אלא אם RPKI אומר אחרת, ו-anycast הופך את אותו מנגנון לאיזון עומסים גלובלי.</blockquote>
<p>כדי לבחור בין Direct Connect, VPN ושאר החיבורים, המשך אל <a href="#/lesson/net-hybrid-connectivity">חיבור בין רשתות</a>. על מה שרץ מעל anycast ב-edge, קרא את השיעור על <a href="#/lesson/net-proxies-cdn">proxies ו-CDNs</a>.</p>`
      }
    }
  ],
  diagram: `             AS64500 (you)  announces 203.0.113.0/22
                 |  eBGP
       +---------+---------+
   AS3356 (transit)     AS6939 (transit)
   path: 3356 64500     path: 6939 64500
       \\                     /
        +----- AS13335 -----+     picks shortest AS_PATH, local policy
                 |
      HIJACK: AS666 announces 203.0.113.0/24  -> more specific, wins everywhere
              (RPKI ROA says origin 64500 maxLength /22 -> invalid -> dropped)

  Anycast: 1.1.1.0/24 announced from TLV, FRA, AMS, NYC ... -> each ISP routes to "closest"`,
  handsOn: [
    { cmd: "whois -h whois.radb.net -- '-i origin AS13335' | grep -E '^route:' | head", what: { en: "List prefixes registered in the IRR for an AS - what that network claims to originate.", he: "לרשום prefixes שרשומים ב-IRR עבור AS - מה הרשת הזו טוענת שהיא מכריזה." } },
    { cmd: "dig @1.1.1.1 id.server CH TXT +short", what: { en: "Ask an anycast resolver which site answered you (e.g. \"TLV\" or \"FRA\").", he: "לשאול resolver של anycast איזה אתר ענה לך (למשל \"TLV\" או \"FRA\")." } },
    { cmd: "mtr -rwz -c 20 1.1.1.1", what: { en: "Trace with AS numbers (-z) to see which networks your packets cross on the way to an anycast IP.", he: "trace עם מספרי AS (-z) כדי לראות דרך אילו רשתות ה-packets שלך עוברים בדרך ל-IP של anycast." } },
    { cmd: "kubectl exec -n calico-system ds/calico-node -- birdcl show protocols", what: { en: "On a Calico cluster: the BGP sessions each node holds with its peers (Established = healthy).", he: "ב-cluster של Calico: ה-sessions של BGP שכל node מחזיק מול ה-peers שלו (Established = תקין)." } },
    { cmd: "aws directconnect describe-virtual-interfaces --query 'virtualInterfaces[].{name:virtualInterfaceName,state:virtualInterfaceState,bgp:bgpPeers[].bgpStatus}'", what: { en: "Check the BGP status (up/down) on your Direct Connect virtual interfaces.", he: "לבדוק את סטטוס ה-BGP (up/down) על ה-virtual interfaces של Direct Connect." } }
  ],
  mnemonic: {
    en: "\"Longest prefix wins, then shortest path.\" BGP believes every sign it's handed - RPKI is the border guard that checks the signature.",
    he: "\"ה-prefix הארוך מנצח, אחריו המסלול הקצר.\" BGP מאמין לכל שלט שמגישים לו - RPKI הוא שומר הגבול שבודק את החתימה."
  },
  pitfalls: [
    { en: "Assuming AS-path length beats prefix length - a more-specific /24 always wins over your /22, which is exactly how hijacks work.", he: "להניח שאורך ה-AS path גובר על אורך ה-prefix - /24 ספציפי יותר תמיד מנצח את ה-/22 שלך, ובדיוק כך hijacks עובדים." },
    { en: "Making health-check-driven BGP withdrawal depend on the same network it protects (Facebook 2021): when everything fails, every site withdraws at once.", he: "לגרום ל-withdrawal של BGP שמונע על ידי health checks להיות תלוי באותה רשת שהוא מגן עליה (Facebook 2021): כשהכל נופל, כל האתרים מבטלים בבת אחת." },
    { en: "Advertising too many prefixes over Direct Connect (limit 100 on a private VIF) and dropping the session.", he: "להכריז על יותר מדי prefixes ב-Direct Connect (גבול של 100 ב-private VIF) ולהפיל את ה-session." },
    { en: "Owning IP space without RPKI ROAs, or with a loose max length that lets anyone announce your more-specifics as 'valid'.", he: "להחזיק מרחב IP בלי ROAs של RPKI, או עם max length רופף שמאפשר לכל אחד להכריז על more-specifics שלך כ-'valid'." }
  ],
  interview: [
    {
      q: { en: "What happened in the Facebook outage of October 2021, in BGP terms?", he: "מה קרה ב-outage של Facebook באוקטובר 2021, במונחי BGP?" },
      a: { en: "A faulty maintenance command took down the backbone between Facebook's data centers. Their authoritative DNS servers are designed to withdraw their anycast BGP announcements when they lose connectivity to the data centers, so all of them withdrew. The prefixes for the DNS servers disappeared from the global table, facebook.com stopped resolving everywhere, and recovery was slow because internal tools and physical access relied on the same network.", he: "פקודת תחזוקה שגויה הפילה את ה-backbone בין ה-data centers של Facebook. שרתי ה-DNS ה-authoritative שלהם בנויים לבטל את הכרזות ה-anycast שלהם ב-BGP כשהם מאבדים קישוריות ל-data centers, אז כולם ביטלו. ה-prefixes של שרתי ה-DNS נעלמו מהטבלה הגלובלית, facebook.com הפסיק להיות resolvable בכל מקום, וההתאוששות הייתה איטית כי כלים פנימיים וגישה פיזית היו תלויים באותה רשת." }
    },
    {
      q: { en: "Why do CDNs and public DNS resolvers use anycast instead of GeoDNS alone?", he: "למה CDNs ו-resolvers ציבוריים של DNS משתמשים ב-anycast ולא רק ב-GeoDNS?" },
      a: { en: "Anycast routes each user to a nearby site at the network layer without relying on DNS TTLs or resolver location, absorbs DDoS by spreading it across all sites, and fails over by simply withdrawing a route. For a DNS resolver it's the only option - clients configure an IP, not a name.", he: "Anycast מנתב כל משתמש לאתר קרוב בשכבת הרשת בלי לסמוך על TTLs של DNS או על המיקום של ה-resolver, סופג DDoS כי הוא מתפזר על כל האתרים, ועושה failover פשוט על ידי ביטול route. ל-resolver של DNS זו האפשרות היחידה - clients מגדירים IP, לא שם." }
    }
  ],
  quiz: [
    {
      q: { en: "Your network announces 198.51.100.0/22. Another AS announces 198.51.100.0/24. Where does traffic for 198.51.100.10 go?", he: "הרשת שלך מכריזה על 198.51.100.0/22. AS אחר מכריז על 198.51.100.0/24. לאן הולכת תעבורה ל-198.51.100.10?" },
      options: [
        { en: "To you, because you announced first", he: "אליך, כי הכרזת ראשון" },
        { en: "To whichever AS has the shorter AS path", he: "ל-AS עם ה-AS path הקצר יותר" },
        { en: "To the other AS, because the /24 is more specific", he: "ל-AS השני, כי ה-/24 ספציפי יותר" },
        { en: "It is split 50/50", he: "מתחלק 50/50" }
      ],
      answer: 2,
      explain: { en: "Longest prefix match happens before BGP attributes are compared. That's how the 2008 YouTube hijack worked; RPKI with a tight max length would mark the /24 invalid.", he: "Longest prefix match קורה לפני שמשווים attributes של BGP. כך עבד ה-hijack של YouTube ב-2008; RPKI עם max length צמוד היה מסמן את ה-/24 כ-invalid." }
    },
    {
      q: { en: "What does RPKI Route Origin Validation protect against?", he: "מפני מה Route Origin Validation של RPKI מגן?" },
      options: [
        { en: "An AS announcing a prefix it isn't authorized to originate", he: "AS שמכריז על prefix שהוא לא מורשה להכריז עליו" },
        { en: "Any forged AS path", he: "כל AS path מזויף" },
        { en: "DDoS attacks", he: "מתקפות DDoS" },
        { en: "Eavesdropping on BGP sessions", he: "האזנה ל-sessions של BGP" }
      ],
      answer: 0,
      explain: { en: "ROAs bind a prefix (and max length) to an origin ASN. Path forgery with the correct origin needs ASPA/BGPsec; session security is TCP-AO/MD5.", he: "ROAs קושרים prefix (ו-max length) ל-ASN של origin. זיוף path עם ה-origin הנכון דורש ASPA/BGPsec; אבטחת ה-session היא TCP-AO/MD5." }
    },
    {
      q: { en: "Which statement about anycast is true?", he: "איזו טענה על anycast נכונה?" },
      options: [
        { en: "It only works for UDP", he: "זה עובד רק ל-UDP" },
        { en: "It requires a low DNS TTL to fail over", he: "זה דורש TTL נמוך ב-DNS כדי לעשות failover" },
        { en: "Every user always reaches the geographically nearest site", he: "כל משתמש תמיד מגיע לאתר הכי קרוב גיאוגרפית" },
        { en: "The same prefix is announced from many sites and BGP picks one per network path", he: "אותו prefix מוכרז מהרבה אתרים ו-BGP בוחר אחד לכל מסלול רשת" }
      ],
      answer: 3,
      explain: { en: "TCP works because routes are stable. Failover is a BGP withdrawal, not DNS. 'Nearest' is by BGP policy and AS path, which often but not always matches geography.", he: "TCP עובד כי ה-routes יציבים. Failover זה withdrawal של BGP, לא DNS. 'הכי קרוב' נקבע לפי מדיניות BGP ו-AS path, שלרוב אבל לא תמיד מתאימים לגיאוגרפיה." }
    }
  ],
  related: ["net-dns", "net-proxies-cdn", "net-load-balancing", "net-hybrid-connectivity", "net-ip-cidr"]
});

/* --------------------------------------------------- Connecting networks */
window.INFRA.lessons.push({
  id: "net-hybrid-connectivity",
  track: "networking",
  order: 23,
  icon: "🌉",
  level: 2,
  minutes: 18,
  title: { en: "Connecting networks: peering, transit hubs, PrivateLink, VPN and Direct Connect", he: "חיבור רשתות: peering, transit hubs, PrivateLink, VPN ו-Direct Connect" },
  tldr: {
    en: "Pick the connection by the question you're answering: VPC-to-VPC (peering or a transit hub), one service to many consumers (PrivateLink), or cloud-to-on-prem (VPN now, Direct Connect for steady bandwidth) - and plan non-overlapping CIDRs and cross-network DNS before any of it.",
    he: "בוחרים את החיבור לפי השאלה: VPC ל-VPC (peering או transit hub), שירות אחד להרבה צרכנים (PrivateLink), או ענן ל-on-prem (VPN עכשיו, Direct Connect ל-bandwidth קבוע) - ומתכננים CIDRs שלא חופפים ו-DNS בין רשתות לפני כל זה."
  },
  intro: {
    en: `<p>Your company has just bought a smaller one. The request sounds simple: "connect their cloud to ours". You open the two consoles and find that both VPCs use <code>10.0.0.0/16</code>. Their database must be reachable from your billing service, and people in the office need access as well.</p>
<p>That's really three questions: network to network, one service to one consumer, and cloud to office. Each has its own tool, and using the wrong one is expensive to undo. We'll go through them one by one, deal with overlapping addresses and DNS, and finish with a table you can use in a design meeting.</p>`,
    he: `<p>החברה שלך קנתה עכשיו חברה קטנה יותר. הבקשה נשמעת פשוטה: "חבר את הענן שלהם לשלנו". אתה פותח את שני הקונסולים ומגלה ששני ה-VPCs משתמשים ב-<code>10.0.0.0/16</code>. שירות ה-billing שלך צריך להגיע לדאטהבייס שלהם, וגם אנשים במשרד צריכים גישה.</p>
<p>אלה בעצם שלוש שאלות: רשת לרשת, שירות אחד לצרכן אחד, וענן למשרד. לכל אחת יש כלי משלה, ואם בוחרים בכלי הלא נכון יקר לחזור אחורה. נעבור עליהן אחת אחת, נטפל בכתובות חופפות וב-DNS, ונסיים בטבלה שאפשר להביא לישיבת תכנון.</p>`
  },
  analogy: {
    en: "Your VPCs are office buildings. Peering is a private sky-bridge between two buildings - fast, but you can't walk through building B to reach C. A Transit Gateway is a central lobby every building connects to, with a guard deciding who may go where. PrivateLink is a service window cut into your wall: you can buy from the shop next door without entering it. A VPN is an armored van over public roads; Direct Connect is your own private road, which takes weeks to pave.",
    he: "ה-VPCs שלך הם בנייני משרדים. Peering זה גשר פרטי בין שני בניינים - מהיר, אבל אי אפשר לעבור דרך בניין B כדי להגיע ל-C. Transit Gateway זה לובי מרכזי שכל הבניינים מחוברים אליו, עם שומר שמחליט מי הולך לאן. PrivateLink זה אשנב שירות שנפתח בקיר שלך: אפשר לקנות מהחנות השכנה בלי להיכנס אליה. VPN זה רכב משוריין על כבישים ציבוריים; Direct Connect זה כביש פרטי משלך, שלוקח שבועות לסלול."
  },
  sections: [
    {
      h: { en: "Network to network: peering or a hub", he: "רשת לרשת: peering או hub" },
      body: {
        en: `<p>Start with the simplest link. <strong>VPC peering</strong> (AWS, GCP) or <strong>VNet peering</strong> (Azure) routes traffic directly over the provider's backbone. There is no gateway, no bandwidth cap and no hourly fee. You pay only the normal data transfer (on AWS: free inside an AZ, ~$0.01/GB each way across AZs, and inter-region rates across regions).</p>
<p>The catch is that peering is <strong>non-transitive</strong>. A↔B and B↔C does not give you A↔C, and you can't use a peer's NAT gateway, VPN or Direct Connect. To connect N VPCs you need a full mesh of N(N-1)/2 peerings, which for 20 VPCs is 190.</p>
<p>The answer to that is <strong>hub-and-spoke</strong>: every network connects once, to a central router. Each cloud has its own version:</p>
<ul>
<li><strong>AWS Transit Gateway</strong> is a regional router. It costs ~$0.05/hour per attachment + ~$0.02/GB processed, and carries up to 100 Gbps per VPC attachment per AZ. TGWs in different regions peer with each other.</li>
<li><strong>Azure Virtual WAN</strong> is a managed hub. You can also build a hub VNet yourself with Azure Firewall/NVA and user-defined routes.</li>
<li><strong>GCP</strong> often solves it with Shared VPC (one network, many projects). For hub-and-spoke there is Network Connectivity Center.</li>
</ul>
<p>A hub doesn't have to connect everybody to everybody. A TGW can have several route tables, so you can isolate prod from dev while both reach shared services and on-prem. This is the table that dev sees:</p>
<pre># TGW route table for "dev" attachments: can reach shared + on-prem, never prod
10.10.0.0/16   tgw-attach-shared     (propagated)
10.0.0.0/8     tgw-attach-vpn-onprem (static)
# no route to 10.20.0.0/16 (prod) -&gt; dev can't reach prod</pre>
<p>The important line is the one that isn't there. Without a route to prod, dev can't reach it, whatever the security groups say.</p>
<blockquote>💡 Real world: a common pattern puts a central <strong>inspection VPC</strong> (Network Firewall or third-party firewalls) behind the TGW, so all east-west and egress traffic passes one choke point - and one central NAT egress instead of a NAT Gateway in every VPC.</blockquote>
<p>Peering or hub, we've connected whole networks. Our billing service needed one database.</p>`,
        he: `<p>נתחיל בחיבור הפשוט ביותר. <strong>VPC peering</strong> (ב-AWS וב-GCP) או <strong>VNet peering</strong> (ב-Azure) מנתב תעבורה ישירות על ה-backbone של הספק. אין gateway, אין תקרת bandwidth ואין תשלום שעתי. משלמים רק data transfer רגיל (ב-AWS: חינם בתוך AZ, כ-$0.01 ל-GB לכל כיוון בין AZs, ותעריף inter-region בין regions).</p>
<p>המלכודת היא ש-peering <strong>לא טרנזיטיבי</strong>. A↔B ו-B↔C לא נותנים A↔C, ואי אפשר להשתמש ב-NAT gateway, ב-VPN או ב-Direct Connect של ה-peer. כדי לחבר N VPCs צריך full mesh של N(N-1)/2 peerings, וזה אומר 190 חיבורים ל-20 VPCs.</p>
<p>התשובה לזה היא <strong>hub-and-spoke</strong>: כל רשת מתחברת פעם אחת, ל-router מרכזי. לכל ענן יש גרסה משלו:</p>
<ul>
<li><strong>AWS Transit Gateway</strong> הוא router אזורי. הוא עולה כ-$0.05 לשעה לכל attachment ועוד כ-$0.02 ל-GB, ומעביר עד 100 Gbps לכל VPC attachment בכל AZ. TGWs ב-regions שונים עושים peering ביניהם.</li>
<li><strong>Azure Virtual WAN</strong> הוא hub מנוהל. אפשר גם לבנות לבד hub VNet עם Azure Firewall/NVA ו-user-defined routes.</li>
<li>ב-<strong>GCP</strong> פותרים את זה הרבה פעמים עם Shared VPC (רשת אחת, הרבה projects). ל-hub-and-spoke יש Network Connectivity Center.</li>
</ul>
<p>ה-hub לא חייב לחבר את כולם לכולם. ל-TGW יכולות להיות כמה route tables, כך שאפשר לבודד את prod מ-dev כששניהם מגיעים ל-shared services ול-on-prem. זאת הטבלה ש-dev רואה:</p>
<pre># TGW route table for "dev" attachments: can reach shared + on-prem, never prod
10.10.0.0/16   tgw-attach-shared     (propagated)
10.0.0.0/8     tgw-attach-vpn-onprem (static)
# no route to 10.20.0.0/16 (prod) -&gt; dev can't reach prod</pre>
<p>השורה החשובה היא זו שלא נמצאת שם. בלי route אל prod, אין ל-dev דרך להגיע אליו, לא משנה מה כתוב ב-security groups.</p>
<blockquote>💡 מהשטח: דפוס נפוץ הוא לשים <strong>inspection VPC</strong> מרכזי (Network Firewall או firewalls של צד שלישי) מאחורי ה-TGW, כך שכל תעבורת ה-east-west וה-egress עוברת בנקודת חנק אחת. באותה הזדמנות מקבלים egress מרכזי אחד דרך NAT, במקום NAT Gateway בכל VPC.</blockquote>
<p>עם peering או עם hub, חיברנו רשתות שלמות. שירות ה-billing שלנו היה צריך דאטהבייס אחד.</p>`
      }
    },
    {
      h: { en: "One service, not a whole network: PrivateLink", he: "שירות אחד, לא רשת שלמה: PrivateLink" },
      body: {
        en: `<p>Peering and TGW connect <em>networks</em>: everything can potentially reach everything, and CIDRs must not overlap. Three products connect a <em>consumer to one service</em> instead: <strong>PrivateLink</strong> (AWS), <strong>Private Endpoint / Private Link Service</strong> (Azure) and <strong>Private Service Connect</strong> (GCP). This is how it works on AWS:</p>
<ol>
<li>The provider puts the service behind an NLB and publishes an endpoint service.</li>
<li>The consumer creates an interface endpoint. It's an ENI with an IP <strong>from the consumer's own subnet</strong>.</li>
<li>The consumer connects to that local IP, and the provider's service answers.</li>
</ol>
<p>Traffic is one-way, in the sense that only the consumer initiates, and it never touches the Internet. And because the consumer sees only its local endpoint IP, <strong>overlapping CIDRs don't matter</strong>. For our two <code>10.0.0.0/16</code> networks, this is the way to the database.</p>
<p>On AWS it costs roughly $0.01/hour per endpoint per AZ (~$22/month for 3 AZs) + ~$0.01/GB. It's also how you reach AWS APIs privately (ECR, STS, Secrets Manager, SQS), and how SaaS vendors (Snowflake, Datadog, MongoDB Atlas, Confluent) let you connect without peering into your network.</p>
<blockquote>⚠️ Production tip: an interface endpoint only works if DNS returns its private IP. With "private DNS" enabled, <code>sqs.us-east-1.amazonaws.com</code> resolves to the endpoint inside that VPC. From on-prem or a peered VPC, it still resolves to the public IP until you forward DNS correctly (see below).</blockquote>
<p>The clouds are talking. Next come the office and the people in it.</p>`,
        he: `<p>Peering ו-TGW מחברים <em>רשתות</em>: הכול יכול פוטנציאלית להגיע להכול, ואסור שה-CIDRs יחפפו. שלושה מוצרים מחברים במקום זה <em>צרכן לשירות אחד</em>: <strong>PrivateLink</strong> (ב-AWS), <strong>Private Endpoint / Private Link Service</strong> (ב-Azure) ו-<strong>Private Service Connect</strong> (ב-GCP). ככה זה עובד ב-AWS:</p>
<ol>
<li>הספק שם את השירות מאחורי NLB ומפרסם endpoint service.</li>
<li>הצרכן יוצר interface endpoint. זה ENI עם IP <strong>מה-subnet של הצרכן עצמו</strong>.</li>
<li>הצרכן מתחבר ל-IP המקומי הזה, והשירות של הספק עונה.</li>
</ol>
<p>התעבורה חד-כיוונית, במובן שרק הצרכן יוזם, והיא לא נוגעת באינטרנט. ומכיוון שהצרכן רואה רק את ה-IP המקומי של ה-endpoint, <strong>CIDRs חופפים לא משנים</strong>. עבור שתי הרשתות שלנו עם <code>10.0.0.0/16</code>, זאת הדרך אל הדאטהבייס.</p>
<p>ב-AWS זה עולה בערך $0.01 לשעה לכל endpoint לכל AZ (כ-$22 לחודש ל-3 AZs) ועוד כ-$0.01 ל-GB. ככה גם מגיעים באופן פרטי ל-APIs של AWS (ECR, STS, Secrets Manager, SQS), וככה ספקי SaaS (Snowflake, Datadog, MongoDB Atlas, Confluent) מאפשרים להתחבר בלי peering לרשת שלך.</p>
<blockquote>⚠️ טיפ לפרודקשן: interface endpoint עובד רק אם ה-DNS מחזיר את ה-IP הפרטי שלו. כש-"private DNS" מופעל, השם <code>sqs.us-east-1.amazonaws.com</code> נפתר ל-endpoint בתוך ה-VPC הזה. מ-on-prem או מ-VPC שמחובר ב-peering הוא עדיין נפתר ל-IP הציבורי, עד שמגדירים DNS forwarding נכון. נגיע לזה בהמשך.</blockquote>
<p>העננים מדברים. עכשיו תור המשרד, והאנשים שבו.</p>`
      }
    },
    {
      h: { en: "To the office and to people: VPN, Direct Connect, WireGuard", he: "למשרד ולאנשים: VPN, Direct Connect, WireGuard" },
      body: {
        en: `<p>Links that leave the cloud differ mainly in two things: how much traffic they carry, and how long you wait until they exist. Read those two columns first:</p>
<table>
<tr><th>Option</th><th>Throughput</th><th>Setup time</th><th>Notes</th></tr>
<tr><td><strong>AWS Site-to-Site VPN</strong> (IPsec)</td><td>~1.25 Gbps per standard tunnel; up to 5 Gbps with large-bandwidth tunnels (TGW/Cloud WAN only, not a VGW); ECMP over several connections on a TGW for more</td><td>Hours</td><td>~$0.05/hour per connection; 2 tunnels to 2 AWS endpoints - configure both. BGP (dynamic) for automatic failover.</td></tr>
<tr><td><strong>Azure VPN Gateway</strong> / <strong>GCP HA VPN</strong></td><td>Depends on SKU (Azure up to ~10 Gbps aggregate); GCP ~3 Gbps per tunnel</td><td>Hours</td><td>GCP HA VPN gives a 99.99% SLA when both of its 2 interfaces have a tunnel to the peer (2 tunnels minimum).</td></tr>
<tr><td><strong>Direct Connect / ExpressRoute / Interconnect</strong></td><td>Dedicated 1, 10, 100 (400) Gbps; hosted 50 Mbps-25 Gbps via partners</td><td>Weeks (cross-connect at a colo)</td><td>Private, predictable latency, lower per-GB egress. <strong>Not encrypted by default</strong> - use MACsec or IPsec over it. Two links in two locations for resilience.</td></tr>
<tr><td><strong>WireGuard</strong></td><td>Multi-Gbps on modern CPUs</td><td>Minutes</td><td>UDP (default 51820), ~4,000 lines of code, in the Linux kernel since 5.6. Base of Tailscale and many mesh VPNs.</td></tr>
<tr><td><strong>Client VPN</strong> (AWS Client VPN, OpenVPN, ZTNA)</td><td>Per user</td><td>Hours</td><td>For people, not sites. Modern setups prefer identity-aware access (ZTNA) over flat network access.</td></tr>
</table>
<p>The biggest gap is in the setup time. A VPN can work this afternoon, and a dedicated line takes weeks. So many teams start with a VPN and order the line in parallel. Notice also that a private line isn't an encrypted one.</p>
<p>For a small team, WireGuard is often enough. This is a complete client configuration:</p>
<pre># minimal WireGuard peer (wg0.conf)
[Interface]
Address    = 10.99.0.2/24
PrivateKey = &lt;client-private-key&gt;
[Peer]
PublicKey  = &lt;server-public-key&gt;
Endpoint   = vpn.example.com:51820
AllowedIPs = 10.20.0.0/16        # only route the VPC through the tunnel
PersistentKeepalive = 25          # keep NAT mappings alive</pre>
<p><code>AllowedIPs</code> decides what enters the tunnel, so here only the VPC's range goes through it and the rest of your browsing doesn't. The keepalive every 25 seconds is there because a NAT on the way would otherwise forget the connection.</p>
<blockquote>💡 Real world: the standard enterprise design is <strong>Direct Connect primary + Site-to-Site VPN backup</strong>, both advertising the same prefixes via BGP. AWS prefers DX routes for the same prefix, so the VPN carries traffic only when DX is down.</blockquote>
<p>All the links are up. Two things can still stop the packets: addresses and names.</p>`,
        he: `<p>חיבורים שיוצאים מהענן נבדלים בעיקר בשני דברים: כמה תעבורה הם מעבירים, וכמה זמן מחכים עד שהם קיימים. קרא קודם את שתי העמודות האלה:</p>
<table>
<tr><th>אפשרות</th><th>Throughput</th><th>זמן הקמה</th><th>הערות</th></tr>
<tr><td><strong>AWS Site-to-Site VPN</strong> (IPsec)</td><td>כ-1.25 Gbps ל-tunnel רגיל; עד 5 Gbps עם large-bandwidth tunnels (רק ב-TGW או Cloud WAN, לא ב-VGW); ECMP על כמה חיבורים ב-TGW בשביל יותר</td><td>שעות</td><td>כ-$0.05 לשעה לחיבור; 2 tunnels ל-2 endpoints של AWS - להגדיר את שניהם. BGP (dynamic) בשביל failover אוטומטי.</td></tr>
<tr><td><strong>Azure VPN Gateway</strong> / <strong>GCP HA VPN</strong></td><td>תלוי ב-SKU (ב-Azure עד כ-10Gbps מצטבר); ב-GCP כ-3Gbps ל-tunnel</td><td>שעות</td><td>HA VPN של GCP נותן SLA של 99.99% כשלכל אחד משני ה-interfaces שלו יש tunnel ל-peer (לפחות 2 tunnels).</td></tr>
<tr><td><strong>Direct Connect / ExpressRoute / Interconnect</strong></td><td>ייעודי: 1, 10, 100 (400) Gbps; hosted: 50Mbps עד 25Gbps דרך שותפים</td><td>שבועות (cross-connect ב-colo)</td><td>פרטי, latency צפוי, egress זול יותר ל-GB. <strong>לא מוצפן כברירת מחדל</strong> - משתמשים ב-MACsec או IPsec מעליו. שני קווים בשני מיקומים בשביל שרידות.</td></tr>
<tr><td><strong>WireGuard</strong></td><td>כמה Gbps על מעבדים מודרניים</td><td>דקות</td><td>UDP (ברירת מחדל 51820), כ-4,000 שורות קוד, ב-kernel של Linux מגרסה 5.6. הבסיס של Tailscale ושל הרבה mesh VPNs.</td></tr>
<tr><td><strong>Client VPN</strong> (AWS Client VPN, OpenVPN, ZTNA)</td><td>לכל משתמש</td><td>שעות</td><td>לאנשים, לא לאתרים. הקמות מודרניות מעדיפות גישה מבוססת זהות (ZTNA) על פני גישה שטוחה לרשת.</td></tr>
</table>
<p>הפער הגדול ביותר הוא בזמן ההקמה. VPN יכול לעבוד עוד היום אחר הצהריים, וקו ייעודי לוקח שבועות. לכן הרבה צוותים מתחילים ב-VPN ומזמינים את הקו במקביל. שים לב גם שקו פרטי הוא לא קו מוצפן.</p>
<p>לצוות קטן WireGuard מספיק הרבה פעמים. זאת קונפיגורציה שלמה של client:</p>
<pre># minimal WireGuard peer (wg0.conf)
[Interface]
Address    = 10.99.0.2/24
PrivateKey = &lt;client-private-key&gt;
[Peer]
PublicKey  = &lt;server-public-key&gt;
Endpoint   = vpn.example.com:51820
AllowedIPs = 10.20.0.0/16        # only route the VPC through the tunnel
PersistentKeepalive = 25          # keep NAT mappings alive</pre>
<p>השדה <code>AllowedIPs</code> קובע מה נכנס ל-tunnel, ולכן כאן רק הטווח של ה-VPC עובר דרכו, ושאר הגלישה שלך לא. ה-keepalive כל 25 שניות נמצא שם כי NAT בדרך היה שוכח אחרת את החיבור.</p>
<blockquote>💡 מהשטח: התכנון הארגוני הסטנדרטי הוא <strong>Direct Connect ראשי ו-Site-to-Site VPN כגיבוי</strong>, כששניהם מכריזים על אותם prefixes ב-BGP. AWS מעדיף routes של DX לאותו prefix, ולכן ה-VPN נושא תעבורה רק כש-DX למטה.</blockquote>
<p>כל החיבורים למעלה. שני דברים עדיין יכולים לעצור את ה-packets: כתובות ושמות.</p>`
      }
    },
    {
      h: { en: "The two things that still break: addresses and names", he: "שני הדברים שעדיין נשברים: כתובות ושמות" },
      body: {
        en: `<p><strong>Overlapping CIDRs</strong> are the most expensive mistake in this whole area. Two VPCs (or a VPC and the office) that both use <code>10.0.0.0/16</code> can't be peered, attached to the same TGW route table, or routed over VPN. It happens after acquisitions, like ours, or when every team accepts the console default. Your options, from best to worst:</p>
<ol>
<li>Prevent it with central IPAM (AWS VPC IPAM, though even a spreadsheet is better than nothing), and give each VPC one non-overlapping /16 from a reserved /8.</li>
<li>Use <strong>PrivateLink</strong> for the few services that must cross.</li>
<li>Use <strong>private NAT</strong> (AWS private NAT Gateway, or NAT on a firewall) to translate one side into a non-overlapping range.</li>
<li>Re-IP the smaller network. It's painful, but final.</li>
</ol>
<p>The second problem is <strong>DNS across networks</strong>. A private zone is visible only where it's associated, so a name that works in the VPC may mean something else in the office. Each cloud has a way to forward the queries:</p>
<ul>
<li><strong>AWS Route 53 Resolver</strong> works in both directions. <em>Inbound endpoints</em> let on-prem DNS forward <code>*.aws.internal</code> and PrivateLink names into the VPC. <em>Outbound endpoints + forwarding rules</em> send <code>corp.example.com</code> queries to on-prem DNS. It costs ~$0.125/hour per endpoint ENI (2+ per endpoint), and rules can be shared across accounts with RAM.</li>
<li><strong>Azure</strong> has Private DNS zones (e.g. <code>privatelink.blob.core.windows.net</code>) that you link to VNets, plus DNS Private Resolver for hybrid forwarding. Forgetting to link the zone to the hub VNet is the #1 Private Endpoint bug.</li>
<li><strong>GCP</strong> has Cloud DNS private zones, forwarding zones and DNS peering.</li>
</ul>
<blockquote>⚠️ Production tip: when "it works from the VPC but not from the office", run <code>dig</code> from the office first. Nine times out of ten the name resolves to a public IP there, and traffic either goes over the Internet or gets blocked.</blockquote>
<p>Now we have all the pieces, and we can put them side by side.</p>`,
        he: `<p><strong>CIDRs חופפים</strong> הם הטעות הכי יקרה בכל התחום הזה. שני VPCs (או VPC והמשרד) שמשתמשים שניהם ב-<code>10.0.0.0/16</code> לא יכולים לעשות peering, להתחבר לאותו route table ב-TGW או להיות מנותבים על VPN. זה קורה אחרי רכישות, כמו אצלנו, או כשכל צוות מקבל את ברירת המחדל של הקונסול. האפשרויות שלך, מהטובה לגרועה:</p>
<ol>
<li>למנוע מראש עם IPAM מרכזי (AWS VPC IPAM, אבל גם גיליון אקסל עדיף מכלום), ולתת לכל VPC טווח /16 שלא חופף מתוך /8 שמור.</li>
<li>להשתמש ב-<strong>PrivateLink</strong> לכמה השירותים שחייבים לעבור.</li>
<li>להשתמש ב-<strong>private NAT</strong> (private NAT Gateway ב-AWS, או NAT על firewall) כדי לתרגם צד אחד לטווח שלא חופף.</li>
<li>לעשות re-IP לרשת הקטנה יותר. זה כואב, אבל סופי.</li>
</ol>
<p>הבעיה השנייה היא <strong>DNS בין רשתות</strong>. zone פרטי נראה רק במקומות שהוא משויך אליהם, ולכן שם שעובד ב-VPC יכול להיפתר למשהו אחר במשרד. לכל ענן יש דרך להעביר את השאילתות:</p>
<ul>
<li><strong>AWS Route 53 Resolver</strong> עובד בשני הכיוונים. <em>Inbound endpoints</em> מאפשרים ל-DNS של ה-on-prem להעביר <code>*.aws.internal</code> ושמות של PrivateLink לתוך ה-VPC. <em>Outbound endpoints ו-forwarding rules</em> שולחים שאילתות של <code>corp.example.com</code> ל-DNS של ה-on-prem. המחיר הוא כ-$0.125 לשעה לכל ENI של endpoint (לפחות 2 לכל endpoint), ואפשר לשתף rules בין accounts עם RAM.</li>
<li>ב-<strong>Azure</strong> יש Private DNS zones (למשל <code>privatelink.blob.core.windows.net</code>) שמקשרים ל-VNets, ועוד DNS Private Resolver ל-forwarding היברידי. לשכוח לקשר את ה-zone ל-hub VNet זה הבאג מספר 1 של Private Endpoints.</li>
<li>ב-<strong>GCP</strong> יש Cloud DNS private zones, forwarding zones ו-DNS peering.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: כש"זה עובד מה-VPC אבל לא מהמשרד", הרץ קודם <code>dig</code> מהמשרד. תשע פעמים מתוך עשר השם נפתר שם ל-IP ציבורי, והתעבורה או יוצאת לאינטרנט או נחסמת.</blockquote>
<p>עכשיו יש לנו את כל החלקים, ואפשר לשים אותם זה לצד זה.</p>`
      }
    },
    {
      h: { en: "Which one do you need?", he: "אז במה לבחור?" },
      body: {
        en: `<p>Find your need in the left column. The last column matters just as much, because in a design meeting somebody will ask "why not simply use the other one?"</p>
<table>
<tr><th>Need</th><th>Use</th><th>Why not the others</th></tr>
<tr><td>2-3 VPCs talk to each other</td><td>VPC peering</td><td>TGW adds per-GB cost for no benefit at this size</td></tr>
<tr><td>10+ VPCs, many accounts, on-prem, central inspection</td><td>Transit Gateway / Virtual WAN</td><td>Peering is non-transitive; mesh explodes</td></tr>
<tr><td>Expose one service to other teams/customers, maybe overlapping CIDRs</td><td>PrivateLink / Private Endpoint</td><td>Peering exposes whole networks and needs unique CIDRs</td></tr>
<tr><td>Office/DC to cloud, quickly, modest bandwidth</td><td>Site-to-Site VPN (IPsec, BGP)</td><td>Direct Connect takes weeks</td></tr>
<tr><td>Steady multi-Gbps, predictable latency, big egress bill</td><td>Direct Connect / ExpressRoute + VPN backup</td><td>VPN tops out at ~1.25 Gbps per standard tunnel (5 Gbps large-bandwidth) over the Internet, with variable latency</td></tr>
<tr><td>Engineers reaching private resources</td><td>ZTNA / client VPN / SSM Session Manager</td><td>Site links give flat network access to everyone</td></tr>
<tr><td>Small team, servers anywhere, simple mesh</td><td>WireGuard (or Tailscale)</td><td>Cloud-managed VPNs are per-region and per-cloud</td></tr>
</table>
<p>Let's return to the company we bought. Billing reaches their database through PrivateLink, which doesn't care that both sides use <code>10.0.0.0/16</code>. The office gets a site-to-site VPN now, and a Direct Connect only if the traffic justifies it. Engineers get identity-aware access. And their network goes on the list for re-IP before anybody promises to peer it.</p>
<blockquote>💡 Real world: when designing a new AWS org, teams usually start with a TGW in each region, a shared-services VPC, an inspection/egress VPC, Route 53 Resolver rules shared to every account, and an IPAM pool handing out /16s. Retrofitting any of these later costs months.</blockquote>
<p>What to remember: ask first whether you need to connect networks or one service, and settle addresses and DNS before you order anything. BGP is behind most of these links, so continue with <a href="#/lesson/net-bgp-anycast">BGP and anycast</a>. If you want to plan the ranges themselves, see <a href="#/lesson/net-ip-cidr">IP addresses and CIDR</a>.</p>`,
        he: `<p>מצא את הצורך שלך בעמודה הראשונה. העמודה האחרונה חשובה לא פחות, כי בישיבת תכנון מישהו תמיד ישאל "למה לא פשוט להשתמש באחר?"</p>
<table>
<tr><th>צורך</th><th>משתמשים ב-</th><th>למה לא באחרים</th></tr>
<tr><td>2-3 VPCs שמדברים ביניהם</td><td>VPC peering</td><td>TGW מוסיף עלות לכל GB בלי תועלת בגודל הזה</td></tr>
<tr><td>10+ VPCs, הרבה accounts, on-prem, inspection מרכזי</td><td>Transit Gateway / Virtual WAN</td><td>Peering לא טרנזיטיבי; ה-mesh מתפוצץ</td></tr>
<tr><td>לחשוף שירות אחד לצוותים/לקוחות אחרים, אולי עם CIDRs חופפים</td><td>PrivateLink / Private Endpoint</td><td>Peering חושף רשתות שלמות ודורש CIDRs ייחודיים</td></tr>
<tr><td>משרד/DC לענן, מהר, bandwidth צנוע</td><td>Site-to-Site VPN (IPsec, BGP)</td><td>Direct Connect לוקח שבועות</td></tr>
<tr><td>כמה Gbps קבועים, latency צפוי, חשבון egress גדול</td><td>Direct Connect / ExpressRoute + VPN כגיבוי</td><td>VPN מגיע לתקרה של כ-1.25 Gbps ל-tunnel רגיל (5 Gbps ב-large-bandwidth) על האינטרנט, עם latency משתנה</td></tr>
<tr><td>מהנדסים שצריכים להגיע למשאבים פרטיים</td><td>ZTNA / client VPN / SSM Session Manager</td><td>חיבורי אתרים נותנים גישה שטוחה לרשת לכולם</td></tr>
<tr><td>צוות קטן, שרתים בכל מקום, mesh פשוט</td><td>WireGuard (או Tailscale)</td><td>VPNs מנוהלים בענן הם לכל region ולכל ענן</td></tr>
</table>
<p>נחזור לחברה שקנינו. ה-billing מגיע לדאטהבייס שלהם דרך PrivateLink, שלא אכפת לו ששני הצדדים משתמשים ב-<code>10.0.0.0/16</code>. המשרד מקבל עכשיו site-to-site VPN, ו-Direct Connect רק אם התעבורה מצדיקה אותו. המהנדסים מקבלים גישה מבוססת זהות. והרשת שלהם נכנסת לרשימת ה-re-IP לפני שמישהו מבטיח לעשות לה peering.</p>
<blockquote>💡 מהשטח: כשמתכננים AWS organization חדש, צוותים בדרך כלל מתחילים עם TGW בכל region, VPC של shared-services, VPC של inspection/egress, rules של Route 53 Resolver שמשותפים לכל account, ו-IPAM pool שמחלק טווחי /16. להוסיף כל אחד מאלה בדיעבד עולה חודשים.</blockquote>
<p>מה לזכור: שאל קודם אם אתה צריך לחבר רשתות או שירות אחד, וסגור את עניין הכתובות וה-DNS לפני שאתה מזמין משהו. מאחורי רוב החיבורים האלה עומד BGP, אז המשך אל <a href="#/lesson/net-bgp-anycast">BGP ו-anycast</a>. אם אתה רוצה לתכנן את הטווחים עצמם, קרא את השיעור על <a href="#/lesson/net-ip-cidr">כתובות IP ו-CIDR</a>.</p>`
      }
    }
  ],
  diagram: `                 on-prem DC 10.0.0.0/12
                  |  Direct Connect (primary, BGP)
                  |  Site-to-Site VPN (backup, 2 tunnels, BGP)
            +-----+---------------------------+
            |        Transit Gateway          |  rt-prod / rt-dev / rt-shared
            +--+--------+---------+--------+--+
               |        |         |        |
         prod VPC   dev VPC   shared VPC  inspection/egress VPC -> NAT -> Internet
       10.20.0.0/16 10.30.0.0/16 10.10.0.0/16
               |
        interface endpoint (PrivateLink) --> SaaS vendor (their CIDR may overlap - fine)

  DNS: on-prem DNS --> R53 inbound endpoint ;  R53 outbound endpoint --> corp.example.com`,
  handsOn: [
    { cmd: "aws ec2 describe-transit-gateway-route-tables --query 'TransitGatewayRouteTables[].TransitGatewayRouteTableId' --output text | xargs -n1 -I{} aws ec2 search-transit-gateway-routes --transit-gateway-route-table-id {} --filters Name=state,Values=active", what: { en: "Dump active routes in every TGW route table - the source of truth for who can reach whom.", he: "להוציא את ה-routes הפעילים בכל route table של TGW - מקור האמת לשאלה מי מגיע למי." } },
    { cmd: "aws ec2 describe-vpn-connections --query 'VpnConnections[].VgwTelemetry[].{ip:OutsideIpAddress,status:Status,msg:StatusMessage}'", what: { en: "Check both IPsec tunnels of each VPN connection. One DOWN tunnel = no redundancy left.", he: "לבדוק את שני ה-tunnels של IPsec בכל חיבור VPN. tunnel אחד DOWN = לא נשארה יתירות." } },
    { cmd: "aws ec2 describe-vpcs --query 'Vpcs[].[VpcId,CidrBlock]' --output text | sort -k2", what: { en: "List VPC CIDRs sorted, to spot overlaps before you try to peer or attach.", he: "לרשום CIDRs של VPCs ממוינים, כדי לזהות חפיפות לפני שמנסים peering או attach." } },
    { cmd: "dig +short secretsmanager.us-east-1.amazonaws.com", what: { en: "From inside the VPC and from on-prem: a 10.x answer means the interface endpoint is used, a public IP means DNS isn't forwarded.", he: "מתוך ה-VPC ומה-on-prem: תשובה של 10.x אומרת שה-interface endpoint בשימוש, IP ציבורי אומר שה-DNS לא מועבר." } },
    { cmd: "sudo wg show", what: { en: "On a WireGuard host: peers, latest handshake and bytes transferred. No handshake in 2+ minutes = tunnel is down.", he: "על host של WireGuard: peers, ה-handshake האחרון ו-bytes שהועברו. אין handshake יותר מ-2 דקות = ה-tunnel למטה." } }
  ],
  mnemonic: {
    en: "\"Peering is a bridge, Transit is a lobby, PrivateLink is a window, VPN is an armored van, Direct Connect is your own road.\" And: plan CIDRs and DNS before cables.",
    he: "\"Peering זה גשר, Transit זה לובי, PrivateLink זה אשנב, VPN זה רכב משוריין, Direct Connect זה כביש משלך.\" ועוד: מתכננים CIDRs ו-DNS לפני כבלים."
  },
  pitfalls: [
    { en: "Using the default 10.0.0.0/16 everywhere, then discovering after an acquisition that nothing can be peered.", he: "להשתמש בברירת המחדל 10.0.0.0/16 בכל מקום, ואז לגלות אחרי רכישה ששום דבר לא ניתן ל-peering." },
    { en: "Configuring only one of the two AWS VPN tunnels - AWS maintenance will take it down and your link with it.", he: "להגדיר רק אחד משני ה-tunnels של VPN ב-AWS - תחזוקה של AWS תפיל אותו ואת החיבור שלך איתו." },
    { en: "Assuming Direct Connect is encrypted. It's a private circuit, not an encrypted one; add MACsec or IPsec if compliance requires it.", he: "להניח ש-Direct Connect מוצפן. זה קו פרטי, לא מוצפן; מוסיפים MACsec או IPsec אם ה-compliance דורש." },
    { en: "Creating Private Endpoints without fixing DNS, so on-prem clients still resolve the public IP and bypass the endpoint.", he: "ליצור Private Endpoints בלי לסדר DNS, כך ש-clients ב-on-prem עדיין מקבלים את ה-IP הציבורי ועוקפים את ה-endpoint." }
  ],
  interview: [
    {
      q: { en: "You have 30 VPCs across 10 accounts plus an office. How do you connect them?", he: "יש לך 30 VPCs על פני 10 accounts ועוד משרד. איך מחברים אותם?" },
      a: { en: "Transit Gateway per region, shared via RAM, with separate route tables for prod, non-prod and shared services so environments are isolated by routing. The office connects via Site-to-Site VPN (BGP, both tunnels) to the TGW, upgraded to Direct Connect with VPN backup when bandwidth justifies it. Central egress/inspection VPC, IPAM for non-overlapping CIDRs, Route 53 Resolver endpoints and shared forwarding rules for hybrid DNS. PrivateLink for services consumed across org boundaries.", he: "Transit Gateway לכל region, משותף דרך RAM, עם route tables נפרדים ל-prod, non-prod ו-shared services כך שהסביבות מבודדות ברמת ה-routing. המשרד מתחבר ב-Site-to-Site VPN (BGP, שני ה-tunnels) ל-TGW, ועובר ל-Direct Connect עם VPN כגיבוי כשה-bandwidth מצדיק את זה. VPC מרכזי ל-egress/inspection, IPAM ל-CIDRs שלא חופפים, endpoints של Route 53 Resolver ו-forwarding rules משותפים ל-DNS היברידי. PrivateLink לשירותים שנצרכים מעבר לגבולות הארגון." }
    },
    {
      q: { en: "When would you choose PrivateLink over VPC peering?", he: "מתי תבחר PrivateLink על פני VPC peering?" },
      a: { en: "When you want to expose one service rather than a whole network, when CIDRs overlap, when the consumer is another company or many teams, or when you need one-way access (consumer to provider only). Peering is better for broad, bidirectional, high-volume traffic between networks you control with unique CIDRs, since it has no per-hour endpoint or per-GB processing charge.", he: "כשרוצים לחשוף שירות אחד ולא רשת שלמה, כש-CIDRs חופפים, כשהצרכן הוא חברה אחרת או הרבה צוותים, או כשצריך גישה חד-כיוונית (רק מהצרכן לספק). Peering עדיף לתעבורה רחבה, דו-כיוונית ובנפח גבוה בין רשתות שבשליטתך עם CIDRs ייחודיים, כי אין בו תשלום שעתי על endpoint או תשלום processing לכל GB." }
    }
  ],
  quiz: [
    {
      q: { en: "VPC A is peered with VPC B, which has a NAT Gateway and a VPN to the office. What can A use through B?", he: "VPC A מחובר ב-peering ל-VPC B, שיש בו NAT Gateway ו-VPN למשרד. במה A יכול להשתמש דרך B?" },
      options: [
        { en: "Both the NAT Gateway and the VPN", he: "גם ב-NAT Gateway וגם ב-VPN" },
        { en: "Only the VPN", he: "רק ב-VPN" },
        { en: "Nothing - peering is non-transitive; A only reaches resources inside B", he: "כלום - peering לא טרנזיטיבי; A מגיע רק למשאבים בתוך B" },
        { en: "Only the NAT Gateway", he: "רק ב-NAT Gateway" }
      ],
      answer: 2,
      explain: { en: "Peering doesn't support edge-to-edge routing: no transit through B's NAT, IGW, VPN or Direct Connect. Use a Transit Gateway for shared egress and hybrid links.", he: "Peering לא תומך ב-edge-to-edge routing: אין מעבר דרך ה-NAT, ה-IGW, ה-VPN או ה-Direct Connect של B. ל-egress משותף ולחיבורים היברידיים משתמשים ב-Transit Gateway." }
    },
    {
      q: { en: "You need 5 Gbps of steady, predictable bandwidth from your data center to AWS. Best primary option?", he: "צריך 5Gbps קבועים וצפויים מה-data center ל-AWS. מה האפשרות הראשית הכי טובה?" },
      options: [
        { en: "Direct Connect (10 Gbps) with a Site-to-Site VPN as backup", he: "Direct Connect (10Gbps) עם Site-to-Site VPN כגיבוי" },
        { en: "A single Site-to-Site VPN tunnel", he: "tunnel יחיד של Site-to-Site VPN" },
        { en: "VPC peering to the data center", he: "VPC peering ל-data center" },
        { en: "PrivateLink", he: "PrivateLink" }
      ],
      answer: 0,
      explain: { en: "A standard AWS VPN tunnel is ~1.25 Gbps (large-bandwidth tunnels on a TGW reach 5 Gbps, but with no headroom) and runs over the Internet with variable latency. Peering and PrivateLink are VPC-side constructs, not on-prem links. DX gives dedicated bandwidth; VPN covers DX outages.", he: "tunnel רגיל של VPN ב-AWS הוא כ-1.25 Gbps (large-bandwidth tunnels ב-TGW מגיעים ל-5 Gbps, אבל בלי שום מרווח), והוא עובר על האינטרנט עם latency משתנה. Peering ו-PrivateLink הם מבנים בצד ה-VPC, לא חיבורים ל-on-prem. DX נותן bandwidth ייעודי; ה-VPN מכסה נפילות של DX." }
    },
    {
      q: { en: "You created an interface endpoint for Secrets Manager. From the VPC it works; from on-prem over VPN, traffic still goes to the public endpoint. Why?", he: "יצרת interface endpoint ל-Secrets Manager. מתוך ה-VPC זה עובד; מה-on-prem דרך VPN, התעבורה עדיין הולכת ל-endpoint הציבורי. למה?" },
      options: [
        { en: "The VPN doesn't support HTTPS", he: "ה-VPN לא תומך ב-HTTPS" },
        { en: "On-prem DNS resolves the public name to the public IP; it needs to forward to a Route 53 Resolver inbound endpoint", he: "ה-DNS של ה-on-prem פותר את השם הציבורי ל-IP ציבורי; צריך להעביר ל-inbound endpoint של Route 53 Resolver" },
        { en: "Interface endpoints only work for EC2 in the same AZ", he: "Interface endpoints עובדים רק ל-EC2 באותו AZ" },
        { en: "The security group blocks on-prem", he: "ה-security group חוסם את ה-on-prem" }
      ],
      answer: 1,
      explain: { en: "Private DNS for the endpoint only applies inside the VPC's resolver. On-prem resolvers must conditionally forward the AWS service domain to a Resolver inbound endpoint.", he: "ה-private DNS של ה-endpoint חל רק בתוך ה-resolver של ה-VPC. resolvers ב-on-prem צריכים להעביר את הדומיין של שירות AWS (conditional forwarding) ל-inbound endpoint של ה-Resolver." }
    },
    {
      q: { en: "Two VPCs both use 10.0.0.0/16 and one service in VPC X must be called from VPC Y. Quickest safe option?", he: "שני VPCs משתמשים שניהם ב-10.0.0.0/16, ושירות אחד ב-VPC X צריך להיקרא מ-VPC Y. מה האפשרות המהירה והבטוחה?" },
      options: [
        { en: "VPC peering with more-specific routes", he: "VPC peering עם routes ספציפיים יותר" },
        { en: "Attach both to the same Transit Gateway route table", he: "לחבר את שניהם לאותו route table ב-Transit Gateway" },
        { en: "Expose the service publicly", he: "לחשוף את השירות לאינטרנט" },
        { en: "PrivateLink: NLB + endpoint service in X, interface endpoint in Y", he: "PrivateLink: NLB ו-endpoint service ב-X, interface endpoint ב-Y" }
      ],
      answer: 3,
      explain: { en: "Peering and TGW can't route between identical CIDRs. PrivateLink gives Y a local IP from its own range that maps to X's service, so overlap is irrelevant.", he: "Peering ו-TGW לא יכולים לנתב בין CIDRs זהים. PrivateLink נותן ל-Y כתובת IP מקומית מהטווח שלו שממופה לשירות של X, אז החפיפה לא רלוונטית." }
    }
  ],
  playground: "cidr",
  related: ["net-vpc", "net-ip-cidr", "net-dns", "net-firewalls", "net-isolation", "net-bgp-anycast"]
});

/* ----------------------------------------------------------- Glossary */
window.INFRA.glossary.push(
  { term: "TIME_WAIT", track: "networking", def: { en: "TCP state kept for 60 s (Linux) by the side that closed first, so delayed segments can't corrupt a new connection with the same 4-tuple; normal, but floods of it exhaust source ports.", he: "State של TCP שהצד שסגר ראשון מחזיק 60 שניות (ב-Linux), כדי ש-segments מאוחרים לא ישבשו חיבור חדש עם אותו 4-tuple; תקין, אבל הצפה שלו גומרת source ports." }, lesson: "net-tcp-deep" },
  { term: "CLOSE_WAIT", track: "networking", def: { en: "TCP state where the peer has closed but the local application hasn't called close(); a growing count is a socket leak and never times out.", he: "State של TCP שבו הצד השני סגר אבל האפליקציה המקומית עוד לא קראה ל-close(); מספר שגדל הוא דליפת sockets, והוא אף פעם לא עושה timeout." }, lesson: "net-tcp-deep" },
  { term: "BBR", track: "networking", def: { en: "Google's TCP congestion control that paces sending at the measured bottleneck bandwidth and minimum RTT instead of reacting to packet loss like CUBIC.", he: "אלגוריתם congestion control של Google ל-TCP ששולח בקצב של ה-bandwidth הנמדד בצוואר הבקבוק וה-RTT המינימלי, במקום להגיב ל-packet loss כמו CUBIC." }, lesson: "net-tcp-deep" },
  { term: "conntrack", track: "networking", def: { en: "The Linux netfilter connection-tracking table that remembers every flow for NAT and stateful firewalling; when nf_conntrack_max is reached, new flows are dropped.", he: "טבלת ה-connection tracking של netfilter ב-Linux שזוכרת כל flow בשביל NAT ו-firewall stateful; כשמגיעים ל-nf_conntrack_max, flows חדשים נזרקים." }, lesson: "net-nat-conntrack" },
  { term: "SNAT / DNAT", track: "networking", def: { en: "Source NAT rewrites the source address of outgoing packets (many hosts share a public IP); destination NAT rewrites the destination of incoming ones (port forwarding, Kubernetes Services).", he: "Source NAT משכתב את כתובת המקור של packets יוצאים (הרבה hosts חולקים IP ציבורי); destination NAT משכתב את היעד של packets נכנסים (port forwarding, Services ב-Kubernetes)." }, lesson: "net-nat-conntrack" },
  { term: "Masquerade", track: "networking", def: { en: "A form of SNAT that rewrites the source to whatever IP the outgoing interface currently has; used on routers with dynamic IPs and by Kubernetes for Pod egress.", he: "סוג של SNAT שמשכתב את המקור ל-IP שיש כרגע לממשק היוצא; משמש בראוטרים עם IPs דינמיים וב-Kubernetes ל-egress של Pods." }, lesson: "net-nat-conntrack" },
  { term: "BGP", track: "networking", def: { en: "Border Gateway Protocol: the path-vector routing protocol (TCP 179) that autonomous systems use to exchange reachability for IP prefixes; also used for Direct Connect, Calico and MetalLB.", he: "Border Gateway Protocol: פרוטוקול ה-routing מסוג path-vector (TCP 179) שדרכו autonomous systems מחליפים מידע על נגישות ל-prefixes; משמש גם ב-Direct Connect, Calico ו-MetalLB." }, lesson: "net-bgp-anycast" },
  { term: "Autonomous System (ASN)", track: "networking", def: { en: "A network under a single routing policy, identified by an AS number (e.g. Cloudflare AS13335); private ASNs 64512-65534 are used internally.", he: "רשת תחת מדיניות routing אחת, שמזוהה במספר AS (למשל Cloudflare זה AS13335); ASNs פרטיים 64512-65534 משמשים בתוך הארגון." }, lesson: "net-bgp-anycast" },
  { term: "RPKI", track: "networking", def: { en: "Resource Public Key Infrastructure: signed ROAs that state which AS may originate a prefix and its max length, so networks can drop hijacked or leaked announcements.", he: "Resource Public Key Infrastructure: ROAs חתומים שקובעים איזה AS רשאי להכריז על prefix ומה ה-max length, כך שרשתות יכולות לזרוק הכרזות חטופות או שדלפו." }, lesson: "net-bgp-anycast" },
  { term: "VPC peering", track: "networking", def: { en: "A direct, non-transitive private link between two VPCs/VNets over the provider backbone; no hourly fee, but CIDRs must not overlap.", he: "חיבור פרטי ישיר ולא טרנזיטיבי בין שני VPCs/VNets על ה-backbone של הספק; בלי תשלום שעתי, אבל ה-CIDRs אסור שיחפפו." }, lesson: "net-hybrid-connectivity" },
  { term: "Site-to-Site VPN", track: "networking", def: { en: "Encrypted IPsec tunnels over the Internet between an on-prem router and a cloud gateway; quick to set up, ~1.25 Gbps per standard tunnel on AWS (up to 5 Gbps with large-bandwidth tunnels on a TGW/Cloud WAN).", he: "Tunnels מוצפנים של IPsec מעל האינטרנט בין router ב-on-prem ל-gateway בענן; מהיר להקמה, כ-1.25 Gbps ל-tunnel רגיל ב-AWS (עד 5 Gbps עם large-bandwidth tunnels ב-TGW או Cloud WAN)." }, lesson: "net-hybrid-connectivity" },
  { term: "Direct Connect", track: "networking", def: { en: "AWS's dedicated private circuit from your data center to AWS (Azure ExpressRoute, GCP Interconnect); 1-400 Gbps dedicated, BGP-routed, not encrypted by default.", he: "הקו הפרטי הייעודי של AWS מה-data center שלך ל-AWS (ב-Azure זה ExpressRoute, ב-GCP זה Interconnect); ייעודי של 1 עד 400 Gbps, מנותב ב-BGP, לא מוצפן כברירת מחדל." }, lesson: "net-hybrid-connectivity" }
);

/* ----------------------------------------------------------- Scenario */
window.INFRA.scenarios.push({
  id: "conntrack-full",
  icon: "🧱",
  title: { en: "Random timeouts on one node: the table is full", he: "Timeouts אקראיים על node אחד: הטבלה מלאה" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Black Friday, 21:40. Alerts: 'checkout-api p99 &gt; 3s' and 'error rate 4%'. Errors are connection timeouts to Redis, Postgres and even CoreDNS. Dashboards show CPU and memory are fine. Traffic is 3x normal.",
        he: "Black Friday, 21:40. Alerts: 'checkout-api p99 &gt; 3s' ו-'error rate 4%'. השגיאות הן connection timeouts ל-Redis, ל-Postgres ואפילו ל-CoreDNS. בדשבורדים CPU וזיכרון תקינים. התעבורה פי 3 מהרגיל."
      },
      data: `$ kubectl get pods -n shop -l app=checkout-api -o wide | awk '{print $1, $3, $7}'
NAME                           STATUS   NODE
checkout-api-6c9f-2kq7d        Running  ip-10-0-3-41
checkout-api-6c9f-8vx2m        Running  ip-10-0-3-41
checkout-api-6c9f-qt4lp        Running  ip-10-0-5-12
checkout-api-6c9f-zz81n        Running  ip-10-0-6-88

# errors by node (last 10 min)
ip-10-0-3-41   1,912
ip-10-0-5-12       3
ip-10-0-6-88       1`,
      choices: [
        { label: { en: "Errors cluster on one node - SSH/debug into ip-10-0-3-41 and look at the kernel", he: "השגיאות מרוכזות ב-node אחד - להיכנס ל-ip-10-0-3-41 ולבדוק את ה-kernel" }, next: "s2", score: 15,
          feedback: { en: "Good read of the data: errors from many different dependencies but one node point at the node, not at Redis or Postgres.", he: "קריאה טובה של הדאטה: שגיאות מהרבה תלויות שונות אבל מ-node אחד מצביעות על ה-node, לא על Redis או Postgres." } },
        { label: { en: "Scale checkout-api from 4 to 12 replicas", he: "להגדיל את checkout-api מ-4 ל-12 replicas" }, next: "s2b", score: 0,
          feedback: { en: "Understandable under pressure, but you haven't found the cause. If the node is the problem, new Pods landing there make it worse.", he: "מובן תחת לחץ, אבל עוד לא מצאת את הסיבה. אם ה-node הוא הבעיה, Pods חדשים שינחתו עליו יחמירו את המצב." } },
        { label: { en: "Restart the Redis cluster - timeouts to Redis are the most common", he: "לעשות restart ל-cluster של Redis - רוב ה-timeouts הם ל-Redis" }, next: "lose", score: -15,
          feedback: { en: "Redis is healthy for the other nodes. Restarting it drops every cart session across the whole site during peak.", he: "Redis תקין מול שאר ה-nodes. restart שלו מפיל את כל ה-sessions של העגלות בכל האתר בשיא העומס." } }
      ]
    },
    s2b: {
      text: {
        en: "The new replicas come up. The scheduler puts 3 of them on ip-10-0-3-41 (it has the most free CPU). Errors from that node go up, not down.",
        he: "ה-replicas החדשים עולים. ה-scheduler שם 3 מהם על ip-10-0-3-41 (יש לו הכי הרבה CPU פנוי). השגיאות מה-node הזה עולות, לא יורדות."
      },
      data: `errors/min  ip-10-0-3-41: 190 -> 340`,
      choices: [
        { label: { en: "OK, stop guessing: debug the node itself", he: "טוב, מפסיקים לנחש: בודקים את ה-node עצמו" }, next: "s2", score: 5,
          feedback: { en: "Better late than never. The pattern was node-local from the start.", he: "מוטב מאוחר מאשר אף פעם. הדפוס היה מקומי ל-node מההתחלה." } },
        { label: { en: "Scale to 30 replicas", he: "להגדיל ל-30 replicas" }, next: "lose", score: -10,
          feedback: { en: "More Pods on a broken node = more failing connections.", he: "יותר Pods על node שבור = יותר חיבורים שנכשלים." } }
      ]
    },
    s2: {
      text: {
        en: "You open a debug shell on the node. Load is normal. You check the kernel log.",
        he: "פתחת debug shell על ה-node. ה-load תקין. בודקים את הלוג של ה-kernel."
      },
      data: `$ dmesg -T | tail -4
[Fri Nov 27 21:38:02 2026] nf_conntrack: nf_conntrack: table full, dropping packet
[Fri Nov 27 21:38:02 2026] nf_conntrack: nf_conntrack: table full, dropping packet
[Fri Nov 27 21:38:03 2026] net_ratelimit: 2141 callbacks suppressed
[Fri Nov 27 21:38:03 2026] nf_conntrack: nf_conntrack: table full, dropping packet

$ cat /proc/sys/net/netfilter/nf_conntrack_count /proc/sys/net/netfilter/nf_conntrack_max
131072
131072`,
      choices: [
        { label: { en: "Find out who is filling the table before touching anything", he: "לברר מי ממלא את הטבלה לפני שנוגעים במשהו" }, next: "s3", score: 15,
          feedback: { en: "Right. A full table is a symptom; something on this node creates far more flows than the others.", he: "נכון. טבלה מלאה היא סימפטום; משהו על ה-node הזה יוצר הרבה יותר flows מהשאר." } },
        { label: { en: "Raise nf_conntrack_max to 524288 right now as mitigation, then investigate", he: "להעלות את nf_conntrack_max ל-524288 מיד כ-mitigation, ואז לחקור" }, next: "s3", score: 10,
          feedback: { en: "Reasonable: it's safe (~300 bytes per entry, ~150 MB) and buys time. Just don't stop there.", he: "סביר: זה בטוח (כ-300 בייט לרשומה, כ-150MB) וקונה זמן. רק אל תעצור שם." } },
        { label: { en: "Flush the whole table with conntrack -F", he: "לרוקן את כל הטבלה עם conntrack -F" }, next: "lose", score: -10,
          feedback: { en: "Flushing breaks every established NATed flow on the node (Service connections, egress) and the table refills in seconds.", he: "ריקון שובר כל flow קיים שעבר NAT על ה-node (חיבורים ל-Services, egress), והטבלה מתמלאת שוב תוך שניות." } }
      ]
    },
    s3: {
      text: {
        en: "You group conntrack entries by state and destination.",
        he: "מקבצים את רשומות ה-conntrack לפי state ויעד."
      },
      data: `$ conntrack -L 2>/dev/null | awk '{print $4}' | sort | uniq -c | sort -rn | head -3
 118230 TIME_WAIT
   9411 ESTABLISHED
   2980 SYN_SENT

$ conntrack -L -p tcp --state TIME_WAIT 2>/dev/null | grep -o 'dst=[0-9.]* sport=[0-9]* dport=[0-9]*' | awk '{print $1, $3}' | sort | uniq -c | sort -rn | head -2
 104882 dst=10.100.41.7 dport=443     # fraud-check.internal (ClusterIP)
   6120 dst=10.100.0.10 dport=53

$ ss -tanp state time-wait | wc -l
109877`,
      choices: [
        { label: { en: "Something opens a new TCP connection per request to fraud-check. Check the client code/config of the Pods on this node", he: "משהו פותח חיבור TCP חדש לכל request ל-fraud-check. לבדוק את קוד/קונפיג ה-client של ה-Pods על ה-node" }, next: "s4", score: 15,
          feedback: { en: "Exactly. ~105k TIME_WAIT entries to one ClusterIP = connection churn, not a leak and not an attack.", he: "בדיוק. כ-105 אלף רשומות TIME_WAIT ל-ClusterIP אחד = churn של חיבורים, לא דליפה ולא מתקפה." } },
        { label: { en: "It's a DDoS - block 10.100.41.7 with a NetworkPolicy", he: "זה DDoS - לחסום את 10.100.41.7 עם NetworkPolicy" }, next: "lose", score: -15,
          feedback: { en: "10.100.41.7 is your own fraud-check Service. Blocking it means every checkout fails the fraud check.", he: "10.100.41.7 זה ה-Service של fraud-check שלך. לחסום אותו אומר שכל checkout ייכשל בבדיקת ה-fraud." } }
      ]
    },
    s4: {
      text: {
        en: "Both checkout-api Pods on this node run with feature flag 'fraud_v2=on' (a canary since this morning). The new fraud client creates a fresh HTTPS client per request with keep-alive disabled. At ~900 req/s, every connection leaves a TIME_WAIT conntrack entry for 120 s: ~108k entries. What now?",
        he: "שני ה-Pods של checkout-api על ה-node הזה רצים עם feature flag 'fraud_v2=on' (canary מהבוקר). ה-client החדש של fraud יוצר HTTPS client חדש לכל request עם keep-alive כבוי. בכ-900 requests בשנייה, כל חיבור משאיר רשומת TIME_WAIT ב-conntrack ל-120 שניות: כ-108 אלף רשומות. מה עכשיו?"
      },
      data: `client config (fraud_v2):
  http.Transport{ DisableKeepAlives: true }   // created inside handler()

900 conn/s x 120 s (nf_conntrack_tcp_timeout_time_wait) = 108,000 entries`,
      choices: [
        { label: { en: "Turn fraud_v2 off for the canary now, raise nf_conntrack_max as a safety net, and fix the client to reuse one pooled transport", he: "לכבות את fraud_v2 ב-canary עכשיו, להעלות את nf_conntrack_max כרשת ביטחון, ולתקן את ה-client לשימוש חוזר ב-transport אחד עם pool" }, next: "win", score: 20,
          feedback: { en: "Mitigate fast with the flag, add headroom, fix the root cause. Errors drop to zero within two minutes as TIME_WAIT entries expire.", he: "mitigation מהיר עם ה-flag, מרווח ביטחון, ותיקון שורש. השגיאות יורדות לאפס תוך שתי דקות כשרשומות ה-TIME_WAIT פגות." } },
        { label: { en: "Just set nf_conntrack_tcp_timeout_time_wait to 1 second on all nodes", he: "פשוט להגדיר nf_conntrack_tcp_timeout_time_wait לשנייה אחת על כל ה-nodes" }, next: "lose", score: -5,
          feedback: { en: "It hides the symptom on this node, but the client still burns a TCP + TLS handshake per request (latency and CPU), and the next service with churn will hit ephemeral port limits instead.", he: "זה מסתיר את הסימפטום על ה-node, אבל ה-client עדיין שורף handshake של TCP ו-TLS לכל request (latency ו-CPU), והשירות הבא עם churn ייתקע במקום זה על גבול ה-ephemeral ports." } }
      ]
    },
    win: {
      text: {
        en: "Resolved at 21:58. Postmortem actions: alert on conntrack usage &gt; 80% per node, a lint rule against creating HTTP clients inside handlers, and canaries spread across nodes so a bad build can't hide on one host.",
        he: "נפתר ב-21:58. Action items מה-postmortem: alert על שימוש ב-conntrack מעל 80% לכל node, חוק lint נגד יצירת HTTP clients בתוך handlers, ו-canaries שמפוזרים בין nodes כדי ש-build גרוע לא יתחבא על host אחד."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The incident drags past midnight and costs the biggest sales hour of the year. Lesson: errors to many dependencies from one node point at the node - read dmesg, then find who fills the conntrack table.",
        he: "האינסידנט נמשך אחרי חצות ועולה את שעת המכירות הכי גדולה בשנה. הלקח: שגיאות להרבה תלויות מ-node אחד מצביעות על ה-node - קוראים dmesg, ואז מוצאים מי ממלא את טבלת ה-conntrack."
      },
      end: "lose"
    }
  },
  lessons: ["net-nat-conntrack", "net-tcp-deep", "net-troubleshooting", "k8s-services"]
});
