/* Programming Languages track: Rust "basic+". Essentials (cargo, ownership, borrowing, enums, Result, traits) and a real service (tokio, axum, errors, tracing, tests, release builds, debugging). */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track: "languages", lesson, def: b(en, he) }, aliases ? { aliases } : {}));

/* ---------- Lesson 1: essentials ---------- */

const RS_CARGO = pre(`
$ cargo new inventory              # binary crate: Cargo.toml + src/main.rs + git init
$ cd inventory
$ cargo add serde --features derive
$ cargo add tokio --features full
$ cat Cargo.toml
[package]
name = "inventory"
version = "0.1.0"
edition = "2024"                   # language edition: opt-in changes; crates of any edition mix

[dependencies]
serde = { version = "1.0.228", features = ["derive"] }   # caret: >=1.0.228, <2.0.0
tokio = { version = "1.48.0", features = ["full"] }

$ cargo check                      # type-check only: the fast inner loop
$ cargo build                      # debug build into target/debug/
$ cargo run -- --port 8080         # build and run; args after -- go to your program
$ cargo test                       # unit tests, tests/*.rs and doc examples
$ cargo tree -d                    # dependencies pulled in at two versions`);

const RS_OWN = pre(`
fn len(s: &String) -> usize { s.len() }       // shared borrow: may read, does not own
fn shout(s: &mut String) { s.push('!'); }     // mutable borrow: may change it

fn main() {
    let a = String::from("pod-1");   // a owns a heap buffer
    let b = a;                       // MOVE: ownership goes to b, a is now unusable
    // println!("{a}");              // error[E0382]: borrow of moved value: \`a\`
    let c = b.clone();               // explicit deep copy: two owners, two buffers

    let x = 5;                       // i32 is Copy: a bit copy, x stays usable
    let y = x;
    println!("{x} {y} {c}");

    let mut name = String::from("api");
    let n = len(&name);              // any number of & at once: fine
    shout(&mut name);                // one &mut, and no & still in use
    println!("{name} {n}");          // api! 3
}   // b, c and name go out of scope here: dropped, memory freed. No GC.

// lifetimes: "the returned reference lives no longer than both inputs"
fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}
struct Parser<'a> { input: &'a str }  // a Parser cannot outlive the text it points into`);

const RS_ENUM = pre(`
#[derive(Debug, Clone, PartialEq)]
struct Pod { name: String, restarts: u32 }

enum Phase {
    Pending,
    Running { node: String },
    Failed(String),                        // a variant can carry data
}

fn describe(p: &Phase) -> String {
    match p {                              // every variant must be handled, or it won't compile
        Phase::Pending => "waiting".to_string(),
        Phase::Running { node } => format!("on {node}"),
        Phase::Failed(reason) => format!("failed: {reason}"),
    }
}

fn find<'a>(pods: &'a [Pod], name: &str) -> Option<&'a Pod> {   // no null: Some(pod) or None
    pods.iter().find(|p| p.name == name)
}

fn read_port(path: &str) -> Result<u16, Box<dyn std::error::Error>> {
    let text = std::fs::read_to_string(path)?;   // ?: on Err, return it to the caller now
    let port = text.trim().parse::<u16>()?;      // ParseIntError is converted with From
    Ok(port)
}

// at the call site
if let Some(p) = find(&pods, "api") {
    println!("{} restarts", p.restarts);
}
let port = read_port("port.txt").unwrap_or(8080);`);

const RS_TRAIT = pre(`
trait Healthy {
    fn check(&self) -> bool;
    fn name(&self) -> String { "unknown".into() }   // default method
}

impl Healthy for Pod {
    fn check(&self) -> bool { self.restarts < 5 }
    fn name(&self) -> String { self.name.clone() }
}

// generic: compiled once per concrete T (static dispatch, like C++ templates)
fn count_healthy<T: Healthy>(items: &[T]) -> usize {
    items.iter().filter(|i| i.check()).count()
}
// trait object: one compiled copy, a vtable call at run time (dynamic dispatch)
fn names(items: &[Box<dyn Healthy>]) -> Vec<String> {
    items.iter().map(|i| i.name()).collect()
}

use std::collections::HashMap;
let mut by_node: HashMap<String, Vec<Pod>> = HashMap::new();
by_node.entry("node-a".to_string()).or_default().push(pod);

let owned: String = String::from("api-gateway"); // owned, growable, on the heap
let view: &str = &owned[0..3];                    // borrowed view into UTF-8 bytes: "api"
let lit: &'static str = "literal";                // string literals live for the whole program
fn greet(name: &str) {}                           // accept &str: works for String and literals`);

const RS_ERR = pre(`
let mut pods = vec![Pod { name: "api".into(), restarts: 0 }];
let first = &pods[0];                                  // shared borrow starts
pods.push(Pod { name: "db".into(), restarts: 0 });     // push needs &mut pods
println!("{}", first.name);                            // shared borrow still used here

error[E0502]: cannot borrow \`pods\` as mutable because it is also borrowed as immutable
 --> src/main.rs:4:5
  |
3 |     let first = &pods[0];
  |                  ---- immutable borrow occurs here
4 |     pods.push(Pod { name: "db".into(), restarts: 0 });
  |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ mutable borrow occurs here
5 |     println!("{}", first.name);
  |                    ---------- immutable borrow later used here

For more information about this error, try \`rustc --explain E0502\`.

// fix 1: finish using the borrow before you mutate
println!("{}", pods[0].name);
pods.push(Pod { name: "db".into(), restarts: 0 });
// fix 2: keep an owned copy instead of a reference
let first_name = pods[0].name.clone();`);

