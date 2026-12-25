window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Principal Engineer Playbook — platforms, big data, backups, privacy */

INFRA.lessons.push({
  id: "pr-platforms",
  track: "principal",
  order: 60,
  icon: "⚖️",
  level: 3,
  minutes: 15,
  title: { en: "Node.js vs Java vs Go vs .NET vs Python vs Rust: Choosing a Platform", he: "Node.js מול Java מול Go מול .NET מול Python מול Rust: בחירת פלטפורמה" },
  tldr: {
    en: "Pick the runtime by workload shape (IO-bound vs CPU-bound), latency/memory budget, startup needs and — most of all — the team that will run it for five years; benchmarks are the tie-breaker, not the decision.",
    he: "בוחרים runtime לפי צורת העומס (IO-bound מול CPU-bound), תקציב latency/זיכרון, צורכי startup, ובעיקר — הצוות שיתחזק את זה חמש שנים; benchmarks הם שובר שוויון, לא ההחלטה."
  },
  intro: {
    en: `<p>Architecture review, first item: a team wants to write its new service in Rust. They bring a benchmark chart where Rust is far above everything else. The rest of the company runs Node.js and Java, and nobody on call has ever debugged a Rust process. You're asked to approve or reject.</p>
<p>The chart is true, and it answers the wrong question. We'll look at what really differs between the platforms, put rough numbers on it, and see where one of them breaks. By the end you'll have a short table and one question that together settle most of these reviews.</p>`,
    he: `<p>Architecture review, נושא ראשון: צוות רוצה לכתוב את השירות החדש שלו ב-Rust. הם מביאים גרף benchmark שבו Rust נמצאת הרבה מעל כל השאר. שאר החברה מריצה Node.js ו-Java, ואף אחד מה-on-call לא דיבג אף פעם process של Rust. מבקשים ממך לאשר או לדחות.</p>
<p>הגרף נכון, והוא עונה על השאלה הלא נכונה. נראה מה באמת שונה בין הפלטפורמות, ניתן לזה מספרים גסים, ונראה איפה אחת מהן נשברת. בסוף יהיו לך טבלה קצרה ושאלה אחת, שיחד סוגרות את רוב הדיונים האלה.</p>`
  },
  analogy: {
    en: "Node.js is one super-fast waiter who never waits at a table — he takes an order, hands it to the kitchen and moves on; great until a customer asks him to cook (CPU work), then the whole restaurant stalls. Java is a big hotel kitchen: slow to open in the morning (JVM warm-up), but once hot it feeds thousands with industrial efficiency. Go is a food truck fleet: small, cheap, starts instantly, every truck the same simple menu. .NET is Java's twin kitchen with a different brand of appliances. Python is the friendly home cook with every recipe book in the world (data/ML libraries) — but only one burner at a time (the GIL). Rust is a Michelin chef: perfect, no waste (no GC), but training takes years.",
    he: "Node.js זה מלצר אחד מהיר במיוחד שאף פעם לא מחכה ליד שולחן — לוקח הזמנה, מעביר למטבח וממשיך הלאה; מעולה עד שלקוח מבקש ממנו לבשל (עבודת CPU), ואז כל המסעדה נתקעת. Java זה מטבח של מלון גדול: לוקח זמן להתחמם בבוקר (JVM warm-up), אבל כשהוא חם הוא מאכיל אלפים ביעילות תעשייתית. Go זה צי של פוד-טראקים: קטנים, זולים, מתניעים מיד, לכולם אותו תפריט פשוט. .NET זה התאום של Java עם מותג מכשירים אחר. Python זה הטבח הביתי החביב עם כל ספרי המתכונים בעולם (ספריות data/ML) — אבל רק להבה אחת בכל פעם (ה-GIL). Rust זה שף מישלן: מושלם, בלי בזבוז (בלי GC), אבל ההכשרה לוקחת שנים."
  },
  sections: [
    {
      h: { en: "What really differs: how the runtime waits", he: "מה באמת שונה: איך ה-runtime מחכה" },
      body: {
        en: `<p>A typical service spends most of its time waiting for a database or another service. So the first thing to compare is what each runtime does while it waits. Read the "Concurrency model" column first:</p>
<table>
<tr><th>Platform</th><th>Concurrency model</th><th>Memory mgmt</th><th>Compiled to</th></tr>
<tr><td>Node.js</td><td>1 event loop thread + libuv pool (4)</td><td>GC (V8)</td><td>JIT (V8)</td></tr>
<tr><td>Java 21+</td><td>OS threads + virtual threads (Loom)</td><td>GC (G1/ZGC)</td><td>JIT (HotSpot) / native (GraalVM)</td></tr>
<tr><td>Go</td><td>goroutines on M:N scheduler</td><td>GC (concurrent, low pause)</td><td>native binary</td></tr>
<tr><td>.NET 8+</td><td>thread pool + async/await</td><td>GC (gen0/1/2)</td><td>JIT (RyuJIT) / Native AOT</td></tr>
<tr><td>Python</td><td>threads (GIL) / asyncio / processes</td><td>refcount + GC</td><td>bytecode interpreter</td></tr>
<tr><td>Rust</td><td>OS threads / async (tokio)</td><td>ownership, no GC</td><td>native binary</td></tr>
</table>
<p>Speed, memory and failure modes follow from this table. A Node service with one blocked event loop serves <em>nobody</em>. A Java service whose 200 platform threads all wait on a slow DB serves nobody either, for a different reason: the thread pool ran out. Goroutines and Java's virtual threads avoid both. They are cheap threads that share a few OS threads (M:N), so simple blocking code scales like async.</p>
<blockquote>💡 Real world: PHP and Ruby run one request per process or thread (PHP-FPM, Puma). It's simple and robust, since a crash kills one request, but 30–100 MB per worker caps the concurrency of each box.</blockquote>
<p>How much do these models differ in numbers?</p>`,
        he: `<p>שירות טיפוסי מבלה את רוב הזמן בהמתנה ל-DB או לשירות אחר. לכן הדבר הראשון להשוות הוא מה כל runtime עושה בזמן שהוא מחכה. קרא קודם את העמודה "מודל מקביליות":</p>
<table>
<tr><th>פלטפורמה</th><th>מודל מקביליות</th><th>ניהול זיכרון</th><th>מקומפל ל-</th></tr>
<tr><td>Node.js</td><td>thread אחד של event loop + libuv pool (4)</td><td>GC (V8)</td><td>JIT (V8)</td></tr>
<tr><td>Java 21+</td><td>OS threads + virtual threads (Loom)</td><td>GC (G1/ZGC)</td><td>JIT (HotSpot) / native (GraalVM)</td></tr>
<tr><td>Go</td><td>goroutines על scheduler מסוג M:N</td><td>GC (concurrent, pauses קצרים)</td><td>native binary</td></tr>
<tr><td>.NET 8+</td><td>thread pool + async/await</td><td>GC (gen0/1/2)</td><td>JIT (RyuJIT) / Native AOT</td></tr>
<tr><td>Python</td><td>threads (GIL) / asyncio / processes</td><td>refcount + GC</td><td>interpreter של bytecode</td></tr>
<tr><td>Rust</td><td>OS threads / async (tokio)</td><td>ownership, בלי GC</td><td>native binary</td></tr>
</table>
<p>המהירות, הזיכרון ודרכי הכשל נובעים מהטבלה הזאת. שירות Node עם event loop חסום לא משרת <em>אף אחד</em>. גם שירות Java שכל 200 ה-platform threads שלו מחכים ל-DB איטי לא משרת אף אחד, אבל מסיבה אחרת: ה-thread pool נגמר. ה-goroutines וה-virtual threads של Java נמנעים משתי הבעיות. אלה threads זולים שחולקים כמה OS threads (מודל M:N), ולכן קוד blocking פשוט מתנהג בסקייל כמו async.</p>
<blockquote>💡 מהשטח: PHP ו-Ruby מריצים בקשה אחת לכל process או thread (PHP-FPM, Puma). זה פשוט ועמיד, כי קריסה הורגת בקשה אחת, אבל 30 עד 100 MB לכל worker מגבילים את המקביליות של כל מכונה.</blockquote>
<p>בכמה המודלים האלה שונים במספרים?</p>`
      }
    },
    {
      h: { en: "The numbers behind the benchmark chart", he: "המספרים שמאחורי גרף ה-benchmark" },
      body: {
        en: `<p>This is a rough ceiling for a tiny JSON response with no database call. Real numbers depend a lot on hardware, framework and tuning, and one DB call per request lowers all of them, so use the table only to compare the platforms with each other. Compare the req/s column with the memory and cold start columns:</p>
<table>
<tr><th>Platform</th><th>req/s (JSON)</th><th>Idle RSS</th><th>Cold start</th><th>p99 risk</th></tr>
<tr><td>Rust (axum)</td><td>150k+</td><td>5–10 MB</td><td>~5 ms</td><td>lowest</td></tr>
<tr><td>Go (net/http)</td><td>100k+</td><td>10–20 MB</td><td>~10 ms</td><td>low</td></tr>
<tr><td>.NET (Kestrel)</td><td>100k+</td><td>50–80 MB</td><td>100–300 ms (AOT ~20)</td><td>GC gen2</td></tr>
<tr><td>Java (Spring Boot)</td><td>50–100k</td><td>150–300 MB</td><td>2–6 s (GraalVM ~50 ms)</td><td>GC, warm-up</td></tr>
<tr><td>Node.js (Fastify)</td><td>30–60k</td><td>40–60 MB</td><td>~100–300 ms</td><td>blocked loop</td></tr>
<tr><td>Python (FastAPI)</td><td>5–15k/worker</td><td>40–80 MB</td><td>0.5–2 s</td><td>GIL, CPU</td></tr>
</table>
<p>The team's chart shows the first column. Translate it to money before you react: 10k req/s at peak needs ~1 Go pod, or ~2–4 Python pods (4 workers each) once you leave some headroom. Across 100 services that's real cloud spend, and usually still less than one engineer's salary.</p>
<blockquote>⚠️ Production tip: in serverless (Lambda, Cloud Run scale-to-zero) the cold start column dominates, because users feel a 4 s Spring Boot start on every scale-up. Use Go/Node/Rust, a GraalVM native image, .NET AOT, or SnapStart/min instances.</blockquote>
<p>The last column, p99 risk, is where services get hurt in production. Take its Node.js entry, "blocked loop", as the example.</p>`,
        he: `<p>זו תקרה משוערת לתשובת JSON קטנה, בלי קריאה ל-database. המספרים האמיתיים תלויים מאוד בחומרה, ב-framework וב-tuning, וקריאת DB אחת בכל בקשה מורידה את כולם, אז השתמש בטבלה רק כדי להשוות בין הפלטפורמות. השווה את העמודה req/s לעמודות של הזיכרון ושל ה-cold start:</p>
<table>
<tr><th>פלטפורמה</th><th>req/s (JSON)</th><th>RSS במנוחה</th><th>Cold start</th><th>סיכון p99</th></tr>
<tr><td>Rust (axum)</td><td>150k+</td><td>5–10 MB</td><td>~5 ms</td><td>הכי נמוך</td></tr>
<tr><td>Go (net/http)</td><td>100k+</td><td>10–20 MB</td><td>~10 ms</td><td>נמוך</td></tr>
<tr><td>.NET (Kestrel)</td><td>100k+</td><td>50–80 MB</td><td>100–300 ms (AOT ~20)</td><td>GC gen2</td></tr>
<tr><td>Java (Spring Boot)</td><td>50–100k</td><td>150–300 MB</td><td>2–6 s (GraalVM ~50 ms)</td><td>GC, warm-up</td></tr>
<tr><td>Node.js (Fastify)</td><td>30–60k</td><td>40–60 MB</td><td>~100–300 ms</td><td>loop חסום</td></tr>
<tr><td>Python (FastAPI)</td><td>5–15k ל-worker</td><td>40–80 MB</td><td>0.5–2 s</td><td>GIL, CPU</td></tr>
</table>
<p>הגרף של הצוות מראה את העמודה הראשונה. לפני שאתה מגיב, תרגם אותה לכסף: 10k req/s בשיא דורשים בערך pod אחד של Go, או 2 עד 4 pods של Python (עם 4 workers בכל אחד) אם משאירים קצת מרווח. ב-100 שירותים זה כסף אמיתי בחשבון הענן, ובדרך כלל עדיין פחות ממשכורת של מהנדס אחד.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-serverless (Lambda, או Cloud Run עם scale-to-zero) עמודת ה-cold start קובעת, כי המשתמשים מרגישים startup של 4 שניות של Spring Boot בכל scale-up. השתמש ב-Go/Node/Rust, ב-GraalVM native image, ב-.NET AOT, או ב-SnapStart ו-min instances.</blockquote>
<p>העמודה האחרונה, סיכון p99, היא המקום שבו שירותים נפגעים בפרודקשן. ניקח כדוגמה את השורה של Node.js, "loop חסום".</p>`
      }
    },
    {
      h: { en: "One blocked loop: where Node.js shines and where it hurts", he: "לולאה אחת חסומה: איפה Node.js זורח ואיפה הוא כואב" },
      body: {
        en: `<p>Node <strong>shines</strong> when the work is mostly waiting: APIs over databases and other services, a BFF (a backend that aggregates APIs for one frontend), realtime (one process holds 10k+ idle WebSocket or SSE connections), and SSR for React/Next.js. Frontend and backend can share TypeScript types, and the npm ecosystem is huge.</p>
<p>It <strong>hurts</strong> when the main thread has to compute: resizing images, parsing big JSON, generating PDFs, crypto, ML. If one request uses 200 ms of CPU, every other request waits 200 ms. See what happens here to <code>/health</code>, which has nothing to do with the report:</p>
<pre>// One CPU-heavy route freezes the whole server
app.get("/report", (req, res) =&gt; {
  const rows = buildHugeReport();   // 800 ms of pure CPU
  res.json(rows);                   // /health also waits 800 ms
});

// Fix: move CPU work off the loop
const { Worker } = require("node:worker_threads");
app.get("/report", (req, res) =&gt; {
  const w = new Worker("./report-worker.js");
  w.once("message", (rows) =&gt; res.json(rows));
});</pre>
<p>In the first version the report holds the only thread for 800 ms, and even the health check waits. In the second, a worker thread does the computing and the loop stays free. The report isn't faster, but it stops hurting everyone else.</p>
<p>Three more things come with running Node. One process uses one thread for your code, so use all the cores with several pods or the <code>cluster</code> module. Match <code>--max-old-space-size</code> to the container limit. And npm's supply chain incidents (left-pad, event-stream) make lockfiles and audits mandatory.</p>
<blockquote>💡 Real world: Netflix, PayPal and LinkedIn moved edge/BFF layers to Node for developer speed and kept heavy back-end services on the JVM. Different languages for different layers are normal.</blockquote>
<p>Every platform has a weak spot like this one. Can you spot it by reading the code?</p>`,
        he: `<p>Node <strong>זורח</strong> כשהעבודה היא בעיקר המתנה: APIs מעל DB ומעל שירותים אחרים, BFF (קיצור של backend for frontend, שמאגד APIs ל-frontend אחד), realtime (process אחד מחזיק 10k+ connections רדומים של WebSocket או SSE), ו-SSR ל-React או ל-Next.js. ה-frontend וה-backend יכולים לחלוק טיפוסי TypeScript, והאקוסיסטם של npm ענק.</p>
<p>הוא <strong>כואב</strong> כשה-main thread צריך לחשב: שינוי גודל של תמונות, parsing של JSON ענק, יצירת PDF, קריפטו, ML. אם בקשה אחת צורכת 200 ms של CPU, כל בקשה אחרת מחכה 200 ms. ראה מה קורה כאן ל-<code>/health</code>, שאין לו שום קשר לדוח:</p>
<pre>// One CPU-heavy route freezes the whole server
app.get("/report", (req, res) =&gt; {
  const rows = buildHugeReport();   // 800 ms of pure CPU
  res.json(rows);                   // /health also waits 800 ms
});

// Fix: move CPU work off the loop
const { Worker } = require("node:worker_threads");
app.get("/report", (req, res) =&gt; {
  const w = new Worker("./report-worker.js");
  w.once("message", (rows) =&gt; res.json(rows));
});</pre>
<p>בגרסה הראשונה הדוח תופס את ה-thread היחיד ל-800 ms, ואפילו ה-health check מחכה. בשנייה, worker thread עושה את החישוב וה-loop נשאר פנוי. הדוח לא נהיה מהיר יותר, אבל הוא מפסיק לפגוע בכל השאר.</p>
<p>עוד שלושה דברים באים עם הרצה של Node. ל-process אחד יש thread אחד לקוד שלך, ולכן כדי לנצל את כל הליבות מריצים כמה pods או משתמשים במודול <code>cluster</code>. את <code>--max-old-space-size</code> צריך להתאים ל-limit של הקונטיינר. ואירועי ה-supply chain של npm (left-pad, event-stream) הופכים lockfiles ו-audits לחובה.</p>
<blockquote>💡 מהשטח: Netflix, PayPal ו-LinkedIn העבירו שכבות edge/BFF ל-Node בשביל מהירות פיתוח, והשאירו את שירותי ה-backend הכבדים על ה-JVM. שפות שונות לשכבות שונות זה דבר נורמלי.</blockquote>
<p>לכל פלטפורמה יש נקודת חולשה כזאת. האם אפשר לזהות אותה מקריאת הקוד?</p>`
      }
    },
    {
      h: { en: "Six languages, one endpoint, no visible difference", he: "שש שפות, endpoint אחד, ואין הבדל שרואים" },
      body: {
        en: `<p>Here is the same <code>/ping</code> endpoint on all six platforms. Look for anything that would make you prefer one:</p>
<pre>// Node.js (Fastify)
fastify.get("/ping", async () =&gt; ({ ok: true }));

// Go
http.HandleFunc("/ping", func(w http.ResponseWriter,
    r *http.Request) {
  json.NewEncoder(w).Encode(map[string]bool{"ok": true})
})

// Java (Spring Boot)
@GetMapping("/ping")
Map&lt;String, Boolean&gt; ping() { return Map.of("ok", true); }

// C# (.NET minimal API)
app.MapGet("/ping", () =&gt; new { ok = true });

# Python (FastAPI)
@app.get("/ping")
async def ping(): return {"ok": True}

// Rust (axum)
async fn ping() -&gt; Json&lt;Value&gt; { Json(json!({"ok": true})) }</pre>
<p>There's almost nothing to find; the hello-world looks the same everywhere. The differences appear in month 6: profiling a memory leak, tuning GC, handling 5k concurrent connections, shipping a 30 MB image or a 300 MB one, onboarding a new hire. A demo won't show you any of that, so the decision needs other inputs.</p>`,
        he: `<p>הנה אותו endpoint, <code>/ping</code>, בכל שש הפלטפורמות. חפש משהו שיגרום לך להעדיף אחת מהן:</p>
<pre>// Node.js (Fastify)
fastify.get("/ping", async () =&gt; ({ ok: true }));

// Go
http.HandleFunc("/ping", func(w http.ResponseWriter,
    r *http.Request) {
  json.NewEncoder(w).Encode(map[string]bool{"ok": true})
})

// Java (Spring Boot)
@GetMapping("/ping")
Map&lt;String, Boolean&gt; ping() { return Map.of("ok", true); }

// C# (.NET minimal API)
app.MapGet("/ping", () =&gt; new { ok = true });

# Python (FastAPI)
@app.get("/ping")
async def ping(): return {"ok": True}

// Rust (axum)
async fn ping() -&gt; Json&lt;Value&gt; { Json(json!({"ok": true})) }</pre>
<p>כמעט אין מה למצוא. ה-hello-world נראה אותו דבר בכל מקום. ההבדלים מופיעים בחודש השישי: לאתר memory leak, לכוון את ה-GC, לטפל ב-5k חיבורים במקביל, להוציא image של 30 MB או של 300 MB, לקלוט עובד חדש. דמו לא יראה לך שום דבר מזה, ולכן ההחלטה צריכה נתונים אחרים.</p>`
      }
    },
    {
      h: { en: "Approve or reject? The table, then the team", he: "לאשר או לדחות? קודם הטבלה, אחר כך הצוות" },
      body: {
        en: `<p>Start from the shape of the workload. Find the row that describes the new service:</p>
<table>
<tr><th>If the workload is…</th><th>Lean towards</th></tr>
<tr><td>IO-heavy API, BFF, realtime, full-stack TS team</td><td>Node.js (TypeScript)</td></tr>
<tr><td>Infra tooling, CLIs, proxies, k8s operators, small fast services</td><td>Go</td></tr>
<tr><td>Large domain-heavy enterprise system, big org, mature libs</td><td>Java/Kotlin or .NET</td></tr>
<tr><td>Data, ML, scripting, glue, notebooks</td><td>Python</td></tr>
<tr><td>Hot path where every µs and MB counts, safety-critical, edge</td><td>Rust</td></tr>
<tr><td>Serverless with spiky traffic</td><td>Node / Go / Python (small), or native-compiled JVM/.NET</td></tr>
</table>
<p>The table gives you a candidate. Then come the non-technical filters, which usually win: <strong>what does the team already know and operate?</strong> Every new language costs CI templates, base images, security scanning, observability libraries, on-call knowledge and hiring. A principal's default answer is "use the paved road unless the gain is big and measurable".</p>
<p>So ask the Rust team where every µs and MB counts in their service. If it's a hot path at the edge and they can show the gain, approve it, together with a plan for who will be on call. If it's an API that waits for a database, the chart was measuring something their users will never feel, and the company's Node.js or Java will do.</p>
<blockquote>⚠️ Production tip: the same goes for rewriting an existing service. Profile first. Most "slow Node/Python" services are slow because of N+1 queries, missing indexes or no connection pooling, and a rewrite copies those faithfully.</blockquote>
<p>What to remember: the workload narrows the list, the team picks from it, and the benchmark breaks ties. To see the blocked loop from the inside, continue to <a href="#/lesson/pr-event-loop">the event loop</a>. For the "GC" entries in the tables, read <a href="#/lesson/pr-garbage-collection">garbage collection</a>.</p>`,
        he: `<p>התחל מהצורה של העומס. מצא את השורה שמתארת את השירות החדש:</p>
<table>
<tr><th>אם העומס הוא…</th><th>נוטים ל-</th></tr>
<tr><td>API עם הרבה IO, BFF, realtime, צוות full-stack ב-TS</td><td>Node.js (TypeScript)</td></tr>
<tr><td>כלי תשתית, CLIs, proxies, k8s operators, שירותים קטנים ומהירים</td><td>Go</td></tr>
<tr><td>מערכת enterprise גדולה עם דומיין כבד, ארגון גדול, ספריות בוגרות</td><td>Java/Kotlin או .NET</td></tr>
<tr><td>Data, ML, סקריפטים, glue, notebooks</td><td>Python</td></tr>
<tr><td>Hot path שבו כל µs ו-MB חשובים, safety-critical, edge</td><td>Rust</td></tr>
<tr><td>Serverless עם תעבורה קופצנית</td><td>Node / Go / Python (קטנים), או JVM/.NET מקומפל native</td></tr>
</table>
<p>הטבלה נותנת לך מועמדת. אחריה מגיעים הפילטרים הלא טכניים, שבדרך כלל מנצחים: <strong>מה הצוות כבר יודע ומתפעל?</strong> כל שפה חדשה עולה ב-CI templates, ב-base images, בסריקות אבטחה, בספריות observability, בידע של ה-on-call ובגיוס. תשובת ברירת המחדל של Principal היא "משתמשים ב-paved road, אלא אם הרווח גדול ומדיד".</p>
<p>אז שאל את הצוות של Rust איפה בשירות שלהם חשוב כל µs וכל MB. אם זה hot path ב-edge והם יכולים להראות את הרווח, אשר, יחד עם תוכנית שאומרת מי יהיה on-call. אם זה API שמחכה ל-DB, הגרף מדד משהו שהמשתמשים שלהם לא ירגישו אף פעם, ו-Node.js או Java של החברה יספיקו.</p>
<blockquote>⚠️ טיפ לפרודקשן: אותו כלל נכון גם לשכתוב של שירות קיים. קודם profiling. רוב השירותים ה"איטיים" ב-Node או ב-Python איטיים בגלל N+1 queries, אינדקסים חסרים או היעדר connection pooling, ושכתוב מעתיק את כל אלה בנאמנות.</blockquote>
<p>מה לזכור: העומס מצמצם את הרשימה, הצוות בוחר מתוכה, וה-benchmark שובר שוויון. כדי לראות את ה-loop החסום מבפנים, המשך אל השיעור על <a href="#/lesson/pr-event-loop">ה-event loop</a>. כדי להבין את מה שכתוב בטבלאות על GC, קרא את השיעור על <a href="#/lesson/pr-garbage-collection">garbage collection</a>.</p>`
      }
    }
  ],
  diagram: `Node.js           Java (platform)     Go / Java virtual threads
 [loop] 1 thread   [T][T][T]..[T]       g g g g g g g g (100k)
   |  \\            200 OS threads        \\ | | | | | /
 cb cb cb           1 req = 1 thread      M:N scheduler
 libuv pool(4)      blocked = wasted      -> N OS threads = cores

IO-bound  : Node ~ Go ~ Java-VT ~ .NET async   (all fine)
CPU-bound : Go / Java / .NET / Rust  >>  Node / Python (offload!)`,
  handsOn: [
    { cmd: "node -e \"const t=Date.now();setTimeout(()=>console.log('timer late by',Date.now()-t-10,'ms'),10);const e=Date.now()+500;while(Date.now()<e){}\"", what: { en: "Prove that 500 ms of CPU on the event loop delays a 10 ms timer by ~500 ms.", he: "הוכחה ש-500 ms של CPU על ה-event loop מעכבים timer של 10 ms בכ-500 ms." } },
    { cmd: "docker images --format '{{.Repository}} {{.Size}}' | grep -E 'node|golang|eclipse-temurin|python|dotnet'", what: { en: "Compare base image sizes — a static Go binary on distroless is ~10–20 MB; a JDK image is 300+ MB.", he: "השווה גדלי base images — binary סטטי של Go על distroless הוא ~10–20 MB; image של JDK הוא 300+ MB." } },
    { cmd: "hey -z 20s -c 100 http://localhost:8080/ping", what: { en: "Load-test the same /ping in two platforms; compare req/s and p99, then check RSS with `docker stats`.", he: "בדיקת עומס לאותו /ping בשתי פלטפורמות; השווה req/s ו-p99, ואז בדוק RSS עם `docker stats`." } },
    { cmd: "python -c \"import sys; print(sys.version); print(getattr(sys,'_is_gil_enabled',lambda:True)())\"", what: { en: "Check your Python version and whether the GIL is enabled (3.13+ free-threaded builds print False).", he: "בדוק את גרסת ה-Python והאם ה-GIL פעיל (ב-builds free-threaded של 3.13+ יודפס False)." } }
  ],
  mnemonic: {
    en: "\"Waiter, Hotel, Truck, Twin, Cook, Chef\" — Node waits, Java warms, Go starts, .NET mirrors, Python knows everything, Rust wastes nothing. And: the team beats the benchmark.",
    he: "\"מלצר, מלון, פוד-טראק, תאום, טבח ביתי, שף\" — Node ממתין, Java מתחמם, Go מתניע, .NET משקף, Python יודע הכול, Rust לא מבזבז כלום. ותמיד: הצוות מנצח את ה-benchmark."
  },
  pitfalls: [
    { en: "Choosing a platform from a TechEmpower benchmark — your bottleneck is almost always the database or network, not the language.", he: "לבחור פלטפורמה לפי benchmark של TechEmpower — צוואר הבקבוק כמעט תמיד ה-DB או הרשת, לא השפה." },
    { en: "Running CPU-heavy work on the Node.js event loop or in Python threads (GIL) and wondering why p99 explodes.", he: "להריץ עבודת CPU כבדה על ה-event loop של Node או ב-threads של Python (GIL) ולתהות למה ה-p99 מתפוצץ." },
    { en: "Letting every team pick its own language: 6 stacks = 6× base images, CVE patching, libraries and on-call knowledge.", he: "לתת לכל צוות לבחור שפה משלו: 6 stacks = פי 6 base images, טלאי CVE, ספריות וידע on-call." },
    { en: "Not matching JVM/V8 heap flags to the container memory limit → OOMKilled or wasted memory.", he: "לא להתאים את דגלי ה-heap של JVM/V8 ל-memory limit של הקונטיינר ← OOMKilled או זיכרון מבוזבז." }
  ],
  interview: [
    { q: { en: "When would you NOT choose Node.js for a new service?", he: "מתי לא היית בוחר Node.js לשירות חדש?" },
      a: { en: "When the hot path is CPU-bound (image/video processing, heavy computation, compression, ML inference) — a single event loop serializes it and kills tail latency for everyone. Also when the org's paved road and on-call expertise are on another stack and Node brings no clear gain. If we still use Node, I'd isolate CPU work into worker_threads or a separate Go/Rust/Python worker behind a queue.", he: "כשה-hot path הוא CPU-bound (עיבוד תמונה/וידאו, חישוב כבד, דחיסה, ML inference) — event loop יחיד עושה לזה serialization והורג את ה-tail latency לכולם. וגם כשה-paved road של הארגון והמומחיות של ה-on-call הם על stack אחר ו-Node לא מביא רווח ברור. אם בכל זאת Node, הייתי מבודד את עבודת ה-CPU ל-worker_threads או ל-worker נפרד ב-Go/Rust/Python מאחורי תור." } },
    { q: { en: "Your Java service takes 6 s to start and you're moving to scale-to-zero serverless. Options?", he: "שירות ה-Java שלך עולה ב-6 שניות ואתה עובר ל-serverless עם scale-to-zero. אפשרויות?" },
      a: { en: "GraalVM native image (≈50 ms start, lower RSS, but reflection config and longer builds), AWS Lambda SnapStart / CRaC checkpoint-restore, trimming the framework (Quarkus/Micronaut), keeping min instances warm (cost), or keeping it on long-running containers if traffic is steady — scale-to-zero isn't free if p99 matters.", he: "GraalVM native image (≈50 ms startup, פחות RSS, אבל קונפיגורציית reflection ו-builds ארוכים), AWS Lambda SnapStart / CRaC checkpoint-restore, להרזות את ה-framework (Quarkus/Micronaut), להשאיר min instances חמים (עלות), או להישאר על קונטיינרים רציפים אם התעבורה יציבה — scale-to-zero לא בחינם אם ה-p99 חשוב." } }
  ],
  quiz: [
    { q: { en: "A Node.js API's p99 jumps to 2 s whenever one specific endpoint generates PDFs. Most likely cause?", he: "ה-p99 של API ב-Node קופץ ל-2 שניות בכל פעם ש-endpoint מסוים מייצר PDFs. הסיבה הסבירה?" },
      options: [ { en: "Too many DB connections", he: "יותר מדי חיבורי DB" }, { en: "CPU work blocking the single event loop", he: "עבודת CPU שחוסמת את ה-event loop היחיד" }, { en: "DNS caching", he: "DNS caching" }, { en: "HTTP/2 multiplexing", he: "HTTP/2 multiplexing" } ],
      answer: 1, explain: { en: "PDF generation is CPU-bound; while it runs on the main thread no other callback runs. Offload to worker_threads or a separate service.", he: "יצירת PDF היא CPU-bound; כל עוד היא רצה על ה-main thread אף callback אחר לא רץ. מעבירים ל-worker_threads או לשירות נפרד." } },
    { q: { en: "Which platform typically has the smallest idle memory and fastest cold start without special tooling?", he: "לאיזו פלטפורמה בדרך כלל יש את זיכרון המנוחה הקטן ביותר וה-cold start המהיר ביותר בלי כלים מיוחדים?" },
      options: [ { en: "Spring Boot on the JVM", he: "Spring Boot על JVM" }, { en: "Python with Django", he: "Python עם Django" }, { en: "Go / Rust native binaries", he: "binaries native של Go / Rust" }, { en: ".NET with JIT", he: ".NET עם JIT" } ],
      answer: 2, explain: { en: "Native binaries with small runtimes start in milliseconds and idle at 5–20 MB.", he: "Binaries native עם runtime קטן עולים במילישניות ויושבים על 5–20 MB במנוחה." } },
    { q: { en: "What do Go goroutines and Java virtual threads have in common?", he: "מה משותף ל-goroutines של Go ול-virtual threads של Java?" },
      options: [ { en: "They disable garbage collection", he: "הם מבטלים garbage collection" }, { en: "Cheap user-space threads multiplexed M:N onto OS threads, so blocking-style code scales", he: "threads זולים ב-user-space שממופים M:N על OS threads, כך שקוד בסגנון blocking מתנהג טוב בסקייל" }, { en: "They only run on one core", he: "הם רצים רק על ליבה אחת" }, { en: "They require async/await keywords", he: "הם דורשים מילות async/await" } ],
      answer: 1, explain: { en: "Both park the lightweight thread on IO and reuse the carrier OS thread — simple code, async-like scalability.", he: "שניהם \"מחנים\" את ה-thread הקל בזמן IO וממחזרים את ה-OS thread הנושא — קוד פשוט, סקיילביליות כמו async." } },
    { q: { en: "A team wants to rewrite a slow Python service in Rust. What should a principal ask first?", he: "צוות רוצה לשכתב שירות Python איטי ל-Rust. מה Principal צריך לשאול קודם?" },
      options: [ { en: "Which Rust web framework is fastest", he: "איזה web framework ב-Rust הכי מהיר" }, { en: "Where does the time actually go (profile) and is the bottleneck in the language at all?", he: "לאן הזמן באמת הולך (profiling), והאם צוואר הבקבוק בכלל בשפה?" }, { en: "Whether Rust has a GIL", he: "האם יש ל-Rust GIL" }, { en: "How many lines the rewrite will have", he: "כמה שורות יהיו בשכתוב" } ],
      answer: 1, explain: { en: "Most slowness is DB/network/algorithmic. Measure before you spend a quarter on a rewrite plus a new stack to operate.", he: "רוב האיטיות היא DB/רשת/אלגוריתמית. מודדים לפני שמשקיעים רבעון בשכתוב ועוד stack לתפעל." } }
  ],
  related: ["pr-event-loop", "pr-concurrency-parallelism", "pr-garbage-collection", "pr-async-await", "cloud-serverless", "cpu"]
});

