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
  intro: {
    en: `<p>A nightly job parses log lines in pure Python and takes 40 minutes. The machine has eight cores and seven of them are idle, so you wrap the work in a <code>ThreadPoolExecutor(8)</code> and go home. In the morning the job has taken 41 minutes, and the CPU graph shows the same single busy core.</p>
<p>In the same week, a teammate used the same pool to call an API, and that script became eight times faster. Both results have one explanation, and it's called the GIL. By the end of this lesson you'll know which work threads can speed up, what to use for the rest, and what really changed now that Python also comes in a version without a GIL.</p>`,
    he: `<p>job לילי מפענח שורות לוג ב-Python טהור ולוקח 40 דקות. במכונה יש שמונה ליבות ושבע מהן פנויות, אז אתה עוטף את העבודה ב-<code>ThreadPoolExecutor(8)</code> והולך הביתה. בבוקר מתברר שה-job לקח 41 דקות, ובגרף ה-CPU רואים את אותה ליבה עסוקה אחת.</p>
<p>באותו שבוע מישהו מהצוות השתמש באותו pool כדי לקרוא ל-API, והסקריפט ההוא נהיה מהיר פי שמונה. לשתי התוצאות יש הסבר אחד, וקוראים לו GIL. בסוף השיעור תדע איזו עבודה threads יכולים להאיץ, במה להשתמש בשביל השאר, ומה באמת השתנה עכשיו כשיש ל-Python גם גרסה בלי GIL.</p>`
  },
  analogy: {
    en: "The GIL is the single talking stick in a meeting of eight engineers. Whoever holds it may speak (run bytecode); everyone else waits. When someone goes to fetch coffee (an I/O call) they put the stick down, so a meeting where people mostly fetch coffee still flows well. A meeting where everyone wants to talk non-stop (CPU work) is no faster with eight people than with one. Multiprocessing is booking eight separate rooms; free-threading is giving everyone a microphone and teaching them not to talk over each other, which costs a bit of politeness overhead per sentence.",
    he: "ה-GIL הוא מקל הדיבור היחיד בישיבה של שמונה מהנדסים. מי שמחזיק אותו מדבר (מריץ bytecode), וכל השאר מחכים. מי שהולך להביא קפה (קריאת I/O) מניח את המקל, אז ישיבה שבה כולם בעיקר הולכים לקפה עדיין זורמת יפה. ישיבה שבה כולם רוצים לדבר בלי הפסקה (עבודת CPU) לא תהיה מהירה יותר עם שמונה אנשים מאשר עם אחד. Multiprocessing זה להזמין שמונה חדרים נפרדים. Free-threading זה לתת לכל אחד מיקרופון וללמד אותם לא לדבר אחד על השני, וזה עולה קצת נימוס על כל משפט."
  },
  sections: [
    {
      h: { en: "One lock around the interpreter, and when it opens", he: "מנעול אחד סביב ה-interpreter, ומתי הוא נפתח" },
      body: {
        en: `<p>Every object in CPython carries a counter of the references to it, <code>ob_refcnt</code>. When you write <code>x = y</code>, pass an argument or append to a list, a counter goes up or down, and when it reaches zero the object is freed. Now let two threads run <code>refcnt += 1</code> on one object at the same moment. One update is lost, and later the object is freed while somebody still uses it. That's a segfault, not an exception.</p>
<p>The <strong>Global Interpreter Lock</strong>, from 1992, is the simple solution: one lock around the whole interpreter, so only one thread runs Python code at any moment. It also made many C extensions and the built-in <code>dict</code> and <code>list</code> thread-safe for free. This is why eight threads kept one core busy.</p>
<p>A thread gives the lock up in two cases:</p>
<ul>
<li><strong>It makes a blocking call</strong>: reading a socket or a file, <code>time.sleep</code>, <code>select</code>, waiting for a lock. The C code marks these places with <code>Py_BEGIN_ALLOW_THREADS</code> / <code>Py_END_ALLOW_THREADS</code>. This is why the API script got faster: its threads were almost always waiting, with the lock open.</li>
<li><strong>Its turn is over.</strong> A waiting thread raises a "please drop it" flag, and the running thread checks the flag between bytecodes. A turn is <code>sys.getswitchinterval()</code> long, <code>0.005</code> seconds (5 ms) by default.</li>
</ul>
<p>You can read the value and change it, though you'll rarely need to:</p>
<pre>&gt;&gt;&gt; import sys
&gt;&gt;&gt; sys.getswitchinterval()
0.005
&gt;&gt;&gt; sys.setswitchinterval(0.001)   # more responsive threads, more switching overhead</pre>
<p>The lock doesn't protect <em>your</em> logic. It makes a single <em>bytecode</em> atomic, and <code>counter += 1</code> is a load, an add and a store. A switch may come between them, so shared state still needs a <code>threading.Lock</code>.</p>
<blockquote>💡 Real world: a thread blocked in pure-Python CPU work can delay an I/O thread by up to one switch interval. A service with one CPU-heavy thread and one heartbeat thread sees heartbeat jitter of ~5 ms per competing thread; with 10 busy threads it can reach tens of ms. That is the "convoy effect" people blame on the GIL.</blockquote>
<p>If CPU work can't share one interpreter, the obvious idea is to run several. What does that cost?</p>`,
        he: `<p>כל אובייקט ב-CPython נושא מונה של ה-references אליו, <code>ob_refcnt</code>. כשאתה כותב <code>x = y</code>, מעביר ארגומנט או מוסיף ל-list, מונה עולה או יורד, וכשהוא מגיע לאפס האובייקט משתחרר. עכשיו תן לשני threads להריץ <code>refcnt += 1</code> על אותו אובייקט באותו רגע. עדכון אחד הולך לאיבוד, ומאוחר יותר האובייקט משתחרר כשמישהו עוד משתמש בו. זה segfault, לא exception.</p>
<p>ה-<strong>Global Interpreter Lock</strong>, משנת 1992, הוא הפתרון הפשוט: מנעול אחד סביב כל ה-interpreter, כך שרק thread אחד מריץ קוד Python בכל רגע. הוא גם הפך הרבה הרחבות C, ואת ה-<code>dict</code> וה-<code>list</code> המובנים, ל-thread-safe בחינם. בגלל זה שמונה threads העסיקו ליבה אחת.</p>
<p>thread מוותר על המנעול בשני מקרים:</p>
<ul>
<li><strong>הוא עושה קריאה חוסמת</strong>: קורא מ-socket או מקובץ, <code>time.sleep</code>, <code>select</code>, מחכה ל-lock. קוד ה-C מסמן את המקומות האלה עם <code>Py_BEGIN_ALLOW_THREADS</code> / <code>Py_END_ALLOW_THREADS</code>. בגלל זה הסקריפט של ה-API נהיה מהיר: ה-threads שלו כמעט תמיד חיכו, כשהמנעול פתוח.</li>
<li><strong>התור שלו נגמר.</strong> thread שמחכה מרים דגל של "בבקשה שחרר", וה-thread שרץ בודק את הדגל בין bytecodes. אורך התור הוא <code>sys.getswitchinterval()</code>, כברירת מחדל <code>0.005</code> שניות (5 ms).</li>
</ul>
<p>אפשר לקרוא את הערך ולשנות אותו, אם כי לעתים רחוקות צריך:</p>
<pre>&gt;&gt;&gt; import sys
&gt;&gt;&gt; sys.getswitchinterval()
0.005
&gt;&gt;&gt; sys.setswitchinterval(0.001)   # more responsive threads, more switching overhead</pre>
<p>המנעול לא מגן על הלוגיקה <em>שלך</em>. הוא הופך <em>bytecode</em> בודד לאטומי, ו-<code>counter += 1</code> הוא load, אחריו add ואחריו store. מעבר ל-thread אחר יכול ליפול ביניהם, ולכן מצב משותף עדיין צריך <code>threading.Lock</code>.</p>
<blockquote>💡 מהשטח: thread שתקוע בעבודת CPU ב-Python טהור יכול לעכב thread של I/O בעד switch interval אחד. בשירות עם thread אחד כבד ו-thread אחד של heartbeat רואים jitter של כ-5 ms לכל thread מתחרה, ועם 10 threads עמוסים זה מגיע לעשרות ms. זה ה-"convoy effect" שמאשימים בו את ה-GIL.</blockquote>
<p>אם עבודת CPU לא יכולה לחלוק interpreter אחד, הרעיון המתבקש הוא להריץ כמה. מה זה עולה?</p>`
      }
    },
    {
      h: { en: "Threads for waiting, processes for computing", he: "Threads להמתנה, processes לחישוב" },
      body: {
        en: `<p>Here are both stories in numbers. They are illustrative timings on a 4-core Linux laptop with CPython 3.13. Each task either sums 30M integers (CPU) or makes one HTTP call of 200 ms (I/O). Compare the "4 threads" column in the first and third rows:</p>
<table>
<tr><th>Workload × 4</th><th>Sequential</th><th>4 threads</th><th>4 processes</th><th>asyncio</th></tr>
<tr><td>CPU: pure-Python loop</td><td>4.0 s</td><td>4.1 s (GIL)</td><td>1.1 s</td><td>4.0 s</td></tr>
<tr><td>CPU: <code>numpy.dot</code> on big arrays</td><td>4.0 s</td><td>~1.2 s (GIL released in C)</td><td>~1.2 s + copy cost</td><td>4.0 s</td></tr>
<tr><td>I/O: 4 HTTP calls of 200 ms</td><td>0.8 s</td><td>0.2 s</td><td>0.25 s (process start)</td><td>0.2 s</td></tr>
<tr><td>I/O: 10,000 HTTP calls</td><td>~33 min</td><td>pool of 100: ~20 s</td><td>pointless</td><td>~20 s, ~50 MB RAM</td></tr>
</table>
<p>Four threads did nothing for the pure-Python loop and cut the HTTP calls to a quarter. The second row is a useful exception: <code>numpy.dot</code> does its work in C and opens the GIL, so there threads do help. And with 10,000 calls, starting processes makes no sense, because there is nothing to compute.</p>
<p>So our nightly job needs processes. Each one has its own interpreter and its own GIL. In the sample, notice the comments, because each of them is a common error:</p>
<pre>from concurrent.futures import ProcessPoolExecutor
import os

def score(batch: list[str]) -&gt; int:           # must be importable (top-level), args picklable
    return sum(len(x) for x in batch)

if __name__ == "__main__":                     # required with spawn/forkserver
    batches = [load(i) for i in range(64)]
    with ProcessPoolExecutor(max_workers=os.process_cpu_count()) as ex:   # 3.13+
        total = sum(ex.map(score, batches, chunksize=4))</pre>
<p><strong>The hidden cost is pickling.</strong> Processes don't share memory, so every argument and every result is serialized with <code>pickle</code>, sent through a pipe and rebuilt on the other side. Sending a 200 MB list to a worker can take longer than the work itself. These rules keep it cheap:</p>
<ul>
<li>Send something small, such as a file path or a range of rows, and let the worker load the data.</li>
<li>Return small results.</li>
<li>Set <code>chunksize</code>, so that you don't pay a round trip for each tiny item.</li>
<li>For big arrays use <code>multiprocessing.shared_memory</code> or memory-mapped files.</li>
</ul>
<p>Lambdas and nested functions can't be pickled at all (<code>PicklingError: Can't pickle &lt;function &lt;lambda&gt;&gt;</code>). There is one more decision that Python makes for you unless you make it: how the new process is born.</p>`,
        he: `<p>הנה שני הסיפורים במספרים. אלה זמנים להמחשה על לפטופ Linux עם 4 ליבות ו-CPython 3.13. כל משימה סוכמת 30M מספרים (CPU), או עושה קריאת HTTP אחת של 200 ms (I/O). השווה את העמודה "4 threads" בשורה הראשונה ובשלישית:</p>
<table>
<tr><th>Workload × 4</th><th>סדרתי</th><th>4 threads</th><th>4 processes</th><th>asyncio</th></tr>
<tr><td>CPU: לולאה ב-Python טהור</td><td>4.0 s</td><td>4.1 s (GIL)</td><td>1.1 s</td><td>4.0 s</td></tr>
<tr><td>CPU: <code>numpy.dot</code> על מערכים גדולים</td><td>4.0 s</td><td>~1.2 s (ה-GIL משתחרר ב-C)</td><td>~1.2 s + עלות העתקה</td><td>4.0 s</td></tr>
<tr><td>I/O: 4 קריאות HTTP של 200 ms</td><td>0.8 s</td><td>0.2 s</td><td>0.25 s (עליית process)</td><td>0.2 s</td></tr>
<tr><td>I/O: 10,000 קריאות HTTP</td><td>~33 דקות</td><td>pool של 100: ~20 s</td><td>אין טעם</td><td>~20 s, ~50 MB RAM</td></tr>
</table>
<p>ארבעה threads לא עשו כלום ללולאה ב-Python טהור, וקיצרו את קריאות ה-HTTP לרבע. השורה השנייה היא יוצאת דופן שימושית: <code>numpy.dot</code> עובדת ב-C ופותחת את ה-GIL, ולכן שם threads כן עוזרים. ועם 10,000 קריאות אין טעם להעלות processes, כי אין מה לחשב.</p>
<p>כלומר, ה-job הלילי שלנו צריך processes. לכל אחד יש interpreter משלו ו-GIL משלו. בדוגמה שים לב להערות, כי כל אחת מהן היא טעות נפוצה:</p>
<pre>from concurrent.futures import ProcessPoolExecutor
import os

def score(batch: list[str]) -&gt; int:           # must be importable (top-level), args picklable
    return sum(len(x) for x in batch)

if __name__ == "__main__":                     # required with spawn/forkserver
    batches = [load(i) for i in range(64)]
    with ProcessPoolExecutor(max_workers=os.process_cpu_count()) as ex:   # 3.13+
        total = sum(ex.map(score, batches, chunksize=4))</pre>
<p><strong>העלות הנסתרת היא pickling.</strong> processes לא חולקים זיכרון, ולכן כל ארגומנט וכל תוצאה עוברים serialization עם <code>pickle</code>, נשלחים ב-pipe ונבנים מחדש בצד השני. שליחה של list של 200 MB ל-worker יכולה לקחת יותר זמן מהעבודה עצמה. הכללים האלה שומרים על זה זול:</p>
<ul>
<li>שלח משהו קטן, כמו נתיב לקובץ או טווח שורות, ותן ל-worker לטעון את הנתונים.</li>
<li>החזר תוצאות קטנות.</li>
<li>קבע <code>chunksize</code>, כדי לא לשלם round trip על כל פריט קטן.</li>
<li>למערכים גדולים השתמש ב-<code>multiprocessing.shared_memory</code> או בקבצים ממופים לזיכרון.</li>
</ul>
<p>על lambda ופונקציות מקוננות אי אפשר לעשות pickle בכלל (<code>PicklingError: Can't pickle &lt;function &lt;lambda&gt;&gt;</code>). נשארה עוד החלטה אחת, ש-Python מקבל בשבילך אם אתה לא מקבל אותה: איך ה-process החדש נולד.</p>`
      }
    },
    {
      h: { en: "How a worker process is born, and what changed in 3.14", he: "איך process של worker נולד, ומה השתנה ב-3.14" },
      body: {
        en: `<p>There are three ways to start a worker, and they differ in what the child receives from its parent. Read the "Danger" column first:</p>
<table>
<tr><th>Start method</th><th>How</th><th>Startup</th><th>Danger</th><th>Default on</th></tr>
<tr><td><code>fork</code></td><td><code>fork()</code> the parent: child inherits all memory copy-on-write</td><td>~1-5 ms</td><td>Inherits locks held by <em>other</em> threads (logging, a DB driver, OpenSSL): the child can deadlock forever. Inherits open sockets and DB connections.</td><td>Linux up to 3.13</td></tr>
<tr><td><code>spawn</code></td><td>Fresh interpreter, re-imports your main module, pickles the target</td><td>~50-300 ms (imports)</td><td>Slow start; needs <code>if __name__ == "__main__"</code></td><td>macOS (since 3.8), Windows</td></tr>
<tr><td><code>forkserver</code></td><td>A clean, single-threaded server process forks children on request</td><td>~5-20 ms after the server is up</td><td>Args must be picklable; module state from the parent is not inherited</td><td>Linux and most POSIX since <strong>3.14</strong></td></tr>
</table>
<p><code>fork</code> is fast because the child inherits everything. That's also its problem. Suppose that another thread of the parent holds the logging lock at the moment of the fork. The child gets a locked lock, but not the thread that would open it, and it waits forever.</p>
<p>Python has been moving away from this. Since 3.12 you get a <code>DeprecationWarning</code> when you <code>fork</code> a process that runs other threads. In 3.14 the default on Linux became <code>forkserver</code>. After that upgrade, a worker no longer sees globals that the parent filled in at runtime, such as a loaded model or a config object, and this can break code quietly. Choose the method yourself:</p>
<pre>import multiprocessing as mp
ctx = mp.get_context("forkserver")             # or "spawn"; never rely on the default
with ctx.Pool(8) as pool:
    pool.map(work, items)

# concurrent.futures takes it too
ProcessPoolExecutor(max_workers=8, mp_context=mp.get_context("spawn"))</pre>
<p>Now the code behaves the same on every version and every operating system.</p>
<blockquote>⚠️ Production tip: gunicorn and Celery prefork deliberately use raw <code>fork()</code> and are designed for it; the start-method default only affects <code>multiprocessing</code> and <code>ProcessPoolExecutor</code>. Inside a web worker, prefer sending CPU jobs to a queue over creating process pools per request.</blockquote>
<p>All of this is a way to live with the GIL. Can't we just take it out?</p>`,
        he: `<p>יש שלוש דרכים להעלות worker, וההבדל ביניהן הוא מה הילד מקבל מההורה. קרא קודם את העמודה "סכנה":</p>
<table>
<tr><th>Start method</th><th>איך</th><th>זמן עלייה</th><th>סכנה</th><th>ברירת מחדל ב-</th></tr>
<tr><td><code>fork</code></td><td><code>fork()</code> של ההורה: הילד יורש את כל הזיכרון ב-copy-on-write</td><td>~1-5 ms</td><td>יורש locks שמוחזקים בידי threads <em>אחרים</em> (logging, driver של DB, OpenSSL), והילד יכול להיתקע ב-deadlock לנצח. יורש sockets ו-connections פתוחים ל-DB.</td><td>Linux עד 3.13</td></tr>
<tr><td><code>spawn</code></td><td>interpreter חדש, מייבא מחדש את ה-main module ועושה pickle ל-target</td><td>~50-300 ms (imports)</td><td>עלייה איטית; חייב <code>if __name__ == "__main__"</code></td><td>macOS (מאז 3.8), Windows</td></tr>
<tr><td><code>forkserver</code></td><td>process שרת נקי עם thread יחיד עושה fork לילדים לפי בקשה</td><td>~5-20 ms אחרי שהשרת עלה</td><td>הארגומנטים חייבים להיות picklable; מצב המודולים של ההורה לא עובר בירושה</td><td>Linux ורוב מערכות POSIX מאז <strong>3.14</strong></td></tr>
</table>
<p>השיטה <code>fork</code> מהירה כי הילד יורש הכל. זו גם הבעיה שלה. נניח ש-thread אחר של ההורה מחזיק את ה-lock של ה-logging ברגע ה-fork. הילד מקבל lock נעול, אבל לא את ה-thread שיפתח אותו, והוא מחכה לנצח.</p>
<p>Python מתרחק מזה בהדרגה. מגרסה 3.12 מקבלים <code>DeprecationWarning</code> כשעושים <code>fork</code> ל-process שרצים בו עוד threads. בגרסה 3.14 ברירת המחדל ב-Linux הפכה ל-<code>forkserver</code>. אחרי השדרוג הזה worker כבר לא רואה globals שההורה מילא בזמן ריצה, כמו מודל טעון או אובייקט config, וזה יכול לשבור קוד בשקט. בחר את השיטה בעצמך:</p>
<pre>import multiprocessing as mp
ctx = mp.get_context("forkserver")             # or "spawn"; never rely on the default
with ctx.Pool(8) as pool:
    pool.map(work, items)

# concurrent.futures takes it too
ProcessPoolExecutor(max_workers=8, mp_context=mp.get_context("spawn"))</pre>
<p>עכשיו הקוד מתנהג אותו דבר בכל גרסה ובכל מערכת הפעלה.</p>
<blockquote>⚠️ טיפ לפרודקשן: gunicorn ו-Celery במצב prefork משתמשים ב-<code>fork()</code> נקי בכוונה ותוכננו לזה. ברירת המחדל של ה-start method משפיעה רק על <code>multiprocessing</code> ועל <code>ProcessPoolExecutor</code>. בתוך web worker עדיף לשלוח עבודות CPU לתור מאשר ליצור process pool בכל בקשה.</blockquote>
<p>כל אלה הם דרכים לחיות עם ה-GIL. אי אפשר פשוט להוציא אותו?</p>`
      }
    },
    {
      h: { en: "Python without a GIL, and the road next to it", he: "Python בלי GIL, והדרך שלידו" },
      body: {
        en: `<p>Now you can. <strong>Free-threaded</strong> Python (PEP 703) is a build of CPython with no GIL. The reference counters stay correct in another way: the thread that owns an object counts cheaply, and other threads pay for an atomic operation. This is called biased reference counting. In addition some objects are immortal and are never counted, each <code>dict</code> and <code>list</code> has its own small lock, and memory comes from an allocator called mimalloc.</p>
<ul>
<li><strong>3.13</strong> (Oct 2024) brought it as an experiment, in a binary called <code>python3.13t</code>. A single thread ran roughly 40% slower on the pyperformance suite, because the specializing interpreter was turned off.</li>
<li><strong>3.14</strong> (Oct 2025) made it <em>officially supported</em> (PEP 779). Specialization is back, and the cost for a single thread is around 5-10%, depending on the platform, plus some memory. It's <strong>still a separate build that you choose</strong>: the regular <code>python3.14</code> has a GIL, and so does the regular 3.15.</li>
</ul>
<p>You can install it next to your regular Python. The line to look for is the one that prints <code>False</code>:</p>
<pre>$ uv python install 3.14t
$ uv run --python 3.14t python -VV
Python 3.14.0 free-threading build (main, ...) [Clang ...]
$ python3.14t -c "import sys; print(sys._is_gil_enabled())"
False
$ PYTHON_GIL=0 python3.14t app.py      # force it off even if an extension asks for it</pre>
<p>Under this build the threads of our nightly job would really run in parallel. <strong>The catch is C extensions.</strong> Each one has to declare that it's safe (<code>Py_mod_gil = Py_MOD_GIL_NOT_USED</code>) and to ship a wheel for this build, such as <code>cp314t</code>. If you import one that doesn't declare it, the interpreter <em>turns the GIL back on</em> for the whole process and prints a <code>RuntimeWarning</code>.</p>
<p>NumPy, packages built with Cython and many popular libraries already have such wheels, but check every dependency in your lock file before you count on it. Your own code needs a check too. "If the key isn't there, set it" and counters without a lock were safe by luck under the GIL, and now they really race.</p>
<p><strong>Subinterpreters</strong> are another road: several interpreters in one process, each with its own GIL, and nothing shared by default. 3.14 added the <code>concurrent.interpreters</code> module (PEP 734) and a familiar pool on top of it:</p>
<pre>from concurrent.futures import InterpreterPoolExecutor   # 3.14+
with InterpreterPoolExecutor(max_workers=4) as ex:
    print(list(ex.map(cpu_heavy, range(8))))</pre>
<p>They start faster than processes and are isolated like them. Data still has to cross through queues or serialization, though, and many extensions don't support them yet. That makes a lot of options, so let's put them in one place.</p>`,
        he: `<p>היום אפשר. <strong>Free-threaded</strong> Python (PEP 703) הוא build של CPython בלי GIL. מוני ה-references נשארים נכונים בדרך אחרת: ה-thread שהאובייקט שייך לו סופר בזול, ו-threads אחרים משלמים על פעולה אטומית. לזה קוראים biased reference counting. בנוסף, חלק מהאובייקטים הם immortal ולא נספרים אף פעם, לכל <code>dict</code> ו-<code>list</code> יש lock קטן משלו, והזיכרון מגיע מ-allocator בשם mimalloc.</p>
<ul>
<li><strong>3.13</strong> (אוקטובר 2024) הביאה אותו כניסוי, בבינארי בשם <code>python3.13t</code>. thread יחיד רץ לאט יותר בערך ב-40% ב-pyperformance, כי ה-specializing interpreter היה כבוי.</li>
<li><strong>3.14</strong> (אוקטובר 2025) הפכה אותו ל-<em>נתמך רשמית</em> (PEP 779). ה-specialization חזר, והעלות ל-thread יחיד היא בסביבות 5-10%, תלוי בפלטפורמה, ועוד קצת זיכרון. זה <strong>עדיין build נפרד שבוחרים בו</strong>: ל-<code>python3.14</code> הרגיל יש GIL, וגם לגרסה הרגילה של 3.15.</li>
</ul>
<p>אפשר להתקין אותו ליד ה-Python הרגיל שלך. השורה לחפש היא זו שמדפיסה <code>False</code>:</p>
<pre>$ uv python install 3.14t
$ uv run --python 3.14t python -VV
Python 3.14.0 free-threading build (main, ...) [Clang ...]
$ python3.14t -c "import sys; print(sys._is_gil_enabled())"
False
$ PYTHON_GIL=0 python3.14t app.py      # force it off even if an extension asks for it</pre>
<p>ב-build הזה ה-threads של ה-job הלילי שלנו באמת היו רצים במקביל. <strong>הקאץ' הוא הרחבות C.</strong> כל אחת צריכה להצהיר שהיא בטוחה (<code>Py_mod_gil = Py_MOD_GIL_NOT_USED</code>) ולפרסם wheel ל-build הזה, כמו <code>cp314t</code>. אם אתה מייבא אחת שלא הצהירה, ה-interpreter <em>מדליק מחדש את ה-GIL</em> לכל ה-process ומדפיס <code>RuntimeWarning</code>.</p>
<p>ל-NumPy, לחבילות שנבנו עם Cython ולהרבה ספריות פופולריות כבר יש wheels כאלה, אבל בדוק כל תלות ב-lock file לפני שאתה בונה על זה. גם הקוד שלך צריך בדיקה. "אם המפתח לא שם, הוסף אותו" ומונים בלי lock היו בטוחים במקרה תחת ה-GIL, ועכשיו יש בהם race אמיתי.</p>
<p><strong>Subinterpreters</strong> הם דרך אחרת: כמה interpreters בתוך process אחד, לכל אחד GIL משלו, ושום דבר לא משותף כברירת מחדל. בגרסה 3.14 נוסף המודול <code>concurrent.interpreters</code> (PEP 734), ומעליו pool מוכר:</p>
<pre>from concurrent.futures import InterpreterPoolExecutor   # 3.14+
with InterpreterPoolExecutor(max_workers=4) as ex:
    print(list(ex.map(cpu_heavy, range(8))))</pre>
<p>הם עולים מהר יותר מ-processes ומבודדים כמוהם. אבל מידע עדיין צריך לעבור דרך תורים או serialization, והרבה הרחבות עוד לא תומכות בהם. יש כאן הרבה אפשרויות, אז נשים אותן במקום אחד.</p>`
      }
    },
    {
      h: { en: "Choosing: a table for your next slow job", he: "איך בוחרים: טבלה ל-job האיטי הבא" },
      body: {
        en: `<p>Find the row that describes your work, not the tool you like. The question behind all the rows is the same: is the program waiting or computing?</p>
<table>
<tr><th>Your workload</th><th>Reach for</th><th>Why</th></tr>
<tr><td>Thousands of concurrent network calls, one service</td><td><strong>asyncio</strong> (+ httpx/aiohttp, asyncpg)</td><td>One thread, KBs per task, 10k sockets fine</td></tr>
<tr><td>Tens–hundreds of blocking calls, sync libraries (boto3, requests, psycopg2)</td><td><strong>ThreadPoolExecutor</strong></td><td>GIL released during I/O; no rewrite needed</td></tr>
<tr><td>CPU in pure Python (parsing, transforms)</td><td><strong>ProcessPoolExecutor</strong> / a job queue with worker Pods</td><td>Real parallelism; pay pickling and per-process RAM</td></tr>
<tr><td>Number crunching</td><td><strong>NumPy / Polars / PyArrow</strong> (vectorize) then threads</td><td>Runs in C/Rust with the GIL released; often 10-100× before any parallelism</td></tr>
<tr><td>A hot loop you profiled and can't vectorize</td><td><strong>Rust via PyO3</strong> or Cython, releasing the GIL</td><td>Native speed, then threads scale</td></tr>
<tr><td>Shared in-memory state + CPU parallelism, deps verified</td><td><strong>Free-threaded 3.14t</strong></td><td>Threads that truly run in parallel; benchmark first</td></tr>
<tr><td>Isolation in one process, plugin-like workers</td><td><strong>Subinterpreters</strong> (3.14)</td><td>Own GIL each; ecosystem still young</td></tr>
</table>
<p>Notice where threads without a GIL stand: near the bottom, after "make the computation cheaper". Vectorizing or a faster library often gives 10-100× on one core, before you add any parallelism.</p>
<blockquote>💡 Real world: in Kubernetes the cleanest "multiprocessing" is often more Pods. A Pod with a 1-CPU limit running a <code>ProcessPoolExecutor(8)</code> gets throttled by CFS and gains nothing (see <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>). Size the pool from the cgroup quota. <code>os.process_cpu_count()</code> respects CPU affinity but doesn't see the quota, and the node's core count is always the wrong number.</blockquote>
<p>Back to the nightly job. It computes in pure Python, so threads took turns on one core. With a <code>ProcessPoolExecutor</code>, file paths as input and small counters as output, it can use all eight. The teammate's script waited for a network, so threads were the right tool there.</p>
<p>Remember it this way: waiting goes to threads, computing goes to processes, math goes to NumPy, and "no GIL" goes to a benchmark first. When you have thousands of waits instead of dozens, continue to <a href="#/lesson/py-asyncio-deep">asyncio in depth</a>. If you don't know yet where the time goes, start with <a href="#/lesson/py-performance-memory">performance and memory</a>.</p>`,
        he: `<p>חפש את השורה שמתארת את העבודה שלך, לא את הכלי שאתה אוהב. השאלה שמאחורי כל השורות היא אותה שאלה: התוכנית מחכה או מחשבת?</p>
<table>
<tr><th>ה-workload שלך</th><th>במה להשתמש</th><th>למה</th></tr>
<tr><td>אלפי קריאות רשת במקביל, שירות אחד</td><td><strong>asyncio</strong> (+ httpx/aiohttp, asyncpg)</td><td>thread אחד, כמה KB למשימה, 10k sockets בלי בעיה</td></tr>
<tr><td>עשרות עד מאות קריאות חוסמות, ספריות סינכרוניות (boto3, requests, psycopg2)</td><td><strong>ThreadPoolExecutor</strong></td><td>ה-GIL משתחרר בזמן I/O; לא צריך לשכתב</td></tr>
<tr><td>CPU ב-Python טהור (parsing, טרנספורמציות)</td><td><strong>ProcessPoolExecutor</strong> / תור עבודות עם worker Pods</td><td>parallelism אמיתי; משלמים על pickling ועל RAM לכל process</td></tr>
<tr><td>חישובים מספריים</td><td><strong>NumPy / Polars / PyArrow</strong> (וקטוריזציה) ורק אחר כך threads</td><td>רץ ב-C/Rust עם GIL משוחרר; לרוב פי 10-100 עוד לפני כל parallelism</td></tr>
<tr><td>לולאה חמה שמדדת ואי אפשר לעשות לה וקטוריזציה</td><td><strong>Rust דרך PyO3</strong> או Cython, עם שחרור ה-GIL</td><td>מהירות native, ואז threads מתרחבים</td></tr>
<tr><td>מצב משותף בזיכרון + parallelism של CPU, תלויות שנבדקו</td><td><strong>3.14t בלי GIL</strong></td><td>threads שבאמת רצים במקביל; קודם benchmark</td></tr>
<tr><td>בידוד בתוך process אחד, workers בסגנון plugin</td><td><strong>Subinterpreters</strong> (3.14)</td><td>GIL לכל אחד; האקוסיסטם עוד צעיר</td></tr>
</table>
<p>שים לב איפה עומדים threads בלי GIL: קרוב לתחתית, אחרי "להוזיל את החישוב". וקטוריזציה או ספרייה מהירה יותר נותנות לא פעם פי 10-100 על ליבה אחת, עוד לפני שהוספת מקביליות.</p>
<blockquote>💡 מהשטח: ב-Kubernetes ה-"multiprocessing" הכי נקי הוא בדרך כלל עוד Pods. Pod עם limit של CPU אחד שמריץ <code>ProcessPoolExecutor(8)</code> נחנק ב-CFS throttling ולא מרוויח כלום (ראה <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>). קבע את גודל ה-pool לפי ה-quota של ה-cgroup. הפונקציה <code>os.process_cpu_count()</code> מכבדת CPU affinity אבל לא רואה את ה-quota, ומספר הליבות של ה-node הוא תמיד המספר הלא נכון.</blockquote>
<p>נחזור ל-job הלילי. הוא מחשב ב-Python טהור, ולכן ה-threads התחלפו על ליבה אחת. עם <code>ProcessPoolExecutor</code>, נתיבי קבצים כקלט ומונים קטנים כפלט, הוא יכול להשתמש בכל השמונה. הסקריפט השני חיכה לרשת, ולכן שם threads היו הכלי הנכון.</p>
<p>זכור את זה כך: המתנה הולכת ל-threads, חישוב הולך ל-processes, מתמטיקה הולכת ל-NumPy, ו"בלי GIL" הולך קודם ל-benchmark. כשיש לך אלפי המתנות ולא עשרות, המשך לשיעור על <a href="#/lesson/py-asyncio-deep">asyncio לעומק</a>. אם אתה עוד לא יודע לאן הזמן הולך, התחל בשיעור על <a href="#/lesson/py-performance-memory">ביצועים וזיכרון</a>.</p>`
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
  intro: {
    en: `<p>Your team moved an API to <code>async</code> last month, and it was a success: one process now serves hundreds of users. Today somebody added a small endpoint that fetches a report. Since then, every few minutes, all the endpoints freeze together for a second or two. Even <code>/healthz</code> does, and it only returns "ok". CPU is at 30%.</p>
<p>In async Python all the requests share one thread, so one line in one handler can stop everyone. In this lesson you'll see what the event loop really schedules, how to start several things together and cancel them safely, how to find the line that blocks, and how to process 10,000 URLs without opening 10,000 connections. The general model is in <a href="#/lesson/pr-event-loop">the event loop</a>, and the traps that all languages share are in <a href="#/lesson/pr-async-await">async/await</a>. Here we stay with what is special in Python.</p>`,
    he: `<p>בחודש שעבר הצוות העביר API ל-<code>async</code>, וזו הייתה הצלחה: process אחד משרת עכשיו מאות משתמשים. היום מישהו הוסיף endpoint קטן שמביא דוח. מאז, כל כמה דקות, כל ה-endpoints קופאים ביחד לשנייה או שתיים. אפילו <code>/healthz</code>, שרק מחזיר "ok". ה-CPU עומד על 30%.</p>
<p>ב-Python אסינכרוני כל הבקשות חולקות thread אחד, ולכן שורה אחת ב-handler אחד יכולה לעצור את כולם. בשיעור הזה תראה מה ה-event loop באמת מתזמן, איך מתחילים כמה דברים ביחד ומבטלים אותם בבטחה, איך מוצאים את השורה שחוסמת, ואיך מעבדים 10,000 כתובות בלי לפתוח 10,000 חיבורים. המודל הכללי נמצא בשיעור על <a href="#/lesson/pr-event-loop">ה-event loop</a>, והמלכודות שמשותפות לכל השפות בשיעור על <a href="#/lesson/pr-async-await">async/await</a>. כאן נישאר עם מה שמיוחד ב-Python.</p>`
  },
  analogy: {
    en: "The event loop is a single waiter running a busy restaurant. Each table is a Task. The waiter takes an order, hands it to the kitchen (the OS), and moves on; he only comes back when a bell rings. A TaskGroup is a party of eight at one table: if one guest storms out, the waiter clears the whole table and gives the host one bill listing every problem (an ExceptionGroup). A Semaphore is the host at the door letting in only as many guests as there are seats. And a blocking call is the waiter sitting down to eat a three-course meal at table 4 while every other table waves at him.",
    he: "ה-event loop הוא מלצר יחיד שמנהל מסעדה עמוסה. כל שולחן הוא Task. המלצר לוקח הזמנה, מעביר למטבח (מערכת ההפעלה) וממשיך הלאה, וחוזר רק כשהפעמון מצלצל. TaskGroup זה שולחן של שמונה סועדים: אם אורח אחד יוצא בכעס, המלצר מפנה את כל השולחן ומגיש למארח חשבון אחד עם כל הבעיות (ExceptionGroup). Semaphore הוא המארחת בכניסה שמכניסה רק כמה אורחים שיש כיסאות. וקריאה חוסמת היא המלצר שמתיישב לאכול ארוחה של שלוש מנות בשולחן 4 בזמן שכל שאר השולחנות מנופפים לו."
  },
  sections: [
    {
      h: { en: "Calling an async function doesn't run it", he: "קריאה לפונקציה אסינכרונית לא מריצה אותה" },
      body: {
        en: `<p>If you call an ordinary function, it runs. If you call <code>fetch(url)</code> and it was defined with <code>async def</code>, you get a <strong>coroutine object</strong>, and nothing runs. Forget the <code>await</code>, and all you'll see is <code>RuntimeWarning: coroutine 'fetch' was never awaited</code>.</p>
<p>There are two ways to make it run. <code>await coro</code> runs it <em>inline</em>, as a part of the current task, so three awaits in a row happen one after the other. <code>asyncio.create_task(coro)</code> wraps it in a <strong>Task</strong> and schedules it on the loop now, while your code continues. Only the second way gives you concurrency.</p>
<p>Tasks have one surprise: the loop keeps only a <strong>weak reference</strong> to them. A task that you start and forget can be garbage-collected in the middle of its work. So keep a reference, as this pattern from the asyncio docs does:</p>
<pre>background = set()
t = asyncio.create_task(send_audit_event(evt))
background.add(t)
t.add_done_callback(background.discard)       # the pattern from the asyncio docs</pre>
<p>The set holds the task while it runs, and the callback removes it at the end. A TaskGroup, which comes next, does this for you.</p>
<p>What happens when a task waits? The Task pushes the coroutine forward with <code>coro.send(None)</code> until it hits something that isn't ready, such as a socket, and gives back a Future. The task is parked. The selector (<code>epoll</code> on Linux) wakes it when the socket has data, and the loop calls <code>send</code> again.</p>
<p>Between two <code>await</code>s your code runs with no interruption, on the only thread. That's why you rarely need locks in asyncio. It's also why one slow step stops everyone, which is what our API is suffering from.</p>
<p>Two newer features are worth knowing. With <code>asyncio.eager_task_factory</code> (3.12+) a task starts running at once, up to its first real wait, and this saves a trip through the loop when the answer is usually cached. And since 3.14, <code>python -m asyncio ps &lt;PID&gt;</code> and <code>python -m asyncio pstree &lt;PID&gt;</code> show the tasks of a running process and what each one is waiting for.</p>
<p>Now you can start three tasks at once. What should happen to the other two when one fails?</p>`,
        he: `<p>אם אתה קורא לפונקציה רגילה, היא רצה. אם אתה קורא ל-<code>fetch(url)</code> שהוגדרה עם <code>async def</code>, אתה מקבל <strong>אובייקט coroutine</strong>, ושום דבר לא רץ. אם תשכח את ה-<code>await</code>, כל מה שתראה הוא <code>RuntimeWarning: coroutine 'fetch' was never awaited</code>.</p>
<p>יש שתי דרכים להריץ אותה. <code>await coro</code> מריץ אותה <em>inline</em>, כחלק מה-task הנוכחי, ולכן שלושה awaits ברצף קורים אחד אחרי השני. <code>asyncio.create_task(coro)</code> עוטף אותה ב-<strong>Task</strong> ומתזמן אותה על ה-loop עכשיו, בזמן שהקוד שלך ממשיך. רק הדרך השנייה נותנת concurrency.</p>
<p>ל-tasks יש הפתעה אחת: ה-loop מחזיק רק <strong>weak reference</strong> אליהם. task שהתחלת ושכחת יכול להיאסף על ידי ה-GC באמצע העבודה. לכן שמור reference, כמו בתבנית הזאת מהתיעוד של asyncio:</p>
<pre>background = set()
t = asyncio.create_task(send_audit_event(evt))
background.add(t)
t.add_done_callback(background.discard)       # the pattern from the asyncio docs</pre>
<p>ה-set מחזיק את ה-task כל עוד הוא רץ, וה-callback מוציא אותו בסוף. TaskGroup, שמגיע מיד, עושה את זה בשבילך.</p>
<p>מה קורה כש-task מחכה? ה-Task דוחף את ה-coroutine קדימה עם <code>coro.send(None)</code> עד שהיא נתקלת במשהו שעוד לא מוכן, כמו socket, ומחזירה Future. ה-task מחכה בצד. ה-selector (<code>epoll</code> ב-Linux) מעיר אותו כשיש מידע ב-socket, וה-loop קורא שוב ל-<code>send</code>.</p>
<p>בין שני <code>await</code> הקוד שלך רץ בלי שום הפרעה, על ה-thread היחיד. בגלל זה כמעט לא צריך locks ב-asyncio. בגלל זה גם צעד איטי אחד עוצר את כולם, ומזה סובל ה-API שלנו.</p>
<p>שתי יכולות חדשות יותר ששווה להכיר. עם <code>asyncio.eager_task_factory</code> (מגרסה 3.12) task מתחיל לרוץ מיד, עד ההמתנה האמיתית הראשונה, וזה חוסך סיבוב של ה-loop כשהתשובה בדרך כלל ב-cache. ומגרסה 3.14, <code>python -m asyncio ps &lt;PID&gt;</code> ו-<code>python -m asyncio pstree &lt;PID&gt;</code> מראים את ה-tasks של process שרץ, ולמה כל אחד מחכה.</p>
<p>עכשיו אתה יודע להתחיל שלושה tasks בבת אחת. מה צריך לקרות לשניים האחרים כשאחד נכשל?</p>`
      }
    },
    {
      h: { en: "Start together, fail together: TaskGroup", he: "מתחילים ביחד, נכשלים ביחד: TaskGroup" },
      body: {
        en: `<p>A page needs a profile, orders and recommendations. With a <strong>TaskGroup</strong> (3.11+) you start all three inside a block, and the block doesn't end until they do:</p>
<pre>async def handler(user_id):
    async with asyncio.TaskGroup() as tg:             # 3.11+
        profile = tg.create_task(get_profile(user_id))
        orders  = tg.create_task(get_orders(user_id))
        recs    = tg.create_task(get_recs(user_id))
    # here all three are done (or the block raised)
    return merge(profile.result(), orders.result(), recs.result())</pre>
<p>After the block, all the results are ready. The older way is <code>asyncio.gather</code>, and on a good day it behaves the same. The difference shows when something fails:</p>
<table>
<tr><th></th><th><code>asyncio.gather(a, b, c)</code></th><th><code>asyncio.TaskGroup</code></th></tr>
<tr><td>One child raises</td><td>First exception propagates to the caller; <strong>the others keep running</strong>, orphaned</td><td>All siblings are <strong>cancelled</strong>, the block waits for them, then raises</td></tr>
<tr><td>Several raise</td><td>You see only the first</td><td>You get all of them in an <code>ExceptionGroup</code></td></tr>
<tr><td>Caller is cancelled</td><td>Children are cancelled</td><td>Children are cancelled</td></tr>
<tr><td>Partial results wanted</td><td><code>return_exceptions=True</code> gives a list of results/exceptions</td><td>Catch errors inside each child coroutine</td></tr>
</table>
<p>With <code>gather</code>, the user already got a 500 while two orphan requests keep hammering a service that is in trouble. With a TaskGroup no task lives longer than the block that started it. This idea is called <strong>structured concurrency</strong>.</p>
<p>Since several children can fail together, the group raises an <code>ExceptionGroup</code>, one exception that contains many. You handle it with <code>except*</code> (PEP 654), which picks the errors by type:</p>
<pre>try:
    async with asyncio.TaskGroup() as tg:
        for host in hosts:
            tg.create_task(probe(host))
except* TimeoutError as eg:
    log.warning("timeouts", count=len(eg.exceptions))
except* ConnectionError as eg:
    for e in eg.exceptions: log.error("conn", err=str(e))</pre>
<p>Unlike a normal <code>except</code>, both branches can run for the same group, each with its own errors.</p>
<blockquote>⚠️ Production tip: if you <em>want</em> best-effort fan-out (probe 300 hosts, report the failures), a TaskGroup is the wrong tool on its own: one failure cancels the other 299. Catch inside the child (<code>async def safe_probe(h): try: ... except Exception as e: return e</code>) or use <code>gather(..., return_exceptions=True)</code>.</blockquote>
<p>"The siblings are cancelled" sounds simple. In Python, cancelling is a request, and your code can ruin it.</p>`,
        he: `<p>דף אחד צריך פרופיל, הזמנות והמלצות. עם <strong>TaskGroup</strong> (מגרסה 3.11) מתחילים את שלושתם בתוך בלוק, והבלוק לא נגמר לפניהם:</p>
<pre>async def handler(user_id):
    async with asyncio.TaskGroup() as tg:             # 3.11+
        profile = tg.create_task(get_profile(user_id))
        orders  = tg.create_task(get_orders(user_id))
        recs    = tg.create_task(get_recs(user_id))
    # here all three are done (or the block raised)
    return merge(profile.result(), orders.result(), recs.result())</pre>
<p>אחרי הבלוק כל התוצאות מוכנות. הדרך הישנה יותר היא <code>asyncio.gather</code>, וביום טוב היא מתנהגת אותו דבר. ההבדל מתגלה כשמשהו נכשל:</p>
<table>
<tr><th></th><th><code>asyncio.gather(a, b, c)</code></th><th><code>asyncio.TaskGroup</code></th></tr>
<tr><td>ילד אחד זורק שגיאה</td><td>ה-exception הראשון עולה לקורא; <strong>האחרים ממשיכים לרוץ</strong>, יתומים</td><td>כל האחים <strong>מבוטלים</strong>, הבלוק מחכה להם ואז זורק</td></tr>
<tr><td>כמה זורקים</td><td>רואים רק את הראשון</td><td>מקבלים את כולם ב-<code>ExceptionGroup</code></td></tr>
<tr><td>הקורא בוטל</td><td>הילדים מבוטלים</td><td>הילדים מבוטלים</td></tr>
<tr><td>רוצים תוצאות חלקיות</td><td><code>return_exceptions=True</code> מחזיר רשימה של תוצאות ו-exceptions</td><td>תופסים שגיאות בתוך כל coroutine של ילד</td></tr>
</table>
<p>עם <code>gather</code>, המשתמש כבר קיבל 500, ושתי בקשות יתומות ממשיכות להפציץ שירות שגם ככה בצרות. עם TaskGroup אף task לא חי יותר מהבלוק שהתחיל אותו. לרעיון הזה קוראים <strong>structured concurrency</strong>.</p>
<p>כמה ילדים יכולים להיכשל ביחד, ולכן הקבוצה זורקת <code>ExceptionGroup</code>, exception אחד שמכיל רבים. מטפלים בו עם <code>except*</code> (PEP 654), שבוחר את השגיאות לפי סוג:</p>
<pre>try:
    async with asyncio.TaskGroup() as tg:
        for host in hosts:
            tg.create_task(probe(host))
except* TimeoutError as eg:
    log.warning("timeouts", count=len(eg.exceptions))
except* ConnectionError as eg:
    for e in eg.exceptions: log.error("conn", err=str(e))</pre>
<p>בשונה מ-<code>except</code> רגיל, שני הענפים יכולים לרוץ על אותה קבוצה, כל אחד עם השגיאות שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם אתה <em>רוצה</em> fan-out של best-effort (לבדוק 300 hosts ולדווח על הכישלונות), TaskGroup לבד הוא הכלי הלא נכון: כישלון אחד מבטל את 299 האחרים. תופסים בתוך הילד (<code>async def safe_probe(h): try: ... except Exception as e: return e</code>) או משתמשים ב-<code>gather(..., return_exceptions=True)</code>.</blockquote>
<p>"האחים מבוטלים" נשמע פשוט. ב-Python ביטול הוא בקשה, והקוד שלך יכול לקלקל אותה.</p>`
      }
    },
    {
      h: { en: "Cancellation is an exception, so let it through", he: "ביטול הוא exception, אז תן לו לעבור" },
      body: {
        en: `<p><code>task.cancel()</code> doesn't kill anything. It arranges for a <code>CancelledError</code> to be <em>thrown into</em> the coroutine at its next <code>await</code>. The coroutine may clean up in a <code>finally</code>, and then the error has to keep going up.</p>
<p>Since 3.8 <code>CancelledError</code> inherits from <code>BaseException</code>, so <code>except Exception</code> doesn't catch it. A bare <code>except:</code> or an <code>except BaseException</code> does. Compare the two versions:</p>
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
<p>The first version logs "failed" and continues as if nobody had asked it to stop. The second cleans up and passes the request on.</p>
<p>Why does it matter so much? Because timeouts (3.11+) are built on cancellation:</p>
<pre>async with asyncio.timeout(2.0):          # raises TimeoutError (the builtin) after 2 s
    data = await fetch_all()

async with asyncio.timeout_at(deadline):  # propagate one request deadline through many calls
    ...
# asyncio.wait_for(coro, 2.0) is equivalent and since 3.12 is implemented with timeout()</pre>
<p>When the time is up, the block cancels the current task, catches the <code>CancelledError</code> at its edge and turns it into a <code>TimeoutError</code>. If your code swallowed the cancellation on the way, the timeout fires and nothing stops.</p>
<p>Sometimes a piece of work must finish even though the caller gave up, such as writing an audit record. Wrap only that in <code>asyncio.shield(coro)</code>, and give it a timeout of its own.</p>
<blockquote>💡 Real world: on SIGTERM, uvicorn stops accepting connections and waits for in-flight requests; anything still running after <code>--timeout-graceful-shutdown</code> gets cancelled. A handler that swallows CancelledError keeps the Pod alive until Kubernetes sends SIGKILL at <code>terminationGracePeriodSeconds</code>.</blockquote>
<p>All of this works when tasks reach their next <code>await</code>. Our frozen API has a task that doesn't.</p>`,
        he: `<p><code>task.cancel()</code> לא הורג שום דבר. הוא דואג ש-<code>CancelledError</code> <em>ייזרק לתוך</em> ה-coroutine ב-<code>await</code> הבא שלה. ה-coroutine יכולה לנקות ב-<code>finally</code>, ואחר כך השגיאה חייבת להמשיך לעלות.</p>
<p>מגרסה 3.8 <code>CancelledError</code> יורש מ-<code>BaseException</code>, ולכן <code>except Exception</code> לא תופס אותו. <code>except:</code> ריק או <code>except BaseException</code> כן תופסים. השווה בין שתי הגרסאות:</p>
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
<p>הגרסה הראשונה כותבת "failed" ללוג וממשיכה, כאילו אף אחד לא ביקש ממנה לעצור. השנייה מנקה ומעבירה את הבקשה הלאה.</p>
<p>למה זה כל כך חשוב? כי timeouts (מגרסה 3.11) בנויים על ביטול:</p>
<pre>async with asyncio.timeout(2.0):          # raises TimeoutError (the builtin) after 2 s
    data = await fetch_all()

async with asyncio.timeout_at(deadline):  # propagate one request deadline through many calls
    ...
# asyncio.wait_for(coro, 2.0) is equivalent and since 3.12 is implemented with timeout()</pre>
<p>כשהזמן נגמר, הבלוק מבטל את ה-task הנוכחי, תופס את ה-<code>CancelledError</code> בקצה שלו והופך אותו ל-<code>TimeoutError</code>. אם הקוד שלך בלע את הביטול בדרך, ה-timeout קופץ ושום דבר לא נעצר.</p>
<p>לפעמים עבודה חייבת להסתיים גם אם הקורא ויתר, כמו כתיבה של רשומת audit. עטוף רק אותה ב-<code>asyncio.shield(coro)</code>, ותן לה timeout משלה.</p>
<blockquote>💡 מהשטח: ב-SIGTERM uvicorn מפסיק לקבל connections ומחכה לבקשות שבדרך; מה שעדיין רץ אחרי <code>--timeout-graceful-shutdown</code> מבוטל. handler שבולע CancelledError משאיר את ה-Pod חי עד ש-Kubernetes שולח SIGKILL אחרי <code>terminationGracePeriodSeconds</code>.</blockquote>
<p>כל זה עובד כש-tasks מגיעים ל-<code>await</code> הבא שלהם. ב-API הקפוא שלנו יש task שלא מגיע.</p>`
      }
    },
    {
      h: { en: "Finding the one line that freezes everything", he: "למצוא את השורה האחת שמקפיאה הכל" },
      body: {
        en: `<p>The new report endpoint calls <code>requests.get</code> inside an <code>async def</code>. That's a synchronous call: the thread waits for the answer, and it's the only thread. Until the answer comes, <em>every</em> request in the process waits, and <code>/healthz</code> with them. The CPU is low because nobody is computing.</p>
<p>The other usual suspects are <code>time.sleep</code>, <code>boto3</code>, <code>psycopg2</code> or sync SQLAlchemy, <code>open()</code> on a big file, and DNS through <code>socket.gethostbyname</code>. CPU work does the same: <code>json.loads</code> on a 30 MB body, <code>bcrypt</code>, pandas.</p>
<p>You don't have to guess which one it is. There are three ways to <strong>find it</strong>:</p>
<ul>
<li><strong>Debug mode</strong>, in staging: <code>PYTHONASYNCIODEBUG=1</code> or <code>asyncio.run(main(), debug=True)</code>. Every step longer than <code>loop.slow_callback_duration</code> (100 ms by default) is logged with its line: <code>Executing &lt;Task pending name='Task-42' coro=&lt;get_report() running at app.py:88&gt;&gt; took 1.204 seconds</code>. It also reports coroutines that were never awaited and calls that aren't thread-safe.</li>
<li><strong>py-spy dump</strong>, on the live process. If the stack of <code>MainThread</code> shows <code>ssl.read</code> under <code>requests/adapters.py</code> under your handler, you've found it.</li>
<li><strong>A loop lag metric</strong>, all the time. A small task does <code>await asyncio.sleep(0.5)</code> and records how late it woke up. In production, a lag above ~50 ms means that something is blocking.</li>
</ul>
<p>There are four ways to <strong>fix it</strong>, and the first is the best when a library exists:</p>
<pre># 1. a real async library
client = httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=1.0),
                           limits=httpx.Limits(max_connections=100, max_keepalive_connections=20))
# 2. push sync / CPU work off the loop
rows = await asyncio.to_thread(legacy_db.fetch_report, user_id)   # default pool: min(32, CPUs + 4)
# 3. CPU-heavy: a process pool, so the GIL isn't held by the loop's process
result = await loop.run_in_executor(process_pool, parse_big_json, raw)
# 4. or in FastAPI: declare the endpoint as plain def, it runs in the threadpool</pre>
<p>For databases use <code>asyncpg</code>, the async API of <code>psycopg</code> 3, or SQLAlchemy 2.0's <code>AsyncSession</code>. You can also keep a sync driver behind <code>to_thread</code>, with a connection pool that matches the number of threads.</p>
<p>Remember what <code>to_thread</code> can't do. The thread still competes for the GIL. For I/O it frees the loop completely, but pure-Python computing in a thread still slows the loop down, and that's what the process pool is for.</p>
<p>The loop is running freely again. Now you can overload somebody else with it.</p>`,
        he: `<p>ה-endpoint החדש של הדוח קורא ל-<code>requests.get</code> בתוך <code>async def</code>. זו קריאה סינכרונית: ה-thread מחכה לתשובה, והוא ה-thread היחיד. עד שהתשובה מגיעה, <em>כל</em> בקשה ב-process מחכה, וגם <code>/healthz</code>. ה-CPU נמוך כי אף אחד לא מחשב.</p>
<p>שאר החשודים הרגילים הם <code>time.sleep</code>, <code>boto3</code>, <code>psycopg2</code> או SQLAlchemy סינכרוני, <code>open()</code> על קובץ גדול, וגם DNS דרך <code>socket.gethostbyname</code>. עבודת CPU עושה אותו דבר: <code>json.loads</code> על body של 30 MB, <code>bcrypt</code>, pandas.</p>
<p>לא צריך לנחש מי מהם זה. יש שלוש דרכים <strong>למצוא</strong>:</p>
<ul>
<li><strong>Debug mode</strong>, ב-staging: <code>PYTHONASYNCIODEBUG=1</code> או <code>asyncio.run(main(), debug=True)</code>. כל צעד שארוך מ-<code>loop.slow_callback_duration</code> (ברירת המחדל היא 100 ms) נכתב ללוג עם השורה שלו: <code>Executing &lt;Task pending name='Task-42' coro=&lt;get_report() running at app.py:88&gt;&gt; took 1.204 seconds</code>. הוא גם מדווח על coroutines שאף אחד לא עשה להן await, ועל קריאות שאינן thread-safe.</li>
<li><strong>py-spy dump</strong>, על ה-process החי. אם ב-stack של ה-<code>MainThread</code> רואים <code>ssl.read</code> מתחת ל-<code>requests/adapters.py</code> מתחת ל-handler שלך, מצאת.</li>
<li><strong>metric של loop lag</strong>, כל הזמן. task קטן עושה <code>await asyncio.sleep(0.5)</code> ומודד באיזה איחור הוא התעורר. בפרודקשן, lag מעל ~50 ms אומר שמשהו חוסם.</li>
</ul>
<p>יש ארבע דרכים <strong>לתקן</strong>, והראשונה היא הטובה ביותר כשקיימת ספרייה:</p>
<pre># 1. a real async library
client = httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=1.0),
                           limits=httpx.Limits(max_connections=100, max_keepalive_connections=20))
# 2. push sync / CPU work off the loop
rows = await asyncio.to_thread(legacy_db.fetch_report, user_id)   # default pool: min(32, CPUs + 4)
# 3. CPU-heavy: a process pool, so the GIL isn't held by the loop's process
result = await loop.run_in_executor(process_pool, parse_big_json, raw)
# 4. or in FastAPI: declare the endpoint as plain def, it runs in the threadpool</pre>
<p>למסדי נתונים השתמש ב-<code>asyncpg</code>, ב-API האסינכרוני של <code>psycopg</code> 3, או ב-<code>AsyncSession</code> של SQLAlchemy 2.0. אפשר גם להשאיר driver סינכרוני מאחורי <code>to_thread</code>, עם connection pool שמתאים למספר ה-threads.</p>
<p>זכור מה <code>to_thread</code> לא יכול לעשות. ה-thread עדיין מתחרה על ה-GIL. ב-I/O הוא משחרר את ה-loop לגמרי, אבל חישוב ב-Python טהור בתוך thread עדיין מאט את ה-loop, ובשביל זה יש process pool.</p>
<p>ה-loop רץ שוב בחופשיות. עכשיו אתה יכול להעמיס איתו על מישהו אחר.</p>`
      }
    },
    {
      h: { en: "10,000 URLs without 10,000 sockets", he: "10,000 כתובות בלי 10,000 sockets" },
      body: {
        en: `<p>Tasks are cheap, so it's tempting to write <code>gather(*[fetch(u) for u in urls])</code> for 10,000 URLs. Without a limit this opens up to 10,000 sockets. You hit <code>ulimit -n</code>, often 1024, and get <code>OSError: [Errno 24] Too many open files</code>. If you don't, the target sees a small DDoS and answers with thousands of 429s.</p>
<p>The simple solution is a <strong>Semaphore</strong>, a counter that lets only so many tasks pass. Look for the two places where the number 50 appears:</p>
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
<p>All 10,000 tasks exist, at ~1-2 KB each, but only 50 are talking to the network. The client's pool has the same size. If it were smaller, tasks would pass the semaphore and then wait inside the pool, while their timeout is already running.</p>
<p>For a million items, or for a stream that never ends, even the task objects are too many. Then you turn it around: a fixed number of workers, and <strong>a bounded queue</strong> that feeds them:</p>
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
<p>When 200 URLs are waiting, <code>await q.put()</code> pauses the producer until a worker takes one. The slow side sets the pace of the fast side, and memory stays flat. That's <strong>backpressure</strong>.</p>
<p>Two settings around this matter more than people expect. Share <em>one</em> client per process, because a new <code>AsyncClient</code> for each request pays for a new TCP and TLS handshake (~20-50 ms) every time. By default httpx allows 100 connections and keeps 20 alive, and aiohttp's <code>TCPConnector</code> has <code>limit=100</code> and no limit per host. And <code>uvloop</code>, a faster loop built on libuv, typically cuts the loop's own overhead 2-4×. <code>uvicorn[standard]</code> already uses it, and in a script you call <code>uvloop.run(main())</code>.</p>
<p>So the frozen API needed one change: an <code>httpx.AsyncClient</code> in place of <code>requests</code>, shared by all the handlers. The rule to remember is that nobody may hold the thread: always <code>await</code>, limit what you start, and let <code>CancelledError</code> pass. To see how such a service shuts down and is sized in Kubernetes, continue to <a href="#/lesson/py-production-services">Python services in production</a>. For work that computes instead of waiting, go to <a href="#/lesson/py-gil-free-threading">the GIL and free-threading</a>.</p>`,
        he: `<p>tasks הם זולים, ולכן מפתה לכתוב <code>gather(*[fetch(u) for u in urls])</code> על 10,000 כתובות. בלי הגבלה זה פותח עד 10,000 sockets. אתה מגיע ל-<code>ulimit -n</code>, לעתים קרובות 1024, ומקבל <code>OSError: [Errno 24] Too many open files</code>. ואם לא, היעד רואה DDoS קטן ועונה באלפי 429.</p>
<p>הפתרון הפשוט הוא <strong>Semaphore</strong>, מונה שנותן רק למספר מסוים של tasks לעבור. חפש את שני המקומות שבהם מופיע המספר 50:</p>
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
<p>כל 10,000 ה-tasks קיימים, בערך 1-2 KB כל אחד, אבל רק 50 מדברים עם הרשת. ה-pool של ה-client באותו גודל. אם הוא היה קטן יותר, tasks היו עוברים את ה-semaphore ואז מחכים בתוך ה-pool, כשה-timeout שלהם כבר רץ.</p>
<p>למיליון פריטים, או לזרם שלא נגמר, אפילו אובייקטי ה-Task הם יותר מדי. אז הופכים את הכיוון: מספר קבוע של workers, ו<strong>תור מוגבל</strong> שמאכיל אותם:</p>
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
<p>כש-200 כתובות מחכות, <code>await q.put()</code> עוצר את ה-producer עד ש-worker לוקח אחת. הצד האיטי קובע את הקצב של הצד המהיר, והזיכרון נשאר שטוח. זה <strong>backpressure</strong>.</p>
<p>שתי הגדרות מסביב חשובות יותר ממה שנדמה. שתף client <em>אחד</em> לכל process, כי <code>AsyncClient</code> חדש לכל בקשה משלם בכל פעם על handshake חדש של TCP ו-TLS (~20-50 ms). כברירת מחדל httpx מרשה 100 חיבורים ושומר 20 מהם פתוחים, ול-<code>TCPConnector</code> של aiohttp יש <code>limit=100</code> בלי הגבלה לכל host. ההגדרה השנייה היא <code>uvloop</code>, loop מהיר יותר שבנוי על libuv, שמקטין בדרך כלל את התקורה של ה-loop עצמו פי 2-4. <code>uvicorn[standard]</code> כבר משתמש בו, ובסקריפט קוראים ל-<code>uvloop.run(main())</code>.</p>
<p>ה-API הקפוא היה צריך שינוי אחד: <code>httpx.AsyncClient</code> במקום <code>requests</code>, משותף לכל ה-handlers. הכלל לזכור הוא שאסור לאף אחד להחזיק את ה-thread: תמיד <code>await</code>, תמיד הגבלה על מה שמתחילים, ולתת ל-<code>CancelledError</code> לעבור. כדי לראות איך שירות כזה נכבה ואיך קובעים לו גודל ב-Kubernetes, המשך לשיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a>. לעבודה שמחשבת ולא מחכה, עבור לשיעור על <a href="#/lesson/py-gil-free-threading">ה-GIL ו-free-threading</a>.</p>`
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
  intro: {
    en: `<p>The API Pod is OOMKilled about every 20 hours. Last month somebody doubled its memory limit to 1 GiB, and the kills simply came later. The code review found nothing: nobody "forgot to free" anything, because in Python you can't. And yet the memory graph goes up in a straight line.</p>
<p>To solve this you need to know how Python really returns memory, which is less often than most people think, and which tool shows what a running process is holding. The same tools answer the other question you'll get, "why is it slow?". By the end you'll be able to tell a leak from normal behaviour, find the line that causes it, and choose the speedup that's worth your time.</p>`,
    he: `<p>ה-Pod של ה-API מקבל OOMKill בערך כל 20 שעות. בחודש שעבר מישהו הכפיל לו את ה-memory limit ל-1 GiB, והקריסות פשוט הגיעו מאוחר יותר. ה-code review לא מצא כלום: אף אחד לא "שכח לשחרר" משהו, כי ב-Python אי אפשר לשכוח. ובכל זאת גרף הזיכרון עולה בקו ישר.</p>
<p>כדי לפתור את זה צריך לדעת איך Python באמת מחזיר זיכרון, וזה קורה פחות ממה שרוב האנשים חושבים, ואיזה כלי מראה מה process חי מחזיק. אותם כלים עונים גם על השאלה השנייה שתקבל, "למה זה איטי?". בסוף תדע להבדיל בין דליפה להתנהגות רגילה, למצוא את השורה שגורמת לה, ולבחור את ההאצה ששווה את הזמן שלך.</p>`
  },
  analogy: {
    en: "CPython memory is a hotel. Refcounting is housekeeping: the moment a guest checks out, the room is cleaned. The cycle GC is the weekly inspection for guests who only vouch for each other and haven't paid in months. pymalloc rents whole floors (arenas) from the city and only returns a floor when every single room on it is empty, so one long-staying guest on floor 7 keeps the entire floor on the bill. That is why your Python worker's RSS never shrinks back.",
    he: "הזיכרון של CPython הוא מלון. Refcounting הוא משק הבית: ברגע שאורח עושה check-out, החדר מנוקה. ה-GC של המעגלים הוא הביקורת השבועית שמחפשת אורחים שרק ממליצים אחד על השני ולא שילמו חודשים. pymalloc שוכר קומות שלמות (arenas) מהעירייה ומחזיר קומה רק כשכל חדר בה ריק, אז אורח אחד שנשאר הרבה זמן בקומה 7 משאיר את כל הקומה על החשבון. בגלל זה ה-RSS של ה-worker שלך אף פעם לא חוזר למטה."
  },
  sections: [
    {
      h: { en: "Freed, but not returned", he: "שוחרר, אבל לא הוחזר" },
      body: {
        en: `<p>Python frees most objects by <strong>reference counting</strong>. Each object counts the references to it, and when the count (<code>ob_refcnt</code>) reaches 0 it's freed at once. That's why a file closes promptly at the end of <code>with open(...)</code>, with no garbage collector involved.</p>
<p>Counting has one blind spot. If two objects point at each other, as a node and its parent do, their counts never reach 0. The same happens with an exception that holds a traceback, which holds a frame, which holds the exception. For these <strong>cycles</strong> there's a second mechanism, a <strong>generational garbage collector</strong> that scans container objects from time to time. You can see its settings:</p>
<pre>&gt;&gt;&gt; import gc, sys
&gt;&gt;&gt; sys.getrefcount([])        # 1 + the temporary argument reference
1
&gt;&gt;&gt; gc.get_threshold()         # 3.13 and later; up to 3.12: (700, 10, 10)
(2000, 10, 10)
&gt;&gt;&gt; gc.get_count(), gc.get_stats()[2]["collections"]</pre>
<p>The first number means that the youngest of the three generations is collected after about 2,000 net allocations (700 up to 3.12). Objects that survive move up a generation and are checked less often. A full collection on a heap with millions of objects can take 100+ ms, and you'll see it as p99 spikes.</p>
<p>If you read somewhere that the collector became <em>incremental</em> in 3.14, that's only partly true now. Versions 3.14.0 to 3.14.4 had it, and 3.14.5 went back to the generational one because of memory problems in production. Check the <code>gc</code> docs of your exact version before you tune anything.</p>
<p><strong>So why does RSS, the memory that the OS sees, stay high?</strong> Objects up to 512 bytes come from <strong>pymalloc</strong>. It takes big areas called arenas (1 MiB on 64-bit since 3.10) and cuts them into pools and small blocks. An arena goes back to the OS only when it's <em>completely</em> empty. Load 2 million small dicts and delete 90% of them: the survivors are spread over almost every arena, so Python has plenty of free space inside and RSS hardly moves.</p>
<p>Larger objects go to <code>malloc</code> of glibc, which has fragmentation of its own, because each thread gets its own arenas. <code>MALLOC_ARENA_MAX=2</code> often helps there.</p>
<blockquote>💡 Real world: "memory went up after the batch and never came down" is usually <em>fragmentation, not a leak</em>. The test: run the same batch again. If RSS stays flat, memory is being reused. If it climbs again by the same amount, that's a leak. For workers that do occasional huge jobs, recycle the process (<code>--max-requests</code>, <code>worker_max_tasks_per_child</code>) instead of fighting the allocator.</blockquote>
<p>Our Pod climbs again and again, so it isn't fragmentation. But if you can't forget to free, what is a leak?</p>`,
        he: `<p>Python משחרר את רוב האובייקטים בעזרת <strong>refcounting</strong>, ספירה של references. כל אובייקט סופר את ה-references אליו, וכשהמונה (<code>ob_refcnt</code>) מגיע ל-0 הוא משתחרר מיד. לכן קובץ נסגר מיד בסוף של <code>with open(...)</code>, בלי שום garbage collector.</p>
<p>לספירה יש נקודה עיוורת אחת. אם שני אובייקטים מצביעים זה על זה, כמו צומת וההורה שלו, המונים שלהם אף פעם לא מגיעים ל-0. זה קורה גם עם exception שמחזיק traceback, שמחזיק frame, שמחזיק את ה-exception. בשביל ה-<strong>מעגלים</strong> האלה יש מנגנון שני, <strong>garbage collector דורי</strong> שסורק מדי פעם אובייקטים מסוג container. אפשר לראות את ההגדרות שלו:</p>
<pre>&gt;&gt;&gt; import gc, sys
&gt;&gt;&gt; sys.getrefcount([])        # 1 + the temporary argument reference
1
&gt;&gt;&gt; gc.get_threshold()         # 3.13 and later; up to 3.12: (700, 10, 10)
(2000, 10, 10)
&gt;&gt;&gt; gc.get_count(), gc.get_stats()[2]["collections"]</pre>
<p>המספר הראשון אומר שהדור הצעיר מבין השלושה נאסף אחרי בערך 2,000 הקצאות נטו (700 עד גרסה 3.12). אובייקטים ששורדים עולים דור ונבדקים פחות. איסוף מלא על heap עם מיליוני אובייקטים יכול לקחת 100+ ms, ותראה אותו כקפיצות ב-p99.</p>
<p>אם קראת איפשהו שה-collector הפך ל-<em>incremental</em> בגרסה 3.14, היום זה נכון רק בחלקו. הוא היה בגרסאות 3.14.0 עד 3.14.4, ובגרסה 3.14.5 חזרו לדורי בגלל בעיות זיכרון בפרודקשן. בדוק את התיעוד של <code>gc</code> לגרסה המדויקת שלך לפני שאתה מכוונן משהו.</p>
<p><strong>אז למה ה-RSS, הזיכרון שמערכת ההפעלה רואה, נשאר גבוה?</strong> אובייקטים עד 512 בתים מגיעים מ-<strong>pymalloc</strong>. הוא לוקח שטחים גדולים שנקראים arenas (בגודל 1 MiB ב-64 ביט, מאז 3.10) וחותך אותם ל-pools ול-blocks קטנים. arena חוזרת למערכת ההפעלה רק כשהיא ריקה <em>לגמרי</em>. טען 2 מיליון dicts קטנים ומחק 90% מהם: השורדים מפוזרים כמעט בכל ה-arenas, ולכן ל-Python יש המון מקום פנוי בפנים, וה-RSS כמעט לא זז.</p>
<p>אובייקטים גדולים יותר הולכים ל-<code>malloc</code> של glibc, שיש לו פרגמנטציה משלו, כי כל thread מקבל arenas משלו. שם <code>MALLOC_ARENA_MAX=2</code> עוזר לא פעם.</p>
<blockquote>💡 מהשטח: "הזיכרון עלה אחרי ה-batch ולא ירד" זה בדרך כלל <em>פרגמנטציה, לא דליפה</em>. הבדיקה: מריצים את אותו batch שוב. אם ה-RSS נשאר שטוח, הזיכרון ממוחזר. אם הוא עולה שוב באותה כמות, זו דליפה. ל-workers שעושים מדי פעם עבודה ענקית, ממחזרים את ה-process (<code>--max-requests</code>, <code>worker_max_tasks_per_child</code>) במקום להילחם ב-allocator.</blockquote>
<p>ה-Pod שלנו עולה שוב ושוב, ולכן זו לא פרגמנטציה. אבל אם אי אפשר לשכוח לשחרר, מה זו בכלל דליפה?</p>`
      }
    },
    {
      h: { en: "A leak is a reference you didn't mean to keep", he: "דליפה היא reference שלא התכוונת לשמור" },
      body: {
        en: `<p>An object lives as long as somebody points at it. So a leak in Python is always a place that keeps pointing. These are the usual ones, roughly from the most common:</p>
<ul>
<li><strong>A cache in a module</strong>: <code>_seen = {}</code> with a request id or a user id as the key, and nothing that removes entries.</li>
<li><strong><code>functools.cache</code> or <code>lru_cache(maxsize=None)</code></strong> on a function that gets endless different arguments, such as URLs, SQL strings or user ids.</li>
<li><strong><code>lru_cache</code> on a method</strong>. The key includes <code>self</code>, so every instance stays alive. Use <code>cached_property</code> or a cache per instance.</li>
<li><strong>Callbacks and closures</strong> that were registered on a long-lived object (signal handlers, event emitters, <code>atexit</code>) and captured a request.</li>
<li><strong>A stored exception.</strong> <code>last_error = e</code> keeps the traceback, and with it every frame and every local variable of that stack, including a 50 MB payload.</li>
<li><strong>A buffer of metrics or log records</strong> that fills faster than the exporter empties it, with no backpressure.</li>
<li><strong>A C extension.</strong> This one is invisible to Python's own tools.</li>
</ul>
<p>The standard library can tell you which line is growing. <code>tracemalloc</code> remembers where each allocation was made. One snapshot shows what is big, and the <em>difference</em> between two shows what grows, which is what you want:</p>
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
<p>The answer is in the comment: one line in <code>app/cache.py</code> grew by 398 MiB between the two snapshots. And the traceback shows the reason. The cache key contains <code>user_id</code>, so every user adds entries that nobody else will ever use.</p>
<p>When tracemalloc shows nothing and RSS still climbs, the memory is allocated outside Python. For that there is <strong>memray</strong> (Linux/macOS), which follows every allocation, also native ones with <code>--native</code>. Start with <code>memray run -o out.bin app.py</code>, or <code>memray attach &lt;PID&gt;</code> for a process that's already running. Then read the result with <code>memray flamegraph out.bin</code> or <code>memray tree</code>. The <code>--leaks</code> report shows what was allocated and never freed. The overhead is low enough for staging.</p>
<p>That covers "what is it holding?". The sister question is "what is it doing?".</p>`,
        he: `<p>אובייקט חי כל עוד מישהו מצביע עליו. לכן דליפה ב-Python היא תמיד מקום שממשיך להצביע. אלה המקומות הרגילים, בערך מהנפוץ ביותר:</p>
<ul>
<li><strong>cache בתוך מודול</strong>: <code>_seen = {}</code> עם request id או user id בתור מפתח, ובלי שום דבר שמוציא רשומות.</li>
<li><strong><code>functools.cache</code> או <code>lru_cache(maxsize=None)</code></strong> על פונקציה שמקבלת אינסוף ארגומנטים שונים, כמו כתובות URL, מחרוזות SQL או מזהי משתמשים.</li>
<li><strong><code>lru_cache</code> על מתודה</strong>. המפתח כולל את <code>self</code>, ולכן כל מופע נשאר חי. השתמש ב-<code>cached_property</code> או ב-cache לכל מופע.</li>
<li><strong>Callbacks ו-closures</strong> שנרשמו על אובייקט שחי הרבה זמן (signal handlers, event emitters, <code>atexit</code>) ותפסו בקשה.</li>
<li><strong>exception שמור.</strong> <code>last_error = e</code> מחזיק את ה-traceback, ואיתו כל frame וכל משתנה מקומי ב-stack הזה, כולל payload של 50 MB.</li>
<li><strong>buffer של metrics או רשומות לוג</strong> שמתמלא מהר יותר ממה שה-exporter מרוקן, בלי backpressure.</li>
<li><strong>הרחבת C.</strong> את זאת הכלים של Python עצמו לא רואים.</li>
</ul>
<p>הספרייה הסטנדרטית יודעת להגיד לך איזו שורה גדלה. <code>tracemalloc</code> זוכר איפה נעשתה כל הקצאה. snapshot אחד מראה מה גדול, וההפרש <em>בין שניים</em> מראה מה גדל, וזה מה שאתה מחפש:</p>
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
<p>התשובה נמצאת בהערה: שורה אחת ב-<code>app/cache.py</code> גדלה ב-398 MiB בין שני ה-snapshots. וה-traceback מראה את הסיבה. מפתח ה-cache מכיל את <code>user_id</code>, ולכן כל משתמש מוסיף רשומות שאף אחד אחר לא ישתמש בהן.</p>
<p>כש-tracemalloc לא מראה כלום וה-RSS עדיין עולה, הזיכרון מוקצה מחוץ ל-Python. בשביל זה יש <strong>memray</strong> (ל-Linux ול-macOS), שעוקב אחרי כל הקצאה, וגם אחרי native עם <code>--native</code>. התחל עם <code>memray run -o out.bin app.py</code>, או עם <code>memray attach &lt;PID&gt;</code> ל-process שכבר רץ. אחר כך קרא את התוצאה עם <code>memray flamegraph out.bin</code> או <code>memray tree</code>. הדוח <code>--leaks</code> מראה מה הוקצה ולא שוחרר. התקורה נמוכה מספיק ל-staging.</p>
<p>זה מכסה את "מה הוא מחזיק?". השאלה האחות היא "מה הוא עושה?".</p>`
      }
    },
    {
      h: { en: "Where does the CPU time go?", he: "לאן הולך זמן ה-CPU?" },
      body: {
        en: `<p>On your laptop, with a script you can run again, use <strong>cProfile</strong>. It records every call. In the output, <code>tottime</code> is the time inside the function itself, and <code>cumtime</code> also includes everything it called:</p>
<pre>python -m cProfile -o out.prof job.py
python -c "import pstats; pstats.Stats('out.prof').sort_stats('cumtime').print_stats(15)"
snakeviz out.prof                 # icicle chart in the browser

   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
  2000000    3.912    0.000    6.104    0.000 pricing.py:18(apply_discount)
  2000000    1.877    0.000    1.877    0.000 {method 'get' of 'dict' objects}</pre>
<p>The function <code>apply_discount</code> was called 2 million times and took 6.1 seconds in total, 1.9 of them in <code>dict.get</code>. Treat such numbers with care, though. cProfile adds 20-100% overhead, and most of it lands on small functions that are called very often, so they look worse than they are.</p>
<p>In production you can't restart the process or slow it down. <strong>py-spy</strong> reads the memory of the process from outside and samples its stack, with no code change and ~1-5% overhead. This is the tool for "the worker is at 100% CPU right now":</p>
<pre>py-spy top    --pid 4121                        # live 'top' of Python functions
py-spy record --pid 4121 -o flame.svg --duration 30   # flame graph (--format speedscope also)
py-spy dump   --pid 4121 --locals               # every thread's stack right now
py-spy record --pid 4121 --native --gil         # include C frames; only samples holding the GIL
py-spy record --subprocesses -- gunicorn app:app   # profile all forked workers</pre>
<p>Start with <code>dump</code>, a few times in a row: if you see the same function every time, you have your answer in ten seconds. When it's less clear, <code>record</code> gives a flame graph, in which wide means a lot of time. Reading it is covered in <a href="#/lesson/pr-performance-testing">performance testing</a>.</p>
<p><strong>In containers</strong> there's one obstacle. py-spy needs <code>ptrace</code> on the target, so it has to run in the same PID namespace with the <code>SYS_PTRACE</code> capability. Don't put it in every production image. In Kubernetes attach a temporary debug container:</p>
<pre>kubectl debug -it pod/api-7d9f -n prod --image=python:3.13-slim \\
  --target=app --profile=general -- sh -c "pip install py-spy &amp;&amp; py-spy dump --pid 1"
# docker: docker run --cap-add SYS_PTRACE ...   (and the target container must allow it)</pre>
<p>Python itself is catching up here. Since 3.14 <code>python -m pdb -p &lt;PID&gt;</code> attaches a debugger to a running process (PEP 768), and 3.15 comes with its own sampling profiler, <code>profiling.sampling</code>. For older versions py-spy remains the answer.</p>
<p>Now you know which function is slow. What do you do with it?</p>`,
        he: `<p>בלפטופ שלך, עם סקריפט שאפשר להריץ שוב, השתמש ב-<strong>cProfile</strong>. הוא רושם כל קריאה. בפלט, <code>tottime</code> הוא הזמן בתוך הפונקציה עצמה, ו-<code>cumtime</code> כולל גם את כל מה שהיא קראה לו:</p>
<pre>python -m cProfile -o out.prof job.py
python -c "import pstats; pstats.Stats('out.prof').sort_stats('cumtime').print_stats(15)"
snakeviz out.prof                 # icicle chart in the browser

   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
  2000000    3.912    0.000    6.104    0.000 pricing.py:18(apply_discount)
  2000000    1.877    0.000    1.877    0.000 {method 'get' of 'dict' objects}</pre>
<p>הפונקציה <code>apply_discount</code> נקראה 2 מיליון פעמים ולקחה 6.1 שניות בסך הכל, מתוכן 1.9 ב-<code>dict.get</code>. אבל התייחס למספרים כאלה בזהירות. cProfile מוסיף 20-100% תקורה, ורובה נופלת על פונקציות קטנות שנקראות הרבה, ולכן הן נראות גרועות ממה שהן.</p>
<p>בפרודקשן אי אפשר להפעיל מחדש את ה-process או להאט אותו. <strong>py-spy</strong> קורא את הזיכרון של ה-process מבחוץ ודוגם את ה-stack שלו, בלי שינוי בקוד ובתקורה של ~1-5%. זה הכלי למצב של "ה-worker ב-100% CPU עכשיו":</p>
<pre>py-spy top    --pid 4121                        # live 'top' of Python functions
py-spy record --pid 4121 -o flame.svg --duration 30   # flame graph (--format speedscope also)
py-spy dump   --pid 4121 --locals               # every thread's stack right now
py-spy record --pid 4121 --native --gil         # include C frames; only samples holding the GIL
py-spy record --subprocesses -- gunicorn app:app   # profile all forked workers</pre>
<p>התחל עם <code>dump</code>, כמה פעמים ברצף: אם אתה רואה את אותה פונקציה בכל פעם, יש לך תשובה בעשר שניות. כשזה פחות ברור, <code>record</code> נותן flame graph, שבו רחב פירושו הרבה זמן. איך קוראים אותו מוסבר בשיעור על <a href="#/lesson/pr-performance-testing">בדיקות ביצועים</a>.</p>
<p><strong>ב-containers</strong> יש מכשול אחד. py-spy צריך <code>ptrace</code> על ה-process, ולכן הוא חייב לרוץ באותו PID namespace עם ה-capability <code>SYS_PTRACE</code>. אל תכניס אותו לכל image בפרודקשן. ב-Kubernetes מחברים debug container זמני:</p>
<pre>kubectl debug -it pod/api-7d9f -n prod --image=python:3.13-slim \\
  --target=app --profile=general -- sh -c "pip install py-spy &amp;&amp; py-spy dump --pid 1"
# docker: docker run --cap-add SYS_PTRACE ...   (and the target container must allow it)</pre>
<p>גם Python עצמו מתקדם כאן. מגרסה 3.14 <code>python -m pdb -p &lt;PID&gt;</code> מחבר debugger ל-process שרץ (PEP 768), וגרסה 3.15 מגיעה עם sampling profiler משלה, <code>profiling.sampling</code>. בגרסאות ישנות יותר py-spy נשאר התשובה.</p>
<p>עכשיו אתה יודע איזו פונקציה איטית. מה עושים איתה?</p>`
      }
    },
    {
      h: { en: "Speedups that are worth the time, in order", he: "האצות ששוות את הזמן, לפי הסדר" },
      body: {
        en: `<p>Measure before and after, with <code>timeit</code>, py-spy or a benchmark on realistic data. Then go down this table from the top, because it's sorted roughly by what you gain for an hour of work:</p>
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
<p>The first two rows win almost every time, and they have nothing to do with Python. The interpreter is seldom the reason that a service is slow. The reason is usually one query per item, or a list where a set should be.</p>
<p>The <code>__slots__</code> row is about memory more than speed. The two classes here hold the same data:</p>
<pre>class Point:                     # 1M instances: ~ 150 MB
    def __init__(self, x, y): self.x, self.y = x, y

class SlimPoint:                 # 1M instances: ~ 60 MB, and attribute access is a bit faster
    __slots__ = ("x", "y")
    def __init__(self, x, y): self.x, self.y = x, y
# or: @dataclass(slots=True)</pre>
<p>A regular instance has a dict for its attributes, and the slim one has fixed places instead. At a million objects that's about 90 MB. At a thousand you'd never notice.</p>
<p><strong>What about the JIT?</strong> Python 3.13 added an experimental one (PEP 744), which exists only if CPython was built with <code>--enable-experimental-jit</code>. The official 3.14 installers for Windows and macOS include it, turned off, and <code>PYTHON_JIT=1</code> turns it on. In 3.15 it improved to an average of 7-8% on x86-64 Linux in the pyperformance suite, and single benchmarks range from about 15% slower to more than twice as fast. So measure it on your own code, and don't expect it to rescue a slow service.</p>
<p>That's the toolbox. Let's use it on the Pod from the beginning.</p>`,
        he: `<p>מדוד לפני ואחרי, עם <code>timeit</code>, py-spy או benchmark על נתונים מציאותיים. אחר כך רד בטבלה הזאת מלמעלה, כי היא ממוינת בערך לפי מה שמרוויחים בשעת עבודה:</p>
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
<p>שתי השורות הראשונות מנצחות כמעט תמיד, ואין להן שום קשר ל-Python. ה-interpreter הוא רק לעתים רחוקות הסיבה ששירות איטי. הסיבה היא בדרך כלל שאילתה אחת לכל פריט, או list במקום שבו היה צריך להיות set.</p>
<p>השורה על <code>__slots__</code> עוסקת בזיכרון יותר מאשר במהירות. שתי המחלקות כאן מחזיקות את אותו מידע:</p>
<pre>class Point:                     # 1M instances: ~ 150 MB
    def __init__(self, x, y): self.x, self.y = x, y

class SlimPoint:                 # 1M instances: ~ 60 MB, and attribute access is a bit faster
    __slots__ = ("x", "y")
    def __init__(self, x, y): self.x, self.y = x, y
# or: @dataclass(slots=True)</pre>
<p>למופע רגיל יש dict בשביל ה-attributes שלו, ולרזה יש במקומו מקומות קבועים. במיליון אובייקטים זה בערך 90 MB. באלף לא תרגיש כלום.</p>
<p><strong>ומה עם ה-JIT?</strong> בגרסה 3.13 נוסף JIT ניסיוני (PEP 744), שקיים רק אם CPython נבנה עם <code>--enable-experimental-jit</code>. ההתקנות הרשמיות של 3.14 ל-Windows ול-macOS כוללות אותו, כבוי, ו-<code>PYTHON_JIT=1</code> מדליק אותו. בגרסה 3.15 הוא השתפר לממוצע של 7-8% על Linux x86-64 ב-pyperformance, ובמדידות בודדות הטווח הוא מבערך 15% לאט יותר ועד יותר מפי שניים מהר יותר. לכן מדוד אותו על הקוד שלך, ואל תצפה שהוא יציל שירות איטי.</p>
<p>זה ארגז הכלים. עכשיו נשתמש בו על ה-Pod מההתחלה.</p>`
      }
    },
    {
      h: { en: "The Pod that dies every 20 hours", he: "ה-Pod שמת כל 20 שעות" },
      body: {
        en: `<p>Here is the whole investigation, from the graph to the test that keeps the bug from coming back:</p>
<ol>
<li><strong>Look at the shape.</strong> <code>container_memory_working_set_bytes</code> climbs in a straight line with traffic, ~40 MB an hour, up to the 1 GiB limit. A sawtooth that resets at each restart is a leak. A step that levels off is fragmentation, or a cache that has warmed up.</li>
<li><strong>Buy time.</strong> With <code>--max-requests 5000 --max-requests-jitter 500</code> gunicorn replaces workers before they reach the limit. That's a tourniquet, not a cure, but now you can work in daylight.</li>
<li><strong>Find what grows.</strong> In staging, with replayed traffic, take two tracemalloc snapshots 10 minutes apart (or use <code>memray attach</code>) and compare them. A quick alternative is to count live objects twice and see which type grew: <code>collections.Counter(type(o).__name__ for o in gc.get_objects()).most_common(10)</code>.</li>
<li><strong>Find who holds it.</strong> <code>gc.get_referrers(obj)</code> or <code>objgraph.show_backrefs</code> points at the owner. It's usually a dict in a module, an <code>lru_cache</code> or a list of callbacks.</li>
<li><strong>Fix it and prove it.</strong> Put a limit on the cache (<code>lru_cache(maxsize=10_000)</code> or <code>cachetools.TTLCache</code>), or drop the reference. Then add a test that calls the handler 10,000 times and checks that <code>tracemalloc.get_traced_memory()</code> stays under a ceiling.</li>
</ol>
<p>In our case the owner was the price cache from the second section. Removing <code>user_id</code> from its key and adding a size limit turned the line flat.</p>
<blockquote>⚠️ Production tip: set the container memory limit with headroom over steady-state RSS (×1.3 or so) and alert at 80% of the limit, not at OOMKill. In <a href="#/lesson/pr-garbage-collection">GC terms</a>, Python has no heap-size flag like <code>-Xmx</code>; the cgroup limit is the only ceiling, and the kernel enforces it with SIGKILL, so no Python traceback is ever printed.</blockquote>
<p>Two sentences to take with you. High memory that stays level is Python keeping space for later, and memory that keeps climbing is a reference somebody holds. And measure on the live process before you change code. The settings that keep such a service alive are in <a href="#/lesson/py-production-services">Python services in production</a>. If the profile shows honest computing, the next step is <a href="#/lesson/py-gil-free-threading">more cores</a>.</p>`,
        he: `<p>הנה כל החקירה, מהגרף ועד הבדיקה שמונעת מהבאג לחזור:</p>
<ol>
<li><strong>הסתכל על הצורה.</strong> <code>container_memory_working_set_bytes</code> עולה בקו ישר עם התנועה, ~40 MB בשעה, עד ה-limit של 1 GiB. שיני מסור שמתאפסות בכל restart הן דליפה. מדרגה שמתייצבת היא פרגמנטציה, או cache שהתחמם.</li>
<li><strong>קנה זמן.</strong> הדגלים <code>--max-requests 5000 --max-requests-jitter 500</code> גורמים ל-gunicorn להחליף workers לפני שהם מגיעים ל-limit. זה חוסם עורקים ולא ריפוי, אבל עכשיו אפשר לעבוד באור יום.</li>
<li><strong>מצא מה גדל.</strong> ב-staging, עם תנועה משוחזרת, קח שני snapshots של tracemalloc בהפרש של 10 דקות (או השתמש ב-<code>memray attach</code>) והשווה ביניהם. חלופה מהירה היא לספור אובייקטים חיים פעמיים ולראות איזה סוג גדל: <code>collections.Counter(type(o).__name__ for o in gc.get_objects()).most_common(10)</code>.</li>
<li><strong>מצא מי מחזיק.</strong> <code>gc.get_referrers(obj)</code> או <code>objgraph.show_backrefs</code> מצביעים על הבעלים. בדרך כלל זה dict במודול, <code>lru_cache</code> או רשימה של callbacks.</li>
<li><strong>תקן והוכח.</strong> שים גבול ל-cache (<code>lru_cache(maxsize=10_000)</code> או <code>cachetools.TTLCache</code>), או שחרר את ה-reference. אחר כך הוסף בדיקה שמריצה את ה-handler עשרת אלפים פעמים ומוודאת ש-<code>tracemalloc.get_traced_memory()</code> נשאר מתחת לתקרה.</li>
</ol>
<p>במקרה שלנו הבעלים היה ה-cache של המחירים מהחלק השני. הוצאה של <code>user_id</code> מהמפתח שלו והגבלת הגודל הפכו את הקו לשטוח.</p>
<blockquote>⚠️ טיפ לפרודקשן: קובעים memory limit לקונטיינר עם מרווח מעל ה-RSS היציב (בערך פי 1.3) ומתריעים ב-80% מה-limit, לא ב-OOMKill. ב<a href="#/lesson/pr-garbage-collection">מונחי GC</a>, ל-Python אין דגל לגודל heap כמו <code>-Xmx</code>; ה-limit של ה-cgroup הוא התקרה היחידה, וה-kernel אוכף אותו עם SIGKILL, אז אף traceback של Python לא מודפס.</blockquote>
<p>שני משפטים לקחת איתך. זיכרון גבוה שנשאר יציב הוא Python ששומר מקום להמשך, וזיכרון שממשיך לעלות הוא reference שמישהו מחזיק. ומדוד על ה-process החי לפני שאתה משנה קוד. ההגדרות ששומרות על שירות כזה בחיים נמצאות בשיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a>. ואם ה-profile מראה חישוב אמיתי, הצעד הבא הוא <a href="#/lesson/py-gil-free-threading">עוד ליבות</a>.</p>`
      }
    }
  ],
  diagram: `allocation path in CPython
  obj <= 512 B --> pymalloc: arena (1 MiB) -> pools -> fixed-size blocks
                    arena returned to OS only when 100% empty  => RSS sticks
  obj  > 512 B --> libc malloc (per-thread arenas)  => tune MALLOC_ARENA_MAX
  freeing:  refcount -> 0  ==> freed now
            cycles        ==> generational cycle GC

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
      a: { en: "Primary mechanism is reference counting: objects are freed the moment their count drops to zero. A generational cycle collector handles reference cycles. Small objects come from pymalloc, which allocates 1 MiB arenas and only releases an arena when every block in it is free; a few survivors per arena pin them all. Bigger objects use malloc, which has its own fragmentation. So freed memory is reused internally but RSS often stays flat-high. Mitigations: process recycling, avoiding huge transient object graphs (stream instead), MALLOC_ARENA_MAX, or doing big batch work in a short-lived subprocess.", he: "המנגנון הראשי הוא reference counting: אובייקטים משתחררים ברגע שהמונה יורד לאפס. cycle collector דורי מטפל במעגלי references. אובייקטים קטנים מגיעים מ-pymalloc, שמקצה arenas של 1 MiB ומשחרר arena רק כשכל block בה פנוי; כמה שורדים בכל arena מחזיקים את כולן. אובייקטים גדולים משתמשים ב-malloc, שיש לו פרגמנטציה משלו. אז זיכרון משוחרר ממוחזר בפנים, אבל ה-RSS נשאר לרוב גבוה. פתרונות: מחזור processes, להימנע מגרפים ענקיים של אובייקטים זמניים (להזרים במקום), MALLOC_ARENA_MAX, או להריץ עבודת batch גדולה ב-subprocess קצר חיים." } },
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
  intro: {
    en: `<p>The service ran for a year on a virtual machine without trouble. You copy its gunicorn command into a container, deploy it to Kubernetes with a limit of 1 CPU, and the Pod is OOMKilled before it serves its first request. You fix that, and now every deploy produces a small burst of 502s. A week later, a background task that sends invoices runs twice.</p>
<p>None of these is a bug in your code. They come from the layer between Python and the platform: how many workers there are, how they share memory, how they stop, and who gets their work when they die. After this lesson you'll be able to set each of those on purpose. Which server to choose is a separate question, covered in <a href="#/lesson/python-web-frameworks">Flask vs FastAPI vs Django</a>, and the checklist for any language is in <a href="#/lesson/web-service-production-checklist">the web service checklist</a>.</p>`,
    he: `<p>השירות רץ שנה על מכונה וירטואלית בלי בעיות. אתה מעתיק את פקודת ה-gunicorn שלו ל-container, פורס אותו ל-Kubernetes עם limit של CPU אחד, וה-Pod מקבל OOMKill עוד לפני הבקשה הראשונה. אתה מתקן את זה, ועכשיו כל deploy מייצר פרץ קטן של 502. שבוע אחר כך, משימת רקע ששולחת חשבוניות רצה פעמיים.</p>
<p>אף אחד מאלה הוא לא באג בקוד שלך. הם מגיעים מהשכבה שבין Python לפלטפורמה: כמה workers יש, איך הם חולקים זיכרון, איך הם נעצרים, ומי מקבל את העבודה שלהם כשהם מתים. אחרי השיעור תדע לקבוע כל אחד מהדברים האלה בכוונה. איזה שרת לבחור היא שאלה נפרדת, שמכוסה בשיעור על <a href="#/lesson/python-web-frameworks">Flask מול FastAPI מול Django</a>, וה-checklist שנכון לכל שפה נמצא ב<a href="#/lesson/web-service-production-checklist">שיעור על שירות web בפרודקשן</a>.</p>`
  },
  analogy: {
    en: "A gunicorn master is a shift manager in a call center. He hires workers (fork), checks that each one is still talking (heartbeat), and replaces anyone who has been silent too long (worker timeout) or has taken too many calls and is getting sloppy (max-requests). Pre-loading is handing every new hire the same printed manual instead of a fresh copy each, until someone scribbles on a page and has to photocopy it (copy-on-write). At closing time (SIGTERM) a good manager stops new calls, lets people finish the call they're on, and only then turns off the lights.",
    he: "ה-master של gunicorn הוא מנהל משמרת במוקד טלפוני. הוא מגייס עובדים (fork), בודק שכל אחד עדיין מדבר (heartbeat), ומחליף מי ששותק יותר מדי זמן (worker timeout) או מי שענה על יותר מדי שיחות והתחיל להתרשל (max-requests). Preload זה לתת לכל עובד חדש את אותו מדריך מודפס במקום עותק חדש לכל אחד, עד שמישהו משרבט על דף וצריך לצלם אותו לעצמו (copy-on-write). בזמן סגירה (SIGTERM) מנהל טוב מפסיק לקבל שיחות חדשות, נותן לאנשים לסיים את השיחה שהם באמצעה, ורק אז מכבה את האור."
  },
  sections: [
    {
      h: { en: "129 workers in a one-CPU Pod", he: "129 workers ב-Pod של CPU אחד" },
      body: {
        en: `<p>gunicorn starts a master process that forks workers, and each worker handles requests. The docs suggest <code>2 × CPU + 1</code> workers, which is a good rule on a machine where "CPU" means real cores. In a Pod it goes wrong, because <code>os.cpu_count()</code> and <code>multiprocessing.cpu_count()</code> return the cores of the <strong>node</strong>.</p>
<p>On a node with 64 cores that's 129 workers. At 150 MB each they need 19 GB, and that's the OOMKill from the opening. If there were enough memory, 129 processes would fight over 100 ms of CPU in each 100 ms period, and the kernel would throttle them (see <a href="#/lesson/runtime-threads-in-containers">threads inside containers</a>).</p>
<p>The real limit is written in the cgroup, the kernel's accounting group for the container. This config reads it from there:</p>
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
<p>With a limit of 1 CPU, <code>cpu.max</code> says <code>100000 100000</code>, a quota equal to one full period, and the formula gives 3 workers. An environment variable can override each step, so nobody has to rebuild the image to change it. How many you need depends on what the app does while a request is open:</p>
<table>
<tr><th>App type</th><th>Pod CPU limit</th><th>Sensible start</th><th>In-flight capacity</th></tr>
<tr><td>Flask/Django, mostly DB waits</td><td>1</td><td><code>-k gthread -w 2 --threads 8</code></td><td>16</td></tr>
<tr><td>Flask/Django, CPU-ish (templates, serialization)</td><td>2</td><td><code>-k sync -w 3</code></td><td>3</td></tr>
<tr><td>FastAPI, async all the way</td><td>1</td><td><code>uvicorn main:app</code> (1 process)</td><td>hundreds+</td></tr>
<tr><td>FastAPI, needs a supervisor / multiple cores</td><td>2</td><td><code>gunicorn -k uvicorn_worker.UvicornWorker -w 2</code></td><td>hundreds × 2</td></tr>
</table>
<p>An app that mostly waits for a database gains from threads, one that computes gains from processes, and an async app holds hundreds of requests in a single process.</p>
<p>On Kubernetes the usual choice is <strong>one or two processes per Pod, and more replicas when you need capacity</strong>. The HPA then sees the real CPU, a crash costs less capacity, and the memory is easy to calculate. Keep the database in mind: replicas × workers × (threads or pool size) must stay under <code>max_connections</code> of Postgres.</p>
<p>Even with a few workers, each one loads the whole application. Can they share it?</p>`,
        he: `<p>gunicorn מעלה process ראשי (master) שעושה fork ל-workers, וכל worker מטפל בבקשות. התיעוד מציע <code>2 × CPU + 1</code> workers, וזה כלל טוב במכונה שבה "CPU" הוא ליבה אמיתית. ב-Pod זה משתבש, כי <code>os.cpu_count()</code> ו-<code>multiprocessing.cpu_count()</code> מחזירים את הליבות של <strong>ה-node</strong>.</p>
<p>על node עם 64 ליבות אלה 129 workers. ב-150 MB כל אחד הם צריכים 19 GB, וזה ה-OOMKill מהפתיחה. אם היה מספיק זיכרון, 129 processes היו רבים על 100 ms של CPU בכל תקופה של 100 ms, וה-kernel היה חונק אותם ב-throttling (ראה <a href="#/lesson/runtime-threads-in-containers">threads בתוך קונטיינרים</a>).</p>
<p>המגבלה האמיתית כתובה ב-cgroup, קבוצת החשבונאות של ה-kernel בשביל ה-container. ההגדרה הזאת קוראת אותה משם:</p>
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
<p>עם limit של CPU אחד, ב-<code>cpu.max</code> כתוב <code>100000 100000</code>, כלומר quota ששווה לתקופה שלמה אחת, והנוסחה נותנת 3 workers. משתנה סביבה יכול לדרוס כל שלב, כך שאף אחד לא צריך לבנות image מחדש בשביל שינוי. כמה אתה צריך תלוי במה שהאפליקציה עושה בזמן שבקשה פתוחה:</p>
<table>
<tr><th>סוג אפליקציה</th><th>CPU limit של ה-Pod</th><th>נקודת התחלה סבירה</th><th>כמה בקשות במקביל</th></tr>
<tr><td>Flask/Django, בעיקר המתנה ל-DB</td><td>1</td><td><code>-k gthread -w 2 --threads 8</code></td><td>16</td></tr>
<tr><td>Flask/Django, קצת CPU (templates, serialization)</td><td>2</td><td><code>-k sync -w 3</code></td><td>3</td></tr>
<tr><td>FastAPI, אסינכרוני לכל אורך הדרך</td><td>1</td><td><code>uvicorn main:app</code> (process אחד)</td><td>מאות ויותר</td></tr>
<tr><td>FastAPI שצריך supervisor או כמה ליבות</td><td>2</td><td><code>gunicorn -k uvicorn_worker.UvicornWorker -w 2</code></td><td>מאות × 2</td></tr>
</table>
<p>אפליקציה שבעיקר מחכה למסד נתונים מרוויחה מ-threads, אפליקציה שמחשבת מרוויחה מ-processes, ואפליקציה אסינכרונית מחזיקה מאות בקשות ב-process אחד.</p>
<p>ב-Kubernetes הבחירה הרגילה היא <strong>process אחד או שניים לכל Pod, ועוד replicas כשצריך קיבולת</strong>. כך ה-HPA רואה את ה-CPU האמיתי, קריסה עולה פחות קיבולת, וקל לחשב את הזיכרון. זכור גם את מסד הנתונים: replicas × workers × (threads או גודל ה-pool) חייב להישאר מתחת ל-<code>max_connections</code> של Postgres.</p>
<p>גם עם מעט workers, כל אחד טוען את כל האפליקציה. הם יכולים לחלוק אותה?</p>`
      }
    },
    {
      h: { en: "Sharing memory between workers, and why reading breaks it", he: "זיכרון משותף בין workers, ולמה קריאה שוברת אותו" },
      body: {
        en: `<p>By default each worker imports the app after the fork. With Django, pandas and an ML model at 300 MB, 5 workers need 1.5 GB. With <code>--preload</code> the master imports the app once and then forks. The children share the same memory pages, and the kernel copies a page only when somebody writes to it. This is called copy-on-write, and in theory you pay the 300 MB once.</p>
<p>In practice the sharing fades within minutes, because in CPython <em>reading is writing</em>. When a worker only looks at an object, it raises the object's reference count (<code>ob_refcnt</code>), and that's a write. The kernel then copies the whole 4 KiB page into the child. The garbage collector is worse: each collection visits every object it tracks and writes to its header. A preloaded worker can go from 40 MB of private memory to 250 MB in an hour, without allocating anything of its own.</p>
<p>You can stop the second kind of write. Look at the order of the three gc calls, before the import, before the fork and after it:</p>
<pre># gunicorn.conf.py
import gc
gc.disable()              # runs before the app is imported: no freed holes in the shared pages (python docs' recipe)
preload_app = True

def pre_fork(server, worker):
    gc.freeze()           # move every object in the master to a permanent generation: GC never scans them

def post_fork(server, worker):
    gc.enable()           # children collect only their own new objects</pre>
<p><code>gc.freeze()</code> (3.7+) moves everything that exists so far to a permanent generation that the collector never visits, so those pages stay shared. The writes of the reference counts remain. <strong>Immortal objects</strong> in 3.12 (PEP 683) help a little there: the count of <code>None</code>, small ints and interned strings never changes.</p>
<p>To see whether it worked, don't use RSS, which counts a shared page again in every process. Use <code>smem -k -P gunicorn</code>, where USS is the private part and PSS is the fair share, or <code>grep -E 'Private|Shared' /proc/&lt;pid&gt;/smaps_rollup</code>.</p>
<blockquote>⚠️ Production tip: <code>--preload</code> means anything opened at import time is <em>shared</em> by all workers after the fork: a DB connection, a gRPC channel, a Kafka producer, a thread. Two processes on one socket corrupt the protocol. Create connections lazily in each worker (or in <code>post_fork</code>). Also, with <code>--preload</code> a code reload via SIGHUP doesn't pick up new code; you must restart the master (in Kubernetes: roll the Pods).</blockquote>
<p>Memory still grows a little with time, in every service. The next settings make that harmless.</p>`,
        he: `<p>כברירת מחדל כל worker מייבא את האפליקציה אחרי ה-fork. אם Django, pandas ומודל ML שוקלים יחד 300 MB, אז 5 workers צריכים 1.5 GB. עם <code>--preload</code> ה-master מייבא את האפליקציה פעם אחת ורק אז עושה fork. הילדים חולקים את אותם דפי זיכרון, וה-kernel מעתיק דף רק כשמישהו כותב אליו. לזה קוראים copy-on-write, ובתיאוריה משלמים את ה-300 MB פעם אחת.</p>
<p>בפועל השיתוף נשחק תוך דקות, כי ב-CPython <em>קריאה היא כתיבה</em>. כש-worker רק מסתכל על אובייקט, הוא מעלה את מונה ה-references שלו (<code>ob_refcnt</code>), וזו כתיבה. ה-kernel מעתיק אז לילד את כל הדף של 4 KiB. ה-garbage collector גרוע יותר: כל איסוף עובר על כל אובייקט שהוא עוקב אחריו וכותב ל-header שלו. worker עם preload יכול לעבור מ-40 MB של זיכרון פרטי ל-250 MB תוך שעה, בלי להקצות שום דבר משלו.</p>
<p>את סוג הכתיבה השני אפשר לעצור. שים לב לסדר של שלוש הקריאות ל-gc, לפני ה-import, לפני ה-fork ואחריו:</p>
<pre># gunicorn.conf.py
import gc
gc.disable()              # runs before the app is imported: no freed holes in the shared pages (python docs' recipe)
preload_app = True

def pre_fork(server, worker):
    gc.freeze()           # move every object in the master to a permanent generation: GC never scans them

def post_fork(server, worker):
    gc.enable()           # children collect only their own new objects</pre>
<p><code>gc.freeze()</code> (מגרסה 3.7) מעביר את כל מה שקיים עד עכשיו לדור קבוע שה-collector לא מבקר בו, ולכן הדפים האלה נשארים משותפים. הכתיבות של ספירת ה-references נשארות. <strong>immortal objects</strong> בגרסה 3.12 (PEP 683) עוזרים שם קצת: המונה של <code>None</code>, של מספרים קטנים ושל מחרוזות interned לא משתנה אף פעם.</p>
<p>כדי לראות אם זה עבד, אל תשתמש ב-RSS, שסופר דף משותף מחדש בכל process. השתמש ב-<code>smem -k -P gunicorn</code>, שבו USS הוא החלק הפרטי ו-PSS הוא החלק ההוגן, או ב-<code>grep -E 'Private|Shared' /proc/&lt;pid&gt;/smaps_rollup</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם <code>--preload</code> כל מה שנפתח בזמן ה-import <em>משותף</em> לכל ה-workers אחרי ה-fork: חיבור ל-DB, gRPC channel, Kafka producer, thread. שני processes על socket אחד משחיתים את הפרוטוקול. יוצרים חיבורים בעצלות בתוך כל worker (או ב-<code>post_fork</code>). בנוסף, עם <code>--preload</code> טעינה מחדש עם SIGHUP לא קולטת קוד חדש; צריך לעשות restart ל-master (ב-Kubernetes: לגלגל את ה-Pods).</blockquote>
<p>הזיכרון עדיין גדל קצת עם הזמן, בכל שירות. ההגדרות הבאות הופכות את זה ללא מזיק.</p>`
      }
    },
    {
      h: { en: "Replacing workers, and the timeouts that must fit together", he: "להחליף workers, ו-timeouts שחייבים להתאים זה לזה" },
      body: {
        en: `<p>This command has several settings that people often copy without knowing what they do. Read it first, and then we'll go through it:</p>
<pre>gunicorn app.wsgi -c gunicorn.conf.py \\
  --max-requests 2000 --max-requests-jitter 200 \\
  --timeout 30 --graceful-timeout 25 --keep-alive 75 \\
  --worker-tmp-dir /dev/shm</pre>
<p><strong><code>--max-requests</code></strong> replaces a worker after N requests, so a slow leak or fragmentation never gets far. All the workers started together, though, so they would also reach 2,000 together and restart at the same moment. Under load that's a hole in capacity and a latency spike every few minutes. The <strong>jitter</strong> spreads the restarts randomly over 2,000-2,200.</p>
<p><strong><code>--timeout</code></strong> isn't a request timeout, although it looks like one. It's a heartbeat: each worker touches a temporary file, and the master sends SIGKILL to a worker that was silent for 30 seconds (<code>[CRITICAL] WORKER TIMEOUT (pid:42)</code>). In a sync worker a slow request <em>is</em> silence. In gthread and async workers the heartbeat goes on while a request hangs, so you need real timeouts on the request itself: <code>statement_timeout</code> in the DB, and timeouts in the HTTP client. <strong><code>--worker-tmp-dir /dev/shm</code></strong> keeps the heartbeat file in memory, because on a slow or overlay disk the heartbeat itself can block and kill a healthy worker.</p>
<p><strong><code>--keep-alive</code></strong> has to be <em>longer</em> than the idle timeout of the load balancer. An ALB closes idle connections after 60 seconds by default, so use 65-75. If the app closes first, the load balancer may send a request on a connection that has just been closed, and a client gets a random 502.</p>
<p>The timeouts of a request follow a similar ladder: DB 5 s &lt; worker 30 s &lt; LB 60 s. The innermost layer gives up first, and it's the one that can return a clear error.</p>
<p>In uvicorn the matching flags are <code>--limit-max-requests</code> and <code>--limit-max-requests-jitter</code>, which older versions don't have. In Celery they are <code>worker_max_tasks_per_child</code> and <code>worker_max_memory_per_child</code> (in KiB).</p>
<p>A random 502 is one thing. Ours come in a burst, on every deploy.</p>`,
        he: `<p>בפקודה הזאת יש כמה הגדרות שאנשים מעתיקים לא פעם בלי לדעת מה הן עושות. קרא אותה קודם, ואז נעבור עליה:</p>
<pre>gunicorn app.wsgi -c gunicorn.conf.py \\
  --max-requests 2000 --max-requests-jitter 200 \\
  --timeout 30 --graceful-timeout 25 --keep-alive 75 \\
  --worker-tmp-dir /dev/shm</pre>
<p><strong><code>--max-requests</code></strong> מחליף worker אחרי N בקשות, ולכן דליפה איטית או פרגמנטציה אף פעם לא מתרחקות. אבל כל ה-workers התחילו ביחד, ולכן הם גם היו מגיעים ל-2,000 ביחד ועושים restart באותו רגע. בעומס זה חור בקיבולת וקפיצת latency כל כמה דקות. ה-<strong>jitter</strong> מפזר את ה-restarts באקראי בין 2,000 ל-2,200.</p>
<p><strong><code>--timeout</code></strong> הוא לא timeout לבקשה, למרות שהוא נראה כזה. הוא heartbeat: כל worker נוגע בקובץ זמני, וה-master שולח SIGKILL ל-worker ששתק 30 שניות (<code>[CRITICAL] WORKER TIMEOUT (pid:42)</code>). ב-sync worker בקשה איטית <em>היא</em> שתיקה. ב-workers מסוג gthread או async ה-heartbeat ממשיך גם כשבקשה תקועה, ולכן צריך timeouts אמיתיים על הבקשה עצמה: <code>statement_timeout</code> ב-DB, ו-timeouts ב-HTTP client. <strong><code>--worker-tmp-dir /dev/shm</code></strong> שומר את קובץ ה-heartbeat בזיכרון, כי על דיסק איטי או overlay ה-heartbeat עצמו יכול להיחסם ולהרוג worker בריא.</p>
<p><strong><code>--keep-alive</code></strong> חייב להיות <em>ארוך</em> מה-idle timeout של ה-load balancer. ALB סוגר חיבורים פנויים אחרי 60 שניות כברירת מחדל, ולכן קובעים 65 עד 75. אם האפליקציה סוגרת ראשונה, ה-load balancer עלול לשלוח בקשה על חיבור שנסגר ממש עכשיו, ולקוח מקבל 502 אקראי.</p>
<p>ה-timeouts של בקשה בנויים כמו סולם: 5 שניות ל-DB, 30 ל-worker ו-60 ל-LB. השכבה הפנימית מוותרת ראשונה, והיא זו שיכולה להחזיר שגיאה ברורה.</p>
<p>ב-uvicorn הדגלים המקבילים הם <code>--limit-max-requests</code> ו-<code>--limit-max-requests-jitter</code>, שלא קיים בגרסאות ישנות. ב-Celery אלה <code>worker_max_tasks_per_child</code> ו-<code>worker_max_memory_per_child</code> (ב-KiB).</p>
<p>שגיאת 502 אקראית היא דבר אחד. שלנו מגיעים בפרץ, בכל deploy.</p>`
      }
    },
    {
      h: { en: "A deploy without 502s", he: "deploy בלי 502" },
      body: {
        en: `<p>When Kubernetes removes a Pod, two things happen <em>at the same time</em>. The kubelet sends SIGTERM to the process, and the endpoint controller takes the Pod out of its Services. The second takes a few seconds to reach kube-proxy and the ingress. During those seconds new requests still arrive at a process that is already closing, and those are our 502s.</p>
<p>So the process should wait a little before it starts to close. Check the arithmetic between the numbers here:</p>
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
<li>preStop sleeps for 8 seconds, while traffic moves away from the Pod.</li>
<li>Then SIGTERM reaches gunicorn. It stops accepting connections and gives the workers <code>--graceful-timeout 25</code> to finish what they have. In uvicorn the flag is <code>--timeout-graceful-shutdown</code>.</li>
<li>8 + 25 &lt; 40, so SIGKILL never cuts a request in the middle.</li>
</ol>
<p><strong>This works only if the signal arrives.</strong> With <code>CMD gunicorn app:app</code>, the shell form, Docker runs <code>/bin/sh -c "gunicorn ..."</code>. The shell is then PID 1, it doesn't pass SIGTERM on, and Kubernetes waits the full 40 seconds and kills everything. Use the exec form, and if your entrypoint is a script, end it with <code>exec</code>:</p>
<pre>ENTRYPOINT ["tini", "--"]                      # or: docker run --init / shareProcessNamespace
CMD ["gunicorn", "app.wsgi", "-c", "gunicorn.conf.py"]

# entrypoint.sh
#!/bin/sh
set -e
python -m app.check_config
exec "$@"                                      # replace the shell; gunicorn becomes PID 1</pre>
<p>What is <strong>tini</strong> for? The kernel ignores a signal to PID 1 unless the process installed a handler for it. gunicorn and uvicorn do install one for SIGTERM. A plain <code>python worker.py</code> doesn't, because Python handles only SIGINT by default, so SIGTERM does nothing. PID 1 must also collect finished child processes (zombies) that <code>subprocess</code> calls leave behind. tini, or <code>docker run --init</code>, does both jobs. In a plain worker also add <code>signal.signal(signal.SIGTERM, handler)</code>, which stops taking new work and finishes the current item.</p>
<p>The last part is the <strong>health endpoints</strong>. <code>/healthz</code>, for liveness, returns 200 if the process can answer at all, and it checks no dependencies. <code>/readyz</code> checks what this instance needs in order to serve, for example that the DB pool hands out a connection in under 1 s, and it turns to 503 on SIGTERM. In an async app, a failing liveness check usually means a blocked event loop. You can practise exactly that in <a href="#/oncall/py-event-loop-blocked">an on-call scenario</a>.</p>
<p>The web side is quiet now. The invoices went through another door.</p>`,
        he: `<p>כש-Kubernetes מוריד Pod, שני דברים קורים <em>באותו זמן</em>. ה-kubelet שולח SIGTERM ל-process, וה-endpoint controller מוציא את ה-Pod מה-Services שלו. לשינוי השני לוקח כמה שניות להגיע ל-kube-proxy ול-ingress. בשניות האלה בקשות חדשות עדיין מגיעות ל-process שכבר נסגר, ואלה ה-502 שלנו.</p>
<p>לכן ה-process צריך לחכות קצת לפני שהוא מתחיל להיסגר. בדוק את החשבון בין המספרים כאן:</p>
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
<li>ה-preStop ישן 8 שניות, בזמן שהתנועה עוזבת את ה-Pod.</li>
<li>אז SIGTERM מגיע ל-gunicorn. הוא מפסיק לקבל חיבורים, ונותן ל-workers <code>--graceful-timeout 25</code> לסיים את מה שיש להם. ב-uvicorn הדגל הוא <code>--timeout-graceful-shutdown</code>.</li>
<li>הסכום של 8 ו-25 קטן מ-40, ולכן SIGKILL אף פעם לא חותך בקשה באמצע.</li>
</ol>
<p><strong>זה עובד רק אם הסיגנל מגיע.</strong> עם <code>CMD gunicorn app:app</code>, צורת ה-shell, מה שרץ הוא <code>/bin/sh -c "gunicorn ..."</code>. ה-shell הוא אז PID 1, הוא לא מעביר את SIGTERM הלאה, ו-Kubernetes מחכה את כל 40 השניות והורג הכל. השתמש בצורת exec, ואם ה-entrypoint שלך הוא סקריפט, סיים אותו ב-<code>exec</code>:</p>
<pre>ENTRYPOINT ["tini", "--"]                      # or: docker run --init / shareProcessNamespace
CMD ["gunicorn", "app.wsgi", "-c", "gunicorn.conf.py"]

# entrypoint.sh
#!/bin/sh
set -e
python -m app.check_config
exec "$@"                                      # replace the shell; gunicorn becomes PID 1</pre>
<p>בשביל מה צריך <strong>tini</strong>? ה-kernel מתעלם מסיגנל ל-PID 1, אלא אם ה-process התקין לו handler. gunicorn ו-uvicorn מתקינים handler ל-SIGTERM. worker פשוט כמו <code>python worker.py</code> לא מתקין, כי Python מטפל כברירת מחדל רק ב-SIGINT, ולכן SIGTERM לא עושה כלום. בנוסף, PID 1 חייב לאסוף processes ילדים שהסתיימו (zombies), שנשארים אחרי קריאות <code>subprocess</code>. tini, או <code>docker run --init</code>, עושה את שתי העבודות. ב-worker פשוט הוסף גם <code>signal.signal(signal.SIGTERM, handler)</code>, שמפסיק לקחת עבודה חדשה ומסיים את הפריט הנוכחי.</p>
<p>החלק האחרון הוא ה-<strong>health endpoints</strong>. <code>/healthz</code>, בשביל liveness, מחזיר 200 אם ה-process מסוגל לענות בכלל, ולא בודק תלויות. <code>/readyz</code> בודק מה שה-instance הזה צריך כדי לשרת, למשל שה-pool של ה-DB נותן חיבור בפחות משנייה, ועובר ל-503 כשמגיע SIGTERM. באפליקציה אסינכרונית, liveness שנכשל אומר בדרך כלל event loop חסום. בדיוק את זה אפשר לתרגל ב<a href="#/oncall/py-event-loop-blocked">תרחיש on-call</a>.</p>
<p>צד ה-web שקט עכשיו. החשבוניות עברו בדלת אחרת.</p>`
      }
    },
    {
      h: { en: "Seeing what happens, and tasks that run once enough", he: "לראות מה קורה, ו-tasks שמותר להם לרוץ שוב" },
      body: {
        en: `<p>First, make sure you can see. Write <strong>structured logs</strong>: JSON to stdout, one line per event, with a request id on each line. Keep the id in a <code>contextvars.ContextVar</code>, which follows a request across every <code>await</code> and into <code>to_thread</code>. A thread-local doesn't, because many asyncio tasks share one thread. Look at how little code it takes with structlog, and at the line it writes:</p>
<pre>request_id: ContextVar[str] = ContextVar("request_id", default="-")
structlog.configure(processors=[structlog.contextvars.merge_contextvars,
                                structlog.processors.TimeStamper(fmt="iso"),
                                structlog.processors.JSONRenderer()])
# {"event":"order.created","order_id":981,"request_id":"9f2c","timestamp":"2026-11-22T10:01:12Z"}</pre>
<p>The request id got into the line although nobody passed it to the log call, so you can now find everything that one request did. <code>python-json-logger</code> can do it too. Turn off one of the two access logs, gunicorn's <em>or</em> your middleware's, or you'll pay for each line twice.</p>
<p>For traces, <strong>OpenTelemetry</strong> can instrument the app without code. Run <code>opentelemetry-bootstrap -a install</code>, and then <code>opentelemetry-instrument gunicorn ...</code>. It patches Django/Flask/FastAPI, requests/httpx, psycopg, redis and more. Forking is the weak point, because the SDK's background thread that sends the data doesn't survive a <code>fork()</code>. The OTel docs recommend starting the SDK in gunicorn's <code>post_fork</code> hook. The <code>--workers</code> mode of uvicorn is a known problem here, so prefer gunicorn with <code>UvicornWorker</code>, or one process per Pod.</p>
<p>Now the invoices. They're sent by <strong>Celery</strong>, which takes tasks from a queue. A worker acknowledges (acks) each message, and on Redis or SQS a message with no ack comes back after a <em>visibility timeout</em>. Most surprises in Celery come from the defaults in this table:</p>
<table>
<tr><th>Setting</th><th>Default</th><th>Set it to</th><th>Why</th></tr>
<tr><td><code>worker_prefetch_multiplier</code></td><td>4</td><td>1 for long tasks</td><td>Each process reserves 4 messages; a 10-min task blocks 3 others that idle workers could run</td></tr>
<tr><td><code>task_acks_late</code></td><td>False</td><td>True (+ idempotent tasks)</td><td>Ack after success, so a SIGKILLed/OOMKilled worker's task is redelivered instead of lost</td></tr>
<tr><td><code>task_reject_on_worker_lost</code></td><td>False</td><td>True (with acks_late)</td><td>Requeue when the worker process dies mid-task</td></tr>
<tr><td>Redis/SQS <code>visibility_timeout</code></td><td>Redis 1 h; SQS 30 min if Celery creates the queue, else the queue's own value (AWS default 30 s)</td><td>&gt; longest task (and ETA/countdown)</td><td>Unacked message reappears after it: with acks_late, a 2-hour task on Redis defaults runs twice</td></tr>
<tr><td><code>task_time_limit</code> / <code>task_soft_time_limit</code></td><td>none</td><td>e.g. 600 / 540</td><td>Soft raises <code>SoftTimeLimitExceeded</code> to clean up; hard kills the child</td></tr>
<tr><td><code>worker_max_tasks_per_child</code></td><td>none</td><td>e.g. 500</td><td>Recycle prefork children against leaks</td></tr>
</table>
<p>The invoice run takes two hours, and with <code>task_acks_late</code> it acks only at the end. Redis waits one hour. After that hour the message reappeared, and a second worker started the same run. The fix has two parts: a visibility timeout that is longer than the longest task, and a task that is <em>idempotent</em>, so that running it again changes nothing. You need the second part in any case, since <code>task_acks_late</code> protects you from losing a task by accepting that some will run twice.</p>
<p>On SIGTERM a Celery worker does a <em>warm shutdown</em>: it takes no new tasks and finishes the running ones. So <code>terminationGracePeriodSeconds</code> must be longer than your longest task, or you rely on acks_late to deliver it again. Scale the workers by queue depth (KEDA with the Redis/RabbitMQ/SQS scaler) and not by CPU.</p>
<p>That closes the three problems from the opening: workers counted from the cgroup, a pause and an exec form for clean deploys, and a timeout that fits the task. The common idea is that Python doesn't know where it runs, so you have to tell it. For what happens inside an async worker, continue to <a href="#/lesson/py-asyncio-deep">asyncio in depth</a>. When retries and state across many steps become the main problem, compare Celery with <a href="#/lesson/arch-durable-execution">durable execution</a>.</p>`,
        he: `<p>קודם כל, ודא שאתה יכול לראות. כתוב <strong>לוגים מובנים</strong>: JSON ל-stdout, שורה לכל אירוע, עם request id בכל שורה. שמור את ה-id ב-<code>contextvars.ContextVar</code>, שהולך עם הבקשה דרך כל <code>await</code> וגם לתוך <code>to_thread</code>. thread-local לא עושה את זה, כי הרבה tasks של asyncio חולקים thread אחד. ראה כמה מעט קוד זה דורש עם structlog, ואיזו שורה יוצאת:</p>
<pre>request_id: ContextVar[str] = ContextVar("request_id", default="-")
structlog.configure(processors=[structlog.contextvars.merge_contextvars,
                                structlog.processors.TimeStamper(fmt="iso"),
                                structlog.processors.JSONRenderer()])
# {"event":"order.created","order_id":981,"request_id":"9f2c","timestamp":"2026-11-22T10:01:12Z"}</pre>
<p>ה-request id נכנס לשורה למרות שאף אחד לא העביר אותו לקריאה ללוג, ועכשיו אפשר למצוא את כל מה שבקשה אחת עשתה. גם <code>python-json-logger</code> יודע לעשות את זה. כבה אחד משני ה-access logs, של gunicorn <em>או</em> של ה-middleware שלך, אחרת תשלם על כל שורה פעמיים.</p>
<p>ל-traces, <strong>OpenTelemetry</strong> יכול להוסיף מדידה לאפליקציה בלי קוד. מריצים <code>opentelemetry-bootstrap -a install</code>, ואז <code>opentelemetry-instrument gunicorn ...</code>. זה עושה patch ל-Django, ל-Flask ול-FastAPI, וגם ל-requests, ל-httpx, ל-psycopg, ל-redis ועוד. נקודת התורפה היא ה-fork, כי ה-thread של ה-SDK ששולח את המידע ברקע לא שורד <code>fork()</code>. התיעוד של OTel ממליץ להפעיל את ה-SDK ב-hook של <code>post_fork</code> ב-gunicorn. המצב <code>--workers</code> של uvicorn הוא בעיה ידועה כאן, ולכן עדיף gunicorn עם <code>UvicornWorker</code>, או process אחד לכל Pod.</p>
<p>עכשיו החשבוניות. שולח אותן <strong>Celery</strong>, שלוקח tasks מתור. ה-worker עושה ack לכל הודעה, וב-Redis או ב-SQS הודעה בלי ack חוזרת אחרי <em>visibility timeout</em>. רוב ההפתעות ב-Celery מגיעות מברירות המחדל שבטבלה הזאת:</p>
<table>
<tr><th>הגדרה</th><th>ברירת מחדל</th><th>לשנות ל-</th><th>למה</th></tr>
<tr><td><code>worker_prefetch_multiplier</code></td><td>4</td><td>1 ל-tasks ארוכים</td><td>כל process שומר לעצמו 4 הודעות; task של 10 דקות חוסם 3 אחרות ש-workers פנויים יכלו להריץ</td></tr>
<tr><td><code>task_acks_late</code></td><td>False</td><td>True (+ tasks אידמפוטנטיים)</td><td>ack אחרי הצלחה, כך ש-task של worker שקיבל SIGKILL או OOMKill נשלח שוב במקום ללכת לאיבוד</td></tr>
<tr><td><code>task_reject_on_worker_lost</code></td><td>False</td><td>True (עם acks_late)</td><td>מחזיר לתור כשה-process של ה-worker מת באמצע task</td></tr>
<tr><td><code>visibility_timeout</code> של Redis/SQS</td><td>ב-Redis שעה. ב-SQS חצי שעה אם Celery יוצר את התור, ואחרת הערך של התור עצמו (ברירת המחדל ב-AWS היא 30 שניות)</td><td>&gt; ה-task הכי ארוך (וגם ETA/countdown)</td><td>הודעה בלי ack חוזרת לתור אחריו: עם acks_late, task של שעתיים על ברירת המחדל של Redis רץ פעמיים</td></tr>
<tr><td><code>task_time_limit</code> / <code>task_soft_time_limit</code></td><td>אין</td><td>למשל 600 / 540</td><td>ה-soft זורק <code>SoftTimeLimitExceeded</code> כדי לנקות; ה-hard הורג את ה-child</td></tr>
<tr><td><code>worker_max_tasks_per_child</code></td><td>אין</td><td>למשל 500</td><td>ממחזר את ה-children של prefork נגד דליפות</td></tr>
</table>
<p>ריצת החשבוניות לוקחת שעתיים, ועם <code>task_acks_late</code> היא עושה ack רק בסוף. Redis מחכה שעה. אחרי השעה הזאת ההודעה הופיעה שוב, ו-worker שני התחיל את אותה ריצה. לתיקון יש שני חלקים: visibility timeout ארוך מה-task הכי ארוך, ו-task שהוא <em>idempotent</em>, כלומר הרצה נוספת שלו לא משנה כלום. את החלק השני צריך בכל מקרה, כי <code>task_acks_late</code> מגן עליך מאיבוד של task בכך שהוא מקבל שחלקם ירוצו פעמיים.</p>
<p>כשמגיע SIGTERM, worker של Celery עושה <em>warm shutdown</em>: הוא לא לוקח tasks חדשים ומסיים את אלה שרצים. לכן <code>terminationGracePeriodSeconds</code> חייב להיות ארוך מה-task הכי ארוך שלך, או שאתה סומך על acks_late שישלח אותו שוב. קבע את מספר ה-workers לפי עומק התור (KEDA עם scaler של Redis, של RabbitMQ או של SQS) ולא לפי CPU.</p>
<p>זה סוגר את שלוש הבעיות מהפתיחה: workers שנספרים לפי ה-cgroup, הפסקה קצרה וצורת exec בשביל deploy נקי, ו-timeout שמתאים ל-task. הרעיון המשותף הוא ש-Python לא יודע איפה הוא רץ, ולכן אתה צריך להגיד לו. על מה שקורה בתוך worker אסינכרוני, המשך לשיעור על <a href="#/lesson/py-asyncio-deep">asyncio לעומק</a>. כש-retries ומצב שנשמר לאורך הרבה שלבים הופכים לבעיה העיקרית, השווה את Celery ל-<a href="#/lesson/arch-durable-execution">durable execution</a>.</p>`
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
    { en: "Celery on Redis with acks_late, 2-hour tasks and the default 1-hour visibility timeout: the task is delivered to a second worker while the first is still running it.", he: "Celery על Redis עם acks_late, עם tasks של שעתיים ועם ה-visibility timeout של שעה כברירת מחדל: ה-task נשלח ל-worker שני בזמן שהראשון עדיין מריץ אותו." }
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
  intro: {
    en: `<p>You're 25 minutes into a coding interview. Your BFS is correct and the small tests pass, but on the large grid it doesn't finish in time. You look for a mistake in the algorithm, and there isn't one. The queue is a Python list, and you take items from its front with <code>pop(0)</code>. The interviewer waits to see whether you know why that's a problem.</p>
<p>You need surprisingly little Python for such an interview: about six imports, the price of a few common operations, and four templates. This lesson goes through them in that order and ends with how to talk while you code. By the end you'll be able to choose the right structure, say what it costs, and spend the time on the problem and not on the language.</p>`,
    he: `<p>אתה 25 דקות בתוך ראיון קוד. ה-BFS שלך נכון והבדיקות הקטנות עוברות, אבל על ה-grid הגדול הוא לא מסיים בזמן. אתה מחפש טעות באלגוריתם, ואין. התור הוא list של Python, ואתה מוציא פריטים מההתחלה שלו עם <code>pop(0)</code>. מי שמולך מחכה לראות אם אתה יודע למה זאת בעיה.</p>
<p>לראיון כזה צריך מעט Python באופן מפתיע: בערך שישה imports, המחיר של כמה פעולות נפוצות, וארבע תבניות. השיעור עובר עליהם בסדר הזה, ונגמר באיך לדבר תוך כדי כתיבת קוד. בסוף תדע לבחור את המבנה הנכון, להגיד כמה הוא עולה, ולהשקיע את הזמן בבעיה ולא בשפה.</p>`
  },
  analogy: {
    en: "A coding interview is a cooking show with a 45-minute clock. You won't win by forging your own knife on camera (writing a heap from scratch); you win by knowing exactly which drawer holds the peeler (heapq, Counter, deque), using it without looking, and narrating what you're doing so the judges can follow. The templates are your mise en place: chopped and ready before the clock starts.",
    he: "ראיון קוד הוא תוכנית בישול עם שעון של 45 דקות. לא מנצחים בזה שמחשלים סכין בשידור חי (כותבים heap מאפס); מנצחים בזה שיודעים בדיוק באיזו מגירה נמצא הקולפן (heapq, Counter, deque), משתמשים בו בלי להסתכל, ומספרים מה עושים כדי שהשופטים יוכלו לעקוב. התבניות הן ה-mise en place שלך: חתוכות ומוכנות לפני שהשעון מתחיל."
  },
  sections: [
    {
      h: { en: "Four containers that solve half the problems", he: "ארבעה מבנים שפותרים חצי מהבעיות" },
      body: {
        en: `<p>The <code>collections</code> module gives you structures you'd otherwise write by hand. Counting, grouping and queues appear in most interview problems, so read each block here as an answer to "I need to...":</p>
<pre>from collections import Counter, defaultdict, deque, OrderedDict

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
<p><strong>Counter</strong> counts, and gives 0 for a missing key instead of an error. <strong>defaultdict</strong> creates the empty list the first time you touch a key, which is how you build a graph in three lines. <strong>deque</strong> is the queue for the BFS from the opening: it removes from the front in O(1), where a list has to move all the other items.</p>
<p>The fourth, <strong>OrderedDict</strong>, is there for one famous question. An LRU cache throws out the item that wasn't used for the longest time, so it must move a key to the end and remove the first key, both fast. <code>move_to_end(key)</code> and <code>popitem(last=False)</code> do exactly that, in O(1):</p>
<pre>class LRU:
    def __init__(self, cap): self.cap, self.d = cap, OrderedDict()
    def get(self, k):
        if k not in self.d: return -1
        self.d.move_to_end(k); return self.d[k]
    def put(self, k, v):
        self.d[k] = v; self.d.move_to_end(k)
        if len(self.d) &gt; self.cap: self.d.popitem(last=False)</pre>
<p>A regular <code>dict</code> also keeps insertion order (3.7+), but it has no O(1) move to the end. If the interviewer says "no OrderedDict", the answer is a dict plus a doubly linked list. Practise it on <a href="#/interview/code/lru-cache">LRU Cache</a>.</p>
<blockquote>💡 Real world: these aren't toys. <code>deque(maxlen=N)</code> is a ring buffer for "last N latencies", <code>Counter</code> is how you count status codes in a log file, and an LRU dict is what sits inside every cache. <a href="#/lesson/infra-data-structures">The data structures inside real infrastructure</a> maps each one to the systems that use it.</blockquote>
<p>These containers find things by key or by position. What if you always need the smallest one?</p>`,
        he: `<p>המודול <code>collections</code> נותן לך מבנים שאחרת היית כותב ביד. ספירה, קיבוץ ותורים מופיעים ברוב הבעיות בראיונות, אז קרא כל בלוק כאן כתשובה ל"אני צריך...":</p>
<pre>from collections import Counter, defaultdict, deque, OrderedDict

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
<p><strong>Counter</strong> סופר, ומחזיר 0 על מפתח חסר במקום שגיאה. <strong>defaultdict</strong> יוצר את ה-list הריק בפעם הראשונה שאתה נוגע במפתח, וכך בונים גרף בשלוש שורות. <strong>deque</strong> הוא התור בשביל ה-BFS מהפתיחה: הוא מוציא מההתחלה ב-O(1), בזמן ש-list צריך להזיז את כל שאר הפריטים.</p>
<p>הרביעי, <strong>OrderedDict</strong>, נמצא שם בשביל שאלה מפורסמת אחת. LRU cache זורק את הפריט שלא השתמשו בו הכי הרבה זמן, ולכן הוא חייב להעביר מפתח לסוף ולהוציא את המפתח הראשון, ושניהם מהר. <code>move_to_end(key)</code> ו-<code>popitem(last=False)</code> עושים בדיוק את זה, ב-O(1):</p>
<pre>class LRU:
    def __init__(self, cap): self.cap, self.d = cap, OrderedDict()
    def get(self, k):
        if k not in self.d: return -1
        self.d.move_to_end(k); return self.d[k]
    def put(self, k, v):
        self.d[k] = v; self.d.move_to_end(k)
        if len(self.d) &gt; self.cap: self.d.popitem(last=False)</pre>
<p>גם <code>dict</code> רגיל שומר על סדר ההכנסה (מגרסה 3.7), אבל אין לו העברה לסוף ב-O(1). אם אומרים לך "בלי OrderedDict", התשובה היא dict ועוד רשימה מקושרת דו-כיוונית. אפשר לתרגל את זה בשאלה <a href="#/interview/code/lru-cache">LRU Cache</a>.</p>
<blockquote>💡 מהשטח: אלה לא צעצועים. <code>deque(maxlen=N)</code> הוא ring buffer ל-"N ה-latencies האחרונים", <code>Counter</code> זה איך סופרים status codes בקובץ לוג, ו-dict של LRU הוא מה שיושב בתוך כל cache. ב-<a href="#/lesson/infra-data-structures">מבני הנתונים בתוך תשתיות אמיתיות</a> יש מיפוי של כל אחד מהם למערכות שמשתמשות בו.</blockquote>
<p>המבנים האלה מוצאים דברים לפי מפתח או לפי מיקום. מה אם אתה צריך תמיד את הקטן ביותר?</p>`
      }
    },
    {
      h: { en: "The smallest, the nearest and the sorted", he: "הקטן ביותר, הקרוב ביותר והממוין" },
      body: {
        en: `<p><strong>heapq is a min-heap on a plain list</strong>, and nothing more than that. <code>h[0]</code> is always the smallest item, and push and pop cost O(log n). Two things need care. For a max-heap you push negated numbers. And when you push tuples, add a counter in the middle, or two equal priorities will make Python compare the tasks themselves (<code>TypeError: '&lt;' not supported between instances of 'dict' and 'dict'</code>):</p>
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
<p>The last function is the core of <a href="#/interview/code/top-k-frequent-ips">Top K Frequent IPs</a>. When you solve it, say out loud why a heap of size k, O(n log k), beats sorting everything, O(n log n), when k is small, and when bucket sort, O(n), beats both.</p>
<p><strong>bisect</strong> is binary search on a list that's already sorted. <code>bisect_left(a, x)</code> gives the first index with a value ≥ x, and <code>bisect_right</code> the first index with a value &gt; x. The difference between them answers questions about ranges:</p>
<pre>from bisect import bisect_left, bisect_right
count_in_range = bisect_right(a, hi) - bisect_left(a, lo)    # how many in [lo, hi]
i = bisect_left(times, ts)                                   # first event at or after ts</pre>
<p>Finding the place is fast. Inserting there with <code>insort</code> is still O(n), because the rest of the list has to move. Since 3.10 these functions also take <code>key=</code>.</p>
<p><strong>Sorting</strong> in Python is Timsort: O(n log n), and <strong>stable</strong>, which means that equal items keep their order. To sort by several keys, return a tuple. To mix directions, negate the numeric key, or sort twice with the secondary key first and let stability do the rest:</p>
<pre>people.sort(key=lambda p: (-p.age, p.name))          # age desc, then name asc
logs.sort(key=lambda r: r.ts); logs.sort(key=lambda r: r.level)   # stable two-pass
sorted(words, key=str.lower)                          # never cmp=; use functools.cmp_to_key if you must</pre>
<p>The next group helps when the problem is about sequences, or about solving the same subproblem again and again.</p>`,
        he: `<p><strong>heapq הוא min-heap על list רגיל</strong>, ולא יותר מזה. <code>h[0]</code> הוא תמיד הפריט הקטן ביותר, ו-push ו-pop עולים O(log n). שני דברים דורשים תשומת לב. ל-max-heap דוחפים מספרים בסימן הפוך. וכשדוחפים tuples מוסיפים מונה באמצע, אחרת שתי עדיפויות שוות יגרמו ל-Python להשוות את ה-tasks עצמם (<code>TypeError: '&lt;' not supported between instances of 'dict' and 'dict'</code>):</p>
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
<p>הפונקציה האחרונה היא הליבה של השאלה <a href="#/interview/code/top-k-frequent-ips">Top K Frequent IPs</a>. כשאתה פותר אותה, הגד בקול למה heap בגודל k, שעולה O(n log k), עדיף על מיון של הכל, שעולה O(n log n), כש-k קטן, ומתי bucket sort, שעולה O(n), מנצח את שניהם.</p>
<p><strong>bisect</strong> הוא חיפוש בינארי על list שכבר ממוין. <code>bisect_left(a, x)</code> נותן את האינדקס הראשון שהערך בו ≥ x, ו-<code>bisect_right</code> את הראשון שהערך בו &gt; x. ההפרש ביניהם עונה על שאלות של טווחים:</p>
<pre>from bisect import bisect_left, bisect_right
count_in_range = bisect_right(a, hi) - bisect_left(a, lo)    # how many in [lo, hi]
i = bisect_left(times, ts)                                   # first event at or after ts</pre>
<p>למצוא את המקום זה מהיר. להכניס לשם עם <code>insort</code> זה עדיין O(n), כי שאר ה-list צריך לזוז. מגרסה 3.10 הפונקציות האלה מקבלות גם <code>key=</code>.</p>
<p><strong>המיון</strong> ב-Python הוא Timsort: הוא עולה O(n log n), והוא <strong>יציב</strong>, כלומר פריטים שווים שומרים על הסדר שלהם. כדי למיין לפי כמה מפתחות, החזר tuple. כדי לערבב כיוונים, הפוך את הסימן של המפתח המספרי, או מיין פעמיים, קודם לפי המפתח המשני, ותן ליציבות לעשות את השאר:</p>
<pre>people.sort(key=lambda p: (-p.age, p.name))          # age desc, then name asc
logs.sort(key=lambda r: r.ts); logs.sort(key=lambda r: r.level)   # stable two-pass
sorted(words, key=str.lower)                          # never cmp=; use functools.cmp_to_key if you must</pre>
<p>הקבוצה הבאה עוזרת כשהבעיה עוסקת ברצפים, או בפתרון של אותה תת-בעיה שוב ושוב.</p>`
      }
    },
    {
      h: { en: "Sequences, memoization and the wall at 1,000", he: "רצפים, memoization והקיר ב-1,000" },
      body: {
        en: `<p><code>itertools</code> saves you nested loops and index mistakes. The one to remember is <code>groupby</code>, because it surprises people: it groups only <em>consecutive</em> equal items, so you usually sort first:</p>
<pre>from itertools import groupby, accumulate, combinations, permutations, product, pairwise, chain

# groupby groups CONSECUTIVE equal keys: sort first or you get split groups
for k, grp in groupby(sorted(words, key=len), key=len): print(k, list(grp))
"".join(f"{ch}{len(list(g))}" for ch, g in groupby("aaabbc"))   # 'a3b2c1' run-length

prefix = [0, *accumulate(nums)]          # prefix sums: sum(nums[i:j]) == prefix[j] - prefix[i]
list(combinations([1,2,3], 2))           # [(1,2),(1,3),(2,3)]   n choose k
list(permutations("abc"))                # 6 orderings
list(product([0,1], repeat=3))           # all 8 bit patterns
list(pairwise([1,4,9]))                  # [(1,4),(4,9)]   3.10+
list(chain.from_iterable(matrix))        # flatten one level</pre>
<p>The run-length line uses that behaviour on purpose. The <code>prefix</code> line is worth knowing by heart: after one O(n) pass, the sum of any range is a single subtraction.</p>
<p>For dynamic programming, <code>functools.cache</code> turns a slow recursion into a fast one with a single decorator. Watch the two calls at the end:</p>
<pre>from functools import cache              # 3.9+, = lru_cache(maxsize=None)
@cache
def ways(n):                             # climbing stairs
    return 1 if n &lt;= 1 else ways(n-1) + ways(n-2)
ways(500)       # fine
ways(5000)      # RecursionError: maximum recursion depth exceeded</pre>
<p>Without the cache, <code>ways(500)</code> would never finish. With it, each value is computed once. But <code>ways(5000)</code> hits another limit: CPython allows <strong>1000</strong> nested frames by default (<code>sys.getrecursionlimit()</code>).</p>
<p>The quick fix is <code>sys.setrecursionlimit(10**6)</code>. It's a risk, because deep recursion can overflow the C stack and crash the interpreter with no Python error, and 3.12+ changed how recursion at the C level is counted. The safe fix is to build the DP from the bottom up, or to replace the recursion of a DFS with your own stack:</p>
<pre>def dfs_iterative(graph, start):         # no recursion limit; on a tree, same order as recursive preorder
    seen, stack = {start}, [start]
    while stack:
        node = stack.pop()
        for nxt in reversed(graph[node]):
            if nxt not in seen:
                seen.add(nxt); stack.append(nxt)
    return seen</pre>
<p>One more note about <code>@cache</code>: it keeps every result forever. On a method it also keeps <code>self</code>, and between test cases you should call <code>ways.cache_clear()</code>.</p>
<p>You've seen O(1), O(log n) and O(n) many times by now. An interviewer will ask you for them, so let's collect them.</p>`,
        he: `<p><code>itertools</code> חוסך לולאות מקוננות וטעויות באינדקסים. את <code>groupby</code> חשוב לזכור, כי הוא מפתיע אנשים: הוא מקבץ רק פריטים שווים <em>רצופים</em>, ולכן בדרך כלל ממיינים קודם:</p>
<pre>from itertools import groupby, accumulate, combinations, permutations, product, pairwise, chain

# groupby groups CONSECUTIVE equal keys: sort first or you get split groups
for k, grp in groupby(sorted(words, key=len), key=len): print(k, list(grp))
"".join(f"{ch}{len(list(g))}" for ch, g in groupby("aaabbc"))   # 'a3b2c1' run-length

prefix = [0, *accumulate(nums)]          # prefix sums: sum(nums[i:j]) == prefix[j] - prefix[i]
list(combinations([1,2,3], 2))           # [(1,2),(1,3),(2,3)]   n choose k
list(permutations("abc"))                # 6 orderings
list(product([0,1], repeat=3))           # all 8 bit patterns
list(pairwise([1,4,9]))                  # [(1,4),(4,9)]   3.10+
list(chain.from_iterable(matrix))        # flatten one level</pre>
<p>השורה של run-length משתמשת בהתנהגות הזאת בכוונה. את השורה של <code>prefix</code> שווה לזכור בעל פה: אחרי מעבר אחד של O(n), הסכום של כל טווח הוא פעולת חיסור אחת.</p>
<p>בתכנון דינמי, <code>functools.cache</code> הופך רקורסיה איטית למהירה עם decorator אחד. שים לב לשתי הקריאות שבסוף:</p>
<pre>from functools import cache              # 3.9+, = lru_cache(maxsize=None)
@cache
def ways(n):                             # climbing stairs
    return 1 if n &lt;= 1 else ways(n-1) + ways(n-2)
ways(500)       # fine
ways(5000)      # RecursionError: maximum recursion depth exceeded</pre>
<p>בלי ה-cache, <code>ways(500)</code> לא היה נגמר אף פעם. איתו, כל ערך מחושב פעם אחת. אבל <code>ways(5000)</code> נתקל במגבלה אחרת: CPython מרשה כברירת מחדל <strong>1000</strong> frames מקוננים (<code>sys.getrecursionlimit()</code>).</p>
<p>התיקון המהיר הוא <code>sys.setrecursionlimit(10**6)</code>. יש בו סיכון, כי רקורסיה עמוקה יכולה לגלוש מה-stack של C ולהפיל את ה-interpreter בלי שום שגיאה של Python, ומגרסה 3.12 השתנה האופן שבו סופרים רקורסיה ברמת C. התיקון הבטוח הוא לבנות את ה-DP מלמטה למעלה, או להחליף את הרקורסיה של DFS ב-stack משלך:</p>
<pre>def dfs_iterative(graph, start):         # no recursion limit; on a tree, same order as recursive preorder
    seen, stack = {start}, [start]
    while stack:
        node = stack.pop()
        for nxt in reversed(graph[node]):
            if nxt not in seen:
                seen.add(nxt); stack.append(nxt)
    return seen</pre>
<p>עוד הערה על <code>@cache</code>: הוא שומר כל תוצאה לנצח. על מתודה הוא שומר גם את <code>self</code>, ובין מקרי בדיקה כדאי לקרוא ל-<code>ways.cache_clear()</code>.</p>
<p>ראית כבר הרבה פעמים O(1), O(log n) וגם O(n). בראיון ישאלו אותך עליהם, אז נאסוף אותם.</p>`
      }
    },
    {
      h: { en: "What each operation costs, and how numbers behave", he: "כמה עולה כל פעולה, ואיך מספרים מתנהגים" },
      body: {
        en: `<p>The bold rows are the ones that turn a correct solution into a slow one. Each looks like a single step in the code, and hides a loop inside:</p>
<table>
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
<p>The first bold row is the bug from the opening. A BFS visits n nodes, and if each <code>pop(0)</code> moves up to n items, an O(n) algorithm becomes O(n²).</p>
<p>Numbers in Python also behave a little differently from Java or C++. Before you read the comments, try to guess the results of the second and third lines:</p>
<pre>2**100                  # ints are unbounded: no overflow (mention it when Java/C++ would overflow)
-7 // 2   # -4          # floor division rounds toward -infinity, not toward zero
-7 % 3    #  2          # result has the sign of the divisor
int(-7 / 2)  # -3       # truncation toward zero, like C
float("inf"), -math.inf # sentinels for min/max; math.isclose(a, b) for float equality
0.1 + 0.2 == 0.3        # False
mid = (lo + hi) // 2    # fine in Python; in Java say lo + (hi - lo) / 2</pre>
<p>Integers never overflow, which is one worry less, and worth saying aloud because it isn't true in other languages. Division is the trap: <code>//</code> rounds down, toward minus infinity, and not toward zero. So <code>-7 // 2</code> is -4.</p>
<p>A few more tools are good to have nearby. For math there are <code>divmod(a, b)</code>, <code>pow(b, e, mod)</code> (a fast modular power), <code>math.gcd</code> and <code>math.comb</code>. For text there are <code>ord('a')</code>/<code>chr</code> and <code>str.isalnum</code>. For loops there are <code>enumerate(seq, start=1)</code> and <code>zip(a, b, strict=True)</code> (3.10+).</p>
<p>And build a grid with <code>[[0]*m for _ in range(n)]</code>. The shorter <code>[[0]*m]*n</code> repeats <em>one</em> row n times, so writing to a cell changes a whole column.</p>
<p>Now you have the parts. The last step is to have the common solutions ready, and to let the other person follow you.</p>`,
        he: `<p>השורות המודגשות הן אלה שהופכות פתרון נכון לפתרון איטי. כל אחת נראית בקוד כמו צעד אחד, ומסתירה בפנים לולאה:</p>
<table>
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
<p>השורה המודגשת הראשונה היא הבאג מהפתיחה. BFS מבקר ב-n צמתים, ואם כל <code>pop(0)</code> מזיז עד n פריטים, אלגוריתם של O(n) הופך ל-O(n²).</p>
<p>גם מספרים ב-Python מתנהגים קצת אחרת מאשר ב-Java או ב-C++. לפני שאתה קורא את ההערות, נסה לנחש את התוצאות של השורה השנייה והשלישית:</p>
<pre>2**100                  # ints are unbounded: no overflow (mention it when Java/C++ would overflow)
-7 // 2   # -4          # floor division rounds toward -infinity, not toward zero
-7 % 3    #  2          # result has the sign of the divisor
int(-7 / 2)  # -3       # truncation toward zero, like C
float("inf"), -math.inf # sentinels for min/max; math.isclose(a, b) for float equality
0.1 + 0.2 == 0.3        # False
mid = (lo + hi) // 2    # fine in Python; in Java say lo + (hi - lo) / 2</pre>
<p>מספרים שלמים אף פעם לא עוברים overflow. זו דאגה אחת פחות, ושווה להגיד אותה בקול כי בשפות אחרות זה לא נכון. המלכודת היא חילוק: <code>//</code> מעגל למטה, לכיוון מינוס אינסוף, ולא לכיוון אפס. לכן התוצאה של <code>-7 // 2</code> היא <code>-4</code>.</p>
<p>עוד כמה כלים שטוב שיהיו קרובים. למתמטיקה יש <code>divmod(a, b)</code>, <code>pow(b, e, mod)</code> (חזקה מודולרית מהירה), <code>math.gcd</code> ו-<code>math.comb</code>. לטקסט יש <code>ord('a')</code>/<code>chr</code> ו-<code>str.isalnum</code>. ללולאות יש <code>enumerate(seq, start=1)</code> ו-<code>zip(a, b, strict=True)</code> (מגרסה 3.10).</p>
<p>ו-grid בונים עם <code>[[0]*m for _ in range(n)]</code>. הצורה הקצרה <code>[[0]*m]*n</code> חוזרת על שורה <em>אחת</em> n פעמים, ולכן כתיבה לתא אחד משנה עמודה שלמה.</p>
<p>עכשיו יש לך את החלקים. הצעד האחרון הוא להחזיק את הפתרונות הנפוצים מוכנים, ולתת למי שמולך לעקוב אחריך.</p>`
      }
    },
    {
      h: { en: "Four templates, and how to talk while you type", he: "ארבע תבניות, ואיך לדבר תוך כדי הקלדה" },
      body: {
        en: `<p>These four come back in different clothes: the shortest path on a grid, "are these two connected?", a pair in a sorted array, and the longest part of a string that follows a rule. Don't learn them letter by letter. In each one, find the line that keeps it fast:</p>
<pre># BFS shortest path on a grid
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
<p>In the BFS it's the <code>deque</code>, together with marking a cell when it enters the queue and not when it leaves. In union-find it's the path halving, which keeps the trees flat. With two pointers, each step rules out one element for good. In the sliding window, <code>left</code> only moves forward, so the inner <code>while</code> adds up to n steps in total, not n steps each time.</p>
<p><strong>Talk while you code.</strong> Interviewers score this as much as the solution, because they can't grade thoughts they didn't hear. An order that works:</p>
<ol>
<li><strong>Repeat the problem and ask.</strong> How large is the input, what values, are there duplicates, can it be empty, is it sorted? "n up to 10⁵ means O(n²) is out."</li>
<li><strong>Say the simple solution and its cost</strong> before you improve it. It shows that you understood, and it's your fallback.</li>
<li><strong>Name the tool and the reason.</strong> "I'll use a deque because I pop from the left; with a list that would be O(n)."</li>
<li><strong>Write readable code</strong>, with real names and small helpers, and no clever one-liner that you can't explain.</li>
<li><strong>Test out loud.</strong> Walk through a tiny example, and then the edges: empty, one element, all equal, negatives. If there's time, write 2-3 asserts (the habits are in <a href="#/lesson/pr-unit-testing-craft">unit testing craft</a>).</li>
<li><strong>Finish with the complexity</strong>, time and memory, and one thing you'd improve.</li>
</ol>
<p>Back in minute 25, all of this is one sentence: "The algorithm is fine, but <code>pop(0)</code> on a list is O(n), so I'm switching to a deque." It fixes the program and shows that you know what your code costs. To understand why the costs are what they are, read <a href="#/lesson/py-data-model">the Python data model</a>. To meet the same structures inside databases and load balancers, continue to <a href="#/lesson/infra-data-structures">data structures in real infrastructure</a>.</p>`,
        he: `<p>ארבע התבניות האלה חוזרות בתחפושות שונות: המסלול הקצר ביותר ב-grid, "האם השניים האלה מחוברים?", זוג במערך ממוין, והחלק הארוך ביותר במחרוזת שמקיים כלל. אל תשנן אותן אות אחר אות. בכל אחת, מצא את השורה ששומרת עליה מהירה:</p>
<pre># BFS shortest path on a grid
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
<p>ב-BFS זה ה-<code>deque</code>, יחד עם סימון של תא כשהוא נכנס לתור ולא כשהוא יוצא. ב-union-find זה ה-path halving, ששומר על העצים שטוחים. בשני מצביעים, כל צעד פוסל איבר אחד לתמיד. ב-sliding window, המצביע <code>left</code> זז רק קדימה, ולכן ה-<code>while</code> הפנימי עושה בסך הכל n צעדים, ולא n צעדים בכל פעם.</p>
<p><strong>דבר תוך כדי כתיבת הקוד.</strong> בראיונות נותנים לזה ציון לא פחות מאשר לפתרון, כי אי אפשר להעריך מחשבות שלא נשמעו. סדר שעובד:</p>
<ol>
<li><strong>חזור על הבעיה ושאל.</strong> מה גודל הקלט, אילו ערכים, יש כפילויות, הוא יכול להיות ריק, הוא ממוין? "n עד 10⁵ אומר ש-O(n²) לא בא בחשבון."</li>
<li><strong>הגד את הפתרון הפשוט ואת העלות שלו</strong> לפני שאתה משפר. זה מראה שהבנת, וזה פתרון הגיבוי שלך.</li>
<li><strong>קרא לכלי בשם והסבר למה.</strong> "אני משתמש ב-deque כי אני מוציא משמאל; ב-list זה היה O(n)."</li>
<li><strong>כתוב קוד קריא</strong>, עם שמות אמיתיים ופונקציות עזר קטנות, ובלי one-liner מתוחכם שאתה לא יכול להסביר.</li>
<li><strong>בדוק בקול.</strong> עבור על דוגמה קטנה, ואז על הקצוות: ריק, איבר אחד, כולם שווים, שליליים. אם יש זמן, כתוב 2-3 asserts (ההרגלים נמצאים בשיעור על <a href="#/lesson/pr-unit-testing-craft">אומנות ה-unit testing</a>).</li>
<li><strong>סיים עם הסיבוכיות</strong>, זמן וזיכרון, ועם דבר אחד שהיית משפר.</li>
</ol>
<p>בחזרה לדקה ה-25, כל זה הוא משפט אחד: "האלגוריתם בסדר, אבל <code>pop(0)</code> על list הוא O(n), אז אני עובר ל-deque." הוא מתקן את התוכנית ומראה שאתה יודע כמה הקוד שלך עולה. כדי להבין למה העלויות הן כאלה, קרא את השיעור על <a href="#/lesson/py-data-model">ה-data model של Python</a>. כדי לפגוש את אותם מבנים בתוך מסדי נתונים ו-load balancers, המשך לשיעור על <a href="#/lesson/infra-data-structures">מבני נתונים בתשתיות אמיתיות</a>.</p>`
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
      a: { en: "CPython's recursion limit is 1000 frames, so a path deeper than that raises RecursionError. Raising it with sys.setrecursionlimit can work but risks overflowing the C stack and crashing the interpreter without a Python traceback. The robust fix is an explicit stack: push the start node, pop, push unvisited neighbors (reversed to visit a tree in the same order as the recursive version). Same O(V+E) time, the stack lives on the heap.", he: "מגבלת הרקורסיה של CPython היא 1000 frames, אז מסלול עמוק יותר זורק RecursionError. העלאה עם sys.setrecursionlimit יכולה לעבוד, אבל מסכנת גלישה של ה-stack של C וקריסה של ה-interpreter בלי traceback של Python. התיקון החסין הוא stack מפורש: דוחפים את צומת ההתחלה, מוציאים, ודוחפים שכנים שלא בוקרו (בסדר הפוך אם צריך לעבור על עץ באותו סדר כמו בגרסה הרקורסיבית). אותו זמן O(V+E), וה-stack יושב על ה-heap." } }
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
