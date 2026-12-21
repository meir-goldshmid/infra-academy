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
  analogy: b("A value in Rust is a library book with one owner. The owner can let many people read it at the same table, or let one person write notes in it, but never both at once. When the owner leaves, the book goes back on the shelf by itself. And the librarian checks every loan before the library opens, not while you are reading.",
             "ערך ב-Rust הוא ספר בספרייה עם בעלים אחד. הבעלים יכול לתת להרבה אנשים לקרוא בו סביב אותו שולחן, או לתת לאדם אחד לכתוב בו הערות, אבל אף פעם לא את שניהם ביחד. כשהבעלים יוצא, הספר חוזר למדף לבד. והספרן בודק כל השאלה עוד לפני שהספרייה נפתחת, ולא תוך כדי קריאה."),
  sections: [
    sec("Why Rust, and where infra meets it", "למה Rust, ואיפה פוגשים אותה בתשתיות",
      `<p>Rust is a compiled systems language (1.0 in 2015) that promises three things together: <strong>memory safety without a garbage collector</strong>, <strong>no data races</strong>, checked at compile time, and <strong>C/C++-level speed</strong> with steady latency, because nothing ever pauses to collect garbage.</p><ul><li><strong>Virtualization:</strong> Firecracker, the microVM behind AWS Lambda and Fargate, is written in Rust.</li><li><strong>Proxies and data planes:</strong> Linkerd2-proxy (the Linkerd sidecar) and Pingora, the proxy framework Cloudflare built to replace NGINX for much of its traffic.</li><li><strong>Data and observability:</strong> Vector (logs and metrics pipeline) and TiKV (the distributed key-value store under TiDB).</li><li><strong>Developer tools:</strong> ripgrep, and uv and ruff, the Python package manager and linter that are 10-100x faster than the tools they replace.</li><li><strong>Operating systems:</strong> the Linux kernel accepts Rust code since 6.1, and Android writes most new low-level code in Rust; its share of memory-safety bugs dropped sharply as a result.</li></ul><p>The price is a steep first month: the compiler rejects code that would "probably work" in Go or Java, and builds are slower. Rust pays off in proxies, node agents, CLIs and anything with tight p99 or memory budgets. For a CRUD service or a control plane, Go is usually enough.</p>`,
      `<p>שפת Rust היא שפת מערכת מקומפלת (גרסה 1.0 יצאה ב-2015) שמבטיחה שלושה דברים ביחד: <strong>בטיחות זיכרון בלי garbage collector</strong>, <strong>אפס data races</strong> שנבדקים בזמן קומפילציה, ו<strong>מהירות ברמה של C ו-C++</strong> עם latency יציב, כי אף פעם לא עוצרים לאסוף זבל.</p><ul><li><strong>וירטואליזציה:</strong> ה-microVM בשם Firecracker, שמריץ את AWS Lambda ואת Fargate, כתוב כולו ב-Rust מקצה לקצה.</li><li><strong>פרוקסים ו-data planes:</strong> ה-sidecar של Linkerd שנקרא Linkerd2-proxy, וגם Pingora, ה-framework שבנתה Cloudflare כדי להחליף את NGINX ברוב התעבורה שלה.</li><li><strong>נתונים ו-observability:</strong> הכלי Vector (צינור ללוגים ול-metrics) ו-TiKV, מאגר ה-key-value המבוזר שמתחת ל-TiDB.</li><li><strong>כלי פיתוח:</strong> הכלי ripgrep, וגם uv ו-ruff, מנהל החבילות וה-linter של Python שמהירים פי 10-100 מהכלים שהם מחליפים.</li><li><strong>מערכות הפעלה:</strong> ה-kernel של לינוקס מקבל קוד Rust מאז גרסה 6.1, ו-Android כותבת את רוב הקוד החדש ברמה הנמוכה ב-Rust. כתוצאה, אחוז באגי הזיכרון שלה ירד בחדות.</li></ul><p>המחיר הוא חודש ראשון קשה: הקומפיילר דוחה קוד ש"כנראה יעבוד" ב-Go או ב-Java, וה-build איטי יותר. השפה משתלמת בפרוקסים, ב-agents שרצים על כל node, בכלי CLI ובכל מקום עם תקציב הדוק של p99 או של זיכרון. לשירות CRUD או ל-control plane, בדרך כלל Go מספיקה.</p>`),
    sec("Cargo: build, run, test, dependencies", "הכלי cargo: build, הרצה, טסטים ותלויות",
      `<p><strong>cargo</strong> is the build tool, package manager and test runner in one. A package is a <strong>crate</strong>; public crates live on <strong>crates.io</strong> and their docs are generated on docs.rs.</p>${RS_CARGO}<ul><li><strong>Versions are semver with caret by default:</strong> <code>"1.0.228"</code> accepts any 1.x at or above it. <code>Cargo.lock</code> pins the exact versions; commit it for binaries and services so every build is the same. CI runs <code>cargo build --locked</code> to fail if it is out of date.</li><li><strong>Features</strong> turn on optional parts of a crate (<code>features = ["derive"]</code>). Many "missing function" errors are a feature you didn't enable.</li><li><strong>Editions</strong> (2015, 2018, 2021, 2024) let the language change syntax without breaking old code: each crate picks its edition, and crates of different editions link together.</li><li><strong>rustup</strong> installs and updates the toolchain; a new stable Rust ships every 6 weeks. Pin it per repo with a <code>rust-toolchain.toml</code> file.</li></ul><blockquote>💡 Your inner loop is <code>cargo check</code>, not <code>cargo build</code>: it type-checks and runs the borrow checker without generating code, often several times faster. Editors run it (through rust-analyzer) on every save.</blockquote>`,
      `<p>הכלי <strong>cargo</strong> הוא כלי build, מנהל חבילות ומריץ טסטים באחד. חבילה נקראת <strong>crate</strong>. ה-crates הציבוריים יושבים ב-<strong>crates.io</strong>, והתיעוד שלהם נבנה אוטומטית באתר docs.rs.</p>${RS_CARGO}<ul><li><strong>הגרסאות הן semver, עם caret כברירת מחדל:</strong> הערך <code>"1.0.228"</code> מקבל כל גרסה 1.x שגבוהה ממנו. הקובץ <code>Cargo.lock</code> נועל את הגרסאות המדויקות. בשירותים ובקבצי הרצה עושים לו commit, כדי שכל build יהיה זהה. ב-CI מריצים <code>cargo build --locked</code>, שנכשל אם הקובץ לא מעודכן.</li><li><strong>ה-features</strong> מדליקים חלקים אופציונליים של crate, כמו <code>features = ["derive"]</code> בדוגמה. הרבה שגיאות של "פונקציה לא קיימת" הן בעצם feature שלא הדלקת.</li><li><strong>ה-editions</strong> (2015, 2018, 2021 ו-2024) מאפשרים לשפה לשנות תחביר בלי לשבור קוד ישן: כל crate בוחר edition משלו, ו-crates מ-editions שונים מתחברים זה לזה בלי בעיה.</li><li><strong>הכלי rustup</strong> מתקין ומעדכן את ה-toolchain. גרסת stable חדשה יוצאת כל 6 שבועות, ואפשר לנעול גרסה לכל ריפו עם קובץ <code>rust-toolchain.toml</code> בשורש.</li></ul><blockquote>💡 הלולאה היומיומית שלך היא <code>cargo check</code> ולא <code>cargo build</code>: הוא בודק טיפוסים ומריץ את ה-borrow checker בלי לייצר קוד, ולרוב מהיר פי כמה. העורך מריץ אותו (דרך rust-analyzer) בכל שמירה.</blockquote>`),
    sec("Ownership, borrowing and lifetimes", "בעלות, השאלה ו-lifetimes",
      `<p>Three rules replace the garbage collector: <strong>each value has exactly one owner</strong>; <strong>when the owner goes out of scope, the value is dropped</strong> (memory freed, files closed); and at any moment you may have <strong>either many shared borrows <code>&amp;T</code> or one mutable borrow <code>&amp;mut T</code></strong>, never both.</p>${RS_OWN}<ul><li><strong>Move vs copy:</strong> assigning a <code>String</code>, <code>Vec</code> or struct <em>moves</em> it; the old name is dead. Small plain types (<code>i32</code>, <code>bool</code>, <code>char</code>, <code>f64</code>) are <code>Copy</code> and are just duplicated. <code>.clone()</code> is an explicit, visible deep copy.</li><li><strong>Passing to a function</strong> follows the same rule: <code>f(s)</code> gives <code>s</code> away, <code>f(&amp;s)</code> lends it to read, <code>f(&amp;mut s)</code> lends it to change.</li><li><strong>One writer or many readers</strong> is exactly the rule that prevents data races, and also iterator invalidation in a single thread (changing a <code>Vec</code> while you hold a reference into it).</li><li><strong>Lifetimes</strong> (<code>'a</code>) are not something you set; they are labels that tell the compiler how long a reference must stay valid. Most are inferred. You write them when a function returns a reference and the compiler can't tell which input it comes from, or when a struct holds a reference.</li></ul><blockquote>💡 Coming from Go or Java: when the borrow checker fights you, the quick escape is to own the data (<code>.clone()</code>, <code>String</code> instead of <code>&amp;str</code> in structs). Optimize the clones later, if a profile says so.</blockquote>`,
      `<p>שלושה כללים מחליפים את ה-garbage collector: <strong>לכל ערך יש בעלים אחד בדיוק</strong>. <strong>כשהבעלים יוצא מה-scope, הערך משתחרר</strong> (הזיכרון חוזר, קבצים נסגרים). ובכל רגע נתון מותר <strong>או הרבה השאלות משותפות <code>&amp;T</code> או השאלה אחת לכתיבה <code>&amp;mut T</code></strong>, אף פעם לא את שתיהן.</p>${RS_OWN}<ul><li><strong>העברה (move) מול העתקה (copy):</strong> השמה של <code>String</code>, של <code>Vec</code> או של struct <em>מעבירה</em> אותו, והשם הישן מת. טיפוסים קטנים ופשוטים (<code>i32</code>, <code>bool</code>, <code>char</code>, <code>f64</code>) הם <code>Copy</code> ופשוט משוכפלים. הקריאה ל-<code>.clone()</code> היא העתקה עמוקה, מפורשת וגלויה.</li><li><strong>העברה לפונקציה</strong> עובדת לפי אותו כלל: <code>f(s)</code> נותן את <code>s</code> במתנה, <code>f(&amp;s)</code> משאיל לקריאה, ו-<code>f(&amp;mut s)</code> משאיל לשינוי.</li><li><strong>כותב אחד או הרבה קוראים</strong> הוא בדיוק הכלל שמונע data races, וגם באג של iterator שמתקלקל בתוך thread אחד (שינוי של <code>Vec</code> בזמן שאתה מחזיק הפניה לתוכו).</li><li><strong>ה-lifetimes</strong> (<code>'a</code>) הם לא משהו שאתה קובע. אלה תוויות שאומרות לקומפיילר כמה זמן הפניה חייבת להישאר תקפה, ורובן מוסקות לבד. כותבים אותן כשפונקציה מחזירה הפניה והקומפיילר לא יודע מאיזה קלט היא באה, או כש-struct מחזיק הפניה.</li></ul><blockquote>💡 אם אתה מגיע מ-Go או מ-Java: כשה-borrow checker נלחם בך, הדרך המהירה החוצה היא להחזיק את הנתונים בבעלות (קריאה ל-<code>.clone()</code>, או <code>String</code> במקום <code>&amp;str</code> בתוך structs). את ה-clones מייעלים אחר כך, אם profiler מראה שצריך.</blockquote>`),
    sec("Structs, enums, match, Option, Result and ?", "מבנים, enum ו-match, וטיפול בשגיאות עם Option ו-Result",
      `<p>Rust has no null and no exceptions. Absence and failure are ordinary values, and <code>match</code> forces you to handle every case.</p>${RS_ENUM}<ul><li><strong>Enums carry data</strong> (like sealed classes or tagged unions). <code>match</code> is exhaustive: add a new variant and every <code>match</code> that forgot it stops compiling. That is the refactoring safety net.</li><li><strong><code>Option&lt;T&gt;</code></strong> is <code>Some(T)</code> or <code>None</code>. You can't use the <code>T</code> without unwrapping, so "nil pointer dereference" can't happen by accident.</li><li><strong><code>Result&lt;T, E&gt;</code></strong> is <code>Ok(T)</code> or <code>Err(E)</code>. The <code>?</code> operator returns the error to the caller right away, converting it with <code>From</code> if needed. It is Go's <code>if err != nil { return err }</code> in one character.</li><li><strong><code>.unwrap()</code> and <code>.expect("msg")</code></strong> turn <code>None</code> or <code>Err</code> into a <strong>panic</strong>. Fine in tests and for "this truly can't happen"; a bug in a request path.</li><li><strong><code>#[derive(...)]</code></strong> generates common traits for you: <code>Debug</code> for <code>{:?}</code> printing, <code>Clone</code>, <code>PartialEq</code> for <code>==</code>, and later serde's <code>Serialize</code>.</li></ul>`,
      `<p>אין ב-Rust ערך null ואין exceptions. היעדר של ערך וכישלון הם ערכים רגילים, ו-<code>match</code> מכריח אותך לטפל בכל מקרה.</p>${RS_ENUM}<ul><li><strong>ה-enums נושאים נתונים</strong>, בדומה ל-sealed classes או ל-tagged unions בשפות אחרות. הביטוי <code>match</code> חייב לכסות הכול: מוסיפים variant חדש, וכל <code>match</code> ששכח אותו מפסיק להתקמפל. זו רשת הביטחון של refactoring.</li><li><strong>הטיפוס <code>Option&lt;T&gt;</code></strong> הוא <code>Some(T)</code> או <code>None</code>. אי אפשר להשתמש ב-<code>T</code> בלי לפתוח אותו, ולכן גישה למצביע nil לא יכולה לקרות בטעות.</li><li><strong>הטיפוס <code>Result&lt;T, E&gt;</code></strong> הוא <code>Ok(T)</code> או <code>Err(E)</code>. האופרטור <code>?</code> מחזיר את השגיאה לקורא מיד, וממיר אותה עם <code>From</code> אם צריך. זה ה-<code>if err != nil { return err }</code> של Go בתו אחד.</li><li><strong>הקריאות <code>.unwrap()</code> ו-<code>.expect("msg")</code></strong> הופכות <code>None</code> או <code>Err</code> ל-<strong>panic</strong>. זה בסדר בטסטים ובמקרים ש"באמת לא יכולים לקרות", ובאג אם זה בנתיב של בקשה.</li><li><strong>השורה <code>#[derive(...)]</code></strong> מייצרת בשבילך traits נפוצים: <code>Debug</code> להדפסה עם <code>{:?}</code>, <code>Clone</code>, <code>PartialEq</code> בשביל <code>==</code>, ובהמשך גם <code>Serialize</code> של serde.</li></ul>`),
    sec("Traits, generics, collections and smart pointers", "ממשקים, generics, אוספים ומצביעים חכמים",
      `<p>A <strong>trait</strong> is an interface: a set of methods a type promises to have. Generics are bounded by traits. You need to <em>read</em> these fluently long before you design your own.</p>${RS_TRAIT}<ul><li><strong>Read <code>T: Healthy</code></strong> as "any type T that implements Healthy". <code>impl Healthy</code> in an argument means the same. <code>where</code> clauses just move the bounds after the signature.</li><li><strong><code>dyn Healthy</code></strong> is a trait object: different types in one list, through a pointer (<code>Box</code>, <code>&amp;</code>, <code>Arc</code>).</li><li><strong>Collections:</strong> <code>Vec&lt;T&gt;</code> (growable array), <code>HashMap&lt;K, V&gt;</code> with the handy <code>entry()</code> API, <code>HashSet</code>, <code>VecDeque</code>, <code>BTreeMap</code> (sorted). Iterators (<code>.iter().filter().map().collect()</code>) compile to the same code as a hand-written loop.</li><li><strong><code>String</code> vs <code>&amp;str</code>:</strong> <code>String</code> owns its bytes; <code>&amp;str</code> is a borrowed view. Functions take <code>&amp;str</code>, structs usually hold <code>String</code>. Both are UTF-8, so <code>s[0]</code> doesn't compile: a "character" can be several bytes.</li></ul><p><strong>Smart pointers in one paragraph:</strong> <code>Box&lt;T&gt;</code> puts a value on the heap with one owner (recursive types, trait objects). <code>Rc&lt;T&gt;</code> is a reference-counted shared owner for one thread; <code>Arc&lt;T&gt;</code> is the same with atomic counts, safe across threads. Shared ownership gives read-only access, so to mutate through it you add interior mutability: <code>RefCell&lt;T&gt;</code> (one thread, borrow rules checked at run time, panics if broken) or <code>Mutex&lt;T&gt;</code>/<code>RwLock&lt;T&gt;</code> (threads). The everyday pattern for shared state in a service is <code>Arc&lt;Mutex&lt;T&gt;&gt;</code>. The compiler's <code>Send</code> and <code>Sync</code> marker traits stop you from sending an <code>Rc</code> to another thread.</p>`,
      `<p>ה-<strong>trait</strong> הוא interface: אוסף מתודות שטיפוס מתחייב שיהיו לו, וה-generics מוגבלים לפי traits. צריך לדעת <em>לקרוא</em> את זה בשטף הרבה לפני שתתכנן כאלה בעצמך.</p>${RS_TRAIT}<ul><li><strong>את <code>T: Healthy</code> קוראים</strong> "כל טיפוס T שמממש את Healthy". הכתיבה <code>impl Healthy</code> בארגומנט אומרת אותו דבר, ופסוקית <code>where</code> רק מזיזה את ההגבלות לסוף החתימה.</li><li><strong>הטיפוס <code>dyn Healthy</code></strong> הוא trait object: טיפוסים שונים ברשימה אחת, דרך מצביע (<code>Box</code>, <code>&amp;</code> או <code>Arc</code>).</li><li><strong>אוספים:</strong> <code>Vec&lt;T&gt;</code> הוא מערך שגדל, ל-<code>HashMap&lt;K, V&gt;</code> יש את ה-API הנוח <code>entry()</code>, ויש גם <code>HashSet</code>, <code>VecDeque</code> ו-<code>BTreeMap</code> הממוין. שרשרת של iterators (<code>.iter().filter().map().collect()</code>) מתקמפלת לאותו קוד כמו לולאה שכתבת ביד.</li><li><strong>ההבדל בין <code>String</code> ל-<code>&amp;str</code>:</strong> ה-<code>String</code> מחזיק את הבתים בבעלות, וה-<code>&amp;str</code> הוא תצוגה מושאלת. פונקציות מקבלות <code>&amp;str</code>, ו-structs מחזיקים בדרך כלל <code>String</code>. שניהם UTF-8, ולכן <code>s[0]</code> לא מתקמפל: "תו" יכול להיות כמה בתים.</li></ul><p><strong>מצביעים חכמים בפסקה אחת:</strong> הטיפוס <code>Box&lt;T&gt;</code> שם ערך על ה-heap עם בעלים אחד, ומשמש לטיפוסים רקורסיביים ול-trait objects שונים. <code>Rc&lt;T&gt;</code> הוא בעלות משותפת עם מונה הפניות בתוך thread אחד, ו-<code>Arc&lt;T&gt;</code> הוא אותו דבר עם מונה אטומי, בטוח בין threads. בעלות משותפת נותנת גישה לקריאה בלבד, אז כדי לשנות דרכה מוסיפים interior mutability: <code>RefCell&lt;T&gt;</code> בתוך thread אחד (חוקי ההשאלה נבדקים בזמן ריצה, ו-panic אם הופרו), או <code>Mutex&lt;T&gt;</code> ו-<code>RwLock&lt;T&gt;</code> בין threads. בשירות, למצב משותף משתמשים כמעט תמיד ב-<code>Arc&lt;Mutex&lt;T&gt;&gt;</code> כתבנית יומיומית. ה-traits המסמנים <code>Send</code> ו-<code>Sync</code> הם מה שמונע ממך לשלוח <code>Rc</code> ל-thread אחר.</p>`),
    sec("How to read a borrow-checker error", "איך לקרוא שגיאה שה-borrow checker מדפיס",
      `<p>rustc errors are long because they are good. Read them as a story with three labels: <em>where the borrow starts</em>, <em>where the conflict happens</em>, <em>where the borrow is still used</em>.</p>${RS_ERR}<ol><li><strong>The code</strong> (<code>E0502</code>) and the headline: which rule you broke. <code>rustc --explain E0502</code> prints a full explanation with examples.</li><li><strong>The <code>----</code> label</strong>: where the first borrow was taken.</li><li><strong>The <code>^^^^</code> label</strong>: the line the compiler refuses.</li><li><strong>"later used here"</strong>: why the first borrow is still alive. Borrows end at their <em>last use</em>, not at the end of the block, so often moving one line fixes it.</li></ol><p>And the error is real, not pedantry: <code>push</code> may reallocate the vector to a bigger buffer, and <code>first</code> would point into freed memory. In C++ this compiles and becomes a use-after-free; in Rust it doesn't compile.</p><ul><li><strong>E0382 "use of moved value"</strong>: you gave the value away. Borrow with <code>&amp;</code>, or <code>.clone()</code>.</li><li><strong>E0499 "cannot borrow as mutable more than once"</strong>: two <code>&amp;mut</code> alive together. Split the work, or use indices.</li><li><strong>E0597 "does not live long enough"</strong>: a reference outlives what it points to. Return an owned value instead.</li><li><strong>"cannot be sent between threads safely"</strong>: an <code>Rc</code> or <code>RefCell</code> crossed into a thread or a tokio task. Use <code>Arc</code> and <code>Mutex</code>.</li></ul>`,
      `<p>השגיאות של rustc ארוכות כי הן טובות. קוראים אותן כמו סיפור עם שלוש תוויות: <em>איפה ההשאלה התחילה</em>, <em>איפה ההתנגשות</em>, ו<em>איפה ההשאלה עדיין בשימוש</em>.</p>${RS_ERR}<ol><li><strong>הקוד</strong> (<code>E0502</code>) והכותרת: איזה כלל שברת. הפקודה <code>rustc --explain E0502</code> מדפיסה הסבר מלא עם דוגמאות.</li><li><strong>התווית <code>----</code></strong>: איפה נלקחה ההשאלה הראשונה.</li><li><strong>התווית <code>^^^^</code></strong>: השורה שהקומפיילר מסרב לה.</li><li><strong>השורה "later used here"</strong>: למה ההשאלה הראשונה עדיין חיה. השאלה נגמרת ב<em>שימוש האחרון</em> בה, לא בסוף הבלוק, ולכן הרבה פעמים הזזה של שורה אחת פותרת את זה.</li></ol><p>והשגיאה אמיתית, לא קטנוניות: הפעולה <code>push</code> עלולה להעביר את הווקטור ל-buffer גדול יותר, ואז <code>first</code> יצביע לזיכרון ששוחרר. ב-C++ זה מתקמפל והופך ל-use-after-free, וב-Rust זה פשוט לא מתקמפל.</p><ul><li><strong>שגיאת E0382 "use of moved value":</strong> נתת את הערך במתנה. משאילים עם <code>&amp;</code>, או קוראים ל-<code>.clone()</code>.</li><li><strong>שגיאת E0499 "cannot borrow as mutable more than once":</strong> שתי השאלות <code>&amp;mut</code> חיות ביחד. מפצלים את העבודה, או עובדים עם אינדקסים.</li><li><strong>שגיאת E0597 "does not live long enough":</strong> הפניה חיה יותר זמן ממה שהיא מצביעה עליו. מחזירים ערך בבעלות במקום הפניה.</li><li><strong>השגיאה "cannot be sent between threads safely":</strong> ערך מסוג <code>Rc</code> או <code>RefCell</code> עבר ל-thread או ל-task של tokio. עוברים ל-<code>Arc</code> ול-<code>Mutex</code>.</li></ul>`)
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
strip = "symbols"       # drop the symbol table: a smaller binary
debug = "line-tables-only"   # optional: keep file:line for backtraces and profilers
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
FROM rust:1-bookworm AS build              # same Debian as the runtime image: glibc must match
WORKDIR /src
COPY . .
RUN --mount=type=cache,target=/usr/local/cargo/registry \\
    --mount=type=cache,target=/src/target \\
    cargo build --release --locked && cp target/release/inventory /inventory

# glibc, libgcc, CA certs and a nonroot user; no shell, no package manager
FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /inventory /inventory
ENTRYPOINT ["/inventory"]
# musl build instead? use gcr.io/distroless/static-debian12:nonroot`);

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
  analogy: b("A tokio runtime is a small kitchen with a few chefs and many orders. A chef starts a dish, puts it in the oven (.await), and cooks something else until the timer rings. If a chef stands staring at one pot (a blocking call), every order assigned to him waits. Long jobs like baking bread go to a separate back room (spawn_blocking) so the line keeps moving.",
             "ה-runtime של tokio הוא מטבח קטן עם מעט טבחים והרבה הזמנות. טבח מתחיל מנה, מכניס אותה לתנור (.await), ומבשל משהו אחר עד שהטיימר מצלצל. אם טבח עומד ובוהה בסיר אחד (קריאה חוסמת), כל ההזמנות שלו מחכות. עבודות ארוכות כמו אפיית לחם עוברות לחדר אחורי נפרד (spawn_blocking), כדי שהתור ימשיך לזוז."),
  sections: [
    sec("Async Rust with tokio", "קוד async ב-Rust עם tokio",
      `<p>An <code>async fn</code> returns a <strong>future</strong>: a state machine that does nothing until something polls it. Rust has no built-in runtime, so a crate supplies one; for services that is <strong>tokio</strong>. It runs many tasks on a few worker threads and switches between them at every <code>.await</code>.</p>${RS_ASYNC}<ul><li><strong><code>tokio::spawn</code></strong> starts a task that runs on its own. It must be <code>'static</code> and <code>Send</code>: own its data (<code>move</code>, <code>Arc</code>) and don't hold an <code>Rc</code> or a <code>std::sync::MutexGuard</code> across an <code>.await</code>.</li><li><strong><code>select!</code></strong> races futures; the losers are <strong>dropped</strong>, which is how cancellation works in Rust. A future dropped in the middle stops at its last <code>.await</code>, so keep work between awaits consistent.</li><li><strong>Why blocking is bad:</strong> tokio is cooperative. A task only gives the thread back at <code>.await</code>. <code>std::thread::sleep</code>, a sync database driver, <code>std::fs</code> or a 200 ms hash loop freeze that worker, and with 4 workers, four such calls stop the whole service.</li><li><strong><code>spawn_blocking</code></strong> moves blocking work to a separate pool (up to 512 threads by default). For long CPU work, use a dedicated pool such as rayon.</li></ul>`,
      `<p>פונקציה מסוג <code>async fn</code> מחזירה <strong>future</strong>: מכונת מצבים שלא עושה כלום עד שמישהו מריץ אותה (poll). ל-Rust אין runtime מובנה, ולכן crate מספק אותו, ובשירותים זה <strong>tokio</strong>. הוא מריץ הרבה tasks על מעט worker threads ומחליף ביניהם בכל <code>.await</code>.</p>${RS_ASYNC}<ul><li><strong>הפונקציה <code>tokio::spawn</code></strong> מפעילה task שרץ בעצמו. הוא חייב להיות <code>'static</code> ו-<code>Send</code>: שיחזיק את הנתונים שלו בבעלות (עם <code>move</code> או <code>Arc</code>), ושלא יחזיק <code>Rc</code> או <code>std::sync::MutexGuard</code> לאורך <code>.await</code>.</li><li><strong>המאקרו <code>select!</code></strong> מריץ כמה futures במרוץ, והמפסידים <strong>נזרקים</strong> (drop). ככה עובד ביטול ב-Rust. future שנזרק באמצע עוצר ב-<code>.await</code> האחרון שלו, אז שמור שהעבודה בין שני awaits תשאיר מצב תקין.</li><li><strong>למה חסימה זה רע:</strong> tokio עובד בשיתוף פעולה, ו-task מחזיר את ה-thread רק ב-<code>.await</code>. קריאה ל-<code>std::thread::sleep</code>, דרייבר סינכרוני ל-DB, <code>std::fs</code> או לולאת hash של 200 ms מקפיאים את ה-worker. עם 4 workers, ארבע קריאות כאלה עוצרות את כל השירות.</li><li><strong>הפונקציה <code>spawn_blocking</code></strong> מעבירה עבודה חוסמת ל-pool נפרד (עד 512 threads כברירת מחדל). לעבודת CPU ארוכה משתמשים ב-pool ייעודי כמו rayon.</li></ul>`),
    sec("An HTTP service with axum", "שירות HTTP עם axum",
      `<p><strong>axum</strong> is the most common Rust web framework, built by the tokio team on hyper and tower. Handlers are plain async functions; their arguments are <strong>extractors</strong> that pull data out of the request.</p>${RS_AXUM}<ul><li><strong>Routes:</strong> since axum 0.8, path parameters are written <code>/{id}</code> and a wildcard is <code>/{*rest}</code>. The old <code>/:id</code> syntax panics when the router is built, with a message telling you to switch.</li><li><strong>Extractors:</strong> <code>Path</code>, <code>Query</code>, <code>State</code>, <code>HeaderMap</code>, <code>Json</code>. The one that reads the body (<code>Json</code>) must be the <em>last</em> argument. Bad JSON gets 400, a valid JSON missing a field gets <strong>422</strong>, a wrong <code>Content-Type</code> gets 415, all without your code.</li><li><strong>serde</strong> does the JSON: <code>#[derive(Serialize, Deserialize)]</code>, plus attributes like <code>#[serde(rename_all = "camelCase")]</code> and <code>#[serde(default)]</code>.</li><li><strong>Shared state:</strong> a <code>Clone</code> struct of <code>Arc</code>s, passed once with <code>with_state</code>. A <code>std::sync::Mutex</code> is fine if you never hold it across <code>.await</code>; otherwise use tokio's.</li><li><strong>Graceful shutdown:</strong> <code>with_graceful_shutdown</code> stops accepting on SIGTERM and waits for in-flight requests. Keep the total under the pod's <code>terminationGracePeriodSeconds</code>.</li></ul><blockquote>💡 Middleware comes from <strong>tower-http</strong>: <code>TraceLayer</code> (a span per request), <code>TimeoutLayer</code>, <code>CompressionLayer</code>, <code>CorsLayer</code>, <code>CatchPanicLayer</code>, added with <code>.layer(...)</code>.</blockquote>`,
      `<p>ה-framework הנפוץ ביותר ל-web ב-Rust הוא <strong>axum</strong>, שצוות tokio בנה מעל hyper ו-tower. ה-handlers הם פונקציות async רגילות, והארגומנטים שלהן הם <strong>extractors</strong> ששולפים נתונים מהבקשה.</p>${RS_AXUM}<ul><li><strong>נתיבים:</strong> מאז axum 0.8 כותבים פרמטרים בנתיב כ-<code>/{id}</code>, ו-wildcard הוא <code>/{*rest}</code>. התחביר הישן <code>/:id</code> נופל ב-panic כשה-router נבנה, עם הודעה שאומרת לך לעבור.</li><li><strong>ה-extractors:</strong> יש <code>Path</code>, <code>Query</code>, <code>State</code>, <code>HeaderMap</code> ו-<code>Json</code>. זה שקורא את ה-body (<code>Json</code>) חייב להיות הארגומנט <em>האחרון</em>. על JSON שבור חוזר 400, על JSON תקין שחסר בו שדה חוזר <strong>422</strong>, ועל <code>Content-Type</code> שגוי חוזר 415, בלי שורת קוד שלך.</li><li><strong>הספרייה serde</strong> עושה את ה-JSON: <code>#[derive(Serialize, Deserialize)]</code>, ועוד attributes כמו <code>#[serde(rename_all = "camelCase")]</code> ו-<code>#[serde(default)]</code>.</li><li><strong>מצב משותף:</strong> struct עם <code>Clone</code> שמחזיק <code>Arc</code>-ים, ומועבר פעם אחת עם <code>with_state</code>. אפשר להשתמש ב-<code>std::sync::Mutex</code> אם אף פעם לא מחזיקים אותו לאורך <code>.await</code>, ואחרת משתמשים בזה של tokio.</li><li><strong>כיבוי מסודר:</strong> הקריאה <code>with_graceful_shutdown</code> מפסיקה לקבל חיבורים כשמגיע SIGTERM ומחכה לבקשות שבאמצע. שמור שהזמן הכולל יהיה קצר מ-<code>terminationGracePeriodSeconds</code> של ה-Pod.</li></ul><blockquote>💡 ה-middleware מגיע מ-<strong>tower-http</strong>: יש <code>TraceLayer</code> (span לכל בקשה), <code>TimeoutLayer</code>, <code>CompressionLayer</code>, <code>CorsLayer</code> ו-<code>CatchPanicLayer</code>, ומוסיפים אותם עם <code>.layer(...)</code> על ה-router.</blockquote>`),
    sec("Errors and tracing: thiserror, anyhow and spans", "שגיאות ו-tracing: הספריות thiserror ו-anyhow, ו-spans",
      `<p>The rule of thumb: <strong>libraries define typed errors with thiserror</strong> so callers can <code>match</code> on them; <strong>applications use anyhow</strong>, which wraps any error, adds context and prints the whole chain.</p>${RS_ERRS}<ul><li><strong>thiserror</strong> generates <code>Display</code> and <code>From</code> for your enum. <code>#[from]</code> is what lets <code>?</code> convert a lower error automatically.</li><li><strong>anyhow</strong>: <code>anyhow::Result&lt;T&gt;</code> in <code>main</code> and glue code, <code>.context("...")</code> on every <code>?</code> that would otherwise lose the "what were we doing". Never return <code>anyhow::Error</code> from a library API: callers can't match on it.</li><li><strong>At the HTTP edge</strong>, implement <code>IntoResponse</code> for your error once; handlers then return <code>Result&lt;_, StoreError&gt;</code> and use <code>?</code>. Don't leak internal messages for 5xx.</li><li><strong>tracing</strong> is the standard for logs: events (<code>info!</code>, <code>warn!</code>) with key-value fields, inside <strong>spans</strong> that add context to everything below them, including across <code>.await</code>. <code>#[instrument]</code> makes a span per call. <code>%</code> records with <code>Display</code>, <code>?</code> with <code>Debug</code>. The <code>tracing-opentelemetry</code> layer exports the same spans as distributed traces.</li><li><strong>RUST_LOG</strong> sets levels per module: <code>info,inventory=debug,hyper=warn</code>.</li></ul>`,
      `<p>כלל האצבע: <strong>ספריות מגדירות שגיאות עם טיפוס בעזרת thiserror</strong>, כדי שמי שקורא להן יוכל לעשות עליהן <code>match</code>. <strong>אפליקציות משתמשות ב-anyhow</strong>, שעוטף כל שגיאה, מוסיף הקשר ומדפיס את כל השרשרת.</p>${RS_ERRS}<ul><li><strong>הספרייה thiserror</strong> מייצרת <code>Display</code> ו-<code>From</code> ל-enum שלך. השדה <code>#[from]</code> הוא מה שמאפשר ל-<code>?</code> להמיר שגיאה מהשכבה שמתחת אוטומטית.</li><li><strong>הספרייה anyhow</strong>: משתמשים ב-<code>anyhow::Result&lt;T&gt;</code> ב-<code>main</code> ובקוד חיבור, ומוסיפים <code>.context("...")</code> לכל <code>?</code> שבלעדיו נאבד "מה ניסינו לעשות". לא מחזירים <code>anyhow::Error</code> מ-API של ספרייה, כי אי אפשר לעשות עליו match.</li><li><strong>בקצה ה-HTTP</strong> מממשים פעם אחת <code>IntoResponse</code> לשגיאה שלך, ואז ה-handlers מחזירים <code>Result&lt;_, StoreError&gt;</code> ומשתמשים ב-<code>?</code>. לא מדליפים הודעות פנימיות בתשובות 5xx.</li><li><strong>הספרייה tracing</strong> היא הסטנדרט ללוגים: אירועים (<code>info!</code>, <code>warn!</code>) עם שדות של מפתח וערך, בתוך <strong>spans</strong> שמוסיפים הקשר לכל מה שמתחתם, גם לאורך <code>.await</code>. התגית <code>#[instrument]</code> יוצרת span לכל קריאה. הסימן <code>%</code> רושם עם <code>Display</code>, והסימן <code>?</code> רושם עם <code>Debug</code>. השכבה <code>tracing-opentelemetry</code> מייצאת את אותם spans כ-traces מבוזרים.</li><li><strong>המשתנה RUST_LOG</strong> קובע רמות לכל מודול: <code>info,inventory=debug,hyper=warn</code>.</li></ul>`),
    sec("Tests, clippy and rustfmt", "טסטים, clippy ו-rustfmt",
      `<p>Testing is built in: no framework to choose. Unit tests sit next to the code in a <code>#[cfg(test)]</code> module and can test private functions; integration tests go in <code>tests/</code> and use the crate like an outsider.</p>${RS_TEST}<ul><li><strong><code>#[tokio::test]</code></strong> gives each async test its own runtime. Add <code>flavor = "multi_thread"</code> when the test needs real parallelism.</li><li><strong><code>oneshot</code></strong> sends one request straight into the router: no port, no network, milliseconds per test. For a real database, spin one up in CI (testcontainers) and keep those tests in <code>tests/</code>.</li><li><strong>Doc tests:</strong> code blocks in <code>///</code> comments are compiled and run by <code>cargo test</code>, so examples in docs can't rot.</li><li><strong>rustfmt</strong> ends style debates: one format, <code>cargo fmt</code> to fix, <code>--check</code> in CI.</li><li><strong>clippy</strong> has hundreds of lints: needless clones, <code>.unwrap()</code> on <code>Option</code> right after an <code>is_some()</code> check, holding a lock across an await. <code>-D warnings</code> in CI keeps the count at zero.</li><li><strong>More tools:</strong> <code>cargo nextest</code> (faster runner), <code>cargo audit</code> or <code>cargo deny</code> (CVEs and licenses in dependencies), <code>cargo llvm-cov</code> (coverage), <code>criterion</code> (benchmarks).</li></ul>`,
      `<p>הבדיקות מובנות בשפה, ואין framework לבחור. טסטים של יחידה יושבים ליד הקוד, במודול <code>#[cfg(test)]</code>, ויכולים לבדוק גם פונקציות פרטיות. טסטים של אינטגרציה נכנסים לתיקייה <code>tests/</code> ומשתמשים ב-crate כמו משתמש מבחוץ.</p>${RS_TEST}<ul><li><strong>התגית <code>#[tokio::test]</code></strong> נותנת לכל טסט async את ה-runtime שלו. מוסיפים <code>flavor = "multi_thread"</code> כשהטסט צריך מקביליות אמיתית.</li><li><strong>הקריאה <code>oneshot</code></strong> שולחת בקשה אחת ישר לתוך ה-router: בלי port, בלי רשת, כמה מילישניות לטסט. בשביל DB אמיתי מרימים אחד ב-CI (עם testcontainers), ושומרים את הטסטים האלה בתיקייה <code>tests/</code>.</li><li><strong>טסטים בתיעוד:</strong> בלוקי קוד בהערות <code>///</code> מתקמפלים ורצים ב-<code>cargo test</code>, ולכן הדוגמאות בתיעוד לא מתיישנות.</li><li><strong>הכלי rustfmt</strong> סוגר ויכוחי סגנון: פורמט אחד, <code>cargo fmt</code> כדי לתקן, ו-<code>--check</code> ב-CI.</li><li><strong>הכלי clippy</strong> כולל מאות כללים: clones מיותרים, <code>.unwrap()</code> על <code>Option</code> מיד אחרי בדיקת <code>is_some()</code>, או נעילה שמוחזקת לאורך await. עם <code>-D warnings</code> ב-CI המספר נשאר אפס.</li><li><strong>עוד כלים:</strong> יש <code>cargo nextest</code> (מריץ מהיר יותר), <code>cargo audit</code> או <code>cargo deny</code> (פגיעויות ורישיונות בתלויות), <code>cargo llvm-cov</code> לכיסוי, ו-<code>criterion</code> למדידת ביצועים.</li></ul>`),
    sec("Release builds, static binaries and a small image", "בניית release, קובץ סטטי ו-image קטן",
      `<p>A debug build is 10-50x slower than a release build. Always benchmark and ship <code>--release</code>, and tune the release profile once.</p>${RS_BUILD}<ul><li><strong>LTO and <code>codegen-units = 1</code></strong> let the compiler optimize across crate boundaries: usually a few % faster and noticeably smaller, at the cost of a longer build. <code>strip</code> removes symbols, so if you need readable profiles, keep <code>debug = "line-tables-only"</code> or strip a copy.</li><li><strong>glibc vs musl:</strong> a normal build links glibc dynamically, so the runtime image needs glibc of the same version or newer (<code>GLIBC_2.39 not found</code> means you built on a newer distro). The <code>*-linux-musl</code> target gives one fully static file that runs on <code>scratch</code>. musl's allocator is slow under many threads, so musl services usually add <code>mimalloc</code> or <code>jemalloc</code>.</li><li><strong>TLS:</strong> prefer <code>rustls</code> features over OpenSSL (<code>native-tls</code>). It is pure Rust, so musl and cross builds just work.</li><li><strong>Cross-compiling:</strong> <code>rustup target add</code> is enough for pure-Rust code; anything with C dependencies needs a C cross toolchain, which <code>cargo zigbuild</code> or <code>cross</code> supply.</li><li><strong>Docker:</strong> the build image is ~1.5 GB, the final image is ~25 MB on distroless/cc or the binary plus ~2 MB on distroless/static. Cache mounts keep the registry and <code>target/</code> between builds; without them every change recompiles every dependency.</li></ul>`,
      `<p>בניית debug איטית פי 10-50 מבניית release. תמיד מודדים ושולחים עם <code>--release</code>, ומכווננים את ה-profile של release פעם אחת.</p>${RS_BUILD}<ul><li><strong>האפשרויות LTO ו-<code>codegen-units = 1</code></strong> נותנות לקומפיילר לייעל גם מעבר לגבולות של crate: בדרך כלל כמה אחוזים יותר מהר ובינארי קטן יותר באופן מורגש, במחיר של build ארוך. האפשרות <code>strip</code> מוחקת סמלים, אז אם אתה צריך פרופילים קריאים, השאר <code>debug = "line-tables-only"</code> או עשה strip לעותק.</li><li><strong>ההבדל בין glibc ל-musl:</strong> build רגיל מקשר את glibc דינמית, ולכן ה-image שבו הוא רץ צריך glibc באותה גרסה או חדשה יותר. השגיאה <code>GLIBC_2.39 not found</code> אומרת שבנית על הפצה חדשה יותר. ה-target מסוג <code>*-linux-musl</code> נותן קובץ אחד סטטי לגמרי שרץ גם על <code>scratch</code>. ה-allocator של musl איטי כשיש הרבה threads, ולכן בשירותים על musl מוסיפים בדרך כלל <code>mimalloc</code> או <code>jemalloc</code>.</li><li><strong>תעבורת TLS:</strong> עדיף ש-TLS יגיע מ-<code>rustls</code> ולא מ-<code>native-tls</code>, שמבוסס על OpenSSL של המערכת. הספרייה rustls כתובה ב-Rust טהור, ולכן builds של musl ושל פלטפורמות אחרות פשוט עובדים.</li><li><strong>בנייה לפלטפורמה אחרת:</strong> לקוד שכולו Rust, הפקודה <code>rustup target add</code> מספיקה. כל מה שיש בו תלויות C צריך toolchain של C לפלטפורמת היעד, ואותו מספקים <code>cargo zigbuild</code> או <code>cross</code>.</li><li><strong>קובץ Docker:</strong> ה-image של שלב ה-build שוקל בערך 1.5 GB, וה-image הסופי, על בסיס distroless/cc, שוקל בערך 25 MB. על distroless/static הוא בגודל ה-binary ועוד כ-2 MB בלבד. ה-cache mounts שומרים את ה-registry ואת <code>target/</code> בין builds. בלעדיהם, כל שינוי מקמפל מחדש את כל התלויות.</li></ul>`),
    sec("Performance and debugging a live service", "ביצועים ודיבוג של שירות חי",
      `<p>Measure before you optimize. On Linux, Rust binaries work with the same tools as C++: <strong>perf</strong> and flame graphs.</p>${RS_DEBUG}<ul><li><strong>Flame graphs:</strong> <code>cargo flamegraph</code> wraps <code>perf record</code>. Wide boxes are where the CPU goes; usual suspects are allocations in a hot loop, cloning large values, JSON (de)serialization and lock contention.</li><li><strong>tokio-console</strong> shows each task: how often it is polled, busy vs idle time, and warns about tasks that run too long between <code>.await</code>s, which is exactly how you find a blocking call in async code.</li><li><strong>Panics vs errors:</strong> errors are expected (bad input, timeouts) and travel as <code>Result</code>. A panic is a bug. A panic inside a tokio task ends only that task (its <code>JoinHandle</code> gets a <code>JoinError</code>); inside an axum handler the connection is dropped unless <code>CatchPanicLayer</code> turns it into a 500. With <code>panic = "abort"</code>, any panic kills the process.</li><li><strong><code>RUST_BACKTRACE=1</code></strong> prints the stack; read down to the first frame in your crate (<code>store.rs:42</code>). Without line tables in release you see function names only.</li><li><strong>Memory:</strong> no GC, so memory is freed at the exact <code>drop</code>. Growth is usually a cache or a channel without a bound, or allocator fragmentation; jemalloc with its profiling or <code>heaptrack</code> finds the source.</li></ul><p><strong><code>unsafe</code> and FFI in one paragraph:</strong> <code>unsafe { }</code> unlocks five things the compiler can't check, like dereferencing a raw pointer or calling a C function. It does not turn off the borrow checker. It marks where a human must prove safety, so keep those blocks tiny, wrap them in a safe API, and write a <code>// SAFETY:</code> comment on each. FFI goes both ways: <code>extern "C"</code> plus <code>bindgen</code> to call C libraries, and <code>#[no_mangle] extern "C" fn</code> (or PyO3 for Python) to expose Rust to other languages.</p>`,
      `<p>קודם מודדים, ואחר כך מייעלים. בלינוקס, קבצי הרצה של Rust עובדים עם אותם כלים כמו C++, כלומר <strong>perf</strong> וגרפי להבה.</p>${RS_DEBUG}<ul><li><strong>גרפי להבה (flame graphs):</strong> הפקודה <code>cargo flamegraph</code> עוטפת את <code>perf record</code> מאחורי הקלעים. קופסאות רחבות הן המקום שאליו הולך ה-CPU. החשודים הרגילים: הקצאות בלולאה חמה, clone של ערכים גדולים, המרה מ-JSON ואליו, ותחרות על נעילות.</li><li><strong>הכלי tokio-console</strong> מציג כל task: כמה פעמים הוא רץ, זמן עבודה מול זמן המתנה, ומתריע על tasks שרצים יותר מדי זמן בין שני <code>.await</code>. ככה בדיוק מוצאים קריאה חוסמת בתוך קוד async.</li><li><strong>תקלות panic מול שגיאות:</strong> שגיאות הן דבר צפוי (קלט גרוע, timeouts) ועוברות כ-<code>Result</code>, ו-panic הוא באג. כש-task של tokio נופל ב-panic, רק ה-task הזה נגמר (וה-<code>JoinHandle</code> שלו מקבל <code>JoinError</code>). בתוך handler של axum החיבור נסגר, אלא אם <code>CatchPanicLayer</code> הופך את זה ל-500. עם <code>panic = "abort"</code> כל panic הורג את התהליך.</li><li><strong>המשתנה <code>RUST_BACKTRACE=1</code></strong> מדפיס את ה-stack. קוראים כלפי מטה עד ה-frame הראשון ב-crate שלך, בדוגמה <code>store.rs:42</code> בשורה 14. בלי line tables ב-release רואים רק שמות פונקציות.</li><li><strong>זיכרון:</strong> אין GC, ולכן זיכרון משתחרר בדיוק ב-<code>drop</code>. גדילה היא בדרך כלל cache או channel בלי גבול, או פרגמנטציה של ה-allocator. מוצאים את המקור עם ה-profiling של jemalloc או עם <code>heaptrack</code>.</li></ul><p><strong>בלוקי <code>unsafe</code> ו-FFI בפסקה אחת:</strong> הבלוק <code>unsafe { }</code> פותח חמישה דברים שהקומפיילר לא יכול לבדוק, כמו גישה דרך raw pointer או קריאה לפונקציית C. הוא לא מכבה את ה-borrow checker, אלא מסמן איפה אדם צריך להוכיח שהקוד בטוח. לכן שומרים את הבלוקים האלה קטנים, עוטפים אותם ב-API בטוח, וכותבים הערת <code>// SAFETY:</code> על כל אחד. ה-FFI עובד לשני הכיוונים: <code>extern "C"</code> יחד עם <code>bindgen</code> כדי לקרוא לספריות C, ו-<code>#[no_mangle] extern "C" fn</code> (או PyO3 בשביל Python) כדי לחשוף קוד Rust לשפות אחרות.</p>`)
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
      a: b("Multi-stage build: compile in a rust image pinned to the same Debian release as the runtime, with cache mounts for the registry and target, cargo build --release --locked, LTO and strip in the release profile. Copy only the binary into distroless/cc-debian12:nonroot, or build for musl with rustls and use distroless/static. Exec-form ENTRYPOINT so the binary is PID 1 and gets SIGTERM, graceful shutdown in code, and cargo audit or cargo deny in CI for dependency CVEs.",
           "בנייה בכמה שלבים: מקמפלים ב-image של Rust שנעול לאותה גרסת Debian כמו ה-runtime, עם cache mounts ל-registry ול-target, מריצים cargo build --release --locked, ושמים LTO ו-strip ב-profile של release. מעתיקים רק את ה-binary ל-distroless/cc-debian12:nonroot, או בונים ל-musl עם rustls, ואז distroless/static מספיק. ה-ENTRYPOINT בצורת exec כדי שה-binary יהיה PID 1 ויקבל SIGTERM, כיבוי מסודר בקוד, ו-cargo audit או cargo deny ב-CI כדי לתפוס פגיעויות בתלויות.") }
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

