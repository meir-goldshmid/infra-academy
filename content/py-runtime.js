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
  intro: b(`<p>Customers complain that the orders page is slow, sometimes almost a second. You open the service's dashboard and see a flat 80 ms per request and CPU at 40%. The application says it's fast, the customers say it isn't, and both are right.</p>
<p>The missing time is spent before your code starts. A request to a Python service passes through several waiting lines, and most dashboards don't show them. We'll follow one request from the load balancer to your handler, see how many requests a service can hold at once, calculate the number of Pods it needs, and finally measure the wait itself. By the end you'll know where those 820 ms are.</p>`,
    `<p>לקוחות מתלוננים שדף ההזמנות איטי, לפעמים כמעט שנייה. אתה פותח את ה-dashboard של השירות ורואה קו שטוח של 80 ms לבקשה, ו-CPU על 40%. האפליקציה אומרת שהיא מהירה, הלקוחות אומרים שלא, ושני הצדדים צודקים.</p>
<p>הזמן החסר עובר לפני שהקוד שלך מתחיל. בקשה לשירות Python עוברת דרך כמה תורים, ורוב ה-dashboards לא מראים אותם. נעקוב אחרי בקשה אחת מה-load balancer ועד ה-handler שלך, נראה כמה בקשות שירות מחזיק בבת אחת, נחשב כמה Pod-ים הוא צריך, ובסוף נמדוד את ההמתנה עצמה. כשתסיים תדע איפה נמצאות 820 ה-ms האלה.</p>`),
  analogy: b("A restaurant on a Friday night. The host at the door (the LB) seats you in the waiting area (the accept queue). Each waiter (a worker) takes one table at a time, or, if he is a gthread waiter, juggles eight tables but there is only one pen to write orders (the GIL). The async waiter takes a hundred orders because he never stands at the kitchen waiting, unless one table makes him peel potatoes himself (a blocking call), and then the whole section starves. The kitchen's stopwatch (gunicorn's duration) starts when the order reaches the kitchen, not when you sat down.",
             "מסעדה ביום שישי בערב. המארחת בכניסה (ה-LB) מושיבה אותך באזור ההמתנה (תור ה-accept). כל מלצר (worker) מטפל בשולחן אחד בכל פעם. מלצר מסוג gthread מלהטט בין שמונה שולחנות, אבל יש רק עט אחד לרשום הזמנות (ה-GIL). המלצר ה-async לוקח מאה הזמנות, כי הוא אף פעם לא עומד ומחכה ליד המטבח. אלא אם שולחן אחד גורם לו לקלף תפוחי אדמה בעצמו (קריאה חוסמת), ואז כל האזור שלו מורעב. שעון העצר של המטבח (ה-duration של gunicorn) מתחיל כשההזמנה מגיעה למטבח, לא כשהתיישבת."),
  sections: [
    sec("Following one request to your handler", "עוקבים אחרי בקשה אחת עד ה-handler",
      `<p>Take one <code>GET /orders/42</code> on its way into a Flask or FastAPI Pod. It makes five stops:</p>
<ol>
<li><strong>The LB or ingress</strong> picks a Pod IP, and uses an open TCP connection to it or opens a new one.</li>
<li><strong>The kernel</strong> completes the TCP handshake and puts the connection in the <strong>accept queue</strong> of the listening socket, also called the backlog.</li>
<li><strong>A gunicorn worker</strong> calls <code>accept()</code> and takes the connection.</li>
<li><strong>Something inside the worker</strong> runs the request: the process itself (sync), a thread from a pool (gthread), or a task on an event loop (uvicorn).</li>
<li><strong>The application</strong> is called, as <code>app(environ, start_response)</code> in WSGI or <code>await app(scope, receive, send)</code> in ASGI. Then come the middleware, the router and your handler, which may itself wait for the DB pool or for another service.</li>
</ol>
<p>The third stop surprises many people. The gunicorn master isn't a proxy and never reads your request. It opens the socket, forks workers that share it, watches their heartbeats and replaces the dead ones. You can see this from inside the Pod. Look for one socket with several processes on it, and at the <code>Recv-Q</code> column:</p>
${PY_ACCEPT}
<p><code>Recv-Q</code> is 0, so right now nobody is waiting at the door. When it stays above zero, all the workers are busy. The two counters below it tell you something worse: if they grow, the queue was full and the kernel dropped connections.</p>
<p>The servers themselves (WSGI or ASGI, gunicorn, uvicorn or granian) are compared in <a href="#/lesson/python-web-frameworks">Flask vs FastAPI vs Django</a>. Here we stay with the request and ask how many like it a worker can take.</p>`,
      `<p>קח בקשת <code>GET /orders/42</code> אחת בדרך לתוך Pod של Flask או FastAPI. היא עוצרת בחמש תחנות:</p>
<ol>
<li><strong>ה-LB או ה-ingress</strong> בוחר IP של Pod, ומשתמש בחיבור TCP שכבר פתוח אליו או פותח חדש.</li>
<li><strong>ה-kernel</strong> משלים את ה-handshake של TCP ומכניס את החיבור ל-<strong>accept queue</strong> של ה-socket המאזין, שנקרא גם backlog.</li>
<li><strong>worker של gunicorn</strong> קורא ל-<code>accept()</code> ולוקח את החיבור.</li>
<li><strong>משהו בתוך ה-worker</strong> מריץ את הבקשה: התהליך עצמו (sync), thread מתוך pool (gthread), או task על event loop (uvicorn).</li>
<li><strong>האפליקציה</strong> נקראת, ב-WSGI בצורה <code>app(environ, start_response)</code> וב-ASGI בצורה <code>await app(scope, receive, send)</code>. אחר כך באים ה-middleware, ה-router וה-handler שלך, שאולי בעצמו מחכה ל-pool של ה-DB או לשירות אחר.</li>
</ol>
<p>התחנה השלישית מפתיעה הרבה אנשים. ה-master של gunicorn הוא לא proxy, והוא אף פעם לא קורא את הבקשה שלך. הוא פותח את ה-socket, עושה fork ל-workers שחולקים אותו, עוקב אחרי ה-heartbeat שלהם ומחליף את מי שמת. אפשר לראות את זה מתוך ה-Pod. חפש socket אחד שיושבים עליו כמה תהליכים, והסתכל על העמודה <code>Recv-Q</code>:</p>
${PY_ACCEPT}
<p>הערך של <code>Recv-Q</code> הוא 0, כלומר כרגע אף אחד לא מחכה בדלת. כשהוא נשאר מעל אפס, כל ה-workers עסוקים. שני המונים שמתחתיו מספרים על משהו גרוע יותר: אם הם גדלים, התור היה מלא וה-kernel זרק חיבורים.</p>
<p>השרתים עצמם (WSGI או ASGI, וגם gunicorn, uvicorn ו-granian) מושווים בשיעור על <a href="#/lesson/python-web-frameworks">Flask מול FastAPI מול Django</a>. כאן נישאר עם הבקשה ונשאל כמה כמוה worker אחד יכול לקחת.</p>`),

    sec("How many requests fit in one worker", "כמה בקשות נכנסות ב-worker אחד",
      `<p>It depends on what the worker uses to run a request. Compare the third column, how many requests fit in one process, with the fourth, what a single slow call does to the others:</p>
<table>
<tr><th>Stack</th><th>Unit of concurrency</th><th>In flight per process</th><th>One slow or blocking call</th><th>Fits</th></tr>
<tr><td>Flask + gunicorn <code>sync</code></td><td>the process</td><td>1</td><td>blocks only that worker</td><td>CPU-light apps behind a buffering proxy</td></tr>
<tr><td>Flask/Django + <code>gthread</code></td><td>OS thread</td><td><code>--threads</code> (e.g. 8)</td><td>holds one thread; CPU work competes for the GIL</td><td>sync code that mostly waits on DB/HTTP</td></tr>
<tr><td>FastAPI + uvicorn (or <code>uvicorn_worker.UvicornWorker</code>)</td><td>asyncio task</td><td>hundreds (cap with <code>--limit-concurrency</code>)</td><td>in <code>async def</code>: freezes every task on the loop. In <code>def</code>: takes one of 40 threadpool slots</td><td>async I/O, streaming, WebSockets</td></tr>
<tr><td>Django under ASGI (uvicorn, daphne, granian)</td><td>task; sync views run in a thread via <code>sync_to_async</code></td><td>many for async views</td><td>sync views and sync middleware pay a thread hop (about 1 ms per Django's docs)</td><td>Django that needs async views or WebSockets</td></tr>
</table>
<p>From top to bottom the capacity of a process grows, and so does the damage of one bad call. A sync worker holds one request, so a slow call hurts only that worker. A uvicorn process holds hundreds, and a blocking call in the wrong place stops all of them.</p>
<p>Each type also has its own waiting behaviour. A <strong>sync</strong> worker doesn't support persistent connections, so it ignores <code>--keep-alive</code>. A client that sends its body slowly holds the whole worker, and that's why gunicorn's documentation asks for a buffering proxy such as nginx in front of it.</p>
<p>A <strong>gthread</strong> worker accepts up to <code>--worker-connections</code> connections (1000 by default) and keeps them in a queue for its threads. That queue lives inside the process, so <code>ss</code> doesn't show it. Remember it, because it's one of the places where our 820 ms can hide.</p>
<p>Recent gunicorn versions also have a native <code>-k asgi</code> worker, but most FastAPI services in production still run uvicorn directly or through its worker class.</p>
<p>The table says "blocks" and "freezes". Let's see what that looks like.</p>`,
      `<p>זה תלוי במה שה-worker משתמש בו כדי להריץ בקשה. השווה את העמודה השלישית, כמה בקשות נכנסות בתהליך אחד, לעמודה הרביעית, מה קריאה איטית אחת עושה לאחרות:</p>
<table>
<tr><th>Stack</th><th>יחידת מקביליות</th><th>בקשות בטיפול לכל תהליך</th><th>קריאה איטית או חוסמת אחת</th><th>מתאים ל</th></tr>
<tr><td>Flask + gunicorn <code>sync</code></td><td>התהליך</td><td>1</td><td>חוסמת רק את ה-worker הזה</td><td>אפליקציות עם מעט CPU מאחורי proxy שעושה buffering</td></tr>
<tr><td>Flask/Django + <code>gthread</code></td><td>thread של מערכת ההפעלה</td><td><code>--threads</code> (למשל 8)</td><td>תופסת thread אחד; עבודת CPU מתחרה על ה-GIL</td><td>קוד sync שרוב הזמן מחכה ל-DB או ל-HTTP</td></tr>
<tr><td>FastAPI + uvicorn (או <code>uvicorn_worker.UvicornWorker</code>)</td><td>task של asyncio</td><td>מאות (מגבילים עם <code>--limit-concurrency</code>)</td><td>בתוך <code>async def</code> היא מקפיאה כל task על ה-loop. בתוך <code>def</code> היא תופסת אחד מ-40 המקומות של ה-threadpool</td><td>I/O אסינכרוני, streaming ו-WebSockets</td></tr>
<tr><td>Django תחת ASGI (uvicorn, daphne, granian)</td><td>task; views מסוג sync רצים ב-thread דרך <code>sync_to_async</code></td><td>הרבה, ל-views אסינכרוניים</td><td>views ו-middleware מסוג sync משלמים על מעבר thread (בערך 1 ms לפי התיעוד של Django)</td><td>Django שצריך views אסינכרוניים או WebSockets</td></tr>
</table>
<p>ככל שיורדים בטבלה הקיבולת של תהליך גדלה, ואיתה הנזק של קריאה גרועה אחת. worker מסוג sync מחזיק בקשה אחת, ולכן קריאה איטית פוגעת רק בו. תהליך uvicorn מחזיק מאות, וקריאה חוסמת במקום הלא נכון עוצרת את כולן.</p>
<p>לכל סוג יש גם התנהגות המתנה משלו. worker מסוג <strong>sync</strong> לא תומך בחיבורים קבועים, ולכן הוא מתעלם מ-<code>--keep-alive</code>. לקוח ששולח את ה-body לאט תופס את כל ה-worker, ולכן התיעוד של gunicorn מבקש לשים לפניו proxy שעושה buffering, כמו nginx.</p>
<p>worker מסוג <strong>gthread</strong> מקבל עד <code>--worker-connections</code> חיבורים (ברירת המחדל היא 1000) ומחזיק אותם בתור בשביל ה-threads שלו. התור הזה חי בתוך התהליך, ולכן <code>ss</code> לא מראה אותו. זכור אותו, כי הוא אחד המקומות שבהם 820 ה-ms שלנו יכולות להתחבא.</p>
<p>לגרסאות החדשות של gunicorn יש גם worker מובנה מסוג <code>-k asgi</code>, אבל רוב שירותי ה-FastAPI בפרודקשן עדיין מריצים uvicorn ישירות או דרך ה-worker class שלו.</p>
<p>בטבלה כתוב "חוסם" ו"מקפיא". בוא נראה איך זה נראה.</p>`),

    sec("One slow neighbour: the GIL and the event loop", "שכן איטי אחד: ה-GIL וה-event loop",
      `<p>A single request can slow down others in the same process, in two different ways. The first half of this sample shows threads and the second half shows an event loop. In each one, look for who has to wait:</p>
${PY_GIL}
<p>With <strong>threads</strong> (gthread, or a plain <code>def</code> endpoint in FastAPI) the reason is the GIL, the lock that lets only one thread run Python bytecode at a time. A thread that waits for the network releases it, so 8 threads that wait for Postgres don't disturb each other. A request that is busy with the CPU competes with its neighbours, and they get slower. The free-threaded builds of Python (3.13 and later) remove this lock, with some reservations that <a href="#/lesson/py-gil-free-threading">the GIL lesson</a> explains.</p>
<p>With an <strong>event loop</strong> it's more extreme, because everybody shares one thread and nobody is interrupted. Each <code>await</code> lets other tasks run. Code without an <code>await</code> runs alone until it ends: a synchronous library, a large <code>json.loads</code>, a regex on 5 MB.</p>
<p>The unpleasant part is <code>/healthz</code>. It's served by the same loop, so it freezes too, the liveness probe fails, and the kubelet restarts a Pod that was only busy. The last lines of the sample show how to find such a call, and <a href="#/lesson/py-asyncio-deep">asyncio in depth</a> continues from there.</p>
<p>Our dashboard shows a steady 80 ms, so a slow neighbour isn't the whole story. Let's move to the connections around the worker.</p>`,
      `<p>בקשה אחת יכולה להאט אחרות באותו תהליך, בשתי דרכים שונות. החצי הראשון של הדוגמה מראה threads, והחצי השני מראה event loop. בכל אחד מהם חפש מי צריך לחכות:</p>
${PY_GIL}
<p>עם <strong>threads</strong> (גם gthread וגם endpoint רגיל עם <code>def</code> ב-FastAPI) הסיבה היא ה-GIL, המנעול שנותן רק ל-thread אחד להריץ bytecode של Python בכל רגע. thread שמחכה לרשת משחרר אותו, ולכן 8 threads שמחכים ל-Postgres לא מפריעים זה לזה. בקשה שעסוקה ב-CPU מתחרה בשכנות שלה, והן נעשות איטיות יותר. ה-builds של Python בלי GIL (מגרסה 3.13 ואילך) מבטלים את המנעול הזה, עם כמה הסתייגויות ש<a href="#/lesson/py-gil-free-threading">השיעור על ה-GIL</a> מסביר.</p>
<p>עם <strong>event loop</strong> זה קיצוני יותר, כי כולם חולקים thread אחד ואף אחד לא נקטע. כל <code>await</code> נותן ל-tasks אחרים לרוץ. קוד בלי <code>await</code> רץ לבד עד שהוא מסתיים: ספרייה סינכרונית, <code>json.loads</code> גדול, או regex על 5 MB.</p>
<p>החלק הלא נעים הוא <code>/healthz</code>. הוא מוגש מאותו loop, ולכן גם הוא קופא, ה-liveness probe נכשל, וה-kubelet מפעיל מחדש Pod שרק היה עסוק. השורות האחרונות בדוגמה מראות איך למצוא קריאה כזאת, והשיעור על <a href="#/lesson/py-asyncio-deep">asyncio לעומק</a> ממשיך משם.</p>
<p>ה-dashboard שלנו מראה 80 ms יציבות, אז שכן איטי הוא לא כל הסיפור. נעבור לחיבורים שמסביב ל-worker.</p>`),

    sec("Two timeout rules that point in opposite directions", "שני כללי timeout שמצביעים לכיוונים הפוכים",
      `<p>Every layer on the way has its own timeout, and they were usually set by different people at different times. Here they are in order, from the client in to the database. Read the "Typical" column downwards and notice that it isn't one simple sequence:</p>
${PY_TIMEOUTS}
<p>Two different kinds of timeout are mixed here, and each has its own rule.</p>
<p><strong>The timeout of a request gets shorter on the way in.</strong> Suppose the database may take 60 s and the LB gives up after 30 s. The client has already received a 504, and your worker is still working for them. Then the client retries, and now two workers are busy with an answer that nobody will read.</p>
<p><strong>The keep-alive of an idle connection gets longer on the way in.</strong> The server side should outlive the client side. If uvicorn closes an idle connection after 5 s and the ALB believes in it for 60 s, sometimes the ALB sends a request into a socket that is just closing. The user gets a 502, and your logs show nothing, because the request never arrived.</p>
<p>One more setting looks like a solution and isn't. Increasing <code>--backlog</code> (2048 by default) gives you a longer queue, not more capacity. It turns an overload into latency. If more than a few dozen connections wait there regularly, add slots or Pods.</p>
<p>How many slots, then? This can be calculated.</p>`,
      `<p>לכל שכבה בדרך יש timeout משלה, ובדרך כלל אנשים שונים הגדירו אותם בזמנים שונים. הנה הם לפי הסדר, מהלקוח ופנימה עד ה-database. קרא את העמודה של הערך הטיפוסי מלמעלה למטה, ושים לב שזאת לא סדרה אחת פשוטה:</p>
${PY_TIMEOUTS_HE}
<p>שני סוגים שונים של timeout מעורבבים כאן, ולכל אחד יש כלל משלו.</p>
<p><strong>ה-timeout של בקשה מתקצר ככל שנכנסים פנימה.</strong> נניח שה-database יכול לקחת 60 שניות, וה-LB מוותר אחרי 30 שניות. הלקוח כבר קיבל 504, וה-worker שלך עדיין עובד בשבילו. אז הלקוח מנסה שוב, ועכשיו שני workers עסוקים בתשובה שאף אחד לא יקרא.</p>
<p><strong>ה-keep-alive של חיבור פנוי מתארך ככל שנכנסים פנימה.</strong> הצד של השרת צריך לחיות יותר מהצד של הלקוח. אם uvicorn סוגר חיבור פנוי אחרי 5 שניות, וה-ALB מאמין בו במשך 60 שניות, לפעמים ה-ALB שולח בקשה לתוך socket שבדיוק נסגר. המשתמש מקבל 502, ובלוגים שלך אין כלום, כי הבקשה אף פעם לא הגיעה.</p>
<p>הגדרה אחת נוספת נראית כמו פתרון, והיא לא. הגדלה של <code>--backlog</code> (ברירת המחדל היא 2048) נותנת תור ארוך יותר, לא קיבולת גדולה יותר. היא הופכת עומס יתר ל-latency. אם יותר מכמה עשרות חיבורים מחכים שם באופן קבוע, הוסף מקומות או Pod-ים.</p>
<p>אז כמה מקומות צריך? את זה אפשר לחשב.</p>`),

    sec("How many Pods? Little's law and the CPU", "כמה Pod-ים? החוק של Little וה-CPU",
      `<p>There are two limits, and the service has to meet both. One is the number of <strong>slots</strong>, meaning how many requests can be inside at the same time. The other is <strong>CPU</strong>. In the calculation below, find the number of Pods that each limit asks for:</p>
${PY_LITTLE}
<p>The slots alone would need only 4 Pods with gthread, and the CPU asks for 8. The larger one wins. With sync workers it's the other way round: 20 Pods because of the slots, most of them with an idle CPU.</p>
<p>The number of <strong>slots</strong> is processes × threads, or the number of in-flight tasks in an async service. Little's law gives you the average need, so plan above it, for bursts and for the slow tail.</p>
<p>The <strong>CPU</strong> need is requests per second × CPU seconds per request. Measure it under load: <code>container_cpu_usage_seconds_total</code> divided by the request rate. Don't try to solve a CPU shortage with threads. Under a CPU limit, more threads than cores add throttling and a worse p99, not throughput (see <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>).</p>
<p>For a Pod with 1 CPU these are good starting points: <code>-k gthread -w 2 --threads 8</code> for sync code that mostly waits for I/O, 1-2 sync workers for code that is heavy on CPU, and one uvicorn process for async code. Then scale with replicas, and let the HPA look at CPU <em>and</em> at queue time.</p>
<p>The last line of the calculation is easy to miss: 128 slots can also mean 128 database connections.</p>
<p>That's the theory. How do you see the wait in a running system?</p>`,
      `<p>יש שתי מגבלות, והשירות צריך לעמוד בשתיהן. אחת היא מספר ה<strong>מקומות</strong> (slots), כלומר כמה בקשות יכולות להיות בפנים בו-זמנית. השנייה היא <strong>CPU</strong>. בחישוב הבא, מצא כמה Pod-ים כל מגבלה דורשת:</p>
${PY_LITTLE}
<p>לפי המקומות לבדם היו מספיקים 4 Pod-ים עם gthread, וה-CPU דורש 8. הגדול מנצח. עם workers מסוג sync זה הפוך: 20 Pod-ים בגלל המקומות, וברובם ה-CPU עומד בלי עבודה.</p>
<p>מספר ה<strong>מקומות</strong> הוא תהליכים × threads, או מספר ה-tasks בטיפול בשירות async. החוק של Little נותן את הצורך הממוצע, אז תכנן מעליו, בשביל bursts ובשביל הזנב האיטי.</p>
<p>צריכת ה-<strong>CPU</strong> היא מספר הבקשות בשנייה × שניות ה-CPU לבקשה. מדוד אותה תחת עומס: <code>container_cpu_usage_seconds_total</code> חלקי קצב הבקשות. אל תנסה לפתור מחסור ב-CPU עם threads. תחת CPU limit, יותר threads מ-cores מוסיפים throttling ו-p99 גרוע יותר, לא throughput (ראה <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>).</p>
<p>ל-Pod עם 1 CPU אלה נקודות התחלה טובות: <code>-k gthread -w 2 --threads 8</code> לקוד sync שבעיקר מחכה ל-I/O, 1-2 workers מסוג sync לקוד כבד על ה-CPU, ותהליך uvicorn אחד לקוד async. אחר כך הגדל עם replicas, ותן ל-HPA להסתכל על CPU <em>וגם</em> על הזמן בתור.</p>
<p>את השורה האחרונה בחישוב קל לפספס: 128 מקומות יכולים להיות גם 128 חיבורים ל-database.</p>
<p>זאת התאוריה. איך רואים את ההמתנה במערכת שרצה?</p>`),

    sec("Finding the missing 820 ms", "למצוא את 820 ה-ms החסרות",
      `<p>Let's collect the places where a request can wait: the LB, the kernel's accept queue (<code>Recv-Q</code> in <code>ss</code>), the internal queue of gthread, the ready queue of the event loop, and the DB pool, where SQLAlchemy waits up to <code>pool_timeout</code>, 30 s by default. Most of these come before your handler, so a timer inside the handler can't see them.</p>
<p>The trick is to start the clock earlier. The proxy writes the time on the request when it arrives, and the application subtracts it from the current time. Look at the first and last steps of the sample, which measure two different things:</p>
${PY_QUEUE}
<p>The histogram <code>http_queue_seconds</code> is the time in the queue. gunicorn's own <code>request.duration</code> starts inside the worker, so it leaves the queue out. This is exactly the flat 80 ms from our dashboard.</p>
<p>When the queue time rises and the handler time stays flat, the problem is "not enough slots" and not "slow code". Two practical notes. The proxy and the application need synchronized clocks (NTP), so a sidecar in the same Pod is the cleanest source. And to see what the busy workers are doing at this moment, run <code>py-spy dump --pid &lt;worker pid&gt;</code>, which prints the stack of every thread without stopping the process.</p>
<p>Back to the orders page. The users see 900 ms, the handler takes 80, and the CPU is at 40%. The requests are standing in line for a free thread, so there is room for more threads per Pod, or for more Pods, and the queue time belongs on the dashboard and in the HPA from now on. The thing to remember: every arrow between the LB and your handler is a queue.</p>
<p>To continue, <a href="#/lesson/py-production-services">Python services in production</a> covers worker counts, <code>--preload</code> and shutdown.</p>`,
      `<p>נאסוף את המקומות שבהם בקשה יכולה לחכות: ה-LB, תור ה-accept של ה-kernel (העמודה <code>Recv-Q</code> ב-<code>ss</code>), התור הפנימי של gthread, תור ה-ready של ה-event loop, וה-pool של ה-DB, שבו SQLAlchemy מחכה עד <code>pool_timeout</code>, שהוא 30 שניות כברירת מחדל. רוב אלה באים לפני ה-handler שלך, ולכן טיימר בתוך ה-handler לא יכול לראות אותם.</p>
<p>הטריק הוא להפעיל את השעון מוקדם יותר. ה-proxy כותב על הבקשה את השעה שבה היא הגיעה, והאפליקציה מחסירה אותה מהשעה הנוכחית. הסתכל על הצעד הראשון ועל האחרון בדוגמה, שמודדים שני דברים שונים:</p>
${PY_QUEUE}
<p>ה-histogram בשם <code>http_queue_seconds</code> הוא הזמן בתור. המדד <code>request.duration</code> של gunicorn עצמו מתחיל בתוך ה-worker, ולכן הוא משאיר את התור בחוץ. אלה בדיוק 80 ה-ms השטוחות מה-dashboard שלנו.</p>
<p>כשהזמן בתור עולה וזמן ה-handler נשאר שטוח, הבעיה היא "אין מספיק מקומות" ולא "קוד איטי". שתי הערות מעשיות. ה-proxy והאפליקציה צריכים שעונים מסונכרנים (NTP), ולכן sidecar באותו Pod הוא המקור הנקי ביותר. וכדי לראות מה ה-workers העסוקים עושים ברגע זה, הרץ <code>py-spy dump --pid &lt;worker pid&gt;</code>, שמדפיס את ה-stack של כל thread בלי לעצור את התהליך.</p>
<p>נחזור לדף ההזמנות. המשתמשים רואים 900 ms, ה-handler לוקח 80, וה-CPU על 40%. הבקשות עומדות בתור ל-thread פנוי, אז יש מקום לעוד threads בכל Pod או לעוד Pod-ים, ומעכשיו הזמן בתור נמצא ב-dashboard וב-HPA. מה לזכור: כל חץ בין ה-LB ל-handler שלך הוא תור.</p>
<p>כדי להמשיך, השיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a> עוסק במספר ה-workers, ב-<code>--preload</code> ובכיבוי מסודר.</p>`)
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
  intro: b(`<p>You wrote a small cleanup script. It runs perfectly in your terminal, so you add it to cron and go home. In the morning the log has one line, repeated all night: <code>ModuleNotFoundError: No module named 'requests'</code>. The package is installed, you can see it. Which Python did cron run?</p>
<p>Questions like this come back in different clothes: a tool that breaks after an upgrade, an image that builds for twelve minutes, "it works on my laptop". All of them are about what an environment isolates and what it doesn't. In this lesson we'll go up the levels of isolation one by one, open a venv to see what's inside, and then solve the classic failures, starting with yours.</p>`,
    `<p>כתבת סקריפט ניקוי קטן. הוא רץ מצוין בטרמינל שלך, אז הוספת אותו ל-cron והלכת הביתה. בבוקר יש ב-log שורה אחת שחוזרת כל הלילה: <code>ModuleNotFoundError: No module named 'requests'</code>. החבילה מותקנת, אתה רואה אותה. איזה Python הריץ cron?</p>
<p>שאלות כאלה חוזרות בתחפושות שונות: כלי שנשבר אחרי שדרוג, image שנבנה שתים עשרה דקות, "אצלי בלפטופ זה עובד". בכולן השאלה היא מה סביבה מבודדת ומה לא. בשיעור הזה נעלה ברמות הבידוד אחת אחת, נפתח venv ונראה מה יש בפנים, ואז נפתור את התקלות הקלאסיות, ונתחיל בשלך.</p>`),
  analogy: b("Python packages are tools in a workshop. Installing globally is throwing everything on one shared bench: someone's new drill bit replaces yours. A venv is a personal toolbox that still uses the shop's power supply (the interpreter and system libraries). conda brings its own generator too. A container is a whole separate workshop that only shares the building's foundation (the kernel). activate is just a sign on the door saying which toolbox to grab first.",
             "חבילות Python הן כלים בסדנה. התקנה גלובלית היא לזרוק הכול על שולחן עבודה משותף אחד: מקדח חדש של מישהו מחליף את שלך. venv הוא ארגז כלים אישי שעדיין משתמש בחשמל של הסדנה (ה-interpreter וספריות המערכת). conda מביא גם גנרטור משלו. container הוא סדנה נפרדת לגמרי שחולקת רק את היסודות של הבניין (ה-kernel). activate הוא רק שלט על הדלת שאומר מאיזה ארגז לקחת קודם."),
  sections: [
    sec("Seven levels of isolation", "שבע רמות של בידוד",
      `<p>By default, all the Python code on a machine shares one pile of packages. Everything we do to separate it is a step on a ladder. Each step isolates more and also costs more: disk space, build time and things that have to be patched. The interesting column is the last one, what is <em>still</em> shared:</p>
${ENV_LADDER(false)}
<p>So "is a venv isolated?" has no yes-or-no answer. It's isolated from other projects' packages, and it still uses the machine's interpreter and its OpenSSL. Choose the lowest step that removes the conflict you really have.</p>
<p>If wheels, <code>pyproject.toml</code>, <code>sys.path</code> or lockfiles are new to you, <a href="#/lesson/py-packaging-envs">Python packaging and environments</a> covers them. Here we look at the borders between the levels, and at how scripts escape them. The first border is inside Python itself.</p>`,
      `<p>כברירת מחדל, כל קוד ה-Python על מכונה חולק ערימה אחת של חבילות. כל מה שעושים כדי להפריד הוא שלב בסולם. כל שלב מבודד יותר וגם עולה יותר: מקום בדיסק, זמן build ועוד דברים שצריך לעדכן. העמודה המעניינת היא האחרונה, מה <em>עדיין</em> משותף:</p>
${ENV_LADDER(true)}
<p>לכן לשאלה "האם venv מבודד?" אין תשובה של כן או לא. הוא מבודד מהחבילות של פרויקטים אחרים, ועדיין משתמש ב-interpreter של המכונה וב-OpenSSL שלה. בחר את השלב הנמוך ביותר שמסיר את ההתנגשות שבאמת יש לך.</p>
<p>אם wheels, <code>pyproject.toml</code>, <code>sys.path</code> או lockfiles חדשים לך, הם מוסברים בשיעור על <a href="#/lesson/py-packaging-envs">אריזה וסביבות ב-Python</a>. כאן נסתכל על הגבולות בין הרמות, ועל הדרכים שבהן סקריפטים בורחים מהן. הגבול הראשון נמצא בתוך Python עצמו.</p>`),

    sec("What is inside a venv", "מה יש בתוך venv",
      `<p>When you write <code>import requests</code>, Python goes over a list of directories called <code>sys.path</code> and takes the first match. So "which packages does this script see?" really means "what is in its <code>sys.path</code>?". The sample first prints that list for the system Python, and then creates a venv and looks inside. Try to find what makes the venv different from any other directory:</p>
${ENV_SITE}
<p>It's one small text file. When Python starts, it looks for <code>pyvenv.cfg</code> next to its own executable or one level up. If the file is there, <code>sys.prefix</code> becomes the venv, and the packages come from the venv. That's the whole mechanism: <strong>a venv is a directory</strong>, and no process or container is involved.</p>
<p>This makes <code>activate</code> much less mysterious. It puts <code>.venv/bin</code> first in your <code>PATH</code> and changes the prompt. You don't need it: <code>.venv/bin/python script.py</code> does the same without it, and this is how cron, systemd and Docker should call your code. You can probably guess by now what happened to the cleanup script.</p>
<p>Three more details in the output explain common surprises. The <strong>user site</strong> (<code>~/.local</code>) enters every script that this user runs with the system Python, even tools that never asked for it. An old package there that hides one from apt gives you the classic "works for root, fails for me".</p>
<p>The second is that a venv can't be moved. <code>bin/python</code> is a link to an absolute path, and the scripts in <code>bin/</code> have the full path of the venv in their first line. On another machine or in another directory, build it again from the lockfile. The third is <code>include-system-site-packages</code>: with <code>true</code> the system packages come back in, so keep it false.</p>
<p>A venv solves the project. What about tools that don't belong to any project, or a different Python version?</p>`,
      `<p>כשאתה כותב <code>import requests</code>, Python עובר על רשימת תיקיות בשם <code>sys.path</code> ולוקח את ההתאמה הראשונה. לכן השאלה "אילו חבילות הסקריפט הזה רואה?" היא בעצם "מה יש ב-<code>sys.path</code> שלו?". הדוגמה מדפיסה קודם את הרשימה של ה-Python של המערכת, ואז יוצרת venv ומסתכלת פנימה. נסה למצוא מה מבדיל את ה-venv מכל תיקייה אחרת:</p>
${ENV_SITE}
<p>זה קובץ טקסט אחד קטן. כש-Python עולה, הוא מחפש את <code>pyvenv.cfg</code> ליד קובץ ההרצה שלו או רמה אחת מעליו. אם הקובץ שם, הערך <code>sys.prefix</code> הופך ל-venv, והחבילות מגיעות ממנו. זה כל המנגנון: <strong>venv הוא תיקייה</strong>, ואין כאן תהליך מיוחד או container.</p>
<p>אחרי זה <code>activate</code> כבר הרבה פחות מסתורי. הוא שם את <code>.venv/bin</code> ראשון ב-<code>PATH</code> ומשנה את ה-prompt. לא חייבים אותו: <code>.venv/bin/python script.py</code> עושה אותו דבר בלעדיו, וככה cron, systemd ו-Docker צריכים לקרוא לקוד שלך. אתה בטח כבר מנחש מה קרה לסקריפט הניקוי.</p>
<p>עוד שלושה פרטים בפלט מסבירים הפתעות נפוצות. ה-<strong>user site</strong> (התיקייה <code>~/.local</code>) נכנס לכל סקריפט שהמשתמש הזה מריץ עם ה-Python של המערכת, גם לכלים שלא ביקשו אותו. חבילה ישנה שם שמסתירה חבילה של apt נותנת את המקרה הקלאסי של "אצל root עובד, אצלי לא".</p>
<p>הפרט השני הוא שאי אפשר להזיז venv. הקובץ <code>bin/python</code> הוא קישור לנתיב מוחלט, ולסקריפטים שבתיקייה <code>bin/</code> יש בשורה הראשונה את הנתיב המלא של ה-venv. במכונה אחרת או בתיקייה אחרת, בנה אותו מחדש מה-lockfile. השלישי הוא <code>include-system-site-packages</code>: עם <code>true</code> החבילות של המערכת חוזרות פנימה, אז השאר אותו false.</p>
<p>venv פותר את הפרויקט. מה עם כלים שלא שייכים לאף פרויקט, או עם גרסת Python אחרת?</p>`),

    sec("Tools, Python versions and native libraries", "כלים, גרסאות Python וספריות native",
      `<p>These are the middle steps of the ladder. The sample starts with an error that many people meet on a new server, and then shows one command for each need:</p>
${ENV_TOOLS}
<p>The error comes from <strong>PEP 668</strong>. The distribution marks its Python as managed by apt or dnf, because system tools depend on it, and pip refuses to touch it. The flag <code>--break-system-packages</code> turns the protection off, and on a server it does exactly what its name says.</p>
<p>For an <em>application</em> that you run, such as ruff, httpie or ansible, use <strong>pipx or <code>uv tool</code></strong>. Every tool gets a venv of its own and a launcher on the PATH, so their dependencies never meet.</p>
<p>For another Python version there are two ways. <strong><code>uv python</code></strong> downloads a ready CPython in seconds. <strong>pyenv</strong> compiles it from source, which takes minutes and needs build packages. With both of them one repo can use 3.12 and the next one 3.13.</p>
<p><strong>conda</strong> goes a step further and also packages libraries that aren't Python, such as CUDA, MKL, GDAL or a specific OpenSSL. Use it when the hard part is native code that has no wheel on PyPI. Prefer the conda-forge channel (through Miniforge), and check the license terms of other channels before you use them in a company.</p>
<p>The last block is a nice trick for a single script. The dependencies are written in a comment at its top (PEP 723), and <code>uv run</code> builds an environment for exactly them.</p>
<p>At the top of the ladder there is the container. Do we still need a venv there?</p>`,
      `<p>אלה השלבים האמצעיים בסולם. הדוגמה מתחילה בשגיאה שהרבה אנשים פוגשים על שרת חדש, ואז מראה פקודה אחת לכל צורך:</p>
${ENV_TOOLS}
<p>השגיאה מגיעה מ-<strong>PEP 668</strong>. ההפצה מסמנת את ה-Python שלה כמנוהל על ידי apt או dnf, כי כלי מערכת תלויים בו, ו-pip מסרב לגעת בו. הדגל <code>--break-system-packages</code> מכבה את ההגנה, ועל שרת הוא עושה בדיוק את מה שכתוב בשמו.</p>
<p>בשביל <em>אפליקציה</em> שאתה מריץ, כמו ruff, httpie או ansible, השתמש ב-<strong>pipx או ב-<code>uv tool</code></strong>. כל כלי מקבל venv משלו ו-launcher ב-PATH, ולכן התלויות שלהם אף פעם לא נפגשות.</p>
<p>בשביל גרסת Python אחרת יש שתי דרכים. <strong><code>uv python</code></strong> מוריד CPython מוכן תוך שניות. <strong>pyenv</strong> מקמפל אותו מקוד המקור, וזה לוקח דקות ודורש חבילות build. עם שניהם ריפו אחד יכול להשתמש ב-3.12 והבא אחריו ב-3.13.</p>
<p><strong>conda</strong> הולך צעד נוסף ואורז גם ספריות שאינן Python, כמו CUDA, MKL, GDAL או גרסה מסוימת של OpenSSL. השתמש בו כשהחלק הקשה הוא קוד native שאין לו wheel ב-PyPI. העדף את ה-channel של conda-forge (דרך Miniforge), ובדוק את תנאי הרישיון של channels אחרים לפני שימוש בחברה.</p>
<p>הבלוק האחרון הוא טריק נחמד לסקריפט בודד. התלויות כתובות בהערה בראש הקובץ (PEP 723), ו-<code>uv run</code> בונה סביבה בדיוק בשבילן.</p>
<p>בראש הסולם נמצא ה-container. האם גם שם עדיין צריך venv?</p>`),

    sec("A venv inside a container, and why it makes sense", "venv בתוך container, ולמה זה הגיוני",
      `<p>It's a fair question, since a container already isolates everything except the kernel. The answer is that inside an image a venv isn't there for isolation. It's a convenient package. Read this Dockerfile and follow one directory, <code>/app/.venv</code>, from the first stage to the second:</p>
${ENV_DOCKER}
<p>The build stage has uv, and could have gcc and headers. The final stage gets one <code>COPY</code> with exactly the packages that are needed at runtime, and all the tools stay behind. This is the first reason.</p>
<p>The second is that the image may have a Python of its own. In images based on Debian or Ubuntu the distribution's Python is protected by PEP 668, and tools installed by apt shouldn't see your versions. The third is that everything looks the same everywhere. <code>uv sync --locked</code> builds the same venv in dev, in CI and in production, and <code>.venv/bin/python</code> is the path in every Dockerfile, cron line and debug command.</p>
<p>There is one trap, and it follows from the previous section. The venv points to its interpreter by an absolute path. So build and run on the <em>same</em> base image, with the same minor version of Python and the same libc. Otherwise the final stage gets a link that points to nothing, or C extensions that don't load.</p>
<p>We've seen all the levels. Now let's go back to the failures and fix them.</p>`,
      `<p>זאת שאלה הוגנת, כי container כבר מבודד הכול חוץ מה-kernel. התשובה היא שבתוך image ה-venv לא נמצא שם בשביל בידוד. הוא אריזה נוחה. קרא את ה-Dockerfile הזה ועקוב אחרי תיקייה אחת, <code>/app/.venv</code>, מהשלב הראשון לשני:</p>
${ENV_DOCKER}
<p>בשלב ה-build יש uv, ויכולים להיות בו גם gcc ו-headers. השלב הסופי מקבל <code>COPY</code> אחד עם בדיוק החבילות שצריך בזמן ריצה, וכל הכלים נשארים מאחור. זאת הסיבה הראשונה.</p>
<p>הסיבה השנייה היא שב-image יכול להיות Python משלו. ב-images שמבוססים על Debian או Ubuntu, ה-Python של ההפצה מוגן לפי PEP 668, וכלים שהותקנו עם apt לא צריכים לראות את הגרסאות שלך. השלישית היא שהכול נראה אותו דבר בכל מקום. הפקודה <code>uv sync --locked</code> בונה את אותו venv ב-dev, ב-CI ובפרודקשן, ו-<code>.venv/bin/python</code> הוא הנתיב בכל Dockerfile, בכל שורת cron ובכל פקודת debug.</p>
<p>יש מלכודת אחת, והיא נובעת מהסעיף על מה שיש בתוך venv. ה-venv מצביע על ה-interpreter שלו בנתיב מוחלט. לכן בנה והרץ על <em>אותו</em> base image, עם אותה גרסת minor של Python ואותה libc. אחרת השלב הסופי מקבל קישור שמצביע לשום מקום, או הרחבות C שלא נטענות.</p>
<p>ראינו את כל הרמות. עכשיו נחזור לתקלות ונתקן אותן.</p>`),

    sec("Five failures you'll meet, and their fixes", "חמש תקלות שתפגוש, והתיקון לכל אחת",
      `<p>The first one in this sample is the cleanup script from the beginning. The other four are its relatives. For each, look at the line that names an interpreter, a platform or a version, because that's where the fix is:</p>
${ENV_FAIL}
<p><strong>cron and systemd</strong> (1 and 2) start with a minimal PATH and never read your shell's profile. So cron took <code>/usr/bin/python3</code>, which has never heard of your venv. That "it works in my terminal" proves nothing here. The fix is always the same: call the venv's interpreter by its absolute path.</p>
<p><strong>The wrong pip</strong> (3) is the same confusion with another program. The <code>pip</code> on your PATH may belong to a different Python than <code>python3</code> does. <code>python3 -m pip</code> leaves no doubt, because it's the pip of that Python.</p>
<p><strong>glibc and musl</strong> (4) explain the build of twelve minutes. A compiled wheel is made for one C library. <code>manylinux_2_28</code> wheels need glibc 2.28 or newer, while Alpine uses musl and needs <code>musllinux_1_2</code> wheels. If a package doesn't publish one, pip compiles it from source, which needs gcc and headers, takes minutes and sometimes fails. Most teams simply use <code>python:3.x-slim</code>.</p>
<p><strong>A missing lockfile</strong> (5) is behind most of the "works on my laptop" cases. <code>requests&gt;=2</code> may resolve to a different version on Tuesday than it did on Monday. Commit a <code>uv.lock</code>, a <code>requirements.txt</code> with hashes, or the standard <code>pylock.toml</code> (PEP 751), and install with <code>--locked</code> or <code>--require-hashes</code>.</p>
<p>What remains is to choose the right level before something breaks.</p>`,
      `<p>התקלה הראשונה בדוגמה היא סקריפט הניקוי מההתחלה. ארבע האחרות הן קרובות משפחה שלה. בכל אחת, הסתכל על השורה שמציינת interpreter, פלטפורמה או גרסה, כי שם נמצא התיקון:</p>
${ENV_FAIL}
<p><strong>cron ו-systemd</strong> (מספר 1 ומספר 2) מתחילים עם PATH מינימלי, ולא קוראים את ה-profile של ה-shell שלך. לכן cron לקח את <code>/usr/bin/python3</code>, שמעולם לא שמע על ה-venv שלך. "בטרמינל שלי זה עובד" לא מוכיח כאן כלום. התיקון תמיד זהה: לקרוא ל-interpreter של ה-venv בנתיב מוחלט.</p>
<p><strong>ה-pip הלא נכון</strong> (מספר 3) הוא אותו בלבול עם תוכנה אחרת. ה-<code>pip</code> שב-PATH שלך יכול להיות שייך ל-Python אחר מזה של <code>python3</code>. הפקודה <code>python3 -m pip</code> לא משאירה ספק, כי זה ה-pip של אותו Python.</p>
<p><strong>glibc ו-musl</strong> (מספר 4) מסבירים את ה-build של שתים עשרה הדקות. wheel מקומפל נבנה לספריית C אחת. wheels מסוג <code>manylinux_2_28</code> צריכים glibc בגרסה 2.28 ומעלה, ואילו Alpine משתמשת ב-musl וצריכה wheels מסוג <code>musllinux_1_2</code>. אם חבילה לא מפרסמת כזה, pip מקמפל אותה מקוד המקור, וזה דורש gcc ו-headers, לוקח דקות ולפעמים נכשל. רוב הצוותים פשוט משתמשים ב-<code>python:3.x-slim</code>.</p>
<p><strong>lockfile חסר</strong> (מספר 5) עומד מאחורי רוב המקרים של "אצלי בלפטופ זה עובד". ההגדרה <code>requests&gt;=2</code> יכולה להיפתר ביום שלישי לגרסה אחרת מזו של יום שני. עשה commit ל-<code>uv.lock</code>, ל-<code>requirements.txt</code> עם hashes, או ל-<code>pylock.toml</code> הסטנדרטי (PEP 751), והתקן עם <code>--locked</code> או עם <code>--require-hashes</code>.</p>
<p>נשאר לבחור את הרמה הנכונה לפני שמשהו נשבר.</p>`),

    sec("Which level do you need?", "איזו רמה אתה צריך?",
      `<p>Start from what you're about to run, and find its row:</p>
<table>
<tr><th>You need</th><th>Use</th></tr>
<tr><td>A CLI tool for yourself (ruff, httpie, ansible)</td><td><code>uv tool install</code> or <code>pipx install</code></td></tr>
<tr><td>A project or service</td><td>one venv per project, created by uv (or poetry), lockfile committed</td></tr>
<tr><td>Several Python versions on one laptop</td><td><code>uv python</code> or pyenv, plus <code>.python-version</code></td></tr>
<tr><td>A one-off script with a few deps</td><td>PEP 723 header + <code>uv run script.py</code></td></tr>
<tr><td>Native libs with no wheels (CUDA, GDAL, MKL)</td><td>conda-forge env, or a container that has them</td></tr>
<tr><td>A job on a VM run by cron/systemd</td><td>venv + absolute interpreter path in the unit / crontab</td></tr>
<tr><td>Anything shipped to Kubernetes</td><td>container image, venv inside, built with <code>--locked</code>, same base for build and run</td></tr>
<tr><td>Never on a server</td><td><code>sudo pip install</code>, <code>--break-system-packages</code></td></tr>
</table>
<p>Your cleanup script is in the row of a job that cron runs on a VM: a venv, and the full path of its interpreter in the crontab. One changed line, and tonight it will find its package.</p>
<p>The sentence to remember: a venv is a folder, activate is only a PATH, and cron has neither, so always call <code>.venv/bin/python</code> by its full name. For the way versions are pinned and built, continue to <a href="#/lesson/py-packaging-envs">Python packaging and environments</a>. For what happens once the image runs in the cluster, read <a href="#/lesson/py-production-services">Python services in production</a>.</p>`,
      `<p>התחל ממה שאתה עומד להריץ, ומצא את השורה שלו:</p>
<table>
<tr><th>אתה צריך</th><th>תשתמש ב</th></tr>
<tr><td>כלי CLI לשימוש שלך (ruff, httpie, ansible)</td><td><code>uv tool install</code> או <code>pipx install</code></td></tr>
<tr><td>פרויקט או שירות</td><td>venv לכל פרויקט, שנוצר עם uv (או poetry), עם lockfile ב-git</td></tr>
<tr><td>כמה גרסאות Python על אותו לפטופ</td><td><code>uv python</code> או pyenv, יחד עם <code>.python-version</code></td></tr>
<tr><td>סקריפט חד-פעמי עם כמה תלויות</td><td>כותרת PEP 723 והרצה עם <code>uv run script.py</code></td></tr>
<tr><td>ספריות native בלי wheels (CUDA, GDAL, MKL)</td><td>סביבת conda-forge, או container שכבר כולל אותן</td></tr>
<tr><td>job על VM שמורץ מ-cron או systemd</td><td>venv ונתיב מוחלט ל-interpreter ב-unit או ב-crontab</td></tr>
<tr><td>כל מה שעולה ל-Kubernetes</td><td>container image עם venv בפנים, שנבנה עם <code>--locked</code>, ואותו base ל-build ולריצה</td></tr>
<tr><td>אף פעם על שרת</td><td><code>sudo pip install</code> או <code>--break-system-packages</code></td></tr>
</table>
<p>סקריפט הניקוי שלך נמצא בשורה של job ש-cron מריץ על VM: צריך venv, ואת הנתיב המלא של ה-interpreter שלו ב-crontab. שורה אחת שמשתנה, והלילה הוא ימצא את החבילה שלו.</p>
<p>המשפט לזכור: venv הוא תיקייה, activate הוא רק PATH, ול-cron אין אף אחד מהם, אז תמיד קרא ל-<code>.venv/bin/python</code> בשם המלא. לדרך שבה נועלים ובונים גרסאות, המשך לשיעור על <a href="#/lesson/py-packaging-envs">אריזה וסביבות ב-Python</a>. למה שקורה כשה-image כבר רץ ב-cluster, קרא את השיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a>.</p>`)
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
  intro: b(`<p>Your first Go service is live, and its server is one line that you copied from a tutorial: <code>http.ListenAndServe(":8080", mux)</code>. It works for weeks. Then on each deploy a few users get errors. Later the service that it calls becomes slow, and yours fills up with thousands of sockets in <code>TIME_WAIT</code>.</p>
<p>Nothing in the code is broken. <code>net/http</code> is a very good server, and it leaves several decisions to you, mainly about time: how long to wait, when to give up, how to stop. In this lesson we'll open it up, follow a connection from <code>Accept</code> to shutdown, and make each of those decisions. By the end you'll have a server and a client that you can put in production.</p>`,
    `<p>שירות ה-Go הראשון שלך באוויר, והשרת שלו הוא שורה אחת שהעתקת ממדריך: <code>http.ListenAndServe(":8080", mux)</code>. הוא עובד שבועות. ואז בכל deploy כמה משתמשים מקבלים שגיאות. אחר כך השירות שהוא קורא לו נעשה איטי, ושלך מתמלא באלפי sockets במצב <code>TIME_WAIT</code>.</p>
<p>שום דבר בקוד לא שבור. <code>net/http</code> הוא שרת טוב מאוד, והוא משאיר לך כמה החלטות, בעיקר על זמן: כמה לחכות, מתי לוותר, איך לעצור. בשיעור הזה נפתח אותו, נעקוב אחרי חיבור מ-<code>Accept</code> ועד shutdown, ונקבל את ההחלטות האלה אחת אחת. בסוף יהיו לך שרת ו-client שאפשר לשים בפרודקשן.</p>`),
  analogy: b("The Go server is a hotel where every guest who walks in gets a personal butler (a goroutine). Butlers are cheap, so the hotel never says no, which is exactly the problem: a guest who takes an hour to say his name (Slowloris) keeps a butler forever unless the front desk has a rule (ReadHeaderTimeout). When the guest leaves mid-order, a good butler hears the door close (the context) and tells the kitchen to stop cooking.",
             "שרת Go הוא מלון שבו כל אורח שנכנס מקבל משרת אישי (goroutine). משרתים זולים, אז המלון אף פעם לא אומר לא, וזו בדיוק הבעיה: אורח שלוקח שעה להגיד את השם שלו (Slowloris) מחזיק משרת לנצח, אלא אם יש לקבלה כלל (ReadHeaderTimeout). כשאורח עוזב באמצע ההזמנה, משרת טוב שומע את הדלת נסגרת (ה-context) ואומר למטבח להפסיק לבשל."),
  sections: [
    sec("One goroutine for every connection", "goroutine אחת לכל חיבור",
      `<p>What does that one line start? The heart of the server is a short loop. This is a simplified version of it. Look for the place where a new goroutine is created:</p>
${GO_ACCEPT}
<p>Each connection gets a goroutine of its own, which reads a request, calls your handler, writes the answer and waits for the next request. There is no pool of workers and no queue inside the process. The server never says "I'm full".</p>
<p>That's comfortable, and usually it's also cheap. A goroutine starts with a few KB of stack, so 10,000 idle keep-alive connections cost tens of MB together with their buffers. But it also means that nothing limits you except what you add yourself: a semaphore in a middleware, <code>MaxConnsPerHost</code> in the services that call you, or in the end the limit on file descriptors of the Pod.</p>
<p>If goroutines are new to you, start with <a href="#/lesson/go-concurrency">Go concurrency</a>, and for routes, JSON and tests see <a href="#/lesson/lang-go-hands-on">a real Go service</a>. Here we stay one layer below them.</p>
<p>A server that never refuses has an obvious weakness. What if a client connects and then simply does nothing?</p>`,
      `<p>מה השורה האחת הזאת מפעילה? הלב של השרת הוא לולאה קצרה. זאת גרסה מפושטת שלה. חפש את המקום שבו נוצרת goroutine חדשה:</p>
${GO_ACCEPT}
<p>כל חיבור מקבל goroutine משלו, שקוראת בקשה, קוראת ל-handler שלך, כותבת את התשובה ומחכה לבקשה הבאה. אין pool של workers ואין תור בתוך התהליך. השרת אף פעם לא אומר "אני מלא".</p>
<p>זה נוח, ובדרך כלל גם זול. goroutine מתחילה עם stack של כמה KB, ולכן 10,000 חיבורי keep-alive פנויים עולים עשרות MB יחד עם ה-buffers שלהם. אבל זה גם אומר ששום דבר לא מגביל אותך חוץ ממה שאתה מוסיף: semaphore בתוך middleware, <code>MaxConnsPerHost</code> בשירותים שקוראים לך, ובסוף מגבלת ה-file descriptors של ה-Pod.</p>
<p>אם goroutines חדשות לך, התחל מהשיעור על <a href="#/lesson/go-concurrency">מקביליות ב-Go</a>, ועל routes, JSON וטסטים יש את <a href="#/lesson/lang-go-hands-on">שירות Go אמיתי</a>. כאן נישאר שכבה אחת מתחתיהם.</p>
<p>לשרת שאף פעם לא מסרב יש חולשה ברורה. מה אם לקוח מתחבר, ואז פשוט לא עושה כלום?</p>`),

    sec("How long will you wait for a slow client?", "כמה זמן תחכה ללקוח איטי?",
      `<p>By default, forever. <code>http.ListenAndServe</code> sets none of the timeouts in this table. Each of them covers another part of a request's life, so read the second column as a timeline:</p>
${GO_TIMEOUTS_EN}
<p>The first row is the one you can't skip. In an attack called <strong>Slowloris</strong>, a client opens thousands of connections and sends one byte of a header every 10 seconds. Without <code>ReadHeaderTimeout</code> each of them holds a goroutine and a file descriptor for as long as it likes. When the process reaches its limit of file descriptors, <code>accept</code> fails for real users too. That's why linters such as gosec report a server without it (rule G112).</p>
<p><code>WriteTimeout</code> is the tricky one. It covers the whole response, so it also cuts responses that are long on purpose: a download, an export, an SSE stream. You don't have to give it up because of them. The sample shows how one handler gets more time, and at the end how ordinary handlers get a hard limit:</p>
${GO_STREAM}
<p><code>ResponseController</code> changes the deadline of this one request, and the rest of the server stays strict. <code>TimeoutHandler</code> does the opposite: after 5 seconds it answers 503 and cancels the request's context.</p>
<p>The context is cancelled, but does anybody listen to it?</p>`,
      `<p>כברירת מחדל, לנצח. <code>http.ListenAndServe</code> לא מגדיר אף אחד מה-timeouts שבטבלה הזאת. כל אחד מהם מכסה חלק אחר בחיים של בקשה, אז קרא את העמודה השנייה כמו ציר זמן:</p>
${GO_TIMEOUTS_HE}
<p>על השורה הראשונה אי אפשר לדלג. בהתקפה בשם <strong>Slowloris</strong> לקוח פותח אלפי חיבורים ושולח בית אחד של header כל 10 שניות. בלי <code>ReadHeaderTimeout</code> כל אחד מהם מחזיק goroutine ו-file descriptor כמה זמן שהוא רוצה. כשהתהליך מגיע למגבלת ה-file descriptors שלו, <code>accept</code> נכשל גם למשתמשים אמיתיים. לכן linters כמו gosec מדווחים על שרת בלעדיו (כלל G112).</p>
<p><code>WriteTimeout</code> הוא המסובך. הוא מכסה את כל התשובה, ולכן הוא חותך גם תשובות שארוכות בכוונה: הורדה, ייצוא, SSE stream. לא חייבים לוותר עליו בגללן. הדוגמה מראה איך handler אחד מקבל יותר זמן, ובסוף איך handlers רגילים מקבלים מגבלה קשיחה:</p>
${GO_STREAM}
<p><code>ResponseController</code> משנה את ה-deadline של הבקשה הזאת בלבד, ושאר השרת נשאר קפדן. <code>TimeoutHandler</code> עושה את ההפך: אחרי 5 שניות הוא עונה 503 ומבטל את ה-context של הבקשה.</p>
<p>ה-context מבוטל, אבל האם מישהו מקשיב לו?</p>`),

    sec("When the client leaves, stop working", "כשהלקוח עוזב, מפסיקים לעבוד",
      `<p>Only if you pass it on. Each request carries a <code>context</code>, a small object that says "this work is no longer needed". The server cancels it when the client closes the connection. In this handler, follow <code>ctx</code> and see everywhere it goes:</p>
${GO_CTX}
<p>The database call receives the context, so when the user closes the tab the driver cancels the query in Postgres. Any call that doesn't get it, whether to a database, over HTTP or gRPC, breaks the chain. Your handler is stopped, and the expensive query keeps running for nobody.</p>
<p>The three error cases are different events, and it's worth reporting them differently. A client that left isn't an error of yours; nginx calls it 499. Count these separately. A sudden rise usually means that the caller's timeout is shorter than your latency.</p>
<p>Two details to know. In HTTP/1.1 the server notices that the client left only after it has read the request's body. And work that must finish anyway, such as an audit record, should use <code>context.WithoutCancel</code>, as in the last lines.</p>
<p>So far your service was the server. In the second half of its life it's a client.</p>`,
      `<p>רק אם תעביר אותו הלאה. כל בקשה נושאת <code>context</code>, אובייקט קטן שאומר "העבודה הזאת כבר לא נחוצה". השרת מבטל אותו כשהלקוח סוגר את החיבור. ב-handler הזה, עקוב אחרי <code>ctx</code> וראה לאן הוא מגיע:</p>
${GO_CTX}
<p>הקריאה ל-database מקבלת את ה-context, ולכן כשהמשתמש סוגר את הטאב, ה-driver מבטל את השאילתה ב-Postgres. כל קריאה שלא מקבלת אותו, ל-database, ב-HTTP או ב-gRPC, שוברת את השרשרת. ה-handler שלך נעצר, והשאילתה היקרה ממשיכה לרוץ בשביל אף אחד.</p>
<p>שלושת מקרי השגיאה הם אירועים שונים, וכדאי לדווח עליהם אחרת. לקוח שעזב הוא לא שגיאה שלך; ב-nginx קוראים לזה 499. ספור אותם בנפרד. עלייה פתאומית אומרת בדרך כלל שה-timeout של מי שקורא לך קצר מה-latency שלך.</p>
<p>שני פרטים שכדאי להכיר. ב-HTTP/1.1 השרת שם לב שהלקוח עזב רק אחרי שקרא את ה-body של הבקשה. ועבודה שחייבת להסתיים בכל מקרה, כמו רשומת audit, צריכה להשתמש ב-<code>context.WithoutCancel</code>, כמו בשורות האחרונות.</p>
<p>עד כאן השירות שלך היה השרת. בחצי השני של חייו הוא client.</p>`),

    sec("Calling other services: where thousands of sockets come from", "לקרוא לשירותים אחרים: מאיפה באים אלפי sockets",
      `<p>Every <code>http.Client</code> has a pool of open connections inside, in an object called Transport. Reusing a connection saves a TCP and a TLS handshake. The defaults of that pool are modest, and here are the settings most services need. Look at the comments next to the numbers:</p>
${GO_CLIENT}
<p>The number that explains our <code>TIME_WAIT</code> sockets is <code>MaxIdleConnsPerHost</code>. Its default is 2 (<code>DefaultMaxIdleConnsPerHost</code>). With 50 parallel calls to one service, only two connections may wait in the pool afterwards, so the other 48 are closed. The next calls open new ones, each closed socket stays in <code>TIME_WAIT</code> for a while, and in the end there are no free ports. To choose a better number use Little's law, as in <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>.</p>
<p>The second trap is time again. <code>http.DefaultClient</code> has <code>Timeout: 0</code>, so one stuck service can hold your goroutines forever. Always build a client of your own. Build it once: a new client for each request has a new pool, and nothing is ever reused.</p>
<p>The third is the response body. If you don't close it, the connection leaks together with its two goroutines. To return to the pool it also has to be read to the end. Since Go 1.27 <code>Close</code> does that for HTTP/1, up to a limit, and in older versions you drain it yourself, as the error branch does.</p>
<p>Now the service handles a slow client and a slow neighbour. What about its own last minute?</p>`,
      `<p>בתוך כל <code>http.Client</code> יש pool של חיבורים פתוחים, באובייקט בשם Transport. שימוש חוזר בחיבור חוסך handshake של TCP ושל TLS. ברירות המחדל של ה-pool הזה צנועות, והנה ההגדרות שרוב השירותים צריכים. הסתכל על ההערות שליד המספרים:</p>
${GO_CLIENT}
<p>המספר שמסביר את ה-sockets שלנו ב-<code>TIME_WAIT</code> הוא <code>MaxIdleConnsPerHost</code>. ברירת המחדל שלו היא 2 (הקבוע <code>DefaultMaxIdleConnsPerHost</code>). עם 50 קריאות במקביל לשירות אחד, רק שני חיבורים יכולים לחכות אחר כך ב-pool, ולכן 48 האחרים נסגרים. הקריאות הבאות פותחות חדשים, כל socket שנסגר נשאר זמן מה ב-<code>TIME_WAIT</code>, ובסוף אין ports פנויים. כדי לבחור מספר טוב יותר השתמש בחוק של Little, כמו בשיעור על <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>.</p>
<p>המלכודת השנייה היא שוב זמן. ל-<code>http.DefaultClient</code> יש <code>Timeout: 0</code>, ולכן שירות אחד תקוע יכול להחזיק את ה-goroutines שלך לנצח. תמיד בנה client משלך. בנה אותו פעם אחת: ל-client חדש בכל בקשה יש pool חדש, ושום דבר לא חוזר לשימוש.</p>
<p>השלישית היא ה-body של התשובה. אם לא סוגרים אותו, החיבור דולף יחד עם שתי ה-goroutines שלו. כדי לחזור ל-pool צריך גם לקרוא אותו עד הסוף. מאז Go 1.27 הפעולה <code>Close</code> עושה את זה ב-HTTP/1, עד גבול מסוים, ובגרסאות ישנות יותר מרוקנים אותו לבד, כמו בענף של השגיאה.</p>
<p>עכשיו השירות מסתדר עם לקוח איטי ועם שכן איטי. מה עם הדקה האחרונה שלו עצמו?</p>`),

    sec("Stopping without dropping requests", "לעצור בלי להפיל בקשות",
      `<p>This is where the errors on each deploy come from. When a Pod is deleted, two things happen in parallel. The kubelet sends SIGTERM to your process, and the cluster removes the Pod from its Services and from the load balancer. The second one takes a few seconds to reach every node, so for a short time new requests still arrive at a Pod that was told to stop.</p>
<p>The solution is to keep serving for a moment, and only then to close the door. Follow the three numbered steps:</p>
${GO_DRAIN}
<p>First the process waits 5 seconds and keeps answering. Then <code>Shutdown</code> stops accepting connections, closes the idle ones and waits for the requests in progress. Finally the program closes its pools and exits. The last comment is the budget: everything together has to fit inside <code>terminationGracePeriodSeconds</code>, 30 seconds by default, or the kubelet kills the process in the middle.</p>
<p><strong>The classic bug</strong> is <code>log.Fatal(srv.ListenAndServe())</code> in main. When you call <code>Shutdown</code>, <code>ListenAndServe</code> returns <code>ErrServerClosed</code> <em>immediately</em>. main ends, the process exits, and the requests that <code>Shutdown</code> was waiting for are cut. main has to wait for <code>Shutdown</code> itself.</p>
<p>The wait can also live in the Pod spec, as <code>lifecycle.preStop.sleep.seconds: 5</code> (Kubernetes 1.30 and later). It's handy for distroless images, which have no <code>sleep</code> binary. And don't cancel the requests' contexts on SIGTERM, for example by building <code>BaseContext</code> from the signal's context. That kills exactly the requests you're waiting for.</p>
<p>One part is left, the code between the server and your handler.</p>`,
      `<p>מכאן באות השגיאות בכל deploy. כשמוחקים Pod, שני דברים קורים במקביל. ה-kubelet שולח SIGTERM לתהליך שלך, וה-cluster מוציא את ה-Pod מה-Services ומה-load balancer. לשני לוקח כמה שניות להגיע לכל node, ולכן לזמן קצר בקשות חדשות עדיין מגיעות ל-Pod שכבר אמרו לו לעצור.</p>
<p>הפתרון הוא להמשיך לענות עוד רגע, ורק אז לסגור את הדלת. עקוב אחרי שלושת הצעדים הממוספרים:</p>
${GO_DRAIN}
<p>קודם התהליך מחכה 5 שניות וממשיך לענות. אחר כך <code>Shutdown</code> מפסיק לקבל חיבורים, סוגר את הפנויים ומחכה לבקשות שבאמצע. בסוף התוכנית סוגרת את ה-pools שלה ויוצאת. ההערה האחרונה היא התקציב: הכול ביחד צריך להיכנס ב-<code>terminationGracePeriodSeconds</code>, שהוא 30 שניות כברירת מחדל, אחרת ה-kubelet הורג את התהליך באמצע.</p>
<p><strong>הבאג הקלאסי</strong> הוא <code>log.Fatal(srv.ListenAndServe())</code> ב-main. כשקוראים ל-<code>Shutdown</code>, הפונקציה <code>ListenAndServe</code> מחזירה <code>ErrServerClosed</code> <em>מיד</em>. ה-main נגמר, התהליך יוצא, והבקשות ש-<code>Shutdown</code> חיכה להן נחתכות. ה-main צריך לחכות ל-<code>Shutdown</code> עצמו.</p>
<p>ההמתנה יכולה להיות גם ב-spec של ה-Pod, בצורה <code>lifecycle.preStop.sleep.seconds: 5</code> (מ-Kubernetes 1.30). זה נוח ל-images של distroless, שאין בהם קובץ <code>sleep</code>. ואל תבטל את ה-contexts של הבקשות ב-SIGTERM, למשל על ידי בנייה של <code>BaseContext</code> מה-context של הסיגנל. זה הורג בדיוק את הבקשות שאתה מחכה להן.</p>
<p>נשאר חלק אחד, הקוד שבין השרת ל-handler שלך.</p>`),

    sec("Routes and middleware without a framework", "routes ו-middleware בלי framework",
      `<p>For years the first thing people added to a Go service was a router library. Since Go 1.22 the standard <code>ServeMux</code> understands methods and wildcards, so most services don't need one. The first half of the sample shows the patterns, and the second half is a middleware that measures every request:</p>
${GO_MUX}
<p>When two patterns match, the more specific one wins, and the order in which you registered them doesn't matter. That's why <code>/items/new</code> beats <code>/items/{id}</code>. If neither is more specific, the program panics when it starts, which is much better than sending requests to the wrong place quietly. A handler reads its wildcard with <code>r.PathValue("id")</code>. One change to know when you upgrade: since Go 1.26 the automatic redirect that adds a trailing slash is 307 and not 301.</p>
<p>A middleware is only a function that takes a handler and returns a handler, <code>func(http.Handler) http.Handler</code>. This one wraps the <code>ResponseWriter</code> to remember the status code. A wrapper like this also hides abilities of the original, such as <code>Flush</code> and <code>Hijack</code>. The small <code>Unwrap()</code> method lets <code>http.ResponseController</code> find them again.</p>
<p>Look also at the label of the metric. <code>r.Pattern</code> is <code>GET /items/{id}</code> for all items. If you used the raw path you'd get a new time series for each item, from <code>/items/1</code> to <code>/items/999999</code>, and Prometheus wouldn't survive it.</p>
<p>Now go back to the one line from the tutorial. It becomes an <code>http.Server</code> with timeouts, a shared client with a pool that fits your traffic, contexts that reach the database, and a shutdown that waits. That's perhaps forty lines, and each one answers a question about time. What to remember: Go doesn't limit anything by default, so you have to.</p>
<p>The layer below this one, CPU, memory and the garbage collector, is in <a href="#/lesson/go-runtime-in-containers">the Go runtime in containers</a>. To check the rest of the service before it goes live, use <a href="#/lesson/web-service-production-checklist">the production checklist for web services</a>.</p>`,
      `<p>במשך שנים הדבר הראשון שהוסיפו לשירות Go היה ספריית router. מאז Go 1.22 ה-<code>ServeMux</code> הסטנדרטי מבין methods ו-wildcards, ולכן רוב השירותים לא צריכים אותה. החצי הראשון של הדוגמה מראה את התבניות, והחצי השני הוא middleware שמודד כל בקשה:</p>
${GO_MUX}
<p>כששתי תבניות מתאימות, הספציפית יותר מנצחת, ולא משנה באיזה סדר רשמת אותן. לכן <code>/items/new</code> מנצח את <code>/items/{id}</code>. אם אף אחת לא ספציפית יותר, התוכנית עושה panic בעלייה, וזה הרבה יותר טוב מלשלוח בקשות בשקט למקום הלא נכון. handler קורא את ה-wildcard שלו עם <code>r.PathValue("id")</code>. שינוי אחד שכדאי להכיר בשדרוג: מאז Go 1.26 ה-redirect האוטומטי שמוסיף slash בסוף הנתיב הוא 307 ולא 301.</p>
<p>middleware הוא רק פונקציה שמקבלת handler ומחזירה handler, כלומר <code>func(http.Handler) http.Handler</code>. זה שבדוגמה עוטף את ה-<code>ResponseWriter</code> כדי לזכור את קוד הסטטוס. עטיפה כזאת מסתירה גם יכולות של המקורי, כמו <code>Flush</code> ו-<code>Hijack</code>. המתודה הקטנה <code>Unwrap()</code> מאפשרת ל-<code>http.ResponseController</code> למצוא אותן שוב.</p>
<p>הסתכל גם על ה-label של המטריקה. הערך <code>r.Pattern</code> הוא <code>GET /items/{id}</code> לכל הפריטים. עם הנתיב הגולמי היית מקבל time series חדש לכל פריט, החל מ-<code>/items/1</code> ועד <code>/items/999999</code>, ו-Prometheus לא היה שורד את זה.</p>
<p>נחזור לשורה האחת מהמדריך. היא הופכת ל-<code>http.Server</code> עם timeouts, ל-client משותף עם pool שמתאים לתעבורה שלך, ל-contexts שמגיעים עד ה-database, ול-shutdown שמחכה. אלה אולי ארבעים שורות, וכל אחת עונה על שאלה על זמן. מה לזכור: Go לא מגביל שום דבר כברירת מחדל, ולכן אתה צריך להגביל.</p>
<p>השכבה שמתחת לזאת, כלומר CPU, זיכרון וה-garbage collector, נמצאת בשיעור על <a href="#/lesson/go-runtime-in-containers">ה-runtime של Go בתוך containers</a>. כדי לבדוק את שאר השירות לפני שהוא עולה, השתמש ב-<a href="#/lesson/web-service-production-checklist">checklist הפרודקשן לשירותי web</a>.</p>`)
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
  intro: b(`<p>A Go service runs well on your laptop. In the cluster, with a limit of 1.5 CPUs and 512Mi of memory, it's a different animal. The average CPU is 30%, yet every so often requests take ten times longer, and twice a week the Pod is killed for using too much memory.</p>
<p>The code is the same. What changed is that the Go runtime, the part that schedules goroutines and collects garbage, makes its plans according to the machine it thinks it has. In this lesson we'll check what it thinks about CPU and about memory, learn to ask a running Pod where its time and memory go, and finally build an image that starts. By the end you'll have two settings, a few commands and a Dockerfile line that prevent most of these surprises.</p>`,
    `<p>שירות Go רץ מצוין בלפטופ שלך. ב-cluster, עם limit של 1.5 CPU ו-512Mi זיכרון, זאת חיה אחרת. ה-CPU הממוצע הוא 30%, ובכל זאת מדי פעם בקשות לוקחות פי עשרה זמן, ופעמיים בשבוע ה-Pod נהרג כי השתמש ביותר מדי זיכרון.</p>
<p>הקוד הוא אותו קוד. מה שהשתנה הוא שה-runtime של Go, החלק שמתזמן goroutines ואוסף זבל, מתכנן לפי המכונה שהוא חושב שיש לו. בשיעור הזה נבדוק מה הוא חושב על CPU ועל זיכרון, נלמד לשאול Pod שרץ לאן הולכים הזמן והזיכרון, ובסוף נבנה image שעולה. כשתסיים יהיו לך שתי הגדרות, כמה פקודות ושורה אחת ב-Dockerfile שמונעות את רוב ההפתעות האלה.</p>`),
  analogy: b("The Go runtime is a building manager who staffs the building by counting the windows. In a container the building has 64 windows but the lease allows two rooms (the CPU limit). An old manager hires 64 cleaners who keep getting thrown out by the landlord every 100 ms (throttling); since 1.25 the manager reads the lease. GOMEMLIMIT is the note on the wall saying 'the storeroom holds 460 boxes': the cleaning crew (GC) works harder as it fills, instead of waiting until the landlord evicts everyone (OOMKill).",
             "ה-runtime של Go הוא מנהל בניין שקובע כמה עובדים לגייס לפי מספר החלונות. בתוך container יש לבניין 64 חלונות, אבל החוזה מתיר רק שני חדרים (ה-CPU limit). מנהל ישן מגייס 64 מנקים, ובעל הבית זורק אותם החוצה כל 100 ms (throttling). מאז 1.25 המנהל קורא את החוזה. ה-GOMEMLIMIT הוא פתק על הקיר שאומר 'במחסן יש מקום ל-460 ארגזים': צוות הניקיון (ה-GC) עובד יותר קשה ככל שהמחסן מתמלא, במקום לחכות שבעל הבית יפנה את כולם (OOMKill)."),
  sections: [
    sec("How many CPUs does Go think it has?", "כמה CPUs חושב Go שיש לו?",
      `<p>The number is called <code>GOMAXPROCS</code>: how many operating system threads may run Go code at the same time. If it matches your CPU limit, all is well. If it's much higher, many threads run together and use up the whole CPU quota at the beginning of a 100 ms period. The kernel then freezes the process until the next period begins. This is throttling, and it explains slow requests while the average CPU looks fine.</p>
<p>Which number you get depends on the Go version. Look at the line "limit 1500m", which is our Pod:</p>
${GO_PROCS_EN}
<p>Before Go 1.25 the runtime counted the CPUs of the node, 64 of them, for a Pod that may use one and a half. Since 1.25 it reads the limit, rounds it up, and checks again every second in case it changed. Two rows are worth remembering: a CPU <em>request</em> is ignored, and the result is never below 2 on a machine that has 2 CPUs.</p>
<p>Don't guess what your service got. Print it once at startup. The sample also shows how to set it in older versions:</p>
${GO_PROCS}
<p>There's a trap in upgrades. The new behaviour depends on the <code>go</code> line in your main module's go.mod, and not only on the compiler. If you build with a new toolchain and the file still says <code>go 1.23</code>, you keep the old behaviour. The log line will tell you.</p>
<p>Many clusters set only CPU requests and no limits. Then Go sees the whole node again. In this case consider setting <code>GOMAXPROCS</code> yourself, to about 1.5-2 times <code>requests.cpu</code>. The arithmetic of throttling, and the same problem in the JVM, Node and Python, are in <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>.</p>
<p>That was the CPU. Memory has its own version of the same story.</p>`,
      `<p>המספר הזה נקרא <code>GOMAXPROCS</code>: כמה threads של מערכת ההפעלה מותר להריץ קוד Go בו-זמנית. אם הוא מתאים ל-CPU limit שלך, הכול טוב. אם הוא גבוה בהרבה, הרבה threads רצים יחד וגומרים את כל ה-CPU quota בתחילת תקופה של 100 ms. אז ה-kernel מקפיא את התהליך עד שמתחילה התקופה הבאה. זה throttling, והוא מסביר בקשות איטיות כשה-CPU הממוצע נראה בסדר.</p>
<p>איזה מספר תקבל תלוי בגרסת Go. הסתכל על השורה של limit 1500m, שהיא ה-Pod שלנו:</p>
${GO_PROCS_HE}
<p>לפני Go 1.25 ה-runtime ספר את ה-CPUs של ה-node, כלומר 64, בשביל Pod שמותר לו להשתמש באחד וחצי. מאז 1.25 הוא קורא את ה-limit, מעגל למעלה, ובודק שוב כל שנייה למקרה שהשתנה. שתי שורות כדאי לזכור: CPU <em>request</em> לא נלקח בחשבון, והתוצאה אף פעם לא יורדת מתחת ל-2 על מכונה שיש לה 2 CPUs.</p>
<p>אל תנחש מה השירות שלך קיבל. הדפס את זה פעם אחת בעלייה. הדוגמה מראה גם איך להגדיר את זה בגרסאות ישנות יותר:</p>
${GO_PROCS}
<p>יש כאן מלכודת בשדרוגים. ההתנהגות החדשה תלויה בשורת ה-<code>go</code> ב-go.mod של המודול הראשי, ולא רק בקומפיילר. אם אתה בונה עם toolchain חדש ובקובץ עדיין כתוב <code>go 1.23</code>, נשארת עם ההתנהגות הישנה. שורת הלוג תגלה לך.</p>
<p>הרבה clusters מגדירים רק CPU requests, בלי limits. אז Go שוב רואה את כל ה-node. במקרה כזה שקול להגדיר את <code>GOMAXPROCS</code> בעצמך, בערך פי 1.5 עד 2 מ-<code>requests.cpu</code>. החשבון של throttling, ואותה בעיה ב-JVM, ב-Node וב-Python, נמצאים בשיעור על <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>.</p>
<p>זה היה ה-CPU. לזיכרון יש גרסה משלו לאותו סיפור.</p>`),

    sec("Why the Pod is killed for memory", "למה ה-Pod נהרג על זיכרון",
      `<p>Go doesn't clean memory all the time. It waits until the heap has grown by a certain percentage above what was still in use after the last collection (the live heap). The percentage is <code>GOGC</code>, 100 by default, so the heap may double before the next collection. The first block below is this arithmetic. The second block adds the setting that our Pod is missing:</p>
${GO_MEM}
<p>Now try it on a service with 300 MiB of live heap. With <code>GOGC=100</code> the next collection starts near 600 MiB. On a laptop nobody notices. Under a limit of 512Mi the kernel kills the process first, although it had plenty of garbage it could have thrown away. It simply didn't know about the limit.</p>
<p><code>GOMEMLIMIT</code> tells it. As the total memory of the runtime gets close to that number, the GC runs more often, and short bursts survive. Set it to about 90% of the container's limit, to leave room for memory that the Go runtime doesn't manage.</p>
<p>It's a soft limit, on purpose. It pays with CPU to save memory, and it won't save you from a real leak. If the live data itself doesn't fit, the GC stops trying at about 50% of the CPU and lets the memory grow.</p>
<p>Before you call it a leak, compare <code>process_resident_memory_bytes</code> with the heap: after a peak the runtime returns memory to the operating system gradually.</p>
<p>If the GC works harder, does it also stop your requests more?</p>`,
      `<p>Go לא מנקה זיכרון כל הזמן. הוא מחכה עד שה-heap גדל באחוז מסוים מעל מה שעדיין היה בשימוש אחרי האיסוף האחרון (ה-live heap). האחוז הזה הוא <code>GOGC</code>, וברירת המחדל היא 100, כלומר ה-heap יכול להכפיל את עצמו לפני האיסוף הבא. הבלוק הראשון כאן הוא החשבון הזה. הבלוק השני מוסיף את ההגדרה שחסרה ל-Pod שלנו:</p>
${GO_MEM}
<p>נסה את זה על שירות עם 300 MiB של live heap. עם <code>GOGC=100</code> האיסוף הבא מתחיל ליד 600 MiB. בלפטופ אף אחד לא שם לב. תחת limit של 512Mi ה-kernel הורג את התהליך קודם, למרות שהיה לו הרבה זבל שאפשר לזרוק. הוא פשוט לא ידע על המגבלה.</p>
<p>ההגדרה <code>GOMEMLIMIT</code> מספרת לו. ככל שסך הזיכרון של ה-runtime מתקרב למספר הזה, ה-GC רץ לעיתים קרובות יותר, ו-bursts קצרים שורדים. קבע אותה לבערך 90% מה-limit של ה-container, כדי להשאיר מקום לזיכרון שה-runtime של Go לא מנהל.</p>
<p>זאת מגבלה רכה, בכוונה. היא משלמת ב-CPU כדי לחסוך זיכרון, ולא תציל אותך מדליפה אמיתית. אם המידע החי עצמו לא נכנס, ה-GC מפסיק להתאמץ בבערך 50% מה-CPU ונותן לזיכרון לגדול.</p>
<p>לפני שאתה קורא למשהו דליפה, השווה את <code>process_resident_memory_bytes</code> ל-heap. אחרי שיא, ה-runtime מחזיר זיכרון למערכת ההפעלה בהדרגה, ולכן התהליך יכול להיראות גדול יותר ממה שהוא באמת צורך.</p>
<p>אם ה-GC עובד קשה יותר, האם הוא גם עוצר יותר את הבקשות שלך?</p>`),

    sec("The GC pause is tiny. What costs you is elsewhere", "העצירה של ה-GC זעירה, והמחיר נמצא במקום אחר",
      `<p>Not in the way you might expect. Go's collector works while your code runs, and stops everything only twice in a cycle, usually for tens to hundreds of microseconds. You can see this by asking the runtime to print a line per cycle. The comments under the line decode it. Look for the two STW (stop the world) numbers, and then for the word "assist":</p>
${GO_GCTRACE}
<p>The pauses are 0.045 and 0.061 ms, nobody will feel them. The cost is in the rest of the line, and there are two parts to it.</p>
<p>The first is <strong>mark assist</strong>. A goroutine that allocates memory while the GC is marking has to help with the marking, in proportion to what it allocated. So a handler that allocates a lot becomes slower in every cycle, and that's your request. The second is <strong>CPU</strong>. The background work takes 25% of <code>GOMAXPROCS</code>. If that number is too high for your limit, the GC burns the quota too, and we're back at throttling.</p>
<p>A newer collector helps a little. <strong>Green Tea</strong> was an experiment in Go 1.25 (<code>GOEXPERIMENT=greenteagc</code>) and is the default since Go 1.26. The Go team expected 10-40% less GC overhead in programs that load it heavily, so measure before and after the upgrade.</p>
<p>The cheapest tuning is still to allocate less. Reuse buffers, give slices and maps their size in advance, avoid conversions between <code>[]byte</code> and <code>string</code> that you don't need, and follow the result with <code>-benchmem</code>, as in the last lines of the sample.</p>
<p>Which part of the code allocates so much? You don't have to guess.</p>`,
      `<p>לא בדרך שאפשר לצפות. ה-collector של Go עובד בזמן שהקוד שלך רץ, ועוצר הכול רק פעמיים בכל מחזור, בדרך כלל לעשרות עד מאות מיקרו-שניות. אפשר לראות את זה אם מבקשים מה-runtime להדפיס שורה לכל מחזור. ההערות שמתחת לשורה מפענחות אותה. חפש את שני מספרי ה-STW (stop the world), ואז את המילה "assist":</p>
${GO_GCTRACE}
<p>העצירות הן 0.045 ms וגם 0.061 ms, ואף אחד לא ירגיש אותן. המחיר נמצא בשאר השורה, ויש לו שני חלקים.</p>
<p>הראשון הוא <strong>mark assist</strong>. goroutine שמקצה זיכרון בזמן שה-GC עושה marking צריכה לעזור לו, ביחס לכמות שהקצתה. לכן handler שמקצה הרבה נהיה איטי יותר בכל מחזור, וזאת הבקשה שלך. השני הוא <strong>CPU</strong>. העבודה ברקע לוקחת 25% מ-<code>GOMAXPROCS</code>. אם המספר הזה גבוה מדי ביחס ל-limit, גם ה-GC שורף את ה-quota, וחזרנו ל-throttling.</p>
<p>collector חדש יותר עוזר קצת. <strong>Green Tea</strong> היה ניסוי ב-Go 1.25 (<code>GOEXPERIMENT=greenteagc</code>), והוא ברירת המחדל מאז Go 1.26. צוות Go ציפה ל-10-40% פחות תקורת GC בתוכנות שמעמיסות עליו, אז מדוד את השירות שלך לפני השדרוג ואחריו.</p>
<p>הכיול הזול ביותר הוא עדיין להקצות פחות. השתמש שוב ב-buffers, תן ל-slices ול-maps את הגודל שלהם מראש, הימנע מהמרות שלא צריך בין <code>[]byte</code> ל-<code>string</code>, ועקוב אחרי התוצאה עם <code>-benchmem</code>, כמו בשורות האחרונות של הדוגמה.</p>
<p>איזה חלק בקוד מקצה כל כך הרבה? לא צריך לנחש.</p>`),

    sec("Asking a running Pod: pprof", "לשאול Pod שרץ: pprof",
      `<p>Go has a profiler inside, <code>pprof</code>, and it can answer from a live Pod. It listens on localhost in the Pod and <code>kubectl port-forward</code> brings it to your machine, so nothing is opened to the world. Each command below answers another question, written in its comment:</p>
${GO_PPROF2}
<p>Two of them look alike and are often confused. <strong>inuse_space</strong>, the default of the heap profile, tells you who holds memory <em>now</em>. That's the one for a Pod that grows. <strong>alloc_space</strong> tells you who creates the garbage, and that's the one for a busy GC.</p>
<p>For a slow leak, take two snapshots with some time between them and compare them with <code>-diff_base</code>. Whatever grew is at the top. In the example it's an LRU cache that never evicts anything, with 91% of the growth.</p>
<p>Know also what you won't see. A CPU profile shows only the time <em>on</em> the CPU. Time in which the process was frozen or waiting isn't there. For that use <code>/debug/pprof/trace</code>, the <code>block</code> and <code>mutex</code> profiles, or the cgroup's <code>cpu.stat</code>. And keep the listener on localhost, or on an admin port behind a NetworkPolicy, because profiles expose your code and cost CPU while they run.</p>
<p>The <code>goroutine</code> profile deserves a section of its own, since it finds a leak that the heap profile doesn't explain.</p>`,
      `<p>בתוך Go יש profiler, ששמו <code>pprof</code>, והוא יודע לענות מתוך Pod חי. הוא מאזין על localhost בתוך ה-Pod, והפקודה <code>kubectl port-forward</code> מביאה אותו למכונה שלך, כך ששום דבר לא נפתח לעולם. כל פקודה כאן עונה על שאלה אחרת, שכתובה בהערה שלה:</p>
${GO_PPROF2}
<p>שתיים מהן נראות דומות, והרבה פעמים מתבלבלים ביניהן. <strong>inuse_space</strong>, ברירת המחדל של פרופיל ה-heap, אומר לך מי מחזיק זיכרון <em>עכשיו</em>. זה המתאים ל-Pod שגדל. <strong>alloc_space</strong> אומר לך מי מייצר את הזבל, וזה המתאים ל-GC עמוס.</p>
<p>לדליפה איטית, קח שני snapshots עם קצת זמן ביניהם והשווה אותם עם <code>-diff_base</code>. מה שגדל נמצא למעלה. בדוגמה זה LRU cache שאף פעם לא מפנה כלום, והוא אחראי ל-91% מהגידול.</p>
<p>כדאי לדעת גם מה לא תראה. CPU profile מראה רק זמן <em>על</em> ה-CPU. זמן שבו התהליך היה קפוא או חיכה לא נמצא שם. לזה יש את <code>/debug/pprof/trace</code>, את הפרופילים <code>block</code> ו-<code>mutex</code>, או את <code>cpu.stat</code> של ה-cgroup. והשאר את ה-listener על localhost, או על port של admin מאחורי NetworkPolicy, כי profiles חושפים את הקוד שלך ועולים CPU בזמן שהם רצים.</p>
<p>לפרופיל <code>goroutine</code> מגיע חלק משלו, כי הוא מוצא דליפה שפרופיל ה-heap לא מסביר.</p>`),

    sec("Goroutines that never end", "goroutines שלא נגמרות",
      `<p>A goroutine that waits for something that will never happen stays forever, together with its stack and everything it points to. One is nothing. A few per request, after a week, is a killed Pod. In this function, imagine that the caller gave up through <code>ctx.Done()</code>, and ask who receives from the channel:</p>
${GO_LEAK}
<p>Nobody. The goroutine is stuck at the send, and the profile below shows 47,960 like it on the same line of code. The smallest fix is a buffer of one: the send finishes even without a receiver, and the goroutine exits. A better one is to pass <code>ctx</code> on, so that the work itself stops.</p>
<p>The other usual causes are relatives of this one. A loop on a ticker or a channel has no <code>case &lt;-ctx.Done()</code>. An HTTP response body is never closed. A pool of workers reads from a channel that nobody closes.</p>
<p>To find a leak in production, graph <code>go_goroutines</code>. Flat traffic with a rising line is a leak, and the output of <code>debug=1</code> points to the line. In tests, <code>goleak</code> fails a test that leaves goroutines behind. Go 1.27 also has a profile named <code>goroutineleak</code> (in 1.26 it was an experiment). It reports goroutines that can never wake up, at <code>/debug/pprof/goroutineleak</code>.</p>
<p>One surprise is left: a container that doesn't start.</p>`,
      `<p>goroutine שמחכה למשהו שלא יקרה לעולם נשארת לנצח, יחד עם ה-stack שלה וכל מה שהיא מצביעה עליו. אחת זה כלום. כמה כאלה בכל בקשה, אחרי שבוע, זה Pod שנהרג. בפונקציה הזאת, דמיין שהקורא ויתר דרך <code>ctx.Done()</code>, ושאל מי מקבל מה-channel:</p>
${GO_LEAK}
<p>אף אחד. ה-goroutine תקועה על ה-send, והפרופיל שמתחת מראה 47,960 כמוה על אותה שורת קוד. התיקון הקטן ביותר הוא buffer בגודל אחד: ה-send מסתיים גם בלי מקבל, וה-goroutine יוצאת. תיקון טוב יותר הוא להעביר הלאה את <code>ctx</code>, כדי שהעבודה עצמה תיעצר.</p>
<p>הסיבות הנפוצות האחרות הן קרובות משפחה של זאת. לולאה על ticker או על channel בלי <code>case &lt;-ctx.Done()</code>. body של תשובת HTTP שאף פעם לא נסגר. pool של workers שקורא מ-channel שאף אחד לא סוגר.</p>
<p>כדי למצוא דליפה בפרודקשן, צייר גרף של <code>go_goroutines</code>. תעבורה שטוחה עם קו שעולה היא דליפה, והפלט של <code>debug=1</code> מצביע על השורה. בטסטים, <code>goleak</code> מכשיל טסט שמשאיר אחריו goroutines. ב-Go 1.27 יש גם פרופיל בשם <code>goroutineleak</code> (ב-1.26 הוא היה ניסוי). הוא משתמש ב-garbage collector כדי לדווח על goroutines שלעולם לא יוכלו להתעורר, בכתובת <code>/debug/pprof/goroutineleak</code>.</p>
<p>ה-Pod שלנו כבר מהיר ונשאר בתוך הזיכרון שלו. נשארה הפתעה אחת, container שבכלל לא עולה.</p>`),

    sec("A static binary, and the smallest image that works", "binary סטטי, וה-image הקטן ביותר שעובד",
      `<p>The error is confusing: <code>exec /api: no such file or directory</code>, about a file that is clearly there. The sample shows where it comes from. Compare the two builds at the top, with and without <code>CGO_ENABLED=0</code>:</p>
${GO_STATIC}
<p>The first binary is linked to the C library of the machine that built it, because <code>net</code> and <code>os/user</code> use C code when a compiler is available. In a minimal image there is no such library, and also no loader to look for it. The missing file in the message is the loader, not your program. With <code>CGO_ENABLED=0</code> the binary is static and needs neither.</p>
<p>A static binary can run in an almost empty image, but "empty" also means no CA certificates and no time zones, as the next errors in the sample show. So choose the base by what it contains:</p>
<table>
<tr><th>Base image</th><th>Contains</th><th>Fits</th></tr>
<tr><td><code>scratch</code></td><td>nothing: add CA certs, tzdata and a user yourself</td><td>teams that want zero bytes and own the details</td></tr>
<tr><td><code>gcr.io/distroless/static-debian13:nonroot</code></td><td>CA certs, tzdata, <code>/etc/passwd</code> with uid 65532, no shell</td><td>the default for <code>CGO_ENABLED=0</code> Go</td></tr>
<tr><td><code>gcr.io/distroless/base-debian13</code></td><td>the above plus glibc and libssl</td><td>binaries that need cgo</td></tr>
<tr><td><code>alpine</code></td><td>musl, busybox shell, apk</td><td>when you want a shell; cgo must then be built against musl</td></tr>
</table>
<p>For most Go services the second row is the right one. It already has the certificates, the time zones and a non-root user. There's no shell, so to look inside use <code>kubectl debug</code>, as in the end of the sample.</p>
<p>Without cgo you give up very little. Go uses its own DNS resolver, which reads <code>/etc/resolv.conf</code>, so <code>ndots:5</code> of Kubernetes still applies, and it looks up users by itself. You lose only what really needs C: SQLite through mattn/go-sqlite3, and some Kerberos and GPU libraries.</p>
<p>So here is what the Pod from the beginning needed. A Go version and a go.mod that read the CPU limit, for the slow requests. <code>GOMEMLIMIT</code> at about 90% of the memory limit, for the kills, and pprof to check that there is no leak behind them. The thing to remember: the runtime plans according to what it's told, so tell it about the limits.</p>
<p>Next: the connections and timeouts of the same service in <a href="#/lesson/go-http-server-internals">Go net/http in production</a>, and choosing limits in <a href="#/lesson/k8s-resources">Kubernetes resources</a>.</p>`,
      `<p>השגיאה מבלבלת: <code>exec /api: no such file or directory</code>, על קובץ שבבירור נמצא שם. הדוגמה מראה מאיפה היא באה. השווה את שני ה-builds שלמעלה, עם <code>CGO_ENABLED=0</code> ובלעדיו:</p>
${GO_STATIC}
<p>ה-binary הראשון מקושר לספריית ה-C של המכונה שבנתה אותו, כי <code>net</code> ו-<code>os/user</code> משתמשים בקוד C כשיש קומפיילר. ב-image מינימלי אין ספרייה כזאת, וגם אין loader שיחפש אותה. הקובץ שחסר בהודעה הוא ה-loader, לא התוכנית שלך. עם <code>CGO_ENABLED=0</code> ה-binary סטטי ולא צריך אף אחד מהם.</p>
<p>binary סטטי יכול לרוץ ב-image כמעט ריק, אבל "ריק" אומר גם בלי תעודות CA ובלי אזורי זמן, כמו שהשגיאות הבאות בדוגמה מראות. לכן בחר את ה-base לפי מה שיש בו:</p>
<table>
<tr><th>Base image</th><th>מה יש בו</th><th>מתאים ל</th></tr>
<tr><td><code>scratch</code></td><td>כלום: CA certs, tzdata ומשתמש מוסיפים לבד</td><td>צוותים שרוצים אפס בתים ולוקחים אחריות על הפרטים</td></tr>
<tr><td><code>gcr.io/distroless/static-debian13:nonroot</code></td><td>CA certs, tzdata, <code>/etc/passwd</code> עם uid 65532, בלי shell</td><td>ברירת המחדל ל-Go עם <code>CGO_ENABLED=0</code></td></tr>
<tr><td><code>gcr.io/distroless/base-debian13</code></td><td>כל מה שלמעלה ועוד glibc ו-libssl</td><td>binaries שצריכים cgo</td></tr>
<tr><td><code>alpine</code></td><td>musl, shell של busybox ו-apk</td><td>כשאתה רוצה shell; אז את ה-cgo צריך לבנות מול musl</td></tr>
</table>
<p>לרוב שירותי ה-Go מתאימה השורה השנייה. יש בה כבר את התעודות, את אזורי הזמן ומשתמש שאינו root. אין שם shell, ולכן כדי להסתכל פנימה משתמשים ב-<code>kubectl debug</code>, כמו בסוף הדוגמה.</p>
<p>על מה מוותרים בלי cgo? על מעט מאוד. Go משתמש ב-DNS resolver משלו, שקורא את <code>/etc/resolv.conf</code>, ולכן ה-<code>ndots:5</code> של Kubernetes עדיין חל, והוא מחפש משתמשים בעצמו. מאבדים רק את מה שבאמת צריך C: SQLite דרך mattn/go-sqlite3, וכמה ספריות של Kerberos ושל GPU.</p>
<p>אז זה מה שה-Pod מההתחלה היה צריך. גרסת Go ו-go.mod שקוראים את ה-CPU limit, בשביל הבקשות האיטיות. <code>GOMEMLIMIT</code> בערך ב-90% ממגבלת הזיכרון, בשביל ההריגות, ו-pprof כדי לבדוק שאין מאחוריהן דליפה. מה לזכור: ה-runtime מתכנן לפי מה שאומרים לו, אז ספר לו על המגבלות.</p>
<p>החיבורים וה-timeouts של אותו שירות נמצאים בשיעור על <a href="#/lesson/go-http-server-internals">net/http של Go בפרודקשן</a>, והדרך לבחור limits ו-requests נמצאת בשיעור על <a href="#/lesson/k8s-resources">resources ב-Kubernetes</a>.</p>`)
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
