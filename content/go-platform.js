window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Go for platform engineers: concurrency, and the CLI / client-go / controller toolbox.
   Code snippets are shared between the English and Hebrew bodies (code is always LTR). */
(function () {

/* ------------------------------------------------------------------ */
/* go-concurrency: code                                                */
/* ------------------------------------------------------------------ */
const GMP_CODE = `G  goroutine        starts with a ~2 KiB stack that grows by copying
M  machine          a real OS thread that executes Gs
P  processor        a scheduling slot; there are GOMAXPROCS of them,
                    each with a local run queue (256 Gs) + a shared global queue

# Watch the scheduler: one line per second
$ GODEBUG=schedtrace=1000 ./fleet-sync
SCHED 1004ms: gomaxprocs=4 idleprocs=0 threads=9 spinningthreads=1 needspinning=0 idlethreads=3 runqueue=12 [31 8 40 2]`;

const CHAN_CODE = `// Fan-in two event streams until both close or ctx is cancelled.
func merge(ctx context.Context, a, b &lt;-chan Event, out chan&lt;- Event) error {
	for a != nil || b != nil {
		var ev Event
		select {
		case e, ok := &lt;-a:
			if !ok {
				a = nil // closed: a nil channel is never ready, so this case is disabled
				continue
			}
			ev = e
		case e, ok := &lt;-b:
			if !ok {
				b = nil
				continue
			}
			ev = e
		case &lt;-ctx.Done():
			return ctx.Err()
		}
		select { // the send must also respect cancellation
		case out &lt;- ev:
		case &lt;-ctx.Done():
			return ctx.Err()
		}
	}
	return nil
}`;

const TIMEOUT_CODE = `// The classic leak: unbuffered result channel + timeout
func fetch(ctx context.Context, url string) (*Resp, error) {
	ch := make(chan *Resp)        // BUG: should be make(chan *Resp, 1)
	go func() { ch &lt;- slowCall(url) }()
	select {
	case r := &lt;-ch:
		return r, nil
	case &lt;-time.After(2 * time.Second):
		return nil, errors.New("timeout") // the goroutine above blocks on send forever
	case &lt;-ctx.Done():
		return nil, ctx.Err()
	}
}`;

const CTX_CODE = `func (s *Server) handleSync(w http.ResponseWriter, r *http.Request) {
	// r.Context() is cancelled when the client disconnects.
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel() // ALWAYS: releases the timer and the child context

	inv, err := s.inventory.Get(ctx, r.PathValue("cluster"))
	if errors.Is(err, context.DeadlineExceeded) {
		http.Error(w, "inventory timed out", http.StatusGatewayTimeout)
		return
	}
	// ...
}

func (c *InventoryClient) Get(ctx context.Context, cluster string) (*Inventory, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.base+"/v1/clusters/"+cluster, nil)
	if err != nil {
		return nil, err
	}
	resp, err := c.http.Do(req) // aborted the moment ctx is done
	if err != nil {
		return nil, fmt.Errorf("get inventory %s: %w", cluster, err)
	}
	defer resp.Body.Close()
	// ...
}`;

const ERRGROUP_CODE = `import "golang.org/x/sync/errgroup"

func upgradeFleet(ctx context.Context, clusters []Cluster) error {
	g, ctx := errgroup.WithContext(ctx) // ctx is cancelled on the first error
	g.SetLimit(16)                      // at most 16 in flight; g.Go blocks when full
	for _, c := range clusters {
		g.Go(func() error { // Go 1.22+: c is a fresh variable per iteration
			if err := upgrade(ctx, c); err != nil {
				return fmt.Errorf("cluster %s: %w", c.Name, err)
			}
			return nil
		})
	}
	return g.Wait() // waits for all; returns the first non-nil error
}`;

const POOL_CODE = `jobs := make(chan Job)
results := make(chan Result, 64)

var wg sync.WaitGroup
for range 8 { // range over int: Go 1.22+
	wg.Go(func() { // WaitGroup.Go: Go 1.25+ (Add(1) + go + defer Done in one call)
		for j := range jobs { // ends when jobs is closed and drained
			results &lt;- process(ctx, j)
		}
	})
}

go func() {
	defer close(jobs) // the single producer owns jobs, so it closes it
	for _, j := range all {
		select {
		case jobs &lt;- j:
		case &lt;-ctx.Done():
			return
		}
	}
}()

go func() { wg.Wait(); close(results) }() // close results only after every sender is done
for r := range results {
	report(r)
}`;

const LEAK_CODE = `import _ "net/http/pprof" // registers /debug/pprof/* on http.DefaultServeMux

go func() { log.Println(http.ListenAndServe("localhost:6060", nil)) }()

$ curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -6
goroutine profile: total 48213
47990 @ 0x43e2ae 0x40b6f4 0x40b278 0x6a1c25 0x471f21
#	0x6a1c24	example.com/fleet/fetch.fetch.func1+0x64	/src/fetch/fetch.go:12

// Tests: fail if any goroutine is still running when the package's tests end
func TestMain(m *testing.M) { goleak.VerifyTestMain(m) } // go.uber.org/goleak

# Go 1.27+: report only goroutines blocked on unreachable primitives
$ curl -s 'localhost:6060/debug/pprof/goroutineleak?debug=1'`;

const RACE_CODE = `$ go test -race -count=1 ./...
==================
WARNING: DATA RACE
Write at 0x00c0001a2010 by goroutine 23:
  example.com/fleet/state.(*Cache).Set()
      /src/state/cache.go:31 +0x84
Previous read at 0x00c0001a2010 by goroutine 22:
  example.com/fleet/state.(*Cache).Get()
      /src/state/cache.go:24 +0x5c
==================
--- FAIL: TestCacheConcurrent (0.02s)
    testing.go:1490: race detected during execution of test`;

const SYNCTEST_CODE = `// Go 1.25+: testing/synctest runs the test in a "bubble" with a fake clock.
func TestFetchTimesOut(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		_, err := fetchWithTimeout(t.Context(), neverAnswers) // 2s timeout inside
		if !errors.Is(err, errTimeout) {                    // runs in microseconds:
			t.Fatalf("got %v", err)                         // time jumps when every
		}                                                   // goroutine is blocked
	})
}`;

const BUGS_CODE = `// 1) Loop variable capture (go.mod "go" directive below 1.22)
for _, c := range clusters {
	go func() { drain(c) }() // pre-1.22: every goroutine may see the LAST c
}

// 2) Two producers, one close: the slower one panics
//    "panic: send on closed channel"

// 3) Forgetting cancel: go vet reports
//    "the cancel function returned by context.WithTimeout should be called,
//     not discarded, to avoid a context leak"
ctx, _ := context.WithTimeout(parent, time.Second)

// 4) wg.Add inside the goroutine: Wait can return before Add runs
go func() { wg.Add(1); defer wg.Done(); work() }()

// 5) Copying a struct that holds a sync.Mutex (go vet copylocks)
func (c Cache) Get(k string) string { c.mu.Lock(); defer c.mu.Unlock(); return c.m[k] }`;

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "go-concurrency",
  track: "architecture",
  order: 70,
  icon: "🐹",
  level: 3,
  minutes: 18,
  title: { en: "Go Concurrency for Platform Engineers", he: "Concurrency ב-Go למהנדסי פלטפורמה" },
  tldr: {
    en: "Goroutines are cheap because the Go runtime multiplexes them onto a few OS threads (G-M-P), parks them on the netpoller during I/O and preempts them every ~10ms. The hard part isn't starting them, it's stopping them: every goroutine needs an owner, a way to be cancelled (context), a bound (errgroup.SetLimit or a worker pool), and a test that proves it ended (goleak, -race).",
    he: "Goroutine-ים זולים כי ה-runtime של Go מרכז אותם על מעט threads של מערכת ההפעלה (G-M-P), מחנה אותם ב-netpoller בזמן I/O ועושה להם preemption כל ~10ms. החלק הקשה הוא לא להפעיל אותם אלא לעצור אותם. לכל goroutine צריך בעלים, דרך לבטל אותו (context), גבול (errgroup.SetLimit או worker pool), ובדיקה שמוכיחה שהוא נגמר (goleak, -race)."
  },
  intro: {
    en: `<p>Your team runs <code>fleet-sync</code>, a small Go service that asks hundreds of clusters what is running on them. It passes every test, and it's fast. But every few days Kubernetes kills it for using too much memory, and one graph on the dashboard explains why: the number of goroutines climbs all day and never comes down.</p>
<p>In Go, starting concurrent work takes two letters. Stopping it is your job. This lesson follows that service from the scheduler up: why goroutines are so cheap, how they talk, how you cancel and limit them, and how you find the ones that got stuck. By the end you'll be able to read that graph and point to the line that causes it.</p>`,
    he: `<p>הצוות שלך מריץ את <code>fleet-sync</code>, שירות קטן ב-Go ששואל מאות clusters מה רץ עליהם. הוא עובר את כל הטסטים, והוא מהיר. אבל פעם בכמה ימים Kubernetes הורג אותו כי הוא צורך יותר מדי זיכרון, וגרף אחד ב-dashboard מסביר למה: מספר ה-goroutine-ים מטפס כל היום ולא יורד אף פעם.</p>
<p>כדי להתחיל עבודה מקבילית ב-Go מספיקות שתי אותיות. לעצור אותה זה התפקיד שלך. השיעור עוקב אחרי השירות הזה מה-scheduler ומעלה: למה goroutine-ים כל כך זולים, איך הם מדברים ביניהם, איך מבטלים ומגבילים אותם, ואיך מוצאים את אלה שנתקעו. בסוף תוכל לקרוא את הגרף הזה ולהצביע על השורה שגורמת לו.</p>`
  },
  analogy: {
    en: "A restaurant with 4 cooks (P), a few stoves (M) and 100,000 order tickets (G). A cook never stands waiting for water to boil: he puts the pot on a timer (netpoller), grabs the next ticket, and steals tickets from a busier cook's rail when his own is empty. The danger isn't too many tickets, it's tickets nobody will ever close: a dish waiting for a waiter who already went home (a goroutine blocked on a channel nobody reads).",
    he: "מסעדה עם 4 טבחים (P), כמה כיריים (M) ו-100,000 פתקי הזמנה (G). טבח אף פעם לא עומד ומחכה שהמים ירתחו: הוא שם את הסיר על טיימר (netpoller), לוקח את הפתק הבא, וכשהמסילה שלו ריקה הוא גונב פתקים מטבח עמוס יותר. הסכנה היא לא יותר מדי פתקים, אלא פתקים שאף אחד לא יסגור לעולם: מנה שמחכה למלצר שכבר הלך הביתה. זה goroutine שתקוע על channel שאף אחד לא קורא ממנו."
  },
  sections: [
    {
      h: { en: "Why goroutines are cheap: the G-M-P scheduler", he: "למה goroutine-ים זולים: ה-scheduler של G-M-P" },
      body: {
        en: `<p>A <strong>goroutine</strong> is a function that runs concurrently with the rest of the program. It is not a thread of the operating system. The Go runtime has its own scheduler, and three letters describe it. Read the definitions first, then look at the line the scheduler prints about itself:</p>
<pre>${GMP_CODE}</pre>
<p>This program has 4 Ps and 9 threads. 12 goroutines wait in the global queue, and 31, 8, 40 and 2 wait in the local queues. The queues aren't even, and that's fine: an idle P steals half of another P's local queue (<strong>work stealing</strong>), so the load balances without a central lock.</p>
<p>A goroutine is <strong>cheap to create</strong>: a runtime struct plus a ~2 KiB stack that grows and shrinks by copying. Switching between two of them happens in user space, with no syscall, in roughly a hundred nanoseconds.</p>
<p>It's also <strong>cheap to keep waiting</strong>. A goroutine that reads from a socket is parked on the <strong>netpoller</strong> (epoll on Linux, kqueue on macOS, IOCP on Windows), and its M goes on to run other Gs. When the data is ready, the G returns to a run queue. No thread was held in the meantime.</p>
<p>Blocking syscalls and cgo are the exception, because there the M really is stuck in the kernel. A background thread called <code>sysmon</code> takes its P away and hands it to another M. That's why a Go program with heavy file I/O or cgo can still grow to hundreds of threads.</p>
<p>And a goroutine that never waits can't take over. Since Go 1.14, one that runs for more than ~10ms gets a signal (SIGURG) and is descheduled, even in a tight loop with no function calls. Before that, a <code>for {}</code> loop could starve the GC.</p>
<p>Now you can see why 100k goroutines are fine and 100k threads aren't. The parked goroutines cost a few hundred MB of stack at most, and no CPU. Each thread reserves a stack (8 MiB of virtual memory by default on Linux) and a kernel task struct, and every switch is a microsecond-scale trip through the kernel. You'd hit a limit long before that anyway: the container's cgroup <code>pids.max</code>, <code>kernel.threads-max</code>, or Go's own cap of 10,000 threads (<code>debug.SetMaxThreads</code>), where the program crashes with <code>runtime: program exceeds 10000-thread limit</code>.</p>
<blockquote>💡 Real world: the number of Ps is GOMAXPROCS. How it should match CPU limits and CFS quota in a container is a subject of its own: <a href="#/lesson/runtime-threads-in-containers">Threads, Pools and Runtimes Inside Containers</a>.</blockquote>
<p>So a stuck goroutine costs very little, which is exactly why nobody notices the first thousand. What can they get stuck on? Usually, on a channel.</p>`,
        he: `<p><strong>Goroutine</strong> הוא פונקציה שרצה במקביל לשאר התוכנית. הוא לא thread של מערכת ההפעלה. ל-runtime של Go יש scheduler משלו, ושלוש אותיות מתארות אותו. קרא קודם את ההגדרות, ואז הסתכל על השורה שה-scheduler מדפיס על עצמו:</p>
<pre>${GMP_CODE}</pre>
<p>בתוכנית הזאת יש 4 P-ים ו-9 threads. בתור הגלובלי מחכים 12 goroutine-ים, ובתורים המקומיים מחכים 31, 8, 40 ועוד 2. התורים לא שווים, וזה בסדר: P פנוי גונב חצי מהתור המקומי של P אחר (<strong>work stealing</strong>), כך שהעומס מתאזן בלי lock מרכזי.</p>
<p><strong>זול ליצור</strong> goroutine: הוא struct של ה-runtime ועוד stack של ~2 KiB, שגדל וקטן על ידי העתקה. המעבר בין שניים כאלה קורה ב-user space, בלי syscall, ולוקח בערך מאה ננו-שניות.</p>
<p>גם <strong>זול להחזיק אותו בהמתנה</strong>. כש-goroutine קורא מ-socket, ה-runtime מחנה אותו ב-<strong>netpoller</strong> (epoll ב-Linux, kqueue ב-macOS, IOCP ב-Windows), וה-M שלו ממשיך להריץ goroutine-ים אחרים. כשהנתונים מוכנים, ה-G חוזר לתור. בינתיים אף thread לא היה תפוס.</p>
<p>היוצאים מן הכלל הם syscalls חוסמים ו-cgo, כי שם ה-M באמת תקוע ב-kernel. ה-thread שרץ ברקע, <code>sysmon</code>, לוקח ממנו את ה-P ומעביר אותו ל-M אחר. לכן תוכנית Go שעושה הרבה I/O לקבצים או cgo עדיין יכולה לגדול למאות threads.</p>
<p>ומי שאף פעם לא מחכה לא יכול להשתלט. מאז Go 1.14, מי שרץ יותר מ-~10ms מקבל signal (SIGURG) ומורד מה-CPU, גם בלולאה צפופה בלי קריאות לפונקציות. לפני זה, לולאת <code>for {}</code> יכלה להרעיב את ה-GC.</p>
<p>עכשיו ברור למה 100k goroutine-ים זה בסדר ו-100k threads לא. ה-goroutine-ים המוחנים עולים לכל היותר כמה מאות MB של stack, ואפס CPU. כל thread, לעומת זאת, שומר stack (ב-Linux ברירת המחדל היא 8 MiB של זיכרון וירטואלי) ו-task struct ב-kernel, וכל מעבר ביניהם הוא טיול של מיקרו-שנייה ב-kernel. וממילא היית נתקע במגבלה הרבה קודם: ה-<code>pids.max</code> של ה-cgroup של הקונטיינר, <code>kernel.threads-max</code>, או התקרה של Go עצמו, 10,000 threads (<code>debug.SetMaxThreads</code>). מעבר לה התוכנית קורסת עם <code>runtime: program exceeds 10000-thread limit</code>.</p>
<blockquote>💡 Real world: מספר ה-P-ים הוא GOMAXPROCS. איך מתאימים אותו ל-CPU limits ול-CFS quota בקונטיינר זה נושא בפני עצמו: <a href="#/lesson/runtime-threads-in-containers">Threads, pools ו-runtimes בתוך containers</a>.</blockquote>
<p>כלומר goroutine תקוע עולה מעט מאוד, ובדיוק בגלל זה אף אחד לא שם לב לאלף הראשונים. על מה הם נתקעים? בדרך כלל, על channel.</p>`
      }
    },
    {
      h: { en: "Channels: who blocks, who panics, who gets stuck forever", he: "Channels: מי נחסם, מי עושה panic ומי נתקע לנצח" },
      body: {
        en: `<p>A <strong>channel</strong> is a typed pipe between goroutines: one side sends, the other receives. What an operation does depends on the state of the channel. Look for the two words that hurt in production, "forever" and "panic":</p>
<table>
<tr><th>Operation</th><th>nil channel</th><th>open channel</th><th>closed channel</th></tr>
<tr><td>send <code>ch &lt;- v</code></td><td>blocks forever</td><td>blocks until a receiver (unbuffered) or buffer space</td><td><strong>panic</strong></td></tr>
<tr><td>receive <code>&lt;-ch</code></td><td>blocks forever</td><td>blocks until a value arrives</td><td>returns immediately: zero value, <code>ok == false</code></td></tr>
<tr><td><code>close(ch)</code></td><td><strong>panic</strong></td><td>ok, wakes every receiver</td><td><strong>panic</strong></td></tr>
</table>
<p>An <strong>unbuffered</strong> channel (<code>make(chan T)</code>) is a handoff: the send completes only when a receiver takes the value. That's good for synchronization, and a common source of leaks when the receiver walks away. A <strong>buffered</strong> one (<code>make(chan T, n)</code>) lets the sender get ahead by up to <code>n</code> items. It doesn't fix a slow consumer, it only delays the moment you block.</p>
<p>The panics in the last column lead to the <strong>closing rules</strong>. Only the sender closes, and only when no other sender can still send. With several senders, close after <code>wg.Wait()</code> in a separate goroutine. Closing is a broadcast that says "no more values", not a cleanup of resources: an unclosed channel is garbage-collected like anything else.</p>
<p>To wait on several channels at once you use <code>select</code>, which takes whichever case is ready. Here the "blocks forever" of a nil channel becomes useful: such a case is never ready, so setting the variable to nil switches the case off. Look for <code>a = nil</code>:</p>
<pre>${CHAN_CODE}</pre>
<p>Without that line, the closed channel would always be ready and the loop would spin on zero values. Notice also the second <code>select</code>: sending can block too, so it has to listen to the cancellation as well.</p>
<p>Now the most common leak in Go code review. The function below looks careful, since it even has a timeout. Try to find who is left behind when the timeout wins:</p>
<pre>${TIMEOUT_CODE}</pre>
<p>After the timeout nobody will ever receive from <code>ch</code>. The worker goroutine is stuck on its send forever, holding the response and everything it references. A buffer of 1 fixes it: the worker puts its result in the buffer and exits, even if nobody wants it.</p>
<p>The leak is fixed, but <code>slowCall</code> still runs to the end for a caller who already left. <code>time.After</code> only told us to stop waiting. How do we tell the work itself to stop?</p>`,
        he: `<p><strong>Channel</strong> הוא צינור עם טיפוס בין goroutine-ים: צד אחד שולח, הצד השני מקבל. מה שכל פעולה עושה תלוי במצב של ה-channel. חפש בטבלה את שני הדברים שכואבים ב-production, "לנצח" ו-"panic":</p>
<table>
<tr><th>פעולה</th><th>nil channel</th><th>channel פתוח</th><th>channel סגור</th></tr>
<tr><td>שליחה <code>ch &lt;- v</code></td><td>חוסם לנצח</td><td>חוסם עד שיש receiver (ב-unbuffered) או מקום ב-buffer</td><td><strong>panic</strong></td></tr>
<tr><td>קבלה <code>&lt;-ch</code></td><td>חוסם לנצח</td><td>חוסם עד שמגיע ערך</td><td>חוזר מיד: zero value עם <code>ok == false</code></td></tr>
<tr><td><code>close(ch)</code></td><td><strong>panic</strong></td><td>תקין, מעיר את כל ה-receivers</td><td><strong>panic</strong></td></tr>
</table>
<p>ב-channel שהוא <strong>unbuffered</strong> (<code>make(chan T)</code>) המסירה היא מיד ליד: השליחה מסתיימת רק כש-receiver לוקח את הערך. זה מצוין לסנכרון, וגם מקור נפוץ ל-leaks כשה-receiver הולך. ב-channel שהוא <strong>buffered</strong> (<code>make(chan T, n)</code>) השולח יכול להקדים עד <code>n</code> פריטים. זה לא פותר צרכן איטי, זה רק דוחה את הרגע שבו תיחסם.</p>
<p>מה-panic שבעמודה האחרונה נובעים <strong>כללי הסגירה</strong>. רק השולח סוגר, ורק כששום שולח אחר כבר לא יכול לשלוח. כשיש כמה שולחים, סוגרים אחרי <code>wg.Wait()</code> ב-goroutine נפרד. סגירה היא broadcast שאומר "אין יותר ערכים", לא שחרור של משאב: channel שלא נסגר נאסף ב-GC כמו כל אובייקט.</p>
<p>כדי לחכות לכמה channels בבת אחת משתמשים ב-<code>select</code>, שבוחר case שמוכן. כאן ה"חוסם לנצח" של nil channel הופך לשימושי: case כזה אף פעם לא מוכן, ולכן השמה של nil במשתנה מכבה אותו. חפש את <code>a = nil</code>:</p>
<pre>${CHAN_CODE}</pre>
<p>בלי השורה הזאת ה-channel הסגור היה מוכן תמיד, והלולאה הייתה מסתובבת על zero values. שים לב גם ל-<code>select</code> השני: גם שליחה יכולה להיחסם, ולכן גם היא צריכה להקשיב לביטול.</p>
<p>ועכשיו ה-leak הכי נפוץ ב-code review של Go. הפונקציה הבאה נראית זהירה, יש בה אפילו timeout. נסה למצוא מי נשאר מאחור כשה-timeout מנצח:</p>
<pre>${TIMEOUT_CODE}</pre>
<p>אחרי ה-timeout אף אחד כבר לא יקרא מ-<code>ch</code>. ה-goroutine שעובד תקוע לנצח על השליחה, ומחזיק את התשובה וכל מה שהיא מצביעה עליו. Buffer של 1 פותר את זה: הוא שם את התוצאה ב-buffer ויוצא, גם אם אף אחד לא רוצה אותה.</p>
<p>ה-leak נפתר, אבל <code>slowCall</code> עדיין רץ עד הסוף בשביל מי שכבר הלך. <code>time.After</code> רק אמר לנו להפסיק לחכות. איך אומרים לעבודה עצמה להפסיק?</p>`
      }
    },
    {
      h: { en: "context: telling the whole call chain to stop", he: "context: איך אומרים לכל שרשרת הקריאות לעצור" },
      body: {
        en: `<p>With a <strong>context</strong>: a value that carries a deadline and a cancellation signal, and that you pass from function to function. In this handler, follow the <code>ctx</code> variable from the request down to the outgoing HTTP call:</p>
<pre>${CTX_CODE}</pre>
<p>If the client disconnects, or 3 seconds pass, <code>c.http.Do</code> stops immediately. No function in the middle did anything special, they only passed <code>ctx</code> on.</p>
<p>Contexts form a tree. Every <code>WithCancel</code>, <code>WithTimeout</code> or <code>WithDeadline</code> creates a child. Cancelling a parent cancels all its children, and a child can only shorten the deadline, never extend it.</p>
<p>That's why the convention is so strict: <code>ctx</code> is the first parameter of every function that does I/O or may block. <code>http.NewRequestWithContext</code>, <code>database/sql</code> (<code>QueryContext</code>), client-go and gRPC all stop when it's done, and gRPC even sends the remaining time in the <code>grpc-timeout</code> header. So a 3s budget at the edge becomes 2.4s at the third hop, instead of a fresh 30s per hop.</p>
<p>Two duties stay with you. Always <strong>call cancel</strong>, usually with <code>defer</code>, or the timer and the child stay alive until the parent ends (<code>go vet</code> catches a discarded one, in the <code>lostcancel</code> check). And <strong>check the context in long loops</strong>, with <code>if err := ctx.Err(); err != nil { return err }</code> or a <code>case &lt;-ctx.Done()</code>. Cancellation is cooperative: nothing kills a goroutine for you.</p>
<p>A few newer APIs are worth knowing:</p>
<ul>
<li><code>context.WithCancelCause</code> with <code>context.Cause</code> (1.20), and <code>WithTimeoutCause</code> (1.21), tell you <em>why</em> it was cancelled.</li>
<li><code>WithoutCancel</code> (1.21) is for work that must finish after the request is gone, such as an audit write. <code>AfterFunc</code> (1.21) runs a function on cancellation.</li>
<li><code>t.Context()</code> (1.24) gives every test its own context.</li>
</ul>
<p>And three things to avoid: don't store a context in a struct, don't pass <code>nil</code> (there is <code>context.TODO()</code>), and use context values only for data of the request such as trace IDs, never for optional parameters.</p>
<p>One request can now be stopped cleanly. Our service, though, sends hundreds of them at once.</p>`,
        he: `<p>עם <strong>context</strong>: ערך שנושא deadline ואות ביטול, ועובר מפונקציה לפונקציה. ב-handler הזה, עקוב אחרי המשתנה <code>ctx</code> מהבקשה ועד לקריאת ה-HTTP היוצאת:</p>
<pre>${CTX_CODE}</pre>
<p>אם ה-client מתנתק, או שעוברות 3 שניות, <code>c.http.Do</code> נעצר מיד. אף פונקציה באמצע לא עשתה משהו מיוחד, הן רק העבירו את <code>ctx</code> הלאה.</p>
<p>ה-contexts מסודרים בעץ. כל <code>WithCancel</code>, <code>WithTimeout</code> או <code>WithDeadline</code> יוצר ילד. ביטול של הורה מבטל את כל הילדים שלו, וילד יכול רק לקצר את ה-deadline, אף פעם לא להאריך.</p>
<p>לכן המוסכמה כל כך קשוחה: <code>ctx</code> הוא הפרמטר הראשון של כל פונקציה שעושה I/O או עלולה להיחסם. <code>http.NewRequestWithContext</code>, <code>database/sql</code> (<code>QueryContext</code>), client-go ו-gRPC, כולם עוצרים כשהוא נגמר, ו-gRPC אפילו שולח את הזמן שנשאר ב-header בשם <code>grpc-timeout</code>. ככה תקציב של 3 שניות בכניסה הופך ל-2.4 שניות ב-hop השלישי, במקום 30 שניות חדשות בכל hop.</p>
<p>שתי חובות נשארות אצלך. תמיד <strong>לקרוא ל-cancel</strong>, בדרך כלל עם <code>defer</code>, אחרת ה-timer והילד נשארים בחיים עד שההורה נגמר (<code>go vet</code> תופס cancel שנזרק, ב-check שנקרא <code>lostcancel</code>). <strong>ולבדוק את ה-context בלולאות ארוכות</strong>, עם <code>if err := ctx.Err(); err != nil { return err }</code> או עם <code>case &lt;-ctx.Done()</code>. הביטול הוא שיתופי: שום דבר לא הורג goroutine בשבילך.</p>
<p>יש כמה APIs חדשים יותר ששווה להכיר:</p>
<ul>
<li><code>context.WithCancelCause</code> יחד עם <code>context.Cause</code> (מגרסה 1.20), ו-<code>WithTimeoutCause</code> (מגרסה 1.21), מספרים <em>למה</em> זה בוטל.</li>
<li><code>WithoutCancel</code> (מגרסה 1.21) מתאים לעבודה שחייבת להסתיים גם אחרי שהבקשה נעלמה, למשל כתיבת audit. <code>AfterFunc</code> (מגרסה 1.21) מריץ פונקציה כשיש ביטול.</li>
<li><code>t.Context()</code> (מגרסה 1.24) נותן לכל טסט context משלו.</li>
</ul>
<p>ושלושה דברים להימנע מהם: לא לשמור context בתוך struct, לא להעביר <code>nil</code> (יש <code>context.TODO()</code>), ולהשתמש ב-values של context רק לנתונים של הבקשה, כמו trace IDs, אף פעם לא לפרמטרים אופציונליים.</p>
<p>עכשיו אפשר לעצור בקשה אחת בצורה נקייה. אבל השירות שלנו שולח מאות כאלה בבת אחת.</p>`
      }
    },
    {
      h: { en: "400 clusters, 16 at a time: bounded fan-out", he: "400 clusters, אבל 16 בכל רגע: fan-out מוגבל" },
      body: {
        en: `<p>Platform tools love fan-out: "run this on 400 clusters", "check 20k images". A bare <code>go</code> in a loop opens 400 API connections at once, trips rate limits and exhausts file descriptors. We want the same code with a limit, and <strong>errgroup</strong> gives it. Look at <code>SetLimit</code>, and at who cancels <code>ctx</code>:</p>
<pre>${ERRGROUP_CODE}</pre>
<p>When 16 upgrades are in flight, the next <code>g.Go</code> blocks until one finishes. That's natural backpressure, and you didn't write a semaphore. The first error cancels <code>ctx</code>, so the upgrades that pass it on stop too.</p>
<p>If you'd rather not block, <code>g.TryGo</code> returns false instead. Don't change the limit while goroutines are running. And if you need every error and not only the first, collect them in a slice under a mutex and combine them with <code>errors.Join</code>.</p>
<p>That fits a list you already have. When work arrives as a stream, use a classic <strong>worker pool</strong>: a fixed number of goroutines that pull from one channel. Here, notice who closes each channel:</p>
<pre>${POOL_CODE}</pre>
<p>The single producer closes <code>jobs</code>. There are eight senders on <code>results</code>, so a separate goroutine waits for all of them and only then closes it. These are the ownership rules from the channels section, at work.</p>
<p>Not everything needs a channel. The <code>sync</code> package covers the simpler cases, and each tool has one trap:</p>
<table>
<tr><th>Primitive</th><th>Use it for</th><th>Gotcha</th></tr>
<tr><td><code>sync.Mutex</code></td><td>Protecting a map or struct shared across goroutines</td><td>Never copy it after first use; keep critical sections free of I/O</td></tr>
<tr><td><code>sync.RWMutex</code></td><td>Read-heavy data with non-trivial read sections</td><td>Slower than Mutex for tiny sections; a recursive <code>RLock</code> while a writer waits deadlocks</td></tr>
<tr><td><code>sync.Once</code> / <code>OnceValue</code> (1.21)</td><td>Lazy init of a client or a parsed config</td><td>If the init function panics, Once still counts it as done</td></tr>
<tr><td><code>sync.WaitGroup</code></td><td>Waiting for N goroutines</td><td><code>Add</code> before <code>go</code>, or use <code>wg.Go</code> (1.25)</td></tr>
<tr><td><code>sync/atomic</code></td><td>Counters, flags, config pointer swaps</td><td>See <code>atomics-optimistic-concurrency</code></td></tr>
</table>
<blockquote>⚠️ Production tip: "share memory by communicating" is a guideline, not a law. A mutex around a map is simpler and faster than a goroutine that owns the map and serves requests over channels. Use channels to transfer ownership and to signal, and mutexes for shared state.</blockquote>
<p>The new code is bounded and can be cancelled. The service in production is still running the old code, so how do we find where it's stuck?</p>`,
        he: `<p>כלי פלטפורמה אוהבים fan-out: "תריץ את זה על 400 clusters", "תבדוק 20k images". <code>go</code> חשוף בתוך לולאה פותח 400 חיבורים ל-API בבת אחת, נתקע ב-rate limits וגומר את ה-file descriptors. אנחנו רוצים אותו קוד עם גבול, ואת זה נותן <strong>errgroup</strong>. הסתכל על <code>SetLimit</code>, ועל מי שמבטל את <code>ctx</code>:</p>
<pre>${ERRGROUP_CODE}</pre>
<p>כשיש 16 שדרוגים באוויר, ה-<code>g.Go</code> הבא נחסם עד שאחד מהם מסתיים. זה backpressure טבעי, ולא היית צריך לכתוב semaphore. השגיאה הראשונה מבטלת את <code>ctx</code>, ולכן גם השדרוגים שמעבירים אותו הלאה נעצרים.</p>
<p>אם אתה מעדיף לא להיחסם, <code>g.TryGo</code> מחזיר false במקום. אל תשנה את הגבול כשיש goroutine-ים שרצים. ואם אתה צריך את כל השגיאות ולא רק את הראשונה, אסוף אותן ל-slice מאחורי mutex וחבר אותן עם <code>errors.Join</code>.</p>
<p>זה מתאים לרשימה שכבר יש לך ביד. כשהעבודה מגיעה כזרם, משתמשים ב-<strong>worker pool</strong> קלאסי: מספר קבוע של goroutine-ים שמושכים מ-channel אחד. כאן שים לב מי סוגר כל channel:</p>
<pre>${POOL_CODE}</pre>
<p>היצרן היחיד סוגר את <code>jobs</code>. ל-<code>results</code> יש שמונה שולחים, ולכן goroutine נפרד מחכה לכולם ורק אז סוגר. אלה כללי הבעלות מהחלק על channels, הפעם בפעולה.</p>
<p>לא כל דבר צריך channel. חבילת <code>sync</code> מכסה את המקרים הפשוטים יותר, ולכל כלי בה יש מלכודת אחת:</p>
<table>
<tr><th>Primitive</th><th>מתי משתמשים</th><th>מלכודת</th></tr>
<tr><td><code>sync.Mutex</code></td><td>הגנה על map או struct שמשותף בין goroutine-ים</td><td>אסור להעתיק אחרי שימוש ראשון; בלי I/O בתוך ה-critical section</td></tr>
<tr><td><code>sync.RWMutex</code></td><td>נתונים שרובם קריאה, עם קטעי קריאה לא טריוויאליים</td><td>איטי מ-Mutex בקטעים זעירים; <code>RLock</code> רקורסיבי כשיש writer שמחכה זה deadlock</td></tr>
<tr><td><code>sync.Once</code> / <code>OnceValue</code> (1.21)</td><td>אתחול עצל של client או של config מפורסר</td><td>אם פונקציית האתחול עושה panic, ה-Once עדיין נחשב כבוצע</td></tr>
<tr><td><code>sync.WaitGroup</code></td><td>המתנה ל-N goroutine-ים</td><td><code>Add</code> לפני <code>go</code>, או <code>wg.Go</code> (1.25)</td></tr>
<tr><td><code>sync/atomic</code></td><td>מונים, דגלים, החלפת pointer של config</td><td>ראה <code>atomics-optimistic-concurrency</code></td></tr>
</table>
<blockquote>⚠️ Production tip: "share memory by communicating" זה קו מנחה, לא חוק. Mutex סביב map פשוט ומהיר יותר מ-goroutine שמחזיק את ה-map ומשרת בקשות דרך channels. Channels מתאימים להעברת בעלות ולאיתות, mutexes מתאימים ל-state משותף.</blockquote>
<p>הקוד החדש מוגבל, ואפשר לבטל אותו. אבל ב-production עדיין רץ הקוד הישן. איך מוצאים איפה הוא תקוע?</p>`
      }
    },
    {
      h: { en: "Finding leaks and races before production does", he: "למצוא leaks ו-races לפני ש-production ימצא אותם" },
      body: {
        en: `<p>A goroutine leak looks like a slow memory leak. The metric <code>go_goroutines</code> (from the Prometheus Go collector) climbs in a staircase and never comes back down, and memory follows it. To see where they are stuck, expose <code>pprof</code> and ask for the goroutine profile:</p>
<pre>${LEAK_CODE}</pre>
<p>The <code>debug=1</code> view groups identical stacks and counts them, so the answer is one line: 47,990 of the 48,213 goroutines wait in <code>fetch.go:12</code>. <code>debug=2</code> prints each goroutine with its wait reason and duration (<code>[chan send, 214 minutes]</code>), and <code>go tool pprof -top</code> works on the same endpoint.</p>
<p>The other two parts catch leaks earlier. <code>goleak</code> fails the tests of a package if anything is still alive when they end. The <code>goroutineleak</code> profile, an experiment in Go 1.26 and generally available since 1.27, reports goroutines blocked on a channel or lock that no runnable goroutine can still reach. It can't see every leak: one that waits on a global channel, for example, may be missed.</p>
<p>The second kind of hidden bug is the <strong>data race</strong>: two goroutines touch the same address, at least one of them writes, and nothing orders them (there is no happens-before between the two). The race detector instruments every memory access and shows both sides:</p>
<pre>${RACE_CODE}</pre>
<p>Read it as two stacks for one address: <code>Set</code> wrote at line 31 while <code>Get</code> read at line 24, with no lock between them. This is not a cosmetic problem. A racy map write can crash the whole process with <code>fatal error: concurrent map writes</code>, which <code>recover</code> can't catch.</p>
<p>The detector only finds races on code that actually ran, so give it tests that really run things concurrently. It typically costs 5-10x the memory and 2-20x the run time. Use it in CI and in a canary or soak build, not in your production binary.</p>
<p>Such tests often need to wait for a timeout. Since Go 1.25 they don't have to wait for real:</p>
<pre>${SYNCTEST_CODE}</pre>
<p>Inside the bubble the clock is fake. When every goroutine is blocked, time jumps to the next timer, so a 2-second timeout is tested in microseconds.</p>
<p>These tools find bugs that already exist. Which ones can you catch just by reading the code?</p>`,
        he: `<p>Goroutine leak נראה כמו memory leak איטי. ה-metric בשם <code>go_goroutines</code> (מה-Go collector של Prometheus) עולה במדרגות ולא יורד אף פעם, והזיכרון בא אחריו. כדי לראות איפה הם תקועים, חושפים <code>pprof</code> ומבקשים את ה-profile של ה-goroutine-ים:</p>
<pre>${LEAK_CODE}</pre>
<p>התצוגה של <code>debug=1</code> מקבצת stacks זהים וסופרת אותם, ולכן התשובה היא שורה אחת: 47,990 מתוך 48,213 ה-goroutine-ים מחכים ב-<code>fetch.go:12</code>. עם <code>debug=2</code> רואים כל goroutine בנפרד, עם סיבת ההמתנה ומשך הזמן (<code>[chan send, 214 minutes]</code>), ו-<code>go tool pprof -top</code> עובד על אותו endpoint.</p>
<p>שני החלקים האחרים תופסים leaks מוקדם יותר. <code>goleak</code> מכשיל את הטסטים של package אם משהו עדיין חי כשהם מסתיימים. ה-profile בשם <code>goroutineleak</code>, שהיה ניסיוני ב-Go 1.26 וזמין לכולם מאז 1.27, מדווח על goroutine-ים שחסומים על channel או lock שאף goroutine רץ כבר לא יכול להגיע אליו. הוא לא רואה כל leak: מי שמחכה על channel גלובלי, למשל, עלול להתפספס.</p>
<p>הסוג השני של באג נסתר הוא <strong>data race</strong>: שני goroutine-ים נוגעים באותה כתובת, לפחות אחד מהם כותב, ושום דבר לא מסדר ביניהם (אין יחס happens-before בין השניים). ה-race detector עוקב אחרי כל גישה לזיכרון ומראה את שני הצדדים:</p>
<pre>${RACE_CODE}</pre>
<p>קוראים את זה כשני stacks על כתובת אחת: <code>Set</code> כתב בשורה 31 בזמן ש-<code>Get</code> קרא בשורה 24, בלי lock ביניהם. זו לא בעיה קוסמטית. כתיבה מקבילה ל-map יכולה להפיל את כל התהליך עם <code>fatal error: concurrent map writes</code>, ו-<code>recover</code> לא תופס את זה.</p>
<p>הוא מוצא races רק בקוד שבאמת רץ, אז תן לו טסטים שבאמת מריצים דברים במקביל. המחיר הטיפוסי הוא פי 5 עד 10 בזיכרון, ופי 2 עד 20 בזמן הריצה. מריצים אותו ב-CI וב-build של canary או soak, לא בבינארי של production.</p>
<p>טסטים כאלה צריכים הרבה פעמים לחכות ל-timeout. מאז Go 1.25 הם לא חייבים לחכות באמת:</p>
<pre>${SYNCTEST_CODE}</pre>
<p>בתוך ה-bubble השעון מזויף. כשכל ה-goroutine-ים חסומים, הזמן קופץ ל-timer הבא, ולכן timeout של 2 שניות נבדק במיקרו-שניות.</p>
<p>הכלים האלה מוצאים באגים שכבר קיימים. אילו באגים אפשר לתפוס רק מקריאה של הקוד?</p>`
      }
    },
    {
      h: { en: "Five bugs to look for in every Go code review", he: "חמישה באגים שמחפשים בכל code review של Go" },
      body: {
        en: `<p>Five of them come back again and again. Read the code and try to say what goes wrong in each before you read the explanations:</p>
<pre>${BUGS_CODE}</pre>
<ol>
<li><strong>Loop variable capture.</strong> Fixed in Go 1.22, where each iteration gets a fresh variable. But it depends on the <code>go</code> line in <code>go.mod</code>, not on the compiler version, so an old module built with a new toolchain still has the bug.</li>
<li><strong>Send on a closed channel.</strong> The fix is ownership, not <code>recover</code>. One owner closes, after every sender is done: <code>wg.Wait()</code>, then <code>close</code>.</li>
<li><strong>Forgetting cancel.</strong> The timer and the child context live until the parent ends. If the parent is <code>context.Background()</code> in a daemon, that's forever.</li>
<li><strong><code>wg.Add</code> inside the goroutine.</strong> <code>Add</code> races with <code>Wait</code>, which may return too early. <code>wg.Go</code> removes the whole class of bug.</li>
<li><strong>Copying a mutex.</strong> A value receiver locks a copy, so nothing is protected. <code>go vet</code> (copylocks) catches it.</li>
</ol>
<blockquote>💡 Real world: before Go 1.23, <code>time.After</code> inside a hot <code>for</code>/<code>select</code> loop allocated a timer that wasn't collected until it fired, a classic memory spike in event loops. Since 1.23 unreferenced timers are collected immediately, but a single <code>time.NewTimer</code> reused with <code>Reset</code> is still the clearer pattern.</blockquote>
<p>Back to <code>fleet-sync</code>. The staircase in the graph was one goroutine left behind for every call that timed out, and the profile named the line: the unbuffered channel from the second section. The fix is a buffer of 1, a <code>ctx</code> that reaches the slow call, and <code>goleak</code> in the tests so that it doesn't come back.</p>
<p>What to remember is one question to ask at every <code>go</code> in a review: how does this goroutine end? From here, continue to <a href="#/lesson/go-platform-toolbox">the Go platform toolbox</a>, where the same ideas run inside CLIs and Kubernetes controllers, or to <a href="#/lesson/obs-profiling-synthetics">profiling</a> if you want to read more kinds of profiles.</p>`,
        he: `<p>חמישה מהם חוזרים שוב ושוב. קרא את הקוד ונסה לומר מה משתבש בכל אחד, לפני שאתה קורא את ההסברים:</p>
<pre>${BUGS_CODE}</pre>
<ol>
<li><strong>תפיסה של משתנה הלולאה.</strong> תוקן ב-Go 1.22, שם כל איטרציה מקבלת משתנה חדש. אבל זה תלוי בשורת ה-<code>go</code> בקובץ <code>go.mod</code>, לא בגרסת הקומפיילר, ולכן module ישן שנבנה עם toolchain חדש עדיין מכיל את הבאג.</li>
<li><strong>שליחה ל-channel סגור.</strong> התיקון הוא בעלות, לא <code>recover</code>. בעלים אחד סוגר, אחרי שכל השולחים סיימו: קודם <code>wg.Wait()</code> ואז <code>close</code>.</li>
<li><strong>לשכוח cancel.</strong> ה-timer והילד של ה-context חיים עד שההורה נגמר. אם ההורה הוא <code>context.Background()</code> ב-daemon, זה לנצח.</li>
<li><strong><code>wg.Add</code> בתוך ה-goroutine.</strong> יש race בין <code>Add</code> ל-<code>Wait</code>, שעלול לחזור מוקדם מדי. <code>wg.Go</code> מעלים את כל סוג הבאג הזה.</li>
<li><strong>העתקה של mutex.</strong> value receiver נועל עותק, ולכן שום דבר לא מוגן. <code>go vet</code> (copylocks) תופס את זה.</li>
</ol>
<blockquote>💡 Real world: לפני Go 1.23, <code>time.After</code> בתוך לולאת <code>for</code>/<code>select</code> חמה הקצה timer שלא נאסף עד שפקע, קפיצת זיכרון קלאסית ב-event loops. מאז 1.23 timers שאין אליהם הפניה נאספים מיד, אבל <code>time.NewTimer</code> יחיד עם <code>Reset</code> הוא עדיין התבנית הברורה יותר.</blockquote>
<p>בחזרה ל-<code>fleet-sync</code>. המדרגות בגרף היו goroutine אחד שנשאר מאחור על כל קריאה שעשתה timeout, וה-profile נתן את השורה: ה-channel בלי ה-buffer מהחלק השני. התיקון הוא buffer של 1, <code>ctx</code> שמגיע עד הקריאה האיטית, ו-<code>goleak</code> בטסטים כדי שזה לא יחזור.</p>
<p>מה שצריך לזכור הוא שאלה אחת, על כל <code>go</code> שרואים ב-review: איך ה-goroutine הזה נגמר? מכאן אפשר להמשיך אל <a href="#/lesson/go-platform-toolbox">ארגז הכלים של Go לפלטפורמה</a>, שם אותם רעיונות רצים בתוך CLIs ו-controllers של Kubernetes, או אל <a href="#/lesson/obs-profiling-synthetics">profiling</a> אם אתה רוצה לקרוא עוד סוגים של profiles.</p>`
      }
    }
  ],
  diagram: `          global run queue
                 |
   P0 [G G G]   P1 [G G]   P2 [ ]  <-- steals half of P0's queue
    |            |            |
    M0           M1           M2        (OS threads; GOMAXPROCS = number of Ps)
    |            |
  running G   running G
                                  netpoller (epoll): G G G G ... parked on sockets, no thread held
  blocking syscall on M3 -> sysmon hands its P to another M`,
  handsOn: [
    { cmd: "go test -race -count=1 ./...", what: { en: "Run the whole test suite under the race detector; -count=1 bypasses the test cache.", he: "להריץ את כל הטסטים תחת ה-race detector. ה-flag של count=1 עוקף את ה-cache של הטסטים." } },
    { cmd: "curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -40", what: { en: "Group live goroutines by stack: the biggest count is usually the leak.", he: "לקבץ את ה-goroutine-ים החיים לפי stack. המונה הכי גדול הוא בדרך כלל ה-leak." } },
    { cmd: "go tool pprof -http=:8081 http://localhost:6060/debug/pprof/goroutine", what: { en: "Open the goroutine profile as a flame graph in the browser.", he: "לפתוח את ה-profile של ה-goroutine-ים כ-flame graph בדפדפן." } },
    { cmd: "GODEBUG=schedtrace=1000 ./fleet-sync 2>&1 | head", what: { en: "Print the scheduler state every second: Ps, threads, global and per-P run queue lengths.", he: "להדפיס את מצב ה-scheduler כל שנייה: P-ים, threads, ואורך התור הגלובלי ושל כל P." } },
    { cmd: "go vet ./...", what: { en: "Catches lostcancel, copylocks and other concurrency mistakes statically, before a test even runs.", he: "תופס סטטית lostcancel, copylocks וטעויות concurrency נוספות, עוד לפני שטסט רץ." } }
  ],
  mnemonic: {
    en: "Every goroutine needs an OWNER: who starts it, who Cancels it (context), who Bounds it (SetLimit), who Waits for it, and who Closes its channel.",
    he: "לכל goroutine צריך בעלים: מי מפעיל, מי מבטל (context), מי מגביל (SetLimit), מי מחכה, ומי סוגר את ה-channel."
  },
  pitfalls: [
    { en: "Returning on timeout while a worker still tries to send on an unbuffered channel: one leaked goroutine per timed-out request, which turns into an OOM a few days later. Use a buffer of 1 or select on ctx.Done() in the sender.", he: "לחזור ב-timeout כש-worker עדיין מנסה לשלוח ל-channel בלי buffer: goroutine אחד דולף על כל בקשה שעשתה timeout, וכמה ימים אחר כך זה OOM. צריך buffer של 1, או select על ctx.Done() אצל השולח." },
    { en: "Unbounded fan-out (a bare go inside a loop over thousands of items): it overwhelms the API server or the database and triggers 429s, exactly when you run the tool during an incident. Use errgroup.SetLimit or a fixed pool.", he: "Fan-out בלי גבול (go חשוף בתוך לולאה על אלפי פריטים): מציף את ה-API server או את ה-database ומקפיץ 429, בדיוק כשמריצים את הכלי באמצע תקלה. צריך errgroup.SetLimit או pool בגודל קבוע." },
    { en: "Closing a channel from the receiver side, or from one of several senders: the next send panics. Ownership rule: the single owner closes, after all senders are done.", he: "לסגור channel מצד ה-receiver, או מאחד מכמה שולחים: השליחה הבאה עושה panic. כלל הבעלות: בעלים יחיד סוגר, אחרי שכל השולחים סיימו." },
    { en: "Trusting a green CI without -race: the race detector only runs when asked, and a racy map write in production is a fatal error that recover can't catch.", he: "לסמוך על CI ירוק בלי -race: ה-race detector רץ רק כשמבקשים, וכתיבה מקבילה ל-map ב-production היא fatal error ש-recover לא תופס." }
  ],
  interview: [
    {
      q: { en: "Why can a Go service run 100k goroutines when a Java service with 100k platform threads would fall over?", he: "למה שירות Go יכול להריץ 100k goroutine-ים, כששירות Java עם 100k platform threads היה קורס?" },
      a: { en: "Goroutines are user-space tasks scheduled by the Go runtime onto GOMAXPROCS Ps and a small pool of OS threads. They start at ~2 KiB of growable stack, switch without a syscall, and when they wait on the network they're parked on the netpoller (epoll) and hold no thread at all. Only blocking syscalls and cgo pin a thread, and sysmon then hands the P to another M. 100k OS threads each need a kernel task and a reserved stack, every switch goes through the kernel, and you hit pids.max or Go's own 10,000-thread limit long before. Java's virtual threads apply the same idea on the JVM.", he: "Goroutine-ים הם משימות ב-user space שה-runtime של Go מתזמן על GOMAXPROCS P-ים ומאגר קטן של threads של מערכת ההפעלה. הם מתחילים ב-~2 KiB של stack שגדל, מתחלפים בלי syscall, וכשהם מחכים לרשת הם מוחנים ב-netpoller (epoll) ולא מחזיקים thread בכלל. רק syscalls חוסמים ו-cgo נועלים thread, ואז sysmon מעביר את ה-P ל-M אחר. 100k threads של מערכת ההפעלה צריכים כל אחד task ב-kernel ו-stack שמור, כל מעבר עובר דרך ה-kernel, ונתקעים ב-pids.max או בגבול של Go עצמו (10,000 threads) הרבה לפני כן. ה-virtual threads של Java מיישמים את אותו רעיון ב-JVM." }
    },
    {
      q: { en: "Your controller's memory grows 50 MB a day and go_goroutines climbs from 300 to 40,000. How do you find and fix it?", he: "הזיכרון של ה-controller שלך גדל ב-50 MB ביום ו-go_goroutines עולה מ-300 ל-40,000. איך מוצאים ומתקנים?" },
      a: { en: "It's a goroutine leak, not a heap leak. Pull /debug/pprof/goroutine?debug=1 (or debug=2 for wait reasons and durations) and find the stack with the huge count, typically 'chan send' or 'chan receive' in a helper that started a goroutine per request or per watch event. Usual causes: a result channel without a buffer after a timeout, a goroutine waiting on a channel nobody closes, or a missing ctx.Done() case. Fix the ownership (buffer of 1, select on ctx.Done(), close by the owner), add goleak.VerifyTestMain to the package tests, and alert on go_goroutines growing over 24h.", he: "זה goroutine leak, לא leak ב-heap. מושכים את /debug/pprof/goroutine?debug=1 (או debug=2 בשביל סיבות המתנה ומשכים) ומחפשים את ה-stack עם המונה העצום. בדרך כלל זה chan send או chan receive בתוך helper שמפעיל goroutine לכל בקשה או לכל watch event. הסיבות הרגילות: channel תוצאה בלי buffer אחרי timeout, goroutine שמחכה ל-channel שאף אחד לא סוגר, או case חסר של ctx.Done(). מתקנים את הבעלות (buffer של 1, select על ctx.Done(), סגירה על ידי הבעלים), מוסיפים goleak.VerifyTestMain לטסטים של ה-package, ושמים alert על עלייה של go_goroutines לאורך 24 שעות." }
    },
    {
      q: { en: "Implement 'run a check against 500 clusters, at most 20 at a time, stop everything on the first fatal error'. What do you use and why?", he: "תממש: להריץ בדיקה מול 500 clusters, לכל היותר 20 במקביל, ולעצור הכל בשגיאה קטלנית הראשונה. במה תשתמש ולמה?" },
      a: { en: "errgroup.WithContext plus g.SetLimit(20). The derived context is cancelled on the first returned error, so in-flight calls that pass ctx to client-go or HTTP abort; g.Go blocks at 20 in flight, giving backpressure without a hand-written semaphore; g.Wait returns the first error. If some errors are non-fatal, record them under a mutex and return nil from that goroutine, then errors.Join the collected ones at the end. Bound the per-cluster call with context.WithTimeout so one hung cluster can't hold a slot forever.", he: "errgroup.WithContext יחד עם g.SetLimit(20). ה-context הנגזר מבוטל בשגיאה הראשונה שחוזרת, כך שקריאות באוויר שמעבירות ctx ל-client-go או ל-HTTP נעצרות. g.Go נחסם כשיש 20 באוויר, וזה backpressure בלי semaphore שכתבת ביד. g.Wait מחזיר את השגיאה הראשונה. אם חלק מהשגיאות לא קטלניות, רושמים אותן מאחורי mutex ומחזירים nil מאותו goroutine, ובסוף מחברים אותן עם errors.Join. בנוסף, מגבילים כל קריאה ל-cluster עם context.WithTimeout כדי ש-cluster אחד תקוע לא יחזיק slot לנצח." }
    }
  ],
  quiz: [
    {
      q: { en: "What happens when you receive from a closed channel?", he: "מה קורה כשמקבלים מ-channel סגור?" },
      options: [
        { en: "It panics", he: "זה עושה panic" },
        { en: "It blocks forever", he: "זה חוסם לנצח" },
        { en: "It returns immediately with the zero value and ok == false (after any buffered values are drained)", he: "זה חוזר מיד עם zero value ו-ok == false (אחרי שהערכים ב-buffer נקראו)" },
        { en: "It returns the last value that was sent", he: "זה מחזיר את הערך האחרון שנשלח" }
      ],
      answer: 2,
      explain: { en: "Receiving from a closed channel never blocks: buffered values come out first, then the zero value with ok == false. That's why 'for v := range ch' ends cleanly. Sending on or closing a closed channel is what panics.", he: "קבלה מ-channel סגור אף פעם לא חוסמת: קודם יוצאים הערכים שב-buffer, ואחר כך zero value עם ok == false. לכן 'for v := range ch' מסתיים בצורה נקייה. שליחה ל-channel סגור, או סגירה שלו שוב, הן מה שעושה panic." }
    },
    {
      q: { en: "Inside a select loop, you set a channel variable to nil after it closes. Why?", he: "בתוך לולאת select, מציבים nil במשתנה של channel אחרי שהוא נסגר. למה?" },
      options: [
        { en: "A case on a nil channel is never ready, so that case is disabled and the loop doesn't spin on the closed channel", he: "Case על nil channel אף פעם לא מוכן, אז ה-case מכובה והלולאה לא מסתובבת על ה-channel הסגור" },
        { en: "It frees the channel's memory immediately", he: "זה משחרר מיד את הזיכרון של ה-channel" },
        { en: "It reopens the channel", he: "זה פותח מחדש את ה-channel" },
        { en: "It makes select panic, which ends the loop", he: "זה גורם ל-select לעשות panic, וזה מסיים את הלולאה" }
      ],
      answer: 0,
      explain: { en: "A closed channel is always ready (it returns zero values), so leaving it in the select makes a busy loop. A nil channel blocks forever, which inside a select simply disables the case.", he: "Channel סגור תמיד מוכן (הוא מחזיר zero values), אז אם משאירים אותו ב-select מקבלים busy loop. nil channel חוסם לנצח, ובתוך select זה פשוט מכבה את ה-case." }
    },
    {
      q: { en: "A goroutine reading from a TCP socket is waiting for data. What is its OS thread doing?", he: "Goroutine שקורא מ-socket של TCP מחכה לנתונים. מה ה-thread של מערכת ההפעלה שלו עושה?" },
      options: [
        { en: "Blocked in read() until data arrives", he: "חסום ב-read() עד שמגיעים נתונים" },
        { en: "Spinning in a busy loop polling the socket", he: "מסתובב ב-busy loop ובודק את ה-socket" },
        { en: "Terminated; a new thread is created when data arrives", he: "הסתיים; thread חדש נוצר כשמגיעים נתונים" },
        { en: "Running other goroutines: the waiting goroutine is parked on the netpoller (epoll) and woken when the fd is ready", he: "מריץ goroutine-ים אחרים: ה-goroutine שמחכה מוחנה ב-netpoller (epoll) ומתעורר כשה-fd מוכן" }
      ],
      answer: 3,
      explain: { en: "Go sockets are non-blocking under the hood. The runtime registers the fd with epoll/kqueue/IOCP, parks the goroutine and reuses the thread. Blocking file syscalls and cgo are different: they do hold the thread.", he: "מתחת למכסה ה-sockets ב-Go הם non-blocking. ה-runtime רושם את ה-fd ב-epoll, kqueue או IOCP, מחנה את ה-goroutine ומשתמש ב-thread לעבודה אחרת. Syscalls חוסמים של קבצים ו-cgo שונים: הם כן מחזיקים את ה-thread." }
    },
    {
      q: { en: "A module's go.mod says 'go 1.21' and it's built with Go 1.26. A loop starts 'go func() { use(c) }()' for each element c. What happens?", he: "ב-go.mod של module כתוב 'go 1.21' והוא נבנה עם Go 1.26. לולאה מפעילה 'go func() { use(c) }()' לכל איבר c. מה קורה?" },
      options: [
        { en: "Each goroutine gets its own c, because the compiler is 1.26", he: "כל goroutine מקבל c משלו, כי הקומפיילר הוא 1.26" },
        { en: "The old shared-variable semantics apply, so goroutines may all see the same (last) c", he: "חלה ההתנהגות הישנה של משתנה משותף, אז ייתכן שכל ה-goroutine-ים יראו את אותו c (האחרון)" },
        { en: "It doesn't compile", he: "זה לא מתקמפל" },
        { en: "It panics at runtime", he: "זה עושה panic בזמן ריצה" }
      ],
      answer: 1,
      explain: { en: "Per-iteration loop variables are gated by the language version in go.mod (1.22+), not the toolchain, so old modules keep their old behaviour. Bump the go directive, or pass c as a parameter.", he: "משתני לולאה לכל איטרציה תלויים בגרסת השפה ב-go.mod (1.22 ומעלה), לא ב-toolchain, ולכן modules ישנים שומרים על ההתנהגות הישנה. צריך להעלות את שורת ה-go, או להעביר את c כפרמטר." }
    }
  ],
  playground: "queue",
  related: ["pr-concurrency-parallelism", "pr-race-deadlock", "pr-async-await", "pr-event-loop", "jvm-dotnet-go-web", "runtime-threads-in-containers", "atomics-optimistic-concurrency", "go-platform-toolbox", "obs-profiling-synthetics"]
});

