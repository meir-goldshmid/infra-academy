window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Backend web frameworks — the infra/production angle: servers, workers, timeouts, health, shutdown */

INFRA.lessons.push({
  id: "python-web-frameworks",
  track: "architecture",
  order: 70,
  icon: "🐍",
  level: 2,
  minutes: 16,
  title: { en: "Flask vs FastAPI vs Django in Production", he: "Flask מול FastAPI מול Django ב-production" },
  tldr: {
    en: "The framework is the easy choice; what decides production behavior is the server around it (WSGI vs ASGI, gunicorn/uvicorn/granian), how many workers you run, and whether anything blocks the event loop.",
    he: "בחירת ה-framework היא החלק הקל; מה שקובע איך השירות יתנהג ב-production זה השרת שעוטף אותו (WSGI מול ASGI, gunicorn/uvicorn/granian), כמה worker-ים אתה מריץ, והאם משהו חוסם את ה-event loop."
  },
  intro: {
    en: `<p>Your team is starting a Python service, and the first meeting is about the framework: Flask, FastAPI or Django. After an hour you choose FastAPI, because "it's async, so it's fast". A month later the service is in production, traffic grows, and every endpoint becomes slow at once, even <code>/healthz</code>. The CPU is almost idle. Kubernetes starts to restart Pods that have nothing wrong with them.</p>
<p>The framework isn't the reason. What decides how a Python service behaves in production is the server around it, the number of workers, and what your code does while it waits. In this lesson we'll compare the three frameworks briefly, and spend most of the time on those parts. By the end you'll be able to size the workers, set the timeouts, and find out what happened to that service.</p>`,
    he: `<p>הצוות שלך מתחיל שירות ב-Python, ובישיבה הראשונה צריך לבחור framework, בין Flask ל-FastAPI ול-Django. אחרי שעה אתם בוחרים ב-FastAPI, כי "הוא async, אז הוא מהיר". חודש אחר כך השירות ב-production, התעבורה גדלה, וכל ה-endpoints נהיים איטיים בבת אחת, אפילו <code>/healthz</code>. ה-CPU כמעט לא עובד. Kubernetes מתחיל לאתחל Pod-ים שאין בהם שום תקלה.</p>
<p>ה-framework הוא לא הסיבה. מה שקובע איך שירות Python מתנהג ב-production הוא השרת שעוטף אותו, מספר ה-worker-ים, ומה הקוד שלך עושה בזמן שהוא מחכה. בשיעור הזה נשווה בקצרה בין שלושת ה-frameworks, ונקדיש את רוב הזמן לחלקים האלה. בסוף תדע לקבוע את מספר ה-worker-ים, להגדיר את ה-timeouts, ולהבין מה קרה לשירות הזה.</p>`
  },
  analogy: {
    en: "The framework is the recipe; the server is the kitchen staff. Flask and Django are classic kitchens where each cook (sync worker) handles one dish start to finish — simple, but ten cooks means at most ten dishes at once. FastAPI is one very fast cook juggling many pans (async) — brilliant while dishes simmer (IO), but if he stops to knead dough by hand (a blocking call), every pan burns.",
    he: "ה-framework הוא המתכון; השרת הוא צוות המטבח. Flask ו-Django הם מטבח קלאסי שבו כל טבח (sync worker) מכין מנה אחת מההתחלה ועד הסוף — פשוט, אבל עשרה טבחים זה לכל היותר עשר מנות במקביל. FastAPI הוא טבח אחד מהיר מאוד שמלהטט בהרבה מחבתות (async) — מבריק כל עוד המנות מתבשלות לבד (IO), אבל אם הוא עוצר ללוש בצק בידיים (קריאה חוסמת), כל המחבתות נשרפות."
  },
  sections: [
    {
      h: { en: "The same endpoint in Flask, FastAPI and Django", he: "אותו endpoint ב-Flask, ב-FastAPI וב-Django" },
      body: {
        en: `<p>Let's start with the choice that took the hour. Here is a small endpoint in each framework. While you read, notice how much each one gives you and how much it leaves to you. Flask first:</p>
<pre># Flask 3 (WSGI, sync) — app.py
from flask import Flask, jsonify
app = Flask(__name__)

@app.get("/healthz")
def healthz():
    return jsonify(ok=True)

@app.get("/users/&lt;int:uid&gt;")
def get_user(uid):
    return jsonify(id=uid, name="dana")</pre>
<p>Flask gives you routing and little else. FastAPI adds types: the class <code>UserIn</code> describes the request body, and an invalid body is rejected before your function runs:</p>
<pre># FastAPI (ASGI, async-first, Pydantic v2) — main.py
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI()

class UserIn(BaseModel):
    email: str
    age: int = Field(ge=18, le=120)

@app.get("/healthz")
async def healthz():
    return {"ok": True}

@app.post("/users", status_code=201)
async def create_user(u: UserIn):      # invalid body -&gt; automatic 422 with field errors
    return {"email": u.email}</pre>
<p>Django comes with a full set of tools, so even a small view already uses its ORM (the layer that turns database rows into Python objects):</p>
<pre># Django 5 — users/views.py  (+ urls.py, models.py, settings.py ...)
from django.http import JsonResponse
from .models import User

def get_user(request, uid):
    u = User.objects.get(pk=uid)        # ORM, migrations, admin come for free
    return JsonResponse({"id": u.id, "email": u.email})</pre>
<p>Side by side, the first row of the table will matter most in the rest of this lesson:</p>
<table>
<tr><th></th><th>Flask</th><th>FastAPI</th><th>Django</th></tr>
<tr><td>Interface</td><td>WSGI (sync)</td><td>ASGI (async + sync)</td><td>WSGI or ASGI (async views since 3.1)</td></tr>
<tr><td>Philosophy</td><td>Micro, pick your own libs</td><td>Typed APIs, OpenAPI docs at <code>/docs</code></td><td>Batteries included: ORM, admin, auth, migrations</td></tr>
<tr><td>Validation</td><td>Add-on (marshmallow, pydantic)</td><td>Pydantic built in (422 on bad input)</td><td>Forms / DRF serializers</td></tr>
<tr><td>Prod server</td><td>gunicorn (sync/gthread)</td><td>uvicorn / gunicorn+uvicorn workers / granian</td><td>gunicorn (WSGI) or uvicorn (ASGI)</td></tr>
<tr><td>Sweet spot</td><td>Small services, glue</td><td>IO-heavy JSON APIs, ML model serving</td><td>CRUD products, back-offices, content</td></tr>
</table>
<p>All three run in large systems, so popularity won't decide for you:</p>
<blockquote>💡 Real world: Instagram runs one of the largest Django deployments in the world; many ML teams expose models through FastAPI. Neither proves the framework is "fast" — both prove that architecture and ops matter more than framework benchmarks.</blockquote>
<p>That first row said WSGI and ASGI. What do these names mean, and who actually receives the requests?</p>`,
        he: `<p>נתחיל מהבחירה שלקחה שעה. הנה endpoint קטן בכל אחד מה-frameworks. תוך כדי קריאה, שים לב כמה כל אחד נותן לך וכמה הוא משאיר לך. קודם Flask:</p>
<pre># Flask 3 (WSGI, sync) — app.py
from flask import Flask, jsonify
app = Flask(__name__)

@app.get("/healthz")
def healthz():
    return jsonify(ok=True)

@app.get("/users/&lt;int:uid&gt;")
def get_user(uid):
    return jsonify(id=uid, name="dana")</pre>
<p>Flask נותן לך routing ולא הרבה יותר. FastAPI מוסיף types: המחלקה <code>UserIn</code> מתארת את ה-body של הבקשה, ו-body לא תקין נדחה עוד לפני שהפונקציה שלך רצה:</p>
<pre># FastAPI (ASGI, async-first, Pydantic v2) — main.py
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI()

class UserIn(BaseModel):
    email: str
    age: int = Field(ge=18, le=120)

@app.get("/healthz")
async def healthz():
    return {"ok": True}

@app.post("/users", status_code=201)
async def create_user(u: UserIn):      # invalid body -&gt; automatic 422 with field errors
    return {"email": u.email}</pre>
<p>Django מגיע עם ערכת כלים מלאה, ולכן אפילו view קטן כבר משתמש ב-ORM שלו (השכבה שהופכת שורות בדאטהבייס לאובייקטים של Python):</p>
<pre># Django 5 — users/views.py  (+ urls.py, models.py, settings.py ...)
from django.http import JsonResponse
from .models import User

def get_user(request, uid):
    u = User.objects.get(pk=uid)        # ORM, migrations, admin come for free
    return JsonResponse({"id": u.id, "email": u.email})</pre>
<p>בהשוואה ביניהם, השורה הראשונה בטבלה היא זו שתשפיע הכי הרבה על המשך השיעור:</p>
<table>
<tr><th></th><th>Flask</th><th>FastAPI</th><th>Django</th></tr>
<tr><td>ממשק</td><td>WSGI (sync)</td><td>ASGI (async + sync)</td><td>WSGI או ASGI (async views מאז 3.1)</td></tr>
<tr><td>פילוסופיה</td><td>מיקרו, אתה בוחר ספריות</td><td>APIs עם types, תיעוד OpenAPI ב-<code>/docs</code></td><td>הכול כלול: ORM, admin, auth, migrations</td></tr>
<tr><td>Validation</td><td>תוסף (marshmallow, pydantic)</td><td>Pydantic מובנה (422 על קלט לא תקין)</td><td>Forms / serializers של DRF</td></tr>
<tr><td>שרת ל-prod</td><td>gunicorn (sync/gthread)</td><td>uvicorn / gunicorn עם uvicorn workers / granian</td><td>gunicorn (WSGI) או uvicorn (ASGI)</td></tr>
<tr><td>איפה הוא מצטיין</td><td>שירותים קטנים, glue</td><td>JSON APIs עתירי IO, הגשת מודלים של ML</td><td>מוצרי CRUD, back-office, תוכן</td></tr>
</table>
<p>שלושתם רצים במערכות גדולות, כך שהפופולריות לא תחליט בשבילך:</p>
<blockquote>💡 Real world: אינסטגרם מריצה את אחד מה-deployments הגדולים בעולם של Django; הרבה צוותי ML חושפים מודלים דרך FastAPI. אף אחד מהם לא מוכיח שה-framework "מהיר" — שניהם מוכיחים שארכיטקטורה ו-ops חשובים יותר מ-benchmarks של frameworks.</blockquote>
<p>בשורה הראשונה היה כתוב WSGI ו-ASGI. מה השמות האלה אומרים, ומי בעצם מקבל את הבקשות?</p>`
      }
    },
    {
      h: { en: "Who answers the socket: WSGI, ASGI and their servers", he: "מי עונה ל-socket: הממשקים WSGI ו-ASGI, והשרתים שלהם" },
      body: {
        en: `<p>In production, a Python framework doesn't listen on a socket. A separate <strong>server</strong> does, and it calls your app through a standard interface. <strong>WSGI</strong> (PEP 3333) is a plain function call: one request holds one worker thread until the function returns. <strong>ASGI</strong> is the async successor. The app is an <code>async</code> callable, and it also supports WebSockets, long-polling and HTTP/2 streams.</p>
<p>The interface narrows down the servers you can use. In the table, look at the "Model" column, because it tells you how many requests one process can hold:</p>
<table>
<tr><th>Server</th><th>Speaks</th><th>Model</th><th>Use it for</th></tr>
<tr><td>gunicorn <code>-k sync</code> (default)</td><td>WSGI</td><td>pre-fork processes, 1 request per worker</td><td>Flask/Django, CPU-ish or simple apps</td></tr>
<tr><td>gunicorn <code>-k gthread --threads 4</code></td><td>WSGI</td><td>processes × threads</td><td>Flask/Django that wait on DB/HTTP</td></tr>
<tr><td>gunicorn <code>-k uvicorn_worker.UvicornWorker</code></td><td>ASGI</td><td>gunicorn manages processes, each runs an asyncio loop</td><td>FastAPI with gunicorn's process mgmt</td></tr>
<tr><td>uvicorn <code>--workers N</code></td><td>ASGI</td><td>N processes, asyncio + uvloop + httptools</td><td>FastAPI/Starlette, one process per container in k8s</td></tr>
<tr><td>granian</td><td>WSGI + ASGI + RSGI</td><td>Rust (hyper/tokio) HTTP core</td><td>Higher throughput, HTTP/2, one binary for both worlds</td></tr>
</table>
<p>The server built into your framework isn't in the table, and that's on purpose. <strong>Never</strong> run <code>flask run</code>, <code>app.run()</code> or <code>manage.py runserver</code> in production. They tell you so themselves: <code>WARNING: This is a development server. Do not use it in a production deployment.</code> They run a single process with auto-reload, without timeouts and with nobody to replace a dead worker. In debug mode they also include the Werkzeug debugger, and if that is exposed, anyone can run code on your machine.</p>
<p><strong>How many workers do you need?</strong> It depends on the model. In the sample, compare how many requests each command can handle at the same time:</p>
<pre># sync workers (gunicorn docs' starting point)
workers = (2 x CPU) + 1          # 2 vCPU -&gt; 5 workers -&gt; max 5 concurrent requests

# gthread: concurrency = workers x threads
gunicorn app:app -k gthread -w 3 --threads 8      # 24 in-flight requests

# async (uvicorn): 1 worker per core is enough; each holds 1000s of idle connections
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 2</pre>
<p>Five sync workers mean five requests, and the sixth waits. Threads raise the number cheaply when requests mostly wait for a database. An async worker holds thousands of idle connections, so one per core is enough.</p>
<p>In Kubernetes, prefer <strong>fewer workers per Pod and more Pods</strong>, with 1-2 vCPU per Pod. Set the number of workers from the Pod's CPU <em>limit</em>, not from the cores of the node. <code>os.cpu_count()</code> returns the 64 cores of the node, so the formula gives 129 workers, and together they push the Pod out of memory.</p>
<p>That happens because every worker is a separate process with its own memory:</p>
<blockquote>⚠️ Production tip: a Django worker typically takes 80-200 MB RSS, so 5 workers can use up to 1 GB before any traffic arrives. <code>--preload</code> loads the app once and shares its memory pages between the workers (copy-on-write). <code>--max-requests 1000 --max-requests-jitter 100</code> replaces workers after a while, which limits the damage of a memory leak.</blockquote>
<p>Processes are expensive, so why not run one process with many threads?</p>`,
        he: `<p>ב-production, ה-framework של Python לא מאזין בעצמו על socket. <strong>שרת</strong> נפרד עושה את זה, וקורא לאפליקציה שלך דרך ממשק סטנדרטי. <strong>WSGI</strong> (PEP 3333) הוא קריאה רגילה לפונקציה: בקשה אחת תופסת thread אחד של worker עד שהפונקציה חוזרת. <strong>ASGI</strong> הוא היורש ה-async. האפליקציה היא callable מסוג <code>async</code>, והוא תומך גם ב-WebSockets, ב-long-polling וב-streams של HTTP/2.</p>
<p>הממשק מצמצם את השרתים שאפשר להשתמש בהם. בטבלה, הסתכל על העמודה "מודל", כי היא אומרת כמה בקשות process אחד יכול להחזיק:</p>
<table>
<tr><th>שרת</th><th>מדבר</th><th>מודל</th><th>מתי</th></tr>
<tr><td>gunicorn <code>-k sync</code> (ברירת מחדל)</td><td>WSGI</td><td>pre-fork processes, בקשה אחת לכל worker</td><td>Flask/Django, אפליקציות פשוטות או CPU-יות</td></tr>
<tr><td>gunicorn <code>-k gthread --threads 4</code></td><td>WSGI</td><td>processes × threads</td><td>Flask/Django שמחכים ל-DB/HTTP</td></tr>
<tr><td>gunicorn <code>-k uvicorn_worker.UvicornWorker</code></td><td>ASGI</td><td>gunicorn מנהל processes, בכל אחד רץ asyncio loop</td><td>FastAPI עם ניהול ה-processes של gunicorn</td></tr>
<tr><td>uvicorn <code>--workers N</code></td><td>ASGI</td><td>N processes, asyncio + uvloop + httptools</td><td>FastAPI/Starlette, process אחד לכל container ב-k8s</td></tr>
<tr><td>granian</td><td>WSGI + ASGI + RSGI</td><td>ליבת HTTP ב-Rust (hyper/tokio)</td><td>throughput גבוה יותר, HTTP/2, בינארי אחד לשני העולמות</td></tr>
</table>
<p>השרת המובנה של ה-framework לא מופיע בטבלה, ובכוונה. <strong>לעולם</strong> אל תריץ <code>flask run</code>, <code>app.run()</code> או <code>manage.py runserver</code> ב-production. הם אומרים את זה בעצמם: <code>WARNING: This is a development server. Do not use it in a production deployment.</code> הם מריצים process יחיד עם auto-reload, בלי timeouts ובלי מי שיחליף worker שמת. במצב debug יש בהם גם את ה-debugger של Werkzeug, ואם הוא חשוף, כל אחד יכול להריץ קוד על המכונה שלך.</p>
<p><strong>כמה worker-ים צריך?</strong> תלוי במודל. בדוגמה, השווה כמה בקשות כל פקודה יכולה לטפל בהן באותו זמן:</p>
<pre># sync workers (gunicorn docs' starting point)
workers = (2 x CPU) + 1          # 2 vCPU -&gt; 5 workers -&gt; max 5 concurrent requests

# gthread: concurrency = workers x threads
gunicorn app:app -k gthread -w 3 --threads 8      # 24 in-flight requests

# async (uvicorn): 1 worker per core is enough; each holds 1000s of idle connections
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 2</pre>
<p>חמישה worker-ים מסוג sync הם חמש בקשות, והשישית מחכה. threads מעלים את המספר בזול כשהבקשות בעיקר מחכות לדאטהבייס. worker מסוג async מחזיק אלפי חיבורים שקטים, ולכן מספיק אחד לכל ליבה.</p>
<p>ב-Kubernetes עדיף <strong>פחות worker-ים בכל Pod ויותר Pod-ים</strong>, עם 1-2 vCPU ל-Pod. קבע את מספר ה-worker-ים לפי ה-CPU <em>limit</em> של ה-Pod, ולא לפי הליבות של ה-node. הפונקציה <code>os.cpu_count()</code> מחזירה את 64 הליבות של ה-node, ואז הנוסחה נותנת 129 worker-ים, שביחד גומרים ל-Pod את הזיכרון.</p>
<p>זה קורה כי כל worker הוא process נפרד עם זיכרון משלו:</p>
<blockquote>⚠️ טיפ ל-production: worker של Django תופס בדרך כלל 80-200 MB RSS, כך שחמישה worker-ים יכולים להגיע ל-1 GB עוד לפני שהגיעה תעבורה. האפשרות <code>--preload</code> טוענת את האפליקציה פעם אחת ומשתפת את דפי הזיכרון בין ה-worker-ים (copy-on-write). עם <code>--max-requests 1000 --max-requests-jitter 100</code> כל worker מוחלף אחרי זמן מה, וזה מגביל את הנזק של דליפת זיכרון.</blockquote>
<p>processes הם יקרים, אז למה לא להריץ process אחד עם הרבה threads?</p>`
      }
    },
    {
      h: { en: "Why the whole service froze: the GIL and a blocked event loop", he: "למה כל השירות קפא: ה-GIL ו-event loop חסום" },
      body: {
        en: `<p>Because of the <strong>GIL</strong>, the global interpreter lock. In CPython only one thread per process can run Python bytecode at any moment. Threads still help with IO, because the lock is released while a thread waits on a socket. Work that uses the CPU needs more <em>processes</em>, which is why gunicorn and uvicorn start several workers.</p>
<p>This is slowly changing. <strong>Free-threaded Python</strong> (PEP 703) appeared as an experimental build in 3.13 (<code>python3.13t</code>), and in 3.14 it became officially supported, though still optional and not the default. The cost for a single thread dropped from roughly 40% in 3.13 to about 5-10% in 3.14, and C extensions must declare that they support it. For a web service in 2026, keep the process model, and treat free-threading as something to measure rather than to rely on.</p>
<p>An async server uses one thread in a different way. It runs an <strong>event loop</strong>, which switches to another request whenever the current one waits. That works only if your code says when it is waiting, using <code>await</code>. This leads to <strong>the #1 FastAPI mistake: a blocking call inside <code>async def</code></strong>.</p>
<p>FastAPI runs <code>async def</code> endpoints directly on the event loop, and plain <code>def</code> endpoints in a thread pool (AnyIO, 40 threads by default). A sync call inside <code>async def</code> therefore stops <em>every</em> request in that worker. Compare <code>/bad</code> with the three versions after it:</p>
<pre>import time, requests, httpx, asyncio

@app.get("/bad")
async def bad():
    time.sleep(1)                         # blocks the loop: whole worker stalls 1 s
    r = requests.get("https://api.x.com") # sync HTTP: same disaster
    return r.json()

@app.get("/ok-sync")
def ok_sync():                            # plain def -&gt; runs in the thread pool
    return requests.get("https://api.x.com").json()

client = httpx.AsyncClient(timeout=2.0)   # ONE shared client: pooled keep-alive connections

@app.get("/good")
async def good():
    r = await client.get("https://api.x.com")   # async, explicit timeout
    await asyncio.sleep(0)                # never time.sleep in async code
    return r.json()

@app.get("/cpu")
async def cpu():
    return await asyncio.to_thread(resize_image)      # offload blocking work</pre>
<p>There are three ways out: a plain <code>def</code>, an async library with <code>await</code>, or <code>asyncio.to_thread</code> for work that has to block. The same trap waits in <code>psycopg2</code>, in sync SQLAlchemy sessions, in <code>boto3</code> and in heavy <code>pandas</code> work. Use <code>asyncpg</code>, the async mode of <code>psycopg</code> 3, or <code>aioboto3</code>. Or simply write a plain <code>def</code>.</p>
<p>Now the service from the beginning makes sense. The p99 latency (the slowest 1% of requests) jumps for <em>all</em> endpoints, even <code>/healthz</code>, while the CPU looks low because everyone is waiting. The liveness probes time out, and the kubelet restarts Pods that are healthy but stuck. You can catch it before production:</p>
<blockquote>💡 Real world: enable asyncio debug mode in staging (<code>PYTHONASYNCIODEBUG=1</code>) — it logs <code>Executing &lt;Task ...&gt; took 0.512 seconds</code> for every callback that blocks the loop longer than 100 ms.</blockquote>
<p>FastAPI leaves most of the other decisions to you. Django makes many of them for you, and there the production problems are different.</p>`,
        he: `<p>בגלל ה-<strong>GIL</strong>, או global interpreter lock. ב-CPython רק thread אחד בכל process יכול להריץ bytecode של Python בכל רגע. threads עדיין עוזרים ל-IO, כי ה-lock משתחרר בזמן ש-thread מחכה ל-socket. עבודה שמשתמשת ב-CPU צריכה עוד <em>processes</em>, ולכן gunicorn ו-uvicorn מרימים כמה worker-ים.</p>
<p>זה משתנה לאט. <strong>Python בלי GIL</strong> (free-threaded, PEP 703) הופיע כ-build ניסיוני ב-3.13 (<code>python3.13t</code>), וב-3.14 הפך לנתמך רשמית, אבל עדיין אופציונלי ולא ברירת המחדל. המחיר ל-thread יחיד ירד מבערך 40% ב-3.13 לבערך 5-10% ב-3.14, ו-C extensions צריכים להצהיר שהם תומכים בו. בשירות web ב-2026, הישאר עם מודל ה-processes, והתייחס ל-free-threading כמשהו שמודדים ולא כמשהו שנשענים עליו.</p>
<p>שרת async משתמש ב-thread אחד בדרך אחרת. הוא מריץ <strong>event loop</strong>, שעובר לבקשה אחרת בכל פעם שהנוכחית מחכה. זה עובד רק אם הקוד שלך אומר מתי הוא מחכה, בעזרת <code>await</code>. מכאן מגיעה <strong>הטעות מספר 1 ב-FastAPI: קריאה חוסמת בתוך <code>async def</code></strong>.</p>
<p>FastAPI מריץ endpoints של <code>async def</code> ישירות על ה-event loop, ו-endpoints של <code>def</code> רגיל ב-thread pool (AnyIO, עם 40 threads כברירת מחדל). לכן קריאה סינכרונית בתוך <code>async def</code> עוצרת <em>כל</em> בקשה באותו worker. השווה בין <code>/bad</code> לשלוש הגרסאות שאחריו:</p>
<pre>import time, requests, httpx, asyncio

@app.get("/bad")
async def bad():
    time.sleep(1)                         # blocks the loop: whole worker stalls 1 s
    r = requests.get("https://api.x.com") # sync HTTP: same disaster
    return r.json()

@app.get("/ok-sync")
def ok_sync():                            # plain def -&gt; runs in the thread pool
    return requests.get("https://api.x.com").json()

client = httpx.AsyncClient(timeout=2.0)   # ONE shared client: pooled keep-alive connections

@app.get("/good")
async def good():
    r = await client.get("https://api.x.com")   # async, explicit timeout
    await asyncio.sleep(0)                # never time.sleep in async code
    return r.json()

@app.get("/cpu")
async def cpu():
    return await asyncio.to_thread(resize_image)      # offload blocking work</pre>
<p>יש שלוש דרכים החוצה: <code>def</code> רגיל, ספריית async עם <code>await</code>, או <code>asyncio.to_thread</code> לעבודה שחייבת לחסום. אותה מלכודת מחכה ב-<code>psycopg2</code>, ב-sessions סינכרוניים של SQLAlchemy, ב-<code>boto3</code> ובעבודת <code>pandas</code> כבדה. השתמש ב-<code>asyncpg</code>, במצב ה-async של <code>psycopg</code> 3 או ב-<code>aioboto3</code>. או פשוט כתוב <code>def</code> רגיל.</p>
<p>עכשיו השירות מההתחלה מובן. ה-p99 latency (הזמן של ה-1% האיטי ביותר) קופץ ב<em>כל</em> ה-endpoints, גם ב-<code>/healthz</code>, וה-CPU נראה נמוך כי כולם מחכים. ה-liveness probes עושים timeout, וה-kubelet מאתחל Pod-ים שהם תקינים אבל תקועים. אפשר לתפוס את זה עוד לפני production:</p>
<blockquote>💡 Real world: תפעיל את ה-debug mode של asyncio ב-staging (<code>PYTHONASYNCIODEBUG=1</code>) — הוא כותב ללוג <code>Executing &lt;Task ...&gt; took 0.512 seconds</code> על כל callback שחוסם את ה-loop יותר מ-100 ms.</blockquote>
<p>FastAPI משאיר לך את רוב ההחלטות האחרות. Django מקבל הרבה מהן במקומך, ושם הבעיות ב-production שונות.</p>`
      }
    },
    {
      h: { en: "Django in production: five things that surprise teams", he: "Django ב-production: חמישה דברים שמפתיעים צוותים" },
      body: {
        en: `<p>Django includes an ORM, migrations and an admin site. Each of them works from the first day, and each has a way to surprise you under load.</p>
<p><strong>The ORM hides queries.</strong> <code>for o in Order.objects.all(): o.customer.name</code> looks like one query, but runs 1 + N: one for the orders, and one more for the customer of each order. <code>select_related("customer")</code> does it in one JOIN, and <code>prefetch_related</code> in one extra query. To notice the problem, count queries with django-debug-toolbar, or with <code>assertNumQueries</code> in tests.</p>
<p><strong>Migrations should run once.</strong> Run <code>makemigrations</code> in development and commit the files. Run <code>migrate</code> once per deploy, as a Kubernetes Job or a Helm pre-upgrade hook. If it is in the entrypoint of every Pod, 10 replicas race to run the same <code>ALTER TABLE</code>. Before you touch a table of 200M rows, read the SQL with <code>sqlmigrate</code>.</p>
<p><strong>The admin is a target.</strong> You get a back-office for free, and attackers know its address. Move it off <code>/admin/</code>, put it behind SSO or a VPN, and don't expose it on the public ingress.</p>
<p><strong>Database connections aren't reused by default.</strong> <code>CONN_MAX_AGE</code> is <code>0</code>, so every request opens a new Postgres connection (TCP + TLS + auth, ~5-20 ms). You can set <code>CONN_MAX_AGE=60</code> with <code>CONN_HEALTH_CHECKS=True</code>, use the built-in psycopg pool of Django 5.1+ (<code>"OPTIONS": {"pool": True}</code>), or put PgBouncer in front. Whichever you choose, Pods × workers × pool size must stay under <code>max_connections</code> in Postgres (100 by default).</p>
<p><strong>Slow work belongs outside the request.</strong> Don't send emails or create PDFs while a user waits. With Celery, <code>send_receipt.delay(order_id)</code> puts a task on Redis or RabbitMQ, and separate worker Pods run <code>celery -A proj worker --concurrency=4</code>. Make the tasks idempotent, so that running one twice does no harm. Then set <code>acks_late=True</code>, and the task of a worker that was killed is delivered again.</p>
<p>Several of these end up in the settings file. Look at <code>DEBUG</code> first, and then at the database block:</p>
<pre># settings.py (production bits)
DEBUG = False                                   # True leaks settings + stack traces
ALLOWED_HOSTS = ["api.shop.com"]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql",
    "HOST": os.environ["DB_HOST"], "CONN_MAX_AGE": 60, "CONN_HEALTH_CHECKS": True,
    "OPTIONS": {"options": "-c statement_timeout=5000"},   # 5 s per query
}}
STATIC_ROOT = "/app/static"                     # collectstatic at build, serve via CDN/whitenoise</pre>
<p><code>DEBUG = True</code> shows settings and stack traces to anyone who causes an error, so it must be off. The <code>statement_timeout</code> stops any query after 5 seconds, a number we'll use again soon. One more decision is what your health endpoints check:</p>
<blockquote>⚠️ Production tip: <code>/healthz</code> (liveness) should prove only that the worker answers. <code>/readyz</code> may check the database, with a timeout of 1 second. Never check a Celery broker or a third-party API in liveness. <a href="#/lesson/k8s-probes">The lesson on probes</a> explains why.</blockquote>
<p>The code and the settings are ready. What's left is to package them, and to agree with the load balancer on how long to wait.</p>`,
        he: `<p>Django כולל ORM, migrations ואתר admin. כל אחד מהם עובד מהיום הראשון, ולכל אחד יש דרך להפתיע אותך תחת עומס.</p>
<p><strong>ה-ORM מסתיר שאילתות.</strong> הקוד <code>for o in Order.objects.all(): o.customer.name</code> נראה כמו שאילתה אחת, אבל מריץ 1 + N: אחת להזמנות, ועוד אחת ללקוח של כל הזמנה. <code>select_related("customer")</code> עושה את זה ב-JOIN אחד, ו-<code>prefetch_related</code> בשאילתה אחת נוספת. כדי לשים לב לבעיה, ספור שאילתות עם django-debug-toolbar, או עם <code>assertNumQueries</code> בטסטים.</p>
<p><strong>migrations צריכים לרוץ פעם אחת.</strong> הרץ <code>makemigrations</code> בפיתוח ועשה commit לקבצים. הרץ <code>migrate</code> פעם אחת בכל deploy, כ-Job של Kubernetes או כ-pre-upgrade hook של Helm. אם הוא נמצא ב-entrypoint של כל Pod, עשרה replicas מתחרים על אותו <code>ALTER TABLE</code>. לפני שאתה נוגע בטבלה של 200 מיליון שורות, קרא את ה-SQL עם <code>sqlmigrate</code>.</p>
<p><strong>ה-admin הוא מטרה.</strong> אתה מקבל back-office בחינם, והתוקפים מכירים את הכתובת שלו. הזז אותו מ-<code>/admin/</code>, שים אותו מאחורי SSO או VPN, ואל תחשוף אותו ב-ingress הציבורי.</p>
<p><strong>חיבורים לדאטהבייס לא ממוחזרים כברירת מחדל.</strong> הערך של <code>CONN_MAX_AGE</code> הוא <code>0</code>, ולכן כל בקשה פותחת חיבור חדש ל-Postgres (TCP + TLS + auth, בערך 5-20 ms). אפשר להגדיר <code>CONN_MAX_AGE=60</code> עם <code>CONN_HEALTH_CHECKS=True</code>, להשתמש ב-pool המובנה של psycopg מ-Django 5.1 (<code>"OPTIONS": {"pool": True}</code>), או לשים PgBouncer לפני. בכל מקרה, Pod-ים × worker-ים × גודל ה-pool חייב להישאר מתחת ל-<code>max_connections</code> של Postgres (100 כברירת מחדל).</p>
<p><strong>עבודה איטית שייכת אל מחוץ לבקשה.</strong> אל תשלח מיילים ואל תייצר PDF בזמן שמשתמש מחכה. עם Celery, הקריאה <code>send_receipt.delay(order_id)</code> שמה task על Redis או RabbitMQ, ו-Pod-ים נפרדים של worker מריצים <code>celery -A proj worker --concurrency=4</code>. הפוך את ה-tasks לאידמפוטנטיים, כך שהרצה כפולה לא תזיק. אחר כך הגדר <code>acks_late=True</code>, ו-task של worker שנהרג יישלח שוב.</p>
<p>חלק מהדברים האלה מגיעים לקובץ ה-settings. הסתכל קודם על <code>DEBUG</code>, ואחר כך על הבלוק של הדאטהבייס:</p>
<pre># settings.py (production bits)
DEBUG = False                                   # True leaks settings + stack traces
ALLOWED_HOSTS = ["api.shop.com"]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql",
    "HOST": os.environ["DB_HOST"], "CONN_MAX_AGE": 60, "CONN_HEALTH_CHECKS": True,
    "OPTIONS": {"options": "-c statement_timeout=5000"},   # 5 s per query
}}
STATIC_ROOT = "/app/static"                     # collectstatic at build, serve via CDN/whitenoise</pre>
<p>המצב <code>DEBUG = True</code> מראה settings ו-stack traces לכל מי שגורם לשגיאה, ולכן הוא חייב להיות כבוי. ה-<code>statement_timeout</code> עוצר כל שאילתה אחרי 5 שניות, מספר שעוד נשתמש בו. החלטה נוספת היא מה ה-endpoints של ה-health בודקים:</p>
<blockquote>⚠️ טיפ ל-production: ה-endpoint <code>/healthz</code> (liveness) צריך להוכיח רק שה-worker עונה. ה-endpoint <code>/readyz</code> יכול לבדוק את הדאטהבייס, עם timeout של שנייה. אף פעם אל תבדוק ב-liveness את ה-broker של Celery או API חיצוני. <a href="#/lesson/k8s-probes">השיעור על probes</a> מסביר למה.</blockquote>
<p>הקוד וה-settings מוכנים. נשאר לארוז אותם, ולהסכים עם ה-load balancer כמה זמן מחכים.</p>`
      }
    },
    {
      h: { en: "The Dockerfile, and timeouts that agree with the load balancer", he: "ה-Dockerfile, ו-timeouts שמסכימים עם ה-load balancer" },
      body: {
        en: `<p>The first Dockerfile fits Flask or Django on gunicorn. Most of it is standard, so go to the <code>CMD</code> line, where every number is a decision:</p>
<pre># Dockerfile — Flask/Django on gunicorn
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN python manage.py collectstatic --noinput   # Django only
USER 1000
EXPOSE 8000
CMD ["gunicorn", "proj.wsgi:application", "-b", "0.0.0.0:8000",
     "-k", "gthread", "-w", "3", "--threads", "4",
     "--timeout", "30", "--graceful-timeout", "25", "--keep-alive", "75",
     "--max-requests", "1000", "--max-requests-jitter", "100",
     "--access-logfile", "-"]</pre>
<p>For FastAPI, one uvicorn process per container is enough, and you scale by adding replicas:</p>
<pre># Dockerfile — FastAPI on uvicorn (one process per container; scale with replicas)
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt   # fastapi uvicorn[standard]
COPY . .
USER 1000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000",
     "--timeout-keep-alive", "75", "--timeout-graceful-shutdown", "25",
     "--proxy-headers", "--forwarded-allow-ips", "*"]</pre>
<p>Both use the exec form, <code>CMD ["..."]</code>. This makes gunicorn or uvicorn process number 1 in the container, so it receives the SIGTERM that asks it to stop. The shell form wraps the command in <code>/bin/sh -c</code>, which doesn't pass signals on, and then requests are cut off in the middle of every deploy.</p>
<p>Now the numbers. Look at the defaults, and compare the last two rows with the 60 seconds of the load balancer:</p>
<table>
<tr><th>Setting</th><th>Default</th><th>What it really does</th></tr>
<tr><td>gunicorn <code>--timeout</code></td><td>30 s</td><td>Arbiter kills a worker silent for that long (sync: one request too slow → <code>[CRITICAL] WORKER TIMEOUT</code>, SIGKILL, client gets 502 from the LB)</td></tr>
<tr><td>gunicorn <code>--graceful-timeout</code></td><td>30 s</td><td>Time workers get to finish in-flight requests after SIGTERM; keep under the Pod's <code>terminationGracePeriodSeconds</code> (30 s)</td></tr>
<tr><td>gunicorn <code>--keep-alive</code></td><td>2 s</td><td>Idle keep-alive time (only for non-sync workers). Behind an LB with a 60 s idle timeout → raise above it</td></tr>
<tr><td>uvicorn <code>--timeout-keep-alive</code></td><td>5 s</td><td>Same trap as Node's 5 s: shorter than ALB's 60 s idle timeout → sporadic 502s</td></tr>
</table>
<p>There are two kinds of time here, and they follow opposite rules. The request timeout asks how long one request may take. The keep-alive timeout asks how long an idle connection stays open:</p>
<blockquote>⚠️ Production tip: request timeouts must <em>nest</em>: DB <code>statement_timeout</code> (5 s) &lt; gunicorn <code>--timeout</code> (30 s) &lt; LB request timeout (60 s). The innermost layer then fails first with a clear error, and the LB doesn't return a bare 504. Keep-alive goes the <em>other</em> way: the idle timeout of the app must be longer than that of the LB, so that the LB is always the one that closes an idle connection.</blockquote>
<p>Back to the meeting about the framework. Any of the three would have worked. The service froze because one blocking call sat inside an <code>async def</code>, and it would have frozen behind any load balancer and with any number of Pods. Remember four checks: a real server and not the development one, workers sized by the Pod's limit, nothing that blocks the event loop, and timeouts that fit the LB.</p>
<p>The same keep-alive problem exists in Node, and <a href="#/lesson/node-web-frameworks">the lesson on Node frameworks</a> follows it in detail. For the mechanics of the loop, read <a href="#/lesson/pr-event-loop">the event loop lesson</a>.</p>`,
        he: `<p>ה-Dockerfile הראשון מתאים ל-Flask או ל-Django על gunicorn. רובו סטנדרטי, אז עבור לשורת ה-<code>CMD</code>, שבה כל מספר הוא החלטה:</p>
<pre># Dockerfile — Flask/Django on gunicorn
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN python manage.py collectstatic --noinput   # Django only
USER 1000
EXPOSE 8000
CMD ["gunicorn", "proj.wsgi:application", "-b", "0.0.0.0:8000",
     "-k", "gthread", "-w", "3", "--threads", "4",
     "--timeout", "30", "--graceful-timeout", "25", "--keep-alive", "75",
     "--max-requests", "1000", "--max-requests-jitter", "100",
     "--access-logfile", "-"]</pre>
<p>ל-FastAPI מספיק process אחד של uvicorn בכל container, ומגדילים על ידי הוספת replicas:</p>
<pre># Dockerfile — FastAPI on uvicorn (one process per container; scale with replicas)
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt   # fastapi uvicorn[standard]
COPY . .
USER 1000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000",
     "--timeout-keep-alive", "75", "--timeout-graceful-shutdown", "25",
     "--proxy-headers", "--forwarded-allow-ips", "*"]</pre>
<p>שניהם משתמשים ב-exec form, כלומר <code>CMD ["..."]</code>. כך gunicorn או uvicorn הם process מספר 1 ב-container, ומקבלים את ה-SIGTERM שמבקש מהם לעצור. ה-shell form עוטף את הפקודה ב-<code>/bin/sh -c</code>, שלא מעביר signals הלאה, ואז בקשות נחתכות באמצע בכל deploy.</p>
<p>עכשיו המספרים. הסתכל על ברירות המחדל, והשווה את שתי השורות האחרונות ל-60 השניות של ה-load balancer:</p>
<table>
<tr><th>הגדרה</th><th>ברירת מחדל</th><th>מה היא באמת עושה</th></tr>
<tr><td>gunicorn <code>--timeout</code></td><td>30 s</td><td>ה-arbiter הורג worker ששותק כל כך הרבה זמן (ב-sync: בקשה אחת איטית מדי ← <code>[CRITICAL] WORKER TIMEOUT</code>, SIGKILL, והלקוח מקבל 502 מה-LB)</td></tr>
<tr><td>gunicorn <code>--graceful-timeout</code></td><td>30 s</td><td>הזמן שיש ל-worker-ים לסיים בקשות פתוחות אחרי SIGTERM; תשאיר אותו מתחת ל-<code>terminationGracePeriodSeconds</code> של ה-Pod (30 s)</td></tr>
<tr><td>gunicorn <code>--keep-alive</code></td><td>2 s</td><td>זמן idle של keep-alive (רק ל-workers שאינם sync). מאחורי LB עם idle timeout של 60 s ← להעלות מעליו</td></tr>
<tr><td>uvicorn <code>--timeout-keep-alive</code></td><td>5 s</td><td>אותה מלכודת כמו ה-5 s של Node: קצר מה-idle timeout של 60 s ב-ALB ← 502 ספורדיים</td></tr>
</table>
<p>יש כאן שני סוגים של זמן, והם הולכים לפי כללים הפוכים. ה-request timeout שואל כמה זמן מותר לבקשה אחת לקחת. ה-keep-alive timeout שואל כמה זמן חיבור שקט נשאר פתוח:</p>
<blockquote>⚠️ טיפ ל-production: ה-request timeouts חייבים <em>להיות מקוננים</em>: ה-<code>statement_timeout</code> של ה-DB (5 s) קטן מה-<code>--timeout</code> של gunicorn (30 s), שקטן מה-request timeout של ה-LB (60 s). כך השכבה הפנימית נכשלת ראשונה עם שגיאה ברורה, וה-LB לא מחזיר 504 ריק. ב-keep-alive זה <em>הפוך</em>: ה-idle timeout של האפליקציה חייב להיות ארוך מזה של ה-LB, כדי שתמיד ה-LB יהיה זה שסוגר חיבור שקט.</blockquote>
<p>נחזור לישיבה על ה-framework. כל אחד מהשלושה היה עובד. השירות קפא כי קריאה חוסמת אחת ישבה בתוך <code>async def</code>, והוא היה קופא מאחורי כל load balancer ועם כל מספר של Pod-ים. זכור ארבע בדיקות: שרת אמיתי ולא שרת הפיתוח, מספר worker-ים לפי ה-limit של ה-Pod, שום דבר שחוסם את ה-event loop, ו-timeouts שמתאימים ל-LB.</p>
<p>אותה בעיית keep-alive קיימת גם ב-Node, ו<a href="#/lesson/node-web-frameworks">השיעור על ה-frameworks של Node</a> עוקב אחריה לפרטים. למנגנון של ה-loop עצמו, קרא את <a href="#/lesson/pr-event-loop">השיעור על ה-event loop</a>.</p>`
      }
    }
  ],
  diagram: "client -> ALB (idle 60s) -> Pod: gunicorn arbiter (PID 1)\n                                   |-- worker 1 (sync | gthread x4 | uvicorn loop)\n                                   |-- worker 2\n                                   `-- worker N = (2 x CPU limit) + 1\n         each worker -> DB pool (Pods x workers x pool < max_connections)\n         slow work -> Redis/RabbitMQ -> Celery worker Pods",
  handsOn: [
    { cmd: "pip install fastapi uvicorn[standard] && uvicorn main:app --workers 2 --timeout-keep-alive 75", what: { en: "Run FastAPI the production way: multiple processes, keep-alive above the LB idle timeout.", he: "להריץ FastAPI כמו ב-production: כמה processes, ו-keep-alive מעל ה-idle timeout של ה-LB." } },
    { cmd: "gunicorn app:app -k gthread -w 3 --threads 8 --timeout 30 --access-logfile -", what: { en: "Serve Flask with 3 processes × 8 threads = 24 concurrent requests, logs to stdout.", he: "להגיש Flask עם 3 processes × 8 threads = 24 בקשות במקביל, עם לוגים ל-stdout." } },
    { cmd: "hey -n 200 -c 50 http://localhost:8000/bad & curl -w '%{time_total}\\n' -s -o /dev/null localhost:8000/healthz", what: { en: "Prove the async trap: while /bad blocks the loop with time.sleep, even /healthz takes seconds.", he: "להוכיח את המלכודת: בזמן ש-/bad חוסם את ה-loop עם time.sleep, אפילו /healthz לוקח שניות." } },
    { cmd: "python manage.py sqlmigrate orders 0042 && python manage.py migrate --plan", what: { en: "See the exact SQL and the plan before a migration runs against production.", he: "לראות את ה-SQL המדויק ואת התוכנית לפני ש-migration רץ מול production." } }
  ],
  mnemonic: {
    en: "\"Dev server never, sync = 2×CPU+1, async = don't block, keep-alive > LB.\"",
    he: "\"dev server אף פעם, sync זה 2×CPU+1, ב-async לא חוסמים, keep-alive גדול מה-LB.\""
  },
  pitfalls: [
    { en: "Calling requests/psycopg2/time.sleep inside async def — one call stalls every request in the worker. Use async libraries, asyncio.to_thread, or a plain def endpoint.", he: "לקרוא ל-requests, ל-psycopg2 או ל-time.sleep בתוך async def — קריאה אחת מקפיאה כל בקשה ב-worker. השתמש בספריות async, ב-asyncio.to_thread, או ב-endpoint של def רגיל." },
    { en: "Sizing workers from os.cpu_count() in a container — it returns the node's cores, not the Pod's CPU limit, so you spawn dozens of workers and get OOMKilled.", he: "לקבוע את מספר ה-worker-ים לפי os.cpu_count() בתוך container — הוא מחזיר את הליבות של ה-node ולא את ה-CPU limit של ה-Pod, אז מרימים עשרות worker-ים ומקבלים OOMKilled." },
    { en: "Running migrate in every Pod's entrypoint — replicas race on DDL locks; run migrations once as a Job before the rollout.", he: "להריץ migrate ב-entrypoint של כל Pod — ה-replicas מתחרים על locks של DDL; מריצים migrations פעם אחת כ-Job לפני ה-rollout." },
    { en: "Leaving uvicorn's 5 s / gunicorn's 2 s keep-alive behind a 60 s LB idle timeout — the server closes connections the LB still reuses, causing random 502s.", he: "להשאיר את ה-keep-alive של 5 s ב-uvicorn או 2 s ב-gunicorn מאחורי LB עם idle timeout של 60 s — השרת סוגר חיבורים שה-LB עדיין משתמש בהם, וזה נגמר ב-502 אקראיים." }
  ],
  interview: [
    { q: { en: "Your FastAPI service's p99 jumps to 3 s under load, but CPU is at 20%. What do you suspect?", he: "ה-p99 של שירות FastAPI קופץ ל-3 s תחת עומס, אבל ה-CPU על 20%. מה החשד שלך?" },
      a: { en: "A blocking call inside an async def endpoint (sync DB driver, requests, time.sleep, heavy pandas). It freezes the event loop, so all requests queue behind it while CPU stays low. Confirm with asyncio debug mode or py-spy dump; fix with async drivers, asyncio.to_thread, or converting the endpoint to plain def so it runs in the thread pool.", he: "קריאה חוסמת בתוך endpoint של async def (driver סינכרוני ל-DB, requests, time.sleep, pandas כבד). היא מקפיאה את ה-event loop, אז כל הבקשות נעמדות בתור מאחוריה בזמן שה-CPU נשאר נמוך. מאמתים עם ה-debug mode של asyncio או עם py-spy dump; מתקנים עם drivers אסינכרוניים, asyncio.to_thread, או הפיכת ה-endpoint ל-def רגיל כדי שירוץ ב-thread pool." } },
    { q: { en: "How do you size gunicorn for a Django app on a 2-vCPU Pod that mostly waits on Postgres?", he: "איך תקבע את gunicorn לאפליקציית Django על Pod של 2 vCPU שבעיקר מחכה ל-Postgres?" },
      a: { en: "Start with gthread: (2×2)+1 = 5 workers or fewer processes with threads (e.g. 3 × 8 = 24 concurrent), check RSS per worker against the memory limit, and make sure Pods × workers × DB connections stays under max_connections (or put PgBouncer in front). Then load test and adjust; keep --timeout below the LB timeout and --graceful-timeout below terminationGracePeriodSeconds.", he: "מתחילים עם gthread: (2×2)+1 = 5 worker-ים, או פחות processes עם threads (למשל 3 × 8 = 24 במקביל), בודקים RSS לכל worker מול ה-memory limit, ומוודאים ש-Pod-ים × worker-ים × חיבורי DB נשאר מתחת ל-max_connections (או שמים PgBouncer לפני). אחר כך load test וכיוונון; ה-<code>--timeout</code> מתחת ל-timeout של ה-LB, וה-<code>--graceful-timeout</code> מתחת ל-terminationGracePeriodSeconds." } }
  ],
  quiz: [
    { q: { en: "In FastAPI, where does a plain def (non-async) endpoint run?", he: "ב-FastAPI, איפה רץ endpoint שמוגדר עם def רגיל (לא async)?" },
      options: [
        { en: "Directly on the event loop", he: "ישירות על ה-event loop" },
        { en: "In a thread pool, so blocking calls don't freeze the loop", he: "ב-thread pool, כך שקריאות חוסמות לא מקפיאות את ה-loop" },
        { en: "In a new process per request", he: "ב-process חדש לכל בקשה" },
        { en: "It's not allowed — FastAPI requires async def", he: "זה אסור — FastAPI מחייב async def" }
      ], answer: 1,
      explain: { en: "FastAPI/Starlette offloads sync endpoints to an AnyIO thread pool (40 threads by default). async def endpoints run on the loop itself — which is why blocking calls there are so harmful.", he: "FastAPI/Starlette מעבירים endpoints סינכרוניים ל-thread pool של AnyIO (40 threads כברירת מחדל). endpoints של async def רצים על ה-loop עצמו — ולכן קריאות חוסמות שם מזיקות כל כך." } },
    { q: { en: "A sync gunicorn worker handles a 45 s report request with default settings. What happens?", he: "worker סינכרוני של gunicorn מטפל בבקשת דוח של 45 s עם הגדרות ברירת מחדל. מה קורה?" },
      options: [
        { en: "It completes normally", he: "היא מסתיימת כרגיל" },
        { en: "gunicorn logs WORKER TIMEOUT after 30 s and kills the worker; the client gets an error", he: "gunicorn כותב WORKER TIMEOUT אחרי 30 s והורג את ה-worker; הלקוח מקבל שגיאה" },
        { en: "gunicorn queues it for a background thread", he: "gunicorn מעביר אותה ל-thread ברקע" },
        { en: "The LB automatically retries on another Pod and succeeds", he: "ה-LB מנסה שוב אוטומטית על Pod אחר ומצליח" }
      ], answer: 1,
      explain: { en: "The default --timeout is 30 s. Long work belongs in a background job (Celery) with polling or a callback — not in the request.", he: "ברירת המחדל של <code>--timeout</code> היא 30 s. עבודה ארוכה שייכת ל-job ברקע (Celery) עם polling או callback — לא לבקשה." } },
    { q: { en: "Why is os.cpu_count() dangerous for sizing workers in Kubernetes?", he: "למה os.cpu_count() מסוכן לקביעת מספר worker-ים ב-Kubernetes?" },
      options: [
        { en: "It returns 0 in containers", he: "הוא מחזיר 0 בתוך containers" },
        { en: "It returns the node's CPU count, not the Pod's CPU limit", he: "הוא מחזיר את מספר ה-CPU של ה-node, לא את ה-CPU limit של ה-Pod" },
        { en: "It counts only physical cores, ignoring hyperthreads", he: "הוא סופר רק ליבות פיזיות ומתעלם מ-hyperthreads" },
        { en: "It is slow to call", he: "הוא איטי לקריאה" }
      ], answer: 1,
      explain: { en: "On a 64-core node, (2×64)+1 = 129 workers in a Pod limited to 2 CPU and 1 GiB → throttling and OOMKill. Set workers explicitly (env var) from the Pod's limit.", he: "על node של 64 ליבות, (2×64)+1 = 129 worker-ים בתוך Pod שמוגבל ל-2 CPU ו-1 GiB ← throttling ו-OOMKill. קובעים את מספר ה-worker-ים במפורש (משתנה סביבה) לפי ה-limit של ה-Pod." } },
    { q: { en: "Which ordering of timeouts is correct for a request path?", he: "איזה סדר של timeouts נכון למסלול של בקשה?" },
      options: [
        { en: "DB statement_timeout < app request timeout < LB timeout", he: "statement_timeout של ה-DB < ה-timeout של האפליקציה < ה-timeout של ה-LB" },
        { en: "LB timeout < app timeout < DB timeout", he: "ה-timeout של ה-LB < ה-timeout של האפליקציה < ה-timeout של ה-DB" },
        { en: "All equal, so they fail together", he: "כולם שווים, כדי שייכשלו ביחד" },
        { en: "Only the LB needs a timeout", he: "רק ל-LB צריך timeout" }
      ], answer: 0,
      explain: { en: "Inner layers must give up first so the app can return a meaningful error (and free resources) before the outer layer cuts the connection with a generic 504.", he: "השכבות הפנימיות צריכות לוותר ראשונות, כדי שהאפליקציה תחזיר שגיאה עם משמעות (ותשחרר משאבים) לפני שהשכבה החיצונית חותכת את החיבור עם 504 גנרי." } }
  ],
  playground: "resources",
  related: ["pr-platforms", "pr-event-loop", "pr-async-await", "pr-concurrency-parallelism", "k8s-probes", "db-operations", "arch-queues"]
});

