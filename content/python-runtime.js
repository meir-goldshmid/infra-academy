/* Python for Engineers — runtime: GIL & free-threading, asyncio, performance & memory, production services, interview toolkit */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
window.INFRA.designs = window.INFRA.designs || [];

INFRA.lessons.push({
  id: "py-gil-free-threading",
  track: "python",
  order: 6,
  icon: "🔒",
  level: 3,
  minutes: 17,
  title: { en: "The GIL, Multiprocessing and Free-Threaded Python", he: "ה-GIL, multiprocessing ו-Python בלי GIL" },
  tldr: {
    en: "The GIL lets one thread run Python bytecode at a time, handing off every 5 ms; threads still win for I/O, processes (or NumPy, or Rust) win for CPU, and free-threaded CPython (3.13t experimental, 3.14t officially supported but opt-in) is real but something you benchmark, not assume.",
    he: "ה-GIL נותן ל-thread אחד בלבד להריץ bytecode של Python בכל רגע, ומעביר את התור כל 5 ms. ל-I/O עדיין עדיפים threads, ל-CPU עדיפים processes (או NumPy, או Rust), ו-CPython בלי GIL (ניסיוני ב-3.13t, נתמך רשמית ב-3.14t אבל רק בהתקנה נפרדת) הוא אמיתי, אבל קודם מודדים ורק אז סומכים עליו."
  },
  analogy: {
    en: "The GIL is the single talking stick in a meeting of eight engineers. Whoever holds it may speak (run bytecode); everyone else waits. When someone goes to fetch coffee (an I/O call) they put the stick down, so a meeting where people mostly fetch coffee still flows well. A meeting where everyone wants to talk non-stop (CPU work) is no faster with eight people than with one. Multiprocessing is booking eight separate rooms; free-threading is giving everyone a microphone and teaching them not to talk over each other, which costs a bit of politeness overhead per sentence.",
    he: "ה-GIL הוא מקל הדיבור היחיד בישיבה של שמונה מהנדסים. מי שמחזיק אותו מדבר (מריץ bytecode), וכל השאר מחכים. מי שהולך להביא קפה (קריאת I/O) מניח את המקל, אז ישיבה שבה כולם בעיקר הולכים לקפה עדיין זורמת יפה. ישיבה שבה כולם רוצים לדבר בלי הפסקה (עבודת CPU) לא תהיה מהירה יותר עם שמונה אנשים מאשר עם אחד. Multiprocessing זה להזמין שמונה חדרים נפרדים. Free-threading זה לתת לכל אחד מיקרופון וללמד אותם לא לדבר אחד על השני, וזה עולה קצת נימוס על כל משפט."
  },
  sections: [
    {
      h: { en: "What the GIL actually protects, and when it is released", he: "מה ה-GIL באמת מגן עליו, ומתי הוא משתחרר" },
      body: {
        en: `<p>Every CPython object carries a reference count (<code>ob_refcnt</code>). <code>x = y</code>, passing an argument, appending to a list: each one increments or decrements a counter. Without a lock, two threads doing <code>refcnt += 1</code> at once lose an update, and an object gets freed while still in use (a segfault, not an exception). The <strong>Global Interpreter Lock</strong> is the simple answer from 1992: one mutex around the whole interpreter. It also makes many C extensions and built-ins (<code>dict</code>, <code>list</code>) thread-safe for free.</p>
<p>A thread holding the GIL gives it up in two cases:</p>
<ul>
<li><strong>Blocking calls</strong>: socket reads, file I/O, <code>time.sleep</code>, <code>select</code>, waiting on a lock. C code wraps them in <code>Py_BEGIN_ALLOW_THREADS</code> / <code>Py_END_ALLOW_THREADS</code>.</li>
<li><strong>The switch interval</strong>: another thread waiting for the GIL sets a "drop request" flag; the running thread checks it between bytecodes and yields after <code>sys.getswitchinterval()</code>, which is <code>0.005</code> s (5 ms) by default.</li>
</ul>
<pre>&gt;&gt;&gt; import sys
&gt;&gt;&gt; sys.getswitchinterval()
0.005
&gt;&gt;&gt; sys.setswitchinterval(0.001)   # more responsive threads, more switching overhead</pre>
<p>Important: the GIL makes single <em>bytecodes</em> atomic, not your logic. <code>counter += 1</code> is load, add, store: three bytecodes, and a thread switch can land between them. You still need <code>threading.Lock</code> for shared state.</p>
<blockquote>💡 Real world: a thread blocked in pure-Python CPU work can delay an I/O thread by up to one switch interval. A service with one CPU-heavy thread and one heartbeat thread sees heartbeat jitter of ~5 ms per competing thread; with 10 busy threads it can reach tens of ms. That is the "convoy effect" people blame on the GIL.</blockquote>`,
        he: `<p>לכל אובייקט ב-CPython יש reference count (<code>ob_refcnt</code>). השמה כמו <code>x = y</code>, העברת ארגומנט, הוספה לרשימה: כל אחת מעלה או מורידה מונה. בלי lock, שני threads שעושים <code>refcnt += 1</code> באותו רגע מאבדים עדכון, ואובייקט משתחרר כשהוא עוד בשימוש (segfault, לא exception). ה-<strong>Global Interpreter Lock</strong> הוא הפתרון הפשוט משנת 1992: mutex אחד סביב כל ה-interpreter. בנוסף הוא הופך הרבה הרחבות C ומבנים מובנים (<code>dict</code>, <code>list</code>) ל-thread-safe בחינם.</p>
<p>Thread שמחזיק את ה-GIL משחרר אותו בשני מקרים:</p>
<ul>
<li><strong>קריאות חוסמות</strong>: קריאה מ-socket, I/O לקבצים, <code>time.sleep</code>, <code>select</code>, המתנה ל-lock. קוד C עוטף אותן ב-<code>Py_BEGIN_ALLOW_THREADS</code> / <code>Py_END_ALLOW_THREADS</code>.</li>
<li><strong>ה-switch interval</strong>: thread שמחכה ל-GIL מדליק דגל "בקשת שחרור", וה-thread שרץ בודק אותו בין bytecodes ומוותר אחרי <code>sys.getswitchinterval()</code>, שהוא <code>0.005</code> שניות (5 ms) כברירת מחדל.</li>
</ul>
<pre>&gt;&gt;&gt; import sys
&gt;&gt;&gt; sys.getswitchinterval()
0.005
&gt;&gt;&gt; sys.setswitchinterval(0.001)   # more responsive threads, more switching overhead</pre>
<p>חשוב: ה-GIL הופך <em>bytecode</em> בודד לאטומי, לא את הלוגיקה שלך. <code>counter += 1</code> זה load, add, store: שלושה bytecodes, ו-thread switch יכול ליפול ביניהם. עדיין צריך <code>threading.Lock</code> למצב משותף.</p>
<blockquote>💡 מהשטח: thread שתקוע בעבודת CPU ב-Python טהור יכול לעכב thread של I/O בעד switch interval אחד. בשירות עם thread אחד כבד ו-thread אחד של heartbeat רואים jitter של כ-5 ms לכל thread מתחרה, ועם 10 threads עמוסים זה מגיע לעשרות ms. זה ה-"convoy effect" שמאשימים בו את ה-GIL.</blockquote>`
      }
    },
    {
      h: { en: "Threads for I/O, processes for CPU: the numbers", he: "Threads ל-I/O, processes ל-CPU: המספרים" },
      body: {
        en: `<p>Illustrative timings on a 4-core Linux laptop, CPython 3.13, each task either sums 30M integers (CPU) or does a 200 ms HTTP call (I/O):</p>
<table>
<tr><th>Workload × 4</th><th>Sequential</th><th>4 threads</th><th>4 processes</th><th>asyncio</th></tr>
<tr><td>CPU: pure-Python loop</td><td>4.0 s</td><td>4.1 s (GIL)</td><td>1.1 s</td><td>4.0 s</td></tr>
<tr><td>CPU: <code>numpy.dot</code> on big arrays</td><td>4.0 s</td><td>~1.2 s (GIL released in C)</td><td>~1.2 s + copy cost</td><td>4.0 s</td></tr>
<tr><td>I/O: 4 HTTP calls of 200 ms</td><td>0.8 s</td><td>0.2 s</td><td>0.25 s (process start)</td><td>0.2 s</td></tr>
<tr><td>I/O: 10,000 HTTP calls</td><td>~33 min</td><td>pool of 100: ~20 s</td><td>pointless</td><td>~20 s, ~50 MB RAM</td></tr>
</table>
<p>For CPU-bound pure Python, use processes:</p>
<pre>from concurrent.futures import ProcessPoolExecutor
import os

def score(batch: list[str]) -&gt; int:           # must be importable (top-level), args picklable
    return sum(len(x) for x in batch)

if __name__ == "__main__":                     # required with spawn/forkserver
    batches = [load(i) for i in range(64)]
    with ProcessPoolExecutor(max_workers=os.process_cpu_count()) as ex:   # 3.13+
        total = sum(ex.map(score, batches, chunksize=4))</pre>
<p><strong>The hidden cost is pickling.</strong> Every argument and result is pickled, sent over a pipe and unpickled. Sending a 200 MB list to a worker can take longer than the work itself. Rules: send small inputs (a file path, a row range), let the worker load the data; return small results; use <code>chunksize</code> so you don't pay one round trip per tiny item; for big arrays use <code>multiprocessing.shared_memory</code> or memory-mapped files. Lambdas and nested functions can't be pickled at all (<code>PicklingError: Can't pickle &lt;function &lt;lambda&gt;&gt;</code>).</p>`,
        he: `<p>זמנים להמחשה על לפטופ Linux עם 4 ליבות, CPython 3.13. כל משימה סוכמת 30M מספרים (CPU) או עושה קריאת HTTP של 200 ms (I/O):</p>
<table>
<tr><th>Workload × 4</th><th>סדרתי</th><th>4 threads</th><th>4 processes</th><th>asyncio</th></tr>
<tr><td>CPU: לולאה ב-Python טהור</td><td>4.0 s</td><td>4.1 s (GIL)</td><td>1.1 s</td><td>4.0 s</td></tr>
<tr><td>CPU: <code>numpy.dot</code> על מערכים גדולים</td><td>4.0 s</td><td>~1.2 s (ה-GIL משתחרר ב-C)</td><td>~1.2 s + עלות העתקה</td><td>4.0 s</td></tr>
<tr><td>I/O: 4 קריאות HTTP של 200 ms</td><td>0.8 s</td><td>0.2 s</td><td>0.25 s (עליית process)</td><td>0.2 s</td></tr>
<tr><td>I/O: 10,000 קריאות HTTP</td><td>~33 דקות</td><td>pool של 100: ~20 s</td><td>אין טעם</td><td>~20 s, ~50 MB RAM</td></tr>
</table>
<p>ל-Python טהור שהוא CPU-bound משתמשים ב-processes:</p>
<pre>from concurrent.futures import ProcessPoolExecutor
import os

def score(batch: list[str]) -&gt; int:           # must be importable (top-level), args picklable
    return sum(len(x) for x in batch)

if __name__ == "__main__":                     # required with spawn/forkserver
    batches = [load(i) for i in range(64)]
    with ProcessPoolExecutor(max_workers=os.process_cpu_count()) as ex:   # 3.13+
        total = sum(ex.map(score, batches, chunksize=4))</pre>
<p><strong>העלות הנסתרת היא pickling.</strong> כל ארגומנט וכל תוצאה עוברים pickle, נשלחים ב-pipe ועוברים unpickle. שליחה של רשימה של 200 MB ל-worker יכולה לקחת יותר זמן מהעבודה עצמה. הכללים: שולחים קלט קטן (נתיב לקובץ, טווח שורות) ונותנים ל-worker לטעון את הנתונים בעצמו; מחזירים תוצאות קטנות; משתמשים ב-<code>chunksize</code> כדי לא לשלם round trip על כל פריט קטן; למערכים גדולים משתמשים ב-<code>multiprocessing.shared_memory</code> או בקבצים ממופים לזיכרון. אי אפשר לעשות pickle ל-lambda או לפונקציה מקוננת בכלל (<code>PicklingError: Can't pickle &lt;function &lt;lambda&gt;&gt;</code>).</p>`
      }
    },
    {
      h: { en: "fork vs spawn vs forkserver (and the 3.14 default change)", he: "fork מול spawn מול forkserver (והשינוי בברירת המחדל ב-3.14)" },
      body: {
        en: `<table>
<tr><th>Start method</th><th>How</th><th>Startup</th><th>Danger</th><th>Default on</th></tr>
<tr><td><code>fork</code></td><td><code>fork()</code> the parent: child inherits all memory copy-on-write</td><td>~1-5 ms</td><td>Inherits locks held by <em>other</em> threads (logging, a DB driver, OpenSSL): the child can deadlock forever. Inherits open sockets and DB connections.</td><td>Linux up to 3.13</td></tr>
<tr><td><code>spawn</code></td><td>Fresh interpreter, re-imports your main module, pickles the target</td><td>~50-300 ms (imports)</td><td>Slow start; needs <code>if __name__ == "__main__"</code></td><td>macOS (since 3.8), Windows</td></tr>
<tr><td><code>forkserver</code></td><td>A clean, single-threaded server process forks children on request</td><td>~5-20 ms after the server is up</td><td>Args must be picklable; module state from the parent is not inherited</td><td>Linux and most POSIX since <strong>3.14</strong></td></tr>
</table>
<p>3.12 started emitting a <code>DeprecationWarning</code> when you <code>fork</code> a process that has other threads running. 3.14 switched the Linux default to <code>forkserver</code>. Code that relied on the child seeing globals set in the parent after import (a loaded model, a config object filled in at runtime) silently breaks after the upgrade. Be explicit:</p>
<pre>import multiprocessing as mp
ctx = mp.get_context("forkserver")             # or "spawn"; never rely on the default
with ctx.Pool(8) as pool:
    pool.map(work, items)

# concurrent.futures takes it too
ProcessPoolExecutor(max_workers=8, mp_context=mp.get_context("spawn"))</pre>
<blockquote>⚠️ Production tip: gunicorn and Celery prefork deliberately use raw <code>fork()</code> and are designed for it; the start-method default only affects <code>multiprocessing</code> and <code>ProcessPoolExecutor</code>. Inside a web worker, prefer sending CPU jobs to a queue over creating process pools per request.</blockquote>`,
        he: `<table>
<tr><th>Start method</th><th>איך</th><th>זמן עלייה</th><th>סכנה</th><th>ברירת מחדל ב-</th></tr>
<tr><td><code>fork</code></td><td><code>fork()</code> של ההורה: הילד יורש את כל הזיכרון ב-copy-on-write</td><td>~1-5 ms</td><td>יורש locks שמוחזקים בידי threads <em>אחרים</em> (logging, driver של DB, OpenSSL), והילד יכול להיתקע ב-deadlock לנצח. יורש sockets ו-connections פתוחים ל-DB.</td><td>Linux עד 3.13</td></tr>
<tr><td><code>spawn</code></td><td>interpreter חדש, מייבא מחדש את ה-main module ועושה pickle ל-target</td><td>~50-300 ms (imports)</td><td>עלייה איטית; חייב <code>if __name__ == "__main__"</code></td><td>macOS (מאז 3.8), Windows</td></tr>
<tr><td><code>forkserver</code></td><td>process שרת נקי עם thread יחיד עושה fork לילדים לפי בקשה</td><td>~5-20 ms אחרי שהשרת עלה</td><td>הארגומנטים חייבים להיות picklable; מצב המודולים של ההורה לא עובר בירושה</td><td>Linux ורוב מערכות POSIX מאז <strong>3.14</strong></td></tr>
</table>
<p>מגרסה 3.12 יש <code>DeprecationWarning</code> כשעושים <code>fork</code> ל-process שרצים בו threads נוספים. ב-3.14 ברירת המחדל ב-Linux הוחלפה ל-<code>forkserver</code>. קוד שהסתמך על כך שהילד רואה globals שההורה מילא אחרי ה-import (מודל טעון, אובייקט קונפיגורציה שמולא בזמן ריצה) נשבר בשקט אחרי השדרוג. תהיה מפורש:</p>
<pre>import multiprocessing as mp
ctx = mp.get_context("forkserver")             # or "spawn"; never rely on the default
with ctx.Pool(8) as pool:
    pool.map(work, items)

# concurrent.futures takes it too
ProcessPoolExecutor(max_workers=8, mp_context=mp.get_context("spawn"))</pre>
<blockquote>⚠️ טיפ לפרודקשן: gunicorn ו-Celery במצב prefork משתמשים ב-<code>fork()</code> נקי בכוונה ותוכננו לזה. ברירת המחדל של ה-start method משפיעה רק על <code>multiprocessing</code> ועל <code>ProcessPoolExecutor</code>. בתוך web worker עדיף לשלוח עבודות CPU לתור מאשר ליצור process pool בכל בקשה.</blockquote>`
      }
    },
    {
      h: { en: "Free-threaded CPython (PEP 703, PEP 779) and subinterpreters (PEP 734)", he: "CPython בלי GIL (PEP 703, PEP 779) ו-subinterpreters (PEP 734)" },
      body: {
        en: `<p><strong>Free-threading</strong> removes the GIL using biased reference counting (cheap non-atomic increments for the owning thread, atomic ones for others), immortal objects, per-object locks on <code>dict</code>/<code>list</code>, and mimalloc as the allocator.</p>
<ul>
<li><strong>3.13</strong> (Oct 2024): experimental build, binary <code>python3.13t</code>. Single-thread overhead was roughly 40% on pyperformance (the specializing interpreter was disabled).</li>
<li><strong>3.14</strong> (Oct 2025): PEP 779 made it <em>officially supported</em> (phase II). Specialization is back; single-thread overhead is around 5-10% depending on platform, plus more memory. It is <strong>still a separate, opt-in build</strong>: the default <code>python3.14</code> has the GIL.</li>
</ul>
<pre>$ uv python install 3.14t
$ uv run --python 3.14t python -VV
Python 3.14.0 free-threading build (main, ...) [Clang ...]
$ python3.14t -c "import sys; print(sys._is_gil_enabled())"
False
$ PYTHON_GIL=0 python3.14t app.py      # force it off even if an extension asks for it</pre>
<p><strong>The catch is C extensions.</strong> An extension module must declare it is safe (<code>Py_mod_gil = Py_MOD_GIL_NOT_USED</code>) and ship a <code>cp314t</code> wheel. Import one that doesn't, and the interpreter <em>re-enables the GIL</em> for the whole process with a <code>RuntimeWarning</code>. NumPy, Cython-built packages and many popular libraries ship free-threaded wheels by now; check every dependency in your lock file before betting on it. And code that was "accidentally safe" under the GIL (check-then-set on a dict, unsynchronized counters) now races for real.</p>
<p><strong>Subinterpreters</strong> are the other road: several interpreters in one process, each with its own GIL, sharing nothing by default. 3.14 adds the <code>concurrent.interpreters</code> module (PEP 734) and <code>concurrent.futures.InterpreterPoolExecutor</code>. Cheaper than processes to start, isolated like processes, but data still crosses via queues/serialization and many extensions don't support them yet.</p>
<pre>from concurrent.futures import InterpreterPoolExecutor   # 3.14+
with InterpreterPoolExecutor(max_workers=4) as ex:
    print(list(ex.map(cpu_heavy, range(8))))</pre>`,
        he: `<p><strong>Free-threading</strong> מסיר את ה-GIL בעזרת biased reference counting (הגדלה זולה ולא אטומית ל-thread שמחזיק באובייקט, אטומית לכל השאר), אובייקטים immortal, locks לכל אובייקט ב-<code>dict</code>/<code>list</code>, ו-mimalloc בתור allocator.</p>
<ul>
<li><strong>3.13</strong> (אוקטובר 2024): build ניסיוני, הבינארי <code>python3.13t</code>. התקורה על thread יחיד הייתה בערך 40% ב-pyperformance (ה-specializing interpreter היה כבוי).</li>
<li><strong>3.14</strong> (אוקטובר 2025): PEP 779 הפך אותו ל-<em>נתמך רשמית</em> (שלב II). ה-specialization חזר, והתקורה על thread יחיד היא בסביבות 5-10% לפי הפלטפורמה, ועוד קצת זיכרון. זה <strong>עדיין build נפרד שבוחרים בו במפורש</strong>: ה-<code>python3.14</code> הרגיל מגיע עם GIL.</li>
</ul>
<pre>$ uv python install 3.14t
$ uv run --python 3.14t python -VV
Python 3.14.0 free-threading build (main, ...) [Clang ...]
$ python3.14t -c "import sys; print(sys._is_gil_enabled())"
False
$ PYTHON_GIL=0 python3.14t app.py      # force it off even if an extension asks for it</pre>
<p><strong>הקאץ' הוא הרחבות C.</strong> מודול הרחבה צריך להצהיר שהוא בטוח (<code>Py_mod_gil = Py_MOD_GIL_NOT_USED</code>) ולפרסם wheel מסוג <code>cp314t</code>. אם מייבאים מודול שלא הצהיר, ה-interpreter <em>מדליק מחדש את ה-GIL</em> לכל ה-process עם <code>RuntimeWarning</code>. ל-NumPy, לחבילות שנבנו ב-Cython ולהרבה ספריות פופולריות כבר יש wheels בלי GIL, אבל צריך לבדוק כל תלות ב-lock file לפני שמהמרים על זה. וקוד שהיה "בטוח במקרה" תחת ה-GIL (בדיקה ואז השמה ב-dict, מונים בלי סנכרון) עכשיו באמת נתקל ב-race.</p>
<p><strong>Subinterpreters</strong> הם הדרך השנייה: כמה interpreters בתוך process אחד, לכל אחד GIL משלו, ובלי שיתוף כברירת מחדל. ב-3.14 נוסף המודול <code>concurrent.interpreters</code> (PEP 734) וגם <code>concurrent.futures.InterpreterPoolExecutor</code>. זולים יותר מ-processes בעלייה ומבודדים כמוהם, אבל נתונים עדיין עוברים דרך תורים או serialization, והרבה הרחבות עוד לא תומכות בהם.</p>
<pre>from concurrent.futures import InterpreterPoolExecutor   # 3.14+
with InterpreterPoolExecutor(max_workers=4) as ex:
    print(list(ex.map(cpu_heavy, range(8))))</pre>`
      }
    },
    {
      h: { en: "The decision table", he: "טבלת ההחלטה" },
      body: {
        en: `<table>
<tr><th>Your workload</th><th>Reach for</th><th>Why</th></tr>
<tr><td>Thousands of concurrent network calls, one service</td><td><strong>asyncio</strong> (+ httpx/aiohttp, asyncpg)</td><td>One thread, KBs per task, 10k sockets fine</td></tr>
<tr><td>Tens–hundreds of blocking calls, sync libraries (boto3, requests, psycopg2)</td><td><strong>ThreadPoolExecutor</strong></td><td>GIL released during I/O; no rewrite needed</td></tr>
<tr><td>CPU in pure Python (parsing, transforms)</td><td><strong>ProcessPoolExecutor</strong> / a job queue with worker Pods</td><td>Real parallelism; pay pickling and per-process RAM</td></tr>
<tr><td>Number crunching</td><td><strong>NumPy / Polars / PyArrow</strong> (vectorize) then threads</td><td>Runs in C/Rust with the GIL released; often 10-100× before any parallelism</td></tr>
<tr><td>A hot loop you profiled and can't vectorize</td><td><strong>Rust via PyO3</strong> or Cython, releasing the GIL</td><td>Native speed, then threads scale</td></tr>
<tr><td>Shared in-memory state + CPU parallelism, deps verified</td><td><strong>Free-threaded 3.14t</strong></td><td>Threads that truly run in parallel; benchmark first</td></tr>
<tr><td>Isolation in one process, plugin-like workers</td><td><strong>Subinterpreters</strong> (3.14)</td><td>Own GIL each; ecosystem still young</td></tr>
</table>
<blockquote>💡 Real world: in Kubernetes the cleanest "multiprocessing" is often more Pods. A Pod with a 1-CPU limit running a <code>ProcessPoolExecutor(8)</code> gets throttled by CFS and gains nothing (see <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>). Size pools from <code>os.process_cpu_count()</code> or the cgroup quota, never from the node's core count.</blockquote>`,
        he: `<table>
<tr><th>ה-workload שלך</th><th>במה להשתמש</th><th>למה</th></tr>
<tr><td>אלפי קריאות רשת במקביל, שירות אחד</td><td><strong>asyncio</strong> (+ httpx/aiohttp, asyncpg)</td><td>thread אחד, כמה KB למשימה, 10k sockets בלי בעיה</td></tr>
<tr><td>עשרות עד מאות קריאות חוסמות, ספריות סינכרוניות (boto3, requests, psycopg2)</td><td><strong>ThreadPoolExecutor</strong></td><td>ה-GIL משתחרר בזמן I/O; לא צריך לשכתב</td></tr>
<tr><td>CPU ב-Python טהור (parsing, טרנספורמציות)</td><td><strong>ProcessPoolExecutor</strong> / תור עבודות עם worker Pods</td><td>parallelism אמיתי; משלמים על pickling ועל RAM לכל process</td></tr>
<tr><td>חישובים מספריים</td><td><strong>NumPy / Polars / PyArrow</strong> (וקטוריזציה) ורק אחר כך threads</td><td>רץ ב-C/Rust עם GIL משוחרר; לרוב פי 10-100 עוד לפני כל parallelism</td></tr>
<tr><td>לולאה חמה שמדדת ואי אפשר לעשות לה וקטוריזציה</td><td><strong>Rust דרך PyO3</strong> או Cython, עם שחרור ה-GIL</td><td>מהירות native, ואז threads מתרחבים</td></tr>
<tr><td>מצב משותף בזיכרון + parallelism של CPU, תלויות שנבדקו</td><td><strong>3.14t בלי GIL</strong></td><td>threads שבאמת רצים במקביל; קודם benchmark</td></tr>
<tr><td>בידוד בתוך process אחד, workers בסגנון plugin</td><td><strong>Subinterpreters</strong> (3.14)</td><td>GIL לכל אחד; האקוסיסטם עוד צעיר</td></tr>
</table>
<blockquote>💡 מהשטח: ב-Kubernetes ה-"multiprocessing" הכי נקי הוא בדרך כלל עוד Pods. Pod עם limit של CPU אחד שמריץ <code>ProcessPoolExecutor(8)</code> נחנק ב-CFS throttling ולא מרוויח כלום (ראה <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>). קובעים גודל pool לפי <code>os.process_cpu_count()</code> או לפי ה-quota של ה-cgroup, אף פעם לא לפי מספר הליבות של ה-node.</blockquote>`
      }
    }
  ],
  diagram: `GIL build (default python3.14)          free-threaded build (python3.14t)
 T1 ████░░░░████░░░░  (holds GIL)         T1 ████████████████
 T2 ░░░░████░░░░████  (waits ~5 ms)       T2 ████████████████
 T3 ░░I/O wait░░███░  (GIL released)      T3 ████████████████
      one core busy at a time                 all cores busy (+5-10% per-thread cost)

multiprocessing:  parent --pickle--> [worker 1] [worker 2] [worker 3]  (own GIL, own RAM each)`,
  handsOn: [
    { cmd: "python -c \"import sys; print(sys.version); print('switch', sys.getswitchinterval()); print('gil', getattr(sys, '_is_gil_enabled', lambda: True)())\"", what: { en: "Check your interpreter: version, the 5 ms switch interval, and whether the GIL is on (3.13+ has sys._is_gil_enabled).", he: "לבדוק את ה-interpreter: גרסה, ה-switch interval של 5 ms, והאם ה-GIL דולק (ב-3.13+ יש sys._is_gil_enabled)." } },
    { cmd: "cat > bench.py <<'EOF'\nimport time, concurrent.futures as f\ndef b(n): return sum(i*i for i in range(n))\nif __name__ == \"__main__\":\n    for E in (f.ThreadPoolExecutor, f.ProcessPoolExecutor):\n        t = time.perf_counter(); list(E(4).map(b, [5_000_000]*4)); print(E.__name__, round(time.perf_counter()-t, 2))\nEOF\npython bench.py", what: { en: "Reproduce the table: threads ≈ sequential for pure-Python CPU work, processes ≈ 4× faster on 4 cores.", he: "לשחזר את הטבלה: threads ≈ סדרתי לעבודת CPU ב-Python טהור, processes ≈ פי 4 מהר יותר על 4 ליבות." } },
    { cmd: "uv python install 3.14t && uv run --python 3.14t python -c \"import sys; print(sys._is_gil_enabled())\"", what: { en: "Install the free-threaded build side by side and confirm the GIL is off. Then run the benchmark above with ThreadPoolExecutor under 3.14t.", he: "להתקין את ה-build בלי GIL לצד הרגיל ולוודא שה-GIL כבוי. אחר כך להריץ את ה-benchmark למעלה עם ThreadPoolExecutor תחת 3.14t." } },
    { cmd: "python -c \"import multiprocessing as mp; print(mp.get_start_method())\"", what: { en: "See your default start method: 'fork' on Linux ≤3.13, 'forkserver' on Linux 3.14+, 'spawn' on macOS/Windows.", he: "לראות את ה-start method שלך: 'fork' ב-Linux עד 3.13, 'forkserver' ב-Linux מ-3.14, 'spawn' ב-macOS/Windows." } }
  ],
  mnemonic: {
    en: "\"Wait → threads, Work → processes, Math → NumPy, Many sockets → asyncio, No GIL → measure first.\"",
    he: "\"מחכים ← threads, עובדים ← processes, מתמטיקה ← NumPy, הרבה sockets ← asyncio, בלי GIL ← קודם מודדים.\""
  },
  pitfalls: [
    { en: "Believing the GIL makes your code thread-safe. It makes single bytecodes atomic; `x += 1` and check-then-set on a dict still race, and under free-threading they race far more often.", he: "להאמין שה-GIL הופך את הקוד ל-thread-safe. הוא הופך bytecode בודד לאטומי; x += 1 ובדיקה-ואז-השמה ב-dict עדיין נתקלים ב-race, ובלי GIL זה קורה הרבה יותר." },
    { en: "Passing huge objects to ProcessPoolExecutor: pickling a 500 MB DataFrame per task costs more than the computation. Pass paths or ranges and load in the worker.", he: "להעביר אובייקטים ענקיים ל-ProcessPoolExecutor: pickle של DataFrame של 500 MB לכל משימה עולה יותר מהחישוב. מעבירים נתיבים או טווחים וטוענים בתוך ה-worker." },
    { en: "Upgrading to 3.14 on Linux and discovering the pool's children no longer see globals set at runtime, because the default became forkserver. Pick the start method explicitly.", he: "לשדרג ל-3.14 ב-Linux ולגלות שה-children של ה-pool כבר לא רואים globals שנקבעו בזמן ריצה, כי ברירת המחדל הפכה ל-forkserver. בוחרים start method במפורש." },
    { en: "Switching a service to python3.14t without checking extensions: one module without free-threading support re-enables the GIL silently (just a warning), and you pay the overhead for nothing.", he: "להעביר שירות ל-python3.14t בלי לבדוק את ההרחבות: מודול אחד בלי תמיכה מדליק מחדש את ה-GIL בשקט (רק warning), ומשלמים את התקורה בשביל כלום." }
  ],
  interview: [
    { q: { en: "Why does CPython have a GIL, and why didn't they just remove it years ago?", he: "למה ל-CPython יש GIL, ולמה לא הסירו אותו לפני שנים?" },
      a: { en: "Reference counting: every object access changes a refcount, and without a lock concurrent updates corrupt memory. A single global lock is cheap for single-threaded code and made C extensions easy to write. Earlier removal attempts (Gilectomy) made single-threaded code 30-50% slower and broke the C API. PEP 703 solved it with biased refcounting, immortal objects and per-object locks; it landed as an experimental build in 3.13 and became officially supported in 3.14, still opt-in, because of the remaining single-thread cost (~5-10%) and the need for every C extension to opt in.", he: "בגלל reference counting: כל גישה לאובייקט משנה refcount, ובלי lock עדכונים במקביל משחיתים זיכרון. lock גלובלי אחד זול לקוד עם thread יחיד והפך את כתיבת הרחבות C לפשוטה. ניסיונות קודמים להסיר אותו (Gilectomy) האטו קוד עם thread יחיד ב-30-50% ושברו את ה-C API. PEP 703 פתר את זה עם biased refcounting, אובייקטים immortal ו-locks לכל אובייקט. זה נכנס כ-build ניסיוני ב-3.13 והפך לנתמך רשמית ב-3.14, עדיין לבחירה, בגלל התקורה שנשארה על thread יחיד (~5-10%) והצורך שכל הרחבת C תצהיר על תמיכה." } },
    { q: { en: "A Python job parses 2 million JSON files and uses one core at 100%. You have a 16-core box. What do you do?", he: "job ב-Python עושה parsing ל-2 מיליון קובצי JSON ומשתמש בליבה אחת ב-100%. יש לך מכונה עם 16 ליבות. מה אתה עושה?" },
      a: { en: "First profile (py-spy) to confirm it's CPU in parsing, not I/O. Then: a faster parser (orjson is 3-10× faster than json) may be enough. For parallelism, ProcessPoolExecutor with ~16 workers, passing file paths in chunks (chunksize 100-500) so each worker reads and parses itself and returns only a small summary, never the parsed objects. Set the start method explicitly. If it later runs in Kubernetes, size workers from the CPU limit, or split into an indexed Job with 16 Pods. Threads would not help unless the parser releases the GIL or I run on a verified free-threaded build.", he: "קודם profiling (py-spy) כדי לוודא שזה CPU ב-parsing ולא I/O. אחר כך: parser מהיר יותר (orjson מהיר פי 3-10 מ-json) אולי מספיק. ל-parallelism: ProcessPoolExecutor עם ~16 workers, מעביר נתיבי קבצים ב-chunks (chunksize של 100-500) כך שכל worker קורא ומפרסר לבד ומחזיר רק סיכום קטן, אף פעם לא את האובייקטים עצמם. קובע start method במפורש. אם זה ירוץ אחר כך ב-Kubernetes, קובע את מספר ה-workers לפי ה-CPU limit, או מפצל ל-indexed Job עם 16 Pods. Threads לא יעזרו אלא אם ה-parser משחרר את ה-GIL או שאני רץ על build בלי GIL שנבדק." } },
    { q: { en: "Would you move your FastAPI service to free-threaded Python today?", he: "היית מעביר היום את שירות ה-FastAPI שלך ל-Python בלי GIL?" },
      a: { en: "Not by default. An I/O-bound async service gains little: it is already concurrent on one thread, and scaling is done with processes or Pods. I'd consider 3.14t for a CPU-heavy service with shared in-memory state (an in-process model or cache) where processes multiply RAM, after verifying every extension has a cp314t wheel, running the test suite under it with thread-stress tests, and benchmarking throughput and p99 against the GIL build with the same CPU limit.", he: "לא כברירת מחדל. שירות async שהוא I/O-bound מרוויח מעט: הוא כבר concurrent על thread אחד, ומתרחבים עם processes או Pods. הייתי שוקל 3.14t לשירות כבד ב-CPU עם מצב משותף בזיכרון (מודל או cache בתוך ה-process) שבו processes מכפילים RAM, אחרי שאוודא שלכל הרחבה יש wheel של cp314t, אריץ את הבדיקות תחתיו כולל stress tests של threads, ואמדוד throughput ו-p99 מול ה-build עם GIL באותו CPU limit." } }
  ],
  quiz: [
    { q: { en: "What is CPython's default GIL switch interval?", he: "מה ה-switch interval של ה-GIL כברירת מחדל ב-CPython?" },
      options: [ { en: "100 bytecodes", he: "100 bytecodes" }, { en: "5 ms", he: "5 ms" }, { en: "50 ms", he: "50 ms" }, { en: "1 second", he: "שנייה אחת" } ],
      answer: 1, explain: { en: "sys.getswitchinterval() returns 0.005. The old 'check every 100 ticks' scheme was replaced in Python 3.2.", he: "sys.getswitchinterval() מחזיר 0.005. השיטה הישנה של 'בדיקה כל 100 ticks' הוחלפה ב-Python 3.2." } },
    { q: { en: "Which workload gets real speedup from plain threads on the default (GIL) build?", he: "איזה workload מקבל האצה אמיתית מ-threads רגילים ב-build הרגיל (עם GIL)?" },
      options: [ { en: "A pure-Python prime sieve", he: "נפה של מספרים ראשוניים ב-Python טהור" }, { en: "Many boto3 calls to S3", he: "הרבה קריאות boto3 ל-S3" }, { en: "Parsing JSON with the stdlib json module", he: "parsing של JSON עם מודול ה-json הסטנדרטי" }, { en: "A recursive Fibonacci", he: "פיבונאצ'י רקורסיבי" } ],
      answer: 1, explain: { en: "Network I/O releases the GIL, so threads overlap the waits. The other three are bytecode-bound.", he: "I/O ברשת משחרר את ה-GIL, אז threads חופפים את ההמתנות. שלושת האחרים תלויים ב-bytecode." } },
    { q: { en: "On Python 3.14 you import a C extension that doesn't declare free-threading support into python3.14t. What happens?", he: "ב-Python 3.14 אתה מייבא ל-python3.14t הרחבת C שלא מצהירה על תמיכה ב-free-threading. מה קורה?" },
      options: [ { en: "ImportError", he: "ImportError" }, { en: "It segfaults on first use", he: "segfault בשימוש הראשון" }, { en: "The GIL is re-enabled for the process, with a RuntimeWarning", he: "ה-GIL נדלק מחדש לכל ה-process, עם RuntimeWarning" }, { en: "Only that module's calls are serialized", he: "רק הקריאות של המודול הזה הופכות לסדרתיות" } ],
      answer: 2, explain: { en: "The interpreter turns the GIL back on globally to stay safe, unless you force PYTHON_GIL=0 (at your own risk).", he: "ה-interpreter מדליק את ה-GIL מחדש לכל ה-process כדי להישאר בטוח, אלא אם כופים PYTHON_GIL=0 (על אחריותך)." } },
    { q: { en: "What changed for multiprocessing on Linux in Python 3.14?", he: "מה השתנה ב-multiprocessing על Linux ב-Python 3.14?" },
      options: [ { en: "fork was removed", he: "fork הוסר" }, { en: "The default start method became forkserver", he: "ה-start method שהוא ברירת המחדל הפך ל-forkserver" }, { en: "Pools now use threads", he: "pools משתמשים עכשיו ב-threads" }, { en: "Pickling is no longer needed", he: "כבר לא צריך pickling" } ],
      answer: 1, explain: { en: "fork is still available but no longer the default, because forking a multi-threaded process can deadlock the child.", he: "fork עדיין קיים אבל כבר לא ברירת המחדל, כי fork ל-process עם כמה threads יכול לתקוע את הילד ב-deadlock." } }
  ],
  related: ["pr-concurrency-parallelism", "runtime-threads-in-containers", "py-asyncio-deep", "py-performance-memory", "py-production-services", "python-web-frameworks"]
});