/* ------------------------------------------------------------------ */
/* go-platform-toolbox: code                                           */
/* ------------------------------------------------------------------ */
const COBRA_CODE = `func main() {
	// Ctrl-C / SIGTERM cancels ctx, which every subcommand passes down.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := newRootCmd().ExecuteContext(ctx); err != nil {
		os.Exit(1) // cobra already printed the error
	}
}

func newRootCmd() *cobra.Command {
	v := viper.New()
	root := &amp;cobra.Command{
		Use:           "fleetctl",
		Short:         "Operate the cluster fleet",
		SilenceUsage:  true, // don't print usage on runtime errors
		PersistentPreRunE: func(cmd *cobra.Command, _ []string) error {
			v.SetConfigName("config")                  // config.yaml / .toml / .json
			v.AddConfigPath("$HOME/.config/fleetctl")
			v.SetEnvPrefix("FLEETCTL")                 // FLEETCTL_PARALLEL=32
			v.SetEnvKeyReplacer(strings.NewReplacer("-", "_"))
			v.AutomaticEnv()
			if err := v.ReadInConfig(); err != nil {
				var nf viper.ConfigFileNotFoundError
				if !errors.As(err, &amp;nf) {
					return err // a broken config file is an error; a missing one isn't
				}
			}
			return v.BindPFlags(cmd.Flags())
		},
	}
	root.PersistentFlags().String("kube-context", "", "kubeconfig context to use")
	root.PersistentFlags().Int("parallel", 8, "clusters to process in parallel")
	root.AddCommand(newUpgradeCmd(v))
	return root
}`;

