window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 1. epoll / io_uring: how servers handle 10K+ connections
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "linux-epoll-iouring",
  track: "linux",
  order: 52,
  icon: "🧵",
  level: 3,
  minutes: 18,
  title: { en: "How Servers Handle 10K+ Connections: epoll, kqueue & io_uring", he: "איך שרתים מחזיקים 10K+ connections: epoll, kqueue ו-io_uring" },
  tldr: {
    en: "Don't park a thread on every socket: make sockets non-blocking and ask the kernel which ones are ready (epoll: cost grows with ready sockets, not total sockets) — or, with io_uring, hand the kernel a queue of operations and collect completions with almost no syscalls.",
    he: "לא מחנים thread על כל socket: הופכים את ה-sockets ללא חוסמים ושואלים את ה-kernel מי מוכן (ב-epoll העלות גדלה עם ה-sockets המוכנים, לא עם כולם) — או, עם io_uring, מגישים ל-kernel תור של פעולות ואוספים תוצאות כמעט בלי syscalls."
  },
  intro: {
    en: `<p>Your chat service works well with 500 users. Then a customer brings 10,000, most of them silent: they open a WebSocket and wait. The CPU has almost nothing to do, and still the service eats memory, slows down and finally refuses new connections. On the same machine, nginx holds that many connections without effort.</p>
<p>What does nginx do differently? It never waits for one particular connection. In this lesson we'll see what a waiting thread costs, how a program asks the kernel "who has something for me?", and how a 30-line Python server uses the answer. Then we'll meet io_uring, which goes a step further, and the limits that stop a real server long before the kernel does. By the end you'll be able to look at a busy server with <code>ss</code> and <code>strace</code> and understand what it's doing.</p>`,
    he: `<p>שירות ה-chat שלך עובד יפה עם 500 משתמשים. ואז לקוח מביא 10,000, ורובם שקטים: הם פותחים WebSocket ומחכים. ל-CPU אין כמעט מה לעשות, ובכל זאת השירות אוכל זיכרון, מאט, ובסוף מסרב לקבל connections חדשים. על אותה מכונה nginx מחזיק כמות כזאת בלי מאמץ.</p>
<p>מה nginx עושה אחרת? הוא אף פעם לא מחכה ל-connection אחד מסוים. בשיעור הזה נראה כמה עולה thread שמחכה, איך תוכנה שואלת את ה-kernel "למי יש משהו בשבילי?", ואיך שרת Python של 30 שורות משתמש בתשובה. אחר כך נכיר את io_uring, שהולך צעד נוסף, ואת המגבלות שעוצרות שרת אמיתי הרבה לפני ה-kernel. בסוף תוכל להסתכל על שרת עמוס עם <code>ss</code> ועם <code>strace</code> ולהבין מה הוא עושה.</p>`
  },
  analogy: {
    en: "A hotel front desk with 10,000 rooms. Thread-per-connection hires a butler per room who stands at the door all night in case the guest calls — 10,000 salaries, mostly for standing. select/poll is one clerk walking every corridor knocking on all 10,000 doors each round. epoll is a switchboard: rooms that need something light up, and the clerk handles only the lit ones. io_uring goes further: you drop request slips in an outbox tray, and finished jobs appear in an inbox tray — you don't even call the switchboard.",
    he: "דלפק קבלה במלון עם 10,000 חדרים. thread לכל connection זה לשכור משרת לכל חדר שעומד ליד הדלת כל הלילה למקרה שהאורח יקרא — 10,000 משכורות, רובן על עמידה. select/poll זה פקיד אחד שעובר בכל המסדרונות ודופק על כל 10,000 הדלתות בכל סיבוב. epoll זה מרכזייה: חדרים שצריכים משהו נדלקים, והפקיד מטפל רק בדולקים. io_uring הולך רחוק יותר: אתה זורק פתקי בקשה למגש יוצא, ועבודות שהסתיימו מופיעות במגש נכנס — אפילו לא צריך להתקשר למרכזייה."
  },
  sections: [
    {
      h: { en: "What does a waiting thread cost?", he: "כמה עולה thread שמחכה?" },
      body: {
        en: `<p>The simplest server gives each connection its own thread. It calls <code>accept()</code>, starts a thread, and in that thread calls <code>read()</code>, which <strong>blocks</strong>: the thread sleeps until bytes arrive. This is easy to write and to debug, because the stack trace tells the story of the request.</p>
<p>The trouble starts with connections that are mostly idle, such as WebSockets, long polling, MQTT or keep-alive HTTP. A sleeping thread uses no CPU, but it isn't free. Read the last column, where each cost is multiplied by 10,000:</p>
<table>
<tr><th>Cost</th><th>Per thread</th><th>× 10,000 threads</th></tr>
<tr><td>Stack (virtual reservation)</td><td>8 MiB default on Linux/glibc (<code>ulimit -s</code> = 8192); Java <code>-Xss</code> default 1 MiB</td><td>80 GiB virtual (Java: ~10 GiB); real RSS is what's touched — often 16-64 KiB each, still 0.2-0.6 GiB</td></tr>
<tr><td>Kernel structures</td><td>task_struct + kernel stack (16 KiB on x86-64)</td><td>~200 MiB of unswappable kernel memory</td></tr>
<tr><td>Context switch</td><td>~1-5 µs direct, plus cold caches/TLB afterwards</td><td>at 100k wakeups/s: 10-50% of a core just switching</td></tr>
<tr><td>Scheduler &amp; limits</td><td>each thread is a task (<code>kernel.threads-max</code>, <code>pids.max</code> in cgroups)</td><td>a container with <code>pids.max=4096</code> just can't</td></tr>
</table>
<p>So the chat service pays for 10,000 threads that mostly sleep, in memory and in switching between them. In a container with a low <code>pids.max</code> it can't even create them.</p>
<p>In 1999 Dan Kegel gave this a name, the <strong>C10K problem</strong>: the hardware could hold 10,000 connections, and the programming model couldn't. The way out has two parts:</p>
<ol>
<li><strong>Non-blocking sockets.</strong> You set <code>fcntl(fd, F_SETFL, O_NONBLOCK)</code>, or pass <code>SOCK_NONBLOCK</code> to <code>socket()</code> or <code>accept4()</code>. When there's no data, <code>read()</code> now returns <code>-1</code> with <code>errno = EAGAIN</code> and doesn't sleep.</li>
<li><strong>A readiness API.</strong> One call that sleeps until <em>any</em> of my sockets is ready, and tells me which.</li>
</ol>
<blockquote>💡 Real world: thread-per-connection isn't dead. It's fine for a database with 200 pooled connections. And Java 21 virtual threads or Go goroutines let you write blocking-style code again, while the runtime spreads it over epoll underneath. This lesson is about what such a runtime does for you.</blockquote>
<p>The first part is one flag. The second one took Unix about twenty years to get right.</p>`,
        he: `<p>השרת הפשוט ביותר נותן לכל connection את ה-thread שלו. הוא קורא ל-<code>accept()</code>, פותח thread, ובתוכו קורא ל-<code>read()</code>, ש<strong>חוסם</strong>: ה-thread ישן עד שמגיעים bytes. קל לכתוב את זה וקל לדבג, כי ה-stack trace מספר את הסיפור של הבקשה.</p>
<p>הצרות מתחילות ב-connections שרוב הזמן לא עושים כלום, כמו WebSockets, long polling, MQTT או HTTP עם keep-alive. thread שישן לא צורך CPU, אבל הוא לא בחינם. קרא את העמודה האחרונה, שבה כל עלות מוכפלת ב-10,000:</p>
<table>
<tr><th>עלות</th><th>לכל thread</th><th>× 10,000 threads</th></tr>
<tr><td>Stack (הקצאה וירטואלית)</td><td>8 MiB כברירת מחדל ב-Linux/glibc (<code>ulimit -s</code> = 8192); ב-Java <code>-Xss</code> הוא 1 MiB</td><td>80 GiB וירטואלי (Java: ~10 GiB); ה-RSS האמיתי הוא מה שנגעו בו — לרוב 16-64 KiB לכל אחד, עדיין 0.2-0.6 GiB</td></tr>
<tr><td>מבני kernel</td><td>task_struct + kernel stack (16 KiB ב-x86-64)</td><td>~200 MiB של זיכרון kernel שלא עובר ל-swap</td></tr>
<tr><td>Context switch</td><td>~1-5 µs ישיר, ועוד caches/TLB קרים אחר כך</td><td>ב-100k התעוררויות בשנייה: 10-50% מליבה רק על החלפות</td></tr>
<tr><td>Scheduler ומגבלות</td><td>כל thread הוא task (<code>kernel.threads-max</code>, <code>pids.max</code> ב-cgroups)</td><td>container עם <code>pids.max=4096</code> פשוט לא יכול</td></tr>
</table>
<p>כלומר שירות ה-chat משלם על 10,000 threads שרובם ישנים, בזיכרון ובמעברים ביניהם. ב-container עם <code>pids.max</code> נמוך הוא אפילו לא יכול ליצור אותם.</p>
<p>ב-1999 Dan Kegel נתן לזה שם, <strong>בעיית C10K</strong>: החומרה יכלה להחזיק 10,000 connections, ומודל התכנות לא יכול היה. לפתרון יש שני חלקים:</p>
<ol>
<li><strong>Sockets לא חוסמים.</strong> מגדירים <code>fcntl(fd, F_SETFL, O_NONBLOCK)</code>, או מעבירים <code>SOCK_NONBLOCK</code> ל-<code>socket()</code> או ל-<code>accept4()</code>. כשאין נתונים, <code>read()</code> מחזיר עכשיו <code>-1</code> עם <code>errno = EAGAIN</code> ולא הולך לישון.</li>
<li><strong>API של מוכנוּת.</strong> קריאה אחת שישנה עד ש<em>מישהו</em> מה-sockets שלי מוכן, ואומרת לי מי.</li>
</ol>
<blockquote>💡 מהשטח: המודל של thread לכל connection לא מת. הוא מצוין למסד נתונים עם 200 connections ב-pool. ו-virtual threads של Java 21 או goroutines של Go מאפשרים לך לכתוב שוב קוד בסגנון חוסם, בזמן שה-runtime מפזר אותו מעל epoll. השיעור הזה הוא על מה ש-runtime כזה עושה בשבילך.</blockquote>
<p>החלק הראשון הוא דגל אחד. את החלק השני לקח ל-Unix בערך עשרים שנה לעשות כמו שצריך.</p>`
      }
    },
    {
      h: { en: "From asking everyone to hearing from the ready ones", he: "מלשאול את כולם, לשמוע רק ממי שמוכן" },
      body: {
        en: `<p>The first attempt was <strong>select()</strong> (1983). You pass it bitmaps of file descriptors (fds), and the kernel scans all of them on every call, up to <code>FD_SETSIZE</code> = 1024. <strong>poll()</strong> removed the 1024 limit, but you still pass the <em>whole</em> array each time and the kernel still walks through it. With 10,000 connections of which 50 are active, you pay for 10,000 in every round. That's O(n).</p>
<p><strong>epoll</strong> (Linux 2.5.44, 2002) stops repeating the question. You register each socket once, and this <em>interest list</em> stays in the kernel, in a red-black tree. When data arrives, the network stack itself adds the socket to a <em>ready list</em>. <code>epoll_wait</code> only copies the ready list out, so the cost is O(ready): 50, not 10,000.</p>
<p>Here's the whole pattern in C. Notice that <code>epoll_ctl</code> is called once, outside the loop, and that there's a loop inside the loop:</p>
<pre>#include &lt;sys/epoll.h&gt;

int ep = epoll_create1(EPOLL_CLOEXEC);                 // an fd representing the interest list

struct epoll_event ev = { .events = EPOLLIN | EPOLLET, .data.fd = conn_fd };
epoll_ctl(ep, EPOLL_CTL_ADD, conn_fd, &amp;ev);           // register once, not every loop

struct epoll_event ready[1024];
for (;;) {
    int n = epoll_wait(ep, ready, 1024, 1000);         // sleeps; returns only ready fds
    for (int i = 0; i &lt; n; i++) {
        int fd = ready[i].data.fd;
        // edge-triggered: drain until EAGAIN, or you'll never be told about this data again
        for (;;) {
            ssize_t r = read(fd, buf, sizeof buf);
            if (r &gt; 0) { handle(fd, buf, r); continue; }
            if (r == -1 &amp;&amp; errno == EAGAIN) break;    // drained
            close(fd); break;                          // 0 = peer closed, or real error
        }
    }
}</pre>
<p>The outer loop sleeps in <code>epoll_wait</code> and gets only sockets with something to read. The inner loop reads each of them until <code>EAGAIN</code>, meaning "nothing left for now". Why is that inner loop so important? Because of <code>EPOLLET</code> in the registration, which selects the second of two modes:</p>
<table>
<tr><th></th><th>Level-triggered (default)</th><th>Edge-triggered (<code>EPOLLET</code>)</th></tr>
<tr><td>Reports</td><td>"fd is readable" on every <code>epoll_wait</code> while data remains</td><td>only on the transition empty → non-empty</td></tr>
<tr><td>Bug if careless</td><td>busy-loop on a socket you don't read (e.g. writable fd always ready)</td><td>stall forever if you didn't drain to <code>EAGAIN</code></td></tr>
<tr><td>Used by</td><td>libuv, Python asyncio, most code</td><td>nginx, Go netpoller, Netty native transport</td></tr>
</table>
<p>In level-triggered mode epoll reminds you as long as data remains. In edge-triggered mode it tells you once, when something new arrives. If you read only half of it, nobody will remind you, and that connection hangs forever.</p>
<p>There's one more classic problem, the <strong>thundering herd</strong>. Sixteen worker processes wait on the same listening socket, one connection arrives, all sixteen wake up, and fifteen find nothing. <code>EPOLLEXCLUSIVE</code> (Linux 4.5, 2016) wakes at least one but not all of them. Another way is to give each worker its own listening socket with <code>SO_REUSEPORT</code>, which we'll reach at the end. For a related problem, two threads handling the same connection, there's <code>EPOLLONESHOT</code>: it disarms the fd after one event, until you re-arm it with <code>EPOLL_CTL_MOD</code>.</p>
<p>Other systems solved it in their own way. <strong>kqueue</strong> (FreeBSD 4.1 in 2000, and macOS) also reports readiness, and covers files, signals, timers and process exit in one API. Windows <strong>IOCP</strong> is different in kind. It's <em>completion-based</em>: you start an overlapped <code>WSARecv</code> with a buffer, and you're notified when it's <em>done</em>. Keep that idea in mind, because it returns in io_uring.</p>
<p>You'll probably never write this C code. So who writes it for you?</p>`,
        he: `<p>הניסיון הראשון היה <strong>select()</strong> (1983). מעבירים לו bitmaps של file descriptors (fds), וה-kernel סורק את כולם בכל קריאה, עד <code>FD_SETSIZE</code> = 1024. <strong>poll()</strong> הסיר את מגבלת ה-1024, אבל עדיין מעבירים את <em>כל</em> המערך בכל פעם, וה-kernel עדיין עובר עליו. עם 10,000 connections שמתוכם 50 פעילים, משלמים על 10,000 בכל סיבוב. זה O(n).</p>
<p><strong>epoll</strong> (Linux 2.5.44, 2002) מפסיק לחזור על השאלה. רושמים כל socket פעם אחת, ו<em>רשימת העניין</em> הזאת נשארת ב-kernel, בעץ red-black. כשמגיעים נתונים, ה-network stack עצמו מוסיף את ה-socket ל<em>רשימת המוכנים</em>. הקריאה <code>epoll_wait</code> רק מעתיקה החוצה את רשימת המוכנים, ולכן העלות היא O(ready): 50, ולא 10,000.</p>
<p>הנה כל התבנית ב-C. שים לב ש-<code>epoll_ctl</code> נקרא פעם אחת, מחוץ ללולאה, ושיש לולאה בתוך הלולאה:</p>
<pre>#include &lt;sys/epoll.h&gt;

int ep = epoll_create1(EPOLL_CLOEXEC);                 // an fd representing the interest list

struct epoll_event ev = { .events = EPOLLIN | EPOLLET, .data.fd = conn_fd };
epoll_ctl(ep, EPOLL_CTL_ADD, conn_fd, &amp;ev);           // register once, not every loop

struct epoll_event ready[1024];
for (;;) {
    int n = epoll_wait(ep, ready, 1024, 1000);         // sleeps; returns only ready fds
    for (int i = 0; i &lt; n; i++) {
        int fd = ready[i].data.fd;
        // edge-triggered: drain until EAGAIN, or you'll never be told about this data again
        for (;;) {
            ssize_t r = read(fd, buf, sizeof buf);
            if (r &gt; 0) { handle(fd, buf, r); continue; }
            if (r == -1 &amp;&amp; errno == EAGAIN) break;    // drained
            close(fd); break;                          // 0 = peer closed, or real error
        }
    }
}</pre>
<p>הלולאה החיצונית ישנה בתוך <code>epoll_wait</code> ומקבלת רק sockets שיש מה לקרוא מהם. הלולאה הפנימית קוראת מכל אחד עד <code>EAGAIN</code>, כלומר "כרגע לא נשאר כלום". למה הלולאה הפנימית כל כך חשובה? בגלל <code>EPOLLET</code> ברישום, שבוחר את השני מבין שני מצבים:</p>
<table>
<tr><th></th><th>Level-triggered (ברירת מחדל)</th><th>Edge-triggered (<code>EPOLLET</code>)</th></tr>
<tr><td>מדווח</td><td>"ה-fd קריא" בכל <code>epoll_wait</code> כל עוד נשאר מידע</td><td>רק במעבר מריק ללא ריק</td></tr>
<tr><td>הבאג אם לא נזהרים</td><td>busy-loop על socket שלא קוראים ממנו (למשל fd שתמיד writable)</td><td>תקיעה לנצח אם לא רוקנת עד <code>EAGAIN</code></td></tr>
<tr><td>מי משתמש</td><td>libuv, asyncio של Python, רוב הקוד</td><td>nginx, ה-netpoller של Go, ה-native transport של Netty</td></tr>
</table>
<p>במצב level-triggered, epoll מזכיר לך כל עוד נשארו נתונים. במצב edge-triggered הוא מודיע פעם אחת, כשמגיע משהו חדש. אם קראת רק חצי, אף אחד לא יזכיר לך, וה-connection הזה תקוע לנצח.</p>
<p>יש עוד בעיה קלאסית אחת, <strong>thundering herd</strong>. שישה עשר worker processes מחכים על אותו listening socket, מגיע connection אחד, כל השישה עשר מתעוררים, וחמישה עשר לא מוצאים כלום. <code>EPOLLEXCLUSIVE</code> (Linux 4.5, 2016) מעיר לפחות אחד, אבל לא את כולם. דרך אחרת היא לתת לכל worker listening socket משלו עם <code>SO_REUSEPORT</code>, ונגיע אליה בסוף. לבעיה קרובה, שני threads שמטפלים באותו connection, יש <code>EPOLLONESHOT</code>: הוא מנטרל את ה-fd אחרי event אחד, עד שמחמשים אותו מחדש עם <code>EPOLL_CTL_MOD</code>.</p>
<p>מערכות אחרות פתרו את זה בדרכן. <strong>kqueue</strong> (מ-FreeBSD 4.1 בשנת 2000, וגם ב-macOS) מדווח אף הוא על מוכנוּת, ומכסה ב-API אחד גם קבצים, signals, טיימרים ויציאה של process. <strong>IOCP</strong> של Windows שונה במהות. הוא <em>מבוסס השלמה</em>: מתחילים <code>WSARecv</code> מסוג overlapped עם buffer, ומקבלים הודעה כשהפעולה <em>הסתיימה</em>. שמור את הרעיון הזה בראש, כי הוא חוזר ב-io_uring.</p>
<p>את קוד ה-C הזה כנראה אף פעם לא תכתוב. אז מי כותב אותו בשבילך?</p>`
      }
    },
    {
      h: { en: "The same loop inside nginx, Node, Go and 30 lines of Python", he: "אותה לולאה בתוך nginx, Node, Go ו-30 שורות של Python" },
      body: {
        en: `<p>Almost every server and runtime you use is built around that loop. They differ in how much of it they show you:</p>
<table>
<tr><th>Runtime</th><th>How it uses the kernel</th></tr>
<tr><td><strong>nginx</strong></td><td>One event loop per worker process (<code>worker_processes auto</code> = one per core), edge-triggered epoll; <code>worker_connections 1024</code> default per worker.</td></tr>
<tr><td><strong>Node.js / libuv</strong></td><td>Level-triggered epoll for network I/O on the main thread; regular file I/O, <code>dns.lookup</code>, crypto and zlib go to a 4-thread pool because epoll doesn't work on regular files (they're always "ready").</td></tr>
<tr><td><strong>Go</strong></td><td>The <em>netpoller</em>: a goroutine calling <code>conn.Read()</code> that would block gets parked, its fd is registered with epoll (edge-triggered), and the scheduler runs other goroutines; when epoll reports ready, the goroutine is made runnable. Blocking-style code, event-loop economics.</td></tr>
<tr><td><strong>Netty (Java)</strong></td><td><code>NioEventLoopGroup</code> uses JDK NIO's <code>Selector</code> (epoll on Linux); <code>EpollEventLoopGroup</code> is the native edge-triggered transport with extras like <code>SO_REUSEPORT</code>. Netty 4.2 deprecates both classes in favour of <code>MultiThreadIoEventLoopGroup</code>, with the same mechanisms underneath.</td></tr>
<tr><td><strong>Python asyncio</strong></td><td><code>selectors.DefaultSelector</code> → <code>EpollSelector</code> on Linux, <code>KqueueSelector</code> on macOS; uvloop swaps in libuv.</td></tr>
</table>
<p>Look at Go and Node together. Both wait in epoll. Node shows you the event loop through callbacks and <code>await</code>, while Go hides it: your goroutine appears to block, and the runtime quietly parks it. Note also Node's thread pool. epoll doesn't work on regular files, because a file is always "ready", so file operations have to block somewhere else.</p>
<p>Python lets us see the whole thing in a few lines. This is a real epoll server, and one core can easily hold ~10k connections with it. Find the three places from the C code: the registration, the wait, and the non-blocking socket.</p>
<pre>import selectors, socket

sel = selectors.DefaultSelector()             # EpollSelector on Linux

def accept(srv):
    conn, addr = srv.accept()                 # selector said ready, so this won't block
    conn.setblocking(False)
    sel.register(conn, selectors.EVENT_READ, echo)

def echo(conn):
    try:
        data = conn.recv(4096)
    except ConnectionResetError:
        data = b""
    if data:
        conn.send(data)                       # simplification: a real server buffers the
                                              # unsent tail and waits for EVENT_WRITE
    else:
        sel.unregister(conn)
        conn.close()

srv = socket.socket()
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
srv.bind(("0.0.0.0", 9000))
srv.listen(4096)                              # capped by net.core.somaxconn
srv.setblocking(False)
sel.register(srv, selectors.EVENT_READ, accept)
print(type(sel).__name__, "listening on :9000")

while True:
    for key, mask in sel.select(timeout=1):   # epoll_wait() under the hood
        key.data(key.fileobj)                 # call accept() or echo()</pre>
<p><code>sel.register</code> is the registration, <code>sel.select</code> is the wait, and <code>setblocking(False)</code> makes each socket non-blocking. The <code>data</code> attached to each socket is the function to call when it's ready, and that's all a callback is.</p>
<p>Is it really epoll underneath? Run it with <code>strace</code> and see:</p>
<pre>$ python3 echo.py
EpollSelector listening on :9000
$ strace -f -e trace=epoll_create1,epoll_ctl,epoll_wait python3 echo.py
epoll_create1(EPOLL_CLOEXEC)            = 3
epoll_ctl(3, EPOLL_CTL_ADD, 4, {events=EPOLLIN, data={u32=4, u64=...}}) = 0
epoll_wait(3, [], 1, 1000)              = 0          &lt;- 1 s timeout, nothing ready
epoll_wait(3, [{events=EPOLLIN, data={u32=4, ...}}], 1, 1000) = 1   &lt;- new connection</pre>
<p>On Linux it is. Number 3 is the epoll instance and number 4 is the listening socket. The first <code>epoll_wait</code> returned 0 after a second of silence, and the second returned 1 as soon as a client connected. (The exact numbers may differ on your machine.)</p>
<blockquote>⚠️ Production tip: every event loop has the same weak point. One slow callback (a 200 ms JSON parse, a synchronous DNS lookup, a <code>time.sleep</code>) stalls <em>all</em> the connections on that loop. Measure loop lag and not only CPU. The lesson on <a href="#/lesson/pr-event-loop">the event loop</a> goes deeper.</blockquote>
<p>epoll solved waiting for the network. Two costs remain: files, and a separate system call for every read and write.</p>`,
        he: `<p>כמעט כל שרת ו-runtime שאתה משתמש בו בנוי סביב הלולאה הזאת. הם נבדלים בכמה ממנה הם מראים לך:</p>
<table>
<tr><th>Runtime</th><th>איך הוא משתמש ב-kernel</th></tr>
<tr><td><strong>nginx</strong></td><td>event loop אחד לכל worker process (<code>worker_processes auto</code> = אחד לכל ליבה), epoll במצב edge-triggered; ברירת מחדל <code>worker_connections 1024</code> לכל worker.</td></tr>
<tr><td><strong>Node.js / libuv</strong></td><td>epoll במצב level-triggered ל-IO רשתי על ה-thread הראשי; IO של קבצים רגילים, <code>dns.lookup</code>, קריפטו ו-zlib הולכים ל-pool של 4 threads, כי epoll לא עובד על קבצים רגילים (הם תמיד "מוכנים").</td></tr>
<tr><td><strong>Go</strong></td><td>ה-<em>netpoller</em>: goroutine שקורא ל-<code>conn.Read()</code> ועומד להיחסם מוחנה בצד, ה-fd שלו נרשם ב-epoll (edge-triggered), וה-scheduler מריץ goroutines אחרים; כש-epoll מדווח שהוא מוכן, ה-goroutine חוזר לתור הריצה. קוד בסגנון חוסם, כלכלה של event loop.</td></tr>
<tr><td><strong>Netty (Java)</strong></td><td><code>NioEventLoopGroup</code> משתמש ב-<code>Selector</code> של JDK NIO (epoll ב-Linux); <code>EpollEventLoopGroup</code> הוא ה-transport הנייטיבי במצב edge-triggered עם תוספות כמו <code>SO_REUSEPORT</code>. ב-Netty 4.2 שתי המחלקות deprecated לטובת <code>MultiThreadIoEventLoopGroup</code>, עם אותם מנגנונים מתחת.</td></tr>
<tr><td><strong>Python asyncio</strong></td><td><code>selectors.DefaultSelector</code> → <code>EpollSelector</code> ב-Linux, <code>KqueueSelector</code> ב-macOS; uvloop מחליף ל-libuv.</td></tr>
</table>
<p>הסתכל על Go ועל Node ביחד. שניהם מחכים בתוך epoll. Node מראה לך את ה-event loop דרך callbacks ו-<code>await</code>, ו-Go מסתיר אותו: נראה שה-goroutine שלך נחסם, וה-runtime מחנה אותו בצד בשקט. שים לב גם ל-thread pool של Node. epoll לא עובד על קבצים רגילים, כי קובץ תמיד "מוכן", ולכן פעולות על קבצים חייבות לחסום במקום אחר.</p>
<p>Python מאפשר לראות את הכול בכמה שורות. זה שרת epoll אמיתי, וליבה אחת מחזיקה איתו בקלות בערך 10k connections. מצא את שלושת המקומות מקוד ה-C: הרישום, ההמתנה וה-socket הלא חוסם.</p>
<pre>import selectors, socket

sel = selectors.DefaultSelector()             # EpollSelector on Linux

def accept(srv):
    conn, addr = srv.accept()                 # selector said ready, so this won't block
    conn.setblocking(False)
    sel.register(conn, selectors.EVENT_READ, echo)

def echo(conn):
    try:
        data = conn.recv(4096)
    except ConnectionResetError:
        data = b""
    if data:
        conn.send(data)                       # simplification: a real server buffers the
                                              # unsent tail and waits for EVENT_WRITE
    else:
        sel.unregister(conn)
        conn.close()

srv = socket.socket()
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
srv.bind(("0.0.0.0", 9000))
srv.listen(4096)                              # capped by net.core.somaxconn
srv.setblocking(False)
sel.register(srv, selectors.EVENT_READ, accept)
print(type(sel).__name__, "listening on :9000")

while True:
    for key, mask in sel.select(timeout=1):   # epoll_wait() under the hood
        key.data(key.fileobj)                 # call accept() or echo()</pre>
<p>הרישום הוא <code>sel.register</code>, ההמתנה היא <code>sel.select</code>, ו-<code>setblocking(False)</code> הופך כל socket ללא חוסם. ה-<code>data</code> שמצורף לכל socket הוא הפונקציה שצריך לקרוא לה כשהוא מוכן, וזה כל מה ש-callback הוא.</p>
<p>האם באמת יש epoll מתחת? הרץ עם <code>strace</code> ותראה:</p>
<pre>$ python3 echo.py
EpollSelector listening on :9000
$ strace -f -e trace=epoll_create1,epoll_ctl,epoll_wait python3 echo.py
epoll_create1(EPOLL_CLOEXEC)            = 3
epoll_ctl(3, EPOLL_CTL_ADD, 4, {events=EPOLLIN, data={u32=4, u64=...}}) = 0
epoll_wait(3, [], 1, 1000)              = 0          &lt;- 1 s timeout, nothing ready
epoll_wait(3, [{events=EPOLLIN, data={u32=4, ...}}], 1, 1000) = 1   &lt;- new connection</pre>
<p>ב-Linux כן. המספר 3 הוא ה-instance של epoll, והמספר 4 הוא ה-listening socket. הקריאה הראשונה ל-<code>epoll_wait</code> חזרה עם 0 אחרי שנייה של שקט, והשנייה חזרה עם 1 ברגע ש-client התחבר. (אצלך המספרים עצמם יכולים להיות אחרים.)</p>
<blockquote>⚠️ טיפ לפרודקשן: לכל event loop יש אותה נקודת תורפה. callback איטי אחד (parse של JSON שלוקח 200 ms, חיפוש DNS סינכרוני, <code>time.sleep</code>) תוקע את <em>כל</em> ה-connections על אותו loop. מדוד loop lag, ולא רק CPU. השיעור על <a href="#/lesson/pr-event-loop">ה-event loop</a> נכנס לזה לעומק.</blockquote>
<p>epoll פתר את ההמתנה לרשת. נשארו שתי עלויות: קבצים, ו-system call נפרד לכל קריאה ולכל כתיבה.</p>`
      }
    },
    {
      h: { en: "io_uring: hand over the work, collect the results", he: "io_uring: מוסרים את העבודה, אוספים תוצאות" },
      body: {
        en: `<p>epoll says that a socket is <em>ready</em>. You still make one syscall for each <code>read</code>, <code>write</code> or <code>accept</code>. At 1M operations per second that's more than 1M crossings into the kernel, and the mitigations for Spectre and Meltdown made each one more expensive.</p>
<p>For regular files epoll does nothing at all, since a buffered read simply blocks on the disk. The older Linux AIO (<code>io_submit</code>) worked well only with <code>O_DIRECT</code>.</p>
<p><strong>io_uring</strong> (Linux 5.1, 2019, by Jens Axboe) changes the question. It's completion-based, like IOCP: you describe the operation itself, and later find its result. The process and the kernel share two ring buffers in memory, mapped with <code>mmap</code>. Follow a request down one ring and its answer back on the other:</p>
<pre>  user space                                 kernel
  ----------                                 ------
  write SQE {op=READ, fd, buf, len, off} --&gt; [ Submission Queue ring ] --&gt; executes
                                                                           (async workers
  read  CQE {user_data, res=bytes|-errno} &lt;-- [ Completion Queue ring ] &lt;--  for files)

  one io_uring_enter() submits N SQEs; with SQPOLL a kernel thread polls the SQ -&gt; ~0 syscalls</pre>
<p>You write a request (an SQE) in the submission ring, and the kernel leaves the result (a CQE) in the completion ring. One syscall can submit many requests. With SQPOLL, a kernel thread watches the ring and there are almost no syscalls at all.</p>
<p>In code, with the <code>liburing</code> library, reading from a file looks like this. Note that no line here waits for the disk until <code>io_uring_wait_cqe</code>:</p>
<pre>#include &lt;liburing.h&gt;

struct io_uring ring;
io_uring_queue_init(256, &amp;ring, 0);              // 256-entry SQ, CQ sized 2x

struct io_uring_sqe *sqe = io_uring_get_sqe(&amp;ring);
io_uring_prep_read(sqe, file_fd, buf, 4096, offset);   // works on regular files, truly async
io_uring_sqe_set_data(sqe, req);
io_uring_submit(&amp;ring);                          // batch many SQEs into one syscall

struct io_uring_cqe *cqe;
io_uring_wait_cqe(&amp;ring, &amp;cqe);                  // cqe-&gt;res = bytes read, or -errno
io_uring_cqe_seen(&amp;ring, cqe);</pre>
<p>Between the submit and the wait your program is free to do other work, even though this is a regular file. The <code>user_data</code> you attached tells you which request each result belongs to.</p>
<p>Servers get more from it: registered buffers and fds (no lookup on every operation), multishot accept and recv (one SQE, many CQEs), linked operations and zero-copy send. Users include Seastar and ScyllaDB, TigerBeetle, PostgreSQL 18 (optionally, with <code>io_method = io_uring</code> for async reads), Netty's io_uring transport, and tokio-uring and glommio in Rust.</p>
<p><strong>The catch is security.</strong> io_uring adds a large new attack surface to the kernel, and the operations inside it bypass syscall filtering. In 2023 Google reported that ~60% of the exploits submitted to its kernel bug bounty (kCTF VRP) in 2022 targeted io_uring. It said it had disabled io_uring on ChromeOS and on its production servers, and that it restricts it for Android apps with seccomp.</p>
<p>Others followed the same direction. Docker's default seccomp profile blocks <code>io_uring_setup</code>, <code>io_uring_enter</code> and <code>io_uring_register</code> in current releases. Linux 6.6 added the sysctl <code>kernel.io_uring_disabled</code> (0 = allowed, 1 = only privileged processes or members of <code>kernel.io_uring_group</code>, 2 = disabled). And libuv added io_uring for file operations in 1.45, but after a security issue Node.js made it opt-in (<code>UV_USE_IO_URING=1</code>).</p>
<blockquote>⚠️ Production tip: don't assume that io_uring is available in your container or managed platform. Check <code>sysctl kernel.io_uring_disabled</code> and the seccomp profile, and make sure your software falls back to epoll. For most web services epoll isn't the bottleneck. io_uring pays off in storage engines and in proxies with very high operation rates.</blockquote>
<p>If epoll isn't the bottleneck, what will be?</p>`,
        he: `<p>epoll אומר ש-socket <em>מוכן</em>. עדיין צריך syscall אחד לכל <code>read</code>, לכל <code>write</code> ולכל <code>accept</code>. ב-1M פעולות בשנייה אלה יותר מ-1M מעברים ל-kernel, וההגנות מפני Spectre ו-Meltdown ייקרו כל אחד מהם.</p>
<p>לקבצים רגילים epoll לא עוזר בכלל, כי קריאה דרך ה-buffer פשוט נחסמת על הדיסק. המנגנון הוותיק של Linux, שנקרא AIO (<code>io_submit</code>), עבד טוב רק עם <code>O_DIRECT</code>.</p>
<p><strong>io_uring</strong> (Linux 5.1, 2019, מאת Jens Axboe) משנה את השאלה. הוא מבוסס השלמה, כמו IOCP: אתה מתאר את הפעולה עצמה, ואחר כך מוצא את התוצאה שלה. ה-process וה-kernel חולקים שני ring buffers בזיכרון, שממופים עם <code>mmap</code>. עקוב אחרי בקשה שיורדת ב-ring אחד ואחרי התשובה שחוזרת בשני:</p>
<pre>  user space                                 kernel
  ----------                                 ------
  write SQE {op=READ, fd, buf, len, off} --&gt; [ Submission Queue ring ] --&gt; executes
                                                                           (async workers
  read  CQE {user_data, res=bytes|-errno} &lt;-- [ Completion Queue ring ] &lt;--  for files)

  one io_uring_enter() submits N SQEs; with SQPOLL a kernel thread polls the SQ -&gt; ~0 syscalls</pre>
<p>אתה כותב בקשה (SQE) ב-submission ring, וה-kernel משאיר את התוצאה (CQE) ב-completion ring. syscall אחד יכול להגיש הרבה בקשות. עם SQPOLL, thread של ה-kernel עוקב אחרי ה-ring, וכמעט אין syscalls בכלל.</p>
<p>בקוד, עם הספרייה <code>liburing</code>, קריאה מקובץ נראית כך. שים לב ששום שורה כאן לא מחכה לדיסק עד <code>io_uring_wait_cqe</code>:</p>
<pre>#include &lt;liburing.h&gt;

struct io_uring ring;
io_uring_queue_init(256, &amp;ring, 0);              // 256-entry SQ, CQ sized 2x

struct io_uring_sqe *sqe = io_uring_get_sqe(&amp;ring);
io_uring_prep_read(sqe, file_fd, buf, 4096, offset);   // works on regular files, truly async
io_uring_sqe_set_data(sqe, req);
io_uring_submit(&amp;ring);                          // batch many SQEs into one syscall

struct io_uring_cqe *cqe;
io_uring_wait_cqe(&amp;ring, &amp;cqe);                  // cqe-&gt;res = bytes read, or -errno
io_uring_cqe_seen(&amp;ring, cqe);</pre>
<p>בין ההגשה להמתנה התוכנה שלך פנויה לעבודה אחרת, למרות שזה קובץ רגיל. ה-<code>user_data</code> שצירפת אומר לך לאיזו בקשה שייכת כל תוצאה.</p>
<p>שרתים מקבלים ממנו עוד: buffers ו-fds שנרשמים מראש (בלי lookup בכל פעולה), accept ו-recv מסוג multishot (SQE אחד, הרבה CQEs), פעולות משורשרות ו-send ב-zero-copy. בין המשתמשים: Seastar ו-ScyllaDB, אחריהם TigerBeetle, PostgreSQL 18 (אופציונלי, עם <code>io_method = io_uring</code> לקריאות אסינכרוניות), ה-transport של Netty ל-io_uring, וב-Rust הספריות tokio-uring ו-glommio.</p>
<p><strong>המחיר הוא אבטחה.</strong> io_uring מוסיף ל-kernel משטח תקיפה חדש וגדול, והפעולות שבתוכו עוקפות סינון של syscalls. ב-2023 Google דיווחה שבערך 60% מה-exploits שהוגשו ב-2022 ל-bug bounty של ה-kernel שלה (kCTF VRP) תקפו את io_uring. היא אמרה שכיבתה את io_uring ב-ChromeOS ובשרתי הפרודקשן שלה, ושהיא מגבילה אותו לאפליקציות Android בעזרת seccomp.</p>
<p>גם אחרים הלכו בכיוון הזה. ה-seccomp profile שמגיע עם Docker חוסם בגרסאות הנוכחיות את <code>io_uring_setup</code>, את <code>io_uring_enter</code> ואת <code>io_uring_register</code>. ב-Linux 6.6 נוסף ה-sysctl <code>kernel.io_uring_disabled</code> (הערך 0 = מותר, 1 = רק לתהליכים privileged או לחברי <code>kernel.io_uring_group</code>, 2 = כבוי). והספרייה libuv הוסיפה io_uring לפעולות קבצים בגרסה 1.45, אבל אחרי בעיית אבטחה Node.js הפך את זה ל-opt-in (<code>UV_USE_IO_URING=1</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תניח ש-io_uring זמין ב-container או בפלטפורמה המנוהלת שלך. בדוק את <code>sysctl kernel.io_uring_disabled</code> ואת ה-seccomp profile, וודא שהתוכנה שלך יודעת לחזור ל-epoll. ברוב שירותי ה-web, epoll הוא לא צוואר הבקבוק. io_uring משתלם ב-storage engines וב-proxies עם קצב פעולות גבוה מאוד.</blockquote>
<p>אם epoll הוא לא צוואר הבקבוק, מה כן יהיה?</p>`
      }
    },
    {
      h: { en: "The limits you'll hit first, and how to see them", he: "המגבלות שתפגוש קודם, ואיך רואים אותן" },
      body: {
        en: `<p>Usually it's something much more ordinary. When your server stops accepting at around 1,000 connections, the readiness API is fine and a default limit isn't. Read the symptom column first, because that's what you'll have in front of you:</p>
<table>
<tr><th>Limit</th><th>Default</th><th>Symptom</th><th>Fix</th></tr>
<tr><td><code>ulimit -n</code> (RLIMIT_NOFILE)</td><td>soft 1024 in many shells</td><td><code>EMFILE: Too many open files</code></td><td><code>LimitNOFILE=1048576</code> in the systemd unit; nginx <code>worker_rlimit_nofile</code></td></tr>
<tr><td><code>net.core.somaxconn</code></td><td>4096 since kernel 5.4 (was 128)</td><td>SYNs dropped under bursts, <code>ListenOverflows</code> in <code>nstat</code></td><td>raise it and the app's <code>listen()</code> backlog</td></tr>
<tr><td><code>net.ipv4.ip_local_port_range</code></td><td>32768-60999 (28,232 ports)</td><td><code>EADDRNOTAVAIL</code> on outbound connects per dest IP:port</td><td>keep-alive/pooling, more source IPs, widen the range</td></tr>
<tr><td>Memory per socket</td><td>~few KB idle; buffers up to <code>tcp_rmem</code>/<code>tcp_wmem</code> max</td><td>OOM at 1M connections</td><td>budget it; tune buffers, app-side per-conn state</td></tr>
</table>
<p>The first row catches almost everyone. Every socket is a file descriptor, and many shells start with a soft limit of 1024.</p>
<p>If the CPU is the problem because one listening socket is shared by all the workers, there's <strong>SO_REUSEPORT</strong> (Linux 3.9, 2013). Each process or thread binds its <em>own</em> socket to the same port, and the kernel chooses one by a hash of the connection's 4-tuple. There's no shared accept queue and no herd, so accepting scales over the cores. In nginx it's <code>listen 443 ssl reuseport;</code>.</p>
<p>It has a price: if a worker stalls or dies, the connections already waiting in its queue are stuck or reset. A change in the number of sockets also reshuffles the hash.</p>
<p>Now look at a live server. Three commands give most of the picture: how many connections there are, which syscalls the process makes, and whether new connections are waiting in line.</p>
<pre>$ ss -s
Total: 10642
TCP:   10512 (estab 10233, closed 141, orphaned 0, timewait 139)

Transport Total     IP        IPv6
RAW       0         0         0
UDP       8         6         2
TCP       10371     10360     11

$ sudo timeout 10 strace -c -f -p 2211
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
 38.12    0.412311          12     33811           epoll_wait
 21.40    0.231474           6     35110           writev
 17.91    0.193727           5     35102      1290 recvfrom
  9.85    0.106533           7     14881           epoll_ctl
------ ----------- ----------- --------- --------- ----------------
100.00    1.081624                118904      1290 total
$ ss -lnt 'sport = :443'      # Recv-Q on a LISTEN socket = accept queue depth now
State   Recv-Q  Send-Q  Local Address:Port
LISTEN  0       4096    0.0.0.0:443</pre>
<p>There are 10,233 established connections, and the process is healthy. The 1290 <code>recvfrom</code> errors are <code>EAGAIN</code>, which is normal for non-blocking IO: it tried, and there was nothing to read. In the last output <code>Recv-Q</code> is 0, so nobody is waiting to be accepted.</p>
<p>A high <code>epoll_ctl</code> count deserves a question, because it means the application registers its fds again and again. To see whether time goes to the kernel's network stack, to TLS or to your own code, use <code>perf top</code> or <code>perf record -g</code>. And keep <code>strace</code> short, because it slows the process a lot.</p>
<blockquote>💡 Real world: in 2012 WhatsApp ran ~2M connections per FreeBSD and Erlang machine. Modern Envoy, nginx and HAProxy machines hold hundreds of thousands to millions of idle TLS connections. At that size the budget is memory (TLS session state, buffers) and CPU for handshakes, not the readiness API.</blockquote>
<p>Back to the chat service. It kept a thread waiting for each silent user, and nginx keeps one loop per core that hears only from sockets with something to say. So move the service to a runtime built on epoll, raise <code>LimitNOFILE</code>, and never block the loop. Remember the difference in one line: select and poll ask everybody, epoll hears from those who are ready, and io_uring hands over the work itself. From here, <a href="#/lesson/linux-kernel-tuning">Linux kernel tuning</a> continues with the limits in the table, and <a href="#/lesson/linux-perf-tracing">perf and tracing</a> with the measuring.</p>`,
        he: `<p>בדרך כלל משהו הרבה יותר רגיל. כשהשרת שלך מפסיק לקבל connections בסביבות 1,000, ה-API של המוכנוּת בסדר גמור, וברירת מחדל אחת לא. קרא קודם את עמודת הסימפטום, כי זה מה שיהיה לך מול העיניים:</p>
<table>
<tr><th>מגבלה</th><th>ברירת מחדל</th><th>סימפטום</th><th>תיקון</th></tr>
<tr><td><code>ulimit -n</code> (RLIMIT_NOFILE)</td><td>soft 1024 בהרבה shells</td><td><code>EMFILE: Too many open files</code></td><td><code>LimitNOFILE=1048576</code> ב-unit של systemd; ב-nginx <code>worker_rlimit_nofile</code></td></tr>
<tr><td><code>net.core.somaxconn</code></td><td>4096 מאז kernel 5.4 (לפני זה 128)</td><td>SYNs נזרקים ב-bursts, <code>ListenOverflows</code> ב-<code>nstat</code></td><td>להעלות אותו ואת ה-backlog של <code>listen()</code> באפליקציה</td></tr>
<tr><td><code>net.ipv4.ip_local_port_range</code></td><td>32768-60999 (28,232 ports)</td><td><code>EADDRNOTAVAIL</code> בחיבורים יוצאים לכל IP:port יעד</td><td>keep-alive/pooling, עוד כתובות מקור, להרחיב את הטווח</td></tr>
<tr><td>זיכרון לכל socket</td><td>כמה KB ב-idle; buffers עד ה-max של <code>tcp_rmem</code>/<code>tcp_wmem</code></td><td>OOM ב-1M connections</td><td>לתקצב; לכוונן buffers ואת ה-state לכל connection באפליקציה</td></tr>
</table>
<p>השורה הראשונה תופסת כמעט את כולם. כל socket הוא file descriptor, והרבה shells מתחילים עם מגבלה רכה של 1024.</p>
<p>אם הבעיה היא ב-CPU, כי כל ה-workers חולקים listening socket אחד, יש <strong>SO_REUSEPORT</strong> (Linux 3.9, 2013). כל process או thread קושר socket <em>משלו</em> לאותו port, וה-kernel בוחר אחד מהם לפי hash של ה-4-tuple של ה-connection. אין accept queue משותף ואין herd, ולכן קבלת ה-connections מתפזרת על הליבות. ב-nginx כותבים <code>listen 443 ssl reuseport;</code>.</p>
<p>יש לזה מחיר: אם worker נתקע או מת, ה-connections שכבר מחכים בתור שלו תקועים או מקבלים reset. גם שינוי במספר ה-sockets מערבב מחדש את ה-hash.</p>
<p>עכשיו הסתכל על שרת חי. שלוש פקודות נותנות את רוב התמונה: כמה connections יש, אילו syscalls ה-process עושה, והאם connections חדשים מחכים בתור.</p>
<pre>$ ss -s
Total: 10642
TCP:   10512 (estab 10233, closed 141, orphaned 0, timewait 139)

Transport Total     IP        IPv6
RAW       0         0         0
UDP       8         6         2
TCP       10371     10360     11

$ sudo timeout 10 strace -c -f -p 2211
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
 38.12    0.412311          12     33811           epoll_wait
 21.40    0.231474           6     35110           writev
 17.91    0.193727           5     35102      1290 recvfrom
  9.85    0.106533           7     14881           epoll_ctl
------ ----------- ----------- --------- --------- ----------------
100.00    1.081624                118904      1290 total
$ ss -lnt 'sport = :443'      # Recv-Q on a LISTEN socket = accept queue depth now
State   Recv-Q  Send-Q  Local Address:Port
LISTEN  0       4096    0.0.0.0:443</pre>
<p>יש 10,233 connections פתוחים, וה-process בריא. 1290 השגיאות של <code>recvfrom</code> הן <code>EAGAIN</code>, וזה נורמלי ב-IO לא חוסם: הוא ניסה, ולא היה מה לקרוא. בפלט האחרון <code>Recv-Q</code> הוא 0, כלומר אף אחד לא מחכה שיקבלו אותו.</p>
<p>מספר גבוה של <code>epoll_ctl</code> מצדיק שאלה, כי הוא אומר שהאפליקציה רושמת את ה-fds שלה שוב ושוב. כדי לראות אם הזמן הולך ל-network stack של ה-kernel, ל-TLS או לקוד שלך, השתמש ב-<code>perf top</code> או ב-<code>perf record -g</code>. ואת <code>strace</code> הרץ לזמן קצר, כי הוא מאט מאוד את ה-process.</p>
<blockquote>💡 מהשטח: ב-2012 WhatsApp הריצה בערך 2M connections על כל מכונת FreeBSD עם Erlang. מכונות מודרניות של Envoy, nginx ו-HAProxy מחזיקות מאות אלפים עד מיליונים של TLS connections במצב idle. בגודל הזה התקציב הוא זיכרון (ה-state של TLS, buffers) ו-CPU ל-handshakes, ולא ה-API של המוכנוּת.</blockquote>
<p>נחזור לשירות ה-chat. הוא החזיק thread שמחכה לכל משתמש שקט, ו-nginx מחזיק loop אחד לכל ליבה, ששומע רק מ-sockets שיש להם מה להגיד. לכן העבר את השירות ל-runtime שבנוי על epoll, העלה את <code>LimitNOFILE</code>, ואף פעם אל תחסום את ה-loop. זכור את ההבדל בשורה אחת: select ו-poll שואלים את כולם, epoll שומע ממי שמוכן, ו-io_uring מוסר את העבודה עצמה. מכאן, השיעור על <a href="#/lesson/linux-kernel-tuning">כוונון ה-kernel של Linux</a> ממשיך עם המגבלות שבטבלה, והשיעור על <a href="#/lesson/linux-perf-tracing">perf ו-tracing</a> ממשיך עם המדידה.</p>`
      }
    }
  ],
  diagram: `thread-per-connection            event loop (epoll)                 io_uring
---------------------            ------------------                 --------
conn1 -> thread1 (blocked read)  conn1 \\                            app --SQEs--> [SQ ring] --> kernel
conn2 -> thread2 (blocked read)  conn2  >-- interest list (kernel)   app <--CQEs-- [CQ ring] <-- kernel
...                              ...   /       | wakeup callback
connN -> threadN                 connN         v
N stacks, N context switches            ready list --epoll_wait--> 1 thread/core runs callbacks`,
  handsOn: [
    { cmd: "python3 -c \"import selectors; print(selectors.DefaultSelector())\"", what: { en: "See which readiness API Python picks on your OS (EpollSelector on Linux, KqueueSelector on macOS).", he: "לראות איזה API של מוכנוּת Python בוחר אצלך (EpollSelector ב-Linux, KqueueSelector ב-macOS)." } },
    { cmd: "sudo timeout 10 strace -c -f -p $(pgrep -o nginx)", what: { en: "Syscall histogram of a live server for 10 s: epoll_wait, recvfrom (with EAGAIN errors), writev.", he: "היסטוגרמה של syscalls של שרת חי במשך 10 שניות: epoll_wait, recvfrom (עם שגיאות EAGAIN), writev." } },
    { cmd: "ss -s && ss -lnt && nstat -az TcpExtListenOverflows TcpExtListenDrops", what: { en: "Count connections by state, check accept queue depth (Recv-Q on LISTEN) and whether the backlog overflowed.", he: "לספור connections לפי מצב, לבדוק עומק accept queue (Recv-Q על LISTEN) והאם ה-backlog גלש." } },
    { cmd: "ulimit -n; cat /proc/$(pgrep -o nginx)/limits | grep 'open files'; sysctl net.core.somaxconn kernel.io_uring_disabled", what: { en: "Check the fd limit of your shell vs the running process, the listen backlog cap and whether io_uring is allowed (sysctl exists on 6.6+).", he: "לבדוק את מגבלת ה-fds של ה-shell מול ה-process שרץ, את התקרה של ה-backlog והאם io_uring מותר (ה-sysctl קיים מ-6.6)." } },
    { cmd: "ls -l /proc/$(pgrep -o nginx)/fd | grep -c socket; ls -l /proc/$(pgrep -o nginx)/fd | grep eventpoll", what: { en: "Count a process's sockets and spot its epoll instance (anon_inode:[eventpoll]).", he: "לספור את ה-sockets של process ולזהות את ה-instance של epoll שלו (anon_inode:[eventpoll])." } }
  ],
  mnemonic: {
    en: "select/poll knock on every door; epoll lights up the ready rooms; io_uring uses an outbox and an inbox. Edge-triggered? Drain to EAGAIN.",
    he: "select/poll דופקים על כל דלת; epoll מדליק את החדרים המוכנים; io_uring עובד עם מגש יוצא ומגש נכנס. Edge-triggered? מרוקנים עד EAGAIN."
  },
  pitfalls: [
    { en: "Edge-triggered epoll without draining to EAGAIN: you read 4 KB of a 16 KB request, no new edge ever arrives, and the connection hangs forever.", he: "epoll במצב edge-triggered בלי לרוקן עד EAGAIN: קראת 4 KB מבקשה של 16 KB, אף edge חדש לא מגיע, וה-connection תקוע לנצח." },
    { en: "Registering EPOLLOUT permanently in level-triggered mode: an idle socket is almost always writable, so epoll_wait returns instantly and the loop burns 100% CPU. Enable EPOLLOUT only while you have unsent data.", he: "לרשום EPOLLOUT לתמיד במצב level-triggered: socket במצב idle כמעט תמיד writable, אז epoll_wait חוזר מיד וה-loop שורף 100% CPU. מפעילים EPOLLOUT רק כשיש מידע שלא נשלח." },
    { en: "Raising ulimit in your shell and assuming the service got it: systemd services ignore /etc/security/limits.conf — set LimitNOFILE in the unit and verify in /proc/PID/limits.", he: "להעלות ulimit ב-shell ולהניח שהשירות קיבל את זה: שירותי systemd מתעלמים מ-/etc/security/limits.conf — קובעים LimitNOFILE ב-unit ובודקים ב-/proc/PID/limits." },
    { en: "Shipping an io_uring-only build: in many containers and managed platforms the syscalls are blocked by seccomp or the sysctl, and the service fails at startup. Always keep an epoll fallback.", he: "לשחרר build שתלוי רק ב-io_uring: בהרבה containers ופלטפורמות מנוהלות ה-syscalls חסומים על ידי seccomp או ה-sysctl, והשירות נופל בעלייה. תמיד להשאיר fallback ל-epoll." }
  ],
  interview: [
    { q: { en: "Why is epoll faster than poll with 100,000 connections?", he: "למה epoll מהיר יותר מ-poll עם 100,000 connections?" },
      a: { en: "poll copies the full fd array into the kernel and scans all of it on every call — O(n) per iteration even if 10 sockets are active. epoll keeps the interest set in the kernel (registered once via epoll_ctl), the network stack pushes ready sockets onto a ready list via callbacks, and epoll_wait returns only those — O(ready). With mostly idle connections that's orders of magnitude less work.", he: "poll מעתיק את כל מערך ה-fds ל-kernel וסורק את כולו בכל קריאה — O(n) לכל סיבוב גם אם רק 10 sockets פעילים. epoll שומר את קבוצת העניין ב-kernel (נרשמת פעם אחת עם epoll_ctl), ה-network stack דוחף sockets מוכנים לרשימת מוכנים דרך callbacks, ו-epoll_wait מחזיר רק אותם — O(ready). כשרוב ה-connections ב-idle זה סדרי גודל פחות עבודה." } },
    { q: { en: "How is io_uring fundamentally different from epoll?", he: "במה io_uring שונה מהותית מ-epoll?" },
      a: { en: "epoll is readiness-based: it tells you an fd can be read without blocking, and you then do the read syscall yourself. io_uring is completion-based: you submit the operation itself (read into this buffer) on a shared submission ring and later reap the result from a completion ring. That batches many ops per syscall (or none with SQPOLL) and makes regular file I/O genuinely async. Trade-off: larger kernel attack surface, so it's disabled or restricted in many hardened environments.", he: "epoll מבוסס מוכנוּת: הוא אומר לך שאפשר לקרוא מ-fd בלי להיחסם, ואז אתה עושה את ה-syscall של הקריאה בעצמך. io_uring מבוסס השלמה: אתה מגיש את הפעולה עצמה (תקרא לתוך ה-buffer הזה) ל-ring משותף ואחר כך אוסף את התוצאה מ-ring של השלמות. זה מאגד הרבה פעולות ל-syscall אחד (או אפס עם SQPOLL) והופך IO של קבצים רגילים לאסינכרוני באמת. המחיר: משטח תקיפה גדול יותר ב-kernel, ולכן הוא כבוי או מוגבל בהרבה סביבות מוקשחות." } },
    { q: { en: "Your Node service hits 'EMFILE: too many open files' at ~1,000 connections. Walk me through it.", he: "שירות Node שלך מקבל 'EMFILE: too many open files' בסביבות 1,000 connections. תסביר מה קורה." },
      a: { en: "Each socket is an fd; the process inherited a soft RLIMIT_NOFILE of 1024. Check /proc/PID/limits, raise LimitNOFILE in the systemd unit (or the container runtime's ulimit), and check for fd leaks (ls /proc/PID/fd | wc -l growing while connections are flat). Then look at the next limits: somaxconn/backlog, ephemeral ports for outbound connections, memory per connection.", he: "כל socket הוא fd; ה-process ירש soft RLIMIT_NOFILE של 1024. בודקים /proc/PID/limits, מעלים LimitNOFILE ב-unit של systemd (או ה-ulimit של ה-container runtime), ובודקים דליפת fds (ls /proc/PID/fd | wc -l עולה בזמן שה-connections יציבים). אחר כך מסתכלים על המגבלות הבאות: somaxconn/backlog, ephemeral ports לחיבורים יוצאים, זיכרון לכל connection." } }
  ],
  quiz: [
    { q: { en: "A server holds 50,000 connections; 30 have data. What does epoll_wait's cost scale with?", he: "שרת מחזיק 50,000 connections; ל-30 יש מידע. עם מה העלות של epoll_wait גדלה?" },
      options: [
        { en: "50,000 — it scans every registered fd", he: "50,000 — הוא סורק כל fd רשום" },
        { en: "The ~30 ready fds", he: "ה-~30 fds המוכנים" },
        { en: "FD_SETSIZE (1024)", he: "FD_SETSIZE (1024)" },
        { en: "The number of CPU cores", he: "מספר ליבות ה-CPU" }
      ], answer: 1,
      explain: { en: "The interest list lives in the kernel and the network stack appends to a ready list via callbacks; epoll_wait copies out only ready entries. Scanning everything is select/poll behaviour; FD_SETSIZE is a select limit.", he: "רשימת העניין יושבת ב-kernel וה-network stack מוסיף לרשימת המוכנים דרך callbacks; epoll_wait מעתיק החוצה רק את המוכנים. לסרוק הכל זו התנהגות של select/poll; FD_SETSIZE היא מגבלה של select." } },
    { q: { en: "With EPOLLET (edge-triggered), what must your read handler do?", he: "עם EPOLLET (edge-triggered), מה ה-handler של הקריאה חייב לעשות?" },
      options: [
        { en: "Read exactly once per event", he: "לקרוא בדיוק פעם אחת לכל event" },
        { en: "Call epoll_ctl to re-add the fd after each read", he: "לקרוא ל-epoll_ctl ולהוסיף מחדש את ה-fd אחרי כל קריאה" },
        { en: "Keep reading until read() returns EAGAIN", he: "להמשיך לקרוא עד ש-read() מחזיר EAGAIN" },
        { en: "Switch the socket back to blocking mode", he: "להחזיר את ה-socket למצב חוסם" }
      ], answer: 2,
      explain: { en: "Edge-triggered reports only the empty→non-empty transition. Leftover data produces no new event, so you must drain to EAGAIN. Re-arming with EPOLL_CTL_MOD is for EPOLLONESHOT, and blocking sockets would freeze the loop.", he: "Edge-triggered מדווח רק על מעבר מריק ללא ריק. מידע שנשאר לא מייצר event חדש, ולכן חייבים לרוקן עד EAGAIN. חימוש מחדש עם EPOLL_CTL_MOD שייך ל-EPOLLONESHOT, ו-socket חוסם היה מקפיא את ה-loop." } },
    { q: { en: "Why can't epoll make regular file reads asynchronous, and what can?", he: "למה epoll לא יכול להפוך קריאות מקבצים רגילים לאסינכרוניות, ומה כן יכול?" },
      options: [
        { en: "Regular files are always reported 'ready', so reads still block on disk; io_uring (or a thread pool) can", he: "קבצים רגילים תמיד מדווחים כ'מוכנים', אז הקריאה עדיין נחסמת על הדיסק; io_uring (או thread pool) יכול" },
        { en: "epoll handles files fine; only sockets need io_uring", he: "epoll מטפל בקבצים מצוין; רק sockets צריכים io_uring" },
        { en: "Files need SO_REUSEPORT", he: "קבצים צריכים SO_REUSEPORT" },
        { en: "Only select() supports files", he: "רק select() תומך בקבצים" }
      ], answer: 0,
      explain: { en: "epoll_ctl on a regular file fails with EPERM, and poll/select always report files as ready. That's why libuv uses a thread pool for fs ops, and why io_uring's completion model matters for storage engines.", he: "epoll_ctl על קובץ רגיל נכשל עם EPERM, ו-poll/select תמיד מדווחים על קבצים כמוכנים. בגלל זה libuv משתמש ב-thread pool לפעולות fs, ובגלל זה מודל ההשלמה של io_uring חשוב ל-storage engines." } },
    { q: { en: "16 nginx workers share one listening socket and all wake for every new connection. Which is NOT a fix?", he: "16 workers של nginx חולקים listening socket אחד וכולם מתעוררים על כל connection חדש. מה מהבאים הוא לא פתרון?" },
      options: [
        { en: "EPOLLEXCLUSIVE", he: "EPOLLEXCLUSIVE" },
        { en: "SO_REUSEPORT (listen ... reuseport)", he: "SO_REUSEPORT (listen ... reuseport)" },
        { en: "Raising net.core.somaxconn", he: "להעלות את net.core.somaxconn" },
        { en: "nginx's accept_mutex", he: "ה-accept_mutex של nginx" }
      ], answer: 2,
      explain: { en: "somaxconn only caps the accept queue length; it does nothing about how many waiters wake. EPOLLEXCLUSIVE limits wakeups, SO_REUSEPORT gives each worker its own socket, accept_mutex lets only one worker listen at a time.", he: "somaxconn רק מגביל את אורך ה-accept queue; הוא לא משנה כמה ממתינים מתעוררים. EPOLLEXCLUSIVE מגביל התעוררויות, SO_REUSEPORT נותן לכל worker socket משלו, accept_mutex נותן רק ל-worker אחד להאזין בכל רגע." } }
  ],
  playground: "tcp",
  related: ["pr-event-loop", "pr-concurrency-parallelism", "processes-linux", "linux-kernel-tuning", "linux-perf-tracing", "net-tcp-deep"]
});