INFRA.lessons.push({
  id: "pr-big-data",
  track: "principal",
  order: 61,
  icon: "🐘",
  level: 3,
  minutes: 16,
  title: { en: "Big Data: Hadoop, Spark, Streaming, Lakehouse", he: "Big Data: Hadoop, Spark, Streaming ו-Lakehouse" },
  tldr: {
    en: "When data no longer fits one machine, you move the computation to the data: split files into blocks, process partitions in parallel (MapReduce → Spark), stream events with event-time windows (Flink), and store everything as columnar files in a lake with table formats (Iceberg/Delta).",
    he: "כשהנתונים כבר לא נכנסים למכונה אחת, מזיזים את החישוב אל הנתונים: מפצלים קבצים לבלוקים, מעבדים partitions במקביל (MapReduce ← Spark), מזרימים events עם חלונות לפי event-time (Flink), ושומרים הכול כקבצים עמודתיים ב-lake עם table formats (Iceberg/Delta)."
  },
  intro: {
    en: `<p>The nightly revenue report now finishes at ten in the morning, and finance is waiting. A consultant recommends a Hadoop cluster, a colleague says "Spark", and marketing asks for the same numbers live. Each of them says "big data", and each means something else.</p>
<p>We'll check whether you have big data at all, and then follow the ideas in the order they appeared: split the work over many machines, keep it in memory, compute while events arrive, and store the result so that queries stay cheap. By the end you'll know what each tool is for, and when one ordinary server is enough.</p>`,
    he: `<p>דוח ההכנסות הלילי מסתיים עכשיו בעשר בבוקר, ובכספים מחכים. יועץ ממליץ על cluster של Hadoop, קולגה אומר "Spark", והשיווק מבקש את אותם מספרים בזמן אמת. כל אחד מהם אומר "big data", וכל אחד מתכוון למשהו אחר.</p>
<p>נבדוק אם בכלל יש לך big data, ואז נעקוב אחרי הרעיונות לפי הסדר שבו הופיעו: לחלק את העבודה בין הרבה מכונות, להחזיק אותה בזיכרון, לחשב בזמן שה-events מגיעים, ולשמור את התוצאה כך ששאילתות יישארו זולות. בסוף תדע בשביל מה קיים כל כלי, ומתי מספיק שרת אחד רגיל.</p>`
  },
  analogy: {
    en: "Counting every word in a national library: one librarian would take 50 years. Instead you give each of 1,000 volunteers one shelf (map), each writes a tally sheet, then sorters collect all sheets for the letter A to one table, B to another (shuffle), and each table sums its letter (reduce). Hadoop is that, with the rule that volunteers sit next to their shelf (data locality). Spark is the same volunteers keeping their notes on the desk instead of filing them in the basement between every step (in-memory). Streaming is counting words in books as they arrive by conveyor belt — you must decide when 'the 9:00–9:05 batch' is complete even though some books arrive late (watermarks).",
    he: "לספור כל מילה בספרייה הלאומית: ספרן אחד יעבוד 50 שנה. במקום זה נותנים לכל אחד מ-1,000 מתנדבים מדף אחד (map), כל אחד כותב דף ספירה, ואז ממיינים אוספים את כל הדפים של האות א' לשולחן אחד, ב' לשולחן אחר (shuffle), וכל שולחן סוכם את האות שלו (reduce). Hadoop זה בדיוק זה, עם הכלל שכל מתנדב יושב ליד המדף שלו (data locality). Spark זה אותם מתנדבים שמשאירים את הפתקים על השולחן במקום לתייק אותם במרתף בין כל שלב (in-memory). Streaming זה לספור מילים בספרים שמגיעים על מסוע — צריך להחליט מתי 'המנה של 9:00–9:05' הסתיימה למרות שחלק מהספרים מגיעים באיחור (watermarks)."
  },
  sections: [
    {
      h: { en: "Do you have big data at all?", he: "האם בכלל יש לך big data?" },
      body: {
        en: `<p>The usual definition is a list of <strong>Vs</strong>: <strong>Volume</strong> (TBs–PBs), <strong>Velocity</strong> (100k+ events/s), <strong>Variety</strong> (JSON, logs, images, CSV), plus <strong>Veracity</strong> (dirty data) and <strong>Value</strong>. A practical one is shorter: data is big when one machine can't store it, scan it fast enough, or keep up with its arrival rate.</p>
<p>So measure before you choose. Find your row by size:</p>
<table>
<tr><th>Size</th><th>Right tool</th></tr>
<tr><td>&lt; 100 GB</td><td>Postgres, DuckDB, pandas/Polars on a laptop</td></tr>
<tr><td>100 GB – 10 TB</td><td>ClickHouse, BigQuery, Snowflake, one big Spark job</td></tr>
<tr><td>10 TB – PBs</td><td>Lake (S3/GCS) + Spark/Trino + Iceberg/Delta</td></tr>
<tr><td>Continuous 100k+ ev/s</td><td>Kafka + Flink / Kafka Streams / Spark Structured Streaming</td></tr>
</table>
<p>If the revenue report reads 50 GB, it belongs in the first row, and a cluster would only make it more complicated.</p>
<blockquote>💡 Real world: a single modern server has 1–2 TB RAM and 64+ cores, and DuckDB scans 1 billion rows in seconds. Many "big data" clusters exist because of 2012 habits. Start small, and scale when the numbers force you.</blockquote>
<p>Suppose they do force you. How do many machines work on one file?</p>`,
        he: `<p>ההגדרה המקובלת היא רשימה של <strong>Vs</strong>: <strong>Volume</strong> (מ-TBs ועד PBs), <strong>Velocity</strong> (מעל 100k events בשנייה), <strong>Variety</strong> (JSON, לוגים, תמונות, CSV), ועוד <strong>Veracity</strong> (data מלוכלך) ו-<strong>Value</strong>. ההגדרה המעשית קצרה יותר: data הוא big כשמכונה אחת לא יכולה לאחסן אותו, לסרוק אותו מספיק מהר, או לעמוד בקצב ההגעה שלו.</p>
<p>לכן מדוד לפני שאתה בוחר. מצא את השורה שלך לפי הגודל:</p>
<table>
<tr><th>גודל</th><th>הכלי הנכון</th></tr>
<tr><td>&lt; 100 GB</td><td>Postgres, DuckDB, pandas/Polars על לפטופ</td></tr>
<tr><td>100 GB – 10 TB</td><td>ClickHouse, BigQuery, Snowflake, job אחד גדול של Spark</td></tr>
<tr><td>10 TB – PBs</td><td>Lake (S3/GCS) + Spark/Trino + Iceberg/Delta</td></tr>
<tr><td>זרם רציף של 100k+ ev/s</td><td>Kafka + Flink / Kafka Streams / Spark Structured Streaming</td></tr>
</table>
<p>אם דוח ההכנסות קורא 50 GB, הוא שייך לשורה הראשונה, ו-cluster רק יסבך אותו.</p>
<blockquote>💡 מהשטח: שרת מודרני אחד מגיע עם 1 עד 2 TB של RAM ועם 64 ליבות ויותר, ו-DuckDB סורק מיליארד שורות בשניות. הרבה clusters של "big data" קיימים בגלל הרגלים מ-2012. התחל קטן, והגדל כשהמספרים מכריחים.</blockquote>
<p>נניח שהם באמת מכריחים. איך הרבה מכונות עובדות על קובץ אחד?</p>`
      }
    },
    {
      h: { en: "Hadoop: bring the computation to the data", he: "הגישה של Hadoop: להביא את החישוב אל הנתונים" },
      body: {
        en: `<p>Hadoop answered with three parts. <strong>HDFS</strong> stores the file: it cuts it into 128 MB blocks and keeps each block <strong>3×</strong> on different DataNodes (rack-aware: 2 in one rack, 1 in another). The <strong>NameNode</strong> remembers in RAM which block is where. It was the historic single point of failure, later fixed with an HA standby and JournalNodes, and small files still hurt it: 100M tiny files are 100M objects in its memory.</p>
<p><strong>YARN</strong> hands out the cluster's resources by scheduling containers (the "Kubernetes of Hadoop"). <strong>MapReduce</strong> does the work in three steps: map emits key/value pairs, shuffle &amp; sort brings equal keys together over the network, and reduce aggregates each key. Counting words shows all of it. Notice that the reducer relies on its input being sorted:</p>
<pre># Word count — Hadoop Streaming with Python
# mapper.py
import sys
for line in sys.stdin:
    for w in line.split():
        print(f"{w.lower()}\\t1")

# reducer.py (input arrives sorted by key)
import sys
cur, n = None, 0
for line in sys.stdin:
    w, c = line.rstrip().split("\\t")
    if w != cur:
        if cur: print(f"{cur}\\t{n}")
        cur, n = w, 0
    n += int(c)
if cur: print(f"{cur}\\t{n}")</pre>
<p>The reducer can emit a total as soon as the word changes, because the shuffle already put equal words side by side. The price is that every stage writes to disk.</p>
<p>Two ideas survived. One is <strong>shared-nothing parallelism</strong>. The other is to <strong>move compute to data</strong>, by running the mapper on the node that holds the block. HDFS itself was mostly replaced by object storage (S3/GCS/ADLS), which separates storage from compute.</p>
<p>A real report has ten steps, not one. With a disk write after each, who can wait?</p>`,
        he: `<p>Hadoop ענה בשלושה חלקים. <strong>HDFS</strong> מאחסן את הקובץ: הוא חותך אותו לבלוקים של 128 MB ושומר כל בלוק <strong>3 פעמים</strong> על DataNodes שונים (באופן שמכיר racks: שניים ב-rack אחד, ואחד באחר). ה-<strong>NameNode</strong> זוכר ב-RAM איזה בלוק נמצא איפה. הוא היה ה-SPOF ההיסטורי, שתוקן אחר כך עם standby ב-HA ועם JournalNodes, וקבצים קטנים עדיין פוגעים בו: 100M קבצים זעירים הם 100M אובייקטים בזיכרון שלו.</p>
<p><strong>YARN</strong> מחלק את המשאבים של ה-cluster ומתזמן containers (ה-"Kubernetes של Hadoop"). <strong>MapReduce</strong> עושה את העבודה בשלושה שלבים: map פולט זוגות של key/value, אחריו shuffle ומיון מביאים keys זהים לאותו מקום דרך הרשת, ו-reduce מסכם כל key. ספירת מילים מראה את הכול. שים לב שה-reducer מסתמך על כך שהקלט שלו ממוין:</p>
<pre># Word count — Hadoop Streaming with Python
# mapper.py
import sys
for line in sys.stdin:
    for w in line.split():
        print(f"{w.lower()}\\t1")

# reducer.py (input arrives sorted by key)
import sys
cur, n = None, 0
for line in sys.stdin:
    w, c = line.rstrip().split("\\t")
    if w != cur:
        if cur: print(f"{cur}\\t{n}")
        cur, n = w, 0
    n += int(c)
if cur: print(f"{cur}\\t{n}")</pre>
<p>ה-reducer יכול לפלוט סכום ברגע שהמילה מתחלפת, כי ה-shuffle כבר שם מילים זהות זו ליד זו. המחיר הוא שכל שלב כותב לדיסק.</p>
<p>שני רעיונות שרדו. אחד הוא <strong>shared-nothing parallelism</strong>. השני הוא <strong>להזיז את החישוב אל הנתונים</strong>, כלומר להריץ את ה-mapper על ה-node שמחזיק את הבלוק. HDFS עצמו הוחלף ברובו ב-object storage (S3/GCS/ADLS), שמפריד בין storage ל-compute.</p>
<p>בדוח אמיתי יש עשרה שלבים, לא אחד. עם כתיבה לדיסק אחרי כל אחד מהם, למי יש סבלנות?</p>`
      }
    },
    {
      h: { en: "Spark: plan the whole job, keep it in memory", he: "השיפור של Spark: לתכנן את כל ה-job ולהחזיק אותו בזיכרון" },
      body: {
        en: `<p>Spark first collects all your steps into a <strong>DAG</strong> (a graph of transformations) and runs nothing until you ask for a result. This is lazy evaluation. It then executes the plan with intermediate data <strong>in memory</strong>. Iterative jobs (ML, graph) became 10–100× faster than with MapReduce, and you write SQL or DataFrames instead of mappers. Here is our revenue report; try to find the line where the work really starts:</p>
<pre>from pyspark.sql import SparkSession, functions as F
spark = SparkSession.builder.appName("orders").getOrCreate()

orders = spark.read.parquet("s3://lake/orders/")   # lazy
daily = (orders
  .filter(F.col("status") == "PAID")
  .groupBy(F.to_date("created_at").alias("day"), "country")
  .agg(F.sum("total_cents").alias("revenue")))   # still lazy

daily.write.mode("overwrite") \\
  .partitionBy("day").parquet("s3://lake/daily_rev/")  # action</pre>
<p>Everything up to <code>daily.write</code> only builds the plan. Spark splits the data into <strong>partitions</strong>, the unit of parallelism (aim for 100–200 MB each). The <code>filter</code> is a <strong>narrow</strong> step: each partition handles itself. The <code>groupBy</code> is <strong>wide</strong>: rows with the same key must meet, which means a <strong>shuffle</strong> over the network, the expensive part.</p>
<p>Most tuning is about that shuffle. When you join with a small table, a <strong>broadcast join</strong> copies it to every node and avoids the shuffle. The common trap is <strong>data skew</strong>: if one key has 40% of the rows, one task runs for hours while the rest are done. Salting the key or AQE skew join splits it.</p>
<blockquote>⚠️ Production tip: in the Spark UI, compare the longest task in a stage with the median. Max ≫ median means skew. A crowd of tiny tasks means too many partitions or small files; use <code>coalesce</code>/<code>repartition</code>.</blockquote>
<p>Finance has its report early again. Marketing still wants the number now, before the day is over.</p>`,
        he: `<p>Spark קודם אוסף את כל השלבים שלך ל-<strong>DAG</strong> (גרף של טרנספורמציות), ולא מריץ כלום עד שאתה מבקש תוצאה. לזה קוראים lazy evaluation. אחר כך הוא מבצע את התוכנית כשנתוני הביניים <strong>בזיכרון</strong>. Jobs איטרטיביים (ML, גרפים) נהיו מהירים פי 10 עד 100 לעומת MapReduce, וכותבים SQL או DataFrames במקום mappers. הנה דוח ההכנסות שלנו. נסה למצוא את השורה שבה העבודה באמת מתחילה:</p>
<pre>from pyspark.sql import SparkSession, functions as F
spark = SparkSession.builder.appName("orders").getOrCreate()

orders = spark.read.parquet("s3://lake/orders/")   # lazy
daily = (orders
  .filter(F.col("status") == "PAID")
  .groupBy(F.to_date("created_at").alias("day"), "country")
  .agg(F.sum("total_cents").alias("revenue")))   # still lazy

daily.write.mode("overwrite") \\
  .partitionBy("day").parquet("s3://lake/daily_rev/")  # action</pre>
<p>כל מה שלפני <code>daily.write</code> רק בונה את התוכנית. Spark מחלק את הנתונים ל-<strong>partitions</strong>, יחידת המקביליות (כדאי לכוון ל-100 עד 200 MB לכל אחד). ה-<code>filter</code> הוא שלב <strong>narrow</strong>: כל partition מטפל בעצמו. ה-<code>groupBy</code> הוא <strong>wide</strong>: שורות עם אותו key חייבות להיפגש, וזה אומר <strong>shuffle</strong> על הרשת, החלק היקר.</p>
<p>רוב ה-tuning עוסק ב-shuffle הזה. כשעושים join עם טבלה קטנה, <strong>broadcast join</strong> מעתיק אותה לכל node וחוסך את ה-shuffle. המלכודת הנפוצה היא <strong>data skew</strong>: אם ל-key אחד יש 40% מהשורות, task אחד רץ שעות בזמן שכל השאר סיימו. מפצלים אותו עם salting של ה-key או עם AQE skew join.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-Spark UI השווה את ה-task הארוך ביותר ב-stage לחציון. אם המקסימום גדול בהרבה מהחציון, יש skew. המון tasks זעירים אומרים שיש יותר מדי partitions או קבצים קטנים, ואז משתמשים ב-<code>coalesce</code> או ב-<code>repartition</code>.</blockquote>
<p>בכספים מקבלים שוב את הדוח מוקדם. בשיווק עדיין רוצים את המספר עכשיו, לפני שהיום נגמר.</p>`
      }
    },
    {
      h: { en: "Streaming: when is \"the last five minutes\" over?", he: "ה-streaming: מתי \"חמש הדקות האחרונות\" נגמרות?" },
      body: {
        en: `<p>Stream processors (Flink, Kafka Streams, Spark Structured Streaming) compute continuously over data that never ends. The hard part is <strong>time</strong>. A phone in a tunnel sends events that are 10 minutes old, so the moment something happened (<strong>event time</strong>) differs from the moment it reached you (<strong>processing time</strong>). Business numbers need the first.</p>
<p>To sum an endless stream you cut it into <strong>windows</strong>: tumbling (fixed 5-min buckets), sliding (5 min, every 1 min) or session (closed by a gap, e.g. 30 min of inactivity). A <strong>watermark</strong> says when a window may close. It is a claim such as "I believe I've seen all events up to 09:04:30", and events later than the allowed lateness go to a side output. In this Flink query, find both the window and the watermark:</p>
<pre>-- Flink SQL: revenue per country per 5 minutes, 30 s lateness
CREATE TABLE orders (
  country STRING, total_cents BIGINT, ts TIMESTAMP(3),
  WATERMARK FOR ts AS ts - INTERVAL '30' SECOND
) WITH ('connector' = 'kafka', 'topic' = 'orders', ...);

SELECT window_start, country, SUM(total_cents)
FROM TABLE(TUMBLE(TABLE orders, DESCRIPTOR(ts),
                  INTERVAL '5' MINUTES))
GROUP BY window_start, window_end, country;</pre>
<p>The watermark trails the newest event by 30 seconds, so a five-minute window emits about 30 seconds after it ends. The running sums are <strong>state</strong>. Flink keeps it in RocksDB and checkpoints it to S3, so after a crash it resumes exactly-once, with the help of Kafka transactions.</p>
<p>Now you have two answers to one question, live and nightly. <strong>Lambda architecture</strong> accepts that: an accurate batch layer and an approximate speed layer are merged at query time, at the price of two codebases for the same logic. <strong>Kappa architecture</strong> keeps one streaming pipeline and, to reprocess, replays the Kafka log with the new code. The modern default is Kappa-ish, with the lake as long-term history.</p>
<p>That history has to be stored somewhere, in a form that a query can read cheaply.</p>`,
        he: `<p>מעבדי stream (Flink, Kafka Streams, Spark Structured Streaming) מחשבים ברציפות על data שלא נגמר. החלק הקשה הוא <strong>הזמן</strong>. טלפון במנהרה שולח events בני 10 דקות, ולכן הרגע שבו משהו קרה (<strong>event time</strong>) שונה מהרגע שבו הוא הגיע אליך (<strong>processing time</strong>). מספרים עסקיים צריכים את הראשון.</p>
<p>כדי לסכם זרם אינסופי חותכים אותו ל<strong>חלונות</strong>: tumbling (דליים קבועים של 5 דקות), sliding (5 דקות, כל דקה) או session (נסגר אחרי הפסקה, למשל 30 דקות בלי פעילות). ה-<strong>watermark</strong> אומר מתי מותר לסגור חלון. זאת טענה כמו "אני מאמין שראיתי את כל ה-events עד 09:04:30", ו-events שמאחרים מעבר למותר הולכים ל-side output. מצא בשאילתת ה-Flink הזאת גם את החלון וגם את ה-watermark:</p>
<pre>-- Flink SQL: revenue per country per 5 minutes, 30 s lateness
CREATE TABLE orders (
  country STRING, total_cents BIGINT, ts TIMESTAMP(3),
  WATERMARK FOR ts AS ts - INTERVAL '30' SECOND
) WITH ('connector' = 'kafka', 'topic' = 'orders', ...);

SELECT window_start, country, SUM(total_cents)
FROM TABLE(TUMBLE(TABLE orders, DESCRIPTOR(ts),
                  INTERVAL '5' MINUTES))
GROUP BY window_start, window_end, country;</pre>
<p>ה-watermark נמצא 30 שניות מאחורי ה-event החדש ביותר, ולכן חלון של חמש דקות מוציא תוצאה בערך 30 שניות אחרי שהסתיים. הסכומים המצטברים הם <strong>state</strong>. Flink שומר אותו ב-RocksDB ועושה לו checkpoints ל-S3, כך שאחרי קריסה הוא ממשיך exactly-once, בעזרת transactions של Kafka.</p>
<p>עכשיו יש לך שתי תשובות לשאלה אחת, חיה ולילית. <strong>Lambda architecture</strong> משלימה עם זה: שכבת batch מדויקת ושכבת speed מקורבת מתמזגות בזמן השאילתה, והמחיר הוא שני codebases לאותה לוגיקה. <strong>Kappa architecture</strong> מחזיקה pipeline אחד של streaming, וכדי לעבד מחדש עושה replay ל-log של Kafka עם הקוד החדש. ברירת המחדל המודרנית קרובה ל-Kappa, עם ה-lake כהיסטוריה לטווח ארוך.</p>
<p>את ההיסטוריה הזאת צריך לשמור איפשהו, בצורה ששאילתה יכולה לקרוא בזול.</p>`
      }
    },
    {
      h: { en: "Where it all lands: lake, warehouse or lakehouse", he: "איפה הכול נשמר: lake, warehouse או lakehouse" },
      body: {
        en: `<p>There are three kinds of storage. The row to compare is ACID / updates, because it's the reason the third column exists:</p>
<table>
<tr><th></th><th>Data lake</th><th>Warehouse</th><th>Lakehouse</th></tr>
<tr><td>Storage</td><td>files on S3/GCS (any format)</td><td>proprietary managed</td><td>Parquet on S3 + table format</td></tr>
<tr><td>Schema</td><td>on read</td><td>on write</td><td>on write, evolvable</td></tr>
<tr><td>ACID / updates</td><td>no</td><td>yes</td><td>yes (Iceberg, Delta, Hudi)</td></tr>
<tr><td>Examples</td><td>raw S3 bucket</td><td>Snowflake, BigQuery, Redshift</td><td>Databricks, Iceberg + Trino/Spark</td></tr>
</table>
<p>A lakehouse keeps the cheap files and adds what was missing. <strong>Parquet</strong> stores data by column and compressed, so a query on 3 of 80 columns reads ~4% of the bytes, and min/max stats per row group let engines skip whole chunks. <strong>Iceberg/Delta</strong> add a transaction log on top: atomic commits, time travel (<code>FOR VERSION AS OF</code>), schema evolution, hidden partitioning and compaction.</p>
<p>The order of loading changed too. <strong>ETL</strong> transforms before loading (Informatica, custom Spark). <strong>ELT</strong> loads the raw data first and transforms it inside the warehouse with SQL (Fivetran/Airbyte → dbt). Either way you get a DAG of jobs, and <strong>Airflow</strong>, Dagster or Prefect runs it: dependencies, retries, backfills, alerts on late jobs.</p>
<p>To see what a lake costs, follow this clickstream from users to dollars:</p>
<pre>Sizing example: clickstream
 50M users x 40 events/day = 2B events/day ~ 23k ev/s avg, 70k peak
 1 KB JSON each = 2 TB/day raw -&gt; Parquet+zstd ~ 10x = 200 GB/day
 1 year = 73 TB in S3 ~ $1,700/month (standard), less with tiers
 Kafka: 70k ev/s x 1 KB = 70 MB/s -&gt; ~24 partitions, 3 brokers+
 Partition lake by event_date (and maybe hour); target 256 MB files</pre>
<p>Parquet with compression does most of the saving: 2 TB a day becomes 200 GB.</p>
<blockquote>⚠️ Production tip: the <strong>small-files problem</strong> is the #1 lake killer. A streaming job that writes every 10 s creates 8,640 files/day per partition. Schedule compaction (Iceberg <code>rewrite_data_files</code>, Delta <code>OPTIMIZE</code>).</blockquote>
<p>So what do you tell the meeting? Measure the report's data first. If it fits one server, use DuckDB, Postgres or a warehouse, and nobody needs Hadoop. If it doesn't, put Parquet on object storage and let Spark run the nightly job. Add Flink only if marketing will really act on a number within minutes.</p>
<p>What to remember: split the work, avoid the shuffle, use event time, store in columns. For the log that feeds all this, read <a href="#/lesson/staff-kafka-deep">Kafka in depth</a>; to choose the database next to it, see <a href="#/lesson/pr-db-landscape">the database landscape</a>.</p>`,
        he: `<p>יש שלושה סוגי אחסון. השורה שכדאי להשוות היא ACID ועדכונים, כי בגללה קיימת העמודה השלישית:</p>
<table>
<tr><th></th><th>Data lake</th><th>Warehouse</th><th>Lakehouse</th></tr>
<tr><td>אחסון</td><td>קבצים על S3/GCS (כל פורמט)</td><td>managed קנייני</td><td>Parquet על S3 + table format</td></tr>
<tr><td>Schema</td><td>on read</td><td>on write</td><td>on write, ניתן לשינוי</td></tr>
<tr><td>ACID / עדכונים</td><td>לא</td><td>כן</td><td>כן (Iceberg, Delta, Hudi)</td></tr>
<tr><td>דוגמאות</td><td>bucket גולמי ב-S3</td><td>Snowflake, BigQuery, Redshift</td><td>Databricks, Iceberg + Trino/Spark</td></tr>
</table>
<p>ה-lakehouse משאיר את הקבצים הזולים ומוסיף את מה שהיה חסר. <strong>Parquet</strong> שומר נתונים לפי עמודות ודחוסים, ולכן שאילתה על 3 מתוך 80 עמודות קוראת בערך 4% מה-bytes, וסטטיסטיקות min/max לכל row group מאפשרות למנוע לדלג על chunks שלמים. <strong>Iceberg/Delta</strong> מוסיפים מעליו transaction log, ואיתו commits אטומיים, time travel (<code>FOR VERSION AS OF</code>), schema evolution, hidden partitioning ו-compaction.</p>
<p>גם סדר הטעינה השתנה. <strong>ETL</strong> מבצע טרנספורמציה לפני הטעינה (Informatica, או Spark שכתבו במיוחד). <strong>ELT</strong> טוען קודם את הנתונים הגולמיים, ואז מבצע את הטרנספורמציה בתוך ה-warehouse ב-SQL (Fivetran או Airbyte לטעינה, ואחריהם dbt). בשני המקרים מתקבל DAG של jobs, ומי שמריץ אותו הוא <strong>Airflow</strong>, Dagster או Prefect: תלויות, retries, backfills והתראות על jobs שמאחרים.</p>
<p>כדי לראות כמה עולה lake, עקוב אחרי ה-clickstream הזה, מהמשתמשים ועד הדולרים:</p>
<pre>Sizing example: clickstream
 50M users x 40 events/day = 2B events/day ~ 23k ev/s avg, 70k peak
 1 KB JSON each = 2 TB/day raw -&gt; Parquet+zstd ~ 10x = 200 GB/day
 1 year = 73 TB in S3 ~ $1,700/month (standard), less with tiers
 Kafka: 70k ev/s x 1 KB = 70 MB/s -&gt; ~24 partitions, 3 brokers+
 Partition lake by event_date (and maybe hour); target 256 MB files</pre>
<p>את רוב החיסכון עושה Parquet עם דחיסה: 2 TB ביום הופכים ל-200 GB.</p>
<blockquote>⚠️ טיפ לפרודקשן: <strong>בעיית הקבצים הקטנים</strong> היא הרוצחת מספר 1 של lakes. Job של streaming שכותב כל 10 שניות יוצר 8,640 קבצים ביום לכל partition. תזמן compaction (ב-Iceberg זה <code>rewrite_data_files</code>, וב-Delta זה <code>OPTIMIZE</code>).</blockquote>
<p>אז מה אומרים בישיבה? קודם מודדים את הנתונים של הדוח. אם הם נכנסים לשרת אחד, משתמשים ב-DuckDB, ב-Postgres או ב-warehouse, ואף אחד לא צריך Hadoop. אם לא, שמים Parquet על object storage ונותנים ל-Spark להריץ את ה-job הלילי. את Flink מוסיפים רק אם בשיווק באמת יפעלו לפי מספר תוך דקות.</p>
<p>מה לזכור: לחלק את העבודה, להימנע מ-shuffle, להשתמש ב-event time, ולשמור בעמודות. על ה-log שמזין את כל זה, קרא את השיעור על <a href="#/lesson/staff-kafka-deep">Kafka לעומק</a>. כדי לבחור את ה-DB שלידו, המשך אל השיעור על <a href="#/lesson/pr-db-landscape">מפת מסדי הנתונים</a>.</p>`
      }
    }
  ],
  diagram: `apps/DB --CDC--> Kafka --> Flink (windows, watermarks) --> alerts/dashboards
   |                 \\
   |                  +--> S3 raw (bronze) --Spark/dbt--> silver --> gold
   |                          Parquet + Iceberg/Delta tables
   +--Airbyte/Fivetran (ELT)--> Snowflake/BigQuery --> BI (Looker)

MapReduce:  [split]->map->disk->shuffle/sort->reduce->disk (per step)
Spark:      DAG of stages, intermediate data in memory, shuffle only on wide ops`,
  handsOn: [
    { cmd: "pip install duckdb && python -c \"import duckdb;print(duckdb.sql('select count(*), sum(i) from range(100000000) t(i)'))\"", what: { en: "Feel how far one machine goes: DuckDB aggregates 100M rows in about a second.", he: "תרגיש כמה רחוק מכונה אחת מגיעה: DuckDB מסכם 100M שורות בערך בשנייה." } },
    { cmd: "docker run -it --rm -p 4040:4040 apache/spark:python3 /opt/spark/bin/pyspark", what: { en: "Start a local PySpark shell, run a groupBy, and open the Spark UI at localhost:4040 to see stages and shuffles.", he: "הרץ PySpark מקומי, תריץ groupBy, ופתח את Spark UI ב-localhost:4040 כדי לראות stages ו-shuffles." } },
    { cmd: "hdfs fsck /data/events -files -blocks -locations | head -40", what: { en: "On a Hadoop cluster: see how a file is split into blocks and where the 3 replicas live.", he: "בקלאסטר Hadoop: לראות איך קובץ מפוצל לבלוקים ואיפה נמצאים 3 העותקים." } },
    { cmd: "python -c \"import pyarrow.parquet as pq;f=pq.ParquetFile('data.parquet');print(f.metadata);print(f.metadata.row_group(0).column(0).statistics)\"", what: { en: "Inspect a Parquet file's row groups and min/max statistics — the reason column stores skip data so well.", he: "בדוק row groups וסטטיסטיקות min/max של קובץ Parquet — הסיבה ש-column stores מדלגים על data כל כך טוב." } }
  ],
  mnemonic: {
    en: "\"Split, Map, Shuffle, Reduce — then keep it in RAM (Spark), give it time (watermarks), and store it in columns (Parquet).\" Also: small data first — DuckDB before Databricks.",
    he: "\"פצל, מפה, ערבב, צמצם — ואז תשאיר ב-RAM (Spark), תן לזה זמן (watermarks), ותשמור בעמודות (Parquet).\" וגם: data קטן קודם — DuckDB לפני Databricks."
  },
  pitfalls: [
    { en: "Building a Spark/Hadoop cluster for 50 GB of data — a single Postgres/DuckDB/ClickHouse node is faster, cheaper and simpler.", he: "להקים קלאסטר Spark/Hadoop בשביל 50 GB — node אחד של Postgres/DuckDB/ClickHouse מהיר יותר, זול יותר ופשוט יותר." },
    { en: "Using processing time instead of event time for business metrics — late mobile events land in the wrong hour.", he: "להשתמש ב-processing time במקום event time למדדים עסקיים — events מאוחרים ממובייל נוחתים בשעה הלא נכונה." },
    { en: "Ignoring skew: one hot key (a giant customer, null) makes one task run for hours while 199 finish in a minute.", he: "להתעלם מ-skew: key חם אחד (לקוח ענק, null) גורם ל-task אחד לרוץ שעות בזמן ש-199 מסיימים בדקה." },
    { en: "Millions of tiny files from streaming writes without compaction — slow queries and a struggling metadata layer.", he: "מיליוני קבצים זעירים מכתיבות streaming בלי compaction — שאילתות איטיות ושכבת metadata שקורסת." }
  ],
  interview: [
    { q: { en: "Why did Spark replace MapReduce?", he: "למה Spark החליף את MapReduce?" },
      a: { en: "MapReduce writes every stage to disk and forces jobs into map→reduce pairs, so multi-step and iterative jobs chain many disk-bound jobs. Spark plans a whole DAG, pipelines narrow transformations, keeps intermediates in memory, only shuffles on wide operations, and offers SQL/DataFrame APIs with a cost-based optimizer — 10–100× faster for iterative work and far easier to write.", he: "MapReduce כותב כל שלב לדיסק ומכריח jobs לזוגות של map←reduce, אז jobs רב-שלביים ואיטרטיביים משרשרים הרבה jobs שכבולים לדיסק. Spark מתכנן DAG שלם, עושה pipelining לטרנספורמציות narrow, מחזיק נתוני ביניים בזיכרון, עושה shuffle רק בפעולות wide, ומציע API של SQL/DataFrame עם optimizer מבוסס עלות — פי 10–100 מהר יותר לעבודה איטרטיבית והרבה יותר קל לכתוב." } },
    { q: { en: "Design a pipeline for real-time fraud scores plus accurate daily finance reports from the same events.", he: "תכנן pipeline ל-fraud scores בזמן אמת וגם לדוחות כספיים יומיים מדויקים מאותם events." },
      a: { en: "Events via CDC/outbox into Kafka (keyed by account). Flink consumes with event-time windows and keyed state for features and scoring, writing alerts within seconds. The same topic is sunk to S3 as Iceberg tables (bronze); nightly dbt/Spark builds silver/gold finance tables with late data included, reconciled against the ledger DB. One source of truth (the log), two consumers with different latency/accuracy — Kappa-style, with replay for bug fixes.", he: "Events דרך CDC/outbox ל-Kafka (עם key לפי חשבון). Flink צורך עם חלונות event-time ו-keyed state בשביל features ו-scoring, וכותב התראות תוך שניות. אותו topic נשפך ל-S3 כטבלאות Iceberg (bronze); כל לילה dbt/Spark בונים טבלאות silver/gold לכספים כולל data מאוחר, ומבצעים reconciliation מול ה-ledger DB. מקור אמת אחד (ה-log), שני consumers עם latency/דיוק שונים — בסגנון Kappa, עם replay לתיקוני באגים." } }
  ],
  quiz: [
    { q: { en: "HDFS default replication and block size?", he: "ברירות המחדל של replication וגודל בלוק ב-HDFS?" },
      options: [ { en: "2 copies, 4 KB", he: "2 עותקים, 4 KB" }, { en: "3 copies, 128 MB", he: "3 עותקים, 128 MB" }, { en: "1 copy, 1 GB", he: "עותק 1, 1 GB" }, { en: "5 copies, 64 KB", he: "5 עותקים, 64 KB" } ],
      answer: 1, explain: { en: "Large 128 MB blocks keep NameNode metadata small; 3 replicas survive a node and a rack failure.", he: "בלוקים גדולים של 128 MB שומרים על metadata קטן ב-NameNode; 3 עותקים שורדים נפילה של node ושל rack." } },
    { q: { en: "In Spark, which operation triggers a shuffle?", he: "ב-Spark, איזו פעולה גורמת ל-shuffle?" },
      options: [ { en: "filter", he: "filter" }, { en: "select", he: "select" }, { en: "groupBy().agg()", he: "groupBy().agg()" }, { en: "withColumn", he: "withColumn" } ],
      answer: 2, explain: { en: "Wide transformations (groupBy, join, distinct, repartition) must move rows with the same key to the same partition over the network.", he: "טרנספורמציות wide (groupBy, join, distinct, repartition) חייבות להעביר שורות עם אותו key לאותו partition על הרשת." } },
    { q: { en: "What does a watermark tell a stream processor?", he: "מה watermark אומר למעבד stream?" },
      options: [ { en: "The Kafka offset to commit", he: "איזה offset ב-Kafka לעשות לו commit" }, { en: "That events up to time T have (probably) all arrived, so windows ending before T can close", he: "שכל ה-events עד זמן T (כנראה) הגיעו, כך שחלונות שמסתיימים לפני T יכולים להיסגר" }, { en: "The max memory for state", he: "הזיכרון המקסימלי ל-state" }, { en: "The processing-time clock", he: "שעון ה-processing-time" } ],
      answer: 1, explain: { en: "Watermarks trade completeness vs latency for event-time windows; later events become 'late data'.", he: "Watermarks מאזנים בין שלמות ל-latency בחלונות event-time; events שמגיעים אחר כך הופכים ל-'late data'." } },
    { q: { en: "What do Iceberg/Delta add on top of Parquet files in S3?", he: "מה Iceberg/Delta מוסיפים מעל קבצי Parquet ב-S3?" },
      options: [ { en: "Row-based storage", he: "אחסון מבוסס שורות" }, { en: "A transaction log: ACID commits, time travel, schema evolution", he: "Transaction log: commits עם ACID, time travel, schema evolution" }, { en: "A message broker", he: "Message broker" }, { en: "GPU acceleration", he: "האצת GPU" } ],
      answer: 1, explain: { en: "Table formats turn a pile of files into a real table with atomic commits and snapshots — the core of a lakehouse.", he: "Table formats הופכים ערימת קבצים לטבלה אמיתית עם commits אטומיים ו-snapshots — הלב של lakehouse." } }
  ],
  related: ["pr-db-landscape", "pr-queue-kinds", "staff-kafka-deep", "staff-time-ordering", "cloud-storage", "pr-sizing"]
});