INFRA.glossary.push(
  { term: "WSGI", track: "architecture", def: { en: "Web Server Gateway Interface (PEP 3333): the synchronous standard between Python web servers (gunicorn, uWSGI) and apps (Flask, Django); one request occupies one worker thread.", he: "Web Server Gateway Interface (PEP 3333): הסטנדרט הסינכרוני בין שרתי web של Python (gunicorn, uWSGI) לאפליקציות (Flask, Django); בקשה אחת תופסת thread אחד של worker." }, lesson: "python-web-frameworks" },
  { term: "ASGI", track: "architecture", def: { en: "Asynchronous Server Gateway Interface: the async successor to WSGI, used by FastAPI/Starlette/Django async with servers like uvicorn, hypercorn and granian; supports WebSockets and long-lived connections.", he: "Asynchronous Server Gateway Interface: היורש האסינכרוני של WSGI, שמשמש את FastAPI, Starlette ו-Django במצב async עם שרתים כמו uvicorn, hypercorn ו-granian; תומך ב-WebSockets ובחיבורים ארוכים." }, lesson: "python-web-frameworks" },
  { term: "Gunicorn", track: "architecture", def: { en: "Pre-fork Python WSGI server: an arbiter process supervises N workers (sync, gthread, or uvicorn ASGI workers), restarts dead ones and kills workers silent longer than --timeout (30 s default).", he: "שרת WSGI של Python במודל pre-fork: תהליך arbiter מפקח על N worker-ים (sync, gthread או uvicorn workers של ASGI), מרים מחדש worker-ים שמתו והורג worker-ים ששותקים יותר מ-<code>--timeout</code> (30 s כברירת מחדל)." }, lesson: "python-web-frameworks" }
);

