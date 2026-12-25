window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Principal Engineer Playbook — protocols: HTTP/1.1 vs 2 vs 3, email & SMS & push, real-time protocols. */

INFRA.lessons.push({
  id: "pr-http-versions",
  track: "principal",
  order: 50,
  icon: "🛣️",
  level: 3,
  minutes: 15,
  title: { en: "HTTP/1.1 vs HTTP/2 vs HTTP/3 (QUIC): What Actually Changed", he: "HTTP/1.1 מול HTTP/2 מול HTTP/3 (QUIC): מה באמת השתנה" },
  tldr: {
    en: "HTTP/1.1 = one request at a time per connection; HTTP/2 = many streams multiplexed on one TCP connection (but one lost packet still stalls them all); HTTP/3 = the same streams over QUIC/UDP, so loss only stalls the affected stream and the handshake is 1 RTT (or 0).",
    he: "HTTP/1.1 = בקשה אחת בכל פעם לכל connection; HTTP/2 = הרבה streams במקביל על connection TCP אחד (אבל packet אחד שאבד עדיין עוצר את כולם); HTTP/3 = אותם streams מעל QUIC/UDP, כך שאובדן עוצר רק את ה-stream שנפגע, וה-handshake לוקח RTT אחד (או אפס)."
  },
  intro: {
    en: `<p>Users far from your data center, most of them on phones, say the shop feels slow. In the CDN console there is a checkbox called "HTTP/3". One engineer says "tick it, it's faster". Another answers "we already have HTTP/2, it won't change anything". Each of them is right for some users and wrong for others.</p>
<p>To decide, you need to know what each version of HTTP fixed and what it left broken. We'll follow one problem, requests that wait for other requests, through three versions. By the end you'll be able to say who gains from that checkbox, what to open in the firewall, and how to check that it really works.</p>`,
    he: `<p>משתמשים שנמצאים רחוק מה-data center שלך, רובם בטלפון, אומרים שהחנות מרגישה איטית. בקונסולה של ה-CDN יש checkbox בשם "HTTP/3". מהנדס אחד אומר "תסמן, זה יותר מהיר". אחר עונה לו "כבר יש לנו HTTP/2, זה לא ישנה כלום". כל אחד מהם צודק לגבי חלק מהמשתמשים וטועה לגבי האחרים.</p>
<p>כדי להחליט צריך לדעת מה כל גרסה של HTTP תיקנה ומה היא השאירה שבור. נעקוב אחרי בעיה אחת, בקשות שמחכות לבקשות אחרות, לאורך שלוש גרסאות. בסוף תדע להגיד מי ירוויח מה-checkbox הזה, מה לפתוח ב-firewall, ואיך לבדוק שזה באמת עובד.</p>`
  },
  analogy: {
    en: "HTTP/1.1 is a one-lane road: each car (request) waits behind the one in front, so browsers open 6 parallel roads per city. HTTP/2 is a multi-lane highway — but it still runs through a single tunnel (TCP): if one truck breaks down in the tunnel, every lane stops. HTTP/3 is a highway with no shared tunnel: each lane has its own independent road surface (QUIC streams over UDP), so a breakdown only blocks that lane, and you keep your toll tag when you change highways (connection migration from Wi-Fi to 4G).",
    he: "HTTP/1.1 הוא כביש עם נתיב אחד: כל רכב (בקשה) מחכה לזה שלפניו, אז הדפדפן פותח 6 כבישים מקבילים לכל עיר. HTTP/2 הוא כביש מהיר עם הרבה נתיבים — אבל כולו עובר במנהרה אחת (TCP): אם משאית אחת נתקעת במנהרה, כל הנתיבים עומדים. HTTP/3 הוא כביש מהיר בלי מנהרה משותפת: לכל נתיב יש משטח כביש עצמאי (QUIC streams מעל UDP), אז תקלה חוסמת רק את הנתיב הזה, ואתה שומר על תג כביש 6 גם כשעוברים כביש (connection migration מ-Wi-Fi ל-4G)."
  },
  sections: [
    {
      h: { en: "HTTP/1.1: reuse the connection, then wait in line", he: "גרסה 1.1: משתמשים שוב ב-connection, ומחכים בתור" },
      body: {
        en: `<p>In <strong>HTTP/1.0</strong> (1996) every request opened a new TCP connection. That costs 1 RTT (one round trip to the server) for the TCP handshake, 2 RTTs for TLS 1.2 and 1 RTT for the request itself. On a mobile network with a 100 ms RTT you wait ~400 ms for the first byte, and you pay it again for every image.</p>
<p><strong>HTTP/1.1</strong> (1997, still everywhere) made the connection <strong>persistent</strong>: <code>Connection: keep-alive</code> is the default, and many requests share one TCP+TLS setup. It also made the <strong>Host header</strong> mandatory, so many sites can live on one IP (virtual hosting), and added <strong>chunked transfer encoding</strong>, which streams a response before its length is known. You can see all three in one exchange:</p>
<pre>GET /app.js HTTP/1.1
Host: shop.example.com
Accept-Encoding: gzip, br
Connection: keep-alive

HTTP/1.1 200 OK
Content-Type: application/javascript
Content-Encoding: br
Transfer-Encoding: chunked</pre>
<p>The connection is reused, but it carries one request at a time. <strong>Pipelining</strong> tried to fix that by sending several requests without waiting. The responses still had to come back <em>in order</em>, so one slow response blocked everything behind it. This is <strong>head-of-line (HOL) blocking</strong>, the problem we'll follow through the lesson. Proxies also broke pipelining, and every browser ended up disabling it.</p>
<p>Browsers worked around it by opening <strong>~6 connections per host</strong>. Sites with 100 assets went further with <strong>domain sharding</strong> (img1.cdn.com, img2.cdn.com = 12+ connections), sprite sheets, CSS/JS inlined in the page, and one giant bundle. Remember these tricks, because under HTTP/2 they turn into <em>anti-patterns</em>.</p>
<blockquote>💡 Real world: HTTP/1.1 headers are plain text, repeated on every request. Cookies plus user-agent are often 500–2,000 bytes, so 100 requests send ~100 KB of duplicate headers up a slow mobile uplink.</blockquote>
<p>Six connections and a bag of tricks only hide the queue. Could one connection carry all the requests at once?</p>`,
        he: `<p>ב-<strong>HTTP/1.0</strong> (משנת 1996) כל בקשה פתחה connection TCP חדש. זה עולה RTT אחד (סיבוב הלוך ושוב לשרת) ל-handshake של TCP, עוד 2 RTTs ל-TLS 1.2, ועוד RTT אחד לבקשה עצמה. ברשת סלולרית עם RTT של 100 ms מחכים בערך 400 ms ל-byte הראשון, ומשלמים את זה שוב על כל תמונה.</p>
<p>גרסה <strong>HTTP/1.1</strong> (משנת 1997, ועדיין בכל מקום) הפכה את ה-connection ל-<strong>persistent</strong>: ברירת המחדל היא <code>Connection: keep-alive</code>, והרבה בקשות חולקות הקמה אחת של TCP+TLS. היא גם הפכה את ה-<strong>Host header</strong> לחובה, כך שהרבה אתרים יכולים לשבת על IP אחד (virtual hosting), והוסיפה <strong>chunked transfer encoding</strong>, שמזרים תשובה עוד לפני שיודעים מה אורכה. את שלושתם רואים בבקשה ובתשובה האלה:</p>
<pre>GET /app.js HTTP/1.1
Host: shop.example.com
Accept-Encoding: gzip, br
Connection: keep-alive

HTTP/1.1 200 OK
Content-Type: application/javascript
Content-Encoding: br
Transfer-Encoding: chunked</pre>
<p>ה-connection אמנם משרת הרבה בקשות, אבל רק אחת בכל רגע. <strong>Pipelining</strong> ניסה לפתור את זה: שולחים כמה בקשות בלי לחכות. אלא שהתשובות עדיין היו חייבות לחזור <em>לפי הסדר</em>, ולכן תשובה איטית אחת חסמה את כל מה שאחריה. לזה קוראים <strong>head-of-line (HOL) blocking</strong>, וזאת הבעיה שנעקוב אחריה לאורך השיעור. גם proxies שברו את pipelining, ובסוף כל הדפדפנים כיבו אותו.</p>
<p>הדפדפנים עקפו את הבעיה ופתחו <strong>בערך 6 connections לכל host</strong>. אתרים עם 100 קבצים הלכו רחוק יותר: <strong>domain sharding</strong> (פיזור על img1.cdn.com וגם על img2.cdn.com, כלומר 12 connections ויותר), sprite sheets, הטמעה של CSS/JS בתוך הדף, ו-bundle אחד ענק. זכור את הטריקים האלה, כי ב-HTTP/2 הם הופכים ל-<em>anti-patterns</em>.</p>
<blockquote>💡 מהשטח: ב-HTTP/1.1 ה-headers הם טקסט רגיל שחוזר בכל בקשה. ה-cookies וה-user-agent תופסים לרוב בין 500 ל-2,000 bytes, ולכן 100 בקשות מעלות בערך 100 KB של headers כפולים דרך uplink סלולרי איטי.</blockquote>
<p>שישה connections ושק של טריקים רק מסתירים את התור. האם connection אחד יכול לשאת את כל הבקשות בבת אחת?</p>`
      }
    },
    {
      h: { en: "HTTP/2: many streams on one connection", he: "גרסה 2: הרבה streams על connection אחד" },
      body: {
        en: `<p><strong>HTTP/2</strong> (2015, born from Google's SPDY) says yes. Methods, status codes and headers mean the same as before; only the format on the wire changed. Every message is cut into binary <strong>frames</strong> (HEADERS, DATA, SETTINGS, WINDOW_UPDATE, RST_STREAM, GOAWAY, PING…), and each frame is tagged with a <strong>stream ID</strong> that says which request it belongs to.</p>
<p>The tag is what makes <strong>multiplexing</strong> possible. Look at the last line of this sketch, where pieces of three responses are mixed:</p>
<pre>stream 1: HEADERS(GET /index.html)  ─┐
stream 3: HEADERS(GET /app.js)       ├─ all on ONE TCP connection
stream 5: HEADERS(GET /logo.png)     │   frames interleaved:
          DATA(5) DATA(1) DATA(3) DATA(1) DATA(5) ...</pre>
<p>The receiver sorts the frames by stream ID, so a slow response no longer holds up the others. The 6-connection limit is gone too: one connection commonly allows 100–250 concurrent streams (<code>SETTINGS_MAX_CONCURRENT_STREAMS</code>).</p>
<p>Three more features come with the streams. <strong>HPACK</strong> compresses headers with a static and a dynamic table, so a repeated cookie shrinks to a few bytes. <strong>Flow control</strong> works per stream and per connection, and <strong>RST_STREAM</strong> cancels one request without killing the rest. A fourth, <strong>server push</strong>, sent resources before they were requested. It mostly wasted bandwidth on files the browser already had, and <strong>Chrome removed it in 2022</strong>; use <code>103 Early Hints</code> with <code>preload</code> instead.</p>
<p>Now the catch. TCP knows nothing about streams and delivers one ordered sequence of bytes. If a packet with a piece of stream 5 is lost, the kernel holds back <em>every</em> later byte, including complete frames of streams 1 and 3, until the retransmission arrives. HOL blocking moved down a layer. With 2% packet loss (bad mobile), HTTP/2 on one connection can be <em>slower</em> than HTTP/1.1 on six.</p>
<blockquote>⚠️ Production tip: <strong>gRPC requires HTTP/2</strong> (streams + trailers), so it breaks behind a load balancer that speaks HTTP/1.1 to the backend (classic AWS ELB, old nginx configs). And because h2 connections are long-lived, an L4 load balancer pins all of a client's requests to one backend. Spread them with an L7 (HTTP/2-aware) LB or client-side balancing.</blockquote>
<p>As long as the streams run over TCP, a lost packet stops them all. The next step was to replace TCP.</p>`,
        he: `<p>גרסה <strong>HTTP/2</strong> (משנת 2015, נולדה מ-SPDY של Google) עונה שכן. המשמעות של methods, של status codes ושל headers נשארה כמו שהייתה, ורק הפורמט על הקו השתנה. כל הודעה נחתכת ל-<strong>frames</strong> בינאריים (HEADERS, DATA, SETTINGS, WINDOW_UPDATE, RST_STREAM, GOAWAY, PING ועוד), וכל frame מסומן ב-<strong>stream ID</strong> שאומר לאיזו בקשה הוא שייך.</p>
<p>הסימון הזה הוא מה שמאפשר <strong>multiplexing</strong>. הסתכל על השורה האחרונה בשרטוט, שבה חתיכות של שלוש תשובות מעורבבות:</p>
<pre>stream 1: HEADERS(GET /index.html)  ─┐
stream 3: HEADERS(GET /app.js)       ├─ all on ONE TCP connection
stream 5: HEADERS(GET /logo.png)     │   frames interleaved:
          DATA(5) DATA(1) DATA(3) DATA(1) DATA(5) ...</pre>
<p>הצד המקבל ממיין את ה-frames לפי ה-stream ID, ולכן תשובה איטית כבר לא מעכבת את האחרות. גם מגבלת 6 ה-connections נעלמה: connection אחד מאפשר בדרך כלל בין 100 ל-250 streams במקביל (<code>SETTINGS_MAX_CONCURRENT_STREAMS</code>).</p>
<p>עם ה-streams הגיעו עוד שלוש יכולות. <strong>HPACK</strong> דוחס headers בעזרת טבלה סטטית וטבלה דינמית, כך ש-cookie שחוזר מתכווץ לכמה bytes. <strong>Flow control</strong> פועל לכל stream ולכל connection, ו-<strong>RST_STREAM</strong> מבטל בקשה אחת בלי להרוג את השאר. היכולת הרביעית, <strong>server push</strong>, שלחה משאבים עוד לפני שביקשו אותם. בפועל היא בעיקר בזבזה bandwidth על קבצים שכבר היו בדפדפן, ו-<strong>Chrome הסיר אותה ב-2022</strong>. במקומה משתמשים ב-<code>103 Early Hints</code> עם <code>preload</code>.</p>
<p>ועכשיו המלכודת. TCP לא יודע כלום על streams, והוא מוסר רצף אחד מסודר של bytes. אם אבד packet עם חתיכה של stream 5, ה-kernel מעכב <em>כל</em> byte שבא אחריו, כולל frames שלמים של streams 1 ו-3, עד שהשידור החוזר מגיע. כלומר, ה-HOL blocking רק ירד שכבה. עם 2% packet loss (סלולר גרוע), HTTP/2 על connection אחד יכול להיות <em>איטי יותר</em> מ-HTTP/1.1 על שישה.</p>
<blockquote>⚠️ טיפ לפרודקשן: <strong>gRPC דורש HTTP/2</strong> (בגלל streams ו-trailers), ולכן הוא נשבר מאחורי load balancer שמדבר HTTP/1.1 עם ה-backend (Classic ELB של AWS, קונפיגורציה ישנה של nginx). בנוסף, connections של h2 חיים הרבה זמן, ולכן LB ב-L4 מצמיד את כל הבקשות של לקוח ל-backend אחד. כדי לפזר אותן צריך LB ב-L7 שמבין HTTP/2, או איזון בצד הלקוח.</blockquote>
<p>כל עוד ה-streams רצים מעל TCP, אובדן של packet אחד עוצר את כולם. הצעד הבא היה להחליף את TCP.</p>`
      }
    },
    {
      h: { en: "HTTP/3: move the streams into the transport", he: "גרסה 3: מעבירים את ה-streams לשכבת ה-transport" },
      body: {
        en: `<p><strong>QUIC</strong> (RFC 9000, 2021) is a transport protocol that runs in user space on top of <strong>UDP</strong>, and <strong>HTTP/3</strong> (RFC 9114, 2022) is HTTP on top of QUIC. The main difference is that QUIC itself knows about streams. A lost packet stalls only the stream whose data it carried, and the others keep flowing. That ends our HOL blocking story.</p>
<p>QUIC also shortens the start. <strong>TLS 1.3 is built in</strong> and encryption is mandatory, so the transport and crypto handshakes happen together. Compare how many round trips pass before the first request can leave:</p>
<pre>Handshake round trips before the first request byte (new connection):
  HTTP/1.1 or 2 + TLS 1.2 : TCP 1 RTT + TLS 2 RTT = 3 RTT
  HTTP/1.1 or 2 + TLS 1.3 : TCP 1 RTT + TLS 1 RTT = 2 RTT
  HTTP/3 (QUIC)           : 1 RTT  (0 RTT on resumption)
At 150 ms RTT (mobile, far region): 450 ms vs 300 ms vs 150 ms (vs ~0)</pre>
<p>A new server costs <strong>1 RTT</strong>. A server you've already visited can cost <strong>0-RTT</strong>: the client uses a resumption ticket and puts data in the very first packet. The farther the user is, the more each saved round trip is worth.</p>
<p>The third gain is <strong>connection migration</strong>. TCP identifies a connection by four values (src IP, src port, dst IP, dst port), so moving from Wi-Fi to 5G kills it. QUIC uses a <em>Connection ID</em>, and your download or video call continues without a new handshake.</p>
<p>Two changes are less visible. <strong>QPACK</strong> replaces HPACK, which assumed that data arrives in order. And most of the transport headers are encrypted, so network devices along the way can't come to depend on them. Together with running in user space, this lets QUIC evolve without a kernel upgrade.</p>
<blockquote>⚠️ Production tip: <strong>0-RTT data can be replayed</strong> by an attacker who captured the first packet. Allow it only for idempotent requests (GET); servers and CDNs reject 0-RTT POSTs or answer <code>425 Too Early</code>. QUIC also costs more CPU than kernel TCP (user-space crypto, historically no TSO offload): ~2x CPU per byte was common in early deployments.</blockquote>
<p>One thing is missing. The browser sees only <code>https://</code> in the address. How does it know that the server speaks HTTP/3 at all?</p>`,
        he: `<p>פרוטוקול <strong>QUIC</strong> (מוגדר ב-RFC 9000 משנת 2021) הוא פרוטוקול transport שרץ ב-user space מעל <strong>UDP</strong>, ו-<strong>HTTP/3</strong> (מוגדר ב-RFC 9114 משנת 2022) הוא HTTP מעל QUIC. ההבדל העיקרי הוא ש-QUIC עצמו מכיר streams. אם packet אובד, נעצר רק ה-stream שהנתונים שלו היו בו, והאחרים ממשיכים לזרום. כאן נגמר הסיפור של ה-HOL blocking.</p>
<p>QUIC גם מקצר את ההתחלה. <strong>TLS 1.3 מובנה בו</strong> וההצפנה היא חובה, ולכן ה-handshake של ה-transport וה-handshake של ההצפנה קורים יחד. השווה כמה סיבובים עוברים לפני שהבקשה הראשונה יכולה לצאת:</p>
<pre>Handshake round trips before the first request byte (new connection):
  HTTP/1.1 or 2 + TLS 1.2 : TCP 1 RTT + TLS 2 RTT = 3 RTT
  HTTP/1.1 or 2 + TLS 1.3 : TCP 1 RTT + TLS 1 RTT = 2 RTT
  HTTP/3 (QUIC)           : 1 RTT  (0 RTT on resumption)
At 150 ms RTT (mobile, far region): 450 ms vs 300 ms vs 150 ms (vs ~0)</pre>
<p>שרת חדש עולה <strong>1 RTT</strong>. שרת שכבר ביקרת בו יכול לעלות <strong>0-RTT</strong>: הלקוח משתמש ב-resumption ticket ושם נתונים כבר ב-packet הראשון. ככל שהמשתמש רחוק יותר, כל סיבוב שנחסך שווה יותר.</p>
<p>הרווח השלישי הוא <strong>connection migration</strong>. ב-TCP מזהים connection לפי ארבעה ערכים (src IP, src port, dst IP, dst port), ולכן מעבר מ-Wi-Fi ל-5G הורג אותו. ב-QUIC המזהה הוא <em>Connection ID</em>, וההורדה או שיחת הווידאו ממשיכות בלי handshake חדש.</p>
<p>שני שינויים בולטים פחות. <strong>QPACK</strong> מחליף את HPACK, שהניח שהנתונים מגיעים לפי הסדר. ורוב ה-headers של ה-transport מוצפנים, כך שציוד רשת בדרך לא יכול לפתח תלות בהם. יחד עם הריצה ב-user space, זה מאפשר ל-QUIC להתפתח בלי לשדרג kernel.</p>
<blockquote>⚠️ טיפ לפרודקשן: <strong>תוקף שתפס את ה-packet הראשון יכול לשלוח שוב (replay) את נתוני ה-0-RTT</strong>. אפשר אותם רק לבקשות אידמפוטנטיות (GET). שרתים ו-CDNs דוחים POST ב-0-RTT או עונים <code>425 Too Early</code>. בנוסף, QUIC צורך יותר CPU מ-TCP של ה-kernel (הצפנה ב-user space, והיסטורית בלי TSO offload): בפריסות מוקדמות היה נפוץ פי 2 CPU לכל byte, בערך.</blockquote>
<p>חסר עוד דבר אחד. הדפדפן רואה בכתובת רק <code>https://</code>. איך הוא יודע בכלל שהשרת מדבר HTTP/3?</p>`
      }
    },
    {
      h: { en: "How the client learns which version to speak", he: "איך הלקוח יודע באיזו גרסה לדבר" },
      body: {
        en: `<p>For HTTP/2 the answer is <strong>ALPN</strong> (Application-Layer Protocol Negotiation). Inside the TLS ClientHello the client lists <code>h2, http/1.1</code> and the server picks one, with no extra round trip. Browsers therefore speak HTTP/2 only over TLS ("h2"). The cleartext form, "<strong>h2c</strong>", is used only between servers, such as gRPC inside a mesh or Envoy → backend.</p>
<p>ALPN isn't enough for HTTP/3, because that handshake already runs over TCP and HTTP/3 needs UDP. So the server advertises HTTP/3 in the <strong>Alt-Svc</strong> header of an ordinary response: <code>alt-svc: h3=":443"; ma=86400</code>. Next time the browser tries QUIC and races it against TCP ("happy eyeballs"). If UDP is blocked, it silently stays on h2.</p>
<p>That still leaves the first visit on TCP. An <strong>HTTPS DNS record</strong> (SVCB/HTTPS RR, type 65) solves it by publishing <code>alpn="h3,h2"</code> in DNS, before any connection exists. Here are the three steps against a real site: the advertisement, a forced HTTP/3 connection, and the DNS record.</p>
<pre>$ curl -sI --http2 https://www.cloudflare.com | grep -i -E '^HTTP|alt-svc'
HTTP/2 200
alt-svc: h3=":443"; ma=86400

$ curl -v --http3-only https://www.cloudflare.com -o /dev/null 2&gt;&amp;1 | grep -E 'HTTP/3|Connected'
* Connected to www.cloudflare.com (104.16.124.96) port 443
* using HTTP/3
&lt; HTTP/3 200

$ dig +short www.cloudflare.com HTTPS
1 . alpn="h3,h2" ipv4hint=104.16.123.96,104.16.124.96</pre>
<p>The first answer came over HTTP/2 and carried the invitation to HTTP/3. The second command skipped the invitation and got <code>HTTP/3 200</code>. The last one shows that a browser could have known from DNS alone. This table puts the three versions side by side; read the HOL blocking row first, since it is the story so far in one line:</p>
<table>
<tr><th></th><th>HTTP/1.1</th><th>HTTP/2</th><th>HTTP/3</th></tr>
<tr><td>Transport</td><td>TCP</td><td>TCP</td><td>QUIC over UDP</td></tr>
<tr><td>Format</td><td>Text</td><td>Binary frames</td><td>Binary frames (QUIC streams)</td></tr>
<tr><td>Parallel requests</td><td>~6 connections/host</td><td>Many streams, 1 conn</td><td>Many streams, 1 conn</td></tr>
<tr><td>HOL blocking</td><td>HTTP + TCP level</td><td>TCP level only</td><td>None across streams</td></tr>
<tr><td>Header compression</td><td>None</td><td>HPACK</td><td>QPACK</td></tr>
<tr><td>TLS</td><td>Optional</td><td>De facto required (browsers)</td><td>Mandatory, TLS 1.3 built in</td></tr>
<tr><td>New-conn setup</td><td>2–3 RTT</td><td>2–3 RTT</td><td>1 RTT / 0-RTT</td></tr>
<tr><td>Network change</td><td>Reconnect</td><td>Reconnect</td><td>Migrates (Connection ID)</td></tr>
</table>
<p>On paper the right-hand column wins every row. Does it win for your users?</p>`,
        he: `<p>ב-HTTP/2 התשובה היא <strong>ALPN</strong> (קיצור של Application-Layer Protocol Negotiation). בתוך ה-ClientHello של TLS הלקוח מציין <code>h2, http/1.1</code> והשרת בוחר אחד מהם, בלי סיבוב נוסף. לכן דפדפנים מדברים HTTP/2 רק מעל TLS ("h2"). הגרסה הלא מוצפנת, "<strong>h2c</strong>", משמשת רק בין שרתים, למשל gRPC בתוך mesh או תעבורה מ-Envoy ל-backend.</p>
<p>ל-HTTP/3 זה לא מספיק, כי ה-handshake הזה כבר רץ מעל TCP, ו-HTTP/3 צריך UDP. לכן השרת מפרסם את HTTP/3 ב-header בשם <strong>Alt-Svc</strong> בתוך תשובה רגילה: <code>alt-svc: h3=":443"; ma=86400</code>. בפעם הבאה הדפדפן מנסה QUIC ומריץ אותו במרוץ מול TCP (שיטה שנקראת "happy eyeballs"). אם UDP חסום, הוא נשאר בשקט על h2.</p>
<p>הביקור הראשון עדיין נשאר על TCP. את זה פותרת <strong>רשומת HTTPS ב-DNS</strong> (סוג 65, ממשפחת SVCB), שמפרסמת <code>alpn="h3,h2"</code> עוד לפני שיש connection כלשהו. הנה שלושת השלבים מול אתר אמיתי: הפרסום, חיבור שמכריח HTTP/3, ורשומת ה-DNS.</p>
<pre>$ curl -sI --http2 https://www.cloudflare.com | grep -i -E '^HTTP|alt-svc'
HTTP/2 200
alt-svc: h3=":443"; ma=86400

$ curl -v --http3-only https://www.cloudflare.com -o /dev/null 2&gt;&amp;1 | grep -E 'HTTP/3|Connected'
* Connected to www.cloudflare.com (104.16.124.96) port 443
* using HTTP/3
&lt; HTTP/3 200

$ dig +short www.cloudflare.com HTTPS
1 . alpn="h3,h2" ipv4hint=104.16.123.96,104.16.124.96</pre>
<p>התשובה הראשונה הגיעה ב-HTTP/2 ונשאה את ההזמנה ל-HTTP/3. הפקודה השנייה דילגה על ההזמנה וקיבלה <code>HTTP/3 200</code>. האחרונה מראה שהדפדפן יכול היה לדעת את זה כבר מה-DNS. הטבלה הבאה שמה את שלוש הגרסאות זו ליד זו. התחל מהשורה של HOL blocking, שמסכמת את הסיפור עד כאן:</p>
<table>
<tr><th></th><th>HTTP/1.1</th><th>HTTP/2</th><th>HTTP/3</th></tr>
<tr><td>Transport</td><td>TCP</td><td>TCP</td><td>QUIC מעל UDP</td></tr>
<tr><td>פורמט</td><td>טקסט</td><td>Frames בינאריים</td><td>Frames בינאריים (QUIC streams)</td></tr>
<tr><td>בקשות במקביל</td><td>~6 connections ל-host</td><td>הרבה streams, conn אחד</td><td>הרבה streams, conn אחד</td></tr>
<tr><td>HOL blocking</td><td>ברמת HTTP וגם TCP</td><td>רק ברמת TCP</td><td>אין בין streams</td></tr>
<tr><td>דחיסת headers</td><td>אין</td><td>HPACK</td><td>QPACK</td></tr>
<tr><td>TLS</td><td>אופציונלי</td><td>חובה דה-פקטו (דפדפנים)</td><td>חובה, TLS 1.3 מובנה</td></tr>
<tr><td>הקמת conn חדש</td><td>2–3 RTT</td><td>2–3 RTT</td><td>1 RTT / 0-RTT</td></tr>
<tr><td>החלפת רשת</td><td>מתחבר מחדש</td><td>מתחבר מחדש</td><td>עובר (Connection ID)</td></tr>
</table>
<p>על הנייר העמודה של HTTP/3 מנצחת בכל שורה. האם היא מנצחת גם אצל המשתמשים שלך?</p>`
      }
    },
    {
      h: { en: "Should you tick the box? What it means for your infra", he: "לסמן את ה-checkbox? מה זה אומר על התשתית שלך" },
      body: {
        en: `<p>It depends on the network between you and them. <strong>HTTP/3 wins big</strong> on mobile and lossy networks, for far-away users (high RTT), on pages with many small resources, for video start time, and for people who switch networks. Google reported ~8% lower search latency on desktop and up to ~16% at the tail, and YouTube saw ~15–18% less rebuffering. <strong>It barely matters</strong> between servers in a data center on a clean 0.1 ms network, where HTTP/2 (or gRPC) is fine and cheaper on CPU.</p>
<p>So the slow phones from the opening are exactly the right audience, and you can serve them without touching your pods. Let the CDN or edge LB (Cloudflare, CloudFront, Fastly, Google LB, Azure Front Door) speak HTTP/3 to users and HTTP/1.1 or h2 to your origin. If you run the edge yourself, this is what it looks like in nginx. Notice the two <code>listen</code> lines, one for TCP and one for QUIC:</p>
<pre># nginx: HTTP/2 + HTTP/3 at the edge (nginx &gt;= 1.25)
server {
    listen 443 ssl;
    listen 443 quic reuseport;
    http2 on;
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Alt-Svc 'h3=":443"; ma=86400' always;
    location / { proxy_pass http://app_backend; proxy_http_version 1.1; }
}</pre>
<p>Without the <code>Alt-Svc</code> line the QUIC listener would work and almost nobody would find it. Before you announce that it's on, go over the rest of the path:</p>
<ul>
<li><strong>Firewalls</strong>: open <strong>UDP 443</strong> inbound on the edge. Many corporate networks block it on their side; those clients fall back to h2, but measure how many.</li>
<li><strong>L4 load balancers</strong>: hashing on the 4-tuple breaks connection migration. QUIC-aware LBs route on the Connection ID (e.g. Katran, Cloudflare's Unimog, AWS NLB with QUIC passthrough).</li>
<li><strong>Old HTTP/1.1 tricks</strong>: remove domain sharding, which costs extra DNS + TLS and kills multiplexing. Sprites aren't needed either. Keep reasonable bundling, since bigger files compress better.</li>
<li><strong>Observability</strong>: log the negotiated protocol (<code>$server_protocol</code> in nginx, <code>%PROTOCOL%</code> in Envoy) and split latency by it.</li>
<li><strong>Timeouts &amp; limits</strong>: one h2 client can put 100 streams on one connection. Tune <code>max_concurrent_streams</code>, idle timeouts and requests per connection so it can't monopolize a backend, and know the 2023 "Rapid Reset" DDoS against h2 (CVE-2023-44487).</li>
</ul>
<p>Back to the two engineers. Tick the box at the edge, open UDP 443, and compare latency per protocol: the distant phones should improve, and office users on good fiber will hardly notice. What to remember is where the waiting happens: in HTTP/1.1 between requests, in HTTP/2 inside TCP, and in HTTP/3 only within the stream that lost a packet.</p>
<p>To see what happens inside the handshake, read <a href="#/lesson/net-http-tls">HTTP and TLS</a>. For connections that stay open and push data to the client, continue to <a href="#/lesson/pr-realtime-protocols">real-time protocols</a>.</p>`,
        he: `<p>זה תלוי ברשת שביניכם. <strong>HTTP/3 מנצח בגדול</strong> ברשתות סלולריות וברשתות שמאבדות packets, אצל משתמשים רחוקים (RTT גבוה), בדפים עם הרבה משאבים קטנים, בזמן ההתחלה של וידאו, ואצל אנשים שעוברים בין רשתות. Google דיווחה על ירידה של כ-8% ב-latency של החיפוש בדסקטופ ועד כ-16% ב-tail, וב-YouTube ירד ה-rebuffering בשיעור של 15% עד 18%. <strong>זה כמעט לא משנה</strong> בין שרתים באותו data center, על רשת נקייה של 0.1 ms. שם HTTP/2 (או gRPC) מספיק, וגם זול יותר ב-CPU.</p>
<p>כלומר, הטלפונים האיטיים מהפתיחה הם בדיוק הקהל הנכון, ואפשר לשרת אותם בלי לגעת ב-pods שלך. תן ל-CDN או ל-LB שב-edge (Cloudflare, CloudFront, Fastly, Google LB, Azure Front Door) לדבר HTTP/3 עם המשתמשים, ו-HTTP/1.1 או h2 עם ה-origin. אם אתה מפעיל את ה-edge בעצמך, ככה זה נראה ב-nginx. שים לב לשתי שורות ה-<code>listen</code>, אחת ל-TCP ואחת ל-QUIC:</p>
<pre># nginx: HTTP/2 + HTTP/3 at the edge (nginx &gt;= 1.25)
server {
    listen 443 ssl;
    listen 443 quic reuseport;
    http2 on;
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Alt-Svc 'h3=":443"; ma=86400' always;
    location / { proxy_pass http://app_backend; proxy_http_version 1.1; }
}</pre>
<p>בלי השורה של <code>Alt-Svc</code>, ה-listener של QUIC היה עובד וכמעט אף אחד לא היה מוצא אותו. לפני שאתה מכריז שזה פעיל, עבור על שאר המסלול:</p>
<ul>
<li><strong>Firewalls</strong>: פתח <strong>UDP 443</strong> לתעבורה נכנסת ב-edge. הרבה רשתות ארגוניות חוסמות אותו בצד שלהן. הלקוחות האלה חוזרים ל-h2, אבל מדוד כמה כאלה יש.</li>
<li><strong>L4 load balancers</strong>: חלוקה לפי hash של ה-4-tuple שוברת connection migration. LBs שמכירים QUIC מנתבים לפי ה-Connection ID (למשל Katran, או Unimog של Cloudflare, או AWS NLB עם QUIC passthrough).</li>
<li><strong>טריקים ישנים של HTTP/1.1</strong>: הסר domain sharding, שעולה בעוד DNS + TLS והורג את ה-multiplexing. גם sprites כבר לא נחוצים. השאר bundling סביר, כי קבצים גדולים נדחסים טוב יותר.</li>
<li><strong>Observability</strong>: רשום בלוג את הפרוטוקול שנבחר (<code>$server_protocol</code> ב-nginx, או <code>%PROTOCOL%</code> ב-Envoy) ופצל את ה-latency לפיו.</li>
<li><strong>Timeouts ומגבלות</strong>: לקוח h2 אחד יכול להעמיס 100 streams על connection אחד. כוון את <code>max_concurrent_streams</code>, את ה-idle timeouts ואת מספר הבקשות ל-connection, כדי שהוא לא ישתלט על backend. הכר גם את "Rapid Reset", מתקפת DDoS נגד h2 משנת 2023 (CVE-2023-44487).</li>
</ul>
<p>נחזור לשני המהנדסים. סמן את ה-checkbox ב-edge, פתח UDP 443, והשווה latency לפי פרוטוקול: הטלפונים הרחוקים אמורים להשתפר, ומשתמשים במשרד עם סיב טוב כמעט לא ירגישו. מה שצריך לזכור הוא איפה מחכים: ב-HTTP/1.1 בין בקשה לבקשה, ב-HTTP/2 בתוך TCP, וב-HTTP/3 רק בתוך ה-stream שאיבד packet.</p>
<p>כדי לראות מה קורה בתוך ה-handshake, קרא את השיעור על <a href="#/lesson/net-http-tls">HTTP ו-TLS</a>. על connections שנשארים פתוחים ודוחפים נתונים ללקוח, המשך אל השיעור על <a href="#/lesson/pr-realtime-protocols">פרוטוקולים בזמן אמת</a>.</p>`
      }
    }
  ],
  diagram: `NEW CONNECTION, time flows down (1 line ~ 1 one-way trip)

HTTP/2 + TLS 1.3 over TCP           HTTP/3 over QUIC
client            server            client            server
  |--- SYN ---------->|               |-- Initial(ClientHello+QUIC params) ->|
  |<-- SYN/ACK -------|               |<- Initial(ServerHello)+Handshake ----|
  |--- ACK + ClientHello ->|          |-- Finished + GET / (stream 0) ------>|
  |<-- ServerHello..Finished|         |<- 200 OK (stream 0) -----------------|
  |--- Finished + GET / --->|            = 1 RTT before request
  |<-- 200 OK --------------|         resumption: GET / rides in packet #1 (0-RTT)
     = 2 RTT before request

ONE LOST PACKET (stream 5 data):
  HTTP/2: [s1][s3][s5 X][s1][s3]  -> TCP holds s1,s3 too until s5 resent   (all wait)
  HTTP/3: [s1][s3][s5 X][s1][s3]  -> s1,s3 delivered now; only s5 waits    (one waits)`,
  handsOn: [
    { cmd: "curl -sI --http2 https://www.google.com | head -1; curl -sI --http1.1 https://www.google.com | head -1", what: { en: "Force each protocol version and compare the status line (HTTP/2 vs HTTP/1.1).", he: "מכריחים כל גרסת פרוטוקול ומשווים את שורת הסטטוס (HTTP/2 מול HTTP/1.1)." } },
    { cmd: "curl -sI https://www.cloudflare.com | grep -i alt-svc", what: { en: "See the Alt-Svc header a server uses to advertise HTTP/3.", he: "רואים את ה-header של Alt-Svc שבעזרתו שרת מפרסם HTTP/3." } },
    { cmd: "curl -v --http3-only https://www.cloudflare.com -o /dev/null 2>&1 | grep -i 'http/3'", what: { en: "Talk HTTP/3 over QUIC directly (needs a curl built with HTTP/3, e.g. recent Homebrew/Windows builds).", he: "מדברים HTTP/3 מעל QUIC ישירות (צריך curl שנבנה עם תמיכה ב-HTTP/3, למשל גרסאות עדכניות של Homebrew/Windows)." } },
    { cmd: "openssl s_client -connect www.google.com:443 -alpn h2,http/1.1 -servername www.google.com </dev/null 2>/dev/null | grep -E 'ALPN|Protocol'", what: { en: "Watch ALPN negotiation inside the TLS handshake: which protocol and TLS version the server picked.", he: "רואים את משא ומתן ה-ALPN בתוך ה-handshake של TLS: איזה פרוטוקול ואיזו גרסת TLS השרת בחר." } },
    { cmd: "curl -so /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\\n' https://example.com", what: { en: "Measure where connection time goes: DNS, TCP handshake, TLS handshake, time to first byte.", he: "מודדים לאן הולך זמן החיבור: DNS, handshake של TCP, handshake של TLS, וזמן עד ה-byte הראשון." } }
  ],
  mnemonic: {
    en: "1.1 = one Lane, 2 = many lanes in one Tunnel, 3 = many lanes, no tunnel (QUIC on UDP). 'Lost packet? h2 stops ALL, h3 stops ONE.'",
    he: "1.1 = נתיב אחד, 2 = הרבה נתיבים במנהרה אחת, 3 = הרבה נתיבים בלי מנהרה (QUIC על UDP). 'packet אבד? h2 עוצר את כולם, h3 עוצר אחד.'"
  },
  pitfalls: [
    { en: "Assuming HTTP/2 always beats HTTP/1.1. On lossy links its single TCP connection suffers HOL blocking for every stream; measure on real mobile networks.", he: "להניח ש-HTTP/2 תמיד מנצח את HTTP/1.1. ברשתות עם אובדן packets, ה-connection TCP היחיד שלו סובל מ-HOL blocking לכל ה-streams; תמדוד ברשתות סלולריות אמיתיות." },
    { en: "Putting gRPC behind an LB/proxy that downgrades to HTTP/1.1 toward the backend — gRPC needs end-to-end HTTP/2 (or a gRPC-aware proxy).", he: "לשים gRPC מאחורי LB/proxy שמוריד ל-HTTP/1.1 מול ה-backend — gRPC צריך HTTP/2 מקצה לקצה (או proxy שמבין gRPC)." },
    { en: "Enabling HTTP/3 but forgetting UDP 443 in the security group/firewall: clients silently fall back, nobody notices it never worked.", he: "להפעיל HTTP/3 ולשכוח לפתוח UDP 443 ב-security group/firewall: הלקוחות חוזרים בשקט ל-h2, ואף אחד לא שם לב שזה אף פעם לא עבד." },
    { en: "Accepting non-idempotent requests in TLS 1.3/QUIC 0-RTT early data — it can be replayed.", he: "לקבל בקשות לא אידמפוטנטיות ב-early data של 0-RTT ב-TLS 1.3/QUIC — אפשר לעשות להן replay." }
  ],
  interview: [
    { q: { en: "HTTP/2 already multiplexes. Why did we need HTTP/3?", he: "HTTP/2 כבר עושה multiplexing. למה היינו צריכים HTTP/3?" },
      a: { en: "HTTP/2 removed HOL blocking at the HTTP layer but runs over a single TCP connection, and TCP delivers one ordered byte stream — a lost packet stalls all streams. QUIC moves streams into the transport over UDP so loss only affects one stream, merges the TLS 1.3 handshake (1-RTT, 0-RTT on resume), and identifies connections by Connection ID so they survive network changes. It also lives in user space, so it can evolve without kernel and middlebox ossification.", he: "HTTP/2 הוריד HOL blocking ברמת HTTP אבל רץ על connection TCP אחד, ו-TCP מספק זרם bytes אחד מסודר — packet שאבד עוצר את כל ה-streams. QUIC מעביר את ה-streams לשכבת ה-transport מעל UDP, כך שאובדן משפיע רק על stream אחד, מאחד את ה-handshake של TLS 1.3 (1-RTT, 0-RTT בחידוש), ומזהה connections לפי Connection ID כך שהם שורדים החלפת רשת. הוא גם חי ב-user space, אז אפשר לפתח אותו בלי להיתקע בגלל ה-kernel ו-middleboxes." } },
    { q: { en: "You enable HTTP/2 on your edge and backend latency distribution becomes very uneven across pods. Why?", he: "הפעלת HTTP/2 ב-edge, ופתאום ההתפלגות של העומס בין ה-pods מאוד לא אחידה. למה?" },
      a: { en: "HTTP/2 (and gRPC) reuse one long-lived connection for many requests. An L4 load balancer balances connections, not requests, so a heavy client's thousands of requests all land on one pod. Fix: use an L7 HTTP/2-aware LB or service mesh (Envoy) that balances per request, client-side load balancing for gRPC, or cap connection age (max_connection_age) so clients reconnect and rebalance.", he: "HTTP/2 (ו-gRPC) משתמשים ב-connection ארוך אחד להרבה בקשות. LB ב-L4 מאזן connections, לא בקשות, אז אלפי הבקשות של לקוח כבד נוחתות כולן על pod אחד. פתרון: LB ב-L7 שמבין HTTP/2 או service mesh (Envoy) שמאזן לכל בקשה, client-side load balancing ל-gRPC, או הגבלת גיל ה-connection (max_connection_age) כדי שלקוחות יתחברו מחדש ויתאזנו." } },
    { q: { en: "How does a browser discover that a site supports HTTP/3?", he: "איך הדפדפן מגלה שאתר תומך ב-HTTP/3?" },
      a: { en: "Two ways: the Alt-Svc response header (h3=\":443\") on an earlier HTTP/1.1 or HTTP/2 response, after which the browser races QUIC against TCP; or the DNS HTTPS/SVCB record with alpn=\"h3,h2\" so even the first connection can try QUIC. ALPN in the TLS handshake chooses between h2 and http/1.1 over TCP.", he: "שתי דרכים: ה-header של Alt-Svc (h3=\":443\") בתשובת HTTP/1.1 או HTTP/2 קודמת, ואחרי זה הדפדפן מריץ QUIC במרוץ מול TCP; או רשומת HTTPS/SVCB ב-DNS עם alpn=\"h3,h2\" כך שאפילו ה-connection הראשון יכול לנסות QUIC. ALPN בתוך ה-handshake של TLS בוחר בין h2 ל-http/1.1 מעל TCP." } }
  ],
  quiz: [
    { q: { en: "What does HTTP/2 still suffer from that HTTP/3 fixes?", he: "ממה HTTP/2 עדיין סובל ש-HTTP/3 מתקן?" },
      options: [
        { en: "Lack of header compression", he: "חוסר בדחיסת headers" },
        { en: "TCP-level head-of-line blocking across all streams", he: "HOL blocking ברמת TCP על כל ה-streams" },
        { en: "Only one request per connection", he: "רק בקשה אחת לכל connection" },
        { en: "No support for TLS", he: "אין תמיכה ב-TLS" }
      ], answer: 1,
      explain: { en: "HTTP/2 multiplexes streams over one TCP byte stream; a single lost packet stalls everything. QUIC has per-stream loss recovery.", he: "HTTP/2 מבצע multiplexing של streams מעל זרם bytes אחד של TCP; packet אחד שאבד עוצר הכול. ב-QUIC התאוששות מאובדן היא לכל stream בנפרד." } },
    { q: { en: "Which transport does HTTP/3 use?", he: "באיזה transport משתמש HTTP/3?" },
      options: [
        { en: "TCP with TLS 1.2", he: "TCP עם TLS 1.2" },
        { en: "SCTP", he: "SCTP" },
        { en: "QUIC over UDP, with TLS 1.3 built in", he: "QUIC מעל UDP, עם TLS 1.3 מובנה" },
        { en: "Raw IP", he: "IP גולמי" }
      ], answer: 2,
      explain: { en: "HTTP/3 = HTTP over QUIC; QUIC runs on UDP and integrates the TLS 1.3 handshake.", he: "HTTP/3 = HTTP מעל QUIC; QUIC רץ על UDP ומשלב בתוכו את ה-handshake של TLS 1.3." } },
    { q: { en: "Why is domain sharding (img1/img2/img3.cdn.com) an anti-pattern with HTTP/2?", he: "למה domain sharding (img1/img2/img3.cdn.com) הוא anti-pattern ב-HTTP/2?" },
      options: [
        { en: "HTTP/2 forbids multiple hostnames", he: "HTTP/2 אוסר על כמה hostnames" },
        { en: "It adds DNS + TLS handshakes and splits traffic across connections, defeating multiplexing and header compression", he: "זה מוסיף handshakes של DNS ו-TLS ומפצל תעבורה בין connections, מה שמבטל את ה-multiplexing ואת דחיסת ה-headers" },
        { en: "CDNs don't support subdomains", he: "CDNs לא תומכים ב-subdomains" },
        { en: "It breaks cookies", he: "זה שובר cookies" }
      ], answer: 1,
      explain: { en: "Sharding was a hack for HTTP/1.1's ~6-connection limit. With h2 one connection carries everything; more hosts = more handshakes and worse compression/prioritization.", he: "Sharding היה טריק נגד מגבלת ~6 ה-connections של HTTP/1.1. ב-h2 connection אחד נושא הכול; יותר hosts = יותר handshakes ודחיסה/תעדוף גרועים יותר." } },
    { q: { en: "Which requests are safe to send as 0-RTT early data?", he: "אילו בקשות בטוח לשלוח כ-early data ב-0-RTT?" },
      options: [
        { en: "Any request — it's encrypted", he: "כל בקשה — היא מוצפנת" },
        { en: "Only POST requests", he: "רק בקשות POST" },
        { en: "Only idempotent requests like GET, because early data can be replayed", he: "רק בקשות אידמפוטנטיות כמו GET, כי אפשר לעשות replay ל-early data" },
        { en: "None — 0-RTT is disabled in HTTP/3", he: "אף אחת — 0-RTT כבוי ב-HTTP/3" }
      ], answer: 2,
      explain: { en: "An attacker can capture and resend 0-RTT data. Servers reject or 425 non-idempotent early requests.", he: "תוקף יכול ללכוד ולשלוח שוב נתוני 0-RTT. שרתים דוחים בקשות early לא אידמפוטנטיות או מחזירים 425." } }
  ],
  related: ["net-http-tls", "net-osi-tcpip", "net-load-balancing", "net-proxies-cdn", "pr-realtime-protocols", "pr-integration-styles"]
});

