/* Python and Go runtime lessons for backend-facing SREs: the Python request model (LB to handler, capacity math, queues),
   Python environment isolation (site-packages to containers), Go net/http internals, and the Go runtime inside containers. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const L = (id, text) => '<a href="#/lesson/' + id + '">' + text + '</a>';

/* ───────────────────────── 1. py-request-model ───────────────────────── */

const PY_ACCEPT = pre(String.raw`
# The master binds :8000, then forks. Every worker inherits the SAME listening fd
# and calls accept() on it: the kernel decides which worker gets the connection.
# The master never reads a byte of HTTP; it only forks, watches heartbeats, restarts.
$ ss -ltnp 'sport = :8000'
State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN 0      2048         0.0.0.0:8000      0.0.0.0:*    users:(("gunicorn",pid=9,fd=5),("gunicorn",pid=8,fd=5),("gunicorn",pid=7,fd=5))
#      ^ Recv-Q on a LISTEN socket = connections waiting for a worker to accept() right now
#             ^ Send-Q = the backlog (gunicorn --backlog, default 2048, capped by net.core.somaxconn)

$ nstat -az TcpExtListenOverflows TcpExtListenDrops
TcpExtListenOverflows           0                  0.0
TcpExtListenDrops               0                  0.0
# growing numbers = the accept queue was full and the kernel dropped SYNs (clients see slow connects)`);

const PY_GIL = pre(String.raw`
>>> import sys; sys.getswitchinterval()
0.005        # a thread that holds the GIL is asked to drop it every 5 ms

# gthread worker, 8 threads. One request spends 300 ms in json.dumps() (pure CPU).
# The other 7 threads only run in 5 ms slices between its slices:
# their 20 ms DB-bound requests now take 40-80 ms.  Threads help I/O, not CPU.

# uvicorn worker, 150 requests in flight on ONE event loop:
@app.get("/orders/{oid}")
async def get_order(oid: int):
    r = requests.get(f"{INVENTORY}/stock/{oid}", timeout=2)   # BLOCKING call inside async def
    ...
# For up to 2 s nothing else on this loop runs: 149 other requests, /healthz, everything.
# Fix: httpx.AsyncClient + await, or declare the endpoint "def" (runs in the threadpool,
# 40 threads by default), or await asyncio.to_thread(blocking_fn).

# Find it: asyncio debug mode logs every step that held the loop > 100 ms
$ PYTHONASYNCIODEBUG=1 uvicorn app:app
WARNING asyncio: Executing <Task pending name='Task-312' coro=<get_order()> ...> took 2.004 seconds`);

const PY_TIMEOUTS = `<table>
<tr><th>Layer</th><th>Setting</th><th>Typical</th><th>Rule</th></tr>
<tr><td>Client / caller</td><td>request timeout</td><td>30 s</td><td>outermost, longest</td></tr>
<tr><td>LB / ingress</td><td>idle timeout (ALB default 60 s)</td><td>60 s</td><td>the app must keep idle connections open longer</td></tr>
<tr><td>App server</td><td><code>--keep-alive</code> (gunicorn, default 2 s) / <code>--timeout-keep-alive</code> (uvicorn, default 5 s)</td><td>65-75 s</td><td>longer than the LB idle timeout, or random 502s</td></tr>
<tr><td>gunicorn</td><td><code>--timeout</code> (default 30 s)</td><td>30 s</td><td>a heartbeat: kills a <em>silent</em> worker</td></tr>
<tr><td>Your code</td><td>per-request budget</td><td>10-25 s</td><td>shorter than the LB and the caller</td></tr>
<tr><td>DB / downstream</td><td><code>statement_timeout</code>, HTTP client timeouts</td><td>2-5 s</td><td>innermost, shortest</td></tr>
</table>`;

const PY_TIMEOUTS_HE = `<table>
<tr><th>שכבה</th><th>הגדרה</th><th>ערך נפוץ</th><th>הכלל</th></tr>
<tr><td>הלקוח שקורא לך</td><td>request timeout</td><td>30 s</td><td>הכי חיצוני, הכי ארוך</td></tr>
<tr><td>ה-LB או ה-ingress</td><td>idle timeout (ב-ALB ברירת המחדל 60 s)</td><td>60 s</td><td>האפליקציה צריכה להחזיק חיבור פנוי יותר זמן ממנו</td></tr>
<tr><td>שרת האפליקציה</td><td><code>--keep-alive</code> (ב-gunicorn ברירת מחדל 2 s) או <code>--timeout-keep-alive</code> (ב-uvicorn ברירת מחדל 5 s)</td><td>65-75 s</td><td>ארוך מה-idle timeout של ה-LB, אחרת 502 אקראיים</td></tr>
<tr><td>gunicorn</td><td><code>--timeout</code> (ברירת מחדל 30 s)</td><td>30 s</td><td>זה heartbeat: הורג worker <em>שותק</em></td></tr>
<tr><td>הקוד שלך</td><td>תקציב לכל בקשה</td><td>10-25 s</td><td>קצר מה-LB ומהלקוח</td></tr>
<tr><td>ה-DB ושירותים שמתחת</td><td><code>statement_timeout</code> ו-timeouts של HTTP client</td><td>2-5 s</td><td>הכי פנימי, הכי קצר</td></tr>
</table>`;

const PY_LITTLE = pre(String.raw`
Little's law:   L = λ × W      (in flight = arrival rate × time in system)

Peak 200 rps, mean latency 0.15 s      -> L = 200 × 0.15 = 30 requests in flight
Bursts + p99 of 0.6 s: plan ~2x         -> 60 slots across the fleet

Slots (concurrent requests) per pod:
  gunicorn -k sync -w 3                 =   3   -> 20 pods
  gunicorn -k gthread -w 2 --threads 8  =  16   ->  4 pods
  uvicorn (1 proc, async all the way)   = 100s  -> slots are not the limit, CPU is

CPU check (the other limit):
  each request burns 25 ms of CPU       -> 200 × 0.025 = 5 CPUs busy
  target 70% utilisation                -> 5 / 0.7 ≈ 7.2 CPUs  -> 8 pods × 1 CPU limit

Answer = the larger of the two: 8 pods × (gthread -w 2 --threads 8) = 128 slots, 8 CPUs.
DB check: 8 pods × 2 workers × 8 threads = up to 128 DB connections -> pool or PgBouncer.`);

const PY_QUEUE = pre(String.raw`
# 1. The proxy stamps the moment it received the request (nginx syntax):
proxy_set_header X-Request-Start "t=$msec";        # t=1766300000.123

# 2. A tiny WSGI middleware turns the stamp into "queue time"
import time
from prometheus_client import Histogram
QUEUE = Histogram("http_queue_seconds", "proxy -> handler wait",
                  buckets=(.005, .01, .025, .05, .1, .25, .5, 1, 2.5))

class QueueTime:
    def __init__(self, app): self.app = app
    def __call__(self, environ, start_response):
        raw = environ.get("HTTP_X_REQUEST_START", "")
        if raw.startswith("t="):
            QUEUE.observe(max(0.0, time.time() - float(raw[2:])))
        return self.app(environ, start_response)

app.wsgi_app = QueueTime(app.wsgi_app)              # Flask

# 3. gunicorn's own metrics (to statsd_exporter -> Prometheus)
$ gunicorn app:app -k gthread -w 2 --threads 8 --statsd-host=localhost:9125 --statsd-prefix=orders
#   orders.gunicorn.requests          request rate
#   orders.gunicorn.request.duration  ms, measured INSIDE the worker: excludes the queue
#   orders.gunicorn.workers           live workers`);