INFRA.lessons.push({
  id: "node-web-frameworks",
  track: "architecture",
  order: 71,
  icon: "🟩",
  level: 2,
  minutes: 15,
  title: { en: "Express vs Fastify vs NestJS (and Hono) in Production", he: "Express מול Fastify מול NestJS (ו-Hono) ב-production" },
  tldr: {
    en: "Every Node framework sits on the same single-threaded event loop and the same http.Server — so production issues are the same everywhere: never block the loop, one process per container, keepAliveTimeout above the LB idle timeout, and a real SIGTERM handler.",
    he: "כל ה-frameworks של Node יושבים על אותו event loop חד-תהליכוני ועל אותו http.Server — אז הבעיות ב-production זהות בכולם: לא חוסמים את ה-loop, process אחד לכל container, keepAliveTimeout מעל ה-idle timeout של ה-LB, ו-handler אמיתי ל-SIGTERM."
  },
  intro: {
    en: `<p>Your new Node service has been running for a week. The dashboards are green, the error log is empty, and support keeps forwarding the same complaint: "it fails sometimes, and works when I try again". The load balancer reports a small number of 502 errors. The application says that it never saw those requests.</p>
<p>Somebody suggests replacing Express with Fastify. That may help, though not for the reason they think. Every Node framework sits on the same event loop and the same HTTP server, and most production problems come from there. In this lesson we'll compare four frameworks, see what one thread means for scaling, solve the 502 mystery, and finish with a clean shutdown. By the end you'll know which settings every Node service needs, whatever its framework.</p>`,
    he: `<p>שירות ה-Node החדש שלך רץ כבר שבוע. הדשבורדים ירוקים, לוג השגיאות ריק, והתמיכה ממשיכה להעביר את אותה תלונה: "לפעמים זה נכשל, וכשאני מנסה שוב זה עובד". ה-load balancer מדווח על מספר קטן של שגיאות 502. האפליקציה אומרת שהיא בכלל לא ראתה את הבקשות האלה.</p>
<p>מישהו מציע להחליף את Express ב-Fastify. זה אולי יעזור, אבל לא מהסיבה שהוא חושב. כל framework של Node יושב על אותו event loop ועל אותו שרת HTTP, ורוב הבעיות ב-production מגיעות משם. בשיעור הזה נשווה בין ארבעה frameworks, נראה מה המשמעות של thread אחד ל-scaling, נפתור את תעלומת ה-502, ונסיים בכיבוי מסודר. בסוף תדע אילו הגדרות צריך כל שירות Node, בלי קשר ל-framework.</p>`
  },
  analogy: {
    en: "Express, Fastify and NestJS are different uniforms on the same single receptionist. Express is a T-shirt (wear anything), Fastify is running gear (fast, strict schemas), NestJS is a full suit with a badge and org chart (modules, DI, decorators). Whatever he wears, there's still one receptionist — if he stops to do long math by hand, the whole lobby waits; and if he hangs up idle phones after 5 seconds while the switchboard (the LB) thinks lines stay open for 60, some callers hear a dial tone (502).",
    he: "Express, Fastify ו-NestJS הם מדים שונים על אותו פקיד קבלה יחיד. Express זה טי-שירט (תלבש מה שבא לך), Fastify זה בגדי ריצה (מהיר, schemas קשוחים), ו-NestJS זה חליפה מלאה עם תג ועץ ארגוני (modules, DI, decorators). לא משנה מה הוא לובש, עדיין יש פקיד אחד — אם הוא עוצר לעשות חישוב ארוך בראש, כל הלובי מחכה; ואם הוא מנתק קווים שקטים אחרי 5 שניות בזמן שהמרכזייה (ה-LB) חושבת שהם פתוחים 60, חלק מהמתקשרים שומעים צליל חיוג (502)."
  },
  sections: [
    {
      h: { en: "Four frameworks, one endpoint", he: "ארבעה frameworks, endpoint אחד" },
      body: {
        en: `<p>We'll look at a small endpoint in each framework, starting with the most familiar one. In <strong>Express</strong> everything is middleware: functions that a request passes through one after another. You add each piece yourself, even the parser for the body:</p>
<pre>// Express 5 — minimal, huge middleware ecosystem; async errors now reach the error handler
import express from "express";
const app = express();
app.use(express.json({ limit: "100kb" }));          // 100kb is also the default
app.get("/healthz", (req, res) =&gt; res.json({ ok: true }));
app.post("/users", async (req, res) =&gt; res.status(201).json(await createUser(req.body)));
const server = app.listen(3000);</pre>
<p><strong>Fastify</strong> asks you to describe the body with a JSON schema. Look at what happens to a bad request, without any code of yours:</p>
<pre>// Fastify 5 — JSON-schema validation + serialization, pino logger built in
import Fastify from "fastify";
const app = Fastify({ logger: true, bodyLimit: 1048576 });   // 1 MiB default
app.post("/users", {
  schema: { body: { type: "object", required: ["email"],
            properties: { email: { type: "string", format: "email" } } } }
}, async (req, reply) =&gt; reply.code(201).send(await createUser(req.body)));   // bad body -&gt; 400
await app.listen({ port: 3000, host: "0.0.0.0" });</pre>
<p><strong>NestJS</strong> is a structure for large applications. Classes, decorators and dependency injection (DI, where the framework hands each class the objects it needs) sit on top of Express or Fastify:</p>
<pre>// NestJS 11 — Angular-style modules, DI, decorators; runs on Express (default) or Fastify adapter
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Post() create(@Body() dto: CreateUserDto) { return this.users.create(dto); }  // class-validator DTO
}
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();                 // without this, SIGTERM never reaches onModuleDestroy
await app.listen(3000);</pre>
<p><strong>Hono</strong> is the smallest. It uses the <code>Request</code> and <code>Response</code> objects of the web standard, so the same code runs outside Node too:</p>
<pre>// Hono — Web-standard Request/Response; same code on Node, Bun, Deno, Cloudflare Workers
import { Hono } from "hono";
import { serve } from "@hono/node-server";
const app = new Hono();
app.get("/healthz", (c) =&gt; c.json({ ok: true }));
serve({ fetch: app.fetch, port: 3000 });</pre>
<p>In the comparison, the row about <code>keepAliveTimeout</code> looks like a detail. Remember it, because we'll come back to it:</p>
<table>
<tr><th></th><th>Express</th><th>Fastify</th><th>NestJS</th><th>Hono</th></tr>
<tr><td>Style</td><td>Minimal, middleware chain</td><td>Plugins + schemas</td><td>Opinionated architecture</td><td>Tiny, edge-first</td></tr>
<tr><td>Rough req/s (hello JSON, 1 core)</td><td>~15-20k</td><td>~45-70k</td><td>≈ its adapter, minus DI overhead</td><td>~40-60k on Node</td></tr>
<tr><td>Validation</td><td>Add zod/joi/celebrate</td><td>JSON Schema (ajv) built in</td><td>class-validator pipes</td><td>zod validator middleware</td></tr>
<tr><td>Default keepAliveTimeout</td><td>5 s (Node default)</td><td>72 s</td><td>its adapter's</td><td>5 s (Node default)</td></tr>
<tr><td>Pick when</td><td>Legacy, max ecosystem</td><td>New perf-sensitive APIs</td><td>Big teams, enterprise structure</td><td>Edge/serverless, multi-runtime</td></tr>
</table>
<p>Don't choose by the requests-per-second row:</p>
<blockquote>💡 Real world: the framework rarely is the bottleneck — your DB calls are. Fastify's real production win is schema-based serialization (faster JSON.stringify, and it won't leak fields you didn't declare) and pino logging by default.</blockquote>
<p>So the styles differ. What all four share is the single thread that runs your code.</p>`,
        he: `<p>נסתכל על endpoint קטן בכל framework, ונתחיל מהמוכר ביותר. ב-<strong>Express</strong> הכול הוא middleware: פונקציות שהבקשה עוברת דרכן אחת אחרי השנייה. כל חלק מוסיפים לבד, אפילו את ה-parser של ה-body:</p>
<pre>// Express 5 — minimal, huge middleware ecosystem; async errors now reach the error handler
import express from "express";
const app = express();
app.use(express.json({ limit: "100kb" }));          // 100kb is also the default
app.get("/healthz", (req, res) =&gt; res.json({ ok: true }));
app.post("/users", async (req, res) =&gt; res.status(201).json(await createUser(req.body)));
const server = app.listen(3000);</pre>
<p>לעומתו, <strong>Fastify</strong> מבקש ממך לתאר את ה-body עם JSON schema. שים לב מה קורה לבקשה לא תקינה, בלי שום קוד שלך:</p>
<pre>// Fastify 5 — JSON-schema validation + serialization, pino logger built in
import Fastify from "fastify";
const app = Fastify({ logger: true, bodyLimit: 1048576 });   // 1 MiB default
app.post("/users", {
  schema: { body: { type: "object", required: ["email"],
            properties: { email: { type: "string", format: "email" } } } }
}, async (req, reply) =&gt; reply.code(201).send(await createUser(req.body)));   // bad body -&gt; 400
await app.listen({ port: 3000, host: "0.0.0.0" });</pre>
<p>ה-framework השלישי, <strong>NestJS</strong>, הוא מבנה לאפליקציות גדולות. מחלקות, decorators ו-dependency injection (או DI, שבו ה-framework מעביר לכל מחלקה את האובייקטים שהיא צריכה) יושבים מעל Express או Fastify:</p>
<pre>// NestJS 11 — Angular-style modules, DI, decorators; runs on Express (default) or Fastify adapter
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Post() create(@Body() dto: CreateUserDto) { return this.users.create(dto); }  // class-validator DTO
}
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();                 // without this, SIGTERM never reaches onModuleDestroy
await app.listen(3000);</pre>
<p>הקטן מכולם הוא <strong>Hono</strong>. הוא משתמש באובייקטים <code>Request</code> ו-<code>Response</code> של תקן ה-web, ולכן אותו קוד רץ גם מחוץ ל-Node:</p>
<pre>// Hono — Web-standard Request/Response; same code on Node, Bun, Deno, Cloudflare Workers
import { Hono } from "hono";
import { serve } from "@hono/node-server";
const app = new Hono();
app.get("/healthz", (c) =&gt; c.json({ ok: true }));
serve({ fetch: app.fetch, port: 3000 });</pre>
<p>בהשוואה, השורה על <code>keepAliveTimeout</code> נראית כמו פרט קטן. זכור אותה, כי עוד נחזור אליה:</p>
<table>
<tr><th></th><th>Express</th><th>Fastify</th><th>NestJS</th><th>Hono</th></tr>
<tr><td>סגנון</td><td>מינימלי, שרשרת middleware</td><td>Plugins + schemas</td><td>ארכיטקטורה דעתנית</td><td>זעיר, edge-first</td></tr>
<tr><td>req/s בערך (hello JSON, ליבה אחת)</td><td>~15-20k</td><td>~45-70k</td><td>בערך כמו ה-adapter שלו, פחות תקורת DI</td><td>~40-60k על Node</td></tr>
<tr><td>Validation</td><td>מוסיפים zod/joi/celebrate</td><td>JSON Schema (ajv) מובנה</td><td>pipes של class-validator</td><td>middleware של zod</td></tr>
<tr><td>keepAliveTimeout ברירת מחדל</td><td>5 s (של Node)</td><td>72 s</td><td>של ה-adapter</td><td>5 s (של Node)</td></tr>
<tr><td>מתי לבחור</td><td>Legacy, מקסימום ecosystem</td><td>APIs חדשים רגישי ביצועים</td><td>צוותים גדולים, מבנה enterprise</td><td>Edge/serverless, כמה runtimes</td></tr>
</table>
<p>אל תבחר לפי השורה של הבקשות לשנייה:</p>
<blockquote>💡 Real world: ה-framework כמעט אף פעם לא צוואר הבקבוק — הקריאות ל-DB כן. היתרון האמיתי של Fastify ב-production הוא serialization מבוסס schema (JSON.stringify מהיר יותר, והוא לא ידליף שדות שלא הצהרת עליהם) ולוגים של pino כברירת מחדל.</blockquote>
<p>אז הסגנונות שונים. מה שמשותף לכל הארבעה הוא ה-thread היחיד שמריץ את הקוד שלך.</p>`
      }
    },
    {
      h: { en: "One thread for everyone: blocking it, and adding more", he: "thread אחד לכולם: איך חוסמים אותו, ואיך מוסיפים עוד" },
      body: {
        en: `<p>All these frameworks run your handlers on <strong>one</strong> JavaScript thread. (<a href="#/lesson/pr-event-loop">The event loop lesson</a> explains how it manages.) While a request waits for the database, the thread serves others. While it computes, nobody else is served.</p>
<p><strong>Synchronous work therefore blocks everyone.</strong> The usual suspects are <code>crypto.pbkdf2Sync</code> or <code>bcrypt.hashSync</code> (~100 ms each), <code>JSON.parse</code> of a 20 MB body (~200 ms), <code>zlib.gzipSync</code>, and a regex that runs almost forever on certain input (ReDoS). If each request needs 100 ms of such work, one process can't do more than 10 req/s.</p>
<p>The fix depends on the work. Use the async variant when there is one: <code>crypto.pbkdf2</code> runs on the libuv thread pool, which has 4 threads by default (<code>UV_THREADPOOL_SIZE</code>). Limit the size of the body, and parse large inputs as a stream. For heavy computation, use <code>worker_threads</code>, for example through the piscina library.</p>
<p>To know whether you have the problem, <strong>measure the lag of the loop</strong>, which is how late it gets to its next task. <code>perf_hooks.monitorEventLoopDelay()</code> gives it, and prom-client exports <code>nodejs_eventloop_lag_seconds</code> by default. Alert when the p99 lag is above 100 ms.</p>
<p>One thread also uses only one core. On a VM you would start several processes with <code>node:cluster</code> or with <code>pm2 start app.js -i max</code>, where a primary process forks N workers that share the port. In Kubernetes the rule is <strong>one Node process per container</strong>, with ~1 vCPU per Pod, and you scale with replicas and an HPA (the autoscaler). The table shows what you lose by putting a cluster inside a Pod:</p>
<table>
<tr><th></th><th>PM2 / cluster in one container</th><th>1 process per Pod (k8s)</th></tr>
<tr><td>Restart on crash</td><td>PM2 restarts the worker</td><td>kubelet restarts the container</td></tr>
<tr><td>Health / readiness</td><td>Hidden: the Pod looks healthy while workers flap</td><td>Per process, visible to probes and the LB</td></tr>
<tr><td>Metrics &amp; logs</td><td>Need aggregation across workers</td><td>One process = one series, one stdout</td></tr>
<tr><td>Memory limit</td><td>N heaps share one cgroup — one OOM kills all</td><td>Each Pod sized for one heap</td></tr>
<tr><td>Signals</td><td>PM2 must forward SIGTERM correctly</td><td>Node gets SIGTERM directly</td></tr>
</table>
<p>In every row the reason is the same: Kubernetes can manage only the processes that it sees. There is also a trap in the word <code>max</code>:</p>
<blockquote>⚠️ Production tip: <code>-i max</code> and <code>os.cpus().length</code> see the <em>node's</em> 64 cores, not the Pod's limit — same trap as gunicorn. If you must cluster, use <code>os.availableParallelism()</code> plus an explicit env var. PM2 is fine on plain VMs; on k8s it duplicates what the orchestrator already does.</blockquote>
<p>Now the loop is free and the Pods scale. Yet the 502 errors are still there, so the cause must be somewhere else.</p>`,
        he: `<p>כל ה-frameworks האלה מריצים את ה-handlers שלך על thread <strong>אחד</strong> של JavaScript. (<a href="#/lesson/pr-event-loop">השיעור על ה-event loop</a> מסביר איך הוא מסתדר.) כשבקשה מחכה לדאטהבייס, ה-thread משרת אחרות. כשהוא מחשב משהו, אף אחד אחר לא מקבל שירות.</p>
<p><strong>לכן עבודה סינכרונית חוסמת את כולם.</strong> החשודים הרגילים הם <code>crypto.pbkdf2Sync</code> או <code>bcrypt.hashSync</code> (בערך 100 ms כל אחד), <code>JSON.parse</code> על body של 20 MB (בערך 200 ms), <code>zlib.gzipSync</code>, ו-regex שרץ כמעט לנצח על קלט מסוים (ReDoS). אם כל בקשה צריכה 100 ms של עבודה כזאת, process אחד לא יעבור את ה-10 req/s.</p>
<p>התיקון תלוי בעבודה. השתמש בגרסת ה-async כשיש כזאת: <code>crypto.pbkdf2</code> רץ על ה-thread pool של libuv, שיש בו 4 threads כברירת מחדל (<code>UV_THREADPOOL_SIZE</code>). הגבל את גודל ה-body, ופרסר קלטים גדולים כ-stream. לחישוב כבד השתמש ב-<code>worker_threads</code>, למשל דרך הספרייה piscina.</p>
<p>כדי לדעת אם יש לך את הבעיה, <strong>מדוד את ה-lag של ה-loop</strong>, כלומר בכמה הוא מאחר למשימה הבאה. אפשר לקבל אותו מ-<code>perf_hooks.monitorEventLoopDelay()</code>, ו-prom-client מייצא את <code>nodejs_eventloop_lag_seconds</code> כברירת מחדל. הגדר התראה כשה-p99 של ה-lag עובר 100 ms.</p>
<p>thread אחד גם משתמש רק בליבה אחת. על VM היית מרים כמה processes עם <code>node:cluster</code> או עם <code>pm2 start app.js -i max</code>, שבהם process ראשי עושה fork ל-N worker-ים שחולקים את ה-port. ב-Kubernetes הכלל הוא <strong>process אחד של Node לכל container</strong>, עם בערך 1 vCPU ל-Pod, ומגדילים עם replicas ועם HPA (ה-autoscaler). הטבלה מראה מה מפסידים כששמים cluster בתוך Pod:</p>
<table>
<tr><th></th><th>PM2 או cluster בתוך container אחד</th><th>process אחד לכל Pod (k8s)</th></tr>
<tr><td>Restart אחרי קריסה</td><td>PM2 מרים את ה-worker מחדש</td><td>ה-kubelet מרים את ה-container מחדש</td></tr>
<tr><td>Health / readiness</td><td>מוסתר: ה-Pod נראה תקין בזמן שה-workers קורסים וקמים</td><td>לכל process, גלוי ל-probes ול-LB</td></tr>
<tr><td>Metrics ולוגים</td><td>צריך לאגרגט בין worker-ים</td><td>process אחד = סדרה אחת, stdout אחד</td></tr>
<tr><td>Memory limit</td><td>N heaps חולקים cgroup אחד — OOM אחד הורג את כולם</td><td>כל Pod מתוכנן ל-heap אחד</td></tr>
<tr><td>Signals</td><td>PM2 חייב להעביר SIGTERM נכון</td><td>Node מקבל SIGTERM ישירות</td></tr>
</table>
<p>בכל השורות הסיבה זהה: Kubernetes יכול לנהל רק את ה-processes שהוא רואה. ויש מלכודת גם במילה <code>max</code>:</p>
<blockquote>⚠️ Production tip: <code>-i max</code> ו-<code>os.cpus().length</code> רואים את 64 הליבות של ה-<em>node</em>, לא את ה-limit של ה-Pod — אותה מלכודת כמו ב-gunicorn. אם חייבים cluster, השתמש ב-<code>os.availableParallelism()</code> יחד עם משתנה סביבה מפורש. PM2 בסדר על VMs רגילים; ב-k8s הוא משכפל את מה שה-orchestrator כבר עושה.</blockquote>
<p>עכשיו ה-loop פנוי וה-Pod-ים גדלים לפי הצורך. ובכל זאת שגיאות ה-502 עדיין שם, אז הסיבה כנראה במקום אחר.</p>`
      }
    },
    {
      h: { en: "The 502 mystery: who closes the connection first?", he: "תעלומת ה-502: מי סוגר את החיבור ראשון?" },
      body: {
        en: `<p>A load balancer doesn't open a new TCP connection for every request. An ALB, like nginx with upstream keepalive or Envoy, keeps connections to your Pods open and uses them again. By default the ALB drops a connection after <strong>60 s</strong> without traffic. Node's <code>http.Server</code> has a default <code>keepAliveTimeout</code> of only <strong>5 s</strong>. (Since 22.19 and 24.6 Node waits one more second before it really closes.)</p>
<p>Follow one quiet connection. After a few seconds Node closes it and sends a FIN. The ALB was ready to use it for most of a minute more. Usually it notices the FIN in time. But if it sends a request at the very moment that Node closes, the request reaches a closed socket, and the ALB answers the client with a <strong>502</strong> of its own.</p>
<p>That explains the silence. Your code never ran, so there is no application log and no error in the APM. Typically it hits ~0.01-0.5% of the requests, and it's worse with low or medium traffic, when connections have time to sit idle. The fix is two lines. The important thing is the direction: the server must wait <em>longer</em> than the load balancer:</p>
<pre>// Fix: the server must keep idle connections LONGER than the LB does
const server = app.listen(3000);
server.keepAliveTimeout = 65_000;   // &gt; ALB idle timeout (60 s)
server.headersTimeout   = 66_000;   // keep &gt; keepAliveTimeout (old Node bug made this mandatory)
// server.requestTimeout default is 300_000 (5 min) in Node 18+: lower it to ~30_000 for APIs

// Fastify: Fastify({ keepAliveTimeout: 72000 })  -- already its default
// NestJS:  const s = app.getHttpServer(); s.keepAliveTimeout = 65000;</pre>
<p>Now the ALB always closes first, and it never sends a request on a connection that it has closed itself. For another load balancer or server you need its numbers. Each server in the table that waits less than the load balancer in front of it has this bug:</p>
<table>
<tr><th>Component</th><th>Default idle / keep-alive</th></tr>
<tr><td>AWS ALB idle timeout</td><td>60 s (configurable 1-4000 s)</td></tr>
<tr><td>GCP external HTTP(S) LB backend keep-alive</td><td>600 s (so backends need &gt; 620 s)</td></tr>
<tr><td>nginx <code>keepalive_timeout</code> (to clients)</td><td>75 s</td></tr>
<tr><td>Node <code>http.Server.keepAliveTimeout</code></td><td>5 s</td></tr>
<tr><td>Fastify <code>keepAliveTimeout</code></td><td>72 s</td></tr>
<tr><td>uvicorn / gunicorn keep-alive</td><td>5 s / 2 s</td></tr>
</table>
<p>Fastify's 72 s means that a move from Express really would have made the errors disappear, without anybody understanding why. To confirm the cause before you change anything, look for this signature:</p>
<blockquote>💡 Real world: in CloudWatch, <code>HTTPCode_ELB_502_Count</code> rises while <code>HTTPCode_Target_5XX_Count</code> stays at 0. In the ALB access logs, the line shows <code>elb_status_code=502</code>, <code>target_status_code=-</code> and processing times of <code>-1</code>. You can practise this investigation in <a href="#/oncall/node-keepalive-502s">the on-call scenario about these 502s</a>.</blockquote>
<p>Idle connections are now closed by the right side. But there is one more moment when a server closes connections, and it happens in every deploy.</p>`,
        he: `<p>load balancer לא פותח חיבור TCP חדש לכל בקשה. ה-ALB, כמו nginx עם upstream keepalive או Envoy, משאיר את החיבורים ל-Pod-ים שלך פתוחים ומשתמש בהם שוב. כברירת מחדל ה-ALB מוותר על חיבור אחרי <strong>60 s</strong> בלי תעבורה. ל-<code>http.Server</code> של Node יש <code>keepAliveTimeout</code> של <strong>5 s</strong> בלבד. (מגרסאות 22.19 ו-24.6 הוא מחכה עוד שנייה אחת לפני שהוא באמת סוגר.)</p>
<p>עקוב אחרי חיבור שקט אחד. אחרי כמה שניות Node סוגר אותו ושולח FIN. ה-ALB תכנן להשתמש בו עוד רוב הדקה. בדרך כלל הוא שם לב ל-FIN בזמן. אבל אם הוא שולח בקשה בדיוק ברגע ש-Node סוגר, הבקשה מגיעה ל-socket סגור, וה-ALB עונה ללקוח ב-<strong>502</strong> משלו.</p>
<p>זה מסביר את השקט. הקוד שלך בכלל לא רץ, ולכן אין לוג באפליקציה ואין שגיאה ב-APM. בדרך כלל זה פוגע בבערך 0.01-0.5% מהבקשות, וגרוע יותר בתעבורה נמוכה או בינונית, כשלחיבורים יש זמן לשבת בשקט. התיקון הוא שתי שורות. מה שחשוב הוא הכיוון: השרת חייב לחכות <em>יותר</em> מה-load balancer:</p>
<pre>// Fix: the server must keep idle connections LONGER than the LB does
const server = app.listen(3000);
server.keepAliveTimeout = 65_000;   // &gt; ALB idle timeout (60 s)
server.headersTimeout   = 66_000;   // keep &gt; keepAliveTimeout (old Node bug made this mandatory)
// server.requestTimeout default is 300_000 (5 min) in Node 18+: lower it to ~30_000 for APIs

// Fastify: Fastify({ keepAliveTimeout: 72000 })  -- already its default
// NestJS:  const s = app.getHttpServer(); s.keepAliveTimeout = 65000;</pre>
<p>עכשיו ה-ALB תמיד סוגר ראשון, והוא אף פעם לא שולח בקשה על חיבור שהוא עצמו סגר. ל-load balancer או לשרת אחר צריך את המספרים שלו. כל שרת בטבלה שמחכה פחות מה-load balancer שלפניו סובל מהבאג הזה:</p>
<table>
<tr><th>רכיב</th><th>idle / keep-alive ברירת מחדל</th></tr>
<tr><td>AWS ALB idle timeout</td><td>60 s (ניתן לשינוי 1-4000 s)</td></tr>
<tr><td>keep-alive ל-backend ב-GCP external HTTP(S) LB</td><td>600 s (אז ה-backends צריכים יותר מ-620 s)</td></tr>
<tr><td>nginx <code>keepalive_timeout</code> (מול לקוחות)</td><td>75 s</td></tr>
<tr><td>Node <code>http.Server.keepAliveTimeout</code></td><td>5 s</td></tr>
<tr><td>Fastify <code>keepAliveTimeout</code></td><td>72 s</td></tr>
<tr><td>uvicorn / gunicorn keep-alive</td><td>5 s / 2 s</td></tr>
</table>
<p>ה-72 s של Fastify אומרים שמעבר מ-Express באמת היה מעלים את השגיאות, בלי שאף אחד יבין למה. כדי לאשר את הסיבה לפני שמשנים משהו, חפש את החתימה הזאת:</p>
<blockquote>💡 מהשטח: ב-CloudWatch המדד <code>HTTPCode_ELB_502_Count</code> עולה בזמן ש-<code>HTTPCode_Target_5XX_Count</code> נשאר על 0. ב-access logs של ה-ALB השורה מראה <code>elb_status_code=502</code>, <code>target_status_code=-</code> וזמני עיבוד של <code>-1</code>. אפשר לתרגל את החקירה הזאת ב<a href="#/oncall/node-keepalive-502s">תרחיש ה-on-call על שגיאות ה-502 האלה</a>.</blockquote>
<p>חיבורים שקטים נסגרים עכשיו מהצד הנכון. אבל יש עוד רגע שבו שרת סוגר חיבורים, והוא קורה בכל deploy.</p>`
      }
    },
    {
      h: { en: "Leaving quietly: shutdown, logs and memory", he: "ללכת בשקט: כיבוי, לוגים וזיכרון" },
      body: {
        en: `<p>When Kubernetes replaces a Pod, it sends SIGTERM and gives the process 30 seconds by default. A graceful shutdown uses that time to finish the open requests. In the code, follow the numbered comments, because the order is what matters:</p>
<pre>// Graceful shutdown for Express/Hono/raw http (Fastify: app.close(); Nest: enableShutdownHooks)
let shuttingDown = false;
app.get("/readyz", (req, res) =&gt; res.status(shuttingDown ? 503 : 200).end());

process.on("SIGTERM", async () =&gt; {
  shuttingDown = true;                          // 1. fail readiness
  await new Promise(r =&gt; setTimeout(r, 5000));  // 2. let endpoints/LB notice (or use a preStop sleep)
  server.close(async () =&gt; {                    // 3. stop accepting, finish in-flight
    await db.end(); await redis.quit();         // 4. close pools
    process.exit(0);
  });
  server.closeIdleConnections();                // drop idle keep-alives now (Node 18.2+)
  setTimeout(() =&gt; process.exit(1), 20000).unref();   // 5. hard stop before the 30 s SIGKILL
});</pre>
<p>First the Pod says that it isn't ready, and waits until new requests stop arriving. Only then does it close the server and the database pools. The last timer makes sure that a stuck request can't hold everything until the SIGKILL.</p>
<p><strong>None of this runs if the signal doesn't arrive.</strong> Start the server with <code>CMD ["node", "server.js"]</code> and not with <code>npm start</code>, because npm and yarn don't pass SIGTERM on reliably. As process number 1 in the container, Node has no default reaction to SIGTERM. Without a handler it ignores the signal, and is killed after 30 s. If you start child processes, <code>docker run --init</code> or tini also cleans up the zombies.</p>
<p><strong>Logs</strong> can slow the loop as well. <code>console.log</code> has no structure, and is synchronous when it writes to a pipe or a file. <strong>pino</strong> is built into Fastify and is ~5× faster than winston. It writes JSON lines to stdout, <code>pino-http</code> adds a line with a request id for every request, and <code>redact: ["req.headers.authorization"]</code> keeps tokens out of the log. Leave the pretty format (<code>pino-pretty</code>) for development.</p>
<p><strong>Memory</strong> needs an explicit number. V8, the JavaScript engine, takes its heap limit (<code>--max-old-space-size</code>) from the memory of the machine, and depending on the Node version it may not match the limit of your container. Set it to ~75% of the limit, and leave the rest for buffers, native addons and thread stacks. For a limit of 1 GiB that is <code>NODE_OPTIONS=--max-old-space-size=768</code>. If it's too high, the kernel kills the process (OOMKill, exit 137) before V8 cleans up. If it's too low, you'll see <code>FATAL ERROR: Reached heap limit</code>.</p>
<p>This Dockerfile puts the memory setting and the direct <code>node</code> command together:</p>
<pre>FROM node:22-slim
ENV NODE_ENV=production NODE_OPTIONS=--max-old-space-size=768
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
CMD ["node", "server.js"]</pre>
<p>You may hear that a different runtime saves you from all this. Bun (JavaScriptCore, Zig) runs most Node, Express and Hono code, starts faster and includes <code>Bun.serve</code>. Deno 2 adds npm compatibility, a permission sandbox and <code>Deno.serve</code>. Both are ready for production in new services, but every rule here still applies: one loop, timeouts, SIGTERM, a memory limit. Before you switch, check that your native addons and your APM agent are supported.</p>
<p>Back to the complaint from support. It took two lines to fix, and the framework wasn't to blame. For any Node service, remember: don't block the loop, run one process per Pod, wait longer than the load balancer, and handle SIGTERM yourself.</p>
<p>The same checks in Python are in <a href="#/lesson/python-web-frameworks">Flask vs FastAPI vs Django in Production</a>, and <a href="#/lesson/web-service-production-checklist">the production checklist for web services</a> collects them for any language.</p>`,
        he: `<p>כש-Kubernetes מחליף Pod, הוא שולח SIGTERM ונותן ל-process 30 שניות כברירת מחדל. graceful shutdown מנצל את הזמן הזה כדי לסיים את הבקשות הפתוחות. בקוד, עקוב אחרי ההערות הממוספרות, כי מה שחשוב הוא הסדר:</p>
<pre>// Graceful shutdown for Express/Hono/raw http (Fastify: app.close(); Nest: enableShutdownHooks)
let shuttingDown = false;
app.get("/readyz", (req, res) =&gt; res.status(shuttingDown ? 503 : 200).end());

process.on("SIGTERM", async () =&gt; {
  shuttingDown = true;                          // 1. fail readiness
  await new Promise(r =&gt; setTimeout(r, 5000));  // 2. let endpoints/LB notice (or use a preStop sleep)
  server.close(async () =&gt; {                    // 3. stop accepting, finish in-flight
    await db.end(); await redis.quit();         // 4. close pools
    process.exit(0);
  });
  server.closeIdleConnections();                // drop idle keep-alives now (Node 18.2+)
  setTimeout(() =&gt; process.exit(1), 20000).unref();   // 5. hard stop before the 30 s SIGKILL
});</pre>
<p>קודם ה-Pod אומר שהוא לא ready, ומחכה עד שבקשות חדשות מפסיקות להגיע. רק אז הוא סוגר את השרת ואת ה-pools של הדאטהבייס. ה-timer האחרון דואג שבקשה תקועה לא תחזיק את הכול עד ה-SIGKILL.</p>
<p><strong>כל זה לא רץ אם ה-signal לא מגיע.</strong> הפעל את השרת עם <code>CMD ["node", "server.js"]</code> ולא עם <code>npm start</code>, כי npm ו-yarn לא מעבירים SIGTERM בצורה אמינה. בתור process מספר 1 ב-container, אין ל-Node תגובת ברירת מחדל ל-SIGTERM. בלי handler הוא מתעלם מה-signal, ונהרג אחרי 30 s. אם אתה מריץ child processes, הדגל <code>docker run --init</code> או tini גם מנקים את ה-zombies.</p>
<p>גם <strong>לוגים</strong> יכולים להאט את ה-loop. ל-<code>console.log</code> אין מבנה, והוא סינכרוני כשהוא כותב ל-pipe או לקובץ. הספרייה <strong>pino</strong> מובנית ב-Fastify, ומהירה בערך פי 5 מ-winston. היא כותבת שורות JSON ל-stdout, <code>pino-http</code> מוסיף שורה עם request id לכל בקשה, ו-<code>redact: ["req.headers.authorization"]</code> משאיר טוקנים מחוץ ללוג. את הפורמט היפה (<code>pino-pretty</code>) השאר לפיתוח.</p>
<p><strong>זיכרון</strong> צריך מספר מפורש. V8, המנוע של JavaScript, לוקח את ה-heap limit שלו (<code>--max-old-space-size</code>) מהזיכרון של המכונה, ותלוי בגרסת Node, הוא לא בהכרח מתאים ל-limit של ה-container. הגדר אותו לבערך 75% מה-limit, והשאר את היתר ל-buffers, ל-native addons ול-stacks של threads. עבור limit של 1 GiB זה <code>NODE_OPTIONS=--max-old-space-size=768</code>. אם הוא גבוה מדי, הקרנל הורג את ה-process (כלומר OOMKill, עם exit 137) לפני ש-V8 מנקה. אם הוא נמוך מדי, תראה <code>FATAL ERROR: Reached heap limit</code>.</p>
<p>ה-Dockerfile הזה מחבר בין הגדרת הזיכרון לבין הפעלה ישירה של <code>node</code>:</p>
<pre>FROM node:22-slim
ENV NODE_ENV=production NODE_OPTIONS=--max-old-space-size=768
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
CMD ["node", "server.js"]</pre>
<p>אולי תשמע ש-runtime אחר חוסך את כל זה. Bun (שבנוי על JavaScriptCore ו-Zig) מריץ את רוב הקוד של Node, של Express ושל Hono, עולה מהר יותר וכולל <code>Bun.serve</code>. Deno 2 מוסיף תאימות ל-npm, sandbox של הרשאות ו-<code>Deno.serve</code>. שניהם מוכנים ל-production בשירותים חדשים, אבל כל כלל כאן עדיין תקף: loop אחד, timeouts, טיפול ב-SIGTERM ו-memory limit. לפני שעוברים, בדוק שה-native addons וה-agent של ה-APM שלך נתמכים.</p>
<p>נחזור לתלונה מהתמיכה. התיקון היה שתי שורות, וה-framework לא היה אשם. בכל שירות Node, זכור: לא לחסום את ה-loop, להריץ process אחד בכל Pod, לחכות יותר מה-load balancer, ולטפל ב-SIGTERM בעצמך.</p>
<p>אותן בדיקות ב-Python נמצאות בשיעור <a href="#/lesson/python-web-frameworks">Flask מול FastAPI מול Django ב-production</a>, ו<a href="#/lesson/web-service-production-checklist">ה-checklist של שירותי web ל-production</a> אוסף אותן לכל שפה.</p>`
      }
    }
  ],
  diagram: "client --(keep-alive)--> ALB  [idle timeout 60 s]\n                           |   reuses pooled TCP connections\n                           v\n                 Pod: node server.js (PID 1, 1 event loop)\n                      keepAliveTimeout 65 s  > 60 s   OK\n                      keepAliveTimeout  5 s  < 60 s   -> FIN races next request -> ELB 502",
  handsOn: [
    { cmd: "node -e \"const s=require('http').createServer((q,r)=>r.end('ok')).listen(3000);console.log(s.keepAliveTimeout, s.headersTimeout, s.requestTimeout)\"", what: { en: "Print Node's real defaults on your version: 5000 60000 300000.", he: "להדפיס את ברירות המחדל האמיתיות של Node בגרסה שלך: 5000 60000 300000." } },
    { cmd: "curl -sv http://localhost:3000/ http://localhost:3000/ 2>&1 | grep -iE 're-using|connected|keep-alive'", what: { en: "Watch connection reuse and the Keep-Alive: timeout=5 response header.", he: "לראות שימוש חוזר בחיבור ואת ה-header Keep-Alive: timeout=5 בתשובה." } },
    { cmd: "node --cpu-prof server.js  # then load test and open the .cpuprofile in Chrome DevTools", what: { en: "Find what blocks the event loop: long sync frames (JSON.parse, pbkdf2Sync, regex) stand out.", he: "למצוא מה חוסם את ה-event loop: frames סינכרוניים ארוכים (JSON.parse, pbkdf2Sync, regex) בולטים מיד." } },
    { cmd: "kubectl exec deploy/api -- node -e \"console.log(require('v8').getHeapStatistics().heap_size_limit/1048576)\"", what: { en: "Check the actual heap limit (MiB) inside the Pod versus its memory limit.", he: "לבדוק את ה-heap limit האמיתי (MiB) בתוך ה-Pod מול ה-memory limit שלו." } }
  ],
  mnemonic: {
    en: "\"One loop, one process, one Pod — and keep-alive outlives the LB.\"",
    he: "\"loop אחד, process אחד, Pod אחד — וה-keep-alive חי יותר מה-LB.\""
  },
  pitfalls: [
    { en: "Leaving Node's 5 s keepAliveTimeout behind a 60 s ALB — intermittent ELB-generated 502s with nothing in app logs.", he: "להשאיר את ה-keepAliveTimeout של 5 s ב-Node מאחורי ALB של 60 s — 502 לסירוגין שה-ELB מייצר, בלי שום דבר בלוגים של האפליקציה." },
    { en: "CMD [\"npm\", \"start\"] — SIGTERM may never reach Node, so every deploy waits 30 s and SIGKILLs in-flight requests.", he: "CMD [\"npm\", \"start\"] — ה-SIGTERM אולי לא יגיע ל-Node, אז כל deploy מחכה 30 s ועושה SIGKILL לבקשות באמצע." },
    { en: "Running PM2 -i max inside a Pod — N heaps in one memory limit, crashes hidden from probes, and the node's core count instead of the Pod's.", he: "להריץ PM2 -i max בתוך Pod — N heaps בתוך memory limit אחד, קריסות מוסתרות מה-probes, ומספר הליבות של ה-node במקום של ה-Pod." },
    { en: "No --max-old-space-size in a container — V8 sizes the heap from host memory, and the cgroup OOMKills with exit 137 before GC kicks in.", he: "בלי <code>--max-old-space-size</code> ב-container — V8 קובע את ה-heap לפי הזיכרון של המכונה, וה-cgroup עושה OOMKill עם exit 137 לפני שה-GC נכנס לפעולה." }
  ],
  interview: [
    { q: { en: "Behind an ALB you see 0.2% 502s, nothing in app logs, and Target_5XX at zero. Walk me through it.", he: "מאחורי ALB אתה רואה 0.2% של 502, כלום בלוגים של האפליקציה, ו-Target_5XX על אפס. תוביל אותי." },
      a: { en: "ELB-generated 502 with no target status means the target closed or reset the connection. Classic cause: app keep-alive (Node 5 s) shorter than ALB idle (60 s), so Node FINs a connection the ALB just reused. Confirm in access logs (target_status_code '-', -1 processing times) and correlate with idle gaps; fix by setting keepAliveTimeout to 65 s and headersTimeout to 66 s, then watch HTTPCode_ELB_502_Count drop.", he: "502 שה-ELB ייצר בלי סטטוס מה-target אומר שה-target סגר או עשה reset לחיבור. הסיבה הקלאסית: ה-keep-alive של האפליקציה (5 s ב-Node) קצר מה-idle של ה-ALB (60 s), אז Node שולח FIN על חיבור שה-ALB בדיוק עשה בו שימוש חוזר. מאמתים ב-access logs (target_status_code '-', זמני עיבוד של -1) ומצליבים עם פערי idle; מתקנים עם keepAliveTimeout של 65 s ו-headersTimeout של 66 s, ובודקים ש-HTTPCode_ELB_502_Count יורד." } },
    { q: { en: "Cluster module or more Pods for a Node API on Kubernetes?", he: "cluster module או עוד Pod-ים ל-API של Node על Kubernetes?" },
      a: { en: "More Pods: one process per container, ~1 vCPU each, scaled by HPA. Kubernetes already restarts, load-balances and health-checks processes; clustering inside a Pod hides crashes from probes, shares one memory limit across heaps and complicates metrics and signals. Use worker_threads only for CPU-heavy work inside a request.", he: "עוד Pod-ים: process אחד לכל container, בערך 1 vCPU לכל אחד, עם scale של HPA. Kubernetes כבר עושה restart, load balancing ו-health checks ל-processes; cluster בתוך Pod מסתיר קריסות מה-probes, מחלק memory limit אחד בין כמה heaps ומסבך metrics ו-signals. worker_threads רק לעבודת CPU כבדה בתוך בקשה." } }
  ],
  quiz: [
    { q: { en: "What is Node's default http.Server keepAliveTimeout?", he: "מה ה-keepAliveTimeout הדיפולטי של http.Server ב-Node?" },
      options: [
        { en: "5 seconds", he: "5 שניות" },
        { en: "60 seconds", he: "60 שניות" },
        { en: "75 seconds", he: "75 שניות" },
        { en: "Unlimited", he: "ללא הגבלה" }
      ], answer: 0,
      explain: { en: "5000 ms. ALB's idle timeout defaults to 60 s, so the server must be raised above it (e.g. 65 s) to avoid the keep-alive race. Fastify defaults to 72 s for exactly this reason.", he: "5000 ms. ה-idle timeout של ALB הוא 60 s כברירת מחדל, אז צריך להעלות את השרת מעליו (למשל 65 s) כדי למנוע את מרוץ ה-keep-alive. Fastify בוחר 72 s כברירת מחדל בדיוק בגלל זה." } },
    { q: { en: "A handler calls crypto.pbkdf2Sync (100 ms). What's the max throughput of that single Node process for this endpoint?", he: "handler קורא ל-crypto.pbkdf2Sync (100 ms). מה ה-throughput המקסימלי של process יחיד של Node ל-endpoint הזה?" },
      options: [
        { en: "~10 req/s — and every other endpoint stalls meanwhile", he: "בערך 10 req/s — וכל שאר ה-endpoints נתקעים בינתיים" },
        { en: "~40 req/s thanks to the 4-thread libuv pool", he: "בערך 40 req/s בזכות ה-pool של libuv עם 4 threads" },
        { en: "Unlimited, Node is async", he: "ללא הגבלה, Node הוא async" },
        { en: "~1000 req/s", he: "בערך 1000 req/s" }
      ], answer: 0,
      explain: { en: "The Sync variant runs on the main thread: 1 s / 100 ms = 10 req/s total. The async crypto.pbkdf2 runs on the libuv pool (4 threads by default), freeing the loop.", he: "גרסת ה-Sync רצה על ה-main thread: 1 s / 100 ms = 10 req/s בסך הכול. ה-crypto.pbkdf2 האסינכרוני רץ על ה-pool של libuv (4 threads כברירת מחדל) ומשחרר את ה-loop." } },
    { q: { en: "Your Pod has a 1 GiB memory limit. Which NODE_OPTIONS is sensible?", he: "ל-Pod שלך יש memory limit של 1 GiB. איזה NODE_OPTIONS הגיוני?" },
      options: [
        { en: "--max-old-space-size=1024", he: "--max-old-space-size=1024" },
        { en: "--max-old-space-size=768", he: "--max-old-space-size=768" },
        { en: "--max-old-space-size=4096", he: "--max-old-space-size=4096" },
        { en: "None — V8 always reads cgroup limits", he: "כלום — V8 תמיד קורא את ה-cgroup limits" }
      ], answer: 1,
      explain: { en: "~75% of the limit leaves headroom for off-heap memory (buffers, native code, stacks). Setting it equal to the limit lets the kernel OOMKill the process before V8 tries hard to GC.", he: "בערך 75% מה-limit משאיר מרווח לזיכרון מחוץ ל-heap (buffers, קוד native, stacks). אם קובעים אותו שווה ל-limit, הקרנל יעשה OOMKill לפני ש-V8 ינסה ברצינות לעשות GC." } },
    { q: { en: "Why is CMD [\"npm\", \"start\"] a problem in Kubernetes?", he: "למה CMD [\"npm\", \"start\"] הוא בעיה ב-Kubernetes?" },
      options: [
        { en: "npm is too slow to start", he: "npm איטי מדי בעלייה" },
        { en: "SIGTERM may not be forwarded to Node, so graceful shutdown never runs and the Pod is SIGKILLed", he: "ה-SIGTERM אולי לא יועבר ל-Node, אז ה-graceful shutdown לא רץ וה-Pod מקבל SIGKILL" },
        { en: "npm can't read environment variables", he: "npm לא יכול לקרוא משתני סביבה" },
        { en: "It disables keep-alive", he: "זה מבטל keep-alive" }
      ], answer: 1,
      explain: { en: "Run node directly as PID 1 (exec form) and handle SIGTERM yourself; add --init/tini if you spawn child processes.", he: "תריץ את node ישירות כ-PID 1 (exec form) ותטפל ב-SIGTERM בעצמך; תוסיף --init או tini אם אתה מריץ child processes." } }
  ],
  playground: "lb",
  related: ["pr-event-loop", "pr-platforms", "pr-async-await", "k8s-probes", "processes-linux", "net-load-balancing", "python-web-frameworks"]
});