INFRA.lessons.push({
  id: "lang-rust-essentials", track: "languages", order: 12, icon: "🦀", level: 2, minutes: 18, tags: ["performance", "concurrency", "security"],
  title: b("Rust Essentials: Ownership, Borrowing and the Borrow Checker", "שפת Rust מאפס: בעלות, השאלה ומה שה-borrow checker רוצה ממך"),
  tldr: b("Rust gives you C++ speed with memory safety and no garbage collector: every value has one owner, you lend it as many shared borrows or one mutable borrow, and the compiler (the borrow checker) rejects code that could dangle or race. Add enums with match, Option and Result with ?, and cargo for everything else.",
          "שפת Rust נותנת מהירות של C++ עם בטיחות זיכרון ובלי garbage collector: לכל ערך יש בעלים אחד, משאילים אותו להרבה קוראים או לכותב אחד, והקומפיילר (ה-borrow checker) דוחה קוד שעלול להצביע לזיכרון משוחרר או ליצור data race. מוסיפים enum עם match, את Option ו-Result עם האופרטור ?, וכלי אחד שמנהל את כל השאר."),
  intro: b(
    `<p>You write your first small Rust program: a list of Pods, a line that adds one more, a line that prints the first. In Go or Java it would run. Here the compiler refuses, and prints a long message about something being borrowed. You move a line, and it complains about something else.</p>
<p>The compiler isn't being difficult. It enforces a few rules that other languages leave to you, and once you know them the messages start to read like advice. In this lesson we'll meet the tools, learn the rules, read the everyday Rust you'll find in infrastructure projects, and then return to that error. By the end you'll be able to explain it and fix it.</p>`,
    `<p>אתה כותב את תוכנית ה-Rust הקטנה הראשונה שלך: רשימה של Pods, שורה שמוסיפה עוד אחד, שורה שמדפיסה את הראשון. ב-Go או ב-Java זה היה רץ. כאן הקומפיילר מסרב, ומדפיס הודעה ארוכה על משהו שהושאל. אתה מזיז שורה, והוא מתלונן על משהו אחר.</p>
<p>הקומפיילר לא מתעקש סתם. הוא אוכף כמה כללים ששפות אחרות משאירות לך, וכשמכירים אותם ההודעות שלו מתחילות להישמע כמו עצות. בשיעור הזה נכיר את הכלים, נלמד את הכללים, נקרא Rust יומיומי כמו שתמצא בפרויקטים של תשתיות, ואז נחזור לשגיאה הזאת. בסוף תדע להסביר אותה ולתקן אותה.</p>`),
  analogy: b("A value in Rust is a library book with one owner. The owner can let many people read it at the same table, or let one person write notes in it, but never both at once. When the owner leaves, the book goes back on the shelf by itself. And the librarian checks every loan before the library opens, not while you are reading.",
             "ערך ב-Rust הוא ספר בספרייה עם בעלים אחד. הבעלים יכול לתת להרבה אנשים לקרוא בו סביב אותו שולחן, או לתת לאדם אחד לכתוב בו הערות, אבל אף פעם לא את שניהם ביחד. כשהבעלים יוצא, הספר חוזר למדף לבד. והספרן בודק כל השאלה עוד לפני שהספרייה נפתחת, ולא תוך כדי קריאה."),
  sections: [
    sec("Why people put up with a strict compiler", "למה אנשים מסכימים לקומפיילר קפדן",
      `<p>Rust is a compiled systems language (1.0 in 2015) that promises three things together. The first is <strong>memory safety without a garbage collector</strong>. The second is <strong>no data races</strong>, checked at compile time. The third is <strong>C/C++-level speed</strong> with steady latency, because nothing ever pauses to collect garbage.</p><p>That combination fits infrastructure well, so you probably use Rust already:</p><ul><li><strong>Virtualization:</strong> Firecracker, the microVM behind AWS Lambda and Fargate.</li><li><strong>Proxies and data planes:</strong> Linkerd2-proxy (the Linkerd sidecar) and Pingora, the proxy framework Cloudflare built to replace NGINX for much of its traffic.</li><li><strong>Data and observability:</strong> Vector (logs and metrics pipeline) and TiKV (the distributed key-value store under TiDB).</li><li><strong>Developer tools:</strong> ripgrep, and uv and ruff, the Python package manager and linter that are 10-100x faster than the tools they replace.</li><li><strong>Operating systems:</strong> the Linux kernel accepts Rust code since 6.1. Android writes most new low-level code in Rust, and its share of memory-safety bugs dropped sharply as a result.</li></ul><p>The price is a steep first month. The compiler rejects code that would "probably work" in Go or Java, and builds are slower. Rust pays off in proxies, node agents, CLIs and anything with a tight p99 or memory budget. For a CRUD service or a control plane, Go is usually enough.</p><p>If your case is one of the first kind, here is how a project starts.</p>`,
      `<p>שפת Rust היא שפת מערכת מקומפלת (גרסה 1.0 יצאה ב-2015) שמבטיחה שלושה דברים ביחד. הראשון הוא <strong>בטיחות זיכרון בלי garbage collector</strong>. השני הוא <strong>אפס data races</strong>, והבדיקה נעשית כבר בזמן קומפילציה. השלישי הוא <strong>מהירות ברמה של C ו-C++</strong> עם latency יציב, כי אף פעם לא עוצרים לאסוף זבל.</p><p>השילוב הזה מתאים לתשתיות, ולכן סביר שאתה כבר משתמש ב-Rust:</p><ul><li><strong>וירטואליזציה:</strong> Firecracker, ה-microVM שמריץ את AWS Lambda ואת Fargate.</li><li><strong>פרוקסים ו-data planes:</strong> ה-sidecar של Linkerd שנקרא Linkerd2-proxy, וגם Pingora, ה-framework שבנתה Cloudflare כדי להחליף את NGINX בחלק גדול מהתעבורה שלה.</li><li><strong>נתונים ו-observability:</strong> הכלי Vector (צינור ללוגים ול-metrics) ו-TiKV, מאגר ה-key-value המבוזר שמתחת ל-TiDB.</li><li><strong>כלי פיתוח:</strong> הכלי ripgrep, וגם uv ו-ruff, מנהל החבילות וה-linter של Python שמהירים פי 10 עד 100 מהכלים שהם מחליפים.</li><li><strong>מערכות הפעלה:</strong> ה-kernel של לינוקס מקבל קוד Rust מאז גרסה 6.1. ב-Android כותבים ב-Rust את רוב הקוד החדש ברמה הנמוכה, וכתוצאה אחוז באגי הזיכרון שם ירד בחדות.</li></ul><p>המחיר הוא חודש ראשון קשה. הקומפיילר דוחה קוד ש"כנראה יעבוד" ב-Go או ב-Java, וה-build איטי יותר. השפה משתלמת בפרוקסים, ב-agents שרצים על כל node, בכלי CLI ובכל מקום עם תקציב הדוק של p99 או של זיכרון. לשירות CRUD או ל-control plane, בדרך כלל Go מספיקה.</p><p>אם המקרה שלך הוא מהסוג הראשון, כך מתחיל פרויקט.</p>`),
    sec("Cargo: from an empty folder to a running program", "הכלי cargo: מתיקייה ריקה לתוכנית שרצה",
      `<p>You need one tool. <strong>cargo</strong> builds, manages packages and runs tests. A package is called a <strong>crate</strong>, public crates live on <strong>crates.io</strong>, and their docs are generated on docs.rs. In the sample, the commands at the top write the <code>Cargo.toml</code> in the middle, and the ones at the bottom are for everyday work:</p>${RS_CARGO}<p>Versions are semver, with a caret by default, so <code>"1.0.228"</code> accepts any 1.x at or above it. The exact versions are pinned in <code>Cargo.lock</code>. Commit that file for binaries and services, so that every build is the same, and run <code>cargo build --locked</code> in CI, which fails if the file is out of date.</p><p>The <code>features = ["derive"]</code> part turns on an optional piece of a crate. Remember it when the compiler says that a function from the docs doesn't exist. Often it's a <strong>feature</strong> you didn't enable.</p><p>The <strong>edition</strong> (2015, 2018, 2021 or 2024) lets the language change its syntax without breaking old code. Each crate picks its own, and crates of different editions link together. The compiler itself comes from <strong>rustup</strong>. A new stable Rust ships every 6 weeks, and a <code>rust-toolchain.toml</code> file pins the version for a repo.</p><blockquote>💡 For everyday work use <code>cargo check</code>, not <code>cargo build</code>. It checks types and runs the borrow checker without generating code, often several times faster. Editors run it (through rust-analyzer) on every save.</blockquote><p>That check is where most of a beginner's errors appear. To understand them we need the rules.</p>`,
      `<p>צריך כלי אחד. <strong>cargo</strong> בונה, מנהל חבילות ומריץ טסטים. חבילה נקראת <strong>crate</strong>, ה-crates הציבוריים יושבים ב-<strong>crates.io</strong>, והתיעוד שלהם נבנה אוטומטית באתר docs.rs. בדוגמה, הפקודות שלמעלה כותבות את ה-<code>Cargo.toml</code> שבאמצע, ואלה שלמטה הן לעבודה היומיומית:</p>${RS_CARGO}<p>הגרסאות הן semver, עם caret כברירת מחדל, ולכן <code>"1.0.228"</code> מקבל כל גרסה 1.x שווה או גבוהה ממנו. הגרסאות המדויקות נעולות בקובץ <code>Cargo.lock</code>. בשירותים ובקבצי הרצה עושים לו commit, כדי שכל build יהיה זהה, וב-CI מריצים <code>cargo build --locked</code>, שנכשל אם הקובץ לא מעודכן.</p><p>החלק <code>features = ["derive"]</code> מדליק חלק אופציונלי של crate. זכור אותו כשהקומפיילר אומר שפונקציה מהתיעוד לא קיימת. הרבה פעמים זה <strong>feature</strong> שלא הדלקת.</p><p>ה-<strong>edition</strong> (2015, 2018, 2021 או 2024) מאפשר לשפה לשנות תחביר בלי לשבור קוד ישן. כל crate בוחר edition משלו, ו-crates מ-editions שונים מתחברים זה לזה. הקומפיילר עצמו מגיע מ-<strong>rustup</strong>. גרסת stable חדשה יוצאת כל 6 שבועות, וקובץ <code>rust-toolchain.toml</code> נועל את הגרסה לריפו.</p><blockquote>💡 בעבודה היומיומית השתמש ב-<code>cargo check</code> ולא ב-<code>cargo build</code>. הוא בודק טיפוסים ומריץ את ה-borrow checker בלי לייצר קוד, ולא פעם מהיר פי כמה. העורך מריץ אותו (דרך rust-analyzer) בכל שמירה.</blockquote><p>בבדיקה הזאת מופיעות רוב השגיאות של מתחילים. כדי להבין אותן צריך להכיר את הכללים.</p>`),
    sec("One owner, and loans: ownership, borrowing, lifetimes", "בעלים אחד והשאלות: ownership, borrowing ו-lifetimes",
      `<p>Something has to decide when memory is freed. C leaves it to you, and Go has a garbage collector. Rust has three rules that the compiler checks:</p><ol><li><strong>Each value has exactly one owner.</strong></li><li><strong>When the owner goes out of scope, the value is dropped</strong>: memory is freed, files are closed.</li><li>At any moment you may have <strong>either many shared borrows <code>&amp;T</code> or one mutable borrow <code>&amp;mut T</code></strong>, never both.</li></ol><p>A borrow is a reference: you lend the value and stay its owner. Follow the string from <code>a</code> to <code>b</code> in this sample, then see how <code>name</code> is lent twice:</p>${RS_OWN}<p>The line <code>let b = a;</code> surprises everyone. Assigning a <code>String</code>, a <code>Vec</code> or a struct <em>moves</em> it, and the old name is dead. Small plain types (<code>i32</code>, <code>bool</code>, <code>char</code>, <code>f64</code>) are <code>Copy</code>, so they're simply duplicated. If you do want two strings, <code>.clone()</code> makes a deep copy that everyone can see in the code.</p><p>Function calls follow the same rule: <code>f(s)</code> gives <code>s</code> away, <code>f(&amp;s)</code> lends it for reading, and <code>f(&amp;mut s)</code> lends it for changing.</p><p>Why so strict about one writer or many readers? Because that's exactly what prevents data races between threads. It also prevents a bug inside a single thread, changing a <code>Vec</code> while you hold a reference into it. Keep that one in mind.</p><p>The <code>'a</code> at the bottom is a <strong>lifetime</strong>. You don't set how long something lives. It's a label that tells the compiler how long a reference must stay valid. Most are inferred. You write one when a function returns a reference and the compiler can't tell which input it comes from, or when a struct holds a reference.</p><blockquote>💡 Coming from Go or Java: when the borrow checker fights you, the quick way out is to own the data (<code>.clone()</code>, or <code>String</code> instead of <code>&amp;str</code> in structs). Remove clones later, if a profile says so.</blockquote><p>Now that values have owners, how do you say "there is no value", or "it failed"?</p>`,
      `<p>משהו צריך להחליט מתי זיכרון משתחרר. ב-C זה עליך, ול-Go יש garbage collector. ל-Rust יש שלושה כללים שהקומפיילר בודק:</p><ol><li><strong>לכל ערך יש בעלים אחד בדיוק.</strong></li><li><strong>כשהבעלים יוצא מה-scope, הערך משתחרר</strong>: הזיכרון חוזר, קבצים נסגרים.</li><li>בכל רגע נתון מותר להחזיק <strong>או הרבה השאלות משותפות <code>&amp;T</code> או השאלה אחת לכתיבה <code>&amp;mut T</code></strong>, אף פעם לא את שתיהן.</li></ol><p>השאלה (borrow) היא הפניה: אתה משאיל את הערך ונשאר הבעלים. עקוב אחרי המחרוזת שעוברת מ-<code>a</code> אל <code>b</code> בדוגמה הזאת, ואז ראה איך <code>name</code> מושאל פעמיים:</p>${RS_OWN}<p>השורה <code>let b = a;</code> מפתיעה את כולם. השמה של <code>String</code>, של <code>Vec</code> או של struct <em>מעבירה</em> אותו (move), והשם הישן מת. טיפוסים קטנים ופשוטים (<code>i32</code>, <code>bool</code>, <code>char</code>, <code>f64</code>) הם <code>Copy</code>, ולכן פשוט משוכפלים. אם אתה באמת רוצה שתי מחרוזות, <code>.clone()</code> יוצר העתק עמוק שכל אחד רואה בקוד.</p><p>קריאה לפונקציה עובדת לפי אותו כלל: <code>f(s)</code> נותן את <code>s</code> במתנה, <code>f(&amp;s)</code> משאיל אותו לקריאה, ו-<code>f(&amp;mut s)</code> משאיל אותו לשינוי.</p><p>למה להקפיד כל כך על כותב אחד או הרבה קוראים? כי זה בדיוק מה שמונע data races בין threads. זה מונע גם באג בתוך thread אחד: שינוי של <code>Vec</code> בזמן שאתה מחזיק הפניה לתוכו. זכור את הבאג הזה.</p><p>הסימן <code>'a</code> שבתחתית הוא <strong>lifetime</strong>. אתה לא קובע איתו כמה זמן משהו חי. זו תווית שאומרת לקומפיילר כמה זמן הפניה חייבת להישאר תקפה, ורובן מוסקות לבד. כותבים אותה כשפונקציה מחזירה הפניה והקומפיילר לא יודע מאיזה קלט היא באה, או כש-struct מחזיק הפניה.</p><blockquote>💡 אם אתה מגיע מ-Go או מ-Java: כשה-borrow checker נלחם בך, הדרך המהירה החוצה היא להחזיק את הנתונים בבעלות (קריאה ל-<code>.clone()</code>, או <code>String</code> במקום <code>&amp;str</code> בתוך structs). את ה-clones מורידים אחר כך, אם profiler מראה שצריך.</blockquote><p>לערכים יש עכשיו בעלים. איך אומרים "אין ערך", או "זה נכשל"?</p>`),
    sec("No null, no exceptions: enums, match, Option and Result", "בלי null ובלי exceptions: enum, match, Option ו-Result",
      `<p>In Rust these are ordinary values. There is no null and there are no exceptions, and <code>match</code> forces you to handle every case. In the sample, look at the enum whose variants carry data, and at the two <code>?</code> signs in <code>read_port</code>:</p>${RS_ENUM}<p>A Rust <strong>enum</strong> is like a sealed class or a tagged union. Each variant can hold its own data, and a <code>match</code> must cover all of them. When you add a variant next year, every <code>match</code> that forgot it stops compiling, which makes refactoring much safer.</p><p><strong><code>Option&lt;T&gt;</code></strong> is <code>Some(T)</code> or <code>None</code>. You can't reach the <code>T</code> without opening it, so you can't use a nil pointer by accident. <strong><code>Result&lt;T, E&gt;</code></strong> is <code>Ok(T)</code> or <code>Err(E)</code>. The <code>?</code> operator returns the error to the caller right away, and converts it with <code>From</code> if needed. It does in one character what Go writes as <code>if err != nil { return err }</code>.</p><p>There is a shortcut you should recognize as dangerous. <strong><code>.unwrap()</code> and <code>.expect("msg")</code></strong> turn <code>None</code> or <code>Err</code> into a <strong>panic</strong>. That's fine in tests and for "this truly can't happen", and it's a bug in the path of a request.</p><p>The line <strong><code>#[derive(...)]</code></strong> generates common abilities for a type: <code>Debug</code> for printing with <code>{:?}</code>, <code>Clone</code>, <code>PartialEq</code> for <code>==</code>, and later <code>Serialize</code> from the serde crate. In Rust such an ability is called a trait.</p>`,
      `<p>ב-Rust אלה ערכים רגילים. אין null ואין exceptions, ו-<code>match</code> מכריח אותך לטפל בכל מקרה. בדוגמה, הסתכל על ה-enum שהמקרים שלו נושאים נתונים, ועל שני סימני ה-<code>?</code> בתוך <code>read_port</code>:</p>${RS_ENUM}<p>ה-<strong>enum</strong> ב-Rust דומה ל-sealed class או ל-tagged union. כל variant יכול להחזיק נתונים משלו, ו-<code>match</code> חייב לכסות את כולם. כשתוסיף variant בשנה הבאה, כל <code>match</code> ששכח אותו יפסיק להתקמפל, וזה הופך refactoring להרבה יותר בטוח.</p><p><strong>הטיפוס <code>Option&lt;T&gt;</code></strong> הוא <code>Some(T)</code> או <code>None</code>. אי אפשר להגיע ל-<code>T</code> בלי לפתוח אותו, ולכן אי אפשר להשתמש במצביע nil בטעות. <strong>הטיפוס <code>Result&lt;T, E&gt;</code></strong> הוא <code>Ok(T)</code> או <code>Err(E)</code>. האופרטור <code>?</code> מחזיר את השגיאה מיד למי שקרא לפונקציה, וממיר אותה עם <code>From</code> אם צריך. הוא עושה בתו אחד את מה שב-Go כותבים כ-<code>if err != nil { return err }</code>.</p><p>יש קיצור דרך שכדאי לזהות כמסוכן. <strong>הקריאות <code>.unwrap()</code> ו-<code>.expect("msg")</code></strong> הופכות <code>None</code> או <code>Err</code> ל-<strong>panic</strong>. זה בסדר בטסטים ובמקרים ש"באמת לא יכולים לקרות", וזה באג במסלול של בקשה.</p><p><strong>השורה <code>#[derive(...)]</code></strong> מייצרת לטיפוס יכולות נפוצות: <code>Debug</code> להדפסה עם <code>{:?}</code>, <code>Clone</code>, <code>PartialEq</code> בשביל <code>==</code>, ובהמשך גם <code>Serialize</code> מה-crate שנקרא serde. ב-Rust, השם של יכולת כזאת הוא trait.</p>`),
    sec("Shared abilities and shared data: traits, collections, smart pointers", "יכולות משותפות ונתונים משותפים: traits, אוספים ומצביעים חכמים",
      `<p>A <strong>trait</strong> is Rust's interface: a set of methods that a type promises to have. Generic code uses traits to say what it needs. You'll <em>read</em> such code long before you design your own, so look at the two functions after the <code>impl</code>, and at the difference between their arguments:</p>${RS_TRAIT}<p>Read <code>T: Healthy</code> as "any type T that implements Healthy". Writing <code>impl Healthy</code> in an argument means the same, and a <code>where</code> clause only moves the condition after the signature. <strong><code>dyn Healthy</code></strong> is a trait object. It lets you keep different types in one list, through a pointer (<code>Box</code>, <code>&amp;</code> or <code>Arc</code>).</p><p>The bottom of the sample shows the types you'll meet most. <code>Vec&lt;T&gt;</code> is a growable array, and <code>HashMap&lt;K, V&gt;</code> has the handy <code>entry()</code> API. There are also <code>HashSet</code>, <code>VecDeque</code> and the sorted <code>BTreeMap</code>. A chain like <code>.iter().filter().map().collect()</code> compiles to the same code as a loop written by hand.</p><p>Text has two types. <strong><code>String</code></strong> owns its bytes, and <strong><code>&amp;str</code></strong> is a borrowed view of them. Functions take <code>&amp;str</code>, structs usually hold <code>String</code>. Both are UTF-8, where a "character" can be several bytes, so <code>s[0]</code> doesn't compile.</p><p>What if one owner isn't enough? <strong>Smart pointers</strong> change the rules in a controlled way. <code>Box&lt;T&gt;</code> puts a value on the heap and still has one owner. <code>Rc&lt;T&gt;</code> allows several owners inside one thread and counts them. <code>Arc&lt;T&gt;</code> does the same with an atomic count, so it's safe across threads.</p><p>Shared owners may only read. To change the value you add a wrapper that guards it at run time: <code>RefCell&lt;T&gt;</code> in one thread, which panics if the borrow rules are broken, or <code>Mutex&lt;T&gt;</code> and <code>RwLock&lt;T&gt;</code> between threads. That's why services are full of <code>Arc&lt;Mutex&lt;T&gt;&gt;</code>. The compiler tracks who may cross threads with two marker traits, <code>Send</code> and <code>Sync</code>, and stops you from sending an <code>Rc</code> to another thread.</p><p>You now know everything you need for the error from the beginning.</p>`,
      `<p>ה-<strong>trait</strong> הוא ה-interface של Rust: אוסף מתודות שטיפוס מתחייב שיהיו לו. קוד גנרי משתמש ב-traits כדי לומר מה הוא צריך. תצטרך <em>לקרוא</em> קוד כזה הרבה לפני שתתכנן אותו בעצמך, אז הסתכל על שתי הפונקציות שאחרי ה-<code>impl</code>, ועל ההבדל בין הארגומנטים שלהן:</p>${RS_TRAIT}<p>את <code>T: Healthy</code> קוראים "כל טיפוס T שמממש את Healthy". הכתיבה <code>impl Healthy</code> בארגומנט אומרת אותו דבר, ופסוקית <code>where</code> רק מזיזה את התנאי לסוף החתימה. <strong>הטיפוס <code>dyn Healthy</code></strong> הוא trait object. הוא מאפשר להחזיק טיפוסים שונים ברשימה אחת, דרך מצביע (<code>Box</code>, <code>&amp;</code> או <code>Arc</code>).</p><p>בתחתית הדוגמה נמצאים הטיפוסים שתפגוש הכי הרבה. <code>Vec&lt;T&gt;</code> הוא מערך שגדל, ול-<code>HashMap&lt;K, V&gt;</code> יש את ה-API הנוח <code>entry()</code>. יש גם <code>HashSet</code>, <code>VecDeque</code> ו-<code>BTreeMap</code> הממוין. שרשרת כמו <code>.iter().filter().map().collect()</code> מתקמפלת לאותו קוד כמו לולאה שנכתבה ביד.</p><p>לטקסט יש שני טיפוסים. <strong>הטיפוס <code>String</code></strong> מחזיק את הבתים בבעלות, ו-<strong><code>&amp;str</code></strong> הוא תצוגה מושאלת שלהם. פונקציות מקבלות <code>&amp;str</code>, ו-structs מחזיקים בדרך כלל <code>String</code>. שניהם UTF-8, שבו "תו" יכול להיות כמה בתים, ולכן <code>s[0]</code> לא מתקמפל.</p><p>ומה אם בעלים אחד לא מספיק? <strong>מצביעים חכמים</strong> משנים את הכללים בצורה מבוקרת. <code>Box&lt;T&gt;</code> שם ערך על ה-heap, ועדיין יש לו בעלים אחד. <code>Rc&lt;T&gt;</code> מאפשר כמה בעלים בתוך thread אחד וסופר אותם. <code>Arc&lt;T&gt;</code> עושה אותו דבר עם מונה אטומי, ולכן הוא בטוח בין threads.</p><p>בעלים משותפים יכולים רק לקרוא. כדי לשנות את הערך מוסיפים עטיפה ששומרת עליו בזמן ריצה: <code>RefCell&lt;T&gt;</code> בתוך thread אחד, שנופל ב-panic אם חוקי ההשאלה הופרו, או <code>Mutex&lt;T&gt;</code> ו-<code>RwLock&lt;T&gt;</code> בין threads. לכן שירותים מלאים ב-<code>Arc&lt;Mutex&lt;T&gt;&gt;</code>. הקומפיילר עוקב אחרי מה שמותר לעבור בין threads עם שני traits מסמנים, <code>Send</code> ו-<code>Sync</code>, ולא נותן לך לשלוח <code>Rc</code> ל-thread אחר.</p><p>עכשיו אתה יודע כל מה שצריך בשביל השגיאה מההתחלה.</p>`),
    sec("Back to the error: how to read the borrow checker", "חזרה לשגיאה: איך קוראים את ה-borrow checker",
      `<p>Here is that program with its error and two ways to fix it. Try to find the problem in the first four lines before you read on:</p>${RS_ERR}<p>The message is long because it tells a story. Read it in this order:</p><ol><li><strong>The code</strong> (<code>E0502</code>) and the headline: which rule you broke. <code>rustc --explain E0502</code> prints a full explanation with examples.</li><li><strong>The <code>----</code> label</strong>: where the first borrow was taken.</li><li><strong>The <code>^^^^</code> label</strong>: the line the compiler refuses.</li><li><strong>"later used here"</strong>: why the first borrow is still alive.</li></ol><p>The last label usually holds the solution. A borrow ends at its <em>last use</em>, not at the end of the block, so moving one line is often enough. That's fix 1.</p><p>And the danger was real. <code>push</code> may move the vector to a bigger buffer, and then <code>first</code> would point into freed memory. In C++ this compiles and becomes a use-after-free. In Rust it doesn't compile.</p><p>Four more messages cover most of a first month:</p><ul><li><strong>E0382 "use of moved value"</strong>: you gave the value away. Borrow with <code>&amp;</code>, or <code>.clone()</code>.</li><li><strong>E0499 "cannot borrow as mutable more than once"</strong>: two <code>&amp;mut</code> alive together. Split the work, or use indices.</li><li><strong>E0597 "does not live long enough"</strong>: a reference outlives what it points to. Return an owned value instead.</li><li><strong>"cannot be sent between threads safely"</strong>: an <code>Rc</code> or <code>RefCell</code> crossed into a thread or an async task. Use <code>Arc</code> and <code>Mutex</code>.</li></ul><p>So when the compiler refuses, ask three questions: who owns this value, who is borrowing it, and until when? Next, build something real in <a href="#/lesson/lang-rust-hands-on">a real Rust service</a>, or see why data races matter in <a href="#/lesson/pr-concurrency-parallelism">concurrency and parallelism</a>.</p>`,
      `<p>הנה התוכנית ההיא, עם השגיאה שלה ושתי דרכים לתקן. נסה למצוא את הבעיה בארבע השורות הראשונות לפני שתמשיך:</p>${RS_ERR}<p>ההודעה ארוכה כי היא מספרת סיפור. קרא אותה בסדר הזה:</p><ol><li><strong>הקוד</strong> (<code>E0502</code>) והכותרת: איזה כלל שברת. הפקודה <code>rustc --explain E0502</code> מדפיסה הסבר מלא עם דוגמאות.</li><li><strong>התווית <code>----</code></strong>: איפה נלקחה ההשאלה הראשונה.</li><li><strong>התווית <code>^^^^</code></strong>: השורה שהקומפיילר מסרב לה.</li><li><strong>השורה "later used here"</strong>: למה ההשאלה הראשונה עדיין חיה.</li></ol><p>בתווית האחרונה נמצא בדרך כלל הפתרון. השאלה נגמרת <em>בשימוש האחרון</em> בה, לא בסוף הבלוק, ולכן הרבה פעמים מספיק להזיז שורה אחת. זה תיקון 1.</p><p>והסכנה הייתה אמיתית. הפעולה <code>push</code> עלולה להעביר את הווקטור ל-buffer גדול יותר, ואז <code>first</code> היה מצביע לזיכרון ששוחרר. ב-C++ זה מתקמפל והופך ל-use-after-free. ב-Rust זה לא מתקמפל.</p><p>עוד ארבע הודעות מכסות את רוב החודש הראשון:</p><ul><li><strong>שגיאת E0382 "use of moved value":</strong> נתת את הערך במתנה. משאילים עם <code>&amp;</code>, או קוראים ל-<code>.clone()</code>.</li><li><strong>שגיאת E0499 "cannot borrow as mutable more than once":</strong> שתי השאלות <code>&amp;mut</code> חיות ביחד. מפצלים את העבודה, או עובדים עם אינדקסים.</li><li><strong>שגיאת E0597 "does not live long enough":</strong> הפניה חיה יותר זמן ממה שהיא מצביעה עליו. מחזירים ערך בבעלות במקום הפניה.</li><li><strong>השגיאה "cannot be sent between threads safely":</strong> ערך מסוג <code>Rc</code> או <code>RefCell</code> עבר ל-thread אחר או ל-task אסינכרוני. עוברים ל-<code>Arc</code> ול-<code>Mutex</code>.</li></ul><p>אז כשהקומפיילר מסרב, בדוק שלושה דברים: מי הבעלים של הערך, מי שאל אותו, ועד מתי. עכשיו אפשר לבנות משהו אמיתי בשיעור <a href="#/lesson/lang-rust-hands-on">שירות Rust אמיתי</a>, או לקרוא למה data races מסוכנים בשיעור על <a href="#/lesson/pr-concurrency-parallelism">concurrency ו-parallelism</a>.</p>`)
  ],
  diagram: "let a = String::from(\"api\");   a --owns--> [heap: \"api\"]\nlet b = a;                     a (moved, unusable)      b --owns--> [heap: \"api\"]\nlet r1 = &b; let r2 = &b;      r1, r2 --read--> b       OK: many readers\nlet w = &mut b;                w --write--> b           OK only if r1, r2 are no longer used\n}                              b dropped -> heap freed at this line (no GC)",
  handsOn: [
    { cmd: "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh && cargo new hello && cd hello && cargo run", what: b("Install the toolchain with rustup, create a project and run it.", "להתקין את ה-toolchain עם rustup, ליצור פרויקט ולהריץ אותו.") },
    { cmd: "cargo check && cargo clippy", what: b("Type-check and borrow-check without building, then run the linter. Break a borrow on purpose and read the error.", "לבדוק טיפוסים והשאלות בלי לבנות, ואז להריץ את ה-linter. שבור השאלה בכוונה וקרא את השגיאה.") },
    { cmd: "rustc --explain E0502", what: b("Print the full explanation of a borrow-checker error code, with examples.", "להדפיס את ההסבר המלא של קוד שגיאה של ה-borrow checker, עם דוגמאות.") }
  ],
  mnemonic: b("One owner. Many readers or one writer. Match every case. ? for errors.",
              "בעלים אחד, הרבה קוראים או כותב אחד, כל מקרה מקבל match, ו-? מחזיר שגיאות למעלה."),
  pitfalls: [
    b("Fighting the borrow checker with lifetimes everywhere. Beginners should own data (<code>String</code>, <code>Vec</code>, <code>.clone()</code>) and add references where a profile shows it matters.", "להילחם ב-borrow checker עם lifetimes בכל מקום. בהתחלה עדיף להחזיק נתונים בבעלות (<code>String</code>, <code>Vec</code>, קריאה ל-<code>.clone()</code>) ולהוסיף הפניות רק איפה שמדידה מראה שזה משנה."),
    b("<code>.unwrap()</code> in request paths: a bad input becomes a panic instead of a 400. Return <code>Result</code> and use <code>?</code>.", "קריאה ל-<code>.unwrap()</code> בנתיב של בקשה: קלט גרוע הופך ל-panic במקום ל-400. מחזירים <code>Result</code> ומשתמשים ב-<code>?</code>."),
    b("Indexing a <code>String</code> by position (<code>&amp;s[0..1]</code>) on non-ASCII text panics on a char boundary. Use <code>.chars()</code> for characters.", "חיתוך של <code>String</code> לפי מיקום (<code>&amp;s[0..1]</code>) בטקסט שאינו ASCII נופל ב-panic אם החיתוך באמצע תו. בשביל תווים משתמשים ב-<code>.chars()</code>."),
    b("<code>Rc&lt;RefCell&lt;T&gt;&gt;</code> cycles leak memory: reference counts never reach zero. Break cycles with <code>Weak</code>.", "מעגל של <code>Rc&lt;RefCell&lt;T&gt;&gt;</code> דולף זיכרון, כי מונה ההפניות אף פעם לא מגיע לאפס. שוברים את המעגל עם <code>Weak</code>.")
  ],
  interview: [
    { q: b("How does Rust prevent data races at compile time?", "איך Rust מונעת data races כבר בזמן קומפילציה?"),
      a: b("A data race needs two threads touching the same memory with at least one writing and no synchronization. The borrow rules forbid a &mut existing next to any other reference, so unsynchronized shared mutation can't be written. Across threads, the Send and Sync marker traits decide what may be moved or shared: Rc and RefCell are not Sync, so the compiler rejects sharing them, and you reach for Arc plus Mutex, where the lock is the only way to get a &mut. Logic races and deadlocks are still possible.",
           "בשביל data race צריך שני threads שניגשים לאותו זיכרון, לפחות אחד כותב, ובלי סנכרון. חוקי ההשאלה אוסרים על &mut להתקיים לצד כל הפניה אחרת, ולכן אי אפשר בכלל לכתוב שינוי משותף בלי סנכרון. בין threads, ה-traits המסמנים Send ו-Sync קובעים מה מותר להעביר או לשתף: Rc ו-RefCell הם לא Sync, אז הקומפיילר דוחה שיתוף שלהם, ואתה עובר ל-Arc עם Mutex, שבו הנעילה היא הדרך היחידה לקבל &mut. מרוצים לוגיים ו-deadlocks עדיין אפשריים.") },
    { q: b("When would you pick Rust over Go for an infrastructure component?", "מתי תבחר ב-Rust ולא ב-Go לרכיב תשתית?"),
      a: b("When the component sits in the data path and its tail latency or memory is the product: a proxy, a sidecar, a node agent on thousands of hosts, a storage engine, or a library embedded into other languages through FFI. No GC means no pauses and a smaller, steadier footprint. For control planes, operators and CRUD services, Go's faster build, simpler concurrency and the Kubernetes ecosystem usually win. Team skills matter as much as the benchmark.",
           "כשהרכיב יושב בנתיב הנתונים וה-latency בזנב או הזיכרון שלו הם המוצר: פרוקסי, sidecar, agent שרץ על אלפי מכונות, מנוע אחסון, או ספרייה שמוטמעת בשפות אחרות דרך FFI. בלי GC אין עצירות, וטביעת הרגל קטנה ויציבה יותר. ל-control planes, ל-operators ולשירותי CRUD, בדרך כלל Go מנצחת בזכות build מהיר, concurrency פשוט יותר והאקוסיסטם של Kubernetes. הכישורים של הצוות חשובים לא פחות מה-benchmark.") },
    { q: b("Rc vs Arc, RefCell vs Mutex: when do you use each?", "מה ההבדל בין Rc ל-Arc ובין RefCell ל-Mutex, ומתי משתמשים בכל אחד?"),
      a: b("Rc and Arc both give shared ownership with a reference count; Arc uses atomic counts so it is Send and Sync, Rc is cheaper but single-thread only. RefCell and Mutex both let you mutate through a shared reference; RefCell checks the borrow rules at run time in one thread and panics if broken, Mutex blocks until it gets the lock and works across threads. In an async service: Arc<Mutex<T>> or Arc<RwLock<T>>, and tokio's Mutex only if you must hold the lock across an .await.",
           "גם Rc וגם Arc נותנים בעלות משותפת עם מונה הפניות. ב-Arc המונה אטומי ולכן הוא Send ו-Sync, ו-Rc זול יותר אבל רק ל-thread אחד. גם RefCell וגם Mutex מאפשרים לשנות דרך הפניה משותפת: RefCell בודק את חוקי ההשאלה בזמן ריצה בתוך thread אחד ונופל ב-panic אם הם הופרו, ו-Mutex חוסם עד שהוא מקבל את הנעילה ועובד בין threads. בשירות async משתמשים ב-Arc<Mutex<T>> או ב-Arc<RwLock<T>>, וב-Mutex של tokio רק אם חייבים להחזיק את הנעילה לאורך .await.") }
  ],
  quiz: [
    { q: b("<code>let a = String::from(\"x\"); let b = a; println!(\"{a}\");</code> What happens?", "מה קורה בקוד <code>let a = String::from(\"x\"); let b = a; println!(\"{a}\");</code>?"),
      options: [b("Prints x", "מודפס x"), b("Compile error: borrow of moved value", "שגיאת קומפילציה על שימוש בערך שהועבר"), b("Panic at run time", "תקלת panic בזמן ריצה"), b("Prints an empty string", "מודפסת מחרוזת ריקה")], answer: 1,
      explain: b("String is not Copy, so let b = a moves ownership to b. Using a afterwards is error E0382 at compile time.", "הטיפוס String הוא לא Copy, ולכן let b = a מעביר את הבעלות ל-b. שימוש ב-a אחר כך הוא שגיאה E0382 כבר בקומפילציה.") },
    { q: b("Which combination of borrows of the same value can be alive at the same time?", "איזה צירוף של השאלות לאותו ערך יכול להתקיים באותו זמן?"),
      options: [b("Two &mut", "שתי השאלות &mut"), b("One &mut and one &", "השאלה &mut אחת ועוד & אחת"), b("Any number of &", "כל מספר של השאלות &"), b("Any mix, inside one thread", "כל שילוב, כל עוד זה באותו thread")], answer: 2,
      explain: b("Many shared borrows or exactly one mutable borrow, never both, even in a single thread.", "הרבה השאלות משותפות, או השאלה אחת לכתיבה בדיוק. אף פעם לא את שתיהן, גם בתוך thread אחד.") },
    { q: b("Inside a function returning <code>Result&lt;u16, MyError&gt;</code>, what does <code>s.parse::&lt;u16&gt;()?</code> do when parsing fails?", "בתוך פונקציה שמחזירה <code>Result&lt;u16, MyError&gt;</code>, מה עושה <code>s.parse::&lt;u16&gt;()?</code> כשהפענוח נכשל?"),
      options: [b("Panics", "נופל ב-panic"), b("Returns 0", "מחזיר 0"), b("Returns early with the error, converted into MyError via From", "חוזר מיד עם השגיאה, אחרי המרה ל-MyError דרך From"), b("Throws an exception the caller must catch", "זורק exception שהקורא חייב לתפוס")], answer: 2,
      explain: b("? on Err returns from the function at once, calling From::from to convert the error type. It needs an impl From<ParseIntError> for MyError.", "האופרטור ? על Err יוצא מהפונקציה מיד וקורא ל-From::from כדי להמיר את סוג השגיאה. בשביל זה צריך מימוש של From<ParseIntError> עבור MyError.") },
    { q: b("What parameter type lets a function accept both a <code>String</code> and a string literal without copying?", "איזה טיפוס פרמטר מאפשר לפונקציה לקבל גם <code>String</code> וגם מחרוזת ליטרלית, בלי העתקה?"),
      options: [b("<code>String</code>", "<code>String</code>"), b("<code>&amp;str</code>", "<code>&amp;str</code>"), b("<code>Box&lt;str&gt;</code>", "<code>Box&lt;str&gt;</code>"), b("<code>Vec&lt;u8&gt;</code>", "<code>Vec&lt;u8&gt;</code>")], answer: 1,
      explain: b("&String coerces to &str, and literals already are &'static str, so &str takes both for free.", "הפניה &String מומרת אוטומטית ל-&str, וליטרלים הם כבר &'static str, ולכן &str מקבל את שניהם בלי עלות.") }
  ],
  related: ["lang-rust-hands-on", "lang-compare", "lang-cpp-essentials", "lang-c-essentials", "lang-go-basics", "pr-concurrency-parallelism"]
});

