/* Principal Engineer Playbook — runtime internals: concurrency, event loop, async/await, garbage collection */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "pr-concurrency-parallelism",
  track: "principal",
  order: 40,
  icon: "🧑‍🍳",
  level: 3,
  minutes: 16,
  title: { en: "Concurrency vs Parallelism vs Multiprocessing (and Async)", he: "Concurrency מול Parallelism מול Multiprocessing (וגם Async)" },
  tldr: {
    en: "Concurrency is dealing with many things at once (structure); parallelism is doing many things at once (execution); multiprocessing is many isolated processes — and distribution is many machines. Pick by workload: IO-bound → async/threads, CPU-bound → processes/cores.",
    he: "Concurrency זה להתמודד עם הרבה דברים בבת אחת (מבנה); parallelism זה לבצע הרבה דברים בבת אחת (ביצוע); multiprocessing זה הרבה processes מבודדים — ו-distribution זה הרבה מכונות. בוחרים לפי ה-workload: IO-bound ← async/threads, CPU-bound ← processes/ליבות."
  },
  intro: {
    en: `<p>A service is slow, and the team has three suggestions. One person wants to add threads, another wants more pods, and the third says "let's make it async". Someone tries the first, doubles the thread pool, and nothing changes. Someone tries the second, and the database starts refusing connections.</p>
<p>Each of those suggestions can be right, for a different problem. To choose you need to know what your program is really doing with its time, and what a thread, a process and an async task each cost. In this lesson we sort out the words, compare the prices, look at the bugs that appear when memory is shared, and end with two formulas: one for the size of a pool, and one for the point where adding hardware stops helping.</p>`,
    he: `<p>שירות איטי, ולצוות יש שלוש הצעות. אחד רוצה להוסיף threads, אחר רוצה עוד pods, והשלישי אומר "בואו נעבור ל-async". מישהו מנסה את ההצעה הראשונה, מכפיל את ה-thread pool, ושום דבר לא משתנה. מישהו מנסה את השנייה, וה-database מתחיל לסרב ל-connections.</p>
<p>כל אחת מההצעות יכולה להיות נכונה, לבעיה אחרת. כדי לבחור צריך לדעת מה התוכנית שלך באמת עושה עם הזמן שלה, וכמה עולים thread, process ומשימת async. בשיעור הזה נעשה סדר במילים, נשווה מחירים, נראה את הבאגים שמופיעים כשחולקים זיכרון, ונסיים בשתי נוסחאות: אחת לגודל של pool, ואחת לנקודה שבה תוספת חומרה מפסיקה לעזור.</p>`
  },
  analogy: {
    en: "One chef with four pots, stirring one while another boils — that's concurrency (one pair of hands, many tasks in progress). Four chefs in one kitchen sharing the same fridge and knives — that's multithreaded parallelism (fast, but they bump into each other and fight over the one sharp knife: race conditions and locks). Four separate kitchens, each with its own fridge, passing plates through a window — that's multiprocessing (isolated, safer, but talking costs more). A franchise of kitchens in different cities — that's distributed parallelism. Async is the chef who never stands staring at the oven: he sets a timer and goes chopping until it rings.",
    he: "שף אחד עם ארבעה סירים, מערבב אחד בזמן שהשני רותח — זה concurrency (זוג ידיים אחד, הרבה משימות בתהליך). ארבעה שפים במטבח אחד שחולקים את אותו מקרר וסכינים — זה parallelism עם threads (מהיר, אבל הם נתקלים אחד בשני ונלחמים על הסכין החדה היחידה: race conditions ו-locks). ארבעה מטבחים נפרדים, לכל אחד מקרר משלו, ומעבירים צלחות דרך אשנב — זה multiprocessing (מבודד, בטוח יותר, אבל התקשורת יקרה יותר). רשת מסעדות בערים שונות — זה parallelism מבוזר. Async זה השף שאף פעם לא עומד ובוהה בתנור: הוא שם טיימר והולך לחתוך ירקות עד שזה מצלצל."
  },
  sections: [
    {
      h: { en: "Five words that people mix up", he: "חמש מילים שכולם מבלבלים" },
      body: {
        en: `<p>Start with the two that matter most. <strong>Concurrency</strong> means that many tasks are in progress. <strong>Parallelism</strong> means that many tasks are running at the very same instant. One cook with four pots is concurrent, and four cooks are parallel. The other words in the table build on these two, so pay attention to the third column:</p>
<table>
<tr><th>Term</th><th>Meaning</th><th>Needs multiple cores?</th><th>Example</th></tr>
<tr><td><strong>Concurrency</strong></td><td>Many tasks <em>in progress</em>, interleaved. A property of program structure.</td><td>No</td><td>Node.js serving 10k sockets on one thread</td></tr>
<tr><td><strong>Parallelism</strong></td><td>Many tasks <em>executing at the same instant</em>.</td><td>Yes</td><td>8 threads compressing 8 files on 8 cores</td></tr>
<tr><td><strong>Multiprocessing</strong></td><td>Many OS processes, each with its own memory, running together.</td><td>To be parallel, yes</td><td>gunicorn with 9 workers, Chrome tab-per-process, Postgres backend-per-connection</td></tr>
<tr><td><strong>Distributed</strong></td><td>Many machines, communicating over the network.</td><td>Many machines</td><td>Spark job, Kafka consumer group, MapReduce</td></tr>
<tr><td><strong>Async</strong></td><td>A <em>technique</em> for concurrency: don't block while waiting; resume when the result arrives.</td><td>No</td><td><code>await fetch()</code>, asyncio, epoll</td></tr>
</table>
<p>Rob Pike put it in one line: <em>"Concurrency is about dealing with lots of things at once. Parallelism is about doing lots of things at once."</em> You can have the first without the second, when one core switches between tasks (time slicing). You can also have the second with almost none of the first, when a single SIMD loop works on 8 lanes.</p>
<blockquote>💡 Real world: three famous databases, three models. Postgres forks a <em>process</em> per connection (~5-10 MB each), which is why 5,000 connections hurt and why PgBouncer exists. MySQL uses a <em>thread</em> per connection. Redis runs commands on one thread with an event loop.</blockquote>
<p>Why does a process per connection hurt, while Node.js holds 10k sockets without effort? It's a question of price.</p>`,
        he: `<p>נתחיל משתי המילים החשובות ביותר. <strong>Concurrency</strong> אומר שהרבה משימות נמצאות בתהליך. <strong>Parallelism</strong> אומר שהרבה משימות רצות באותו רגע ממש. טבח אחד עם ארבעה סירים הוא concurrency, וארבעה טבחים הם parallelism. שאר המילים בטבלה בנויות על שתי אלה, אז שים לב לעמודה השלישית:</p>
<table>
<tr><th>מונח</th><th>משמעות</th><th>צריך כמה ליבות?</th><th>דוגמה</th></tr>
<tr><td><strong>Concurrency</strong></td><td>הרבה משימות <em>בתהליך</em>, משולבות זו בזו. תכונה של מבנה התוכנית.</td><td>לא</td><td>Node.js שמשרת 10k sockets על thread אחד</td></tr>
<tr><td><strong>Parallelism</strong></td><td>הרבה משימות <em>רצות באותו רגע ממש</em>.</td><td>כן</td><td>8 threads שמכווצים 8 קבצים על 8 ליבות</td></tr>
<tr><td><strong>Multiprocessing</strong></td><td>הרבה processes של מערכת ההפעלה, לכל אחד זיכרון משלו, רצים יחד.</td><td>כדי להיות מקבילי, כן</td><td>gunicorn עם 9 workers, Chrome עם process לכל טאב, Postgres עם backend לכל connection</td></tr>
<tr><td><strong>Distributed</strong></td><td>הרבה מכונות שמדברות ברשת.</td><td>הרבה מכונות</td><td>Spark job, Kafka consumer group, MapReduce</td></tr>
<tr><td><strong>Async</strong></td><td><em>טכניקה</em> ל-concurrency: לא חוסמים בזמן המתנה; ממשיכים כשהתוצאה מגיעה.</td><td>לא</td><td><code>await fetch()</code>, asyncio, epoll</td></tr>
</table>
<p>Rob Pike אמר את זה במשפט אחד: <em>"Concurrency is about dealing with lots of things at once. Parallelism is about doing lots of things at once."</em> אפשר לקבל את הראשון בלי השני, כשליבה אחת עוברת בין משימות (time slicing). אפשר גם לקבל את השני כמעט בלי הראשון, כשלולאת SIMD אחת עובדת על 8 lanes.</p>
<blockquote>💡 מהשטח: שלושה databases מפורסמים, שלושה מודלים. Postgres עושה fork ל-<em>process</em> לכל connection (בערך 5-10 MB כל אחד), ולכן 5,000 connections כואבים, ולכן קיים PgBouncer. MySQL משתמש ב-<em>thread</em> לכל connection. Redis מריץ פקודות על thread אחד עם event loop.</blockquote>
<p>למה process לכל connection כואב, ו-Node.js מחזיק 10k sockets בלי מאמץ? זאת שאלה של מחיר.</p>`
      }
    },
    {
      h: { en: "What each one costs: processes, threads, goroutines, coroutines", he: "כמה עולה כל אחד: processes, threads, goroutines, coroutines" },
      body: {
        en: `<p>Every unit of work pays twice: in memory, for as long as it exists, and in time, whenever the CPU switches to it. The table goes from the heaviest to the lightest. Look at the last column and see how it follows from the memory column:</p>
<table>
<tr><th>Unit</th><th>Memory</th><th>Created by</th><th>Shares memory?</th><th>Switch cost</th><th>How many fit on 1 box</th></tr>
<tr><td>Process</td><td>MBs (own address space, page tables)</td><td>OS (<code>fork</code>)</td><td>No (IPC: pipes, sockets, shm)</td><td>~1-5 µs + TLB flush</td><td>hundreds–low thousands</td></tr>
<tr><td>OS thread</td><td>~1 MB stack reserved (Linux default 8 MB virtual), ~10 KB+ real</td><td>OS (<code>pthread_create</code>)</td><td>Yes</td><td>~1-2 µs (kernel)</td><td>thousands–~10k</td></tr>
<tr><td>Goroutine / Java virtual thread</td><td>~2-8 KB growable stack</td><td>Language runtime (M:N scheduler)</td><td>Yes</td><td>~100-200 ns (user space)</td><td>millions</td></tr>
<tr><td>Coroutine / async task (JS Promise, asyncio Task, C# Task)</td><td>~hundreds of bytes–1 KB (heap state machine)</td><td>Runtime / compiler</td><td>Yes (usually one thread)</td><td>~tens of ns</td><td>millions</td></tr>
</table>
<p>There is another difference that the table doesn't show: who decides when to switch. With <strong>preemptive</strong> scheduling (OS threads, and goroutines since Go 1.14) the scheduler can stop you at any moment. That's fair to everyone, but another thread can run between any two of your lines. With <strong>cooperative</strong> scheduling (async/await, Python generators) you give up the CPU only at an <code>await</code>. There are no surprises between awaits, but one task that is hungry for CPU starves all the rest.</p>
<p>To feel the prices, here are 100,000 tasks that just sleep for a second, first in Go and then in Java:</p>
<pre>// Go: 100k goroutines ≈ 250 MB (≈2.5 KB each); 100k OS threads would not fit
for i := 0; i &lt; 100_000; i++ {
    go func(id int) { time.Sleep(time.Second) }(i)   // ~250 MB total
}
// Java 21: same idea with virtual threads
try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
    IntStream.range(0, 100_000).forEach(i -&gt; ex.submit(() -&gt; { Thread.sleep(1000); return i; }));
}</pre>
<p>In Go they take about 250 MB, and with OS threads the machine would never get there. Virtual threads, since Java 21, brought the same idea to plain Java code.</p>
<blockquote>⚠️ Production tip: context switches are not free. Run <code>vmstat 1</code> and look at the <code>cs</code> column. A box with 200k+ switches per second and high <code>sy</code> CPU usually runs far too many threads for its cores.</blockquote>
<p>Cheap tasks are tempting. Would a million of them make our slow service faster?</p>`,
        he: `<p>כל יחידת עבודה משלמת פעמיים: בזיכרון, כל עוד היא קיימת, ובזמן, בכל פעם שהמעבד עובר אליה. הטבלה הולכת מהכבד לקל. הסתכל על העמודה האחרונה, וראה איך היא נובעת מעמודת הזיכרון:</p>
<table>
<tr><th>יחידה</th><th>זיכרון</th><th>מי יוצר</th><th>חולקים זיכרון?</th><th>עלות החלפה</th><th>כמה נכנסים על מכונה אחת</th></tr>
<tr><td>Process</td><td>MBs (address space ו-page tables משלו)</td><td>מערכת ההפעלה (<code>fork</code>)</td><td>לא (IPC: pipes, sockets, shm)</td><td>~1-5 µs + TLB flush</td><td>מאות–אלפים בודדים</td></tr>
<tr><td>OS thread</td><td>~1 MB stack שמור (ב-Linux ברירת מחדל 8 MB וירטואלי), ~10 KB+ בפועל</td><td>מערכת ההפעלה (<code>pthread_create</code>)</td><td>כן</td><td>~1-2 µs (kernel)</td><td>אלפים–~10k</td></tr>
<tr><td>Goroutine / Java virtual thread</td><td>~2-8 KB stack שגדל לפי הצורך</td><td>ה-runtime של השפה (scheduler M:N)</td><td>כן</td><td>~100-200 ns (user space)</td><td>מיליונים</td></tr>
<tr><td>Coroutine / async task (JS Promise, asyncio Task, C# Task)</td><td>~מאות בתים–1 KB (state machine על ה-heap)</td><td>Runtime / קומפיילר</td><td>כן (בדרך כלל thread אחד)</td><td>~עשרות ns</td><td>מיליונים</td></tr>
</table>
<p>יש עוד הבדל שהטבלה לא מראה: מי מחליט מתי להחליף. בתזמון <strong>preemptive</strong> (OS threads, וגם goroutines מאז Go 1.14) ה-scheduler יכול לעצור אותך בכל רגע. זה הוגן כלפי כולם, אבל thread אחר יכול לרוץ בין כל שתי שורות שלך. בתזמון <strong>cooperative</strong> (async/await, generators ב-Python) אתה מוותר על המעבד רק ב-<code>await</code>. אין הפתעות בין awaits, אבל משימה אחת שרעבה ל-CPU מרעיבה את כל השאר.</p>
<p>כדי להרגיש את המחירים, הנה 100,000 משימות שרק ישנות שנייה, קודם ב-Go ואז ב-Java:</p>
<pre>// Go: 100k goroutines ≈ 250 MB (≈2.5 KB each); 100k OS threads would not fit
for i := 0; i &lt; 100_000; i++ {
    go func(id int) { time.Sleep(time.Second) }(i)   // ~250 MB total
}
// Java 21: same idea with virtual threads
try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
    IntStream.range(0, 100_000).forEach(i -&gt; ex.submit(() -&gt; { Thread.sleep(1000); return i; }));
}</pre>
<p>ב-Go הן תופסות בערך 250 MB, ועם OS threads המכונה לא הייתה מגיעה לשם. Virtual threads, מאז Java 21, הביאו את אותו רעיון לקוד Java רגיל.</p>
<blockquote>⚠️ טיפ לפרודקשן: context switches לא מגיעים בחינם. הרץ <code>vmstat 1</code> והסתכל על עמודת <code>cs</code>. מכונה עם 200k+ החלפות בשנייה והרבה CPU ב-<code>sy</code> בדרך כלל מריצה הרבה יותר מדי threads ביחס לליבות שלה.</blockquote>
<p>משימות זולות הן פיתוי. האם מיליון כאלה יהפכו את השירות האיטי שלנו למהיר?</p>`
      }
    },
    {
      h: { en: "Waiting or computing? The question that picks the model (and the Python GIL)", he: "מחכים או מחשבים? השאלה שבוחרת את המודל (וה-GIL של Python)" },
      body: {
        en: `<p>Only if it's waiting. So before any suggestion, ask: <strong>where does the time go?</strong> If a request computes for 5 ms and waits 95 ms for a DB or an HTTP call, it's <strong>IO-bound</strong>. More cores won't help it, and more <em>concurrency</em> will. If it spends 900 ms hashing images, it's <strong>CPU-bound</strong>. It needs more cores, and async adds nothing.</p>
<table>
<tr><th>Workload</th><th>Good fit</th><th>Bad fit</th></tr>
<tr><td>IO-bound (APIs, proxies, crawlers, chat)</td><td>async/event loop, goroutines, virtual threads, big thread pool</td><td>process-per-request</td></tr>
<tr><td>CPU-bound (encoding, ML inference, compression, crypto)</td><td>processes or threads ≈ number of cores, SIMD/GPU, offload to workers</td><td>a single event loop (it blocks everyone)</td></tr>
<tr><td>Mixed</td><td>async front + worker pool / queue for the heavy part</td><td>doing heavy CPU inline in the request</td></tr>
</table>
<p>The third row is the common one in practice: a light async front, and a queue or a worker pool for the heavy part.</p>
<p>Python adds a rule of its own. The <strong>GIL</strong> (Global Interpreter Lock) lets only one thread per process execute Python bytecode at any moment. Threads still help with IO, because the GIL is released while waiting on a socket, and with C extensions that release it (NumPy, hashlib on big buffers). They don't help pure Python that computes. The comments at the end of this snippet say what you would measure:</p>
<pre>import time, threading, multiprocessing as mp
def burn(n=20_000_000):
    s = 0
    for i in range(n): s += i
# 4 threads on 4 cores with the GIL:  ~same time as running 4x sequentially
# 4 processes (mp.Pool(4).map(burn, [..]*4)): ~4x faster
</pre>
<p>Four threads take turns on one lock, so they finish together after the same time as four runs in a row. Four processes have four interpreters and four GILs. That's why CPU-bound Python uses <code>multiprocessing</code> or <code>ProcessPoolExecutor</code>.</p>
<p>The rule is starting to change. Python 3.13 shipped an experimental <em>free-threaded</em> build without the GIL (<code>python3.13t</code>, PEP 703), and in 3.14 it's officially supported, though still optional.</p>
<blockquote>💡 Real world: this is why gunicorn's documentation suggests starting from <code>workers = 2 * cores + 1</code> <em>processes</em>, and why Node.js runs one process per core, with PM2 or the <code>cluster</code> module. Each process is one interpreter or one event loop, and multiprocessing provides the parallelism.</blockquote>
<p>Processes don't share memory, and that costs RAM. Threads do share it, and that costs something else.</p>`,
        he: `<p>רק אם הוא מחכה. לכן לפני כל הצעה, שאל: <strong>לאן הולך הזמן?</strong> אם בקשה מחשבת 5 ms ומחכה 95 ms ל-DB או לקריאת HTTP, היא <strong>IO-bound</strong>. עוד ליבות לא יעזרו לה, ועוד <em>concurrency</em> כן. אם היא מבלה 900 ms ב-hashing של תמונות, היא <strong>CPU-bound</strong>. היא צריכה עוד ליבות, ו-async לא מוסיף לה כלום.</p>
<table>
<tr><th>Workload</th><th>מתאים</th><th>לא מתאים</th></tr>
<tr><td>IO-bound (APIs, proxies, crawlers, צ'אט)</td><td>async/event loop, goroutines, virtual threads, thread pool גדול</td><td>process לכל בקשה</td></tr>
<tr><td>CPU-bound (encoding, ML inference, דחיסה, קריפטו)</td><td>processes או threads ≈ מספר הליבות, SIMD/GPU, offload ל-workers</td><td>event loop יחיד (הוא חוסם את כולם)</td></tr>
<tr><td>מעורב</td><td>חזית async + worker pool / תור לחלק הכבד</td><td>חישוב CPU כבד inline בתוך הבקשה</td></tr>
</table>
<p>השורה השלישית היא הנפוצה במציאות: חזית async קלה, ותור או worker pool לחלק הכבד.</p>
<p>ל-Python יש כלל משלה. ה-<strong>GIL</strong> (Global Interpreter Lock) מאפשר רק ל-thread אחד בכל process להריץ bytecode של Python בכל רגע. threads עדיין עוזרים ב-IO, כי ה-GIL משתחרר בזמן המתנה ל-socket, ובהרחבות C שמשחררות אותו (NumPy, או hashlib על buffers גדולים). הם לא עוזרים ל-Python טהור שמחשב. ההערות בסוף הקטע אומרות מה היית מודד:</p>
<pre>import time, threading, multiprocessing as mp
def burn(n=20_000_000):
    s = 0
    for i in range(n): s += i
# 4 threads on 4 cores with the GIL:  ~same time as running 4x sequentially
# 4 processes (mp.Pool(4).map(burn, [..]*4)): ~4x faster
</pre>
<p>ארבעה threads מתחלפים על lock אחד, ולכן הם מסיימים אחרי אותו זמן כמו ארבע ריצות בזו אחר זו. לארבעה processes יש ארבעה interpreters וארבעה GILs. לכן ל-Python שהוא CPU-bound משתמשים ב-<code>multiprocessing</code> או ב-<code>ProcessPoolExecutor</code>.</p>
<p>הכלל הזה מתחיל להשתנות. Python 3.13 הגיע עם build ניסיוני <em>free-threaded</em>, בלי GIL (<code>python3.13t</code>, PEP 703), ובגרסה 3.14 הוא נתמך רשמית, אבל עדיין אופציונלי.</p>
<blockquote>💡 מהשטח: בגלל זה התיעוד של gunicorn מציע להתחיל מ-<code>workers = 2 * cores + 1</code> <em>processes</em>, ובגלל זה Node.js רץ כ-process אחד לכל ליבה, עם PM2 או עם מודול ה-<code>cluster</code>. כל process הוא interpreter אחד או event loop אחד, וה-multiprocessing נותן את ה-parallelism.</blockquote>
<p>processes לא חולקים זיכרון, וזה עולה ב-RAM. threads כן חולקים אותו, וזה עולה במשהו אחר.</p>`
      }
    },
    {
      h: { en: "The price of sharing memory: races, locks, deadlocks", he: "המחיר של זיכרון משותף: races, locks, deadlocks" },
      body: {
        en: `<p>A <strong>race condition</strong> is a bug whose result depends on timing. The classic one is <code>count++</code>. It looks like one action and is really three: read, add, write. Two threads can both read 41 and both write 42, and one update is lost. Before you look at the comment, guess what two threads that count to a million each will print:</p>
<pre>// Java: lost updates
int count = 0;                      // shared
Runnable inc = () -&gt; { for (int i = 0; i &lt; 1_000_000; i++) count++; };
// run on 2 threads -&gt; prints ~1,3xx,xxx instead of 2,000,000

// Fix 1: mutex            synchronized (lock) { count++; }
// Fix 2: atomic CAS       AtomicLong c = new AtomicLong(); c.incrementAndGet();
// Fix 3: don't share      each thread counts locally, sum at the end (fastest)</pre>
<p>Hundreds of thousands of updates disappear, and the number changes from run to run. The three fixes are also three levels of cost: a lock, an atomic instruction, and not sharing at all.</p>
<p>The first two come in a few forms:</p>
<ul>
<li>A <strong>mutex</strong> lets in one holder at a time. An <strong>RWLock</strong> allows many readers or one writer. A <strong>semaphore</strong> allows up to N holders (for example 10 concurrent DB calls), and a <strong>condition variable</strong> lets you wait until something becomes true.</li>
<li><strong>Atomics</strong> are based on CAS (compare-and-swap), the CPU instruction <code>LOCK CMPXCHG</code>: "set to 42 only if it's still 41". It's the basis of lock-free counters and queues, and the same idea serves databases as optimistic concurrency: <code>UPDATE ... WHERE version = 7</code>.</li>
</ul>
<p>Locks bring a problem of their own. If one thread holds A and waits for B, and another holds B and waits for A, both wait forever. This <strong>deadlock</strong> needs all four <strong>Coffman conditions</strong>: mutual exclusion, hold-and-wait, no preemption and circular wait. Break one, and it can't happen. The easiest to break is the circle: <em>always acquire locks in the same global order</em>, for example by account ID.</p>
<p>It has three relatives. In a <strong>livelock</strong> both sides keep politely retrying. In <strong>starvation</strong> one thread never gets its turn. In <strong>priority inversion</strong> a low-priority task holds a lock that a high-priority one needs, which is what happened to Mars Pathfinder in 1997.</p>
<blockquote>⚠️ Production tip: the best lock is no lock. Prefer immutable data, a single owner thread, or message passing: Go channels and actors in Akka/Erlang follow "Don't communicate by sharing memory; share memory by communicating". And let tools find the races: <code>go test -race</code>, ThreadSanitizer, jcstress in Java.</blockquote>
<p>We know which model to choose and what to be careful of. How many threads do we need?</p>`,
        he: `<p><strong>Race condition</strong> הוא באג שהתוצאה שלו תלויה בתזמון. הדוגמה הקלאסית היא <code>count++</code>. זה נראה כמו פעולה אחת, ובעצם אלה שלוש: קריאה, חיבור, כתיבה. שני threads יכולים שניהם לקרוא 41 ושניהם לכתוב 42, ועדכון אחד הולך לאיבוד. לפני שאתה מסתכל על ההערה, נחש מה ידפיסו שני threads שכל אחד מהם סופר עד מיליון:</p>
<pre>// Java: lost updates
int count = 0;                      // shared
Runnable inc = () -&gt; { for (int i = 0; i &lt; 1_000_000; i++) count++; };
// run on 2 threads -&gt; prints ~1,3xx,xxx instead of 2,000,000

// Fix 1: mutex            synchronized (lock) { count++; }
// Fix 2: atomic CAS       AtomicLong c = new AtomicLong(); c.incrementAndGet();
// Fix 3: don't share      each thread counts locally, sum at the end (fastest)</pre>
<p>מאות אלפי עדכונים נעלמים, והמספר משתנה מריצה לריצה. שלושת התיקונים הם גם שלוש רמות של מחיר: lock, פקודה אטומית, או לא לחלוק בכלל.</p>
<p>לשניים הראשונים יש כמה צורות:</p>
<ul>
<li><strong>Mutex</strong> מכניס מחזיק אחד בכל פעם. <strong>RWLock</strong> מאפשר הרבה קוראים או כותב אחד. <strong>Semaphore</strong> מאפשר עד N מחזיקים (למשל 10 קריאות DB במקביל), ו-<strong>condition variable</strong> מאפשר לחכות עד שמשהו נהיה נכון.</li>
<li><strong>Atomics</strong> מבוססים על CAS (compare-and-swap), פקודת המעבד <code>LOCK CMPXCHG</code>: "קבע ל-42 רק אם זה עדיין 41". זה הבסיס למונים ולתורים בלי locks, ואותו רעיון משרת databases בתור optimistic concurrency: <code>UPDATE ... WHERE version = 7</code>.</li>
</ul>
<p>locks מביאים איתם בעיה משלהם. אם thread אחד מחזיק את A ומחכה ל-B, ואחר מחזיק את B ומחכה ל-A, שניהם מחכים לנצח. ה-<strong>deadlock</strong> הזה צריך את כל ארבעת <strong>תנאי Coffman</strong>: mutual exclusion, hold-and-wait, no preemption ו-circular wait. שבור אחד מהם, וזה לא יכול לקרות. הכי קל לשבור את המעגל: <em>לנעול תמיד באותו סדר גלובלי</em>, למשל לפי account ID.</p>
<p>יש לו שלושה קרובי משפחה. ב-<strong>livelock</strong> שני הצדדים ממשיכים לוותר בנימוס ולנסות שוב. ב-<strong>starvation</strong> יש thread שאף פעם לא מגיע תורו. ב-<strong>priority inversion</strong> משימה בעדיפות נמוכה מחזיקה lock שמשימה בעדיפות גבוהה צריכה, וזה מה שקרה ל-Mars Pathfinder בשנת 1997.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-lock הכי טוב הוא בלי lock. העדף נתונים immutable, thread אחד שהוא הבעלים, או העברת הודעות: channels ב-Go ו-actors ב-Akka/Erlang עובדים לפי "Don't communicate by sharing memory; share memory by communicating". ותן לכלים למצוא את ה-races: <code>go test -race</code>, ThreadSanitizer, וגם jcstress ב-Java.</blockquote>
<p>אנחנו יודעים איזה מודל לבחור וממה להיזהר. כמה threads צריך?</p>`
      }
    },
    {
      h: { en: "How many threads, and when more hardware stops helping (Amdahl)", he: "כמה threads, ומתי עוד חומרה מפסיקה לעזור (Amdahl)" },
      body: {
        en: `<p>For the size of a <strong>thread pool</strong> there is a formula from Goetz's <em>Java Concurrency in Practice</em>. Its main idea is that while one thread waits, others can use the core, so the more a request waits, the more threads you need:</p>
<pre>threads = N_cpu * U_target * (1 + wait_time / compute_time)

8 cores, target 80% CPU, request = 10 ms CPU + 90 ms waiting on DB
threads = 8 * 0.8 * (1 + 90/10) = 64

CPU-bound (wait ~ 0):  threads ≈ N_cpu (+1)</pre>
<p>With nine parts waiting for each part of computing, 8 cores can feed 64 threads. With no waiting, 8 threads are enough, and any more would only get in each other's way.</p>
<p>Don't stop there, because the threads are aimed at something. 64 threads × 20 pods = 1,280 concurrent DB queries, and a Postgres with <code>max_connections=200</code> will refuse most of them. Pool sizes are a budget of the <strong>whole system</strong>, and Little's Law ties it together: concurrency = throughput × latency.</p>
<p>The second formula tells you when to stop buying. <strong>Amdahl's Law</strong>: if a fraction <em>p</em> of the work can run in parallel, the best speedup on N cores is <code>1 / ((1 - p) + p/N)</code>. With p = 0.95, 16 cores give 9.1×, and infinite cores give only 20×. The serial 5%, such as a global lock, a single DB writer or a coordinator, sets the ceiling. <strong>Gustafson's Law</strong> is the optimistic side: with more cores we usually solve a <em>bigger</em> problem, not the same one faster.</p>
<blockquote>💡 Real world: "we doubled the pods and the throughput didn't move" is Amdahl. Look for the serial part: one hot partition in Kafka, a row lock on a counter, a single-threaded Redis busy with a slow <code>KEYS *</code>, a mutex around a shared cache.</blockquote>
<p>Now go back to the three suggestions. More threads help if the requests wait and the pool is full. More pods help if the CPU is busy and nothing serial stands behind them, and in our story the database stood there. Async helps if you have many waits and threads have become too expensive. All three start from the same measurement: is it waiting or computing?</p>
<p>The model behind "async" gets its own lesson, <a href="#/lesson/pr-event-loop">the event loop</a>. To see what happens to waiting time as a pool fills up, read <a href="#/lesson/staff-queueing-tail-latency">queueing and tail latency</a>.</p>`,
        he: `<p>לגודל של <strong>thread pool</strong> יש נוסחה מהספר <em>Java Concurrency in Practice</em> של Goetz. הרעיון המרכזי שלה הוא שבזמן ש-thread אחד מחכה, אחרים יכולים להשתמש בליבה, ולכן ככל שבקשה מחכה יותר, צריך יותר threads:</p>
<pre>threads = N_cpu * U_target * (1 + wait_time / compute_time)

8 cores, target 80% CPU, request = 10 ms CPU + 90 ms waiting on DB
threads = 8 * 0.8 * (1 + 90/10) = 64

CPU-bound (wait ~ 0):  threads ≈ N_cpu (+1)</pre>
<p>כשיש תשעה חלקי המתנה על כל חלק של חישוב, 8 ליבות יכולות להאכיל 64 threads. בלי המתנה מספיקים 8 threads, וכל תוספת רק תפריע לאחרים.</p>
<p>אל תעצור שם, כי ה-threads פונים למשהו. 64 threads × 20 pods = 1,280 שאילתות DB במקביל, ו-Postgres עם <code>max_connections=200</code> יסרב לרובן. גודלי pools הם תקציב <strong>של כל המערכת</strong>, וחוק Little קושר את הכול: concurrency = throughput × latency.</p>
<p>הנוסחה השנייה אומרת מתי להפסיק לקנות. <strong>חוק Amdahl</strong>: אם חלק <em>p</em> מהעבודה יכול לרוץ במקביל, ההאצה הטובה ביותר על N ליבות היא <code>1 / ((1 - p) + p/N)</code>. עבור <code>p = 0.95</code>, עם 16 ליבות מקבלים פי 9.1, ועם אינסוף ליבות רק פי 20. ה-5% הסדרתיים, למשל lock גלובלי, writer יחיד ל-DB או coordinator, קובעים את התקרה. <strong>חוק Gustafson</strong> הוא הצד האופטימי: עם יותר ליבות בדרך כלל פותרים בעיה <em>גדולה יותר</em>, ולא את אותה בעיה מהר יותר.</p>
<blockquote>💡 מהשטח: "הכפלנו את ה-pods וה-throughput לא זז" זה Amdahl. חפש את החלק הסדרתי: partition חם אחד ב-Kafka, row lock על counter, Redis עם thread יחיד שעסוק ב-<code>KEYS *</code> איטי, או mutex סביב cache משותף.</blockquote>
<p>עכשיו חזור לשלוש ההצעות. עוד threads עוזרים אם הבקשות מחכות וה-pool מלא. עוד pods עוזרים אם ה-CPU עסוק ושום דבר סדרתי לא עומד מאחוריהם, ובסיפור שלנו ה-database עמד שם. async עוזר אם יש הרבה המתנות ו-threads נהיו יקרים מדי. שלושתן מתחילות מאותה מדידה: מחכים או מחשבים?</p>
<p>למודל שמאחורי "async" יש שיעור משלו, <a href="#/lesson/pr-event-loop">ה-event loop</a>. כדי לראות מה קורה לזמן ההמתנה כש-pool מתמלא, קרא על <a href="#/lesson/staff-queueing-tail-latency">תורים ו-tail latency</a>.</p>`
      }
    }
  ],
  diagram: `ONE CORE — concurrency (interleaving)          4 CORES — parallelism
time ->                                         time ->
core0: [A][B][A][C][B][A][C]                    core0: [AAAAAAA]
                                                core1: [BBBBBBB]
async (1 thread, waits overlap):                core2: [CCCCCCC]
  A: [cpu]---wait DB---[cpu]                    core3: [DDDDDDD]
  B:      [cpu]---wait HTTP---[cpu]
  C:           [cpu]--wait--[cpu]               MULTIPROCESSING          DISTRIBUTED
                                                [proc1|mem1] [proc2|mem2]  [host1]--net--[host2]
                                                    \\__ pipe/socket __/        \\__ Kafka/RPC __/`,
  handsOn: [
    { cmd: "python -c \"import time,concurrent.futures as f;b=lambda n:sum(range(n));t=time.time();list(f.ThreadPoolExecutor(4).map(b,[30_000_000]*4));print('threads',round(time.time()-t,2));t=time.time();list(f.ProcessPoolExecutor(4).map(b,[30_000_000]*4));print('procs',round(time.time()-t,2))\"", what: { en: "See the GIL: 4 threads ≈ sequential for CPU work, 4 processes ≈ 4× faster (on Linux/macOS; on Windows wrap in a script with if __name__ == '__main__').", he: "לראות את ה-GIL: 4 threads ≈ סדרתי לעבודת CPU, 4 processes ≈ פי 4 מהר יותר (ב-Linux/macOS; ב-Windows לעטוף בסקריפט עם if __name__ == '__main__')." } },
    { cmd: "vmstat 1 5", what: { en: "Watch 'cs' (context switches/sec), 'r' (runnable threads vs cores) and 'us/sy' CPU split.", he: "להסתכל על 'cs' (context switches לשנייה), 'r' (threads שמחכים ל-CPU מול מספר הליבות) ועל החלוקה us/sy." } },
    { cmd: "ps -eLf | wc -l ; ps -o nlwp= -p $(pgrep -n java)", what: { en: "Count threads on the box and in one process (nlwp = number of light-weight processes = threads).", he: "לספור threads על המכונה ובתוך process אחד (nlwp = number of light-weight processes = threads)." } },
    { cmd: "go test -race ./...", what: { en: "Go's race detector: finds unsynchronized concurrent access at runtime. Run it in CI.", he: "ה-race detector של Go: מוצא גישה מקבילית לא מסונכרנת בזמן ריצה. להריץ ב-CI." } }
  ],
  mnemonic: {
    en: "One chef juggling = concurrency. Many chefs = parallelism. Many kitchens = multiprocessing. Many restaurants = distributed. A timer instead of staring = async.",
    he: "שף אחד שמלהטט = concurrency. הרבה שפים = parallelism. הרבה מטבחים = multiprocessing. הרבה מסעדות = distributed. טיימר במקום לבהות = async."
  },
  pitfalls: [
    { en: "Adding threads to a CPU-bound Python service and expecting speedup — the GIL serializes it. Use processes (or a free-threaded build, or move the hot loop to NumPy/Rust).", he: "להוסיף threads לשירות Python שהוא CPU-bound ולצפות להאצה — ה-GIL הופך אותו לסדרתי. להשתמש ב-processes (או build free-threaded, או להעביר את הלולאה החמה ל-NumPy/Rust)." },
    { en: "Sizing a pool per pod without multiplying by replicas — 30 pods × 50 connections = 1,500 connections to a DB that allows 300.", he: "לקבוע pool לכל pod בלי להכפיל במספר ה-replicas — 30 pods × 50 connections = 1,500 connections ל-DB שמאפשר 300." },
    { en: "Taking two locks in different orders in different code paths (transfer A→B locks A then B, transfer B→A locks B then A) — a deadlock waiting for traffic.", he: "לקחת שני locks בסדר שונה בנתיבי קוד שונים (העברה A←B נועלת A ואז B, והעברה B←A נועלת B ואז A) — deadlock שמחכה לטראפיק." },
    { en: "Thinking async makes CPU work faster. Async overlaps waiting; it does nothing for computation.", he: "לחשוב ש-async מאיץ עבודת CPU. Async חופף המתנות; הוא לא עושה כלום לחישוב." }
  ],
  interview: [
    { q: { en: "Explain concurrency vs parallelism, and when you'd choose threads, processes or async.", he: "תסביר concurrency מול parallelism, ומתי תבחר threads, processes או async." },
      a: { en: "Concurrency is structuring a program to handle many tasks in progress; parallelism is executing simultaneously on multiple cores. For IO-bound work (most web services) I want cheap concurrency: async/event loop, goroutines, virtual threads. For CPU-bound work I want parallelism ≈ cores: threads in Go/Java/C#, processes in Python/Node. Processes also buy isolation (a crash or leak kills one worker) at the cost of memory and IPC. And past one box, it's distributed parallelism via a queue or partitioned stream.", he: "Concurrency זה לבנות תוכנית שמטפלת בהרבה משימות בתהליך; parallelism זה ביצוע בו-זמני על כמה ליבות. לעבודה IO-bound (רוב שירותי ה-web) אני רוצה concurrency זול: async/event loop, goroutines, virtual threads. לעבודה CPU-bound אני רוצה parallelism ≈ מספר ליבות: threads ב-Go/Java/C#, processes ב-Python/Node. Processes גם קונים בידוד (קריסה או leak הורגים worker אחד) במחיר זיכרון ו-IPC. ומעבר למכונה אחת, זה parallelism מבוזר דרך תור או stream מחולק ל-partitions." } },
    { q: { en: "We doubled the cores and throughput rose only 15%. How do you reason about it?", he: "הכפלנו ליבות וה-throughput עלה רק ב-15%. איך אתה חושב על זה?" },
      a: { en: "Amdahl: there's a serial fraction. I'd profile for lock contention (mutex wait time, synchronized blocks, Go's block/mutex profile), a single-writer resource (one DB primary, one hot partition, a global counter), GC pauses, or a downstream at its limit (connection pool saturated). Then remove or shard the serial part — per-thread counters, partitioned locks, more partitions — rather than adding cores.", he: "Amdahl: יש חלק סדרתי. הייתי עושה profiling ל-lock contention (זמן המתנה ל-mutex, בלוקים synchronized, block/mutex profile ב-Go), משאב עם כותב יחיד (primary DB אחד, partition חם, counter גלובלי), עצירות GC, או downstream שהגיע לגבול (connection pool רווי). ואז מסירים או מבצעים sharding לחלק הסדרתי — counters לכל thread, locks מחולקים, יותר partitions — במקום להוסיף ליבות." } }
  ],
  quiz: [
    { q: { en: "A Python service spends 95% of each request waiting on HTTP calls. What helps most?", he: "שירות Python מבלה 95% מכל בקשה בהמתנה לקריאות HTTP. מה יעזור הכי הרבה?" },
      options: [ { en: "More CPU cores", he: "עוד ליבות CPU" }, { en: "More concurrency: asyncio or a thread pool", he: "יותר concurrency: asyncio או thread pool" }, { en: "Removing the GIL", he: "להסיר את ה-GIL" }, { en: "A faster CPU", he: "מעבד מהיר יותר" } ],
      answer: 1, explain: { en: "IO-bound: the work is waiting. Overlap the waits. The GIL is released during IO, so even threads work.", he: "IO-bound: העבודה היא המתנה. חופפים את ההמתנות. ה-GIL משתחרר בזמן IO, אז גם threads עובדים." } },
    { q: { en: "Which Coffman condition do you usually break with a global lock ordering?", he: "איזה תנאי Coffman בדרך כלל שוברים עם סדר נעילה גלובלי?" },
      options: [ { en: "Mutual exclusion", he: "Mutual exclusion" }, { en: "No preemption", he: "No preemption" }, { en: "Circular wait", he: "Circular wait" }, { en: "Hold and wait", he: "Hold and wait" } ],
      answer: 2, explain: { en: "If everyone acquires locks in the same order, no cycle can form.", he: "אם כולם נועלים באותו סדר, לא יכול להיווצר מעגל." } },
    { q: { en: "8 cores, each request = 20 ms CPU + 80 ms waiting, target 100% CPU. Thread pool size?", he: "8 ליבות, כל בקשה = 20 ms CPU + 80 ms המתנה, יעד 100% CPU. גודל ה-thread pool?" },
      options: [ { en: "8", he: "8" }, { en: "16", he: "16" }, { en: "40", he: "40" }, { en: "800", he: "800" } ],
      answer: 2, explain: { en: "8 × 1 × (1 + 80/20) = 40.", he: "8 × 1 × (1 + 80/20) = 40." } },
    { q: { en: "95% of a job is parallelizable. Max speedup with unlimited cores?", he: "95% מה-job ניתן למקבול. מה ההאצה המקסימלית עם אינסוף ליבות?" },
      options: [ { en: "95×", he: "פי 95" }, { en: "20×", he: "פי 20" }, { en: "Unlimited", he: "בלתי מוגבלת" }, { en: "2×", he: "פי 2" } ],
      answer: 1, explain: { en: "Amdahl: 1 / 0.05 = 20. The serial part caps you.", he: "Amdahl: 1 / 0.05 = 20. החלק הסדרתי תוקע אותך." } }
  ],
  related: ["cpu", "processes-linux", "pr-event-loop", "pr-async-await", "pr-garbage-collection", "pr-sizing", "staff-queueing-tail-latency"]
});