const CLIENT_CODE = `// Out of cluster: kubeconfig (honours KUBECONFIG and --kube-context). In cluster: rest.InClusterConfig().
rules := clientcmd.NewDefaultClientConfigLoadingRules()
cfg, err := clientcmd.NewNonInteractiveDeferredLoadingClientConfig(rules,
	&amp;clientcmd.ConfigOverrides{CurrentContext: v.GetString("kube-context")}).ClientConfig()
if err != nil {
	return err
}
cfg.QPS, cfg.Burst = 50, 100 // client-go defaults are QPS 5, Burst 10
cfg.UserAgent = "fleetctl/" + version

// Typed clientset: compile-time types for built-in resources
cs := kubernetes.NewForConfigOrDie(cfg)
deps, err := cs.AppsV1().Deployments("shop").List(ctx, metav1.ListOptions{LabelSelector: "tier=api"})

// Dynamic client: any resource by GVR, including CRDs you have no Go types for
dyn := dynamic.NewForConfigOrDie(cfg)
gvr := schema.GroupVersionResource{Group: "cert-manager.io", Version: "v1", Resource: "certificates"}
certs, err := dyn.Resource(gvr).Namespace("shop").List(ctx, metav1.ListOptions{})
for _, c := range certs.Items { // c is unstructured.Unstructured
	ready, _, _ := unstructured.NestedSlice(c.Object, "status", "conditions")
	_ = ready
}`;