/* ---------- Lesson 2: a real service ---------- */

const RS_ASYNC = pre(`
use std::time::Duration;

#[tokio::main]           // starts the multi-threaded runtime: one worker thread per core by default
async fn main() -> anyhow::Result<()> {
    // spawn = a lightweight task (a few hundred bytes), not an OS thread
    let a = tokio::spawn(fetch("http://inventory/items"));
    let b = tokio::spawn(fetch("http://pricing/items"));
    let (items, prices) = (a.await??, b.await??);   // JoinError, then the task's own error

    // a timeout is a wrapper, not a client option
    let res = tokio::time::timeout(Duration::from_secs(2), call_backend()).await;

    // select!: the first branch to finish wins, the others are dropped (cancelled)
    let token = tokio_util::sync::CancellationToken::new();
    let mut ticker = tokio::time::interval(Duration::from_secs(10));
    loop {
        tokio::select! {
            _ = ticker.tick() => refresh_cache().await,
            _ = token.cancelled() => break,
        }
    }

    // blocking or CPU-heavy work goes to the blocking pool, never onto a worker thread
    let digest = tokio::task::spawn_blocking(move || sha256_file(&path)).await??;
    Ok(())
}

async fn handler() -> &'static str {
    std::thread::sleep(Duration::from_secs(1));        // BAD: freezes this worker and every task on it
    tokio::time::sleep(Duration::from_secs(1)).await;  // good: yields; the thread runs other tasks
    "ok"
}`);

