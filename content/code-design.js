/* Code Design track: OOP and SOLID, from the first object to runtime cost and trade-offs.
   A <pre> whose first line says "Look at:" is a complete program (TypeScript, C# or Python) that runs as is.
   After editing one, run it again: node file.ts, python file.py, or the "cs" engine in tools/dojo-node.js. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push({ term, track: "codedesign", lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

// ---------- 1. Objects and classes ----------
const L1_TWO = pre(`
// Look at: one class, two instances, and each one keeps its own state
class CircuitBreaker {
  readonly target: string;      // state: what this object remembers
  private failures = 0;
  private readonly limit: number;

  constructor(target: string, limit: number) {   // runs once per instance
    this.target = target;
    this.limit = limit;
  }
  recordFailure(): void { this.failures++; }     // behaviour: what it can do
  recordSuccess(): void { this.failures = 0; }
  get isOpen(): boolean { return this.failures >= this.limit; }
}

const payments = new CircuitBreaker("payments", 3);
const search = new CircuitBreaker("search", 3);

for (let i = 0; i < 3; i++) payments.recordFailure();
search.recordFailure();

for (const b of [payments, search]) {
  console.log(\`\${b.target}: \${b.isOpen ? "OPEN, stop calling" : "closed, keep calling"}\`);
}`);

const L1_ALIAS_BUG = pre(`
// Look at: we change the payments config, and the search config changes too
type ClientConfig = { timeoutMs: number; retry: { attempts: number } };

const defaults: ClientConfig = { timeoutMs: 1000, retry: { attempts: 3 } };

const search = defaults;      // no copy: a second name for the same object
const payments = defaults;    // and a third

payments.timeoutMs = 5000;    // "only payments needs more time"
payments.retry.attempts = 1;  // "never charge twice"

console.log("payments", JSON.stringify(payments));
console.log("search  ", JSON.stringify(search));
console.log("same object?", payments === search);

const a = 1000;               // a number is a value: assignment copies it
let b = a;
b = 5000;
console.log("numbers are copied:", a, b);`);

const L1_ALIAS_FIX = pre(`
// Look at: a shallow copy still shares the nested object, a deep copy shares nothing
type ClientConfig = { timeoutMs: number; retry: { attempts: number } };

const makeDefaults = (): ClientConfig => ({ timeoutMs: 1000, retry: { attempts: 3 } });

// Half a fix: spread copies one level only
const base = makeDefaults();
const shallow = { ...base, timeoutMs: 5000 };
shallow.retry.attempts = 1;
console.log("shallow copy: base has", base.timeoutMs, "ms and", base.retry.attempts, "attempt(s)");

// Full fix: every client gets its own object, all the way down
const search = makeDefaults();
const payments = makeDefaults();
payments.retry.attempts = 1;
console.log("fresh object: search has", search.retry.attempts, "attempts");

// Or make sharing safe: a frozen object can be shared by everyone
const shared = Object.freeze({ timeoutMs: 1000 });
try {
  (shared as { timeoutMs: number }).timeoutMs = 9;
  console.log("sloppy mode ignores the write, value is still", shared.timeoutMs);
} catch (e) {
  console.log("strict mode refuses the write:", (e as Error).name);
}`);

const L1_EQUAL = pre(`
// Look at: which lines say True, and how many endpoints each set holds
var c1 = new EndpointClass("db.internal", 5432);
var c2 = new EndpointClass("db.internal", 5432);
Console.WriteLine($"class:  == {c1 == c2}, Equals {c1.Equals(c2)}, same object {ReferenceEquals(c1, c2)}");

var r1 = new EndpointRecord("db.internal", 5432);
var r2 = new EndpointRecord("db.internal", 5432);
Console.WriteLine($"record: == {r1 == r2}, Equals {r1.Equals(r2)}, same object {ReferenceEquals(r1, r2)}");

// A set finds duplicates with GetHashCode and Equals, so the choice above is visible here
var classes = new HashSet<EndpointClass> { c1, c2 };
var records = new HashSet<EndpointRecord> { r1, r2 };
Console.WriteLine($"set of classes: {classes.Count}, set of records: {records.Count}");

class EndpointClass(string host, int port)       // equality = identity (the default)
{
    public string Host { get; } = host;
    public int Port { get; } = port;
}

record EndpointRecord(string Host, int Port);    // equality = same type and same values`);

const L1_INVARIANT = pre(`
// Look at: the bad policy dies on the line that creates it, not at 3 AM in a retry loop
class RetryPolicy {
  readonly attempts: number;
  readonly baseMs: number;
  readonly maxMs: number;

  constructor(attempts: number, baseMs: number, maxMs: number) {
    if (!Number.isInteger(attempts) || attempts < 1) throw new RangeError(\`attempts must be >= 1, got \${attempts}\`);
    if (baseMs <= 0 || maxMs < baseMs) throw new RangeError(\`need 0 < baseMs <= maxMs, got \${baseMs} and \${maxMs}\`);
    this.attempts = attempts;
    this.baseMs = baseMs;
    this.maxMs = maxMs;
  }
  // No checks here: the constructor already promised that the numbers make sense
  delays(): number[] {
    return Array.from({ length: this.attempts - 1 }, (_, i) => Math.min(this.maxMs, this.baseMs * 2 ** i));
  }
}

console.log("delays:", new RetryPolicy(6, 100, 1000).delays().join(", "));

const badInputs: [number, number, number][] = [[0, 100, 1000], [3, 500, 100], [Number("abc"), 100, 1000]];
for (const args of badInputs) {
  try {
    new RetryPolicy(...args);
  } catch (e) {
    console.log("refused:", (e as Error).message);
  }
}`);

INFRA.lessons.push({
  id: "oop-objects-classes", track: "codedesign", order: 1, icon: "🧊", level: 1, minutes: 14,
  title: b("Objects and Classes: State, Behaviour, Identity", "אובייקטים ומחלקות: state, התנהגות וזהות"),
  tldr: b("An object is some state plus the code that is allowed to change it. A class is the template, the constructor makes sure a new object starts valid, and a variable holds a reference to the object, not the object itself.",
          "אובייקט הוא state יחד עם הקוד שמותר לו לשנות אותו. class היא התבנית, ה-constructor דואג שאובייקט חדש יתחיל במצב תקין, ומשתנה מחזיק הפניה לאובייקט ולא את האובייקט עצמו."),
  intro: b(`<p>You raise one timeout. The payments client needs five seconds instead of one, so you change one line in its config and deploy. An hour later the search team writes that their requests now hang for five seconds and never retry. You didn't touch search. Or did you?</p><p>You did, and the reason is one of the first things people learn about objects and then forget: what a variable really holds. We'll start with what an object is, meet the bug that tied the two clients together, fix it in two ways, and finish with objects that refuse to be created wrong. By the end you'll be able to look at <code>const a = b</code> and say whether you now have two objects or one.</p>`,
           `<p>אתה מעלה timeout אחד. ה-client של payments צריך חמש שניות במקום אחת, אז אתה משנה שורה אחת בקונפיגורציה שלו ועושה deploy. אחרי שעה כותבים לך מצוות החיפוש שהבקשות שלהם נתקעות לחמש שניות ולא מנסות שוב. לא נגעת בחיפוש. או שכן?</p><p>כן, והסיבה היא מהדברים הראשונים שלומדים על אובייקטים ואז שוכחים: מה משתנה באמת מחזיק. נתחיל בשאלה מה זה אובייקט, נפגוש את הבאג שקשר בין שני ה-clients, נתקן אותו בשתי דרכים, ונסיים באובייקטים שמסרבים להיווצר שגויים. בסוף תוכל להסתכל על השורה <code>const a = b</code> ולומר אם יש לך עכשיו שני אובייקטים או אחד.</p>`),
  analogy: b("A class is the paper form for opening a bank account. An object is one open account: it has its own number and its own balance, and you change the balance only through the teller. Two accounts can hold the same amount and still be two accounts. And if you give your sister a second card, there is still one account with two cards.",
             "class היא הטופס לפתיחת חשבון בנק. אובייקט הוא חשבון אחד פתוח: יש לו מספר משלו ויתרה משלו, ואת היתרה משנים רק דרך הפקיד. בשני חשבונות יכול להיות אותו סכום, והם עדיין שני חשבונות. ואם נתת לאחותך כרטיס נוסף, יש עדיין חשבון אחד עם שני כרטיסים."),
  sections: [
    sec("State plus behaviour, one instance at a time", "state יחד עם התנהגות, לכל מופע בנפרד",
      `<p>Take a circuit breaker, the small guard that stops calling a service that keeps failing. It must remember how many calls failed (state) and decide when to stop calling (behaviour). Put both in one place and you have an object. The program below creates two of them and lets one fail three times.</p>${L1_TWO}<p>Only payments opened. The four words you need are all in this sample:</p><ul><li><strong>Class</strong>: the template. It is written once.</li><li><strong>Instance</strong> (object): what <code>new</code> gives you. Each one has its own <code>failures</code>, so payments is OPEN while search stays closed.</li><li><strong>Constructor</strong>: runs once per instance and fills the first state.</li><li><strong>Method</strong>: a function that gets the object as <code>this</code> (<code>self</code> in Python).</li></ul><p>Without the object you would keep a map of counters somewhere, and every caller would have to know the limit and the reset rule.</p><p>These two instances never disturb each other. So how did a change to payments reach search in our story?</p>`,
      `<p>ניקח circuit breaker, השומר הקטן שמפסיק לקרוא לשירות שנכשל שוב ושוב. הוא צריך לזכור כמה קריאות נכשלו (state) ולהחליט מתי להפסיק לקרוא (התנהגות). שים את שניהם במקום אחד, וקיבלת אובייקט. התוכנית הבאה יוצרת שניים כאלה, ונותנת לאחד מהם להיכשל שלוש פעמים.</p>${L1_TWO}<p>רק payments נפתח. ארבע המילים שתצטרך נמצאות כולן בדוגמה הזו:</p><ul><li><strong>Class</strong>: התבנית. כותבים אותה פעם אחת.</li><li><strong>מופע</strong> (instance, אובייקט): מה ש-<code>new</code> מחזיר. לכל אחד יש <code>failures</code> משלו, ולכן payments במצב OPEN בזמן ש-search נשאר סגור.</li><li><strong>Constructor</strong>: רץ פעם אחת לכל מופע וממלא את ה-state ההתחלתי.</li><li><strong>Method</strong>: פונקציה שמקבלת את האובייקט בתור <code>this</code> (או <code>self</code> ב-Python).</li></ul><p>בלי האובייקט היית מחזיק איפשהו map של מונים, וכל מי שקורא היה חייב להכיר את הסף ואת כלל האיפוס.</p><p>שני המופעים האלה לא מפריעים זה לזה אף פעם. אז איך שינוי ב-payments הגיע לחיפוש בסיפור שלנו?</p>`),
    sec("A variable holds a reference", "משתנה מחזיק הפניה",
      `<p>Somebody wrote one object with the defaults and handed it to both clients. It's a classic beginner's bug, and experienced people write it too. The line <code>const search = defaults</code> does not copy anything. It gives the same object a second name. Before you run the program, guess what the search line will print.</p>${L1_ALIAS_BUG}<p>Search now waits 5 seconds and never retries, because somebody tuned payments. Numbers, strings and booleans behave as values, so <code>a</code> stays 1000.</p><p>What exactly is shared depends on the language:</p><ul><li>In TypeScript, Python and Java, objects are always handled through references.</li><li>In C# you choose: <code>class</code> is a reference type, <code>struct</code> is a value type and is copied on assignment.</li><li>In Go a struct is a value, and you ask for sharing with a pointer (<code>*T</code>). Slices and maps still point to shared data.</li></ul><p>Now that we know the two clients share one object, how do we separate them?</p>`,
      `<p>מישהו כתב אובייקט אחד עם ברירות המחדל ונתן אותו לשני ה-clients. זה באג קלאסי של מתחילים, וגם מנוסים כותבים אותו. השורה <code>const search = defaults</code> לא מעתיקה כלום. היא נותנת לאותו אובייקט שם שני. לפני שאתה מריץ, נחש מה תדפיס השורה של search.</p>${L1_ALIAS_BUG}<p>עכשיו search מחכה 5 שניות ולא מנסה שוב אף פעם, כי מישהו כיוון את payments. מספרים, מחרוזות וערכים בוליאניים מתנהגים כערכים, ולכן <code>a</code> נשאר 1000.</p><p>מה בדיוק משותף תלוי בשפה:</p><ul><li>ב-TypeScript, ב-Python וב-Java עובדים עם אובייקטים תמיד דרך הפניות.</li><li>ב-C# אתה בוחר: <code>class</code> הוא reference type, ואילו <code>struct</code> הוא value type שמועתק בכל השמה.</li><li>ב-Go ה-struct הוא ערך, ומי שרוצה שיתוף מבקש pointer (<code>*T</code>). slices ו-maps עדיין מצביעים לנתונים משותפים.</li></ul><p>עכשיו ברור ששני ה-clients חולקים אובייקט אחד. איך מפרידים ביניהם?</p>`),
    sec("Copy, or make sharing safe", "להעתיק, או להפוך את השיתוף לבטוח",
      `<p>There are two honest fixes: give everyone a new object, or share one that nobody can change. The trap is in the middle. The program shows the half fix first, and then the two real ones.</p>${L1_ALIAS_FIX}<p>Spread (<code>{ ...base }</code>) copies one level. The nested <code>retry</code> object is still shared, so the "copy" changed the original to 1 attempt. A factory function gives each client a fresh object. <code>structuredClone(base)</code> also copies all levels of plain data.</p><p>The last lines depend on where you run them: a strict-mode file (every ES module) throws a <code>TypeError</code>, and an old-style script ignores the write. In both cases the value is safe.</p><blockquote>⚠️ Python has a twin of this bug: <code>def connect(hosts=[])</code> and a class-level <code>jobs = []</code> create <em>one</em> list for all calls and all instances. Create it inside the function or in <code>__init__</code>.</blockquote><p>With a fresh object each, search and payments can hold exactly the same numbers and still be separate. That raises a question that sounds like philosophy and turns out to be practical.</p>`,
      `<p>יש שני תיקונים ישרים: לתת לכל אחד אובייקט חדש, או לשתף אובייקט שאף אחד לא יכול לשנות. המלכודת נמצאת באמצע. התוכנית מראה קודם את חצי התיקון, ואחריו את שני התיקונים האמיתיים.</p>${L1_ALIAS_FIX}<p>התחביר <code>{ ...base }</code> מעתיק רמה אחת. האובייקט הפנימי <code>retry</code> עדיין משותף, ולכן ה"עותק" שינה את המקור לניסיון אחד. פונקציית factory נותנת לכל client אובייקט חדש. גם <code>structuredClone(base)</code> מעתיק את כל הרמות של נתונים פשוטים.</p><p>השורות האחרונות תלויות במקום שבו אתה מריץ: קובץ ב-strict mode (כל ES module) זורק <code>TypeError</code>, וסקריפט בסגנון ישן מתעלם מהכתיבה. בשני המקרים הערך מוגן.</p><blockquote>⚠️ ל-Python יש תאום של הבאג הזה: <code>def connect(hosts=[])</code>, וגם <code>jobs = []</code> ברמת ה-class, יוצרים רשימה <em>אחת</em> לכל הקריאות ולכל המופעים. צור אותה בתוך הפונקציה או ב-<code>__init__</code>.</blockquote><p>כשלכל אחד יש אובייקט משלו, search ו-payments יכולים להחזיק בדיוק אותם מספרים ועדיין להיות נפרדים. מכאן עולה שאלה שנשמעת פילוסופית, ומתברר שהיא מעשית מאוד.</p>`),
    sec("Identity or equality?", "זהות או שוויון?",
      `<p>"Are these two the same?" has two meanings. <strong>Identity</strong>: is it the same object in memory? <strong>Equality</strong>: do they mean the same thing? The type decides which one <code>==</code> asks. The program builds the same endpoint twice in each style, and then puts both copies in a set.</p>${L1_EQUAL}<p>The class compares identity, so the set keeps two entries for one database. The record compares values, so the set keeps one. That is the difference between a connection pool per endpoint and a new pool per request.</p><p>Every language has both questions, but the operators differ, and <code>==</code> in Java is the one that surprises people:</p><table><tr><th>Language</th><th>Identity</th><th>Equality</th></tr><tr><td>Python</td><td><code>is</code></td><td><code>==</code> (calls <code>__eq__</code>)</td></tr><tr><td>Java</td><td><code>==</code></td><td><code>.equals()</code></td></tr><tr><td>C#</td><td><code>ReferenceEquals</code></td><td><code>Equals</code>, and <code>==</code> on records and strings</td></tr><tr><td>TypeScript</td><td><code>===</code></td><td>nothing built in for objects: compare fields or a key string</td></tr></table><blockquote>⚠️ If you define equality, define the hash from the same fields, and don't change those fields while the object is a key in a map. Otherwise the map can't find it.</blockquote><p>So far we asked whether two objects match. Nobody has asked yet whether the values inside make sense.</p>`,
      `<p>לשאלה "האם שני אלה אותו דבר?" יש שתי משמעויות. <strong>זהות</strong> (identity): האם זה אותו אובייקט בזיכרון? <strong>שוויון</strong> (equality): האם המשמעות שלהם זהה? הטיפוס קובע איזו מהשאלות <code>==</code> שואל. התוכנית בונה את אותו endpoint פעמיים בכל סגנון, ואז מכניסה את שני העותקים ל-set.</p>${L1_EQUAL}<p>ה-class משווה זהות, ולכן ה-set שומר שתי רשומות לאותו database. ה-record משווה ערכים, ולכן נשארת אחת. זה ההבדל בין connection pool אחד לכל endpoint לבין pool חדש בכל בקשה.</p><p>בכל שפה יש את שתי השאלות, אבל האופרטורים שונים, ומי שמפתיע אנשים הוא <code>==</code> ב-Java:</p><table><tr><th>שפה</th><th>זהות</th><th>שוויון</th></tr><tr><td>Python</td><td><code>is</code></td><td><code>==</code> (קורא ל-<code>__eq__</code>)</td></tr><tr><td>Java</td><td><code>==</code></td><td><code>.equals()</code></td></tr><tr><td>C#</td><td><code>ReferenceEquals</code></td><td><code>Equals</code>, וגם <code>==</code> ב-records ובמחרוזות</td></tr><tr><td>TypeScript</td><td><code>===</code></td><td>אין משהו מובנה לאובייקטים: משווים שדות או מפתח מחרוזת</td></tr></table><blockquote>⚠️ אם הגדרת שוויון, חשב את ה-hash מאותם שדות, ואל תשנה אותם כל עוד האובייקט משמש מפתח ב-map. אחרת ה-map לא ימצא אותו.</blockquote><p>עד עכשיו שאלנו אם שני אובייקטים תואמים. אף אחד עוד לא שאל אם הערכים שבתוכם הגיוניים.</p>`),
    sec("Invariants: the constructor as a gate", "Invariants: ה-constructor הוא השער",
      `<p>An <strong>invariant</strong> is a rule that is true for the whole life of the object: "at least one attempt", "base is not above max". Check it in the constructor and every method can trust it. The loop at the end tries three bad policies.</p>${L1_INVARIANT}<p>None of the three was created, so no retry loop will ever meet them. The third case is the interesting one: <code>Number("abc")</code> is <code>NaN</code>, the classic result of a bad environment variable. <code>NaN &lt; 1</code> is false, so a simple range check lets it in. <code>Number.isInteger</code> stops it.</p><blockquote>💡 Real world: this is "fail fast at startup". A service that reads its config into objects like this one crashes in the first second of a deploy, the rollout stops, and the old pods keep serving. The same bad value found inside a retry loop at night is an incident.</blockquote><p>Back to the timeout from the beginning. Both clients held a reference to one mutable object, so a change for one was a change for both. Three habits would have prevented it: give each client a fresh object or a frozen one, decide on purpose what equality means, and check the rules in the constructor. Next, see how objects hide their state and stand in for each other in <a href="#/lesson/oop-four-pillars">the four pillars of OOP</a>, and how far good types can go in <a href="#/lesson/oop-domain-modeling">modelling the domain</a>.</p>`,
      `<p><strong>Invariant</strong> הוא כלל שנכון לכל אורך חיי האובייקט: "לפחות ניסיון אחד", "הבסיס לא גדול מהמקסימום". בדוק אותו ב-constructor, וכל method יכולה לסמוך עליו. הלולאה בסוף מנסה ליצור שלוש policies שגויות.</p>${L1_INVARIANT}<p>אף אחת מהשלוש לא נוצרה, ולכן שום לולאת retry לא תפגוש אותן. המעניין הוא המקרה השלישי: <code>Number("abc")</code> מחזיר <code>NaN</code>, התוצאה הקלאסית של משתנה סביבה שגוי. הביטוי <code>NaN &lt; 1</code> הוא false, ולכן בדיקת טווח פשוטה מכניסה אותו. <code>Number.isInteger</code> עוצר אותו.</p><blockquote>💡 מהשטח: זה "להיכשל מוקדם, כבר בעלייה". שירות שקורא את הקונפיגורציה לאובייקטים כאלה קורס בשנייה הראשונה של ה-deploy, ה-rollout נעצר, וה-Pod-ים הישנים ממשיכים לשרת. אותו ערך שגוי שמתגלה בתוך לולאת retry בלילה הוא כבר תקלה.</blockquote><p>נחזור ל-timeout מההתחלה. שני ה-clients החזיקו הפניה לאובייקט אחד שאפשר לשנות, ולכן שינוי לאחד היה שינוי לשניהם. שלושה הרגלים היו מונעים את זה: לתת לכל client אובייקט חדש או אובייקט קפוא, להחליט בכוונה מה המשמעות של שוויון, ולבדוק את הכללים ב-constructor. בהמשך תראה איך אובייקטים מסתירים state ומחליפים זה את זה בשיעור על <a href="#/lesson/oop-four-pillars">ארבעת עמודי התווך של OOP</a>, ועד כמה רחוק מגיעים טיפוסים טובים בשיעור על <a href="#/lesson/oop-domain-modeling">מודל הדומיין</a>.</p>`)
  ],
  handsOn: [
    { cmd: "node breaker.ts", what: b("Run any TypeScript sample from this track: Node 22.18+ and 24 strip the types by themselves.", "הרצת כל דוגמת TypeScript מהמסלול: Node 22.18 ומעלה ו-Node 24 מסירים את הטיפוסים לבד.") },
    { cmd: "npx -p typescript tsc --strict --noEmit breaker.ts", what: b("Type-check it. Node only removes the types, it doesn't check them.", "בדיקת הטיפוסים. Node רק מסיר אותם, הוא לא בודק.") },
    { cmd: "python -c \"a=[1]; b=a; c=a[:]; b.append(2); print(a, c, a is b, a == c)\"", what: b("Alias, copy, identity and equality in one line.", "שם נוסף, עותק, זהות ושוויון בשורה אחת.") }
  ],
  mnemonic: b("Class = form, object = open account, variable = card. Two cards, one account.", "class = טופס, אובייקט = חשבון פתוח, משתנה = כרטיס. שני כרטיסים, חשבון אחד."),
  pitfalls: [
    b("Sharing one mutable config object between clients. A change for one is a change for all.", "לשתף אובייקט config אחד שאפשר לשנות בין כמה clients. שינוי לאחד הוא שינוי לכולם."),
    b("Trusting a shallow copy. Spread, <code>list(x)</code> and <code>copy.copy</code> copy one level only.", "לסמוך על עותק שטחי. ה-spread, <code>list(x)</code> ו-<code>copy.copy</code> מעתיקים רמה אחת בלבד."),
    b("A constructor that opens connections or calls the network. It is hard to test and hard to fail cleanly. Keep it to checking and storing.", "constructor שפותח חיבורים או פונה לרשת. קשה לבדוק אותו וקשה להיכשל בו בצורה נקייה. שיסתפק בבדיקה ובשמירה."),
    b("An object that is valid only after someone also calls <code>init()</code> or <code>setUrl()</code>.", "אובייקט שנעשה תקין רק אחרי שמישהו קרא גם ל-<code>init()</code> או ל-<code>setUrl()</code>.")
  ],
  interview: [
    { q: b("What is the difference between a class and an object?", "מה ההבדל בין class לאובייקט?"),
      a: b("The class is the definition: which fields exist, which methods can touch them, and how to create a valid one. An object is one instance at run time with its own state and its own identity. One RetryPolicy class, and maybe ten policies in memory, one per downstream service.", "ה-class היא ההגדרה: אילו שדות יש, אילו methods נוגעות בהם, ואיך יוצרים מופע תקין. אובייקט הוא מופע אחד בזמן ריצה, עם state משלו וזהות משלו. יש RetryPolicy אחת כ-class, ואולי עשר policies בזיכרון, אחת לכל שירות שקוראים לו.") },
    { q: b("Two objects are equal but not identical. Give an example where it matters.", "שני אובייקטים שווים אבל לא זהים. תן דוגמה שבה זה חשוב."),
      a: b("A cache or pool keyed by an endpoint object. If equality is by identity, every request builds a new key object, never finds the old pool, and opens new connections until the database refuses. With value equality and a matching hash, all equal endpoints share one pool.", "cache או pool שהמפתח שלו הוא אובייקט endpoint. אם השוויון הוא לפי זהות, כל בקשה בונה אובייקט מפתח חדש, לא מוצאת את ה-pool הקיים ופותחת חיבורים חדשים עד שה-database מסרב. עם שוויון לפי ערך ו-hash תואם, כל ה-endpoints השווים חולקים pool אחד.") }
  ],
  quiz: [
    { q: b("<code>const a = { n: 1 }; const b = a; b.n = 2;</code> What is <code>a.n</code>?", "<code>const a = { n: 1 }; const b = a; b.n = 2;</code> מה הערך של <code>a.n</code>?"),
      options: [b("1, because a is const", "1, כי a הוא const"), b("2, because a and b are the same object", "2, כי a ו-b הם אותו אובייקט"), b("An error, const can't change", "שגיאה, const לא משתנה"), b("undefined", "undefined")], answer: 1,
      explain: b("const protects the variable from being reassigned. It says nothing about the object it points to.", "const מגן על המשתנה מהשמה מחדש. הוא לא אומר כלום על האובייקט שהמשתנה מצביע אליו.") },
    { q: b("A retry policy with <code>attempts = 0</code> should never exist. Where do you enforce it?", "policy של retry עם <code>attempts = 0</code> לא אמורה להתקיים. איפה אוכפים את זה?"),
      options: [b("In every loop that uses it", "בכל לולאה שמשתמשת בה"), b("In the code review", "ב-code review"), b("In the constructor", "ב-constructor"), b("In the logs, as a warning", "בלוגים, כאזהרה")], answer: 2,
      explain: b("One gate at creation. After it, no other code needs to check again.", "שער אחד בזמן היצירה. אחריו שום קוד אחר לא צריך לבדוק שוב.") },
    { q: b("You put an object in a hash map as a key, then change a field that its hash uses. What happens?", "שמת אובייקט כמפתח ב-hash map, ואז שינית שדה שה-hash שלו מתבסס עליו. מה קורה?"),
      options: [b("Lookups can miss it, though it is still in the map", "חיפושים עלולים לפספס אותו, למרות שהוא עדיין ב-map"), b("The map moves it to the right bucket", "ה-map מעביר אותו ל-bucket הנכון"), b("It is removed at once", "הוא נמחק מיד"), b("Nothing, maps use identity", "כלום, maps עובדים לפי זהות")], answer: 0,
      explain: b("The entry sits in the bucket of the old hash. Keys should be immutable.", "הרשומה יושבת ב-bucket של ה-hash הישן. מפתחות צריכים להיות immutable.") }
  ],
  related: ["oop-four-pillars", "oop-domain-modeling", "py-data-model", "lang-js-ts-backend", "pr-error-handling"]
});
G("Invariant (class)", "oop-objects-classes", "A rule that is true from the moment the object is created until it dies, such as 0 < base <= max.", "כלל שנכון מרגע שהאובייקט נוצר ועד שהוא מת, למשל שהבסיס חיובי ולא גדול מהמקסימום.", ["class invariant", "invariant"]);
G("Reference equality", "oop-objects-classes", "Two variables are equal only if they point to the same object in memory.", "שני משתנים שווים רק אם הם מצביעים לאותו אובייקט בזיכרון.", ["identity"]);

// ---------- 2. Four pillars ----------
const L2_ENC_BUG = pre(`
// Look at: the quota says 100, and the tenant uses 140
class Quota {
  limit: number;
  used = 0;
  constructor(limit: number) { this.limit = limit; }
}

const quota = new Quota(100);

function upload(gb: number): void {          // this caller remembers the rule
  if (quota.used + gb > quota.limit) { console.log(\`upload \${gb}: refused\`); return; }
  quota.used += gb;
  console.log(\`upload \${gb}: ok\`);
}
function restoreBackup(gb: number): void {   // written a year later, and it does not
  quota.used += gb;
  console.log(\`restore \${gb}: ok\`);
}

upload(80);
restoreBackup(60);
upload(10);
console.log(\`used \${quota.used} of \${quota.limit}\`);`);

const L2_ENC_FIX = pre(`
// Look at: there is no way to add usage without passing the check
class Quota {
  readonly limit: number;
  #used = 0;                                 // private at run time too, not only for the compiler
  constructor(limit: number) { this.limit = limit; }

  get used(): number { return this.#used; }  // reading is fine
  tryReserve(gb: number): boolean {          // the only door in
    if (gb <= 0 || this.#used + gb > this.limit) return false;
    this.#used += gb;
    return true;
  }
}

const quota = new Quota(100);
const steps: [string, number][] = [["upload", 80], ["restore", 60], ["upload", 10], ["upload", -50]];
for (const [who, gb] of steps) {
  console.log(\`\${who} \${gb}: \${quota.tryReserve(gb) ? "ok" : "refused"}\`);
}
console.log(\`used \${quota.used} of \${quota.limit}\`);`);

const L2_ABS = pre(`
// Look at: saveReport never mentions a disk, a bucket or a retry
abstract class BlobStore {
  abstract put(key: string, body: string): string;   // what, not how
}

class DiskStore extends BlobStore {
  put(key: string, body: string): string {
    return \`wrote \${body.length} bytes to /var/data/\${key}.tmp, then renamed it\`;
  }
}

class BucketStore extends BlobStore {
  #attempt = 0;
  put(key: string, body: string): string {
    while (++this.#attempt < 3) { /* 503 Slow Down, try again */ }
    return \`uploaded \${body.length} bytes to bucket/\${key} on attempt \${this.#attempt}\`;
  }
}

function saveReport(store: BlobStore, day: string): string {
  return store.put(\`reports/\${day}.csv\`, "service,cost\\napi,412\\n");
}

console.log(saveReport(new DiskStore(), "2026-12-01"));
console.log(saveReport(new BucketStore(), "2026-12-01"));`);

const L2_INH = pre(`
# Look at: the two jobs contain only their own work; timing, errors and logs are inherited
class Job:
    name = "job"

    def execute(self) -> bool:              # the shared part, written once
        print(f"[{self.name}] start")
        try:
            detail = self.run()             # filled in by the subclass
            print(f"[{self.name}] ok: {detail}")
            return True
        except Exception as e:
            print(f"[{self.name}] failed: {type(e).__name__}: {e}")
            return False

    def run(self) -> str:
        raise NotImplementedError

class RotateLogs(Job):
    name = "rotate-logs"
    def run(self) -> str:
        return "removed 14 files"

class CheckCertificates(Job):
    name = "check-certs"
    def run(self) -> str:
        days_left = 6
        if days_left < 14:
            raise RuntimeError(f"api.internal expires in {days_left} days")
        return "all fine"

results = [job.execute() for job in (RotateLogs(), CheckCertificates())]
print("exit code", 0 if all(results) else 1)`);

const L2_POLY = pre(`
// Look at: the loop has no if and no switch, and one call does three different things
interface HealthCheck {
  readonly name: string;
  check(): { ok: boolean; note: string };
}

class DiskCheck implements HealthCheck {
  readonly name = "disk";
  check() { const usedPct = 91; return { ok: usedPct < 85, note: \`\${usedPct}% used\` }; }
}
class DatabaseCheck implements HealthCheck {
  readonly name = "database";
  check() { return { ok: true, note: "SELECT 1 in 3 ms" }; }
}
class QueueCheck implements HealthCheck {
  readonly name = "queue";
  check() { const lag = 120; return { ok: lag < 1000, note: \`lag \${lag} messages\` }; }
}

const checks: HealthCheck[] = [new DiskCheck(), new DatabaseCheck(), new QueueCheck()];
let healthy = true;
for (const c of checks) {
  const r = c.check();              // which check() runs is decided by the object, at run time
  healthy &&= r.ok;
  console.log(\`\${r.ok ? "PASS" : "FAIL"} \${c.name}: \${r.note}\`);
}
console.log("HTTP", healthy ? 200 : 503);`);