const INFORMER_CODE = `factory := informers.NewSharedInformerFactoryWithOptions(cs, 10*time.Minute,
	informers.WithNamespace("shop"))
podInf := factory.Core().V1().Pods()

queue := workqueue.NewTypedRateLimitingQueue(
	workqueue.DefaultTypedControllerRateLimiter[string]())
enqueue := func(obj any) {
	// handles DeletedFinalStateUnknown tombstones from missed deletes
	if key, err := cache.DeletionHandlingMetaNamespaceKeyFunc(obj); err == nil {
		queue.Add(key) // a key ("shop/api-7d9f"), not the object
	}
}
if _, err := podInf.Informer().AddEventHandler(cache.ResourceEventHandlerFuncs{
	AddFunc:    enqueue,
	UpdateFunc: func(_, newObj any) { enqueue(newObj) },
	DeleteFunc: enqueue,
}); err != nil {
	return err
}

factory.Start(ctx.Done()) // one LIST, then one long-lived WATCH per resource type
if !cache.WaitForCacheSync(ctx.Done(), podInf.Informer().HasSynced) {
	return errors.New("cache never synced")
}

// Reads come from the local cache: zero API calls.
lister := podInf.Lister()
pods, err := lister.Pods("shop").List(labels.SelectorFromSet(labels.Set{"app": "api"}))
// Objects are SHARED with the cache: pod.DeepCopy() before you modify anything.`;