INFRA.lessons.push({
  id: "pr-event-loop",
  track: "principal",
  order: 41,
  icon: "🔁",
  level: 3,
  minutes: 15,
  title: { en: "The Event Loop: How One Thread Serves 10,000 Clients", he: "ה-Event Loop: איך thread אחד משרת 10,000 לקוחות" },
  tldr: {
    en: "An event loop is one thread pulling ready events from the OS (epoll/kqueue/IOCP) and running short callbacks; it's brilliant for IO and catastrophic the moment any callback does heavy CPU work.",
    he: "Event loop זה thread אחד ששולף events מוכנים ממערכת ההפעלה (epoll/kqueue/IOCP) ומריץ callbacks קצרים; הוא מבריק ל-IO והרסני ברגע שאיזה callback עושה עבודת CPU כבדה."
  },
  intro: {
    en: `<p>A Node.js service answers in 8 ms. Then someone adds an endpoint that exports a report, and from time to time <em>every</em> request, including the health check, takes two seconds. The CPU graph shows a calm 40%, and the database is fast.</p>
<p>The new endpoint isn't just slow. It stops everybody else, because the whole service runs on one thread that serves everyone in turns. That thread runs an <strong>event loop</strong>, and the same design sits inside nginx, Redis, Envoy and Python's asyncio. In this lesson we see why it was invented, what one round of it looks like, in what order your callbacks run, and how to find and fix the code that blocks it. By the end you'll be able to explain those two seconds and prove it with a number.</p>`,
    he: `<p>שירות Node.js עונה תוך 8 ms. ואז מישהו מוסיף endpoint שמייצא דוח, ומדי פעם <em>כל</em> בקשה, כולל ה-health check, לוקחת שתי שניות. גרף ה-CPU מראה 40% רגועים, וה-database מהיר.</p>
<p>ה-endpoint החדש לא סתם איטי. הוא עוצר את כל האחרים, כי השירות כולו רץ על thread אחד שמשרת את כולם בתורות. על ה-thread הזה רץ <strong>event loop</strong>, ואותו מבנה נמצא בתוך nginx, Redis, Envoy וגם asyncio של Python. בשיעור הזה נראה למה המציאו אותו, איך נראה סיבוב אחד שלו, באיזה סדר רצים ה-callbacks שלך, ואיך מוצאים ומתקנים את הקוד שחוסם אותו. בסוף תוכל להסביר את שתי השניות האלה, ולהוכיח את זה במספר.</p>`
  },
  analogy: {
    en: "A single waiter in a busy restaurant. He takes table 3's order, hands it to the kitchen and immediately goes to table 7 — he never stands at the kitchen door waiting for the steak. When a bell rings ('order 3 ready!'), he picks it up on his next round. One waiter can serve 30 tables because he's never waiting. But if a customer asks him to personally peel 200 potatoes, every other table starves: that's blocking the event loop.",
    he: "מלצר יחיד במסעדה עמוסה. הוא לוקח הזמנה משולחן 3, מעביר למטבח ומיד הולך לשולחן 7 — הוא אף פעם לא עומד בדלת המטבח ומחכה לסטייק. כשהפעמון מצלצל ('הזמנה 3 מוכנה!'), הוא לוקח אותה בסיבוב הבא. מלצר אחד יכול לשרת 30 שולחנות כי הוא אף פעם לא מחכה. אבל אם לקוח מבקש ממנו לקלף אישית 200 תפוחי אדמה, כל שאר השולחנות מורעבים: זה לחסום את ה-event loop."
  },
  sections: [
    {
      h: { en: "Why event loops exist: 10,000 connections on one server", he: "למה event loops קיימים: 10,000 connections על שרת אחד" },
      body: {
        en: `<p>In 1999 Dan Kegel asked how one server could handle 10,000 connections at the same time. The question became known as C10K. The usual design then was a thread per connection, and 10k threads mean 10k stacks of ~1 MB plus endless context switches. The strange part is that almost all of those threads do nothing. They wait for a slow client.</p>
<p>The answer was to let one thread wait for everyone. It needs <strong>non-blocking sockets</strong> and an operating system call that says which of them are ready: <code>epoll</code> in Linux, <code>kqueue</code> in BSD/macOS, <code>IOCP</code> in Windows, and today also <code>io_uring</code>. Here is the whole idea in a few lines. Look at the only place where the program sleeps:</p>
<pre>// the whole idea, in pseudo-C
int ep = epoll_create1(0);
epoll_ctl(ep, EPOLL_CTL_ADD, listen_fd, &amp;ev);
for (;;) {
    int n = epoll_wait(ep, events, 1024, timeout_ms);   // sleep until something is ready
    for (int i = 0; i &lt; n; i++)
        handle(events[i]);                                // must be FAST and non-blocking
    run_expired_timers();
}</pre>
<p>The thread sleeps in <code>epoll_wait</code> until something is ready, handles what is ready, and goes back to sleep. Ten thousand silent connections cost almost nothing. The comment in capital letters is the price: while <code>handle</code> runs, nobody else is served.</p>
<p>You already run many of these. <strong>nginx</strong> has one loop per worker process and one worker per core. <strong>Redis</strong> executes all commands in one loop, which is why one <code>KEYS *</code> freezes everyone. <strong>Node.js</strong> is built on libuv, and <strong>HAProxy</strong>, <strong>Envoy</strong> (a loop per worker thread), Python's <strong>asyncio</strong>/uvloop, Java's <strong>Netty</strong> and Rust's <strong>tokio</strong> work on the same principle.</p>
<blockquote>💡 Real world: "N event loops, one per core" (nginx workers, Envoy threads, Node cluster, the EventLoopGroup in Netty) combines the concurrency of a loop with the parallelism of many cores. Today the record is millions of connections per box (C10M).</blockquote>
<p>In Node the loop is a bit richer than <code>handle(events[i])</code>. What happens in one round?</p>`,
        he: `<p>ב-1999 שאל Dan Kegel איך שרת אחד יכול לטפל ב-10,000 connections בבת אחת. השאלה נודעה בשם C10K. המבנה המקובל אז היה thread לכל connection, ו-10k threads הם 10k stacks של ~1 MB, ועוד context switches בלי סוף. החלק המוזר הוא שכמעט כל ה-threads האלה לא עושים כלום. הם מחכים ל-client איטי.</p>
<p>התשובה הייתה לתת ל-thread אחד לחכות בשביל כולם. בשביל זה צריך <strong>sockets לא חוסמים</strong> וקריאה למערכת ההפעלה שאומרת מי מהם מוכן: <code>epoll</code> ב-Linux, <code>kqueue</code> ב-BSD/macOS, <code>IOCP</code> ב-Windows, והיום גם <code>io_uring</code>. הנה כל הרעיון בכמה שורות. הסתכל על המקום היחיד שבו התוכנית ישנה:</p>
<pre>// the whole idea, in pseudo-C
int ep = epoll_create1(0);
epoll_ctl(ep, EPOLL_CTL_ADD, listen_fd, &amp;ev);
for (;;) {
    int n = epoll_wait(ep, events, 1024, timeout_ms);   // sleep until something is ready
    for (int i = 0; i &lt; n; i++)
        handle(events[i]);                                // must be FAST and non-blocking
    run_expired_timers();
}</pre>
<p>ה-thread ישן בתוך <code>epoll_wait</code> עד שמשהו מוכן, מטפל במה שמוכן, וחוזר לישון. עשרת אלפים connections שקטים עולים כמעט כלום. ההערה באותיות גדולות היא המחיר: בזמן ש-<code>handle</code> רץ, אף אחד אחר לא מקבל שירות.</p>
<p>אתה כבר מריץ הרבה כאלה. ל-<strong>nginx</strong> יש loop לכל worker process ו-worker לכל ליבה. <strong>Redis</strong> מריץ את כל הפקודות ב-loop אחד, ולכן <code>KEYS *</code> אחד מקפיא את כולם. <strong>Node.js</strong> בנוי על libuv, ועל אותו עיקרון עובדים גם <strong>HAProxy</strong>, <strong>Envoy</strong> (עם loop לכל worker thread), <strong>asyncio</strong>/uvloop ב-Python, <strong>Netty</strong> ב-Java ו-<strong>tokio</strong> ב-Rust.</p>
<blockquote>💡 מהשטח: "N event loops, אחד לכל ליבה" (ה-workers של nginx, ה-threads של Envoy, ה-cluster של Node, ה-EventLoopGroup של Netty) משלב את ה-concurrency של loop עם ה-parallelism של כמה ליבות. היום השיא הוא מיליוני connections למכונה (C10M).</blockquote>
<p>ב-Node ה-loop קצת עשיר יותר מ-<code>handle(events[i])</code>. מה קורה בסיבוב אחד?</p>`
      }
    },
    {
      h: { en: "One round of the Node.js loop, and the four hidden threads", he: "סיבוב אחד של ה-loop ב-Node.js, וארבעת ה-threads הנסתרים" },
      body: {
        en: `<p>Each round (a "tick") goes through phases in a fixed order, and each phase has a FIFO queue of callbacks:</p>
<ol>
<li><strong>timers:</strong> callbacks of <code>setTimeout</code>/<code>setInterval</code> whose time has come.</li>
<li><strong>pending callbacks:</strong> some deferred system errors (such as TCP <code>ECONNREFUSED</code>).</li>
<li><strong>idle/prepare:</strong> internal use.</li>
<li><strong>poll:</strong> wait for IO (epoll) and run its callbacks: data from a socket, a file read that finished. If nothing else is scheduled, the loop sleeps here.</li>
<li><strong>check:</strong> callbacks of <code>setImmediate</code>.</li>
<li><strong>close callbacks:</strong> <code>socket.on('close')</code>.</li>
</ol>
<p>(It's a circle, so it matters little where you start counting. Since Node 20 timers run once before the loop starts, and then after the poll phase of each round.)</p>
<p><strong>Between any two callbacks</strong> Node empties two more urgent queues: first <code>process.nextTick</code>, and then the <strong>microtasks</strong>, which are Promise reactions, <code>queueMicrotask</code> and the code that continues after an <code>await</code>.</p>
<p>One thing is missing here. Not all IO can be asynchronous in the kernel. File system operations, <code>dns.lookup</code> (getaddrinfo), <code>crypto.pbkdf2</code>/<code>scrypt</code> and <code>zlib</code> run on the <strong>libuv thread pool</strong>, which has <strong>4 threads</strong> by default (<code>UV_THREADPOOL_SIZE</code>, max 1024). Start four slow bcrypt hashes, and the <code>fs.readFile</code> that comes fifth waits in line behind them.</p>
<blockquote>⚠️ Production tip: a service with a lot of <code>dns.lookup</code> (every outgoing HTTP call without keep-alive!), <code>fs</code> and <code>crypto</code> can fill those 4 threads, and it looks like "random latency". Set <code>UV_THREADPOOL_SIZE=16</code> before Node starts, reuse connections with keep-alive agents, and cache DNS.</blockquote>
<p>Phases and queues are easy to read and easy to get wrong. A short puzzle will show if the order is clear.</p>`,
        he: `<p>כל סיבוב ("tick") עובר על שלבים בסדר קבוע, ולכל שלב יש תור FIFO של callbacks:</p>
<ol>
<li><strong>timers:</strong> callbacks של <code>setTimeout</code> ושל <code>setInterval</code> שהגיע זמנם.</li>
<li><strong>pending callbacks:</strong> חלק משגיאות המערכת שנדחו (כמו <code>ECONNREFUSED</code> ב-TCP).</li>
<li><strong>idle/prepare:</strong> לשימוש פנימי.</li>
<li><strong>poll:</strong> מחכים ל-IO (epoll) ומריצים את ה-callbacks שלו: מידע מ-socket, קריאת קובץ שהסתיימה. אם שום דבר אחר לא מתוזמן, ה-loop ישן כאן.</li>
<li><strong>check:</strong> callbacks של <code>setImmediate</code>.</li>
<li><strong>close callbacks:</strong> <code>socket.on('close')</code>.</li>
</ol>
<p>(זה מעגל, ולכן לא כל כך חשוב מאיפה מתחילים לספור. מאז Node 20 ה-timers רצים פעם אחת לפני שה-loop מתחיל, ואחר כך אחרי שלב ה-poll של כל סיבוב.)</p>
<p><strong>בין כל שני callbacks</strong> Node מרוקן שני תורים דחופים יותר: קודם <code>process.nextTick</code>, ואחריו ה-<strong>microtasks</strong>, שהם תגובות של Promise, <code>queueMicrotask</code> והקוד שממשיך אחרי <code>await</code>.</p>
<p>דבר אחד חסר כאן. לא כל IO יכול להיות אסינכרוני ב-kernel. פעולות file system, <code>dns.lookup</code> (getaddrinfo), <code>crypto.pbkdf2</code>/<code>scrypt</code> ו-<code>zlib</code> רצות על <strong>ה-thread pool של libuv</strong>, שיש בו כברירת מחדל <strong>4 threads</strong> (<code>UV_THREADPOOL_SIZE</code>, מקסימום 1024). הפעל ארבעה חישובי bcrypt איטיים, וה-<code>fs.readFile</code> שמגיע חמישי עומד בתור מאחוריהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: שירות עם הרבה <code>dns.lookup</code> (כל קריאת HTTP יוצאת בלי keep-alive!), <code>fs</code> ו-<code>crypto</code> יכול למלא את 4 ה-threads האלה, וזה נראה כמו "latency רנדומלי". קבע <code>UV_THREADPOOL_SIZE=16</code> לפני ש-Node עולה, השתמש שוב ב-connections עם keep-alive agents, ושמור DNS ב-cache.</blockquote>
<p>שלבים ותורים קל לקרוא וקל לטעות בהם. חידה קצרה תראה אם הסדר ברור.</p>`
      }
    },
    {
      h: { en: "What prints first? Microtasks and macrotasks", he: "מה מודפס קודם? microtasks ו-macrotasks" },
      body: {
        en: `<p>Cover the bottom half of this sample and write down the order in which the six lines are printed. (The numbers in the strings give the answer away, so check that you know <em>why</em>.)</p>
<pre>console.log('1 sync');
setTimeout(() =&gt; console.log('5 timeout'), 0);
setImmediate(() =&gt; console.log('6 immediate'));
Promise.resolve().then(() =&gt; console.log('4 promise'));
process.nextTick(() =&gt; console.log('3 nextTick'));
console.log('2 sync');

// Output (Node):
// 1 sync
// 2 sync
// 3 nextTick      &lt;- nextTick queue drains first
// 4 promise       &lt;- then the microtask queue
// 5 timeout       &lt;- timers phase (order vs setImmediate is NOT guaranteed
// 6 immediate     &lt;-  from the main module; inside an IO callback, immediate always wins)</pre>
<p>Two rules explain it. First, <strong>synchronous code runs to completion</strong>, and nothing interrupts it, so 1 and 2 come before everything. Then <strong>all</strong> the microtasks are drained, including microtasks that were added by other microtasks. Only after that comes the next macrotask: a timer, an IO callback or an immediate.</p>
<p>The word "all" has a dangerous side. A recursive <code>Promise.resolve().then(loop)</code> or <code>process.nextTick(loop)</code> keeps adding to a queue that must be empty before the loop moves on. IO and timers <em>starve</em>, even though every step is "async". <code>setImmediate(loop)</code> does give the others a turn.</p>
<blockquote>💡 Real world: the browser works the same way. One task (a click handler, a timer), then all the microtasks, then maybe a render (every ~16.7 ms at 60 fps, with <code>requestAnimationFrame</code> just before the paint). A handler of 200 ms drops 12 frames and the page stutters. Chrome marks it as a "long task", and it hurts INP (Interaction to Next Paint).</blockquote>
<p>A handler of 200 ms freezes one user's page. On a server, the same 200 ms freeze everybody.</p>`,
        he: `<p>כסה את החצי התחתון של הדוגמה ורשום באיזה סדר יודפסו שש השורות. (המספרים בתוך המחרוזות מגלים את התשובה, אז בדוק שאתה יודע <em>למה</em>.)</p>
<pre>console.log('1 sync');
setTimeout(() =&gt; console.log('5 timeout'), 0);
setImmediate(() =&gt; console.log('6 immediate'));
Promise.resolve().then(() =&gt; console.log('4 promise'));
process.nextTick(() =&gt; console.log('3 nextTick'));
console.log('2 sync');

// Output (Node):
// 1 sync
// 2 sync
// 3 nextTick      &lt;- nextTick queue drains first
// 4 promise       &lt;- then the microtask queue
// 5 timeout       &lt;- timers phase (order vs setImmediate is NOT guaranteed
// 6 immediate     &lt;-  from the main module; inside an IO callback, immediate always wins)</pre>
<p>שני כללים מסבירים את זה. קודם, <strong>קוד סינכרוני רץ עד הסוף</strong> ושום דבר לא קוטע אותו, ולכן 1 ו-2 באים לפני הכול. אחר כך <strong>כל</strong> ה-microtasks מתרוקנים, כולל microtasks שנוספו על ידי microtasks אחרים. רק אז מגיע ה-macrotask הבא: timer, או callback של IO, או immediate.</p>
<p>למילה "כל" יש צד מסוכן. <code>Promise.resolve().then(loop)</code> רקורסיבי, או <code>process.nextTick(loop)</code>, ממשיכים להוסיף לתור שחייב להתרוקן לפני שה-loop מתקדם. IO ו-timers <em>מורעבים</em>, למרות שכל צעד הוא "אסינכרוני". לעומת זאת <code>setImmediate(loop)</code> כן נותן לאחרים תור.</p>
<blockquote>💡 מהשטח: הדפדפן עובד באותה צורה. task אחד (click handler או timer), אחריו כל ה-microtasks, ואז אולי render (כל 16.7 ms בערך ב-60 fps, עם <code>requestAnimationFrame</code> ממש לפני הציור). handler של 200 ms מפיל 12 frames והדף מקרטע. Chrome מסמן אותו כ-"long task", וזה פוגע ב-INP (Interaction to Next Paint).</blockquote>
<p>handler של 200 ms מקפיא דף של משתמש אחד. בשרת, אותן 200 ms מקפיאות את כולם.</p>`
      }
    },
    {
      h: { en: "Who is blocking the loop? Causes, detection, fixes", he: "מי חוסם את ה-loop? גורמים, זיהוי ותיקונים" },
      body: {
        en: `<p>While one callback runs, <strong>every other client waits</strong>. The arithmetic is simple: 50 ms of synchronous CPU per request means at most 20 req/s on one loop, no matter how many sockets are open. These are the usual suspects:</p>
<ul>
<li><code>JSON.parse</code> or <code>JSON.stringify</code> on a 50 MB payload (hundreds of ms).</li>
<li>Synchronous APIs: <code>fs.readFileSync</code>, <code>crypto.pbkdf2Sync</code>, <code>zlib.gzipSync</code>, <code>child_process.execSync</code>.</li>
<li><strong>A regex that backtracks catastrophically (ReDoS).</strong> Testing <code>/^(a+)+$/</code> on <code>"aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"</code> can hold the thread for seconds and even more than a minute, and each extra <code>a</code> doubles it. The global Cloudflare outage of 2019-07-02 was one regex that burned the CPU.</li>
<li>Big loops: sorting 1M items, building a huge report, rendering templates.</li>
</ul>
<p>Average CPU won't show any of this, because a two-second block disappears in a one-minute average. Two other numbers will. <em>Event loop lag</em> is how late a timer fires compared to when it should have. <em>Event Loop Utilization</em> (ELU, from 0 to 1) is the part of the time in which the loop was busy. This code prints both every 5 seconds:</p>
<pre>const { monitorEventLoopDelay, performance } = require('node:perf_hooks');
const h = monitorEventLoopDelay({ resolution: 10 }); h.enable();
let last = performance.eventLoopUtilization();
setInterval(() =&gt; {
  const now = performance.eventLoopUtilization();
  const elu = performance.eventLoopUtilization(now, last); last = now;   // only the last 5 s
  console.log('lag p99 ms', (h.percentile(99) / 1e6).toFixed(1), 'ELU', elu.utilization.toFixed(2));
  h.reset();
}, 5000);
// healthy: p99 lag &lt; 10-20 ms, ELU &lt; 0.7. Alert on p99 lag &gt; 100 ms.</pre>
<p>A healthy service stays near the numbers in the last comment. When the lag jumps to hundreds of ms, take a CPU profile during the jump: <code>node --cpu-prof</code>, <code>0x</code>, or <code>clinic doctor</code> and <code>clinic flame</code>. It points at the function.</p>
<p>The fix depends on what you found:</p>
<ol>
<li>Heavy CPU work moves out, to <code>worker_threads</code> (for example a Piscina pool) or to another service through a queue.</li>
<li>A long loop is cut into chunks: process 1,000 items, and use <code>setImmediate</code> to give the others a turn.</li>
<li>A large payload is streamed instead of loaded whole (there are streaming JSON parsers).</li>
<li>A synchronous API is replaced by its async version.</li>
<li>Input is limited in size, and regexes that meet user input run on a safe engine (RE2).</li>
</ol>
<p>Note what isn't on the list: wrapping the code in a Promise. It still runs on the same thread. Is this only a problem of Node?</p>`,
        he: `<p>בזמן ש-callback אחד רץ, <strong>כל שאר ה-clients מחכים</strong>. החשבון פשוט: 50 ms של CPU סינכרוני לבקשה אומרות לכל היותר 20 בקשות בשנייה על loop אחד, לא משנה כמה sockets פתוחים. אלה החשודים הרגילים:</p>
<ul>
<li><code>JSON.parse</code> או <code>JSON.stringify</code> על payload של 50 MB (מאות ms).</li>
<li>APIs סינכרוניים: <code>fs.readFileSync</code>, <code>crypto.pbkdf2Sync</code>, <code>zlib.gzipSync</code>, <code>child_process.execSync</code>.</li>
<li><strong>regex עם backtracking קטסטרופלי (ReDoS).</strong> בדיקה של <code>/^(a+)+$/</code> על <code>"aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"</code> יכולה להחזיק את ה-thread שניות ואפילו יותר מדקה, וכל <code>a</code> נוסף מכפיל את הזמן. ה-outage הגלובלי של Cloudflare ב-2.7.2019 היה regex אחד ששרף את ה-CPU.</li>
<li>לולאות גדולות: מיון של מיליון פריטים, בניית דוח ענק, רינדור templates.</li>
</ul>
<p>ממוצע CPU לא יראה שום דבר מזה, כי חסימה של שתי שניות נעלמת בממוצע של דקה. שני מספרים אחרים כן. <em>Event loop lag</em> הוא האיחור של timer לעומת הזמן שבו היה אמור לקפוץ. <em>Event Loop Utilization</em> (ELU, מ-0 עד 1) הוא חלק הזמן שבו ה-loop היה עסוק. הקוד הזה מדפיס את שניהם כל 5 שניות:</p>
<pre>const { monitorEventLoopDelay, performance } = require('node:perf_hooks');
const h = monitorEventLoopDelay({ resolution: 10 }); h.enable();
let last = performance.eventLoopUtilization();
setInterval(() =&gt; {
  const now = performance.eventLoopUtilization();
  const elu = performance.eventLoopUtilization(now, last); last = now;   // only the last 5 s
  console.log('lag p99 ms', (h.percentile(99) / 1e6).toFixed(1), 'ELU', elu.utilization.toFixed(2));
  h.reset();
}, 5000);
// healthy: p99 lag &lt; 10-20 ms, ELU &lt; 0.7. Alert on p99 lag &gt; 100 ms.</pre>
<p>שירות בריא נשאר ליד המספרים שבהערה האחרונה. כשה-lag קופץ למאות ms, קח CPU profile בזמן הקפיצה: <code>node --cpu-prof</code>, <code>0x</code>, או <code>clinic doctor</code> ו-<code>clinic flame</code>. הוא מצביע על הפונקציה.</p>
<p>התיקון תלוי במה שמצאת:</p>
<ol>
<li>עבודת CPU כבדה יוצאת החוצה, ל-<code>worker_threads</code> (למשל pool של Piscina) או לשירות אחר דרך תור.</li>
<li>לולאה ארוכה נחתכת לחתיכות: מעבדים 1,000 פריטים, ומשתמשים ב-<code>setImmediate</code> כדי לתת לאחרים תור.</li>
<li>payload גדול עובר ב-streaming במקום להיטען כולו (יש parsers של JSON שעובדים ככה).</li>
<li>API סינכרוני מוחלף בגרסה האסינכרונית שלו.</li>
<li>מגבילים את גודל הקלט, ו-regex שפוגש קלט של משתמשים רץ על מנוע בטוח (RE2).</li>
</ol>
<p>שים לב מה לא ברשימה: לעטוף את הקוד ב-Promise. הוא עדיין רץ על אותו thread. האם זאת בעיה רק של Node?</p>`
      }
    },
    {
      h: { en: "Python's asyncio, and the rule for every loop", he: "asyncio ב-Python, והכלל שנכון לכל loop" },
      body: {
        en: `<p>No. asyncio is the same machine: one thread, a selector (epoll) and a queue of coroutines that are ready. Every <code>await</code> on IO returns control to the loop. Any synchronous call, such as <code>requests.get</code>, <code>time.sleep</code>, a psycopg2 query or a 2-second pandas transform, freezes all the coroutines. Compare <code>bad</code> with <code>good</code>, and then guess how long 1,000 calls to <code>good</code> take:</p>
<pre>import asyncio, time
async def bad():  time.sleep(1)            # blocks the whole loop
async def good(): await asyncio.sleep(1)   # yields

async def main():
    t = time.perf_counter()
    await asyncio.gather(*(good() for _ in range(1000)))
    print(f"{time.perf_counter()-t:.2f}s")   # ~1.0s for 1000 tasks
    # blocking code you can't rewrite? push it to a thread:
    await asyncio.to_thread(time.sleep, 1)
asyncio.run(main(), debug=True)   # debug mode logs callbacks slower than 100 ms</pre>
<p>About one second for all of them, because the waits overlap. With <code>bad</code> they would run one after another, about 1,000 seconds. When you have blocking code that you can't replace, <code>asyncio.to_thread</code> moves it to another thread, and <code>debug=True</code> logs every callback that takes longer than 100 ms.</p>
<p>So the rule is the same in <em>every</em> event loop, in Node, asyncio, Netty, Vert.x, tokio, Redis and nginx modules: <strong>never block the loop thread</strong>. For IO use async APIs, for CPU use a worker pool, and treat an unknown library as blocking until you've proved otherwise.</p>
<blockquote>⚠️ Production tip: FastAPI runs <code>async def</code> endpoints on the loop, and plain <code>def</code> endpoints in a thread pool. Writing <code>async def</code> and then calling a synchronous DB driver inside it is the most common FastAPI performance bug: the whole worker handles one request at a time.</blockquote>
<p>Back to our Node service. The export builds a large report and serializes it in one call, and during those two seconds the health check waits in line like everyone else. The lag graph shows it immediately: a p99 of 2,000 ms, while the CPU average is a calm 40%. Moving the export to a worker thread fixes everyone at once.</p>
<p>Remember the waiter who never stands and waits, and never peels potatoes either. Next, see how to write code for the loop in <a href="#/lesson/pr-async-await">async/await</a>. If the lag stays and no function of yours is to blame, the next suspect is <a href="#/lesson/pr-garbage-collection">garbage collection</a>.</p>`,
        he: `<p>לא. asyncio הוא אותה מכונה: thread אחד, selector (epoll) ותור של coroutines מוכנים. כל <code>await</code> על IO מחזיר את השליטה ל-loop. כל קריאה סינכרונית, כמו <code>requests.get</code>, <code>time.sleep</code>, שאילתה ב-psycopg2 או טרנספורמציה של 2 שניות ב-pandas, מקפיאה את כל ה-coroutines. השווה בין <code>bad</code> ל-<code>good</code>, ואז נחש כמה זמן לוקחות 1,000 קריאות ל-<code>good</code>:</p>
<pre>import asyncio, time
async def bad():  time.sleep(1)            # blocks the whole loop
async def good(): await asyncio.sleep(1)   # yields

async def main():
    t = time.perf_counter()
    await asyncio.gather(*(good() for _ in range(1000)))
    print(f"{time.perf_counter()-t:.2f}s")   # ~1.0s for 1000 tasks
    # blocking code you can't rewrite? push it to a thread:
    await asyncio.to_thread(time.sleep, 1)
asyncio.run(main(), debug=True)   # debug mode logs callbacks slower than 100 ms</pre>
<p>בערך שנייה אחת לכולן יחד, כי ההמתנות חופפות. עם <code>bad</code> הן היו רצות בזו אחר זו, בערך 1,000 שניות. כשיש לך קוד חוסם שאי אפשר להחליף, <code>asyncio.to_thread</code> מעביר אותו ל-thread אחר, ו-<code>debug=True</code> רושם ללוג כל callback שלוקח יותר מ-100 ms.</p>
<p>לכן הכלל זהה ב<em>כל</em> event loop, ב-Node, ב-asyncio, ב-Netty, ב-Vert.x, ב-tokio, ב-Redis ובמודולים של nginx: <strong>לעולם לא לחסום את ה-thread של ה-loop</strong>. ל-IO השתמש ב-APIs אסינכרוניים, ל-CPU השתמש ב-worker pool, ולספרייה לא מוכרת התייחס כחוסמת עד שהוכחת אחרת.</p>
<blockquote>⚠️ טיפ לפרודקשן: FastAPI מריץ endpoints של <code>async def</code> על ה-loop, ו-endpoints של <code>def</code> רגיל ב-thread pool. לכתוב <code>async def</code> ואז לקרוא בפנים ל-driver סינכרוני של DB זה באג הביצועים הנפוץ ביותר ב-FastAPI: ה-worker כולו מטפל בבקשה אחת בכל פעם.</blockquote>
<p>נחזור לשירות ה-Node שלנו. ה-export בונה דוח גדול ועושה לו serialize בקריאה אחת, ובשתי השניות האלה ה-health check עומד בתור כמו כולם. גרף ה-lag מראה את זה מיד: p99 של 2,000 ms, בזמן שממוצע ה-CPU הוא 40% רגועים. העברה של ה-export ל-worker thread מתקנת את כולם בבת אחת.</p>
<p>זכור את המלצר שאף פעם לא עומד ומחכה, וגם לא מקלף תפוחי אדמה. מכאן, ראה איך כותבים קוד בשביל ה-loop בשיעור על <a href="#/lesson/pr-async-await">async/await</a>. אם ה-lag נשאר ואף פונקציה שלך לא אשמה, החשוד הבא הוא <a href="#/lesson/pr-garbage-collection">garbage collection</a>.</p>`
      }
    }
  ],
  diagram: `           ┌──────────────── one tick of the Node.js event loop ────────────────┐
  ┌──────► │ timers ─► pending ─► idle/prepare ─► POLL (epoll_wait, IO cbs) ─► check ─► close │ ──┐
  │        └─────────────────────────────────────────────────────────────────────┘   │
  │          after EVERY callback:  process.nextTick queue  ─►  Promise microtasks       │
  └──────────────────────────────────────────────────────────────────────────────────┘
                          │ fs, dns.lookup, crypto, zlib
                          ▼
                 libuv thread pool [T1][T2][T3][T4]   (UV_THREADPOOL_SIZE)

  blocked loop:  req1 [■■■■■■■■■■ 200ms JSON.parse ■■■■■■■■■■]
                 req2                                          [ok]   <- waited 200 ms for nothing`,
  handsOn: [
    { cmd: "node -e \"console.log(1);setTimeout(()=>console.log(5));setImmediate(()=>console.log(6));Promise.resolve().then(()=>console.log(4));process.nextTick(()=>console.log(3));console.log(2)\"", what: { en: "Run the ordering puzzle yourself. Run it a few times: 5 and 6 may swap.", he: "להריץ את חידת הסדר בעצמך. להריץ כמה פעמים: 5 ו-6 יכולים להתחלף." } },
    { cmd: "node -e \"let p=Date.now();setInterval(()=>{const n=Date.now();console.log('lag',n-p-1000,'ms');p=n},1000);setTimeout(()=>{const e=Date.now()+3000;while(Date.now()<e);},2500)\"", what: { en: "Print how late each 1-second timer fires, and watch the lag jump to ~2,500 ms when a 3-second synchronous loop blocks everything. Stop with Ctrl+C.", he: "מדפיסים בכמה מאחר כל timer של שנייה, ורואים את ה-lag קופץ ל-2,500 ms בערך כשלולאה סינכרונית של 3 שניות חוסמת את הכול. עוצרים עם Ctrl+C." } },
    { cmd: "UV_THREADPOOL_SIZE=16 node server.js", what: { en: "Raise the libuv pool for fs/dns/crypto-heavy services (must be set before Node starts).", he: "להגדיל את ה-pool של libuv לשירותים עם הרבה fs/dns/crypto (חייבים לקבוע לפני ש-Node עולה)." } },
    { cmd: "redis-cli --latency ; redis-cli SLOWLOG GET 10", what: { en: "Redis is a single event loop: see latency and the slow commands that blocked it.", he: "Redis הוא event loop יחיד: לראות latency ואת הפקודות האיטיות שחסמו אותו." } }
  ],
  mnemonic: {
    en: "One waiter, never waits: Sync first, then Ticks, then Promises, then Timers & IO — and never peel potatoes on the loop.",
    he: "מלצר אחד, אף פעם לא מחכה: קודם sync, אחר כך nextTick, אחר כך Promises, ואז Timers ו-IO — ולעולם לא מקלפים תפוחי אדמה על ה-loop."
  },
  pitfalls: [
    { en: "Using sync APIs (readFileSync, bcrypt sync, execSync) in request handlers — fine at startup, fatal per-request.", he: "להשתמש ב-APIs סינכרוניים (readFileSync, bcrypt sync, execSync) בתוך request handlers — בסדר ב-startup, קטלני לכל בקשה." },
    { en: "Scaling a Node service by adding CPU to the pod — one process uses ~one core. Run one process per core (cluster/PM2) or more smaller pods.", he: "לבצע scale לשירות Node ע\"י הוספת CPU ל-pod — process אחד משתמש בערך בליבה אחת. להריץ process לכל ליבה (cluster/PM2) או יותר pods קטנים." },
    { en: "Accepting user-supplied regexes or unbounded input to vulnerable regexes (ReDoS). Use RE2 or input length limits.", he: "לקבל regex מהמשתמש או קלט לא מוגבל ל-regex פגיע (ReDoS). להשתמש ב-RE2 או במגבלות אורך קלט." },
    { en: "Recursive nextTick/Promise chains that starve IO — the service is 'up' but never answers.", he: "שרשראות nextTick/Promise רקורסיביות שמרעיבות את ה-IO — השירות 'למעלה' אבל אף פעם לא עונה." }
  ],
  interview: [
    { q: { en: "How can single-threaded Node.js handle thousands of concurrent requests?", he: "איך Node.js עם thread אחד מטפל באלפי בקשות במקביל?" },
      a: { en: "Because most of a request's life is waiting on IO. libuv registers sockets with epoll and the single JS thread only runs short callbacks when data is ready, so thousands of requests are in progress while the thread is busy only for microseconds each. Filesystem, DNS lookup and some crypto go to a 4-thread pool. It breaks down for CPU-heavy work, which is why you run a process per core and offload CPU to worker threads or other services.", he: "כי רוב החיים של בקשה הם המתנה ל-IO. libuv רושם את ה-sockets ב-epoll וה-thread היחיד של JS מריץ רק callbacks קצרים כשיש מידע מוכן, כך שאלפי בקשות בתהליך בזמן שה-thread עסוק רק מיקרו-שניות בכל אחת. File system, DNS lookup וחלק מהקריפטו הולכים ל-pool של 4 threads. זה נשבר לעבודה כבדה ב-CPU, ולכן מריצים process לכל ליבה ומעבירים CPU ל-worker threads או לשירותים אחרים." } },
    { q: { en: "p99 latency of a Node API spikes every few minutes, CPU is 40%. What do you check?", he: "ה-p99 latency של API ב-Node קופץ כל כמה דקות, ה-CPU על 40%. מה אתה בודק?" },
      a: { en: "Event loop lag and ELU first — 40% average can hide 800 ms bursts on one core. Then a CPU profile during a spike (--cpu-prof, clinic flame) for sync work: a big JSON serialization, a periodic report, a regex. Also GC pauses (--trace-gc) and libuv pool saturation (dns.lookup without keep-alive). Fix by offloading, chunking or streaming, and add an alert on loop lag p99.", he: "קודם event loop lag ו-ELU — ממוצע של 40% יכול להסתיר פרצים של 800 ms על ליבה אחת. אחר כך CPU profile בזמן קפיצה (--cpu-prof, clinic flame) כדי למצוא עבודה סינכרונית: סריאליזציה של JSON גדול, דוח תקופתי, regex. גם עצירות GC (--trace-gc) ורוויה של ה-pool של libuv (dns.lookup בלי keep-alive). מתקנים ע\"י offloading, חלוקה לחתיכות או streaming, ומוסיפים התראה על p99 של loop lag." } }
  ],
  quiz: [
    { q: { en: "What prints first: a resolved Promise's .then or process.nextTick?", he: "מה מודפס קודם: ה-.then של Promise פתור או process.nextTick?" },
      options: [ { en: "Promise .then", he: "Promise .then" }, { en: "process.nextTick", he: "process.nextTick" }, { en: "Random", he: "אקראי" }, { en: "Neither runs until the next tick", he: "אף אחד לא רץ עד ה-tick הבא" } ],
      answer: 1, explain: { en: "Node drains the nextTick queue before the Promise microtask queue.", he: "Node מרוקן את תור ה-nextTick לפני תור ה-microtasks של Promise." } },
    { q: { en: "Which Node operation runs on the libuv thread pool?", he: "איזו פעולה ב-Node רצה על ה-thread pool של libuv?" },
      options: [ { en: "Reading from a TCP socket", he: "קריאה מ-TCP socket" }, { en: "fs.readFile", he: "fs.readFile" }, { en: "setTimeout", he: "setTimeout" }, { en: "Promise.resolve", he: "Promise.resolve" } ],
      answer: 1, explain: { en: "Network IO uses epoll on the loop; file system ops, dns.lookup, crypto and zlib use the pool.", he: "IO רשתי משתמש ב-epoll על ה-loop; פעולות file system, dns.lookup, קריפטו ו-zlib משתמשים ב-pool." } },
    { q: { en: "Why does one KEYS * command hurt all Redis clients?", he: "למה פקודת KEYS * אחת פוגעת בכל הלקוחות של Redis?" },
      options: [ { en: "It locks the disk", he: "היא נועלת את הדיסק" }, { en: "Redis executes commands on a single event loop thread", he: "Redis מריץ פקודות על thread יחיד של event loop" }, { en: "It flushes the cache", he: "היא מרוקנת את ה-cache" }, { en: "It triggers replication", he: "היא מפעילה replication" } ],
      answer: 1, explain: { en: "O(N) work on the one command thread blocks everyone. Use SCAN.", he: "עבודה של O(N) על thread הפקודות היחיד חוסמת את כולם. להשתמש ב-SCAN." } },
    { q: { en: "Best fix for a 300 ms image resize inside a Node request handler?", he: "התיקון הכי טוב ל-resize של תמונה שלוקח 300 ms בתוך request handler ב-Node?" },
      options: [ { en: "Wrap it in a Promise", he: "לעטוף ב-Promise" }, { en: "Add await before it", he: "להוסיף await לפניו" }, { en: "Run it in worker_threads or a separate worker service", he: "להריץ ב-worker_threads או בשירות worker נפרד" }, { en: "Increase the pod memory", he: "להגדיל את הזיכרון של ה-pod" } ],
      answer: 2, explain: { en: "Wrapping sync CPU work in a Promise still runs it on the loop thread. It has to move to another thread/process.", he: "לעטוף עבודת CPU סינכרונית ב-Promise עדיין מריץ אותה על ה-thread של ה-loop. היא חייבת לעבור ל-thread/process אחר." } }
  ],
  related: ["pr-concurrency-parallelism", "pr-async-await", "pr-garbage-collection", "redis-deep", "obs-golden-signals", "pr-observability-plan"]
});