INFRA.glossary.push(
  { term: "keepAliveTimeout (Node.js)", track: "architecture", def: { en: "How long Node's http.Server keeps an idle keep-alive connection open (default 5 s). Must exceed the load balancer's idle timeout (ALB: 60 s) or the server closes connections the LB reuses, causing 502s.", he: "כמה זמן ה-http.Server של Node משאיר חיבור keep-alive פתוח כשהוא idle (ברירת מחדל 5 s). חייב להיות גדול מה-idle timeout של ה-LB (ALB: 60 s), אחרת השרת סוגר חיבורים שה-LB משתמש בהם שוב, וזה נגמר ב-502." }, lesson: "node-web-frameworks" },
  { term: "PM2", track: "architecture", def: { en: "A Node.js process manager: restarts crashed apps, runs cluster mode (-i max) and manages logs on VMs; on Kubernetes it duplicates the orchestrator, so one node process per container is preferred.", he: "process manager ל-Node.js: מרים מחדש אפליקציות שקרסו, מריץ cluster mode (-i max) ומנהל לוגים על VMs; ב-Kubernetes הוא משכפל את ה-orchestrator, ולכן עדיף process אחד של node לכל container." }, lesson: "node-web-frameworks" }
);

INFRA.lessons.push({
  id: "jvm-dotnet-go-web",
  track: "architecture",
  order: 72,
  icon: "☕",
  level: 3,
  minutes: 17,
  title: { en: "Spring Boot, ASP.NET Core, Go & Rust Web Services in Production", he: "Spring Boot, ASP.NET Core, Go ו-Rust: שירותי web ב-production" },
  tldr: {
    en: "Compiled/JIT stacks give you real multi-core concurrency out of the box — but each has one default that bites in containers: the JVM's 25% heap, Go's zero timeouts, .NET's generous Kestrel limits, and a DB pool far smaller than your thread count.",
    he: "stacks מקומפלים או עם JIT נותנים מקביליות אמיתית על כמה ליבות מהקופסה — אבל לכל אחד יש ברירת מחדל אחת שנושכת ב-containers: ה-heap של 25% ב-JVM, ה-timeouts של אפס ב-Go, ה-limits הנדיבים של Kestrel ב-.NET, ו-pool של DB שקטן בהרבה ממספר ה-threads."
  },
  intro: {
    en: `<p>Your company runs services in four languages, and today the on-call shift is yours. A Java Pod with 4 GiB of memory spends its time on garbage collection. A Go service has thousands of open connections that do nothing. A .NET service takes seconds to answer while its CPU is almost idle. You don't write all of these languages, and you don't have to.</p>
<p>Compiled stacks, or those with a JIT compiler, use all the cores without extra work. But each of them ships with a default that causes trouble in a container, and there are only a few to learn. In this lesson we go stack by stack: what it looks like, which default hurts, and which setting fixes it. By the end you'll be able to explain those three symptoms, and to help a team choose a stack for a new service.</p>`,
    he: `<p>בחברה שלך רצים שירותים בארבע שפות, והיום אתה on-call. Pod של Java עם 4 GiB זיכרון מבלה את זמנו ב-garbage collection. לשירות ב-Go יש אלפי חיבורים פתוחים שלא עושים כלום. שירות ב-.NET עונה אחרי שניות, וה-CPU שלו כמעט לא עובד. אתה לא כותב בכל השפות האלה, וגם לא חייב.</p>
<p>stacks מקומפלים, או כאלה עם JIT, מנצלים את כל הליבות בלי עבודה נוספת. אבל לכל אחד מהם יש ברירת מחדל שעושה צרות בתוך container, ויש רק כמה כאלה ללמוד. בשיעור הזה נעבור stack אחרי stack: איך הוא נראה, איזו ברירת מחדל כואבת, ואיזו הגדרה מתקנת אותה. בסוף תוכל להסביר את שלושת הסימפטומים, ולעזור לצוות לבחור stack לשירות חדש.</p>`
  },
  analogy: {
    en: "Spring Boot is a big hotel kitchen: slow to open in the morning, then industrial-grade. ASP.NET Core is the same hotel run by a very tidy manager with a checklist for everything. Go is a food truck that opens in a second — but ships with the doors unlocked (no timeouts) unless you lock them. Rust (Axum) is a Formula-1 pit crew: fastest and leanest, but you need trained people. And whichever kitchen you pick, there are only ten stoves (the DB pool): hiring a thousand cooks (virtual threads, goroutines) just makes a longer queue at the stoves.",
    he: "Spring Boot זה מטבח של מלון גדול: לוקח זמן להיפתח בבוקר, ואז עובד ברמה תעשייתית. ASP.NET Core זה אותו מלון בניהול של מנהל מסודר מאוד עם checklist לכל דבר. Go זה food truck שנפתח תוך שנייה — אבל יוצא לדרך עם דלתות לא נעולות (בלי timeouts) אלא אם אתה נועל אותן. Rust (Axum) זה צוות pit של פורמולה 1: הכי מהיר והכי רזה, אבל צריך אנשים מיומנים. ולא משנה איזה מטבח תבחר, יש רק עשר כיריים (ה-pool של ה-DB): להעסיק אלף טבחים (virtual threads, goroutines) רק יוצר תור ארוך יותר ליד הכיריים."
  },
  sections: [
    {
      h: { en: "One service, four ways to handle a request", he: "שירות אחד, ארבע דרכים לטפל בבקשה" },
      body: {
        en: `<p>We'll write the same endpoint, "get a user by id", four times. In <strong>Spring Boot</strong> a class with annotations handles the routes. Look at the first setting under <code>application.yml</code>, because it changes how requests are handled:</p>
<pre>// Spring Boot 3 (Java 21)
@RestController
class UserController {
  private final UserRepo repo;
  UserController(UserRepo repo) { this.repo = repo; }

  @GetMapping("/users/{id}")
  ResponseEntity&lt;User&gt; get(@PathVariable long id) {
    return ResponseEntity.of(repo.findById(id));          // Optional&lt;User&gt; -&gt; 200 or 404
  }
}
# application.yml
spring.threads.virtual.enabled: true        # Tomcat handles each request on a virtual thread
server.shutdown: graceful                   # default since Boot 3.4</pre>
<p>In <strong>ASP.NET Core</strong> a small service fits in one file. The <code>async</code> and <code>await</code> words will matter later:</p>
<pre>// ASP.NET Core (.NET 8/10) — minimal API, Program.cs
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddHealthChecks();
var app = builder.Build();
app.MapGet("/users/{id:int}", async (int id, AppDb db) =&gt;
    await db.Users.FindAsync(id) is User u ? Results.Ok(u) : Results.NotFound());
app.MapHealthChecks("/healthz");
app.Run();                                  // Kestrel, listens on :8080 in the official images</pre>
<p><strong>Go</strong> needs no framework for this. Its standard router has supported methods and path parameters since version 1.22:</p>
<pre>// Go 1.22+ — stdlib router with methods and path params (no framework needed)
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
    id := r.PathValue("id")
    json.NewEncoder(w).Encode(map[string]string{"id": id})
})
// Gin:  r.GET("/users/:id", func(c *gin.Context) { c.JSON(200, gin.H{"id": c.Param("id")}) })
// Chi:  r.Get("/users/{id}", h)   -- 100% net/http-compatible handlers and middleware
// Echo: e.GET("/users/:id", func(c echo.Context) error { return c.JSON(200, ...) })</pre>
<p>In <strong>Rust</strong>, Axum runs on tokio, the most common async runtime of the language:</p>
<pre>// Rust — Axum 0.8 on tokio
async fn get_user(Path(id): Path&lt;u64&gt;) -&gt; Json&lt;serde_json::Value&gt; {
    Json(serde_json::json!({ "id": id }))
}
let app = Router::new().route("/users/{id}", get(get_user));
let listener = tokio::net::TcpListener::bind("0.0.0.0:8080").await?;
axum::serve(listener, app).with_graceful_shutdown(shutdown_signal()).await?;</pre>
<p>The code looks similar. The real difference is what each stack gives a request while it runs, and therefore what runs out first. Read the last column as a list of future incidents:</p>
<table>
<tr><th>Stack</th><th>Concurrency per request</th><th>What limits you first</th></tr>
<tr><td>Spring MVC (classic)</td><td>Thread-per-request, Tomcat <code>threads.max</code> = 200</td><td>200 blocked threads → more requests wait in line (up to 8,192 connections, then an accept-count of 100), and only then are refused</td></tr>
<tr><td>Spring + virtual threads (Java 21+)</td><td>One cheap virtual thread per request</td><td>The DB pool (HikariCP default 10) and downstream limits</td></tr>
<tr><td>Spring WebFlux</td><td>Event loop (Netty), reactive types</td><td>Any blocking call on the loop; steep learning curve</td></tr>
<tr><td>ASP.NET Core</td><td>Thread pool + async/await on Kestrel</td><td>Sync-over-async (<code>.Result</code>) → thread-pool starvation</td></tr>
<tr><td>Go</td><td>One goroutine per connection (~2-8 KB stack)</td><td>Missing timeouts, unbounded goroutines, DB pool</td></tr>
<tr><td>Rust (Axum/tokio)</td><td>Async tasks on a work-stealing runtime</td><td>Blocking calls inside async (use <code>spawn_blocking</code>)</td></tr>
</table>
<p>The database pool appears in it again and again, and we'll meet it soon. Let's begin with the stack that has the most settings, and with the Java Pod that is busy collecting garbage.</p>`,
        he: `<p>נכתוב את אותו endpoint, "קבל משתמש לפי id", ארבע פעמים. ב-<strong>Spring Boot</strong> מחלקה עם annotations מטפלת ב-routes. הסתכל על ההגדרה הראשונה מתחת ל-<code>application.yml</code>, כי היא משנה את הטיפול בבקשות:</p>
<pre>// Spring Boot 3 (Java 21)
@RestController
class UserController {
  private final UserRepo repo;
  UserController(UserRepo repo) { this.repo = repo; }

  @GetMapping("/users/{id}")
  ResponseEntity&lt;User&gt; get(@PathVariable long id) {
    return ResponseEntity.of(repo.findById(id));          // Optional&lt;User&gt; -&gt; 200 or 404
  }
}
# application.yml
spring.threads.virtual.enabled: true        # Tomcat handles each request on a virtual thread
server.shutdown: graceful                   # default since Boot 3.4</pre>
<p>ב-<strong>ASP.NET Core</strong> שירות קטן נכנס בקובץ אחד. למילים <code>async</code> ו-<code>await</code> תהיה משמעות בהמשך:</p>
<pre>// ASP.NET Core (.NET 8/10) — minimal API, Program.cs
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddHealthChecks();
var app = builder.Build();
app.MapGet("/users/{id:int}", async (int id, AppDb db) =&gt;
    await db.Users.FindAsync(id) is User u ? Results.Ok(u) : Results.NotFound());
app.MapHealthChecks("/healthz");
app.Run();                                  // Kestrel, listens on :8080 in the official images</pre>
<p>השפה <strong>Go</strong> לא צריכה framework בשביל זה. ה-router הסטנדרטי שלה תומך ב-methods ובפרמטרים בנתיב מגרסה 1.22:</p>
<pre>// Go 1.22+ — stdlib router with methods and path params (no framework needed)
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
    id := r.PathValue("id")
    json.NewEncoder(w).Encode(map[string]string{"id": id})
})
// Gin:  r.GET("/users/:id", func(c *gin.Context) { c.JSON(200, gin.H{"id": c.Param("id")}) })
// Chi:  r.Get("/users/{id}", h)   -- 100% net/http-compatible handlers and middleware
// Echo: e.GET("/users/:id", func(c echo.Context) error { return c.JSON(200, ...) })</pre>
<p>ב-<strong>Rust</strong>, הספרייה Axum רצה על tokio, ה-runtime הנפוץ ביותר ל-async בשפה:</p>
<pre>// Rust — Axum 0.8 on tokio
async fn get_user(Path(id): Path&lt;u64&gt;) -&gt; Json&lt;serde_json::Value&gt; {
    Json(serde_json::json!({ "id": id }))
}
let app = Router::new().route("/users/{id}", get(get_user));
let listener = tokio::net::TcpListener::bind("0.0.0.0:8080").await?;
axum::serve(listener, app).with_graceful_shutdown(shutdown_signal()).await?;</pre>
<p>הקוד נראה דומה. ההבדל האמיתי הוא מה כל stack נותן לבקשה בזמן שהיא רצה, ולכן מה נגמר ראשון. קרא את העמודה האחרונה כרשימה של תקלות עתידיות:</p>
<table>
<tr><th>Stack</th><th>מקביליות לבקשה</th><th>מה מגביל אותך ראשון</th></tr>
<tr><td>Spring MVC (קלאסי)</td><td>thread לכל בקשה, <code>threads.max</code> של Tomcat = 200</td><td>200 threads חסומים ← בקשות נוספות מחכות בתור (עד 8,192 חיבורים, ואז accept-count של 100), ורק אחר כך נדחות</td></tr>
<tr><td>Spring עם virtual threads (Java 21+)</td><td>virtual thread זול אחד לכל בקשה</td><td>ה-pool של ה-DB (HikariCP, ברירת מחדל 10) והמגבלות של ה-downstream</td></tr>
<tr><td>Spring WebFlux</td><td>event loop (Netty), טיפוסים ריאקטיביים</td><td>כל קריאה חוסמת על ה-loop; עקומת למידה תלולה</td></tr>
<tr><td>ASP.NET Core</td><td>thread pool עם async/await על Kestrel</td><td>sync-over-async (<code>.Result</code>) ← הרעבה של ה-thread pool</td></tr>
<tr><td>Go</td><td>goroutine אחד לכל חיבור (stack של 2-8 KB)</td><td>timeouts חסרים, goroutines בלי גבול, ה-pool של ה-DB</td></tr>
<tr><td>Rust (Axum/tokio)</td><td>async tasks על runtime עם work-stealing</td><td>קריאות חוסמות בתוך async (משתמשים ב-<code>spawn_blocking</code>)</td></tr>
</table>
<p>ה-pool של הדאטהבייס מופיע בה שוב ושוב, ועוד מעט נפגוש אותו. נתחיל מה-stack עם הכי הרבה הגדרות, וב-Pod של Java שעסוק באיסוף זבל.</p>`
      }
    },
    {
      h: { en: "Spring Boot: the heap that uses a quarter of the Pod", he: "Spring Boot: ה-heap שמשתמש ברבע מה-Pod" },
      body: {
        en: `<p>Spring Boot comes with Actuator, a module that adds health and metrics endpoints. The settings below move it to a private port and connect it to Kubernetes. The numbers of the database pool (Hikari) deserve a second look:</p>
<pre># application.yml — production essentials
management:
  server.port: 8081                                   # actuator off the public port
  endpoints.web.exposure.include: health,info,prometheus   # only "health" is exposed by default
  endpoint.health.probes.enabled: true                # auto-enabled when running on Kubernetes
  endpoint.health.group.readiness.include: readinessState,db
spring:
  lifecycle.timeout-per-shutdown-phase: 25s           # default 30s; keep below terminationGracePeriodSeconds
  datasource.hikari:
    maximum-pool-size: 10                             # default 10
    connection-timeout: 2000                          # default 30000 ms: fail fast instead
    max-lifetime: 1740000                             # default 30 min; keep below DB/proxy idle kill</pre>
<p>Kubernetes can now probe <code>/actuator/health/liveness</code>, which checks only the internal state of the app, and <code>/actuator/health/readiness</code>, which also checks the database. The Micrometer library exposes metrics at <code>/actuator/prometheus</code>, such as <code>http_server_requests_seconds</code>, <code>jvm_memory_used_bytes</code> and <code>hikaricp_connections_pending</code>. When latency jumps, start with the last one: it counts the threads that are waiting for a database connection.</p>
<p>Now <strong>the memory of the JVM in a container</strong>. The JVM has read container limits since JDK 10 (and 8u191), but by default <code>-XX:MaxRAMPercentage</code> is only <strong>25%</strong>. A 2 GiB Pod gets a 512 MB heap, and most of the rest is wasted. Set <code>-XX:MaxRAMPercentage=75</code>. What remains is for metaspace, thread stacks, direct buffers and the code cache.</p>
<p>The <strong>CPU</strong> changes the choice of garbage collector. <code>availableProcessors()</code> follows the CPU <em>limit</em> (since JDK 19 it ignores CPU shares, that is, requests). Up to JDK 26, a JVM that sees fewer than 2 CPUs or less than 1792 MB silently picks <strong>SerialGC</strong>, which stops the application and cleans with a single thread. Give it 2 CPUs or set <code>-XX:+UseG1GC</code>. From JDK 27, G1 is the default everywhere (JEP 523). You can also set the number of CPUs yourself with <code>-XX:ActiveProcessorCount=N</code>.</p>
<p>Two of these fixes go into one environment variable, together with a flag that prefers a clean crash:</p>
<pre>ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError"
# ExitOnOutOfMemoryError: crash and get restarted instead of limping on in a broken state</pre>
<p><strong>Startup</strong> is the other weak point. A typical application boots in 3-8 s, and then the JIT needs minutes of traffic to warm up. You can shorten it in three ways:</p>
<ul>
<li>AppCDS, or the AOT cache of JDK 24+ (Project Leyden), for a ~30-50% faster start.</li>
<li>Spring AOT with a <strong>GraalVM native image</strong>, which starts in ~50-100 ms and uses ~50-100 MB RSS. You pay with slower builds and with configuration for reflection.</li>
<li>CRaC, which restores a snapshot of a running process.</li>
</ul>
<p>If the application still starts slowly, give it a <code>startupProbe</code> and not a long delay on the liveness probe.</p>
<p>What about virtual threads, the setting from the beginning of the lesson? They remove one limit and expose the next:</p>
<blockquote>⚠️ Production tip: virtual threads remove the 200-thread ceiling — so the <em>next</em> ceiling (10 Hikari connections) hits harder: 5,000 virtual threads wait up to <code>connection-timeout</code> for a connection. Keep the pool small (HikariCP's guide: connections ≈ (cores × 2) + effective spindles), add a bulkhead/semaphore around the DB, and fail fast. Before JDK 24, <code>synchronized</code> blocks also pinned virtual threads to carriers (fixed by JEP 491).</blockquote>
<p>So in Java the first things to run out are the heap and the pool. In .NET the memory defaults are good, but something else runs out.</p>`,
        he: `<p>Spring Boot מגיע עם Actuator, מודול שמוסיף endpoints של health ו-metrics. ההגדרות הבאות מעבירות אותו ל-port פרטי ומחברות אותו ל-Kubernetes. כדאי להסתכל פעמיים על המספרים של ה-pool לדאטהבייס (Hikari):</p>
<pre># application.yml — production essentials
management:
  server.port: 8081                                   # actuator off the public port
  endpoints.web.exposure.include: health,info,prometheus   # only "health" is exposed by default
  endpoint.health.probes.enabled: true                # auto-enabled when running on Kubernetes
  endpoint.health.group.readiness.include: readinessState,db
spring:
  lifecycle.timeout-per-shutdown-phase: 25s           # default 30s; keep below terminationGracePeriodSeconds
  datasource.hikari:
    maximum-pool-size: 10                             # default 10
    connection-timeout: 2000                          # default 30000 ms: fail fast instead
    max-lifetime: 1740000                             # default 30 min; keep below DB/proxy idle kill</pre>
<p>עכשיו Kubernetes יכול לעשות probe ל-<code>/actuator/health/liveness</code>, שבודק רק את המצב הפנימי של האפליקציה, ול-<code>/actuator/health/readiness</code>, שבודק גם את הדאטהבייס. הספרייה Micrometer חושפת metrics ב-<code>/actuator/prometheus</code>, כמו <code>http_server_requests_seconds</code>, <code>jvm_memory_used_bytes</code> וגם <code>hikaricp_connections_pending</code>. כשה-latency קופץ, התחל מהאחרון: הוא סופר את ה-threads שמחכים לחיבור לדאטהבייס.</p>
<p>ועכשיו <strong>הזיכרון של ה-JVM בתוך container</strong>. ה-JVM קורא את ה-limits של ה-container מאז JDK 10 (וגם 8u191), אבל כברירת מחדל <code>-XX:MaxRAMPercentage</code> הוא רק <strong>25%</strong>. Pod של 2 GiB מקבל heap של 512 MB, ורוב השאר מתבזבז. הגדר <code>-XX:MaxRAMPercentage=75</code>. מה שנשאר הולך ל-metaspace, ל-stacks של threads, ל-direct buffers ול-code cache.</p>
<p>ה-<strong>CPU</strong> משפיע על בחירת ה-garbage collector. הפונקציה <code>availableProcessors()</code> הולכת לפי ה-CPU <em>limit</em> (מאז JDK 19 היא מתעלמת מ-CPU shares, כלומר מ-requests). עד JDK 26, כש-JVM רואה פחות מ-2 CPU או פחות מ-1792 MB הוא בוחר בשקט <strong>SerialGC</strong>, שעוצר את האפליקציה ומנקה עם thread אחד. תן לו 2 CPU או הגדר <code>-XX:+UseG1GC</code>. מגרסת JDK 27, ה-collector בשם G1 הוא ברירת המחדל בכל מקום (JEP 523). אפשר גם לקבוע את מספר ה-CPU בעצמך עם <code>-XX:ActiveProcessorCount=N</code>.</p>
<p>שניים מהתיקונים נכנסים למשתנה סביבה אחד, יחד עם דגל שמעדיף קריסה נקייה:</p>
<pre>ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError"
# ExitOnOutOfMemoryError: crash and get restarted instead of limping on in a broken state</pre>
<p>נקודת החולשה השנייה היא ה-<strong>startup</strong>. אפליקציה טיפוסית עולה תוך 3-8 s, ואז ה-JIT צריך דקות של תעבורה כדי להתחמם. אפשר לקצר את זה בשלוש דרכים:</p>
<ul>
<li>AppCDS, או ה-AOT cache של JDK 24 ומעלה (Project Leyden), שמקצרים את העלייה בבערך 30-50%.</li>
<li>Spring AOT עם <strong>GraalVM native image</strong>, שעולה תוך 50-100 ms ותופס בערך 50-100 MB RSS. המחיר הוא builds איטיים יותר והגדרות ל-reflection.</li>
<li>CRaC, שמשחזר snapshot של process רץ.</li>
</ul>
<p>אם האפליקציה עדיין עולה לאט, תן לה <code>startupProbe</code> ולא delay ארוך על ה-liveness probe.</p>
<p>ומה עם virtual threads, ההגדרה מתחילת השיעור? הם מסירים מגבלה אחת וחושפים את הבאה:</p>
<blockquote>⚠️ Production tip: virtual threads מורידים את התקרה של 200 threads — ולכן התקרה <em>הבאה</em> (10 חיבורים של Hikari) מכה חזק יותר: 5,000 virtual threads מחכים עד <code>connection-timeout</code> לחיבור. תשאיר את ה-pool קטן (המדריך של HikariCP: חיבורים ≈ (ליבות × 2) + דיסקים אפקטיביים), תוסיף bulkhead או semaphore סביב ה-DB, ותיכשל מהר. לפני JDK 24, בלוקים של <code>synchronized</code> גם עשו pinning ל-virtual threads על ה-carriers (תוקן ב-JEP 491).</blockquote>
<p>ב-Java, אם כן, הדברים הראשונים שנגמרים הם ה-heap וה-pool. ב-.NET ברירות המחדל של הזיכרון טובות, אבל משהו אחר נגמר.</p>`
      }
    },
    {
      h: { en: "ASP.NET Core: good defaults, and one word that freezes it", he: "ASP.NET Core: ברירות מחדל טובות, ומילה אחת שמקפיאה הכול" },
      body: {
        en: `<p>Kestrel, the web server of ASP.NET Core, starts with sensible limits. The sample separates liveness from readiness with tags, and then states the limits explicitly. Compare each value with the default in its comment:</p>
<pre>// Program.cs — liveness vs readiness with tags
builder.Services.AddHealthChecks()
    .AddCheck("self", () =&gt; HealthCheckResult.Healthy())
    .AddNpgSql(connString, tags: new[] { "ready" });   // AspNetCore.HealthChecks.NpgSql package

app.MapHealthChecks("/healthz/live",  new HealthCheckOptions { Predicate = c =&gt; c.Name == "self" });
app.MapHealthChecks("/healthz/ready", new HealthCheckOptions { Predicate = c =&gt; c.Tags.Contains("ready") });

builder.WebHost.ConfigureKestrel(o =&gt; {
    o.Limits.KeepAliveTimeout      = TimeSpan.FromSeconds(130);   // default 130 s (&gt; ALB 60 s: good)
    o.Limits.RequestHeadersTimeout = TimeSpan.FromSeconds(30);    // default 30 s
    o.Limits.MaxRequestBodySize    = 10 * 1024 * 1024;            // default 30,000,000 bytes (~28.6 MB)
    o.Limits.MaxConcurrentConnections = 10_000;                   // default: unlimited
});
builder.Services.Configure&lt;HostOptions&gt;(o =&gt; o.ShutdownTimeout = TimeSpan.FromSeconds(25)); // default 30 s (.NET 8+)</pre>
<p>The keep-alive of 130 s is already longer than the 60 s of an ALB, so the ALB is the one that closes idle connections, and you avoid the 502 errors that Node is known for. Two limits are generous: the size of the body, and the number of connections, which is unlimited. Lower them if your service is exposed.</p>
<p><strong>In containers</strong> there is little to fix. The official .NET 8+ images listen on port <strong>8080</strong> (<code>ASPNETCORE_HTTP_PORTS</code>) and include a non-root user called <code>app</code>. The garbage collector respects the cgroup limit, and by default caps the heap at 75% of it (<code>DOTNET_GCHeapHardLimitPercent</code>). Server GC creates a heap per CPU, which is fine from 2 CPUs up, and .NET 9+ turns on DATAS, which shrinks memory in small Pods.</p>
<p>So why did our .NET service answer slowly with an idle CPU? The likely reason is <strong>thread-pool starvation</strong>. Code that calls <code>.Result</code> or <code>.Wait()</code> on an async operation holds a pool thread while it does nothing. The pool adds only ~1-2 threads per second, so a burst of requests waits for seconds. Check with <code>dotnet-counters monitor System.Runtime</code>, and look at <em>ThreadPool Queue Length</em>. The fix is to use <code>await</code> all the way.</p>
<p><strong>Startup</strong> takes ~0.3-1 s with the JIT. Native AOT (.NET 8+) brings a minimal API down to ~50 ms and gives a smaller image. The price is trimming: libraries that rely on reflection at runtime won't work.</p>
<p>.NET protects you with limits that you may want to lower. Go takes the opposite approach, and starts with no limits at all.</p>`,
        he: `<p>Kestrel, שרת ה-web של ASP.NET Core, מתחיל עם מגבלות הגיוניות. הדוגמה מפרידה בין liveness ל-readiness בעזרת tags, ואז מציינת את המגבלות במפורש. השווה כל ערך לברירת המחדל שבהערה שלידו:</p>
<pre>// Program.cs — liveness vs readiness with tags
builder.Services.AddHealthChecks()
    .AddCheck("self", () =&gt; HealthCheckResult.Healthy())
    .AddNpgSql(connString, tags: new[] { "ready" });   // AspNetCore.HealthChecks.NpgSql package

app.MapHealthChecks("/healthz/live",  new HealthCheckOptions { Predicate = c =&gt; c.Name == "self" });
app.MapHealthChecks("/healthz/ready", new HealthCheckOptions { Predicate = c =&gt; c.Tags.Contains("ready") });

builder.WebHost.ConfigureKestrel(o =&gt; {
    o.Limits.KeepAliveTimeout      = TimeSpan.FromSeconds(130);   // default 130 s (&gt; ALB 60 s: good)
    o.Limits.RequestHeadersTimeout = TimeSpan.FromSeconds(30);    // default 30 s
    o.Limits.MaxRequestBodySize    = 10 * 1024 * 1024;            // default 30,000,000 bytes (~28.6 MB)
    o.Limits.MaxConcurrentConnections = 10_000;                   // default: unlimited
});
builder.Services.Configure&lt;HostOptions&gt;(o =&gt; o.ShutdownTimeout = TimeSpan.FromSeconds(25)); // default 30 s (.NET 8+)</pre>
<p>ה-keep-alive של 130 s כבר ארוך מ-60 השניות של ALB, ולכן ה-ALB הוא זה שסוגר חיבורים שקטים, ואתה נמנע משגיאות ה-502 שמוכרות מ-Node. שתי מגבלות הן נדיבות: גודל ה-body, ומספר החיבורים, שאינו מוגבל. הורד אותן אם השירות שלך חשוף.</p>
<p><strong>בתוך containers</strong> אין הרבה מה לתקן. ה-images הרשמיים של .NET 8 ומעלה מאזינים על port <strong>8080</strong> (<code>ASPNETCORE_HTTP_PORTS</code>) וכוללים משתמש בשם <code>app</code> שאינו root. ה-garbage collector מכבד את ה-limit של ה-cgroup, וכברירת מחדל מגביל את ה-heap ל-75% ממנו (<code>DOTNET_GCHeapHardLimitPercent</code>). מצב Server GC יוצר heap לכל CPU, וזה בסדר מ-2 CPU ומעלה, ו-.NET 9 ומעלה מפעיל DATAS, שמצמצם זיכרון ב-Pod-ים קטנים.</p>
<p>אז למה שירות ה-.NET שלנו ענה לאט כשה-CPU לא עובד? הסיבה הסבירה היא <strong>הרעבה של ה-thread pool</strong>. קוד שקורא ל-<code>.Result</code> או ל-<code>.Wait()</code> על פעולת async מחזיק thread של ה-pool בלי לעשות כלום. ה-pool מוסיף רק בערך 1-2 threads בשנייה, ולכן burst של בקשות מחכה שניות. בדוק עם <code>dotnet-counters monitor System.Runtime</code>, והסתכל על <em>ThreadPool Queue Length</em>. התיקון הוא להשתמש ב-<code>await</code> לכל אורך הדרך.</p>
<p>ה-<strong>startup</strong> לוקח בערך 0.3-1 s עם ה-JIT. Native AOT (מגרסה .NET 8) מוריד minimal API לבערך 50 ms ונותן image קטן יותר. המחיר הוא trimming: ספריות שנשענות על reflection בזמן ריצה לא יעבדו.</p>
<p>ב-.NET יש מגבלות שמגינות עליך, ולפעמים תרצה להוריד אותן. Go עושה את ההפך, ומתחיל בלי מגבלות בכלל.</p>`
      }
    },
    {
      h: { en: "Go: zero means \"wait forever\" (and a word on Rust)", he: "Go: אפס אומר \"לחכות לנצח\" (וגם כמה מילים על Rust)" },
      body: {
        en: `<p>In Go, a field that you don't set has the value zero, and for the timeouts of the HTTP server zero means <strong>"no timeout"</strong>. <code>http.ListenAndServe(":8080", mux)</code>, the line in every tutorial, builds a server with no read, write or idle timeout.</p>
<p>A client that sends one byte of a header every 10 s can then hold a goroutine and a file descriptor forever. This attack is called Slowloris, and the scanner gosec reports it as G112. The client side has the same problem: <code>http.DefaultClient</code> has <code>Timeout: 0</code>, so a dependency that hangs also hangs your handler.</p>
<p>That accounts for the service with thousands of quiet connections. The fix is to build the server yourself. The first half of the code sets the timeouts, and the second half shuts the server down in order when SIGTERM arrives:</p>
<pre>srv := &amp;http.Server{
    Addr:              ":8080",
    Handler:           http.TimeoutHandler(mux, 10*time.Second, "timeout"), // per-request budget -&gt; 503
    ReadHeaderTimeout: 5 * time.Second,    // Slowloris guard
    ReadTimeout:       15 * time.Second,   // whole request incl. body
    WriteTimeout:      20 * time.Second,   // from end of headers to end of response
    IdleTimeout:       75 * time.Second,   // keep-alive; &gt; ALB 60 s (0 = falls back to ReadTimeout)
    MaxHeaderBytes:    1 &lt;&lt; 20,            // default 1 MB
}
go func() {
    if err := srv.ListenAndServe(); err != nil &amp;&amp; err != http.ErrServerClosed { log.Fatal(err) }
}()

ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
defer stop()
&lt;-ctx.Done()                                      // SIGTERM from kubelet
ready.Store(false)                                // /readyz -&gt; 503
time.Sleep(5 * time.Second)                       // let endpoints update
shutCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
defer cancel()
srv.Shutdown(shutCtx)                             // stop listening, close idle conns, wait for active
db.Close()

client := &amp;http.Client{Timeout: 3 * time.Second}  // never use http.DefaultClient for outbound calls</pre>
<p>Each timeout covers a different part: the headers, the whole request, the response, and the quiet time between requests. The shutdown follows the usual order: fail readiness, wait for the load balancer to notice, finish the active requests, and close the database.</p>
<p><strong>In containers</strong>, check two more things. Go 1.25+ sets <code>GOMAXPROCS</code> (how many threads run Go code at once) from the CPU limit of the cgroup. In older versions, import <code>go.uber.org/automaxprocs</code>, or a 2-CPU Pod on a 64-core node will run as if it had 64 CPUs, and will be throttled. Also set <code>GOMEMLIMIT</code> to ~90% of the memory limit, so that the garbage collector works harder before the OOM killer arrives.</p>
<p><strong>Do you need a framework?</strong> Since 1.22 many teams use plain <code>net/http</code>, with Chi for middleware. Gin, which has the largest community, and Echo add binding and validation of the input. None of them sets the server timeouts for you.</p>
<p><strong>Rust with Axum</strong> needs similar care. Add <code>tower_http::timeout::TimeoutLayer</code> and a layer that limits the body (Axum's default is 2 MB), call <code>.with_graceful_shutdown(...)</code>, and wrap blocking work in <code>tokio::task::spawn_blocking</code>. You get 5-10 MB of idle memory and no GC pauses, and you pay in hiring and compile times.</p>
<p>All four stacks can be made safe with a few lines. So how do you choose one for a new service?</p>`,
        he: `<p>ב-Go, שדה שלא הגדרת מקבל את הערך אפס, וב-timeouts של שרת ה-HTTP אפס אומר <strong>"בלי timeout"</strong>. הקריאה <code>http.ListenAndServe(":8080", mux)</code>, השורה שמופיעה בכל מדריך, בונה שרת בלי read, write או idle timeout.</p>
<p>לקוח ששולח byte אחד של header כל 10 s יכול להחזיק כך goroutine ו-file descriptor לנצח. להתקפה הזאת קוראים Slowloris, והסורק gosec מדווח עליה בתור G112. בצד הלקוח יש אותה בעיה: ל-<code>http.DefaultClient</code> יש <code>Timeout: 0</code>, ולכן dependency שנתקע תוקע גם את ה-handler שלך.</p>
<p>זה ההסבר לשירות עם אלפי החיבורים השקטים. התיקון הוא לבנות את השרת בעצמך. החצי הראשון של הקוד מגדיר את ה-timeouts, והחצי השני מכבה את השרת בצורה מסודרת כשמגיע SIGTERM:</p>
<pre>srv := &amp;http.Server{
    Addr:              ":8080",
    Handler:           http.TimeoutHandler(mux, 10*time.Second, "timeout"), // per-request budget -&gt; 503
    ReadHeaderTimeout: 5 * time.Second,    // Slowloris guard
    ReadTimeout:       15 * time.Second,   // whole request incl. body
    WriteTimeout:      20 * time.Second,   // from end of headers to end of response
    IdleTimeout:       75 * time.Second,   // keep-alive; &gt; ALB 60 s (0 = falls back to ReadTimeout)
    MaxHeaderBytes:    1 &lt;&lt; 20,            // default 1 MB
}
go func() {
    if err := srv.ListenAndServe(); err != nil &amp;&amp; err != http.ErrServerClosed { log.Fatal(err) }
}()

ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
defer stop()
&lt;-ctx.Done()                                      // SIGTERM from kubelet
ready.Store(false)                                // /readyz -&gt; 503
time.Sleep(5 * time.Second)                       // let endpoints update
shutCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
defer cancel()
srv.Shutdown(shutCtx)                             // stop listening, close idle conns, wait for active
db.Close()

client := &amp;http.Client{Timeout: 3 * time.Second}  // never use http.DefaultClient for outbound calls</pre>
<p>כל timeout מכסה חלק אחר: ה-headers, הבקשה כולה, התשובה, והזמן השקט בין הבקשות. הכיבוי הולך לפי הסדר הרגיל: להכשיל את ה-readiness, לחכות שה-load balancer ישים לב, לסיים את הבקשות הפעילות, ולסגור את הדאטהבייס.</p>
<p><strong>בתוך containers</strong> בדוק עוד שני דברים. Go 1.25 ומעלה קובע את <code>GOMAXPROCS</code> (כמה threads מריצים קוד Go בו-זמנית) לפי ה-CPU limit של ה-cgroup. בגרסאות ישנות יותר עשה import ל-<code>go.uber.org/automaxprocs</code>, אחרת Pod של 2 CPU על node של 64 ליבות ירוץ כאילו יש לו 64 CPU, ויקבל throttling. הגדר גם את <code>GOMEMLIMIT</code> לבערך 90% מה-memory limit, כדי שה-garbage collector יעבוד קשה יותר לפני שה-OOM killer מגיע.</p>
<p><strong>האם צריך framework?</strong> מגרסה 1.22 הרבה צוותים משתמשים ב-<code>net/http</code> נקי, עם Chi בשביל middleware. Gin, עם הקהילה הגדולה ביותר, ו-Echo מוסיפים binding ו-validation לקלט. אף אחד מהם לא מגדיר בשבילך את ה-timeouts של השרת.</p>
<p>גם <strong>Rust עם Axum</strong> דורש תשומת לב דומה. הוסף <code>tower_http::timeout::TimeoutLayer</code> ו-layer שמגביל את ה-body (ברירת המחדל של Axum היא 2 MB), קרא ל-<code>.with_graceful_shutdown(...)</code>, ועטוף עבודה חוסמת ב-<code>tokio::task::spawn_blocking</code>. תקבל 5-10 MB של זיכרון במנוחה ובלי GC pauses, ותשלם בגיוס ובזמני קומפילציה.</p>
<p>את כל ארבעת ה-stacks אפשר לייצב עם כמה שורות. אז איך בוחרים אחד לשירות חדש?</p>`
      }
    },
    {
      h: { en: "Choosing a stack for the next service", he: "בוחרים stack לשירות הבא" },
      body: {
        en: `<p>Peak speed is rarely what decides. Startup time, memory and the people you can hire usually matter more. Find the rows that are important for your service, and read across:</p>
<table>
<tr><th></th><th>Spring Boot (JIT)</th><th>Spring native</th><th>ASP.NET Core</th><th>Go</th><th>Rust (Axum)</th></tr>
<tr><td>Startup</td><td>3-8 s + warm-up</td><td>50-100 ms</td><td>0.3-1 s (AOT ~50 ms)</td><td>~10-50 ms</td><td>~5-20 ms</td></tr>
<tr><td>Idle RSS</td><td>250-500 MB</td><td>50-100 MB</td><td>60-150 MB</td><td>10-30 MB</td><td>5-15 MB</td></tr>
<tr><td>Throughput profile</td><td>Excellent once warm</td><td>Good, lower peak than JIT</td><td>Excellent (top of TechEmpower)</td><td>Very good, flat latency</td><td>Best, no GC pauses</td></tr>
<tr><td>Key container setting</td><td>MaxRAMPercentage=75</td><td>-Xmx explicit</td><td>Defaults OK (75% heap)</td><td>Timeouts, GOMEMLIMIT</td><td>Timeout + body layers</td></tr>
<tr><td>Ecosystem / hiring</td><td>Huge, enterprise</td><td>Same, fewer compatible libs</td><td>Large, Microsoft shops</td><td>Large in infra/cloud</td><td>Smaller, senior-heavy</td></tr>
<tr><td>Fits</td><td>Big domains, long-lived services</td><td>Serverless, scale-to-zero</td><td>Enterprise, Azure, Windows heritage</td><td>Infra, proxies, high fan-out APIs</td><td>Hot paths, proxies, edge</td></tr>
</table>
<p>If the service lives for months under steady traffic, all the columns work, and the language that your team knows wins. If Pods come and go all day, look at the first row again:</p>
<blockquote>💡 Real world: autoscaling cares about startup. A Spring Boot Pod that needs 40 s to become ready (boot + warm caches) means HPA reacts to a spike almost a minute late — teams either over-provision, add a CDS/AOT cache, or move bursty endpoints to Go. For steady, heavy traffic, warmed-up JVMs are as fast as anything.</blockquote>
<p>Back to your on-call shift. The Java Pod was collecting garbage because its heap was 1 GiB out of 4. The Go service had no timeouts, so the quiet connections stayed forever. The .NET service had threads that were waiting on <code>.Result</code>. Three languages, and in all three the cause was one default or one habit.</p>
<p>Remember one more thing that is common to all of them: the database pool is the real limit, however many threads or goroutines you have. To see the same subject from Node's side, read <a href="#/lesson/node-web-frameworks">Express vs Fastify vs NestJS</a>. The list that applies to every stack is in <a href="#/lesson/web-service-production-checklist">the web service checklist</a>.</p>`,
        he: `<p>מהירות השיא כמעט אף פעם לא מכריעה. זמן ה-startup, הזיכרון והאנשים שאפשר לגייס חשובים בדרך כלל יותר. מצא את השורות שחשובות לשירות שלך, וקרא לרוחב:</p>
<table>
<tr><th></th><th>Spring Boot (JIT)</th><th>Spring native</th><th>ASP.NET Core</th><th>Go</th><th>Rust (Axum)</th></tr>
<tr><td>Startup</td><td>3-8 s + warm-up</td><td>50-100 ms</td><td>0.3-1 s (AOT בערך 50 ms)</td><td>בערך 10-50 ms</td><td>בערך 5-20 ms</td></tr>
<tr><td>Idle RSS</td><td>250-500 MB</td><td>50-100 MB</td><td>60-150 MB</td><td>10-30 MB</td><td>5-15 MB</td></tr>
<tr><td>פרופיל throughput</td><td>מצוין אחרי חימום</td><td>טוב, peak נמוך יותר מ-JIT</td><td>מצוין (בראש TechEmpower)</td><td>טוב מאוד, latency יציב</td><td>הכי טוב, בלי GC pauses</td></tr>
<tr><td>הגדרת container מרכזית</td><td>MaxRAMPercentage=75</td><td>-Xmx מפורש</td><td>ברירות המחדל בסדר (heap של 75%)</td><td>Timeouts, GOMEMLIMIT</td><td>layers של timeout ו-body</td></tr>
<tr><td>Ecosystem / גיוס</td><td>ענק, enterprise</td><td>אותו דבר, פחות ספריות תואמות</td><td>גדול, ארגוני Microsoft</td><td>גדול בעולם ה-infra/cloud</td><td>קטן יותר, בעיקר seniors</td></tr>
<tr><td>מתאים ל-</td><td>domains גדולים, שירותים ארוכי חיים</td><td>Serverless, scale-to-zero</td><td>Enterprise, Azure, מורשת Windows</td><td>Infra, proxies, APIs עם fan-out גבוה</td><td>Hot paths, proxies, edge</td></tr>
</table>
<p>אם השירות חי חודשים תחת תעבורה יציבה, כל העמודות מתאימות, והשפה שהצוות שלך מכיר מנצחת. אם Pod-ים עולים ויורדים כל היום, חזור לשורה הראשונה:</p>
<blockquote>💡 Real world: ל-autoscaling אכפת מ-startup. Pod של Spring Boot שצריך 40 s כדי להיות ready (boot + חימום caches) אומר שה-HPA מגיב ל-spike באיחור של כמעט דקה — צוותים או עושים over-provisioning, או מוסיפים CDS/AOT cache, או מעבירים endpoints עם bursts ל-Go. בתעבורה יציבה וכבדה, JVM מחומם מהיר כמו כל דבר אחר.</blockquote>
<p>נחזור למשמרת ה-on-call שלך. ה-Pod של Java אסף זבל בלי הפסקה כי ה-heap שלו היה 1 GiB מתוך 4. לשירות ב-Go לא היו timeouts, ולכן החיבורים השקטים נשארו לנצח. בשירות ה-.NET היו threads שחיכו על <code>.Result</code>. שלוש שפות, ובכולן הסיבה הייתה ברירת מחדל אחת או הרגל אחד.</p>
<p>זכור עוד דבר שמשותף לכולם: ה-pool של הדאטהבייס הוא הגבול האמיתי, לא משנה כמה threads או goroutines יש לך. כדי לראות את אותו נושא מהצד של Node, קרא את <a href="#/lesson/node-web-frameworks">השיעור על Express, Fastify ו-NestJS</a>. הרשימה שמתאימה לכל stack נמצאת ב-<a href="#/lesson/web-service-production-checklist">checklist לשירותי web</a>.</p>`
      }
    }
  ],
  diagram: "requests --> [Tomcat 200 threads | virtual threads | Kestrel pool | goroutines | tokio tasks]\n                                   \\        all of them        /\n                                    v                        v\n                          HikariCP / DB pool  (default 10 connections)\n                                    v\n                          Postgres max_connections (default 100)\n   => total concurrency to the DB = Pods x pool size, NOT thread count",
  handsOn: [
    { cmd: "docker run --rm -m 2g eclipse-temurin:21 java -XX:+PrintFlagsFinal -version | grep -E 'MaxHeapSize|MaxRAMPercentage|UseSerialGC|UseG1GC'", what: { en: "See the JVM pick a 512 MB heap (25%) in a 2 GiB container, and which GC it chose.", he: "לראות את ה-JVM בוחר heap של 512 MB (25%) ב-container של 2 GiB, ואיזה GC הוא בחר." } },
    { cmd: "curl -s localhost:8081/actuator/health/readiness && curl -s localhost:8081/actuator/prometheus | grep hikaricp_connections", what: { en: "Check Spring readiness and live HikariCP pool metrics (active, idle, pending).", he: "לבדוק את ה-readiness של Spring ואת ה-metrics החיים של ה-pool של HikariCP (active, idle, pending)." } },
    { cmd: "dotnet-counters monitor --process-id 1 System.Runtime", what: { en: "Watch .NET thread-pool queue length, GC heap size and exception rate live inside the container.", he: "לראות בזמן אמת את אורך התור של ה-thread pool, גודל ה-heap של ה-GC וקצב ה-exceptions בתוך ה-container." } },
    { cmd: "gosec -include=G112,G107 ./...", what: { en: "Find Go servers without ReadHeaderTimeout (Slowloris) and risky outbound HTTP calls.", he: "למצוא שרתי Go בלי ReadHeaderTimeout (Slowloris) וקריאות HTTP יוצאות מסוכנות." } }
  ],
  mnemonic: {
    en: "\"JVM: 75 not 25. Go: zero means forever. .NET: never .Result. Everyone: the pool is the real limit.\"",
    he: "\"JVM: 75 ולא 25. Go: אפס זה לנצח. .NET: אף פעם לא .Result. כולם: ה-pool הוא הגבול האמיתי.\""
  },
  pitfalls: [
    { en: "Running the JVM with default MaxRAMPercentage (25%) — a 4 GiB Pod uses a 1 GiB heap, GC thrashes while 3 GiB sit idle.", he: "להריץ JVM עם MaxRAMPercentage דיפולטי (25%) — Pod של 4 GiB משתמש ב-heap של 1 GiB, וה-GC עובד בלי הפסקה בזמן ש-3 GiB לא בשימוש." },
    { en: "Go http.ListenAndServe / http.DefaultClient in production — zero timeouts mean Slowloris exposure and handlers stuck forever on a hung dependency.", he: "http.ListenAndServe או http.DefaultClient של Go ב-production — timeouts של אפס אומרים חשיפה ל-Slowloris ו-handlers שתקועים לנצח על dependency שנתקע." },
    { en: "Turning on virtual threads and expecting 10× throughput — the DB pool (10) is now the bottleneck and requests wait 30 s for a connection.", he: "להדליק virtual threads ולצפות לפי 10 ב-throughput — ה-pool של ה-DB (10) הופך לצוואר הבקבוק, ובקשות מחכות 30 s לחיבור." },
    { en: "Sync-over-async in .NET (.Result, .Wait()) — thread-pool starvation: seconds of latency at low CPU under bursts.", he: "sync-over-async ב-.NET (.Result, .Wait()) — הרעבה של ה-thread pool: שניות של latency עם CPU נמוך בזמן bursts." }
  ],
  interview: [
    { q: { en: "You enabled virtual threads in Spring Boot and p99 got worse. Why?", he: "הפעלת virtual threads ב-Spring Boot וה-p99 נהיה גרוע יותר. למה?" },
      a: { en: "The 200-thread Tomcat limit used to act as natural back-pressure. With virtual threads thousands of requests run concurrently and all contend for the 10-connection HikariCP pool, so they queue on getConnection (hikaricp_connections_pending spikes) and some hit connection-timeout. Fix: keep the pool sized to what the DB can handle, add a semaphore/bulkhead or rate limit, set a short connection-timeout to fail fast, and check for pinning (synchronized on JDK < 24).", he: "המגבלה של 200 threads ב-Tomcat שימשה בעבר כ-back-pressure טבעי. עם virtual threads אלפי בקשות רצות במקביל וכולן מתחרות על pool של 10 חיבורים ב-HikariCP, אז הן נעמדות בתור על getConnection (hikaricp_connections_pending קופץ) וחלקן מגיעות ל-connection-timeout. התיקון: לשמור את ה-pool בגודל שה-DB מסוגל לו, להוסיף semaphore/bulkhead או rate limit, connection-timeout קצר כדי להיכשל מהר, ולבדוק pinning (synchronized ב-JDK מתחת ל-24)." } },
    { q: { en: "What timeouts would you set on a Go http.Server behind an ALB, and why?", he: "אילו timeouts תגדיר ל-http.Server של Go מאחורי ALB, ולמה?" },
      a: { en: "ReadHeaderTimeout ~5 s (Slowloris), ReadTimeout and WriteTimeout sized to the largest legitimate request/response (e.g. 15/20 s), a per-request budget via http.TimeoutHandler or context deadlines below the ALB's 60 s, and IdleTimeout above the ALB's 60 s idle timeout (e.g. 75 s) so the ALB closes idle connections first. Plus outbound http.Client timeouts and graceful Shutdown on SIGTERM.", he: "ReadHeaderTimeout של בערך 5 s (Slowloris), ReadTimeout ו-WriteTimeout לפי הבקשה/התשובה הלגיטימית הגדולה ביותר (למשל 15/20 s), תקציב לכל בקשה עם http.TimeoutHandler או context deadlines מתחת ל-60 s של ה-ALB, ו-IdleTimeout מעל ה-idle timeout של ה-ALB (60 s), למשל 75 s, כדי שה-ALB יסגור חיבורים idle ראשון. ובנוסף timeouts ל-http.Client היוצא ו-Shutdown מסודר על SIGTERM." } }
  ],
  quiz: [
    { q: { en: "A JVM in a 2 GiB container with no heap flags gets roughly what max heap?", he: "JVM ב-container של 2 GiB בלי דגלי heap מקבל בערך איזה heap מקסימלי?" },
      options: [
        { en: "2 GiB", he: "2 GiB" },
        { en: "1.5 GiB", he: "1.5 GiB" },
        { en: "512 MB (25%)", he: "512 MB (25%)" },
        { en: "The host's total RAM / 4", he: "רבע מה-RAM של המכונה" }
      ], answer: 2,
      explain: { en: "Container-aware JVMs read the cgroup limit, but MaxRAMPercentage defaults to 25%. Set -XX:MaxRAMPercentage=75 for services.", he: "JVMs שמודעים ל-containers קוראים את ה-limit של ה-cgroup, אבל MaxRAMPercentage הוא 25% כברירת מחדל. לשירותים מגדירים <code>-XX:MaxRAMPercentage=75</code>." } },
    { q: { en: "What timeouts does http.ListenAndServe(\":8080\", mux) configure in Go?", he: "אילו timeouts http.ListenAndServe(\":8080\", mux) מגדיר ב-Go?" },
      options: [
        { en: "30 s read, 30 s write", he: "30 s ל-read, 30 s ל-write" },
        { en: "None — all zero, meaning no timeout", he: "אף אחד — כולם אפס, כלומר בלי timeout" },
        { en: "Only a 5 s ReadHeaderTimeout", he: "רק ReadHeaderTimeout של 5 s" },
        { en: "Whatever GOMAXPROCS is", he: "מה שה-GOMAXPROCS קובע" }
      ], answer: 1,
      explain: { en: "Zero values mean unlimited. Build an explicit http.Server with ReadHeaderTimeout, ReadTimeout, WriteTimeout and IdleTimeout.", he: "ערכי אפס אומרים בלי הגבלה. בונים http.Server מפורש עם ReadHeaderTimeout, ReadTimeout, WriteTimeout ו-IdleTimeout." } },
    { q: { en: "Spring Boot uses HikariCP's defaults. How many DB connections can one Pod use, regardless of thread count?", he: "Spring Boot משתמש בברירות המחדל של HikariCP. כמה חיבורי DB Pod אחד יכול להשתמש בהם, בלי קשר למספר ה-threads?" },
      options: [
        { en: "200, matching Tomcat threads", he: "200, כמו ה-threads של Tomcat" },
        { en: "10", he: "10" },
        { en: "100, matching Postgres max_connections", he: "100, כמו max_connections של Postgres" },
        { en: "Unlimited", he: "ללא הגבלה" }
      ], answer: 1,
      explain: { en: "maximumPoolSize defaults to 10. 20 Pods × 10 = 200 connections — already twice Postgres' default max_connections (100), so plan pool size × replicas (or use PgBouncer / RDS Proxy).", he: "maximumPoolSize הוא 10 כברירת מחדל. 20 Pod-ים × 10 = 200 חיבורים — כבר פי שניים מה-max_connections הדיפולטי של Postgres (100), אז מתכננים גודל pool × replicas (או משתמשים ב-PgBouncer או ב-RDS Proxy)." } },
    { q: { en: "Which Kestrel default protects you from the keep-alive 502 race behind an ALB (60 s idle)?", he: "איזו ברירת מחדל של Kestrel מגינה עליך ממרוץ ה-keep-alive שמייצר 502 מאחורי ALB (idle של 60 s)?" },
      options: [
        { en: "MaxRequestBodySize = 30 MB", he: "MaxRequestBodySize = 30 MB" },
        { en: "KeepAliveTimeout = 130 s, longer than the ALB idle timeout", he: "KeepAliveTimeout = 130 s, ארוך מה-idle timeout של ה-ALB" },
        { en: "RequestHeadersTimeout = 30 s", he: "RequestHeadersTimeout = 30 s" },
        { en: "MaxConcurrentConnections = unlimited", he: "MaxConcurrentConnections = ללא הגבלה" }
      ], answer: 1,
      explain: { en: "The server must keep idle connections longer than the LB so the LB always closes first. Kestrel's 130 s does; Node's 5 s and uvicorn's 5 s don't.", he: "השרת צריך להחזיק חיבורים idle יותר זמן מה-LB, כדי שה-LB תמיד יסגור ראשון. ה-130 s של Kestrel עושים את זה; ה-5 s של Node ושל uvicorn לא." } }
  ],
  related: ["pr-platforms", "pr-concurrency-parallelism", "pr-garbage-collection", "k8s-resources", "k8s-probes", "db-operations", "node-web-frameworks"]
});