INFRA.lessons.push({
  id: "py-request-model", track: "python", order: 13, icon: "🚦", level: 3, minutes: 19,
  tags: ["python", "performance", "load-balancing", "concurrency", "kubernetes"],
  title: b("How a Python Service Handles a Request: From the LB to Your Handler", "איך שירות Python מטפל בבקשה: מה-LB ועד ה-handler שלך"),
  tldr: b("A request waits in up to five queues before your code runs: the LB, the kernel accept queue, the worker (process, thread or event loop), the GIL and the DB pool. Capacity is slots × pods, sized with Little's law (200 rps × 0.15 s = 30 in flight) and checked against the CPU limit. Measure queue time separately, because gunicorn's request duration starts only after the wait.",
          "בקשה מחכה בעד חמישה תורים לפני שהקוד שלך רץ: ה-LB, תור ה-accept של ה-kernel, ה-worker (תהליך, thread או event loop), ה-GIL וה-pool של ה-DB. הקיבולת היא מספר המקומות כפול מספר ה-Pod-ים. מחשבים אותה עם Little's law (200 rps × 0.15 s = 30 בקשות בטיפול) ובודקים אותה מול ה-CPU limit. את זמן ההמתנה בתור מודדים בנפרד, כי ה-request duration של gunicorn מתחיל רק אחרי ההמתנה."),
  analogy: b("A restaurant on a Friday night. The host at the door (the LB) seats you in the waiting area (the accept queue). Each waiter (a worker) takes one table at a time, or, if he is a gthread waiter, juggles eight tables but there is only one pen to write orders (the GIL). The async waiter takes a hundred orders because he never stands at the kitchen waiting, unless one table makes him peel potatoes himself (a blocking call), and then the whole section starves. The kitchen's stopwatch (gunicorn's duration) starts when the order reaches the kitchen, not when you sat down.",
             "מסעדה ביום שישי בערב. המארחת בכניסה (ה-LB) מושיבה אותך באזור ההמתנה (תור ה-accept). כל מלצר (worker) מטפל בשולחן אחד בכל פעם. מלצר מסוג gthread מלהטט בין שמונה שולחנות, אבל יש רק עט אחד לרשום הזמנות (ה-GIL). המלצר ה-async לוקח מאה הזמנות, כי הוא אף פעם לא עומד ומחכה ליד המטבח. אלא אם שולחן אחד גורם לו לקלף תפוחי אדמה בעצמו (קריאה חוסמת), ואז כל האזור שלו מורעב. שעון העצר של המטבח (ה-duration של gunicorn) מתחיל כשההזמנה מגיעה למטבח, לא כשהתיישבת."),
  sections: [
    sec("The path of one request, hop by hop", "המסלול של בקשה אחת, תחנה אחרי תחנה",
      `<p>Follow one <code>GET /orders/42</code> into a Flask or FastAPI Pod:</p>
<ol>
<li><strong>LB / ingress</strong> picks a Pod IP and reuses (or opens) a TCP connection to it.</li>
<li><strong>The kernel</strong> completes the handshake and puts the connection in the listening socket's <strong>accept queue</strong> (the backlog).</li>
<li><strong>A gunicorn worker</strong> calls <code>accept()</code> and takes it. The master is not a proxy: it forks workers that share the listening socket, watches their heartbeats and replaces dead ones.</li>
<li><strong>The worker's concurrency unit</strong> runs it: the process itself (sync), a thread from its pool (gthread), or a task on its event loop (uvicorn).</li>
<li><strong>The app callable</strong>: <code>app(environ, start_response)</code> for WSGI, <code>await app(scope, receive, send)</code> for ASGI. Then middleware, the router, and your handler, which waits on the DB pool and HTTP clients.</li>
</ol>
${PY_ACCEPT}
<p>The server zoo (WSGI vs ASGI, gunicorn vs uvicorn vs granian) is in ${L("python-web-frameworks", "Flask vs FastAPI vs Django")}; worker counts, <code>--preload</code> and shutdown are in ${L("py-production-services", "Python services in production")}. This lesson is the request's point of view: where it waits and how much fits.</p>`,
      `<p>בוא נעקוב אחרי בקשת <code>GET /orders/42</code> אחת שנכנסת ל-Pod של Flask או FastAPI:</p>
<ol>
<li><strong>ה-LB או ה-ingress</strong> בוחר IP של Pod ומשתמש שוב בחיבור TCP אליו, או פותח חדש.</li>
<li><strong>ה-kernel</strong> משלים את ה-handshake ומכניס את החיבור ל-<strong>accept queue</strong> של ה-socket המאזין (ה-backlog).</li>
<li><strong>worker של gunicorn</strong> קורא ל-<code>accept()</code> ולוקח את החיבור. ה-master הוא לא proxy: הוא עושה fork ל-workers שחולקים את ה-socket המאזין, עוקב אחרי ה-heartbeat שלהם ומחליף את מי שמת.</li>
<li><strong>יחידת המקביליות של ה-worker</strong> מריצה את הבקשה: התהליך עצמו (sync), thread מתוך ה-pool שלו (gthread), או task על ה-event loop (uvicorn).</li>
<li><strong>ה-callable של האפליקציה</strong>: ב-WSGI זה <code>app(environ, start_response)</code> וב-ASGI זה <code>await app(scope, receive, send)</code>. אחריו ה-middleware, ה-router וה-handler שלך, שמחכה ל-pool של ה-DB ול-HTTP clients.</li>
</ol>
${PY_ACCEPT}
<p>גן החיות של השרתים (WSGI מול ASGI, gunicorn מול uvicorn מול granian) נמצא ב-${L("python-web-frameworks", "Flask מול FastAPI מול Django")}. מספר ה-workers, <code>--preload</code> וכיבוי מסודר נמצאים ב-${L("py-production-services", "שירותי Python בפרודקשן")}. השיעור הזה מסתכל מנקודת המבט של הבקשה: איפה היא מחכה וכמה בקשות נכנסות.</p>`),

    sec("Worker models: what one worker can hold", "מודלים של workers: כמה worker אחד מחזיק",
      `<table>
<tr><th>Stack</th><th>Unit of concurrency</th><th>In flight per process</th><th>One slow or blocking call</th><th>Fits</th></tr>
<tr><td>Flask + gunicorn <code>sync</code></td><td>the process</td><td>1</td><td>blocks only that worker</td><td>CPU-light apps behind a buffering proxy</td></tr>
<tr><td>Flask/Django + <code>gthread</code></td><td>OS thread</td><td><code>--threads</code> (e.g. 8)</td><td>holds one thread; CPU work competes for the GIL</td><td>sync code that mostly waits on DB/HTTP</td></tr>
<tr><td>FastAPI + uvicorn (or <code>uvicorn_worker.UvicornWorker</code>)</td><td>asyncio task</td><td>hundreds (cap with <code>--limit-concurrency</code>)</td><td>in <code>async def</code>: freezes every task on the loop. In <code>def</code>: takes one of 40 threadpool slots</td><td>async I/O, streaming, WebSockets</td></tr>
<tr><td>Django under ASGI (uvicorn, daphne, granian)</td><td>task; sync views run in a thread via <code>sync_to_async</code></td><td>many for async views</td><td>sync views and sync middleware pay a thread hop (about 1 ms per Django's docs)</td><td>Django that needs async views or WebSockets</td></tr>
</table>
<ul>
<li><strong>sync</strong> ignores <code>--keep-alive</code> (it does not support persistent connections), and a slow client holds the whole worker while it trickles the body. gunicorn's docs say to put a buffering proxy (nginx) in front of sync workers.</li>
<li><strong>gthread</strong>: the worker accepts up to <code>--worker-connections</code> (default 1000) connections and queues them for its threads. That queue is inside the process and invisible from outside.</li>
<li>Recent gunicorn releases also ship a native <code>-k asgi</code> worker; most production FastAPI still runs uvicorn directly or through the uvicorn worker class.</li>
</ul>`,
      `<table>
<tr><th>Stack</th><th>יחידת מקביליות</th><th>בקשות בטיפול לכל תהליך</th><th>קריאה איטית או חוסמת אחת</th><th>מתאים ל</th></tr>
<tr><td>Flask + gunicorn <code>sync</code></td><td>התהליך</td><td>1</td><td>חוסמת רק את ה-worker הזה</td><td>אפליקציות עם מעט CPU מאחורי proxy שעושה buffering</td></tr>
<tr><td>Flask/Django + <code>gthread</code></td><td>thread של מערכת ההפעלה</td><td><code>--threads</code> (למשל 8)</td><td>תופסת thread אחד; עבודת CPU מתחרה על ה-GIL</td><td>קוד sync שרוב הזמן מחכה ל-DB או ל-HTTP</td></tr>
<tr><td>FastAPI + uvicorn (או <code>uvicorn_worker.UvicornWorker</code>)</td><td>task של asyncio</td><td>מאות (מגבילים עם <code>--limit-concurrency</code>)</td><td>בתוך <code>async def</code> היא מקפיאה כל task על ה-loop. בתוך <code>def</code> היא תופסת אחד מ-40 המקומות של ה-threadpool</td><td>I/O אסינכרוני, streaming ו-WebSockets</td></tr>
<tr><td>Django תחת ASGI (uvicorn, daphne, granian)</td><td>task; views מסוג sync רצים ב-thread דרך <code>sync_to_async</code></td><td>הרבה, ל-views אסינכרוניים</td><td>views ו-middleware מסוג sync משלמים על מעבר thread (בערך 1 ms לפי התיעוד של Django)</td><td>Django שצריך views אסינכרוניים או WebSockets</td></tr>
</table>
<ul>
<li><strong>sync</strong> מתעלם מ-<code>--keep-alive</code> כי הוא לא תומך בחיבורים קבועים. לקוח איטי תופס את כל ה-worker בזמן שהוא שולח את ה-body לאט. התיעוד של gunicorn אומר לשים proxy שעושה buffering (nginx) לפני workers מסוג sync.</li>
<li><strong>gthread</strong>: ה-worker מקבל עד <code>--worker-connections</code> חיבורים (ברירת מחדל 1000) ומכניס אותם לתור של ה-threads שלו. התור הזה נמצא בתוך התהליך, ואי אפשר לראות אותו מבחוץ.</li>
<li>גרסאות חדשות של gunicorn כוללות גם worker מובנה מסוג <code>-k asgi</code>. רוב ה-FastAPI בפרודקשן עדיין רץ על uvicorn ישירות או דרך ה-worker class של uvicorn.</li>
</ul>`),

    sec("The GIL and the one blocking call", "ה-GIL והקריאה החוסמת האחת",
      `<p>Two different failure shapes, one for each concurrency model:</p>
${PY_GIL}
<ul>
<li><strong>Threads (gthread, FastAPI <code>def</code>)</strong>: only one thread runs Python bytecode at a time. I/O waits release the GIL, so 8 threads waiting on Postgres are fine. One CPU-heavy request slows its neighbours in the same process. The free-threaded build (3.13t/3.14t) removes this, with caveats: see ${L("py-gil-free-threading", "the GIL lesson")}.</li>
<li><strong>Event loop (uvicorn)</strong>: cooperative. Every <code>await</code> is a chance for other tasks to run; code without <code>await</code> (a sync library, a big <code>json.loads</code>, a regex on 5 MB) runs alone. If <code>/healthz</code> is served by the same loop, the liveness probe fails too and kubelet restarts a Pod that was only busy. More in ${L("py-asyncio-deep", "asyncio in depth")}.</li>
</ul>`,
      `<p>שתי צורות כשל שונות, אחת לכל מודל מקביליות:</p>
${PY_GIL}
<ul>
<li><strong>Threads (gthread, או <code>def</code> ב-FastAPI)</strong>: רק thread אחד מריץ bytecode של Python בכל רגע. המתנה ל-I/O משחררת את ה-GIL, לכן 8 threads שמחכים ל-Postgres זה בסדר. בקשה אחת כבדת CPU מאטה את השכנות שלה באותו תהליך. ה-build שרץ בלי GIL (3.13t ו-3.14t) מבטל את זה, עם הסתייגויות: ראה ${L("py-gil-free-threading", "השיעור על ה-GIL")}.</li>
<li><strong>Event loop (uvicorn)</strong>: מקביליות שיתופית. כל <code>await</code> הוא הזדמנות ל-tasks אחרים לרוץ. קוד בלי <code>await</code> (ספרייה סינכרונית, <code>json.loads</code> גדול, regex על 5 MB) רץ לבד. אם גם <code>/healthz</code> מוגש מאותו loop, גם ה-liveness probe נכשל, וה-kubelet מפעיל מחדש Pod שהיה רק עסוק. עוד ב-${L("py-asyncio-deep", "asyncio לעומק")}.</li>
</ul>`),

    sec("Connections and the timeout chain", "חיבורים ושרשרת ה-timeouts",
      `${PY_TIMEOUTS}
<p>Two rules that point in opposite directions:</p>
<ul>
<li><strong>Request timeouts shrink as you go inward.</strong> If the DB may take 60 s but the LB gives up at 30 s, the worker keeps working for a client that already got a 504, and retries pile on top.</li>
<li><strong>Idle keep-alive grows as you go inward.</strong> The server side of a connection must outlive the client side. If uvicorn closes an idle connection at 5 s while the ALB keeps it for 60 s, the ALB sometimes sends a request into a socket that is closing and returns a 502 that never reaches your logs.</li>
<li><code>--backlog</code> (2048) is a buffer, not capacity. A deep accept queue only hides overload as latency; if you are often above a few dozen, add slots or Pods.</li>
</ul>`,
      `${PY_TIMEOUTS_HE}
<p>שני כללים שמצביעים לכיוונים הפוכים:</p>
<ul>
<li><strong>timeout של בקשה מתקצר ככל שנכנסים פנימה.</strong> אם ה-DB יכול לקחת 60 s אבל ה-LB מוותר אחרי 30 s, ה-worker ממשיך לעבוד בשביל לקוח שכבר קיבל 504, ו-retries נערמים מעל.</li>
<li><strong>keep-alive של חיבור פנוי מתארך ככל שנכנסים פנימה.</strong> הצד של השרת בחיבור צריך לחיות יותר מהצד של הלקוח. אם uvicorn סוגר חיבור פנוי אחרי 5 s וה-ALB מחזיק אותו 60 s, לפעמים ה-ALB שולח בקשה לתוך socket שבדיוק נסגר ומחזיר 502 שלא מגיע ללוגים שלך.</li>
<li>הערך <code>--backlog</code> (2048) הוא buffer, לא קיבולת. תור accept עמוק רק מסתיר עומס יתר בתור latency. אם אתה נמצא שם הרבה מעל כמה עשרות, תוסיף מקומות או Pod-ים.</li>
</ul>`),

    sec("Capacity math: Little's law and the CPU limit", "חשבון קיבולת: Little's law וה-CPU limit",
      `<p>Two independent limits; the fleet must satisfy both.</p>
${PY_LITTLE}
<ul>
<li><strong>Slots</strong> = processes × threads (or × in-flight tasks). Little's law tells you how many you need on average; plan for bursts and the latency tail, not the mean.</li>
<li><strong>CPU</strong> = rps × CPU-seconds per request. Measure it under load (<code>container_cpu_usage_seconds_total</code> divided by request rate). Under a CPU limit, more threads than cores do not add throughput: they add CFS throttling and p99 (see ${L("runtime-threads-in-containers", "threads inside containers")}).</li>
<li>For a 1-CPU Pod: I/O-bound sync code → <code>-k gthread -w 2 --threads 8</code>; CPU-ish code → 1-2 sync workers; async → one uvicorn process. Scale with replicas, and let HPA watch CPU <em>and</em> queue time.</li>
</ul>`,
      `<p>שתי מגבלות שאינן תלויות זו בזו, וה-fleet צריך לעמוד בשתיהן.</p>
${PY_LITTLE}
<ul>
<li><strong>מקומות (slots)</strong> = תהליכים × threads (או × tasks בטיפול). החוק של Little אומר כמה צריך בממוצע. תתכנן לפי bursts ולפי הזנב של ה-latency, לא לפי הממוצע.</li>
<li><strong>CPU</strong> = rps × שניות CPU לבקשה. מודדים את זה תחת עומס: <code>container_cpu_usage_seconds_total</code> חלקי קצב הבקשות. תחת CPU limit, יותר threads מ-cores לא מוסיפים throughput. הם מוסיפים CFS throttling ו-p99 גרוע (ראה ${L("runtime-threads-in-containers", "threads בתוך קונטיינרים")}).</li>
<li>ל-Pod עם 1 CPU: קוד sync שמחכה ל-I/O מקבל <code>-k gthread -w 2 --threads 8</code>. קוד כבד CPU מקבל 1-2 workers מסוג sync. קוד async מקבל תהליך uvicorn אחד. מגדילים עם replicas, ונותנים ל-HPA להסתכל על CPU <em>וגם</em> על זמן ההמתנה בתור.</li>
</ul>`),

    sec("Where requests queue, and how to see it", "איפה בקשות מחכות בתור, ואיך רואים את זה",
      `<p>Each hop has its own queue: the LB, the kernel accept queue (<code>ss</code> Recv-Q), gthread's internal connection queue, the event loop's ready queue, and the DB pool (SQLAlchemy waits up to <code>pool_timeout</code>, 30 s by default). Latency that your handler timer does not see lives in one of them.</p>
${PY_QUEUE}
<ul>
<li>Queue time = proxy stamp → handler start. Rising queue time with flat handler time means "not enough slots", not "slow code".</li>
<li>Stamp and read on hosts with synced clocks (NTP). A sidecar proxy in the same Pod is the cleanest source.</li>
<li>To see what busy workers are doing right now: <code>py-spy dump --pid &lt;worker pid&gt;</code> prints every thread's stack without stopping it.</li>
</ul>`,
      `<p>לכל תחנה יש תור משלה: ה-LB, תור ה-accept של ה-kernel (ה-Recv-Q ב-<code>ss</code>), תור החיבורים הפנימי של gthread, תור ה-ready של ה-event loop, וה-pool של ה-DB (ב-SQLAlchemy מחכים עד <code>pool_timeout</code>, ברירת מחדל 30 s). latency שהטיימר של ה-handler לא רואה נמצא באחד מהם.</p>
${PY_QUEUE}
<ul>
<li>זמן בתור = מהחותמת של ה-proxy ועד תחילת ה-handler. אם הזמן בתור עולה וזמן ה-handler שטוח, הבעיה היא "אין מספיק מקומות", לא "קוד איטי".</li>
<li>החותמת והקריאה צריכות לקרות על מכונות עם שעונים מסונכרנים (NTP). proxy מסוג sidecar באותו Pod הוא המקור הכי נקי.</li>
<li>כדי לראות מה workers עסוקים עושים עכשיו: <code>py-spy dump --pid &lt;worker pid&gt;</code> מדפיס את ה-stack של כל thread בלי לעצור אותו.</li>
</ul>`)
  ],
  diagram: `client -> LB / ingress (idle 60s) -> Service -> Pod :8000
  -> kernel accept queue (backlog 2048)      ss -ltn: Recv-Q
  -> gunicorn worker calls accept()          master only forks + watches
       sync:    1 request at a time
       gthread: N threads, shared GIL, internal conn queue
       uvicorn: 1 event loop, many tasks
  -> app(environ, start_response) | await app(scope, receive, send)
  -> middleware -> router -> handler -> DB pool / HTTP clients`,
  handsOn: [
    { cmd: "ss -ltn 'sport = :8000'; nstat -az TcpExtListenOverflows", what: b("Inside the Pod (or on the node, in its network namespace): how many connections wait to be accepted, the backlog size, and whether the kernel has dropped any.", "בתוך ה-Pod (או על ה-node, בתוך ה-network namespace שלו): כמה חיבורים מחכים ל-accept, מה גודל ה-backlog, והאם ה-kernel כבר זרק חיבורים.") },
    { cmd: "gunicorn app:app -k gthread -w 2 --threads 8 --keep-alive 75 --access-logfile - --access-logformat '%(h)s \"%(r)s\" %(s)s %(L)s' & hey -z 30s -c 50 http://localhost:8000/orders/42", what: b("16 slots, 50 concurrent clients: watch the client's p50 rise while %(L)s (request time inside the worker) stays flat. That gap is queueing.", "16 מקומות ו-50 לקוחות במקביל: תראה איך ה-p50 אצל הלקוח עולה בזמן שה-%(L)s (זמן הבקשה בתוך ה-worker) נשאר שטוח. הפער הזה הוא ההמתנה בתור.") },
    { cmd: "py-spy dump --pid $(pgrep -f 'gunicorn' | tail -1)", what: b("Print the live stack of every thread in one worker: are they all in psycopg waiting for the DB, or one in json.dumps holding the GIL?", "להדפיס את ה-stack החי של כל thread ב-worker אחד: כולם מחכים ל-DB בתוך psycopg, או שאחד נמצא בתוך json.dumps ומחזיק את ה-GIL?") }
  ],
  mnemonic: b("LB → backlog → worker → thread/loop → handler → pool: every arrow is a queue. Slots from Little, cores from the limit, take the bigger.",
              "LB ← backlog ← worker ← thread או loop ← handler ← pool: כל חץ הוא תור. מספר המקומות מ-Little, ה-cores מה-limit, ולוקחים את הגדול מביניהם."),
  pitfalls: [
    b("Treating gunicorn <code>--timeout</code> as a request timeout. It is a heartbeat; in gthread and async workers the heartbeat keeps beating while a request hangs, so you still need DB and HTTP client timeouts.", "להתייחס ל-<code>--timeout</code> של gunicorn כאל timeout של בקשה. זה heartbeat. ב-workers מסוג gthread ו-async ה-heartbeat ממשיך לפעום בזמן שבקשה תקועה, ולכן עדיין צריך timeouts ל-DB ול-HTTP clients."),
    b("A sync library (<code>requests</code>, <code>boto3</code>, a sync DB driver) inside <code>async def</code>: one slow call freezes every request on that loop and the health probe with them.", "ספרייה סינכרונית (<code>requests</code>, <code>boto3</code>, driver סינכרוני ל-DB) בתוך <code>async def</code>: קריאה איטית אחת מקפיאה כל בקשה על ה-loop, ואת ה-health probe יחד איתן."),
    b("Autoscaling and alerting only on handler duration and CPU. Queue time grows first; with too few slots, CPU can sit at 40% while users wait seconds.", "להגדיר autoscaling והתראות רק לפי זמן ה-handler ולפי CPU. הזמן בתור עולה ראשון. כשאין מספיק מקומות, ה-CPU יכול לעמוד על 40% בזמן שמשתמשים מחכים שניות."),
    b("Adding threads to fix latency without the DB budget: Pods × workers × threads can exceed Postgres <code>max_connections</code> (often 100) at the next scale-up.", "להוסיף threads כדי לתקן latency בלי לחשב את תקציב ה-DB: מספר ה-Pod-ים × workers × threads יכול לעבור את <code>max_connections</code> של Postgres (לרוב 100) ב-scale-up הבא.")
  ],
  interview: [
    { q: b("Client p99 doubled, CPU is 40%, and the app's own request-duration metric did not move. Where do you look?", "ה-p99 אצל הלקוחות הוכפל, ה-CPU על 40%, ומדד זמן הבקשה של האפליקציה עצמה לא זז. איפה אתה מחפש?"),
      a: b("Before the handler: the time is spent queueing. I check the accept queue (<code>ss -ltn</code> Recv-Q, ListenOverflows), queue time from an <code>X-Request-Start</code> stamp, and whether every thread or slot is busy (py-spy dump). Usually traffic grew or a downstream got slower, so in-flight = rps × latency went above the slots. Fix: more slots per Pod if CPU allows, or more replicas, and add queue time to the HPA and the alerts.",
           "לפני ה-handler: הזמן הולך על המתנה בתור. אני בודק את תור ה-accept (ה-Recv-Q ב-<code>ss -ltn</code> ו-ListenOverflows), את הזמן בתור לפי חותמת <code>X-Request-Start</code>, והאם כל ה-threads או המקומות תפוסים (py-spy dump). בדרך כלל התעבורה גדלה או ששירות שמתחת נהיה איטי, ואז מספר הבקשות בטיפול (rps × latency) עבר את מספר המקומות. התיקון: יותר מקומות לכל Pod אם ה-CPU מרשה, או יותר replicas. ומוסיפים את הזמן בתור ל-HPA ולהתראות.") },
    { q: b("Size a Flask service: 300 rps at peak, 120 ms mean latency, 30 ms of CPU per request, 2-CPU Pods.", "תקבע גודל לשירות Flask: 300 rps בשיא, latency ממוצע של 120 ms, 30 ms של CPU לבקשה, ו-Pod-ים של 2 CPU."),
      a: b("Little: 300 × 0.12 = 36 in flight; with bursts I plan ~72 slots. CPU: 300 × 0.03 = 9 CPUs busy, 9 / 0.7 ≈ 13 CPUs, so 7 Pods of 2 CPUs. Per Pod gthread with 3 workers × 4 threads = 12 slots, 84 total, above 72. DB: 7 × 3 × 4 = 84 connections at most, so check max_connections or add PgBouncer. Then load-test and adjust.",
           "לפי Little: 300 × 0.12 = 36 בקשות בטיפול, ועם bursts אני מתכנן בערך 72 מקומות. CPU: 300 × 0.03 = 9 CPUs עסוקים, 9 / 0.7 ≈ 13 CPUs, כלומר 7 Pod-ים של 2 CPU. בכל Pod שם gthread עם 3 workers × 4 threads = 12 מקומות, 84 בסך הכול, מעל 72. ה-DB: לכל היותר 7 × 3 × 4 = 84 חיבורים, אז בודקים את max_connections או מוסיפים PgBouncer. אחר כך load test ומכיילים.") },
    { q: b("A FastAPI endpoint is <code>async def</code> and calls <code>requests.get</code>. What happens under load, and what are the fixes?", "endpoint ב-FastAPI מוגדר <code>async def</code> וקורא ל-<code>requests.get</code>. מה קורה תחת עומס, ומה התיקונים?"),
      a: b("The call blocks the event loop thread, so every other task in that process, including health checks, waits for it. Throughput falls to one request per call duration per process and probes can fail. Fixes: use an async client (httpx.AsyncClient) and await it; or make the endpoint plain <code>def</code> so FastAPI runs it in the threadpool (40 threads by default); or wrap the call in <code>asyncio.to_thread</code>. Find others with asyncio debug mode or py-spy.",
           "הקריאה חוסמת את ה-thread של ה-event loop, ולכן כל task אחר בתהליך, כולל בדיקות health, מחכה לה. ה-throughput יורד לבקשה אחת לכל משך קריאה בכל תהליך, וה-probes יכולים להיכשל. התיקונים: להשתמש ב-client אסינכרוני (httpx.AsyncClient) ולעשות לו await. או להפוך את ה-endpoint ל-<code>def</code> רגיל ואז FastAPI מריץ אותו ב-threadpool (40 threads כברירת מחדל). או לעטוף את הקריאה ב-<code>asyncio.to_thread</code>. את השאר מוצאים עם asyncio debug mode או עם py-spy.") }
  ],
  quiz: [
    { q: b("A service gets 400 rps with a mean latency of 50 ms. How many requests are in flight on average?", "שירות מקבל 400 rps עם latency ממוצע של 50 ms. כמה בקשות נמצאות בטיפול בממוצע?"),
      options: [b("8", "8"), b("20", "20"), b("80", "80"), b("400", "400")], answer: 1,
      explain: b("Little's law: L = λ × W = 400 × 0.05 = 20.", "לפי החוק של Little:<br><code>L = λ × W = 400 × 0.05 = 20</code>") },
    { q: b("In gunicorn, who calls accept() on a new connection?", "ב-gunicorn, מי קורא ל-accept() על חיבור חדש?"),
      options: [b("The master, which then passes the socket to a worker", "ה-master, ואז מעביר את ה-socket ל-worker"), b("A worker: all workers share the listening socket and the kernel hands the connection to one of them", "worker: כל ה-workers חולקים את ה-socket המאזין, וה-kernel נותן את החיבור לאחד מהם"), b("The LB, which talks to workers directly by PID", "ה-LB, שמדבר עם ה-workers ישירות לפי PID"), b("A separate acceptor thread in the master", "thread נפרד ב-master שאחראי על accept")], answer: 1,
      explain: b("The master binds and forks; workers inherit the socket and accept themselves. The master only supervises.", "ה-master עושה bind ו-fork. ה-workers יורשים את ה-socket ועושים accept בעצמם. ה-master רק מפקח.") },
    { q: b("You set <code>--keep-alive 75</code> on gunicorn with the default sync worker. What changes?", "הגדרת <code>--keep-alive 75</code> ב-gunicorn עם ה-worker ברירת המחדל, sync. מה משתנה?"),
      options: [b("Connections stay open 75 s", "חיבורים נשארים פתוחים 75 s"), b("Nothing: the sync worker does not support persistent connections and ignores it", "כלום: ה-worker מסוג sync לא תומך בחיבורים קבועים ומתעלם מההגדרה"), b("Workers are killed after 75 s", "workers נהרגים אחרי 75 s"), b("The backlog grows to 75", "ה-backlog גדל ל-75")], answer: 1,
      explain: b("gunicorn's docs: the sync worker ignores keepalive. Use gthread or an async worker if you need it.", "לפי התיעוד של gunicorn, ה-worker מסוג sync מתעלם מ-keepalive. אם צריך את זה, משתמשים ב-gthread או ב-worker אסינכרוני.") },
    { q: b("gunicorn.request.duration is flat at 80 ms but users see 900 ms. What is the most likely explanation?", "המדד gunicorn.request.duration שטוח על 80 ms, אבל משתמשים רואים 900 ms. מה ההסבר הסביר ביותר?"),
      options: [b("statsd drops samples", "statsd מאבד דגימות"), b("The time is spent waiting before a worker or thread picks the request up, which that metric does not measure", "הזמן הולך על המתנה לפני ש-worker או thread לוקח את הבקשה, ואת זה המדד לא מודד"), b("The GIL makes the timer wrong", "ה-GIL גורם לטיימר להיות לא נכון"), b("Keep-alive is too long", "ה-keep-alive ארוך מדי")], answer: 1,
      explain: b("The duration starts inside the worker. Accept-queue and thread-queue time are invisible to it: measure queue time from a proxy stamp.", "המדידה מתחילה בתוך ה-worker. הזמן בתור ה-accept ובתור ה-threads לא נראה לה. מודדים זמן בתור לפי חותמת מה-proxy.") }
  ],
  related: ["python-web-frameworks", "py-production-services", "py-asyncio-deep", "py-gil-free-threading", "runtime-threads-in-containers", "web-service-production-checklist", "k8s-probes", "py-env-isolation"]
});