const RS_AXUM = pre(`
# Cargo.toml
[dependencies]
axum = "0.8"
tokio = { version = "1", features = ["full"] }
serde = { version = "1", features = ["derive"] }
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter", "json"] }
anyhow = "1"
thiserror = "2"

// src/main.rs
use axum::{extract::{Path, State}, http::StatusCode, routing::{get, post}, Json, Router};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, sync::Arc};
use tokio::sync::RwLock;

#[derive(Clone, Serialize, Deserialize)]
struct Item { id: String, name: String }

#[derive(Clone, Default)]
struct AppState { items: Arc<RwLock<HashMap<String, Item>>> }  // clone = copy one Arc pointer

async fn get_item(State(st): State<AppState>, Path(id): Path<String>)
    -> Result<Json<Item>, StatusCode> {
    st.items.read().await.get(&id).cloned().map(Json).ok_or(StatusCode::NOT_FOUND)
}

async fn create_item(State(st): State<AppState>, Json(item): Json<Item>)   // Json last: it eats the body
    -> (StatusCode, Json<Item>) {
    st.items.write().await.insert(item.id.clone(), item.clone());
    (StatusCode::CREATED, Json(item))
}

fn app(state: AppState) -> Router {
    Router::new()
        .route("/items/{id}", get(get_item))      // axum 0.8 syntax; 0.7 used "/items/:id"
        .route("/items", post(create_item))
        .route("/healthz", get(|| async { "ok" }))
        .with_state(state)
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt().json()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env()
            .unwrap_or_else(|_| "info".into()))       // RUST_LOG, or "info"
        .init();
    let listener = tokio::net::TcpListener::bind("0.0.0.0:8080").await?;
    tracing::info!(addr = %listener.local_addr()?, "listening");
    axum::serve(listener, app(AppState::default()))
        .with_graceful_shutdown(shutdown_signal())   // stop accepting, finish in-flight requests
        .await?;
    Ok(())
}

async fn shutdown_signal() {
    use tokio::signal::unix::{signal, SignalKind};
    let mut term = signal(SignalKind::terminate()).expect("install SIGTERM handler");
    tokio::select! {
        _ = tokio::signal::ctrl_c() => {},
        _ = term.recv() => {},                       // SIGTERM from the kubelet
    }
}`);