INFRA.lessons.push({
  id: "pr-email-sms",
  track: "principal",
  order: 51,
  icon: "✉️",
  level: 3,
  minutes: 16,
  title: { en: "Email, SMS & Push: SMTP, SPF/DKIM/DMARC, SMPP, OTPs and Notification Systems", he: "מייל, SMS ו-Push: SMTP, SPF/DKIM/DMARC, SMPP, OTP ומערכות התראות" },
  tldr: {
    en: "Sending a message is easy; getting it delivered is the job. Email lives or dies by SPF/DKIM/DMARC and reputation, SMS by carrier registration and fraud control, push by device tokens — and all three belong behind one idempotent, queue-based notification service with preferences and fallbacks.",
    he: "לשלוח הודעה זה קל; לגרום לה להגיע — זו העבודה. מייל חי או מת לפי SPF/DKIM/DMARC והמוניטין, SMS לפי רישום מול ה-carriers ושליטה בהונאות, push לפי device tokens — ושלושתם צריכים לשבת מאחורי notification service אחד, אידמפוטנטי, מבוסס תור, עם העדפות ו-fallbacks."
  },
  intro: {
    en: `<p>Support forwards you three complaints on one morning. Password-reset emails land in spam since marketing sent a big newsletter. A customer got the same "your order shipped" text three times. And finance asks why the SMS bill jumped overnight, with most of the messages going to a country where you have no customers.</p>
<p>The code that sends the messages works fine. The trouble is in everything between "sent" and "delivered": identity, reputation, carriers and retries. We'll follow an email to the inbox, then a text and a push to a phone, and end with one service that handles all three. By then you'll be able to explain each complaint and prevent it.</p>`,
    he: `<p>בבוקר אחד התמיכה מעבירה אליך שלוש תלונות. מיילים של איפוס סיסמה נוחתים ב-spam מאז שהשיווק שלח ניוזלטר גדול. לקוח קיבל שלוש פעמים את אותו SMS, "ההזמנה שלך נשלחה". ובכספים שואלים למה חשבון ה-SMS קפץ בן לילה, כשרוב ההודעות הלכו למדינה שאין לך בה לקוחות.</p>
<p>הקוד ששולח את ההודעות עובד מצוין. הבעיה נמצאת בכל מה שבין "נשלח" ל"נמסר": זהות, מוניטין, מפעילות סלולר ו-retries. נלווה מייל עד ה-inbox, אחר כך SMS ו-push עד הטלפון, ונסיים בשירות אחד שמטפל בשלושתם. עד אז תוכל להסביר כל אחת מהתלונות ולמנוע אותה.</p>`
  },
  analogy: {
    en: "Email is the postal system: SMTP is the trucks between post offices, MX records are the address of the recipient's post office, and IMAP is the mailbox at home. SPF is the list of post offices allowed to send letters in your name, DKIM is a wax seal only you can stamp, and DMARC is your instruction to the receiving post office: 'if the seal is missing, throw it away'. SMS is a courier who hands the envelope through 3 middlemen (your app → aggregator → carrier → phone) — fast, but every middleman charges, and if you don't register as a known business they stop accepting your envelopes.",
    he: "מייל זה דואר ישראל: SMTP הן המשאיות בין סניפי הדואר, רשומות MX הן הכתובת של סניף הדואר של הנמען, ו-IMAP הוא תיבת הדואר בבית. SPF זו רשימת הסניפים שמותר להם לשלוח מכתבים בשמך, DKIM זה חותם שעווה שרק אתה יכול להטביע, ו-DMARC זו ההוראה שלך לסניף המקבל: 'אם אין חותם — לזרוק'. SMS זה שליח שמעביר את המעטפה דרך 3 מתווכים (האפליקציה ← aggregator ← carrier ← טלפון) — מהיר, אבל כל מתווך גובה, ואם לא נרשמת כעסק מוכר הם מפסיקים לקבל את המעטפות שלך."
  },
  sections: [
    {
      h: { en: "How an email actually moves", he: "איך מייל באמת זז" },
      body: {
        en: `<p>Your app doesn't deliver email. It hands the message to a provider such as SES or SendGrid, and the provider looks up the recipient domain's <strong>MX</strong> record in DNS to find its mail server (MTA). There, at Gmail for example, the message passes checks of SPF, DKIM, DMARC, IP reputation and content before it reaches the inbox.</p>
<p>All of this pushing is done by <strong>SMTP</strong> (Simple Mail Transfer Protocol). <em>Reading</em> mail is a separate job: <strong>IMAP</strong> (port 993 with TLS) keeps it on the server and syncs folders across devices, while the older <strong>POP3</strong> (995) downloads and usually deletes. For sending, three ports matter, and only one is meant for servers talking to servers:</p>
<table>
<tr><th>Port</th><th>Use</th></tr>
<tr><td>25</td><td>Server-to-server relay (MTA → MTA). Blocked outbound by most clouds (AWS, GCP, Azure) to stop spam.</td></tr>
<tr><td>587</td><td>Submission: your app/client → your mail provider, with STARTTLS + AUTH. <strong>Use this.</strong></td></tr>
<tr><td>465</td><td>Submission over implicit TLS (SMTPS) — re-standardized in RFC 8314, also fine.</td></tr>
</table>
<p>So a direct connection to port 25 from your cloud VM will most likely hang. Use 587. Here is the MX lookup, and then a full SMTP conversation (C is the client, S the server). Look for the two sender addresses:</p>
<pre>$ dig +short MX gmail.com
5 gmail-smtp-in.l.google.com.
10 alt1.gmail-smtp-in.l.google.com.

S: 220 smtp.example.net ESMTP
C: EHLO app01.shop.example.com
S: 250-STARTTLS
S: 250 AUTH PLAIN LOGIN
C: STARTTLS            (... TLS handshake, EHLO again, AUTH ...)
C: MAIL FROM:&lt;bounces@mail.shop.example.com&gt;      &lt;- envelope sender (Return-Path)
C: RCPT TO:&lt;dana@gmail.com&gt;
C: DATA
S: 354 End data with &lt;CR&gt;&lt;LF&gt;.&lt;CR&gt;&lt;LF&gt;
C: From: Shop &lt;orders@shop.example.com&gt;           &lt;- header From (what users see)
C: To: dana@gmail.com
C: Subject: Your order #81 shipped
C: Message-ID: &lt;o-81-shipped@shop.example.com&gt;
C:
C: Hi Dana, ...
C: .
S: 250 2.0.0 OK queued as 7A1F
C: QUIT</pre>
<p>The client introduces itself, upgrades to TLS, logs in, and gives the sender and recipient. Only after <code>DATA</code> comes the message itself, with its own headers. SMTP never compares the two parts.</p>
<blockquote>💡 Real world: there are <strong>two "from" addresses</strong>. The envelope <code>MAIL FROM</code> is where bounces go, and SPF checks it. The header <code>From:</code> is what users see, and DMARC protects it. Phishing lives in the gap between them.</blockquote>
<p>Anyone can type any address after <code>From:</code>. So how does Gmail know this one is really yours?</p>`,
        he: `<p>האפליקציה שלך לא מוסרת מיילים בעצמה. היא נותנת את ההודעה לספק כמו SES או SendGrid, והספק מחפש ב-DNS את רשומת ה-<strong>MX</strong> של הדומיין של הנמען כדי למצוא את שרת הדואר שלו (MTA). שם, למשל אצל Gmail, ההודעה עוברת בדיקות של SPF, DKIM, DMARC, מוניטין ה-IP והתוכן, ורק אז מגיעה ל-inbox.</p>
<p>את כל הדחיפה הזאת עושה <strong>SMTP</strong> (קיצור של Simple Mail Transfer Protocol). <em>קריאת</em> הדואר היא עבודה נפרדת: <strong>IMAP</strong> (פורט 993 עם TLS) משאיר אותו בשרת ומסנכרן תיקיות בין מכשירים, ו-<strong>POP3</strong> הישן יותר (פורט 995) מוריד אותו ובדרך כלל מוחק. לשליחה חשובים שלושה פורטים, ורק אחד מהם נועד לשיחה בין שרתים:</p>
<table>
<tr><th>פורט</th><th>שימוש</th></tr>
<tr><td>25</td><td>Relay בין שרתים (MTA ← MTA). חסום ליציאה ברוב העננים (AWS, GCP, Azure) כדי לעצור spam.</td></tr>
<tr><td>587</td><td>Submission: האפליקציה/הלקוח ← ספק המייל שלך, עם STARTTLS + AUTH. <strong>להשתמש בזה.</strong></td></tr>
<tr><td>465</td><td>Submission מעל TLS מובלע (SMTPS) — חזר לתקן ב-RFC 8314, גם בסדר.</td></tr>
</table>
<p>לכן חיבור ישיר לפורט 25 מ-VM בענן כנראה פשוט ייתקע. השתמש ב-587. הנה חיפוש ה-MX, ואחריו שיחת SMTP מלאה (האות C היא הלקוח, והאות S היא השרת). חפש את שתי כתובות השולח:</p>
<pre>$ dig +short MX gmail.com
5 gmail-smtp-in.l.google.com.
10 alt1.gmail-smtp-in.l.google.com.

S: 220 smtp.example.net ESMTP
C: EHLO app01.shop.example.com
S: 250-STARTTLS
S: 250 AUTH PLAIN LOGIN
C: STARTTLS            (... TLS handshake, EHLO again, AUTH ...)
C: MAIL FROM:&lt;bounces@mail.shop.example.com&gt;      &lt;- envelope sender (Return-Path)
C: RCPT TO:&lt;dana@gmail.com&gt;
C: DATA
S: 354 End data with &lt;CR&gt;&lt;LF&gt;.&lt;CR&gt;&lt;LF&gt;
C: From: Shop &lt;orders@shop.example.com&gt;           &lt;- header From (what users see)
C: To: dana@gmail.com
C: Subject: Your order #81 shipped
C: Message-ID: &lt;o-81-shipped@shop.example.com&gt;
C:
C: Hi Dana, ...
C: .
S: 250 2.0.0 OK queued as 7A1F
C: QUIT</pre>
<p>הלקוח מציג את עצמו, משדרג ל-TLS, מזדהה, ומוסר את השולח ואת הנמען. רק אחרי <code>DATA</code> מגיעה ההודעה עצמה, עם headers משלה. ב-SMTP אף אחד לא משווה בין שני החלקים.</p>
<blockquote>💡 מהשטח: יש כאן <strong>שתי כתובות "from"</strong>. לכתובת ה-<code>MAIL FROM</code> של המעטפה חוזרים ה-bounces, ואותה SPF בודק. את ה-<code>From:</code> שב-header רואים המשתמשים, ועליו מגן DMARC. ה-Phishing חי בפער שביניהן.</blockquote>
<p>כל אחד יכול לכתוב כל כתובת אחרי <code>From:</code>. אז איך Gmail יודע שהכתובת הזאת באמת שלך?</p>`
      }
    },
    {
      h: { en: "SPF, DKIM, DMARC: proving the mail is really yours", he: "שלוש רשומות שמוכיחות שהמייל באמת שלך: SPF, DKIM, DMARC" },
      body: {
        en: `<p>You publish the proof in DNS, in three records that build on each other.</p>
<p><strong>SPF</strong> lists which IPs and providers may send for the <em>envelope</em> domain. It allows at most <strong>10 DNS lookups</strong>, and every <code>include:</code> counts; go over and SPF returns permerror. It also breaks when a message is forwarded, because the forwarding server isn't on your list.</p>
<p><strong>DKIM</strong> survives forwarding, since it travels with the message. The provider signs the headers and body with a private key, and receivers fetch the public key from <code>selector._domainkey.domain</code>. Use 2048-bit keys and rotate them.</p>
<p>Neither says anything about the address users see. <strong>DMARC</strong>, a TXT record at <code>_dmarc.domain</code>, closes the gap: it passes if SPF <em>or</em> DKIM passes <strong>and is aligned</strong> with the visible <code>From:</code> domain. It also tells receivers what to do on failure (<code>p=none → quarantine → reject</code>) and where to send daily aggregate reports (<code>rua=</code>). Here are the three records, followed by Gmail's verdict on one message:</p>
<pre>mail.shop.example.com.          TXT "v=spf1 include:amazonses.com include:sendgrid.net -all"
s1._domainkey.shop.example.com. TXT "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOC..."
_dmarc.shop.example.com.        TXT "v=DMARC1; p=quarantine; rua=mailto:dmarc@shop.example.com; adkim=r; aspf=r"

Received header at Gmail:
Authentication-Results: mx.google.com;
   dkim=pass header.i=@shop.example.com header.s=s1;
   spf=pass smtp.mailfrom=mail.shop.example.com;
   dmarc=pass (p=QUARANTINE) header.from=shop.example.com</pre>
<p>SPF passed for <code>mail.shop.example.com</code>, the envelope domain, which is why its record sits on that name. The visible address uses <code>shop.example.com</code>. They still count as aligned because <code>aspf=r</code> is relaxed mode, where a shared organizational domain is enough. When mail goes missing, this <code>Authentication-Results</code> header is the first thing to read.</p>
<blockquote>⚠️ Production tip: since February 2024 <strong>Gmail and Yahoo require</strong> SPF + DKIM + a DMARC record from bulk senders (5,000+/day), plus one-click unsubscribe (<code>List-Unsubscribe-Post</code>) and a spam-complaint rate under <strong>0.3%</strong> (target &lt; 0.1%). Start DMARC at <code>p=none</code>, read reports for 2–4 weeks to find every legit sender (CRM, billing system, HR tool…), and only then tighten to quarantine/reject.</blockquote>
<p>Now Gmail knows who you are. It still has to decide whether it likes you.</p>`,
        he: `<p>את ההוכחה מפרסמים ב-DNS, בשלוש רשומות שנבנות זו על זו.</p>
<p><strong>SPF</strong> מפרט אילו IPs ואילו ספקים רשאים לשלוח בשם הדומיין של <em>המעטפה</em>. מותרים בו לכל היותר <strong>10 חיפושי DNS</strong>, וכל <code>include:</code> נספר. מעבר לזה SPF מחזיר permerror. הוא גם נשבר כשמעבירים הודעה הלאה (forwarding), כי השרת המעביר לא נמצא ברשימה שלך.</p>
<p><strong>DKIM</strong> שורד forwarding, כי הוא נוסע עם ההודעה. הספק חותם על ה-headers ועל ה-body במפתח פרטי, והצד המקבל מביא את המפתח הציבורי מ-<code>selector._domainkey.domain</code>. השתמש במפתחות של 2048 ביט והחלף אותם מדי פעם.</p>
<p>שניהם לא אומרים דבר על הכתובת שהמשתמש רואה. את הפער הזה סוגר <strong>DMARC</strong>, רשומת TXT תחת <code>_dmarc.domain</code>. הוא עובר אם SPF <em>או</em> DKIM עבר, <strong>והדומיין שנבדק תואם (aligned)</strong> לדומיין שב-<code>From:</code> הגלוי. הוא גם אומר לצד המקבל מה לעשות בכישלון (<code>p=none → quarantine → reject</code>) ולאן לשלוח דוחות מסכמים יומיים (<code>rua=</code>). הנה שלוש הרשומות, ואחריהן פסק הדין של Gmail על הודעה אחת:</p>
<pre>mail.shop.example.com.          TXT "v=spf1 include:amazonses.com include:sendgrid.net -all"
s1._domainkey.shop.example.com. TXT "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOC..."
_dmarc.shop.example.com.        TXT "v=DMARC1; p=quarantine; rua=mailto:dmarc@shop.example.com; adkim=r; aspf=r"

Received header at Gmail:
Authentication-Results: mx.google.com;
   dkim=pass header.i=@shop.example.com header.s=s1;
   spf=pass smtp.mailfrom=mail.shop.example.com;
   dmarc=pass (p=QUARANTINE) header.from=shop.example.com</pre>
<p>SPF עבר עבור <code>mail.shop.example.com</code>, הדומיין של המעטפה, ולכן הרשומה שלו יושבת על השם הזה. הכתובת הגלויה משתמשת ב-<code>shop.example.com</code>. הם עדיין נחשבים תואמים, כי <code>aspf=r</code> הוא מצב relaxed, שבו מספיק דומיין ארגוני משותף. כשמיילים נעלמים, ה-header הזה, <code>Authentication-Results</code>, הוא הדבר הראשון לקרוא.</p>
<blockquote>⚠️ טיפ לפרודקשן: מאז פברואר 2024 <strong>Gmail ו-Yahoo דורשים</strong> מ-bulk senders (מעל 5,000 הודעות ביום) SPF + DKIM + רשומת DMARC, וגם הסרה בלחיצה אחת (<code>List-Unsubscribe-Post</code>) ושיעור תלונות spam מתחת ל-<strong>0.3%</strong> (כדאי לכוון אל מתחת ל-0.1%). התחל את DMARC ב-<code>p=none</code>, קרא דוחות במשך שבועיים עד ארבעה כדי למצוא כל שולח לגיטימי (CRM, מערכת חיוב, כלי HR ועוד), ורק אז הדק ל-quarantine ול-reject.</blockquote>
<p>עכשיו Gmail יודע מי אתה. הוא עוד צריך להחליט אם הוא סומך עליך.</p>`
      }
    },
    {
      h: { en: "Reputation: why real mail still lands in spam", he: "מוניטין: למה גם מייל אמיתי נוחת ב-spam" },
      body: {
        en: `<p><strong>Reputation</strong> is kept per sending IP <em>and</em> per domain, and it explains the first complaint. The newsletter drew spam reports, and the password resets went out from the same address and paid for it. Separate the streams: transactional mail (receipts, password resets, OTP) on <code>mail.shop.com</code>, marketing on <code>news.shop.com</code>, with different IPs.</p>
<p>A new dedicated IP has no reputation, so <strong>warm it up</strong>: e.g. 200/day, doubling every day or two over 4–6 weeks, starting with your most engaged users. If you send little (&lt; ~100k/month), use the provider's shared pool instead.</p>
<p>Then listen to what comes back, because sending again to people who can't or won't receive hurts you. Keep a <strong>suppression list</strong> and check it before every send:</p>
<ul>
<li><strong>Hard bounce</strong> (5xx: user unknown, domain doesn't exist): suppress immediately and forever.</li>
<li><strong>Soft bounce</strong> (4xx: mailbox full, greylisting, rate-limited): retry with backoff, suppress after N days.</li>
<li><strong>Complaint</strong> ("mark as spam"), which arrives through a feedback loop (FBL): suppress.</li>
</ul>
<p>List hygiene does the rest: double opt-in, dropping users who haven't opened in 6–12 months, a <code>List-Unsubscribe</code> header, and never buying lists. A provider handles much of the mechanics, and the main ones differ mostly in focus:</p>
<table>
<tr><th>Provider</th><th>Sweet spot</th></tr>
<tr><td>Amazon SES</td><td>Cheapest at scale (~$0.10 / 1,000 à la carte; new accounts start on the Essentials plan at $0.16), DIY-ish, needs sandbox exit</td></tr>
<tr><td>SendGrid (Twilio)</td><td>Full-featured, templates, marketing + transactional</td></tr>
<tr><td>Mailgun</td><td>Developer-focused API, good logs/validation</td></tr>
<tr><td>Postmark</td><td>Transactional-only, very fast delivery, strict about marketing</td></tr>
</table>
<blockquote>💡 Real world: <strong>don't run your own outbound mail server.</strong> Cloud IPs start with a bad reputation, port 25 is blocked, and you'd own PTR records, blocklists (Spamhaus), FBLs, warmup and bounce parsing. A provider is ~$100/month for a million emails, cheaper than one engineer-day. Your job is the integration: webhooks for <code>delivered/bounced/complained/opened</code> events into your own DB.</blockquote>
<p>With email, abuse costs you reputation. With SMS it costs money, message by message.</p>`,
        he: `<p><strong>מוניטין</strong> נשמר לכל IP שולח <em>וגם</em> לכל דומיין, והוא מסביר את התלונה הראשונה. הניוזלטר משך דיווחי spam, ואיפוסי הסיסמה יצאו מאותה כתובת ושילמו את המחיר. הפרד בין הזרמים: מיילים transactional (קבלות, איפוס סיסמה, OTP) על <code>mail.shop.com</code>, ושיווק על <code>news.shop.com</code>, עם IPs שונים.</p>
<p>ל-IP ייעודי חדש אין מוניטין, ולכן <strong>מחממים אותו</strong>: למשל 200 הודעות ביום, והכפלה כל יום או יומיים לאורך 4 עד 6 שבועות, כשמתחילים מהמשתמשים הכי מעורבים. אם אתה שולח מעט (פחות מ-100K בחודש, בערך), השתמש ב-pool המשותף של הספק.</p>
<p>אחר כך הקשב למה שחוזר, כי שליחה חוזרת לאנשים שלא יכולים או לא רוצים לקבל פוגעת בך. החזק <strong>suppression list</strong> ובדוק אותה לפני כל שליחה:</p>
<ul>
<li><strong>Hard bounce</strong> (שגיאת 5xx: משתמש לא קיים, דומיין לא קיים): חסום מיד ולתמיד.</li>
<li><strong>Soft bounce</strong> (שגיאת 4xx: תיבה מלאה, greylisting, הגבלת קצב): נסה שוב עם backoff, וחסום אחרי N ימים.</li>
<li><strong>תלונה</strong> ("סמן כ-spam"), שמגיעה דרך feedback loop (FBL): חסום.</li>
</ul>
<p>את השאר עושה היגיינה של הרשימה: double opt-in, הורדה של משתמשים שלא פתחו מייל כבר 6 עד 12 חודשים, header של <code>List-Unsubscribe</code>, ואף פעם לא לקנות רשימות. הספק מטפל בחלק גדול מהמכניקה, והספקים המרכזיים נבדלים בעיקר במיקוד:</p>
<table>
<tr><th>ספק</th><th>מתאים ל-</th></tr>
<tr><td>Amazon SES</td><td>הכי זול בסקייל (בערך $0.10 ל-1,000 בתמחור à la carte; חשבון חדש מתחיל בתוכנית Essentials, שעולה $0.16), די DIY, צריך לצאת מה-sandbox</td></tr>
<tr><td>SendGrid (Twilio)</td><td>מלא פיצ'רים, templates, marketing + transactional</td></tr>
<tr><td>Mailgun</td><td>API ממוקד מפתחים, לוגים ו-validation טובים</td></tr>
<tr><td>Postmark</td><td>רק transactional, מסירה מהירה מאוד, קפדני לגבי marketing</td></tr>
</table>
<blockquote>💡 מהשטח: <strong>אל תריץ שרת משלך למייל יוצא.</strong> IPs של ענן מתחילים עם מוניטין גרוע, פורט 25 חסום, ותהיה אחראי גם על רשומות PTR, blocklists (Spamhaus), FBLs, warmup ופענוח bounces. ספק עולה בערך $100 בחודש למיליון מיילים, פחות מיום עבודה אחד של מהנדס. העבודה שלך היא האינטגרציה: webhooks שמכניסים אירועי <code>delivered/bounced/complained/opened</code> ל-DB שלך.</blockquote>
<p>במייל, ניצול לרעה עולה לך במוניטין. ב-SMS הוא עולה בכסף, הודעה אחרי הודעה.</p>`
      }
    },
    {
      h: { en: "SMS: middlemen, 70 characters, and the bill", he: "SMS: מתווכים, 70 תווים, והחשבון" },
      body: {
        en: `<p>An SMS passes through more hands than an email. Your app calls a provider's REST API (<strong>Twilio, Vonage, AWS SNS/End User Messaging, Infobip, Bird, formerly MessageBird</strong>), which passes the text through an aggregator to the carrier over <strong>SMPP</strong> (Short Message Peer-to-Peer, a TCP protocol). The carrier's SMSC sends it to the handset. Delivery receipts (DLRs) come back the same way to your webhook, but many carriers send them late, wrong, or not at all.</p>
<p>First you choose who the message is from: a <strong>long code</strong> (normal number), a <strong>short code</strong> (5–6 digits, high throughput, expensive, US/CA), a toll-free number, or an <strong>alphanumeric sender ID</strong> ("MyShop", one-way, allowed in Israel/EU, not in the US). Carriers may want to know you too. In the US, application traffic on long codes needs <strong>A2P 10DLC</strong> brand + campaign registration, and unregistered traffic is filtered or blocked. India (DLT) and others register templates.</p>
<p>The price is per <strong>segment</strong>, ~$0.005–0.10+ by country. With the GSM-7 alphabet a segment holds <strong>160 chars</strong> (153 when messages are concatenated). One emoji or Hebrew letter switches the message to UCS-2, and it drops to <strong>70 chars</strong> (67 concatenated). A 200-char Hebrew message is therefore 3 segments, at 3x the price.</p>
<p>That brings us to finance's question. In <strong>SMS pumping</strong> (toll fraud), bots request OTPs for premium numbers in expensive countries, and the attacker gets a share of the revenue. Twitter reported losing ~$60M/year to it. Your OTP endpoint is the open door, so protect both the sending and the code:</p>
<ul>
<li><strong>Sending</strong>: a country allowlist, rate limits per phone/IP/account (e.g. 3 per 10 min) and per number prefix, CAPTCHA before the send, and alerts on unusual spend.</li>
<li><strong>The code</strong>: 6 digits, expiry of 5–10 min, max ~5 verify attempts, stored only as a <em>hash</em>. Include the domain for WebOTP/autofill (<code>@shop.example.com #123456</code>).</li>
<li><strong>Alternatives</strong>: a verify API (Twilio Verify, AWS), or better, TOTP/passkeys where possible.</li>
</ul>
<p>Two other channels reach the same phone: the WhatsApp Business API (template messages, priced per delivered message since July 2025, huge in Israel/LatAm/India) and RCS (rich SMS on Android and iOS 18+).</p>
<blockquote>⚠️ Production tip: SMS has <strong>no delivery guarantee and no ordering guarantee</strong>, and the DLR may lie. Never let a critical flow depend on SMS alone: offer a fallback (voice call OTP, email, authenticator app) and a "resend" with cooldown.</blockquote>
<p>A fallback means one place that knows all the channels. We also still owe an answer about the text that arrived three times.</p>`,
        he: `<p>SMS עובר דרך יותר ידיים ממייל. האפליקציה קוראת ל-REST API של ספק, למשל <strong>Twilio</strong> או <strong>Vonage</strong>, השירותים SNS או End User Messaging של AWS, וגם <strong>Infobip</strong> או <strong>Bird</strong> (שנקרא בעבר MessageBird). הספק מעביר את ההודעה דרך aggregator אל מפעילת הסלולר (carrier) ב-<strong>SMPP</strong> (קיצור של Short Message Peer-to-Peer, פרוטוקול מעל TCP), וה-SMSC של המפעילה שולח אותה למכשיר. אישורי מסירה (DLRs) חוזרים באותה דרך אל ה-webhook שלך, אבל הרבה מפעילות שולחות אותם באיחור, עם מידע שגוי, או בכלל לא.</p>
<p>קודם בוחרים ממי ההודעה: <strong>long code</strong> (מספר רגיל), <strong>short code</strong> (מספר של 5 או 6 ספרות, throughput גבוה, יקר, בארה"ב ובקנדה), מספר toll-free, או <strong>alphanumeric sender ID</strong> (שם כמו "MyShop", חד-כיווני, מותר בישראל ובאירופה, אסור בארה"ב). גם המפעילות רוצות לפעמים להכיר אותך. בארה"ב, תעבורה של אפליקציות על long codes דורשת רישום <strong>A2P 10DLC</strong> של brand ושל campaign, ותעבורה לא רשומה מסוננת או נחסמת. בהודו (DLT) ובמדינות נוספות רושמים templates.</p>
<p>משלמים לפי <strong>segment</strong>, בערך בין $0.005 ל-$0.10 ויותר, תלוי במדינה. באלפבית GSM-7 נכנסים ב-segment אחד <strong>160 תווים</strong> (או 153 כשמשרשרים הודעות). אימוג'י אחד או אות עברית אחת מעבירים את ההודעה ל-UCS-2, ואז נכנסים רק <strong>70 תווים</strong> (או 67 בשרשור). לכן הודעה בעברית של 200 תווים היא 3 segments, ועולה פי 3.</p>
<p>וזה מביא אותנו לשאלה של הכספים. ב-<strong>SMS pumping</strong> (נקרא גם toll fraud) בוטים מבקשים OTPs למספרי פרימיום במדינות יקרות, והתוקף מקבל נתח מההכנסה. Twitter דיווחה על הפסד של בערך $60M בשנה מזה. ה-endpoint של ה-OTP הוא הדלת הפתוחה, ולכן צריך להגן גם על השליחה וגם על הקוד:</p>
<ul>
<li><strong>השליחה</strong>: רשימת מדינות מותרות, rate limit לכל טלפון, IP וחשבון (למשל 3 ל-10 דקות) וגם לכל קידומת, CAPTCHA לפני השליחה, והתראות על הוצאה חריגה.</li>
<li><strong>הקוד</strong>: 6 ספרות, תפוגה של 5 עד 10 דקות, מקסימום 5 ניסיונות אימות בערך, ושמירה רק כ-<em>hash</em>. כלול את הדומיין בשביל WebOTP ו-autofill (<code>@shop.example.com #123456</code>).</li>
<li><strong>חלופות</strong>: verify API (למשל Twilio Verify, או של AWS), ועדיף TOTP או passkeys כשאפשר.</li>
</ul>
<p>יש עוד שני ערוצים לאותו טלפון: WhatsApp Business API (הודעות template, תמחור לפי הודעה שנמסרה מאז יולי 2025, ענק בישראל, באמריקה הלטינית ובהודו), ו-RCS (SMS עשיר באנדרואיד, וב-iOS מגרסה 18).</p>
<blockquote>⚠️ טיפ לפרודקשן: ל-SMS <strong>אין הבטחת מסירה ואין הבטחת סדר</strong>, וה-DLR יכול לשקר. אל תבנה flow קריטי שתלוי רק ב-SMS: תן fallback (קוד בשיחה קולית, מייל, אפליקציית authenticator) וכפתור "שלח שוב" עם cooldown.</blockquote>
<p>בשביל fallback צריך מקום אחד שמכיר את כל הערוצים. ואנחנו עדיין חייבים תשובה על ה-SMS שהגיע שלוש פעמים.</p>`
      }
    },
    {
      h: { en: "Push, and one service for all the channels", he: "ה-push, ושירות אחד לכל הערוצים" },
      body: {
        en: `<p>The last channel is <strong>push</strong>. Here too your backend never talks to the phone. The app registers a <strong>device token</strong>, and you send to it through <strong>APNs</strong> (Apple, HTTP/2 + JWT/cert auth) or <strong>FCM</strong> (Google, HTTP v1 API + OAuth), with ~4 KB of payload. Tokens change and expire, so delete the token when you get <code>410 Unregistered</code> or <code>UNREGISTERED</code>. Web push uses VAPID and the browser's push service.</p>
<p>Each channel has its own limits, errors and opt-outs. If 30 services each send their own mail, every rule in this lesson has to be written 30 times. Build <strong>one notification platform</strong> instead. Follow an event from left to right, and note that each channel has its own queue:</p>
<pre>producer services                      notification service
 order-svc  ──┐  NotifyRequested{       ┌─&gt; preferences + quiet hours + opt-outs (DB)
 auth-svc   ──┼─&gt;  idempotencyKey,  ─&gt; [queue] ─&gt; router ─&gt; template render (i18n: he/en)
 billing-svc──┘    userId, template,    │            ├─&gt; [email queue] ─&gt; SES / SendGrid
                   data, priority }     │            ├─&gt; [sms queue]   ─&gt; Twilio  (rate-limited)
                                        │            └─&gt; [push queue]  ─&gt; APNs / FCM
                                        └─&lt; provider webhooks: delivered / bounced / clicked
                                            -&gt; status table, suppression list, metrics</pre>
<p>Producers only say what happened and to whom. The service decides the channel, language and timing, and the provider webhooks update the status table and the suppression list. The behavior that matters is in these rules:</p>
<ul>
<li><strong>Idempotency</strong>: producers retry and queues redeliver, which is how one order became three texts. Use a key such as <code>orderId + "shipped" + channel</code> and dedupe before sending.</li>
<li><strong>Priority lanes</strong>: keep OTP/security apart from marketing, so a 2M-user campaign never delays a login code.</li>
<li><strong>Retries</strong>: exponential backoff + jitter on 5xx/timeouts, never on 4xx validation errors, and a DLQ after N tries.</li>
<li><strong>Fallback</strong>: push not delivered within X min → SMS; SMS failed → email. Respect channel preferences and legal consent (GDPR, Israel's anti-spam law, TCPA in the US).</li>
<li><strong>Provider failover</strong>: two SMS/email providers behind an interface with a circuit breaker, because providers do have multi-hour outages.</li>
<li><strong>Observability</strong>: send, delivery, bounce and complaint rates, enqueue→delivered latency and daily cost, split by channel, provider and country.</li>
</ul>
<p>Go back to the three complaints. Separate streams fix the password resets, the idempotency key fixes the repeated text, and a country allowlist with spend alerts stops the bill. In all three the send had succeeded, and that's the thing to remember: "accepted by the provider" is the middle of the story, and only the webhooks tell you the end.</p>
<p>Next, read <a href="#/lesson/pr-idempotency">idempotency</a> for how to choose and store the key, and <a href="#/lesson/pr-rate-limiters">rate limiters</a> for guarding the OTP endpoint.</p>`,
        he: `<p>הערוץ האחרון הוא <strong>push</strong>. גם כאן ה-backend שלך אף פעם לא מדבר ישירות עם הטלפון. האפליקציה רושמת <strong>device token</strong>, ואתה שולח אליו דרך <strong>APNs</strong> (של Apple, ב-HTTP/2 עם אימות JWT או cert) או דרך <strong>FCM</strong> (של Google, ב-HTTP v1 API עם OAuth), עם payload של עד 4 KB בערך. Tokens משתנים ופגים, ולכן מחק את ה-token כשאתה מקבל <code>410 Unregistered</code> או <code>UNREGISTERED</code>. ב-Web push משתמשים ב-VAPID ובשירות ה-push של הדפדפן.</p>
<p>לכל ערוץ יש מגבלות, שגיאות והסרות משלו. אם 30 שירותים שולחים מיילים כל אחד בעצמו, צריך לכתוב כל כלל מהשיעור הזה 30 פעם. במקום זה בנה <strong>פלטפורמת התראות אחת</strong>. עקוב אחרי אירוע משמאל לימין, ושים לב שלכל ערוץ יש תור משלו:</p>
<pre>producer services                      notification service
 order-svc  ──┐  NotifyRequested{       ┌─&gt; preferences + quiet hours + opt-outs (DB)
 auth-svc   ──┼─&gt;  idempotencyKey,  ─&gt; [queue] ─&gt; router ─&gt; template render (i18n: he/en)
 billing-svc──┘    userId, template,    │            ├─&gt; [email queue] ─&gt; SES / SendGrid
                   data, priority }     │            ├─&gt; [sms queue]   ─&gt; Twilio  (rate-limited)
                                        │            └─&gt; [push queue]  ─&gt; APNs / FCM
                                        └─&lt; provider webhooks: delivered / bounced / clicked
                                            -&gt; status table, suppression list, metrics</pre>
<p>ה-producers רק אומרים מה קרה ולמי. השירות מחליט על הערוץ, השפה והתזמון, וה-webhooks של הספקים מעדכנים את טבלת הסטטוסים ואת ה-suppression list. ההתנהגות החשובה נמצאת בכללים האלה:</p>
<ul>
<li><strong>אידמפוטנטיות</strong>: ה-producers עושים retry ותורים מוסרים שוב, וככה הזמנה אחת הפכה לשלוש הודעות. השתמש במפתח כמו <code>orderId + "shipped" + channel</code> וסנן כפילויות לפני השליחה.</li>
<li><strong>נתיבי עדיפות</strong>: הפרד OTP ואבטחה משיווק, כדי שקמפיין ל-2M משתמשים לא יעכב אף פעם קוד התחברות.</li>
<li><strong>Retries</strong>: עם exponential backoff ו-jitter על 5xx ועל timeouts, אף פעם לא על שגיאות validation מסוג 4xx, ו-DLQ אחרי N ניסיונות.</li>
<li><strong>Fallback</strong>: אם push לא נמסר תוך X דקות, שלח SMS. אם ה-SMS נכשל, שלח מייל. כבד את העדפות הערוץ ואת ההסכמה החוקית (GDPR, חוק הספאם בישראל, TCPA בארה"ב).</li>
<li><strong>Failover בין ספקים</strong>: שני ספקי SMS או מייל מאחורי interface עם circuit breaker, כי לספקים יש תקלות של כמה שעות.</li>
<li><strong>Observability</strong>: שיעורי שליחה, מסירה, bounce ותלונות, latency מהכניסה לתור ועד המסירה, ועלות יומית, בחלוקה לפי ערוץ, ספק ומדינה.</li>
</ul>
<p>נחזור לשלוש התלונות. הפרדת הזרמים פותרת את איפוסי הסיסמה, מפתח האידמפוטנטיות פותר את ה-SMS הכפול, ורשימת מדינות מותרות עם התראות על הוצאה עוצרת את החשבון. בשלושתן השליחה עצמה הצליחה, וזה מה שצריך לזכור: "הספק קיבל את ההודעה" הוא רק אמצע הסיפור, ואת הסוף מספרים לך ה-webhooks.</p>
<p>מכאן המשך אל השיעור על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>, שמסביר איך בוחרים את המפתח ואיפה שומרים אותו, ואל השיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a>, שיעזור לך להגן על ה-endpoint של ה-OTP.</p>`
      }
    }
  ],
  diagram: `EMAIL                                         SMS                          PUSH
app --587/TLS--> provider (SES)               app --HTTPS--> Twilio        app --HTTP/2--> APNs / FCM
                  | DKIM-sign                                  |                                |
                  | dig MX gmail.com                   aggregator                         device token
                  v                                            | SMPP                           v
             gmail MX --25--> checks:                    carrier SMSC                        phone
               SPF (envelope IP allowed?)                      |
               DKIM (signature valid?)                      handset
               DMARC (aligned with From:? policy)              |
               reputation, content                   DLR --> your webhook (maybe)
                  v
           inbox | spam | reject  --> webhook: delivered/bounced/complained`,
  handsOn: [
    { cmd: "dig +short MX gmail.com && dig +short TXT gmail.com | grep spf && dig +short TXT _dmarc.gmail.com", what: { en: "Read a real domain's MX, SPF and DMARC records.", he: "קוראים את רשומות ה-MX, SPF ו-DMARC של דומיין אמיתי." } },
    { cmd: "dig +short TXT google._domainkey.github.com", what: { en: "Fetch a DKIM public key by selector (selector 'google' for a Google Workspace domain).", he: "מושכים מפתח DKIM ציבורי לפי selector (ה-selector 'google' לדומיין של Google Workspace)." } },
    { cmd: "swaks --to you@example.com --from test@yourdomain.com --server smtp.yourprovider.com:587 --tls --auth LOGIN --auth-user USER --auth-password PASS", what: { en: "Send a test email over submission port 587 with STARTTLS and watch every SMTP command/response.", he: "שולחים מייל בדיקה דרך פורט ה-submission 587 עם STARTTLS ורואים כל פקודה ותשובה של SMTP." } },
    { cmd: "openssl s_client -starttls smtp -connect smtp.gmail.com:587 -crlf -quiet", what: { en: "Open a raw TLS SMTP session by hand; type EHLO test and see the server's capabilities.", he: "פותחים session גולמי של SMTP מעל TLS ביד; מקלידים EHLO test ורואים את היכולות של השרת." } },
    { cmd: "python -c \"s='שלום, ההזמנה שלך נשלחה!'; print(len(s), 'chars ->', 'UCS-2, 70/segment' if any(ord(c)>127 for c in s) else 'GSM-7, 160/segment')\"", what: { en: "Check whether a message forces UCS-2 encoding (Hebrew/emoji) and how many chars fit in one SMS segment.", he: "בודקים אם הודעה מכריחה קידוד UCS-2 (עברית/אימוג'י) וכמה תווים נכנסים ב-segment אחד של SMS." } }
  ],
  mnemonic: {
    en: "SPF = Sender's Permitted Fleet (which IPs), DKIM = Digital Kiss (signature), DMARC = Do Me A Rule if Checks fail. SMS: '160 English, 70 Hebrew — and every OTP needs a rate limit.'",
    he: "SPF = רשימת המשאיות המורשות (אילו IPs), DKIM = חותם השעווה (חתימה), DMARC = ההוראה מה לעשות כשהבדיקה נכשלת. SMS: '160 באנגלית, 70 בעברית — ולכל OTP צריך rate limit.'"
  },
  pitfalls: [
    { en: "Sending password resets and marketing from the same IP/domain: one complaint-heavy campaign puts your login emails in spam.", he: "לשלוח איפוסי סיסמה ו-marketing מאותו IP/דומיין: קמפיין אחד עם הרבה תלונות שולח את מיילי ההתחברות ל-spam." },
    { en: "Jumping straight to DMARC p=reject: your CRM, invoicing tool and HR system that send 'as you' suddenly get rejected. Start with p=none and read reports.", he: "לקפוץ ישר ל-DMARC p=reject: ה-CRM, כלי החשבוניות ומערכת ה-HR ששולחים 'בשמך' פתאום נדחים. מתחילים ב-p=none וקוראים את הדוחות." },
    { en: "An OTP endpoint without rate limits or country restrictions — SMS pumping fraud can burn tens of thousands of dollars overnight.", he: "Endpoint של OTP בלי rate limits או הגבלת מדינות — הונאת SMS pumping יכולה לשרוף עשרות אלפי דולרים בלילה אחד." },
    { en: "Non-idempotent notification consumers: a queue redelivery sends the customer 'Payment received' three times.", he: "Consumers של התראות שאינם אידמפוטנטיים: redelivery מהתור שולח ללקוח 'התשלום התקבל' שלוש פעמים." }
  ],
  interview: [
    { q: { en: "Our password-reset emails land in spam. How do you debug it?", he: "מיילי איפוס הסיסמה שלנו נוחתים ב-spam. איך מדבגים?" },
      a: { en: "Open the received message's Authentication-Results header: check SPF (envelope IP allowed, under 10 lookups), DKIM (valid signature, aligned domain) and DMARC (alignment with header From). Check the sending IP/domain in Google Postmaster Tools and blocklists (Spamhaus), the complaint rate (&lt; 0.1%), and whether transactional shares an IP/subdomain with marketing. Then content: link domains, URL shorteners, image-only mail. Fix: separate transactional subdomain, proper DKIM, DMARC alignment, suppression of bounces/complaints, warmup if a new IP.", he: "פותחים את ה-header של Authentication-Results בהודעה שהתקבלה: בודקים SPF (ה-IP של המעטפה מורשה, פחות מ-10 lookups), DKIM (חתימה תקינה, דומיין מיושר) ו-DMARC (alignment מול ה-From). בודקים את ה-IP/דומיין השולח ב-Google Postmaster Tools וב-blocklists (Spamhaus), את שיעור התלונות (&lt; 0.1%), והאם transactional חולק IP/subdomain עם marketing. אחר כך תוכן: דומיינים של לינקים, URL shorteners, מייל שכולו תמונה. תיקון: subdomain נפרד ל-transactional, DKIM תקין, DMARC alignment, suppression של bounces ותלונות, ו-warmup אם זה IP חדש." } },
    { q: { en: "Design OTP-over-SMS login for 10M users. What do you worry about?", he: "תכנן התחברות עם OTP ב-SMS ל-10M משתמשים. ממה אתה חושש?" },
      a: { en: "Fraud and cost first: SMS pumping (country allowlist, per-phone/IP/prefix rate limits, CAPTCHA, spend alerts). Security: 6-digit code, hashed, 5-10 min TTL, max attempts, single use, no enumeration in responses. Reliability: two providers with failover, DLR tracking, resend with cooldown, voice/email/TOTP fallback, a dedicated high-priority queue. Compliance: sender registration (10DLC, alphanumeric IDs), localization and UCS-2 segment cost. Metrics: send→verify conversion per country/provider — a sudden drop is your best outage signal.", he: "קודם כל הונאה ועלות: SMS pumping (allowlist של מדינות, rate limits לפי טלפון/IP/prefix, CAPTCHA, התראות על הוצאות). אבטחה: קוד של 6 ספרות, ב-hash, TTL של 5-10 דקות, מקסימום ניסיונות, שימוש יחיד, בלי enumeration בתשובות. אמינות: שני ספקים עם failover, מעקב DLR, שליחה חוזרת עם cooldown, fallback לקולי/מייל/TOTP, תור ייעודי בעדיפות גבוהה. Compliance: רישום שולח (10DLC, alphanumeric IDs), לוקליזציה ועלות segments ב-UCS-2. מטריקות: המרה מ-send ל-verify לפי מדינה/ספק — ירידה פתאומית היא סימן ה-outage הכי טוב שלך." } }
  ],
  quiz: [
    { q: { en: "Which port should your application use to submit mail to a provider?", he: "באיזה פורט האפליקציה צריכה להשתמש כדי להגיש מייל לספק?" },
      options: [
        { en: "25", he: "25" },
        { en: "587 (STARTTLS + AUTH) or 465", he: "587 (STARTTLS + AUTH) או 465" },
        { en: "993", he: "993" },
        { en: "110", he: "110" }
      ], answer: 1,
      explain: { en: "587/465 are submission ports. 25 is server-to-server relay and blocked outbound in most clouds; 993/110 are IMAP/POP3 for reading.", he: "587/465 הם פורטי submission. 25 הוא relay בין שרתים וחסום ליציאה ברוב העננים; 993/110 הם IMAP/POP3 לקריאה." } },
    { q: { en: "What does DMARC add on top of SPF and DKIM?", he: "מה DMARC מוסיף מעל SPF ו-DKIM?" },
      options: [
        { en: "Encryption of the message body", he: "הצפנה של גוף ההודעה" },
        { en: "Alignment with the visible From: domain, a policy (none/quarantine/reject) and reporting", he: "Alignment מול הדומיין שב-From: הגלוי, מדיניות (none/quarantine/reject) ודיווח" },
        { en: "A list of allowed sending IPs", he: "רשימת IPs מורשים לשליחה" },
        { en: "Faster delivery", he: "מסירה מהירה יותר" }
      ], answer: 1,
      explain: { en: "SPF lists IPs, DKIM signs; DMARC ties a passing check to the From: domain users see and tells receivers what to do on failure.", he: "SPF מונה IPs, DKIM חותם; DMARC קושר בדיקה שעברה לדומיין ב-From: שהמשתמש רואה, ואומר למקבלים מה לעשות כשנכשל." } },
    { q: { en: "A 100-character SMS in Hebrew costs how many segments?", he: "SMS של 100 תווים בעברית עולה כמה segments?" },
      options: [
        { en: "1 — up to 160 chars fit", he: "1 — עד 160 תווים נכנסים" },
        { en: "2 — Hebrew forces UCS-2 (70 chars, 67 per part when concatenated)", he: "2 — עברית מכריחה UCS-2 (70 תווים, 67 לחלק כשמשורשר)" },
        { en: "4", he: "4" },
        { en: "Hebrew can't be sent by SMS", he: "אי אפשר לשלוח עברית ב-SMS" }
      ], answer: 1,
      explain: { en: "Non-GSM-7 characters switch the whole message to UCS-2: 70 chars single, 67 per segment concatenated → 100 chars = 2 segments.", he: "תווים שאינם GSM-7 מעבירים את כל ההודעה ל-UCS-2: 70 תווים להודעה בודדת, 67 ל-segment משורשר ← 100 תווים = 2 segments." } },
    { q: { en: "Best defense against SMS pumping fraud on an OTP endpoint?", he: "ההגנה הכי טובה מפני SMS pumping על endpoint של OTP?" },
      options: [
        { en: "Longer OTP codes", he: "קודי OTP ארוכים יותר" },
        { en: "Country allowlist, per-phone/IP/prefix rate limits, CAPTCHA and spend anomaly alerts", he: "Allowlist של מדינות, rate limits לפי טלפון/IP/prefix, CAPTCHA והתראות על חריגות בהוצאה" },
        { en: "Sending OTPs over HTTP/3", he: "לשלוח OTPs מעל HTTP/3" },
        { en: "Using a short code", he: "להשתמש ב-short code" }
      ], answer: 1,
      explain: { en: "Pumping abuses volume to premium numbers; you must limit who/where/how often you send and alert on spend.", he: "Pumping מנצל נפח שליחה למספרי פרימיום; חייבים להגביל למי/לאן/כמה פעמים שולחים ולהתריע על הוצאות." } }
  ],
  related: ["net-dns", "arch-queues", "pr-idempotency", "pr-rate-limiters", "pr-third-party-deps", "pr-queue-kinds"]
});