INFRA.lessons.push({
  id: "pr-backups-strategy",
  track: "principal",
  order: 62,
  icon: "💾",
  level: 3,
  minutes: 15,
  title: { en: "Backup Strategy Like a Principal: 3-2-1-1-0, PITR, Immutability, Restore Drills", he: "אסטרטגיית גיבוי כמו Principal: 3-2-1-1-0, PITR, אי-שינוי ותרגולי שחזור" },
  tldr: {
    en: "A backup strategy is defined by the restore you can prove: map every data store to an RPO/RTO, keep 3 copies on 2 media with 1 off-site, 1 immutable and 0 restore errors — and drill the restore on a schedule.",
    he: "אסטרטגיית גיבוי מוגדרת לפי השחזור שאפשר להוכיח: ממפים כל מאגר נתונים ל-RPO/RTO, שומרים 3 עותקים על 2 מדיות, 1 מחוץ לאתר, 1 immutable ו-0 שגיאות שחזור — ומתרגלים שחזור לפי לוח זמנים."
  },
  intro: {
    en: `<p>At 14:32 someone runs an <code>UPDATE</code> on the payments table and forgets the <code>WHERE</code>. A second later every row holds the same value. "Relax", says a colleague, "we have three replicas." You check them, and all three hold the same wrong value too.</p>
<p>From here on, only one thing counts: what you can restore, and how fast. We'll see which copies survive which disaster, how to get back to 14:31:59, and how to keep an attacker away from the copies. At the end you'll have a plan for all your systems, with a way to prove that it works.</p>`,
    he: `<p>ב-14:32 מישהו מריץ <code>UPDATE</code> על טבלת התשלומים ושוכח את ה-<code>WHERE</code>. שנייה אחר כך יש בכל השורות אותו ערך. "תירגע", אומר קולגה, "יש לנו שלושה replicas". אתה בודק אותם, וגם בשלושתם נמצא אותו ערך שגוי.</p>
<p>מכאן והלאה חשוב רק דבר אחד: מה אתה יכול לשחזר, וכמה מהר. נראה אילו עותקים שורדים איזה אסון, איך חוזרים ל-14:31:59, ואיך מרחיקים תוקף מהעותקים. בסוף תהיה לך תוכנית לכל המערכות שלך, עם דרך להוכיח שהיא עובדת.</p>`
  },
  analogy: {
    en: "Backups are a parachute. Nobody cares how beautifully it was folded — only whether it opens. RAID and replicas are a second engine: great when one engine dies, useless when the pilot (a bad migration, ransomware, rm -rf) flies the plane into the ground, because both engines obey the same pilot. An immutable off-site copy is the parachute locked in a box the pilot himself can't open.",
    he: "גיבויים הם מצנח. לאף אחד לא אכפת כמה יפה הוא קופל — רק אם הוא נפתח. RAID ו-replicas הם מנוע שני: מעולה כשמנוע אחד מת, חסר תועלת כשהטייס (מיגרציה גרועה, ransomware, rm -rf) מטיס את המטוס לקרקע, כי שני המנועים מצייתים לאותו טייס. עותק immutable מחוץ לאתר הוא מצנח נעול בקופסה שאפילו הטייס עצמו לא יכול לפתוח."
  },
  sections: [
    {
      h: { en: "Why the replicas didn't help", he: "למה ה-replicas לא עזרו" },
      body: {
        en: `<p>A replica's job is to copy every change at once, including the bad ones. That protects you from a dead disk, and does nothing about a mistake. Each kind of copy covers different threats, so read this table row by row, and stop at the third:</p>
<table>
<tr><th>Threat</th><th>Replica / RAID</th><th>Snapshot, same account</th><th>Immutable off-site backup</th></tr>
<tr><td>Disk/node dies</td><td>✅</td><td>✅</td><td>✅</td></tr>
<tr><td>AZ/region outage</td><td>✅ (if cross-region)</td><td>❌ (same region)</td><td>✅</td></tr>
<tr><td>Bad migration / DELETE without WHERE</td><td>❌ replicated instantly</td><td>✅</td><td>✅</td></tr>
<tr><td>Ransomware / stolen admin creds</td><td>❌</td><td>❌ attacker deletes them</td><td>✅</td></tr>
<tr><td>Silent corruption found 3 weeks later</td><td>❌</td><td>depends on retention</td><td>✅ with long retention</td></tr>
</table>
<p>Only the last column survives everything, and it takes three properties: the copy is elsewhere, it can't be changed, and it's kept long enough. The <strong>3-2-1-1-0</strong> rule sums that up: <strong>3</strong> copies of the data, on <strong>2</strong> different media/services, <strong>1</strong> off-site (another region/account), <strong>1</strong> offline or immutable, and <strong>0</strong> errors in verified restores.</p>
<blockquote>💡 Real world: at GitLab in 2017 an engineer ran <code>rm -rf</code> on the primary DB directory, and 5 backup mechanisms turned out to be broken or never configured. They restored from a staging copy 6 hours old. The lesson everybody quotes: an untested backup is a hope, not a backup.</blockquote>
<p>So we need real backups. Which kind?</p>`,
        he: `<p>התפקיד של replica הוא להעתיק מיד כל שינוי, כולל השינויים הגרועים. זה מגן מפני דיסק מת, ולא עושה כלום נגד טעות. כל סוג של עותק מכסה איומים אחרים, אז קרא את הטבלה שורה אחרי שורה, ועצור בשלישית:</p>
<table>
<tr><th>איום</th><th>Replica / RAID</th><th>Snapshot באותו account</th><th>גיבוי immutable מחוץ לאתר</th></tr>
<tr><td>דיסק/node מת</td><td>✅</td><td>✅</td><td>✅</td></tr>
<tr><td>נפילת AZ/region</td><td>✅ (אם cross-region)</td><td>❌ (אותו region)</td><td>✅</td></tr>
<tr><td>מיגרציה גרועה / DELETE בלי WHERE</td><td>❌ משוכפל מיד</td><td>✅</td><td>✅</td></tr>
<tr><td>Ransomware / גניבת credentials של admin</td><td>❌</td><td>❌ התוקף מוחק אותם</td><td>✅</td></tr>
<tr><td>השחתה שקטה שמתגלה אחרי 3 שבועות</td><td>❌</td><td>תלוי ב-retention</td><td>✅ עם retention ארוך</td></tr>
</table>
<p>רק העמודה האחרונה שורדת הכול, ובשביל זה צריך שלוש תכונות: העותק נמצא במקום אחר, אי אפשר לשנות אותו, והוא נשמר מספיק זמן. הכלל <strong>3-2-1-1-0</strong> מסכם את זה: <strong>3</strong> עותקים של הנתונים, על <strong>2</strong> מדיות או שירותים שונים, <strong>1</strong> מחוץ לאתר (region או account אחר), <strong>1</strong> שהוא offline או immutable, ו-<strong>0</strong> שגיאות בשחזורים מאומתים.</p>
<blockquote>💡 מהשטח: ב-GitLab ב-2017 מהנדס הריץ <code>rm -rf</code> על תיקיית ה-DB הראשי, ו-5 מנגנוני גיבוי התבררו כשבורים או שאף פעם לא הוגדרו. הם שחזרו מעותק staging בן 6 שעות. הלקח שכולם מצטטים: גיבוי שלא נבדק הוא תקווה, לא גיבוי.</blockquote>
<p>אז צריך גיבויים אמיתיים. מאיזה סוג?</p>`
      }
    },
    {
      h: { en: "Six kinds of backup, judged by the restore", he: "שישה סוגי גיבוי, לפי השחזור שלהם" },
      body: {
        en: `<p>The first three rows are about how much you copy each time, and the last three about how the copy is made. The third column, what a restore needs, is the one you'll care about during an incident:</p>
<table>
<tr><th>Kind</th><th>What</th><th>Restore needs</th><th>Trade-off</th></tr>
<tr><td>Full</td><td>everything</td><td>1 set</td><td>slow, big</td></tr>
<tr><td>Incremental</td><td>changes since last backup (any)</td><td>full + every incr.</td><td>small/fast backup, slower restore</td></tr>
<tr><td>Differential</td><td>changes since last full</td><td>full + latest diff</td><td>grows daily, simpler restore</td></tr>
<tr><td>Snapshot</td><td>block-level copy-on-write (EBS, LVM, ZFS)</td><td>1 snapshot</td><td>instant, but crash-consistent only</td></tr>
<tr><td>Logical</td><td>SQL/JSON dump (pg_dump, mongodump)</td><td>replay statements</td><td>portable across versions, slow for TBs</td></tr>
<tr><td>Physical</td><td>data files + WAL (pgBackRest, XtraBackup)</td><td>copy files back</td><td>fast for TBs, same major version</td></tr>
</table>
<p>One difference isn't obvious from the table. A <strong>crash-consistent</strong> copy looks as if someone pulled the power cord: every block is from the same instant, and the DB has to run recovery. An <strong>application-consistent</strong> copy was taken after the DB flushed or froze (fsfreeze, VSS on Windows, <code>pg_backup_start</code>). For databases, prefer the DB's own physical backup tool over raw disk snapshots.</p>
<p>All six share a limit: they return you to the moment they were taken. If that was last night, today's payments are gone.</p>`,
        he: `<p>שלוש השורות הראשונות עוסקות בכמה מעתיקים בכל פעם, ושלוש האחרונות באיך העותק נוצר. העמודה השלישית, מה צריך לשחזור, היא זאת שתעניין אותך בזמן תקלה:</p>
<table>
<tr><th>סוג</th><th>מה</th><th>מה צריך לשחזור</th><th>Trade-off</th></tr>
<tr><td>Full</td><td>הכול</td><td>סט אחד</td><td>איטי, גדול</td></tr>
<tr><td>Incremental</td><td>שינויים מאז הגיבוי האחרון (כל סוג)</td><td>full + כל ה-incr.</td><td>גיבוי קטן ומהיר, שחזור איטי יותר</td></tr>
<tr><td>Differential</td><td>שינויים מאז ה-full האחרון</td><td>full + ה-diff האחרון</td><td>גדל כל יום, שחזור פשוט יותר</td></tr>
<tr><td>Snapshot</td><td>העתק ברמת בלוק עם copy-on-write (EBS, LVM, ZFS)</td><td>snapshot אחד</td><td>מיידי, אבל רק crash-consistent</td></tr>
<tr><td>לוגי</td><td>dump של SQL/JSON (pg_dump, mongodump)</td><td>הרצה מחדש של פקודות</td><td>נייד בין גרסאות, איטי ל-TBs</td></tr>
<tr><td>פיזי</td><td>קבצי data + WAL (pgBackRest, XtraBackup)</td><td>להעתיק את הקבצים חזרה</td><td>מהיר ל-TBs, אותה major version</td></tr>
</table>
<p>הבדל אחד לא רואים בטבלה. עותק <strong>crash-consistent</strong> נראה כאילו מישהו שלף את כבל החשמל: כל הבלוקים הם מאותו רגע, וה-DB צריך להריץ recovery. עותק <strong>application-consistent</strong> נלקח אחרי שה-DB עשה flush או הוקפא (fsfreeze, או VSS ב-Windows, או <code>pg_backup_start</code>). ל-databases העדף את כלי הגיבוי הפיזי של ה-DB עצמו על פני snapshots גולמיים של דיסק.</p>
<p>לכל השישה יש מגבלה משותפת: הם מחזירים אותך לרגע שבו הם נלקחו. אם זה היה אתמול בלילה, התשלומים של היום אבדו.</p>`
      }
    },
    {
      h: { en: "Back to 14:31:59: point-in-time recovery", he: "לחזור ל-14:31:59: שחזור לנקודת זמן" },
      body: {
        en: `<p>The amount of data you can afford to lose, measured in time, is the <strong>RPO</strong>. A nightly full backup gives RPO = 24 h. To shrink it, archive the <strong>WAL</strong>, the log where Postgres writes every change, and ship it to object storage continuously. A restore then takes the last backup and replays the log up to <em>any second</em> you choose. This is point-in-time recovery (PITR). Look at the <code>--target</code> in the last command:</p>
<pre># pgBackRest: weekly full, daily diff, WAL continuous
# /etc/pgbackrest/pgbackrest.conf
[global]
repo1-type=s3
repo1-s3-bucket=acme-pg-backups
repo1-retention-full=4
repo1-cipher-type=aes-256-cbc
[main]
pg1-path=/var/lib/postgresql/16/main

# postgresql.conf
archive_mode = on
archive_command = 'pgbackrest --stanza=main archive-push %p'

pgbackrest --stanza=main --type=full backup
pgbackrest --stanza=main --type=diff backup
pgbackrest --stanza=main info

# Restore to just before the incident
pgbackrest --stanza=main --delta \\
  --type=time "--target=2026-11-13 14:31:59+02" \\
  --target-action=promote restore</pre>
<p>The backups run on a schedule, <code>archive_command</code> pushes each WAL file as it fills, and the restore stops one second before the bad <code>UPDATE</code>. WAL-G and Barman work the same way. Managed DBs (RDS, Cloud SQL, Azure Flexible Server) offer PITR within a retention window (1–35 days), but they restore into a <em>new</em> instance, so practice the DNS/connection-string switch too.</p>
<blockquote>⚠️ Production tip: monitor <code>pg_stat_archiver.failed_count</code> and the age of the last archived WAL. When archive_command fails silently, your RPO grows back to "the last full backup", and pg_wal fills the disk.</blockquote>
<p>That covers an honest mistake. An attacker with your admin rights would delete the archive first.</p>`,
        he: `<p>כמות הנתונים שמותר לך לאבד, במונחי זמן, נקראת <strong>RPO</strong>. גיבוי full כל לילה נותן RPO של 24 שעות. כדי לצמצם אותו שומרים בארכיון את ה-<strong>WAL</strong>, הלוג שאליו Postgres כותב כל שינוי, ושולחים אותו ברציפות ל-object storage. השחזור לוקח את הגיבוי האחרון ומריץ עליו את הלוג עד <em>כל שנייה</em> שתבחר. לזה קוראים point-in-time recovery (PITR). הסתכל על ה-<code>--target</code> בפקודה האחרונה:</p>
<pre># pgBackRest: weekly full, daily diff, WAL continuous
# /etc/pgbackrest/pgbackrest.conf
[global]
repo1-type=s3
repo1-s3-bucket=acme-pg-backups
repo1-retention-full=4
repo1-cipher-type=aes-256-cbc
[main]
pg1-path=/var/lib/postgresql/16/main

# postgresql.conf
archive_mode = on
archive_command = 'pgbackrest --stanza=main archive-push %p'

pgbackrest --stanza=main --type=full backup
pgbackrest --stanza=main --type=diff backup
pgbackrest --stanza=main info

# Restore to just before the incident
pgbackrest --stanza=main --delta \\
  --type=time "--target=2026-11-13 14:31:59+02" \\
  --target-action=promote restore</pre>
<p>הגיבויים רצים לפי לוח זמנים, <code>archive_command</code> דוחף כל קובץ WAL כשהוא מתמלא, והשחזור עוצר שנייה אחת לפני ה-<code>UPDATE</code> הגרוע. WAL-G ו-Barman עובדים באותה דרך. DBs מנוהלים (RDS, Cloud SQL, Azure Flexible Server) מציעים PITR בתוך חלון retention (מיום אחד ועד 35 ימים), אבל הם משחזרים ל-instance <em>חדש</em>, אז תרגל גם את המעבר של ה-DNS או של ה-connection string.</p>
<blockquote>⚠️ טיפ לפרודקשן: נטר את <code>pg_stat_archiver.failed_count</code> ואת הגיל של ה-WAL האחרון בארכיון. כש-archive_command נכשל בשקט, ה-RPO שלך גדל חזרה עד "גיבוי ה-full האחרון", ו-pg_wal ממלא את הדיסק.</blockquote>
<p>זה מכסה טעות תמימה. תוקף עם הרשאות ה-admin שלך ימחק קודם כול את הארכיון.</p>`
      }
    },
    {
      h: { en: "Copies that even an admin can't delete", he: "עותקים שגם admin לא יכול למחוק" },
      body: {
        en: `<p>That is what happens in most ransomware incidents: the attackers use the domain admin or cloud root they already hold to find and delete the backups. Two layers stop them. <strong>Object Lock / WORM</strong> makes the copy immutable. In S3's <em>compliance</em> mode nobody, not even root, can delete it before the date; Azure has immutable blob policies and GCS has bucket lock. A <strong>separate account with separate credentials</strong>, a "vault" that receives copies (cross-account copy, AWS Backup vault lock), keeps production admins out.</p>
<p>Backups are also encrypted, so the <strong>keys must survive</strong> too (multi-region keys, documented escrow). Losing the key means losing the backup.</p>
<p>How long to keep it all? A common answer is <strong>GFS</strong> (grandfather-father-son): daily for 14 days, weekly for 8 weeks, monthly for 12 months, and yearly for 7 years only if compliance requires it. Longer isn't always better, because a deleted user lives on in old backups. The <a href="#/lesson/pr-privacy">privacy lesson</a> solves that with crypto-shredding.</p>
<p>Kubernetes needs the same care. In this Velero example, look at the retention (<code>--ttl</code>) and at where the restore goes:</p>
<pre># Kubernetes: Velero backs up API objects + PV snapshots
velero schedule create nightly \\
  --schedule="0 2 * * *" --ttl 720h \\
  --include-namespaces payments,orders
velero backup describe nightly-20261113020000 --details
velero restore create \\
  --from-backup nightly-20261113020000 \\
  --namespace-mappings payments:payments-restore</pre>
<p>The schedule keeps 30 days of API objects and PV snapshots (720h). The restore lands in <code>payments-restore</code>, next to the live namespace, so you can test it without touching production.</p>
<blockquote>💡 Real world: a different account, a different identity, MFA delete and Object Lock are what separates "restore in 2 days" from "pay".</blockquote>
<p>One database is safe now. What about everything else you run?</p>`,
        he: `<p>זה מה שקורה ברוב אירועי ה-ransomware: התוקפים משתמשים ב-domain admin או ב-cloud root שכבר בידיהם כדי למצוא את הגיבויים ולמחוק אותם. שתי שכבות עוצרות אותם. <strong>Object Lock / WORM</strong> הופך את העותק ל-immutable. במצב <em>compliance</em> של S3 אף אחד, אפילו לא root, לא יכול למחוק אותו לפני התאריך. ב-Azure יש immutable blob policies, וב-GCS יש bucket lock. <strong>Account נפרד עם credentials נפרדים</strong>, "כספת" שמקבלת עותקים (cross-account copy, או AWS Backup vault lock), משאיר את ה-admins של פרודקשן בחוץ.</p>
<p>הגיבויים גם מוצפנים, ולכן <strong>המפתחות חייבים לשרוד</strong> גם הם (multi-region keys, escrow מתועד). לאבד את המפתח פירושו לאבד את הגיבוי.</p>
<p>כמה זמן לשמור את הכול? תשובה נפוצה היא <strong>GFS</strong> (סבא-אבא-בן): יומי ל-14 יום, שבועי ל-8 שבועות, חודשי ל-12 חודשים, ושנתי ל-7 שנים רק אם הרגולציה דורשת. ארוך יותר הוא לא תמיד טוב יותר, כי משתמש שנמחק ממשיך לחיות בגיבויים ישנים. <a href="#/lesson/pr-privacy">השיעור על פרטיות</a> פותר את זה עם crypto-shredding.</p>
<p>גם Kubernetes צריך טיפול כזה. בדוגמה הזאת של Velero, הסתכל על ה-retention (<code>--ttl</code>) ועל המקום שאליו משחזרים:</p>
<pre># Kubernetes: Velero backs up API objects + PV snapshots
velero schedule create nightly \\
  --schedule="0 2 * * *" --ttl 720h \\
  --include-namespaces payments,orders
velero backup describe nightly-20261113020000 --details
velero restore create \\
  --from-backup nightly-20261113020000 \\
  --namespace-mappings payments:payments-restore</pre>
<p>ה-schedule שומר 30 יום של API objects ושל snapshots של PVs (כלומר 720h). השחזור נוחת ב-<code>payments-restore</code>, ליד ה-namespace החי, וכך אפשר לבדוק אותו בלי לגעת בפרודקשן.</p>
<blockquote>💡 מהשטח: Account אחר, זהות אחרת, MFA delete ו-Object Lock הם מה שמבדיל בין "משחזרים ביומיים" לבין "משלמים".</blockquote>
<p>DB אחד כבר מוגן. מה עם כל שאר הדברים שאתה מריץ?</p>`
      }
    },
    {
      h: { en: "The plan: list everything, then prove the restore", he: "התוכנית: רושמים הכול, ואז מוכיחים שהשחזור עובד" },
      body: {
        en: `<p>Write an inventory, and agree with the business on two numbers for each asset: the RPO, and the <strong>RTO</strong>, how long the restore may take. The mechanism follows from the numbers. Notice that one row needs no backup at all:</p>
<table>
<tr><th>Asset</th><th>RPO</th><th>RTO</th><th>Mechanism</th></tr>
<tr><td>Payments Postgres</td><td>&lt; 1 min</td><td>30 min</td><td>PITR (WAL) + cross-region replica + vault copy</td></tr>
<tr><td>User uploads (S3)</td><td>0</td><td>hours</td><td>versioning + CRR + Object Lock</td></tr>
<tr><td>Redis cache</td><td>n/a</td><td>minutes</td><td>none — rebuild from source</td></tr>
<tr><td>Kafka topics</td><td>minutes</td><td>1 h</td><td>MirrorMaker 2 / sink to S3</td></tr>
<tr><td>K8s manifests</td><td>0</td><td>1 h</td><td>Git (GitOps) + Velero for PVs/secrets</td></tr>
<tr><td>Terraform state, secrets, DNS, CI config</td><td>daily</td><td>hours</td><td>versioned bucket, Vault snapshots, zone exports</td></tr>
</table>
<p>The last row is the one people forget. Check also for <strong>Vault/KMS keys</strong>, <strong>IdP/SSO config</strong>, pipelines and their secrets, SaaS data (Jira, Google Workspace, GitHub org), and the <strong>restore runbook</strong> itself, which must not live on the system that is down.</p>
<p>Then prove it with <strong>restore drills</strong>. Automate a weekly job that restores the latest backup into an isolated environment, runs checksums, row counts and app smoke tests, records the time (your <em>real</em> RTO) and alerts on failure. Do a full DR game day twice a year.</p>
<p>The <strong>cost</strong> is rarely the obstacle. A 10 TB DB with daily incrementals of ~3% and 30-day retention holds about 4 fulls (40 TB) + 30 incrementals (9 TB) ≈ 49 TB raw. Compressed to ~20 TB, that is ≈ $250/month in S3 Standard-IA, and yearly copies in Glacier add very little.</p>
<p>Back at 14:32, the replicas can't help, and the plan can: restore payments to 14:31:59 on a new instance, compare, switch. If you drilled it last week, you even know how long it will take. That's the line to remember: a backup strategy is the restore you can prove. For the database side in detail, read <a href="#/lesson/db-backups">database backups</a>; for a whole region going down, continue to <a href="#/lesson/rel-bcdr">business continuity and DR</a>.</p>`,
        he: `<p>כתוב רשימת מלאי, והסכם עם הביזנס על שני מספרים לכל נכס: ה-RPO, וה-<strong>RTO</strong>, כלומר כמה זמן מותר שהשחזור ייקח. המנגנון נגזר מהמספרים. שים לב ששורה אחת לא צריכה גיבוי בכלל:</p>
<table>
<tr><th>נכס</th><th>RPO</th><th>RTO</th><th>מנגנון</th></tr>
<tr><td>Postgres של תשלומים</td><td>&lt; 1 min</td><td>30 min</td><td>PITR (WAL) + replica ב-region אחר + עותק בכספת</td></tr>
<tr><td>קבצים שמשתמשים העלו (S3)</td><td>0</td><td>שעות</td><td>versioning + CRR + Object Lock</td></tr>
<tr><td>Redis cache</td><td>לא רלוונטי</td><td>דקות</td><td>אין — בונים מחדש מהמקור</td></tr>
<tr><td>Kafka topics</td><td>דקות</td><td>שעה</td><td>MirrorMaker 2 / sink ל-S3</td></tr>
<tr><td>K8s manifests</td><td>0</td><td>שעה</td><td>Git (GitOps) + Velero ל-PVs/secrets</td></tr>
<tr><td>Terraform state, secrets, DNS, קונפיג CI</td><td>יומי</td><td>שעות</td><td>bucket עם versioning, snapshots של Vault, export של zones</td></tr>
</table>
<p>את השורה האחרונה אנשים שוכחים. בדוק גם את <strong>מפתחות Vault/KMS</strong>, את <strong>קונפיג ה-IdP/SSO</strong>, את ה-pipelines וה-secrets שלהם, את ה-data ב-SaaS (Jira, Google Workspace, GitHub org), ואת ה-<strong>runbook לשחזור</strong> עצמו, שאסור לו לשבת על המערכת שנפלה.</p>
<p>אחר כך הוכח את זה עם <strong>תרגולי שחזור</strong>. בנה job שבועי אוטומטי שמשחזר את הגיבוי האחרון לסביבה מבודדת, מריץ checksums, ספירת שורות ו-smoke tests של האפליקציה, רושם כמה זמן זה לקח (ה-RTO <em>האמיתי</em> שלך) ומתריע על כישלון. פעמיים בשנה עשה game day מלא של DR.</p>
<p>ה<strong>עלות</strong> היא רק לעיתים רחוקות המכשול. DB של 10 TB, עם incremental יומי של כ-3% ו-retention של 30 יום, מחזיק בערך 4 גיבויי full (שהם 40 TB) ועוד 30 גיבויי incremental (שהם 9 TB), כלומר 49 TB גולמיים. אחרי דחיסה לכ-20 TB זה יוצא בערך $250 לחודש ב-S3 Standard-IA, ועותקים שנתיים ב-Glacier מוסיפים מעט מאוד.</p>
<p>נחזור ל-14:32. ה-replicas לא יכולים לעזור, והתוכנית יכולה: משחזרים את התשלומים ל-14:31:59 על instance חדש, משווים ומעבירים אליו את התעבורה. אם תרגלת את זה בשבוע שעבר, אתה אפילו יודע כמה זמן זה ייקח. וזה המשפט לזכור: אסטרטגיית גיבוי היא השחזור שאתה יכול להוכיח. על הצד של ה-DB בפירוט, קרא את השיעור על <a href="#/lesson/db-backups">גיבויים של DB</a>. על נפילה של region שלם, המשך אל השיעור על <a href="#/lesson/rel-bcdr">המשכיות עסקית ו-DR</a>.</p>`
      }
    }
  ],
  diagram: `prod account                       backup-vault account (separate creds)
 Postgres --WAL stream---------->  S3 bucket (Object Lock, compliance 35d)
    |   \\--nightly full/diff-----^        |
    |                                     +--CRR--> other region (Glacier yearly)
 replica (other AZ) = HA, NOT a backup
 EBS/PV --Velero / AWS Backup---->  vault (vault lock)

 weekly drill: restore -> isolated env -> row counts + smoke tests
               -> record real RTO -> alert on failure`,
  handsOn: [
    { cmd: "pgbackrest --stanza=main info", what: { en: "List backup sets, their sizes and the WAL range you can restore to.", he: "הצגת סטים של גיבוי, הגדלים שלהם וטווח ה-WAL שאליו אפשר לשחזר." } },
    { cmd: "psql -c \"select archived_count, failed_count, last_archived_time, now()-last_archived_time as lag from pg_stat_archiver;\"", what: { en: "Check WAL archiving health — a growing failed_count or a big lag means PITR is broken.", he: "בדיקת בריאות ה-WAL archiving — failed_count שגדל או lag גדול אומר שה-PITR שבור." } },
    { cmd: "aws s3api get-object-lock-configuration --bucket acme-pg-backups", what: { en: "Verify the backup bucket has Object Lock in COMPLIANCE mode with a retention period.", he: "וידוא שב-bucket של הגיבויים יש Object Lock במצב COMPLIANCE עם תקופת retention." } },
    { cmd: "velero backup get && velero restore create --from-backup nightly-20261113020000 --namespace-mappings app:app-drill", what: { en: "Run a Kubernetes restore drill into a separate namespace.", he: "הרצת תרגול שחזור של Kubernetes ל-namespace נפרד." } }
  ],
  mnemonic: {
    en: "\"3-2-1-1-0\": three copies, two media, one off-site, one immutable, zero restore errors. And: \"Nobody wants backups — everybody wants restores.\"",
    he: "\"3-2-1-1-0\": שלושה עותקים, שתי מדיות, אחד מחוץ לאתר, אחד immutable, אפס שגיאות שחזור. וגם: \"אף אחד לא רוצה גיבויים — כולם רוצים שחזורים.\""
  },
  pitfalls: [
    { en: "Treating replicas, RAID or multi-AZ as backups — they faithfully replicate DROP TABLE and ransomware encryption.", he: "להתייחס ל-replicas, RAID או multi-AZ כגיבויים — הם משכפלים בנאמנות DROP TABLE והצפנת ransomware." },
    { en: "Backups in the same account with the same admin credentials — the attacker (or a bad script) deletes them first.", he: "גיבויים באותו account עם אותם credentials של admin — התוקף (או סקריפט גרוע) מוחק אותם ראשונים." },
    { en: "Never testing restores, so the real RTO is unknown and the backup may be corrupt, partial or encrypted with a lost key.", he: "לא לבדוק שחזורים אף פעם, ולכן ה-RTO האמיתי לא ידוע והגיבוי עלול להיות מושחת, חלקי או מוצפן במפתח שאבד." },
    { en: "Forgetting non-database state: Terraform state, secrets, DNS, IdP config, SaaS data.", he: "לשכוח state שהוא לא DB: Terraform state, secrets, DNS, קונפיג IdP, data ב-SaaS." }
  ],
  interview: [
    { q: { en: "Ransomware encrypted production and the attacker had cloud admin. How should your backup design have saved you?", he: "Ransomware הצפין את הפרודקשן והתוקף החזיק cloud admin. איך תכנון הגיבוי היה אמור להציל אותך?" },
      a: { en: "Backups copied to a separate vault account with separate identities and break-glass access only; S3 Object Lock in compliance mode / vault lock so even root can't delete within retention; encryption keys that also survive (separate KMS, multi-region); retention long enough to predate the intrusion (attackers dwell for weeks); and a practiced restore runbook into a clean environment with rotated credentials. Plus alerts on mass deletion and backup-policy changes.", he: "גיבויים שמועתקים ל-account כספת נפרד עם זהויות נפרדות וגישת break-glass בלבד; S3 Object Lock במצב compliance / vault lock כך שאפילו root לא יכול למחוק בתוך ה-retention; מפתחות הצפנה שגם הם שורדים (KMS נפרד, multi-region); retention ארוך מספיק כדי לכסות את התקופה שלפני החדירה (תוקפים מסתובבים שבועות); ו-runbook שחזור מתורגל לסביבה נקייה עם credentials מסובבים. ובנוסף התראות על מחיקה המונית ועל שינויים ב-backup policy." } },
    { q: { en: "How do you know your backups work?", he: "איך אתה יודע שהגיבויים עובדים?" },
      a: { en: "Because we restore them automatically and regularly: a scheduled job restores the latest backup (and a random older one) into an isolated environment, validates checksums, row counts against production, schema version and an app smoke test, measures restore duration against the RTO, and pages on failure. Plus monitoring of backup success, WAL archive lag and backup age, and a semi-annual full DR game day.", he: "כי אנחנו משחזרים אותם באופן אוטומטי וקבוע: job מתוזמן משחזר את הגיבוי האחרון (ועוד אחד ישן אקראי) לסביבה מבודדת, מאמת checksums, ספירת שורות מול פרודקשן, גרסת schema ו-smoke test של האפליקציה, מודד את משך השחזור מול ה-RTO, ומעיר מישהו אם נכשל. ובנוסף ניטור של הצלחת הגיבויים, lag של WAL archive וגיל הגיבוי, ו-game day מלא של DR פעמיים בשנה." } }
  ],
  quiz: [
    { q: { en: "Someone ran UPDATE without WHERE at 14:32. Which mechanism lets you recover the state at 14:31:59?", he: "מישהו הריץ UPDATE בלי WHERE ב-14:32. איזה מנגנון מאפשר לשחזר את המצב ב-14:31:59?" },
      options: [ { en: "A synchronous replica", he: "Replica סינכרוני" }, { en: "RAID 10", he: "RAID 10" }, { en: "Base backup + continuous WAL archive (PITR)", he: "Base backup + WAL archive רציף (PITR)" }, { en: "A nightly logical dump", he: "Dump לוגי כל לילה" } ],
      answer: 2, explain: { en: "PITR replays WAL on top of a base backup up to a target timestamp; replicas already applied the bad update.", he: "PITR מריץ WAL מעל base backup עד timestamp יעד; ה-replicas כבר החילו את העדכון הגרוע." } },
    { q: { en: "In 3-2-1-1-0, what is the second '1'?", he: "ב-3-2-1-1-0, מה ה-'1' השני?" },
      options: [ { en: "One full backup per week", he: "גיבוי full אחד בשבוע" }, { en: "One immutable or offline copy", he: "עותק אחד immutable או offline" }, { en: "One restore per year", he: "שחזור אחד בשנה" }, { en: "One region", he: "Region אחד" } ],
      answer: 1, explain: { en: "An immutable/air-gapped copy is the defense against ransomware and admin-credential compromise.", he: "עותק immutable/air-gapped הוא ההגנה מפני ransomware ופריצה ל-credentials של admin." } },
    { q: { en: "Which kind needs the full backup plus EVERY subsequent piece to restore?", he: "איזה סוג צריך את ה-full ועוד כל חלק שאחריו כדי לשחזר?" },
      options: [ { en: "Differential", he: "Differential" }, { en: "Incremental", he: "Incremental" }, { en: "Logical dump", he: "Dump לוגי" }, { en: "Snapshot", he: "Snapshot" } ],
      answer: 1, explain: { en: "Incremental captures changes since the last backup of any kind, so the chain must be complete; differential only needs full + latest diff.", he: "Incremental שומר שינויים מאז הגיבוי האחרון מכל סוג, אז השרשרת חייבת להיות שלמה; differential צריך רק full + ה-diff האחרון." } },
    { q: { en: "What is the best evidence of your real RTO?", he: "מה הראיה הטובה ביותר ל-RTO האמיתי שלך?" },
      options: [ { en: "The vendor's SLA", he: "ה-SLA של הספק" }, { en: "The backup job duration", he: "משך ה-job של הגיבוי" }, { en: "Measured duration of regular automated restore drills", he: "משך מדוד של תרגולי שחזור אוטומטיים קבועים" }, { en: "The size of the backup", he: "גודל הגיבוי" } ],
      answer: 2, explain: { en: "Only an actual end-to-end restore, including app validation and the traffic switch, measures RTO.", he: "רק שחזור אמיתי מקצה לקצה, כולל ולידציה של האפליקציה והעברת תעבורה, מודד RTO." } }
  ],
  playground: "dr",
  related: ["db-backups", "rel-bcdr", "pr-privacy", "cloud-storage", "staff-postgres-at-scale", "k8s-day2-upgrades"]
});