const RS_ERRS = pre(`
// library / domain layer: a typed error callers can match on (thiserror)
#[derive(Debug, thiserror::Error)]
pub enum StoreError {
    #[error("item {0} not found")]
    NotFound(String),
    #[error("storage unavailable")]
    Io(#[from] std::io::Error),           // ? turns an io::Error into StoreError::Io
}

// the HTTP edge: map each domain error to a status code once
impl axum::response::IntoResponse for StoreError {
    fn into_response(self) -> axum::response::Response {
        let code = match &self {
            StoreError::NotFound(_) => StatusCode::NOT_FOUND,
            StoreError::Io(_) => StatusCode::SERVICE_UNAVAILABLE,
        };
        (code, self.to_string()).into_response()
    }
}

// application / main: one error type, add context, print the whole chain (anyhow)
use anyhow::Context;
let cfg = std::fs::read_to_string(&path)
    .with_context(|| format!("reading config {path}"))?;
// Error: reading config /etc/inventory/config.toml
//
// Caused by:
//     No such file or directory (os error 2)

// tracing: spans carry fields into every event inside them
#[tracing::instrument(skip(st), fields(item_id = %id))]
async fn get_item(State(st): State<AppState>, Path(id): Path<String>) -> Result<Json<Item>, StoreError> {
    tracing::debug!("cache lookup");
    // ...
}
tracing::warn!(attempt = 3, error = %e, "backend retry");

$ RUST_LOG=info,inventory=debug,tower_http=debug ./inventory
{"timestamp":"2026-12-21T10:04:05.123456Z","level":"INFO","fields":{"message":"listening","addr":"0.0.0.0:8080"},"target":"inventory"}`);

const RS_TEST = pre(`
// src/quantity.rs: unit tests live in the same file as the code
pub fn parse_millicores(s: &str) -> Result<u32, String> {
    match s.strip_suffix('m') {
        Some(n) => n.parse().map_err(|e| format!("{s}: {e}")),
        None => s.parse::<u32>().map(|c| c * 1000).map_err(|e| format!("{s}: {e}")),
    }
}

#[cfg(test)]                   // compiled only for cargo test
mod tests {
    use super::*;

    #[test]
    fn parses_quantities() {
        assert_eq!(parse_millicores("250m"), Ok(250));
        assert_eq!(parse_millicores("2"), Ok(2000));
        assert!(parse_millicores("two").is_err());
    }
}

// src/main.rs: test the router in memory, no port (tower::ServiceExt::oneshot)
#[tokio::test]                 // a fresh runtime per test
async fn missing_item_is_404() {
    use axum::{body::Body, http::Request};
    use tower::ServiceExt;
    let res = app(AppState::default())
        .oneshot(Request::get("/items/42").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::NOT_FOUND);
}

// tests/api.rs: integration tests, a separate crate that sees only your public API

$ cargo test                                  # all tests, in parallel
$ cargo test millicores -- --nocapture        # filter by name, show println! output
$ cargo fmt --check                           # rustfmt: fail CI on unformatted code
$ cargo clippy --all-targets -- -D warnings   # the linter; warnings become errors`);

const RS_BUILD = pre(`
# Cargo.toml
[profile.release]
lto = "thin"            # link-time optimization across crates ("fat": slower build, a bit smaller)
codegen-units = 1       # optimize the crate as one unit: faster code, slower build
strip = "symbols"       # drop symbols and debug info: a smaller binary
# strip = "none"        # or, instead of the line above: keep symbols,
# debug = "line-tables-only"   # and file:line for backtraces and profilers
# panic = "abort"       # optional: no unwinding; ANY panic kills the whole process

$ cargo build --release                         # target/release/inventory, opt-level 3
$ ls -lh target/release/inventory
-rwxr-xr-x 1 dev dev 3.9M Dec 21 10:04 target/release/inventory

$ rustup target add x86_64-unknown-linux-musl
$ cargo build --release --target x86_64-unknown-linux-musl   # fully static: no glibc at all
$ cargo install cargo-zigbuild                               # or the 'cross' tool (Docker-based)
$ cargo zigbuild --release --target aarch64-unknown-linux-gnu.2.36   # arm64, glibc 2.36 or newer

# Dockerfile
# syntax=docker/dockerfile:1
FROM rust:1-trixie AS build                # same Debian as the runtime image: glibc must match
WORKDIR /src
COPY . .
RUN --mount=type=cache,target=/usr/local/cargo/registry \\
    --mount=type=cache,target=/src/target \\
    cargo build --release --locked && cp target/release/inventory /inventory

# glibc, libgcc, CA certs and a nonroot user; no shell, no package manager
FROM gcr.io/distroless/cc-debian13:nonroot
COPY --from=build /inventory /inventory
ENTRYPOINT ["/inventory"]
# musl build instead? use gcr.io/distroless/static-debian13:nonroot`);

const RS_DEBUG = pre(`
$ cargo install flamegraph
$ cargo flamegraph --bin inventory               # perf record under the hood on Linux: flamegraph.svg
$ perf top -p "$(pgrep inventory)"               # live hot functions (needs symbols: no strip)

# tokio-console: "top" for async tasks
$ cargo add console-subscriber                   # in main(): console_subscriber::init();
$ RUSTFLAGS="--cfg tokio_unstable" cargo run
$ tokio-console                                  # per task: polls, busy vs idle time, long-poll warnings

$ RUST_BACKTRACE=1 ./inventory
thread 'tokio-runtime-worker' panicked at src/store.rs:42:31:
called \`Option::unwrap()\` on a \`None\` value
stack backtrace:
   ...
  14: inventory::store::Store::get
             at ./src/store.rs:42:31
  15: inventory::get_item::{{closure}}
             at ./src/main.rs:27:5
note: Some details are omitted, run with \`RUST_BACKTRACE=full\` for a verbose backtrace.`);