INFRA.lessons.push({
  id: "py-asyncio-deep",
  track: "python",
  order: 7,
  icon: "🌀",
  level: 3,
  minutes: 18,
  title: { en: "asyncio in Depth: Tasks, TaskGroups, Cancellation and Backpressure", he: "asyncio לעומק: Tasks, TaskGroups, ביטול ו-backpressure" },
  tldr: {
    en: "A coroutine does nothing until it is awaited or wrapped in a Task; TaskGroup gives you structured concurrency (one failure cancels the siblings), CancelledError must always propagate, a Semaphore or a bounded Queue keeps 10k jobs from opening 10k sockets, and one sync call in an async handler freezes the whole process.",
    he: "Coroutine לא עושה כלום עד שעושים לה await או עוטפים אותה ב-Task. TaskGroup נותן structured concurrency (כישלון אחד מבטל את האחים), CancelledError חייב תמיד לעבור הלאה, Semaphore או Queue מוגבל מונעים מ-10k משימות לפתוח 10k sockets, וקריאה סינכרונית אחת בתוך handler אסינכרוני מקפיאה את כל ה-process."
  },
  analogy: {
    en: "The event loop is a single waiter running a busy restaurant. Each table is a Task. The waiter takes an order, hands it to the kitchen (the OS), and moves on; he only comes back when a bell rings. A TaskGroup is a party of eight at one table: if one guest storms out, the waiter clears the whole table and gives the host one bill listing every problem (an ExceptionGroup). A Semaphore is the host at the door letting in only as many guests as there are seats. And a blocking call is the waiter sitting down to eat a three-course meal at table 4 while every other table waves at him.",
    he: "ה-event loop הוא מלצר יחיד שמנהל מסעדה עמוסה. כל שולחן הוא Task. המלצר לוקח הזמנה, מעביר למטבח (מערכת ההפעלה) וממשיך הלאה, וחוזר רק כשהפעמון מצלצל. TaskGroup זה שולחן של שמונה סועדים: אם אורח אחד יוצא בכעס, המלצר מפנה את כל השולחן ומגיש למארח חשבון אחד עם כל הבעיות (ExceptionGroup). Semaphore הוא המארחת בכניסה שמכניסה רק כמה אורחים שיש כיסאות. וקריאה חוסמת היא המלצר שמתיישב לאכול ארוחה של שלוש מנות בשולחן 4 בזמן שכל שאר השולחנות מנופפים לו."
  },
  sections: [
    {
      h: { en: "Coroutines, Tasks and what the loop really schedules", he: "Coroutines, Tasks ומה ה-loop באמת מתזמן" },
      body: {
        en: `<p>This lesson assumes the general event-loop model (<a href="#/lesson/pr-event-loop">the event loop</a>) and the cross-language async traps (<a href="#/lesson/pr-async-await">async/await</a>). Here is what is specific to Python.</p>
<ul>
<li>Calling <code>fetch(url)</code> on an <code>async def</code> returns a <strong>coroutine object</strong>. Nothing runs. Forget the <code>await</code> and you get <code>RuntimeWarning: coroutine 'fetch' was never awaited</code>.</li>
<li><code>await coro</code> runs it <em>inline</em>, in the current task. Three awaits in a row are sequential.</li>
<li><code>asyncio.create_task(coro)</code> wraps it in a <strong>Task</strong> and schedules it on the loop now. That is how you get concurrency.</li>
<li>The loop keeps only a <strong>weak reference</strong> to tasks. A fire-and-forget <code>create_task(...)</code> with no saved reference can be garbage-collected mid-flight. Keep tasks in a set, or better, in a TaskGroup.</li>
</ul>
<pre>background = set()
t = asyncio.create_task(send_audit_event(evt))
background.add(t)
t.add_done_callback(background.discard)       # the pattern from the asyncio docs</pre>
<p>Under the hood a Task drives the coroutine with <code>coro.send(None)</code> until it yields a Future (a socket not ready yet); the task parks, the selector (<code>epoll</code> on Linux) wakes it when the fd is readable, and the loop calls <code>send</code> again. Everything between two <code>await</code>s runs without interruption on the single loop thread, which is both why you rarely need locks and why one slow step stalls everyone.</p>
<p>Since 3.12 you can opt into <code>asyncio.eager_task_factory</code>: a task starts running synchronously until its first real suspension, which saves a loop iteration when results are often cached. 3.14 adds live introspection: <code>python -m asyncio ps &lt;PID&gt;</code> and <code>python -m asyncio pstree &lt;PID&gt;</code> list a running process's tasks and what each one awaits.</p>`,
        he: `<p>השיעור הזה מניח שאתה מכיר את המודל הכללי (<a href="#/lesson/pr-event-loop">ה-event loop</a>) ואת המלכודות של async בכל השפות (<a href="#/lesson/pr-async-await">async/await</a>). כאן רק מה שייחודי ל-Python.</p>
<ul>
<li>קריאה ל-<code>fetch(url)</code> על פונקציית <code>async def</code> מחזירה <strong>אובייקט coroutine</strong>. שום דבר לא רץ. אם שוכחים את ה-<code>await</code> מקבלים <code>RuntimeWarning: coroutine 'fetch' was never awaited</code>.</li>
<li><code>await coro</code> מריץ אותה <em>inline</em>, בתוך ה-task הנוכחי. שלושה awaits ברצף הם סדרתיים.</li>
<li><code>asyncio.create_task(coro)</code> עוטף אותה ב-<strong>Task</strong> ומתזמן אותה על ה-loop מיד. ככה מקבלים concurrency.</li>
<li>ה-loop מחזיק רק <strong>weak reference</strong> ל-tasks. <code>create_task(...)</code> בסגנון "שגר ושכח" בלי לשמור reference יכול להיאסף ב-GC באמצע הריצה. שומרים את ה-tasks ב-set, או עדיף ב-TaskGroup.</li>
</ul>
<pre>background = set()
t = asyncio.create_task(send_audit_event(evt))
background.add(t)
t.add_done_callback(background.discard)       # the pattern from the asyncio docs</pre>
<p>מתחת למכסה Task מריץ את ה-coroutine עם <code>coro.send(None)</code> עד שהיא מחזירה Future (socket שעוד לא מוכן). ה-task נעצר, ה-selector (<code>epoll</code> ב-Linux) מעיר אותו כשה-fd מוכן לקריאה, וה-loop קורא שוב ל-<code>send</code>. כל מה שבין שני <code>await</code> רץ בלי הפרעה על ה-thread היחיד של ה-loop. בגלל זה כמעט לא צריך locks, ובגלל זה צעד איטי אחד תוקע את כולם.</p>
<p>מגרסה 3.12 אפשר לבחור ב-<code>asyncio.eager_task_factory</code>: ה-task מתחיל לרוץ באופן סינכרוני עד ההשהיה האמיתית הראשונה, וזה חוסך סיבוב של ה-loop כשהתוצאה בדרך כלל ב-cache. ב-3.14 נוספה בדיקה חיה: <code>python -m asyncio ps &lt;PID&gt;</code> ו-<code>python -m asyncio pstree &lt;PID&gt;</code> מציגים את ה-tasks של process שרץ ועל מה כל אחד מחכה.</p>`
      }
    },
    {
      h: { en: "TaskGroup vs gather, ExceptionGroup and except*", he: "TaskGroup מול gather, ExceptionGroup ו-except*" },
      body: {
        en: `<pre>async def handler(user_id):
    async with asyncio.TaskGroup() as tg:             # 3.11+
        profile = tg.create_task(get_profile(user_id))
        orders  = tg.create_task(get_orders(user_id))
        recs    = tg.create_task(get_recs(user_id))
    # here all three are done (or the block raised)
    return merge(profile.result(), orders.result(), recs.result())</pre>
<table>
<tr><th></th><th><code>asyncio.gather(a, b, c)</code></th><th><code>asyncio.TaskGroup</code></th></tr>
<tr><td>One child raises</td><td>First exception propagates to the caller; <strong>the others keep running</strong>, orphaned</td><td>All siblings are <strong>cancelled</strong>, the block waits for them, then raises</td></tr>
<tr><td>Several raise</td><td>You see only the first</td><td>You get all of them in an <code>ExceptionGroup</code></td></tr>
<tr><td>Caller is cancelled</td><td>Children are cancelled</td><td>Children are cancelled</td></tr>
<tr><td>Partial results wanted</td><td><code>return_exceptions=True</code> gives a list of results/exceptions</td><td>Catch errors inside each child coroutine</td></tr>
</table>
<p>That is <strong>structured concurrency</strong>: no task outlives the block that started it, so there are no zombie requests still hammering a downstream after the user got a 500. Handle the group with <code>except*</code> (PEP 654), which matches by type inside the group:</p>
<pre>try:
    async with asyncio.TaskGroup() as tg:
        for host in hosts:
            tg.create_task(probe(host))
except* TimeoutError as eg:
    log.warning("timeouts", count=len(eg.exceptions))
except* ConnectionError as eg:
    for e in eg.exceptions: log.error("conn", err=str(e))</pre>
<blockquote>⚠️ Production tip: if you <em>want</em> best-effort fan-out (probe 300 hosts, report the failures), a TaskGroup is the wrong tool on its own: one failure cancels the other 299. Catch inside the child (<code>async def safe_probe(h): try: ... except Exception as e: return e</code>) or use <code>gather(..., return_exceptions=True)</code>.</blockquote>`,
        he: `<pre>async def handler(user_id):
    async with asyncio.TaskGroup() as tg:             # 3.11+
        profile = tg.create_task(get_profile(user_id))
        orders  = tg.create_task(get_orders(user_id))
        recs    = tg.create_task(get_recs(user_id))
    # here all three are done (or the block raised)
    return merge(profile.result(), orders.result(), recs.result())</pre>
<table>
<tr><th></th><th><code>asyncio.gather(a, b, c)</code></th><th><code>asyncio.TaskGroup</code></th></tr>
<tr><td>ילד אחד זורק שגיאה</td><td>ה-exception הראשון עולה לקורא; <strong>האחרים ממשיכים לרוץ</strong>, יתומים</td><td>כל האחים <strong>מבוטלים</strong>, הבלוק מחכה להם ואז זורק</td></tr>
<tr><td>כמה זורקים</td><td>רואים רק את הראשון</td><td>מקבלים את כולם ב-<code>ExceptionGroup</code></td></tr>
<tr><td>הקורא בוטל</td><td>הילדים מבוטלים</td><td>הילדים מבוטלים</td></tr>
<tr><td>רוצים תוצאות חלקיות</td><td><code>return_exceptions=True</code> מחזיר רשימה של תוצאות ו-exceptions</td><td>תופסים שגיאות בתוך כל coroutine של ילד</td></tr>
</table>
<p>זה <strong>structured concurrency</strong>: אף task לא חי יותר מהבלוק שהתחיל אותו, אז אין בקשות זומבי שממשיכות להפציץ שירות downstream אחרי שהמשתמש כבר קיבל 500. מטפלים בקבוצה עם <code>except*</code> (PEP 654), שמתאים לפי סוג בתוך הקבוצה:</p>
<pre>try:
    async with asyncio.TaskGroup() as tg:
        for host in hosts:
            tg.create_task(probe(host))
except* TimeoutError as eg:
    log.warning("timeouts", count=len(eg.exceptions))
except* ConnectionError as eg:
    for e in eg.exceptions: log.error("conn", err=str(e))</pre>
<blockquote>⚠️ טיפ לפרודקשן: אם אתה <em>רוצה</em> fan-out של best-effort (לבדוק 300 hosts ולדווח על הכישלונות), TaskGroup לבד הוא הכלי הלא נכון: כישלון אחד מבטל את 299 האחרים. תופסים בתוך הילד (<code>async def safe_probe(h): try: ... except Exception as e: return e</code>) או משתמשים ב-<code>gather(..., return_exceptions=True)</code>.</blockquote>`
      }
    },
    {
      h: { en: "Cancellation and timeouts: CancelledError must propagate", he: "ביטול ו-timeouts: CancelledError חייב לעבור הלאה" },
      body: {
        en: `<p><code>task.cancel()</code> doesn't kill anything. It schedules a <code>CancelledError</code> to be <em>thrown into</em> the coroutine at its next <code>await</code>. The coroutine can run cleanup in <code>finally</code>, and then the error must keep going up. Since 3.8 <code>CancelledError</code> inherits from <code>BaseException</code>, so <code>except Exception</code> doesn't swallow it, but a bare <code>except:</code> or <code>except BaseException</code> does.</p>
<pre># WRONG: swallows cancellation. TaskGroup and asyncio.timeout() now hang or misbehave.
try:
    await client.get(url)
except BaseException:
    log.exception("failed")

# RIGHT
try:
    await client.get(url)
except asyncio.CancelledError:
    await release_lease()          # quick cleanup only
    raise                          # always re-raise
except Exception:
    log.exception("failed")</pre>
<p><strong>Timeouts</strong> (3.11+) are built on cancellation:</p>
<pre>async with asyncio.timeout(2.0):          # raises TimeoutError (the builtin) after 2 s
    data = await fetch_all()

async with asyncio.timeout_at(deadline):  # propagate one request deadline through many calls
    ...
# asyncio.wait_for(coro, 2.0) is equivalent and since 3.12 is implemented with timeout()</pre>
<p>Inside the block the timeout cancels the current task, catches the resulting <code>CancelledError</code> at the block boundary and converts it to <code>TimeoutError</code>. If your code swallowed the cancellation, the timeout fires and nothing stops. Use <code>asyncio.shield(coro)</code> only for work that must finish even if the caller gives up (writing an audit record), and give it its own timeout.</p>
<blockquote>💡 Real world: on SIGTERM, uvicorn stops accepting connections and waits for in-flight requests; anything still running after <code>--timeout-graceful-shutdown</code> gets cancelled. A handler that swallows CancelledError keeps the Pod alive until Kubernetes sends SIGKILL at <code>terminationGracePeriodSeconds</code>.</blockquote>`,
        he: `<p><code>task.cancel()</code> לא הורג שום דבר. הוא מתזמן <code>CancelledError</code> ש-<em>ייזרק לתוך</em> ה-coroutine ב-<code>await</code> הבא שלה. ה-coroutine יכולה לבצע ניקוי ב-<code>finally</code>, ואחר כך השגיאה חייבת להמשיך לעלות. מגרסה 3.8 <code>CancelledError</code> יורש מ-<code>BaseException</code>, אז <code>except Exception</code> לא בולע אותו, אבל <code>except:</code> ריק או <code>except BaseException</code> כן.</p>
<pre># WRONG: swallows cancellation. TaskGroup and asyncio.timeout() now hang or misbehave.
try:
    await client.get(url)
except BaseException:
    log.exception("failed")

# RIGHT
try:
    await client.get(url)
except asyncio.CancelledError:
    await release_lease()          # quick cleanup only
    raise                          # always re-raise
except Exception:
    log.exception("failed")</pre>
<p><strong>Timeouts</strong> (מגרסה 3.11) בנויים על ביטול:</p>
<pre>async with asyncio.timeout(2.0):          # raises TimeoutError (the builtin) after 2 s
    data = await fetch_all()

async with asyncio.timeout_at(deadline):  # propagate one request deadline through many calls
    ...
# asyncio.wait_for(coro, 2.0) is equivalent and since 3.12 is implemented with timeout()</pre>
<p>בתוך הבלוק ה-timeout מבטל את ה-task הנוכחי, תופס את ה-<code>CancelledError</code> בגבול הבלוק וממיר אותו ל-<code>TimeoutError</code>. אם הקוד שלך בלע את הביטול, ה-timeout קופץ ושום דבר לא נעצר. משתמשים ב-<code>asyncio.shield(coro)</code> רק לעבודה שחייבת להסתיים גם אם הקורא ויתר (כתיבת רשומת audit), ונותנים לה timeout משלה.</p>
<blockquote>💡 מהשטח: ב-SIGTERM uvicorn מפסיק לקבל connections ומחכה לבקשות שבדרך; מה שעדיין רץ אחרי <code>--timeout-graceful-shutdown</code> מבוטל. handler שבולע CancelledError משאיר את ה-Pod חי עד ש-Kubernetes שולח SIGKILL אחרי <code>terminationGracePeriodSeconds</code>.</blockquote>`
      }
    },
    {
      h: { en: "The one blocking call that freezes everything, and how to find it", he: "הקריאה החוסמת האחת שמקפיאה הכל, ואיך מוצאים אותה" },
      body: {
        en: `<p>Classic offenders inside <code>async def</code>: <code>requests.get</code>, <code>time.sleep</code>, <code>boto3</code>, <code>psycopg2</code> / sync SQLAlchemy, <code>json.loads</code> on a 30 MB body, <code>bcrypt</code>, pandas, reading a big file with <code>open()</code>, DNS via <code>socket.gethostbyname</code>. Each blocks the only thread, so <em>every</em> request in that process waits, including <code>/healthz</code>.</p>
<p><strong>Find it:</strong></p>
<ul>
<li><strong>Debug mode</strong> in staging: <code>PYTHONASYNCIODEBUG=1</code> or <code>asyncio.run(main(), debug=True)</code>. Any step longer than <code>loop.slow_callback_duration</code> (default 100 ms) logs <code>Executing &lt;Task pending name='Task-42' coro=&lt;get_report() running at app.py:88&gt;&gt; took 1.204 seconds</code>. It also reports never-awaited coroutines and non-thread-safe calls.</li>
<li><strong>py-spy dump</strong> on the live process: if the <code>MainThread</code> stack shows <code>ssl.read</code> under <code>requests/adapters.py</code> under your handler, you found it.</li>
<li><strong>Loop lag metric</strong>: a task that does <code>await asyncio.sleep(0.5)</code> and records how late it woke up. Lag above ~50 ms in production means something is blocking.</li>
</ul>
<p><strong>Fix it:</strong></p>
<pre># 1. a real async library
client = httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=1.0),
                           limits=httpx.Limits(max_connections=100, max_keepalive_connections=20))
# 2. push sync / CPU work off the loop
rows = await asyncio.to_thread(legacy_db.fetch_report, user_id)   # default pool: min(32, CPUs + 4)
# 3. CPU-heavy: a process pool, so the GIL isn't held by the loop's process
result = await loop.run_in_executor(process_pool, parse_big_json, raw)
# 4. or in FastAPI: declare the endpoint as plain def, it runs in the threadpool</pre>
<p>Sync DB drivers in async apps: use <code>asyncpg</code> or <code>psycopg</code> 3's async API, SQLAlchemy 2.0's <code>AsyncSession</code>, or keep a sync driver behind <code>to_thread</code> with a pool sized to match the thread count. Note that <code>to_thread</code> still competes for the GIL: it unblocks the loop for I/O, but pure-Python CPU work in a thread still slows the loop down.</p>`,
        he: `<p>החשודים הקבועים בתוך <code>async def</code>: <code>requests.get</code>, <code>time.sleep</code>, <code>boto3</code>, <code>psycopg2</code> / SQLAlchemy סינכרוני, <code>json.loads</code> על body של 30 MB, <code>bcrypt</code>, pandas, קריאת קובץ גדול עם <code>open()</code>, DNS דרך <code>socket.gethostbyname</code>. כל אחד מהם חוסם את ה-thread היחיד, אז <em>כל</em> בקשה ב-process הזה מחכה, כולל <code>/healthz</code>.</p>
<p><strong>איך מוצאים:</strong></p>
<ul>
<li><strong>Debug mode</strong> ב-staging: <code>PYTHONASYNCIODEBUG=1</code> או <code>asyncio.run(main(), debug=True)</code>. כל צעד שלוקח יותר מ-<code>loop.slow_callback_duration</code> (ברירת מחדל 100 ms) נרשם כ-<code>Executing &lt;Task pending name='Task-42' coro=&lt;get_report() running at app.py:88&gt;&gt; took 1.204 seconds</code>. הוא גם מדווח על coroutines שאף אחד לא עשה להן await ועל קריאות שאינן thread-safe.</li>
<li><strong>py-spy dump</strong> על ה-process החי: אם ה-stack של ה-<code>MainThread</code> מראה <code>ssl.read</code> מתחת ל-<code>requests/adapters.py</code> מתחת ל-handler שלך, מצאת.</li>
<li><strong>מטריקת loop lag</strong>: task שעושה <code>await asyncio.sleep(0.5)</code> ומודד באיזה איחור הוא התעורר. lag מעל ~50 ms בפרודקשן אומר שמשהו חוסם.</li>
</ul>
<p><strong>איך מתקנים:</strong></p>
<pre># 1. a real async library
client = httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=1.0),
                           limits=httpx.Limits(max_connections=100, max_keepalive_connections=20))
# 2. push sync / CPU work off the loop
rows = await asyncio.to_thread(legacy_db.fetch_report, user_id)   # default pool: min(32, CPUs + 4)
# 3. CPU-heavy: a process pool, so the GIL isn't held by the loop's process
result = await loop.run_in_executor(process_pool, parse_big_json, raw)
# 4. or in FastAPI: declare the endpoint as plain def, it runs in the threadpool</pre>
<p>Drivers סינכרוניים של DB באפליקציה אסינכרונית: משתמשים ב-<code>asyncpg</code> או ב-API האסינכרוני של <code>psycopg</code> 3, ב-<code>AsyncSession</code> של SQLAlchemy 2.0, או משאירים driver סינכרוני מאחורי <code>to_thread</code> עם pool בגודל שמתאים למספר ה-threads. שים לב ש-<code>to_thread</code> עדיין מתחרה על ה-GIL: הוא משחרר את ה-loop ל-I/O, אבל עבודת CPU ב-Python טהור בתוך thread עדיין מאטה את ה-loop.</p>`
      }
    },
    {
      h: { en: "Bounded concurrency and backpressure: 10,000 URLs without 10,000 sockets", he: "concurrency מוגבל ו-backpressure: 10,000 כתובות בלי 10,000 sockets" },
      body: {
        en: `<p><code>gather(*[fetch(u) for u in urls])</code> with 10,000 URLs creates 10,000 tasks at once. Without limits that is 10,000 sockets (hitting <code>ulimit -n</code> 1024: <code>OSError: [Errno 24] Too many open files</code>), a self-inflicted DDoS on the target, and thousands of 429s. Two tools fix it.</p>
<p><strong>A Semaphore</strong> caps how many are in flight:</p>
<pre>sem = asyncio.Semaphore(50)
async def fetch(client, url):
    async with sem:                                  # at most 50 at a time
        r = await client.get(url)
        return url, r.status_code

async def main(urls):
    limits = httpx.Limits(max_connections=50)        # match the pool to the semaphore
    async with httpx.AsyncClient(limits=limits, timeout=10) as client:
        async with asyncio.TaskGroup() as tg:
            tasks = [tg.create_task(fetch(client, u)) for u in urls]
    return [t.result() for t in tasks]</pre>
<p>This still allocates 10,000 Task objects (~1-2 KB each, fine). For a million items, or a stream with no end, use <strong>a bounded queue with N workers</strong>; <code>await q.put()</code> blocks the producer when the queue is full, which is backpressure:</p>
<pre>async def worker(q, client, out):
    while True:
        url = await q.get()
        try:
            out.append(await fetch(client, url))
        finally:
            q.task_done()

async def crawl(url_stream, n=50):
    q = asyncio.Queue(maxsize=200)                   # producer waits when 200 are pending
    out = []
    async with httpx.AsyncClient(timeout=10) as client, asyncio.TaskGroup() as tg:
        workers = [tg.create_task(worker(q, client, out)) for _ in range(n)]
        async for url in url_stream:
            await q.put(url)
        await q.join()                               # all processed
        for w in workers: w.cancel()                 # (3.13+: q.shutdown() instead)
    return out</pre>
<p><strong>Event loop and pools:</strong> <code>uvloop</code> (libuv-based, <code>uvloop.run(main())</code>) typically cuts loop overhead 2-4× and is what <code>uvicorn[standard]</code> uses. Share <em>one</em> client per process: httpx defaults to 100 connections / 20 keep-alive, aiohttp's <code>TCPConnector</code> to <code>limit=100</code> with no per-host cap. A new <code>AsyncClient</code> per request means a new TCP+TLS handshake (~20-50 ms) every time.</p>`,
        he: `<p><code>gather(*[fetch(u) for u in urls])</code> עם 10,000 כתובות יוצר 10,000 tasks בבת אחת. בלי מגבלות זה 10,000 sockets (נתקלים ב-<code>ulimit -n</code> של 1024: <code>OSError: [Errno 24] Too many open files</code>), התקפת DDoS עצמית על היעד, ואלפי תשובות 429. שני כלים פותרים את זה.</p>
<p><strong>Semaphore</strong> מגביל כמה רצות במקביל:</p>
<pre>sem = asyncio.Semaphore(50)
async def fetch(client, url):
    async with sem:                                  # at most 50 at a time
        r = await client.get(url)
        return url, r.status_code

async def main(urls):
    limits = httpx.Limits(max_connections=50)        # match the pool to the semaphore
    async with httpx.AsyncClient(limits=limits, timeout=10) as client:
        async with asyncio.TaskGroup() as tg:
            tasks = [tg.create_task(fetch(client, u)) for u in urls]
    return [t.result() for t in tasks]</pre>
<p>זה עדיין יוצר 10,000 אובייקטי Task (כ-1-2 KB כל אחד, בסדר). למיליון פריטים, או לזרם שאין לו סוף, משתמשים ב-<strong>תור מוגבל עם N workers</strong>; <code>await q.put()</code> עוצר את ה-producer כשהתור מלא, וזה backpressure:</p>
<pre>async def worker(q, client, out):
    while True:
        url = await q.get()
        try:
            out.append(await fetch(client, url))
        finally:
            q.task_done()

async def crawl(url_stream, n=50):
    q = asyncio.Queue(maxsize=200)                   # producer waits when 200 are pending
    out = []
    async with httpx.AsyncClient(timeout=10) as client, asyncio.TaskGroup() as tg:
        workers = [tg.create_task(worker(q, client, out)) for _ in range(n)]
        async for url in url_stream:
            await q.put(url)
        await q.join()                               # all processed
        for w in workers: w.cancel()                 # (3.13+: q.shutdown() instead)
    return out</pre>
<p><strong>ה-event loop וה-pools:</strong> <code>uvloop</code> (מבוסס libuv, <code>uvloop.run(main())</code>) מקטין בדרך כלל את התקורה של ה-loop פי 2-4, והוא מה ש-<code>uvicorn[standard]</code> משתמש בו. משתפים client <em>אחד</em> לכל process: ב-httpx ברירת המחדל היא 100 connections ו-20 keep-alive, ב-<code>TCPConnector</code> של aiohttp זה <code>limit=100</code> בלי הגבלה לכל host. <code>AsyncClient</code> חדש לכל בקשה אומר handshake חדש של TCP ו-TLS (~20-50 ms) בכל פעם.</p>`
      }
    }
  ],
  diagram: `one event loop thread (per process)
 ready queue: [Task A] [Task B] [Task C]
      |  run until next await
      v
 Task A -- await sock.recv --> parks on Future --> epoll waits on fd
 Task B -- await q.put (full) -> parks until a worker q.get()s   (backpressure)
 Task C -- requests.get() ----> BLOCKS THE THREAD: A, B, /healthz all wait

 TaskGroup:  [child1 ok] [child2 raises] --> cancel child3 --> wait --> ExceptionGroup`,
  handsOn: [
    { cmd: "PYTHONASYNCIODEBUG=1 python -c \"import asyncio,time\nasync def bad(): time.sleep(0.3)\nasyncio.run(bad())\"", what: { en: "Debug mode catches a blocking call: look for 'Executing &lt;Task ...&gt; took 0.30x seconds' in the output.", he: "Debug mode תופס קריאה חוסמת: לחפש בפלט 'Executing &lt;Task ...&gt; took 0.30x seconds'." } },
    { cmd: "python -c \"import asyncio\nasync def boom(i):\n    await asyncio.sleep(0.1*i)\n    raise ValueError(i)\nasync def main():\n    try:\n        async with asyncio.TaskGroup() as tg:\n            [tg.create_task(boom(i)) for i in (1,1,5)]\n    except* ValueError as eg:\n        print('caught', eg.exceptions)\nasyncio.run(main())\"", what: { en: "See structured concurrency: two children fail together, the slow third is cancelled, and except* receives both errors.", he: "לראות structured concurrency: שני ילדים נכשלים יחד, השלישי האיטי מבוטל, ו-except* מקבל את שתי השגיאות." } },
    { cmd: "py-spy dump --pid $(pgrep -f uvicorn | head -1)", what: { en: "On a live service: if MainThread sits in requests/ssl/json frames under your handler, the loop is blocked right now.", he: "על שירות חי: אם ה-MainThread נמצא ב-frames של requests/ssl/json מתחת ל-handler שלך, ה-loop חסום ממש עכשיו." } },
    { cmd: "python -m asyncio pstree $(pgrep -f uvicorn | head -1)", what: { en: "Python 3.14+: print the live task tree of a running asyncio process (who awaits whom).", he: "Python 3.14 ומעלה: מדפיס את עץ ה-tasks החי של process אסינכרוני שרץ (מי מחכה למי)." } }
  ],
  mnemonic: {
    en: "\"Create, Group, Bound, Re-raise, Never block\": create_task for concurrency, TaskGroup for safety, Semaphore/Queue for limits, always re-raise CancelledError, never call sync I/O on the loop.",
    he: "\"יוצרים, מקבצים, מגבילים, זורקים הלאה, לא חוסמים\": create_task בשביל concurrency, TaskGroup בשביל בטיחות, Semaphore/Queue בשביל מגבלות, תמיד לזרוק הלאה CancelledError, ואף פעם לא I/O סינכרוני על ה-loop."
  },
  pitfalls: [
    { en: "Fire-and-forget create_task without keeping a reference: the task can be garbage-collected mid-run and its exception is only logged at shutdown ('Task exception was never retrieved').", he: "create_task בסגנון שגר ושכח בלי לשמור reference: ה-task יכול להיאסף ב-GC באמצע, וה-exception שלו נרשם רק בכיבוי ('Task exception was never retrieved')." },
    { en: "Catching BaseException (or a bare except) around awaits: it swallows CancelledError, so timeouts, TaskGroup cancellation and graceful shutdown stop working.", he: "לתפוס BaseException (או except ריק) סביב awaits: זה בולע את CancelledError, ואז timeouts, ביטול של TaskGroup ו-graceful shutdown מפסיקים לעבוד." },
    { en: "Using TaskGroup for best-effort fan-out: one failing host cancels the whole batch. Catch per child or use gather(return_exceptions=True).", he: "להשתמש ב-TaskGroup ל-fan-out של best-effort: host אחד שנכשל מבטל את כל ה-batch. תופסים בכל ילד או משתמשים ב-gather(return_exceptions=True)." },
    { en: "A Semaphore of 50 in front of a client whose pool allows 10: 40 tasks wait inside the pool with their timeouts ticking. Size the semaphore and the connection pool together.", he: "Semaphore של 50 מול client שה-pool שלו מאפשר 10: 40 tasks מחכים בתוך ה-pool וה-timeouts שלהם רצים. קובעים את גודל ה-semaphore וה-connection pool ביחד." }
  ],
  interview: [
    { q: { en: "What's the difference between asyncio.gather and TaskGroup when one task fails?", he: "מה ההבדל בין asyncio.gather ל-TaskGroup כש-task אחד נכשל?" },
      a: { en: "gather propagates the first exception to the awaiting caller but leaves the other tasks running unsupervised; their later exceptions are lost. TaskGroup cancels all remaining siblings, waits for them to finish, and raises an ExceptionGroup with every non-cancellation error, handled with except*. TaskGroup guarantees no task outlives the block: structured concurrency. I use gather(return_exceptions=True) when I explicitly want partial results.", he: "gather מעביר את ה-exception הראשון לקורא שמחכה, אבל משאיר את שאר ה-tasks רצים בלי השגחה, וה-exceptions המאוחרים שלהם הולכים לאיבוד. TaskGroup מבטל את כל האחים שנשארו, מחכה שיסתיימו, וזורק ExceptionGroup עם כל השגיאות שאינן ביטול, ומטפלים בהן עם except*. TaskGroup מבטיח שאף task לא חי יותר מהבלוק: structured concurrency. אני משתמש ב-gather(return_exceptions=True) כשאני רוצה במפורש תוצאות חלקיות." } },
    { q: { en: "Your async service's p99 jumps for every endpoint at once, CPU is moderate. How do you find the cause?", he: "ה-p99 של השירות האסינכרוני שלך קופץ בכל ה-endpoints בבת אחת, וה-CPU בינוני. איך מוצאים את הסיבה?" },
      a: { en: "All endpoints slowing together, including trivial ones, points to the event loop being blocked. I'd py-spy dump the worker a few times to see what MainThread is executing (a sync HTTP client, a sync DB driver, big json.loads), check the loop-lag metric if we have one, and reproduce in staging with PYTHONASYNCIODEBUG=1, which logs every step over 100 ms with the coroutine and line. Fix with an async library, asyncio.to_thread for sync I/O, a process pool or queue for CPU work, or making the endpoint a plain def in FastAPI.", he: "כל ה-endpoints מאטים ביחד, כולל טריוויאליים, מצביע על event loop חסום. הייתי עושה py-spy dump ל-worker כמה פעמים כדי לראות מה ה-MainThread מריץ (HTTP client סינכרוני, driver סינכרוני ל-DB, json.loads ענק), בודק מטריקת loop lag אם יש, ומשחזר ב-staging עם PYTHONASYNCIODEBUG=1, שרושם כל צעד מעל 100 ms עם ה-coroutine והשורה. מתקנים עם ספרייה אסינכרונית, asyncio.to_thread ל-I/O סינכרוני, process pool או תור לעבודת CPU, או הפיכת ה-endpoint ל-def רגיל ב-FastAPI." } },
    { q: { en: "How would you fetch 1 million URLs with asyncio on one machine?", he: "איך היית מוריד מיליון כתובות עם asyncio על מכונה אחת?" },
      a: { en: "Not by creating a million tasks. A bounded asyncio.Queue (maxsize a few hundred) fed by a producer that streams URLs, N workers (say 100-200, tuned to the target's rate limit and my ulimit), one shared httpx/aiohttp client with a pool matching N, per-request timeouts, retries with backoff and jitter on 429/5xx, results streamed to disk rather than held in memory, and uvloop. Maybe several processes (one loop each) if parsing becomes CPU-bound. Per-host limits so one slow domain doesn't hog all workers.", he: "לא ליצור מיליון tasks. asyncio.Queue מוגבל (maxsize של כמה מאות) שמוזן מ-producer שמזרים כתובות, N workers (נגיד 100-200, לפי ה-rate limit של היעד וה-ulimit שלי), client משותף אחד של httpx/aiohttp עם pool בגודל N, timeout לכל בקשה, retries עם backoff ו-jitter על 429/5xx, תוצאות שנכתבות לדיסק תוך כדי ולא נשמרות בזיכרון, ו-uvloop. אולי כמה processes (loop לכל אחד) אם ה-parsing הופך ל-CPU-bound. מגבלה לכל host כדי שדומיין איטי אחד לא יתפוס את כל ה-workers." } }
  ],
  quiz: [
    { q: { en: "You call fetch(url) on an async def without await or create_task. What runs?", he: "אתה קורא ל-fetch(url) על async def בלי await ובלי create_task. מה רץ?" },
      options: [ { en: "fetch runs in the background", he: "fetch רץ ברקע" }, { en: "Nothing; you get a coroutine object and later a 'never awaited' warning", he: "כלום; מקבלים אובייקט coroutine ואחר כך אזהרת 'never awaited'" }, { en: "fetch runs synchronously", he: "fetch רץ באופן סינכרוני" }, { en: "A thread is started", he: "מתחיל thread" } ],
      answer: 1, explain: { en: "Coroutines are lazy. Only await (inline) or a Task (scheduled) drives them.", he: "Coroutines הן עצלות. רק await (inline) או Task (מתוזמן) מריצים אותן." } },
    { q: { en: "Inside a TaskGroup one child raises ValueError. What happens to the other children?", he: "בתוך TaskGroup ילד אחד זורק ValueError. מה קורה לשאר הילדים?" },
      options: [ { en: "They keep running", he: "ממשיכים לרוץ" }, { en: "They are cancelled, awaited, and the group raises an ExceptionGroup", he: "מבוטלים, ממתינים להם, והקבוצה זורקת ExceptionGroup" }, { en: "The process exits", he: "ה-process יוצא" }, { en: "They are restarted", he: "מופעלים מחדש" } ],
      answer: 1, explain: { en: "That's structured concurrency: no orphaned tasks, all errors reported together.", he: "זה structured concurrency: אין tasks יתומים, וכל השגיאות מדווחות יחד." } },
    { q: { en: "Why must you re-raise asyncio.CancelledError after cleanup?", he: "למה חייבים לזרוק הלאה את asyncio.CancelledError אחרי ניקוי?" },
      options: [ { en: "Otherwise it leaks memory", he: "אחרת יש דליפת זיכרון" }, { en: "Timeouts, TaskGroup and shutdown rely on it reaching them; swallowing it leaves work running", he: "Timeouts, TaskGroup וכיבוי מסתמכים על כך שהוא מגיע אליהם; בליעה משאירה עבודה רצה" }, { en: "Python requires it syntactically", he: "Python דורש את זה תחבירית" }, { en: "It isn't necessary", he: "זה לא נחוץ" } ],
      answer: 1, explain: { en: "asyncio.timeout() converts the CancelledError to TimeoutError at its boundary; if your code eats it, nothing stops.", he: "asyncio.timeout() ממיר את ה-CancelledError ל-TimeoutError בגבול שלו; אם הקוד שלך בולע אותו, שום דבר לא נעצר." } },
    { q: { en: "What gives backpressure to a producer feeding async workers?", he: "מה נותן backpressure ל-producer שמזין workers אסינכרוניים?" },
      options: [ { en: "asyncio.Queue() with no maxsize", he: "asyncio.Queue() בלי maxsize" }, { en: "asyncio.Queue(maxsize=200) and await q.put()", he: "asyncio.Queue(maxsize=200) עם await q.put()" }, { en: "asyncio.gather on all items", he: "asyncio.gather על כל הפריטים" }, { en: "uvloop", he: "uvloop" } ],
      answer: 1, explain: { en: "put() suspends the producer while the queue is full, so it can't run ahead of the consumers.", he: "put() משהה את ה-producer כל עוד התור מלא, אז הוא לא יכול לרוץ לפני הצרכנים." } }
  ],
  related: ["pr-event-loop", "pr-async-await", "py-gil-free-threading", "py-production-services", "python-web-frameworks", "py-iterators-generators-decorators"]
});

