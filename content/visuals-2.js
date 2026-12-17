// Visual explainers for existing lessons (architecture, data, reliability, performance). Format: CONTENT_SCHEMA.md ("Visual explainer")
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
  const b = (en, he) => ({ en, he });
  const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
  const pct = (d) => (x) => +(x * 100).toFixed(d) + "%";

  // ================= Architecture =================
  V("arch-resilience", {
    kind: "scene", h: 250,
    t: b("Circuit breaker: fail fast, then test the water", "Circuit breaker: להיכשל מהר, ואז לבדוק את המים"),
    nodes: { u: [75, 110, b("Users", "משתמשים")], a: [250, 110, "Checkout", "threads: 5/50"], cb: [430, 110, "Breaker", "CLOSED"], p: [630, 110, "Payments", b("healthy", "תקין")], f: [430, 215, "Fallback", b("queue for later", "לתור, לטיפול בהמשך"), { w: 150 }] },
    links: [["u", "a"], ["a", "cb"], ["cb", "p"], ["cb", "f"]],
    steps: [
      { go: "u>a>cb>p", say: b("Normal day. The breaker is closed, like an electrical circuit: current flows.", "יום רגיל. ה-breaker סגור, כמו במעגל חשמלי: הזרם עובר."), pkt: "200 OK  40 ms" },
      { go: "a>cb>p", drop: true, say: b("Payments hangs. Every call waits for its full timeout and holds a thread. Without a breaker, Checkout dies too.", "ה-Payments נתקע. כל קריאה מחכה עד סוף ה-timeout ותופסת thread. בלי breaker גם ה-Checkout נופל."), pkt: "timeout 3000 ms", set: { p: b("hanging", "תקוע"), a: "threads: 48/50" } },
      { hot: ["cb"], dead: ["p"], say: b("Over 50% of the last 20 calls failed. The breaker opens.", "יותר מ-50% מתוך 20 הקריאות האחרונות נכשלו. ה-breaker נפתח."), set: { cb: "OPEN" } },
      { go: "u>a>cb>f", dead: ["p"], say: b("Calls now fail immediately and take the fallback. Checkout gets its threads back, and Payments gets quiet time to recover.", "עכשיו הקריאות נכשלות מיד ועוברות ל-fallback. ה-Checkout מקבל את ה-threads בחזרה, וה-Payments מקבל שקט להתאושש."), set: { a: "threads: 6/50" } },
      { go: "cb>p", say: b("After 30 seconds, half-open: a few trial calls are let through.", "אחרי 30 שניות, מצב half-open: כמה קריאות ניסיון עוברות."), set: { cb: "HALF-OPEN", p: b("recovering", "מתאושש") } },
      { go: "u>a>cb>p", say: b("The trials succeed, so it closes. If they had failed, it would have opened for another 30 seconds.", "הניסיונות הצליחו, אז הוא נסגר. אם היו נכשלים, הוא היה נפתח לעוד 30 שניות."), set: { cb: "CLOSED", p: b("healthy", "תקין") } }
    ]
  }, {
    kind: "lanes", unit: " s", ml: 90, max: 16, ticks: [0, 2, 4, 6, 8, 10, 12, 14, 16],
    t: b("Retries: backoff without jitter is still a stampede", "Retries: backoff בלי jitter זה עדיין עדר"),
    intro: b("Ten clients fail at the same second and retry with backoff of 1, 2, 4 and 8 seconds.", "עשרה clients נכשלים באותה שנייה ומנסים שוב עם backoff של 1, 2, 4 ו-8 שניות."),
    params: [{ id: "j", label: b("Jitter (% of the delay that is random)", "Jitter (כמה אחוז מההמתנה אקראי)"), min: 0, max: 100, step: 10, val: 0 }],
    legend: [["run", b("One attempt", "ניסיון אחד")]],
    data(p) {
      const hits = {}, rows = Array.from({ length: 10 }, (_, c) => {
        let t = 0; const s = [[0, .12, "run"]];
        [1, 2, 4, 8].forEach((d, k) => {
          const r = ((c * 7919 + k * 104729 + 17 * (c + 1) * (k + 3)) % 97) / 97; // fixed pseudo-random, so the picture is stable
          t += d * (1 - p.j / 100 * r); s.push([t, t + .12, "run"]);
          const w = Math.floor(t * 4); hits[w] = (hits[w] || 0) + 1;
        });
        return { n: "client " + (c + 1), s };
      });
      const peak = Math.max(...Object.values(hits));
      return { rows, say: b(`In the worst quarter second after the failure, <b>${peak}</b> attempts hit the server together.${p.j < 30 ? " Add jitter." : ""}`, `ברבע השנייה העמוס ביותר אחרי התקלה, <b>${peak}</b> ניסיונות פוגעים בשרת יחד.${p.j < 30 ? " הוסף jitter." : ""}`) };
    }
  });

  V("arch-caching", {
    kind: "line",
    t: b("Hit ratio: the last few percent matter most", "Hit ratio: האחוזים האחרונים הכי חשובים"),
    intro: b("This is the load that still reaches the database. Going from 90% to 95% halves it, and so does 98% to 99%.", "זה העומס שעדיין מגיע ל-database. מעבר מ-90% ל-95% חותך אותו בחצי, וגם מעבר מ-98% ל-99%."),
    params: [{ id: "q", label: b("Requests per second", "בקשות בשנייה"), min: 1000, max: 50000, step: 1000, val: 20000 }, { id: "cap", label: b("Database limit (queries/s)", "תקרת ה-database (שאילתות בשנייה)"), min: 500, max: 10000, step: 500, val: 3000 }],
    x: { label: "Cache hit ratio", min: .5, max: 1, ticks: [.5, .6, .7, .8, .9, 1], fmt: pct(1) },
    y: { label: b("Queries per second reaching the database", "שאילתות בשנייה שמגיעות ל-database"), min: 0, max: 25000, ticks: [0, 5000, 10000, 15000, 20000, 25000], fmt: (x) => Math.round(x).toLocaleString("en-US") },
    refs: [{ x: (p) => Math.max(0, 1 - p.cap / p.q), label: b("minimum safe hit ratio", "ה-hit ratio המינימלי הבטוח") }],
    series: [{ n: b("Database load", "עומס על ה-database"), f: (h, p) => p.q * (1 - h) }], table: [.5, .8, .9, .95, .98, .99],
    note: b("Left of the dashed line the database is over its limit. A cache restart drops you far to the left in one second.", "משמאל לקו המקווקו ה-database מעל התקרה שלו. restart של ה-cache זורק אותך רחוק שמאלה בשנייה אחת.")
  });

  V("staff-service-mesh", {
    kind: "scene", h: 340,
    t: b("Sidecar vs ambient: where the proxy lives", "Sidecar מול ambient: איפה ה-proxy יושב"),
    boxes: [[10, 10, 700, 135, b("Sidecar: a proxy in every Pod", "Sidecar: proxy בכל Pod")], [10, 160, 700, 170, b("Ambient: L4 per node, L7 only where needed", "Ambient: L4 לכל node, L7 רק איפה שצריך")]],
    nodes: { a: [85, 90, "App A"], pa: [255, 90, "Envoy", "sidecar"], pb: [455, 90, "Envoy", "sidecar"], b: [630, 90, "App B"], a2: [85, 225, "App A"], z1: [255, 225, "ztunnel", "node 1"], w: [355, 300, "waypoint", b("L7, optional", "L7, אופציונלי"), { w: 140, h: 44 }], z2: [455, 225, "ztunnel", "node 2"], b2: [630, 225, "App B"] },
    links: [["a", "pa"], ["pa", "pb"], ["pb", "b"], ["a2", "z1"], ["z1", "z2"], ["z1", "w"], ["w", "z2"], ["z2", "b2"]],
    steps: [
      { go: "a>pa", say: b("Sidecar: traffic is redirected into an Envoy that sits inside the same Pod.", "Sidecar: ה-traffic מופנה ל-Envoy שיושב בתוך אותו Pod.") },
      { go: "pa>pb>b", say: b("Two full L7 proxies on every call: mTLS, retries, metrics. You pay for both, in every Pod, even when you only wanted encryption.", "שני proxies מלאים של L7 בכל קריאה: mTLS, retries ומטריקות. אתה משלם על שניהם, בכל Pod, גם אם רצית רק הצפנה.") },
      { go: "a2>z1>z2>b2", say: b("Ambient: one small ztunnel per node handles mTLS and L4 identity. The Pods are untouched and don't need a restart to join.", "Ambient: ztunnel קטן אחד לכל node מטפל ב-mTLS ובזהות ב-L4. ה-Pods לא משתנים ולא צריכים restart כדי להצטרף.") },
      { go: "a2>z1>w>z2>b2", say: b("Need HTTP routing or L7 policy for this service? Add a waypoint proxy only for it.", "צריך HTTP routing או policy ב-L7 לשירות הזה? הוסף waypoint proxy רק בשבילו.") },
      { hot: ["a2"], dead: ["z1"], say: b("The trade: a broken sidecar hurts one Pod, a broken ztunnel hurts every mesh Pod on its node.", "המחיר: sidecar תקול פוגע ב-Pod אחד, ו-ztunnel תקול פוגע בכל ה-Pods של ה-mesh על אותו node.") }
    ]
  });

  V("pr-auth", {
    kind: "scene", h: 320,
    t: b("\"Log in with…\": the OIDC code flow", "כפתור \"התחבר עם…\": ה-code flow של OIDC"),
    nodes: { u: [90, 160, b("Browser", "הדפדפן")], a: [360, 50, b("Your app", "האפליקציה שלך"), b("no session", "אין session"), { w: 150 }], i: [360, 270, "Identity provider", b("knows the password", "מכיר את הסיסמה"), { w: 170 }], r: [620, 50, "API"] },
    links: [["u", "a"], ["u", "i"], ["a", "i"], ["a", "r"]],
    steps: [
      { go: "u>a>u", say: b("You press Log in. The app makes up a secret (the PKCE verifier), keeps it, and sends the browser away with only its hash.", "אתה לוחץ על כניסה. האפליקציה ממציאה סוד (ה-verifier של PKCE), שומרת אותו, ושולחת את הדפדפן הלאה רק עם ה-hash שלו."), pkt: "302 -> idp/authorize?client_id=app&state=x1&code_challenge=H(v)" },
      { go: "u>i", say: b("You type your password and MFA at the provider. Your app never sees them.", "אתה מקליד סיסמה ו-MFA אצל ה-provider. האפליקציה אף פעם לא רואה אותם.") },
      { go: "i>u>a", say: b("The provider sends the browser back with a one-time code. Without the secret the app kept, the code is useless.", "ה-provider מחזיר את הדפדפן עם קוד חד-פעמי. בלי הסוד שהאפליקציה שמרה, הקוד לא שווה כלום."), pkt: "302 -> app/callback?code=SplxlOB&state=x1" },
      { go: "a>i", say: b("The app checks <code>state</code>, then swaps the code directly with the provider, proving itself with the original secret.", "האפליקציה בודקת את ה-<code>state</code>, ואז מחליפה את הקוד ישירות מול ה-provider ומוכיחה את עצמה עם הסוד המקורי."), pkt: "POST /token  code=SplxlOB  code_verifier=v" },
      { go: "i>a", say: b("It gets an ID token (who you are, for the app) and an access token (what it may do, for the API).", "היא מקבלת ID token (מי אתה, בשביל האפליקציה) ו-access token (מה מותר, בשביל ה-API)."), set: { a: b("session created", "נוצר session") } },
      { go: "a>r", say: b("The API checks the signature, issuer, audience and expiry of the access token. An ID token should never be sent here.", "ה-API בודק חתימה, issuer, audience ותוקף של ה-access token. אף פעם לא שולחים לכאן ID token."), pkt: "Authorization: Bearer <access_token>" }
    ]
  });

  // ================= Data =================
  V("db-replication", {
    kind: "scene", h: 300,
    t: b("The write that was confirmed and lost", "ה-write שאושר ונעלם"),
    nodes: { a: [85, 150, b("App", "האפליקציה")], l: [320, 150, "Primary", "LSN 100"], f1: [600, 60, "Replica 1", "LSN 100", { w: 150 }], f2: [600, 240, "Replica 2", "LSN 100", { w: 150 }] },
    links: [["a", "l"], ["l", "f1"], ["l", "f2"], ["a", "f1"], ["a", "f2"]],
    steps: [
      { go: "a>l>a", say: b("Asynchronous replication. The primary writes to its own log and says OK right away.", "Replication אסינכרוני. ה-primary כותב ל-log שלו ומיד עונה OK."), pkt: "INSERT order 42 -> COMMIT OK", set: { l: "LSN 101" } },
      { go: "l>f1", say: b("Then it streams the change. Replica 1 is up to date. Replica 2 is 2 seconds behind.", "אחר כך הוא מזרים את השינוי. Replica 1 מעודכן. Replica 2 בפיגור של 2 שניות."), set: { f1: "LSN 101", f2: "LSN 100 (-2 s)" } },
      { go: "a>f2", drop: true, say: b("A read that lands on Replica 2 doesn't find the order the user just placed. For those reads, go to the primary or wait for the LSN.", "קריאה שנוחתת על Replica 2 לא מוצאת את ההזמנה שהמשתמש הרגע ביצע. לקריאות כאלה גש ל-primary או חכה ל-LSN."), pkt: "SELECT order 42 -> 0 rows" },
      { go: "a>l", drop: true, dead: ["l"], say: b("Order 43 is confirmed to the user, and the primary dies before streaming it.", "הזמנה 43 מאושרת למשתמש, וה-primary נופל לפני שהספיק להזרים אותה."), set: { l: "LSN 102" } },
      { go: "a>f1", dead: ["l"], say: b("Replica 1 is promoted at LSN 101. Order 43 is gone, although the user saw \"confirmed\". This gap is your RPO.", "Replica 1 מקודם ב-LSN 101. הזמנה 43 נעלמה, למרות שהמשתמש ראה \"אושר\". הפער הזה הוא ה-RPO שלך."), set: { f1: b("new primary, 101", "primary חדש, 101") } },
      { hot: ["f1", "f2"], dead: ["l"], say: b("Synchronous replication closes the gap: the commit waits for a replica. The price is latency on every write, and writes stop if no replica answers.", "Replication סינכרוני סוגר את הפער: ה-commit מחכה ל-replica. המחיר הוא latency בכל write, וכתיבות נעצרות אם אף replica לא עונה.") }
    ]
  });

  V("db-transactions", {
    kind: "scene", h: 190,
    t: b("Lost update: two withdrawals, one disappears", "Lost update: שתי משיכות, ואחת נעלמת"),
    nodes: { a: [110, 60, b("Transaction A", "טרנזקציה A"), b("withdraw 30", "משיכה של 30"), { w: 150 }], r: [360, 130, b("Account row", "שורת החשבון"), "balance = 100", { w: 160 }], c: [610, 60, b("Transaction B", "טרנזקציה B"), b("withdraw 50", "משיכה של 50"), { w: 150 }] },
    links: [["a", "r"], ["c", "r"]],
    steps: [
      { go: "r>a", say: b("A reads the balance into the application.", "טרנזקציה A קוראת את היתרה לתוך האפליקציה."), pkt: "SELECT balance -> 100", set: { a: b("sees 100", "רואה 100") } },
      { go: "r>c", say: b("B reads too, before A writes. Both hold 100 in memory.", "גם B קוראת, לפני ש-A כתבה. שתיהן מחזיקות 100 בזיכרון."), pkt: "SELECT balance -> 100", set: { c: b("sees 100", "רואה 100") } },
      { go: "a>r", say: b("A subtracts 30 in the application and writes the result.", "טרנזקציה A מחסרת 30 באפליקציה וכותבת את התוצאה."), pkt: "UPDATE SET balance = 70; COMMIT", set: { r: "balance = 70" } },
      { go: "c>r", drop: true, say: b("B subtracts 50 from its old 100 and erases A's work. 80 left the bank, but the balance dropped by 50. READ COMMITTED allows this.", "טרנזקציה B מחסרת 50 מה-100 הישן ומוחקת את העבודה של A. יצאו 80 מהבנק, אבל היתרה ירדה רק ב-50. רמת READ COMMITTED מאפשרת את זה."), pkt: "UPDATE SET balance = 50; COMMIT", set: { r: "balance = 50" } },
      { go: ["a>r", "c>r"], say: b("Replay it with fix 1: let the database do the math in one statement. The second update waits for the first and sees its result.", "אותו סיפור עם תיקון 1: תן ל-database לחשב במשפט אחד. ה-update השני מחכה לראשון ורואה את התוצאה שלו."), pkt: "UPDATE SET balance = balance - 50 WHERE id = 1 AND balance >= 50", set: { r: "balance = 20" } },
      { hot: ["r"], say: b("Fix 2: <code>SELECT … FOR UPDATE</code> locks the row while you think. Fix 3: a version column, or a stricter isolation level with retry.", "תיקון 2: <code>SELECT … FOR UPDATE</code> נועל את השורה בזמן שאתה מחשב. תיקון 3: עמודת version, או isolation level מחמיר יותר עם retry.") }
    ]
  });

  V("staff-kafka-deep", {
    kind: "scene", h: 330,
    t: b("acks=all, the ISR, and a broker that dies", "איך acks=all וה-ISR שורדים broker שנופל"),
    boxes: [[225, 10, 270, 310, "orders-0 · RF=3 · min.insync=2"]],
    nodes: { p: [90, 165, "Producer", "acks=all"], l: [360, 75, "Broker 1", "leader, offset 7", { w: 170 }], f2: [360, 170, "Broker 2", "follower, offset 7", { w: 170 }], f3: [360, 265, "Broker 3", "follower, offset 7", { w: 170 }], c: [630, 165, "Consumer", b("reads up to 7", "קורא עד 7"), { w: 130 }] },
    links: [["p", "l"], ["l", "f2"], ["f2", "f3"], ["p", "f2"], ["l", "c"], ["f2", "c"]],
    steps: [
      { go: "p>l", say: b("The producer sends a record to the partition's leader. It isn't confirmed yet.", "ה-producer שולח record ל-leader של ה-partition. הוא עוד לא מאושר."), pkt: "Produce offset 8", set: { l: "leader, offset 8" } },
      { go: "l>f2", hot: ["f3"], say: b("Followers pull from the leader, and both fetch offset 8. The followers that keep up are the in-sync replicas (ISR).", "ה-followers מושכים מה-leader, ושניהם מביאים את offset 8. אלה שעומדים בקצב הם ה-in-sync replicas, בקיצור ISR."), set: { f2: "follower, offset 8", f3: "follower, offset 8" } },
      { go: ["l>p", "l>c"], say: b("The whole ISR has it, so the high watermark moves. Only now does the producer get its ack and the consumer see the record.", "כל ה-ISR מחזיק אותו, אז ה-high watermark זז. רק עכשיו ה-producer מקבל ack וה-consumer רואה את ה-record."), set: { c: b("reads up to 8", "קורא עד 8") } },
      { hot: ["f2"], dead: ["l"], say: b("Broker 1 dies. The controller picks a new leader, but only from the ISR, so nothing confirmed is lost.", "Broker 1 נופל. ה-controller בוחר leader חדש, אבל רק מתוך ה-ISR, אז שום דבר שאושר לא הולך לאיבוד."), set: { f2: "leader, offset 8" } },
      { go: "p>f2>c", dead: ["l"], say: b("Clients refresh metadata and go to Broker 2. Two replicas are in sync, which still meets min.insync.replicas.", "ה-clients מרעננים metadata ועוברים ל-Broker 2. שני עותקים מסונכרנים, וזה עדיין עומד ב-min.insync.replicas.") },
      { go: "p>f2", drop: true, dead: ["l", "f3"], say: b("Broker 3 dies too. With one copy left, Kafka refuses acks=all writes instead of promising what it can't keep. Reads continue.", "גם Broker 3 נופל. כשנשאר עותק אחד, Kafka מסרב לכתיבות עם acks=all במקום להבטיח משהו שלא יוכל לקיים. קריאות ממשיכות."), pkt: "NotEnoughReplicasException" }
    ]
  });

  V("staff-consensus-consistency", {
    kind: "scene", h: 340,
    t: b("Raft: commit by majority, survive a partition", "Raft: לאשר ברוב, ולשרוד partition"),
    nodes: { c: [75, 170, "Client"], n1: [270, 170, "N1", "leader, term 4", { w: 130 }], n2: [430, 60, "N2", "follower", { w: 130 }], n3: [430, 280, "N3", "follower", { w: 130 }], n4: [630, 110, "N4", "follower", { w: 130 }], n5: [630, 240, "N5", "follower", { w: 130 }] },
    links: [["c", "n1"], ["n1", "n2"], ["n1", "n3"], ["n1", "n4"], ["n1", "n5"], ["n4", "n5"], ["n4", "n3"]],
    steps: [
      { go: "c>n1", say: b("Five nodes, one leader. The leader writes <code>x=5</code> to its log. Not committed yet.", "חמישה nodes ו-leader אחד. ה-leader כותב <code>x=5</code> ל-log שלו. עדיין לא committed."), pkt: "SET x=5" },
      { go: ["n1>n2", "n1>n3", "n1>n4", "n1>n5"], say: b("It sends the entry to everyone.", "הוא שולח את הרשומה לכולם."), pkt: "AppendEntries term=4 index=12 x=5" },
      { go: ["n2>n1", "n3>n1"], say: b("Two answers arrive. With the leader that's 3 of 5, a majority: committed. No need to wait for the slow ones.", "מגיעות שתי תשובות. יחד עם ה-leader זה 3 מתוך 5, כלומר רוב: committed. לא צריך לחכות לאיטיים.") },
      { go: "n1>c", say: b("The client gets OK.", "ה-client מקבל OK."), pkt: "OK" },
      { go: ["n1>n3", "n1>n4", "n1>n5"], drop: true, say: b("The network splits: N1 and N2 on one side, N3, N4 and N5 on the other.", "הרשת נחתכת: N1 ו-N2 בצד אחד, N3, N4 ו-N5 בצד השני.") },
      { go: ["n3>n4", "n5>n4"], say: b("The bigger side stops hearing heartbeats. N4 votes for itself, gets two more votes, and leads. Two leaders exist now, in different terms.", "הצד הגדול מפסיק לשמוע heartbeats. N4 מצביע לעצמו, מקבל עוד שני קולות ומוביל. עכשיו יש שני leaders, ב-terms שונים."), pkt: "RequestVote term=5 -> granted", set: { n4: "leader, term 5" } },
      { go: "c>n1", drop: true, say: b("The old leader can reach only 2 of 5, so nothing it accepts can be committed. No split brain.", "ה-leader הישן מגיע רק ל-2 מתוך 5, אז שום דבר שהוא מקבל לא יכול להפוך ל-committed. אין split brain."), pkt: "SET x=9 -> timeout" },
      { go: "n4>n1", say: b("The network heals. N1 sees term 5, steps down, and throws away its uncommitted entry.", "הרשת חוזרת. N1 רואה term 5, יורד מתפקידו וזורק את הרשומה שלא הפכה ל-committed."), set: { n1: "follower" } }
    ]
  });

  // ================= Reliability & performance =================
  const mmc = (c, rho) => { // M/M/c mean response time, in units of one service time (Erlang C)
    const a = c * rho; let B = 1;
    for (let k = 1; k <= c; k++) B = a * B / (k + a * B);
    const C = B / (1 - rho * (1 - B));
    return 1 + C / (c * (1 - rho));
  };
  V("staff-queueing-tail-latency", {
    kind: "line",
    t: b("The latency knee: why 90% busy is a bad plan", "הברך של ה-latency: למה 90% עומס זו תוכנית גרועה"),
    intro: b("Average response time of a worker pool, where one job is 10 ms of work. Drag the number of workers.", "זמן תגובה ממוצע של pool של workers, כשכל משימה היא 10 ms של עבודה. שנה את מספר ה-workers."),
    params: [{ id: "c", label: "Workers", min: 1, max: 32, step: 1, val: 4 }],
    x: { label: b("Utilization", "ניצולת"), min: 0, max: .99, ticks: [0, .2, .4, .6, .8, .99], fmt: pct(0) },
    y: { label: b("Average response time (ms)", "זמן תגובה ממוצע (ms)"), min: 0, max: 100, ticks: [0, 20, 40, 60, 80, 100], fmt: (x) => String(+x.toFixed(x < 100 ? 1 : 0)) },
    series: [{ n: b("Your pool", "ה-pool שלך"), f: (r, p) => 10 * mmc(p.c, r) }, { n: b("A single worker", "worker יחיד"), f: (r) => 10 * mmc(1, r) }],
    table: [.5, .7, .8, .9, .95, .99],
    note: b("M/M/c model: random arrivals and random job sizes. Real traffic is often burstier, so treat the curve as optimistic. Bigger pools can safely run hotter.", "מודל M/M/c: הגעות וגדלי משימות אקראיים. ב-traffic אמיתי יש לרוב יותר bursts, אז העקומה אופטימית. pools גדולים יכולים לעבוד בניצולת גבוהה יותר.")
  }, {
    kind: "line", after: 2,
    t: b("Fan-out: a rare slow call becomes a common slow page", "Fan-out: קריאה איטית נדירה הופכת לעמוד איטי נפוץ"),
    intro: b("One page waits for N backends. What is the chance that at least one of them is slow?", "עמוד אחד מחכה ל-N שירותים. מה הסיכוי שלפחות אחד מהם איטי?"),
    params: [{ id: "s", label: b("Slow calls per backend (%)", "קריאות איטיות לכל שירות (%)"), min: .1, max: 5, step: .1, val: 1 }],
    x: { label: b("Backends called in parallel", "שירותים שנקראים במקביל"), min: 1, max: 100, ticks: [1, 20, 40, 60, 80, 100], fmt: (x) => String(Math.round(x)) },
    y: { label: b("Requests that hit a slow call", "בקשות שפוגעות בקריאה איטית"), min: 0, max: 1, ticks: [0, .25, .5, .75, 1], fmt: pct(1) },
    series: [{ n: b("Slow requests", "בקשות איטיות"), f: (n, p) => 1 - Math.pow(1 - p.s / 100, Math.round(n)) }], table: [1, 5, 10, 50, 100]
  });

  V("latency-numbers", {
    kind: "bars", log: true, min: .5, max: 2e8,
    t: b("Latency numbers, on one line", "מספרי latency על קו אחד"),
    intro: b("Equal steps to the right multiply the time. The small text slows everything down so that one memory read takes a full second.", "כל צעד ימינה מכפיל את הזמן. הטקסט הקטן מאט הכול, כך שקריאה אחת מהזיכרון לוקחת שנייה שלמה."),
    rows: [
      ["L1 cache", 1, b("a hundredth of a second", "מאית שנייה"), "1 ns"], [b("Main memory", "זיכרון ראשי"), 100, b("1 second", "שנייה"), "100 ns"],
      [b("NVMe SSD random read", "קריאה אקראית מ-NVMe SSD"), 1e5, b("about 17 minutes", "בערך 17 דקות"), "100 µs"], [b("Round trip in the same data center", "Round trip באותו data center"), 5e5, b("about 1.4 hours", "בערך 1.4 שעות"), "0.5 ms"],
      [b("Hard disk seek", "Seek בדיסק מכני"), 1e7, b("about 28 hours", "בערך 28 שעות"), "10 ms"], [b("Round trip, US west coast to Europe", "Round trip מהחוף המערבי של ארה\"ב לאירופה"), 1.5e8, b("about 17 days", "בערך 17 ימים"), "150 ms"]
    ],
    note: b("Rounded, order-of-magnitude values.", "ערכים מעוגלים, לפי סדר גודל.")
  });

  V("rel-sli-slo-sla", {
    kind: "bars", log: true, min: .2, max: 600,
    t: b("What each nine leaves you, per 30 days", "כמה זמן כל תשיעייה משאירה לך ב-30 יום"),
    intro: b("Every extra nine divides the time you may be down by ten.", "כל תשיעייה נוספת מחלקת בעשר את הזמן שמותר לך להיות למטה."),
    rows: [["99%", 432, b("One bad evening fits inside.", "ערב רע אחד נכנס בפנים."), "7.2 h"], ["99.9%", 43.2, b("A person can be paged, log in and roll back, about once.", "אדם יכול לקבל page, להתחבר ולעשות rollback, בערך פעם אחת."), "43 min"], ["99.95%", 21.6, b("Only with a fast, practised rollback.", "רק עם rollback מהיר ומתורגל."), "22 min"], ["99.99%", 4.32, b("Too short for a human. Failover must be automatic.", "קצר מדי לאדם. ה-failover חייב להיות אוטומטי."), "4.3 min"], ["99.999%", .432, b("One slow DNS change spends it all.", "שינוי DNS איטי אחד מבזבז את הכול."), "26 s"]],
    note: b("Log scale: equal steps to the right multiply the time.", "סקאלה לוגריתמית: כל צעד ימינה מכפיל את הזמן.")
  });

  V("rel-error-budgets", {
    kind: "line",
    t: b("Burn rate: when does the budget run out?", "Burn rate: מתי ה-budget נגמר?"),
    intro: b("A burn rate of 1 spends exactly the whole budget by day 30.", "burn rate של 1 מבזבז בדיוק את כל ה-budget עד יום 30."),
    params: [{ id: "r", label: "Burn rate", min: .5, max: 15, step: .1, val: 6 }],
    x: { label: b("Days into the 30-day window", "ימים מתחילת חלון של 30 יום"), min: 0, max: 30, ticks: [0, 5, 10, 15, 20, 25, 30], fmt: (x) => String(+x.toFixed(1)) },
    y: { label: b("Error budget left", "כמה error budget נשאר"), min: 0, max: 1, ticks: [0, .25, .5, .75, 1], fmt: pct(0) },
    refs: [{ x: (p) => 30 / p.r, label: b("budget gone", "ה-budget נגמר") }],
    series: [{ n: b("At your burn rate", "בקצב שלך"), f: (d, p) => Math.max(0, 1 - d * p.r / 30) }, { n: b("Burn rate of 1", "Burn rate של 1"), f: (d) => 1 - d / 30 }],
    note: b("Common alerts for a 30-day window: 14.4 for one hour (2% of the budget, page), 6 for six hours (5%, page), 1 for three days (10%, ticket).", "התראות נפוצות לחלון של 30 יום: 14.4 במשך שעה (2% מה-budget, לשלוח page), 6 במשך שש שעות (5%, לשלוח page), ו-1 במשך שלושה ימים (10%, לפתוח ticket).")
  });

  V("perf-throughput-capacity-latency", {
    kind: "line",
    t: b("Adding workers: up, flat, then down", "להוסיף workers: עולה, מתיישר ואז יורד"),
    intro: b("The Universal Scalability Law. Contention flattens the curve. Coordination between workers bends it down.", "ה-Universal Scalability Law. מאבק על משאב משותף מיישר את העקומה, ותיאום בין workers מכופף אותה למטה."),
    params: [{ id: "a", label: b("Contention: serial work (%)", "Contention: עבודה סדרתית (%)"), min: 0, max: 20, step: .5, val: 3 }, { id: "k", label: b("Coordination cost (per 10,000)", "עלות תיאום (לכל 10,000)"), min: 0, max: 20, step: 1, val: 2 }],
    x: { label: "Workers", min: 1, max: 128, ticks: [1, 32, 64, 96, 128], fmt: (x) => String(Math.round(x)) },
    y: { label: b("Speedup compared with one worker", "פי כמה מהר לעומת worker אחד"), min: 0, max: 64, ticks: [0, 16, 32, 48, 64], fmt: (x) => "×" + +x.toFixed(1) },
    series: [{ n: b("Your system", "המערכת שלך"), f: (n, p) => n / (1 + p.a / 100 * (n - 1) + p.k / 1e4 * n * (n - 1)) }, { n: b("Perfect scaling", "scaling מושלם"), f: (n) => n }], table: [1, 8, 16, 32, 64, 128]
  });
  V("sec-ndr-network-detection", {
    kind: "scene", h: 330, after: 1,
    t: b("One break-in, seen from the corridor", "פריצה אחת, כמו שרואים אותה מהמסדרון"),
    intro: b("The sensor gets a copy of every packet that crosses the switch. Watch what it learns without reading any content.", "ה-sensor מקבל עותק של כל packet שעובר ב-switch. שים לב מה הוא לומד בלי לקרוא שום תוכן."),
    nodes: {
      a: [110, 60, b("Attacker's server", "השרת של התוקף"), "203.0.113.50", { w: 170 }],
      l: [110, 250, b("Laptop", "מחשב נייד"), "10.0.4.17", { w: 170 }],
      s: [360, 155, "Switch", "SPAN", { w: 130 }],
      d: [610, 250, b("File server", "שרת קבצים"), "10.0.9.20", { w: 170 }],
      n: [610, 60, b("NDR sensor", "ה-sensor של NDR"), b("learning", "לומד"), { w: 170 }]
    },
    links: [["a", "s"], ["l", "s"], ["s", "d"], ["s", "n"]],
    steps: [
      { go: ["l>s>a", "s>n"], pkt: "10.0.4.17 -> 203.0.113.50:443  612 B", say: b("Malware on the laptop calls its server. It looks like any HTTPS request, and one such request means nothing.", "malware על המחשב פונה לשרת שלו. זה נראה כמו כל בקשת HTTPS, ובקשה אחת כזאת לא אומרת כלום."), set: { n: b("1 connection", "חיבור אחד") } },
      { go: ["l>s>a", "s>n"], pkt: "gaps: 58s 63s 61s 57s 62s ...", hot: ["n"], say: b("It calls again about every minute, all night. The steady pace is the signal: this looks like a <strong>beacon</strong>.", "הוא פונה שוב בערך כל דקה, כל הלילה. הקצב הקבוע הוא הסימן: זה נראה כמו <strong>beacon</strong>."), set: { n: "beacon?" } },
      { go: ["l>s>d", "s>n"], pkt: "10.0.4.17 -> 10.0.9.20:445", hot: ["n"], say: b("The laptop opens a file server that it never spoke to. The border firewall can't see this, since the traffic stays inside.", "המחשב פונה לשרת קבצים שהוא אף פעם לא דיבר איתו. ה-firewall שעל הגבול לא רואה את זה, כי התעבורה נשארת בפנים."), set: { n: b("+ new neighbour", "+ שכן חדש") } },
      { go: ["d>s>l", "s>n"], pkt: "10.0.9.20 -> 10.0.4.17  80 GB", hot: ["n"], say: b("The laptop pulls far more data than usual. Three weak signs on one machine make one strong incident.", "המחשב מושך הרבה יותר נתונים מהרגיל. שלושה סימנים חלשים על מכונה אחת הם אירוע אחד חזק."), set: { n: b("incident", "אירוע") } },
      { go: "l>s", drop: true, dead: ["l"], say: b("The sensor has only a copy, so it can't block. It asks EDR or the switch to isolate the laptop.", "ל-sensor יש רק עותק, ולכן הוא לא יכול לחסום. הוא מבקש מ-EDR או מה-switch לבודד את המחשב."), set: { l: b("isolated", "מבודד") } }
    ]
  });
})();