INFRA.lessons.push({
  id: "pr-async-await",
  track: "principal",
  order: 42,
  icon: "⏳",
  level: 3,
  minutes: 15,
  title: { en: "async/await Across Languages — and Its Traps", he: "async/await בכל השפות — והמלכודות שלו" },
  tldr: {
    en: "await doesn't make anything faster or parallel — it pauses this function and frees the thread until a result arrives; speed comes from starting independent work together, bounding it, and cancelling it.",
    he: "await לא הופך שום דבר למהיר יותר או מקבילי — הוא משהה את הפונקציה הזאת ומשחרר את ה-thread עד שמגיעה תוצאה; המהירות מגיעה מלהתחיל עבודות בלתי תלויות יחד, להגביל אותן, ולבטל אותן."
  },
  intro: {
    en: `<p>You open a slow endpoint and find that it's already "async": every line has an <code>await</code>. It calls three services that take 100 ms each, and the page takes 300. In the next file somebody was more ambitious and sent 100,000 requests with one <code>Promise.all</code>, and the partner's API blocked you.</p>
<p>Both pieces of code are correct, and both come from the same misunderstanding: <code>await</code> doesn't make anything faster. It only lets the thread do something else while you wait. In this lesson we see what it really does, then go over the traps that almost everyone falls into, and end with the two things that turn async code into production code: a limit on how much runs at once, and a way to stop. By the end you'll be able to fix both files.</p>`,
    he: `<p>אתה פותח endpoint איטי ומגלה שהוא כבר "אסינכרוני": בכל שורה יש <code>await</code>. הוא קורא לשלושה שירותים שלוקחים 100 ms כל אחד, והדף לוקח 300. בקובץ הבא מישהו היה שאפתן יותר ושלח 100,000 בקשות עם <code>Promise.all</code> אחד, וה-API של השותף חסם אותך.</p>
<p>שני קטעי הקוד תקינים, ושניהם נובעים מאותה אי הבנה: <code>await</code> לא הופך שום דבר למהיר יותר. הוא רק מאפשר ל-thread לעשות משהו אחר בזמן שאתה מחכה. בשיעור הזה נראה מה הוא באמת עושה, נעבור על המלכודות שכמעט כולם נופלים בהן, ונסיים בשני הדברים שהופכים קוד async לקוד של פרודקשן: הגבלה על כמה רץ בבת אחת, ודרך לעצור. בסוף תוכל לתקן את שני הקבצים.</p>`
  },
  analogy: {
    en: "A Promise/Future is the buzzer the restaurant gives you when you order: not food yet, but a guarantee you'll be notified. 'await' is sitting down and doing nothing else until it buzzes — while the restaurant (the thread) keeps serving others. Sequential awaits is ordering the burger, waiting for the buzz, then ordering the fries, waiting again. Promise.all is ordering both at once and getting two buzzers. A semaphore is the rule 'max 3 open orders per family' so you don't flood the kitchen.",
    he: "Promise/Future זה הזמזם שנותנים לך במסעדה כשאתה מזמין: זה עוד לא אוכל, אבל הבטחה שתקבל התראה. 'await' זה לשבת ולא לעשות כלום אחר עד שהוא מזמזם — בזמן שהמסעדה (ה-thread) ממשיכה לשרת אחרים. awaits סדרתיים זה להזמין המבורגר, לחכות לזמזום, ואז להזמין צ'יפס ולחכות שוב. Promise.all זה להזמין את שניהם ביחד ולקבל שני זמזמים. Semaphore זה הכלל 'מקסימום 3 הזמנות פתוחות למשפחה' כדי לא להציף את המטבח."
  },
  sections: [
    {
      h: { en: "What await really does", he: "מה await באמת עושה" },
      body: {
        en: `<p>The basic need is old: "run this when the result is ready". Three generations of syntax express it. Read the same task, load a user and then the user's orders, in all three:</p>
<pre>// 1. callbacks (pyramid of doom, errors easy to lose)
getUser(id, (err, user) =&gt; { if (err) return cb(err);
  getOrders(user, (err, orders) =&gt; { /* ... */ }); });

// 2. promises (chainable value-of-the-future)
getUser(id).then(u =&gt; getOrders(u)).then(render).catch(handle);

// 3. async/await (reads like sync code, still non-blocking)
async function page(id) {
  try { const u = await getUser(id); const o = await getOrders(u); return render(o); }
  catch (e) { handle(e); }
}</pre>
<p>With callbacks every step has to remember to pass the error on. Promises turn the future result into a value that you can chain. The third version reads like ordinary code, with a normal <code>try/catch</code>, and it still doesn't block.</p>
<p>How can a function stop in the middle without holding a thread? The function is turned into a <em>state machine</em>. At every <code>await</code> the local variables and the "resume point" are saved on the heap, a pending Promise is returned to the caller, and the thread is free. When the awaited Promise settles, the continuation is scheduled (in JS, as a microtask), and the function goes on from the next state. No thread stands and waits, and that is the entire gain.</p>
<blockquote>💡 Real world: C# introduced async/await in 2012, and JS (ES2017), Python 3.5, Rust, Kotlin (suspend) and Swift followed. Go deliberately didn't. Goroutines are so cheap that you write code that looks blocking, and the runtime parks the goroutine. Java 21 took the same road with <em>virtual threads</em>: plain blocking JDBC or HTTP code that scales like async.</blockquote>
<p>So <code>await</code> frees the thread for <em>others</em>. Your own function still waits, and that explains the slow page.</p>`,
        he: `<p>הצורך הבסיסי ישן: "תריץ את זה כשהתוצאה מוכנה". שלושה דורות של תחביר מבטאים אותו. קרא את אותה משימה, לטעון משתמש ואז את ההזמנות שלו, בשלושתם:</p>
<pre>// 1. callbacks (pyramid of doom, errors easy to lose)
getUser(id, (err, user) =&gt; { if (err) return cb(err);
  getOrders(user, (err, orders) =&gt; { /* ... */ }); });

// 2. promises (chainable value-of-the-future)
getUser(id).then(u =&gt; getOrders(u)).then(render).catch(handle);

// 3. async/await (reads like sync code, still non-blocking)
async function page(id) {
  try { const u = await getUser(id); const o = await getOrders(u); return render(o); }
  catch (e) { handle(e); }
}</pre>
<p>עם callbacks כל שלב צריך לזכור להעביר הלאה את השגיאה. Promises הופכים את התוצאה העתידית לערך שאפשר לשרשר. הגרסה השלישית נקראת כמו קוד רגיל, עם <code>try/catch</code> רגיל, ועדיין לא חוסמת.</p>
<p>איך פונקציה יכולה לעצור באמצע בלי להחזיק thread? הופכים אותה ל-<em>state machine</em>. בכל <code>await</code> המשתנים המקומיים ו"נקודת ההמשך" נשמרים על ה-heap, Promise ממתין חוזר לקורא, וה-thread פנוי. כשה-Promise שחיכינו לו מסתיים, ההמשך מתוזמן (ב-JS, בתור microtask), והפונקציה ממשיכה מה-state הבא. שום thread לא עומד ומחכה, וזה כל הרווח.</p>
<blockquote>💡 מהשטח: C# הציגה async/await ב-2012, ואחריה JS (ES2017), Python 3.5, Rust, Kotlin (suspend) ו-Swift. ב-Go בחרו בכוונה אחרת. goroutines כל כך זולים שכותבים קוד שנראה חוסם, וה-runtime מחנה את ה-goroutine. Java 21 הלכה באותה דרך עם <em>virtual threads</em>: קוד JDBC או HTTP חוסם ורגיל, שעושה scale כמו async.</blockquote>
<p>כלומר <code>await</code> משחרר את ה-thread בשביל <em>אחרים</em>. הפונקציה שלך עדיין מחכה, וזה מסביר את הדף האיטי.</p>`
      }
    },
    {
      h: { en: "Trap #1: waiting in line for no reason", he: "מלכודת #1: לעמוד בתור בלי סיבה" },
      body: {
        en: `<p>Here is the slow page, and then the same page after a fix. The three calls don't need each other's results. Look at <em>when</em> each call starts:</p>
<pre>// 3 independent calls, 100 ms each
const user  = await getUser(id);       // 100 ms
const feed  = await getFeed(id);       // +100 ms
const promo = await getPromo(id);      // +100 ms  =&gt; 300 ms total

// start all, then wait: ~100 ms
const [user, feed, promo] = await Promise.all([getUser(id), getFeed(id), getPromo(id)]);

// one failure shouldn't kill the page? allSettled:
const results = await Promise.allSettled([getUser(id), getFeed(id), getPromo(id)]);
// [{status:'fulfilled', value}, {status:'rejected', reason}, ...]</pre>
<p>In the first version the second call starts only after the first one ends, so the times add up to 300 ms. In the second all three start immediately, and you wait for the slowest, about 100 ms. <code>Promise.all</code> fails as soon as one of them fails. If the page can live without one part, <code>allSettled</code> gives you the result of each call separately.</p>
<p>The same idea exists in Python:</p>
<pre># Python
user, feed, promo = await asyncio.gather(get_user(i), get_feed(i), get_promo(i))
# 3.11+: structured concurrency — if one fails, the others are cancelled
async with asyncio.TaskGroup() as tg:
    u = tg.create_task(get_user(i)); f = tg.create_task(get_feed(i))
print(u.result(), f.result())</pre>
<p><code>TaskGroup</code>, from version 3.11, also takes care of failure: if one task fails, the others are cancelled and don't keep running in the background. And in C#:</p>
<pre>// C#
var userT = GetUserAsync(id); var feedT = GetFeedAsync(id);
await Task.WhenAll(userT, feedT);</pre>
<p>The tasks start on the first line, and <code>WhenAll</code> only waits.</p>
<p>Parallelize only what is truly independent. If <code>getOrders</code> needs <code>user.id</code>, it has to wait. It helps to draw the request as a graph of dependencies: the latency is the longest path, the <em>critical path</em>, and not the sum.</p>
<blockquote>💡 Real world: fan-out also multiplies the risk of a slow answer, because the page is as slow as the slowest of its N calls. With 10 calls, each with a 1% chance of taking 1 s, ~10% of the pages take 1 s. Add a timeout per call and a graceful fallback (<code>allSettled</code>).</blockquote>
<p>That was a mistake in speed. The next ones are mistakes in correctness.</p>`,
        he: `<p>הנה הדף האיטי, ואחריו אותו דף אחרי תיקון. שלוש הקריאות לא צריכות את התוצאות זו של זו. הסתכל <em>מתי</em> כל קריאה מתחילה:</p>
<pre>// 3 independent calls, 100 ms each
const user  = await getUser(id);       // 100 ms
const feed  = await getFeed(id);       // +100 ms
const promo = await getPromo(id);      // +100 ms  =&gt; 300 ms total

// start all, then wait: ~100 ms
const [user, feed, promo] = await Promise.all([getUser(id), getFeed(id), getPromo(id)]);

// one failure shouldn't kill the page? allSettled:
const results = await Promise.allSettled([getUser(id), getFeed(id), getPromo(id)]);
// [{status:'fulfilled', value}, {status:'rejected', reason}, ...]</pre>
<p>בגרסה הראשונה הקריאה השנייה מתחילה רק אחרי שהראשונה נגמרת, ולכן הזמנים מצטברים ל-300 ms. בשנייה כל השלוש מתחילות מיד, ואתה מחכה לאיטית ביותר, בערך 100 ms. הפונקציה <code>Promise.all</code> נכשלת ברגע שאחת מהן נכשלת. אם הדף יכול לחיות בלי חלק אחד, <code>allSettled</code> נותנת לך את התוצאה של כל קריאה בנפרד.</p>
<p>אותו רעיון קיים ב-Python:</p>
<pre># Python
user, feed, promo = await asyncio.gather(get_user(i), get_feed(i), get_promo(i))
# 3.11+: structured concurrency — if one fails, the others are cancelled
async with asyncio.TaskGroup() as tg:
    u = tg.create_task(get_user(i)); f = tg.create_task(get_feed(i))
print(u.result(), f.result())</pre>
<p>ב-<code>TaskGroup</code>, מגרסה 3.11, יש גם טיפול בכשל: אם task אחד נכשל, האחרים מבוטלים ולא ממשיכים לרוץ ברקע. וב-C#:</p>
<pre>// C#
var userT = GetUserAsync(id); var feedT = GetFeedAsync(id);
await Task.WhenAll(userT, feedT);</pre>
<p>ה-tasks מתחילים בשורה הראשונה, ו-<code>WhenAll</code> רק מחכה.</p>
<p>הרץ במקביל רק מה שבאמת בלתי תלוי. אם <code>getOrders</code> צריך את <code>user.id</code>, הוא חייב לחכות. עוזר לצייר את הבקשה כגרף של תלויות: ה-latency הוא הנתיב הארוך ביותר, ה-<em>critical path</em>, ולא הסכום.</p>
<blockquote>💡 מהשטח: fan-out גם מכפיל את הסיכון לתשובה איטית, כי הדף איטי כמו האיטית מבין N הקריאות שלו. עם 10 קריאות, שלכל אחת סיכוי של 1% לקחת שנייה, בערך 10% מהדפים ייקחו שנייה. הוסף timeout לכל קריאה ו-fallback עדין (<code>allSettled</code>).</blockquote>
<p>זאת הייתה טעות במהירות. הבאות הן טעויות בנכונות.</p>`
      }
    },
    {
      h: { en: "Traps #2-#6: lost errors, frozen loops and a deadlock", he: "מלכודות #2-#6: שגיאות אבודות, loops קפואים ו-deadlock" },
      body: {
        en: `<p>These five all pass code review easily, because the code looks fine:</p>
<ul>
<li><strong>#2, a forgotten await.</strong> <code>saveAudit(evt);</code> starts the work and nobody waits for it. Errors vanish, the response is sent before the write, and tests fail once in a while. A linter catches it (<code>@typescript-eslint/no-floating-promises</code>), and Python warns "coroutine was never awaited".</li>
<li><strong>#3, async inside forEach.</strong> <code>items.forEach(async i =&gt; await save(i))</code> waits for nothing, because <code>forEach</code> ignores the promises. Write <code>for (const i of items) await save(i)</code> to go one by one, or <code>await Promise.all(items.map(save))</code> to run them together (with a limit, as we'll see in the next section).</li>
<li><strong>#4, unhandled rejections.</strong> Since Node 15 they <em>crash the process</em> by default. Every promise needs an owner that awaits it or catches its error.</li>
<li><strong>#5, blocking inside async.</strong> <code>time.sleep</code>, a synchronous DB driver, <code>fs.readFileSync</code> or heavy CPU work. The function is declared async, and the loop is still frozen. <a href="#/lesson/pr-event-loop">The event loop lesson</a> explains why.</li>
<li><strong>#6, sync-over-async.</strong> In C#, calling <code>.Result</code> or <code>.Wait()</code> on a Task instead of awaiting it.</li>
</ul>
<p>The last one can stop an application completely. In classic ASP.NET and on the UI thread of WinForms/WPF there is a SynchronizationContext, which makes the continuation of a task return to the original thread. With <code>.Result</code> that thread is blocked, waiting for the task. The task needs the same thread in order to finish. Each waits for the other, and that's a deadlock:</p>
<pre>// C# — deadlocks on a UI thread / classic ASP.NET
public string Get() =&gt; GetAsync().Result;            // ❌
public async Task&lt;string&gt; Get() =&gt; await GetAsync(); // ✅</pre>
<p>The fix is in the second line: "async all the way down", with <code>await</code> at every level. In libraries add <code>ConfigureAwait(false)</code>, which says that you don't need to return to the original thread. ASP.NET Core has no such context, so there is no deadlock there, but <code>.Result</code> still holds a thread for nothing, and under load you get <strong>thread-pool starvation</strong>.</p>
<p>The first file is fixed. Now to the second one, with the 100,000 requests.</p>`,
        he: `<p>חמש אלה עוברות code review בקלות, כי הקוד נראה תקין:</p>
<ul>
<li><strong>#2, שכחת await.</strong> <code>saveAudit(evt);</code> מתחיל את העבודה ואף אחד לא מחכה לה. שגיאות נעלמות, התשובה נשלחת לפני הכתיבה, וטסטים נכשלים מדי פעם. linter תופס את זה (<code>@typescript-eslint/no-floating-promises</code>), ו-Python מזהיר "coroutine was never awaited".</li>
<li><strong>#3, async בתוך forEach.</strong> <code>items.forEach(async i =&gt; await save(i))</code> לא מחכה לכלום, כי <code>forEach</code> מתעלם מה-promises. כתוב <code>for (const i of items) await save(i)</code> כדי ללכת אחד אחד, או <code>await Promise.all(items.map(save))</code> כדי להריץ את כולם יחד (עם הגבלה, כמו שנראה בחלק הבא).</li>
<li><strong>#4, rejections לא מטופלים.</strong> מאז Node 15 הם <em>מפילים את ה-process</em> כברירת מחדל. לכל promise צריך להיות בעלים שעושה לו await או תופס את השגיאה שלו.</li>
<li><strong>#5, חסימה בתוך async.</strong> <code>time.sleep</code>, או driver סינכרוני ל-DB, או <code>fs.readFileSync</code>, או עבודת CPU כבדה. הפונקציה מוגדרת async, וה-loop עדיין קפוא. <a href="#/lesson/pr-event-loop">השיעור על ה-event loop</a> מסביר למה.</li>
<li><strong>#6, קוד sync-over-async.</strong> ב-C#, לקרוא ל-<code>.Result</code> או ל-<code>.Wait()</code> על Task במקום לעשות לו await.</li>
</ul>
<p>האחרונה יכולה לעצור אפליקציה לגמרי. ב-ASP.NET הקלאסי וב-UI thread של WinForms/WPF יש SynchronizationContext, שגורם להמשך של task לחזור ל-thread המקורי. עם <code>.Result</code> ה-thread הזה חסום ומחכה ל-task. ה-task צריך את אותו thread כדי לסיים. כל אחד מחכה לשני, וזה deadlock:</p>
<pre>// C# — deadlocks on a UI thread / classic ASP.NET
public string Get() =&gt; GetAsync().Result;            // ❌
public async Task&lt;string&gt; Get() =&gt; await GetAsync(); // ✅</pre>
<p>התיקון נמצא בשורה השנייה: "async all the way down", כלומר <code>await</code> בכל רמה. בספריות הוסף <code>ConfigureAwait(false)</code>, שאומר שלא צריך לחזור ל-thread המקורי. ב-ASP.NET Core אין context כזה, ולכן אין שם deadlock, אבל <code>.Result</code> עדיין מחזיק thread לחינם, ותחת עומס מקבלים <strong>thread-pool starvation</strong>.</p>
<p>הקובץ הראשון תוקן. עכשיו לשני, עם 100,000 הבקשות.</p>`
      }
    },
    {
      h: { en: "How much at once? Limits and backpressure", he: "כמה בבת אחת? הגבלה ו-backpressure" },
      body: {
        en: `<p><code>await Promise.all(urls.map(fetch))</code> over 100k URLs tries to open 100k sockets at once. You run out of file descriptors, you hit a rate limit, or you launch a DDoS on your own dependency. Concurrency must be <strong>bounded</strong>. The next sample does it in three languages. In each one, find the number 20 and what holds it:</p>
<pre>// JS: p-limit (or a hand-rolled worker pool)
import pLimit from 'p-limit';
const limit = pLimit(20);                         // max 20 in flight
await Promise.all(urls.map(u =&gt; limit(() =&gt; fetch(u))));

# Python: semaphore
sem = asyncio.Semaphore(20)
async def fetch_one(u):
    async with sem:
        return await client.get(u)
await asyncio.gather(*(fetch_one(u) for u in urls))

// Go: buffered channel as a semaphore
sem := make(chan struct{}, 20)
for _, u := range urls { sem &lt;- struct{}{}; go func(u string){ defer func(){ &lt;-sem }(); get(u) }(u) }</pre>
<p>In JS it's a helper library, in Python a semaphore, and in Go a channel with 20 slots. The mechanism is the same: 20 permits exist, each request takes one before it starts and returns it when it ends, and number 21 waits.</p>
<p>Why 20? Take the number from the budget of the other side, not from your appetite. If the API allows 50 req/s and each call takes 200 ms, Little's Law gives 50 × 0.2 = ~10 calls in flight, and anything above that only waits or gets refused.</p>
<p>A limit protects the other side. <strong>Backpressure</strong> protects you: it's the way a consumer tells a producer "slow down". Streams have it built in: <code>stream.pipeline</code> and <code>highWaterMark</code> in Node, <code>request(n)</code> in Reactive Streams, flow control in gRPC, and Kafka consumers that pull at their own pace. Without it, the in-memory queue between a fast producer and a slow consumer grows until OOM. When the queue is full you have three options: block the producer, drop work (load shedding), or write to durable storage, meaning a real queue.</p>
<p>Now everything runs at a reasonable pace. But what if nobody is waiting for the result anymore?</p>`,
        he: `<p>הקריאה <code>await Promise.all(urls.map(fetch))</code> על 100k כתובות מנסה לפתוח 100k sockets בבת אחת. נגמרים לך ה-file descriptors, או שאתה פוגש rate limit, או שאתה עושה DDoS לתלות של עצמך. ה-concurrency חייב להיות <strong>מוגבל</strong>. הדוגמה הבאה עושה את זה בשלוש שפות. בכל אחת, מצא את המספר 20 ומי מחזיק אותו:</p>
<pre>// JS: p-limit (or a hand-rolled worker pool)
import pLimit from 'p-limit';
const limit = pLimit(20);                         // max 20 in flight
await Promise.all(urls.map(u =&gt; limit(() =&gt; fetch(u))));

# Python: semaphore
sem = asyncio.Semaphore(20)
async def fetch_one(u):
    async with sem:
        return await client.get(u)
await asyncio.gather(*(fetch_one(u) for u in urls))

// Go: buffered channel as a semaphore
sem := make(chan struct{}, 20)
for _, u := range urls { sem &lt;- struct{}{}; go func(u string){ defer func(){ &lt;-sem }(); get(u) }(u) }</pre>
<p>ב-JS זאת ספריית עזר, ב-Python זה semaphore, וב-Go זה channel עם 20 מקומות. המנגנון זהה: קיימים 20 אישורים, כל בקשה לוקחת אחד לפני שהיא מתחילה ומחזירה אותו כשהיא נגמרת, ומספר 21 מחכה.</p>
<p>למה 20? קח את המספר מהתקציב של הצד השני, לא מהתיאבון שלך. אם ה-API מאפשר 50 בקשות בשנייה וכל קריאה לוקחת 200 ms, חוק Little נותן <code>50 × 0.2</code>, כלומר בערך 10 קריאות באוויר, וכל מה שמעל זה רק מחכה או נדחה.</p>
<p>הגבלה מגינה על הצד השני. <strong>Backpressure</strong> מגן עליך: זאת הדרך של consumer להגיד ל-producer "תאט". ב-streams זה מובנה: <code>stream.pipeline</code> ו-<code>highWaterMark</code> ב-Node, <code>request(n)</code> ב-Reactive Streams, flow control ב-gRPC, ו-consumers של Kafka שמושכים בקצב שלהם. בלי זה, התור בזיכרון בין producer מהיר ל-consumer איטי גדל עד OOM. כשהתור מלא יש שלוש אפשרויות: לחסום את ה-producer, לזרוק עבודה (load shedding), או לכתוב לאחסון עמיד, כלומר לתור אמיתי.</p>
<p>עכשיו הכול רץ בקצב סביר. ומה אם אף אחד כבר לא מחכה לתוצאה?</p>`
      }
    },
    {
      h: { en: "Knowing when to stop: timeouts and cancellation", he: "לדעת מתי לעצור: timeouts וביטול" },
      body: {
        en: `<p>A user closes the tab, and the gateway gives up after 5 s. Your service doesn't know that, and keeps running 3 DB queries for nobody. Every async call needs a deadline, and a way to hear "stop". Each language has an object that carries this message. Find it in the four parts of the sample:</p>
<pre>// JS: AbortController (fetch, Node streams and timers support it)
const res = await fetch(url, { signal: AbortSignal.timeout(2000) });  // throws TimeoutError

# Python
async with asyncio.timeout(2):          # 3.11+
    data = await client.get(url)

// C#: CancellationToken flows through the whole call chain
using var cts = CancellationTokenSource.CreateLinkedTokenSource(httpContext.RequestAborted);
cts.CancelAfter(TimeSpan.FromSeconds(2));
await db.QueryAsync(sql, cancellationToken: cts.Token);

// Go: context.Context — the gold standard
ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second); defer cancel()
row := db.QueryRowContext(ctx, q)</pre>
<p>In JS it's the <code>signal</code>, in Python the block of <code>asyncio.timeout</code> (3.11+), in C# the <code>CancellationToken</code>, and in Go the <code>ctx</code>. The C# and Go examples do something extra: they connect your 2 seconds with the request of the user. If the browser disconnects first, the query is cancelled too.</p>
<p>When a service calls a service, <strong>pass the deadline on</strong> and don't start a new one. If your caller has 800 ms left, your downstream calls get at most 800 ms minus the time you need yourself. gRPC does this for you, with the <code>grpc-timeout</code> header.</p>
<p>In <strong>structured concurrency</strong> child tasks belong to a scope. When the scope ends or one child fails, the rest are cancelled, and no orphan tasks are left running. Python's TaskGroup does this, and so do coroutineScope in Kotlin, errgroup in Go, and StructuredTaskScope in Java, which is still a preview feature in JDK 27.</p>
<p>Let's close the two files. The slow page starts its three calls together, gives each one a timeout, and shows what arrived. The job with 100,000 requests goes through a limiter whose size comes from the partner's rate limit, with a timeout per call and a list of failures to retry.</p>
<p>In one line: start together, limit the crowd, set a deadline, never block and never forget. The other side of these calls, with retries and circuit breakers, is in <a href="#/lesson/pr-third-party-deps">depending on third-party providers</a>. If you want to know how the partner's API counted you, read <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`,
        he: `<p>משתמש סוגר את הטאב, וה-gateway מוותר אחרי 5 שניות. השירות שלך לא יודע את זה, וממשיך להריץ 3 שאילתות DB בשביל אף אחד. כל קריאה אסינכרונית צריכה deadline, ודרך לשמוע "עצור". לכל שפה יש אובייקט שנושא את ההודעה הזאת. מצא אותו בארבעת החלקים של הדוגמה:</p>
<pre>// JS: AbortController (fetch, Node streams and timers support it)
const res = await fetch(url, { signal: AbortSignal.timeout(2000) });  // throws TimeoutError

# Python
async with asyncio.timeout(2):          # 3.11+
    data = await client.get(url)

// C#: CancellationToken flows through the whole call chain
using var cts = CancellationTokenSource.CreateLinkedTokenSource(httpContext.RequestAborted);
cts.CancelAfter(TimeSpan.FromSeconds(2));
await db.QueryAsync(sql, cancellationToken: cts.Token);

// Go: context.Context — the gold standard
ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second); defer cancel()
row := db.QueryRowContext(ctx, q)</pre>
<p>ב-JS זה ה-<code>signal</code>, ב-Python זה הבלוק של <code>asyncio.timeout</code> (מגרסה 3.11), ב-C# זה ה-<code>CancellationToken</code>, וב-Go זה ה-<code>ctx</code>. הדוגמאות של C# ושל Go עושות משהו נוסף: הן מחברות את 2 השניות שלך לבקשה של המשתמש. אם הדפדפן מתנתק קודם, גם השאילתה מתבטלת.</p>
<p>כששירות קורא לשירות, <strong>העבר את ה-deadline הלאה</strong> ואל תתחיל אחד חדש. אם ל-caller שלך נשארו 800 ms, הקריאות שלך ל-downstream מקבלות לכל היותר 800 ms, פחות הזמן שאתה צריך בעצמך. gRPC עושה את זה בשבילך, עם ה-header <code>grpc-timeout</code>.</p>
<p>ב-<strong>structured concurrency</strong> כל task ילד שייך ל-scope. כשה-scope נגמר או שילד אחד נכשל, השאר מבוטלים, ולא נשארים tasks יתומים שממשיכים לרוץ. ככה עובדים TaskGroup ב-Python, coroutineScope ב-Kotlin, errgroup ב-Go וגם StructuredTaskScope ב-Java, שב-JDK 27 הוא עדיין preview feature.</p>
<p>נסגור את שני הקבצים. הדף האיטי מתחיל את שלוש הקריאות יחד, נותן לכל אחת timeout, ומציג את מה שהגיע. ה-job עם 100,000 הבקשות עובר דרך limiter שהגודל שלו נגזר מה-rate limit של השותף, עם timeout לכל קריאה ורשימה של כשלונות לניסיון חוזר.</p>
<p>במשפט אחד: מתחילים יחד, מגבילים את הקהל, קובעים deadline, לא חוסמים ולא שוכחים. הצד השני של הקריאות האלה, עם retries ו-circuit breakers, נמצא בשיעור על <a href="#/lesson/pr-third-party-deps">תלות בספקים חיצוניים</a>. אם אתה רוצה לדעת איך ה-API של השותף ספר אותך, קרא על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`
      }
    }
  ],
  diagram: `sequential awaits (300 ms)              Promise.all / gather (100 ms)
t=0     100     200     300            t=0     100
|getUser|                               |getUser |
        |getFeed|                       |getFeed |
                |getPromo|              |getPromo|
                         -> render               -> render

what await does to the thread:
thread: [run f() until await]──free──[other requests...]──free──[resume f() with result]
f():    state0 ──await──── (locals + resume point saved on heap) ────► state1 ──► return`,
  handsOn: [
    { cmd: "node -e \"const s=ms=>new Promise(r=>setTimeout(r,ms));(async()=>{console.time('seq');await s(300);await s(300);console.timeEnd('seq');console.time('all');await Promise.all([s(300),s(300)]);console.timeEnd('all')})()\"", what: { en: "Measure sequential awaits (~600 ms) vs Promise.all (~300 ms).", he: "למדוד awaits סדרתיים (~600 ms) מול Promise.all (~300 ms)." } },
    { cmd: "python -c \"import asyncio,time;exec('async def m():\\n t=time.time()\\n await asyncio.gather(*[asyncio.sleep(1) for _ in range(10000)])\\n print(round(time.time()-t,2),\\\"s for 10k tasks\\\")');asyncio.run(m())\"", what: { en: "10,000 concurrent coroutines finish in ~1 s on one thread.", he: "10,000 coroutines במקביל מסתיימים תוך ~שנייה על thread אחד." } },
    { cmd: "node -e \"Promise.reject(new Error('nobody caught me'))\"; echo exit=$?", what: { en: "See an unhandled rejection crash Node (exit code 1).", he: "לראות rejection לא מטופל מפיל את Node (exit code 1)." } },
    { cmd: "python -X dev -c \"import asyncio;exec('async def f(): pass\\nasync def m(): f()');asyncio.run(m())\"", what: { en: "Python warns 'coroutine was never awaited' — the forgotten-await bug.", he: "Python מזהיר 'coroutine was never awaited' — הבאג של await שנשכח." } }
  ],
  mnemonic: {
    en: "Start together, await together, limit the crowd, set a deadline, never block, never forget.",
    he: "מתחילים יחד, מחכים יחד, מגבילים את הקהל, קובעים deadline, לא חוסמים, לא שוכחים."
  },
  pitfalls: [
    { en: "Awaiting independent calls one by one — latency becomes the sum instead of the max.", he: "לעשות await לקריאות בלתי תלויות אחת אחרי השנייה — ה-latency הופך לסכום במקום למקסימום." },
    { en: "Unbounded Promise.all over a big list — thousands of sockets, rate limits, OOM. Always cap concurrency.", he: "Promise.all לא מוגבל על רשימה גדולה — אלפי sockets, rate limits, OOM. תמיד להגביל concurrency." },
    { en: "Calling .Result/.Wait() on Tasks in C# — deadlocks with a sync context, thread-pool starvation without one.", he: "לקרוא ל-.Result/.Wait() על Tasks ב-C# — deadlock עם sync context, ו-thread-pool starvation בלעדיו." },
    { en: "No timeouts/cancellation — abandoned requests keep consuming DB and downstream capacity during an incident, making it worse.", he: "בלי timeouts/ביטול — בקשות נטושות ממשיכות לצרוך DB ו-downstream בזמן תקלה ומחמירות אותה." }
  ],
  interview: [
    { q: { en: "Does async/await make code run in parallel?", he: "האם async/await גורם לקוד לרוץ במקביל?" },
      a: { en: "No. It makes waiting non-blocking: at each await the function suspends and the thread serves other work. Concurrency comes from starting several operations before awaiting them (Promise.all, gather, WhenAll). True CPU parallelism still needs multiple threads or processes; in JS/Python, async usually runs on a single thread.", he: "לא. הוא הופך המתנה ללא-חוסמת: בכל await הפונקציה מושהית וה-thread משרת עבודה אחרת. Concurrency מגיע מלהתחיל כמה פעולות לפני שעושים להן await (Promise.all, gather, WhenAll). Parallelism אמיתי של CPU עדיין דורש כמה threads או processes; ב-JS/Python, async בדרך כלל רץ על thread אחד." } },
    { q: { en: "You need to call an external API for 50,000 records. How do you write it?", he: "צריך לקרוא ל-API חיצוני עבור 50,000 רשומות. איך תכתוב את זה?" },
      a: { en: "Bounded concurrency (semaphore/p-limit/worker pool) sized from the API's rate limit and latency; a per-call timeout and retries with backoff+jitter on retryable errors only; idempotent requests so retries are safe; allSettled-style collection of failures into a retry list or DLQ; checkpointed progress so a crash resumes instead of restarting; and if it recurs, push the records to a queue and let workers consume at a controlled rate.", he: "concurrency מוגבל (semaphore/p-limit/worker pool) לפי ה-rate limit וה-latency של ה-API; timeout לכל קריאה ו-retries עם backoff+jitter רק על שגיאות שמותר לנסות שוב; בקשות אידמפוטנטיות כדי ש-retries יהיו בטוחים; איסוף כשלונות בסגנון allSettled לרשימת retry או DLQ; checkpoint של התקדמות כדי שקריסה תמשיך ולא תתחיל מחדש; ואם זה חוזר, לדחוף את הרשומות לתור ולתת ל-workers לצרוך בקצב מבוקר." } }
  ],
  quiz: [
    { q: { en: "Three independent 200 ms calls awaited one after another take about:", he: "שלוש קריאות בלתי תלויות של 200 ms עם await אחת אחרי השנייה לוקחות בערך:" },
      options: [ { en: "200 ms", he: "200 ms" }, { en: "600 ms", he: "600 ms" }, { en: "67 ms", he: "67 ms" }, { en: "400 ms", he: "400 ms" } ],
      answer: 1, explain: { en: "Sequential awaits add up. Promise.all would be ~200 ms.", he: "awaits סדרתיים מצטברים. Promise.all היה לוקח ~200 ms." } },
    { q: { en: "items.forEach(async i =&gt; await save(i)); console.log('done') — when does 'done' print?", he: "items.forEach(async i =&gt; await save(i)); console.log('done') — מתי 'done' מודפס?" },
      options: [ { en: "After all saves", he: "אחרי כל השמירות" }, { en: "Before the saves finish", he: "לפני שהשמירות מסתיימות" }, { en: "Never", he: "אף פעם" }, { en: "After the first save", he: "אחרי השמירה הראשונה" } ],
      answer: 1, explain: { en: "forEach ignores the returned promises.", he: "forEach מתעלם מה-promises שמוחזרים." } },
    { q: { en: "Why does task.Result deadlock in a classic ASP.NET or UI app?", he: "למה task.Result עושה deadlock באפליקציית ASP.NET קלאסית או UI?" },
      options: [ { en: "The GC pauses", he: "ה-GC עוצר" }, { en: "The blocked thread is the one the continuation needs to resume on", he: "ה-thread החסום הוא בדיוק זה שההמשך צריך כדי לרוץ" }, { en: "Tasks can't return values", he: "Tasks לא יכולים להחזיר ערכים" }, { en: "The thread pool is empty", he: "ה-thread pool ריק" } ],
      answer: 1, explain: { en: "The SynchronizationContext posts the continuation to the blocked thread — a circular wait.", he: "ה-SynchronizationContext שולח את ההמשך ל-thread החסום — המתנה מעגלית." } },
    { q: { en: "Best tool to keep at most 20 outbound calls in flight in asyncio?", he: "הכלי הכי טוב לשמור לכל היותר 20 קריאות יוצאות באוויר ב-asyncio?" },
      options: [ { en: "asyncio.Semaphore(20)", he: "asyncio.Semaphore(20)" }, { en: "time.sleep between calls", he: "time.sleep בין קריאות" }, { en: "threading.Lock", he: "threading.Lock" }, { en: "A longer timeout", he: "timeout ארוך יותר" } ],
      answer: 0, explain: { en: "A semaphore bounds concurrency without blocking the loop.", he: "Semaphore מגביל concurrency בלי לחסום את ה-loop." } }
  ],
  related: ["pr-event-loop", "pr-concurrency-parallelism", "pr-third-party-deps", "pr-rate-limiters", "arch-resilience", "staff-queueing-tail-latency"]
});