INFRA.glossary.push(
  { term: "Spring Boot Actuator", track: "architecture", def: { en: "Spring Boot's production endpoints: /actuator/health with liveness and readiness groups for Kubernetes probes, /actuator/prometheus metrics via Micrometer, info and more; only health is exposed over HTTP by default.", he: "ה-endpoints של Spring Boot ל-production: /actuator/health עם קבוצות liveness ו-readiness ל-probes של Kubernetes, metrics ב-/actuator/prometheus דרך Micrometer, info ועוד; כברירת מחדל רק health חשוף ב-HTTP." }, lesson: "jvm-dotnet-go-web" },
  { term: "HikariCP", track: "architecture", def: { en: "The default JDBC connection pool in Spring Boot: maximumPoolSize 10 and connectionTimeout 30 s by default; the pool, not the thread count, caps how many queries a Pod runs at once.", he: "ה-connection pool הדיפולטי של JDBC ב-Spring Boot: maximumPoolSize של 10 ו-connectionTimeout של 30 s כברירת מחדל; ה-pool, ולא מספר ה-threads, קובע כמה שאילתות Pod מריץ במקביל." }, lesson: "jvm-dotnet-go-web" },
  { term: "Kestrel", track: "architecture", def: { en: "ASP.NET Core's built-in cross-platform web server; defaults include KeepAliveTimeout 130 s, RequestHeadersTimeout 30 s and MaxRequestBodySize ~30 MB, tuned via KestrelServerOptions.Limits.", he: "שרת ה-web המובנה וחוצה-הפלטפורמות של ASP.NET Core; ברירות המחדל כוללות KeepAliveTimeout של 130 s, RequestHeadersTimeout של 30 s ו-MaxRequestBodySize של בערך 30 MB, ומכווננים אותן דרך KestrelServerOptions.Limits." }, lesson: "jvm-dotnet-go-web" }
);