const QUEUE_CODE = `func (c *Controller) runWorker(ctx context.Context) {
	for c.processNext(ctx) {
	}
}

func (c *Controller) processNext(ctx context.Context) bool {
	key, shutdown := c.queue.Get() // blocks; a key is never handed to two workers at once
	if shutdown {
		return false
	}
	defer c.queue.Done(key)

	if err := c.sync(ctx, key); err != nil {
		c.queue.AddRateLimited(key) // per-key exponential backoff: 5ms, 10ms, ... up to 1000s
		return true
	}
	c.queue.Forget(key) // success: reset this key's backoff
	return true
}

// start N workers; each exits when the queue shuts down
for range workers {
	go wait.UntilWithContext(ctx, c.runWorker, time.Second)
}
&lt;-ctx.Done()
c.queue.ShutDown()`;

const RECONCILE_CODE = `const cleanupFinalizer = "ops.example.com/remote-snapshots"

type BackupReconciler struct {
	client.Client
	Scheme *runtime.Scheme
}

// +kubebuilder:rbac:groups=ops.example.com,resources=databasebackups;databasebackups/status;databasebackups/finalizers,verbs=get;list;watch;update;patch
// +kubebuilder:rbac:groups=batch,resources=cronjobs,verbs=get;list;watch;create;update;patch;delete

func (r *BackupReconciler) Reconcile(ctx context.Context, req ctrl.Request) (ctrl.Result, error) {
	log := logf.FromContext(ctx) // already carries the object's name and namespace

	var b opsv1.DatabaseBackup
	if err := r.Get(ctx, req.NamespacedName, &amp;b); err != nil {
		return ctrl.Result{}, client.IgnoreNotFound(err) // deleted: nothing to do
	}

	// 1) Deletion: clean up what Kubernetes can't see, then release the object.
	if !b.DeletionTimestamp.IsZero() {
		if controllerutil.ContainsFinalizer(&amp;b, cleanupFinalizer) {
			if err := r.deleteRemoteSnapshots(ctx, &amp;b); err != nil {
				return ctrl.Result{}, err // returned error = requeue with backoff
			}
			controllerutil.RemoveFinalizer(&amp;b, cleanupFinalizer)
			return ctrl.Result{}, r.Update(ctx, &amp;b)
		}
		return ctrl.Result{}, nil
	}
	if controllerutil.AddFinalizer(&amp;b, cleanupFinalizer) { // true only if it was missing
		if err := r.Update(ctx, &amp;b); err != nil {
			return ctrl.Result{}, err
		}
	}

	// 2) Desired state, idempotently: same input, same CronJob, however often this runs.
	cj := &amp;batchv1.CronJob{ObjectMeta: metav1.ObjectMeta{Name: b.Name + "-backup", Namespace: b.Namespace}}
	op, err := controllerutil.CreateOrUpdate(ctx, r.Client, cj, func() error {
		cj.Spec.Schedule = b.Spec.Schedule
		cj.Spec.ConcurrencyPolicy = batchv1.ForbidConcurrent
		cj.Spec.JobTemplate.Spec.Template.Spec = backupPodSpec(&amp;b)
		// owner reference: GC deletes the CronJob with the backup, and Owns() below
		// maps CronJob events back to this object
		return controllerutil.SetControllerReference(&amp;b, cj, r.Scheme)
	})
	if err != nil {
		return ctrl.Result{}, err
	}
	log.V(1).Info("cronjob reconciled", "operation", op)

	// 3) Report through the status subresource (spec and status are separate writes).
	b.Status.ObservedGeneration = b.Generation
	meta.SetStatusCondition(&amp;b.Status.Conditions, metav1.Condition{
		Type: "Ready", Status: metav1.ConditionTrue, Reason: "CronJobReconciled",
		ObservedGeneration: b.Generation,
	})
	if err := r.Status().Update(ctx, &amp;b); err != nil {
		return ctrl.Result{}, err // a 409 Conflict here just means "retry with fresh data"
	}

	// 4) Nothing in the cluster changes when old remote snapshots expire, so poll that part.
	return ctrl.Result{RequeueAfter: 30 * time.Minute}, nil
}

func (r *BackupReconciler) SetupWithManager(mgr ctrl.Manager) error {
	return ctrl.NewControllerManagedBy(mgr).
		For(&amp;opsv1.DatabaseBackup{}).
		Owns(&amp;batchv1.CronJob{}).
		WithOptions(controller.Options{MaxConcurrentReconciles: 4}). // default is 1
		Complete(r)
}`;

const MANAGER_CODE = `mgr, err := ctrl.NewManager(ctrl.GetConfigOrDie(), ctrl.Options{
	Scheme:                  scheme,
	Metrics:                 metricsserver.Options{BindAddress: ":8443", SecureServing: true},
	HealthProbeBindAddress:  ":8081",
	PprofBindAddress:        "127.0.0.1:6060",
	LeaderElection:          true,
	LeaderElectionID:        "backup-operator.ops.example.com", // name of the Lease object
	LeaderElectionReleaseOnCancel: true, // hand over fast on rollout instead of waiting out the lease
})`;

const TEST_CODE = `// Unit level: controller-runtime fake client (an in-memory object tracker)
func TestReconcileCreatesCronJob(t *testing.T) {
	s := runtime.NewScheme()
	_ = clientgoscheme.AddToScheme(s)
	_ = opsv1.AddToScheme(s)
	b := &amp;opsv1.DatabaseBackup{
		ObjectMeta: metav1.ObjectMeta{Name: "pg", Namespace: "db"},
		Spec:       opsv1.DatabaseBackupSpec{Schedule: "0 3 * * *"},
	}
	c := fake.NewClientBuilder().WithScheme(s).WithObjects(b).
		WithStatusSubresource(&amp;opsv1.DatabaseBackup{}).Build()
	r := &amp;BackupReconciler{Client: c, Scheme: s}

	req := ctrl.Request{NamespacedName: types.NamespacedName{Namespace: "db", Name: "pg"}}
	for range 2 { // reconcile twice: the second run must be a no-op (idempotency)
		if _, err := r.Reconcile(t.Context(), req); err != nil {
			t.Fatal(err)
		}
	}
	var cj batchv1.CronJob
	if err := c.Get(t.Context(), types.NamespacedName{Namespace: "db", Name: "pg-backup"}, &amp;cj); err != nil {
		t.Fatal(err)
	}
}

// Integration level: envtest starts a real etcd + kube-apiserver (no kubelet, no controllers)
testEnv := &amp;envtest.Environment{
	CRDDirectoryPaths:     []string{filepath.Join("..", "..", "config", "crd", "bases")},
	ErrorIfCRDPathMissing: true,
}
cfg, err := testEnv.Start()
defer testEnv.Stop()`;