/* ───────────────────────── 2. py-env-isolation ───────────────────────── */

const ENV_LADDER = (he) => he ? `<table>
<tr><th>רמה</th><th>מה מבודד</th><th>מה עדיין משותף עם ה-host</th></tr>
<tr><td>0. site-packages גלובלי (<code>sudo pip</code>)</td><td>כלום</td><td>הכול, כולל הכלים של apt שתלויים ב-Python של המערכת</td></tr>
<tr><td>1. התקנה עם <code>--user</code></td><td>משתמש אחד</td><td>ה-interpreter, וכל סקריפט של אותו משתמש רואה את החבילות</td></tr>
<tr><td>2. venv</td><td>החבילות של פרויקט אחד</td><td>קובץ ה-interpreter, ה-stdlib וספריות המערכת (glibc, OpenSSL)</td></tr>
<tr><td>3. סביבות לכלים (pipx, <code>uv tool</code>)</td><td>venv לכל כלי CLI</td><td>ה-interpreter</td></tr>
<tr><td>4. interpreters מנוהלים (pyenv, <code>uv python</code>)</td><td>גרסת ה-Python</td><td>ספריות מערכת ההפעלה</td></tr>
<tr><td>5. סביבת conda</td><td>Python וגם ספריות native (OpenSSL, libstdc++, CUDA runtime)</td><td>ה-kernel וה-glibc</td></tr>
<tr><td>6. container</td><td>מערכת הקבצים, כל הספריות, משתמשים, רשת</td><td>ה-kernel</td></tr>
</table>` : `<table>
<tr><th>Level</th><th>Isolates</th><th>Still shared with the host</th></tr>
<tr><td>0. global site-packages (<code>sudo pip</code>)</td><td>nothing</td><td>everything, including apt tools that depend on the system Python</td></tr>
<tr><td>1. <code>--user</code> installs</td><td>one user</td><td>the interpreter; every script of that user sees the packages</td></tr>
<tr><td>2. venv</td><td>one project's packages</td><td>the interpreter binary, the stdlib, system libs (glibc, OpenSSL)</td></tr>
<tr><td>3. tool envs (pipx, <code>uv tool</code>)</td><td>one venv per CLI tool</td><td>the interpreter</td></tr>
<tr><td>4. managed interpreters (pyenv, <code>uv python</code>)</td><td>the Python version</td><td>OS libraries</td></tr>
<tr><td>5. conda env</td><td>Python plus native libs (OpenSSL, libstdc++, CUDA runtime)</td><td>the kernel and glibc</td></tr>
<tr><td>6. container</td><td>filesystem, all libraries, users, network</td><td>the kernel</td></tr>
</table>`;

const ENV_SITE = pre(String.raw`
$ python3 -m site                       # Debian/Ubuntu system Python
sys.path = [
    '/home/dev',                                        # the script's directory (first!)
    '/usr/lib/python312.zip',
    '/usr/lib/python3.12',                              # stdlib
    '/usr/lib/python3.12/lib-dynload',                  # stdlib C extensions
    '/home/dev/.local/lib/python3.12/site-packages',    # USER site: pip install --user
    '/usr/local/lib/python3.12/dist-packages',          # sudo pip (pre PEP 668)
    '/usr/lib/python3/dist-packages',                   # apt install python3-xyz
]
ENABLE_USER_SITE: True

$ python3 -s ...     # skip the user site
$ python3 -I ...     # isolated: no user site, ignore PYTHON* env vars, no script dir on sys.path

$ python3.12 -m venv .venv && cat .venv/pyvenv.cfg
home = /usr/bin
include-system-site-packages = false
version = 3.12.3
executable = /usr/bin/python3.12
command = /usr/bin/python3.12 -m venv /srv/app/.venv

$ ls -l .venv/bin/python3.12
.venv/bin/python3.12 -> /usr/bin/python3.12          # a symlink, not a copy (Linux/macOS)

# At startup Python looks for pyvenv.cfg next to its executable (or one level up).
# Found -> sys.prefix = the venv, so site-packages = .venv/lib/python3.12/site-packages.
$ .venv/bin/python -c "import sys; print(sys.prefix, sys.base_prefix)"
/srv/app/.venv /usr

# "activate" is just shell variables: PATH gets .venv/bin first, VIRTUAL_ENV is set,
# the prompt changes, and a deactivate function appears. Nothing else.
$ source .venv/bin/activate && command -v python
/srv/app/.venv/bin/python`);

const ENV_TOOLS = pre(String.raw`
$ pip install requests                       # on Debian 12+, Ubuntu 23.04+ system Python
error: externally-managed-environment
× This environment is externally managed
╰─> To install Python packages system-wide, try apt install
    python3-xyz, where xyz is the package you are trying to install.
$ ls /usr/lib/python3.12/EXTERNALLY-MANAGED  # the marker file from PEP 668

# CLI tools: one venv each, a launcher on PATH
$ pipx install httpie                        # venv under ~/.local/share/pipx/venvs/httpie
$ uv tool install ruff                       # venv under $(uv tool dir)/ruff, exe in ~/.local/bin
$ uvx pycowsay hi                            # = uv tool run: throwaway cached env

# Interpreters
$ uv python install 3.13 && uv python pin 3.13    # prebuilt CPython, writes .python-version
$ pyenv install 3.13.1 && pyenv local 3.13.1      # compiles from source, shims on PATH

# One-off script with its own deps (PEP 723 inline metadata)
$ head -5 report.py
# /// script
# requires-python = ">=3.12"
# dependencies = ["httpx", "rich"]
# ///
$ uv run report.py                           # builds a cached env for exactly these deps`);

const ENV_DOCKER = pre(String.raw`
# syntax=docker/dockerfile:1
FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv    # pin a version tag in real builds
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project   # deps only: cached until the lock changes
COPY . .
RUN uv sync --locked --no-dev                        # now the project itself

FROM python:3.13-slim                                # SAME base: the venv symlinks /usr/local/bin/python3.13
RUN useradd --system --uid 10001 app
COPY --from=build --chown=app /app /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER app
WORKDIR /app
CMD ["gunicorn", "app.wsgi", "-c", "gunicorn.conf.py"]`);

const ENV_FAIL = pre(String.raw`
# 1. cron: PATH=/usr/bin:/bin and no activate -> the system python -> ModuleNotFoundError
*/5 * * * * /srv/app/.venv/bin/python -m app.jobs.cleanup >> /var/log/cleanup.log 2>&1

# 2. systemd: the same fix, the venv's interpreter by absolute path
[Service]
User=app
WorkingDirectory=/srv/app
ExecStart=/srv/app/.venv/bin/gunicorn app.wsgi -c /srv/app/gunicorn.conf.py

# 3. the wrong pip: which interpreter does it belong to?
$ which -a python3 pip
$ python3 -m pip -V          # always python -m pip
pip 25.2 from /srv/app/.venv/lib/python3.12/site-packages/pip (python 3.12)

# 4. ABI mismatch: a glibc (manylinux) wheel inside an Alpine (musl) image
ImportError: Error loading shared library ld-linux-x86-64.so.2: No such file or directory
$ python -m pip debug --verbose | grep -m3 -E 'manylinux|musllinux'   # tags this interpreter accepts
$ pip download orjson --only-binary=:all: --platform musllinux_1_2_x86_64 --python-version 3.12 -d /tmp/w

# 5. no lockfile: "works on my laptop", different versions in CI and prod
$ uv lock && git add uv.lock                  # then: uv sync --locked in CI and Docker
$ pip-compile --generate-hashes -o requirements.txt pyproject.toml
$ pip install --require-hashes -r requirements.txt`);

