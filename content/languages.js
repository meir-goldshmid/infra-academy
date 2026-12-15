/* Programming Languages track, part 1: Go, JavaScript/TypeScript, Java. Read production code and know how each runtime behaves in a container. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track: "languages", lesson, def: b(en, he) }, aliases ? { aliases } : {}));

// ------------------------------------------------------------------ Go
const GO_ERR = pre(`
var ErrTooBig = errors.New("request too big")

func (p *Pod) Resize(cpu int) error {
	if cpu > 4000 {
		return fmt.Errorf("resize %s to %dm: %w", p.Name, cpu, ErrTooBig)
	}
	p.CPU = cpu
	return nil
}

if err := p.Resize(9000); err != nil {
	fmt.Println(err)                       // resize api to 9000m: request too big
	fmt.Println(errors.Is(err, ErrTooBig)) // true: %w kept the original inside
}`);
const GO_IFACE = pre(`
type Pod struct {
	Name string
	CPU  int // millicores
}

type Resizer interface{ Resize(cpu int) error }

func double(r Resizer, cur int) error { return r.Resize(cur * 2) }

p := Pod{Name: "api", CPU: 250}
double(&p, p.CPU)  // works: *Pod has a Resize method
fmt.Println(p.CPU) // 500`);
const GO_SLICE = pre(`
a := []int{1, 2, 3}
b := a[:2]         // same memory as a
b = append(b, 99)  // there was room, so it wrote into a
fmt.Println(a)     // [1 2 99]

var m map[string]int
fmt.Println(m["x"]) // 0, reading a nil map is fine
m["x"] = 1          // panic: assignment to entry in nil map`);
const GO_CONC = pre(`
ctx, cancel := context.WithTimeout(context.Background(), time.Second)
defer cancel() // runs when the function returns

out := make([]string, len(urls))
var wg sync.WaitGroup
for i, u := range urls {
	wg.Add(1)
	go func() {
		defer wg.Done()
		out[i] = check(ctx, u) // each goroutine writes its own slot: no lock needed
	}()
}
wg.Wait()`);
INFRA.lessons.push({
  id: "lang-go-basics", track: "languages", order: 1, icon: "🐹", level: 1, minutes: 12, tags: ["golang"],
  title: b("Read Go When You Already Know Another Language", "לקרוא Go כשאתה כבר יודע שפה אחרת"),
  tldr: b("Go is small on purpose: errors are ordinary return values, a type satisfies an interface just by having its methods, & makes a pointer, defer runs on the way out, and go f() starts a goroutine. Those five ideas let you read most Kubernetes code.",
          "Go קטנה בכוונה: שגיאה היא ערך רגיל שחוזר מפונקציה, טיפוס מממש interface עצם זה שיש לו את המתודות, & יוצר מצביע, defer רץ ביציאה, ו-go f() מפעיל goroutine. עם חמשת הרעיונות האלה אפשר לקרוא את רוב הקוד של Kubernetes."),
  analogy: b("Other languages are a kitchen full of gadgets. Go is a chef's knife, a pan and one rule: whoever burns something says so out loud, immediately. Less to learn, a bit more to write, and nobody is surprised by what happens.",
             "שפות אחרות הן מטבח מלא גאדג'טים. Go היא סכין טובה, מחבת, וכלל אחד: מי ששורף משהו אומר את זה בקול, מיד. יש פחות ללמוד, קצת יותר לכתוב, ואף אחד לא מופתע ממה שקורה."),
  sections: [
    sec("Errors are values", "שגיאות הן ערכים",
      `<p>There are no exceptions for normal failures. A function returns its result <strong>and</strong> an error, and the caller deals with it on the next line.</p>${GO_ERR}<p><code>%w</code> wraps the original error, so each layer adds context and <code>errors.Is</code> still finds the cause. <code>panic</code> exists, but it is for bugs, not for "file not found".</p>`,
      `<p>אין exceptions לכישלון רגיל. פונקציה מחזירה תוצאה <strong>וגם</strong> שגיאה, והקורא מטפל בה כבר בשורה הבאה.</p>${GO_ERR}<p>הסימון <code>%w</code> עוטף את השגיאה המקורית. כל שכבה מוסיפה הקשר, ו-<code>errors.Is</code> עדיין מוצא את הסיבה. גם <code>panic</code> קיים, אבל הוא מיועד לבאגים ולא ל"הקובץ לא נמצא".</p>`),
    sec("Structs, pointers and interfaces", "Structs, מצביעים ו-interfaces",
      `<p>No classes and no inheritance. You attach methods to a struct, and an interface is satisfied <strong>automatically</strong> by any type that has the right methods.</p>${GO_IFACE}<p><code>func (p *Pod)</code> is the receiver, the equivalent of <code>this</code>. With <code>*Pod</code> the method changes the caller's value. With <code>Pod</code> it changes a copy, and the change is lost.</p><p>An upper-case first letter means exported (public). Lower-case means private to the package.</p>`,
      `<p>אין classes ואין ירושה. מצמידים מתודות ל-struct, וכל טיפוס שיש לו את המתודות הנכונות מממש את ה-interface <strong>אוטומטית</strong>.</p>${GO_IFACE}<p>החלק <code>func (p *Pod)</code> הוא ה-receiver, המקבילה של <code>this</code>. עם <code>*Pod</code> המתודה משנה את הערך של הקורא. עם <code>Pod</code> היא משנה עותק, והשינוי הולך לאיבוד.</p><p>אות ראשונה גדולה אומרת שהשם ציבורי. אות קטנה אומרת שהוא פרטי ל-package.</p>`),
    sec("Zero values, slices and maps", "ערכי אפס, slices ו-maps",
      `<p>Every variable starts with a usable zero value: <code>0</code>, <code>""</code>, <code>false</code> or <code>nil</code>. Two containers have sharp edges.</p>${GO_SLICE}<p>A slice is a small header (pointer, length, capacity) over an array. Passing it does not copy the data. If you need a real copy, use <code>slices.Clone</code>.</p>`,
      `<p>כל משתנה מתחיל בערך אפס שאפשר להשתמש בו: <code>0</code>, <code>""</code>, <code>false</code> או <code>nil</code>. לשני מבני נתונים יש פינות חדות.</p>${GO_SLICE}<p>slice הוא כותרת קטנה (מצביע, אורך, קיבולת) מעל מערך. כשמעבירים אותו לפונקציה הנתונים לא מועתקים. כשצריך עותק אמיתי משתמשים ב-<code>slices.Clone</code>.</p>`),
    sec("context, defer and goroutines", "context, defer ו-goroutines",
      `<p>Almost every call that waits takes a <code>ctx</code> first. It carries a deadline and a cancel signal, like <code>AbortSignal</code> in JavaScript or <code>CancellationToken</code> in C#.</p>${GO_CONC}<p>Goroutines are cheap, so the question in review is never "how many?" but "what makes this one stop?".</p><blockquote>💡 Since Go 1.22 the loop variables <code>i</code> and <code>u</code> are new on each iteration. In older code you will see <code>u := u</code> inside the loop. It was a fix for goroutines sharing one variable.</blockquote>`,
      `<p>כמעט כל קריאה שמחכה למשהו מקבלת <code>ctx</code> כפרמטר ראשון. הוא מעביר deadline ואות ביטול, כמו <code>AbortSignal</code> ב-JavaScript או <code>CancellationToken</code> ב-C#.</p>${GO_CONC}<p>goroutine היא זולה. לכן ב-code review לא שואלים "כמה יש?" אלא "מה גורם לזאת לעצור?".</p><blockquote>💡 מאז Go 1.22 משתני הלולאה <code>i</code> ו-<code>u</code> נוצרים מחדש בכל סיבוב. בקוד ישן תראה <code>u := u</code> בתוך הלולאה. זה היה תיקון לבעיה שבה כמה goroutines חלקו משתנה אחד.</blockquote>`),
    sec("Why platform tools are written in Go", "למה כלי פלטפורמה נכתבים ב-Go",
      `<ul><li><strong>One static binary.</strong> No runtime to install, so the container image can be almost empty.</li><li><strong>Cheap concurrency.</strong> A controller watches thousands of objects with a handful of goroutines.</li><li><strong>Fast start.</strong> Milliseconds, which suits CLIs, sidecars and scale-from-zero.</li><li><strong>The libraries are there.</strong> Kubernetes, Docker, Terraform and Prometheus are Go projects.</li></ul><blockquote>⚠️ In a container, set <code>GOMEMLIMIT</code> to about 90% of the memory limit so the garbage collector works harder before the kernel kills the process. Since Go 1.25 the runtime reads the CPU limit by itself. Older versions run as many threads as the node has CPUs, and get throttled.</blockquote>`,
      `<ul><li><strong>קובץ הרצה סטטי אחד.</strong> אין runtime להתקין, אז ה-image יכול להיות כמעט ריק.</li><li><strong>מקביליות זולה.</strong> controller עוקב אחרי אלפי אובייקטים עם כמה goroutines בודדות.</li><li><strong>עלייה מהירה.</strong> אלפיות שנייה. מתאים ל-CLI, ל-sidecar ולעלייה מאפס עותקים.</li><li><strong>הספריות כבר שם.</strong> הפרויקטים Kubernetes, Docker, Terraform ו-Prometheus כתובים ב-Go.</li></ul><blockquote>⚠️ בתוך קונטיינר כדאי להגדיר <code>GOMEMLIMIT</code> לכ-90% מה-memory limit, כדי שה-garbage collector יעבוד קשה יותר לפני שה-kernel הורג את התהליך. מאז Go 1.25 ה-runtime קורא לבד את ה-CPU limit. גרסאות ישנות מריצות threads כמספר ה-CPUs של ה-node, וסובלות מ-throttling.</blockquote>`)
  ],
  handsOn: [
    { cmd: "go run main.go", what: b("Compile and run one file. No Go installed? Paste it into go.dev/play.", "קומפילציה והרצה של קובץ אחד. אין Go על המחשב? אפשר להדביק באתר go.dev/play.") },
    { cmd: "go vet ./... && go test -race ./...", what: b("Static checks, then tests with the data-race detector.", "בדיקות סטטיות, ואחריהן טסטים עם גלאי ה-data races.") },
    { cmd: "CGO_ENABLED=0 go build -o app . && ls -lh app", what: b("Build the single static binary that goes into the image.", "בניית קובץ ההרצה הסטטי היחיד שנכנס ל-image.") }
  ],
  mnemonic: b("EPIC-D: Errors are values, Pointers change the original, Interfaces are implicit, Context goes first, Defer cleans up.", "EPIC-D: שגיאות (Errors) הן ערכים, מצביעים (Pointers) משנים את המקור, Interfaces ממומשים לבד, Context תמיד ראשון, Defer מנקה."),
  pitfalls: [
    b("Returning a typed nil as an error: <code>var e *MyErr; return e</code> gives an <code>error</code> that is <strong>not</strong> equal to nil, because the interface still holds a type. Return a plain <code>nil</code>.", "החזרת nil עם טיפוס בתור שגיאה: אחרי <code>var e *MyErr; return e</code> מתקבל <code>error</code> שהוא <strong>לא</strong> שווה ל-nil, כי ה-interface עדיין מחזיק טיפוס. מחזירים פשוט <code>nil</code>."),
    b("Ignoring an error with <code>_</code>. The program continues with a zero value, and the failure shows up far away.", "התעלמות משגיאה עם <code>_</code>. התוכנית ממשיכה עם ערך אפס, והתקלה צצה במקום רחוק."),
    b("Writing to a nil map panics. Create it with <code>make(map[string]int)</code>.", "כתיבה ל-map שהוא nil גורמת ל-panic. יוצרים אותו עם <code>make(map[string]int)</code>.")
  ],
  interview: [
    { q: b("How does Go handle errors, and what is the trade-off?", "איך Go מטפלת בשגיאות, ומה המחיר?"), a: b("An error is a returned value, so every failure path is visible in the code, and you wrap it with %w to add context. The price is repetition, and that the compiler does not force you to check. Linters like errcheck close that gap.", "שגיאה היא ערך שחוזר, ולכן כל מסלול כישלון גלוי בקוד, ועוטפים אותה עם %w כדי להוסיף הקשר. המחיר הוא חזרתיות, והקומפיילר לא מכריח לבדוק. את זה משלים linter כמו errcheck.") },
    { q: b("You write TypeScript. What would surprise you in Go?", "אתה כותב TypeScript. מה יפתיע אותך ב-Go?"), a: b("Interfaces feel familiar, since both are structural. What is new: values are copied unless you use a pointer, code really runs in parallel so shared data needs a lock or a channel, there is no async/await split because any call may block, and nil can hide inside an interface.", "ה-interfaces יהיו מוכרים, כי בשתי השפות ההתאמה היא לפי מבנה. מה חדש: ערכים מועתקים אלא אם משתמשים במצביע, קוד באמת רץ במקביל ולכן נתונים משותפים צריכים מנעול או channel, אין הפרדה של async/await כי כל קריאה יכולה לחכות, ו-nil יכול להסתתר בתוך interface.") }
  ],
  quiz: [
    { q: b("What does a Go type need to do to implement an interface?", "מה טיפוס ב-Go צריך כדי לממש interface?"), options: [b("Declare it with implements", "להצהיר עם implements"), b("Have the interface's methods", "שיהיו לו המתודות של ה-interface"), b("Inherit from a base struct", "לרשת מ-struct בסיסי"), b("Register it in init()", "להירשם בתוך init()")], answer: 1, explain: b("Satisfaction is implicit: matching methods are enough.", "המימוש אוטומטי: מספיק שהמתודות מתאימות.") },
    { q: b("A method has the receiver (p Pod) and sets p.CPU = 500. What does the caller see?", "למתודה יש receiver מסוג (p Pod), והיא מציבה p.CPU = 500. מה הקורא רואה?"), options: [b("CPU is 500", "ה-CPU הוא 500"), b("A compile error", "שגיאת קומפילציה"), b("No change, the method got a copy", "אין שינוי, המתודה קיבלה עותק"), b("A panic", "תקלת panic")], answer: 2, explain: b("A value receiver is a copy. Use *Pod to change the original.", "receiver לפי ערך הוא עותק. כדי לשנות את המקור משתמשים ב-*Pod.") },
    { q: b("What is the first argument of most Go calls that do I/O?", "מה הפרמטר הראשון ברוב הקריאות ב-Go שעושות I/O?"), options: [b("A callback", "פונקציית callback"), b("A logger", "אובייקט logger"), b("A channel", "ערוץ channel"), b("A context.Context", "ערך מסוג context.Context")], answer: 3, explain: b("ctx carries the deadline and the cancellation down the call chain.", "ה-ctx מעביר את ה-deadline ואת הביטול לאורך שרשרת הקריאות.") }
  ],
  related: ["go-concurrency", "go-platform-toolbox", "k8s-operator-build", "lang-compare"]
});

// ------------------------------------------------------------------ JS / TS
const TS_UNION = pre(`
type Event =
  | { kind: "scaled"; app: string; replicas: number }
  | { kind: "killed"; app: string; exitCode: number };

function describe(e: Event): string {
  switch (e.kind) {
    case "scaled": return \`\${e.app} -> \${e.replicas}\`;
    case "killed": return \`\${e.app} exit \${e.exitCode}\`; // exitCode exists only here
  }
}`);
const JS_ORDER = pre(`
setTimeout(() => console.log("timeout"));
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
// CommonJS prints: sync, nextTick, promise, timeout`);
const JS_ABORT = pre(`
const signal = AbortSignal.timeout(1000);
const results = await Promise.allSettled(
  urls.map((u) => fetch(u, { signal }))
);
const failed = results.filter((r) => r.status === "rejected");`);
INFRA.lessons.push({
  id: "lang-js-ts-backend", track: "languages", order: 2, icon: "🟨", level: 2, minutes: 11, tags: ["javascript"],
  title: b("JavaScript & TypeScript as a Backend Language", "JavaScript ו-TypeScript כשפת backend"),
  tldr: b("One thread runs your code and never waits: I/O is handed off and comes back through the event loop. TypeScript checks shapes before you run and then disappears, so data from outside must still be validated at runtime.",
          "thread אחד מריץ את הקוד שלך ולא מחכה לעולם: פעולות I/O נמסרות הלאה וחוזרות דרך ה-event loop. TypeScript בודק מבנים לפני ההרצה ואז נעלם, ולכן נתונים שמגיעים מבחוץ עדיין צריכים בדיקה בזמן ריצה."),
  analogy: b("Node is a restaurant with one very fast waiter. The waiter takes an order, passes it to the kitchen and moves to the next table. It works for hundreds of tables, until one guest asks for 10 kilos of potatoes to be peeled at the table.",
             "Node הוא מסעדה עם מלצר אחד מהיר מאוד. הוא לוקח הזמנה, מעביר למטבח ועובר לשולחן הבא. זה עובד למאות שולחנות, עד שסועד אחד מבקש ממנו לקלף 10 קילו תפוחי אדמה ליד השולחן."),
  sections: [
    sec("One thread, and the order things run", "thread אחד, והסדר שבו דברים רצים",
      `<p>Your synchronous code runs to the end. Then Node drains <code>nextTick</code>, then promise callbacks, then moves on to timers and I/O.</p>${JS_ORDER}<p>The practical rule: a 200 ms JSON parse or a bad regex freezes <strong>every</strong> request in the process, health checks included. Kubernetes may then restart a pod that was only busy.</p>`,
      `<p>הקוד הסינכרוני רץ עד הסוף. אחר כך Node מרוקן את <code>nextTick</code>, אחריו את ה-callbacks של promises, ורק אז עובר ל-timers ול-I/O.</p>${JS_ORDER}<p>הכלל המעשי: פענוח JSON שלוקח 200 ms או regex גרוע מקפיאים את <strong>כל</strong> הבקשות בתהליך, כולל ה-health checks. Kubernetes עלול לעשות restart ל-pod שהיה רק עסוק.</p>`),
    sec("TypeScript: types that vanish", "TypeScript: טיפוסים שנעלמים",
      `<p>The most useful pattern is a <strong>discriminated union</strong>: one field says which shape you have, and the compiler narrows the rest.</p>${TS_UNION}<p>At runtime none of this exists. <code>JSON.parse(body) as Order</code> checks nothing. Validate at the edge (HTTP body, env vars, queue messages, LLM tool arguments) with a schema library such as zod, and trust the types inside.</p>`,
      `<p>הדפוס הכי שימושי הוא <strong>discriminated union</strong>: שדה אחד אומר איזה מבנה יש לך, והקומפיילר מצמצם את השאר.</p>${TS_UNION}<p>בזמן ריצה כל זה לא קיים. הביטוי <code>JSON.parse(body) as Order</code> לא בודק כלום. בודקים בכניסה למערכת (HTTP body, משתני סביבה, הודעות מתור, ארגומנטים של כלי שה-LLM שלח) עם ספריית schema כמו zod, ובפנים סומכים על הטיפוסים.</p>`),
    sec("async/await without losing errors", "async/await בלי לאבד שגיאות",
      `${JS_ABORT}<table><tr><th>You want</th><th>Use</th></tr><tr><td>All must succeed, stop waiting on the first failure</td><td><code>Promise.all</code></td></tr><tr><td>The result of each one, good or bad</td><td><code>Promise.allSettled</code></td></tr><tr><td>The first success</td><td><code>Promise.any</code></td></tr></table><p><code>Promise.all</code> does not cancel the others. Pass an <code>AbortSignal</code> for that. A rejected promise that nobody handles crashes the process by default.</p>`,
      `${JS_ABORT}<table><tr><th>מה צריך</th><th>במה משתמשים</th></tr><tr><td>כולם חייבים להצליח, ולא מחכים אחרי הכישלון הראשון</td><td><code>Promise.all</code></td></tr><tr><td>התוצאה של כל אחד, טובה או רעה</td><td><code>Promise.allSettled</code></td></tr><tr><td>ההצלחה הראשונה</td><td><code>Promise.any</code></td></tr></table><p>הפונקציה <code>Promise.all</code> לא מבטלת את האחרים. בשביל זה מעבירים <code>AbortSignal</code>. אם promise נכשל ואף אחד לא מטפל בשגיאה, ברירת המחדל היא שהתהליך קורס.</p>`),
    sec("Node in a container", "Node בתוך קונטיינר",
      `<ul><li><strong>CPU:</strong> one process uses about one core for JavaScript. A 4-CPU limit on one process is mostly wasted. Run more replicas instead.</li><li><strong>Memory:</strong> buffers live outside the V8 heap, so leave room. With a 512Mi limit, <code>--max-old-space-size=384</code> is a sane start.</li><li><strong>PID 1:</strong> start with <code>node server.js</code>, not <code>npm start</code>, so <code>SIGTERM</code> reaches your handler.</li><li><strong>What to watch:</strong> event loop delay. It shows a blocked loop before users complain.</li></ul><blockquote>💡 CPU-heavy work belongs in <code>worker_threads</code>, another service or a queue, never on the main thread.</blockquote>`,
      `<ul><li><strong>CPU:</strong> תהליך אחד מנצל בערך ליבה אחת ל-JavaScript. לכן limit של 4 ליבות לתהליך אחד הוא ברובו בזבוז. עדיף עוד replicas.</li><li><strong>זיכרון:</strong> buffers נמצאים מחוץ ל-heap של V8, אז משאירים מקום. עם limit של 512Mi, הערך <code>--max-old-space-size=384</code> הוא התחלה סבירה.</li><li><strong>PID 1:</strong> מפעילים עם <code>node server.js</code> ולא עם <code>npm start</code>, כדי שה-<code>SIGTERM</code> יגיע לקוד שלך.</li><li><strong>מה לנטר:</strong> את ה-event loop delay. הוא מראה לולאה חסומה לפני שמשתמשים מתלוננים.</li></ul><blockquote>💡 עבודה כבדה ב-CPU שייכת ל-<code>worker_threads</code>, לשירות אחר או לתור. לא ל-thread הראשי.</blockquote>`)
  ],
  handsOn: [
    { cmd: "node -e 'setTimeout(()=>console.log(\"timeout\"));Promise.resolve().then(()=>console.log(\"promise\"));console.log(\"sync\")'", what: b("See the order for yourself: sync, promise, timeout.", "לראות את הסדר בעצמך: קודם sync, אחריו promise, ובסוף timeout.") },
    { cmd: "npx tsc --noEmit", what: b("Type-check the project without producing files. Run it in CI: tools that only strip types do not check them.", "בדיקת טיפוסים בלי לייצר קבצים. מריצים ב-CI, כי כלים שרק מסירים טיפוסים לא בודקים אותם.") },
    { cmd: "node --cpu-prof server.js", what: b("Write a CPU profile on exit. Open it in Chrome DevTools to find what blocks the loop.", "כתיבת CPU profile ביציאה. פותחים ב-Chrome DevTools ומוצאים מה חוסם את הלולאה.") }
  ],
  mnemonic: b("One waiter: never send them to cook. Types stop at the door: check IDs there.", "מלצר אחד: אל תשלח אותו לבשל. הטיפוסים נשארים בדלת: שם בודקים תעודות."),
  pitfalls: [
    b("<code>await</code> inside a <code>for</code> loop runs the calls one by one. Use <code>Promise.all</code>, with a concurrency limit for big lists.", "שימוש ב-<code>await</code> בתוך לולאת <code>for</code> מריץ את הקריאות אחת אחרי השנייה. משתמשים ב-<code>Promise.all</code>, ועם הגבלת מקביליות כשהרשימה גדולה."),
    b("<code>[10, 9, 1].sort()</code> gives <code>[1, 10, 9]</code>: the default sort compares strings. Pass <code>(a, b) =&gt; a - b</code>.", "הביטוי <code>[10, 9, 1].sort()</code> מחזיר <code>[1, 10, 9]</code>, כי ברירת המחדל משווה מחרוזות. מעבירים <code>(a, b) =&gt; a - b</code>."),
    b("<code>arr.forEach(async ...)</code> does not wait for anything, and its errors become unhandled rejections.", "הקריאה <code>arr.forEach(async ...)</code> לא מחכה לכלום, והשגיאות שלה נשארות בלי טיפול.")
  ],
  interview: [
    { q: b("Node is single-threaded. How does it serve thousands of connections?", "Node רץ על thread אחד. איך הוא משרת אלפי חיבורים?"), a: b("Waiting costs no thread. Sockets are handed to the OS, which reports when data is ready, and the loop runs a short callback. File access and some DNS lookups go to a small libuv pool, 4 threads by default. It breaks down when a callback does heavy CPU work.", "ההמתנה לא תופסת thread. ה-sockets נמסרים למערכת ההפעלה, והיא מודיעה כשיש נתונים. אז הלולאה מריצה callback קצר. גישה לקבצים וחלק מחיפושי ה-DNS עוברים ל-pool קטן של libuv, עם 4 threads כברירת מחדל. זה נשבר כש-callback עושה עבודת CPU כבדה.") },
    { q: b("Does TypeScript make your service safe from bad input?", "האם TypeScript מגן על השירות מקלט לא תקין?"), a: b("No. It checks the code I wrote, not the bytes I receive. Types are erased, so input needs runtime validation at every edge. A nice setup is one schema that does the validation and from which the type is inferred.", "לא. הוא בודק את הקוד שכתבתי ולא את ה-bytes שאני מקבל. הטיפוסים נמחקים, ולכן צריך בדיקה בזמן ריצה בכל כניסה. סידור נוח הוא schema אחת שגם בודקת וגם ממנה נגזר הטיפוס.") }
  ],
  quiz: [
    { q: b("One endpoint runs a 2-second CPU loop. What happens to other requests on that process?", "endpoint אחד מריץ לולאת CPU של 2 שניות. מה קורה לשאר הבקשות באותו תהליך?"), options: [b("They run on other threads", "הן רצות ב-threads אחרים"), b("They all wait", "כולן מחכות"), b("They get HTTP 429", "הן מקבלות HTTP 429"), b("Only database calls wait", "רק קריאות ל-DB מחכות")], answer: 1, explain: b("One main thread: while it computes, nothing else runs.", "יש thread ראשי אחד. כל עוד הוא מחשב, שום דבר אחר לא רץ.") },
    { q: b("What does <code>data as User</code> do at runtime?", "מה עושה <code>data as User</code> בזמן ריצה?"), options: [b("Throws if fields are missing", "זורק שגיאה אם חסרים שדות"), b("Converts the types", "ממיר את הטיפוסים"), b("Nothing", "כלום"), b("Logs a warning", "כותב אזהרה ללוג")], answer: 2, explain: b("Types are erased. Only a runtime schema check protects you.", "הטיפוסים נמחקים. רק בדיקת schema בזמן ריצה מגינה.") },
    { q: b("You call 10 services and want every result, even if some fail. What fits?", "אתה קורא ל-10 שירותים ורוצה כל תוצאה, גם אם חלק נכשלים. מה מתאים?"), options: [b("Promise.allSettled", "Promise.allSettled"), b("Promise.all", "Promise.all"), b("Promise.race", "Promise.race"), b("forEach with async", "לולאת forEach עם async")], answer: 0, explain: b("allSettled resolves with a status for each promise.", "הפונקציה allSettled מחזירה סטטוס לכל promise.") }
  ],
  related: ["js-language-core", "pr-event-loop", "node-web-frameworks", "ts-platform-toolbox", "lang-compare"]
});

// ------------------------------------------------------------------ Java
const JAVA_REC = pre(`
sealed interface Event permits Scaled, Killed {}
record Scaled(String app, int replicas) implements Event {}
record Killed(String app, int exitCode) implements Event {}

// Java 21+: the compiler knows these are all the cases
String describe(Event e) {
  return switch (e) {
    case Scaled(var app, var n)  -> app + " -> " + n;
    case Killed(var app, var rc) -> app + " exit " + rc;
  };
}`);
const JAVA_EQ = pre(`
Integer x = 127, y = 127, p = 1000, q = 1000;
x == y        // true:  small Integers are cached
p == q        // false: two different objects
p.equals(q)   // true:  this compares values`);
const JAVA_VT = pre(`
try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
  List<Future<String>> jobs = urls.stream()
      .map(u -> pool.submit(() -> check(u)))  // plain blocking code
      .toList();
  for (var j : jobs) System.out.println(j.get());
}`);
const JAVA_OPTS = pre(`JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"`);
INFRA.lessons.push({
  id: "lang-java-essentials", track: "languages", order: 3, icon: "☕", level: 2, minutes: 11, tags: ["jvm"],
  title: b("Java Essentials for Infra Engineers", "Java למהנדסי תשתיות: מה שצריך לדעת"),
  tldr: b("Java compiles to bytecode, and the JVM turns the hot parts into machine code while the program runs. So it starts slowly, gets fast, and decides how much memory it may use when it starts. Modern Java (records, sealed types, virtual threads) is far shorter than its reputation.",
          "Java מתקמפלת ל-bytecode, וה-JVM הופך את החלקים החמים לקוד מכונה תוך כדי ריצה. לכן היא עולה לאט, נעשית מהירה, ומחליטה כבר בעלייה כמה זיכרון מותר לה לקחת. Java מודרנית, עם records, sealed types ו-virtual threads, קצרה בהרבה מהמוניטין שלה."),
  analogy: b("The JVM is an orchestra playing a new piece. The first run-through is slow and careful. After an hour the hard passages are played from memory. Replace the orchestra for every song and you only ever hear rehearsals.",
             "ה-JVM הוא תזמורת עם יצירה חדשה. הנגינה הראשונה איטית וזהירה. אחרי שעה מנגנים את הקטעים הקשים בעל פה. מי שמחליף תזמורת בכל שיר שומע רק חזרות."),
  sections: [
    sec("From .java to machine code", "מקובץ Java לקוד מכונה",
      `<p><code>javac</code> produces bytecode. The JVM first interprets it, counts which methods run often, and the <strong>JIT</strong> compiles those to optimized machine code.</p><ul><li><strong>Warm-up:</strong> a new pod is slower for its first seconds or minutes, and uses extra CPU while it compiles.</li><li><strong>In Kubernetes:</strong> that CPU burst can trigger throttling, or make the HPA add pods because of the new pods themselves. Use a <code>startupProbe</code> and a readiness check that waits for warm-up.</li><li><strong>GraalVM native image</strong> compiles ahead of time: it starts in milliseconds and uses less memory, but builds slowly, needs configuration for reflection and often has a lower peak speed.</li></ul>`,
      `<p>הפקודה <code>javac</code> מייצרת bytecode. ה-JVM קודם מפרש אותו, סופר אילו מתודות רצות הרבה, וה-<strong>JIT</strong> מקמפל אותן לקוד מכונה יעיל.</p><ul><li><strong>חימום:</strong> pod חדש איטי יותר בשניות או בדקות הראשונות, וצורך יותר CPU בזמן הקומפילציה.</li><li><strong>ב-Kubernetes:</strong> הפרץ הזה יכול לגרום ל-throttling, או לגרום ל-HPA להוסיף pods בגלל ה-pods החדשים עצמם. משתמשים ב-<code>startupProbe</code> ובבדיקת readiness שמחכה לחימום.</li><li><strong>GraalVM native image</strong> מקמפל מראש: עולה באלפיות שנייה וצורך פחות זיכרון. אבל ה-build איטי, צריך הגדרות ל-reflection, ולעיתים קרובות מהירות השיא נמוכה יותר.</li></ul>`),
    sec("Modern Java: records and sealed types", "Java מודרנית: records ו-sealed types",
      `<p>A <code>record</code> is an immutable data class in one line, with <code>equals</code>, <code>hashCode</code> and <code>toString</code> included. A <code>sealed</code> interface lists every allowed implementation.</p>${JAVA_REC}<p>Add a third event and this <code>switch</code> stops compiling until you handle it. It is the same idea as a discriminated union in TypeScript.</p>`,
      `<p><code>record</code> הוא class של נתונים בשורה אחת. הוא לא ניתן לשינוי, וכולל <code>equals</code>, <code>hashCode</code> ו-<code>toString</code>. ממשק <code>sealed</code> מפרט את כל המימושים המותרים.</p>${JAVA_REC}<p>אם תוסיף אירוע שלישי, ה-<code>switch</code> הזה לא יתקמפל עד שתטפל בו. זה אותו רעיון כמו discriminated union ב-TypeScript.</p>`),
    sec("null, equality and exceptions", "null, השוואות ו-exceptions",
      `${JAVA_EQ}<p>On objects, <code>==</code> asks "is it the same object?". Use <code>equals</code> for values.</p><p>Any reference can be <code>null</code>. Return <code>Optional&lt;T&gt;</code> when "nothing" is a normal answer.</p><p>Exceptions come in two kinds: <strong>checked</strong> (<code>IOException</code>), which the compiler makes you catch or declare, and <strong>unchecked</strong> (<code>NullPointerException</code>), which it doesn't. Close resources with <code>try (var x = open()) { }</code>, like <code>defer</code> in Go.</p>`,
      `${JAVA_EQ}<p>על אובייקטים, <code>==</code> שואל "זה אותו אובייקט?". כדי להשוות ערכים משתמשים ב-<code>equals</code>.</p><p>כל reference יכול להיות <code>null</code>. כש"אין תוצאה" היא תשובה רגילה, מחזירים <code>Optional&lt;T&gt;</code>.</p><p>יש שני סוגי exceptions: <strong>checked</strong> כמו <code>IOException</code>, שהקומפיילר מחייב לתפוס או להצהיר עליהם, ו-<strong>unchecked</strong> כמו <code>NullPointerException</code>, שהוא לא מחייב. משאבים סוגרים עם <code>try (var x = open()) { }</code>, בדומה ל-<code>defer</code> ב-Go.</p>`),
    sec("Threads and virtual threads", "Threads ו-virtual threads",
      `<p>A classic Java thread is an OS thread with about 1 MB of reserved stack, so services keep a pool of a few hundred. Since Java 21, <strong>virtual threads</strong> are scheduled by the JVM, like goroutines. You write plain blocking code and can have hundreds of thousands.</p>${JAVA_VT}<p>They help when threads <em>wait</em>. They do not make CPU work faster, and your database still accepts the same number of connections, so limit access to it with a semaphore or a pool.</p><blockquote>💡 In Java 21 to 23, blocking inside <code>synchronized</code> pinned the OS thread underneath. Java 24 fixed that, so the 25 LTS release does not have the problem.</blockquote>`,
      `<p>thread קלאסי ב-Java הוא thread של מערכת ההפעלה, עם כ-1 MB של stack שמור. לכן שירות מחזיק pool של כמה מאות. מאז Java 21 יש <strong>virtual threads</strong>, שה-JVM מתזמן בעצמו, כמו goroutines. כותבים קוד חוסם רגיל, ואפשר להחזיק מאות אלפים.</p>${JAVA_VT}<p>הם עוזרים כש-threads <em>מחכים</em>. הם לא מאיצים עבודת CPU, וה-DB עדיין מקבל אותו מספר חיבורים. לכן מגבילים את הגישה אליו עם semaphore או pool.</p><blockquote>💡 בגרסאות Java 21 עד 23, המתנה בתוך <code>synchronized</code> תקעה את ה-thread של מערכת ההפעלה. זה תוקן ב-Java 24, ולכן בגרסת ה-LTS מספר 25 הבעיה לא קיימת.</blockquote>`),
    sec("The JVM and the memory limit", "ה-JVM וה-memory limit",
      `<p>The maximum heap is chosen <strong>at startup</strong>: by default 25% of the container's memory limit. A 2Gi pod gets a 512 MB heap and wastes the rest.</p>${JAVA_OPTS}<p>Don't set 100%. Metaspace, thread stacks, the JIT cache and direct buffers live outside the heap and count toward the limit.</p><table><tr><th>You see</th><th>It means</th></tr><tr><td><code>java.lang.OutOfMemoryError: Java heap space</code></td><td>The heap filled up. The JVM itself complains.</td></tr><tr><td><code>OOMKilled</code>, exit 137, no Java error</td><td>Heap plus everything else passed the limit. The kernel killed it.</td></tr></table><blockquote>⚠️ Raising memory on a running pod (in-place resize) does not grow the heap. The maximum was fixed when the JVM started, so a restart is needed.</blockquote>`,
      `<p>גודל ה-heap המרבי נקבע <strong>בעלייה</strong>: ברירת המחדל היא 25% מה-memory limit של הקונטיינר. pod של 2Gi מקבל heap של 512 MB ומבזבז את השאר.</p>${JAVA_OPTS}<p>לא קובעים 100%. ה-metaspace, ה-stacks של ה-threads, המטמון של ה-JIT ו-direct buffers נמצאים מחוץ ל-heap ונספרים ב-limit.</p><table><tr><th>מה רואים</th><th>מה זה אומר</th></tr><tr><td><code>java.lang.OutOfMemoryError: Java heap space</code></td><td>ה-heap התמלא. ה-JVM עצמו מתלונן.</td></tr><tr><td><code>OOMKilled</code>, קוד 137, בלי שגיאת Java</td><td>ה-heap וכל השאר יחד עברו את ה-limit. ה-kernel הרג את התהליך.</td></tr></table><blockquote>⚠️ הגדלת זיכרון ל-pod שכבר רץ (in-place resize) לא מגדילה את ה-heap. המקסימום נקבע כשה-JVM עלה, ולכן צריך restart.</blockquote>`)
  ],
  handsOn: [
    { cmd: "java -XX:MaxRAMPercentage=75 -XX:+PrintFlagsFinal -version | grep -E 'MaxHeapSize|UseG1GC|UseSerialGC'", what: b("Show the heap size and garbage collector the JVM really chose. Run it inside the container.", "להציג את גודל ה-heap ואת ה-garbage collector שה-JVM באמת בחר. מריצים בתוך הקונטיינר.") },
    { cmd: "jcmd 1 Thread.print | head -40", what: b("Thread dump of PID 1: the first thing to take when a service hangs. Needs a JDK in the image.", "thread dump של PID 1: הדבר הראשון שלוקחים כששירות תקוע. צריך JDK בתוך ה-image.") },
    { cmd: "jcmd 1 GC.heap_info", what: b("Heap used and committed right now.", "כמה heap בשימוש וכמה מוקצה כרגע.") }
  ],
  mnemonic: b("Slow start, fast later, memory decided at birth.", "עולה לאט, רץ מהר, והזיכרון נקבע בלידה."),
  pitfalls: [
    b("Comparing strings or boxed numbers with <code>==</code>. Tests pass with small values and production fails.", "השוואת מחרוזות או מספרים עטופים עם <code>==</code>. הטסטים עוברים עם ערכים קטנים, ובפרודקשן זה נכשל."),
    b("A tight CPU limit on a JVM service: warm-up gets throttled, the probe times out, the pod restarts and warms up again.", "CPU limit נמוך לשירות JVM: החימום נחנק, ה-probe נכשל, ה-pod עולה מחדש ומתחיל להתחמם שוב."),
    b("Setting <code>-Xmx</code> equal to the memory limit. The non-heap part then pushes the process over it.", "קביעת <code>-Xmx</code> שווה ל-memory limit. החלק שמחוץ ל-heap דוחף את התהליך מעבר לו.")
  ],
  interview: [
    { q: b("A Java pod is OOMKilled, but the heap graph never passed 60%. Why?", "pod של Java מקבל OOMKilled, אבל גרף ה-heap לא עבר 60%. למה?"), a: b("The limit counts the whole process: heap, metaspace, thread stacks, JIT cache and direct buffers. I would compare container working set to heap, turn on Native Memory Tracking, look for a growing number of threads or direct buffers, and lower MaxRAMPercentage or raise the limit.", "ה-limit סופר את כל התהליך: heap, metaspace, stacks, מטמון ה-JIT ו-direct buffers. הייתי משווה את ה-working set של הקונטיינר ל-heap, מפעיל Native Memory Tracking, מחפש גידול במספר ה-threads או ב-direct buffers, ואז מוריד את MaxRAMPercentage או מעלה את ה-limit.") },
    { q: b("When do virtual threads help, and when not?", "מתי virtual threads עוזרים, ומתי לא?"), a: b("They help when many requests mostly wait on I/O: a thread per request becomes affordable and the code stays simple. They don't help CPU-bound work, and they remove the accidental limit a pool gave you, so you need an explicit limit before the database.", "הם עוזרים כשהרבה בקשות בעיקר מחכות ל-I/O: אפשר להרשות thread לכל בקשה, והקוד נשאר פשוט. הם לא עוזרים לעבודת CPU. הם גם מסירים את ההגבלה שה-pool נתן במקרה, ולכן צריך הגבלה מפורשת לפני ה-DB.") }
  ],
  quiz: [
    { q: b("A pod has a 4Gi memory limit and no JVM flags. What is the maximum heap?", "ל-pod יש memory limit של 4Gi ואין דגלי JVM. מה ה-heap המרבי?"), options: [b("4 GB", "4 GB"), b("About 3 GB", "בערך 3 GB"), b("About 1 GB", "בערך 1 GB"), b("512 MB always", "תמיד 512 MB")], answer: 2, explain: b("The default is 25% of the container memory.", "ברירת המחדל היא 25% מזיכרון הקונטיינר.") },
    { q: b("Why can a new JVM pod make an HPA on CPU add even more pods?", "למה pod חדש של JVM יכול לגרום ל-HPA לפי CPU להוסיף עוד pods?"), options: [b("JIT compilation burns CPU during warm-up", "קומפילציית JIT שורפת CPU בזמן החימום"), b("The JVM asks the HPA for pods", "ה-JVM מבקש pods מה-HPA"), b("Garbage collection is off at start", "ה-garbage collection כבוי בהתחלה"), b("Requests double at startup", "ה-requests מוכפלים בעלייה")], answer: 0, explain: b("Warm-up raises average CPU without more traffic.", "החימום מעלה את ממוצע ה-CPU בלי שהתעבורה גדלה.") },
    { q: b("What do virtual threads change?", "מה virtual threads משנים?"), options: [b("CPU-bound code gets faster", "קוד כבד ב-CPU נעשה מהיר יותר"), b("Waiting no longer holds an OS thread", "המתנה כבר לא תופסת thread של מערכת ההפעלה"), b("The heap gets bigger", "ה-heap גדל"), b("Databases accept more connections", "ה-DB מקבל יותר חיבורים")], answer: 1, explain: b("The JVM parks the virtual thread and frees the OS thread underneath.", "ה-JVM משהה את ה-virtual thread ומפנה את ה-thread של מערכת ההפעלה.") }
  ],
  related: ["jvm-dotnet-go-web", "pr-garbage-collection", "runtime-threads-in-containers", "lang-scala-essentials", "lang-compare"]
});

G("defer (Go)", "lang-go-basics", "Runs a call when the surrounding function returns, usually for cleanup.", "מריץ קריאה כשהפונקציה חוזרת, בדרך כלל לניקוי.");
G("Receiver (Go)", "lang-go-basics", "The value a Go method belongs to, like this. A pointer receiver can change the original.", "הערך שאליו שייכת מתודה ב-Go, כמו this. receiver שהוא מצביע יכול לשנות את המקור.");
G("Discriminated union", "lang-js-ts-backend", "A type that is one of several shapes, with a field that says which one.", "טיפוס שהוא אחד מכמה מבנים, עם שדה שאומר איזה מהם.");
G("JIT", "lang-java-essentials", "Just-in-time compiler: turns hot bytecode into machine code while the program runs.", "קומפיילר שהופך bytecode חם לקוד מכונה תוך כדי ריצה.", ["JIT compiler"]);
G("JVM warm-up", "lang-java-essentials", "The slower, CPU-hungry first period of a JVM process, before hot code is compiled.", "התקופה הראשונה של תהליך JVM: איטית וצורכת CPU, עד שהקוד החם מקומפל.");
})();