INFRA.lessons.push({
  id: "web-service-production-checklist",
  track: "architecture",
  order: 73,
  icon: "✅",
  level: 2,
  minutes: 18,
  title: { en: "Any Framework, Production-Ready: The Web Service Checklist", he: "כל framework, מוכן ל-production: ה-checklist לשירות web" },
  tldr: {
    en: "Production-readiness is framework-agnostic: health and readiness, graceful draining, nested timeouts, bounded pools, structured logs with request IDs, OpenTelemetry, env config, limits and safe errors, migrations as a deploy step, a lean image — and a load test before launch.",
    he: "מוכנות ל-production לא תלויה ב-framework: health ו-readiness, draining מסודר, timeouts מקוננים, pools מוגבלים, לוגים מובנים עם request IDs, OpenTelemetry, קונפיגורציה מ-env, מגבלות ושגיאות בטוחות, migrations כשלב ב-deploy, image רזה — ו-load test לפני ההשקה."
  },
  intro: {
    en: `<p>The service is finished, the demo went well, and somebody asks: "Is it ready for production?" You look at the code and it works. But does it finish open requests when a Pod is replaced? What happens when the payment API stops answering? Can you find one customer's request in the logs?</p>
<p>None of these questions depends on the language or the framework, and the answers are nearly always the same. In this lesson we go through them in five groups, in the order in which they tend to cause trouble: stopping cleanly, timeouts and pools, observability, configuration and limits, and finally the release itself. By the end you'll have a checklist that you can run on any web service, and you'll know what failure each item prevents.</p>`,
    he: `<p>השירות גמור, הדמו עבר טוב, ומישהו שואל: "הוא מוכן ל-production?" אתה מסתכל על הקוד, והוא עובד. אבל האם הוא מסיים בקשות פתוחות כש-Pod מוחלף? מה קורה כש-API התשלומים מפסיק לענות? האם אפשר למצוא בלוגים בקשה של לקוח אחד?</p>
<p>אף אחת מהשאלות האלה לא תלויה בשפה או ב-framework, והתשובות כמעט תמיד זהות. בשיעור הזה נעבור עליהן בחמש קבוצות, לפי הסדר שבו הן נוטות לעשות צרות: עצירה מסודרת, timeouts ו-pools, יכולת לראות מה קורה, קונפיגורציה ומגבלות, ולבסוף השחרור עצמו. בסוף יהיה לך checklist שאפשר להריץ על כל שירות web, ותדע איזו תקלה כל סעיף מונע.</p>`
  },
  analogy: {
    en: "A pre-flight checklist: a Boeing and a Cessna fly differently, but every pilot checks fuel, flaps, instruments and doors before takeoff — not because they're bad pilots, but because the one item they skip is the one that crashes the plane. Frameworks are the aircraft models; this list is the pre-flight.",
    he: "checklist לפני טיסה: בואינג וססנה טסים אחרת, אבל כל טייס בודק דלק, מדפים, מכשירים ודלתות לפני ההמראה — לא כי הוא טייס גרוע, אלא כי הסעיף האחד שהוא מדלג עליו הוא זה שמפיל את המטוס. ה-frameworks הם דגמי המטוסים; הרשימה הזו היא הבדיקה לפני הטיסה."
  },
  sections: [
    {
      h: { en: "1. Can it start and stop without losing requests?", he: "1. האם הוא עולה ונעצר בלי לאבד בקשות?" },
      body: {
        en: `<p>Kubernetes asks your service two questions all the time, and they are easy to confuse. <strong>Liveness</strong> (<code>/healthz</code>) asks "can this process answer at all?". If not, the container is restarted, so the check must not depend on anything outside. <strong>Readiness</strong> (<code>/readyz</code>) asks "should I get traffic now?". It may check the database, with a timeout of 1 s, and it returns 503 while the service is starting or stopping. A slow starter such as a JVM also gets a <strong>startup probe</strong>, which holds back the other two until the boot is over.</p>
<p>The second half is stopping. In every deploy each old Pod receives SIGTERM, and a clean stop, called <strong>draining</strong>, has a fixed order:</p>
<ol>
<li>Fail readiness, and wait ~5-10 s until the endpoints and the load balancer are updated.</li>
<li>Stop accepting connections, and finish the requests in progress.</li>
<li>Close the pools and exit, before <code>terminationGracePeriodSeconds</code> (30 s) ends and the process is killed.</li>
</ol>
<p>The signal must reach your process, so write <code>CMD</code> in exec form. That makes your process number 1 in the container. Most frameworks do part of the work for you. Find yours, and see what you still have to write:</p>
<table>
<tr><th>Framework</th><th>Health</th><th>Graceful shutdown</th></tr>
<tr><td>Spring Boot</td><td>Actuator <code>/actuator/health/{liveness,readiness}</code></td><td><code>server.shutdown=graceful</code> (default 3.4+), <code>timeout-per-shutdown-phase</code></td></tr>
<tr><td>ASP.NET Core</td><td><code>AddHealthChecks()</code> + tags</td><td>Built in; <code>HostOptions.ShutdownTimeout</code> (30 s)</td></tr>
<tr><td>Express / Hono</td><td>Hand-written route</td><td><code>server.close()</code> + <code>closeIdleConnections()</code></td></tr>
<tr><td>Fastify / NestJS</td><td>route / <code>@nestjs/terminus</code></td><td><code>app.close()</code> / <code>enableShutdownHooks()</code></td></tr>
<tr><td>gunicorn / uvicorn</td><td>Hand-written route</td><td><code>--graceful-timeout</code> / <code>--timeout-graceful-shutdown</code></td></tr>
<tr><td>Go</td><td>Hand-written handler</td><td><code>srv.Shutdown(ctx)</code></td></tr>
</table>
<p>The Kubernetes side has to agree with the code. Look at the short sleep before the stop, and at the difference between the two probes:</p>
<pre># Kubernetes side
lifecycle:
  preStop: { sleep: { seconds: 5 } }     # k8s 1.30+ native sleep; older: exec ["sleep","5"]
terminationGracePeriodSeconds: 30        # must exceed preStop + app drain time
readinessProbe: { httpGet: { path: /readyz, port: 8080 }, periodSeconds: 5, failureThreshold: 2 }
livenessProbe:  { httpGet: { path: /healthz, port: 8080 }, periodSeconds: 10, failureThreshold: 3, timeoutSeconds: 2 }</pre>
<p>The sleep gives the load balancer time to stop sending requests. The 30 seconds must cover the sleep and the drain together. Now the service comes and goes quietly, but what if a request gets stuck in the middle?</p>`,
        he: `<p>Kubernetes שואל את השירות שלך שתי שאלות כל הזמן, וקל להתבלבל ביניהן. <strong>Liveness</strong> (<code>/healthz</code>) שואל "האם ה-process בכלל מסוגל לענות?". אם לא, ה-container מאותחל, ולכן אסור שהבדיקה תהיה תלויה במשהו חיצוני. <strong>Readiness</strong> (<code>/readyz</code>) שואל "האם לשלוח לי תעבורה עכשיו?". הוא יכול לבדוק את הדאטהבייס, עם timeout של שנייה, ומחזיר 503 בזמן שהשירות עולה או נעצר. אפליקציה שעולה לאט, כמו JVM, מקבלת גם <strong>startup probe</strong>, שמעכב את שתי הבדיקות האחרות עד שהעלייה מסתיימת.</p>
<p>החצי השני הוא העצירה. בכל deploy כל Pod ישן מקבל SIGTERM, ולעצירה מסודרת, שנקראת <strong>draining</strong>, יש סדר קבוע:</p>
<ol>
<li>להכשיל את ה-readiness, ולחכות בערך 5-10 s עד שה-endpoints וה-load balancer יתעדכנו.</li>
<li>להפסיק לקבל חיבורים, ולסיים את הבקשות שבטיפול.</li>
<li>לסגור את ה-pools ולצאת, לפני שנגמר הזמן של <code>terminationGracePeriodSeconds</code> (30 s) וה-process נהרג.</li>
</ol>
<p>ה-signal חייב להגיע ל-process שלך, אז כתוב את ה-<code>CMD</code> ב-exec form. כך ה-process שלך הוא מספר 1 ב-container. רוב ה-frameworks עושים חלק מהעבודה בשבילך. מצא את שלך, ובדוק מה עדיין צריך לכתוב:</p>
<table>
<tr><th>Framework</th><th>Health</th><th>Graceful shutdown</th></tr>
<tr><td>Spring Boot</td><td>Actuator <code>/actuator/health/{liveness,readiness}</code></td><td><code>server.shutdown=graceful</code> (ברירת מחדל מ-3.4), <code>timeout-per-shutdown-phase</code></td></tr>
<tr><td>ASP.NET Core</td><td><code>AddHealthChecks()</code> עם tags</td><td>מובנה; <code>HostOptions.ShutdownTimeout</code> (30 s)</td></tr>
<tr><td>Express / Hono</td><td>route שכותבים לבד</td><td><code>server.close()</code> + <code>closeIdleConnections()</code></td></tr>
<tr><td>Fastify / NestJS</td><td>route או <code>@nestjs/terminus</code></td><td><code>app.close()</code> או <code>enableShutdownHooks()</code></td></tr>
<tr><td>gunicorn / uvicorn</td><td>route שכותבים לבד</td><td><code>--graceful-timeout</code> או <code>--timeout-graceful-shutdown</code></td></tr>
<tr><td>Go</td><td>handler שכותבים לבד</td><td><code>srv.Shutdown(ctx)</code></td></tr>
</table>
<p>הצד של Kubernetes צריך להתאים לקוד. הסתכל על ה-sleep הקצר לפני העצירה, ועל ההבדל בין שני ה-probes:</p>
<pre># Kubernetes side
lifecycle:
  preStop: { sleep: { seconds: 5 } }     # k8s 1.30+ native sleep; older: exec ["sleep","5"]
terminationGracePeriodSeconds: 30        # must exceed preStop + app drain time
readinessProbe: { httpGet: { path: /readyz, port: 8080 }, periodSeconds: 5, failureThreshold: 2 }
livenessProbe:  { httpGet: { path: /healthz, port: 8080 }, periodSeconds: 10, failureThreshold: 3, timeoutSeconds: 2 }</pre>
<p>ה-sleep נותן ל-load balancer זמן להפסיק לשלוח בקשות. 30 השניות חייבות להספיק ל-sleep ול-drain ביחד. עכשיו השירות עולה ויורד בשקט, אבל מה אם בקשה נתקעת באמצע?</p>`
      }
    },
    {
      h: { en: "2. What happens when something is slow?", he: "2. מה קורה כשמשהו איטי?" },
      body: {
        en: `<p>Every wait needs a limit, but there are two kinds of limits with opposite rules, and they are often confused.</p>
<p><strong>Request timeouts get shorter as you go in.</strong> Each inner layer gives up <em>before</em> the one around it. The error is then created where the details are known, resources are released, and nobody keeps working for a client that already left. <strong>Idle (keep-alive) timeouts get longer as you go in.</strong> The server keeps a quiet connection open <em>longer</em> than the proxy in front of it. The proxy therefore always closes first, and doesn't send a request into a connection that is closing, which would end in a 502.</p>
<p>In this example the left side is the request budget and the right side is the idle time. Follow each of them from the client inward:</p>
<pre>REQUEST BUDGET (shrinks inward)                 IDLE KEEP-ALIVE (grows inward)
client / mobile app   timeout 15 s              ALB idle timeout           60 s
  ALB / gateway       60 s idle, 30 s route      app server keep-alive     65-75 s
    app per-request   10 s (deadline)            (Node 65 s, Go IdleTimeout 75 s,
      outbound HTTP    3 s  x max 1 retry          uvicorn --timeout-keep-alive 75)
      DB pool acquire  1 s
      DB statement     2 s (statement_timeout)</pre>
<p>The 10 s of the app fit inside the client's 15 s and the gateway's 30 s, and the database calls fit inside the 10 s. On the right it's the other way round: 65-75 s in the app, against 60 s in the ALB.</p>
<p>The other limit is how many things may happen at once. <strong>That is set by your pools</strong>: database connections, outbound HTTP connections and threads. If you don't choose their sizes, a default does it for you. The table gives a starting point for each, and the metric that tells you it's too small:</p>
<table>
<tr><th>Pool</th><th>Rule of thumb</th><th>Watch</th></tr>
<tr><td>DB connections</td><td>Small (10-20 per Pod); Pods × pool &lt; DB max_connections; PgBouncer/RDS Proxy beyond that</td><td>pending/wait time (<code>hikaricp_connections_pending</code>)</td></tr>
<tr><td>Outbound HTTP</td><td>Reuse one client per process (connection keep-alive); never create a client per request</td><td>connect time, TIME_WAIT count</td></tr>
<tr><td>Worker threads</td><td>Little's Law: in-flight = RPS × latency (200 RPS × 0.1 s = 20)</td><td>queue length, saturation</td></tr>
</table>
<p>Little's Law in the last row is worth remembering. Multiply requests per second by the time that each one takes, and you get the number of requests in progress.</p>
<p>When a call does time out, it's tempting to try again. Be careful:</p>
<blockquote>⚠️ Production tip: retries multiply load. If 3 layers each make 3 attempts, one request can become 27 calls to the bottom service. Retry in one layer only, and only idempotent calls, which are safe to repeat. Use exponential backoff with jitter and a retry budget. Pass on the time that is left: gRPC deadlines, <code>context</code> in Go, <code>AbortSignal.timeout</code> in Node.</blockquote>
<p>With these limits a slow dependency gives you clear errors instead of a frozen service. Next you need to be able to see those errors.</p>`,
        he: `<p>לכל המתנה צריך גבול, אבל יש שני סוגים של גבולות עם כללים הפוכים, ומבלבלים ביניהם הרבה.</p>
<p><strong>request timeouts מתקצרים ככל שנכנסים פנימה.</strong> כל שכבה פנימית מוותרת <em>לפני</em> זו שעוטפת אותה. כך השגיאה נוצרת במקום שבו הפרטים ידועים, משאבים משתחררים, ואף אחד לא ממשיך לעבוד בשביל לקוח שכבר הלך. <strong>idle timeouts (של keep-alive) מתארכים ככל שנכנסים פנימה.</strong> השרת מחזיק חיבור שקט <em>יותר זמן</em> מה-proxy שלפניו. לכן ה-proxy תמיד סוגר ראשון, ולא שולח בקשה לתוך חיבור שנסגר, מה שהיה נגמר ב-502.</p>
<p>בדוגמה הזאת צד שמאל הוא התקציב של הבקשה, וצד ימין הוא זמן השקט. עקוב אחרי כל אחד מהם מהלקוח פנימה:</p>
<pre>REQUEST BUDGET (shrinks inward)                 IDLE KEEP-ALIVE (grows inward)
client / mobile app   timeout 15 s              ALB idle timeout           60 s
  ALB / gateway       60 s idle, 30 s route      app server keep-alive     65-75 s
    app per-request   10 s (deadline)            (Node 65 s, Go IdleTimeout 75 s,
      outbound HTTP    3 s  x max 1 retry          uvicorn --timeout-keep-alive 75)
      DB pool acquire  1 s
      DB statement     2 s (statement_timeout)</pre>
<p>10 השניות של האפליקציה נכנסות בתוך ה-15 s של הלקוח וה-30 s של ה-gateway, והקריאות לדאטהבייס נכנסות בתוך ה-10 s. בצד ימין זה הפוך: 65-75 s באפליקציה, מול 60 s ב-ALB.</p>
<p>הגבול השני הוא כמה דברים מותר לעשות בו-זמנית. <strong>אותו קובעים ה-pools שלך</strong>: חיבורים לדאטהבייס, חיבורי HTTP יוצאים ו-threads. אם לא תבחר את הגודל שלהם, ברירת מחדל תבחר בשבילך. הטבלה נותנת נקודת התחלה לכל אחד, ואת ה-metric שמגלה שהוא קטן מדי:</p>
<table>
<tr><th>Pool</th><th>כלל אצבע</th><th>מה לנטר</th></tr>
<tr><td>חיבורי DB</td><td>קטן (10-20 ל-Pod); Pod-ים × pool קטן מ-max_connections של ה-DB; מעבר לזה PgBouncer או RDS Proxy</td><td>pending וזמן המתנה (<code>hikaricp_connections_pending</code>)</td></tr>
<tr><td>HTTP יוצא</td><td>client אחד משותף לכל process (keep-alive לחיבורים); אף פעם לא client חדש לכל בקשה</td><td>זמן connect, כמות TIME_WAIT</td></tr>
<tr><td>Worker threads</td><td>Little's Law: בקשות בטיפול = RPS × latency (200 RPS × 0.1 s = 20)</td><td>אורך תור, רוויה</td></tr>
</table>
<p>את Little's Law מהשורה האחרונה כדאי לזכור. הכפל את מספר הבקשות בשנייה בזמן שכל אחת לוקחת, ותקבל את מספר הבקשות שבטיפול.</p>
<p>כשקריאה מגיעה ל-timeout, מתחשק לנסות שוב. היזהר:</p>
<blockquote>⚠️ טיפ ל-production: retries מכפילים עומס. אם 3 שכבות עושות 3 ניסיונות כל אחת, בקשה אחת יכולה להפוך ל-27 קריאות לשירות התחתון. עשה retry בשכבה אחת בלבד, ורק לקריאות אידמפוטנטיות, שבטוח לחזור עליהן. השתמש ב-exponential backoff עם jitter וב-retry budget. העבר הלאה את הזמן שנשאר: deadlines של gRPC, או <code>context</code> ב-Go, או <code>AbortSignal.timeout</code> ב-Node.</blockquote>
<p>עם הגבולות האלה, dependency איטי נותן לך שגיאות ברורות במקום שירות קפוא. עכשיו צריך גם לראות את השגיאות.</p>`
      }
    },
    {
      h: { en: "3. Can you find one customer's request?", he: "3. האם אפשר למצוא בקשה של לקוח אחד?" },
      body: {
        en: `<p>Start with the logs. Write <strong>structured JSON to stdout</strong>, one line per event, and never to local files, which disappear with the Pod. Every language has a common tool for it: pino in Node, structlog or python-json-logger in Python, and <code>log/slog</code> in Go 1.21+. Java has the JSON encoder of Logback, or <code>logging.structured.format.console=ecs</code> in Spring Boot 3.4+. In .NET use Serilog or the built-in JSON console.</p>
<p>Then connect the lines that belong together. Accept a <strong>request ID</strong> in <code>X-Request-ID</code> or generate a UUID, add it to every log line, return it in the response, and pass it to the services that you call. The W3C <code>traceparent</code> header from OpenTelemetry is even better, because logs and traces then share the same <code>trace_id</code>.</p>
<p>Also decide what must <em>not</em> be there. Secrets, tokens, full card numbers and raw bodies with personal data (PII) don't belong in a log, so set up a redaction list.</p>
<p>A <strong>trace</strong> shows the path of one request through all your services. In most languages you get traces without changing the code. Look at how little each row needs, except the last:</p>
<table>
<tr><th>Language</th><th>OpenTelemetry auto-instrumentation</th></tr>
<tr><td>Java</td><td><code>-javaagent:/otel/opentelemetry-javaagent.jar</code> (Spring MVC, JDBC, Kafka, HTTP clients — zero code)</td></tr>
<tr><td>Python</td><td><code>opentelemetry-bootstrap -a install</code> then <code>opentelemetry-instrument uvicorn main:app</code></td></tr>
<tr><td>Node.js</td><td><code>node --require @opentelemetry/auto-instrumentations-node/register server.js</code></td></tr>
<tr><td>.NET</td><td>OpenTelemetry .NET automatic instrumentation, or <code>AddOpenTelemetry().WithTracing(t =&gt; t.AddAspNetCoreInstrumentation())</code></td></tr>
<tr><td>Go</td><td>No runtime agent: wrap with <code>otelhttp.NewHandler(mux, "api")</code> / otelgrpc, or eBPF-based instrumentation (OBI)</td></tr>
</table>
<p>In Kubernetes you can save even that. The OpenTelemetry Operator adds the agent when it sees the annotation at the top, and the environment variables say who you are and where to send the data:</p>
<pre># Kubernetes: the OpenTelemetry Operator injects the agent for you
metadata:
  annotations:
    instrumentation.opentelemetry.io/inject-java: "true"     # or -python, -nodejs, -dotnet, -go
env:
  - { name: OTEL_SERVICE_NAME, value: checkout-api }
  - { name: OTEL_EXPORTER_OTLP_ENDPOINT, value: "http://otel-collector:4317" }
  - { name: OTEL_TRACES_SAMPLER, value: parentbased_traceidratio }
  - { name: OTEL_TRACES_SAMPLER_ARG, value: "0.1" }           # 10% head sampling</pre>
<p>The last two lines keep 10% of the traces, which is usually enough and costs less.</p>
<p>Finally, build a minimal dashboard per service. It has three parts: the RED metrics per route (rate, errors, and duration at p50/p99), the saturation (CPU throttling, memory against the limit, waiting for a pool, and the event-loop lag or the thread-pool queue), and the latency of your dependencies.</p>
<p>Now you can see what goes on inside. The next group is about what others can see, and what they can send you.</p>`,
        he: `<p>נתחיל מהלוגים. כתוב <strong>JSON מובנה ל-stdout</strong>, שורה אחת לכל אירוע, ואף פעם לא לקבצים מקומיים, שנעלמים יחד עם ה-Pod. לכל שפה יש כלי מקובל: pino ב-Node, הספריות structlog או python-json-logger ב-Python, ו-<code>log/slog</code> ב-Go 1.21 ומעלה. ב-Java יש encoder של JSON ב-Logback, או <code>logging.structured.format.console=ecs</code> ב-Spring Boot 3.4 ומעלה. ב-.NET השתמש ב-Serilog או ב-JSON console המובנה.</p>
<p>אחר כך חבר בין השורות ששייכות זו לזו. קבל <strong>request ID</strong> ב-<code>X-Request-ID</code> או ייצר UUID, הוסף אותו לכל שורת לוג, החזר אותו בתשובה, והעבר אותו לשירותים שאתה קורא להם. עדיף אפילו ה-header בשם <code>traceparent</code> של W3C, שמגיע מ-OpenTelemetry, כי אז הלוגים וה-traces חולקים את אותו <code>trace_id</code>.</p>
<p>החלט גם מה <em>לא</em> יהיה שם. secrets, טוקנים, מספרי כרטיס מלאים ו-bodies גולמיים עם מידע אישי (PII) לא שייכים ללוג, אז הגדר רשימת redaction.</p>
<p><strong>trace</strong> מראה את המסלול של בקשה אחת דרך כל השירותים שלך. ברוב השפות מקבלים אותו בלי לשנות את הקוד. שים לב כמה מעט כל שורה דורשת, חוץ מהאחרונה:</p>
<table>
<tr><th>שפה</th><th>Auto-instrumentation של OpenTelemetry</th></tr>
<tr><td>Java</td><td><code>-javaagent:/otel/opentelemetry-javaagent.jar</code> (Spring MVC, JDBC, Kafka, HTTP clients — בלי שורת קוד)</td></tr>
<tr><td>Python</td><td><code>opentelemetry-bootstrap -a install</code> ואז <code>opentelemetry-instrument uvicorn main:app</code></td></tr>
<tr><td>Node.js</td><td><code>node --require @opentelemetry/auto-instrumentations-node/register server.js</code></td></tr>
<tr><td>.NET</td><td>ה-automatic instrumentation של OpenTelemetry .NET, או <code>AddOpenTelemetry().WithTracing(t =&gt; t.AddAspNetCoreInstrumentation())</code></td></tr>
<tr><td>Go</td><td>אין agent בזמן ריצה: עוטפים עם <code>otelhttp.NewHandler(mux, "api")</code> או otelgrpc, או instrumentation מבוסס eBPF (OBI)</td></tr>
</table>
<p>ב-Kubernetes אפשר לחסוך גם את זה. ה-OpenTelemetry Operator מוסיף את ה-agent כשהוא רואה את ה-annotation שלמעלה, ומשתני הסביבה אומרים מי אתה ולאן לשלוח את הנתונים:</p>
<pre># Kubernetes: the OpenTelemetry Operator injects the agent for you
metadata:
  annotations:
    instrumentation.opentelemetry.io/inject-java: "true"     # or -python, -nodejs, -dotnet, -go
env:
  - { name: OTEL_SERVICE_NAME, value: checkout-api }
  - { name: OTEL_EXPORTER_OTLP_ENDPOINT, value: "http://otel-collector:4317" }
  - { name: OTEL_TRACES_SAMPLER, value: parentbased_traceidratio }
  - { name: OTEL_TRACES_SAMPLER_ARG, value: "0.1" }           # 10% head sampling</pre>
<p>שתי השורות האחרונות שומרות 10% מה-traces, וזה בדרך כלל מספיק ועולה פחות.</p>
<p>לסיום, בנה דשבורד מינימלי לכל שירות. יש בו שלושה חלקים: ה-RED metrics לכל route (קצב, שגיאות, ומשך ב-p50 וב-p99), הרוויה (CPU throttling, זיכרון מול ה-limit, המתנה ל-pool, ו-lag של ה-event loop או תור של ה-thread pool), וה-latency של ה-dependencies.</p>
<p>עכשיו אתה רואה מה קורה בפנים. הקבוצה הבאה עוסקת במה שאחרים יכולים לראות, ובמה שהם יכולים לשלוח אליך.</p>`
      }
    },
    {
      h: { en: "4. What do you accept, and what do you give away?", he: "4. מה אתה מקבל, ומה אתה חושף?" },
      body: {
        en: `<p>First, <strong>configuration comes from the environment</strong>, an idea from the 12-factor app. The same image runs in dev, staging and prod, and only environment variables or mounted files change. Check the configuration at startup and crash at once if a value is missing. It's better than finding out at the first request. The tools are pydantic-settings, <code>@ConfigurationProperties</code> with <code>@Validated</code>, zod on <code>process.env</code>, and <code>IOptions</code> with <code>ValidateOnStart()</code>.</p>
<p><strong>Secrets</strong> come from a secret manager, through External Secrets, a CSI driver or the cloud SDK. They are never in the image, in Git or in the logs. Where you can, use workload identity (IRSA, Workload Identity) and have no static cloud keys at all.</p>
<p>Next, decide how much one client may ask for. Set <strong>rate limits</strong> per client or API key at the edge (the gateway or the WAF), and add protection in the app for the expensive routes. The libraries are express-rate-limit, slowapi, Bucket4j, <code>AddRateLimiter</code> in ASP.NET Core (.NET 7+) and <code>golang.org/x/time/rate</code>. Answer with 429 and a <code>Retry-After</code> header.</p>
<p>The size of the request body is a limit that people forget, because the defaults are so different. Look for the rows that say "No limit":</p>
<table>
<tr><th>Stack</th><th>Default max request body</th></tr>
<tr><td>Express <code>express.json()</code></td><td>100 KB</td></tr>
<tr><td>Fastify</td><td>1 MiB (<code>bodyLimit</code>)</td></tr>
<tr><td>Django</td><td>2.5 MB (<code>DATA_UPLOAD_MAX_MEMORY_SIZE</code>, non-file data)</td></tr>
<tr><td>Flask / FastAPI</td><td>No limit by default (set <code>MAX_CONTENT_LENGTH</code> / at the proxy)</td></tr>
<tr><td>Spring Boot multipart</td><td>1 MB per file, 10 MB per request</td></tr>
<tr><td>Kestrel</td><td>30,000,000 bytes (~28.6 MB)</td></tr>
<tr><td>Go net/http</td><td>No limit (wrap with <code>http.MaxBytesReader</code>)</td></tr>
<tr><td>Axum</td><td>2 MB</td></tr>
<tr><td>nginx <code>client_max_body_size</code></td><td>1 MB (413 above it)</td></tr>
</table>
<p>In a service without a limit, one request with a huge body can fill the memory of a Pod. Set a limit in the proxy as well as in the app.</p>
<p>What you send back matters too. <strong>Security headers</strong> tell the browser what to refuse: HSTS, <code>X-Content-Type-Options: nosniff</code>, and a CSP, which for a pure API is <code>default-src 'none'; frame-ancestors 'none'</code>. You don't have to write them by hand. Use helmet or @fastify/helmet, Django's <code>SecurityMiddleware</code>, the defaults of Spring Security, or <code>app.UseHsts()</code>. For CORS, list the exact origins, and never echo back any Origin together with credentials.</p>
<p><strong>Errors</strong> should help the user and not an attacker. Return a fixed structure (problem+json, RFC 9457) with the request ID, and keep stack traces in the logs. Turn off <code>DEBUG=True</code> in Django, the debug mode of Flask and <code>UseDeveloperExceptionPage</code>, and run Node with <code>NODE_ENV=production</code>.</p>
<p>The service itself is in good shape. What's left is the way it gets to production.</p>`,
        he: `<p>קודם כול, <strong>הקונפיגורציה מגיעה מה-environment</strong>, רעיון של ה-12-factor app. אותו image רץ ב-dev, ב-staging וב-prod, ורק משתני הסביבה או הקבצים המותקנים משתנים. בדוק את הקונפיגורציה בעלייה, וקרוס מיד אם חסר ערך. זה עדיף על לגלות את זה בבקשה הראשונה. הכלים הם pydantic-settings, או <code>@ConfigurationProperties</code> עם <code>@Validated</code>, או zod על <code>process.env</code>, או <code>IOptions</code> עם <code>ValidateOnStart()</code>.</p>
<p><strong>secrets</strong> מגיעים מ-secret manager, דרך External Secrets, דרך CSI driver או דרך ה-SDK של הענן. הם אף פעם לא ב-image, לא ב-Git ולא בלוגים. איפה שאפשר, השתמש ב-workload identity (כמו IRSA או Workload Identity) ותוותר לגמרי על מפתחות ענן סטטיים.</p>
<p>אחר כך, החלט כמה לקוח אחד יכול לבקש. הגדר <strong>rate limits</strong> לכל לקוח או API key ב-edge (ב-gateway או ב-WAF), והוסף הגנה באפליקציה ל-routes היקרים. הספריות הן express-rate-limit, או slowapi, או Bucket4j, ויש גם <code>AddRateLimiter</code> ב-ASP.NET Core (מגרסה .NET 7) ו-<code>golang.org/x/time/rate</code>. ענה עם 429 ועם header של <code>Retry-After</code>.</p>
<p>גודל ה-body של הבקשה הוא מגבלה ששוכחים, כי ברירות המחדל כל כך שונות. חפש את השורות שבהן כתוב "אין הגבלה":</p>
<table>
<tr><th>Stack</th><th>גודל body מקסימלי כברירת מחדל</th></tr>
<tr><td>Express <code>express.json()</code></td><td>100 KB</td></tr>
<tr><td>Fastify</td><td>1 MiB (<code>bodyLimit</code>)</td></tr>
<tr><td>Django</td><td>2.5 MB (<code>DATA_UPLOAD_MAX_MEMORY_SIZE</code>, נתונים שאינם קבצים)</td></tr>
<tr><td>Flask / FastAPI</td><td>אין הגבלה כברירת מחדל (מגדירים <code>MAX_CONTENT_LENGTH</code> או ב-proxy)</td></tr>
<tr><td>Spring Boot multipart</td><td>1 MB לקובץ, 10 MB לבקשה</td></tr>
<tr><td>Kestrel</td><td>30,000,000 bytes (בערך 28.6 MB)</td></tr>
<tr><td>Go net/http</td><td>אין הגבלה (עוטפים עם <code>http.MaxBytesReader</code>)</td></tr>
<tr><td>Axum</td><td>2 MB</td></tr>
<tr><td>nginx <code>client_max_body_size</code></td><td>1 MB (413 מעל זה)</td></tr>
</table>
<p>בשירות בלי הגבלה, בקשה אחת עם body ענק יכולה למלא את הזיכרון של Pod. הגדר מגבלה גם ב-proxy וגם באפליקציה.</p>
<p>גם מה שאתה מחזיר חשוב. <strong>security headers</strong> אומרים לדפדפן מה לדחות: HSTS, וגם <code>X-Content-Type-Options: nosniff</code>, וגם CSP, שב-API נקי הוא <code>default-src 'none'; frame-ancestors 'none'</code>. לא צריך לכתוב אותם ידנית. השתמש ב-helmet או ב-@fastify/helmet, ב-<code>SecurityMiddleware</code> של Django, בברירות המחדל של Spring Security, או ב-<code>app.UseHsts()</code>. ב-CORS, רשום את ה-origins המדויקים, ואף פעם אל תחזיר כל Origin שהגיע יחד עם credentials.</p>
<p><strong>שגיאות</strong> צריכות לעזור למשתמש ולא לתוקף. החזר מבנה קבוע (problem+json לפי RFC 9457) עם ה-request ID, והשאר את ה-stack traces בלוגים. כבה את <code>DEBUG=True</code> ב-Django, את מצב ה-debug של Flask ואת <code>UseDeveloperExceptionPage</code>, והרץ את Node עם <code>NODE_ENV=production</code>.</p>
<p>השירות עצמו במצב טוב. נשארה הדרך שלו אל ה-production.</p>`
      }
    },
    {
      h: { en: "5. Can you release it, and will it hold?", he: "5. האם אפשר לשחרר אותו, והאם הוא יחזיק?" },
      body: {
        en: `<p>Three things travel with a release besides the code. The first is <strong>static files</strong>. Build them with a hash in the name (<code>app.3f9a1c.js</code>), upload them to object storage, and serve them through a CDN with <code>Cache-Control: public, max-age=31536000, immutable</code>. An app worker shouldn't be busy sending a 2 MB bundle while requests wait.</p>
<p>The second is <strong>migrations</strong>, which run as a separate step, once, before the new version. Use a Kubernetes Job, a Helm <code>pre-upgrade</code> hook or an Argo CD <code>PreSync</code> hook. The tool depends on your stack: Flyway/Liquibase, Alembic, Django migrate, EF Core migration bundles, Prisma <code>migrate deploy</code> or golang-migrate.</p>
<p>During the rollout old and new Pods run together, so change the schema in three steps: expand → migrate → contract. Add the new column, move the data, and remove the old column only when nobody uses it. Also set <code>lock_timeout</code>. Without it a schema change can wait behind a long transaction, and every other query then waits behind the change.</p>
<p>The third is the <strong>container image</strong>. Use a multi-stage build with a slim or distroless base that is pinned by digest. Run as a non-root <code>USER</code> with a read-only root filesystem, one process per container and <code>CMD</code> in exec form. Add a <code>.dockerignore</code>, keep secrets out of the layers, and scan for CVEs in CI.</p>
<p>Then test all of it under load, before your customers do. This k6 script climbs to 200 virtual users and stays there. The <code>thresholds</code> line is what turns it into a test that can fail:</p>
<pre>// k6 load test — run against staging before launch: k6 run load.js
import http from "k6/http";
import { check } from "k6";
export const options = {
  stages: [ { duration: "2m", target: 200 }, { duration: "10m", target: 200 }, { duration: "2m", target: 0 } ],
  thresholds: { http_req_failed: ["rate&lt;0.001"], http_req_duration: ["p(99)&lt;500"] },
};
export default function () {
  const r = http.get("https://staging.api.shop.com/products?page=1");
  check(r, { "status 200": (res) =&gt; res.status === 200 });
}</pre>
<p>A passing run isn't the only goal. Find out which resource fills up first: CPU throttling, waiting for a pool, event-loop lag, or the CPU of the database. Check that autoscaling reacts in time. Run a soak test for hours to find leaks. And kill Pods in the middle, to prove that the shutdown from the first section doesn't lose a single request.</p>
<p>So, is it ready for production? Now you can answer with a list and not with a feeling:</p>
<blockquote>💡 Real world: the launch-day outages teams remember are rarely "the framework was slow". They're a DB pool of 10, a missing timeout on a payment API, a migration that locked a table, or debug mode left on. Every item on this list is one of those incidents.</blockquote>
<p>If you have time for only one thing today, check the timeouts and the pools, because these are the ones that turn a small problem somewhere else into yours. To go deeper, read <a href="#/lesson/arch-resilience">the resilience lesson</a> on retries and circuit breakers, and <a href="#/lesson/staff-zero-downtime-migrations">the lesson on zero-downtime migrations</a>.</p>`,
        he: `<p>שלושה דברים נוסעים יחד עם גרסה חוץ מהקוד. הראשון הוא <strong>קבצים סטטיים</strong>. בנה אותם עם hash בשם (<code>app.3f9a1c.js</code>), העלה אותם ל-object storage, והגש אותם דרך CDN עם <code>Cache-Control: public, max-age=31536000, immutable</code>. worker של האפליקציה לא צריך להיות עסוק בשליחת bundle של 2 MB בזמן שבקשות מחכות.</p>
<p>השני הוא <strong>migrations</strong>, שרצים כשלב נפרד, פעם אחת, לפני הגרסה החדשה. השתמש ב-Job של Kubernetes, ב-hook מסוג <code>pre-upgrade</code> של Helm או ב-hook מסוג <code>PreSync</code> של Argo CD. הכלי תלוי ב-stack שלך: Flyway או Liquibase, או Alembic, או Django migrate, או migration bundles של EF Core, או <code>migrate deploy</code> של Prisma, או golang-migrate.</p>
<p>בזמן ה-rollout רצים Pod-ים ישנים וחדשים ביחד, ולכן משנים את הסכמה בשלושה שלבים: expand ← migrate ← contract. מוסיפים את העמודה החדשה, מעבירים את הנתונים, ומוחקים את העמודה הישנה רק כשאף אחד לא משתמש בה. הגדר גם <code>lock_timeout</code>. בלעדיו שינוי סכמה יכול לחכות מאחורי טרנזקציה ארוכה, ואז כל שאילתה אחרת מחכה מאחורי השינוי.</p>
<p>השלישי הוא ה-<strong>container image</strong>. השתמש ב-multi-stage build עם base רזה או distroless, שנעוץ לפי digest. הרץ עם <code>USER</code> שאינו root ועם root filesystem לקריאה בלבד, process אחד בכל container ו-<code>CMD</code> ב-exec form. הוסף <code>.dockerignore</code>, השאר secrets מחוץ ל-layers, וסרוק CVE ב-CI.</p>
<p>ואז בדוק את הכול תחת עומס, לפני שהלקוחות יעשו את זה. ה-script הזה של k6 מטפס ל-200 משתמשים וירטואליים ונשאר שם. השורה של <code>thresholds</code> היא זו שהופכת אותו לבדיקה שיכולה להיכשל:</p>
<pre>// k6 load test — run against staging before launch: k6 run load.js
import http from "k6/http";
import { check } from "k6";
export const options = {
  stages: [ { duration: "2m", target: 200 }, { duration: "10m", target: 200 }, { duration: "2m", target: 0 } ],
  thresholds: { http_req_failed: ["rate&lt;0.001"], http_req_duration: ["p(99)&lt;500"] },
};
export default function () {
  const r = http.get("https://staging.api.shop.com/products?page=1");
  check(r, { "status 200": (res) =&gt; res.status === 200 });
}</pre>
<p>ריצה שעוברת היא לא המטרה היחידה. גלה איזה משאב מתמלא ראשון: CPU throttling, המתנה ל-pool, או lag של ה-event loop, או ה-CPU של הדאטהבייס. בדוק שה-autoscaling מגיב בזמן. הרץ soak test של שעות כדי למצוא דליפות. והרוג Pod-ים באמצע, כדי להוכיח שהכיבוי מהחלק הראשון לא מאבד אפילו בקשה אחת.</p>
<p>אז הוא מוכן ל-production? עכשיו אפשר לענות עם רשימה ולא עם תחושה:</p>
<blockquote>💡 Real world: התקלות של יום ההשקה שצוותים זוכרים הן כמעט אף פעם לא "ה-framework היה איטי". הן pool של DB בגודל 10, timeout חסר מול API של תשלומים, migration שנעל טבלה, או debug mode שנשאר דלוק. כל סעיף ברשימה הזו הוא אחת מהתקלות האלה.</blockquote>
<p>אם יש לך זמן רק לדבר אחד היום, בדוק את ה-timeouts ואת ה-pools, כי הם אלה שהופכים בעיה קטנה במקום אחר לבעיה שלך. להעמקה, קרא את <a href="#/lesson/arch-resilience">השיעור על resilience</a>, שעוסק ב-retries וב-circuit breakers, ואת <a href="#/lesson/staff-zero-downtime-migrations">השיעור על migrations בלי downtime</a>.</p>`
      }
    }
  ],
  diagram: "CDN (static, immutable) --+\nclient (15 s) -> WAF/rate limit -> ALB (idle 60 s) -> Pod\n                                                     |- /healthz /readyz, SIGTERM drain\n                                                     |- request budget 10 s, keep-alive 65 s\n                                                     |- JSON logs + trace_id -> OTel Collector\n                                                     |- DB pool (acquire 1 s, statement 2 s)\n deploy: CI build image -> migration Job (expand) -> rollout -> contract later",
  handsOn: [
    { cmd: "kubectl rollout restart deploy/api & k6 run --vus 50 --duration 2m load.js", what: { en: "Restart Pods during a load test: any failed requests mean your drain/readiness path is broken.", he: "לאתחל Pod-ים באמצע load test: כל בקשה שנכשלת אומרת שמסלול ה-drain או ה-readiness שבור." } },
    { cmd: "curl -sI https://api.shop.com/healthz | grep -iE 'strict-transport|x-content-type|content-security|x-request-id'", what: { en: "Check security headers and that a request ID comes back.", he: "לבדוק security headers ושחוזר request ID." } },
    { cmd: "head -c 20000000 /dev/zero | curl -s -o /dev/null -w '%{http_code}\\n' -X POST -H 'Content-Type: application/json' --data-binary @- https://staging.api.shop.com/users", what: { en: "Send a 20 MB body: you want a fast 413, not a worker busy parsing it.", he: "לשלוח body של 20 MB: אתה רוצה 413 מהיר, לא worker שעסוק בלפרסר אותו." } },
    { cmd: "kubectl get deploy api -o yaml | grep -nE 'terminationGracePeriodSeconds|preStop|readinessProbe|livenessProbe|resources' ", what: { en: "Audit the k8s side of the checklist in one glance.", he: "לעבור על הצד של k8s ב-checklist במבט אחד." } }
  ],
  mnemonic: {
    en: "\"H-T-P-L-C-L-M-I-L\": Health, Timeouts, Pools, Logs/traces, Config/secrets, Limits, Migrations, Image, Load test.",
    he: "\"H-T-P-L-C-L-M-I-L\": Health, Timeouts, Pools, Logs/traces, Config/secrets, Limits, Migrations, Image, Load test."
  },
  pitfalls: [
    { en: "Setting the app's request timeout longer than the LB's — the LB returns a bare 504 while the app keeps burning DB time for nobody.", he: "לקבוע request timeout באפליקציה ארוך מזה של ה-LB — ה-LB מחזיר 504 ריק בזמן שהאפליקציה ממשיכה לשרוף זמן DB בשביל אף אחד." },
    { en: "Retrying at every layer — 3 layers × 3 attempts each = 27× load on a struggling dependency (retry storm).", he: "לעשות retry בכל שכבה — 3 שכבות × 3 ניסיונות בכל אחת = פי 27 עומס על dependency שכבר מתקשה (retry storm)." },
    { en: "Creating an HTTP or DB client per request — no connection reuse, TLS handshakes on every call, thousands of sockets in TIME_WAIT.", he: "ליצור HTTP client או DB client לכל בקשה — בלי שימוש חוזר בחיבורים, TLS handshake בכל קריאה, ואלפי sockets ב-TIME_WAIT." },
    { en: "Running migrations from every Pod on startup — concurrent DDL, long locks, and a rollout that blocks the database.", he: "להריץ migrations מכל Pod בעלייה — DDL במקביל, locks ארוכים, ו-rollout שחוסם את ה-DB." }
  ],
  interview: [
    { q: { en: "Give me your production-readiness review for a new service in two minutes.", he: "תן לי סקירת production-readiness לשירות חדש בשתי דקות." },
      a: { en: "Health: separate liveness and readiness, startup probe if slow. Shutdown: SIGTERM drain with preStop, PID 1 handles signals. Timeouts: nested request budgets, idle keep-alive above the LB, outbound clients with timeouts and one retry layer. Pools sized against DB max_connections. Observability: JSON logs with trace IDs, OTel traces, RED + saturation dashboards and SLO alerts. Config from env, secrets from a manager. Limits: body size, rate limits, CORS allowlist, security headers, no stack traces. Delivery: migrations as a Job with expand/contract, slim non-root image. Then a load and kill test in staging.", he: "Health: liveness ו-readiness נפרדים, startup probe אם עולה לאט. Shutdown: drain על SIGTERM עם preStop, PID 1 שמטפל ב-signals. Timeouts: תקציבי בקשה מקוננים, keep-alive idle מעל ה-LB, clients יוצאים עם timeouts ושכבת retry אחת. Pools בגודל שמתאים ל-max_connections של ה-DB. Observability: לוגי JSON עם trace IDs, traces של OTel, דשבורדים של RED ורוויה והתראות SLO. קונפיגורציה מ-env, secrets מ-manager. מגבלות: גודל body, rate limits, רשימת CORS, security headers, בלי stack traces. Delivery: migrations כ-Job עם expand/contract, image רזה בלי root. ואז load test ו-kill test ב-staging." } },
    { q: { en: "How should timeouts relate between client, LB, app and DB?", he: "איך ה-timeouts צריכים להתייחס זה לזה בין client, LB, אפליקציה ו-DB?" },
      a: { en: "Request timeouts shrink inward: client > LB > app request budget > outbound calls > DB statement timeout, so the innermost failure is reported with context and work stops early; propagate the remaining deadline downstream. Idle keep-alive timeouts grow inward: the app server's idle timeout must exceed the LB's (e.g. 65 s vs 60 s) so the LB always closes idle connections first.", he: "Request timeouts מתקצרים פנימה: client > LB > תקציב הבקשה של האפליקציה > קריאות יוצאות > statement timeout של ה-DB, כך שהכישלון הפנימי מדווח עם הקשר והעבודה נעצרת מוקדם; ומעבירים את ה-deadline שנשאר הלאה. Idle keep-alive timeouts מתארכים פנימה: ה-idle timeout של שרת האפליקציה חייב להיות גדול מזה של ה-LB (למשל 65 s מול 60 s), כדי שה-LB תמיד יסגור חיבורים idle ראשון." } }
  ],
  quiz: [
    { q: { en: "Which belongs in a liveness probe?", he: "מה שייך ל-liveness probe?" },
      options: [
        { en: "A query to the primary database", he: "שאילתה ל-DB הראשי" },
        { en: "A call to the payment provider", he: "קריאה לספק התשלומים" },
        { en: "Only proof that the process can answer (no dependencies)", he: "רק הוכחה שה-process מסוגל לענות (בלי תלויות)" },
        { en: "A full end-to-end checkout", he: "checkout מלא מקצה לקצה" }
      ], answer: 2,
      explain: { en: "If liveness checks dependencies, a DB blip restarts every Pod at once. Dependencies belong (carefully) in readiness.", he: "אם liveness בודק תלויות, תקלה קטנה ב-DB מאתחלת את כל ה-Pod-ים בבת אחת. תלויות שייכות (בזהירות) ל-readiness." } },
    { q: { en: "ALB idle timeout is 60 s. What should the app server's keep-alive idle timeout be?", he: "ה-idle timeout של ה-ALB הוא 60 s. מה צריך להיות ה-keep-alive idle timeout של שרת האפליקציה?" },
      options: [
        { en: "5 s, to free sockets quickly", he: "5 s, כדי לשחרר sockets מהר" },
        { en: "Exactly 60 s", he: "בדיוק 60 s" },
        { en: "Longer than 60 s, e.g. 65-75 s", he: "יותר מ-60 s, למשל 65-75 s" },
        { en: "It doesn't matter", he: "זה לא משנה" }
      ], answer: 2,
      explain: { en: "The proxy must close idle connections first. If the server closes first, the proxy can send a request into a closing socket and return 502.", he: "ה-proxy צריך לסגור חיבורים idle ראשון. אם השרת סוגר ראשון, ה-proxy יכול לשלוח בקשה לתוך socket שנסגר ולהחזיר 502." } },
    { q: { en: "Where should database migrations run in a Kubernetes deploy?", he: "איפה צריכים לרוץ migrations של DB ב-deploy על Kubernetes?" },
      options: [
        { en: "In every Pod's entrypoint, before the server starts", he: "ב-entrypoint של כל Pod, לפני שהשרת עולה" },
        { en: "Once, as a Job / pre-upgrade hook before the rollout, with expand/contract changes", he: "פעם אחת, כ-Job או pre-upgrade hook לפני ה-rollout, עם שינויים בשיטת expand/contract" },
        { en: "Manually from a laptop after the rollout", he: "ידנית מהלפטופ אחרי ה-rollout" },
        { en: "In the liveness probe", he: "ב-liveness probe" }
      ], answer: 1,
      explain: { en: "One controlled run avoids concurrent DDL; expand/contract keeps both old and new versions working during the rollout.", he: "הרצה אחת מבוקרת מונעת DDL במקביל; expand/contract שומר על כך שגם הגרסה הישנה וגם החדשה עובדות בזמן ה-rollout." } },
    { q: { en: "Three service layers each retry failed calls 3 times. Worst case, how many calls reach the bottom service per user request?", he: "שלוש שכבות שירות, וכל אחת עושה 3 retries לקריאות שנכשלו. במקרה הגרוע, כמה קריאות מגיעות לשירות התחתון לכל בקשת משתמש?" },
      options: [
        { en: "3", he: "3" },
        { en: "9", he: "9" },
        { en: "27 (or 64 counting the original attempts)", he: "27 (או 64 אם סופרים גם את הניסיונות המקוריים)" },
        { en: "1", he: "1" }
      ], answer: 2,
      explain: { en: "Retries multiply per layer: 3×3×3 = 27 retried attempts (4×4×4 = 64 total with originals). Retry at one layer, with backoff, jitter and a retry budget.", he: "retries מוכפלים בכל שכבה: 3×3×3 = 27 ניסיונות חוזרים (4×4×4 = 64 כולל המקוריים). עושים retry בשכבה אחת, עם backoff, jitter ו-retry budget." } }
  ],
  playground: "scaling",
  related: ["k8s-probes", "processes-linux", "arch-resilience", "obs-otel-collector", "cloud-secrets-management", "container-slim-images", "staff-zero-downtime-migrations", "pr-rate-limiters", "net-proxies-cdn", "pr-security-owasp", "db-operations", "python-web-frameworks", "node-web-frameworks", "jvm-dotnet-go-web"]
});