INFRA.lessons.push({
  id: "py-env-isolation", track: "python", order: 14, icon: "🧪", level: 2, minutes: 17,
  tags: ["python", "isolation", "containers", "linux", "debugging"],
  title: b("Python Environment Isolation: From site-packages to Containers", "בידוד סביבות Python: מ-site-packages ועד containers"),
  tldr: b("Isolation is a ladder: user site, venv, per-tool envs (pipx, uv tool), managed interpreters (uv python, pyenv), conda for native libs, then containers. A venv is only a directory with pyvenv.cfg and a symlink; activate only changes PATH. Most production breakages are the wrong interpreter (cron, systemd, bare pip), a wheel built for the wrong libc, or no lockfile.",
          "בידוד הוא סולם: user site, venv, סביבה לכל כלי (pipx ו-uv tool), interpreters מנוהלים (uv python ו-pyenv), conda לספריות native, ואז containers. venv הוא רק תיקייה עם pyvenv.cfg ו-symlink, ו-activate רק משנה את ה-PATH. רוב התקלות בפרודקשן הן interpreter לא נכון (cron, systemd, pip בלי python -m), wheel שנבנה ל-libc אחר, או חוסר ב-lockfile."),
  analogy: b("Python packages are tools in a workshop. Installing globally is throwing everything on one shared bench: someone's new drill bit replaces yours. A venv is a personal toolbox that still uses the shop's power supply (the interpreter and system libraries). conda brings its own generator too. A container is a whole separate workshop that only shares the building's foundation (the kernel). activate is just a sign on the door saying which toolbox to grab first.",
             "חבילות Python הן כלים בסדנה. התקנה גלובלית היא לזרוק הכול על שולחן עבודה משותף אחד: מקדח חדש של מישהו מחליף את שלך. venv הוא ארגז כלים אישי שעדיין משתמש בחשמל של הסדנה (ה-interpreter וספריות המערכת). conda מביא גם גנרטור משלו. container הוא סדנה נפרדת לגמרי שחולקת רק את היסודות של הבניין (ה-kernel). activate הוא רק שלט על הדלת שאומר מאיזה ארגז לקחת קודם."),
  sections: [
    sec("The isolation ladder", "סולם הבידוד",
      `<p>Each step up isolates more and costs more (disk, build time, things to patch). Pick the lowest step that removes the conflict you actually have.</p>
${ENV_LADDER(false)}
<p>The basics of <code>sys.path</code>, <code>pyproject.toml</code>, wheels and lockfiles are in ${L("py-packaging-envs", "Python packaging and environments")}. This lesson is about the boundaries: what each level really hides, and how scripts escape them.</p>`,
      `<p>כל שלב למעלה מבודד יותר ועולה יותר (דיסק, זמן build, עוד דברים לעדכן). בחר את השלב הכי נמוך שפותר את ההתנגשות שבאמת יש לך.</p>
${ENV_LADDER(true)}
<p>היסודות של <code>sys.path</code>, ה-<code>pyproject.toml</code>, wheels ו-lockfiles נמצאים ב-${L("py-packaging-envs", "אריזה וסביבות ב-Python")}. השיעור הזה עוסק בגבולות: מה כל רמה באמת מסתירה, ואיך סקריפטים בורחים ממנה.</p>`),

    sec("sys.path, the user site and what a venv really is", "sys.path, ה-user site ומה זה venv באמת",
      `${ENV_SITE}
<ul>
<li><strong>The user site</strong> leaks into every script that user runs with that interpreter, including tools that never asked for those packages. A stale <code>~/.local</code> package shadowing an apt one is a classic "works for root, fails for me".</li>
<li><strong>A venv is just a directory.</strong> The interpreter finds <code>pyvenv.cfg</code> and switches <code>sys.prefix</code>. So <code>.venv/bin/python script.py</code> works without activating, and that is how cron, systemd and Docker should call it.</li>
<li>Because <code>bin/python</code> is a symlink to an absolute path and scripts in <code>bin/</code> have the absolute venv path in their shebang, a venv cannot be moved to another path or machine. Recreate it from the lockfile instead.</li>
<li><code>include-system-site-packages = true</code> lets the system packages back in. Keep it false.</li>
</ul>`,
      `${ENV_SITE}
<ul>
<li><strong>ה-user site</strong> דולף לכל סקריפט שאותו משתמש מריץ עם אותו interpreter, כולל כלים שמעולם לא ביקשו את החבילות האלה. חבילה ישנה ב-<code>~/.local</code> שמסתירה חבילה של apt היא המקרה הקלאסי של "אצל root עובד, אצלי לא".</li>
<li><strong>venv הוא רק תיקייה.</strong> ה-interpreter מוצא את <code>pyvenv.cfg</code> ומחליף את <code>sys.prefix</code>. לכן <code>.venv/bin/python script.py</code> עובד גם בלי activate, וככה cron, systemd ו-Docker צריכים להריץ אותו.</li>
<li>הקובץ <code>bin/python</code> הוא symlink לנתיב מוחלט, ולסקריפטים בתוך <code>bin/</code> יש בשורת ה-shebang את הנתיב המוחלט של ה-venv. לכן אי אפשר להזיז venv לנתיב אחר או למכונה אחרת. בונים אותו מחדש מה-lockfile.</li>
<li>ההגדרה <code>include-system-site-packages = true</code> מחזירה פנימה את החבילות של המערכת. תשאיר אותה false.</li>
</ul>`),

    sec("PEP 668, tool envs, interpreters and conda", "PEP 668, סביבות לכלים, interpreters ו-conda",
      `${ENV_TOOLS}
<ul>
<li><strong>PEP 668</strong>: the distro marks its Python as managed by apt/dnf. pip refuses to touch it unless you pass <code>--break-system-packages</code>, which on a server does exactly what it says.</li>
<li><strong>pipx / <code>uv tool</code></strong> are for <em>applications</em> you run (ruff, httpie, ansible, awscli v1): one venv per tool, so their dependencies never meet.</li>
<li><strong><code>uv python</code></strong> downloads prebuilt CPython in seconds; <strong>pyenv</strong> compiles from source (needs build deps, takes minutes) and switches versions with PATH shims. Both give you "3.12 for this repo, 3.13 for that one".</li>
<li><strong>conda</strong> packages non-Python libraries too (CUDA, MKL, GDAL, a specific OpenSSL). Use it when the hard part is native code with no wheel on PyPI. Prefer the conda-forge channel (Miniforge) and check the license terms of other channels for company use.</li>
</ul>`,
      `${ENV_TOOLS}
<ul>
<li><strong>PEP 668</strong>: ההפצה מסמנת את ה-Python שלה כמנוהל על ידי apt או dnf. pip מסרב לגעת בו, אלא אם מעבירים <code>--break-system-packages</code>, ועל שרת זה עושה בדיוק את מה שכתוב בשם.</li>
<li><strong>pipx ו-<code>uv tool</code></strong> מיועדים ל<em>אפליקציות</em> שאתה מריץ (ruff, httpie, ansible, awscli v1): venv לכל כלי, כך שהתלויות שלהם אף פעם לא נפגשות.</li>
<li><strong><code>uv python</code></strong> מוריד CPython בנוי מראש תוך שניות. <strong>pyenv</strong> מקמפל מקוד מקור (צריך build deps וזה לוקח דקות) ומחליף גרסאות עם shims ב-PATH. שניהם נותנים לך 3.12 לריפו אחד ו-3.13 לריפו אחר.</li>
<li><strong>conda</strong> אורז גם ספריות שאינן Python (CUDA, MKL, GDAL, גרסה מסוימת של OpenSSL). משתמשים בו כשהחלק הקשה הוא קוד native שאין לו wheel ב-PyPI. עדיף ה-channel של conda-forge (דרך Miniforge), ולבדוק את תנאי הרישיון של channels אחרים לשימוש בחברה.</li>
</ul>`),

    sec("Containers, and why you still want a venv inside", "Containers, ולמה עדיין רוצים venv בפנים",
      `<p>A container isolates everything but the kernel, so "why a venv?" is a fair question. Reasons that hold in production:</p>
${ENV_DOCKER}
<ul>
<li><strong>Clean multi-stage copy</strong>: build tools (gcc, headers, uv) stay in the build stage; one <code>COPY /app/.venv</code> carries exactly the runtime packages.</li>
<li><strong>Separation from the image's own Python packages</strong>: on Debian/Ubuntu base images the distro Python is PEP 668-managed, and apt-installed tools must not see your pins.</li>
<li><strong>The same layout in dev, CI and prod</strong>: <code>uv sync --locked</code> builds the same venv everywhere, and <code>.venv/bin/python</code> is the one interpreter path in every Dockerfile, cron line and debug command.</li>
<li>The catch: the venv points at the base interpreter by absolute path. Build and run on the <em>same</em> base image (same Python minor version, same libc), or the final stage gets a dangling symlink.</li>
</ul>`,
      `<p>container מבודד הכול חוץ מה-kernel, אז השאלה "למה venv?" היא הוגנת. הנה הסיבות שמחזיקות בפרודקשן:</p>
${ENV_DOCKER}
<ul>
<li><strong>העתקה נקייה ב-multi-stage</strong>: כלי ה-build (gcc, headers, uv) נשארים בשלב ה-build, ופקודת <code>COPY /app/.venv</code> אחת מעבירה בדיוק את החבילות שצריך בזמן ריצה.</li>
<li><strong>הפרדה מחבילות ה-Python של ה-image עצמו</strong>: ב-images מבוססי Debian או Ubuntu, ה-Python של ההפצה מנוהל לפי PEP 668, וכלים שהותקנו עם apt לא צריכים לראות את הגרסאות שנעלת.</li>
<li><strong>אותו מבנה ב-dev, ב-CI ובפרודקשן</strong>: <code>uv sync --locked</code> בונה את אותו venv בכל מקום, ו-<code>.venv/bin/python</code> הוא נתיב ה-interpreter היחיד בכל Dockerfile, בכל שורת cron ובכל פקודת debug.</li>
<li>המלכודת: ה-venv מצביע על ה-interpreter הבסיסי בנתיב מוחלט. בונים ומריצים על <em>אותו</em> base image (אותה גרסת minor של Python, אותה libc), אחרת בשלב הסופי נשאר symlink שמצביע לשום מקום.</li>
</ul>`),

    sec("The classic failures", "התקלות הקלאסיות",
      `${ENV_FAIL}
<ul>
<li><strong>cron / systemd</strong>: they start with a minimal PATH and no shell profile, so "it works in my terminal" means nothing. Always name the venv interpreter by absolute path.</li>
<li><strong>The wrong pip</strong>: <code>pip</code> on PATH can belong to another Python than <code>python3</code>. <code>python3 -m pip</code> removes the guess.</li>
<li><strong>glibc vs musl</strong>: <code>manylinux_2_28</code> wheels need glibc ≥ 2.28; Alpine uses musl and needs <code>musllinux_1_2</code> wheels. When none exists pip builds from the sdist: it needs gcc and headers, takes minutes, and may fail. Most teams just use <code>python:3.x-slim</code>.</li>
<li><strong>No lockfile</strong>: <code>requests&gt;=2</code> resolves to a different version on Tuesday. Commit <code>uv.lock</code> (or hashed <code>requirements.txt</code>, or the standard <code>pylock.toml</code> from PEP 751) and install with <code>--locked</code> / <code>--require-hashes</code>. Drift between envs over time is in ${L("py-packaging-envs", "the packaging lesson")}.</li>
</ul>`,
      `${ENV_FAIL}
<ul>
<li><strong>cron ו-systemd</strong>: הם מתחילים עם PATH מינימלי ובלי ה-profile של ה-shell, ולכן "בטרמינל שלי זה עובד" לא אומר כלום. תמיד תציין את ה-interpreter של ה-venv בנתיב מוחלט.</li>
<li><strong>ה-pip הלא נכון</strong>: ה-<code>pip</code> שב-PATH יכול להיות שייך ל-Python אחר מ-<code>python3</code>. הפקודה <code>python3 -m pip</code> מבטלת את הניחוש.</li>
<li><strong>glibc מול musl</strong>: wheels מסוג <code>manylinux_2_28</code> צריכים glibc בגרסה 2.28 ומעלה. Alpine משתמשת ב-musl וצריכה wheels מסוג <code>musllinux_1_2</code>. כשאין כזה, pip בונה מה-sdist: צריך gcc ו-headers, זה לוקח דקות, ולפעמים נכשל. רוב הצוותים פשוט משתמשים ב-<code>python:3.x-slim</code>.</li>
<li><strong>אין lockfile</strong>: <code>requests&gt;=2</code> נפתר לגרסה אחרת ביום שלישי. עושים commit ל-<code>uv.lock</code> (או ל-<code>requirements.txt</code> עם hashes, או ל-<code>pylock.toml</code> הסטנדרטי מ-PEP 751) ומתקינים עם <code>--locked</code> או <code>--require-hashes</code>. סטייה בין סביבות לאורך זמן מוסברת ב-${L("py-packaging-envs", "השיעור על אריזה")}.</li>
</ul>`),

    sec("The decision table", "טבלת ההחלטות",
      `<table>
<tr><th>You need</th><th>Use</th></tr>
<tr><td>A CLI tool for yourself (ruff, httpie, ansible)</td><td><code>uv tool install</code> or <code>pipx install</code></td></tr>
<tr><td>A project or service</td><td>one venv per project, created by uv (or poetry), lockfile committed</td></tr>
<tr><td>Several Python versions on one laptop</td><td><code>uv python</code> or pyenv, plus <code>.python-version</code></td></tr>
<tr><td>A one-off script with a few deps</td><td>PEP 723 header + <code>uv run script.py</code></td></tr>
<tr><td>Native libs with no wheels (CUDA, GDAL, MKL)</td><td>conda-forge env, or a container that has them</td></tr>
<tr><td>A job on a VM run by cron/systemd</td><td>venv + absolute interpreter path in the unit / crontab</td></tr>
<tr><td>Anything shipped to Kubernetes</td><td>container image, venv inside, built with <code>--locked</code>, same base for build and run</td></tr>
<tr><td>Never on a server</td><td><code>sudo pip install</code>, <code>--break-system-packages</code></td></tr>
</table>`,
      `<table>
<tr><th>אתה צריך</th><th>תשתמש ב</th></tr>
<tr><td>כלי CLI לשימוש שלך (ruff, httpie, ansible)</td><td><code>uv tool install</code> או <code>pipx install</code></td></tr>
<tr><td>פרויקט או שירות</td><td>venv לכל פרויקט, שנוצר עם uv (או poetry), עם lockfile ב-git</td></tr>
<tr><td>כמה גרסאות Python על אותו לפטופ</td><td><code>uv python</code> או pyenv, יחד עם <code>.python-version</code></td></tr>
<tr><td>סקריפט חד-פעמי עם כמה תלויות</td><td>כותרת PEP 723 והרצה עם <code>uv run script.py</code></td></tr>
<tr><td>ספריות native בלי wheels (CUDA, GDAL, MKL)</td><td>סביבת conda-forge, או container שכבר כולל אותן</td></tr>
<tr><td>job על VM שמורץ מ-cron או systemd</td><td>venv ונתיב מוחלט ל-interpreter ב-unit או ב-crontab</td></tr>
<tr><td>כל מה שעולה ל-Kubernetes</td><td>container image עם venv בפנים, שנבנה עם <code>--locked</code>, ואותו base ל-build ולריצה</td></tr>
<tr><td>אף פעם על שרת</td><td><code>sudo pip install</code> או <code>--break-system-packages</code></td></tr>
</table>`)
  ],
  diagram: `weakest                                                        strongest
global site-packages -> --user -> venv -> pipx/uv tool -> uv python/pyenv -> conda -> container -> VM
   shares: everything      ...      interpreter + libc        ...           libc     kernel     nothing

venv = pyvenv.cfg + bin/python -> /usr/bin/python3.12 + lib/python3.12/site-packages
activate = PATH=.venv/bin:$PATH  (+ VIRTUAL_ENV, prompt)`,
  handsOn: [
    { cmd: "python3 -m venv /tmp/v && cat /tmp/v/pyvenv.cfg && ls -l /tmp/v/bin/ && /tmp/v/bin/python -c 'import sys; print(sys.prefix, sys.base_prefix)'", what: b("Make a venv and look inside: the config file, the symlinked interpreter, and sys.prefix switching without any activate.", "ליצור venv ולהסתכל פנימה: קובץ הקונפיגורציה, ה-interpreter שהוא symlink, ו-sys.prefix שמשתנה בלי שום activate.") },
    { cmd: "env -i /bin/sh -c 'command -v python3; python3 -c \"import requests\"'", what: b("Simulate cron's empty environment: see which python it finds and whether your package is there.", "לדמות את הסביבה הריקה של cron: לראות איזה python נמצא, והאם החבילה שלך קיימת שם.") },
    { cmd: "python -m pip debug --verbose | grep -m5 -E 'cp3|manylinux|musllinux'", what: b("List the wheel tags this interpreter accepts: the Python ABI and glibc or musl. Compare inside your laptop venv and inside the production image.", "לראות אילו תגיות wheel ה-interpreter הזה מקבל: ה-ABI של Python, ו-glibc או musl. תשווה בין ה-venv בלפטופ לבין ה-image של הפרודקשן.") }
  ],
  mnemonic: b("A venv is a folder, activate is a PATH, cron has no PATH: always call .venv/bin/python by its full name.",
              "venv הוא תיקייה, activate הוא PATH, ול-cron אין PATH. לכן תמיד קוראים ל-.venv/bin/python בשם המלא."),
  pitfalls: [
    b("<code>sudo pip install</code> or <code>--break-system-packages</code> on a server: it can replace a library apt tools depend on, and the next OS upgrade breaks both.", "להריץ <code>sudo pip install</code> או <code>--break-system-packages</code> על שרת: זה יכול להחליף ספרייה שכלי apt תלויים בה, והשדרוג הבא של מערכת ההפעלה שובר את שניהם."),
    b("Copying a venv between machines, paths or base images. It holds absolute paths and a symlink to one specific interpreter; rebuild it from the lockfile.", "להעתיק venv בין מכונות, נתיבים או base images. יש בו נתיבים מוחלטים ו-symlink ל-interpreter אחד מסוים. בונים אותו מחדש מה-lockfile."),
    b("Moving a <code>python:3.x-slim</code> service to Alpine to save 40 MB: packages with C extensions may have no musl wheel, so the build needs gcc and takes 10× longer.", "להעביר שירות מ-<code>python:3.x-slim</code> ל-Alpine כדי לחסוך 40 MB: לחבילות עם הרחבות C אולי אין wheel ל-musl, ואז ה-build צריך gcc ולוקח פי 10 יותר זמן."),
    b("<code>PYTHONPATH</code> exported in a shell profile or a Dockerfile: it is added to <code>sys.path</code> in every environment and quietly defeats the venv. Prefer installing the project into the venv.", "להגדיר <code>PYTHONPATH</code> ב-profile של ה-shell או ב-Dockerfile: הוא נכנס ל-<code>sys.path</code> בכל סביבה ועוקף בשקט את ה-venv. עדיף להתקין את הפרויקט לתוך ה-venv.")
  ],
  interview: [
    { q: b("A script works in your shell but fails from cron with ModuleNotFoundError. Why, and what is the fix?", "סקריפט עובד ב-shell שלך אבל נכשל מ-cron עם ModuleNotFoundError. למה, ומה התיקון?"),
      a: b("cron runs with a minimal environment (PATH=/usr/bin:/bin, no profile, no activated venv), so <code>python3</code> is the system interpreter without my packages. Fix: call the venv interpreter by absolute path, <code>/srv/app/.venv/bin/python -m app.job</code>, log stderr, and test with <code>env -i</code>. Same rule for systemd's ExecStart.",
           "cron רץ עם סביבה מינימלית (PATH=/usr/bin:/bin, בלי profile ובלי venv פעיל), ולכן <code>python3</code> הוא ה-interpreter של המערכת בלי החבילות שלי. התיקון: לקרוא ל-interpreter של ה-venv בנתיב מוחלט, <code>/srv/app/.venv/bin/python -m app.job</code>, לשמור את ה-stderr ללוג, ולבדוק עם <code>env -i</code>. אותו כלל חל על ה-ExecStart של systemd.") },
    { q: b("Why use a venv inside a Docker image when the container is already isolated?", "למה להשתמש ב-venv בתוך Docker image אם ה-container כבר מבודד?"),
      a: b("Not for isolation from other apps but for packaging: a multi-stage build can copy one directory with exactly the runtime deps and leave compilers behind; it keeps my pins away from the distro's PEP 668 Python and apt tools; and dev, CI and prod use the same <code>.venv/bin/python</code> layout built from the same lockfile. The rule is to build and run on the same base image.",
           "לא בשביל בידוד מאפליקציות אחרות, אלא בשביל אריזה: build מסוג multi-stage יכול להעתיק תיקייה אחת עם בדיוק התלויות של זמן הריצה ולהשאיר את הקומפיילרים מאחור. זה מרחיק את הגרסאות שנעלתי מה-Python של ההפצה (PEP 668) ומכלי apt. ו-dev, CI ופרודקשן משתמשים באותו מבנה של <code>.venv/bin/python</code>, שנבנה מאותו lockfile. הכלל: בונים ומריצים על אותו base image.") },
    { q: b("<code>pip install</code> takes 30 s on your laptop but 12 minutes in the Alpine image and needs gcc. What is going on?", "הפקודה <code>pip install</code> לוקחת 30 s בלפטופ אבל 12 דקות ב-image של Alpine, וצריכה gcc. מה קורה?"),
      a: b("Alpine uses musl. The laptop got manylinux (glibc) wheels; on Alpine pip only accepts musllinux wheels, and for packages that do not publish one it downloads the sdist and compiles C or Rust extensions. Options: switch to <code>python:3.x-slim</code> (glibc), pin versions that publish musllinux wheels, or build wheels once in a builder stage and cache them.",
           "Alpine משתמשת ב-musl. בלפטופ התקבלו wheels מסוג manylinux (glibc). ב-Alpine ה-pip מקבל רק wheels מסוג musllinux, ולחבילות שלא מפרסמות כזה הוא מוריד את ה-sdist ומקמפל הרחבות ב-C או ב-Rust. האפשרויות: לעבור ל-<code>python:3.x-slim</code> (glibc), לנעול גרסאות שמפרסמות wheels ל-musl, או לבנות wheels פעם אחת בשלב builder ולשמור אותם ב-cache.") }
  ],
  quiz: [
    { q: b("What does <code>source .venv/bin/activate</code> actually change?", "מה הפקודה <code>source .venv/bin/activate</code> באמת משנה?"),
      options: [b("It copies packages into the system site-packages", "היא מעתיקה חבילות ל-site-packages של המערכת"), b("Shell variables: PATH (with .venv/bin first), VIRTUAL_ENV and the prompt", "משתני shell: את ה-PATH (עם .venv/bin ראשון), את VIRTUAL_ENV ואת ה-prompt"), b("It starts a new isolated process namespace", "היא מפעילה process namespace מבודד חדש"), b("It rewrites sys.path inside every running Python process", "היא משכתבת את sys.path בכל תהליך Python שרץ")], answer: 1,
      explain: b("Running .venv/bin/python directly gives the same result; the interpreter detects the venv from pyvenv.cfg.", "הרצה ישירה של .venv/bin/python נותנת אותה תוצאה. ה-interpreter מזהה את ה-venv לפי pyvenv.cfg.") },
    { q: b("How does Python know it is running inside a venv?", "איך Python יודע שהוא רץ בתוך venv?"),
      options: [b("The VIRTUAL_ENV variable", "לפי המשתנה VIRTUAL_ENV"), b("It finds pyvenv.cfg next to its executable or one directory up", "הוא מוצא את pyvenv.cfg ליד קובץ ההרצה שלו או תיקייה אחת מעליו"), b("pip tells it", "pip אומר לו"), b("A flag compiled into the binary", "לפי דגל שקומפל לתוך ה-binary")], answer: 1,
      explain: b("PEP 405: pyvenv.cfg next to (or one level above) the executable sets sys.prefix to the venv.", "לפי PEP 405, קובץ pyvenv.cfg ליד קובץ ההרצה (או רמה אחת מעליו) קובע את sys.prefix לתיקיית ה-venv.") },
    { q: b("You build a venv in a <code>python:3.13-slim</code> stage and copy it into a <code>python:3.13-alpine</code> final stage. What happens?", "בנית venv בשלב <code>python:3.13-slim</code> והעתקת אותו לשלב סופי <code>python:3.13-alpine</code>. מה קורה?"),
      options: [b("It works, both are 3.13", "זה עובד, שניהם 3.13"), b("It breaks: the interpreter path and libc differ, so the symlink or the C extensions fail", "זה נשבר: הנתיב של ה-interpreter וה-libc שונים, ולכן ה-symlink או הרחבות ה-C נכשלים"), b("pip fixes it at first start", "pip מתקן את זה בהפעלה הראשונה"), b("Only the .pyc files are rebuilt", "רק קבצי ה-.pyc נבנים מחדש")], answer: 1,
      explain: b("glibc-built extensions do not load on musl, and the venv points at one interpreter by absolute path. Build and run on the same base.", "הרחבות שנבנו מול glibc לא נטענות על musl, וה-venv מצביע על interpreter אחד בנתיב מוחלט. בונים ומריצים על אותו base.") },
    { q: b("You want ruff available everywhere on your laptop without touching any project. Best choice?", "אתה רוצה ש-ruff יהיה זמין בכל מקום בלפטופ בלי לגעת באף פרויקט. מה הבחירה הכי טובה?"),
      options: [b("sudo pip install ruff", "sudo pip install ruff"), b("pip install --user ruff", "pip install --user ruff"), b("uv tool install ruff (or pipx install ruff)", "uv tool install ruff (או pipx install ruff)"), b("Add it to every project's venv", "להוסיף אותו ל-venv של כל פרויקט")], answer: 2,
      explain: b("Tool envs give each CLI its own venv and put one launcher on PATH, so it never conflicts with project or system packages.", "סביבות כלים נותנות לכל CLI venv משלו ושמות launcher אחד ב-PATH, ולכן הוא אף פעם לא מתנגש עם חבילות של פרויקטים או של המערכת.") }
  ],
  related: ["py-packaging-envs", "py-production-services", "docker-images", "container-security", "py-stdlib-for-infra", "py-request-model"]
});