INFRA.lessons.push({
  id: "pr-realtime-protocols",
  track: "principal",
  order: 52,
  icon: "⚡",
  level: 3,
  minutes: 15,
  title: { en: "Real-Time Protocols: Polling, SSE, WebSockets, WebRTC, gRPC, MQTT, AMQP", he: "פרוטוקולי real-time: Polling, SSE, WebSockets, WebRTC, gRPC, MQTT, AMQP" },
  tldr: {
    en: "Pick by direction and audience: server→browser only = SSE; two-way browser chat = WebSockets; audio/video peer-to-peer = WebRTC; service-to-service = gRPC; millions of flaky IoT devices = MQTT; backend work routing = AMQP. And size by connections, not requests.",
    he: "בוחרים לפי כיוון וקהל: רק שרת←דפדפן = SSE; צ'אט דו-כיווני בדפדפן = WebSockets; אודיו/וידאו peer-to-peer = WebRTC; service-to-service = gRPC; מיליוני מכשירי IoT לא יציבים = MQTT; ניתוב עבודה ב-backend = AMQP. ועושים sizing לפי connections, לא לפי בקשות."
  },
  intro: {
    en: `<p>Product wants the order page to be "real time": the status should change by itself, without a refresh. Next quarter they also want a chat between the customer and the courier. In the planning meeting someone says "so we need WebSockets", and everybody nods.</p>
<p>Maybe. These are two different conversations: in the first only the server talks, in the second both sides do. We'll start from the simplest thing that works and add machinery only when it can't do the job. By the end you'll be able to pick a protocol by who talks and in which direction, and to estimate the servers it takes to keep the connections open.</p>`,
    he: `<p>המוצר רוצה שדף ההזמנה יהיה "real-time": שהסטטוס ישתנה לבד, בלי refresh. ברבעון הבא רוצים גם צ'אט בין הלקוח לשליח. בישיבת התכנון מישהו אומר "אז צריך WebSockets", וכולם מהנהנים.</p>
<p>אולי. אלה שתי שיחות שונות: בראשונה רק השרת מדבר, ובשנייה מדברים שני הצדדים. נתחיל מהדבר הכי פשוט שעובד, ונוסיף מנגנונים רק כשהוא כבר לא מספיק. בסוף תוכל לבחור פרוטוקול לפי מי מדבר ובאיזה כיוון, ולהעריך כמה שרתים צריך כדי להחזיק את ה-connections פתוחים.</p>`
  },
  analogy: {
    en: "Short polling is a kid in the back seat asking 'are we there yet?' every 5 seconds. Long polling is asking once and the parent only answers when you arrive. SSE is the car radio: the station talks, you listen. WebSockets is a phone call: both sides talk any time on an open line. WebRTC is two walkie-talkies talking directly, with a switchboard (signaling) only to introduce them. MQTT is a mail-room with labeled pigeonholes (topics) built for devices with bad reception — it even holds your 'last will' letter to deliver if you vanish.",
    he: "Short polling זה ילד במושב האחורי ששואל 'הגענו?' כל 5 שניות. Long polling זה לשאול פעם אחת, וההורה עונה רק כשמגיעים. SSE זה הרדיו באוטו: התחנה מדברת, אתה מקשיב. WebSockets זו שיחת טלפון: שני הצדדים מדברים מתי שרוצים על קו פתוח. WebRTC אלה שני מכשירי קשר שמדברים ישירות, עם מרכזייה (signaling) רק כדי להכיר ביניהם. MQTT זה חדר דואר עם תאים מסומנים (topics) שנבנה למכשירים עם קליטה גרועה — הוא אפילו שומר את 'הצוואה' שלך (last will) ומוסר אותה אם נעלמת."
  },
  sections: [
    {
      h: { en: "Only the server talks: polling, long polling and SSE", he: "רק השרת מדבר: polling, long polling ו-SSE" },
      body: {
        en: `<p>The simplest solution is to ask again and again. With <strong>short polling</strong> the client sends <code>GET /updates?since=123</code> every N seconds. It works everywhere and caches well, and it's fine for a dashboard that refreshes every 30–60 s. The price is a delay of up to N seconds and mostly empty answers: 1M clients every 5 s are <strong>200k req/s</strong> of "nothing new".</p>
<p>In <strong>long polling</strong> the server holds the request open until there's data or ~30 s pass, and the client then immediately asks again. Updates arrive almost at once. But every waiting request occupies a connection, which is cheap for an async server and deadly for one that gives each request a thread.</p>
<p>If the request stays open anyway, why close it after each answer? That is <strong>Server-Sent Events (SSE)</strong>: one long HTTP response of type <code>text/event-stream</code>, where the server writes events as lines. Here is our order page. Notice the event ids, and the <code>Last-Event-ID</code> header in the request:</p>
<pre>GET /orders/81/stream HTTP/1.1
Accept: text/event-stream
Last-Event-ID: 41

HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

id: 42
event: status
data: {"orderId":"o-81","status":"PACKED"}

: heartbeat  (comment line every 15s keeps proxies from closing it)

id: 43
event: status
data: {"orderId":"o-81","status":"SHIPPED"}</pre>
<p>The client had already seen event 41, so the stream continued from 42. The browser does this by itself: <code>EventSource</code> <strong>reconnects automatically</strong> and sends the last id it received. When the client has something to say, it uses a normal POST. SSE passes through most proxies, and over HTTP/2 many streams share one connection (on HTTP/1.1 browsers cap at 6 per domain).</p>
<blockquote>💡 Real world: <strong>LLM token streaming</strong> (OpenAI, Anthropic, Gemini APIs, ChatGPT-style UIs) uses SSE. The server pushes tokens, the client has nothing to say mid-stream, and every gateway understands plain HTTP. Disable proxy buffering (<code>proxy_buffering off;</code> or <code>X-Accel-Buffering: no</code> in nginx), or the tokens arrive in one lump at the end.</blockquote>
<p>That covers the order page. In the chat, both sides talk whenever they like.</p>`,
        he: `<p>הפתרון הפשוט ביותר הוא לשאול שוב ושוב. ב-<strong>short polling</strong> הלקוח שולח <code>GET /updates?since=123</code> כל N שניות. זה עובד בכל מקום, מסתדר טוב עם cache, ומתאים ל-dashboard שמתרענן כל 30 עד 60 שניות. המחיר הוא עיכוב של עד N שניות ותשובות שרובן ריקות: 1M לקוחות ששואלים כל 5 שניות הם <strong>200K בקשות בשנייה</strong> של "אין חדש".</p>
<p>ב-<strong>long polling</strong> השרת מחזיק את הבקשה פתוחה עד שיש נתונים או עד שעוברות כ-30 שניות, והלקוח מיד שואל שוב. העדכונים מגיעים כמעט מיד. אבל כל בקשה שמחכה תופסת connection, וזה זול לשרת אסינכרוני וקטלני לשרת שנותן thread לכל בקשה.</p>
<p>אם הבקשה ממילא נשארת פתוחה, למה לסגור אותה אחרי כל תשובה? זה הרעיון של <strong>Server-Sent Events (SSE)</strong>: תשובת HTTP אחת ארוכה מסוג <code>text/event-stream</code>, שהשרת כותב לתוכה events כשורות. הנה דף ההזמנה שלנו. שים לב למזהים של ה-events ול-header בשם <code>Last-Event-ID</code> בבקשה:</p>
<pre>GET /orders/81/stream HTTP/1.1
Accept: text/event-stream
Last-Event-ID: 41

HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

id: 42
event: status
data: {"orderId":"o-81","status":"PACKED"}

: heartbeat  (comment line every 15s keeps proxies from closing it)

id: 43
event: status
data: {"orderId":"o-81","status":"SHIPPED"}</pre>
<p>הלקוח כבר ראה את event 41, ולכן הזרם המשיך מ-42. הדפדפן עושה את זה לבד: <code>EventSource</code> <strong>מתחבר מחדש אוטומטית</strong> ושולח את המזהה האחרון שקיבל. כשללקוח יש מה להגיד, הוא שולח POST רגיל. SSE עובר דרך רוב ה-proxies, ומעל HTTP/2 הרבה streams חולקים connection אחד (ב-HTTP/1.1 הדפדפנים מגבילים ל-6 לכל דומיין).</p>
<blockquote>💡 מהשטח: <strong>הזרמת tokens של LLM</strong> (ה-APIs של OpenAI, של Anthropic ושל Gemini, וממשקים בסגנון ChatGPT) משתמשת ב-SSE. השרת דוחף tokens, ללקוח אין מה להגיד באמצע, וכל gateway מבין HTTP רגיל. כבה buffering ב-proxy (<code>proxy_buffering off;</code> או <code>X-Accel-Buffering: no</code> ב-nginx), אחרת ה-tokens יגיעו בגוש אחד בסוף.</blockquote>
<p>בזה סיימנו עם דף ההזמנה. בצ'אט שני הצדדים מדברים מתי שמתחשק להם.</p>`
      }
    },
    {
      h: { en: "Both sides talk: WebSockets, and the state they bring", he: "שני הצדדים מדברים: WebSockets, וה-state שבא איתם" },
      body: {
        en: `<p>A <strong>WebSocket</strong> begins as an ordinary HTTP/1.1 request that asks to <strong>upgrade</strong> its TCP connection. Look for the moment the server agrees:</p>
<pre>GET /chat HTTP/1.1
Host: chat.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Sec-WebSocket-Protocol: chat.v2

HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=</pre>
<p>After <code>101 Switching Protocols</code> this is no longer HTTP. The same connection carries messages in both directions at any time, as text or binary frames, with ping/pong and close frames for control. <code>wss://</code> is the same thing over TLS on port 443, and it gets through almost every corporate proxy.</p>
<p>Opening the connection is easy. The design problem is that the connection now <em>lives</em> on one specific server. The customer is connected to pod 3 and the courier to pod 7, so how does a message cross? You need a <strong>pub/sub backplane</strong> (Redis Pub/Sub, NATS, Kafka) between the pods, or a registry of <code>userId → gatewayPod</code>. It also pays to split the work: simple <strong>connection gateways</strong> hold sockets and scale by connection count, and stateless <strong>business services</strong> scale by CPU.</p>
<p>A long connection also has to survive things a short request never meets:</p>
<ul>
<li><strong>Silence</strong>: load balancers close idle sockets (AWS ALB after 60 s by default). Send a <strong>heartbeat</strong> ping every 20–30 s.</li>
<li><strong>Deploys</strong>: replacing a pod drops all its connections. Drain gradually, and have clients <strong>reconnect with exponential backoff + jitter</strong> and resume from a sequence number. Otherwise every deploy ends in a reconnect storm.</li>
<li><strong>Identity</strong>: browsers can't set custom headers on a WebSocket, so authenticate with a short-lived ticket or a token in the first message. Check again when the token expires, and rate-limit messages per connection.</li>
</ul>
<p>Sticky sessions, which often come up here, matter only for fallback transports such as Socket.IO polling.</p>
<blockquote>💡 Real world: Slack holds WebSocket connections on edge "gateway servers", with a channel server layer for fan-out. Discord holds millions of concurrent sockets on Elixir gateways. Managed options: AWS API Gateway WebSockets, Azure Web PubSub, Pusher, Ably.</blockquote>
<p>SSE and WebSockets cover most web pages. Some conversations have other participants: two browsers, two services, or a sensor in a factory.</p>`,
        he: `<p>חיבור <strong>WebSocket</strong> מתחיל כבקשת HTTP/1.1 רגילה שמבקשת לעשות <strong>upgrade</strong> ל-connection ה-TCP שלה. חפש את הרגע שבו השרת מסכים:</p>
<pre>GET /chat HTTP/1.1
Host: chat.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Sec-WebSocket-Protocol: chat.v2

HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=</pre>
<p>אחרי <code>101 Switching Protocols</code> זה כבר לא HTTP. אותו connection נושא הודעות בשני הכיוונים בכל רגע, כ-frames של טקסט או של binary, עם frames של ping/pong ושל סגירה לצורכי בקרה. <code>wss://</code> הוא אותו דבר מעל TLS בפורט 443, והוא עובר כמעט כל proxy ארגוני.</p>
<p>לפתוח את ה-connection קל. בעיית התכנון היא שעכשיו הוא <em>חי</em> על שרת אחד מסוים. הלקוח מחובר ל-pod 3 והשליח ל-pod 7, אז איך הודעה עוברת ביניהם? צריך <strong>pub/sub backplane</strong> בין ה-pods (Redis Pub/Sub, NATS, Kafka), או registry של <code>userId → gatewayPod</code>. כדאי גם להפריד את העבודה: <strong>connection gateways</strong> פשוטים מחזיקים sockets וגדלים לפי מספר ה-connections, ו<strong>שירותים עסקיים</strong> stateless גדלים לפי CPU.</p>
<p>connection ארוך צריך גם לשרוד דברים שבקשה קצרה אף פעם לא פוגשת:</p>
<ul>
<li><strong>שקט</strong>: load balancers סוגרים sockets שלא עובר בהם כלום (AWS ALB אחרי 60 שניות כברירת מחדל). שלח ping של <strong>heartbeat</strong> כל 20 עד 30 שניות.</li>
<li><strong>Deploys</strong>: החלפה של pod מפילה את כל ה-connections שלו. עשה drain בהדרגה, ודאג שהלקוחות <strong>יתחברו מחדש עם exponential backoff ו-jitter</strong> וימשיכו ממספר רצף. אחרת כל deploy ייגמר בסופת reconnects.</li>
<li><strong>זהות</strong>: דפדפנים לא יכולים להוסיף headers משלהם ל-WebSocket, ולכן מזדהים עם ticket קצר מועד או עם token בהודעה הראשונה. בדוק שוב כשה-token פג, והגבל את קצב ההודעות לכל connection.</li>
</ul>
<p>Sticky sessions, שעולים כאן הרבה, חשובים רק ל-transports של fallback כמו polling ב-Socket.IO.</p>
<blockquote>💡 מהשטח: Slack מחזיקה connections של WebSocket על "gateway servers" ב-edge, עם שכבת channel servers ל-fan-out. Discord מחזיקה מיליוני sockets במקביל על gateways שכתובים ב-Elixir. יש גם אפשרויות managed, למשל AWS API Gateway WebSockets, Azure Web PubSub, Pusher, Ably.</blockquote>
<p>SSE ו-WebSockets מכסים את רוב דפי ה-web. בחלק מהשיחות יש משתתפים אחרים: שני דפדפנים, שני שירותים, או חיישן במפעל.</p>`
      }
    },
    {
      h: { en: "Other speakers: WebRTC, gRPC, MQTT, AMQP, WebTransport", he: "דוברים אחרים: WebRTC, gRPC, MQTT, AMQP, WebTransport" },
      body: {
        en: `<p><strong>WebRTC</strong> connects two browsers directly for audio, video and data over UDP (SRTP, DTLS, SCTP data channels). It still needs servers. A <strong>signaling</strong> server, usually a WebSocket, lets the sides exchange SDP offers and answers. <strong>STUN</strong> tells each side its public IP behind NAT. When no direct path exists, <strong>TURN</strong> relays the media: ~10–20% of calls, typically behind symmetric NAT or corporate firewalls, and its bandwidth is your biggest bill. Group calls go through an <strong>SFU</strong> (selective forwarding unit: LiveKit, mediasoup, Janus) instead of connecting everyone to everyone.</p>
<p><strong>gRPC</strong> is for two services: typed Protobuf contracts over HTTP/2, with generated code and deadlines. It has four modes: unary, server-streaming, client-streaming and bidirectional. Browsers need gRPC-Web or Connect, via a proxy.</p>
<p><strong>MQTT</strong> is for devices with weak hardware and bad reception. It is a tiny pub/sub protocol (2-byte minimum header) over TCP (1883), TLS (8883) or WebSockets. A <strong>broker</strong> (Mosquitto, EMQX, HiveMQ, AWS IoT Core) routes by hierarchical topics such as <code>factory/line3/+/temp</code>, with <code>#</code> as a wildcard for everything below. What sets it apart is how it treats a flaky device:</p>
<ul>
<li><strong>QoS</strong> sets the delivery promise: 0 is at-most-once, 1 is at-least-once (duplicates possible), 2 is exactly-once (a 4-step handshake, the slowest).</li>
<li><strong>Retained</strong> messages give a new subscriber the last value, and <strong>persistent sessions</strong> queue messages while a device is offline.</li>
<li><strong>Last Will</strong> is a message the broker publishes when a device disconnects ungracefully.</li>
</ul>
<p><strong>AMQP 0-9-1</strong> (RabbitMQ) routes work inside the backend, and browsers don't speak it. Producers publish to <strong>exchanges</strong> (direct, topic, fanout, headers), bindings route to <strong>queues</strong>, and consumers ack.</p>
<p><strong>WebTransport</strong> is the newest: a browser API over HTTP/3/QUIC with multiple streams and unreliable datagrams, so there's no TCP HOL blocking. It suits games and live media. Safari was the last major browser to add it, in 26.4, so check which versions your users have.</p>
<p>Three of them side by side; compare how each one names the destination:</p>
<pre>proto:  service Prices { rpc Watch(Symbol) returns (stream Quote); }
mqtt:   mosquitto_pub -h broker -t 'factory/line3/m7/temp' -m '71.4' -q 1 -r
amqp:   publish(exchange="orders", routing_key="order.created.il", body=...)
        binding: queue "billing" &lt;- "order.created.*"</pre>
<p>gRPC names a method, MQTT names a topic, and AMQP names an exchange with a routing key that a binding then matches to a queue. That's a lot of options for one meeting.</p>`,
        he: `<p><strong>WebRTC</strong> מחבר שני דפדפנים ישירות, לאודיו, לווידאו ולנתונים מעל UDP (עם SRTP, DTLS ו-data channels של SCTP). הוא עדיין צריך שרתים. שרת <strong>signaling</strong>, בדרך כלל WebSocket, מאפשר לצדדים להחליף הצעות ותשובות SDP. שרת <strong>STUN</strong> מגלה לכל צד מה ה-IP הציבורי שלו מאחורי NAT. כשאין מסלול ישיר, <strong>TURN</strong> מעביר את המדיה דרכו: זה קורה ב-10% עד 20% מהשיחות, בערך, בדרך כלל מאחורי symmetric NAT או firewall ארגוני, ורוחב הפס שלו הוא החשבון הכי גדול שלך. שיחות קבוצתיות עוברות דרך <strong>SFU</strong> (קיצור של selective forwarding unit, למשל LiveKit, mediasoup או Janus) במקום לחבר את כולם לכולם.</p>
<p><strong>gRPC</strong> מיועד לשני שירותים: חוזי Protobuf עם טיפוסים מעל HTTP/2, קוד שנוצר אוטומטית ו-deadlines. יש לו ארבעה מצבים: unary, server-streaming, client-streaming ודו-כיווני. דפדפנים צריכים gRPC-Web או Connect, דרך proxy.</p>
<p><strong>MQTT</strong> מיועד למכשירים עם חומרה חלשה וקליטה גרועה. זה פרוטוקול pub/sub זעיר (header מינימלי של 2 bytes) מעל TCP (פורט 1883), מעל TLS (פורט 8883) או מעל WebSockets. ה-<strong>broker</strong> (למשל Mosquitto, EMQX, HiveMQ או AWS IoT Core) מנתב לפי topics היררכיים כמו <code>factory/line3/+/temp</code>, כש-<code>#</code> הוא wildcard לכל מה שמתחת. מה שמייחד אותו הוא היחס למכשיר לא יציב:</p>
<ul>
<li><strong>QoS</strong> קובע את הבטחת המסירה: רמה 0 היא at-most-once, רמה 1 היא at-least-once (ייתכנו כפילויות), ורמה 2 היא exactly-once (עם handshake של 4 שלבים, הכי איטית).</li>
<li>הודעות <strong>Retained</strong> נותנות ל-subscriber חדש את הערך האחרון, ו-<strong>persistent sessions</strong> שומרים הודעות בזמן שמכשיר offline.</li>
<li><strong>Last Will</strong> היא הודעה שה-broker מפרסם כשמכשיר מתנתק בלי סגירה מסודרת.</li>
</ul>
<p><strong>AMQP 0-9-1</strong> (הפרוטוקול של RabbitMQ) מנתב עבודה בתוך ה-backend, ודפדפנים לא מדברים אותו. ה-producers מפרסמים ל-<strong>exchanges</strong> (מסוג direct, topic, fanout או headers), ה-bindings מנתבים ל-<strong>queues</strong>, וה-consumers עושים ack.</p>
<p><strong>WebTransport</strong> הוא החדש ביותר: API בדפדפן מעל HTTP/3/QUIC, עם כמה streams ו-datagrams לא אמינים, כך שאין HOL blocking של TCP. הוא מתאים למשחקים ולמדיה חיה. Safari היה הדפדפן הגדול האחרון שהוסיף אותו, בגרסה 26.4, אז בדוק אילו גרסאות יש למשתמשים שלך.</p>
<p>הנה שלושה מהם זה ליד זה. השווה איך כל אחד קורא ליעד:</p>
<pre>proto:  service Prices { rpc Watch(Symbol) returns (stream Quote); }
mqtt:   mosquitto_pub -h broker -t 'factory/line3/m7/temp' -m '71.4' -q 1 -r
amqp:   publish(exchange="orders", routing_key="order.created.il", body=...)
        binding: queue "billing" &lt;- "order.created.*"</pre>
<p>ב-gRPC היעד הוא method, ב-MQTT הוא topic, וב-AMQP הוא exchange עם routing key, ש-binding מתאים אותו לתור. אלה הרבה אפשרויות לישיבה אחת.</p>`
      }
    },
    {
      h: { en: "Choosing: direction first, then audience", he: "איך בוחרים: קודם הכיוון, אחר כך הקהל" },
      body: {
        en: `<p>Read the table by the second column. Direction usually rules out most of the rows, and "Through proxies" rules out some of the rest:</p>
<table>
<tr><th>Protocol</th><th>Direction</th><th>Transport</th><th>Browser</th><th>Through proxies</th><th>Use it for</th></tr>
<tr><td>Short polling</td><td>client pulls</td><td>HTTP</td><td>Yes</td><td>Perfect</td><td>Slow-changing dashboards, job status every 30 s</td></tr>
<tr><td>Long polling</td><td>server→client (emulated)</td><td>HTTP</td><td>Yes</td><td>Good</td><td>Legacy fallback, simple notifications</td></tr>
<tr><td>SSE</td><td>server→client</td><td>HTTP/1.1, HTTP/2</td><td>Yes (EventSource)</td><td>Good (disable buffering)</td><td>LLM token streaming, live scores, feeds, progress bars</td></tr>
<tr><td>WebSocket</td><td>bidirectional</td><td>TCP (HTTP upgrade)</td><td>Yes</td><td>Mostly (wss)</td><td>Chat, collaborative editing, multiplayer, trading UIs</td></tr>
<tr><td>WebRTC</td><td>peer-to-peer</td><td>UDP (+TURN relay)</td><td>Yes</td><td>Via TURN/443</td><td>Video/voice calls, screen share, P2P data</td></tr>
<tr><td>gRPC</td><td>unary + streams</td><td>HTTP/2</td><td>Via gRPC-Web</td><td>Needs h2-aware LB</td><td>Service-to-service, internal streaming APIs</td></tr>
<tr><td>MQTT</td><td>pub/sub via broker</td><td>TCP/TLS, WS</td><td>Via WS</td><td>OK</td><td>IoT, mobile on flaky networks, telemetry</td></tr>
<tr><td>AMQP</td><td>pub/sub, queues</td><td>TCP</td><td>No</td><td>Internal</td><td>Backend task routing, work queues</td></tr>
<tr><td>WebTransport</td><td>bidirectional, streams + datagrams</td><td>HTTP/3 (QUIC)</td><td>Yes (Safari 26.4+)</td><td>Needs UDP</td><td>Games, live media, low-latency streams</td></tr>
</table>
<p>The order page needs server→client in a browser, which leaves SSE. The chat needs both directions, which leaves WebSocket. Neither needed a debate about which protocol is "faster".</p>
<p>Before you commit, <strong>a principal's questions</strong> fill in what the table can't know:</p>
<ul>
<li>How many concurrent connections at peak?</li>
<li>What is "real-time" here, 50 ms or 5 s?</li>
<li>Is losing a message OK, and does order matter?</li>
<li>What happens on reconnect: resume from an offset, or a full refresh?</li>
<li>Does it pass the customer's corporate proxy?</li>
<li>Can we buy it (Pusher, Ably, AWS IoT Core, LiveKit Cloud) rather than build it?</li>
</ul>
<blockquote>⚠️ Production tip: the most common over-engineering is WebSockets for something one-way. If clients only receive updates, <strong>SSE is simpler</strong>: plain HTTP, automatic reconnect, and it works with the auth cookies, middleware and observability you already have.</blockquote>
<p>The first question, how many connections, also decides how many servers you need.</p>`,
        he: `<p>קרא את הטבלה לפי העמודה השנייה. הכיוון פוסל בדרך כלל את רוב השורות, והעמודה "דרך proxies" פוסלת חלק מהשאר:</p>
<table>
<tr><th>פרוטוקול</th><th>כיוון</th><th>Transport</th><th>דפדפן</th><th>דרך proxies</th><th>להשתמש בו ל-</th></tr>
<tr><td>Short polling</td><td>הלקוח מושך</td><td>HTTP</td><td>כן</td><td>מושלם</td><td>דשבורדים שמשתנים לאט, סטטוס job כל 30 שניות</td></tr>
<tr><td>Long polling</td><td>שרת←לקוח (מדומה)</td><td>HTTP</td><td>כן</td><td>טוב</td><td>fallback ישן, התראות פשוטות</td></tr>
<tr><td>SSE</td><td>שרת←לקוח</td><td>HTTP/1.1, HTTP/2</td><td>כן (EventSource)</td><td>טוב (לכבות buffering)</td><td>הזרמת tokens של LLM, תוצאות חיות, feeds, progress bars</td></tr>
<tr><td>WebSocket</td><td>דו-כיווני</td><td>TCP (HTTP upgrade)</td><td>כן</td><td>ברוב המקרים (wss)</td><td>צ'אט, עריכה משותפת, multiplayer, ממשקי מסחר</td></tr>
<tr><td>WebRTC</td><td>peer-to-peer</td><td>UDP (+TURN relay)</td><td>כן</td><td>דרך TURN/443</td><td>שיחות וידאו/קול, שיתוף מסך, נתונים P2P</td></tr>
<tr><td>gRPC</td><td>unary + streams</td><td>HTTP/2</td><td>דרך gRPC-Web</td><td>צריך LB שמבין h2</td><td>Service-to-service, APIs פנימיים עם streaming</td></tr>
<tr><td>MQTT</td><td>pub/sub דרך broker</td><td>TCP/TLS, WS</td><td>דרך WS</td><td>בסדר</td><td>IoT, מובייל ברשתות לא יציבות, טלמטריה</td></tr>
<tr><td>AMQP</td><td>pub/sub, תורים</td><td>TCP</td><td>לא</td><td>פנימי</td><td>ניתוב משימות ב-backend, work queues</td></tr>
<tr><td>WebTransport</td><td>דו-כיווני, streams + datagrams</td><td>HTTP/3 (QUIC)</td><td>כן (Safari מגרסה 26.4)</td><td>צריך UDP</td><td>משחקים, מדיה חיה, streams עם latency נמוך</td></tr>
</table>
<p>דף ההזמנה צריך כיוון אחד, מהשרת ללקוח, בדפדפן, וזה משאיר את SSE. הצ'אט צריך את שני הכיוונים, וזה משאיר את WebSocket. באף אחד מהמקרים לא היה צורך להתווכח איזה פרוטוקול "יותר מהיר".</p>
<p>לפני שמתחייבים, <strong>השאלות של Principal</strong> משלימות את מה שהטבלה לא יכולה לדעת:</p>
<ul>
<li>כמה connections במקביל יש בשיא?</li>
<li>מה זה "real-time" כאן: 50 ms או 5 שניות?</li>
<li>האם מותר לאבד הודעה, והאם הסדר חשוב?</li>
<li>מה קורה ב-reconnect: ממשיכים מ-offset, או עושים רענון מלא?</li>
<li>האם זה עובר את ה-proxy הארגוני של הלקוח?</li>
<li>אפשר לקנות את זה (Pusher, Ably, AWS IoT Core, LiveKit Cloud) במקום לבנות?</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ה-over-engineering הכי נפוץ הוא WebSockets למשהו חד-כיווני. אם הלקוחות רק מקבלים עדכונים, <strong>SSE פשוט יותר</strong>: HTTP רגיל, reconnect אוטומטי, והוא עובד עם ה-cookies של האימות, ה-middleware וה-observability שכבר יש לך.</blockquote>
<p>השאלה הראשונה, כמה connections, קובעת גם כמה שרתים צריך.</p>`
      }
    },
    {
      h: { en: "How many servers? Count connections, not requests", he: "כמה שרתים? סופרים connections, לא בקשות" },
      body: {
        en: `<p>A normal API is sized by <strong>req/s</strong>. A real-time system is sized by <strong>concurrent connections</strong> and <strong>fan-out messages/s</strong>, because a connection costs you even when nobody says a word.</p>
<p>Start with <strong>memory</strong>. Each connection holds kernel TCP buffers (~4–16 KB idle, more under load), TLS state (~10–40 KB in OpenSSL, less with tuned libraries) and your app's own objects. Roughly, Go/Node/Elixir gateways need <strong>~20–100 KB per idle WebSocket</strong>. So 1M connections are 20–100 GB of RAM, for example 20 pods × 50k connections.</p>
<p>Then come limits that fail long before memory does:</p>
<ul>
<li><strong>File descriptors</strong>: every socket is one, and the default <code>ulimit -n</code> is often 1024. Raise it to ~1,000,000 (<code>LimitNOFILE=</code> in systemd, container runtime limits), along with <code>fs.file-max</code>.</li>
<li><strong>Ephemeral ports</strong>: a proxy has only ~28k–64k source ports toward one backend IP:port (<code>net.ipv4.ip_local_port_range</code>). Use more backend IPs or more proxy IPs.</li>
<li><strong>Threads</strong>: one per connection (classic Java servlet, Python sync) dies at ~10k, the C10k problem. Use event-loop/async servers (Node, Go, Netty, Elixir/BEAM, asyncio, Envoy).</li>
</ul>
<p>On a Linux gateway node those limits look like this; the last two commands count what is actually open:</p>
<pre># Linux tuning for a WebSocket gateway node
ulimit -n 1048576
sysctl -w fs.file-max=2097152
sysctl -w net.core.somaxconn=65535
sysctl -w net.ipv4.ip_local_port_range="1024 65535"
ss -s          # 'estab 51234' = current established TCP connections
ss -tn state established '( sport = :443 )' | wc -l</pre>
<p>That handles quiet connections. Traffic follows from <strong>fan-out</strong>: a room of 10k members with 5 msgs/s is 50k deliveries/s, so popular channels need batching, or sampling of events like "typing...". And plan for the bad minute. When a gateway with 50k clients dies, 50k reconnects hit the others within seconds. Jittered backoff, connection-rate limits and spare capacity (N+1) absorb it.</p>
<blockquote>💡 Real world: WhatsApp famously ran ~2 million TCP connections on a single FreeBSD + Erlang server (2012). The bottleneck is almost never CPU. It's memory per connection, fds, and how well you survive a mass reconnect.</blockquote>
<p>So the answer for the planning meeting is: SSE for the order page now, WebSockets for the chat next quarter, and a connection estimate before either. Remember the order of the questions: who talks, in which direction, and how many lines stay open.</p>
<p>To learn why one lost packet stalls streams over TCP, see <a href="#/lesson/pr-http-versions">HTTP versions</a>. To turn estimates like these into a full capacity plan, continue to <a href="#/lesson/pr-sizing">sizing</a>.</p>`,
        he: `<p>ל-API רגיל עושים sizing לפי <strong>בקשות בשנייה</strong>. למערכת real-time עושים אותו לפי <strong>connections במקביל</strong> ולפי <strong>הודעות fan-out בשנייה</strong>, כי connection עולה לך גם כשאף אחד לא אומר מילה.</p>
<p>נתחיל מה<strong>זיכרון</strong>. כל connection מחזיק buffers של TCP ב-kernel (בין 4 ל-16 KB במנוחה, יותר תחת עומס), state של TLS (בין 10 ל-40 KB ב-OpenSSL, פחות בספריות מכווננות) ואת האובייקטים של האפליקציה. בהערכה גסה, gateways ב-Go, ב-Node או ב-Elixir צריכים <strong>בין 20 ל-100 KB לכל WebSocket במנוחה</strong>. לכן 1M connections הם בין 20 ל-100 GB של RAM, למשל 20 pods עם 50K connections בכל אחד.</p>
<p>אחריו מגיעות מגבלות שנכשלות הרבה לפני הזיכרון:</p>
<ul>
<li><strong>File descriptors</strong>: כל socket הוא אחד כזה, וברירת המחדל של <code>ulimit -n</code> היא לרוב 1024. העלה אותה לסביבות 1,000,000 (<code>LimitNOFILE=</code> ב-systemd, ומגבלות ה-container runtime), וגם את <code>fs.file-max</code>.</li>
<li><strong>Ephemeral ports</strong>: ל-proxy יש רק בין 28K ל-64K source ports, בערך, מול IP:port אחד של backend (<code>net.ipv4.ip_local_port_range</code>). השתמש ביותר IPs ל-backend או ל-proxy.</li>
<li><strong>Threads</strong>: שרת עם thread לכל connection (Java servlet קלאסי, Python סינכרוני) מת סביב 10K, וזאת בעיית C10k. השתמש בשרתים עם event loop או async (Node, Go, Netty, Elixir/BEAM, asyncio, Envoy).</li>
</ul>
<p>על gateway node ב-Linux המגבלות האלה נראות כך, ושתי הפקודות האחרונות סופרות מה באמת פתוח:</p>
<pre># Linux tuning for a WebSocket gateway node
ulimit -n 1048576
sysctl -w fs.file-max=2097152
sysctl -w net.core.somaxconn=65535
sysctl -w net.ipv4.ip_local_port_range="1024 65535"
ss -s          # 'estab 51234' = current established TCP connections
ss -tn state established '( sport = :443 )' | wc -l</pre>
<p>זה מטפל ב-connections שקטים. את התעבורה קובע ה-<strong>fan-out</strong>: חדר עם 10K חברים ו-5 הודעות בשנייה הוא 50K מסירות בשנייה, ולכן ערוצים פופולריים צריכים batching, או דגימה של events כמו "מקליד...". ותכנן גם את הדקה הרעה. כש-gateway עם 50K לקוחות נופל, 50K reconnects פוגעים באחרים תוך שניות. סופגים אותם עם backoff ו-jitter, הגבלה של קצב ה-connections, וקיבולת רזרבית (N+1).</p>
<blockquote>💡 מהשטח: WhatsApp הריצה ב-2012 בערך 2 מיליון connections של TCP על שרת אחד עם FreeBSD ו-Erlang. צוואר הבקבוק הוא כמעט אף פעם לא ה-CPU. הוא הזיכרון לכל connection, ה-fds, והיכולת לשרוד reconnect המוני.</blockquote>
<p>אז התשובה לישיבת התכנון היא: SSE לדף ההזמנה עכשיו, WebSockets לצ'אט ברבעון הבא, והערכה של מספר ה-connections לפני שניהם. זכור את סדר השאלות: מי מדבר, באיזה כיוון, וכמה קווים נשארים פתוחים.</p>
<p>כדי להבין למה packet אחד שאבד עוצר streams מעל TCP, קרא את השיעור על <a href="#/lesson/pr-http-versions">גרסאות HTTP</a>. כדי להפוך הערכות כאלה לתוכנית קיבולת מלאה, המשך אל השיעור על <a href="#/lesson/pr-sizing">sizing</a>.</p>`
      }
    }
  ],
  diagram: `Short poll   C: ?  ?  ?  ?  ?        S: -  -  x  -  -     (asks every N s)
Long poll    C: ?..........?....      S: ...........x....x  (held until data)
SSE          C: GET (once)            S: e1 .. e2 .. e3 -->  (one-way stream)
WebSocket    C: <====== full duplex ======> S              (after 101 Upgrade)

WebSocket at scale:
 clients --wss--> [LB idle timeout > ping]--> gateway-1 (50k sockets) --+
 clients --wss--> [LB]-------------------------> gateway-2 (50k sockets) --+--> Redis/NATS pub/sub
                                                                           +--> registry userId->gateway
                                                         chat-service (stateless) publishes "room:42"

WebRTC:  A <--signaling (WS)--> server <--signaling--> B
         A <==== media P2P over UDP (STUN finds public IP) ====> B
         A ==> TURN relay ==> B   (when NAT/firewall blocks P2P)`,
  handsOn: [
    { cmd: "curl -N -H 'Accept: text/event-stream' https://sse.dev/test", what: { en: "Watch a Server-Sent Events stream arrive line by line (-N disables curl's buffering).", he: "רואים stream של Server-Sent Events מגיע שורה אחרי שורה (-N מכבה את ה-buffering של curl)." } },
    { cmd: "websocat wss://echo.websocket.org", what: { en: "Open an interactive WebSocket; type a line and it echoes back over the same full-duplex connection.", he: "פותחים WebSocket אינטראקטיבי; מקלידים שורה והיא חוזרת על אותו connection דו-כיווני." } },
    { cmd: "curl -i -N -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' https://echo.websocket.org", what: { en: "Perform the raw WebSocket upgrade handshake and see the 101 Switching Protocols response.", he: "מבצעים את ה-handshake הגולמי של WebSocket upgrade ורואים את התשובה 101 Switching Protocols." } },
    { cmd: "mosquitto_sub -h test.mosquitto.org -t 'academy/demo/#' -v & mosquitto_pub -h test.mosquitto.org -t 'academy/demo/temp' -m 21.5 -q 1 -r", what: { en: "Subscribe with a wildcard and publish a retained QoS 1 MQTT message on a public test broker.", he: "נרשמים עם wildcard ומפרסמים הודעת MQTT מסוג retained עם QoS 1 על broker ציבורי לבדיקות." } },
    { cmd: "ulimit -n; ss -s", what: { en: "Check the open-file limit (max sockets per process) and the count of established TCP connections.", he: "בודקים את מגבלת הקבצים הפתוחים (מקסימום sockets ל-process) ואת מספר ה-connections של TCP שפתוחים." } }
  ],
  mnemonic: {
    en: "\"Radio, Phone, Walkie-talkie, Mailroom\": SSE = radio (one-way), WebSocket = phone call (both ways), WebRTC = walkie-talkies (direct, needs an introduction), MQTT = mailroom with pigeonholes for flaky devices.",
    he: "\"רדיו, טלפון, ווקי-טוקי, חדר דואר\": SSE = רדיו (חד-כיווני), WebSocket = שיחת טלפון (דו-כיווני), WebRTC = ווקי-טוקי (ישיר, צריך היכרות), MQTT = חדר דואר עם תאים למכשירים לא יציבים."
  },
  pitfalls: [
    { en: "Choosing WebSockets for one-way updates — you lose HTTP caching, standard auth and observability, and inherit stateful scaling for no reason. SSE first.", he: "לבחור WebSockets לעדכונים חד-כיווניים — מאבדים caching של HTTP, אימות ו-observability סטנדרטיים, ומקבלים scaling עם state בלי סיבה. קודם SSE." },
    { en: "No heartbeats: LB/NAT idle timeouts (60–350 s) silently kill quiet connections, and the client thinks it is still subscribed.", he: "בלי heartbeats: idle timeouts של LB/NAT (60–350 שניות) הורגים בשקט connections שקטים, והלקוח חושב שהוא עדיין רשום." },
    { en: "Clients reconnecting immediately with no backoff/jitter: every deploy or gateway crash becomes a self-inflicted DDoS.", he: "לקוחות שמתחברים מחדש מיד בלי backoff/jitter: כל deploy או קריסה של gateway הופכים ל-DDoS שעשית לעצמך." },
    { en: "Proxy buffering left on for SSE/LLM streaming: the 'stream' arrives as one big chunk after 30 seconds.", he: "להשאיר buffering ב-proxy ל-SSE/הזרמת LLM: ה-'stream' מגיע כגוש אחד גדול אחרי 30 שניות." }
  ],
  interview: [
    { q: { en: "Design the transport for a ChatGPT-like UI that streams tokens. WebSocket or SSE?", he: "תכנן את ה-transport לממשק דמוי ChatGPT שמזרים tokens. WebSocket או SSE?" },
      a: { en: "SSE. The flow is request → one-way stream of tokens → done; the client sends a new prompt with a normal POST. SSE is plain HTTP so it reuses auth, rate limiting, gateways, logging and HTTP/2 multiplexing; EventSource-style reconnect is built in. Disable proxy buffering, send heartbeats, set long-enough idle timeouts, and support cancellation by closing the stream (propagate to stop generation, saving GPU). WebSockets only if you need true bidirectional real-time, e.g. voice or collaborative editing.", he: "SSE. הזרימה היא בקשה ← stream חד-כיווני של tokens ← סוף; הלקוח שולח prompt חדש ב-POST רגיל. SSE הוא HTTP רגיל, אז הוא משתמש שוב באימות, rate limiting, gateways, לוגים ו-multiplexing של HTTP/2; reconnect בסגנון EventSource מובנה. מכבים buffering ב-proxy, שולחים heartbeats, מגדירים idle timeouts ארוכים מספיק, ותומכים בביטול ע\"י סגירת ה-stream (ומעבירים את זה הלאה כדי לעצור את הג'נרציה ולחסוך GPU). WebSockets רק אם צריך real-time דו-כיווני אמיתי, למשל קול או עריכה משותפת." } },
    { q: { en: "How would you scale a WebSocket chat service to 5M concurrent users?", he: "איך היית עושה scale לשירות צ'אט ב-WebSocket ל-5M משתמשים במקביל?" },
      a: { en: "Separate stateless chat services from connection gateways. Size gateways by connections: at ~50 KB each, 5M ≈ 250 GB RAM → e.g. 100 gateway pods × 50k, plus N+1 headroom for failover reconnects. Tune fds (ulimit ~1M) and LB idle timeouts, heartbeat every 25 s. Route messages via a pub/sub backplane (Redis Cluster / NATS / Kafka) keyed by room, plus a presence/registry service. Persist messages in a DB (e.g. Cassandra) with per-room sequence numbers so reconnecting clients resume from the last seq. Clients reconnect with jittered exponential backoff; deploys drain gateways gradually. Monitor connections per pod, fan-out latency p99, reconnect rate.", he: "מפרידים שירותי צ'אט stateless מ-connection gateways. Sizing של ה-gateways לפי connections: ב-~50KB לכל אחד, 5M ≈ 250GB RAM ← למשל 100 pods של gateway × 50K, ועוד מרווח N+1 ל-reconnects בזמן failover. מכווננים fds (ulimit ~1M) ו-idle timeouts של ה-LB, heartbeat כל 25 שניות. מנתבים הודעות דרך pub/sub backplane (Redis Cluster / NATS / Kafka) לפי חדר, ועוד שירות presence/registry. שומרים הודעות ב-DB (למשל Cassandra) עם מספרי רצף לכל חדר כדי שלקוחות שמתחברים מחדש ימשיכו מה-seq האחרון. לקוחות מתחברים מחדש עם exponential backoff עם jitter; deploys עושים drain ל-gateways בהדרגה. מנטרים connections ל-pod, p99 של latency ב-fan-out, וקצב reconnects." } },
    { q: { en: "When would you choose MQTT over WebSockets or HTTP for devices?", he: "מתי תבחר MQTT על פני WebSockets או HTTP למכשירים?" },
      a: { en: "For constrained or intermittently connected devices: MQTT has a tiny header, keeps one persistent connection, supports QoS levels (0/1/2), retained last-known values, persistent sessions that queue messages while offline, and Last Will to signal a dead device — and a broker handles topic-based fan-out to millions of devices. HTTP polling wastes battery and bandwidth; raw WebSockets would force you to reinvent QoS, topics and offline queues.", he: "למכשירים מוגבלים או כאלה שמתחברים לסירוגין: ל-MQTT יש header זעיר, connection קבוע אחד, רמות QoS (0/1/2), ערכים אחרונים retained, persistent sessions ששומרות הודעות בזמן offline, ו-Last Will שמסמן מכשיר שמת — ו-broker מטפל ב-fan-out לפי topics למיליוני מכשירים. Polling ב-HTTP מבזבז סוללה ורוחב פס; WebSockets גולמיים יכריחו אותך להמציא מחדש QoS, topics ותורי offline." } }
  ],
  quiz: [
    { q: { en: "Clients only need to receive live updates from the server. The simplest good choice?", he: "הלקוחות רק צריכים לקבל עדכונים חיים מהשרת. הבחירה הטובה הכי פשוטה?" },
      options: [
        { en: "WebRTC", he: "WebRTC" },
        { en: "Server-Sent Events", he: "Server-Sent Events" },
        { en: "AMQP from the browser", he: "AMQP מהדפדפן" },
        { en: "Short polling every 100 ms", he: "Short polling כל 100ms" }
      ], answer: 1,
      explain: { en: "SSE is one-way server→client over plain HTTP with automatic reconnect — no need for a stateful bidirectional channel.", he: "SSE הוא חד-כיווני שרת←לקוח מעל HTTP רגיל עם reconnect אוטומטי — אין צורך בערוץ דו-כיווני עם state." } },
    { q: { en: "In WebRTC, what is TURN used for?", he: "ב-WebRTC, למה משמש TURN?" },
      options: [
        { en: "Encrypting the media", he: "להצפין את המדיה" },
        { en: "Relaying media when a direct peer-to-peer path can't be established through NAT/firewalls", he: "להעביר מדיה כשאי אפשר להקים מסלול peer-to-peer ישיר דרך NAT/firewalls" },
        { en: "Signaling SDP offers", he: "להעביר SDP offers (signaling)" },
        { en: "Compressing video", he: "לדחוס וידאו" }
      ], answer: 1,
      explain: { en: "STUN discovers your public address; TURN relays the traffic when P2P fails — and it's the expensive part.", he: "STUN מגלה את הכתובת הציבורית; TURN מעביר את התעבורה כש-P2P נכשל — וזה החלק היקר." } },
    { q: { en: "MQTT QoS 1 guarantees…", he: "MQTT QoS 1 מבטיח..." },
      options: [
        { en: "At-most-once delivery", he: "מסירה at-most-once" },
        { en: "At-least-once delivery — duplicates are possible", he: "מסירה at-least-once — ייתכנו כפילויות" },
        { en: "Exactly-once delivery", he: "מסירה exactly-once" },
        { en: "Ordered delivery across all topics", he: "מסירה לפי סדר בכל ה-topics" }
      ], answer: 1,
      explain: { en: "QoS 0 = at most once, QoS 1 = at least once (receiver must be idempotent), QoS 2 = exactly once via a 4-step handshake.", he: "QoS 0 = at most once, QoS 1 = at least once (המקבל חייב להיות אידמפוטנטי), QoS 2 = exactly once דרך handshake של 4 שלבים." } },
    { q: { en: "Your WebSocket gateway fails around 1,000 connections per process with 'too many open files'. Fix?", he: "ה-gateway של ה-WebSocket נופל סביב 1,000 connections ל-process עם 'too many open files'. תיקון?" },
      options: [
        { en: "Add more CPU", he: "להוסיף CPU" },
        { en: "Raise the file-descriptor limit (ulimit -n / LimitNOFILE) and fs.file-max", he: "להעלות את מגבלת ה-file descriptors (ulimit -n / LimitNOFILE) ואת fs.file-max" },
        { en: "Switch to HTTP/3", he: "לעבור ל-HTTP/3" },
        { en: "Disable heartbeats", he: "לכבות heartbeats" }
      ], answer: 1,
      explain: { en: "Each socket is a file descriptor; the default soft limit is often 1024.", he: "כל socket הוא file descriptor; מגבלת ה-soft הדיפולטית היא לרוב 1024." } }
  ],
  related: ["pr-http-versions", "arch-brokers", "arch-queues", "pr-integration-styles", "pr-queue-kinds", "pr-event-loop", "pr-sizing"]
});