INFRA.lessons.push({
  id: "py-performance-memory",
  track: "python",
  order: 8,
  icon: "🔬",
  level: 3,
  minutes: 17,
  title: { en: "Python Performance and Memory: Profiling, Leaks and Real Speedups", he: "ביצועים וזיכרון ב-Python: profiling, דליפות והאצות אמיתיות" },
  tldr: {
    en: "CPython frees most objects instantly by refcount and sweeps cycles with a generational GC, but its allocator rarely gives memory back, so RSS climbs and stays; find leaks with tracemalloc diffs or memray, find slowness with py-spy on the live process, and only then reach for better data structures, NumPy/Polars, or Rust.",
    he: "CPython משחרר את רוב האובייקטים מיד לפי refcount ומנקה מעגלים עם GC דורי, אבל ה-allocator שלו כמעט לא מחזיר זיכרון למערכת, אז ה-RSS עולה ונשאר. דליפות מוצאים עם השוואת snapshots של tracemalloc או עם memray, איטיות מוצאים עם py-spy על ה-process החי, ורק אז עוברים למבני נתונים טובים יותר, NumPy/Polars או Rust."
  },
  analogy: {
    en: "CPython memory is a hotel. Refcounting is housekeeping: the moment a guest checks out, the room is cleaned. The cycle GC is the weekly inspection for guests who only vouch for each other and haven't paid in months. pymalloc rents whole floors (arenas) from the city and only returns a floor when every single room on it is empty, so one long-staying guest on floor 7 keeps the entire floor on the bill. That is why your Python worker's RSS never shrinks back.",
    he: "הזיכרון של CPython הוא מלון. Refcounting הוא משק הבית: ברגע שאורח עושה check-out, החדר מנוקה. ה-GC של המעגלים הוא הביקורת השבועית שמחפשת אורחים שרק ממליצים אחד על השני ולא שילמו חודשים. pymalloc שוכר קומות שלמות (arenas) מהעירייה ומחזיר קומה רק כשכל חדר בה ריק, אז אורח אחד שנשאר הרבה זמן בקומה 7 משאיר את כל הקומה על החשבון. בגלל זה ה-RSS של ה-worker שלך אף פעם לא חוזר למטה."
  },
  sections: [
    {
      h: { en: "Refcounting, the cycle GC, and why RSS doesn't shrink", he: "Refcounting, ה-GC של המעגלים, ולמה ה-RSS לא יורד" },
      body: {
        en: `<p><strong>Refcounting</strong> does most of the work: when <code>ob_refcnt</code> hits 0 the object is freed immediately and deterministically (that's why <code>with open(...)</code> closes files promptly even without GC). <strong>Cycles</strong> (a node pointing to its parent, an exception holding a traceback holding the frame holding the exception) never reach 0, so a <strong>generational cycle collector</strong> runs periodically over container objects.</p>
<pre>&gt;&gt;&gt; import gc, sys
&gt;&gt;&gt; sys.getrefcount([])        # 1 + the temporary argument reference
1
&gt;&gt;&gt; gc.get_threshold()         # 3.12/3.13: (700, 10, 10)
(700, 10, 10)
&gt;&gt;&gt; gc.get_count(), gc.get_stats()[2]["collections"]</pre>
<p>Up to 3.13 there are three generations: gen0 collects after ~700 net allocations, survivors move up. Python 3.14 changed the collector to work <em>incrementally</em> with fewer generations to shorten pauses, and threshold semantics changed with it; check the "What's New" and the <code>gc</code> docs for your exact version before tuning. A full collection on a heap with millions of objects can take 100+ ms, visible as p99 spikes.</p>
<p><strong>Why RSS stays high.</strong> Objects up to 512 bytes go through <strong>pymalloc</strong>: it carves memory into arenas (1 MiB on 64-bit since 3.10), pools and fixed-size blocks. An arena goes back to the OS only when <em>completely</em> empty. Load 2 million small dicts, delete 90% of them, and the survivors are scattered across almost every arena: Python's internal free lists have the space, but RSS barely moves. Larger allocations go to glibc <code>malloc</code>, which has its own fragmentation (many threads × per-thread arenas; <code>MALLOC_ARENA_MAX=2</code> often helps).</p>
<blockquote>💡 Real world: "memory went up after the batch and never came down" is usually <em>fragmentation, not a leak</em>. The test: run the same batch again. If RSS stays flat, memory is being reused. If it climbs again by the same amount, that's a leak. For workers that do occasional huge jobs, recycle the process (<code>--max-requests</code>, <code>worker_max_tasks_per_child</code>) instead of fighting the allocator.</blockquote>`,
        he: `<p>את רוב העבודה עושה <strong>refcounting</strong>: כש-<code>ob_refcnt</code> מגיע ל-0 האובייקט משתחרר מיד ובאופן דטרמיניסטי (בגלל זה <code>with open(...)</code> סוגר קבצים מהר גם בלי GC). <strong>מעגלים</strong> (צומת שמצביע להורה שלו, exception שמחזיק traceback שמחזיק frame שמחזיק את ה-exception) אף פעם לא מגיעים ל-0, ולכן <strong>cycle collector דורי</strong> רץ מדי פעם על אובייקטים מסוג container.</p>
<pre>&gt;&gt;&gt; import gc, sys
&gt;&gt;&gt; sys.getrefcount([])        # 1 + the temporary argument reference
1
&gt;&gt;&gt; gc.get_threshold()         # 3.12/3.13: (700, 10, 10)
(700, 10, 10)
&gt;&gt;&gt; gc.get_count(), gc.get_stats()[2]["collections"]</pre>
<p>עד 3.13 יש שלושה דורות: gen0 נאסף אחרי ~700 הקצאות נטו, והשורדים עולים דור. ב-Python 3.14 ה-collector שונה כך שיעבוד <em>בהדרגה</em> (incremental) עם פחות דורות כדי לקצר את העצירות, ומשמעות ה-thresholds השתנתה איתו. לפני כיוונון כדאי לבדוק את ה-"What's New" ואת התיעוד של <code>gc</code> לגרסה המדויקת שלך. איסוף מלא על heap עם מיליוני אובייקטים יכול לקחת 100+ ms, וזה נראה כקפיצות ב-p99.</p>
<p><strong>למה ה-RSS נשאר גבוה.</strong> אובייקטים עד 512 בתים עוברים דרך <strong>pymalloc</strong>: הוא מחלק זיכרון ל-arenas (1 MiB ב-64 ביט מאז 3.10), pools ו-blocks בגודל קבוע. arena חוזרת למערכת ההפעלה רק כשהיא ריקה <em>לגמרי</em>. טוענים 2 מיליון dicts קטנים, מוחקים 90% מהם, והשורדים מפוזרים כמעט בכל arena: ברשימות הפנויות הפנימיות של Python יש מקום, אבל ה-RSS כמעט לא זז. הקצאות גדולות יותר הולכות ל-<code>malloc</code> של glibc, שיש לו פרגמנטציה משלו (הרבה threads × arena לכל thread; <code>MALLOC_ARENA_MAX=2</code> עוזר לא פעם).</p>
<blockquote>💡 מהשטח: "הזיכרון עלה אחרי ה-batch ולא ירד" זה בדרך כלל <em>פרגמנטציה, לא דליפה</em>. הבדיקה: מריצים את אותו batch שוב. אם ה-RSS נשאר שטוח, הזיכרון ממוחזר. אם הוא עולה שוב באותה כמות, זו דליפה. ל-workers שעושים מדי פעם עבודה ענקית, ממחזרים את ה-process (<code>--max-requests</code>, <code>worker_max_tasks_per_child</code>) במקום להילחם ב-allocator.</blockquote>`
      }
    },
    {
      h: { en: "How Python services actually leak", he: "איך שירותי Python באמת דולפים" },
      body: {
        en: `<p>There is no "forgot to free" in Python; a leak is a reference you didn't mean to keep. The usual suspects:</p>
<ul>
<li><strong>Module-level caches</strong>: <code>_seen = {}</code> keyed by request id or user id, never evicted. Grows forever.</li>
<li><strong>Unbounded <code>functools.cache</code> / <code>lru_cache(maxsize=None)</code></strong> on a function whose arguments are high-cardinality (URLs, SQL strings, user ids).</li>
<li><strong><code>lru_cache</code> on a method</strong>: the cache key includes <code>self</code>, so every instance ever created stays alive. Use <code>cached_property</code> or a per-instance cache.</li>
<li><strong>Closures and callbacks</strong> registered on a long-lived object (signal handlers, event emitters, <code>atexit</code>) that capture a request object.</li>
<li><strong>Exceptions stored with tracebacks</strong>: keeping <code>last_error = e</code> keeps every frame and every local variable of that stack alive, including a 50 MB payload.</li>
<li><strong>Growing lists of metrics or log records</strong> in an in-process buffer that the exporter can't drain (backpressure missing).</li>
<li><strong>C extension leaks</strong>: invisible to <code>tracemalloc</code>; you need memray with <code>--native</code>.</li>
</ul>
<pre># tracemalloc: diff two snapshots taken minutes apart on a live worker
import tracemalloc
tracemalloc.start(25)                         # keep 25 frames per allocation (~2x memory overhead)
snap1 = tracemalloc.take_snapshot()
# ... let traffic run 10 minutes ...
snap2 = tracemalloc.take_snapshot()
for stat in snap2.compare_to(snap1, "traceback")[:5]:
    print(stat)
    for line in stat.traceback.format()[-4:]:
        print("   ", line)

# typical output
# app/cache.py:41: size=412 MiB (+398 MiB), count=1203311 (+1170022), average=359 B
#     File "app/handlers.py", line 88, in get_price
#       return _price_cache[(sku, currency, user_id)]</pre>
<p><strong>memray</strong> (Linux/macOS) tracks every allocation including native ones, with low enough overhead for staging: <code>memray run -o out.bin app.py</code>, <code>memray attach &lt;PID&gt;</code> for a running process, then <code>memray flamegraph out.bin</code> or <code>memray tree</code>. Its <code>--leaks</code> report shows memory allocated and never freed.</p>`,
        he: `<p>ב-Python אין "שכחתי לשחרר"; דליפה היא reference שלא התכוונת לשמור. החשודים הרגילים:</p>
<ul>
<li><strong>Caches ברמת המודול</strong>: <code>_seen = {}</code> עם מפתח של request id או user id, בלי פינוי אף פעם. גדל לנצח.</li>
<li><strong><code>functools.cache</code> / <code>lru_cache(maxsize=None)</code> בלי גבול</strong> על פונקציה שהארגומנטים שלה מגוונים מאוד (כתובות URL, מחרוזות SQL, מזהי משתמשים).</li>
<li><strong><code>lru_cache</code> על method</strong>: מפתח ה-cache כולל את <code>self</code>, אז כל instance שנוצר אי פעם נשאר חי. משתמשים ב-<code>cached_property</code> או ב-cache לכל instance.</li>
<li><strong>Closures ו-callbacks</strong> שנרשמים על אובייקט שחי הרבה זמן (signal handlers, event emitters, <code>atexit</code>) ותופסים אובייקט של בקשה.</li>
<li><strong>Exceptions ששומרים עם ה-traceback</strong>: לשמור <code>last_error = e</code> משאיר חיים כל frame וכל משתנה מקומי ב-stack הזה, כולל payload של 50 MB.</li>
<li><strong>רשימות מטריקות או רשומות לוג שגדלות</strong> ב-buffer בתוך ה-process שה-exporter לא מספיק לרוקן (אין backpressure).</li>
<li><strong>דליפות בהרחבות C</strong>: לא נראות ב-<code>tracemalloc</code>; צריך memray עם <code>--native</code>.</li>
</ul>
<pre># tracemalloc: diff two snapshots taken minutes apart on a live worker
import tracemalloc
tracemalloc.start(25)                         # keep 25 frames per allocation (~2x memory overhead)
snap1 = tracemalloc.take_snapshot()
# ... let traffic run 10 minutes ...
snap2 = tracemalloc.take_snapshot()
for stat in snap2.compare_to(snap1, "traceback")[:5]:
    print(stat)
    for line in stat.traceback.format()[-4:]:
        print("   ", line)

# typical output
# app/cache.py:41: size=412 MiB (+398 MiB), count=1203311 (+1170022), average=359 B
#     File "app/handlers.py", line 88, in get_price
#       return _price_cache[(sku, currency, user_id)]</pre>
<p><strong>memray</strong> (Linux/macOS) עוקב אחרי כל הקצאה, כולל native, בתקורה נמוכה מספיק ל-staging: <code>memray run -o out.bin app.py</code>, <code>memray attach &lt;PID&gt;</code> ל-process שכבר רץ, ואז <code>memray flamegraph out.bin</code> או <code>memray tree</code>. הדוח <code>--leaks</code> שלו מראה זיכרון שהוקצה ולא שוחרר.</p>`
      }
    },
    {
      h: { en: "Profiling CPU: cProfile locally, py-spy in production", he: "Profiling של CPU: cProfile מקומית, py-spy בפרודקשן" },
      body: {
        en: `<p><strong>cProfile</strong> is deterministic (hooks every call), great for a script or a unit of work, and adds 20-100% overhead, so it lies about tiny hot functions:</p>
<pre>python -m cProfile -o out.prof job.py
python -c "import pstats; pstats.Stats('out.prof').sort_stats('cumtime').print_stats(15)"
snakeviz out.prof                 # icicle chart in the browser

   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
  2000000    3.912    0.000    6.104    0.000 pricing.py:18(apply_discount)
  2000000    1.877    0.000    1.877    0.000 {method 'get' of 'dict' objects}</pre>
<p><strong>py-spy</strong> is a sampling profiler written in Rust that reads the target's memory from outside: no code change, no restart, ~1-5% overhead. It's the tool for "the prod worker is at 100% CPU right now":</p>
<pre>py-spy top    --pid 4121                        # live 'top' of Python functions
py-spy record --pid 4121 -o flame.svg --duration 30   # flame graph (--format speedscope also)
py-spy dump   --pid 4121 --locals               # every thread's stack right now
py-spy record --pid 4121 --native --gil         # include C frames; only samples holding the GIL
py-spy record --subprocesses -- gunicorn app:app   # profile all forked workers</pre>
<p><strong>In containers</strong> py-spy needs <code>ptrace</code> on the target: run it in the same PID namespace with the <code>SYS_PTRACE</code> capability. In Kubernetes the clean way is an ephemeral debug container instead of baking py-spy into the image:</p>
<pre>kubectl debug -it pod/api-7d9f -n prod --image=python:3.13-slim \\
  --target=app --profile=general -- sh -c "pip install py-spy &amp;&amp; py-spy dump --pid 1"
# docker: docker run --cap-add SYS_PTRACE ...   (and the target container must allow it)</pre>
<p>Python 3.14 also added a safe external debugger interface (PEP 768), so <code>python -m pdb -p &lt;PID&gt;</code> can attach to a running 3.14 process. See <a href="#/lesson/pr-performance-testing">performance testing</a> for reading flame graphs and load-testing around a profile.</p>`,
        he: `<p><strong>cProfile</strong> הוא דטרמיניסטי (נכנס לכל קריאה), מצוין לסקריפט או ליחידת עבודה, ומוסיף 20-100% תקורה, אז הוא משקר לגבי פונקציות חמות קטנטנות:</p>
<pre>python -m cProfile -o out.prof job.py
python -c "import pstats; pstats.Stats('out.prof').sort_stats('cumtime').print_stats(15)"
snakeviz out.prof                 # icicle chart in the browser

   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
  2000000    3.912    0.000    6.104    0.000 pricing.py:18(apply_discount)
  2000000    1.877    0.000    1.877    0.000 {method 'get' of 'dict' objects}</pre>
<p><strong>py-spy</strong> הוא sampling profiler שכתוב ב-Rust וקורא את הזיכרון של ה-process מבחוץ: בלי שינוי קוד, בלי restart, תקורה של כ-1-5%. זה הכלי למצב של "ה-worker בפרודקשן ב-100% CPU עכשיו":</p>
<pre>py-spy top    --pid 4121                        # live 'top' of Python functions
py-spy record --pid 4121 -o flame.svg --duration 30   # flame graph (--format speedscope also)
py-spy dump   --pid 4121 --locals               # every thread's stack right now
py-spy record --pid 4121 --native --gil         # include C frames; only samples holding the GIL
py-spy record --subprocesses -- gunicorn app:app   # profile all forked workers</pre>
<p><strong>בקונטיינרים</strong> py-spy צריך <code>ptrace</code> על ה-process: מריצים אותו באותו PID namespace עם ה-capability <code>SYS_PTRACE</code>. ב-Kubernetes הדרך הנקייה היא ephemeral debug container, במקום לאפות את py-spy לתוך ה-image:</p>
<pre>kubectl debug -it pod/api-7d9f -n prod --image=python:3.13-slim \\
  --target=app --profile=general -- sh -c "pip install py-spy &amp;&amp; py-spy dump --pid 1"
# docker: docker run --cap-add SYS_PTRACE ...   (and the target container must allow it)</pre>
<p>ב-Python 3.14 נוסף גם ממשק בטוח ל-debugger חיצוני (PEP 768), כך ש-<code>python -m pdb -p &lt;PID&gt;</code> יכול להתחבר ל-process של 3.14 שכבר רץ. על קריאת flame graphs ועל load testing סביב profile, ראה <a href="#/lesson/pr-performance-testing">בדיקות ביצועים</a>.</p>`
      }
    },
    {
      h: { en: "Speedups that actually pay, in order", he: "האצות שבאמת משתלמות, לפי הסדר" },
      body: {
        en: `<p>Measure first (<code>timeit</code>, py-spy, a benchmark with realistic data). Then, roughly in order of payoff per hour:</p>
<table>
<tr><th>Change</th><th>Typical gain</th><th>Example</th></tr>
<tr><td>Right data structure / algorithm</td><td>10-1000×</td><td><code>if x in big_list</code> (O(n)) → a <code>set</code> (O(1)): 50k lookups in a 50k list ≈ 20 s → 3 ms</td></tr>
<tr><td>Do less: batch I/O, cache, avoid N+1</td><td>5-100×</td><td>one <code>SELECT ... WHERE id = ANY(%s)</code> instead of 1,000 queries</td></tr>
<tr><td>Vectorize with NumPy / Polars / PyArrow</td><td>10-100×</td><td>a Python loop over 10M rows (~3 s) → <code>df.with_columns(pl.col("p") * 1.17)</code> (~30 ms)</td></tr>
<tr><td>Upgrade CPython</td><td>10-60%</td><td>3.11's specializing adaptive interpreter averaged ~25% on pyperformance vs 3.10; 3.12-3.14 added smaller gains</td></tr>
<tr><td>Micro-optimizations in a proven hot loop</td><td>10-30%</td><td>bind <code>append = out.append</code> locally, avoid repeated attribute lookups and <code>try</code> in the loop, use comprehensions, <code>str.join</code> instead of <code>+=</code></td></tr>
<tr><td><code>__slots__</code> for millions of small objects</td><td>RAM 30-60% less</td><td>no per-instance <code>__dict__</code>; 3.11+ already made dicts lazier, so measure</td></tr>
<tr><td>Native code: Cython, or Rust via PyO3/maturin</td><td>10-100× on that function</td><td>only after profiling shows one hot function, and release the GIL inside</td></tr>
</table>
<pre>class Point:                     # 1M instances: ~ 150 MB
    def __init__(self, x, y): self.x, self.y = x, y

class SlimPoint:                 # 1M instances: ~ 60 MB, and attribute access is a bit faster
    __slots__ = ("x", "y")
    def __init__(self, x, y): self.x, self.y = x, y
# or: @dataclass(slots=True)</pre>
<p><strong>The JIT.</strong> 3.13 added an experimental copy-and-patch JIT (PEP 744), off unless CPython is built with <code>--enable-experimental-jit</code>; 3.14's official Windows/macOS installers include it, disabled by default and switched on with <code>PYTHON_JIT=1</code>. Gains so far are single-digit percent on typical workloads, and sometimes negative. Treat it as an experiment, not a fix. A slow service is almost always slow because of I/O patterns or algorithms, not the interpreter.</p>`,
        he: `<p>קודם מודדים (<code>timeit</code>, py-spy, benchmark עם נתונים מציאותיים). אחר כך, בערך לפי התמורה לכל שעת עבודה:</p>
<table>
<tr><th>שינוי</th><th>רווח טיפוסי</th><th>דוגמה</th></tr>
<tr><td>מבנה נתונים או אלגוריתם נכון</td><td>פי 10-1000</td><td><code>if x in big_list</code> (O(n)) מול <code>set</code> (O(1)): 50k בדיקות ברשימה של 50k ≈ 20 s מול 3 ms</td></tr>
<tr><td>לעשות פחות: I/O ב-batch, cache, בלי N+1</td><td>פי 5-100</td><td><code>SELECT ... WHERE id = ANY(%s)</code> אחד במקום 1,000 שאילתות</td></tr>
<tr><td>וקטוריזציה עם NumPy / Polars / PyArrow</td><td>פי 10-100</td><td>לולאת Python על 10M שורות (~3 s) מול <code>df.with_columns(pl.col("p") * 1.17)</code> (~30 ms)</td></tr>
<tr><td>שדרוג CPython</td><td>10-60%</td><td>ה-specializing adaptive interpreter של 3.11 הביא בממוצע ~25% ב-pyperformance לעומת 3.10; 3.12-3.14 הוסיפו רווחים קטנים יותר</td></tr>
<tr><td>מיקרו-אופטימיזציות בלולאה חמה שהוכחה</td><td>10-30%</td><td>לקשור <code>append = out.append</code> מקומית, להימנע מחיפוש attributes חוזר ומ-<code>try</code> בתוך הלולאה, comprehensions, <code>str.join</code> במקום <code>+=</code></td></tr>
<tr><td><code>__slots__</code> למיליוני אובייקטים קטנים</td><td>30-60% פחות RAM</td><td>בלי <code>__dict__</code> לכל instance; ב-3.11+ ה-dicts כבר עצלים יותר, אז מודדים</td></tr>
<tr><td>קוד native: Cython, או Rust דרך PyO3/maturin</td><td>פי 10-100 על הפונקציה הזאת</td><td>רק אחרי שה-profiling מראה פונקציה חמה אחת, ומשחררים בתוכה את ה-GIL</td></tr>
</table>
<pre>class Point:                     # 1M instances: ~ 150 MB
    def __init__(self, x, y): self.x, self.y = x, y

class SlimPoint:                 # 1M instances: ~ 60 MB, and attribute access is a bit faster
    __slots__ = ("x", "y")
    def __init__(self, x, y): self.x, self.y = x, y
# or: @dataclass(slots=True)</pre>
<p><strong>ה-JIT.</strong> ב-3.13 נוסף JIT ניסיוני מסוג copy-and-patch (PEP 744), כבוי אלא אם בונים את CPython עם <code>--enable-experimental-jit</code>. ההתקנות הרשמיות של 3.14 ל-Windows ול-macOS כוללות אותו, כבוי כברירת מחדל ומופעל עם <code>PYTHON_JIT=1</code>. הרווחים עד היום הם אחוזים בודדים ב-workloads רגילים, ולפעמים שליליים. זה ניסוי, לא פתרון. שירות איטי כמעט תמיד איטי בגלל דפוסי I/O או אלגוריתמים, לא בגלל ה-interpreter.</p>`
      }
    },
    {
      h: { en: "A memory-leak investigation, start to finish", he: "חקירת דליפת זיכרון, מההתחלה עד הסוף" },
      body: {
        en: `<ol>
<li><strong>Confirm the shape.</strong> <code>container_memory_working_set_bytes</code> for the Pod climbs linearly with traffic, ~40 MB/hour, OOMKilled every ~20 hours at the 1 GiB limit. A sawtooth that resets at restarts = leak; a step that plateaus = fragmentation or a warm cache.</li>
<li><strong>Buy time.</strong> <code>--max-requests 5000 --max-requests-jitter 500</code> (gunicorn) recycles workers before they hit the limit. That's a tourniquet, not the fix.</li>
<li><strong>Locate.</strong> In staging under replayed traffic, take tracemalloc snapshots 10 minutes apart (or <code>memray attach</code>) and diff by traceback. Or count live objects: <code>collections.Counter(type(o).__name__ for o in gc.get_objects()).most_common(10)</code>, twice, and see which type grows.</li>
<li><strong>Explain the reference.</strong> <code>gc.get_referrers(obj)</code> or <code>objgraph.show_backrefs</code> shows <em>who</em> holds it: usually a module-level dict, an <code>lru_cache</code>, or a callback list.</li>
<li><strong>Fix and prove.</strong> Bound the cache (<code>lru_cache(maxsize=10_000)</code> or <code>cachetools.TTLCache</code>), drop the reference, add a test that runs the handler 10,000 times and asserts <code>tracemalloc.get_traced_memory()</code> stays under a ceiling.</li>
</ol>
<blockquote>⚠️ Production tip: set the container memory limit with headroom over steady-state RSS (×1.3 or so) and alert at 80% of the limit, not at OOMKill. In <a href="#/lesson/pr-garbage-collection">GC terms</a>, Python has no heap-size flag like <code>-Xmx</code>; the cgroup limit is the only ceiling, and the kernel enforces it with SIGKILL, so no Python traceback is ever printed.</blockquote>`,
        he: `<ol>
<li><strong>לאשר את הצורה.</strong> ה-<code>container_memory_working_set_bytes</code> של ה-Pod עולה באופן לינארי עם הטראפיק, כ-40 MB לשעה, OOMKilled בערך כל 20 שעות כשמגיעים ל-limit של 1 GiB. שיני מסור שמתאפסות ב-restart = דליפה; מדרגה שמתייצבת = פרגמנטציה או cache שהתחמם.</li>
<li><strong>לקנות זמן.</strong> <code>--max-requests 5000 --max-requests-jitter 500</code> (gunicorn) ממחזר workers לפני שהם מגיעים ל-limit. זה חוסם עורקים, לא תיקון.</li>
<li><strong>לאתר.</strong> ב-staging עם טראפיק משוחזר, לוקחים snapshots של tracemalloc בהפרש של 10 דקות (או <code>memray attach</code>) ומשווים לפי traceback. או סופרים אובייקטים חיים: <code>collections.Counter(type(o).__name__ for o in gc.get_objects()).most_common(10)</code>, פעמיים, ורואים איזה סוג גדל.</li>
<li><strong>להסביר את ה-reference.</strong> <code>gc.get_referrers(obj)</code> או <code>objgraph.show_backrefs</code> מראים <em>מי</em> מחזיק אותו: בדרך כלל dict ברמת המודול, <code>lru_cache</code>, או רשימת callbacks.</li>
<li><strong>לתקן ולהוכיח.</strong> מגבילים את ה-cache (<code>lru_cache(maxsize=10_000)</code> או <code>cachetools.TTLCache</code>), משחררים את ה-reference, ומוסיפים בדיקה שמריצה את ה-handler עשרת אלפים פעמים ומוודאת ש-<code>tracemalloc.get_traced_memory()</code> נשאר מתחת לתקרה.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: קובעים memory limit לקונטיינר עם מרווח מעל ה-RSS היציב (בערך פי 1.3) ומתריעים ב-80% מה-limit, לא ב-OOMKill. ב<a href="#/lesson/pr-garbage-collection">מונחי GC</a>, ל-Python אין דגל לגודל heap כמו <code>-Xmx</code>; ה-limit של ה-cgroup הוא התקרה היחידה, וה-kernel אוכף אותו עם SIGKILL, אז אף traceback של Python לא מודפס.</blockquote>`
      }
    }
  ],
  diagram: `allocation path in CPython
  obj <= 512 B --> pymalloc: arena (1 MiB) -> pools -> fixed-size blocks
                    arena returned to OS only when 100% empty  => RSS sticks
  obj  > 512 B --> libc malloc (per-thread arenas)  => tune MALLOC_ARENA_MAX
  freeing:  refcount -> 0  ==> freed now
            cycles        ==> generational cycle GC (3.14: incremental)

  slow?   py-spy top/record/dump  (live, ~1-5%)   |  cProfile (local, deterministic)
  growing? tracemalloc diff (Python allocs)       |  memray --native (C too)`,
  handsOn: [
    { cmd: "py-spy top --pid $(pgrep -f 'gunicorn|uvicorn' | tail -1)", what: { en: "A live, sorted view of which Python functions burn CPU in a running worker. Add sudo or SYS_PTRACE if you get 'Permission denied'.", he: "תצוגה חיה וממוינת של הפונקציות ב-Python ששורפות CPU ב-worker שרץ. אם מקבלים 'Permission denied' מוסיפים sudo או SYS_PTRACE." } },
    { cmd: "py-spy record --pid 4121 -o flame.svg --duration 30 --rate 100", what: { en: "30-second flame graph from production without a restart; the widest towers are where time goes.", he: "flame graph של 30 שניות מפרודקשן בלי restart; המגדלים הכי רחבים הם המקום שאליו הזמן הולך." } },
    { cmd: "python -X tracemalloc=25 -c \"import tracemalloc; a=[str(i)*10 for i in range(10**6)]; print(tracemalloc.take_snapshot().statistics('lineno')[0])\"", what: { en: "See tracemalloc attribute ~1M strings to the exact line that allocated them.", he: "לראות איך tracemalloc משייך כמיליון מחרוזות לשורה המדויקת שהקצתה אותן." } },
    { cmd: "pip install memray && memray run -o out.bin job.py && memray flamegraph out.bin", what: { en: "Allocation flame graph (Linux/macOS) including C extensions; open the generated HTML.", he: "flame graph של הקצאות (Linux/macOS) כולל הרחבות C; פותחים את קובץ ה-HTML שנוצר." } },
    { cmd: "python -m timeit -s \"l=list(range(50000)); s=set(l)\" \"49999 in l\" && python -m timeit -s \"l=list(range(50000)); s=set(l)\" \"49999 in s\"", what: { en: "Measure, don't guess: list membership ~300 µs vs set ~20 ns.", he: "מודדים, לא מנחשים: חיפוש ברשימה כ-300 µs מול set כ-20 ns." } }
  ],
  mnemonic: {
    en: "\"Refcount now, cycles later, arenas never\" for memory; \"py-spy for prod, cProfile for local, tracemalloc for growth, memray for native\" for tools.",
    he: "\"Refcount עכשיו, מעגלים אחר כך, arenas אף פעם\" לזיכרון; \"py-spy לפרודקשן, cProfile למקומי, tracemalloc לגדילה, memray ל-native\" לכלים."
  },
  pitfalls: [
    { en: "Calling every RSS increase a leak: pymalloc and glibc keep freed memory for reuse. Re-run the same workload; only repeated growth is a leak.", he: "לקרוא לכל עלייה ב-RSS דליפה: pymalloc ו-glibc שומרים זיכרון משוחרר לשימוש חוזר. מריצים שוב את אותו workload; רק גדילה חוזרת היא דליפה." },
    { en: "Putting @lru_cache on an instance method: self becomes part of the key and every instance lives forever.", he: "לשים @lru_cache על method של instance: self הופך לחלק מהמפתח וכל instance חי לנצח." },
    { en: "Optimizing with cProfile numbers alone: its per-call overhead inflates small hot functions. Confirm with a sampling profiler (py-spy) before rewriting.", he: "לעשות אופטימיזציה רק לפי המספרים של cProfile: התקורה שלו על כל קריאה מנפחת פונקציות חמות קטנות. מאמתים עם sampling profiler (py-spy) לפני שמשכתבים." },
    { en: "Shipping py-spy and SYS_PTRACE in every production image 'just in case': it widens the attack surface. Use kubectl debug with an ephemeral container when needed.", he: "להכניס py-spy ו-SYS_PTRACE לכל image בפרודקשן 'ליתר ביטחון': זה מרחיב את משטח התקיפה. משתמשים ב-kubectl debug עם ephemeral container כשצריך." }
  ],
  interview: [
    { q: { en: "How does CPython manage memory, and why doesn't a Python process return memory to the OS after freeing objects?", he: "איך CPython מנהל זיכרון, ולמה process של Python לא מחזיר זיכרון למערכת ההפעלה אחרי ששחרר אובייקטים?" },
      a: { en: "Primary mechanism is reference counting: objects are freed the moment their count drops to zero. A generational cycle collector handles reference cycles (incremental since 3.14). Small objects come from pymalloc, which allocates 1 MiB arenas and only releases an arena when every block in it is free; a few survivors per arena pin them all. Bigger objects use malloc, which has its own fragmentation. So freed memory is reused internally but RSS often stays flat-high. Mitigations: process recycling, avoiding huge transient object graphs (stream instead), MALLOC_ARENA_MAX, or doing big batch work in a short-lived subprocess.", he: "המנגנון הראשי הוא reference counting: אובייקטים משתחררים ברגע שהמונה יורד לאפס. cycle collector דורי מטפל במעגלי references (בהדרגה מאז 3.14). אובייקטים קטנים מגיעים מ-pymalloc, שמקצה arenas של 1 MiB ומשחרר arena רק כשכל block בה פנוי; כמה שורדים בכל arena מחזיקים את כולן. אובייקטים גדולים משתמשים ב-malloc, שיש לו פרגמנטציה משלו. אז זיכרון משוחרר ממוחזר בפנים, אבל ה-RSS נשאר לרוב גבוה. פתרונות: מחזור processes, להימנע מגרפים ענקיים של אובייקטים זמניים (להזרים במקום), MALLOC_ARENA_MAX, או להריץ עבודת batch גדולה ב-subprocess קצר חיים." } },
    { q: { en: "A production worker is pegged at 100% CPU. You can't restart it or change code. What do you do?", he: "worker בפרודקשן תקוע על 100% CPU. אי אפשר לעשות לו restart או לשנות קוד. מה אתה עושה?" },
      a: { en: "Attach py-spy from outside: py-spy dump a few times to see the stacks, py-spy top for the hottest functions, py-spy record for 30 s to get a flame graph. In Kubernetes via kubectl debug with --target and a profile that grants SYS_PTRACE. If the time is in native frames, add --native. Typical findings: a regex with catastrophic backtracking, a quadratic loop over a list, JSON serialization of huge responses, or a GC storm (lots of time in gc collect, fix by reducing allocations or tuning thresholds).", he: "מתחבר עם py-spy מבחוץ: py-spy dump כמה פעמים כדי לראות את ה-stacks, py-spy top לפונקציות הכי חמות, py-spy record ל-30 שניות כדי לקבל flame graph. ב-Kubernetes דרך kubectl debug עם --target ועם profile שנותן SYS_PTRACE. אם הזמן נמצא ב-frames של native, מוסיף --native. ממצאים טיפוסיים: regex עם catastrophic backtracking, לולאה ריבועית על רשימה, serialization של JSON לתשובות ענקיות, או סערת GC (הרבה זמן ב-gc collect; מתקנים בהפחתת הקצאות או בכיוונון thresholds)." } }
  ],
  quiz: [
    { q: { en: "When is a CPython object without cycles freed?", he: "מתי משתחרר ב-CPython אובייקט שאין בו מעגלים?" },
      options: [ { en: "At the next GC cycle", he: "בסבב ה-GC הבא" }, { en: "Immediately when its refcount reaches zero", he: "מיד כשה-refcount שלו מגיע לאפס" }, { en: "When the process exits", he: "כשה-process יוצא" }, { en: "Every 5 ms", he: "כל 5 ms" } ],
      answer: 1, explain: { en: "Refcounting is immediate and deterministic; the cycle GC only exists for objects that reference each other.", he: "Refcounting הוא מיידי ודטרמיניסטי; ה-GC של המעגלים קיים רק בשביל אובייקטים שמצביעים אחד על השני." } },
    { q: { en: "Which tool attaches to a running production Python process with no code change to show where CPU goes?", he: "איזה כלי מתחבר ל-process של Python שרץ בפרודקשן, בלי שינוי קוד, ומראה לאן ה-CPU הולך?" },
      options: [ { en: "cProfile", he: "cProfile" }, { en: "tracemalloc", he: "tracemalloc" }, { en: "py-spy", he: "py-spy" }, { en: "timeit", he: "timeit" } ],
      answer: 2, explain: { en: "py-spy samples the target's stacks from outside via ptrace/process_vm_readv, with ~1-5% overhead.", he: "py-spy דוגם את ה-stacks של ה-process מבחוץ דרך ptrace/process_vm_readv, בתקורה של כ-1-5%." } },
    { q: { en: "tracemalloc shows nothing growing, yet RSS keeps climbing linearly. Most likely?", he: "tracemalloc לא מראה שום גדילה, אבל ה-RSS ממשיך לטפס באופן לינארי. מה הכי סביר?" },
      options: [ { en: "A leak in a C extension or native library", he: "דליפה בהרחבת C או בספרייה native" }, { en: "Too many generations in the GC", he: "יותר מדי דורות ב-GC" }, { en: "The GIL", he: "ה-GIL" }, { en: "An lru_cache with maxsize=128", he: "lru_cache עם maxsize=128" } ],
      answer: 0, explain: { en: "tracemalloc only sees Python's allocator. Native allocations need memray --native (or heaptrack).", he: "tracemalloc רואה רק את ה-allocator של Python. הקצאות native דורשות memray --native (או heaptrack)." } },
    { q: { en: "What is usually the biggest win for a slow pure-Python function?", he: "מה בדרך כלל הרווח הכי גדול לפונקציה איטית ב-Python טהור?" },
      options: [ { en: "Turning on PYTHON_JIT=1", he: "להדליק PYTHON_JIT=1" }, { en: "Adding __slots__", he: "להוסיף __slots__" }, { en: "A better algorithm or data structure, then vectorizing", he: "אלגוריתם או מבנה נתונים טוב יותר, ואחר כך וקטוריזציה" }, { en: "More threads", he: "עוד threads" } ],
      answer: 2, explain: { en: "O(n²) → O(n) or list → set dwarfs interpreter-level gains; the JIT is still single-digit percent.", he: "מעבר מ-O(n²) ל-O(n) או מרשימה ל-set מגמד כל רווח ברמת ה-interpreter; ה-JIT עדיין באחוזים בודדים." } }
  ],
  related: ["pr-garbage-collection", "pr-performance-testing", "obs-profiling-synthetics", "py-gil-free-threading", "py-production-services", "py-data-model"]
});