INFRA.lessons.push({
  id: "pr-privacy",
  track: "principal",
  order: 63,
  icon: "🕵️",
  level: 3,
  minutes: 16,
  title: { en: "Privacy by Design: PII, GDPR, Erasure, Crypto-Shredding", he: "Privacy by Design: PII, GDPR, מחיקה ו-Crypto-Shredding" },
  tldr: {
    en: "Personal data is a liability, not an asset: collect the minimum, know exactly where every field lives, encrypt and tokenize it, keep it only as long as the purpose needs, and design deletion (including logs and backups) on day one.",
    he: "מידע אישי הוא התחייבות, לא נכס: אוספים את המינימום, יודעים בדיוק איפה כל שדה יושב, מצפינים ועושים לו tokenization, שומרים רק כל עוד המטרה דורשת, ומתכננים מחיקה (כולל לוגים וגיבויים) מהיום הראשון."
  },
  intro: {
    en: `<p>A customer writes: "Please delete everything you have about me." A developer runs <code>DELETE FROM users WHERE id = 42</code> and closes the ticket. Three weeks later the same customer gets a marketing email and replies with one line: "So what exactly did you delete?"</p>
<p>The row was gone from one table. Copies were still in the search index, the data lake, the CRM, the logs and the backups. In this lesson we'll find out what counts as personal data, what the law asks of you, and how to build a system where "delete" really means it. By the end you'll have a checklist for the next design review.</p>`,
    he: `<p>לקוח כותב: "בבקשה תמחקו את כל מה שיש לכם עליי." מפתח מריץ <code>DELETE FROM users WHERE id = 42</code> וסוגר את הטיקט. שלושה שבועות אחר כך אותו לקוח מקבל מייל שיווקי, ועונה בשורה אחת: "אז מה בדיוק מחקתם?"</p>
<p>השורה נעלמה מטבלה אחת. עותקים נשארו ב-search index, ב-data lake, ב-CRM, בלוגים ובגיבויים. בשיעור הזה נברר מה נחשב מידע אישי, מה החוק דורש ממך, ואיך בונים מערכת שבה "מחיקה" היא באמת מחיקה. בסוף יהיה לך צ'קליסט ל-design review הבא.</p>`
  },
  analogy: {
    en: "Personal data is like radioactive material in a lab. Useful for a specific purpose, dangerous to hold, regulated by law. You keep a ledger of every gram and every room it's in (data inventory), you only order what the experiment needs (minimization), you store it in lead boxes (encryption) behind badge-controlled doors (access control + audit), and when the half-life is over you dispose of it properly (retention + deletion). Spilling it (a breach) has a mandatory report deadline. A developer who logs full request bodies is someone carrying uranium in his coat pocket.",
    he: "מידע אישי הוא כמו חומר רדיואקטיבי במעבדה. שימושי למטרה ספציפית, מסוכן להחזיק, ומוסדר בחוק. מנהלים פנקס של כל גרם ובאיזה חדר הוא נמצא (data inventory), מזמינים רק מה שהניסוי צריך (minimization), שומרים בקופסאות עופרת (הצפנה) מאחורי דלתות עם תג (בקרת גישה + audit), וכשזמן מחצית החיים נגמר מסלקים אותו כמו שצריך (retention + מחיקה). דליפה (breach) מחייבת דיווח עד מועד קבוע. מפתח שעושה log לכל ה-request body הוא מישהו שמסתובב עם אורניום בכיס המעיל."
  },
  sections: [
    {
      h: { en: "First, know what you hold", he: "קודם כול, לדעת מה יש לך" },
      body: {
        en: `<p>You can't delete what you can't find, so start by sorting your data into classes. The class decides how each field is handled:</p>
<table>
<tr><th>Class</th><th>Examples</th><th>Handling</th></tr>
<tr><td>Public</td><td>marketing pages, public docs</td><td>none special</td></tr>
<tr><td>Internal</td><td>service configs, metrics</td><td>auth required</td></tr>
<tr><td>PII (personal)</td><td>name, email, phone, IP, device ID, cookie ID, location</td><td>encrypt, access-log, retention</td></tr>
<tr><td>Sensitive / special</td><td>ID number (Teudat Zehut), health (PHI), biometrics, religion, sexual orientation, children's data</td><td>field-level encryption, strict need-to-know, DPIA</td></tr>
<tr><td>PCI</td><td>card number (PAN), CVV</td><td>don't store — tokenize via the payment provider</td></tr>
<tr><td>Secrets</td><td>passwords, API keys</td><td>hash (argon2/bcrypt) or vault, never logged</td></tr>
</table>
<p>The third row is the wide one. Under GDPR, <strong>personal data</strong> is anything relating to an identifiable person, including IP addresses, cookie IDs and "anonymous" user IDs that can be joined back. If you can link it to a person with reasonable effort, it's personal.</p>
<p>Next, build a <strong>data inventory</strong> (record of processing). For every store, write down the fields, their class, the purpose, the legal basis, the retention, who has access, and which vendors receive the data. Tag the columns themselves too (e.g. <code>COMMENT ON COLUMN users.phone IS 'pii:contact'</code>, or a data catalog like DataHub/Collibra), so that tools can enforce the rules.</p>
<p>Purpose and legal basis sound like a lawyer's columns. Why does an engineer need them?</p>`,
        he: `<p>אי אפשר למחוק את מה שלא מוצאים, ולכן מתחילים במיון של הנתונים לסיווגים. הסיווג קובע איך מטפלים בכל שדה:</p>
<table>
<tr><th>סיווג</th><th>דוגמאות</th><th>טיפול</th></tr>
<tr><td>ציבורי</td><td>דפי שיווק, מסמכים ציבוריים</td><td>שום דבר מיוחד</td></tr>
<tr><td>פנימי</td><td>קונפיגים של שירותים, מטריקות</td><td>נדרשת הזדהות</td></tr>
<tr><td>PII (אישי)</td><td>שם, מייל, טלפון, IP, device ID, cookie ID, מיקום</td><td>הצפנה, לוג גישה, retention</td></tr>
<tr><td>רגיש / מיוחד</td><td>תעודת זהות, בריאות (PHI), ביומטריה, דת, נטייה מינית, מידע על ילדים</td><td>הצפנה ברמת שדה, need-to-know קשיח, DPIA</td></tr>
<tr><td>PCI</td><td>מספר כרטיס (PAN), CVV</td><td>לא שומרים — tokenization דרך ספק התשלומים</td></tr>
<tr><td>Secrets</td><td>סיסמאות, API keys</td><td>hash (argon2/bcrypt) או vault, אף פעם לא ב-log</td></tr>
</table>
<p>השורה השלישית היא הרחבה מכולן. לפי GDPR, <strong>מידע אישי</strong> הוא כל דבר שקשור לאדם שניתן לזהות, כולל כתובות IP, cookie IDs ו-user IDs "אנונימיים" שאפשר לחבר בחזרה. אם אפשר לקשר את זה לאדם במאמץ סביר, זה אישי.</p>
<p>אחר כך בונים <strong>data inventory</strong> (רשומת עיבוד). לכל מאגר רושמים את השדות, הסיווג, המטרה, הבסיס החוקי, ה-retention, למי יש גישה, ואילו ספקים מקבלים את המידע. תייג גם את העמודות עצמן (למשל <code>COMMENT ON COLUMN users.phone IS 'pii:contact'</code>, או data catalog כמו DataHub או Collibra), כדי שכלים יוכלו לאכוף את הכללים.</p>
<p>מטרה ובסיס חוקי נשמעים כמו עמודות של עורך דין. למה מהנדס צריך אותן?</p>`
      }
    },
    {
      h: { en: "What the law asks of your system", he: "מה החוק דורש מהמערכת שלך" },
      body: {
        en: `<p>Because they decide what you're allowed to do with a field. GDPR (Art. 5) sets principles, and three of them shape a schema: <strong>purpose limitation</strong> (data collected for shipping can't silently become ad targeting), <strong>data minimization</strong>, and <strong>storage limitation</strong>. The others are lawfulness &amp; transparency, accuracy, integrity &amp; confidentiality, and accountability. Each use also needs a <strong>legal basis</strong>: consent, contract, legal obligation, vital interest, public task or legitimate interest. Consent must be freely given, specific and revocable, with no pre-ticked boxes.</p>
<p>Some duties come with a deadline or a price, so they belong in your design:</p>
<ul>
<li><strong>Data subject rights</strong>: access (export everything about me), rectification, <strong>erasure</strong> ("right to be forgotten"), portability (machine-readable), objection, restriction. Respond within <strong>1 month</strong>.</li>
<li><strong>Breach notification</strong>: the regulator within <strong>72 hours</strong> of awareness, and the affected people "without undue delay" if the risk is high.</li>
<li><strong>Fines</strong>: up to €20M or 4% of global annual turnover.</li>
<li><strong>Transfers</strong>: EU data leaving the EU needs an adequacy decision (Israel has one) or SCCs. Some sectors (health, government, finance) require in-country storage.</li>
</ul>
<p>Other places have their own versions. <strong>CCPA/CPRA</strong> in California gives the right to know, to delete, and to opt out of "sale/sharing" through a "Do Not Sell" link. In <strong>Israel</strong>, Amendment 13 to the Privacy Protection Law (in force since Aug 2025) moved the definitions closer to GDPR, raised the administrative fines a lot, and requires a DPO in certain organizations. The 2017 Data Security Regulations still apply: security levels, access control, logging, incident reporting.</p>
<blockquote>⚠️ Production tip: this is not legal advice, and details change, so involve your DPO/legal team. Your job is to make compliance <em>possible and cheap</em>: inventory, deletion APIs, audit logs, region pinning.</blockquote>
<p>One month to erase a person, then. Where do you start?</p>`,
        he: `<p>כי הן קובעות מה מותר לך לעשות עם כל שדה. GDPR (בסעיף 5) מגדיר עקרונות, ושלושה מהם משפיעים ישירות על ה-schema: <strong>צמצום מטרה</strong> (מידע שנאסף למשלוח לא יכול להפוך בשקט לטירגוט פרסומות), <strong>מזעור נתונים</strong>, ו<strong>הגבלת שמירה</strong>. האחרים הם חוקיות ושקיפות, דיוק, שלמות וסודיות, ואחריותיות. כל שימוש צריך גם <strong>בסיס חוקי</strong>: הסכמה, חוזה, חובה חוקית, אינטרס חיוני, משימה ציבורית או אינטרס לגיטימי. הסכמה חייבת להיות חופשית, ספציפית וניתנת לביטול, בלי תיבות מסומנות מראש.</p>
<p>לחלק מהחובות יש דדליין או מחיר, ולכן מקומן בתכנון שלך:</p>
<ul>
<li><strong>זכויות נושא המידע</strong>: עיון (ייצוא כל מה שיש עליי), תיקון, <strong>מחיקה</strong> ("הזכות להישכח"), ניידות (בפורמט קריא למכונה), התנגדות והגבלה. עונים תוך <strong>חודש</strong>.</li>
<li><strong>דיווח על דליפה</strong>: לרגולטור תוך <strong>72 שעות</strong> מרגע הידיעה, ולאנשים שנפגעו "ללא דיחוי מיותר" אם הסיכון גבוה.</li>
<li><strong>קנסות</strong>: עד 20 מיליון אירו או 4% מהמחזור השנתי העולמי.</li>
<li><strong>העברות</strong>: מידע מה-EU שיוצא ממנו צריך החלטת adequacy (לישראל יש) או SCCs. סקטורים מסוימים (בריאות, ממשלה, פיננסים) דורשים אחסון בתוך המדינה.</li>
</ul>
<p>במקומות אחרים יש גרסאות משלהם. <strong>CCPA/CPRA</strong> בקליפורניה נותן את הזכות לדעת, למחוק, ולסרב ל"מכירה או שיתוף" דרך לינק "Do Not Sell". ב<strong>ישראל</strong>, תיקון 13 לחוק הגנת הפרטיות (בתוקף מאוגוסט 2025) קירב את ההגדרות ל-GDPR, הגדיל מאוד את הקנסות המנהליים, ומחייב ארגונים מסוימים למנות ממונה הגנת פרטיות (DPO). תקנות אבטחת המידע מ-2017 עדיין חלות: רמות אבטחה, בקרת גישה, לוגים ודיווח על אירועים.</p>
<blockquote>⚠️ טיפ לפרודקשן: זה לא ייעוץ משפטי, והפרטים משתנים, אז ערב את ה-DPO או את המחלקה המשפטית. התפקיד שלך הוא להפוך compliance ל<em>אפשרי ולזול</em>: inventory, ממשקי API למחיקה, audit logs, נעיצה ל-region.</blockquote>
<p>אם כך, יש חודש כדי למחוק אדם. מאיפה מתחילים?</p>`
      }
    },
    {
      h: { en: "Deleting user 42, everywhere", he: "למחוק את משתמש 42, בכל מקום" },
      body: {
        en: `<p>The request must reach every copy: primary DB, read replicas, caches, search index, data lake, analytics/CRM vendors, logs and backups. No single service knows them all, so use an <strong>erasure workflow</strong> driven by an event. Each owner deletes its own copy and reports back:</p>
<pre>POST /privacy/erasure {userId: 42}   -&gt; 202, ticket er-881
  emit UserErasureRequested(42)       (outbox -&gt; Kafka)
  -&gt; users-svc:   delete/anonymize rows, keep orders with
                  user_id=NULL for tax (legal obligation)
  -&gt; search-svc:  delete doc user:42
  -&gt; lake job:    Iceberg DELETE WHERE user_id=42 + expire
                  snapshots + rewrite files
  -&gt; vendors:     call Mixpanel/Segment/Zendesk deletion APIs
  -&gt; kms:         DESTROY per-user data key  (crypto-shred)
  each service acks; orchestrator tracks; SLA 30 days</pre>
<p>Notice what isn't deleted. Orders stay for tax, which is a legal obligation, and only the link to the person is removed. Notice also that there's no line for the backups. You can't rewrite 35 days of immutable backups for each request.</p>
<p><strong>Crypto-shredding</strong> solves that. Each user's sensitive fields are encrypted with a <strong>per-user data key</strong>, and that key is itself wrapped by a KMS master key (envelope encryption). The tables look like this:</p>
<pre>-- per-user key table (keys wrapped by KMS)
user_keys(user_id PK, wrapped_dek BYTEA, destroyed_at)
-- sensitive columns stored encrypted with that DEK
users(id, email_enc BYTEA, phone_enc BYTEA,
      email_hash TEXT)   -- HMAC for lookups / uniqueness</pre>
<p>To erase the user, destroy the key. Every copy in every backup and immutable log becomes unreadable ciphertext, and no backup was rewritten. The <code>email_hash</code> column is there because encrypted emails can't be searched: an HMAC still lets you look up a user or enforce uniqueness.</p>
<blockquote>💡 Real world: pseudonymize event streams at the source. Put a stable random <code>subject_id</code> in events instead of an email or phone, and keep the mapping in one service. Erasing the mapping cuts the link for the whole lake.</blockquote>
<p>Encryption did a very specific job here. Which protection fits which threat?</p>`,
        he: `<p>הבקשה חייבת להגיע לכל עותק: ה-DB הראשי, read replicas, caches, search index, data lake, ספקי אנליטיקה ו-CRM, לוגים וגיבויים. אף שירות לא מכיר את כולם, ולכן משתמשים ב-<strong>erasure workflow</strong> שמונע על ידי event. כל בעלים מוחק את העותק שלו ומדווח בחזרה:</p>
<pre>POST /privacy/erasure {userId: 42}   -&gt; 202, ticket er-881
  emit UserErasureRequested(42)       (outbox -&gt; Kafka)
  -&gt; users-svc:   delete/anonymize rows, keep orders with
                  user_id=NULL for tax (legal obligation)
  -&gt; search-svc:  delete doc user:42
  -&gt; lake job:    Iceberg DELETE WHERE user_id=42 + expire
                  snapshots + rewrite files
  -&gt; vendors:     call Mixpanel/Segment/Zendesk deletion APIs
  -&gt; kms:         DESTROY per-user data key  (crypto-shred)
  each service acks; orchestrator tracks; SLA 30 days</pre>
<p>שים לב מה לא נמחק. ההזמנות נשארות בשביל המס, כי זאת חובה חוקית, ורק הקשר לאדם מוסר. שים לב גם שאין שורה לגיבויים. אי אפשר לשכתב 35 ימים של גיבויים immutable בכל בקשה.</p>
<p>את זה פותר <strong>crypto-shredding</strong>. מצפינים את השדות הרגישים של כל משתמש עם <strong>data key משלו</strong>, והמפתח הזה עצמו עטוף במפתח master של KMS (שיטה שנקראת envelope encryption). הטבלאות נראות כך:</p>
<pre>-- per-user key table (keys wrapped by KMS)
user_keys(user_id PK, wrapped_dek BYTEA, destroyed_at)
-- sensitive columns stored encrypted with that DEK
users(id, email_enc BYTEA, phone_enc BYTEA,
      email_hash TEXT)   -- HMAC for lookups / uniqueness</pre>
<p>כדי למחוק את המשתמש, משמידים את המפתח. כל עותק, בכל גיבוי ובכל לוג immutable, הופך ל-ciphertext שאי אפשר לקרוא, ואף גיבוי לא שוכתב. העמודה <code>email_hash</code> נמצאת שם כי אי אפשר לחפש במיילים מוצפנים: בעזרת HMAC עדיין אפשר למצוא משתמש או לאכוף ייחודיות.</p>
<blockquote>💡 מהשטח: עשה pseudonymization ל-event streams כבר במקור. שים ב-events <code>subject_id</code> אקראי ויציב במקום מייל או טלפון, ושמור את המיפוי בשירות אחד. מחיקת המיפוי חותכת את הקשר לכל ה-lake.</blockquote>
<p>להצפנה היה כאן תפקיד מאוד מסוים. איזו הגנה מתאימה לאיזה איום?</p>`
      }
    },
    {
      h: { en: "Encrypted, tokenized, pseudonymous, anonymous", he: "מוצפן, tokenized, פסאודונימי, אנונימי" },
      body: {
        en: `<p>Encryption comes in three places. <strong>In transit</strong> means TLS 1.2+/1.3 everywhere and mTLS between services. <strong>At rest</strong> means disk/volume encryption (KMS), which protects against a stolen disk and <em>not</em> against an attacker with DB credentials. For that you need <strong>field-level</strong> encryption: the app encrypts columns such as an ID number or health data, so DBAs, backups and SQL-injection dumps see only ciphertext.</p>
<p>You can also replace the value, and these three terms are often confused:</p>
<ul>
<li><strong>Tokenization</strong> puts a random token in place of the value, which lives in a hardened vault. Stripe's card tokens keep you out of most PCI scope.</li>
<li><strong>Pseudonymization</strong> replaces identifiers with keyed hashes or IDs. Whoever holds the key or mapping can reverse it, so it's still personal data under GDPR.</li>
<li><strong>Anonymization</strong> is irreversible, and then GDPR no longer applies. It's much harder than it looks.</li>
</ul>
<p>How hard? Latanya Sweeney showed that <strong>ZIP code + birth date + gender</strong> uniquely identify ~87% of Americans. The "anonymous" Netflix Prize ratings were re-identified by joining them with IMDb reviews, and AOL's search logs exposed users by their queries. Two techniques help. <strong>k-anonymity</strong> makes every record look like at least k−1 others (age ranges, 3-digit ZIP), and <strong>differential privacy</strong> adds calibrated noise to aggregates, as Apple and the US Census do.</p>
<p>All of this fails if the value also sits in a log file. Here is a filter that cleans messages on their way out. Look at where it's attached:</p>
<pre># Redact PII before it reaches logs (Python logging filter)
import logging, re
EMAIL = re.compile(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+")
PHONE = re.compile(r"\\+?\\d[\\d -]{7,}\\d")
class Redact(logging.Filter):
    def filter(self, rec):
                msg = EMAIL.sub("[email]", rec.getMessage())
        rec.msg, rec.args = PHONE.sub("[phone]", msg), ()
        return True

logging.basicConfig(level=logging.INFO)
for h in logging.getLogger().handlers:   # on the handler: sees every logger
    h.addFilter(Redact())
logging.getLogger("orders").info("paid by %s, call %s", "dana@example.com", "+972 50 123 4567")</pre>
<p>The last line prints <code>paid by [email], call [phone]</code>. The filter sits on the <em>handler</em>, because a filter on the root logger skips records that come from other loggers. It also cleans the final message, after the arguments were inserted. It's a safety net, since a regex will always miss something.</p>
<blockquote>⚠️ Production tip: logs are the #1 PII leak: request bodies, headers with tokens, SQL with parameters, exception messages with emails. Log IDs and not values, allow-list the fields in structured logs, and keep logs for less time than the DB (e.g. 30 days).</blockquote>
<p>We now have the parts. What's left is to put them in before the system is built.</p>`,
        he: `<p>הצפנה קיימת בשלושה מקומות. <strong>בתעבורה</strong>: TLS 1.2 ומעלה בכל מקום, ו-mTLS בין שירותים. <strong>במנוחה</strong>: הצפנת דיסק או volume (KMS), שמגינה מפני דיסק גנוב ו<em>לא</em> מפני תוקף עם credentials של ה-DB. בשביל זה צריך הצפנה <strong>ברמת השדה</strong>: האפליקציה מצפינה עמודות כמו ת"ז או מידע רפואי, כך ש-DBAs, גיבויים ו-dumps של SQL injection רואים רק ciphertext.</p>
<p>אפשר גם להחליף את הערך, ואת שלושת המונחים האלה הרבה אנשים מבלבלים:</p>
<ul>
<li><strong>Tokenization</strong> שמה token אקראי במקום הערך, והערך האמיתי יושב ב-vault מוקשח. ה-tokens של Stripe לכרטיסים מוציאים אותך מרוב ה-scope של PCI.</li>
<li><strong>Pseudonymization</strong> מחליפה מזהים ב-hashes עם מפתח או ב-IDs. מי שמחזיק את המפתח או את המיפוי יכול להפוך את זה, ולכן זה עדיין מידע אישי לפי GDPR.</li>
<li><strong>Anonymization</strong> היא בלתי הפיכה, ואז GDPR כבר לא חל. היא הרבה יותר קשה ממה שנראה.</li>
</ul>
<p>כמה קשה? Latanya Sweeney הראתה ש<strong>מיקוד, תאריך לידה ומגדר</strong> ביחד מזהים באופן ייחודי בערך 87% מהאמריקאים. הדירוגים ה"אנונימיים" של Netflix Prize זוהו מחדש בחיבור לביקורות ב-IMDb, ולוגי החיפוש של AOL חשפו משתמשים לפי השאילתות שלהם. שתי טכניקות עוזרות. <strong>k-anonymity</strong> גורמת לכל רשומה להיראות כמו לפחות k−1 אחרות (טווחי גיל, מיקוד של 3 ספרות), ו-<strong>differential privacy</strong> מוסיפה רעש מכויל לאגרגציות, כמו שעושים ב-Apple ובמפקד האוכלוסין האמריקאי.</p>
<p>כל זה לא שווה הרבה אם הערך יושב גם בקובץ לוג. הנה filter שמנקה הודעות בדרך החוצה. הסתכל איפה הוא מחובר:</p>
<pre># Redact PII before it reaches logs (Python logging filter)
import logging, re
EMAIL = re.compile(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+")
PHONE = re.compile(r"\\+?\\d[\\d -]{7,}\\d")
class Redact(logging.Filter):
    def filter(self, rec):
                msg = EMAIL.sub("[email]", rec.getMessage())
        rec.msg, rec.args = PHONE.sub("[phone]", msg), ()
        return True

logging.basicConfig(level=logging.INFO)
for h in logging.getLogger().handlers:   # on the handler: sees every logger
    h.addFilter(Redact())
logging.getLogger("orders").info("paid by %s, call %s", "dana@example.com", "+972 50 123 4567")</pre>
<p>השורה האחרונה מדפיסה <code>paid by [email], call [phone]</code>. ה-filter יושב על ה-<em>handler</em>, כי filter על ה-root logger מדלג על רשומות שמגיעות מ-loggers אחרים. הוא גם מנקה את ההודעה הסופית, אחרי שהארגומנטים נכנסו אליה. זאת רשת ביטחון, כי regex תמיד יפספס משהו.</p>
<blockquote>⚠️ טיפ לפרודקשן: המקור מספר 1 לדליפת PII הוא לוגים: גוף של בקשות, headers עם tokens, פקודות SQL עם פרמטרים, הודעות exception עם מיילים. רשום בלוג IDs ולא ערכים, הגדר allow-list לשדות ב-structured logs, ושמור לוגים לזמן קצר יותר מה-DB (למשל 30 יום).</blockquote>
<p>יש לנו את כל החלקים. נשאר להכניס אותם לפני שהמערכת נבנית.</p>`
      }
    },
    {
      h: { en: "The checklist for the next design review", he: "הצ'קליסט ל-design review הבא" },
      body: {
        en: `<p>Privacy by design means asking these questions while the answers are still cheap. Go through them in order; the first four decide how much data you'll have to protect at all:</p>
<ol>
<li><strong>DPIA</strong> (Data Protection Impact Assessment) for anything sensitive, large-scale or new tech (face recognition, profiling, children).</li>
<li><strong>Minimize</strong>: do we need the birth date, or just "over 18"? Full address, or city?</li>
<li><strong>Inventory</strong>: tag every PII field, and block new PII columns in CI without a classification tag.</li>
<li><strong>Retention</strong> per data type, enforced by jobs (TTL indexes, partition drops, S3 lifecycle) and not by policy documents.</li>
<li><strong>Access</strong>: least privilege, just-in-time access to prod data, an <strong>audit log of who read which record</strong>, and alerts on bulk reads.</li>
<li><strong>Deletion and export APIs</strong>, tested end-to-end, including vendors and crypto-shredding for backups.</li>
<li><strong>Non-prod</strong> uses synthetic or masked data, never a raw production dump on a laptop.</li>
<li><strong>Vendors</strong>: DPA signed, list of sub-processors, region of processing, deletion on termination.</li>
<li><strong>Region pinning</strong>: EU users' data in EU regions if required; know your cross-border flows.</li>
<li><strong>Breach runbook</strong>: who decides, how to scope (audit logs!), the 72-hour clock, communication templates.</li>
</ol>
<blockquote>💡 Real world: most fines are not for sophisticated hacks. They're for keeping data too long, unsecured S3 buckets, missing consent and ignored access/erasure requests.</blockquote>
<p>With items 3 and 6 in place, the ticket about user 42 ends differently. The inventory lists every copy, the workflow collects an ack from each owner, the CRM is one of them, and the key is destroyed. You can then answer "what exactly did you delete?" with a list. Remember it as a rule: if you can't delete it, you shouldn't have stored it.</p>
<p>The backup side of this story is in <a href="#/lesson/pr-backups-strategy">backup strategy</a>. For logs that are useful without personal data in them, continue to <a href="#/lesson/obs-logs">logging</a>.</p>`,
        he: `<p>המשמעות של privacy by design היא לשאול את השאלות האלה כשהתשובות עוד זולות. עבור עליהן לפי הסדר. ארבע הראשונות קובעות על כמה מידע תצטרך להגן בכלל:</p>
<ol>
<li><strong>DPIA</strong> (הערכת השפעה על פרטיות) לכל דבר רגיש, בהיקף גדול או עם טכנולוגיה חדשה (זיהוי פנים, פרופיילינג, ילדים).</li>
<li><strong>מזעור</strong>: צריך תאריך לידה, או רק "מעל 18"? כתובת מלאה, או עיר?</li>
<li><strong>Inventory</strong>: תייג כל שדה PII, וחסום ב-CI עמודות PII חדשות בלי תגית סיווג.</li>
<li><strong>Retention</strong> לכל סוג מידע, שנאכף על ידי jobs (TTL indexes, הורדת partitions, S3 lifecycle) ולא על ידי מסמכי מדיניות.</li>
<li><strong>גישה</strong>: least privilege, גישת just-in-time ל-data של פרודקשן, <strong>audit log של מי קרא איזו רשומה</strong>, והתראות על קריאות המוניות.</li>
<li><strong>APIs למחיקה ולייצוא</strong>, שנבדקו מקצה לקצה, כולל ספקים ו-crypto-shredding לגיבויים.</li>
<li><strong>סביבות שאינן פרודקשן</strong> משתמשות ב-data סינתטי או ממוסך, ואף פעם לא ב-dump גולמי של פרודקשן על לפטופ.</li>
<li><strong>ספקים</strong>: DPA חתום, רשימת sub-processors, ה-region של העיבוד, מחיקה בסיום ההתקשרות.</li>
<li><strong>נעיצה ל-region</strong>: data של משתמשי EU ב-regions של EU אם זה נדרש. הכר את הזרימות שחוצות גבולות.</li>
<li><strong>Runbook לדליפה</strong>: מי מחליט, איך קובעים את ההיקף (audit logs!), שעון ה-72 שעות, תבניות תקשורת.</li>
</ol>
<blockquote>💡 מהשטח: רוב הקנסות לא ניתנים על פריצות מתוחכמות. הם ניתנים על שמירת מידע יותר מדי זמן, buckets לא מאובטחים ב-S3, חוסר הסכמה, והתעלמות מבקשות עיון ומחיקה.</blockquote>
<p>כשסעיפים 3 ו-6 קיימים, הטיקט על משתמש 42 נגמר אחרת. ה-inventory מפרט כל עותק, ה-workflow אוסף אישור מכל בעלים, ה-CRM הוא אחד מהם, והמפתח מושמד. על השאלה "מה בדיוק מחקתם?" אפשר לענות עם רשימה. זכור את זה ככלל: אם אי אפשר למחוק את זה, לא היה צריך לשמור את זה.</p>
<p>הצד של הגיבויים בסיפור הזה נמצא בשיעור על <a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבוי</a>. כדי לכתוב לוגים שימושיים בלי מידע אישי, המשך אל השיעור על <a href="#/lesson/obs-logs">לוגים</a>.</p>`
      }
    }
  ],
  diagram: `collect (minimize) -> classify/tag -> store (encrypt, tokenize, region)
     -> use (purpose-bound, least privilege, audit log)
     -> share (DPA vendors, pseudonymized events)
     -> retain (TTL, lifecycle) -> delete (erasure workflow + crypto-shred)

 user 42 data key (KMS-wrapped) --encrypts--> DB rows, lake files, backups
 destroy key  ==>  every copy everywhere = unreadable ciphertext`,
  handsOn: [
    { cmd: "grep -rEn '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}' /var/log/app/ | head", what: { en: "Hunt for email addresses leaking into your application logs.", he: "חיפוש כתובות מייל שדולפות ללוגים של האפליקציה." } },
    { cmd: "psql -c \"select table_name, column_name from information_schema.columns where column_name ~* '(email|phone|ssn|id_number|birth|address|ip)'\"", what: { en: "First pass of a data inventory: find columns that probably hold PII.", he: "מעבר ראשון של data inventory: למצוא עמודות שכנראה מחזיקות PII." } },
    { cmd: "aws kms schedule-key-deletion --key-id 1234abcd-12ab-34cd-56ef-1234567890ab--pending-window-in-days 7", what: { en: "Crypto-shredding with KMS (illustrative — at scale you destroy wrapped per-user DEKs in your own table, not one KMS key per user).", he: "Crypto-shredding עם KMS (להמחשה — בסקייל משמידים DEKs עטופים פר-משתמש בטבלה שלך, לא מפתח KMS לכל משתמש)." } },
    { cmd: "aws s3api get-public-access-block --bucket my-user-uploads", what: { en: "Verify public access is blocked on buckets holding personal data — the most common breach cause.", he: "וידוא שגישה ציבורית חסומה ב-buckets שמחזיקים מידע אישי — הגורם הנפוץ ביותר לדליפות." } }
  ],
  mnemonic: {
    en: "\"Collect less, know where, lock it, log access, let it die.\" And: if you can't delete it, you shouldn't have stored it.",
    he: "\"אוספים פחות, יודעים איפה, נועלים, רושמים גישה, נותנים לזה למות.\" וגם: אם אי אפשר למחוק את זה, לא היה צריך לשמור את זה."
  },
  pitfalls: [
    { en: "Logging full request bodies, headers or SQL parameters — PII and tokens end up in a log system with broad access and long retention.", he: "לעשות log ל-request bodies מלאים, headers או פרמטרים של SQL — PII ו-tokens נוחתים במערכת לוגים עם גישה רחבה ו-retention ארוך." },
    { en: "Calling hashed emails 'anonymous' — an unsalted SHA-256 of an email is reversible by hashing a list of known emails.", he: "לקרוא למיילים שעברו hash 'אנונימיים' — SHA-256 בלי salt של מייל הפיך פשוט על ידי hash לרשימת מיילים ידועים." },
    { en: "Implementing 'delete' only in the primary DB, forgetting search indexes, caches, the lake, vendors and backups.", he: "לממש 'מחיקה' רק ב-DB הראשי, ולשכוח search indexes, caches, ה-lake, ספקים וגיבויים." },
    { en: "Copying production data to dev/staging or laptops for debugging.", he: "להעתיק data של פרודקשן ל-dev/staging או ללפטופים בשביל דיבאג." }
  ],
  interview: [
    { q: { en: "How do you honor a GDPR erasure request when you have 35 days of immutable backups?", he: "איך מכבדים בקשת מחיקה לפי GDPR כשיש 35 יום של גיבויים immutable?" },
      a: { en: "Two accepted approaches. (1) Crypto-shredding: sensitive fields are encrypted with a per-user data key; destroying the key makes every backup copy unreadable for that user immediately. (2) Documented process: backups are kept out of active use, expire within the stated retention, and if a restore happens, the erasure log is replayed before the data goes live. In both cases the live systems, indexes, lake and vendors are erased via an event-driven workflow with tracking and an SLA.", he: "שתי גישות מקובלות. (1) Crypto-shredding: השדות הרגישים מוצפנים עם data key פר-משתמש; השמדת המפתח הופכת כל עותק בגיבוי לבלתי קריא עבור המשתמש הזה מיד. (2) תהליך מתועד: גיבויים לא בשימוש פעיל, פגים בתוך ה-retention המוצהר, ואם קורה שחזור — מריצים מחדש את ה-erasure log לפני שה-data עולה לאוויר. בשני המקרים המערכות החיות, האינדקסים, ה-lake והספקים נמחקים דרך workflow מונחה events עם מעקב ו-SLA." } },
    { q: { en: "Product wants to share 'anonymized' user data with a partner for analytics. What do you check?", he: "המוצר רוצה לשתף data 'אנונימי' של משתמשים עם שותף לאנליטיקה. מה אתה בודק?" },
      a: { en: "Whether it's truly anonymous or just pseudonymous: remove direct identifiers, then look at quasi-identifiers (ZIP, birth date, gender, rare attributes, precise location/time) that allow joins; apply k-anonymity/generalization or share only aggregates with differential privacy and minimum group sizes. Plus a legal basis and DPA, purpose limitation in the contract, DPIA if large-scale, and prefer giving the partner query access to aggregates over shipping row-level data.", he: "האם זה באמת אנונימי או רק פסאודונימי: מסירים מזהים ישירים, ואז בודקים quasi-identifiers (מיקוד, תאריך לידה, מגדר, תכונות נדירות, מיקום/זמן מדויקים) שמאפשרים joins; מפעילים k-anonymity/הכללה או משתפים רק אגרגציות עם differential privacy וגדלי קבוצה מינימליים. ובנוסף בסיס חוקי ו-DPA, הגבלת מטרה בחוזה, DPIA אם זה בהיקף גדול, ועדיף לתת לשותף גישת שאילתות לאגרגציות על פני שליחת data ברמת שורה." } }
  ],
  quiz: [
    { q: { en: "Under GDPR, is an IP address personal data?", he: "לפי GDPR, האם כתובת IP היא מידע אישי?" },
      options: [ { en: "Never", he: "אף פעם" }, { en: "Generally yes — it can identify a person when combined with other data", he: "בדרך כלל כן — היא יכולה לזהות אדם בשילוב עם מידע אחר" }, { en: "Only IPv6", he: "רק IPv6" }, { en: "Only if stored for more than a year", he: "רק אם נשמרת יותר משנה" } ],
      answer: 1, explain: { en: "Online identifiers like IPs and cookie IDs are listed as personal data when they relate to an identifiable person.", he: "מזהים מקוונים כמו IP ו-cookie IDs נחשבים מידע אישי כשהם מתייחסים לאדם שניתן לזהות." } },
    { q: { en: "What is crypto-shredding?", he: "מה זה crypto-shredding?" },
      options: [ { en: "Overwriting disks 7 times", he: "דריסת דיסקים 7 פעמים" }, { en: "Destroying the per-user encryption key so all copies of their data become unreadable", he: "השמדת מפתח ההצפנה פר-משתמש כך שכל העותקים של המידע שלו הופכים לבלתי קריאים" }, { en: "Compressing backups", he: "דחיסת גיבויים" }, { en: "Hashing passwords", he: "Hash לסיסמאות" } ],
      answer: 1, explain: { en: "It deletes logically everywhere at once — including immutable backups — by removing the ability to decrypt.", he: "זה מוחק לוגית בכל מקום בבת אחת — כולל גיבויים immutable — על ידי ביטול היכולת לפענח." } },
    { q: { en: "How long do you have to notify the regulator of a personal data breach under GDPR?", he: "כמה זמן יש להודיע לרגולטור על דליפת מידע אישי לפי GDPR?" },
      options: [ { en: "24 hours", he: "24 שעות" }, { en: "72 hours from becoming aware", he: "72 שעות מרגע הידיעה" }, { en: "30 days", he: "30 יום" }, { en: "Only if data was sold", he: "רק אם המידע נמכר" } ],
      answer: 1, explain: { en: "72 hours — which is why breach runbooks and audit logs must exist before the incident.", he: "72 שעות — ולכן runbooks לדליפה ו-audit logs חייבים להתקיים לפני האירוע." } },
    { q: { en: "Replacing emails with a keyed HMAC in your analytics events is…", he: "החלפת מיילים ב-HMAC עם מפתח ב-events של האנליטיקה היא…" },
      options: [ { en: "Anonymization — GDPR no longer applies", he: "אנונימיזציה — GDPR כבר לא חל" }, { en: "Pseudonymization — still personal data, but lower risk", he: "פסאודונימיזציה — עדיין מידע אישי, אבל בסיכון נמוך יותר" }, { en: "Encryption at rest", he: "הצפנה במנוחה" }, { en: "Tokenization by the card network", he: "Tokenization על ידי רשת הכרטיסים" } ],
      answer: 1, explain: { en: "Whoever holds the key can re-link it, so it remains personal data — a good safeguard, not an exemption.", he: "מי שמחזיק את המפתח יכול לקשר מחדש, אז זה נשאר מידע אישי — אמצעי הגנה טוב, לא פטור." } }
  ],
  related: ["pr-backups-strategy", "cloud-iam-security", "staff-zero-trust-secrets", "obs-logs", "pr-observability-plan", "pr-architect-questions"]
});