// ---------------------------------------------------------------------------
// 2. IoT fleets & OTA updates
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "iot-fleets-ota",
  track: "cloud",
  order: 95,
  icon: "📡",
  level: 3,
  minutes: 20,
  title: { en: "IoT Fleets & OTA Updates: Identity, MQTT, Shadows and Safe Firmware Rollouts", he: "צי IoT ועדכוני OTA: זהות, MQTT, shadows ו-rollout בטוח של firmware" },
  tldr: {
    en: "A device fleet is a distributed system you can't SSH into, that's offline half the time and that you can permanently brick: give every device its own hardware-backed identity, talk MQTT through a broker, sync state via shadows/twins, and ship firmware only as signed A/B images rolled out by cohort with automatic rollback.",
    he: "צי מכשירים הוא מערכת מבוזרת שאי אפשר להיכנס אליה ב-SSH, שחצי מהזמן היא offline ושאפשר להפוך אותה ללבנה לתמיד: תן לכל מכשיר זהות משלו מגובה בחומרה, תדבר MQTT דרך broker, תסנכרן state דרך shadows/twins, ותשחרר firmware רק כ-images חתומים במבנה A/B, ב-rollout לפי cohorts עם rollback אוטומטי."
  },
  intro: {
    en: `<p>Your company sells a connected thermostat, and 100,000 of them hang on walls. The firmware has a bug, the fix is one line, and it's ready. On a server you'd deploy it in minutes, and if something broke you'd roll back. Here a bad update can leave 100,000 homes with a dead box, and you can't open an SSH session to any of them.</p>
<p>This lesson follows such a device from the factory to its last security update. We'll give it an identity, connect it to a broker, handle the days when it's offline, and then ship the fix so that a failed update repairs itself. At the end we'll look at what goes wrong when nobody can update, and at the laws that now require it. By the end you'll be able to plan a safe rollout for hardware you can't touch.</p>`,
    he: `<p>החברה שלך מוכרת תרמוסטט מחובר, ו-100,000 כאלה תלויים על קירות. ב-firmware יש באג, התיקון הוא שורה אחת, והוא מוכן. בשרת היית עושה deploy תוך דקות, ואם משהו נשבר היית עושה rollback. כאן עדכון גרוע יכול להשאיר 100,000 בתים עם קופסה מתה, ולאף אחת מהן אי אפשר להתחבר ב-SSH.</p>
<p>השיעור הזה מלווה מכשיר כזה מהמפעל ועד עדכון האבטחה האחרון שלו. ניתן לו זהות, נחבר אותו ל-broker, נטפל בימים שבהם הוא offline, ואז נשלח את התיקון כך שעדכון שנכשל מתקן את עצמו. בסוף נראה מה קורה כשאף אחד לא יכול לעדכן, ואילו חוקים כבר מחייבים את זה. כשתסיים תוכל לתכנן rollout בטוח לחומרה שאי אפשר לגעת בה.</p>`
  },
  analogy: {
    en: "Running a fleet is like managing 500,000 lighthouses on remote islands. Each keeper has a sealed ID badge that can't be copied (per-device key in a secure element). They radio in through a central harbour office (broker) when the weather allows, and the office keeps a whiteboard per lighthouse of 'what we want' vs 'what they last reported' (shadow). To replace a lamp you never rip out the only one: you install the new lamp next to the old, switch over, and if it doesn't light by morning the keeper flips back (A/B rollback). And you never ship a new lamp model to all islands on the same day.",
    he: "להפעיל צי זה כמו לנהל 500,000 מגדלורים על איים מרוחקים. לכל שומר יש תג זיהוי חתום שאי אפשר להעתיק (מפתח לכל מכשיר ב-secure element). הם מתקשרים בקשר לנמל מרכזי (broker) כשמזג האוויר מאפשר, ובנמל יש לוח לכל מגדלור עם 'מה אנחנו רוצים' מול 'מה הם דיווחו לאחרונה' (shadow). כדי להחליף מנורה אף פעם לא עוקרים את היחידה: מתקינים את החדשה ליד הישנה, מעבירים, ואם היא לא דולקת עד הבוקר השומר מחזיר את המתג (A/B rollback). ואף פעם לא שולחים דגם מנורה חדש לכל האיים באותו יום."
  },
  sections: [
    {
      h: { en: "Before anything else: who is this device?", he: "לפני הכול: מי המכשיר הזה?" },
      body: {
        en: `<p>Every message from the field claims to come from some device. If you can't verify that claim, nothing built on it can be trusted. So the first rule is that <strong>every device has its own credential</strong>. With one API key baked into the firmware, a single person who takes one device apart holds the key to the whole fleet.</p>
<p>The standard is an <strong>X.509 client certificate per device</strong>, used for mutual TLS with the broker. The private key is generated inside a <strong>secure element</strong> (such as Microchip ATECC608 or NXP SE050) or a <strong>TPM 2.0</strong>, and never leaves it. To extract it you'd have to attack the chip physically, because reading the flash isn't enough.</p>
<p>The practical question is when the device receives its certificate. There are three common answers. Compare what each one demands from the factory and what it leaves exposed:</p>
<table>
<tr><th>Provisioning model</th><th>How</th><th>Trade-off</th></tr>
<tr><td><strong>At manufacturing</strong></td><td>On the factory line the chip generates a keypair; your CA (or the chip vendor's pre-provisioning service) signs a cert with CN = serial; cert registered in the cloud.</td><td>Strongest; needs a trusted factory step and CA integration.</td></tr>
<tr><td><strong>Fleet provisioning by claim</strong> (AWS IoT) / <strong>DPS</strong> (Azure)</td><td>Devices ship with a shared, low-privilege <em>claim</em> cert that can only call the provisioning API; on first boot they generate a key, send a CSR, get a unique cert, and the claim is never used again.</td><td>Simple factory; the claim cert is a target — scope it tightly and validate with a pre-provisioning hook (serial allowlist).</td></tr>
<tr><td><strong>Just-in-time</strong> (JITP/JITR)</td><td>Device certs signed by your CA; the cloud auto-registers a device on its first TLS connect because it trusts the CA.</td><td>No per-device API calls; revocation and CA hygiene become critical.</td></tr>
</table>
<p>If the factory can do it, the first is the strongest. The second is popular because the production line stays simple, but remember that its claim certificate is shared by all devices, so it must be allowed to do nothing except ask for a real one.</p>
<p>Identity says who the device is. Next, limit what it may do: <code>thermo-00042</code> may publish only to <code>devices/thermo-00042/#</code>. In AWS IoT one policy covers the whole fleet, with variables such as <code>&#36;{iot:Connection.Thing.ThingName}</code>. Plan also for <strong>certificate rotation</strong>, because devices live 10-15 years and certificates and CAs don't, and for <strong>revocation</strong> of stolen or returned units.</p>
<blockquote>💡 Real world: Google Cloud IoT Core was retired on 16 August 2023, and customers had to move their fleets to other brokers. If identity is tied to a platform (its endpoint hostnames, its signed certificates), such a move means touching every device. Use your own CA, and a DNS name you control for the broker endpoint.</blockquote>
<p>The thermostat can now prove who it is. What does it say, and to whom?</p>`,
        he: `<p>כל הודעה מהשטח טוענת שהיא הגיעה ממכשיר מסוים. אם אי אפשר לאמת את הטענה הזאת, אי אפשר לסמוך על שום דבר שבנוי עליה. לכן הכלל הראשון הוא ש<strong>לכל מכשיר יש credential משלו</strong>. כש-API key אחד צרוב ב-firmware, מספיק שאדם אחד יפרק מכשיר אחד כדי להחזיק במפתח של כל הצי.</p>
<p>הסטנדרט הוא <strong>תעודת X.509 לכל מכשיר</strong>, שמשמשת ל-mutual TLS מול ה-broker. המפתח הפרטי נוצר בתוך <strong>secure element</strong> (כמו Microchip ATECC608 או NXP SE050) או בתוך <strong>TPM 2.0</strong>, ולעולם לא יוצא משם. כדי לחלץ אותו צריך לתקוף את השבב פיזית, כי לקרוא את ה-flash לא מספיק.</p>
<p>השאלה המעשית היא מתי המכשיר מקבל את התעודה שלו. יש שלוש תשובות נפוצות. השווה מה כל אחת דורשת מהמפעל, ומה היא משאירה חשוף:</p>
<table>
<tr><th>מודל provisioning</th><th>איך</th><th>Trade-off</th></tr>
<tr><td><strong>בייצור</strong></td><td>על פס הייצור השבב מייצר זוג מפתחות; ה-CA שלך (או שירות pre-provisioning של יצרן השבב) חותם תעודה עם CN = מספר סידורי; התעודה נרשמת בענן.</td><td>הכי חזק; דורש שלב אמין במפעל ואינטגרציה עם CA.</td></tr>
<tr><td><strong>Fleet provisioning by claim</strong> (AWS IoT) / <strong>DPS</strong> (Azure)</td><td>המכשירים יוצאים עם תעודת <em>claim</em> משותפת בהרשאה נמוכה שיכולה לקרוא רק ל-API של ה-provisioning; ב-boot הראשון הם מייצרים מפתח, שולחים CSR, מקבלים תעודה ייחודית, ו-claim לא משמש יותר.</td><td>מפעל פשוט; תעודת ה-claim היא מטרה — להגביל אותה היטב ולאמת עם pre-provisioning hook (allowlist של מספרים סידוריים).</td></tr>
<tr><td><strong>Just-in-time</strong> (JITP/JITR)</td><td>תעודות המכשירים חתומות על ידי ה-CA שלך; הענן רושם מכשיר אוטומטית ב-TLS connect הראשון כי הוא סומך על ה-CA.</td><td>בלי קריאות API לכל מכשיר; revocation והיגיינת CA נהיות קריטיות.</td></tr>
</table>
<p>אם המפעל מסוגל, האפשרות הראשונה היא החזקה ביותר. השנייה פופולרית כי פס הייצור נשאר פשוט, אבל זכור שתעודת ה-claim משותפת לכל המכשירים, ולכן אסור שהיא תוכל לעשות משהו חוץ מלבקש תעודה אמיתית.</p>
<p>הזהות אומרת מי המכשיר. עכשיו מגבילים מה מותר לו לעשות: המכשיר <code>thermo-00042</code> רשאי לפרסם רק ל-<code>devices/thermo-00042/#</code>. ב-AWS IoT מספיקה policy אחת לכל הצי, עם משתנים כמו <code>&#36;{iot:Connection.Thing.ThingName}</code>. תכנן גם <strong>רוטציה של תעודות</strong>, כי מכשירים חיים 10 עד 15 שנה ותעודות ו-CAs לא, וגם <strong>revocation</strong> ליחידות גנובות או כאלה שהוחזרו.</p>
<blockquote>💡 מהשטח: Google Cloud IoT Core נסגר ב-16 באוגוסט 2023, ולקוחות נאלצו להעביר ציים ל-brokers אחרים. אם הזהות קשורה לפלטפורמה (שמות ה-endpoint שלה, תעודות שהיא חתמה), מעבר כזה אומר לגעת בכל מכשיר. השתמש ב-CA משלך, ובשם DNS שבשליטתך בשביל ה-endpoint של ה-broker.</blockquote>
<p>התרמוסטט כבר יכול להוכיח מי הוא. מה הוא אומר, ולמי?</p>`
      }
    },
    {
      h: { en: "Talking through a broker, and a document that remembers", he: "לדבר דרך broker, ומסמך שזוכר" },
      body: {
        en: `<p>Devices rarely talk to your backend directly. They keep one long-lived connection to a <strong>broker</strong>, publish messages to topics and subscribe to others. The default protocol is <strong>MQTT</strong> (TCP 1883, TLS 8883, or over WebSockets), with a header of only 2 bytes at minimum. Five of its features were made for exactly the problems a fleet has:</p>
<ul>
<li><strong>QoS</strong> is the delivery promise. QoS 0 is at most once, QoS 1 is at least once (the receiver sends a PUBACK, and the sender retries, so expect duplicates), and QoS 2 is exactly once with a 4-step handshake (PUBREC, PUBREL, PUBCOMP). The promise covers one hop, between the device and the broker, and not the whole path. AWS IoT Core doesn't support QoS 2.</li>
<li><strong>Retained message</strong>: the broker keeps the last message of a topic and gives it to every new subscriber. It suits "current config" or "last known state".</li>
<li><strong>Last Will</strong>: a message the broker publishes for the device if it disappears without a clean DISCONNECT, after about 1.5× the keep-alive interval. This is how you detect presence.</li>
<li><strong>Persistent sessions</strong> (clean session = false): the broker queues QoS 1 and 2 messages for a device that's offline.</li>
<li><strong>MQTT 5</strong> (OASIS, 2019) adds expiry for sessions and messages, reason codes, user properties, request/response, topic aliases that save bytes on long topics, and shared subscriptions (<code>$share/group/topic</code>) that balance the load between backends.</li>
</ul>
<p>In this command a device publishes one measurement. Look for its certificate, its own topic and the QoS:</p>
<pre>mosquitto_pub -h broker.example.com -p 8883 \\
  --cafile ca.pem --cert thermo-00042.crt --key thermo-00042.key \\
  -i thermo-00042 -t devices/thermo-00042/telemetry -q 1 \\
  -m '{"ts":1763200000,"temp_c":21.4,"fw":"4.1.3","hw":"rev-B"}'</pre>
<p>The certificate and key prove the identity from the previous section, the topic is the only one it may write to, and <code>-q 1</code> asks for a confirmation. The payload includes the firmware version and the hardware revision, and we'll need both when we roll out an update.</p>
<p>Some devices can't afford even that. A small battery sensor may use <strong>CoAP</strong> (RFC 7252, UDP 5683, DTLS 5684), with REST-like GET, PUT and POST, confirmable messages, and <em>observe</em> in place of a subscription. <strong>LwM2M</strong> (OMA SpecWorks) builds device <em>management</em> on top of CoAP, with a standard object model (Object 3 = Device, Object 5 = Firmware Update). It's popular with cellular NB-IoT and LTE-M.</p>
<p>On the other side you choose a broker or a platform. The main question is how much you want to run yourself:</p>
<table>
<tr><th>Broker / platform</th><th>Notes</th></tr>
<tr><td><strong>AWS IoT Core</strong></td><td>Managed MQTT/HTTPS, rules engine to Kinesis/Lambda/S3, Device Shadow, Jobs (OTA), fleet provisioning, Device Defender.</td></tr>
<tr><td><strong>Azure IoT Hub</strong></td><td>Device twins, DPS, direct methods, cloud-to-device messages, IoT Edge.</td></tr>
<tr><td><strong>EMQX</strong></td><td>Clustered broker built on Erlang. Since version 5.9 it's under the Business Source License, and a cluster needs a license file; vendor benchmark of 100M connections on a 23-node cluster.</td></tr>
<tr><td><strong>Mosquitto</strong></td><td>Lightweight single-threaded C broker; great for gateways, labs and modest fleets, not millions of connections.</td></tr>
</table>
<p>A broker passes messages on, but the backend also needs a state. What if a user changes the temperature while the thermostat is offline? For that there's the <strong>device shadow</strong> (in Azure, a <strong>twin</strong>), a JSON document in the cloud for each device. It holds <code>desired</code>, what the backend wants, and <code>reported</code>, what the device last said. The platform computes the difference and delivers it when the device reconnects:</p>
<pre>// $aws/things/thermo-00042/shadow/update/delta
{ "state": { "setpoint_c": 22, "fw_target": "4.2.0" }, "version": 117 }</pre>
<p>The device receives only what it has to change, together with a version number. Applications read and write the shadow and never the device itself, so a thermostat that was offline for three days still reaches the right state.</p>
<p>Offline for three days sounds extreme. In a fleet it's an ordinary week.</p>`,
        he: `<p>מכשירים כמעט אף פעם לא מדברים ישירות עם ה-backend שלך. הם מחזיקים connection אחד ארוך ל-<strong>broker</strong>, מפרסמים הודעות ל-topics ונרשמים ל-topics אחרים. פרוטוקול ברירת המחדל הוא <strong>MQTT</strong> (TCP 1883, TLS 8883, או מעל WebSockets), עם header של 2 bytes בלבד לכל הפחות. חמש מהיכולות שלו נוצרו בדיוק בשביל הבעיות של צי:</p>
<ul>
<li><strong>QoS</strong> הוא ההבטחה על המסירה. QoS 0 הוא לכל היותר פעם אחת. QoS 1 הוא לפחות פעם אחת (הצד המקבל שולח PUBACK והשולח מנסה שוב, ולכן צפה לכפילויות). QoS 2 הוא בדיוק פעם אחת, עם handshake של 4 שלבים (PUBREC, PUBREL, PUBCOMP). ההבטחה חלה על hop אחד, בין המכשיר ל-broker, ולא על כל הדרך. AWS IoT Core לא תומך ב-QoS 2.</li>
<li><strong>Retained message</strong>: ה-broker שומר את ההודעה האחרונה של topic ונותן אותה לכל subscriber חדש. זה מתאים ל"קונפיגורציה הנוכחית" או ל"מצב האחרון הידוע".</li>
<li><strong>Last Will</strong>: הודעה שה-broker מפרסם בשם המכשיר אם הוא נעלם בלי DISCONNECT מסודר, אחרי בערך פי 1.5 מה-interval של ה-keep-alive. ככה מזהים נוכחות.</li>
<li><strong>Persistent sessions</strong> (clean session = false): ה-broker שומר בתור הודעות QoS 1 ו-QoS 2 למכשיר שהוא offline.</li>
<li><strong>MQTT 5</strong> (OASIS, 2019) מוסיף תפוגה ל-sessions ולהודעות, reason codes, user properties, תבנית של request/response, topic aliases שחוסכים bytes ב-topics ארוכים, ו-shared subscriptions (<code>$share/group/topic</code>) שמאזנים את העומס בין backends.</li>
</ul>
<p>בפקודה הזאת מכשיר מפרסם מדידה אחת. חפש את התעודה שלו, את ה-topic שלו ואת ה-QoS:</p>
<pre>mosquitto_pub -h broker.example.com -p 8883 \\
  --cafile ca.pem --cert thermo-00042.crt --key thermo-00042.key \\
  -i thermo-00042 -t devices/thermo-00042/telemetry -q 1 \\
  -m '{"ts":1763200000,"temp_c":21.4,"fw":"4.1.3","hw":"rev-B"}'</pre>
<p>התעודה והמפתח מוכיחים את הזהות מהחלק הקודם, ה-topic הוא היחיד שמותר לו לכתוב אליו, ו-<code>-q 1</code> מבקש אישור. ה-payload כולל את גרסת ה-firmware ואת ה-hardware revision, ונצטרך את שניהם כשנפיץ עדכון.</p>
<p>יש מכשירים שגם זה יקר מדי בשבילם. חיישן קטן על סוללה יכול להשתמש ב-<strong>CoAP</strong> (RFC 7252, UDP 5683, DTLS 5684), עם GET, PUT ו-POST בסגנון REST, הודעות confirmable, ו-<em>observe</em> במקום subscription. <strong>LwM2M</strong> (של OMA SpecWorks) בונה <em>ניהול</em> מכשירים מעל CoAP, עם מודל אובייקטים סטנדרטי (Object 3 = Device, Object 5 = Firmware Update). הוא פופולרי בסלולר, ב-NB-IoT וב-LTE-M.</p>
<p>בצד השני בוחרים broker או פלטפורמה. השאלה העיקרית היא כמה אתה רוצה להפעיל בעצמך:</p>
<table>
<tr><th>Broker / פלטפורמה</th><th>הערות</th></tr>
<tr><td><strong>AWS IoT Core</strong></td><td>MQTT/HTTPS מנוהל, rules engine ל-Kinesis/Lambda/S3, Device Shadow, Jobs (OTA), fleet provisioning, Device Defender.</td></tr>
<tr><td><strong>Azure IoT Hub</strong></td><td>Device twins, DPS, direct methods, הודעות cloud-to-device, IoT Edge.</td></tr>
<tr><td><strong>EMQX</strong></td><td>Broker מבוזר שבנוי על Erlang. מגרסה 5.9 הוא תחת Business Source License, ו-cluster דורש קובץ רישיון; benchmark של היצרן עם 100M connections על cluster של 23 nodes.</td></tr>
<tr><td><strong>Mosquitto</strong></td><td>Broker קליל ב-C עם thread יחיד; מעולה ל-gateways, למעבדה ולציים צנועים, לא למיליוני connections.</td></tr>
</table>
<p>broker מעביר הודעות הלאה, אבל ה-backend צריך גם state. מה אם משתמש משנה את הטמפרטורה בזמן שהתרמוסטט offline? בשביל זה יש <strong>device shadow</strong> (ב-Azure קוראים לו <strong>twin</strong>), מסמך JSON בענן לכל מכשיר. יש בו <code>desired</code>, מה שה-backend רוצה, ו-<code>reported</code>, מה שהמכשיר אמר לאחרונה. הפלטפורמה מחשבת את ההפרש ומוסרת אותו כשהמכשיר מתחבר מחדש:</p>
<pre>// $aws/things/thermo-00042/shadow/update/delta
{ "state": { "setpoint_c": 22, "fw_target": "4.2.0" }, "version": 117 }</pre>
<p>המכשיר מקבל רק את מה שהוא צריך לשנות, יחד עם מספר גרסה. אפליקציות קוראות וכותבות ל-shadow ואף פעם לא למכשיר עצמו, ולכן גם תרמוסטט שהיה offline שלושה ימים מגיע בסוף למצב הנכון.</p>
<p>שלושה ימים offline נשמע קיצוני. בצי זה שבוע רגיל.</p>`
      }
    },
    {
      h: { en: "Assume the network is broken", he: "צא מנקודת הנחה שהרשת שבורה" },
      body: {
        en: `<p>Cellular has dead zones, home routers reboot, and an NB-IoT device may wake for 2 seconds every hour. So design as if being offline were the normal state. Four rules follow from that.</p>
<p><strong>Act locally.</strong> The thermostat keeps heating by its last setpoint when the cloud is gone. The cloud coordinates, and it must not be part of the control loop.</p>
<p><strong>Store and forward.</strong> Keep telemetry on the device in a buffer of limited size (flash wears out), with timestamps from the device, and upload it in batches when there's a connection. The backend must therefore accept late data that arrives out of order, and sort it by event time.</p>
<p><strong>Expect duplicates and old news.</strong> QoS 1 delivers some messages twice, so processing must be idempotent. The <code>version</code> in the shadow lets you reject an update that's older than what you have.</p>
<p><strong>Reconnect politely.</strong> When a broker restarts, the whole fleet notices at once. A million TLS handshakes in a few seconds will bring down the broker, and the authentication service behind it. Use exponential backoff with a cap (for example from 5 seconds up to 10 minutes) and add random jitter.</p>
<p>The other side of scale is the data. Do the calculation before choosing tools: 1M devices sending one message every 10 seconds are <strong>100k messages per second</strong>. At 200 bytes each that's about 20 MB/s, or <strong>1.7 TB per day</strong> of raw data. A typical pipeline looks like this. Notice how soon the data leaves the broker:</p>
<pre>devices --MQTT/TLS--&gt; broker cluster --rules / shared subs--&gt; Kafka / Kinesis
                                                                 |--&gt; stream processing (alerts, dedup, downsampling)
                                                                 |--&gt; time-series DB (InfluxDB, TimescaleDB): hot 30 days
                                                                 '--&gt; object storage (Parquet): cold, years, analytics</pre>
<p>The broker isn't a database, so it hands everything to a durable log, and from there one copy goes to alerts, one to recent history and one to cheap long-term storage. Downsample the old data (raw 10 s → 1 min → 1 h) and set a retention for each tier, or the storage bill grows forever.</p>
<p>Be careful with one habit from server monitoring: <code>device_id</code> as a Prometheus label, with 1M devices, will kill Prometheus. Fleet telemetry belongs in a time-series or columnar database, and Prometheus gets the fleet's <em>aggregates</em>.</p>
<p>You can also send less. <strong>Edge compute</strong> runs code near the devices, on a gateway that filters, runs ML inference or translates protocols (Modbus or BLE → MQTT), and uploads conclusions rather than raw readings. The common options are AWS IoT Greengrass v2 (components, Lambda or containers, with a local MQTT broker), Azure IoT Edge (modules that are containers managed from IoT Hub), and on stronger gateways <strong>K3s</strong>, a lightweight Kubernetes in one binary.</p>
<blockquote>⚠️ Production tip: monitor the fleet as populations and not as individuals. Track the percentage connected (by region, hardware revision and firmware), the reconnect, reboot and crash rates, boot success after an update, the distribution of firmware versions, and a histogram of last-seen age. A 2% drop in "connected" in one hardware revision is a page. One offline device isn't.</blockquote>
<p>Those population metrics are what will tell us whether the fix from the opening is safe to continue. Now we can finally ship it.</p>`,
        he: `<p>בסלולר יש אזורים מתים, ראוטרים ביתיים עושים reboot, ומכשיר NB-IoT יכול להתעורר ל-2 שניות כל שעה. לכן תכנן כאילו המצב הרגיל הוא offline. מזה נובעים ארבעה כללים.</p>
<p><strong>פעל מקומית.</strong> התרמוסטט ממשיך לחמם לפי ה-setpoint האחרון גם כשהענן לא זמין. הענן מתאם, ואסור שהוא יהיה חלק מה-control loop.</p>
<p><strong>Store and forward.</strong> שמור telemetry על המכשיר ב-buffer בגודל מוגבל (flash נשחק), עם timestamps מהמכשיר, והעלה אותו ב-batches כשיש חיבור. לכן ה-backend חייב לקבל נתונים מאוחרים ולא מסודרים, ולסדר אותם לפי event time.</p>
<p><strong>צפה לכפילויות ולחדשות ישנות.</strong> QoS 1 מוסר חלק מההודעות פעמיים, ולכן העיבוד חייב להיות אידמפוטנטי. ה-<code>version</code> ב-shadow מאפשר לדחות עדכון שישן יותר ממה שכבר יש לך.</p>
<p><strong>התחבר מחדש בנימוס.</strong> כש-broker עושה restart, כל הצי מרגיש את זה בבת אחת. מיליון handshakes של TLS בכמה שניות יפילו את ה-broker, ואת שירות האימות שמאחוריו. השתמש ב-exponential backoff עם תקרה (למשל מ-5 שניות ועד 10 דקות) והוסף jitter אקראי.</p>
<p>הצד השני של הסקייל הוא הנתונים. עשה את החישוב לפני שאתה בוחר כלים: 1M מכשירים ששולחים הודעה כל 10 שניות הם <strong>100k הודעות בשנייה</strong>. עם 200 bytes להודעה זה בערך 20 MB/s, או <strong>1.7 TB ליום</strong> של נתונים גולמיים. pipeline טיפוסי נראה ככה. שים לב כמה מהר הנתונים עוזבים את ה-broker:</p>
<pre>devices --MQTT/TLS--&gt; broker cluster --rules / shared subs--&gt; Kafka / Kinesis
                                                                 |--&gt; stream processing (alerts, dedup, downsampling)
                                                                 |--&gt; time-series DB (InfluxDB, TimescaleDB): hot 30 days
                                                                 '--&gt; object storage (Parquet): cold, years, analytics</pre>
<p>ה-broker הוא לא מסד נתונים, ולכן הוא מוסר הכול ל-log עמיד, ומשם עותק אחד הולך להתראות, אחד להיסטוריה הקרובה ואחד לאחסון זול לטווח ארוך. עשה downsampling לנתונים הישנים (10 שניות ← דקה ← שעה) וקבע retention לכל שכבה, אחרת חשבון האחסון גדל לנצח.</p>
<p>היזהר מהרגל אחד שמגיע מניטור של שרתים: <code>device_id</code> בתור label ב-Prometheus, עם 1M מכשירים, יהרוג את Prometheus. telemetry של צי שייך למסד נתונים מסוג time-series או columnar, ו-Prometheus מקבל את ה<em>אגרגציות</em> של הצי.</p>
<p>אפשר גם לשלוח פחות. <strong>Edge compute</strong> מריץ קוד קרוב למכשירים, על gateway שמסנן, מריץ ML inference או מתרגם פרוטוקולים (מ-Modbus או מ-BLE ל-MQTT), ומעלה מסקנות במקום קריאות גולמיות. האפשרויות הנפוצות הן AWS IoT Greengrass v2 (components, Lambda או containers, עם MQTT broker מקומי), Azure IoT Edge (modules שהם containers ומנוהלים מ-IoT Hub), ועל gateways חזקים יותר <strong>K3s</strong>, גרסה קלה של Kubernetes בבינארי אחד.</p>
<blockquote>⚠️ טיפ לפרודקשן: נטר את הצי בתור אוכלוסיות ולא בתור פרטים. עקוב אחרי אחוז המחוברים (לפי אזור, hardware revision ו-firmware), קצבי ה-reconnect, ה-reboot וה-crash, הצלחת boot אחרי עדכון, התפלגות גרסאות ה-firmware והיסטוגרמה של הזמן מאז last-seen. ירידה של 2% ב"מחוברים" ב-hardware revision אחד היא page. מכשיר אחד שהוא offline הוא לא.</blockquote>
<p>מדדי האוכלוסייה האלה הם מה שיגיד לנו אם בטוח להמשיך עם התיקון מהפתיחה. עכשיו אפשר סוף סוף לשלוח אותו.</p>`
      }
    },
    {
      h: { en: "Shipping the fix without killing the device", he: "לשלוח את התיקון בלי להרוג את המכשיר" },
      body: {
        en: `<p>An over-the-air (OTA) update is a deploy to hardware you can't reach, over a network that may drop in the middle, on power that may be cut in the middle of a write. A failed server deploy costs minutes. A device that no longer boots, a <strong>brick</strong>, costs a technician's visit or a replacement, and for 100,000 units that's a recall.</p>
<p>The basic protection is never to overwrite the system you're running from. In an <strong>A/B update</strong> the device has two root filesystem slots. It runs from A and writes the new image to B in the background, so an interruption does no harm. Then it verifies B and tells the bootloader "try B once".</p>
<p>What if B is bad? The bootloader counts boot attempts, and the new system has to prove itself: the network is up, the application runs, the broker answers. Only then does it mark the slot as good. If B crashes, hangs (a hardware watchdog resets it) or never confirms, the counter passes the limit and the bootloader returns to A. Follow the counter in this example:</p>
<pre># U-Boot environment used by Mender/RAUC/SWUpdate-style A/B
bootcount=1          # incremented by U-Boot on every boot attempt
bootlimit=3          # after 3 failed attempts...
upgrade_available=1  # set by the updater when a new slot is pending
altbootcmd=run swap_slot_and_boot   # ...boot the previous slot instead

# after the health check passes, userspace commits:
$ mender-update commit          # Mender
$ rauc status mark-good         # RAUC (resets bootcount, clears upgrade_available)</pre>
<p>The important line is the last step, the commit. The whole rollback depends on it running late, after a real health check. If you mark the slot good as soon as the kernel boots, an application that crashes a minute later has no way back.</p>
<p>Two copies of the system cost flash, and full images cost data. The alternatives trade one cost for another:</p>
<table>
<tr><th>Technique</th><th>What it buys</th><th>Cost</th></tr>
<tr><td>A/B slots</td><td>Atomic switch, automatic rollback</td><td>2× rootfs flash</td></tr>
<tr><td>Single slot + recovery partition</td><td>Less flash</td><td>Device is down during update; recovery path must be perfect</td></tr>
<tr><td>Delta updates (binary diff, casync/RAUC adaptive, Mender delta)</td><td>Often 5-20× smaller downloads — matters on cellular data plans</td><td>Requires an exact known base version; more CPU on device</td></tr>
<tr><td>Container/app-level updates (Greengrass components, IoT Edge modules)</td><td>Fast, small, frequent</td><td>Doesn't update kernel/bootloader</td></tr>
</table>
<p><strong>Signatures.</strong> A device that accepts any image will one day accept an attacker's. Sign images offline, with a key in an HSM and not on the CI runner, and have the device verify the signature <em>before</em> installing. <strong>Secure boot</strong> extends the check to every start: the ROM verifies the bootloader (a key hash fused in eFuses), the bootloader verifies the signed kernel, and dm-verity verifies the blocks of the root filesystem.</p>
<p>Add <strong>anti-rollback</strong>, a version counter that only goes up (in an eFuse or RPMB), or an attacker could install an old signed image with a known hole. TUF, and Uptane for vehicles, formalize the metadata and key roles behind all this.</p>
<p><strong>Cohorts.</strong> Never update everyone at once: internal devices → 1% → 5% → 25% → 100%. A random 1% isn't enough, because it may miss one hardware revision completely. <em>Stratify</em> each cohort by hardware revision, region, carrier and current firmware, so every combination appears early.</p>
<p>Continue to the next stage only if the fleet's metrics are good: boot success, rollback count, crash rate, reconnection within N minutes. Stop automatically when they aren't. AWS IoT Jobs supports rollout rates and abort rules, for example to stop if more than 5% of the first 1,000 devices fail. And be very careful with updates to the bootloader itself, the one component A/B doesn't protect.</p>
<p>You don't have to build this. On the device there's <strong>Mender</strong> (client and server, A/B root filesystem, integration with Yocto and Debian), <strong>SWUpdate</strong> (a flexible updater with Lua handlers and signed .swu files) and <strong>RAUC</strong> (A/B slots and signed bundles, often with Yocto). In the cloud, AWS IoT Jobs and Azure Device Update for IoT Hub orchestrate the rollout.</p>
<p>It's a lot of machinery for a one-line fix. What happens to companies that skip it?</p>`,
        he: `<p>עדכון OTA (over-the-air) הוא deploy לחומרה שאי אפשר להגיע אליה, דרך רשת שעלולה ליפול באמצע, על חשמל שעלול להיפסק באמצע כתיבה. deploy כושל לשרת עולה דקות. מכשיר שכבר לא עולה, <strong>לבנה</strong>, עולה ביקור טכנאי או החלפה, וב-100,000 יחידות זה ריקול.</p>
<p>ההגנה הבסיסית היא אף פעם לא לדרוס את המערכת שממנה אתה רץ. ב<strong>עדכון A/B</strong> יש למכשיר שני slots של root filesystem. הוא רץ מ-A וכותב את ה-image החדש ל-B ברקע, ולכן הפרעה באמצע לא מזיקה. אחר כך הוא מאמת את B ואומר ל-bootloader "נסה את B פעם אחת".</p>
<p>ומה אם B גרוע? ה-bootloader סופר ניסיונות boot, והמערכת החדשה צריכה להוכיח את עצמה: הרשת למעלה, האפליקציה רצה, ה-broker עונה. רק אז היא מסמנת את ה-slot כטוב. אם B קורס, נתקע (hardware watchdog מאפס אותו) או אף פעם לא מאשר, המונה עובר את הגבול וה-bootloader חוזר ל-A. עקוב אחרי המונה בדוגמה הזאת:</p>
<pre># U-Boot environment used by Mender/RAUC/SWUpdate-style A/B
bootcount=1          # incremented by U-Boot on every boot attempt
bootlimit=3          # after 3 failed attempts...
upgrade_available=1  # set by the updater when a new slot is pending
altbootcmd=run swap_slot_and_boot   # ...boot the previous slot instead

# after the health check passes, userspace commits:
$ mender-update commit          # Mender
$ rauc status mark-good         # RAUC (resets bootcount, clears upgrade_available)</pre>
<p>השורה החשובה היא הצעד האחרון, ה-commit. כל ה-rollback תלוי בכך שהוא ירוץ מאוחר, אחרי health check אמיתי. אם תסמן את ה-slot כטוב ברגע שה-kernel עולה, לאפליקציה שקורסת דקה אחר כך אין דרך חזרה.</p>
<p>שני עותקים של המערכת עולים ב-flash, ו-images מלאים עולים בתעבורה. החלופות מחליפות מחיר אחד באחר:</p>
<table>
<tr><th>טכניקה</th><th>מה היא נותנת</th><th>מחיר</th></tr>
<tr><td>A/B slots</td><td>מעבר אטומי, rollback אוטומטי</td><td>פי 2 flash ל-rootfs</td></tr>
<tr><td>Slot יחיד + מחיצת recovery</td><td>פחות flash</td><td>המכשיר למטה בזמן העדכון; מסלול ה-recovery חייב להיות מושלם</td></tr>
<tr><td>Delta updates (binary diff, casync/RAUC adaptive, Mender delta)</td><td>הורדות קטנות לרוב פי 5-20 — חשוב בחבילות גלישה סלולריות</td><td>דורש גרסת בסיס ידועה ומדויקת; יותר CPU על המכשיר</td></tr>
<tr><td>עדכונים ברמת container/app (Greengrass components, IoT Edge modules)</td><td>מהיר, קטן, תכוף</td><td>לא מעדכן kernel/bootloader</td></tr>
</table>
<p><strong>חתימות.</strong> מכשיר שמקבל כל image יקבל יום אחד גם את זה של התוקף. חתום על images במצב offline, עם מפתח שנמצא ב-HSM ולא ב-runner של ה-CI, וגרום למכשיר לאמת את החתימה <em>לפני</em> ההתקנה. <strong>Secure boot</strong> מרחיב את הבדיקה לכל הפעלה: ה-ROM מאמת את ה-bootloader (hash של המפתח צרוב ב-eFuses), ה-bootloader מאמת את ה-kernel החתום, ו-dm-verity מאמת את הבלוקים של ה-root filesystem.</p>
<p>הוסף <strong>anti-rollback</strong>, מונה גרסאות שרק עולה (ב-eFuse או ב-RPMB), אחרת תוקף יוכל להתקין image חתום ישן עם חור ידוע. TUF, ובעולם הרכב Uptane, מגדירים פורמלית את ה-metadata ואת תפקידי המפתחות שמאחורי כל זה.</p>
<p><strong>Cohorts.</strong> אף פעם אל תעדכן את כולם בבת אחת: מכשירים פנימיים ← 1% ← 5% ← 25% ← 100%. אחוז אקראי לא מספיק, כי הוא עלול לפספס לגמרי hardware revision אחד. <em>רבד</em> כל cohort לפי hardware revision, אזור, ספק סלולר ו-firmware נוכחי, כדי שכל שילוב יופיע מוקדם.</p>
<p>המשך לשלב הבא רק אם מדדי הצי טובים: הצלחת boot, מספר rollbacks, קצב crash, חיבור מחדש תוך N דקות. כשהם לא טובים, עצור אוטומטית. AWS IoT Jobs תומך בקצב rollout ובכללי abort, למשל לעצור אם יותר מ-5% מתוך 1,000 המכשירים הראשונים נכשלים. והיזהר מאוד בעדכונים של ה-bootloader עצמו, הרכיב היחיד ש-A/B לא מגן עליו.</p>
<p>לא חייבים לבנות את זה לבד. על המכשיר יש <strong>Mender</strong> (client ושרת, A/B ל-root filesystem, אינטגרציה עם Yocto ועם Debian), <strong>SWUpdate</strong> (updater גמיש עם handlers ב-Lua וקבצי swu חתומים) ו-<strong>RAUC</strong> (slots של A/B ו-bundles חתומים, לעיתים קרובות עם Yocto). בענן, AWS IoT Jobs ו-Azure Device Update for IoT Hub מתזמרים את ה-rollout.</p>
<p>זה הרבה מנגנון בשביל תיקון של שורה אחת. מה קורה לחברות שמוותרות עליו?</p>`
      }
    },
    {
      h: { en: "What an unpatched fleet does, and what the law now says", he: "מה עושה צי בלי עדכונים, ומה החוק אומר היום" },
      body: {
        en: `<p>In 2016 a piece of malware called <strong>Mirai</strong> scanned the internet for Telnet on cameras and video recorders, and logged in with a list of ~60 factory-default usernames and passwords. That was enough to build a huge botnet.</p>
<p>It hit the site Krebs on Security with ~620 Gbps and the hosting company OVH with ~1 Tbps. On 21 October 2016 it took down the DNS provider Dyn, and Twitter, GitHub, Netflix and others became unreachable for parts of the US. The source code was published, and variants still circulate.</p>
<p>No clever attack was needed, so the lessons are basic hygiene:</p>
<ul>
<li>No universal default passwords. No Telnet, debug shells or open SSH in production images, and JTAG and UART disabled or locked.</li>
<li>Devices make <em>outbound</em> connections to the broker, and nothing on them listens on the internet.</li>
<li>Each device has its own credential, topic policies with least privilege, and a certificate you can revoke.</li>
<li>A signed update channel works for the whole supported life of the device. Being able to patch is the most important security feature there is.</li>
<li>The fleet is watched for anomalies: traffic spikes, new destinations, authentication failures (AWS IoT Device Defender, broker metrics).</li>
</ul>
<p>You've already met most of this list in the previous sections. What changed since Mirai is that a good part of it is now law. When reading the table, look for the dates and for who is covered, and check the exact text for your product with counsel:</p>
<table>
<tr><th>Rule</th><th>Key points</th></tr>
<tr><td><strong>EU Cyber Resilience Act</strong> — Regulation (EU) 2024/2847</td><td>Entered into force 10 December 2024. Covers "products with digital elements" sold in the EU. Obligation to report actively exploited vulnerabilities and severe incidents has applied since 11 September 2026; most other obligations (secure by design and by default, no known exploitable vulnerabilities at release, vulnerability handling, security updates for a support period that is generally at least 5 years unless the product's expected use is shorter, SBOM in the technical documentation, CE marking) apply from 11 December 2027.</td></tr>
<tr><td><strong>UK PSTI Act</strong></td><td>In force since 29 April 2024 for consumer connectable products: bans universal default passwords, requires a vulnerability disclosure contact and a published minimum support period.</td></tr>
<tr><td><strong>ETSI EN 303 645</strong></td><td>The consumer IoT security baseline standard many of these laws reference.</td></tr>
</table>
<p>The reporting obligation in the first row is already in force, so a manufacturer that sells in the EU needs a process for it today, and not in 2027.</p>
<blockquote>💡 Real world: the CRA turns "we'll stop shipping updates after two years" from a business decision into a compliance problem. OTA infrastructure, management of signing keys and generation of an SBOM (see <a href="#/lesson/staff-supply-chain">supply-chain security</a>) move from nice-to-have to the launch checklist.</blockquote>
<p>Back to the one-line fix and the 100,000 thermostats. You sign the image, send it to your own devices and then to a stratified 1%, and watch boot success and reconnects. A device that fails goes back to slot A by itself, and a cohort that fails stops the rollout. Remember the order: an identity for each device, a broker with a shadow, offline as the normal state, and updates that are signed, A/B and gradual. The same thinking for servers is in <a href="#/lesson/release-engineering">release engineering</a>.</p>`,
        he: `<p>ב-2016 תוכנה זדונית בשם <strong>Mirai</strong> סרקה את האינטרנט אחרי Telnet על מצלמות ועל מכשירי הקלטה, והתחברה עם רשימה של כ-60 שמות משתמש וסיסמאות של ברירת מחדל מהמפעל. זה הספיק כדי לבנות botnet ענק.</p>
<p>הוא תקף את האתר Krebs on Security עם כ-620 Gbps, ואת חברת האחסון OVH עם כ-1 Tbps. ב-21 באוקטובר 2016 הוא הפיל את ספק ה-DNS בשם Dyn, והאתרים של Twitter, של GitHub, של Netflix ושל אחרים לא היו נגישים בחלקים מארה"ב. קוד המקור פורסם, וגרסאות שלו עדיין מסתובבות.</p>
<p>לא היה צורך בתקיפה מתוחכמת, ולכן הלקחים הם היגיינה בסיסית:</p>
<ul>
<li>אין סיסמאות ברירת מחדל אחידות. אין Telnet, debug shells או SSH פתוח ב-images של פרודקשן, ו-JTAG ו-UART כבויים או נעולים.</li>
<li>המכשירים יוצרים connections <em>יוצאים</em> אל ה-broker, ושום דבר עליהם לא מאזין לאינטרנט.</li>
<li>לכל מכשיר יש credential משלו, policies של topics עם least privilege, ותעודה שאפשר לבטל.</li>
<li>ערוץ עדכונים חתום עובד לכל אורך חיי התמיכה של המכשיר. היכולת לעשות patch היא יכולת האבטחה החשובה ביותר.</li>
<li>מחפשים אנומליות בצי: קפיצות בתעבורה, יעדים חדשים, כשלי אימות (AWS IoT Device Defender, מדדים של ה-broker).</li>
</ul>
<p>את רוב הרשימה הזאת כבר פגשת בחלקים הקודמים. מה שהשתנה מאז Mirai הוא שחלק גדול ממנה הוא היום חוק. בקריאת הטבלה חפש את התאריכים ועל מי החוק חל, ובדוק את הנוסח המדויק למוצר שלך עם יועץ משפטי:</p>
<table>
<tr><th>חקיקה</th><th>עיקרי הדברים</th></tr>
<tr><td><strong>EU Cyber Resilience Act</strong> — Regulation (EU) 2024/2847</td><td>נכנס לתוקף ב-10 בדצמבר 2024. חל על "מוצרים עם רכיבים דיגיטליים" שנמכרים באיחוד. חובת הדיווח על חולשות שמנוצלות באופן פעיל ועל אירועים חמורים חלה כבר מ-11 בספטמבר 2026; רוב החובות האחרות (secure by design ו-by default, בלי חולשות ידועות שניתנות לניצול בשחרור, טיפול בחולשות, עדכוני אבטחה לתקופת תמיכה של לפחות 5 שנים בדרך כלל, אלא אם השימוש הצפוי במוצר קצר יותר, SBOM בתיעוד הטכני, סימון CE) חלות מ-11 בדצמבר 2027.</td></tr>
<tr><td><strong>UK PSTI Act</strong></td><td>בתוקף מ-29 באפריל 2024 למוצרי צריכה מחוברים: אוסר סיסמאות דיפולטיות אחידות, דורש כתובת לדיווח חולשות ותקופת תמיכה מינימלית מפורסמת.</td></tr>
<tr><td><strong>ETSI EN 303 645</strong></td><td>תקן הבסיס לאבטחת IoT צרכני שהרבה מהחוקים האלה מפנים אליו.</td></tr>
</table>
<p>חובת הדיווח שבשורה הראשונה כבר בתוקף, ולכן יצרן שמוכר באיחוד האירופי צריך תהליך בשבילה כבר היום, ולא ב-2027.</p>
<blockquote>💡 מהשטח: ה-CRA הופך את "נפסיק לשחרר עדכונים אחרי שנתיים" מהחלטה עסקית לבעיית compliance. תשתית OTA, ניהול של מפתחות חתימה ויצירת SBOM (ראה את השיעור על <a href="#/lesson/staff-supply-chain">אבטחת שרשרת האספקה</a>) עוברים מ-nice-to-have לרשימת התנאים להשקה.</blockquote>
<p>נחזור לתיקון של שורה אחת ול-100,000 התרמוסטטים. אתה חותם על ה-image, שולח אותו למכשירים שלכם ואז ל-1% מרובד, ועוקב אחרי הצלחת ה-boot והחיבורים מחדש. מכשיר שנכשל חוזר לבד ל-slot A, ו-cohort שנכשל עוצר את ה-rollout. זכור את הסדר: זהות לכל מכשיר, broker עם shadow, offline בתור המצב הרגיל, ועדכונים חתומים, במבנה A/B, ובהדרגה. אותה חשיבה בעולם השרתים נמצאת בשיעור על <a href="#/lesson/release-engineering">release engineering</a>.</p>`
      }
    }
  ],
  diagram: `factory: secure element generates key -> CSR -> your CA signs per-device X.509
                                   |
device (A/B rootfs, secure boot) --mTLS MQTT 8883--> broker cluster (IoT Core / IoT Hub / EMQX)
   ^   | telemetry (QoS 1, store&forward)               |-- shadow/twin: desired | reported | delta
   |   '------------------------------------------------|-- rules --> Kafka/Kinesis --> TSDB + S3
   |                                                     '-- jobs: OTA rollout 1% -> 5% -> 25% -> 100%
   '-- signed image (HSM key) <-- artifact store <-- CI build       (auto-halt on boot-fail / rollback rate)`,
  handsOn: [
    { cmd: "docker run -d --name mqtt -p 1883:1883 eclipse-mosquitto:2 mosquitto -c /mosquitto-no-auth.conf", what: { en: "Run a local Mosquitto broker for experiments (no auth — lab only).", he: "להריץ broker מקומי של Mosquitto לניסויים (בלי auth — רק למעבדה)." } },
    { cmd: "mosquitto_sub -h localhost -t 'devices/+/status' -v & mosquitto_pub -h localhost -t devices/d1/status -r -q 1 -m online", what: { en: "Publish a retained QoS 1 status and see a late subscriber get it immediately; then kill and restart the subscriber to confirm retain.", he: "לפרסם status מסוג retained ב-QoS 1 ולראות ש-subscriber מאוחר מקבל אותו מיד; אחר כך להרוג ולהפעיל מחדש את ה-subscriber כדי לוודא את ה-retain." } },
    { cmd: "mosquitto_sub -h localhost -i d2 -t devices/d2/cmd --will-topic devices/d2/status --will-payload offline --will-retain -k 10", what: { en: "Connect with a Last Will and 10 s keep-alive, then kill -9 the client and watch 'offline' appear on devices/d2/status after ~15 s.", he: "להתחבר עם Last Will ו-keep-alive של 10 שניות, אז לעשות kill -9 ל-client ולראות 'offline' מופיע ב-devices/d2/status אחרי כ-15 שניות." } },
    { cmd: "aws iot-data get-thing-shadow --thing-name thermo-00042 /dev/stdout", what: { en: "Read a device shadow (desired, reported, delta, version) from AWS IoT Core.", he: "לקרוא device shadow (desired, reported, delta, version) מ-AWS IoT Core." } },
    { cmd: "fw_printenv bootcount bootlimit upgrade_available; rauc status", what: { en: "On an embedded Linux device: inspect U-Boot A/B variables and which slot is booted and marked good.", he: "על מכשיר embedded Linux: לבדוק את משתני ה-A/B של U-Boot ואיזה slot עלה ומסומן כטוב." } }
  ],
  mnemonic: {
    en: "ID-PIPE-AB: unique Identity in a chip, Pub/sub with MQTT, Intermittent by design, Populations not pets — and every firmware goes A/B, signed, by cohort.",
    he: "זהות בשבב, MQTT דרך broker, offline כברירת מחדל, מנטרים אוכלוסיות — וכל firmware יוצא A/B, חתום, לפי cohorts."
  },
  pitfalls: [
    { en: "One shared key or password baked into every firmware image: a single device teardown (or one leaked image) compromises the whole fleet. Per-device keys in a secure element.", he: "מפתח או סיסמה משותפים צרובים בכל image של firmware: פירוק של מכשיר אחד (או image אחד שדלף) פורץ את כל הצי. מפתחות לכל מכשיר ב-secure element." },
    { en: "Rolling out to a random 5% that happens to contain no units of one hardware revision — the bug surfaces at 100%. Stratify cohorts by hw revision, region, carrier and base firmware.", he: "Rollout ל-5% אקראיים שבמקרה לא כוללים אף יחידה מ-hardware revision מסוים — הבאג מתגלה ב-100%. תרבד את ה-cohorts לפי hw revision, אזור, ספק ו-firmware בסיס." },
    { en: "Marking the new slot 'good' as soon as the kernel boots: the device then can't roll back when the app crashes or can't reach the broker. Commit only after an end-to-end health check.", he: "לסמן את ה-slot החדש כ'טוב' ברגע שה-kernel עולה: אז המכשיר לא יכול לעשות rollback כשהאפליקציה קורסת או לא מגיעה ל-broker. עושים commit רק אחרי health check מקצה לקצה." },
    { en: "Fixed reconnect intervals: after a broker restart a million devices retry every 5 seconds in lockstep and the auth layer never recovers. Exponential backoff with full jitter and a cap.", he: "Intervals קבועים ל-reconnect: אחרי restart של broker מיליון מכשירים מנסים כל 5 שניות באותו קצב ושכבת ה-auth אף פעם לא מתאוששת. Exponential backoff עם full jitter ותקרה." }
  ],
  interview: [
    { q: { en: "Design the OTA system for 2M consumer devices on cellular.", he: "תתכנן מערכת OTA ל-2M מכשירים צרכניים על סלולר." },
      a: { en: "Build: reproducible CI images, signed offline with an HSM key, delta artifacts per base version to save data. Device: A/B rootfs, secure boot + dm-verity, anti-rollback counter, bootcount/watchdog, commit only after app + broker health check. Delivery: images on a CDN with presigned URLs, job orchestration via MQTT (AWS IoT Jobs or your own), resumable downloads. Rollout: dogfood → 1% → 5% → 25% → 100%, cohorts stratified by hw revision/region/carrier, automatic halt on boot-failure/rollback/crash thresholds, time-of-day windows, battery/charging preconditions. Observability: per-version and per-hw-rev boot success, rollback counts, reconnect rate. And a support-period commitment (CRA).", he: "Build: images רפרודוקטיביים ב-CI, חתומים offline עם מפתח ב-HSM, delta artifacts לכל גרסת בסיס כדי לחסוך דאטה. מכשיר: A/B ל-rootfs, secure boot + dm-verity, counter של anti-rollback, bootcount/watchdog, commit רק אחרי health check של האפליקציה וה-broker. הפצה: images על CDN עם presigned URLs, orchestration של jobs דרך MQTT (AWS IoT Jobs או משלך), הורדות שאפשר לחדש. Rollout: dogfood ← 1% ← 5% ← 25% ← 100%, cohorts מרובדים לפי hw revision/אזור/ספק, עצירה אוטומטית לפי ספי כשל boot/rollback/crash, חלונות זמן ביום, תנאי סוללה/טעינה. Observability: הצלחת boot לפי גרסה ולפי hw rev, מספר rollbacks, קצב reconnect. ומחויבות לתקופת תמיכה (CRA)." } },
    { q: { en: "What's the difference between MQTT QoS 1 and QoS 2, and which would you use for telemetry?", he: "מה ההבדל בין QoS 1 ל-QoS 2 ב-MQTT, ובמה תשתמש ל-telemetry?" },
      a: { en: "QoS 1 is at-least-once: the receiver PUBACKs, the sender retries until acked, so duplicates happen. QoS 2 is exactly-once per hop via a 4-message handshake — more round trips and state, and not supported by some platforms (AWS IoT Core). For telemetry use QoS 1 (or 0 for high-rate disposable samples) plus idempotent processing keyed by device_id + sequence/timestamp, because exactly-once still doesn't extend past the broker into your pipeline.", he: "QoS 1 הוא at-least-once: הצד המקבל שולח PUBACK, השולח מנסה שוב עד שמקבל ack, ולכן יש כפילויות. QoS 2 הוא exactly-once לכל hop דרך handshake של 4 הודעות — יותר round trips ו-state, ויש פלטפורמות שלא תומכות בו (AWS IoT Core). ל-telemetry משתמשים ב-QoS 1 (או 0 לדגימות בקצב גבוה שאפשר לאבד) ועיבוד אידמפוטנטי לפי device_id + sequence/timestamp, כי exactly-once ממילא לא ממשיך אחרי ה-broker לתוך ה-pipeline שלך." } },
    { q: { en: "Why use a device shadow instead of sending commands directly?", he: "למה להשתמש ב-device shadow במקום לשלוח פקודות ישירות?" },
      a: { en: "Devices are often offline. A direct command to an offline device is lost or needs ad-hoc queuing. The shadow stores desired state durably with a version; the device receives the delta on reconnect, applies it, and reports back, so the system converges. Apps get a consistent read model (last reported state) without waking the device, and version numbers prevent stale overwrites.", he: "מכשירים הרבה פעמים offline. פקודה ישירה למכשיר offline הולכת לאיבוד או דורשת תור מאולתר. ה-shadow שומר את ה-desired state באופן עמיד עם version; המכשיר מקבל את ה-delta כשהוא מתחבר, מיישם ומדווח חזרה, ולכן המערכת מתכנסת. אפליקציות מקבלות read model עקבי (ה-state האחרון שדווח) בלי להעיר את המכשיר, ומספרי version מונעים דריסה של מידע ישן." } }
  ],
  quiz: [
    { q: { en: "A new firmware image boots the kernel on slot B but the app crashes in a loop. What brings the device back to the old firmware automatically?", he: "image חדש של firmware מעלה את ה-kernel ב-slot B אבל האפליקציה קורסת בלולאה. מה מחזיר את המכשיר אוטומטית ל-firmware הישן?" },
      options: [
        { en: "The cloud resends the old image", he: "הענן שולח שוב את ה-image הישן" },
        { en: "The bootloader's boot counter exceeds bootlimit because userspace never committed, so it boots slot A", he: "ה-boot counter של ה-bootloader עובר את bootlimit כי ה-userspace אף פעם לא עשה commit, ולכן הוא מעלה את slot A" },
        { en: "Secure boot rejects the image", he: "Secure boot דוחה את ה-image" },
        { en: "The MQTT Last Will triggers a rollback", he: "ה-Last Will של MQTT מפעיל rollback" }
      ], answer: 1,
      explain: { en: "A/B rollback is local: the updated slot stays 'on trial' until a health check commits it. Without a commit, each reboot (watchdog or crash) bumps bootcount until altbootcmd boots the previous slot. The image is validly signed, and a broken device can't wait for the cloud.", he: "Rollback של A/B הוא מקומי: ה-slot המעודכן נשאר 'בניסיון' עד ש-health check עושה לו commit. בלי commit, כל reboot (watchdog או crash) מעלה את bootcount עד ש-altbootcmd מעלה את ה-slot הקודם. ה-image חתום כחוק, ומכשיר שבור לא יכול לחכות לענן." } },
    { q: { en: "Which MQTT feature lets a dashboard know a device dropped off without a clean disconnect?", he: "איזו יכולת של MQTT מאפשרת ל-dashboard לדעת שמכשיר נפל בלי disconnect מסודר?" },
      options: [
        { en: "Retained messages", he: "Retained messages" },
        { en: "QoS 2", he: "QoS 2" },
        { en: "Last Will and Testament, fired by the broker after the keep-alive timeout", he: "Last Will and Testament, שה-broker מפרסם אחרי timeout של keep-alive" },
        { en: "Topic aliases", he: "Topic aliases" }
      ], answer: 2,
      explain: { en: "The device registers a will message at CONNECT; if the broker misses keep-alives (~1.5× the interval) or the TCP connection breaks without DISCONNECT, it publishes the will. Often combined with retain so new subscribers see 'offline'.", he: "המכשיר רושם הודעת will ב-CONNECT; אם ה-broker מפספס keep-alives (~פי 1.5 מה-interval) או שה-TCP connection נשבר בלי DISCONNECT, הוא מפרסם את ה-will. לרוב משלבים עם retain כדי ש-subscribers חדשים יראו 'offline'." } },
    { q: { en: "Why is 'fleet provisioning by claim' riskier than per-device certs injected at manufacturing?", he: "למה 'fleet provisioning by claim' מסוכן יותר מתעודות לכל מכשיר שמוזרקות בייצור?" },
      options: [
        { en: "Claim certs use weaker TLS", he: "תעודות claim משתמשות ב-TLS חלש יותר" },
        { en: "Every device ships with the same claim credential, so if it's extracted an attacker can try to register fake devices — it must be tightly scoped and validated by a hook", he: "כל המכשירים יוצאים עם אותו credential של claim, אז אם מחלצים אותו תוקף יכול לנסות לרשום מכשירים מזויפים — חייבים להגביל אותו ולאמת עם hook" },
        { en: "Devices can't generate keys", he: "מכשירים לא יכולים לייצר מפתחות" },
        { en: "It doesn't support MQTT", he: "זה לא תומך ב-MQTT" }
      ], answer: 1,
      explain: { en: "The claim cert is shared, so it's a fleet-wide secret. Mitigate with a policy that only allows the provisioning API, a pre-provisioning hook that checks serials against an allowlist, and per-device keys generated on first boot.", he: "תעודת ה-claim משותפת, ולכן היא סוד של כל הצי. מצמצמים עם policy שמאפשרת רק את ה-API של ה-provisioning, pre-provisioning hook שבודק מספרים סידוריים מול allowlist, ומפתחות לכל מכשיר שנוצרים ב-boot הראשון." } },
    { q: { en: "1M devices each send a 200-byte message every 10 s. Roughly what raw volume per day?", he: "1M מכשירים, כל אחד שולח הודעה של 200 bytes כל 10 שניות. בערך כמה נפח גולמי ליום?" },
      options: [
        { en: "~17 GB", he: "~17 GB" },
        { en: "~170 GB", he: "~170 GB" },
        { en: "~1.7 TB", he: "~1.7 TB" },
        { en: "~17 TB", he: "~17 TB" }
      ], answer: 2,
      explain: { en: "100k msg/s × 200 B = 20 MB/s; × 86,400 s ≈ 1.73 TB/day before protocol overhead — which is why downsampling and tiered retention matter.", he: "100k הודעות בשנייה × 200 B = 20 MB/s; × 86,400 שניות ≈ 1.73 TB ליום לפני overhead של פרוטוקול — ובגלל זה downsampling ו-retention בשכבות חשובים." } }
  ],
  related: ["pr-realtime-protocols", "staff-supply-chain", "crypto-encryption-practice", "pr-applied-crypto-pki", "db-time-series", "release-engineering", "compliance-for-engineers"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
INFRA.glossary.push(
  { term: "epoll", track: "linux", def: { en: "Linux readiness API (epoll_create1/epoll_ctl/epoll_wait): the kernel keeps the interest list and returns only ready fds, so cost scales with active connections, not total.", he: "API מוכנוּת של Linux (epoll_create1/epoll_ctl/epoll_wait): ה-kernel שומר את רשימת העניין ומחזיר רק fds מוכנים, ולכן העלות גדלה עם ה-connections הפעילים, לא עם כולם." }, lesson: "linux-epoll-iouring" },
  { term: "io_uring", track: "linux", def: { en: "Completion-based Linux async I/O (5.1+): shared submission and completion rings let apps batch reads/writes/accepts with few or no syscalls; often disabled or restricted for security.", he: "IO אסינכרוני מבוסס השלמה ב-Linux (5.1+): rings משותפים של הגשה והשלמה מאפשרים לאגד קריאות/כתיבות/accepts עם מעט syscalls או בלי; הרבה פעמים כבוי או מוגבל מסיבות אבטחה." }, lesson: "linux-epoll-iouring" },
  { term: "SO_REUSEPORT", track: "linux", def: { en: "Socket option letting several processes bind their own socket to the same port; the kernel hashes new connections across them, avoiding a shared accept queue and thundering herd.", he: "אופציית socket שמאפשרת לכמה processes לקשור socket משלהם לאותו port; ה-kernel מפזר connections חדשים ביניהם לפי hash, בלי accept queue משותף ובלי thundering herd." }, lesson: "linux-epoll-iouring" },
  { term: "Device shadow / twin", track: "cloud", def: { en: "Cloud-side JSON per IoT device with desired and reported state; the platform delivers the delta when the device reconnects, so offline devices converge.", he: "מסמך JSON בענן לכל מכשיר IoT עם state רצוי ו-state מדווח; הפלטפורמה מוסרת את ה-delta כשהמכשיר מתחבר מחדש, כך שגם מכשירים שהיו offline מתכנסים." }, lesson: "iot-fleets-ota" },
  { term: "A/B update (dual-bank)", track: "cloud", def: { en: "Firmware update scheme with two system slots: write the inactive one, boot it on trial, and let the bootloader fall back to the old slot if the new one never confirms health.", he: "שיטת עדכון firmware עם שני slots: כותבים ל-slot הלא פעיל, מעלים אותו בניסיון, וה-bootloader חוזר ל-slot הישן אם החדש אף פעם לא מאשר שהוא בריא." }, lesson: "iot-fleets-ota" },
  { term: "Fleet provisioning", track: "cloud", def: { en: "Issuing unique identities to devices at scale — at manufacturing, or on first boot by exchanging a shared low-privilege claim credential for a per-device certificate.", he: "הנפקת זהויות ייחודיות למכשירים בסקייל — בייצור, או ב-boot הראשון על ידי החלפת credential משותף של claim בהרשאה נמוכה בתעודה לכל מכשיר." }, lesson: "iot-fleets-ota" }
);

// ---------------------------------------------------------------------------
// Scenario
// ---------------------------------------------------------------------------
INFRA.scenarios.push({
  id: "ota-bricked-devices",
  icon: "📡",
  title: { en: "Firmware 4.2.0 is failing on one hardware revision", he: "Firmware 4.2.0 נכשל על hardware revision אחד" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Tuesday 10:20. The OTA rollout of thermostat firmware 4.2.0 moved from the 1% cohort to 10% an hour ago. An alert fires: boot-success rate is dropping. You own the rollout.",
        he: "יום שלישי, 10:20. ה-rollout של firmware 4.2.0 לתרמוסטטים עבר לפני שעה מה-cohort של 1% ל-10%. מתקבלת התראה: אחוז הצלחת ה-boot יורד. ה-rollout באחריותך."
      },
      data: `OTA rollout fw-4.2.0         stage 2/5 (10%)   targeted 48,000   updated 31,200
hw_rev   targeted  installed  boot_ok   rolled_back  offline>30m
rev-A     19,800    13,100     13,060        12          28
rev-B     22,400    14,900     14,850        18          32
rev-C      5,800     3,200      1,940     1,170          90     <-- 36% rolled back
auto-halt threshold: rollback_rate > 5% (fleet-wide)   current fleet-wide: 3.8%`,
      choices: [
        { label: { en: "Halt the rollout now, before checking anything else", he: "לעצור את ה-rollout עכשיו, לפני שבודקים משהו אחר" }, next: "s2", score: 15,
          feedback: { en: "Right. Fleet-wide 3.8% hides a 36% failure on rev-C. Stopping the bleeding is cheap and reversible; every minute adds more rev-C devices.", he: "נכון. ה-3.8% ברמת הצי מסתירים כשל של 36% ב-rev-C. לעצור את הדימום זה זול והפיך; כל דקה מוסיפה עוד מכשירי rev-C." } },
        { label: { en: "Fleet-wide is under the 5% auto-halt threshold — let it continue and watch", he: "ברמת הצי זה מתחת לסף העצירה של 5% — לתת לזה להמשיך ולעקוב" }, next: "s1b", score: -15,
          feedback: { en: "The threshold is fleet-wide, but the failure is concentrated. Averages hide cohort-specific disasters.", he: "הסף הוא ברמת הצי, אבל הכשל מרוכז. ממוצעים מסתירים אסונות שספציפיים ל-cohort." } },
        { label: { en: "Push 4.1.3 to every rev-C device immediately as a 'downgrade' job", he: "לדחוף מיד 4.1.3 לכל מכשירי rev-C כ-job של 'downgrade'" }, next: "s1b", score: -5,
          feedback: { en: "You're starting a second untested rollout while the first is still running — and anti-rollback counters may reject an older image. Halt first, then look at what devices actually did.", he: "אתה מתחיל rollout שני שלא נבדק בזמן שהראשון עדיין רץ — ו-counters של anti-rollback עלולים לדחות image ישן יותר. קודם עוצרים, ואז בודקים מה המכשירים עשו בפועל." } }
      ]
    },
    s1b: {
      text: {
        en: "20 minutes later: 2,900 rev-C devices have rolled back, 260 are offline for over 30 minutes, and support tickets mention 'thermostat rebooted three times and the screen is blank'. A director asks what's going on.",
        he: "20 דקות אחר כך: 2,900 מכשירי rev-C עשו rollback, 260 offline יותר מ-30 דקות, ופניות לתמיכה מזכירות 'התרמוסטט עשה reboot שלוש פעמים והמסך ריק'. דירקטור שואל מה קורה."
      },
      data: `fw-4.2.0  rev-C   installed 6,100   rolled_back 2,900   offline>30m 260   tickets(1h) 74`,
      choices: [
        { label: { en: "Halt the rollout now and report: rev-C-specific failure, A/B rollback is catching most devices", he: "לעצור עכשיו את ה-rollout ולדווח: כשל ספציפי ל-rev-C, A/B rollback תופס את רוב המכשירים" }, next: "s2", score: 5,
          feedback: { en: "Late, but the right move. Clear communication with the current blast radius buys you time.", he: "מאוחר, אבל זה המהלך הנכון. תקשורת ברורה עם ה-blast radius הנוכחי קונה לך זמן." } },
        { label: { en: "Keep going — the rollback is working, so no harm done", he: "להמשיך — ה-rollback עובד, אז אין נזק" }, next: "lose", score: -20,
          feedback: { en: "260 devices aren't coming back on their own, and rev-C customers have no heating during reboots. 'Rollback exists' doesn't mean 'failures are free'.", he: "260 מכשירים לא חוזרים לבד, ולקוחות rev-C בלי חימום בזמן ה-reboots. 'יש rollback' לא אומר 'כשלים זה בחינם'." } }
      ]
    },
    s2: {
      text: {
        en: "Rollout paused; no new devices receive 4.2.0. Most failed rev-C devices are back on 4.1.3 and reconnected. But 90 rev-C units are still offline. Next step?",
        he: "ה-rollout מושהה; אף מכשיר חדש לא מקבל 4.2.0. רוב מכשירי rev-C שנכשלו חזרו ל-4.1.3 והתחברו מחדש. אבל 90 יחידות rev-C עדיין offline. מה הצעד הבא?"
      },
      data: `rev-C failed devices (n=1,260)
  rolled back to slot A, reconnected     1,170
  offline > 30 min                          90
    last report before going dark: "installing" 61 | "rebooting" 29
    battery-powered models among them:      58`,
      choices: [
        { label: { en: "Pull boot logs from rolled-back devices (they still have the failed attempt in persistent logs) and look at the offline ones' last state", he: "למשוך boot logs ממכשירים שעשו rollback (הניסיון הכושל עדיין שמור אצלם ב-logs קבועים) ולבדוק את ה-state האחרון של אלה שב-offline" }, next: "s3", score: 15,
          feedback: { en: "The 1,170 recovered devices are your evidence. And '61 offline while installing, 58 on battery' looks like a separate power/connectivity story, not bricking.", he: "1,170 המכשירים שהתאוששו הם הראיות שלך. ו-'61 offline בזמן התקנה, 58 על סוללה' נראה כמו סיפור נפרד של חשמל/קישוריות, לא לבנים." } },
        { label: { en: "Dispatch technicians to all 90 offline homes", he: "לשלוח טכנאים לכל 90 הבתים שב-offline" }, next: "s3", score: -5,
          feedback: { en: "Expensive and premature. Most were mid-download on battery: slot A is intact and they'll likely reappear. Understand first.", he: "יקר ומוקדם מדי. רובם היו באמצע הורדה על סוללה: slot A שלם וכנראה הם יחזרו. קודם להבין." } }
      ]
    },
    s3: {
      text: {
        en: "Persistent logs from a rolled-back rev-C device show what happened on slot B. The hardware team mentions rev-C switched to a second-source eMMC part last quarter.",
        he: "logs קבועים ממכשיר rev-C שעשה rollback מראים מה קרה על slot B. צוות החומרה מזכיר ש-rev-C עבר ברבעון שעבר לרכיב eMMC מספק שני."
      },
      data: `[slot B, fw 4.2.0, boot 1/3]
[    1.842] mmc0: error -110 whilst initialising MMC card
[    2.913] mmc0: error -110 whilst initialising MMC card
[    4.101] VFS: Cannot open root device "mmcblk0p3" or unknown-block(0,0): error -6
[    4.102] Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)
[U-Boot] bootcount=3 > bootlimit=3 -> altbootcmd: booting slot A (fw 4.1.3)
---
4.2.0 changelog: kernel 6.1 -> 6.6, device tree cleanup: "remove unused mmc timing overrides"
lab test matrix for 4.2.0: rev-A x4, rev-B x4, rev-C x0`,
      choices: [
        { label: { en: "Root cause: the DT cleanup removed MMC timing overrides the second-source eMMC on rev-C needs; restore them, build 4.2.1, test on real rev-C units of both eMMC vendors", he: "Root cause: ניקוי ה-DT הוריד הגדרות timing של MMC שה-eMMC מהספק השני ב-rev-C צריך; להחזיר אותן, לבנות 4.2.1, לבדוק על יחידות rev-C אמיתיות משני ספקי ה-eMMC" }, next: "s4", score: 15,
          feedback: { en: "Exactly: the kernel can't initialise the storage (-110 = ETIMEDOUT), so root fs never mounts. And the test matrix had zero rev-C units — a process gap as important as the bug.", he: "בדיוק: ה-kernel לא מצליח לאתחל את האחסון (-110 = ETIMEDOUT), ולכן ה-root fs אף פעם לא עולה. ובמטריצת הבדיקות היו אפס יחידות rev-C — פער תהליכי חשוב כמו הבאג עצמו." } },
        { label: { en: "Raise bootlimit to 10 so devices retry more before rolling back", he: "להעלות את bootlimit ל-10 כדי שמכשירים ינסו יותר לפני rollback" }, next: "s3b", score: -10,
          feedback: { en: "The failure is deterministic, not flaky. More retries means longer outages per device — and changing bootloader env fleet-wide is itself risky.", he: "הכשל דטרמיניסטי, לא אקראי. יותר ניסיונות זה השבתה ארוכה יותר לכל מכשיר — ושינוי ה-env של ה-bootloader בכל הצי הוא סיכון בפני עצמו." } }
      ]
    },
    s3b: {
      text: {
        en: "A reviewer points out the logs show a hard eMMC init timeout on every attempt — retrying won't help. Back to the root cause.",
        he: "reviewer מצביע על כך שה-logs מראים timeout קשיח באתחול ה-eMMC בכל ניסיון — retries לא יעזרו. חוזרים ל-root cause."
      },
      choices: [
        { label: { en: "Investigate what changed in storage init between 4.1.3 and 4.2.0", he: "לבדוק מה השתנה באתחול האחסון בין 4.1.3 ל-4.2.0" }, next: "s4", score: 5,
          feedback: { en: "Good recovery: diff the changes against the failing subsystem.", he: "התאוששות טובה: משווים את השינויים מול תת-המערכת שנכשלת." } }
      ]
    },
    s4: {
      text: {
        en: "4.2.1 passes on 8 rev-C units in the lab (both eMMC vendors) plus all rev-A/B units. How do you resume?",
        he: "4.2.1 עובר על 8 יחידות rev-C במעבדה (שני ספקי eMMC) ועל כל יחידות rev-A/B. איך ממשיכים?"
      },
      choices: [
        { label: { en: "Restart the staged rollout for 4.2.1: dogfood, then 1% stratified by hw_rev and eMMC vendor, with a per-hw_rev auto-halt (rollback_rate > 1% in any cohort), then 5% → 25% → 100%", he: "להתחיל מחדש rollout מדורג ל-4.2.1: dogfood, אחר כך 1% מרובד לפי hw_rev וספק eMMC, עם auto-halt לכל hw_rev (rollback_rate מעל 1% בכל cohort), ואז 5% ← 25% ← 100%" }, next: "win", score: 20,
          feedback: { en: "This fixes the detection gap too: halt thresholds per cohort, not just fleet-wide averages.", he: "זה סוגר גם את פער הזיהוי: ספי עצירה לכל cohort, לא רק ממוצע של כל הצי." } },
        { label: { en: "Lab passed — ship 4.2.1 to 100% to make up for lost time", he: "המעבדה עברה — לשחרר 4.2.1 ל-100% כדי להשלים את הזמן שאבד" }, next: "lose", score: -20,
          feedback: { en: "Eight lab units don't represent 60,000 field devices on different carriers, temperatures and eMMC batches. The same shortcut is how you got here.", he: "שמונה יחידות מעבדה לא מייצגות 60,000 מכשירים בשטח על ספקים, טמפרטורות ו-batches שונים של eMMC. אותו קיצור דרך הביא אותך לכאן." } }
      ]
    },
    win: {
      text: {
        en: "4.2.1 reaches 100% over five days with a 0.3% rollback rate, evenly spread across revisions. Of the 90 dark units, 84 reappeared on 4.1.3 once charged; 6 needed a USB recovery. The postmortem adds: every hw_rev × storage vendor in the HIL test matrix, per-cohort halt thresholds, and BOM changes (second-source parts) as a trigger for firmware re-qualification. A/B saved you from a recall.",
        he: "4.2.1 מגיע ל-100% תוך חמישה ימים עם rollback rate של 0.3%, מפוזר באופן שווה בין ה-revisions. מתוך 90 היחידות שנעלמו, 84 חזרו על 4.1.3 אחרי טעינה; 6 צריכות recovery דרך USB. ה-postmortem מוסיף: כל צירוף hw_rev × ספק אחסון במטריצת בדיקות ה-HIL, ספי עצירה לכל cohort, ושינויי BOM (רכיבים מספק שני) כטריגר ל-requalification של firmware. A/B הציל אותך מריקול."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "Thousands more rev-C devices cycle through failed boots; some battery units die mid-update and never return, and support queues explode. You survive thanks to A/B rollback, but the postmortem's first finding is that the rollout wasn't stopped when the cohort data was screaming.",
        he: "אלפי מכשירי rev-C נוספים עוברים מחזורים של boot כושל; חלק מהיחידות על סוללה מתות באמצע עדכון ולא חוזרות, ותורי התמיכה מתפוצצים. שרדת בזכות A/B rollback, אבל הממצא הראשון ב-postmortem הוא שה-rollout לא נעצר כשהנתונים לפי cohort צעקו."
      },
      end: "lose"
    }
  },
  lessons: ["iot-fleets-ota", "release-engineering"]
});