INFRA.lessons.push({
  id: "py-production-services",
  track: "python",
  order: 9,
  icon: "🚢",
  level: 3,
  minutes: 18,
  title: { en: "Running Python Services in Production: Workers, Memory, Shutdown, Celery", he: "שירותי Python בפרודקשן: workers, זיכרון, כיבוי ו-Celery" },
  tldr: {
    en: "Size workers from the Pod's CPU limit, not the node; --preload plus gc.freeze() keeps forked workers sharing memory; --max-requests with jitter contains slow leaks; SIGTERM must reach gunicorn/uvicorn as PID 1 after a preStop pause; and Celery needs prefetch=1, acks_late and a visibility timeout longer than your longest task.",
    he: "קובעים את מספר ה-workers לפי ה-CPU limit של ה-Pod, לא לפי ה-node; --preload יחד עם gc.freeze() שומר על זיכרון משותף בין workers אחרי fork; --max-requests עם jitter בולם דליפות איטיות; SIGTERM חייב להגיע ל-gunicorn/uvicorn כ-PID 1 אחרי השהיה ב-preStop; ו-Celery צריך prefetch=1, acks_late ו-visibility timeout ארוך מה-task הכי ארוך שלך."
  },
  analogy: {
    en: "A gunicorn master is a shift manager in a call center. He hires workers (fork), checks that each one is still talking (heartbeat), and replaces anyone who has been silent too long (worker timeout) or has taken too many calls and is getting sloppy (max-requests). Pre-loading is handing every new hire the same printed manual instead of a fresh copy each, until someone scribbles on a page and has to photocopy it (copy-on-write). At closing time (SIGTERM) a good manager stops new calls, lets people finish the call they're on, and only then turns off the lights.",
    he: "ה-master של gunicorn הוא מנהל משמרת במוקד טלפוני. הוא מגייס עובדים (fork), בודק שכל אחד עדיין מדבר (heartbeat), ומחליף מי ששותק יותר מדי זמן (worker timeout) או מי שענה על יותר מדי שיחות והתחיל להתרשל (max-requests). Preload זה לתת לכל עובד חדש את אותו מדריך מודפס במקום עותק חדש לכל אחד, עד שמישהו משרבט על דף וצריך לצלם אותו לעצמו (copy-on-write). בזמן סגירה (SIGTERM) מנהל טוב מפסיק לקבל שיחות חדשות, נותן לאנשים לסיים את השיחה שהם באמצעה, ורק אז מכבה את האור."
  },
  sections: [
    {
      h: { en: "Worker count inside containers", he: "מספר ה-workers בתוך קונטיינרים" },
      body: {
        en: `<p>The server zoo (WSGI vs ASGI, gunicorn vs uvicorn vs granian) and the basic timeout table are in <a href="#/lesson/python-web-frameworks">Flask vs FastAPI vs Django</a>; the framework-agnostic checklist is in <a href="#/lesson/web-service-production-checklist">the web service checklist</a>. This lesson is the Python-specific operational layer.</p>
<p>The <code>2 × CPU + 1</code> rule from gunicorn's docs assumes a VM where "CPU" means real cores. In a Pod, <code>os.cpu_count()</code> and <code>multiprocessing.cpu_count()</code> return the <strong>node's</strong> cores. On a 64-core node with a 1-CPU limit you get 129 workers × 150 MB = 19 GB, an instant OOMKill, or, if memory allows, 129 processes fighting for 100 ms of CPU per 100 ms period under CFS throttling (see <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>).</p>
<pre># gunicorn.conf.py: derive from the cgroup, not the node
import os, math
def cgroup_cpus():
    try:
        quota, period = open("/sys/fs/cgroup/cpu.max").read().split()   # cgroup v2: "100000 100000"
        if quota != "max":
            return max(1, math.ceil(int(quota) / int(period)))
    except OSError:
        pass
    return os.process_cpu_count() or 1        # 3.13+: honours affinity, not quotas

cpus = int(os.getenv("WEB_CONCURRENCY_CPUS", cgroup_cpus()))
workers = int(os.getenv("WEB_CONCURRENCY", cpus * 2 + 1))   # sync workers
worker_class = "gthread"; threads = 4                      # I/O-heavy Flask/Django</pre>
<table>
<tr><th>App type</th><th>Pod CPU limit</th><th>Sensible start</th><th>In-flight capacity</th></tr>
<tr><td>Flask/Django, mostly DB waits</td><td>1</td><td><code>-k gthread -w 2 --threads 8</code></td><td>16</td></tr>
<tr><td>Flask/Django, CPU-ish (templates, serialization)</td><td>2</td><td><code>-k sync -w 3</code></td><td>3</td></tr>
<tr><td>FastAPI, async all the way</td><td>1</td><td><code>uvicorn main:app</code> (1 process)</td><td>hundreds+</td></tr>
<tr><td>FastAPI, needs a supervisor / multiple cores</td><td>2</td><td><code>gunicorn -k uvicorn_worker.UvicornWorker -w 2</code></td><td>hundreds × 2</td></tr>
</table>
<p>The Kubernetes default is <strong>one or two processes per Pod and scale with replicas</strong>: HPA sees real CPU, a crash takes out less capacity, and memory math stays simple. Remember the DB budget: replicas × workers × (threads or pool size) must fit under Postgres <code>max_connections</code>.</p>`,
        he: `<p>גן החיות של השרתים (WSGI מול ASGI, gunicorn מול uvicorn מול granian) וטבלת ה-timeouts הבסיסית נמצאים ב-<a href="#/lesson/python-web-frameworks">Flask מול FastAPI מול Django</a>; ה-checklist שלא תלוי ב-framework נמצא ב-<a href="#/lesson/web-service-production-checklist">ה-checklist לשירות web</a>. השיעור הזה הוא השכבה התפעולית שייחודית ל-Python.</p>
<p>הכלל <code>2 × CPU + 1</code> מהתיעוד של gunicorn מניח VM שבו "CPU" זה ליבות אמיתיות. בתוך Pod, <code>os.cpu_count()</code> ו-<code>multiprocessing.cpu_count()</code> מחזירים את הליבות של <strong>ה-node</strong>. על node עם 64 ליבות ו-limit של CPU אחד מקבלים 129 workers × 150 MB = 19 GB, OOMKill מיידי, או, אם יש מספיק זיכרון, 129 processes שנלחמים על 100 ms של CPU בכל תקופה של 100 ms תחת CFS throttling (ראה <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>).</p>
<pre># gunicorn.conf.py: derive from the cgroup, not the node
import os, math
def cgroup_cpus():
    try:
        quota, period = open("/sys/fs/cgroup/cpu.max").read().split()   # cgroup v2: "100000 100000"
        if quota != "max":
            return max(1, math.ceil(int(quota) / int(period)))
    except OSError:
        pass
    return os.process_cpu_count() or 1        # 3.13+: honours affinity, not quotas

cpus = int(os.getenv("WEB_CONCURRENCY_CPUS", cgroup_cpus()))
workers = int(os.getenv("WEB_CONCURRENCY", cpus * 2 + 1))   # sync workers
worker_class = "gthread"; threads = 4                      # I/O-heavy Flask/Django</pre>
<table>
<tr><th>סוג אפליקציה</th><th>CPU limit של ה-Pod</th><th>נקודת התחלה סבירה</th><th>כמה בקשות במקביל</th></tr>
<tr><td>Flask/Django, בעיקר המתנה ל-DB</td><td>1</td><td><code>-k gthread -w 2 --threads 8</code></td><td>16</td></tr>
<tr><td>Flask/Django, קצת CPU (templates, serialization)</td><td>2</td><td><code>-k sync -w 3</code></td><td>3</td></tr>
<tr><td>FastAPI, אסינכרוני לכל אורך הדרך</td><td>1</td><td><code>uvicorn main:app</code> (process אחד)</td><td>מאות ויותר</td></tr>
<tr><td>FastAPI שצריך supervisor או כמה ליבות</td><td>2</td><td><code>gunicorn -k uvicorn_worker.UvicornWorker -w 2</code></td><td>מאות × 2</td></tr>
</table>
<p>ברירת המחדל ב-Kubernetes היא <strong>process אחד או שניים לכל Pod, ומתרחבים עם replicas</strong>: ה-HPA רואה CPU אמיתי, קריסה מורידה פחות קיבולת, וחשבון הזיכרון נשאר פשוט. זכור את תקציב ה-DB: replicas × workers × (threads או גודל pool) חייב להיכנס מתחת ל-<code>max_connections</code> של Postgres.</p>`
      }
    },
    {
      h: { en: "--preload, copy-on-write, and why refcounting breaks it", he: "הדגל --preload, שיתוף ב-copy-on-write, ולמה refcounting שובר אותו" },
      body: {
        en: `<p>Without <code>--preload</code>, each worker imports your app after the fork: 5 workers × 300 MB (Django + pandas + an ML model) = 1.5 GB. With <code>--preload</code>, the master imports once and forks; children share those pages copy-on-write, so in theory you pay 300 MB once.</p>
<p>In practice shared memory decays within minutes. Every time a worker merely <em>reads</em> an object, it increments <code>ob_refcnt</code>, which is a <em>write</em> to the page holding that object, and the kernel copies the 4 KiB page into the child. The cycle GC is worse: a collection walks every tracked object and writes to its GC header. A preloaded worker can go from 40 MB private to 250 MB private in an hour without any real allocation.</p>
<pre># gunicorn.conf.py
import gc
preload_app = True

def on_starting(server):
    gc.disable()          # avoid creating freed holes while the app imports (python docs' recipe)

def pre_fork(server, worker):
    gc.freeze()           # move every object in the master to a permanent generation: GC never scans them

def post_fork(server, worker):
    gc.enable()           # children collect only their own new objects</pre>
<p><code>gc.freeze()</code> (3.7+) stops the GC writes; refcount writes still happen for objects you touch, which is why 3.12's <strong>immortal objects</strong> (PEP 683: <code>None</code>, small ints, interned strings never change refcount) help a little more. Measure real sharing with <code>smem -k -P gunicorn</code> (USS = private, PSS = fair share) or <code>grep -E 'Private|Shared' /proc/&lt;pid&gt;/smaps_rollup</code>, not with RSS, which counts shared pages in every process.</p>
<blockquote>⚠️ Production tip: <code>--preload</code> means anything opened at import time is <em>shared</em> by all workers after the fork: a DB connection, a gRPC channel, a Kafka producer, a thread. Two processes on one socket corrupt the protocol. Create connections lazily in each worker (or in <code>post_fork</code>). Also, with <code>--preload</code> a code reload via SIGHUP doesn't pick up new code; you must restart the master (in Kubernetes: roll the Pods).</blockquote>`,
        he: `<p>בלי <code>--preload</code>, כל worker מייבא את האפליקציה אחרי ה-fork: 5 workers × 300 MB (Django + pandas + מודל ML) = 1.5 GB. עם <code>--preload</code>, ה-master מייבא פעם אחת ועושה fork; הילדים חולקים את הדפים האלה ב-copy-on-write, אז בתיאוריה משלמים 300 MB פעם אחת.</p>
<p>בפועל הזיכרון המשותף נשחק תוך דקות. בכל פעם ש-worker רק <em>קורא</em> אובייקט, הוא מגדיל את <code>ob_refcnt</code>, וזו <em>כתיבה</em> לדף שמחזיק את האובייקט, וה-kernel מעתיק את הדף של 4 KiB לילד. ה-GC של המעגלים גרוע יותר: איסוף עובר על כל אובייקט שהוא עוקב אחריו וכותב ל-GC header שלו. worker עם preload יכול לעבור מ-40 MB פרטיים ל-250 MB פרטיים תוך שעה בלי שום הקצאה אמיתית.</p>
<pre># gunicorn.conf.py
import gc
preload_app = True

def on_starting(server):
    gc.disable()          # avoid creating freed holes while the app imports (python docs' recipe)

def pre_fork(server, worker):
    gc.freeze()           # move every object in the master to a permanent generation: GC never scans them

def post_fork(server, worker):
    gc.enable()           # children collect only their own new objects</pre>
<p><code>gc.freeze()</code> (מגרסה 3.7) עוצר את הכתיבות של ה-GC; כתיבות refcount עדיין קורות לאובייקטים שנוגעים בהם, ולכן ה-<strong>immortal objects</strong> של 3.12 (PEP 683: <code>None</code>, מספרים קטנים ומחרוזות interned לא משנים refcount) עוזרים עוד קצת. מודדים שיתוף אמיתי עם <code>smem -k -P gunicorn</code> (USS = פרטי, PSS = חלק הוגן) או עם <code>grep -E 'Private|Shared' /proc/&lt;pid&gt;/smaps_rollup</code>, לא עם RSS, שסופר דפים משותפים בכל process.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם <code>--preload</code> כל מה שנפתח בזמן ה-import <em>משותף</em> לכל ה-workers אחרי ה-fork: חיבור ל-DB, gRPC channel, Kafka producer, thread. שני processes על socket אחד משחיתים את הפרוטוקול. יוצרים חיבורים בעצלות בתוך כל worker (או ב-<code>post_fork</code>). בנוסף, עם <code>--preload</code> טעינה מחדש עם SIGHUP לא קולטת קוד חדש; צריך לעשות restart ל-master (ב-Kubernetes: לגלגל את ה-Pods).</blockquote>`
      }
    },
    {
      h: { en: "Recycling and timeouts: --max-requests, worker timeout vs LB timeout", he: "מחזור ו-timeouts: --max-requests, worker timeout מול LB timeout" },
      body: {
        en: `<pre>gunicorn app.wsgi -c gunicorn.conf.py \\
  --max-requests 2000 --max-requests-jitter 200 \\
  --timeout 30 --graceful-timeout 25 --keep-alive 75 \\
  --worker-tmp-dir /dev/shm</pre>
<ul>
<li><strong><code>--max-requests</code></strong> restarts a worker after N requests, capping slow leaks and fragmentation. Without <strong>jitter</strong>, all workers started together hit 2,000 together and restart at the same moment: a capacity hole and a latency spike every few minutes under load. Jitter spreads restarts randomly over 2,000-2,200.</li>
<li><strong><code>--timeout</code></strong> is a heartbeat, not a request timeout: each worker touches a temp file; the master SIGKILLs any worker silent for 30 s (<code>[CRITICAL] WORKER TIMEOUT (pid:42)</code>). For sync workers a slow request <em>is</em> a silent worker. For gthread/async workers the heartbeat thread keeps going while a request hangs, so you need real per-request timeouts (DB <code>statement_timeout</code>, HTTP client timeouts).</li>
<li><strong><code>--worker-tmp-dir /dev/shm</code></strong>: the heartbeat file lives on tmpfs; on a slow or overlay disk the heartbeat itself can block and trigger false timeouts.</li>
<li><strong>Keep-alive vs LB idle timeout</strong>: the app must keep idle connections open <em>longer</em> than the load balancer (ALB default 60 s, so 65-75 s), otherwise the app closes a connection the LB is about to reuse, and the client gets a random 502.</li>
<li><strong>Request timeout ladder</strong>: DB 5 s &lt; worker 30 s &lt; LB 60 s, so the innermost layer fails first with a clean error.</li>
</ul>
<p>uvicorn has <code>--limit-max-requests</code> (no jitter of its own: add replicas, or run under gunicorn with <code>UvicornWorker</code> to get jitter). Celery's equivalent is <code>worker_max_tasks_per_child</code> and <code>worker_max_memory_per_child</code> (KiB).</p>`,
        he: `<pre>gunicorn app.wsgi -c gunicorn.conf.py \\
  --max-requests 2000 --max-requests-jitter 200 \\
  --timeout 30 --graceful-timeout 25 --keep-alive 75 \\
  --worker-tmp-dir /dev/shm</pre>
<ul>
<li><strong><code>--max-requests</code></strong> מפעיל מחדש worker אחרי N בקשות, ומגביל דליפות איטיות ופרגמנטציה. בלי <strong>jitter</strong>, כל ה-workers שעלו ביחד מגיעים ל-2,000 ביחד ועושים restart באותו רגע: חור בקיבולת וקפיצת latency כל כמה דקות בעומס. ה-jitter מפזר את ה-restarts באקראי בין 2,000 ל-2,200.</li>
<li><strong><code>--timeout</code></strong> הוא heartbeat, לא timeout לבקשה: כל worker נוגע בקובץ זמני, וה-master שולח SIGKILL לכל worker ששתק 30 שניות (<code>[CRITICAL] WORKER TIMEOUT (pid:42)</code>). ב-sync workers בקשה איטית <em>היא</em> worker שותק. ב-gthread או async ה-thread של ה-heartbeat ממשיך לעבוד בזמן שבקשה תקועה, אז צריך timeouts אמיתיים לכל בקשה (<code>statement_timeout</code> ב-DB, timeouts ב-HTTP client).</li>
<li><strong><code>--worker-tmp-dir /dev/shm</code></strong>: קובץ ה-heartbeat יושב על tmpfs; על דיסק איטי או overlay ה-heartbeat עצמו יכול להיחסם ולגרום ל-timeouts שגויים.</li>
<li><strong>Keep-alive מול idle timeout של ה-LB</strong>: האפליקציה חייבת להחזיק connections פנויים פתוחים <em>יותר</em> זמן מה-load balancer (ב-ALB ברירת המחדל 60 שניות, אז 65-75), אחרת האפליקציה סוגרת connection שה-LB עומד להשתמש בו שוב, והלקוח מקבל 502 אקראי.</li>
<li><strong>סולם ה-timeouts לבקשה</strong>: DB 5 s &lt; worker 30 s &lt; LB 60 s, כך שהשכבה הפנימית נכשלת ראשונה עם שגיאה נקייה.</li>
</ul>
<p>ב-uvicorn יש <code>--limit-max-requests</code> (בלי jitter משלו: מוסיפים replicas, או מריצים תחת gunicorn עם <code>UvicornWorker</code> כדי לקבל jitter). המקבילה ב-Celery היא <code>worker_max_tasks_per_child</code> ו-<code>worker_max_memory_per_child</code> (KiB).</p>`
      }
    },
    {
      h: { en: "Graceful shutdown on Kubernetes: PID 1, exec form, preStop, tini", he: "Graceful shutdown ב-Kubernetes: PID 1, exec form, preStop, tini" },
      body: {
        en: `<p>On a rollout, kubelet sends SIGTERM and, <em>in parallel</em>, the endpoint controller removes the Pod from Services. kube-proxy and ingress controllers take a few seconds to notice, so for a moment new requests still arrive at a process that is shutting down. The sequence that works:</p>
<pre># deployment.yaml (excerpt)
spec:
  terminationGracePeriodSeconds: 40
  containers:
  - name: app
    lifecycle:
      preStop:
        sleep: { seconds: 8 }        # k8s 1.30+; older: exec: { command: ["sleep", "8"] }
    readinessProbe:
      httpGet: { path: /readyz, port: 8000 }
      periodSeconds: 5
      failureThreshold: 1</pre>
<ol>
<li>preStop sleeps 8 s while traffic drains away from the Pod.</li>
<li>SIGTERM reaches gunicorn: it stops accepting, gives workers <code>--graceful-timeout 25</code> to finish in-flight requests. uvicorn does the same with <code>--timeout-graceful-shutdown</code>.</li>
<li>8 + 25 &lt; 40, so SIGKILL never cuts a request in half.</li>
</ol>
<p><strong>Signals must actually arrive.</strong> Shell-form <code>CMD gunicorn app:app</code> runs <code>/bin/sh -c "gunicorn ..."</code>; sh is PID 1 and doesn't forward SIGTERM, so Kubernetes waits the full 40 s and SIGKILLs. Use exec form, and if your entrypoint is a script, end it with <code>exec</code>:</p>
<pre>ENTRYPOINT ["tini", "--"]                      # or: docker run --init / shareProcessNamespace
CMD ["gunicorn", "app.wsgi", "-c", "gunicorn.conf.py"]

# entrypoint.sh
#!/bin/sh
set -e
python -m app.check_config
exec "$@"                                      # replace the shell; gunicorn becomes PID 1</pre>
<p>Why <strong>tini</strong>? The kernel ignores signals sent to PID 1 unless the process installed a handler for them. gunicorn and uvicorn install SIGTERM handlers, but a plain <code>python worker.py</code> as PID 1 doesn't (Python only handles SIGINT by default), so SIGTERM does nothing. PID 1 must also reap zombie children from <code>subprocess</code> calls. tini (or <code>docker run --init</code>) does both in a few KB. In plain Python workers, add <code>signal.signal(signal.SIGTERM, handler)</code> that stops taking new work and finishes the current item.</p>
<p><strong>Health endpoints</strong>: <code>/healthz</code> (liveness) returns 200 if the process can answer, with no dependency checks; <code>/readyz</code> checks what this instance needs to serve (DB pool can check out a connection in under 1 s) and flips to 503 on SIGTERM. In an async app, liveness failing usually means the event loop is blocked, which is exactly the on-call scenario below.</p>`,
        he: `<p>ב-rollout, ה-kubelet שולח SIGTERM, ו-<em>במקביל</em> ה-endpoint controller מוציא את ה-Pod מה-Services. ל-kube-proxy ול-ingress controllers לוקח כמה שניות לשים לב, אז לרגע בקשות חדשות עדיין מגיעות ל-process שנמצא בכיבוי. הרצף שעובד:</p>
<pre># deployment.yaml (excerpt)
spec:
  terminationGracePeriodSeconds: 40
  containers:
  - name: app
    lifecycle:
      preStop:
        sleep: { seconds: 8 }        # k8s 1.30+; older: exec: { command: ["sleep", "8"] }
    readinessProbe:
      httpGet: { path: /readyz, port: 8000 }
      periodSeconds: 5
      failureThreshold: 1</pre>
<ol>
<li>ה-preStop ישן 8 שניות בזמן שהטראפיק מתנקז מה-Pod.</li>
<li>ה-SIGTERM מגיע ל-gunicorn: הוא מפסיק לקבל בקשות ונותן ל-workers <code>--graceful-timeout 25</code> לסיים את מה שבדרך. uvicorn עושה אותו דבר עם <code>--timeout-graceful-shutdown</code>.</li>
<li>8 + 25 &lt; 40, אז SIGKILL אף פעם לא חותך בקשה באמצע.</li>
</ol>
<p><strong>הסיגנלים צריכים להגיע בפועל.</strong> CMD בצורת shell כמו <code>CMD gunicorn app:app</code> מריץ <code>/bin/sh -c "gunicorn ..."</code>; ה-sh הוא PID 1 והוא לא מעביר SIGTERM, אז Kubernetes מחכה את כל 40 השניות ושולח SIGKILL. משתמשים ב-exec form, ואם ה-entrypoint הוא סקריפט, מסיימים אותו ב-<code>exec</code>:</p>
<pre>ENTRYPOINT ["tini", "--"]                      # or: docker run --init / shareProcessNamespace
CMD ["gunicorn", "app.wsgi", "-c", "gunicorn.conf.py"]

# entrypoint.sh
#!/bin/sh
set -e
python -m app.check_config
exec "$@"                                      # replace the shell; gunicorn becomes PID 1</pre>
<p>למה <strong>tini</strong>? ה-kernel מתעלם מסיגנלים שנשלחים ל-PID 1 אלא אם ה-process התקין להם handler. gunicorn ו-uvicorn מתקינים handler ל-SIGTERM, אבל <code>python worker.py</code> פשוט כ-PID 1 לא (Python מטפל כברירת מחדל רק ב-SIGINT), אז SIGTERM לא עושה כלום. בנוסף PID 1 חייב לאסוף ילדי zombie מקריאות <code>subprocess</code>. tini (או <code>docker run --init</code>) עושה את שניהם בכמה KB. ב-workers פשוטים של Python מוסיפים <code>signal.signal(signal.SIGTERM, handler)</code> שמפסיק לקחת עבודה חדשה ומסיים את הפריט הנוכחי.</p>
<p><strong>Health endpoints</strong>: <code>/healthz</code> (liveness) מחזיר 200 אם ה-process מסוגל לענות, בלי בדיקת תלויות; <code>/readyz</code> בודק מה שה-instance הזה צריך כדי לשרת (ה-pool של ה-DB מצליח לתת connection בפחות משנייה) ועובר ל-503 ב-SIGTERM. באפליקציה אסינכרונית, כישלון ב-liveness אומר בדרך כלל שה-event loop חסום, וזה בדיוק תרחיש ה-on-call שבהמשך.</p>`
      }
    },
    {
      h: { en: "Logs, OpenTelemetry and Celery workers", he: "לוגים, OpenTelemetry ו-workers של Celery" },
      body: {
        en: `<p><strong>Structured logs</strong>: JSON to stdout, one line per event, with a request id carried in a <code>contextvars.ContextVar</code> (works across <code>await</code>s and <code>to_thread</code>; thread-locals don't follow asyncio tasks). structlog or <code>python-json-logger</code> both do it. Silence the duplicate access log (gunicorn's <em>or</em> your middleware's, not both).</p>
<pre>request_id: ContextVar[str] = ContextVar("request_id", default="-")
structlog.configure(processors=[structlog.contextvars.merge_contextvars,
                                structlog.processors.TimeStamper(fmt="iso"),
                                structlog.processors.JSONRenderer()])
# {"event":"order.created","order_id":981,"request_id":"9f2c","timestamp":"2026-11-22T10:01:12Z"}</pre>
<p><strong>OpenTelemetry auto-instrumentation</strong>: <code>opentelemetry-bootstrap -a install</code> then <code>opentelemetry-instrument gunicorn ...</code> patches Django/Flask/FastAPI, requests/httpx, psycopg, redis and more. With pre-fork servers, the SDK's batch exporter thread doesn't survive <code>fork()</code>; the OTel docs recommend initializing the SDK in gunicorn's <code>post_fork</code> hook, and uvicorn's own <code>--workers</code> mode is a known problem for auto-instrumentation, so prefer gunicorn with <code>UvicornWorker</code> or one process per Pod.</p>
<p><strong>Celery</strong> (the trade-offs vs durable execution engines are in <a href="#/lesson/arch-durable-execution">Durable Execution</a>):</p>
<table>
<tr><th>Setting</th><th>Default</th><th>Set it to</th><th>Why</th></tr>
<tr><td><code>worker_prefetch_multiplier</code></td><td>4</td><td>1 for long tasks</td><td>Each process reserves 4 messages; a 10-min task blocks 3 others that idle workers could run</td></tr>
<tr><td><code>task_acks_late</code></td><td>False</td><td>True (+ idempotent tasks)</td><td>Ack after success, so a SIGKILLed/OOMKilled worker's task is redelivered instead of lost</td></tr>
<tr><td><code>task_reject_on_worker_lost</code></td><td>False</td><td>True (with acks_late)</td><td>Requeue when the worker process dies mid-task</td></tr>
<tr><td>Redis/SQS <code>visibility_timeout</code></td><td>Redis 1 h, SQS 30 s</td><td>&gt; longest task (and ETA/countdown)</td><td>Unacked message reappears after it: a 2-hour task on Redis defaults runs twice</td></tr>
<tr><td><code>task_time_limit</code> / <code>task_soft_time_limit</code></td><td>none</td><td>e.g. 600 / 540</td><td>Soft raises <code>SoftTimeLimitExceeded</code> to clean up; hard kills the child</td></tr>
<tr><td><code>worker_max_tasks_per_child</code></td><td>none</td><td>e.g. 500</td><td>Recycle prefork children against leaks</td></tr>
</table>
<p>On SIGTERM a Celery worker does a <em>warm shutdown</em>: stop consuming, finish running tasks. So <code>terminationGracePeriodSeconds</code> must exceed your longest task, or acks_late redelivery will cover the cut. Autoscale workers on queue depth (KEDA with the Redis/RabbitMQ/SQS scaler), not CPU.</p>`,
        he: `<p><strong>לוגים מובנים</strong>: JSON ל-stdout, שורה לכל אירוע, עם request id שנישא ב-<code>contextvars.ContextVar</code> (עובד דרך <code>await</code>-ים ו-<code>to_thread</code>; thread-locals לא עוקבים אחרי tasks של asyncio). גם structlog וגם <code>python-json-logger</code> עושים את זה. משתיקים את ה-access log הכפול (של gunicorn <em>או</em> של ה-middleware שלך, לא שניהם).</p>
<pre>request_id: ContextVar[str] = ContextVar("request_id", default="-")
structlog.configure(processors=[structlog.contextvars.merge_contextvars,
                                structlog.processors.TimeStamper(fmt="iso"),
                                structlog.processors.JSONRenderer()])
# {"event":"order.created","order_id":981,"request_id":"9f2c","timestamp":"2026-11-22T10:01:12Z"}</pre>
<p><strong>OpenTelemetry עם auto-instrumentation</strong>: <code>opentelemetry-bootstrap -a install</code> ואז <code>opentelemetry-instrument gunicorn ...</code> עושה patch ל-Django/Flask/FastAPI, requests/httpx, psycopg, redis ועוד. בשרתי pre-fork, ה-thread של ה-batch exporter ב-SDK לא שורד <code>fork()</code>; התיעוד של OTel ממליץ לאתחל את ה-SDK ב-hook של <code>post_fork</code> ב-gunicorn, ומצב <code>--workers</code> של uvicorn עצמו הוא בעיה ידועה ל-auto-instrumentation, אז עדיף gunicorn עם <code>UvicornWorker</code> או process אחד לכל Pod.</p>
<p><strong>Celery</strong> (ההשוואה למנועי durable execution נמצאת ב-<a href="#/lesson/arch-durable-execution">Durable Execution</a>):</p>
<table>
<tr><th>הגדרה</th><th>ברירת מחדל</th><th>לשנות ל-</th><th>למה</th></tr>
<tr><td><code>worker_prefetch_multiplier</code></td><td>4</td><td>1 ל-tasks ארוכים</td><td>כל process שומר לעצמו 4 הודעות; task של 10 דקות חוסם 3 אחרות ש-workers פנויים יכלו להריץ</td></tr>
<tr><td><code>task_acks_late</code></td><td>False</td><td>True (+ tasks אידמפוטנטיים)</td><td>ack אחרי הצלחה, כך ש-task של worker שקיבל SIGKILL או OOMKill נשלח שוב במקום ללכת לאיבוד</td></tr>
<tr><td><code>task_reject_on_worker_lost</code></td><td>False</td><td>True (עם acks_late)</td><td>מחזיר לתור כשה-process של ה-worker מת באמצע task</td></tr>
<tr><td><code>visibility_timeout</code> של Redis/SQS</td><td>Redis שעה, SQS 30 s</td><td>&gt; ה-task הכי ארוך (וגם ETA/countdown)</td><td>הודעה בלי ack חוזרת לתור אחריו: task של שעתיים עם ברירות המחדל של Redis רץ פעמיים</td></tr>
<tr><td><code>task_time_limit</code> / <code>task_soft_time_limit</code></td><td>אין</td><td>למשל 600 / 540</td><td>ה-soft זורק <code>SoftTimeLimitExceeded</code> כדי לנקות; ה-hard הורג את ה-child</td></tr>
<tr><td><code>worker_max_tasks_per_child</code></td><td>אין</td><td>למשל 500</td><td>ממחזר את ה-children של prefork נגד דליפות</td></tr>
</table>
<p>ב-SIGTERM worker של Celery עושה <em>warm shutdown</em>: מפסיק לצרוך ומסיים את ה-tasks שרצים. לכן <code>terminationGracePeriodSeconds</code> חייב להיות ארוך מה-task הכי ארוך שלך, או ש-redelivery של acks_late יכסה את החיתוך. מתרחבים לפי עומק התור (KEDA עם scaler של Redis/RabbitMQ/SQS), לא לפי CPU.</p>`
      }
    }
  ],
  diagram: `kubectl rollout --> kubelet:  [preStop sleep 8s] --> SIGTERM --> tini (PID 1) --> gunicorn master
                    endpoints: remove Pod from Service (async, ~1-5 s to propagate)
gunicorn master (preload + gc.freeze) --fork--> worker 1..N   (shared pages, CoW)
   heartbeat file in /dev/shm   | --timeout 30: silent worker -> SIGKILL
   --max-requests 2000 +-200     | staggered recycling
   SIGTERM: stop accept -> finish in-flight (graceful-timeout 25) -> exit   (8 + 25 < 40)`,
  handsOn: [
    { cmd: "kubectl exec deploy/api -- cat /sys/fs/cgroup/cpu.max; kubectl exec deploy/api -- python -c \"import os; print(os.cpu_count(), os.process_cpu_count())\"", what: { en: "Compare the cgroup CPU quota with what Python thinks it has; size workers from the first.", he: "להשוות את ה-quota של ה-CPU ב-cgroup למה ש-Python חושב שיש לו; קובעים את מספר ה-workers לפי הראשון." } },
    { cmd: "kubectl exec deploy/api -- sh -c 'for p in $(pgrep -f \"gunicorn: worker\"); do grep -E \"^(Rss|Pss|Private_Dirty)\" /proc/$p/smaps_rollup; done'", what: { en: "See real per-worker memory: Pss and Private_Dirty show how much copy-on-write sharing survived since the fork.", he: "לראות זיכרון אמיתי לכל worker: Pss ו-Private_Dirty מראים כמה מהשיתוף ב-copy-on-write שרד מאז ה-fork." } },
    { cmd: "kubectl exec deploy/api -- ps -o pid,ppid,comm,args -e", what: { en: "Check who is PID 1: tini or gunicorn, not /bin/sh. A shell as PID 1 means SIGTERM won't reach the server.", he: "לבדוק מי ה-PID 1: tini או gunicorn, לא /bin/sh. shell בתור PID 1 אומר ש-SIGTERM לא יגיע לשרת." } },
    { cmd: "kubectl delete pod api-7d9f --wait=false && kubectl logs -f api-7d9f", what: { en: "Watch a graceful shutdown: 'Handling signal: term', workers exiting, then 'Shutting down: Master' well before the grace period ends.", he: "לצפות ב-graceful shutdown: 'Handling signal: term', workers שיוצאים, ואז 'Shutting down: Master' הרבה לפני שתקופת החסד נגמרת." } },
    { cmd: "celery -A proj inspect active && celery -A proj inspect reserved", what: { en: "See running vs prefetched (reserved) tasks per worker; many reserved with idle workers elsewhere means lower the prefetch multiplier.", he: "לראות tasks שרצים מול tasks שנשמרו מראש (reserved) לכל worker; הרבה reserved כשיש workers פנויים במקום אחר אומר להוריד את ה-prefetch multiplier." } }
  ],
  mnemonic: {
    en: "\"Limit, Preload+Freeze, Jitter, Exec+Tini, Sleep then Drain, Prefetch 1 + Ack Late.\"",
    he: "\"Limit, Preload+Freeze, Jitter, Exec+Tini, קודם Sleep ואז Drain, Prefetch 1 + Ack Late.\""
  },
  pitfalls: [
    { en: "Computing workers from os.cpu_count() inside a Pod: it returns the node's cores, so a 1-CPU Pod on a 64-core node spawns 129 workers and gets OOMKilled or throttled.", he: "לחשב workers לפי os.cpu_count() בתוך Pod: הוא מחזיר את הליבות של ה-node, אז Pod עם CPU אחד על node עם 64 ליבות מרים 129 workers ומקבל OOMKill או throttling." },
    { en: "Opening a DB connection or starting a thread at import time with --preload: every forked worker shares the same socket, producing corrupted protocol errors under load.", he: "לפתוח חיבור ל-DB או להפעיל thread בזמן ה-import עם --preload: כל worker אחרי fork חולק את אותו socket, וזה נגמר בשגיאות פרוטוקול משובשות בעומס." },
    { en: "Shell-form CMD or an entrypoint script without exec: SIGTERM stops at /bin/sh, every rollout waits the full grace period and ends with SIGKILL and dropped requests.", he: "CMD בצורת shell או סקריפט entrypoint בלי exec: ה-SIGTERM נעצר ב-/bin/sh, כל rollout מחכה את כל תקופת החסד ונגמר ב-SIGKILL ובבקשות שנזרקו." },
    { en: "Celery on Redis with 2-hour tasks and the default 1-hour visibility timeout: the task is delivered to a second worker while the first is still running it.", he: "Celery על Redis עם tasks של שעתיים וה-visibility timeout של שעה כברירת מחדל: ה-task נשלח ל-worker שני בזמן שהראשון עדיין מריץ אותו." }
  ],
  interview: [
    { q: { en: "Why does a gunicorn worker's memory grow after fork even with --preload and no leak?", he: "למה הזיכרון של worker ב-gunicorn גדל אחרי fork גם עם --preload ובלי דליפה?" },
      a: { en: "Copy-on-write shares pages until someone writes to them, and CPython writes on reads: every reference increments ob_refcnt in the object's header, and the cycle GC writes GC bookkeeping for every tracked object it scans. Each write copies a 4 KiB page into the child, so private memory climbs toward the full app size. Mitigations: gc.disable() during import, gc.freeze() just before fork so the GC never scans inherited objects, gc.enable() in post_fork; immortal objects in 3.12+ help for core singletons; measure with PSS/USS, not RSS; and recycle workers with --max-requests and jitter.", he: "Copy-on-write משתף דפים עד שמישהו כותב אליהם, ו-CPython כותב גם בקריאה: כל reference מגדיל את ob_refcnt ב-header של האובייקט, וה-GC של המעגלים כותב נתוני ניהול לכל אובייקט שהוא סורק. כל כתיבה מעתיקה דף של 4 KiB לילד, אז הזיכרון הפרטי מטפס לכיוון הגודל המלא של האפליקציה. פתרונות: gc.disable() בזמן ה-import, gc.freeze() ממש לפני ה-fork כך שה-GC לא סורק אובייקטים שעברו בירושה, gc.enable() ב-post_fork; אובייקטים immortal מ-3.12 עוזרים ל-singletons הבסיסיים; מודדים עם PSS/USS ולא RSS; וממחזרים workers עם --max-requests ו-jitter." } },
    { q: { en: "Every deploy of your Python API causes a burst of 502s. Walk through the causes.", he: "כל deploy של ה-API שלך ב-Python גורם לגל של 502. תעבור על הסיבות." },
      a: { en: "First, does SIGTERM reach the server? A shell-form CMD means sh is PID 1, nothing drains, SIGKILL after the grace period. Second, the endpoint propagation race: the Pod gets SIGTERM while kube-proxy/ingress still route to it; add a preStop sleep of 5-10 s and flip /readyz to failing. Third, graceful timeout vs terminationGracePeriodSeconds: preStop + graceful timeout must be less than the grace period. Fourth, keep-alive: app idle timeout must exceed the LB idle timeout, or the LB reuses connections the app just closed. I'd confirm with LB logs (target reset vs 502 from upstream) and the shutdown log lines.", he: "ראשית, האם ה-SIGTERM מגיע לשרת? CMD בצורת shell אומר שה-sh הוא PID 1, אין ניקוז, ו-SIGKILL אחרי תקופת החסד. שנית, ה-race של עדכון ה-endpoints: ה-Pod מקבל SIGTERM בזמן ש-kube-proxy או ה-ingress עדיין מנתבים אליו; מוסיפים preStop sleep של 5-10 שניות ומעבירים את /readyz לכישלון. שלישית, graceful timeout מול terminationGracePeriodSeconds: ה-preStop ועוד ה-graceful timeout חייבים להיות קצרים מתקופת החסד. רביעית, keep-alive: ה-idle timeout של האפליקציה חייב להיות ארוך מזה של ה-LB, אחרת ה-LB משתמש שוב ב-connections שהאפליקציה בדיוק סגרה. הייתי מאמת עם הלוגים של ה-LB (target reset מול 502 מה-upstream) ועם שורות הלוג של הכיבוי." } },
    { q: { en: "How do you configure Celery so tasks are neither lost nor run twice when workers die?", he: "איך מגדירים Celery כך ש-tasks לא ילכו לאיבוד וגם לא ירוצו פעמיים כש-workers מתים?" },
      a: { en: "You can't get exactly-once from the broker, so: acks_late=True plus task_reject_on_worker_lost=True so a dead worker's task is redelivered (at-least-once), and make every task idempotent (idempotency key, upsert, check-before-act) so a second run is harmless. Set prefetch_multiplier=1 for long tasks, a broker visibility timeout longer than the longest task including ETA delays, soft/hard time limits, and terminationGracePeriodSeconds long enough for warm shutdown. For multi-step workflows that must survive crashes with state, I'd look at a durable execution engine instead.", he: "אי אפשר לקבל exactly-once מה-broker, אז: acks_late=True יחד עם task_reject_on_worker_lost=True כדי ש-task של worker מת יישלח שוב (at-least-once), וכל task אידמפוטנטי (idempotency key, upsert, בדיקה לפני פעולה) כך שהרצה שנייה לא מזיקה. prefetch_multiplier=1 ל-tasks ארוכים, visibility timeout של ה-broker ארוך מה-task הכי ארוך כולל עיכובי ETA, מגבלות זמן soft ו-hard, ו-terminationGracePeriodSeconds ארוך מספיק ל-warm shutdown. ל-workflows של כמה שלבים שצריכים לשרוד קריסות עם state, הייתי בודק מנוע durable execution במקום." } }
  ],
  quiz: [
    { q: { en: "A Pod has a 2-CPU limit on a 48-core node. What does os.cpu_count() return inside it?", he: "ל-Pod יש limit של 2 CPU על node עם 48 ליבות. מה מחזיר os.cpu_count() בתוכו?" },
      options: [ { en: "2", he: "2" }, { en: "48", he: "48" }, { en: "1", he: "1" }, { en: "It raises an error", he: "זורק שגיאה" } ],
      answer: 1, explain: { en: "CFS quotas don't change the visible CPU count. Read /sys/fs/cgroup/cpu.max (or set WEB_CONCURRENCY explicitly).", he: "CFS quota לא משנה את מספר ה-CPUs הנראה. קוראים את /sys/fs/cgroup/cpu.max (או קובעים WEB_CONCURRENCY במפורש)." } },
    { q: { en: "What does gc.freeze() before fork achieve?", he: "מה gc.freeze() לפני fork משיג?" },
      options: [ { en: "Stops refcounting", he: "עוצר refcounting" }, { en: "The GC stops scanning (and writing to) inherited objects, so their pages stay shared", he: "ה-GC מפסיק לסרוק (ולכתוב ל-) אובייקטים שעברו בירושה, אז הדפים שלהם נשארים משותפים" }, { en: "Freezes the worker until SIGCONT", he: "מקפיא את ה-worker עד SIGCONT" }, { en: "Makes objects immutable", he: "הופך אובייקטים ל-immutable" } ],
      answer: 1, explain: { en: "It moves all current objects to a permanent generation. Refcount writes still happen on objects you touch.", he: "הוא מעביר את כל האובייקטים הקיימים לדור קבוע. כתיבות refcount עדיין קורות לאובייקטים שנוגעים בהם." } },
    { q: { en: "Why add --max-requests-jitter to --max-requests?", he: "למה להוסיף את הדגל --max-requests-jitter לצד --max-requests?" },
      options: [ { en: "To randomize request routing", he: "כדי לנתב בקשות באקראי" }, { en: "So workers don't all restart at the same moment", he: "כדי שה-workers לא יעשו restart כולם באותו רגע" }, { en: "To add latency for testing", he: "כדי להוסיף latency לבדיקות" }, { en: "It enables graceful shutdown", he: "זה מפעיל graceful shutdown" } ],
      answer: 1, explain: { en: "Workers started together would hit the limit together; jitter staggers the restarts.", he: "workers שעלו ביחד יגיעו למגבלה ביחד; ה-jitter מפזר את ה-restarts." } },
    { q: { en: "terminationGracePeriodSeconds is 30, preStop sleeps 10 s, gunicorn --graceful-timeout is 30. What happens to a 25-second request during rollout?", he: "terminationGracePeriodSeconds הוא 30, ה-preStop ישן 10 שניות, והדגל --graceful-timeout של gunicorn הוא 30. מה קורה לבקשה של 25 שניות בזמן rollout?" },
      options: [ { en: "It completes", he: "היא מסתיימת" }, { en: "It may be cut by SIGKILL, because 10 + 25 > 30", he: "היא עלולה להיחתך ב-SIGKILL, כי 10 + 25 > 30" }, { en: "gunicorn extends the grace period", he: "gunicorn מאריך את תקופת החסד" }, { en: "The request is retried by Kubernetes", he: "Kubernetes שולח את הבקשה שוב" } ],
      answer: 1, explain: { en: "The grace period clock includes preStop. Keep preStop + graceful timeout below terminationGracePeriodSeconds.", he: "השעון של תקופת החסד כולל את ה-preStop. שומרים על preStop + graceful timeout מתחת ל-terminationGracePeriodSeconds." } }
  ],
  related: ["python-web-frameworks", "web-service-production-checklist", "runtime-threads-in-containers", "k8s-probes", "processes-linux", "arch-durable-execution", "py-asyncio-deep", "py-performance-memory"]
});

