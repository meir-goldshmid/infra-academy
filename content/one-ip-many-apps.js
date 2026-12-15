/* Two questions everyone asks once: how one IP serves many containers, and how Cloudflare, GitHub Pages and a CDN differ. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track, lesson, def: b(en, he) }, aliases ? { aliases } : {}));

const REQUEST = pre(`
GET /orders HTTP/1.1
Host: api.example.com        <- this line decides which container answers`);
const COMPOSE = pre(`
# compose.yaml: only the proxy publishes ports
services:
  proxy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - ./certs:/certs:ro            # Cloudflare Origin CA certificate
    networks: [web]
  api:
    image: my-api:1.4
    networks: [web]                  # no "ports:", so not reachable from outside
  shop:
    image: my-shop:2.0
    networks: [web]
  admin:
    image: my-admin:1.1
    networks: [web]
networks:
  web:`);
const CADDY = pre(`
# Caddyfile: hostname -> container name : port INSIDE the container
(origin_cert) {
    tls /certs/origin.pem /certs/origin.key
}
api.example.com {
    import origin_cert
    reverse_proxy api:3000
}
shop.example.com {
    import origin_cert
    reverse_proxy shop:3000          # the same port as api, no conflict
}
admin.example.com {
    import origin_cert
    reverse_proxy admin:8080
}`);
const NGINX = pre(`
server {
    listen 443 ssl;
    server_name api.example.com;
    ssl_certificate     /certs/origin.pem;
    ssl_certificate_key /certs/origin.key;
    location / {
        proxy_pass http://api:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
server {                              # unknown hostname: refuse
    listen 443 ssl default_server;
    ssl_reject_handshake on;
}`);
const TUNNEL = pre(`
# cloudflared config.yml
tunnel: 6ff42ae2-765d-4adf-8112-31c55c1551ef
credentials-file: /etc/cloudflared/creds.json
ingress:
  - hostname: api.example.com
    service: http://api:3000
  - hostname: shop.example.com
    service: http://shop:3000
  - service: http_status:404          # required last rule: everything else`);

// ================================================================== One IP, many containers
INFRA.lessons.push({
  id: "one-ip-many-apps", track: "networking", order: 147, icon: "🏢", level: 1, minutes: 12,
  title: b("One IP, Many Containers: How the Right App Gets the Request", "IP אחד, הרבה קונטיינרים: איך הבקשה מגיעה לאפליקציה הנכונה"),
  tldr: b("Cloudflare doesn't know about your containers. It only knows that a hostname belongs to your VM's IP, and it passes the hostname along inside the request. On the VM, one program listens on ports 80 and 443: a reverse proxy. It reads the hostname and forwards the request to the right container.",
          "Cloudflare לא יודע שיש לך קונטיינרים. הוא יודע רק ששם מסוים שייך ל-IP של ה-VM, ומעביר את השם בתוך הבקשה. על ה-VM יש תוכנה אחת שמאזינה ל-ports 80 ו-443: reverse proxy. היא קוראת את השם ומעבירה את הבקשה לקונטיינר הנכון."),
  analogy: b("An office building has one street address and fifty companies. The courier (Cloudflare) knows only the address. The envelope says \"to: Accounting Ltd.\". The receptionist in the lobby (the reverse proxy) reads it and sends it to floor 3.",
             "לבניין משרדים יש כתובת אחת וחמישים חברות. השליח (Cloudflare) מכיר רק את הכתובת. על המעטפה כתוב \"לכבוד: חברת הנהלת חשבונות\". פקיד הקבלה בלובי (ה-reverse proxy) קורא את זה ושולח לקומה 3."),
  sections: [
    sec("Follow one request", "לעקוב אחרי בקשה אחת",
      `<p>Your VM has the IP <code>203.0.113.10</code>. Three names point to it, all with the orange cloud on:</p><table><tr><th>DNS record</th><th>Type</th><th>Value</th></tr><tr><td><code>api</code></td><td>A</td><td><code>203.0.113.10</code></td></tr><tr><td><code>shop</code></td><td>A</td><td><code>203.0.113.10</code></td></tr><tr><td><code>admin</code></td><td>A</td><td><code>203.0.113.10</code></td></tr></table><ol><li>The browser asks DNS for <code>api.example.com</code>. It gets an IP of <strong>Cloudflare</strong>, not yours.</li><li>It connects to Cloudflare and sends the request. The name is inside, in the <code>Host</code> header.</li><li>Cloudflare looks up the record for that name, finds <code>203.0.113.10</code>, and connects to port 443 there. It keeps the same <code>Host</code>.</li><li>On the VM, the reverse proxy reads <code>Host</code> and finds the rule for that name.</li><li>It forwards to the container <code>api</code> on port 3000, through the internal Docker network.</li></ol>${REQUEST}<p>So there are <strong>two separate decisions</strong>. Cloudflare decides <em>which server</em>. Your proxy decides <em>which container</em>.</p>`,
      `<p>ל-VM שלך יש את ה-IP <code>203.0.113.10</code>. שלושה שמות מצביעים עליו, וכולם עם ענן כתום:</p><table><tr><th>רשומת DNS</th><th>סוג</th><th>ערך</th></tr><tr><td><code>api</code></td><td>A</td><td><code>203.0.113.10</code></td></tr><tr><td><code>shop</code></td><td>A</td><td><code>203.0.113.10</code></td></tr><tr><td><code>admin</code></td><td>A</td><td><code>203.0.113.10</code></td></tr></table><ol><li>הדפדפן שואל את ה-DNS על <code>api.example.com</code>. הוא מקבל IP של <strong>Cloudflare</strong>, לא שלך.</li><li>הוא מתחבר ל-Cloudflare ושולח את הבקשה. השם נמצא בפנים, ב-header שנקרא <code>Host</code>.</li><li>Cloudflare מחפש את הרשומה של השם הזה, מוצא <code>203.0.113.10</code>, ומתחבר לשם ב-port 443. ה-<code>Host</code> נשאר אותו דבר.</li><li>על ה-VM, ה-reverse proxy קורא את ה-<code>Host</code> ומוצא את הכלל של השם הזה.</li><li>הוא מעביר לקונטיינר <code>api</code> ב-port 3000, דרך הרשת הפנימית של Docker.</li></ol>${REQUEST}<p>כלומר, יש כאן <strong>שתי החלטות נפרדות</strong>. Cloudflare מחליט <em>לאיזה שרת</em>. ה-proxy שלך מחליט <em>לאיזה קונטיינר</em>.</p>`),
    sec("Why not a port for each app?", "למה לא port לכל אפליקציה?",
      `<p>On one IP, only one process can listen on port 443. Without a proxy you'd give each container its own port on the VM: 3001, 3002, 8080. It works, with problems:</p><ul><li><strong>DNS has no ports.</strong> An A record holds only an IP. Users would have to type <code>example.com:3001</code>.</li><li><strong>Cloudflare forwards only certain ports.</strong> For HTTPS: 443, 2053, 2083, 2087, 2096 and 8443. For HTTP: 80, 8080, 8880, 2052, 2082, 2086 and 2095. Port 3001 through the orange cloud simply doesn't answer.</li><li>Every app has to handle certificates by itself.</li><li>Every open port is one more door to the internet.</li></ul><p>With a proxy, all apps can use port 3000 inside their own container. They don't collide, since each container has its own internal IP.</p><blockquote>💡 Cloudflare can change the port itself, with an <strong>Origin Rule</strong>: "if the hostname is api, connect to port 8443". It's useful when you can't run a proxy. You then maintain the mapping in Cloudflare and keep more ports open.</blockquote>`,
      `<p>על IP אחד, רק תהליך אחד יכול להאזין ל-port 443. בלי proxy היית נותן לכל קונטיינר port משלו על ה-VM: 3001, 3002, 8080. זה עובד, עם בעיות:</p><ul><li><strong>ב-DNS אין ports.</strong> רשומת A מחזיקה רק IP. המשתמשים היו צריכים להקליד <code>example.com:3001</code>.</li><li><strong>Cloudflare מעביר רק ports מסוימים.</strong> ב-HTTPS: 443, 2053, 2083, 2087, 2096 ו-8443. ב-HTTP: 80, 8080, 8880, 2052, 2082, 2086 ו-2095. לכן 3001 דרך הענן הכתום פשוט לא עונה.</li><li>כל אפליקציה צריכה לטפל לבד ב-certificates.</li><li>כל port פתוח הוא עוד דלת לאינטרנט.</li></ul><p>עם proxy, כל האפליקציות יכולות להשתמש ב-port 3000 בתוך הקונטיינר שלהן. אין התנגשות, כי לכל קונטיינר יש IP פנימי משלו.</p><blockquote>💡 גם Cloudflare יכול לשנות את ה-port, עם <strong>Origin Rule</strong>: "אם השם הוא api, להתחבר ל-port 8443". זה שימושי כשאי אפשר להריץ proxy. המחיר: מנהלים את המיפוי ב-Cloudflare ומשאירים יותר ports פתוחים.</blockquote>`),
    sec("Build it: Compose and Caddy", "לבנות את זה: Compose ו-Caddy",
      `${COMPOSE}${CADDY}<p>Inside a Compose network, Docker runs a small DNS server. That's why the proxy can write <code>api:3000</code> and not an IP: the container's IP changes on every restart, and its name doesn't.</p><p>Create the Origin CA certificate in the Cloudflare dashboard, under SSL/TLS, and set the mode to <strong>Full (strict)</strong>. Browsers don't trust that certificate directly, so it fits only names that go through Cloudflare.</p><p>To add an app: one DNS record, one service, one block in the Caddyfile.</p>`,
      `${COMPOSE}${CADDY}<p>בתוך רשת של Compose, Docker מריץ שרת DNS קטן. לכן ה-proxy יכול לכתוב <code>api:3000</code> ולא IP: ה-IP של הקונטיינר משתנה בכל restart, והשם לא.</p><p>יוצרים את ה-Origin CA certificate בלוח הבקרה של Cloudflare, תחת SSL/TLS, וקובעים את המצב <strong>Full (strict)</strong>. דפדפנים לא סומכים ישירות על ה-certificate הזה, ולכן הוא מתאים רק לשמות שעוברים דרך Cloudflare.</p><p>כדי להוסיף אפליקציה: רשומת DNS אחת, service אחד, ובלוק אחד ב-Caddyfile.</p>`),
    sec("The same idea with nginx or Traefik", "אותו רעיון עם nginx או Traefik",
      `${NGINX}<table><tr><th>Proxy</th><th>How it learns about apps</th><th>Choose it when</th></tr><tr><td>Caddy</td><td>A short file</td><td>You want the least work. It can also get public certificates by itself.</td></tr><tr><td>nginx</td><td>A longer file</td><td>You already know it, or need fine control</td></tr><tr><td>Traefik</td><td>Labels on the containers, read live from Docker</td><td>Containers come and go often</td></tr><tr><td>Kubernetes Ingress or Gateway</td><td>Objects in the cluster</td><td>The same idea, on many machines</td></tr></table><p>You can also split by path: <code>example.com/api</code> to one container and <code>example.com/</code> to another. Names are simpler, as cookies, redirects and asset links inside the app need no changes.</p>`,
      `${NGINX}<table><tr><th>Proxy</th><th>איך הוא לומד על האפליקציות</th><th>מתי לבחור בו</th></tr><tr><td>Caddy</td><td>קובץ קצר</td><td>כשרוצים הכי מעט עבודה. הוא גם יודע להשיג לבד certificates ציבוריים.</td></tr><tr><td>nginx</td><td>קובץ ארוך יותר</td><td>כשכבר מכירים אותו, או צריכים שליטה עדינה</td></tr><tr><td>Traefik</td><td>labels על הקונטיינרים, שנקראים בזמן אמת מ-Docker</td><td>כשקונטיינרים עולים ויורדים הרבה</td></tr><tr><td>Ingress או Gateway ב-Kubernetes</td><td>אובייקטים ב-cluster</td><td>אותו רעיון, על הרבה מכונות</td></tr></table><p>אפשר לפצל גם לפי נתיב: <code>example.com/api</code> לקונטיינר אחד ו-<code>example.com/</code> לאחר. שמות פשוטים יותר, כי לא צריך לשנות cookies, redirects וקישורים לקבצים בתוך האפליקציה.</p>`),
    sec("What about HTTPS? The name is encrypted", "ומה עם HTTPS? הרי השם מוצפן",
      `<p>The <code>Host</code> header is encrypted, and the server must choose a certificate <em>before</em> it can decrypt. So the client also sends the name at the start of the TLS handshake. This is <strong>SNI</strong>.</p><table><tr><th>Where</th><th>What</th><th>Used for</th></tr><tr><td>SNI, in the handshake</td><td><code>api.example.com</code></td><td>Choosing the certificate</td></tr><tr><td><code>Host</code>, inside the encrypted request</td><td><code>api.example.com</code></td><td>Choosing the container</td></tr></table><p>It happens twice: between the browser and Cloudflare, and again between Cloudflare and your VM. Cloudflare opens the first and reads the request. That is what lets it cache, filter and route.</p><p>A database or SSH has no <code>Host</code> header, so this trick doesn't work for them. They need a separate port, or a tunnel. They usually shouldn't be open to the internet at all.</p>`,
      `<p>ה-header של <code>Host</code> מוצפן, והשרת חייב לבחור certificate <em>לפני</em> שהוא יכול לפענח. לכן הלקוח שולח את השם גם בתחילת ה-TLS handshake. לזה קוראים <strong>SNI</strong>.</p><table><tr><th>איפה</th><th>מה</th><th>בשביל מה</th></tr><tr><td>SNI, בתוך ה-handshake</td><td><code>api.example.com</code></td><td>בחירת ה-certificate</td></tr><tr><td><code>Host</code>, בתוך הבקשה המוצפנת</td><td><code>api.example.com</code></td><td>בחירת הקונטיינר</td></tr></table><p>זה קורה פעמיים: בין הדפדפן ל-Cloudflare, ושוב בין Cloudflare ל-VM שלך. Cloudflare פותח את החיבור הראשון וקורא את הבקשה. בזכות זה הוא יכול לשמור ב-cache, לסנן ולנתב.</p><p>ל-DB או ל-SSH אין header של <code>Host</code>, ולכן הטריק לא עובד בשבילם. הם צריכים port נפרד או tunnel. בדרך כלל הם בכלל לא צריכים להיות פתוחים לאינטרנט.</p>`),
    sec("The version with no open ports: Tunnel", "הגרסה בלי ports פתוחים: Tunnel",
      `<p>With Cloudflare Tunnel, a small container on your VM opens a connection <em>out</em> to Cloudflare. Requests come back through it. Here Cloudflare's side does hold the mapping from name to container:</p>${TUNNEL}<table><tr><th></th><th>Open ports and a proxy</th><th>Tunnel</th></tr><tr><td>Inbound ports</td><td>443, from Cloudflare's IPs only</td><td>None</td></tr><tr><td>Who picks the container</td><td>Your proxy</td><td><code>cloudflared</code>, by its ingress rules</td></tr><tr><td>Static IP needed</td><td>Yes</td><td>No, it works at home too</td></tr><tr><td>Without Cloudflare</td><td>Still works after a DNS change</td><td>Doesn't work</td></tr></table>`,
      `<p>עם Cloudflare Tunnel, קונטיינר קטן על ה-VM פותח חיבור <em>החוצה</em> אל Cloudflare. הבקשות חוזרות דרכו. כאן המיפוי משם לקונטיינר כתוב בהגדרות של ה-tunnel עצמו:</p>${TUNNEL}<table><tr><th></th><th>ports פתוחים ו-proxy</th><th>Tunnel</th></tr><tr><td>ports נכנסים</td><td>443, רק מכתובות ה-IP של Cloudflare</td><td>אין</td></tr><tr><td>מי בוחר את הקונטיינר</td><td>ה-proxy שלך</td><td><code>cloudflared</code>, לפי כללי ה-ingress שלו</td></tr><tr><td>צריך IP קבוע</td><td>כן</td><td>לא, עובד גם בבית</td></tr><tr><td>בלי Cloudflare</td><td>ממשיך לעבוד אחרי שינוי DNS</td><td>לא עובד</td></tr></table>`),
    sec("When it breaks: who is at fault?", "כשזה נשבר: אצל מי הבעיה?",
      `<table><tr><th>You see</th><th>Where it stopped</th><th>Check</th></tr><tr><td>Error 522</td><td>Cloudflare can't reach the VM in time</td><td>Firewall, wrong IP, VM down</td></tr><tr><td>Error 521</td><td>The VM refused the connection</td><td>Is the proxy running and listening on 443?</td></tr><tr><td>Error 525 or 526</td><td>TLS between Cloudflare and the VM</td><td>The certificate on the proxy</td></tr><tr><td>502 from your proxy</td><td>The proxy can't reach the container</td><td>Wrong name or port, container down, not on the same network</td></tr><tr><td>The wrong app answers</td><td>No rule matched this name</td><td>The hostname in the proxy config, and its default site</td></tr></table><p>The most useful test skips Cloudflare and asks the VM directly, with the right name:</p>${pre(`curl -k --resolve api.example.com:443:203.0.113.10 https://api.example.com/health`)}<p>It works here and fails in the browser? The problem is between Cloudflare and the VM. It fails here too? The problem is on the VM. If your firewall accepts only Cloudflare's IPs, run it from the VM itself with <code>127.0.0.1</code>.</p>`,
      `<table><tr><th>מה רואים</th><th>איפה זה נעצר</th><th>מה בודקים</th></tr><tr><td>שגיאה 522</td><td>Cloudflare לא מצליח להגיע ל-VM בזמן</td><td>Firewall, IP שגוי, VM כבוי</td></tr><tr><td>שגיאה 521</td><td>ה-VM סירב לחיבור</td><td>האם ה-proxy רץ ומאזין ל-443?</td></tr><tr><td>שגיאה 525 או 526</td><td>ה-TLS בין Cloudflare ל-VM</td><td>ה-certificate שעל ה-proxy</td></tr><tr><td>502 מה-proxy שלך</td><td>ה-proxy לא מגיע לקונטיינר</td><td>שם או port שגויים, קונטיינר למטה, לא באותה רשת</td></tr><tr><td>האפליקציה הלא נכונה עונה</td><td>שום כלל לא התאים לשם</td><td>השם בתצורת ה-proxy, ואתר ברירת המחדל שלו</td></tr></table><p>הבדיקה הכי שימושית מדלגת על Cloudflare ושואלת ישירות את ה-VM, עם השם הנכון:</p>${pre(`curl -k --resolve api.example.com:443:203.0.113.10 https://api.example.com/health`)}<p>כאן זה עובד ובדפדפן לא? הבעיה בין Cloudflare ל-VM. גם כאן זה נכשל? הבעיה על ה-VM. אם ה-firewall מקבל רק כתובות של Cloudflare, מריצים מתוך ה-VM עצמו עם <code>127.0.0.1</code>.</p>`)
  ],
  diagram: "browser\n   |  https://api.example.com\n   v\nCloudflare          DNS: api, shop, admin -> 203.0.113.10\n   |  Host: api.example.com   (picks the SERVER)\n   v\nVM 203.0.113.10:443\n   |\n   v\nreverse proxy       reads Host  (picks the CONTAINER)\n   |-- api.example.com   -> api:3000\n   |-- shop.example.com  -> shop:3000\n   '-- admin.example.com -> admin:8080",
  handsOn: [
    { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' -H 'Host: shop.example.com' http://127.0.0.1/", what: b("On the VM: the same IP with another name. Change the name and another app answers (or a redirect to HTTPS).", "על ה-VM: אותו IP עם שם אחר. משנים את השם ואפליקציה אחרת עונה (או redirect ל-HTTPS).") },
    { cmd: "docker ps --format 'table {{.Names}}\\t{{.Ports}}'", what: b("Only the proxy should show 0.0.0.0:443. Another app with 0.0.0.0 is open to the world.", "רק ה-proxy צריך להציג 0.0.0.0:443. אפליקציה אחרת עם 0.0.0.0 פתוחה לעולם.") },
    { cmd: "docker compose exec proxy wget -qO- http://api:3000/health", what: b("Can the proxy reach the container by its name?", "האם ה-proxy מגיע לקונטיינר לפי השם?") },
    { cmd: "dig +short api.example.com", what: b("Cloudflare IPs mean that the orange cloud is on. Your own IP means that it's off.", "כתובות של Cloudflare אומרות שהענן הכתום פעיל. ה-IP שלך אומר שהוא כבוי.") }
  ],
  mnemonic: b("DNS finds the building, Host finds the floor.", "ה-DNS מוצא את הבניין, ה-Host מוצא את הקומה."),
  pitfalls: [
    b("Publishing a database with <code>ports: \"5432:5432\"</code>. Docker writes its own firewall rules, so it's open to the internet even when <code>ufw</code> says that it's blocked. Leave out <code>ports</code>, or write <code>127.0.0.1:5432:5432</code>.", "לפרסם DB עם <code>ports: \"5432:5432\"</code>. Docker כותב כללי firewall משלו, ולכן ה-DB פתוח לאינטרנט גם כש-<code>ufw</code> אומר שהוא חסום. מוותרים על <code>ports</code>, או כותבים <code>127.0.0.1:5432:5432</code>."),
    b("<code>localhost:3000</code> in the proxy config. Inside the proxy's container, localhost is the proxy itself. Use the service name.", "לכתוב <code>localhost:3000</code> בתצורת ה-proxy. בתוך הקונטיינר של ה-proxy, localhost הוא ה-proxy עצמו. משתמשים בשם ה-service."),
    b("Port 443 open to everyone. Anyone who finds your IP skips Cloudflare's protection. Allow only Cloudflare's published ranges, or use a Tunnel.", "port 443 פתוח לכולם. מי שמוצא את ה-IP שלך עוקף את ההגנה של Cloudflare. מאפשרים רק את הטווחים ש-Cloudflare מפרסם, או משתמשים ב-Tunnel."),
    b("Logging the connection's IP and seeing only Cloudflare. The visitor's address is in <code>CF-Connecting-IP</code>. Trust it only when the connection really came from Cloudflare.", "לרשום בלוג את ה-IP של החיבור ולראות רק את Cloudflare. כתובת המבקר נמצאת ב-<code>CF-Connecting-IP</code>. סומכים עליה רק כשהחיבור באמת הגיע מ-Cloudflare.")
  ],
  interview: [
    { q: b("Ten apps run in containers on one VM with one public IP. How do you expose them?", "עשר אפליקציות רצות בקונטיינרים על VM אחד עם IP ציבורי אחד. איך חושפים אותן?"), a: b("Ten DNS names point to the same IP. One reverse proxy publishes 80 and 443, ends TLS using SNI to choose the certificate, and routes by the Host header to container names on a private Docker network. Only the proxy publishes ports. The weak point is that the VM and the proxy are single points of failure, so when uptime matters I'd add a second VM behind a load balancer.", "עשרה שמות DNS מצביעים לאותו IP. reverse proxy אחד מפרסם את 80 ו-443, מסיים את ה-TLS ובוחר certificate לפי SNI, ומנתב לפי ה-header של Host לשמות קונטיינרים ברשת Docker פרטית. רק ה-proxy מפרסם ports. נקודת התורפה היא שגם ה-VM וגם ה-proxy הם SPOF, ולכן כשהזמינות חשובה מוסיפים VM שני מאחורי load balancer.") }
  ],
  quiz: [
    { q: b("What does Cloudflare know about your containers?", "מה Cloudflare יודע על הקונטיינרים שלך?"), options: [b("Their names and ports", "את השמות וה-ports שלהם"), b("Nothing, only the IP behind each hostname", "כלום, רק את ה-IP שמאחורי כל שם"), b("Their internal IPs", "את כתובות ה-IP הפנימיות"), b("The compose file", "את קובץ ה-compose")], answer: 1, explain: b("With ordinary DNS records, the choice of container happens on your VM.", "עם רשומות DNS רגילות, בחירת הקונטיינר קורית על ה-VM שלך.") },
    { q: b("Which part of the request tells the proxy where to send it?", "איזה חלק בבקשה אומר ל-proxy לאן לשלוח אותה?"), options: [b("The source IP", "ה-IP של המקור"), b("The User-Agent", "ה-User-Agent"), b("The Host header", "ה-header של Host"), b("The cookie", "ה-cookie")], answer: 2, explain: b("The name that the user typed travels in every request.", "השם שהמשתמש הקליד נוסע בכל בקשה.") },
    { q: b("Two containers both listen on port 3000. Is it a conflict?", "שני קונטיינרים מאזינים ל-port 3000. יש התנגשות?"), options: [b("No, each has its own network address", "לא, לכל אחד יש כתובת רשת משלו"), b("Yes, always", "כן, תמיד"), b("Only with HTTPS", "רק עם HTTPS"), b("Only in Compose", "רק ב-Compose")], answer: 0, explain: b("A conflict appears only if both publish the same port on the VM.", "התנגשות קורית רק אם שניהם מפרסמים את אותו port על ה-VM.") }
  ],
  related: ["cloudflare-front-door", "cloudflare-tunnel-access", "net-proxies-hands-on", "docker-compose", "cdn-cloudflare-pages-diff"]
});

// ================================================================== Cloudflare vs GitHub Pages vs CDN
INFRA.lessons.push({
  id: "cdn-cloudflare-pages-diff", track: "web", order: 60, icon: "🧩", level: 1, minutes: 9,
  title: b("CDN, Cloudflare and GitHub Pages: What's the Difference?", "CDN, Cloudflare ו-GitHub Pages: מה ההבדל?"),
  tldr: b("They answer different questions. GitHub Pages is a <strong>place where files live</strong>. A CDN is a <strong>technique</strong>: copies of your content near users. Cloudflare is a <strong>company</strong> that sits in front of any site, with a CDN as one of its services. You can use one, or put Cloudflare in front of GitHub Pages.",
          "הם עונים על שאלות שונות. GitHub Pages הוא <strong>מקום שהקבצים גרים בו</strong>. CDN הוא <strong>טכניקה</strong>: עותקים של התוכן קרוב למשתמשים. Cloudflare היא <strong>חברה</strong> שיושבת לפני כל אתר, וה-CDN הוא אחד השירותים שלה. אפשר להשתמש באחד מהם, או לשים את Cloudflare לפני GitHub Pages."),
  analogy: b("GitHub Pages is the bakery that keeps your bread. A CDN is the idea of a shelf in every neighbourhood. Cloudflare is a delivery company that runs such shelves, and also has guards, a phone directory and, if you like, a bakery of its own.",
             "GitHub Pages הוא המאפייה ששומרת את הלחם שלך. CDN הוא הרעיון של מדף בכל שכונה. Cloudflare היא חברת הפצה שמפעילה מדפים כאלה, ויש לה גם שומרים, ספר טלפונים, ואם רוצים, גם מאפייה משלה."),
  sections: [
    sec("Side by side", "זה מול זה",
      `<table><tr><th></th><th>GitHub Pages</th><th>A CDN</th><th>Cloudflare</th></tr><tr><td>What is it?</td><td>Hosting for static files</td><td>A network of caches</td><td>A platform in front of your site</td></tr><tr><td>Holds the original?</td><td>Yes</td><td>No, only copies that expire</td><td>Not as a proxy. Yes with Pages, Workers or R2.</td></tr><tr><td>Runs your code?</td><td>No</td><td>No, or small functions</td><td>Yes, with Workers</td></tr><tr><td>Works for an API on your VM?</td><td>No</td><td>It can pass it through</td><td>Yes</td></tr><tr><td>DNS</td><td>No, you bring it</td><td>Usually no</td><td>Yes</td></tr><tr><td>Firewall and DDoS protection</td><td>GitHub protects its own platform, and you set nothing</td><td>Often an extra</td><td>Yes, and you write the rules</td></tr><tr><td>You update it by</td><td><code>git push</code></td><td>Changing the origin, then a purge or waiting</td><td>Depends on the service</td></tr></table>`,
      `<table><tr><th></th><th>GitHub Pages</th><th>CDN</th><th>Cloudflare</th></tr><tr><td>מה זה?</td><td>אחסון לקבצים סטטיים</td><td>רשת של caches</td><td>פלטפורמה לפני האתר שלך</td></tr><tr><td>מחזיק את המקור?</td><td>כן</td><td>לא, רק עותקים שפג תוקפם</td><td>לא בתור proxy. כן עם Pages, Workers או R2.</td></tr><tr><td>מריץ את הקוד שלך?</td><td>לא</td><td>לא, או פונקציות קטנות</td><td>כן, עם Workers</td></tr><tr><td>מתאים ל-API שעל ה-VM שלך?</td><td>לא</td><td>יכול להעביר אותו הלאה</td><td>כן</td></tr><tr><td>DNS</td><td>לא, מביאים מבחוץ</td><td>בדרך כלל לא</td><td>כן</td></tr><tr><td>Firewall והגנת DDoS</td><td>GitHub מגנים על הפלטפורמה שלהם, ואתה לא מגדיר כלום</td><td>לעיתים תוספת</td><td>כן, ואתה כותב את הכללים</td></tr><tr><td>איך מעדכנים</td><td><code>git push</code></td><td>משנים את המקור, ואז purge או המתנה</td><td>תלוי בשירות</td></tr></table>`),
    sec("Why they get mixed up", "למה מתבלבלים ביניהם",
      `<ul><li><strong>GitHub Pages already uses a CDN.</strong> Files are cached near visitors, with <code>cache-control: max-age=600</code>. So a push can take some minutes to show.</li><li><strong>Cloudflare has a product called Pages too.</strong> That one is hosting, a direct competitor of GitHub Pages.</li><li><strong>"Cloudflare" may mean five things:</strong> the DNS, the proxy (orange cloud), the CDN, the firewall, or the hosting.</li></ul><p>Three questions sort it out: where is the original file, who answers the user, and who decides how long a copy lives?</p>`,
      `<ul><li><strong>GitHub Pages כבר משתמש ב-CDN.</strong> הקבצים נשמרים ב-cache קרוב למבקרים, עם <code>cache-control: max-age=600</code>. לכן push יכול להופיע רק אחרי כמה דקות.</li><li><strong>גם ל-Cloudflare יש מוצר בשם Pages.</strong> זה אחסון, מתחרה ישיר של GitHub Pages.</li><li><strong>"Cloudflare" יכול להיות חמישה דברים:</strong> ה-DNS, ה-proxy (ענן כתום), ה-CDN, ה-firewall או האחסון.</li></ul><p>שלוש שאלות עושות סדר: איפה הקובץ המקורי, מי עונה למשתמש, ומי מחליט כמה זמן עותק חי?</p>`),
    sec("Four setups", "ארבעה מבנים",
      `${pre(`
1. GitHub Pages alone
   browser -> GitHub's CDN -> your files

2. Cloudflare in front of GitHub Pages
   browser -> Cloudflare (rules, cache) -> GitHub's CDN -> your files

3. Cloudflare Pages or Workers
   browser -> Cloudflare (your files are already here)

4. Cloudflare in front of a VM
   browser -> Cloudflare -> VM -> reverse proxy -> container`)}<table><tr><th>You have</th><th>Choose</th></tr><tr><td>Docs, a portfolio or a course in a public repo</td><td>1. Nothing to run, free.</td></tr><tr><td>The same, with redirects, custom headers or a firewall</td><td>2, or move to 3. Two caches in a row are harder to debug.</td></tr><tr><td>A frontend with a preview for each PR, or some server code</td><td>3</td></tr><tr><td>APIs, databases, containers</td><td>4. GitHub Pages can't run them.</td></tr><tr><td>Large video files</td><td>Object storage with a CDN</td></tr></table>`,
      `${pre(`
1. GitHub Pages alone
   browser -> GitHub's CDN -> your files

2. Cloudflare in front of GitHub Pages
   browser -> Cloudflare (rules, cache) -> GitHub's CDN -> your files

3. Cloudflare Pages or Workers
   browser -> Cloudflare (your files are already here)

4. Cloudflare in front of a VM
   browser -> Cloudflare -> VM -> reverse proxy -> container`)}<table><tr><th>מה יש לך</th><th>מה לבחור</th></tr><tr><td>תיעוד, תיק עבודות או קורס ב-repo ציבורי</td><td>מבנה 1. אין מה לתפעל, בחינם.</td></tr><tr><td>אותו דבר, עם redirects, headers משלך או firewall</td><td>מבנה 2, או מעבר ל-3. שני caches ברצף קשים יותר לדיבוג.</td></tr><tr><td>Frontend עם preview לכל PR, או קצת קוד שרת</td><td>מבנה 3</td></tr><tr><td>APIs, DBs, קונטיינרים</td><td>מבנה 4. GitHub Pages לא יכול להריץ אותם.</td></tr><tr><td>קובצי וידאו גדולים</td><td>Object storage עם CDN</td></tr></table>`),
    sec("The limits that decide", "המגבלות שמכריעות",
      `<table><tr><th></th><th>GitHub Pages</th><th>Cloudflare Pages, free plan</th></tr><tr><td>Size</td><td>Site up to 1 GB</td><td>20,000 files, up to 25 MiB each</td></tr><tr><td>Traffic</td><td>100 GB a month, a soft limit</td><td>Static requests aren't charged</td></tr><tr><td>Builds</td><td>10 an hour, a soft limit that doesn't apply to your own Actions workflow</td><td>500 a month, one at a time</td></tr><tr><td>Business use</td><td>Not for running an online shop or selling SaaS</td><td>Allowed</td></tr><tr><td>Your own headers</td><td>No</td><td>Yes, a <code>_headers</code> file</td></tr></table><p>Limits change. Check the official pages before you depend on one.</p>`,
      `<table><tr><th></th><th>GitHub Pages</th><th>Cloudflare Pages בתוכנית החינמית</th></tr><tr><td>גודל</td><td>אתר עד 1 GB</td><td>20,000 קבצים, עד 25 MiB לקובץ</td></tr><tr><td>תעבורה</td><td>100 GB בחודש, מגבלה רכה</td><td>בקשות סטטיות לא מחויבות</td></tr><tr><td>Builds</td><td>10 בשעה, מגבלה רכה שלא חלה על workflow משלך ב-Actions</td><td>500 בחודש, אחד בכל פעם</td></tr><tr><td>שימוש עסקי</td><td>לא להפעלת חנות או למכירת SaaS</td><td>מותר</td></tr><tr><td>Headers משלך</td><td>לא</td><td>כן, קובץ <code>_headers</code></td></tr></table><p>המגבלות משתנות. בודקים בעמודים הרשמיים לפני שמסתמכים עליהן.</p>`),
    sec("\"I deployed and still see the old page\"", "\"עשיתי deploy ועדיין רואה את הדף הישן\"",
      `<p>Each cache on the way can hold an old copy. Check from the inside out:</p><ol><li><strong>The deploy:</strong> did the build finish?</li><li><strong>GitHub's CDN:</strong> wait up to 10 minutes. There is no purge button.</li><li><strong>Cloudflare:</strong> look at <code>cf-cache-status</code>. By default it doesn't cache HTML. It does cache CSS, JS and images.</li><li><strong>The browser:</strong> a hard reload, Ctrl+Shift+R.</li></ol><p>The real fix is a new name for changed files, such as <code>app.3f9c.js</code>. A new name is never in any cache.</p>`,
      `<p>כל cache בדרך יכול להחזיק עותק ישן. בודקים מבפנים החוצה:</p><ol><li><strong>ה-deploy:</strong> האם ה-build הסתיים?</li><li><strong>ה-CDN של GitHub:</strong> מחכים עד 10 דקות. אין כפתור purge.</li><li><strong>Cloudflare:</strong> מסתכלים על <code>cf-cache-status</code>. כברירת מחדל הוא לא שומר HTML. הוא כן שומר CSS, JS ותמונות.</li><li><strong>הדפדפן:</strong> טעינה מלאה עם Ctrl+Shift+R.</li></ol><p>הפתרון האמיתי הוא שם חדש לקובץ שהשתנה, כמו <code>app.3f9c.js</code>. שם חדש אף פעם לא נמצא בשום cache.</p>`)
  ],
  handsOn: [
    { cmd: "curl -sI https://example.com | grep -iE 'server|cache|age|cf-ray|x-github'", what: b("Who answered? cf-ray means Cloudflare. x-github-request-id means GitHub. Both means setup 2.", "מי ענה? cf-ray אומר Cloudflare. x-github-request-id אומר GitHub. שניהם ביחד הם מבנה 2.") },
    { cmd: "dig +short www.example.com", what: b("185.199.108-111.153 is GitHub Pages directly. Other addresses mean something in front of it.", "הטווח 185.199.108-111.153 הוא GitHub Pages ישירות. כתובות אחרות אומרות שיש משהו לפניו.") }
  ],
  mnemonic: b("Pages stores, a CDN copies, Cloudflare stands in front.", "Pages שומר, CDN מעתיק, Cloudflare עומד מלפנים."),
  pitfalls: [
    b("Asking GitHub Pages to run a Node or Python server. It serves files only. An API needs a VM, a container platform or functions.", "לבקש מ-GitHub Pages להריץ שרת Node או Python. הוא מגיש רק קבצים. API צריך VM, פלטפורמת קונטיינרים או פונקציות."),
    b("Putting a secret in a static site's JavaScript. Every visitor can read it, with any host and any CDN.", "לשים secret ב-JavaScript של אתר סטטי. כל מבקר יכול לקרוא אותו, עם כל אחסון וכל CDN."),
    b("A \"cache everything\" rule on a site with logins. One user's page may be served to another.", "כלל \"cache everything\" על אתר עם התחברות. דף של משתמש אחד עלול להגיע לאחר.")
  ],
  interview: [
    { q: b("What does a CDN give a site whose users are all in one city?", "מה CDN נותן לאתר שכל המשתמשים שלו בעיר אחת?"), a: b("Less on distance, but still something: it absorbs traffic peaks, takes load and bandwidth cost off the origin, ends TLS close by and can serve cached content while the origin is down. For dynamic, personal responses it helps little.", "פחות במרחק, אבל עדיין משהו: הוא סופג שיאי תעבורה, מוריד עומס ועלות bandwidth מהמקור, מסיים TLS קרוב, ויכול להגיש תוכן מה-cache כשהמקור למטה. לתשובות דינמיות ואישיות הוא עוזר מעט.") }
  ],
  quiz: [
    { q: b("Which of these can hold the only copy of your site?", "מי מאלה יכול להחזיק את העותק היחיד של האתר?"), options: [b("A CDN cache", "cache של CDN"), b("Cloudflare's DNS", "ה-DNS של Cloudflare"), b("The browser", "הדפדפן"), b("GitHub Pages", "GitHub Pages")], answer: 3, explain: b("It is hosting. A cache may delete its copy at any time.", "הוא אחסון. cache יכול למחוק את העותק שלו בכל רגע.") },
    { q: b("You have a Python API in a container. Which setup fits?", "יש לך API ב-Python בתוך קונטיינר. איזה מבנה מתאים?"), options: [b("GitHub Pages alone", "GitHub Pages לבד"), b("Cloudflare in front of a VM", "Cloudflare לפני VM"), b("Only a CDN", "רק CDN"), b("Only DNS", "רק DNS")], answer: 1, explain: b("Something has to run the code. Cloudflare protects it and routes to it.", "משהו צריך להריץ את הקוד. Cloudflare מגן עליו ומנתב אליו.") },
    { q: b("A response has both cf-ray and x-github-request-id. What does it mean?", "בתשובה יש גם cf-ray וגם x-github-request-id. מה זה אומר?"), options: [b("Cloudflare is in front of GitHub Pages", "Cloudflare נמצא לפני GitHub Pages"), b("The site was hacked", "האתר נפרץ"), b("DNS is wrong", "ה-DNS שגוי"), b("GitHub uses Cloudflare", "GitHub משתמשים ב-Cloudflare")], answer: 0, explain: b("Both added their header on the way.", "שניהם הוסיפו header בדרך.") }
  ],
  related: ["cloudflare-front-door", "gh-pages-deep", "cloudflare-pages-deep", "static-platforms-compare", "one-ip-many-apps"]
});

G("Origin Rule", "networking", "one-ip-many-apps", "A Cloudflare rule that changes how it connects to your server, for example to another port.", "כלל ב-Cloudflare שמשנה איך הוא מתחבר לשרת שלך, למשל ל-port אחר.");
})();