/* ───────────────────────── 3. go-http-server-internals ───────────────────────── */

const GO_ACCEPT = pre(String.raw`
// What srv.Serve(l) does, simplified from net/http/server.go
for {
    rw, err := l.Accept()                 // one TCP connection
    if err != nil {
        // temporary error (e.g. EMFILE "too many open files"): sleep 5ms..1s and retry
        continue
    }
    c := srv.newConn(rw)
    go c.serve(connCtx)                   // ONE goroutine per connection
}

// c.serve for HTTP/1.1: read request -> call your handler -> write response ->
// wait for the next request on the same connection (keep-alive). Serial per connection.
// HTTP/2: the connection goroutine reads frames; each stream (request) gets its own goroutine.
// A panic in a handler is recovered per connection, logged as "http: panic serving ...",
// and the connection is closed. The process lives on.`);

const GO_TIMEOUTS_EN = `<table>
<tr><th>Field</th><th>Covers</th><th>If zero</th><th>Typical</th></tr>
<tr><td><code>ReadHeaderTimeout</code></td><td>reading the request line and headers</td><td>uses <code>ReadTimeout</code>; if that is zero too, no limit</td><td>5 s</td></tr>
<tr><td><code>ReadTimeout</code></td><td>the whole request, headers and body</td><td>no limit</td><td>10-30 s (too short breaks big uploads)</td></tr>
<tr><td><code>WriteTimeout</code></td><td>from the end of the header read to the end of the response write</td><td>no limit</td><td>longer than your slowest handler; it cuts streaming</td></tr>
<tr><td><code>IdleTimeout</code></td><td>waiting for the next request on a keep-alive connection</td><td>uses <code>ReadTimeout</code>; if that is zero too, no limit</td><td>60-120 s, longer than the LB idle timeout</td></tr>
<tr><td><code>MaxHeaderBytes</code></td><td>header size</td><td>1 MiB (<code>DefaultMaxHeaderBytes</code>)</td><td>keep the default or lower</td></tr>
</table>`;

const GO_TIMEOUTS_HE = `<table>
<tr><th>שדה</th><th>מה הוא מכסה</th><th>אם הוא אפס</th><th>ערך נפוץ</th></tr>
<tr><td><code>ReadHeaderTimeout</code></td><td>קריאת שורת הבקשה וה-headers</td><td>לוקח את <code>ReadTimeout</code>, ואם גם הוא אפס אין הגבלה</td><td>5 s</td></tr>
<tr><td><code>ReadTimeout</code></td><td>כל הבקשה, headers ו-body</td><td>אין הגבלה</td><td>10-30 s (קצר מדי שובר העלאות גדולות)</td></tr>
<tr><td><code>WriteTimeout</code></td><td>מסוף קריאת ה-headers ועד סוף כתיבת התשובה</td><td>אין הגבלה</td><td>ארוך מה-handler הכי איטי שלך; הוא חותך streaming</td></tr>
<tr><td><code>IdleTimeout</code></td><td>המתנה לבקשה הבאה על חיבור keep-alive</td><td>לוקח את <code>ReadTimeout</code>, ואם גם הוא אפס אין הגבלה</td><td>60-120 s, ארוך מה-idle timeout של ה-LB</td></tr>
<tr><td><code>MaxHeaderBytes</code></td><td>גודל ה-headers</td><td>1 MiB (<code>DefaultMaxHeaderBytes</code>)</td><td>להשאיר את ברירת המחדל או פחות</td></tr>
</table>`;

const GO_STREAM = pre(String.raw`
// http.ListenAndServe(":8080", mux) sets NONE of the timeouts above.

// One handler needs longer than the server-wide WriteTimeout (an export, SSE):
func export(w http.ResponseWriter, r *http.Request) {
    rc := http.NewResponseController(w)                    // Go 1.20+
    _ = rc.SetWriteDeadline(time.Now().Add(10 * time.Minute)) // this request only
    for row := range rows(r.Context()) {
        fmt.Fprintln(w, row)
        _ = rc.Flush()
    }
}

// A hard per-request limit for ordinary handlers: 503 + cancelled ctx after 5 s
h := http.TimeoutHandler(mux, 5*time.Second, "timeout")`);

const GO_CTX = pre(String.raw`
mux.HandleFunc("GET /report/{id}", func(w http.ResponseWriter, r *http.Request) {
    // r.Context() is cancelled when the client closes the connection,
    // when an HTTP/2 stream is reset, or when ServeHTTP returns.
    ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
    defer cancel()

    rows, err := db.QueryContext(ctx, reportSQL, r.PathValue("id")) // the driver cancels the query in Postgres
    switch {
    case errors.Is(err, context.Canceled):
        slog.Info("client went away", "path", r.Pattern)          // log as 499, not 500, no alert
        return
    case errors.Is(err, context.DeadlineExceeded):
        http.Error(w, "report timed out", http.StatusGatewayTimeout)
        return
    case err != nil:
        http.Error(w, "internal error", http.StatusInternalServerError)
        return
    }
    defer rows.Close()

    // Work that must finish even if the client leaves (audit, billing):
    go audit(context.WithoutCancel(ctx), r.PathValue("id"))      // Go 1.21+: keeps values, drops cancel
    ...
})`);

const GO_CLIENT = pre(String.raw`
// ONE client per upstream, created at startup, shared by every goroutine.
func newClient() *http.Client {
    t := http.DefaultTransport.(*http.Transport).Clone()   // keeps proxy, dialer and HTTP/2 settings
    t.MaxIdleConns = 200
    t.MaxIdleConnsPerHost = 64        // default 2: at 50 concurrent calls, 48 conns are closed after each use
    t.MaxConnsPerHost = 128           // default 0 = unlimited; this protects the upstream
    t.ResponseHeaderTimeout = 5 * time.Second
    return &http.Client{Transport: t, Timeout: 10 * time.Second}  // Timeout 0 (the default) = wait forever
}

resp, err := api.Do(req.WithContext(ctx))   // or http.NewRequestWithContext: per-request deadline
if err != nil {
    return err
}
defer resp.Body.Close()                      // no Close = the connection and its goroutines leak
if resp.StatusCode != http.StatusOK {
    io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10)) // drain, so the conn goes back to the pool
    return fmt.Errorf("inventory: status %d", resp.StatusCode)
}
return json.NewDecoder(resp.Body).Decode(&out)

// Symptoms of the default pool under load:
$ ss -s | grep -i timewait
TCP:   31544 (estab 112, closed 30990, orphaned 0, timewait 30981)
dial tcp 10.0.3.7:8080: connect: cannot assign requested address   # ephemeral ports exhausted`);

const GO_DRAIN = pre(String.raw`
func main() {
    ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
    defer stop()

    srv := &http.Server{Addr: ":8080", Handler: handler,
        ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 75 * time.Second}
    srv.RegisterOnShutdown(closeWebSockets)        // Shutdown does NOT wait for hijacked conns

    errc := make(chan error, 1)
    go func() { errc <- srv.ListenAndServe() }()

    select {
    case err := <-errc:                            // could not bind, etc.
        slog.Error("listen", "err", err); os.Exit(1)
    case <-ctx.Done():                             // SIGTERM from the kubelet
    }

    // 1. Keep serving while endpoints and LB targets drop this Pod (or use a preStop sleep)
    time.Sleep(5 * time.Second)

    // 2. Stop accepting, close idle conns, wait for in-flight requests
    sctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
    defer cancel()
    if err := srv.Shutdown(sctx); err != nil {
        srv.Close()                                // deadline hit: cut what is left
    }
    <-errc                                         // ListenAndServe returned ErrServerClosed at step 2
    // 3. close DB pools, flush traces and logs, exit 0
}
# Budget: 5 s + 20 s + cleanup < terminationGracePeriodSeconds (default 30 s)`);

const GO_MUX = pre(String.raw`
mux := http.NewServeMux()                          // Go 1.22+ patterns
mux.HandleFunc("GET /items/{id}", getItem)         // GET also answers HEAD
mux.HandleFunc("DELETE /items/{id}", deleteItem)
mux.HandleFunc("GET /files/{path...}", serveFile)  // {path...} = the rest of the path
mux.HandleFunc("GET /{$}", home)                   // only "/", not "everything else"
mux.HandleFunc("GET /items/new", newItemForm)      // more specific than /items/{id}: wins
// POST /items/7   -> 405 Method Not Allowed, Allow: DELETE, GET, HEAD (automatic)
// two patterns that match the same requests with no "more specific" one -> panic at registration

type statusRecorder struct {
    http.ResponseWriter
    status int
}
func (s *statusRecorder) WriteHeader(code int)            { s.status = code; s.ResponseWriter.WriteHeader(code) }
func (s *statusRecorder) Unwrap() http.ResponseWriter     { return s.ResponseWriter } // ResponseController finds Flush

func withMetrics(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        start, rec := time.Now(), &statusRecorder{ResponseWriter: w, status: 200}
        next.ServeHTTP(rec, r)
        // r.Pattern (Go 1.23+) = "GET /items/{id}": a low-cardinality label, unlike r.URL.Path
        httpDuration.WithLabelValues(r.Pattern, strconv.Itoa(rec.status)).Observe(time.Since(start).Seconds())
    })
}

handler := withRecover(withMetrics(withRequestID(mux)))   // the outermost wrapper runs first`);