INFRA.lessons.push({
  id: "py-interview-toolkit",
  track: "python",
  order: 10,
  icon: "🧰",
  level: 2,
  minutes: 16,
  title: { en: "Python for Coding Interviews: the Stdlib Toolkit and Templates", he: "Python לראיונות קוד: ארגז הכלים של ה-stdlib ותבניות" },
  tldr: {
    en: "Interview Python is a small toolkit used fluently: Counter, defaultdict, deque, heapq (min-heap only), bisect, itertools and functools.cache; know which operations are O(n) (list.pop(0), x in list, str +=), the recursion limit of 1000, // and % with negatives, and have BFS, union-find, two pointers and sliding window ready as muscle memory, while you talk through every decision.",
    he: "Python בראיון זה ארגז כלים קטן שמשתמשים בו בשטף: Counter, defaultdict, deque, heapq (רק min-heap), bisect, itertools ו-functools.cache. צריך לדעת אילו פעולות הן O(n) (list.pop(0), x in list, str +=), את מגבלת הרקורסיה של 1000, את // ו-% עם מספרים שליליים, ולהחזיק BFS, union-find, two pointers ו-sliding window בזיכרון השריר, תוך כדי שאתה מסביר בקול כל החלטה."
  },
  analogy: {
    en: "A coding interview is a cooking show with a 45-minute clock. You won't win by forging your own knife on camera (writing a heap from scratch); you win by knowing exactly which drawer holds the peeler (heapq, Counter, deque), using it without looking, and narrating what you're doing so the judges can follow. The templates are your mise en place: chopped and ready before the clock starts.",
    he: "ראיון קוד הוא תוכנית בישול עם שעון של 45 דקות. לא מנצחים בזה שמחשלים סכין בשידור חי (כותבים heap מאפס); מנצחים בזה שיודעים בדיוק באיזו מגירה נמצא הקולפן (heapq, Counter, deque), משתמשים בו בלי להסתכל, ומספרים מה עושים כדי שהשופטים יוכלו לעקוב. התבניות הן ה-mise en place שלך: חתוכות ומוכנות לפני שהשעון מתחיל."
  },
  sections: [
    {
      h: { en: "collections: Counter, defaultdict, deque, OrderedDict", he: "collections: Counter, defaultdict, deque, OrderedDict" },
      body: {
        en: `<pre>from collections import Counter, defaultdict, deque, OrderedDict

c = Counter("mississippi")          # Counter({'i': 4, 's': 4, 'p': 2, 'm': 1})
c.most_common(2)                    # [('i', 4), ('s', 4)]   O(n log k)
c["z"]                              # 0, missing keys don't raise
Counter("abc") == Counter("cab")    # anagram check in one line
c1 - c2, c1 &amp; c2                    # multiset difference / intersection

graph = defaultdict(list)           # adjacency list without "if key not in"
for a, b in edges:
    graph[a].append(b); graph[b].append(a)

q = deque([start])                  # O(1) append/popleft at both ends
q.append(x); q.popleft(); q.appendleft(y)
window = deque(maxlen=3)            # auto-drops the oldest: last-N values</pre>
<p><strong>OrderedDict for LRU</strong>: <code>move_to_end(key)</code> and <code>popitem(last=False)</code> are O(1). A plain <code>dict</code> keeps insertion order (3.7+) but has no O(1) move-to-end, which is why the interview answer to <a href="#/interview/code/lru-cache">LRU Cache</a> in Python is OrderedDict, or a dict plus a doubly linked list if the interviewer says "no OrderedDict".</p>
<pre>class LRU:
    def __init__(self, cap): self.cap, self.d = cap, OrderedDict()
    def get(self, k):
        if k not in self.d: return -1
        self.d.move_to_end(k); return self.d[k]
    def put(self, k, v):
        self.d[k] = v; self.d.move_to_end(k)
        if len(self.d) &gt; self.cap: self.d.popitem(last=False)</pre>
<blockquote>💡 Real world: these aren't toys. <code>deque(maxlen=N)</code> is a ring buffer for "last N latencies", <code>Counter</code> is how you count status codes in a log file, and an LRU dict is what sits inside every cache. <a href="#/lesson/infra-data-structures">The data structures inside real infrastructure</a> maps each one to the systems that use it.</blockquote>`,
        he: `<pre>from collections import Counter, defaultdict, deque, OrderedDict

c = Counter("mississippi")          # Counter({'i': 4, 's': 4, 'p': 2, 'm': 1})
c.most_common(2)                    # [('i', 4), ('s', 4)]   O(n log k)
c["z"]                              # 0, missing keys don't raise
Counter("abc") == Counter("cab")    # anagram check in one line
c1 - c2, c1 &amp; c2                    # multiset difference / intersection

graph = defaultdict(list)           # adjacency list without "if key not in"
for a, b in edges:
    graph[a].append(b); graph[b].append(a)

q = deque([start])                  # O(1) append/popleft at both ends
q.append(x); q.popleft(); q.appendleft(y)
window = deque(maxlen=3)            # auto-drops the oldest: last-N values</pre>
<p><strong>OrderedDict ל-LRU</strong>: <code>move_to_end(key)</code> ו-<code>popitem(last=False)</code> הם O(1). <code>dict</code> רגיל שומר על סדר ההכנסה (מגרסה 3.7) אבל אין לו move-to-end ב-O(1), ולכן התשובה של ראיון ל-<a href="#/interview/code/lru-cache">LRU Cache</a> ב-Python היא OrderedDict, או dict ועוד רשימה מקושרת דו-כיוונית אם המראיין אומר "בלי OrderedDict".</p>
<pre>class LRU:
    def __init__(self, cap): self.cap, self.d = cap, OrderedDict()
    def get(self, k):
        if k not in self.d: return -1
        self.d.move_to_end(k); return self.d[k]
    def put(self, k, v):
        self.d[k] = v; self.d.move_to_end(k)
        if len(self.d) &gt; self.cap: self.d.popitem(last=False)</pre>
<blockquote>💡 מהשטח: אלה לא צעצועים. <code>deque(maxlen=N)</code> הוא ring buffer ל-"N ה-latencies האחרונים", <code>Counter</code> זה איך סופרים status codes בקובץ לוג, ו-dict של LRU הוא מה שיושב בתוך כל cache. ב-<a href="#/lesson/infra-data-structures">מבני הנתונים בתוך תשתיות אמיתיות</a> יש מיפוי של כל אחד מהם למערכות שמשתמשות בו.</blockquote>`
      }
    },
    {
      h: { en: "heapq, bisect and sorting", he: "heapq, bisect ומיון" },
      body: {
        en: `<p><strong>heapq is a min-heap on a plain list</strong>, nothing more. For a max-heap, push negated keys. For objects, push tuples, and add a tie-breaker so Python never has to compare two non-comparable payloads (<code>TypeError: '&lt;' not supported between instances of 'dict' and 'dict'</code>).</p>
<pre>import heapq, itertools
h, seq = [], itertools.count()
heapq.heappush(h, (priority, next(seq), task))   # seq = tie-breaker, never compares tasks
prio, _, task = heapq.heappop(h)              # O(log n)
heapq.heapify(nums)                           # O(n), in place
heapq.heappush(maxh, -x); top = -maxh[0]      # max-heap by negation
heapq.nlargest(10, ips.items(), key=lambda kv: kv[1])   # O(n log k)

# Top K frequent in O(n log k): the core of the "Top K Frequent IPs" problem
def top_k(items, k):
    return [x for x, _ in Counter(items).most_common(k)]</pre>
<p>Try it on <a href="#/interview/code/top-k-frequent-ips">Top K Frequent IPs</a>. Say out loud why a size-k heap (O(n log k)) beats sorting everything (O(n log n)) when k is small, and when bucket sort (O(n)) wins.</p>
<p><strong>bisect</strong> is binary search on a sorted list: <code>bisect_left(a, x)</code> gives the first index ≥ x, <code>bisect_right</code> the first index &gt; x. <code>insort</code> inserts in order, but that's O(n) because of the shift. Since 3.10 both take <code>key=</code>.</p>
<pre>from bisect import bisect_left, bisect_right
count_in_range = bisect_right(a, hi) - bisect_left(a, lo)    # how many in [lo, hi]
i = bisect_left(times, ts)                                   # first event at or after ts</pre>
<p><strong>Sorting</strong>: Timsort, O(n log n), and <strong>stable</strong>, so equal keys keep their order. Multi-key sorts use tuples; for "descending on one key, ascending on another" negate the numeric key, or sort twice (secondary key first) relying on stability.</p>
<pre>people.sort(key=lambda p: (-p.age, p.name))          # age desc, then name asc
logs.sort(key=lambda r: r.ts); logs.sort(key=lambda r: r.level)   # stable two-pass
sorted(words, key=str.lower)                          # never cmp=; use functools.cmp_to_key if you must</pre>`,
        he: `<p><strong>heapq הוא min-heap על רשימה רגילה</strong>, לא יותר. ל-max-heap דוחפים מפתחות שליליים. לאובייקטים דוחפים tuples, ומוסיפים שובר שוויון כדי ש-Python אף פעם לא יצטרך להשוות שני payloads שאי אפשר להשוות (<code>TypeError: '&lt;' not supported between instances of 'dict' and 'dict'</code>).</p>
<pre>import heapq, itertools
h, seq = [], itertools.count()
heapq.heappush(h, (priority, next(seq), task))   # seq = tie-breaker, never compares tasks
prio, _, task = heapq.heappop(h)              # O(log n)
heapq.heapify(nums)                           # O(n), in place
heapq.heappush(maxh, -x); top = -maxh[0]      # max-heap by negation
heapq.nlargest(10, ips.items(), key=lambda kv: kv[1])   # O(n log k)

# Top K frequent in O(n log k): the core of the "Top K Frequent IPs" problem
def top_k(items, k):
    return [x for x, _ in Counter(items).most_common(k)]</pre>
<p>נסה את זה על <a href="#/interview/code/top-k-frequent-ips">Top K Frequent IPs</a>. תגיד בקול למה heap בגודל k (O(n log k)) עדיף על מיון של הכל (O(n log n)) כש-k קטן, ומתי bucket sort (O(n)) מנצח.</p>
<p><strong>bisect</strong> הוא חיפוש בינארי על רשימה ממוינת: <code>bisect_left(a, x)</code> נותן את האינדקס הראשון שהוא ≥ x, ו-<code>bisect_right</code> את הראשון שהוא &gt; x. <code>insort</code> מכניס במקום הנכון, אבל זה O(n) בגלל ההזזה. מגרסה 3.10 שניהם מקבלים <code>key=</code>.</p>
<pre>from bisect import bisect_left, bisect_right
count_in_range = bisect_right(a, hi) - bisect_left(a, lo)    # how many in [lo, hi]
i = bisect_left(times, ts)                                   # first event at or after ts</pre>
<p><strong>מיון</strong>: Timsort, O(n log n), והוא <strong>יציב</strong>, כלומר מפתחות שווים שומרים על הסדר שלהם. מיון לפי כמה מפתחות עושים עם tuples; ל-"יורד לפי מפתח אחד ועולה לפי אחר" הופכים את הסימן של המפתח המספרי, או ממיינים פעמיים (קודם המפתח המשני) ומסתמכים על היציבות.</p>
<pre>people.sort(key=lambda p: (-p.age, p.name))          # age desc, then name asc
logs.sort(key=lambda r: r.ts); logs.sort(key=lambda r: r.level)   # stable two-pass
sorted(words, key=str.lower)                          # never cmp=; use functools.cmp_to_key if you must</pre>`
      }
    },
    {
      h: { en: "itertools, functools.cache, and the recursion limit", he: "itertools, functools.cache ומגבלת הרקורסיה" },
      body: {
        en: `<pre>from itertools import groupby, accumulate, combinations, permutations, product, pairwise, chain

# groupby groups CONSECUTIVE equal keys: sort first or you get split groups
for k, grp in groupby(sorted(words, key=len), key=len): print(k, list(grp))
"".join(f"{ch}{len(list(g))}" for ch, g in groupby("aaabbc"))   # 'a3b2c1' run-length

prefix = [0, *accumulate(nums)]          # prefix sums: sum(nums[i:j]) == prefix[j] - prefix[i]
list(combinations([1,2,3], 2))           # [(1,2),(1,3),(2,3)]   n choose k
list(permutations("abc"))                # 6 orderings
list(product([0,1], repeat=3))           # all 8 bit patterns
list(pairwise([1,4,9]))                  # [(1,4),(4,9)]   3.10+
list(chain.from_iterable(matrix))        # flatten one level</pre>
<p><strong>Memoized DP</strong> in one decorator:</p>
<pre>from functools import cache              # 3.9+, = lru_cache(maxsize=None)
@cache
def ways(n):                             # climbing stairs
    return 1 if n &lt;= 1 else ways(n-1) + ways(n-2)
ways(500)       # fine
ways(5000)      # RecursionError: maximum recursion depth exceeded</pre>
<p>CPython's default recursion limit is <strong>1000</strong> frames (<code>sys.getrecursionlimit()</code>). <code>sys.setrecursionlimit(10**6)</code> is the usual quick fix, but deep recursion can still crash the C stack, and 3.12+ changed how C-level recursion is counted. Safer: convert to bottom-up DP, or turn DFS into an explicit stack. Also: <code>@cache</code> holds every result forever; inside a class method it pins <code>self</code> (call <code>ways.cache_clear()</code> between test cases).</p>
<pre>def dfs_iterative(graph, start):         # no recursion limit, same order as recursive preorder
    seen, stack = {start}, [start]
    while stack:
        node = stack.pop()
        for nxt in reversed(graph[node]):
            if nxt not in seen:
                seen.add(nxt); stack.append(nxt)
    return seen</pre>`,
        he: `<pre>from itertools import groupby, accumulate, combinations, permutations, product, pairwise, chain

# groupby groups CONSECUTIVE equal keys: sort first or you get split groups
for k, grp in groupby(sorted(words, key=len), key=len): print(k, list(grp))
"".join(f"{ch}{len(list(g))}" for ch, g in groupby("aaabbc"))   # 'a3b2c1' run-length

prefix = [0, *accumulate(nums)]          # prefix sums: sum(nums[i:j]) == prefix[j] - prefix[i]
list(combinations([1,2,3], 2))           # [(1,2),(1,3),(2,3)]   n choose k
list(permutations("abc"))                # 6 orderings
list(product([0,1], repeat=3))           # all 8 bit patterns
list(pairwise([1,4,9]))                  # [(1,4),(4,9)]   3.10+
list(chain.from_iterable(matrix))        # flatten one level</pre>
<p><strong>DP עם memoization</strong> ב-decorator אחד:</p>
<pre>from functools import cache              # 3.9+, = lru_cache(maxsize=None)
@cache
def ways(n):                             # climbing stairs
    return 1 if n &lt;= 1 else ways(n-1) + ways(n-2)
ways(500)       # fine
ways(5000)      # RecursionError: maximum recursion depth exceeded</pre>
<p>מגבלת הרקורסיה של CPython כברירת מחדל היא <strong>1000</strong> frames (<code>sys.getrecursionlimit()</code>). <code>sys.setrecursionlimit(10**6)</code> הוא התיקון המהיר הרגיל, אבל רקורסיה עמוקה עדיין יכולה להפיל את ה-stack של C, ומגרסה 3.12 השתנה האופן שבו סופרים רקורסיה ברמת C. בטוח יותר: להמיר ל-DP מלמטה למעלה, או להפוך DFS ל-stack מפורש. ובנוסף: <code>@cache</code> מחזיק כל תוצאה לנצח; על method של class הוא מחזיק את <code>self</code> (קוראים ל-<code>ways.cache_clear()</code> בין מקרי בדיקה).</p>
<pre>def dfs_iterative(graph, start):         # no recursion limit, same order as recursive preorder
    seen, stack = {start}, [start]
    while stack:
        node = stack.pop()
        for nxt in reversed(graph[node]):
            if nxt not in seen:
                seen.add(nxt); stack.append(nxt)
    return seen</pre>`
      }
    },
    {
      h: { en: "Complexity cheat sheet and number gotchas", he: "דף עזר לסיבוכיות ומלכודות של מספרים" },
      body: {
        en: `<table>
<tr><th>Operation</th><th>Cost</th><th>Use instead</th></tr>
<tr><td><code>list.append</code>, <code>list.pop()</code>, <code>lst[i]</code></td><td>O(1) (append amortized)</td><td></td></tr>
<tr><td><code>list.pop(0)</code>, <code>list.insert(0, x)</code></td><td><strong>O(n)</strong></td><td><code>deque.popleft()</code> / <code>appendleft</code></td></tr>
<tr><td><code>x in list</code>, <code>list.index</code>, <code>list.remove</code></td><td><strong>O(n)</strong></td><td><code>set</code> / <code>dict</code>: O(1) average</td></tr>
<tr><td><code>lst[a:b]</code>, <code>lst + other</code>, <code>lst.copy()</code></td><td>O(k) copy</td><td>indices instead of slicing in loops</td></tr>
<tr><td><code>s += piece</code> in a loop</td><td>O(n²) worst case</td><td><code>"".join(parts)</code> or <code>io.StringIO</code></td></tr>
<tr><td><code>sorted</code>, <code>list.sort</code></td><td>O(n log n)</td><td><code>heapq.nsmallest(k, ...)</code> for small k</td></tr>
<tr><td><code>len(x)</code> for list/dict/set/str</td><td>O(1)</td><td></td></tr>
<tr><td><code>min(lst)</code>, <code>sum(lst)</code>, <code>max</code></td><td>O(n)</td><td>don't call inside a loop over the same list</td></tr>
</table>
<p><strong>Numbers:</strong></p>
<pre>2**100                  # ints are unbounded: no overflow (mention it when Java/C++ would overflow)
-7 // 2   # -4          # floor division rounds toward -infinity, not toward zero
-7 % 3    #  2          # result has the sign of the divisor
int(-7 / 2)  # -3       # truncation toward zero, like C
float("inf"), -math.inf # sentinels for min/max; math.isclose(a, b) for float equality
0.1 + 0.2 == 0.3        # False
mid = (lo + hi) // 2    # fine in Python; in Java say lo + (hi - lo) / 2</pre>
<p>Also handy: <code>divmod(a, b)</code>, <code>pow(b, e, mod)</code> (fast modular exponent), <code>math.gcd</code>, <code>math.comb</code>, <code>ord('a')</code>/<code>chr</code>, <code>str.isalnum</code>, <code>enumerate(seq, start=1)</code>, <code>zip(a, b, strict=True)</code> (3.10+), and <code>[[0]*m for _ in range(n)]</code>, never <code>[[0]*m]*n</code>, which repeats one shared row n times.</p>`,
        he: `<table>
<tr><th>פעולה</th><th>עלות</th><th>במה להשתמש במקום</th></tr>
<tr><td><code>list.append</code>, <code>list.pop()</code>, <code>lst[i]</code></td><td>O(1) (append בממוצע)</td><td></td></tr>
<tr><td><code>list.pop(0)</code>, <code>list.insert(0, x)</code></td><td><strong>O(n)</strong></td><td><code>deque.popleft()</code> / <code>appendleft</code></td></tr>
<tr><td><code>x in list</code>, <code>list.index</code>, <code>list.remove</code></td><td><strong>O(n)</strong></td><td><code>set</code> / <code>dict</code>: O(1) בממוצע</td></tr>
<tr><td><code>lst[a:b]</code>, <code>lst + other</code>, <code>lst.copy()</code></td><td>העתקה של O(k)</td><td>אינדקסים במקום slicing בתוך לולאות</td></tr>
<tr><td><code>s += piece</code> בתוך לולאה</td><td>O(n²) במקרה הגרוע</td><td><code>"".join(parts)</code> או <code>io.StringIO</code></td></tr>
<tr><td><code>sorted</code>, <code>list.sort</code></td><td>O(n log n)</td><td><code>heapq.nsmallest(k, ...)</code> כש-k קטן</td></tr>
<tr><td><code>len(x)</code> ל-list/dict/set/str</td><td>O(1)</td><td></td></tr>
<tr><td><code>min(lst)</code>, <code>sum(lst)</code>, <code>max</code></td><td>O(n)</td><td>לא לקרוא להם בתוך לולאה על אותה רשימה</td></tr>
</table>
<p><strong>מספרים:</strong></p>
<pre>2**100                  # ints are unbounded: no overflow (mention it when Java/C++ would overflow)
-7 // 2   # -4          # floor division rounds toward -infinity, not toward zero
-7 % 3    #  2          # result has the sign of the divisor
int(-7 / 2)  # -3       # truncation toward zero, like C
float("inf"), -math.inf # sentinels for min/max; math.isclose(a, b) for float equality
0.1 + 0.2 == 0.3        # False
mid = (lo + hi) // 2    # fine in Python; in Java say lo + (hi - lo) / 2</pre>
<p>עוד דברים שימושיים: <code>divmod(a, b)</code>, <code>pow(b, e, mod)</code> (חזקה מודולרית מהירה), <code>math.gcd</code>, <code>math.comb</code>, <code>ord('a')</code>/<code>chr</code>, <code>str.isalnum</code>, <code>enumerate(seq, start=1)</code>, <code>zip(a, b, strict=True)</code> (מגרסה 3.10), ו-<code>[[0]*m for _ in range(n)]</code>, אף פעם לא <code>[[0]*m]*n</code>, שחוזר על אותה שורה משותפת n פעמים.</p>`
      }
    },
    {
      h: { en: "Templates to have in your fingers, and how to talk while coding", he: "תבניות שצריכות להיות באצבעות, ואיך לדבר תוך כדי קוד" },
      body: {
        en: `<pre># BFS shortest path on a grid
def bfs(grid, start, goal):
    R, C = len(grid), len(grid[0])
    q, dist = deque([start]), {start: 0}
    while q:
        r, c = q.popleft()
        if (r, c) == goal: return dist[(r, c)]
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            nr, nc = r+dr, c+dc
            if 0 &lt;= nr &lt; R and 0 &lt;= nc &lt; C and grid[nr][nc] != "#" and (nr, nc) not in dist:
                dist[(nr, nc)] = dist[(r, c)] + 1; q.append((nr, nc))
    return -1

# Union-find with path compression + union by size: ~O(1) per op (inverse Ackermann)
parent, size = list(range(n)), [1]*n
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]; x = parent[x]     # path halving
    return x
def union(a, b):
    ra, rb = find(a), find(b)
    if ra == rb: return False                             # already connected: a cycle
    if size[ra] &lt; size[rb]: ra, rb = rb, ra
    parent[rb] = ra; size[ra] += size[rb]; return True

# Two pointers on a sorted array: pair with target sum
i, j = 0, len(a) - 1
while i &lt; j:
    s = a[i] + a[j]
    if s == target: break
    i, j = (i + 1, j) if s &lt; target else (i, j - 1)

# Sliding window with Counter: longest substring with at most k distinct chars
def longest_k_distinct(s, k):
    cnt, left, best = Counter(), 0, 0
    for right, ch in enumerate(s):
        cnt[ch] += 1
        while len(cnt) &gt; k:
            cnt[s[left]] -= 1
            if cnt[s[left]] == 0: del cnt[s[left]]
            left += 1
        best = max(best, right - left + 1)
    return best</pre>
<p><strong>Talk while you code</strong> (interviewers score this as much as correctness):</p>
<ol>
<li><strong>Restate and clarify</strong>: input size, value ranges, duplicates, empty input, sorted or not. "n up to 10⁵ means O(n²) is out."</li>
<li><strong>Say the brute force and its cost</strong> before optimizing. It proves you understand the problem and gives a fallback.</li>
<li><strong>Name the tool and why</strong>: "I'll use a deque because I pop from the left; a list would make that O(n)."</li>
<li><strong>Write readable code</strong>: real names, small helpers, no clever one-liners you can't explain.</li>
<li><strong>Test out loud</strong>: walk a tiny example, then edge cases (empty, one element, all equal, negatives). Write 2-3 asserts if time allows (habits from <a href="#/lesson/pr-unit-testing-craft">unit testing craft</a>).</li>
<li><strong>State final complexity</strong>, time and space, and one possible improvement.</li>
</ol>`,
        he: `<pre># BFS shortest path on a grid
def bfs(grid, start, goal):
    R, C = len(grid), len(grid[0])
    q, dist = deque([start]), {start: 0}
    while q:
        r, c = q.popleft()
        if (r, c) == goal: return dist[(r, c)]
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            nr, nc = r+dr, c+dc
            if 0 &lt;= nr &lt; R and 0 &lt;= nc &lt; C and grid[nr][nc] != "#" and (nr, nc) not in dist:
                dist[(nr, nc)] = dist[(r, c)] + 1; q.append((nr, nc))
    return -1

# Union-find with path compression + union by size: ~O(1) per op (inverse Ackermann)
parent, size = list(range(n)), [1]*n
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]; x = parent[x]     # path halving
    return x
def union(a, b):
    ra, rb = find(a), find(b)
    if ra == rb: return False                             # already connected: a cycle
    if size[ra] &lt; size[rb]: ra, rb = rb, ra
    parent[rb] = ra; size[ra] += size[rb]; return True

# Two pointers on a sorted array: pair with target sum
i, j = 0, len(a) - 1
while i &lt; j:
    s = a[i] + a[j]
    if s == target: break
    i, j = (i + 1, j) if s &lt; target else (i, j - 1)

# Sliding window with Counter: longest substring with at most k distinct chars
def longest_k_distinct(s, k):
    cnt, left, best = Counter(), 0, 0
    for right, ch in enumerate(s):
        cnt[ch] += 1
        while len(cnt) &gt; k:
            cnt[s[left]] -= 1
            if cnt[s[left]] == 0: del cnt[s[left]]
            left += 1
        best = max(best, right - left + 1)
    return best</pre>
<p><strong>לדבר תוך כדי קוד</strong> (המראיינים נותנים לזה ציון לא פחות מאשר לנכונות):</p>
<ol>
<li><strong>לנסח מחדש ולברר</strong>: גודל הקלט, טווחי ערכים, כפילויות, קלט ריק, ממוין או לא. "n עד 10⁵ אומר ש-O(n²) לא בא בחשבון."</li>
<li><strong>להגיד את ה-brute force ואת העלות שלו</strong> לפני האופטימיזציה. זה מוכיח שהבנת את הבעיה ונותן פתרון גיבוי.</li>
<li><strong>לקרוא לכלי בשם ולהסביר למה</strong>: "אני משתמש ב-deque כי אני מוציא משמאל; ברשימה זה היה O(n)."</li>
<li><strong>לכתוב קוד קריא</strong>: שמות אמיתיים, פונקציות עזר קטנות, בלי one-liners מתוחכמים שאתה לא יכול להסביר.</li>
<li><strong>לבדוק בקול</strong>: לעבור על דוגמה קטנה, ואז מקרי קצה (ריק, איבר אחד, כולם שווים, שליליים). אם יש זמן, לכתוב 2-3 asserts (הרגלים מתוך <a href="#/lesson/pr-unit-testing-craft">אומנות ה-unit testing</a>).</li>
<li><strong>להגיד את הסיבוכיות הסופית</strong>, זמן וזיכרון, ושיפור אפשרי אחד.</li>
</ol>`
      }
    }
  ],
  handsOn: [
    { cmd: "python -m timeit -s \"from collections import deque; l=list(range(100000)); d=deque(l)\" \"l.insert(0,1); l.pop(0)\" && python -m timeit -s \"from collections import deque; d=deque(range(100000))\" \"d.appendleft(1); d.popleft()\"", what: { en: "Feel the O(n) vs O(1) difference: front operations on a 100k list vs a deque.", he: "להרגיש את ההבדל בין O(n) ל-O(1): פעולות בהתחלה של רשימה של 100k מול deque." } },
    { cmd: "python -c \"import heapq; h=[]; [heapq.heappush(h,(p,i,{'job':i})) for i,p in enumerate([3,1,3,2])]; print([heapq.heappop(h)[2] for _ in range(4)])\"", what: { en: "A priority queue of dicts with an index tie-breaker; remove the index and watch the TypeError on equal priorities.", he: "priority queue של dicts עם אינדקס כשובר שוויון; תוריד את האינדקס ותראה את ה-TypeError בעדיפויות שוות." } },
    { cmd: "python -c \"import sys; print(sys.getrecursionlimit()); from functools import cache\n@cache\ndef f(n): return n if n<2 else f(n-1)+f(n-2)\nprint(f(900)); f(5000)\"", what: { en: "See the 1000-frame recursion limit hit a memoized DP, then rewrite it bottom-up.", he: "לראות את מגבלת הרקורסיה של 1000 frames פוגעת ב-DP עם memoization, ואז לשכתב אותו מלמטה למעלה." } },
    { cmd: "python -c \"print(-7//2, -7%3, int(-7/2), divmod(-7,3)); g=[[0]*2]*2; g[0][0]=1; print(g)\"", what: { en: "The integer-division and shared-row gotchas in one line: [[1, 0], [1, 0]] shows both rows are the same list.", he: "המלכודות של חלוקת שלמים ושל שורה משותפת בשורה אחת: [[1, 0], [1, 0]] מראה ששתי השורות הן אותה רשימה." } }
  ],
  mnemonic: {
    en: "\"Count, Default, Deque, Heap, Bisect, Cache\": the six imports that solve most interview problems. Then: \"Clarify, Brute, Tool, Code, Test, Complexity.\"",
    he: "\"Count, Default, Deque, Heap, Bisect, Cache\": שש ה-imports שפותרים את רוב שאלות הראיון. ואז: \"לברר, brute force, כלי, קוד, בדיקה, סיבוכיות.\""
  },
  pitfalls: [
    { en: "Using a list as a queue: list.pop(0) is O(n), turning an O(n) BFS into O(n²). Use collections.deque.", he: "להשתמש ברשימה כתור: list.pop(0) הוא O(n), וזה הופך BFS של O(n) ל-O(n²). משתמשים ב-collections.deque." },
    { en: "Pushing (priority, dict) tuples into heapq without a tie-breaker: two equal priorities make Python compare the dicts and raise TypeError.", he: "לדחוף ל-heapq זוגות של (priority, dict) בלי שובר שוויון: שתי עדיפויות שוות גורמות ל-Python להשוות את ה-dicts ולזרוק TypeError." },
    { en: "Calling itertools.groupby on unsorted data: it only groups consecutive equal keys, so 'aabaa' gives three groups, not two.", he: "לקרוא ל-itertools.groupby על נתונים לא ממוינים: הוא מקבץ רק מפתחות שווים ברצף, אז 'aabaa' נותן שלוש קבוצות ולא שתיים." },
    { en: "Initializing a grid with [[0]*m]*n: every row is the same object, so writing one cell changes a whole column.", he: "לאתחל טבלה עם [[0]*m]*n: כל השורות הן אותו אובייקט, אז כתיבה לתא אחד משנה עמודה שלמה." }
  ],
  interview: [
    { q: { en: "Implement a max-heap of tasks by priority in Python. What do you need to watch for?", he: "תממש max-heap של tasks לפי עדיפות ב-Python. למה צריך לשים לב?" },
      a: { en: "heapq is min-only, so I push (-priority, seq, task) where seq comes from itertools.count(). Negation gives max-first; seq breaks ties in FIFO order and guarantees Python never compares two task objects (which would raise TypeError for dicts or custom classes without __lt__). Push and pop are O(log n), peek is h[0]. For updating priorities I'd use lazy deletion: mark the old entry removed in a dict and skip it on pop, because heapq has no decrease-key.", he: "heapq תומך רק ב-min, אז אני דוחף (-priority, seq, task) כש-seq מגיע מ-itertools.count(). הסימן ההפוך נותן את הגדול קודם; seq שובר שוויון לפי סדר FIFO ומבטיח ש-Python אף פעם לא ישווה שני אובייקטי task (מה שהיה זורק TypeError ל-dicts או ל-classes בלי __lt__). push ו-pop הם O(log n), והצצה היא h[0]. לעדכון עדיפויות הייתי משתמש ב-lazy deletion: מסמן את הרשומה הישנה כמחוקה ב-dict ומדלג עליה ב-pop, כי ל-heapq אין decrease-key." } },
    { q: { en: "Your recursive DFS passes small tests but crashes on a 100,000-node path graph. Why, and what do you do?", he: "ה-DFS הרקורסיבי שלך עובר בדיקות קטנות אבל קורס על גרף מסלול של 100,000 צמתים. למה, ומה אתה עושה?" },
      a: { en: "CPython's recursion limit is 1000 frames, so a path deeper than that raises RecursionError. Raising it with sys.setrecursionlimit can work but risks overflowing the C stack and crashing the interpreter without a Python traceback. The robust fix is an explicit stack: push the start node, pop, push unvisited neighbors (reversed if I need the same order as the recursive version). Same O(V+E) time, the stack lives on the heap.", he: "מגבלת הרקורסיה של CPython היא 1000 frames, אז מסלול עמוק יותר זורק RecursionError. העלאה עם sys.setrecursionlimit יכולה לעבוד, אבל מסכנת גלישה של ה-stack של C וקריסה של ה-interpreter בלי traceback של Python. התיקון החסין הוא stack מפורש: דוחפים את צומת ההתחלה, מוציאים, ודוחפים שכנים שלא בוקרו (בסדר הפוך אם צריך את אותו סדר כמו בגרסה הרקורסיבית). אותו זמן O(V+E), וה-stack יושב על ה-heap." } }
  ],
  quiz: [
    { q: { en: "What is the cost of list.pop(0) on a list of n elements?", he: "מה העלות של list.pop(0) על רשימה של n איברים?" },
      options: [ { en: "O(1)", he: "O(1)" }, { en: "O(log n)", he: "O(log n)" }, { en: "O(n)", he: "O(n)" }, { en: "O(n log n)", he: "O(n log n)" } ],
      answer: 2, explain: { en: "Every remaining element shifts left. deque.popleft() is O(1).", he: "כל שאר האיברים זזים שמאלה. deque.popleft() הוא O(1)." } },
    { q: { en: "What does -7 // 2 evaluate to in Python?", he: "מה התוצאה של -7 // 2 ב-Python?" },
      options: [ { en: "-3", he: "-3" }, { en: "-4", he: "-4" }, { en: "-3.5", he: "-3.5" }, { en: "3", he: "3" } ],
      answer: 1, explain: { en: "// floors toward negative infinity. int(-7/2) truncates toward zero and gives -3.", he: "// מעגל כלפי מינוס אינסוף. int(-7/2) חותך כלפי אפס ונותן -3." } },
    { q: { en: "How do you get a max-heap with heapq?", he: "איך מקבלים max-heap עם heapq?" },
      options: [ { en: "heapq.heapify(h, reverse=True)", he: "heapq.heapify(h, reverse=True)" }, { en: "heapq.maxheap()", he: "heapq.maxheap()" }, { en: "Push negated keys and negate on pop", he: "דוחפים מפתחות בסימן הפוך והופכים שוב ב-pop" }, { en: "It's a max-heap by default", he: "זה max-heap כברירת מחדל" } ],
      answer: 2, explain: { en: "heapq's public API is min-heap only (3.14 added max-heap functions like heappush_max, but negation works everywhere).", he: "ה-API הציבורי של heapq הוא רק min-heap (ב-3.14 נוספו פונקציות max-heap כמו heappush_max, אבל היפוך סימן עובד בכל גרסה)." } },
    { q: { en: "itertools.groupby('aabaa') yields how many groups?", he: "כמה קבוצות מחזיר itertools.groupby('aabaa')?" },
      options: [ { en: "2", he: "2" }, { en: "3", he: "3" }, { en: "5", he: "5" }, { en: "1", he: "1" } ],
      answer: 1, explain: { en: "aa, b, aa: groupby only merges consecutive equal keys. Sort first to group globally.", he: "aa, b, aa: groupby מאחד רק מפתחות שווים ברצף. ממיינים קודם כדי לקבץ על כל הקלט." } }
  ],
  related: ["infra-data-structures", "pr-unit-testing-craft", "py-data-model", "py-iterators-generators-decorators", "py-performance-memory"]
});