INFRA.lessons.push({
  id: "pr-garbage-collection",
  track: "principal",
  order: 43,
  icon: "🗑️",
  level: 3,
  minutes: 17,
  title: { en: "Garbage Collection: Memory, Pauses and Leaks", he: "Garbage Collection: זיכרון, עצירות ודליפות" },
  tldr: {
    en: "GC trades CPU and pause time for not having to free memory yourself; most objects die young, so runtimes split the heap into generations — and in containers, the heap limit must fit under the cgroup limit or the kernel kills you before the GC can help.",
    he: "GC מחליף CPU וזמן עצירה בכך שלא צריך לשחרר זיכרון בעצמך; רוב האובייקטים מתים צעירים, אז ה-runtimes מחלקים את ה-heap לדורות — ובקונטיינרים, מגבלת ה-heap חייבת להיכנס מתחת למגבלת ה-cgroup, אחרת ה-kernel הורג אותך לפני שה-GC מספיק לעזור."
  },
  intro: {
    en: `<p>A Java pod restarts every few hours. The application log ends in the middle of a normal line: no exception, no OutOfMemoryError, nothing. <code>kubectl describe</code> shows exit code 137. Somebody raises the memory limit, and the restarts come later but don't stop. On another service nothing restarts, but the p99 jumps now and then for no visible reason.</p>
<p>Both stories lead to the garbage collector, the part of the runtime that frees memory for you. It works well enough that most of the time you can forget it exists, until it meets a container limit or a leak. In this lesson we see how a GC decides what to delete, which one each language gives you, why the kernel kills a pod that "still has heap", and how to find a leak in a language that isn't supposed to have any. At the end you'll be able to investigate both services.</p>`,
    he: `<p>pod של Java עושה restart כל כמה שעות. הלוג של האפליקציה נגמר באמצע שורה רגילה: בלי exception, בלי OutOfMemoryError, כלום. <code>kubectl describe</code> מראה exit code 137. מישהו מגדיל את מגבלת הזיכרון, וה-restarts מגיעים מאוחר יותר אבל לא נעלמים. בשירות אחר אין restarts, אבל ה-p99 קופץ מדי פעם בלי סיבה נראית לעין.</p>
<p>שני הסיפורים מובילים אל ה-garbage collector, החלק ב-runtime שמשחרר זיכרון בשבילך. הוא עובד מספיק טוב כדי שרוב הזמן תשכח שהוא קיים, עד שהוא פוגש מגבלה של קונטיינר או leak. בשיעור הזה נראה איך GC מחליט מה למחוק, איזה GC נותנת לך כל שפה, למה ה-kernel הורג pod ש"עוד יש לו heap", ואיך מוצאים leak בשפה שלא אמורים להיות בה כאלה. בסוף תוכל לחקור את שני השירותים.</p>`
  },
  analogy: {
    en: "The heap is an office. Manual memory (C) is everyone cleaning their own desk — fast, but someone always forgets (leak) or throws out a file a colleague still uses (use-after-free). Reference counting is a sticky note on every file saying how many people use it; at zero it goes to the bin — but two files pointing at each other never reach zero. Tracing GC is the cleaning crew: they start from the people at their desks (roots), follow every file they're holding and every file those reference, and bin everything unreached. Generational GC knows that coffee cups (temporary objects) die within minutes while contracts live for years — so it cleans the kitchen every hour and the archive once a quarter. Stop-the-world is the crew asking everyone to freeze while they sweep.",
    he: "ה-heap הוא משרד. זיכרון ידני (C) זה שכל אחד מנקה את השולחן שלו — מהיר, אבל תמיד מישהו שוכח (leak) או זורק קובץ שעמית עוד משתמש בו (use-after-free). Reference counting זה פתק דביק על כל קובץ שאומר כמה אנשים משתמשים בו; באפס הוא הולך לפח — אבל שני קבצים שמצביעים אחד על השני אף פעם לא מגיעים לאפס. Tracing GC זה צוות הניקיון: הם מתחילים מהאנשים שיושבים ליד השולחנות (roots), עוקבים אחרי כל קובץ שהם מחזיקים וכל קובץ שהוא מפנה אליו, וזורקים כל מה שלא הגיעו אליו. GC דורי יודע שכוסות קפה (אובייקטים זמניים) מתות תוך דקות וחוזים חיים שנים — אז הוא מנקה את המטבח כל שעה ואת הארכיון פעם ברבעון. Stop-the-world זה צוות הניקיון שמבקש מכולם לקפוא בזמן שהם מטאטאים."
  },
  sections: [
    {
      h: { en: "Who frees the memory? Four answers", he: "מי משחרר את הזיכרון? ארבע תשובות" },
      body: {
        en: `<p>A program keeps data in two places. The <strong>stack</strong> holds the frames of the functions that are running now: local variables and return addresses. It's small (~1-8 MB by default), each thread has its own, and it cleans itself when a function returns. The <strong>heap</strong> holds everything that has to live longer than one call, or whose size isn't known in advance. Nobody cleans that automatically, so someone must decide when an object is no longer needed.</p>
<p>Languages answer this in four ways. In the last column, look at what each answer costs, because none is free:</p>
<table>
<tr><th>Strategy</th><th>Languages</th><th>Pros</th><th>Cons</th></tr>
<tr><td>Manual <code>malloc/free</code></td><td>C</td><td>Full control, zero runtime</td><td>Leaks, double free, use-after-free (~70% of Chrome/Microsoft CVEs are memory-safety bugs)</td></tr>
<tr><td>Ownership / RAII</td><td>Rust, C++ (smart pointers)</td><td>Deterministic, no pauses, freed at scope end</td><td>Learning curve (borrow checker), cycles need Weak/Rc care</td></tr>
<tr><td>Reference counting</td><td>Python (CPython), Swift/ObjC (ARC), PHP</td><td>Immediate freeing, predictable</td><td>Cycles leak (Python adds a cycle collector), counter updates cost CPU/cache</td></tr>
<tr><td>Tracing GC</td><td>Java, C#, Go, JS, Ruby, Erlang</td><td>Handles cycles, fast allocation, safe</td><td>Pauses, CPU overhead, needs memory headroom (often 2-3× live data)</td></tr>
</table>
<p>The rest of the lesson is about the last row, <strong>tracing GC</strong>, because most of the services you'll operate run on it. Note its price: pauses, CPU, and spare memory.</p>
<p>One optimization blurs the line between stack and heap. If Go or the JVM can prove that a pointer never leaves the function, the object doesn't need the heap, and it costs the GC nothing. This is called escape analysis, and <code>go build -gcflags=-m</code> shows what escaped.</p>
<p>For everything that did go to the heap, how does the collector know what is still needed?</p>`,
        he: `<p>תוכנית שומרת נתונים בשני מקומות. ה-<strong>stack</strong> מחזיק את ה-frames של הפונקציות שרצות עכשיו: משתנים מקומיים וכתובות חזרה. הוא קטן (ברירת המחדל היא 1-8 MB בערך), לכל thread יש אחד משלו, והוא מתנקה לבד כשפונקציה חוזרת. ה-<strong>heap</strong> מחזיק כל מה שצריך לחיות יותר מקריאה אחת, או שהגודל שלו לא ידוע מראש. אותו אף אחד לא מנקה אוטומטית, ולכן מישהו צריך להחליט מתי אובייקט כבר לא נחוץ.</p>
<p>לשפות יש ארבע תשובות לזה. בעמודה האחרונה, הסתכל כמה עולה כל תשובה, כי אף אחת לא בחינם:</p>
<table>
<tr><th>אסטרטגיה</th><th>שפות</th><th>יתרונות</th><th>חסרונות</th></tr>
<tr><td>ידני <code>malloc/free</code></td><td>C</td><td>שליטה מלאה, אפס runtime</td><td>Leaks, double free, use-after-free (~70% מה-CVEs של Chrome/Microsoft הם באגי memory safety)</td></tr>
<tr><td>Ownership / RAII</td><td>Rust, C++ (smart pointers)</td><td>דטרמיניסטי, בלי עצירות, משוחרר בסוף ה-scope</td><td>עקומת למידה (borrow checker), מעגלים דורשים זהירות עם Weak/Rc</td></tr>
<tr><td>Reference counting</td><td>Python (CPython), Swift/ObjC (ARC), PHP</td><td>שחרור מיידי וצפוי</td><td>מעגלים דולפים (Python מוסיף cycle collector), עדכוני counters עולים CPU/cache</td></tr>
<tr><td>Tracing GC</td><td>Java, C#, Go, JS, Ruby, Erlang</td><td>מטפל במעגלים, הקצאה מהירה, בטוח</td><td>עצירות, תקורת CPU, צריך מרווח זיכרון (לרוב פי 2-3 מהמידע החי)</td></tr>
</table>
<p>שאר השיעור עוסק בשורה האחרונה, <strong>tracing GC</strong>, כי רוב השירותים שתתפעל רצים עליה. שים לב למחיר שלה: עצירות, CPU, וזיכרון פנוי.</p>
<p>אופטימיזציה אחת מטשטשת את הגבול בין stack ל-heap. אם Go או ה-JVM מצליחים להוכיח ש-pointer לא יוצא מהפונקציה, האובייקט לא צריך את ה-heap, והוא לא עולה ל-GC כלום. לזה קוראים escape analysis, ו-<code>go build -gcflags=-m</code> מראה מה ברח.</p>
<p>ומה שכן הגיע ל-heap, איך ה-collector יודע מה ממנו עדיין נחוץ?</p>`
      }
    },
    {
      h: { en: "How the collector thinks: reach, sweep, and bet on the young", he: "איך ה-collector חושב: להגיע, לטאטא, ולהמר על הצעירים" },
      body: {
        en: `<p>It doesn't look for garbage. It looks for what is alive, and everything else is garbage. The search starts from the <strong>roots</strong>: thread stacks, registers and static or global variables. Whatever can be reached from them is alive. Two objects that point only at each other can't be reached, so a cycle is no problem.</p>
<p>After marking the living, there are three ways to free the rest. They differ in what they leave behind:</p>
<ul>
<li><strong>Mark-sweep</strong> frees whatever wasn't marked. It's simple, but it leaves holes between the objects (fragmentation).</li>
<li><strong>Mark-compact</strong> also slides the living together. There are no holes, and allocating becomes just moving a pointer, but every reference to an object that moved has to be updated.</li>
<li><strong>Copying</strong> moves the living from "from-space" to "to-space" and drops the entire old area. The cost depends on the <em>live</em> objects and not on the garbage, so it's perfect when almost everything is dead.</li>
</ul>
<p>When is almost everything dead? Very often, it turns out. The <strong>generational hypothesis</strong> says that most objects die young: request DTOs, strings, temporary lists. So the heap is divided. A small <em>young generation</em> is collected often, by copying (a minor GC, ~1-10 ms), and what survives is promoted to the <em>old generation</em>, which is collected rarely (a major or full GC). A <em>write barrier</em> records pointers from old objects to young ones, so that a minor GC doesn't have to scan the entire old generation.</p>
<p>All of this is easy when the application is frozen. That freeze is called <strong>stop-the-world</strong>, and modern collectors do most of the work without it. In <strong>tri-color marking</strong> an object is white (not visited yet), grey (visited, its children are waiting) or black (done). The GC marks while the application (the "mutator") keeps running, and write barriers catch pointers that change on the way, so that a live object is never left white. That's how ZGC, Shenandoah, Go and V8 keep pauses in the low milliseconds.</p>
<blockquote>💡 Real world: GC has three dials: <strong>throughput</strong> (how much CPU is left for the app), <strong>latency</strong> (how long a pause is) and <strong>footprint</strong> (how much spare heap you need). Pick two. Batch jobs want throughput (Parallel GC), APIs want latency (G1/ZGC), and small containers want footprint (Serial, a lower GOGC).</blockquote>
<p>Each runtime chose its own combination.</p>`,
        he: `<p>הוא לא מחפש זבל. הוא מחפש את מה שחי, וכל השאר זבל. החיפוש מתחיל מה-<strong>roots</strong>: ה-stacks של ה-threads, הרגיסטרים והמשתנים הסטטיים או הגלובליים. כל מה שאפשר להגיע אליו מהם חי. לשני אובייקטים שמצביעים רק זה על זה אי אפשר להגיע, ולכן מעגל הוא לא בעיה.</p>
<p>אחרי שסימנו את החיים, יש שלוש דרכים לשחרר את השאר. ההבדל הוא במה שהן משאירות אחריהן:</p>
<ul>
<li><strong>Mark-sweep</strong> משחרר את מי שלא סומן. זה פשוט, אבל משאיר חורים בין האובייקטים (פרגמנטציה).</li>
<li><strong>Mark-compact</strong> גם מצמיד את החיים זה לזה. אין חורים, והקצאה היא רק הזזה של pointer, אבל צריך לעדכן כל הפניה לאובייקט שזז.</li>
<li><strong>Copying</strong> מעביר את החיים מ-"from-space" ל-"to-space" וזורק את כל האזור הישן. המחיר תלוי באובייקטים <em>החיים</em> ולא בזבל, ולכן זה מושלם כשכמעט הכול מת.</li>
</ul>
<p>מתי כמעט הכול מת? מתברר שלעתים קרובות מאוד. <strong>ההשערה הדורית</strong> אומרת שרוב האובייקטים מתים צעירים: DTOs של בקשה, strings, רשימות זמניות. לכן מחלקים את ה-heap. <em>הדור הצעיר</em> הקטן נאסף לעתים קרובות, בשיטת copying (קוראים לזה minor GC, והוא לוקח 1-10 ms בערך), ומי ששורד עובר ל<em>דור הוותיק</em>, שנאסף לעתים רחוקות (major או full GC). <em>Write barrier</em> רושם pointers מאובייקטים ותיקים לצעירים, כדי ש-minor GC לא יצטרך לסרוק את כל הדור הוותיק.</p>
<p>כל זה קל כשהאפליקציה קפואה. להקפאה הזאת קוראים <strong>stop-the-world</strong>, ו-collectors מודרניים עושים את רוב העבודה בלעדיה. ב-<strong>tri-color marking</strong> אובייקט הוא לבן (עוד לא ביקרו בו), אפור (ביקרו בו, והילדים שלו מחכים) או שחור (גמור). ה-GC מסמן בזמן שהאפליקציה (ה-"mutator") ממשיכה לרוץ, ו-write barriers תופסים pointers שמשתנים בדרך, כדי שאובייקט חי לא יישאר לבן. ככה ZGC, Shenandoah, Go ו-V8 שומרים על עצירות של מילישניות בודדות.</p>
<blockquote>💡 מהשטח: ל-GC יש שלושה כפתורים: <strong>throughput</strong> (כמה CPU נשאר לאפליקציה), <strong>latency</strong> (כמה ארוכה עצירה) ו-<strong>footprint</strong> (כמה heap פנוי צריך). בוחרים שניים. Batch jobs רוצים throughput (Parallel GC), APIs רוצים latency (G1/ZGC), וקונטיינרים קטנים רוצים footprint (Serial, או GOGC נמוך יותר).</blockquote>
<p>כל runtime בחר שילוב משלו.</p>`
      }
    },
    {
      h: { en: "The collectors you'll meet in production", he: "ה-collectors שתפגוש בפרודקשן" },
      body: {
        en: `<p>Find the row of the language you operate. The middle column says what you got, and the right one says what you can change:</p>
<table>
<tr><th>Runtime</th><th>Collectors / model</th><th>Key knobs</th></tr>
<tr><td><strong>JVM</strong></td><td>Serial (1 CPU/small heaps), Parallel (throughput), <strong>G1</strong> (default since 9, and since 27 also on small machines; region-based, pause target), <strong>ZGC</strong> (generational since 21, sub-ms pauses, TB heaps), Shenandoah</td><td><code>-XX:+UseZGC</code>, <code>-XX:MaxGCPauseMillis=200</code>, <code>-Xmx</code>/<code>-XX:MaxRAMPercentage=75</code>, <code>-Xlog:gc*</code></td></tr>
<tr><td><strong>.NET</strong></td><td>Generational gen0/gen1/gen2 + <strong>LOH</strong> (objects ≥ 85 KB, collected with gen2); Workstation vs <strong>Server GC</strong> (heap per core); background GC</td><td><code>DOTNET_gcServer=1</code>, <code>DOTNET_GCHeapHardLimit</code>, <code>DOTNET_GCHeapAffinitizeMask</code>, <code>DOTNET_GCConserveMemory</code></td></tr>
<tr><td><strong>Go</strong></td><td>Concurrent tri-color mark-sweep, non-moving, non-generational (the "Green Tea" version is the default since 1.26); pauses typically &lt; 1 ms</td><td><code>GOGC=100</code> (GC when heap grows 100% over live), <code>GOMEMLIMIT=900MiB</code> (soft limit, Go 1.19+)</td></tr>
<tr><td><strong>V8 (Node/Chrome)</strong></td><td>Young gen "Scavenger" (parallel copying), old gen Mark-Compact with concurrent/incremental marking (Orinoco)</td><td><code>--max-old-space-size=1536</code> (MB), <code>--max-semi-space-size</code>, <code>--trace-gc</code></td></tr>
<tr><td><strong>CPython</strong></td><td>Reference counting + generational cycle collector (<code>gc</code> module)</td><td><code>gc.freeze()</code> before fork (Instagram's copy-on-write trick), <code>gc.set_threshold</code></td></tr>
</table>
<p>Two details can trip you up. In .NET, a number in an environment variable such as <code>DOTNET_GCHeapHardLimit</code> is read as hexadecimal. And in the JVM, ZGC is generational by default since JDK 23. Only on JDK 21 and 22 do you add <code>-XX:+ZGenerational</code>.</p>
<p>Before you change any of these, look at what the GC reports. Here is one line from the JVM and one from Go, with a legend below each:</p>
<pre># JVM GC log line (G1) — read it like this:
[12.345s][info][gc] GC(87) Pause Young (Normal) (G1 Evacuation Pause) 812M-&gt;214M(1024M) 9.871ms
#                    ^#87   ^minor GC                                  before-&gt;after(heap)  ^pause

# Go: GODEBUG=gctrace=1
gc 14 @3.2s 2%: 0.021+1.8+0.015 ms clock, ... 48-&gt;49-&gt;24 MB, 50 MB goal, 8 P
#      ^time ^% CPU in GC  ^STW+concurrent+STW      heap before-&gt;after-&gt;live</pre>
<p>In the JVM line the heap went from 812M to 214M out of 1024M, and the application stood still for 9.871 ms. In the Go line, 2% of the CPU went to GC since the start. The three times in the middle are a short stop, concurrent work and another short stop, so only 0.036 ms of them were a pause. The live memory is 24 MB, and the goal, the heap size this cycle aimed for, was 50 MB.</p>
<p>These lines answer the question about the jumping p99: put them next to the latency graph and see if the times match. The restarting pod is a different case, because its GC log looks healthy to the end.</p>`,
        he: `<p>מצא את השורה של השפה שאתה מתפעל. העמודה האמצעית אומרת מה קיבלת, והאחרונה אומרת מה אפשר לשנות:</p>
<table>
<tr><th>Runtime</th><th>Collectors / מודל</th><th>כפתורים חשובים</th></tr>
<tr><td><strong>JVM</strong></td><td>Serial (CPU אחד/heaps קטנים), Parallel (throughput), <strong>G1</strong> (ברירת מחדל מאז 9, ומאז 27 גם במכונות קטנות; מבוסס regions, יעד עצירה), <strong>ZGC</strong> (דורי מאז 21, עצירות מתחת למילישנייה, heaps של TB), Shenandoah</td><td><code>-XX:+UseZGC</code>, <code>-XX:MaxGCPauseMillis=200</code>, <code>-Xmx</code>/<code>-XX:MaxRAMPercentage=75</code>, <code>-Xlog:gc*</code></td></tr>
<tr><td><strong>.NET</strong></td><td>דורי gen0/gen1/gen2 + <strong>LOH</strong> (אובייקטים ≥ 85 KB, נאספים עם gen2); Workstation מול <strong>Server GC</strong> (heap לכל ליבה); background GC</td><td><code>DOTNET_gcServer=1</code>, <code>DOTNET_GCHeapHardLimit</code>, <code>DOTNET_GCHeapAffinitizeMask</code>, <code>DOTNET_GCConserveMemory</code></td></tr>
<tr><td><strong>Go</strong></td><td>Mark-sweep tri-color מקבילי, לא מזיז, לא דורי (גרסת "Green Tea" היא ברירת המחדל מאז 1.26); עצירות בדרך כלל &lt; 1 ms</td><td><code>GOGC=100</code> (GC כשה-heap גדל ב-100% מעל החי), <code>GOMEMLIMIT=900MiB</code> (מגבלה רכה, Go 1.19+)</td></tr>
<tr><td><strong>V8 (Node/Chrome)</strong></td><td>דור צעיר "Scavenger" (copying מקבילי), דור ותיק Mark-Compact עם סימון מקבילי/אינקרמנטלי (Orinoco)</td><td><code>--max-old-space-size=1536</code> (MB), <code>--max-semi-space-size</code>, <code>--trace-gc</code></td></tr>
<tr><td><strong>CPython</strong></td><td>Reference counting + cycle collector דורי (מודול <code>gc</code>)</td><td><code>gc.freeze()</code> לפני fork (הטריק של Instagram ל-copy-on-write), <code>gc.set_threshold</code></td></tr>
</table>
<p>שני פרטים עלולים להכשיל אותך. ב-.NET, מספר במשתנה סביבה כמו <code>DOTNET_GCHeapHardLimit</code> נקרא כהקסדצימלי. וב-JVM, ה-ZGC הוא דורי כברירת מחדל מאז JDK 23. רק ב-JDK 21 וב-JDK 22 מוסיפים <code>-XX:+ZGenerational</code>.</p>
<p>לפני שאתה משנה משהו מאלה, הסתכל מה ה-GC מדווח. הנה שורה אחת מה-JVM ושורה אחת מ-Go, עם מקרא מתחת לכל אחת:</p>
<pre># JVM GC log line (G1) — read it like this:
[12.345s][info][gc] GC(87) Pause Young (Normal) (G1 Evacuation Pause) 812M-&gt;214M(1024M) 9.871ms
#                    ^#87   ^minor GC                                  before-&gt;after(heap)  ^pause

# Go: GODEBUG=gctrace=1
gc 14 @3.2s 2%: 0.021+1.8+0.015 ms clock, ... 48-&gt;49-&gt;24 MB, 50 MB goal, 8 P
#      ^time ^% CPU in GC  ^STW+concurrent+STW      heap before-&gt;after-&gt;live</pre>
<p>בשורה של ה-JVM ה-heap ירד מ-812M ל-214M, מתוך 1024M, והאפליקציה עמדה במקום 9.871 ms. בשורה של Go, 2% מה-CPU הלכו ל-GC מאז ההתחלה. שלושת הזמנים באמצע הם עצירה קצרה, עבודה במקביל ועוד עצירה קצרה, ולכן רק 0.036 ms מתוכם היו עצירה. הזיכרון החי הוא 24 MB, והיעד, גודל ה-heap שהמחזור הזה כיוון אליו, היה 50 MB.</p>
<p>השורות האלה עונות על השאלה של ה-p99 שקופץ: שים אותן ליד גרף ה-latency ובדוק אם הזמנים מתאימים. ה-pod שעושה restart הוא מקרה אחר, כי לוג ה-GC שלו נראה בריא עד הסוף.</p>`
      }
    },
    {
      h: { en: "Exit code 137: when the kernel gets there before the GC", he: "Exit code 137: כשה-kernel מגיע לפני ה-GC" },
      body: {
        en: `<p>The GC manages the heap. The kernel's cgroup limit counts <strong>everything</strong> the process uses: heap, metaspace and code cache, thread stacks, direct and off-heap buffers, native libraries and the runtime itself. Now set <code>-Xmx</code> equal to the container limit. The JVM sees free heap and grows happily, the native memory pushes the total over the line, and the kernel <strong>OOMKills</strong> the process with exit 137. The JVM never ran out of heap, so there is no OutOfMemoryError, no heap dump and nothing in the log. That's our first service.</p>
<p>The solution is to tell each runtime to stay below the limit. For a pod with 2Gi it looks like this. Notice that no number here is 2Gi:</p>
<pre># Kubernetes: limit 2Gi
# JVM (container-aware since 8u191/10): size heap as a % of the cgroup limit
JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -XX:+HeapDumpOnOutOfMemoryError"
# Go: soft limit below the cgroup limit, GC works harder as it approaches
GOMEMLIMIT=1800MiB
# Node: V8 doesn't read cgroups in older versions — set it explicitly (~75% of limit)
NODE_OPTIONS="--max-old-space-size=1536"
# .NET (Core 3+ is container-aware): default heap hard limit = 75% of the cgroup limit</pre>
<p>The rule of thumb is a heap of <strong>70-80%</strong> of the container limit, with memory requests equal to limits. Go is different: <code>GOMEMLIMIT</code> covers all the memory that the runtime manages and not only the heap, so it can be closer to the limit.</p>
<p>Alert on <em>two</em> numbers, the heap after a GC (the live set) and the working set of the container. If the heap is 95% full even after a full GC, either there is a leak or the pod is too small. In that state the GC works more and more for less and less. This is the "GC death spiral", which the JVM reports as <code>GC overhead limit exceeded</code> when 98% of the time goes to GC.</p>
<blockquote>⚠️ Production tip: CPU limits matter too. The JVM sizes its GC and JIT thread pools by the CPUs it sees, so a pod with <code>limits.cpu: 1</code> gets one GC thread, and up to JDK 26 it may silently get Serial GC (since JDK 27 the default is always G1). GC threads that are throttled make longer pauses. Check inside the pod: <code>java -XX:+PrintFlagsFinal -version | grep -E "UseSerialGC|UseG1GC|ParallelGCThreads"</code>.</blockquote>
<p>With the heap at 75%, a pod that is simply too tight stops restarting. If after a few days the memory climbs again, you have a leak.</p>`,
        he: `<p>ה-GC מנהל את ה-heap. מגבלת ה-cgroup של ה-kernel סופרת <strong>הכול</strong>: heap, metaspace ו-code cache, stacks של threads, buffers ישירים ו-off-heap, ספריות native וה-runtime עצמו. עכשיו קבע <code>-Xmx</code> ששווה למגבלת הקונטיינר. ה-JVM רואה heap פנוי וגדל בשמחה, הזיכרון ה-native דוחף את הסכום מעבר לקו, וה-kernel עושה ל-process <strong>OOMKill</strong> עם exit 137. ל-JVM מעולם לא נגמר ה-heap, ולכן אין OutOfMemoryError, אין heap dump ואין כלום בלוג. זה השירות הראשון שלנו.</p>
<p>הפתרון הוא להגיד לכל runtime להישאר מתחת למגבלה. ל-pod עם 2Gi זה נראה ככה. שים לב שאף מספר כאן הוא לא 2Gi:</p>
<pre># Kubernetes: limit 2Gi
# JVM (container-aware since 8u191/10): size heap as a % of the cgroup limit
JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -XX:+HeapDumpOnOutOfMemoryError"
# Go: soft limit below the cgroup limit, GC works harder as it approaches
GOMEMLIMIT=1800MiB
# Node: V8 doesn't read cgroups in older versions — set it explicitly (~75% of limit)
NODE_OPTIONS="--max-old-space-size=1536"
# .NET (Core 3+ is container-aware): default heap hard limit = 75% of the cgroup limit</pre>
<p>כלל האצבע הוא heap של <strong>70-80%</strong> ממגבלת הקונטיינר, עם requests ששווים ל-limits בזיכרון. Go שונה: <code>GOMEMLIMIT</code> מכסה את כל הזיכרון שה-runtime מנהל ולא רק את ה-heap, ולכן הוא יכול להיות קרוב יותר למגבלה.</p>
<p>התרע על <em>שני</em> מספרים: ה-heap אחרי GC (ה-live set) וה-working set של הקונטיינר. אם ה-heap מלא ב-95% גם אחרי full GC, או שיש leak או שה-pod קטן מדי. במצב הזה ה-GC עובד יותר ויותר בשביל פחות ופחות. זה ה-"GC death spiral", שה-JVM מדווח עליו כ-<code>GC overhead limit exceeded</code> כש-98% מהזמן הולכים ל-GC.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם מגבלות CPU חשובות. ה-JVM קובע את גודל ה-thread pools של GC ושל JIT לפי ה-CPUs שהוא רואה, ולכן pod עם <code>limits.cpu: 1</code> מקבל thread אחד ל-GC, ועד JDK 26 הוא עלול לקבל בשקט Serial GC (מאז JDK 27 ברירת המחדל היא תמיד G1). threads של GC שעוברים throttling גורמים לעצירות ארוכות יותר. בדוק בתוך ה-pod: <code>java -XX:+PrintFlagsFinal -version | grep -E "UseSerialGC|UseG1GC|ParallelGCThreads"</code>.</blockquote>
<p>עם heap על 75%, pod שהיה פשוט צפוף מדי מפסיק לעשות restart. אם אחרי כמה ימים הזיכרון שוב מטפס, יש לך leak.</p>`
      }
    },
    {
      h: { en: "Leaks in a language with a GC, and how to hunt them", he: "leaks בשפה עם GC, ואיך צדים אותם" },
      body: {
        en: `<p>How can there be a leak if the GC frees everything? Because it frees only what is <em>unreachable</em>. A leak in Java, C#, JS or Go is memory that is <strong>still reachable but no longer needed</strong>. Something you forgot about is still holding it. The usual holders are:</p>
<ul>
<li><strong>Unbounded caches and static maps:</strong> a <code>static Map&lt;String, Session&gt;</code> that only grows. Use a cache with a size limit and TTL (Caffeine, <code>lru-cache</code>, <code>MemoryCache</code> with a size limit).</li>
<li><strong>Listeners that are never removed:</strong> <code>emitter.on('data', ...)</code> on every request (Node warns with <code>MaxListenersExceededWarning</code>), events in C#, RxJS subscriptions.</li>
<li><strong>Closures that hold something big:</strong> a timer callback that references the whole request.</li>
<li><strong>Goroutine leaks:</strong> a goroutine that waits forever on a channel nobody writes to keeps its stack and everything it references. Watch <code>go_goroutines</code>.</li>
<li><strong>And also:</strong> ThreadLocals in thread pools, streams and connections that weren't closed, and in .NET a fragmented LOH.</li>
</ul>
<p>The hunt has three steps. First, confirm that it's a leak: the heap after a full GC rises over hours or days, like a saw whose floor keeps climbing. Then take two heap snapshots some time apart. Finally, compare them by retained size, and follow the <em>retainer path</em> from the object that grew to the GC root that keeps it alive. Every runtime has a tool for this:</p>
<pre>jcmd &lt;pid&gt; GC.heap_dump /tmp/h.hprof       # Java -&gt; open in Eclipse MAT ("Leak Suspects")
jcmd &lt;pid&gt; GC.class_histogram | head -20    # quick: which classes grow
dotnet-gcdump collect -p &lt;pid&gt;              # .NET -&gt; open in VS / PerfView
node --inspect app.js                        # Chrome DevTools -&gt; Memory -&gt; Heap snapshot -&gt; Comparison
go tool pprof http://localhost:6060/debug/pprof/heap   # Go: top, list, web (inuse_space)</pre>
<p>The path you find usually ends in a familiar name, a static map or a listener, and the fix is a line or two.</p>
<blockquote>💡 Real world: the tuning order that works is (1) allocate less (pooling, no needless boxing, streaming instead of loading whole files), (2) size the heap and the container correctly, (3) choose the collector that fits the goal, and only then (4) touch exotic flags. Most "GC problems" are allocation problems or leaks.</blockquote>
<p>Now both services from the beginning have a plan. For the pod with exit code 137, compare the heap setting to the container limit, leave room for native memory, and check whether the floor of the saw is rising. For the jumping p99, match the GC log with the latency graph, reduce allocation, and consider ZGC if the heap is large.</p>
<p>What to remember: what is reachable stays, most objects die young, and the heap goes at about 75% of the limit. The Kubernetes side of this, requests, limits and who gets killed first, is in <a href="#/lesson/k8s-resources">the lesson on resources</a>. To understand why even short pauses hurt the p99, read <a href="#/lesson/staff-queueing-tail-latency">queueing and tail latency</a>.</p>`,
        he: `<p>איך יכול להיות leak אם ה-GC משחרר הכול? כי הוא משחרר רק את מה ש<em>אי אפשר להגיע אליו</em>. leak ב-Java, ב-C#, ב-JS או ב-Go הוא זיכרון <strong>שעדיין נגיש אבל כבר לא נחוץ</strong>. משהו ששכחת ממנו עדיין מחזיק אותו. אלה המחזיקים הרגילים:</p>
<ul>
<li><strong>Caches לא מוגבלים ו-maps סטטיים:</strong> <code>static Map&lt;String, Session&gt;</code> שרק גדל. השתמש ב-cache עם מגבלת גודל ו-TTL (Caffeine, <code>lru-cache</code>, או <code>MemoryCache</code> עם מגבלת גודל).</li>
<li><strong>Listeners שלא מסירים:</strong> <code>emitter.on('data', ...)</code> בכל בקשה (Node מזהיר עם <code>MaxListenersExceededWarning</code>), events ב-C#, או subscriptions של RxJS.</li>
<li><strong>Closures שמחזיקים משהו גדול:</strong> callback של timer שמפנה לכל ה-request.</li>
<li><strong>Goroutine leaks:</strong> goroutine שמחכה לנצח ל-channel שאף אחד לא כותב אליו מחזיק את ה-stack שלו ואת כל מה שהוא מפנה אליו. עקוב אחרי <code>go_goroutines</code>.</li>
<li><strong>ועוד:</strong> ThreadLocals ב-thread pools, streams ו-connections שלא נסגרו, וב-.NET גם פרגמנטציה של ה-LOH.</li>
</ul>
<p>בציד יש שלושה שלבים. קודם מאשרים שזה leak: ה-heap אחרי full GC עולה לאורך שעות או ימים, כמו מסור שהרצפה שלו מטפסת. אחר כך לוקחים שני heap snapshots בהפרש של זמן. ובסוף משווים ביניהם לפי retained size, ועוקבים אחרי ה-<em>retainer path</em> מהאובייקט שגדל ועד ה-GC root שמחזיק אותו בחיים. לכל runtime יש כלי לזה:</p>
<pre>jcmd &lt;pid&gt; GC.heap_dump /tmp/h.hprof       # Java -&gt; open in Eclipse MAT ("Leak Suspects")
jcmd &lt;pid&gt; GC.class_histogram | head -20    # quick: which classes grow
dotnet-gcdump collect -p &lt;pid&gt;              # .NET -&gt; open in VS / PerfView
node --inspect app.js                        # Chrome DevTools -&gt; Memory -&gt; Heap snapshot -&gt; Comparison
go tool pprof http://localhost:6060/debug/pprof/heap   # Go: top, list, web (inuse_space)</pre>
<p>הנתיב שתמצא נגמר בדרך כלל בשם מוכר, map סטטי או listener, והתיקון הוא שורה או שתיים.</p>
<blockquote>💡 מהשטח: סדר הכוונון שעובד הוא (1) להקצות פחות (pooling, בלי boxing מיותר, streaming במקום לטעון קבצים שלמים), (2) לקבוע נכון את גודל ה-heap והקונטיינר, (3) לבחור collector שמתאים למטרה, ורק אז (4) לגעת בדגלים אקזוטיים. רוב "בעיות ה-GC" הן בעיות הקצאה או leaks.</blockquote>
<p>עכשיו יש תוכנית לשני השירותים מההתחלה. ל-pod עם exit code 137, השווה את הגדרת ה-heap למגבלת הקונטיינר, השאר מקום לזיכרון native, ובדוק אם הרצפה של המסור עולה. ל-p99 שקופץ, התאם בין לוג ה-GC לגרף ה-latency, הקטן הקצאות, ושקול ZGC אם ה-heap גדול.</p>
<p>מה צריך לזכור: מה שנגיש נשאר, רוב האובייקטים מתים צעירים, וה-heap יושב על 75% מהמגבלה בערך. הצד של Kubernetes, כלומר requests, limits ומי נהרג ראשון, נמצא <a href="#/lesson/k8s-resources">בשיעור על resources</a>. כדי להבין למה גם עצירות קצרות פוגעות ב-p99, קרא על <a href="#/lesson/staff-queueing-tail-latency">תורים ו-tail latency</a>.</p>`
      }
    }
  ],
  diagram: `GENERATIONAL HEAP (JVM G1 / .NET / V8 idea)
 ┌──── young ─────────────┐  ┌──────────── old ────────────────┐
 │ eden │ survivor0 │ s1  │─►│ long-lived: caches, pools, config │   .NET: + LOH (>=85KB)
 └──────────────────────────┘  └──────────────────────────────────┘
  minor GC: often, copy live, ~ms     major/full GC: rare, mark-compact, longer

heap usage over time
 healthy (sawtooth, floor flat)        leak (floor keeps rising) -> OOM
  /|  /|  /|  /|                              /|    /|
 / | / | / | / |                          /| / |  / |  /|
/  |/  |/  |/  |                     /|  / |/  | /  | / |
                                    / |_/       |/   |/   <- live set after GC grows

container limit 2Gi: [ heap 1.5G (MaxRAMPercentage=75) | metaspace | stacks | off-heap ]`,
  handsOn: [
    { cmd: "java -Xlog:gc -Xmx256m -XX:+UseG1GC -version", what: { en: "See GC logging format and which collector is used (run your app instead of -version to watch pauses).", he: "לראות את פורמט לוג ה-GC ואיזה collector נבחר (להריץ את האפליקציה במקום -version כדי לראות עצירות)." } },
    { cmd: "GODEBUG=gctrace=1 go run main.go", what: { en: "Go prints one line per GC cycle: % CPU in GC, pause times, heap before/after/live and the goal.", he: "Go מדפיס שורה לכל מחזור GC: % CPU ב-GC, זמני עצירה, heap לפני/אחרי/חי והיעד." } },
    { cmd: "node --trace-gc --max-old-space-size=64 -e \"const a=[];setInterval(()=>{for(let i=0;i<1e5;i++)a.push({i})},50)\"", what: { en: "Watch Scavenge vs Mark-Compact lines, pauses growing, and finally 'JavaScript heap out of memory' — a leak in 1 line.", he: "לראות שורות Scavenge מול Mark-Compact, עצירות שמתארכות, ובסוף 'JavaScript heap out of memory' — leak בשורה אחת." } },
    { cmd: "python -c \"import gc,sys;a=[];b=[a];a.append(b);print(sys.getrefcount(a));del a,b;print('collected',gc.collect())\"", what: { en: "A reference cycle refcounting can't free; the cycle collector does.", he: "מעגל הפניות ש-reference counting לא משחרר; ה-cycle collector כן." } },
    { cmd: "kubectl describe pod <pod> | grep -A3 'Last State'", what: { en: "OOMKilled + exit 137 = cgroup kill, not a GC error. Compare the heap limit to the container limit.", he: "OOMKilled + exit 137 = הריגה של ה-cgroup, לא שגיאת GC. להשוות את מגבלת ה-heap למגבלת הקונטיינר." } }
  ],
  mnemonic: {
    en: "Roots → reach → keep; the rest is sweep. Young die fast, old live long. Heap at 75%, or the kernel ends the song.",
    he: "Roots ← נגיש ← נשאר; כל השאר לפח. צעירים מתים מהר, ותיקים חיים הרבה. Heap על 75%, אחרת ה-kernel הורג בלי לשאול."
  },
  pitfalls: [
    { en: "Setting -Xmx (or --max-old-space-size) equal to the container memory limit — native memory pushes you over and the pod is OOMKilled silently.", he: "לקבוע -Xmx (או --max-old-space-size) שווה למגבלת הזיכרון של הקונטיינר — הזיכרון ה-native דוחף מעבר וה-pod עובר OOMKill בשקט." },
    { en: "Calling System.gc()/GC.Collect() 'to help' — it triggers full, stop-the-world collections and usually hurts.", he: "לקרוא ל-System.gc()/GC.Collect() 'כדי לעזור' — זה מפעיל איסוף מלא עם stop-the-world ובדרך כלל מזיק." },
    { en: "Judging memory by RSS or average heap — look at heap after full GC (live set) over days to spot leaks.", he: "לשפוט זיכרון לפי RSS או heap ממוצע — צריך להסתכל על heap אחרי full GC (live set) לאורך ימים כדי לזהות leaks." },
    { en: "Blaming p99 latency on the network when it's GC pauses — always correlate latency spikes with GC logs/metrics.", he: "להאשים את הרשת ב-p99 latency כשזה עצירות GC — תמיד להצליב קפיצות latency עם לוגים/מטריקות של GC." }
  ],
  interview: [
    { q: { en: "Explain generational garbage collection and why it works.", he: "תסביר garbage collection דורי ולמה הוא עובד." },
      a: { en: "Based on the weak generational hypothesis — most objects die young. The heap is split into a small young generation, collected frequently by copying only the few survivors (cheap, since cost is proportional to live objects), and an old generation collected rarely with mark-compact. Survivors of a few minor GCs are promoted. A write barrier/card table records old-to-young references so minor GCs don't scan the old gen. Result: high throughput and short frequent pauses; the expensive full GC is rare.", he: "מבוסס על ההשערה הדורית — רוב האובייקטים מתים צעירים. ה-heap מחולק לדור צעיר קטן שנאסף לעתים קרובות ע\"י העתקה של השורדים המעטים בלבד (זול, כי העלות פרופורציונלית לאובייקטים חיים), ולדור ותיק שנאסף לעתים רחוקות עם mark-compact. מי ששורד כמה minor GCs מקודם. Write barrier/card table רושם הפניות מוותיק לצעיר כדי ש-minor GC לא יסרוק את הדור הוותיק. התוצאה: throughput גבוה ועצירות קצרות ותכופות; ה-full GC היקר נדיר." } },
    { q: { en: "A Java pod restarts every ~6 hours with exit code 137. How do you investigate?", he: "pod של Java עושה restart כל ~6 שעות עם exit code 137. איך אתה חוקר?" },
      a: { en: "137 = SIGKILL, almost always the cgroup OOM killer, not a Java OOM. Compare -Xmx/MaxRAMPercentage with the container limit and account for non-heap (metaspace, threads × stack, direct buffers, Netty off-heap) via Native Memory Tracking (-XX:NativeMemoryTracking=summary, jcmd VM.native_memory). Check whether heap-after-GC trends up (a real leak → heap dumps diffed in MAT) or whether off-heap grows. Fix: heap at ~75% of the limit, cap direct memory, fix the leak, and add alerts on container working set and live heap.", he: "137 = SIGKILL, כמעט תמיד ה-OOM killer של ה-cgroup, לא OOM של Java. משווים את -Xmx/MaxRAMPercentage למגבלת הקונטיינר ומחשבים את מה שמחוץ ל-heap (metaspace, threads × stack, direct buffers, off-heap של Netty) עם Native Memory Tracking (-XX:NativeMemoryTracking=summary, jcmd VM.native_memory). בודקים אם ה-heap אחרי GC עולה (leak אמיתי ← heap dumps ו-diff ב-MAT) או שה-off-heap גדל. תיקון: heap על ~75% מהמגבלה, להגביל direct memory, לתקן את ה-leak, ולהוסיף התראות על working set של הקונטיינר ועל ה-heap החי." } },
    { q: { en: "When would you choose ZGC over G1, or Go's GOMEMLIMIT?", he: "מתי תבחר ZGC על פני G1, או GOMEMLIMIT ב-Go?" },
      a: { en: "ZGC when tail latency matters and heaps are large (tens of GB): pauses stay sub-millisecond regardless of heap size, at the cost of some throughput and memory overhead. G1 is the balanced default. In Go, GOMEMLIMIT lets the GC run lazily (high GOGC or GOGC=off) while staying under the container limit — fewer GC cycles normally, more aggressive collection only near the limit.", he: "ZGC כש-tail latency חשוב וה-heaps גדולים (עשרות GB): העצירות נשארות מתחת למילישנייה בלי קשר לגודל ה-heap, במחיר של קצת throughput ותקורת זיכרון. G1 הוא ברירת המחדל המאוזנת. ב-Go, GOMEMLIMIT מאפשר ל-GC לרוץ בעצלות (GOGC גבוה או GOGC=off) ועדיין להישאר מתחת למגבלת הקונטיינר — פחות מחזורי GC בדרך כלל, ואיסוף אגרסיבי רק ליד המגבלה." } }
  ],
  quiz: [
    { q: { en: "Why can't pure reference counting free two objects that point to each other?", he: "למה reference counting טהור לא יכול לשחרר שני אובייקטים שמצביעים אחד על השני?" },
      options: [ { en: "They're on the stack", he: "הם על ה-stack" }, { en: "Each keeps the other's count above zero", he: "כל אחד שומר את ה-count של השני מעל אפס" }, { en: "Counts overflow", he: "ה-counts גולשים" }, { en: "They are in the old generation", he: "הם בדור הוותיק" } ],
      answer: 1, explain: { en: "Cycles keep counts ≥ 1 even when unreachable; tracing (or a cycle collector) is needed.", he: "מעגלים שומרים counts ≥ 1 גם כשהם לא נגישים; צריך tracing (או cycle collector)." } },
    { q: { en: "A pod with a 2 GiB limit runs Java with -Xmx2g. Most likely outcome under load?", he: "pod עם מגבלה של 2 GiB מריץ Java עם -Xmx2g. מה התוצאה הסבירה תחת עומס?" },
      options: [ { en: "OutOfMemoryError with a heap dump", he: "OutOfMemoryError עם heap dump" }, { en: "OOMKilled (exit 137) by the kernel", he: "OOMKilled (exit 137) ע\"י ה-kernel" }, { en: "The JVM shrinks the heap automatically", he: "ה-JVM מקטין את ה-heap אוטומטית" }, { en: "Nothing, heap is the only memory", he: "כלום, ה-heap הוא הזיכרון היחיד" } ],
      answer: 1, explain: { en: "Heap + native memory exceeds the cgroup limit; the kernel kills the process.", he: "Heap + זיכרון native עוברים את מגבלת ה-cgroup; ה-kernel הורג את ה-process." } },
    { q: { en: "Which signal best indicates a memory leak in a GC language?", he: "איזה סימן הכי מעיד על memory leak בשפה עם GC?" },
      options: [ { en: "High RSS right after startup", he: "RSS גבוה מיד אחרי עלייה" }, { en: "Frequent minor GCs", he: "minor GCs תכופים" }, { en: "Live heap after full GC rising steadily over hours", he: "Heap חי אחרי full GC שעולה בהתמדה לאורך שעות" }, { en: "One long GC pause", he: "עצירת GC ארוכה אחת" } ],
      answer: 2, explain: { en: "The floor of the sawtooth rising = reachable memory accumulating.", he: "רצפת שן המסור שעולה = זיכרון נגיש שמצטבר." } },
    { q: { en: "What does GOMEMLIMIT do in Go?", he: "מה GOMEMLIMIT עושה ב-Go?" },
      options: [ { en: "Hard-kills the process at the limit", he: "הורג את ה-process במגבלה" }, { en: "A soft memory limit: GC runs more aggressively as total memory approaches it", he: "מגבלת זיכרון רכה: ה-GC רץ באגרסיביות כשהזיכרון הכולל מתקרב אליה" }, { en: "Sets stack size per goroutine", he: "קובע גודל stack לכל goroutine" }, { en: "Disables GC", he: "מבטל את ה-GC" } ],
      answer: 1, explain: { en: "Since Go 1.19 it complements GOGC, keeping the runtime under a target (e.g. ~90% of the container limit).", he: "מאז Go 1.19 הוא משלים את GOGC ושומר את ה-runtime מתחת ליעד (למשל ~90% ממגבלת הקונטיינר)." } }
  ],
  playground: "resources",
  related: ["memory", "k8s-resources", "pr-concurrency-parallelism", "pr-event-loop", "staff-queueing-tail-latency", "obs-metrics"]
});