INFRA.lessons.push({
  id: "go-http-server-internals", track: "languages", order: 14, icon: "🛰", level: 3, minutes: 19,
  tags: ["golang", "api-design", "reliability", "kubernetes", "concurrency"],
  title: b("Go net/http in Production: Connections, Timeouts, Clients, Shutdown", "net/http של Go ב-production: חיבורים, timeouts, clients ו-shutdown"),
  tldr: b("net/http runs one goroutine per connection and sets no timeouts by default, so set ReadHeaderTimeout at least (Slowloris). r.Context() is cancelled when the client leaves: pass it down. On the client side, share one http.Client, raise MaxIdleConnsPerHost from its default of 2, set a timeout, and always close and drain Body. On SIGTERM, wait, then Shutdown, and don't exit when ListenAndServe returns.",
          "net/http מריץ goroutine אחת לכל חיבור ולא מגדיר שום timeout כברירת מחדל, אז לפחות תגדיר ReadHeaderTimeout (בגלל Slowloris). ה-context של הבקשה מבוטל כשהלקוח עוזב, ולכן מעבירים אותו הלאה. בצד ה-client: http.Client אחד משותף, להעלות את MaxIdleConnsPerHost מברירת המחדל 2, להגדיר timeout, ותמיד לסגור ולרוקן את ה-Body. ב-SIGTERM: לחכות, ואז Shutdown, ולא לצאת ברגע ש-ListenAndServe חוזר."),
  analogy: b("The Go server is a hotel where every guest who walks in gets a personal butler (a goroutine). Butlers are cheap, so the hotel never says no, which is exactly the problem: a guest who takes an hour to say his name (Slowloris) keeps a butler forever unless the front desk has a rule (ReadHeaderTimeout). When the guest leaves mid-order, a good butler hears the door close (the context) and tells the kitchen to stop cooking.",
             "שרת Go הוא מלון שבו כל אורח שנכנס מקבל משרת אישי (goroutine). משרתים זולים, אז המלון אף פעם לא אומר לא, וזו בדיוק הבעיה: אורח שלוקח שעה להגיד את השם שלו (Slowloris) מחזיק משרת לנצח, אלא אם יש לקבלה כלל (ReadHeaderTimeout). כשאורח עוזב באמצע ההזמנה, משרת טוב שומע את הדלת נסגרת (ה-context) ואומר למטבח להפסיק לבשל."),
  sections: [
    sec("A goroutine per connection", "goroutine אחת לכל חיבור",
      `${GO_ACCEPT}
<ul>
<li>Goroutines start with a few KB of stack, so 10,000 idle keep-alive connections are 10,000 goroutines plus their read/write buffers: tens of MB, not a crisis, but never free.</li>
<li>There is no worker pool and no accept queue inside the process: concurrency is bounded only by what you add (a semaphore middleware, <code>MaxConnsPerHost</code> on the callers, the Pod's file descriptor limit).</li>
<li>Basics (routes, JSON, slog, tests, static build) are in ${L("lang-go-hands-on", "A real Go service")}; goroutines and channels in ${L("go-concurrency", "Go concurrency")}. This lesson is the layer under them.</li>
</ul>`,
      `${GO_ACCEPT}
<ul>
<li>goroutine מתחילה עם stack של כמה KB, אז 10,000 חיבורי keep-alive פנויים הם 10,000 goroutines ועוד ה-buffers של הקריאה והכתיבה שלהן: עשרות MB. זה לא משבר, אבל גם לא בחינם.</li>
<li>אין בתוך התהליך pool של workers ואין תור accept: המקביליות מוגבלת רק במה שאתה מוסיף (middleware של semaphore, <code>MaxConnsPerHost</code> אצל מי שקורא לך, מגבלת ה-file descriptors של ה-Pod).</li>
<li>היסודות (routes, JSON, slog, טסטים, build סטטי) נמצאים ב-${L("lang-go-hands-on", "שירות Go אמיתי")}. goroutines ו-channels נמצאים ב-${L("go-concurrency", "מקביליות ב-Go")}. השיעור הזה הוא השכבה שמתחתיהם.</li>
</ul>`),

    sec("Server timeouts and Slowloris", "ה-timeouts של השרת ו-Slowloris",
      `${GO_TIMEOUTS_EN}
<p><strong>Slowloris</strong>: a client opens thousands of connections and sends one header byte every 10 s. With no <code>ReadHeaderTimeout</code> each one holds a goroutine and a file descriptor forever, until the process hits its fd limit and <code>accept</code> fails for real users. Linters such as gosec flag a server without it (G112).</p>
${GO_STREAM}`,
      `${GO_TIMEOUTS_HE}
<p><strong>Slowloris</strong>: לקוח פותח אלפי חיבורים ושולח בית אחד של header כל 10 s. בלי <code>ReadHeaderTimeout</code> כל חיבור כזה מחזיק goroutine ו-file descriptor לנצח, עד שהתהליך מגיע למגבלת ה-fd ו-<code>accept</code> נכשל למשתמשים אמיתיים. linters כמו gosec מסמנים שרת בלעדיו (G112).</p>
${GO_STREAM}`),

    sec("Context: stop working when the client leaves", "Context: להפסיק לעבוד כשהלקוח עוזב",
      `${GO_CTX}
<ul>
<li>For HTTP/1.1 the server notices the client closing only after it has read the request body; then a background read sees EOF and cancels the context.</li>
<li>Every downstream call (DB, HTTP, gRPC) must take <code>ctx</code>, or cancellation stops at your handler and the expensive query keeps running.</li>
<li>Count client cancellations separately (nginx calls them 499). A spike usually means the caller's timeout is shorter than your latency, not that your code errors.</li>
</ul>`,
      `${GO_CTX}
<ul>
<li>ב-HTTP/1.1 השרת שם לב שהלקוח סגר רק אחרי שקרא את ה-body של הבקשה. אז קריאה ברקע רואה EOF ומבטלת את ה-context.</li>
<li>כל קריאה שיוצאת מה-handler (DB, HTTP, gRPC) חייבת לקבל את <code>ctx</code>, אחרת הביטול נעצר ב-handler שלך והשאילתה היקרה ממשיכה לרוץ.</li>
<li>תספור ביטולים של לקוחות בנפרד (ב-nginx קוראים להם 499). קפיצה שלהם בדרך כלל אומרת שה-timeout של מי שקורא לך קצר מה-latency שלך, לא שיש שגיאה בקוד.</li>
</ul>`),

    sec("The client side: Transport pool, Body, timeouts", "הצד של ה-client: ה-pool של ה-Transport, ה-Body וה-timeouts",
      `${GO_CLIENT}
<ul>
<li><code>http.DefaultClient</code> has <code>Timeout: 0</code>: one hung upstream can hold goroutines forever. Always build your own client.</li>
<li><code>MaxIdleConnsPerHost</code> defaults to 2 (<code>DefaultMaxIdleConnsPerHost</code>). With 50 concurrent calls to one service, 48 connections are closed after use, each new one pays a TCP and TLS handshake, and closed sockets pile up in TIME_WAIT. The math for the right number is Little's law, in ${L("runtime-threads-in-containers", "threads inside containers")}.</li>
<li>A connection returns to the pool only after the body is read to EOF and closed. Not closing leaks the connection and two goroutines per connection.</li>
<li>Creating a client (or Transport) per request throws the pool away each time. Create once, reuse everywhere.</li>
</ul>`,
      `${GO_CLIENT}
<ul>
<li>ל-<code>http.DefaultClient</code> יש <code>Timeout: 0</code>: שירות אחד שנתקע יכול להחזיק goroutines לנצח. תמיד תבנה client משלך.</li>
<li>ברירת המחדל של <code>MaxIdleConnsPerHost</code> היא 2 (<code>DefaultMaxIdleConnsPerHost</code>). עם 50 קריאות במקביל לאותו שירות, 48 חיבורים נסגרים אחרי השימוש, כל חיבור חדש משלם handshake של TCP ושל TLS, ו-sockets סגורים נערמים ב-TIME_WAIT. החישוב של המספר הנכון הוא לפי Little's law, ב-${L("runtime-threads-in-containers", "threads בתוך קונטיינרים")}.</li>
<li>חיבור חוזר ל-pool רק אחרי שה-body נקרא עד EOF ונסגר. אם לא סוגרים, החיבור דולף, ואיתו שתי goroutines לכל חיבור.</li>
<li>יצירת client (או Transport) לכל בקשה זורקת את ה-pool בכל פעם. יוצרים פעם אחת ומשתמשים בכל מקום.</li>
</ul>`),

    sec("Graceful shutdown on SIGTERM in Kubernetes", "כיבוי מסודר ב-SIGTERM ב-Kubernetes",
      `<p>When a Pod is deleted, the kubelet sends SIGTERM and, in parallel, the endpoint controller removes the Pod from Services and the LB deregisters it. Those updates take a few seconds to reach every node and LB, so for a moment new requests still arrive.</p>
${GO_DRAIN}
<ul>
<li><strong>The classic bug</strong>: <code>log.Fatal(srv.ListenAndServe())</code> in main. <code>Shutdown</code> makes ListenAndServe return <code>ErrServerClosed</code> <em>immediately</em>, main exits, and in-flight requests are cut. Main must wait for Shutdown to return.</li>
<li>The sleep can live in the Pod spec instead: <code>lifecycle.preStop.sleep.seconds: 5</code> (Kubernetes 1.30+), useful for distroless images with no <code>sleep</code> binary.</li>
<li>Do not cancel request contexts on SIGTERM (for example by deriving <code>BaseContext</code> from the signal context): that kills the in-flight requests Shutdown is waiting for.</li>
</ul>`,
      `<p>כשמוחקים Pod, ה-kubelet שולח SIGTERM, ובמקביל ה-endpoint controller מוציא את ה-Pod מה-Services וה-LB מוריד אותו מהרשימה. העדכונים האלה לוקחים כמה שניות עד שהם מגיעים לכל node ולכל LB, אז לרגע עדיין מגיעות בקשות חדשות.</p>
${GO_DRAIN}
<ul>
<li><strong>הבאג הקלאסי</strong>: לכתוב <code>log.Fatal(srv.ListenAndServe())</code> ב-main. הקריאה ל-<code>Shutdown</code> גורמת ל-ListenAndServe להחזיר <code>ErrServerClosed</code> <em>מיד</em>, ה-main יוצא, ובקשות שבאמצע נחתכות. ה-main צריך לחכות עד ש-Shutdown מסתיים.</li>
<li>אפשר לשים את ההמתנה ב-spec של ה-Pod במקום בקוד: <code>lifecycle.preStop.sleep.seconds: 5</code> (מ-Kubernetes 1.30). זה שימושי ב-images של distroless שאין בהם קובץ <code>sleep</code>.</li>
<li>לא מבטלים את ה-contexts של הבקשות ב-SIGTERM (למשל כשגוזרים את <code>BaseContext</code> מה-context של הסיגנל): זה הורג את הבקשות שבאמצע, בדיוק אלה ש-Shutdown מחכה להן.</li>
</ul>`),

    sec("Routing (Go 1.22 patterns) and middleware", "ניתוב (התבניות של Go 1.22) ו-middleware",
      `${GO_MUX}
<ul>
<li>Since Go 1.22 the standard <code>ServeMux</code> matches methods and wildcards, so most services no longer need a router library. <code>r.PathValue("id")</code> reads the wildcard.</li>
<li>Precedence is "most specific wins", not registration order; ambiguous pairs panic at startup, which is better than a silent wrong route. Since Go 1.26, the automatic trailing-slash redirect is 307 instead of 301.</li>
<li>Middleware is <code>func(http.Handler) http.Handler</code>. A wrapper that hides the original ResponseWriter also hides <code>Flush</code> and <code>Hijack</code>; add <code>Unwrap()</code> so <code>http.ResponseController</code> can reach them.</li>
<li>Label metrics with <code>r.Pattern</code>, never the raw path: <code>/items/1</code>…<code>/items/999999</code> as labels will blow up Prometheus.</li>
</ul>`,
      `${GO_MUX}
<ul>
<li>מאז Go 1.22 ה-<code>ServeMux</code> הסטנדרטי מתאים גם לפי method וגם לפי wildcards, ולכן רוב השירותים כבר לא צריכים ספריית router. הפונקציה <code>r.PathValue("id")</code> קוראת את ה-wildcard.</li>
<li>הקדימות היא "הספציפי ביותר מנצח", לא סדר הרישום. זוגות דו-משמעיים גורמים ל-panic בעלייה, וזה עדיף על route שגוי בשקט. מאז Go 1.26 ה-redirect האוטומטי של ה-slash בסוף הנתיב הוא 307 ולא 301.</li>
<li>middleware הוא פונקציה מסוג <code>func(http.Handler) http.Handler</code>. עטיפה שמסתירה את ה-ResponseWriter המקורי מסתירה גם את <code>Flush</code> ואת <code>Hijack</code>. תוסיף <code>Unwrap()</code> כדי ש-<code>http.ResponseController</code> יוכל להגיע אליהם.</li>
<li>תשים ב-labels של המטריקות את <code>r.Pattern</code>, אף פעם לא את הנתיב הגולמי: <code>/items/1</code> עד <code>/items/999999</code> בתור labels יפוצצו את Prometheus.</li>
</ul>`)
  ],
  diagram: `Accept loop ── go c.serve() ── go c.serve() ── go c.serve()      (1 goroutine / conn)
                   │
   ReadHeaderTimeout ─ ReadTimeout ─ handler(w, r) ─ WriteTimeout ─ IdleTimeout ─ next request
                                        │ r.Context() cancelled on client close
                                        ▼
                         http.Client ── Transport pool (MaxIdleConnsPerHost=2 default)
                                        │ resp.Body: read to EOF + Close -> conn reused
SIGTERM -> sleep 5s -> srv.Shutdown(20s) -> wait -> close pools -> exit 0`,
  handsOn: [
    { cmd: "for i in $(seq 200); do (printf 'GET / HTTP/1.1\\r\\nHost: x\\r\\n'; sleep 60) | nc localhost 8080 & done; sleep 2; ls /proc/$(pgrep myapp)/fd | wc -l", what: b("A poor man's Slowloris against your local server: 200 connections that never finish their headers. Without ReadHeaderTimeout the fd count stays high for 60 s; with 5 s it drops back quickly.", "Slowloris של עניים מול השרת המקומי שלך: 200 חיבורים שלא מסיימים את ה-headers. בלי ReadHeaderTimeout מספר ה-fds נשאר גבוה 60 s, ועם 5 s הוא יורד מהר.") },
    { cmd: "curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | grep -E 'total|persistConn|serve'", what: b("Count goroutines and look for net/http.(*persistConn).readLoop / writeLoop growing: the sign of unclosed response bodies or a client per request.", "לספור goroutines ולחפש את net/http.(*persistConn).readLoop ו-writeLoop גדלים: הסימן ל-Body שלא נסגר או ל-client שנוצר לכל בקשה.") },
    { cmd: "kubectl delete pod -l app=api --wait=false & hey -z 20s -c 20 http://api.internal/items/1 | grep -A5 'Status code'", what: b("Delete a Pod under load and look for non-200 codes or connection errors. With the sleep plus Shutdown there should be none.", "למחוק Pod תחת עומס ולחפש קודים שאינם 200 או שגיאות חיבור. עם ההמתנה ועם Shutdown לא אמור להיות אף אחד.") }
  ],
  mnemonic: b("Header in 5, idle past the LB, ctx flows down, Body gets closed, pool bigger than 2, sleep then Shutdown.",
              "headers תוך 5 שניות, idle מעבר ל-LB, ה-ctx זורם למטה, ה-Body נסגר, pool גדול מ-2, ובסוף שינה ואז Shutdown."),
  pitfalls: [
    b("<code>http.ListenAndServe(\":8080\", mux)</code> in production: no timeouts at all, so slow or stuck clients hold goroutines and fds forever.", "להריץ <code>http.ListenAndServe(\":8080\", mux)</code> בפרודקשן: אין שום timeout, ולכן לקוחות איטיים או תקועים מחזיקים goroutines ו-fds לנצח."),
    b("A global <code>WriteTimeout: 30 * time.Second</code> on a server that also serves SSE or downloads: the stream is cut at 30 s with no error in the handler. Use ResponseController per handler.", "להגדיר <code>WriteTimeout: 30 * time.Second</code> גלובלי בשרת שמגיש גם SSE או הורדות: ה-stream נחתך אחרי 30 s בלי שום שגיאה ב-handler. משתמשים ב-ResponseController לכל handler."),
    b("Calling another service with <code>http.Get</code> (DefaultClient: no timeout, pool of 2 idle per host) or forgetting <code>defer resp.Body.Close()</code>.", "לקרוא לשירות אחר עם <code>http.Get</code> (ה-DefaultClient: בלי timeout, ו-pool של 2 חיבורים פנויים לכל host), או לשכוח <code>defer resp.Body.Close()</code>."),
    b("Exiting main when ListenAndServe returns: after Shutdown it returns at once, so in-flight requests die. Wait for Shutdown, and keep its timeout under terminationGracePeriodSeconds.", "לצאת מה-main כש-ListenAndServe חוזר: אחרי Shutdown הוא חוזר מיד, והבקשות שבאמצע מתות. מחכים ל-Shutdown, ושומרים את ה-timeout שלו מתחת ל-terminationGracePeriodSeconds.")
  ],
  interview: [
    { q: b("A Go service calling an internal API shows thousands of TIME_WAIT sockets and occasional 'cannot assign requested address'. What do you check?", "שירות Go שקורא ל-API פנימי מראה אלפי sockets ב-TIME_WAIT ולפעמים 'cannot assign requested address'. מה אתה בודק?"),
      a: b("Connection reuse. First, is the client created per request? Second, MaxIdleConnsPerHost: the default 2 means anything above 2 concurrent calls closes connections after use; I size it from Little's law (rps × latency) and cap MaxConnsPerHost. Third, are response bodies always drained and closed, including error paths? I confirm with <code>ss -s</code> before and after, and with persistConn goroutines in pprof.",
           "שימוש חוזר בחיבורים. קודם, האם ה-client נוצר לכל בקשה? שנית, MaxIdleConnsPerHost: ברירת המחדל 2 אומרת שכל מה שמעל 2 קריאות במקביל סוגר חיבורים אחרי השימוש. אני קובע את הערך לפי Little's law (rps × latency) ומגביל את MaxConnsPerHost. שלישית, האם ה-body של התשובה תמיד מרוקן ונסגר, גם במסלולי שגיאה? אני מאמת עם <code>ss -s</code> לפני ואחרי, ועם ה-goroutines של persistConn ב-pprof.") },
    { q: b("Why is <code>http.ListenAndServe(\":8080\", mux)</code> not production ready?", "למה <code>http.ListenAndServe(\":8080\", mux)</code> לא מוכן לפרודקשן?"),
      a: b("It builds a Server with zero timeouts: no ReadHeaderTimeout, so a Slowloris client holds a goroutine and fd per connection forever; no IdleTimeout, so idle keep-alives never close; no WriteTimeout. It also gives you no handle for graceful Shutdown. I build an http.Server with ReadHeaderTimeout 5 s, Read/Write timeouts sized to the endpoints, IdleTimeout above the LB's, and a SIGTERM path that calls Shutdown.",
           "הוא בונה Server בלי שום timeout: בלי ReadHeaderTimeout, ולכן לקוח Slowloris מחזיק goroutine ו-fd לכל חיבור לנצח. בלי IdleTimeout, ולכן חיבורי keep-alive פנויים אף פעם לא נסגרים. גם בלי WriteTimeout. בנוסף, אין לך שום אחיזה בשרת כדי לעשות Shutdown מסודר. אני בונה http.Server עם ReadHeaderTimeout של 5 s, timeouts לקריאה ולכתיבה לפי ה-endpoints, IdleTimeout מעל זה של ה-LB, ומסלול SIGTERM שקורא ל-Shutdown.") },
    { q: b("Users report that the SSE stream from your Go service disconnects after exactly 30 seconds. Why?", "משתמשים מדווחים שה-SSE stream מהשירות שלך ב-Go מתנתק אחרי 30 שניות בדיוק. למה?"),
      a: b("Something has a 30 s deadline on the whole response. In Go it is usually the server's WriteTimeout, which counts from the end of reading the headers to the end of writing the response, so any stream longer than that is cut. Fix it per handler with <code>http.NewResponseController(w).SetWriteDeadline</code> (or zero) for the streaming route only. If Go is not the cause, check the LB or ingress idle and read timeouts and send heartbeat comments every 15 s.",
           "למשהו יש deadline של 30 s על כל התשובה. ב-Go זה בדרך כלל ה-WriteTimeout של השרת, שנספר מסוף קריאת ה-headers ועד סוף כתיבת התשובה, ולכן כל stream ארוך ממנו נחתך. מתקנים את זה לכל handler בנפרד עם <code>http.NewResponseController(w).SetWriteDeadline</code> (או אפס) רק ל-route של ה-streaming. אם Go לא הסיבה, בודקים את ה-timeouts של idle ושל read ב-LB או ב-ingress, ושולחים הודעות heartbeat כל 15 s.") }
  ],
  quiz: [
    { q: b("What is the default MaxIdleConnsPerHost of Go's http.Transport?", "מה ברירת המחדל של MaxIdleConnsPerHost ב-http.Transport של Go?"),
      options: [b("0 (unlimited)", "0 (ללא הגבלה)"), b("2", "2"), b("100", "100"), b("GOMAXPROCS", "GOMAXPROCS")], answer: 1,
      explain: b("DefaultMaxIdleConnsPerHost = 2. MaxIdleConns (all hosts) is 100 in DefaultTransport.", "הקבוע DefaultMaxIdleConnsPerHost שווה 2. הערך MaxIdleConns (לכל ה-hosts יחד) הוא 100 ב-DefaultTransport.") },
    { q: b("Which single server field most directly defends against Slowloris?", "איזה שדה אחד בשרת מגן הכי ישירות מפני Slowloris?"),
      options: [b("WriteTimeout", "WriteTimeout"), b("IdleTimeout", "IdleTimeout"), b("ReadHeaderTimeout", "ReadHeaderTimeout"), b("MaxHeaderBytes", "MaxHeaderBytes")], answer: 2,
      explain: b("Slowloris trickles headers; ReadHeaderTimeout bounds how long the server waits for them.", "Slowloris שולח headers לאט. ה-ReadHeaderTimeout מגביל כמה זמן השרת מחכה להם.") },
    { q: b("You call srv.Shutdown(ctx). What does srv.ListenAndServe() do?", "קראת ל-srv.Shutdown(ctx). מה srv.ListenAndServe() עושה?"),
      options: [b("Keeps running until in-flight requests finish", "ממשיך לרוץ עד שהבקשות שבאמצע מסתיימות"), b("Returns ErrServerClosed immediately", "מחזיר ErrServerClosed מיד"), b("Panics", "עושה panic"), b("Returns nil after the context deadline", "מחזיר nil אחרי ה-deadline של ה-context")], answer: 1,
      explain: b("It returns at once; Shutdown itself is what waits. If main exits on that return, in-flight requests are cut.", "הוא חוזר מיד, ומי שמחכה הוא Shutdown עצמו. אם ה-main יוצא כשהוא חוזר, הבקשות שבאמצע נחתכות.") },
    { q: b("Only <code>GET /items/{id}</code> is registered. A client sends <code>POST /items/7</code>. Go 1.22+ ServeMux answers:", "רשום רק <code>GET /items/{id}</code>. לקוח שולח <code>POST /items/7</code>. מה עונה ה-ServeMux של Go 1.22 ומעלה?"),
      options: [b("404 Not Found", "404 Not Found"), b("405 Method Not Allowed with an Allow header", "405 Method Not Allowed עם header של Allow"), b("It runs the GET handler", "הוא מריץ את ה-handler של GET"), b("400 Bad Request", "400 Bad Request")], answer: 1,
      explain: b("The path matches a pattern with a different method, so the mux replies 405 and lists the allowed methods (GET, HEAD).", "הנתיב מתאים לתבנית עם method אחר, ולכן ה-mux עונה 405 ומפרט את ה-methods המותרים (GET, HEAD).") }
  ],
  related: ["lang-go-hands-on", "go-concurrency", "jvm-dotnet-go-web", "web-service-production-checklist", "runtime-threads-in-containers", "k8s-probes", "go-runtime-in-containers"]
});

/* ───────────────────────── 4. go-runtime-in-containers ───────────────────────── */

const GO_PROCS_EN = `<table>
<tr><th>Pod on a 64-core node</th><th>Go 1.24 and older</th><th>Go 1.25+ default</th></tr>
<tr><td>no CPU limit (request only)</td><td>64</td><td>64 (requests are ignored)</td></tr>
<tr><td>limit 4</td><td>64</td><td>4</td></tr>
<tr><td>limit 1500m</td><td>64</td><td>2 (1.5 rounded up)</td></tr>
<tr><td>limit 500m</td><td>64</td><td>2 (never below 2 unless the node has fewer CPUs)</td></tr>
<tr><td>static CPU manager, 4 exclusive cores</td><td>4 (affinity)</td><td>4</td></tr>
<tr><td><code>GOMAXPROCS=3</code> in env</td><td>3</td><td>3, and automatic updates are off</td></tr>
</table>`;

const GO_PROCS_HE = `<table>
<tr><th>Pod על node עם 64 cores</th><th>Go 1.24 ומטה</th><th>ברירת המחדל מ-Go 1.25</th></tr>
<tr><td>בלי CPU limit (רק request)</td><td>64</td><td>64 (ה-requests לא נלקחים בחשבון)</td></tr>
<tr><td>limit של 4</td><td>64</td><td>4</td></tr>
<tr><td>limit של 1500m</td><td>64</td><td>2 (1.5 מעוגל למעלה)</td></tr>
<tr><td>limit של 500m</td><td>64</td><td>2 (אף פעם לא פחות מ-2, אלא אם ל-node יש פחות CPUs)</td></tr>
<tr><td>static CPU manager עם 4 cores בלעדיים</td><td>4 (לפי affinity)</td><td>4</td></tr>
<tr><td><code>GOMAXPROCS=3</code> ב-env</td><td>3</td><td>3, והעדכונים האוטומטיים כבויים</td></tr>
</table>`;