INFRA.lessons.push({
  id: "oop-four-pillars", track: "codedesign", order: 2, icon: "🏛", level: 1, minutes: 14,
  title: b("The Four Pillars of OOP, With Real Services", "ארבעת עמודי התווך של OOP, על שירותים אמיתיים"),
  tldr: b("Encapsulation protects a rule, abstraction hides how, inheritance shares code, and polymorphism lets one call do the right thing for each object. The one that changes your architecture is polymorphism.",
          "Encapsulation מגן על כלל, abstraction מסתיר את האיך, inheritance משתף קוד, ו-polymorphism נותן לקריאה אחת לעשות את הדבר הנכון לכל אובייקט. מי שמשנה לך את הארכיטקטורה הוא ה-polymorphism."),
  intro: b(`<p>A tenant has a quota of 100 GB, and the dashboard says they are using 140. You open the upload code, and the check is there, correct and tested. The extra 40 GB came in through a backup restore that a colleague added a year later. In the review nobody noticed, because every line of it was fine.</p><p>Textbooks explain the four pillars of OOP with animals and shapes, so it's easy to know the four words and not know what they are for. Here each one answers a real problem: a quota, a storage backend, two nightly jobs and a health endpoint. By the end you'll be able to say which pillar would have stopped the 140 GB, and which one lets you add a feature without opening old files.</p>`,
           `<p>ל-tenant יש מכסה של 100 GB, וה-dashboard מראה שהוא משתמש ב-140. אתה פותח את הקוד של ההעלאה, והבדיקה שם, נכונה ועם טסטים. ה-40 GB העודפים נכנסו דרך שחזור מגיבוי, שמישהו מהצוות הוסיף שנה אחר כך. ב-review אף אחד לא שם לב, כי כל שורה שם הייתה תקינה.</p><p>בספרים מסבירים את ארבעת העמודים של OOP עם חיות וצורות, ולכן קל להכיר את ארבע המילים בלי לדעת בשביל מה הן. כאן כל עמוד עונה על בעיה אמיתית: מכסה, מקום אחסון, שתי משימות לילה ו-health endpoint. בסוף תוכל לומר איזה עמוד היה עוצר את ה-140 GB, ואיזה מהם מאפשר להוסיף יכולת בלי לפתוח קבצים ישנים.</p>`),
  analogy: b("Think of a power socket. The wires are behind the wall, where you can't touch them (encapsulation). You think \"socket\", not \"power station\" (abstraction). A socket with USB is a regular socket plus one thing (inheritance). And the same socket runs a kettle or a laptop, and each does its own thing (polymorphism).",
             "תחשוב על שקע חשמל. החוטים בתוך הקיר, ואתה לא יכול לגעת בהם (encapsulation). אתה חושב \"שקע\" ולא \"תחנת כוח\" (abstraction). שקע עם USB הוא שקע רגיל ועוד משהו (inheritance). ואותו שקע מפעיל קומקום או לפטופ, וכל אחד עושה את שלו (polymorphism)."),
  sections: [
    sec("Encapsulation: what goes wrong without it", "Encapsulation: מה קורה בלעדיו",
      `<p>Here is the story in a few lines. The rule about 100 GB lives in <code>upload()</code>, and the number itself is open to everyone. Follow <code>used</code> through the three calls at the bottom.</p>${L2_ENC_BUG}<p>Nobody wrote a wrong line. The person who added <code>restoreBackup</code> simply didn't know there was a rule. With public state, <strong>every</strong> writer must know <strong>every</strong> rule, forever.</p><p>Telling people to be careful doesn't scale. What if the rule and the number were in one place, and nobody could reach the number alone?</p>`,
      `<p>הנה הסיפור בכמה שורות. הכלל של 100 GB נמצא בתוך <code>upload()</code>, והמספר עצמו פתוח לכולם. עקוב אחרי <code>used</code> בשלוש הקריאות שבסוף.</p>${L2_ENC_BUG}<p>אף אחד לא כתב שורה שגויה. מי שהוסיף את <code>restoreBackup</code> פשוט לא ידע שיש כלל. כשה-state ציבורי, <strong>כל</strong> מי שכותב חייב להכיר את <strong>כל</strong> הכללים, לתמיד.</p><p>לבקש מאנשים להיזהר זה לא פתרון לאורך זמן. מה אם הכלל והמספר היו במקום אחד, ואף אחד לא היה יכול להגיע למספר לבדו?</p>`),
    sec("Encapsulation: one door", "Encapsulation: דלת אחת",
      `<p>That is <strong>encapsulation</strong>: hide the state and offer an operation that keeps the rule. The same calls run again, with one more that tries to upload minus 50 GB.</p>${L2_ENC_FIX}<p>The restore is refused, and even the negative upload is caught, because there is one door and one check. Note that the method is <code>tryReserve</code>, a business action, not <code>setUsed</code>.</p><p>How strong the lock is depends on the language. In TypeScript, <code>private</code> is checked only by the compiler, while <code>#used</code> is private at run time too. In Python, <code>_used</code> is a polite request. In C# and Java, <code>private</code> is enforced by the runtime, and reflection can go around it.</p><blockquote>⚠️ A class with a private field and a public getter and setter for it is not encapsulated. It is a public field with more typing.</blockquote><p>Encapsulation hides the number. The next pillar hides something bigger: how the work is done.</p>`,
      `<p>זה <strong>encapsulation</strong>: מסתירים את ה-state ומציעים פעולה ששומרת על הכלל. אותן קריאות רצות שוב, ונוספה אחת שמנסה להעלות מינוס 50 GB.</p>${L2_ENC_FIX}<p>השחזור נדחה, וגם ההעלאה השלילית נתפסת, כי יש דלת אחת ובדיקה אחת. שים לב שה-method נקראת <code>tryReserve</code>, פעולה עסקית, ולא <code>setUsed</code>.</p><p>כמה המנעול חזק תלוי בשפה. ב-TypeScript, המילה <code>private</code> נבדקת רק בקומפיילר, ולעומתה <code>#used</code> פרטי גם בזמן ריצה. ב-Python, השם <code>_used</code> הוא בקשה מנומסת. ב-C# וב-Java ה-runtime אוכף <code>private</code>, ו-reflection יכול לעקוף אותו.</p><blockquote>⚠️ class עם שדה פרטי ועם getter ו-setter ציבוריים לאותו שדה אינה encapsulated. זה שדה ציבורי עם יותר הקלדה.</blockquote><p>Encapsulation מסתיר את המספר. העמוד הבא מסתיר משהו גדול יותר: איך העבודה נעשית.</p>`),
    sec("Abstraction: say what, not how", "Abstraction: לומר מה, לא איך",
      `<p>Abstraction is choosing what the caller has to know. <code>saveReport</code> needs "put this under that key". It does not need rename tricks or 503 retries. Watch how different the two stores are, and how little <code>saveReport</code> knows about it.</p>${L2_ABS}<p>One store writes a temporary file and renames it, the other retries until the bucket agrees, and the function that saves the report is the same for both. A good abstraction hides a decision that may change: which vendor, which protocol, how many retries. A <strong>leaky</strong> one lets the decision out: a method <code>put(key, body, s3StorageClass)</code> tells every caller that it is S3.</p><p>Encapsulation and abstraction are easy to mix up. Encapsulation protects the inside from the caller. Abstraction protects the caller from the inside.</p><p>Our two stores had nothing in common inside. What do you do when the classes do share code?</p>`,
      `<p>Abstraction היא הבחירה מה הקורא צריך לדעת. הפונקציה <code>saveReport</code> צריכה "שים את זה תחת המפתח הזה". היא לא צריכה טריקים של rename או retries על 503. שים לב כמה שני ה-stores שונים זה מזה, וכמה מעט <code>saveReport</code> יודעת על זה.</p>${L2_ABS}<p>store אחד כותב קובץ זמני ומשנה לו את השם, השני מנסה שוב עד שה-bucket מסכים, והפונקציה ששומרת את הדוח זהה לשניהם. abstraction טובה מסתירה החלטה שעשויה להשתנות: איזה ספק, איזה פרוטוקול, כמה retries. abstraction <strong>דולפת</strong> (leaky) מוציאה את ההחלטה החוצה: ה-method <code>put(key, body, s3StorageClass)</code> מגלה לכל קורא שמדובר ב-S3.</p><p>קל לבלבל בין השניים. Encapsulation מגן על הפנים מפני הקורא. Abstraction מגנה על הקורא מפני הפנים.</p><p>לשני ה-stores שלנו לא היה שום דבר משותף בפנים. מה עושים כשלמחלקות דווקא יש קוד משותף?</p>`),
    sec("Inheritance: share a skeleton", "Inheritance: לשתף שלד",
      `<p>A subclass gets everything the base class has and changes some of it. A good fit is a fixed skeleton with one hole in it (the Template Method pattern). Here the skeleton is <code>execute()</code> and the hole is <code>run()</code>.</p>${L2_INH}<p>Both jobs got start lines, error handling and an exit code for free, and one of them failed in a clean way. Inheritance is also the strongest link between two classes: the subclass depends on what the base does inside. The lesson on <a href="#/lesson/oop-composition-over-inheritance">composition over inheritance</a> shows how that breaks, and when this pillar is the wrong tool.</p><p>Look again at the last lines of the sample: the loop called <code>execute()</code> on two different jobs and didn't ask which was which. That is the fourth pillar, already at work.</p>`,
      `<p>class יורשת מקבלת את כל מה שיש ב-base class ומשנה חלק ממנו. התאמה טובה היא שלד קבוע עם חור אחד (התבנית Template Method). כאן השלד הוא <code>execute()</code> והחור הוא <code>run()</code>.</p>${L2_INH}<p>שתי המשימות קיבלו בחינם שורות התחלה, טיפול בשגיאות ו-exit code, ואחת מהן נכשלה בצורה נקייה. ירושה היא גם הקשר החזק ביותר בין שתי מחלקות: היורשת תלויה במה שהבסיס עושה בפנים. השיעור על <a href="#/lesson/oop-composition-over-inheritance">composition במקום ירושה</a> מראה איך זה נשבר, ומתי זה הכלי הלא נכון.</p><p>הסתכל שוב על השורות האחרונות בדוגמה: הלולאה קראה ל-<code>execute()</code> על שתי משימות שונות, ולא שאלה מי זו מי. זה העמוד הרביעי, והוא כבר עובד.</p>`),
    sec("Polymorphism: one call, many behaviours", "Polymorphism: קריאה אחת, הרבה התנהגויות",
      `<p>A health endpoint has to check a disk, a database and a queue. The loop below knows only "something that can check", and each object brings its own code.</p>${L2_POLY}<p>The full disk turns the answer into 503, and the loop never mentions a disk. To add a Redis check, you add a class and one item in the array. The loop, the HTTP code and the tests of the other checks stay as they are. The opposite is a <code>switch (type)</code> that every new check has to edit.</p><blockquote>💡 Why not Animal and Dog? Because <code>dog.speak()</code> teaches the syntax and hides the reason. Nobody ships an Animal. In real code the family is "ways to notify", "places to store" or "rules for retry": behaviours that vary, not things from a zoo.</blockquote><p>So who would have stopped the 140 GB? Encapsulation: with <code>tryReserve</code> as the only door, the restore meets the rule even if its author never heard of it. And polymorphism is what lets the next feature arrive as a new class and not as an edit. Remember the four as four questions: who may change this, what must the caller know, what is shared, and who decides which code runs. The contract between the caller and those objects gets its own lesson, <a href="#/lesson/oop-interfaces-contracts">interfaces and contracts</a>.</p>`,
      `<p>health endpoint צריך לבדוק דיסק, database ותור. הלולאה הבאה מכירה רק "משהו שיודע לבדוק", וכל אובייקט מביא את הקוד שלו.</p>${L2_POLY}<p>הדיסק המלא הופך את התשובה ל-503, ובלולאה אין אף מילה על דיסק. כדי להוסיף בדיקת Redis מוסיפים class ופריט אחד במערך. הלולאה, קוד ה-HTTP והטסטים של הבדיקות האחרות נשארים כמו שהם. ההפך הוא <code>switch (type)</code> שכל בדיקה חדשה חייבת לערוך.</p><blockquote>💡 למה לא Animal ו-Dog? כי <code>dog.speak()</code> מלמד תחביר ומסתיר את הסיבה. אף אחד לא שולח Animal ל-production. בקוד אמיתי המשפחה היא "דרכים להודיע", "מקומות לאחסן" או "כללים ל-retry": התנהגויות שמשתנות, לא דברים מגן החיות.</blockquote><p>אז מי היה עוצר את ה-140 GB? Encapsulation: כש-<code>tryReserve</code> היא הדלת היחידה, השחזור פוגש את הכלל גם אם מי שכתב אותו מעולם לא שמע עליו. ו-polymorphism הוא זה שמאפשר ליכולת הבאה להגיע כ-class חדשה ולא כעריכה. זכור את הארבעה כארבע שאלות: למי מותר לשנות את זה, מה הקורא חייב לדעת, מה משותף, ומי מחליט איזה קוד ירוץ. לחוזה שבין הקורא לאובייקטים האלה יש שיעור משלו, על <a href="#/lesson/oop-interfaces-contracts">ממשקים וחוזים</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE 'switch \\((.*\\.)?(type|kind|provider)\\)' src/", what: b("Find switches on a type. Three of them on the same field are a candidate for polymorphism.", "חיפוש switch לפי סוג. שלושה כאלה על אותו שדה הם מועמדים ל-polymorphism.") },
    { cmd: "grep -rnE 'set[A-Z][A-Za-z]*\\(' src/ | wc -l", what: b("Count setters. Many of them usually mean that rules live outside the objects.", "ספירת setters. הרבה כאלה אומרים בדרך כלל שהכללים נמצאים מחוץ לאובייקטים.") }
  ],
  mnemonic: b("A PIE: Abstraction (what), Polymorphism (which one), Inheritance (from whom), Encapsulation (hands off).", "A PIE: Abstraction (מה), Polymorphism (איזה מהם), Inheritance (ממי), Encapsulation (לא לגעת)."),
  pitfalls: [
    b("Generating getters and setters for every field by reflex.", "לייצר אוטומטית getters ו-setters לכל שדה."),
    b("Using inheritance only to reuse a helper method. Call a function instead.", "להשתמש בירושה רק כדי למחזר method של עזר. פשוט קרא לפונקציה."),
    b("Checking <code>instanceof</code> right after a polymorphic call. The missing behaviour should be a method.", "לבדוק <code>instanceof</code> מיד אחרי קריאה פולימורפית. ההתנהגות שחסרה צריכה להיות method.")
  ],
  interview: [
    { q: b("Explain the four pillars with one example from your work.", "הסבר את ארבעת העמודים עם דוגמה אחת מהעבודה."),
      a: b("A notifier. Encapsulation: the Slack notifier keeps its token and rate-limit counter private. Abstraction: callers see send(message). Inheritance: Slack and PagerDuty share an HTTP base with timeouts and retries. Polymorphism: the alert loop calls send on a list of notifiers and doesn't know which is which, so a new channel doesn't touch it.", "notifier. Encapsulation: ה-notifier של Slack שומר את ה-token ואת מונה ה-rate limit פרטיים. Abstraction: הקוראים רואים send(message). Inheritance: ל-Slack ול-PagerDuty יש בסיס HTTP משותף עם timeouts ו-retries. Polymorphism: לולאת ההתראות קוראת ל-send על רשימה של notifiers ולא יודעת מי זה מי, ולכן ערוץ חדש לא נוגע בה.") },
    { q: b("What is the difference between encapsulation and abstraction?", "מה ההבדל בין encapsulation ל-abstraction?"),
      a: b("Encapsulation is about control: state can be changed only through operations that keep the invariants. Abstraction is about what the caller must know: the interface shows the intent and hides the mechanism. A class can have one without the other: private fields behind a leaky, vendor-shaped API are encapsulated but not well abstracted.", "Encapsulation עוסק בשליטה: משנים state רק דרך פעולות ששומרות על ה-invariants. Abstraction עוסקת במה שהקורא חייב לדעת: הממשק מראה את הכוונה ומסתיר את המנגנון. אפשר לקבל אחד בלי השני: שדות פרטיים מאחורי API דולף שבנוי בצורת הספק הם encapsulated, אבל ה-abstraction חלשה.") }
  ],
  quiz: [
    { q: b("A class has a private <code>balance</code> and public <code>getBalance()</code> and <code>setBalance()</code>. What is true?", "ל-class יש שדה פרטי <code>balance</code> ו-<code>getBalance()</code> ו-<code>setBalance()</code> ציבוריים. מה נכון?"),
      options: [b("It is well encapsulated", "ה-encapsulation טוב"), b("It is polymorphic", "היא פולימורפית"), b("Any caller can still break the rules", "כל קורא עדיין יכול לשבור את הכללים"), b("It can't be tested", "אי אפשר לבדוק אותה")], answer: 2,
      explain: b("The setter is an open door. Offer withdraw() and deposit(), which check.", "ה-setter הוא דלת פתוחה. תן withdraw() ו-deposit() שבודקות.") },
    { q: b("Which pillar lets you add a new health check without editing the loop?", "איזה עמוד מאפשר להוסיף health check חדש בלי לערוך את הלולאה?"),
      options: [b("Polymorphism", "Polymorphism"), b("Encapsulation", "Encapsulation"), b("Inheritance", "Inheritance"), b("Abstraction of the data", "Abstraction של הנתונים")], answer: 0,
      explain: b("The loop calls check(), and each object supplies its own version at run time.", "הלולאה קוראת ל-check(), וכל אובייקט מספק את הגרסה שלו בזמן ריצה.") },
    { q: b("In TypeScript, what is the difference between <code>private used</code> and <code>#used</code>?", "ב-TypeScript, מה ההבדל בין <code>private used</code> לבין <code>#used</code>?"),
      options: [b("None, both are the same", "אין הבדל, שניהם זהים"), b("private is faster", "private מהיר יותר"), b("#used is visible to subclasses", "#used נגיש למחלקות יורשות"), b("Only #used is hidden at run time", "רק #used מוסתר בזמן ריצה")], answer: 3,
      explain: b("private disappears when the types are removed. # is part of JavaScript itself.", "private נעלם כשמסירים את הטיפוסים. הסימן # הוא חלק מ-JavaScript עצמה.") }
  ],
  related: ["oop-objects-classes", "oop-interfaces-contracts", "oop-composition-over-inheritance", "pr-design-patterns", "k8s-probes"]
});
G("Encapsulation", "oop-four-pillars", "Keeping state private and changing it only through operations that keep its rules.", "להחזיק state פרטי ולשנות אותו רק דרך פעולות ששומרות על הכללים שלו.");
G("Polymorphism", "oop-four-pillars", "One call, and the code that runs is chosen by the object that receives it.", "קריאה אחת, והקוד שירוץ נבחר לפי האובייקט שמקבל אותה.");
G("Leaky abstraction", "oop-four-pillars", "An interface that forces its callers to know the details it was supposed to hide.", "ממשק שמחייב את הקוראים להכיר את הפרטים שהוא היה אמור להסתיר.");

// ---------- 3. Interfaces and contracts ----------
const L3_NOMINAL = pre(`
// Look at: the abstract class brings shared code, the interface brings only a promise
INotifier[] notifiers = [new SlackNotifier(), new PagerNotifier(), new ConsoleNotifier()];
foreach (var n in notifiers)
    Console.WriteLine(n.Send("disk 91% full on node-7"));

object lookalike = new LooksLikeANotifier();
Console.WriteLine($"same method, no declaration: is INotifier? {lookalike is INotifier}");

interface INotifier                          // contract only, a class can implement many
{
    string Send(string text);
}

abstract class HttpNotifier : INotifier      // contract + shared code + state, only one base
{
    protected abstract string Url { get; }
    public string Send(string text) => $"POST {Url} ({text.Length} chars, timeout 2 s)";
}

class SlackNotifier : HttpNotifier { protected override string Url => "/hooks/slack"; }
class PagerNotifier : HttpNotifier { protected override string Url => "/v2/enqueue"; }

class ConsoleNotifier : INotifier            // needs none of the HTTP code, so it skips the base
{
    public string Send(string text) => "console: " + text;
}

class LooksLikeANotifier { public string Send(string text) => text; }`);

const L3_STRUCT = pre(`
// Look at: nothing here says "implements", and it still type-checks
interface Notifier {
  send(text: string): string;
}

class SmsGateway {                       // third-party class, knows nothing about Notifier
  sent = 0;
  send(text: string): string { this.sent++; return \`sms #\${this.sent}: \${text}\`; }
}

const consoleNotifier = { send: (text: string) => \`console: \${text}\` };   // not even a class

function alertAll(targets: Notifier[], text: string): void {
  for (const t of targets) console.log(t.send(text));
}

alertAll([new SmsGateway(), consoleNotifier], "certificate expires in 6 days");

// The type is gone at run time: only the shape can be checked
const unknownThing: unknown = { send: 42 };
const looksRight = typeof (unknownThing as { send?: unknown }).send === "function";
console.log("shape check on data from outside:", looksRight);`);

const L3_IDS_BUG = pre(`
// Look at: the arguments are swapped, the compiler is happy, and we refund the wrong thing
type CustomerId = string;     // only a nickname: every string is a CustomerId
type OrderId = string;

const orders = new Map<OrderId, number>([["42", 1290], ["7", 99000]]);

function refund(customer: CustomerId, order: OrderId): string {
  const cents = orders.get(order);
  return cents === undefined ? \`order \${order} not found\` : \`refund \${cents} cents to customer \${customer}\`;
}

const customer: CustomerId = "7";
const order: OrderId = "42";

console.log("right:  ", refund(customer, order));
console.log("swapped:", refund(order, customer));`);

const L3_IDS_FIX = pre(`
// Look at: swap the two arguments in the last call and the program stops compiling
type CustomerId = string & { readonly __brand: "CustomerId" };
type OrderId = string & { readonly __brand: "OrderId" };

// The only places that create a branded value also check it
function customerId(raw: string): CustomerId {
  if (!/^cus_\\d+$/.test(raw)) throw new TypeError(\`not a customer id: \${raw}\`);
  return raw as CustomerId;
}
function orderId(raw: string): OrderId {
  if (!/^ord_\\d+$/.test(raw)) throw new TypeError(\`not an order id: \${raw}\`);
  return raw as OrderId;
}

const orders = new Map<OrderId, number>([[orderId("ord_42"), 1290]]);

function refund(customer: CustomerId, order: OrderId): string {
  return \`refund \${orders.get(order) ?? 0} cents to \${customer}\`;
}

try { orderId("cus_7"); } catch (e) { console.log("refused:", (e as Error).message); }
console.log(refund(customerId("cus_7"), orderId("ord_42")));`);

const L3_PROTO = pre(`
# Look at: BrokenStore passes isinstance and still fails, because only names are checked
from typing import Protocol, runtime_checkable

@runtime_checkable
class SecretStore(Protocol):
    def get(self, name: str) -> str: ...

class EnvStore:                          # does not inherit from anything
    def get(self, name: str) -> str:
        return f"env:{name}"

class BrokenStore:                       # same method name, different signature
    def get(self) -> str:
        return "?"

class FileStore:                         # wrong method name
    def read(self, name: str) -> str:
        return f"file:{name}"

def connect(store: SecretStore) -> str:
    return f"connected with {store.get('DB_PASSWORD')}"

for store in (EnvStore(), BrokenStore(), FileStore()):
    kind = type(store).__name__
    print(f"{kind}: isinstance says {isinstance(store, SecretStore)}")
    try:
        print("  ", connect(store))      # a type checker rejects the last two before they run
    except (TypeError, AttributeError) as e:
        print(f"   {type(e).__name__}: {e}")`);

INFRA.lessons.push({
  id: "oop-interfaces-contracts", track: "codedesign", order: 3, icon: "📜", level: 2, minutes: 15,
  title: b("Interfaces and Contracts: Nominal, Structural, Duck", "ממשקים וחוזים: nominal, structural ו-duck typing"),
  tldr: b("An interface is a promise without code. C# and Java ask \"did you sign the contract?\", TypeScript and Go ask \"do you have the right shape?\", and plain Python asks nothing until the call. The part of the contract that matters most, the behaviour, is checked by none of them.",
          "ממשק הוא הבטחה בלי קוד. ב-C# וב-Java שואלים \"חתמת על החוזה?\", ב-TypeScript וב-Go שואלים \"יש לך את הצורה הנכונה?\", ו-Python רגיל לא שואל כלום עד הקריאה. את החלק החשוב ביותר בחוזה, ההתנהגות, אף אחד מהם לא בודק."),
  intro: b(`<p>Support opens a ticket: a customer asked for a refund of 12.90 dollars and received 990. You read the code twice and find nothing. Then you see it: somebody called <code>refund(order, customer)</code>, and the function expects <code>refund(customer, order)</code>. Both are strings, so the compiler had no reason to complain, and the tests passed.</p><p>What does a type system really check when you hand it an object? C#, TypeScript and Python give three different answers, and this bug lives in the gap between them. We'll go through the three, make the swapped call impossible, and look at the part of a contract that no compiler checks. By the end you'll know what your language promises you, and what you still have to test.</p>`,
           `<p>מהתמיכה פותחים ticket: לקוח ביקש זיכוי של 12.90 דולר וקיבל 990. אתה קורא את הקוד פעמיים ולא מוצא כלום. ואז אתה רואה: מישהו קרא ל-<code>refund(order, customer)</code>, והפונקציה מצפה ל-<code>refund(customer, order)</code>. שניהם מחרוזות, ולכן לקומפיילר לא הייתה סיבה להתלונן, והטסטים עברו.</p><p>מה מערכת טיפוסים באמת בודקת כשאתה נותן לה אובייקט? ב-C#, ב-TypeScript וב-Python מקבלים שלוש תשובות שונות, והבאג הזה יושב ברווח שביניהן. נעבור על שלושתן, נהפוך את הקריאה ההפוכה לבלתי אפשרית, ונסתכל על החלק בחוזה ששום קומפיילר לא בודק. בסוף תדע מה השפה שלך מבטיחה לך, ומה עדיין צריך לבדוק בטסטים.</p>`),
  analogy: b("Three ways to hire a driver. Nominal: show me a licence with your name on it. Structural: you have two hands, two feet and you can reach the pedals, so get in. Duck typing: start driving, and we will find out at the first corner.",
             "שלוש דרכים להעסיק נהג. Nominal: תראה לי רישיון עם השם שלך. Structural: יש לך שתי ידיים, שתי רגליים ואתה מגיע לדוושות, אז היכנס. Duck typing: תתחיל לנסוע, ונגלה בסיבוב הראשון."),
  sections: [
    sec("Interface or abstract class?", "ממשק או abstract class?",
      `<p>Start with the strictest answer, the one of C# and Java, where a type has to declare what it is. There are two ways to declare it. An <strong>interface</strong> says what a type can do. An <strong>abstract class</strong> says it too, and brings shared code and state. A class can implement many interfaces and extend only one base class. In the program, look for the notifier that skips the base class, and for the one that forgot to sign.</p>${L3_NOMINAL}<p>Slack and Pager share the HTTP code through the base. The console notifier needs none of it, so it implements the interface directly. If callers had asked for <code>HttpNotifier</code>, that would be impossible. So the rule is that <strong>callers depend on the interface</strong>, and the abstract class is a private help for the people who write implementations.</p><p>The line between the two is less sharp than it used to be: C# 8+ and Java 8+ allow <em>default methods</em> in interfaces. They exist to add a method without breaking old implementations, not to hold state.</p><p>The last line shows <strong>nominal</strong> typing: the right method is there, the declaration is not, so the answer is False. That is safe, and it is annoying when the class comes from a library that you can't edit. Other languages chose differently.</p>`,
      `<p>נתחיל מהתשובה הקפדנית ביותר, זו של C# ושל Java, שבהן טיפוס חייב להצהיר מה הוא. יש שתי דרכים להצהיר. <strong>ממשק</strong> (interface) אומר מה טיפוס יודע לעשות. <strong>abstract class</strong> אומרת גם היא, ומביאה איתה קוד ו-state משותפים. class יכולה לממש הרבה ממשקים ולרשת מ-base class אחת בלבד. חפש בתוכנית את ה-notifier שמדלג על ה-base class, ואת זה ששכח לחתום.</p>${L3_NOMINAL}<p>ל-Slack ול-Pager יש קוד HTTP משותף דרך הבסיס. ה-notifier של ה-console לא צריך ממנו כלום, ולכן הוא מממש את הממשק ישירות. אם הקוראים היו מבקשים <code>HttpNotifier</code>, זה היה בלתי אפשרי. לכן הכלל הוא <strong>שהקוראים תלויים בממשק</strong>, וה-abstract class היא עזרה פנימית למי שכותב מימושים.</p><p>הגבול בין השניים פחות חד משהיה: ב-C# 8 ומעלה וב-Java 8 ומעלה מותר לכתוב <em>default methods</em> בממשק. הן קיימות כדי להוסיף method בלי לשבור מימושים ישנים, לא כדי להחזיק state.</p><p>השורה האחרונה מראה טיפוסים <strong>nominal</strong>: ה-method הנכונה קיימת, ההצהרה לא, ולכן התשובה היא False. זה בטוח, וזה מציק כשה-class מגיעה מספרייה שאי אפשר לערוך. שפות אחרות בחרו אחרת.</p>`),
    sec("Structural typing: the shape is enough", "Structural typing: הצורה מספיקה",
      `<p>TypeScript and Go look at the members, not at the declaration. In the sample, an SMS class from another company and a plain object both pass as a <code>Notifier</code>.</p>${L3_STRUCT}<p>This is a big gift with third-party code: the SMS class was written by someone who never heard of <code>Notifier</code>, and it fits. In Go this is the normal style: the <strong>consumer</strong> declares a small interface with the one or two methods it uses, and any type that has them fits.</p><p>The cost: TypeScript types are erased, so data that comes from outside (JSON, env, a queue) has no type at run time. Check it with a validator, not with <code>as Notifier</code>.</p><p>The table puts the three approaches side by side. The third, <strong>duck typing</strong>, is what plain Python and JavaScript do: no check at all until the call.</p><table><tr><th></th><th>Match by</th><th>Checked</th><th>Where</th></tr><tr><td>Nominal</td><td>declared name</td><td>before running</td><td>C#, Java, Rust traits</td></tr><tr><td>Structural</td><td>members</td><td>before running</td><td>TypeScript, Go, Python Protocol</td></tr><tr><td>Duck</td><td>the call works</td><td>at the call</td><td>Python, JavaScript, Ruby</td></tr></table><p>"Has the right shape" is a generous rule. Our refund bug is what happens when it's too generous.</p>`,
      `<p>TypeScript ו-Go מסתכלות על ה-members ולא על ההצהרה. בדוגמה, גם class של SMS מחברה אחרת וגם אובייקט פשוט עוברים בתור <code>Notifier</code>.</p>${L3_STRUCT}<p>זו מתנה גדולה כשעובדים עם קוד צד שלישי: את class ה-SMS כתב מישהו שמעולם לא שמע על <code>Notifier</code>, והיא מתאימה. ב-Go זה הסגנון הרגיל: <strong>הצרכן</strong> מגדיר ממשק קטן עם ה-method או שתיים שהוא צריך, וכל טיפוס שיש לו אותן מתאים.</p><p>המחיר: הטיפוסים של TypeScript נמחקים, ולכן לנתונים שמגיעים מבחוץ (JSON, משתני סביבה, תור) אין טיפוס בזמן ריצה. בדוק אותם עם validator ולא עם <code>as Notifier</code>.</p><p>הטבלה שמה את שלוש הגישות זו לצד זו. השלישית, <strong>duck typing</strong>, היא מה שקורה ב-Python רגיל וב-JavaScript: שום בדיקה עד לקריאה עצמה.</p><table><tr><th></th><th>מתאימים לפי</th><th>מתי בודקים</th><th>איפה</th></tr><tr><td>Nominal</td><td>השם שהוצהר</td><td>לפני ההרצה</td><td>C#, Java, traits ב-Rust</td></tr><tr><td>Structural</td><td>ה-members</td><td>לפני ההרצה</td><td>TypeScript, Go, Python Protocol</td></tr><tr><td>Duck</td><td>הקריאה עובדת</td><td>ברגע הקריאה</td><td>Python, JavaScript, Ruby</td></tr></table><p>"יש לו את הצורה הנכונה" הוא כלל נדיב. הבאג של הזיכוי הוא מה שקורה כשהוא נדיב מדי.</p>`),
    sec("When the shape is too loose", "כשהצורה רופפת מדי",
      `<p>If only the shape counts, two things with the same shape are the same type. For ids, this hurts. Compare the last two lines of the program: the same function, with the arguments in the right order and then swapped.</p>${L3_IDS_BUG}<p>The swapped call compiles, runs and returns the wrong refund: 990 dollars instead of 12.90. No test fails unless somebody wrote a test for exactly this. The name <code>CustomerId</code> looked like protection, and it was only a nickname for <code>string</code>. Can we make it a real type?</p>`,
      `<p>אם רק הצורה נחשבת, שני דברים עם אותה צורה הם אותו טיפוס. במזהים זה כואב. השווה בין שתי השורות האחרונות של התוכנית: אותה פונקציה, פעם עם הארגומנטים בסדר הנכון ופעם הפוך.</p>${L3_IDS_BUG}<p>הקריאה ההפוכה עוברת קומפילציה, רצה ומחזירה זיכוי שגוי: 990 דולר במקום 12.90. שום טסט לא נכשל, אלא אם מישהו כתב טסט בדיוק למקרה הזה. השם <code>CustomerId</code> נראה כמו הגנה, והוא היה רק כינוי של <code>string</code>. אפשר להפוך אותו לטיפוס אמיתי?</p>`),
    sec("Branded types: nominal where it matters", "Branded types: nominal במקום שזה חשוב",
      `<p>Add an invisible mark to the type and the two ids stop fitting each other. The program runs correctly as it is. To see the point, swap the arguments in the last line and compile again.</p>${L3_IDS_FIX}<p>The brand exists only for the compiler and costs nothing at run time. The functions <code>customerId()</code> and <code>orderId()</code> are the only gate, so a <code>CustomerId</code> in the code also means "already checked". In C# use a small <code>readonly record struct OrderId(string Value)</code>, in Go <code>type OrderID string</code>, in Python <code>NewType</code>.</p><p>That closes the hole in TypeScript. In Python you have to ask for the check in the first place.</p>`,
      `<p>הוסף לטיפוס סימן בלתי נראה, ושני המזהים מפסיקים להתאים זה לזה. התוכנית רצה נכון כמו שהיא. כדי לראות את העניין, החלף את הארגומנטים בשורה האחרונה וקמפל שוב.</p>${L3_IDS_FIX}<p>הסימן קיים רק בשביל הקומפיילר ולא עולה כלום בזמן ריצה. הפונקציות <code>customerId()</code> ו-<code>orderId()</code> הן השער היחיד, ולכן <code>CustomerId</code> בקוד אומר גם "כבר נבדק". ב-C# משתמשים ב-<code>readonly record struct OrderId(string Value)</code> קטן, ב-Go ב-<code>type OrderID string</code>, וב-Python ב-<code>NewType</code>.</p><p>זה סוגר את החור ב-TypeScript. ב-Python צריך קודם כול לבקש שתהיה בדיקה.</p>`),
    sec("Python Protocol, and what no compiler checks", "Protocol ב-Python, ומה שאף קומפיילר לא בודק",
      `<p>A <code>Protocol</code> is structural typing for Python. A type checker (mypy, pyright) verifies it before you run. The runtime <code>isinstance</code> check is much weaker. The program asks it about three stores, and then really calls each of them.</p>${L3_PROTO}<p><code>BrokenStore</code> has a method with the right name, so <code>isinstance</code> says True, and the call fails with a TypeError. Run the type checker in CI and don't count on <code>@runtime_checkable</code> to save you from an outage.</p><blockquote>💡 A contract has more than signatures: may it return null? does it throw on a missing key? is it safe to call twice? is it thread-safe? Write it as a comment on the interface, and test it with one shared test suite that runs against every implementation. The lesson on LSP does exactly that.</blockquote><p>So the refund of 990 dollars was not carelessness. The types said "two strings", and the call gave two strings. Remember the order: decide where a declared name matters (ids, money, units) and brand it, let the shape be enough everywhere else, and test the behaviour yourself. The shared test suite is in <a href="#/lesson/solid-lsp-isp">honest substitutes and small interfaces</a>, and for checking data that comes from outside see <a href="#/lesson/pr-input-validation">input validation at every boundary</a>.</p>`,
      `<p>המחלקה <code>Protocol</code> היא structural typing בשביל Python. כלי בדיקת טיפוסים (mypy או pyright) מוודא אותה לפני ההרצה. הבדיקה של <code>isinstance</code> בזמן ריצה חלשה בהרבה. התוכנית שואלת אותה על שלושה stores, ואז באמת קוראת לכל אחד מהם.</p>${L3_PROTO}<p>ל-<code>BrokenStore</code> יש method בשם הנכון, ולכן <code>isinstance</code> מחזיר True, והקריאה נכשלת עם TypeError. הרץ בדיקת טיפוסים ב-CI, ואל תבנה על <code>@runtime_checkable</code> שיציל אותך מתקלה.</p><blockquote>💡 בחוזה יש יותר מחתימות: מותר להחזיר null? זורקים שגיאה כשמפתח חסר? בטוח לקרוא פעמיים? זה thread-safe? כתוב את זה כהערה על הממשק, ובדוק בחבילת טסטים אחת שרצה מול כל המימושים. השיעור על LSP עושה בדיוק את זה.</blockquote><p>אז הזיכוי של 990 דולר לא היה רשלנות. הטיפוסים אמרו "שתי מחרוזות", והקריאה נתנה שתי מחרוזות. זכור את הסדר: החלט איפה השם המוצהר חשוב (מזהים, כסף, יחידות) ושים שם brand, תן לצורה להספיק בכל מקום אחר, ואת ההתנהגות בדוק בעצמך. חבילת הטסטים המשותפת נמצאת בשיעור על <a href="#/lesson/solid-lsp-isp">תחליפים ישרים וממשקים קטנים</a>, ועל בדיקת נתונים שמגיעים מבחוץ יש שיעור על <a href="#/lesson/pr-input-validation">בדיקת קלט בכל גבול</a>.</p>`)
  ],
  handsOn: [
    { cmd: "npx -p typescript tsc --strict --noEmit refund.ts", what: b("Swap the arguments in the branded version and see error TS2345.", "החלף את סדר הארגומנטים בגרסה עם ה-brand וראה את השגיאה TS2345.") },
    { cmd: "uvx mypy --strict stores.py", what: b("mypy rejects BrokenStore and FileStore before anything runs.", "mypy דוחה את BrokenStore ואת FileStore לפני שמשהו רץ.") },
    { cmd: "go doc io.Reader", what: b("The most reused interface in Go: one method, and a comment that is the real contract.", "הממשק הכי ממוחזר ב-Go: method אחת, והערה שהיא החוזה האמיתי.") }
  ],
  mnemonic: b("Nominal checks the name, structural checks the shape, duck checks the crash.", "nominal בודק את השם, structural בודק את הצורה, duck מגלה בהתרסקות."),
  pitfalls: [
    b("An interface next to every class, with the same name plus an I and only one implementation. It adds a file, not a contract.", "ממשק ליד כל class, עם אותו שם ועוד I ועם מימוש יחיד. זה מוסיף קובץ, לא חוזה."),
    b("Casting data from outside: <code>JSON.parse(x) as Order</code> checks nothing.", "לעשות cast לנתונים מבחוץ: <code>JSON.parse(x) as Order</code> לא בודק כלום."),
    b("Adding a method to a public interface. Every implementation outside your repo breaks.", "להוסיף method לממשק ציבורי. כל מימוש מחוץ לריפו שלך נשבר."),
    b("Passing raw strings for ids, money and units in the same function.", "להעביר מחרוזות גולמיות עבור מזהים, כסף ויחידות באותה פונקציה.")
  ],
  interview: [
    { q: b("When do you choose an abstract class over an interface?", "מתי תבחר abstract class ולא ממשק?"),
      a: b("When implementations share real code or state and I control all of them: a common HTTP base with timeouts, for example. Even then callers depend on an interface, so an implementation that doesn't fit the base is still possible. If I only want to share code, composition or a helper function is usually simpler.", "כשלמימושים יש קוד או state משותף אמיתי ואני שולט בכולם, למשל בסיס HTTP משותף עם timeouts. גם אז הקוראים תלויים בממשק, כדי שמימוש שלא מתאים לבסיס עדיין יהיה אפשרי. אם אני רק רוצה לשתף קוד, composition או פונקציית עזר הם בדרך כלל פשוטים יותר.") },
    { q: b("Where should an interface live: next to the implementation or next to the consumer?", "איפה ממשק צריך לגור: ליד המימוש או ליד הצרכן?"),
      a: b("Next to the consumer, when the goal is to decouple it. The consumer knows which two methods it needs, so the interface stays small, and the dependency points from the detail to the policy. Go makes this natural because types fit without a declaration. A library that offers a plugin point is the exception: there the library is the consumer.", "ליד הצרכן, כשהמטרה היא לנתק אותו. הצרכן יודע אילו שתי methods הוא צריך, ולכן הממשק נשאר קטן, והתלות מצביעה מהפרט אל הלוגיקה. ב-Go זה טבעי, כי טיפוסים מתאימים בלי הצהרה. ספרייה שמציעה נקודת הרחבה נראית כמו חריג, אבל שם הספרייה היא הצרכן.") }
  ],
  quiz: [
    { q: b("A third-party class has exactly the methods of your interface but doesn't mention it. In which language can you pass it as is?", "ל-class של צד שלישי יש בדיוק את ה-methods של הממשק שלך, אבל היא לא מזכירה אותו. באיזו שפה אפשר להעביר אותה כמו שהיא?"),
      options: [b("Java", "Java"), b("C#", "C#"), b("TypeScript", "TypeScript"), b("None of them", "באף אחת מהן")], answer: 2,
      explain: b("TypeScript is structural. In Java and C# you write a small adapter.", "TypeScript היא structural. ב-Java וב-C# כותבים adapter קטן.") },
    { q: b("<code>isinstance(x, SecretStore)</code> is True for a <code>@runtime_checkable</code> Protocol. What do you know?", "<code>isinstance(x, SecretStore)</code> מחזיר True עבור Protocol עם <code>@runtime_checkable</code>. מה אתה יודע?"),
      options: [b("The members exist by name", "שה-members קיימים לפי שם"), b("The signatures match", "שהחתימות תואמות"), b("x inherits from SecretStore", "ש-x יורש מ-SecretStore"), b("The call will succeed", "שהקריאה תצליח")], answer: 0,
      explain: b("Only the presence of the names is checked, not parameters or return types.", "נבדק רק שהשמות קיימים, לא הפרמטרים ולא ערך ההחזרה.") },
    { q: b("What does a branded type cost at run time?", "כמה עולה branded type בזמן ריצה?"),
      options: [b("One extra object per value", "אובייקט נוסף לכל ערך"), b("Nothing, it is erased", "כלום, הוא נמחק"), b("A check on every call", "בדיקה בכל קריאה"), b("A slower comparison", "השוואה איטית יותר")], answer: 1,
      explain: b("The value is still a plain string. Only the compiler sees the brand.", "הערך הוא עדיין מחרוזת רגילה. רק הקומפיילר רואה את ה-brand.") }
  ],
  related: ["oop-four-pillars", "solid-lsp-isp", "py-typing-validation", "lang-go-basics", "pr-input-validation"]
});
G("Nominal typing", "oop-interfaces-contracts", "A type fits only if it declares, by name, that it implements the interface (C#, Java).", "טיפוס מתאים רק אם הוא הצהיר בשם שהוא מממש את הממשק (C#, Java).");
G("Structural typing", "oop-interfaces-contracts", "A type fits if it has the right members, with no declaration (TypeScript, Go, Python Protocol).", "טיפוס מתאים אם יש לו את ה-members הנכונים, בלי הצהרה (TypeScript, Go, Python Protocol).", ["structural subtyping"]);
G("Duck typing", "oop-interfaces-contracts", "No check in advance: if the call works, the object was good enough.", "בלי בדיקה מראש: אם הקריאה עובדת, האובייקט היה מספיק טוב.");
G("Branded type", "oop-interfaces-contracts", "A compile-time mark on a primitive type, so that an order id can't be passed as a customer id.", "סימון בזמן קומפילציה על טיפוס פשוט, כדי שמזהה הזמנה לא יעבור כמזהה לקוח.", ["opaque type"]);

// ---------- 4. Composition over inheritance ----------
const L4_FRAGILE = pre(`
// Look at: three events are sent, and the counter says six
class EventSender {
  readonly wire: string[] = [];
  send(event: string): void { this.wire.push(event); }
  sendAll(events: string[]): void {
    for (const e of events) this.send(e);     // an internal detail of the base class
  }
}

class CountingSender extends EventSender {
  count = 0;
  override send(event: string): void { this.count++; super.send(event); }
  override sendAll(events: string[]): void { this.count += events.length; super.sendAll(events); }
}

const sender = new CountingSender();
sender.sendAll(["login", "charge", "logout"]);
console.log("really sent:", sender.wire.length);
console.log("counted:    ", sender.count);
// "Fix" it by not counting in sendAll, and it breaks again
// on the day the base class starts to send a batch without calling send()`);

const L4_WRAP = pre(`
// Look at: the wrapper only uses the public contract, so both kinds of sender count right
interface Sender {
  send(event: string): void;
  sendAll(events: string[]): void;
}

class LoopSender implements Sender {          // sendAll calls send
  send(event: string): void { console.log("  POST /event", event); }
  sendAll(events: string[]): void { for (const e of events) this.send(e); }
}
class BatchSender implements Sender {         // sendAll does not
  send(event: string): void { this.sendAll([event]); }
  sendAll(events: string[]): void { console.log("  POST /batch", events.join(",")); }
}

class CountingSender implements Sender {
  count = 0;
  private readonly inner: Sender;             // has a sender, is not one of them
  constructor(inner: Sender) { this.inner = inner; }
  send(event: string): void { this.count++; this.inner.send(event); }
  sendAll(events: string[]): void { this.count += events.length; this.inner.sendAll(events); }
}

for (const inner of [new LoopSender(), new BatchSender()]) {
  const sender = new CountingSender(inner);
  sender.sendAll(["login", "charge", "logout"]);
  console.log(inner.constructor.name, "counted", sender.count);
}`);

const L4_EXPLODE = pre(`
// Look at: three small wrappers give eight combinations, and the order is visible in the output
interface Store { read(key: string): string; }

class BucketStore implements Store {
  private calls = 0;
  read(key: string): string {
    if (++this.calls === 1) throw new Error("503 Slow Down");   // the first call always fails
    return \`<\${key}>\`;
  }
}

const withRetry = (inner: Store): Store => ({
  read(key) { try { return inner.read(key); } catch { console.log("  retry"); return inner.read(key); } }
});
const withLog = (inner: Store): Store => ({
  read(key) { console.log("  read", key); return inner.read(key); }
});
const withCache = (inner: Store): Store => {
  const hits = new Map<string, string>();
  return { read(key) { const v = hits.get(key) ?? inner.read(key); hits.set(key, v); return v; } };
};

console.log("log outside retry: one log line per request");
const a = withCache(withLog(withRetry(new BucketStore())));
a.read("report.csv"); a.read("report.csv");      // the second read comes from the cache

console.log("log inside retry: one log line per attempt");
const b = withCache(withRetry(withLog(new BucketStore())));
b.read("report.csv"); b.read("report.csv");`);

const L4_GOOD = pre(`
# Look at: the caller handles a whole family with one except, and only retries what is safe
class PaymentError(Exception):
    """Everything that can go wrong when we charge a card."""
    retryable = False

class CardDeclined(PaymentError):
    pass

class GatewayTimeout(PaymentError):
    retryable = True

def charge(card: str) -> str:
    match card:
        case "declined": raise CardDeclined("insufficient funds")
        case "slow":     raise GatewayTimeout("no answer in 2 s")
        case "bug":      raise KeyError("currency")
        case _:          return "charged"

for card in ("ok", "declined", "slow", "bug"):
    try:
        print(f"{card}: {charge(card)}")
    except PaymentError as e:               # any current or future subclass
        print(f"{card}: {type(e).__name__} ({e}), {'retry' if e.retryable else 'tell the user'}")
    except Exception as e:                  # not ours: a bug, do not hide it
        print(f"{card}: BUG {e!r}")`);

INFRA.lessons.push({
  id: "oop-composition-over-inheritance", track: "codedesign", order: 4, icon: "🧩", level: 2, minutes: 13,
  title: b("Composition Over Inheritance", "Composition במקום ירושה"),
  tldr: b("Inheritance ties you to how the parent works inside. Composition ties you only to what it promises. Inherit when the child really is a kind of the parent and the parent was designed for it; for everything else, hold an object and call it.",
          "ירושה קושרת אותך לאיך שהאב עובד בפנים. composition קושרת אותך רק למה שהוא מבטיח. רש כשהבן הוא באמת סוג של האב והאב תוכנן לזה. בכל שאר המקרים, החזק אובייקט וקרא לו."),
  intro: b(`<p>Product wants to know how many events the service sends. You already have an <code>EventSender</code>, so you extend it, add a counter and override two methods. It takes ten minutes. The next morning the graph shows twice as many events as the network team sees on the wire, and every line of your class looks right.</p><p>The bug isn't in your class. It's in the link between your class and its parent. We'll find it, count correctly with a different link, see what that second link gives you when features start to pile up, and then be fair to inheritance and list when it's the better choice. By the end you'll have a test to run before you type <code>extends</code>.</p>`,
           `<p>במוצר רוצים לדעת כמה אירועים השירות שולח. כבר יש לך <code>EventSender</code>, אז אתה יורש ממנו, מוסיף מונה ודורס שתי methods. עשר דקות עבודה. למחרת בבוקר הגרף מראה פי שניים אירועים ממה שצוות הרשת רואה בפועל, וכל שורה ב-class שלך נראית נכונה.</p><p>הבאג לא נמצא ב-class שלך. הוא נמצא בקשר בינה לבין האב שלה. נמצא אותו, נספור נכון עם קשר מסוג אחר, נראה מה הקשר השני נותן כשהיכולות מתחילות להצטבר, ואז נהיה הוגנים כלפי הירושה ונראה מתי היא הבחירה הטובה יותר. בסוף יהיה לך מבחן להריץ לפני שאתה מקליד <code>extends</code>.</p>`),
  analogy: b("Inheritance is a tattoo, composition is a jacket. The jacket can be changed, layered with another one, or given to somebody else. The tattoo is yours for good, and if the artist changes the design later, your skin changes with it.",
             "ירושה היא קעקוע, composition היא ז'קט. את הז'קט אפשר להחליף, ללבוש מעליו עוד אחד או לתת למישהו אחר. הקעקוע נשאר, ואם המקעקע משנה אחר כך את הציור, העור שלך משתנה איתו."),
  sections: [
    sec("The fragile base class", "ה-base class השבירה",
      `<p>Here is the ten-minute version. Read <code>CountingSender</code> and try to find the mistake before you look at the output: three events are sent.</p>${L4_FRAGILE}<p>The counter says six. Each event is counted twice: once in <code>sendAll</code>, and again when the base class calls <code>send</code> from inside. The subclass is correct only if it knows the <em>private</em> choices of the parent, and the parent can change them in any release. This is the <strong>fragile base class</strong> problem. The example follows a famous one from Effective Java, where a counting <code>HashSet</code> fails in the same way.</p><p>We need a counter that knows only what the sender promises, and nothing about how it keeps the promise.</p>`,
      `<p>הנה הגרסה של עשר הדקות. קרא את <code>CountingSender</code> ונסה למצוא את הטעות לפני שאתה מסתכל בפלט: נשלחים שלושה אירועים.</p>${L4_FRAGILE}<p>המונה מראה שש. כל אירוע נספר פעמיים: פעם ב-<code>sendAll</code>, ושוב כשה-base class קוראת מבפנים ל-<code>send</code>. היורשת נכונה רק אם היא מכירה את הבחירות <em>הפרטיות</em> של האב, והאב יכול לשנות אותן בכל גרסה. זו בעיית ה-<strong>fragile base class</strong>. הדוגמה מבוססת על דוגמה מפורסמת מהספר Effective Java, שבה <code>HashSet</code> שסופר נכשל באותה צורה.</p><p>אנחנו צריכים מונה שמכיר רק את מה שה-sender מבטיח, ולא יודע כלום על איך הוא מקיים את זה.</p>`),
    sec("Wrap it instead", "לעטוף במקום",
      `<p>So don't become a sender. Hold one in a field and forward the calls to it. The program runs the same counter around two senders that work in opposite ways inside.</p>${L4_WRAP}<p>Three and three. One wrapper is right for a sender that loops and for a sender that batches, because it relies on the public contract only. This is the <strong>Decorator</strong> pattern, and you already know it: an HTTP middleware, <code>http.RoundTripper</code> in Go, a <code>DelegatingHandler</code> in .NET.</p><p>The price is forwarding every method by hand. If the interface has 20 methods, that is a sign that the interface is too big, not a reason to inherit. Kotlin (<code>by</code>) and Go (embedding) can do the forwarding for you.</p><p>For one counter this is a small win. It becomes a big one when the second and third feature arrive.</p>`,
      `<p>אז אל תהפוך ל-sender. החזק אחד בשדה והעבר אליו את הקריאות. התוכנית מריצה את אותו מונה סביב שני senders שעובדים בפנים בצורה הפוכה.</p>${L4_WRAP}<p>שלוש ושלוש. עטיפה אחת נכונה גם ל-sender שעובד בלולאה וגם ל-sender ששולח batch, כי היא נשענת רק על החוזה הציבורי. זו תבנית ה-<strong>Decorator</strong>, ואתה כבר מכיר אותה: HTTP middleware, ה-<code>http.RoundTripper</code> ב-Go, וה-<code>DelegatingHandler</code> ב-.NET.</p><p>המחיר הוא להעביר כל method ביד. אם יש בממשק 20 methods, זה סימן שהממשק גדול מדי, לא סיבה לרשת. ב-Kotlin (המילה <code>by</code>) וב-Go (embedding) השפה יכולה לעשות את ההעברה בשבילך.</p><p>בשביל מונה אחד זה רווח קטן. הוא נעשה גדול כשמגיעות היכולת השנייה והשלישית.</p>`),
    sec("Class explosion, and the order of layers", "פיצוץ מחלקות, וסדר השכבות",
      `<p>A store may need retry, logging and caching, in any mix. With inheritance that is <code>RetryingStore</code>, <code>LoggingStore</code>, <code>LoggingRetryingStore</code>, <code>CachingLoggingRetryingStore</code>... Three features give 8 combinations, and five give 32, for <em>each</em> backend. With composition you write three wrappers and stack them. The program stacks the same three in two different orders, over a store whose first call always fails.</p>${L4_EXPLODE}<p>The order has a meaning, and here you can see it. Log outside retry: one line per request. Log inside retry: one line per attempt. The same question comes up with timeouts: outside the retry it is a total budget, inside it is a limit per attempt. You usually want both.</p><p>After all this, should you ever write <code>extends</code> again? Yes.</p>`,
      `<p>ל-store יכולים להידרש retry, לוגים ו-cache, בכל שילוב. בירושה זה <code>RetryingStore</code>, <code>LoggingStore</code>, <code>LoggingRetryingStore</code>, <code>CachingLoggingRetryingStore</code> וכן הלאה. שלוש יכולות נותנות 8 שילובים, וחמש נותנות 32, לכל <em>backend</em> בנפרד. עם composition כותבים שלוש עטיפות ומערימים אותן. התוכנית מערימה את אותן שלוש בשני סדרים שונים, מעל store שהקריאה הראשונה אליו תמיד נכשלת.</p>${L4_EXPLODE}<p>לסדר יש משמעות, וכאן רואים אותה. לוג מחוץ ל-retry: שורה אחת לכל בקשה. לוג בתוך ה-retry: שורה לכל ניסיון. אותה שאלה עולה עם timeouts: מחוץ ל-retry זה תקציב כולל, ובפנים זו מגבלה לכל ניסיון. בדרך כלל רוצים את שניהם.</p><p>אחרי כל זה, האם יש עוד סיבה לכתוב <code>extends</code>? כן.</p>`),
    sec("When inheritance is right", "מתי ירושה היא הבחירה הנכונה",
      `<p>Inheritance is not a mistake. An exception family is a great use of it: a <code>CardDeclined</code> really <em>is</em> a <code>PaymentError</code>, and callers gain from treating the family as one. Notice that the loop has one <code>except</code> for the whole family, and that the last card hits a real bug in the code.</p>${L4_GOOD}<p>Adding <code>FraudSuspected(PaymentError)</code> next month changes no caller. The bug (<code>KeyError</code>) is not swallowed, because it is outside the family.</p><p>Inherit when <strong>all</strong> of these are true:</p><ol><li>Every place that accepts the parent can accept the child with no surprise (the Liskov test).</li><li>You want the whole public API of the parent, not two methods of it.</li><li>The parent is designed for it: it says which methods to override, or it is in your own code and changes together with the child.</li><li>There is one axis of change, and the tree is one or two levels deep.</li></ol><blockquote>💡 That is why many teams seal by default: <code>sealed</code> in C#, <code>final</code> in Java. Kotlin classes are final unless you write <code>open</code>. "Design and document for inheritance, or else prohibit it."</blockquote><p>Now put the event counter through this test. It passes the first two conditions and fails the third: <code>EventSender</code> never said whether <code>sendAll</code> calls <code>send</code>, so nobody could extend it safely. A counter <em>has</em> a sender, and that was the answer. Remember that inheritance binds you to how the parent works, and composition only to what it promises. The substitution test gets a full treatment in <a href="#/lesson/solid-lsp-isp">honest substitutes and small interfaces</a>, and Decorator meets its relatives in <a href="#/lesson/pr-design-patterns">design patterns that matter</a>.</p>`,
      `<p>ירושה היא לא טעות. משפחה של exceptions היא שימוש מצוין בה: <code>CardDeclined</code> היא באמת <em>סוג של</em> <code>PaymentError</code>, והקוראים מרוויחים מזה שהם מטפלים במשפחה כיחידה אחת. שים לב שבלולאה יש <code>except</code> אחד לכל המשפחה, ושהכרטיס האחרון נופל על באג אמיתי בקוד.</p>${L4_GOOD}<p>אם תוסיף בחודש הבא <code>FraudSuspected(PaymentError)</code>, אף קורא לא ישתנה. הבאג (<code>KeyError</code>) לא נבלע, כי הוא מחוץ למשפחה.</p><p>רש רק אם <strong>כל</strong> התנאים האלה מתקיימים:</p><ol><li>כל מקום שמקבל את האב יכול לקבל את הבן בלי הפתעה (המבחן של Liskov).</li><li>אתה רוצה את כל ה-API הציבורי של האב, ולא שתי methods מתוכו.</li><li>האב תוכנן לזה: כתוב בו מה מותר לדרוס, או שהוא בקוד שלך ומשתנה יחד עם הבן.</li><li>יש ציר שינוי אחד, והעץ בעומק של רמה או שתיים.</li></ol><blockquote>💡 לכן צוותים רבים סוגרים מחלקות כברירת מחדל: <code>sealed</code> ב-C#, <code>final</code> ב-Java. ב-Kotlin מחלקות הן final אלא אם כתבת <code>open</code>. הכלל: תכנן ותעד לירושה, או אסור אותה.</blockquote><p>עכשיו העבר את מונה האירועים במבחן הזה. הוא עומד בשני התנאים הראשונים ונכשל בשלישי: <code>EventSender</code> מעולם לא אמר אם <code>sendAll</code> קורא ל-<code>send</code>, ולכן אף אחד לא יכול היה לרשת ממנו בבטחה. למונה <em>יש</em> sender, וזו הייתה התשובה. זכור שירושה קושרת אותך לאיך שהאב עובד, ו-composition קושרת אותך רק למה שהוא מבטיח. על מבחן ההחלפה יש הרחבה בשיעור על <a href="#/lesson/solid-lsp-isp">תחליפים ישרים וממשקים קטנים</a>, ואת Decorator תפגוש עם שאר המשפחה בשיעור על <a href="#/lesson/pr-design-patterns">תבניות עיצוב שחשובות</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE 'class \\w+ extends \\w+' src/ | awk '{print $NF, $0}' | sort | head -30", what: b("List who extends what. A base with one child, or a chain of four, deserves a look.", "מי יורש ממי. בסיס עם יורש אחד, או שרשרת של ארבעה, שווים מבט.") },
    { cmd: "python -c \"import asyncio; print([c.__name__ for c in asyncio.TimeoutError.__mro__])\"", what: b("The real family tree of a standard exception.", "אילן היוחסין האמיתי של exception מהספרייה הסטנדרטית.") }
  ],
  mnemonic: b("\"Is a\" must pass the substitution test. \"Has a\" only needs a field.", "\"הוא סוג של\" חייב לעבור את מבחן ההחלפה. בשביל \"יש לו\" מספיק שדה."),
  pitfalls: [
    b("A <code>BaseService</code> that collects logging, config, database and mail. Everything inherits it, so every change in it touches everything.", "<code>BaseService</code> שאוסף לוגים, config, database ומיילים. כולם יורשים ממנו, ולכן כל שינוי בו נוגע בכולם."),
    b("Calling an overridable method from the constructor. The child's code runs before the child's fields are set.", "לקרוא מה-constructor ל-method שאפשר לדרוס. הקוד של הבן רץ לפני שהשדות של הבן אותחלו."),
    b("Stacking wrappers without thinking about order: a cache inside a retry, or a retry around a payment without an idempotency key.", "להערים עטיפות בלי לחשוב על הסדר: cache בתוך retry, או retry סביב תשלום בלי idempotency key.")
  ],
  interview: [
    { q: b("Why do people say \"favor composition over inheritance\"?", "למה אומרים \"העדף composition על ירושה\"?"),
      a: b("A subclass depends on the internal behaviour of its parent, so a change inside the parent can break it without any API change. Composition depends on the public contract only, can be changed at run time, and combines freely: N wrappers instead of 2^N subclasses. I still inherit for true subtypes, such as exception families or a framework's template class.", "class יורשת תלויה בהתנהגות הפנימית של האב, ולכן שינוי בתוך האב יכול לשבור אותה בלי שום שינוי ב-API. composition תלויה רק בחוזה הציבורי, אפשר להחליף אותה בזמן ריצה, והיא משתלבת בחופשיות: N עטיפות במקום 2 בחזקת N יורשות. אני עדיין יורש כשיש תת-סוג אמיתי, כמו משפחת exceptions או class תבנית של framework.") },
    { q: b("You inherit a codebase with a four-level service hierarchy. How do you get out?", "קיבלת קוד עם היררכיית שירותים בעומק ארבע רמות. איך יוצאים מזה?"),
      a: b("One feature at a time. I pick something the base class provides, such as audit logging, move it to its own class with a small interface, and pass it to the services that use it. The base forwards to it for now, so nothing breaks. When a level is empty, I inline it. Characterization tests around the services come first.", "יכולת אחת בכל פעם. בוחר משהו שה-base class מספקת, למשל audit log, מעביר אותו ל-class משלו עם ממשק קטן, ומעביר אותו לשירותים שמשתמשים בו. בינתיים הבסיס מפנה אליו, אז כלום לא נשבר. כשרמה מתרוקנת, ממזגים אותה. לפני הכול כותבים characterization tests סביב השירותים.") }
  ],
  quiz: [
    { q: b("Why did the counting subclass report 6 events instead of 3?", "למה ה-class היורשת ספרה 6 אירועים ולא 3?"),
      options: [b("The network sent duplicates", "הרשת שלחה כפילויות"), b("The base sendAll calls send, which the child also overrides", "ה-sendAll של הבסיס קורא ל-send, שגם אותו הבן דורס"), b("count++ is not atomic", "count++ אינו אטומי"), b("super was called twice by mistake", "super נקרא פעמיים בטעות")], answer: 1,
      explain: b("The call inside the base goes to the child's version, so each event passes both counters.", "הקריאה מתוך הבסיס מגיעה לגרסה של הבן, ולכן כל אירוע עובר בשני המונים.") },
    { q: b("4 optional features (retry, log, cache, metrics) for one client. How many subclasses would cover every combination, and how many wrappers?", "4 יכולות אופציונליות (retry, לוג, cache, מדדים) ל-client אחד. כמה מחלקות יורשות יכסו כל שילוב, וכמה עטיפות?"),
      options: [b("4 and 4", "4 ו-4"), b("8 and 4", "8 ו-4"), b("16 and 16", "16 ו-16"), b("15 and 4", "15 ו-4")], answer: 3,
      explain: b("2^4 = 16 combinations, one of them is the plain client. Wrappers: one per feature.", "2 בחזקת 4 הם 16 שילובים, ואחד מהם הוא ה-client הרגיל. עטיפות: אחת לכל יכולת.") },
    { q: b("Where do you put a timeout that limits the whole operation, retries included?", "איפה שמים timeout שמגביל את כל הפעולה, כולל ה-retries?"),
      options: [b("Outside the retry wrapper", "מחוץ לעטיפת ה-retry"), b("Inside the retry wrapper", "בתוך עטיפת ה-retry"), b("In the base class", "ב-base class"), b("Order doesn't matter", "הסדר לא משנה")], answer: 0,
      explain: b("The outer layer sees the sum of all attempts and waits. An inner timeout limits one attempt.", "השכבה החיצונית רואה את סכום כל הניסיונות וההמתנות. timeout פנימי מגביל ניסיון אחד.") }
  ],
  related: ["oop-four-pillars", "solid-lsp-isp", "pr-design-patterns", "arch-resilience", "code-smells-refactoring"]
});
G("Composition over inheritance", "oop-composition-over-inheritance", "Reuse by holding an object and calling it, instead of extending its class.", "מחזרים קוד על ידי החזקת אובייקט וקריאה אליו, במקום להרחיב את ה-class שלו.");
G("Fragile base class", "oop-composition-over-inheritance", "A base class whose internal change breaks its subclasses, though its public API is the same.", "base class ששינוי פנימי בה שובר את היורשות, למרות שה-API הציבורי שלה לא השתנה.");


// ---------- 5. Coupling and cohesion ----------
const L5_CHAIN_BUG = pre(`
// Look at: one Pending pod, and three unrelated reports crash with the same error
class Zone { name = "eu-west-1a"; }
class Machine { zone = new Zone(); }
class Pod {
  readonly name: string;
  machine!: Machine;                       // the "!" hides a fact: a Pending pod has no machine
  constructor(name: string) { this.name = name; }
}

const running = new Pod("api-1");
running.machine = new Machine();
const pending = new Pod("api-2");

// Three files, written by three teams, and each knows the path Pod > Machine > Zone > name
const costReport = (p: Pod) => \`cost: \${p.name} in \${p.machine.zone.name}\`;
const spreadCheck = (p: Pod) => \`spread: \${p.machine.zone.name.slice(-1)}\`;
const alertLabel = (p: Pod) => \`alert zone=\${p.machine.zone.name}\`;

for (const pod of [running, pending]) {
  for (const report of [costReport, spreadCheck, alertLabel]) {
    try { console.log(report(pod)); }
    catch (e) { console.log(\`\${pod.name}: \${(e as Error).name} in \${report.name}\`); }
  }
}`);

const L5_CHAIN_FIX = pre(`
// Look at: "not scheduled yet" is handled in one place, and nobody else knows about Machine
class Machine {
  readonly zoneName: string;
  constructor(zoneName: string) { this.zoneName = zoneName; }
}

class Pod {
  readonly name: string;
  #machine: Machine | undefined;                 // the path is now a private detail
  constructor(name: string) { this.name = name; }
  schedule(m: Machine): void { this.#machine = m; }
  zone(): string | undefined { return this.#machine?.zoneName; }   // ask the pod, not its parts
}

const costReport = (p: Pod) => \`cost: \${p.name} in \${p.zone() ?? "no zone yet"}\`;
const spreadCheck = (p: Pod) => \`spread: \${p.zone()?.slice(-1) ?? "-"}\`;
const alertLabel = (p: Pod) => \`alert zone=\${p.zone() ?? "none"}\`;

const running = new Pod("api-1");
running.schedule(new Machine("eu-west-1a"));
const pending = new Pod("api-2");

for (const pod of [running, pending]) {
  for (const report of [costReport, spreadCheck, alertLabel]) console.log(report(pod));
}`);

const L5_TELL = pre(`
# Look at: the first pool hands out a connection it does not have
class AskPool:                              # data only: every caller must know the rule
    def __init__(self, size: int):
        self.size, self.in_use, self.draining = size, 0, False

def handle_request(pool: AskPool) -> str:
    if pool.in_use < pool.size and not pool.draining:
        pool.in_use += 1
        return "got a connection"
    return "busy"

def nightly_job(pool: AskPool) -> str:      # the same rule, copied before "draining" existed
    if pool.in_use < pool.size:
        pool.in_use += 1
        return "got a connection"
    return "busy"

class TellPool:                             # the rule lives next to the data
    def __init__(self, size: int):
        self._size, self._in_use, self._draining = size, 0, False
    def drain(self) -> None:
        self._draining = True
    def acquire(self) -> str:
        if self._draining or self._in_use >= self._size:
            return "busy"
        self._in_use += 1
        return "got a connection"

ask = AskPool(2)
ask.draining = True
print("ask : request:", handle_request(ask), "| nightly job:", nightly_job(ask))
tell = TellPool(2)
tell.drain()
print("tell: request:", tell.acquire(), "| nightly job:", tell.acquire())`);

const L5_ORDER = pre(`
// Look at: the first client compiles and fails; the second one cannot be used in the wrong order
class FragileClient {
  private token = "";
  login(): void { this.token = "t-123"; }
  charge(cents: number): string {
    if (!this.token) throw new Error("401 Unauthorized (did you forget login()?)");
    return \`charged \${cents}\`;
  }
}

class PaymentSession {
  private readonly token: string;
  private constructor(token: string) { this.token = token; }     // nobody else can build one
  static login(): PaymentSession { return new PaymentSession("t-123"); }
  charge(cents: number): string { return \`charged \${cents} with \${this.token}\`; }
}

try {
  const c = new FragileClient();
  console.log(c.charge(1290));
} catch (e) {
  console.log("hidden order:", (e as Error).message);
}

const session = PaymentSession.login();     // no session, no charge(): the types show the order
console.log("visible order:", session.charge(1290));`);

INFRA.lessons.push({
  id: "code-coupling-cohesion", track: "codedesign", order: 5, icon: "🕸", level: 2, minutes: 14,
  title: b("Coupling and Cohesion: What a Change Costs", "Coupling ו-Cohesion: כמה עולה שינוי"),
  tldr: b("Coupling is how much one piece must know about another. Cohesion is how much the parts of one piece belong together. Almost every design rule you will meet, SOLID included, is a way to lower the first and raise the second.",
          "Coupling הוא כמה חלק אחד חייב לדעת על חלק אחר. Cohesion היא כמה הדברים בתוך חלק אחד באמת שייכים זה לזה. כמעט כל כלל עיצוב שתפגוש, כולל SOLID, הוא דרך להוריד את הראשון ולהעלות את השנייה."),
  intro: b(`<p>The ticket says "show pods that are still waiting for a machine". It sounds like one line. By evening your pull request touches the cost report, the spread check and the alert labels, and all three crash on the same pod. Three teams have to approve it, and one of them asks why a change in scheduling breaks a cost report.</p><p>That's a good question, and it has a name. Coupling is the reason that a small change spreads, and cohesion is what keeps it in one place. We'll learn to see both in real code, and then loosen three common knots: the long chain of dots, the caller that decides for the object, and the calls that must come in a secret order. By the end you'll be able to look at a design and estimate what the next change will cost.</p>`,
           `<p>ב-ticket כתוב "להציג Pod-ים שעדיין מחכים ל-machine". נשמע כמו שורה אחת. עד הערב ה-pull request שלך נוגע בדוח העלויות, בבדיקת הפיזור ובתוויות של ההתראות, ושלושתם קורסים על אותו Pod. שלושה צוותים צריכים לאשר, ואחד מהם שואל למה שינוי ב-scheduling שובר דוח עלויות.</p><p>זו שאלה טובה, ויש לה שם. Coupling הוא הסיבה ששינוי קטן מתפשט, ו-cohesion היא מה שמשאיר אותו במקום אחד. נלמד לזהות את שניהם בקוד אמיתי, ואז נשחרר שלושה קשרים נפוצים: שרשרת הנקודות הארוכה, הקורא שמחליט במקום האובייקט, והקריאות שחייבות לבוא בסדר סודי. בסוף תוכל להסתכל על עיצוב ולהעריך כמה יעלה השינוי הבא.</p>`),
  analogy: b("A kitchen drawer with a knife, a phone charger, batteries and a passport has low cohesion: you open it for four unrelated reasons. Christmas lights wired in series have high coupling: one bulb goes out and the whole string is dark. You want drawers with one purpose and bulbs that fail alone.",
             "מגירה במטבח עם סכין, מטען, סוללות ודרכון היא cohesion נמוכה: אתה פותח אותה מארבע סיבות שלא קשורות זו לזו. שרשרת אורות שמחוברת בטור היא coupling גבוה: נורה אחת נשרפת וכל השרשרת חשוכה. אתה רוצה מגירות עם מטרה אחת ונורות שנשרפות לבד."),
  sections: [
    sec("Kinds of coupling, from bad to fine", "סוגי coupling, מהגרוע לסביר",
      `<p>Code with zero coupling does nothing. The question is <em>what</em> you depend on, and how often it changes. The classic list goes from the worst kind to the best one. Read it and look for a line that describes your own code:</p><table><tr><th>Kind</th><th>What it looks like</th><th>Pain</th></tr><tr><td>Content</td><td>reaching into private state, reflection, reading another service's tables</td><td>worst: any internal change breaks you</td></tr><tr><td>Common</td><td>shared mutable globals, one big <code>process.env</code> read from everywhere</td><td>who changed it, and when?</td></tr><tr><td>Control</td><td>a flag that tells the function what to do: <code>save(user, true, false)</code></td><td>the caller knows the inside</td></tr><tr><td>Stamp</td><td>passing a whole <code>Request</code> when an id is enough</td><td>hard to test, hard to reuse</td></tr><tr><td>Data</td><td>passing only the values needed</td><td>low, this is the goal</td></tr></table><p>Two more hide well. <strong>Temporal</strong> coupling: calls that must come in a certain order. <strong>Semantic</strong> coupling: two places that must agree on a meaning, for example that status 3 is "cancelled".</p><blockquote>💡 A useful measure is <strong>change amplification</strong>: how many files does one simple decision touch? Git knows the answer: files that are always committed together are coupled, whatever the diagram says.</blockquote><p>Our broken pull request is the first row of the table in disguise: three reports that reach into the inside of a pod.</p>`,
      `<p>קוד בלי שום coupling לא עושה כלום. השאלה היא <em>במה</em> אתה תלוי, וכמה זה משתנה. הרשימה הקלאסית הולכת מהסוג הגרוע ביותר אל הטוב ביותר. קרא אותה וחפש שורה שמתארת את הקוד שלך:</p><table><tr><th>סוג</th><th>איך זה נראה</th><th>הכאב</th></tr><tr><td>Content</td><td>גישה ל-state פרטי, reflection, קריאה מהטבלאות של שירות אחר</td><td>הגרוע ביותר: כל שינוי פנימי שובר אותך</td></tr><tr><td>Common</td><td>משתנים גלובליים שאפשר לשנות, <code>process.env</code> שנקרא מכל מקום</td><td>מי שינה את זה, ומתי?</td></tr><tr><td>Control</td><td>דגל שאומר לפונקציה מה לעשות: <code>save(user, true, false)</code></td><td>הקורא מכיר את הפנים</td></tr><tr><td>Stamp</td><td>מעבירים <code>Request</code> שלם כשמספיק מזהה</td><td>קשה לבדוק, קשה למחזר</td></tr><tr><td>Data</td><td>מעבירים רק את הערכים שצריך</td><td>נמוך, זו המטרה</td></tr></table><p>יש עוד שניים שמתחבאים היטב. coupling <strong>בזמן</strong> (temporal): קריאות שחייבות לבוא בסדר מסוים. coupling <strong>במשמעות</strong> (semantic): שני מקומות שחייבים להסכים על פירוש, למשל שסטטוס 3 הוא "מבוטל".</p><blockquote>💡 מדד שימושי הוא <strong>change amplification</strong>: בכמה קבצים נוגעת החלטה פשוטה אחת? ל-Git יש תשובה: קבצים שתמיד נכנסים יחד לאותו commit הם coupled, לא משנה מה כתוב בתרשים.</blockquote><p>ה-pull request השבור שלנו הוא השורה הראשונה בטבלה, בתחפושת: שלושה דוחות שנכנסים לתוך הפנים של Pod.</p>`),
    sec("The train wreck", "שרשרת הקרונות",
      `<p>The expression <code>p.machine.zone.name</code> looks harmless. It means that three teams know the internal structure of a pod, of a machine and of a zone. The program gives all three reports one running pod and one that is still Pending.</p>${L5_CHAIN_BUG}<p>One fact, "a Pending pod has no machine yet", breaks three files at once. And if zones move from the machine to a topology service, you edit all three again.</p><p>You could add a null check in each report. Then there are three null checks, and the fourth report will forget. Who should know the way to the zone?</p>`,
      `<p>הביטוי <code>p.machine.zone.name</code> נראה תמים. המשמעות שלו היא ששלושה צוותים מכירים את המבנה הפנימי של pod, של machine ושל zone. התוכנית נותנת לשלושת הדוחות Pod אחד שרץ ו-Pod אחד שעדיין במצב Pending.</p>${L5_CHAIN_BUG}<p>עובדה אחת, "ל-Pod במצב Pending עדיין אין machine", שוברת שלושה קבצים בבת אחת. ואם ה-zones יעברו מה-machine לשירות topology, תערוך שוב את שלושתם.</p><p>אפשר להוסיף בדיקת null בכל דוח. ואז יש שלוש בדיקות null, והדוח הרביעי ישכח. מי צריך להכיר את הדרך אל ה-zone?</p>`),
    sec("Law of Demeter: ask your neighbour only", "Law of Demeter: לפנות רק לשכן",
      `<p>The pod itself. This is the <strong>Law of Demeter</strong>: a method talks to its own fields, its parameters and objects it created. Not to the friends of its friends. In the new version, look for the only line that still knows what a machine is.</p>${L5_CHAIN_FIX}<p><code>zone()</code> returns <code>string | undefined</code>, so the compiler forces every report to say what happens without a zone. The missing machine is now a visible part of the contract.</p><p>Don't count dots. <code>list.filter(...).map(...).join()</code> is fine, because each step returns the same kind of public thing. Plain data such as a parsed JSON config is fine too. The law is about walking through the <em>insides</em> of objects that have behaviour.</p><p>Here the callers only read from the pod. The knot is tighter when they also change the object.</p>`,
      `<p>ה-Pod עצמו. זה ה-<strong>Law of Demeter</strong>: method מדברת עם השדות שלה, עם הפרמטרים שלה ועם אובייקטים שהיא יצרה. לא עם החברים של החברים. חפש בגרסה החדשה את השורה היחידה שעדיין יודעת מה זה machine.</p>${L5_CHAIN_FIX}<p>הפונקציה <code>zone()</code> מחזירה <code>string | undefined</code>, ולכן הקומפיילר מחייב כל דוח לומר מה קורה כשאין zone. ה-machine החסר הוא עכשיו חלק גלוי מהחוזה.</p><p>אל תספור נקודות. השרשרת <code>list.filter(...).map(...).join()</code> בסדר גמור, כי כל שלב מחזיר דבר ציבורי מאותו סוג. גם נתונים פשוטים, כמו config שנקרא מ-JSON, הם בסדר. הכלל מדבר על הליכה בתוך <em>הפנים</em> של אובייקטים שיש להם התנהגות.</p><p>כאן הקוראים רק קראו מה-Pod. הקשר הדוק יותר כשהם גם משנים את האובייקט.</p>`),
    sec("Tell, don't ask", "תגיד, אל תשאל",
      `<p>When a caller asks an object for data, decides, and then changes the object, the decision lives in the wrong place. Soon there are two copies of it. In the program, a connection pool is being drained before a restart, so nobody should get a connection from it.</p>${L5_TELL}<p>During a drain, the nightly job still gets a connection: its copy of the rule is older. With <code>acquire()</code> there is one rule, next to the data it protects. It is also the only version that can be made thread-safe, because the check and the change are in one method that can hold a lock.</p><p>One kind of knowledge is still hidden in the callers: which method has to be called first.</p>`,
      `<p>כשהקורא שואל אובייקט על הנתונים שלו, מחליט, ואז משנה אותו, ההחלטה יושבת במקום הלא נכון. מהר מאוד יש ממנה שני עותקים. בתוכנית, connection pool נמצא ב-drain לפני restart, ולכן אף אחד לא אמור לקבל ממנו חיבור.</p>${L5_TELL}<p>בזמן drain, המשימה הלילית עדיין מקבלת חיבור: העותק שלה של הכלל ישן יותר. עם <code>acquire()</code> יש כלל אחד, ליד הנתונים שהוא שומר עליהם. זו גם הגרסה היחידה שאפשר להפוך ל-thread-safe, כי הבדיקה והשינוי נמצאים ב-method אחת שיכולה להחזיק lock.</p><p>נשאר סוג אחד של ידע שמוסתר אצל הקוראים: לאיזו method צריך לקרוא קודם.</p>`),
    sec("Temporal coupling: make the order visible", "Temporal coupling: להפוך את הסדר לגלוי",
      `<p>A client that works only after <code>login()</code> has a rule that its types don't show, and the first person who doesn't know it gets a 401. The fix is short: if B works only after A, let A <em>return</em> the thing that has B. The program shows both versions.</p>${L5_ORDER}<p>The constructor is private, so the only way to a <code>charge()</code> goes through <code>login()</code>. You have seen this shape in database libraries: <code>connect()</code> returns a connection, and <code>begin()</code> returns a transaction.</p><p>All of this was about what pieces know of each other. <strong>Cohesion</strong> is the other half: do the things inside one piece belong together? A class is cohesive if its methods use the same fields. If half of them use <code>smtp</code> and the other half use <code>db</code>, you are looking at two classes in one file. Folders called <code>utils</code>, <code>common</code> and <code>helpers</code> are where cohesion goes to die.</p><p>Go back to the ticket about waiting pods. With <code>zone()</code> on the pod, the change is one method, and the compiler lists the reports that must decide what to print. No meeting of three teams. When you review a design, ask one question: if this decision changes, how many files change with it? The next lesson turns that question into two of the SOLID rules, <a href="#/lesson/solid-srp-ocp">one reason to change and extending by adding</a>. For the same idea between services, read <a href="#/lesson/pr-ddd">drawing service boundaries that last</a>.</p>`,
      `<p>ל-client שעובד רק אחרי <code>login()</code> יש כלל שהטיפוסים שלו לא מראים, והראשון שלא מכיר אותו מקבל 401. התיקון קצר: אם B עובד רק אחרי A, תן ל-A <em>להחזיר</em> את הדבר שיש לו B. התוכנית מראה את שתי הגרסאות.</p>${L5_ORDER}<p>ה-constructor פרטי, ולכן הדרך היחידה להגיע ל-<code>charge()</code> עוברת דרך <code>login()</code>. ראית את הצורה הזו בספריות של databases: הפונקציה <code>connect()</code> מחזירה חיבור, ו-<code>begin()</code> מחזירה transaction.</p><p>עד כאן דיברנו על מה שחלקים יודעים זה על זה. <strong>Cohesion</strong> היא החצי השני: האם הדברים שבתוך חלק אחד באמת שייכים זה לזה? class היא cohesive אם ה-methods שלה משתמשות באותם שדות. אם חצי מהן משתמשות ב-<code>smtp</code> וחצי ב-<code>db</code>, אתה מסתכל על שתי מחלקות בקובץ אחד. תיקיות בשם <code>utils</code>, <code>common</code> ו-<code>helpers</code> הן המקום שבו ה-cohesion הולכת לאיבוד.</p><p>נחזור ל-ticket על ה-Pod-ים שמחכים. כש-<code>zone()</code> נמצאת על ה-Pod, השינוי הוא method אחת, והקומפיילר נותן את רשימת הדוחות שצריכים להחליט מה להדפיס. בלי פגישה של שלושה צוותים. כשאתה בודק עיצוב, שאל שאלה אחת: אם ההחלטה הזו משתנה, כמה קבצים משתנים איתה? השיעור הבא הופך את השאלה הזו לשניים מכללי SOLID, <a href="#/lesson/solid-srp-ocp">סיבה אחת להשתנות והרחבה על ידי הוספה</a>. על אותו רעיון בין שירותים, קרא את השיעור על <a href="#/lesson/pr-ddd">גבולות בין שירותים שמחזיקים מעמד</a>.</p>`)
  ],
  handsOn: [
    { cmd: "git log --since=6.months --name-only --pretty=format: -- src/ | sort | uniq -c | sort -rn | head", what: b("The files that change most. A design improvement pays off there first.", "הקבצים שמשתנים הכי הרבה. שם שיפור בעיצוב מחזיר את ההשקעה ראשון.") },
    { cmd: "git log --pretty=%h -- src/billing/price.ts | xargs -n1 git show --name-only --pretty=format: | sort | uniq -c | sort -rn | head", what: b("What else changes when price.ts changes: its real coupling.", "מה עוד משתנה כש-price.ts משתנה: ה-coupling האמיתי שלו.") },
    { cmd: "grep -rnE '\\w+(\\.\\w+){4,}' src/ | grep -v import | head -20", what: b("Long chains. Check which of them walk through objects with behaviour.", "שרשראות ארוכות. בדוק אילו מהן עוברות דרך אובייקטים עם התנהגות.") }
  ],
  mnemonic: b("Together what changes together, apart what changes apart.", "ביחד מה שמשתנה ביחד, לחוד מה שמשתנה לחוד."),
  pitfalls: [
    b("Splitting a class until every piece is tiny. The pieces then talk to each other all day, and the coupling is higher than before.", "לפצל class עד שכל חלק זעיר. ואז החלקים מדברים ביניהם כל היום, וה-coupling גבוה יותר מקודם."),
    b("A shared <code>common</code> library with business rules. Every service must upgrade together.", "ספריית <code>common</code> משותפת עם כללים עסקיים. כל השירותים חייבים לשדרג יחד."),
    b("Fixing a chain by adding 15 one-line forwarding methods. Ask what the caller really wants, and offer that.", "לתקן שרשרת על ידי הוספת 15 methods שרק מעבירות הלאה. שאל מה הקורא באמת רוצה, ותן לו את זה.")
  ],
  interview: [
    { q: b("What are coupling and cohesion, and how do you see them in real code?", "מה הם coupling ו-cohesion, ואיך רואים אותם בקוד אמיתי?"),
      a: b("Coupling is what a module must know about others. Cohesion is how related the things inside it are. I don't start with metrics, I start with git: if one ticket always touches the same six files in four folders, they are coupled and the boundary is wrong. For cohesion I check which methods use which fields, and whether I can name the class without the word \"and\".", "Coupling הוא מה שמודול חייב לדעת על אחרים. Cohesion היא כמה הדברים בתוכו קשורים. אני לא מתחיל ממדדים אלא מ-Git: אם ticket אחד תמיד נוגע באותם שישה קבצים בארבע תיקיות, הם coupled והגבול לא נכון. בשביל cohesion אני בודק אילו methods משתמשות באילו שדות, והאם אפשר לתת ל-class שם בלי המילה \"וגם\".") },
    { q: b("Is a.b().c().d() always a violation of the Law of Demeter?", "האם a.b().c().d() היא תמיד הפרה של Law of Demeter?"),
      a: b("No. A fluent builder or a stream returns the same abstraction each time, so I depend on one type. The problem is a chain that moves through different objects and reveals their structure. The test: how many classes must keep their shape for this line to work?", "לא. builder או stream מחזירים בכל שלב את אותה abstraction, ולכן אני תלוי בטיפוס אחד. הבעיה היא שרשרת שעוברת בין אובייקטים שונים וחושפת את המבנה שלהם. המבחן: כמה מחלקות חייבות לשמור על הצורה שלהן כדי שהשורה הזו תעבוד?") }
  ],
  quiz: [
    { q: b("<code>createUser(data, true, false, true)</code> is an example of...", "הקריאה <code>createUser(data, true, false, true)</code> היא דוגמה ל..."),
      options: [b("Data coupling", "Data coupling"), b("Control coupling", "Control coupling"), b("Temporal coupling", "Temporal coupling"), b("High cohesion", "Cohesion גבוהה")], answer: 1,
      explain: b("The flags choose paths inside the function, so the caller must know the inside.", "הדגלים בוחרים מסלולים בתוך הפונקציה, ולכן הקורא חייב להכיר את הפנים.") },
    { q: b("Two services read the same database table directly. What is the coupling?", "שני שירותים קוראים ישירות את אותה טבלה ב-database. איזה coupling זה?"),
      options: [b("None, they never call each other", "אין, הם לא קוראים זה לזה"), b("Data coupling, the weakest", "Data coupling, החלש ביותר"), b("Only a performance problem", "רק בעיית ביצועים"), b("Content coupling, through the schema", "Content coupling, דרך הסכמה")], answer: 3,
      explain: b("The schema is the private inside of one of them. A column rename breaks the other with no warning.", "הסכמה היא הפנים הפרטיים של אחד מהם. שינוי שם של עמודה שובר את השני בלי אזהרה.") },
    { q: b("What does \"tell, don't ask\" recommend for a connection pool?", "מה הכלל \"תגיד, אל תשאל\" ממליץ עבור connection pool?"),
      options: [b("pool.acquire() decides and answers", "pool.acquire() מחליט ועונה"), b("Callers check pool.size first", "הקוראים בודקים קודם את pool.size"), b("Callers share one helper function", "הקוראים חולקים פונקציית עזר"), b("Expose the list of connections", "לחשוף את רשימת החיבורים")], answer: 0,
      explain: b("The rule and the data stay together, and the check and the change can be one atomic step.", "הכלל והנתונים נשארים יחד, והבדיקה והשינוי יכולים להיות צעד אטומי אחד.") }
  ],
  related: ["solid-srp-ocp", "solid-dip-di", "arch-monolith-vs-microservices", "pr-architecture-styles", "pr-solid"]
});
G("Coupling", "code-coupling-cohesion", "How much one module must know about another, and so how likely a change in one breaks the other.", "כמה מודול אחד חייב לדעת על אחר, ולכן כמה סביר ששינוי באחד ישבור את השני.");
G("Cohesion", "code-coupling-cohesion", "How strongly the things inside one module belong together.", "כמה חזק הדברים בתוך מודול אחד שייכים זה לזה.");
G("Law of Demeter", "code-coupling-cohesion", "Talk only to your own fields, parameters and objects you created, not to the parts of other objects.", "לדבר רק עם השדות שלך, עם הפרמטרים ועם אובייקטים שיצרת, ולא עם החלקים של אובייקטים אחרים.", ["principle of least knowledge"]);
G("Change amplification", "code-coupling-cohesion", "One simple decision that forces edits in many places.", "החלטה פשוטה אחת שמחייבת עריכה בהרבה מקומות.");

// ---------- 6. SRP and OCP ----------
const L6_SRP_BUG = pre(`
// Look at: finance asks for a new rounding rule, and the capacity report jumps too
class UsageReport {
  readonly seconds: number[];
  constructor(seconds: number[]) { this.seconds = seconds; }

  // January: exact minutes. February: finance wants every started minute to be billed.
  static roundUp = false;
  private minutes(s: number): number { return UsageReport.roundUp ? Math.ceil(s / 60) : s / 60; }
  private total(): number { return this.seconds.reduce((sum, s) => sum + this.minutes(s), 0); }

  invoiceCents(): number { return Math.round(this.total() * 2); }          // for finance
  serversNeeded(): number { return Math.ceil(this.total() / 60); }         // for operations
}

const manyShortJobs = Array.from({ length: 600 }, () => 5);   // 600 jobs of 5 seconds
const report = new UsageReport(manyShortJobs);

console.log("before: invoice", report.invoiceCents(), "cents, servers", report.serversNeeded());
UsageReport.roundUp = true;                                    // the change finance asked for
console.log("after:  invoice", report.invoiceCents(), "cents, servers", report.serversNeeded());`);

const L6_SRP_FIX = pre(`
// Look at: the invoice changes, and the number of servers stays the same
type Usage = { readonly seconds: readonly number[] };      // shared data, no rules inside

// Owner: finance. Changes when pricing changes.
class Invoice {
  private readonly billedMinutes: (s: number) => number;
  constructor(billedMinutes: (s: number) => number) { this.billedMinutes = billedMinutes; }
  cents(u: Usage): number {
    return Math.round(u.seconds.reduce((sum, s) => sum + this.billedMinutes(s), 0) * 2);
  }
}

// Owner: operations. Changes when capacity planning changes.
class CapacityPlan {
  serversNeeded(u: Usage): number {
    const busySeconds = u.seconds.reduce((sum, s) => sum + s, 0);
    return Math.ceil(busySeconds / 3600);
  }
}

const usage: Usage = { seconds: Array.from({ length: 600 }, () => 5) };
const january = new Invoice(s => s / 60);
const february = new Invoice(s => Math.ceil(s / 60));      // finance's change lives here only
const capacity = new CapacityPlan();

console.log("january:  invoice", january.cents(usage), "cents, servers", capacity.serversNeeded(usage));
console.log("february: invoice", february.cents(usage), "cents, servers", capacity.serversNeeded(usage));`);

const L6_OCP_BUG = pre(`
// Look at: "teams" was added to two switches out of three, and the page is lost without an error
type Channel = "email" | "slack" | "teams";

function format(c: Channel, text: string): string {
  switch (c) {
    case "email": return \`<p>\${text}</p>\`;
    case "slack": return \`*\${text}*\`;
    case "teams": return \`**\${text}**\`;
  }
}
function maxLength(c: Channel): number {
  switch (c) {
    case "email": return 100000;
    case "slack": return 4000;
    case "teams": return 2000;
  }
}
function deliver(c: Channel, body: string): string {
  switch (c) {
    case "email": return \`smtp: \${body}\`;
    case "slack": return \`slack: \${body}\`;
    default: return "";                          // "can't happen"
  }
}

for (const c of ["email", "slack", "teams"] as Channel[]) {
  const sent = deliver(c, format(c, "db is down").slice(0, maxLength(c)));
  console.log(\`\${c.padEnd(5)} -> \${sent || "(nothing was sent)"}\`);
}`);

const L6_OCP_FIX = pre(`
// Look at: Teams is one new object and one new line; notify() did not change
interface Channel {
  readonly maxLength: number;
  format(text: string): string;
  deliver(body: string): string;
}

const email: Channel = {
  maxLength: 100_000, format: t => \`<p>\${t}</p>\`, deliver: b => \`smtp: \${b}\`
};
const slack: Channel = {
  maxLength: 4000, format: t => \`*\${t}*\`, deliver: b => \`slack: \${b}\`
};
const teams: Channel = {                         // leave out one member and it doesn't compile
  maxLength: 2000, format: t => \`**\${t}**\`, deliver: b => \`teams: \${b}\`
};

const channels = new Map<string, Channel>([["email", email], ["slack", slack], ["teams", teams]]);

function notify(name: string, text: string): string {
  const c = channels.get(name);
  if (!c) throw new Error(\`unknown channel "\${name}", known: \${[...channels.keys()].join(", ")}\`);
  return c.deliver(c.format(text).slice(0, c.maxLength));
}

for (const name of ["email", "slack", "teams", "sms"]) {
  try { console.log(notify(name, "db is down")); }
  catch (e) { console.log("error:", (e as Error).message); }
}`);

INFRA.lessons.push({
  id: "solid-srp-ocp", track: "codedesign", order: 6, icon: "✂️", level: 2, minutes: 14,
  title: b("S and O: One Reason to Change, Extend by Adding", "S ו-O: סיבה אחת להשתנות, להרחיב על ידי הוספה"),
  tldr: b("Single Responsibility: code that changes for different people should not live together. Open/Closed: when the same kind of change keeps coming, arrange the code so that the next one is a new file, not an edit in five old ones.",
          "Single Responsibility: קוד שמשתנה בגלל אנשים שונים לא צריך לגור יחד. Open/Closed: כשאותו סוג שינוי חוזר שוב ושוב, סדר את הקוד כך שהשינוי הבא יהיה קובץ חדש ולא עריכה בחמישה ישנים."),
  intro: b(`<p>Finance asks for a small change: bill every minute that has started. You change one line, the invoice is right, and the pull request is approved in five minutes. The next morning the capacity report says you need ten servers instead of one, and operations is about to order them.</p><p>A month later the opposite happens. Marketing wants a new channel, Teams, and what sounds like one feature turns into a hunt for every <code>switch</code> that knows about channels. You find two out of three. The first two letters of SOLID are about these two mornings. By the end you'll know how to decide what should live apart, and how to arrange code so that the next channel is a new file.</p>`,
           `<p>הכספים מבקשים שינוי קטן: לחייב על כל דקה שהתחילה. אתה משנה שורה אחת, החשבונית נכונה, וה-pull request מאושר בחמש דקות. למחרת בבוקר דוח הקיבולת אומר שצריך עשרה שרתים במקום אחד, והתפעול כבר עומדים להזמין אותם.</p><p>חודש אחר כך קורה ההפך. השיווק רוצים ערוץ חדש, Teams, ומה שנשמע כמו יכולת אחת הופך לחיפוש אחרי כל <code>switch</code> שמכיר ערוצים. אתה מוצא שניים מתוך שלושה. שתי האותיות הראשונות של SOLID עוסקות בשני הבקרים האלה. בסוף תדע להחליט מה צריך לגור בנפרד, ואיך לסדר קוד כך שהערוץ הבא יהיה קובץ חדש.</p>`),
  analogy: b("SRP: one family calendar shared by a parent, a teenager and a dentist. Each of them moves things for a good reason, and each breaks the plans of the others. OCP: a power strip. To connect one more device you plug it in. You don't open the wall.",
             "SRP: לוח שנה משפחתי אחד שמשותף להורה, למתבגר ולרופא השיניים. כל אחד מזיז דברים מסיבה טובה, וכל אחד שובר לאחרים את התוכניות. OCP: מפצל חשמל. כדי לחבר עוד מכשיר תוקעים תקע. לא פותחים את הקיר."),
  sections: [
    sec("One helper, two masters", "פונקציית עזר אחת, שני אדונים",
      `<p>SRP is often told as "a class should do one thing". That is too vague to use. The useful version: <strong>a module should answer to one actor</strong>, one group of people who can ask for a change. The program prints both reports before and after finance's change.</p>${L6_SRP_BUG}<p>Finance asked for started minutes to be billed. A developer changed <code>minutes()</code>, and the invoice is right. But operations used the same helper, and now 600 short jobs "need" 10 servers instead of 1. Nobody in the review knew, because the diff showed one line in a billing change.</p><p>The helper served two masters. How do you separate them without copying the data?</p>`,
      `<p>את SRP מסבירים לעתים קרובות כ"class צריכה לעשות דבר אחד". זה מעורפל מדי. הגרסה השימושית: <strong>מודול צריך לענות לגורם אחד</strong> (actor), כלומר לקבוצה אחת של אנשים שיכולים לבקש שינוי. התוכנית מדפיסה את שני הדוחות לפני השינוי של הכספים ואחריו.</p>${L6_SRP_BUG}<p>הכספים ביקשו לחייב על כל דקה שהתחילה. מפתח שינה את <code>minutes()</code>, והחשבונית נכונה. אבל גם התפעול השתמשו באותה פונקציה, ועכשיו 600 משימות קצרות "צריכות" 10 שרתים במקום 1. אף אחד לא שם לב ב-review, כי ה-diff הראה שורה אחת בשינוי של חיוב.</p><p>פונקציית העזר שירתה שני אדונים. איך מפרידים ביניהם בלי לשכפל את הנתונים?</p>`),
    sec("Split by who asks", "לפצל לפי מי שמבקש",
      `<p>Share the <em>data</em>, not the rules. In the new version the list of seconds is common, and each side brings its own arithmetic. Compare the two numbers in January and in February.</p>${L6_SRP_FIX}<p>The rule for billed minutes is now an input of <code>Invoice</code>. February's change can't reach the capacity plan, because there is no path from one to the other.</p><p>How do you know that a file needs a split? <strong>A good sign</strong> is that two teams appear in its git history, for different reasons. <strong>A bad split</strong> is one by technical step (validator, mapper, saver), where every feature still edits all three. That is one responsibility in three files.</p><p>You may worry that both sides now add up seconds in a similar way. Two pieces of code that look the same today but belong to two actors are not duplication. They are a coincidence.</p><p>That was one change that reached too far. The second morning was about one change that had to reach many places, and missed one.</p>`,
      `<p>שתף את <em>הנתונים</em>, לא את הכללים. בגרסה החדשה רשימת השניות משותפת, וכל צד מביא את החישוב שלו. השווה בין שני המספרים בינואר ובפברואר.</p>${L6_SRP_FIX}<p>הכלל של הדקות לחיוב הוא עכשיו קלט של <code>Invoice</code>. השינוי של פברואר לא יכול להגיע לתכנון הקיבולת, כי אין דרך מהאחד לשני.</p><p>איך יודעים שקובץ צריך פיצול? <strong>סימן טוב</strong> הוא ששני צוותים מופיעים בהיסטוריית ה-Git שלו, מסיבות שונות. <strong>פיצול רע</strong> הוא פיצול לפי שלב טכני (validator, mapper, saver), כשכל יכולת עדיין עורכת את שלושתם. זו אחריות אחת בשלושה קבצים.</p><p>אולי מפריע לך ששני הצדדים מסכמים עכשיו שניות בצורה דומה. שני קטעי קוד שנראים זהים היום ושייכים לשני גורמים שונים הם לא כפילות. הם צירוף מקרים.</p><p>זה היה שינוי אחד שהגיע רחוק מדי. הבוקר השני עסק בשינוי אחד שהיה צריך להגיע להרבה מקומות, ופספס אחד.</p>`),
    sec("The switch that spreads", "ה-switch שמתפשט",
      `<p>Open/Closed starts with a pain: the same <code>switch</code> in many places, and a new case that must be added to all of them. Three functions here know about channels. Find the one that nobody updated.</p>${L6_OCP_BUG}<p>Teams messages are formatted, cut to length, and thrown away. The <code>default</code> branch made the third switch compile. In production you find out when nobody was paged.</p><p>Being more careful next time is not a plan. The code should make it impossible to add half a channel.</p>`,
      `<p>Open/Closed מתחיל מכאב: אותו <code>switch</code> בהרבה מקומות, ומקרה חדש שחייבים להוסיף לכולם. שלוש פונקציות כאן מכירות ערוצים. מצא את זו שאף אחד לא עדכן.</p>${L6_OCP_BUG}<p>ההודעות ל-Teams מעוצבות, נחתכות לאורך הנכון ונזרקות. ענף ה-<code>default</code> הוא שאפשר ל-switch השלישי לעבור קומפילציה. ב-production מגלים את זה כשאף אחד לא קיבל page.</p><p>להיזהר יותר בפעם הבאה זו לא תוכנית. הקוד צריך להפוך ערוץ חלקי לבלתי אפשרי.</p>`),
    sec("Open for a new channel, closed for edits", "פתוח לערוץ חדש, סגור לעריכות",
      `<p>Turn the three switches by ninety degrees. Instead of "for each operation, all channels", write "for each channel, all operations". The last name in the loop, <code>sms</code>, doesn't exist on purpose.</p>${L6_OCP_FIX}<p>Teams works, and <code>notify()</code> didn't change. If you forget <code>deliver</code> for Teams, the object doesn't match <code>Channel</code> and the compiler stops you. An unknown name fails with a clear message that lists the known ones.</p><blockquote>💡 Real world: this is how Terraform providers, Kubernetes CSI drivers and Express middleware work. The core was written once, and thousands of extensions were added by people who never opened it.</blockquote><p>It looks so good that it's tempting to do it everywhere. There is a price.</p>`,
      `<p>סובב את שלושת ה-switch בתשעים מעלות. במקום "לכל פעולה, כל הערוצים", כתוב "לכל ערוץ, כל הפעולות". השם האחרון בלולאה, <code>sms</code>, לא קיים בכוונה.</p>${L6_OCP_FIX}<p>Teams עובד, ו-<code>notify()</code> לא השתנתה. אם שכחת את <code>deliver</code> של Teams, האובייקט לא מתאים ל-<code>Channel</code> והקומפיילר עוצר אותך. שם לא מוכר נכשל עם הודעה ברורה שמונה את הערוצים המוכרים.</p><blockquote>💡 מהשטח: ככה עובדים providers של Terraform, ה-CSI drivers של Kubernetes וה-middleware של Express. הליבה נכתבה פעם אחת, ואלפי הרחבות נוספו על ידי אנשים שמעולם לא פתחו אותה.</blockquote><p>זה נראה כל כך טוב שמפתה לעשות את זה בכל מקום. יש לזה מחיר.</p>`),
    sec("Which axis do you open?", "איזה ציר פותחים?",
      `<p>No design is open to everything. With objects, a new <strong>channel</strong> is easy, but a new <strong>operation</strong> (say, <code>estimateCost</code>) edits every channel. With a <code>switch</code>, it is the reverse. This is known as the <strong>expression problem</strong>. So ask which of the two really grows in your system:</p><table><tr><th>What grows?</th><th>Choose</th></tr><tr><td>New kinds, same operations (providers, channels, checks)</td><td>interface plus a registry</td></tr><tr><td>Fixed kinds, new operations (states of a deploy, AST nodes)</td><td>union plus a full <code>switch</code>, no <code>default</code></td></tr><tr><td>You don't know yet</td><td>the simplest code, and wait for the second or third case</td></tr></table><p>If you stay with a <code>switch</code>, make the compiler watch it. In TypeScript, this line replaces the silent <code>default</code>:</p><pre>default: { const missed: never = channel; throw new Error("unhandled: " + missed); }</pre><p>Now a new member of the union breaks the build in every place that forgot it. That alone would have caught the Teams bug.</p><p>Both mornings had the same root: the code was arranged by how it looked and not by how it changes. Before you split or open anything, name the change: who will ask for it, and how many files will it touch? The next two letters ask what happens when a new implementation doesn't behave like the others, in <a href="#/lesson/solid-lsp-isp">honest substitutes and small interfaces</a>. If you want the other side of the argument, read <a href="#/lesson/solid-tradeoffs">when SOLID hurts</a>.</p>`,
      `<p>אין עיצוב שפתוח להכול. עם אובייקטים, <strong>ערוץ</strong> חדש הוא קל, אבל <strong>פעולה</strong> חדשה (למשל <code>estimateCost</code>) מחייבת לערוך כל ערוץ. עם <code>switch</code> זה הפוך. זה ידוע בשם <strong>expression problem</strong>. לכן שאל מה מהשניים באמת גדל במערכת שלך:</p><table><tr><th>מה גדל?</th><th>מה לבחור</th></tr><tr><td>סוגים חדשים, אותן פעולות (providers, ערוצים, בדיקות)</td><td>ממשק ועוד registry</td></tr><tr><td>סוגים קבועים, פעולות חדשות (מצבי deploy, צמתים של AST)</td><td>union ועוד <code>switch</code> מלא, בלי <code>default</code></td></tr><tr><td>עוד לא יודעים</td><td>הקוד הפשוט ביותר, ומחכים למקרה השני או השלישי</td></tr></table><p>אם נשארת עם <code>switch</code>, תן לקומפיילר לשמור עליו. ב-TypeScript, השורה הזו מחליפה את ה-<code>default</code> השקט:</p><pre>default: { const missed: never = channel; throw new Error("unhandled: " + missed); }</pre><p>עכשיו כל ערך חדש ב-union שובר את ה-build בכל מקום ששכח אותו. זה לבד היה תופס את הבאג של Teams.</p><p>לשני הבקרים היה שורש אחד: הקוד סודר לפי איך שהוא נראה, ולא לפי איך שהוא משתנה. לפני שאתה מפצל או פותח משהו, תן שם לשינוי: מי יבקש אותו, ובכמה קבצים הוא ייגע? שתי האותיות הבאות שואלות מה קורה כשמימוש חדש לא מתנהג כמו האחרים, בשיעור על <a href="#/lesson/solid-lsp-isp">תחליפים ישרים וממשקים קטנים</a>. ואם אתה רוצה לשמוע גם את הצד השני, קרא <a href="#/lesson/solid-tradeoffs">מתי SOLID מזיק</a>.</p>`)
  ],
  handsOn: [
    { cmd: "git shortlog -sn -- src/billing/usage-report.ts", what: b("Who changes this file? People from two teams are a hint for a split.", "מי משנה את הקובץ הזה? אנשים משני צוותים הם רמז לפיצול.") },
    { cmd: "git log -L :minutes:src/billing/usage-report.ts --oneline", what: b("The history of one function: why did it change each time? (Git needs to recognise functions in the language.)", "ההיסטוריה של פונקציה אחת: למה היא השתנתה בכל פעם? (Git צריך לזהות פונקציות בשפה.)") },
    { cmd: "grep -rn 'case \"slack\"' src/", what: b("How many switches must learn about a new channel? This number is the cost of the next one.", "כמה פעמים switch צריך להכיר ערוץ חדש? המספר הזה הוא המחיר של הערוץ הבא.") }
  ],
  mnemonic: b("S: one boss per module. O: plug in, don't rewire.", "S: בוס אחד לכל מודול. O: תוקעים תקע, לא מחווטים מחדש."),
  pitfalls: [
    b("Reading SRP as \"one method per class\". You get 40 files for one idea.", "לקרוא את SRP כ\"method אחת לכל class\". מקבלים 40 קבצים לרעיון אחד."),
    b("Opening an axis before it moves. A plugin system with one plugin is only a longer way to call a function.", "לפתוח ציר לפני שהוא זז. מערכת plugins עם plugin אחד היא רק דרך ארוכה יותר לקרוא לפונקציה."),
    b("A <code>default</code> branch that hides new cases. Throw, or let the compiler check.", "ענף <code>default</code> שמסתיר מקרים חדשים. זרוק שגיאה, או תן לקומפיילר לבדוק.")
  ],
  interview: [
    { q: b("What does \"one reason to change\" mean in practice?", "מה המשמעות המעשית של \"סיבה אחת להשתנות\"?"),
      a: b("One actor who can ask for the change. If finance and operations both depend on the same calculation, a request from one can break the other without anyone noticing. I separate the rules by owner and share only the data. The size of the class is not the point: a 300-line pricing module with one owner is fine.", "גורם אחד שיכול לבקש את השינוי. אם גם הכספים וגם התפעול תלויים באותו חישוב, בקשה של אחד יכולה לשבור את השני בלי שאף אחד ישים לב. אני מפריד את הכללים לפי בעלים ומשתף רק את הנתונים. הגודל של ה-class הוא לא העניין: מודול תמחור של 300 שורות עם בעלים אחד הוא בסדר.") },
    { q: b("Is every switch statement a violation of Open/Closed?", "האם כל switch הוא הפרה של Open/Closed?"),
      a: b("No. One switch over a closed set, such as order states, is clear, and exhaustiveness checks make it safe. It becomes a problem when the same switch repeats and new cases keep coming. Then I move the behaviour into the cases: an interface and a registry.", "לא. switch אחד על קבוצה סגורה, כמו מצבי הזמנה, הוא קריא, ובדיקת מיצוי של הקומפיילר הופכת אותו לבטוח. הוא נעשה בעיה כשאותו switch חוזר ומקרים חדשים ממשיכים להגיע. אז אני מעביר את ההתנהגות לתוך המקרים עצמם: ממשק ו-registry.") }
  ],
  quiz: [
    { q: b("Finance and operations use the same helper, and finance wants a new rounding rule. Best first step?", "הכספים והתפעול משתמשים באותה פונקציית עזר, והכספים רוצים כלל עיגול חדש. מה הצעד הראשון הטוב ביותר?"),
      options: [b("Add a boolean parameter to the helper", "להוסיף לפונקציה פרמטר בוליאני"), b("Change the helper and tell operations", "לשנות את הפונקציה ולעדכן את התפעול"), b("Give each its own rule over the same data", "לתת לכל אחד כלל משלו על אותם נתונים"), b("Refuse the change", "לסרב לשינוי")], answer: 2,
      explain: b("Two actors, two rules. A flag keeps both in one place and adds control coupling.", "שני גורמים, שני כללים. דגל משאיר את שניהם באותו מקום ומוסיף control coupling.") },
    { q: b("New operations are added every month, and the set of kinds has been fixed for years. What fits?", "פעולות חדשות נוספות כל חודש, וקבוצת הסוגים קבועה כבר שנים. מה מתאים?"),
      options: [b("A union and exhaustive switches", "union ו-switch שמכסה את כל המקרים"), b("An interface with one class per kind", "ממשק ו-class לכל סוג"), b("A deep inheritance tree", "עץ ירושה עמוק"), b("A plugin registry", "registry של plugins")], answer: 0,
      explain: b("With a union, a new operation is one new function. With an interface, it edits every class.", "עם union, פעולה חדשה היא פונקציה חדשה אחת. עם ממשק היא עורכת כל class.") },
    { q: b("What would have caught the lost Teams message at build time?", "מה היה תופס את ההודעה האבודה ל-Teams כבר ב-build?"),
      options: [b("A longer default branch", "ענף default ארוך יותר"), b("A never check instead of the silent default", "בדיקת never במקום ה-default השקט"), b("Logging in every case", "לוג בכל מקרה"), b("Changing the order of the cases", "שינוי סדר המקרים")], answer: 1,
      explain: b("The unhandled member can't be assigned to never, so the build fails.", "אי אפשר להציב ב-never ערך שלא טופל, ולכן ה-build נכשל.") }
  ],
  related: ["pr-solid", "code-coupling-cohesion", "solid-lsp-isp", "pr-design-patterns", "solid-tradeoffs"]
});
G("Single Responsibility Principle (SRP)", "solid-srp-ocp", "A module should have one reason to change: one actor that can ask for the change.", "למודול צריכה להיות סיבה אחת להשתנות: גורם אחד שיכול לבקש את השינוי.", ["SRP"]);
G("Open/Closed Principle (OCP)", "solid-srp-ocp", "Add new behaviour by adding code, without editing code that already works.", "מוסיפים התנהגות על ידי הוספת קוד, בלי לערוך קוד שכבר עובד.", ["OCP"]);
G("Expression problem", "solid-srp-ocp", "Objects make new kinds easy and new operations hard; switches do the reverse.", "עם אובייקטים קל להוסיף סוגים וקשה להוסיף פעולות, ועם switch זה הפוך.");

// ---------- 7. LSP and ISP ----------
const L7_STD = pre(`
// Look at: two promises that the type makes and the object doesn't keep
IList<string> hosts = new[] { "db-1", "db-2" };       // an array is an IList<string>...
try
{
    hosts.Add("db-3");                                // ...so Add compiles
}
catch (NotSupportedException e)
{
    Console.WriteLine($"Add: {e.GetType().Name}, IsReadOnly was {hosts.IsReadOnly}");
}

object[] things = new string[1];                      // arrays are covariant
try
{
    things[0] = 42;                                   // an int in a string[]
}
catch (ArrayTypeMismatchException e)
{
    Console.WriteLine($"write: {e.GetType().Name}");
}

// The honest way: ask only for what you need
Console.WriteLine(Describe(new[] { "db-1", "db-2" }));
Console.WriteLine(Describe(new List<string> { "db-1" }));

static string Describe(IReadOnlyList<string> h) => $"{h.Count} host(s), first is {h[0]}";`);

const L7_CACHE_BUG = pre(`
// Look at: the same call, "keep this for 60 days", is lost at once by the second cache
var now = DateTimeOffset.UnixEpoch.AddDays(20_000);

foreach (ICache cache in new ICache[] { new MemoryCache(), new MemcachedCache() })
{
    cache.Set("refresh-token", "abc", TimeSpan.FromDays(60), now);
    var value = cache.Get("refresh-token", now.AddMinutes(1));
    Console.WriteLine($"{cache.GetType().Name}: after one minute: {value ?? "(gone)"}");
}

interface ICache     // promise: until ttl passes, Get returns what Set stored (if not evicted)
{
    void Set(string key, string value, TimeSpan ttl, DateTimeOffset now);
    string? Get(string key, DateTimeOffset now);
}

class MemoryCache : ICache
{
    protected readonly Dictionary<string, (string Value, long ExpiresAt)> Items = [];
    public virtual void Set(string key, string value, TimeSpan ttl, DateTimeOffset now) =>
        Items[key] = (value, now.ToUnixTimeSeconds() + (long)ttl.TotalSeconds);
    public string? Get(string key, DateTimeOffset now) =>
        Items.TryGetValue(key, out var i) && i.ExpiresAt > now.ToUnixTimeSeconds() ? i.Value : null;
}

class MemcachedCache : MemoryCache   // memcached reads more than 30 days as a Unix timestamp: 1970
{
    public override void Set(string key, string value, TimeSpan ttl, DateTimeOffset now)
    {
        var s = (long)ttl.TotalSeconds;
        Items[key] = (value, s > 30 * 86_400 ? s : now.ToUnixTimeSeconds() + s);
    }
}`);

const L7_CONTRACT = pre(`
// Look at: one contract test runs against every implementation, and only the naive one fails
foreach (ICache cache in new ICache[] { new NaiveMemcached(), new MemcachedAdapter() })
    foreach (var days in new[] { 1, 30, 60 })
        Console.WriteLine($"{cache.GetType().Name}, {days} days: {(KeepsPromise(cache, days) ? "PASS" : "FAIL")}");

static bool KeepsPromise(ICache cache, int days)
{
    cache.Set("k", "v", TimeSpan.FromDays(days));
    return cache.Get("k") == "v";
}

interface ICache
{
    void Set(string key, string value, TimeSpan ttl);
    string? Get(string key);
}

abstract class MemcachedBase : ICache          // the server's rule: above 30 days = a timestamp
{
    protected const long Now = 1_800_000_000, Limit = 30 * 86_400;
    private readonly Dictionary<string, (string Value, long At)> _server = [];
    protected void Send(string k, string v, long exp) => _server[k] = (v, exp > Limit ? exp : Now + exp);
    public abstract void Set(string key, string value, TimeSpan ttl);
    public string? Get(string key) => _server.TryGetValue(key, out var i) && i.At > Now ? i.Value : null;
}
class NaiveMemcached : MemcachedBase
{
    public override void Set(string k, string v, TimeSpan ttl) => Send(k, v, (long)ttl.TotalSeconds);
}
class MemcachedAdapter : MemcachedBase         // translates, so callers never learn the rule
{
    public override void Set(string k, string v, TimeSpan ttl) =>
        Send(k, v, ttl.TotalSeconds > Limit ? Now + (long)ttl.TotalSeconds : (long)ttl.TotalSeconds);
}`);

const L7_ISP = pre(`
// Look at: the cleaner can list and delete, the reporter can only list, and the fake is one line
interface BucketClient {                      // the vendor's client: everything in one type
  list(prefix: string): string[];
  get(key: string): string;
  put(key: string, body: string): void;
  delete(key: string): void;
  setPolicy(json: string): void;
}

// Role interfaces: each caller names what it needs
type Lister = Pick<BucketClient, "list">;
type Deleter = Pick<BucketClient, "delete">;

function countReports(store: Lister): number { return store.list("reports/").length; }

function deleteOld(store: Lister & Deleter, before: string): string[] {
  const old = store.list("reports/").filter(k => k < \`reports/\${before}\`);
  old.forEach(k => store.delete(k));
  return old;
}

// Tests: no mock library, and no five-method stub
console.log("count:", countReports({ list: () => ["a", "b", "c"] }));

const keys = new Set(["reports/2026-10", "reports/2026-11", "reports/2026-12"]);
const fake = { list: (p: string) => [...keys].filter(k => k.startsWith(p)), delete: (k: string) => { keys.delete(k); } };
console.log("deleted:", deleteOld(fake, "2026-12").join(", "));
console.log("left:", [...keys].join(", "));`);

INFRA.lessons.push({
  id: "solid-lsp-isp", track: "codedesign", order: 7, icon: "🔄", level: 3, minutes: 16,
  title: b("L and I: Honest Substitutes, Small Interfaces", "L ו-I: תחליפים ישרים, ממשקים קטנים"),
  tldr: b("Liskov: code that works with the base type must keep working with every implementation, and that is about behaviour, not signatures. Interface Segregation: ask for only the methods you use, so there is less to promise and less to fake.",
          "Liskov: קוד שעובד עם טיפוס הבסיס חייב להמשיך לעבוד עם כל מימוש, וזה עניין של התנהגות ולא של חתימות. Interface Segregation: בקש רק את ה-methods שאתה משתמש בהן, וכך יש פחות להבטיח ופחות לזייף בטסטים."),
  intro: b(`<p>Security asks to keep people logged in for 60 days instead of 30. You change one constant, all the tests pass, and staging is fine. In production, users are thrown out right after they log in. The cache interface is the same in both places. The cache behind it is not.</p><p>This is what the Liskov principle is about, and it has little to do with the squares and rectangles that usually explain it. We'll see the standard library break the same kind of promise, write down what a fair substitute may do, find the lost logins, and catch the next case with a test. Then the letter I shows how to promise less in the first place. By the end you'll be able to swap an implementation and know what to check.</p>`,
           `<p>באבטחה מבקשים להשאיר אנשים מחוברים 60 יום במקום 30. אתה משנה קבוע אחד, כל הטסטים עוברים, וב-staging הכול בסדר. ב-production משתמשים נזרקים החוצה מיד אחרי שהתחברו. ה-interface של ה-cache זהה בשני המקומות. ה-cache שמאחוריו לא.</p><p>על זה מדבר העיקרון של Liskov, והקשר שלו לריבועים ולמלבנים שמסבירים אותו בדרך כלל די קלוש. נראה איך הספרייה הסטנדרטית שוברת הבטחה מאותו סוג, נכתוב מה מותר לתחליף הוגן, נמצא לאן נעלמו ה-logins, ונתפוס את המקרה הבא בטסט. אחר כך האות I תראה איך להבטיח פחות מלכתחילה. בסוף תוכל להחליף מימוש ולדעת מה לבדוק.</p>`),
  analogy: b("A substitute teacher has the same title and the same timetable. If the substitute gives no homework, the class doesn't mind. If the substitute refuses to teach after 11:00, the school has a problem, though the contract says \"teacher\". And ISP: the substitute needs the key to the classroom, not the full key ring of the school.",
             "למורה מחליף יש אותו תואר ואותה מערכת שעות. אם הוא לא נותן שיעורי בית, הכיתה תסתדר. אם הוא מסרב ללמד אחרי 11:00, לבית הספר יש בעיה, למרות שבחוזה כתוב \"מורה\". ו-ISP: המחליף צריך את המפתח לכיתה, לא את כל צרור המפתחות של בית הספר."),
  sections: [
    sec("Even the standard library breaks promises", "גם הספרייה הסטנדרטית שוברת הבטחות",
      `<p>Let's start with a promise that you have probably used today. In C#, an array implements <code>IList&lt;T&gt;</code>, and that interface has an <code>Add</code> method. An array can't grow, so what will <code>Add</code> do? The program compiles, and it tries that and one more thing.</p>${L7_STD}<p>Both failures come at run time, in code that the compiler approved. The first is documented (<code>IsReadOnly</code> says so, if you ask), but few callers ask. The second exists because arrays of reference types can be used as arrays of their base type, a choice Java made too.</p><p>The last two lines show the way out: a method that only reads asks for <code>IReadOnlyList&lt;T&gt;</code>, and arrays keep that promise fully.</p><p>So a type can match and still not be a fair replacement. What exactly is it allowed to change?</p>`,
      `<p>נתחיל מהבטחה שכנראה השתמשת בה היום. ב-C#, מערך מממש את <code>IList&lt;T&gt;</code>, ובממשק הזה יש method בשם <code>Add</code>. מערך לא יכול לגדול, אז מה <code>Add</code> תעשה? התוכנית עוברת קומפילציה, ומנסה את זה ועוד דבר אחד.</p>${L7_STD}<p>שני הכישלונות מגיעים בזמן ריצה, בקוד שהקומפיילר אישר. הראשון מתועד (<code>IsReadOnly</code> אומר את זה, אם שואלים), אבל מעט קוראים שואלים. השני קיים כי אפשר להשתמש במערך של reference types כאילו הוא מערך של טיפוס הבסיס, בחירה שגם Java עשתה.</p><p>שתי השורות האחרונות מראות את המוצא: method שרק קוראת מבקשת <code>IReadOnlyList&lt;T&gt;</code>, ואת ההבטחה הזו מערכים מקיימים במלואה.</p><p>אז טיפוס יכול להתאים ועדיין לא להיות תחליף הוגן. מה בדיוק מותר לו לשנות?</p>`),
    sec("The rules of a fair substitute", "הכללים של תחליף הוגן",
      `<p>Barbara Liskov's answer, in everyday words: an implementation may surprise its callers only in good ways. There are four ways to break that, and the right column shows how each one looks in ordinary code.</p><table><tr><th>Rule</th><th>Broken by</th></tr><tr><td><strong>Don't demand more</strong> (preconditions can't get stronger)</td><td>The base accepts any key. Yours throws above 250 bytes.</td></tr><tr><td><strong>Don't deliver less</strong> (postconditions can't get weaker)</td><td><code>save()</code> means "on disk". Yours returns before the write.</td></tr><tr><td><strong>Keep the invariants</strong></td><td>The base never goes below zero. Yours can.</td></tr><tr><td><strong>No new surprises</strong></td><td>New exception types, a change of a value that callers treat as fixed, blocking where the base doesn't.</td></tr></table><p>Signatures are the easy part, and the compiler does it. Everything in the right column compiles.</p><p>The usual textbook case is a Square that extends Rectangle. It is correct, and it misleads: it sounds like a question about geometry. The question is always what the <em>callers</em> were promised. With that question in hand, back to the users who can't stay logged in.</p>`,
      `<p>התשובה של Barbara Liskov, במילים פשוטות: מימוש רשאי להפתיע את הקוראים שלו רק לטובה. יש ארבע דרכים לשבור את זה, והעמודה השנייה מראה איך כל אחת נראית בקוד רגיל.</p><table><tr><th>הכלל</th><th>איך שוברים אותו</th></tr><tr><td><strong>לא לדרוש יותר</strong> (preconditions לא מתחזקים)</td><td>הבסיס מקבל כל מפתח. שלך זורק שגיאה מעל 250 בתים.</td></tr><tr><td><strong>לא לספק פחות</strong> (postconditions לא נחלשים)</td><td>המשמעות של <code>save()</code> היא "נשמר לדיסק". שלך חוזר לפני הכתיבה.</td></tr><tr><td><strong>לשמור על ה-invariants</strong></td><td>הבסיס אף פעם לא יורד מתחת לאפס. שלך יכול.</td></tr><tr><td><strong>בלי הפתעות חדשות</strong></td><td>סוגי exceptions חדשים, שינוי של ערך שהקוראים חושבים שהוא קבוע, חסימה במקום שהבסיס לא חוסם.</td></tr></table><p>החתימות הן החלק הקל, והקומפיילר מטפל בו. כל מה שבעמודה השנייה עובר קומפילציה.</p><p>הדוגמה הרגילה בספרים היא Square שיורש מ-Rectangle. היא נכונה, והיא מטעה: זה נשמע כמו שאלה בגאומטריה. השאלה היא תמיד מה הובטח <em>לקוראים</em>. עם השאלה הזו ביד, נחזור למשתמשים שלא מצליחים להישאר מחוברים.</p>`),
    sec("A real one: the 60-day cache entry", "מקרה אמיתי: רשומת cache ל-60 יום",
      `<p>Memcached has a famous rule: an expiry above 30 days is read as a Unix timestamp. A simple wrapper passes the number on. The program stores the same token for 60 days in two caches, and asks for it one minute later.</p>${L7_CACHE_BUG}<p>60 days in seconds is 5,184,000. As a timestamp that is a day in March 1970, so the entry is already expired. Nothing throws. Logins just start to fail right after somebody raised the token lifetime from 30 to 60 days, only in the environment that uses memcached.</p><p>In the terms of the table, this cache delivers less than was promised. The tests ran against the in-memory cache, which keeps the promise, so they had nothing to report. What test would have noticed?</p>`,
      `<p>ל-Memcached יש כלל מפורסם: זמן תפוגה מעל 30 יום נקרא כ-Unix timestamp. עטיפה פשוטה מעבירה את המספר הלאה. התוכנית שומרת את אותו token ל-60 יום בשני caches, ומבקשת אותו דקה אחר כך.</p>${L7_CACHE_BUG}<p>60 יום בשניות הם 5,184,000. בתור timestamp זה יום במרץ 1970, ולכן הרשומה כבר פגה. שום דבר לא זורק שגיאה. ה-logins פשוט מתחילים להיכשל מיד אחרי שמישהו העלה את חיי ה-token מ-30 ל-60 יום, ורק בסביבה שמשתמשת ב-memcached.</p><p>במונחים של הטבלה, ה-cache הזה מספק פחות ממה שהובטח. הטסטים רצו מול ה-cache שבזיכרון, שמקיים את ההבטחה, ולכן לא היה להם על מה לדווח. איזה טסט היה שם לב?</p>`),
    sec("Catch it with a contract test", "לתפוס את זה עם contract test",
      `<p>Write the promise once, as a test, and run it against <strong>every</strong> implementation, the in-memory fake included. Here one short function, <code>KeepsPromise</code>, checks two versions of the memcached wrapper with 1, 30 and 60 days.</p>${L7_CONTRACT}<p>Only one line says FAIL: the naive version, at 60 days. The adapter turns a long TTL into an absolute time, so callers never learn the rule of 30 days. And the test documents the contract better than a comment. In xUnit, pytest or JUnit, this is one parametrised test, or an abstract test class with a subclass per implementation.</p><blockquote>⚠️ The most dangerous substitute in your repo is the fake. If the in-memory repository is kinder than Postgres (no unique constraint, no timeouts), your tests pass on a contract that production doesn't have.</blockquote><p>A contract test has to cover everything that the interface promises. There is a cheap way to make that list shorter.</p>`,
      `<p>כתוב את ההבטחה פעם אחת, כטסט, והרץ אותו מול <strong>כל</strong> מימוש, כולל ה-fake שבזיכרון. כאן פונקציה קצרה אחת, <code>KeepsPromise</code>, בודקת שתי גרסאות של העטיפה ל-memcached, עם יום אחד, עם 30 ועם 60.</p>${L7_CONTRACT}<p>רק בשורה אחת כתוב FAIL: הגרסה הנאיבית, ב-60 יום. ה-adapter הופך TTL ארוך לזמן מוחלט, ולכן הקוראים לא צריכים להכיר את כלל ה-30 יום. והטסט מתעד את החוזה טוב יותר מהערה. ב-xUnit, ב-pytest או ב-JUnit זה טסט פרמטרי אחד, או abstract class של טסטים עם יורשת לכל מימוש.</p><blockquote>⚠️ התחליף המסוכן ביותר בריפו שלך הוא ה-fake. אם ה-repository שבזיכרון נחמד יותר מ-Postgres (בלי unique constraint, בלי timeouts), הטסטים שלך עוברים על חוזה שלא קיים ב-production.</blockquote><p>contract test צריך לכסות את כל מה שה-interface מבטיח. יש דרך זולה לקצר את הרשימה הזו.</p>`),
    sec("Interface Segregation: ask for less", "Interface Segregation: לבקש פחות",
      `<p>A vendor client can do everything. Your function needs one or two things. Say so in its signature. In the sample, compare the size of <code>BucketClient</code> with the size of the fakes at the bottom.</p>${L7_ISP}<p>Three gains: the signature tells you that <code>countReports</code> can't delete, the fake is one line, and a change in <code>setPolicy</code> doesn't concern you. <code>Pick</code> builds the role from the full type. In Go you would write a two-method interface next to the function, and in C# a small <code>IReportLister</code>.</p><p>LSP and ISP help each other: a type that throws <code>NotSupportedException</code> is usually a sign that the interface asks for too much. Split it, and the lie disappears.</p><p>So the 60-day login failed in the space between a signature and a promise. When you add an implementation, ask what it demands and what it delivers, and let one test suite ask the same of every implementation, fakes included. When you write a function, take the smallest role that does the job. Who should own those small interfaces is the subject of the last letter, <a href="#/lesson/solid-dip-di">dependency inversion</a>, and there is more on caches themselves in <a href="#/lesson/arch-caching">caching patterns</a>.</p>`,
      `<p>ה-client של ספק יודע לעשות הכול. הפונקציה שלך צריכה דבר אחד או שניים. אמור את זה בחתימה. השווה בדוגמה בין הגודל של <code>BucketClient</code> לגודל של ה-fakes שבסוף.</p>${L7_ISP}<p>שלושה רווחים: החתימה מגלה ש-<code>countReports</code> לא יכולה למחוק, ה-fake הוא שורה אחת, ושינוי ב-<code>setPolicy</code> לא נוגע לך. <code>Pick</code> בונה את התפקיד מתוך הטיפוס המלא. ב-Go היית כותב ממשק של שתי methods ליד הפונקציה, וב-C# ממשק קטן בשם <code>IReportLister</code>.</p><p>LSP ו-ISP עוזרים זה לזה: טיפוס שזורק <code>NotSupportedException</code> הוא בדרך כלל סימן שהממשק מבקש יותר מדי. פצל אותו, והשקר נעלם.</p><p>אז ה-login של 60 יום נכשל ברווח שבין חתימה להבטחה. כשאתה מוסיף מימוש, שאל מה הוא דורש ומה הוא מספק, ותן לחבילת טסטים אחת לשאול את זה על כל המימושים, כולל ה-fakes. כשאתה כותב פונקציה, קח את התפקיד הקטן ביותר שמספיק לה. מי צריך להיות הבעלים של הממשקים הקטנים האלה? על זה מדברת האות האחרונה, בשיעור על <a href="#/lesson/solid-dip-di">dependency inversion</a>. ועל caches עצמם יש עוד בשיעור על <a href="#/lesson/arch-caching">תבניות caching</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE 'NotSupportedException|NotImplementedE|UnsupportedOperationException' src/", what: b("Implementations that admit they don't keep the contract.", "מימושים שמודים שהם לא מקיימים את החוזה.") },
    { cmd: "printf 'set k 0 5184000 1\\r\\nv\\r\\nget k\\r\\nquit\\r\\n' | nc localhost 11211", what: b("The 60-day bug on a local memcached: STORED, and then only END.", "הבאג של 60 יום על memcached מקומי: קודם STORED, ואז רק END.") },
    { cmd: "date -u -d @5184000", what: b("Where 60 days lands when it is read as a timestamp (GNU date).", "לאן מגיעים 60 יום כשקוראים אותם כ-timestamp (GNU date).") }
  ],
  mnemonic: b("L: demand no more, deliver no less. I: take the key you need, not the key ring.", "L: לא לדרוש יותר, לא לספק פחות. I: קח את המפתח שאתה צריך, לא את הצרור."),
  pitfalls: [
    b("Checking the concrete type in the caller (<code>if (cache is MemcachedCache)</code>). The substitute has already failed.", "לבדוק את הטיפוס הקונקרטי אצל הקורא (<code>if (cache is MemcachedCache)</code>). התחליף כבר נכשל."),
    b("Implementing a method with an empty body \"because we don't need it\". Callers think it worked.", "לממש method עם גוף ריק \"כי לא צריך\". הקוראים חושבים שזה עבד."),
    b("Splitting to one interface per method by default. Group by role: what does one caller use together?", "לפצל כברירת מחדל לממשק לכל method. קבץ לפי תפקיד: במה קורא אחד משתמש יחד?")
  ],
  interview: [
    { q: b("Give an example of an LSP violation that isn't Square and Rectangle.", "תן דוגמה להפרה של LSP שאינה Square ו-Rectangle."),
      a: b("A cache interface that promises to keep a value for the TTL. A naive memcached implementation passes 60 days as seconds, memcached treats anything above 30 days as a Unix timestamp, and the value is gone at once. The signature is right and the behaviour is not. The fix is an adapter that converts to an absolute time, plus one contract test for all implementations.", "ממשק cache שמבטיח לשמור ערך למשך ה-TTL. מימוש memcached נאיבי מעביר 60 יום בשניות, memcached מפרש כל דבר מעל 30 יום כ-Unix timestamp, והערך נעלם מיד. החתימה נכונה וההתנהגות לא. התיקון הוא adapter שממיר לזמן מוחלט, ועוד contract test אחד לכל המימושים.") },
    { q: b("How does Interface Segregation help testing and security?", "איך Interface Segregation עוזר לטסטים ולאבטחה?"),
      a: b("A test only fakes what the function can call, so fakes are tiny and hard to get wrong. For security it is least privilege in the type system: a report job that receives a reader can't delete. It isn't a security boundary by itself, so the IAM role should be narrow too.", "הטסט מזייף רק את מה שהפונקציה יכולה לקרוא לו, ולכן ה-fakes קטנים וקשה לטעות בהם. מבחינת אבטחה זה least privilege במערכת הטיפוסים: משימת דוחות שמקבלת reader לא יכולה למחוק. זה לא גבול אבטחה בפני עצמו, ולכן גם ה-IAM role צריך להיות צר.") }
  ],
  quiz: [
    { q: b("A base <code>upload()</code> accepts any size. A subclass throws above 5 MB. Which rule is broken?", "ב-class הבסיס, <code>upload()</code> מקבל כל גודל. class יורשת זורקת שגיאה מעל 5 MB. איזה כלל נשבר?"),
      options: [b("The postcondition got weaker", "ה-postcondition נחלש"), b("The precondition got stronger", "ה-precondition התחזק"), b("The interface is too small", "הממשק קטן מדי"), b("None, exceptions are always allowed", "שום כלל, מותר תמיד לזרוק")], answer: 1,
      explain: b("The substitute demands more from its callers than the base did.", "התחליף דורש מהקוראים יותר ממה שהבסיס דרש.") },
    { q: b("What is the best place to verify that a fake repository behaves like the real one?", "מה המקום הטוב ביותר לוודא ש-repository מזויף מתנהג כמו האמיתי?"),
      options: [b("A comment on the interface", "הערה על הממשק"), b("The compiler", "הקומפיילר"), b("A code review checklist", "צ'קליסט ל-code review"), b("One test suite that runs on both", "חבילת טסטים אחת שרצה על שניהם")], answer: 3,
      explain: b("A shared contract test runs the same promises against each implementation.", "contract test משותף מריץ את אותן הבטחות מול כל מימוש.") },
    { q: b("A <code>ReadOnlyArchive</code> implements <code>Storage</code> and throws in <code>put()</code>. What is the best fix?", "<code>ReadOnlyArchive</code> מממש את <code>Storage</code> וזורק ב-<code>put()</code>. מה התיקון הטוב ביותר?"),
      options: [b("Split Storage into reader and writer roles", "לפצל את Storage לתפקידי reader ו-writer"), b("Return false instead of throwing", "להחזיר false במקום לזרוק"), b("Document the exception", "לתעד את ה-exception"), b("Make put() do nothing", "ש-put() לא יעשה כלום")], answer: 0,
      explain: b("Then nobody can pass the archive where a writer is needed. A silent put() is worse than a loud one.", "ואז אף אחד לא יכול להעביר את הארכיון במקום שצריך writer. put() שקט גרוע יותר מ-put() רועש.") }
  ],
  related: ["pr-solid", "oop-interfaces-contracts", "solid-dip-di", "pr-unit-testing-craft", "arch-caching"]
});
G("Liskov Substitution Principle (LSP)", "solid-lsp-isp", "Code that works with the base type must keep working with every subtype: demand no more, deliver no less.", "קוד שעובד עם טיפוס הבסיס חייב לעבוד עם כל תת-טיפוס: לא לדרוש יותר ולא לספק פחות.", ["LSP"]);
G("Interface Segregation Principle (ISP)", "solid-lsp-isp", "Callers should depend only on the methods they use.", "קוראים צריכים להיות תלויים רק ב-methods שהם משתמשים בהן.", ["ISP"]);
G("Role interface", "solid-lsp-isp", "A small interface named after what one caller needs, such as a reader or a deleter.", "ממשק קטן שנקרא לפי מה שקורא אחד צריך, למשל reader או deleter.");

// ---------- 8. DIP and DI ----------
const L8_BUG = pre(`
// Look at: we cannot test the refund rule, because the class builds its own payment client and clock
class LivePaymentClient {
  refund(orderId: string): string {
    throw new Error(\`POST https://api.pay.example/refunds \${orderId}: no network in unit tests\`);
  }
}

class RefundService {
  private readonly client = new LivePaymentClient();      // the rule depends on the detail
  refund(orderId: string, paidAt: Date): string {
    const days = (Date.now() - paidAt.getTime()) / 86_400_000;   // a hidden dependency: the clock
    if (days > 14) return "too late";
    return this.client.refund(orderId);
  }
}

const service = new RefundService();
const cases: [string, Date][] = [["old order", new Date("2020-01-01")], ["fresh order", new Date()]];
for (const [name, paidAt] of cases) {
  try { console.log(\`\${name}: \${service.refund("ord_42", paidAt)}\`); }
  catch (e) { console.log(\`\${name}: \${(e as Error).message}\`); }
}
console.log("exactly 14 days: only by faking the global clock");`);

const L8_FIX = pre(`
// Look at: the same rule, tested at the exact boundary with no network and no real clock
interface Refunds { refund(orderId: string): string; }    // owned by the business code
interface Clock { now(): number; }

class RefundService {                                      // knows only the two interfaces
  private readonly refunds: Refunds;
  private readonly clock: Clock;
  constructor(refunds: Refunds, clock: Clock) { this.refunds = refunds; this.clock = clock; }
  refund(orderId: string, paidAt: number): string {
    return this.clock.now() - paidAt > 14 * 86_400_000 ? "too late" : this.refunds.refund(orderId);
  }
}

class VendorRefunds implements Refunds {                   // the detail points at the interface
  private readonly baseUrl: string;
  constructor(baseUrl: string) { this.baseUrl = baseUrl; }
  refund(orderId: string): string { return \`POST \${this.baseUrl}/refunds \${orderId}\`; }
}

// Composition root: the one place that says "new" and picks the real parts
const live = new RefundService(new VendorRefunds("https://api.pay.example"), { now: () => Date.now() });
console.log("live:", live.refund("ord_42", Date.now()));

// A test: fixed clock, recording fake
const sent: string[] = [];
const test = new RefundService({ refund: id => { sent.push(id); return "ok"; } }, { now: () => 14 * 86_400_000 });
console.log("exactly 14 days:", test.refund("ord_1", 0));
console.log("1 ms over:      ", test.refund("ord_2", -1));
console.log("sent:", sent.join(", "));`);

const L8_CAPTIVE_BUG = pre(`
// Look at: the second request belongs to globex, and the audit log writes acme
var c = new Container();
c.Add("tenant", Life.Scoped, s => new TenantContext());
c.Add("audit", Life.Singleton, s => new AuditLog((TenantContext)s.Get("tenant")));   // the bug

foreach (var tenant in new[] { "acme", "globex" })
{
    var request = new Scope(c);                                // one scope per HTTP request
    ((TenantContext)request.Get("tenant")).Name = tenant;
    Console.WriteLine($"request of {tenant}: {((AuditLog)request.Get("audit")).Write("login")}");
}

enum Life { Singleton, Scoped, Transient }
class TenantContext { public string Name = "?"; }
class AuditLog(TenantContext tenant) { public string Write(string e) => $"tenant={tenant.Name} event={e}"; }

class Container                                                // a DI container in a few lines
{
    public readonly Dictionary<string, (Life Life, Func<Scope, object> Make)> Rules = [];
    public readonly Dictionary<string, object> Singletons = [];
    public void Add(string name, Life life, Func<Scope, object> make) => Rules[name] = (life, make);
}
class Scope(Container c)
{
    private readonly Dictionary<string, object> _mine = [];
    public object Get(string name)
    {
        var (life, make) = c.Rules[name];
        if (life == Life.Transient) return make(this);          // new every time
        var cache = life == Life.Singleton ? c.Singletons : _mine;
        return cache.TryGetValue(name, out var o) ? o : cache[name] = make(this);
    }
}`);

const L8_CAPTIVE_FIX = pre(`
// Look at: the bad registration is refused at once, and the fixed one logs the right tenant
var bad = new Container();
bad.Add("tenant", Life.Scoped, s => new TenantContext());
bad.Add("audit", Life.Singleton, s => new AuditLog((TenantContext)s("tenant")));
try { bad.Open()("audit"); }
catch (InvalidOperationException e) { Console.WriteLine($"validation: {e.Message}"); }

var good = new Container();
good.Add("tenant", Life.Scoped, s => new TenantContext());
good.Add("audit", Life.Scoped, s => new AuditLog((TenantContext)s("tenant")));   // same lifetime
foreach (var tenant in new[] { "acme", "globex" })
{
    var get = good.Open();
    ((TenantContext)get("tenant")).Name = tenant;
    Console.WriteLine($"request of {tenant}: {((AuditLog)get("audit")).Write("login")}");
}
enum Life { Singleton, Scoped }
class TenantContext { public string Name = "?"; }
class AuditLog(TenantContext t) { public string Write(string e) => $"tenant={t.Name} event={e}"; }

class Container
{
    private readonly Dictionary<string, (Life Life, Func<Func<string, object>, object> Make)> _rules = [];
    private readonly Dictionary<string, object> _singletons = [];
    public void Add(string n, Life l, Func<Func<string, object>, object> make) => _rules[n] = (l, make);
    public Func<string, object> Open() { var mine = new Dictionary<string, object>(); return n => Get(n, mine, null); }
    private object Get(string n, Dictionary<string, object> mine, string? parent)
    {
        var (life, make) = _rules[n];
        if (parent != null && life == Life.Scoped)             // a singleton asked for something shorter
            throw new InvalidOperationException($"singleton '{parent}' cannot consume scoped '{n}'");
        var cache = life == Life.Singleton ? _singletons : mine;
        return cache.TryGetValue(n, out var o) ? o : cache[n] = make(x => Get(x, mine, life == Life.Singleton ? n : parent));
    }
}`);

const L8_LOCATOR = pre(`
# Look at: the locator version starts fine and fails on the first refund; the other can't start
registry: dict[str, object] = {}                 # a global bag of services

class RefundsWithLocator:
    def refund(self, order_id: str) -> str:      # the signature says nothing about "mailer"
        mailer = registry["mailer"]
        return f"refunded {order_id}, told the customer by {mailer}"

class RefundsWithInjection:
    def __init__(self, mailer: str):             # the need is visible to people and to tools
        self.mailer = mailer
    def refund(self, order_id: str) -> str:
        return f"refunded {order_id}, told the customer by {self.mailer}"

service = RefundsWithLocator()
print("locator: service started, readiness probe is green")
try:
    service.refund("ord_42")
except KeyError as e:
    print(f"locator: first refund failed, missing {e}")

try:
    RefundsWithInjection()                       # a type checker marks this line too
except TypeError as e:
    print(f"injection: refused to start: {e}")
print("injection:", RefundsWithInjection("smtp").refund("ord_42"))`);

INFRA.lessons.push({
  id: "solid-dip-di", track: "codedesign", order: 8, icon: "🔌", level: 3, minutes: 18,
  title: b("D: Dependency Inversion, Injection and Containers", "D: Dependency Inversion, Injection ו-Containers"),
  tldr: b("Inversion is a direction: business rules own the interface, and the database or vendor code points at it. Injection is a technique: pass the parts in. A container is a tool that does the passing. You can have the first two with no container at all.",
          "Inversion הוא כיוון: הלוגיקה העסקית היא הבעלים של הממשק, והקוד של ה-database או של הספק מצביע אליו. Injection היא טכניקה: מעבירים את החלקים פנימה. container הוא כלי שעושה את ההעברה. אפשר לקבל את שני הראשונים בלי container בכלל."),
  intro: b(`<p>You want to write one test: a customer who paid exactly 14 days ago can still get a refund. It should take five minutes. An hour later you are reading about how to fake the system clock, and the test still tries to call the payment vendor over the network.</p><p>The rule is one line. What stops you is everything the class builds for itself. Three words come up around this problem, inversion, injection and container, and people often use them as if they were one thing. We'll take them one at a time, starting from this test, and then look at the bug that containers are famous for: one customer's data under another customer's name. By the end you'll be able to write the test in a few lines, and to say what a DI framework does for you and what it doesn't.</p>`,
           `<p>אתה רוצה לכתוב טסט אחד: לקוח ששילם לפני 14 יום בדיוק עדיין יכול לקבל זיכוי. זה אמור לקחת חמש דקות. אחרי שעה אתה קורא איך מזייפים את שעון המערכת, והטסט עדיין מנסה לפנות לספק התשלומים ברשת.</p><p>הכלל הוא שורה אחת. מה שעוצר אותך הוא כל מה שה-class בונה לעצמה. סביב הבעיה הזו עולות שלוש מילים, inversion ו-injection ו-container, והרבה פעמים משתמשים בהן כאילו הן אותו דבר. ניקח אותן אחת אחת, נתחיל מהטסט הזה, ואז נסתכל על הבאג ש-containers מפורסמים בו: נתונים של לקוח אחד תחת השם של לקוח אחר. בסוף תוכל לכתוב את הטסט בכמה שורות, ולומר מה DI framework עושה בשבילך ומה לא.</p>`),
  analogy: b("A lamp doesn't know the power station. It has a plug, and the standard of the plug was set with the lamp in mind, not the generator (inversion). Someone puts the plug in the socket (injection). In a hotel, the staff did it before you came in (container).",
             "מנורה לא מכירה את תחנת הכוח. יש לה תקע, והתקן של התקע נקבע לפי הצורך של המנורה ולא לפי הגנרטור (inversion). מישהו מכניס את התקע לשקע (injection). במלון, הצוות עשה את זה לפני שנכנסת (container)."),
  sections: [
    sec("The pain: a rule that can't be tested", "הכאב: כלל שאי אפשר לבדוק",
      `<p>No refunds after 14 days: that is the whole rule. But the class builds its own client and reads the real clock. The program tries an old order and a fresh one, and its last line admits what it can't try.</p>${L8_BUG}<p>The <strong>high-level</strong> thing (the refund rule) depends on two <strong>low-level</strong> things (HTTP and the system clock). You can't check day 14 exactly, and a test of a fresh order hits the network. The dependencies are also hidden: <code>new RefundService()</code> looks as if it needs nothing.</p><p>The rule is stuck to its details. We need to turn the dependency around.</p>`,
      `<p>אין זיכוי אחרי 14 יום: זה כל הכלל. אבל ה-class בונה לעצמה את ה-client וקוראת את השעון האמיתי. התוכנית מנסה הזמנה ישנה והזמנה חדשה, והשורה האחרונה שלה מודה במה שאי אפשר לנסות.</p>${L8_BUG}<p>הדבר <strong>ברמה הגבוהה</strong> (כלל הזיכוי) תלוי בשני דברים <strong>ברמה הנמוכה</strong> (HTTP ושעון המערכת). אי אפשר לבדוק בדיוק את יום 14, וטסט של הזמנה חדשה פונה לרשת. התלויות גם מוסתרות: <code>new RefundService()</code> נראה כאילו הוא לא צריך כלום.</p><p>הכלל דבוק לפרטים שלו. צריך להפוך את כיוון התלות.</p>`),
    sec("Invert, then inject", "להפוך כיוון, ואז להזריק",
      `<p>The rule says what it needs in its own words (<code>Refunds</code>, <code>Clock</code>), and somebody passes it in. The program has three parts: the rule, the vendor code, and at the bottom the real wiring next to a test.</p>${L8_FIX}<p>There is the test we wanted: at exactly 14 days the answer is "ok", and one millisecond later it's "too late". Before, the arrow went from the rule to the vendor. Now <code>VendorRefunds</code> points at an interface that belongs to the rule. That is the <strong>inversion</strong>. Passing the object through the constructor is the <strong>injection</strong>.</p><p>The place that creates everything is the <strong>composition root</strong>: usually <code>main()</code>, one per process. It is the only code that knows all the concrete classes, and it is allowed to be long and boring.</p><blockquote>⚠️ An interface that copies the vendor (<code>IStripeClient</code> with 40 Stripe methods) injects without inverting. You can fake it, but switching the vendor still changes your rules.</blockquote><p>We have inversion and injection, and no framework so far. When does the third word come in?</p>`,
      `<p>הכלל אומר במילים שלו מה הוא צריך (<code>Refunds</code>, <code>Clock</code>), ומישהו מעביר לו את זה. בתוכנית יש שלושה חלקים: הכלל, הקוד של הספק, ובסוף החיבור האמיתי ולידו טסט.</p>${L8_FIX}<p>הנה הטסט שרצינו: ב-14 יום בדיוק התשובה היא <code>ok</code>, ומילישנייה אחר כך היא <code>too late</code>. קודם החץ יצא מהכלל אל הספק. עכשיו <code>VendorRefunds</code> מצביע אל ממשק ששייך לכלל. זה ה-<strong>inversion</strong>. להעביר את האובייקט דרך ה-constructor זה ה-<strong>injection</strong>.</p><p>המקום שיוצר את הכול נקרא <strong>composition root</strong>: בדרך כלל <code>main()</code>, אחד לכל process. זה הקוד היחיד שמכיר את כל המחלקות הקונקרטיות, ומותר לו להיות ארוך ומשעמם.</p><blockquote>⚠️ ממשק שמעתיק את הספק (<code>IStripeClient</code> עם 40 methods של Stripe) הוא injection בלי inversion. אפשר לזייף אותו בטסט, אבל החלפת ספק עדיין תשנה את הכללים שלך.</blockquote><p>יש לנו inversion ויש לנו injection, ועדיין בלי שום framework. מתי נכנסת המילה השלישית?</p>`),
    sec("Containers and lifetimes", "Containers ו-lifetimes",
      `<p>With 200 classes, writing the root by hand gets tiring. An <strong>IoC container</strong> (ASP.NET Core, Spring, NestJS) reads the constructors and builds the graph. You give it one more thing: how long each object lives, its <strong>lifetime</strong>.</p><table><tr><th>Lifetime</th><th>One object per...</th><th>Good for</th></tr><tr><td>Singleton</td><td>process</td><td>connection pools, caches, config. Must be thread-safe</td></tr><tr><td>Scoped</td><td>request</td><td>DbContext, current user or tenant</td></tr><tr><td>Transient</td><td>each time it is asked for</td><td>small stateless helpers</td></tr></table><p>Most container bugs are lifetime bugs. The classic one is below, with a toy container so that you can see the mechanism. Two requests arrive, one from acme and one from globex. Watch what the second one writes to the audit log:</p>${L8_CAPTIVE_BUG}<p>The audit log is a singleton, and it was built during the first request with the tenant of that request. From then on, every event is written as <strong>acme</strong>. This is a <strong>captive dependency</strong>: a long-lived object holds a short-lived one and keeps it alive. In a multi-tenant system it is a data leak.</p><p>No line in this program looks wrong, so code review won't save you. Can the container notice it for us?</p>`,
      `<p>עם 200 מחלקות, לכתוב את ה-root ביד נעשה מעייף. <strong>IoC container</strong> (ב-ASP.NET Core, ב-Spring, ב-NestJS) קורא את ה-constructors ובונה את הגרף. אתה נותן לו עוד דבר אחד: כמה זמן כל אובייקט חי, ה-<strong>lifetime</strong> שלו.</p><table><tr><th>Lifetime</th><th>אובייקט אחד לכל...</th><th>מתאים ל</th></tr><tr><td>Singleton</td><td>process</td><td>connection pools, caches, config. חייב להיות thread-safe</td></tr><tr><td>Scoped</td><td>בקשה</td><td>DbContext, המשתמש או ה-tenant הנוכחי</td></tr><tr><td>Transient</td><td>פעם שמבקשים אותו</td><td>עזרים קטנים בלי state</td></tr></table><p>רוב הבאגים של containers הם באגים של lifetime. הנה הקלאסי, עם container צעצוע כדי שתראה את המנגנון. מגיעות שתי בקשות, אחת מ-acme ואחת מ-globex. שים לב מה השנייה כותבת ל-audit log:</p>${L8_CAPTIVE_BUG}<p>ה-audit log הוא singleton, והוא נבנה בבקשה הראשונה עם ה-tenant של אותה בקשה. מכאן והלאה כל אירוע נכתב בתור <strong>acme</strong>. זו <strong>captive dependency</strong>: אובייקט שחי הרבה מחזיק אובייקט שאמור לחיות מעט ומשאיר אותו בחיים. במערכת multi-tenant זו דליפת מידע.</p><p>אף שורה בתוכנית הזו לא נראית שגויה, ולכן code review לא יציל אותך. האם ה-container יכול לשים לב במקומנו?</p>`),
    sec("Fix the lifetime, and let the container check", "לתקן את ה-lifetime, ולתת ל-container לבדוק",
      `<p>It can, because the rule is simple: an object may hold only things that live <strong>at least as long</strong> as itself. The toy container below checks it while it builds the graph. First it gets the bad registration, and then the fixed one.</p>${L8_CAPTIVE_FIX}<p>The real .NET container has the same check, called scope validation. The host turns it on by default only in the <strong>Development</strong> environment. Turn it on in your integration tests too, so that CI fails and not a customer:</p><pre>builder.Host.UseDefaultServiceProvider(o =&gt; { o.ValidateScopes = true; o.ValidateOnBuild = true; });</pre><p>When it fails on a real case, you have three ways out. Make the outer object scoped too. Or inject <code>IServiceScopeFactory</code> into the singleton and open a scope per operation, which is normal for background workers. Or pass the tenant as a method parameter, which is often the clearest.</p><p>All of this works because the constructor tells the truth about what a class needs. There is a popular shortcut that gives that up.</p>`,
      `<p>כן, כי הכלל פשוט: אובייקט יכול להחזיק רק דברים שחיים <strong>לפחות כמוהו</strong>. ה-container הבא בודק את זה בזמן שהוא בונה את הגרף. קודם הוא מקבל את הרישום השגוי, ואחר כך את המתוקן.</p>${L8_CAPTIVE_FIX}<p>ב-container האמיתי של .NET יש אותה בדיקה, והיא נקראת scope validation. ה-host מפעיל אותה כברירת מחדל רק בסביבת <strong>Development</strong>. הפעל אותה גם ב-integration tests, כדי שה-CI ייכשל ולא הלקוח:</p><pre>builder.Host.UseDefaultServiceProvider(o =&gt; { o.ValidateScopes = true; o.ValidateOnBuild = true; });</pre><p>כשהבדיקה נכשלת על מקרה אמיתי, יש שלוש דרכים החוצה. אפשר להפוך גם את האובייקט החיצוני ל-scoped. אפשר להזריק <code>IServiceScopeFactory</code> ל-singleton ולפתוח scope לכל פעולה, וזה מקובל ב-background workers. ואפשר להעביר את ה-tenant כפרמטר ל-method, וזה הרבה פעמים הכי ברור.</p><p>כל זה עובד כי ה-constructor אומר את האמת על מה שה-class צריכה. יש קיצור דרך פופולרי שמוותר על זה.</p>`),
    sec("Service locator: injection's evil twin", "Service locator: התאום הרע של injection",
      `<p>A service locator is a global object that you ask for parts from the inside. It looks similar, and it loses the main advantage. The program forgets to provide the mailer in both styles. Compare when you find out.</p>${L8_LOCATOR}<p>The locator version passes its readiness probe and fails on the first customer. The injected version can't even be created without its mailer. The same applies to calling <code>IServiceProvider.GetService</code> inside business code, or <code>container.get(...)</code> everywhere: the need is hidden again.</p><p>Do you need a container? For a service with 15 classes, a hand-written root is about 20 clear lines that the compiler checks. Go services usually work this way.</p><p>So the test that took an hour now takes three lines: a fake, a fixed clock and the rule. Remember the three words by their questions. Inversion asks who owns the interface, injection asks who passes the part in, and a container only saves you typing, in exchange for lifetimes that you have to get right. For what "one per process" really means, continue to <a href="#/lesson/pr-singletons">kinds of singletons</a>. To see inversion at the size of a whole application, read the <a href="#/lesson/pr-architecture-styles">architecture styles catalog</a>.</p>`,
      `<p>service locator הוא אובייקט גלובלי שמבקשים ממנו חלקים מבפנים. הוא נראה דומה, ומאבד את היתרון העיקרי. התוכנית שוכחת לספק את ה-mailer בשני הסגנונות. השווה מתי מגלים את זה.</p>${L8_LOCATOR}<p>הגרסה עם ה-locator עוברת את ה-readiness probe ונכשלת על הלקוח הראשון. את הגרסה עם ה-injection אי אפשר אפילו ליצור בלי ה-mailer. אותו דבר נכון לקריאה ל-<code>IServiceProvider.GetService</code> בתוך קוד עסקי, או ל-<code>container.get(...)</code> בכל מקום: הצורך שוב מוסתר.</p><p>האם אתה צריך container? בשירות עם 15 מחלקות, root שכתוב ביד הוא בערך 20 שורות ברורות שהקומפיילר בודק. שירותי Go עובדים בדרך כלל ככה.</p><p>אז הטסט שלקח שעה הוא עכשיו שלוש שורות: fake, שעון קבוע והכלל. זכור את שלוש המילים לפי השאלות שלהן. Inversion שואל מי הבעלים של הממשק, injection שואל מי מעביר את החלק פנימה, ו-container רק חוסך לך הקלדה, בתמורה ל-lifetimes שאתה חייב להגדיר נכון. על המשמעות האמיתית של "אחד לכל process" המשך לשיעור על <a href="#/lesson/pr-singletons">סוגי singletons</a>. כדי לראות inversion בגודל של אפליקציה שלמה, קרא את <a href="#/lesson/pr-architecture-styles">קטלוג סגנונות הארכיטקטורה</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE 'new \\w*(Client|Repository|Service)\\(' src/ | grep -viE 'main|test|startup|program'", what: b("Details created outside the composition root.", "פרטים שנוצרים מחוץ ל-composition root.") },
    { cmd: "grep -rnE 'Date\\.now\\(\\)|new Date\\(\\)|DateTime\\.(Utc)?Now' src/", what: b("Hidden clocks. In .NET 8+ inject <code>TimeProvider</code>.", "שעונים מוסתרים. ב-.NET 8 ומעלה מזריקים <code>TimeProvider</code>.") },
    { cmd: "ASPNETCORE_ENVIRONMENT=Development dotnet run", what: b("Start the service once with scope validation on. A captive dependency fails here.", "הרצה אחת של השירות עם scope validation פעיל. captive dependency נכשלת כאן.") }
  ],
  mnemonic: b("Inversion: who owns the interface. Injection: who passes the part. Container: who does the typing.", "Inversion: מי הבעלים של הממשק. Injection: מי מעביר את החלק. Container: מי מקליד במקומך."),
  pitfalls: [
    b("A singleton that takes a scoped service in its constructor.", "singleton שמקבל שירות scoped ב-constructor."),
    b("A constructor with 12 dependencies. Injection didn't cause it, it made it visible: the class has too many jobs.", "constructor עם 12 תלויות. ה-injection לא גרם לזה, הוא רק חשף את זה: ל-class יש יותר מדי תפקידים."),
    b("Injecting everything, pure functions included. Things without side effects can simply be called.", "להזריק הכול, כולל פונקציות טהורות. לדברים בלי תופעות לוואי פשוט קוראים."),
    b("Registering a non-thread-safe object as a singleton because \"it is faster\".", "לרשום אובייקט שאינו thread-safe כ-singleton כי \"זה מהיר יותר\".")
  ],
  interview: [
    { q: b("What is the difference between dependency inversion and dependency injection?", "מה ההבדל בין dependency inversion ל-dependency injection?"),
      a: b("Inversion is a design principle about direction: the policy defines the interface and the detail implements it. Injection is a mechanism: the dependency arrives from outside, usually in the constructor. You can inject a concrete class with no inversion, and you can invert without a framework. A container only automates the second.", "Inversion הוא עיקרון עיצוב שעוסק בכיוון: הלוגיקה מגדירה את הממשק, והפרט מממש אותו. Injection הוא מנגנון: התלות מגיעה מבחוץ, בדרך כלל ב-constructor. אפשר להזריק class קונקרטית בלי inversion, ואפשר לעשות inversion בלי framework. container רק הופך את השני לאוטומטי.") },
    { q: b("Users sometimes see data of another tenant, only under load. How can DI cause that?", "משתמשים רואים לפעמים נתונים של tenant אחר, רק תחת עומס. איך DI יכול לגרום לזה?"),
      a: b("A captive dependency or shared state in a singleton: something with the current tenant is held by an object that serves many requests. I'd list the singletons, check their constructors and mutable fields, and run the app with scope validation. The fix is the right lifetime, or passing the tenant explicitly. I'd add a test that runs two tenants in parallel.", "captive dependency או state משותף ב-singleton: משהו שמכיל את ה-tenant הנוכחי מוחזק על ידי אובייקט שמשרת הרבה בקשות. הייתי עובר על ה-singletons, בודק את ה-constructors ואת השדות שמשתנים, ומריץ את האפליקציה עם scope validation. התיקון הוא lifetime נכון, או העברה מפורשת של ה-tenant. הייתי מוסיף טסט שמריץ שני tenants במקביל.") }
  ],
  quiz: [
    { q: b("Which pair is a captive dependency?", "איזה זוג הוא captive dependency?"),
      options: [b("Scoped holds singleton", "Scoped מחזיק singleton"), b("Transient holds scoped", "Transient מחזיק scoped"), b("Singleton holds scoped", "Singleton מחזיק scoped"), b("Scoped holds scoped", "Scoped מחזיק scoped")], answer: 2,
      explain: b("The singleton outlives the request and keeps the first request's object.", "ה-singleton חי יותר מהבקשה ושומר את האובייקט של הבקשה הראשונה.") },
    { q: b("Where should the interface <code>Refunds</code> live so that the dependency is inverted?", "איפה הממשק <code>Refunds</code> צריך לגור כדי שהתלות תהיה הפוכה?"),
      options: [b("With the refund rules that use it", "עם כללי הזיכוי שמשתמשים בו"), b("In the vendor's SDK package", "בחבילת ה-SDK של הספק"), b("In a global interfaces folder", "בתיקיית interfaces גלובלית"), b("Inside the container configuration", "בתוך ההגדרות של ה-container")], answer: 0,
      explain: b("The user of the interface owns it, and the vendor adapter points at it.", "מי שמשתמש בממשק הוא הבעלים שלו, וה-adapter של הספק מצביע אליו.") },
    { q: b("Why is a service locator worse than constructor injection?", "למה service locator גרוע יותר מ-constructor injection?"),
      options: [b("It is slower", "הוא איטי יותר"), b("It hides the dependency until it is used", "הוא מסתיר את התלות עד שמשתמשים בה"), b("It can't return singletons", "הוא לא יכול להחזיר singletons"), b("It works only in Python", "הוא עובד רק ב-Python")], answer: 1,
      explain: b("A missing part shows up on the first call instead of at startup or compile time.", "חלק חסר מתגלה בקריאה הראשונה, ולא בעלייה או בקומפילציה.") },
    { q: b("In which environment does ASP.NET Core validate scopes by default?", "באיזו סביבה ASP.NET Core בודק scopes כברירת מחדל?"),
      options: [b("Everywhere", "בכולן"), b("Production only", "רק ב-Production"), b("Staging and Production", "ב-Staging וב-Production"), b("Development only", "רק ב-Development")], answer: 3,
      explain: b("So a captive dependency may pass if nobody ran that path in Development. Turn it on in tests.", "לכן captive dependency יכולה לעבור אם אף אחד לא הריץ את המסלול הזה ב-Development. הפעל את הבדיקה בטסטים.") }
  ],
  related: ["pr-solid", "pr-singletons", "solid-lsp-isp", "pr-architecture-styles", "lang-csharp-hands-on", "pr-multi-tenancy"]
});
G("Dependency Inversion Principle (DIP)", "solid-dip-di", "Business rules define the interface they need, and the technical details depend on it.", "הלוגיקה העסקית מגדירה את הממשק שהיא צריכה, והפרטים הטכניים תלויים בו.", ["DIP"]);
G("Dependency injection (DI)", "solid-dip-di", "An object receives its collaborators from outside, usually in the constructor.", "אובייקט מקבל את שותפיו מבחוץ, בדרך כלל ב-constructor.", ["DI"]);
G("Composition root", "solid-dip-di", "The one place, near main(), that creates the real objects and connects them.", "המקום האחד, ליד main(), שיוצר את האובייקטים האמיתיים ומחבר ביניהם.");
G("Service locator", "solid-dip-di", "A global registry that code asks for its dependencies, which hides them until run time.", "registry גלובלי שהקוד מבקש ממנו תלויות, וכך הן מוסתרות עד זמן הריצה.");


// ---------- 9. Smells and refactoring ----------
const L9_GOLDEN = pre(`
// Look at: we record what the code does today, including two results that look like bugs
type Sub = { plan: string; gb: number; years: number; coupon: string };

function price(s: Sub): number {                 // legacy: nested, duplicated, no tests
  let t = 0;
  if (s.plan === "pro") {
    t = 2000 + s.gb * 10;
    if (s.years >= 2) { t = t - t * 0.1; }
  } else if (s.plan === "team") {
    t = 5000 + s.gb * 8;
    if (s.years > 2) { t = t - t * 0.1; }        // > here, >= above. Bug or contract? Nobody knows
  } else {
    t = s.gb * 12;
  }
  if (s.coupon === "WELCOME") { t = t - 500; }
  return Math.round(t);
}

// Characterization test: many inputs, and today's output is the expected output
const golden = new Map<string, number>();
for (const plan of ["free", "pro", "team"])
  for (const gb of [0, 10, 100])
    for (const years of [1, 2, 3])
      for (const coupon of ["", "WELCOME"])
        golden.set([plan, gb, years, coupon || "-"].join("/"), price({ plan, gb, years, coupon }));

console.log("recorded cases:", golden.size);
for (const key of ["pro/10/2/-", "team/10/2/-", "team/10/3/-", "free/10/1/WELCOME"]) {
  console.log(key.padEnd(18), golden.get(key));
}`);

const L9_REWRITE = pre(`
// Look at: the rewrite is shorter and "cleaner", and it changes what some customers pay
type Sub = { plan: string; gb: number; years: number; coupon: string };

function legacy(s: Sub): number {
  let t = 0;
  if (s.plan === "pro") { t = 2000 + s.gb * 10; if (s.years >= 2) t = t - t * 0.1; }
  else if (s.plan === "team") { t = 5000 + s.gb * 8; if (s.years > 2) t = t - t * 0.1; }
  else t = s.gb * 12;
  if (s.coupon === "WELCOME") t = t - 500;
  return Math.round(t);
}

function rewrite({ plan, gb, years, coupon }: Sub): number {
  const [base, perGb] = plan === "pro" ? [2000, 10] : plan === "team" ? [5000, 8] : [0, 12];
  const discount = years >= 2 ? 0.9 : 1;                          // "obviously the same rule"
  const total = (base + gb * perGb) * discount - (coupon ? 500 : 0);
  return Math.max(0, Math.round(total));                          // "obviously never negative"
}

let same = 0;
const diffs: string[] = [];
for (const plan of ["free", "pro", "team"]) for (const gb of [0, 10, 100])
  for (const years of [1, 2, 3]) for (const coupon of ["", "WELCOME"]) {
    const s = { plan, gb, years, coupon }, was = legacy(s), now = rewrite(s);
    if (was === now) same++; else diffs.push(\`\${plan} \${gb} GB, \${years}y, \${coupon || "no coupon"}: \${was} -> \${now}\`);
  }
console.log(\`same: \${same}, different: \${diffs.length}\`);
diffs.filter((_, i) => i % 4 === 0).forEach(d => console.log("  " + d));    // every 4th, as a sample`);

const L9_SAFE = pre(`
// Look at: zero differences; both odd rules survived, and now they are data you can read
type Sub = { plan: string; gb: number; years: number; coupon: string };

function legacy(s: Sub): number {
  let t = 0;
  if (s.plan === "pro") { t = 2000 + s.gb * 10; if (s.years >= 2) t = t - t * 0.1; }
  else if (s.plan === "team") { t = 5000 + s.gb * 8; if (s.years > 2) t = t - t * 0.1; }
  else t = s.gb * 12;
  if (s.coupon === "WELCOME") t = t - 500;
  return Math.round(t);
}

type Plan = { base: number; perGb: number; loyalFromYear: number };
const PLANS: Record<string, Plan> = {
  pro:  { base: 2000, perGb: 10, loyalFromYear: 2 },
  team: { base: 5000, perGb: 8,  loyalFromYear: 3 },           // odd, and now easy to see
};
const FREE: Plan = { base: 0, perGb: 12, loyalFromYear: Infinity };

const listPrice = (p: Plan, gb: number) => p.base + gb * p.perGb;
const loyalty = (p: Plan, years: number, t: number) => (years >= p.loyalFromYear ? t - t * 0.1 : t);
const couponOff = (coupon: string) => (coupon === "WELCOME" ? 500 : 0);

function price(s: Sub): number {
  const plan = PLANS[s.plan] ?? FREE;
  return Math.round(loyalty(plan, s.years, listPrice(plan, s.gb)) - couponOff(s.coupon));
}

let cases = 0, different = 0;
for (const plan of ["free", "pro", "team"]) for (const gb of [0, 10, 100])
  for (const years of [1, 2, 3]) for (const coupon of ["", "WELCOME"]) {
    cases++;
    if (legacy({ plan, gb, years, coupon }) !== price({ plan, gb, years, coupon })) different++;
  }
console.log(\`\${cases} cases, \${different} different\`);`);

INFRA.lessons.push({
  id: "code-smells-refactoring", track: "codedesign", order: 9, icon: "🧹", level: 2, minutes: 15,
  title: b("Code Smells and Safe Refactoring", "Code smells ו-refactoring בטוח"),
  tldr: b("Refactoring changes the structure and keeps the behaviour. So first pin the behaviour with tests, even the strange parts, then move in small steps that each keep the tests green. Fix the strange parts later, in a separate change.",
          "Refactoring משנה את המבנה ושומר על ההתנהגות. לכן קודם מקבעים את ההתנהגות בטסטים, כולל החלקים המוזרים, ואז מתקדמים בצעדים קטנים שכל אחד מהם משאיר את הטסטים ירוקים. את המוזרויות מתקנים אחר כך, בשינוי נפרד."),
  intro: b(`<p>You have to add a plan to the pricing function. It's nested, it repeats itself, it has no tests, and the person who wrote it left two years ago. So you do what feels responsible: you clean it up first. The new version is half as long, the reviewer loves it, and the pull request says "no behaviour change". A week later finance asks why some customers are paying less.</p><p>The clean-up wasn't a bad idea. The order was wrong. We'll look at what makes code worth touching, record what it does before we change a line, watch the tempting rewrite fail, and then reach the same clean shape without changing one price. By the end you'll be able to write "no behaviour change" and prove it.</p>`,
           `<p>אתה צריך להוסיף תוכנית לפונקציית התמחור. היא מקוננת, חוזרת על עצמה, אין לה טסטים, ומי שכתב אותה עזב לפני שנתיים. אז אתה עושה מה שמרגיש אחראי: מנקה קודם. הגרסה החדשה קצרה בחצי, ה-reviewer מתלהב, וב-pull request כתוב "בלי שינוי התנהגות". שבוע אחר כך שואלים אותך מהכספים למה חלק מהלקוחות משלמים פחות.</p><p>הניקיון לא היה רעיון רע. הסדר היה שגוי. נראה איזה קוד בכלל שווה לגעת בו, נקליט מה הוא עושה לפני שמשנים שורה, נראה איך השכתוב המפתה נכשל, ואז נגיע לאותה צורה נקייה בלי לשנות אף מחיר. בסוף תוכל לכתוב "בלי שינוי התנהגות", וגם להוכיח את זה.</p>`),
  analogy: b("Think of replacing the pipes in a house where people live. You take a photo of what works today: this tap gives hot water, that one drips. Then you replace one pipe, open the tap, and only then go on to the next. If you tear out everything on the first day, you will not know which pipe caused the flood.",
             "תחשוב על החלפת צנרת בבית שגרים בו. קודם מצלמים מה עובד היום: מהברז הזה יוצאים מים חמים, וההוא מטפטף. אחר כך מחליפים צינור אחד, פותחים את הברז, ורק אז ממשיכים לבא. אם תעקור הכול ביום הראשון, לא תדע איזה צינור גרם להצפה."),
  sections: [
    sec("Smells: hints, not verdicts", "Smells: רמזים, לא פסקי דין",
      `<p>A <strong>code smell</strong> is something on the surface that often points to a deeper problem. It tells you where to look. It doesn't tell you that you must change it. These are the ones you'll meet most, with the usual first move for each. Our pricing function has at least two of them.</p><table><tr><th>Smell</th><th>How it looks</th><th>Usual first move</th></tr><tr><td>Long function</td><td>comments that act as chapter titles</td><td>Extract Function, named after the comment</td></tr><tr><td>Shotgun surgery</td><td>one decision, edits in 9 files</td><td>move the pieces together</td></tr><tr><td>Divergent change</td><td>one file changes for unrelated reasons</td><td>split by actor (SRP)</td></tr><tr><td>Feature envy</td><td>a method that uses mostly another object's data</td><td>Move Function to that object</td></tr><tr><td>Primitive obsession</td><td>money, ids and durations as bare numbers and strings</td><td>a small value type</td></tr><tr><td>Data clump</td><td><code>host, port, tls</code> always travel together</td><td>one object</td></tr><tr><td>Repeated switch</td><td>the same <code>switch (kind)</code> in many places</td><td>polymorphism or a table</td></tr></table><p>When is it worth the effort? When you are about to change this code anyway. Ugly code that nobody touches costs nothing. We do have to add a plan, so this function qualifies. Before touching it, we need to know what it does.</p>`,
      `<p><strong>Code smell</strong> הוא משהו על פני השטח שמרמז הרבה פעמים על בעיה עמוקה יותר. הוא אומר לך איפה להסתכל. הוא לא אומר שחייבים לשנות. אלה הנפוצים שבהם, ולכל אחד הצעד הראשון הרגיל. בפונקציית התמחור שלנו יש לפחות שניים מהם.</p><table><tr><th>Smell</th><th>איך זה נראה</th><th>הצעד הראשון הרגיל</th></tr><tr><td>Long function</td><td>הערות שמתפקדות ככותרות של פרקים</td><td>Extract Function, בשם שההערה נתנה</td></tr><tr><td>Shotgun surgery</td><td>החלטה אחת, עריכות ב-9 קבצים</td><td>לקרב את החלקים זה לזה</td></tr><tr><td>Divergent change</td><td>קובץ אחד משתנה מסיבות לא קשורות</td><td>לפצל לפי הגורם המבקש (SRP)</td></tr><tr><td>Feature envy</td><td>method שמשתמשת בעיקר בנתונים של אובייקט אחר</td><td>להעביר אותה לאובייקט ההוא (Move Function)</td></tr><tr><td>Primitive obsession</td><td>כסף, מזהים ומשכי זמן כמספרים ומחרוזות חשופים</td><td>value type קטן</td></tr><tr><td>Data clump</td><td><code>host, port, tls</code> תמיד נוסעים יחד</td><td>אובייקט אחד</td></tr><tr><td>Repeated switch</td><td>אותו <code>switch (kind)</code> בהרבה מקומות</td><td>polymorphism או טבלה</td></tr></table><p>מתי זה שווה את המאמץ? כשאתה עומד לשנות את הקוד הזה בכל מקרה. קוד מכוער שאף אחד לא נוגע בו לא עולה כלום. אנחנו באמת צריכים להוסיף תוכנית, ולכן הפונקציה הזו עומדת בתנאי. לפני שנוגעים בה, צריך לדעת מה היא עושה.</p>`),
    sec("First, record what it does today", "קודם, להקליט מה הקוד עושה היום",
      `<p>Legacy code usually has no tests and no owner who remembers. A <strong>characterization test</strong> doesn't ask what the code <em>should</em> do. It records what it <em>does</em>. The program runs the function on every combination of plan, size, years and coupon, and keeps the answers. Look for the two that seem odd.</p>${L9_GOLDEN}<p>54 inputs cover every branch. Two results look wrong: a team customer in year 2 gets no discount (5080, not 4572), and a free customer with a coupon gets a negative price (-380). Are these bugs? Maybe somebody's contract says so. For now they are facts, and we keep them.</p><p>In real life, save the map to a file and compare on each run. Snapshot tests in Jest or Vitest do that. For a service, record real requests and replies and replay them.</p><p>Now we have a photo of today. Let's see what it says about the rewrite from the opening story.</p>`,
      `<p>לקוד ישן אין בדרך כלל טסטים, ואין מי שזוכר. <strong>characterization test</strong> לא שואל מה הקוד <em>אמור</em> לעשות. הוא מקליט מה הוא <em>עושה</em>. התוכנית מריצה את הפונקציה על כל שילוב של תוכנית, נפח, שנים וקופון, ושומרת את התשובות. חפש את השתיים שנראות מוזרות.</p>${L9_GOLDEN}<p>54 קלטים מכסים כל ענף. שתי תוצאות נראות שגויות: לקוח team בשנה השנייה לא מקבל הנחה (5080 ולא 4572), ולקוח free עם קופון מקבל מחיר שלילי (<code>-380</code>). האם אלה באגים? אולי זה כתוב בחוזה של מישהו. בינתיים אלה עובדות, ואנחנו שומרים עליהן.</p><p>בחיים האמיתיים שומרים את ה-map בקובץ ומשווים בכל הרצה. snapshot tests ב-Jest או ב-Vitest עושים את זה. לשירות שלם, מקליטים בקשות ותשובות אמיתיות ומריצים אותן שוב.</p><p>עכשיו יש לנו צילום של המצב היום. נראה מה הוא אומר על השכתוב מהסיפור שבפתיחה.</p>`),
    sec("The tempting rewrite", "השכתוב המפתה",
      `<p>Now the version that many of us would write in one go. It reads better, and a reviewer would like it. The program compares it with the old function on the same 54 inputs. Read the two comments that start with "obviously".</p>${L9_REWRITE}<p>18 of 54 cases changed. Some look like fixes (no negative price). One is a pure accident: free customers now get a loyalty discount that they never had, because the discount moved out of the branches. Without the recorded cases, this ships as "refactoring, no behaviour change".</p><p>A change of price may even be right. But it is a <strong>business decision</strong>, with an owner, a message to customers and its own commit.</p><p>The clean shape itself was fine. Can we get there without the 18 surprises?</p>`,
      `<p>עכשיו הגרסה שרבים מאיתנו היו כותבים במכה אחת. היא קריאה יותר, ו-reviewer היה אוהב אותה. התוכנית משווה אותה לפונקציה הישנה על אותם 54 קלטים. קרא את שתי ההערות שמתחילות ב-<code>obviously</code>.</p>${L9_REWRITE}<p>18 מתוך 54 מקרים השתנו. חלקם נראים כמו תיקונים (אין מחיר שלילי). אחד הוא תאונה גמורה: לקוחות free מקבלים עכשיו הנחת ותק שמעולם לא הייתה להם, כי ההנחה יצאה מתוך הענפים. בלי המקרים המוקלטים, זה היה עולה בתור "refactoring, בלי שינוי התנהגות".</p><p>יכול להיות ששינוי המחיר אפילו נכון. אבל זו <strong>החלטה עסקית</strong>, עם בעלים, עם הודעה ללקוחות ועם commit משלה.</p><p>הצורה הנקייה עצמה הייתה בסדר. אפשר להגיע אליה בלי 18 ההפתעות?</p>`),
    sec("Small steps to the same shape", "צעדים קטנים לאותה צורה",
      `<p>The same target, reached step by step, with the 54 cases run after each step. Here is the end of the road. Look for the odd rule about team customers: where does it live now?</p>${L9_SAFE}<p>54 cases, 0 different. It took four steps, and each one could have been the last without breaking anything:</p><ol><li>Extract <code>couponOff</code>. Run the tests, commit.</li><li>Extract <code>listPrice</code> with parameters for base and price per GB. Run, commit.</li><li>Notice that <code>&gt; 2</code> is the same as "from year 3", and extract <code>loyalty</code>. Run, commit.</li><li>Move the numbers into <code>PLANS</code>. Run, commit.</li></ol><p>The odd rule didn't disappear. It moved to a table, where a product manager can read it: <code>pro: 2</code>, <code>team: 3</code>. Now ask them, and if it is a bug, the fix is one character with one changed test.</p><p>And the new plan that started all this? It's one more line in the table. One function in one file is the easy case, though. What changes when the code is live and other people depend on it?</p>`,
      `<p>אותו יעד, והפעם מגיעים אליו צעד אחר צעד, ומריצים את 54 המקרים אחרי כל צעד. הנה סוף הדרך. חפש את הכלל המוזר של לקוחות team: איפה הוא גר עכשיו?</p>${L9_SAFE}<p>54 מקרים, אפס הבדלים. זה לקח ארבעה צעדים, ואחרי כל אחד מהם אפשר היה לעצור בלי לשבור כלום:</p><ol><li>מוציאים את <code>couponOff</code>. מריצים טסטים, commit.</li><li>מוציאים את <code>listPrice</code> עם פרמטרים לבסיס ולמחיר ל-GB. מריצים, commit.</li><li>שמים לב ש-<code>&gt; 2</code> זהה ל"החל משנה 3", ומוציאים את <code>loyalty</code>. מריצים, commit.</li><li>מעבירים את המספרים ל-<code>PLANS</code>. מריצים, commit.</li></ol><p>הכלל המוזר לא נעלם. הוא עבר לטבלה שגם מנהל מוצר יכול לקרוא: <code>pro: 2</code>, <code>team: 3</code>. עכשיו שאל אותו, ואם זה באג, התיקון הוא תו אחד וטסט אחד שמשתנה.</p><p>והתוכנית החדשה, שבגללה התחלנו? היא עוד שורה אחת בטבלה. אבל פונקציה אחת בקובץ אחד זה המקרה הקל. מה משתנה כשהקוד חי ואנשים אחרים תלויים בו?</p>`),
    sec("Refactoring in a live service", "Refactoring בשירות חי",
      `<p>The first rule is about <strong>two hats</strong>. Either you change structure or you change behaviour, never both in one commit. Reviewers can then skim the first kind and think about the second.</p><p>The second is to <strong>let the tool do it</strong>. Rename, Extract and Move in an IDE are safer than hands. They miss strings, reflection and names in config files, so search for those yourself.</p><p>When the thing you change is <strong>a public API or a table</strong>, other people's code depends on the old shape. Use expand and contract: add the new next to the old, move the callers, remove the old. Each step can be deployed and rolled back.</p><p>And when the code is <strong>too big for a test</strong>, use real traffic as the test. Run old and new side by side on it, return the old result, and log the differences. This is a <em>parallel run</em>, the 54 cases on a larger scale.</p><blockquote>⚠️ Without a time limit, "I'll clean it up on the way" becomes a pull request of 60 files that nobody can review. If the clean-up is bigger than the feature, send it first, alone.</blockquote><p>So the pricing story could have ended differently with the same amount of work: record, move in small steps, and send the two odd rules to finance as a question. A good refactoring pull request is a boring one. To write tests that survive a change of structure, continue to <a href="#/lesson/pr-unit-testing-craft">the craft of unit testing</a>. And before you tidy up something that nobody asked for, read <a href="#/lesson/solid-tradeoffs">when SOLID hurts</a>.</p>`,
      `<p>הכלל הראשון הוא <strong>שני כובעים</strong>. או שמשנים מבנה או שמשנים התנהגות, אף פעם לא שניהם באותו commit. כך ה-reviewer יכול לעבור מהר על הסוג הראשון ולחשוב על השני.</p><p>הכלל השני הוא <strong>לתת לכלי לעבוד</strong>. הפעולות Rename ו-Extract ו-Move ב-IDE בטוחות יותר מהידיים. הן מפספסות מחרוזות, reflection ושמות בקובצי config, אז חפש אותם בעצמך.</p><p>כשמה שאתה משנה הוא <strong>API ציבורי או טבלה</strong>, קוד של אנשים אחרים תלוי בצורה הישנה. עבוד לפי expand and contract: מוסיפים את החדש ליד הישן, מעבירים את הקוראים, מוחקים את הישן. כל צעד אפשר להעלות ולהחזיר.</p><p>וכשהקוד <strong>גדול מדי לטסט</strong>, התעבורה האמיתית היא הטסט. מריצים עליה ישן וחדש זה לצד זה, מחזירים את התוצאה הישנה ורושמים את ההבדלים ללוג. זה נקרא <em>parallel run</em>, וזה אותו רעיון כמו 54 המקרים, בקנה מידה גדול יותר.</p><blockquote>⚠️ בלי מגבלת זמן, "אני אנקה את זה על הדרך" הופך ל-pull request של 60 קבצים שאף אחד לא יכול לבדוק. אם הניקיון גדול מהפיצ'ר, שלח אותו קודם, לבד.</blockquote><p>אז סיפור התמחור היה יכול להיגמר אחרת, באותה כמות עבודה: להקליט, להתקדם בצעדים קטנים, ולשלוח לכספים את שני הכללים המוזרים כשאלה. pull request טוב של refactoring הוא משעמם. כדי לכתוב טסטים ששורדים שינוי מבנה, המשך לשיעור על <a href="#/lesson/pr-unit-testing-craft">כתיבת unit tests טובים</a>. ולפני שאתה מסדר משהו שאף אחד לא ביקש, קרא <a href="#/lesson/solid-tradeoffs">מתי SOLID מזיק</a>.</p>`)
  ],
  handsOn: [
    { cmd: "git diff --stat main && git diff -w --color-moved=dimmed-zebra main", what: b("Review a refactor: moved lines are dimmed, so the real changes stand out.", "בדיקה של refactor: שורות שרק עברו מקום מעומעמות, והשינויים האמיתיים בולטים.") },
    { cmd: "git rebase --exec 'npm test' main", what: b("Prove that every small commit is green, not only the last one.", "הוכחה שכל commit קטן ירוק, ולא רק האחרון.") },
    { cmd: "npx vitest run --coverage", what: b("Check that the recorded cases reach every branch before you start.", "בדיקה שהמקרים המוקלטים מגיעים לכל ענף לפני שמתחילים.") }
  ],
  mnemonic: b("Photo, one pipe, open the tap, next pipe.", "צילום, צינור אחד, לפתוח ברז, הצינור הבא."),
  pitfalls: [
    b("Fixing a bug \"on the way\" inside a refactor. When production breaks, nobody knows which change did it.", "לתקן באג \"על הדרך\" בתוך refactor. כש-production נשבר, אף אחד לא יודע איזה שינוי גרם לזה."),
    b("Tests that check the implementation (which method was called) instead of the result. They break on every refactor and protect nothing.", "טסטים שבודקים את המימוש (איזו method נקראה) ולא את התוצאה. הם נשברים בכל refactor ולא מגנים על כלום."),
    b("Refactoring stable code because it is ugly. The risk is real and the gain is zero.", "לעשות refactoring לקוד יציב רק כי הוא מכוער. הסיכון אמיתי והרווח אפס.")
  ],
  interview: [
    { q: b("How do you refactor a 500-line function with no tests?", "איך עושים refactoring לפונקציה של 500 שורות בלי טסטים?"),
      a: b("First I find a place to call it from and record its output for many inputs, until coverage shows that every branch ran. If it touches the network or the clock, I pass those in with the smallest possible change. Then I extract one piece at a time and run the tests after each. Odd behaviour stays and goes on a list for the product owner.", "קודם אני מוצא נקודה שממנה אפשר לקרוא לה ומקליט את הפלט על הרבה קלטים, עד שה-coverage מראה שכל ענף רץ. אם היא נוגעת ברשת או בשעון, אני מעביר אותם כפרמטר בשינוי הכי קטן שאפשר. אחר כך אני מוציא חלק אחד בכל פעם ומריץ טסטים אחרי כל אחד. התנהגות מוזרה נשארת ונכנסת לרשימה עבור בעל המוצר.") },
    { q: b("How do you justify refactoring to a manager?", "איך מצדיקים refactoring מול מנהל?"),
      a: b("With the next feature, not with beauty. For example: this file changed 40 times in six months, half of our billing bugs came from it, and the next two tickets touch it. Two days now make both cheaper. I do it as part of the ticket, in separate commits, and don't ask for a \"refactoring sprint\".", "עם הפיצ'ר הבא, לא עם יופי. למשל: הקובץ הזה השתנה 40 פעם בחצי שנה, חצי מהבאגים בחיוב הגיעו ממנו, ושני ה-tickets הבאים נוגעים בו. יומיים עכשיו מוזילים את שניהם. אני עושה את זה כחלק מה-ticket, ב-commits נפרדים, ולא מבקש \"ספרינט refactoring\".") }
  ],
  quiz: [
    { q: b("You are recording current behaviour and find a negative price. What do you do in this commit?", "אתה מקליט את ההתנהגות הנוכחית ומגלה מחיר שלילי. מה עושים ב-commit הזה?"),
      options: [b("Fix it with Math.max(0, ...)", "מתקנים עם Math.max(0, ...)"), b("Skip that input", "מדלגים על הקלט הזה"), b("Record it as is and raise it separately", "מקליטים כמו שהוא ומעלים את זה בנפרד"), b("Delete the coupon feature", "מוחקים את הקופונים")], answer: 2,
      explain: b("The test describes today. Changing behaviour is another decision and another commit.", "הטסט מתאר את היום. שינוי התנהגות הוא החלטה אחרת ו-commit אחר.") },
    { q: b("One new field requires edits in 9 files. Which smell is it?", "שדה חדש אחד דורש עריכה ב-9 קבצים. איזה smell זה?"),
      options: [b("Shotgun surgery", "Shotgun surgery"), b("Divergent change", "Divergent change"), b("Feature envy", "Feature envy"), b("Data clump", "Data clump")], answer: 0,
      explain: b("One reason, many files. Divergent change is the reverse: one file, many reasons.", "סיבה אחת, הרבה קבצים. Divergent change הוא ההפך: קובץ אחד, הרבה סיבות.") },
    { q: b("Which test helps you most during a refactor?", "איזה טסט הכי עוזר בזמן refactor?"),
      options: [b("One that verifies the order of internal calls", "טסט שמוודא את סדר הקריאות הפנימיות"), b("One that compares outputs for many inputs", "טסט שמשווה פלט על הרבה קלטים"), b("One that checks private fields", "טסט שבודק שדות פרטיים"), b("One that mocks every class", "טסט שעושה mock לכל class")], answer: 1,
      explain: b("The structure is about to change. Only tests on observable behaviour stay valid.", "המבנה עומד להשתנות. רק טסטים על התנהגות נראית לעין נשארים תקפים.") }
  ],
  related: ["pr-unit-testing-craft", "pr-code-review-quality", "code-coupling-cohesion", "solid-srp-ocp", "solid-tradeoffs"]
});
G("Code smell", "code-smells-refactoring", "A surface sign in the code that often points to a deeper design problem.", "סימן על פני הקוד שמרמז הרבה פעמים על בעיית עיצוב עמוקה יותר.");
G("Characterization test", "code-smells-refactoring", "A test that records what existing code does today, right or wrong, so that a refactor can't change it by accident.", "טסט שמקליט מה קוד קיים עושה היום, נכון או לא, כדי ש-refactor לא ישנה את זה בטעות.", ["golden master", "approval test"]);
G("Refactoring", "code-smells-refactoring", "Changing the internal structure of code without changing its observable behaviour.", "שינוי המבנה הפנימי של קוד בלי לשנות את ההתנהגות שרואים מבחוץ.");
G("Shotgun surgery", "code-smells-refactoring", "A smell: one change of mind forces small edits in many files.", "סוג של code smell: שינוי דעה אחד מחייב עריכות קטנות בהרבה קבצים.");

// ---------- 10. Domain modelling ----------
const L10_MONEY_BUG = pre(`
// Look at: three wrong totals, and the types are fine with all of them
const items: { name: string; price: number; currency: string }[] = [
  { name: "seat", price: 0.1, currency: "USD" },
  { name: "storage", price: 0.2, currency: "USD" },
  { name: "support", price: 100, currency: "ILS" },
];

const usd = items.filter(i => i.currency === "USD").reduce((sum, i) => sum + i.price, 0);
console.log("USD total:", usd, "| equals 0.30?", usd === 0.3);

const everything = items.reduce((sum, i) => sum + i.price, 0);
console.log("dollars + shekels:", everything.toFixed(2));

const perPerson = Number((100 / 3).toFixed(2));
console.log("100 split by 3, added back:", perPerson * 3);`);

const L10_MONEY = pre(`
// Look at: exact cents, no lost cent in the split, and mixed currencies are refused
var seat = Money.Of(0.10m, "USD");
var storage = Money.Of(0.20m, "USD");
Console.WriteLine($"{seat} + {storage} = {seat + storage}");
Console.WriteLine($"equal by value: {seat + storage == Money.Of(0.30m, "USD")}");
Console.WriteLine($"split: {string.Join(" | ", Money.Of(100m, "USD").Split(3))}");
try { _ = seat + Money.Of(100m, "ILS"); }
catch (InvalidOperationException e) { Console.WriteLine($"refused: {e.Message}"); }

sealed record Money                                  // a record gives us equality by value
{
    public long Cents { get; }                       // get only: no setter, and "with" can't skip Of()
    public string Currency { get; }
    private Money(long cents, string currency) => (Cents, Currency) = (cents, currency);

    public static Money Of(decimal amount, string currency) =>
        currency.Length != 3 ? throw new ArgumentException($"bad currency: {currency}")
        : decimal.Round(amount, 2) != amount ? throw new ArgumentException($"fraction of a cent: {amount}")
        : new Money((long)(amount * 100), currency);

    public static Money operator +(Money a, Money b) => a.Currency == b.Currency
        ? new Money(a.Cents + b.Cents, a.Currency)
        : throw new InvalidOperationException($"cannot add {a.Currency} and {b.Currency}");

    public IEnumerable<Money> Split(int n) =>        // the first few get the extra cent
        Enumerable.Range(0, n).Select(i => new Money(Cents / n + (i < Cents % n ? 1 : 0), Currency));

    public override string ToString() => FormattableString.Invariant($"{Cents / 100m:0.00} {Currency}");
}`);

const L10_RICH = pre(`
// Look at: two orders with the same data are different orders, and no order can ship before it is paid
type OrderState = "draft" | "paid" | "shipped";

class Order {
  readonly id: string;                        // identity: stays the same while everything else changes
  #state: OrderState = "draft";
  #lines: { sku: string; cents: number }[] = [];
  constructor(id: string) { this.id = id; }

  get state(): OrderState { return this.#state; }
  get totalCents(): number { return this.#lines.reduce((s, l) => s + l.cents, 0); }
  equals(other: Order): boolean { return this.id === other.id; }

  addLine(sku: string, cents: number): void { this.#must("draft", "add a line"); this.#lines.push({ sku, cents }); }
  pay(cents: number): void {
    this.#must("draft", "pay");
    if (cents !== this.totalCents) throw new Error(\`paid \${cents}, total is \${this.totalCents}\`);
    this.#state = "paid";
  }
  ship(): void { this.#must("paid", "ship"); this.#state = "shipped"; }
  #must(state: OrderState, action: string): void {
    if (this.#state !== state) throw new Error(\`cannot \${action}: order is \${this.#state}\`);
  }
}
const a = new Order("ord_1"), b = new Order("ord_2");
for (const o of [a, b]) o.addLine("disk", 4900);
console.log("same order?", a.equals(b));

const attempt = (what: string, f: () => void) => {
  try { f(); console.log(\`\${what}: ok, state \${a.state}\`); } catch (e) { console.log(\`\${what}: \${(e as Error).message}\`); }
};
attempt("ship", () => a.ship());
attempt("pay 100", () => a.pay(100));
attempt("pay 4900", () => a.pay(4900));
attempt("ship", () => a.ship());`);

const L10_STATES = pre(`
// Look at: the loose type accepts nonsense; with the union, the nonsense can't even be written
type LooseDeploy = { running: boolean; failed: boolean; finishedAt?: number; error?: string };
const nonsense: LooseDeploy = { running: true, failed: true, finishedAt: 5 };   // compiles
console.log("loose:", JSON.stringify(nonsense));

type Deploy =
  | { state: "queued" }
  | { state: "running"; startedAt: number }
  | { state: "done"; startedAt: number; finishedAt: number }
  | { state: "failed"; startedAt: number; error: string };

function describe(d: Deploy): string {
  switch (d.state) {
    case "queued":  return "waiting";
    case "running": return \`running since \${d.startedAt}\`;
    case "done":    return \`took \${d.finishedAt - d.startedAt}s\`;     // both times are sure to exist
    case "failed":  return \`failed: \${d.error}\`;
    default: { const missed: never = d; return missed; }              // a new state fails to compile here
  }
}

const start = (_: { state: "queued" }, now: number): Deploy => ({ state: "running", startedAt: now });
const finish = (d: Deploy, now: number): Deploy =>
  d.state === "running" ? { state: "done", startedAt: d.startedAt, finishedAt: now } : d;

let d: Deploy = { state: "queued" };
console.log(describe(d));
d = start(d, 100);   console.log(describe(d));
d = finish(d, 142);  console.log(describe(d));
d = finish(d, 999);  console.log(describe(d), "(finishing twice changes nothing)");`);

const L10_FROZEN = pre(`
# Look at: the frozen object changes anyway, because only the outer layer is frozen
from dataclasses import dataclass, replace, FrozenInstanceError

@dataclass(frozen=True)
class LoosePolicy:
    name: str
    regions: list[str]                 # a frozen box with a list that anyone can edit

@dataclass(frozen=True)
class Policy:
    name: str
    regions: tuple[str, ...]           # immutable all the way down

loose = LoosePolicy("backup", ["eu-west-1"])
try:
    loose.name = "other"               # type: ignore[misc]
except FrozenInstanceError as e:
    print("refused:", e)
loose.regions.append("us-east-1")
print("changed anyway:", loose)

policy = Policy("backup", ("eu-west-1",))
wider = replace(policy, regions=policy.regions + ("us-east-1",))   # a new object, not an edit
print("old:", policy)
print("new:", wider)

print("usable as a dict key:", {policy: "ok"}[Policy("backup", ("eu-west-1",))])
try:
    hash(loose)
except TypeError as e:
    print("loose one is not:", e)`);

INFRA.lessons.push({
  id: "oop-domain-modeling", track: "codedesign", order: 10, icon: "🧬", level: 3, minutes: 17,
  title: b("Modelling the Domain: Make Bad States Impossible", "מודל הדומיין: להפוך מצבים שגויים לבלתי אפשריים"),
  tldr: b("Give money, ids and time ranges their own small immutable types. Give things with a life of their own (orders, deploys) an identity and methods that guard their rules. And shape the types so that a nonsense state can't be written at all.",
          "תן לכסף, למזהים ולטווחי זמן טיפוסים קטנים ו-immutable משלהם. תן לדברים שיש להם חיים משלהם (הזמנות, deploys) זהות ו-methods ששומרות על הכללים. ועצב את הטיפוסים כך שאי אפשר בכלל לכתוב מצב חסר היגיון."),
  intro: b(`<p>Three tickets are waiting for you. Accounting is missing a cent in every bill that was split by three. An invoice added shekels to dollars and nobody noticed for a week. And the deploy page shows one deployment that is running and failed at the same time.</p><p>They look like three bugs in three places, and they have one cause: the types allowed it. A <code>number</code> doesn't know that it is money, and two booleans don't know that they exclude each other. In this lesson we give the important things in the system types of their own, so that the wrong value is refused and the impossible state can't be written. By the end you'll be able to look at a model and count the bugs it still permits.</p>`,
           `<p>שלושה tickets מחכים לך. להנהלת החשבונות חסר סנט בכל חשבון שחולק לשלושה. חשבונית אחת חיברה שקלים לדולרים, ובמשך שבוע אף אחד לא שם לב. ודף ה-deploys מראה deploy אחד שגם רץ וגם נכשל, באותו זמן.</p><p>זה נראה כמו שלושה באגים בשלושה מקומות, ויש להם סיבה אחת: הטיפוסים הרשו את זה. <code>number</code> לא יודע שהוא כסף, ושני ערכים בוליאניים לא יודעים שהם סותרים זה את זה. בשיעור הזה ניתן לדברים החשובים במערכת טיפוסים משלהם, כך שערך שגוי יידחה ומצב בלתי אפשרי לא יהיה ניתן לכתיבה. בסוף תוכל להסתכל על מודל ולספור אילו באגים הוא עדיין מרשה.</p>`),
  analogy: b("A 20-shekel note is a value: any other 20 is as good. Your passport is an entity: your cousin's passport, with the same birthday, is not a replacement. And a plug that fits the socket in only one direction needs no sign saying \"don't insert it upside down\". Good types are that plug.",
             "שטר של 20 שקל הוא ערך: כל 20 אחר טוב באותה מידה. הדרכון שלך הוא entity: הדרכון של בן הדוד, עם אותו תאריך לידה, הוא לא תחליף. ותקע שנכנס לשקע רק בכיוון אחד לא צריך שלט \"אל תכניס הפוך\". טיפוסים טובים הם התקע הזה."),
  sections: [
    sec("What goes wrong with bare numbers", "מה משתבש עם מספרים חשופים",
      `<p>Start with the two money tickets. The program below has a bug in every total it prints. The smell is called <strong>primitive obsession</strong>: everything is a <code>number</code> or a <code>string</code>, so nothing knows its own rules.</p>${L10_MONEY_BUG}<p>These are three different bugs. Binary floating point can't hold 0.1 exactly. One dollar plus one shekel is not 2 of anything. And splitting 100 by 3 loses a cent, which accounting will find. The compiler accepted all of them, because they are all just numbers.</p><p>You could check the currency before every addition, in every file. Or you could have a type that refuses to add them.</p>`,
      `<p>נתחיל משני ה-tickets על כסף. בתוכנית הבאה יש באג בכל סכום שהיא מדפיסה. ל-smell הזה קוראים <strong>primitive obsession</strong>: הכול הוא <code>number</code> או <code>string</code>, ולכן שום דבר לא מכיר את הכללים של עצמו.</p>${L10_MONEY_BUG}<p>אלה שלושה באגים שונים. floating point בינארי לא יכול להחזיק 0.1 בדיוק. דולר אחד ועוד שקל אחד הם לא 2 של שום דבר. וחלוקה של 100 ב-3 מאבדת סנט, והנהלת החשבונות תמצא אותו. הקומפיילר קיבל את כולם, כי כולם רק מספרים.</p><p>אפשר לבדוק את המטבע לפני כל חיבור, בכל קובץ. ואפשר שיהיה טיפוס שמסרב לחבר אותם.</p>`),
    sec("Value objects: a type that knows its rules", "Value objects: טיפוס שמכיר את הכללים שלו",
      `<p>A <strong>value object</strong> has no identity, is compared by its values, never changes, and can't be created wrong. The program repeats the three calculations with a <code>Money</code> type. This time look for the refusal, and for the extra cent in the split.</p>${L10_MONEY}<p>The rules (whole cents, same currency, no lost cent) are written once, inside the type. Good candidates in infra code: <code>Money</code>, <code>Percentage</code>, <code>Cidr</code>, <code>ImageRef</code>, <code>TimeRange</code>, <code>Bytes</code>.</p><blockquote>⚠️ A C# detail that bites: in a <em>positional</em> record (<code>record Money(long Cents, string Currency)</code>), <code>money with { Cents = -5 }</code> copies the object and sets the property without running the constructor's checks. Here the properties have only <code>get</code>, so <code>with { Cents = ... }</code> doesn't compile. A <code>struct</code> has another hole: <code>default(Money)</code> skips every constructor.</blockquote><p>Two amounts of 10 dollars are the same amount. Two orders of 10 dollars are not the same order, so an order needs something else.</p>`,
      `<p>ל-<strong>value object</strong> אין זהות, משווים אותו לפי הערכים, הוא לא משתנה, ואי אפשר ליצור אותו שגוי. התוכנית חוזרת על שלושת החישובים עם טיפוס בשם <code>Money</code>. הפעם חפש את הסירוב, ואת הסנט הנוסף בחלוקה.</p>${L10_MONEY}<p>הכללים (סנטים שלמים, אותו מטבע, אף סנט לא הולך לאיבוד) כתובים פעם אחת, בתוך הטיפוס. מועמדים טובים בקוד תשתיות: <code>Money</code>, <code>Percentage</code>, <code>Cidr</code>, <code>ImageRef</code>, <code>TimeRange</code>, <code>Bytes</code>.</p><blockquote>⚠️ פרט ב-C# שנושך: ב-record <em>positional</em> (<code>record Money(long Cents, string Currency)</code>), הביטוי <code>money with { Cents = -5 }</code> מעתיק את האובייקט וקובע את השדה בלי להריץ את הבדיקות של ה-constructor. כאן ל-properties יש רק <code>get</code>, ולכן <code>with { Cents = ... }</code> לא עובר קומפילציה. ל-<code>struct</code> יש חור אחר: <code>default(Money)</code> מדלג על כל constructor.</blockquote><p>שני סכומים של 10 דולר הם אותו סכום. שתי הזמנות של 10 דולר הן לא אותה הזמנה, ולכן הזמנה צריכה משהו אחר.</p>`),
    sec("Entities and the anemic model", "Entities והמודל האנמי",
      `<p>An <strong>entity</strong> has an identity that lasts while its data changes. Two orders with the same lines are two orders. In the program, two such orders are compared, and then somebody tries to ship one before it is paid.</p>${L10_RICH}<p>The order refused to ship before payment, and it refused a payment of the wrong amount. In an <strong>anemic</strong> model, <code>Order</code> is a bag of getters and setters, and the rules live in <code>OrderService</code>, and in <code>OrderJob</code>, and in a script. Here the order itself refuses to ship before payment. This is a <strong>rich</strong> model.</p><p>Rich doesn't mean that the order sends emails or saves itself. It decides, and the service around it loads, calls and stores. If your service only moves rows between an API and a table, an anemic model is fine: there are no rules to protect. For larger consistency boundaries, continue to aggregates in the lesson on <a href="#/lesson/pr-ddd">domain-driven design</a>.</p><p>The order guards its state with checks at run time. For the third ticket, the deploy that runs and fails at once, we can do better and move the check to the compiler.</p>`,
      `<p>ל-<strong>entity</strong> יש זהות שנשמרת בזמן שהנתונים שלה משתנים. שתי הזמנות עם אותן שורות הן שתי הזמנות. התוכנית משווה בין שתיים כאלה, ואז מישהו מנסה לשלוח אחת מהן לפני ששולם עליה.</p>${L10_RICH}<p>ההזמנה סירבה להישלח לפני תשלום, וגם סירבה לתשלום בסכום שגוי. במודל <strong>אנמי</strong>, <code>Order</code> הוא שק של getters ו-setters, והכללים נמצאים ב-<code>OrderService</code>, וגם ב-<code>OrderJob</code>, וגם באיזה סקריפט. כאן ההזמנה עצמה מסרבת להישלח לפני תשלום. זה מודל <strong>עשיר</strong> (rich).</p><p>עשיר לא אומר שההזמנה שולחת מיילים או שומרת את עצמה. היא מחליטה, והשירות שסביבה טוען, קורא ושומר. אם השירות שלך רק מעביר שורות בין API לטבלה, מודל אנמי הוא בסדר: אין כללים להגן עליהם. לגבולות עקביות גדולים יותר, המשך ל-aggregates בשיעור על <a href="#/lesson/pr-ddd">domain-driven design</a>.</p><p>ההזמנה שומרת על ה-state שלה בבדיקות בזמן ריצה. ב-ticket השלישי, ה-deploy שרץ ונכשל בו זמנית, אפשר לעשות יותר ולהעביר את הבדיקה לקומפיילר.</p>`),
    sec("Make illegal states unrepresentable", "שמצב שגוי לא יהיה ניתן לכתיבה",
      `<p>Two booleans and two optional fields give 16 combinations. A deploy has 4 real states. The other 12 are bugs that wait for you. The first lines of the program build one of those 12, and the rest shows a type in which it can't be written.</p>${L10_STATES}<p>With a <strong>discriminated union</strong>, each state carries exactly its own data. You can't read <code>finishedAt</code> of a running deploy, and you can't build a failed one without an error. A new state breaks the build in <code>describe</code> until you handle it.</p><p>The same idea in other languages: <code>enum</code> with data in Rust, sealed interfaces plus records in Java, a small class hierarchy with pattern matching in C#, <code>Literal</code> plus dataclasses in Python. And in the database: <code>CHECK (state &lt;&gt; 'done' OR finished_at IS NOT NULL)</code>.</p><p>Notice that <code>finish()</code> never edits a deploy. It returns a new one. That is a choice, and the last section explains why it's a good default.</p>`,
      `<p>שני ערכים בוליאניים ושני שדות אופציונליים נותנים 16 שילובים. ל-deploy יש 4 מצבים אמיתיים. 12 האחרים הם באגים שמחכים לך. השורות הראשונות בתוכנית בונות אחד מה-12, והשאר מראה טיפוס שבו אי אפשר לכתוב אותו.</p>${L10_STATES}<p>עם <strong>discriminated union</strong>, כל מצב נושא בדיוק את הנתונים שלו. אי אפשר לקרוא <code>finishedAt</code> של deploy שעדיין רץ, ואי אפשר ליצור deploy שנכשל בלי שגיאה. מצב חדש שובר את ה-build ב-<code>describe</code> עד שמטפלים בו.</p><p>אותו רעיון בשפות אחרות: <code>enum</code> עם נתונים ב-Rust, ממשקי sealed עם records ב-Java, היררכיית מחלקות קטנה עם pattern matching ב-C#, ו-<code>Literal</code> עם dataclasses ב-Python. וגם ב-database: <code>CHECK (state &lt;&gt; 'done' OR finished_at IS NOT NULL)</code>.</p><p>שים לב ש-<code>finish()</code> אף פעם לא עורכת deploy. היא מחזירה אחד חדש. זו בחירה, והחלק האחרון מסביר למה היא ברירת מחדל טובה.</p>`),
    sec("Immutable, all the way down", "Immutable, עד הסוף",
      `<p>An object that never changes can be shared between threads, cached and used as a key, with no lock and no copy. But check how deep the promise goes. The program freezes two policies. One of them changes anyway.</p>${L10_FROZEN}<p><code>frozen=True</code> stops assignment to the fields. It doesn't freeze the list inside. The same is true for <code>readonly</code> in TypeScript (compile time only), <code>Object.freeze</code> (one level) and a C# record that holds a <code>List&lt;T&gt;</code>. Use a tuple, <code>readonly T[]</code> or <code>ImmutableArray&lt;T&gt;</code>.</p><p>To "change" it, build a new one: <code>replace()</code>, <code>with</code>, spread. The cost is a small allocation, which matters only in very hot loops.</p><p>Now close the three tickets. The cent and the currencies went into <code>Money</code>, and the deploy that ran and failed can't be written any more. When you model something new, ask in this order: is it a value or does it have an identity, which rules must always hold, and which states should not exist at all? How the same thinking looks in tables is the subject of <a href="#/lesson/pr-data-modeling">data modelling</a>, and how raw input becomes one of these types is in <a href="#/lesson/pr-input-validation">input validation at every boundary</a>.</p>`,
      `<p>אובייקט שלא משתנה אפשר לשתף בין threads, לשמור ב-cache ולהשתמש בו כמפתח, בלי lock ובלי עותק. אבל בדוק עד איזה עומק ההבטחה מגיעה. התוכנית מקפיאה שתי policies. אחת מהן משתנה בכל זאת.</p>${L10_FROZEN}<p>ההגדרה <code>frozen=True</code> עוצרת השמה לשדות. היא לא מקפיאה את הרשימה שבפנים. כך גם <code>readonly</code> ב-TypeScript (רק בזמן קומפילציה), <code>Object.freeze</code> (רמה אחת), ו-record של C# שמחזיק <code>List&lt;T&gt;</code>. השתמש ב-tuple, ב-<code>readonly T[]</code> או ב-<code>ImmutableArray&lt;T&gt;</code>.</p><p>כדי "לשנות" אותו, בונים חדש: עם <code>replace()</code>, עם <code>with</code> או עם spread. המחיר הוא הקצאה קטנה, וזה חשוב רק בלולאות חמות מאוד.</p><p>עכשיו אפשר לסגור את שלושת ה-tickets. הסנט והמטבעות נכנסו לתוך <code>Money</code>, ואת ה-deploy שגם רץ וגם נכשל כבר אי אפשר לכתוב. כשאתה ממדל משהו חדש, שאל לפי הסדר: זה ערך או משהו עם זהות, אילו כללים חייבים להתקיים תמיד, ואילו מצבים לא אמורים להתקיים בכלל? איך אותה חשיבה נראית בטבלאות תקרא בשיעור על <a href="#/lesson/pr-data-modeling">מידול נתונים</a>, ואיך קלט גולמי הופך לטיפוס כזה תקרא בשיעור על <a href="#/lesson/pr-input-validation">בדיקת קלט בכל גבול</a>.</p>`)
  ],
  handsOn: [
    { cmd: "grep -rnE '(price|amount|total)\\w*: *(number|float|double)' src/", what: b("Money stored as a bare or floating number.", "כסף שנשמר כמספר חשוף או כ-float.") },
    { cmd: "psql -c \"SELECT state, finished_at IS NULL AS no_end, count(*) FROM deploys GROUP BY 1, 2\"", what: b("Look for impossible combinations that already exist in the data.", "חיפוש שילובים בלתי אפשריים שכבר קיימים בנתונים.") },
    { cmd: "python -c \"from decimal import Decimal as D; print(0.1+0.2, D('0.1')+D('0.2'))\"", what: b("Binary float against decimal.", "float בינארי מול decimal.") }
  ],
  mnemonic: b("Banknote or passport? Then build a plug that fits only one way.", "שטר או דרכון? ואז לבנות תקע שנכנס רק בכיוון אחד."),
  pitfalls: [
    b("Validating at the API edge and then passing raw strings inside. Parse once into a type, and pass the type.", "לבדוק בכניסה ל-API ואז להעביר פנימה מחרוזות גולמיות. המר פעם אחת לטיפוס, והעבר את הטיפוס."),
    b("Comparing entities by all of their fields. The order you loaded a minute ago \"isn't equal\" to itself after an update.", "להשוות entities לפי כל השדות. ההזמנה שנטענה לפני דקה \"לא שווה\" לעצמה אחרי עדכון."),
    b("One model for the API, the domain and the table. A column rename becomes a breaking API change.", "מודל אחד ל-API, לדומיין ולטבלה. שינוי שם של עמודה הופך לשבירת API."),
    b("Exposing the inner list with a getter. Callers will add to it. Return a copy or a read-only view.", "לחשוף את הרשימה הפנימית דרך getter. הקוראים יוסיפו לה. החזר עותק או תצוגה לקריאה בלבד.")
  ],
  interview: [
    { q: b("Entity or value object: how do you decide?", "Entity או value object: איך מחליטים?"),
      a: b("I ask: if two of them have the same data, are they the same thing? Two amounts of 10 dollars are, two orders are not. An entity has an id and a life cycle. A value is immutable and is replaced, not updated. It depends on the domain: an address is a value for a shop, and an entity for a company that installs fibre at that address.", "אני שואל: אם לשניים יש אותם נתונים, האם הם אותו דבר? שני סכומים של 10 דולר כן, שתי הזמנות לא. ל-entity יש מזהה ומחזור חיים. ערך הוא immutable ומחליפים אותו, לא מעדכנים. זה תלוי בדומיין: כתובת היא ערך בשביל חנות, ו-entity בשביל חברה שמתקינה סיב אופטי באותה כתובת.") },
    { q: b("What does \"make illegal states unrepresentable\" give you in operations?", "מה זה נותן בתפעול השוטף, להפוך מצבים שגויים לבלתי אפשריים?"),
      a: b("Fewer checks and fewer surprises. If a failed job always carries an error, the alert always has a message. Code that reads the state needs no defensive ifs, and a new state is found by the compiler and not by an incident. The database needs the same rule as a constraint, because other writers don't go through my types.", "פחות בדיקות ופחות הפתעות. אם job שנכשל תמיד נושא שגיאה, להתראה תמיד יש הודעה. הקוד שקורא את המצב לא צריך if-ים הגנתיים, ומצב חדש מתגלה בקומפיילר ולא בתקלה. גם ה-database צריך את אותו כלל כ-constraint, כי כותבים אחרים לא עוברים דרך הטיפוסים שלי.") }
  ],
  quiz: [
    { q: b("Which of these is best modelled as a value object?", "מה מהבאים הכי מתאים להיות value object?"),
      options: [b("A user account", "חשבון משתמש"), b("A CIDR range", "טווח CIDR"), b("A deployment", "פריסה (deployment)"), b("A support ticket", "פנייה לתמיכה")], answer: 1,
      explain: b("10.0.0.0/16 is defined only by its value. The others have an identity and a history.", "הטווח 10.0.0.0/16 מוגדר רק לפי הערך שלו. לאחרים יש זהות והיסטוריה.") },
    { q: b("<code>@dataclass(frozen=True)</code> with a <code>list</code> field. What can still happen?", "<code>@dataclass(frozen=True)</code> עם שדה מסוג <code>list</code>. מה עדיין יכול לקרות?"),
      options: [b("The field can be assigned a new list", "אפשר להציב בשדה רשימה חדשה"), b("Nothing, it is immutable", "כלום, הוא immutable"), b("The name of the field can change", "שם השדה יכול להשתנות"), b("Items can be added to the list", "אפשר להוסיף פריטים לרשימה")], answer: 3,
      explain: b("Frozen protects the reference, not the object behind it. Use a tuple.", "ההקפאה מגינה על ההפניה ולא על האובייקט שמאחוריה. השתמש ב-tuple.") },
    { q: b("When is an anemic model a reasonable choice?", "מתי מודל אנמי הוא בחירה סבירה?"),
      options: [b("When the service is mostly CRUD with few rules", "כשהשירות הוא בעיקר CRUD עם מעט כללים"), b("When many teams change the rules", "כשהרבה צוותים משנים את הכללים"), b("When states have strict transitions", "כשיש מעברים קשיחים בין מצבים"), b("Never", "אף פעם")], answer: 0,
      explain: b("With no rules to protect, a rich model is only ceremony.", "כשאין כללים להגן עליהם, מודל עשיר הוא רק טקס.") }
  ],
  related: ["oop-objects-classes", "pr-ddd", "pr-data-modeling", "pr-input-validation", "py-typing-validation"]
});
G("Entity (domain model)", "oop-domain-modeling", "An object with an identity that stays the same while its data changes, such as an order.", "אובייקט עם זהות שנשארת קבועה בזמן שהנתונים שלו משתנים, למשל הזמנה.", ["entity"]);
G("Anemic domain model", "oop-domain-modeling", "Classes that hold only data, while the rules about that data are spread over services.", "מחלקות שמחזיקות רק נתונים, בזמן שהכללים על הנתונים מפוזרים בין services.");
G("Primitive obsession", "oop-domain-modeling", "Using bare strings and numbers for things that have rules, such as money or ids.", "שימוש במחרוזות ובמספרים חשופים לדברים שיש להם כללים, כמו כסף או מזהים.");

// ---------- 11. Under the hood ----------
const L11_SLOTS = pre(`
# Look at: the memory per object, with a dict, with __slots__, and with plain columns
import tracemalloc
from array import array

class Point:
    def __init__(self, ts: float, value: float):
        self.ts, self.value = ts, value

class SlotPoint:
    __slots__ = ("ts", "value")                 # fixed fields, no per-object dict
    def __init__(self, ts: float, value: float):
        self.ts, self.value = ts, value

N = 20_000

def measure(name, make):
    tracemalloc.start()
    data = make()                               # keep a reference while we measure
    used = tracemalloc.get_traced_memory()[0]
    tracemalloc.stop()
    print(f"{name:<22} {used / N:6.1f} bytes per point")
    return data

measure("objects", lambda: [Point(float(i), i * 0.5) for i in range(N)])
measure("objects with slots", lambda: [SlotPoint(float(i), i * 0.5) for i in range(N)])
measure("two arrays of doubles", lambda: (array("d", range(N)), array("d", (i * 0.5 for i in range(N)))))`);

const L11_VTABLE = pre(`
// Look at: a virtual call is "load the table, load the slot, jump"; the caller never knows the class
type Method = (self: Obj) => string;
type TypeInfo = { name: string; vtable: Method[] };          // one per class, shared by its objects
type Obj = { type: TypeInfo; fields: (string | number)[] };  // header (pointer to the type) + fields

const SEND = 0, CLOSE = 1;                                   // slot numbers, fixed at compile time

const baseClose: Method = o => \`close socket \${o.fields[0]}\`;
const HttpConn: TypeInfo = { name: "HttpConn", vtable: [o => \`HTTP to \${o.fields[0]}\`, baseClose] };
const TlsConn: TypeInfo = {                                  // overrides SEND, inherits CLOSE
  name: "TlsConn", vtable: [o => \`TLS \${o.fields[1]} to \${o.fields[0]}\`, baseClose]
};

let loads = 0;
function callVirtual(o: Obj, slot: number): string {
  const table = o.type.vtable; loads++;    // 1. from the object to its table
  const target = table[slot]; loads++;     // 2. from the table to the code address
  if (!target) throw new Error("no such slot");
  return target(o);                        // 3. an indirect jump, and the object is passed as "this"
}

const conns: Obj[] = [
  { type: HttpConn, fields: ["10.0.0.5"] },
  { type: TlsConn, fields: ["10.0.0.6", 1.3] },
];
for (const c of conns) console.log(callVirtual(c, SEND), "|", callVirtual(c, CLOSE));
console.log("one shared table entry for close():", HttpConn.vtable[CLOSE] === TlsConn.vtable[CLOSE]);
console.log("extra loads for 4 calls:", loads);`);

const L11_BOX = pre(`
// Look at: the bytes each line allocates; the numbers depend on the runtime and its pointer size
const int N = 1000;
Console.WriteLine($"pointer size: {IntPtr.Size} bytes");

Report("List<int>            ", () => { var l = new List<int>(N); for (var i = 0; i < N; i++) l.Add(i); return l; });
Report("List<object> of ints ", () => { var l = new List<object>(N); for (var i = 0; i < N; i++) l.Add(i); return l; });
Report("array of struct      ", () => new PointStruct[N]);
Report("array of class       ", () => { var a = new PointClass[N]; for (var i = 0; i < N; i++) a[i] = new(i, i); return a; });

// Boxing also copies: the box and the variable are now two different values
var counter = new Counter();
ICounter boxed = counter;                 // struct -> interface = a box on the heap
boxed.Increment();
Console.WriteLine($"boxed copy: {boxed.Value}, original: {counter.Value}");

static void Report(string what, Func<object> make)
{
    make();                               // warm-up, so one-time allocations don't count
    var before = GC.GetAllocatedBytesForCurrentThread();
    var o = make();
    var bytes = GC.GetAllocatedBytesForCurrentThread() - before;
    GC.KeepAlive(o);
    Console.WriteLine($"{what} {bytes,6} bytes, {bytes / (double)N:0.0} per element");
}

struct PointStruct(int x, int y) { public int X = x, Y = y; }
class PointClass(int x, int y) { public int X = x, Y = y; }
interface ICounter { int Value { get; } void Increment(); }
struct Counter : ICounter { public int Value { get; private set; } public void Increment() => Value++; }`);

const L11_LAYOUT = pre(`
// Look at: the same sum over the same data, and only the memory layout changes. Times vary per machine
const N = 1_000_000;

class Metric {
  readonly ts: number; readonly value: number; readonly host: string; readonly region: string;
  constructor(ts: number, value: number, host: string, region: string) {
    this.ts = ts; this.value = value; this.host = host; this.region = region;
  }
}

const objects = Array.from({ length: N }, (_, i) => new Metric(i, i % 100, "node-" + (i % 50), "eu"));
for (let i = N - 1; i > 0; i--) {                         // shuffle: as in a heap after hours of work
  const j = Math.floor(Math.random() * (i + 1));
  const t = objects[i]!; objects[i] = objects[j]!; objects[j] = t;
}
const values = Float64Array.from(objects, m => m.value);  // one column, 8 bytes per value, in a row

function time(name: string, sum: () => number): number {
  let best = Infinity, total = 0;
  for (let run = 0; run < 7; run++) {
    const t0 = performance.now(); total = sum(); best = Math.min(best, performance.now() - t0);
  }
  console.log(\`\${name}: sum \${total}, best of 7: \${best.toFixed(2)} ms\`);
  return best;
}

const slow = time("pointers to objects", () => { let s = 0; for (const m of objects) s += m.value; return s; });
const fast = time("one packed column  ", () => { let s = 0; for (let i = 0; i < N; i++) s += values[i]!; return s; });
console.log(\`about \${(slow / Math.max(fast, 0.01)).toFixed(1)}x\`);`);

INFRA.lessons.push({
  id: "oop-under-the-hood", track: "codedesign", order: 11, icon: "⚙️", level: 3, minutes: 18,
  title: b("OOP Under the Hood: Headers, vtables, Boxing, Layout", "OOP מתחת למכסה: headers, vtables, boxing ו-layout"),
  tldr: b("Every heap object pays for a header and a pointer to it. A virtual call pays for two loads and an indirect jump, and the JIT often removes them. In most services none of this matters next to one network call. In a hot loop, memory layout matters most.",
          "כל אובייקט ב-heap משלם על header ועל pointer אליו. קריאה וירטואלית משלמת על שתי קריאות מהזיכרון ועל קפיצה עקיפה, וה-JIT מוחק אותן הרבה פעמים. ברוב השירותים כל זה זניח ליד קריאת רשת אחת. בלולאה חמה, ה-layout בזיכרון הוא מה שהכי חשוב."),
  intro: b(`<p>A pull request removes five interfaces from a request handler. The description says "virtual calls are slow". In the same week, a job that adds up ten million metric samples takes far longer than anyone expected, and it has no interface in it at all. Which of the two deserves your afternoon?</p><p>To answer, you need to know what objects cost, in bytes and in nanoseconds. We'll weigh an object, build a virtual call by hand, see how the compiler makes most of these calls disappear, find an allocation that nobody wrote, and finish with the cost that is usually the largest: where the data sits in memory. By the end you'll be able to answer that pull request with numbers.</p>`,
           `<p>pull request אחד מוריד חמישה interfaces מ-request handler. בתיאור כתוב "קריאות וירטואליות הן איטיות". באותו שבוע, job שמסכם עשרה מיליון דגימות של מדדים לוקח הרבה יותר זמן ממה שציפו, ואין בו אפילו interface אחד. מי מהשניים שווה את אחר הצהריים שלך?</p><p>כדי לענות צריך לדעת כמה עולים אובייקטים, בבתים ובננו-שניות. נשקול אובייקט, נבנה קריאה וירטואלית ביד, נראה איך הקומפיילר מעלים את רוב הקריאות האלה, נמצא הקצאה שאף אחד לא כתב, ונסיים במחיר שבדרך כלל הוא הגדול מכולם: איפה הנתונים יושבים בזיכרון. בסוף תוכל לענות ל-pull request הזה עם מספרים.</p>`),
  analogy: b("A list of objects is a treasure hunt: each note sends you to another address in the city. An array of plain values is a street where every house is next to the previous one, and the postman delivers a whole block at once. The work at each door is the same. The walking is not.",
             "רשימת אובייקטים היא חפש את המטמון: כל פתק שולח אותך לכתובת אחרת בעיר. מערך של ערכים פשוטים הוא רחוב שבו כל בית צמוד לקודם, והדוור מחלק לבלוק שלם בבת אחת. העבודה בכל דלת זהה. ההליכה לא."),
  sections: [
    sec("What an object weighs", "כמה שוקל אובייקט",
      `<p>An object is more than its fields. The runtime adds a <strong>header</strong> (type, lock, GC and hash bits) and rounds the size up. How much it adds depends on the runtime. The last column shows an extreme case, one 4-byte number wrapped in an object of its own:</p><table><tr><th>64-bit runtime</th><th>Overhead per object</th><th>A boxed 4-byte int</th></tr><tr><td>.NET</td><td>8 bytes header + 8 bytes type pointer, 24 bytes minimum</td><td>24 bytes</td></tr><tr><td>Java up to 26 (HotSpot, default)</td><td>12 bytes, rounded up to a multiple of 8</td><td>16 bytes</td></tr><tr><td>Java 27+ by default, Java 25 and 26 with <code>-XX:+UseCompactObjectHeaders</code></td><td>8 bytes</td><td>16 bytes</td></tr><tr><td>CPython</td><td>16 bytes, plus 16 more if the GC tracks it</td><td>28 bytes</td></tr><tr><td>Go</td><td>no header on a struct; an interface value is 2 words (16 bytes)</td><td>4 bytes plus the interface</td></tr></table><p>Add the 8-byte pointer that leads to each object (4 with compressed pointers in Java). Here is what it does to real data. The program stores the same 20,000 points, two numbers each, in three ways:</p>${L11_SLOTS}<p>On 64-bit CPython 3.12 this printed about 137, 105 and 17 bytes per point. In the browser version of Python, which is 32-bit, it is about 80, 60 and 17. A million metrics as objects is 137 MB, and as two arrays 17 MB.</p><p>So the samples of our slow job may weigh eight times more than the numbers in them. That is memory. What about the calls that the pull request wants to remove?</p>`,
      `<p>אובייקט הוא יותר מהשדות שלו. ה-runtime מוסיף <strong>header</strong> (טיפוס, lock, ביטים של GC ושל hash) ומעגל את הגודל למעלה. כמה הוא מוסיף תלוי ב-runtime. העמודה האחרונה מראה מקרה קיצון, מספר אחד של 4 בתים שעטוף באובייקט משלו:</p><table><tr><th>Runtime של 64 ביט</th><th>תקורה לאובייקט</th><th>int של 4 בתים בתוך box</th></tr><tr><td>.NET</td><td>header של 8 בתים ועוד 8 בתים ל-pointer של הטיפוס, מינימום 24 בתים</td><td>24 בתים</td></tr><tr><td>Java עד גרסה 26 (HotSpot, ברירת מחדל)</td><td>12 בתים, מעוגל לכפולה של 8</td><td>16 בתים</td></tr><tr><td>Java מגרסה 27 כברירת מחדל, ובגרסאות 25 ו-26 עם <code>-XX:+UseCompactObjectHeaders</code></td><td>8 בתים</td><td>16 בתים</td></tr><tr><td>CPython</td><td>16 בתים, ועוד 16 אם ה-GC עוקב אחריו</td><td>28 בתים</td></tr><tr><td>Go</td><td>אין header ל-struct, וערך של interface הוא 2 מילים (16 בתים)</td><td>4 בתים ועוד ה-interface</td></tr></table><p>הוסף את ה-pointer של 8 בתים שמוביל לכל אובייקט (4 ב-Java עם pointers דחוסים). ככה זה נראה על נתונים אמיתיים. התוכנית שומרת את אותן 20,000 נקודות, שני מספרים בכל אחת, בשלוש דרכים:</p>${L11_SLOTS}<p>ב-CPython 3.12 של 64 ביט זה הדפיס בערך 137 בתים לנקודה עם אובייקטים רגילים, 105 עם slots ו-17 עם מערכים. בגרסת הדפדפן של Python, שהיא 32 ביט, יוצא בערך 80 עם אובייקטים, 60 עם slots ו-17 עם מערכים. מיליון מדדים כאובייקטים הם 137 MB, וכשני מערכים 17 MB.</p><p>אז הדגימות של ה-job האיטי שלנו עלולות לשקול פי שמונה מהמספרים שבתוכן. זה הזיכרון. ומה עם הקריאות שה-pull request רוצה להוריד?</p>`),
    sec("How a virtual call finds its code", "איך קריאה וירטואלית מוצאת את הקוד",
      `<p>The compiler sees <code>conn.send()</code> and doesn't know the class. So each class has a table of code addresses, the <strong>vtable</strong>, and each object points to it. Here it is by hand, with two classes and two methods. Follow the three numbered comments in <code>callVirtual</code>:</p>${L11_VTABLE}<p>Four calls cost eight extra loads, two per call. Both classes share one <code>close</code> entry, because TLS inherits it. That is all that inheritance is at this level: a copied table with some slots replaced.</p><p><strong>Interface</strong> calls are harder, because the same interface sits in a different place in every class. .NET patches the call site with a small stub that remembers the last type it saw. HotSpot uses inline caches. Go keeps a table (itab) next to the data pointer inside the interface value. While a call site sees one type, all of these are fast. With many types at one site (megamorphic), they fall back to a slower lookup.</p><p>Two loads and a jump: what is that in time?</p>`,
      `<p>הקומפיילר רואה <code>conn.send()</code> ולא יודע מה ה-class. לכן לכל class יש טבלה של כתובות קוד, ה-<strong>vtable</strong>, וכל אובייקט מצביע אליה. הנה היא, כתובה ביד, עם שתי מחלקות ושתי methods. עקוב אחרי שלוש ההערות הממוספרות ב-<code>callVirtual</code>:</p>${L11_VTABLE}<p>ארבע קריאות עלו שמונה קריאות נוספות מהזיכרון, שתיים לכל אחת. לשתי המחלקות יש אותה רשומה של <code>close</code>, כי TLS יורש אותה. ברמה הזו, זה כל מה שיש בירושה: טבלה מועתקת שחלק מהתאים בה הוחלפו.</p><p>קריאות דרך <strong>interface</strong> קשות יותר, כי אותו interface יושב במקום אחר בכל class. ב-.NET נקודת הקריאה מוחלפת ב-stub קטן שזוכר את הטיפוס האחרון שראה. HotSpot משתמש ב-inline caches. ב-Go יש טבלה (itab) ליד ה-pointer לנתונים, בתוך ערך ה-interface. כל עוד נקודת קריאה רואה טיפוס אחד, כולם מהירים. כשיש הרבה טיפוסים באותה נקודה (megamorphic), עוברים לחיפוש איטי יותר.</p><p>שתי קריאות מהזיכרון וקפיצה: כמה זה בזמן?</p>`),
    sec("Devirtualization: why it is usually free", "Devirtualization: למה זה בדרך כלל בחינם",
      `<p>The jump itself costs about a nanosecond when the CPU predicts it, and some 15-20 cycles when it doesn't. The larger loss is that the compiler can't <strong>inline</strong> code that it doesn't know. So runtimes work hard to find out the real type, a step called <strong>devirtualization</strong>. There are three ways to do it:</p><ul><li><strong>Known type.</strong> The class is <code>sealed</code> or <code>final</code>, or the compiler saw the <code>new</code>. The call becomes direct, and can be inlined.</li><li><strong>Profile and guess.</strong> The JIT sees that 99% of the objects are <code>HttpConn</code>, and compiles "if it is HttpConn, run this inlined code, else do a virtual call". Java has done it for decades, and .NET does it by default since .NET 8 (dynamic PGO). .NET 10 added array interface methods.</li><li><strong>Ahead of time.</strong> Go has no JIT. Give the compiler a CPU profile (<code>default.pgo</code>) and it does the same for hot calls. The Go docs report 2-14% on their benchmarks.</li></ul><p>In numbers: a database call of 1 ms is about a million virtual calls. Don't remove an interface from a request handler "for performance".</p><p>That settles the pull request. An interface can still cost you something, but in a different place, where a value becomes an object without anyone asking.</p>`,
      `<p>הקפיצה עצמה עולה בערך ננו-שנייה כשה-CPU מנחש אותה נכון, ובערך 15 עד 20 cycles כשלא. ההפסד הגדול יותר הוא שהקומפיילר לא יכול לעשות <strong>inline</strong> לקוד שהוא לא מכיר. לכן ה-runtimes מתאמצים לגלות את הטיפוס האמיתי, צעד שנקרא <strong>devirtualization</strong>. יש לזה שלוש דרכים:</p><ul><li><strong>טיפוס ידוע.</strong> ה-class היא <code>sealed</code> או <code>final</code>, או שהקומפיילר ראה את ה-<code>new</code>. הקריאה נעשית ישירה, ואפשר לעשות לה inline.</li><li><strong>פרופיל וניחוש.</strong> ה-JIT רואה ש-99% מהאובייקטים הם <code>HttpConn</code>, ומקמפל "אם זה HttpConn, הרץ את הקוד הזה, אחרת קריאה וירטואלית". ב-Java זה קיים כבר עשורים, וב-.NET זו ברירת המחדל מאז .NET 8 (dynamic PGO). ב-.NET 10 נוספו interface methods של מערכים.</li><li><strong>מראש.</strong> ב-Go אין JIT. נותנים לקומפיילר פרופיל CPU (<code>default.pgo</code>), והוא עושה את אותו דבר לקריאות חמות. בתיעוד של Go מדווחים על שיפור של 2% עד 14% במדידות שלהם.</li></ul><p>במספרים: קריאה ל-database שלוקחת 1 ms שווה בערך למיליון קריאות וירטואליות. אל תוריד interface מ-request handler "בשביל ביצועים".</p><p>זה סוגר את ה-pull request. interface עדיין יכול לעלות לך משהו, אבל במקום אחר: איפה שערך הופך לאובייקט בלי שאף אחד ביקש.</p>`),
    sec("Boxing: the allocation nobody wrote", "Boxing: ההקצאה שאף אחד לא כתב",
      `<p><strong>Boxing</strong> wraps a value type in a heap object, so that it can be used as <code>object</code> or as an interface. It is easy to miss, because no <code>new</code> is written. Compare the first two lines of the output, the same thousand integers in two kinds of list, and then look at the last line.</p>${L11_BOX}<p>If you run it in the browser, pointers are 4 bytes: 4 per element against 20. On a 64-bit server, expect 4 against 32 (8 for the pointer and 24 for the box). The last line is a bug and not a cost: the box is a <strong>copy</strong>, so <code>Increment</code> changed the copy and the original stayed 0. This is one reason to make structs <code>readonly</code>.</p><p>Allocation itself is cheap, often only a pointer bump. The bill comes later: more objects mean more frequent collections, and objects that survive cost the most. In .NET, objects of 85,000 bytes and up go to the Large Object Heap, which is collected only with gen 2. Newer JITs avoid part of the bill: .NET 9 puts a box on the stack if it doesn't escape, and .NET 10 does it for small arrays and delegates.</p><p>Fewer objects, then, means less memory and less GC. For our slow job there is a third effect, and it's often the largest.</p>`,
      `<p><strong>Boxing</strong> עוטף value type באובייקט ב-heap, כדי שאפשר יהיה להשתמש בו בתור <code>object</code> או interface. קל לפספס את זה, כי לא כתוב שום <code>new</code>. השווה בין שתי השורות הראשונות בפלט, אותם אלף מספרים בשני סוגי רשימה, ואז הסתכל על השורה האחרונה.</p>${L11_BOX}<p>אם תריץ בדפדפן, pointer הוא 4 בתים: 4 לאיבר מול 20. בשרת של 64 ביט צפה ל-4 מול 32 (8 ל-pointer ו-24 ל-box). השורה האחרונה היא באג ולא מחיר: ה-box הוא <strong>עותק</strong>, ולכן <code>Increment</code> שינה את העותק והמקור נשאר 0. זו סיבה אחת להגדיר structs כ-<code>readonly</code>.</p><p>ההקצאה עצמה זולה, הרבה פעמים רק הזזה של pointer. החשבון מגיע אחר כך: יותר אובייקטים הם יותר סבבי GC, והכי יקרים הם אלה ששורדים. ב-.NET, אובייקטים של 85,000 בתים ומעלה הולכים ל-Large Object Heap, שנאסף רק יחד עם gen 2. מנועי JIT חדשים חוסכים חלק מהחשבון: .NET 9 שם box על ה-stack אם הוא לא בורח מהפונקציה, ו-.NET 10 עושה זאת גם למערכים קטנים ול-delegates.</p><p>פחות אובייקטים הם אם כן פחות זיכרון ופחות GC. ל-job האיטי שלנו יש גם השפעה שלישית, ולעתים קרובות היא הגדולה מכולן.</p>`),
    sec("Layout beats everything in a hot loop", "בלולאה חמה, ה-layout מנצח",
      `<p>The CPU reads memory in cache lines, 64 bytes on x86 and on most ARM servers. A hit in L1 is about 1 ns, a trip to RAM is about 100 ns. So the question is how many useful bytes come with each line. The program sums the same million values twice: once through objects in shuffled order, and once from a single packed array.</p>${L11_LAYOUT}<p>One laptop run on Node 22 gave about 76 ms against 1.9 ms. Your ratio will differ, and part of it comes from V8 and not only from the cache. The direction doesn't change: objects scattered over the heap lose to one packed column. This is <strong>data-oriented</strong> layout, or "structure of arrays". Columnar databases, Arrow, NumPy and game engines are built on it.</p><blockquote>💡 Real world: use objects for decisions and arrays for bulk. An order with rules is an object. Ten million samples that you sum are columns. Profile first: if 95% of the time is spent waiting for I/O, none of this page will help.</blockquote><p>So spend the afternoon on the job, not on the pull request. The handler waits for a database, and its five interfaces disappear in the noise. The job walks through ten million scattered objects to read one number from each, and packed columns fix that. Remember the order of the costs: a network call, then a trip to RAM, then an allocation, and a virtual call last. The numbers behind this order are in <a href="#/lesson/latency-numbers">latency numbers every engineer should know</a>, and the caches themselves are in <a href="#/lesson/memory-hierarchy">the memory hierarchy</a>.</p>`,
      `<p>ה-CPU קורא זיכרון ב-cache lines, בגודל 64 בתים ב-x86 וברוב שרתי ה-ARM. פגיעה ב-L1 היא בערך 1 ns, ונסיעה ל-RAM היא בערך 100 ns. השאלה היא כמה בתים שימושיים מגיעים עם כל line. התוכנית מסכמת את אותם מיליון ערכים פעמיים: פעם דרך אובייקטים בסדר מעורבב, ופעם ממערך צפוף אחד.</p>${L11_LAYOUT}<p>הרצה אחת על לפטופ עם Node 22 נתנה בערך 76 ms מול 1.9 ms. היחס אצלך יהיה שונה, וחלק ממנו מגיע מ-V8 ולא רק מה-cache. הכיוון לא משתנה: אובייקטים מפוזרים ב-heap מפסידים לעמודה אחת צפופה. זה layout <strong>מוכוון נתונים</strong> (data-oriented), או "structure of arrays". עליו בנויים מסדי נתונים עמודתיים, Arrow, NumPy ומנועי משחק.</p><blockquote>💡 מהשטח: אובייקטים בשביל החלטות, מערכים בשביל כמויות. הזמנה עם כללים היא אובייקט. עשרה מיליון דגימות שסוכמים הן עמודות. קודם תמדוד: אם 95% מהזמן הולך על המתנה ל-I/O, שום דבר בעמוד הזה לא יעזור.</blockquote><p>אז השקע את אחר הצהריים ב-job ולא ב-pull request. ה-handler מחכה ל-database, וחמשת ה-interfaces שלו נעלמים ברעש. ה-job עובר על עשרה מיליון אובייקטים מפוזרים כדי לקרוא מכל אחד מספר אחד, ועמודות צפופות פותרות את זה. זכור את סדר המחירים: קודם קריאת רשת, אחריה נסיעה ל-RAM, אחריה הקצאה, ורק בסוף קריאה וירטואלית. המספרים שמאחורי הסדר הזה נמצאים בשיעור על <a href="#/lesson/latency-numbers">מספרי latency שכל מהנדס צריך להכיר</a>, וה-caches עצמם בשיעור על <a href="#/lesson/memory-hierarchy">היררכיית הזיכרון</a>.</p>`)
  ],
  handsOn: [
    { cmd: "dotnet-counters monitor -n api --counters System.Runtime", what: b("Allocation rate and GC counts of a live .NET service.", "קצב ההקצאות ומספר סבבי ה-GC של שירות .NET חי.") },
    { cmd: "go build -gcflags=-m ./... 2>&1 | grep -E 'escapes to heap|devirtualizing|inlining call' | head", what: b("What the Go compiler moved to the heap, devirtualized and inlined.", "מה הקומפיילר של Go העביר ל-heap, למה עשה devirtualization ולמה inline.") },
    { cmd: "python -c \"import sys; print(sys.getsizeof(object()), sys.getsizeof(1), sys.getsizeof(1.0), sys.getsizeof([]))\"", what: b("Sizes on 64-bit CPython: 16, 28, 24, 56.", "הגדלים ב-CPython של 64 ביט: 16, 28, 24, 56.") },
    { cmd: "perf stat -e cache-misses,branch-misses,instructions ./app", what: b("Is it cache misses or mispredicted jumps? (Linux, a VM may hide the counters.)", "האם אלה cache misses או קפיצות שלא נוחשו? (Linux, וב-VM המונים עלולים להיות חסומים.)") }
  ],
  mnemonic: b("Header, table, jump, box. Then count the walks to RAM, because they cost the most.", "Header, טבלה, קפיצה, box. ואז ספור את ההליכות ל-RAM, כי הן הכי יקרות."),
  pitfalls: [
    b("Removing interfaces from I/O code to save nanoseconds.", "להוריד interfaces מקוד של I/O כדי לחסוך ננו-שניות."),
    b("A micro-benchmark with one implementation loaded. The JIT devirtualizes it, and production with four types behaves differently.", "micro-benchmark שבו נטען מימוש אחד בלבד. ה-JIT עושה לו devirtualization, וב-production עם ארבעה טיפוסים זה מתנהג אחרת."),
    b("A mutable struct behind an interface. You change a copy.", "struct שאפשר לשנות מאחורי interface. אתה משנה עותק."),
    b("Object pools for small objects. They live long, reach the old generation, and can make GC slower.", "object pools לאובייקטים קטנים. הם חיים הרבה, מגיעים לדור הישן, ועלולים להאט את ה-GC.")
  ],
  interview: [
    { q: b("What does a virtual call cost, and when does it matter?", "כמה עולה קריאה וירטואלית, ומתי זה חשוב?"),
      a: b("Two dependent loads and an indirect jump: about a nanosecond when predicted. The real cost is the lost inlining. JITs recover most of it with sealed types and guarded devirtualization from profiles. It matters in tight loops with tens of millions of calls per second and several types at one call site. In a handler that does I/O it is noise.", "שתי קריאות זיכרון תלויות וקפיצה עקיפה: בערך ננו-שנייה כשהניחוש נכון. המחיר האמיתי הוא ה-inlining שאבד. מנועי JIT מחזירים את רובו עם טיפוסים sealed ועם guarded devirtualization לפי פרופיל. זה חשוב בלולאות צפופות עם עשרות מיליוני קריאות בשנייה וכמה טיפוסים באותה נקודת קריאה. ב-handler שעושה I/O זה רעש.") },
    { q: b("A .NET service has a high GC time. What do you check in the code?", "לשירות .NET יש זמן GC גבוה. מה אתה בודק בקוד?"),
      a: b("The allocation rate first, then who allocates, from a trace. Usual suspects: boxing through object or non-generic interfaces, closures and LINQ in hot paths, string building, large buffers above 85,000 bytes that land on the LOH, and caches that keep objects alive until gen 2. Fixes: generics, readonly structs, ArrayPool for big buffers, and a bounded cache.", "קודם את קצב ההקצאות, ואז מי מקצה, לפי trace. החשודים הרגילים: boxing דרך object או interfaces לא גנריים, closures ו-LINQ בנתיבים חמים, בניית מחרוזות, buffers מעל 85,000 בתים שמגיעים ל-LOH, ו-caches שמחזיקים אובייקטים בחיים עד gen 2. תיקונים: generics, readonly structs, שימוש ב-ArrayPool ל-buffers גדולים ו-cache עם גבול.") }
  ],
  quiz: [
    { q: b("On 64-bit .NET, about how many bytes does each int take in a <code>List&lt;object&gt;</code>?", "ב-.NET של 64 ביט, בערך כמה בתים תופס כל int בתוך <code>List&lt;object&gt;</code>?"),
      options: [b("4", "4"), b("8", "8"), b("12", "12"), b("32", "32")], answer: 3,
      explain: b("An 8-byte pointer in the list plus a 24-byte box on the heap.", "pointer של 8 בתים ברשימה ועוד box של 24 בתים ב-heap.") },
    { q: b("Why does marking a class <code>sealed</code> sometimes make calls faster?", "למה סימון class כ-<code>sealed</code> מאיץ לפעמים קריאות?"),
      options: [b("The object gets smaller", "האובייקט קטן יותר"), b("The JIT knows the exact method and can inline it", "ה-JIT יודע בדיוק איזו method זו ויכול לעשות לה inline"), b("The GC skips sealed objects", "ה-GC מדלג על אובייקטים sealed"), b("It moves the object to the stack", "זה מעביר את האובייקט ל-stack")], answer: 1,
      explain: b("No subclass can override, so there is nothing to look up at run time.", "אף class יורשת לא יכולה לדרוס, ולכן אין מה לחפש בזמן ריצה.") },
    { q: b("A handler spends 20 ms on SQL and makes 200 interface calls. What do you optimise?", "handler מבלה 20 ms ב-SQL ועושה 200 קריאות דרך interface. מה משפרים?"),
      options: [b("The SQL", "את ה-SQL"), b("The interface calls", "את הקריאות דרך interface"), b("The object headers", "את ה-headers של האובייקטים"), b("Both equally", "את שניהם במידה שווה")], answer: 0,
      explain: b("200 calls are well under a microsecond or two. The query is 10,000 times larger.", "200 קריאות הן לכל היותר מיקרו-שנייה או שתיים. השאילתה גדולה פי 10,000.") }
  ],
  related: ["memory-hierarchy", "pr-garbage-collection", "lang-csharp-hands-on", "py-performance-memory", "db-olap-columnar", "latency-numbers"]
});
G("vtable", "oop-under-the-hood", "A per-class table of method addresses. A virtual call loads the address from the table of the object's class.", "טבלה לכל class עם כתובות של methods. קריאה וירטואלית טוענת את הכתובת מהטבלה של ה-class של האובייקט.", ["virtual method table"]);
G("Devirtualization", "oop-under-the-hood", "The compiler proves or guesses the real type and replaces a virtual call with a direct one that it can inline.", "הקומפיילר מוכיח או מנחש את הטיפוס האמיתי ומחליף קריאה וירטואלית בקריאה ישירה שאפשר לעשות לה inline.");
G("Boxing", "oop-under-the-hood", "Copying a value type into a new heap object so it can be used as object or as an interface.", "העתקה של value type לאובייקט חדש ב-heap, כדי להשתמש בו בתור object או interface.");
G("Data-oriented design", "oop-under-the-hood", "Arranging data by how it is read (packed columns) instead of by object, to use the CPU cache well.", "סידור נתונים לפי איך שקוראים אותם (עמודות צפופות) ולא לפי אובייקטים, כדי לנצל את ה-cache של ה-CPU.", ["structure of arrays", "SoA"]);

// ---------- 12. Trade-offs ----------
const L12_LAYERS = pre(`
// Look at: both versions print the same line; count what you must read to change the greeting
interface IGreetingProvider { getGreeting(): string; }
class DefaultGreetingProvider implements IGreetingProvider { getGreeting() { return "Deploy finished"; } }
interface IMessageFormatter { format(greeting: string, service: string): string; }
class DefaultMessageFormatter implements IMessageFormatter {
  format(greeting: string, service: string) { return \`\${greeting}: \${service}\`; }
}
interface IMessageServiceFactory { create(): MessageService; }
class MessageService {
  private readonly provider: IGreetingProvider;
  private readonly formatter: IMessageFormatter;
  constructor(p: IGreetingProvider, f: IMessageFormatter) { this.provider = p; this.formatter = f; }
  build(service: string) { return this.formatter.format(this.provider.getGreeting(), service); }
}
class DefaultMessageServiceFactory implements IMessageServiceFactory {
  create() { return new MessageService(new DefaultGreetingProvider(), new DefaultMessageFormatter()); }
}
console.log(new DefaultMessageServiceFactory().create().build("api"), "(7 types)");

// The same behaviour. When a second format is really needed, add it then
const deployMessage = (service: string) => \`Deploy finished: \${service}\`;
console.log(deployMessage("api"), "(1 function)");`);

const L12_FLAGS_BUG = pre(`
// Look at: one "reusable" function for three callers, and the invoice goes out with the wrong text
type Options = { html?: boolean; urgent?: boolean; skipFooter?: boolean; isInvoice?: boolean };

function sendMessage(to: string, body: string, o: Options = {}): string {
  let text = body;
  if (o.urgent && !o.isInvoice) text = \`[URGENT] \${text}\`;
  if (!o.skipFooter || o.isInvoice) text += o.html ? "<hr>unsubscribe" : "\\n--\\nunsubscribe";
  if (o.html && !o.urgent) text = \`<p>\${text}</p>\`;
  return \`\${to}: \${JSON.stringify(text)}\`;
}

console.log(sendMessage("dana", "News", { html: true }));
console.log(sendMessage("on-call", "db down", { urgent: true, skipFooter: true }));
// Legal: an invoice must not have an unsubscribe link. Which flag wins?
console.log(sendMessage("billing", "Invoice 42", { html: true, isInvoice: true, skipFooter: true }));
console.log("combinations to test:", 2 ** 4);`);

const L12_FLAGS_FIX = pre(`
// Look at: three short functions, a little repetition, and each one can change alone
const paragraph = (s: string) => \`<p>\${s}</p>\`;               // the part that is really shared
const line = (to: string, text: string) => \`\${to}: \${JSON.stringify(text)}\`;

function sendNewsletter(to: string, body: string): string {   // changes with marketing
  return line(to, paragraph(body) + "<hr>unsubscribe");
}
function sendPage(to: string, body: string): string {         // changes with the on-call process
  return line(to, \`[URGENT] \${body}\`);
}
function sendInvoice(to: string, body: string): string {      // changes with finance and the law
  return line(to, paragraph(body));
}

console.log(sendNewsletter("dana", "News"));
console.log(sendPage("on-call", "db down"));
console.log(sendInvoice("billing", "Invoice 42"));
console.log("combinations to test: 3");`);

const L12_FP = pre(`
// Look at: Strategy, Decorator and Template Method are here, and there is no class
type Attempt<T> = () => T;
type Backoff = (attempt: number) => number;                  // Strategy = a function type

const fixed = (ms: number): Backoff => () => ms;
const exponential = (base: number, max: number): Backoff => n => Math.min(max, base * 2 ** n);

function retry<T>(times: number, backoff: Backoff, run: Attempt<T>): T {   // Template Method
  for (let n = 0; ; n++) {
    try { return run(); }
    catch (e) {
      if (n + 1 >= times) throw e;
      console.log(\`  attempt \${n + 1} failed, wait \${backoff(n)} ms\`);     // a real one would sleep
    }
  }
}
const logged = <A extends unknown[], R>(name: string, f: (...args: A) => R) => (...args: A): R => {
  console.log(name, ...args);                                // Decorator = function in, function out
  return f(...args);
};

function flaky(failures: number): Attempt<string> {
  return () => { if (failures-- > 0) throw new Error("503"); return "200 OK"; };
}
const fetchPrice = logged("fetchPrice", (sku: string) => \`\${sku}: \${retry(4, exponential(100, 300), flaky(3))}\`);
console.log(fetchPrice("disk-1tb"));
console.log("fixed:", retry(2, fixed(50), flaky(1)));`);

INFRA.lessons.push({
  id: "solid-tradeoffs", track: "codedesign", order: 12, icon: "⚖️", level: 3, minutes: 15,
  title: b("When SOLID Hurts: Trade-offs and Design Review", "מתי SOLID מזיק: פשרות ו-design review"),
  tldr: b("Every abstraction is a bet that a certain change will come. If it comes, you win. If it doesn't, everyone pays for the extra layer on every read. Start concrete, let the second and third case show the shape, and keep it easy to undo.",
          "כל abstraction היא הימור ששינוי מסוים יגיע. אם הוא מגיע, הרווחת. אם לא, כולם משלמים על השכבה הנוספת בכל קריאה של הקוד. התחל קונקרטי, תן למקרה השני והשלישי להראות את הצורה, ושמור על זה קל לביטול."),
  intro: b(`<p>You join a team and get a first task: change the text "Deploy finished" to "Deployed". You search for the string and find it in <code>DefaultGreetingProvider</code>. It implements an interface, a factory creates it, and a formatter uses the result. An hour and seven types later, you've changed two words.</p><p>Everyone who wrote that code was following good advice. That's the uncomfortable part: the principles from this track, used without a reason, make code harder to change. This lesson is about the reason. We'll look at two ways that good intentions go wrong, how to go back, when a plain function is enough, and what to write in a design review. By the end you'll be able to defend a layer or delete it, with an argument that isn't a letter of SOLID.</p>`,
           `<p>אתה מצטרף לצוות ומקבל משימה ראשונה: לשנות את הטקסט "Deploy finished" ל-"Deployed". אתה מחפש את המחרוזת ומוצא אותה ב-<code>DefaultGreetingProvider</code>. היא מממשת interface, יש factory שיוצר אותה, ויש formatter שמשתמש בתוצאה. אחרי שעה ושבעה טיפוסים, שינית שתי מילים.</p><p>כל מי שכתב את הקוד הזה פעל לפי עצות טובות. זה החלק הלא נוח: העקרונות מהמסלול הזה, כשמשתמשים בהם בלי סיבה, הופכים קוד לקשה יותר לשינוי. השיעור הזה עוסק בסיבה. נראה שתי דרכים שבהן כוונות טובות משתבשות, איך חוזרים אחורה, מתי מספיקה פונקציה פשוטה, ומה כותבים ב-design review. בסוף תוכל להגן על שכבה או למחוק אותה, עם נימוק שהוא לא אות מתוך SOLID.</p>`),
  analogy: b("Moving house, you can buy a van in case you move again, or rent one on the day. The van in the yard needs insurance, parking and a service every year. Most people move once. But if you move houses for a living, not owning a van is the silly choice.",
             "כשעוברים דירה אפשר לקנות משאית למקרה שתעבור שוב, או לשכור ביום המעבר. המשאית בחצר דורשת ביטוח, חניה וטיפול שנתי. רוב האנשים עוברים פעם אחת. אבל אם הובלות הן המקצוע שלך, דווקא בלי משאית זו הבחירה המוזרה."),
  sections: [
    sec("Speculative generality", "הכללה ספקולטיבית",
      `<p>This is the code from that first task, or close to it. It shows what a textbook reading of SOLID can do to one line of text. At the bottom is a second version that prints the same thing.</p>${L12_LAYERS}<p>Each class "has one responsibility" and "depends on abstractions". To change the greeting you walk through seven types, and none of them has ever had a second implementation. This is <strong>speculative generality</strong>: flexibility for a future that nobody has asked for.</p><p>The costs are real: more to read, jump-to-definition lands on an interface, stack traces get longer, and new people copy the style. And when the real change comes, it is often in a direction that the layers don't support.</p><p>Here the layers came before the need. In the next trap the need is real, and the mistake is about what gets shared.</p>`,
      `<p>זה הקוד מהמשימה הראשונה, או משהו קרוב אליו. הוא מראה מה קריאה מילולית של SOLID יכולה לעשות לשורת טקסט אחת. בסוף יש גרסה שנייה שמדפיסה אותו דבר.</p>${L12_LAYERS}<p>לכל class "יש אחריות אחת" והיא "תלויה ב-abstractions". כדי לשנות את הברכה עוברים דרך שבעה טיפוסים, ולאף אחד מהם מעולם לא היה מימוש שני. זו <strong>הכללה ספקולטיבית</strong> (speculative generality): גמישות לעתיד שאף אחד לא ביקש.</p><p>המחיר אמיתי: יותר לקרוא, קפיצה להגדרה נוחתת על interface, ה-stack traces מתארכים, ואנשים חדשים מעתיקים את הסגנון. וכשהשינוי האמיתי מגיע, הוא הרבה פעמים בכיוון שהשכבות לא תומכות בו.</p><p>כאן השכבות הגיעו לפני הצורך. במלכודת הבאה הצורך אמיתי, והטעות היא במה שמשתפים.</p>`),
    sec("The wrong abstraction", "ה-abstraction הלא נכונה",
      `<p>The second trap starts with good intentions: "this code looks the same, let's reuse it". One function sends a newsletter, an on-call page and an invoice. Read the third call and try to predict whether it gets a footer.</p>${L12_FLAGS_BUG}<p>The body of the invoice was meant to have no footer, and the caller even passed <code>skipFooter</code>. But for some old reason <code>isInvoice</code> wins, so a legal document goes out with an unsubscribe link. Each new caller added one flag and one condition. With four flags there are 16 combinations, and only three are used.</p><p>The sign: a shared function whose parameters are mostly <strong>about who is calling</strong>. Once you see it, a fifth flag won't help. What will?</p>`,
      `<p>המלכודת השנייה מתחילה בכוונות טובות: "הקוד הזה נראה אותו דבר, בוא נמחזר אותו". פונקציה אחת שולחת newsletter, הודעת on-call וחשבונית. הסתכל על הקריאה השלישית ונסה לנחש אם יהיה לה footer.</p>${L12_FLAGS_BUG}<p>החשבונית הייתה אמורה לצאת בלי footer, והקורא אפילו העביר <code>skipFooter</code>. אבל מסיבה ישנה כלשהי <code>isInvoice</code> מנצח, ולכן מסמך משפטי יוצא עם קישור להסרה מרשימת התפוצה. כל קורא חדש הוסיף דגל אחד ותנאי אחד. עם ארבעה דגלים יש 16 שילובים, ורק שלושה בשימוש.</p><p>הסימן: פונקציה משותפת שרוב הפרמטרים שלה מספרים <strong>מי קורא לה</strong>. כשרואים את זה, דגל חמישי לא יעזור. מה כן?</p>`),
    sec("Going back is allowed", "מותר לחזור אחורה",
      `<p>The way out is to go backwards: copy the shared code into each caller, delete the branches that this caller never takes, and look at what is left. This is the same program after that treatment.</p>${L12_FLAGS_FIX}<p>What is really shared turned out to be small (<code>paragraph</code>, <code>line</code>). Finance can change invoices without asking marketing. A little repetition stayed, and it is cheap, because these texts change for different reasons.</p><p>A working rule: once is code, twice is a coincidence, and the <strong>third</strong> time you have enough examples to see the right shape. Duplicated <em>knowledge</em> is different. A tax rate in two files is a bug from day one.</p><p>Look at what replaced the options object: three plain functions. That is a hint about how small a good abstraction can be.</p>`,
      `<p>הדרך החוצה היא אחורה: מעתיקים את הקוד המשותף לכל קורא, מוחקים את הענפים שהקורא הזה אף פעם לא נכנס אליהם, ומסתכלים על מה שנשאר. זו אותה תוכנית אחרי הטיפול הזה.</p>${L12_FLAGS_FIX}<p>מתברר שהחלק המשותף באמת קטן (<code>paragraph</code>, <code>line</code>). הכספים יכולים לשנות חשבוניות בלי לשאול את השיווק. נשארה מעט חזרה, והיא זולה, כי הטקסטים האלה משתנים מסיבות שונות.</p><p>כלל עבודה: פעם אחת זה קוד, פעמיים זה צירוף מקרים, ובפעם <strong>השלישית</strong> יש לך מספיק דוגמאות כדי לראות את הצורה הנכונה. <em>ידע</em> משוכפל הוא סיפור אחר. שיעור מס בשני קבצים הוא באג מהיום הראשון.</p><p>שים לב מה החליף את אובייקט האפשרויות: שלוש פונקציות פשוטות. זה רמז לכמה קטנה יכולה להיות abstraction טובה.</p>`),
    sec("Often a function is enough", "הרבה פעמים מספיקה פונקציה",
      `<p>Many patterns from the nineties are a workaround for languages where you couldn't pass a function. In TypeScript, Python, Go, C# and modern Java you can. The program below retries a flaky call, with three well-known patterns inside. The comments say where each one is.</p>${L12_FP}<p>To change the waiting policy you pass another function, and nothing else moves. Other patterns shrink in the same way:</p><table><tr><th>Pattern</th><th>As a function</th></tr><tr><td>Strategy</td><td>a function parameter</td></tr><tr><td>Decorator</td><td>a function that takes and returns a function</td></tr><tr><td>Factory</td><td>a function that returns an object</td></tr><tr><td>Command</td><td>a closure, or plain data if it has to go into a queue</td></tr><tr><td>Dependency injection</td><td>arguments</td></tr></table><p>When is an object still better? When several operations belong together (a store with <code>get</code>, <code>put</code>, <code>delete</code>), when there is state with rules, or when you want a name that shows up in logs and stack traces. The principles stay the same. A function type is the smallest possible interface.</p><p>You now have several ways to be too clever and several ways back. How do you talk about them with the person who wrote the code?</p>`,
      `<p>הרבה תבניות משנות התשעים הן מעקף לשפות שבהן אי אפשר היה להעביר פונקציה. ב-TypeScript, ב-Python, ב-Go, ב-C# וב-Java מודרנית אפשר. התוכנית הבאה מנסה שוב קריאה לא יציבה, ויש בה שלוש תבניות מוכרות. ההערות מראות איפה כל אחת.</p>${L12_FP}<p>כדי לשנות את מדיניות ההמתנה מעבירים פונקציה אחרת, ושום דבר אחר לא זז. גם תבניות אחרות מתכווצות באותה צורה:</p><table><tr><th>תבנית</th><th>בתור פונקציה</th></tr><tr><td>Strategy</td><td>פרמטר שהוא פונקציה</td></tr><tr><td>Decorator</td><td>פונקציה שמקבלת פונקציה ומחזירה פונקציה</td></tr><tr><td>Factory</td><td>פונקציה שמחזירה אובייקט</td></tr><tr><td>Command</td><td>closure, או נתונים פשוטים אם זה צריך להיכנס לתור</td></tr><tr><td>Dependency injection</td><td>ארגומנטים</td></tr></table><p>מתי אובייקט עדיין עדיף? כשכמה פעולות שייכות יחד (store עם <code>get</code>, <code>put</code> ו-<code>delete</code>), כשיש state עם כללים, או כשאתה רוצה שם שיופיע בלוגים וב-stack traces. העקרונות נשארים אותם עקרונות. טיפוס של פונקציה הוא ה-interface הקטן ביותר שיש.</p><p>עכשיו אתה מכיר כמה דרכים להתחכם וכמה דרכים לחזור. איך מדברים על זה עם מי שכתב את הקוד?</p>`),
    sec("How to review for design", "איך עושים review לעיצוב",
      `<p>Never write "this violates SRP" in a review. It ends the discussion instead of starting it. Name the change that will hurt. These questions help you find it:</p><table><tr><th>Ask</th><th>What you learn</th></tr><tr><td>Which likely change becomes easier with this layer?</td><td>no answer = speculative</td></tr><tr><td>How many files will the next provider touch?</td><td>the real state of OCP</td></tr><tr><td>Can I test the rule without a network and a clock?</td><td>the real state of DIP</td></tr><tr><td>Who else will ask to change this file?</td><td>SRP, in people</td></tr><tr><td>What happens if we delete this interface?</td><td>"nothing" = delete it</td></tr><tr><td>How hard is it to undo in a year?</td><td>how much care it deserves</td></tr></table><p>Spend your attention where undoing is expensive: public APIs, database schemas, event formats, a shared library. Inside one module a wrong choice costs an afternoon, so let it go.</p><blockquote>💡 Real world: seams that are nearly always worth it, even with one implementation: the clock, the network, a paid vendor and the message queue. You need a fake for tests from day one, so the second implementation already exists.</blockquote><p>Ask the first question about the greeting with seven types: which likely change became easier? Nobody can name one, so one function is enough. Ask it about a payment gateway and the answer comes at once. That is the whole lesson, and maybe the whole track: a design is good when the next real change is small. To see the principles themselves in one place, go back to <a href="#/lesson/pr-solid">SOLID and friends</a>. For decisions too large for a review comment, continue to <a href="#/lesson/staff-design-docs">deciding in writing with design docs</a>.</p>`,
      `<p>אף פעם אל תכתוב ב-review "זה מפר את SRP". זה סוגר את הדיון במקום לפתוח אותו. תן שם לשינוי שיכאב. השאלות האלה עוזרות למצוא אותו:</p><table><tr><th>שאל</th><th>מה תלמד</th></tr><tr><td>איזה שינוי סביר נעשה קל יותר בזכות השכבה הזו?</td><td>אין תשובה = ספקולציה</td></tr><tr><td>בכמה קבצים ייגע ה-provider הבא?</td><td>המצב האמיתי של OCP</td></tr><tr><td>אפשר לבדוק את הכלל בלי רשת ובלי שעון?</td><td>המצב האמיתי של DIP</td></tr><tr><td>מי עוד יבקש לשנות את הקובץ הזה?</td><td>SRP, במונחים של אנשים</td></tr><tr><td>מה קורה אם מוחקים את ה-interface הזה?</td><td>"כלום" = מוחקים</td></tr><tr><td>כמה קשה לבטל את זה בעוד שנה?</td><td>כמה זהירות זה מצדיק</td></tr></table><p>השקע תשומת לב במקום שיקר לחזור בו: APIs ציבוריים, סכמות של database, פורמטים של events, ספרייה משותפת. בתוך מודול אחד בחירה שגויה עולה אחר צהריים, אז תשחרר.</p><blockquote>💡 מהשטח: תפרים (seams) שכמעט תמיד שווים את זה, גם עם מימוש אחד: השעון, הרשת, ספק בתשלום ותור ההודעות. אתה צריך fake לטסטים מהיום הראשון, ולכן המימוש השני כבר קיים.</blockquote><p>שאל את השאלה הראשונה על הברכה עם שבעת הטיפוסים: איזה שינוי סביר נעשה קל יותר? אף אחד לא יכול לתת לו שם, ולכן אפשר להסתדר עם פונקציה אחת. שאל אותה על payment gateway, והתשובה מגיעה מיד. זה כל השיעור, ואולי כל המסלול: עיצוב הוא טוב כשהשינוי האמיתי הבא קטן. כדי לראות את העקרונות עצמם במקום אחד, חזור לשיעור על <a href="#/lesson/pr-solid">SOLID</a>. להחלטות שגדולות מדי להערת review, המשך לשיעור על <a href="#/lesson/staff-design-docs">החלטות בכתב עם design docs</a>.</p>`)
  ],
  handsOn: [
    { cmd: "for i in $(grep -rhoE 'interface I[A-Z]\\w+' src/ | awk '{print $2}' | sort -u); do echo \"$(grep -rlE \"class .*\\b$i\\b\" src/ test/ | wc -l) $i\"; done | sort -n | head", what: b("Interfaces with 0 or 1 implementations, tests included. Ask each one why it exists.", "interfaces עם 0 או 1 מימושים, כולל בטסטים. שאל כל אחד למה הוא קיים.") },
    { cmd: "grep -rnE '\\((.*(true|false)){3,}.*\\)' src/ | head", what: b("Calls with three or more booleans: a function that serves too many callers.", "קריאות עם שלושה ערכים בוליאניים ומעלה: פונקציה שמשרתת יותר מדי קוראים.") }
  ],
  mnemonic: b("Name the change, or drop the layer.", "תן שם לשינוי, או ותר על השכבה."),
  pitfalls: [
    b("Taking this lesson as permission to never design. A 2,000-line handler that talks to four vendors is also a cost.", "לקחת מהשיעור הזה רשות לא לעצב אף פעם. handler של 2,000 שורות שמדבר עם ארבעה ספקים הוא גם מחיר."),
    b("Merging code because it looks alike today, in a library that 20 services share. Undoing it needs 20 upgrades.", "לאחד קוד כי הוא נראה דומה היום, בספרייה ש-20 שירותים חולקים. ביטול דורש 20 שדרוגים."),
    b("Judging design by counting patterns. The best sign is a boring diff for the last feature.", "לשפוט עיצוב לפי מספר התבניות. הסימן הטוב ביותר הוא diff משעמם לפיצ'ר האחרון.")
  ],
  interview: [
    { q: b("When would you not apply SOLID?", "מתי לא תיישם SOLID?"),
      a: b("When there is little change to manage: scripts, prototypes, code that will be deleted, plain CRUD. Also when I can't yet name the axis of change. I keep the code concrete and tested, and abstract when a second or third case shows the shape. The exceptions are external systems and time. I put a small interface there from the start, because the tests need it.", "כשאין הרבה שינוי לנהל: סקריפטים, אבות טיפוס, קוד שיימחק, CRUD פשוט. וגם כשאני עוד לא יכול לתת שם לציר השינוי. אני משאיר את הקוד קונקרטי ועם טסטים, ועושה abstraction כשמקרה שני או שלישי מראה את הצורה. החריגים הם מערכות חיצוניות וזמן. שם אני שם interface קטן מההתחלה, כי הטסטים צריכים אותו.") },
    { q: b("Tell me about an abstraction you removed.", "ספר על abstraction שהסרת."),
      a: b("A good answer has a cost and a method. For example: a shared send function with flags per caller, where every change broke another caller. Copy it into each caller, delete the dead branches, keep the small part that is common, and compare outputs before and after. Then say what you learned: which signal you look for now before you merge similar code.", "בתשובה טובה יש מחיר ויש שיטה. למשל: פונקציית שליחה משותפת עם דגל לכל קורא, שכל שינוי בה שבר קורא אחר. מעתיקים אותה לכל קורא, מוחקים ענפים מתים, משאירים את החלק הקטן המשותף, ומשווים פלט לפני ואחרי. ואז אומרים מה למדת: איזה סימן אתה מחפש היום לפני שמאחדים קוד דומה.") }
  ],
  quiz: [
    { q: b("A shared function has six boolean options, one per caller. What is a good next step?", "לפונקציה משותפת יש שש אפשרויות בוליאניות, אחת לכל קורא. מה צעד טוב להמשך?"),
      options: [b("Add a seventh for the new caller", "להוסיף שביעית לקורא החדש"), b("Copy it to the callers and delete the dead branches", "להעתיק לקוראים ולמחוק ענפים מתים"), b("Put the options in a config file", "להעביר את האפשרויות לקובץ config"), b("Turn it into an abstract class", "להפוך אותה ל-abstract class")], answer: 1,
      explain: b("Undo first, then share only what is really common.", "קודם מבטלים, ואז משתפים רק את מה שבאמת משותף.") },
    { q: b("Which interface is worth having with only one production implementation?", "איזה interface שווה גם כשיש רק מימוש production אחד?"),
      options: [b("IStringHelper", "IStringHelper"), b("IOrderDto", "IOrderDto"), b("IDateFormatterFactory", "IDateFormatterFactory"), b("IPaymentGateway", "IPaymentGateway")], answer: 3,
      explain: b("It hides an external paid system, and the tests need a fake.", "הוא מסתיר מערכת חיצונית בתשלום, והטסטים צריכים fake.") },
    { q: b("Which review comment is the most useful?", "איזו הערת review הכי שימושית?"),
      options: [b("\"Adding a provider will touch 4 files. Can it be 1?\"", "\"הוספת provider תיגע ב-4 קבצים. אפשר להגיע ל-1?\""), b("\"This violates SRP.\"", "\"זה מפר את SRP.\""), b("\"Use the Factory pattern here.\"", "\"השתמש כאן בתבנית Factory.\""), b("\"I would have done it differently.\"", "\"אני הייתי עושה את זה אחרת.\"")], answer: 0,
      explain: b("It names a concrete change and its cost, so it can be discussed.", "היא נותנת שם לשינוי קונקרטי ולמחיר שלו, ולכן אפשר לדון בה.") }
  ],
  related: ["pr-solid", "code-smells-refactoring", "code-coupling-cohesion", "pr-code-review-quality", "pr-design-patterns", "staff-design-docs"]
});
G("Speculative generality", "solid-tradeoffs", "Flexibility that was added for a future need that nobody has asked for.", "גמישות שנוספה לצורך עתידי שאף אחד לא ביקש.");
G("YAGNI", "solid-tradeoffs", "\"You aren't gonna need it\": don't build a capability before there is a real need for it.", "\"לא תצטרך את זה\": לא בונים יכולת לפני שיש בה צורך אמיתי.");
G("Wrong abstraction", "solid-tradeoffs", "Shared code that merged things which change for different reasons, and now grows a flag per caller.", "קוד משותף שאיחד דברים שמשתנים מסיבות שונות, ועכשיו צומח בו דגל לכל קורא.");
})();