INFRA.glossary.push(
  { term: "HTTP/2", track: "principal", def: { en: "Binary HTTP that multiplexes many streams over one TCP connection, with HPACK header compression; still suffers TCP head-of-line blocking.", he: "HTTP בינארי שעושה multiplexing להרבה streams על connection TCP אחד, עם דחיסת headers ב-HPACK; עדיין סובל מ-HOL blocking של TCP." }, lesson: "pr-http-versions" },
  { term: "QUIC / HTTP/3", track: "principal", def: { en: "UDP-based transport with built-in TLS 1.3, per-stream loss recovery, 1-RTT/0-RTT setup and connection migration; HTTP/3 is HTTP over QUIC.", he: "Transport מבוסס UDP עם TLS 1.3 מובנה, התאוששות מאובדן לכל stream, הקמה ב-1-RTT/0-RTT ו-connection migration; HTTP/3 הוא HTTP מעל QUIC." }, lesson: "pr-http-versions" },
  { term: "Head-of-line blocking", track: "principal", def: { en: "When one delayed or lost item stalls everything queued behind it — at the HTTP/1.1 level (pipelining) or the TCP level (HTTP/2).", he: "כשפריט אחד שמתעכב או אובד עוצר את כל מה שאחריו בתור — ברמת HTTP/1.1 (pipelining) או ברמת TCP (HTTP/2)." }, lesson: "pr-http-versions" },
  { term: "ALPN", track: "principal", def: { en: "TLS extension where client and server agree on the application protocol (h2, http/1.1) during the handshake, with no extra round trip.", he: "הרחבה של TLS שבה הלקוח והשרת מסכימים על פרוטוקול האפליקציה (h2, http/1.1) במהלך ה-handshake, בלי round trip נוסף." }, lesson: "pr-http-versions" },
  { term: "SPF / DKIM / DMARC", track: "principal", def: { en: "Email authentication trio: SPF lists allowed sending IPs, DKIM cryptographically signs messages, DMARC enforces alignment with the visible From: and sets a failure policy.", he: "שלישיית אימות המייל: SPF מונה IPs מורשים לשליחה, DKIM חותם קריפטוגרפית על הודעות, DMARC אוכף alignment מול ה-From: הגלוי וקובע מדיניות כשל." }, lesson: "pr-email-sms" },
  { term: "SMPP", track: "principal", def: { en: "Short Message Peer-to-Peer: the TCP protocol aggregators and carriers use to exchange SMS and delivery receipts.", he: "Short Message Peer-to-Peer: פרוטוקול ה-TCP שבו aggregators ו-carriers מחליפים SMS ואישורי מסירה." }, lesson: "pr-email-sms" },
  { term: "SMS pumping", track: "principal", def: { en: "Fraud where bots trigger OTP/SMS sends to premium numbers so attackers earn a share of the termination fees; defended by rate limits and country allowlists.", he: "הונאה שבה בוטים מפעילים שליחות OTP/SMS למספרי פרימיום כדי שהתוקפים ירוויחו נתח מעמלות הסיום; מתגוננים עם rate limits ו-allowlist של מדינות." }, lesson: "pr-email-sms" },
  { term: "SSE", track: "principal", def: { en: "Server-Sent Events: a one-way server→client stream over a long HTTP response (text/event-stream) with automatic browser reconnect; used for LLM token streaming.", he: "Server-Sent Events: stream חד-כיווני שרת←לקוח מעל תשובת HTTP ארוכה (text/event-stream) עם reconnect אוטומטי בדפדפן; משמש להזרמת tokens של LLM." }, lesson: "pr-realtime-protocols" },
  { term: "WebSocket", track: "principal", def: { en: "Full-duplex message channel created by upgrading an HTTP/1.1 connection (101 Switching Protocols); stateful, needs heartbeats and a pub/sub backplane to scale.", he: "ערוץ הודעות full-duplex שנוצר ע\"י upgrade ל-connection של HTTP/1.1 (101 Switching Protocols); עם state, צריך heartbeats ו-pub/sub backplane כדי לעשות scale." }, lesson: "pr-realtime-protocols" },
  { term: "MQTT", track: "principal", def: { en: "Lightweight broker-based pub/sub protocol for IoT with hierarchical topics, QoS 0/1/2, retained messages and Last Will.", he: "פרוטוקול pub/sub קליל מבוסס broker ל-IoT, עם topics היררכיים, QoS 0/1/2, הודעות retained ו-Last Will." }, lesson: "pr-realtime-protocols" }
);