INFRA.scenarios.push({
  id: "py-event-loop-blocked",
  icon: "🐍",
  title: { en: "Async FastAPI service: p99 at 8 s, readiness failing", he: "שירות FastAPI אסינכרוני: p99 של 8 שניות ו-readiness שנכשל" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "14:20. Alert: pricing-api p99 latency 8.1 s (SLO 300 ms). Kubernetes reports readiness probe failures on 9 of 12 Pods, and the Pods are flapping in and out of the Service. CPU per Pod is 35-60% of a 1-CPU limit. A deploy went out at 13:55. What do you look at first?",
        he: "14:20. התראה: ה-p99 של pricing-api הוא 8.1 שניות (ה-SLO הוא 300 ms). Kubernetes מדווח על כישלונות ב-readiness probe ב-9 מתוך 12 Pods, וה-Pods נכנסים ויוצאים מה-Service. ה-CPU לכל Pod הוא 35-60% מ-limit של CPU אחד. היה deploy ב-13:55. במה אתה מסתכל קודם?"
      },
      data: "$ kubectl get pods -l app=pricing-api\nNAME                          READY   STATUS    RESTARTS   AGE\npricing-api-6c9d7f-2xkqp      0/1     Running   3          24m\npricing-api-6c9d7f-8hrtw      0/1     Running   2          24m\npricing-api-6c9d7f-b7mzn      1/1     Running   2          24m\n...\n\nEvents:\n  Warning  Unhealthy  readiness probe failed: Get \"http://10.2.3.14:8000/readyz\": context deadline exceeded (Client.Timeout exceeded while awaiting headers)\n  Warning  Unhealthy  liveness probe failed: ... context deadline exceeded\n\nlatency by route (p99, last 15m)\n  GET /readyz              6.9 s\n  GET /v1/price/{sku}      8.1 s\n  POST /v1/quote           8.4 s",
      choices: [
        { label: { en: "Compare latency per route and what changed in the 13:55 deploy", he: "להשוות latency לפי route ולבדוק מה השתנה ב-deploy של 13:55" }, next: "s2", score: 10,
          feedback: { en: "Good. Every route is slow, including /readyz, which does almost nothing. That pattern points at the process, not at one dependency.", he: "טוב. כל ה-routes איטיים, כולל /readyz שכמעט לא עושה כלום. הדפוס הזה מצביע על ה-process, לא על תלות אחת." } },
        { label: { en: "Raise the CPU limit to 2 and add replicas", he: "להעלות את ה-CPU limit ל-2 ולהוסיף replicas" }, next: "s2b", score: 0,
          feedback: { en: "CPU isn't saturated (35-60%). Scaling without a diagnosis burns money and may hide nothing.", he: "ה-CPU לא רווי (35-60%). להגדיל בלי אבחנה זה לשרוף כסף, ואולי בכלל לא להסתיר את הבעיה." } },
        { label: { en: "Check the Postgres dashboard; it's probably the DB", he: "לבדוק את ה-dashboard של Postgres; כנראה זה ה-DB" }, next: "s2c", score: 3,
          feedback: { en: "Reasonable instinct, but /readyz is slow too and it only checks a pooled connection. Look at the service first.", he: "אינסטינקט סביר, אבל גם /readyz איטי והוא רק בודק connection מה-pool. קודם תסתכל על השירות." } }
      ]
    },
    s2b: {
      text: {
        en: "You scale to 24 Pods with 2 CPUs each. 10 minutes later p99 is 7.6 s. The new Pods fail readiness too, and the DB team asks why connections doubled.",
        he: "הגדלת ל-24 Pods עם 2 CPUs כל אחד. אחרי 10 דקות ה-p99 הוא 7.6 שניות. גם ה-Pods החדשים נכשלים ב-readiness, וצוות ה-DB שואל למה מספר ה-connections הוכפל."
      },
      choices: [
        { label: { en: "Go back and look at per-route latency and the deploy diff", he: "לחזור אחורה ולבדוק latency לפי route ואת ה-diff של ה-deploy" }, next: "s2", score: 3,
          feedback: { en: "Right call to stop guessing.", he: "החלטה נכונה להפסיק לנחש." } }
      ]
    },
    s2c: {
      text: {
        en: "Postgres looks healthy: 40 active connections, p99 query time 12 ms, no locks. So the service is waiting on something else.",
        he: "Postgres נראה בריא: 40 connections פעילים, p99 של שאילתות 12 ms, בלי locks. אז השירות מחכה למשהו אחר."
      },
      choices: [
        { label: { en: "Look at the service: per-route latency and the deploy diff", he: "להסתכל על השירות: latency לפי route וה-diff של ה-deploy" }, next: "s2", score: 5,
          feedback: { en: "Yes. Ruling out the DB was cheap; now look inside the process.", he: "כן. לשלול את ה-DB היה זול; עכשיו מסתכלים לתוך ה-process." } }
      ]
    },
    s2: {
      text: {
        en: "The 13:55 deploy added a 'competitor price check' to GET /v1/price/{sku}. The handler is async def. You want to see what the worker is doing right now. How?",
        he: "ה-deploy של 13:55 הוסיף 'בדיקת מחיר של מתחרה' ל-GET /v1/price/{sku}. ה-handler הוא async def. אתה רוצה לראות מה ה-worker עושה ממש עכשיו. איך?"
      },
      data: "+    @router.get(\"/v1/price/{sku}\")\n     async def get_price(sku: str):\n         base = await pricing_repo.get(sku)\n+        r = requests.get(f\"https://feeds.partner.example/v2/{sku}\", timeout=10)\n+        competitor = json.loads(r.text)          # ~4-6 MB payload\n+        base.adjust(competitor[\"offers\"])\n         return base",
      choices: [
        { label: { en: "Attach py-spy dump to the uvicorn process via kubectl debug", he: "להתחבר עם py-spy dump ל-process של uvicorn דרך kubectl debug" }, next: "s3", score: 10,
          feedback: { en: "Exactly: no restart, no code change, the real stack of the live process.", he: "בדיוק: בלי restart, בלי שינוי קוד, ה-stack האמיתי של ה-process החי." } },
        { label: { en: "Add log lines around each call and redeploy", he: "להוסיף שורות לוג סביב כל קריאה ולעשות deploy מחדש" }, next: "s3", score: 4,
          feedback: { en: "It works eventually, but a redeploy during an incident is slow and changes the system you're observing.", he: "זה יעבוד בסוף, אבל deploy מחדש בזמן תקלה הוא איטי ומשנה את המערכת שאתה מסתכל עליה." } },
        { label: { en: "Restart all Pods to clear whatever is stuck", he: "לעשות restart לכל ה-Pods כדי לנקות את מה שתקוע" }, next: "lose", score: 0,
          feedback: { en: "Restarted Pods hit the same code path under the same traffic and stall again within seconds, and you lost the evidence.", he: "Pods שעשו restart נכנסים לאותו נתיב קוד תחת אותו טראפיק ונתקעים שוב תוך שניות, ואיבדת את הראיות." } }
      ]
    },
    s3: {
      text: {
        en: "py-spy dump on one Pod, taken three times a few seconds apart, always shows MainThread somewhere like this:",
        he: "py-spy dump על Pod אחד, שלוש פעמים בהפרש של כמה שניות, תמיד מראה את ה-MainThread במקום כזה:"
      },
      data: "$ kubectl debug -it pricing-api-6c9d7f-2xkqp --image=python:3.13-slim --target=app --profile=general -- \\\n    sh -c 'pip -q install py-spy && py-spy dump --pid 1'\nProcess 1: /usr/local/bin/python /usr/local/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000\nPython v3.13.1\n\nThread 1 (active): \"MainThread\"\n    read (ssl.py:1138)\n    recv_into (ssl.py:1311)\n    readinto (socket.py:720)\n    _read_status (http/client.py:292)\n    begin (http/client.py:331)\n    getresponse (http/client.py:1428)\n    _make_request (urllib3/connectionpool.py:516)\n    send (requests/adapters.py:667)\n    get (requests/api.py:73)\n    get_price (app/routes/price.py:41)\n    run (asyncio/events.py:89)\n    _run_once (asyncio/base_events.py:2040)\n    run_forever (asyncio/base_events.py:683)\n\n(second sample)\nThread 1 (active): \"MainThread\"\n    raw_decode (json/decoder.py:353)\n    decode (json/decoder.py:337)\n    loads (json/__init__.py:346)\n    get_price (app/routes/price.py:42)\n    _run_once (asyncio/base_events.py:2040)\n\npartner feed latency (from their status page): p50 900 ms, p99 6 s",
      choices: [
        { label: { en: "The event loop is blocked: sync requests.get waits on the partner (up to 6 s) and json.loads on a 5 MB body burns CPU on the loop thread", he: "ה-event loop חסום: ה-requests.get הסינכרוני מחכה לשותף (עד 6 שניות) ו-json.loads על body של 5 MB שורף CPU על ה-thread של ה-loop" }, next: "s4", score: 10,
          feedback: { en: "Correct. While one request waits inside requests.get, every other request on that worker, including /readyz, waits behind it. Probes time out, Pods leave the Service, the survivors get more traffic, and it spirals.", he: "נכון. בזמן שבקשה אחת מחכה בתוך requests.get, כל שאר הבקשות על ה-worker, כולל /readyz, מחכות מאחוריה. ה-probes נגמרים ב-timeout, Pods יוצאים מה-Service, אלה שנשארו מקבלים יותר טראפיק, וזה מסתחרר." } },
        { label: { en: "The partner is slow; ask them to fix their latency", he: "השותף איטי; לבקש מהם לתקן את ה-latency שלהם" }, next: "s4b", score: 2,
          feedback: { en: "Their slowness is the trigger, but a slow dependency should slow one route, not freeze /readyz. The real bug is the blocking call.", he: "האיטיות שלהם היא הטריגר, אבל תלות איטית אמורה להאט route אחד, לא להקפיא את /readyz. הבאג האמיתי הוא הקריאה החוסמת." } }
      ]
    },
    s4b: {
      text: {
        en: "The partner says their p99 is within their published SLA. Meanwhile 10 of 12 Pods are now unready and error rate is climbing.",
        he: "השותף אומר שה-p99 שלהם בתוך ה-SLA שפרסמו. בינתיים 10 מתוך 12 Pods כבר לא ready ושיעור השגיאות עולה."
      },
      choices: [
        { label: { en: "Treat it as our bug: the sync call blocks the event loop", he: "להתייחס לזה כבאג שלנו: הקריאה הסינכרונית חוסמת את ה-event loop" }, next: "s4", score: 4,
          feedback: { en: "Yes. Own the failure mode you control.", he: "כן. לוקחים אחריות על אופן הכישלון שבשליטתך." } }
      ]
    },
    s4: {
      text: {
        en: "Customers are affected right now. What is the fastest safe mitigation?",
        he: "לקוחות נפגעים ממש עכשיו. מה ה-mitigation הכי מהיר ובטוח?"
      },
      choices: [
        { label: { en: "Roll back to the previous ReplicaSet, or turn off the competitor check with its feature flag", he: "לעשות rollback ל-ReplicaSet הקודם, או לכבות את בדיקת המתחרה עם ה-feature flag שלה" }, next: "s5", score: 10,
          feedback: { en: "Stop the bleeding first, fix properly second. kubectl rollout undo takes a minute.", he: "קודם עוצרים את הדימום, אחר כך מתקנים כמו שצריך. kubectl rollout undo לוקח דקה." } },
        { label: { en: "Hotfix: wrap requests.get in asyncio.to_thread and deploy straight to prod", he: "Hotfix: לעטוף את requests.get ב-asyncio.to_thread ולעשות deploy ישר לפרודקשן" }, next: "s5", score: 5,
          feedback: { en: "That would unblock the loop for the HTTP wait, but an untested hotfix during an incident is riskier than a rollback, and json.loads on 5 MB would still hold the GIL.", he: "זה ישחרר את ה-loop בזמן ההמתנה ל-HTTP, אבל hotfix שלא נבדק בזמן תקלה מסוכן יותר מ-rollback, ו-json.loads על 5 MB עדיין יחזיק את ה-GIL." } },
        { label: { en: "Increase the readiness probe timeout to 10 s so Pods stay in the Service", he: "להעלות את ה-timeout של ה-readiness probe ל-10 שניות כדי שה-Pods יישארו ב-Service" }, next: "lose", score: 0,
          feedback: { en: "The probes are telling the truth: those Pods can't serve. Keeping them in rotation just sends users to frozen workers, and a looser liveness probe delays recovery further.", he: "ה-probes אומרים אמת: ה-Pods האלה לא מסוגלים לשרת. להשאיר אותם בסבב רק שולח משתמשים ל-workers קפואים, ו-liveness probe רופף יותר מעכב את ההתאוששות עוד יותר." } }
      ]
    },
    s5: {
      text: {
        en: "After the rollback p99 is back to 140 ms and all Pods are ready. Now design the real fix for the competitor check.",
        he: "אחרי ה-rollback ה-p99 חזר ל-140 ms וכל ה-Pods ready. עכשיו תתכנן את התיקון האמיתי לבדיקת המתחרה."
      },
      choices: [
        { label: { en: "Shared httpx.AsyncClient with a 300 ms timeout and a Semaphore, cache partner prices with a short TTL refreshed in the background, parse big payloads off the loop, fall back to base price on timeout", he: "httpx.AsyncClient משותף עם timeout של 300 ms ו-Semaphore, cache למחירי השותף עם TTL קצר שמתרענן ברקע, parsing של payloads גדולים מחוץ ל-loop, וחזרה למחיר הבסיס ב-timeout" }, next: "s6", score: 10,
          feedback: { en: "That's the full fix: non-blocking I/O, a latency budget, bounded concurrency, the 5 MB parse off the request path, and graceful degradation.", he: "זה התיקון המלא: I/O שלא חוסם, תקציב latency, concurrency מוגבל, ה-parsing של 5 MB מחוץ לנתיב הבקשה, ו-graceful degradation." } },
        { label: { en: "Change the handler from async def to plain def so FastAPI runs it in the threadpool", he: "לשנות את ה-handler מ-async def ל-def רגיל כדי ש-FastAPI יריץ אותו ב-threadpool" }, next: "s6", score: 6,
          feedback: { en: "It stops blocking the loop, but the threadpool has 40 threads by default: at 200 req/s with 6 s partner waits it fills up and requests queue again. No timeout budget, no fallback.", he: "זה מפסיק לחסום את ה-loop, אבל ב-threadpool יש 40 threads כברירת מחדל: ב-200 בקשות לשנייה עם המתנות של 6 שניות לשותף הוא מתמלא והבקשות שוב עומדות בתור. אין תקציב timeout ואין fallback." } },
        { label: { en: "Keep requests.get but switch the server to gunicorn with 9 sync workers", he: "להשאיר את requests.get אבל להעביר את השרת ל-gunicorn עם 9 sync workers" }, next: "lose", score: 0,
          feedback: { en: "9 workers on a 1-CPU Pod means at most 9 requests in flight, each stuck up to 6 s on the partner. You traded a frozen loop for a tiny fixed pool.", he: "9 workers על Pod עם CPU אחד זה לכל היותר 9 בקשות במקביל, כל אחת תקועה עד 6 שניות אצל השותף. החלפת loop קפוא ב-pool קטנטן וקבוע." } }
      ]
    },
    s6: {
      text: {
        en: "Last step: how do you make sure this class of bug doesn't reach production again?",
        he: "שלב אחרון: איך מוודאים שסוג הבאג הזה לא יגיע שוב לפרודקשן?"
      },
      choices: [
        { label: { en: "Loop-lag metric with an alert, PYTHONASYNCIODEBUG=1 in staging load tests, a lint rule banning requests/time.sleep in async modules, and a load test with a slow fake partner", he: "מטריקת loop lag עם התראה, PYTHONASYNCIODEBUG=1 בבדיקות עומס ב-staging, חוק lint שאוסר requests/time.sleep במודולים אסינכרוניים, ובדיקת עומס עם שותף מזויף ואיטי" }, next: "win", score: 10,
          feedback: { en: "Detection, prevention and a test that reproduces the trigger. That's a solid postmortem action list.", he: "זיהוי, מניעה ובדיקה שמשחזרת את הטריגר. זו רשימת פעולות טובה ל-postmortem." } },
        { label: { en: "Tell the team to be more careful with async code", he: "להגיד לצוות להיזהר יותר עם קוד אסינכרוני" }, next: "lose", score: 0,
          feedback: { en: "Hope is not a control. The same mistake will ship again in a different handler.", he: "תקווה היא לא מנגנון בקרה. אותה טעות תעלה שוב ב-handler אחר." } }
      ]
    },
    win: {
      text: {
        en: "Resolved. You recognized the signature of a blocked event loop (every route slow, /readyz included, CPU not saturated), proved it with py-spy instead of guessing, rolled back first, then fixed it with async I/O, a timeout budget, bounded concurrency and a fallback, and added loop-lag alerting so the next one pages within a minute.",
        he: "נפתר. זיהית את החתימה של event loop חסום (כל ה-routes איטיים, כולל /readyz, וה-CPU לא רווי), הוכחת את זה עם py-spy במקום לנחש, עשית rollback קודם, ואז תיקנת עם I/O אסינכרוני, תקציב timeout, concurrency מוגבל ו-fallback, והוספת התראה על loop lag כדי שהמקרה הבא יקפיץ התראה תוך דקה."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The incident drags on. In an async Python service, 'everything is slow, including health checks, while CPU is moderate' almost always means one coroutine is blocking the event loop. Prove it with py-spy dump, mitigate with a rollback or flag, then replace sync I/O with async clients, add timeouts and a fallback, and alert on loop lag.",
        he: "התקלה נמשכת. בשירות Python אסינכרוני, 'הכל איטי, כולל health checks, בזמן שה-CPU בינוני' כמעט תמיד אומר ש-coroutine אחת חוסמת את ה-event loop. מוכיחים עם py-spy dump, מקלים עם rollback או flag, ואז מחליפים I/O סינכרוני ב-clients אסינכרוניים, מוסיפים timeouts ו-fallback, ומתריעים על loop lag."
      },
      end: "lose"
    }
  },
  lessons: ["py-asyncio-deep", "py-production-services"]
});