INFRA.lessons.push({
  id: "lang-rust-hands-on", track: "languages", order: 13, icon: "🦀", level: 3, minutes: 18, tags: ["concurrency", "performance", "debugging", "containers"],
  title: b("A Real Rust Service: Build, Test, Ship, Debug", "שירות Rust אמיתי: לבנות, לבדוק, לשלוח ולדבג"),
  tldr: b("A production Rust service is tokio for async, axum for HTTP with serde for JSON and Arc for shared state, thiserror in libraries and anyhow in main, tracing for structured logs, cargo test plus clippy in CI, and a release build with LTO in a distroless image. Never block a tokio worker thread.",
          "שירות Rust ב-production בנוי מ-tokio ל-async, מ-axum ל-HTTP עם serde ל-JSON ו-Arc למצב משותף, מ-thiserror בספריות ו-anyhow ב-main, מ-tracing ללוגים מובנים, מ-cargo test ו-clippy ב-CI, ומ-build של release עם LTO בתוך image של distroless. ואף פעם לא חוסמים worker thread של tokio."),
  intro: b(
    `<p>Your <code>inventory</code> service in Rust passes all its tests. Under load it stops answering: the p99 is in seconds, and the CPU is almost idle. The cause turns out to be one innocent line in a handler, a call that waits for a file. How can one line stop a whole service?</p>
<p>The answer is in the way async Rust works, so we'll start there. Then we'll build the service around it: HTTP with axum, errors, logs, tests, a small image, and the tools for the day it misbehaves. By the end you'll be able to write such a service, ship it, and find that line. You should already know ownership, <code>Arc</code> and <code>Result</code> from the essentials lesson.</p>`,
    `<p>שירות ה-<code>inventory</code> שלך ב-Rust עובר את כל הטסטים. תחת עומס הוא מפסיק לענות: ה-p99 נמדד בשניות, וה-CPU כמעט פנוי. מתברר שהסיבה היא שורה תמימה אחת באחד ה-handlers, קריאה שמחכה לקובץ. איך שורה אחת עוצרת שירות שלם?</p>
<p>התשובה נמצאת בדרך שבה async עובד ב-Rust, ולכן נתחיל שם. אחר כך נבנה את השירות מסביב: HTTP עם axum, שגיאות, לוגים, טסטים, image קטן, והכלים ליום שבו משהו משתבש. בסוף תדע לכתוב שירות כזה, לשלוח אותו, ולמצוא את השורה הזאת. כדאי להכיר כבר את הבעלות, את <code>Arc</code> ואת <code>Result</code> משיעור היסודות.</p>`),
  analogy: b("A tokio runtime is a small kitchen with a few chefs and many orders. A chef starts a dish, puts it in the oven (.await), and cooks something else until the timer rings. If a chef stands staring at one pot (a blocking call), every order assigned to him waits. Long jobs like baking bread go to a separate back room (spawn_blocking) so the line keeps moving.",
             "ה-runtime של tokio הוא מטבח קטן עם מעט טבחים והרבה הזמנות. טבח מתחיל מנה, מכניס אותה לתנור (.await), ומבשל משהו אחר עד שהטיימר מצלצל. אם טבח עומד ובוהה בסיר אחד (קריאה חוסמת), כל ההזמנות שלו מחכות. עבודות ארוכות כמו אפיית לחם עוברות לחדר אחורי נפרד (spawn_blocking), כדי שהתור ימשיך לזוז."),
  sections: [
    sec("A few threads, many tasks: async with tokio", "מעט threads, הרבה tasks: קוד async עם tokio",
      `<p>An <code>async fn</code> doesn't run when you call it. It returns a <strong>future</strong>, a small state machine that does nothing until something runs it (the word is "polls"). Rust has no runtime of its own for that, so a crate supplies one, and for services it's <strong>tokio</strong>. It runs many tasks on a few worker threads and switches between them at every <code>.await</code>.</p><p>The sample is a tour of the calls you'll use. Pay special attention to the two <code>sleep</code> lines at the end:</p>${RS_ASYNC}<p>Those two lines are our mystery. tokio is cooperative: a task gives its thread back only at an <code>.await</code>. <code>std::thread::sleep</code>, a synchronous database driver, <code>std::fs</code> or a 200 ms hash loop never reach one, so they freeze the worker and every task on it. With 4 workers, four such calls stop the whole service.</p><p>The way out is <strong><code>spawn_blocking</code></strong>, which moves the blocking work to a separate pool (up to 512 threads by default). For long CPU work use a dedicated pool such as rayon.</p><p><strong><code>tokio::spawn</code></strong> starts a task that lives on its own and may move between threads. It must therefore be <code>'static</code> and <code>Send</code>: it owns its data (with <code>move</code> or <code>Arc</code>), and it doesn't hold an <code>Rc</code> or a <code>std::sync::MutexGuard</code> across an <code>.await</code>.</p><p><strong><code>select!</code></strong> races several futures, and the losers are <strong>dropped</strong>. That's how cancellation works in Rust. A dropped future simply stops at its last <code>.await</code>, so make sure that the state is valid at each of these points.</p><p>With this in mind, let's serve HTTP.</p>`,
      `<p>פונקציה מסוג <code>async fn</code> לא רצה כשקוראים לה. היא מחזירה <strong>future</strong>, מכונת מצבים קטנה שלא עושה כלום עד שמישהו מריץ אותה (המילה היא poll). ל-Rust אין runtime משלה בשביל זה, ולכן crate מספק אותו, ובשירותים זה <strong>tokio</strong>. הוא מריץ הרבה tasks על מעט worker threads, ומחליף ביניהם בכל <code>.await</code>.</p><p>הדוגמה היא סיור בין הקריאות שתשתמש בהן. שים לב במיוחד לשתי שורות ה-<code>sleep</code> שבסוף:</p>${RS_ASYNC}<p>שתי השורות האלה הן התעלומה שלנו. tokio עובד בשיתוף פעולה: task מחזיר את ה-thread שלו רק ב-<code>.await</code>. קריאה ל-<code>std::thread::sleep</code>, דרייבר סינכרוני ל-DB, <code>std::fs</code> או לולאת hash של 200 ms לא מגיעים לשם, ולכן הם מקפיאים את ה-worker ואת כל ה-tasks שעליו. עם 4 workers, ארבע קריאות כאלה עוצרות את כל השירות.</p><p>הפתרון הוא <strong><code>spawn_blocking</code></strong>, שמעביר את העבודה החוסמת ל-pool נפרד (עד 512 threads כברירת מחדל). לעבודת CPU ארוכה משתמשים ב-pool ייעודי כמו rayon.</p><p><strong>הפונקציה <code>tokio::spawn</code></strong> מפעילה task שחי בזכות עצמו ויכול לעבור בין threads. לכן הוא חייב להיות <code>'static</code> ו-<code>Send</code>: הנתונים בבעלותו (עם <code>move</code> או <code>Arc</code>), והוא לא מחזיק <code>Rc</code> או <code>std::sync::MutexGuard</code> לאורך <code>.await</code>.</p><p><strong>המאקרו <code>select!</code></strong> מריץ כמה futures במרוץ, והמפסידים <strong>נזרקים</strong> (drop). ככה עובד ביטול ב-Rust. future שנזרק פשוט עוצר ב-<code>.await</code> האחרון שלו, אז ודא שהמצב תקין בכל אחת מהנקודות האלה.</p><p>עם זה בראש, בוא נגיש HTTP.</p>`),
    sec("The service itself, with axum", "השירות עצמו, עם axum",
      `<p>The most common web framework in Rust is <strong>axum</strong>, built by the tokio team on hyper and tower. A handler is a plain async function, and its arguments are <strong>extractors</strong>: each one pulls a piece out of the request. This is the whole service in one file. Start reading at <code>fn app</code>, then go up to the handlers:</p>${RS_AXUM}<p>The types of the arguments do the parsing. <code>Path</code>, <code>Query</code>, <code>State</code>, <code>HeaderMap</code> and <code>Json</code> are the common extractors, and the one that reads the body (<code>Json</code>) must be the <em>last</em> argument. When the input doesn't fit, axum answers without your code: broken JSON gets 400, valid JSON that lacks a field gets <strong>422</strong>, and a wrong <code>Content-Type</code> gets 415.</p><p>The JSON itself is the work of <strong>serde</strong>. <code>#[derive(Serialize, Deserialize)]</code> is enough for a start, and attributes such as <code>#[serde(rename_all = "camelCase")]</code> and <code>#[serde(default)]</code> adjust it.</p><p>If you copy routes from an older tutorial, look at the braces. Since axum 0.8 a parameter is written <code>/{id}</code> and a wildcard <code>/{*rest}</code>. The old <code>/:id</code> panics when the router is built, with a message that tells you to switch.</p><p>All handlers share <code>AppState</code>, a <code>Clone</code> struct of <code>Arc</code>s that is passed once with <code>with_state</code>. A <code>std::sync::Mutex</code> inside it is fine if you never hold it across an <code>.await</code>. Otherwise use tokio's version.</p><p>In <code>main</code>, <code>with_graceful_shutdown</code> stops accepting connections when SIGTERM arrives and waits for the requests in progress. Keep the total shorter than the pod's <code>terminationGracePeriodSeconds</code>.</p><blockquote>💡 Ready-made middleware comes from <strong>tower-http</strong>: <code>TraceLayer</code> (a span per request), <code>TimeoutLayer</code>, <code>CompressionLayer</code>, <code>CorsLayer</code> and <code>CatchPanicLayer</code>, added with <code>.layer(...)</code>.</blockquote><p>Our handler returns 404 when an item is missing. What about failures with a longer story, such as a disk that doesn't answer?</p>`,
      `<p>ה-framework הנפוץ ביותר ל-web ב-Rust הוא <strong>axum</strong>, שצוות tokio בנה מעל hyper ו-tower. handler הוא פונקציית async רגילה, והארגומנטים שלו הם <strong>extractors</strong>: כל אחד שולף חלק מהבקשה. זה כל השירות בקובץ אחד. התחל לקרוא ב-<code>fn app</code>, ואז עלה אל ה-handlers:</p>${RS_AXUM}<p>הטיפוסים של הארגומנטים עושים את הפענוח. ה-extractors הנפוצים הם <code>Path</code>, <code>Query</code>, <code>State</code>, <code>HeaderMap</code> ו-<code>Json</code>, וזה שקורא את ה-body (<code>Json</code>) חייב להיות הארגומנט <em>האחרון</em>. כשהקלט לא מתאים, axum עונה בלי קוד שלך: על JSON שבור חוזר 400, על JSON תקין שחסר בו שדה חוזר <strong>422</strong>, ועל <code>Content-Type</code> שגוי חוזר 415.</p><p>ב-JSON עצמו מטפלת הספרייה <strong>serde</strong>. להתחלה מספיק <code>#[derive(Serialize, Deserialize)]</code>, ו-attributes כמו <code>#[serde(rename_all = "camelCase")]</code> ו-<code>#[serde(default)]</code> מתאימים אותו לצרכים שלך.</p><p>אם אתה מעתיק נתיבים ממדריך ישן, הסתכל על הסוגריים. מאז axum 0.8 פרמטר נכתב <code>/{id}</code>, ו-wildcard נכתב <code>/{*rest}</code>. התחביר הישן <code>/:id</code> נופל ב-panic כשה-router נבנה, עם הודעה שאומרת לך לעבור.</p><p>כל ה-handlers חולקים את <code>AppState</code>, שהוא struct עם <code>Clone</code> שמחזיק <code>Arc</code>-ים ומועבר פעם אחת עם <code>with_state</code>. אפשר לשים בו <code>std::sync::Mutex</code> אם אף פעם לא מחזיקים אותו לאורך <code>.await</code>. אחרת משתמשים בגרסה של tokio.</p><p>בתוך <code>main</code>, הקריאה <code>with_graceful_shutdown</code> מפסיקה לקבל חיבורים כשמגיע SIGTERM ומחכה לבקשות שבאמצע. שמור שהזמן הכולל יהיה קצר מ-<code>terminationGracePeriodSeconds</code> של ה-Pod.</p><blockquote>💡 middleware מוכן מגיע מ-<strong>tower-http</strong>: יש <code>TraceLayer</code> (span לכל בקשה), <code>TimeoutLayer</code>, <code>CompressionLayer</code>, <code>CorsLayer</code> ו-<code>CatchPanicLayer</code>, ומוסיפים אותם עם <code>.layer(...)</code> על ה-router.</blockquote><p>ה-handler שלנו מחזיר 404 כשפריט חסר. ומה עם כישלונות שיש מאחוריהם סיפור ארוך יותר, כמו דיסק שלא עונה?</p>`),
    sec("Errors that explain themselves, and logs with context", "שגיאות שמסבירות את עצמן, ולוגים עם הקשר",
      `<p>Two crates share the work, and the rule of thumb is simple. <strong>Libraries define typed errors with thiserror</strong>, so that callers can <code>match</code> on them. <strong>Applications use anyhow</strong>, which wraps any error, adds context and prints the whole chain. The sample goes from the storage layer up to <code>main</code>, and ends with a log line:</p>${RS_ERRS}<p>At the bottom, <strong>thiserror</strong> generates <code>Display</code> and <code>From</code> for the enum. The <code>#[from]</code> mark is what lets <code>?</code> turn an I/O error into a <code>StoreError</code> automatically.</p><p>In the middle, <code>IntoResponse</code> translates each error to a status code, once. Handlers then return <code>Result&lt;_, StoreError&gt;</code> and use <code>?</code>. Take care not to leak internal messages in 5xx answers.</p><p>At the top, <code>main</code> returns <strong><code>anyhow::Result&lt;T&gt;</code></strong>. Add <code>.context("...")</code> to every <code>?</code> that would otherwise lose the "what were we doing". Look at the printed error: the first line says which file, and the cause says why. Don't return <code>anyhow::Error</code> from a library API, because callers can't match on it.</p><p>The last part is <strong>tracing</strong>, the standard for logs. Events (<code>info!</code>, <code>warn!</code>) carry key-value fields and live inside <strong>spans</strong>, which add their fields to everything below them, also across an <code>.await</code>. <code>#[instrument]</code> opens a span for each call. The <code>%</code> sign records a value with <code>Display</code>, and <code>?</code> with <code>Debug</code>. The <code>RUST_LOG</code> variable sets the level per module, for example <code>info,inventory=debug,hyper=warn</code>, and the <code>tracing-opentelemetry</code> layer exports the same spans as distributed traces.</p><p>The code is written. Can we prove that it works?</p>`,
      `<p>שתי ספריות מתחלקות בעבודה, וכלל האצבע פשוט. <strong>ספריות מגדירות שגיאות עם טיפוס בעזרת thiserror</strong>, כדי שמי שקורא להן יוכל לעשות עליהן <code>match</code>. <strong>אפליקציות משתמשות ב-anyhow</strong>, שעוטף כל שגיאה, מוסיף הקשר ומדפיס את כל השרשרת. הדוגמה עולה משכבת האחסון ועד <code>main</code>, ונגמרת בשורת לוג:</p>${RS_ERRS}<p>בשכבה התחתונה, <strong>thiserror</strong> מייצר <code>Display</code> ו-<code>From</code> בשביל ה-enum. הסימון <code>#[from]</code> הוא מה שמאפשר ל-<code>?</code> להפוך שגיאת I/O ל-<code>StoreError</code> אוטומטית.</p><p>באמצע, <code>IntoResponse</code> מתרגם כל שגיאה לקוד סטטוס, פעם אחת. אחרי זה ה-handlers מחזירים <code>Result&lt;_, StoreError&gt;</code> ומשתמשים ב-<code>?</code>. היזהר לא להדליף הודעות פנימיות בתשובות 5xx.</p><p>בשכבה העליונה, <code>main</code> מחזירה <strong><code>anyhow::Result&lt;T&gt;</code></strong>. מוסיפים <code>.context("...")</code> לכל <code>?</code> שבלעדיו נאבד "מה ניסינו לעשות". הסתכל על השגיאה המודפסת: השורה הראשונה אומרת איזה קובץ, והסיבה אומרת למה. לא מחזירים <code>anyhow::Error</code> מ-API של ספרייה, כי מי שקורא לה לא יכול לעשות עליו match.</p><p>החלק האחרון הוא <strong>tracing</strong>, הסטנדרט ללוגים. האירועים (<code>info!</code>, <code>warn!</code>) נושאים שדות של מפתח וערך וחיים בתוך <strong>spans</strong>, שמוסיפים את השדות שלהם לכל מה שמתחתם, גם לאורך <code>.await</code>. התגית <code>#[instrument]</code> פותחת span לכל קריאה. הסימן <code>%</code> רושם ערך עם <code>Display</code>, והסימן <code>?</code> רושם עם <code>Debug</code>. המשתנה <code>RUST_LOG</code> קובע רמה לכל מודול, למשל <code>info,inventory=debug,hyper=warn</code>, והשכבה <code>tracing-opentelemetry</code> מייצאת את אותם spans כ-traces מבוזרים.</p><p>הקוד כתוב. אפשר להוכיח שהוא עובד?</p>`),
    sec("Tests without a port, and a strict reviewer", "טסטים בלי port, ומבקר קפדן",
      `<p>Testing is built into cargo, so there's no framework to choose. Unit tests sit next to the code in a <code>#[cfg(test)]</code> module and can test private functions. Integration tests go in <code>tests/</code> and use the crate as an outsider would. In the sample, look at how the second test calls the router:</p>${RS_TEST}<p><strong><code>oneshot</code></strong> sends one request straight into the router: no port, no network, milliseconds per test. That's why the service had a separate <code>fn app</code>. <strong><code>#[tokio::test]</code></strong> gives each async test its own runtime. Add <code>flavor = "multi_thread"</code> when a test needs real parallelism. If you need a real database, start one in CI with testcontainers and keep those tests in <code>tests/</code>.</p><p>There's a third kind that you get for free. Code blocks in <code>///</code> comments are compiled and run by <code>cargo test</code>, so the examples in your docs can't go stale.</p><p>The last two commands review the code. <strong>rustfmt</strong> ends style debates: <code>cargo fmt</code> fixes the format, and <code>--check</code> verifies it in CI. <strong>clippy</strong> has hundreds of lints. It finds needless clones, an <code>.unwrap()</code> on an <code>Option</code> right after <code>is_some()</code>, or a lock held across an await. With <code>-D warnings</code> in CI the count stays at zero.</p><p>When the project grows, add <code>cargo nextest</code> (a faster runner), <code>cargo audit</code> or <code>cargo deny</code> (CVEs and licenses in dependencies), <code>cargo llvm-cov</code> (coverage) and <code>criterion</code> (benchmarks).</p><p>Everything is green, on a debug build. That's not what we ship.</p>`,
      `<p>הבדיקות מובנות ב-cargo, ולכן אין framework לבחור. טסטים של יחידה יושבים ליד הקוד, במודול <code>#[cfg(test)]</code>, ויכולים לבדוק גם פונקציות פרטיות. טסטים של אינטגרציה נכנסים לתיקייה <code>tests/</code> ומשתמשים ב-crate כמו מישהו מבחוץ. בדוגמה, הסתכל איך הטסט השני קורא ל-router:</p>${RS_TEST}<p><strong>הקריאה <code>oneshot</code></strong> שולחת בקשה אחת ישר לתוך ה-router: בלי port, בלי רשת, כמה מילישניות לטסט. בשביל זה הייתה בשירות פונקציה נפרדת, <code>fn app</code>. <strong>התגית <code>#[tokio::test]</code></strong> נותנת לכל טסט async את ה-runtime שלו. מוסיפים <code>flavor = "multi_thread"</code> כשטסט צריך מקביליות אמיתית. אם צריך DB אמיתי, מרימים אחד ב-CI עם testcontainers, ושומרים את הטסטים האלה בתיקייה <code>tests/</code>.</p><p>יש סוג שלישי שמקבלים בחינם. בלוקי קוד בהערות <code>///</code> מתקמפלים ורצים ב-<code>cargo test</code>, ולכן הדוגמאות בתיעוד שלך לא מתיישנות.</p><p>שתי הפקודות האחרונות מבקרות את הקוד. <strong>הכלי rustfmt</strong> סוגר ויכוחי סגנון: <code>cargo fmt</code> מתקן את הפורמט, ו-<code>--check</code> בודק אותו ב-CI. <strong>בכלי clippy</strong> יש מאות כללים. הוא מוצא clones מיותרים, <code>.unwrap()</code> על <code>Option</code> מיד אחרי <code>is_some()</code>, או נעילה שמוחזקת לאורך await. עם <code>-D warnings</code> ב-CI המספר נשאר אפס.</p><p>כשהפרויקט גדל, מוסיפים את <code>cargo nextest</code> (מריץ מהיר יותר), את <code>cargo audit</code> או <code>cargo deny</code> (פגיעויות ורישיונות בתלויות), את <code>cargo llvm-cov</code> לכיסוי ואת <code>criterion</code> למדידת ביצועים.</p><p>הכול ירוק, על build של debug. זה לא מה ששולחים.</p>`),
    sec("The release build and a small image", "בניית release ו-image קטן",
      `<p>A debug build is 10-50x slower than a release build, so always benchmark and ship with <code>--release</code>. The sample tunes the release profile, builds for other platforms, and ends with a Dockerfile. Notice which Debian version each <code>FROM</code> line uses:</p>${RS_BUILD}<p><strong>LTO and <code>codegen-units = 1</code></strong> let the compiler optimize across crate boundaries. The result is usually a few percent faster and noticeably smaller, and the build takes longer. <code>strip</code> removes the symbols, which also makes profiles and backtraces unreadable. If you need them, use the commented lines with <code>debug = "line-tables-only"</code>, or strip only a copy.</p><p>Now the Debian versions. A normal build links to glibc, the C library of the system, dynamically. The image it runs on therefore needs the same glibc version or a newer one. <code>GLIBC_2.39 not found</code> means that you built on a newer distro than you run on.</p><p>The <code>*-linux-musl</code> target avoids the problem: it produces one fully static file that runs even on <code>scratch</code>. musl's memory allocator is slow with many threads, so such services usually add <code>mimalloc</code> or <code>jemalloc</code>. For <strong>TLS</strong>, choose the <code>rustls</code> feature of your crates over OpenSSL (<code>native-tls</code>). It doesn't need the system's OpenSSL, so musl and cross builds are much simpler.</p><p>For <strong>another CPU</strong>, <code>rustup target add</code> is enough when all the code is Rust. Anything with C dependencies needs a C cross toolchain, and <code>cargo zigbuild</code> or <code>cross</code> supply one.</p><p>In Docker, the build image is ~1.5 GB. The final image is ~25 MB on distroless/cc, or the binary plus ~2 MB on distroless/static. The cache mounts keep the registry and <code>target/</code> between builds. Without them every change recompiles every dependency.</p><p>The small image is in production, and we're back at the opening scene.</p>`,
      `<p>build של debug איטי פי 10 עד 50 מ-build של release, ולכן תמיד מודדים ושולחים עם <code>--release</code>. הדוגמה מכווננת את ה-profile של release, בונה לפלטפורמות אחרות, ונגמרת ב-Dockerfile. שים לב באיזו גרסת Debian משתמשת כל שורת <code>FROM</code>:</p>${RS_BUILD}<p><strong>האפשרויות LTO ו-<code>codegen-units = 1</code></strong> נותנות לקומפיילר לייעל גם מעבר לגבולות של crate. התוצאה בדרך כלל מהירה יותר בכמה אחוזים וקטנה יותר באופן מורגש, וה-build ארוך יותר. האפשרות <code>strip</code> מוחקת את הסמלים, ואז גם פרופילים ו-backtraces נעשים בלתי קריאים. אם אתה צריך אותם, השתמש בשורות שבהערה עם <code>debug = "line-tables-only"</code>, או הרץ strip רק על עותק.</p><p>עכשיו לגרסאות של Debian. build רגיל מקשר דינמית את glibc, ספריית ה-C של המערכת. לכן ה-image שבו הוא רץ צריך את אותה גרסת glibc או חדשה יותר. השגיאה <code>GLIBC_2.39 not found</code> אומרת שבנית על הפצה חדשה יותר מזו שאתה רץ עליה.</p><p>ה-target מסוג <code>*-linux-musl</code> עוקף את הבעיה: הוא מייצר קובץ אחד סטטי לגמרי, שרץ אפילו על <code>scratch</code>. מנגנון הקצאת הזיכרון של musl איטי כשיש הרבה threads, ולכן בשירותים כאלה מוסיפים בדרך כלל <code>mimalloc</code> או <code>jemalloc</code>. בשביל <strong>TLS</strong>, בחר ב-crates שלך את ה-feature <code>rustls</code> ולא את OpenSSL (<code>native-tls</code>). הוא לא צריך את OpenSSL של המערכת, ולכן builds של musl ושל פלטפורמות אחרות פשוטים בהרבה.</p><p>בשביל <strong>מעבד אחר</strong>, הפקודה <code>rustup target add</code> מספיקה כשכל הקוד הוא Rust. כל מה שיש בו תלויות C צריך toolchain של C לפלטפורמת היעד, ואותו מספקים <code>cargo zigbuild</code> או <code>cross</code>.</p><p>ב-Docker, ה-image של שלב ה-build שוקל בערך 1.5 GB. ה-image הסופי שוקל בערך 25 MB על בסיס distroless/cc, ועל distroless/static הוא בגודל ה-binary ועוד כ-2 MB. ה-cache mounts שומרים את ה-registry ואת <code>target/</code> בין builds. בלעדיהם, כל שינוי מקמפל מחדש את כל התלויות.</p><p>ה-image הקטן נמצא ב-production, וחזרנו לסצנה מהפתיחה.</p>`),
    sec("Finding the line that froze the service", "למצוא את השורה שהקפיאה את השירות",
      `<p>Slow under load, with an idle CPU. Measure before you change anything. The sample has a tool for each kind of question: where the CPU goes, what the tasks are doing, and where a panic came from:</p>${RS_DEBUG}<p>Our tool is the second one. <strong>tokio-console</strong> shows how often each task is polled and its busy time against its idle time. It warns about tasks that run too long between two <code>.await</code>s, and that's exactly what a blocking call looks like. There is our file read, and <code>spawn_blocking</code> fixes it.</p><p>If the CPU had been <em>high</em>, we'd start with a <strong>flame graph</strong>. <code>cargo flamegraph</code> wraps <code>perf record</code>, and Rust binaries work with the same Linux tools as C++. Wide boxes are where the CPU goes. The usual suspects are allocations in a hot loop, cloning large values, JSON conversion and lock contention.</p><p>If <em>memory</em> grows, remember that there is no GC and memory is freed at the exact <code>drop</code>. Look for a cache or a channel without a bound, or for allocator fragmentation. jemalloc's profiling or <code>heaptrack</code> finds the source.</p><p>A <strong>panic</strong> is different from an error. Errors are expected (bad input, timeouts) and travel as <code>Result</code>. A panic is a bug. Inside a tokio task it ends only that task, and its <code>JoinHandle</code> gets a <code>JoinError</code>. Inside an axum handler the connection is dropped, unless <code>CatchPanicLayer</code> turns it into a 500. With <code>panic = "abort"</code> any panic kills the process. <strong><code>RUST_BACKTRACE=1</code></strong> prints the stack: read down to the first frame in your crate, here <code>store.rs:42</code>. Without line tables you see function names only, and a stripped binary loses even those.</p><blockquote>💡 One word you'll meet when you read crates is <code>unsafe</code>. An <code>unsafe { }</code> block unlocks five things the compiler can't check, such as dereferencing a raw pointer or calling a C function. It doesn't turn off the borrow checker. It marks where a human must prove safety, so keep these blocks tiny, wrap them in a safe API, and write a <code>// SAFETY:</code> comment on each. Calls between languages (FFI) go both ways: <code>extern "C"</code> with <code>bindgen</code> to call C libraries, and <code>#[unsafe(no_mangle)] extern "C" fn</code> (or PyO3 for Python) to expose Rust to others.</blockquote><p>The one thing to remember from this lesson: never block a tokio worker. For the tools behind the flame graph, continue to <a href="#/lesson/linux-perf-tracing">profiling and tracing with perf</a>. To compare with the same kind of service in Go, read <a href="#/lesson/lang-go-hands-on">a real Go service</a>.</p>`,
      `<p>איטי תחת עומס, עם CPU פנוי. קודם מודדים, ורק אחר כך משנים. בדוגמה יש כלי לכל סוג של שאלה: לאן הולך ה-CPU, מה עושים ה-tasks, ומאיפה הגיע panic:</p>${RS_DEBUG}<p>הכלי שלנו הוא השני, <strong>tokio-console</strong>. הוא מראה כמה פעמים כל task רץ, ומה זמן העבודה שלו מול זמן ההמתנה. הוא מתריע על tasks שרצים יותר מדי זמן בין שני <code>.await</code>, ובדיוק ככה נראית קריאה חוסמת. הנה קריאת הקובץ שלנו, ו-<code>spawn_blocking</code> פותר אותה.</p><p>אם ה-CPU היה <em>גבוה</em>, היינו מתחילים מ-<strong>flame graph</strong>. הפקודה <code>cargo flamegraph</code> עוטפת את <code>perf record</code>, וקבצי הרצה של Rust עובדים עם אותם כלים של לינוקס כמו C++. קופסאות רחבות הן המקום שאליו הולך ה-CPU. החשודים הרגילים הם הקצאות בלולאה חמה, clone של ערכים גדולים, המרה מ-JSON ואליו ותחרות על נעילות.</p><p>אם <em>הזיכרון</em> גדל, זכור שאין GC ושזיכרון משתחרר בדיוק ב-<code>drop</code>. חפש cache או channel בלי גבול, או פרגמנטציה של ה-allocator. את המקור מוצאים עם ה-profiling של jemalloc או עם <code>heaptrack</code>.</p><p>יש הבדל בין <strong>panic</strong> לשגיאה. שגיאות הן דבר צפוי (קלט גרוע, timeouts) ועוברות כ-<code>Result</code>. לעומתן, panic הוא באג. בתוך task של tokio הוא מסיים רק את ה-task הזה, וה-<code>JoinHandle</code> שלו מקבל <code>JoinError</code>. בתוך handler של axum החיבור נסגר, אלא אם <code>CatchPanicLayer</code> הופך את זה ל-500. עם <code>panic = "abort"</code> כל panic הורג את התהליך. <strong>המשתנה <code>RUST_BACKTRACE=1</code></strong> מדפיס את ה-stack: קרא כלפי מטה עד ה-frame הראשון ב-crate שלך, כאן <code>store.rs:42</code>. בלי line tables רואים רק שמות פונקציות, וב-binary שעבר strip גם הם נעלמים.</p><blockquote>💡 מילה אחת שתפגוש כשתקרא crates היא <code>unsafe</code>. בלוק <code>unsafe { }</code> פותח חמישה דברים שהקומפיילר לא יכול לבדוק, כמו גישה דרך raw pointer או קריאה לפונקציית C. הוא לא מכבה את ה-borrow checker. הוא מסמן איפה אדם צריך להוכיח שהקוד בטוח, ולכן שומרים את הבלוקים האלה קטנים, עוטפים אותם ב-API בטוח, וכותבים הערת <code>// SAFETY:</code> על כל אחד. קריאות בין שפות (FFI) עובדות לשני הכיוונים: <code>extern "C"</code> יחד עם <code>bindgen</code> כדי לקרוא לספריות C, ו-<code>#[unsafe(no_mangle)] extern "C" fn</code> (או PyO3 בשביל Python) כדי לחשוף קוד Rust לאחרים.</blockquote><p>הדבר האחד לזכור מהשיעור הזה: אף פעם לא חוסמים worker של tokio. בשביל הכלים שמאחורי ה-flame graph, המשך אל <a href="#/lesson/linux-perf-tracing">profiling ו-tracing עם perf</a>. כדי להשוות לשירות מאותו סוג ב-Go, קרא את <a href="#/lesson/lang-go-hands-on">שירות Go אמיתי</a>.</p>`)
  ],
  diagram: "client --HTTP--> TcpListener --> Router --\"/items/{id}\"--> extractors (State, Path, Json) --> handler --> IntoResponse --> response\n                                                                                   |\n                                     tokio runtime: N worker threads  <-- tasks: tokio::spawn, every .await yields\n                                     blocking pool (up to 512)       <-- spawn_blocking: files, sync drivers, CPU work\nSIGTERM --> shutdown_signal() --> axum::serve(..).with_graceful_shutdown --> drain in-flight --> exit 0",
  handsOn: [
    { cmd: "cargo new svc && cd svc && cargo add axum tokio --features tokio/full && cargo add serde --features derive && cargo run", what: b("Create an axum service skeleton and run it (paste the router from the lesson into src/main.rs).", "ליצור שלד של שירות axum ולהריץ אותו. הדבק את קוד ה-router מהשיעור לתוך src/main.rs לפני ההרצה.") },
    { cmd: "cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test", what: b("The CI gate: formatting, lints as errors, then every test.", "השער של ה-CI: פורמט, כללי lint כשגיאות, ואז כל הטסטים.") },
    { cmd: "cargo build --release && ls -lh target/release/ && RUST_BACKTRACE=1 RUST_LOG=debug ./target/release/svc", what: b("Build the release binary, check its size, and run it with backtraces and debug logs.", "לבנות את ה-binary של release, לבדוק את הגודל שלו, ולהריץ אותו עם backtraces ולוגים ברמת debug.") }
  ],
  mnemonic: b("TOKIO, AXUM, ANYHOW, TRACING, CLIPPY, RELEASE: and never block a worker.",
              "שש תחנות בדרך: tokio ← axum ← anyhow ← tracing ← clippy ← release, ולאורך כולן לא חוסמים worker של tokio אף פעם."),
  pitfalls: [
    b("Blocking inside async (<code>std::thread::sleep</code>, sync DB drivers, <code>std::fs</code>, heavy CPU loops): the whole service stalls under load. Use async APIs or <code>spawn_blocking</code>.", "חסימה בתוך async (קריאה ל-<code>std::thread::sleep</code>, דרייבר DB סינכרוני, <code>std::fs</code> או לולאות CPU כבדות): תחת עומס כל השירות נתקע. משתמשים ב-APIs של async, או מעבירים את החלק החוסם ל-<code>spawn_blocking</code> במקום."),
    b("Holding a <code>std::sync::MutexGuard</code> across <code>.await</code>: the future is no longer <code>Send</code> and won't spawn, or with tokio's Mutex the lock is held for the whole wait. Copy what you need, drop the guard, then await.", "החזקה של <code>std::sync::MutexGuard</code> לאורך <code>.await</code>: ה-future כבר לא <code>Send</code> ואי אפשר להפעיל אותו עם spawn, ועם ה-Mutex של tokio הנעילה מוחזקת לאורך כל ההמתנה. מעתיקים את מה שצריך, משחררים את ה-guard, ורק אז ממתינים."),
    b("Old axum 0.7 tutorials with <code>/:id</code> routes on axum 0.8: the router panics at startup. Use <code>/{id}</code>.", "מדריכים ישנים של axum 0.7 עם נתיבי <code>/:id</code> על axum 0.8: ה-router נופל ב-panic כבר בעלייה. כותבים <code>/{id}</code>."),
    b("Building on <code>rust:1</code> (newest Debian) and running on an older distroless image: <code>GLIBC_2.xx not found</code> at startup. Pin the build image to the runtime's Debian, or build for musl.", "בנייה על <code>rust:1</code> (ה-Debian החדש ביותר) והרצה על image ישן יותר של distroless: השגיאה <code>GLIBC_2.xx not found</code> בעלייה. נועלים את image ה-build לאותה גרסת Debian, או בונים ל-musl.")
  ],
  interview: [
    { q: b("p99 latency of your Rust service jumps under load while CPU is low. What do you suspect and how do you confirm it?", "ה-p99 של שירות ה-Rust שלך קופץ תחת עומס, וה-CPU נמוך. מה אתה חושד ואיך אתה מאשר?"),
      a: b("A blocking call on a tokio worker: a sync DB or HTTP client, std::fs, a big hash or compression loop, or a std Mutex held while contended. With few workers, a handful of such calls starve every other task. I'd confirm with tokio-console (tasks with long busy time per poll), or a perf flame graph showing worker threads sitting in a syscall or a lock. Fix: async clients, spawn_blocking for the blocking part, a dedicated pool for CPU work, and a timeout around every outbound call.",
           "קריאה חוסמת על worker של tokio: לקוח DB או HTTP סינכרוני, std::fs, לולאת hash או דחיסה גדולה, או Mutex רגיל שיש עליו תחרות. כשיש מעט workers, כמה קריאות כאלה מרעיבות את כל שאר ה-tasks. הייתי מאשר עם tokio-console (tasks עם זמן עבודה ארוך בכל poll), או עם flame graph של perf שמראה worker threads תקועים ב-syscall או בנעילה. התיקון: לקוחות async, spawn_blocking לחלק החוסם, pool ייעודי לעבודת CPU, ו-timeout על כל קריאה החוצה.") },
    { q: b("anyhow or thiserror: which do you use where?", "מתי משתמשים ב-anyhow ומתי ב-thiserror?"),
      a: b("thiserror in libraries and domain layers: a typed enum the caller can match on, with #[from] so ? converts lower errors. anyhow in binaries and glue code: one error type, .context() on each step, and the full cause chain when it reaches main or a log. At the HTTP boundary I implement IntoResponse for the domain error to map each variant to a status code once.",
           "ב-thiserror משתמשים בספריות ובשכבת הדומיין: enum עם טיפוס שהקורא יכול לעשות עליו match, עם #[from] כדי ש-? ימיר שגיאות מהשכבה שמתחת. ב-anyhow משתמשים בקבצי הרצה ובקוד חיבור: טיפוס שגיאה אחד, .context() בכל שלב, ושרשרת הסיבות המלאה כשהשגיאה מגיעה ל-main או ללוג. בגבול ה-HTTP אני מממש IntoResponse לשגיאת הדומיין, כדי למפות כל variant לקוד סטטוס במקום אחד.") },
    { q: b("How do you ship a Rust service as a small, secure container?", "איך שולחים שירות Rust כ-container קטן ומאובטח?"),
      a: b("Multi-stage build: compile in a rust image pinned to the same Debian release as the runtime, with cache mounts for the registry and target, cargo build --release --locked, LTO and strip in the release profile. Copy only the binary into distroless/cc-debian13:nonroot, or build for musl with rustls and use distroless/static. Exec-form ENTRYPOINT so the binary is PID 1 and gets SIGTERM, graceful shutdown in code, and cargo audit or cargo deny in CI for dependency CVEs.",
           "בנייה בכמה שלבים: מקמפלים ב-image של Rust שנעול לאותה גרסת Debian כמו ה-runtime, עם cache mounts ל-registry ול-target, מריצים cargo build --release --locked, ושמים LTO ו-strip ב-profile של release. מעתיקים רק את ה-binary ל-distroless/cc-debian13:nonroot, או בונים ל-musl עם rustls, ואז distroless/static מספיק. ה-ENTRYPOINT בצורת exec כדי שה-binary יהיה PID 1 ויקבל SIGTERM, כיבוי מסודר בקוד, ו-cargo audit או cargo deny ב-CI כדי לתפוס פגיעויות בתלויות.") }
  ],
  quiz: [
    { q: b("A handler calls <code>std::thread::sleep(Duration::from_secs(1))</code> on a 4-worker tokio runtime. What happens under 100 concurrent requests?", "פונקציית handler קוראת ל-<code>std::thread::sleep(Duration::from_secs(1))</code> על runtime של tokio עם 4 workers. מה קורה תחת 100 בקשות במקביל?"),
      options: [b("Nothing special: tokio moves the sleep to another thread", "שום דבר מיוחד: tokio מעביר את ה-sleep ל-thread אחר"), b("Each worker is frozen for a second at a time, so about 4 requests finish per second and every other task waits", "כל worker קפוא שנייה בכל פעם, אז מסתיימות בערך 4 בקשות בשנייה וכל שאר ה-tasks מחכים"), b("Compile error: sleep is not allowed in async fn", "שגיאת קומפילציה: אסור sleep בתוך async fn"), b("The runtime panics", "ה-runtime נופל ב-panic")], answer: 1,
      explain: b("std::thread::sleep blocks the OS thread, and tokio only switches tasks at .await. Use tokio::time::sleep(...).await.", "הקריאה std::thread::sleep חוסמת את ה-thread של מערכת ההפעלה, ו-tokio מחליף tasks רק ב-.await. במקום זה כותבים tokio::time::sleep(...).await, שמשחרר את ה-thread.") },
    { q: b("On axum 0.8 you register <code>.route(\"/items/:id\", get(h))</code>. What happens?", "על axum 0.8 רשמת <code>.route(\"/items/:id\", get(h))</code>. מה קורה?"),
      options: [b("It works the same as /items/{id}", "זה עובד כמו /items/{id} בדיוק"), b("It matches only the literal path /items/:id", "זה תופס רק את הנתיב המילולי /items/:id"), b("Building the router panics with a message to use {id}", "בניית ה-router נופלת ב-panic עם הודעה להשתמש ב-{id}"), b("Compile error", "שגיאת קומפילציה")], answer: 2,
      explain: b("axum 0.8 switched to {param} and {*wildcard}, and rejects segments starting with : at startup so old routes don't silently stop matching.", "בגרסה 0.8 עברו ל-{param} ול-{*wildcard}, והמערכת דוחה מקטעים שמתחילים ב-: כבר בעלייה, כדי שנתיבים ישנים לא יפסיקו לעבוד בשקט.") },
    { q: b("A client POSTs valid JSON that is missing a required field to a handler taking <code>Json&lt;Item&gt;</code>. What does axum return?", "לקוח שולח JSON תקין, אבל חסר בו שדה חובה, ל-handler שמקבל <code>Json&lt;Item&gt;</code> כארגומנט. מה תהיה התשובה?"),
      options: [b("200 with the field set to its default", "200, והשדה מקבל ערך ברירת מחדל"), b("400 Bad Request", "400 Bad Request"), b("415 Unsupported Media Type", "415 Unsupported Media Type"), b("422 Unprocessable Entity", "422 Unprocessable Entity")], answer: 3,
      explain: b("Syntax errors are 400, a wrong Content-Type is 415, and JSON that doesn't fit the type is 422. Add #[serde(default)] if the field is optional.", "שגיאת תחביר היא 400, Content-Type שגוי הוא 415, ו-JSON שלא מתאים לטיפוס הוא 422. אם השדה אופציונלי, מסמנים אותו ב-#[serde(default)] והבעיה נפתרת.") },
    { q: b("Where should a library crate's public functions get their error type from?", "מאיפה פונקציות ציבוריות של crate שהוא ספרייה צריכות לקבל את טיפוס השגיאה שלהן?"),
      options: [b("anyhow::Error, so it's flexible", "מ-anyhow::Error, כדי שיהיה גמיש"), b("A typed enum, usually derived with thiserror", "מ-enum עם טיפוס, בדרך כלל עם derive של thiserror"), b("String", "מ-String"), b("panic! with a message", "מ-panic! עם הודעה")], answer: 1,
      explain: b("Callers need to match on what went wrong (not found vs unavailable). anyhow erases the type, which is fine in applications but not in a library API.", "מי שקורא צריך לעשות match על מה שהשתבש (לא נמצא מול לא זמין). הספרייה anyhow מוחקת את הטיפוס, וזה בסדר באפליקציה אבל לא ב-API של ספרייה.") }
  ],
  related: ["lang-rust-essentials", "lang-go-hands-on", "go-concurrency", "linux-perf-tracing", "docker-images", "obs-traces", "k8s-probes"]
});