const GO_PROCS = pre(String.raw`
// Log what the runtime decided, once at startup
slog.Info("runtime", "GOMAXPROCS", runtime.GOMAXPROCS(0), "NumCPU", runtime.NumCPU(),
          "go", runtime.Version())
// {"msg":"runtime","GOMAXPROCS":2,"NumCPU":64,"go":"go1.26.0"}

# What the cgroup allows (cgroup v2): quota and period in microseconds
$ cat /sys/fs/cgroup/cpu.max
150000 100000                       # 1.5 CPUs -> Go 1.25+ picks GOMAXPROCS=2

# Go 1.24 or older: either import automaxprocs...
import _ "go.uber.org/automaxprocs"
# ...or pass the limit in from the Pod spec
env:
- name: GOMAXPROCS
  valueFrom: { resourceFieldRef: { resource: limits.cpu, divisor: "1" } }   # rounds up

# Go 1.25+ switches (GODEBUG): containermaxprocs=0 ignores cgroup limits,
# updatemaxprocs=0 stops the once-per-second re-check.`);

const GO_MEM = pre(String.raw`
Heap goal with GOGC=100:   next GC when heap ≈ live heap × (1 + GOGC/100)
  live 200 MiB, GOGC=100  -> GC at ~400 MiB
  live 200 MiB, GOGC=50   -> GC at ~300 MiB   (more GC CPU, less memory)
  live 200 MiB, GOGC=200  -> GC at ~600 MiB   (less GC CPU, more memory)

Pod memory limit 512Mi:
  GOMEMLIMIT=460MiB        # ~90%: a SOFT limit; the GC runs more often as total Go memory nears it
  GOGC=100                 # keep it. GOGC=off + GOMEMLIMIT only when the live heap is small and bounded

What GOMEMLIMIT counts: heap, goroutine stacks, runtime metadata (memory the Go runtime manages).
What it does NOT count: C memory from cgo, memory-mapped files, the binary itself.
If the LIVE heap alone exceeds the limit, the GC caps itself at ~50% of CPU and lets
memory grow: you get an OOMKill anyway, just slower (a leak is still a leak).

# What to graph
go_memstats_heap_inuse_bytes        # live-ish heap
go_memstats_next_gc_bytes           # the current heap goal
go_gc_duration_seconds              # STW pause quantiles
process_resident_memory_bytes       # what the kubelet compares with the limit`);

const GO_GCTRACE = pre(String.raw`
$ GODEBUG=gctrace=1 ./api 2>&1 | grep '^gc' | tail -2
gc 812 @3601.2s 4%: 0.045+38+0.061 ms clock, 0.18+12/36/0+0.24 ms cpu, 412->425->211 MB, 422 MB goal, 0 MB stacks, 0 MB globals, 4 P
#  cycle 812, 3601 s after start, 4% of all CPU spent in GC so far
#  0.045 ms STW  +  38 ms concurrent mark  +  0.061 ms STW     <- pauses are tiny
#  12/36/0 ms cpu = mark assist / background / idle  <- assist = YOUR goroutines doing GC work
#  412 MB at start -> 425 MB at end of mark -> 211 MB live; goal was 422 MB; 4 P = GOMAXPROCS

# Fewer allocations = fewer cycles = less assist
$ go test -run=^$ -bench=BenchmarkEncode -benchmem ./internal/api
BenchmarkEncode-8   185220   6402 ns/op   4096 B/op   37 allocs/op
$ go build -gcflags=-m ./internal/api 2>&1 | grep 'escapes to heap' | head`);

const GO_PPROF2 = pre(String.raw`
# pprof listens on localhost:6060 INSIDE the Pod (never on the public port).
# port-forward reaches the Pod's own localhost.
$ kubectl port-forward pod/api-7d9c5-x2lq 6060:6060 &

$ go tool pprof -http=:8081 'http://localhost:6060/debug/pprof/profile?seconds=30'   # CPU flame graph
$ go tool pprof -top -sample_index=alloc_space http://localhost:6060/debug/pprof/heap # who allocates most (GC pressure)
$ go tool pprof -top http://localhost:6060/debug/pprof/heap                           # inuse_space: who holds memory now

# A slow leak: two snapshots 10 minutes apart, then diff
$ curl -so h1.pb.gz localhost:6060/debug/pprof/heap; sleep 600; curl -so h2.pb.gz localhost:6060/debug/pprof/heap
$ go tool pprof -top -diff_base h1.pb.gz h2.pb.gz
      flat  flat%   sum%        cum   cum%
  180.5MB 91.2% 91.2%   180.5MB 91.2%  internal/cache.(*LRU).Add   # grows with no eviction

$ curl -s 'localhost:6060/debug/pprof/goroutine?debug=2' | grep -c '^goroutine'
$ curl -so trace.out 'localhost:6060/debug/pprof/trace?seconds=5' && go tool trace trace.out   # scheduler, GC, blocking`);

const GO_LEAK = pre(String.raw`
// LEAK: the caller gives up, nobody ever receives, the goroutine waits forever
func lookup(ctx context.Context, key string) (string, error) {
    ch := make(chan string)                    // unbuffered
    go func() { ch <- slowBackend(key) }()     // stuck on "chan send" if the caller left
    select {
    case v := <-ch:
        return v, nil
    case <-ctx.Done():
        return "", ctx.Err()
    }
}
// FIX: ch := make(chan string, 1)   -> the send always completes and the goroutine exits;
//      better still, pass ctx into slowBackend so the work itself stops.

$ curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -3
goroutine profile: total 48211
47960 @ 0x43e2ce 0x40a5c5 0x40a1b7 0x8b1f2a 0x471e21
#	0x8b1f29	example.com/api/internal/store.lookup.func1+0x49	internal/store/lookup.go:14

// In tests: fail when a test leaves goroutines behind
func TestMain(m *testing.M) { goleak.VerifyTestMain(m) }   // go.uber.org/goleak`);

const GO_STATIC = pre(String.raw`
$ go env CGO_ENABLED                # 1 on a Linux box with gcc; 0 if no C compiler is found
$ go build -o api . && ldd api      # net and os/user use cgo when it is on
	linux-vdso.so.1 (0x00007ffc...)
	libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6
$ CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o api . && ldd api
	not a dynamic executable
$ go version -m api | grep CGO
	build	CGO_ENABLED=0

# A dynamic binary copied into scratch, distroless/static or Alpine:
exec /api: no such file or directory        # the FILE exists; its ELF loader (/lib64/ld-linux-x86-64.so.2) does not

# Other things scratch does not have:
x509: certificate signed by unknown authority   # no CA bundle -> copy /etc/ssl/certs or use distroless
unknown time zone Asia/Jerusalem                # no tzdata  -> import _ "time/tzdata" (~450 KB)

# Debug a shell-less container
$ kubectl debug -it pod/api-7d9c5-x2lq --image=busybox:1.36 --target=api -- sh
/ # ls /proc/1/root/        # the app container's filesystem`);