INFRA.glossary.push(
  { term: "Concurrency", track: "principal", def: { en: "Structuring a program to have many tasks in progress at once, interleaved — possible even on one core.", he: "בניית תוכנית כך שהרבה משימות בתהליך בו-זמנית, משולבות — אפשרי גם על ליבה אחת." }, lesson: "pr-concurrency-parallelism" },
  { term: "Parallelism", track: "principal", def: { en: "Executing multiple computations at the same instant on multiple cores or machines.", he: "ביצוע כמה חישובים באותו רגע ממש על כמה ליבות או מכונות." }, lesson: "pr-concurrency-parallelism" },
  { term: "GIL", track: "principal", def: { en: "CPython's Global Interpreter Lock: one thread runs Python bytecode at a time per process; use processes for CPU-bound parallelism.", he: "ה-Global Interpreter Lock של CPython: רק thread אחד מריץ bytecode של Python בכל רגע בכל process; ל-parallelism של CPU משתמשים ב-processes." }, lesson: "pr-concurrency-parallelism" },
  { term: "Amdahl's Law", track: "principal", def: { en: "Max speedup = 1 / ((1-p) + p/N); the serial fraction caps how much more cores can help.", he: "האצה מקסימלית = 1 / ((1-p) + p/N); החלק הסדרתי מגביל כמה עוד ליבות יכולות לעזור." }, lesson: "pr-concurrency-parallelism" },
  { term: "Deadlock", track: "principal", def: { en: "Threads waiting on each other forever; requires mutual exclusion, hold-and-wait, no preemption and circular wait (Coffman).", he: "Threads שמחכים אחד לשני לנצח; דורש mutual exclusion, hold-and-wait, no preemption ו-circular wait (Coffman)." }, lesson: "pr-concurrency-parallelism" },
  { term: "Event loop", track: "principal", def: { en: "A single thread that waits for ready IO events (epoll/kqueue/IOCP) and runs short callbacks; must never be blocked.", he: "Thread יחיד שמחכה ל-events מוכנים של IO (epoll/kqueue/IOCP) ומריץ callbacks קצרים; אסור לחסום אותו לעולם." }, lesson: "pr-event-loop" },
  { term: "Microtask", track: "principal", def: { en: "High-priority callback (Promise reaction, await continuation) drained completely before the next macrotask (timer, IO).", he: "Callback בעדיפות גבוהה (תגובת Promise, המשך של await) שמתרוקן לגמרי לפני ה-macrotask הבא (timer, IO)." }, lesson: "pr-event-loop" },
  { term: "Structured concurrency", track: "principal", def: { en: "Child tasks are bound to a scope; if one fails or the scope ends, the others are cancelled (TaskGroup, errgroup, StructuredTaskScope).", he: "Tasks ילדים קשורים ל-scope; אם אחד נכשל או ה-scope נגמר, השאר מבוטלים (TaskGroup, errgroup, StructuredTaskScope)." }, lesson: "pr-async-await" },
  { term: "Generational GC", track: "principal", def: { en: "Heap split into young (collected often, cheaply) and old (collected rarely) generations, because most objects die young.", he: "Heap מחולק לדור צעיר (נאסף לעתים קרובות ובזול) ולדור ותיק (נאסף לעתים רחוקות), כי רוב האובייקטים מתים צעירים." }, lesson: "pr-garbage-collection" },
  { term: "Stop-the-world (STW)", track: "principal", def: { en: "A GC phase where all application threads are paused; its length shows up directly in tail latency.", he: "שלב של GC שבו כל ה-threads של האפליקציה עוצרים; האורך שלו מופיע ישירות ב-tail latency." }, lesson: "pr-garbage-collection" }
);