INFRA.glossary.push(
  { term: "Twelve-Factor App", track: "architecture", def: { en: "A methodology for cloud services: config in environment variables, stateless processes, backing services as attached resources, logs as event streams to stdout, disposability (fast start, graceful SIGTERM), dev/prod parity.", he: "מתודולוגיה לשירותי ענן: קונפיגורציה במשתני סביבה, processes בלי state, שירותי גיבוי כמשאבים מחוברים, לוגים כזרם אירועים ל-stdout, disposability (עלייה מהירה, SIGTERM מסודר) ודמיון בין dev ל-prod." }, lesson: "web-service-production-checklist" },
  { term: "Request ID", track: "architecture", def: { en: "A unique ID (X-Request-ID or the W3C traceparent trace ID) attached to every log line, returned to the caller and propagated downstream, so one request can be followed across services.", he: "מזהה ייחודי (X-Request-ID או ה-trace ID של traceparent לפי W3C) שמוצמד לכל שורת לוג, מוחזר ללקוח ומועבר הלאה, כדי שאפשר יהיה לעקוב אחרי בקשה אחת בין שירותים." }, lesson: "web-service-production-checklist" },
  { term: "Graceful shutdown", track: "architecture", def: { en: "On SIGTERM: fail readiness, wait for the LB to stop sending traffic, stop accepting connections, finish in-flight requests, close pools and exit before the grace period ends — so deploys drop zero requests.", he: "על SIGTERM: מכשילים readiness, מחכים שה-LB יפסיק לשלוח תעבורה, מפסיקים לקבל חיבורים, מסיימים בקשות פתוחות, סוגרים pools ויוצאים לפני שתקופת החסד נגמרת — כדי ש-deploys לא יפילו אף בקשה." }, lesson: "web-service-production-checklist" }
);