INFRA.glossary.push(
  { term: "Free-threaded Python", track: "python", def: { en: "A CPython build without the GIL (PEP 703): experimental in 3.13 (python3.13t), officially supported but still opt-in in 3.14 (PEP 779). Threads run Python code in parallel, at ~5-10% single-thread cost.", he: "build של CPython בלי GIL (PEP 703): ניסיוני ב-3.13 (python3.13t), ונתמך רשמית אבל עדיין לבחירה ב-3.14 (PEP 779). Threads מריצים קוד Python במקביל, בעלות של כ-5-10% על thread יחיד." }, lesson: "py-gil-free-threading", aliases: ["free-threading", "python3.14t", "python3.13t"] },
  { term: "Subinterpreter", track: "python", def: { en: "A separate Python interpreter inside the same process with its own GIL and isolated state; exposed in 3.14 as concurrent.interpreters (PEP 734) and InterpreterPoolExecutor.", he: "interpreter נפרד של Python בתוך אותו process, עם GIL משלו ומצב מבודד; נחשף ב-3.14 כ-concurrent.interpreters (PEP 734) וכ-InterpreterPoolExecutor." }, lesson: "py-gil-free-threading", aliases: ["subinterpreters"] },
  { term: "forkserver", track: "python", def: { en: "A multiprocessing start method where a clean single-threaded server process forks workers on request; the default on Linux since Python 3.14 (previously fork).", he: "start method של multiprocessing שבו process שרת נקי עם thread יחיד עושה fork ל-workers לפי בקשה; ברירת המחדל ב-Linux מאז Python 3.14 (לפני כן fork)." }, lesson: "py-gil-free-threading" },
  { term: "TaskGroup", track: "python", def: { en: "asyncio's structured-concurrency context manager (3.11+): if one child task fails, the rest are cancelled and all errors are raised together as an ExceptionGroup.", he: "ה-context manager של asyncio ל-structured concurrency (מגרסה 3.11): אם task ילד אחד נכשל, השאר מבוטלים וכל השגיאות נזרקות יחד כ-ExceptionGroup." }, lesson: "py-asyncio-deep", aliases: ["asyncio.TaskGroup"] },
  { term: "ExceptionGroup", track: "python", def: { en: "An exception that bundles several exceptions (PEP 654, 3.11+), handled by type with except*; raised by TaskGroup when children fail.", he: "exception שאורז כמה exceptions יחד (PEP 654, מגרסה 3.11), ומטפלים בו לפי סוג עם except*; TaskGroup זורק אותו כשילדים נכשלים." }, lesson: "py-asyncio-deep", aliases: ["except*"] },
  { term: "CancelledError", track: "python", def: { en: "The exception asyncio throws into a coroutine at its next await when its task is cancelled; a BaseException since 3.8, and code must re-raise it after cleanup.", he: "ה-exception ש-asyncio זורק לתוך coroutine ב-await הבא שלה כשה-task שלה מבוטל; BaseException מאז 3.8, והקוד חייב לזרוק אותו הלאה אחרי ניקוי." }, lesson: "py-asyncio-deep", aliases: ["asyncio.CancelledError"] },
  { term: "uvloop", track: "python", def: { en: "A drop-in asyncio event loop built on libuv, typically 2-4× lower loop overhead; used by uvicorn[standard].", he: "event loop חלופי ל-asyncio שבנוי על libuv, בדרך כלל עם תקורה נמוכה פי 2-4; uvicorn[standard] משתמש בו." }, lesson: "py-asyncio-deep" },
  { term: "Reference counting", track: "python", def: { en: "CPython's primary memory management: each object counts references to it and is freed immediately when the count reaches zero; cycles need the separate cycle GC.", he: "ניהול הזיכרון העיקרי של CPython: כל אובייקט סופר את ה-references אליו ומשתחרר מיד כשהמונה מגיע לאפס; מעגלים צריכים את ה-cycle GC הנפרד." }, lesson: "py-performance-memory", aliases: ["refcount", "refcounting"] },
  { term: "pymalloc", track: "python", def: { en: "CPython's allocator for objects up to 512 bytes, using arenas (1 MiB on 64-bit since 3.10) that return to the OS only when completely empty, which is why RSS rarely shrinks.", he: "ה-allocator של CPython לאובייקטים עד 512 בתים, עם arenas (1 MiB ב-64 ביט מאז 3.10) שחוזרות למערכת ההפעלה רק כשהן ריקות לגמרי, ולכן ה-RSS כמעט לא יורד." }, lesson: "py-performance-memory" },
  { term: "py-spy", track: "python", def: { en: "A sampling profiler for Python written in Rust that attaches to a running process without code changes (top, record, dump); needs ptrace / SYS_PTRACE in containers.", he: "sampling profiler ל-Python שכתוב ב-Rust ומתחבר ל-process שרץ בלי שינוי קוד (top, record, dump); בקונטיינרים צריך ptrace / SYS_PTRACE." }, lesson: "py-performance-memory" },
  { term: "tracemalloc", track: "python", def: { en: "A stdlib module that records where Python allocations happened; diffing two snapshots shows which lines are growing memory.", he: "מודול ב-stdlib שרושם איפה בוצעו הקצאות של Python; השוואה בין שני snapshots מראה אילו שורות מגדילות את הזיכרון." }, lesson: "py-performance-memory" },
  { term: "memray", track: "python", def: { en: "A memory profiler for Python (Linux/macOS) that tracks every allocation, including native C-extension ones, with flame graphs and leak reports; can attach to a live process.", he: "memory profiler ל-Python (Linux/macOS) שעוקב אחרי כל הקצאה, כולל native של הרחבות C, עם flame graphs ודוחות דליפה; יכול להתחבר ל-process חי." }, lesson: "py-performance-memory" },
  { term: "gc.freeze()", track: "python", def: { en: "Moves all current objects into a permanent GC generation so the collector never scans them; called before fork to keep copy-on-write pages shared across workers.", he: "מעביר את כל האובייקטים הקיימים לדור GC קבוע כך שה-collector לא סורק אותם; קוראים לו לפני fork כדי לשמור על דפי copy-on-write משותפים בין workers." }, lesson: "py-production-services", aliases: ["gc.freeze"] },
  { term: "tini", track: "python", def: { en: "A tiny init for containers: runs as PID 1, forwards signals like SIGTERM to your app and reaps zombie processes; also available as docker run --init.", he: "init קטנטן לקונטיינרים: רץ כ-PID 1, מעביר סיגנלים כמו SIGTERM לאפליקציה ואוסף zombie processes; זמין גם כ-docker run --init." }, lesson: "py-production-services" },
  { term: "Prefetch multiplier", track: "python", def: { en: "Celery's worker_prefetch_multiplier (default 4): how many messages each worker process reserves ahead; set to 1 for long tasks so they don't block others.", he: "ה-worker_prefetch_multiplier של Celery (ברירת מחדל 4): כמה הודעות כל process של worker שומר לעצמו מראש; קובעים 1 ל-tasks ארוכים כדי שלא יחסמו אחרים." }, lesson: "py-production-services", aliases: ["worker_prefetch_multiplier"] },
  { term: "acks_late", track: "python", def: { en: "Celery setting that acknowledges a task message only after the task finishes, so a crashed worker's task is redelivered; requires idempotent tasks.", he: "הגדרה של Celery שעושה ack להודעת task רק אחרי שה-task הסתיים, כך ש-task של worker שקרס נשלח שוב; דורש tasks אידמפוטנטיים." }, lesson: "py-production-services", aliases: ["task_acks_late"] },
  { term: "heapq", track: "python", def: { en: "Python's binary min-heap functions on a plain list (push/pop O(log n), heapify O(n)); use negated keys for a max-heap and a tie-breaker in tuples.", he: "פונקציות ה-min-heap הבינארי של Python על רשימה רגילה (push/pop ב-O(log n), heapify ב-O(n)); משתמשים במפתחות שליליים ל-max-heap ובשובר שוויון בתוך tuples." }, lesson: "py-interview-toolkit" },
  { term: "deque", track: "python", def: { en: "collections.deque: a double-ended queue with O(1) append and pop at both ends; the right queue for BFS, and with maxlen a ring buffer.", he: "collections.deque: תור דו-כיווני עם append ו-pop ב-O(1) בשני הקצוות; התור הנכון ל-BFS, ועם maxlen גם ring buffer." }, lesson: "py-interview-toolkit" },
  { term: "Union-find", track: "python", def: { en: "Disjoint-set structure with find and union; with path compression and union by size each operation is nearly O(1). Used for connectivity and cycle detection.", he: "מבנה disjoint-set עם find ו-union; עם path compression ו-union by size כל פעולה היא כמעט O(1). משמש לקישוריות ולזיהוי מעגלים." }, lesson: "py-interview-toolkit", aliases: ["disjoint set", "DSU"] },
  { term: "Sliding window", track: "python", def: { en: "A technique that moves two indices over a sequence, growing the right edge and shrinking the left, to solve subarray/substring problems in O(n).", he: "טכניקה שמזיזה שני אינדקסים על רצף, מרחיבה את הקצה הימני ומכווצת את השמאלי, כדי לפתור בעיות של תת-מערך או תת-מחרוזת ב-O(n)." }, lesson: "py-interview-toolkit" }
);