const SHIP_CODE = `# Static, reproducible, small: no libc dependency, no local paths in the binary
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath \\
  -ldflags="-s -w -X main.version=v1.8.2" -o bin/manager ./cmd/manager

# Dockerfile: build stage + distroless runtime (no shell, no package manager, uid 65532)
FROM golang:1.26 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/manager ./cmd/manager

FROM gcr.io/distroless/static-debian13:nonroot
COPY --from=build /out/manager /manager
USER 65532:65532
ENTRYPOINT ["/manager"]

# Or skip the Dockerfile: ko builds and pushes a multi-arch image (with an SBOM), no Docker daemon
KO_DOCKER_REPO=ghcr.io/example ko build --bare --platform=linux/amd64,linux/arm64 ./cmd/manager

# CLIs: goreleaser cross-compiles, archives, checksums, signs and publishes from a git tag
goreleaser release --snapshot --clean   # dry run locally
goreleaser release --clean              # in CI on tag v1.8.2`;

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "go-platform-toolbox",
  track: "architecture",
  order: 71,
  icon: "🧰",
  level: 3,
  minutes: 20,
  title: { en: "The Go Platform Toolbox: CLIs, client-go and Controllers", he: "ארגז הכלים של Go לפלטפורמה: CLIs, client-go ו-controllers" },
  tldr: {
    en: "Platform Go is three shapes of program: a CLI (cobra + viper, with clear config precedence and a cancellable context), a client of the Kubernetes API (client-go: clientsets, dynamic client, and informers + listers + workqueues so you watch instead of poll), and a controller (controller-runtime: an idempotent Reconcile that returns Result{RequeueAfter}, writes status, uses finalizers and owner references, and runs with leader election). Test with fake clients and envtest, ship as a static binary in distroless or with ko and goreleaser.",
    he: "Go של פלטפורמה מגיע בשלוש צורות: CLI (cobra ו-viper, עם סדר עדיפויות ברור לקונפיגורציה ו-context שאפשר לבטל), client של ה-API של Kubernetes (ב-client-go יש clientsets, dynamic client, ו-informers עם listers ו-workqueues כדי לעשות watch במקום polling), ו-controller (ב-controller-runtime זה Reconcile אידמפוטנטי שמחזיר Result{RequeueAfter}, כותב status, משתמש ב-finalizers וב-owner references, ורץ עם leader election). בודקים עם fake clients ו-envtest, ושולחים לייצור כבינארי סטטי ב-distroless או עם ko ו-goreleaser."
  },
  intro: {
    en: `<p>You wrote a small tool, <code>fleetctl</code>, that upgrades clusters one after the other. It worked, so people started to use it. Now one user asks for a config file, another complains that the tool crawls, and the owners of the API server ask why it lists every pod every 10 seconds. Then your manager asks the last question: "Can't it just run by itself?"</p>
<p>That is the usual path of a platform tool in Go: first a CLI, then a proper client of the Kubernetes API, and in the end a controller that runs in the cluster. This lesson walks the path in that order. By the end you'll be able to read the code of a controller, say what each part is for, and test and ship one of your own.</p>`,
    he: `<p>כתבת כלי קטן, <code>fleetctl</code>, שמשדרג clusters אחד אחרי השני. הוא עבד, אז אנשים התחילו להשתמש בו. עכשיו משתמש אחד מבקש קובץ config, אחר מתלונן שהכלי זוחל, ומי שאחראי על ה-API server שואל למה הוא עושה list לכל ה-Pods כל 10 שניות. ואז המנהל שלך שואל את השאלה האחרונה: "הוא לא יכול פשוט לרוץ לבד?"</p>
<p>זה המסלול הרגיל של כלי פלטפורמה ב-Go: קודם CLI, אחר כך client מסודר של ה-API של Kubernetes, ובסוף controller שרץ בתוך ה-cluster. השיעור הולך במסלול הזה, לפי הסדר. בסוף תוכל לקרוא קוד של controller, להסביר בשביל מה כל חלק בו, ולבדוק ולשחרר אחד משלך.</p>`
  },
  analogy: {
    en: "Polling the API server is phoning the warehouse every ten seconds to ask what's on every shelf. An informer is a subscription: you get the full inventory once, then a message for every change, and you keep your own copy of the shelves. The workqueue is the to-do board where each shelf appears once no matter how many messages mentioned it, and a reconciler is the clerk who looks at the shelf as it is now, not at the message, and fixes whatever differs from the order sheet.",
    he: "Polling ל-API server זה להתקשר למחסן כל עשר שניות ולשאול מה יש על כל מדף. Informer זה מנוי: מקבלים את כל המלאי פעם אחת, אחר כך הודעה על כל שינוי, ומחזיקים עותק משלך של המדפים. ה-workqueue הוא לוח המשימות, שבו כל מדף מופיע פעם אחת לא משנה כמה הודעות הזכירו אותו. וה-reconciler הוא המחסנאי שמסתכל על המדף כמו שהוא עכשיו, לא על ההודעה, ומתקן כל מה ששונה מדף ההזמנה."
  },
  sections: [
    {
      h: { en: "Step one, a CLI: flags, environment, config file, and who wins", he: "שלב ראשון, CLI: דגלים, משתני סביבה, קובץ config, ומי מנצח" },
      body: {
        en: `<p>Two libraries do most of the work. <strong>cobra</strong> gives you subcommands (<code>fleetctl upgrade --parallel 16</code>), help, shell completion and POSIX flags through <strong>pflag</strong>. <strong>viper</strong> merges flags, environment variables and config files into one view. For a small tool, pflag alone with <code>os.Getenv</code> is enough. Add viper when users need config files and profiles, as ours do.</p>
<p>In the code, look at two things: the <code>ctx</code> created in <code>main</code>, and the order in which viper is told about its sources:</p>
<pre>${COBRA_CODE}</pre>
<p>The same setting can now come from four places, so users need to know who wins. This is the order they expect from kubectl, terraform and most CLIs, highest first:</p>
<ol>
<li>a flag the user explicitly set on the command line</li>
<li>an environment variable (<code>FLEETCTL_PARALLEL=32</code>)</li>
<li>the config file (<code>~/.config/fleetctl/config.yaml</code>)</li>
<li>the flag's default value</li>
</ol>
<p>Viper does exactly this once the flags are bound. A bound flag overrides the others only when it was <em>changed</em>; otherwise its default sits at the bottom. There is one way to break it: read values with <code>v.GetInt("parallel")</code> and not from the flag variable, or the environment and the file are silently ignored.</p>
<blockquote>⚠️ Production tip: connect <code>signal.NotifyContext</code> to <code>ExecuteContext</code>, and use <code>cmd.Context()</code> in every subcommand. Ctrl-C in the middle of a fleet-wide operation should cancel the API calls in flight and print what finished, not kill the process mid-write. Print data to stdout and logs to stderr, so that <code>fleetctl get ... | jq</code> works.</blockquote>
<p>The first user is happy. The second one said that the tool crawls, and for that we need to look at how it talks to Kubernetes.</p>`,
        he: `<p>שתי ספריות עושות את רוב העבודה. <strong>cobra</strong> נותנת subcommands (<code>fleetctl upgrade --parallel 16</code>), help, השלמה אוטומטית ב-shell ו-flags בסגנון POSIX דרך <strong>pflag</strong>. <strong>viper</strong> ממזגת flags, משתני סביבה וקבצי config לתצוגה אחת. לכלי קטן מספיקים pflag לבד ו-<code>os.Getenv</code>. את viper מוסיפים כשמשתמשים צריכים קבצי config ופרופילים, כמו אצלנו.</p>
<p>בקוד, הסתכל על שני דברים: ה-<code>ctx</code> שנוצר ב-<code>main</code>, והסדר שבו מספרים ל-viper על המקורות שלו:</p>
<pre>${COBRA_CODE}</pre>
<p>אותה הגדרה יכולה עכשיו להגיע מארבעה מקומות, ולכן המשתמשים צריכים לדעת מי מנצח. זה הסדר שהם רגילים אליו מ-kubectl, מ-terraform ומרוב ה-CLIs, מהחזק לחלש:</p>
<ol>
<li>flag שהמשתמש הגדיר במפורש בשורת הפקודה</li>
<li>משתנה סביבה (<code>FLEETCTL_PARALLEL=32</code>)</li>
<li>קובץ ה-config (<code>~/.config/fleetctl/config.yaml</code>)</li>
<li>ערך ברירת המחדל של ה-flag</li>
</ol>
<p>זה בדיוק מה ש-viper עושה אחרי שקושרים את ה-flags. Flag קשור גובר על השאר רק אם המשתמש <em>שינה</em> אותו, אחרת ברירת המחדל שלו יושבת בתחתית. יש דרך אחת לשבור את זה: קוראים ערכים עם <code>v.GetInt("parallel")</code> ולא מהמשתנה של ה-flag, אחרת הכלי מתעלם בשקט ממשתני הסביבה ומהקובץ.</p>
<blockquote>⚠️ Production tip: חבר את <code>signal.NotifyContext</code> ל-<code>ExecuteContext</code>, והשתמש ב-<code>cmd.Context()</code> בכל subcommand. לחיצה על Ctrl-C באמצע פעולה על כל ה-fleet צריכה לבטל את הקריאות ל-API שבאוויר ולהדפיס מה הסתיים, לא להרוג את התהליך באמצע כתיבה. נתונים הולכים ל-stdout ולוגים ל-stderr, כדי ש-<code>fleetctl get ... | jq</code> יעבוד.</blockquote>
<p>המשתמש הראשון מרוצה. השני אמר שהכלי זוחל, ובשביל זה צריך להסתכל איך הוא מדבר עם Kubernetes.</p>`
      }
    },
    {
      h: { en: "client-go: talking to the API server without polling it", he: "client-go: לדבר עם ה-API server בלי לעשות polling" },
      body: {
        en: `<p><strong>client-go</strong> is the official Go client, the same library that kubectl uses. The sample builds a config and then creates two kinds of client from it. Notice the line that sets <code>QPS</code>, because it is the answer to our slow tool:</p>
<pre>${CLIENT_CODE}</pre>
<p>By default the client limits itself to 5 requests per second, with a burst of 10. That's far too little for a fleet tool. When you see the log line <code>Waited for 1.2s due to client-side throttling, not priority and fairness</code>, your own client is the bottleneck, not the server.</p>
<p>The <strong>typed clientset</strong> fits built-in resources and your own CRDs with generated types: the compiler checks the fields for you. The <strong>dynamic client</strong> (or the <code>unstructured</code> support in controller-runtime) fits tools that must handle any CRD, at the price of digging values out of maps.</p>
<p>Now to the complaint about load. A loop that LISTs 20,000 pods every 10 seconds makes the API server serialize megabytes on every call. In clusters older than Kubernetes 1.31, a LIST without a resourceVersion also reads all the way through to etcd. Multiply that by every tool and dashboard, and API Priority and Fairness starts to reject requests (429) for the whole cluster.</p>
<p>The alternative is an <strong>informer</strong>. It lists once, then opens a WATCH from the resourceVersion it got, and keeps a local, indexed copy that events update. In the code, look for what the handlers do (very little) and where the reads come from:</p>
<pre>${INFORMER_CODE}</pre>
<p>The last lines are the reward: reading pods costs zero API calls. Inside the informer, a <em>reflector</em> lists and watches, the changes pass through a queue called <em>DeltaFIFO</em>, and the <em>indexer</em> is the cache that listers read. If the watch breaks because the resourceVersion is too old (<code>410 Gone</code>), the reflector lists again by itself.</p>
<p>Three details explain the rest of the code:</p>
<ul>
<li><strong>The factory is shared.</strong> Ten controllers in one binary that ask for pods share <em>one</em> watch and one cache.</li>
<li><strong>The resync period</strong> (10 minutes here) delivers every cached object to the update handler again, from memory. There is no API call; it's a safety net for side effects that were missed.</li>
<li><strong>The cache costs memory</strong>, because you keep everything you watch. Narrow it with namespaces, label or field selectors, or metadata-only informers when you only need names and labels.</li>
</ul>
<p>The handlers only call <code>queue.Add</code>. Why don't they do the work right there?</p>`,
        he: `<p><strong>client-go</strong> הוא ה-client הרשמי ב-Go, אותה ספרייה ש-kubectl משתמש בה. הדוגמה בונה config, ואז יוצרת ממנו שני סוגים של client. שים לב לשורה שקובעת את <code>QPS</code>, כי היא התשובה לכלי האיטי שלנו:</p>
<pre>${CLIENT_CODE}</pre>
<p>כברירת מחדל ה-client מגביל את עצמו ל-5 בקשות בשנייה, עם burst של 10. לכלי שעובד על fleet זה מעט מדי. כשרואים בלוג <code>Waited for 1.2s due to client-side throttling, not priority and fairness</code>, צוואר הבקבוק הוא ה-client שלך, לא השרת.</p>
<p>ה-<strong>typed clientset</strong> מתאים ל-resources מובנים ול-CRDs שלך עם types שנוצרו בקוד: הקומפיילר בודק בשבילך את השדות. ה-<strong>dynamic client</strong> (או התמיכה ב-<code>unstructured</code> של controller-runtime) מתאים לכלים שצריכים לטפל בכל CRD, והמחיר הוא לחפור ערכים מתוך maps.</p>
<p>עכשיו לתלונה על העומס. לולאה שעושה LIST ל-20,000 Pods כל 10 שניות גורמת ל-API server לעשות serialization של מגה-בייטים בכל קריאה. ב-clusters ישנים יותר מ-Kubernetes 1.31, קריאת LIST בלי resourceVersion גם מגיעה עד ל-etcd. תכפיל בכל כלי ובכל dashboard, ו-API Priority and Fairness מתחיל לדחות בקשות (429) לכל ה-cluster.</p>
<p>החלופה היא <strong>informer</strong>. הוא עושה list פעם אחת, פותח WATCH מה-resourceVersion שקיבל, ומחזיק עותק מקומי עם אינדקסים שמתעדכן מ-events. בקוד, חפש מה ה-handlers עושים (מעט מאוד) ומאיפה מגיעות הקריאות:</p>
<pre>${INFORMER_CODE}</pre>
<p>השורות האחרונות הן הרווח: קריאה של Pods עולה אפס קריאות ל-API. בתוך ה-informer, רכיב בשם <em>reflector</em> עושה list ו-watch, השינויים עוברים בתור בשם <em>DeltaFIFO</em>, וה-<em>indexer</em> הוא ה-cache שה-listers קוראים ממנו. אם ה-watch נשבר כי ה-resourceVersion ישן מדי (<code>410 Gone</code>), ה-reflector עושה list מחדש לבד.</p>
<p>שלושה פרטים מסבירים את שאר הקוד:</p>
<ul>
<li><strong>ה-factory משותף.</strong> עשרה controllers באותו בינארי שמבקשים Pods חולקים watch <em>אחד</em> ו-cache אחד.</li>
<li><strong>ה-resync period</strong> (כאן 10 דקות) שולח שוב כל אובייקט מה-cache אל ה-update handler, מהזיכרון. אין קריאה ל-API. זו רשת ביטחון ל-side effects שהתפספסו.</li>
<li><strong>ה-cache עולה זיכרון</strong>, כי כל מה שעושים לו watch נשמר. צמצם עם namespaces, עם label או field selectors, או עם informers של metadata בלבד כשצריך רק שמות ו-labels.</li>
</ul>
<p>ה-handlers רק קוראים ל-<code>queue.Add</code>. למה הם לא עושים את העבודה במקום?</p>`
      }
    },
    {
      h: { en: "Workqueues: put the key in the queue, not the event", he: "Workqueues: לתור נכנס המפתח, לא ה-event" },
      body: {
        en: `<p>Because handlers run on the informer's own goroutine, and a slow one stalls every other event. So a handler only pushes a <strong>key</strong> (<code>namespace/name</code>) into a <strong>workqueue</strong>, and separate workers pull keys and do the work. This is the whole worker loop. Follow what happens to a key when <code>sync</code> fails and when it succeeds:</p>
<pre>${QUEUE_CODE}</pre>
<p>Why a key and not the event? If an object changes 50 times while it waits, its key is in the queue once. You process the latest state and not every step on the way. This design is called <strong>level-triggered</strong>: the key says "look at this", and the cache says what is true now.</p>
<p>The queue also never gives the same key to two workers. A key that is added again while a worker holds it waits aside, and returns to the queue after <code>Done</code>. You don't need a lock per object.</p>
<p>Failures come back with a growing delay. The default controller rate limiter takes the longer of two: an exponential backoff per item (5ms, doubling up to 1000s) and an overall token bucket (10 qps, burst 100). <code>Forget</code> resets the backoff of the item after a success. If you leave it out, a key that failed once waits longer and longer after every new failure, forever.</p>
<p>Since client-go v0.31, use the generic <code>Typed*</code> constructors, as in the informer sample. The untyped ones are deprecated.</p>
<blockquote>💡 Real world: if <code>workqueue_depth</code> and <code>workqueue_queue_duration_seconds</code> rise together, the workers can't keep up: raise concurrency or make sync faster. If <code>workqueue_retries_total</code> climbs, a key is failing in a loop: check its error, don't add workers.</blockquote>
<p>Informer, cache, queue, workers, backoff: every controller needs all of them, and nobody wants to write them again each time.</p>`,
        he: `<p>כי handlers רצים על ה-goroutine של ה-informer עצמו, ו-handler איטי עוצר את כל שאר ה-events. לכן ה-handler רק דוחף <strong>מפתח</strong> (<code>namespace/name</code>) ל-<strong>workqueue</strong>, ו-workers נפרדים מושכים מפתחות ועושים את העבודה. זו כל הלולאה של ה-worker. עקוב מה קורה למפתח כש-<code>sync</code> נכשל, ומה קורה כשהוא מצליח:</p>
<pre>${QUEUE_CODE}</pre>
<p>למה מפתח ולא event? אם אובייקט משתנה 50 פעם בזמן שהוא מחכה, המפתח שלו נמצא בתור פעם אחת. מעבדים את המצב האחרון, לא כל צעד בדרך. לתכנון הזה קוראים <strong>level-triggered</strong>: המפתח אומר "תסתכל על זה", וה-cache אומר מה נכון עכשיו.</p>
<p>התור גם אף פעם לא נותן אותו מפתח לשני workers. מפתח שנוסף שוב בזמן ש-worker מחזיק אותו מחכה בצד, וחוזר לתור אחרי <code>Done</code>. לא צריך lock לכל אובייקט.</p>
<p>כשלים חוזרים בהשהיה שהולכת וגדלה. ה-rate limiter הדיפולטי של controllers לוקח את הארוך מבין שניים: backoff אקספוננציאלי לכל פריט (מ-5ms, מוכפל עד 1000 שניות), ו-token bucket כללי (10 qps, burst של 100). <code>Forget</code> מאפס את ה-backoff של הפריט אחרי הצלחה. בלעדיו, מפתח שנכשל פעם אחת מחכה יותר ויותר אחרי כל כשל נוסף, לנצח.</p>
<p>מאז client-go v0.31 משתמשים ב-constructors הגנריים מסוג <code>Typed*</code>, כמו בדוגמה של ה-informer. הישנים, בלי type, מסומנים deprecated.</p>
<blockquote>💡 Real world: כש-<code>workqueue_depth</code> עולה יחד עם <code>workqueue_queue_duration_seconds</code>, ה-workers לא עומדים בקצב: מעלים concurrency או מאיצים את ה-sync. כש-<code>workqueue_retries_total</code> מטפס, מפתח נכשל בלולאה: בודקים את השגיאה שלו, לא מוסיפים workers.</blockquote>
<p>כל controller צריך informer, cache, תור, workers ו-backoff, ואף אחד לא רוצה לכתוב אותם מחדש בכל פעם.</p>`
      }
    },
    {
      h: { en: "controller-runtime: you write only Reconcile", he: "controller-runtime: אתה כותב רק את Reconcile" },
      body: {
        en: `<p><strong>controller-runtime</strong> is the library behind kubebuilder and the Operator SDK, and it wraps everything above: a cached client, shared informers and a workqueue per controller. You implement one function, <code>Reconcile(ctx, req)</code>, which compares what should exist with what exists and fixes the difference. (CRDs and finalizers as concepts are in <a href="#/lesson/k8s-operators-crds">Operators &amp; CRDs</a>.)</p>
<p>This controller turns a <code>DatabaseBackup</code> object into a CronJob. Follow the four numbered comments: clean up on deletion, build the desired state, report status, come back later:</p>
<pre>${RECONCILE_CODE}</pre>
<p>Start with what it <strong>returns</strong>, because that's how you control the queue. An <code>err != nil</code> puts the key back with the rate limiter's backoff. <code>Result{RequeueAfter: d}</code> with a nil error means "come back after <code>d</code>", for external state that the cluster can't tell you about. An empty Result and nil mean you're done, and changes to the watched objects will wake you up.</p>
<p>Next, notice that every step can run twice without harm. Reconcile runs again after crashes, resyncs, leader changes and even your own writes, so it must be <strong>idempotent</strong>. Here that means <code>CreateOrUpdate</code> with a predictable name. Don't create something and remember its ID in memory, and don't add a side effect that isn't safe to repeat.</p>
<p><strong>Status is a separate write.</strong> <code>r.Status().Update</code> writes only <code>.status</code>, and a normal <code>Update</code> ignores it. Set <code>observedGeneration</code>, so users can tell whether the status describes the latest spec.</p>
<p><strong>Owner references</strong> tie the CronJob to its parent. <code>SetControllerReference</code> makes the garbage collector delete it with the parent, and <code>Owns()</code> maps events of the CronJob to the parent's key.</p>
<p>One surprise is left. Reads come <strong>from the cache</strong>, so a <code>Get</code> right after your own write may return the old version. Work with the object you hold. If a write returns 409 Conflict, return the error and reconcile again with fresh data.</p>
<p>The controller runs inside a manager, which owns the cache, the metrics server and the health probes. Look at the three leader election lines:</p>
<pre>${MANAGER_CODE}</pre>
<p><strong>Leader election</strong> uses a Lease object from <code>coordination.k8s.io</code> (defaults: 15s lease, 10s renew deadline, 2s retry). Run 2 replicas: one reconciles, the other waits warm. Without it, both would reconcile the same objects and fight.</p>
<p>That's a lot of behaviour in one function. How do you check it without a real cluster?</p>`,
        he: `<p><strong>controller-runtime</strong> היא הספרייה שמאחורי kubebuilder ו-Operator SDK, והיא עוטפת את כל מה שלמעלה: client עם cache, informers משותפים ו-workqueue לכל controller. אתה מממש פונקציה אחת, <code>Reconcile(ctx, req)</code>, שמשווה בין מה שצריך להיות קיים למה שקיים ומתקנת את ההפרש. (על CRDs ו-finalizers כמושגים יש שיעור נפרד: <a href="#/lesson/k8s-operators-crds">Operators ו-CRDs</a>.)</p>
<p>ה-controller הזה הופך אובייקט מסוג <code>DatabaseBackup</code> ל-CronJob. עקוב אחרי ארבע ההערות הממוספרות: ניקוי במחיקה, בניית המצב הרצוי, דיווח ב-status, וחזרה בהמשך:</p>
<pre>${RECONCILE_CODE}</pre>
<p>התחל ממה שהיא <strong>מחזירה</strong>, כי ככה שולטים בתור. כש-<code>err != nil</code>, המפתח חוזר לתור עם ה-backoff של ה-rate limiter. <code>Result{RequeueAfter: d}</code> עם error ריק אומר "תחזור אחרי <code>d</code>", בשביל state חיצוני שה-cluster לא יכול לספר לך עליו. Result ריק ו-nil אומרים שסיימת, ושינויים באובייקטים שאתה עוקב אחריהם יעירו אותך.</p>
<p>אחר כך, שים לב שכל צעד יכול לרוץ פעמיים בלי נזק. Reconcile רץ שוב אחרי קריסות, resyncs, החלפת leader ואפילו בעקבות הכתיבות של עצמך, ולכן הוא חייב להיות <strong>אידמפוטנטי</strong>. כאן זה אומר <code>CreateOrUpdate</code> עם שם צפוי מראש. לא יוצרים משהו וזוכרים את ה-ID בזיכרון, ולא מוסיפים side effect שלא בטוח לחזור עליו.</p>
<p><strong>ה-status הוא כתיבה נפרדת.</strong> <code>r.Status().Update</code> כותב רק את <code>.status</code>, ו-<code>Update</code> רגיל מתעלם ממנו. הגדר <code>observedGeneration</code>, כדי שמשתמשים יידעו אם ה-status מתאר את ה-spec האחרון.</p>
<p><strong>Owner references</strong> קושרים את ה-CronJob להורה שלו. <code>SetControllerReference</code> גורם ל-garbage collector למחוק אותו יחד עם ההורה, ו-<code>Owns()</code> ממפה events של ה-CronJob למפתח של ההורה.</p>
<p>נשארה הפתעה אחת. הקריאות מגיעות <strong>מה-cache</strong>, ולכן <code>Get</code> מיד אחרי כתיבה שלך עלול להחזיר את הגרסה הישנה. עבוד עם האובייקט שביד שלך. אם כתיבה מחזירה 409 Conflict, החזר את השגיאה ותן ל-reconcile לרוץ שוב עם נתונים טריים.</p>
<p>ה-controller רץ בתוך manager, שמחזיק את ה-cache, את שרת ה-metrics ואת ה-health probes. הסתכל על שלוש השורות של leader election:</p>
<pre>${MANAGER_CODE}</pre>
<p><strong>Leader election</strong> משתמש באובייקט Lease של <code>coordination.k8s.io</code> (ברירות מחדל: lease של 15 שניות, renew deadline של 10, ו-retry כל 2). מריצים 2 replicas: אחד עושה reconcile, השני מחכה חם. בלי זה, שניהם היו עושים reconcile לאותם אובייקטים ונלחמים.</p>
<p>זו הרבה התנהגות בפונקציה אחת. איך בודקים אותה בלי cluster אמיתי?</p>`
      }
    },
    {
      h: { en: "Testing a controller: fake clients and envtest", he: "לבדוק controller: fake clients ו-envtest" },
      body: {
        en: `<p>At two levels. The unit test below runs Reconcile against a client that lives in memory. Notice that it calls it twice, on purpose. The second part starts a real API server for integration tests:</p>
<pre>${TEST_CODE}</pre>
<p>The second call is the idempotency test: if Reconcile created a CronJob without checking, it would fail there. The fake client is fast, but it accepts almost anything. The table shows what each tool can't see, and the last column is the one to remember:</p>
<table>
<tr><th>Tool</th><th>What it is</th><th>Good for</th><th>Blind spot</th></tr>
<tr><td>client-go <code>fake.NewClientset()</code></td><td>In-memory tracker with reactors</td><td>CLI logic, asserting which API actions were made</td><td>No validation, no defaulting, no admission</td></tr>
<tr><td>controller-runtime <code>fake.NewClientBuilder()</code></td><td>In-memory tracker behind the controller-runtime client</td><td>Fast reconciler unit tests, idempotency (reconcile twice)</td><td>No CRD schema validation, no real watch semantics</td></tr>
<tr><td><code>envtest</code></td><td>Real <code>etcd</code> + <code>kube-apiserver</code> binaries, CRDs installed</td><td>Schema/CEL validation, status subresource, conflicts, running the whole manager</td><td>No kubelet (pods never run) and no kube-controller-manager: <strong>no garbage collection</strong>, so owner references don't cascade</td></tr>
<tr><td>kind cluster</td><td>Full cluster in Docker</td><td>End-to-end: webhooks, RBAC, real pods</td><td>Slow, belongs in CI nightly or per PR, not in unit tests</td></tr>
</table>
<p>The garbage collection line surprises many people: a test in envtest that deletes the parent and waits for the CronJob to disappear will wait forever. Check that the owner reference is set, and leave the cascade to a kind cluster.</p>
<p>To run envtest, download its binaries with <code>setup-envtest</code> and point <code>KUBEBUILDER_ASSETS</code> at them (kubebuilder's Makefile does this for you). The manager reconciles asynchronously, so assert by polling, in the style of <code>Eventually</code>. For logic in pure Go that depends on time, <code>testing/synctest</code> (Go 1.25) gives you a fake clock.</p>
<p>The tests pass. Now it has to run in production, where you need to see what it's doing.</p>`,
        he: `<p>בשתי רמות. ה-unit test הבא מריץ את Reconcile מול client שחי בזיכרון. שים לב שהוא קורא לו פעמיים, בכוונה. החלק השני מרים API server אמיתי בשביל טסטי אינטגרציה:</p>
<pre>${TEST_CODE}</pre>
<p>הקריאה השנייה היא בדיקת האידמפוטנטיות: אם Reconcile היה יוצר CronJob בלי לבדוק, הוא היה נכשל שם. ה-fake client מהיר, אבל הוא מקבל כמעט הכל. הטבלה מראה מה כל כלי לא רואה, והעמודה האחרונה היא זו שכדאי לזכור:</p>
<table>
<tr><th>כלי</th><th>מה זה</th><th>טוב בשביל</th><th>נקודה עיוורת</th></tr>
<tr><td><code>fake.NewClientset()</code> של client-go</td><td>Tracker בזיכרון עם reactors</td><td>לוגיקה של CLI, לבדוק אילו actions נשלחו ל-API</td><td>אין validation, אין defaulting, אין admission</td></tr>
<tr><td><code>fake.NewClientBuilder()</code> של controller-runtime</td><td>Tracker בזיכרון מאחורי ה-client של controller-runtime</td><td>טסטים מהירים ל-reconciler, אידמפוטנטיות (reconcile פעמיים)</td><td>אין validation של ה-schema של ה-CRD, אין סמנטיקה אמיתית של watch</td></tr>
<tr><td><code>envtest</code></td><td>בינאריים אמיתיים של <code>etcd</code> ו-<code>kube-apiserver</code>, עם ה-CRDs מותקנים</td><td>Validation של schema ו-CEL, status subresource, conflicts, הרצה של ה-manager כולו</td><td>אין kubelet (Pods לא רצים) ואין kube-controller-manager. כלומר <strong>אין garbage collection</strong>, ו-owner references לא מוחקים בשרשרת</td></tr>
<tr><td>cluster של kind</td><td>Cluster מלא בתוך Docker</td><td>End-to-end: webhooks, RBAC, Pods אמיתיים</td><td>איטי. שייך ל-CI לילי או לכל PR, לא לטסטי יחידה</td></tr>
</table>
<p>השורה על garbage collection מפתיעה הרבה אנשים: טסט ב-envtest שמוחק את ההורה ומחכה שה-CronJob ייעלם יחכה לנצח. בודקים שה-owner reference הוגדר, ומשאירים את המחיקה בשרשרת ל-cluster של kind.</p>
<p>כדי להריץ envtest, מורידים את הבינאריים שלו עם <code>setup-envtest</code> ומפנים אליהם את <code>KUBEBUILDER_ASSETS</code> (ה-Makefile של kubebuilder עושה את זה בשבילך). ה-manager עושה reconcile אסינכרונית, ולכן בודקים עם polling, בסגנון <code>Eventually</code>. ללוגיקה ב-Go טהור שתלויה בזמן, <code>testing/synctest</code> (מגרסה 1.25 של Go) נותן שעון מזויף.</p>
<p>הטסטים עוברים. עכשיו הוא צריך לרוץ ב-production, ושם צריך לראות מה הוא עושה.</p>`
      }
    },
    {
      h: { en: "Seeing it run, and shipping it", he: "לראות אותו רץ, ולשחרר אותו" },
      body: {
        en: `<p>Most of the <strong>metrics</strong> come for free. The manager serves <code>controller_runtime_reconcile_total{result="error|requeue|requeue_after|success"}</code>, <code>controller_runtime_reconcile_errors_total</code>, <code>controller_runtime_reconcile_time_seconds</code> and <code>controller_runtime_active_workers</code>. It also serves the <code>workqueue_*</code> family, <code>rest_client_requests_total</code> by status code, and the Go runtime metrics (<code>go_goroutines</code>, <code>go_memstats_*</code>). Register your own with <code>metrics.Registry.MustRegister</code>. Alert on the error rate and the time in the queue, not on a single failure.</p>
<p><strong>Logs</strong> go through an interface called <code>logr</code>, and <code>logf.FromContext(ctx)</code> already carries the controller, the object and the reconcileID. Behind it you can put zap (<code>ctrl.SetLogger(zap.New())</code>) or the standard library: <code>logr.FromSlogHandler(slog.NewJSONHandler(os.Stderr, nil))</code>. client-go logs through <code>klog/v2</code>, so send that to the same logger with <code>klog.SetLogger</code>, or you'll get two formats. A CLI can simply use <code>log/slog</code>.</p>
<p>For <strong>profiling</strong>, <code>PprofBindAddress</code> gives you heap, CPU and goroutine profiles. Bind it to localhost and reach it with <code>kubectl port-forward</code>. The usual memory story is a big informer cache. Set <code>GOMEMLIMIT</code> to ~90% of the container's memory limit, so the GC works harder before the OOM killer acts.</p>
<p>What's left is shipping. There are three routes here: a Dockerfile, <code>ko</code> without a Dockerfile, and <code>goreleaser</code> for CLIs:</p>
<pre>${SHIP_CODE}</pre>
<p><code>CGO_ENABLED=0</code> gives a <strong>static binary</strong> that runs on <code>scratch</code> or distroless with no glibc mismatch. It also means that DNS goes through the resolver written in pure Go, which is usually what you want in Kubernetes. The <strong>distroless static, nonroot</strong> base is ~2 MB and has no shell for an attacker, so you debug with ephemeral containers through <code>kubectl debug</code>.</p>
<p><strong>ko</strong> is ideal for controllers: multi-arch, reproducible images with an SBOM by default. <strong>goreleaser</strong> is for CLIs that users install. From one git tag it cross-compiles for linux, darwin and windows on amd64 and arm64, and produces archives, checksums, Homebrew, Scoop and krew manifests, container images and cosign signatures.</p>
<p>So <code>fleetctl</code> has grown up: clear precedence for the first user, a sane QPS for the second, a watch in place of the polling loop, and a controller for the manager who asked if it can run by itself. If you remember one sentence, take this one: watch, don't poll; queue keys, not objects; and reconcile the state you see now, not the event that woke you. The concurrency underneath is in <a href="#/lesson/go-concurrency">Go concurrency</a>, and the server side of the load story is in <a href="#/lesson/k8s-etcd-apf">etcd Operations &amp; API Server Protection</a>.</p>`,
        he: `<p>רוב ה-<strong>metrics</strong> מגיעים בחינם. ה-manager חושף את <code>controller_runtime_reconcile_total{result="error|requeue|requeue_after|success"}</code>, את <code>controller_runtime_reconcile_errors_total</code>, את <code>controller_runtime_reconcile_time_seconds</code> ואת <code>controller_runtime_active_workers</code>. הוא חושף גם את כל המשפחה של <code>workqueue_*</code>, את <code>rest_client_requests_total</code> לפי status code, ואת ה-metrics של ה-runtime של Go (<code>go_goroutines</code>, <code>go_memstats_*</code>). את שלך רושמים עם <code>metrics.Registry.MustRegister</code>. שמים alert על שיעור השגיאות ועל הזמן בתור, לא על כישלון בודד.</p>
<p><strong>הלוגים</strong> עוברים דרך interface בשם <code>logr</code>, ו-<code>logf.FromContext(ctx)</code> כבר כולל את ה-controller, את האובייקט ואת ה-reconcileID. מאחוריו אפשר לשים zap (<code>ctrl.SetLogger(zap.New())</code>) או את הספרייה הסטנדרטית: <code>logr.FromSlogHandler(slog.NewJSONHandler(os.Stderr, nil))</code>. client-go כותב דרך <code>klog/v2</code>, אז הפנה גם אותו לאותו logger עם <code>klog.SetLogger</code>, אחרת יהיו לך שני פורמטים. ב-CLI מספיק <code>log/slog</code>.</p>
<p>בשביל <strong>profiling</strong>, השדה <code>PprofBindAddress</code> נותן profiles של heap, CPU ו-goroutines. מאזינים על localhost, ומגיעים אליו עם <code>kubectl port-forward</code>. סיפור הזיכרון הרגיל הוא cache גדול של informers. הגדר <code>GOMEMLIMIT</code> לכ-90% מה-memory limit של הקונטיינר, כדי שה-GC יעבוד קשה יותר לפני שה-OOM killer נכנס לפעולה.</p>
<p>נשאר לשחרר אותו. יש כאן שלוש דרכים: Dockerfile, <code>ko</code> בלי Dockerfile, ו-<code>goreleaser</code> בשביל CLIs:</p>
<pre>${SHIP_CODE}</pre>
<p>עם <code>CGO_ENABLED=0</code> מקבלים <strong>בינארי סטטי</strong>, שרץ על <code>scratch</code> או על distroless בלי בעיות התאמה של glibc. זה גם אומר ש-DNS עובר דרך ה-resolver שכתוב ב-Go טהור, ובדרך כלל זה מה שרוצים ב-Kubernetes. הבסיס <strong>distroless static, nonroot</strong> שוקל ~2 MB ואין בו shell לתוקף, ולכן מדבגים עם ephemeral containers דרך <code>kubectl debug</code>.</p>
<p><strong>ko</strong> אידיאלי ל-controllers: images שהם multi-arch ורפרודוקטיביים, עם SBOM כברירת מחדל. <strong>goreleaser</strong> מתאים ל-CLIs שמשתמשים מתקינים. מ-git tag אחד הוא עושה cross-compile ל-linux, ל-darwin ול-windows על amd64 ו-arm64, ומייצר archives, checksums, manifests של Homebrew, Scoop ו-krew, container images וחתימות cosign.</p>
<p>אז <code>fleetctl</code> התבגר: סדר עדיפויות ברור למשתמש הראשון, QPS הגיוני לשני, watch במקום לולאת ה-polling, ו-controller בשביל המנהל ששאל אם הוא יכול לרוץ לבד. אם תזכור משפט אחד, קח את זה: עושים watch ולא polling, מכניסים לתור מפתחות ולא אובייקטים, ועושים reconcile למצב שרואים עכשיו ולא ל-event שהעיר אותך. ה-concurrency שמתחת לכל זה נמצא בשיעור <a href="#/lesson/go-concurrency">Concurrency ב-Go</a>, והצד של השרת בסיפור העומס נמצא ב-<a href="#/lesson/k8s-etcd-apf">תפעול etcd והגנה על ה-API server</a>.</p>`
      }
    }
  ],
  diagram: `                   kube-apiserver
                  LIST once | WATCH stream
                         v
  Reflector -> DeltaFIFO -> Indexer (local cache) <---- Lister.Get / List (no API call)
                         |
                  event handlers  (only: key := ns/name)
                         v
          Workqueue  [dedup | rate limit | one worker per key]
                         v
     Reconcile(ctx, req): read cache -> diff desired vs actual -> write -> Status().Update
                         |
       err -> AddRateLimited   RequeueAfter -> AddAfter   ok -> Forget`,
  handsOn: [
    { cmd: "kubectl get --raw /metrics | grep -E 'apiserver_request_total.*code=\"429\"' | head", what: { en: "Check whether the API server is rejecting clients (APF 429s): the symptom of tools that poll instead of watch.", he: "לבדוק אם ה-API server דוחה clients (429 של APF). זה הסימפטום של כלים שעושים polling במקום watch." } },
    { cmd: "kubectl get lease -A -o custom-columns=NS:.metadata.namespace,NAME:.metadata.name,HOLDER:.spec.holderIdentity", what: { en: "See which replica holds leader election for every controller in the cluster.", he: "לראות איזה replica מחזיק את ה-leader election של כל controller ב-cluster." } },
    { cmd: "kubectl port-forward -n backup-system deploy/backup-operator 6060 & sleep 2; go tool pprof -top http://localhost:6060/debug/pprof/heap", what: { en: "Reach the controller's pprof endpoint and find what holds memory (usually informer caches).", he: "להגיע ל-endpoint של pprof של ה-controller ולמצוא מה מחזיק זיכרון (בדרך כלל ה-caches של ה-informers)." } },
    { cmd: "export KUBEBUILDER_ASSETS=\"$(setup-envtest use 1.34.x -p path)\" && go test ./internal/controller/... -count=1", what: { en: "Download kube-apiserver and etcd for envtest and run the controller integration tests.", he: "להוריד kube-apiserver ו-etcd בשביל envtest ולהריץ את טסטי האינטגרציה של ה-controller." } },
    { cmd: "KO_DOCKER_REPO=ghcr.io/example ko build --bare --platform=linux/amd64,linux/arm64 ./cmd/manager", what: { en: "Build and push a multi-arch distroless-style image of the controller without a Dockerfile.", he: "לבנות ולדחוף image של ה-controller ל-multi-arch, על בסיס מינימלי, בלי Dockerfile." } }
  ],
  mnemonic: {
    en: "Watch, don't poll. Queue keys, not objects. Reconcile state, not events: idempotent, status last, RequeueAfter only for the outside world.",
    he: "Watch, לא polling. מכניסים לתור מפתחות, לא אובייקטים. עושים reconcile למצב, לא ל-events: אידמפוטנטי, status בסוף, ו-RequeueAfter רק בשביל העולם החיצוני."
  },
  pitfalls: [
    { en: "Mutating objects returned by a lister or the controller-runtime cache: they're shared with every other reader, so you silently corrupt the cache. DeepCopy first, then change.", he: "לשנות אובייקטים שחזרו מ-lister או מה-cache של controller-runtime: הם משותפים עם כל שאר הקוראים, וכך משחיתים את ה-cache בשקט. קודם DeepCopy, אחר כך שינוי." },
    { en: "Writing an edge-triggered reconciler ('on create, do X') that relies on seeing every event: events get coalesced, missed during restarts and replayed on resync. Compute desired state from the current object every time.", he: "לכתוב reconciler שתלוי ב-events ('ב-create תעשה X') ומניח שיראה כל event: events מתמזגים, הולכים לאיבוד בזמן restart ומושמעים מחדש ב-resync. מחשבים את המצב הרצוי מהאובייקט הנוכחי בכל פעם." },
    { en: "Adding a finalizer without RBAC on the finalizers subresource, or with cleanup that can fail forever: objects hang in Terminating and namespace deletion blocks. Make cleanup idempotent, bounded and observable.", he: "להוסיף finalizer בלי הרשאת RBAC על ה-subresource של finalizers, או עם ניקוי שיכול להיכשל לנצח: אובייקטים נתקעים ב-Terminating ומחיקת namespace נחסמת. הניקוי צריך להיות אידמפוטנטי, מוגבל בזמן וגלוי ב-metrics." },
    { en: "Leaving client-go at QPS 5 in a fleet CLI, or raising it to 1000 in a controller: the first makes the tool crawl, the second lets one buggy loop hammer the API server. Pick numbers deliberately and rely on server-side APF as the backstop.", he: "להשאיר את client-go על QPS 5 ב-CLI של fleet, או להעלות אותו ל-1000 ב-controller: הראשון גורם לכלי לזחול, השני נותן ללולאה אחת עם באג להפציץ את ה-API server. בוחרים מספרים בכוונה, ו-APF בצד השרת הוא רשת הביטחון." }
  ],
  interview: [
    {
      q: { en: "Walk me through what happens between 'kubectl apply' of a custom resource and your Reconcile function running.", he: "תסביר מה קורה מרגע ה-'kubectl apply' של custom resource ועד שפונקציית ה-Reconcile שלך רצה." },
      a: { en: "The API server validates the object against the CRD schema, runs admission, persists it to etcd and emits a watch event. The controller's reflector, which holds a long-lived WATCH from its last resourceVersion, receives it, pushes a delta through the DeltaFIFO into the indexer (the shared cache) and calls the registered handlers. controller-runtime's handler turns it into a reconcile.Request (namespace/name) and adds it to the controller's rate-limited workqueue, where duplicates collapse. A worker (up to MaxConcurrentReconciles) pops the key and calls Reconcile, which reads the object from the cache, converges child resources, updates status and returns: error → AddRateLimited, RequeueAfter → AddAfter, success → Forget. Only the leader replica runs workers.", he: "ה-API server בודק את האובייקט מול ה-schema של ה-CRD, מריץ admission, שומר אותו ב-etcd ומוציא watch event. ה-reflector של ה-controller, שמחזיק WATCH ארוך מה-resourceVersion האחרון שלו, מקבל אותו, דוחף delta דרך ה-DeltaFIFO אל ה-indexer (ה-cache המשותף) וקורא ל-handlers הרשומים. ה-handler של controller-runtime הופך אותו ל-reconcile.Request (namespace/name) ומוסיף אותו ל-workqueue עם rate limiting של ה-controller, שם כפילויות מתאחדות. Worker (עד MaxConcurrentReconciles) שולף את המפתח וקורא ל-Reconcile, שקורא את האובייקט מה-cache, מביא את משאבי הילד למצב הרצוי, מעדכן status ומחזיר: error הופך ל-AddRateLimited, RequeueAfter ל-AddAfter, והצלחה ל-Forget. רק ה-replica שהוא leader מריץ workers." }
    },
    {
      q: { en: "When should Reconcile return an error, Result{RequeueAfter}, or nothing?", he: "מתי Reconcile צריך להחזיר error, מתי Result{RequeueAfter}, ומתי כלום?" },
      a: { en: "Return an error for transient failures you want retried with exponential backoff (API conflicts, a cloud call failing); it also counts in controller_runtime_reconcile_errors_total. Return RequeueAfter with a nil error when you're healthy but must re-check something the cluster won't notify you about: an external resource still provisioning, a certificate expiry, remote retention. Return an empty Result and nil when converged; watches on the object and its owned children wake you when something changes. Don't use RequeueAfter of a few seconds as a substitute for watching the thing you depend on.", he: "מחזירים error בכשלים זמניים שרוצים לנסות שוב עם backoff אקספוננציאלי (conflicts ב-API, קריאה לענן שנכשלה). זה גם נספר ב-controller_runtime_reconcile_errors_total. מחזירים RequeueAfter עם error ריק כשהכל תקין אבל צריך לבדוק שוב משהו שה-cluster לא יודיע עליו: משאב חיצוני שעדיין מוקם, תוקף של certificate, retention מרוחק. מחזירים Result ריק ו-nil כשהגעת להתכנסות, וה-watches על האובייקט ועל הילדים שלו יעירו אותך כשמשהו ישתנה. לא משתמשים ב-RequeueAfter של כמה שניות כתחליף ל-watch על מה שאתה תלוי בו." }
    },
    {
      q: { en: "Your fleet CLI takes 40 minutes against 300 clusters and logs 'client-side throttling'. What do you change?", he: "ה-CLI שלך ל-fleet לוקח 40 דקות מול 300 clusters ומדפיס 'client-side throttling'. מה תשנה?" },
      a: { en: "First, raise rest.Config QPS/Burst from the 5/10 defaults to something deliberate (say 50/100 per cluster). Second, parallelize across clusters with errgroup.SetLimit, each cluster with its own client and a per-cluster timeout. Third, cut calls: one LIST with a label selector instead of a GET per object, server-side filtering, metadata-only requests or Table output when you need little, and an informer if the tool runs long enough to benefit. Finally, plumb a signal-aware context through cobra so Ctrl-C cancels cleanly and prints partial results.", he: "קודם כל, להעלות את ה-QPS וה-Burst ב-rest.Config מברירות המחדל של 5 ו-10 למספר מכוון (נגיד 50 ו-100 לכל cluster). שנית, להריץ במקביל על פני clusters עם errgroup.SetLimit, לכל cluster client משלו ו-timeout משלו. שלישית, לקצץ קריאות: LIST אחד עם label selector במקום GET לכל אובייקט, סינון בצד השרת, בקשות של metadata בלבד או פלט Table כשצריך מעט, ו-informer אם הכלי רץ מספיק זמן כדי להרוויח מזה. ולבסוף, להעביר דרך cobra context שמגיב ל-signals, כדי ש-Ctrl-C יבטל בצורה נקייה וידפיס תוצאות חלקיות." }
    }
  ],
  quiz: [
    {
      q: { en: "Why do controllers use informers instead of listing resources on a timer?", he: "למה controllers משתמשים ב-informers במקום לעשות list ל-resources לפי טיימר?" },
      options: [
        { en: "Because LIST is not allowed by RBAC", he: "כי RBAC לא מרשה LIST" },
        { en: "One LIST plus a WATCH keeps a local cache current, so reads cost no API calls and the API server isn't flooded", he: "LIST אחד ועוד WATCH שומרים cache מקומי מעודכן, כך שקריאות לא עולות קריאות ל-API וה-API server לא מוצף" },
        { en: "Informers read directly from etcd, bypassing the API server", he: "Informers קוראים ישירות מ-etcd ועוקפים את ה-API server" },
        { en: "Informers guarantee every event is delivered exactly once", he: "Informers מבטיחים שכל event יגיע בדיוק פעם אחת" }
      ],
      answer: 1,
      explain: { en: "Informers go through the API server like any client, and events can be coalesced or replayed, which is why reconcilers must be level-triggered and idempotent.", he: "Informers עוברים דרך ה-API server כמו כל client, ו-events יכולים להתמזג או להישלח שוב. בגלל זה reconcilers חייבים להיות level-triggered ואידמפוטנטיים." }
    },
    {
      q: { en: "A user sets --parallel=4 on the command line, FLEETCTL_PARALLEL=16 in the environment, and parallel: 32 in the config file. With viper and bound flags, what value is used?", he: "משתמש מעביר --parallel=4 בשורת הפקודה, FLEETCTL_PARALLEL=16 בסביבה, ו-parallel: 32 בקובץ ה-config. עם viper ו-flags קשורים, איזה ערך ייבחר?" },
      options: [
        { en: "32, the config file wins", he: "32, קובץ ה-config מנצח" },
        { en: "16, environment always wins", he: "16, משתנה הסביבה תמיד מנצח" },
        { en: "8, the flag's default", he: "8, ברירת המחדל של ה-flag" },
        { en: "4, an explicitly set flag beats env, config and defaults", he: "4, flag שהוגדר במפורש גובר על env, config וברירות מחדל" }
      ],
      answer: 3,
      explain: { en: "Viper's order: explicit Set, then changed flags, env, config file, key/value store, defaults. An unchanged flag only contributes its default at the bottom.", he: "הסדר של viper: Set מפורש, אחר כך flags ששונו, env, קובץ config, key/value store, וברירות מחדל. Flag שלא שונה תורם רק את ברירת המחדל שלו, בתחתית." }
    },
    {
      q: { en: "In an envtest-based test you delete the parent custom resource and wait for its owned CronJob to disappear. It never does. Why?", he: "בטסט מבוסס envtest אתה מוחק את ה-custom resource ההורה ומחכה שה-CronJob שבבעלותו ייעלם. הוא אף פעם לא נעלם. למה?" },
      options: [
        { en: "envtest runs only etcd and kube-apiserver; the garbage collector lives in kube-controller-manager, which isn't running", he: "envtest מריץ רק etcd ו-kube-apiserver. ה-garbage collector נמצא ב-kube-controller-manager, שלא רץ" },
        { en: "Owner references only work across namespaces", he: "Owner references עובדים רק בין namespaces" },
        { en: "CronJobs can't have owner references", he: "ל-CronJobs לא יכולים להיות owner references" },
        { en: "The fake clock of testing/synctest froze the deletion", he: "השעון המזויף של testing/synctest הקפיא את המחיקה" }
      ],
      answer: 0,
      explain: { en: "envtest has no controllers and no kubelet. Assert that the owner reference is set correctly instead, and test cascading deletion in a kind cluster if it matters. (Cross-namespace owner references are actually invalid.)", he: "ב-envtest אין controllers ואין kubelet. במקום זה בודקים שה-owner reference הוגדר נכון, ואם מחיקה בשרשרת חשובה, בודקים אותה ב-cluster של kind. (owner references בין namespaces בכלל לא חוקיים.)" }
    },
    {
      q: { en: "What does the workqueue guarantee that a plain Go channel of events doesn't?", he: "מה ה-workqueue מבטיח ש-channel רגיל של events לא מבטיח?" },
      options: [
        { en: "Events are processed in the exact order they happened", he: "Events מעובדים בדיוק בסדר שבו קרו" },
        { en: "Objects are stored durably across restarts", he: "אובייקטים נשמרים באופן עמיד גם אחרי restart" },
        { en: "Duplicate keys collapse, a key is never processed by two workers at once, and failures retry with per-key backoff", he: "מפתחות כפולים מתאחדים, מפתח לא מעובד אף פעם על ידי שני workers במקביל, וכשלים חוזרים עם backoff לכל מפתח" },
        { en: "Each event is delivered to every worker", he: "כל event נשלח לכל ה-workers" }
      ],
      answer: 2,
      explain: { en: "The queue is in-memory (on restart the initial LIST re-adds everything). Dedup plus the processing/dirty sets give per-key serialization, and the rate limiter gives backoff.", he: "התור יושב בזיכרון (אחרי restart ה-LIST הראשוני מכניס הכל מחדש). ה-dedup יחד עם קבוצות ה-processing וה-dirty נותנים עיבוד סדרתי לכל מפתח, וה-rate limiter נותן backoff." }
    }
  ],
  related: ["go-concurrency", "k8s-operators-crds", "k8s-architecture", "k8s-etcd-apf", "k8s-namespaces-rbac", "container-slim-images", "container-builds-buildkit", "staff-supply-chain", "obs-prometheus-deep", "jvm-dotnet-go-web"]
});