INFRA.glossary.push(
  { term: "Event loop (Node.js)", track: "principal", def: { en: "Node's single-threaded scheduler that runs callbacks; great for IO concurrency, blocked by CPU-heavy work.", he: "ה-scheduler החד-thread של Node שמריץ callbacks; מעולה למקביליות IO, נחסם על ידי עבודת CPU כבדה." }, lesson: "pr-platforms" },
  { term: "Virtual threads", track: "principal", def: { en: "Java 21 lightweight threads multiplexed onto OS threads, so blocking-style code scales to huge concurrency.", he: "Threads קלים ב-Java 21 שממופים על OS threads, כך שקוד בסגנון blocking מגיע למקביליות עצומה." }, lesson: "pr-platforms" },
  { term: "HDFS", track: "principal", def: { en: "Hadoop's distributed file system: 128 MB blocks replicated 3× across DataNodes, metadata in the NameNode.", he: "מערכת הקבצים המבוזרת של Hadoop: בלוקים של 128 MB משוכפלים פי 3 בין DataNodes, metadata ב-NameNode." }, lesson: "pr-big-data" },
  { term: "MapReduce", track: "principal", def: { en: "Batch model: map emits key/values, shuffle groups by key, reduce aggregates each key — every stage on disk.", he: "מודל batch: map פולט key/value, shuffle מקבץ לפי key, reduce מסכם כל key — כל שלב על דיסק." }, lesson: "pr-big-data" },
  { term: "Watermark", track: "principal", def: { en: "A stream processor's estimate that all events up to time T have arrived, allowing event-time windows to close.", he: "הערכה של מעבד stream שכל ה-events עד זמן T הגיעו, מה שמאפשר לסגור חלונות event-time." }, lesson: "pr-big-data" },
  { term: "Lakehouse", track: "principal", def: { en: "Data lake files (Parquet on object storage) plus a table format (Iceberg/Delta) giving ACID, time travel and schema evolution.", he: "קבצי data lake (Parquet על object storage) ועוד table format (Iceberg/Delta) שנותן ACID, time travel ו-schema evolution." }, lesson: "pr-big-data" },
  { term: "3-2-1-1-0", track: "principal", def: { en: "Backup rule: 3 copies, 2 media, 1 off-site, 1 immutable/offline, 0 errors in verified restores.", he: "כלל גיבוי: 3 עותקים, 2 מדיות, 1 מחוץ לאתר, 1 immutable/offline, 0 שגיאות בשחזורים מאומתים." }, lesson: "pr-backups-strategy" },
  { term: "Object Lock (WORM)", track: "principal", def: { en: "Storage setting that prevents deleting or overwriting objects until a retention date — the main ransomware defense for backups.", he: "הגדרת אחסון שמונעת מחיקה או דריסה של אובייקטים עד תאריך retention — ההגנה המרכזית של גיבויים מפני ransomware." }, lesson: "pr-backups-strategy" },
  { term: "Crypto-shredding", track: "principal", def: { en: "Erasing data by destroying the key that encrypts it, making every copy (including backups) unreadable.", he: "מחיקת מידע על ידי השמדת המפתח שמצפין אותו, כך שכל עותק (כולל גיבויים) הופך לבלתי קריא." }, lesson: "pr-privacy" },
  { term: "Pseudonymization", track: "principal", def: { en: "Replacing identifiers with tokens/keyed hashes; reversible with the key, so still personal data under GDPR.", he: "החלפת מזהים ב-tokens או hashes עם מפתח; הפיך עם המפתח, ולכן עדיין מידע אישי לפי GDPR." }, lesson: "pr-privacy" }
);