/* ---------- Glossary ---------- */
G("Borrow checker", "lang-rust-essentials", "The part of the Rust compiler that enforces ownership and borrowing: many shared references or one mutable reference, and no reference outliving its value.", "החלק בקומפיילר של Rust שאוכף בעלות והשאלה: הרבה הפניות לקריאה או הפניה אחת לכתיבה, ואף הפניה לא חיה יותר מהערך שלה.");
G("Ownership (Rust)", "lang-rust-essentials", "Rust's memory model: every value has one owner, assignment moves it, and the value is freed when its owner goes out of scope, with no garbage collector.", "מודל הזיכרון של Rust: לכל ערך יש בעלים אחד, השמה מעבירה אותו, והערך משתחרר כשהבעלים יוצא מה-scope, וכל זה בלי garbage collector שרץ ברקע.", ["move semantics"]);
G("Cargo", "lang-rust-essentials", "Rust's build tool and package manager: builds, runs tests, fetches crates from crates.io and pins them in Cargo.lock.", "כלי ה-build ומנהל החבילות של Rust: בונה, מריץ טסטים, מוריד crates מ-crates.io ונועל את הגרסאות שלהם בקובץ Cargo.lock של הפרויקט.", ["crates.io", "Cargo.toml"]);
G("Tokio", "lang-rust-hands-on", "The standard async runtime for Rust: runs many tasks on a few worker threads, with async I/O, timers, channels and a separate pool for blocking work.", "ה-runtime הסטנדרטי ל-async ב-Rust: מריץ הרבה tasks על מעט worker threads, עם I/O אסינכרוני, טיימרים, channels ו-pool נפרד לעבודה חוסמת.");
})();