/* ------------------------------------------------------------------ */
/* Glossary                                                            */
/* ------------------------------------------------------------------ */
INFRA.glossary.push(
  { term: "Goroutine", track: "architecture", aliases: ["goroutines"],
    def: { en: "A lightweight task scheduled by the Go runtime, not the kernel: starts with a ~2 KiB growable stack and parks on the netpoller during network I/O, so a process can run hundreds of thousands of them.", he: "משימה קלה שה-runtime של Go מתזמן, לא ה-kernel. מתחילה עם stack של ~2 KiB שגדל, ובזמן I/O של רשת מוחנית ב-netpoller, כך שתהליך יכול להריץ מאות אלפים מהן." },
    lesson: "go-concurrency" },
  { term: "GMP scheduler", track: "architecture", aliases: ["GMP", "G-M-P"],
    def: { en: "Go's runtime scheduler: goroutines (G) run on OS threads (M) that must hold one of GOMAXPROCS processors (P), each with a local run queue, plus work stealing and async preemption.", he: "ה-scheduler של ה-runtime של Go: goroutine-ים (G) רצים על threads של מערכת ההפעלה (M), שחייבים להחזיק אחד מ-GOMAXPROCS processors (P), לכל אחד תור מקומי, ובנוסף work stealing ו-preemption אסינכרוני." },
    lesson: "go-concurrency" },
  { term: "errgroup", track: "architecture",
    def: { en: "golang.org/x/sync/errgroup: runs a group of goroutines, cancels a shared context on the first error, returns it from Wait, and bounds concurrency with SetLimit.", he: "golang.org/x/sync/errgroup: מריץ קבוצת goroutine-ים, מבטל context משותף בשגיאה הראשונה, מחזיר אותה מ-Wait, ומגביל את המקביליות עם SetLimit." },
    lesson: "go-concurrency" },
  { term: "Informer", track: "kubernetes", aliases: ["informers", "SharedInformerFactory", "shared informer"],
    def: { en: "client-go component that LISTs then WATCHes a resource type, keeps an indexed local cache (read via listers) and calls event handlers, so controllers never poll the API server.", he: "רכיב של client-go שעושה LIST ואז WATCH לסוג resource, מחזיק cache מקומי עם אינדקסים (קוראים ממנו דרך listers) וקורא ל-event handlers, כך ש-controllers אף פעם לא עושים polling ל-API server." },
    lesson: "go-platform-toolbox" },
  { term: "Workqueue", track: "kubernetes", aliases: ["workqueues", "rate-limited workqueue"],
    def: { en: "client-go queue of object keys that collapses duplicates, never hands one key to two workers at once, and retries failures with per-key exponential backoff.", he: "תור של מפתחות אובייקטים ב-client-go שמאחד כפילויות, אף פעם לא נותן מפתח אחד לשני workers במקביל, ומנסה שוב כשלים עם backoff אקספוננציאלי לכל מפתח." },
    lesson: "go-platform-toolbox" }
);

})();
