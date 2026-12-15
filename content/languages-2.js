/* Programming Languages track, part 2: C#/.NET, Scala, and one map that compares all five languages. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he) => INFRA.glossary.push({ term, track: "languages", lesson, def: b(en, he) });

// ------------------------------------------------------------------ C#
const CS_LINQ = pre(`
var wasteful = pods
    .Where(p => p.UsedCpu < p.RequestCpu / 2)
    .Select(p => $"{p.Name}: asks {p.RequestCpu}m, uses {p.UsedCpu}m");

// LINQ is lazy: nothing ran yet
var nums = new List<int> { 1, 2 };
var big = nums.Where(n => n > 1);
nums.Add(3);
big.Count();  // 2: the query ran only now, and saw the 3`);
const CS_REC = pre(`
record Pod(string Name, int RequestCpu, int UsedCpu);

var bigger = pod with { RequestCpu = 900 };   // a changed copy
new Pod("a", 1, 1) == new Pod("a", 1, 1)      // true: records compare values

string Verdict(Pod p) => p switch
{
    { UsedCpu: var u, RequestCpu: var r } when u > r => "under-requested",
    { UsedCpu: < 200 } => "idle",
    _ => "fine"
};

string? team = null;          // the ? says: null is allowed here
int len = team?.Length ?? 0;  // 0, no exception`);
const CS_ASYNC = pre(`
using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(1));
string[] results = await Task.WhenAll(
    pods.Select(p => CheckAsync(p, cts.Token)));

static async Task<string> CheckAsync(Pod p, CancellationToken ct)
{
    await Task.Delay(50, ct);  // the thread goes back to the pool while waiting
    return p.Name + " ok";
}`);
INFRA.lessons.push({
  id: "lang-csharp-essentials", track: "languages", order: 4, icon: "🟪", level: 2, minutes: 11, tags: ["dotnet"],
  title: b("C# and .NET Essentials for Infra Engineers", "C# ו-.NET למהנדסי תשתיות: מה שצריך לדעת"),
  tldr: b("C# runs on the .NET runtime, which compiles to machine code on the fly, much like Java. What stands out is async/await over a shared thread pool, LINQ queries that run only when you read them, and null checks in the compiler. The classic production failure is blocking on async code until the pool starves.",
          "C# רצה על ה-runtime של .NET, שמקמפל לקוד מכונה תוך כדי ריצה, בדומה ל-Java. מה שבולט בה: async/await מעל thread pool משותף, שאילתות LINQ שרצות רק כשקוראים את התוצאה, ובדיקת null בקומפיילר. התקלה הקלאסית בפרודקשן היא המתנה חוסמת לקוד async, עד שה-pool נגמר."),
  analogy: b("The thread pool is a taxi rank. With await, the passenger goes shopping and the taxi serves others. With .Result, the taxi waits outside with the meter running. After a few of those there are no taxis left, though nobody is driving.",
             "ה-thread pool הוא תחנת מוניות. עם await הנוסע יורד לקניות והמונית משרתת אחרים. עם .Result המונית מחכה בחוץ והמונה רץ. אחרי כמה כאלה לא נשארו מוניות, למרות שאף אחת לא נוסעת."),
  sections: [
    sec("The runtime and its versions", "ה-runtime והגרסאות",
      `<p>C# compiles to IL, and the runtime (CLR) JIT-compiles it. Tiered compilation starts quickly and optimizes hot code later. <strong>Native AOT</strong> skips the JIT: a small binary and a fast start, with limits on reflection.</p><p>A new version ships every November. Even numbers are <strong>LTS</strong> with three years of support (.NET 10). Odd numbers get two years (.NET 11, November 2026, with C# 15).</p><p>.NET Framework 4.x is the old, Windows-only product. Seeing it usually means Windows nodes or a migration.</p>`,
      `<p>השפה C# מתקמפלת ל-IL, וה-runtime (שנקרא CLR) מקמפל אותו ב-JIT. הקומפילציה מדורגת: עלייה מהירה, ואופטימיזציה של הקוד החם בהמשך. <strong>Native AOT</strong> מוותר על ה-JIT: קובץ קטן ועלייה מהירה, עם מגבלות על reflection.</p><p>גרסה חדשה יוצאת בכל נובמבר. מספר זוגי הוא <strong>LTS</strong> עם שלוש שנות תמיכה, כמו .NET 10. מספר אי-זוגי מקבל שנתיים, כמו .NET 11 מנובמבר 2026, שמגיע עם C# 15.</p><p>המוצר הישן הוא .NET Framework 4.x, והוא רץ רק על Windows. אם פגשת אותו, כנראה יש גם Windows nodes או מיגרציה בדרך.</p>`),
    sec("Records, patterns and null", "Records, patterns ו-null",
      `${CS_REC}<p>With <code>&lt;Nullable&gt;enable&lt;/Nullable&gt;</code> the compiler warns when you might use a null. They are warnings, not runtime checks, so JSON from outside can still put null in a non-null field.</p><p>C# 15 adds <code>union</code> types: a closed set of cases that a <code>switch</code> must cover in full.</p>`,
      `${CS_REC}<p>עם <code>&lt;Nullable&gt;enable&lt;/Nullable&gt;</code> הקומפיילר מזהיר כשאתה עלול להשתמש ב-null. אלה אזהרות ולא בדיקות בזמן ריצה. לכן JSON מבחוץ עדיין יכול להכניס null לשדה שלא אמור לקבל אותו.</p><p>בגרסה C# 15 נוסף הטיפוס <code>union</code>: קבוצה סגורה של מקרים, ו-<code>switch</code> חייב לכסות את כולם.</p>`),
    sec("LINQ: queries that run later", "LINQ: שאילתות שרצות אחר כך",
      `${CS_LINQ}<p>On a list this is a surprise. On a database (Entity Framework) it is a bill: the query becomes SQL and runs <strong>each time</strong> you enumerate it. Call <code>ToListAsync()</code> once, and filter before it, not after.</p>`,
      `${CS_LINQ}<p>ברשימה זו הפתעה. מול DB, עם Entity Framework, זה עולה כסף: השאילתה הופכת ל-SQL ורצה <strong>בכל פעם</strong> שעוברים עליה. קוראים ל-<code>ToListAsync()</code> פעם אחת, ומסננים לפניו ולא אחריו.</p>`),
    sec("async/await and thread pool starvation", "async/await ו-thread pool starvation",
      `${CS_ASYNC}<p><code>.Result</code> and <code>.Wait()</code> hold a pool thread while it does nothing. Under load every thread waits for work that needs a free thread. The pool adds threads slowly, so the service looks frozen with <strong>low CPU</strong>.</p><p>The signature: latency in seconds, CPU near idle, and a thread pool queue that keeps growing. The fix is async all the way down, not a bigger pool.</p>`,
      `${CS_ASYNC}<p>הקריאות <code>.Result</code> ו-<code>.Wait()</code> תופסות thread מה-pool בזמן שהוא לא עושה כלום. תחת עומס, כל ה-threads מחכים לעבודה שצריכה thread פנוי. ה-pool מוסיף threads לאט, ולכן השירות נראה קפוא עם <strong>CPU נמוך</strong>.</p><p>כך מזהים: latency של שניות, CPU כמעט בטל, ותור של ה-thread pool שרק גדל. התיקון הוא async לכל האורך, ולא pool גדול יותר.</p>`),
    sec("In a container", "בתוך קונטיינר",
      `<ul><li><strong>Heap:</strong> inside a memory limit the GC heap is capped at 75% of it by default, friendlier than Java's 25%.</li><li><strong>Server GC</strong> (the ASP.NET Core default with more than one CPU) is fast but keeps more memory. .NET 9 and later adapt the heap size to the load. For small pods you can set <code>DOTNET_gcServer=0</code>.</li><li><strong>Shutdown:</strong> the generic host turns <code>SIGTERM</code> into a cancellation token and waits up to 30 seconds by default, the same as Kubernetes' grace period. Make yours shorter than the pod's.</li><li><strong>Images:</strong> use <code>aspnet</code>, not <code>sdk</code>, at runtime. Chiseled images have no shell and run as non-root.</li></ul>`,
      `<ul><li><strong>Heap:</strong> כשיש memory limit, ה-heap של ה-GC מוגבל ל-75% ממנו כברירת מחדל. זה נדיב יותר מ-25% של Java.</li><li><strong>Server GC</strong>, ברירת המחדל של ASP.NET Core כשיש יותר מ-CPU אחד, מהיר אבל מחזיק יותר זיכרון. מגרסה .NET 9 גודל ה-heap מתאים את עצמו לעומס. ל-pods קטנים אפשר להגדיר <code>DOTNET_gcServer=0</code>.</li><li><strong>כיבוי:</strong> ה-host הופך <code>SIGTERM</code> ל-cancellation token ומחכה עד 30 שניות כברירת מחדל, בדיוק כמו ה-grace period של Kubernetes. כדאי שהזמן שלך יהיה קצר מזה של ה-pod.</li><li><strong>Images:</strong> בזמן ריצה משתמשים ב-<code>aspnet</code> ולא ב-<code>sdk</code>. ב-images מסוג chiseled אין shell, והם לא רצים כ-root.</li></ul>`)
  ],
  handsOn: [
    { cmd: "dotnet new console -o demo && dotnet run --project demo", what: b("A working program in two commands.", "תוכנית עובדת בשתי פקודות.") },
    { cmd: "dotnet-counters monitor -p 1 --counters System.Runtime", what: b("Live thread pool queue, GC heap and exceptions. Look here first when CPU is low and latency is high.", "תור ה-thread pool, ה-GC heap וה-exceptions בזמן אמת. זה המקום הראשון לבדוק כשה-CPU נמוך וה-latency גבוה.") },
    { cmd: "dotnet-dump collect -p 1", what: b("Take a memory dump, then inspect it with <code>dotnet-dump analyze</code>.", "לקיחת memory dump. אחר כך בודקים אותו עם <code>dotnet-dump analyze</code>.") }
  ],
  mnemonic: b("await frees the taxi, .Result keeps the meter running.", "עם await המונית פנויה, עם .Result המונה רץ."),
  pitfalls: [
    b("<code>async void</code>: nobody can await it, and an exception inside it crashes the process. Return <code>Task</code>.", "שימוש ב-<code>async void</code>: אי אפשר לחכות לו, ו-exception בתוכו מפיל את התהליך. מחזירים <code>Task</code>."),
    b("Creating a <code>new HttpClient()</code> per request exhausts sockets. Use <code>IHttpClientFactory</code> or one shared client.", "יצירת <code>new HttpClient()</code> בכל בקשה גומרת את ה-sockets. משתמשים ב-<code>IHttpClientFactory</code> או ב-client משותף אחד."),
    b("Injecting a scoped service (a DbContext) into a singleton: it lives forever and is shared between requests.", "הזרקת שירות scoped, כמו DbContext, לתוך singleton: הוא חי לנצח ומשותף לכל הבקשות.")
  ],
  interview: [
    { q: b("An ASP.NET service has 5-second latency at 10% CPU. What do you check?", "לשירות ASP.NET יש latency של 5 שניות ב-10% CPU. מה בודקים?"), a: b("Low CPU with high latency means waiting. I check thread pool queue length and thread count for starvation, then dependency latency and the connection pool. If it is starvation, a dump shows many threads stuck in .Result or .Wait(), and I make that path async.", "CPU נמוך עם latency גבוה אומר שמחכים למשהו. אני בודק את אורך התור של ה-thread pool ואת מספר ה-threads כדי לזהות starvation, ואחר כך את התלויות ואת ה-connection pool. אם זו starvation, ה-dump יראה הרבה threads תקועים בתוך .Result או .Wait(), ואני הופך את המסלול הזה ל-async.") },
    { q: b("How is C# different from Java for someone running it?", "במה C# שונה מ-Java מבחינת מי שמריץ אותה?"), a: b("Very similar: JIT, GC, warm-up. The differences I care about are the default heap (75% of the limit in .NET, 25% in Java), concurrency (async/await on a small pool versus virtual threads), and that old .NET Framework needs Windows nodes.", "מאוד דומה: JIT, GC וחימום. מה שחשוב לי הוא ה-heap בברירת מחדל (75% מה-limit ב-.NET לעומת 25% ב-Java), המקביליות (async/await על pool קטן לעומת virtual threads), והעובדה שגרסת .NET Framework הישנה צריכה Windows nodes.") }
  ],
  quiz: [
    { q: b("What does <code>var q = list.Where(x =&gt; x &gt; 1);</code> do on that line?", "מה קורה בשורה <code>var q = list.Where(x =&gt; x &gt; 1);</code>?"), options: [b("Filters and copies the list", "מסנן ומעתיק את הרשימה"), b("Only describes the query", "רק מתאר את השאילתה"), b("Removes items from the list", "מוחק פריטים מהרשימה"), b("Runs on another thread", "רץ ב-thread אחר")], answer: 1, explain: b("LINQ is lazy. It runs when you enumerate or call ToList().", "LINQ הוא עצל. הוא רץ כשעוברים על התוצאה או קוראים ל-ToList().") },
    { q: b("What is the sign of thread pool starvation?", "מה הסימן ל-thread pool starvation?"), options: [b("High CPU, low latency", "CPU גבוה, latency נמוך"), b("OOMKilled", "סטטוס OOMKilled"), b("Low CPU, high latency, a growing work queue", "CPU נמוך, latency גבוה ותור עבודה שגדל"), b("Many HTTP 404s", "הרבה תשובות HTTP 404")], answer: 2, explain: b("Threads are blocked waiting, not computing.", "ה-threads חסומים בהמתנה, לא מחשבים.") },
    { q: b("Which release has three years of support?", "לאיזו גרסה יש שלוש שנות תמיכה?"), options: [b(".NET 10", ".NET 10"), b(".NET 11", ".NET 11"), b(".NET 9", ".NET 9"), b("All of them", "לכולן")], answer: 0, explain: b("Even-numbered releases are LTS.", "גרסאות זוגיות הן LTS.") }
  ],
  related: ["jvm-dotnet-go-web", "pr-async-await", "pr-garbage-collection", "lang-java-essentials", "lang-compare"]
});

// ------------------------------------------------------------------ Scala
const SC_CORE = pre(`
case class Pod(name: String, requestCpu: Int, usedCpu: Int)

val pod    = Pod("api", 500, 100)           // val: cannot be reassigned
val bigger = pod.copy(requestCpu = 900)     // a changed copy

def verdict(p: Pod): String = p match
  case Pod(_, req, used) if used > req => "under-requested"
  case Pod(_, _, used) if used < 200   => "idle"
  case _                               => "fine"`);
const SC_OPT = pre(`
def parseCpu(s: String): Either[String, Int] =
  s.stripSuffix("m").toIntOption.toRight(s"bad cpu: $s")

val total = for
  a <- parseCpu("250m")
  b <- parseCpu("500m")
yield a + b                 // Right(750); the first Left stops the chain`);
const SC_GIVEN = pre(`
trait Codec[A]:
  def encode(a: A): String

given Codec[Int] with
  def encode(a: Int): String = a.toString

def send[A](a: A)(using c: Codec[A]): Unit = println(c.encode(a))

send(42)   // the compiler finds the Codec[Int] and passes it in`);
const SC_SPARK = pre(`
spark-submit \\
  --master k8s://https://$API_SERVER \\
  --deploy-mode cluster \\
  --class com.example.Job \\
  --conf spark.executor.instances=10 \\
  --conf spark.executor.memory=8g \\
  --conf spark.executor.memoryOverheadFactor=0.2 \\
  --conf spark.kubernetes.container.image=$IMAGE \\
  local:///opt/app/job.jar`);
INFRA.lessons.push({
  id: "lang-scala-essentials", track: "languages", order: 5, icon: "🔴", level: 2, minutes: 10, tags: ["jvm", "data-pipelines"],
  title: b("Scala Essentials: Read It, and Run the Spark Jobs Behind It", "Scala למהנדסי תשתיות: לקרוא אותה, ולהריץ את Spark שמאחוריה"),
  tldr: b("Scala is a JVM language that mixes objects with functional programming: immutable values, pattern matching, and Option or Either instead of null and exceptions. You meet it mostly through Spark, where the infra questions are version matching and executor memory.",
          "Scala היא שפת JVM שמשלבת אובייקטים עם תכנות פונקציונלי: ערכים שלא משתנים, pattern matching, ו-Option או Either במקום null ו-exceptions. פוגשים אותה בעיקר דרך Spark, ושם שאלות התשתית הן התאמת גרסאות וזיכרון של executors."),
  analogy: b("Scala is Java's engine with a different cockpit. The same fuel (the JVM) and the same roads (Java libraries), but the pilot describes the destination more than each turn of the wheel.",
             "Scala היא המנוע של Java עם תא טייס אחר. אותו דלק (ה-JVM) ואותן דרכים (ספריות Java), אבל הטייס מתאר את היעד יותר מאשר כל סיבוב של ההגה."),
  sections: [
    sec("The syntax you need", "התחביר שצריך",
      `${SC_CORE}<p>A <code>case class</code> is like a Java record. There is no <code>return</code>: the last expression is the value. Scala 3 allows indentation instead of braces, while Scala 2 code uses <code>{ }</code>.</p>`,
      `${SC_CORE}<p><code>case class</code> דומה ל-record של Java. אין צורך ב-<code>return</code>: הביטוי האחרון הוא הערך. ב-Scala 3 אפשר להשתמש בהזחה במקום סוגריים, ובקוד של Scala 2 תראה <code>{ }</code>.</p>`),
    sec("Option, Either and for", "Option, Either ו-for",
      `<p><code>Option</code> is "a value or nothing". <code>Either</code> is "an error (<code>Left</code>) or a value (<code>Right</code>)". Failure is in the type, so the caller cannot miss it.</p>${SC_OPT}<p>This <code>for</code> is not a loop. It chains steps and stops at the first failure, like a series of <code>if err != nil</code> in Go written once.</p>`,
      `<p><code>Option</code> אומר "ערך או כלום". <code>Either</code> אומר "שגיאה (<code>Left</code>) או ערך (<code>Right</code>)". הכישלון הוא חלק מהטיפוס, ולכן אי אפשר לפספס אותו.</p>${SC_OPT}<p>ה-<code>for</code> הזה הוא לא לולאה. הוא משרשר צעדים ועוצר בכישלון הראשון, כמו סדרה של <code>if err != nil</code> ב-Go שנכתבה פעם אחת.</p>`),
    sec("Traits, given and using", "Traits, given ו-using",
      `<p>A <code>trait</code> is an interface that may contain code. <code>given</code> and <code>using</code> let the compiler supply an argument by its type. In Scala 2 both are called <code>implicit</code>.</p>${SC_GIVEN}<p>When you can't tell where a value comes from, it is probably this. Most IDEs can show these hidden arguments.</p>`,
      `<p><code>trait</code> הוא interface שיכול להכיל גם קוד. המילים <code>given</code> ו-<code>using</code> מאפשרות לקומפיילר לספק ארגומנט לפי הטיפוס שלו. ב-Scala 2 שתיהן נקראות <code>implicit</code>.</p>${SC_GIVEN}<p>כשלא ברור מאיפה הגיע ערך, כנראה שזו הסיבה. רוב ה-IDEs יודעים להציג את הארגומנטים הנסתרים האלה.</p>`),
    sec("Versions: the usual source of pain", "גרסאות: המקור הרגיל לכאב",
      `<p>Libraries are published per Scala version, and the suffix shows it: <code>spark-sql_2.13</code>. Mixing <code>_2.12</code> and <code>_2.13</code> fails at compile time, or at runtime with <code>NoSuchMethodError</code>.</p><ul><li><strong>Spark 4</strong> uses Scala 2.13. Spark 3 had releases for both 2.12 and 2.13.</li><li><strong>Scala 3</strong> has a new LTS line, 3.9, which needs JDK 17 or later. 3.3 was the LTS before it.</li><li><strong>Akka</strong>, the actor toolkit, left open source in 2022. <strong>Apache Pekko</strong> is the open-source fork.</li></ul>`,
      `<p>ספריות מתפרסמות לכל גרסת Scala בנפרד, והסיומת מראה לאיזו: <code>spark-sql_2.13</code>. ערבוב של <code>_2.12</code> עם <code>_2.13</code> נכשל בקומפילציה, או בזמן ריצה עם <code>NoSuchMethodError</code>.</p><ul><li><strong>Spark 4</strong> משתמש ב-Scala 2.13. ל-Spark 3 היו גרסאות גם ל-2.12 וגם ל-2.13.</li><li><strong>ל-Scala 3</strong> יש קו LTS חדש, 3.9, שדורש JDK 17 ומעלה. לפניו ה-LTS היה 3.3.</li><li><strong>Akka</strong>, ספריית ה-actors, הפסיקה להיות קוד פתוח ב-2022. <strong>Apache Pekko</strong> הוא ה-fork הפתוח.</li></ul>`),
    sec("Spark on Kubernetes", "Spark על Kubernetes",
      `<p><code>spark-submit</code> creates a <strong>driver</strong> pod, which asks the API server for <strong>executor</strong> pods.</p>${SC_SPARK}<p>The executor pod's memory is <em>heap + overhead</em>. The overhead defaults to 10% with a 384 MiB minimum (40% for Python jobs). With 8g and 0.2 the pod asks for about 9.6g.</p><blockquote>💡 An executor that ends with exit 137 usually needs more <strong>overhead</strong>, not more heap: network buffers and Python workers live outside the heap. Executors suit spot nodes. The driver does not, because losing it loses the whole job.</blockquote>`,
      `<p>הפקודה <code>spark-submit</code> יוצרת pod של <strong>driver</strong>, והוא מבקש מה-API server ליצור pods של <strong>executors</strong>.</p>${SC_SPARK}<p>הזיכרון של ה-pod הוא <em>heap ועוד overhead</em>. ברירת המחדל ל-overhead היא 10%, עם מינימום של 384 MiB, ו-40% ל-jobs של Python. עם 8g ו-0.2 ה-pod מבקש בערך 9.6g.</p><blockquote>💡 executor שנגמר עם קוד 137 צריך בדרך כלל יותר <strong>overhead</strong> ולא יותר heap, כי buffers של רשת ותהליכי Python נמצאים מחוץ ל-heap. ה-executors מתאימים ל-spot nodes. ה-driver לא, כי אם הוא נופל כל ה-job נופל.</blockquote>`)
  ],
  handsOn: [
    { cmd: "scala-cli run Hello.scala", what: b("Run one file with no project. Good for trying the snippets above.", "הרצת קובץ אחד בלי פרויקט. מתאים לניסוי הקטעים שלמעלה.") },
    { cmd: "sbt dependencyTree | grep -E '_2\\.1[23]'", what: b("Find libraries built for different Scala versions.", "למצוא ספריות שנבנו לגרסאות Scala שונות.") },
    { cmd: "kubectl get pods -l spark-role=executor -o wide", what: b("List the executors of Spark jobs, and the nodes they landed on.", "רשימת ה-executors של Spark, ועל אילו nodes הם נחתו.") }
  ],
  mnemonic: b("val, match, Option: it doesn't change, it must fit, it may be missing.", "val, match, Option: לא משתנה, חייב להתאים, אולי חסר."),
  pitfalls: [
    b("Calling <code>.get</code> on an <code>Option</code> brings the null crash back. Use <code>getOrElse</code> or <code>match</code>.", "קריאה ל-<code>.get</code> על <code>Option</code> מחזירה את קריסת ה-null. משתמשים ב-<code>getOrElse</code> או ב-<code>match</code>."),
    b("Calling <code>collect()</code> in Spark pulls the whole dataset into the driver, and the driver runs out of memory.", "קריאה ל-<code>collect()</code> ב-Spark מושכת את כל הנתונים ל-driver, והזיכרון שלו נגמר."),
    b("Shipping a different Scala or Spark version in the jar than the one on the cluster. Mark Spark as <code>provided</code>.", "גרסת Scala או Spark בתוך ה-jar ששונה ממה שיש ב-cluster. מסמנים את Spark בתור <code>provided</code>.")
  ],
  interview: [
    { q: b("Why would a team choose Scala over Java today?", "למה שצוות יבחר היום ב-Scala ולא ב-Java?"), a: b("Mostly for Spark and for functional design with strong types. Modern Java took records, sealed types and pattern matching, so the gap is smaller. The costs are slower compilation, binary compatibility between versions and hiring.", "בעיקר בשביל Spark, ובשביל עיצוב פונקציונלי עם טיפוסים חזקים. Java מודרנית כבר קיבלה records, sealed types ו-pattern matching, אז הפער קטן יותר. המחיר הוא קומפילציה איטית, תאימות בינארית בין גרסאות וגיוס.") },
    { q: b("Spark executors keep getting OOMKilled. How do you approach it?", "executors של Spark מקבלים OOMKilled שוב ושוב. איך ניגשים לזה?"), a: b("First separate a Java heap error from an exit 137. For 137 I raise the memory overhead. For heap I look for skew: one partition far bigger than the others. More partitions, or adaptive query execution, is usually better than a bigger executor.", "קודם מפרידים בין שגיאת heap של Java לבין קוד יציאה 137. ב-137 אני מעלה את ה-overhead. ב-heap אני מחפש skew, כלומר partition אחד גדול בהרבה מהאחרים. לרוב עדיף יותר partitions או adaptive query execution על פני executor גדול יותר.") }
  ],
  quiz: [
    { q: b("What does the suffix in <code>spark-sql_2.13</code> mean?", "מה אומרת הסיומת ב-<code>spark-sql_2.13</code>?"), options: [b("The Spark version", "גרסת Spark"), b("The Scala version it was built for", "גרסת Scala שעבורה נבנתה"), b("The JDK version", "גרסת JDK"), b("A patch number", "מספר תיקון")], answer: 1, explain: b("Scala 2.12 and 2.13 are not binary compatible.", "הגרסאות 2.12 ו-2.13 לא תואמות בינארית.") },
    { q: b("What does <code>Either[String, Int]</code> say?", "מה אומר <code>Either[String, Int]</code>?"), options: [b("A pair of String and Int", "זוג של String ו-Int"), b("A map", "מבנה map"), b("An error String or an Int value", "שגיאה מסוג String או ערך מסוג Int"), b("A nullable Int", "Int שיכול להיות null")], answer: 2, explain: b("By convention Left is the error and Right is the value.", "לפי המוסכמה, Left הוא השגיאה ו-Right הוא הערך.") },
    { q: b("An executor with a healthy Java heap dies with exit 137. What do you raise first?", "executor עם heap תקין מת עם קוד 137. מה מעלים קודם?"), options: [b("Memory overhead", "את ה-memory overhead"), b("The number of CPUs", "את מספר ה-CPUs"), b("Driver memory", "את הזיכרון של ה-driver"), b("The number of replicas", "את מספר ה-replicas")], answer: 0, explain: b("The kernel counts off-heap memory too.", "ה-kernel סופר גם זיכרון שמחוץ ל-heap.") }
  ],
  related: ["lang-java-essentials", "pr-big-data", "data-stream-processing", "pr-garbage-collection", "lang-compare"]
});

// ------------------------------------------------------------------ Compare
INFRA.lessons.push({
  id: "lang-compare", track: "languages", order: 6, icon: "🗺️", level: 2, minutes: 9, tags: ["golang", "javascript", "jvm", "dotnet"],
  title: b("Go vs JavaScript vs Java vs C# vs Scala: One Map", "מפה אחת לחמש שפות: Go, JavaScript, Java, C# ו-Scala"),
  tldr: b("Compare languages with five questions: how does failure look, what does waiting cost, what is shared between tasks, who decides the memory, and what ships in the image. The answers explain most production behaviour, and let you carry knowledge from the language you know.",
          "משווים שפות עם חמש שאלות: איך נראה כישלון, כמה עולה לחכות, מה משותף בין משימות, מי מחליט על הזיכרון, ומה נכנס ל-image. התשובות מסבירות את רוב ההתנהגות בפרודקשן, ומאפשרות להעביר ידע מהשפה שאתה כבר מכיר."),
  analogy: b("Renting a car in a new country: the pedals are the same, but you check which side they drive on, what the signs mean and which fuel it takes. Five questions, and you can drive.",
             "כמו לשכור רכב במדינה חדשה: הדוושות אותו דבר, אבל בודקים באיזה צד נוסעים, מה אומרים השלטים ואיזה דלק צריך. חמש שאלות ואפשר לנסוע."),
  sections: [
    sec("How failure and 'nothing' look", "איך נראים כישלון ו'אין ערך'",
      `<table><tr><th></th><th>Failure</th><th>No value</th></tr><tr><td><strong>Go</strong></td><td>returned <code>error</code></td><td><code>nil</code>, zero values</td></tr><tr><td><strong>TypeScript</strong></td><td>exception, rejected promise</td><td><code>undefined</code> and <code>null</code></td></tr><tr><td><strong>Java</strong></td><td>checked and unchecked exceptions</td><td><code>null</code>, <code>Optional</code></td></tr><tr><td><strong>C#</strong></td><td>unchecked exceptions</td><td><code>null</code>, with <code>string?</code> warnings</td></tr><tr><td><strong>Scala</strong></td><td><code>Either</code>, <code>Try</code>, exceptions</td><td><code>Option</code></td></tr></table><p>In review, ask where a failure can disappear: an ignored <code>err</code> in Go, a promise nobody awaits in JavaScript, an empty <code>catch</code> in Java and C#.</p>`,
      `<table><tr><th></th><th>כישלון</th><th>אין ערך</th></tr><tr><td><strong>Go</strong></td><td>מוחזר <code>error</code></td><td><code>nil</code>, ערכי אפס</td></tr><tr><td><strong>TypeScript</strong></td><td>exception, או promise שנדחה</td><td><code>undefined</code> וגם <code>null</code></td></tr><tr><td><strong>Java</strong></td><td>checked ו-unchecked exceptions</td><td><code>null</code>, <code>Optional</code></td></tr><tr><td><strong>C#</strong></td><td>unchecked exceptions</td><td><code>null</code>, עם אזהרות על <code>string?</code></td></tr><tr><td><strong>Scala</strong></td><td><code>Either</code>, <code>Try</code>, exceptions</td><td><code>Option</code></td></tr></table><p>ב-code review שואלים איפה כישלון יכול להיעלם: <code>err</code> שהתעלמו ממנו ב-Go, promise שאף אחד לא מחכה לו ב-JavaScript, או <code>catch</code> ריק ב-Java וב-C#.</p>`),
    sec("What waiting costs, and what is shared", "כמה עולה לחכות, ומה משותף",
      `<table><tr><th></th><th>Unit of work</th><th>Runs in parallel?</th><th>Cancel with</th></tr><tr><td><strong>Go</strong></td><td>goroutine</td><td>yes</td><td><code>context</code></td></tr><tr><td><strong>Node</strong></td><td>promise on one thread</td><td>no, only I/O</td><td><code>AbortSignal</code></td></tr><tr><td><strong>Java</strong></td><td>thread or virtual thread</td><td>yes</td><td>interrupt</td></tr><tr><td><strong>C#</strong></td><td><code>Task</code> on a thread pool</td><td>yes</td><td><code>CancellationToken</code></td></tr><tr><td><strong>Scala</strong></td><td><code>Future</code>, actor, fiber</td><td>yes</td><td>depends on the library</td></tr></table><p>The biggest shift from Node: in the other four, two requests can touch the same variable at the same instant. A plain map shared between handlers is fine in Node, and a crash or a corrupted value elsewhere.</p>`,
      `<table><tr><th></th><th>יחידת עבודה</th><th>רץ במקביל?</th><th>ביטול</th></tr><tr><td><strong>Go</strong></td><td>goroutine</td><td>כן</td><td><code>context</code></td></tr><tr><td><strong>Node</strong></td><td>promise על thread אחד</td><td>לא, רק ה-I/O</td><td><code>AbortSignal</code></td></tr><tr><td><strong>Java</strong></td><td>thread או virtual thread</td><td>כן</td><td>interrupt</td></tr><tr><td><strong>C#</strong></td><td><code>Task</code> על thread pool</td><td>כן</td><td><code>CancellationToken</code></td></tr><tr><td><strong>Scala</strong></td><td><code>Future</code>, actor או fiber</td><td>כן</td><td>תלוי בספרייה</td></tr></table><p>השינוי הכי גדול למי שבא מ-Node: בארבע האחרות, שתי בקשות יכולות לגעת באותו משתנה באותו רגע. map רגיל שמשותף בין handlers עובד ב-Node. בשפות האחרות הוא גורם לקריסה או לערך שגוי.</p>`),
    sec("What it does in a container", "מה קורה בתוך קונטיינר",
      `<table><tr><th></th><th>Start</th><th>Memory default</th><th>In the image</th></tr><tr><td><strong>Go</strong></td><td>milliseconds</td><td>no cap, set <code>GOMEMLIMIT</code></td><td>one static binary</td></tr><tr><td><strong>Node</strong></td><td>under a second</td><td>V8 heap cap, set <code>--max-old-space-size</code></td><td>runtime and <code>node_modules</code></td></tr><tr><td><strong>Java, Scala</strong></td><td>seconds, then warm-up</td><td>heap is 25% of the limit</td><td>JRE and jars</td></tr><tr><td><strong>C#</strong></td><td>about a second</td><td>heap is up to 75% of the limit</td><td>.NET runtime and dlls</td></tr></table><blockquote>💡 This table is also an autoscaling table. Slow-starting services need spare capacity or earlier scaling. Fast ones can follow the traffic. Start times are typical, so measure your own.</blockquote>`,
      `<table><tr><th></th><th>עלייה</th><th>זיכרון בברירת מחדל</th><th>מה יש ב-image</th></tr><tr><td><strong>Go</strong></td><td>אלפיות שנייה</td><td>אין תקרה, מגדירים <code>GOMEMLIMIT</code></td><td>קובץ סטטי אחד</td></tr><tr><td><strong>Node</strong></td><td>פחות משנייה</td><td>יש תקרה ל-heap של V8, מגדירים <code>--max-old-space-size</code></td><td>ה-runtime ו-<code>node_modules</code></td></tr><tr><td><strong>Java, Scala</strong></td><td>שניות, ואז חימום</td><td>ה-heap הוא 25% מה-limit</td><td>JRE ו-jars</td></tr><tr><td><strong>C#</strong></td><td>בערך שנייה</td><td>ה-heap הוא עד 75% מה-limit</td><td>ה-runtime של .NET ו-dlls</td></tr></table><blockquote>💡 זו גם טבלה של autoscaling. שירות שעולה לאט צריך קיבולת פנויה, או scaling מוקדם יותר. שירות מהיר יכול לעקוב אחרי התעבורה. זמני העלייה הם טיפוסיים, אז מדוד את שלך.</blockquote>`),
    sec("Choosing, and saying you don't know one yet", "לבחור, ולומר שאתה עוד לא מכיר שפה",
      `<ul><li><strong>Go:</strong> controllers, CLIs, proxies, agents.</li><li><strong>TypeScript:</strong> APIs that mostly wait on I/O, shared code with the frontend, internal tools.</li><li><strong>Java, C#:</strong> large business systems, rich libraries, big teams.</li><li><strong>Scala:</strong> Spark and data platforms.</li></ul><p>The team's existing language usually beats a small technical advantage.</p><p>When asked about a language you haven't used in production, say so, then map it: "I haven't shipped Go. I know the model from TypeScript and C#: explicit errors instead of exceptions, context like a CancellationToken. What I would watch for is real parallelism and nil inside interfaces."</p>`,
      `<ul><li><strong>Go:</strong> controllers, כלי CLI, proxies ו-agents.</li><li><strong>TypeScript:</strong> ממשקי API שבעיקר מחכים ל-I/O, קוד משותף עם ה-frontend, כלים פנימיים.</li><li><strong>Java, C#:</strong> מערכות עסקיות גדולות, ספריות עשירות, צוותים גדולים.</li><li><strong>Scala:</strong> עבודה עם Spark ופלטפורמות נתונים.</li></ul><p>לרוב השפה שהצוות כבר מכיר מנצחת יתרון טכני קטן.</p><p>כששואלים על שפה שלא השתמשת בה בפרודקשן, אומרים את זה ואז ממפים: "לא העליתי Go לפרודקשן. את המודל אני מכיר מ-TypeScript ומ-C#: שגיאות מפורשות במקום exceptions, ו-context כמו CancellationToken. הייתי נזהר ממקביליות אמיתית ומ-nil בתוך interface."</p>`)
  ],
  handsOn: [
    { cmd: "docker images --format '{{.Repository}}\\t{{.Size}}'", what: b("Compare the image sizes of services in different languages.", "להשוות את גודל ה-images של שירותים בשפות שונות.") },
    { cmd: "kubectl get pod POD -o jsonpath='{.status.startTime}{\"\\n\"}{.status.conditions[?(@.type==\"Ready\")].lastTransitionTime}{\"\\n\"}'", what: b("Start time, then ready time: the gap is how long this service really needs to scale.", "קודם זמן ההתחלה ואחריו הזמן שבו ה-pod היה מוכן. ההפרש הוא הזמן שהשירות באמת צריך כדי לגדול.") }
  ],
  mnemonic: b("Five questions: Fail, Wait, Share, Memory, Ship.", "חמש שאלות: איך נכשלים, כמה עולה לחכות, מה משותף, מי קובע זיכרון, מה נארז."),
  pitfalls: [
    b("Copying one memory setting to every service. 75% is right for Java's heap and meaningless for Go.", "העתקת הגדרת זיכרון אחת לכל השירותים. הערך 75% מתאים ל-heap של Java ולא אומר כלום ב-Go."),
    b("Choosing by a benchmark. Most services wait on a database, so the language changes little there.", "בחירה לפי benchmark. רוב השירותים מחכים ל-DB, ושם השפה משנה מעט.")
  ],
  interview: [
    { q: b("You move a service from Node to Go. What new class of bugs should the team expect?", "מעבירים שירות מ-Node ל-Go. לאיזה סוג חדש של באגים הצוות צריך להתכונן?"), a: b("Data races. In Node, code between two awaits is never interrupted. In Go, handlers run in parallel, so shared maps and counters need a mutex, a channel or atomics. Run tests with -race. Also goroutine leaks, because nothing stops one unless you cancel it.", "בעיקר data races. ב-Node, קוד בין שני awaits לא נקטע אף פעם. ב-Go ה-handlers רצים במקביל, ולכן maps ומונים משותפים צריכים mutex, channel או atomics. מריצים טסטים עם -race. בנוסף, goroutine leaks, כי שום דבר לא עוצר goroutine אם לא מבטלים אותה.") }
  ],
  quiz: [
    { q: b("Which pair plays the same role?", "איזה זוג ממלא אותו תפקיד?"), options: [b("Go channel and C# record", "channel ב-Go ו-record ב-C#"), b("Go context and C# CancellationToken", "context ב-Go ו-CancellationToken ב-C#"), b("Java record and goroutine", "record ב-Java ו-goroutine"), b("Scala Option and a thread", "Option ב-Scala ו-thread")], answer: 1, explain: b("Both carry cancellation and a deadline through the calls.", "שניהם מעבירים ביטול ו-deadline לאורך הקריאות.") },
    { q: b("Where is a plain shared map safe between request handlers, without a lock?", "איפה map רגיל משותף בטוח בין handlers, בלי מנעול?"), options: [b("Go", "Go"), b("Java", "Java"), b("Node", "Node"), b("C#", "C#")], answer: 2, explain: b("Node runs your JavaScript on one thread.", "Node מריץ את ה-JavaScript שלך על thread אחד.") },
    { q: b("Which service most needs scaling ahead of demand?", "איזה שירות הכי צריך scaling לפני שהעומס מגיע?"), options: [b("A Go proxy", "proxy שכתוב ב-Go"), b("A small Node API", "API קטן שכתוב ב-Node"), b("A static site", "אתר סטטי"), b("A large JVM service", "שירות JVM גדול")], answer: 3, explain: b("It starts in seconds and then still has to warm up.", "הוא עולה בשניות, ואז עוד צריך להתחמם.") }
  ],
  related: ["lang-go-basics", "lang-js-ts-backend", "lang-java-essentials", "lang-csharp-essentials", "lang-scala-essentials", "jvm-dotnet-go-web"]
});

G("LINQ", "lang-csharp-essentials", "C# query operators over collections and databases. They run only when the result is read.", "אופרטורים ב-C# לשאילתות על אוספים ועל DB. הם רצים רק כשקוראים את התוצאה.");
G("Case class", "lang-scala-essentials", "Scala's immutable data class, with value equality, copy and pattern matching built in.", "class של נתונים ב-Scala שלא משתנה, עם השוואה לפי ערך, copy ו-pattern matching מובנים.");
G("Spark memory overhead", "lang-scala-essentials", "Memory added to a Spark pod beyond the JVM heap, for buffers and Python workers.", "זיכרון שנוסף ל-pod של Spark מעבר ל-heap, בשביל buffers ותהליכי Python.");
})();