INFRA.scenarios.push({
  id: "node-keepalive-502s",
  icon: "🔌",
  title: { en: "Intermittent 502s behind the ALB — and the app says everything is fine", he: "502 לסירוגין מאחורי ה-ALB — והאפליקציה טוענת שהכול בסדר" },
  start: "s1",
  steps: {
    s1: {
      text: { en: "Tuesday 14:10. Support forwards complaints: \"checkout randomly fails, retry works\". The SLO dashboard shows a 0.3% error rate on the Node.js checkout-api behind an AWS ALB — all 502s. No deploy in 3 days, CPU 25%, memory flat, app error logs are empty. What do you do first?", he: "יום שלישי, 14:10. התמיכה מעבירה תלונות: \"ה-checkout נכשל באקראי, ניסיון חוזר עובד\". דשבורד ה-SLO מראה 0.3% שגיאות ב-checkout-api (Node.js) מאחורי AWS ALB — כולן 502. אין deploy כבר 3 ימים, CPU על 25%, זיכרון שטוח, הלוגים של שגיאות באפליקציה ריקים. מה אתה עושה קודם?" },
      data: "CloudWatch (5 min):  RequestCount 182,400   HTTPCode_ELB_502_Count 547\n                     HTTPCode_Target_5XX_Count 0   TargetResponseTime p99 180 ms\nkubectl get pods -l app=checkout-api  ->  6/6 Running, 0 restarts",
      choices: [
        { label: { en: "Check whether the 502s come from the ALB or from the targets, and pull ALB access logs", he: "לבדוק אם ה-502 מגיעים מה-ALB או מה-targets, ולשלוף את ה-access logs של ה-ALB" }, next: "s2", score: 10, feedback: { en: "Right split: ELB_502 > 0 while Target_5XX = 0 means the ALB generated them — the app never answered with an error.", he: "החלוקה הנכונה: ELB_502 גדול מאפס בזמן ש-Target_5XX = 0 אומר שה-ALB ייצר אותן — האפליקציה אף פעם לא ענתה בשגיאה." } },
        { label: { en: "Scale checkout-api from 6 to 12 replicas", he: "להגדיל את checkout-api מ-6 ל-12 replicas" }, next: "s1b", score: 0, feedback: { en: "CPU is 25% and latency is fine — this isn't a capacity problem. More Pods can even mean more idle connections and more 502s.", he: "ה-CPU על 25% וה-latency תקין — זו לא בעיית קיבולת. יותר Pod-ים יכולים אפילו להוביל ליותר חיבורים idle ויותר 502." } },
        { label: { en: "Roll back to last week's image", he: "לעשות rollback ל-image של שבוע שעבר" }, next: "s1b", score: 0, feedback: { en: "Nothing changed for 3 days and the error existed before. Rolling back blind costs time and risk.", he: "שום דבר לא השתנה 3 ימים והשגיאה הייתה גם קודם. rollback עיוור עולה זמן וסיכון." } }
      ]
    },
    s1b: {
      text: { en: "30 minutes later the 502 rate is unchanged (0.28%). Your manager asks what the data actually says. You go back and look at where the 502s originate.", he: "אחרי 30 דקות קצב ה-502 לא השתנה (0.28%). המנהל שלך שואל מה הנתונים באמת אומרים. אתה חוזר לבדוק מאיפה ה-502 מגיעים." },
      choices: [
        { label: { en: "Compare ELB vs target metrics and open the ALB access logs", he: "להשוות metrics של ELB מול target ולפתוח את ה-access logs של ה-ALB" }, next: "s2", score: 5, feedback: { en: "Better late than never — always split LB-generated from target-generated errors first.", he: "עדיף מאוחר מאשר אף פעם — תמיד מפרידים קודם בין שגיאות שה-LB ייצר לשגיאות שה-target ייצר." } }
      ]
    },
    s2: {
      text: { en: "You query the ALB access logs in Athena for the 502 lines. What stands out?", he: "אתה מריץ שאילתה ב-Athena על ה-access logs של ה-ALB עבור שורות ה-502. מה בולט?" },
      data: "type time                        elb  client:port        target:port       req_t  target_t  resp_t  elb_status target_status\nhttps 2026-11-10T14:12:07.913Z app/prod 203.0.113.7:51544 10.0.42.17:3000  0.000  -1        -1      502        -\nhttps 2026-11-10T14:12:31.004Z app/prod 198.51.100.9:6021 10.0.43.88:3000  0.001  -1        -1      502        -\nhttps 2026-11-10T14:13:02.551Z app/prod 192.0.2.44:40210  10.0.41.5:3000   0.000  -1        -1      502        -\n-- 502s spread evenly across all 6 targets; 0 rows with target_status_code = 5xx",
      choices: [
        { label: { en: "target_status '-' and -1 processing times: the target closed the connection before answering. Check connection timeouts on both sides", he: "target_status '-' וזמני עיבוד של -1: ה-target סגר את החיבור לפני שענה. לבדוק את ה-timeouts של החיבור בשני הצדדים" }, next: "s3", score: 10, feedback: { en: "Exactly. AWS documents this pattern as the target closing (FIN/RST) a connection the ALB had an outstanding request on.", he: "בדיוק. AWS מתעדים את הדפוס הזה כ-target שסוגר (FIN/RST) חיבור שעליו ל-ALB הייתה בקשה פתוחה." } },
        { label: { en: "One target must be bad — drain 10.0.42.17", he: "target אחד כנראה תקול — לעשות drain ל-10.0.42.17" }, next: "s3", score: 0, feedback: { en: "You drain it and 502s continue on the other five at the same rate — they were spread evenly across all targets. It's systemic: the connection fails, not one Pod.", he: "עשית drain וה-502 ממשיכים על החמישה האחרים באותו קצב — הם היו מפוזרים באופן שווה על כל ה-targets. זה מערכתי: החיבור נכשל, לא Pod אחד." } }
      ]
    },
    s3: {
      text: { en: "You compare timeouts. The ALB's idle timeout and the Node server's settings:", he: "אתה משווה timeouts. ה-idle timeout של ה-ALB וההגדרות של שרת ה-Node:" },
      data: "$ aws elbv2 describe-load-balancer-attributes --load-balancer-arn $ALB \\\n    --query \"Attributes[?Key=='idle_timeout.timeout_seconds']\"\n[ { \"Key\": \"idle_timeout.timeout_seconds\", \"Value\": \"60\" } ]\n\n$ kubectl exec deploy/checkout-api -- node -e \"const s=require('http').createServer();console.log(s.keepAliveTimeout)\"\n5000\n\n$ grep -n keepAlive src/server.ts\n(no results)   # Express 5 app.listen(3000), Node defaults",
      choices: [
        { label: { en: "Node closes idle connections after 5 s, the ALB reuses them for up to 60 s → race. Raise keepAliveTimeout to 65 s and headersTimeout to 66 s", he: "Node סוגר חיבורים idle אחרי 5 s, וה-ALB משתמש בהם עד 60 s ← מרוץ. להעלות keepAliveTimeout ל-65 s ו-headersTimeout ל-66 s" }, next: "s4", score: 10, feedback: { en: "That's the root cause: the upstream must keep idle connections longer than the proxy.", he: "זה ה-root cause: ה-upstream חייב להחזיק חיבורים idle יותר זמן מה-proxy." } },
        { label: { en: "Lower the ALB idle timeout to 4 s so the ALB always closes first", he: "להוריד את ה-idle timeout של ה-ALB ל-4 s כדי שה-ALB תמיד יסגור ראשון" }, next: "s4", score: 5, feedback: { en: "It technically fixes the race, but also cuts client keep-alive and kills long requests/WebSockets idle > 4 s. Fix the server instead.", he: "טכנית זה פותר את המרוץ, אבל גם מקצר את ה-keep-alive מול הלקוחות והורג בקשות ארוכות או WebSockets שהם idle יותר מ-4 s. עדיף לתקן את השרת." } },
        { label: { en: "Add client-side retries on 502 and close the ticket", he: "להוסיף retries בצד הלקוח על 502 ולסגור את הטיקט" }, next: "lose", score: 0, feedback: { en: "Retrying a non-idempotent checkout POST can double-charge, and the root cause stays.", he: "retry ל-POST של checkout שאינו אידמפוטנטי יכול לחייב פעמיים, וה-root cause נשאר." } }
      ]
    },
    s4: {
      text: { en: "You ship the fix behind a normal rollout. During the rollout itself you notice a short burst of 502s again. Why, and what do you check?", he: "אתה מעלה את התיקון ב-rollout רגיל. בזמן ה-rollout עצמו אתה רואה שוב פרץ קצר של 502. למה, ומה אתה בודק?" },
      data: "server.keepAliveTimeout = 65_000;\nserver.headersTimeout   = 66_000;\n\nrollout 14:52-14:55: HTTPCode_ELB_502_Count  31 (all at Pod terminations)\nDockerfile: CMD [\"npm\", \"start\"]",
      choices: [
        { label: { en: "Pods die without draining: npm doesn't forward SIGTERM. Switch to CMD [\"node\",\"dist/server.js\"], add a SIGTERM handler (fail readiness, wait, server.close) and a preStop sleep", he: "ה-Pod-ים מתים בלי drain: npm לא מעביר SIGTERM. לעבור ל-CMD [\"node\",\"dist/server.js\"], להוסיף handler ל-SIGTERM (להכשיל readiness, לחכות, server.close) ו-preStop sleep" }, next: "win", score: 10, feedback: { en: "Now both 502 sources are gone: idle-close races and connections cut during termination.", he: "עכשיו שני מקורות ה-502 נעלמו: מרוצי סגירת idle וחיבורים שנחתכים בזמן termination." } },
        { label: { en: "Ignore it — rollouts always drop a few requests", he: "להתעלם — rollouts תמיד מפילים כמה בקשות" }, next: "lose", score: 0, feedback: { en: "They don't have to. Every deploy will keep paging someone for a fixable reason.", he: "זה לא חייב להיות ככה. כל deploy ימשיך להעיר מישהו בגלל סיבה שאפשר לתקן." } }
      ]
    },
    win: {
      text: { en: "24 hours later: HTTPCode_ELB_502_Count = 0, including through two deploys. You write the postmortem: root cause = Node's 5 s keepAliveTimeout below the ALB's 60 s idle timeout; contributing = npm as PID 1 swallowing SIGTERM. Action items: a shared server bootstrap that sets keep-alive and shutdown for every Node service, an alert on ELB_502 vs Target_5XX divergence, and a checklist item for uvicorn/gunicorn services too.", he: "אחרי 24 שעות: HTTPCode_ELB_502_Count = 0, כולל במהלך שני deploys. אתה כותב postmortem: root cause = ה-keepAliveTimeout של 5 s ב-Node מתחת ל-idle timeout של 60 s ב-ALB; גורם תורם = npm כ-PID 1 שבולע את ה-SIGTERM. משימות המשך: bootstrap משותף לשרת שמגדיר keep-alive ו-shutdown לכל שירותי ה-Node, התראה על פער בין ELB_502 ל-Target_5XX, וסעיף ב-checklist גם לשירותי uvicorn ו-gunicorn." },
      end: "win"
    },
    lose: {
      text: { en: "A week later the 502s are still there, a few customers were double-charged by retried POSTs, and the incident is reopened. The lesson: when the LB generates errors the app never saw, compare connection timeouts on both sides — the upstream must outlive the proxy's idle timeout — and make shutdown graceful.", he: "שבוע אחרי, ה-502 עדיין שם, כמה לקוחות חויבו פעמיים בגלל POSTs שנשלחו שוב, והאירוע נפתח מחדש. הלקח: כשה-LB מייצר שגיאות שהאפליקציה אף פעם לא ראתה, משווים timeouts של חיבור בשני הצדדים — ה-upstream חייב לחיות יותר מה-idle timeout של ה-proxy — ודואגים ל-shutdown מסודר." },
      end: "lose"
    }
  },
  lessons: ["node-web-frameworks", "web-service-production-checklist", "k8s-probes", "processes-linux"]
});