INFRA.lessons.push({
  id: "go-runtime-in-containers", track: "languages", order: 15, icon: "⚙", level: 3, minutes: 19,
  tags: ["golang", "containers", "kubernetes", "performance", "debugging", "compute"],
  title: b("The Go Runtime in Containers: GOMAXPROCS, GOMEMLIMIT, GC and pprof", "ה-runtime של Go בתוך containers: GOMAXPROCS, GOMEMLIMIT, GC ו-pprof"),
  tldr: b("Since Go 1.25 GOMAXPROCS follows the cgroup CPU limit (rounded up, minimum 2, re-checked every second); older versions need automaxprocs or an env var. Set GOMEMLIMIT to ~90% of the memory limit and keep GOGC. GC pauses are sub-millisecond; the real cost is mark assist and CPU. Read the runtime through pprof over a port-forward, catch goroutine leaks by count, and ship a CGO_ENABLED=0 static binary on distroless.",
          "מאז Go 1.25 הערך של GOMAXPROCS נקבע לפי ה-CPU limit של ה-cgroup (מעוגל למעלה, מינימום 2, ונבדק מחדש כל שנייה). בגרסאות ישנות יותר צריך automaxprocs או משתנה סביבה. מגדירים GOMEMLIMIT לבערך 90% ממגבלת הזיכרון ומשאירים את GOGC. ה-pauses של ה-GC קצרים ממילישנייה; המחיר האמיתי הוא mark assist ו-CPU. קוראים את ה-runtime דרך pprof עם port-forward, תופסים דליפות goroutines לפי הספירה, ושולחים binary סטטי עם CGO_ENABLED=0 על distroless."),
  analogy: b("The Go runtime is a building manager who staffs the building by counting the windows. In a container the building has 64 windows but the lease allows two rooms (the CPU limit). An old manager hires 64 cleaners who keep getting thrown out by the landlord every 100 ms (throttling); since 1.25 the manager reads the lease. GOMEMLIMIT is the note on the wall saying 'the storeroom holds 460 boxes': the cleaning crew (GC) works harder as it fills, instead of waiting until the landlord evicts everyone (OOMKill).",
             "ה-runtime של Go הוא מנהל בניין שקובע כמה עובדים לגייס לפי מספר החלונות. בתוך container יש לבניין 64 חלונות, אבל החוזה מתיר רק שני חדרים (ה-CPU limit). מנהל ישן מגייס 64 מנקים, ובעל הבית זורק אותם החוצה כל 100 ms (throttling). מאז 1.25 המנהל קורא את החוזה. ה-GOMEMLIMIT הוא פתק על הקיר שאומר 'במחסן יש מקום ל-460 ארגזים': צוות הניקיון (ה-GC) עובד יותר קשה ככל שהמחסן מתמלא, במקום לחכות שבעל הבית יפנה את כולם (OOMKill)."),
  sections: [
    sec("GOMAXPROCS vs the CPU limit", "GOMAXPROCS מול ה-CPU limit",
      `<p><code>GOMAXPROCS</code> is the number of Ps: OS threads allowed to run Go code at the same time (the GC's background workers take 25% of them). If it is higher than the CPU limit, the threads burn the CFS quota early in each 100 ms period and the whole process is frozen until the next one: p99 jumps while average CPU looks fine.</p>
${GO_PROCS_EN}
${GO_PROCS}
<ul>
<li>The Go 1.25 behaviour is a GODEBUG default, and GODEBUG defaults follow the <code>go</code> line of your main module's go.mod. Building with a new toolchain but <code>go 1.23</code> in go.mod most likely keeps the old behaviour. Log the value and check.</li>
<li>Many clusters drop CPU limits and keep only requests. Then Go sees the whole node; consider setting <code>GOMAXPROCS</code> from <code>requests.cpu</code> (×1.5-2) so GC and scheduling match what you really get.</li>
<li>The CFS math and the same problem in the JVM, Node and Python are in ${L("runtime-threads-in-containers", "threads inside containers")}.</li>
</ul>`,
      `<p>הערך <code>GOMAXPROCS</code> הוא מספר ה-Ps: threads של מערכת ההפעלה שמותר להם להריץ קוד Go באותו זמן (ה-workers של ה-GC ברקע לוקחים 25% מהם). אם הוא גבוה מה-CPU limit, ה-threads שורפים את ה-CFS quota מוקדם בכל תקופה של 100 ms, וכל התהליך קפוא עד התקופה הבאה: ה-p99 קופץ בזמן שה-CPU הממוצע נראה בסדר.</p>
${GO_PROCS_HE}
${GO_PROCS}
<ul>
<li>ההתנהגות של Go 1.25 היא ברירת מחדל של GODEBUG, וברירות המחדל של GODEBUG הולכות לפי שורת ה-<code>go</code> ב-go.mod של המודול הראשי. build עם toolchain חדש אבל עם <code>go 1.23</code> ב-go.mod כנראה ישאיר את ההתנהגות הישנה. תדפיס את הערך ללוג ותבדוק.</li>
<li>הרבה clusters מוותרים על CPU limits ומשאירים רק requests. אז Go רואה את כל ה-node. כדאי לשקול להגדיר <code>GOMAXPROCS</code> לפי <code>requests.cpu</code> (פי 1.5 עד 2), כדי שה-GC וה-scheduling יתאימו למה שבאמת מקבלים.</li>
<li>החשבון של CFS, ואותה בעיה ב-JVM, ב-Node וב-Python, נמצאים ב-${L("runtime-threads-in-containers", "threads בתוך קונטיינרים")}.</li>
</ul>`),

    sec("Memory: GOGC, GOMEMLIMIT and the OOMKill", "זיכרון: GOGC, GOMEMLIMIT וה-OOMKill",
      `${GO_MEM}
<ul>
<li>Without GOMEMLIMIT the GC only knows GOGC. A service with a 300 MiB live heap and GOGC=100 lets the heap reach ~600 MiB before collecting: fine on a laptop, an OOMKill under a 512 MiB limit.</li>
<li>With GOMEMLIMIT the GC collects earlier as total runtime memory nears the limit, so short bursts survive. It is soft by design: it trades CPU for memory and will not stop a real leak.</li>
<li>RSS can stay above the heap after a spike: the runtime returns freed pages to the OS gradually (the scavenger). Compare <code>process_resident_memory_bytes</code> with the heap before calling it a leak.</li>
</ul>`,
      `${GO_MEM}
<ul>
<li>בלי GOMEMLIMIT ה-GC מכיר רק את GOGC. שירות עם live heap של 300 MiB ו-GOGC=100 נותן ל-heap להגיע לבערך 600 MiB לפני שהוא אוסף: על לפטופ זה בסדר, ותחת limit של 512 MiB זה OOMKill.</li>
<li>עם GOMEMLIMIT ה-GC אוסף מוקדם יותר ככל שסך הזיכרון של ה-runtime מתקרב למגבלה, ולכן bursts קצרים שורדים. המגבלה רכה בכוונה: היא משלמת ב-CPU כדי לחסוך זיכרון, ולא תעצור דליפה אמיתית.</li>
<li>ה-RSS יכול להישאר מעל ה-heap אחרי קפיצה: ה-runtime מחזיר דפים משוחררים למערכת ההפעלה בהדרגה (ה-scavenger). תשווה את <code>process_resident_memory_bytes</code> ל-heap לפני שאתה קורא לזה דליפה.</li>
</ul>`),

    sec("GC pauses: what really costs latency", "ה-pauses של ה-GC: מה באמת עולה ב-latency",
      `<p>Go's GC is concurrent mark-and-sweep. Each cycle has two stop-the-world moments, usually tens to hundreds of microseconds. If a Go service has GC-shaped latency, it is rarely the pause:</p>
${GO_GCTRACE}
<ul>
<li><strong>Mark assist</strong>: a goroutine that allocates while marking is running is drafted to do marking work in proportion to its allocations. Hot handlers that allocate a lot get slower during every cycle.</li>
<li><strong>CPU</strong>: background marking takes 25% of GOMAXPROCS. With GOMAXPROCS too high for the limit, that work also burns the quota and triggers throttling.</li>
<li><strong>Green Tea GC</strong>: an experiment in Go 1.25 (<code>GOEXPERIMENT=greenteagc</code>) and the default since Go 1.26. It scans small objects with better locality; the Go team expected 10-40% less GC overhead in GC-heavy programs. Measure your own service before and after.</li>
<li>The cheapest GC tuning is allocating less: reuse buffers, pre-size slices and maps, avoid needless <code>[]byte</code>/<code>string</code> conversions, and check <code>-benchmem</code>.</li>
</ul>`,
      `<p>ה-GC של Go הוא concurrent mark-and-sweep. בכל מחזור יש שני רגעים של stop-the-world, בדרך כלל עשרות עד מאות מיקרו-שניות. אם לשירות Go יש latency שנראה כמו GC, זה כמעט אף פעם לא ה-pause:</p>
${GO_GCTRACE}
<ul>
<li><strong>Mark assist</strong>: goroutine שמקצה זיכרון בזמן שה-marking רץ מגויסת לעשות עבודת marking ביחס להקצאות שלה. handlers חמים שמקצים הרבה נהיים איטיים יותר בכל מחזור.</li>
<li><strong>CPU</strong>: ה-marking ברקע לוקח 25% מ-GOMAXPROCS. כש-GOMAXPROCS גבוה מדי ביחס ל-limit, גם העבודה הזאת שורפת את ה-quota וגורמת ל-throttling.</li>
<li><strong>Green Tea GC</strong>: ניסוי ב-Go 1.25 (<code>GOEXPERIMENT=greenteagc</code>), וברירת המחדל מאז Go 1.26. הוא סורק אובייקטים קטנים עם locality טובה יותר, וצוות Go ציפה ל-10-40% פחות תקורת GC בתוכנות שמעמיסות על ה-GC. תמדוד את השירות שלך לפני ואחרי.</li>
<li>הכיול הכי זול ל-GC הוא להקצות פחות: להשתמש שוב ב-buffers, להקצות מראש slices ו-maps בגודל הנכון, להימנע מהמרות מיותרות בין <code>[]byte</code> ל-<code>string</code>, ולבדוק עם <code>-benchmem</code>.</li>
</ul>`),

    sec("pprof over a port-forward", "pprof דרך port-forward",
      `${GO_PPROF2}
<ul>
<li><strong>inuse_space</strong> (the heap default) answers "who holds memory now"; <strong>alloc_space</strong> answers "who creates garbage", which is what drives GC CPU.</li>
<li><code>-diff_base</code> between two snapshots is the fastest leak finder: whatever grew is at the top.</li>
<li>A CPU profile shows time on CPU only. Time spent throttled or blocked is invisible there; for that use <code>/debug/pprof/trace</code>, the <code>block</code> and <code>mutex</code> profiles, or the cgroup's <code>cpu.stat</code>.</li>
<li>Keep the pprof listener on localhost or an admin port behind NetworkPolicy: profiles expose code paths and can cost CPU while they run.</li>
</ul>`,
      `${GO_PPROF2}
<ul>
<li><strong>inuse_space</strong> (ברירת המחדל של heap) עונה על "מי מחזיק זיכרון עכשיו". <strong>alloc_space</strong> עונה על "מי מייצר זבל", וזה מה שמניע את ה-CPU של ה-GC.</li>
<li>הדגל <code>-diff_base</code> בין שני snapshots הוא הדרך הכי מהירה למצוא דליפה: מה שגדל נמצא למעלה.</li>
<li>CPU profile מראה רק זמן על ה-CPU. זמן שבו התהליך היה ב-throttling או חסום לא מופיע שם. לזה משתמשים ב-<code>/debug/pprof/trace</code>, בפרופילים <code>block</code> ו-<code>mutex</code>, או ב-<code>cpu.stat</code> של ה-cgroup.</li>
<li>תשאיר את ה-listener של pprof על localhost או על פורט admin מאחורי NetworkPolicy: profiles חושפים מסלולי קוד, ויכולים לעלות CPU בזמן שהם רצים.</li>
</ul>`),

    sec("Goroutine leaks", "דליפות goroutines",
      `${GO_LEAK}
<ul>
<li>The usual suspects: a send or receive nobody will ever match (above), a loop on a ticker or channel with no <code>case &lt;-ctx.Done()</code>, an HTTP response body that is never closed (its connection goroutines stay), and a worker pool whose input channel is never closed.</li>
<li>Detection in production: graph <code>go_goroutines</code>. Flat traffic with a rising line is a leak; one huge group in <code>debug=1</code> output tells you the line.</li>
<li>Go 1.26 adds an experimental <code>goroutineleak</code> profile in runtime/pprof (build with <code>GOEXPERIMENT=goroutineleakprofile</code>) that reports goroutines blocked on something no other goroutine can reach.</li>
</ul>`,
      `${GO_LEAK}
<ul>
<li>החשודים הרגילים: send או receive שאף אחד לא יתאים לו לעולם (כמו למעלה), לולאה על ticker או על channel בלי <code>case &lt;-ctx.Done()</code>, body של תשובת HTTP שאף פעם לא נסגר (ה-goroutines של החיבור נשארות), ו-worker pool שה-channel של הקלט שלו אף פעם לא נסגר.</li>
<li>זיהוי בפרודקשן: גרף של <code>go_goroutines</code>. תעבורה שטוחה עם קו שעולה זו דליפה, וקבוצה אחת ענקית בפלט של <code>debug=1</code> מראה לך את השורה.</li>
<li>ב-Go 1.26 נוסף פרופיל ניסיוני בשם <code>goroutineleak</code> ב-runtime/pprof (בונים עם <code>GOEXPERIMENT=goroutineleakprofile</code>). הוא מדווח על goroutines שחסומות על משהו שאף goroutine אחרת לא יכולה להגיע אליו.</li>
</ul>`),

    sec("Static binaries, CGO_ENABLED=0 and distroless", "binaries סטטיים, CGO_ENABLED=0 ו-distroless",
      `${GO_STATIC}
<table>
<tr><th>Base image</th><th>Contains</th><th>Fits</th></tr>
<tr><td><code>scratch</code></td><td>nothing: add CA certs, tzdata and a user yourself</td><td>teams that want zero bytes and own the details</td></tr>
<tr><td><code>gcr.io/distroless/static-debian12:nonroot</code></td><td>CA certs, tzdata, <code>/etc/passwd</code> with uid 65532, no shell</td><td>the default for <code>CGO_ENABLED=0</code> Go</td></tr>
<tr><td><code>gcr.io/distroless/base-debian12</code></td><td>the above plus glibc and libssl</td><td>binaries that need cgo</td></tr>
<tr><td><code>alpine</code></td><td>musl, busybox shell, apk</td><td>when you want a shell; cgo must then be built against musl</td></tr>
</table>
<p>With <code>CGO_ENABLED=0</code> Go uses its own DNS resolver (it reads <code>/etc/resolv.conf</code>, so Kubernetes <code>ndots:5</code> still applies) and its own user lookup. You lose only what really needs C: SQLite via mattn/go-sqlite3, some Kerberos and GPU libraries.</p>`,
      `${GO_STATIC}
<table>
<tr><th>Base image</th><th>מה יש בו</th><th>מתאים ל</th></tr>
<tr><td><code>scratch</code></td><td>כלום: CA certs, tzdata ומשתמש מוסיפים לבד</td><td>צוותים שרוצים אפס בתים ולוקחים אחריות על הפרטים</td></tr>
<tr><td><code>gcr.io/distroless/static-debian12:nonroot</code></td><td>CA certs, tzdata, <code>/etc/passwd</code> עם uid 65532, בלי shell</td><td>ברירת המחדל ל-Go עם <code>CGO_ENABLED=0</code></td></tr>
<tr><td><code>gcr.io/distroless/base-debian12</code></td><td>כל מה שלמעלה ועוד glibc ו-libssl</td><td>binaries שצריכים cgo</td></tr>
<tr><td><code>alpine</code></td><td>musl, shell של busybox ו-apk</td><td>כשאתה רוצה shell; אז את ה-cgo צריך לבנות מול musl</td></tr>
</table>
<p>עם <code>CGO_ENABLED=0</code> ה-Go משתמש ב-DNS resolver משלו (הוא קורא את <code>/etc/resolv.conf</code>, ולכן ה-<code>ndots:5</code> של Kubernetes עדיין חל) ובחיפוש משתמשים משלו. מאבדים רק את מה שבאמת צריך C: SQLite דרך mattn/go-sqlite3, וכמה ספריות של Kerberos ושל GPU.</p>`)
  ],
  diagram: `Pod: limits.cpu=1500m  limits.memory=512Mi        node: 64 cores
  cpu.max "150000 100000" --> Go 1.25+: GOMAXPROCS = max(2, ceil(1.5)) = 2   (re-checked every 1s)
                              Go <=1.24: GOMAXPROCS = 64  -> throttling, bad p99
  GOMEMLIMIT=460MiB --> GC runs earlier as Go memory nears 460MiB (soft) --> no OOMKill on bursts
  :6060 localhost  <-- kubectl port-forward <-- go tool pprof (profile | heap | goroutine | trace)
  CGO_ENABLED=0 static ELF --> distroless/static:nonroot (CA certs, tzdata, uid 65532, no shell)`,
  handsOn: [
    { cmd: "docker run --rm --cpus=1.5 -v $PWD:/src -w /src golang:1.26 go run ./cmd/printprocs", what: b("Run a tiny program that prints runtime.GOMAXPROCS(0) and runtime.NumCPU() under a 1.5-CPU limit. Then add -e GOMAXPROCS=8, and try a go.mod with an older go line, to see each rule in action.", "להריץ תוכנית קטנה שמדפיסה את runtime.GOMAXPROCS(0) ואת runtime.NumCPU() תחת limit של 1.5 CPU. אחר כך להוסיף -e GOMAXPROCS=8, ולנסות go.mod עם שורת go ישנה, כדי לראות כל כלל בפעולה.") },
    { cmd: "GODEBUG=gctrace=1 GOMEMLIMIT=200MiB ./api 2>&1 | grep '^gc' & hey -z 60s -c 50 http://localhost:8080/items/1", what: b("Load the service with a low memory limit and watch the GC run more often as the heap nears 200 MiB: the goal, the assist time and the GC CPU percentage all move.", "להעמיס על השירות עם מגבלת זיכרון נמוכה ולראות את ה-GC רץ יותר ויותר ככל שה-heap מתקרב ל-200 MiB: ה-goal, זמן ה-assist ואחוז ה-CPU של ה-GC כולם זזים.") },
    { cmd: "kubectl port-forward deploy/api 6060 & sleep 2; curl -so h1.pb.gz localhost:6060/debug/pprof/heap; sleep 300; curl -so h2.pb.gz localhost:6060/debug/pprof/heap; go tool pprof -top -diff_base h1.pb.gz h2.pb.gz | head -15", what: b("Take two heap snapshots five minutes apart from a live Pod and print what grew.", "לקחת שני snapshots של ה-heap מ-Pod חי, בהפרש של חמש דקות, ולהדפיס מה גדל.") }
  ],
  mnemonic: b("PROCS from the limit, MEMLIMIT under the limit, pprof through the forward, CGO off for a static box.",
              "ה-PROCS מה-limit, ה-MEMLIMIT מתחת ל-limit, pprof דרך ה-port-forward, ו-CGO כבוי בשביל קופסה סטטית."),
  pitfalls: [
    b("Assuming Go 1.25 fixed GOMAXPROCS while go.mod still says an older <code>go</code> version, or while a <code>GOMAXPROCS</code> env var from an old Helm chart overrides it. Log the value at startup.", "להניח ש-Go 1.25 תיקן את GOMAXPROCS בזמן שב-go.mod עדיין כתובה גרסת <code>go</code> ישנה, או שמשתנה <code>GOMAXPROCS</code> מ-Helm chart ישן דורס אותו. תדפיס את הערך ללוג בעלייה."),
    b("GOMEMLIMIT equal to the container limit (no headroom for non-Go memory, cgo and the binary) or <code>GOGC=off</code> with a big live heap: the GC thrashes at ~50% CPU and the Pod is OOMKilled anyway.", "להגדיר GOMEMLIMIT שווה למגבלת ה-container (בלי מרווח לזיכרון שאינו של Go, ל-cgo ול-binary), או <code>GOGC=off</code> עם live heap גדול: ה-GC מתחבט על בערך 50% CPU וה-Pod מקבל OOMKill בכל מקרה."),
    b("Exposing <code>net/http/pprof</code> on the public mux by importing it next to <code>http.DefaultServeMux</code>: anyone can pull profiles and burn your CPU.", "לחשוף את <code>net/http/pprof</code> על ה-mux הציבורי, כי עשו לו import ליד <code>http.DefaultServeMux</code>: כל אחד יכול למשוך profiles ולשרוף לך CPU."),
    b("Building with cgo on (the default with gcc present) and shipping on scratch or distroless/static: <code>exec /app: no such file or directory</code>. Set <code>CGO_ENABLED=0</code> explicitly in the Dockerfile.", "לבנות עם cgo דלוק (ברירת המחדל כשיש gcc) ולשלוח על scratch או על distroless/static: מקבלים <code>exec /app: no such file or directory</code>. תגדיר <code>CGO_ENABLED=0</code> במפורש ב-Dockerfile.")
  ],
  interview: [
    { q: b("A Go service on 64-core nodes with a 2-CPU limit has bad p99 latency while average CPU is 30%. What do you suspect and how do you prove it?", "לשירות Go על nodes עם 64 cores ו-limit של 2 CPU יש p99 גרוע בזמן שה-CPU הממוצע הוא 30%. מה אתה חושד, ואיך אתה מוכיח?"),
      a: b("GOMAXPROCS = 64 (Go 1.24 or older, or an old go.mod line, or no automaxprocs). 64 Ps plus GC workers burn the 200 ms per 100 ms quota early in each period and the process is throttled for the rest. Proof: container_cpu_cfs_throttled_periods_total / periods is high, cpu.stat nr_throttled grows, and the startup log or /sched/gomaxprocs:threads shows 64. Fix: Go 1.25+ with the go line updated, or automaxprocs, or GOMAXPROCS from limits.cpu; then compare p99.",
           "הערך של GOMAXPROCS הוא 64 (גרסת Go 1.24 ומטה, או שורת go ישנה ב-go.mod, או שאין automaxprocs). 64 Ps ועוד ה-workers של ה-GC שורפים את ה-quota של 200 ms לכל 100 ms מוקדם בכל תקופה, והתהליך ב-throttling בשאר הזמן. ההוכחה: היחס container_cpu_cfs_throttled_periods_total חלקי periods גבוה, nr_throttled ב-cpu.stat עולה, והלוג בעלייה (או /sched/gomaxprocs:threads) מראה 64. התיקון: Go 1.25 ומעלה עם שורת go מעודכנת, או automaxprocs, או GOMAXPROCS לפי limits.cpu. אחר כך משווים את ה-p99.") },
    { q: b("The Pod is OOMKilled even though GOMEMLIMIT is set. Give three reasons.", "ה-Pod מקבל OOMKill למרות ש-GOMEMLIMIT מוגדר. תן שלוש סיבות."),
      a: b("1) The live heap really exceeds the limit (a leak or an undersized Pod); the GC caps itself near 50% CPU and lets memory grow. 2) Memory outside the Go runtime: cgo allocations, mmap'd files, a sidecar sharing the limit's math wrongly, or the limit set equal to the container limit with no headroom. 3) A goroutine leak: stacks count, but thousands of blocked goroutines also pin heap objects. I check heap vs RSS, go_goroutines, and a heap diff in pprof.",
           "1) ה-live heap באמת גדול מהמגבלה (דליפה, או Pod קטן מדי). ה-GC מגביל את עצמו לבערך 50% CPU ונותן לזיכרון לגדול. 2) זיכרון מחוץ ל-runtime של Go: הקצאות של cgo, קבצים ב-mmap, או מגבלה שהוגדרה שווה ל-limit של ה-container בלי מרווח. 3) דליפת goroutines: ה-stacks נספרים, אבל אלפי goroutines חסומות גם מחזיקות אובייקטים ב-heap. אני בודק heap מול RSS, את go_goroutines, ו-diff של heap ב-pprof.") },
    { q: b("Your new Go image on distroless/static fails with 'exec /app: no such file or directory', but the file is there. Why?", "ה-image החדש של Go על distroless/static נכשל עם 'exec /app: no such file or directory', אבל הקובץ שם. למה?"),
      a: b("The binary is dynamically linked: cgo was on during the build (the default when a C compiler exists, and net or os/user pull it in), so the kernel looks for the ELF interpreter /lib64/ld-linux-x86-64.so.2, which the image lacks, and reports ENOENT. Fix: build with CGO_ENABLED=0 (check with ldd or <code>go version -m</code>), or use distroless/base if cgo is really needed.",
           "ה-binary מקושר דינמית: cgo היה דלוק בזמן ה-build (ברירת המחדל כשיש קומפיילר C, ו-net או os/user מושכים אותו פנימה). לכן ה-kernel מחפש את ה-ELF interpreter, הקובץ /lib64/ld-linux-x86-64.so.2, שאין ב-image, ומחזיר ENOENT. התיקון: לבנות עם CGO_ENABLED=0 (לבדוק עם ldd או עם <code>go version -m</code>), או להשתמש ב-distroless/base אם באמת צריך cgo.") }
  ],
  quiz: [
    { q: b("Go 1.26, go.mod says go 1.26, Pod limit 500m on a 16-core node, no GOMAXPROCS env. What is GOMAXPROCS?", "גרסת Go 1.26, ב-go.mod כתוב go 1.26, ל-Pod יש limit של 500m על node עם 16 cores, ואין משתנה GOMAXPROCS. מה הערך של GOMAXPROCS?"),
      options: [b("1", "1"), b("2", "2"), b("16", "16"), b("0.5, rounded to 1", "0.5, מעוגל ל-1")], answer: 1,
      explain: b("The cgroup limit wins over 16 CPUs, but the runtime never picks less than 2 unless the machine has fewer than 2 CPUs.", "מגבלת ה-cgroup גוברת על 16 ה-CPUs, אבל ה-runtime אף פעם לא בוחר פחות מ-2, אלא אם יש למכונה פחות מ-2 CPUs.") },
    { q: b("Go 1.25+, a Pod with CPU request 1 and no CPU limit on a 32-core node. Default GOMAXPROCS?", "Go 1.25 ומעלה, Pod עם CPU request של 1 ובלי CPU limit על node עם 32 cores. מה ה-GOMAXPROCS כברירת מחדל?"),
      options: [b("1", "1"), b("2", "2"), b("32", "32"), b("It fails to start", "הוא לא עולה")], answer: 2,
      explain: b("Only the CPU limit (cgroup bandwidth) is considered; requests are ignored. With no limit, it is the logical CPU count.", "רק ה-CPU limit (ה-bandwidth של ה-cgroup) נלקח בחשבון, ו-requests לא. בלי limit הוא שווה למספר ה-CPUs הלוגיים.") },
    { q: b("Live heap is 300 MiB, GOGC=100, no GOMEMLIMIT. Roughly when does the next GC start?", "ה-live heap הוא 300 MiB, GOGC=100, ואין GOMEMLIMIT. בערך מתי מתחיל ה-GC הבא?"),
      options: [b("At 330 MiB", "ב-330 MiB"), b("At ~600 MiB", "בערך ב-600 MiB"), b("At 400 MiB", "ב-400 MiB"), b("Every 2 minutes regardless", "כל 2 דקות בלי קשר")], answer: 1,
      explain: b("Goal ≈ live × (1 + GOGC/100) = 300 × 2. (A forced GC also runs every 2 minutes if none happened, but the heap goal is the main trigger.)", "ה-goal שווה בערך ל-live × (1 + GOGC/100), כלומר 300 × 2. (יש גם GC כפוי כל 2 דקות אם לא היה אחד, אבל ה-goal של ה-heap הוא הטריגר העיקרי.)") },
    { q: b("In the leaky <code>lookup</code> function above, what is the smallest fix that stops the goroutine leak?", "בפונקציה <code>lookup</code> שדולפת למעלה, מה התיקון הכי קטן שעוצר את דליפת ה-goroutines?"),
      options: [b("Add runtime.GC() after the select", "להוסיף runtime.GC() אחרי ה-select"), b("Make the channel buffered with capacity 1", "להפוך את ה-channel ל-buffered עם קיבולת 1"), b("Close the channel in the caller", "לסגור את ה-channel אצל הקורא"), b("Raise GOMAXPROCS", "להעלות את GOMAXPROCS")], answer: 1,
      explain: b("With one buffer slot the send completes even if nobody receives, so the goroutine returns. Closing the channel from the receiver side would make the sender panic.", "עם מקום אחד ב-buffer ה-send מסתיים גם אם אף אחד לא מקבל, וה-goroutine חוזרת. סגירה של ה-channel מצד המקבל הייתה גורמת ל-panic אצל השולח.") }
  ],
  related: ["lang-go-hands-on", "go-concurrency", "runtime-threads-in-containers", "k8s-resources", "docker-images", "container-security", "k8s-debugging", "go-http-server-internals"]
});

})();
